'use client';
import { useEffect, useState } from 'react';

/** Bag button for the content pages. The count comes from the bag kept in this browser. */
export default function BagLink() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const read = () => {
      try { setN(JSON.parse(localStorage.getItem('ambaraBag2') || '[]').reduce((a: number, b: { q: number }) => a + b.q, 0)); } catch { setN(0); }
    };
    read();
    addEventListener('ambara:bag', read);
    addEventListener('storage', read);
    return () => { removeEventListener('ambara:bag', read); removeEventListener('storage', read); };
  }, []);
  return <a className="pillbtn" href="/#bag" aria-label="Open bag">Bag <i>{n}</i></a>;
}
