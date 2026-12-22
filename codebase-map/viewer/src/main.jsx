import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Background, BackgroundVariant, MiniMap, ReactFlow, ReactFlowProvider, getViewportForBounds, useReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/base.css';
import { ArrowLeft, Cable, ChevronRight, Keyboard, Maximize, Minus, Moon, PanelRight, Plus, Search as SearchIcon, Sun, TriangleAlert, X } from 'lucide-react';
import './styles.css';
import { byId, CATS, chain, contextOf, factText, findings, kids, kindLabel, level, many } from './model.js';
import { layout } from './layout.js';
import { CardNode, FlowEdge, FrameNode } from './nodes.jsx';
import { Connections, Details, EdgeDetails, Findings } from './panel.jsx';
import { Search } from './search.jsx';

const nodeTypes = { card: CardNode, frame: FrameNode };
const edgeTypes = { flow: FlowEdge };
const LABELLED = new Set(['http', 'queue', 'data', 'storage', 'provisions', 'external']);
const FIT = { min: 0.05, max: 1.1, pad: { top: 48, left: 48, right: 48, bottom: 96 } };
const PAINT = {
  light: { dot: '#cfd4dd', mask: 'rgba(236, 239, 244, 0.72)', bg: '#ffffff', card: '#c4cad6', frame: '#eceef3' },
  dark: { dot: '#272c37', mask: 'rgba(10, 12, 17, 0.72)', bg: '#151922', card: '#3a4152', frame: '#1c212c' },
};

// A level is laid out once per set of opened "more" cards and kept.
const scenes = new Map();
function scene(focus, open) {
  const key = `${focus}|${open.join(',')}`;
  if (!scenes.has(key)) {
    scenes.set(key, (async () => {
      const v = level(focus, new Set(open));
      const placed = await layout(v);
      const rects = new Map(placed.nodes.map((p) => [p.id, p]));
      const xs = placed.nodes.flatMap((p) => [p.x, p.x + p.w]), ys = placed.nodes.flatMap((p) => [p.y, p.y + p.h]);
      const bounds = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
      return { key, focus, v, ...placed, rects, bounds };
    })());
  }
  return scenes.get(key);
}

const stored = (name, fallback) => { try { return JSON.parse(localStorage.getItem(name)) ?? fallback; } catch { return fallback; } };

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  return { focus: byId.has(p.get('f')) ? p.get('f') : 'system', sel: byId.has(p.get('s')) ? p.get('s') : null };
}
const hashOf = ({ focus, sel }) => new URLSearchParams(sel ? { f: focus, s: sel } : { f: focus }).toString();

function App() {
  const rf = useReactFlow();
  const wrap = useRef(null);
  const motion = useRef({ type: 'initial' });
  const shown = useRef(null);
  const [nav, setNav] = useState(readHash);
  const [s, setS] = useState(null);
  const [hover, setHover] = useState(null);
  const [edge, setEdge] = useState(null);
  const [mode, setMode] = useState('details');
  const [searching, setSearching] = useState(false);
  const [help, setHelp] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('codebase-map-theme') ?? 'light');
  const [opened, setOpened] = useState([]);
  const [lines, setLines] = useState(() => stored('codebase-map-lines', {}));
  const [wiring, setWiring] = useState(false);
  const isOn = useCallback((key) => lines[key] ?? !s?.v.quiet.has(key), [lines, s]);
  const setLine = useCallback((keys, on) => setLines((prev) => Object.fromEntries([...Object.entries(prev), ...keys.map((k) => [k, on])])), []);
  useEffect(() => localStorage.setItem('codebase-map-lines', JSON.stringify(lines)), [lines]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('codebase-map-theme', theme);
  }, [theme]);
  useEffect(() => {
    const on = () => setNav(readHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const open = opened.filter((id) => id.startsWith(`fold:${nav.focus}:`));
  const openKey = open.join(',');
  useEffect(() => {
    let live = true;
    scene(nav.focus, openKey ? openKey.split(',') : []).then((next) => live && setS(next));
    return () => { live = false; };
  }, [nav.focus, openKey]);
  const toggleFold = useCallback((id) => setOpened((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])), []);

  const go = useCallback(async (next, type = 'none', from) => {
    if (type === 'down' && s?.rects.has(from)) {
      const r = s.rects.get(from);
      await rf.setCenter(r.x + r.w / 2, r.y + r.h / 2, { zoom: Math.min(rf.getViewport().zoom * 2.2, 2), duration: 260 });
    }
    motion.current = { type, from };
    setEdge(null);
    setHover(null);
    const hash = hashOf(next);
    if (location.hash.slice(1) === hash) setNav(readHash());
    else location.hash = hash;
  }, [rf, s]);
  const enter = useCallback((id) => go({ focus: id }, 'down', id), [go]);
  const reveal = useCallback((id) => { setSearching(false); go({ focus: contextOf(id), sel: id }, 'jump'); }, [go]);
  const up = useCallback(() => nav.focus !== 'system' && go({ focus: contextOf(nav.focus), sel: nav.focus }, 'up', nav.focus), [go, nav.focus]);

  // Each level enters with a short zoom: into the card that was opened, or out of the one that was left.
  useEffect(() => {
    if (!s || s.focus !== nav.focus) return;
    const m = motion.current;
    motion.current = { type: 'none' };
    const changed = shown.current !== s.key;
    shown.current = s.key;
    const W = wrap.current.clientWidth, H = wrap.current.clientHeight;
    const target = getViewportForBounds(s.bounds, W, H, FIT.min, FIT.max, FIT.pad);
    const at = (r, zoom) => ({ zoom, x: W / 2 - (r.x + r.w / 2) * zoom, y: H / 2 - (r.y + r.h / 2) * zoom });
    const sel = nav.sel && s.rects.get(nav.sel);
    if ((m.type === 'jump' || m.type === 'initial') && sel) {
      if (changed) rf.setViewport(target);
      rf.setViewport(at(sel, Math.max(target.zoom, 0.9)), { duration: m.type === 'initial' ? 0 : 480 });
    } else if (changed) {
      if (m.type === 'initial') return void rf.setViewport(target);
      const start = m.type === 'up' && s.rects.has(m.from) ? at(s.rects.get(m.from), 1.6)
        : { zoom: target.zoom * 0.72, x: W / 2 - (W / 2 - target.x) * 0.72, y: H / 2 - (H / 2 - target.y) * 0.72 };
      rf.setViewport(start);
      rf.setViewport(target, { duration: 420 });
    }
  }, [s, nav, rf]);

  // A selection folded into a "more" card opens that card, so search and links can reach it.
  useEffect(() => {
    if (!s || s.focus !== nav.focus || !nav.sel || s.rects.has(nav.sel)) return;
    const fold = s.v.items.find((i) => i.n.kind === 'fold' && i.n.members.some((m) => m.id === nav.sel));
    if (!fold) return;
    motion.current = { type: 'jump' };
    toggleFold(fold.n.id);
  }, [s, nav, toggleFold]);

  const fit = useCallback(() => s && rf.setViewport(getViewportForBounds(s.bounds, wrap.current.clientWidth, wrap.current.clientHeight, FIT.min, FIT.max, FIT.pad), { duration: 300 }), [rf, s]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching((v) => !v); return; }
      if (searching || e.target.closest?.('input, textarea')) return;
      if (e.key === '/') { e.preventDefault(); setSearching(true); }
      else if (e.key === 'Escape') { if (help) setHelp(false); else if (edge) setEdge(null); else if (nav.sel) go({ focus: nav.focus }); else if (mode === 'findings') setMode('details'); }
      else if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowUp')) up();
      else if (e.key === 'Enter' && nav.sel && kids(nav.sel).length) enter(nav.sel);
      else if (e.key === 'f') fit();
      else if (e.key === '=' || e.key === '+') rf.zoomIn({ duration: 200 });
      else if (e.key === '-') rf.zoomOut({ duration: 200 });
      else if (e.key === 't') setTheme((t) => (t === 'light' ? 'dark' : 'light'));
      else if (e.key === 'i') setMode((m) => (m === 'findings' ? 'details' : 'findings'));
      else if (e.key === 'l') setWiring((v) => !v);
      else if (e.key === '?') setHelp((v) => !v);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [searching, help, edge, nav, mode, go, up, enter, fit, rf]);

  const active = hover ?? nav.sel;
  const near = useMemo(() => {
    if (!s || !active || !s.rects.has(active)) return null;
    const set = new Set([active]);
    if (s.frameOf.has(active)) set.add(s.frameOf.get(active));
    for (const l of [...s.v.links, ...s.links]) {
      if (l.source === active) set.add(l.target);
      if (l.target === active) set.add(l.source);
    }
    return set;
  }, [s, active]);

  const nodes = useMemo(() => {
    if (!s) return [];
    const leafFocus = s.v.leaf;
    return s.nodes.map((p) => {
      const base = { id: p.id, position: { x: p.x, y: p.y }, width: p.w, height: p.h, draggable: false };
      if (p.frame) {
        const n = byId.get(p.id);
        const title = n ? n.label : many(kindLabel({ kind: p.kind }));
        const count = (n && n.kind !== 'external' && factText(n)) || `${p.count}`;
        const fold = n?.kind === 'fold';
        return {
          ...base, type: 'frame', zIndex: 0, selectable: false,
          data: { n, title, count: fold ? 'click to fold' : count, w: p.w, h: p.h, drill: fold || (!!n && kids(n.id).length > 0), onOpen: fold ? toggleFold : enter },
        };
      }
      const sz = s.sized.get(p.id);
      const cls = [nav.sel === p.id && 'is-sel', near && !near.has(p.id) && 'dim'].filter(Boolean).join(' ');
      return { ...base, type: 'card', zIndex: 2, className: cls, data: { ...sz, w: p.w, h: p.h, drill: !leafFocus && kids(p.id).length > 0, findings: mode === 'findings' } };
    });
  }, [s, near, nav.sel, mode, enter, toggleFold]);

  const edges = useMemo(() => {
    if (!s) return [];
    const frame = active && s.frameOf.get(active);
    // Labels stay readable only while few lines are showing; the rest name themselves on hover.
    const labelled = s.links.filter((l) => l.keys.some(isOn)).length <= 18;
    return s.links.flatMap((l) => {
      const touches = [active, frame].includes(l.source) || [active, frame].includes(l.target);
      const hl = !!near && touches && near.has(l.source) && near.has(l.target);
      if (!hl && !l.keys.some(isOn)) return [];
      const state = !near ? '' : hl ? 'hl' : 'dim';
      return [{
        id: l.id, source: l.source, target: l.target, type: 'flow', zIndex: hl ? 3 : 1,
        data: {
          route: s.routes.get(l.id), rects: { s: s.rects.get(l.source), t: s.rects.get(l.target) }, cat: l.cat, label: l.label, state,
          showLabel: hl || (labelled && LABELLED.has(l.cat) && state !== 'dim'), onPick: () => setEdge(l),
        },
      }];
    });
  }, [s, near, active, isOn]);

  const rows = useMemo(() => Object.values(Object.groupBy(s?.v.links ?? [], (l) => l.keys[0])).map((list) => {
    const [cat, other] = list[0].keys[0].split(/\|(.*)/);
    const to = list[0].target === other;
    return { key: list[0].keys[0], cat, other: byId.get(other), to, count: list.reduce((sum, l) => sum + l.raw.length, 0) };
  }), [s]);

  const onNodeClick = useCallback((_, node) => {
    if (node.type !== 'card') return;
    if (node.id.startsWith('fold:')) return toggleFold(node.id);
    const side = s.sized.get(node.id)?.side;
    if (kids(node.id).length && !s.v.leaf) return side ? go({ focus: node.id }, 'jump') : enter(node.id);
    if (side) return reveal(node.id);
    go({ focus: nav.focus, sel: node.id });
  }, [s, nav.focus, go, enter, reveal, toggleFold]);
  const onNodeDoubleClick = useCallback((_, node) => node.type === 'card' && !node.id.startsWith('fold:') && !kids(node.id).length && go({ focus: node.id }, 'down', node.id), [go]);

  const cats = useMemo(() => [...new Set(s?.links.map((l) => l.cat))].sort((a, b) => Object.keys(CATS).indexOf(a) - Object.keys(CATS).indexOf(b)), [s]);
  const crumbs = chain(nav.focus).filter((n, i, all) => !n.group || i === all.length - 1);

  return (
    <div className="app">
      <header className="bar">
        <div className="brand"><span className="logo"><svg viewBox="0 0 24 24" width="16" height="16"><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" opacity=".55" /><rect x="3" y="14" width="7" height="7" rx="2" opacity=".55" /><rect x="14" y="14" width="7" height="7" rx="2" /></svg></span>Codebase map</div>
        <button type="button" className="icon-btn" aria-label="Up one level" title="Up one level (Backspace)" disabled={nav.focus === 'system'} onClick={up}><ArrowLeft size={16} /></button>
        <nav className="crumbs" aria-label="Breadcrumb">
          {crumbs.map((n, i) => (
            <span key={n.id} className="crumb">
              {i > 0 && <ChevronRight size={14} className="sep" />}
              <button type="button" aria-current={n.id === nav.focus ? 'page' : undefined} onClick={() => n.id !== nav.focus && go({ focus: n.id, sel: crumbs[i + 1]?.id }, 'up', crumbs[i + 1]?.id)}>{n.label}</button>
            </span>
          ))}
        </nav>
        <div className="bar-right">
          <button type="button" className="search-btn" onClick={() => setSearching(true)}><SearchIcon size={15} />Search<kbd>⌘K</kbd></button>
          <button type="button" className={`btn findings-btn${mode === 'findings' ? ' on' : ''}`} onClick={() => setMode((m) => (m === 'findings' ? 'details' : 'findings'))}>
            <TriangleAlert size={14} />Findings<span className="count">{findings.missed.length + findings.unused.length}</span>
          </button>
          <button type="button" className="icon-btn" aria-label="Toggle theme" title="Toggle theme (T)" onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>{theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}</button>
          <button type="button" className="icon-btn" aria-label="Toggle panel" title="Toggle panel" onClick={() => setMode((m) => (m === 'closed' ? 'details' : 'closed'))}><PanelRight size={16} /></button>
        </div>
      </header>
      <main className="body">
        <div className="canvas" ref={wrap}>
          <svg className="defs" aria-hidden="true">
            <defs>
              {Object.keys(CATS).map((c) => (
                <marker key={c} id={`arrow-${c}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                  <path d="M1,1.5 L9,5 L1,8.5 Z" className={`arrow cat-${c}`} />
                </marker>
              ))}
            </defs>
          </svg>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodeClick={onNodeClick}
            onNodeDoubleClick={onNodeDoubleClick}
            onNodeMouseEnter={(_, node) => node.type === 'card' && setHover(node.id)}
            onNodeMouseLeave={() => setHover(null)}
            onPaneClick={() => { setEdge(null); if (nav.sel) go({ focus: nav.focus }); }}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            zoomOnDoubleClick={false}
            minZoom={FIT.min}
            maxZoom={2.5}
            onlyRenderVisibleElements
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color={PAINT[theme].dot} />
            <MiniMap pannable zoomable className="minimap" nodeBorderRadius={6} bgColor={PAINT[theme].bg} maskColor={PAINT[theme].mask} nodeColor={(n) => PAINT[theme][n.type]} />
          </ReactFlow>
          <div className="dock">
            <div className="zoom">
              <button type="button" aria-label="Zoom in" title="Zoom in (+)" onClick={() => rf.zoomIn({ duration: 200 })}><Plus size={16} /></button>
              <button type="button" aria-label="Zoom out" title="Zoom out (-)" onClick={() => rf.zoomOut({ duration: 200 })}><Minus size={16} /></button>
              <button type="button" aria-label="Fit to view" title="Fit to view (F)" onClick={fit}><Maximize size={15} /></button>
              <button type="button" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onClick={() => setHelp((v) => !v)}><Keyboard size={16} /></button>
            </div>
            {cats.length > 0 && (
              <button type="button" className={`legend${wiring ? ' on' : ''}`} aria-expanded={wiring} title="Connections (L)" onClick={() => setWiring((v) => !v)}>
                <Cable size={15} className="legend-icon" />
                {cats.map((c) => (
                  <span key={c} className={rows.some((r) => r.cat === c && isOn(r.key)) ? '' : 'off'}>
                    <svg width="22" height="8"><line x1="1" y1="4" x2="21" y2="4" className={`legend-line cat-${c}`} /></svg>{CATS[c].label}
                  </span>
                ))}
              </button>
            )}
            {wiring && <Connections rows={rows} isOn={isOn} setLine={setLine} onGo={reveal} onClose={() => setWiring(false)} />}
          </div>
          {s && !s.nodes.length && <div className="empty-state">Nothing to show at this level.</div>}
        </div>
        {mode !== 'closed' && (
          <aside className="panel" key={`${mode}${edge?.id ?? nav.sel ?? nav.focus}`}>
            {mode === 'findings' ? <Findings onGo={reveal} onClose={() => setMode('details')} />
              : edge ? <EdgeDetails link={edge} onGo={reveal} onClose={() => setEdge(null)} />
                : <Details id={nav.sel ?? nav.focus} focusId={nav.focus} onGo={reveal} onOpen={enter} onFocus={(id) => go({ focus: id }, 'down', id)} onClose={() => go({ focus: nav.focus })} />}
          </aside>
        )}
      </main>
      {searching && <Search onPick={reveal} onClose={() => setSearching(false)} />}
      {help && (
        <div className="scrim" onMouseDown={() => setHelp(false)}>
          <div className="help" onMouseDown={(e) => e.stopPropagation()}>
            <header><h2>Keyboard shortcuts</h2><button type="button" className="icon-btn" aria-label="Close" onClick={() => setHelp(false)}><X size={16} /></button></header>
            <dl>
              {[['⌘K or /', 'Search'], ['Enter', 'Open the selected card'], ['Backspace', 'Up one level'], ['Esc', 'Clear selection'], ['F', 'Fit to view'], ['+ / -', 'Zoom'], ['I', 'Findings'], ['L', 'Connections'], ['T', 'Light or dark theme'], ['?', 'This list']].map(([k, d]) => (
                <div key={k}><dt><kbd>{k}</kbd></dt><dd>{d}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<ReactFlowProvider><App /></ReactFlowProvider>);
