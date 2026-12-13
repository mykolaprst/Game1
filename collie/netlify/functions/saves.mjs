// Cloud saves for Колі Тайкун.
// A device gets a random sync code (POST /api/new). The code is the only credential:
// any device that knows it can read and write the save (GET/PUT /api/save, header x-sync-code).
// Blobs are keyed by a SHA-256 of the code, so the store never holds codes in plain text.
import { getStore } from '@netlify/blobs';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I
const CODE_RE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const MAX_SAVE = 256 * 1024;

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

export async function handle(req, store) {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');

  if (path.endsWith('/api/new')) {
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    for (let k = 0; k < 5; k++) {
      const code = newCode();
      const { modified } = await store.setJSON(await keyFor(code), { created: Date.now(), save: null }, { onlyIfNew: true });
      if (modified) return json({ code });
    }
    return json({ error: 'busy' }, 503);
  }

  if (path.endsWith('/api/save')) {
    const code = normCode(req.headers.get('x-sync-code'));
    if (!CODE_RE.test(code)) return json({ error: 'bad_code' }, 400);
    const key = await keyFor(code);
    const rec = await store.get(key, { type: 'json' });
    if (!rec) return json({ error: 'not_found' }, 404);

    if (req.method === 'GET') return json({ code, save: rec.save });

    if (req.method === 'PUT') {
      const text = await req.text();
      if (text.length > MAX_SAVE) return json({ error: 'too_big' }, 413);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'bad_json' }, 400); }
      if (typeof body.json !== 'string' || typeof body.total !== 'number' || !isFinite(body.total)) return json({ error: 'bad_save' }, 400);
      const incoming = { json: body.json, total: body.total, lt: body.lt ? 1 : 0, resetAt: Number(body.resetAt) || 0, savedAt: Date.now() };
      if (rec.save && isNewer(rec.save, incoming)) return json({ conflict: true, save: rec.save }, 409);
      await store.setJSON(key, { ...rec, save: incoming });
      return json({ ok: true, savedAt: incoming.savedAt });
    }
    return json({ error: 'method' }, 405);
  }
  return json({ error: 'not_found' }, 404);
}

export default req => handle(req, getStore({ name: 'collie-saves', consistency: 'strong' }));
export const config = { path: ['/api/new', '/api/save'] };
