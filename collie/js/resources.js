'use strict';
// ================= ICONS, REWARDS, TREATS =================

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
  '🍪': () => ART.t.x2, '📯': () => ART.t.auto, '🥏': () => ART.toy.frisbee, '\uE006': () => ART.steward,
  '🏘': () => ART.town[0], '🏭': () => ART.fab[1], '🔗': 'portal',
  '\uE009': () => ART.port[2], '\uE00A': () => ART.lab[0], '\uE00B': () => ART.map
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

// ---- Rewards: { stars, treats, medals } ----
const RES = { stars: '⭐', treats: '🍪', medals: '🏅' };
const resText = r => Object.entries(r).filter(([, n]) => n > 0).map(([k, n]) => `+${n}${RES[k]}`).join(' '); // icons, for tight places
const RES_W = { stars: ['зірка', 'зірки', 'зірок'], treats: ['смаколик', 'смаколики', 'смаколиків'], medals: ['медаль', 'медалі', 'медалей'] };
const resWords = r => Object.entries(r).filter(([, n]) => n > 0).map(([k, n]) => `+${n} ${plural(n, ...RES_W[k])}`).join(', ');
function grant(r) {
  if (r.stars) addStars(r.stars);
  if (r.treats) S.treats += r.treats;
  if (r.medals) S.medals = ladd(S.medals, LG(r.medals));
  updateSceneBtns();
  return resWords(r);
}
// Every ⭐ comes through here, so the lifetime count stays right. Returns the text to add to a toast.
let starGain = 0; // shown as one «+N» at the ⭐ chip
function addStars(n) { if (!(n > 0)) return ''; S.stars += n; S.starsEarned += n; starGain += n; return `, +${n} ${plural(n, ...RES_W.stars)}`; }
function spendStars(c, btn) {
  if (S.stars >= c) { S.stars -= c; return true; }
  if (btn) deny(btn);
  toast(`⭐ Не вистачає зірок: треба ${num(c)}, а в тебе ${num(Math.floor(S.stars))}. Їх дають за замовлення, скриню дня й золотих овець`);
  return false;
}
// ---- 🍪 Treats ----
function useTreat(kind, btn) {
  if (!TREATS[kind]) return false;
  if (S.treats < 1) { if (btn) deny(btn); return false; }
  S.treats--;
  if (kind === 'x2') { addBoost(2, 600, COOKIE); const b = S.boosts.find(x => x.label === COOKIE); celebrate(`🍪 Ще ${durW((b.until - now()) / 1000)} Ферма заробляє ${times(b.mult)} більше`, 'gold'); }
  if (kind === 'warp') { const v = incomeFor(3600); earn(v); celebrate(`⏳ Дохід за цілу годину: +${money(v)}`, 'coins'); }
  if (kind === 'auto') { autoUntil = Math.max(now(), autoUntil) + 60000 * boostDur(); renderEvents(); celebrate('📯 Зграя жене овець замість тебе!', 'bark'); }
  updateSceneBtns(); save();
  return true;
}
