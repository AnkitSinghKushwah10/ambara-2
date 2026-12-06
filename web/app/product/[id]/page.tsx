import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '../../site.css';
import { getProduct, getProducts, getSite } from '@/lib/api';
import { opt, srcSet } from '@/lib/img';
import { BRAND, abs, inr, slugify } from '@/lib/seo';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ProductCard from '@/components/ProductCard';
import AddToBag from '@/components/AddToBag';
import JsonLd from '@/components/JsonLd';
import Reveal from '@/components/Reveal';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

const describe = (p: NonNullable<Awaited<ReturnType<typeof getProduct>>>) =>
  `${p.description} ${p.kind === 'pair' ? 'A matched pair' : p.fabric}, handwoven in ${p.town}. ${inr(p.price)} with free insured shipping across India.`.slice(0, 300);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = await getProduct(id);
  if (!p) return { title: 'Piece not found', robots: { index: false } };
  const title = `${p.name} · ${p.kind === 'pair' ? 'Couple outfit' : p.category}, handwoven in ${p.town.split(',')[0]}`;
  return {
    title,
    description: describe(p),
    alternates: { canonical: `/product/${p.id}` },
    openGraph: { type: 'website', url: `/product/${p.id}`, title: `${p.name} · ${BRAND}`, description: describe(p), images: [{ url: p.image, alt: p.imageAlt }] },
    twitter: { card: 'summary_large_image', title: `${p.name} · ${BRAND}`, description: describe(p), images: [p.image] },
  };
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const [p, all, site] = await Promise.all([getProduct(id), getProducts(), getSite()]);
  if (!p) notFound();
  const pair = p.kind === 'pair';
  const cat = site.categories.find((c) => c.name === p.category);
  const catHref = pair ? '/#jodi' : `/collections/${cat?.slug || slugify(p.category)}`;
  const related = (all ?? []).filter((x) => x.id !== p.id && x.kind === p.kind && (pair || x.category === p.category)).slice(0, 4);
  const more = related.length < 4 ? (all ?? []).filter((x) => x.id !== p.id && x.kind === 'single' && !related.includes(x)).slice(0, 4 - related.length) : [];

  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.id, image: [abs(p.image)], description: p.description,
      brand: { '@type': 'Brand', name: BRAND }, category: pair ? 'Couple outfits' : p.category, material: pair ? undefined : p.fabric,
      countryOfOrigin: 'IN',
      offers: {
        '@type': 'Offer', url: abs(`/product/${p.id}`), priceCurrency: 'INR', price: p.price, itemCondition: 'https://schema.org/NewCondition',
        availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        seller: { '@type': 'Organization', name: BRAND },
        shippingDetails: { '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'INR' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' } },
        hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'IN', returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 7 },
      },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Shop', item: abs('/') },
        { '@type': 'ListItem', position: 2, name: pair ? 'The Jodi edit' : p.category, item: abs(catHref) },
        { '@type': 'ListItem', position: 3, name: p.name, item: abs(`/product/${p.id}`) },
      ],
    },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <SiteHeader announce={site.content?.announce} />
      <main>
        <div className="pdp">
          <div className="gal" data-rv>
            {p.tag && <span className="tg">{p.tag}</span>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={opt(p.image, 1080, 85)} srcSet={srcSet(p.image, 1920, 85)} sizes="(max-width: 900px) 92vw, 52vw" alt={p.imageAlt} width={1024} height={1280} fetchPriority="high" />
          </div>
          <div className="info">
            <nav aria-label="Breadcrumb" data-rv><ol className="crumbs"><li><a href="/">Shop</a></li><li><a href={catHref}>{pair ? 'The Jodi edit' : p.category}</a></li><li aria-current="page">{p.name}</li></ol></nav>
            <span className="town" data-rv>{pair ? p.details?.dv || p.town : `Handwoven in ${p.town}`}</span>
            <h1 data-rv>{p.name}</h1>
            <div className="price" data-rv>{inr(p.price)}<small>{pair ? 'for the pair, ' : ''}incl. taxes, free insured shipping</small></div>
            <p className="desc" data-rv>{p.description}</p>
            <dl data-rv>
              {pair ? (
                <><dt>For her</dt><dd>{p.details?.her}</dd><dt>For him</dt><dd>{p.details?.him}</dd><dt>Woven in</dt><dd>{p.town}</dd></>
              ) : (
                <><dt>Fabric</dt><dd>{p.fabric}</dd><dt>Woven in</dt><dd>{p.town}</dd><dt>On the loom</dt><dd>{p.weeks} week{p.weeks > 1 ? 's' : ''}</dd><dt>Category</dt><dd><a href={catHref}>{p.category}</a></dd></>
              )}
              <dt>Availability</dt><dd>{p.inStock ? 'In stock, ships in 3 to 5 days' : 'Made to order'}</dd>
            </dl>
            <div data-rv><AddToBag id={p.id} sizes={p.sizes} pair={pair} /></div>
            <div className="perks" data-rv>
              <div><b>Handwoven, always</b>Comes with an authenticity card.</div>
              <div><b>Insured shipping</b>Free across India, in a signature box.</div>
              <div><b>Easy exchange</b>Within 7 days of delivery.</div>
              <div><b>Personal styling</b>Talk to a stylist on WhatsApp.</div>
            </div>
          </div>
        </div>
        {related.length + more.length > 0 && (
          <section className="sec" aria-labelledby="rel">
            <h2 id="rel" data-rv>{pair ? 'More pairs from the Jodi edit' : `More ${p.category.toLowerCase()}`}</h2>
            <div className="pgrid">{[...related, ...more].map((x) => <ProductCard key={x.id} p={x} />)}</div>
          </section>
        )}
      </main>
      <SiteFooter site={site} />
      <Reveal />
    </>
  );
}
