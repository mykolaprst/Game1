'use strict';
// ================= WORLD COUNCIL: influence race against rival empires =================
// A daily season. 🌍 influence comes from new ⭐ records, hype, contracts, alliances, lobbying and roads.
// Five rival empires race too; their pace follows yours, so active play wins. Every rival you outrank multiplies
// all worlds. Midnight closes the day: ⭐ for the podium, and first place on Sunday wins a crown (×2 forever).
const RIVALS = [
  { id: 'cat', e: '🐕', n: 'Доберман-Імперія', r: 1.45 },
  { id: 'husky', e: '🐺', n: 'Хаскі-Холдинг', r: 1.2 },
  { id: 'poodle', e: '🐩', n: 'Пудель-Корпорація', r: 1.0 },
  { id: 'dachs', e: '🌭', n: 'Такса-Трест', r: 0.75 },
  { id: 'shep', e: '🐶', n: 'Коргі-Королівство', r: 0.55 }
];
// Rival voices: two brags while they lead you, one sore-loser line once you are ahead. v = past-tense ending.
const RIV_TXT = {
  cat: { v: 'ла', brag: ['Парад на тисячу лап. Рада аплодує стоячи.', 'Колі? Та, що бігає за вівцями? Мило.'], lose: 'Це тимчасово. Доберман-Імперія не програє, вона перегруповується.' },
  husky: { v: 'в', brag: ['Хаскі виють у прямому ефірі третю годину. Рейтинги ростуть.', 'Аууу! Ми тягнемо сани, а ти — овець. Відчуваєш різницю?'], lose: 'Хаскі-Холдинг виє від образи. Сусіди скаржаться.' },
  poodle: { v: 'ла', brag: ['Пудель-Корпорація запатентувала кучері. Юристи вже в дорозі.', 'Вовна? Як вульгарно. Ми продаємо стиль.'], lose: 'Пуделі терміново міняють зачіски й пресслужбу.' },
  dachs: { v: 'в', brag: ['Такса-Трест виграв тендер, якого ніхто не бачив.', 'Ми низенькі, зате під нами весь ринок. Перевір свої склади.'], lose: 'Такса-Трест риє тунель під Раду. Каже, що випадково.' },
  shep: { v: 'ло', brag: ['Коргі-Королівство оголосило триденне чаювання. Економіка стоїть, рейтинг росте.', 'Королі не бігають. Але тебе ми, здається, обігнали.'], lose: 'Коргі-Королівство надіслало тобі запрошення на бал. Дрес-код: короткі лапи.' }
};
const rivTurn = {};
function rivalSay(R, st) {
  const T = RIV_TXT[R.id]; if (!T) return `${R.e} ${R.n}: гучна кампанія`;
  const ahead = !st || st.v > S.wi.me, i = rivTurn[R.id] = ((rivTurn[R.id] || 0) + 1) % 2;
  return `${R.e} ${R.n}: «${ahead ? T.brag[i] : T.lose}»`;
}
let wiAcc = 0, wiT = 0, wiCacheT = -1e9, wiCacheL = 0, wiCacheSh = 0, rivalNext = now() + rand(150, 300) * 1000;
// Flat 🌍 rewards scale with the season's pace (par: your passive 🌍/s when the season began).
const wiK = () => Math.max(1, (S.wi && S.wi.par) || 1);
function wiGain(v) { if (!S.wi) return; S.wi.me = Math.max(0, S.wi.me + v); S.wi.total += Math.max(0, v); wiAcc += v; wiCacheT = -1e9; frameN++; }
// ---- Shares: the Rada is one pie. Actions move share points (0.01 = 1%) from the others to someone. ----
const wiTot = () => S.wi.me + S.wi.riv.reduce((a, r) => a + r.v, 0);
const wiSh = v => { const T = wiTot(); return T > 0 ? v / T : 0; };
const pctTxt = d => { const x = d * 100; return (x >= 10 ? String(Math.round(x)) : String(Math.round(x * 10) / 10)).replace('.', ',') + '%'; };
// Diminishing returns: the bigger the gainer's share, the less an action moves it (full up to ~20%, ×0,25 at 50%, ×0,05 at 70%).
const wiEff = (d, id) => { const W = S.wi, v = id === 'me' ? W.me : (W.riv.find(r => r.id === id) || { v: 0 }).v; return d * Math.min(1, 2 * Math.pow(1 - wiSh(v), 3)); };
// ⚖️ Anti-monopoly committee: above 35% your share drifts back to the rivals (0,05 × excess per minute).
const WI_CAP = 0.35, WI_DRIFT = 0.05;
function wiDrift(dt) {
  const W = S.wi, T = wiTot(), s = wiSh(W.me); if (!(T > 0) || s <= WI_CAP) return;
  const a = Math.min(WI_DRIFT * (s - WI_CAP) * dt / 60, s - WI_CAP) * T, rs = T - W.me; if (!(rs > 0)) return;
  W.riv.forEach(r => { r.v += a * r.v / rs; }); W.me -= a;
}
function wiTake(d, id) {
  const W = S.wi; if (!W || !(d > 0)) return 0;
  d = wiEff(d, id);
  const T = wiTot(), oSum = T - (id === 'me' ? W.me : (W.riv.find(r => r.id === id) || { v: 0 }).v);
  if (!(oSum > 0)) { if (id === 'me') wiGain(d * wiK() * 600); return 0; }
  const a = Math.min(d * T, 0.9 * oSum), k = 1 - a / oSum;
  W.riv.forEach(r => { if (r.id !== id) r.v *= k; else r.v += a; });
  if (id === 'me') wiGain(a); else { W.me *= k; wiCacheT = -1e9; frameN++; }
  return a / T;
}
// News rewards: new items store share points (< 1); older ones stored flat 🌍 (≥ 1).
const newsSh = v => !v ? 0 : v < 1 ? v : v / 8000;
function wiNews(n) { if (n.riv) { wiTake(newsSh(n.wi), 'me'); if (n.rwi) wiTake(newsSh(n.rwi), n.riv); } else wiTake(n.deal ? 0.015 : 0.005, 'me'); }
// Passive influence per second.
const wiPassive = () => 1 + 0.1 * roadsSum() + 0.02 * S.ach.length + 0.2 * S.wi.crowns;
const ME_ROW = { id: 'me', e: '🐾', n: 'Імперія К’юті Патуті', me: 1 };
const WI_COL = { me: '#ffb400', cat: '#7a5236', husky: '#6f9fc4', poodle: '#e38db4', dachs: '#c8643a', shep: '#9b7fd1' };
const wiBoard = () => [Object.assign({ v: S.wi.me }, ME_ROW), ...S.wi.riv.map(r => Object.assign({}, RIVALS.find(x => x.id === r.id), { v: r.v }))].sort((a, b) => b.v - a.v);
const wiRank = () => wiBoard().findIndex(x => x.me) + 1;
// All worlds: ×1,5 for each rival below you, ×3 more for first place, ×2 per crown.
function lWorld() {
  if (!S.wi || !townUnlocked()) return 0;
  const t = performance.now(); if (t - wiCacheT < 500) return wiCacheL;
  wiCacheT = t; const r = wiRank(), below = RIVALS.length + 1 - r;
  wiCacheSh = r === 1 ? wiSh(S.wi.me) : 0;
  return (wiCacheL = below * Math.log10(1.5) + (r === 1 ? Math.log10(3) : 0) + S.wi.crowns * L2);
}
// The leader also gets a share of each world's own log: share × 3% (≈1–1,5% at 35–50%).
const WI_SH = 0.03;
const lRadaSh = k => (lWorld(), wiCacheSh ? wiCacheSh * WI_SH * autoT(k) : 0);
const weekDay = d => (d + 3) % 7; // 0 = Monday … 6 = Sunday
const dayStart = d => d * 864e5 + new Date().getTimezoneOffset() * 60000;
// Reward for closing day d at place r.
const CROWN_DAY = 6; // Sunday
const wiDayReward = (r, d) => r === 1 ? (weekDay(d) === CROWN_DAY ? { crown: 1, stars: 20 } : { stars: 30 }) : { stars: [0, 10, 5][r - 1] || 0 };
let wiLastChange = null;
const wiRankChange = () => wiLastChange; // { from, to, season, at } of the last rank change seen while playing
function wiSeason() {
  const W = S.wi, d = dayNum(); if (W.season === d) return;
  let order = null;
  if (W.season > 0 && W.riv.length && W.me > 0 && d > W.season) {
    order = wiBoard().map(x => x.id);
    const r = order.indexOf('me') + 1, days = [W.season];
    // Days you missed are scored at the place you held (at most a week back).
    for (let x = Math.max(W.season + 1, d - 7); x < d; x++) days.push(x);
    let stars = 0, crowns = 0;
    days.forEach((day, i) => {
      const g = wiDayReward(r, day); stars += g.stars; crowns += g.crown || 0;
      W.hist.unshift({ d: day, r, v: Math.round(W.me), s: wiSh(W.me), held: i ? 1 : 0, crown: g.crown || 0 });
    });
    W.hist.length = Math.min(W.hist.length, 10);
    addStars(stars); W.crowns += crowns;
    const n = days.length, rw = [crowns ? `${crowns > 1 ? crowns + ' ' : ''}👑 (усі світи ×${num(Math.pow(2, crowns))} назавжди)` : '', stars ? `${stars}⭐` : ''].filter(Boolean).join(' і ');
    const text = `Імперія К’юті Патуті мала <b>${pctTxt(wiSh(W.me))}</b> частки Ради і посіла <b>${r} місце</b> з ${RIVALS.length + 1}.`
      + (n > 1 ? `<br>Рада тримала твоє місце ще ${n - 1} ${plural(n - 1, 'день', 'дні', 'днів')}: кожен зараховано як #${r}.` : '')
      + (rw ? `<br>Нагорода: <b>${rw}</b>.` : '')
      + (crowns ? '' : `<br>Корону 👑 отримує той, хто перший у неділю опівночі.`);
    setTimeout(() => (sfx[crowns ? 'crown' : r <= 3 ? 'podium' : 'coins'](), buzz(r === 1 ? [60, 40, 60, 40, 160] : [30, 40, 60]),
      modal({ emoji: crowns ? '👑' : r <= 3 ? '🏅' : '🌍', title: `День Світової ради: #${r}${crowns ? ' · корона твоя!' : ''}`, text })), 1500);
  }
  // New season: everyone starts near zero, in the order of the last close (30 s of pace per place).
  W.season = d; W.uses = {}; W.par = Math.max(1, wiPassive()); const P = W.par;
  if (order) { const v = id => (order.length - 1 - order.indexOf(id)) * P * 30 + rand(0, 10) * P; W.me = v('me'); W.riv = RIVALS.map(x => ({ id: x.id, v: v(x.id) })); }
  else { W.me = 0; W.riv = RIVALS.map(x => ({ id: x.id, v: Math.round(rand(0, 60) * x.r * P) })); }
  wiCacheT = -1e9;
}
function wiTick(dt, off) {
  if (!S.wi || !townUnlocked() || !(dt > 0)) return;
  wiSeason(); wiAdvance(dt, off);
}
// Rivals race at their pace × the season's par, slowed when far ahead of you and sped up when far behind,
// so a gap is always closable. Offline nobody passes you: rivals behind grow at most 0,95× your pace,
// rivals ahead at most your pace ("Рада тримала твоє місце").
function wiAdvance(dt, off) {
  const W = S.wi, pas = wiPassive();
  if (!(W.par > 0)) W.par = Math.max(1, pas);
  W.me += pas * dt; W.total += pas * dt;
  if (!off) { wiT += dt; if (wiT >= 10) { W.rate = 0.85 * W.rate + 0.15 * (wiAcc / wiT + pas); wiAcc = 0; wiT = 0; } }
  const P = W.par, c = P * 600, me0 = W.me - pas * dt;
  W.riv.forEach(r => {
    const R = RIVALS.find(x => x.id === r.id); if (!R) return;
    let v = R.r * P * Math.min(1.2, Math.max(0.6, 1.3 * (me0 + c) / (r.v + c)));
    if (off) v = Math.min(v, (r.v > me0 ? 1 : 0.95) * pas); else v *= rand(0.7, 1.3);
    r.v += dt * v;
  });
  wiDrift(dt);
  if (off) wiCacheT = -1e9; // online, lWorld's 500 ms cache picks up rank changes on its own
}
// Offline: the part of the absence before midnight belongs to the old season, which then closes.
function wiOffline(sec) {
  if (!S.wi || !townUnlocked() || !(sec > 0)) return;
  const W = S.wi, d = dayNum();
  if (W.season > 0 && W.season < d && W.riv.length) {
    const pre = Math.min(sec, Math.max(0, (dayStart(W.season + 1) - (now() - sec * 1000)) / 1000));
    if (pre > 0) wiAdvance(Math.min(pre, 86400), true);
    wiSeason();
    const today = Math.min(sec - pre, (now() - dayStart(d)) / 1000);
    if (today > 0) wiAdvance(today, true);
  } else wiTick(Math.min(sec, 86400), true);
}
// Rivals act on your markets: hostile buyouts you can repel, alliances you can sign, bragging.
function rivalMoves(tn) {
  if (!S.wi || !townUnlocked() || tn < rivalNext || !S.wi.riv.length) return;
  rivalNext = tn + rand(200, 420) * 1000;
  const R = mkPick(RIVALS), open = W5.filter(mkOpen), k = mkPick(open), W = MK_W[k], r = Math.random(), id = 'r' + tn.toString(36);
  const st = S.wi.riv.find(x => x.id === R.id);
  let n;
  if (r < 0.5) {
    S.mk.ev.push({ k, l: Math.log10(0.6), until: tn + 120000, id });
    n = { t: `${R.e} ${R.n} переманює покупців: ${W.e} ${W.n} ×0,6 на 2 хв. Відбий за 1⭐ і забери +1% частки Ради`, k, fix: id, until: tn + 120000, bad: 1, riv: R.id, wi: 0.01 };
  } else if (r < 0.8) {
    n = { t: `${R.e} ${R.n} пропонує альянс: ${W.e} ${W.n} ×8 на 3 хв і +3% частки Ради тобі (їм +1,5%) за 2⭐`, k, deal: { c: 2, m: 8, sec: 180 }, until: tn + 150000, riv: R.id, wi: 0.03, rwi: 0.015 };
  } else {
    const d = wiTake(mkPick([0.01, 0.015, 0.02]), R.id);
    n = { t: `${rivalSay(R, st)} · +${pctTxt(d)} частки їм`, riv: R.id };
  }
  n.at = tn; n.id = id; S.mk.news.unshift(n); if (S.mk.news.length > 8) S.mk.news.length = 8;
  toast(n.t + (n.deal || n.fix ? ' · Імперія' : ''), n.deal || n.fix ? () => toEmp('mk') : null); if (n.bad) sfx.error(); else sfx.sparkle();
  mapLive(true);
}
// What ⭐ buy in the Council: lobbying. The price climbs with every use and resets each day (S.wi.uses).
const LOBBY_SH = 0.03;
const WI_OPS = [
  { id: 'council', e: '🏛️', n: 'Лобі у Світовій раді', d: () => `+${pctTxt(wiEff(LOBBY_SH, 'me'))} частки Ради`, go: () => `+${pctTxt(wiTake(LOBBY_SH, 'me'))} частки Ради`, cost: u => Math.ceil(2 * Math.pow(1.5, u)) }
];
function wiOp(O, btn) {
  const u = S.wi.uses[O.id] || 0; if (!spendStars(O.cost(u), btn)) return;
  S.wi.uses[O.id] = u + 1;
  const r0 = wiRank(), before = incL('main'), t = O.go(), r1 = wiRank();
  if (r1 < r0) burst('main', before, `Ти піднявся на #${r1} у Світовій раді!`, 'overtake'); else { toast(`${O.e} ${t}`); sfx.coins(); }
  save(); openMap(true);
}
function renderWorld(node, upd) {
  const W = S.wi; wiSeason();
  const big = h('div', { class: 'big' }), sub = h('small'), dom = h('div', { class: 'ol-note' });
  node.append(h('div', { class: 'mk-top' }, h('div', null, h('small', null, 'Твоя частка Світової ради'), big, sub)), dom);
  const end = () => { const d = new Date(); const ms = (dayNum() + 1) * 864e5 + d.getTimezoneOffset() * 60000 - d.getTime(); return ms; };
  upd.push(() => {
    const r = wiRank();
    setText(big, `🌍 ${pctTxt(wiSh(W.me))} · #${r}`);
    setText(sub, `пасивно +${num(Math.round((W.rate || wiPassive()) * 60))}🌍/хв · день закриється через ${durLong(end() / 1000)}`);
    setText(dom, `Бонус за місце: усі світи ×${xN(lWorld() - W.crowns * L2)}${W.crowns ? ` · корони 👑×${W.crowns}: ще ×${xN(W.crowns * L2)}` : ''}. Опівночі: перше місце 30⭐, друге 10⭐, третє 5⭐. Перше місце в неділю — корона 👑 (×2 назавжди) і 20⭐.`);
  });
  // Rival moves you can answer right now (the same ones as in the news feed).
  const tn = now(), live = S.mk.news.filter(n => n.riv && (n.deal || n.fix) && !n.done && n.until > tn);
  if (live.length) node.append(h('div', { class: 'mk-sec' }, h('div', { class: 'sec-h', style: 'margin:0' }, '⚔️ Ходи суперників'),
    h('div', { class: 'riv-live' }, live.map(n => { const when = h('small'), row = h('div', { class: n.bad ? 'bad' : '' }, h('div', null, h('span', null, n.t), when)); row.append(newsAct(n, row, when, upd)); return row; }))));
  // Leaderboard.
  const board = h('div', { class: 'wi-board' }), pie = h('div', { class: 'wi-pie' }), monoNote = h('div', { class: 'ol-note' });
  upd.push(() => { const sh = wiSh(W.me); monoNote.hidden = sh <= WI_CAP; if (sh > WI_CAP) setText(monoNote, `⚖️ Антимонопольний комітет: поки твоя частка понад ${pctTxt(WI_CAP)}, суперникам щохвилини переходить ${pctTxt(WI_DRIFT * (sh - WI_CAP))}`); });
  const draw = () => {
    const B = wiBoard(), T = Math.max(1, wiTot()), max = Math.max(1, B[0].v), key = B.map(x => x.id + Math.round(x.v / T * 1000)).join();
    if (board.dataset.k === key) return; board.dataset.k = key; board.innerHTML = '';
    pie.innerHTML = ''; B.forEach(x => pie.append(h('i', { style: `width:${(x.v / T * 100).toFixed(2)}%;background:${WI_COL[x.id]}`, title: `${x.n}: ${pctTxt(x.v / T)}` })));
    B.forEach((x, i) => board.append(h('div', { class: 'wi-row' + (x.me ? ' me' : '') },
      h('span', { class: 'wi-pl' }, i === 0 ? '👑' : '#' + (i + 1)), h('span', { class: 'wi-n' }, `${x.e} ${x.n}`), h('b', null, pctTxt(x.v / T)),
      h('div', { class: 'wi-bar' }, h('i', { style: `width:${Math.max(2, x.v / max * 100)}%;background:${WI_COL[x.id]}` })))));
  };
  draw(); upd.push(draw);
  node.append(h('div', { class: 'mk-sec' }, h('div', { class: 'sec-h', style: 'margin:0' }, '🌍 Рейтинг дня'), h('small', null, 'Шість імперій ділять 100% впливу Ради: що забереш ти, втратять суперники. Що більша твоя частка, то менше дають дії'), pie, monoNote, board));
  // Lobbying.
  const O = WI_OPS[0], u = W.uses[O.id] || 0, c = O.cost(u), lb = h('button', { class: 'act sm' }, `${num(c)}⭐`);
  lb.addEventListener('click', () => wiOp(O, lb)); refsCost(lb, () => S.stars >= c);
  const pas = h('div', { class: 'ol-note' });
  upd.push(() => setText(pas, `Щосекунди: +${num(Math.round(wiPassive() * 10) / 10)}🌍 від доріг, досягнень і корон. Ще вплив дають нові рекорди ⭐, ажіотаж, контракти, альянси й відбиті атаки суперників.`));
  node.append(h('div', { class: 'mk-sec' }, h('div', { class: 'mk-sk' }, h('b', null, '🏛️ Лобі у Світовій раді'),
    h('small', null, `+${pctTxt(wiEff(LOBBY_SH, 'me'))} частки Ради${u ? ` · сьогодні вже ${u} ${plural(u, 'раз', 'рази', 'разів')}, наступний дорожчий` : ''}`), lb), pas));
  if (W.hist.length) node.append(h('div', { class: 'mk-sec' }, h('div', { class: 'sec-h', style: 'margin:0' }, '📜 Минулі дні'),
    h('div', { class: 'mk-tags' }, W.hist.map(x => h('span', { class: 'mk-tag' }, `${x.crown ? '👑' : '#' + x.r} · ${x.s != null ? pctTxt(x.s) : num(x.v) + '🌍'}${x.held ? ' · пауза' : ''}`)))));
}
