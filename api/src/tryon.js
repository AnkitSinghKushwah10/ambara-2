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
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { db, wrap, HttpError, auth, str, toProduct, getSetting } from './lib.js';

const URL_ = process.env.TRYON_API_URL || '';
const KEY = process.env.TRYON_API_KEY || '';
const APP_URL = (process.env.APP_URL || 'http://localhost:8080').replace(/\/$/, '');
export const tryOnReady = () => Boolean(URL_);

// ---------- AI photo try-on: "you wearing this piece", one picture ----------
// Set up in the admin (Settings → AI try-on). Two providers:
//   gemini  Google's Gemini image model, with a Google AI Studio API key
//   fashn   FASHN virtual try-on, hosted on fal.ai, with a fal.ai API key
// The customer's photo goes to the provider only to make the picture and is not stored here.
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.resolve('uploads');
export const TRYON_DEFAULTS = {
  provider: 'off',
  gemini: { apiKey: '', model: 'gemini-2.5-flash-image' },
  fashn: { apiKey: '', mode: 'balanced' },
  perCustomerDaily: 5,
  totalDaily: 200
};
export async function getTryOnSettings() {
  const s = (await getSetting('tryon')) || {};
  return {
    ...TRYON_DEFAULTS, ...s,
    gemini: { ...TRYON_DEFAULTS.gemini, ...s.gemini },
    fashn: { ...TRYON_DEFAULTS.fashn, ...s.fashn }
  };
}
export const aiTryOnReady = (c) => (c.provider === 'gemini' && !!c.gemini.apiKey) || (c.provider === 'fashn' && !!c.fashn.apiKey);

// The product's main photo as bytes: uploads are read from disk, catalogue photos from the website.
async function garmentPhoto(image) {
  const src = String(image || '');
  if (src.startsWith('/uploads/')) {
    const file = path.join(UPLOAD_DIR, path.basename(src));
    const buf = await readFile(file);
    return { buf, mime: /\.png$/i.test(file) ? 'image/png' : /\.webp$/i.test(file) ? 'image/webp' : 'image/jpeg' };
  }
  const url = /^https?:/.test(src) ? src : `${APP_URL}/${src.replace(/^\//, '')}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Could not load the piece's photo (${r.status}).`);
  return { buf: Buffer.from(await r.arrayBuffer()), mime: r.headers.get('content-type')?.split(';')[0] || 'image/jpeg' };
}

function prompt(p) {
  const what = [p.name, p.category, p.fabric].filter(Boolean).join(', ');
  return [
    'Virtual try-on for an Indian couture shop.',
    'The first image is the customer. The second image is the outfit to try on' + (what ? ` (${what})` : '') + '; it may be shown on a model or on its own.',
    'Create one photorealistic photo of the customer from the first image wearing exactly the outfit from the second image.',
    'Keep the customer\'s face, identity, skin tone, hair, body shape, pose and background the same as in the first image.',
    'Copy the outfit faithfully: the same colours, embroidery, borders, fabric sheen, length and silhouette, and the dupatta draped naturally if the outfit has one.',
    'Do not copy the face, body or background of any model in the second image. Show the full outfit, natural light, no text, no watermark.'
  ].join(' ');
}

async function runGemini(c, person, garment, p) {
  const model = str(c.gemini.model, 80) || TRYON_DEFAULTS.gemini.model;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.gemini.apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [
        { text: prompt(p) },
        { inline_data: { mime_type: 'image/jpeg', data: person } },
        { inline_data: { mime_type: garment.mime, data: garment.buf.toString('base64') } }
      ] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:5' } }
    }),
    signal: AbortSignal.timeout(55_000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `Gemini answered ${r.status}.`);
  const parts = j?.candidates?.[0]?.content?.parts || [];
  const img = parts.map((x) => x.inlineData || x.inline_data).find((x) => x?.data);
  if (!img) throw new Error(j?.candidates?.[0]?.finishReason === 'SAFETY' || j?.promptFeedback?.blockReason ? 'The photo was refused by the AI safety check. Try another photo.' : 'The AI sent no picture.');
  return { image: img.data, mime: img.mimeType || img.mime_type || 'image/png' };
}

async function runFashn(c, person, garment) {
  const r = await fetch('https://fal.run/fal-ai/fashn/tryon/v1.6', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Key ${c.fashn.apiKey}` },
    body: JSON.stringify({
      model_image: `data:image/jpeg;base64,${person}`,
      garment_image: `data:${garment.mime};base64,${garment.buf.toString('base64')}`,
      category: 'auto', garment_photo_type: 'auto', mode: ['performance', 'balanced', 'quality'].includes(c.fashn.mode) ? c.fashn.mode : 'balanced',
      output_format: 'jpeg', num_samples: 1
    }),
    signal: AbortSignal.timeout(55_000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.detail?.[0]?.msg || j?.detail || j?.error || `fal.ai answered ${r.status}.`);
  const url = j?.images?.[0]?.url;
  if (!url) throw new Error('The AI sent no picture.');
  if (url.startsWith('data:')) { const [, mime, data] = url.match(/^data:([^;]+);base64,(.*)$/) || []; return { image: data, mime }; }
  return { url };
}

export async function aiTryOn(c, { person, product }) {
  const garment = await garmentPhoto(product.image);
  if (c.provider === 'gemini') return runGemini(c, person, garment, product);
  if (c.provider === 'fashn') return runFashn(c, person, garment);
  throw new Error('AI try-on is switched off.');
}

export function tryOnRouter() {
  const r = express.Router();

  // One AI picture of the signed-in customer wearing a piece.
  r.post('/photo', auth, wrap(async (req, res) => {
    const c = await getTryOnSettings();
    if (!aiTryOnReady(c)) throw new HttpError(501, 'AI try-on is not switched on yet.');
    const image = String(req.body?.image || '').replace(/^data:[^,]+,/, '');
    if (!/^[A-Za-z0-9+/=\s]{1000,}$/.test(image)) throw new HttpError(400, 'Choose a photo first.');
    const { rows: [row] } = await db.query('SELECT * FROM products WHERE id = $1 AND active', [str(req.body?.productId, 60)]);
    if (!row) throw new HttpError(404, 'Piece not found.');
    const { rows: [use] } = await db.query(
      `SELECT count(*) FILTER (WHERE user_id = $1)::int AS mine, count(*)::int AS total FROM tryon_runs
        WHERE created_at > now() - interval '1 day' AND ok`, [req.user.id]);
    if (req.user.role !== 'admin' && use.mine >= Number(c.perCustomerDaily || 0)) throw new HttpError(429, 'You have used today\'s try-ons. Please come back tomorrow.');
    if (use.total >= Number(c.totalDaily || 0)) throw new HttpError(429, 'AI try-on is busy today. Please try again tomorrow.');
    const t0 = Date.now(), p = toProduct(row);
    try {
      const out = await aiTryOn(c, { person: image.replace(/\s/g, ''), product: p });
      await db.query('INSERT INTO tryon_runs (user_id, product_id, provider, ok, ms) VALUES ($1,$2,$3,true,$4)', [req.user.id, p.id, c.provider, Date.now() - t0]);
      res.json(out);
    } catch (e) {
      const msg = e?.name === 'TimeoutError' ? 'The AI took too long. Please try again.' : String(e?.message || e).slice(0, 300);
      await db.query('INSERT INTO tryon_runs (user_id, product_id, provider, ok, error, ms) VALUES ($1,$2,$3,false,$4,$5)', [req.user.id, p.id, c.provider, msg, Date.now() - t0]);
      console.error('tryon', c.provider, msg);
      throw new HttpError(502, req.user.role === 'admin' || msg.includes('safety') || msg.includes('too long') ? msg : 'We could not make your picture this time. Please try another photo or try again.');
    }
  }));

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
