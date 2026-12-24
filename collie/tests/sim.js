#!/usr/bin/env node
// Fast simulation of a new active player on the real game code (no waiting: the page's clock is faked).
//   node collie/tests/sim.js [hours=10] [seed=1]
// The player taps 4 times a second, buys the best affordable thing on the farm and in every open world by hand,
// catches every gold sheep and runaway, claims orders and the daily chest, spends ⭐ on the cheapest useful thing
// and retires when the claimable medals at least match the medals ever earned (at most every two minutes).
'use strict';
const lib = require('./lib');
const HOURS = +process.argv[2] || 10, SEED = +process.argv[3] || 1;

// Before the game loads: a clock we move by hand, no timers and no frames, so only our steps run.
const CLOCK = () => {
  const D = Date, T0 = new D(2026, 0, 5, 9).getTime(); let t = 0; // a Monday morning
  window.__step = s => { t += s * 1000; };
  window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(T0 + t); } static now() { return T0 + t; } };
  performance.now = () => t;
  const q = []; let id = 1;
  window.setTimeout = (f, ms) => { q.push({ id, at: t + (ms || 0), f }); return id++; };
  window.clearTimeout = i => { const k = q.findIndex(x => x.id === i); if (k >= 0) q.splice(k, 1); };
  window.__timers = () => { for (let k = 0; k < q.length;) if (q[k].at <= t) q.splice(k, 1)[0].f(); else k++; };
  window.setInterval = () => 0; window.requestAnimationFrame = () => 0;
};
const PLAY = ([hours, off]) => {
  if (off) eval(off); // tuning only: SIM_JS='code run in the page before the start'
  const MIN_RUN = 120e3; let lastRet = 0; // nobody restarts more often than every two minutes
  const DT = 0.5, first = {}, stamp = k => { if (!(k in first)) first[k] = now(); }, t0 = now(), hoursLog = [];
  // Only the engine matters here: drawing is switched off.
  for (const f of ['refresh', 'renderList', 'renderTabs', 'renderWorlds', 'renderEvents', 'renderOrders', 'updateSceneBtns', 'toast', 'celebrate', 'burst', 'floatText', 'confetti', 'drawFx', 'openMap', 'openAuto', 'modal', 'replay', 'quake', 'buzz', 'save', 'mapLive', 'impUi', 'fitMoney', 'renderStoryLine', 'storyLive', 'rankDrama', 'deny']) window[f] = () => {};
  for (const k in sfx) sfx[k] = () => {};
  const btn = document.createElement('button'), tapAt = { clientX: 200, clientY: 200 };
  let spent = 0, idle = 0, maxIdle = 0, wallAt = 0, sLast = 0, eLast = 0, lastBuy = now(), nRet = 0;
  const spend0 = spendStars; window.spendStars = (c, b) => { const ok = S.stars >= c; if (ok) { S.stars -= c; spent += c; } return ok; };
  const star = () => { // the cheapest useful ⭐ purchase
    const o = [];
    for (const X of SHOP) if (!X.need || X.need()) { const c = itemCost(X, sl(X.id)); if (c != null) o.push([c, () => buyItem(X, btn)]); }
    if (townUnlocked()) {
      for (const k of W5) if (mkOpen(k)) o.push([routeCost(routeLv(k)), () => buyRoute(k, btn)]);
      o.push([towerCost(S.star.tw), () => buyTower(btn)]);
      for (const k of W5) if (AUTO[k].open()) o.push([autoStar(k), () => buyAuto(k, btn)]);
      for (const U of AP_UP) if (apCost(U) != null) o.push([apCost(U), () => buyApUp(U, btn)]);
    }
    o.sort((a, b) => a[0] - b[0]); if (o[0] && S.stars >= o[0][0]) o[0][1]();
  };
  const steps = hours * 3600 / DT;
  for (let n = 0; n < steps; n++) {
    __step(DT); __timers(); $('modal').hidden = true;
    frameBody(performance.now());
    doTap(tapAt); doTap(tapAt);
    S.biz.forEach((b, i) => { if (b.lvl && !b.mgr && !b.running) startBiz(i); });
    LAYERS.concat('ev').forEach(k => { const L = LD[k].st(); if (L) L.biz.forEach(b => { if (b.lvl && !b.mgr && !b.running) { b.running = true; b.prog = 0; } }); });
    if (gold) gold.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 100 }));
    if (escape) escape.els.slice().forEach(herd);
    let bought = false;
    if (n % 2 && autoBuyOne('main')) bought = true; // one purchase a second in each place
    if (n % 2) for (const k of LAYERS.concat('ev')) if (LD[k].st()) autoBuyOne(k);
    if (bought) { lastBuy = now(); } else { idle = (now() - lastBuy) / 1000; if (idle > maxIdle && !S.town) { maxIdle = idle; wallAt = (now() - t0) / 60000; } }
    S.biz.forEach((b, i) => { if (b.lvl) stamp('biz' + (i + 1)); if (b.mgr) stamp('mgr'); });
    if (n % 20 === 0) {
      S.orders.forEach((o, k) => { if (o && orderProgress(o) >= o.need) claimOrder(k, btn); });
      if (dailyReady()) claimDaily(btn);
      if (S.imp.q >= 1) fireImp();
      if (S.treats >= 1) useTreat('x2');
      star();
      for (const P of PERKS) { const c = perkCostL(P, perk(P.id)); if (c != null && (P.league || 0) <= S.league && c < S.medals - 1) buyPerk(P, btn); }
      ensureLayers();
      for (const k of LAYERS) if (S[k]) stamp(k);
      const add = claimable();
      if (has(add) && add >= Math.max(1, S.medalsEarned) && now() - lastRet > MIN_RUN) { lastRet = now(); retire(); stamp('retire'); nRet++; lastBuy = now(); }
    }
    if (window.__min && n % 120 === 0 && n / 120 <= window.__min) __log.push([n / 120, +S.total.toFixed(2), +perSec().toFixed(2), S.biz.filter(b => b.lvl).length, S.resets, +S.medals.toFixed(1), Math.round(S.starsEarned)].join(' '));
    if ((n + 1) % (3600 / DT) === 0) { hoursLog.push({ h: hoursLog.length + 1, earned: Math.round(S.starsEarned - eLast), spent: Math.round(spent - sLast), total: +S.total.toFixed(1), league: S.league, retires: nRet, town: S.town ? +S.town.total.toFixed(1) : '', fab: S.fab ? +S.fab.total.toFixed(1) : '', port: S.port ? +S.port.total.toFixed(1) : '', lab: S.lab ? +S.lab.total.toFixed(1) : '', a: +balanceA().aEff.toFixed(2) }); eLast = S.starsEarned; sLast = spent; }
  }
  return { log: window.__log, first: Object.fromEntries(Object.entries(first).map(([k, v]) => [k, (v - t0) / 60000])), hoursLog, maxIdle, wallAt, roads: roadsSum(), tower: S.star.tw, auto: W5.map(autoLv) };
};
(async () => {
  const b = await lib.launch(), ctx = await b.newContext(), page = await ctx.newPage(), errs = [], t0 = Date.now();
  page.on('pageerror', e => errs.push(e.stack.split('\n').slice(0, 3).join(' | '))); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await page.addInitScript(CLOCK);
  await page.addInitScript(`(() => { let a = ${SEED}; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()`);
  await page.goto(lib.URL + '#debug');
  const r = await page.evaluate(PLAY, [HOURS, process.env.SIM_JS || '']);
  if (r.log) console.log(r.log.join('\n'));
  const f = m => m == null ? '—' : m < 60 ? m.toFixed(1) + ' min' : (m / 60).toFixed(2) + ' h';
  const N = { mgr: 'first manager', retire: 'first retire', town: 'town', fab: 'factory', port: 'port', lab: 'lab' };
  console.log('First time to:'); for (const k of [...Array(10).keys()].map(i => 'biz' + (i + 1)).concat(Object.keys(N))) console.log(`  ${(N[k] || 'business ' + k.slice(3)).padEnd(14)} ${f(r.first[k])}`);
  console.log(`Longest time with nothing to buy on the farm before the town: ${(r.maxIdle / 60).toFixed(1)} min (at ${f(r.wallAt)})`);
  console.table(r.hoursLog); console.log('roads', r.roads, 'tower', r.tower, 'managers', r.auto.join('/'));
  console.log(`${HOURS} h simulated in ${((Date.now() - t0) / 1000).toFixed(1)} s`, errs.length ? 'ERRORS: ' + [...new Set(errs)].slice(0, 5).join('\n') : '');
  await b.close(); process.exit(errs.length ? 1 : 0);
})();
