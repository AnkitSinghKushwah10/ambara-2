import pg from 'pg';
import jwt from 'jsonwebtoken';
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';

export const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://ambara:ambara@localhost:5432/ambara',
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined
});

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- passwords + tokens ----------
const scryptAsync = promisify(scrypt);
export async function hashPassword(pw) {
  const salt = randomBytes(16).toString('hex');
  const key = await scryptAsync(pw, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}
export async function checkPassword(pw, stored) {
  const [salt, hex] = String(stored).split(':');
  if (!salt || !hex) return false;
  const key = await scryptAsync(pw, salt, 64);
  const want = Buffer.from(hex, 'hex');
  return want.length === key.length && timingSafeEqual(want, key);
}
export const sign = (u) => jwt.sign({ sub: u.id, role: u.role }, JWT_SECRET, { expiresIn: '30d' });
export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone || '', role: u.role });

// Every signed-in request re-reads the user, so disabling an account or removing admin takes effect at once.
export async function auth(req, _res, next) {
  try {
    const h = req.get('authorization') || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) throw new HttpError(401, 'Please sign in.');
    let p;
    try { p = jwt.verify(token, JWT_SECRET); } catch { throw new HttpError(401, 'Your session has expired. Please sign in again.'); }
    const { rows } = await db.query('SELECT * FROM users WHERE id = $1', [p.sub]);
    if (!rows[0] || rows[0].disabled) throw new HttpError(401, 'Please sign in.');
    req.user = rows[0];
    next();
  } catch (e) { next(e); }
}
export function adminOnly(req, _res, next) {
  if (req.user?.role !== 'admin') return next(new HttpError(403, 'Admins only.'));
  next();
}

// ---------- settings ----------
export async function getSetting(key) {
  const { rows } = await db.query('SELECT value FROM settings WHERE key = $1', [key]);
  return rows[0]?.value ?? null;
}
export async function setSetting(key, value) {
  await db.query(
    'INSERT INTO settings (key, value, updated_at) VALUES ($1,$2,now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()',
    [key, JSON.stringify(value)]
  );
}
export function razorpayReady(p) {
  return !!(p?.razorpay?.enabled && p.razorpay.keyId && p.razorpay.keySecret);
}
// If no online gateway is live, cash on delivery is always on.
export function paymentMethods(p) {
  const online = razorpayReady(p);
  const methods = [];
  if (online) methods.push('razorpay');
  if (!online || p?.cod?.enabled !== false) methods.push('cod');
  return methods;
}

// ---------- validation ----------
export const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);

export function cleanAddress(a, label = 'address') {
  a = a || {};
  const out = {
    name: str(a.name, 120), phone: str(a.phone, 30), line1: str(a.line1, 200), line2: str(a.line2, 200),
    city: str(a.city, 80), state: str(a.state, 80), pin: str(a.pin, 12), country: str(a.country, 60) || 'India'
  };
  if (!out.name || !out.line1 || !out.city) throw new HttpError(400, `Please fill in the name, street and city for the ${label}.`);
  if (!/^[+\d][\d\s-]{7,16}$/.test(out.phone)) throw new HttpError(400, `Please enter a valid phone number for the ${label}.`);
  if (out.country.toLowerCase() === 'india') {
    if (!/^\d{6}$/.test(out.pin)) throw new HttpError(400, `Please enter a 6-digit PIN code for the ${label}.`);
  } else if (!/^[A-Za-z0-9 -]{3,10}$/.test(out.pin)) {
    throw new HttpError(400, `Please enter a valid postal code for the ${label}.`);
  }
  return out;
}

export const ORDER_STATUSES = ['awaiting_payment', 'placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
export const orderNumber = (id) => `AMB-${String(id).padStart(5, '0')}`;

export function toProduct(r) {
  return {
    id: r.id, kind: r.kind, name: r.name, category: r.category, town: r.town, fabric: r.fabric,
    price: r.price, weeks: r.weeks, tag: r.tag, bridal: r.bridal, description: r.description,
    image: r.image, imageAlt: r.image_alt, sizes: r.sizes, details: r.details, inStock: r.stock > 0,
    stock: r.stock, sort: r.sort, active: r.active
  };
}

// Full order with items and timeline, as both the customer and the admin see it.
export async function loadOrder(id, userId = null) {
  const args = [id];
  let where = 'o.id = $1';
  if (userId) { args.push(userId); where += ' AND o.user_id = $2'; }
  const { rows } = await db.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email FROM orders o JOIN users u ON u.id = o.user_id WHERE ${where}`, args);
  const o = rows[0];
  if (!o) throw new HttpError(404, 'Order not found.');
  const [{ rows: items }, { rows: events }] = await Promise.all([
    db.query('SELECT product_id AS id, name, image, size, qty, price FROM order_items WHERE order_id = $1', [id]),
    db.query('SELECT status, note, created_at AS "at" FROM order_events WHERE order_id = $1 ORDER BY created_at, id', [id])
  ]);
  return {
    id: o.id, number: orderNumber(o.id), status: o.status, total: o.total, currency: o.currency, fxRate: Number(o.fx_rate),
    paymentMethod: o.payment_method, paymentStatus: o.payment_status, paymentRef: o.payment_ref,
    shipping: o.shipping, billing: o.billing, courier: o.courier, trackingNumber: o.tracking_number, trackingUrl: o.tracking_url,
    createdAt: o.created_at, updatedAt: o.updated_at, customer: { id: o.user_id, name: o.customer_name, email: o.customer_email },
    items, events
  };
}
