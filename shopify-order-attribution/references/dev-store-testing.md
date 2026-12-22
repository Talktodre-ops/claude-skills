# End to end on a development store

What worked on the first full run, after the gotchas in SKILL.md section 4.

## Setup (once)

1. Make a dev store under your own account: Dev Dashboard > Stores > Create
   store, plan Basic, "Generate test data" on (sample products). A store made by
   a teammate gives a 403 on install unless you're staff on it.
2. Store admin > Settings > Payments > Manual payment methods: add Cash on
   Delivery. Test checkouts then need no card and produce non-test orders.
3. Dev Dashboard > the app > Settings > Protected customer data: level 1 with
   reasons, Save.
4. Release the app config with the CLI: scopes equal to what your code asks
   for, the callback for your local web app (`http://localhost:3000/...` is
   allowed as a redirect URL) and for staging.
5. Put the client id and secret in the local env from your secret store without
   printing them; restart the API so it builds the authorize URL with the new
   scopes.

## Each run

1. In the app, connect the store to the brand you test (Settings > Connections
   > Shopify), approve on Shopify, check the shop row is `connected` with the
   right scopes.
2. Get a live tracking link on that brand (a real post going live through the
   normal flow, or your test fixtures). The shop's brand and the link's brand
   must match or nothing is credited.
3. Unlock the storefront in the test browser (Online Store > Preferences >
   password), then open the tracking link once to make a fresh click. Read the
   click id from the visit you just recorded, not from the page.
4. Build a cart permalink with the click id as an attribute:
   `https://<store>.myshopify.com/cart/<variant id>:1?attributes%5Blsclid%5D=<click id>`.
   A variant id comes from `/products.json` on the unlocked storefront.
5. Check out with Cash on Delivery.
6. Locally there are no webhooks: trigger the catch-up, then the sales record.
7. Check: the order row has the click id; the sale row is `matched_by =
   click_id` with the right link; the results screen shows the purchase, its
   value, conversion rate (purchases / link clicks) and cost per result. If the
   visits weren't ready, the order sits on the queue with `not_before` about 5
   minutes after the order.

## Why not just open the link and buy

On a dev store the first page of every visit is `/password`, and the visit
keeps that as its landing page, so the click id in the address is lost even if
you unlock first and open the link after. Real stores have no password page.
