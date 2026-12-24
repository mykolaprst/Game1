'use strict';
// ================= GOAL LINE & WALL =================
// The cheapest useful next step on the farm, with an ETA at the current income.
// Snapshot of the lifetime total at the start of each day: "today you grew ×N".
function dayGrowth() {
  const d = dayNum();
  if (!S.day0 || S.day0.d !== d) S.day0 = { d, t: S.total, g: ZERO, prev: S.day0 && S.day0.d === d - 1 ? gotOf({ got: S.day0.g }) : ZERO };
}
const todayL = () => S.day0 ? gotOf({ got: S.day0.g }) : ZERO;
// Candidates carry art paths (a); renderGoal builds the image only when the goal changes.
// Memoized per slow refresh tick (slowN), so the goal line, the wall check and events share one pass.
let ngMemo = null, ngAt = -1, slowN = 0;
function nearestGoal() {
  if (ngAt === slowN) return ngMemo;
  ngAt = slowN; return (ngMemo = nearestGoalNow());
}
function nearestGoalNow() {
  const c = [];
  S.biz.forEach((b, i) => {
    if (b.lvl) {
      const m = nextMs(b.lvl);
      if (m) c.push({ a: ART.b[i], t: `${BIZ[i].name} → ${m} рівень`, s: m > 2000 ? 'прибуток ×2' : 'швидкість ×2', cost: costFor(i, m - b.lvl), tab: 'biz' });
      if (!b.mgr) c.push({ a: ART.m[i], t: `Найняти ${MANAGERS[i].name}`, s: BIZ[i].name + ' працюватиме сам', cost: LG(MANAGERS[i].cost), tab: 'mgr' });
    }
  });
  const lock = S.biz.findIndex(b => !b.lvl);
  if (lock >= 0) c.push({ a: ART.b[lock], t: `Відкрити «${BIZ[lock].name}»`, s: 'новий бізнес', cost: BIZ[lock].lc, tab: 'biz' });
  const u = openUpg(1)[0];
  c.push({ e: '⬆️', t: upgName(upgAt(u)), s: 'покращення', cost: upgAt(u).lc, tab: 'upg' });
  if (!c.length) return null;
  return c.sort((a, b) => a.cost - b.cost)[0];
}
const farmRate = () => perSec();
// Seconds until the next goal at the current income (Infinity if never).
const etaL = (cost, have, rate) => has(rate) ? pw(lsub(cost, have) - rate) : Infinity;
function brkWall(g = nearestGoal()) {
  if (!g || S.money >= g.cost) return 0;
  return etaL(g.cost, S.money, farmRate());
}
let goalKey = '';
function renderGoal() {
  const el = $('goalLine');
  const g = world === 'main' && S.stats.taps > 30 ? nearestGoal() : null;
  el.hidden = !g; if (!g) return;
  const key = g.t;
  if (key !== goalKey) {
    goalKey = key; el.innerHTML = '';
    el.append(h('div', { class: 'ge' }, g.a ? img(g.a, 'icon') : g.e), h('div', null, h('b', null, g.t), h('small', null, g.s)), h('div', { class: 'eta' }), h('div', { class: 'gb' }, h('i')));
    el.onclick = () => { if (tab !== g.tab) setTab(g.tab); };
  }
  const ready = S.money >= g.cost, w = brkWall(g);
  el.classList.toggle('ready', ready); el.classList.toggle('wall', !ready && w > 300);
  setW(el.querySelector('.gb i'), Math.min(100, pw(S.money - g.cost) * 100) + '%');
  setText(el.querySelector('.eta'), ready ? 'Можна!' : isFinite(w) && w < 365 * 86400 ? '≈ ' + durLong(w) : money(g.cost));
}

function tick(dt) {
  let got = ZERO;
  S.biz.forEach((b, i) => {
    if (!b.lvl || !(b.running || b.mgr)) return;
    b.prog += dt / cycleTime(i);
    if (b.prog >= 1) {
      const cycles = b.mgr ? Math.floor(b.prog) : 1;
      const v = revenue(i) + Math.log10(cycles);
      earn(v); got = ladd(got, v);
      if (b.mgr) b.prog -= cycles; else { b.prog = 0; b.running = false; }
    }
  });
  return got;
}

// ================= PROGRESS TRACKING =================
function track(k, n = 1) {
  S.stats[k] = (S.stats[k] || 0) + n;
  const d = S.daily;
  if (d && !d.claimed) d.ids.forEach((id, j) => { if (DAILY[id].k === k) d.prog[j] = Math.min(DAILY[id].n, d.prog[j] + n); });
  if (PTS[k]) addPts(PTS[k] * n);
}
function ensureDaily() {
  const day = dayNum();
  if (S.daily && S.daily.day === day) return;
  // Same three challenges for the whole day, picked from the date.
  let seed = day * 9301 + 49297; const pick = [];
  const pool = DAILY.map((_, i) => i);
  while (pick.length < 3) { seed = (seed * 9301 + 49297) % 233280; pick.push(pool.splice(Math.floor(seed / 233280 * pool.length), 1)[0]); }
  const had = !!S.daily;
  S.daily = { day, ids: pick, prog: [0, 0, 0], claimed: false };
  if (had && perk('pantry')) setTimeout(() => toast(`🍪 Комора: ${grant({ x2: perk('pantry') })}`), 1500);
}
function ensureWeek() {
  const wk = weekNum();
  if (S.week.k === wk) return;
  S.week.best = Math.max(S.week.best, S.week.pts);
  S.week.k = wk; S.week.pts = 0; S.week.tier = 0;
}
function addPts(p) {
  ensureWeek();
  S.week.pts += p;
  const tier = WEEK_TIERS.filter(t => S.week.pts >= t.p).length;
  if (tier > S.week.tier) {
    S.week.tier = tier;
    const T = WEEK_TIERS[tier - 1];
    const loot = grant({ balls: 2 * tier, plat: tier === WEEK_TIERS.length ? 1 : 0 });
    celebrate(`${T.e} Виставка тижня: ${T.n}! Прибуток ×2 на 5 хв і ${loot}`, 'fanfare');
    addBoost(2, 300, 'Виставка');
  }
}
function checkAch() {
  for (const a of ACH) {
    if (S.ach.includes(a.id) || !a.t()) continue;
    S.ach.push(a.id); grant({ balls: 1 });
    celebrate(`${a.e} Досягнення: ${a.n} (+2% і 🎾)`, 'fanfare');
    return; // one per check so toasts don't overlap
  }
}
