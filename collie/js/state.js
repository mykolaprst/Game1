'use strict';
// Boosts of the same kind don't multiply each other. Cookies add +1 to the multiplier up to ×11; after that they add time.
// Every other boost adds its time to the one already running.
function mergeBoosts(list) {
  const t = now(), out = [];
  for (const b of list) {
    if (!(b.until > t)) continue;
    const cookie = b.label === COOKIE;
    const same = out.find(o => o.label === b.label && (cookie || o.mult === b.mult));
    if (!same) out.push(Object.assign({}, b));
    else if (cookie && same.mult < COOKIE_CAP) { same.mult = Math.min(COOKIE_CAP, same.mult + b.mult - 1); same.until = Math.max(same.until, b.until); }
    else same.until += b.until - t;
  }
  return out;
}
// ================= STATE =================
function fresh() {
  return {
    v: 3, money: ZERO, run: ZERO, total: ZERO, medals: ZERO, medalsEarned: ZERO, league: 0,
    biz: BIZ.map((_, i) => ({ lvl: i === 0 ? 1 : 0, prog: 0, running: false, mgr: false })),
    upg: [], tap: 0, resets: 0, started: now(), saved: now(), resetAt: 0, // set only by a real hard reset, so a brand-new device never outranks the cloud save
    stats: { taps: 0, gold: 0, herd: 0, frenzy: 0, orders: 0, rhythm: 0, levels: 0, races: 0, bones: 0, dailies: 0 },
    ach: [], boosts: [], orders: [null, null, null], orderAt: [0, 0, 0], daily: null,
    streak: { count: 0, last: -99, freezeWeek: -1, days: [] }, week: { k: -1, pts: 0, best: 0, tier: 0 }, pending: ZERO,
    inv: { x2: 0, warp: 0, auto: 0 }, balls: 0, plat: 0, toys: [], plats: [], perks: {}, ev: null,
    toyLv: {}, platLv: {}, town: null, fab: null, port: null, lab: null, seen: {},
    mk: { inf: 5, earned: 0, mag: {}, route: {}, ev: [], news: [], sk: {}, hypes: 0 },
    ap: { turbo: 0, bulk: 0, night: 0, stake: 0 },
    wi: { season: -1, me: 0, rate: 0, riv: [], crowns: 0, uses: {}, hist: [], total: 0, par: 0 },
    story: { ch: -1 },
    // Weekly «Кубок Світової ради»: daily closes give Cup points, Sunday's rollover runs the final.
    // votes = lifetime Cup points, champ = Cups won, laurels = 🌿 (+10% all worlds each, max 10), fin = last final.
    rada: { wk: -1, pts: { me: 0, cat: 0, husky: 0, poodle: 0, dachs: 0, shep: 0 }, days: {}, votes: 0, champ: 0, laurels: 0, fin: null },
    imp: { q: 0, n: 0, sig: 0, r: 1, log: [] }, tel: [], // ⚡ Імпульс: q = charge 0..1, n = fired, sig = mean stall while charging
    star: { tw: 0, got: 0 }, // ⭐ Зірки: tw = levels of the 🗼 Зоряна вежа, got = stars from the steady income (stats)
    eco: { on: 0, v: 2, cap: ZERO, c: [0, 0, 0, 0, 0, 0], off: 0, audits: 0, smug: 0, smugAt: 0, ag: { up: { lv: 0, on: true }, deal: { lv: 0, on: true } } },
    auto: { main: { on: true, lv: 0 }, town: { on: true, lv: 0 }, fab: { on: true, lv: 0 }, port: { on: true, lv: 0 }, lab: { on: true, lv: 0 } }
  };
}
// v2 saves kept plain numbers; v3 keeps logarithms.
function toLogs(o) {
  for (const k of ['money', 'run', 'total', 'pending', 'medals', 'medalsEarned']) o[k] = LG(o[k] || 0);
  for (const w of ['ev', 'town', 'fab']) if (o[w]) { o[w].money = LG(o[w].money || 0); o[w].total = LG(o[w].total || 0); }
  if (Array.isArray(o.orders)) o.orders.forEach(x => { if (x && x.type === 'earn') { x.base = LG(x.base || 0); x.need = LG(x.need || 0); } });
  o.v = 3;
}
function normalize(o) {
  if (!o || typeof o !== 'object') return null;
  if ((o.v || 2) < 3) toLogs(o);
  const f = fresh();
  for (const k of Object.keys(f)) if (o[k] === undefined) o[k] = f[k];
  o.stats = Object.assign(f.stats, o.stats);
  o.streak = Object.assign(f.streak, o.streak);
  o.week = Object.assign(f.week, o.week);
  o.inv = Object.assign(f.inv, o.inv);
  if (!o.perks || typeof o.perks !== 'object') o.perks = {};
  if (Array.isArray(o.boosts)) o.boosts = mergeBoosts(o.boosts);
  // v3 kept owned toys as a list; they become level 1.
  if (!o.toyLv || typeof o.toyLv !== 'object') o.toyLv = {};
  if (!o.platLv || typeof o.platLv !== 'object') o.platLv = {};
  (o.toys || []).forEach(id => { o.toyLv[id] = Math.max(1, o.toyLv[id] || 0); });
  (o.plats || []).forEach(id => { o.platLv[id] = Math.max(1, o.platLv[id] || 0); });
  o.toys = []; o.plats = [];
  { const a = o.auto || {}; o.auto = {}; for (const k of ['main', 'town', 'fab', 'port', 'lab']) o.auto[k] = Object.assign({ on: true, lv: 0 }, a[k]); }
  if (o.town && (!Array.isArray(o.town.biz) || o.town.biz.length !== TOWN_BIZ.length)) o.town = null;
  if (o.fab && (!Array.isArray(o.fab.biz) || o.fab.biz.length !== FAB_BIZ.length)) o.fab = null;
  if (o.port && (!Array.isArray(o.port.biz) || o.port.biz.length !== PORT_BIZ.length)) o.port = null;
  if (o.lab && (!Array.isArray(o.lab.biz) || o.lab.biz.length !== LAB_BIZ.length)) o.lab = null;
  if (o.ev && (!Array.isArray(o.ev.biz) || o.ev.biz.length !== EV_BIZ.length)) o.ev = null;
  if (!Array.isArray(o.biz) || o.biz.length !== BIZ.length) o.biz = f.biz;
  o.upg = [...new Set((o.upg || []).filter(u => Number.isInteger(u) && u >= 0 && u < 1e5))];
  for (const w of ['town', 'fab', 'port', 'lab']) if (o[w]) o[w].upg = [...new Set((o[w].upg || []).filter(u => Number.isInteger(u) && u >= 0 && u < 1e5))];
  if (o.ev) o.ev.upg = (o.ev.upg || []).filter(u => u >= 0 && u < EV_UPG.length);
  if (o.lab && (!o.lab.res || typeof o.lab.res !== 'object')) o.lab.res = {};
  if (!o.seen || typeof o.seen !== 'object') o.seen = {};
  if (!o.imp || typeof o.imp !== 'object') o.imp = { q: 0, n: 0, sig: 0 };
  for (const k of ['q', 'n', 'sig']) if (typeof o.imp[k] !== 'number' || !isFinite(o.imp[k]) || o.imp[k] < 0) o.imp[k] = 0;
  o.imp.q = Math.min(1, o.imp.q); o.imp.sig = Math.min(1, o.imp.sig);
  if (!(o.imp.r > 0.1 && o.imp.r < 10)) o.imp.r = 1;
  if (!Array.isArray(o.imp.log)) o.imp.log = [];
  o.imp.log = o.imp.log.filter(x => x && isFinite(x.k)).slice(-20);
  if (!Array.isArray(o.tel)) o.tel = [];
  o.tel = o.tel.filter(x => Array.isArray(x) && x.length === 6 && x.every(v => typeof v === 'number' && isFinite(v))).slice(-180);
  if (o.townSeen) o.seen.town = 1;
  if (o.fabSeen) o.seen.fab = 1;
  if (!Array.isArray(o.orders) || o.orders.length !== 3) { o.orders = f.orders; o.orderAt = f.orderAt; }
  // Broken numbers (NaN, null, strings) would poison every sum: fall back to safe values.
  const fin = v => typeof v === 'number' && isFinite(v);
  for (const k of ['money', 'run', 'total', 'pending', 'medals', 'medalsEarned']) if (!fin(o[k])) o[k] = ZERO;
  for (const k of ['tap', 'plat', 'balls', 'resets', 'league']) if (!fin(o[k]) || o[k] < 0) o[k] = 0;
  const fixBiz = arr => arr.forEach(b => { if (!b || typeof b !== 'object') return; if (!fin(b.lvl) || b.lvl < 0) b.lvl = 0; b.lvl = Math.floor(b.lvl); if (!fin(b.prog)) b.prog = 0; });
  if (o.biz.some(b => !b || typeof b !== 'object')) o.biz = f.biz; else fixBiz(o.biz);
  for (const w of ['ev', 'town', 'fab', 'port', 'lab']) if (o[w]) {
    if (o[w].biz.some(b => !b || typeof b !== 'object')) { o[w] = null; continue; }
    if (!fin(o[w].money)) o[w].money = ZERO; if (!fin(o[w].total)) o[w].total = ZERO; fixBiz(o[w].biz);
  }
  if (!o.day0 || !fin(o.day0.t)) o.day0 = null;
  { const m = o.mk && typeof o.mk === 'object' ? o.mk : {}; o.mk = Object.assign(fresh().mk, m);
    if (!fin(o.mk.inf) || o.mk.inf < 0) o.mk.inf = 0; if (!fin(o.mk.earned)) o.mk.earned = 0; if (!fin(o.mk.hypes)) o.mk.hypes = 0;
    for (const k of ['mag', 'route', 'sk']) if (!o.mk[k] || typeof o.mk[k] !== 'object' || Array.isArray(o.mk[k])) o.mk[k] = {};
    for (const k of ['ev', 'news']) o.mk[k] = Array.isArray(o.mk[k]) ? o.mk[k].filter(x => x && typeof x === 'object').slice(0, 12) : []; }
  { const w = o.wi && typeof o.wi === 'object' ? o.wi : {}; o.wi = Object.assign(fresh().wi, w);
    for (const k of ['season', 'me', 'rate', 'crowns', 'total', 'par']) if (!fin(o.wi[k])) o.wi[k] = 0;
    o.wi.riv = Array.isArray(o.wi.riv) ? o.wi.riv.filter(r => r && fin(r.v)) : []; if (!o.wi.uses || typeof o.wi.uses !== 'object') o.wi.uses = {};
    o.wi.hist = Array.isArray(o.wi.hist) ? o.wi.hist.slice(0, 10) : []; }
  { const r = o.rada && typeof o.rada === 'object' ? o.rada : {}, d = fresh().rada; o.rada = Object.assign(d, r);
    const R = o.rada; R.pts = Object.assign(d.pts, r.pts && typeof r.pts === 'object' ? r.pts : {});
    for (const k in R.pts) if (!fin(R.pts[k]) || R.pts[k] < 0) R.pts[k] = 0;
    for (const k of ['wk', 'votes', 'champ', 'laurels']) if (!fin(R[k])) R[k] = d[k];
    R.laurels = Math.min(10, Math.max(0, Math.floor(R.laurels)));
    if (!R.days || typeof R.days !== 'object' || Array.isArray(R.days)) R.days = {};
    if (R.fin && typeof R.fin !== 'object') R.fin = null; }
  { const t = o.star && typeof o.star === 'object' ? o.star : {}; o.star = Object.assign(fresh().star, t);
    for (const k of ['tw', 'got']) if (!fin(o.star[k]) || o.star[k] < 0) o.star[k] = 0; o.star.tw = Math.floor(o.star.tw); }
  { const a = o.ap && typeof o.ap === 'object' ? o.ap : {}; o.ap = Object.assign(fresh().ap, a); for (const k in o.ap) if (!fin(o.ap[k]) || o.ap[k] < 0) o.ap[k] = 0; }
  { const e = o.eco && typeof o.eco === 'object' ? o.eco : {}, d = fresh().eco; o.eco = Object.assign(d, e);
    const E = o.eco;
    for (const k of ['lobby', 'off', 'kennel', 'audits', 'smug', 'smugAt']) if (!fin(E[k]) || E[k] < 0) E[k] = 0;
    for (const k of ['cap', 'blk']) if (!fin(E[k])) E[k] = ZERO;
    E.c = Array.isArray(E.c) && E.c.length === 6 ? E.c.map(x => fin(x) && x >= 0 ? x : 0) : [0, 0, 0, 0, 0, 0];
    // v4.8 folded taxes, the shadow, black cash, pups and the kennel into capital: black cash, pups (💼5 each)
    // and the kennel's price come back as capital, lobbying's price comes back as ⭐.
    if (!(e.v >= 2)) {
      let back = E.blk;
      if (E.c[0] >= 1) back = ladd(back, Math.log10(5 * Math.floor(E.c[0])));
      for (let i = 0; i < Math.min(E.kennel, 60); i++) back = ladd(back, Math.log10(100) + i * Math.log10(3));
      E.cap = ladd(E.cap, back); E.c[0] = 0;
      for (let i = 0; i < Math.min(E.lobby, 7); i++) o.mk.inf += 5 * Math.pow(2, i);
      E.v = 2;
    }
    for (const k of ['blk', 'lobby', 's', 'risk', 'kennel', 'ban']) delete E[k];
    const ag = o.eco.ag && typeof o.eco.ag === 'object' ? o.eco.ag : {}; o.eco.ag = { up: Object.assign({ lv: 0, on: true }, ag.up), deal: Object.assign({ lv: 0, on: true }, ag.deal) }; }
  { const st = o.story && typeof o.story === 'object' ? o.story : {}; o.story = { ch: Number.isInteger(st.ch) ? Math.max(-1, Math.min(12, st.ch)) : -1 }; }
  o.orders.forEach(x => { if (x && x.type === 'earn' && !fin(x.got)) x.got = fin(x.base) ? lsub(o.total, x.base) : ZERO; });
  return o;
}
// v1 save: same businesses and managers; upgrades changed, so their price comes back as money.
function fromV1(o) {
  const s = fresh();
  s.money = LG((o.money || 0) + (o.upg || []).reduce((sum, u) => sum + 2.5e5 * Math.pow(3.4, u), 0));
  s.run = LG(o.run || 0); s.total = LG(o.total || 0);
  s.medals = LG(o.medals || 0); s.medalsEarned = LG(o.medalsEarned || 0); s.league = 0; s.resets = o.resets || 0;
  if (Array.isArray(o.biz)) o.biz.forEach((b, i) => { if (s.biz[i]) { s.biz[i].lvl = b.lvl || 0; s.biz[i].mgr = !!b.mgr; } });
  s.tap = o.tap || 0; s.stats.taps = o.taps || 0;
  s.started = o.started || now(); s.saved = o.saved || now(); s.migrated = 1;
  return s;
}
function loadState() {
  for (const key of [SAVE, SAVE + '.bak']) { try { const v2 = normalize(store.get(key)); if (v2) return v2; } catch (e) { console.error(e); } }
  const v1 = store.get(SAVE_V1);
  if (v1 && v1.biz) return fromV1(v1);
  return null;
}
let S = loadState() || fresh();
let tab = 'biz', ltab = 'biz', buyN = 1;

// Runtime-only state (not saved).
let lastInput = performance.now(); // last user input, for the battery-friendly frame rate
let beatOn = true, autoSq = 0, heat = 0, lastTap = 0, frenzyUntil = 0, lastBuyAt = now(), offlineCalc = false;
let nextGold = now() + rand(40, 70) * 1000, gold = null;
let nextEscape = now() + rand(100, 160) * 1000, escape = null;
let race = null, raceCooldown = now() + 120000;
let brk = null, brkCooldown = now() + 180000, brkForceAt = now() + 600000;
let world = 'main', autoUntil = 0, autoAcc = 0, upgView = 'money';
const evNotes = [];
