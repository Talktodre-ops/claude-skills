# Queue, catch-up and the visit retry

## Tables

```sql
-- One row per order waiting to be read; a repeated webhook adds nothing.
CREATE TABLE shopify_order_queue (
  shop_id    uuid NOT NULL REFERENCES shopify_shops(id) ON DELETE CASCADE,
  order_id   bigint NOT NULL,
  queued_at  timestamptz NOT NULL DEFAULT now(),
  not_before timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (shop_id, order_id)
);
CREATE INDEX ON shopify_order_queue (not_before);
```

Orders are kept whole in their own table (amounts, lines, channel, visits
without queries, click ids, `journey_ready`, `fetched_at`), upserted only when
the incoming `updated_at` is not older than the stored one.

## The three jobs (scheduled workflows)

| Job | Every | Does |
|---|---|---|
| order sync | 1 minute | claims up to a few hundred due rows (`not_before <= now()`, `FOR UPDATE SKIP LOCKED`, deleted as claimed), reads them by id in batches of 10, puts a failed batch back |
| catch-up | 3 hours | reads every order changed since the last run, a page at a time within a time budget, saving progress per page |
| sales record | 15 minutes (plus a nightly full pass) | rebuilds the sale rows for orders fetched since the last run |

Claiming by deleting with `SKIP LOCKED` means two runs never read the same
order, and a crash between claim and save loses nothing because the catch-up
reads it again.

## Webhook enqueue

```sql
INSERT INTO shopify_order_queue (shop_id, order_id) VALUES ($1, $2)
ON CONFLICT (shop_id, order_id)
DO UPDATE SET not_before = LEAST(shopify_order_queue.not_before, now());
```

A change is read at once, even if the order was waiting for its visits.

## The visit retry

Shopify attaches an order's visits some minutes after the order and sends no
webhook when it does. After saving an order whose `journey_ready` is false (and
that will count, so not test or cancelled), queue it again:

```ts
const JOURNEY_WAIT_DAYS = 3;
const JOURNEY_RETRY_MINUTES = [5, 15, 30, 60];

export function nextJourneyRead(orderedAt: Date, now: Date): Date | null {
  const placed = orderedAt.getTime();
  if (now.getTime() - placed > JOURNEY_WAIT_DAYS * 86_400_000) return null;
  const step = JOURNEY_RETRY_MINUTES.map((m) => placed + m * 60_000).find(
    (t) => t > now.getTime(),
  );
  return new Date(step ?? now.getTime() + 60 * 60_000);
}
```

```sql
INSERT INTO shopify_order_queue (shop_id, order_id, not_before) VALUES ($1, $2, $3)
ON CONFLICT (shop_id, order_id)
DO UPDATE SET not_before = LEAST(shopify_order_queue.not_before, EXCLUDED.not_before);
```

The schedule is anchored on the order time, so it needs no attempt counter: an
order read 2 minutes after it was placed comes back at 5, then 15, 30, 60, then
every hour until it is 3 days old. Before this, a not-ready order waited for the
3-hourly catch-up, so a sale could take over three hours to reach its link. Seen
live: one order's visits were attached within the hour, another's were still
not ready a few minutes after the order.

## Matching (sales record)

For each touched order: its click ids, joined to recorded link visits within 28
days before the order, on links of the same tenant and brand as the shop, most
recent visit first. Results then filter by the chosen window (7 or 28 days from
click to order). TikTok Shop orders that name the creator win over the click id;
the same order arriving in Shopify is excluded.
