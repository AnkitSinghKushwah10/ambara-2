import express from 'express';
import cors from 'cors';
import { readFile, mkdir } from 'node:fs/promises';
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { sendMail } from './mail.js';
import { notifyLater } from './notify.js';
import { seed } from './seed.js';
import { adminRouter, UPLOAD_DIR } from './admin.js';
import { appointmentsRouter, adminAppointmentsRouter } from './appointments.js';
import { tryOnRouter, tryOnReady, getTryOnSettings, aiTryOnReady } from './tryon.js';
import {
  db, wrap, HttpError, auth, hashPassword, checkPassword, sign, publicUser, getSetting, razorpayReady, paymentMethods,
  EMAIL, str, cleanAddress, toProduct, loadOrder, orderNumber, JWT_SECRET
} from './lib.js';

const PORT = Number(process.env.PORT || 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const APP_URL = (process.env.APP_URL || 'http://localhost:8080').replace(/\/$/, '');

if (process.env.NODE_ENV === 'production' && JWT_SECRET === 'dev-only-secret-change-me') {
  console.error('Set JWT_SECRET in production.');
  process.exit(1);
}

async function readCart(userId) {
  const { rows } = await db.query(
    `SELECT c.product_id AS id, c.size, c.qty, p.name, p.price, p.image
       FROM cart_items c JOIN products p ON p.id = c.product_id
      WHERE c.user_id = $1 AND p.active ORDER BY c.added_at`,
    [userId]
  );
  return rows;
}

const app = express();
app.set('trust proxy', true);
app.use(cors({ origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',') }));
app.use('/api/admin/uploads', express.json({ limit: '12mb' }));
app.use('/api/tryon', express.json({ limit: '12mb' }));
app.use(express.json({ limit: '200kb' }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

app.get('/api/health', wrap(async (_req, res) => {
  await db.query('SELECT 1');
  res.json({ ok: true });
}));

// ---------- public: site content, catalogue, CMS pages ----------
app.get('/api/site', wrap(async (_req, res) => {
  const [content, currencies, payments, { rows: categories }, { rows: pages }, tryon] = await Promise.all([
    getSetting('content'), getSetting('currencies'), getSetting('payments'),
    db.query('SELECT name, slug, in_nav AS "inNav" FROM categories WHERE active ORDER BY sort, name'),
    db.query('SELECT slug, title FROM pages WHERE published ORDER BY sort, title'),
    getTryOnSettings()
  ]);
  res.json({
    content: content || {},
    categories,
    pages,
    currencies: {
      default: currencies?.default || 'INR',
      list: (currencies?.list || []).filter((c) => c.enabled).map(({ code, symbol, rate, locale }) => ({ code, symbol, rate, locale }))
    },
    payments: {
      methods: paymentMethods(payments),
      razorpayKeyId: razorpayReady(payments) ? payments.razorpay.keyId : null
    },
    features: { tryOn360: tryOnReady(), tryOnAI: aiTryOnReady(tryon) }
  });
}));

app.get('/api/pages/:slug', wrap(async (req, res) => {
  const { rows } = await db.query('SELECT slug, title, body, updated_at AS "updatedAt" FROM pages WHERE slug = $1 AND published', [req.params.slug]);
  if (!rows[0]) throw new HttpError(404, 'Page not found.');
  res.json(rows[0]);
}));

app.get('/api/products', wrap(async (req, res) => {
  const where = ['p.active', '(c.active IS NOT FALSE)'];
  const args = [];
  if (req.query.kind) { args.push(req.query.kind); where.push(`p.kind = $${args.length}`); }
  if (req.query.category) { args.push(req.query.category); where.push(`p.category = $${args.length}`); }
  if (req.query.town) { args.push(`${req.query.town}%`); where.push(`p.town ILIKE $${args.length}`); }
  if (req.query.bridal === 'true') where.push('p.bridal');
  const { rows } = await db.query(
    `SELECT p.* FROM products p LEFT JOIN categories c ON c.name = p.category WHERE ${where.join(' AND ')} ORDER BY p.sort, p.name`, args);
  res.json(rows.map(toProduct));
}));

app.get('/api/products/:id', wrap(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM products WHERE id = $1 AND active', [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Product not found.');
  res.json(toProduct(rows[0]));
}));

app.post('/api/subscribe', wrap(async (req, res) => {
  const email = str(req.body?.email).toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  await db.query('INSERT INTO subscribers (email) VALUES ($1) ON CONFLICT DO NOTHING', [email]);
  res.status(201).json({ ok: true });
}));

// ---------- accounts ----------
app.post('/api/auth/signup', wrap(async (req, res) => {
  const name = str(req.body?.name, 120);
  const email = str(req.body?.email).toLowerCase();
  const password = String(req.body?.password || '');
  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (!EMAIL.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (password.length < 8) throw new HttpError(400, 'Use at least 8 characters for your password.');
  const { rows } = await db.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING *',
    [name, email, await hashPassword(password)]
  );
  if (!rows[0]) throw new HttpError(409, 'An account with this email already exists. Try signing in.');
  res.status(201).json({ token: sign(rows[0]), user: publicUser(rows[0]) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const email = str(req.body?.email).toLowerCase();
  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  const u = rows[0];
  if (!u || !(await checkPassword(String(req.body?.password || ''), u.password_hash))) {
    throw new HttpError(401, 'That email and password do not match.');
  }
  if (u.disabled) throw new HttpError(403, 'This account has been disabled. Please contact us.');
  res.json({ token: sign(u), user: publicUser(u) });
}));

// Forgot password: always answers the same way, so it never reveals who has an account.
app.post('/api/auth/forgot', wrap(async (req, res) => {
  const email = str(req.body?.email).toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  const { rows: [u] } = await db.query('SELECT * FROM users WHERE email = $1 AND NOT disabled', [email]);
  if (u) {
    const { rows: [{ n }] } = await db.query(
      "SELECT count(*)::int AS n FROM password_resets WHERE user_id = $1 AND created_at > now() - interval '1 hour'", [u.id]);
    if (n < 5) {
      const token = randomBytes(32).toString('base64url');
      await db.query("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')",
        [createHash('sha256').update(token).digest('hex'), u.id]);
      const link = `${APP_URL}/reset?token=${token}`;
      await sendMail({
        to: u.email,
        subject: 'Reset your Ambara password',
        text: `Namaste ${u.name},\n\nUse this link to choose a new password. It works once and expires in 1 hour.\n\n${link}\n\nIf you did not ask for this, you can ignore this email.\n\nThe Ambara atelier`,
        html: `<div style="font-family:Georgia,serif;max-width:520px;margin:auto;padding:24px;color:#17151f"><p style="letter-spacing:.4em;font-size:20px;margin:0 0 20px">AMBARA</p><p>Namaste ${u.name.replace(/[<>&]/g, '')},</p><p>Use the button below to choose a new password. It works once and expires in 1 hour.</p><p><a href="${link}" style="display:inline-block;background:#14122a;color:#f4f3f0;padding:12px 22px;text-decoration:none;letter-spacing:.1em">RESET PASSWORD</a></p><p style="color:#6b6774;font-size:13px">If you did not ask for this, you can ignore this email.</p></div>`
      }).catch((e) => console.error('Reset email failed', e.message));
    }
  }
  res.json({ ok: true, message: 'If that email has an account, a reset link is on its way.' });
}));

app.post('/api/auth/reset', wrap(async (req, res) => {
  const token = str(req.body?.token, 200), password = String(req.body?.password || '');
  if (password.length < 8) throw new HttpError(400, 'Use at least 8 characters for your new password.');
  const hash = createHash('sha256').update(token).digest('hex');
  const { rows: [r] } = await db.query(
    'UPDATE password_resets SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id', [hash]);
  if (!r) throw new HttpError(400, 'This reset link has expired or was already used. Ask for a new one.');
  const { rows: [u] } = await db.query('UPDATE users SET password_hash = $2 WHERE id = $1 RETURNING *', [r.user_id, await hashPassword(password)]);
  await db.query('UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [r.user_id]);
  res.json({ token: sign(u), user: publicUser(u) });
}));

app.get('/api/me', auth, (req, res) => res.json(publicUser(req.user)));

app.patch('/api/me', auth, wrap(async (req, res) => {
  const name = str(req.body?.name ?? req.user.name, 120);
  const phone = str(req.body?.phone ?? req.user.phone, 30);
  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (phone && !/^[+\d][\d\s-]{7,16}$/.test(phone)) throw new HttpError(400, 'Please enter a valid phone number.');
  const { rows } = await db.query('UPDATE users SET name = $1, phone = $2 WHERE id = $3 RETURNING *', [name, phone || null, req.user.id]);
  res.json(publicUser(rows[0]));
}));

app.post('/api/me/password', auth, wrap(async (req, res) => {
  const next = String(req.body?.next || '');
  if (!(await checkPassword(String(req.body?.current || ''), req.user.password_hash))) throw new HttpError(400, 'Your current password is not right.');
  if (next.length < 8) throw new HttpError(400, 'Use at least 8 characters for your new password.');
  await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(next), req.user.id]);
  res.json({ ok: true });
}));

// Delete my account. Orders stay for the shop's records, but carry no personal data.
app.delete('/api/me', auth, wrap(async (req, res) => {
  if (req.user.role === 'admin') throw new HttpError(400, 'Admin accounts cannot be deleted from the app.');
  if (!(await checkPassword(String(req.body?.password || ''), req.user.password_hash))) throw new HttpError(400, 'Your password is not right.');
  const id = req.user.id;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM addresses WHERE user_id = $1', [id]);
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [id]);
    await client.query('DELETE FROM password_resets WHERE user_id = $1', [id]);
    await client.query('DELETE FROM appointments WHERE user_id = $1', [id]);
    await client.query('DELETE FROM subscribers WHERE lower(email) = lower($1)', [req.user.email]);
    await client.query(`UPDATE orders SET ship_name = 'Deleted customer', ship_phone = NULL, ship_address = NULL,
         shipping = CASE WHEN shipping IS NULL THEN NULL ELSE jsonb_build_object('name', 'Deleted customer', 'city', shipping->>'city', 'country', shipping->>'country') END,
         billing  = CASE WHEN billing  IS NULL THEN NULL ELSE jsonb_build_object('name', 'Deleted customer', 'city', billing->>'city',  'country', billing->>'country') END
       WHERE user_id = $1`, [id]);
    await client.query(
      `UPDATE users SET name = 'Deleted user', email = $2, phone = NULL, disabled = TRUE, password_hash = $3 WHERE id = $1`,
      [id, `deleted-${id}@ambara.invalid`, await hashPassword(randomBytes(32).toString('hex'))]);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  res.json({ ok: true });
}));

// Saved addresses
const addrCols = 'id, label, name, phone, line1, line2, city, state, pin, country, is_default AS "isDefault"';
app.get('/api/addresses', auth, wrap(async (req, res) => {
  const { rows } = await db.query(`SELECT ${addrCols} FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC`, [req.user.id]);
  res.json(rows);
}));
async function saveAddress(userId, a, isDefault, id = null) {
  if (isDefault) await db.query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1', [userId]);
  const { rows: [{ n }] } = await db.query('SELECT count(*)::int AS n FROM addresses WHERE user_id = $1', [userId]);
  const def = isDefault || n === 0;
  if (id) {
    const { rows } = await db.query(
      `UPDATE addresses SET label=$3, name=$4, phone=$5, line1=$6, line2=$7, city=$8, state=$9, pin=$10, country=$11, is_default = is_default OR $12
        WHERE id = $1 AND user_id = $2 RETURNING ${addrCols}`,
      [id, userId, a.label || null, a.name, a.phone, a.line1, a.line2, a.city, a.state, a.pin, a.country, !!isDefault]);
    if (!rows[0]) throw new HttpError(404, 'Address not found.');
    return rows[0];
  }
  const { rows } = await db.query(
    `INSERT INTO addresses (user_id, label, name, phone, line1, line2, city, state, pin, country, is_default)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING ${addrCols}`,
    [userId, a.label || null, a.name, a.phone, a.line1, a.line2, a.city, a.state, a.pin, a.country, def]);
  return rows[0];
}
app.post('/api/addresses', auth, wrap(async (req, res) => {
  const a = { ...cleanAddress(req.body), label: str(req.body?.label, 40) };
  res.status(201).json(await saveAddress(req.user.id, a, !!req.body?.isDefault));
}));
app.patch('/api/addresses/:id', auth, wrap(async (req, res) => {
  const a = { ...cleanAddress(req.body), label: str(req.body?.label, 40) };
  res.json(await saveAddress(req.user.id, a, !!req.body?.isDefault, Number(req.params.id)));
}));
app.delete('/api/addresses/:id', auth, wrap(async (req, res) => {
  await db.query('DELETE FROM addresses WHERE id = $1 AND user_id = $2', [Number(req.params.id), req.user.id]);
  res.json({ ok: true });
}));

// ---------- bag ----------
app.get('/api/cart', auth, wrap(async (req, res) => res.json(await readCart(req.user.id))));

app.put('/api/cart', auth, wrap(async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : null;
  if (!items) throw new HttpError(400, 'Send { items: [...] }.');
  const clean = [];
  for (const it of items.slice(0, 100)) {
    const id = String(it.id || ''), size = String(it.size || ''), qty = Math.floor(Number(it.qty));
    if (!id || !size || !(qty > 0)) continue;
    const ex = clean.find((c) => c.id === id && c.size === size);
    ex ? (ex.qty = Math.min(20, ex.qty + qty)) : clean.push({ id, size, qty: Math.min(20, qty) });
  }
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    for (const c of clean) {
      await client.query(
        `INSERT INTO cart_items (user_id, product_id, size, qty)
         SELECT $1, id, $3, $4 FROM products WHERE id = $2 AND active AND $3 = ANY(sizes)`,
        [req.user.id, c.id, c.size, c.qty]);
    }
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  res.json(await readCart(req.user.id));
}));

// ---------- orders + payments ----------
async function razorpayCreateOrder(rp, amountPaise, receipt) {
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`${rp.keyId}:${rp.keySecret}`).toString('base64') },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error('Razorpay order failed', r.status, j);
    throw new HttpError(502, 'Online payment is not available right now. Please choose cash on delivery or try again.');
  }
  return j;
}

app.post('/api/orders', auth, wrap(async (req, res) => {
  const shipping = cleanAddress(req.body?.shipping, 'delivery address');
  const billing = req.body?.billingSameAsShipping === false ? cleanAddress(req.body?.billing, 'billing address') : shipping;
  const [payments, currencies] = await Promise.all([getSetting('payments'), getSetting('currencies')]);
  const methods = paymentMethods(payments);
  const method = req.body?.paymentMethod || methods[0];
  if (!methods.includes(method)) throw new HttpError(400, 'That payment method is not available.');
  const cur = (currencies?.list || []).find((c) => c.enabled && c.code === (req.body?.currency || currencies?.default || 'INR'))
    || { code: 'INR', rate: 1 };

  const client = await db.connect();
  let order, items;
  try {
    await client.query('BEGIN');
    ({ rows: items } = await client.query(
      `SELECT c.product_id, c.size, c.qty, p.name, p.price, p.image, p.stock
         FROM cart_items c JOIN products p ON p.id = c.product_id
        WHERE c.user_id = $1 AND p.active FOR UPDATE OF c`, [req.user.id]));
    if (!items.length) throw new HttpError(400, 'Your bag is empty.');
    const short = items.find((i) => i.stock < i.qty);
    if (short) throw new HttpError(409, `Sorry, ${short.name} has only ${short.stock} left.`);
    const total = items.reduce((a, i) => a + i.qty * i.price, 0);
    const online = method === 'razorpay';
    ({ rows: [order] } = await client.query(
      `INSERT INTO orders (user_id, total, status, shipping, billing, payment_method, payment_status, currency, fx_rate,
                           ship_name, ship_phone, ship_address, ship_city, ship_pin)
       VALUES ($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [req.user.id, total, online ? 'awaiting_payment' : 'placed', shipping, billing, method, cur.code, cur.rate,
        shipping.name, shipping.phone, [shipping.line1, shipping.line2].filter(Boolean).join(', '), shipping.city, shipping.pin]));
    for (const i of items) {
      await client.query('INSERT INTO order_items (order_id, product_id, name, image, size, qty, price) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [order.id, i.product_id, i.name, i.image, i.size, i.qty, i.price]);
      await client.query('UPDATE products SET stock = stock - $2 WHERE id = $1', [i.product_id, i.qty]);
    }
    await client.query('INSERT INTO order_events (order_id, status, note) VALUES ($1,$2,$3)',
      [order.id, order.status, online ? 'Waiting for online payment.' : 'Cash on delivery.']);
    if (!online) await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    if (req.body?.saveAddress) {
      const { rows: [{ n }] } = await client.query(
        'SELECT count(*)::int AS n FROM addresses WHERE user_id = $1 AND line1 = $2 AND pin = $3', [req.user.id, shipping.line1, shipping.pin]);
      if (!n) {
        await client.query(
          `INSERT INTO addresses (user_id, name, phone, line1, line2, city, state, pin, country, is_default)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, NOT EXISTS (SELECT 1 FROM addresses WHERE user_id = $1))`,
          [req.user.id, shipping.name, shipping.phone, shipping.line1, shipping.line2, shipping.city, shipping.state, shipping.pin, shipping.country]);
      }
    }
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }

  const out = await loadOrder(order.id);
  if (method === 'razorpay') {
    try {
      const rp = await razorpayCreateOrder(payments.razorpay, order.total * 100, orderNumber(order.id));
      await db.query('UPDATE orders SET gateway_order_id = $2 WHERE id = $1', [order.id, rp.id]);
      out.razorpay = { keyId: payments.razorpay.keyId, orderId: rp.id, amount: rp.amount, currency: rp.currency };
    } catch (e) {
      await cancelOrder(order.id, 'Online payment could not start.');
      throw e;
    }
  } else notifyLater(order.id, 'placed');
  res.status(201).json(out);
}));

async function cancelOrder(id, note, byAdmin = false) {
  const client = await db.connect();
  let notifyAfter = false;
  try {
    await client.query('BEGIN');
    const { rows: [prev] } = await client.query('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [id]);
    const { rows: [o] } = await client.query("UPDATE orders SET status = 'cancelled', updated_at = now() WHERE id = $1 AND status <> 'cancelled' RETURNING id", [id]);
    // An online payment the customer walked away from was never a placed order: no message for that.
    if (o && prev?.status !== 'awaiting_payment') notifyAfter = true;
    if (o) {
      await client.query('UPDATE products p SET stock = p.stock + i.qty FROM order_items i WHERE i.order_id = $1 AND i.product_id = p.id', [id]);
      await client.query('INSERT INTO order_events (order_id, status, note, by_admin) VALUES ($1,$2,$3,$4)', [id, 'cancelled', note, byAdmin]);
    }
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  if (notifyAfter) notifyLater(id, 'cancelled');
}
export { cancelOrder };

// Razorpay checkout returns these three values; the signature proves the payment is real.
app.post('/api/orders/:id/verify-payment', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const { rows: [o] } = await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [id, req.user.id]);
  if (!o) throw new HttpError(404, 'Order not found.');
  const payments = await getSetting('payments');
  const pid = str(req.body?.razorpay_payment_id), sig = str(req.body?.razorpay_signature);
  const expected = createHmac('sha256', payments?.razorpay?.keySecret || '').update(`${o.gateway_order_id}|${pid}`).digest('hex');
  const ok = sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) throw new HttpError(400, 'We could not confirm this payment. If money left your account, contact us with your order number.');
  if (o.payment_status !== 'paid') {
    await db.query("UPDATE orders SET payment_status = 'paid', payment_ref = $2, status = 'placed', updated_at = now() WHERE id = $1", [id, pid]);
    await db.query("INSERT INTO order_events (order_id, status, note) VALUES ($1, 'placed', 'Paid online.')", [id]);
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    notifyLater(id, 'placed');
  }
  res.json(await loadOrder(id, req.user.id));
}));

app.get('/api/orders', auth, wrap(async (req, res) => {
  const { rows } = await db.query(
    `SELECT o.id, o.status, o.total, o.currency, o.fx_rate, o.created_at, o.payment_method, o.payment_status, o.shipping->>'city' AS city,
            json_agg(json_build_object('id', i.product_id, 'name', i.name, 'image', i.image, 'size', i.size, 'qty', i.qty, 'price', i.price)) AS items
       FROM orders o JOIN order_items i ON i.order_id = o.id
      WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.created_at DESC`, [req.user.id]);
  res.json(rows.map((o) => ({
    id: o.id, number: orderNumber(o.id), status: o.status, total: o.total, currency: o.currency, fxRate: Number(o.fx_rate),
    paymentMethod: o.payment_method, paymentStatus: o.payment_status, city: o.city || o.ship_city, createdAt: o.created_at, items: o.items
  })));
}));

app.get('/api/orders/:id', auth, wrap(async (req, res) => res.json(await loadOrder(Number(req.params.id), req.user.id))));

app.post('/api/orders/:id/cancel', auth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const o = await loadOrder(id, req.user.id);
  if (!['awaiting_payment', 'placed', 'confirmed'].includes(o.status)) throw new HttpError(400, 'This order is already being prepared, so it can no longer be cancelled here. Please contact us.');
  await cancelOrder(id, 'Cancelled by the customer.');
  res.json(await loadOrder(id, req.user.id));
}));

// ---------- appointments and try-on ----------
app.use('/api/appointments', appointmentsRouter());
app.use('/api/tryon', tryOnRouter());

// ---------- notifications (in-app list, push registration) ----------
app.get('/api/notifications', auth, wrap(async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, order_id AS "orderId", event, title, body, link, read_at IS NOT NULL AS read, created_at AS "createdAt"
       FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`, [req.user.id]);
  res.json({ unread: rows.filter((r) => !r.read).length, items: rows });
}));
app.post('/api/notifications/read', auth, wrap(async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : null;
  await db.query(`UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL ${ids ? 'AND id = ANY($2)' : ''}`, ids ? [req.user.id, ids] : [req.user.id]);
  res.json({ ok: true });
}));
app.post('/api/devices', auth, wrap(async (req, res) => {
  const token = str(req.body?.token, 400), platform = str(req.body?.platform, 20);
  if (!token) throw new HttpError(400, 'Send { token }.');
  await db.query(`INSERT INTO device_tokens (token, user_id, platform) VALUES ($1,$2,$3)
                  ON CONFLICT (token) DO UPDATE SET user_id = $2, platform = $3, updated_at = now()`, [token, req.user.id, platform]);
  res.json({ ok: true });
}));
app.delete('/api/devices', auth, wrap(async (req, res) => {
  await db.query('DELETE FROM device_tokens WHERE token = $1 AND user_id = $2', [str(req.body?.token, 400), req.user.id]);
  res.json({ ok: true });
}));

// ---------- admin ----------
app.use('/api/admin/appointments', auth, adminAppointmentsRouter());
app.use('/api/admin', auth, adminRouter({ cancelOrder }));

app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found.')));
app.use((err, _req, res, _next) => {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : err.type === 'entity.too.large' ? 413 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 && !err.status ? 'Something went wrong. Please try again.' : err.message });
});

// ---------- start ----------
async function start() {
  for (let i = 1; ; i++) {
    try { await db.query('SELECT 1'); break; } catch (e) {
      if (i >= 30) throw e;
      console.log(`Waiting for Postgres (${i})...`);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  await db.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  const n = await seed(db, {
    adminEmail: process.env.ADMIN_EMAIL, adminPassword: process.env.ADMIN_PASSWORD,
    demo: process.env.SEED_DEMO === 'true', hashPassword
  });
  console.log(`Schema ready, ${n} seed products checked.`);
  app.listen(PORT, () => console.log(`Ambara API on http://localhost:${PORT}`));
}

start().catch((e) => { console.error(e); process.exit(1); });
