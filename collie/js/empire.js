'use strict';
// ================= EMPIRE SCREEN: map, Council, autopilots =================
let mapView = 'mk';
const olSec = (title, ...kids) => h('div', { class: 'mk-sec' }, h('div', { class: 'sec-h', style: 'margin:0' }, title), ...kids);
// ---- Empire map: the five stages in one circle ----
const MAP_ORDER = [
  { k: 'main', pic: () => ART.b[0], n: 'Ферма', what: 'вівці, вовна, сир — серце імперії' },
  { k: 'town', pic: () => ART.town[0], n: 'Містечко', what: 'крамниці й гості, живиться вовною' },
  { k: 'fab', pic: () => ART.fab[0], n: 'Фабрика', what: 'перетворює замовлення на товари' },
  { k: 'port', pic: () => ART.port[2], n: 'Порт', what: 'везе товари за кордон, множить усе' },
  { k: 'lab', pic: () => ART.lab[0], n: 'Лабораторія', what: 'нескінченні дослідження для всіх' }
];
const MAP_FWD = [ // the arrow under each stage, to the next one around the circle
  ['Вовна', () => Math.log10(woolMult()), () => !!S.town], ['Замовлення', () => Math.log10(ordersMult()), () => !!S.fab], ['Вантажі', () => Math.log10(cargoMult()), () => !!S.port],
  ['Гранти', () => Math.log10(fundMult()), () => !!S.lab], ['Наука → назад на Ферму', lSci, () => !!S.lab]
];
let mapTimer = 0, mapNeedsDraw = false;
const mapIsOpen = () => world === 'emp' && mapView !== 'auto';
// Tabs of the empire screen. The Council and the autopilots are drawn by council.js and hq.js.
const EMP_TABS = [{ id: 'mk', e: '🗺', label: 'Карта', title: '🗺 Карта імперії' }, { id: 'world', e: '🌍', label: 'Рада', title: '🌍 Світова рада' }, { id: 'auto', e: '🤖', label: 'Авто', title: '🤖 Автопілоти' }];
function empDash(upd) {
  const chip = (id, e, lab) => { const v = h('b'), b = h('button', { class: 'emp-k' + (mapView === id ? ' on' : '') }, h('span', { class: 'e' }, e), v, h('small', null, lab)); b.addEventListener('click', () => { if (mapView !== id) setETab(id); }); return [b, v]; };
  const [b1, v1] = chip('mk', '⭐', 'Зірки'), [b2, v2] = chip('world', '🌍', 'Місце'), [b3, v3] = chip('auto', '🤖', 'покупок/с');
  upd.push(() => {
    setText(v1, num(Math.floor(S.stars))); setText(b1.querySelector('small'), `Зірки +${starRateTxt()}/хв`);
    setText(v2, '#' + wiRank()); setText(v3, num(autoTotalRate()));
  });
  return h('div', { class: 'emp-dash' }, b1, b2, b3);
}
function renderEmp() {
  const y = window.scrollY, upd = [];
  list.innerHTML = ''; refs = [];
  const node = h('div', { class: 'map emp' + (mapView === 'auto' ? ' aphq' : '') });
  if (mapView === 'auto') buildAuto(node, upd); else buildMap(node, upd);
  const sc = storyCard(upd); if (sc) list.append(sc);
  list.append(empDash(upd), node);
  upd.forEach(f => f());
  window.scrollTo(0, y);
  clearInterval(mapTimer); mapNeedsDraw = false;
  mapTimer = setInterval(() => {
    if (world !== 'emp') { clearInterval(mapTimer); return; }
    if (mapNeedsDraw) { mapNeedsDraw = false; renderEmp(); return; }
    upd.forEach(f => f());
  }, 1000);
}
function openMap(keep) {
  if (world === 'emp') { if (!keep && mapView === 'auto') { mapView = 'mk'; renderTabs(); } renderEmp(); return; }
  if (keep) return;
  if (mapView === 'auto') mapView = 'mk';
  switchWorld('emp');
}
function openAuto(keep) {
  if (world === 'emp') { if (!keep) { mapView = 'auto'; renderTabs(); } renderEmp(); return; }
  if (keep) return;
  mapView = 'auto'; switchWorld('emp');
}
// Called when something on the map changed by itself (news, ⭐): redraw if the map is open.
function mapLive(redraw) { if (mapIsOpen()) { if (redraw) openMap(true); else mapNeedsDraw = true; } }
// The action of a live deal or attack, with a countdown. When it runs out, the button goes and the line dims.
function newsAct(n, row, when, upd, pre) {
  const b = h('button', { class: 'act sm' }, n.deal ? `Підписати · ${n.deal.c}⭐` : `${n.riv ? 'Відбити' : 'Залагодити'} · ${FIX_C}⭐`);
  b.addEventListener('click', () => n.deal ? takeDeal(n, b) : fixNews(n, b));
  refsCost(b, () => S.stars >= (n.deal ? n.deal.c : FIX_C));
  upd.push(() => {
    const left = n.until - now(), p = pre ? pre() + ' · ' : '';
    if (n.done || left <= 0) { if (b.isConnected) b.remove(); row.classList.add('old'); setText(when, p + (n.done ? '✓ зроблено' : 'час минув')); return; }
    setText(when, `${p}ще ${mmss(left)}`);
  });
  return b;
}
function buildMap(node, upd) {
  if (mapView === 'world') return renderWorld(node, upd);
  const M = S.mk, tn = now();
  { // Stars and the 🗼 Зоряна вежа.
    const big = h('div', { class: 'big' }), rate = h('b');
    upd.push(() => { setText(big, `⭐ ${num(Math.floor(S.stars))}`); setText(rate, `Зірки · +${starRateTxt()}/хв`); });
    node.append(h('div', { class: 'mk-top inf' }, big, h('div', null, rate, h('small', null, 'Капають щохвилини, а ще за рекорди ×10, золотих овець, замовлення і скриню дня.'))));
    const l = S.star.tw, c = towerCost(l), P = starParts(), n1 = x => String(Math.round(x * 10) / 10).replace('.', ',');
    const why = [`база ${P.base}`, P.worlds ? `світи +${n1(P.worlds)}` : '', P.tower ? `вежа +${P.tower}` : '', P.behind > 1 ? `наздоганяєш лідера Ради ×${n1(P.behind)}` : '', P.tap > 1 ? `тапи ×${n1(STAR_TAP)}` : ''].filter(Boolean).join(' · ');
    const tb = h('button', { class: 'act sm' }, `${num(c)}⭐`);
    tb.addEventListener('click', () => buyTower(tb)); refsCost(tb, () => S.stars >= c);
    node.append(h('div', { class: 'mk-sk' }, h('b', null, `🗼 Зоряна вежа${l ? ' ' + roman(l) : ''}`), h('small', null, `+1⭐/хв за рівень, окупиться за ${num(c)} хв. Зараз: ${why}.`), tb));
  }
  MAP_ORDER.forEach((M2, j) => {
    const k = M2.k, L = k === 'main' ? null : LD[k].st(), open = mkOpen(k), W = WORLD_NAV.find(x => x.k === k);
    const inc = h('span', { class: 'map-inc' }), tot = h('small');
    const go = h('button', { class: 'map-go' }, h('b', null, open ? M2.n : `🔒 ${M2.n}`), h('small', null, open ? M2.what : W.lock()), open ? inc : null, open ? tot : null);
    go.addEventListener('click', () => open ? switchWorld(k) : deny(go));
    const body = h('div', null, go);
    if (open) {
      const tags = h('div', { class: 'mk-tags' });
      body.append(tags);
      // A world that has barely started (no managers or a handful of levels) gets one clear next step instead of hype.
      const behind = !!L && (!L.biz.some(b => b.mgr) || lvSum(L) < 25);
      const hy = behind ? h('button', { class: 'act mk-cta' }, `Наступний крок: відбудуй ${MK_ACC[k]}\u00a0→`) : h('button', { class: 'act sm' }, `🔥 Ажіотаж ×${HYPE_X} · ${HYPE_C}⭐`);
      hy.addEventListener('click', () => behind ? switchWorld(k) : hype(k, hy));
      if (!behind) refsCost(hy, () => S.stars >= HYPE_C);
      const l = routeLv(k), c = routeCost(l), rb = h('button', { class: 'act sm' }, `🛣️ ×${xN(lRoadAt(k, l + 1) - lRoadAt(k, l))} · ${num(c)}⭐`);
      rb.addEventListener('click', () => buyRoute(k, rb)); refsCost(rb, () => S.stars >= c);
      body.append(h('div', { class: 'mk-acts' }, hy),
        h('div', { class: 'rt-line' }, h('small', { class: 'rt' }, l ? `Дорога ${roman(l)}: ${M2.n} ×${xN(lRoad(k))} назавжди` : `Збудуй дорогу: ${M2.n} ×3 назавжди`), rb));
      upd.push(() => {
        setText(inc, `+${money(incL(k))}/с`);
        setText(tot, L ? `Зароблено ${money(L.total)} · рівнів ${num(lvSum(L))}` : `За весь час: ${money(S.total)} · ліга ${leagueName(S.league || 0)}`);
        const t2 = now(), txt = S.mk.ev.filter(e => e.k === k && e.until > t2).map(e => `${e.l < 0 ? '⚠️' : e.hype ? '🔥' : '✨'} ×${xN(e.l)} ${mmss(e.until - t2)}`).join('|');
        if (tags.dataset.t !== txt) { tags.dataset.t = txt; tags.innerHTML = ''; txt.split('|').filter(Boolean).forEach(x => tags.append(h('span', { class: 'mk-tag' + (x.startsWith('⚠️') ? ' bad' : '') }, x))); }
      });
    }
    node.append(h('div', { class: 'map-st' + (open ? '' : ' locked') }, img(M2.pic(), 'map-pic'), body));
    // The arrow to the next stage carries its link.
    const F = MAP_FWD[j], val = h('b'), ok = F[2]();
    if (ok) upd.push(() => { setText(val, '×' + numL(F[1]())); });
    node.append(h('div', { class: 'map-ar' }, h('span', { class: 'arr' }, j === 4 ? '↺' : '↓'), ok ? F[0] : '…', ok ? val : null));
  });
  // News feed.
  const news = h('div', { class: 'mk-news' });
  if (!M.news.length) news.append(h('div', { class: 'old' }, 'Поки тихо. Новини з’являються кожні кілька хвилин.'));
  M.news.forEach(n => {
    const live = (n.deal || n.fix) && !n.done && n.until > tn, when = h('small');
    const ago = () => `${durLong(Math.max(1, (now() - n.at) / 1000))} тому`;
    const row = h('div', { class: (n.until && n.until <= tn) || n.done ? 'old' : '' }, h('span', null, n.t), when);
    setText(when, `${ago()}${n.done ? ' · ✓ зроблено' : (n.deal || n.fix) && !live ? ' · час минув' : ''}`);
    if (live) row.append(newsAct(n, row, when, upd, ago));
    news.append(row);
  });
  node.append(h('div', { class: 'mk-sec' }, h('div', { class: 'sec-h', style: 'margin:0' }, '📰 Новини'), news));
  // Links that go back to an earlier world (the forward ones are on the arrows).
  const back = LINKS.filter(r => r[6]() && !MAP_FWD.some(F => F[0].startsWith(r[3])));
  if (back.length) {
    const vals = back.map(() => h('b'));
    upd.push(() => back.forEach((r, j) => { setText(vals[j], '×' + numL(r[5]())); }));
    node.append(h('div', { class: 'map-back' }, h('div', { class: 'sec-h', style: 'margin:0' }, 'Зворотні зв’язки'),
      back.map((r, j) => h('div', null, r[0], '→', r[2], h('span', null, `${r[3]}: ${r[4]}`), vals[j]))));
  }
}
