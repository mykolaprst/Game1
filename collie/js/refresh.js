'use strict';
// ================= UI: event strip =================
let evRefs = [];
// Short time for pills: «14д 4г» for days, «2:59 год» for hours, m:ss under an hour.
const durPill = s => s >= 86400 ? `${Math.floor(s / 86400)}д ${Math.floor(s % 86400 / 3600)}г` : s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} год` : dur(s);
const BOOST_E = { 'Печиво': '🍪', 'Золото': '✨', 'Скриня': '🎁' };
function renderEvents() {
  const wrap = $('events'); wrap.innerHTML = ''; evRefs = [];
  const t = now(), pills = h('div', { class: 'ev-pills' });
  wrap.append(pills);
  const pill = (cls, e, name, mult, left) => {
    const s = h('span', { class: 'bt' });
    pills.append(h('div', { class: cls, title: `${name} ×${mult}`, 'aria-label': `${name}: прибуток ×${mult}` }, `${e} ×${mult}`, s));
    evRefs.push(() => { const l = Math.max(0, left()); setText(s, durPill(l)); return l; });
  };
  S.boosts = S.boosts.filter(b => b.until > t);
  for (const b of S.boosts) pill('boost', BOOST_E[b.label] || '✨', b.label, b.mult, () => (b.until - now()) / 1000);
  if (autoUntil > t) {
    const s = h('span', { class: 'bt' });
    pills.append(h('div', { class: 'boost auto', title: 'Автотап' }, '📯 Автотап', s));
    evRefs.push(() => { setText(s, dur(Math.max(0, (autoUntil - now()) / 1000))); });
  }
}

// ================= REFRESH =================
let lastSlow = 0;
// Milestone bar: speed ×2 every 25 levels up to 2000, then profit ×2 every 500 levels.
function msBar(r, l) {
  const next = nextMs(l), prev = l < 2000 ? ([...MILESTONES].reverse().find(m => m <= l) || 0) : 2000 + 100 * deep(l);
  setW(r.msFill, ((l - prev) / (next - prev) * 100) + '%');
  setText(r.msLabel, `${l}/${next} до ${next > 2000 ? 'прибутку' : 'швидкості'} ×2`);
}
function refreshLBiz(r, slow) {
  const k = r.k, D = LD[k], L = D.st(), i = r.i, b = L.biz[i], ct = lCycle(k, i), fast = b.mgr && ct < 0.25;
  r.fill.classList.toggle('fast', fast);
  if (!fast) r.fill.style.transform = `scaleX(${b.lvl ? Math.min(1, b.prog) : 0})`;
  if (!slow) return;
  r.card.classList.toggle('locked', !b.lvl);
  r.icon.classList.toggle('ready', b.lvl > 0 && !b.mgr && !b.running);
  setText(r.lvl || (r.lvl = r.icon.querySelector('.lvl')), b.lvl);
  setText(r.barTxt, b.lvl ? (fast ? money(lRevenue(k, i) - Math.log10(ct)) + '/с' : money(lRevenue(k, i))) : `${money(D.biz[i].lr + lUpgL(k, i) + D.mult())} за цикл`);
  setText(r.timer, !b.lvl ? '🔒' : fast ? '⚡' : b.running || b.mgr ? dur((1 - b.prog) * ct) : dur(ct));
  setText(r.note, b.mgr ? `🐕 ${D.mgrs()[i]}` : '');
  const n = lBuyCount(k, i), c = lCostFor(k, i, n);
  setText(r.buyLbl, b.lvl ? `Купити ×${n}` : 'Відкрити');
  setText(r.buyCost, money(c));
  setOff(r.buy, L.money < c);
  r.hire.hidden = b.mgr || !b.lvl;
  if (!r.hire.hidden) { setText(r.hire, `🐕 Найняти ${D.mgrs()[i]} · ${money(D.biz[i].lm)}`); setOff(r.hire, L.money < D.biz[i].lm); }
  msBar(r, b.lvl);
}
let lastMoneyT = 0;
function refresh(force) {
  const evw = isLayer(world) && LD[world].st() ? world : null;
  const tnow0 = performance.now();
  const idleUi = tnow0 - lastInput > 4000;
  if (force || tnow0 - lastMoneyT > (idleUi ? 250 : 80)) { lastMoneyT = tnow0; const mt = evw ? money(LD[evw].st().money) : money(S.money), me = $('money'); setText(me, mt); if (me.dataset.len != mt.length) { me.dataset.len = mt.length; fitMoney(); } }
  const tnow = performance.now(), slow = force || tnow - lastSlow > (idleUi ? 400 : 150);
  if (slow) slowN++;
  for (const r of refs) {
    if (r.kind === 'cost') { if (slow) setOff(r.btn, (r.have ? r.have() : S.money) < r.cost || (r.need && !r.need())); continue; }
    if (r.kind === 'fn' || r.kind === 'order') { if (slow) r.f(); continue; }
    if (r.kind === 'lbiz') { refreshLBiz(r, slow); continue; }
    if (r.kind !== 'biz') continue;
    const i = r.i, b = S.biz[i], B = BIZ[i], ct = cycleTime(i);
    const fast = b.mgr && ct < 0.25;
    r.fill.classList.toggle('fast', fast);
    if (!fast) r.fill.style.transform = `scaleX(${b.lvl ? Math.min(1, b.prog) : 0})`;
    if (!slow) continue;
    r.card.classList.toggle('locked', !b.lvl);
    r.icon.classList.toggle('ready', b.lvl > 0 && !b.mgr && !b.running);
    setText(r.lvl || (r.lvl = r.icon.querySelector('.lvl')), b.lvl);
    setText(r.barTxt, b.lvl ? (fast ? money(revenue(i) - Math.log10(ct)) + '/с' : money(revenue(i))) : `${money(B.lr + lProfit(i))} за цикл`);
    setText(r.timer, !b.lvl ? '🔒' : fast ? '⚡' : b.running || b.mgr ? dur((1 - b.prog) * ct) : dur(ct));
    setText(r.note, b.mgr ? `🐕 ${MANAGERS[i].name}` : '');
    const n = buyCount(i), c = costFor(i, n);
    setText(r.buyLbl, b.lvl ? `Купити ×${n}` : 'Відкрити');
    setText(r.buyCost, money(c));
    setOff(r.buy, S.money < c);
    msBar(r, b.lvl);
  }
  if (slow) {
    lastSlow = tnow;
    const bm = boostMult();
    const fz = now() < frenzyUntil ? 5 : 1;
    if (evw) {
      setHTML($('rate'), `<b>+${money(lPerSec(evw))}/с</b> · ферма +${money(perSec())}/с`);
      setText($('tapVal'), `+${money(lTapBase(evw) + Math.log10(fz))} за тап`);
    } else {
      setHTML($('rate'), `<b>+${money(perSec())}/с</b> від менеджерів${bm > 1 ? ` · ✨×${num(bm)}` : ''}`);
      setText($('tapVal'), `+${money(tapBase() + Math.log10(fz))} за тап`);
    }
    renderGoal(); renderStoryLine();
    setText($('medalCount'), numL(S.medals));
    setText($('streakCount'), S.streak.count);
    for (const f of evRefs) f();
    if (tabBtns.mgr) {
      setHid(tabBtns.mgr.querySelector('.dot'), !MANAGERS.some((M, i) => !S.biz[i].mgr && S.biz[i].lvl && S.money >= LG(M.cost)));
      const cheapest = Math.min(tapLc(S.tap), upgAt(openUpg(1)[0]).lc);
      setHid(tabBtns.upg.querySelector('.dot'), S.money < cheapest && !SHOP.some(X => (!X.need || X.need()) && S.stars >= (itemCost(X, sl(X.id)) ?? Infinity)));
      setHid(tabBtns.goals.querySelector('.dot'), !dailyReady());
      { const c = claimable(); setHid(tabBtns.glory.querySelector('.dot'), !has(c) || c < Math.max(0, S.medals + Math.log10(0.5))); }
      setHid(tabBtns.biz.querySelector('.dot'), tab === 'biz' || !S.orders.some(o => o && orderProgress(o) >= o.need));
    }
  }
}
