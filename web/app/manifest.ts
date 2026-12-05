import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ambara · Handwoven Indian couture',
    short_name: 'Ambara',
    description: 'Handwoven lehengas, sarees and sherwanis from India’s weaving towns.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0e0d1a',
    theme_color: '#14122a',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
