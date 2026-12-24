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
function apLive() {}
function buyApUp(U, btn) {
  const l = apRaw(U.id);
  const c = U.c(l); if (!mkSpend(c, btn)) return;
  const before = incL('main'); S.ap[U.id] = l + 1; ecoDirty();
  if (U.id === 'stake') burst('main', before, `${U.e} ${U.n} ${roman(l + 1)}`);
  else celebrate(`${U.e} ${U.n} ${roman(l + 1)}: ${lvTitle(U, l + 1, U.d)}`, 'fanfare');
  save(); openAuto(true);
}
