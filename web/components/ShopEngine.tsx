'use client';
import { useEffect } from 'react';
import type { Card } from '@/lib/markup';

export type ShopData = {
  P: Card[];
  JODI: { id: string; img: string; n: string; p: number }[];
  singles: Record<string, { sz: string[]; d: string; w: number }>;
  currencies: { default: string; list: { code: string; symbol: string; rate: number; locale: string }[] };
  payments: { methods: string[]; razorpayKeyId: string | null };
  apiDown: boolean;
};

/**
 * The home page is rendered on the server (so search engines read every product).
 * This client component then brings it to life: bag, checkout, filters, currency,
 * and the Motion + Lenis + WebGL animations.
 */
export default function ShopEngine({ data }: { data: ShopData }) {
  useEffect(() => {
    let stop: (() => void) | undefined;
    import('@/lib/shop-engine').then((m) => { stop = m.startShop(data); });
    return () => stop?.();
  }, [data]);
  return null;
}
