'use strict';
// ================= AUTOPILOT HQ =================
// Every head manager in one place, plus upgrades that work for all of them (levels in S.ap).
const AP_UP = [
  { id: 'turbo', e: '⚡', n: 'Турбо-зміна', d: l => `управителі купують ${times(1 + 0.25 * l)} швидше`, max: 40, c: l => Math.ceil(6 * Math.pow(1.45, l)) },
  { id: 'night', e: '🌙', n: 'Нічна зміна', d: l => `поки тебе немає, кожен управитель робить до ${num(120 * l)} покупок`, max: 10, c: l => Math.ceil(12 * Math.pow(1.8, l)) }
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
  if (total) { S.autoBuys = (S.autoBuys || 0) + total; setTimeout(() => toast(`🌙 Поки тебе не було, управителі зробили ${num(total)} ${plural(total, 'покупку', 'покупки', 'покупок')}`), 3200); }
}
function buyApUp(U, btn) {
  const l = apLv(U.id), c = apCost(U);
  if (c == null || !spendStars(c, btn)) return;
  S.ap[U.id] = l + 1;
  celebrate(`${U.e} ${U.n} ${roman(l + 1)}: ${U.d(l + 1)}`, 'fanfare');
  save(); openAuto(true);
}
