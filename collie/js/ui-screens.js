'use strict';
// ================= UI SCREENS: Світ, Розвиток, Цілі, Імперія, Слава =================
// Each screen: sig() = what rows exist (rebuild when it changes), draw() = the nodes. Numbers follow through uiLive().
const upgName = U => U.target === -1 ? `Пастуша слава ${roman(U.tier)}` : `${UPG_NAMES[U.target]}${U.tier > 1 ? ' ' + roman(U.tier) : ''}`;
const uiPic = (src, e) => h('div', { class: 'pic' }, src ? uiImg(src, 'icon') : e);
const uiImg = (src, cls) => { const i = img(src, cls); i.decoding = 'sync'; return i; };
const uiH = (t, extra) => h('div', { class: 'sec-h' }, t, extra || null);
const uiLv = l => l ? ' ' + roman(l) : '';

// ---- One face for the farm and the other worlds ----
function uiW(k) {
  if (k === 'main') return {
    n: BIZ.length, b: i => S.biz[i], name: i => BIZ[i].name, art: i => ART.b[i], rev: revenue, cyc: cycleTime, have: () => S.money,
    cnt: buyCount, cost: costFor, buy: buyBiz, mgr: i => MANAGERS[i].name, mc: i => LG(MANAGERS[i].cost), hire, start: startBiz, first: i => BIZ[i].lr + lProfit(i)
  };
  const D = LD[k], b = i => D.st().biz[i];
  return {
    n: D.biz.length, b, name: i => D.names()[i], art: i => D.art(i), rev: i => lRevenue(k, i), cyc: i => lCycle(k, i), have: () => D.st().money,
    cnt: i => lBuyCount(k, i), cost: (i, n) => lCostFor(k, i, n), buy: (i, el) => lBuy(k, i, el), mgr: i => D.mgrs()[i], mc: i => lMgrCost(k, i), hire: (i, el) => lHire(k, i, el),
    start: (i, el) => { const x = b(i); if (!x.lvl) return deny(el); if (!x.running && !x.mgr) { x.running = true; x.prog = 0; track('starts'); sfx.tick(); buzz(6); } },
    first: i => D.biz[i].lr + lUpgL(k, i) + D.mult()
  };
}
// Businesses shown: the open ones and the next closed one.
const uiBizN = k => { const W = uiW(k); let n = 0; while (n < W.n && W.b(n).lvl) n++; return Math.min(W.n, n + 1); };

// The one purchase worth making now: it alone is yellow. A new business, then a manager, then the best payback.
let uiTopM = null, uiTopAt = 0, uiTopK = '';
function uiTopBuy(W) {
  const t = performance.now(), key = world + buyN + S.resets; if (key === uiTopK && t - uiTopAt < 900) return uiTopM;
  uiTopK = key; uiTopAt = t; const have = W.have(); let hire = null, best = null, bv = Infinity;
  for (let i = 0; i < W.n; i++) {
    const b = W.b(i); if (!b.lvl) return uiTopM = W.cost(i, 1) <= have ? 'b' + i : hire || best;
    if (!b.mgr) { if (!hire && W.mc(i) <= have) hire = 'p' + i; if (i) continue; }
    const n = W.cnt(i), c = W.cost(i, n), v = c - W.rev(i) + Math.log10(W.cyc(i)) - Math.log10(n / b.lvl);
    if (c <= have && v < bv) { bv = v; best = 'b' + i; }
  }
  return uiTopM = hire || best;
}

function uiBizRow(W, i) {
  const b0 = W.b(i), open = b0.lvl > 0, needMgr = open && !b0.mgr;
  const lvl = h('span', { class: 'lvl' }), fill = h('div', { class: 'fill' }), txt = h('span'), ms = h('i');
  const icon = h('button', { class: 'icon-btn', 'aria-label': (needMgr ? 'Запустити: ' : '') + W.name(i) }, uiImg(W.art(i)), open ? lvl : null);
  icon.addEventListener('click', () => { if (W.b(i).mgr) { replay(icon, 'ping'); return; } W.start(i, icon); refresh(true); });
  const bL = h('span', { class: 'bl' }), bC = h('span', { class: 'bc' }), buy = h('button', { class: 'buy' }, bL, bC);
  buy.addEventListener('click', () => { W.buy(i, buy); renderList(); });
  let paw = null;
  if (needMgr) {
    paw = h('button', { class: 'act paw', 'aria-label': `Найняти: ${W.mgr(i)}, ${money(W.mc(i))}`, title: `Найняти: ${W.mgr(i)}` }, h('small', null, 'Найняти'), h('span', { class: 'bc' }, money(W.mc(i))));
    paw.addEventListener('click', () => { if (W.have() < W.mc(i)) { deny(paw); toast(`🐕 ${W.mgr(i)} коштує ${money(W.mc(i))}. Цей собака сам керуватиме бізнесом, навіть коли тебе немає`); return; } W.hire(i, paw); renderList(); });
    uiLive(() => { const off = W.have() < W.mc(i); setOff(paw, off); setCls(paw, 'prime', !off && uiTopBuy(W) === 'p' + i); });
  }
  const row = h('div', { class: 'biz' + (open ? '' : ' locked') + (paw ? ' has-paw' : ''), 'data-i': i }, icon,
    h('div', { class: 'biz-main' }, h('b', { class: 'bn' }, W.name(i)), h('div', { class: 'bar' }, open ? fill : null, txt), open ? h('div', { class: 'ms' }, ms) : null), paw, buy);
  if (needMgr) row.querySelector('.biz-main').addEventListener('click', () => icon.click()); // the name and the bar start it too
  const fast = () => { const b = W.b(i); return b.mgr && W.cyc(i) < 0.25; };
  let isF = false;
  if (open) uiBars.push(() => { if (!isF) { const b = W.b(i), v = `scaleX(${Math.min(1, b.prog).toFixed(3)})`; if (fill.__s !== v) { fill.__s = v; fill.style.transform = v; } } });
  uiLive(() => {
    const b = W.b(i), n = W.cnt(i), c = W.cost(i, n);
    if (open) {
      isF = fast(); setCls(fill, 'fast', isF); if (isF) { fill.__s = ''; fill.style.transform = ''; }
      const idle = !b.mgr && !b.running, hint = idle && !S.resets && S.stats.starts < 3;
      setCls(icon, 'ready', idle); setCls(row, 'hint', hint);
      setText(lvl, b.lvl);
      const ct = W.cyc(i);
      setText(txt, hint ? '👈 Тисни: ' + money(W.rev(i)) : b.mgr ? `${money(W.rev(i) - Math.log10(ct))}/с` : b.running ? `${money(W.rev(i))} · ${dur((1 - b.prog) * ct)}` : `${money(W.rev(i))} за ${dur(ct)}`);
      const next = nextMs(b.lvl), prev = b.lvl < 2000 ? S.oldMs ? next - 25 : MILESTONES[msCount(b.lvl) - 1] || 0 : 2000 + 100 * deep(b.lvl);
      setW(ms, uiPct((b.lvl - prev) / (next - prev)));
      const t = `Ще ${levelsW(next - b.lvl)}, і бізнес ${b.lvl < 2000 ? 'працюватиме вдвічі швидше' : 'зароблятиме вдвічі більше'}`; if (ms.parentNode.title !== t) ms.parentNode.title = t;
    } else setText(txt, `${money(W.first(i))} за ${dur(W.cyc(i))}`);
    setText(bL, open ? `+${levelsW(n)}` : 'Відкрити'); setText(bC, money(c)); setOff(buy, W.have() < c); setCls(buy, 'prime', W.have() >= c && uiTopBuy(W) === 'b' + i);
  });
  return row;
}

// ---- Orders: one slim strip; tap a chip to claim it or to read it ----
const uiOrdersOn = () => uiReveal('orders', S.resets > 0 || S.stats.taps >= 30);
function uiOrders() {
  const box = h('div', { class: 'ord' });
  S.orders.forEach((o, k) => {
    if (!o) { const w = h('span'); box.append(h('div', { class: 'od wait' }, h('span', { class: 'e' }, '⏳'), w)); uiLive(() => setText(w, dur(Math.max(0, (S.orderAt[k] - now()) / 1000)))); return; }
    const [e, t, cap] = orderText(o), fill = h('i'), s = h('span'), done = () => orderProgress(o) >= o.need;
    const b = h('button', { class: 'od', title: t }, fill, h('span', { class: 'e' }, o.type === 'lvl' ? uiImg(ART.b[o.i]) : e), h('span', { class: 'od-t' }, h('small', null, cap), s));
    b.addEventListener('click', () => { if (done()) { claimOrder(k, b); renderList(); } else { sfx.tick(); toast(`📦 Замовлення: ${t}. Нагорода: ${money(incomeFor(o.reward * rewardMult()))} і зірка`); } });
    uiLive(() => {
      const p = orderProgress(o), d = p >= o.need; setCls(b, 'ready', d);
      const part = o.type === 'earn' ? pw(p - o.need) : Math.max(0, p) / o.need;
      setW(fill, d ? '0%' : uiPct(part));
      const s2 = d ? 'Забрати' : o.type === 'earn' ? Math.floor(part * 100) + '%' : `${num(Math.max(0, Math.floor(p)))} з ${num(o.need)}`;
      setText(s, s2); const a = `Замовлення: ${t}. ${s2}`; if (b.getAttribute('aria-label') !== a) b.setAttribute('aria-label', a);
    });
    box.append(b);
  });
  return box;
}
// The other worlds: the next world reward in the same slim place.
function uiTier(k) {
  const D = LD[k], L = D.st(), bar = h('i');
  uiLive(() => { const T = D.tier(L.tier), P = L.tier ? D.tier(L.tier - 1).p : 0; setW(bar, uiPct(!T ? 1 : k === 'ev' ? pw(L.total - T.p) : (Math.max(0, L.total) - P) / Math.max(1e-9, T.p - P))); });
  return h('div', { class: 'tier' }, uiTxt('span', () => { const T = D.tier(L.tier); return T ? `Наступна нагорода: ${resWords(T.r)}` : 'Усі нагороди зібрано'; }),
    uiTxt('b', () => { const T = D.tier(L.tier); return T ? `${money(L.total)} з ${money(T.p)}` : ''; }), h('div', { class: 'gb' }, bar));
}

// ---- Upgrades ----
const uiBizInc = (k, i) => { const W = uiW(k), b = W.b(i); return b.lvl && b.mgr ? W.rev(i) - Math.log10(W.cyc(i)) : ZERO; };
const UPG_WORDS = { town: ['Ярмарок у Містечку', 'Наплив гостей'], fab: ['Нова лінія конвеєра', 'Модернізація'], port: ['Сезон навігації', 'Новий маршрут'], lab: ['Науковий прорив', 'Нова методика'], ev: ['Велике свято', 'Сезонний розпал'] };
function uiUpgItems(k) {
  const W = uiW(k), items = [], inc = incL(k);
  const push = (id, U, nm, buy) => items.push({ id, cost: U.lc, gain: Math.log10(U.mult - 1) + (U.target === -1 ? inc : uiBizInc(k, U.target)), src: U.target === -1 ? null : W.art(U.target), e: '🌟', name: nm, text: U.target === -1 ? `Усі бізнеси заробляють ${times(U.mult)} більше` : `${W.name(U.target)}: дохід більший ${times(U.mult)}`, buy });
  if (k === 'main') {
    items.push({ id: 'tap' + S.tap, cost: tapLc(S.tap), e: '🦴', name: 'Смачніші кісточки' + uiLv(S.tap), text: 'Кожен дотик до собаки дає вдвічі більше', buy: (b, bulk) => buyTap(b, bulk) });
    openUpg(12).forEach(u => push(u, upgAt(u), upgName(upgAt(u)), (b, bulk) => buyUpg(u, b, bulk)));
  } else lOpenUpg(k, 8).forEach(u => { const U = lUpgAt(k, u), w = UPG_WORDS[k]; push(u, U, U.target === -1 ? w[0] : w[1], (b, bulk) => lBuyUpg(k, u, b, bulk)); });
  items.sort((a, b) => a.cost - b.cost);
  let best = null; for (const x of items) if (x.gain != null && has(x.gain) && (!best || x.gain - x.cost > best.gain - best.cost)) best = x;
  if (best) best.best = true;
  return items.slice(0, 12);
}
// How many of the cheapest-first list the till covers together.
function uiCanBuy(items, have) { let s = ZERO, n = 0; for (const x of items) { const t = ladd(s, x.cost); if (t > have + 1e-9) break; s = t; n++; } return n; }
function uiUpgList(k) {
  const items = uiUpgItems(k), have = uiW(k).have;
  if (!items.length) return [uiH('Покращення'), h('div', { class: 'empty' }, 'Усі покращення цього світу куплено!')];
  const all = h('button', { class: 'act wide prime' }), bar = h('div', { class: 'bulk-bar' }, all);
  all.addEventListener('click', () => {
    const n = uiCanBuy(items, have()); if (!n) return deny(all);
    const before = incL(k); let got = 0; for (const x of items.slice(0, n)) if (x.buy(null, true)) got++;
    if (!got) return;
    renderList(); save(); const t = `Куплено ${got} ${plural(got, 'покращення', 'покращення', 'покращень')}`;
    if (MK_W[k]) burst(k, before, t); else { sfx.buy(); toast('⬆️ ' + t); }
  });
  uiLive(() => { const n = uiCanBuy(items, have()); setText(all, n ? `Купити всі доступні (${n})` : `Найдешевше коштує ${money(items[0].cost)}`); setOff(all, !n); setCls(bar, 'idle', !n); });
  return [uiH('Покращення'), ...items.map(x => h('div', { class: 'item slim' + (x.best ? ' best' : '') }, uiPic(x.src, x.e),
    h('div', null, h('h3', null, x.name), h('p', null, x.text, x.best ? h('span', { class: 'best-tag' }, 'Найвигідніше') : null)),
    uiAct('', b => { x.buy(b); renderList(); }, () => have() >= x.cost, money(x.cost)))), bar];
}

// ---- Head manager of a world ----
function uiHead(k) {
  const A = AUTO[k]; if (!A) return null;
  if (!A.open()) return S.resets > 0 ? h('div', { class: 'item slim locked-item' }, uiPic(AUTO_ART[k]()), h('div', null, h('h3', null, A.n), h('p', null, A.lock())), h('span', { class: 'done-tag' }, '🔒')) : null;
  const tog = h('button', { class: 'btn-ghost' }, '');
  tog.addEventListener('click', () => { S.auto[k].on = !S.auto[k].on; sfx.tick(); refresh(true); save(); });
  uiLive(() => { setHid(tog, !autoLv(k)); setText(tog, S.auto[k].on ? 'Пауза' : 'Увімкнути'); });
  const pay = uiAct('', b => { buyAuto(k, b); refresh(true); }, () => S.stars >= autoStar(k), uiTxt('span', () => `${autoLv(k) ? 'Підвищити' : 'Найняти'}: ${num(autoStar(k))}⭐`));
  return h('div', { class: 'item head' }, uiPic(AUTO_ART[k]()), h('div', null, uiTxt('h3', () => A.n + uiLv(autoLv(k))),
    uiTxt('p', () => autoLv(k) ? `${S.auto[k].on ? '' : 'Зараз на паузі. '}Завдяки цій роботі світ заробляє ${timesL(lAuto(k))} більше` : 'Купує все замість тебе, а світ заробляє більше')),
    h('div', { class: 'head-acts' }, pay, tog));
}
function uiResearch() {
  return [uiH('Дослідження'), ...RESEARCH.map(R => h('div', { class: 'item slim' }, uiPic(null, R.e), h('div', null, uiTxt('h3', () => R.n + uiLv(resLv(R.id))),
    uiTxt('p', () => { const l = resLv(R.id), v = x => numL(x * L2); return l ? `Збільшує ${R.d.replace('сила', 'силу')}: зараз у ${v(l)}, далі у ${v(l + 1)} раза` : `Збільшує ${R.d} вдвічі`; })),
  uiAct('', b => uiBuyRes(R, b), () => S.lab.money >= resCost(R, resLv(R.id)), uiTxt('span', () => money(resCost(R, resLv(R.id)))))))];
}
function uiBuyRes(R, btn) {
  const l = resLv(R.id), c = resCost(R, l); if (S.lab.money < c) return deny(btn);
  S.lab.money = lsub(S.lab.money, c); S.lab.res[R.id] = l + 1; sfx.buy(); buzz(22); pop(btn, `${R.d}: вдвічі більше`); renderList(); save();
}
// Every link between the worlds: [from, to, what it does, value (log), shown when]
const UI_LINKS = [
  ['main', 'town', 'Ферма допомагає Містечку', () => Math.log10(woolMult()), 'town'], ['town', 'main', 'Містечко допомагає Фермі', () => lRep(), 'town'],
  ['fab', 'town', 'Фабрика допомагає Містечку', () => lGoods(), 'fab'], ['town', 'fab', 'Містечко допомагає Фабриці', () => Math.log10(ordersMult()), 'fab'],
  ['fab', 'main', 'Фабрика робить дотики сильнішими', () => lTech(), 'fab'], ['fab', 'port', 'Фабрика допомагає Порту', () => Math.log10(cargoMult()), 'port'],
  ['port', 'main', 'Порт допомагає Фермі, Містечку й Фабриці', () => lExport(), 'port'], ['port', 'lab', 'Порт допомагає Лабораторії', () => Math.log10(fundMult()), 'lab'],
  ['lab', 'main', 'Лабораторія допомагає Фермі', () => lSci(), 'lab']
];
function uiLinks(k) {
  const R = UI_LINKS.filter(r => (r[0] === k || r[1] === k) && uiHasWorld(r[4])); if (!R.length) return null;
  return uiFold('links', '🔗 Як світи допомагають одне одному', ...R.map(r => h('div', { class: 'kv' }, h('span', null, `${MK_W[r[0]].e} → ${MK_W[r[1]].e} `, r[2]), uiTxt('b', () => 'дохід ×' + numL(r[3]())))));
}

// ---- Goals ----
const uiTasks = () => S.daily && Array.isArray(S.daily.ids) && typeof DAILY !== 'undefined' ? S.daily.ids.map((id, j) => ({ D: DAILY[id], j })) : [];
const uiChestReady = () => dailyReady();
function uiNowCard() {
  const ch = S.story.ch, C = STORY[ch], G = C && C.g;
  if (!G) {
    const g = nearestGoal(); if (!g) return null;
    const bar = h('i'); uiLive(() => setW(bar, uiPct(pw(S.money - g.cost))));
    return h('div', { class: 'card now' }, h('small', { class: 'k' }, 'Зараз'), h('b', { class: 'now-t' }, g.t), h('p', null, `Навіщо: ${g.s}. Коштує ${money(g.cost)}`), h('div', { class: 'gb' }, bar), h('button', { class: 'act wide prime', onclick: () => { if (world !== 'main') switchWorld('main'); setTab('biz'); } }, 'До ферми'));
  }
  const bar = h('i'); uiLive(() => setW(bar, uiPct(uiTry(G.p, 0))));
  return h('div', { class: 'card now' }, h('button', { class: 'now-h', 'aria-label': 'Відкрити історію', onclick: () => { sfx.tick(); openChronicle(); } }, h('small', { class: 'k' }, `Розділ ${chNum(ch)}: «${C.n}»`), h('span', null, 'Уся історія ›')),
    h('b', { class: 'now-t' }, G.t), uiTxt('p', () => uiTry(G.s, '')), h('div', { class: 'gb' }, bar), h('button', { class: 'act wide prime', onclick: () => { sfx.tick(); G.go(); } }, 'Показати де'));
}
function uiDaily() {
  const st = S.streak, T = uiTasks(), d = S.daily, today = dayNum();
  const chest = uiAct('wide prime', b => { claimDaily(b); renderList(); }, uiChestReady, uiTxt('span', () => S.daily.claimed ? 'Відкрито. Нова скриня завтра' : uiChestReady() ? '🎁 Відкрити скриню' : T.length ? 'Виконай будь-які 2 завдання, щоб відкрити' : 'З’явиться, коли відкриєш третій бізнес'));
  return h('div', { class: 'card' }, h('div', { class: 'card-h' }, h('b', null, '🎁 Скриня дня'), h('span', { class: 'tagc', title: 'Що більше днів поспіль, то більший дохід' }, st.count ? `Днів поспіль: ${st.count}. Дохід +${Math.min(st.count, 10) * 3}%` : 'Відкривай щодня')),
    ...T.map(t => { const fill = h('i'); uiLive(() => setW(fill, uiPct(d.prog[t.j] / t.D.n))); return h('div', { class: 'ch' }, h('div', { class: 'ce' }, t.D.e), h('div', null, h('b', null, t.D.t), h('div', { class: 'ob' }, fill)), uiTxt('small', () => `${Math.floor(d.prog[t.j])}/${t.D.n}`)); }),
    h('div', { class: 'days', 'aria-hidden': 'true' }, Array.from({ length: 7 }, (_, i) => h('i', { class: (st.days || []).includes(today - 6 + i) ? 'on' : '' }))), chest,
    T.length ? uiTxt('p', () => d.extra ? 'Усі три завдання виконано, смаколик уже в тебе' : 'За третє завдання отримаєш ще 1 смаколик') : null);
}
function uiEvent() {
  if (!evUnlocked()) return null; ensureEv();
  const W = curW(), E = S.ev;
  return h('div', { class: 'card' }, h('div', { class: 'card-h' }, h('b', null, `${W.e} ${W.name}`), h('span', { class: 'tagc' }, uiTxt('span', () => 'ще ' + durPill(Math.max(0, (evEndMs() - now()) / 1000))))),
    h('div', { class: 'track' }, EV_TIERS.map((T, j) => { const c = h('div', null, h('b', null, resText(evGift(T.r))), h('small', null, money(LG(T.p)))); uiLive(() => { setCls(c, 'on', E.tier > j); setCls(c, 'cur', E.tier === j); }); return c; })),
    uiTxt('p', () => { const T = EV_TIERS[E.tier]; return T ? `До наступної нагороди зароблено ${money(E.total)} з ${money(LG(T.p))}` : 'Усі нагороди події зібрано'; }),
    h('p', null, h('b', null, `${evRule().e} Правило цієї події: `), evRule().t),
    h('button', { class: 'btn-ghost', onclick: () => { switchWorld('ev'); setTab('biz'); } }, 'Перейти до події'));
}
function uiAch() {
  return uiFold('ach', uiTxt('span', () => `Досягнення: ${S.ach.length} з ${ACH.length}. Дохід +${S.ach.length * 2}%`),
    h('div', { class: 'ach' }, ACH.map(a => { const c = h('div', { title: a.d }, h('span', null, a.e), a.n, h('br'), h('small', null, a.d)); uiLive(() => setCls(c, 'on', S.ach.includes(a.id))); return c; })));
}

// ---- Empire ----
const uiNews = () => { const t = now(); return S.mk.news.filter(n => (n.deal || n.fix) && !n.done && n.until > t); };
function uiNewsCards() {
  return uiNews().map(n => h('div', { class: 'card news' + (n.bad ? ' bad' : '') }, h('p', null, n.t),
    h('div', { class: 'news-b' }, uiTxt('small', () => 'ще ' + mmss(n.until - now())), uiAct('prime', b => { n.deal ? takeDeal(n, b) : fixNews(n, b); renderList(); }, () => S.stars >= (n.deal ? n.deal.c : FIX_C), n.deal ? `Погодитись: ${n.deal.c}⭐` : `${n.riv ? 'Відігнати' : 'Виправити'}: ${FIX_C}⭐`))));
}
// Of all the ⭐ buttons only the cheapest lasting one is yellow, and none while a deal waits for an answer.
let uiEmpB = [];
function uiEmpTop() { const B = uiEmpB, any = uiNews().length; let m = null, c = Infinity; for (const [b, f] of B) { const v = f(); if (v < c) { c = v; m = b; } } B.forEach(([b]) => setCls(b, 'prime', !any && b === m && S.stars >= c)); }
function uiEmpRow(k) {
  const W = MK_W[k], pic = k === 'main' ? ART.b[0] : k === 'town' ? ART.town[0] : k === 'fab' ? ART.fab[1] : k === 'port' ? ART.port[2] : ART.lab[0], A = AUTO[k];
  const act = (e, top, cost, on, ok, label, price) => { const b = uiAct('duo', on, ok, h('span', { class: 'dt' }, e, ' ', top), cost); b.setAttribute('aria-label', label); if (price) uiEmpB.push([b, price]); return b; };
  const hot = () => S.mk.ev.find(e => e.k === k && e.hype && e.until > now());
  return h('div', { class: 'card emp-w' }, h('button', { class: 'emp-h', 'aria-label': 'Перейти: ' + W.n, onclick: () => { switchWorld(k); setTab('biz'); } }, uiImg(pic), h('b', null, W.n), uiTxt('span', () => `+${money(incL(k))}/с`, 'inc'), h('span', { class: 'go' }, '›')),
    h('div', { class: 'emp-a' },
      A.open() ? act('🐕', uiTxt('span', () => 'Управитель'), uiTxt('b', () => num(autoStar(k)) + '⭐'), b => { buyAuto(k, b); refresh(true); }, () => S.stars >= autoStar(k), 'Управитель: ' + A.n, () => autoStar(k)) : h('div', { class: 'duo off lockd' }, h('span', { class: 'dt' }, '🐕 Управитель'), h('b', null, '🔒')),
      act('🛣', uiTxt('span', () => routeLv(k) ? 'Дорога ' + routeLv(k) : 'Дорога'), uiTxt('b', () => `${num(routeCost(routeLv(k)))}⭐`), b => { buyRoute(k, b); refresh(true); }, () => S.stars >= routeCost(routeLv(k)), 'Дорога: світ назавжди заробляє втричі більше', () => routeCost(routeLv(k))),
      act('🔥', uiTxt('span', () => hot() ? mmss(hot().until - now()) : 'Ажіотаж'), h('b', null, `${HYPE_C}⭐`), b => { hype(k, b); refresh(true); }, () => S.stars >= HYPE_C, `Ажіотаж: 3 хвилини світ заробляє ${times(HYPE_X)} більше`)));
}
// The chapter of the week: who is strong now, how many points are collected and what they give.
function uiWeek() {
  const d = dayNum(), R = weekRival(d), C = WEEK_CH[R.id], left = 7 - weekDay(d), n = S.wi.week && S.wi.week.k === weekOf(d) ? weekSum() : 0, max = WEEK_PTS[2], next = WEEK_PTS.findIndex(p => n < p), D = S.wi.decree, live = D && d < D.to && DECREES.find(x => x.id === D.id);
  const bar = h('div', { class: 'gb' }, h('i', { style: `width:${Math.min(100, n / max * 100)}%` })), days = x => `${x} ${plural(x, 'день', 'дні', 'днів')}`;
  return [h('div', { class: 'wk' }, h('div', { class: 'card-h' }, h('b', null, `${R.e} Глава тижня: «${C.n}»`), h('span', { class: 'tagc' }, left > 1 ? `ще ${days(left)}` : 'останній день')),
    h('p', null, `${C.t} Цього тижня суперник збирає голоси швидше.`), bar,
    h('p', null, next < 0 ? `У тебе ${n} ${plural(n, 'бал', 'бали', 'балів')}. У понеділок отримаєш ${starsW(WEEK_ST[2])} і видаси указ.`
      : `У тебе ${n} ${plural(n, 'бал', 'бали', 'балів')}. Збери ${WEEK_PTS[next]}, і в понеділок отримаєш ${starsW(WEEK_ST[next])}${next === 2 ? ' і право видати указ' : ''}.`),
    live ? h('p', null, h('b', null, `${live.e} Діє указ «${live.n}»: `), `${live.t.charAt(0).toLowerCase()}${live.t.slice(1)}. Ще ${days(D.to - d)}.`) : null),
    S.wi.pick ? h('div', { class: 'wk' }, h('b', null, '📜 Видай указ на 7 днів'), DECREES.map(x => h('div', { class: 'item slim' }, uiPic(null, x.e), h('div', null, h('h3', null, x.n), h('p', null, x.t)), h('button', { class: 'act', onclick: () => takeDecree(x) }, 'Видати')))) : null];
}
function uiCouncil() {
  if (!S.wi || !S.wi.riv.length) return null;
  const O = WI_OPS.find(o => o.id === 'council') || WI_OPS[0], cost = () => O.cost(S.wi.uses[O.id] || 0), tot = () => Math.max(1, wiBoard().reduce((a, x) => a + x.v, 0));
  const ids = ['me', ...RIVALS.map(r => r.id)], pie = h('div', { class: 'wi-pie', 'aria-hidden': 'true' }), seg = {};
  ids.forEach(id => pie.append(seg[id] = h('i', { style: 'background:' + WI_COL[id] })));
  uiLive(() => { const T = tot(); wiBoard().forEach(x => setW(seg[x.id], (x.v / T * 100).toFixed(1) + '%')); });
  const rows = ids.map((_, i) => { const n = h('span', { class: 'wi-n' }), v = h('b'), r = h('div', { class: 'wi-row' }, h('i', { class: 'wd-c' }), n, v); uiLive(() => { const x = wiBoard()[i], T = tot(); if (!x) return; setCls(r, 'me', x.me); setText(n, `${i + 1}. ${x.n}`); setText(v, pctTxt(x.v / T)); if (r.dataset.id !== x.id) { r.dataset.id = x.id; r.firstChild.style.background = WI_COL[x.id]; } }); return r; });
  const end = () => (dayNum() + 1) * 864e5 + new Date().getTimezoneOffset() * 60000 - now();
  return h('div', { class: 'card' }, h('div', { class: 'card-h' }, h('b', null, '🌍 Світова рада'), h('span', { class: 'tagc' }, uiTxt('span', () => 'ще ' + durPill(Math.max(0, end() / 1000))))),
    h('div', { class: 'wi-top' }, uiTxt('b', () => `${wiRank()} місце`), uiTxt('span', () => `Твоїх голосів ${pctTxt(wiSh(S.wi.me))}. Завдяки Раді всі світи заробляють ${timesL(lWorld())} більше${S.wi.crowns ? `. Корон 👑 ${S.wi.crowns}` : ''}`)), pie, ...uiWeek(),
    uiAct('wide', b => { wiOp(O, b); refresh(true); }, () => S.stars >= cost(), uiTxt('span', () => `Переконати Раду: +${String(Math.max(0.1, Math.round(wiEff(lobbySh(), 'me') * 1000) / 10)).replace('.', ',')}% голосів за ${num(cost())}⭐`)),
    uiFold('council', 'Усі місця й минулі дні', ...rows, h('p', { class: 'note' }, 'Поки гру закрито, суперники теж збирають голоси. Щоночі опівночі Рада роздає зірки: що вище твоє місце, то їх більше. 1 місце дає 3 бали глави тижня, 2 місце 2, а 3 місце 1. Рахуються 5 найкращих днів, тож два дні можна пропустити. Хто перший у неділю, отримує корону 👑, і всі світи назавжди заробляють удвічі більше.'),
      S.wi.hist.length ? h('div', { class: 'mk-tags' }, S.wi.hist.map(x => h('span', { class: 'mk-tag' }, `${x.r} місце${x.s != null ? ', ' + pctTxt(x.s) : ''}`))) : null));
}
const uiAp = id => AP_UP.find(U => U.id === id);
function uiBoosts() {
  const row = (e, n, d, cost, on) => h('div', { class: 'item slim' }, uiPic(null, e), h('div', null, uiTxt('h3', n), uiTxt('p', d)), uiAct('', b => { on(b); refresh(true); }, () => cost() != null && S.stars >= cost(), uiTxt('span', () => cost() == null ? 'Усе куплено' : num(cost()) + '⭐')));
  const lv = U => S.ap[U.id] || 0, ap = (U, d) => U && row(U.e, () => U.n + uiLv(lv(U)), d, () => U.max && lv(U) >= U.max ? null : U.c(lv(U)), b => buyApUp(U, b));
  return [uiH('Для всіх світів'),
    row('🗼', () => 'Зоряна вежа' + uiLv(S.star.tw), () => `Кожен рівень дає ще одну зірку щохвилини. Зараз разом +${starRateTxt()}`, () => towerCost(S.star.tw), b => buyTower(b)),
    ap(uiAp('turbo'), () => 'Управителі роблять покупки ще на 25% швидше'), ap(uiAp('night'), () => 'Управителі роблять покупки, навіть коли гру закрито')];
}

// ---- Glory ----
function uiRetire() {
  const add = claimable(); if (!has(add)) return { add, ok: false, ratio: 1, l: 0 };
  const l = ladd(0, Math.log10(medalPer()) + ladd(S.medals, add)) - lMedalBonus(S.medals);
  return { add, ok: true, l, ratio: pw(Math.min(l, 300)) };
}
// Restarting pays off once the pack is in full form and the income grows at least five times: a short visit is not spent on rebuilding the farm for little.
const uiFormLeft = () => packForm() >= 1 ? 0 : formSec() - S.runT;
const ADVICE_L = Math.log10(5);
const uiRetireNow = () => { const R = uiRetire(); return R.ok && R.l >= ADVICE_L && packForm() >= 1; };
function uiRetireCard() {
  const rec = h('div', { class: 'rec' });
  uiLive(() => {
    const R = uiRetire(), left = uiFormLeft(), go = uiRetireNow(); rec.className = 'rec' + (go ? ' great' : '');
    setText(rec, !R.ok ? `Коли за всю гру заробиш ${money(ladd(Math.max(potentialMedals(), S.medalsEarned), 0) / MED.k + S.medAt)}, отримаєш ${has(S.medalsEarned) ? 'нову' : 'першу'} медаль.`
      : left > 0 ? `Ще зарано: зграя ${durW(left)} звикатиме до нового місця.`
      : go ? `Саме час! Нова імперія зароблятиме ${timesL(R.l)} більше, щойно зграя звикне до нового місця.`
      : `Ще зарано: дохід зросте лише ${timesL(R.l)}. Краще зачекай, доки буде хоча б у 5 разів.`);
  });
  const go = uiAct('wide', b => { if (!uiRetire().ok) return deny(b); uiStyleSheet(); }, () => uiRetire().ok, uiTxt('span', () => { const R = uiRetire(); return R.ok ? `Почати нову імперію: +${numL(R.add)} 🏅` : 'Нових медалей поки немає'; }));
  const X = styleOf();
  uiLive(() => setCls(go, 'prime', uiRetireNow()));
  return h('div', { class: 'card' }, h('div', { class: 'card-h' }, h('b', null, 'Нова імперія'), h('span', { class: 'tagc' }, uiTxt('span', () => `🏅 ${numL(S.medals)}`))), rec, go,
    S.resets < 3 ? h('p', null, 'Ферма почнеться з нуля, зате медалі назавжди збільшать дохід.') : null,
    X ? uiTxt('p', () => `Бонус імперії: ${X.e} ${X.n}. ${lStyle() > 0.004 ? `Дохід більший ${timesL(lStyle())}` : X.id === 'drive' ? 'Тисни на собаку, щоб він запрацював' : 'Поки ще не діє'}`) : null,
    has(S.medalsEarned) ? uiTxt('p', () => `Завдяки медалям дохід більший ${timesL(lMedalBonus())}${packForm() < 1 ? `. Зграя ще звикає до нового місця (${Math.floor((packForm() - FORM.lo) / (1 - FORM.lo) * 100)}%), потім буде ще більше` : ''}`) : null);
}
// A new empire is a decision: its character lasts until the next one.
function uiStyleSheet() {
  const R = uiRetire(), old = S.medals, bonus = X => { S.medals = ladd(old, R.add); const v = X.id === 'drive' ? DRIVE * S.medals / (1 + S.medals / 300) : lStyle(X); S.medals = old; return v; };
  const rows = STYLE.map(X => { const l = bonus(X), off = X.id === 'trade' && !l;
    const b = h('button', { class: 'act' + (off ? ' off' : ''), disabled: off, 'aria-label': `Почати: ${X.n}`, onclick: () => { $('modal').hidden = true; if (world !== 'main') switchWorld('main'); retire(X.id); } }, off ? '🔒' : 'Почати');
    return h('div', { class: 'item slim' + (off ? ' locked-item' : '') }, uiPic(null, X.e), h('div', null, h('h3', null, X.n), h('p', null, off ? 'Відкриється разом із Містечком' : `Дохід більший ${timesL(l)}. ${X.d}`)), b); });
  uiSheet({ title: 'Який бонус дати новій імперії?', node: h('div', { class: 'sheet-in' }, h('p', { class: 'note' }, `Ферма почнеться з нуля: зникнуть гроші, бізнеси й покращення. Взамін отримаєш ${numL(R.add)} 🏅, і вони назавжди збільшать дохід. Зірки та інші світи залишаться.`), rows), actions: [{ label: 'Ще ні' }] });
}
function uiLeague() {
  const bar = h('i'), L = () => S.league || 0;
  uiLive(() => { const a = Math.max(0, has(leagueAt(L())) ? leagueAt(L()) : 0), b = leagueAt(L() + 1); setW(bar, uiPct((Math.max(a, has(S.medalsEarned) ? S.medalsEarned : 0) - a) / (b - a))); });
  return h('div', { class: 'card lg' }, h('div', { class: 'lg-top' }, h('span', { class: 'lg-ic' }, leagueIcon(L())), h('div', null, uiTxt('b', () => leagueName(L())), uiTxt('small', () => lLeague() > 0.004 ? `Усі світи заробляють ${timesL(lLeague())} більше` : 'Наступна ліга збільшить дохід усіх світів'))), h('div', { class: 'gb' }, bar),
    uiTxt('p', () => { const R = uiRetire(), to = leagueFor(ladd(S.medalsEarned, R.add)); return to > L() ? `З новою імперією твоя ліга стане вищою: «${leagueName(to)}».` : `До «${leagueName(L() + 1)}»: ${numL(S.medalsEarned)} з ${numL(leagueAt(L() + 1))} медалей. Там дохід стане вдвічі більшим і чекає нагорода: ${resWords(leagueReward(L() + 1))}`; }));
}
function uiPerks() {
  return PERKS.map(P => {
    const lock = (P.league || 0) > (S.league || 0), l = () => S.perks[P.id] || 0, c = () => perkCostL(P, l());
    if (lock) return h('div', { class: 'item slim locked-item' }, uiPic(null, P.e), h('div', null, h('h3', null, P.n), h('p', null, `Відкриється, коли дійдеш до ліги «${leagueName(P.league)}»`)), h('span', { class: 'done-tag' }, '🔒'));
    return h('div', { class: 'item slim' }, uiPic(null, P.e), h('div', null, uiTxt('h3', () => P.n + uiLv(l())), uiTxt('p', () => P.d(c() == null ? l() : l() + 1))),
      uiAct('', b => uiBuyPerk(P, b), () => c() != null && S.medals >= c(), uiTxt('span', () => c() == null ? 'Усе куплено' : '🏅 ' + uiChip(c()))));
  });
}
function uiBuyPerk(P, btn) {
  const l = S.perks[P.id] || 0, c = perkCostL(P, l);
  if (c == null || (P.league || 0) > (S.league || 0) || S.medals < c) return deny(btn);
  S.medals = lsub(S.medals, c); S.perks[P.id] = l + 1; cheer(btn, 'Куплено!', 'fanfare'); renderList(); save();
}
function uiShopRows() {
  return SHOP.map(X => {
    if (X.need && !X.need()) return h('div', { class: 'item slim locked-item' }, uiPic(shopArt(X)), h('div', null, h('h3', null, X.n), h('p', null, X.lock)), h('span', { class: 'done-tag' }, '🔒'));
    const l = () => S.shop[X.id] || 0, c = () => itemCost(X, l());
    return h('div', { class: 'item slim' }, uiPic(shopArt(X)), h('div', null, uiTxt('h3', () => X.n + uiLv(l())), uiTxt('p', () => X.d(c() == null ? l() : l() + 1))),
      uiAct('', b => { buyItem(X, b); }, () => c() != null && S.stars >= c(), uiTxt('span', () => c() == null ? 'Усе куплено' : num(c()) + '⭐')));
  });
}
function buyItem(X, btn) {
  const l = S.shop[X.id] || 0, c = itemCost(X, l);
  if (c == null || (X.need && !X.need())) return deny(btn);
  if (!spendStars(c, btn)) return;
  S.shop[X.id] = l + 1; cheer(btn, 'Куплено!', 'fanfare');
  renderList(); save(); if (!$('modal').hidden && $('modal').dataset.shop) openShop();
}
let uiShopTab = 'perks';
function uiShopSeg() {
  const go = (id, t) => h('button', { class: uiShopTab === id ? 'on' : '', 'aria-pressed': String(uiShopTab === id), onclick: () => { uiShopTab = id; sfx.tick(); renderList(); } }, t);
  return h('div', { class: 'seg full', id: 'uiShop' }, go('perks', '🏅 Навички'), go('shop', '⭐ Крамниця'));
}
function uiStats() {
  const kv = (t, f) => h('div', { class: 'kv' }, h('span', null, t), uiTxt('b', f));
  return uiFold('stats', 'Статистика', kv('Зароблено за весь час', () => money(S.total)), kv('У цій імперії', () => money(S.run)), kv('Сьогодні', () => has(todayL()) ? money(todayL()) : '₴0'),
    kv('Дотиків до собаки', () => num(S.stats.taps)), kv('Спіймано золотих овець', () => num(S.stats.gold)), kv('Виконано замовлень', () => num(S.stats.orders)), kv('Почато нових імперій', () => num(S.resets)),
    h('button', { class: 'link-btn', onclick: () => modal({ emoji: '⚠️', title: 'Стерти весь прогрес?', text: 'Зникне все, навіть медалі й досягнення, і на всіх твоїх пристроях. Повернути їх не вийде.', actions: [{ label: 'Скасувати' }, { label: 'Стерти', primary: true, on: hardReset }] }) }, 'Почати гру з нуля'));
}
function hardReset() {
  backup();
  S = fresh(); S.resetAt = now(); buyN = 1; delete SET.buyN; saveSettings(); tab = 'biz'; heat = 0; frenzyUntil = 0; autoUntil = 0;
  if (world !== 'main') { world = 'main'; delete scene.dataset.world; dogEl.firstChild.src = ART.hero; }
  ensureDaily(); updatePhase(); renderTabs(); renderList(); renderEvents(); save(); cloudSave();
}

const UI_SCREENS = {
  biz: {
    sig: () => { const W = uiW(world); let s = uiBizN(world) + (uiOrdersOn() ? 'o' : ''); for (let i = 0; i < W.n; i++) s += W.b(i).mgr ? 1 : 0; return s + (world === 'main' ? S.orders.map((o, i) => o ? o.type + o.need + (o.base || 0) : 'w' + S.orderAt[i]).join() : world === 'ev' ? S.ev.k : ''); },
    top: () => world !== 'main' ? uiTier(world) : uiOrdersOn() ? uiOrders() : null,
    draw: () => { const W = uiW(world); return Array.from({ length: uiBizN(world) }, (_, i) => uiBizRow(W, i)); }
  },
  upg: {
    sig: () => uiUpgItems(world).map(x => x.id + (x.best ? '*' : '')).join() + (AUTO[world] ? AUTO[world].open() : '') + LAYERS.filter(uiHasWorld).length + (S.resets > 0),
    draw: () => [uiHead(world), ...(world === 'lab' ? uiResearch() : []), ...uiUpgList(world), uiLinks(world)]
  },
  goals: { sig: () => [S.story.ch, STORY[S.story.ch] ? '' : (nearestGoal() || {}).t, S.daily.day, S.daily.claimed, S.streak.count, S.ev && S.ev.k, evUnlocked(), decreeOn('event')].join(), draw: () => (storyNew = false, [uiNowCard(), uiDaily(), uiEvent(), uiAch()]) },
  emp: {
    sig: () => [uiNews().map(n => n.id || n.at).join(), W5U.filter(uiHasWorld).join(), W5U.map(k => AUTO[k].open() ? 1 : 0).join(''), S.wi.riv.length, S.wi.hist.length, S.wi.pick, S.wi.decree && S.wi.decree.id, dayNum()].join('/'),
    draw: () => [...uiNewsCards(), h('div', { class: 'star-l' }, uiTxt('b', () => `⭐ ${num(Math.floor(S.stars))}`), uiTxt('span', () => `+${starRateTxt()} за хвилину`)), ...(uiEmpB = [], W5U.filter(uiHasWorld).map(uiEmpRow)), (uiLive(uiEmpTop), uiCouncil()), ...uiBoosts()]
  },
  glory: { sig: () => [uiShopTab, S.league, LAYERS.filter(uiHasWorld).length].join(), draw: () => [uiRetireCard(), uiLeague(), uiShopSeg(), ...(uiShopTab === 'shop' ? uiShopRows() : uiPerks()), uiStats()] }
};
const W5U = ['main', 'town', 'fab', 'port', 'lab'];
