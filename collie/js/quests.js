'use strict';
// ================= ORDERS =================
// Never two alike: one order of each type, and one per business.
function newOrder() {
  const has_ = t => S.orders.some(o => o && o.type === t);
  const owned = S.biz.map((b, i) => b.lvl && !S.orders.some(o => o && o.type === 'lvl' && o.i === i) ? i : -1).filter(i => i >= 0);
  const types = [...(owned.length ? ['lvl', 'lvl'] : []), ...['earn', 'taps', 'gold', 'herd'].filter(t => !has_(t))];
  const type = types[Math.floor(Math.random() * types.length)];
  const reward = Math.round(rand(120, 300));
  if (type === 'lvl') {
    const i = owned[Math.floor(Math.random() * owned.length)], l = S.biz[i].lvl;
    return { type, i, need: l < 2000 ? nextMs(l) : l + 25, reward };
  }
  if (type === 'earn') return { type, base: S.total, got: ZERO, need: Math.max(Math.log10(200), potentialRate() + Math.log10(rand(90, 200))), reward };
  if (type === 'taps') return { type, base: S.stats.taps, need: Math.round(rand(6, 15)) * 10, reward };
  return { type, base: S.stats[type], need: 1, reward: reward + 120 };
}
function orderProgress(o) {
  if (o.type === 'lvl') return Math.min(S.biz[o.i].lvl, o.need);
  if (o.type === 'earn') return Math.min(o.got !== undefined && o.got !== null ? o.got : lsub(S.total, o.base), o.need);
  if (o.type === 'taps') return Math.min(S.stats.taps - o.base, o.need);
  return Math.min(S.stats[o.type] - o.base, o.need);
}
function orderText(o) {
  if (o.type === 'lvl') return [BIZ[o.i].e, `Розвинь бізнес «${BIZ[o.i].name}» до ${o.need} рівня`, 'Рівень'];
  if (o.type === 'earn') return ['💰', `Зароби ${money(o.need)}`, 'Зароби'];
  if (o.type === 'taps') return ['👆', `Торкнись собаки ${o.need} разів`, 'Тисни'];
  if (o.type === 'gold') return ['✨', 'Злови золоту вівцю: вона пробігає над собакою', 'Злови'];
  return ['🐑', 'Поверни вівець, коли вони втечуть: проведи по них пальцем', 'Поверни'];
}
function claimOrder(k, btn) {
  const o = S.orders[k]; if (!o || orderProgress(o) < o.need) return deny(btn);
  const v = incomeFor(o.reward * rewardMult()); earn(v); track('orders');
  S.orders[k] = null; S.orderAt[k] = now() + 45000;
  sfx.coins(); buzz([20, 30, 40]);
  const r = btn.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top, 40, ['#ffd23f', '#2e9b4f', '#ffffff']);
  const extra = Math.random() < 0.3 ? `, ${grant({ treats: 1 })}` : '';
  pop(btn, `+${money(v)}${extra}${addStars(1)}`);
  renderOrders(); save();
}

// ================= DAILY & STREAK =================
// The chest of the day opens when two of the three challenges are done; the third one gives a treat of its own.
const CHEST_N = 2, dailyDone = () => S.daily.ids.filter((id, j) => S.daily.prog[j] >= DAILY[id].n).length;
const dailyReady = () => { const d = S.daily; return !!d && !d.claimed && dailyDone() >= CHEST_N; };
function claimDaily(btn) {
  if (!dailyReady()) return deny(btn);
  S.daily.claimed = true;
  const st = S.streak, today = dayNum(), gap = today - st.last;
  let note = '';
  if (gap === 1) st.count++;
  else if (gap === 2 && st.freezeWeek !== weekNum()) { st.count++; st.freezeWeek = weekNum(); note = '<br>Один день пропущено, але лік днів поспіль не збився ❄️'; }
  else if (gap !== 0) { st.count++; if (st.count > 1) note = '<br>Ти повертаєшся, і лік днів поспіль триває 🔥'; }
  st.last = today;
  st.days = (st.days || []).filter(x => today - x < 7).concat(today);
  const v = incomeFor(600); earn(v); addBoost(2, 900, 'Скриня');
  const more = decreeOn('chest'), loot = grant({ stars: 5 + Math.min(st.count, 10) + (more ? 5 : 0), treats: more ? 4 : 2 });
  sfx.fanfare(); buzz([60, 30, 90]); quake(); confetti(innerWidth / 2, innerHeight / 3, 120);
  modal({ emoji: '🎁', title: 'Скриня дня!', text: `<b>+${money(v)}</b>, <b>${loot}</b>, а Ферма 15 хвилин зароблятиме <b>вдвічі більше</b>.<br>Скриню відкрито днів поспіль: <b>${st.count}</b>. За це дохід більший на ${Math.min(st.count, 10) * 3}%.${note}` });
  renderList(); save();
}

// ================= OFFLINE BASKET =================
function catchUp(seconds) {
  const form = packForm(); S.runT += Math.max(0, seconds);
  if (seconds >= 60 && form < 1 && packForm() >= 1 && has(S.medals)) away('💪 Зграя звикла до нового місця: медалі діють на повну');
  wiOffline(Math.max(0, seconds));
  impTick(Math.min(Math.max(0, seconds), offlineCapH() * 3600), true);
  if (seconds >= 30) { const st = starTick(Math.min(seconds, offlineCapH() * 3600), true); if (st >= 1) away(`⭐ Поки тебе не було, назбиралось ${starsW(Math.floor(st))}`); }
  if (seconds < 30) { offlineCalc = true; tick(Math.max(0, seconds)); lTick('ev', Math.max(0, seconds)); LAYERS.forEach(k => lTick(k, Math.max(0, seconds))); offlineCalc = false; return; }
  const capped = Math.min(seconds, offlineCapH() * 3600);
  offlineCalc = true; const got = tick(capped);
  // The event world runs offline too, unless it ended while the player was away. The permanent worlds always do.
  if (S.ev && S.ev.k === evKey()) lTick('ev', capped);
  LAYERS.forEach(k => lTick(k, capped));
  offlineCalc = false;
  if (Object.keys(evNotes).length) { away(`🎁 Поки тебе не було, світи принесли нагороди: ${resWords(evNotes)}`); evNotes = {}; }
  if (!has(got)) return;
  // Hold the money back; the player collects it with a few taps on the basket.
  S.money = lsub(S.money, got); S.run = lsub(S.run, got); S.total = lsub(S.total, got);
  S.pending = ladd(has(S.pending) ? S.pending : ZERO, got + Math.log10(1 + sl('lamp'))); S.pendingSec = capped; S.pendingCut = seconds > capped;
  nightShift(capped);
  save();
}
function showBasket() {
  if (!has(S.pending) || !$('modal').hidden) return;
  const need = 5; let n = 0;
  const pips = h('div', { class: 'pips' }, Array.from({ length: need }, () => h('i')));
  const label = h('p', { html: `Собаки-менеджери працювали ${durW(S.pendingSec || 0)} і назбирали <b>${money(S.pending)}</b>.${awayN.splice(0).map(x => '<br>' + x.replace('Поки тебе не було, ', '') + '.').join('')}${S.pendingCut ? `<br>Довше ніж ${offlineCapH()} годин без тебе вони не працюють.` : ''}${sl('lamp') ? `<br>💡 Завдяки Нічнику вийшло ${times(1 + sl('lamp'))} більше.` : ''}` });
  const basket = h('button', { class: 'basket', 'aria-label': 'Натисни на кошик' }, '🧺');
  basket.addEventListener('pointerdown', e => {
    n++;
    pips.children[n - 1].classList.add('on');
    replay(basket, 'basket');
    sfx.tap(n / need, false); buzz(12);
    confetti(e.clientX, e.clientY, 14, ['#ffd23f', '#ffb400']);
    if (n >= need) {
      const v = S.pending; S.pending = ZERO; earn(v);
      sfx.coins(); buzz([30, 40, 60]); confetti(innerWidth / 2, innerHeight / 2, 90);
      $('modal').hidden = true; save();
    }
  });
  modal({ emoji: null, title: 'Поки тебе не було…', node: h('div', null, label, basket, pips, h('p', null, 'Натисни на кошик 5 разів, щоб забрати гроші')), actions: [], sticky: true });
}
