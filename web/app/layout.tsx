import type { Metadata, Viewport } from 'next';
import { BRAND, DEFAULT_DESCRIPTION, SITE_URL } from '@/lib/seo';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Ambara · Handwoven lehengas, sarees and sherwanis', template: '%s · Ambara' },
  description: DEFAULT_DESCRIPTION,
  applicationName: BRAND,
  keywords: ['handwoven sarees', 'bridal lehenga', 'Banarasi saree', 'Kanjeevaram saree', 'Chanderi', 'sherwani', 'Indian couture', 'wedding wear India'],
  openGraph: {
    type: 'website',
    siteName: BRAND,
    locale: 'en_IN',
    images: [{ url: '/img/ai/hero1.jpg', width: 1536, height: 864, alt: 'A bride in a crimson zardozi lehenga and a groom in an ivory sherwani' }],
  },
  twitter: { card: 'summary_large_image' },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
};

export const viewport: Viewport = {
  themeColor: '#14122a',
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="preload" href="/fonts/f0.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/f2.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/fonts/f.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
