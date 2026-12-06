'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '@/lib/api';
import { score, POPULAR } from '@/lib/search';
import './search-box.css';

const asset = (p: string) => (!p ? '' : /^(https?:)?\//.test(p) ? p : '/' + p);
const thumb = (p: string) => (asset(p).startsWith('/img/') ? `/_next/image?url=${encodeURIComponent(asset(p))}&w=128&q=70` : asset(p));
const inr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);
let cache: Promise<Product[]> | null = null;
const load = () => (cache ??= fetch('/api/products').then((r) => (r.ok ? r.json() : [])).catch(() => { cache = null; return []; }));

/** Header search: a magnifier button that opens a search bar with instant suggestions. */
export default function SearchBox() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [all, setAll] = useState<Product[]>([]);
  const [hi, setHi] = useState(-1);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    load().then(setAll);
    setTimeout(() => input.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);
  useEffect(() => { // "/" opens search from anywhere
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !open && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); setOpen(true); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  const hits = useMemo(() => {
    const t = q.trim();
    if (!t) return [];
    return all.map((p) => ({ p, s: score(p, t) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 5).map((x) => x.p);
  }, [q, all]);
  useEffect(() => setHi(-1), [q]);

  const go = (href: string) => { location.href = href; };
  const searchHref = (t: string) => '/search' + (t.trim() ? '?q=' + encodeURIComponent(t.trim()) : '');

  return (
    <>
      <button type="button" className="sbtn" onClick={() => setOpen(true)} aria-label="Search" aria-expanded={open} aria-haspopup="dialog">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="m20 20-3.6-3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        <span className="sbtn-t">Search</span>
      </button>
      {open && (
        <div className="sbox" role="dialog" aria-modal="true" aria-label="Search the collection">
          <div className="sbox-veil" onClick={() => setOpen(false)} />
          <div className="sbox-panel">
            <form action="/search" role="search" className="sbox-f" onSubmit={(e) => { e.preventDefault(); go(hi >= 0 && hits[hi] ? `/product/${hits[hi].id}` : searchHref(q)); }}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="m20 20-3.6-3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              <input ref={input} type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sarees, lehengas, towns, fabrics…" autoComplete="off" enterKeyHint="search"
                role="combobox" aria-expanded={hits.length > 0} aria-controls="sbox-list" aria-activedescendant={hi >= 0 ? 'sbox-o' + hi : undefined}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, hits.length - 1)); }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, -1)); }
                }} />
              <button type="button" className="sbox-x" onClick={() => setOpen(false)} aria-label="Close search">✕</button>
            </form>
            {q.trim() ? (
              <div className="sbox-res" data-lenis-prevent>
                {hits.length ? (
                  <ul id="sbox-list" role="listbox">
                    {hits.map((p, i) => (
                      <li key={p.id} id={'sbox-o' + i} role="option" aria-selected={i === hi}>
                        <a href={`/product/${p.id}`} className={i === hi ? 'hi' : ''} onMouseEnter={() => setHi(i)}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={thumb(p.image)} alt="" width={48} height={60} />
                          <span><b>{p.name}</b><small>{p.category} · {p.town.split(',')[0]}</small></span>
                          <em>{inr(p.price)}</em>
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : all.length ? <p className="sbox-none">No pieces match “{q.trim()}” yet.</p> : <p className="sbox-none">Searching…</p>}
                <a className="sbox-all" href={searchHref(q)}>See all results for “{q.trim()}” →</a>
              </div>
            ) : (
              <div className="sbox-res" data-lenis-prevent>
                <p className="sbox-h">Popular searches</p>
                <div className="sbox-pop">{POPULAR.map((w) => <a key={w} href={searchHref(w)}>{w}</a>)}</div>
                <a className="sbox-all" href="/search">Browse everything with filters →</a>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
