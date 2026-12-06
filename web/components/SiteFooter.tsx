import type { Site } from '@/lib/api';

export default function SiteFooter({ site }: { site: Site }) {
  return (
    <footer className="site">
      <div className="in">
        <a className="wm" href="/" style={{ alignItems: 'flex-start' }}><b>AMBARA</b><small>अम्बर</small></a>
        <nav aria-label="Shop">
          {site.categories.filter((c) => c.inNav).map((c) => <a key={c.slug} href={`/collections/${c.slug}`}>{c.name}</a>)}
          <a href="/collections/bridal">Bridal</a>
        </nav>
        <nav aria-label="Help">
          {site.pages.map((p) => <a key={p.slug} href={`/help/${p.slug}`}>{p.title}</a>)}
          <a href="/account#orders">Track your order</a>
          <a href="/download">Get the Android app</a>
        </nav>
      </div>
    </footer>
  );
}
