'use strict';
// THROWAWAY: maps the v5 engine names onto the v4 state so the new UI runs before the merge. Delete at merge.
const SHOP = [...TOYS, ...PLATS.map(P => Object.assign({}, P, { art: 'plat', cost: P.cost * 10 }))];
const shopArt = X => X.art === 'ball' ? ART.ball : X.art === 'plat' ? ART.plat : ART.toy[X.art];
RES.stars = { e: '⭐' }; RES.treats = { e: '🍪' }; RES.balls.e = '⭐'; RES.plat.e = '⭐';
[['main', 10, () => !!S.town], ['town', 20, () => !!S.fab], ['fab', 30, () => !!S.port], ['port', 40, () => !!S.lab], ['lab', 50, () => !!S.lab]]
  .forEach(([k, hire, open]) => Object.assign(AUTO[k], { hire, open, lock: () => 'Стане до роботи, коли відкриється наступний світ' }));
LAYERS.concat('ev').forEach(k => { LD[k].cur = () => '₴'; });
function spendStars(c, btn) { return mkSpend(c, btn); }
function shimS() {
  if (Object.getOwnPropertyDescriptor(S, 'stars')) return;
  const def = (k, get, set) => Object.defineProperty(S, k, { get, set, enumerable: false, configurable: true }), s = S;
  def('stars', () => s.mk.inf, v => { s.mk.inf = v; });
  def('starsEarned', () => s.mk.earned, v => { s.mk.earned = v; });
  def('treats', () => s.inv.x2 + s.inv.warp + s.inv.auto, () => {});
  def('shop', () => new Proxy({}, { get: (_, id) => s.toyLv[id] || s.platLv[id] || 0, set: (_, id, v) => { (PLATS.some(P => P.id === id) ? s.platLv : s.toyLv)[id] = v; return true; } }));
}
{ const u = useTreat; useTreat = (k, b) => { for (const x of ['x2', 'warp', 'auto']) if (S.inv[x] > 0) { S.inv[x]--; S.inv[k]++; return u(k, b); } deny(b); }; }
shimS();
{ const r = refresh, l = renderList, t = renderTabs; refresh = f => { shimS(); return r(f); }; renderList = () => { shimS(); return l(); }; renderTabs = () => { shimS(); return t(); }; }
const HYPE_X = Math.round(Math.pow(10, HYPE_L));
