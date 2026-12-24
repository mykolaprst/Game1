'use strict';
// ================= LAYERS: event world, town and factory share one engine =================
// 'ev' resets every 3 days. 'town' and 'fab' are permanent and survive retirement.
const EV_DAYS = 3;
const evKey = () => Math.floor(dayNum() / EV_DAYS);
const evUnlocked = () => S.biz[2].lvl > 0 || S.resets > 0;
const evEndMs = () => (evKey() + 1) * EV_DAYS * 864e5 + new Date().getTimezoneOffset() * 60000;
const freshLayer = (B, extra) => Object.assign({ money: 0, total: 0, biz: B.map((_, i) => ({ lvl: i ? 0 : 1, prog: 0, running: false, mgr: false })), upg: [], tier: 0 }, extra);
function ensureEv() {
  const k = evKey();
  if (S.ev && S.ev.k === k) return false;
  S.ev = freshLayer(EV_BIZ, { k, w: k % WORLDS.length });
  return true;
}
const curW = () => WORLDS[S.ev.w];
const townUnlocked = () => (S.league || 0) >= TOWN_LEAGUE;
const fabUnlocked = () => !!(S.town && S.town.biz[4].lvl > 0);
const portUnlocked = () => !!(S.fab && S.fab.biz[4].lvl > 0);
const labUnlocked = () => !!(S.port && S.port.biz[4].lvl > 0);
const LAYERS = ['town', 'fab', 'port', 'lab'];
const UNLOCK = { emp: () => townUnlocked(), main: () => true, ev: () => evUnlocked(), town: townUnlocked, fab: fabUnlocked, port: portUnlocked, lab: labUnlocked };
function ensureLayers() {
  if (townUnlocked() && !S.town) S.town = freshLayer(TOWN_BIZ);
  if (fabUnlocked() && !S.fab) S.fab = freshLayer(FAB_BIZ);
  if (portUnlocked() && !S.port) S.port = freshLayer(PORT_BIZ);
  if (labUnlocked() && !S.lab) S.lab = freshLayer(LAB_BIZ, { res: {} });
}
const resLv = id => (S.lab && S.lab.res && S.lab.res[id]) || 0;
const lvSum = L => L ? L.biz.reduce((s, b) => s + b.lvl, 0) : 0;
const logBoost = (total, div) => 1 + Math.max(0, total) / div; // total is already a logarithm
// Cross-links between the layers. All are log-based, so they keep mattering at any scale.
let woolCache = { t: 0, v: 1 };
function woolMult() { // farm income -> town
  const t = now();
  if (t - woolCache.t > 1000) { const w = Math.max(0, perSec()); woolCache = { t, v: 1 + w * w / 10 }; }
  return woolCache.v * Math.pow(1.5, tl('yarn'));
}
// Back-links grow with the source world's whole exponent, so every world keeps mattering. All are logs.
const linkL = (W, div, k) => W ? Math.max(2 * Math.log10(logBoost(W.total, div)), k * Math.max(0, W.total)) : 0;
const lRep = () => linkL(S.town, 2, 0.2); // town -> farm profit
const lGoods = () => linkL(S.fab, 2, 0.2); // factory -> town profit
const ordersMult = () => 1 + lvSum(S.town) / 50; // town -> factory profit
const lTech = () => linkL(S.fab, 3, 0.15); // factory -> farm taps
const cargoMult = () => 1 + lvSum(S.fab) / 50; // factory -> port
const lExport = () => linkL(S.port, 3, 0.15); // port -> farm, town, factory
const fundMult = () => 1 + lvSum(S.port) / 50; // port -> lab
const lSci = () => linkL(S.lab, 2, 0.25); // lab -> farm, closes the circle
// Layer upgrades are endless too: 60 at the old price, then steeper. Generated on demand.
const layerUpg = (base, step) => {
  const a = [];
  a.gen = n => {
    while (a.length <= n) { const m = a.length, target = [0, 1, 2, 3, 4, -1][m % 6], d = Math.max(0, m - 59);
      a.push({ target, mult: target === -1 ? 2 : 3, lc: Math.log10(base) + m * Math.log10(step) + 0.5 * d + 0.015 * d * d }); }
    return a[n];
  };
  a.gen(59); return a;
};
const LD = {
  ev: { biz: EV_BIZ, upg: EV_UPG, st: () => S.ev, cur: () => curW().cur, e: () => curW().e, name: () => curW().name,
    names: () => curW().biz, mgrs: () => curW().mgr, art: i => ART.ev[S.ev.w][i], mult: () => 0, speed: () => 1,
    tier: n => EV_TIERS[n] ? { p: Math.log10(EV_TIERS[n].p), r: EV_TIERS[n].r } : null },
  town: { biz: TOWN_BIZ, upg: layerUpg(5e4, 8), st: () => S.town, cur: () => '🪙', e: () => '🏘', name: () => 'Містечко',
    names: () => TOWN_BIZ.map(B => B.name), mgrs: () => TOWN_BIZ.map(B => B.m), art: i => ART.town[i],
    mult: memoF(() => Math.log10(woolMult() * pieMult()) + lGoods() + lExport() + resLv('town') * L2 + lMk('town')), speed: () => 1,
    tier: n => ({ p: 6 + 2 * n, r: { balls: 3 + 2 * n, plat: n % 2, x2: 1 } }) },
  fab: { biz: FAB_BIZ, upg: layerUpg(5e4, 8), st: () => S.fab, cur: () => '', e: () => '🏭', name: () => 'Фабрика',
    names: () => FAB_BIZ.map(B => B.name), mgrs: () => FAB_BIZ.map(B => B.m), art: i => ART.fab[i],
    mult: memoF(() => Math.log10(ordersMult() * pieMult()) + lExport() + resLv('fab') * L2 + lMk('fab')), speed: () => Math.pow(1.5, tl('helmet')),
    tier: n => ({ p: 6 + 2 * n, r: { balls: 2 + n, plat: 1 + Math.floor(n / 3), warp: 1 } }) },
  port: { biz: PORT_BIZ, upg: layerUpg(8e4, 8), st: () => S.port, cur: () => '\uE007', e: () => '\uE009', name: () => 'Порт',
    names: () => PORT_BIZ.map(B => B.name), mgrs: () => PORT_BIZ.map(B => B.m), art: i => ART.port[i],
    mult: memoF(() => Math.log10(cargoMult() * pieMult()) + resLv('port') * L2 + tl('anchor') * L2 + lMk('port')), speed: () => 1,
    tier: n => ({ p: 6 + 2 * n, r: { balls: 3 + n, plat: 1 + Math.floor(n / 2), auto: 1 } }) },
  lab: { biz: LAB_BIZ, upg: layerUpg(1e5, 8), st: () => S.lab, cur: () => '\uE008', e: () => '\uE00A', name: () => 'Лабораторія',
    names: () => LAB_BIZ.map(B => B.name), mgrs: () => LAB_BIZ.map(B => B.m), art: i => ART.lab[i],
    mult: memoF(() => Math.log10(fundMult() * pieMult()) + tl('flask') * L2 + lMk('lab')), speed: () => 1,
    tier: n => ({ p: 6 + 2 * n, r: { balls: 4 + n, plat: 2 + Math.floor(n / 2), x2: 2 } }) }
};
const isLayer = w => w in LD;
const lUpgAt = (k, n) => LD[k].upg.gen ? LD[k].upg.gen(n) : LD[k].upg[n];
function lOpenUpg(k, max) { const own = new Set(LD[k].st().upg), out = []; for (let u = 0; out.length < max && lUpgAt(k, u); u++) if (!own.has(u)) out.push(u); return out; }
const lMoney = (k, a) => LD[k].cur() + numL(a); // a is a logarithm
const lCycle = (k, i) => LD[k].biz[i].time / (Math.pow(2, msCount(LD[k].st().biz[i].lvl)) * LD[k].speed());
const lUpgCache = {};
function lUpgL(k, i) { // log of the upgrade multiplier, cached per layer
  const L = LD[k].st(), c = lUpgCache[k];
  if (!c || c.a !== L.upg || c.n !== L.upg.length) {
    const v = [0, 0, 0, 0, 0];
    for (const u of L.upg) { const U = lUpgAt(k, u); if (!U) continue; const l = Math.log10(U.mult); if (U.target === -1) v.forEach((_, j) => { v[j] += l; }); else v[U.target] += l; }
    lUpgCache[k] = { a: L.upg, n: L.upg.length, v };
  }
  return lUpgCache[k].v[i];
}
const lRevenue = (k, i) => { const b = LD[k].st().biz[i]; return LD[k].biz[i].lr + LG(b.lvl) + deep(b.lvl) * L2 + lUpgL(k, i) + LD[k].mult(); };
const lPerSec = k => LD[k].st() ? lsum(LD[k].st().biz.map((b, i) => b.lvl && b.mgr ? lRevenue(k, i) - Math.log10(lCycle(k, i)) : ZERO)) : ZERO;
const lTapBase = k => ladd(LD[k].mult(), lPerSec(k) + Math.log10(0.05));
const lCostFor = (k, i, n) => lvlCost(LD[k].biz[i], LD[k].st().biz[i].lvl, n);
const lMaxAfford = (k, i) => lvlAfford(LD[k].biz[i], LD[k].st().biz[i].lvl, LD[k].st().money);
const lBuyCount = (k, i) => buyN === 'max' ? Math.max(1, lMaxAfford(k, i)) : buyN === 'next' ? toNext(LD[k].st().biz[i].lvl) : buyN;
function lEarn(k, v) {
  const L = LD[k].st(); L.money = ladd(L.money, v); L.total = ladd(L.total, v);
  let T;
  while ((T = LD[k].tier(L.tier)) && L.total >= T.p) {
    L.tier++; const txt = grant(T.r);
    if (offlineCalc) evNotes.push(txt);
    else { celebrate(`${LD[k].e()} Нагорода: ${txt}`, 'fanfare'); if (world === k) renderList(); }
  }
}
function lTick(k, dt) {
  const L = LD[k].st(); if (!L) return;
  L.biz.forEach((b, i) => {
    if (!b.lvl || !(b.running || b.mgr)) return;
    b.prog += dt / lCycle(k, i);
    if (b.prog >= 1) {
      const cycles = b.mgr ? Math.floor(b.prog) : 1;
      lEarn(k, lRevenue(k, i) + Math.log10(cycles));
      if (b.mgr) b.prog -= cycles; else { b.prog = 0; b.running = false; }
    }
  });
}
function lBuy(k, i, btn) {
  const D = LD[k], n = lBuyCount(k, i), c = lCostFor(k, i, n), L = D.st(), b = L.biz[i];
  if (L.money < c) return deny(btn);
  const before = msCount(b.lvl), wasZero = !b.lvl;
  L.money = lsub(L.money, c); b.lvl += n; track('levels', n);
  if (wasZero) { celebrate(`${D.e()} ${D.names()[i]} відкрито!`, 'fanfare'); if (i === 4) openNextWorld(); renderList(); }
  else if (msCount(b.lvl) > before) { sfx.milestone(); buzz([30, 40, 60]); quake(); toast(`${D.names()[i]}: швидкість ×2!`); }
  else { sfx.buy(); buzz(18); }
  replay(btn, 'ping');
  refresh(true); save();
}
function lHire(k, i, btn) {
  const D = LD[k], L = D.st(), b = L.biz[i];
  if (b.mgr) return;
  if (!b.lvl || L.money < D.biz[i].lm) return deny(btn);
  L.money = lsub(L.money, D.biz[i].lm); b.mgr = true;
  sfx.bark(); buzz([20, 60, 20]); toast(`${D.mgrs()[i]} тепер керує: ${D.names()[i]}`);
  renderList(); save();
}
function lBuyUpg(k, u, btn, bulk) {
  const D = LD[k], L = D.st();
  if (L.upg.includes(u) || !lUpgAt(k, u)) return false;
  const c = lUpgAt(k, u).lc;
  if (L.money < c) { if (!bulk) deny(btn); return false; }
  L.money = lsub(L.money, c); L.upg.push(u);
  if (bulk) return true;
  sfx.buy(); buzz(22); renderList(); save();
  return true;
}
// Old names kept for the event world.
const evMoney = n => lMoney('ev', n), evTick = dt => lTick('ev', dt);
const HERO_FOR = { ev: () => ART.heroW[S.ev.w], town: () => ART.heroTown, fab: () => ART.heroFab, port: () => ART.heroPort, lab: () => ART.heroLab };
// A new world opened by the last business of the previous one.
function openNextWorld() {
  const before = LAYERS.filter(k => LD[k].st());
  ensureLayers();
  const added = LAYERS.filter(k => LD[k].st() && !before.includes(k));
  added.forEach(k => setTimeout(() => celebrate(`${LD[k].e()} Відкрито новий світ: ${LD[k].name()}!`, 'newWorld'), 900));
  renderWorlds();
}
function switchWorld(w) {
  if (UNLOCK[w] && !UNLOCK[w]()) return;
  ensureLayers();
  if (isLayer(w) && w !== 'ev' && !LD[w].st()) return;
  if (w !== world) ltab = 'biz';
  if (escape) endEscape();
  if (gold) { gold.remove(); gold = null; }
  world = w;
  if (w === 'ev') { ensureEv(); S.evSeen = S.ev.k; scene.dataset.world = curW().id; }
  else if (isLayer(w) || w === 'emp') scene.dataset.world = w;
  else delete scene.dataset.world;
  S.seen[w] = 1;
  dogEl.firstChild.src = isLayer(w) ? HERO_FOR[w]() : ART.hero;
  sfx.whoosh ? sfx.whoosh() : sfx.tick(); buzz([20, 40, 20]);
  window.scrollTo({ top: 0, behavior: 'auto' }); dropRects();
  renderTabs(); renderSeg(); renderList(); renderEvents(); updateSceneBtns(); save();
}
