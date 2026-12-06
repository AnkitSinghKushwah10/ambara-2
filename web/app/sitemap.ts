import type { MetadataRoute } from 'next';
import { getProducts, getSite } from '@/lib/api';
import { abs } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, products] = await Promise.all([getSite(), getProducts()]);
  const now = new Date();
  return [
    { url: abs('/'), lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: abs('/collections/bridal'), lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    ...site.categories.map((c) => ({ url: abs(`/collections/${c.slug}`), lastModified: now, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...(products ?? []).map((p) => ({ url: abs(`/product/${p.id}`), lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7, images: [abs(p.image)] })),
    ...site.pages.map((p) => ({ url: abs(`/help/${p.slug}`), lastModified: now, changeFrequency: 'monthly' as const, priority: 0.4 })),
  ];
}
