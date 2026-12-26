'use strict';
// ================= GOAL LINE =================
// The next step on the farm, with an ETA at the current income.
// Snapshot of the lifetime total at the start of each day: "today you grew ×N".
function dayGrowth() {
  const d = dayNum();
  if (!S.day0 || S.day0.d !== d) S.day0 = { d, t: S.total, g: ZERO, prev: S.day0 && S.day0.d === d - 1 ? gotOf({ got: S.day0.g }) : ZERO };
}
const todayL = () => S.day0 ? gotOf({ got: S.day0.g }) : ZERO;
// Candidates carry art paths (a); renderGoal builds the image only when the goal changes.
// Memoized per slow refresh tick (slowN).
let ngMemo = null, ngAt = -1, slowN = 0;
function nearestGoal() {
  if (ngAt === slowN) return ngMemo;
  ngAt = slowN; return (ngMemo = nearestGoalNow());
}
function nearestGoalNow() {
  // First what opens something new: the next business or a manager. Levels and upgrades only when all of that is done.
  const c = [], lock = S.biz.findIndex(b => !b.lvl);
  S.biz.forEach((b, i) => { if (b.lvl && !b.mgr) c.push({ i, a: ART.m[i], t: `Найми: ${MANAGERS[i].name}`, s: 'бізнес працюватиме сам', cost: LG(MANAGERS[i].cost), tab: 'biz' }); });
  if (lock >= 0) c.push({ i: lock, a: ART.b[lock], t: `Відкрий: ${BIZ[lock].name}`, s: 'ще одне джерело грошей', cost: BIZ[lock].lc, tab: 'biz' });
  const first = c.sort((a, b) => a.cost - b.cost)[0], near = [];
  if (first && goalWait(first) <= 120) return first;
  // Nothing new within two minutes: show the step that pays back fastest instead of a long wait.
  {
    S.biz.forEach((b, i) => { const m = nextMs(b.lvl); if (m && b.lvl) near.push({ gain: b.mgr ? revenue(i) - Math.log10(cycleTime(i)) : ZERO, i, a: ART.b[i], t: `${BIZ[i].name}: ${m} рівень`, s: m > 2000 ? 'зароблятиме вдвічі більше' : 'працюватиме вдвічі швидше', cost: costFor(i, m - b.lvl), tab: 'biz' }); });
    const u = uiUpgItems('main').find(x => x.best);
    if (u) near.push({ gain: u.gain, e: '⬆️', a: u.src || undefined, t: `Покращення: ${u.name}`, s: u.text, cost: u.cost, tab: 'upg' });
  }
  const by = near.filter(x => (!first || x.cost < first.cost) && has(x.gain)).sort((a, b) => (a.cost - a.gain) - (b.cost - b.gain));
  return by.find(x => goalWait(x) <= 120) || first || by[0] || near.sort((a, b) => a.cost - b.cost)[0] || null;
}
// Seconds until the next goal at the current income (Infinity if never).
const etaL = (cost, have, rate) => has(rate) ? pw(lsub(cost, have) - rate) : Infinity;
// Seconds to wait for the nearest goal: 0 = already affordable, Infinity = never at this income.
function goalWait(g = nearestGoal()) { return !g || S.money >= g.cost ? 0 : etaL(g.cost, S.money, perSec()); }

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
  if (!d) return;
  d.ids.forEach((id, j) => { if (DAILY[id].k === k) d.prog[j] = Math.min(DAILY[id].n, d.prog[j] + n); });
  if (!d.extra && dailyDone() === 3) { d.extra = 1; news(`Виконано всі три завдання дня: +${grant({ treats: 1 })}`, null, 0, 1); }
}
function ensureDaily() {
  const day = dayNum();
  if (S.daily && S.daily.day === day) return;
  // Same three challenges for the whole day, picked from the date.
  let seed = day * 9301 + 49297; const pick = [], pool = DAILY.map((_, i) => i);
  while (pick.length < 3) { seed = (seed * 9301 + 49297) % 233280; pick.push(pool.splice(Math.floor(seed / 233280 * pool.length), 1)[0]); }
  // Gold sheep and runaways both need waiting: never two such tasks on one day.
  const g = pick.findIndex(i => DAILY[i].k === 'gold'), r = pick.findIndex(i => DAILY[i].k === 'herd'); if (g >= 0 && r >= 0) pick[r] = pool.find(i => DAILY[i].k !== 'gold' && DAILY[i].k !== 'herd');
  const had = !!S.daily;
  S.daily = { day, ids: pick, prog: [0, 0, 0], claimed: false };
  if (had && perk('pantry')) { const got = grant({ treats: perk('pantry') }); away(`🍪 Подарунок із Комори: ${got}`); }
}
// All achievements reached since the last check come in one message, so an old save does not flood the player.
function checkAch() {
  const got = ACH.filter(a => !S.ach.includes(a.id) && a.t());
  if (!got.length) return;
  for (const a of got) S.ach.push(a.id);
  addStars(got.length);
  sfx.milestone(); news(got.length === 1 ? `${got[0].e} Досягнення: ${got[0].n} (дохід +2%, +1 зірка)` : `🏆 Нові досягнення: ${got.length} (дохід +${got.length * 2}%, +${starsW(got.length)})`, null, 0, 1);
}
