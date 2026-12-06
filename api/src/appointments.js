// Store visits and video consults with a stylist.
// Customers book a slot; the admin confirms, notes and closes it.
import express from 'express';
import { randomBytes } from 'node:crypto';
import { db, wrap, HttpError, auth, adminOnly, getSetting, setSetting, str } from './lib.js';

// Video calls use Jitsi Meet rooms: free and no account for the customer.
// Point VIDEO_BASE_URL at your own Jitsi server (or another room service) to change it.
const VIDEO_BASE = (process.env.VIDEO_BASE_URL || 'https://meet.jit.si').replace(/\/$/, '');
export const STATUSES = ['booked', 'confirmed', 'done', 'no_show', 'cancelled'];

// Sample stores until the admin edits them (Admin → Appointments → Stores and hours).
const DEFAULT_BOOKING = {
  stores: [
    { id: 'jaipur', name: 'Ambara Atelier, Jaipur', city: 'Jaipur', address: 'C-Scheme, Jaipur, Rajasthan', timezone: 'Asia/Kolkata', open: 11, close: 19, active: true },
    { id: 'delhi', name: 'Ambara, New Delhi', city: 'New Delhi', address: 'Shahpur Jat, New Delhi', timezone: 'Asia/Kolkata', open: 11, close: 20, active: true },
    { id: 'amsterdam', name: 'Ambara Salon, Amsterdam', city: 'Amsterdam', address: 'By appointment, Amsterdam', timezone: 'Europe/Amsterdam', open: 10, close: 18, active: true }
  ],
  perStoreSlot: 2,
  video: { timezone: 'Asia/Kolkata', open: 10, close: 21, stylists: 2, minutes: 30 },
  daysAhead: 60
};

export async function bookingSettings() {
  const s = await getSetting('booking');
  return { ...DEFAULT_BOOKING, ...(s || {}), video: { ...DEFAULT_BOOKING.video, ...(s?.video || {}) } };
}

/** The UTC instant of a wall-clock time in a time zone. */
function zonedToUtc(day, hour, tz) {
  const guess = new Date(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
  const inTz = new Date(guess.toLocaleString('en-US', { timeZone: tz }));
  const inUtc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() - (inTz - inUtc));
}

const videoUrl = (room) => (room ? `${VIDEO_BASE}/${room}` : null);

/** The clock time at the store, e.g. 2026-12-07T13:00, so the app can show it as the store sees it. */
function wallClock(at, tz) {
  try {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .format(new Date(at)).replace(' ', 'T');
  } catch { return null; }
}

export function toAppointment(a, stores = []) {
  const store = stores.find((s) => s.id === a.store);
  return {
    id: a.id, kind: a.kind, status: a.status, startsAt: a.starts_at,
    storeTime: store ? wallClock(a.starts_at, store.timezone) : null, minutes: a.minutes, guests: a.guests,
    topic: a.topic, note: a.note, products: a.products || [], staffNote: a.staff_note,
    store: store ? { id: store.id, name: store.name, city: store.city, address: store.address, timezone: store.timezone } : a.store ? { id: a.store, name: a.store } : null,
    videoUrl: a.kind === 'video' && ['booked', 'confirmed'].includes(a.status) ? videoUrl(a.room) : null,
    createdAt: a.created_at, updatedAt: a.updated_at,
    ...(a.name ? { name: a.name, email: a.email, phone: a.phone } : {})
  };
}

async function slotsFor(kind, storeId, day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) throw new HttpError(400, 'Choose a day.');
  const b = await bookingSettings();
  let tz, open, close, cap;
  if (kind === 'video') ({ timezone: tz, open, close, stylists: cap } = b.video);
  else {
    const s = b.stores.find((x) => x.id === storeId && x.active !== false);
    if (!s) throw new HttpError(400, 'Choose a store.');
    ({ timezone: tz, open, close } = s);
    cap = b.perStoreSlot;
  }
  const hours = [];
  for (let h = Number(open); h < Number(close); h++) hours.push(h);
  const times = hours.map((h) => ({ time: `${String(h).padStart(2, '0')}:00`, at: zonedToUtc(day, h, tz) }));
  const { rows } = await db.query(
    `SELECT starts_at, COUNT(*)::int AS n FROM appointments
      WHERE kind = $1 AND COALESCE(store, '') = $2 AND status <> 'cancelled' AND starts_at = ANY($3::timestamptz[]) GROUP BY starts_at`,
    [kind, kind === 'video' ? '' : storeId, times.map((t) => t.at.toISOString())]);
  const taken = Object.fromEntries(rows.map((r) => [new Date(r.starts_at).toISOString(), r.n]));
  const soonest = Date.now() + 2 * 3600e3, latest = Date.now() + b.daysAhead * 86400e3;
  return times.map((t) => ({
    time: t.time, timezone: tz, startsAt: t.at.toISOString(),
    free: t.at.getTime() >= soonest && t.at.getTime() <= latest && (taken[t.at.toISOString()] || 0) < cap
  }));
}

/** Customer routes, mounted at /api/appointments. */
export function appointmentsRouter() {
  const r = express.Router();

  r.get('/options', wrap(async (_req, res) => {
    const b = await bookingSettings();
    res.json({
      stores: b.stores.filter((s) => s.active !== false).map(({ id, name, city, address, timezone, open, close }) => ({ id, name, city, address, timezone, open, close })),
      video: { timezone: b.video.timezone, minutes: b.video.minutes, provider: VIDEO_BASE },
      daysAhead: b.daysAhead
    });
  }));

  r.get('/slots', wrap(async (req, res) => res.json(await slotsFor(req.query.kind === 'video' ? 'video' : 'store', str(req.query.store, 40), str(req.query.day, 10)))));

  r.get('/', auth, wrap(async (req, res) => {
    const [{ rows }, b] = await Promise.all([
      db.query('SELECT * FROM appointments WHERE user_id = $1 ORDER BY starts_at DESC LIMIT 100', [req.user.id]),
      bookingSettings()
    ]);
    res.json(rows.map((a) => toAppointment(a, b.stores)));
  }));

  r.post('/', auth, wrap(async (req, res) => {
    const body = req.body || {};
    const kind = body.kind === 'video' ? 'video' : 'store';
    const store = kind === 'store' ? str(body.store, 40) : null;
    const day = str(body.day, 10), time = str(body.time, 5);
    const slot = (await slotsFor(kind, store, day)).find((s) => s.time === time);
    if (!slot) throw new HttpError(400, 'Choose a time.');
    if (!slot.free) throw new HttpError(409, 'That time was just taken. Please choose another.');
    const b = await bookingSettings();
    const guests = Math.min(6, Math.max(1, Math.round(Number(body.guests) || 1)));
    const products = Array.isArray(body.products) ? body.products.slice(0, 12).map((p) => str(p, 60)).filter(Boolean) : [];
    const room = kind === 'video' ? `Ambara-${randomBytes(9).toString('hex')}` : null;
    const { rows: [a] } = await db.query(
      `INSERT INTO appointments (user_id, kind, store, starts_at, minutes, guests, topic, note, products, room)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [req.user.id, kind, store, slot.startsAt, kind === 'video' ? b.video.minutes : 45, guests,
        str(body.topic, 80) || null, str(body.note, 600) || null, JSON.stringify(products), room]);
    res.status(201).json(toAppointment(a, b.stores));
  }));

  r.post('/:id/cancel', auth, wrap(async (req, res) => {
    const { rows: [a] } = await db.query(
      `UPDATE appointments SET status = 'cancelled', updated_at = now()
        WHERE id = $1 AND user_id = $2 AND status IN ('booked','confirmed') RETURNING *`, [Number(req.params.id), req.user.id]);
    if (!a) throw new HttpError(400, 'This appointment can no longer be cancelled.');
    res.json(toAppointment(a, (await bookingSettings()).stores));
  }));

  return r;
}

/** Admin routes, mounted at /api/admin/appointments (auth already applied). */
export function adminAppointmentsRouter() {
  const r = express.Router();
  r.use(adminOnly);

  r.get('/', wrap(async (req, res) => {
    const where = ['TRUE'], args = [];
    if (req.query.status) { args.push(req.query.status); where.push(`a.status = $${args.length}`); }
    if (req.query.when !== 'all') where.push("a.starts_at > now() - interval '1 day'");
    const [{ rows }, b] = await Promise.all([
      db.query(`SELECT a.*, u.name, u.email, u.phone FROM appointments a JOIN users u ON u.id = a.user_id
                 WHERE ${where.join(' AND ')} ORDER BY a.starts_at ${req.query.when === 'all' ? 'DESC' : 'ASC'} LIMIT 500`, args),
      bookingSettings()
    ]);
    res.json(rows.map((a) => ({ ...toAppointment(a, b.stores), videoUrl: a.room ? videoUrl(a.room) : null })));
  }));

  r.patch('/:id', wrap(async (req, res) => {
    const b = req.body || {};
    const sets = [], args = [Number(req.params.id)];
    const put = (col, v) => { args.push(v); sets.push(`${col} = $${args.length}`); };
    if (b.status) {
      if (!STATUSES.includes(b.status)) throw new HttpError(400, 'Unknown status.');
      put('status', b.status);
    }
    if ('staffNote' in b) put('staff_note', str(b.staffNote, 600) || null);
    if (!sets.length) throw new HttpError(400, 'Nothing to change.');
    const { rows: [a] } = await db.query(`UPDATE appointments SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, args);
    if (!a) throw new HttpError(404, 'Appointment not found.');
    res.json(toAppointment(a, (await bookingSettings()).stores));
  }));

  r.get('/settings', wrap(async (_req, res) => res.json(await bookingSettings())));

  r.put('/settings', wrap(async (req, res) => {
    const b = req.body || {};
    const hour = (v, d) => Math.min(24, Math.max(0, Math.round(Number(v ?? d))));
    const validTz = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };
    const stores = (Array.isArray(b.stores) ? b.stores : []).slice(0, 30).map((s) => {
      const tz = str(s.timezone, 60) || 'Asia/Kolkata';
      if (!validTz(tz)) throw new HttpError(400, `Unknown time zone: ${tz}`);
      const name = str(s.name, 80);
      if (!name) throw new HttpError(400, 'Every store needs a name.');
      return {
        id: str(s.id, 40) || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40),
        name, city: str(s.city, 60), address: str(s.address, 160), timezone: tz,
        open: hour(s.open, 11), close: hour(s.close, 19), active: s.active !== false
      };
    });
    const v = b.video || {};
    const vtz = str(v.timezone, 60) || 'Asia/Kolkata';
    if (!validTz(vtz)) throw new HttpError(400, `Unknown time zone: ${vtz}`);
    const next = {
      stores,
      perStoreSlot: Math.min(20, Math.max(1, Math.round(Number(b.perStoreSlot) || 2))),
      video: { timezone: vtz, open: hour(v.open, 10), close: hour(v.close, 21), stylists: Math.min(20, Math.max(0, Math.round(Number(v.stylists) || 0))), minutes: Math.min(120, Math.max(15, Math.round(Number(v.minutes) || 30))) },
      daysAhead: Math.min(180, Math.max(1, Math.round(Number(b.daysAhead) || 60)))
    };
    await setSetting('booking', next);
    res.json(next);
  }));

  return r;
}
