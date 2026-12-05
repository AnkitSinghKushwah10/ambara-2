import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { seed } from './seed.js';

const PORT = Number(process.env.PORT || 4000);
const DATABASE_URL = process.env.DATABASE_URL || 'postgres://ambara:ambara@localhost:5432/ambara';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

if (process.env.NODE_ENV === 'production' && JWT_SECRET === 'dev-only-secret-change-me') {
  console.error('Set JWT_SECRET in production.');
  process.exit(1);
}

const db = new pg.Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined
});

// ---------- helpers ----------
const scryptAsync = promisify(scrypt);
async function hashPassword(pw) {
  const salt = randomBytes(16).toString('hex');
  const key = await scryptAsync(pw, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}
async function checkPassword(pw, stored) {
  const [salt, hex] = stored.split(':');
  const key = await scryptAsync(pw, salt, 64);
  const want = Buffer.from(hex, 'hex');
  return want.length === key.length && timingSafeEqual(want, key);
}
const sign = (u) => jwt.sign({ sub: u.id, name: u.name, email: u.email }, JWT_SECRET, { expiresIn: '30d' });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function auth(req, _res, next) {
  const h = req.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please sign in.'));
  try {
    const p = jwt.verify(token, JWT_SECRET);
    req.user = { id: p.sub, name: p.name, email: p.email };
    next();
  } catch {
    next(new HttpError(401, 'Your session has expired. Please sign in again.'));
  }
}

function toProduct(r) {
  return {
    id: r.id, kind: r.kind, name: r.name, category: r.category, town: r.town, fabric: r.fabric,
    price: r.price, weeks: r.weeks, tag: r.tag, bridal: r.bridal, description: r.description,
    image: r.image, imageAlt: r.image_alt, sizes: r.sizes, details: r.details, inStock: r.stock > 0
  };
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

// ---------- app ----------
const app = express();
app.use(cors({ origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',') }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', wrap(async (_req, res) => {
  await db.query('SELECT 1');
  res.json({ ok: true });
}));

// Catalogue
app.get('/api/products', wrap(async (req, res) => {
  const where = ['active'];
  const args = [];
  if (req.query.kind) { args.push(req.query.kind); where.push(`kind = $${args.length}`); }
  if (req.query.category) { args.push(req.query.category); where.push(`category = $${args.length}`); }
  if (req.query.town) { args.push(`${req.query.town}%`); where.push(`town ILIKE $${args.length}`); }
  if (req.query.bridal === 'true') where.push('bridal');
  const { rows } = await db.query(`SELECT * FROM products WHERE ${where.join(' AND ')} ORDER BY sort`, args);
  res.json(rows.map(toProduct));
}));

app.get('/api/products/:id', wrap(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM products WHERE id = $1 AND active', [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Product not found.');
  res.json(toProduct(rows[0]));
}));

// Accounts
app.post('/api/auth/signup', wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (!EMAIL.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (password.length < 8) throw new HttpError(400, 'Use at least 8 characters for your password.');
  const hash = await hashPassword(password);
  const { rows } = await db.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING *',
    [name, email, hash]
  );
  if (!rows[0]) throw new HttpError(409, 'An account with this email already exists. Try signing in.');
  res.status(201).json({ token: sign(rows[0]), user: publicUser(rows[0]) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  if (!rows[0] || !(await checkPassword(password, rows[0].password_hash))) {
    throw new HttpError(401, 'That email and password do not match.');
  }
  res.json({ token: sign(rows[0]), user: publicUser(rows[0]) });
}));

app.get('/api/me', auth, wrap(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) throw new HttpError(401, 'Please sign in.');
  res.json(publicUser(rows[0]));
}));

// Bag
app.get('/api/cart', auth, wrap(async (req, res) => res.json(await readCart(req.user.id))));

// Replace the whole bag with [{id, size, qty}]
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
        [req.user.id, c.id, c.size, c.qty]
      );
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
  res.json(await readCart(req.user.id));
}));

// Orders
app.post('/api/orders', auth, wrap(async (req, res) => {
  const s = req.body?.shipping || {};
  const ship = {
    name: String(s.name || '').trim(), phone: String(s.phone || '').trim(),
    address: String(s.address || '').trim(), city: String(s.city || '').trim(), pin: String(s.pin || '').trim()
  };
  if (!ship.name || !ship.address || !ship.city) throw new HttpError(400, 'Please fill in your name and delivery address.');
  if (!/^\d{6}$/.test(ship.pin)) throw new HttpError(400, 'Please enter a 6-digit PIN code.');
  if (!/^[+\d][\d\s-]{7,15}$/.test(ship.phone)) throw new HttpError(400, 'Please enter a valid phone number.');

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows: items } = await client.query(
      `SELECT c.product_id, c.size, c.qty, p.name, p.price, p.image
         FROM cart_items c JOIN products p ON p.id = c.product_id
        WHERE c.user_id = $1 AND p.active FOR UPDATE OF c`,
      [req.user.id]
    );
    if (!items.length) throw new HttpError(400, 'Your bag is empty.');
    const total = items.reduce((a, i) => a + i.qty * i.price, 0);
    const { rows: [order] } = await client.query(
      `INSERT INTO orders (user_id, total, ship_name, ship_phone, ship_address, ship_city, ship_pin)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [req.user.id, total, ship.name, ship.phone, ship.address, ship.city, ship.pin]
    );
    for (const i of items) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, name, image, size, qty, price) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [order.id, i.product_id, i.name, i.image, i.size, i.qty, i.price]
      );
    }
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    await client.query('COMMIT');
    res.status(201).json({ id: order.id, number: `AMB-${String(order.id).padStart(5, '0')}`, total, status: order.status, createdAt: order.created_at, items });
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}));

app.get('/api/orders', auth, wrap(async (req, res) => {
  const { rows } = await db.query(
    `SELECT o.id, o.status, o.total, o.created_at, o.ship_city,
            json_agg(json_build_object('id', i.product_id, 'name', i.name, 'image', i.image, 'size', i.size, 'qty', i.qty, 'price', i.price)) AS items
       FROM orders o JOIN order_items i ON i.order_id = o.id
      WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.created_at DESC`,
    [req.user.id]
  );
  res.json(rows.map((o) => ({ ...o, number: `AMB-${String(o.id).padStart(5, '0')}`, createdAt: o.created_at })));
}));

// Newsletter
app.post('/api/subscribe', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!EMAIL.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  await db.query('INSERT INTO subscribers (email) VALUES ($1) ON CONFLICT DO NOTHING', [email]);
  res.status(201).json({ ok: true });
}));

app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found.')));
app.use((err, _req, res, _next) => {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : err.message });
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
  await db.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  const n = await seed(db);
  console.log(`Schema ready, ${n} products seeded.`);
  app.listen(PORT, () => console.log(`Ambara API on http://localhost:${PORT}`));
}

start().catch((e) => { console.error(e); process.exit(1); });
