import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Maximize2, TriangleAlert, X } from 'lucide-react';
import { IconTile } from './icons.jsx';
import { Tag } from './nodes.jsx';
import {
  byId, CATS, chain, CLASSES, descendants, facts, findings, fmt, generated, kids, kindLabel, many, missedCall, neighbours, stats, unit,
} from './model.js';
import { rows } from './layout.js';

const where = (n) => chain(n.id).slice(1, -1).filter((c) => !c.group || c.kind === 'repo').map((c) => c.label).join(' / ');

function Section({ title, count, children, limit = 40, items }) {
  const [all, setAll] = useState(false);
  if (items ? !items.length : !children) return null;
  return (
    <section className="sec">
      <h3>{title}{count != null && <span>{fmt(count)}</span>}</h3>
      {items ? (
        <ul className="list">
          {(all ? items : items.slice(0, limit))}
          {items.length > limit && !all && <li><button type="button" className="more-btn" onClick={() => setAll(true)}>Show all {fmt(items.length)}</button></li>}
        </ul>
      ) : children}
    </section>
  );
}

function NodeLink({ n, onGo, note, right }) {
  return (
    <li>
      <button type="button" className="row-link" onClick={() => onGo(n.id)}>
        <IconTile n={n} size={24} />
        <span className="row-main">
          <span className="row-name">{n.label}</span>
          <span className="row-note">{note ?? [kindLabel(n), where(n)].filter(Boolean).join(' · ')}</span>
        </span>
        {right}
      </button>
    </li>
  );
}

function CopyPath({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="path" title="Copy path" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); })}>
      <span className="mono">{text}</span>{done ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}

function routesOf(n) {
  if (n.routes) return [{ n, routes: n.routes }];
  if (n.kind !== 'module') return [];
  return descendants(n.id).filter((c) => c.routes).map((c) => ({ n: c, routes: c.routes }));
}

export function Details({ id, focusId, onGo, onOpen, onFocus, onClose }) {
  const n = byId.get(id);
  const { uses, usedBy } = neighbours(id);
  const children = kids(id).flatMap((c) => (c.group ? kids(c.id) : [c]));
  const routes = routesOf(n);
  const cat = (x) => <span className={`chip cat-${x.cat}`}>{x.label}</span>;
  return (
    <>
      <header className="panel-head">
        <IconTile n={n} size={44} />
        <div className="titles">
          <h2>{n.label.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[/._-])/).map((part, i) => <span key={i}>{i > 0 && <wbr />}{part}</span>)}</h2>
          <span className="kind">{id === 'system' ? `${fmt(n.loc)} lines of code, without blanks, comments or tests` : [kindLabel(n), where(n)].filter(Boolean).join(' · ')}</span>
        </div>
        {id !== 'system' && <button type="button" className="icon-btn" aria-label="Close details" onClick={onClose}><X size={16} /></button>}
      </header>
      <div className="panel-actions">
        {children.length > 0 && id !== focusId && <button type="button" className="btn primary" onClick={() => onOpen(id)}><ArrowUpRight size={14} />Open</button>}
        {!children.length && id !== focusId && <button type="button" className="btn" onClick={() => onFocus(id)}><Maximize2 size={14} />Show connections</button>}
      </div>
      {n.file && <CopyPath text={n.file} />}
      {(n.unused || missedCall(n)) && (
        <div className="callout"><TriangleAlert size={15} />
          {n.unused ? 'Nothing uses this. A candidate to remove: reflection, string lookups and tests are not counted.' : 'This call matches no specific route. The route may no longer exist.'}
        </div>
      )}
      {id === 'system' ? <Totals /> : <Stats n={n} />}
      {n.table && <Section title="Table"><p className="mono plain">{n.table}</p></Section>}
      <Section title="Routes" count={routes.reduce((s, r) => s + r.routes.length, 0)} items={routes.flatMap((g) => g.routes.map((r, i) => (
        <li key={`${g.n.id}${i}`} className="route"><Tag tag={r.method} /><span className="mono">{r.path}</span><span className="muted">{g.n === n ? r.handler : `${g.n.label}.${r.handler}`}</span></li>
      )))} />
      <Section title="Schedules" items={rows({ schedules: n.schedules }).map((r, i) => <li key={i} className="route"><Tag tag={r.tag} /><span className="mono">{r.text}</span><span className="muted">{r.note}</span></li>)} />
      <Section title="Requests" items={(n.matches ?? []).map((m, i) => (
        <li key={i} className="route col"><span className="mono">{m.request}</span><span className="muted">{m.confidence}{m.route ? `, matches ${m.route}` : ''}</span></li>
      ))} />
      <Section title="Depends on" count={uses.length} items={uses.map((u) => <NodeLink key={u.n.id} n={u.n} onGo={onGo} right={cat(u)} />)} />
      <Section title="Used by" count={usedBy.length} items={usedBy.map((u) => <NodeLink key={u.n.id} n={u.n} onGo={onGo} right={cat(u)} />)} />
      <Section title="Listens for events" items={(n.listens ?? []).map((s) => <li key={s} className="mono plain">{s}</li>)} />
      <Section title="Constructor" items={(n.deps ?? []).map((s) => <li key={s} className="mono plain">{s}</li>)} />
      <Section title="Library modules and tokens" items={[...(n.libs ?? []), ...(n.tokens ?? [])].map((s) => <li key={s} className="mono plain">{s}</li>)} />
      <Section title="Resources" items={Object.entries(n.resources ?? {}).sort((a, b) => b[1] - a[1]).map(([t, c]) => <li key={t} className="route"><span className="mono">{t}</span><span className="muted">{c}</span></li>)} />
      <Section title="Hosts" items={(n.hosts ?? []).map((h) => <li key={h} className="mono plain">{h}</li>)} />
      {id !== 'system' && <Section title="Inside" count={children.length} items={children.map((c) => (
        <NodeLink key={c.id} n={c} onGo={onGo} note={[kindLabel(c), c.loc && `${fmt(c.loc)} lines`].filter(Boolean).join(' · ')} />
      ))} />}
    </>
  );
}

function Stats({ n }) {
  const list = [...facts(n), ...(n.loc && !facts(n).some(([l]) => l === 'lines') ? [['lines', n.loc]] : []), ...(n.specs != null && CLASSES.has(n.kind) ? [['spec files', n.specs]] : [])];
  if (!list.length) return null;
  return <div className="stats">{list.map(([label, v]) => <div key={label}><b>{fmt(v)}</b><span>{unit(label, v)}</span></div>)}</div>;
}

function Totals() {
  const list = [['apps', stats.apps], ['modules', stats.modules], ['classes', stats.classes], ['routes', stats.routes], ['tables', stats.tables], ['queues', stats.queues], ['crons', stats.crons], ['API calls', stats.endpoints], ['pages', stats.pages]];
  return (
    <>
      <div className="stats">{list.map(([label, v]) => <div key={label}><b>{fmt(v ?? 0)}</b><span>{label}</span></div>)}</div>
      <p className="hint">Built from the code on {new Date(generated).toLocaleString()}. Click a card to open it, hover to see what it connects to, press <kbd>⌘K</kbd> to search.</p>
    </>
  );
}

export function EdgeDetails({ link, onGo, onClose }) {
  return (
    <>
      <header className="panel-head">
        <div className="titles">
          <h2>{byId.get(link.source)?.label} to {byId.get(link.target)?.label}</h2>
          <span className="kind">{link.label}</span>
        </div>
        <button type="button" className="icon-btn" aria-label="Close details" onClick={onClose}><X size={16} /></button>
      </header>
      <Section title="Connections" count={link.raw.length} items={link.raw.map((e, i) => (
        <li key={i} className="edge-row">
          <button type="button" onClick={() => onGo(e.from)}>{byId.get(e.from)?.label}</button>
          <span className="muted">{e.kind}</span>
          <button type="button" onClick={() => onGo(e.to)}>{byId.get(e.to)?.label}</button>
          {e.label && <span className="mono note">{e.label}{e.confidence ? `, ${e.confidence}` : ''}</span>}
        </li>
      ))} />
    </>
  );
}

export function Findings({ onGo, onClose }) {
  const byKind = Object.entries(Object.groupBy(findings.unused, (n) => n.kind));
  return (
    <>
      <header className="panel-head">
        <span className="tile tone-warn" style={{ width: 44, height: 44 }}><TriangleAlert size={22} /></span>
        <div className="titles">
          <h2>Findings</h2>
          <span className="kind">From the scan. Cards with findings inside carry a badge.</span>
        </div>
        <button type="button" className="icon-btn" aria-label="Close findings" onClick={onClose}><X size={16} /></button>
      </header>
      <div className="stats">
        <div><b>{findings.missed.length}</b><span>calls that hit no route</span></div>
        <div><b>{findings.unused.length}</b><span>things nothing uses</span></div>
        <div><b>{findings.warnings.reduce((s, [, l]) => s + l.length, 0)}</b><span>scan warnings</span></div>
      </div>
      <Section title="Calls that hit no route" count={findings.missed.length} items={findings.missed.map((n) => (
        <NodeLink key={n.id} n={n} onGo={onGo} note={n.requests?.[0] ?? 'no URL found'} />
      ))} />
      {byKind.map(([kind, list]) => (
        <Section key={kind} title={`${many(kindLabel({ kind }))} nothing uses`} count={list.length} items={list.map((n) => (
          <NodeLink key={n.id} n={n} onGo={onGo} note={[n.loc && `${fmt(n.loc)} lines`, where(n)].filter(Boolean).join(' · ')} />
        ))} />
      ))}
      {findings.warnings.length > 0 && <Section title="Scan warnings">
        {findings.warnings.map(([category, list]) => (
          <details key={category} className="warn-group">
            <summary>{category.replaceAll('-', ' ')}<span>{list.length}</span></summary>
            <ul>{list.map((w, i) => <li key={i} className="mono">{w.detail}</li>)}</ul>
          </details>
        ))}
      </Section>}
    </>
  );
}

function Switch({ on, onChange, label }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)}><i /></button>;
}

// Every kind of line on this level, then each card it reaches, each with its own switch.
export function Connections({ rows, isOn, setLine, onClose }) {
  const groups = Object.keys(CATS).map((cat) => [cat, rows.filter((r) => r.cat === cat).sort((a, b) => b.count - a.count)]).filter(([, list]) => list.length);
  const keys = (list) => list.map((r) => r.key);
  return (
    <div className="wiring" role="dialog" aria-label="Connections">
      <header>
        <h2>Connections</h2>
        <span className="muted">{rows.filter((r) => isOn(r.key)).length} of {rows.length} shown</span>
        <Switch on={rows.every((r) => isOn(r.key))} label="All lines" onChange={(on) => setLine(keys(rows), on)} />
        <button type="button" className="icon-btn" aria-label="Close connections" onClick={onClose}><X size={16} /></button>
      </header>
      <div className="wiring-body">
        {groups.map(([cat, list]) => (
          <section key={cat}>
            <div className="wiring-cat">
              <svg width="22" height="8"><line x1="1" y1="4" x2="21" y2="4" className={`legend-line cat-${cat}`} /></svg>
              <span>{CATS[cat].label}</span>
              <span className="muted">{fmt(list.reduce((sum, r) => sum + r.count, 0))}</span>
              <Switch on={list.some((r) => isOn(r.key))} label={`All ${CATS[cat].label} lines`} onChange={(on) => setLine(keys(list), on)} />
            </div>
            <ul>
              {list.map((r) => (
                <li key={r.key} className={isOn(r.key) ? '' : 'off'}>
                  <span className="wiring-name">{r.other ? `${r.to ? 'to' : 'from'} ${r.other.label}` : 'between cards on this level'}</span>
                  <span className="muted">{fmt(r.count)}</span>
                  <Switch on={isOn(r.key)} label={`${CATS[cat].label} ${r.other?.label ?? 'inside'}`} onChange={(on) => setLine([r.key], on)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
