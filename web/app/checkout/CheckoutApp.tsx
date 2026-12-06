'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { opt } from '@/lib/img';

// ---------- types and helpers ----------
export type CoProduct = { id: string; name: string; price: number; image: string; town: string; kind: 'single' | 'pair' };
type Currency = { code: string; symbol: string; rate: number; locale: string };
type User = { id: number; name: string; email: string; phone?: string };
type Address = { id?: number; label?: string; name?: string; phone?: string; line1?: string; line2?: string; city?: string; state?: string; pin?: string; country?: string; isDefault?: boolean };
type Line = { id: string; s: string; q: number };
type Order = {
  id: number; number: string; total: number; currency: string; fxRate: number; paymentMethod: string; shipping: Address;
  items: { qty: number }[]; razorpay?: { keyId: string; orderId: string; amount: number; currency: string };
};
type Props = {
  products: Record<string, CoProduct>;
  apiDown: boolean;
  payments: { methods: string[]; razorpayKeyId: string | null };
  currencies: { default: string; list: Currency[] };
  contactEmail: string;
};

const INR: Currency = { code: 'INR', symbol: '₹', rate: 1, locale: 'en-IN' };
const COUNTRIES = ['India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Canada', 'Australia', 'Singapore', 'Germany', 'France', 'Netherlands', 'New Zealand', 'Saudi Arabia', 'Qatar', 'Malaysia', 'Nepal', 'Sri Lanka'];
const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
const PAY: Record<string, { title: string; text: string; badge: string }> = {
  razorpay: { title: 'Pay online', text: 'UPI, cards, net banking and wallets, secured by Razorpay.', badge: 'UPI · Cards · Net banking' },
  cod: { title: 'Cash on delivery', text: 'Pay in cash or UPI when your parcel arrives.', badge: 'Pay at your door' },
};
const money = (v: number, code = 'INR', rate = 1) => {
  try { return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en', { style: 'currency', currency: code, maximumFractionDigits: code === 'INR' ? 0 : 2 }).format(v * rate); }
  catch { return code + ' ' + (v * rate).toFixed(2); }
};
const readBag = (): Line[] => { try { return JSON.parse(localStorage.getItem('ambaraBag2') || '[]'); } catch { return []; } };
const pick = (f: FormData, p: string): Address => ({
  name: String(f.get(p + 'name') || ''), phone: String(f.get(p + 'phone') || ''), line1: String(f.get(p + 'line1') || ''), line2: String(f.get(p + 'line2') || ''),
  city: String(f.get(p + 'city') || ''), state: String(f.get(p + 'state') || ''), pin: String(f.get(p + 'pin') || ''), country: String(f.get(p + 'country') || 'India'),
});
const oneLine = (a: Address) => [a.line1, a.line2, a.city, a.state, a.pin].filter(Boolean).join(', ');

declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void } } }
function loadRazorpay() {
  return window.Razorpay ? Promise.resolve() : new Promise<void>((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => ok(); s.onerror = () => no(new Error('Could not load the payment window. Check your connection and try again.'));
    document.head.appendChild(s);
  });
}

// ---------- address fields ----------
function AddressFields({ p, a, off }: { p: string; a: Address; off?: boolean }) {
  const ac = (f: string) => `${p === 's_' ? 'shipping' : 'billing'} ${f}`;
  return (
    <fieldset className="fields" disabled={off}>
      <div className="row2">
        <label>Full name<input name={p + 'name'} autoComplete={ac('name')} defaultValue={a.name || ''} required /></label>
        <label>Mobile number<input name={p + 'phone'} type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98xxx xxxxx" defaultValue={a.phone || ''} required pattern="[+0-9 ()-]{7,20}" /></label>
      </div>
      <label>Address<input name={p + 'line1'} autoComplete={ac('address-line1')} placeholder="House / flat no., building, street" defaultValue={a.line1 || ''} required /></label>
      <label>Area, landmark <span className="opt-l">(optional)</span><input name={p + 'line2'} autoComplete={ac('address-line2')} defaultValue={a.line2 || ''} /></label>
      <div className="row3">
        <label>PIN code<input name={p + 'pin'} inputMode="numeric" autoComplete={ac('postal-code')} maxLength={10} defaultValue={a.pin || ''} required /></label>
        <label>City<input name={p + 'city'} autoComplete={ac('address-level2')} defaultValue={a.city || ''} required /></label>
        <label>State<input name={p + 'state'} list="co-states" autoComplete={ac('address-level1')} defaultValue={a.state || ''} /></label>
      </div>
      <label>Country<input name={p + 'country'} list="co-countries" autoComplete={ac('country-name')} defaultValue={a.country || 'India'} required /></label>
    </fieldset>
  );
}

// ---------- the page ----------
export default function CheckoutApp({ products, apiDown, payments, currencies, contactEmail }: Props) {
  const [me, setMe] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [bag, setBag] = useState<Line[]>([]);
  const [book, setBook] = useState<Address[]>([]);
  const [addrSel, setAddrSel] = useState<string>('new'); // saved address id, or "new"
  const [sameBill, setSameBill] = useState(true);
  const methods = payments?.methods?.length ? payments.methods : ['cod'];
  const [pay, setPay] = useState(methods[0]);
  const [cc, setCc] = useState<Currency>(INR);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState<Order | null>(null);
  const syncT = useRef<ReturnType<typeof setTimeout>>(undefined);

  const signOut = useCallback(() => {
    ['ambaraToken', 'ambaraUser'].forEach((k) => localStorage.removeItem(k));
    location.replace('/account?next=checkout');
  }, []);
  const api = useCallback(async <T,>(path: string, o: { method?: string; body?: unknown } = {}): Promise<T> => {
    const token = localStorage.getItem('ambaraToken');
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    const r = await fetch('/api' + path, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { if (r.status === 401 && token) signOut(); throw new Error(j.error || 'Something went wrong. Please try again.'); }
    return j as T;
  }, [signOut]);

  const pushBag = useCallback((b: Line[]) => api('/cart', { method: 'PUT', body: { items: b.map((x) => ({ id: x.id, size: x.s, qty: x.q })) } }), [api]);

  // sign-in check, bag (merged with the account's bag), saved addresses
  useEffect(() => {
    const token = localStorage.getItem('ambaraToken');
    let u: User | null = null;
    try { u = JSON.parse(localStorage.getItem('ambaraUser') || 'null'); } catch {}
    if (!token || !u) { location.replace('/account?next=checkout'); return; }
    setMe(u);
    const L = currencies?.list || [];
    const saved = localStorage.getItem('ambaraCur');
    setCc(L.find((c) => c.code === saved) || L.find((c) => c.code === currencies?.default) || INR);
    const local = readBag();
    setBag(local);
    if (apiDown) { setReady(true); return; }
    (async () => {
      try {
        const srv = await api<{ id: string; size: string; qty: number }[]>('/cart');
        const m: Line[] = srv.map((r) => ({ id: r.id, s: r.size, q: r.qty }));
        local.forEach((l) => { const ex = m.find((x) => x.id === l.id && x.s === l.s); if (ex) ex.q = Math.max(ex.q, l.q); else m.push({ ...l }); });
        setBag(m); localStorage.setItem('ambaraBag2', JSON.stringify(m));
        if (local.length) await pushBag(m);
      } catch {}
      try {
        const a = await api<Address[]>('/addresses');
        setBook(a);
        const def = a.find((x) => x.isDefault) || a[0];
        if (def?.id != null) setAddrSel(String(def.id));
      } catch {}
      api<User>('/me').then((x) => { setMe(x); localStorage.setItem('ambaraUser', JSON.stringify(x)); }).catch(() => {});
      setReady(true);
    })();
  }, [api, apiDown, currencies, pushBag]);

  const lines = useMemo(() => bag.filter((b) => products[b.id]), [bag, products]);
  const count = lines.reduce((a, b) => a + b.q, 0);
  const subtotal = lines.reduce((a, b) => a + b.q * products[b.id].price, 0);
  const fmt = (v: number) => money(v, cc.code, cc.rate);

  function changeBag(next: Line[]) {
    setBag(next);
    try { localStorage.setItem('ambaraBag2', JSON.stringify(next)); } catch {}
    dispatchEvent(new Event('ambara:bag'));
    clearTimeout(syncT.current);
    syncT.current = setTimeout(() => { pushBag(next).catch(() => {}); }, 400);
  }
  const setQty = (i: number, q: number) => { const n = bag.map((x) => ({ ...x })); const k = bag.indexOf(lines[i]); if (q < 1) n.splice(k, 1); else n[k].q = q; changeBag(n); };

  async function placeOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!lines.length) { setMsg('Your bag is empty.'); return; }
    if (apiDown) { setMsg('The shop is offline, so orders cannot be placed right now.'); return; }
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const f = new FormData(form);
    const saved = book.find((a) => String(a.id) === addrSel);
    const shipping = saved && addrSel !== 'new'
      ? { name: saved.name, phone: saved.phone, line1: saved.line1, line2: saved.line2, city: saved.city, state: saved.state, pin: saved.pin, country: saved.country || 'India' }
      : pick(f, 's_');
    setBusy(true); setMsg('Placing your order…');
    try {
      clearTimeout(syncT.current); await pushBag(bag);
      const o = await api<Order>('/orders', { method: 'POST', body: { shipping, billingSameAsShipping: sameBill, billing: sameBill ? null : pick(f, 'b_'), paymentMethod: pay, currency: cc.code, saveAddress: addrSel === 'new' && !!f.get('save') } });
      if (pay !== 'razorpay' || !o.razorpay) { finish(o); return; }
      setMsg('Opening secure payment…'); await loadRazorpay();
      await new Promise<void>((resolve) => {
        const RZ = window.Razorpay!;
        const rz = new RZ({
          key: o.razorpay!.keyId, order_id: o.razorpay!.orderId, amount: o.razorpay!.amount, currency: o.razorpay!.currency, name: 'Ambara', description: 'Order ' + o.number,
          prefill: { name: me?.name, email: me?.email, contact: o.shipping.phone }, theme: { color: '#14122a' },
          handler: async (r: unknown) => { try { finish(await api<Order>(`/orders/${o.id}/verify-payment`, { method: 'POST', body: r })); } catch (err) { setMsg((err as Error).message); setBusy(false); } resolve(); },
          modal: { ondismiss: async () => { try { await api(`/orders/${o.id}/cancel`, { method: 'POST' }); } catch {} setMsg('Payment was not finished, so the order was cancelled. Your bag is still here.'); setBusy(false); resolve(); } },
        });
        rz.open();
      });
    } catch (err) { setMsg((err as Error).message); setBusy(false); }
  }
  function finish(o: Order) {
    setDone(o); setBag([]); setMsg(''); setBusy(false);
    try { localStorage.setItem('ambaraBag2', '[]'); } catch {}
    dispatchEvent(new Event('ambara:bag'));
    scrollTo({ top: 0, behavior: 'smooth' });
  }

  const header = (
    <header className="top"><div className="in">
      <a className="back" href="/#bag">← <span>Back to bag</span></a>
      <a className="wm" href="/" aria-label="Ambara home"><b>AMBARA</b><small>अम्बर</small></a>
      <div className="right"><span className="secure" aria-label="Secure checkout"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z" /></svg><span>Secure checkout</span></span></div>
    </div></header>
  );

  if (done) {
    return (
      <>{header}
        <main className="co-done">
          <span className="deva">धन्यवाद</span>
          <h1>Thank you, {me?.name?.split(' ')[0] || 'friend'}</h1>
          <p className="big">Order <b>{done.number}</b> is placed.</p>
          <p className="mut">{done.items.reduce((a, x) => a + x.qty, 0)} piece{done.items.reduce((a, x) => a + x.qty, 0) > 1 ? 's' : ''} · {money(done.total, done.currency, done.fxRate)} · {done.paymentMethod === 'cod' ? 'Pay on delivery' : 'Payment received'}</p>
          <p className="mut">We will write to {me?.email} when it leaves the atelier. Questions? <a href={'mailto:' + contactEmail}>{contactEmail}</a></p>
          <div className="acts"><a className="btn gold" href={`/account#orders/${done.id}`}>Track this order</a><a className="btn line" href="/">Continue shopping</a></div>
        </main>
      </>
    );
  }

  const steps = ['Bag', 'Delivery', 'Payment', 'Done'];
  return (
    <>{header}
      <main className="co">
        <ol className="steps" aria-label="Checkout steps">
          {steps.map((s, i) => <li key={s} className={i === 0 ? 'ok' : i < 3 ? 'on' : ''}><i>{i === 0 ? '✓' : i + 1}</i><span>{s}</span></li>)}
        </ol>
        <h1 className="co-h">Checkout</h1>

        {!ready ? <p className="mut co-load">Loading your bag…</p> : !lines.length ? (
          <div className="co-empty"><p>Your bag is empty. Begin with an heirloom.</p><a className="btn gold" href="/#shop">Explore the collection</a></div>
        ) : (
          <form id="co" className="co-grid" onSubmit={placeOrder} noValidate>
            <datalist id="co-countries">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
            <datalist id="co-states">{STATES.map((c) => <option key={c} value={c} />)}</datalist>

            <div className="co-main">
              <section className="co-card">
                <div className="card-h"><span className="n">1</span><div><h2>Contact</h2><p className="mut">Order updates go here.</p></div></div>
                <div className="contact"><div><b>{me?.name}</b><br /><span className="mut">{me?.email}</span></div><a className="lnk" href="/account">Not you?</a></div>
              </section>

              <section className="co-card">
                <div className="card-h"><span className="n">2</span><div><h2>Delivery address</h2><p className="mut">Insured shipping, free across India.</p></div></div>
                {book.length > 0 && (
                  <div className="addrs" role="radiogroup" aria-label="Saved addresses">
                    {book.map((a) => (
                      <label key={a.id} className={'choice' + (addrSel === String(a.id) ? ' sel' : '')}>
                        <input type="radio" name="addr" value={String(a.id)} checked={addrSel === String(a.id)} onChange={() => setAddrSel(String(a.id))} />
                        <span className="c-body"><b>{a.label || a.name}{a.isDefault && <em className="tag">Default</em>}</b>{a.label && <span>{a.name}</span>}<span className="mut">{oneLine(a)}</span><span className="mut">{a.phone}</span></span>
                      </label>
                    ))}
                    <label className={'choice co-new' + (addrSel === 'new' ? ' sel' : '')}>
                      <input type="radio" name="addr" value="new" checked={addrSel === 'new'} onChange={() => setAddrSel('new')} />
                      <span className="c-body"><b>+ Deliver to a new address</b></span>
                    </label>
                  </div>
                )}
                {addrSel === 'new' && (
                  <>
                    <AddressFields p="s_" a={{ name: me?.name, phone: me?.phone, country: 'India' }} />
                    <label className="chk"><input type="checkbox" name="save" defaultChecked /> Save this address for next time</label>
                  </>
                )}
                <label className="chk"><input type="checkbox" checked={sameBill} onChange={(e) => setSameBill(e.target.checked)} /> Billing address is the same as delivery</label>
                {!sameBill && (<div className="bill"><h3 className="sub">Billing address</h3><AddressFields p="b_" a={{ country: 'India' }} /></div>)}
              </section>

              <section className="co-card">
                <div className="card-h"><span className="n">3</span><div><h2>Payment</h2><p className="mut">Choose how you would like to pay.</p></div></div>
                <div className="pays" role="radiogroup" aria-label="Payment method">
                  {methods.map((m) => {
                    const t = PAY[m] || { title: m, text: '', badge: '' };
                    return (
                      <label key={m} className={'choice pay' + (pay === m ? ' sel' : '')}>
                        <input type="radio" name="pay" value={m} checked={pay === m} onChange={() => setPay(m)} />
                        <span className="c-body"><b>{t.title}</b><span className="mut">{t.text}</span>{t.badge && <em className="tag">{t.badge}</em>}</span>
                      </label>
                    );
                  })}
                </div>
                {cc.code !== 'INR' && <p className="hint">Prices are shown in {cc.code}. Your order is charged in Indian rupees.</p>}
              </section>
            </div>

            <aside className="co-side">
              <section className="co-card sum">
                <div className="sum-h"><h2>Order summary</h2><span className="mut">{count} piece{count === 1 ? '' : 's'}</span></div>
                <ul className="items">
                  {lines.map((b, i) => {
                    const x = products[b.id];
                    return (
                      <li key={b.id + b.s}>
                        <div className="thumb"><img src={opt(x.image, 256)} alt="" /><i>{b.q}</i></div>
                        <div className="it"><b>{x.name}</b><span className="mut">{x.kind === 'pair' ? 'Couple set' : 'Size ' + b.s}{x.town ? ' · ' + x.town : ''}</span>
                          <div className="qty"><button type="button" aria-label={'Fewer ' + x.name} onClick={() => setQty(i, b.q - 1)}>−</button><span>{b.q}</span><button type="button" aria-label={'More ' + x.name} onClick={() => setQty(i, b.q + 1)}>+</button><button type="button" className="lnk rm" onClick={() => setQty(i, 0)}>Remove</button></div>
                        </div>
                        <span className="pr">{fmt(x.price * b.q)}</span>
                      </li>
                    );
                  })}
                </ul>
                <dl className="tot">
                  <div><dt>Subtotal</dt><dd>{fmt(subtotal)}</dd></div>
                  <div><dt>Shipping</dt><dd className="free">Free</dd></div>
                  <div className="grand"><dt>Total</dt><dd>{fmt(subtotal)}</dd></div>
                </dl>
                <p className="mut small">Taxes included. Exchange within 7 days.</p>
                <button className="btn gold place" type="submit" disabled={busy}>{busy ? 'Please wait…' : pay === 'razorpay' ? `Pay ${fmt(subtotal)}` : 'Place order'}</button>
                <p className="err" role="status">{msg}</p>
                <ul className="trust"><li>Secure payment</li><li>Insured shipping</li><li>Handwoven, signed</li></ul>
              </section>
            </aside>

            <div className="mbar">
              <div><span className="mut">Total</span><b>{fmt(subtotal)}</b></div>
              <button className="btn gold" type="submit" disabled={busy}>{busy ? 'Please wait…' : pay === 'razorpay' ? 'Pay now' : 'Place order'}</button>
            </div>
          </form>
        )}
      </main>
    </>
  );
}
