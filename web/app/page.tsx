import type { Metadata } from 'next';
import './home.css';
import { getProducts, getSite } from '@/lib/api';
import { cardHtml, type Card } from '@/lib/markup';
import { opt, srcSet } from '@/lib/img';
import { BRAND, DEFAULT_DESCRIPTION, SITE_URL, abs, slugify } from '@/lib/seo';
import ShopEngine, { type ShopData } from '@/components/ShopEngine';
import JsonLd from '@/components/JsonLd';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: { absolute: 'Ambara · Handwoven bridal lehengas, Banarasi sarees and sherwanis' },
  description: DEFAULT_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: { url: '/', title: 'Ambara · Handwoven Indian couture', description: DEFAULT_DESCRIPTION },
};

const LOOKS = [
  { f: 'pheras', n: 'The pheras', s: 'Look 01' }, { f: 'sangeet', n: 'Sangeet night', s: 'Look 02' }, { f: 'n1', n: 'Haveli light', s: 'Look 03' },
  { f: 'south', n: 'Temple muhurtham', s: 'Look 04' }, { f: 'gulnaar', n: 'The bride', s: 'Look 05' }, { f: 'reception', n: 'Reception', s: 'Look 06' }, { f: 'kd5', n: 'Little celebrations', s: 'Look 07' },
];
const ATLAS = [
  { n: 'Chanderi', r: 'Madhya Pradesh', w: 'Sheer silk-cotton, gold buti' }, { n: 'Maheshwar', r: 'Madhya Pradesh', w: 'Checks and reversible borders' },
  { n: 'Banaras', r: 'Uttar Pradesh', w: 'Katan silk brocade, real zari' }, { n: 'Kanchipuram', r: 'Tamil Nadu', w: 'Mulberry silk, temple borders' },
  { n: 'Paithan', r: 'Maharashtra', w: 'Tapestry-woven peacock pallus' }, { n: 'Lucknow', r: 'Uttar Pradesh', w: 'Chikankari, zardozi and mukaish' },
];
const HERO = [
  { f: 'hero1', c: 0.6, a: 'A bride in a crimson zardozi lehenga and a groom in an ivory sherwani walking through a palace hall' },
  { f: 'hero2', c: 0.73, a: 'A woman in an emerald lehenga with a flying dupatta on a lakeside palace terrace' },
  { f: 'hero3', c: 0.84, a: 'A bride in a pink Banarasi silk saree on temple steps at sunrise' },
];
const TOWNS = ['Chanderi', 'Banaras', 'Kanchipuram', 'Paithan', 'Maheshwar', 'Lucknow', 'Kutch', 'Jaipur'];
const PEX: Record<string, number> = { n1: 16651974, l2: 13661786 };
const AI = ['haldi', 'mehendi', 'sangeet', 'pheras', 'south', 'bengali', 'marathi', 'reception', 'hero1', 'hero2', 'hero3', 'gulnaar', 'n2', 'l1', 'n12', 's5', 's3', 's2', 's1', 'k2', 'm3', 'm5', 'n6', 'n15', 'kd1', 'kd5', 'kd2', 'kd9'];
const src = (id: string) => (AI.includes(id) ? `/img/ai/${id}.jpg` : /^[nh]\d/.test(id) ? `/img/n/${id}.jpg` : `/img/e/${id}.jpg`);

function mandalaShapes() {
  const out: React.ReactNode[] = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 15;
    out.push(<ellipse key={'e' + i} rx="22" ry="80" transform={`rotate(${a})`} />, <circle key={'c' + i} r="4" cy="-88" transform={`rotate(${a + 7.5})`} />);
  }
  return out;
}

/** "Woven slowly. <em>Worn forever.</em>" from the CMS, without trusting any other HTML. */
function HeroTag({ text }: { text: string }) {
  const parts = text.split(/<em>(.*?)<\/em>/g);
  return <>{parts.map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))}</>;
}

export default async function Home() {
  const [all, site] = await Promise.all([getProducts(), getSite()]);
  const apiDown = all === null;
  const products = all ?? [];
  const C = (k: string, d: string) => (site.content?.[k] ? String(site.content[k]) : d);

  const P: Card[] = products.filter((x) => x.kind === 'single').map((x) => ({ id: x.id, n: x.name, c: x.category, town: x.town, fab: x.fabric, p: x.price, t: x.tag, b: x.bridal, img: x.image, alt: x.imageAlt }));
  const singles = products.filter((x) => x.kind === 'single');
  const pairs = products.filter((x) => x.kind === 'pair');
  const FILTERS = ['All', ...(site.categories.length ? site.categories.filter((c) => c.inNav).map((c) => c.name) : ['Sarees', 'Lehengas', 'Kurta sets', 'Men', 'Kids']), 'Bridal'];
  const catSlug = (name: string) => site.categories.find((c) => c.name === name)?.slug || slugify(name);
  const manifesto = C('manifesto', 'Every Ambara piece begins as a single thread of silk and real zari, and ends as an heirloom. Woven by hand over weeks, worn for generations, and photographed under the open sky where it belongs.');
  const email = C('contactEmail', 'care@ambara.example');

  const data: ShopData = {
    P,
    JODI: pairs.map((j) => ({ id: j.id, img: j.image, n: j.name, p: j.price })),
    singles: Object.fromEntries(singles.map((x) => [x.id, { sz: x.sizes, d: x.description, w: x.weeks }])),
    currencies: site.currencies,
    payments: site.payments,
    apiDown,
  };

  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'Organization', name: BRAND, url: SITE_URL, logo: abs('/icon.svg'),
      email, telephone: C('contactPhone', '+91 555 010 2026'), description: DEFAULT_DESCRIPTION,
    },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, url: SITE_URL, inLanguage: 'en-IN' },
    {
      '@context': 'https://schema.org', '@type': 'ItemList', name: C('shopTitle', 'The couture edit'),
      itemListElement: products.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: abs('/product/' + x.id), name: x.name })),
    },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <div id="bar" />
      <div id="cur" />
      <div id="curl">VIEW</div>
      <canvas id="trail" aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img id="pv" alt="" aria-hidden="true" />
      <noscript><style>{`#pre{display:none!important}`}</style></noscript>
      <div id="pre" className="on" aria-hidden="true">
        <div className="pw" id="pw">{'AMBARA'.split('').map((c, i) => <span key={i}>{c}</span>)}</div>
        <i className="ln" id="pln" /><b id="pct">0</b><small>अम्बर</small>
      </div>
      <div className="announce">{C('announce', 'Complimentary insured shipping across India · Exchange within 7 days')}</div>
      <header className="top">
        <div className="in">
          <nav className="nav" aria-label="Main">
            <a href="#shop" data-f="Women">Women</a>
            <a href={`/collections/${catSlug('Men')}`} data-f="Men">Men</a>
            <a href={`/collections/${catSlug('Kids')}`} data-f="Kids">Kids</a>
            <a href="/collections/bridal" data-f="Bridal">Bridal</a>
            <a href="#jodi">Couples</a>
            <a href="/Ambara.apk" download>Get the app</a>
          </nav>
          <a className="wm" href="#top" aria-label="Ambara home"><b>AMBARA</b><small>अम्बर</small><sup>2.0</sup></a>
          <div className="icons">
            <select id="curSel" className="hbtn" aria-label="Currency" hidden />
            <a id="acctBtn" className="hbtn" href="/account" aria-label="Sign in">Sign in</a>
            <button id="bagBtn" type="button" aria-label="Open bag">Bag <span id="bagCount">0</span></button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero" id="top">
          <div className="ph" id="heroPh">
            {HERO.map((h, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={h.f} src={opt(src(h.f), 1920, 70)} srcSet={srcSet(src(h.f), 1920, 70)} sizes="100vw" alt={h.a} className={i ? '' : 'on'}
                style={{ objectPosition: `${Math.round(h.c * 100)}% 35%` }} fetchPriority={i ? 'low' : 'high'} loading={i ? 'lazy' : 'eager'} decoding="async" />
            ))}
          </div>
          <canvas id="dust" aria-hidden="true" />
          <div className="frame" />
          <div className="hcount" aria-hidden="true"><span id="hn">01</span><i><b id="hbar" /></i><span id="ht">{String(HERO.length).padStart(2, '0')}</span></div>
          <div className="in">
            <h1 className="big" id="mark" aria-label="Ambara, handwoven Indian couture">
              {'AMBARA'.split('').map((c, i) => <span key={i} aria-hidden="true">{c}</span>)}<span className="v" aria-hidden="true">2.0</span>
            </h1>
            <p className="tag" id="tagline"><HeroTag text={C('heroTag', 'Woven slowly. <em>Worn forever.</em>')} /></p>
            <div className="hrow" id="hrow">
              <p>{C('heroText', 'Couture lehengas, heirloom sarees and sherwanis from master weavers across India, each signed with the name of the town that made it.')}</p>
              <div className="cta">
                <a className="btn gold mag" href="/collections/bridal" data-f="Bridal">Bridal couture</a>
                <a className="btn line mag" href={`/collections/${catSlug('Sarees')}`} data-f="Sarees">Heirloom sarees</a>
                <a className="btn line mag app-dl" href="/Ambara.apk" download>Get the Android app</a>
              </div>
            </div>
          </div>
        </section>
        <div className="mq" aria-hidden="true">
          <div id="mq">{[...TOWNS, ...TOWNS].map((w, i) => <span key={i} style={{ display: 'contents' }}><span>{w}</span><i>✦</i></span>)}</div>
        </div>
        <section className="band mani" id="mani">
          <p id="maniP">{manifesto.split(/\s+/).map((w, i) => <span key={i}>{w}</span>)}<span className="sig">The Ambara atelier</span></p>
        </section>

        <section className="band" id="shop">
          <div className="wrap">
            <div className="head">
              <div><h2>{C('shopTitle', 'The couture edit')}</h2><p>{C('shopText', "Bridal lehengas, heirloom silk sarees and groom couture, each made by hand over weeks in India's great weaving towns. Tap a piece to see its weave and town, or press + to add it to your bag.")}</p></div>
              <div className="chips" id="chips" role="group" aria-label="Filter">
                {FILTERS.map((c) => <button key={c} type="button" aria-pressed={c === 'All'} data-c={c}>{c}</button>)}
              </div>
            </div>
            {apiDown
              ? <div className="grid" id="grid"><p className="empty" style={{ gridColumn: '1/-1' }}>The shop is offline right now. Start it with <b>docker compose up</b> and refresh.</p></div>
              : <div className="grid" id="grid" dangerouslySetInnerHTML={{ __html: P.map((x) => cardHtml(x)).join('') }} />}
            <p className="note">Demo store with sample prices. Orders are saved to your account, and no payment is taken.</p>
          </div>
        </section>

        <section className="band" id="jodi">
          <div className="wrap">
            <div className="head"><div>
              <h2>{C('jodiTitle', 'The Jodi edit')}</h2>
              <p>{C('jodiText', 'A matched pair for every function, from the haldi to the reception, and for every tradition, from Punjab to Tamil Nadu. Each pair ships together in one signature trunk.')}</p>
              <p className="note" style={{ marginTop: 6 }}>Couple images are AI-generated campaign visuals.</p>
            </div></div>
            <div className="stack" id="stack">
              {pairs.map((j, i) => (
                <article className="jc" key={j.id} style={{ ['--i' as string]: i }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <div className="ji"><img src={opt(j.image, 1080)} srcSet={srcSet(j.image, 1200)} sizes="(max-width: 760px) 92vw, 55vw" alt={j.imageAlt} loading="lazy" decoding="async" /></div>
                  <div className="jt">
                    <span className="jn">{j.details?.dv}</span>
                    <h3><a href={`/product/${j.id}`} style={{ textDecoration: 'none' }}>{j.name}</a></h3>
                    <p style={{ margin: 0, color: '#ddd6c8' }}>{j.description}</p>
                    <dl><dt>For her</dt><dd>{j.details?.her}</dd><dt>For him</dt><dd>{j.details?.him}</dd><dt>Woven in</dt><dd>{j.town}</dd></dl>
                    <div className="jp"><span data-inr={j.price}>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(j.price)}</span><small style={{ color: '#bdb5cf', fontSize: 14 }}> as a pair</small></div>
                    <div><button className="btn gold mag" type="button" data-j={i}>Add the pair</button></div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="look" id="look">
          <div className="pinwrap" id="pinwrap"><div className="sticky">
            <div className="lh">
              <div><h2>The couture lookbook</h2><p>Sangeet nights, temple courtyards and the baraat. Keep scrolling to walk through the season.</p></div>
              <div style={{ display: 'flex', gap: 24, alignItems: 'end' }}>
                <div className="lcount" id="lcount">01<small> / {String(LOOKS.length).padStart(2, '0')}</small></div>
                <div className="arrows"><button id="prev" type="button" aria-label="Previous look">←</button><button id="next" type="button" aria-label="Next look">→</button></div>
              </div>
            </div>
            <div className="track" id="reel" tabIndex={0} aria-label="Lookbook">
              {LOOKS.map((l) => (
                <figure key={l.f}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <div className="fr"><img src={opt(src(l.f), 828)} srcSet={srcSet(src(l.f), 1080)} sizes="(max-width: 600px) 90vw, 500px" alt={`${l.n} look`} loading="lazy" decoding="async" /></div>
                  <figcaption><b>{l.n}</b><span>{l.s}</span></figcaption>
                </figure>
              ))}
            </div>
            <div className="lbar"><b id="lbar" /></div>
          </div></div>
        </section>

        <section className="band" id="atlas">
          <div className="wrap">
            <div className="head"><div><h2>Six towns, six weaves</h2><p>Every Ambara piece carries the name of the place it was woven. Choose a town to see its pieces.</p></div></div>
            <div className="atlas" id="atlasGrid">
              {ATLAS.map((a) => <a key={a.n} href="#shop" data-town={a.n}><i className="fill" /><span className="r">{a.r}</span><b>{a.n}</b><span>{a.w}</span></a>)}
            </div>
          </div>
        </section>

        <section className="band story" id="story">
          <svg className="thread" viewBox="0 0 40 1000" preserveAspectRatio="none" aria-hidden="true"><path id="thr" d="M20 0 C 36 120, 4 220, 20 340 S 36 560, 20 680 S 4 880, 20 1000" fill="none" stroke="#c8a96a" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>
          <svg className="mandala" id="mandala" viewBox="-100 -100 200 200" aria-hidden="true"><g fill="none" stroke="#c8a96a" strokeWidth=".6" id="mg">{mandalaShapes()}<circle r="30" /><circle r="60" /><circle r="96" /></g></svg>
          <div className="wrap">
            <div>
              <h2>{C('storyTitle', 'The Chanderi promise')}</h2>
              <p>{C('storyText1', 'In the small town of Chanderi, weavers have worked silk and fine cotton together for centuries. The result is a fabric so sheer it seems to float, lit with tiny gold buti woven by hand.')}</p>
              <p>{C('storyText2', 'Ambara 2.0 keeps that slowness and adds a new way to see it: every piece photographed in the open, the way it will actually be worn.')}</p>
              <div className="facts"><div><b>100%</b>handwoven</div><div><b>9 weeks</b>average on the loom</div><div><b>6</b>weaving towns</div></div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="arch"><img src={opt('/img/ai/bengali.jpg', 828)} srcSet={srcSet('/img/ai/bengali.jpg', 1080)} sizes="(max-width: 900px) 90vw, 45vw" alt="A Bengali bride in a red Banarasi saree with her groom" style={{ objectPosition: '30% 30%' }} loading="lazy" decoding="async" /></div>
          </div>
        </section>

        <section className="band">
          <div className="wrap promise">
            {[1, 2, 3, 4].map((n) => {
              const d: Record<number, [string, string]> = {
                1: ['Handwoven, always', 'Every piece is made on a handloom and comes with an authenticity card.'],
                2: ['Insured shipping', 'Complimentary, fully insured delivery across India in a signature box.'],
                3: ['Easy exchange', 'Exchange within 7 days of delivery. Custom-fit pieces are final sale.'],
                4: ['Personal styling', 'Talk to a stylist on WhatsApp before you buy.'],
              };
              return <div key={n}><b>{C(`promise${n}Title`, d[n][0])}</b><span>{C(`promise${n}Text`, d[n][1])}</span></div>;
            })}
          </div>
        </section>

        <section className="band join" id="join" style={{ borderTop: '1px solid var(--line)' }}>
          <div className="wrap">
            <div><h2>{C('joinTitle', 'Join the Ambara circle')}</h2><p style={{ color: 'var(--mut)', maxWidth: 460 }}>{C('joinText', 'First look at every festive drop, early access to bridal appointments and notes from the looms.')}</p></div>
            <form id="joinForm" noValidate>
              <label htmlFor="email" style={{ position: 'absolute', left: -9999 }}>Email</label>
              <input id="email" type="email" placeholder="Your email for new collections" autoComplete="email" />
              <button className="btn mag" type="submit">Join</button>
              <p id="joinMsg" role="status" />
            </form>
          </div>
        </section>
      </main>

      <footer className="band">
        <div className="wrap g">
          <div>
            <a className="wm" href="#top" style={{ alignItems: 'flex-start' }}><b>AMBARA</b><small>अम्बर</small></a>
            <p style={{ maxWidth: 320 }}>{C('footerAbout', "Handwoven heirlooms from India's great weaving towns, made slowly by master artisans.")}</p>
            <a className="btn gold" href="/Ambara.apk" download style={{ marginTop: 18 }}>Download Android app</a>
            <p style={{ fontSize: 13, opacity: 0.7, marginTop: 10 }}>Free APK, about 11 MB. Allow installs from your browser when Android asks.</p>
          </div>
          <div><h4>Shop</h4><ul>
            {site.categories.filter((c) => c.inNav).map((c) => <li key={c.slug}><a className="lnk" href={`/collections/${c.slug}`}>{c.name}</a></li>)}
            <li><a className="lnk" href="/collections/bridal">Bridal</a></li>
          </ul></div>
          <div><h4>Help</h4><ul id="helpList">
            {site.pages.map((p) => <li key={p.slug}><a className="lnk" href={`/help/${p.slug}`}>{p.title}</a></li>)}
            <li><a className="lnk" href="/account#orders">Track your order</a></li>
          </ul></div>
          <div><h4>Contact</h4><ul>
            <li id="cEmail"><a href={`mailto:${email}`}>{email}</a></li>
            <li>{C('contactPhone', '+91 555 010 2026')}</li>
            <li>WhatsApp styling</li>
          </ul></div>
        </div>
        <div className="wrap">
          <div className="huge" aria-hidden="true">AMBARA</div>
          <p className="credits">
            Hero, lookbook, Jodi edit and most product images are AI-generated campaign visuals, not real people or customers. Product photos from Pexels (Pexels License):{' '}
            {Object.entries(PEX).map(([k, v], i) => <span key={k}>{i ? ', ' : ''}<a href={`https://www.pexels.com/photo/${v}/`}>{k}</a></span>)}.
          </p>
        </div>
      </footer>

      <div className="veil" id="veil" />
      <aside className="drawer" id="drawer" aria-label="Bag">
        <header><h3>Your bag</h3><button className="x" id="closeBag" type="button" aria-label="Close bag">✕</button></header>
        <div className="dbody" data-lenis-prevent>
          <div id="bagList" />
          <form id="coForm" className="stackf" hidden noValidate />
        </div>
        <div className="foot">
          <div className="sum"><span>Subtotal</span><span id="sub">₹0</span></div>
          <button className="btn" id="checkout" form="coForm" type="button">Checkout</button>
          <small id="coMsg" style={{ color: 'var(--mut)' }} />
        </div>
      </aside>
      <div className="sheet" id="sheet" data-lenis-prevent role="dialog" aria-modal="true" aria-labelledby="sName">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="pimg"><img id="sImg" alt="" /></div>
        <div className="body">
          <button className="x" id="closeSheet" type="button" aria-label="Close">✕</button>
          <span id="sTown" style={{ color: 'var(--gold)' }} />
          <h2 id="sName" style={{ fontSize: 'clamp(30px,4vw,42px)' }} />
          <div id="sPrice" style={{ fontSize: 22 }} />
          <p id="sDesc" style={{ margin: 0, color: 'var(--mut)' }} />
          <dl id="sFacts" />
          <div><b style={{ fontWeight: 500 }}>Size</b><div className="sizes" id="sizes" style={{ marginTop: 8 }} /></div>
          <button className="btn" id="sAdd" type="button">Add to bag</button>
          <a id="sMore" className="lnk" href="#" style={{ fontSize: 14 }}>See full details</a>
        </div>
      </div>
      <ShopEngine data={data} />
    </>
  );
}
