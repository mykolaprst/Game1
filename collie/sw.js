// Offline cache for the installed game. Bump VERSION on every release.
const VERSION = 'collie-v4.2.0';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png',
  './art/p0.webp', './art/p1.webp', './art/p2.webp', './art/p3.webp', './art/p4.webp', './art/l0.webp', './art/l1.webp', './art/l2.webp', './art/l3.webp', './art/l4.webp', './art/hero-port.webp', './art/hero-lab.webp', './art/port-coin.webp', './art/idea.webp', './art/map.webp', './art/boatswain.webp', './art/scientist.webp', './art/bg-port.webp', './art/bg-lab.webp', './art/b0.webp', './art/b1.webp', './art/b2.webp', './art/b3.webp', './art/b4.webp', './art/b5.webp', './art/b6.webp', './art/b7.webp', './art/b8.webp', './art/b9.webp', './art/bg-morning.webp', './art/bg-night.webp', './art/bg-noon.webp', './art/bg-sunset.webp', './art/gold.webp', './art/hero.webp', './art/m0.webp', './art/m1.webp', './art/m2.webp', './art/m3.webp', './art/m4.webp', './art/m5.webp', './art/m6.webp', './art/m7.webp', './art/m8.webp', './art/m9.webp', './art/sheep.webp',
  './art/icons.webp', './art/ball.webp', './art/ev-sea.webp', './art/ev-winter.webp', './art/hero-sea.webp', './art/hero-winter.webp', './art/plat.webp', './art/s0.webp', './art/s1.webp', './art/s2.webp', './art/s3.webp', './art/s4.webp', './art/t-auto.webp', './art/t-warp.webp', './art/t-x2.webp', './art/toy-cannon.webp', './art/toy-frisbee.webp', './art/toy-goose.webp', './art/toy-lamp.webp', './art/toy-rope.webp', './art/w0.webp', './art/w1.webp', './art/w2.webp', './art/w3.webp', './art/w4.webp',
  './art/t0.webp', './art/t1.webp', './art/t2.webp', './art/t3.webp', './art/t4.webp', './art/f0.webp', './art/f1.webp', './art/f2.webp', './art/f3.webp', './art/f4.webp', './art/hero-town.webp', './art/hero-fab.webp', './art/steward.webp', './art/wool.webp', './art/rep.webp', './art/goods.webp', './art/toy-yarn.webp', './art/toy-helmet.webp', './art/bg-town.webp', './art/bg-fab.webp'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first so updates arrive; cache when offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin || new URL(e.request.url).pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(VERSION).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
