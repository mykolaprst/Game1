'use strict';
function costTick() {
  const tn = performance.now();
  for (let i = costBtns.length; i--;) {
    const c = costBtns[i];
    if (tn < c.t) continue;
    if (!c.btn.isConnected) costBtns.splice(i, 1); else setOff(c.btn, !c.ok());
  }
  if (!costBtns.length) { clearInterval(costT); costT = 0; }
}
// ---- Lab research ----
function buyRes(R, btn) {
  const l = resLv(R.id), c = resCost(R, l);
  if (S.lab.money < c) return deny(btn);
  S.lab.money = lsub(S.lab.money, c); S.lab.res[R.id] = l + 1;
  sfx.buy(); buzz(22); toast(`💡 ${R.n} ${roman(l + 1)}: ${R.d} ×${num(Math.pow(2, Math.min(l + 1, 1000)))}`);
  renderList(); save();
}
function renderResearch() {
  list.append(h('div', { class: 'card' }, h('p', { style: 'margin:0;font-size:13.5px' },
    'Дослідження не закінчуються: кожен рівень подвоює свою частину імперії, а кожен наступний коштує дедалі більше ідей.')));
  RESEARCH.forEach(R => {
    const l = resLv(R.id), c = resCost(R, l);
    const btn = h('button', { class: 'act' }, lMoney('lab', c));
    btn.addEventListener('click', () => buyRes(R, btn));
    refs.push({ kind: 'cost', btn, cost: c, have: () => S.lab.money });
    list.append(h('div', { class: 'item' }, h('div', { class: 'pic' }, R.e),
      h('div', null, h('h3', null, R.n + (l ? ' ' + roman(l) : '')), h('p', null, l ? `${R.d}: ×${num(Math.pow(2, Math.min(l, 1000)))} → ×${num(Math.pow(2, Math.min(l + 1, 1000)))}` : `${R.d} ×2`)), btn));
  });
}
const LAYER_ABOUT = {
  town: 'Містечко лишається назавжди, навіть після перезапуску ферми. Воно росте з вовни твоєї ферми і віддає їй репутацію.',
  fab: 'Фабрика переробляє вовну й сир у товари. Вона бере замовлення з Містечка і повертає товари та техніку.',
  port: 'Порт везе товари Фабрики за кордон. Експорт множить прибуток Ферми, Містечка і Фабрики.',
  lab: 'Лабораторія живиться грантами Порту. Її наука множить ферму, а дослідження — кожен світ окремо.'
};
const UPG_WORDS = { town: ['Ярмарок у Містечку', 'Наплив гостей'], fab: ['Нова лінія конвеєра', 'Модернізація'], port: ['Сезон навігації', 'Новий маршрут'], lab: ['Науковий прорив', 'Нова методика'] };
function renderLayer(k) {
  const D = LD[k], L = D.st();
  if (ltab === 'links') {
    list.append(linksCard());
    list.append(h('button', { class: 'act', style: 'width:100%', onclick: () => openMap() }, ' Відкрити карту імперії'));
    return;
  }
  if (ltab === 'res') { renderResearch(); return; }
  if (ltab === 'upg') {
    if (k !== 'ev') list.append(autoCard(AUTO_IN[k]));
    if (k === 'lab') list.append(autoCard('lab'));
    const ups = lOpenUpg(k, k === 'ev' ? 4 : 8);
    if (ups.length) list.append(h('div', { class: 'sec-h' }, k === 'ev' ? '⬆️ Покращення світу' : `⬆️ Покращення: ${D.name()}`));
    else list.append(h('div', { class: 'empty' }, 'Усі покращення світу куплено!'));
    const [allName, oneName] = k === 'ev' ? [`Свято в ${curW().name.split(' ')[0].replace(/і$/, 'ах')}`, 'Сезонний розпал'] : UPG_WORDS[k];
    const items = ups.map(u => {
      const U = lUpgAt(k, u);
      return { cost: U.lc, gain: Math.log10(U.mult - 1) + (U.target === -1 ? lPerSec(k) : lBizIncL(k, U.target)), e: U.target === -1 ? '🌟' : img(D.art(U.target), 'icon'),
        name: U.target === -1 ? allName : `${oneName}: ${D.names()[U.target]}`, text: `${U.target === -1 ? 'Усі бізнеси' : D.names()[U.target]}: прибуток ×${U.mult}`, buy: (btn, bulk) => lBuyUpg(k, u, btn, bulk), own: () => L.upg.includes(u) };
    }).sort((a, b) => a.cost - b.cost);
    markBest(items);
    items.forEach(it => {
      const [row, btn] = upgRow(it, c => lMoney(k, c));
      list.append(row);
      refs.push({ kind: 'cost', btn, cost: it.cost, have: () => L.money });
    });
    if (items.length) list.append(bulkBar(k, items, () => L.money));
    return;
  }
  if (k === 'ev') {
    const W = curW(), E = S.ev;
    const timer = h('b'), bar = h('i'), nextTxt = h('small', { style: 'color:var(--dim)' });
    const track = h('div', { class: 'tier-track' }, EV_TIERS.map((T, j) => h('div', { class: E.tier > j ? 'on' : '' }, h('b', null, (E.tier > j ? '✓ ' : '') + W.cur + num(T.p)), resText(T.r))));
    refs.push({ kind: 'fn', f: () => {
      timer.textContent = dur(Math.max(0, (evEndMs() - now()) / 1000)).replace(/^(\d+):/, (m, hh) => hh >= 24 ? `${Math.floor(hh / 24)} д ${hh % 24}:` : m);
      const T = EV_TIERS[E.tier], prev = E.tier ? EV_TIERS[E.tier - 1].p : 0;
      setW(bar, T ? Math.max(0, Math.min(100, (pw(E.total) - prev) / (T.p - prev) * 100)) + '%' : '100%');
      nextTxt.textContent = T ? `Зароблено ${evMoney(E.total)} · до нагороди ${resText(T.r)} лишилось ${evMoney(lsub(Math.log10(T.p), E.total))}` : 'Усі нагороди події зібрано! 🎉';
      [...track.children].forEach((el, j) => el.classList.toggle('on', E.tier > j));
    } });
    list.append(h('div', { class: 'card' },
      h('p', { style: 'margin:0;font-size:13.5px' }, `Паралельний світ на ${EV_DAYS} дні: свої бізнеси й валюта ${W.cur}. Ферма тим часом працює далі. До кінця: `, timer),
      h('div', { class: 'ev-bar' }, bar), nextTxt, track));
  } else {
    // Permanent worlds: what the world does and an endless reward ladder.
    const bar = h('i'), nextTxt = h('small', { style: 'color:var(--dim)' });
    refs.push({ kind: 'fn', f: () => {
      const T = D.tier(L.tier), prev = L.tier ? D.tier(L.tier - 1).p : 0;
      setW(bar, Math.min(100, Math.max(0, Math.max(0, L.total) - prev) / Math.max(1e-9, T.p - prev) * 100) + '%');
      nextTxt.textContent = `Нагорода №${L.tier + 1}: ${resText(T.r)} за ${lMoney(k, T.p)} зароблених · зараз ${lMoney(k, L.total)}`;
    } });
    list.append(h('div', { class: 'card' }, h('p', { style: 'margin:0;font-size:13.5px' }, LAYER_ABOUT[k]), h('div', { class: 'ev-bar' }, bar), nextTxt));
  }
  D.biz.forEach((B, i) => {
    const icon = h('button', { class: 'icon-btn', 'aria-label': `Запустити: ${D.names()[i]}` }, img(D.art(i)), h('span', { class: 'lvl' }));
    icon.addEventListener('click', () => { const b = L.biz[i]; if (!b.lvl) return deny(icon); if (!b.running && !b.mgr) { b.running = true; b.prog = 0; sfx.tick(); buzz(6); } refresh(true); });
    const fill = h('div', { class: 'fill' }), barTxt = h('span');
    const bbar = h('div', { class: 'bar', onclick: () => icon.click() }, fill, barTxt);
    const timerEl = h('div', { class: 'timer' });
    const buyLbl = h('span'), buyCost = h('span');
    const buy = h('button', { class: 'buy' }, buyLbl, buyCost);
    buy.addEventListener('click', () => lBuy(k, i, buy));
    const hire = h('button', { class: 'act hire-mini' });
    hire.addEventListener('click', () => lHire(k, i, hire));
    const msFill = h('i'), msLabel = h('div', { class: 'ms-label' }), note = h('small');
    const card = h('div', { class: 'biz' }, icon, h('div', { class: 'biz-main' },
      h('div', { class: 'biz-name' }, h('b', null, D.names()[i]), note), bbar, h('div', { class: 'biz-bottom' }, timerEl, buy),
      h('div', { class: 'ms' }, msFill), msLabel), hire);
    list.append(card);
    refs.push({ kind: 'lbiz', k, i, card, icon, fill, barTxt, timer: timerEl, buy, buyLbl, buyCost, msFill, msLabel, note, hire });
  });
}
function renderGoals() {
  ensureDaily(); ensureWeek();
  const st = S.streak, today = dayNum();
  const days = h('div', { class: 'days' }, Array.from({ length: 7 }, (_, k) => h('i', { class: (st.days || []).includes(today - 6 + k) ? 'on' : '' })));
  const frozen = st.freezeWeek === weekNum();
  list.append(h('div', { class: 'card' },
    h('div', { class: 'streak' }, h('div', { class: 'fire' }, '🔥'), h('div', null,
      h('b', null, `${st.count} ${plural(st.count, 'день', 'дні', 'днів')} поспіль`),
      h('p', { html: `Бонус серії: <b>+${Math.min(st.count, 10) * 3}%</b> до прибутку (до +30%). Заморозка ❄️ ${frozen ? 'вже врятувала день цього тижня' : 'готова: пропуск одного дня не обнулить серію'}.` }))),
    days));

  const d = S.daily;
  const chest = h('button', { class: 'act wide' });
  chest.addEventListener('click', () => claimDaily(chest));
  const rows = d.ids.map((id, j) => {
    const D = DAILY[id], fill = h('i'), cnt = h('small');
    refs.push({ kind: 'fn', f: () => { setW(fill, (d.prog[j] / D.n * 100) + '%'); cnt.textContent = `${Math.floor(d.prog[j])}/${D.n}`; } });
    return h('div', { class: 'ch' }, h('div', { class: 'ce' }, D.e), h('div', null, h('b', null, D.t), h('div', { class: 'ob' }, fill)), cnt);
  });
  refs.push({ kind: 'fn', f: () => {
    const done = d.ids.every((id, j) => d.prog[j] >= DAILY[id].n);
    chest.textContent = d.claimed ? 'Скриню відкрито ✓ Нові виклики завтра' : done ? '🎁 Відкрити скриню дня' : '🎁 Виконай усі три, щоб відкрити скриню';
    setOff(chest, d.claimed || !done);
  } });
  list.append(h('div', { class: 'card' }, h('div', { class: 'sec-h' }, '☀️ Виклики дня'), rows, chest));

  const wk = S.week, ptsEl = h('b');
  const tiers = h('div', { class: 'tiers' }, WEEK_TIERS.map((t, k) => h('div', { class: wk.tier > k ? 'on' : '' }, `${t.e} ${t.n}`, h('br'), num(t.p))));
  refs.push({ kind: 'fn', f: () => { ptsEl.textContent = num(Math.floor(wk.pts)); [...tiers.children].forEach((el, k) => el.classList.toggle('on', S.week.tier > k)); } });
  list.append(h('div', { class: 'card' }, h('div', { class: 'sec-h' }, '🏆 Виставка тижня'),
    h('p', null, 'Очки за все: тапи, золоті вівці, втікачі, Азарт, замовлення, гонки. Кожен рівень — прибуток ×2 на 5 хв.'),
    h('p', null, 'Цього тижня: ', ptsEl, ` · твій рекорд: ${num(Math.floor(Math.max(wk.best, wk.pts)))}`), tiers));

  list.append(h('div', { class: 'card' }, h('div', { class: 'sec-h' }, `🎖️ Досягнення · ${S.ach.length}/${ACH.length} (+${S.ach.length * 2}%)`),
    h('div', { class: 'ach' }, ACH.map(a => h('div', { class: S.ach.includes(a.id) ? 'on' : '', title: a.d }, h('span', null, a.e), a.n, h('br'), h('small', null, a.d))))));
}
function renderLeague(add) {
  const L = S.league || 0, nextAt = leagueAt(L + 1), prevAt = leagueAt(L), have = S.medalsEarned;
  const after = leagueFor(ladd(have, add));
  // Each league is ×10 lifetime medals, so the bar is drawn on the log scale.
  const frac = v => Math.max(0, Math.min(100, (Math.max(v, has(prevAt) ? prevAt : 0) - (has(prevAt) ? prevAt : 0)) / (nextAt - (has(prevAt) ? prevAt : 0)) * 100));
  const pct = has(have) ? frac(have) : 0, pctAfter = has(ladd(have, add)) ? frac(ladd(have, add)) : 0;
  const nextPerk = PERKS.find(P => P.league > L);
  list.append(h('div', { class: 'card league' },
    h('div', { class: 'lg-top' }, h('div', { class: 'lg-ic' }, leagueIcon(L)),
      h('div', null, h('small', null, 'Твоя ліга'), h('div', { class: 'lg-n' }, leagueName(L)), h('small', null, `Весь дохід ×${numL(lLeague())} назавжди`))),
    h('div', { class: 'lg-bar' }, h('i', { class: 'soon', style: `width:${pctAfter}%` }), h('i', { style: `width:${pct}%` })),
    h('p', { html: `До ліги «${leagueName(L + 1)}»: <b>${numL(have)} / ${numL(nextAt)}</b> медалей за всю гру.` + (after > L ? ` <b class="up">Перезапуск зараз підніме тебе до «${leagueName(after)}»!</b>` : '') }),
    h('p', { class: 'lg-rw', html: `Нагорода ліги: весь дохід ×2, ${resText(leagueReward(L + 1))}${nextPerk && nextPerk.league === L + 1 ? `, нова навичка «${nextPerk.n}»` : ''}.` })));
}
function renderGlory() {
  const add = claimable(), ok = has(add);
  const btn = h('button', { class: 'act wide' }, ok ? `Отримати ${numL(add)} ${medalWord(add)} і почати знову` : 'Поки що медалей немає');
  btn.addEventListener('click', () => {
    if (!ok) return deny(btn);
    modal({ emoji: '🏅', title: 'Піти на пенсію?', text: `Ти отримаєш <b>${numL(add)}</b> ${medalWord(add)}. Гроші, бізнеси, менеджери й покращення обнуляться, а медалі, досягнення та серія лишаться назавжди.`,
      actions: [{ label: 'Ще ні' }, { label: 'Так, з медалями!', primary: true, on: retire }] });
  });
  setOff(btn, !ok);
  const pm = potentialMedals(), next = 2 * ladd(has(pm) ? pm : ZERO, 0) + 10; // lifetime needed for one more medal
  const per = medalPer() * 100, lratio = ladd(0, Math.log10(medalPer()) + ladd(S.medals, add)) - lMedalBonus(), ratio = pw(Math.min(lratio, 300));
  const rate = ladd(perSec(), tapBase(0) + L2), nextEta = etaL(next, S.total, rate);
  const recCls = !ok ? 'rec' : lratio >= L2 ? 'rec great' : ratio >= 1.3 ? 'rec good' : 'rec';
  const needMore = numL(Math.log10(0.3) + lMedalBonus() - Math.log10(medalPer()));
  const recTxt = !ok ? (has(S.medalsEarned) ? `Нові медалі ще не набігли. Наступна — коли за всю гру зароблено ${money(next)}. Поки качай імперію, купуй навички й лізь у ліги.` : `Перша медаль — коли за всю гру зароблено ${money(10)}. Зараз ${money(S.total)}.`)
    : lratio >= L2 ? `🔥 Дуже вигідно! Перезапуск зараз: +${numL(add)} → весь дохід ×${numL(lratio)}. Нова імперія наздожене цю швидше.`
    : ratio >= 1.3 ? `👍 Вигідно: +${numL(add)} ${medalWord(add)} → дохід ×${numL(lratio)}.`
    : `Поки рано: +${numL(add)} дасть лише ×${numL(lratio)}. Варто, коли буде хоча б ×1,3 (від ${needMore} нових медалей).`;
  renderLeague(add);
  list.append(h('div', { class: 'card' },
    h('div', null, h('div', { class: 'big' }, `🏅 ${numL(S.medals)}`), h('p', null, 'Медалі чемпіонів')),
    h('p', { html: `Кожна медаль дає <b>+${num(per)}%</b> до всіх прибутків і тапів. Зараз бонус: <b>+${numL(S.medals + Math.log10(per))}%</b>.` }),
    h('div', { class: recCls }, recTxt),
    h('p', { html: `Медалі рахуються від усіх грошей за всю гру. Наступна — коли зароблено ${money(next)}${isFinite(nextEta) && nextEta > 1 ? ` (≈ ${dur(nextEta)} при поточному доході)` : ''}.` }),
    btn,
    h('dl', { class: 'stats' },
      h('dt', null, 'Зароблено за всю гру'), h('dd', null, money(S.total)),
      h('dt', null, 'Зароблено цієї імперії'), h('dd', null, money(S.run)),
      h('dt', null, 'Сьогодні'), h('dd', null, has(todayL()) ? '+' + money(todayL()) : '—'),
      S.day0 && has(S.day0.prev) ? h('dt', null, 'Вчора') : null, S.day0 && has(S.day0.prev) ? h('dd', null, '+' + money(S.day0.prev)) : null,
      h('dt', null, 'Загальний множник'), h('dd', null, '×' + numL(lGlobal())),
      h('dt', null, 'Тапів'), h('dd', null, num(S.stats.taps)),
      h('dt', null, 'Золотих овець'), h('dd', null, num(S.stats.gold)),
      h('dt', null, 'Замовлень'), h('dd', null, num(S.stats.orders)),
      h('dt', null, 'Перезапусків'), h('dd', null, num(S.resets))),
    h('button', { class: 'link-btn', onclick: () => modal({ emoji: '⚠️', title: 'Стерти весь прогрес?', text: 'Зникнуть і медалі, і досягнення — на всіх пристроях. Це не можна скасувати.', actions: [{ label: 'Скасувати' }, { label: 'Стерти', primary: true, on: hardReset }] }) }, 'Почати гру з нуля')));
  renderPerks();
}
function buyPerk(P, btn) {
  const l = S.perks[P.id] || 0, c = perkCostL(P, l);
  if ((P.league || 0) > (S.league || 0)) return;
  if (S.medals < c) return deny(btn);
  S.medals = lsub(S.medals, c); S.perks[P.id] = l + 1;
  celebrate(`${P.e} ${P.n} ${roman(l + 1)}: ${lvTitle(P, l + 1, P.d)}`, 'fanfare'); renderList(); save();
}
function renderPerks() {
  list.append(h('div', { class: 'sec-h' }, '🐾 Навички зграї'));
  list.append(h('p', { style: 'margin:0 4px;font-size:12.5px;color:var(--dim)' }, `Купуються за медалі й лишаються назавжди. Витрачена медаль більше не дає свої +${num(medalPer() * 100)}%, тож обирай з розумом.`));
  PERKS.forEach(P => {
    const l = S.perks[P.id] || 0, c = perkCostL(P, l), locked = (P.league || 0) > (S.league || 0);
    if (locked) {
      list.append(h('div', { class: 'item owned' }, h('div', { class: 'pic' }, '🔒'),
        h('div', null, h('h3', null, P.n), h('p', null, `${P.d(1)}. Відкривається в лізі «${leagueName(P.league)}».`)), h('span', { class: 'done-tag' }, leagueIcon(P.league))));
      return;
    }
    const btn = h('button', { class: 'act medal' }, '🏅 ' + numL(c));
    btn.addEventListener('click', () => buyPerk(P, btn)); refs.push({ kind: 'cost', btn, cost: c, have: () => S.medals });
    list.append(h('div', { class: 'item' }, h('div', { class: 'pic' }, P.e),
      h('div', null, h('h3', null, `${P.n}${l ? ' ' + roman(l) : ''}`), h('p', null, mastTxt(P, l, P.d) || (l ? `Зараз: ${P.d(l)}. Далі: ${P.d(l + 1)}.` : P.d(1)))), btn));
  });
}
function hardReset() {
  backup();
  S = fresh(); S.resetAt = now(); tab = 'biz'; heat = 0; frenzyUntil = 0; race = null; brk = null; autoUntil = 0;
  if (world !== 'main') { world = 'main'; delete scene.dataset.world; dogEl.firstChild.src = ART.hero; document.querySelector('nav.tabs').hidden = false; }
  updatePhase(); renderTabs(); renderList(); renderEvents(); save(); cloudSave();
}
