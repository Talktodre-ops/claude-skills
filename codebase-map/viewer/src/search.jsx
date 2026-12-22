import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search as SearchIcon } from 'lucide-react';
import { IconTile } from './icons.jsx';
import { chain, kids, kindLabel, search } from './model.js';

const context = (n) => chain(n.id).slice(1, -1).filter((c) => !c.group || c.kind === 'repo').map((c) => c.label).join(' / ');

export function Search({ onPick, onClose }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const list = useRef(null);
  const hits = useMemo(() => (query.trim() ? search(query) : kids('system').flatMap((c) => (c.group ? kids(c.id) : [c])).map((n) => ({ n }))), [query]);
  useEffect(() => setActive(0), [query]);
  useEffect(() => list.current?.children[active]?.scrollIntoView({ block: 'nearest' }), [active]);
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && hits[active]) onPick(hits[active].n.id);
    else if (e.key === 'Escape') onClose();
  };
  return (
    <div className="scrim" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-label="Search" onMouseDown={(e) => e.stopPropagation()}>
        <label className="palette-input">
          <SearchIcon size={18} />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey} placeholder="Search apps, modules, classes, routes, tables, files" spellCheck={false} />
          <kbd>esc</kbd>
        </label>
        <div className="palette-label">{query.trim() ? `${hits.length === 60 ? '60+' : hits.length} results` : 'Jump to'}</div>
        <ul className="palette-list" ref={list}>
          {hits.map((h, i) => (
            <li key={h.n.id} className={i === active ? 'active' : ''} onMouseMove={() => setActive(i)} onClick={() => onPick(h.n.id)}>
              <IconTile n={h.n} size={28} />
              <span className="row-main">
                <span className="row-name">{h.n.label}</span>
                <span className="row-note">{[kindLabel(h.n), context(h.n)].filter(Boolean).join(' · ')}</span>
              </span>
              {h.match && <span className="mono match">{h.match}</span>}
              {i === active && <CornerDownLeft size={14} className="enter" />}
            </li>
          ))}
          {!hits.length && <li className="empty">Nothing matches “{query}”.</li>}
        </ul>
        <footer className="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></footer>
      </div>
    </div>
  );
}
