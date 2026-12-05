import type { Product } from '@/lib/api';
import { opt, srcSet } from '@/lib/img';
import { inr } from '@/lib/seo';

export default function ProductCard({ p, priority = false }: { p: Product; priority?: boolean }) {
  return (
    <a className="pcard" href={`/product/${p.id}`} data-rv>
      <div className="im">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={opt(p.image, 640)} srcSet={srcSet(p.image, 1080)} sizes="(max-width: 600px) 92vw, (max-width: 1100px) 45vw, 300px" alt={p.imageAlt} width={1024} height={1280} loading={priority ? 'eager' : 'lazy'} decoding="async" />
        {p.tag && <span className="tg">{p.tag}</span>}
      </div>
      <div className="meta">
        <span className="t">{p.town}</span>
        <h3>{p.name}</h3>
        <div className="row"><span>{p.kind === 'pair' ? 'As a pair' : p.fabric}</span><b>{inr(p.price)}</b></div>
      </div>
    </a>
  );
}
