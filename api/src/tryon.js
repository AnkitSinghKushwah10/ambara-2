// 360° virtual try-on: the plug-in point for a generative try-on service.
//
// The app shows an on-phone preview until this is configured. To switch on the
// real thing, set:
//   TRYON_API_URL  an endpoint that takes the JSON below and returns frames
//   TRYON_API_KEY  sent as "Authorization: Bearer <key>"
//
// Request sent to the service:
//   { personImage: "<base64 jpeg>", garmentImage: "https://.../img/x.jpg",
//     garmentName, category, angles: [0, 45, 90, ...] }
// Expected reply:
//   { frames: [{ angle: 0, url: "https://..." } or { angle: 0, image: "<base64>" }, ...] }
// Most try-on providers need a small adapter (a few lines) to map to this shape.
import express from 'express';
import { db, wrap, HttpError, auth, str, toProduct } from './lib.js';

const URL_ = process.env.TRYON_API_URL || '';
const KEY = process.env.TRYON_API_KEY || '';
const APP_URL = (process.env.APP_URL || 'http://localhost:8080').replace(/\/$/, '');
export const tryOnReady = () => Boolean(URL_);

export function tryOnRouter() {
  const r = express.Router();
  r.post('/360', auth, wrap(async (req, res) => {
    if (!URL_) throw new HttpError(501, 'The 360° try-on service is not switched on yet.');
    const image = String(req.body?.image || '');
    if (!/^[A-Za-z0-9+/=\s]{1000,}$/.test(image)) throw new HttpError(400, 'Choose a photo first.');
    const { rows: [row] } = await db.query('SELECT * FROM products WHERE id = $1 AND active', [str(req.body?.productId, 60)]);
    if (!row) throw new HttpError(404, 'Piece not found.');
    const p = toProduct(row);
    const angles = [0, 45, 90, 135, 180, 225, 270, 315];
    const out = await fetch(URL_, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(KEY ? { Authorization: `Bearer ${KEY}` } : {}) },
      body: JSON.stringify({
        personImage: image, garmentName: p.name, category: p.category, angles,
        garmentImage: /^https?:/.test(p.image) ? p.image : `${APP_URL}/${String(p.image).replace(/^\//, '')}`
      }),
      signal: AbortSignal.timeout(120_000)
    }).catch(() => null);
    if (!out || !out.ok) throw new HttpError(502, 'The try-on service did not answer. Please try again.');
    const j = await out.json().catch(() => ({}));
    const frames = (Array.isArray(j.frames) ? j.frames : [])
      .map((f) => ({ angle: Number(f.angle) || 0, url: typeof f.url === 'string' ? f.url : null, image: typeof f.image === 'string' ? f.image : null }))
      .filter((f) => f.url || f.image);
    if (!frames.length) throw new HttpError(502, 'The try-on service sent no pictures.');
    res.json({ frames, preview: false });
  }));
  return r;
}
