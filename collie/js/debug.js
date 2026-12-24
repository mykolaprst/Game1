'use strict';
// ================= BALANCE TOOLS =================
// Used by the tests and for balance work; opened with index.html#debug as window.__collie.
// Balance metrics. Each world's log T_i = c_i + Σ_j K_ij·T_j: K holds every "share of a log" term
// (diagonal: manager, legacy, roads, Council; off-diagonal: links between worlds). The coupled system has a finite
// steady state only if ρ(K) < 1. A reset maps the farm T → 0,65·T (medals + league), so the reset map is
// A = (I − K)⁻¹·M with M = diag(0,65, 0, …); its spectral radius aEff must stay below ~0,85.
function balanceK() {
  lWorld(); // refreshes wiCacheSh
  const d = k => AUTO_SC * Math.min(autoLv(k), AUTO_SCAP) + S.legacySh + ROUTE_SC * Math.min(routeLv(k), ROUTE_SCAP) + wiCacheSh * WI_SH;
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
// The farm's income split into its sources, as logs (orders of magnitude).
function farmBreakdown() {
  let bi = 0, bv = -Infinity; S.biz.forEach((b, i) => { const v = farmBizL(i); if (v > bv) { bv = v; bi = i; } });
  const b = S.biz[bi];
  const parts = {
    'бізнес: база + рівні': BIZ[bi].lr + LG(b.lvl) + deep(b.lvl) * L2, 'бізнес: швидкість (віхи рівнів)': -Math.log10(cycleTime(bi)),
    'покращення ферми': lUpg(bi), 'медалі': lMedalBonus(), 'досягнення + серія': Math.log10(achBonus() * streakBonus()), 'ліга': lLeague(),
    'скарбничка, навички, дослідження': sl('fleece') * L3 + sl('star') + perk('herd') * L15 + resLv('farm') * L2,
    'зв’язок Містечко→Ферма': lRep(), 'зв’язок Порт→Ферма': lExport(), 'зв’язок Лаб→Ферма': lSci(),
    'управителька': lAuto('main'), 'спадок': lLegacy('main'), 'дороги': lRoad('main'), 'новини й ажіотаж': mkEvL('main'),
    'рада: місце': lWorld() - S.wi.crowns * L2 + lRadaSh('main'), 'рада: корони': S.wi.crowns * L2, 'тимчасові бусти': Math.log10(boostMult())
  };
  return { biz: BIZ[bi].name, total: perSec(), parts, ...balanceA() };
}
if (location.hash === '#debug') window.__collie = {
  get S() { return S; }, get world() { return world; }, get ltab() { return ltab; }, get lastTap() { return lastTap; }, get rankSeen() { return rankSeen; }, get cloud() { return cloud; },
  // economy
  LD, LAYERS, SHOP, PERKS, BIZ, STORY, AUTO, sl, perkCostL, itemCost, incL, perSec, tapBase, tapLc, upgAt, openUpg, lOpenUpg, resLv, resCost, lMk, lAuto, lLegacy, lRoad, routeLv, routeCost, lWorld, lRadaSh, autoT,
  balanceK, balanceA, specRad, paybackBest, fitGrowth, farmBreakdown, impKappa, gamma3, impStall, impMin, impTick, fireImp,
  // stars, treats, shop
  grant, addStars, spendStars, useTreat, buyItem, openPantry, starParts, starRate, starTick, buyTower, towerCost, claimDaily, claimOrder,
  // autopilots, news, Council
  autoStar, buyAuto, autoRun, autoRateOf, autoPick, autoReport, nightShift, buyApUp, AP_UP, mkNews, mkMags, buyRoute, hype, burst,
  wiTick, wiRank, wiBoard, wiSeason, wiPassive, wiOffline, wiAdvance, wiTake, wiDayReward, wiRankChange, wiGain, WI_OPS, wiOp, wiSh, takeDeal, fixNews, rivalMoves, rankDrama, weekDay,
  // flow
  freshLayer, LAB_BIZ, ensureEv, ensureLayers, lTick, catchUp, normalize, isNewer, considerRemote, cloudSave, retire, checkAch, spawnGold, spawnLayerGold, spawnEscape, startFrenzy, nearestGoal, goalWait, showMigration,
  switchWorld, setTab, setLTab, setETab, renderList, openMap, openAuto, toEmp, openChronicle, storyCheck
};
