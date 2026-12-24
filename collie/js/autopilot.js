'use strict';
// ================= AUTOPILOT: head managers that buy for you =================
// One head manager per world. Hiring and every level cost ⭐; `hire` is the price of the first level.
const AUTO = {
  main: { n: 'Управителька Зоря', done: 'стала', hire: 10, open: () => !!S.town, lock: () => `Стане до роботи, коли відкриється Містечко (ліга «${leagueName(TOWN_LEAGUE)}»)` },
  town: { n: 'Бригадир Гвинтик', done: 'став', hire: 20, open: () => !!S.fab, lock: () => 'Стане до роботи, коли відкриється Фабрика' },
  fab: { n: 'Боцман Якорик', done: 'став', hire: 30, open: () => !!S.port, lock: () => 'Стане до роботи, коли відкриється Порт' },
  port: { n: 'Професорка Колба', done: 'стала', hire: 40, open: () => !!S.lab, lock: () => 'Стане до роботи, коли відкриється Лабораторія' },
  lab: { n: 'Лаборант Пробірка', done: 'став', hire: 50, open: () => !!S.lab, lock: () => 'Стане до роботи, коли відкриється Лабораторія' }
};
const AUTO_ART = { main: () => ART.steward, town: () => ART.toy.helmet, fab: () => ART.boatswain, port: () => ART.scientist, lab: () => ART.toy.flask };
const AUTO_WHERE = { main: ['ферму', 'фермі'], town: ['Містечко', 'Містечку'], fab: ['Фабрику', 'Фабриці'], port: ['Порт', 'Порту'], lab: ['Лабораторію', 'Лабораторії'] };
const autoLv = k => (S.auto && S.auto[k] && S.auto[k].lv) || 0;
const autoStar = k => { const l = autoLv(k); return l ? Math.ceil(4 * Math.pow(1.04, l)) : AUTO[k].hire; }; // ⭐ for the next level
const autoCan = k => AUTO[k].open() && S.stars >= autoStar(k);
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
  if (!AUTO[k].open()) return deny(btn);
  const before = incL(k);
  if (!spendStars(autoStar(k), btn)) return;
  const lv = ++S.auto[k].lv; S.auto[k].on = true;
  if (lv === 1) celebrate(`\uE006 ${AUTO[k].n} ${AUTO[k].done} до роботи!`, 'fanfare');
  else if (lv % AUTO_MS === 0) burst(k, before, `${AUTO[k].n} ${roman(lv)}: дохід ${MK_GEN[k]} ×10!`, 'fanfare');
  else { sfx.buy(); toast(`${AUTO[k].n} ${roman(lv)}: дохід ×${xN(lAuto(k))} · ${num(autoRateOf(k))} покупок/с`); }
  renderList(); save();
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
  // Research helps the other worlds, so its worth is a fixed guess: a doubled world counts as half of the lab's income.
  if (k === 'lab') RESEARCH.forEach(R => c.push({ cost: resCost(R, resLv(R.id)), go: () => { S.lab.res[R.id] = resLv(R.id) + 1; }, g: () => R.id === 'tap' ? 0.12 : 0.5 }));
  return c;
}
// What a world's autopilot buys next: among what it can afford, the best gain per price.
function autoPick(k, have) {
  const cs = (k === 'main' ? farmCands() : layerCands(k)).filter(x => x.cost <= have);
  if (cs.length < 2) return cs[0] || null;
  const T = incL(k);
  if (!has(T)) return cs.sort((a, b) => a.cost - b.cost)[0];
  let best = cs[0], bs = -Infinity;
  for (const x of cs) { const g = x.g(T), sc = g === Infinity ? Infinity : Math.log10(Math.max(g, 1e-12)) - x.cost; if (sc > bs) { bs = sc; best = x; } }
  return best;
}
// One purchase with the world's own money; false when nothing is affordable.
function autoBuyOne(k) {
  const W = k === 'main' ? S : LD[k].st(), x = autoPick(k, W.money);
  if (!x) return false;
  W.money = lsub(W.money, x.cost); x.go();
  return true;
}
const autoAccs = { main: 0, town: 0, fab: 0, port: 0, lab: 0 };
let autoDirty = false, autoDrawn = 0, autoLog = {}, autoReportAt = now() + 60000;
const AUTO_EMO = { main: '🏡', town: '🏘', fab: '🏭', port: '\uE009', lab: '🧪' };
// Once a minute: what the autopilots bought.
function autoReport() {
  const tn = now(); if (tn < autoReportAt) return;
  autoReportAt = tn + 60000;
  const parts = Object.keys(autoLog).filter(k => autoLog[k] > 0), sum = parts.reduce((a, k) => a + autoLog[k], 0);
  autoLog = {};
  if (!sum) return;
  S.autoBuys = (S.autoBuys || 0) + sum;
  if (document.hidden || !$('modal').hidden || offlineCalc) return;
  toast(`🤖 За хвилину автопілоти купили ${sum} ${plural(sum, 'річ', 'речі', 'речей')} ${parts.map(k => AUTO_EMO[k]).join('')}`);
}
function autoRun(dt) {
  for (const k of W5) {
    const r = autoRateOf(k);
    if (!r || !S.auto[k].on || (k !== 'main' && !LD[k].st())) { autoAccs[k] = 0; continue; }
    autoAccs[k] = Math.min(autoAccs[k] + dt * r, 5);
    let bought = 0;
    while (autoAccs[k] >= 1) {
      autoAccs[k]--;
      if (!autoBuyOne(k)) { autoAccs[k] = 0; break; }
      bought++; autoLog[k] = (autoLog[k] || 0) + 1;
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
