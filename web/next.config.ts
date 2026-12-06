import type { NextConfig } from 'next';

// Where the Express API lives. Rewrites are fixed at build time, so Docker passes
// this as a build argument (http://api:4000) and Netlify sets it in the site's env.
const API_URL = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  images: {
    localPatterns: [{ pathname: '/img/**', search: '' }],
    formats: ['image/avif', 'image/webp'],
    qualities: [70, 75, 85],
  },
  async rewrites() {
    return [
      // The browser only ever talks to this origin; Next forwards API and upload calls.
      { source: '/api/:path*', destination: `${API_URL}/api/:path*` },
      { source: '/uploads/:path*', destination: `${API_URL}/uploads/:path*` },
      // The admin panel is a separate static app in public/admin.
      { source: '/admin', destination: '/admin/index.html' },
      // The phone app's web build (app/tool/build_web.sh copies it into public/app).
      { source: '/app', destination: '/app/index.html' },
    ];
  },
  async redirects() {
    return [
      // Old static-site addresses keep working.
      { source: '/index.html', destination: '/', permanent: true },
      // old "Get the app" links: always hand out the newest build
      { source: '/Ambara.apk', destination: '/files/ambara.apk', permanent: false },
      { source: '/account.html', destination: '/account', permanent: true },
      { source: '/reset.html', destination: '/reset', permanent: true },
      { source: '/page.html', has: [{ type: 'query', key: 'p', value: '(?<slug>[a-z0-9-]+)' }], destination: '/help/:slug', permanent: true },
      { source: '/page', has: [{ type: 'query', key: 'p', value: '(?<slug>[a-z0-9-]+)' }], destination: '/help/:slug', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      { source: '/img/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }] },
      { source: '/fonts/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/app/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      {
        source: '/files/ambara.apk',
        headers: [
          { key: 'Content-Type', value: 'application/vnd.android.package-archive' },
          { key: 'Content-Disposition', value: 'attachment; filename="Ambara.apk"' },
          { key: 'Cache-Control', value: 'no-cache' },
        ],
      },
    ];
  },
};

export default nextConfig;
