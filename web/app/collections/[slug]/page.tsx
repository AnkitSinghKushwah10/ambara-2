import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '../../site.css';
import { getProducts, getSite, type Product, type Site } from '@/lib/api';
import { abs } from '@/lib/seo';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ProductCard from '@/components/ProductCard';
import JsonLd from '@/components/JsonLd';
import Reveal from '@/components/Reveal';
import Mandala from '@/components/Mandala';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

// Words for each collection's heading and search snippet.
const COPY: Record<string, { title: string; lead: string }> = {
  bridal: { title: 'Bridal couture', lead: 'Bridal lehengas and wedding sarees in real zari, zardozi and Banarasi brocade, woven by hand over weeks for the most important day.' },
  sarees: { title: 'Handwoven sarees', lead: 'Banarasi, Kanjeevaram, Paithani, Chanderi and Maheshwari silk sarees, each signed with the name of the town that wove it.' },
  lehengas: { title: 'Lehengas', lead: 'Couture lehengas for the bride, the sangeet and the reception, in zardozi, mirror-work, sequins and soft net.' },
  'kurta-sets': { title: 'Kurta sets', lead: 'Chikankari anarkalis and kurta sets from Lucknow, light enough for the mehendi and fine enough for the wedding.' },
  men: { title: "Men's sherwanis", lead: 'Silk sherwanis and bandhgalas for the groom and the baraat, finished by hand in Lucknow and Jaipur.' },
  kids: { title: 'Festive wear for kids', lead: 'Pavadais, lehenga cholis and kurta sets for little ones, soft on the skin and made for celebrations.' },
  couples: { title: 'The Jodi edit', lead: 'Matched outfits for couples, for every function from the haldi to the reception, shipped together in one trunk.' },
};

function resolve(slug: string, site: Site, all: Product[]) {
  if (slug === 'bridal') return { name: 'Bridal', items: all.filter((p) => p.bridal) };
  const cat = site.categories.find((c) => c.slug === slug);
  if (!cat) return null;
  return { name: cat.name, items: all.filter((p) => p.category === cat.name) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [site, all] = await Promise.all([getSite(), getProducts()]);
  const c = resolve(slug, site, all ?? []);
  if (!c) return { title: 'Collection not found', robots: { index: false } };
  const copy = COPY[slug] ?? { title: c.name, lead: `Handwoven ${c.name.toLowerCase()} from India's great weaving towns.` };
  return {
    title: copy.title,
    description: copy.lead + ` ${c.items.length} pieces, free insured shipping across India.`,
    alternates: { canonical: `/collections/${slug}` },
    openGraph: { url: `/collections/${slug}`, title: `${copy.title} · Ambara`, description: copy.lead, images: c.items[0] ? [{ url: c.items[0].image, alt: c.items[0].imageAlt }] : undefined },
  };
}

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params;
  const [site, all] = await Promise.all([getSite(), getProducts()]);
  const c = resolve(slug, site, all ?? []);
  if (!c) notFound();
  const copy = COPY[slug] ?? { title: c.name, lead: `Handwoven ${c.name.toLowerCase()} from India's great weaving towns.` };
  const links = [...site.categories.filter((x) => x.inNav).map((x) => ({ slug: x.slug, name: x.name })), { slug: 'bridal', name: 'Bridal' }];

  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: copy.title, description: copy.lead, url: abs(`/collections/${slug}`),
      mainEntity: { '@type': 'ItemList', itemListElement: c.items.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/product/${p.id}`), name: p.name })) },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Shop', item: abs('/') }, { '@type': 'ListItem', position: 2, name: copy.title, item: abs(`/collections/${slug}`) }],
    },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <SiteHeader announce={site.content?.announce} />
      <main>
        <section className="band-hero">
          <Mandala />
          <div className="in">
            <nav aria-label="Breadcrumb" data-rv><ol className="crumbs"><li><a href="/">Shop</a></li><li aria-current="page">{copy.title}</li></ol></nav>
            <p className="eyebrow" data-rv>{c.items.length} piece{c.items.length === 1 ? '' : 's'}</p>
            <h1 data-rv>{copy.title}</h1>
            <p className="lead" data-rv>{copy.lead}</p>
            <nav className="chiplinks" aria-label="Collections" data-rv>
              {links.map((l) => <a key={l.slug} href={`/collections/${l.slug}`} aria-current={l.slug === slug ? 'page' : undefined}>{l.name}</a>)}
              <a className="filt" href={slug === 'bridal' ? '/search?bridal=1' : `/search?cat=${encodeURIComponent(c.name)}`}>Filter &amp; sort this collection →</a>
            </nav>
          </div>
        </section>
        <section className="sec">
          {c.items.length
            ? <div className="pgrid">{c.items.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}</div>
            : <p className="mut">New pieces are on the loom. <a href="/">See the full collection</a></p>}
        </section>
      </main>
      <SiteFooter site={site} />
      <Reveal />
    </>
  );
}
