'use client';
import { useState } from 'react';

type Line = { id: string; s: string; q: number };

/** Size picker and "Add to bag" for a product page. Uses the same bag as the shop. */
export default function AddToBag({ id, sizes, pair }: { id: string; sizes: string[]; pair?: boolean }) {
  const list = pair ? ['Pair'] : sizes.length ? sizes : ['Free size'];
  const [size, setSize] = useState(list[Math.min(2, list.length - 1)]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    let bag: Line[] = [];
    try { bag = JSON.parse(localStorage.getItem('ambaraBag2') || '[]'); } catch {}
    const ex = bag.find((b) => b.id === id && b.s === size);
    if (ex) ex.q++; else bag.push({ id, s: size, q: 1 });
    localStorage.setItem('ambaraBag2', JSON.stringify(bag));
    dispatchEvent(new Event('ambara:bag'));
    // Signed in? Keep the account's bag in step too.
    const token = localStorage.getItem('ambaraToken');
    if (token) {
      try {
        await fetch('/api/cart', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ items: bag.map((b) => ({ id: b.id, size: b.s, qty: b.q })) }),
        });
      } catch {}
    }
    setMsg('Added to your bag.');
    setBusy(false);
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {!pair && (
        <div>
          <b style={{ fontWeight: 500 }}>Size</b>
          <div className="sizes" role="group" aria-label="Size">
            {list.map((s) => <button key={s} type="button" aria-pressed={s === size} onClick={() => setSize(s)}>{s}</button>)}
          </div>
        </div>
      )}
      <div className="buy">
        <button className="btn" type="button" onClick={add} disabled={busy}>{pair ? 'Add the pair to bag' : 'Add to bag'}</button>
        <a className="btn line" href="/#checkout">Checkout</a>
      </div>
      <p className="added" role="status">{msg && <>{msg} <a href="/#bag">View bag</a></>}</p>
    </div>
  );
}
