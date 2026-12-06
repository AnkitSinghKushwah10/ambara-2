import express from 'express';
import { writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import {
  db, wrap, HttpError, adminOnly, getSetting, setSetting, razorpayReady, paymentMethods, str, toProduct, loadOrder,
  orderNumber, ORDER_STATUSES, publicUser
} from './lib.js';
import { getTryOnSettings, aiTryOnReady } from './tryon.js';
import { getNotifySettings, notifyLater, notifyOrder, sendEmail, sendSms, sendPush, parseServiceAccount, EVENTS, EVENT_LABELS } from './notify.js';

export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.resolve('uploads');

const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const int = (v, d = 0) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : d);

export function adminRouter({ cancelOrder }) {
  const r = express.Router();
  r.use(adminOnly);

  // ---------- dashboard ----------
  r.get('/stats', wrap(async (_req, res) => {
    const [{ rows: [t] }, { rows: byStatus }, { rows: recent }, { rows: low }, { rows: daily }] = await Promise.all([
      db.query(`SELECT
          COALESCE(SUM(total) FILTER (WHERE status NOT IN ('cancelled','awaiting_payment','returned')), 0)::bigint AS revenue,
          COUNT(*) FILTER (WHERE status NOT IN ('cancelled','awaiting_payment'))::int AS orders,
          COUNT(*) FILTER (WHERE status IN ('placed','confirmed','packed'))::int AS to_ship,
          (SELECT COUNT(*) FROM users WHERE role = 'customer')::int AS customers,
          (SELECT COUNT(*) FROM products WHERE active)::int AS products,
          (SELECT COUNT(*) FROM subscribers)::int AS subscribers,
          (SELECT COUNT(*) FROM appointments WHERE starts_at > now() AND status IN ('booked','confirmed'))::int AS appointments
        FROM orders`),
      db.query('SELECT status, COUNT(*)::int AS n FROM orders GROUP BY status'),
      db.query(`SELECT o.id, o.status, o.total, o.created_at, o.payment_method, u.name FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC LIMIT 6`),
      db.query('SELECT id, name, stock FROM products WHERE active AND stock <= 3 ORDER BY stock, name LIMIT 8'),
      db.query(`SELECT to_char(d, 'YYYY-MM-DD') AS day, COALESCE(SUM(o.total), 0)::bigint AS revenue, COUNT(o.id)::int AS orders
                  FROM generate_series(current_date - 13, current_date, '1 day') d
                  LEFT JOIN orders o ON o.created_at::date = d AND o.status NOT IN ('cancelled','awaiting_payment')
                 GROUP BY d ORDER BY d`)
    ]);
    res.json({
      revenue: Number(t.revenue), orders: t.orders, toShip: t.to_ship, customers: t.customers, products: t.products, subscribers: t.subscribers, appointments: t.appointments,
      byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s.n])),
      recent: recent.map((o) => ({ ...o, number: orderNumber(o.id) })),
      lowStock: low,
      daily: daily.map((d) => ({ ...d, revenue: Number(d.revenue) }))
    });
  }));

  // ---------- orders ----------
  r.get('/orders', wrap(async (req, res) => {
    const where = ['TRUE'], args = [];
    if (req.query.status) { args.push(req.query.status); where.push(`o.status = $${args.length}`); }
    if (req.query.q) {
      const q = str(req.query.q).replace(/^amb-0*/i, '');
      args.push(`%${q}%`);
      where.push(`(o.id::text = ${/^\d+$/.test(q) ? `'${Number(q)}'` : "''"} OR u.name ILIKE $${args.length} OR u.email ILIKE $${args.length} OR o.tracking_number ILIKE $${args.length})`);
    }
    const { rows } = await db.query(
      `SELECT o.id, o.status, o.total, o.currency, o.created_at, o.payment_method, o.payment_status, o.tracking_number,
              o.shipping->>'city' AS city, u.name, u.email,
              (SELECT SUM(qty) FROM order_items i WHERE i.order_id = o.id)::int AS pieces
         FROM orders o JOIN users u ON u.id = o.user_id WHERE ${where.join(' AND ')} ORDER BY o.created_at DESC LIMIT 500`, args);
    res.json(rows.map((o) => ({ ...o, number: orderNumber(o.id) })));
  }));

  r.get('/orders/:id', wrap(async (req, res) => {
    const o = await loadOrder(Number(req.params.id));
    const { rows } = await db.query('SELECT event, title, channels, created_at AS "at" FROM notifications WHERE order_id = $1 ORDER BY created_at DESC', [o.id]);
    res.json({ ...o, notifications: rows });
  }));

  r.patch('/orders/:id', wrap(async (req, res) => {
    const id = Number(req.params.id);
    const cur = await loadOrder(id);
    const b = req.body || {};
    const status = b.status && b.status !== cur.status ? String(b.status) : null;
    if (status && !ORDER_STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
    const note = str(b.note, 500);
    if (status === 'cancelled') {
      await cancelOrder(id, note || 'Cancelled by Ambara.', true);
    } else if (status) {
      await db.query('UPDATE orders SET status = $2, updated_at = now() WHERE id = $1', [id, status]);
      await db.query('INSERT INTO order_events (order_id, status, note, by_admin) VALUES ($1,$2,$3,TRUE)', [id, status, note || null]);
      // Cash on delivery is collected when the parcel is delivered.
      if (status === 'delivered' && cur.paymentMethod === 'cod') await db.query("UPDATE orders SET payment_status = 'paid' WHERE id = $1", [id]);
    } else if (note) {
      await db.query('INSERT INTO order_events (order_id, status, note, by_admin) VALUES ($1,$2,$3,TRUE)', [id, cur.status, note]);
    }
    const sets = [], args = [id];
    const put = (col, v) => { args.push(v); sets.push(`${col} = $${args.length}`); };
    if ('courier' in b) put('courier', str(b.courier, 80) || null);
    if ('trackingNumber' in b) put('tracking_number', str(b.trackingNumber, 80) || null);
    if ('trackingUrl' in b) {
      const u = str(b.trackingUrl, 500);
      if (u && !/^https?:\/\//i.test(u)) throw new HttpError(400, 'The tracking link must start with http:// or https://');
      put('tracking_url', u || null);
    }
    if (b.paymentStatus) {
      if (!['pending', 'paid', 'refunded', 'failed'].includes(b.paymentStatus)) throw new HttpError(400, 'Unknown payment status.');
      put('payment_status', b.paymentStatus);
    }
    if (sets.length) await db.query(`UPDATE orders SET ${sets.join(', ')}, updated_at = now() WHERE id = $1`, args);
    // Cancellation sends its own message from cancelOrder.
    if (status && status !== 'cancelled' && EVENTS.includes(status) && b.notify !== false) notifyLater(id, status);
    res.json(await loadOrder(id));
  }));

  // ---------- products ----------
  r.get('/products', wrap(async (_req, res) => {
    const { rows } = await db.query('SELECT * FROM products ORDER BY sort, name');
    res.json(rows.map(toProduct));
  }));

  async function productFields(b, existing = {}) {
    const p = {
      name: str(b.name ?? existing.name, 160),
      kind: b.kind ?? existing.kind ?? 'single',
      category: str(b.category ?? existing.category, 80),
      town: str(b.town ?? existing.town, 120),
      fabric: str(b.fabric ?? existing.fabric, 200) || null,
      price: int(b.price ?? existing.price, -1),
      weeks: b.weeks === '' || b.weeks == null ? (existing.weeks ?? null) : int(b.weeks),
      tag: str(b.tag ?? existing.tag, 40),
      bridal: !!(b.bridal ?? existing.bridal),
      description: str(b.description ?? existing.description, 2000),
      image: str(b.image ?? existing.image, 500),
      image_alt: str(b.imageAlt ?? existing.image_alt, 300),
      sizes: Array.isArray(b.sizes) ? b.sizes.map((s) => str(s, 20)).filter(Boolean) : existing.sizes || ['Free size'],
      details: b.details && typeof b.details === 'object' ? b.details : existing.details || {},
      stock: int(b.stock ?? existing.stock, 0),
      sort: int(b.sort ?? existing.sort, 0),
      active: b.active ?? existing.active ?? true
    };
    if (!p.name) throw new HttpError(400, 'Please give the product a name.');
    if (!['single', 'pair'].includes(p.kind)) throw new HttpError(400, 'Kind must be single or pair.');
    if (!(p.price >= 0)) throw new HttpError(400, 'Please enter a price in rupees.');
    if (!p.image) throw new HttpError(400, 'Please add a product photo.');
    if (!p.sizes.length) throw new HttpError(400, 'Add at least one size, or "Free size".');
    const { rows } = await db.query('SELECT 1 FROM categories WHERE name = $1', [p.category]);
    if (!rows[0]) throw new HttpError(400, 'Pick a category that exists.');
    if (!p.image_alt) p.image_alt = `${p.name} worn by a model`;
    return p;
  }
  const cols = ['name', 'kind', 'category', 'town', 'fabric', 'price', 'weeks', 'tag', 'bridal', 'description', 'image', 'image_alt', 'sizes', 'details', 'stock', 'sort', 'active'];

  r.post('/products', wrap(async (req, res) => {
    const p = await productFields(req.body || {});
    let id = slugify(req.body?.id || p.name) || `p-${randomBytes(3).toString('hex')}`;
    const { rows: ex } = await db.query('SELECT 1 FROM products WHERE id = $1', [id]);
    if (ex[0]) id = `${id}-${randomBytes(2).toString('hex')}`;
    const { rows } = await db.query(
      `INSERT INTO products (id, ${cols.join(', ')}) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')}) RETURNING *`,
      [id, ...cols.map((c) => (c === 'details' ? JSON.stringify(p[c]) : p[c]))]);
    res.status(201).json(toProduct(rows[0]));
  }));

  r.patch('/products/:id', wrap(async (req, res) => {
    const { rows: [ex] } = await db.query('SELECT * FROM products WHERE id = $1', [req.params.id]);
    if (!ex) throw new HttpError(404, 'Product not found.');
    const p = await productFields(req.body || {}, ex);
    const { rows } = await db.query(
      `UPDATE products SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
      [req.params.id, ...cols.map((c) => (c === 'details' ? JSON.stringify(p[c]) : p[c]))]);
    res.json(toProduct(rows[0]));
  }));

  // Products that were ever ordered are hidden instead of deleted, so order history stays intact.
  r.delete('/products/:id', wrap(async (req, res) => {
    const { rows } = await db.query('SELECT 1 FROM order_items WHERE product_id = $1 LIMIT 1', [req.params.id]);
    if (rows[0]) {
      await db.query('UPDATE products SET active = FALSE WHERE id = $1', [req.params.id]);
      return res.json({ ok: true, hidden: true });
    }
    await db.query('DELETE FROM products WHERE id = $1', [req.params.id]);
    res.json({ ok: true, deleted: true });
  }));

  // Photo upload: JSON { filename, data: "data:image/jpeg;base64,..." }
  r.post('/uploads', wrap(async (req, res) => {
    const m = /^data:(image\/(jpeg|png|webp|gif));base64,(.+)$/s.exec(String(req.body?.data || ''));
    if (!m) throw new HttpError(400, 'Upload a JPG, PNG, WebP or GIF image.');
    const buf = Buffer.from(m[3], 'base64');
    if (buf.length > 8 * 1024 * 1024) throw new HttpError(413, 'Images must be under 8 MB.');
    const ext = { jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif' }[m[2]];
    const name = `${slugify(path.parse(str(req.body?.filename) || 'photo').name) || 'photo'}-${randomBytes(4).toString('hex')}.${ext}`;
    await writeFile(path.join(UPLOAD_DIR, name), buf);
    res.status(201).json({ url: `uploads/${name}` });
  }));

  // ---------- categories ----------
  r.get('/categories', wrap(async (_req, res) => {
    const { rows } = await db.query(
      `SELECT c.name, c.slug, c.sort, c.in_nav AS "inNav", c.active, COUNT(p.id)::int AS products
         FROM categories c LEFT JOIN products p ON p.category = c.name GROUP BY c.name ORDER BY c.sort, c.name`);
    res.json(rows);
  }));
  r.post('/categories', wrap(async (req, res) => {
    const name = str(req.body?.name, 60);
    if (!name) throw new HttpError(400, 'Please name the category.');
    const { rows } = await db.query(
      `INSERT INTO categories (name, slug, sort, in_nav, active) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING *`,
      [name, slugify(req.body?.slug || name), int(req.body?.sort, 99), req.body?.inNav !== false, req.body?.active !== false]);
    if (!rows[0]) throw new HttpError(409, 'A category with this name already exists.');
    res.status(201).json(rows[0]);
  }));
  r.patch('/categories/:name', wrap(async (req, res) => {
    const old = req.params.name;
    const { rows: [c] } = await db.query('SELECT * FROM categories WHERE name = $1', [old]);
    if (!c) throw new HttpError(404, 'Category not found.');
    const name = str(req.body?.name ?? c.name, 60);
    if (!name) throw new HttpError(400, 'Please name the category.');
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'UPDATE categories SET name = $2, slug = $3, sort = $4, in_nav = $5, active = $6 WHERE name = $1',
        [old, name, slugify(req.body?.slug ?? (name !== old ? name : c.slug)), int(req.body?.sort ?? c.sort), req.body?.inNav ?? c.in_nav, req.body?.active ?? c.active]);
      if (name !== old) await client.query('UPDATE products SET category = $2 WHERE category = $1', [old, name]);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      if (e.code === '23505') throw new HttpError(409, 'Another category already uses this name.');
      throw e;
    } finally { client.release(); }
    res.json({ ok: true });
  }));
  r.delete('/categories/:name', wrap(async (req, res) => {
    const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM products WHERE category = $1', [req.params.name]);
    if (rows[0].n) throw new HttpError(400, `Move or delete its ${rows[0].n} product(s) first.`);
    await db.query('DELETE FROM categories WHERE name = $1', [req.params.name]);
    res.json({ ok: true });
  }));

  // ---------- customers ----------
  r.get('/customers', wrap(async (req, res) => {
    const args = [];
    let where = 'TRUE';
    if (req.query.q) { args.push(`%${str(req.query.q)}%`); where = 'u.name ILIKE $1 OR u.email ILIKE $1 OR u.phone ILIKE $1'; }
    const { rows } = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.disabled, u.created_at,
              COUNT(o.id) FILTER (WHERE o.status NOT IN ('cancelled','awaiting_payment'))::int AS orders,
              COALESCE(SUM(o.total) FILTER (WHERE o.status NOT IN ('cancelled','awaiting_payment','returned')), 0)::bigint AS spent
         FROM users u LEFT JOIN orders o ON o.user_id = u.id WHERE ${where}
        GROUP BY u.id ORDER BY u.created_at DESC LIMIT 500`, args);
    res.json(rows.map((u) => ({ ...u, spent: Number(u.spent) })));
  }));
  r.get('/customers/:id', wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { rows: [u] } = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    if (!u) throw new HttpError(404, 'Customer not found.');
    const [{ rows: addresses }, { rows: orders }] = await Promise.all([
      db.query('SELECT id, label, name, phone, line1, line2, city, state, pin, country, is_default AS "isDefault" FROM addresses WHERE user_id = $1', [id]),
      db.query('SELECT id, status, total, currency, created_at, payment_method, payment_status FROM orders WHERE user_id = $1 ORDER BY created_at DESC', [id])
    ]);
    res.json({ ...publicUser(u), disabled: u.disabled, createdAt: u.created_at, addresses, orders: orders.map((o) => ({ ...o, number: orderNumber(o.id) })) });
  }));
  r.patch('/customers/:id', wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user.id && (req.body?.role === 'customer' || req.body?.disabled)) throw new HttpError(400, 'You cannot remove your own admin access.');
    const role = req.body?.role;
    if (role && !['customer', 'admin'].includes(role)) throw new HttpError(400, 'Role must be customer or admin.');
    await db.query('UPDATE users SET role = COALESCE($2, role), disabled = COALESCE($3, disabled) WHERE id = $1',
      [id, role || null, typeof req.body?.disabled === 'boolean' ? req.body.disabled : null]);
    res.json({ ok: true });
  }));

  // ---------- settings: content (CMS), payments, currencies ----------
  r.get('/settings', wrap(async (_req, res) => {
    const [content, payments, currencies] = await Promise.all([getSetting('content'), getSetting('payments'), getSetting('currencies')]);
    const rp = payments?.razorpay || {};
    res.json({
      content,
      currencies,
      payments: {
        ...payments,
        razorpay: { ...rp, keySecret: '', hasSecret: !!rp.keySecret },
        live: { methods: paymentMethods(payments), razorpay: razorpayReady(payments) }
      }
    });
  }));

  r.put('/settings/content', wrap(async (req, res) => {
    const body = req.body || {};
    const next = {};
    for (const [k, v] of Object.entries(body)) if (/^[a-zA-Z0-9]{1,40}$/.test(k)) next[k] = str(v, 4000);
    await setSetting('content', { ...(await getSetting('content')), ...next });
    res.json(await getSetting('content'));
  }));

  r.put('/settings/payments', wrap(async (req, res) => {
    const old = (await getSetting('payments')) || {};
    const b = req.body || {};
    const keyId = str(b.razorpay?.keyId ?? old.razorpay?.keyId, 100);
    const keySecret = str(b.razorpay?.keySecret, 200) || old.razorpay?.keySecret || '';
    if (keyId && !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId)) throw new HttpError(400, 'A Razorpay key id looks like rzp_test_... or rzp_live_...');
    const next = {
      cod: { enabled: b.cod?.enabled ?? old.cod?.enabled ?? true, label: str(b.cod?.label ?? old.cod?.label ?? 'Cash on delivery', 60), maxOrder: int(b.cod?.maxOrder ?? old.cod?.maxOrder, 0) },
      razorpay: { enabled: !!(b.razorpay?.enabled ?? old.razorpay?.enabled), mode: keyId.startsWith('rzp_live_') ? 'live' : 'test', keyId, keySecret }
    };
    if (next.razorpay.enabled && !(keyId && keySecret)) throw new HttpError(400, 'Add the Razorpay key id and secret before turning it on.');
    await setSetting('payments', next);
    res.json({ ok: true, live: { methods: paymentMethods(next), razorpay: razorpayReady(next) } });
  }));

  r.put('/settings/currencies', wrap(async (req, res) => {
    const list = Array.isArray(req.body?.list) ? req.body.list : [];
    const clean = list.map((c) => ({
      code: str(c.code, 3).toUpperCase(), symbol: str(c.symbol, 6) || str(c.code, 3).toUpperCase(),
      rate: Number(c.rate), locale: str(c.locale, 10) || 'en-IN', enabled: c.enabled !== false
    }));
    if (clean.some((c) => !/^[A-Z]{3}$/.test(c.code) || !(c.rate > 0))) throw new HttpError(400, 'Each currency needs a 3-letter code and a rate above 0.');
    const inr = clean.find((c) => c.code === 'INR');
    if (!inr) throw new HttpError(400, 'INR must stay in the list: prices are stored in rupees.');
    inr.rate = 1; inr.enabled = true;
    const def = str(req.body?.default, 3).toUpperCase() || 'INR';
    if (!clean.find((c) => c.code === def && c.enabled)) throw new HttpError(400, 'The default currency must be in the list and turned on.');
    await setSetting('currencies', { default: def, list: clean });
    res.json(await getSetting('currencies'));
  }));

  // ---------- settings: customer notifications (email, SMS, push) ----------
  r.get('/settings/notifications', wrap(async (_req, res) => {
    const c = await getNotifySettings();
    let push = { projectId: '', clientEmail: '' };
    try { const sa = parseServiceAccount(c.push.serviceAccount); if (sa) push = { projectId: sa.project_id, clientEmail: sa.client_email }; } catch {}
    const { rows: [{ n }] } = await db.query('SELECT count(*)::int AS n FROM device_tokens');
    res.json({
      email: { ...c.email, pass: '', hasPass: !!c.email.pass, envFallback: !!process.env.SMTP_URL },
      sms: {
        ...c.sms,
        msg91: { ...c.sms.msg91, authKey: '', hasAuthKey: !!c.sms.msg91.authKey },
        twilio: { ...c.sms.twilio, authToken: '', hasAuthToken: !!c.sms.twilio.authToken },
        fast2sms: { apiKey: '', hasApiKey: !!c.sms.fast2sms.apiKey }
      },
      push: { enabled: c.push.enabled, hasServiceAccount: !!c.push.serviceAccount, ...push, devices: n },
      adminAlerts: c.adminAlerts,
      events: c.events,
      eventLabels: EVENT_LABELS
    });
  }));

  r.put('/settings/notifications', wrap(async (req, res) => {
    const old = await getNotifySettings();
    const b = req.body || {};
    const keep = (v, prev, max = 400) => str(v, max) || prev || '';
    const next = {
      email: {
        enabled: !!b.email?.enabled, host: str(b.email?.host, 200), port: int(b.email?.port, 587) || 587, secure: !!b.email?.secure,
        user: str(b.email?.user, 200), pass: keep(b.email?.pass, old.email.pass), from: str(b.email?.from, 200)
      },
      sms: {
        enabled: !!b.sms?.enabled, provider: ['msg91', 'twilio', 'fast2sms'].includes(b.sms?.provider) ? b.sms.provider : 'msg91',
        msg91: { authKey: keep(b.sms?.msg91?.authKey, old.sms.msg91.authKey), templateId: str(b.sms?.msg91?.templateId, 100) },
        twilio: { accountSid: str(b.sms?.twilio?.accountSid, 100), authToken: keep(b.sms?.twilio?.authToken, old.sms.twilio.authToken), from: str(b.sms?.twilio?.from, 30) },
        fast2sms: { apiKey: keep(b.sms?.fast2sms?.apiKey, old.sms.fast2sms.apiKey) }
      },
      push: { enabled: !!b.push?.enabled, serviceAccount: b.push?.serviceAccount ? String(b.push.serviceAccount).slice(0, 10000) : old.push.serviceAccount },
      adminAlerts: { email: str(b.adminAlerts?.email, 200), onPlaced: b.adminAlerts?.onPlaced !== false },
      events: Object.fromEntries(EVENTS.map((e) => [e, { email: !!b.events?.[e]?.email, sms: !!b.events?.[e]?.sms, push: !!b.events?.[e]?.push }]))
    };
    if (b.push?.clearServiceAccount) next.push.serviceAccount = '';
    if (next.push.serviceAccount) { try { parseServiceAccount(next.push.serviceAccount); } catch (e) { throw new HttpError(400, e.message.startsWith('The') ? e.message : 'That is not a valid service account JSON file.'); } }
    if (next.email.enabled && !next.email.host) throw new HttpError(400, 'Add the SMTP host before turning email on.');
    if (next.push.enabled && !next.push.serviceAccount) throw new HttpError(400, 'Upload the Firebase service account JSON before turning push on.');
    await setSetting('notifications', next);
    res.json({ ok: true });
  }));

  // Send one test message on a channel, with the saved settings.
  r.post('/settings/notifications/test', wrap(async (req, res) => {
    const c = await getNotifySettings();
    const ch = req.body?.channel, to = str(req.body?.to, 200);
    try {
      if (ch === 'email') await sendEmail(c.email, { to: to || req.user.email, subject: 'Test email from Ambara', text: 'Email notifications are working.', html: '<p>Email notifications are working.</p>' });
      else if (ch === 'sms') await sendSms(c.sms, to, 'Ambara: SMS notifications are working.', { name: 'Test', order: 'AMB-00000', status: 'Test', link: 'https://www.ambarafashion.com' });
      else if (ch === 'push') {
        // Empty = the admin's own phones; or any account's email (for example your own shopping account).
        const { rows } = to
          ? await db.query('SELECT d.token FROM device_tokens d JOIN users u ON u.id = d.user_id WHERE lower(u.email) = lower($1)', [to])
          : await db.query('SELECT token FROM device_tokens WHERE user_id = $1', [req.user.id]);
        if (!rows.length) throw new Error(to ? `No phone is signed in to the app as ${to} yet.` : 'No phone is signed in to the app with this admin account. Type the email you use in the app in the box next to the button.');
        await sendPush(c.push, rows.map((x) => x.token), { title: 'Ambara', body: 'Push notifications are working.' });
      } else throw new Error('Pick email, sms or push.');
    } catch (e) { throw new HttpError(400, e.message); }
    res.json({ ok: true });
  }));

  // Send an order's latest status again (for example after fixing the settings).
  r.post('/orders/:id/notify', wrap(async (req, res) => {
    const o = await loadOrder(Number(req.params.id));
    const ev = EVENTS.includes(req.body?.event) ? req.body.event : o.status;
    res.json(await notifyOrder(o.id, ev));
  }));

  // ---------- settings: AI photo try-on ----------
  r.get('/settings/tryon', wrap(async (_req, res) => {
    const c = await getTryOnSettings();
    const { rows: [use] } = await db.query(
      `SELECT count(*) FILTER (WHERE ok)::int AS ok, count(*) FILTER (WHERE NOT ok)::int AS failed,
              (SELECT error FROM tryon_runs WHERE NOT ok ORDER BY id DESC LIMIT 1) AS "lastError"
         FROM tryon_runs WHERE created_at > now() - interval '1 day'`);
    res.json({
      provider: c.provider,
      gemini: { model: c.gemini.model, hasApiKey: !!c.gemini.apiKey },
      fashn: { mode: c.fashn.mode, hasApiKey: !!c.fashn.apiKey },
      perCustomerDaily: c.perCustomerDaily, totalDaily: c.totalDaily,
      ready: aiTryOnReady(c), today: use
    });
  }));
  r.put('/settings/tryon', wrap(async (req, res) => {
    const old = await getTryOnSettings();
    const b = req.body || {};
    const keep = (v, prev) => str(v, 400) || prev || '';
    const next = {
      provider: ['off', 'gemini', 'fashn'].includes(b.provider) ? b.provider : 'off',
      gemini: { apiKey: b.gemini?.clearKey ? '' : keep(b.gemini?.apiKey, old.gemini.apiKey), model: str(b.gemini?.model, 80) || old.gemini.model },
      fashn: { apiKey: b.fashn?.clearKey ? '' : keep(b.fashn?.apiKey, old.fashn.apiKey), mode: ['performance', 'balanced', 'quality'].includes(b.fashn?.mode) ? b.fashn.mode : 'balanced' },
      perCustomerDaily: Math.max(0, Math.min(100, int(b.perCustomerDaily, 5))),
      totalDaily: Math.max(0, Math.min(10000, int(b.totalDaily, 200)))
    };
    if (next.provider !== 'off' && !aiTryOnReady(next)) throw new HttpError(400, 'Paste the API key for that service before switching it on.');
    await setSetting('tryon', next);
    res.json({ ok: true });
  }));

  // ---------- CMS pages ----------
  r.get('/pages', wrap(async (_req, res) => {
    const { rows } = await db.query('SELECT slug, title, body, published, sort, updated_at AS "updatedAt" FROM pages ORDER BY sort, title');
    res.json(rows);
  }));
  r.post('/pages', wrap(async (req, res) => {
    const title = str(req.body?.title, 120);
    if (!title) throw new HttpError(400, 'Please give the page a title.');
    const { rows } = await db.query(
      'INSERT INTO pages (slug, title, body, published, sort) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING *',
      [slugify(req.body?.slug || title), title, str(req.body?.body, 20000), req.body?.published !== false, int(req.body?.sort, 99)]);
    if (!rows[0]) throw new HttpError(409, 'A page with this address already exists.');
    res.status(201).json(rows[0]);
  }));
  r.patch('/pages/:slug', wrap(async (req, res) => {
    const { rows } = await db.query(
      `UPDATE pages SET title = COALESCE($2, title), body = COALESCE($3, body), published = COALESCE($4, published), sort = COALESCE($5, sort), updated_at = now()
        WHERE slug = $1 RETURNING *`,
      [req.params.slug, req.body?.title != null ? str(req.body.title, 120) : null, req.body?.body != null ? str(req.body.body, 20000) : null,
        typeof req.body?.published === 'boolean' ? req.body.published : null, req.body?.sort != null ? int(req.body.sort) : null]);
    if (!rows[0]) throw new HttpError(404, 'Page not found.');
    res.json(rows[0]);
  }));
  r.delete('/pages/:slug', wrap(async (req, res) => {
    await db.query('DELETE FROM pages WHERE slug = $1', [req.params.slug]);
    res.json({ ok: true });
  }));

  // ---------- newsletter ----------
  r.get('/subscribers', wrap(async (_req, res) => {
    const { rows } = await db.query('SELECT email, created_at FROM subscribers ORDER BY created_at DESC');
    res.json(rows);
  }));

  return r;
}
