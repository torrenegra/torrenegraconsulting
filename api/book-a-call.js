// POST /api/book-a-call
// Same logic as the staffing sites (nearshore.now). Receives the "Book a call" form, stores the lead in this project's private
// Vercel Blob store and emails it via SendGrid. Either one succeeding counts as
// received, so a lead is never dropped because one side is down.
//
// Environment (Vercel project settings):
//   BLOB_READ_WRITE_TOKEN  set automatically by the connected Blob store
//   SENDGRID_API_KEY       SendGrid key with Mail Send permission
//   LEAD_NOTIFY_TO         recipient(s), comma-separated
//   LEAD_FROM              optional sender; must be a verified sender or domain in SendGrid.
//                          Defaults to the first LEAD_NOTIFY_TO address.
import { put } from '@vercel/blob';

const SITE = 'Torrenegra Consulting';
const LIMITS = { name: 120, email: 200, phone: 40, needs: 4000, source: 300, page: 300 };
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

const clean = (v, max) => String(v ?? '').replace(/\u0000/g, '').trim().slice(0, max);
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function readFields(body) {
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = Object.fromEntries(new URLSearchParams(body)); }
  }
  body = body || {};
  return {
    name: clean(body.name, LIMITS.name),
    email: clean(body.email, LIMITS.email).toLowerCase(),
    phone: clean(body.phone, LIMITS.phone),
    needs: clean(body.needs, LIMITS.needs),
    source: clean(body.source, LIMITS.source),
    page: clean(body.page, LIMITS.page),
    lang: body.lang === 'es' ? 'es' : 'en',
    trap: clean(body.company_website, 200),
  };
}

const MSG = {
  en: {
    name: 'please enter your name.',
    email: 'please enter a valid email.',
    phone: 'please enter a phone number we can call.',
    needs: 'please tell us briefly what you need.',
    failed: 'we could not send your request. please try again in a minute.',
    received: 'request received',
    check: 'please check the form',
    thanks: 'thanks. we got your request and will get back to you as soon as possible to set up your call.',
    generic: 'something went wrong. please try again.',
    back: 'go back',
  },
  es: {
    name: 'escribe tu nombre.',
    email: 'escribe un correo valido.',
    phone: 'escribe un telefono al que te podamos llamar.',
    needs: 'cuentanos brevemente que necesitas.',
    failed: 'no pudimos enviar tu solicitud. intentalo de nuevo en un minuto.',
    received: 'solicitud recibida',
    check: 'revisa el formulario',
    thanks: 'gracias. recibimos tu solicitud y te contactaremos lo antes posible para agendar la llamada.',
    generic: 'algo salio mal. intentalo de nuevo.',
    back: 'volver',
  },
};

function validate(f) {
  const m = MSG[f.lang];
  const errors = {};
  if (!f.name) errors.name = m.name;
  if (!EMAIL_RE.test(f.email)) errors.email = m.email;
  if ((f.phone.match(/\d/g) || []).length < 7) errors.phone = m.phone;
  if (!f.needs) errors.needs = m.needs;
  return errors;
}

async function store(lead) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('BLOB_READ_WRITE_TOKEN not set');
  const day = lead.receivedAt.slice(0, 10);
  await put(`leads/${day}/${lead.receivedAt.replace(/[:.]/g, '-')}-${lead.id}.json`, JSON.stringify(lead, null, 2), {
    access: 'private', contentType: 'application/json', addRandomSuffix: false,
  });
}

async function notify(lead) {
  const key = process.env.SENDGRID_API_KEY;
  if (!key) throw new Error('SENDGRID_API_KEY not set');
  const recipients = String(process.env.LEAD_NOTIFY_TO || '').split(',').map((e) => e.trim()).filter(Boolean);
  if (!recipients.length) throw new Error('LEAD_NOTIFY_TO not set');
  const from = process.env.LEAD_FROM || recipients[0];
  const rows = [['Name', lead.name], ['Email', lead.email], ['Phone', lead.phone], ['Needs', lead.needs], ['How they heard about us', lead.source || '(not answered)'], ['Page', lead.page || '(unknown)'], ['Language', lead.lang], ['Received', lead.receivedAt]];
  const text = `New call request from ${SITE}.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nReply to this email to answer ${lead.name} directly.`;
  const html = `<p>New call request from <strong>${SITE}</strong>. Reply to this email to answer ${escapeHtml(lead.name)} directly.</p><table cellpadding="6" style="border-collapse:collapse;font:14px/1.4 sans-serif">${rows.map(([k, v]) => `<tr><td style="color:#666;vertical-align:top;white-space:nowrap">${k}</td><td style="white-space:pre-wrap">${escapeHtml(String(v))}</td></tr>`).join('')}</table>`;
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: recipients.map((email) => ({ email })) }],
      from: { email: from, name: `${SITE} website` },
      reply_to: { email: lead.email, name: lead.name },
      subject: `Book a call: ${lead.name} (${SITE})`,
      content: [{ type: 'text/plain', value: text }, { type: 'text/html', value: html }],
      tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } },
    }),
  });
  if (!res.ok) throw new Error(`SendGrid ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

function reply(req, res, status, payload, lang = 'en') {
  const m = MSG[lang];
  const wantsJson = String(req.headers.accept || '').includes('application/json');
  if (wantsJson) return res.status(status).json(payload);
  // No-JavaScript fallback: a plain page instead of JSON.
  const msg = payload.ok
    ? m.thanks
    : Object.values(payload.errors || {})[0] || payload.error || m.generic;
  res.status(status).setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${SITE}</title><body style="font:18px/1.5 system-ui,sans-serif;max-width:560px;margin:15vh auto;padding:0 24px"><h1 style="font-size:28px">${payload.ok ? m.received : m.check}</h1><p>${escapeHtml(msg)}</p><p><a href="javascript:history.back()">${m.back}</a></p></body>`);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  const f = readFields(req.body);
  if (f.trap) return reply(req, res, 200, { ok: true }, f.lang); // honeypot: pretend success
  const errors = validate(f);
  if (Object.keys(errors).length) return reply(req, res, 400, { ok: false, errors }, f.lang);

  const lead = {
    id: Math.random().toString(36).slice(2, 10),
    site: SITE,
    receivedAt: new Date().toISOString(),
    name: f.name, email: f.email, phone: f.phone, needs: f.needs, source: f.source, page: f.page, lang: f.lang,
    referrer: clean(req.headers.referer, 300),
    userAgent: clean(req.headers['user-agent'], 300),
    country: clean(req.headers['x-vercel-ip-country'], 8),
  };

  const [stored, emailed] = await Promise.allSettled([store(lead), notify(lead)]);
  if (stored.status === 'rejected') console.error('[book-a-call] store failed:', stored.reason?.message);
  if (emailed.status === 'rejected') console.error('[book-a-call] email failed:', emailed.reason?.message);
  console.log('[book-a-call] lead', lead.id, 'stored:', stored.status, 'emailed:', emailed.status);

  if (stored.status === 'rejected' && emailed.status === 'rejected') {
    return reply(req, res, 500, { ok: false, error: MSG[f.lang].failed }, f.lang);
  }
  return reply(req, res, 200, { ok: true }, f.lang);
}
