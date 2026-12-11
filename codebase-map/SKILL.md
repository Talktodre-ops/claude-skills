---
name: codebase-map
description: Generate an interactive, drill-down map of a TypeScript codebase from the code itself, so it cannot go stale. One command reads every repo under a folder with the TypeScript compiler (ts-morph) and writes a single offline HTML page (an infinite canvas built with React Flow and ELK) plus graph.json and warnings.txt. Level 0 is the system (apps, infra repos, Postgres, Valkey or Redis with its BullMQ queues, S3, external platforms, and who calls whom); level 1 is an app (NestJS modules grouped by area and sized by lines, or Next.js routes and folders); level 2 is a module (controllers, providers, processors, entities, imports in and out); level 3 is a class or file (HTTP routes, constructor dependencies, tables, queues, schedules, spec count). Frontend RTK Query endpoints are matched to the API routes they hit, with a confidence. Includes search, breadcrumbs, a "used by" view and a list of code nothing uses. Load when someone asks how a codebase fits together, wants an architecture map or dependency graph, is onboarding onto unfamiliar repos, is auditing for dead code or oversized modules, or wants to trace a page down to the tables it touches. Ships adapters for NestJS and Next.js; explains how to add one.
---

# Codebase map

A map of how the code fits together that you explore by clicking. Each click opens
one part and shows what is inside it and what it connects to, from the whole system
down to one class.

**The principle: generated, not drawn.** Every box and arrow comes from reading the
code with the TypeScript compiler, never from someone's memory of it. A drawn
diagram is wrong the week after it is drawn; this one is rebuilt in under a minute
from whatever is checked out. When the extractor cannot work something out, it says
so in `warnings.txt` instead of guessing or dropping it.

## When to use

- Onboarding onto repos you did not write, or explaining them to someone else.
- Before a refactor: what imports this module, what does this service touch.
- Auditing: oversized modules and classes, providers registered twice, modules no
  one imports, files nothing imports, frontend calls that hit no route.
- Tracing a page down to the API routes, services and tables behind it.

Not for a single small repo you already know. Reading the code is faster there.

## The levels

| Level | Shows | Arrows |
|---|---|---|
| 0, system | Each app (grouped by repo for monorepos), infra repos, Postgres (tables per app), Valkey or Redis (one node per BullMQ queue inside), S3, external platforms grouped by brand | HTTP calls matched to routes, store clients, queues, stores an infra repo provisions, hosts named in code |
| 1, app | NestJS: modules grouped by top folder, sized by lines. Next.js: route folders (route groups folded away) and source folders | imports between modules or folders |
| 2, module or folder | Controllers, providers, processors, entities; or files | the modules or folders it imports and those that import it, tables, queues |
| 3, class or file | The node and its direct neighbours | HTTP routes, constructor dependencies, `@InjectRepository` tables, `@InjectQueue` and `@Processor` queues, `@Cron` and `@Interval`, `@OnEvent`, spec count, file path |

Frontend chain: page, then the files it imports, then the RTK Query endpoints those
files use (transitively, shown as "reaches"), then the API route each endpoint hits
with a match confidence:

- `exact`: method and every segment line up.
- `param`: a dynamic piece of the URL sat where the route has a literal, or the
  reverse, or a query string had to be guessed off the end.
- `catch-all`: only a wildcard route fits. Usually a call to a route that no longer
  exists.
- `path-only`: the path fits but the method does not. Usually a bug.
- `not-a-path`, or no URL at all: listed in the panel and in warnings.

Line counts are non-spec lines, counted like `wc -l`. Things nothing uses and calls
that hit no route are findings: the Findings panel lists them, and while it is open
every card with findings inside carries a count.

## Run it

Install once inside the skill folder (never in the repos being mapped):

```bash
cd codebase-map && npm ci
```

Then, from anywhere:

```bash
node codebase-map/map.mjs --root <folder of repos, or one repo> --out <output folder>
```

It writes `index.html`, `graph.json` and `warnings.txt`. `index.html` is one
self-contained file: the viewer is built from `viewer/` with Vite on every run and
the graph is inlined, so it opens from disk with no server and no network, and can
be put on any static host as it is. Nothing is written to the repos. Keep the output
out of any public repo: it names the client's modules, routes and tables.

Discovery: every child folder of the root with a `package.json` is a repo (or the
root itself if it has one). Each repo, and each npm workspace under it, with a
`src` folder is an app. The stack is detected from the code: a `NestFactory.create`
call means NestJS, a `next` dependency means Next.js, anything else gets the plain
file adapter (shown as an MCP server when it depends on `@modelcontextprotocol/*`).
Folders with only `.tf` files show as infra, with their resources counted by type;
OpenTofu when a script or workflow runs `tofu`. Everything skipped is listed in the
warnings.

In the viewer:

- Click a card to open it; the canvas zooms into it and lays out what is inside.
  Click a card with nothing inside to select it, double-click it to see only it and
  its neighbours. Breadcrumbs, the back arrow and Backspace go up a level.
- The panel on the right shows the selection: file path, routes with methods,
  schedules, what it depends on and what depends on it. Every row jumps to that node.
- Every level is drawn like the system: cards joined by routed, labelled arrows, with
  what calls in on the left, the level's own cards in the middle and what they reach
  on the right as muted context cards (other apps, stores, sibling modules, platforms).
  A level with more cards than fit folds its least connected ones into a "more" card;
  click it to open them. On a big level, imports between its own cards start off.
- The legend opens Connections: every kind of line on the level, split by the card it
  reaches, each with its own switch, plus one for all. HTTPS lines start off. The
  switches are remembered across levels and visits. Hover a card to see all its lines.
- Cmd or Ctrl K searches every node at every depth, including routes, tables and
  file paths. Findings lists calls that hit no route, things nothing uses and the
  scan warnings. L opens Connections, T switches the light and dark themes, F fits
  the view, ? lists the shortcuts.
- The URL hash holds the open level and the selection, so a link reopens the same
  place.

## Check it before trusting it

Spot-check three modules of different sizes: open each `*.module.ts` and one service,
and compare imports, providers, routes and tables against the panel. Then open the
page in a headless browser, click from the system down to one class, and screenshot
each level. Read `warnings.txt` from the top: the counts per category come first.

## How it works

```
discover apps
  -> per app: open a ts-morph project on src (no tests), run the stack adapter
  -> per file, any stack: store client imports, hosts in string literals, HTTP call sites
  -> match every recorded call against every route table
  -> roll line counts up the tree, write graph.json, warnings.txt, index.html
```

The graph is a tree of nodes (each has a `parent`) plus typed edges. The tree drives
drilling and breadcrumbs; edges drive arrows. The viewer draws one level at a time:
the open node's children as cards (a `group` child is drawn as a frame around its
own children), then lifts every edge that leaves a card to the right granularity: to
sibling apps or folders in the top views, to modules, files, tables, queues or hosts
deeper down. `level()` then folds the least connected cards past a budget and
marks which lines start off, and each level is laid out on demand with ELK (layered,
orthogonal arrows, big levels split into columns) and cached, so the renderer never
holds more than one level.

The viewer lives in `viewer/`: `src/model.js` indexes the graph and computes a
level, `src/layout.js` lays it out, `src/nodes.jsx` draws cards and arrows,
`src/panel.jsx` and `src/search.jsx` the panel and the search, `src/icons.jsx` the
Lucide and Simple Icons marks. `viewer/build.mjs` bundles it into one HTML file.

## Add a stack adapter

An adapter is a function `(app, project, ctx) => ownerAt`. It reads the project and
calls:

- `ctx.node(id, data)`: add or merge a node. Give `kind`, `label`, `parent`, and
  where they apply `file`, `loc`, `specs`, `unused`. `group: true` makes a node a
  transparent box that is drawn open inside its parent's view.
- `ctx.edge(from, to, kind, extra)`: kinds in use are `imports`, `injects`,
  `repository`, `registers`, `maps`, `produces`, `consumes`, `uses`, `reaches`,
  `http`, `store`, `names-host`, `re-exports`, `provisions`.
- `ctx.routes.push({ app, owner, method, path, local })`: every route the app serves.
  `local` is the path without global prefix and version.
- `ctx.calls.push({ from, app, method, url, rtk, self })`: every request the app
  makes, url folded with `evalStr(node, ':p')` so unknown parts become `:p`.
- `ctx.queue(name)`, `ctx.table(app, name)`: shared store nodes.
- `ctx.warn(category, detail)`: anything it could not resolve.
- `ctx.lines(file)`, `ctx.specs(file)`: line count and number of test files
  importing the file.

It returns `ownerAt(node)`, the graph node that owns a syntax node (the enclosing
class, else the file's module or file), so the shared scan can attach hosts, store
clients and call sites. Register it in the stack choice in `map.mjs`. In the viewer,
give new node kinds a label in `KIND_LABEL` and, if neighbours should be drawn at
that granularity, a place in `UNITS` (both in `viewer/src/model.js`), and an icon in
`KIND_ICON` (`viewer/src/icons.jsx`). New edge kinds map to an arrow style in
`catOf`.

For a non-TypeScript stack such as Django, keep the contract and change the reader:
a small script using Python's own `ast` module that emits the same nodes, edges,
routes and calls as JSON (apps, urls.py patterns as routes, models as tables, Celery
tasks as queues), merged by the adapter. Do not parse Python with regex.

## Traps

- **The repos usually have no `node_modules`.** Library symbols then do not resolve.
  Set `types: []`, treat a name imported from a package as a library reference, and
  never warn about it. Only names that should resolve inside the repo get warnings.
- **Names are constants, not literals.** Queue names, table names, route paths and
  frontend URLs live in constants, enums, object properties and small helper
  functions. Fold expressions through their declarations (and through a helper's
  return with its arguments bound); asking the checker for a literal type fails on
  any object that is not `as const`.
- **A shorthand property's symbol is the property.** `{ url }` resolves to itself;
  use the shorthand's value symbol to reach the variable.
- **`useExisting` is an alias, not a registration.** Counting it makes every aliased
  provider look registered twice.
- **A provider listed in several modules is several instances.** It is often a bug,
  so it is a warning; the class is drawn under the module that owns its folder, and
  every module lists what it registers.
- **Providers built by function calls** (`makeProvider(TOKEN, QUEUE)`) cannot be
  read statically. Warn with the source location.
- **Global prefix and URI versioning change every path.** Read `setGlobalPrefix`
  and `enableVersioning` from the bootstrap file, and match calls against both the
  full path and the controller-local path.
- **A catch-all controller matches everything.** Rank wildcard matches below any
  specific route and report them on their own; they mark calls to routes that do
  not exist.
- **Query strings glue onto the last segment** (`/orders${qs}` becomes
  `/orders:p`). Strip a hole glued to a literal; read a last segment of two holes
  both as one parameter and as more segments, and let the ranking decide.
- **Express matches paths case-insensitively** by default, so compare lowercased.
- **A relative `baseUrl` in an RTK slice** (`/api/admin`) means the app's own route
  handlers (a backend-for-frontend), not the API. Match those calls against the
  app's own Next.js route handlers.
- **Barrels make every page reach everything.** Point import edges at the file that
  declares each imported name, keep the barrel edge only so the barrel is not
  flagged unused, and do not follow re-exports when computing reach.
- **Generic call sites are guesses.** `app.get('/x', handler)` registers a route;
  `client.get('/x')` may be relative to some other service's base URL. Skip calls
  with a function argument, and match bare paths only against full route paths.
- **Default table names are snake case** of the class name in TypeORM, with or
  without a naming strategy. Explicit names win.
- **`getDescendants()` wraps every node** in ts-morph and is slow on large repos.
  Use `getDescendantsOfKind`.
- **JSON imports resolve to files outside the project.** Only draw edges to nodes
  that exist.
- **Spec counts use the compiler's import scanner** (`ts.preProcessFile`) on test
  files, so a spec that reaches a class only through a barrel is not counted.
- **"Nothing uses these" is a candidate list.** Reflection, `moduleRef.get` with a
  string, dynamic import paths built at runtime, and tests are not counted.

## Limits

- Cross-service links come only from HTTP calls that match a route. OAuth
  redirects, URLs read from environment variables at runtime, webhooks from
  outside, and message buses other than BullMQ are not drawn.
- Two apps that serve the same path (`/health`, `/posts`) make a call ambiguous;
  the first best match is drawn and the rest are listed in warnings.
- External hosts are hosts named in string literals. A link in a help text counts
  the same as an API base URL.
