'use strict';
// ================= BOOT =================
saveSettings();
ensureDaily(); ensureWeek();
if (evUnlocked()) ensureEv();
updatePhase(); renderTabs(); renderSeg(); renderList(); renderEvents();
$('tapHint').hidden = S.stats.taps > 30;
catchUp((now() - (S.saved || now())) / 1000);
if (S.migrated === 1) {
  S.migrated = 2; save();
  modal({ emoji: '🎉', title: 'Колі Тайкун 2.0', text: 'Нове: Азарт, ритм, золоті вівці, втікачі, замовлення, гонки, виклики дня й серії, досягнення, звук і вібрація. Баланс оновлено — вартість старих покращень повернуто грошима.', actions: [{ label: 'Гав, поїхали!', primary: true, on: showBasket }] });
} else if (!S.stats.taps && !has(S.run)) {
  modal({ emoji: '🐾', title: 'Колі Тайкун', text: 'Тапай по колі, щоб гнати овець і заробляти гривні. Тапай швидко — розпалиш <b>Азарт</b>. Лови <b>золотих овець</b>, виконуй замовлення, наймай собак-менеджерів і будуй пастушу імперію!', actions: [{ label: 'Гав, поїхали!', primary: true }] });
} else showBasket();
updateSceneBtns();
$('pantryBtn').addEventListener('pointerdown', e => e.stopPropagation());
$('pantryBtn').onclick = openPantry;
$('impBtn').addEventListener('pointerdown', e => e.stopPropagation());
$('impBtn').onclick = fireImp;
save();
schedule();
cloudInit();
// Debug: the farm's income split into its sources, as logs (orders of magnitude), for balance work.
// Balance metrics. Each world's log T_i = c_i + Σ_j K_ij·T_j: K holds every "share of a log" term
// (diagonal: manager, offshores, Council; off-diagonal: links between worlds). The coupled system has a finite
// steady state only if ρ(K) < 1. A reset maps the farm T → 0,65·T (medals + league), so the reset map is
// A = (I − K)⁻¹·M with M = diag(0,65, 0, …); its spectral radius aEff must stay below ~0,85.
const W5 = ['main', 'town', 'fab', 'port', 'lab'];
function balanceK() {
  const on = S.eco && S.eco.on; lWorld();
  const d = k => AUTO_SC * Math.min(autoLv(k), AUTO_SCAP) + (on && S.eco.off ? OFF_SH * Math.min(S.eco.off, OFF_SHN) : 0) + wiCacheSh * WI_SH;
  const K = W5.map(k => W5.map(j => j === k ? d(k) : 0)), ix = k => W5.indexOf(k), has = k => !!(LD[k] && LD[k].st());
  const link = (to, from, c) => { if (has(from)) K[ix(to)][ix(from)] += c; };
  link('main', 'town', 0.2); link('main', 'port', 0.15); link('main', 'lab', 0.25);
  link('town', 'fab', 0.2); link('town', 'port', 0.15); link('fab', 'port', 0.15);
  return K;
}
function specRad(A) {
  let v = A.map(() => 1), r = 0;
  for (let it = 0; it < 200; it++) {
    const w = A.map(row => row.reduce((a, x, j) => a + Math.abs(x) * v[j], 0)), n = Math.max(...w);
    if (!(n > 1e-12)) return 0;
    r = n / Math.max(...v); v = w.map(x => x / n);
  }
  return r;
}
function solve(A, b) { // Gaussian elimination, A small
  const n = A.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]]; if (Math.abs(M[c][c]) < 1e-12) return null;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
// Seconds to pay back the best purchase on the farm: cost / Δincome. A wall is > 30 min.
function paybackBest(k = 'main') {
  const T = k === 'main' ? perSec() : lPerSec(k); if (!has(T)) return null;
  let best = Infinity;
  for (const x of (k === 'main' ? farmCands() : layerCands(k))) { const g = x.g(T); if (!(g > 0) || g === Infinity) continue; best = Math.min(best, Math.pow(10, Math.min(300, x.cost - T)) / g); }
  return isFinite(best) ? best : null;
}
// Fit the in-run growth law g = g0·(1 − T/T*) to the telemetry (pairs a minute apart, resets skipped).
function fitGrowth(col = 1) {
  const L = S.tel, xs = [], ys = [];
  for (let i = 1; i < L.length; i++) { const dt = L[i][0] - L[i - 1][0], dT = L[i][col] - L[i - 1][col]; if (dt > 0 && dt <= 3 && dT > -0.5) { xs.push(L[i - 1][col]); ys.push(dT / dt); } }
  const n = xs.length; if (n < 10) return { n };
  const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  const b = sxx ? sxy / sxx : 0, a = my - b * mx;
  return { n, g0: a, Tstar: b < 0 ? -a / b : Infinity, r2: sxx && syy ? sxy * sxy / (sxx * syy) : 0, gMean: my };
}
function balanceA() {
  const K = balanceK(), s = K[0][0], a = 0.65 / (1 - s), rhoK = specRad(K);
  const IK = K.map((r, i) => r.map((x, j) => (i === j ? 1 : 0) - x)), col = solve(IK, [1, 0, 0, 0, 0]);
  const aEff = col ? 0.65 * col[0] : Infinity;
  return { s, a, rhoK, aEff, kappa: impKappa(), payback: paybackBest('main'), sigma: impSig };
}
function farmBreakdown() {
  let bi = 0, bv = -Infinity; S.biz.forEach((b, i) => { if (b.lvl && b.mgr) { const v = revenue(i) - Math.log10(cycleTime(i)); if (v > bv) { bv = v; bi = i; } } });
  const b = S.biz[bi], E = S.eco, on = E && E.on;
  const caste = on ? CASTES.reduce((a, C, k) => a + (k ? casteWL(k) : 0), 0) : 0;
  const r = wiRank ? (S.wi && S.wi.riv.length ? wiRank() : 6) : 6;
  const parts = {
    'бізнес: база + рівні': BIZ[bi].lr + LG(b.lvl) + deep(b.lvl) * L2,
    'бізнес: швидкість (віхи рівнів)': -Math.log10(cycleTime(bi)),
    'покращення ферми': lUpg(bi),
    'медалі': lMedalBonus(), 'досягнення + серія': Math.log10(achBonus() * streakBonus()), 'ліга': lLeague(),
    'платинові/перки/дослідження': pl('fleece') * L3 + pl('star') + perk('herd') * L15 + resLv('farm') * L2 + Math.log10(pieMult()),
    'зв’язок Містечко→Ферма': lRep(), 'зв’язок Порт→Ферма': lExport(), 'зв’язок Лаб→Ферма': lSci(),
    'управителька (автопілот)': lAuto('main'),
    'дороги': S.mk ? routeLv('main') * ROUTE_L : 0, 'ринок: ціна + події': S.mk ? mkPrice.main + mkEvL('main') : 0,
    'олігархат: офшори': on ? E.off * OFF_W + offShL('main', E.off) : 0, 'рада: частка лідера': lRadaSh('main'), 'олігархат: касти': caste,
    'автопілоти: частка (stake)': lStake(), 'рада: місце': lWorld() - (S.wi ? S.wi.crowns * L2 : 0) - lLaurel(),
    'рада: корони': S.wi ? S.wi.crowns * L2 : 0, 'рада: лаври': lLaurel(), 'тимчасові бусти': Math.log10(boostMult())
  };
  return { biz: BIZ[bi].name, total: perSec(), parts, ...balanceA() };
}
if (location.hash === '#debug') window.__collie = { get S() { return S; }, mastery, perkCostL, itemCost, farmBreakdown, fireImp, impTick, impStall, impMin, balanceK, specRad, paybackBest, fitGrowth, impKappa, gamma3, balanceA, tapBase, offShL, lRadaSh, incL, lAuto, autoCost, lMk, starParts, starRate, starTick, buyTower, towerCost, cupTable, cupDays, cupFinal, cupScore, wiRankChange, wiPassiveParts, wiPassive, wiOffline, wiOpGain, wiAdvance, claimDaily, dealerRun, catchUpW: s => catchUp(s), get lastTap() { return lastTap; }, freshLayer, LAB_BIZ, switchWorld, autoRun, autoRateOf, wiTick, wiRank, wiSeason, rivalMoves, lWorld, wiGain, openAuto, nightShift, lStake, startOlig, ecoTick, upgraderBuy, lEco, ecoWL, capRateL, capPlan, agPlan, capCands, hire, buyOff, buySmug, autoPick, get agLast() { return agLast; }, mkNews, mkTick, burst, spawnGold, spawnLayerGold, mysteryCrate, autoReport, spawnEscape, offerRace, startRace, startFrenzy, renderList, setTab, cloudSave, get cloud() { return cloud; }, grant, switchWorld, offerBreak, startBreak, useTreat, catchUp, openPantry, get world() { return world; }, get brk() { return brk; }, nearestGoal, brkWall, ensureEv, ensureLayers, autoRun, LD, lTick, openMap, setLTab, LAYERS, resLv, upgAt, openUpg, lOpenUpg, tapLc, get ltab() { return ltab; }, openChronicle, storyCheck, toEmp, setETab, STORY, get rankSeen() { return rankSeen; }, rankDrama };

// Installable app when served from its own site (not inside the Claude viewer).
if ('serviceWorker' in navigator && !window.claude && /^https:$|^http:$/.test(location.protocol) && !/claude/.test(location.hostname) && document.querySelector('link[rel=manifest]')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
