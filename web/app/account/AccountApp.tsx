'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { animate, stagger } from 'motion';
import Mandala from '@/components/Mandala';
import BagLink from '@/components/BagLink';
import SearchBox from '@/components/SearchBox';

// ---------- types and helpers ----------
type User = { id: number; name: string; email: string; phone?: string; role: 'customer' | 'admin' };
type Address = { id?: number; label?: string; name?: string; phone?: string; line1?: string; line2?: string; city?: string; state?: string; pin?: string; country?: string; isDefault?: boolean };
type Item = { id: string; name: string; image: string; size: string; qty: number; price: number };
type Ev = { status: string; note?: string; at: string };
type Order = {
  id: number; number: string; status: string; total: number; currency: string; fxRate: number; createdAt: string; city?: string;
  paymentMethod: string; paymentStatus: string; shipping: Address; billing: Address; courier?: string; trackingNumber?: string; trackingUrl?: string;
  items: Item[]; events: Ev[];
};

const STEPS: [string, string][] = [['placed', 'Placed'], ['confirmed', 'Confirmed'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered']];
const ST: Record<string, string> = { awaiting_payment: 'Awaiting payment', placed: 'Placed', confirmed: 'Confirmed', packed: 'Packed', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' };
const COUNTRIES = ['India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Canada', 'Australia', 'Singapore', 'Germany', 'France', 'Netherlands', 'New Zealand', 'Saudi Arabia', 'Qatar', 'Malaysia', 'Nepal', 'Sri Lanka'];
const money = (v: number, code = 'INR', rate = 1) => {
  try { return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en', { style: 'currency', currency: code, maximumFractionDigits: code === 'INR' ? 0 : 2 }).format(v * rate); }
  catch { return '₹' + v.toLocaleString('en-IN'); }
};
const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtShort = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const fmtTime = (d: string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const pieces = (o: Order) => o.items.reduce((a, x) => a + x.qty, 0);
const img = (p: string) => (!p ? '' : /^(https?:)?\//.test(p) ? p : '/' + p);
const thumb = (p: string, w = 256) => (img(p).startsWith('/img/') ? `/_next/image?url=${encodeURIComponent(img(p))}&w=${w}&q=75` : img(p));
const calm = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const reveal = (sel: string, start = 0) => {
  if (calm()) return;
  const els = document.querySelectorAll(sel);
  if (els.length) animate(els, { opacity: [0, 1], y: [24, 0] }, { delay: stagger(0.06, { startDelay: start }), duration: 0.7, ease: [0.2, 0.7, 0.2, 1] });
};

function useApi(onUnauthorized: () => void) {
  return useCallback(async <T,>(path: string, opt: { method?: string; body?: unknown } = {}): Promise<T> => {
    const token = localStorage.getItem('ambaraToken');
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    const r = await fetch('/api' + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { if (r.status === 401 && token) onUnauthorized(); throw new Error(j.error || 'Something went wrong. Please try again.'); }
    return j as T;
  }, [onUnauthorized]);
}
type Api = ReturnType<typeof useApi>;

function AddressText({ a }: { a?: Address | null }) {
  if (!a) return <span className="mut">Not given</span>;
  return <><b>{a.name}</b><br />{a.line1}{a.line2 ? ', ' + a.line2 : ''}<br />{a.city}{a.state ? ', ' + a.state : ''} {a.pin}<br />{a.country || 'India'}<br /><span className="mut">{a.phone}</span></>;
}

// ---------- the page ----------
export default function AccountApp({ contactEmail }: { contactEmail: string }) {
  const next = useSearchParams().get('next');
  const [me, setMe] = useState<User | null | undefined>(undefined); // undefined = still reading
  const [hash, setHash] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = (t: string) => { setToastMsg(t); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToastMsg(''), 2400); };

  const signOut = useCallback(() => {
    ['ambaraToken', 'ambaraUser', 'ambaraBag2'].forEach((k) => localStorage.removeItem(k));
    setMe(null);
  }, []);
  const api = useApi(signOut);

  useEffect(() => {
    const onHash = () => setHash(location.hash.slice(1));
    onHash(); addEventListener('hashchange', onHash);
    const token = localStorage.getItem('ambaraToken');
    let cached: User | null = null;
    try { cached = JSON.parse(localStorage.getItem('ambaraUser') || 'null'); } catch {}
    if (!token || !cached) setMe(null);
    else {
      setMe(cached);
      api<User>('/me').then((u) => { localStorage.setItem('ambaraUser', JSON.stringify(u)); setMe(u); }).catch(() => {});
    }
    return () => removeEventListener('hashchange', onHash);
  }, [api]);

  const signedIn = (token: string, u: User) => { localStorage.setItem('ambaraToken', token); localStorage.setItem('ambaraUser', JSON.stringify(u)); setMe(u); };

  return (
    <>
      <header className="top"><div className="in">
        <a className="back" href="/">← <span>Back to the shop</span></a>
        <a className="wm" href="/" aria-label="Ambara home"><b>AMBARA</b><small>अम्बर</small></a>
        <div className="right"><SearchBox /><BagLink /></div>
      </div></header>
      <main id="main">
        {me === undefined ? null : me === null
          ? <AuthView api={api} next={next} onSignedIn={signedIn} />
          : <Signed me={me} setMe={setMe} api={api} hash={hash} toast={toast} onSignOut={() => { signOut(); history.replaceState(history.state, '', '/account'); }} contactEmail={contactEmail} />}
      </main>
      <div id="toast" role="status" className={toastMsg ? 'on' : ''}>{toastMsg}</div>
    </>
  );
}

// ---------- signed out ----------
function AuthView({ api, next, onSignedIn }: { api: Api; next: string | null; onSignedIn: (t: string, u: User) => void }) {
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const firstInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!calm()) {
      animate('.auth .box > *', { opacity: [0, 1], y: [20, 0] }, { delay: stagger(0.06), duration: 0.7, ease: [0.2, 0.7, 0.2, 1] });
      animate('.auth .art img', { scale: [1.12, 1] }, { duration: 1.8, ease: [0.2, 0.7, 0.2, 1] });
    }
  }, []);
  useEffect(() => { firstInput.current?.focus(); setErr(''); }, [tab]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api<{ token: string; user: User }>(tab === 'signup' ? '/auth/signup' : '/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) });
      localStorage.setItem('ambaraToken', r.token);
      // carry a guest bag over to the account
      const local: { id: string; s: string; q: number }[] = JSON.parse(localStorage.getItem('ambaraBag2') || '[]');
      if (local.length) {
        const srv = await api<{ id: string; size: string; qty: number }[]>('/cart');
        const m = srv.map((x) => ({ id: x.id, size: x.size, qty: x.qty }));
        local.forEach((l) => { const ex = m.find((x) => x.id === l.id && x.size === l.s); if (ex) ex.qty = Math.max(ex.qty, l.q); else m.push({ id: l.id, size: l.s, qty: l.q }); });
        await api('/cart', { method: 'PUT', body: { items: m } });
      }
      if (next === 'checkout') { localStorage.setItem('ambaraUser', JSON.stringify(r.user)); location.href = '/checkout'; return; }
      onSignedIn(r.token, r.user);
    } catch (e2) { setErr((e2 as Error).message); setBusy(false); }
  }

  return (
    <section className="auth">
      <div className="art">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/_next/image?url=%2Fimg%2Fai%2Fhero1.jpg&w=1200&q=75" alt="A bride in a crimson zardozi lehenga and a groom in an ivory sherwani walking through a palace hall" />
        <i className="fr" />
        <div className="q"><p>Every heirloom has a story. Yours begins here.</p><small>THE AMBARA ATELIER</small></div>
      </div>
      <div className="pane"><div className="box">
        <span className="eyebrow" style={{ font: '15px var(--fv)', letterSpacing: 0, textTransform: 'none' }}>स्वागत है</span>
        <h1>{tab === 'login' ? 'Welcome back' : 'Join Ambara'}</h1>
        <p className="mut" style={{ margin: 0 }}>{next === 'checkout' ? 'Sign in or create an account to place your order. Your bag is kept.' : 'Track your orders, save your addresses and check out faster.'}</p>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'login'} onClick={() => setTab('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={tab === 'signup'} onClick={() => setTab('signup')}>Create account</button>
        </div>
        <form className="form" noValidate onSubmit={submit} key={tab}>
          {tab === 'signup' && <label>Your name<input ref={firstInput} name="name" autoComplete="name" required /></label>}
          <label>Email<input ref={tab === 'login' ? firstInput : undefined} name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} minLength={8} required /></label>
          <button className="btn" type="submit" disabled={busy}>{tab === 'signup' ? 'Create account' : 'Sign in'}</button>
          <p className="err" role="status">{err}</p>
          {tab === 'login'
            ? <a href="/reset" className="mut" style={{ fontSize: 14 }}>Forgot your password?</a>
            : <p className="mut" style={{ fontSize: 13, margin: 0 }}>At least 8 characters for your password.</p>}
        </form>
      </div></div>
    </section>
  );
}

// ---------- signed in: hero, side nav, panes ----------
function Signed({ me, setMe, api, hash, toast, onSignOut, contactEmail }: {
  me: User; setMe: (u: User) => void; api: Api; hash: string; toast: (t: string) => void; onSignOut: () => void; contactEmail: string;
}) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [err, setErr] = useState('');
  const [view, id] = (hash || 'orders').split('/');
  const loadOrders = useCallback(() => api<Order[]>('/orders').then(setOrders).catch((e) => setErr(e.message)), [api]);
  useEffect(() => { loadOrders(); }, [loadOrders]);
  useEffect(() => {
    if (calm()) return;
    animate('.hero h1, .hero .deva, .hero p, .hero .stats div', { opacity: [0, 1], y: [30, 0] }, { delay: stagger(0.07), duration: 0.9, ease: [0.2, 0.7, 0.2, 1] });
    animate('.hero .mandala', { rotate: [0, 40] }, { duration: 30, ease: 'linear' });
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const w = document.querySelector<HTMLElement>('.wrap');
    if (w && scrollY > 300) scrollTo({ top: w.offsetTop - 80, behavior: calm() ? 'auto' : 'smooth' });
  }, [hash]);

  const live = (orders ?? []).filter((o) => !['cancelled', 'awaiting_payment'].includes(o.status));
  const active = live.filter((o) => !['delivered', 'returned'].includes(o.status)).length;
  const nav = (v: string) => (view === v ? 'on' : undefined);

  return (
    <>
      <section className="hero"><Mandala /><div className="in">
        <div><span className="deva">नमस्ते</span><h1>{me.name.split(' ')[0]}</h1><p>{me.email}{me.role === 'admin' ? ' · Admin' : ''}</p></div>
        <div className="stats">
          <div><b>{live.length}</b>Orders</div>
          <div><b>{active}</b>On the way</div>
          <div><b>{live.reduce((a, o) => a + pieces(o), 0)}</b>Heirlooms</div>
        </div>
      </div></section>
      <div className="wrap"><div className="layout">
        <nav className="side" aria-label="Account">
          <a href="#orders" className={nav('orders')}>Orders</a>
          <a href="#addresses" className={nav('addresses')}>Addresses</a>
          <a href="#profile" className={nav('profile')}>Profile</a>
          {me.role === 'admin' && <a href="/admin" className="admin">Admin panel ↗</a>}
          <button type="button" onClick={onSignOut}>Sign out</button>
        </nav>
        <section id="pane" tabIndex={-1}>
          {err && <p className="err">{err}</p>}
          {view === 'orders' && id ? <OrderDetail key={id} id={Number(id)} api={api} toast={toast} onChanged={loadOrders} contactEmail={contactEmail} />
            : view === 'addresses' ? <Addresses me={me} api={api} toast={toast} />
            : view === 'profile' ? <Profile me={me} setMe={setMe} api={api} toast={toast} />
            : <OrderList orders={orders} />}
        </section>
      </div></div>
    </>
  );
}

function OrderList({ orders }: { orders: Order[] | null }) {
  useEffect(() => { if (orders) reveal('.sec-h > *, .ocard, .empty'); }, [orders]);
  if (!orders) return <p className="mut">Loading…</p>;
  if (!orders.length) return <div className="empty"><h3>No orders yet</h3><p className="mut">Your first heirloom is waiting.</p><a className="btn gold" href="/#shop">Explore the collection</a></div>;
  return (
    <>
      <div className="sec-h"><div><p className="eyebrow">Your orders</p><h2>Every piece, every step</h2><p>Tap an order to see where it is.</p></div></div>
      <div className="olist">
        {orders.map((o) => {
          const i = STEPS.findIndex(([s]) => s === o.status);
          const pct = i < 0 ? 0 : ((i + 1) / STEPS.length) * 100;
          const n = pieces(o);
          return (
            <a className="ocard" href={`#orders/${o.id}`} key={o.id}>
              <div>
                <div className="num">{o.number}</div>
                <div className="meta"><span>{fmtDate(o.createdAt)}</span><span>{n} piece{n > 1 ? 's' : ''}</span>{o.city && <span>to {o.city}</span>}</div>
                <div className="imgs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {o.items.slice(0, 4).map((x, k) => <img key={k} src={thumb(x.image, 128)} alt={x.name} />)}
                  {o.items.length > 4 && <span>+{o.items.length - 4}</span>}
                </div>
              </div>
              <div className="right"><span className={`status ${o.status}`}>{ST[o.status] || o.status}</span><span className="amt">{money(o.total, o.currency, o.fxRate)}</span><span className="mut" style={{ fontSize: 14 }}>View details →</span></div>
              {!['cancelled', 'returned', 'awaiting_payment'].includes(o.status) && <div className="mini"><b style={{ width: pct + '%' }} /></div>}
            </a>
          );
        })}
      </div>
    </>
  );
}

function OrderDetail({ id, api, toast, onChanged, contactEmail }: { id: number; api: Api; toast: (t: string) => void; onChanged: () => void; contactEmail: string }) {
  const [o, setO] = useState<Order | null>(null);
  const [err, setErr] = useState('');
  const [cancelErr, setCancelErr] = useState('');
  const fill = useRef<HTMLElement>(null);
  const load = useCallback(() => api<Order>('/orders/' + id).then(setO).catch((e) => setErr(e.message)), [api, id]);
  useEffect(() => { load(); }, [load]);
  const reached = o ? STEPS.findIndex(([s]) => s === o.status) : -1;
  useEffect(() => {
    if (!o) return;
    const target = reached <= 0 ? 0 : reached / (STEPS.length - 1);
    if (fill.current) {
      if (calm()) fill.current.style.transform = `scaleX(${target})`;
      else {
        animate(fill.current, { scaleX: [0, target] }, { duration: 1.4, delay: 0.3, ease: [0.2, 0.7, 0.2, 1] });
        animate('.step', { opacity: [0, 1], y: [12, 0] }, { delay: stagger(0.08, { startDelay: 0.2 }), duration: 0.6 });
      }
    }
    reveal('.ohead > *, .track, .card', 0.1);
  }, [o, reached]);

  if (err) return <p className="err">{err}</p>;
  if (!o) return <p className="mut">Loading…</p>;
  const at = (s: string) => o.events.filter((e) => e.status === s).pop();
  const ended = ['cancelled', 'returned'].includes(o.status);
  const n = pieces(o);
  const sub = o.items.reduce((a, x) => a + x.qty * x.price, 0);
  const m = (v: number) => money(v, o.currency, o.fxRate);
  const abroad = o.shipping?.country && o.shipping.country.toLowerCase() !== 'india';
  const eta = !ended && reached >= 0 && reached < 5 ? new Date(new Date(o.createdAt).getTime() + (abroad ? 15 : 9) * 864e5) : null;
  const endNote = o.events.filter((e) => e.status === o.status).pop()?.note;

  async function cancel() {
    if (!o || !confirm(`Cancel order ${o.number}?`)) return;
    try { await api(`/orders/${o.id}/cancel`, { method: 'POST' }); toast('Order cancelled'); load(); onChanged(); }
    catch (e) { setCancelErr((e as Error).message); }
  }

  return (
    <>
      <a className="lnk" href="#orders">← All orders</a>
      <div className="ohead" style={{ marginTop: 16 }}>
        <div><p className="eyebrow">Order</p><h2>{o.number}</h2>
          <div className="meta"><span>Placed {fmtDate(o.createdAt)}</span><span>{n} piece{n > 1 ? 's' : ''}</span><span>{o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Paid online'}</span></div></div>
        <div className="oside"><span className={`status ${o.status}`}>{ST[o.status] || o.status}</span>{eta && <span className="mut" style={{ fontSize: 14 }}>Expected by {fmtDate(eta)}</span>}</div>
      </div>
      {ended ? <div className="banner bad">This order was {o.status}. {endNote}</div>
        : o.status === 'awaiting_payment' ? <div className="banner">We are waiting for your online payment to go through.</div>
        : (
          <div className="stepper" role="list" aria-label="Delivery progress">
            <i className="rail" /><i className="fill" ref={fill} />
            {STEPS.map(([s, l], i) => { const e = at(s); return <div key={s} className={`step ${i <= reached ? 'on' : ''} ${i === reached ? 'now' : ''}`} role="listitem"><i /><b>{l}</b><small>{e ? fmtShort(e.at) : ''}</small></div>; })}
          </div>
        )}
      {o.trackingNumber && (
        <div className="track" style={{ marginTop: 28 }}>
          <span className="truck" aria-hidden="true">➝</span>
          <div><div className="lbl">{o.courier || 'Courier'} tracking number</div><div className="tn">{o.trackingNumber}</div></div>
          {o.trackingUrl && <a className="btn gold" href={o.trackingUrl} target="_blank" rel="noopener noreferrer">Track with {o.courier || 'courier'} ↗</a>}
        </div>
      )}
      <div className="grid">
        <div>
          <div className="card"><h3>Your pieces</h3>
            {o.items.map((x, k) => (
              <div className="piece" key={k}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(x.image, 256)} alt={x.name} />
                <div><h4><a href={`/product/${x.id}`} style={{ textDecoration: 'none' }}>{x.name}</a></h4><small>Size {x.size} · Qty {x.qty}</small></div>
                <b style={{ fontWeight: 500 }}>{m(x.price * x.qty)}</b>
              </div>
            ))}
          </div>
          <div className="card"><h3>Updates</h3>
            <ul className="tl">{o.events.slice().reverse().map((e, k) => <li key={k}><b>{ST[e.status] || e.status}</b><small>{fmtTime(e.at)}</small>{e.note && <p>{e.note}</p>}</li>)}</ul>
          </div>
        </div>
        <div>
          <div className="card"><h3>Summary</h3><div className="sum">
            <div><span className="mut">Subtotal</span><span>{m(sub)}</span></div>
            <div><span className="mut">Insured shipping</span><span>Free</span></div>
            <div className="tot"><span>Total</span><span>{m(o.total)}</span></div>
            <div><span className="mut">Payment</span><span>{o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Razorpay'}</span></div>
            <div><span className="mut">Payment status</span><span style={{ textTransform: 'capitalize' }}>{o.paymentStatus}</span></div>
            {o.currency !== 'INR' && <div><span className="mut">Charged in rupees</span><span>₹{o.total.toLocaleString('en-IN')}</span></div>}
          </div></div>
          <div className="card"><h3>Delivery address</h3><div className="addr"><AddressText a={o.shipping} /></div></div>
          <div className="card"><h3>Billing address</h3><div className="addr">{JSON.stringify(o.billing) === JSON.stringify(o.shipping) ? <span className="mut">Same as delivery address</span> : <AddressText a={o.billing} />}</div></div>
          <div className="card"><h3>Need help?</h3>
            <p className="mut" style={{ margin: '0 0 14px' }}>Write to us with your order number and we will reply within a day.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {['awaiting_payment', 'placed', 'confirmed'].includes(o.status) && <button className="btn danger" type="button" onClick={cancel}>Cancel order</button>}
              <a className="btn line" href={`mailto:${contactEmail}?subject=${encodeURIComponent('Order ' + o.number)}`}>Contact us</a>
            </div>
            <p className="err" style={{ marginTop: 10 }}>{cancelErr}</p>
          </div>
        </div>
      </div>
    </>
  );
}

function AddressFields({ a }: { a: Address }) {
  return (
    <>
      <datalist id="countries">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="two"><label>Label<input name="label" placeholder="Home, Office…" defaultValue={a.label || ''} /></label><label>Full name<input name="name" autoComplete="name" defaultValue={a.name || ''} required /></label></div>
      <label>Phone<input name="phone" type="tel" autoComplete="tel" placeholder="+91 98xxx xxxxx" defaultValue={a.phone || ''} required /></label>
      <label>Address<input name="line1" autoComplete="address-line1" placeholder="House, street" defaultValue={a.line1 || ''} required /></label>
      <label>Area, landmark (optional)<input name="line2" autoComplete="address-line2" defaultValue={a.line2 || ''} /></label>
      <div className="two"><label>City<input name="city" autoComplete="address-level2" defaultValue={a.city || ''} required /></label><label>State<input name="state" autoComplete="address-level1" defaultValue={a.state || ''} /></label></div>
      <div className="two"><label>PIN / postal code<input name="pin" autoComplete="postal-code" maxLength={10} defaultValue={a.pin || ''} required /></label><label>Country<input name="country" list="countries" autoComplete="country-name" defaultValue={a.country || 'India'} required /></label></div>
      <label className="chk"><input type="checkbox" name="isDefault" defaultChecked={!!a.isDefault} /> Use as my default address</label>
    </>
  );
}

function Addresses({ me, api, toast }: { me: User; api: Api; toast: (t: string) => void }) {
  const [list, setList] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<Address | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => api<Address[]>('/addresses').then(setList).catch((e) => setErr(e.message)), [api]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (list) reveal('.sec-h > *, .acard, .form'); }, [list, editing]);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (editing) form.current?.querySelector('input')?.focus(); }, [editing]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, unknown>;
    f.isDefault = !!f.isDefault;
    try {
      await api('/addresses' + (editing?.id ? '/' + editing.id : ''), { method: editing?.id ? 'PATCH' : 'POST', body: f });
      toast('Address saved'); setEditing(null); setErr(''); load();
    } catch (e2) { setErr((e2 as Error).message); }
  }
  async function makeDefault(a: Address) { await api('/addresses/' + a.id, { method: 'PATCH', body: { ...a, isDefault: true } }); toast('Default address updated'); load(); }
  async function remove(a: Address) { if (!confirm('Delete this address?')) return; await api('/addresses/' + a.id, { method: 'DELETE' }); toast('Address deleted'); load(); }

  return (
    <>
      <div className="sec-h"><div><p className="eyebrow">Addresses</p><h2>Where we deliver</h2><p>Saved addresses show up at checkout.</p></div></div>
      {!list ? <p className="mut">Loading…</p> : editing ? (
        <form className="form card" noValidate onSubmit={save} ref={form}>
          <h3>{editing.id ? 'Edit address' : 'New address'}</h3>
          <AddressFields a={editing.id ? editing : { name: me.name, phone: me.phone, country: 'India' }} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><button className="btn" type="submit">Save address</button><button className="btn line" type="button" onClick={() => { setEditing(null); setErr(''); }}>Cancel</button></div>
          <p className="err">{err}</p>
        </form>
      ) : (
        <div className="acards">
          {list.map((a) => (
            <div className={`acard ${a.isDefault ? 'def' : ''}`} key={a.id}>
              {a.isDefault && <span className="tag">Default</span>}
              <b style={{ font: '400 22px var(--fd)' }}>{a.label || 'Address'}</b>
              <div className="addr"><AddressText a={a} /></div>
              <div className="acts">
                <button className="lnk" type="button" onClick={() => setEditing(a)}>Edit</button>
                {!a.isDefault && <button className="lnk" type="button" onClick={() => makeDefault(a)}>Make default</button>}
                <button className="lnk" type="button" onClick={() => remove(a)}>Delete</button>
              </div>
            </div>
          ))}
          <button className="acard add" type="button" onClick={() => setEditing({})}><b>+</b>Add a new address</button>
        </div>
      )}
    </>
  );
}

function Profile({ me, setMe, api, toast }: { me: User; setMe: (u: User) => void; api: Api; toast: (t: string) => void }) {
  const [pErr, setPErr] = useState('');
  const [wErr, setWErr] = useState('');
  useEffect(() => { reveal('.sec-h > *, .card'); }, []);
  async function saveDetails(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try { const u = await api<User>('/me', { method: 'PATCH', body: Object.fromEntries(new FormData(e.currentTarget)) }); localStorage.setItem('ambaraUser', JSON.stringify(u)); setMe(u); setPErr(''); toast('Details saved'); }
    catch (e2) { setPErr((e2 as Error).message); }
  }
  async function savePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = e.currentTarget;
    try { await api('/me/password', { method: 'POST', body: Object.fromEntries(new FormData(f)) }); f.reset(); setWErr(''); toast('Password updated'); }
    catch (e2) { setWErr((e2 as Error).message); }
  }
  return (
    <>
      <div className="sec-h"><div><p className="eyebrow">Profile</p><h2>Your details</h2><p>Update your name, phone and password.</p></div></div>
      <div className="panel2">
        <form className="card form" noValidate onSubmit={saveDetails}><h3>Personal details</h3>
          <label>Name<input name="name" autoComplete="name" defaultValue={me.name} required /></label>
          <label>Phone<input name="phone" type="tel" autoComplete="tel" defaultValue={me.phone || ''} /></label>
          <label>Email<input value={me.email} disabled readOnly /></label>
          <button className="btn" type="submit">Save details</button><p className="err" role="status">{pErr}</p>
        </form>
        <form className="card form" noValidate onSubmit={savePassword}><h3>Password</h3>
          <label>Current password<input name="current" type="password" autoComplete="current-password" /></label>
          <label>New password<input name="next" type="password" autoComplete="new-password" minLength={8} /></label>
          <button className="btn line" type="submit">Update password</button><p className="err" role="status">{wErr}</p>
          <a href="/reset" className="mut" style={{ fontSize: 14 }}>Forgot your current password?</a>
        </form>
      </div>
    </>
  );
}
