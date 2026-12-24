'use strict';
// ================= ECONOMY =================
const tl = id => Math.min(S.toyLv[id] || 0, TOY_CAP[id] ?? Infinity), pl = id => Math.min(S.platLv[id] || 0, PLAT_CAP[id] ?? Infinity), perk = id => Math.min(S.perks[id] || 0, PERK_CAP[id] ?? Infinity);
const medalPer = () => 0.02 + 0.01 * pl('collar') + 0.005 * perk('spirit');
const lMedalBonus = () => ladd(0, Math.log10(medalPer()) + S.medals); // log of (1 + per × medals)
// Per-frame memo: inside frameBody these are read for every business, so each is computed once per frame.
// Outside a frame (clicks, offline catch-up) they are always computed fresh.
let frameN = 0, inFrame = false;
const memoF = fn => { let n = -1, v = 0; return () => { if (!inFrame) return fn(); if (n !== frameN) { n = frameN; v = fn(); } return v; }; };
const lPerm = memoF(() => pl('fleece') * L3 + pl('star') + perk('herd') * L15 + lRep() + lExport() + lSci() + resLv('farm') * L2 + lMk('main') + Math.log10(pieMult()));
const boostDur = () => (1 + 0.25 * perk('nose')) * (1 + pl('larder'));
const goldFreq = () => (1 + 0.15 * perk('gold')) * (1 + 0.3 * tl('frisbee'));
const frenzyMs = () => 10000 + 5000 * tl('rope');
const offlineCapH = () => Math.max(8 + 4 * perk('night'), tl('lamp') ? 8 + 4 * tl('lamp') : 0);
const rewardMult = () => 1 + 2 * tl('goose');
const achBonus = () => 1 + 0.02 * S.ach.length;
const streakBonus = () => 1 + 0.03 * Math.min(S.streak.count, 10);
const lGlobal = memoF(() => lMedalBonus() + Math.log10(achBonus() * streakBonus()) + lLeague());
function boostMult() {
  if (offlineCalc) return 1;
  let m = 1; const t = now();
  for (const b of S.boosts) if (b.until > t) m *= b.mult;
  return m;
}
const msCount = l => { let c = 0; for (const m of MILESTONES) if (l >= m) c++; else break; return c; };
const milestonesHit = i => msCount(S.biz[i].lvl);
const speed = i => Math.pow(2, milestonesHit(i)) * Math.pow(1.5, pl('whistle'));
const cycleTime = i => BIZ[i].time / speed(i);
// Upgrade multipliers in logs, cached until the list of bought upgrades changes.
let upgCache = { a: null, n: -1, v: [] };
function lUpg(i) {
  if (upgCache.a !== S.upg || upgCache.n !== S.upg.length) {
    const v = BIZ.map(() => 0);
    for (const u of S.upg) { const U = upgAt(u), l = Math.log10(U.mult); if (U.target === -1) v.forEach((_, j) => { v[j] += l; }); else v[U.target] += l; }
    upgCache = { a: S.upg, n: S.upg.length, v };
  }
  return upgCache.v[i];
}
const lProfit = i => lGlobal() + lUpg(i) + lPerm();
// All of these return logarithms.
const baseRev = i => BIZ[i].lr + LG(S.biz[i].lvl) + deep(S.biz[i].lvl) * L2 + lProfit(i);
const revenue = i => baseRev(i) + Math.log10(boostMult());
const perSec = () => lsum(S.biz.map((b, i) => b.lvl && b.mgr ? revenue(i) - Math.log10(cycleTime(i)) : ZERO));
const lTapMult = () => (S.tap + perk('bark') + resLv('tap')) * L2 + tl('squeak') * L3 + lTech();
// A tap is worth a share τ of a second's income: 4% cold, up to 50% with a full combo (Азарт) and in the frenzy.
const TAP_T0 = 0.04, TAP_T1 = 0.5, CRIT_P = 0.04, CRIT_X = 25;
const tapHeat = () => now() < frenzyUntil ? 1 : heat;
const tapBase = (hh = tapHeat()) => ladd(lTapMult() + lGlobal() + Math.log10(boostMult()), perSec() + Math.log10(TAP_T0 + (TAP_T1 - TAP_T0) * hh));
// Rewards scale with what the farm could make per second (all businesses, plus steady tapping), without boosts.
function potentialRate() {
  return lsum([lTapMult() + lGlobal() + L3].concat(S.biz.map((b, i) => b.lvl ? baseRev(i) - Math.log10(cycleTime(i)) : ZERO)));
}
const incomeFor = sec => Math.max(Math.log10(25), potentialRate() + Math.log10(sec));
const costFor = (i, n) => lvlCost(BIZ[i], S.biz[i].lvl, n);
const maxAfford = i => lvlAfford(BIZ[i], S.biz[i].lvl, S.money);
const nextMs = lvl => MILESTONES.find(m => m > lvl) || 2000 + 100 * (deep(lvl) + 1);
const toNext = lvl => lvl ? nextMs(lvl) - lvl : 1;
const buyCount = i => buyN === 'max' ? Math.max(1, maxAfford(i)) : buyN === 'next' ? toNext(S.biz[i].lvl) : buyN;
// Medals: √(lifetime / 1e10), whole medals while the numbers are small.
const floorL = a => a < 15 ? LG(Math.floor(pw(a) + 1e-9)) : a;
const potentialMedals = () => floorL((S.total - 10) / 2);
const claimable = () => { const c = floorL(lsub(potentialMedals(), S.medalsEarned)); return c >= 0 ? c : ZERO; };
const medalWord = a => plural(a < 3 ? Math.round(pw(a)) : 5, 'медаль', 'медалі', 'медалей');
// Progress of races, hunts, orders and today's growth is summed on its own: at 10^185 a trillion
// more would not even change the lifetime total (float precision), so "total now − total then" reads 0.
const gotOf = x => x.got !== undefined && x.got !== null ? x.got : ZERO;
function earn(v) {
  S.money = ladd(S.money, v); S.run = ladd(S.run, v); S.total = ladd(S.total, v);
  if (offlineCalc) return;
  if (race && race.state === 'run') race.got = ladd(gotOf(race), v);
  if (brk && brk.state === 'run' && brk.type === 'hunt') brk.got = ladd(gotOf(brk), v);
  S.orders.forEach(o => { if (o && o.type === 'earn') o.got = ladd(gotOf(o), v); });
  if (S.day0) S.day0.g = ladd(gotOf({ got: S.day0.g }), v);
}
function addBoost(mult, sec, label) {
  const t = now(), ms = sec * boostDur() * 1000;
  S.boosts = S.boosts.filter(b => b.until > t);
  const same = S.boosts.find(b => b.label === label && (label === COOKIE || b.mult === mult));
  if (!same) S.boosts.push({ mult, until: t + ms, label });
  else if (label === COOKIE && same.mult < COOKIE_CAP) { same.mult++; same.until = Math.max(same.until, t + ms); }
  else same.until += ms;
  renderEvents();
}
