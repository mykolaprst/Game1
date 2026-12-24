'use strict';
// ================= OLIGARCHY: one currency, a caste ladder and offshore milestones =================
// 💼 Capital comes from border-collie castes. It buys more collies (each adds a % to ALL worlds and
// more capital per second) and offshores: the big milestones, ×2 to all worlds each, that also open the
// next caste. Contraband is the one optional lever: pay a few minutes of capital, all worlds ×20 for 2 min.
// (v4.8: taxes, the shadow, black cash, pups and the kennel were folded into this; see normalize.)
const CASTES = [
  { n: 'Цуценята', e: '🐶', inc: 0, base: 0, b: 0, off: 0 }, // legacy slot, no longer used
  { n: 'Робітники', one: 'робітника', e: '👷', inc: 1, base: 10, b: 0.01, off: 0 },
  { n: 'Майстри', one: 'майстра', e: '🛠️', inc: 8, base: 300, b: 0.02, off: 1 },
  { n: 'Клерки', one: 'клерка', e: '📋', inc: 50, base: 6000, b: 0.03, off: 2 },
  { n: 'Аристократи', one: 'аристократа', e: '🎩', inc: 300, base: 1.5e5, b: 0.05, off: 3 },
  { n: 'Олігархи', one: 'олігарха', e: '👑', inc: 2000, base: 4e6, b: 0.1, off: 4 }
];
const CASTE_G = Math.log10(1.15), OFF_B = 3, OFF_G = Math.log10(6), OFF_CAP = Math.log10(2), OFF_W = Math.log10(3), SMUG_OFF = 2, CASTE_MS = 25;
// Each offshore (up to 12) also adds 0,25% of every world's own log, so it never fades on a huge farm.
const OFF_SH = 0.0025, OFF_SHN = 12;
const offShL = (k, n) => OFF_SH * Math.min(n, OFF_SHN) * autoT(k);
const SMUG = { x: 10, sec: 90, cd: 300 }; // ×10 for 90 s, free, once per 5 min: a small spike every few minutes
const OFFSHORES = ['Кіпр', 'Беліз', 'Панама', 'Кайманові острови', 'Швейцарія', 'Монако', 'Ліхтенштейн', 'Сейшели', 'Мальта', 'Багами'];
const offName = l => l < OFFSHORES.length ? OFFSHORES[l] : `Офшор №${l + 1}`;
const ecoOn = () => !!(S.eco && S.eco.on);
const agLv = id => Math.min((S.eco && S.eco.ag[id].lv) || 0, AGENTS[id].max);
function lDisc() { return S.eco && S.eco.on ? Math.log10(1 - Math.min(0.3, 0.03 * agLv('deal'))) : 0; }
const casteN = k => Math.floor(S.eco.c[k]);
const casteOpen = k => k > 0 && (S.eco.off >= CASTES[k].off || casteN(k) >= 1);
const casteL = k => Math.log10(CASTES[k].base) + casteN(k) * CASTE_G;
const offL = () => OFF_B + S.eco.off * OFF_G;
// Every CASTE_MS members double that caste's capital income (25, 50, 75 …).
const casteMul = n => Math.pow(2, Math.floor(n / CASTE_MS));
const casteInc = (k, n) => CASTES[k].inc * n * casteMul(n);
const capSum = (plusK) => 1 + CASTES.reduce((a, C, k) => a + casteInc(k, casteN(k) + (k === plusK ? 1 : 0)), 0);
// Capital per second, as a log.
const capRateL = () => Math.log10(capSum()) + S.eco.off * OFF_CAP;
const capNetL = capRateL; // world-council operations price themselves in minutes of capital
const casteWL = k => Math.log10(1 + CASTES[k].b * casteN(k));
// The whole oligarchy as one multiplier on every world (log).
const ecoWL = () => S.eco.off * OFF_W + CASTES.reduce((a, C, k) => a + (k ? casteWL(k) : 0), 0);
// What the next offshore opens, for the goal track.
function offUnlock(n) { // n = offshores you will own after buying
  const k = CASTES.findIndex((C, j) => j && C.off === n);
  return [k > 0 ? `відкриває ${CASTES[k].e} ${CASTES[k].n.toLowerCase()}` : '', n === SMUG_OFF ? 'відкриває 📦 контрабанду' : ''].filter(Boolean).join(' і ');
}
const AGENTS = {
  up: { n: 'Агент Апгрейд', d: 'купує найвигідніше (касти, офшори, дослідження), на офшор копить; лишає тобі резерв 10 хв капіталу і Зірок не витрачає', art: () => ART.agentUp, cur: 'cap', cost: l => Math.log10(300) + l * Math.log10(5), max: 10 },
  deal: { n: 'Дипломат Шарм', d: 'знижки, контракти й захист від бід', art: () => ART.agentDeal, cur: 'inf', cost: l => 8 * Math.pow(2, l), max: 10 }
};
// World multiplier from the oligarchy (cached: it is read for every business on every frame).
let ecoT = -1e9, ecoCL = 0;
function lEco(k) {
  if (!S.eco || !S.eco.on) return 0;
  const t = performance.now();
  if (t - ecoT > 200) { ecoT = t; ecoCL = ecoWL(); }
  return ecoCL + (k && S.eco.off ? offShL(k, S.eco.off) : 0);
}
const ecoDirty = () => { ecoT = -1e9; frameN++; };
function ecoTick(dt, off) {
  if (!ecoOn() || !(dt > 0)) return;
  const E = S.eco;
  E.cap = ladd(E.cap, capRateL() + Math.log10(dt));
  if (off) return;
  const A = E.ag.up;
  if (A.lv && A.on) { A.t = (A.t || 0) + dt; const every = 10 / (Math.min(A.lv, AGENTS.up.max) * apTurbo()); let n = 0; while (A.t >= every && n < 5) { A.t -= every; n++; if (!upgraderBuy()) { A.t = 0; break; } } }
}
// ---- Value-based buying ----
// A candidate is { n: label, cost: log price, g: log gain summed over open worlds (+ capital), dr: log gain of
// the pool's own income, go }. The planner picks the target with the best gain per price. If it is
// affordable it buys it; if it can be afforded within the horizon it saves for it and only buys things
// that bring the target closer (a caste that raises capital income enough); otherwise it buys the best
// affordable thing.
const AG_HORIZON = 600;
function agPlan(cands, have, rate) {
  if (!cands.length) return null;
  let T = cands[0];
  for (const x of cands) if (Math.log10(x.g) - x.cost > Math.log10(T.g) - T.cost) T = x;
  if (T.cost <= have) return { buy: T, target: T, eta: 0 };
  const af = cands.filter(x => x.cost <= have).sort((a, b) => (Math.log10(b.g) - b.cost) - (Math.log10(a.g) - a.cost));
  if (rate == null || !has(rate)) return { buy: af[0] || null, target: T, eta: Infinity };
  const left = pw(lsub(T.cost, have) - rate), eta = left;
  if (eta > AG_HORIZON) return { buy: af[0] || null, target: T, eta };
  // Saving: buy only what makes the target arrive sooner.
  let best = null, bestEta = eta * 0.98;
  for (const x of af) {
    if (!(x.dr > 0)) continue;
    const e = pw(lsub(ladd(T.cost, x.cost), have) - (rate + x.dr));
    if (e < bestEta) { bestEta = e; best = x; }
  }
  return { buy: best, target: T, eta };
}
const ecoWorlds = () => MK_KEYS.filter(mkOpen).length;
function capCands() {
  const E = S.eco, nw = ecoWorlds(), sum = capSum(), out = [];
  for (let k = 1; k < 6; k++) {
    if (!casteOpen(k)) continue;
    const C = CASTES[k], n = casteN(k), dr = Math.log10(capSum(k) / sum);
    out.push({ n: `${C.e} ${C.one}`, k, cost: casteL(k), dr, g: nw * Math.log10((1 + C.b * (n + 1)) / (1 + C.b * n)) + dr,
      go: () => { E.cap = lsub(E.cap, casteL(k)); E.c[k]++; } });
  }
  out.push({ n: `🏝 ${offName(E.off)}`, off: 1, cost: offL(), dr: OFF_CAP, g: nw * OFF_W + OFF_CAP + (E.off < OFF_SHN ? ['main', ...MK_KEYS.filter(mkOpen)].reduce((a, k) => a + OFF_SH * autoT(k), 0) : 0), go: () => { E.cap = lsub(E.cap, offL()); E.off++; } });
  return out;
}
// The agent leaves a reserve of CAP_RES seconds of capital income, so the player's own capital purchases
// (Council media, spying, contracts) never find the pool empty. It only spends what is above the reserve.
const CAP_RES = 600;
const capReserve = () => capRateL() + Math.log10(CAP_RES);
const capFree = () => { const r = capReserve(); return S.eco.cap > r ? lsub(S.eco.cap, r) : ZERO; };
const capPlan = () => agPlan(capCands(), capFree(), capRateL());
function resCands() {
  if (!S.lab) return [];
  return RESEARCH.map(Rr => { const cc = resCost(Rr, resLv(Rr.id)); return { n: `${Rr.e} ${Rr.n}`, cost: cc, g: Rr.id === 'tap' ? L2 / 4 : L2, go: () => { S.lab.money = lsub(S.lab.money, cc); S.lab.res[Rr.id] = resLv(Rr.id) + 1; } }; });
}
// One purchase per agent tick: capital first, then research. Roads cost ⭐ and stay the player's choice.
let agLast = null;
function upgraderBuy() {
  const plans = [capPlan(), agPlan(resCands(), S.lab ? S.lab.money : ZERO, S.lab ? lPerSec('lab') : null)];
  const p = plans.find(x => x && x.buy);
  if (!p) return false;
  p.buy.go(); agLast = p.buy.n; ecoDirty(); autoLog.up = (autoLog.up || 0) + 1;
  if (p.buy.off) burst('main', incL('main') - OFF_W, `🛠️ Агент купив офшор: ${offName(S.eco.off - 1)}! Усі світи ×3`);
  mapLive();
  return true;
}
// The diplomat signs contracts and fixes troubles on its own.
let dealerAt = 0;
function dealerRun() {
  const A = S.eco && S.eco.ag.deal; if (!A || !A.lv || !A.on || !ecoOn()) return;
  const tn = now(); if (tn < dealerAt) return; dealerAt = tn + Math.max(2000, 12000 - 1000 * Math.min(A.lv, AGENTS.deal.max));
  const n = S.mk.news.find(x => (x.deal || x.fix) && !x.done && x.until > tn); if (!n) return;
  // Pays in capital (45 s of capital per ⭐ of the price), never in ⭐.
  const c = capRateL() + Math.log10(45 * (n.deal ? n.deal.c : FIX_C)); if (S.eco.cap < c) return;
  S.eco.cap = lsub(S.eco.cap, c); n.done = 1; wiNews(n);
  if (n.deal) S.mk.ev.push({ k: n.k, l: Math.log10(n.deal.m), until: tn + n.deal.sec * 1000 }); else S.mk.ev = S.mk.ev.filter(e => e.id !== n.fix);
  toast(`🤝 Дипломат Шарм ${n.deal ? 'підписав контракт' : 'залагодив біду'}: ${MK_W[n.k].e} ${MK_W[n.k].n}`); mapLive();
}
const capMoney = a => '💼 ' + numL(a), blkMoney = capMoney;
function ecoSpend(cost, btn, cur) {
  const E = S.eco;
  if (cur === 'inf') return mkSpend(cost, btn);
  if (E.cap < cost) { deny(btn); toast(`Треба ${capMoney(cost)}`); return false; }
  E.cap = lsub(E.cap, cost); return true;
}
// Every purchase shows what it did to the farm's income.
function ecoDone(title, beforeFarm) { ecoDirty(); burst('main', beforeFarm, title); save(); openMap(true); }
function hireCaste(k, btn, max) {
  const E = S.eco, C = CASTES[k]; let n = 0; const before = incL('main'), m0 = casteMul(casteN(k));
  if (!casteOpen(k)) { deny(btn); return toast(`🔒 ${C.n} відкриваються з ${C.off}-м офшором`); }
  while (E.cap >= casteL(k) && n < (max ? 1000 : 1)) { E.cap = lsub(E.cap, casteL(k)); E.c[k]++; n++; }
  if (!n) { deny(btn); toast(`Треба ${capMoney(casteL(k))}`); return; }
  const mu = casteMul(casteN(k)) / m0;
  ecoDone(`${C.e} +${n} ${n === 1 ? C.one : C.n.toLowerCase()}: усі світи +${num(Math.round(C.b * 100 * n))}%${mu > 1 ? ` · капітал касти ×${num(mu)}!` : ''}`, before);
}
function buyOff(btn) {
  const E = S.eco, before = incL('main');
  if (!ecoSpend(offL(), btn)) return;
  E.off++; const u = offUnlock(E.off);
  ecoDone(`🏝 ${offName(E.off - 1)}! Усі світи ×3 · капітал ×2${u ? ' · ' + u : ''}`, before);
}
const smugOpen = () => S.eco.off >= SMUG_OFF;
const smugWait = () => Math.max(0, (S.eco.smugAt || 0) - now());
function buySmug(btn) {
  const E = S.eco;
  if (!smugOpen()) { deny(btn); return toast(`🔒 Контрабанда відкривається з ${SMUG_OFF}-м офшором`); }
  if (smugWait() > 0) { deny(btn); return toast(`📦 Наступна партія через ${mmss(smugWait())}`); }
  const t = now(), before = incL('main');
  MK_KEYS.filter(mkOpen).forEach(k => S.mk.ev.push({ k, l: Math.log10(SMUG.x), until: t + SMUG.sec * 1000 }));
  E.smugAt = t + SMUG.cd * 1000; E.smug = (E.smug || 0) + 1;
  ecoDone(`📦 Контрабанда: усі світи ×${SMUG.x} на ${SMUG.sec} с! Наступна через ${SMUG.cd / 60} хв`, before);
}
function buyAgent(id, btn) {
  const A = AGENTS[id], E = S.eco, l = E.ag[id].lv;
  const c = A.cost(l); if (!ecoSpend(c, btn, A.cur)) return;
  E.ag[id].lv = l + 1; ecoDirty();
  celebrate(`${id === 'up' ? '🛠️' : '🤝'} ${A.n} ${roman(l + 1)}${l + 1 > A.max ? ' · 🎖 Майстерність: усі світи ×1,25' : id === 'deal' ? ` · знижка ${Math.min(30, 3 * (l + 1))}%` : ` · ${(6 * (l + 1))} покупок/хв`}`, 'fanfare');
  save(); openMap(true);
}
function startOlig() {
  const E = S.eco; E.on = 1; E.cap = ladd(E.cap, Math.log10(100)); ecoDirty();
  sfx.era(); confetti(innerWidth / 2, innerHeight / 3, 120);
  modal({ emoji: '🏦', title: 'Нова ера: Олігархат', text: 'Тут одна валюта: <b>💼 Капітал</b>.<br><br>👷 Наймай бордер-колі в касти: кожен приносить 💼 щосекунди й додає відсоток до <b>усіх світів</b>.<br>🏝 Збирай на <b>офшори</b>: кожен множить усі світи ×3 і капітал ×2 та відкриває нову касту.<br>🎯 Кожні 25 у касті подвоюють її капітал.<br>🛠️ Агент Апгрейд сам рахує, що вигідніше, і копить на офшор.<br><br>На старт: 💼 100. Перша ціль — офшор на Кіпрі.',
    actions: [{ label: 'Погнали!', primary: true, on: () => openMap(true) }] });
}
// ---- Empire map: the five stages in one circle ----
const MAP_ORDER = [
  { k: 'main', pic: () => ART.b[0], n: 'Ферма', what: 'вівці, вовна, сир — серце імперії' },
  { k: 'town', pic: () => ART.town[0], n: 'Містечко', what: 'крамниці й гості, живиться вовною' },
  { k: 'fab', pic: () => ART.fab[0], n: 'Фабрика', what: 'перетворює замовлення на товари' },
  { k: 'port', pic: () => ART.port[2], n: 'Порт', what: 'везе товари за кордон, множить усе' },
  { k: 'lab', pic: () => ART.lab[0], n: 'Лабораторія', what: 'нескінченні дослідження для всіх' }
];
const MAP_FWD = [ // the arrow under each stage, to the next one around the circle
  ['Вовна', () => Math.log10(woolMult()), () => !!S.town], ['Замовлення', () => Math.log10(ordersMult()), () => !!S.fab], ['Вантажі', () => Math.log10(cargoMult()), () => !!S.port],
  ['Гранти', () => Math.log10(fundMult()), () => !!S.lab], ['Наука → назад на Ферму', lSci, () => !!S.lab]
];
