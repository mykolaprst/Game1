'use strict';
// ================= AUTOPILOT HQ =================
// One menu for every autopilot and agent, plus upgrades that scale all of them at once.
const AP_UP = [
  { id: 'turbo', e: '⚡', n: 'Турбо-зміна', d: l => `усі автопілоти й агенти швидші: ×${num(1 + 0.25 * l)}`, max: 40, c: l => Math.ceil(6 * Math.pow(1.45, l)) },
  { id: 'bulk', e: '📦', n: 'Оптові закупівлі', d: l => `покупки автопілотів дешевші на ${Math.min(60, 8 * l)}%`, max: 7, c: l => Math.ceil(8 * Math.pow(1.7, l)) },
  { id: 'night', e: '🌙', n: 'Нічна зміна', d: l => l ? `поки тебе немає, кожен автопілот робить до ${num(120 * l)} покупок` : 'автопілоти працюють і поки тебе немає', max: 10, c: l => Math.ceil(12 * Math.pow(1.8, l)) },
  { id: 'stake', e: '📈', n: 'Вартість для стейкхолдерів', d: l => `кожен рівень будь-якого автопілота чи агента дає всім світам +${5 * l}%`, max: 50, c: l => Math.ceil(10 * Math.pow(1.5, l)) }
];
const apRaw = id => (S.ap && S.ap[id]) || 0;
capIds(AP_UP, ['turbo', 'bulk', 'night']);
const apLv = id => { const U = AP_UP.find(x => x.id === id); return Math.min(apRaw(id), U && U.cap ? U.max : Infinity); };
function apTurbo() { return 1 + 0.25 * apLv('turbo'); }
function apDisc() { return Math.log10(1 - Math.min(0.6, 0.08 * apLv('bulk'))); }
const apLevels = () => ['main', 'town', 'fab', 'port', 'lab'].reduce((a, k) => a + autoLv(k), 0) + (S.eco ? S.eco.ag.up.lv + S.eco.ag.deal.lv : 0);
function lStake() { const l = apLv('stake'); return l ? Math.log10(1 + 0.05 * l * apLevels()) : 0; }
// While away the autopilots keep buying (Night shift), with whatever money each world has.
function nightShift(sec) {
  const l = apLv('night'); if (!l || sec < 60) return;
  let total = 0;
  for (const k of ['main', 'town', 'fab', 'port', 'lab']) {
    if (!autoLv(k) || !S.auto[k].on || (k !== 'main' && !LD[k].st())) continue;
    const cap = Math.min(120 * l, Math.floor(sec * autoRateOf(k) / 20));
    for (let n = 0; n < cap; n++) {
      const have = k === 'main' ? S.money : LD[k].st().money, dc = apDisc();
      const best = autoPick(k, have);
      if (!best) break;
      if (k === 'main') S.money = lsub(S.money, best.cost + dc); else LD[k].st().money = lsub(LD[k].st().money, best.cost + dc);
      best.go(); total++;
    }
  }
  if (total) { S.autoBuys = (S.autoBuys || 0) + total; setTimeout(() => toast(`🌙 Нічна зміна: поки тебе не було, автопілоти купили ${num(total)} ${plural(total, 'річ', 'речі', 'речей')}`), 3200); }
}
let apRate = [];
const apIsOpen = () => world === 'emp' && mapView === 'auto';
function apLive() { if (apIsOpen()) openAuto(true); }
function buyApUp(U, btn) {
  const l = apRaw(U.id);
  const c = U.c(l); if (!mkSpend(c, btn)) return;
  const before = incL('main'); S.ap[U.id] = l + 1; ecoDirty();
  if (U.id === 'stake') burst('main', before, `${U.e} ${U.n} ${roman(l + 1)}`);
  else celebrate(`${U.e} ${U.n} ${roman(l + 1)}: ${lvTitle(U, l + 1, U.d)}`, 'fanfare');
  save(); openAuto(true);
}
function buildAuto(node, upd) {
  const btn = (label, cls, on, ok) => { const b = h('button', { class: (cls || 'act') + ' sm' }, label); b.addEventListener('click', () => on(b)); if (ok) refsCost(b, ok); return b; };
  // KPIs
  const k1 = h('b'), k2 = h('b'), k3 = h('b'), k4 = h('b');
  node.append(h('div', { class: 'ap-kpi' },
    h('div', null, k1, h('small', null, 'покупок/с разом')), h('div', null, k2, h('small', null, 'куплено за весь час')),
    h('div', null, k3, h('small', null, 'бонус до всіх світів')), h('div', null, k4, h('small', null, '⭐ зірок'))));
  upd.push(() => {
    const r = ['main', 'town', 'fab', 'port', 'lab'].reduce((a, k) => a + (S.auto[k].on && (k === 'main' || LD[k].st()) ? autoRateOf(k) : 0), 0);
    setText(k1, num(r)); setText(k2, num(S.autoBuys || 0)); setText(k3, '×' + xN(lStake())); setText(k4, num(Math.floor(S.mk.inf)));
  });
  // Head managers of the worlds.
  const rows = ['main', 'town', 'fab', 'port', 'lab'].map(k => {
    const A = AUTO[k], lv = autoLv(k), c = autoCost(k), L = LD[A.pay].st(), W = MK_W[k];
    if (!A.unlocked()) return h('div', { class: 'ol-row locked' }, img(AUTO_ART[k]()), h('div', null, h('b', null, `🔒 ${A.n}`)), h('small', null, `Керуватиме: ${W.e} ${W.n}. ${k === 'lab' || k === 'port' ? 'Відкриється з Лабораторією' : 'Відкриється з наступним світом'}`), h('span'));
    const st = S.auto[k];
    const main = c == null ? h('span', { class: 'done-tag' }, 'Макс ✓') : btn(`${lv ? '⬆' : 'Найняти'} ${autoPrice(k)}`, null, b => { buyAuto(k, b); }, () => autoCan(k));
    const tog = lv ? btn(st.on ? 'Пауза' : 'Увімкнути', 'btn-ghost', () => { st.on = !st.on; sfx.tick(); save(); openAuto(true); }) : null;
    const sub = h('small');
    upd.push(() => setText(sub, lv ? `${W.e} ${W.n} · ${st.on ? 'працює' : 'на паузі'} · дохід ×${xN(lAuto(k))}${lv < A.max ? ` · наступний рівень ще ×${xN(lAutoAt(k, lv + 1) - lAuto(k))}` : ''} · ${num(autoRateOf(k))} покупок/с` : `Керуватиме: ${W.e} ${W.n}. Платиш валютою ${k === 'lab' ? 'самої Лабораторії' : 'наступного світу'}`));
    return h('div', { class: 'ol-row' }, img(AUTO_ART[k]()), h('div', null, h('b', null, `${A.n}${lv ? ' ' + roman(lv) : ''}`)), sub, h('div', { class: 'ol-btns' }, main, tog));
  });
  node.append(olSec('🧭 Управителі світів', h('div', { class: 'ol-note' }, 'Найм — за гроші сусіднього світу, кожен наступний рівень — за ⭐ Зірки. Що більший світ, то більше дає рівень.'), ...rows));
  // Agents (need the oligarchy for capital).
  const E = S.eco;
  const agRows = Object.keys(AGENTS).map(id => {
    const A = AGENTS[id], st = E.ag[id], l = st.lv, c = A.cost(l), lc = Math.min(l, A.max);
    if (id === 'up' && !E.on) return h('div', { class: 'ol-row locked' }, img(A.art()), h('div', null, h('b', null, `🔒 ${A.n}`)), h('small', null, 'Платиш 💼 Капіталом. Спершу відкрий 🏦 Олігархат'), h('span'));
    const eff = (id === 'up' ? (lc ? `${num(6 * lc * apTurbo())} покупок за хвилину` : 'ще не найнятий') : (lc ? `знижка ${Math.min(30, 3 * lc)}% на рівні бізнесів · контракти ×${25 + 5 * lc}` : 'ще не найнятий')) + (l > A.max ? ` · 🎖 Майстерність ${l - A.max}: усі світи ×${mastX(l - A.max)}` : '');
    const label = c == null ? null : (l ? '⬆ ' : 'Найняти ') + (A.cur === 'inf' ? `${c}⭐` : capMoney(c));
    const main = c == null ? h('span', { class: 'done-tag' }, 'Макс ✓') : btn(label, null, b => { buyAgent(id, b); apLive(); }, () => A.cur === 'inf' ? S.mk.inf >= c : E.cap >= c);
    const tog = l ? btn(st.on ? 'Пауза' : 'Увімкнути', 'btn-ghost', () => { st.on = !st.on; sfx.tick(); save(); openAuto(true); }) : null;
    return h('div', { class: 'ol-row' }, img(A.art()), h('div', null, h('b', null, `${A.n}${l ? ' ' + roman(l) : ''}`)), h('small', null, `${A.d}. ${eff}`), h('div', { class: 'ol-btns' }, main, tog));
  });
  node.append(olSec('🤖 Агенти', ...agRows));
  // Upgrades for all of them.
  const ups = AP_UP.map(U => {
    const l = apRaw(U.id), c = U.c(l), mt = mastTxt(U, l, U.d);
    const b = btn(`${num(c)}⭐`, null, bb => buyApUp(U, bb), () => S.mk.inf >= c);
    return h('div', { class: 'mk-sk' }, h('b', null, `${U.e} ${U.n}${l ? ' ' + roman(l) : ''}`), h('small', null, mt || (U.d(Math.max(1, l + 1)) + (l ? ' (наступний рівень)' : ''))), b);
  });
  node.append(olSec('🚀 Масштабування автопілотів', h('div', { class: 'ol-note' }, 'Платиш ⭐ зірками. Діє на всіх управителів і агентів одразу.'), ...ups));
}
