import type { Metadata } from 'next';
import '../site.css';
import './search.css';
import { getProducts, getSite } from '@/lib/api';
import { PRICE, SORTS, POPULAR, parseQuery, toUrl, filter, sortResults, facets, activeCount, type SearchParams, type Query } from '@/lib/search';
import { inr } from '@/lib/seo';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ProductCard from '@/components/ProductCard';
import Reveal from '@/components/Reveal';
import FilterPanel, { SortSelect } from './FilterPanel';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = parseQuery(await searchParams);
  return { title: q.q ? `Search: ${q.q}` : 'Search the collection', robots: { index: false, follow: true }, alternates: { canonical: '/search' } };
}

/** One removable chip per active filter. */
function chips(q: Query) {
  const out: { label: string; href: string }[] = [];
  q.cat.forEach((v) => out.push({ label: v, href: toUrl(q, { cat: q.cat.filter((x) => x !== v) }) }));
  q.fab.forEach((v) => out.push({ label: v, href: toUrl(q, { fab: q.fab.filter((x) => x !== v) }) }));
  q.town.forEach((v) => out.push({ label: v, href: toUrl(q, { town: q.town.filter((x) => x !== v) }) }));
  q.size.forEach((v) => out.push({ label: 'Size ' + v, href: toUrl(q, { size: q.size.filter((x) => x !== v) }) }));
  if (q.price || q.min || q.max) {
    const p = PRICE.find((x) => x.key === q.price);
    const label = q.min || q.max ? `${q.min ? inr(q.min) : '₹0'} – ${q.max ? inr(q.max) : 'any'}` : p!.label;
    out.push({ label, href: toUrl(q, { price: '', min: null, max: null }) });
  }
  if (q.bridal) out.push({ label: 'Bridal', href: toUrl(q, { bridal: false }) });
  if (q.stock) out.push({ label: 'In stock', href: toUrl(q, { stock: false }) });
  return out;
}

export default async function SearchPage({ searchParams }: Props) {
  const [sp, all, site] = await Promise.all([searchParams, getProducts(), getSite()]);
  const q = parseQuery(sp);
  const products = all ?? [];
  const results = sortResults(filter(products, q), products, q);
  const f = facets(products, q);
  const active = chips(q);
  const nActive = activeCount(q);
  const clearAll = toUrl({ ...q, cat: [], fab: [], town: [], size: [], price: '', min: null, max: null, bridal: false, stock: false });
  const collections = [...site.categories.filter((c) => c.inNav).map((c) => ({ href: `/collections/${c.slug}`, name: c.name })), { href: '/collections/bridal', name: 'Bridal' }];

  return (
    <>
      <SiteHeader announce={site.content?.announce} />
      <main className="srch">
        <div className="srch-top">
          <nav aria-label="Breadcrumb"><ol className="crumbs"><li><a href="/">Shop</a></li><li aria-current="page">Search</li></ol></nav>
          <form className="srch-q" action="/search" role="search">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="m20 20-3.6-3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <input type="search" name="q" defaultValue={q.q} placeholder="Search sarees, lehengas, towns, fabrics…" aria-label="Search the collection" autoComplete="off" enterKeyHint="search" />
            {q.cat.map((v) => <input key={'c' + v} type="hidden" name="cat" value={v} />)}
            {q.bridal && <input type="hidden" name="bridal" value="1" />}
            <button className="btn gold" type="submit">Search</button>
          </form>
          <h1>{q.q ? <>Results for <em>“{q.q}”</em></> : 'The whole collection'}</h1>
        </div>

        <div className="srch-body">
          <FilterPanel action="/search" nActive={nActive} clearHref={clearAll}>
            <input type="hidden" name="q" value={q.q} />
            <input type="hidden" name="sort" value={q.sort} />
            <fieldset className="fs"><legend>Category</legend>
              {f.cat.map((x) => <label key={x.value} className={'ck' + (x.count ? '' : ' zero')}><input type="checkbox" name="cat" value={x.value} defaultChecked={q.cat.includes(x.value)} /><span>{x.value}</span><i>{x.count}</i></label>)}
            </fieldset>
            <fieldset className="fs"><legend>Price</legend>
              {PRICE.map((p) => <label key={p.key} className="ck"><input type="radio" name="price" value={p.key} defaultChecked={q.price === p.key && !q.min && !q.max} /><span>{p.label}</span></label>)}
              <label className="ck"><input type="radio" name="price" value="" defaultChecked={!q.price && !q.min && !q.max} /><span>Any price</span></label>
              <div className="range"><label>Min ₹<input type="number" name="min" inputMode="numeric" min={0} step={1000} defaultValue={q.min ?? ''} placeholder="0" /></label><span>–</span><label>Max ₹<input type="number" name="max" inputMode="numeric" min={0} step={1000} defaultValue={q.max ?? ''} placeholder="Any" /></label></div>
            </fieldset>
            <fieldset className="fs"><legend>Show only</legend>
              <label className="ck"><input type="checkbox" name="bridal" value="1" defaultChecked={q.bridal} /><span>Bridal couture</span></label>
              <label className="ck"><input type="checkbox" name="stock" value="1" defaultChecked={q.stock} /><span>In stock</span></label>
            </fieldset>
            <fieldset className="fs"><legend>Fabric</legend>
              {f.fab.map((x) => <label key={x.value} className={'ck' + (x.count ? '' : ' zero')}><input type="checkbox" name="fab" value={x.value} defaultChecked={q.fab.includes(x.value)} /><span>{x.value}</span><i>{x.count}</i></label>)}
            </fieldset>
            <fieldset className="fs"><legend>Weaving town</legend>
              {f.town.map((x) => <label key={x.value} className={'ck' + (x.count ? '' : ' zero')}><input type="checkbox" name="town" value={x.value} defaultChecked={q.town.includes(x.value)} /><span>{x.value}</span><i>{x.count}</i></label>)}
            </fieldset>
            <fieldset className="fs"><legend>Size</legend>
              <div className="sizes-f">{f.size.map((x) => <label key={x.value} className={'sz' + (x.count ? '' : ' zero')}><input type="checkbox" name="size" value={x.value} defaultChecked={q.size.includes(x.value)} /><span>{x.value === 'Pair' ? 'Couple set' : x.value}</span></label>)}</div>
            </fieldset>
          </FilterPanel>

          <section className="srch-res" aria-live="polite">
            <div className="bar">
              <p className="count"><b>{results.length}</b> piece{results.length === 1 ? '' : 's'}</p>
              <SortSelect options={SORTS} value={q.sort} base={toUrl(q, { sort: 'featured' })} />
            </div>
            {active.length > 0 && (
              <div className="chips" aria-label="Active filters">
                {active.map((c) => <a key={c.label} href={c.href} className="chip">{c.label}<span aria-hidden="true">×</span><span className="sr">Remove</span></a>)}
                <a className="lnk" href={clearAll}>Clear all</a>
              </div>
            )}

            {results.length ? (
              <div className="pgrid">{results.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 3} />)}</div>
            ) : (
              <div className="nores">
                <span className="deva">क्षमा करें</span>
                <h2>Nothing woven quite like that yet</h2>
                <p className="mut">{q.q ? <>No pieces match “{q.q}”{nActive ? ' with these filters' : ''}.</> : 'No pieces match these filters.'} Try fewer filters or another word.</p>
                <div className="acts">
                  {nActive > 0 && <a className="btn gold" href={clearAll}>Clear filters</a>}
                  {q.q && <a className="btn line" href={toUrl({ ...q, q: '' })}>Search without “{q.q}”</a>}
                </div>
                <p className="eyebrow">Popular searches</p>
                <div className="chips center">{POPULAR.map((w) => <a key={w} className="chip" href={toUrl({ ...q, q: w, cat: [], fab: [], town: [], size: [], price: '', min: null, max: null, bridal: false, stock: false })}>{w}</a>)}</div>
                <p className="eyebrow">Or browse a collection</p>
                <div className="chips center">{collections.map((c) => <a key={c.href} className="chip" href={c.href}>{c.name}</a>)}</div>
              </div>
            )}
          </section>
        </div>
      </main>
      <SiteFooter site={site} />
      <Reveal />
    </>
  );
}
