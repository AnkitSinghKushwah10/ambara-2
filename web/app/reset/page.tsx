import type { Metadata } from 'next';
import { Suspense } from 'react';
import './reset.css';
import ResetForm from './ResetForm';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false, follow: false } };

export default function ResetPage() {
  return <Suspense><ResetForm /></Suspense>;
}
