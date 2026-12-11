const raw = JSON.parse(document.getElementById('graph').textContent);
export const { generated, stats } = raw;

// Well-known platforms by registrable domain. Hosts outside this list sit under "Other hosts".
const BRANDS = {
  meta: ['Meta', 'facebook.com', 'facebook.net', 'fb.com', 'fbcdn.net', 'instagram.com', 'cdninstagram.com', 'threads.net', 'whatsapp.com', 'whatsapp.net', 'm.me', 'messenger.com', 'metastatus.com'],
  tiktok: ['TikTok', 'tiktok.com', 'tiktokapis.com', 'tiktokcdn.com', 'tiktokv.com'],
  x: ['X', 'x.com', 'twitter.com', 'twimg.com', 't.co'],
  youtube: ['YouTube', 'youtube.com', 'ytimg.com', 'youtu.be'],
  linkedin: ['LinkedIn', 'linkedin.com', 'licdn.com', 'linkedin-apistatus.com'],
  pinterest: ['Pinterest', 'pinterest.com', 'pinimg.com'],
  snapchat: ['Snapchat', 'snapchat.com'],
  reddit: ['Reddit', 'reddit.com', 'redd.it'],
  bluesky: ['Bluesky', 'bsky.app', 'bsky.social'],
  telegram: ['Telegram', 'telegram.org', 't.me'],
  discord: ['Discord', 'discord.com', 'discord.gg'],
  google: ['Google', 'google.com', 'googleapis.com', 'gstatic.com', 'googleusercontent.com'],
  apple: ['Apple', 'apple.com', 'cdn-apple.com', 'mzstatic.com'],
  microsoft: ['Microsoft', 'microsoft.com', 'microsoftonline.com', 'live.com'],
  aws: ['AWS', 'amazonaws.com'],
  stripe: ['Stripe', 'stripe.com'],
  paypal: ['PayPal', 'paypal.com'],
  paystack: ['Paystack', 'paystack.co', 'paystack.com'],
  openai: ['OpenAI', 'openai.com'],
  anthropic: ['Anthropic', 'anthropic.com'],
  deepseek: ['DeepSeek', 'deepseek.com'],
  mistral: ['Mistral', 'mistral.ai'],
  brevo: ['Brevo', 'brevo.com', 'sibforms.com', 'sendinblue.com'],
  mailchimp: ['Mailchimp', 'mailchimp.com'],
  resend: ['Resend', 'resend.com'],
  twilio: ['Twilio', 'twilio.com'],
  cloudflare: ['Cloudflare', 'cloudflare.com'],
  cloudinary: ['Cloudinary', 'cloudinary.com'],
  canva: ['Canva', 'canva.com'],
  unsplash: ['Unsplash', 'unsplash.com'],
  github: ['GitHub', 'github.com', 'githubusercontent.com'],
  sentry: ['Sentry', 'sentry.io'],
  slack: ['Slack', 'slack.com'],
  shopify: ['Shopify', 'shopify.com', 'myshopify.com'],
  calcom: ['Cal.com', 'cal.com'],
  postman: ['Postman', 'postman.com', 'getpostman.com'],
};
const brandOf = new Map(Object.entries(BRANDS).flatMap(([key, [, ...domains]]) => domains.map((d) => [d, key])));

export const byId = new Map(raw.nodes.map((n) => [n.id, n]));
if (byId.has('external')) {
  Object.assign(byId.get('external'), { label: 'External platforms', group: true });
  for (const host of raw.nodes.filter((n) => n.kind === 'host')) {
    const key = brandOf.get(host.label) ?? 'other';
    const id = `platform:${key}`;
    if (!byId.has(id)) byId.set(id, { id, kind: 'platform', brand: key, label: BRANDS[key]?.[0] ?? 'Other hosts', parent: 'external' });
    host.parent = id;
  }
}

const kidsOf = new Map();
const outOf = new Map();
const inOf = new Map();
const push = (map, key, value) => (map.get(key) ?? map.set(key, []).get(key)).push(value);
for (const n of byId.values()) if (n.parent) push(kidsOf, n.parent, n);
// A processor consuming a queue depends on it, so the arrow points at the queue.
const edges = raw.edges.map((e) => (e.kind === 'consumes' ? { ...e, from: e.to, to: e.from } : e));
for (const e of edges) { push(outOf, e.from, e); push(inOf, e.to, e); }
for (const list of kidsOf.values()) list.sort((a, b) => (b.loc ?? 0) - (a.loc ?? 0) || a.label.localeCompare(b.label));

export const kids = (id) => kidsOf.get(id) ?? [];
export const chain = (id) => { const list = []; for (let n = byId.get(id); n; n = byId.get(n.parent)) list.unshift(n); return list; };
export const CLASSES = new Set(['controller', 'provider', 'processor', 'entity', 'gateway', 'resolver', 'filter']);
const COARSE = new Set(['system', 'repo', 'app', 'area', 'folder', 'store', 'db', 'external', 'platform']);
const UNITS = new Set(['module', 'file', 'page', 'route', 'layout', 'table', 'queue', 'host', 'app', 'infra', 'store', 'platform']);

export function descendants(id) {
  const all = [];
  const stack = [id];
  while (stack.length) for (const c of kids(stack.pop())) { all.push(c); stack.push(c.id); }
  return all;
}

// Where a node is drawn as a card: its parent's view, or its grandparent's when the parent is a frame.
export function contextOf(id) {
  const p = byId.get(byId.get(id)?.parent);
  if (!p) return 'system';
  return p.group && p.parent ? p.parent : p.id;
}

const BAD_MATCH = new Set(['catch-all', 'path-only', 'not-a-path']);
export const missedCall = (n) => n.kind === 'endpoint' && (!n.matches?.length || n.matches.every((m) => BAD_MATCH.has(m.confidence) || !m.route));

// Totals per node, rolled up the tree, plus the tables and queues each subtree touches.
for (const n of byId.values()) n.sum = { routes: 0, modules: 0, classes: 0, tables: 0, queues: 0, crons: 0, endpoints: 0, pages: 0, files: 0, findings: 0, processors: 0 };
const roll = (n, key, by = 1) => { for (let a = n; a; a = byId.get(a.parent)) a.sum[key] += by; };
for (const n of byId.values()) {
  if (n.routes) roll(n, 'routes', n.routes.length);
  if (n.kind === 'module') roll(n, 'modules');
  if (CLASSES.has(n.kind)) roll(n, 'classes');
  if (n.kind === 'processor') roll(n, 'processors');
  if (n.kind === 'table') roll(n, 'tables');
  if (n.kind === 'queue') roll(n, 'queues');
  if (n.kind === 'endpoint') roll(n, 'endpoints');
  if (n.kind === 'page') roll(n, 'pages');
  if (['file', 'page', 'route', 'layout'].includes(n.kind)) roll(n, 'files');
  const crons = n.schedules?.filter((s) => s.includes(': cron ')).length;
  if (crons) roll(n, 'crons', crons);
  if (n.unused || missedCall(n)) roll(n, 'findings');
}
for (const e of edges) {
  for (const [res, other] of [[e.to, e.from], [e.from, e.to]]) {
    const kind = byId.get(res)?.kind;
    if (kind !== 'table' && kind !== 'queue') continue;
    for (let a = byId.get(other); a && a.id !== 'system'; a = byId.get(a.parent)) (a[kind === 'table' ? 'touchTables' : 'touchQueues'] ??= new Set()).add(res);
  }
}

function appKind(n) {
  if (n.kind === 'infra') return n.tool === 'opentofu' ? 'OpenTofu infra' : 'Terraform infra';
  if (n.stack === 'next') return 'Next.js app';
  if (n.stack === 'nest') return !n.sum.routes && n.sum.processors ? 'NestJS worker' : 'NestJS API';
  return n.mcp ? 'MCP server' : 'Node service';
}

const KIND_LABEL = {
  system: 'System', repo: 'Repository', area: 'Area', module: 'NestJS module', folder: 'Folder', controller: 'Controller',
  provider: 'Provider', processor: 'Queue processor', entity: 'Entity', gateway: 'WebSocket gateway', resolver: 'Resolver',
  filter: 'Exception filter', table: 'Table', queue: 'Queue', file: 'File', page: 'Page', route: 'Route handler', layout: 'Layout',
  endpoint: 'API call', host: 'Host', db: 'Database', platform: 'External platform', external: 'External platforms',
  fold: 'Fewer links, click to show',
};
const STORE_LABEL = { 'store:postgres': 'Database', 'store:valkey': 'Cache and queues', 'store:s3': 'Object storage' };
export function kindLabel(n) {
  if (n.kind === 'app' || n.kind === 'infra') return appKind(n);
  if (n.kind === 'store') return STORE_LABEL[n.id] ?? 'Store';
  if (n.id === 'platform:other') return 'Hosts named in code';
  return KIND_LABEL[n.kind] ?? n.kind;
}

// "1 classes" reads wrong: the unit goes singular for one.
export const unit = (label, v) => (v !== 1 || !label.endsWith('s') ? label : label.slice(0, label.endsWith('sses') ? -2 : -1));
export const many = (label) => `${label.replace(/y$/, 'ie')}s`;
export const fmt = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v));

// The counts a card shows, most telling first.
export function facts(n) {
  const s = n.sum;
  const tables = n.touchTables?.size ?? 0;
  const queues = n.touchQueues?.size ?? 0;
  const all = {
    app: n.stack === 'next'
      ? [['pages', s.pages], ['API calls', s.endpoints], ['files', s.files]]
      : [['routes', s.routes], ['modules', s.modules], ['tables', tables], ['queues', queues]],
    infra: [['resources', Object.values(n.resources ?? {}).reduce((a, b) => a + b, 0)], ['lines', n.loc]],
    store: n.id === 'store:postgres' ? [['databases', kids(n.id).length], ['tables', s.tables]] : n.id === 'store:valkey' ? [['queues', s.queues]] : [['used by', (inOf.get(n.id) ?? []).length]],
    platform: [['hosts', kids(n.id).length]],
    area: [['modules', s.modules], ['routes', s.routes], ['tables', tables]],
    module: [['classes', s.classes], ['routes', s.routes], ['tables', tables], ['queues', queues]],
    folder: [['files', s.files], ['pages', s.pages], ['API calls', s.endpoints]],
    db: [['tables', s.tables]],
    file: [['API calls', s.endpoints]],
  }[n.kind] ?? [];
  const shown = all.filter(([, v]) => v);
  return shown.length || !n.loc || n.kind === 'infra' ? shown : [['lines', n.loc]];
}
export const factText = (n) => facts(n).map(([label, v]) => (label === 'used by' ? `used by ${fmt(v)}` : `${fmt(v)} ${unit(label, v)}`)).join(' · ');

export const CATS = {
  http: { label: 'HTTP' },
  queue: { label: 'queue' },
  data: { label: 'reads/writes' },
  storage: { label: 'objects' },
  provisions: { label: 'provisions' },
  external: { label: 'HTTPS' },
  calls: { label: 'calls' },
  injects: { label: 'injects' },
  imports: { label: 'imports' },
};
const ORDER = Object.keys(CATS);
function catOf(e) {
  const target = byId.get(e.to);
  switch (e.kind) {
    case 'http': return 'http';
    case 'produces': case 'consumes': return 'queue';
    case 'repository': case 'maps': return 'data';
    case 'registers': return target?.kind === 'queue' ? 'queue' : target?.kind === 'table' ? 'data' : 'imports';
    case 'store': return { 'store:postgres': 'data', 'store:valkey': 'queue', 'store:s3': 'storage' }[e.to] ?? 'data';
    case 'names-host': return 'external';
    case 'provisions': return 'provisions';
    case 'uses': case 'reaches': return 'calls';
    case 'injects': return 'injects';
    default: return 'imports';
  }
}

export function summarize(list) {
  const cat = list.map(catOf).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];
  const of = (kind) => new Set(list.filter((e) => byId.get(e.to)?.kind === kind).map((e) => e.to)).size;
  const n = list.filter((e) => catOf(e) === cat).length;
  let label = CATS[cat].label;
  if (cat === 'http' && n > 1) label = `HTTP · ${fmt(n)} calls`;
  else if (cat === 'data' && of('table') > 1) label = `reads/writes · ${of('table')} tables`;
  else if (cat === 'queue') label = of('queue') > 1 ? `${of('queue')} queues` : list.some((e) => e.kind === 'produces') ? 'enqueues' : list.some((e) => e.kind === 'consumes') ? 'consumes' : 'queue';
  else if (cat === 'external' && of('host') > 1) label = `HTTPS · ${of('host')} hosts`;
  else if (n > 1) label = `${label} · ${fmt(n)}`;
  return { cat, label };
}

// What a view draws: the focus's children as cards (frames open one level), its edges lifted to the
// cards they leave from, and every neighbour outside the focus lifted to a sensible unit.
export function view(focusId) {
  const focus = byId.get(focusId);
  const children = kids(focusId);
  const leaf = !children.length;
  const cards = new Map();
  const frames = [];
  for (const c of children) {
    const inner = c.group ? kids(c.id) : [c];
    // A frame around a single card adds nothing, so that card is drawn on its own.
    if (inner.length > 1) frames.push(c);
    for (const g of inner) cards.set(g.id, { n: g, frame: inner.length > 1 ? c.id : null });
  }
  if (leaf) cards.set(focusId, { n: focus, frame: null });
  const focusChain = new Set(chain(focusId).map((n) => n.id));
  const insideRep = (id) => {
    for (let n = byId.get(id); n; n = byId.get(n.parent)) {
      if (cards.has(n.id)) return n.id;
      if (n.id === focusId) return focusId;
    }
    return null;
  };
  const outsideRep = (id) => {
    if (leaf) return id;
    const path = chain(id);
    if (COARSE.has(focus.kind)) {
      const i = path.findIndex((n) => !focusChain.has(n.id));
      return path[i]?.group && path[i + 1] ? path[i + 1].id : path[i]?.id ?? id;
    }
    return [...path].reverse().find((n) => UNITS.has(n.kind))?.id ?? id;
  };
  const agg = new Map();
  const outside = new Map();
  const add = (a, b, e, side) => {
    if (!a || !b || a === b || a === focusId && !leaf || b === focusId && !leaf) return;
    if (side && focusChain.has(side === 'out' ? b : a)) return;
    const key = `${a}>${b}`;
    (agg.get(key) ?? agg.set(key, { id: key, source: a, target: b, raw: [] }).get(key)).raw.push(e);
    if (side) {
      const other = side === 'out' ? b : a;
      const o = outside.get(other) ?? outside.set(other, { n: byId.get(other), in: 0, out: 0 }).get(other);
      o[side]++;
    }
  };
  const scope = leaf ? [focus] : descendants(focusId);
  for (const s of scope) {
    const from = insideRep(s.id);
    for (const e of outOf.get(s.id) ?? []) {
      const to = insideRep(e.to);
      if (to) add(from, to, e);
      else add(from, outsideRep(e.to), e, 'out');
    }
    for (const e of inOf.get(s.id) ?? []) if (!insideRep(e.from)) add(outsideRep(e.from), from, e, 'in');
  }
  const links = [...agg.values()].map((a) => ({ ...a, ...summarize(a.raw) }));
  return { focus, leaf, cards: [...cards.values()], frames, outside: [...outside.values()].filter((o) => o.n), links };
}

const BUDGET = { inner: 24, side: 12 };
const STRUCTURAL = new Set(['imports', 'injects', 'calls']);
const noun = (members) => {
  const kinds = new Set(members.map((m) => kindLabel(m)));
  if (kinds.size > 1) return '';
  const label = many(kindLabel(members[0]));
  return ` ${/^.[a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label}`;
};

// A level as drawn: the view above, with platforms outside it gathered into one frame and the
// least connected cards folded into a "more" card once a level outgrows its budget. Each link
// carries a key, its kind and the outside card it reaches, which the line toggles switch on.
// Lines to other systems rank a card far above imports between its siblings.
export function level(focusId, open) {
  const v = view(focusId);
  const items = new Map();
  for (const c of v.cards) items.set(c.n.id, { n: c.n, frame: c.frame, side: null });
  for (const o of v.outside) items.set(o.n.id, { n: o.n, frame: o.n.kind === 'platform' ? 'external' : null, side: o.out ? 'out' : 'in' });
  const frames = new Map(v.frames.map((f) => [f.id, { n: f, side: null, absorb: f.kind === 'external' }]));
  if (!frames.has('external') && [...items.values()].some((i) => i.frame === 'external')) frames.set('external', { n: byId.get('external'), side: 'out', absorb: true });
  const weight = new Map();
  for (const l of v.links) for (const id of [l.source, l.target]) weight.set(id, (weight.get(id) ?? 0) + l.raw.length * (STRUCTURAL.has(l.cat) ? 1 : 10));
  const foldOf = new Map();
  for (const side of [null, 'in', 'out']) {
    const ids = [...items.values()].filter((i) => i.side === side && !frames.get(i.frame)?.absorb).map((i) => i.n.id);
    const budget = side ? BUDGET.side : BUDGET.inner;
    if (ids.length <= budget) continue;
    const rest = ids.sort((a, b) => (weight.get(b) ?? 0) - (weight.get(a) ?? 0)).slice(budget - 1);
    const members = rest.map((m) => items.get(m).n);
    const id = `fold:${focusId}:${side ?? 'inner'}`;
    const n = Object.assign(byId.get(id) ?? {}, {
      id, kind: 'fold', label: `${members.length} more${noun(members)}`, members,
      loc: members.reduce((sum, m) => sum + (m.loc ?? 0), 0), sum: { findings: members.reduce((sum, m) => sum + (m.sum?.findings ?? 0), 0) },
    });
    byId.set(id, n);
    if (open.has(id)) {
      frames.set(id, { n, side, absorb: true });
      for (const m of rest) items.get(m).frame = id;
    } else {
      for (const m of rest) { items.delete(m); foldOf.set(m, id); }
      items.set(id, { n, frame: null, side });
    }
  }
  for (const [id, f] of frames) {
    const members = [...items.values()].filter((i) => i.frame === id);
    if (members.length < (f.absorb ? 1 : 2)) { frames.delete(id); for (const m of members) m.frame = null; }
  }
  const merged = new Map();
  for (const l of v.links) {
    const [s, t] = [foldOf.get(l.source) ?? l.source, foldOf.get(l.target) ?? l.target];
    if (s === t) continue;
    const key = `${s}>${t}`;
    (merged.get(key) ?? merged.set(key, { id: key, source: s, target: t, raw: [] }).get(key)).raw.push(...l.raw);
  }
  const links = [...merged.values()].map((l) => {
    const sum = summarize(l.raw);
    const other = items.get(l.target)?.side ? l.target : items.get(l.source)?.side ? l.source : null;
    return { ...l, ...sum, keys: [`${sum.cat}|${other ?? 'inside'}`] };
  });
  // On a big level, imports between its own cards would bury the lines that matter, so they start
  // off and do not shape the layout. HTTPS lines start off everywhere.
  const inner = [...items.values()].filter((i) => !i.side).length;
  const big = inner > 14 || links.filter((l) => STRUCTURAL.has(l.cat) && l.keys[0].endsWith('|inside')).length > 30;
  const quiet = new Set(links.flatMap((l) => l.keys).filter((k) => k.startsWith('external|') || (big && k.endsWith('|inside') && STRUCTURAL.has(k.split('|')[0]))));
  return { focus: v.focus, leaf: v.leaf, items: [...items.values()], frames: [...frames.values()], links, quiet, big };
}

// Neighbours of one node for the details panel, lifted the same way its own view would lift them.
export function neighbours(id) {
  const v = view(id);
  const list = (side) => v.outside.filter((o) => o[side]).map((o) => ({
    n: o.n,
    count: o[side],
    ...summarize(v.links.filter((l) => (side === 'out' ? l.target : l.source) === o.n.id).flatMap((l) => l.raw)),
  })).sort((a, b) => b.count - a.count);
  return { uses: list('out'), usedBy: list('in') };
}

export const findings = {
  missed: [...byId.values()].filter(missedCall),
  unused: [...byId.values()].filter((n) => n.unused).sort((a, b) => (b.loc ?? 0) - (a.loc ?? 0)),
  warnings: Object.entries(Object.groupBy(raw.warnings ?? [], (w) => w.category)),
};

const searchable = [...byId.values()].filter((n) => n.id !== 'system').map((n) => ({
  n,
  name: n.label.toLowerCase(),
  extra: [n.table, n.file, ...(n.routes ?? []).map((r) => `${r.method} ${r.path}`), ...(n.requests ?? []), ...(n.hosts ?? [])].filter(Boolean).join('\n').toLowerCase(),
}));
export function search(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits = [];
  for (const s of searchable) {
    const rank = s.name === q ? 0 : s.name.startsWith(q) ? 1 : s.name.includes(q) ? 2 : s.extra.includes(q) ? 3 : -1;
    if (rank < 0) continue;
    const route = rank === 3 ? s.n.routes?.find((r) => `${r.method} ${r.path}`.toLowerCase().includes(q)) : null;
    hits.push({ n: s.n, rank, match: route ? `${route.method} ${route.path}` : rank === 3 ? s.extra.split('\n').find((x) => x.includes(q)) : null });
  }
  return hits.sort((a, b) => a.rank - b.rank || (b.n.loc ?? 0) - (a.n.loc ?? 0)).slice(0, 60);
}
