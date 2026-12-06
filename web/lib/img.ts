// Responsive image URLs through Next's image optimizer (AVIF/WebP, resized).
// Only files under /img are optimized; uploads are served as they are.
const W = [256, 384, 640, 828, 1080, 1200, 1920];

export const opt = (src: string, w: number, q = 75) =>
  src.startsWith('/img/') ? `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=${q}` : src;

export const srcSet = (src: string, max = 1200, q = 75) =>
  src.startsWith('/img/') ? W.filter((w) => w <= max).map((w) => `${opt(src, w, q)} ${w}w`).join(', ') : undefined;
