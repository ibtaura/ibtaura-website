// adarna.us Worker. The site is static files (served by Cloudflare's static assets); wrangler.jsonc sends only
// /api/* here first ("run_worker_first"), so every page and file is served exactly as before.
//
// POST /api/waitlist: the Clarus Health waitlist form on /clarus. It saves the email address, the ad and link tags
// (utm_*), the page, the referring site's domain and the visitor's country in the D1 database "clarus-waitlist".
// It stores no IP address and no user agent. See the privacy policy, section 1.5.

const ALLOWED_ORIGINS = new Set(['https://adarna.us', 'https://www.adarna.us']);
const MAX_BODY = 4096;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EXTRA_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'page', 'referrer_host'];

let tableReady = false;

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

function originAllowed(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const u = new URL(origin);
    if (u.protocol === 'https:' && u.hostname.endsWith('.workers.dev')) return true; // branch previews
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return true; // wrangler dev
  } catch (e) {}
  return false;
}

async function ensureTable(db) {
  if (tableReady) return;
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS waitlist (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT, page TEXT, referrer_host TEXT, country TEXT)"
    )
    .run();
  tableReady = true;
}

async function waitlist(request, env) {
  if (!originAllowed(request.headers.get('Origin'))) return json({ ok: false, error: 'forbidden' }, 403);
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
    return json({ ok: false, error: 'bad_request' }, 415);
  }
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413);

  let body;
  try { body = JSON.parse(raw); } catch (e) { return json({ ok: false, error: 'bad_request' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'bad_request' }, 400);

  // Honeypot: people never see or fill the "website" field; bots often do. Answer as if saved, save nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') return json({ ok: true });

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL.test(email)) return json({ ok: false, error: 'invalid_email' }, 400);

  const extra = EXTRA_FIELDS.map((k) => (typeof body[k] === 'string' && body[k].trim() ? body[k].trim().slice(0, 200) : null));
  const country = request.cf && typeof request.cf.country === 'string' ? request.cf.country.slice(0, 200) : null;

  try {
    await ensureTable(env.DB);
    await env.DB
      .prepare(
        'INSERT INTO waitlist (email, utm_source, utm_medium, utm_campaign, utm_content, utm_term, page, referrer_host, country) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING'
      )
      .bind(email, ...extra, country)
      .run();
  } catch (e) {
    console.error('waitlist insert failed', e && e.message);
    return json({ ok: false, error: 'server_error' }, 500);
  }
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/waitlist' || url.pathname === '/api/waitlist/') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'POST' });
      return waitlist(request, env);
    }
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return json({ ok: false, error: 'not_found' }, 404);
    return env.ASSETS.fetch(request);
  },
};
