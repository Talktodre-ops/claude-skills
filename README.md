# claude-skills

A small collection of [Claude Code](https://www.anthropic.com/claude-code) skills.

## Skills

### auth

A blueprint for production-grade full-stack authentication and authorization,
distilled from a real Django + Next.js system.

It covers dual-transport JWT (HTTPOnly cookies for browsers, Bearer for API and
mobile), refresh rotation with blacklist and replay detection, stateless
validation plus per-token and per-user revocation, RBAC with persona and
organization roles, multi-tenant scoping from a single header, rate limiting,
caching, and the cookie, CSRF, CORS, and header posture for an app behind a
TLS-terminating proxy.

- [`auth/SKILL.md`](auth/SKILL.md): the entry point. Architecture, design
  decisions and their tradeoffs, build order, and the non-negotiables.
- [`auth/references/backend-django.md`](auth/references/backend-django.md): the
  Django, DRF, and SimpleJWT recipe with real code.
- [`auth/references/frontend-react.md`](auth/references/frontend-react.md): the
  React and Next.js recipe.
- [`auth/references/security-checklist.md`](auth/references/security-checklist.md):
  the ship checklist, the known gaps to fix, and how to adapt the blueprint to a
  single-tenant app, a mobile API, RS256, or TOTP 2FA.

### observability

A self-hosted, open-source observability stack and how to wire an app into it,
distilled from a real Django and ECS deployment.

Prometheus for metrics, Loki (with an S3 object store) for logs, Grafana as the
single query pane, Grafana Alloy for log collection and Faro browser RUM, and
GlitchTip (Sentry-API-compatible) for errors, on one Docker Compose host,
provisioned as code. App integration covers FireLens dual-write logs, Prometheus
scraping with service discovery, Faro RUM through a same-origin proxy, and the
Sentry SDK to GlitchTip, joined by a shared low-cardinality label taxonomy and a
request id.

- [`observability/SKILL.md`](observability/SKILL.md): the entry point. The four
  signals, the tool wiring, design decisions, and the non-negotiables.
- [`observability/references/stack-and-compose.md`](observability/references/stack-and-compose.md):
  the components, version pinning, and the Docker Compose and per-tool config.
- [`observability/references/instrumentation.md`](observability/references/instrumentation.md):
  how the app emits logs, metrics, browser RUM, and errors.
- [`observability/references/grafana-as-code.md`](observability/references/grafana-as-code.md):
  datasources, dashboards, and alerting provisioned from files.
- [`observability/references/deploy-and-access.md`](observability/references/deploy-and-access.md):
  single-host deploy, secrets and IAM, the private-access model, and adaptation.

### latency-tracing

How to find out where a slow API request actually spends its time, distilled from a
night spent on a Django and DRF dashboard that timed out while the server answered
every call with a 200.

The measurement ladder that makes each number interpretable (the floor, execution
versus distance, round trips counted from a trace, behaviour under a burst), wiring
OpenTelemetry and Jaeger into a forking WSGI server without getting the two halves
backwards, the four things worth reading in a waterfall, and the fixes each finding
implies: no-op round trips, a hot read cached without making new data wait behind it,
N+1s, and the worker model. Plus the evidence to have in hand before reaching for an
index or a search cluster.

- [`latency-tracing/SKILL.md`](latency-tracing/SKILL.md): the ladder, the wiring, the
  traps, and the fixes.

### prod-mimic

How to load-test a production stack without touching production: a calibrated copy
of it on one machine, sized link by link, pushed with step tests until it breaks.

Reading production's real shape, CPU and memory limits like the tasks, a PgBouncer
sidecar on the container's localhost, a capped database with a network delay, a
load-balancer stand-in that cannot be the thing that fails, fake data instead of real
users, calibration against a handful of ordinary production requests, the monitor,
and a symptom-to-cause table for reading the results. Distilled from a Django,
gunicorn, PgBouncer and Postgres stack on ECS, where it found the real wall (API CPU),
a password hasher eating half of it, a keep-alive mismatch behind daily 502s and a
worker-recycling stall.

- [`prod-mimic/SKILL.md`](prod-mimic/SKILL.md): the method, the reading, the findings.
- [`prod-mimic/references/`](prod-mimic/references/): compose file, load-balancer
  stand-in, sidecar script, step test, calibration, per-step analyzer, monitor.

### database

Production-grade PostgreSQL for an app backend, distilled from a real multi-tenant
SaaS on Neon: connection pooling that does not exhaust the server, indexing the hot
paths, Postgres-native search instead of a separate cluster, and writes that survive
a retry.

The pool-times-processes math that causes "too many connections" and the small
pooled-endpoint fix, functional and partial indexes matched to the query and confirmed
with EXPLAIN, pg_trgm / native FTS / pg_search-BM25 / pgvector picked by the actual
need, and the idempotency, claim, and append-only-ledger patterns for retry-safe writes.

- [`database/SKILL.md`](database/SKILL.md): connections, indexing, search, idempotent
  writes, migration discipline, and the pre-production checklist.

### payment

Integrating Paddle Billing (a Merchant of Record) into a SaaS backend the reliable
way, distilled from a real FastAPI + Celery + React system.

Webhooks are the source of truth and the database is an idempotent projection of
Paddle's state, ingested through an inbox/outbox pipeline on the existing task
queue rather than a new broker. Covers the data model, the checkout, subscription,
and one-off/credit-pack flows, the verified Paddle event catalog and signature
scheme, and the edge cases that matter: out-of-order and duplicate webhooks, lost
deliveries, slow-network retries, dunning, refunds and chargebacks, cancel and
downgrade timing, currency, and reconciliation. With the tradeoffs stated.

- [`payment/SKILL.md`](payment/SKILL.md): the principle, the pipeline, the data
  model, the flows, the Paddle specifics, the edge cases, the tradeoffs, the build
  order, and the non-negotiables.

### multi-tenant

Keeping one tenant's data out of another tenant's view in a shared-database SaaS,
distilled from a system that shipped a real cross-persona leak and then closed it.

The active tenant is resolved only from an explicit request header, verified
against membership, and never guessed. The data boundary is the queryset filter,
not the permission class. Postgres row-level security is the defense-in-depth
backstop. Plus the frontend org context, the tenant-id and object lockstep, and
the cross-user cache wipe for shared browsers.

- [`multi-tenant/SKILL.md`](multi-tenant/SKILL.md): the four-layer model, the one
  rule that prevents the bug class, do's and don'ts, and the non-negotiables.
- [`multi-tenant/references/backend.md`](multi-tenant/references/backend.md):
  resolution, queryset scoping, permission classes, and row-level security done
  right.
- [`multi-tenant/references/frontend.md`](multi-tenant/references/frontend.md):
  the org context, the lockstep invariant, and the cross-user wipe.

### infra

Production AWS infrastructure with Terraform and GitHub Actions, proven on a
Django and ECS system through a full cost-saving teardown and rebuild.

The environment-and-module layout, the reversible feature-toggle pattern, S3
state with native locking, OIDC for CI auth with no static keys, the
plan-before-apply discipline, the safe ECS deploy ordering, least-privilege IAM,
the security posture behind a load balancer, secrets through SSM, and the
private-by-default access model. With explicit do's and don'ts and the gotchas
that bit in production.

- [`infra/SKILL.md`](infra/SKILL.md): the principles, the layered model, build
  order, and a full do and don't list.
- [`infra/references/terraform.md`](infra/references/terraform.md): structure, the
  reversible toggle pattern, state, and the plan-before-apply discipline.
- [`infra/references/cicd-deploy.md`](infra/references/cicd-deploy.md): OIDC, the
  approval gate, the infra-to-app handoff, and the safe ECS deploy ordering.
- [`infra/references/security-secrets-access.md`](infra/references/security-secrets-access.md):
  secrets, least-privilege IAM, the load-balancer posture, and private access.
- [`infra/docker/SKILL.md`](infra/docker/SKILL.md): Docker everywhere. Non-root
  images, layer order, secrets, signals, and the restart, recreate or rebuild
  table. Split into [`infra/docker/dev/SKILL.md`](infra/docker/dev/SKILL.md)
  (fast loops, file ownership, Compose, SELinux, the firewall Docker bypasses) and
  [`infra/docker/prod/SKILL.md`](infra/docker/prod/SKILL.md) (hardening, sha tags,
  multi-arch, build-time config, shutdown, migrations, scanning).

### aws

Running a small production app on AWS for the least money without losing
stability, from a cut of about $350 to about $135 a month that also took the API
from one task to two. Graviton hosts, bridge-mode workers, single-AZ RDS,
fck-nat instead of a NAT gateway, Cloud Map instead of an internal load balancer,
Postgres instead of a search cluster, how deploys must work on packed hosts, and
the traps that are not obvious until they bite.

- [`aws/README.md`](aws/README.md): the deployment itself. Every service used,
  the costs, the trade-offs and how it is run.
- [`aws/SKILL.md`](aws/SKILL.md): the AWS skill. How to cut the bill, deploys on
  packed hosts, moving hosts, and the non-obvious traps.
- [`aws/terraform/SKILL.md`](aws/terraform/SKILL.md): the Terraform skill. Keeping
  code, state and the account consistent, and the Terraform traps.

### loop

How to run a long, multi-phase build autonomously with a self-continuing loop,
distilled from shipping a large batch one phase at a time without losing
correctness or context.

One phase per fresh context window; orient from the git log rather than memory;
make the smallest correct change per sub-plan; verify it for real before
committing; commit and push one sub-plan at a time; then checkpoint to the next
phase with a scheduled wake-up that hands the full spec and updated progress
forward. Pairs with a project-guide skill for the repo's own commands and a
house-rules skill for voice and commit conventions.

- [`loop/SKILL.md`](loop/SKILL.md): the rhythm, the shape of a loop prompt, the
  per-sub-plan steps, the checkpoint and stop conditions, and the checklist.

### testing

How to test a full-stack app to a shipping bar. The test layers (unit, integration,
contract, end-to-end, smoke, regression, security), what to run per change versus per
release, the cross-viewport visual discipline, and the principle that a green
type-check is not a green feature. Fetches current framework docs with Context7.

- [`testing/SKILL.md`](testing/SKILL.md): the method, the layers, when to run what,
  and the non-negotiables.
- [`testing/references/frontend.md`](testing/references/frontend.md): type-check and
  lint, unit and component tests, Playwright e2e, and the cross-viewport visual harness.
- [`testing/references/backend.md`](testing/references/backend.md): unit and
  integration tests, async patterns, seed-and-cleanup, live probes, and contract tests.
- [`testing/references/security.md`](testing/references/security.md): authorization
  and tenant isolation, injection, upload safety, secrets, and dependency scanning.
- [`testing/references/rust.md`](testing/references/rust.md): building and running
  Rust test suites without exhausting memory: one test binary, light debug info,
  a build-jobs cap.

### clean-code

Standards for writing, refactoring, and reviewing source so it stays readable and
correct: comment the why not the what, intention-revealing names, small
single-purpose functions, explicit error handling, and the smells to watch for.

- [`clean-code/SKILL.md`](clean-code/SKILL.md): the principles and the pre-merge
  checklist, with language notes for Go and TypeScript/React.

### dre-house-rules

Standing defaults for tone and craft: a direct, plain voice, no em dashes, the AI
tells to avoid, and the safety and code conventions to hold to. A personal
house-rules skill; adapt the specifics to your own.

- [`dre-house-rules/SKILL.md`](dre-house-rules/SKILL.md).

### ui-styling, ui-ux-pro-max

Building accessible interfaces. `ui-styling` covers shadcn/ui (Radix plus Tailwind),
utility-first Tailwind, and canvas-based visual design, with reference material and
canvas fonts. `ui-ux-pro-max` is a design-intelligence pack of styles, color
palettes, font pairings, product types, UX guidelines, and chart types across many
stacks, with data and templates.

- [`ui-styling/SKILL.md`](ui-styling/SKILL.md), [`ui-ux-pro-max/SKILL.md`](ui-ux-pro-max/SKILL.md).

### design, design-system, brand, banner-design, slides

A design toolchain: brand identity and voice, three-layer design tokens, logo and
banner generation, corporate-identity deliverables, and strategic HTML presentations
with Chart.js.

- [`design/SKILL.md`](design/SKILL.md), [`design-system/SKILL.md`](design-system/SKILL.md),
  [`brand/SKILL.md`](brand/SKILL.md), [`banner-design/SKILL.md`](banner-design/SKILL.md),
  [`slides/SKILL.md`](slides/SKILL.md).

### ian-xiaohei-illustrations

Generating Ian-style whimsical hand-drawn illustrations for Chinese articles (the
"Xiaohei" IP), with style references and example assets. The skill content is in
Chinese.

- [`ian-xiaohei-illustrations/SKILL.md`](ian-xiaohei-illustrations/SKILL.md).

### payment-infrastructure

A blueprint for building payment infrastructure inside a product that is not a bank:
escrow (hold, confirm, release, dispute, refund), direct split payments, subscription
renewals and payout accounts for recipients who may not be on the platform, distilled
from Heimly's payments build on Payscrow and Paystack with Django, Celery, Postgres and
Next.js.

The seven principles (you do not hold the money; the database is the record; nothing is
funded or released on your say-so; integer minor units; append-only; idempotent
everywhere; whoever pays never decides the split), the shape (one walled-off module, an
inbox and outbox on the existing queue, side effects in a task after commit), the build
order, the non-negotiables, and the mistakes that bit.

- [`payment-infrastructure/SKILL.md`](payment-infrastructure/SKILL.md): the entry point.
- [`payment-infrastructure/references/ledger.md`](payment-infrastructure/references/ledger.md):
  money type, accounts, postings, append-only rules, reconciliation, the Money screen's read model.
- [`payment-infrastructure/references/state-machine-and-messaging.md`](payment-infrastructure/references/state-machine-and-messaging.md):
  the state table, the transition service, the webhook inbox, the command outbox, sweepers, idempotency.
- [`payment-infrastructure/references/providers-and-fakes.md`](payment-infrastructure/references/providers-and-fakes.md):
  the provider protocol, who may hold the money, direct splits, a fake that signs real webhooks, the rollout ladder.
- [`payment-infrastructure/references/security-checklist.md`](payment-infrastructure/references/security-checklist.md):
  the threat table, the who-gains review, the launch gate, the operational flags.

### caching

How to cache a web app at every layer without ever serving the wrong version,
distilled from a Next.js app whose browsers served the previous build's navigation
data after every deploy (crashes and false 404s until a reload).

The map of every cache in the request path (browser disk, back/forward, the
framework's router cache, client data caches, CDN, server render and data caches),
one Cache-Control rule per class of response, and the layered defences for deploys:
browsers never store pages, a build id on everything, a safe switch-over point, an
asset archive that outlives each deploy, recovery reloads, version routing at scale,
and counting recoveries per release.

- [`caching/SKILL.md`](caching/SKILL.md): the entry point. The cache map, the
  response classes, the deploy defences, the decisions that come up, the
  non-negotiables, and how to diagnose a stale-version bug.
- [`caching/references/nextjs.md`](caching/references/nextjs.md): how Next.js App
  Router writes Cache-Control, `expireTime`, `deploymentId`, the `_rsc` parameter,
  the router cache, and the code for the header rule, build arg and recovery helpers.
- [`caching/references/assets-and-cdn.md`](caching/references/assets-and-cdn.md):
  the asset archive (S3 behind CloudFront, or a folder behind nginx), the lifecycle
  trap, upload ordering, edge versus browser headers, version routing, pricing method.
- [`caching/references/verification.md`](caching/references/verification.md): header
  checks per class, the deploy rehearsal in a real browser, and the traps that hide
  the bug.
- [`caching/references/heimly-practices.md`](caching/references/heimly-practices.md): the
  worked example. Heimly's Redis data cache (keys, TTLs, versioned keys, invalidation),
  render cache and on-demand refresh, TanStack Query choices, MQTT seeding, and the
  rules we hold.

### codebase-map

An interactive, drill-down map of a TypeScript codebase, generated from the code
with the TypeScript compiler so it cannot go stale. One command reads every repo
under a folder and writes a single offline HTML page: an infinite canvas showing
the system with its stores, queues, infra and external platforms, then each app,
module and class, with line counts, HTTP routes, injected dependencies, tables,
queues and schedules, frontend calls matched to the API routes they hit, search
across every level, and a findings panel for dead code and calls that hit no route.
Adapters for NestJS and Next.js.

- [`codebase-map/SKILL.md`](codebase-map/SKILL.md): when to use it, the levels, how
  to run and check it, how to add a stack adapter, and the traps.
- [`codebase-map/map.mjs`](codebase-map/map.mjs): the extractor; `adapters/` beside
  it, and the viewer (React Flow and ELK, built with Vite) in `viewer/`.

### plain-voice

How to write documents, plans, client messages and PR descriptions so they read
like a person wrote them: plain words, short sentences, no bold lead-ins, no field
names for non-technical readers, totals instead of internal splits, and a TL;DR
where the reader has to act. Pairs with `dre-house-rules`.

- [`plain-voice/SKILL.md`](plain-voice/SKILL.md): the rules with before and after
  examples, the patterns to cut on sight, and the hand-over checklist.

### world-class-ui

The quality bar for designing and reviewing web app screens, researched in
December 2026 from Apple's current Human Interface Guidelines (including Liquid
Glass), Linear's and Stripe's published design work, Vercel's Web Interface
Guidelines and WCAG 2.2 AA. The numbers, the light, dark, contrast and motion
modes with their CSS hooks, the patterns, the copy rules and a review checklist.

- [`world-class-ui/SKILL.md`](world-class-ui/SKILL.md): the guide and checklist.
- [`world-class-ui/references/research-2026-12.md`](world-class-ui/references/research-2026-12.md):
  the sourced research behind every number.

### shopify-order-attribution

How to connect merchants' Shopify stores and credit each order to the link that
sent the buyer, distilled from a creator-marketing platform that pays creators on
the sales their posts drive.

The app setup kept as code and released with the Shopify CLI, OAuth connect,
scopes and protected customer data, app-wide webhooks into a queue drained every
minute, the catch-up for dropped webhooks, re-reading orders whose visits Shopify
attaches minutes later, the click id on the landing URL and on order attributes,
one sales record with first-match rules, and the gotchas that broke the first
real order (scope mismatches that show as "Unauthorized Access", a field that
needs `read_products`, dev stores that land every visit on their password page).

- [`shopify-order-attribution/SKILL.md`](shopify-order-attribution/SKILL.md): the
  shape, the click id design, app setup as code, the gotchas, and how to test.
- [`shopify-order-attribution/references/order-query.md`](shopify-order-attribution/references/order-query.md):
  the order fields we read, what each is for, and what we leave out.
- [`shopify-order-attribution/references/sync-and-retry.md`](shopify-order-attribution/references/sync-and-retry.md):
  the queue, the three scheduled jobs, the visit retry schedule and matching.
- [`shopify-order-attribution/references/dev-store-testing.md`](shopify-order-attribution/references/dev-store-testing.md):
  the end-to-end recipe on a development store.

## Using a skill

Copy or symlink a skill directory into `~/.claude/skills/` (global) or a project's
`.claude/skills/` directory. Claude Code loads it when a task matches its
description, or you can invoke it by name.
