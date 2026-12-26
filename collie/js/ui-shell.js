'use strict';
// ================= UI SHELL: header, worlds, tabs, routing, live refresh =================
// Five fixed tabs in every world. `tab` is the open screen, `world` the selected world; they are independent.
// A screen (ui-screens.js) is { sig, draw }: draw() builds the DOM once, uiLive() callbacks keep numbers fresh,
// and the DOM is rebuilt only when sig() (which rows exist, not their numbers) changes.
const UI_TABS = [
  { id: 'biz', e: '🏡', label: 'Бізнеси', open: () => true },
  { id: 'upg', e: '⬆️', label: 'Покращення', open: () => true },
  { id: 'goals', e: '🎯', label: 'Цілі', open: () => S.stats.taps >= 30 || S.resets > 0 },
  { id: 'emp', e: '\uE00B', label: 'Світи', open: () => townUnlocked() },
  { id: 'glory', e: '🏅', label: 'Медалі', open: () => S.resets > 0 || has(S.medalsEarned) || has(claimable()) }
];
const uiTabOpen = id => { const T = UI_TABS.find(t => t.id === id); return !!T && T.open(); };
const UI_WORLDS = [
  { k: 'main', e: '🏡', n: 'Ферма' },
  { k: 'town', e: '🏘', n: 'Містечко', lock: () => `Містечко відкриється, коли дійдеш до ліги «${leagueName(TOWN_LEAGUE)}»` },
  { k: 'fab', e: '🏭', n: 'Фабрика', lock: () => 'Фабрика відкриється, коли в Містечку запрацює «Експортний дім»' },
  { k: 'port', e: '\uE009', n: 'Порт', lock: () => 'Порт відкриється, коли на Фабриці запрацює «Логістичний склад»' },
  { k: 'lab', e: '\uE00A', n: 'Лабораторія', lock: () => 'Лабораторія відкриється, коли в Порту запрацює «Торговий флот»' }
];
const uiHasWorld = k => k === 'main' || !!(LD[k] && LD[k].st());
const list = $('list');

// Touches the DOM only when the state really changes, so buttons never flicker.
function setOff(btn, off) { off = !!off; if (btn.classList.contains('off') === off && btn.hasAttribute('aria-disabled')) return; btn.classList.toggle('off', off); btn.setAttribute('aria-disabled', off ? 'true' : 'false'); }
const setCls = (el, c, on) => { on = !!on; if (el.classList.contains(c) !== on) el.classList.toggle(c, on); };
// Short number for a header chip: 1,2 млн, then 10⁸⁰.
const uiChip = a => !has(a) ? '0' : a < 9 ? numL(a) : '10' + String(Math.floor(a + 1e-9)).replace(/\d/g, d => SUP[d]);

// ---- Routing ----
function setTab(id) {
  if (id === 'mgr') id = 'biz'; // managers are hired in the business rows
  if (!uiTabOpen(id)) id = 'biz';
  const same = tab === id;
  if (id !== 'biz' && escape) endEscape();
  tab = id; sfx.tick(); renderTabs(); renderList(); dropRects();
  window.scrollTo({ top: 0, behavior: same && !SET.calm ? 'smooth' : 'auto' });
}
{ // The engine's switchWorld plus the new routes: 'emp' is a tab now, and a world always opens on a world tab.
  const go = switchWorld;
  switchWorld = w => {
    if (w === 'emp') return setTab('emp');
    if (tab !== 'biz' && tab !== 'upg') tab = 'biz';
    const p = tab; go(w); if (tab !== p) { tab = p; renderTabs(); renderList(); }
  };
  // Sheep only come out while the player can see the meadow.
  const gs = spawnGold, lg = spawnLayerGold, es = spawnEscape, later = () => setTimeout(() => { nextGold = Math.min(nextGold, now() + 3000); }, 0);
  spawnGold = (...a) => tab === 'biz' ? gs(...a) : later();
  spawnLayerGold = (...a) => tab === 'biz' ? lg(...a) : later();
  spawnEscape = (...a) => { if (tab === 'biz') return es(...a); nextEscape = now() + 5000; };
}
// Names the engine calls after a purchase (keep = redraw if open, otherwise go there).
function openMap(keep) { if (keep) renderList(); else setTab('emp'); }
function openAuto(keep) { openMap(keep); }
function mapLive() { if (tab === 'emp') renderList(); }
function renderEmp() { if (tab === 'emp') renderList(); }
function renderGoal() { uiGoal(); }
function renderOrders() { renderList(); }
function renderSeg() { uiSeg(); }

// ---- Bottom tabs ----
let uiTabsKey = '';
const uiTabBtns = {};
function renderTabs() {
  const T = UI_TABS.filter(t => t.open());
  if (!T.some(t => t.id === tab)) tab = 'biz';
  const key = T.map(t => t.id).join();
  if (key !== uiTabsKey) {
    uiTabsKey = key; const wrap = $('tabs'); wrap.innerHTML = '';
    for (const t of T) {
      const b = uiTabBtns[t.id] = h('button', { 'data-tab': t.id, onclick: () => setTab(t.id) }, h('span', { class: 'e' }, t.e), h('span', { class: 'tl' }, t.label), h('span', { class: 'dot', hidden: true }));
      wrap.append(b);
    }
  }
  for (const t of T) {
    const b = uiTabBtns[t.id], on = t.id === tab; setCls(b, 'on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  document.body.dataset.tab = tab;
  for (const id of ['scene', 'goalLine']) setHid($(id), tab !== 'biz' || (id === 'goalLine' && !uiGoalNow()));
  renderWorlds(); uiSeg();
}
// A dot only when something can be claimed or answered right now.
const UI_DOT = {
  biz: () => tab !== 'biz' && S.orders.some(o => o && orderProgress(o) >= o.need),
  upg: () => { if (tab === 'upg' || (S.auto[world] && autoLv(world) && S.auto[world].on)) return false; const x = uiUpgItems(world).find(y => y.best); return !!x && uiW(world).have() >= x.cost; },
  goals: () => uiChestReady() || (storyNew && tab !== 'goals'),
  emp: () => uiNews().some(n => S.stars >= (n.deal ? n.deal.c : FIX_C)),
  glory: () => uiRetireNow()
};

// ---- New rows never jump in under a tapping finger ----
// In the first empire a row that has just been earned waits for a second without input (8 s at most).
const uiShown = {}; let uiRevAt = -1e9;
function uiReveal(id, ok) {
  const t = performance.now(), r = uiShown[id];
  if (!ok) { delete uiShown[id]; return false; }
  if (r === true) return true;
  if (S.resets > 0 || !uiDrawn) return uiShown[id] = true;
  if (t - uiRevAt > 12000 && (t - lastInput > 1000 || (r && t - r > 8000))) { uiRevAt = t; return uiShown[id] = true; } // one new row at a time
  if (!r) uiShown[id] = t;
  return false;
}

// ---- World switcher ----
let worldsKey = '';
const worldsSig = () => [evUnlocked(), S.ev && S.ev.k, ...LAYERS.map(uiHasWorld), S.league >= 1, tab, world].join();
function renderWorlds() {
  worldsKey = worldsSig();
  const el = $('worlds'), next = UI_WORLDS.find(W => !uiHasWorld(W.k));
  // The locked town shows up once the leagues have started, so a new player is not distracted by it.
  const rows = UI_WORLDS.filter(W => uiHasWorld(W.k) || (W === next && (S.league >= 1 || S.resets > 0)));
  const ev = evUnlocked(); if (ev) ensureEv();
  const row = uiReveal('worlds', rows.length + ev > 1), show = (tab === 'biz' || tab === 'upg') && row;
  if (!row && rows.length + ev > 1) worldsKey = '';
  setHid(el, !show); el.innerHTML = '';
  if (!show) return;
  const add = (k, e, n, lock) => {
    const b = h('button', { class: 'wd' + (world === k ? ' on' : '') + (lock ? ' locked' : ''), 'data-k': k, 'aria-label': n + (lock ? ' (закрито)' : ''), 'aria-pressed': String(world === k) },
      h('span', { class: 'e' }, lock ? '🔒' : e), h('span', { class: 'wn' }, n));
    b.addEventListener('click', () => {
      if (lock) { deny(b); toast(`🔒 ${lock()}`); return; }
      if (world === k) { sfx.tick(); window.scrollTo({ top: 0, behavior: SET.calm ? 'auto' : 'smooth' }); } else switchWorld(k);
    });
    el.append(b);
  };
  rows.forEach(W => add(W.k, W.e, W.n, uiHasWorld(W.k) ? null : W.lock));
  if (ev) add('ev', curW().e, 'Подія');
}

// ---- Buy amount ----
let uiSegKey = '';
function uiSeg() {
  const seg = $('buySeg'), row = uiReveal('seg', S.resets > 0 || S.biz[1].lvl > 0 || S.biz[0].lvl >= 10 || world !== 'main'), show = tab === 'biz' && row;
  setHid(seg, !show); if (!show) return;
  if (!seg.firstChild) for (const n of [1, 10, 100, 'next', 'max']) {
    seg.append(h('button', { 'data-n': n, 'aria-label': n === 'next' ? 'Купувати рівні до наступного прискорення' : n === 'max' ? 'Купувати максимум' : 'Купувати рівнів за раз: ' + n,
      onclick: () => { buyN = SET.buyN = n; saveSettings(); sfx.tick(); uiSeg(); refresh(true); } }, n === 'max' ? 'Максимум' : n === 'next' ? 'До бонусу' : '+' + n));
  }
  if (uiSegKey === String(buyN)) return; uiSegKey = String(buyN);
  for (const b of seg.children) { const on = b.dataset.n === uiSegKey; setCls(b, 'on', on); b.setAttribute('aria-pressed', String(on)); }
}

// ---- One goal line: the nearest purchase in the first empire, the chapter's goal after that ----
function uiGoalNow() {
  if (!uiReveal('goal', S.stats.taps >= 30 || S.resets > 0)) return null;
  const C = STORY[S.story.ch];
  if (S.resets > 0 && C && C.g) return { story: 1, key: 's' + S.story.ch, e: '📜', t: C.g.t, go: C.g.go, G: C.g };
  const g = world === 'main' ? nearestGoal() : null;
  return g ? { key: g.t, a: g.a, e: g.e, t: g.t, s: g.s, go: () => uiGoRow(g), g } : null;
}
// The goal line leads to the very row it talks about.
function uiGoRow(g) {
  setTab(g.tab); const r = g.i >= 0 && list.querySelector(`.biz[data-i="${g.i}"]`); if (!r) return;
  r.scrollIntoView({ block: 'center', behavior: SET.calm ? 'auto' : 'smooth' }); replay(r, 'ping');
}
let uiGoalKey = '', uiGoalEl = null;
function uiGoal() {
  const el = $('goalLine'), g = tab === 'biz' ? uiGoalNow() : null;
  setHid(el, !g); if (!g) return;
  if (g.key !== uiGoalKey || !uiGoalEl) {
    uiGoalKey = g.key; el.innerHTML = '';
    uiGoalEl = { eta: h('span', { class: 'eta' }), bar: h('i') };
    el.append(h('span', { class: 'ge' }, g.a ? img(g.a, 'icon') : g.e), h('b', null, g.t, g.s && (g.t + g.s).length < 26 ? h('small', null, ' · ' + g.s) : null), uiGoalEl.eta, h('span', { class: 'gb' }, uiGoalEl.bar));
    el.setAttribute('aria-label', 'Ціль: ' + g.t);
  }
  el.onclick = () => { sfx.tick(); g.go(); };
  if (g.story) { const p = uiTry(g.G.p, 0); setW(uiGoalEl.bar, uiPct(p)); setText(uiGoalEl.eta, p > 0 && p < 1 ? Math.floor(p * 100) + '%' : '›'); setCls(el, 'ready', p >= 1); return; }
  const ready = S.money >= g.g.cost, w = ready ? 0 : etaL(g.g.cost, S.money, perSec());
  setCls(el, 'ready', ready);
  setW(uiGoalEl.bar, uiPct(pw(S.money - g.g.cost)));
  setText(uiGoalEl.eta, ready ? 'Вистачає!' : isFinite(w) && w < 365 * 86400 ? 'ще ' + durLong(w) : money(g.g.cost));
}
const uiPct = p => (Math.max(0, Math.min(1, p || 0)) * 100).toFixed(1) + '%';
const uiTry = (f, d) => { try { return f(); } catch (e) { return d; } };

// ---- Boost pills: on the scene, so the list never moves when one starts or ends ----
const durPill = s => s >= 86400 ? `${Math.floor(s / 86400)}д ${Math.floor(s % 86400 / 3600)}г` : s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} год` : dur(s);
const BOOST_E = { 'Печиво': '🍪', 'Золото': '✨', 'Кістка': '🦴', 'Скриня': '🎁' };
let uiPillKey = '', uiPillT = [];
function renderEvents() {
  const t = now(), P = [];
  if (world === 'main') S.boosts.forEach(b => { if (b.until > t) P.push([BOOST_E[b.label] || '✨', '×' + num(b.mult), b.until, `${b.label}: Ферма заробляє ${times(b.mult)} більше`]); });
  S.mk.ev.forEach(e => { if (e.k === world && e.until > t) P.push([e.l < 0 ? '⚠️' : '🔥', '×' + xN(e.l), e.until, e.l < 0 ? 'Проблема: світ заробляє менше' : 'Ажіотаж: світ заробляє більше', e.l < 0]); });
  if (world === 'main' && has(S.medals) && packForm() < 1) P.push(['💪', '', t + uiFormLeft() * 1000, 'Зграя звикає до нового місця. Потім медалі діятимуть на повну']);
  if (autoUntil > t) P.push(['📯', '', autoUntil, 'Зграя жене овець замість тебе']);
  P.sort((a, b) => b[2] - a[2]);
  const more = P.length - 3, V = P.slice(0, 3), key = V.map(p => p[0] + p[1]).join() + more;
  if (key !== uiPillKey) {
    uiPillKey = key; const w = $('events'); w.innerHTML = ''; uiPillT = [];
    V.forEach(p => { const s = h('span', { class: 'bt' }); uiPillT.push(s); w.append(h('div', { class: 'boost' + (p[4] ? ' bad' : ''), title: p[3], role: 'button', 'aria-label': p[3], onclick: () => toast(`${p[0]} ${p[3]}`) }, p[0] + p[1], s)); });
    if (more > 0) w.append(h('div', { class: 'boost' }, '+' + more));
  }
  V.forEach((p, i) => setText(uiPillT[i], durPill((p[2] - t) / 1000)));
}
// 🍪 on the scene: opens the sheet with three ways to use a treat.
function updateSceneBtns() {
  const pb = $('pantryBtn'), n = Math.floor(S.treats || 0);
  setHid(pb, world !== 'main' || !(n > 0 || S.resets > 0));
  if (!pb.firstChild) pb.append(img(ART.t.x2), h('span'));
  setText(pb.lastChild, num(n)); setCls(pb, 'empty', !n);
  ensureLayers();
  if (worldsSig() !== worldsKey) renderWorlds();
}

// ---- Confetti only for big moments ----
// The engine asks for confetti in many places; those calls are silent now. This watcher throws it for a new
// world, a retire, a league, a crown and the first opened business.
const uiParty = confetti;
confetti = () => {};
let uiBig = null;
function uiWatch() {
  const b = { S, r: S.resets, l: S.league || 0, c: S.wi.crowns, w: LAYERS.filter(uiHasWorld).length, f: S.resets > 0 || S.biz[1].lvl > 0 };
  if (uiBig && uiBig.S === S && !document.hidden && (b.r > uiBig.r || b.l > uiBig.l || b.c > uiBig.c || b.w > uiBig.w || (b.f && !uiBig.f))) uiParty(innerWidth / 2, innerHeight / 3, 120);
  uiBig = b;
}

// ---- Screens: draw and live refresh ----
let uiRefs = [], uiBars = [], uiSig = '', uiDrawn = 0, uiHold = false, uiHoldT = 0;
const uiOpen = {}; // which <details> are open
const uiLive = f => { uiRefs.push(f); return f; };
// A button whose price may become affordable: ok() decides if it is lit.
const uiAct = (cls, on, ok, ...kids) => { const b = h('button', { class: 'act ' + (cls || '') }, ...kids); b.addEventListener('click', () => on(b)); if (ok) uiLive(() => setOff(b, !ok())); return b; };
// Text that follows the state.
const uiTxt = (tag, f, cls) => { const e = h(tag, cls ? { class: cls } : null); uiLive(() => setText(e, f())); return e; };
const uiFold = (id, title, ...kids) => {
  const d = h('details', { class: 'fold' }, h('summary', null, title), ...kids); d.open = !!uiOpen[id];
  d.addEventListener('toggle', () => { uiOpen[id] = d.open; }); return d;
};
// Never rebuild the list between a finger going down and its click: the tap would be lost.
for (const el of [list, $('strip')]) el.addEventListener('pointerdown', () => { uiHold = true; clearTimeout(uiHoldT); uiHoldT = setTimeout(uiFree, 1500); });
function uiFree() { if (!uiHold) return; uiHold = false; clearTimeout(uiHoldT); uiSync(true); }
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { if (uiHold) { clearTimeout(uiHoldT); uiHoldT = setTimeout(uiFree, 30); } });
// now_: a player's action redraws at once; background changes (autopilots) at most every 1,5 s.
function uiSync(now_) {
  const sig = [tab, world, !!SET.sci, UI_SCREENS[tab].sig()].join('|');
  if (sig === uiSig || uiHold || (!now_ && performance.now() - uiDrawn < 1500)) return;
  const y = window.scrollY, box = document.createDocumentFragment();
  uiSig = sig; uiDrawn = performance.now(); uiRefs = []; uiBars = [];
  const X = UI_SCREENS[tab], top = X.top ? X.top() : null; // the strip sits above the buy amount
  for (const el of X.draw().flat()) if (el) box.append(el);
  uiRefs.forEach(f => f());
  $('strip').replaceChildren(...(top ? [top] : [])); setHid($('strip'), !top);
  list.replaceChildren(box);
  if (window.scrollY !== y) window.scrollTo(0, y);
}
function renderList() { uiSync(true); refresh(true); }

let lastSlow = 0, lastMoneyT = 0, starPopAt = 0;
function refresh(force) {
  const t = performance.now(), idle = t - lastInput > 4000, lay = world !== 'main';
  if (force || t - lastMoneyT > (idle ? 250 : 80)) {
    lastMoneyT = t; const me = $('money'), s = money(lay ? LD[world].st().money : S.money); setText(me, s);
    if (me.dataset.len != s.length) { me.dataset.len = s.length; fitMoney(); }
  }
  for (const f of uiBars) f();
  if (!force && t - lastSlow <= (idle ? 400 : 150)) return;
  lastSlow = t; slowN++;
  if (starGain >= 1 && t - starPopAt > 10000) { starPopAt = t; pop($('starChip'), `+${num(Math.floor(starGain))} ⭐`); starGain = 0; }
  uiSync(false);
  for (const f of uiRefs) f();
  const fz = Math.log10(now() < frenzyUntil ? 5 : 1);
  // Before the first manager the line counts the businesses the player has started by hand.
  let inc = incL(world);
  if (!has(inc) && !lay) S.biz.forEach((b, i) => { if (b.running) inc = ladd(inc, revenue(i) - Math.log10(cycleTime(i))); });
  setText($('rate'), `+${money(inc)}${S.resets ? '/с' : ' за секунду'}`);
  if (tab === 'biz') { setText($('tapVal'), `+${money((lay ? lTapBase(world) : tapBase()) + fz)} за дотик`); uiGoal(); renderEvents(); updateSceneBtns(); uiSeg(); }
  setText($('starCount'), num(Math.floor(S.stars || 0))); setHid($('starChip'), !(S.starsEarned > 0 || S.stars > 0));
  setText($('medalCount'), uiChip(S.medals)); setHid($('medalChip'), !has(S.medalsEarned));
  if (UI_TABS.filter(x => x.open()).map(x => x.id).join() !== uiTabsKey) renderTabs();
  for (const id in UI_DOT) if (uiTabBtns[id] && uiTabBtns[id].isConnected) setHid(uiTabBtns[id].lastChild, !UI_DOT[id]());
  uiWatch();
}

// ---- Sheets ----
function uiSheet(o) { modal(o); $('modal').classList.add('sheet'); }
function openPantry() {
  const cnt = h('b'), btns = [];
  const sync = () => { setText(cnt, `🍪 ${num(Math.floor(S.treats))}`); btns.forEach(b => setOff(b, S.treats < 1)); };
  const rows = [['x2', 'Печиво', 'Ферма 10 хвилин заробляє вдвічі більше. Ще одне печиво зробить бонус сильнішим'], ['warp', 'Пісочний годинник', 'Одразу отримай усе, що Ферма заробляє за годину'], ['auto', 'Свисток', 'Зграя цілу хвилину жене овець замість тебе']].map(([k, n, d]) => {
    const b = h('button', { class: 'act', 'aria-label': n + ': 1 смаколик' }, '1 🍪'); b.addEventListener('click', () => { useTreat(k, b); sync(); }); btns.push(b);
    return h('div', { class: 'item slim' }, h('div', { class: 'pic' }, img(ART.t[k], 'icon')), h('div', null, h('h3', null, n), h('p', null, d)), b);
  });
  sync();
  uiSheet({ title: 'Смаколики', node: h('div', { class: 'sheet-in' }, h('div', { class: 'sheet-cnt' }, cnt), rows, h('p', { class: 'note' }, 'Смаколики дають за замовлення, скриню дня й нагороди світів.')), actions: [{ label: 'Закрити' }] });
}
function openStars() {
  const li = (t, a) => h('div', { class: 'sheet-li' }, h('b', null, t), h('ul', null, a.filter(Boolean).map(x => h('li', null, x))));
  const town = townUnlocked();
  uiSheet({ title: `У тебе ${starsW(Math.floor(S.stars))}`, node: h('div', { class: 'sheet-in' },
    li('Де взяти', [town && `щохвилини самі додаються: +${starRateTxt()}`, 'за замовлення, золотих овець і досягнення', 'за скриню дня', town ? 'за рекорди світів, Світову раду й нові ліги' : 'за нові ліги']),
    li('На що витратити', ['Крамниця: покращення, які лишаються назавжди', town && 'управителі, дороги та ажіотаж для світів', town && 'голоси у Світовій раді'])),
    actions: [{ label: 'Закрити' }, { label: 'До крамниці', primary: true, on: openShop }] });
}
// The shop lives on Слава; before that tab opens it is a sheet.
function openShop() {
  if (uiTabOpen('glory')) { uiShopTab = 'shop'; setTab('glory'); const el = $('uiShop'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 70); return; }
  const refs0 = uiRefs; uiRefs = [];
  const box = h('div', { class: 'sheet-in' }, uiShopRows()), own = uiRefs; uiRefs = refs0;
  own.forEach(f => f());
  uiSheet({ title: `Крамниця. У тебе ${starsW(Math.floor(S.stars))}`, node: box, actions: [{ label: 'Закрити' }] });
  $('modal').dataset.shop = '1';
}
