import ELK from 'elkjs/lib/elk.bundled.js';
import { summarize } from './model.js';

const elk = new ELK();
const COMPACT = new Set(['table', 'queue', 'endpoint', 'host', 'file', 'page', 'route', 'layout']);
const SERVICE = new Set(['app', 'infra', 'store']);
export const ROW = 22;
const MAX_ROWS = 6;
const GAP = 16;
const PAD = { top: 52, side: 20, bottom: 20 };

export function rows(n) {
  if (n.routes?.length) return n.routes.map((r) => ({ tag: r.method, text: r.path }));
  return (n.schedules ?? []).map((s) => {
    const [handler, rule] = s.split(/: (.*)/);
    return { tag: rule.startsWith('cron') ? 'CRON' : 'EVERY', text: rule.replace(/^(cron|interval) /, ''), note: handler };
  });
}

function measure(n, focus, outside) {
  if (focus.id === 'system' && SERVICE.has(n.kind)) return { variant: 'service', w: 288, h: 128 };
  if (n.kind === 'platform') return { variant: 'platform', w: 196, h: 56 };
  if (COMPACT.has(n.kind)) return { variant: 'compact', w: 248, h: 46 };
  const count = outside ? 0 : rows(n).length;
  const shown = Math.min(count, MAX_ROWS) + (count > MAX_ROWS ? 1 : 0);
  return { variant: 'card', w: count ? 300 : 272, h: 60 + (shown ? shown * ROW + 16 : 0) };
}

// Arrows to a card inside a frame that stands for its cards (platforms, folded cards) end at the frame.
function absorb(links, frameOf, absorbing) {
  const merged = new Map();
  for (const l of links) {
    const lift = (id) => (absorbing.has(frameOf.get(id)) ? frameOf.get(id) : id);
    const [s, t] = [lift(l.source), lift(l.target)];
    if (s === t) continue;
    const key = `${s}>${t}`;
    const m = merged.get(key) ?? merged.set(key, { id: key, source: s, target: t, raw: [], keys: new Set() }).get(key);
    m.raw.push(...l.raw);
    for (const k of l.keys) m.keys.add(k);
  }
  return [...merged.values()].map((l) => ({ ...l, keys: [...l.keys], ...summarize(l.raw) }));
}

// Left to right in rows no wider than maxWidth.
function shelf(items, maxWidth) {
  let x = 0, y = 0, rowH = 0, w = 0;
  const at = items.map((it) => {
    if (x > 0 && x + it.w > maxWidth) { x = 0; y += rowH + GAP; rowH = 0; }
    const p = { it, x, y };
    x += it.w + GAP;
    rowH = Math.max(rowH, it.h);
    w = Math.max(w, x - GAP);
    return p;
  });
  return { at, w, h: y + rowH };
}

// A big level's own cards stand in a few columns between what calls in and what they reach,
// so the canvas stays about as wide as it is tall. Partitions keep each column in place.
function columns(v, sized, frameOf, free) {
  const blocks = [
    ...v.frames.filter((f) => !f.side && !free.includes(f)).map((f) => ({ id: f.n.id, h: [...sized.values()].filter((s) => frameOf.get(s.n.id) === f.n.id).reduce((sum, s) => sum + s.h + 16, PAD.top + PAD.bottom) })),
    ...[...sized.values()].filter((s) => !s.side && !frameOf.has(s.n.id)).map((s) => ({ id: s.n.id, h: s.h + 32 })),
  ];
  const total = blocks.reduce((sum, b) => sum + b.h, 0);
  let k = 1;
  if (v.big) while (total / k > ((k + 2) * 420) / 1.5) k++;
  const col = new Map();
  let filled = 0;
  for (const b of blocks) { col.set(b.id, 1 + Math.min(k - 1, Math.floor((filled / total) * k))); filled += b.h; }
  return (id, side) => (side === 'in' ? 0 : side === 'out' ? k + 1 : col.get(id) ?? 1);
}

export async function layout(v) {
  const sized = new Map();
  const frameOf = new Map();
  for (const i of v.items) {
    sized.set(i.n.id, { n: i.n, side: i.side, ...measure(i.n, v.focus, !!i.side) });
    if (i.frame) frameOf.set(i.n.id, i.frame);
  }
  const absorbing = new Set(v.frames.filter((f) => f.absorb).map((f) => f.n.id));
  const links = absorb(v.links, frameOf, absorbing);
  // Lines that start off do not shape the layout.
  const drawn = links.filter((l) => !l.keys.every((k) => v.quiet.has(k)));
  const linked = new Set(drawn.flatMap((l) => [l.source, l.target]));
  const members = (id) => [...sized.values()].filter((s) => frameOf.get(s.n.id) === id);
  // Frames no arrow touches are packed into a grid beside the graph instead of joining it.
  const free = v.frames.filter((f) => !linked.has(f.n.id) && !members(f.n.id).some((s) => linked.has(s.n.id)));
  const part = columns(v, sized, frameOf, free);
  const elkNode = (s, nested) => ({
    id: s.n.id, width: s.w, height: s.h,
    layoutOptions: nested ? {} : { 'elk.partitioning.partition': part(s.n.id, s.side) },
  });
  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      // The system reads top to bottom: clients, services, then stores. Deeper levels read left to
      // right: what calls in, what is inside, what it reaches.
      'elk.direction': v.focus.id === 'system' ? 'DOWN' : 'RIGHT',
      'elk.layered.mergeEdges': String(v.focus.id !== 'system'),
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.partitioning.activate': 'true',
      'elk.layered.spacing.nodeNodeBetweenLayers': '80',
      'elk.spacing.nodeNode': '32',
      'elk.spacing.edgeNode': '24',
      'elk.spacing.edgeEdge': '14',
      'elk.layered.spacing.edgeNodeBetweenLayers': '24',
      'elk.layered.spacing.edgeEdgeBetweenLayers': '12',
      'elk.spacing.edgeLabel': '4',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.spacing.componentComponent': '64',
    },
    children: [
      ...v.frames.filter((f) => !free.includes(f)).map((f) => ({
        id: f.n.id,
        layoutOptions: {
          'elk.partitioning.partition': part(f.n.id, f.side),
          'elk.padding': `[top=${PAD.top},left=${PAD.side},bottom=${PAD.bottom},right=${PAD.side}]`,
          'elk.spacing.nodeNode': '16',
          ...(f.absorb && { 'elk.algorithm': 'rectpacking', 'elk.hierarchyHandling': 'SEPARATE_CHILDREN', 'elk.aspectRatio': '1.6' }),
        },
        children: members(f.n.id).map((s) => elkNode(s, true)),
      })),
      ...[...sized.values()].filter((s) => !frameOf.has(s.n.id)).map((s) => elkNode(s)),
    ],
    edges: drawn.map((l) => ({
      id: l.id, sources: [l.source], targets: [l.target],
      labels: [{ text: l.label, width: l.label.length * 6.6 + 22, height: 22, layoutOptions: { 'elk.edgeLabels.placement': 'CENTER' } }],
    })),
  };
  const out = await elk.layout(graph);
  const abs = new Map([['root', { x: 0, y: 0 }]]);
  const nodes = [];
  const walk = (node, ox, oy) => {
    for (const c of node.children ?? []) {
      const x = ox + c.x, y = oy + c.y;
      abs.set(c.id, { x, y });
      nodes.push({ id: c.id, x, y, w: c.width, h: c.height, frame: !sized.has(c.id), count: c.children?.length });
      walk(c, x, y);
    }
  };
  walk(out, 0, 0);
  let y = 0;
  for (const f of free) {
    const list = members(f.n.id);
    const fit = Math.max(1, Math.floor(((out.height ?? 0) - PAD.top - PAD.bottom + GAP) / (list[0].h + GAP)));
    const cols = Math.max(1, Math.min(6, Math.ceil(list.length / fit)));
    const inner = shelf(list, cols * (Math.max(...list.map((m) => m.w)) + GAP));
    const x = (out.width ?? 0) + 72;
    const h = inner.h + PAD.top + PAD.bottom;
    nodes.push({ id: f.n.id, x, y, w: inner.w + PAD.side * 2, h, frame: true, count: list.length });
    for (const p of inner.at) nodes.push({ id: p.it.n.id, x: x + PAD.side + p.x, y: y + PAD.top + p.y, w: p.it.w, h: p.it.h });
    y += h + 32;
  }
  const routes = new Map(out.edges.map((e) => {
    const o = abs.get(e.container ?? 'root') ?? { x: 0, y: 0 };
    const s = e.sections?.[0];
    const points = s ? [s.startPoint, ...(s.bendPoints ?? []), s.endPoint].map((p) => ({ x: p.x + o.x, y: p.y + o.y })) : null;
    const lb = e.labels?.[0];
    return [e.id, { points, label: lb && { x: lb.x + o.x + lb.width / 2, y: lb.y + o.y + lb.height / 2 } }];
  }));
  return { nodes, routes, links, sized, frameOf };
}
