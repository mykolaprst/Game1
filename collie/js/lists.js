'use strict';
// ================= UI: lists =================
let refs = [];
const list = $('list');
// Touches the DOM only when the state really changes, so buttons never flicker.
const setOff = (btn, off) => { off = !!off; if (btn.classList.contains('off') === off && btn.hasAttribute('aria-disabled')) return; btn.classList.toggle('off', off); btn.setAttribute('aria-disabled', off ? 'true' : 'false'); };
function renderList() {
  // Imperia keeps the scroll position: renderEmp reads it before it clears the list.
  if (world === 'emp') { ordersEl = null; renderEmp(); refresh(true); return; }
  list.innerHTML = ''; refs = []; ordersEl = null;
  if (isLayer(world)) { renderLayer(world); refresh(true); return; }
  if (tab === 'biz') renderBiz();
  if (tab === 'mgr') renderMgr();
  if (tab === 'upg') { if (upgView === 'toys') renderTreasury(); else renderUpg(); }
  if (tab === 'goals') renderGoals();
  if (tab === 'glory') renderGlory();
  refresh(true);
}
let ordersEl = null;
function renderOrders() {
  if (!ordersEl) return;
  ordersEl.innerHTML = '';
  refs = refs.filter(r => r.kind !== 'order');
  S.orders.forEach((o, k) => {
    if (!o) {
      const w = h('small');
      ordersEl.append(h('div', { class: 'order wait' }, h('div', { class: 'oe' }, '⏳'), w));
      refs.push({ kind: 'order', f: () => { w.textContent = 'Нове через ' + dur(Math.max(0, (S.orderAt[k] - now()) / 1000)); } });
      return;
    }
    const [e, t] = orderText(o);
    const fill = h('i'), cnt = h('small'), btn = h('button', { class: 'act', onclick: () => claimOrder(k, btn) }, 'Забрати');
    const card = h('div', { class: 'order' }, h('div', { class: 'oe' }, o.type === 'lvl' ? img(ART.b[o.i]) : e), h('p', null, t), h('div', { class: 'ob' }, fill), cnt, btn);
    ordersEl.append(card);
    refs.push({ kind: 'order', f: () => {
      const p = orderProgress(o), done = p >= o.need;
      setW(fill, (o.type === 'earn' ? Math.min(100, pw(p - o.need) * 100) : Math.max(0, p) / o.need * 100) + '%');
      setText(cnt, o.type === 'earn' ? `${money(p)} / ${money(o.need)}` : `${Math.max(0, Math.floor(p))} / ${o.need}`);
      card.classList.toggle('ready', done); setOff(btn, !done);
      setText(btn, done ? `+${money(incomeFor(o.reward * rewardMult()))}` : 'Забрати');
    } });
  });
}
function renderBiz() {
  list.append(h('div', { class: 'sec-h' }, '📦 Замовлення ферми'));
  ordersEl = h('div', { class: 'orders' }); list.append(ordersEl); renderOrders();
  BIZ.forEach((B, i) => {
    const icon = h('button', { class: 'icon-btn', 'aria-label': `Запустити: ${B.name}` }, img(ART.b[i]), h('span', { class: 'lvl' }));
    icon.addEventListener('click', () => { startBiz(i, icon); refresh(true); });
    const fill = h('div', { class: 'fill' }), barTxt = h('span');
    const bar = h('div', { class: 'bar', onclick: () => { startBiz(i, null); refresh(true); } }, fill, barTxt);
    const timer = h('div', { class: 'timer' });
    const buyLbl = h('span'), buyCost = h('span');
    const buy = h('button', { class: 'buy' }, buyLbl, buyCost);
    buy.addEventListener('click', () => buyBiz(i, buy));
    const msFill = h('i'), msLabel = h('div', { class: 'ms-label' }), note = h('small');
    const card = h('div', { class: 'biz' }, icon, h('div', { class: 'biz-main' },
      h('div', { class: 'biz-name' }, h('b', null, B.name), note), bar, h('div', { class: 'biz-bottom' }, timer, buy),
      h('div', { class: 'ms' }, msFill), msLabel));
    list.append(card);
    refs.push({ kind: 'biz', i, card, icon, fill, barTxt, timer, buy, buyLbl, buyCost, msFill, msLabel, note });
  });
}
function renderMgr() {
  let shown = 0;
  if (S.town) list.append(autoCard('main'));
  else if (townUnlocked() === false && (S.league || 0) >= 1) list.append(h('div', { class: 'item locked-item' }, h('div', { class: 'pic' }, img(ART.steward, 'icon')),
    h('div', null, h('h3', null, AUTO.main.n), h('p', null, `Сама купує все на фермі. З’явиться разом з Містечком у лізі «${leagueName(TOWN_LEAGUE)}».`)), h('span', { class: 'done-tag' }, '🔒')));
  MANAGERS.forEach((M, i) => {
    const owned = S.biz[i].mgr;
    if (!owned && !S.biz[i].lvl && i > 0 && !S.biz[i - 1].lvl) return;
    shown++;
    let btn;
    if (owned) btn = h('span', { class: 'done-tag' }, 'Працює ✓');
    else { btn = h('button', { class: 'act' }, money(LG(M.cost))); btn.addEventListener('click', () => hire(i, btn)); }
    list.append(h('div', { class: 'item' }, h('div', { class: 'pic' }, img(ART.m[i])),
      h('div', null, h('h3', null, `${M.name} · ${BIZ[i].e} ${BIZ[i].name}`), h('p', null, owned ? M.note : (S.biz[i].lvl ? `${M.note}. Сам запускає цикл, навіть коли тебе немає.` : `Спершу відкрий «${BIZ[i].name}».`))), btn));
    if (!owned) refs.push({ kind: 'cost', btn, cost: LG(M.cost), need: () => S.biz[i].lvl > 0 });
  });
  if (!shown) list.append(h('div', { class: 'empty' }, 'Відкрий більше бізнесів, щоб найняти менеджерів.'));
}
function upgName(U) { return U.target === -1 ? `Пастуша слава ${roman(U.tier)}` : `${UPG_NAMES[U.target]}${U.tier > 1 ? ' ' + roman(U.tier) : ''}`; }
// ---- Upgrade lists: best-value tag and «Купити всі доступні» ----
// Income an upgrade adds per second, in log form: (mult − 1) × what its target earns now.
const bizIncL = i => S.biz[i].lvl && S.biz[i].mgr ? revenue(i) - Math.log10(cycleTime(i)) : ZERO;
const lBizIncL = (k, i) => { const b = LD[k].st().biz[i]; return b.lvl && b.mgr ? lRevenue(k, i) - Math.log10(lCycle(k, i)) : ZERO; };
// The item that adds the most income per hryvnia gets the tag; tap upgrades have no gain value and are skipped.
function markBest(items) {
  let best = null;
  for (const it of items) if (it.gain != null && has(it.gain) && (!best || it.gain - it.cost > best.gain - best.cost)) best = it;
  if (best) best.best = true;
}
function upgRow(it, fmt) {
  const btn = h('button', { class: 'act' }, fmt(it.cost));
  btn.addEventListener('click', () => it.buy(btn));
  const name = h('h3', null, it.name);
  if (it.best) name.append(' ', h('span', { class: 'best-tag' }, 'Найвигідніше'));
  return [h('div', { class: 'item' + (it.best ? ' best' : '') }, h('div', { class: 'pic' }, it.e), h('div', null, name, h('p', null, it.text)), btn), btn];
}
// How many of the cheapest-first list the wallet covers together.
function bulkCount(items, have) {
  let sum = ZERO, n = 0;
  for (const it of items) { if (it.own && it.own()) continue; const s2 = ladd(sum, it.cost); if (s2 > have + 1e-9) break; sum = s2; n++; }
  return n;
}
// Sticky bar under the list: one tap buys everything affordable, cheapest first, with one summary burst.
function bulkBar(k, items, have) {
  const btn = h('button', { class: 'act wide bulk-btn' });
  btn.addEventListener('click', () => {
    const left = items.filter(it => !(it.own && it.own())), n = bulkCount(left, have());
    if (!n) return deny(btn);
    const before = incL(k);
    let got = 0;
    for (const it of left.slice(0, n)) if (it.buy(null, true)) got++;
    if (!got) return;
    if (k === 'main') lastBuyAt = now();
    renderList(); save();
    const title = `Куплено ${got} ${plural(got, 'покращення', 'покращення', 'покращень')}`;
    if (MK_W[k]) burst(k, before, title); else { sfx.buy(); buzz(22); toast(`⬆️ ${title}`); }
  });
  const bar = h('div', { class: 'bulk-bar' }, btn), fmt = k === 'main' ? money : c => lMoney(k, c);
  refs.push({ kind: 'fn', f: () => {
    const n = bulkCount(items, have());
    setText(btn, n ? `⬆️ Купити всі доступні (${n})` : `Найдешевше: ${fmt(items[0].cost)}`);
    setOff(btn, !n);
    // Nothing to buy: the bar stops floating over the list and waits at its end.
    if (bar.classList.contains('idle') !== !n) bar.classList.toggle('idle', !n);
  } });
  return bar;
}
function renderUpg() {
  const items = [];
  items.push({ cost: tapLc(S.tap), e: '🦴', name: 'Смачніші кісточки' + (S.tap ? ' ' + roman(S.tap + 1) : ''), text: `Тап ×2 (зараз ${money(lTapMult() + lGlobal())} + 4% доходу/с)`, buy: (btn, bulk) => buyTap(btn, bulk) });
  openUpg(14).forEach(u => {
    const U = upgAt(u);
    items.push({ cost: U.lc, gain: Math.log10(U.mult - 1) + (U.target === -1 ? perSec() : bizIncL(U.target)), e: U.target === -1 ? '🌟' : img(ART.b[U.target], 'icon'), name: upgName(U), text: `${U.target === -1 ? 'Усі бізнеси' : BIZ[U.target].name}: прибуток ×${U.mult}`, buy: (btn, bulk) => buyUpg(u, btn, bulk), own: () => S.upg.includes(u) });
  });
  const shown = items.sort((a, b) => a.cost - b.cost).slice(0, 14);
  markBest(shown);
  shown.forEach(it => {
    const [row, btn] = upgRow(it, money);
    list.append(row);
    refs.push({ kind: 'cost', btn, cost: it.cost });
  });
  if (shown.length) list.append(bulkBar('main', shown, () => S.money));
  else list.append(h('div', { class: 'empty' }, 'Усі покращення куплено. Ти легенда пасовищ!'));
}
function walletEl() {
  const b = h('b'), p = h('b');
  refs.push({ kind: 'fn', f: () => { b.textContent = num(S.balls); p.textContent = num(S.plat); } });
  return h('div', { class: 'wallet' }, h('span', null, img(ART.ball), b), h('span', null, img(ART.plat), p));
}
function buyItem(kind, X, btn) {
  const lvMap = kind === 'toy' ? S.toyLv : S.platLv, wal = kind === 'toy' ? 'balls' : 'plat';
  const l = lvMap[X.id] || 0, c = itemCost(X, l);
  if (c == null || (X.need && !X.need())) return;
  if (S[wal] < c) return deny(btn);
  S[wal] -= c; lvMap[X.id] = l + 1;
  celebrate(`${kind === 'toy' ? '🎾' : ''} ${X.n}${l ? ' ' + roman(l + 1) : ''}: ${lvTitle(X, l + 1, X.d)}`, 'fanfare');
  renderList(); updateSceneBtns(); save();
}
function itemRow(kind, X) {
  const l = (kind === 'toy' ? S.toyLv : S.platLv)[X.id] || 0, c = itemCost(X, l), locked = X.need && !X.need();
  const pic = kind === 'toy' ? (X.art === 'ball' ? ART.ball : ART.toy[X.art]) : ART.plat;
  let btn;
  if (locked) btn = h('span', { class: 'done-tag' }, '🔒');
  else if (c == null) btn = h('span', { class: 'done-tag' }, 'Макс ✓');
  else {
    btn = h('button', { class: 'act ' + (kind === 'toy' ? 'ball' : 'plat') }, img(kind === 'toy' ? ART.ball : ART.plat), num(c));
    btn.addEventListener('click', () => buyItem(kind, X, btn));
    refs.push({ kind: 'cost', btn, cost: c, have: () => kind === 'toy' ? S.balls : S.plat });
  }
  const desc = locked ? `${X.d(1)}. ${X.lock || 'Ще закрито'}.` : mastTxt(X, l, X.d) || (l ? `Зараз: ${X.d(l)}.${c != null ? ` Далі: ${X.d(l + 1)}.` : ''}` : X.d(1));
  return h('div', { class: 'item' + (locked ? ' locked-item' : '') }, h('div', { class: 'pic' }, img(pic, 'icon')),
    h('div', null, h('h3', null, X.n + (l ? ' ' + roman(l) : '')), h('p', null, desc)), btn);
}
function renderTreasury() {
  list.append(h('div', { class: 'card' }, walletEl(),
    h('p', { style: 'margin:0;font-size:13px;color:var(--dim)' }, 'М’ячики дають події, досягнення, скриня дня, виставка тижня, «Прорив», золоті вівці, Містечко й Фабрика. Платинові вівці — рідкісні: золоті вівці, старші нагороди подій, Фабрика. Кожну річ можна прокачувати рівнями, і вони лишаються назавжди, навіть після перезапуску.')));
  list.append(h('div', { class: 'sec-h' }, '🎾 Іграшки'));
  TOYS.forEach(T => list.append(itemRow('toy', T)));
  list.append(h('div', { class: 'sec-h' }, ' Платинові дива'));
  PLATS.forEach(P => list.append(itemRow('plat', P)));
}
// Every link between the worlds. [from, via, to, name, what it does, value, shown when]
const LINKS = [
  ['🏡', '', '🏘', 'Вовна', 'дохід ферми живить Містечко', () => Math.log10(woolMult()), () => !!S.town],
  ['🏘', '', '🏡', 'Репутація', 'Містечко множить прибуток ферми', lRep, () => !!S.town],
  ['🏭', '', '🏘', 'Товари', 'Фабрика множить Містечко', lGoods, () => !!S.fab],
  ['🏘', '📜', '🏭', 'Замовлення', 'рівні Містечка множать Фабрику', () => Math.log10(ordersMult()), () => !!S.fab],
  ['🏭', '⚙️', '🏡', 'Техніка', 'Фабрика множить тапи ферми', lTech, () => !!S.fab],
  ['🏭', '📦', '', 'Вантажі', 'рівні Фабрики множать Порт', () => Math.log10(cargoMult()), () => !!S.port],
  ['', '', '🌍', 'Експорт', 'Порт множить Ферму, Містечко й Фабрику', lExport, () => !!S.port],
  ['', '💰', '', 'Гранти', 'рівні Порту множать Лабораторію', () => Math.log10(fundMult()), () => !!S.lab],
  ['', '💡', '🏡', 'Наука', 'Лабораторія множить прибуток ферми', lSci, () => !!S.lab]
];
function linksCard() {
  const rows = LINKS.filter(r => r[6]());
  const vals = rows.map(() => h('b'));
  refs.push({ kind: 'fn', f: () => rows.forEach((r, j) => { setText(vals[j], '×' + numL(r[5]())); }) });
  const next = WORLD_NAV.find(W => W.k !== 'main' && !LD[W.k].st());
  return h('div', { class: 'card links' }, h('div', { class: 'links-h' }, '🔗 Зв’язки'),
    rows.map((r, j) => h('div', { class: 'link-row' }, h('span', { class: 'lk-flow' }, r[0], '→', r[1], '→', r[2]), h('div', null, h('b', null, r[3]), h('small', null, r[4])), vals[j])),
    next ? h('small', { class: 'links-tip' }, `🔒 ${next.lock()} — і з’являться нові зв’язки.`) : null);
}
function autoCard(k) {
  const A = AUTO[k], lv = autoLv(k), c = autoCost(k), pay = LD[A.pay], where = AUTO_WHERE[k];
  const st = h('small'), tog = h('button', { class: 'btn-ghost auto-tog' });
  tog.addEventListener('click', () => { S.auto[k].on = !S.auto[k].on; sfx.tick(); renderList(); save(); });
  tog.textContent = S.auto[k].on ? 'Пауза' : 'Увімкнути';
  st.textContent = lv ? `${S.auto[k].on ? 'Працює' : 'На паузі'} · ${num(autoRateOf(k))} покупки/с · купує найдешевше: рівні до ×2, бізнеси, менеджерів і покращення` : `Сам${A.done === 'стала' ? 'а' : ''} купує все: ${where[0]}, поки ти займаєшся іншим.`;
  let btn = null;
  if (c != null) {
    btn = h('button', { class: 'act' }, (lv ? 'Підвищити · ' : 'Найняти · ') + autoPrice(k));
    btn.addEventListener('click', () => buyAuto(k, btn));
    if (lv) refsCost(btn, () => autoCan(k)); else refs.push({ kind: 'cost', btn, cost: c, have: () => pay.st() ? pay.st().money : ZERO });
  }
  return h('div', { class: 'item auto-card' }, h('div', { class: 'pic' }, img(AUTO_ART[k](), 'icon')),
    h('div', null, h('h3', null, `${A.n}${lv ? ' ' + roman(lv) : ''}`), h('p', null, `Керує за тебе: ${where[0]}`), st),
    h('div', { class: 'auto-acts' }, btn || h('span', { class: 'done-tag' }, 'Макс ✓'), lv ? tog : null));
}
