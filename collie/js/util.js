'use strict';
// ================= HELPERS =================
const $ = id => document.getElementById(id);
const UNITS = ['', ' тис', ' млн', ' млрд', ' трлн', ' квдрлн', ' квінтлн', ' секстлн', ' септлн', ' октлн', ' нонлн', ' децлн', ' ундецлн', ' дуодецлн', ' тредецлн', ' кватордецлн', ' квіндецлн'];
const short = v => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.0+$/, '').replace('.', ','); // «1 тис», not «1,00 тис»
function num(n) {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1).replace('.', ',') : Math.floor(n).toLocaleString('uk-UA');
  let k = Math.floor(Math.log10(n) / 3), v = n / Math.pow(1000, k);
  if (v >= 999.5) { k++; v /= 1000; }
  if (k >= UNITS.length) return numL(Math.log10(n));
  return short(v) + UNITS[k];
}
// ===== Big numbers =====
// Money, earnings and medals are kept as base-10 logarithms ("the tag" of a number), so there is no upper limit.
// ZERO means "nothing": JSON can't store -Infinity.
const ZERO = -1e300, L2 = Math.log10(2), L3 = Math.log10(3), L15 = Math.log10(1.5);
const LG = x => x > 0 ? Math.log10(x) : ZERO;
const pw = a => a > -300 ? Math.pow(10, a) : 0;
const has = a => a > -1e299;
function ladd(a, b) { if (a < b) { const t = a; a = b; b = t; } if (!has(b) || a - b > 17) return a; return a + Math.log10(1 + Math.pow(10, b - a)); }
function lsub(a, b) { if (!has(b)) return a; if (b >= a) return ZERO; const d = b - a; if (d < -17) return a; return a + Math.log10(1 - Math.pow(10, d)); }
const lsum = arr => arr.reduce(ladd, ZERO);
// Past the named units numbers get letter tags, as in idle games: aa, ab … zz, aaa …
function tagOf(n) { let len = 2, span = 676; while (n >= span) { n -= span; len++; span *= 26; } let t = ''; for (let i = 0; i < len; i++) { t = String.fromCharCode(97 + n % 26) + t; n = Math.floor(n / 26); } return t; }
function numL(a) {
  if (!has(a)) return '0';
  if (!isFinite(a)) return '∞';
  if (a < 3) { const v = Math.pow(10, a), r = Math.round(v); return num(Math.abs(v - r) < 1e-6 ? r : v); }
  if (SET.sci && a >= 6) return sciL(a);
  let k = Math.floor(a / 3), v = Math.pow(10, a - 3 * k);
  if (v >= 999.5) { k++; v /= 1000; }
  return short(v) + (k < UNITS.length ? UNITS[k] : ' ' + tagOf(k - UNITS.length));
}
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sciL = a => { const e = Math.floor(a + 1e-9), m = Math.pow(10, a - e); return m.toFixed(2).replace('.', ',') + '×10' + String(e).replace(/\d/g, d => SUP[d]); };
const money = a => '₴' + numL(a);
// Writes text only when it changed: no DOM churn, no icon re-scans, no flicker.
// The last string is kept on the element (el.__t): emoji are swapped for icons after the write,
// so comparing with textContent would never match and rewrite every frame.
// Elements written through setText must not be written any other way.
const setText = (el, s) => { s = '' + s; if (el && el.__t !== s) { el.__t = s; el.textContent = s; } };
const setHid = (el, v) => { v = !!v; if (el && el.hidden !== v) el.hidden = v; };
// Costs in log form: price of n levels starting from level L.
const lvlCost = (B, L, n) => B.lc + (L + n) * B.lk + Math.log10(1 - Math.pow(10, -n * B.lk)) - Math.log10(B.coef - 1);
const lvlAfford = (B, L, m) => Math.max(0, Math.floor(ladd(m - B.lc - L * B.lk + Math.log10(B.coef - 1), 0) / B.lk + 1e-9));
// Past level 2000 speed no longer doubles; instead every 100 levels double the profit.
// Saves from before 5.2 (S.oldMs) keep the milestones they grew up with: every 25 levels.
const msCount = l => S.oldMs ? Math.min(80, Math.floor(l / 25)) : l < 25 ? 0 : l < 50 ? 1 : l < 100 ? 2 : 2 + Math.min(20, Math.floor(l / 100)); // MILESTONES passed
const deep = l => l > 2000 ? Math.floor((l - 2000) / 100) : 0;
function dur(s) {
  if (s < 1) return s.toFixed(1).replace('.', ',') + ' с';
  s = Math.ceil(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  if (m) return `${m}:${String(sec).padStart(2, '0')}`;
  return sec + ' с';
}
const durLong = s => s >= 86400 ? `${Math.floor(s / 86400)} д ${Math.floor(s % 86400 / 3600)} год` : dur(s);
// ---- Words for people: a multiplier, a span of time and a counted thing written out in full ----
// «вдвічі», «у 5 разів», «у 1,7 раза». timesL takes log10, times takes the number.
function timesL(a) {
  const s = numL(a).replace(/,0+$/, '');
  if (s === '2') return 'вдвічі'; if (s === '3') return 'втричі';
  return `${/^11(\D|$)/.test(s) ? 'в' : 'у'} ${s} ${/^\d+$/.test(s) ? plural(+s, 'раз', 'рази', 'разів') : a < 3 ? 'раза' : 'разів'}`;
}
const times = n => timesL(Math.log10(n));
function durW(s) {
  if (s < 60) { s = Math.max(1, Math.ceil(s)); return `${s} ${plural(s, 'секунду', 'секунди', 'секунд')}`; }
  if (s < 5400) { const m = Math.round(s / 60); return `${m} ${plural(m, 'хвилину', 'хвилини', 'хвилин')}`; }
  if (s < 172800) { const x = Math.round(s / 3600); return `${x} ${plural(x, 'годину', 'години', 'годин')}`; }
  const d = Math.round(s / 86400); return `${d} ${plural(d, 'день', 'дні', 'днів')}`;
}
const starsW = n => `${num(n)} ${n >= 1000 ? 'зірок' : plural(Math.floor(n), 'зірка', 'зірки', 'зірок')}`;
const levelsW = n => `${num(n)} ${plural(n, 'рівень', 'рівні', 'рівнів')}`;
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}
const rand = (a, b) => a + Math.random() * (b - a);
const now = () => Date.now();
function dayNum() { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); }
const weekNum = () => Math.floor((dayNum() + 3) / 7); // weeks start on Monday
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const COOKIE = 'Печиво', COOKIE_CAP = 11;
const SAVE = 'collie-tycoon-v2', SAVE_V1 = 'collie-tycoon-v1', SETTINGS = 'collie-settings';

// ================= SETTINGS =================
const SET = Object.assign({ vib: true, sound: true, music: false, calm: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) }, store.get(SETTINGS) || {});
let batLow = false;
const saverOn = () => !!SET.saver || batLow;
const saveSettings = () => { store.set(SETTINGS, SET); document.body.classList.toggle('calm', SET.calm); document.body.classList.toggle('saver', saverOn()); };
