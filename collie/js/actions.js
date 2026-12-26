'use strict';
// ================= ACTIONS =================
function deny(btn) {
  replay(btn, 'nope');
  sfx.error(); buzz([15, 40, 15]);
}
function startBiz(i, el) {
  const b = S.biz[i];
  if (!b.lvl) return deny(el);
  if (b.running || b.mgr) return;
  b.running = true; b.prog = 0; track('starts');
  sfx.tick(); buzz(6);
}
function buyBiz(i, btn) {
  const n = buyCount(i), c = costFor(i, n);
  if (S.money < c) return deny(btn);
  const before = milestonesHit(i), wasZero = !S.biz[i].lvl;
  S.money = lsub(S.money, c); S.biz[i].lvl += n; track('levels', n);
  if (wasZero) {
    cheer(btn, 'Відкрито!', 'fanfare');
    updatePhase();
  } else if (milestonesHit(i) > before) {
    sfx.milestone(); buzz([30, 40, 60]);
    const r = btn.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top, 40);
    pop(btn, 'Працює вдвічі швидше!');
  } else { sfx.buy(); buzz(18); }
  replay(btn, 'ping');
  refresh(true); save();
}
function hire(i, btn) {
  if (S.biz[i].mgr) return;
  if (S.money < LG(MANAGERS[i].cost) || !S.biz[i].lvl) return deny(btn);
  S.money = lsub(S.money, LG(MANAGERS[i].cost)); S.biz[i].mgr = true;
  sfx.bark(); buzz([20, 60, 20]);
  const r = btn.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top, 50);
  if (!S.resets && S.biz.filter(b => b.mgr).length === 1) toast(`🐕 ${MANAGERS[i].name} тепер сам керує бізнесом «${BIZ[i].name}», навіть коли тебе немає`, null, 4500);
  else pop(btn, `${MANAGERS[i].name} береться до роботи!`);
  renderList(); save();
}
// bulk: part of «Купити всі доступні», which plays one sound and re-renders once at the end.
function buyUpg(u, btn, bulk) {
  if (S.upg.includes(u)) return false;
  const c = upgAt(u).lc;
  if (S.money < c) { if (!bulk) deny(btn); return false; }
  S.money = lsub(S.money, c); S.upg.push(u);
  if (bulk) return true;
  sfx.buy(); buzz(22);
  renderList(); save();
  return true;
}
function buyTap(btn, bulk) {
  const c = tapLc(S.tap);
  if (S.money < c) { if (!bulk) deny(btn); return false; }
  S.money = lsub(S.money, c); S.tap++;
  if (bulk) return true;
  sfx.buy(); buzz(22);
  renderList(); save();
  return true;
}
function checkLeague() {
  const to = leagueFor(S.medalsEarned); if (to <= (S.league || 0)) return;
  const got = {};
  for (let i = (S.league || 0) + 1; i <= to; i++) for (const [k, n] of Object.entries(leagueReward(i))) got[k] = (got[k] || 0) + n;
  const from = S.league || 0; S.league = to;
  const txt = grant(got);
  const opened = PERKS.filter(P => P.league > from && P.league <= to).map(P => `«${P.n}»`);
  sfx.fanfare(); confetti(innerWidth / 2, innerHeight / 3, 140);
  modal({ emoji: leagueIcon(to), title: leagueName(to) + '!', text: `Твоя зграя піднялась ${to - from > 1 ? `на ${to - from} ${plural(to - from, 'лігу', 'ліги', 'ліг')}` : 'в нову лігу'}. Завдяки лізі всі світи тепер заробляють <b>${timesL(lLeague())} більше</b>. Це назавжди.<br>Нагорода: <b>${txt}</b>${opened.length ? `<br>${opened.length > 1 ? 'Нові навички' : 'Нова навичка'}: <b>${opened.join(', ')}</b> на вкладці «Медалі».` : ''}`,
    actions: [{ label: 'Гав!', primary: true }] });
  renderList(); save();
}
function retire(style) {
  const add = claimable(); if (!has(add)) return;
  S.medals = ladd(S.medals, add); S.medalsEarned = ladd(S.medalsEarned, add); S.resets++;
  const f = fresh();
  S.money = ZERO; S.run = ZERO; S.runT = 0; S.runA = 0; S.runTap = S.stats.taps; S.style = style || S.style || 'flock'; S.biz = f.biz; S.upg = []; S.tap = 0; S.orders = f.orders; S.orderAt = f.orderAt;
  for (let k = 0; k <= perk('start') && k < BIZ.length; k++) S.biz[k].lvl = Math.max(1, S.biz[k].lvl);
  for (let k = 0; k < perk('pack'); k++) { S.biz[k].mgr = true; S.biz[k].lvl = Math.max(1, S.biz[k].lvl); }
  tab = 'biz'; if (!SET.buyN) buyN = 'next'; updatePhase(); renderTabs(); renderList(); save();
  sfx.fanfare(); buzz([60, 30, 90]); confetti(innerWidth / 2, innerHeight / 3, 120);
  const X = styleOf(), m = Math.ceil(formSec() * (1 - packForm()) / (1 - FORM.lo) / 60);
  modal({ emoji: X.e, title: 'Нова імперія почалась!', text: `Нових медалей: <b>${numL(add)}</b>. Твій бонус: <b>${X.n}</b>.<br>${m > 0 ? `Зграя ще звикає до нового місця, тож медалі подіють на повну за <b>${durW(m * 60)}</b>. Чекати в грі не обов’язково.` : 'Медалі вже діють на повну силу.'}` });
}
