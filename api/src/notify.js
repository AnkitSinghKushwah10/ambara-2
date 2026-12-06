// Customer notifications for orders: email, SMS and app push, configured in the admin
// (Settings → Notifications). Every message is also kept as an in-app notification,
// so the app and the account page can show it even when no channel is set up.
//
// Sending never blocks or fails an order: errors are logged on the notification row.
import { createSign } from 'node:crypto';
import nodemailer from 'nodemailer';
import { db, getSetting, loadOrder, orderNumber } from './lib.js';

export const EVENTS = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
export const EVENT_LABELS = {
  placed: 'Order placed', confirmed: 'Order confirmed', packed: 'Packed', shipped: 'Shipped',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned'
};
const DEFAULT_EVENTS = Object.fromEntries(EVENTS.map((e) => [e, { email: true, sms: ['placed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'].includes(e), push: true }]));

export const DEFAULTS = {
  email: { enabled: false, host: '', port: 587, secure: false, user: '', pass: '', from: '' },
  sms: { enabled: false, provider: 'msg91', msg91: { authKey: '', templateId: '' }, twilio: { accountSid: '', authToken: '', from: '' }, fast2sms: { apiKey: '' } },
  push: { enabled: false, serviceAccount: '' },
  adminAlerts: { email: '', onPlaced: true },
  events: DEFAULT_EVENTS
};

export async function getNotifySettings() {
  const s = (await getSetting('notifications')) || {};
  return {
    email: { ...DEFAULTS.email, ...s.email },
    sms: { ...DEFAULTS.sms, ...s.sms, msg91: { ...DEFAULTS.sms.msg91, ...s.sms?.msg91 }, twilio: { ...DEFAULTS.sms.twilio, ...s.sms?.twilio }, fast2sms: { ...DEFAULTS.sms.fast2sms, ...s.sms?.fast2sms } },
    push: { ...DEFAULTS.push, ...s.push },
    adminAlerts: { ...DEFAULTS.adminAlerts, ...s.adminAlerts },
    events: Object.fromEntries(EVENTS.map((e) => [e, { ...DEFAULT_EVENTS[e], ...s.events?.[e] }]))
  };
}

const siteUrl = () => (process.env.SITE_URL || process.env.APP_URL || 'https://www.ambarafashion.com').replace(/\/$/, '');

// ---------- message text ----------
function compose(o, event) {
  const n = o.number, first = (o.customer?.name || o.shipping?.name || '').split(' ')[0] || 'there';
  const link = `${siteUrl()}/account#orders/${o.id}`;
  const track = o.trackingUrl || (o.trackingNumber ? `${o.courier || 'Courier'} ${o.trackingNumber}` : '');
  const lines = {
    placed: [`Order ${n} placed`, `Thank you, ${first}. We have your order ${n} and are getting it ready.`],
    confirmed: [`Order ${n} confirmed`, `Your order ${n} is confirmed and being prepared at the atelier.`],
    packed: [`Order ${n} packed`, `Your order ${n} is packed in its signature box.`],
    shipped: [`Order ${n} shipped`, `Your order ${n} is on its way.${track ? ' Track it: ' + track : ''}`],
    out_for_delivery: [`Out for delivery`, `Your order ${n} is out for delivery today.`],
    delivered: [`Order ${n} delivered`, `Your order ${n} has been delivered. We hope you love it.`],
    cancelled: [`Order ${n} cancelled`, `Your order ${n} was cancelled. If you paid online, the refund will reach you in 5 to 7 working days.`],
    returned: [`Return received`, `We have received the return for order ${n}.`]
  };
  const [title, body] = lines[event] || [`Order ${n} updated`, `Your order ${n} is now: ${EVENT_LABELS[event] || event}.`];
  const items = (o.items || []).map((i) => `${i.name} (${i.size}) × ${i.qty}`).join(', ');
  const total = '₹' + Number(o.total || 0).toLocaleString('en-IN');
  return {
    title, body, link,
    sms: `Ambara: ${body} ${link}`.slice(0, 300),
    text: `${body}\n\n${items}\nTotal: ${total}\n\nSee your order: ${link}\n\nAmbara`,
    html: `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;padding:24px;color:#17151f">
      <p style="letter-spacing:.4em;font-size:20px;margin:0 0 4px">AMBARA</p><p style="color:#94733a;margin:0 0 24px">अम्बर</p>
      <h2 style="font-weight:400;margin:0 0 12px">${esc(title)}</h2>
      <p style="font-family:Arial,sans-serif;line-height:1.6">${esc(body)}</p>
      <p style="font-family:Arial,sans-serif;line-height:1.6;color:#6b6774">${esc(items)}<br>Total: <b>${total}</b></p>
      <p><a href="${link}" style="display:inline-block;background:#14122a;color:#c8a96a;padding:12px 22px;text-decoration:none;font-family:Arial,sans-serif;letter-spacing:.1em">VIEW YOUR ORDER</a></p></div>`
  };
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- channels ----------
function mailer(cfg) {
  if (cfg.enabled && cfg.host) {
    return { t: nodemailer.createTransport({ host: cfg.host, port: Number(cfg.port) || 587, secure: !!cfg.secure, auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined }), from: cfg.from || cfg.user };
  }
  if (process.env.SMTP_URL) return { t: nodemailer.createTransport(process.env.SMTP_URL), from: process.env.MAIL_FROM || 'Ambara <care@ambarafashion.com>' };
  return null;
}

export async function sendEmail(cfg, { to, subject, text, html }) {
  const m = mailer(cfg);
  if (!m) throw new Error('Email is not set up.');
  await m.t.sendMail({ from: m.from, to, subject, text, html });
}

// Indian numbers become 91XXXXXXXXXX; others keep their country code.
export function normPhone(p) {
  const d = String(p || '').replace(/[^\d+]/g, '');
  if (!d) return '';
  if (d.startsWith('+')) return d.slice(1);
  const n = d.replace(/^0+/, '');
  return n.length === 10 ? '91' + n : n;
}

export async function sendSms(cfg, to, message, vars = {}) {
  const phone = normPhone(to);
  if (!phone) throw new Error('No phone number.');
  const ok = async (r) => { if (!r.ok) throw new Error(`SMS provider answered ${r.status}: ${(await r.text()).slice(0, 200)}`); };
  if (cfg.provider === 'twilio') {
    const t = cfg.twilio;
    if (!t.accountSid || !t.authToken || !t.from) throw new Error('Twilio needs the account SID, auth token and a sender number.');
    await ok(await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(t.accountSid)}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(`${t.accountSid}:${t.authToken}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: '+' + phone, From: t.from, Body: message })
    }));
  } else if (cfg.provider === 'fast2sms') {
    if (!cfg.fast2sms.apiKey) throw new Error('Fast2SMS needs an API key.');
    await ok(await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST', headers: { authorization: cfg.fast2sms.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ route: 'q', message, numbers: phone.replace(/^91/, ''), flash: 0 })
    }));
  } else {
    // MSG91 Flow: a DLT-approved template with variables ##name## ##order## ##status## ##link##.
    const m = cfg.msg91;
    if (!m.authKey || !m.templateId) throw new Error('MSG91 needs an auth key and a flow (template) id.');
    await ok(await fetch('https://control.msg91.com/api/v5/flow', {
      method: 'POST', headers: { authkey: m.authKey, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ template_id: m.templateId, short_url: '0', recipients: [{ mobiles: phone, ...vars }] })
    }));
  }
}

// Firebase Cloud Messaging (HTTP v1) with a service-account JSON, signed here without extra packages.
let fcmToken = null;
async function fcmAccess(sa) {
  if (fcmToken && fcmToken.exp > Date.now() + 60_000) return fcmToken.token;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + sig }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Firebase sign-in failed: ' + (j.error_description || r.status));
  fcmToken = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return fcmToken.token;
}
export function parseServiceAccount(json) {
  if (!json) return null;
  const sa = typeof json === 'string' ? JSON.parse(json) : json;
  if (!sa.client_email || !sa.private_key || !sa.project_id) throw new Error('The service account JSON needs project_id, client_email and private_key.');
  return sa;
}
export async function sendPush(cfg, tokens, { title, body, data = {} }) {
  const sa = parseServiceAccount(cfg.serviceAccount);
  if (!sa) throw new Error('Push is not set up.');
  const access = await fcmAccess(sa);
  const dead = [];
  let sent = 0;
  for (const token of tokens) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token, notification: { title, body }, data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])), android: { priority: 'high' } } })
    });
    if (r.ok) sent++;
    else if (r.status === 404 || r.status === 400) dead.push(token);
  }
  if (dead.length) await db.query('DELETE FROM device_tokens WHERE token = ANY($1)', [dead]);
  return sent;
}

// ---------- the one entry point ----------
export async function notifyOrder(orderId, event) {
  try {
    const o = await loadOrder(orderId);
    const cfg = await getNotifySettings();
    const want = cfg.events[event] || { email: true, sms: false, push: true };
    const msg = compose(o, event);
    const { rows: [u] } = await db.query('SELECT email, phone FROM users WHERE id = $1', [o.customer.id]);
    const { rows: [note] } = await db.query(
      'INSERT INTO notifications (user_id, order_id, event, title, body, link) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [o.customer.id, o.id, event, msg.title, msg.body, `/account#orders/${o.id}`]);
    const result = {};
    const run = async (ch, fn) => { try { await fn(); result[ch] = 'sent'; } catch (e) { result[ch] = 'failed: ' + e.message; console.warn(`[notify] ${ch} for ${o.number}:`, e.message); } };
    const jobs = [];
    if (want.email && u?.email && (cfg.email.enabled || process.env.SMTP_URL)) jobs.push(run('email', () => sendEmail(cfg.email, { to: u.email, subject: `${msg.title} · Ambara`, text: msg.text, html: msg.html })));
    const phone = o.shipping?.phone || u?.phone;
    if (want.sms && cfg.sms.enabled && phone) jobs.push(run('sms', () => sendSms(cfg.sms, phone, msg.sms, { name: (o.customer.name || '').split(' ')[0], order: o.number, status: EVENT_LABELS[event] || event, link: msg.link })));
    if (want.push && cfg.push.enabled) {
      jobs.push(run('push', async () => {
        const { rows } = await db.query('SELECT token FROM device_tokens WHERE user_id = $1', [o.customer.id]);
        if (!rows.length) throw new Error('No app installed for this customer.');
        await sendPush(cfg.push, rows.map((r) => r.token), { title: msg.title, body: msg.body, data: { orderId: o.id, event } });
      }));
    }
    if (event === 'placed' && cfg.adminAlerts.onPlaced && cfg.adminAlerts.email) {
      jobs.push(run('admin', () => sendEmail(cfg.email, { to: cfg.adminAlerts.email, subject: `New order ${o.number} · ₹${Number(o.total).toLocaleString('en-IN')}`, text: `${o.customer.name} (${o.customer.email}) placed ${o.number}.\n${(o.items || []).map((i) => `${i.name} (${i.size}) × ${i.qty}`).join('\n')}\nPayment: ${o.paymentMethod}\n\n${siteUrl()}/admin#orders/${o.id}` })));
    }
    await Promise.all(jobs);
    await db.query('UPDATE notifications SET channels = $2 WHERE id = $1', [note.id, result]);
    return result;
  } catch (e) {
    console.error('[notify] order', orderId, event, e);
    return { error: e.message };
  }
}

// Fire and forget, so a slow SMS provider never holds up the customer.
export const notifyLater = (orderId, event) => { setImmediate(() => { notifyOrder(orderId, event); }); };

export { orderNumber };
