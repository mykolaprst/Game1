'use strict';
// ================= AUTOPILOT: head managers that buy for you =================
// Zorya runs the farm (paid in town coins); Gvyntyk runs the town (paid in factory goods).
const AUTO = {
  main: { n: 'Управителька Зоря', done: 'стала', pay: 'town', base: 2e4, k: 14, max: Infinity, unlocked: () => !!S.town },
  town: { n: 'Бригадир Гвинтик', done: 'став', pay: 'fab', base: 5e4, k: 14, max: Infinity, unlocked: () => !!S.fab },
  fab: { n: 'Боцман Якорик', done: 'став', pay: 'port', base: 8e4, k: 14, max: Infinity, unlocked: () => !!S.port },
  port: { n: 'Професорка Колба', done: 'стала', pay: 'lab', base: 1e5, k: 14, max: Infinity, unlocked: () => !!S.lab },
  // The lab is the last world, so its assistant is paid with the lab's own grants.
  lab: { n: 'Лаборант Пробірка', done: 'став', pay: 'lab', base: 3e5, k: 14, max: Infinity, unlocked: () => !!S.lab }
};
// Which head manager is hired with each world's money (shown on that world's upgrades tab).
const AUTO_IN = { town: 'main', fab: 'town', port: 'fab', lab: 'port' };
const AUTO_ART = { main: () => ART.steward, town: () => ART.toy.helmet, fab: () => ART.boatswain, port: () => ART.scientist, lab: () => ART.toy.flask };
const AUTO_WHERE = { main: ['ферму', 'фермі'], town: ['Містечко', 'Містечку'], fab: ['Фабрику', 'Фабриці'], port: ['Порт', 'Порту'], lab: ['Лабораторію', 'Лабораторії'] };
const autoLv = k => (S.auto && S.auto[k] && S.auto[k].lv) || 0;
const autoCost = k => autoLv(k) >= AUTO[k].max ? null : Math.log10(AUTO[k].base) + autoLv(k) * Math.log10(AUTO[k].k);
// Hiring is paid with the next world's money; every level after that costs ⭐ Зірки (+4% per level),
// so a level is a choice against hype and lobbying. World money can't be saved: autopilots spend it.
const autoStar = k => { const l = autoLv(k); return l && l < AUTO[k].max ? Math.ceil(4 * Math.pow(1.025, l)) : null; };
const autoPrice = k => autoLv(k) ? (autoStar(k) == null ? '' : `${autoStar(k)}⭐`) : lMoney(AUTO[k].pay, autoCost(k));
const autoCan = k => autoLv(k) ? autoStar(k) != null && S.mk.inf >= autoStar(k) : !!LD[AUTO[k].pay].st() && LD[AUTO[k].pay].st().money >= autoCost(k);
const autoRateOf = k => autoLv(k) ? (1 + autoLv(k)) * apTurbo() : 0; // purchases per second
// Head managers also run the business, and their bonus grows with the world itself:
// each level ×1,2, every 10 levels ×10, and each level adds 0,2% of the world's earned magnitude (its log).
// The share part stops at level 60 (at most +12% of the world's log), so resets can't run away
// (see the balance note: a = 0,65 / (1 − s) must stay under ~0,85). From level 61 on every level is ×10 instead.
const AUTO_MS = 10, AUTO_LV = Math.log10(1.2), AUTO_SC = 0.002, AUTO_SCAP = 60;
const autoT = k => Math.max(0, k === 'main' ? S.total : (LD[k] && LD[k].st() ? LD[k].st().total : 0)) || 0;
const lAutoAt = (k, l) => l ? l * AUTO_LV + Math.floor(l / AUTO_MS) + Math.max(0, l - AUTO_SCAP) * (1 - AUTO_LV) + AUTO_SC * Math.min(l, AUTO_SCAP) * autoT(k) : 0;
const lAuto = k => lAutoAt(k, autoLv(k));
function buyAuto(k, btn) {
  const c = autoCost(k), L = LD[AUTO[k].pay].st();
  if (c == null || !L) return;
  const before = incL(k);
  if (autoLv(k)) { if (!mkSpend(autoStar(k), btn)) return; }
  else { if (L.money < c) return deny(btn); L.money = lsub(L.money, c); }
  S.auto[k].lv++; S.auto[k].on = true;
  const lv = S.auto[k].lv;
  if (S.auto[k].lv === 1) celebrate(` ${AUTO[k].n} ${AUTO[k].done} до роботи!`, 'fanfare');
  else if (lv % AUTO_MS === 0) burst(k, before, `${AUTO[k].n} ${roman(lv)}: дохід ${MK_GEN[k] || MK_W[k].n} ×10!`, 'fanfare');
  else { sfx.buy(); toast(`${AUTO[k].n} ${roman(lv)}: дохід ×${xN(lAuto(k))} · ${num(autoRateOf(k))} покупок/с`); }
  renderList(); save(); apLive();
}
// Candidate purchases. Each is {cost, go(), g(T)}: g is the gain as a share of the world's income T
// (both logs in, a plain fraction out; Infinity = always first, e.g. unlocking the next business).
// The gain is measured with the real income functions by trying the change and undoing it.
const farmBizL = i => { const b = S.biz[i]; return b.lvl && b.mgr ? revenue(i) - Math.log10(cycleTime(i)) : ZERO; };
const lBizL = (k, i) => { const b = LD[k].st().biz[i]; return b.lvl && b.mgr ? lRevenue(k, i) - Math.log10(lCycle(k, i)) : ZERO; };
function tryGain(b, key, val, incF, T) { // share of T gained by setting b[key] = val
  const old = b[key], a = incF(); b[key] = val; const z = incF(); b[key] = old;
  return has(z) ? (has(a) ? pw(a - T) * (pw(z - a) - 1) : pw(z - T)) : 0;
}
function farmCands() {
  const c = [];
  S.biz.forEach((b, i) => {
    if (b.lvl) {
      const n = toNext(b.lvl); c.push({ cost: costFor(i, n), go: () => { S.biz[i].lvl += n; track('levels', n); }, g: T => tryGain(b, 'lvl', b.lvl + n, () => farmBizL(i), T) });
      if (!b.mgr) c.push({ cost: LG(MANAGERS[i].cost), go: () => { S.biz[i].mgr = true; }, g: T => tryGain(b, 'mgr', true, () => farmBizL(i), T) });
    }
  });
  const lock = S.biz.findIndex(b => !b.lvl);
  if (lock >= 0) c.push({ cost: BIZ[lock].lc, go: () => { S.biz[lock].lvl = 1; updatePhase(); }, g: () => Infinity });
  const u = openUpg(1)[0], U = upgAt(u);
  c.push({ cost: U.lc, go: () => { S.upg.push(u); }, g: T => U.target === -1 ? U.mult - 1 : (U.mult - 1) * pw(farmBizL(U.target) - T) });
  c.push({ cost: tapLc(S.tap), go: () => { S.tap++; }, g: () => 0.02 });
  return c;
}
function layerCands(k) {
  const D = LD[k], L = D.st(), c = [];
  L.biz.forEach((b, i) => {
    if (b.lvl) {
      const n = toNext(b.lvl); c.push({ cost: lCostFor(k, i, n), go: () => { L.biz[i].lvl += n; }, g: T => tryGain(b, 'lvl', b.lvl + n, () => lBizL(k, i), T) });
      if (!b.mgr) c.push({ cost: D.biz[i].lm, go: () => { L.biz[i].mgr = true; }, g: T => tryGain(b, 'mgr', true, () => lBizL(k, i), T) });
    } else c.push({ cost: lCostFor(k, i, 1), go: () => { L.biz[i].lvl = 1; if (i === 4) openNextWorld(); }, g: () => Infinity });
  });
  const u = lOpenUpg(k, 1)[0];
  if (u != null) { const U = lUpgAt(k, u); c.push({ cost: U.lc, go: () => { L.upg.push(u); }, g: T => U.target === -1 ? U.mult - 1 : (U.mult - 1) * pw(lBizL(k, U.target) - T) }); }
  return c;
}
// What a world's autopilot buys next: among what it can afford, the best gain per price
// (v4.8; before, simply the cheapest).
function autoPick(k, have) {
  const dc = apDisc(), cs = (k === 'main' ? farmCands() : layerCands(k)).filter(x => x.cost + dc <= have);
  if (cs.length < 2) return cs[0] || null;
  const T = k === 'main' ? perSec() : lPerSec(k);
  if (!has(T)) return cs.sort((a, b) => a.cost - b.cost)[0];
  let best = cs[0], bs = -Infinity;
  for (const x of cs) { const g = x.g(T), sc = g === Infinity ? Infinity : Math.log10(Math.max(g, 1e-12)) - x.cost; if (sc > bs) { bs = sc; best = x; } }
  return best;
}
const autoAccs = { main: 0, town: 0, fab: 0, port: 0, lab: 0 };
let autoDirty = false, autoDrawn = 0, autoLog = {}, autoReportAt = now() + 60000;
const AUTO_EMO = { main: '🏡', town: '🏘', fab: '🏭', port: '\uE009', lab: '🧪', up: '🛠️' };
// Once a minute: what the autopilots bought, and every 40 purchases a mystery crate.
function autoReport() {
  const tn = now(); if (tn < autoReportAt) return;
  autoReportAt = tn + 60000;
  const parts = Object.keys(autoLog).filter(k => autoLog[k] > 0), sum = parts.reduce((a, k) => a + autoLog[k], 0);
  if (!sum) return;
  S.autoBuys = (S.autoBuys || 0) + sum;
  const crates = Math.floor(S.autoBuys / 40) - Math.floor((S.autoBuys - sum) / 40);
  autoLog = {};
  const prize = crates > 0 ? mysteryCrate() : '';
  if (document.hidden || !$('modal').hidden || offlineCalc) return;
  let txt = '🤖 За хвилину автопілоти купили ' + sum + ' ' + plural(sum, 'річ', 'речі', 'речей') + ' ' + parts.map(k => AUTO_EMO[k]).join('');
  if (prize) txt += ' · ' + prize;
  toast(txt);
}
// A crate with a random prize: money, a boost, a treat or a ball.
function mysteryCrate() {
  const r = Math.random();
  if (r < 0.35) { const v = incomeFor(rand(60, 300)); earn(v); return '🎁 скринька: ' + money(v); }
  if (r < 0.6) { addBoost(3, 60, 'Скринька'); return '🎁 скринька: прибуток ×3 на хвилину'; }
  if (r < 0.85) return '🎁 скринька: ' + grant(Math.random() < 0.5 ? { x2: 1 } : { warp: 1 });
  return '🎁 скринька: ' + grant({ balls: 2 });
}
function autoRun(dt) {
  for (const k of ['main', 'town', 'fab', 'port', 'lab']) {
    const r = autoRateOf(k);
    if (!r || !S.auto[k].on || (k !== 'main' && !LD[k].st())) { autoAccs[k] = 0; continue; }
    autoAccs[k] = Math.min(autoAccs[k] + dt * r, 5);
    let bought = 0;
    while (autoAccs[k] >= 1) {
      autoAccs[k]--;
      const have = k === 'main' ? S.money : LD[k].st().money;
      const dc = apDisc(), best = autoPick(k, have);
      if (!best) { autoAccs[k] = 0; break; }
      if (k === 'main') S.money = lsub(S.money, best.cost + dc); else LD[k].st().money = lsub(LD[k].st().money, best.cost + dc);
      best.go(); bought++; autoLog[k] = (autoLog[k] || 0) + 1;
    }
    if (bought && world === k) autoDirty = true;
  }
  // Lists with one row per purchase are rebuilt at most every 2 s, so the player's taps are not lost.
  if (autoDirty && performance.now() - autoDrawn > 2000) {
    autoDirty = false; autoDrawn = performance.now();
    const listy = world === 'main' ? (tab === 'mgr' || (tab === 'upg' && upgView === 'money')) : isLayer(world) && world !== 'ev' && ltab !== 'links';
    if (listy && $('modal').hidden) renderList(); else refresh(true);
  }
}
