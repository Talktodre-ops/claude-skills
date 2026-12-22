# The order query

Admin GraphQL 2026-10, read with `read_orders` only. Ten orders per call cost
about 600 of the 1,000 points one query may use.

```graphql
id name createdAt updatedAt cancelledAt test sourceName
app { name }
attribution { handle displayName }
discountCodes
note
customAttributes { key value }
totalPriceSet { shopMoney { amount currencyCode } }
subtotalPriceSet { shopMoney { amount } }
currentTotalPriceSet { shopMoney { amount } }
currentSubtotalPriceSet { shopMoney { amount } }
totalRefundedSet { shopMoney { amount } }
lineItems(first: 50) {
  nodes {
    title quantity currentQuantity
    originalUnitPriceSet { shopMoney { amount } }
    discountedTotalSet { shopMoney { amount } }
  }
}
customerJourneySummary {
  ready customerOrderIndex
  firstVisit { ...Visit }
  lastVisit { ...Visit }
}

fragment Visit on CustomerVisit {
  occurredAt landingPage referrerUrl
  utmParameters { source medium campaign content term }
}
```

What each part is for:

- `test`, `cancelledAt`: take the order out of the sales record (`excluded =
  'test' | 'cancelled'`), unless a setting counts test orders.
- `sourceName`, `app`, `attribution`: spot orders bought on a marketplace that
  syncs into Shopify (for example TikTok Shop) so they're counted once, from the
  marketplace. The exact markers vary by connector version; check real orders on
  a pilot store (not verified across connectors).
- `current*` and `totalRefundedSet`: amounts after refunds. Store integer minor
  units in the shop's currency.
- `customerOrderIndex`: 1 means a first order (new buyer).
- `customerJourneySummary.ready`: false means visits aren't attached yet; read
  again later (see `sync-and-retry.md`).
- `firstVisit` / `lastVisit.landingPage`: carries our click id. Keep the page
  without its query after pulling the id out.
- `customAttributes`, `note`: second carrier for the click id. Never keep the
  note itself.

Left out on purpose:

- `lineItems { product { id } variant { id } }`: needs `read_products`; without
  the scope the whole query returns `ACCESS_DENIED`.
- Any customer field (name, email, phone, address): level 2 protected data, and
  nothing in counting needs it.
- Deprecated fields: `landingPageUrl`, `referrerUrl`, `customerJourney`,
  `channelInformation` on the order.

Webhook topics that change what an order counts for: `orders/create`,
`orders/updated`, `orders/paid`, `orders/cancelled`, `refunds/create`. Plus
`app/uninstalled` (mark the shop disconnected) and the privacy topics
`customers/data_request`, `customers/redact`, `shop/redact` (delete the shop and
its orders 48 hours after uninstall).
