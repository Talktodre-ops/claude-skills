// Matches client requests (`/tags/:p/items`) to server routes by path pattern.
// Express matches paths case-insensitively by default, so literals are compared lowercased.
const PARAM = ':';
const REST = '**';
const segment = (s) => (s.includes(':') ? PARAM : s.startsWith('*') || s.startsWith('{*') ? '*' : s.toLowerCase());

// `/ads/campaigns${query}` ends in a hole glued to a literal: almost always a query string.
// A last segment of two holes (`${id}${suffix}`) is read both as one parameter and as
// a parameter followed by more segments; the ranking picks the better fit.
function clientShapes(path) {
  const parts = path.split(/[?#]/)[0].split('/').filter(Boolean);
  const last = parts.at(-1) ?? '';
  const glued = /^([^:]+):p$/.exec(last);
  if (glued) parts[parts.length - 1] = glued[1];
  const segs = parts.map(segment);
  if ((last.match(/:p/g) ?? []).length < 2) return [{ segs, guessed: !!glued }];
  return [{ segs, guessed: true }, { segs: [...segs.slice(0, -1), REST], guessed: false }];
}

// A URL whose base is unresolved (`:p/tags`) keeps only its path; absolute URLs go to other hosts.
function pathOf(url) {
  if (/^[a-z]+:\/\//i.test(url)) return null;
  if (url.startsWith('/')) return url;
  const slash = url.indexOf('/');
  return url.startsWith(':p') && slash > 0 ? url.slice(slash) : null;
}

function compare(client, route) {
  const m = { loose: 0, hits: 0, aligned: 0, wildcard: false };
  for (let i = 0; i < route.length; i++) {
    if (route[i] === '*') return { ...m, wildcard: true };
    if (client[i] === REST) return { ...m, aligned: m.aligned + (route[i] === PARAM), loose: m.loose + (route[i] === PARAM ? 1 : 2) };
    if (client[i] === undefined) return null;
    if (route[i] === client[i]) route[i] === PARAM ? m.aligned++ : m.hits++;
    else if (route[i] === PARAM || client[i] === PARAM) m.loose++;
    else return null;
  }
  return client.length === route.length ? m : null;
}

// Better first: method agrees, not a catch-all, fewer loose segments, more literal hits, more aligned parameters.
const rank = (m) => [m.methodOk ? 1 : 0, m.wildcard ? 0 : 1, -m.loose, m.hits, m.aligned];
const better = (a, b) => {
  const [x, y] = [rank(a), rank(b)];
  const i = x.findIndex((v, k) => v !== y[k]);
  return i < 0 ? 0 : x[i] > y[i] ? 1 : -1;
};

export function matchCalls(calls, routes, ctx) {
  const compiled = routes.map((r) => ({ r, variants: [r.path, r.local].map((p) => p.split('/').filter(Boolean).map(segment)) }));
  for (const call of calls) {
    const path = pathOf(call.url);
    const shapes = path ? clientShapes(path) : [{ segs: [] }];
    const segs = shapes[0].segs;
    const node = call.rtk ? ctx.nodes.get(call.from) : null;
    const request = `${call.method} ${call.url}`;
    if (!segs.some((s) => s !== PARAM && s !== REST)) {
      if (node) (node.matches ??= []).push({ request, confidence: 'not-a-path' });
      continue;
    }
    let best = [];
    for (const { r, variants } of compiled) {
      if (call.self ? r.app !== call.app : r.app === call.app) continue;
      // A bare path in a generic call may be relative to some client's own base URL, so only the full route counts.
      const forms = call.rtk || call.url.startsWith(':p') ? variants : variants.slice(0, 1);
      for (const [v, { segs: client, guessed }] of forms.flatMap((v) => shapes.map((c) => [v, c]))) {
        const m = compare(client, v);
        if (!m) continue;
        Object.assign(m, { r, methodOk: r.method === call.method || r.method === 'ALL' });
        if (guessed) m.loose++;
        const cmp = best.length ? better(m, best[0]) : 1;
        if (cmp > 0) best = [m];
        else if (cmp === 0 && !best.some((b) => b.r === r)) best.push(m);
      }
    }
    const top = best[0];
    const confidence = !top ? 'unmatched' : !top.methodOk ? 'path-only' : top.wildcard ? 'catch-all' : top.loose ? 'param' : 'exact';
    // Generic call sites are only a guess at what is an HTTP call, so they need a clear match.
    if (!call.rtk && (!top || !top.methodOk || top.wildcard || segs[0] === PARAM || top.hits <= top.loose)) continue;
    if (node) (node.matches ??= []).push({ request, confidence, route: top && `${top.r.method} ${top.r.path}`, alternatives: best.length - 1 || undefined });
    if (!top) continue;
    if (best.length > 1) ctx.warn('ambiguous-route-match', `${request} from ${call.from} fits ${best.map((b) => `${b.r.method} ${b.r.path}`).join(' | ')}`);
    ctx.edge(call.from, top.r.owner, 'http', { label: `${top.r.method} ${top.r.path}`, confidence });
  }
}
