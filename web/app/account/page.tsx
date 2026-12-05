import type { Metadata } from 'next';
import { Suspense } from 'react';
import './account.css';
import { getSite } from '@/lib/api';
import AccountApp from './AccountApp';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My account', robots: { index: false, follow: false } };

export default async function AccountPage() {
  const site = await getSite();
  return (
    <>
      <div className="announce">{site.content?.announce || 'Complimentary insured shipping across India · Exchange within 7 days'}</div>
      <Suspense><AccountApp contactEmail={site.content?.contactEmail || 'care@ambara.example'} /></Suspense>
    </>
  );
}
