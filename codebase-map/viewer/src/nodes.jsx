import { memo } from 'react';
import { EdgeLabelRenderer, Handle, Position } from '@xyflow/react';
import { ChevronRight, TriangleAlert } from 'lucide-react';
import { IconTile, NodeIcon } from './icons.jsx';
import { facts, factText, fmt, kindLabel, missedCall, unit } from './model.js';
import { ROW, rows } from './layout.js';

const MAX_ROWS = 6;
const lines = (n) => (n.loc ? `${fmt(n.loc)} lines` : null);

const Handles = () => (
  <>
    <Handle type="target" position={Position.Left} className="handle" isConnectable={false} />
    <Handle type="source" position={Position.Right} className="handle" isConnectable={false} />
  </>
);

function Badge({ n, on }) {
  if (!on || !n.sum.findings) return null;
  return <span className="badge-finding" title={`${n.sum.findings} findings inside`}><TriangleAlert size={11} strokeWidth={2.25} />{fmt(n.sum.findings)}</span>;
}

export function Tag({ tag }) {
  return <span className={`tag tag-${tag.toLowerCase()}`}>{tag}</span>;
}

function Rows({ n }) {
  const list = rows(n);
  if (!list.length) return null;
  return (
    <ul className="rows" style={{ '--row': `${ROW}px` }}>
      {list.slice(0, MAX_ROWS).map((r, i) => (
        <li key={i}><Tag tag={r.tag} /><span className="mono" title={r.text}>{r.text}</span></li>
      ))}
      {list.length > MAX_ROWS && <li className="more">{list.length - MAX_ROWS} more</li>}
    </ul>
  );
}

// Containers say what is inside them; everything else says what it is.
const CONTAINERS = new Set(['module', 'area', 'folder', 'db', 'file']);
function subtitle(n) {
  const inside = CONTAINERS.has(n.kind) ? facts(n).filter(([l]) => l !== 'lines').map(([l, v]) => `${fmt(v)} ${unit(l, v)}`) : [];
  return [!inside.length && kindLabel(n), lines(n), ...inside].filter(Boolean).join(' · ');
}

function compactMeta(n) {
  if (n.kind === 'endpoint') {
    const method = n.requests?.[0]?.split(' ')[0];
    return missedCall(n) ? <span className="chip warn">no route</span> : method ? <Tag tag={method} /> : null;
  }
  return <span className="meta">{lines(n)}</span>;
}

export const CardNode = memo(({ data }) => {
  const { n, variant, side, drill, findings } = data;
  const cls = `card v-${variant}${side ? ' ghost' : ''}${n.unused ? ' unused' : ''}`;
  if (variant === 'compact') {
    return (
      <div className={cls} style={{ width: data.w, height: data.h }}>
        <Handles />
        <IconTile n={n} size={26} />
        <span className="name" title={n.label}>{n.label}</span>
        {compactMeta(n)}
        <Badge n={n} on={findings} />
      </div>
    );
  }
  if (variant === 'platform') {
    return (
      <div className={cls} style={{ width: data.w, height: data.h }}>
        <Handles />
        <IconTile n={n} size={32} />
        <div className="titles"><span className="name">{n.label}</span><span className="kind">{factText(n)}</span></div>
      </div>
    );
  }
  const stats = facts(n);
  return (
    <div className={cls} style={{ width: data.w, height: data.h }}>
      <Handles />
      <div className="head">
        <IconTile n={n} size={variant === 'service' ? 40 : 32} />
        <div className="titles">
          <span className="name" title={n.label}>{n.label}</span>
          <span className="kind">{variant === 'service' ? kindLabel(n) : subtitle(n)}</span>
        </div>
        {drill && <ChevronRight className="go" size={16} />}
        <Badge n={n} on={findings} />
      </div>
      {variant === 'service' ? (
        <div className="facts">
          {stats.map(([label, v]) => <span key={label}><b>{fmt(v)}</b>{unit(label, v)}</span>)}
        </div>
      ) : null}
      {variant === 'card' && !side && <Rows n={n} />}
    </div>
  );
});

export const FrameNode = memo(({ data }) => {
  const { n, title, count, w, h, drill, onOpen } = data;
  return (
    <div className={`frame${n?.kind === 'external' ? ' frame-ext' : ''}`} style={{ width: w, height: h }}>
      <Handles />
      <button type="button" className="frame-head" disabled={!drill} onClick={(e) => { e.stopPropagation(); onOpen(n.id); }}>
        {n ? <NodeIcon n={n} size={14} /> : null}
        <span className="frame-title">{title}</span>
        <span className="frame-count">{count}</span>
        {drill && <ChevronRight size={14} className="go" />}
      </button>
    </div>
  );
});

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const toward = (from, to, r) => {
  const d = dist(from, to) || 1;
  return { x: from.x + ((to.x - from.x) * r) / d, y: from.y + ((to.y - from.y) * r) / d };
};

function rounded(pts, radius = 10) {
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const r = Math.min(radius, dist(a, b) / 2, dist(b, c) / 2);
    const p1 = toward(b, a, r), p2 = toward(b, c, r);
    d += ` L${p1.x},${p1.y} Q${b.x},${b.y} ${p2.x},${p2.y}`;
  }
  const last = pts.at(-1);
  return `${d} L${last.x},${last.y}`;
}

function curve(s, t) {
  const cy = (r) => r.y + r.h / 2;
  if (t.x > s.x + s.w + 24 || t.x + t.w < s.x - 24) {
    const right = t.x > s.x;
    const x1 = right ? s.x + s.w : s.x, x2 = right ? t.x : t.x + t.w;
    const k = Math.max(40, Math.abs(x2 - x1) / 2) * (right ? 1 : -1);
    return { d: `M${x1},${cy(s)} C${x1 + k},${cy(s)} ${x2 - k},${cy(t)} ${x2},${cy(t)}`, mid: { x: (x1 + x2) / 2, y: (cy(s) + cy(t)) / 2 } };
  }
  const down = t.y > s.y;
  const y1 = down ? s.y + s.h : s.y, y2 = down ? t.y : t.y + t.h;
  const x1 = s.x + s.w / 2, x2 = t.x + t.w / 2;
  const k = Math.max(40, Math.abs(y2 - y1) / 2) * (down ? 1 : -1);
  return { d: `M${x1},${y1} C${x1},${y1 + k} ${x2},${y2 - k} ${x2},${y2}`, mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 } };
}

export const FlowEdge = memo(({ data }) => {
  const { route, rects, cat, label, showLabel, state, onPick } = data;
  const { d, mid } = route?.points ? { d: rounded(route.points), mid: route.label } : curve(rects.s, rects.t);
  return (
    <g className={`edge cat-${cat} ${state}`}>
      <path d={d} className="edge-hit" onClick={onPick} />
      <path d={d} className="edge-line" markerEnd={`url(#arrow-${cat})`} />
      {showLabel && mid && (
        <EdgeLabelRenderer>
          <button type="button" className={`edge-label nodrag nopan cat-${cat} ${state}`} style={{ transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y}px)` }} onClick={onPick}>
            <i />{label}
          </button>
        </EdgeLabelRenderer>
      )}
    </g>
  );
});
