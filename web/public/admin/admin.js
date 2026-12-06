/* Ambara admin panel. Plain JS, talks to /api/admin/*. */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN');
const money = (v, code = 'INR', rate = 1) => { try { return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en', { style: 'currency', currency: code, maximumFractionDigits: code === 'INR' ? 0 : 2 }).format(v * rate); } catch { return inr(v); } };
const date = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const img = (p) => (!p ? '' : /^(https?:)?\//.test(p) ? p : '/' + p);
const ST = { awaiting_payment: 'Awaiting payment', placed: 'Placed', confirmed: 'Confirmed', packed: 'Packed', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' };
const FLOW = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
const pill = (s, label) => `<span class="pill ${esc(s)}">${esc(label || ST[s] || s)}</span>`;
const addr = (a) => a ? `${esc(a.name)}<br>${esc(a.line1)}${a.line2 ? ', ' + esc(a.line2) : ''}<br>${esc(a.city)}${a.state ? ', ' + esc(a.state) : ''} ${esc(a.pin)}<br>${esc(a.country || 'India')}<br>${esc(a.phone)}` : '<span class="muted">None</span>';

let token = localStorage.getItem('ambaraAdminToken');
let me = null;

async function api(path, opt = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch('/api' + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 || r.status === 403) { if (path !== '/auth/login') logout(j.error); throw new Error(j.error || 'Please sign in.'); }
  if (!r.ok) throw new Error(j.error || 'Something went wrong.');
  return j;
}
function toast(msg, bad = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'on' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ''), 2600);
}
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };

// ---------- auth ----------
function showLogin(msg) { $('#app').hidden = true; $('#login').hidden = false; $('#loginMsg').textContent = msg || ''; $('#loginForm').email.focus(); }
function logout(msg) { token = null; me = null; localStorage.removeItem('ambaraAdminToken'); showLogin(msg); }
$('#logout').onclick = () => logout();
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  try {
    const r = await api('/auth/login', { method: 'POST', body });
    if (r.user.role !== 'admin') { $('#loginMsg').textContent = 'This account is not an admin.'; return; }
    token = r.token; localStorage.setItem('ambaraAdminToken', token); start();
  } catch (err) { $('#loginMsg').textContent = err.message; }
});
async function start() {
  if (!token) return showLogin();
  try { me = await api('/me'); } catch { return; }
  if (me.role !== 'admin') return logout('This account is not an admin.');
  $('#meName').textContent = me.name;
  $('#login').hidden = true; $('#app').hidden = false;
  route();
}

// ---------- router ----------
const main = $('#main');
const views = {};
async function route() {
  if (!me) return;
  const [view, id] = (location.hash.slice(1) || 'dashboard').split('/');
  $$('#nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + view));
  main.innerHTML = '<p class="muted">Loading…</p>';
  try { await (views[view] || views.dashboard)(id ? decodeURIComponent(id) : null); }
  catch (e) { main.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  main.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
const head = (title, sub = '', tools = '') => `<div class="top"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="tools">${tools}</div></div>`;

// ---------- dashboard ----------
views.dashboard = async () => {
  const s = await api('/admin/stats');
  const max = Math.max(1, ...s.daily.map((d) => d.revenue));
  main.innerHTML = head('Dashboard', `Namaste, ${esc(me.name.split(' ')[0])}. Here is the shop today.`) + `
    <div class="kpis">
      <div class="kpi"><span>Revenue</span><b>${inr(s.revenue)}</b></div>
      <div class="kpi"><span>Orders</span><b>${s.orders}</b></div>
      <div class="kpi"><span>To ship</span><b>${s.toShip}</b></div>
      <div class="kpi"><span>Customers</span><b>${s.customers}</b></div>
      <div class="kpi"><span>Live products</span><b>${s.products}</b></div>
      <div class="kpi"><span>Subscribers</span><b>${s.subscribers}</b></div>
      <a class="kpi" href="#appointments" style="color:inherit;text-decoration:none"><span>Upcoming visits</span><b>${s.appointments ?? 0}</b></a>
    </div>
    <div class="cols">
      <div class="stack">
        <div class="panel"><h3>Revenue, last 14 days <small class="muted">${inr(s.daily.reduce((a, d) => a + d.revenue, 0))}</small></h3>
          <div class="bars">${s.daily.map((d) => `<div title="${esc(d.day)}: ${inr(d.revenue)}, ${d.orders} order(s)"><i style="height:${Math.round((d.revenue / max) * 100)}%"></i><small>${d.day.slice(8)}</small></div>`).join('')}</div></div>
        <div class="panel"><h3>Latest orders <a href="#orders" class="muted" style="font-size:14px">All orders →</a></h3>
          ${s.recent.length ? `<table class="tbl"><tbody>${s.recent.map((o) => `<tr class="click" data-href="#orders/${o.id}"><td><b>${o.number}</b></td><td>${esc(o.name)}</td><td>${date(o.created_at)}</td><td>${pill(o.status)}</td><td class="num">${inr(o.total)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No orders yet.</p>'}</div>
      </div>
      <div class="stack">
        <div class="panel"><h3>Orders by status</h3>${Object.keys(ST).filter((k) => s.byStatus[k]).map((k) => `<div style="display:flex;justify-content:space-between"><a href="#orders" data-status="${k}">${pill(k)}</a><b>${s.byStatus[k]}</b></div>`).join('') || '<p class="muted">Nothing yet.</p>'}</div>
        <div class="panel"><h3>Low stock</h3>${s.lowStock.length ? s.lowStock.map((p) => `<div style="display:flex;justify-content:space-between;gap:8px"><a href="#products/${encodeURIComponent(p.id)}">${esc(p.name)}</a><b style="color:${p.stock ? 'inherit' : 'var(--rani)'}">${p.stock}</b></div>`).join('') : '<p class="muted">Everything is well stocked.</p>'}</div>
      </div>
    </div>`;
  $$('[data-status]', main).forEach((a) => a.addEventListener('click', () => (ordersFilter.status = a.dataset.status)));
};
main.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a,button,input,select')) location.hash = tr.dataset.href; });

// ---------- orders ----------
const ordersFilter = { status: '', q: '' };
views.orders = async (id) => {
  if (id) return orderDetail(Number(id));
  const qs = new URLSearchParams(Object.entries(ordersFilter).filter(([, v]) => v)).toString();
  const list = await api('/admin/orders' + (qs ? '?' + qs : ''));
  main.innerHTML = head('Orders', `${list.length} order(s)`, `
    <input id="oq" type="search" placeholder="Search number, name, email, tracking" value="${esc(ordersFilter.q)}">
    <select id="os"><option value="">All statuses</option>${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${ordersFilter.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`) + `
    <div class="wrapx"><table class="tbl"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Ship to</th><th>Pieces</th><th>Payment</th><th>Status</th><th class="num">Total</th></tr></thead><tbody>
    ${list.map((o) => `<tr class="click" data-href="#orders/${o.id}"><td><b>${o.number}</b>${o.tracking_number ? `<br><small class="muted">${esc(o.tracking_number)}</small>` : ''}</td><td>${date(o.created_at)}</td><td>${esc(o.name)}<br><small class="muted">${esc(o.email)}</small></td><td>${esc(o.city || '')}</td><td>${o.pieces}</td><td>${o.payment_method === 'cod' ? 'COD' : 'Online'} ${pill(o.payment_status)}</td><td>${pill(o.status)}</td><td class="num">${inr(o.total)}${o.currency !== 'INR' ? `<br><small class="muted">${esc(o.currency)}</small>` : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">No orders match.</td></tr>'}
    </tbody></table></div>`;
  let t; $('#oq').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { ordersFilter.q = e.target.value.trim(); route(); }, 350); };
  $('#os').onchange = (e) => { ordersFilter.status = e.target.value; route(); };
};

async function orderDetail(id) {
  const o = await api('/admin/orders/' + id);
  const next = FLOW[FLOW.indexOf(o.status) + 1];
  main.innerHTML = head(`Order ${o.number}`, `${date(o.createdAt)} · ${pill(o.status)} · ${o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online (Razorpay)'} ${pill(o.paymentStatus)}`, `<a class="btn line" href="#orders">← Orders</a>`) + `
  <div class="cols">
    <div class="stack">
      <div class="panel"><h3>Pieces <span>${inr(o.total)}${o.currency !== 'INR' ? ` <small class="muted">(customer saw ${money(o.total, o.currency, o.fxRate)})</small>` : ''}</span></h3>
        <div class="items">${o.items.map((i) => `<div class="row"><img src="${esc(img(i.image))}" alt=""><div><b>${esc(i.name)}</b><br><small class="muted">${esc(i.id)} · Size ${esc(i.size)} · Qty ${i.qty}</small></div><b>${inr(i.price * i.qty)}</b></div>`).join('')}</div></div>
      <div class="grid2">
        <div class="panel"><h3>Delivery address</h3><div class="addr">${addr(o.shipping)}</div></div>
        <div class="panel"><h3>Billing address</h3><div class="addr">${addr(o.billing)}</div></div>
      </div>
      <div class="panel"><h3>Customer</h3><div><a href="#customers/${o.customer.id}">${esc(o.customer.name)}</a><br><span class="muted">${esc(o.customer.email)}</span></div></div>
      <div class="panel"><h3>Messages to the customer <button class="lnk" type="button" id="resend" style="font:13px var(--fb, sans-serif)">Send latest status again</button></h3>${(o.notifications || []).length ? `<ul class="timeline">${o.notifications.map((n) => `<li><b>${esc(n.title)}</b> <small>${when(n.at)}</small><br>${Object.entries(n.channels || {}).map(([c, r]) => `<small class="${String(r).startsWith('sent') ? '' : 'muted'}">${esc(c)}: ${esc(r)}</small>`).join(' · ') || '<small class="muted">In the app only</small>'}</li>`).join('')}</ul>` : '<p class="note">No messages yet. They are sent when the order is placed and each time its status changes.</p>'}</div>
      <div class="panel"><h3>Timeline</h3><ul class="timeline">${o.events.slice().reverse().map((e) => `<li><b>${ST[e.status] || esc(e.status)}</b> <small>${when(e.at)}</small>${e.note ? `<br>${esc(e.note)}` : ''}</li>`).join('')}</ul></div>
    </div>
    <form class="panel" id="ordForm">
      <h3>Update order</h3>
      ${next ? `<button class="btn gold" type="button" id="advance">Mark as ${ST[next].toLowerCase()}</button>` : ''}
      <label>Status<select name="status">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Note for the customer (shows in their tracking)<textarea name="note" rows="2" style="min-height:60px" placeholder="e.g. Handed to Delhivery in Lucknow"></textarea></label>
      <h3 style="margin-top:6px">Tracking</h3>
      <label>Courier<input name="courier" list="couriers" value="${esc(o.courier || '')}"></label>
      <datalist id="couriers"><option value="Delhivery"><option value="Blue Dart"><option value="DTDC"><option value="India Post"><option value="Ekart"><option value="Xpressbees"><option value="Shadowfax"><option value="DHL Express"><option value="FedEx"></datalist>
      <label>Tracking number<input name="trackingNumber" value="${esc(o.trackingNumber || '')}"></label>
      <label>Tracking link<input name="trackingUrl" type="url" placeholder="https://" value="${esc(o.trackingUrl || '')}"></label>
      <label>Payment status<select name="paymentStatus">${['pending', 'paid', 'refunded', 'failed'].map((s) => `<option ${s === o.paymentStatus ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      ${o.paymentRef ? `<p class="note">Razorpay payment: ${esc(o.paymentRef)}</p>` : ''}
      <label class="chk"><input type="checkbox" name="notifyOn" checked> Tell the customer about a status change (email, SMS, app)</label>
      <button class="btn" type="submit">Save changes</button>
    </form>
  </div>`;
  const save = guard(async (extra = {}) => {
    const f = Object.fromEntries(new FormData($('#ordForm')));
    f.notify = !!f.notifyOn; delete f.notifyOn;
    if (f.courier && !f.trackingUrl && f.trackingNumber) f.trackingUrl = trackingLink(f.courier, f.trackingNumber);
    await api('/admin/orders/' + id, { method: 'PATCH', body: { ...f, ...extra } });
    toast('Order updated'); orderDetail(id);
  });
  $('#ordForm').onsubmit = (e) => { e.preventDefault(); save(); };
  if ($('#advance')) $('#advance').onclick = () => save({ status: next });
  $('#resend').onclick = guard(async () => {
    const r = await api('/admin/orders/' + id + '/notify', { method: 'POST', body: {} });
    toast(r.error ? r.error : 'Sent: ' + (Object.entries(r).map(([c, v]) => `${c} ${String(v).startsWith('sent') ? '✓' : '✗'}`).join(', ') || 'in the app only')); orderDetail(id);
  });
}
// Best-effort public tracking pages for common couriers.
function trackingLink(courier, n) {
  const c = courier.toLowerCase(), q = encodeURIComponent(n);
  if (c.includes('delhivery')) return `https://www.delhivery.com/track/package/${q}`;
  if (c.includes('blue dart')) return `https://www.bluedart.com/tracking?trackFor=0&trackNo=${q}`;
  if (c.includes('dtdc')) return `https://www.dtdc.in/tracking.asp?strCnno=${q}`;
  if (c.includes('india post')) return `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx`;
  if (c.includes('dhl')) return `https://www.dhl.com/in-en/home/tracking.html?tracking-id=${q}`;
  if (c.includes('fedex')) return `https://www.fedex.com/fedextrack/?trknbr=${q}`;
  return '';
}

// ---------- products ----------
let cats = [];
const loadCats = async () => (cats = await api('/admin/categories'));
views.products = async (id) => {
  await loadCats();
  if (id) return productForm(id === 'new' ? null : id);
  const list = await api('/admin/products');
  const f = views.products.f || (views.products.f = { q: '', cat: '' });
  const shown = list.filter((p) => (!f.cat || p.category === f.cat) && (!f.q || (p.name + p.id + p.town).toLowerCase().includes(f.q.toLowerCase())));
  main.innerHTML = head('Products', `${list.filter((p) => p.active).length} live, ${list.filter((p) => !p.active).length} hidden. Prices are in rupees.`, `
    <input id="pq" type="search" placeholder="Search products" value="${esc(f.q)}">
    <select id="pc"><option value="">All categories</option>${cats.map((c) => `<option ${c.name === f.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <a class="btn gold" href="#products/new">Add product</a>`) + `
    <div class="wrapx"><table class="tbl"><thead><tr><th></th><th>Name</th><th>Category</th><th>Town</th><th class="num">Price</th><th class="num">Stock</th><th>Status</th></tr></thead><tbody>
    ${shown.map((p) => `<tr class="click" data-href="#products/${encodeURIComponent(p.id)}"><td><img src="${esc(img(p.image))}" alt=""></td><td><b>${esc(p.name)}</b><br><small class="muted">${esc(p.id)}${p.tag ? ' · ' + esc(p.tag) : ''}</small></td><td>${esc(p.category)}${p.kind === 'pair' ? ' (pair)' : ''}</td><td>${esc(p.town)}</td><td class="num">${inr(p.price)}</td><td class="num" style="color:${p.stock <= 3 ? 'var(--rani)' : 'inherit'}">${p.stock}</td><td>${p.active ? pill('delivered', 'Live') : pill('off', 'Hidden')}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">No products match.</td></tr>'}
    </tbody></table></div>`;
  $('#pq').oninput = (e) => { f.q = e.target.value; clearTimeout(views.products.t); views.products.t = setTimeout(route, 250); };
  $('#pc').onchange = (e) => { f.cat = e.target.value; route(); };
};

async function productForm(id) {
  const p = id ? (await api('/admin/products')).find((x) => x.id === id) : { kind: 'single', sizes: ['XS', 'S', 'M', 'L', 'XL'], stock: 10, active: true, details: {}, sort: 100 };
  if (!p) throw new Error('Product not found.');
  let sizes = [...p.sizes];
  main.innerHTML = head(id ? esc(p.name) : 'Add product', id ? `ID ${esc(p.id)}` : 'New pieces appear in the shop as soon as they are live.', `<a class="btn line" href="#products">← Products</a>`) + `
  <form id="pf" class="cols" novalidate>
    <div class="stack">
      <div class="panel">
        <label>Name<input name="name" value="${esc(p.name || '')}" required></label>
        <div class="grid2">
          <label>Category<select name="category">${cats.map((c) => `<option ${c.name === p.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label>Type<select name="kind"><option value="single" ${p.kind === 'single' ? 'selected' : ''}>Single piece</option><option value="pair" ${p.kind === 'pair' ? 'selected' : ''}>Couple pair (Jodi edit)</option></select></label>
        </div>
        <div class="grid3">
          <label>Price (₹)<input name="price" type="number" min="0" step="100" value="${p.price ?? ''}" required></label>
          <label>Stock<input name="stock" type="number" min="0" value="${p.stock ?? 0}"></label>
          <label>Weeks on the loom<input name="weeks" type="number" min="0" value="${p.weeks ?? ''}"></label>
        </div>
        <div class="grid2">
          <label>Weaving town<input name="town" value="${esc(p.town || '')}" placeholder="Banaras, Uttar Pradesh"></label>
          <label>Fabric<input name="fabric" value="${esc(p.fabric || '')}" placeholder="Pure katan silk with real zari"></label>
        </div>
        <label>Description<textarea name="description">${esc(p.description || '')}</textarea></label>
        <div class="grid2">
          <label>Badge (optional)<input name="tag" value="${esc(p.tag || '')}" placeholder="New, Bestseller, Bridal couture"></label>
          <label>Sort order (lower shows first)<input name="sort" type="number" value="${p.sort ?? 0}"></label>
        </div>
        <label>Sizes</label>
        <div class="chips" id="sizes"></div>
        <div class="tools"><input id="newSize" placeholder="Add a size, e.g. XXL or 10-11Y" style="min-width:0;flex:1"><button class="btn line" type="button" id="addSize">Add</button>
          <button class="lnk" type="button" data-preset="XS,S,M,L,XL">Adult</button><button class="lnk" type="button" data-preset="2-3Y,4-5Y,6-7Y,8-9Y">Kids</button><button class="lnk" type="button" data-preset="Free size">Free size</button><button class="lnk" type="button" data-preset="Pair">Pair</button></div>
      </div>
      <div class="panel" id="pairBox" ${p.kind === 'pair' ? '' : 'hidden'}>
        <h3>Couple pair details</h3>
        <label>Ceremony line (e.g. फेरे · North India)<input name="dv" value="${esc(p.details?.dv || '')}"></label>
        <label>For her<input name="her" value="${esc(p.details?.her || '')}"></label>
        <label>For him<input name="him" value="${esc(p.details?.him || '')}"></label>
      </div>
    </div>
    <div class="stack">
      <div class="panel">
        <h3>Photo</h3>
        <div class="imgpick"><img id="pimg" src="${esc(img(p.image))}" alt=""><div style="display:grid;gap:8px">
          <input type="file" id="file" accept="image/jpeg,image/png,image/webp">
          <label>Or image path<input name="image" value="${esc(p.image || '')}" placeholder="img/ai/s1.jpg"></label>
          <p class="note">Portrait photos (4:5) look best. Up to 8 MB.</p></div></div>
        <label>Alt text (describes the photo)<input name="imageAlt" value="${esc(p.imageAlt || '')}"></label>
      </div>
      <div class="panel">
        <label class="chk"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Live in the shop</label>
        <label class="chk"><input type="checkbox" name="bridal" ${p.bridal ? 'checked' : ''}> Show under Bridal</label>
        <button class="btn" type="submit">${id ? 'Save product' : 'Create product'}</button>
        ${id ? '<button class="btn danger" type="button" id="del">Delete product</button>' : ''}
        <p class="err" id="pmsg"></p>
      </div>
    </div>
  </form>`;
  const form = $('#pf');
  const drawSizes = () => { $('#sizes').innerHTML = sizes.map((s, i) => `<span>${esc(s)}<button type="button" data-rm="${i}" aria-label="Remove ${esc(s)}">✕</button></span>`).join('') || '<span class="muted">No sizes yet</span>'; };
  drawSizes();
  $('#sizes').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { sizes.splice(+b.dataset.rm, 1); drawSizes(); } };
  const addSize = () => { const v = $('#newSize').value.trim(); if (v && !sizes.includes(v)) sizes.push(v); $('#newSize').value = ''; drawSizes(); };
  $('#addSize').onclick = addSize;
  $('#newSize').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addSize(); } };
  $$('[data-preset]', form).forEach((b) => (b.onclick = () => { sizes = b.dataset.preset.split(','); drawSizes(); }));
  form.kind.onchange = () => { $('#pairBox').hidden = form.kind.value !== 'pair'; if (form.kind.value === 'pair') { sizes = ['Pair']; drawSizes(); } };
  form.image.oninput = () => ($('#pimg').src = img(form.image.value));
  $('#file').onchange = guard(async (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > 8 * 1024 * 1024) throw new Error('Images must be under 8 MB.');
    const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
    $('#pmsg').textContent = 'Uploading…';
    const { url } = await api('/admin/uploads', { method: 'POST', body: { filename: file.name, data } });
    form.image.value = url; $('#pimg').src = img(url); $('#pmsg').textContent = '';
    toast('Photo uploaded');
  });
  form.onsubmit = guard(async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const body = { ...f, price: Number(f.price), stock: Number(f.stock), sort: Number(f.sort), sizes, active: form.active.checked, bridal: form.bridal.checked,
      details: f.kind === 'pair' ? { dv: f.dv, her: f.her, him: f.him } : {} };
    const saved = await api('/admin/products' + (id ? '/' + encodeURIComponent(id) : ''), { method: id ? 'PATCH' : 'POST', body });
    toast(id ? 'Product saved' : 'Product created');
    location.hash = '#products/' + encodeURIComponent(saved.id);
    if (id) productForm(id);
  });
  if ($('#del')) $('#del').onclick = guard(async () => {
    if (!confirm(`Delete ${p.name}? If it was ever ordered it will be hidden instead, so order history stays intact.`)) return;
    const r = await api('/admin/products/' + encodeURIComponent(id), { method: 'DELETE' });
    toast(r.hidden ? 'Product hidden (it has orders)' : 'Product deleted'); location.hash = '#products';
  });
}

// ---------- categories ----------
views.categories = async () => {
  await loadCats();
  main.innerHTML = head('Categories', 'Categories shown in the menu become filter chips in the shop. Renaming one moves its products with it.') + `
  <div class="cols"><div class="wrapx"><table class="tbl"><thead><tr><th>Name</th><th>Order</th><th>In menu</th><th>Live</th><th class="num">Products</th><th></th></tr></thead><tbody>
  ${cats.map((c) => `<tr data-c="${esc(c.name)}"><td><input name="name" value="${esc(c.name)}" aria-label="Name"></td><td style="width:90px"><input name="sort" type="number" value="${c.sort}" aria-label="Order"></td><td><input type="checkbox" name="inNav" ${c.inNav ? 'checked' : ''} aria-label="In menu"></td><td><input type="checkbox" name="active" ${c.active ? 'checked' : ''} aria-label="Live"></td><td class="num">${c.products}</td><td class="num" style="white-space:nowrap"><button class="btn line" data-save type="button">Save</button> <button class="btn danger" data-del type="button" ${c.products ? 'disabled title="Move its products first"' : ''}>Delete</button></td></tr>`).join('')}
  </tbody></table></div>
  <form class="panel" id="cf"><h3>New category</h3><label>Name<input name="name" placeholder="Dupattas" required></label><label>Order<input name="sort" type="number" value="${(cats.at(-1)?.sort || 0) + 1}"></label><label class="chk"><input type="checkbox" name="inNav" checked> Show in the shop menu</label><button class="btn gold" type="submit">Add category</button></form></div>`;
  $$('tr[data-c]', main).forEach((tr) => {
    const name = tr.dataset.c, q = (n) => tr.querySelector(`[name=${n}]`);
    tr.querySelector('[data-save]').onclick = guard(async () => {
      await api('/admin/categories/' + encodeURIComponent(name), { method: 'PATCH', body: { name: q('name').value.trim(), sort: Number(q('sort').value), inNav: q('inNav').checked, active: q('active').checked } });
      toast('Category saved'); route();
    });
    tr.querySelector('[data-del]').onclick = guard(async () => { if (!confirm(`Delete ${name}?`)) return; await api('/admin/categories/' + encodeURIComponent(name), { method: 'DELETE' }); toast('Category deleted'); route(); });
  });
  $('#cf').onsubmit = guard(async (e) => {
    e.preventDefault(); const f = e.target;
    await api('/admin/categories', { method: 'POST', body: { name: f.name.value.trim(), sort: Number(f.sort.value), inNav: f.inNav.checked } });
    toast('Category added'); route();
  });
};

// ---------- customers ----------
views.customers = async (id) => {
  if (id) return customerDetail(Number(id));
  const q = views.customers.q || '';
  const list = await api('/admin/customers' + (q ? '?q=' + encodeURIComponent(q) : ''));
  main.innerHTML = head('Customers', `${list.length} account(s)`, `<input id="cq" type="search" placeholder="Search name, email, phone" value="${esc(q)}">`) + `
  <div class="wrapx"><table class="tbl"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th class="num">Orders</th><th class="num">Spent</th><th>Role</th></tr></thead><tbody>
  ${list.map((u) => `<tr class="click" data-href="#customers/${u.id}"><td><b>${esc(u.name)}</b></td><td>${esc(u.email)}</td><td>${esc(u.phone || '')}</td><td>${date(u.created_at)}</td><td class="num">${u.orders}</td><td class="num">${inr(u.spent)}</td><td>${u.role === 'admin' ? pill('confirmed', 'Admin') : ''}${u.disabled ? pill('cancelled', 'Disabled') : ''}</td></tr>`).join('')}
  </tbody></table></div>`;
  let t; $('#cq').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { views.customers.q = e.target.value.trim(); route(); }, 350); };
};
async function customerDetail(id) {
  const u = await api('/admin/customers/' + id);
  const self = u.id === me.id;
  main.innerHTML = head(esc(u.name), `${esc(u.email)}${u.phone ? ' · ' + esc(u.phone) : ''} · joined ${date(u.createdAt)}`, `<a class="btn line" href="#customers">← Customers</a>`) + `
  <div class="cols">
    <div class="stack">
      <div class="panel"><h3>Orders</h3>${u.orders.length ? `<table class="tbl"><tbody>${u.orders.map((o) => `<tr class="click" data-href="#orders/${o.id}"><td><b>${o.number}</b></td><td>${date(o.created_at)}</td><td>${o.payment_method === 'cod' ? 'COD' : 'Online'}</td><td>${pill(o.status)}</td><td class="num">${inr(o.total)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No orders yet.</p>'}</div>
      <div class="panel"><h3>Saved addresses</h3>${u.addresses.length ? `<div class="grid2">${u.addresses.map((a) => `<div class="addr"><b>${esc(a.label || 'Address')}${a.isDefault ? ' · default' : ''}</b><br>${addr(a)}</div>`).join('')}</div>` : '<p class="muted">None saved.</p>'}</div>
    </div>
    <div class="panel"><h3>Account</h3>
      <label>Role<select id="role" ${self ? 'disabled' : ''}><option value="customer" ${u.role === 'customer' ? 'selected' : ''}>Customer</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option></select></label>
      <label class="chk"><input type="checkbox" id="dis" ${u.disabled ? 'checked' : ''} ${self ? 'disabled' : ''}> Disable this account (they cannot sign in)</label>
      ${self ? '<p class="note">This is you, so role and access cannot be changed here.</p>' : '<button class="btn" id="saveU" type="button">Save</button>'}
    </div>
  </div>`;
  if (!self) $('#saveU').onclick = guard(async () => {
    await api('/admin/customers/' + id, { method: 'PATCH', body: { role: $('#role').value, disabled: $('#dis').checked } });
    toast('Account updated'); customerDetail(id);
  });
}


// ---------- appointments: store visits and video consults ----------
const AST = { booked: 'Booked', confirmed: 'Confirmed', done: 'Done', no_show: 'No show', cancelled: 'Cancelled' };
const APILL = { booked: 'placed', confirmed: 'confirmed', done: 'delivered', no_show: 'off', cancelled: 'cancelled' };
const apptFilter = { when: 'upcoming', status: '' };
const slotTime = (a) => {
  const tz = a.kind === 'store' ? a.store?.timezone : undefined;
  try { return new Date(a.startsAt).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: tz, timeZoneName: 'short' }); } catch { return when(a.startsAt); }
};
views.appointments = async (id) => {
  if (id === 'settings') return bookingSettingsView();
  const qs = new URLSearchParams({ when: apptFilter.when, ...(apptFilter.status ? { status: apptFilter.status } : {}) });
  const list = await api('/admin/appointments?' + qs);
  main.innerHTML = head('Appointments', `${list.length} store visit(s) and video consult(s)`, `
    <select id="aw"><option value="upcoming" ${apptFilter.when === 'upcoming' ? 'selected' : ''}>Upcoming</option><option value="all" ${apptFilter.when === 'all' ? 'selected' : ''}>All</option></select>
    <select id="as"><option value="">All statuses</option>${Object.entries(AST).map(([k, v]) => `<option value="${k}" ${apptFilter.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <a class="btn line" href="#appointments/settings">Stores and hours</a>`) + `
  <div class="wrapx"><table class="tbl"><thead><tr><th>When</th><th>Type</th><th>Customer</th><th>About</th><th>Status</th><th></th></tr></thead><tbody>
  ${list.map((a) => `<tr data-id="${a.id}">
    <td><b>${esc(slotTime(a))}</b><br><small class="muted">${a.minutes} min</small></td>
    <td>${a.kind === 'video' ? `Video call${a.videoUrl ? `<br><a href="${esc(a.videoUrl)}" target="_blank" rel="noopener">Open room ↗</a>` : ''}` : `Store visit<br><small class="muted">${esc(a.store?.name || '')}${a.guests > 1 ? ` · ${a.guests} people` : ''}</small>`}</td>
    <td>${esc(a.name)}<br><small class="muted">${esc(a.email)}${a.phone ? ' · ' + esc(a.phone) : ''}</small></td>
    <td>${esc(a.topic || '')}${a.note ? `<br><small class="muted">${esc(a.note)}</small>` : ''}${a.products.length ? `<br><small class="muted">To show: ${a.products.map(esc).join(', ')}</small>` : ''}</td>
    <td><select data-st>${Object.entries(AST).map(([k, v]) => `<option value="${k}" ${a.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select><br>${pill(APILL[a.status], AST[a.status])}</td>
    <td><input data-note placeholder="Note for the customer" value="${esc(a.staffNote || '')}"><button class="btn line" data-save type="button" style="margin-top:6px">Save</button></td>
  </tr>`).join('') || '<tr><td colspan="6" class="muted">No appointments here yet.</td></tr>'}
  </tbody></table></div>
  <p class="note">Video calls open in Jitsi Meet, and the customer needs no account. On meet.jit.si the stylist, as the first person in the room, signs in with a free Google, GitHub or Facebook login to open it.</p>`;
  $('#aw').onchange = (e) => { apptFilter.when = e.target.value; route(); };
  $('#as').onchange = (e) => { apptFilter.status = e.target.value; route(); };
  $$('[data-save]', main).forEach((b) => { b.onclick = guard(async () => {
    const row = b.closest('tr');
    await api('/admin/appointments/' + row.dataset.id, { method: 'PATCH', body: { status: $('[data-st]', row).value, staffNote: $('[data-note]', row).value } });
    toast('Appointment saved'); route();
  }); });
};
async function bookingSettingsView() {
  const b = await api('/admin/appointments/settings');
  const row = (s = {}) => `<div class="panel store"><div class="grid2">
      <label>Name<input data-k="name" value="${esc(s.name || '')}"></label><label>City<input data-k="city" value="${esc(s.city || '')}"></label>
      <label>Address<input data-k="address" value="${esc(s.address || '')}"></label><label>Time zone<input data-k="timezone" value="${esc(s.timezone || 'Asia/Kolkata')}" placeholder="Asia/Kolkata"></label>
      <label>Opens (hour, 0 to 24)<input data-k="open" type="number" min="0" max="24" value="${s.open ?? 11}"></label><label>Closes (hour)<input data-k="close" type="number" min="0" max="24" value="${s.close ?? 19}"></label>
    </div><input type="hidden" data-k="id" value="${esc(s.id || '')}">
    <div class="tools"><label class="chk"><input type="checkbox" data-k="active" ${s.active !== false ? 'checked' : ''}> Taking bookings</label><button class="btn danger" type="button" data-rm>Remove</button></div></div>`;
  main.innerHTML = head('Stores and hours', 'Where customers can book a visit, and when stylists take video calls.', '<a class="btn line" href="#appointments">← Appointments</a>') + `
  <div class="stack"><div id="stores" class="stack">${b.stores.map(row).join('')}</div>
  <div><button class="btn line" id="addStore" type="button">Add a store</button></div>
  <div class="panel"><h3>Bookings</h3><div class="grid2">
    <label>Visits per store per hour<input id="per" type="number" min="1" value="${b.perStoreSlot}"></label>
    <label>Days ahead customers can book<input id="days" type="number" min="1" value="${b.daysAhead}"></label></div></div>
  <div class="panel"><h3>Video consults</h3><div class="grid2">
    <label>Stylists' time zone<input id="vtz" value="${esc(b.video.timezone)}"></label>
    <label>Stylists free at the same time (0 turns video off)<input id="vst" type="number" min="0" value="${b.video.stylists}"></label>
    <label>From (hour)<input id="vo" type="number" min="0" max="24" value="${b.video.open}"></label><label>Until (hour)<input id="vc" type="number" min="0" max="24" value="${b.video.close}"></label>
    <label>Call length (minutes)<input id="vm" type="number" min="15" max="120" value="${b.video.minutes}"></label></div></div>
  <div><button class="btn gold" id="saveB" type="button">Save</button></div></div>`;
  const wire = () => $$('[data-rm]', main).forEach((x) => { x.onclick = () => x.closest('.store').replaceWith(); });
  wire();
  $('#addStore').onclick = () => { $('#stores').insertAdjacentHTML('beforeend', row()); wire(); };
  $('#saveB').onclick = guard(async () => {
    const stores = $$('.store', main).map((el) => Object.fromEntries($$('[data-k]', el).map((i) => [i.dataset.k, i.type === 'checkbox' ? i.checked : i.value])));
    await api('/admin/appointments/settings', { method: 'PUT', body: {
      stores, perStoreSlot: $('#per').value, daysAhead: $('#days').value,
      video: { timezone: $('#vtz').value, stylists: $('#vst').value, open: $('#vo').value, close: $('#vc').value, minutes: $('#vm').value }
    } });
    toast('Stores and hours saved'); bookingSettingsView();
  });
}

// ---------- CMS: home page copy ----------
const CONTENT_FIELDS = [
  ['Top bar', [['announce', 'Announcement bar']]],
  ['Hero', [['heroTag', 'Tagline (wrap words in <em>…</em> to make them gold)'], ['heroText', 'Intro paragraph', true]]],
  ['Manifesto', [['manifesto', 'Big statement under the hero', true]]],
  ['Shop section', [['shopTitle', 'Title'], ['shopText', 'Text', true]]],
  ['Jodi edit', [['jodiTitle', 'Title'], ['jodiText', 'Text', true]]],
  ['Story', [['storyTitle', 'Title'], ['storyText1', 'First paragraph', true], ['storyText2', 'Second paragraph', true]]],
  ['Promises', [1, 2, 3, 4].flatMap((i) => [[`promise${i}Title`, `Promise ${i} title`], [`promise${i}Text`, `Promise ${i} text`]])],
  ['Newsletter', [['joinTitle', 'Title'], ['joinText', 'Text', true]]],
  ['Footer and contact', [['footerAbout', 'About line', true], ['contactEmail', 'Contact email'], ['contactPhone', 'Contact phone']]]
];
views.content = async () => {
  const { content } = await api('/admin/settings');
  main.innerHTML = head('Home page', 'Edit the words on the shop’s home page. Changes go live when you save.', `<a class="btn line" href="/" target="_blank" rel="noopener">Preview shop ↗</a>`) + `
  <form id="cms" class="stack">${CONTENT_FIELDS.map(([g, fields]) => `<div class="panel"><h3>${g}</h3>${fields.map(([k, l, long]) => `<label>${esc(l)}${long ? `<textarea name="${k}" rows="3">${esc(content?.[k] || '')}</textarea>` : `<input name="${k}" value="${esc(content?.[k] || '')}">`}</label>`).join('')}</div>`).join('')}
  <div><button class="btn gold" type="submit">Save home page</button></div></form>`;
  $('#cms').onsubmit = guard(async (e) => { e.preventDefault(); await api('/admin/settings/content', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); toast('Home page saved'); });
};

// ---------- CMS: pages ----------
views.pages = async (slug) => {
  const list = await api('/admin/pages');
  if (slug) {
    const p = slug === 'new' ? { title: '', body: '', published: true, sort: list.length + 1 } : list.find((x) => x.slug === slug);
    if (!p) throw new Error('Page not found.');
    main.innerHTML = head(slug === 'new' ? 'New page' : esc(p.title), slug === 'new' ? 'Pages show in the shop footer under Help.' : `Address: ${esc(p.slug)}`, `<a class="btn line" href="#pages">← Pages</a>`) + `
    <form id="pgf" class="panel"><label>Title<input name="title" value="${esc(p.title)}" required></label>
      <label>Text (leave a blank line between paragraphs)<textarea name="body" rows="14">${esc(p.body)}</textarea></label>
      <div class="grid2"><label>Order<input name="sort" type="number" value="${p.sort}"></label><label class="chk" style="align-self:end"><input type="checkbox" name="published" ${p.published ? 'checked' : ''}> Published</label></div>
      <div class="tools"><button class="btn gold" type="submit">Save page</button>${slug !== 'new' ? '<button class="btn danger" type="button" id="delPg">Delete page</button>' : ''}</div></form>`;
    $('#pgf').onsubmit = guard(async (e) => {
      e.preventDefault(); const f = e.target;
      const body = { title: f.title.value.trim(), body: f.body.value, sort: Number(f.sort.value), published: f.published.checked };
      const r = await api('/admin/pages' + (slug === 'new' ? '' : '/' + encodeURIComponent(slug)), { method: slug === 'new' ? 'POST' : 'PATCH', body });
      toast('Page saved'); location.hash = '#pages/' + encodeURIComponent(r.slug);
    });
    if ($('#delPg')) $('#delPg').onclick = guard(async () => { if (!confirm('Delete this page?')) return; await api('/admin/pages/' + encodeURIComponent(slug), { method: 'DELETE' }); toast('Page deleted'); location.hash = '#pages'; });
    return;
  }
  main.innerHTML = head('Pages', 'Shipping, returns, size guide and other help pages linked from the shop footer.', '<a class="btn gold" href="#pages/new">New page</a>') + `
  <table class="tbl"><thead><tr><th>Title</th><th>Address</th><th>Updated</th><th>Status</th></tr></thead><tbody>
  ${list.map((p) => `<tr class="click" data-href="#pages/${encodeURIComponent(p.slug)}"><td><b>${esc(p.title)}</b></td><td>${esc(p.slug)}</td><td>${date(p.updatedAt)}</td><td>${p.published ? pill('delivered', 'Published') : pill('off', 'Draft')}</td></tr>`).join('')}
  </tbody></table>`;
};

// ---------- subscribers ----------
views.subscribers = async () => {
  const list = await api('/admin/subscribers');
  main.innerHTML = head('Subscribers', `${list.length} people joined the Ambara circle.`, list.length ? '<button class="btn line" id="csv" type="button">Download CSV</button>' : '') + `
  <table class="tbl"><thead><tr><th>Email</th><th>Joined</th></tr></thead><tbody>${list.map((s) => `<tr><td>${esc(s.email)}</td><td>${date(s.created_at)}</td></tr>`).join('') || '<tr><td colspan="2" class="muted">No subscribers yet.</td></tr>'}</tbody></table>`;
  if ($('#csv')) $('#csv').onclick = () => {
    const blob = new Blob(['email,joined\n' + list.map((s) => `${s.email},${s.created_at}`).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ambara-subscribers.csv'; a.click();
  };
};

// ---------- payments ----------
views.payments = async () => {
  const { payments: p } = await api('/admin/settings');
  const rz = p.razorpay || {};
  main.innerHTML = head('Payments', 'Cash on delivery is always on while no online gateway is live.') + `
  <div class="callout ${p.live.razorpay ? 'ok' : ''}" style="margin-bottom:16px">Customers can pay with: <b>${p.live.methods.map((m) => (m === 'cod' ? 'Cash on delivery' : 'Razorpay (online)')).join(' and ')}</b>.</div>
  <form id="payf" class="grid2" novalidate>
    <div class="panel"><h3>Razorpay ${rz.enabled && p.live.razorpay ? pill('delivered', rz.mode === 'live' ? 'Live' : 'Test mode') : pill('off', 'Off')}</h3>
      <p class="note">UPI, cards, net banking and wallets for India. Get your keys in the Razorpay dashboard under Account &amp; Settings → API Keys. Use test keys (rzp_test_…) first.</p>
      <label>Key id<input name="keyId" value="${esc(rz.keyId || '')}" placeholder="rzp_test_xxxxxxxxxxxx" autocomplete="off"></label>
      <label>Key secret<input name="keySecret" type="password" placeholder="${rz.hasSecret ? 'Saved. Type a new one to replace it.' : 'Paste the key secret'}" autocomplete="new-password"></label>
      <label class="chk"><input type="checkbox" name="rzOn" ${rz.enabled ? 'checked' : ''}> Take online payments with Razorpay</label>
      <p class="note">The secret stays on the server and is never sent to the browser.</p>
    </div>
    <div class="panel"><h3>Cash on delivery</h3>
      <label class="chk"><input type="checkbox" name="codOn" ${p.cod?.enabled !== false ? 'checked' : ''}> Offer cash on delivery next to online payment</label>
      <p class="note">If Razorpay is off or not set up, cash on delivery is used automatically, even if this box is unticked.</p>
    </div>
    <div><button class="btn gold" type="submit">Save payment settings</button></div>
  </form>`;
  $('#payf').onsubmit = guard(async (e) => {
    e.preventDefault(); const f = e.target;
    const r = await api('/admin/settings/payments', { method: 'PUT', body: { cod: { enabled: f.codOn.checked }, razorpay: { enabled: f.rzOn.checked, keyId: f.keyId.value.trim(), keySecret: f.keySecret.value.trim() } } });
    toast('Payment settings saved'); route();
    return r;
  });
};

// ---------- notifications ----------
views.notifications = async () => {
  const c = await api('/admin/settings/notifications');
  const e = c.email, s = c.sms, p = c.push;
  const sec = (has) => (has ? 'Saved. Type a new one to replace it.' : '');
  const chans = ['email', 'sms', 'push'];
  main.innerHTML = head('Notifications', 'Customers get a message when they place an order and each time its status changes. Every message also shows in the app and on their account page.') + `
  <form id="ntf" class="stack" novalidate autocomplete="off">
  <div class="grid2">
    <div class="panel"><h3>Email ${e.enabled ? pill('delivered', 'On') : e.envFallback ? pill('placed', 'Server default') : pill('off', 'Off')}</h3>
      <p class="note">Any SMTP service works: Gmail or Google Workspace (smtp.gmail.com, port 465, an app password), Zoho, Amazon SES, Brevo, SendGrid.</p>
      <div class="grid2"><label>SMTP host<input name="eHost" value="${esc(e.host)}" placeholder="smtp.gmail.com"></label><label>Port<input name="ePort" type="number" value="${esc(e.port)}"></label></div>
      <label class="chk"><input type="checkbox" name="eSecure" ${e.secure ? 'checked' : ''}> Use SSL (port 465)</label>
      <div class="grid2"><label>Username<input name="eUser" value="${esc(e.user)}" autocomplete="off"></label><label>Password<input name="ePass" type="password" placeholder="${sec(e.hasPass)}" autocomplete="new-password"></label></div>
      <label>Send from<input name="eFrom" value="${esc(e.from)}" placeholder="Ambara &lt;care@ambarafashion.com&gt;"></label>
      <label class="chk"><input type="checkbox" name="eOn" ${e.enabled ? 'checked' : ''}> Send emails with these settings</label>
      <div class="tools"><input name="eTest" type="email" placeholder="Send a test to (empty = you)"><button class="btn line" type="button" data-test="email">Send test</button></div>
    </div>
    <div class="panel"><h3>SMS ${s.enabled ? pill('delivered', 'On') : pill('off', 'Off')}</h3>
      <label>Provider<select name="sProv">${[['msg91', 'MSG91 (India, DLT template)'], ['fast2sms', 'Fast2SMS (India)'], ['twilio', 'Twilio (worldwide)']].map(([v, l]) => `<option value="${v}" ${s.provider === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div data-prov="msg91"><p class="note">In India, SMS needs a DLT-registered template. Create a Flow in MSG91 with the variables ##name##, ##order##, ##status## and ##link##, and paste its id.</p>
        <label>Auth key<input name="mKey" type="password" placeholder="${sec(s.msg91.hasAuthKey)}" autocomplete="new-password"></label><label>Flow (template) id<input name="mTpl" value="${esc(s.msg91.templateId)}"></label></div>
      <div data-prov="fast2sms"><p class="note">Quick SMS route: no DLT template needed, a little more per message.</p><label>API key<input name="fKey" type="password" placeholder="${sec(s.fast2sms.hasApiKey)}" autocomplete="new-password"></label></div>
      <div data-prov="twilio"><div class="grid2"><label>Account SID<input name="tSid" value="${esc(s.twilio.accountSid)}"></label><label>Auth token<input name="tTok" type="password" placeholder="${sec(s.twilio.hasAuthToken)}" autocomplete="new-password"></label></div><label>From number<input name="tFrom" value="${esc(s.twilio.from)}" placeholder="+1…"></label></div>
      <label class="chk"><input type="checkbox" name="sOn" ${s.enabled ? 'checked' : ''}> Send SMS</label>
      <div class="tools"><input name="sTest" type="tel" placeholder="Test number, e.g. 98xxxxxxxx"><button class="btn line" type="button" data-test="sms">Send test</button></div>
    </div>
    <div class="panel"><h3>App push ${p.enabled ? pill('delivered', 'On') : pill('off', 'Off')}</h3>
      <p class="note">Push to the Ambara app uses Firebase Cloud Messaging (free). In the Firebase console: Project settings → Service accounts → Generate new private key, and upload that JSON file here. ${p.devices} phone(s) registered so far.</p>
      ${p.hasServiceAccount ? `<p>Project <b>${esc(p.projectId)}</b><br><small class="muted">${esc(p.clientEmail)}</small> <button class="lnk" type="button" id="clearSa">Remove</button></p>` : ''}
      <label>Service account JSON<input name="pFile" type="file" accept="application/json,.json"></label>
      <label class="chk"><input type="checkbox" name="pOn" ${p.enabled ? 'checked' : ''}> Send push notifications</label>
      <div class="tools"><input name="pTest" type="email" placeholder="App account email (empty = you)"><button class="btn line" type="button" data-test="push">Send test to phone</button></div>
    </div>
    <div class="panel"><h3>Alerts for you</h3>
      <label>Email me new orders at<input name="aEmail" type="email" value="${esc(c.adminAlerts.email)}" placeholder="orders@ambarafashion.com"></label>
      <label class="chk"><input type="checkbox" name="aOn" ${c.adminAlerts.onPlaced ? 'checked' : ''}> Email me when an order is placed</label>
    </div>
  </div>
  <div class="panel"><h3>What to send, and when</h3>
    <div class="wrapx"><table class="tbl"><thead><tr><th>When the order is…</th>${chans.map((x) => `<th>${x === 'sms' ? 'SMS' : x === 'push' ? 'App push' : 'Email'}</th>`).join('')}</tr></thead><tbody>
    ${Object.entries(c.events).map(([ev, v]) => `<tr><td>${esc(c.eventLabels[ev] || ev)}</td>${chans.map((x) => `<td><input type="checkbox" data-ev="${ev}" data-ch="${x}" ${v[x] ? 'checked' : ''}></td>`).join('')}</tr>`).join('')}
    </tbody></table></div>
  </div>
  <div><button class="btn gold" type="submit">Save notification settings</button></div>
  </form>`;
  const f = $('#ntf');
  const prov = () => $$('[data-prov]', f).forEach((d) => (d.hidden = d.dataset.prov !== f.sProv.value));
  f.sProv.onchange = prov; prov();
  let sa = null, clearSa = false;
  f.pFile.onchange = async () => { const file = f.pFile.files[0]; sa = file ? await file.text() : null; };
  if ($('#clearSa')) $('#clearSa').onclick = () => { clearSa = true; $('#clearSa').closest('p').innerHTML = '<span class="muted">Will be removed when you save.</span>'; };
  const body = () => ({
    email: { enabled: f.eOn.checked, host: f.eHost.value.trim(), port: Number(f.ePort.value) || 587, secure: f.eSecure.checked, user: f.eUser.value.trim(), pass: f.ePass.value, from: f.eFrom.value.trim() },
    sms: { enabled: f.sOn.checked, provider: f.sProv.value, msg91: { authKey: f.mKey.value.trim(), templateId: f.mTpl.value.trim() }, fast2sms: { apiKey: f.fKey.value.trim() }, twilio: { accountSid: f.tSid.value.trim(), authToken: f.tTok.value.trim(), from: f.tFrom.value.trim() } },
    push: { enabled: f.pOn.checked, serviceAccount: sa || undefined, clearServiceAccount: clearSa },
    adminAlerts: { email: f.aEmail.value.trim(), onPlaced: f.aOn.checked },
    events: $$('[data-ev]', f).reduce((a, i) => { (a[i.dataset.ev] ||= {})[i.dataset.ch] = i.checked; return a; }, {})
  });
  f.onsubmit = guard(async (ev) => { ev.preventDefault(); await api('/admin/settings/notifications', { method: 'PUT', body: body() }); toast('Notification settings saved'); route(); });
  $$('[data-test]', f).forEach((b) => (b.onclick = guard(async () => {
    const ch = b.dataset.test;
    await api('/admin/settings/notifications', { method: 'PUT', body: body() });
    await api('/admin/settings/notifications/test', { method: 'POST', body: { channel: ch, to: ch === 'email' ? f.eTest.value.trim() : ch === 'sms' ? f.sTest.value.trim() : f.pTest.value.trim() } });
    toast('Test sent. Settings saved too.');
  })));
};

// ---------- AI photo try-on ----------
views.tryon = async () => {
  const [c, products] = await Promise.all([api('/admin/settings/tryon'), api('/products')]);
  const sec = (has) => (has ? 'Saved. Type a new one to replace it.' : 'Paste the API key');
  main.innerHTML = head('AI try-on', 'Customers upload a photo in the app and get a picture of themselves wearing the piece, made by AI. Each picture is a paid call to the service you choose here.') + `
  <form id="tof" class="stack" novalidate autocomplete="off">
  <div class="grid2">
    <div class="panel"><h3>Service ${c.ready ? pill('delivered', 'On') : pill('off', 'Off')}</h3>
      <label>Which AI makes the picture<select name="prov">${[['off', 'Off (app shows the simple photo overlay)'], ['gemini', 'Google Gemini image'], ['fashn', 'FASHN try-on (via fal.ai)']].map(([v, l]) => `<option value="${v}" ${c.provider === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div data-prov="gemini"><p class="note">Create a key at aistudio.google.com → Get API key, on a Google Cloud project with billing turned on (paid keys are not used to train Google's models). Handles a full lehenga, choli and dupatta well.</p>
        <label>Google AI Studio API key<input name="gKey" type="password" placeholder="${sec(c.gemini.hasApiKey)}" autocomplete="new-password"></label>
        <label>Model<input name="gModel" value="${esc(c.gemini.model)}"></label></div>
      <div data-prov="fashn"><p class="note">Create a key at fal.ai → Dashboard → Keys, and add credit. A model made only for try-on; keeps the garment's detail sharp.</p>
        <label>fal.ai API key<input name="fKey" type="password" placeholder="${sec(c.fashn.hasApiKey)}" autocomplete="new-password"></label>
        <label>Quality<select name="fMode">${['performance', 'balanced', 'quality'].map((m) => `<option ${c.fashn.mode === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label></div>
    </div>
    <div class="panel"><h3>Limits</h3>
      <p class="note">Limits keep the bill under control. Admins have no per-person limit, so you can test.</p>
      <div class="grid2"><label>Pictures per customer per day<input name="perCust" type="number" min="0" max="100" value="${c.perCustomerDaily}"></label>
      <label>Pictures for everyone per day<input name="total" type="number" min="0" max="10000" value="${c.totalDaily}"></label></div>
      <p>Last 24 hours: <b>${c.today.ok}</b> made, <b>${c.today.failed}</b> failed.${c.today.lastError ? `<br><small class="muted">Last error: ${esc(c.today.lastError)}</small>` : ''}</p>
    </div>
  </div>
  <div><button class="btn gold" type="submit">Save AI try-on settings</button></div>
  </form>
  <div class="panel"><h3>Try it yourself</h3>
    <p class="note">Saves the settings above, then makes one picture from your photo. Use a clear, full-length photo, standing straight, in good light.</p>
    <div class="grid2"><label>Your photo<input id="toPhoto" type="file" accept="image/*"></label>
    <label>Piece<select id="toPiece">${products.filter((p) => p.kind !== 'pair').map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label></div>
    <div class="tools"><button class="btn line" type="button" id="toRun">Make the picture</button><span id="toStatus" class="muted"></span></div>
    <div id="toOut" style="display:flex;gap:12px;flex-wrap:wrap"></div>
  </div>`;
  const f = $('#tof');
  const prov = () => $$('[data-prov]', f).forEach((d) => (d.hidden = d.dataset.prov !== f.prov.value));
  f.prov.onchange = prov; prov();
  const body = () => ({
    provider: f.prov.value,
    gemini: { apiKey: f.gKey.value.trim(), model: f.gModel.value.trim() },
    fashn: { apiKey: f.fKey.value.trim(), mode: f.fMode.value },
    perCustomerDaily: Number(f.perCust.value), totalDaily: Number(f.total.value)
  });
  const save = () => api('/admin/settings/tryon', { method: 'PUT', body: body() });
  f.onsubmit = guard(async (ev) => { ev.preventDefault(); await save(); toast('AI try-on settings saved'); route(); });
  // Shrink the photo in the browser first, as the app does, so uploads stay small.
  const shrink = (file) => new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1400 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      ok(cv.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => no(new Error('That file is not a photo.'));
    img.src = URL.createObjectURL(file);
  });
  $('#toRun').onclick = guard(async () => {
    const file = $('#toPhoto').files[0];
    if (!file) throw new Error('Choose your photo first.');
    await save();
    const st = $('#toStatus'), out = $('#toOut');
    const photo = await shrink(file);
    st.textContent = 'Making the picture… this takes 10 to 40 seconds.';
    const t0 = Date.now();
    try {
      const r = await api('/tryon/photo', { method: 'POST', body: { image: photo.split(',')[1], productId: $('#toPiece').value } });
      const src = r.url || `data:${r.mime || 'image/png'};base64,${r.image}`;
      out.innerHTML = `<figure><img src="${photo}" alt="Your photo" style="height:420px;border-radius:4px"><figcaption class="muted">Before</figcaption></figure><figure><img src="${esc(src)}" alt="AI try-on" style="height:420px;border-radius:4px"><figcaption class="muted">After, ${Math.round((Date.now() - t0) / 1000)} s</figcaption></figure>`;
    } finally { st.textContent = ''; }
  });
};

// ---------- currencies ----------
views.currencies = async () => {
  const { currencies: c } = await api('/admin/settings');
  let list = c.list.map((x) => ({ ...x }));
  const draw = () => {
    main.innerHTML = head('Currencies', 'Prices are stored in Indian rupees. Shoppers can switch the currency they see; orders are charged in rupees.') + `
    <form id="curf" class="stack"><div class="wrapx"><table class="tbl"><thead><tr><th>Code</th><th>Symbol</th><th>1 INR =</th><th>Example: ₹1,00,000</th><th>On</th><th>Default</th><th></th></tr></thead><tbody>
    ${list.map((x, i) => `<tr data-i="${i}"><td style="width:90px"><input name="code" value="${esc(x.code)}" maxlength="3" ${x.code === 'INR' ? 'readonly' : ''}></td><td style="width:90px"><input name="symbol" value="${esc(x.symbol)}"></td><td style="width:150px"><input name="rate" type="number" step="any" min="0" value="${x.rate}" ${x.code === 'INR' ? 'readonly' : ''}></td><td>${money(100000, x.code, x.rate)}</td><td><input type="checkbox" name="enabled" ${x.enabled ? 'checked' : ''} ${x.code === 'INR' ? 'disabled' : ''}></td><td><input type="radio" name="def" value="${esc(x.code)}" ${c.default === x.code ? 'checked' : ''}></td><td>${x.code === 'INR' ? '' : '<button class="lnk" type="button" data-rm>Remove</button>'}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="tools"><button class="btn line" type="button" id="addCur">Add currency</button><button class="btn gold" type="submit">Save currencies</button></div>
    <p class="note">Update the rates now and then; they are not fetched automatically.</p></form>`;
    const read = () => { list = $$('tr[data-i]', main).map((tr) => ({ code: tr.querySelector('[name=code]').value.trim().toUpperCase(), symbol: tr.querySelector('[name=symbol]').value, rate: Number(tr.querySelector('[name=rate]').value), enabled: tr.querySelector('[name=enabled]').checked || tr.querySelector('[name=code]').value === 'INR', locale: 'en' })); };
    $$('[data-rm]', main).forEach((b) => (b.onclick = () => { read(); list.splice(+b.closest('tr').dataset.i, 1); draw(); }));
    $('#addCur').onclick = () => { read(); list.push({ code: '', symbol: '', rate: 0, enabled: true }); draw(); };
    $('#curf').onsubmit = guard(async (e) => {
      e.preventDefault(); read();
      await api('/admin/settings/currencies', { method: 'PUT', body: { default: (new FormData(e.target).get('def')) || 'INR', list } });
      toast('Currencies saved'); route();
    });
  };
  draw();
};

start();
})();
