// Offline cache for the installed game. Bump VERSION on every release.
const VERSION = 'collie-v4.12.0';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png',
  './art/p0.webp', './art/p1.webp', './art/p2.webp', './art/p3.webp', './art/p4.webp', './art/l0.webp', './art/l1.webp', './art/l2.webp', './art/l3.webp', './art/l4.webp', './art/hero-port.webp', './art/hero-lab.webp', './art/port-coin.webp', './art/idea.webp', './art/map.webp', './art/boatswain.webp', './art/scientist.webp', './art/bg-port.webp', './art/bg-lab.webp', './art/b0.webp', './art/b1.webp', './art/b2.webp', './art/b3.webp', './art/b4.webp', './art/b5.webp', './art/b6.webp', './art/b7.webp', './art/b8.webp', './art/b9.webp', './art/bg-morning.webp', './art/bg-night.webp', './art/bg-noon.webp', './art/bg-sunset.webp', './art/gold.webp', './art/hero.webp', './art/m0.webp', './art/m1.webp', './art/m2.webp', './art/m3.webp', './art/m4.webp', './art/m5.webp', './art/m6.webp', './art/m7.webp', './art/m8.webp', './art/m9.webp', './art/sheep.webp',
  './art/icons.webp', './art/ball.webp', './art/ev-sea.webp', './art/ev-winter.webp', './art/hero-sea.webp', './art/hero-winter.webp', './art/plat.webp', './art/s0.webp', './art/s1.webp', './art/s2.webp', './art/s3.webp', './art/s4.webp', './art/t-auto.webp', './art/t-warp.webp', './art/t-x2.webp', './art/toy-cannon.webp', './art/toy-frisbee.webp', './art/toy-goose.webp', './art/toy-lamp.webp', './art/caste0.webp', './art/caste1.webp', './art/caste2.webp', './art/caste3.webp', './art/caste4.webp', './art/caste5.webp', './art/agent-up.webp', './art/agent-deal.webp', './art/black.webp', './art/offshore.webp', './art/tax.webp', './art/toy-anchor.webp', './art/toy-flask.webp', './art/toy-rope.webp', './art/w0.webp', './art/w1.webp', './art/w2.webp', './art/w3.webp', './art/w4.webp',
  './art/t0.webp', './art/t1.webp', './art/t2.webp', './art/t3.webp', './art/t4.webp', './art/f0.webp', './art/f1.webp', './art/f2.webp', './art/f3.webp', './art/f4.webp', './art/hero-town.webp', './art/hero-fab.webp', './art/steward.webp', './art/wool.webp', './art/rep.webp', './art/goods.webp', './art/toy-yarn.webp', './art/toy-helmet.webp', './art/bg-town.webp', './art/bg-fab.webp'];
// Cache files one by one so a single missing file does not break install.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => Promise.allSettled(FILES.map(f => fetch(f, { cache: 'reload' }).then(r => r.ok ? c.put(f, r) : null))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (req, r) => {
  if (r && r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); }
  return r;
};
const timeout = (p, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), ms); p.then(v => { clearTimeout(t); ok(v); }, err => { clearTimeout(t); no(err); }); });

// Pages: network first (3 s), then the cached page, then the cached game shell.
function page(e) {
  const net = fetch(e.request).then(r => put(e.request, r));
  e.waitUntil(net.catch(() => {})); // let a slow response still refresh the cache
  return timeout(net, 3000).then(r => r.ok ? r : Promise.reject(new Error('http ' + r.status)))
    .catch(() => caches.match(e.request, { ignoreSearch: true })
      .then(r => r || caches.match('./index.html'))
      .then(r => r || net));
}
// Art, icons, manifest: serve from cache, refresh in the background.
function asset(e) {
  return caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => put(e.request, r));
    if (hit) { try { e.waitUntil(net.catch(() => {})); } catch (err) {} return hit; }
    return net;
  });
}
// Everything else: network first, cache as offline fallback (no index.html fallback).
function other(e) {
  return fetch(e.request).then(r => put(e.request, r)).catch(() => caches.match(e.request).then(r => r || Response.error()));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || /\/api\//.test(url.pathname)) return;
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) return e.respondWith(page(e));
  if (/\/art\//.test(url.pathname) || /\/icon[^/]*\.(png|svg)$/.test(url.pathname) || url.pathname.endsWith('.webmanifest')) return e.respondWith(asset(e));
  e.respondWith(other(e));
});
