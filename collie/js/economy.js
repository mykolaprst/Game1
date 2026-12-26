'use strict';
// ================= ECONOMY =================
const sl = id => S.shop[id] || 0, perk = id => S.perks[id] || 0; // levels of a Скарбничка item and of a medal skill
const medalPer = () => 0.02 + 0.01 * sl('collar') + 0.005 * perk('spirit');
const packForm = () => Math.min(1, FORM.lo + (1 - FORM.lo) * (S.runT || 0) / formSec());
const formSec = () => FORM.min * 60 * Math.max(0.05, Math.min(1, S.medals / FORM.at));
const medalEff = () => has(S.medals) ? S.medals * packForm() : ZERO;
const lMedalBonus = (m = medalEff()) => ladd(0, Math.log10(medalPer()) + m); // log of (1 + per × medals)
// Per-frame memo: inside frameBody these are read for every business, so each is computed once per frame.
// Outside a frame (clicks, offline catch-up) they are always computed fresh.
let frameN = 0, inFrame = false;
const memoF = fn => { let n = -1, v = 0; return () => { if (!inFrame) return fn(); if (n !== frameN) { n = frameN; v = fn(); } return v; }; };
const styleOf = () => STYLE.find(x => x.id === S.style);
const lStyle = (X = styleOf()) => X && has(S.medals) ? X.sh() * S.medals / (1 + S.medals / 300) : 0;
const lPerm = memoF(() => lStyle() + sl('fleece') * L3 + sl('star') + perk('herd') * L15 + lRep() + lExport() + lSci() + resLv('farm') * L2 + lMk('main'));
const boostDur = () => (1 + 0.25 * perk('nose')) * (1 + sl('larder'));
const goldFreq = () => (1 + 0.15 * perk('gold')) * (1 + 0.3 * sl('frisbee')) * (evIs('gold') ? 2 : 1);
const frenzyMs = () => 10000 + 5000 * sl('rope');
const offlineCapH = () => Math.max(8 + 4 * perk('night'), sl('lamp') ? 8 + 4 * sl('lamp') : 0);
const rewardMult = () => 1 + 2 * sl('goose');
const achBonus = () => 1 + 0.02 * S.ach.length;
const streakBonus = () => 1 + 0.03 * Math.min(S.streak.count, 10);
const lGlobal = memoF(() => lMedalBonus() + Math.log10(achBonus() * streakBonus()) + lLeague());
function boostMult() {
  if (offlineCalc) return 1;
  let m = 1; const t = now();
  for (const b of S.boosts) if (b.until > t) m *= b.mult;
  return m;
}
const milestonesHit = i => msCount(S.biz[i].lvl);
const speed = i => Math.pow(2, milestonesHit(i)) * Math.pow(1.5, sl('whistle'));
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
const lTapMult = () => (S.tap + perk('bark') + resLv('tap')) * L2 + sl('squeak') * L3 + lTech();
// A tap is worth a share τ of a second's income: 4% cold, up to 10% with a full combo (Азарт) and in the frenzy.
const TAP = { t0: 0.04, t1: 0.1 }, CRIT_P = 0.04, CRIT_X = 25;
const tapHeat = () => now() < frenzyUntil ? 1 : heat;
const tapBase = (hh = tapHeat()) => ladd(lTapMult() + lGlobal() + Math.log10(boostMult()), perSec() + Math.log10(TAP.t0 + (TAP.t1 - TAP.t0) * hh));
// Rewards scale with what the farm could make per second (all businesses, plus steady tapping), without boosts.
function potentialRate() {
  return lsum([lTapMult() + lGlobal() + L3].concat(S.biz.map((b, i) => b.lvl ? baseRev(i) - Math.log10(cycleTime(i)) : ZERO)));
}
const incomeFor = sec => Math.max(Math.log10(25), potentialRate() + Math.log10(sec));
const costFor = (i, n) => lvlCost(BIZ[i], S.biz[i].lvl, n);
const maxAfford = i => lvlAfford(BIZ[i], S.biz[i].lvl, S.money);
const nextMs = lvl => S.oldMs && lvl < 2000 ? 25 * (Math.floor(lvl / 25) + 1) : MILESTONES.find(m => m > lvl) || 2000 + 100 * (deep(lvl) + 1);
const toNext = lvl => lvl ? nextMs(lvl) - lvl : 1;
const buyCount = i => buyN === 'max' ? Math.max(1, maxAfford(i)) : buyN === 'next' ? toNext(S.biz[i].lvl) : buyN;
// Medals: √(lifetime / 1e10), whole medals while the numbers are small.
const floorL = a => a < 15 ? LG(Math.floor(pw(a) + 1e-9)) : a;
const potentialMedals = () => floorL((S.total - S.medAt) * MED.k);
const claimable = () => { const c = floorL(lsub(potentialMedals(), S.medalsEarned)); return c >= 0 ? c : ZERO; };
const medalWord = a => plural(a < 3 ? Math.round(pw(a)) : 5, 'медаль', 'медалі', 'медалей');
// Progress of orders and today's growth is summed on its own: at 10^185 a trillion
// more would not even change the lifetime total (float precision), so "total now − total then" reads 0.
const gotOf = x => x.got !== undefined && x.got !== null ? x.got : ZERO;
function earn(v) {
  S.money = ladd(S.money, v); S.run = ladd(S.run, v); S.total = ladd(S.total, v);
  if (offlineCalc) return;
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
