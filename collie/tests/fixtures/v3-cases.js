// Saves of the last pre-5.0 build (v4.15) for migrate.test.js, and the income that build gave for them.
//   plain: fixtures/save-v3.json as it is (all worlds, market skills, no Олігархат)
//   rich:  the same save with every retired system in use (castes, offshores, laurels, levels past max, stake…)
//   young: a small farm-only save
// v3-income.json holds incL(world) of the old build, market prices at their mean, no events or boosts. To make it again:
//   git show <v4.15 commit>:collie/index.html + js + css + art into a folder, then
//   COLLIE_DIR=<that folder> node collie/tests/fixtures/v3-cases.js
'use strict';
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, 'v3-income.json');
const plain = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'save-v3.json'), 'utf8'));
function rich() {
  const s = plain();
  Object.assign(s.toyLv, { frisbee: 13, lamp: 12, cannon: 8, squeak: 34 }); Object.assign(s.platLv, { larder: 7, fleece: 9 });
  Object.assign(s.perks, { pack: 12, nose: 14 });
  s.eco = { v: 2, on: 1, cap: 30, off: 14, c: [0, 1200.6, 340, 77, 20, 3], blk: 0, ag: { up: { lv: 12, on: true }, deal: { lv: 9, on: true } } };
  s.mk.sk = { an: 4, long: 3, brk: 7, pr: 1 }; s.mk.inf = 180.7; s.ap = { turbo: 41, bulk: 5, night: 3, stake: 6 };
  s.rada = Object.assign({}, s.rada, { laurels: 7 }); s.ach = [...new Set(s.ach.concat(['olig1', 'off5', 'race5', 'dogs100']))];
  s.balls = 333; s.plat = 21; s.inv = { x2: 40, warp: 3, auto: 2 };
  const top = Math.max(...s.wi.riv.map(r => r.v)); s.wi.me = top * 3;
  return s;
}
function young() {
  const s = plain();
  for (const k of ['town', 'fab', 'port', 'lab', 'eco', 'rada', 'ap', 'auto', 'mk', 'wi']) delete s[k];
  Object.assign(s, { money: 5, run: 7, total: 7, medals: -1e300, medalsEarned: -1e300, league: 0, resets: 0, upg: [0, 1], tap: 3, perks: {}, toyLv: { squeak: 1 }, platLv: {}, inv: { x2: 2, warp: 0, auto: 1 }, balls: 6, plat: 0, ach: ['tap100'] });
  s.biz.forEach((b, i) => { b.lvl = [60, 25, 10, 4][i] || 0; b.mgr = i < 2; });
  return s;
}
const CASES = { plain, rich, young };

// Runs in the page of either build: loads the save and reads each open world's income at once.
const measure = raw => {
  S = normalize(JSON.parse(raw)); woolCache = { t: 0, v: 1 }; wiCacheT = -1e9;
  if (typeof mkPrice !== 'undefined') for (const k in mkPrice) mkPrice[k] = mkMean();
  if (typeof ecoDirty === 'function') ecoDirty();
  S.boosts = []; S.mk.ev = [];
  return Object.fromEntries(['main', 'town', 'fab', 'port', 'lab'].filter(k => k === 'main' || S[k]).map(k => [k, incL(k)]));
};
module.exports = { CASES, FILE, measure };

if (require.main === module) (async () => {
  const lib = require('../lib'), browser = await lib.launch(), out = {};
  for (const [n, f] of Object.entries(CASES)) { const g = await lib.open(browser, {}); out[n] = await g.E(measure, JSON.stringify(f())); await g.close(); }
  await browser.close(); fs.writeFileSync(FILE, JSON.stringify(out, null, 1) + '\n'); console.log(out);
})();
