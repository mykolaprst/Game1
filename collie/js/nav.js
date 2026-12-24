'use strict';
// ================= UI: tabs =================
const TABS = [
  { id: 'biz', e: '🏡', label: 'Бізнеси', title: 'Бізнеси' },
  { id: 'mgr', e: '🐕', label: 'Менеджери', title: 'Менеджери' },
  { id: 'upg', e: '⬆️', label: 'Покращення', title: 'Покращення' },
  { id: 'goals', e: '🎯', label: 'Виклики', title: 'Виклики' },
  { id: 'glory', e: '🏅', label: 'Слава', title: 'Слава чемпіонів' }
];
const tabBtns = {};
function setTab(id) { tab = id; renderTabs(); renderList(); sfx.tick(); window.scrollTo({ top: 0, behavior: SET.calm ? 'auto' : 'smooth' }); }
// Each world has its own sections in the bottom bar; the worlds themselves live in the row under the header.
const LTABS = k => k === 'ev'
  ? [{ id: 'biz', e: '🏡', label: 'Бізнеси' }, { id: 'upg', e: '⬆️', label: 'Покращення' }]
  : [{ id: 'biz', e: '🏡', label: 'Бізнеси' }].concat(k === 'lab' ? [{ id: 'res', e: '💡', label: 'Дослідження' }] : [],
    [{ id: 'upg', e: '⬆️', label: 'Покращення' }, { id: 'links', e: '🔗', label: 'Зв’язки' }]);
function setETab(id) { mapView = id; renderTabs(); renderEmp(); sfx.tick(); window.scrollTo({ top: 0, behavior: 'auto' }); }
function setLTab(id) { ltab = id; renderTabs(); renderList(); sfx.tick(); window.scrollTo({ top: 0, behavior: SET.calm ? 'auto' : 'smooth' }); }
function renderTabs() {
  const wrap = $('tabs'); wrap.innerHTML = '';
  for (const key of Object.keys(tabBtns)) delete tabBtns[key];
  ensureLayers();
  const lay = isLayer(world);
  if (lay && !LTABS(world).some(t => t.id === ltab)) ltab = 'biz';
  const emp = world === 'emp';
  for (const t of emp ? EMP_TABS : lay ? LTABS(world) : TABS) {
    const on = emp ? mapView === t.id : lay ? ltab === t.id : tab === t.id;
    const b = h('button', { class: on ? 'on' : '', onclick: () => emp ? setETab(t.id) : lay ? setLTab(t.id) : setTab(t.id) }, h('span', { class: 'e' }, t.e), t.label, h('span', { class: 'dot', hidden: true }));
    if (!lay && !emp) tabBtns[t.id] = b;
    wrap.append(b);
  }
  wrap.classList.toggle('many', wrap.children.length > 6);
  $('tabTitle').textContent = emp ? EMP_TABS.find(t => t.id === mapView).title : lay ? `${LD[world].e()} ${LD[world].name()}` : TABS.find(t => t.id === tab).title;
  renderWorlds(); renderSeg();
}
// ---- World row ----
const WORLD_NAV = [
  { k: 'main', e: '🏡', n: 'Ферма' },
  { k: 'town', e: '🏘', n: 'Містечко', lock: () => `Містечко відкриється в лізі «${leagueName(TOWN_LEAGUE)}»` },
  { k: 'fab', e: '🏭', n: 'Фабрика', lock: () => 'Фабрика відкриється, коли в Містечку запрацює «Експортний дім»' },
  { k: 'port', e: '\uE009', n: 'Порт', lock: () => 'Порт відкриється, коли на Фабриці запрацює «Логістичний склад»' },
  { k: 'lab', e: '\uE00A', n: 'Лаб', lock: () => 'Лабораторія відкриється, коли в Порту запрацює «Торговий флот»' }
];
let worldsKey = '';
const worldsSig = () => [evUnlocked(), ...LAYERS.map(k => !!LD[k].st()), world].join();
function renderWorlds() {
  const el = $('worlds'); worldsKey = worldsSig();
  const show = townUnlocked() || evUnlocked();
  el.hidden = !show; el.innerHTML = '';
  if (!show) return;
  for (const W of WORLD_NAV) {
    const open = W.k === 'main' || !!LD[W.k].st();
    const b = h('button', { 'data-k': W.k, class: 'wd' + (world === W.k ? ' on' : '') + (open ? '' : ' locked') + (S.mk && mkHot(W.k) ? ' hot' : ''), 'aria-label': W.n + (open ? '' : ' (закрито)') },
      h('span', { class: 'e' }, open ? W.e : '🔒'), W.n, h('span', { class: 'dot', hidden: !open || W.k === 'main' || world === W.k || !!S.seen[W.k] }));
    b.addEventListener('click', () => {
      if (!open) { deny(b); toast(`🔒 ${W.lock()}`); return; }
      if (world === W.k) { sfx.tick(); window.scrollTo({ top: 0, behavior: 'smooth' }); } else switchWorld(W.k);
    });
    el.append(b);
  }
  if (evUnlocked()) {
    ensureEv();
    const b = h('button', { class: 'wd wd-ev' + (world === 'ev' ? ' on' : ''), 'aria-label': 'Подія: ' + curW().name },
      h('span', { class: 'e' }, curW().e), 'Подія', h('span', { class: 'dot', hidden: world === 'ev' || S.evSeen === S.ev.k }));
    b.addEventListener('click', () => { if (world !== 'ev') switchWorld('ev'); else { sfx.tick(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
    el.append(b);
  }
  if (townUnlocked()) el.append(h('button', { class: 'wd wd-map' + (world === 'emp' ? ' on' : ''), 'aria-label': 'Імперія: ринки, олігархат, світ, автопілоти', onclick: () => { if (world === 'emp') { sfx.tick(); window.scrollTo({ top: 0, behavior: 'smooth' }); } else openMap(); } }, h('span', { class: 'e' }, '\uE00B'), 'Імперія', h('span', { class: 'dot', hidden: world === 'emp' || !mkAction() })));
}
function renderSeg() {
  const seg = $('buySeg'); seg.innerHTML = '';
  if (world === 'main' && tab === 'upg') {
    seg.hidden = false;
    for (const [k, l] of [['money', '₴ Ферма'], ['toys', '🎾 Скарбничка']]) seg.append(h('button', { class: upgView === k ? 'on' : '', onclick: () => { upgView = k; sfx.tick(); renderSeg(); renderList(); } }, l));
    return;
  }
  seg.hidden = world === 'emp' || !(isLayer(world) ? ltab === 'biz' : tab === 'biz');
  for (const n of [1, 10, 100, 'next', 'max']) seg.append(h('button', { class: buyN === n ? 'on' : '', title: n === 'next' ? 'Купити рівно стільки, щоб дійти до наступного ×2 швидкості' : '', onclick: () => { buyN = n; sfx.tick(); renderSeg(); refresh(true); } }, n === 'max' ? 'МАКС' : n === 'next' ? 'ДО ×2' : '×' + n));
}
