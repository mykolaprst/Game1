'use strict';
// Boosts of the same kind don't multiply each other. Cookies add +1 to the multiplier up to ×11; after that they add time.
// Every other boost adds its time to the one already running.
function mergeBoosts(list) {
  const t = now(), out = [];
  for (const b of list) {
    if (!b || !(b.until > t)) continue;
    const cookie = b.label === COOKIE;
    const same = out.find(o => o.label === b.label && (cookie || o.mult === b.mult));
    if (!same) out.push(Object.assign({}, b));
    else if (cookie && same.mult < COOKIE_CAP) { same.mult = Math.min(COOKIE_CAP, same.mult + b.mult - 1); same.until = Math.max(same.until, b.until); }
    else same.until += b.until - t;
  }
  return out;
}
// ================= STATE =================
// Currencies: money (each world's own ₴ till, a log), medals (log), stars and treats (plain numbers).
const W5 = ['main', 'town', 'fab', 'port', 'lab']; // the farm and the four permanent worlds
function fresh() {
  return {
    v: 4, money: ZERO, run: ZERO, total: ZERO, medals: ZERO, medalsEarned: ZERO, league: 0, runT: 0, runA: 0, runTap: 0, medAt: 12, style: '', lg0: 8, // lg0: the last league on the short ×10 steps
    stars: 0, starsEarned: 0, treats: 0,
    legacy: 0, legacySh: 0, // «Спадок» of a pre-5.0 save: flat log and share of a world's own log, for all worlds
    biz: BIZ.map((_, i) => ({ lvl: i === 0 ? 1 : 0, prog: 0, running: false, mgr: false })),
    upg: [], tap: 0, resets: 0, started: now(), saved: now(), resetAt: 0, // set only by a real hard reset, so a brand-new device never outranks the cloud save
    stats: { taps: 0, gold: 0, herd: 0, frenzy: 0, orders: 0, rhythm: 0, levels: 0, starts: 0 },
    ach: [], boosts: [], orders: [null, null, null], orderAt: [0, 0, 0],
    daily: null, // { day, ids, prog, claimed }: three challenges and the chest
    streak: { count: 0, last: -99, freezeWeek: -1, days: [] }, pending: ZERO,
    shop: {}, perks: {}, // levels by id: Скарбничка (⭐) and medal skills (🏅)
    ev: null, town: null, fab: null, port: null, lab: null, seen: {},
    mk: { mag: {}, route: {}, ev: [], news: [], hypes: 0 }, // mag = last rewarded power of ten, route = road levels
    ap: { turbo: 0, night: 0 },
    wi: { season: -1, me: 0, rate: 0, riv: [], crowns: 0, uses: {}, hist: [], total: 0, par: 0 },
    story: { ch: -1 },
    imp: { q: 0, n: 0, sig: 0, r: 1, log: [] }, tel: [], // ⚡ Імпульс: q = charge 0..1, n = fired, sig = mean stall while charging
    star: { tw: 0, got: 0 }, // tw = levels of the 🗼 Зоряна вежа, got = ⭐ from the steady income (stats)
    auto: Object.fromEntries(W5.map(k => [k, { on: true, lv: 0 }])) // head managers
  };
}
function normalize(o) {
  if (!o || typeof o !== 'object') return null;
  if ((o.v || 2) < 3) toLogs(o);
  if (o.v < 4) toV4(o);
  for (const k of V3_KEYS) delete o[k]; // an old client may have written them back
  const oldLg = o.lg0 === undefined, oldRun = o.runT === undefined;
  const f = fresh(), fin = v => typeof v === 'number' && isFinite(v), isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  for (const k of Object.keys(f)) if (o[k] === undefined) o[k] = f[k];
  // Broken numbers (NaN, null, strings) would poison every sum: fall back to safe values.
  const nums = (x, keys) => keys.forEach(k => { if (!fin(x[k]) || x[k] < 0) x[k] = 0; });
  for (const k of ['money', 'run', 'total', 'pending', 'medals', 'medalsEarned']) if (!fin(o[k])) o[k] = ZERO;
  nums(o, ['tap', 'resets', 'league', 'stars', 'starsEarned', 'treats', 'legacy', 'legacySh', 'resetAt']);
  // A save from before the longer league steps keeps every league it had earned; only the next ones are farther apart.
  o.league = Math.floor(o.league); o.lg0 = oldLg ? Math.max(8, o.league, Math.floor(o.medalsEarned - Math.log10(25)) + 1) : fin(o.lg0) ? Math.max(8, Math.floor(o.lg0)) : 8;
  // 5.2 has fewer milestones (22 instead of 80 up to level 2000). What the open businesses would lose is paid back
  // in full as «Спадок», and the medals of a running empire stay at full strength.
  if (oldRun) {
    let lost = 0; const cnt = l => Math.min(80, Math.floor(l / 25)) - msCount(l);
    for (const k of ['main', 'town', 'fab', 'port', 'lab']) { const B = k === 'main' ? o.biz : o[k] && o[k].biz; if (Array.isArray(B)) for (const b of B) if (b && fin(b.lvl)) lost = Math.max(lost, cnt(b.lvl)); }
    o.legacy += lost * L2; o.runT = 1e5; o.medAt = 10; // and the first medal keeps its old price
  }
  nums(o, ['runT', 'runA', 'runTap']); o.runTap = Math.min(o.runTap, (isObj(o.stats) && fin(o.stats.taps) && o.stats.taps) || 0); if (o.medAt !== 10) o.medAt = 12; if (!STYLE.some(x => x.id === o.style)) o.style = '';
  o.treats = Math.floor(o.treats); o.legacySh = Math.min(0.03, o.legacySh);
  // Nested objects: missing keys come from fresh(), wrong types are replaced.
  for (const k of ['stats', 'streak', 'mk', 'ap', 'wi', 'star', 'imp', 'story']) o[k] = Object.assign(f[k], isObj(o[k]) ? o[k] : {});
  { const s = {}; for (const k in fresh().stats) s[k] = fin(o.stats[k]) ? o.stats[k] : 0; o.stats = s; }
  nums(o.streak, ['count']); if (!Array.isArray(o.streak.days)) o.streak.days = [];
  { const d = o.daily, three = (a, ok) => Array.isArray(a) && a.length === 3 && a.every(ok);
    if (!isObj(d) || !fin(d.day) || !three(d.ids, x => !!DAILY[x]) || !three(d.prog, x => fin(x) && x >= 0)) o.daily = null; }
  o.ach = Array.isArray(o.ach) ? [...new Set(o.ach)].filter(id => ACH.some(a => a.id === id)) : [];
  o.boosts = Array.isArray(o.boosts) ? mergeBoosts(o.boosts) : [];
  // Levels: whole, not negative, never past an item's max.
  const levels = (map, items) => { const m = {}; if (isObj(map)) for (const X of items) { const l = Math.floor(map[X.id]); if (l > 0 && isFinite(l)) m[X.id] = Math.min(l, X.max || Infinity); } return m; };
  o.shop = levels(o.shop, SHOP); o.perks = levels(o.perks, PERKS);
  { const a = isObj(o.auto) ? o.auto : {}; o.auto = {}; for (const k of W5) { o.auto[k] = Object.assign({ on: true, lv: 0 }, a[k]); nums(o.auto[k], ['lv']); } }
  o.ap = { turbo: o.ap.turbo, night: o.ap.night }; nums(o.ap, ['turbo', 'night']);

  // Worlds.
  const ids = u => [...new Set(Array.isArray(u) ? u.filter(x => Number.isInteger(x) && x >= 0 && x < 1e5) : [])];
  const badBiz = (arr, B) => !Array.isArray(arr) || arr.length !== B.length || arr.some(b => !b || typeof b !== 'object');
  const fixBiz = arr => arr.forEach(b => { nums(b, ['lvl', 'prog']); b.lvl = Math.floor(b.lvl); });
  if (badBiz(o.biz, BIZ)) o.biz = f.biz; else fixBiz(o.biz);
  o.upg = ids(o.upg);
  for (const [k, B] of [['ev', EV_BIZ], ['town', TOWN_BIZ], ['fab', FAB_BIZ], ['port', PORT_BIZ], ['lab', LAB_BIZ]]) {
    const L = o[k]; if (!L) continue;
    if (badBiz(L.biz, B)) { o[k] = null; continue; }
    fixBiz(L.biz); L.upg = ids(L.upg); nums(L, ['tier']);
    if (!fin(L.money)) L.money = ZERO; if (!fin(L.total)) L.total = ZERO;
  }
  if (o.ev) o.ev.upg = o.ev.upg.filter(u => u < EV_UPG.length);
  if (o.lab && !isObj(o.lab.res)) o.lab.res = {};
  if (!isObj(o.seen)) o.seen = {};
  if (!Array.isArray(o.orders) || o.orders.length !== 3) { o.orders = f.orders; o.orderAt = f.orderAt; }
  o.orders.forEach(x => { if (x && x.type === 'earn' && !fin(x.got)) x.got = fin(x.base) ? lsub(o.total, x.base) : ZERO; });
  if (!o.day0 || !fin(o.day0.t)) o.day0 = null;

  // Impulse and telemetry.
  nums(o.imp, ['q', 'n', 'sig']); o.imp.q = Math.min(1, o.imp.q); o.imp.sig = Math.min(1, o.imp.sig);
  if (!(o.imp.r > 0.1 && o.imp.r < 10)) o.imp.r = 1;
  o.imp.log = Array.isArray(o.imp.log) ? o.imp.log.filter(x => x && isFinite(x.k)).slice(-20) : [];
  o.tel = Array.isArray(o.tel) ? o.tel.filter(x => Array.isArray(x) && x.length === 6 && x.every(fin)).slice(-180) : [];

  // Empire: roads, news, Council, stars, chronicle.
  for (const k of ['mag', 'route']) if (!isObj(o.mk[k])) o.mk[k] = {};
  for (const k in o.mk.route) if (!fin(o.mk.route[k]) || o.mk.route[k] < 0) delete o.mk.route[k];
  for (const k of ['ev', 'news']) o.mk[k] = Array.isArray(o.mk[k]) ? o.mk[k].filter(x => x && typeof x === 'object').slice(0, 12) : [];
  nums(o.mk, ['hypes']);
  nums(o.wi, ['me', 'rate', 'crowns', 'total', 'par']); if (!fin(o.wi.season)) o.wi.season = -1;
  o.wi.riv = Array.isArray(o.wi.riv) ? o.wi.riv.filter(r => r && fin(r.v)) : []; if (!isObj(o.wi.uses)) o.wi.uses = {};
  o.wi.hist = Array.isArray(o.wi.hist) ? o.wi.hist.filter(isObj).slice(0, 10) : [];
  nums(o.star, ['tw', 'got']); o.star.tw = Math.floor(o.star.tw);
  o.story = { ch: Number.isInteger(o.story.ch) ? Math.max(-1, Math.min(12, o.story.ch)) : -1 };
  return o;
}
let S = loadState() || fresh();
// The buy amount is remembered on this device; after the first new empire the default is «До ×2».
let tab = 'biz', buyN = [1, 10, 100, 'next', 'max'].includes(SET.buyN) ? SET.buyN : S.resets ? 'next' : 1;

// Runtime-only state (not saved).
let lastInput = performance.now(); // last user input, for the battery-friendly frame rate
let beatOn = true, autoSq = 0, heat = 0, lastTap = 0, frenzyUntil = 0, offlineCalc = false;
let nextGold = now() + rand(40, 70) * 1000, gold = null;
let nextEscape = now() + rand(100, 160) * 1000, escape = null;
let world = 'main', autoUntil = 0, autoAcc = 0;
const evNotes = [];
