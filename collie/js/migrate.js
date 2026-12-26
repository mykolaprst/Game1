'use strict';
// ================= OLD SAVES → v4 =================
// normalize() (state.js) runs these before it repairs fields. Order: v2 → v3 (logarithms) → v4 (four currencies).
// Every number of the retired systems lives here as a constant, so the rest of the game knows nothing about them.

// v2 saves kept plain numbers; v3 keeps logarithms.
function toLogs(o) {
  for (const k of ['money', 'run', 'total', 'pending', 'medals', 'medalsEarned']) o[k] = LG(o[k] || 0);
  for (const w of ['ev', 'town', 'fab']) if (o[w]) { o[w].money = LG(o[w].money || 0); o[w].total = LG(o[w].total || 0); }
  if (Array.isArray(o.orders)) o.orders.forEach(x => { if (x && x.type === 'earn') { x.base = LG(x.base || 0); x.need = LG(x.need || 0); } });
  o.v = 3;
}

const V3_CAP = { // levels past these were «Майстерність»: all worlds ×1,25 each
  toyLv: { frisbee: 10, rope: 10, cannon: 8, lamp: 10 }, platLv: { larder: 5 },
  perks: { start: 9, pack: 10, pantry: 5, nose: 12, gold: 10, night: 10 },
  sk: { an: 3, long: 3, brk: 5, pr: 1 }, ap: { turbo: 40, bulk: 7, night: 10 }
};
const V3_CASTE = [0, 0.01, 0.02, 0.03, 0.05, 0.1]; // +% to all worlds per dog of the caste
const V3_ACH = ['race5', 'olig1', 'off5', 'audit1', 'dogs100']; // achievements of the retired systems
const V3_KEYS = ['inv', 'balls', 'plat', 'toys', 'plats', 'toyLv', 'platLv', 'week', 'rada', 'eco', 'pieUntil', 'townSeen', 'fabSeen'];

// v3 → v4: 18 resources become four. Wallets turn into ⭐ and 🍪, permanent bonuses of the retired systems
// into «Спадок»: S.legacy (flat log) and S.legacySh (share of each world's own log). Income never drops.
function toV4(o) {
  const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const pos = x => typeof x === 'number' && isFinite(x) && x > 0 ? x : 0, fl = x => Math.floor(pos(x));
  const mk = obj(o.mk), eco = obj(o.eco), inv = obj(o.inv), ap = obj(o.ap), sk = obj(mk.sk), ag = obj(eco.ag);
  const on = !!eco.on, off = on ? fl(eco.off) : 0, lab = pos(obj(o.rada).laurels);

  // Even older toy lists: an owned toy is level 1.
  for (const [list, map] of [['toys', 'toyLv'], ['plats', 'platLv']]) {
    o[map] = Object.assign({}, obj(o[map]));
    if (Array.isArray(o[list])) o[list].forEach(id => { o[map][id] = Math.max(1, fl(o[map][id])); });
  }
  // Lobbying of the first oligarchy (before its v2) comes back as ⭐.
  let inf = pos(mk.inf);
  if (!(eco.v >= 2)) for (let i = 0; i < Math.min(fl(eco.lobby), 7); i++) inf += 5 * Math.pow(2, i);

  // Mastery: count the levels over max, then clamp them.
  let mast = 0;
  const over = (lv, caps) => { for (const id in caps) { const l = fl(lv[id]); if (l > caps[id]) { mast += l - caps[id]; lv[id] = caps[id]; } } };
  o.perks = Object.assign({}, obj(o.perks));
  const ap0 = Object.assign({}, ap), sk0 = Object.assign({}, sk);
  over(o.toyLv, V3_CAP.toyLv); over(o.platLv, V3_CAP.platLv); over(o.perks, V3_CAP.perks); over(sk0, V3_CAP.sk); over(ap0, V3_CAP.ap);
  for (const id of ['up', 'deal']) mast += Math.max(0, fl(obj(ag[id]).lv) - 10);

  // Permanent multipliers, as logs.
  const castes = on && Array.isArray(eco.c) ? eco.c.reduce((a, n, k) => a + Math.log10(1 + (V3_CASTE[k] || 0) * fl(n)), 0) : 0;
  const auto = obj(o.auto), levels = ['main', 'town', 'fab', 'port', 'lab'].reduce((a, k) => a + fl(obj(auto[k]).lv), 0) + fl(obj(ag.up).lv) + fl(obj(ag.deal).lv);
  const stake = fl(ap.stake) ? Math.log10(1 + 0.05 * fl(ap.stake) * levels) : 0;
  const laur = pos(o.league) >= 3 ? Math.log10(1 + 0.1 * Math.min(10, Math.floor(lab))) : 0;
  const market = 0.06 + 0.03 * fl(sk0.brk); // the average market price
  const deal = on ? -Math.log10(1 - Math.min(0.3, 0.03 * fl(obj(ag.deal).lv))) : 0; // cheaper levels
  const bulk = -Math.log10(1 - Math.min(0.6, 0.08 * fl(ap0.bulk))); // cheaper autopilot purchases
  const ach = Array.isArray(o.ach) ? o.ach : [], kept = ach.filter(id => !V3_ACH.includes(id));
  const achL = Math.log10((1 + 0.02 * ach.length) / (1 + 0.02 * kept.length));
  o.ach = kept;
  o.legacy = off * L3 + castes + mast * Math.log10(1.25) + stake + laur + market + deal + bulk + achL;
  o.legacySh = 0.0025 * Math.min(off, 12);

  // Wallets.
  const balls = fl(o.balls), plat = fl(o.plat), refund = on ? Math.min(200, 25 + 10 * off) : 0;
  const x2 = fl(inv.x2), warp = fl(inv.warp), whistles = fl(inv.auto);
  o.stars = inf + balls + 10 * plat + refund;
  o.starsEarned = pos(mk.earned) + balls + 10 * plat + refund;
  o.treats = x2 + warp + whistles;

  o.shop = Object.assign({}, o.toyLv, o.platLv);
  o.ap = { turbo: ap0.turbo, night: ap0.night };
  for (const k of ['inf', 'earned', 'sk']) delete mk[k];
  // The Council's pace no longer counts castes and offshores: today's race is rescaled, shares stay the same.
  const wi = obj(o.wi);
  if (pos(wi.par)) {
    const pace = 1 + 0.1 * Object.values(obj(mk.route)).reduce((a, b) => a + pos(b), 0) + 0.02 * kept.length + 0.2 * pos(wi.crowns), k = pace / wi.par;
    wi.par = pace; wi.me = pos(wi.me) * k; if (Array.isArray(wi.riv)) wi.riv.forEach(r => { if (r) r.v = pos(r.v) * k; });
  }
  for (const k of V3_KEYS) delete o[k];
  o.v = 4;
  // What became what, for the one-time «Оновлення 5.0» window (boot.js).
  o.mig = { inf, balls, plat, refund, stars: o.stars, x2, warp, auto: whistles, treats: o.treats, off, legacy: o.legacy, legacySh: o.legacySh };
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
  delete s.runT; return normalize(s); // full form, milestones and medal price of an older save
}

// The untouched save from before 5.0, kept once: raw is its JSON text.
function keepPre5(raw) {
  try { if (raw && !localStorage.getItem(SAVE + '.pre5')) localStorage.setItem(SAVE + '.pre5', raw); } catch (e) {}
}
// Reads a save from its JSON text: null when it is unreadable.
function readSave(raw) {
  const o = JSON.parse(raw); if (!o || typeof o !== 'object') return null;
  if (!(o.v >= 4)) keepPre5(raw);
  return normalize(o);
}
function loadState() {
  for (const key of [SAVE, SAVE + '.bak']) { try { const s = readSave(localStorage.getItem(key)); if (s) return s; } catch (e) { console.warn(e); } }
  const v1 = store.get(SAVE_V1);
  if (v1 && v1.biz) return fromV1(v1);
  return null;
}
// The one-time window after a pre-5.0 save was converted: what became what, with the player's own numbers.
function showMigration() {
  const M = S.mig; if (!M) return showBasket();
  const row = (from, to) => h('div', { class: 'set-row' }, h('div', null, from), h('b', null, to));
  const from = [M.inf && `${num(Math.floor(M.inf))}⭐`, M.balls && `${num(M.balls)} м’ячиків`, M.plat && `${num(M.plat)} платинових овець`, M.refund && `повернення за Олігархат: ${num(M.refund)}⭐`].filter(Boolean).join(' + ');
  const tr = [M.x2 && `${num(M.x2)} печива`, M.warp && `${num(M.warp)} ⏳`, M.auto && `${num(M.auto)} 📯`].filter(Boolean).join(' + ');
  const rows = [
    M.stars ? row(from, `${num(Math.floor(M.stars))}⭐`) : null,
    M.treats ? row(tr, `${num(M.treats)}🍪`) : null,
    M.legacy + M.legacySh > 0 ? row(`${M.off ? `Касти, ${num(M.off)} ${plural(M.off, 'офшор', 'офшори', 'офшорів')}, лаври` : 'Біржа'}, майстерність та інші старі бонуси: усі світи назавжди заробляють більше`, `${timesL(lLegacy('main'))}`) : null
  ];
  modal({ emoji: '✨', title: 'Оновлення 5.0', sticky: true, node: h('div', null, h('p', null, 'Замість 18 різних ресурсів тепер лише 4: гроші ₴, медалі 🏅, зірки ⭐ і смаколики 🍪. Усе старе обміняно, дохід не зменшився. Іграшки, навички, дороги й управителі залишились.'), rows),
    actions: [{ label: 'Гав, поїхали!', primary: true, on: () => { delete S.mig; save(); showBasket(); } }] });
}
