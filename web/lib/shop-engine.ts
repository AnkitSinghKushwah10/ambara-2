// @ts-nocheck
// The shop's interactive layer: bag, checkout, filters, currency, product sheet
// and the Motion / Lenis / WebGL animations. It works on the HTML that the server
// already rendered (app/page.tsx), so search engines see the full catalogue.
import * as Motion from 'motion';
import Lenis from 'lenis';
import { cardHtml, match, esc } from './markup';
import { opt } from './img';
import type { ShopData } from '@/components/ShopEngine';

let started = false;

export function startShop(data: ShopData) {
  if (started) return () => {};
  started = true;

  const HERO_C = [0.6, 0.73, 0.84];
  const PV = { Chanderi: 's1', Maheshwar: 's2', Banaras: 's5', Kanchipuram: 'n12', Paithan: 's3', Lucknow: 'gulnaar' };
  const M = Motion;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = !calm;
  const $ = (s) => document.querySelector(s);
  const INR = { code: 'INR', symbol: '₹', rate: 1, locale: 'en-IN' };
  let cc = INR;
  const money = (v, code = 'INR', rate = 1) => {
    try { return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en', { style: 'currency', currency: code, maximumFractionDigits: code === 'INR' ? 0 : 2 }).format(v * rate); }
    catch (e) { return code + ' ' + (v * rate).toFixed(2); }
  };
  const inr = (v) => money(v, cc.code, cc.rate);
  function refreshPrices() { document.querySelectorAll('[data-inr]').forEach((e) => (e.textContent = inr(+e.dataset.inr))); renderBag(); }

  // ---- API: accounts, bag and orders live in the backend ----
  let token = localStorage.getItem('ambaraToken') || null, me = null;
  try { me = JSON.parse(localStorage.getItem('ambaraUser') || 'null'); } catch (e) {}
  async function api(path, opt2 = {}) {
    const h = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    const r = await fetch('/api' + path, { method: opt2.method || 'GET', headers: h, body: opt2.body ? JSON.stringify(opt2.body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { if (r.status === 401 && token) signOut(); throw new Error(j.error || 'Something went wrong. Please try again.'); }
    return j;
  }

  const apiDown = data.apiDown;
  const P = data.P.map((x) => ({ ...x, ...(data.singles[x.id] || { sz: ['M'], d: '', w: 1 }) }));
  const JODI = data.JODI;
  const SITE = { currencies: data.currencies, payments: data.payments };
  let bag = [];
  try { bag = JSON.parse(localStorage.getItem('ambaraBag2') || '[]'); } catch (e) { bag = []; }
  let filter = 'All';
  const FILTERS = [...document.querySelectorAll('#chips button')].map((b) => b.dataset.c);

  // currency switcher: prices are stored in INR and converted with the rates set in the admin
  {
    const L = SITE.currencies.list || [];
    const saved = localStorage.getItem('ambaraCur');
    cc = L.find((c) => c.code === saved) || L.find((c) => c.code === SITE.currencies.default) || INR;
    if (L.length > 1) {
      $('#curSel').innerHTML = L.map((c) => `<option value="${esc(c.code)}" ${c.code === cc.code ? 'selected' : ''}>${esc(c.code)}</option>`).join('');
      $('#curSel').hidden = false;
      $('#curSel').onchange = (e) => { cc = L.find((c) => c.code === e.target.value) || INR; localStorage.setItem('ambaraCur', cc.code); refreshPrices(); if (checkoutMode) buildCheckout(); };
    }
  }

  function chips() {
    $('#chips').innerHTML = FILTERS.concat(filter === 'Women' || filter.startsWith('town:') ? [filter] : [])
      .map((c) => `<button type="button" aria-pressed="${c === filter}" data-c="${esc(c)}">${esc(c.replace('town:', ''))}</button>`).join('');
  }
  function renderGrid(first) {
    if (apiDown) return;
    if (!first) chips();
    const list = P.filter((x) => match(x, filter));
    if (!first || cc.code !== 'INR') $('#grid').innerHTML = list.map((x) => cardHtml(x, inr)).join('');
    if (live) {
      document.querySelectorAll('.card').forEach((c, i) => {
        tilt(c);
        M.inView(c, () => {
          const d = (i % 4) * 0.09;
          M.animate(c, { opacity: [0, 1], y: [50, 0] }, { delay: d, type: 'spring', bounce: 0.2, duration: 0.9 });
          M.animate(c.querySelector('.img'), { clipPath: ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'] }, { delay: d, duration: 1.1, ease: [0.7, 0, 0.2, 1] });
          M.animate(c.querySelector('img'), { scale: [1.35, 1] }, { delay: d, duration: 1.6, ease: [0.2, 0.7, 0.2, 1] });
        }, { amount: 0.15 });
      });
    }
  }
  function tilt(card) {
    const t = card.querySelector('.tilt');
    const im = card.querySelector('img'), bx = card.querySelector('.img');
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      M.animate(t, { rotateY: x * 12, rotateX: -y * 12 }, { type: 'spring', stiffness: 300, damping: 20 });
      M.animate(im, { x: x * -18, y: y * -18, scale: 1.1 }, { type: 'spring', stiffness: 200, damping: 22 });
      bx.style.setProperty('--gx', (x + 0.5) * 100 + '%'); bx.style.setProperty('--gy', (y + 0.5) * 100 + '%');
    });
    card.addEventListener('pointerleave', () => {
      M.animate(t, { rotateY: 0, rotateX: 0 }, { type: 'spring', stiffness: 200, damping: 15 });
      M.animate(im, { x: 0, y: 0, scale: 1 }, { type: 'spring', stiffness: 150, damping: 20 });
    });
  }
  let len = null;
  const toShop = () => { const el = $('#shop'); if (len) len.scrollTo(el, { offset: -70 }); else el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
  function setFilter(f) { filter = f; renderGrid(); }
  $('#chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setFilter(b.dataset.c); });
  // Nav and hero links point at real collection pages (for search engines);
  // on the home page they filter in place instead.
  document.querySelectorAll('[data-f]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); setFilter(a.dataset.f); toShop(); }));

  // lookbook arrows (when the pinned scroll is off)
  const step = (d) => { const r = $('#reel'); r.scrollBy({ left: d * (r.firstElementChild.offsetWidth + 24), behavior: calm ? 'auto' : 'smooth' }); };
  const LOOKS_N = $('#reel').children.length;
  const pad = (n) => String(n).padStart(2, '0');
  $('#reel').addEventListener('scroll', () => { const r = $('#reel'); const i = Math.round(r.scrollLeft / (r.firstElementChild.offsetWidth + 24)); $('#lcount').innerHTML = `${pad(i + 1)}<small> / ${pad(LOOKS_N)}</small>`; }, { passive: true });
  $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
  $('#reel').addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } });

  $('#atlasGrid').addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); setFilter('town:' + a.dataset.town); toShop(); } });

  // ---------- bag ----------
  let syncT = null, syncP = Promise.resolve();
  function save() { try { localStorage.setItem('ambaraBag2', JSON.stringify(bag)); } catch (e) {} if (token && !apiDown) { clearTimeout(syncT); syncT = setTimeout(pushBag, 400); } }
  function pushBag() { clearTimeout(syncT); syncP = api('/cart', { method: 'PUT', body: { items: bag.map((b) => ({ id: b.id, size: b.s, qty: b.q })) } }).catch((e) => console.warn(e)); return syncP; }
  async function pullBag() {
    const local = bag; const srv = await api('/cart'); const m = srv.map((r) => ({ id: r.id, s: r.size, q: r.qty }));
    local.forEach((l) => { const ex = m.find((x) => x.id === l.id && x.s === l.s); ex ? (ex.q = Math.max(ex.q, l.q)) : m.push({ ...l }); });
    bag = m; renderBag(); if (local.length) await pushBag();
  }
  const item = (id) => P.find((p) => p.id === id) || JODI.find((j) => j.id === id);
  function renderBag() {
    if (!apiDown) bag = bag.filter((b) => item(b.id));
    const vis = bag.filter((b) => item(b.id));
    $('#bagCount').textContent = bag.reduce((a, b) => a + b.q, 0);
    $('#bagList').innerHTML = vis.length ? vis.map((b, i) => { const x = item(b.id); return `<div class="li"><img src="${esc(opt(x.img, 256))}" alt=""><div><b style="font-weight:500">${esc(x.n)}</b><br><small>Size ${esc(b.s)} · ${inr(x.p)}</small></div><div class="qty"><button type="button" data-i="${i}" data-d="-1" aria-label="Fewer">−</button>${b.q}<button type="button" data-i="${i}" data-d="1" aria-label="More">+</button></div></div>`; }).join('') : '<p class="empty">Your bag is empty. Begin with an heirloom.</p>';
    $('#sub').textContent = inr(vis.reduce((a, b) => a + b.q * item(b.id).p, 0));
    if (!vis.length) coMode(false);
    save();
  }
  $('#bagList').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; const it = bag[+b.dataset.i]; it.q += +b.dataset.d; if (it.q < 1) bag.splice(+b.dataset.i, 1); renderBag(); });
  function add(id, size, fromImg) {
    const ex = bag.find((b) => b.id === id && b.s === size); ex ? ex.q++ : bag.push({ id, s: size, q: 1 }); renderBag();
    if (live && fromImg) {
      const r = fromImg.getBoundingClientRect(), t = $('#bagBtn').getBoundingClientRect();
      const f = document.createElement('img'); f.src = fromImg.currentSrc || fromImg.src; f.className = 'fly';
      Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); document.body.appendChild(f);
      M.animate(f, { x: t.left + t.width / 2 - r.left - r.width / 2, y: t.top + t.height / 2 - r.top - r.height / 2, scale: 0.08, opacity: [1, 0.6], rotate: -10 }, { duration: 0.8, ease: [0.6, 0, 0.3, 1] })
        .then(() => { f.remove(); M.animate('#bagCount', { scale: [1.8, 1] }, { type: 'spring', bounce: 0.6 }); });
    }
  }
  let drawerOn = false;
  function bagOpen(on) {
    len && (on ? len.stop() : len.start());
    drawerOn = on; $('#veil').classList.toggle('on', on);
    if (live) { M.animate('#drawer', { x: on ? ['105%', '0%'] : ['0%', '105%'] }, { type: 'spring', bounce: 0.12, duration: 0.6 }); M.animate('#veil', { opacity: on ? 1 : 0 }, { duration: 0.3 }); }
    else { $('#drawer').style.transform = on ? 'none' : 'translateX(105%)'; $('#veil').style.opacity = on ? 1 : 0; }
    if (on) $('#closeBag').focus();
  }
  $('#bagBtn').onclick = () => bagOpen(true); $('#closeBag').onclick = () => bagOpen(false);

  // ---------- checkout: delivery + billing address, payment method ----------
  let checkoutMode = false, addrBook = [];
  const COUNTRIES = ['India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Canada', 'Australia', 'Singapore', 'Germany', 'France', 'Netherlands', 'New Zealand', 'Saudi Arabia', 'Qatar', 'Malaysia', 'Nepal', 'Sri Lanka'];
  const ac = (p, f) => `${p === 's_' ? 'shipping' : 'billing'} ${f}`;
  const addrFields = (p, a = {}) => `<label>Full name<input name="${p}name" autocomplete="${ac(p, 'name')}" value="${esc(a.name || '')}" required></label>
    <label>Phone<input name="${p}phone" type="tel" autocomplete="tel" placeholder="+91 98xxx xxxxx" value="${esc(a.phone || '')}" required></label>
    <label>Address<input name="${p}line1" autocomplete="${ac(p, 'address-line1')}" placeholder="House, street" value="${esc(a.line1 || '')}" required></label>
    <label>Area, landmark (optional)<input name="${p}line2" autocomplete="${ac(p, 'address-line2')}" value="${esc(a.line2 || '')}"></label>
    <div class="two"><label>City<input name="${p}city" autocomplete="${ac(p, 'address-level2')}" value="${esc(a.city || '')}" required></label><label>State<input name="${p}state" autocomplete="${ac(p, 'address-level1')}" value="${esc(a.state || '')}"></label></div>
    <div class="two"><label>PIN / postal code<input name="${p}pin" autocomplete="${ac(p, 'postal-code')}" maxlength="10" value="${esc(a.pin || '')}" required></label><label>Country<input name="${p}country" list="countries" autocomplete="${ac(p, 'country-name')}" value="${esc(a.country || 'India')}" required></label></div>`;
  const pickAddr = (f, p) => ({ name: f.get(p + 'name'), phone: f.get(p + 'phone'), line1: f.get(p + 'line1'), line2: f.get(p + 'line2'), city: f.get(p + 'city'), state: f.get(p + 'state'), pin: f.get(p + 'pin'), country: f.get(p + 'country') });
  async function buildCheckout() {
    try { addrBook = await api('/addresses'); } catch (e) { addrBook = []; }
    const def = addrBook.find((a) => a.isDefault) || addrBook[0] || { name: me?.name, phone: me?.phone };
    const methods = SITE.payments?.methods || ['cod'];
    $('#coForm').innerHTML = `<datalist id="countries">${COUNTRIES.map((c) => `<option value="${c}">`).join('')}</datalist>
      <h4 class="sub">Deliver to</h4>
      ${addrBook.length ? `<label>Saved addresses<select id="coSaved">${addrBook.map((a) => `<option value="${a.id}" ${a === def ? 'selected' : ''}>${esc((a.label ? a.label + ': ' : '') + a.line1 + ', ' + a.city)}</option>`).join('')}<option value="">Use a new address</option></select></label>` : ''}
      <div class="stackf" id="shipF">${addrFields('s_', def)}</div>
      <label class="chk"><input type="checkbox" name="save" ${addrBook.length ? '' : 'checked'}> Save this address to my account</label>
      <label class="chk"><input type="checkbox" id="sameBill" checked> Billing address is the same</label>
      <div id="billF" class="stackf" hidden><h4 class="sub">Billing address</h4>${addrFields('b_', { country: 'India' })}</div>
      <h4 class="sub">Payment</h4>
      <div class="pay">${methods.map((m, i) => `<label class="opt"><input type="radio" name="pay" value="${m}" ${i ? '' : 'checked'}><span><b>${m === 'cod' ? 'Cash on delivery' : 'Pay online'}</b><small>${m === 'cod' ? 'Pay in cash or UPI when your parcel arrives.' : 'UPI, cards, net banking and wallets, secured by Razorpay.'}</small></span></label>`).join('')}</div>
      ${cc.code !== 'INR' ? `<p class="hint" id="fxNote">Prices are shown in ${esc(cc.code)}. Your order is charged in Indian rupees.</p>` : ''}`;
    $('#billF').querySelectorAll('input').forEach((i) => (i.disabled = true));
    $('#sameBill').onchange = (e) => { $('#billF').hidden = e.target.checked; $('#billF').querySelectorAll('input').forEach((i) => (i.disabled = e.target.checked)); };
    const sv = $('#coSaved');
    if (sv) sv.onchange = () => { const a = addrBook.find((x) => String(x.id) === sv.value) || { name: me?.name, phone: me?.phone, country: 'India' }; $('#shipF').innerHTML = addrFields('s_', a); };
  }
  function coMode(on) {
    checkoutMode = on; $('#coForm').hidden = !on; $('#checkout').textContent = on ? 'Place order' : 'Checkout'; $('#checkout').type = on ? 'submit' : 'button';
    if (on) { $('#coMsg').textContent = ''; buildCheckout().then(() => setTimeout(() => $('#coForm').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)); }
  }
  $('#checkout').onclick = (e) => {
    if (checkoutMode) return; e.preventDefault();
    if (!bag.length) { $('#coMsg').textContent = 'Add a piece first.'; return; }
    if (apiDown) { $('#coMsg').textContent = 'The shop is offline, so orders cannot be placed right now.'; return; }
    if (!token) { save(); location.href = '/account?next=checkout'; return; }
    coMode(true);
  };
  function loadRazorpay() {
    return window.Razorpay ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the payment window. Check your connection and try again.')); document.head.appendChild(s); });
  }
  function orderDone(o) {
    bag = []; coMode(false); renderBag(); $('#coForm').innerHTML = '';
    $('#bagList').innerHTML = `<div class="done"><span class="deva" style="color:var(--gold);font-size:22px">धन्यवाद</span><h3>Order ${esc(o.number)} placed</h3><p>${o.items.length} piece${o.items.length > 1 ? 's' : ''}, ${esc(money(o.total, o.currency, o.fxRate))}. ${o.paymentMethod === 'cod' ? 'Pay on delivery.' : 'Payment received.'} We will write to ${esc(me.email)} when it leaves the atelier.</p><a class="btn line" href="/account#orders/${o.id}">Track this order</a></div>`;
    $('#coMsg').textContent = '';
    if (live) M.animate('.done > *', { opacity: [0, 1], y: [16, 0] }, { delay: M.stagger(0.08), duration: 0.6 });
  }
  $('#coForm').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = new FormData(e.target), btn = $('#checkout');
    btn.disabled = true; $('#coMsg').textContent = 'Placing your order…';
    try {
      await pushBag();
      const same = $('#sameBill').checked, pay = f.get('pay') || 'cod';
      const o = await api('/orders', { method: 'POST', body: { shipping: pickAddr(f, 's_'), billingSameAsShipping: same, billing: same ? null : pickAddr(f, 'b_'), paymentMethod: pay, currency: cc.code, saveAddress: !!f.get('save') } });
      if (pay !== 'razorpay' || !o.razorpay) { orderDone(o); return; }
      $('#coMsg').textContent = 'Opening secure payment…'; await loadRazorpay();
      await new Promise((resolve) => {
        const rz = new window.Razorpay({
          key: o.razorpay.keyId, order_id: o.razorpay.orderId, amount: o.razorpay.amount, currency: o.razorpay.currency, name: 'Ambara', description: 'Order ' + o.number,
          prefill: { name: me.name, email: me.email, contact: o.shipping.phone }, theme: { color: '#14122a' },
          handler: async (r) => { try { const v = await api(`/orders/${o.id}/verify-payment`, { method: 'POST', body: r }); orderDone(v); } catch (err) { $('#coMsg').textContent = err.message; } resolve(); },
          modal: { ondismiss: async () => { try { await api(`/orders/${o.id}/cancel`, { method: 'POST' }); } catch (_) {} $('#coMsg').textContent = 'Payment was not finished, so the order was cancelled. Your bag is still here.'; resolve(); } },
        });
        rz.open();
      });
    } catch (err) { $('#coMsg').textContent = err.message; } finally { btn.disabled = false; }
  });

  // ---------- account button ----------
  function setUser(t, u) {
    token = t; me = u;
    if (t) { localStorage.setItem('ambaraToken', t); localStorage.setItem('ambaraUser', JSON.stringify(u)); }
    else { localStorage.removeItem('ambaraToken'); localStorage.removeItem('ambaraUser'); }
    $('#acctBtn').textContent = me ? me.name.split(' ')[0] : 'Sign in';
    $('#acctBtn').setAttribute('aria-label', me ? 'Your account' : 'Sign in');
  }
  function signOut() { setUser(null, null); bag = []; coMode(false); renderBag(); }

  // ---------- quick view sheet ----------
  let cur = null, size = 'M', sheetOn = false;
  function sheet(id, fromImg) {
    cur = P.find((p) => p.id === id);
    const sz = cur.sz; size = sz[Math.min(2, sz.length - 1)];
    $('#sImg').src = opt(cur.img, 1080); $('#sImg').alt = cur.alt;
    $('#sName').textContent = cur.n; $('#sTown').textContent = cur.town; $('#sPrice').textContent = inr(cur.p); $('#sPrice').dataset.inr = cur.p; $('#sDesc').textContent = cur.d;
    $('#sMore').href = '/product/' + encodeURIComponent(cur.id);
    $('#sFacts').innerHTML = `<dt>Fabric</dt><dd>${esc(cur.fab)}</dd><dt>On the loom</dt><dd>${cur.w} week${cur.w > 1 ? 's' : ''}</dd><dt>Ships</dt><dd>Insured, in a signature box</dd>`;
    $('#sizes').innerHTML = sz.map((s) => `<button type="button" aria-pressed="${s === size}">${esc(s)}</button>`).join('');
    sheetOn = true; $('#sheet').classList.add('on'); $('#veil').classList.add('on');
    if (live) {
      M.animate('#sheet', { opacity: [0, 1], y: [24, 0] }, { duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }); M.animate('#veil', { opacity: 1 }, { duration: 0.3 });
      M.animate('#sheet .body > *', { opacity: [0, 1], x: [30, 0] }, { delay: M.stagger(0.05, { startDelay: 0.25 }), duration: 0.6, ease: [0.2, 0.7, 0.2, 1] });
      if (fromImg) {
        const a = fromImg.getBoundingClientRect(), t = $('#sImg').getBoundingClientRect();
        const f = document.createElement('img'); f.src = fromImg.currentSrc || fromImg.src; f.className = 'flip';
        Object.assign(f.style, { left: t.left + 'px', top: t.top + 'px', width: t.width + 'px', height: t.height + 'px' }); document.body.appendChild(f); $('#sImg').style.opacity = 0;
        M.animate(f, { x: [a.left - t.left + a.width / 2 - t.width / 2, 0], y: [a.top - t.top + a.height / 2 - t.height / 2, 0], scaleX: [a.width / t.width, 1], scaleY: [a.height / t.height, 1] }, { type: 'spring', bounce: 0.15, duration: 0.75 })
          .then(() => { $('#sImg').style.opacity = 1; f.remove(); });
      }
    } else $('#veil').style.opacity = 1;
    len && len.stop();
    $('#closeSheet').focus();
  }
  function sheetClose() {
    if (!sheetOn) return; sheetOn = false;
    len && !drawerOn && len.start(); $('#sheet').classList.remove('on');
    if (!drawerOn) { $('#veil').classList.remove('on'); live ? M.animate('#veil', { opacity: 0 }, { duration: 0.25 }) : ($('#veil').style.opacity = 0); }
  }
  $('#sizes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; size = b.textContent; document.querySelectorAll('#sizes button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
  $('#sAdd').onclick = () => { add(cur.id, size, $('#sImg')); sheetClose(); };
  $('#closeSheet').onclick = sheetClose;
  $('#veil').onclick = () => { sheetClose(); if (drawerOn) bagOpen(false); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (sheetOn) sheetClose(); else if (drawerOn) bagOpen(false); } });
  $('#grid').addEventListener('click', (e) => {
    const c = e.target.closest('.card'); if (!c) return; const x = P.find((p) => p.id === c.dataset.id); if (!x) return;
    if (e.target.closest('.add')) add(x.id, x.c === 'Sarees' ? 'Free size' : x.c === 'Kids' ? '4-5Y' : 'M', c.querySelector('img'));
    else if (e.target.closest('.open') && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); sheet(x.id, c.querySelector('img')); }
  });

  $('#joinForm').addEventListener('submit', async (e) => {
    e.preventDefault(); const v = $('#email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('#joinMsg').textContent = 'Please enter a valid email address.'; return; }
    try { await api('/subscribe', { method: 'POST', body: { email: v } }); $('#joinMsg').textContent = 'Welcome to the circle. You will hear from us at the next festive drop.'; $('#email').value = ''; }
    catch (err) { $('#joinMsg').textContent = err.message; }
  });

  $('#stack').addEventListener('click', (e) => { const b = e.target.closest('[data-j]'); if (!b) return; const j = JODI[+b.dataset.j]; add(j.id, 'Pair', b.closest('.jc').querySelector('img')); });
  setUser(token, me); renderGrid(true); renderBag();
  {
    const h = location.hash;
    if (h === '#bag' || h === '#checkout') {
      history.replaceState(history.state, '', location.pathname);
      setTimeout(async () => { if (token && !apiDown) { try { await pullBag(); } catch (e) {} } bagOpen(true); if (h === '#checkout' && token && bag.length) coMode(true); }, live ? 1900 : 50);
    }
  }
  if (token && !apiDown) api('/me').then((u) => { setUser(token, u); return pullBag(); }).catch(() => {});

  function startGL() {
    const ph = $('#heroPh'); const cv = document.createElement('canvas'); cv.id = 'gl';
    const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false }); if (!gl) return false;
    const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
    const fs = `precision highp float;varying vec2 v;uniform sampler2D t0,t1;uniform vec2 r0,r1,res,m;uniform float pr,tm,hv,c0,c1;
    vec2 cover(vec2 uv,vec2 ir,float fc){float sr=res.x/res.y,a=ir.x/ir.y;vec2 s=sr>a?vec2(1.,a/sr):vec2(sr/a,1.);vec2 o=vec2(clamp(fc-s.x*.5,0.,1.-s.x),.5-s.y*.5);return uv*s+o;}
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 uv=v;vec2 as=vec2(res.x/res.y,1.);
     float w=sin(uv.y*7.+tm*.9)*.0035+sin(uv.x*9.-tm*.7+uv.y*3.)*.0025;
     float d=distance(uv*as,m*as);float rp=sin(d*36.-tm*5.)*exp(-d*5.)*.011*hv;
     vec2 dir=normalize(uv-m+1e-4);vec2 du=uv+vec2(w,w*.6)+dir*rp;
     float nz=n(uv*4.+tm*.08)*.65+n(uv*13.)*.35;float e=pr*1.5-.25;
     float k=smoothstep(e-.1,e+.1,nz*.55+(1.-uv.x)*.45);float mv=1.-k;float bl=mv*(1.-mv);
     vec2 of=vec2(bl*.12,0.);float ca=bl*.012;
     vec4 a=texture2D(t0,cover(du-of,r0,c0));a.r=texture2D(t0,cover(du-of+vec2(ca,0.),r0,c0)).r;a.b=texture2D(t0,cover(du-of-vec2(ca,0.),r0,c0)).b;
     vec4 b=texture2D(t1,cover(du+of,r1,c1));b.r=texture2D(t1,cover(du+of+vec2(ca,0.),r1,c1)).r;b.b=texture2D(t1,cover(du+of-vec2(ca,0.),r1,c1)).b;
     vec4 c=mix(a,b,mv);float g=pow(1.-abs(mv*2.-1.),8.)*step(.002,mv)*step(mv,.998);
     c.rgb+=vec3(.85,.7,.4)*g*1.1;c.rgb+=exp(-d*3.5)*.05*hv;gl_FragColor=vec4(c.rgb,1.);}`;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    const a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); if (!a || !b) return false;
    const pg = gl.createProgram(); gl.attachShader(pg, a); gl.attachShader(pg, b); gl.linkProgram(pg); if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return false; gl.useProgram(pg);
    const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['t0', 't1', 'r0', 'r1', 'res', 'm', 'pr', 'tm', 'hv', 'c0', 'c1'].forEach((k) => (U[k] = gl.getUniformLocation(pg, k))); gl.uniform1i(U.t0, 0); gl.uniform1i(U.t1, 1);
    const imgs = [...ph.querySelectorAll('img')]; const tex = imgs.map(() => gl.createTexture()); const size2 = imgs.map(() => [1, 1]); let ready = 0;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    const load = (im, i) => { gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((q) => gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); size2[i] = [im.naturalWidth, im.naturalHeight]; ready++; if (ready === 1) cv.style.opacity = 1; };
    cv.style.opacity = 0; cv.style.transition = 'opacity .8s'; ph.appendChild(cv);
    imgs.forEach((im, i) => { im.loading = 'eager'; let done = false; const go = () => { if (done || !im.naturalWidth) return; done = true; load(im, i); }; im.addEventListener('load', go); if (im.complete) go(); im.decode().then(go, () => {}); });
    let cur2 = 0, nxt = 1 % imgs.length, pr = 0, hv = 0, hvT = 0, mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5, on = true, W = 0, H = 0;
    const dpr = Math.min(1.5, devicePixelRatio || 1); const fit = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height); }; fit(); addEventListener('resize', fit);
    $('#top').addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = 1 - (e.clientY - r.top) / r.height; hvT = 1; });
    $('#top').addEventListener('pointerleave', () => (hvT = 0));
    new IntersectionObserver((es) => { on = es[0].isIntersecting; if (on) requestAnimationFrame(frame); }).observe(cv);
    function frame(t) {
      if (!on) return; mx += (tx - mx) * 0.08; my += (ty - my) * 0.08; hv += (hvT - hv) * 0.05;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[nxt]);
      gl.uniform2f(U.r0, size2[cur2][0], size2[cur2][1]); gl.uniform2f(U.r1, size2[nxt][0], size2[nxt][1]); gl.uniform2f(U.res, W, H); gl.uniform2f(U.m, mx, my); gl.uniform1f(U.pr, pr); gl.uniform1f(U.tm, t / 1000); gl.uniform1f(U.hv, hv); gl.uniform1f(U.c0, HERO_C[cur2]); gl.uniform1f(U.c1, HERO_C[nxt]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    imgs.forEach((im) => (im.style.visibility = 'hidden'));
    const hb = () => M.animate('#hbar', { scaleX: [0, 1] }, { duration: 6.5, ease: 'linear' });
    if (imgs.length > 1) { hb(); setInterval(() => { M.animate(0, 1, { duration: 2.2, ease: [0.65, 0, 0.35, 1], onUpdate: (v) => (pr = v) }).then(() => { cur2 = nxt; nxt = (nxt + 1) % imgs.length; pr = 0; }); $('#hn').textContent = pad(nxt + 1); hb(); }, 6500); }
    return true;
  }

  if (!live) $('#pre')?.remove();
  if (live) {
    const intro = () => {
      M.animate('#mark span', { y: ['105%', '0%'], opacity: [0, 1], filter: ['blur(8px)', 'blur(0px)'] }, { delay: M.stagger(0.08, { startDelay: 0.2 }), duration: 1.1, ease: [0.2, 0.7, 0.2, 1] });
      M.animate('#heroPh img', { scale: [1.18, 1] }, { duration: 2.4, ease: [0.2, 0.7, 0.2, 1] });
      M.animate('.hero .frame', { opacity: [0, 1], scale: [1.04, 1] }, { duration: 1.6, delay: 0.3, ease: [0.2, 0.7, 0.2, 1] });
      M.animate('#tagline', { opacity: [0, 1], y: [20, 0] }, { delay: 0.8, duration: 0.8 });
      M.animate('#hrow', { opacity: [0, 1], y: [20, 0] }, { delay: 1, duration: 0.8 });
      M.animate('.top', { y: [-80, 0], opacity: [0, 1] }, { delay: 0.4, duration: 0.8, ease: [0.2, 0.7, 0.2, 1] });
    };
    const pre = $('#pre'); pre.classList.add('on');
    M.animate('#pw span', { y: ['110%', '0%'] }, { delay: M.stagger(0.06), duration: 0.8, ease: [0.2, 0.7, 0.2, 1] });
    M.animate('#pre small', { opacity: [0, 1] }, { delay: 0.5, duration: 0.6 });
    const pct = $('#pct');
    M.animate(0, 100, { duration: 1.3, ease: [0.6, 0, 0.2, 1], onUpdate: (v) => (pct.textContent = Math.round(v)) });
    M.animate('#pln', { scaleX: [0, 1] }, { duration: 1.3, ease: [0.6, 0, 0.2, 1] }).then(() => {
      M.animate(pre, { clipPath: ['inset(0 0 0% 0)', 'inset(0 0 100% 0)'] }, { duration: 0.9, ease: [0.8, 0, 0.2, 1] }).then(() => pre.remove());
      setTimeout(intro, 250);
    });
    setTimeout(() => { if (document.body.contains(pre)) { pre.remove(); intro(); } }, 4500);
    let hi = 0; const slides = document.querySelectorAll('#heroPh img');
    const hbar = () => M.animate('#hbar', { scaleX: [0, 1] }, { duration: 6, ease: 'linear' });
    const glOn = startGL();
    if (!glOn && slides.length > 1) {
      hbar();
      setInterval(() => { const a = slides[hi]; hi = (hi + 1) % slides.length; const b = slides[hi]; b.classList.add('on'); M.animate(b, { opacity: [0, 1], scale: [1.15, 1.04] }, { duration: 1.6, ease: [0.2, 0.7, 0.2, 1] }); M.animate(a, { opacity: [1, 0] }, { duration: 1.6 }).then(() => a.classList.remove('on')); $('#hn').textContent = pad(hi + 1); hbar(); }, 6000);
    }
    $('#top').addEventListener('pointermove', (e) => { const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5; if (!glOn) M.animate('#heroPh img.on', { x: x * -24, y: y * -16 }, { type: 'spring', stiffness: 60, damping: 20 }); document.querySelectorAll('#mark span').forEach((sp, i) => M.animate(sp, { x: x * (10 + i * 7), y: y * (6 + i * 3) }, { type: 'spring', stiffness: 80, damping: 18 })); });
    const words = document.querySelectorAll('#maniP > span:not(.sig)');
    M.scroll((p) => { const n = words.length; words.forEach((w, i) => { w.style.opacity = Math.min(1, Math.max(0.14, 0.14 + (p * (n + 4) - i) / 4)); }); }, { target: $('#mani'), offset: ['start 85%', 'end 40%'] });
    document.body.classList.add('pin');
    const track = $('#reel'); let dist = 0; const measure = () => { dist = Math.max(0, track.scrollWidth - innerWidth); }; measure(); addEventListener('resize', measure);
    const figs = track.querySelectorAll('img');
    M.scroll((p) => {
      track.style.transform = `translateX(${-p * dist}px)`; $('#lbar').style.transform = `scaleX(${p})`;
      figs.forEach((im) => { im.style.transform = `translateX(${-p * 13}%)`; });
      track.querySelectorAll('figure').forEach((f) => { const r = f.getBoundingClientRect(); const o = (r.left + r.width / 2 - innerWidth / 2) / innerWidth; f.style.transform = `perspective(1400px) rotateY(${Math.max(-40, Math.min(40, o * -38))}deg) scale(${1 - Math.min(0.2, Math.abs(o) * 0.22)})`; f.style.opacity = 1 - Math.min(0.55, Math.abs(o) * 0.6); });
      const i = Math.min(LOOKS_N - 1, Math.floor(p * LOOKS_N)); $('#lcount').innerHTML = `${pad(i + 1)}<small> / ${pad(LOOKS_N)}</small>`;
    }, { target: $('#pinwrap'), offset: ['start start', 'end end'] });
    const thr = $('#thr'); const L = thr.getTotalLength(); thr.style.strokeDasharray = L;
    M.scroll((p) => { thr.style.strokeDashoffset = L * (1 - p); }, { target: $('#story'), offset: ['start end', 'end start'] });
    M.scroll(M.animate('#heroPh', { y: ['0%', '16%'] }, { ease: 'linear' }), { target: $('#top'), offset: ['start start', 'end start'] });
    M.scroll(M.animate('#mark', { y: [0, -100], opacity: [1, 0.2] }, { ease: 'linear' }), { target: $('#top'), offset: ['start start', 'end start'] });
    M.scroll(M.animate('#bar', { scaleX: [0, 1] }, { ease: 'linear' }));
    M.scroll(M.animate('#mandala', { rotate: [0, 120] }, { ease: 'linear' }), { target: $('#story') });
    const mqA = M.animate($('#mq'), { x: ['0%', '-50%'] }, { duration: 30, repeat: Infinity, ease: 'linear' });
    const jcs = [...document.querySelectorAll('.jc')];
    jcs.forEach((c, i) => {
      const nx = jcs[i + 1];
      if (nx) M.scroll(M.animate(c, { scale: [1, 0.9], filter: ['brightness(1)', 'brightness(.55)'] }, { ease: 'linear' }), { target: nx, offset: ['start end', 'start 140px'] });
      M.scroll(M.animate(c.querySelector('img'), { scale: [1.25, 1] }, { ease: 'linear' }), { target: c, offset: ['start end', 'start 100px'] });
      M.inView(c, () => { M.animate(c.querySelectorAll('.jt > *'), { opacity: [0, 1], y: [30, 0] }, { delay: M.stagger(0.07), duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }); }, { amount: 0.4 });
    });
    M.inView('.head p', (el) => { M.animate(el, { opacity: [0, 1], y: [20, 0] }, { duration: 0.8, delay: 0.3 }); }, { amount: 0.3 });
    // 3D character reveal for every section title (the text stays readable for screen readers via aria-label)
    document.querySelectorAll('main h2').forEach((h) => {
      const t = h.textContent.trim(); h.setAttribute('aria-label', t);
      h.innerHTML = t.split(/\s+/).map((w) => `<span class="w" aria-hidden="true">${Array.from(w).map((c) => `<span class="ch">${esc(c)}</span>`).join('')}</span>`).join(' ');
      M.inView(h, () => { M.animate(h.querySelectorAll('.ch'), { rotateX: [-100, 0], y: ['70%', '0%'], opacity: [0, 1] }, { delay: M.stagger(0.022), duration: 1, ease: [0.2, 0.8, 0.2, 1] }); }, { amount: 0.5 });
    });
    // luxury smooth scrolling
    try { len = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: { offset: -70 }, autoRaf: true }); } catch (e) {}
    // scroll velocity: skew the collection, speed up the marquee
    let vel = 0, sk = 0, lastY = scrollY; const grid = $('#grid');
    (function vloop() { const y = scrollY; vel = vel * 0.8 + (y - lastY) * 0.2; lastY = y; sk += (Math.max(-5, Math.min(5, vel * 0.25)) - sk) * 0.12; grid.style.transform = `skewY(${sk.toFixed(3)}deg)`; mqA.speed = Math.min(8, 1 + Math.abs(vel) * 0.35); requestAnimationFrame(vloop); })();
    // story opens like a circle of light
    M.scroll(M.animate('#story', { clipPath: ['circle(18% at 50% 60%)', 'circle(130% at 50% 60%)'] }, { ease: 'linear' }), { target: $('#story'), offset: ['start end', 'start 15%'] });
    // floating image preview over the six towns
    const pv = $('#pv'); let pvx = 0;
    const pvSrc = (id) => opt(/^n\d/.test(id) ? `/img/n/${id}.jpg` : `/img/ai/${id}.jpg`, 384);
    document.querySelectorAll('.atlas a').forEach((a) => {
      a.addEventListener('pointerenter', () => { pv.src = pvSrc(PV[a.dataset.town]); M.animate(pv, { opacity: 1, scale: [0.6, 1] }, { type: 'spring', bounce: 0.3, duration: 0.5 }); });
      a.addEventListener('pointerleave', () => M.animate(pv, { opacity: 0, scale: 0.6 }, { duration: 0.25 }));
      a.addEventListener('pointermove', (e) => { const dx = e.clientX - pvx; pvx = e.clientX; M.animate(pv, { x: e.clientX + 60, y: e.clientY, rotate: Math.max(-14, Math.min(14, dx * 0.8)) }, { type: 'spring', stiffness: 220, damping: 24 }); });
    });
    // gold zari dust drifting in the hero
    (() => {
      const c = $('#dust'), x = c.getContext('2d'); let W, H, mx = -999, my = -999, on = true; const dpr = Math.min(2, devicePixelRatio || 1);
      const PP = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8, v: 0.0004 + Math.random() * 0.0012, ph: Math.random() * 6.28, dx: 0, dy: 0 }));
      const sz = () => { W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }; sz(); addEventListener('resize', sz);
      $('#top').addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
      new IntersectionObserver((es) => { on = es[0].isIntersecting; if (on) requestAnimationFrame(f); }).observe(c);
      function f(t) {
        if (!on) return; x.clearRect(0, 0, W, H);
        for (const p of PP) {
          p.y -= p.v; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
          const px = p.x * W + Math.sin(t / 1400 + p.ph) * 14 + p.dx, py = p.y * H + p.dy; const dx = px - mx, dy = py - my, d = Math.hypot(dx, dy);
          if (d < 130) { p.dx += (dx / d) * 2.2; p.dy += (dy / d) * 2.2; } p.dx *= 0.95; p.dy *= 0.95;
          const al = 0.35 + 0.45 * Math.sin(t / 500 + p.ph * 3); x.beginPath(); x.fillStyle = `rgba(232,205,140,${al.toFixed(3)})`; x.shadowColor = 'rgba(232,205,140,.9)'; x.shadowBlur = 8; x.arc(px, py, p.r, 0, 6.283); x.fill();
        }
        requestAnimationFrame(f);
      }
      requestAnimationFrame(f);
    })();
    // gold sparkle trail behind the cursor
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
      const c = $('#trail'), x = c.getContext('2d'), S = []; let run = false; const dpr = Math.min(2, devicePixelRatio || 1);
      const sz = () => { c.width = innerWidth * dpr; c.height = innerHeight * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }; sz(); addEventListener('resize', sz);
      addEventListener('pointermove', (e) => { for (let i = 0; i < 2; i++) S.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 1.2 + 0.4, l: 1, r: 1 + Math.random() * 1.8 }); if (S.length > 160) S.splice(0, S.length - 160); if (!run) { run = true; requestAnimationFrame(f); } }, { passive: true });
      function f() { x.clearRect(0, 0, innerWidth, innerHeight); for (let i = S.length - 1; i >= 0; i--) { const p = S[i]; p.x += p.vx; p.y += p.vy; p.l -= 0.025; if (p.l <= 0) { S.splice(i, 1); continue; } x.beginPath(); x.fillStyle = `rgba(214,185,124,${(p.l * 0.8).toFixed(3)})`; x.arc(p.x, p.y, p.r * p.l, 0, 6.283); x.fill(); } if (S.length) requestAnimationFrame(f); else { run = false; x.clearRect(0, 0, innerWidth, innerHeight); } }
    }
    M.inView('.promise div', (el) => { M.animate(el, { opacity: [0, 1], y: [24, 0] }, { duration: 0.7 }); });
    M.inView('.atlas', (el) => { M.animate(el.querySelectorAll('a'), { opacity: [0, 1], y: [24, 0] }, { delay: M.stagger(0.08), duration: 0.7 }); }, { amount: 0.2 });
    document.querySelectorAll('.atlas a').forEach((a) => { const f = a.querySelector('.fill'); a.addEventListener('pointerenter', () => M.animate(f, { scaleY: 1 }, { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] })); a.addEventListener('pointerleave', () => M.animate(f, { scaleY: 0 }, { duration: 0.35 })); });
    M.inView('.facts div', (el) => { const b = el.querySelector('b'); const m = b.textContent.match(/\d+/); if (!m) return; const end = +m[0], suf = b.textContent.slice(m.index + m[0].length); M.animate(0, end, { duration: 1.4, ease: 'easeOut', onUpdate: (v) => (b.textContent = Math.round(v) + suf) }); }, { amount: 0.6 });
    M.inView('.arch', (el) => { M.animate(el, { clipPath: ['inset(40% 20% 0% 20% round 300px 300px 0 0)', 'inset(0% 0% 0% 0% round 300px 300px 0 0)'] }, { duration: 1.3, ease: [0.2, 0.7, 0.2, 1] }); });
    document.querySelectorAll('.mag').forEach((b) => {
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); M.animate(b, { x: (e.clientX - r.left - r.width / 2) * 0.25, y: (e.clientY - r.top - r.height / 2) * 0.35 }, { type: 'spring', stiffness: 350, damping: 18 }); });
      b.addEventListener('pointerleave', () => M.animate(b, { x: 0, y: 0 }, { type: 'spring', stiffness: 250, damping: 12 }));
    });
    const cu = $('#cur');
    addEventListener('pointermove', (e) => { M.animate(cu, { x: e.clientX, y: e.clientY }, { type: 'spring', stiffness: 500, damping: 35, mass: 0.4 }); }, { passive: true });
    const cl = $('#curl'); addEventListener('pointermove', (e) => { M.animate(cl, { x: e.clientX, y: e.clientY }, { type: 'spring', stiffness: 400, damping: 30, mass: 0.5 }); }, { passive: true });
    document.addEventListener('pointerover', (e) => { const card = !!e.target.closest('.card .open'), hot = !!e.target.closest('a,button,.card'); M.animate(cu, { scale: card ? 0 : hot ? 1.8 : 1 }, { type: 'spring', stiffness: 300, damping: 20 }); M.animate(cl, { opacity: card ? 1 : 0, scale: card ? 1 : 0.5 }, { duration: 0.25 }); });
  }
  return () => {};
}
