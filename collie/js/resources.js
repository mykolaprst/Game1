'use strict';
// ================= RESOURCES: treats, balls, platinum =================

// ---- Icons: every emoji in game text is drawn as a clay icon from the icons sprite (8×8) ----
const IC_ORDER = 'sheep fire medal sparkle dog gift bone paw box flag farm drum up scroll tap snow party cloud gear trophy globe rocket veteran moneybag backpack rain basket star lock bolt scissors yarn cheese grad clapper bronze silver goldmedal wolf coins crown note calendar bank nose moon wave shell bulb target sun thumb warn wall clock heart coin portal sign clover sound hourglass search doghouse'.split(' ');
const EMO = {
  '🐑': 'sheep', '🔥': 'fire', '🏅': 'medal', '✨': 'sparkle', '🐕': 'dog', '🎁': 'gift', '🦴': 'bone', '🐾': 'paw',
  '📦': 'box', '🏁': 'flag', '❄': 'snow', '👆': 'tap', '🏡': 'farm', '🥁': 'drum', '⏳': 'hourglass', '⬆': 'up',
  '📜': 'scroll', '🎉': 'party', '☁': 'cloud', '⚙': 'gear', '🏆': 'trophy', '🌍': 'globe', '🚀': 'rocket', '🎖': 'veteran',
  '💰': 'moneybag', '🎒': 'backpack', '↩': 'sign', '🌧': 'rain', '🧺': 'basket', '🌟': 'star', '🔒': 'lock', '⚡': 'bolt',
  '✂': 'scissors', '🧶': 'yarn', '🧀': 'cheese', '🎓': 'grad', '🎬': 'clapper', '🥉': 'bronze', '🥈': 'silver', '🥇': 'goldmedal',
  '🐺': 'wolf', '💯': 'coins', '👑': 'crown', '🎵': 'note', '📅': 'calendar', '🏦': 'bank', '👃': 'nose', '🌙': 'moon',
  '🌊': 'wave', '🐚': 'shell', '💡': 'bulb', '🎯': 'target', '☀': 'sun', '👍': 'thumb', '⚠': 'warn', '🧱': 'wall',
  '🎾': () => ART.ball, '🍪': () => ART.t.x2, '📯': () => ART.t.auto, '🥏': () => ART.toy.frisbee, '\uE001': () => ART.plat,
  '\uE002': () => ART.goods, '\uE004': () => ART.rep, '\uE005': () => ART.wool, '\uE006': () => ART.steward,
  '🏘': () => ART.town[0], '🏭': () => ART.fab[1], '🪙': 'coin', '🔗': 'portal',
  '\uE007': () => ART.portCoin, '\uE008': () => ART.idea, '\uE009': () => ART.port[2], '\uE00A': () => ART.lab[0], '\uE00B': () => ART.map
};
const EMO_RE = new RegExp('(?:' + Object.keys(EMO).sort((a, b) => b.length - a.length).join('|') + ')\uFE0F?', 'gu');
const IC_CACHE = new Map();
function icon(ch) {
  const v = EMO[ch.replace(/\uFE0F/g, '')], key = typeof v === 'function' ? v() : v;
  let el = IC_CACHE.get(key);
  if (!el) {
    if (typeof v === 'function') el = img(key, 'ic');
    else {
      const n = IC_ORDER.indexOf(v); el = document.createElement('i'); el.className = 'ic';
      el.style.backgroundPosition = `${(n % 8) * 100 / 7}% ${Math.floor(n / 8) * 100 / 7}%`;
    }
    el.setAttribute('aria-hidden', 'true'); IC_CACHE.set(key, el);
  }
  return el.cloneNode(true);
}
const SKIP_IC = new Set(['SCRIPT', 'STYLE', 'TITLE', 'TEXTAREA', 'INPUT', 'OPTION']);
function iconText(t) {
  const s = t.data; EMO_RE.lastIndex = 0;
  if (!EMO_RE.test(s) || !t.parentNode || SKIP_IC.has(t.parentNode.nodeName)) return;
  EMO_RE.lastIndex = 0;
  const frag = document.createDocumentFragment(); let last = 0, m;
  while ((m = EMO_RE.exec(s))) {
    if (m.index > last) frag.append(s.slice(last, m.index));
    frag.append(icon(m[0])); last = m.index + m[0].length;
  }
  if (last < s.length) frag.append(s.slice(last));
  t.replaceWith(frag);
}
function iconize(root) {
  if (root.nodeType === 3) return iconText(root);
  if (root.nodeType !== 1 || SKIP_IC.has(root.nodeName)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) list.push(w.currentNode);
  list.forEach(iconText);
}
new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') iconText(m.target); else m.addedNodes.forEach(iconize); } })
  .observe(document.body, { childList: true, subtree: true, characterData: true });
iconize(document.body);

const RES = {
  x2: { e: '🍪', art: () => ART.t.x2 }, warp: { e: '⏳', art: () => ART.t.warp }, auto: { e: '📯', art: () => ART.t.auto },
  balls: { e: '🎾', art: () => ART.ball }, plat: { e: '\uE001', art: () => ART.plat }, medals: { e: '🏅' }
};
const resText = r => Object.entries(r).filter(([, n]) => n > 0).map(([k, n]) => `${RES[k].e}×${n}`).join(' ');
function grant(r) {
  for (const [k, n] of Object.entries(r)) {
    if (!(n > 0)) continue;
    if (k in S.inv) S.inv[k] += n;
    else if (k === 'medals') S.medals = ladd(S.medals, LG(n));
    else S[k] = (S[k] || 0) + n;
  }
  updateSceneBtns();
  return resText(r);
}
const treatCount = () => S.inv.x2 + S.inv.warp + S.inv.auto;
const pieMult = () => !offlineCalc && (S.pieUntil || 0) > now() ? 3 : 1;
const RECIPES = [
  { n: 'Святковий пиріг', d: 'Усі п’ять світів заробляють ×3 протягом 30 хв (Комора й Довгий нюх подовжують). Ще один пиріг додає час.', cost: 10, art: () => ART.goods,
    need: () => !!S.town, lock: 'Відкривається з Містечком',
    go: n => { S.pieUntil = Math.max(now(), S.pieUntil || 0) + n * 1800e3 * boostDur(); renderEvents(); celebrate(`🏘 Святковий пиріг: усі світи ×3 · ${durLong((S.pieUntil - now()) / 1000)}`, 'fanfare'); } },
  { n: 'Пекарня', d: '5 печивок → 1 тенісний м’ячик для Скарбнички', cost: 5, bulk: true, art: () => ART.ball,
    go: n => { S.balls += n; celebrate(`🎾 +${num(n)} ${plural(n, 'м’ячик', 'м’ячики', 'м’ячиків')} з пекарні`, 'coins'); } },
  { n: 'Платиновий торт', d: '60 печивок → 1 платинова вівця', cost: 60, bulk: true, art: () => ART.plat,
    go: n => { S.plat += n; celebrate(`\uE001 +${num(n)} ${plural(n, 'платинова вівця', 'платинові вівці', 'платинових овець')}`, 'fanfare'); } }
];
function useTreat(k, btn) {
  if (!(S.inv[k] > 0)) return deny(btn);
  S.inv[k]--;
  if (k === 'x2') { addBoost(2, 600, 'Печиво'); const b = S.boosts.find(x => x.label === COOKIE); celebrate(`🍪 Прибуток ×${b.mult}${b.mult >= COOKIE_CAP ? ' (максимум, далі додається час)' : ''} · ${durLong((b.until - now()) / 1000)}`, 'gold'); }
  if (k === 'warp') { const v = incomeFor(3600); earn(v); celebrate(`⏳ Стрибок у часі: +${money(v)}`, 'coins'); }
  if (k === 'auto') { autoUntil = Math.max(now(), autoUntil) + 60000 * boostDur(); renderEvents(); celebrate('📯 Зграя тапає за тебе!', 'bark'); }
  updateSceneBtns(); save();
}
function openPantry() {
  const rows = Object.entries(TREATS).map(([k, T]) => {
    const btn = h('button', { class: 'act' }, 'З’їсти');
    btn.addEventListener('click', () => { useTreat(k, btn); if (S.inv[k] >= 0) cnt.textContent = '×' + S.inv[k]; setOff(btn, !S.inv[k]); });
    setOff(btn, !S.inv[k]);
    const cnt = h('span', { class: 'cnt' }, '×' + S.inv[k]);
    return h('div', { class: 'item', style: 'text-align:left' }, h('div', { class: 'pic' }, img(RES[k].art(), 'icon')), h('div', null, h('h3', null, T.n, ' ', cnt), h('p', null, T.d)), btn);
  });
  // Cookie recipes: a way to spend a big pile of cookies.
  const cookieCnt = rows[0].querySelector('.cnt');
  const recipes = RECIPES.map(R => {
    const locked = R.need && !R.need();
    const btn = h('button', { class: 'act' }, '🍪 ' + R.cost);
    const all = R.bulk ? h('button', { class: 'btn-ghost' }, 'Усе') : null;
    const go = (times, b) => {
      if (locked) return deny(b);
      const n = Math.min(times, Math.floor(S.inv.x2 / R.cost));
      if (n < 1) return deny(b);
      S.inv.x2 -= n * R.cost; R.go(n);
      cookieCnt.textContent = '×' + S.inv.x2;
      recipes.forEach(r => r.sync()); updateSceneBtns(); save();
    };
    btn.addEventListener('click', () => go(1, btn));
    if (all) all.addEventListener('click', () => go(Infinity, all));
    const row = h('div', { class: 'item recipe' + (locked ? ' locked-item' : ''), style: 'text-align:left' }, h('div', { class: 'pic' }, img(R.art(), 'icon')),
      h('div', null, h('h3', null, R.n), h('p', null, locked ? R.lock : R.d)), h('div', { class: 'rc-acts' }, btn, all));
    row.sync = () => { setOff(btn, locked || S.inv.x2 < R.cost); if (all) setOff(all, locked || S.inv.x2 < R.cost * 2); };
    row.sync();
    return row;
  });
  modal({ emoji: null, title: '🎒 Ласощі', node: h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, rows,
    h('div', { class: 'sec-h', style: 'margin:6px 0 0' }, '🍪 Рецепти з печива'), recipes,
    h('p', { style: 'font-size:12.5px;color:var(--dim)' }, 'Ласощі дають скриня дня, замовлення, кістки-сюрпризи, події та «Прорив». Бережи їх для моменту, коли застряг.')),
    actions: [{ label: 'Закрити', primary: true }] });
}
function updateSceneBtns() {
  const pb = $('pantryBtn'), n = treatCount();
  if (n > 0) S.pantrySeen = 1;
  pb.hidden = world !== 'main' || !S.pantrySeen;
  if (!pb.hidden) { pb.innerHTML = ''; pb.append(img(ART.t.x2), String(n)); pb.classList.toggle('glow', n > 0 && !!brkWall()); }
  // The event world lives in the bottom nav, away from the tap area.
  ensureLayers();
  if (worldsSig() !== worldsKey) renderWorlds();
  else if (evUnlocked()) { ensureEv(); const d = $('worlds').querySelector('.wd-ev .dot'); if (d) d.hidden = world === 'ev' || S.evSeen === S.ev.k; }
}
