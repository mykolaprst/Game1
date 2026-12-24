'use strict';
// ================= AUTOPILOT HQ =================
// Every head manager in one place, plus upgrades that work for all of them (levels in S.ap).
const AP_UP = [
  { id: 'turbo', e: '⚡', n: 'Турбо-зміна', d: l => `усі автопілоти швидші: ×${num(1 + 0.25 * l)}`, max: 40, c: l => Math.ceil(6 * Math.pow(1.45, l)) },
  { id: 'night', e: '🌙', n: 'Нічна зміна', d: l => `поки тебе немає, кожен автопілот робить до ${num(120 * l)} покупок`, max: 10, c: l => Math.ceil(12 * Math.pow(1.8, l)) }
];
const apLv = id => S.ap[id] || 0;
function apTurbo() { return 1 + 0.25 * apLv('turbo'); }
const apCost = U => apLv(U.id) >= U.max ? null : U.c(apLv(U.id));
// While away the autopilots keep buying (Night shift), with whatever money each world has.
function nightShift(sec) {
  const l = apLv('night'); if (!l || sec < 60) return;
  let total = 0;
  for (const k of W5) {
    if (!autoLv(k) || !S.auto[k].on || (k !== 'main' && !LD[k].st())) continue;
    const cap = Math.min(120 * l, Math.floor(sec * autoRateOf(k) / 20));
    for (let n = 0; n < cap && autoBuyOne(k); n++) total++;
  }
  if (total) { S.autoBuys = (S.autoBuys || 0) + total; setTimeout(() => toast(`🌙 Нічна зміна: поки тебе не було, автопілоти купили ${num(total)} ${plural(total, 'річ', 'речі', 'речей')}`), 3200); }
}
function buyApUp(U, btn) {
  const l = apLv(U.id), c = apCost(U);
  if (c == null || !spendStars(c, btn)) return;
  S.ap[U.id] = l + 1;
  celebrate(`${U.e} ${U.n} ${roman(l + 1)}: ${U.d(l + 1)}`, 'fanfare');
  save(); openAuto(true);
}
const autoTotalRate = () => W5.reduce((a, k) => a + (S.auto[k].on && (k === 'main' || LD[k].st()) ? autoRateOf(k) : 0), 0);
function buildAuto(node, upd) {
  const btn = (label, cls, on, ok) => { const b = h('button', { class: (cls || 'act') + ' sm' }, label); b.addEventListener('click', () => on(b)); if (ok) refsCost(b, ok); return b; };
  const k1 = h('b'), k2 = h('b');
  node.append(h('div', { class: 'ap-kpi' }, h('div', null, k1, h('small', null, 'покупок/с разом')), h('div', null, k2, h('small', null, 'куплено за весь час'))));
  upd.push(() => { setText(k1, num(autoTotalRate())); setText(k2, num(S.autoBuys || 0)); });
  const rows = W5.map(k => {
    const A = AUTO[k], lv = autoLv(k), W = MK_W[k], st = S.auto[k];
    if (!A.open()) return h('div', { class: 'ol-row locked' }, img(AUTO_ART[k]()), h('div', null, h('b', null, `🔒 ${A.n}`)), h('small', null, `${W.e} ${W.n}. ${A.lock()}`), h('span'));
    const main = btn(`${lv ? '⬆' : 'Найняти'} ${autoStar(k)}⭐`, null, b => buyAuto(k, b), () => autoCan(k));
    const tog = lv ? btn(st.on ? 'Пауза' : 'Увімкнути', 'btn-ghost', () => { st.on = !st.on; sfx.tick(); save(); openAuto(true); }) : null;
    const sub = h('small');
    upd.push(() => setText(sub, lv ? `${W.e} ${W.n} · ${st.on ? 'працює' : 'на паузі'} · дохід ×${xN(lAuto(k))} · наступний рівень ще ×${xN(lAutoAt(k, lv + 1) - lAuto(k))} · ${num(autoRateOf(k))} покупок/с` : `Керуватиме: ${W.e} ${W.n}`));
    return h('div', { class: 'ol-row' }, img(AUTO_ART[k]()), h('div', null, h('b', null, `${A.n}${lv ? ' ' + roman(lv) : ''}`)), sub, h('div', { class: 'ol-btns' }, main, tog));
  });
  node.append(olSec('🧭 Управителі світів', h('div', { class: 'ol-note' }, 'Купують усе за гроші свого світу. Наймаєш і підвищуєш їх за ⭐: що більший світ, то більше дає рівень.'), ...rows));
  const ups = AP_UP.map(U => {
    const l = apLv(U.id), c = apCost(U);
    return h('div', { class: 'mk-sk' }, h('b', null, `${U.e} ${U.n}${l ? ' ' + roman(l) : ''}`), h('small', null, c == null ? U.d(l) : U.d(l + 1) + (l ? ' (наступний рівень)' : '')),
      c == null ? h('span', { class: 'done-tag' }, 'Макс ✓') : btn(`${num(c)}⭐`, null, b => buyApUp(U, b), () => S.stars >= c));
  });
  node.append(olSec('🚀 Для всіх автопілотів одразу', ...ups));
}
