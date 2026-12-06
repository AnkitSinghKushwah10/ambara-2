// Product search shared by the /search page (on the server) and the header
// search box (in the browser): text matching, facets, filters and sorting.
import type { Product } from './api';

export type SearchParams = Record<string, string | string[] | undefined>;

export type Query = {
  q: string;
  cat: string[];
  fab: string[];
  town: string[];
  size: string[];
  price: string;
  min: number | null;
  max: number | null;
  bridal: boolean;
  stock: boolean;
  sort: string;
};

export const PRICE: { key: string; label: string; min: number | null; max: number | null }[] = [
  { key: 'u25', label: 'Under ₹25,000', min: null, max: 25000 },
  { key: '25-75', label: '₹25,000 – ₹75,000', min: 25000, max: 75000 },
  { key: '75-150', label: '₹75,000 – ₹1.5 lakh', min: 75000, max: 150000 },
  { key: 'o150', label: 'Above ₹1.5 lakh', min: 150000, max: null },
];

export const SORTS: { key: string; label: string }[] = [
  { key: 'featured', label: 'Featured' },
  { key: 'price-asc', label: 'Price: low to high' },
  { key: 'price-desc', label: 'Price: high to low' },
  { key: 'new', label: 'Newest' },
];

export const POPULAR = ['Banarasi', 'Bridal lehenga', 'Kanchipuram', 'Chikankari', 'Sherwani', 'Paithani', 'Velvet', 'Kids'];

const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => x.split(',')).map((x) => x.trim()).filter(Boolean);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
const num = (v: string) => { const n = Number(v.replace(/[^0-9.]/g, '')); return v && Number.isFinite(n) && n > 0 ? n : null; };

export function parseQuery(sp: SearchParams): Query {
  return {
    q: one(sp.q).trim().slice(0, 80),
    cat: list(sp.cat), fab: list(sp.fab), town: list(sp.town), size: list(sp.size),
    price: PRICE.some((p) => p.key === one(sp.price)) ? one(sp.price) : '',
    min: num(one(sp.min)), max: num(one(sp.max)),
    bridal: one(sp.bridal) === '1', stock: one(sp.stock) === '1',
    sort: SORTS.some((s) => s.key === one(sp.sort)) ? one(sp.sort) : 'featured',
  };
}

/** The query as URL parameters, optionally changed; empty values are left out. */
export function toUrl(q: Query, change: Partial<Query> = {}) {
  const v = { ...q, ...change };
  const u = new URLSearchParams();
  if (v.q) u.set('q', v.q);
  v.cat.forEach((x) => u.append('cat', x));
  v.fab.forEach((x) => u.append('fab', x));
  v.town.forEach((x) => u.append('town', x));
  v.size.forEach((x) => u.append('size', x));
  if (v.price) u.set('price', v.price);
  if (v.min) u.set('min', String(v.min));
  if (v.max) u.set('max', String(v.max));
  if (v.bridal) u.set('bridal', '1');
  if (v.stock) u.set('stock', '1');
  if (v.sort && v.sort !== 'featured') u.set('sort', v.sort);
  const s = u.toString();
  return '/search' + (s ? '?' + s : '');
}

// ---- facets: fabrics grouped into families, towns split from "Banaras, Uttar Pradesh" or "Lucknow and Banaras" ----
const FABRICS: [string, RegExp][] = [
  ['Silk velvet', /velvet/i], ['Raw silk', /raw silk/i], ['Georgette', /georgette/i], ['Net', /\bnet\b/i],
  ['Chanderi', /chanderi/i], ['Kanjeevaram silk', /mulberry|kanchi|kanjeev/i], ['Banarasi silk', /banaras|katan/i],
  ['Jacquard', /jacquard/i], ['Silk', /silk/i],
];
export const fabricOf = (p: Pick<Product, 'fabric'>) => (p.fabric ? (FABRICS.find(([, r]) => r.test(p.fabric))?.[0] ?? 'Other') : '');
export const townsOf = (p: Pick<Product, 'town'>) => (p.town || '').split(',')[0].split(/\s+and\s+/).map((t) => t.trim()).filter(Boolean);

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
const stem = (t: string) => (t.length > 4 && t.endsWith('s') ? t.slice(0, -1) : t);
const SYN: Record<string, string> = { sari: 'saree', lengha: 'lehenga', lehnga: 'lehenga', kanjivaram: 'kanchipuram', kanjeevaram: 'kanchipuram', benarasi: 'banarasi', wedding: 'bridal', shaadi: 'bridal', dulhan: 'bridal', kid: 'kids', child: 'kids', paithani: 'paithan', chikan: 'chikankari' };

function hay(p: Product) {
  return norm([p.name, p.category, p.town, p.fabric, fabricOf(p), p.description, p.tag, p.bridal ? 'bridal wedding' : '', p.kind === 'pair' ? 'couple jodi pair' : '', ...Object.values(p.details || {})].filter(Boolean).join(' '));
}

/** 0 = no match; higher is a better match. All words must match somewhere. */
export function score(p: Product, q: string) {
  const words = norm(q).split(/[^a-z0-9ऀ-ॿ]+/).filter(Boolean).map((w) => stem(SYN[w] || w));
  if (!words.length) return 1;
  const h = hay(p), name = norm(p.name), cat = norm(p.category), town = norm(p.town);
  let s = 0;
  for (const w of words) {
    if (!h.includes(w)) return 0;
    s += 1 + (name.includes(w) ? 4 : 0) + (cat.includes(w) ? 3 : 0) + (town.includes(w) ? 2 : 0) + (new RegExp('\\b' + w).test(name) ? 2 : 0);
  }
  return s;
}

const inPrice = (p: Product, q: Query) => {
  const pr = PRICE.find((x) => x.key === q.price);
  const lo = q.min ?? pr?.min ?? null, hi = q.max ?? pr?.max ?? null;
  return (lo == null || p.price >= lo) && (hi == null || p.price <= hi);
};

/** Products matching every part of the query except the one facet named in `skip` (for facet counts). */
export function filter(all: Product[], q: Query, skip?: 'cat' | 'fab' | 'town' | 'size') {
  return all.filter((p) =>
    score(p, q.q) > 0 &&
    (skip === 'cat' || !q.cat.length || q.cat.includes(p.category)) &&
    (skip === 'fab' || !q.fab.length || q.fab.includes(fabricOf(p))) &&
    (skip === 'town' || !q.town.length || townsOf(p).some((t) => q.town.includes(t))) &&
    (skip === 'size' || !q.size.length || (p.sizes || []).some((s) => q.size.includes(s))) &&
    inPrice(p, q) && (!q.bridal || p.bridal) && (!q.stock || p.inStock));
}

export function sortResults(items: Product[], all: Product[], q: Query) {
  const order = new Map(all.map((p, i) => [p.id, i]));
  const o = (p: Product) => order.get(p.id) ?? 0;
  const by: Record<string, (a: Product, b: Product) => number> = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    new: (a, b) => Number(/new/i.test(b.tag || '')) - Number(/new/i.test(a.tag || '')) || o(b) - o(a),
    featured: q.q ? (a, b) => score(b, q.q) - score(a, q.q) || o(a) - o(b) : (a, b) => o(a) - o(b),
  };
  return [...items].sort(by[q.sort] || by.featured);
}

/** Facet values with counts, for the filter sidebar. */
export function facets(all: Product[], q: Query) {
  const count = (items: Product[], key: (p: Product) => string[]) => {
    const m = new Map<string, number>();
    items.forEach((p) => key(p).forEach((k) => k && m.set(k, (m.get(k) || 0) + 1)));
    return m;
  };
  const rank = (v: string) => { const i = sizeOrder.indexOf(v); return i < 0 ? 99 : i; };
  const sizeOrder = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free size', '2-3Y', '4-5Y', '6-7Y', '8-9Y', '10-11Y', 'Pair'];
  const make = (skip: 'cat' | 'fab' | 'town' | 'size', key: (p: Product) => string[], universe: string[], sel: string[]) => {
    const m = count(filter(all, q, skip), key);
    return [...new Set([...universe, ...sel])].map((v) => ({ value: v, count: m.get(v) || 0 }));
  };
  const uni = (key: (p: Product) => string[]) => [...new Set(all.flatMap(key))].filter(Boolean);
  return {
    cat: make('cat', (p) => [p.category], uni((p) => [p.category]), q.cat),
    fab: make('fab', (p) => [fabricOf(p)], uni((p) => [fabricOf(p)]).sort(), q.fab),
    town: make('town', townsOf, uni(townsOf).sort(), q.town),
    size: make('size', (p) => p.sizes || [], uni((p) => p.sizes || []).sort((a, b) => rank(a) - rank(b)), q.size),
  };
}

export function activeCount(q: Query) {
  return q.cat.length + q.fab.length + q.town.length + q.size.length + (q.price || q.min || q.max ? 1 : 0) + (q.bridal ? 1 : 0) + (q.stock ? 1 : 0);
}
