// Product card markup shared by the server render (for search engines and the
// first paint) and the shop engine (when a filter redraws the grid).
import { opt, srcSet } from './img';

export type Card = { id: string; n: string; c: string; town: string; fab: string; p: number; t: string | null; b: boolean; img: string; alt: string };

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const inrText = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);

export const cardHtml = (x: Card, price: (v: number) => string = inrText) => {
  const ss = srcSet(x.img, 1080);
  return `<article class="card" data-id="${esc(x.id)}"><div class="tilt"><div class="img"><img src="${esc(opt(x.img, 640))}"${ss ? ` srcset="${esc(ss)}" sizes="(max-width: 600px) 92vw, (max-width: 1100px) 45vw, 300px"` : ''} alt="${esc(x.alt)}" loading="lazy" decoding="async" width="1024" height="1280"><i class="gl"></i>${x.t ? `<span class="tg">${esc(x.t)}</span>` : ''}</div><div class="meta"><span class="town">${esc(x.town)}</span><h3>${esc(x.n)}</h3><div class="row"><span>${esc(x.fab)}</span><span class="price" data-inr="${x.p}">${esc(price(x.p))}</span></div></div></div><a class="open" href="/product/${encodeURIComponent(x.id)}" aria-label="View ${esc(x.n)}"></a><button class="add" type="button" aria-label="Add ${esc(x.n)} to bag">+</button></article>`;
};

export const match = (x: Card, f: string) =>
  f === 'All' || x.c === f || (f === 'Bridal' && x.b) || (f === 'Women' && ['Sarees', 'Lehengas', 'Kurta sets'].includes(x.c)) || (f.startsWith('town:') && x.town.startsWith(f.slice(5)));
