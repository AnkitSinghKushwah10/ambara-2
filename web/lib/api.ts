import 'server-only';
import { cache } from 'react';

// Server-side reads from the Express API. Pages render on each request
// (export const dynamic = 'force-dynamic'), so admin edits show up at once.
const API_URL = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');

export type Product = {
  id: string; kind: 'single' | 'pair'; name: string; category: string; town: string; fabric: string;
  price: number; weeks: number; tag: string | null; bridal: boolean; description: string;
  image: string; imageAlt: string; sizes: string[]; details: Record<string, string>; inStock: boolean;
};
export type Category = { name: string; slug: string; inNav: boolean };
export type Site = {
  content: Record<string, string>;
  categories: Category[];
  pages: { slug: string; title: string }[];
  currencies: { default: string; list: { code: string; symbol: string; rate: number; locale: string }[] };
  payments: { methods: string[]; razorpayKeyId: string | null };
};
export type HelpPage = { slug: string; title: string; body: string; updatedAt: string };

/** Paths stored as "img/e/s1.jpg" or "uploads/x.jpg" become root-relative. */
export const asset = (p: string) => (!p ? '' : /^(https?:)?\//.test(p) ? p : '/' + p);

async function get<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(API_URL + '/api' + path, { cache: 'no-store' });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

const EMPTY_SITE: Site = { content: {}, categories: [], pages: [], currencies: { default: 'INR', list: [] }, payments: { methods: ['cod'], razorpayKeyId: null } };

export const getSite = cache(async () => (await get<Site>('/site')) ?? EMPTY_SITE);
export const getProducts = cache(async () => {
  const list = await get<Product[]>('/products');
  return list ? list.map((p) => ({ ...p, image: asset(p.image) })) : null;
});
export const getProduct = cache(async (id: string) => {
  const p = await get<Product>('/products/' + encodeURIComponent(id));
  return p ? { ...p, image: asset(p.image) } : null;
});
export const getHelpPage = cache(async (slug: string) => get<HelpPage>('/pages/' + encodeURIComponent(slug)));
