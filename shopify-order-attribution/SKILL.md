---
name: shopify-order-attribution
description: How to connect merchants' Shopify stores and credit each order to the link that sent the buyer, distilled from a creator-marketing platform that pays creators on the sales their posts drive. Covers the app setup kept as code (app config file released with the Shopify CLI), OAuth connect, scopes and protected customer data, app-wide webhooks into a queue drained every minute, the periodic catch-up for dropped webhooks, re-reading orders whose visits Shopify attaches minutes later, the click id carried on the landing URL and on order attributes, one sales record with first-match rules, click windows, refunds and test orders, and how to test it end to end on a development store. Load when building or debugging a Shopify app that reads orders, when orders don't reach the sales record, when an install fails with "Unauthorized Access", when choosing scopes or distribution, or when planning a test on a dev store.
---

# Crediting Shopify orders to the link that sent the buyer

A platform sends shoppers to a merchant's Shopify store through its own tracking
links (here: a creator's post). It needs to know which orders those shoppers
placed, so it can show sales per link and pay on them. This skill is the shape
that worked, and the long list of things that broke on the way to the first
order landing under the right post.

Details: `references/order-query.md` (the fields we read and why),
`references/sync-and-retry.md` (queue, catch-up, the visit retry maths),
`references/dev-store-testing.md` (the end-to-end recipe on a dev store).
Facts below were seen live or read on shopify.dev in December 2026, on Admin
GraphQL 2026-10, unless marked otherwise.

## 1. The shape

1. **Connect.** The merchant types their store name, we send them to Shopify's
   authorize page, they approve, Shopify returns to our callback with a code, we
   swap it for an offline token and keep it encrypted with the shop's domain and
   the brand it belongs to. One store belongs to one brand; a second brand asking
   for it gets a clear "already connected" answer.
2. **Webhooks queue, a job reads.** App-wide subscriptions (declared in the app
   config, not per shop) for `orders/create`, `orders/updated`, `orders/paid`,
   `orders/cancelled`, `refunds/create`, `app/uninstalled`, plus the three privacy
   topics. The handler checks the HMAC, puts `(shop, order id)` on a queue and
   answers at once. A scheduled job drains the queue every minute and reads the
   orders from the Admin API in batches. Never trust the webhook body for money;
   read the order.
3. **Catch-up.** Shopify retries a failing delivery about eight times over four
   hours and then gives it up (per-shop subscriptions are removed; app-wide ones
   survive). Delivery isn't guaranteed or in order either. So a job every few hours reads every order
   changed since it last ran (`updated_at:>=` with a minute of overlap), page by
   page, saving how far it got after each page. A new shop gets the last 60 days
   on connect.
4. **Visit retry.** The order's visit history (`customerJourneySummary`) is often
   `ready: false` when the order first arrives, and Shopify sends no webhook when it
   becomes ready. An order read too early must be read again on its own schedule,
   or its sale waits for the next catch-up. We re-queue it with a `not_before` time:
   5, 15, 30 and 60 minutes after the order, then hourly, for 3 days. A webhook
   about the same order pulls the read forward to now.
5. **One sales record.** Every source of sales (Shopify orders, TikTok Shop orders,
   a pixel if you have one) writes into one table, one row per sale, with how it
   was matched. First match wins: a marketplace order that names the creator, then
   our click id, then nothing. An order counts for a link when that link's click
   came at most 28 days before the order; results show the 7-day window by default
   and 28 days as the other choice. Refunds come off the amount; a fully refunded
   order stops being a sale. Cancelled orders and orders bought on a marketplace
   that also land in Shopify are taken out so nothing counts twice.
6. **Keep nothing about the buyer.** No names, emails, addresses. Landing pages
   are stored without their query string, because queries can carry personal data;
   only our click id is pulled out of them first.

## 2. The click id

- Our redirect (`/r/<code>`) records a visit with a fresh random id (22 letters
  and digits) and forwards to the merchant's destination with `?lsclid=<id>` added,
  keeping any ad click ids and UTM tags the visitor arrived with.
- Shopify keeps the landing page of the visit, so the order's
  `customerJourneySummary.firstVisit/lastVisit.landingPage` carries our id back to
  us. No theme code, no pixel, nothing for the merchant to install.
- A second carrier: order `customAttributes` (key `lsclid` or `_lsclid`) and the
  order note (`lsclid=<id>`). A cart permalink can set an attribute:
  `/cart/<variant id>:1?attributes[lsclid]=<id>`.
- Matching: any of the order's click ids, the most recent click wins, the click
  must be on a link of the same brand the shop is connected to.
- The known gap: Shopify records the landing page of a visit, not of every page.
  A shopper already browsing the store who then taps the link keeps the old visit,
  and the click is missed. A Shopify web pixel extension shipped with the app
  (activated by the app, nothing for the merchant to paste) would close it; it
  needs its own scopes and privacy review. Not built here.

## 3. App setup as code

- Keep the app's configuration in the repo as `shopify.app.<name>.toml` and
  release it with the Shopify CLI (`shopify app deploy --config <name>`). The Dev
  Dashboard's version form has no webhook fields, and compliance webhooks can only
  be set from the config file. One file per environment app (staging, prod), each
  with its own client id. The client id is public; the secret lives in your secret
  store only.
- `embedded = false` unless the app is really built to run inside Shopify admin's
  iframe. Point `application_url` at a page that handles both returns: the OAuth
  callback (`code`, `state`, `hmac`, `shop`) and the admin launch (`shop` without
  `code`, which starts the connect for that store).
- Webhook URLs must match your real route, including any global prefix and URI
  version (for example `/api/v1/webhooks/shopify`). Probe it: an unsigned POST
  should get 401, not 404.
- Distribution (public or custom) is chosen once and can't be changed. Decide it
  before asking for restricted scopes.

## 4. Gotchas we hit, in the order they bit

1. **Keep the scope lists identical.** With managed install, the scopes in the
   app config and the `scope` your OAuth URL asks for should be the same list. Our
   one attempt that asked for a scope the app didn't have failed with Shopify's
   page "Oops, something went wrong. Unauthorized Access", but the account problem
   below was also present, so what a mismatch alone does is not verified. Keep one
   constant for both and test with an account that can open the store's admin.
2. **A 403 when the signed-in account isn't on the store.** A dev store made
   by a teammate isn't open to your account even in the same organization. Open
   `admin.shopify.com/store/<store>` first: "doesn't have permission to view this
   page" means it's the account, not the app. Make your own dev store or get added
   as staff.
3. **`read_all_orders` waits on the distribution choice.** It needs Shopify's
   approval, and the request only opens after the distribution is chosen. Until
   then ask for `read_orders` (last 60 days) and store orders as they arrive.
4. **Protected customer data.** Orders are protected data even without names or
   addresses. For dev stores, select level 1 (customer data, no name, email, phone
   or address) with reasons in the Dev Dashboard and save; public apps then go
   through review.
5. **One field can fail the whole read.** `lineItems { product { id } variant { id } }`
   needs `read_products`. Without it Shopify answers 200 with an `ACCESS_DENIED`
   error and no orders at all. Ask only for fields you use.
6. **CLI in a script.** It logs in with a device code (open the printed URL in the
   browser that holds the Shopify session and confirm the code). Non-interactive
   releases need `--allow-updates`, and `--allow-deletes` when scopes or webhooks
   are removed. A release from the file can drop settings made only in the
   dashboard, such as the privacy policy and terms URLs: put them back before any
   review.
7. **Dev stores are always password protected.** Every visit lands on `/password`,
   so the landing page never carries the click id and a test order can't match by
   landing page. Test with a cart permalink carrying `attributes[lsclid]`.
8. **Test orders.** Orders flagged `test` are taken out unless a setting counts
   them (useful only on a pilot's dev store). A manual payment method (cash on
   delivery) gives real, non-test orders with no card.
9. **Webhooks don't reach a laptop.** Locally, orders arrive through the connect
   read and the catch-up; trigger the catch-up and the sales record by hand to test.
10. **Restart after scope changes.** A dev server started before the change still
    builds the old authorize URL. Read the URL in the browser bar before blaming
    Shopify.

## 5. Testing

- Integration tests run against a real Postgres with Shopify's GraphQL mocked:
  queue and drain once, failures put rows back, catch-up pages and saves progress,
  not-ready visits re-queued on the schedule, a webhook pulling a waiting read
  forward, each matching rule, windows, refunds, test and cancelled orders,
  marketplace orders counted once. Fix dates relative to now where a rule depends
  on age, or the suite breaks by itself a few days later.
- End to end on a dev store (recipe in `references/dev-store-testing.md`): a live
  link on the connected brand, a fresh click, a cart permalink order, then check
  the sale row (matched by click id, the right link) and the numbers on the
  results screen (purchases, value, conversion rate, cost per result).
- Before prod: release the prod app's config, set the keys in the prod secret
  store, run the migrations, rebuild the worker, and watch one real order reach
  its link within minutes.
