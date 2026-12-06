export const SITE_URL = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:8080').replace(/\/$/, '');
export const BRAND = 'Ambara';
export const TAGLINE = 'Handwoven Indian couture';
export const DEFAULT_DESCRIPTION =
  'Couture lehengas, heirloom Banarasi and Kanjeevaram sarees and sherwanis, handwoven by master weavers in Chanderi, Banaras, Kanchipuram, Paithan, Maheshwar and Lucknow. Insured shipping across India.';

export const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const inr = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);
export const abs = (path: string) => (/^https?:/.test(path) ? path : SITE_URL + (path.startsWith('/') ? path : '/' + path));
