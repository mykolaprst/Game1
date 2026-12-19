// Cloud saves for Колі Тайкун.
// A device gets a random sync code (POST /api/new). The code is the only credential:
// any device that knows it can read and write the save (GET/PUT /api/save, header x-sync-code).
// Blobs are keyed by a SHA-256 of the code, so the store never holds codes in plain text.
// Record shape: { created, save, prev } where prev is the save that the last PUT replaced
// (GET /api/save?prev=1 returns it).
import { getStore } from '@netlify/blobs';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I
const CODE_RE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const MAX_SAVE = 32 * 1024; // bytes of the PUT body
const MAX_LOG_TOTAL = 1e6;  // log10 of lifetime earnings
const MAX_CLOCK_SKEW = 86400000;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  const s = Array.from(b, x => ALPHABET[x % ALPHABET.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})(.{4})$/, '$1-$2-$3');
async function keyFor(code) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('collie:' + code));
  return 'acct/' + Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, '0')).join('');
}
// Same rule as the client: a newer reset wins, otherwise more lifetime earnings wins.
// Saves from game v4.1 send the lifetime total as a base-10 logarithm (lt: 1); older ones sent the plain number.
const logTotal = d => d.lt ? (d.total || 0) : Math.log10(1 + Math.max(0, d.total || 0));
function isNewer(a, b) {
  const ra = a.resetAt || 0, rb = b.resetAt || 0;
  return ra > rb || (ra === rb && logTotal(a) > logTotal(b) + 4.3e-5);
}

// Returns a clean save record, or an error code string.
function parseSave(text) {
  let body;
  try { body = JSON.parse(text); } catch { return 'bad_json'; }
  if (!body || typeof body !== 'object' || typeof body.json !== 'string') return 'bad_save';
  let game;
  try { game = JSON.parse(body.json); } catch { return 'bad_save'; }
  if (!game || typeof game !== 'object' || Array.isArray(game) || !(Number(game.v) >= 3)) return 'bad_save';
  const lt = body.lt ? 1 : 0;
  const total = body.total;
  if (typeof total !== 'number' || !Number.isFinite(total) || total < 0) return 'bad_total';
  if (lt && total > MAX_LOG_TOTAL) return 'bad_total';
  const resetAt = body.resetAt == null ? 0 : Number(body.resetAt);
  if (!Number.isFinite(resetAt) || resetAt < 0 || resetAt > Date.now() + MAX_CLOCK_SKEW) return 'bad_reset';
  return { json: body.json, total, lt, resetAt, savedAt: Date.now() };
}

// setJSON returns { modified } on @netlify/blobs >= 10; older versions return nothing
// and ignore onlyIfMatch/onlyIfNew, so treat that as a (best-effort) success.
const wrote = res => !res || res.modified !== false;

async function readRec(store, key) {
  const r = await store.getWithMetadata(key, { type: 'json' });
  return r ? { rec: r.data, etag: r.etag } : null;
}

async function putSave(req, store, key) {
  const len = Number(req.headers.get('content-length'));
  if (len > MAX_SAVE) return json({ error: 'too_big' }, 413);
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_SAVE) return json({ error: 'too_big' }, 413);
  const incoming = parseSave(text);
  if (typeof incoming === 'string') return json({ error: incoming }, 400);

  // Compare-and-swap on the blob etag; retry once if another write sneaks in.
  for (let attempt = 0; attempt < 2; attempt++) {
    const cur = await readRec(store, key);
    if (!cur || !cur.rec) return json({ error: 'not_found' }, 404);
    const { rec, etag } = cur;
    if (rec.save && isNewer(rec.save, incoming)) return json({ conflict: true, save: rec.save }, 409);
    const next = { created: rec.created, save: incoming, prev: rec.save || rec.prev || null };
    const res = await store.setJSON(key, next, etag ? { onlyIfMatch: etag } : {});
    if (wrote(res)) return json({ ok: true, savedAt: incoming.savedAt });
  }
  const cur = await readRec(store, key);
  return json({ conflict: true, save: cur && cur.rec ? cur.rec.save : null }, 409);
}

export async function handle(req, store) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');

  if (path.endsWith('/api/new')) {
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    for (let k = 0; k < 5; k++) {
      const code = newCode();
      const res = await store.setJSON(await keyFor(code), { created: Date.now(), save: null, prev: null }, { onlyIfNew: true });
      if (wrote(res)) return json({ code });
    }
    return json({ error: 'busy' }, 503);
  }

  if (path.endsWith('/api/save')) {
    const code = normCode(req.headers.get('x-sync-code'));
    if (!CODE_RE.test(code)) return json({ error: 'bad_code' }, 400);
    const key = await keyFor(code);

    if (req.method === 'GET') {
      const rec = await store.get(key, { type: 'json' });
      if (!rec) return json({ error: 'not_found' }, 404);
      const prev = url.searchParams.get('prev');
      return json({ code, save: prev && prev !== '0' ? (rec.prev || null) : rec.save });
    }
    if (req.method === 'PUT') return putSave(req, store, key);
    return json({ error: 'method' }, 405);
  }
  return json({ error: 'not_found' }, 404);
}

export default req => handle(req, getStore({ name: 'collie-saves', consistency: 'strong' }));
// Netlify code-based rate limit, per client IP and domain. The client writes at most
// every 20 s while playing, so 60 requests a minute is plenty for normal play.
export const config = {
  path: ['/api/new', '/api/save'],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
