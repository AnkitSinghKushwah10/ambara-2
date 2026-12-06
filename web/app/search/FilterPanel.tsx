'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

/** Builds a clean /search URL from a form: empty fields left out. */
function urlFrom(form: HTMLFormElement) {
  const u = new URLSearchParams();
  for (const [k, v] of new FormData(form)) { const s = String(v).trim(); if (s && !(k === 'sort' && s === 'featured')) u.append(k, s); }
  const s = u.toString();
  return form.getAttribute('action') + (s ? '?' + s : '');
}

/**
 * The filter sidebar. On a laptop every change applies at once; on a phone the
 * filters sit in a bottom sheet and apply when "Show results" is pressed.
 */
export default function FilterPanel({ action, nActive, clearHref, children }: { action: string; nActive: number; clearHref: string; children: React.ReactNode }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const isSheet = () => matchMedia('(max-width: 900px)').matches;
  const go = (href: string) => start(() => router.push(href, { scroll: false }));

  useEffect(() => {
    document.documentElement.classList.toggle('sheet-open', open);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    if (open) addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  function onChange(e: React.FormEvent<HTMLFormElement>) {
    const t = e.target as unknown as HTMLInputElement;
    const f = form.current!;
    // a price preset clears the typed range, and a typed range clears the preset
    if (t.name === 'price') f.querySelectorAll<HTMLInputElement>('input[name=min],input[name=max]').forEach((i) => (i.value = ''));
    if (t.name === 'min' || t.name === 'max') { const any = f.querySelector<HTMLInputElement>('input[name=price][value=""]'); if (any) any.checked = true; return; } // applied on Enter or when the field is left
    if (!isSheet()) go(urlFrom(f));
  }

  return (
    <>
      <button type="button" className="fbtn" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="filters">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        Filters{nActive ? <i>{nActive}</i> : null}
      </button>
      <div className={'fveil' + (open ? ' on' : '')} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="filters" className={'fpanel' + (open ? ' on' : '') + (pending ? ' busy' : '')} aria-label="Filters">
        <div className="fhead">
          <h2>Filters</h2>
          {nActive > 0 && <a className="lnk" href={clearHref}>Clear all</a>}
          <button type="button" className="fx" onClick={() => setOpen(false)} aria-label="Close filters">✕</button>
        </div>
        <form ref={form} action={action} onChange={onChange} onBlur={(e) => { const t = e.target as unknown as HTMLInputElement; if ((t.name === 'min' || t.name === 'max') && !isSheet()) go(urlFrom(form.current!)); }} onSubmit={(e) => { e.preventDefault(); setOpen(false); go(urlFrom(e.currentTarget)); }}>
          {children}
          <div className="fapply"><button className="btn gold" type="submit">Show results</button></div>
        </form>
      </aside>
    </>
  );
}

/** Sort menu that applies as soon as it changes. */
export function SortSelect({ options, value, base }: { options: { key: string; label: string }[]; value: string; base: string }) {
  const router = useRouter();
  return (
    <label className="sortf">Sort by
      <select value={value} onChange={(e) => {
        const u = new URLSearchParams(base.split('?')[1] || '');
        if (e.target.value !== 'featured') u.set('sort', e.target.value);
        const s = u.toString();
        router.push('/search' + (s ? '?' + s : ''), { scroll: false });
      }}>
        {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select>
    </label>
  );
}
