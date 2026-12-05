import './site.css';
import SiteHeader from '@/components/SiteHeader';
import Mandala from '@/components/Mandala';

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="band-hero" style={{ minHeight: '60vh', display: 'grid', alignContent: 'center' }}>
          <Mandala />
          <div className="in">
            <p className="eyebrow">404</p>
            <h1>This thread has run out</h1>
            <p className="lead">The page you were looking for is not here. The collection is.</p>
            <p style={{ marginTop: 24 }}><a className="btn gold" href="/">Back to the shop</a></p>
          </div>
        </section>
      </main>
    </>
  );
}
