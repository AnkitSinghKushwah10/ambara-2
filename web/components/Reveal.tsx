'use client';
import { useEffect } from 'react';
import { animate, inView, stagger } from 'motion';

/** Gentle entrance for the content pages: anything marked data-rv rises into place. */
export default function Reveal() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const first = [...document.querySelectorAll<HTMLElement>('[data-rv]')].filter((el) => el.getBoundingClientRect().top < innerHeight);
    animate(first, { opacity: [0, 1], y: [24, 0] }, { delay: stagger(0.06), duration: 0.8, ease: [0.2, 0.7, 0.2, 1] });
    const rest = [...document.querySelectorAll<HTMLElement>('[data-rv]')].filter((el) => !first.includes(el));
    const stops = rest.map((el) => { el.style.opacity = '0'; return inView(el, () => { animate(el, { opacity: [0, 1], y: [30, 0] }, { duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }); }, { amount: 0.2 }); });
    return () => stops.forEach((s) => s());
  }, []);
  return null;
}
