import type { Metadata } from 'next';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import '../site.css';
import { getSite } from '@/lib/api';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import Mandala from '@/components/Mandala';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Get the Ambara app',
  description: 'Download the Ambara app for Android: shop, try pieces on with your photo, and track your orders.',
  alternates: { canonical: '/download' }
};

// The newest Android build is copied into public/files when the site is deployed.
const APK = '/files/ambara.apk';
function apkSize() {
  try {
    const f = path.join(process.cwd(), 'public', APK);
    return existsSync(f) ? `${Math.round(statSync(f).size / 1048576)} MB` : null;
  } catch { return null; }
}

export default async function DownloadPage() {
  const site = await getSite();
  const size = apkSize();
  return (
    <>
      <SiteHeader announce={site.content?.announce} />
      <main>
        <section className="band-hero">
          <Mandala />
          <div className="in" style={{ maxWidth: 860 }}>
            <p className="eyebrow" data-rv>The Ambara app</p>
            <h1 data-rv>Ambara in your pocket</h1>
          </div>
        </section>
        <article className="help">
          <p data-rv>Shop every collection, try a piece on with your own photo, book a stylist and follow your order to your door.</p>
          {size ? (
            <p data-rv style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <a className="btn gold" href={APK} download="Ambara.apk">Download for Android</a>
              <small style={{ opacity: .7 }}>APK, {size}</small>
            </p>
          ) : (
            <p data-rv><b>The Android download is being prepared. Please check back shortly.</b></p>
          )}
          <p data-rv><b>How to install on Android</b><br />
            1. Tap Download for Android and open the file when it finishes.<br />
            2. If your phone asks, allow installs from your browser (Settings, Install unknown apps).<br />
            3. Tap Install, then open Ambara and sign in with your shop account.</p>
          <p data-rv><b>iPhone</b><br />The iPhone app is coming to the App Store soon. Until then, the full shop works in Safari at ambarafashion.com.</p>
        </article>
      </main>
      <SiteFooter site={site} />
    </>
  );
}
