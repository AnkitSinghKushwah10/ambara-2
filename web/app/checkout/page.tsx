import type { Metadata } from 'next';
import '../site.css';
import './checkout.css';
import { getProducts, getSite } from '@/lib/api';
import CheckoutApp, { type CoProduct } from './CheckoutApp';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Checkout', robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const [all, site] = await Promise.all([getProducts(), getSite()]);
  const products: Record<string, CoProduct> = {};
  (all ?? []).forEach((p) => { products[p.id] = { id: p.id, name: p.name, price: p.price, image: p.image, town: p.town, kind: p.kind }; });
  return (
    <>
      <div className="announce">{site.content?.announce || 'Complimentary insured shipping across India · Exchange within 7 days'}</div>
      <CheckoutApp
        products={products}
        apiDown={all === null}
        payments={site.payments}
        currencies={site.currencies}
        contactEmail={site.content?.contactEmail || 'care@ambara.example'}
      />
    </>
  );
}
