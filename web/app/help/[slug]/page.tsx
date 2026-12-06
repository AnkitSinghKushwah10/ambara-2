import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '../../site.css';
import { getHelpPage, getSite } from '@/lib/api';
import { abs } from '@/lib/seo';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import JsonLd from '@/components/JsonLd';
import Reveal from '@/components/Reveal';
import Mandala from '@/components/Mandala';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getHelpPage(slug);
  if (!p) return { title: 'Page not found', robots: { index: false } };
  const description = p.body.replace(/\s+/g, ' ').trim().slice(0, 160);
  return { title: p.title, description, alternates: { canonical: `/help/${p.slug}` }, openGraph: { url: `/help/${p.slug}`, title: `${p.title} · Ambara`, description } };
}

export default async function HelpPage({ params }: Props) {
  const { slug } = await params;
  const [p, site] = await Promise.all([getHelpPage(slug), getSite()]);
  if (!p) notFound();
  const paras = p.body.split(/\n{2,}/);
  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebPage', name: p.title, url: abs(`/help/${p.slug}`), dateModified: p.updatedAt,
        breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Shop', item: abs('/') }, { '@type': 'ListItem', position: 2, name: p.title, item: abs(`/help/${p.slug}`) }] } }} />
      <SiteHeader announce={site.content?.announce} />
      <main>
        <section className="band-hero">
          <Mandala />
          <div className="in" style={{ maxWidth: 860 }}>
            <p className="eyebrow" data-rv>Help</p>
            <h1 data-rv>{p.title}</h1>
          </div>
        </section>
        <article className="help">
          {paras.map((x, i) => (
            <p key={i} data-rv>{x.split('\n').map((line, j) => <span key={j}>{j ? <br /> : null}{line}</span>)}</p>
          ))}
        </article>
        <nav className="more" aria-label="Help pages">
          {site.pages.map((x) => <a key={x.slug} href={`/help/${x.slug}`} aria-current={x.slug === p.slug ? 'page' : undefined}>{x.title}</a>)}
          <a href="/account#orders">Track your order</a>
        </nav>
      </main>
      <SiteFooter site={site} />
      <Reveal />
    </>
  );
}
