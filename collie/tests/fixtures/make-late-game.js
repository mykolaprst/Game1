#!/usr/bin/env node
// Builds tests/fixtures/late-game.json: a synthetic late-game save (all five worlds open, lab autopilot
// hired, markets/roads/autopilot upgrades bought, oligarchy NOT yet opened so its intro can be tested).
// No personal data: every number is made up here. Re-run after save-format changes:
//   node collie/tests/fixtures/make-late-game.js            (writes the fixture)
//   COLLIE_DIR=... node collie/tests/fixtures/make-late-game.js
'use strict';
const fs = require('fs');
const lib = require('../lib');

(async () => {
  const browser = await lib.launch();
  const g = await lib.open(browser, { state: null });
  await lib.closeModals(g.page);
  await g.E(() => {
    const C = window.__collie, S = C.S, LD = C.LD;
    const lay = (k, lv, money, total, upgN, extra) => {
      const L = C.freshLayer(LD[k].biz, extra);
      L.biz.forEach((b, i) => { b.lvl = lv[i]; b.mgr = true; });
      L.money = money; L.total = total; L.upg = Array.from({ length: upgN }, (_, i) => i);
      return L;
    };
    S.biz.forEach((b, i) => { b.lvl = Math.max(25, 5000 - 450 * i); b.mgr = true; });
    S.upg = Array.from({ length: 90 }, (_, i) => i);
    S.money = 170.2; S.run = 171.4; S.total = 172.0;     // logs: ₴10^170
    S.medals = 80.1; S.medalsEarned = 80.1;              // claimable: (172-10)/2 = 81 > 80.1
    S.resets = 12; S.tap = 40; S.started = Date.now() - 30 * 864e5;
    Object.assign(S.stats, { taps: 8000, gold: 50, herd: 25, frenzy: 100, orders: 150, rhythm: 1700, levels: 170000, races: 3, bones: 30, dailies: 4 });
    S.perks = { pack: 10, start: 9, gold: 10, pantry: 5, nose: 12, night: 10, spirit: 8, herd: 30, bark: 20 };
    S.toyLv = { squeak: 10, frisbee: 5, cannon: 5, rope: 4, goose: 1, lamp: 1, yarn: 8, helmet: 7 };
    S.platLv = { fleece: 8, whistle: 7, larder: 5, collar: 8, star: 8 };
    S.inv = { x2: 5, warp: 1, auto: 0 }; S.balls = 60; S.plat = 35;
    S.town = lay('town', [425, 370, 300, 260, 220], 22.0, 22.6, 60);
    S.fab = lay('fab', [225, 170, 140, 110, 75], 14.8, 14.9, 40);
    S.port = lay('port', [150, 110, 80, 50, 25], 9.5, 9.8, 20);
    S.lab = lay('lab', [60, 40, 25, 10, 1], 4.2, 4.5, 6, { res: { farm: 5, tap: 3, town: 2, fab: 2, port: 1 } });
    S.auto = { main: { on: true, lv: 10 }, town: { on: true, lv: 9 }, fab: { on: true, lv: 5 }, port: { on: true, lv: 3 }, lab: { on: true, lv: 2 } };
    S.mk.inf = 150; S.mk.earned = 400; S.mk.route = { town: 2, fab: 1 }; S.mk.sk = { an: 1, long: 1 }; S.mk.hypes = 12;
    S.ap = { turbo: 2, bulk: 1, night: 2, stake: 1 };
    S.seen = { town: 1, fab: 1, port: 1, lab: 1, emp: 1, ev: 1 };
    C.ensureEv(); S.evSeen = S.ev.k;
    C.wiTick(60);
    S.wi.crowns = 1; S.wi.hist = [{ d: S.wi.season - 1, r: 2, v: 5400 }, { d: S.wi.season - 2, r: 1, v: 6100 }];
    C.renderList();
  });
  await lib.settle(g.page, 2500); // league-up modal etc.
  const state = JSON.parse(await g.E(() => JSON.stringify(window.__collie.S)));
  state.pending = -1e300; state.boosts = []; delete state.autoBuys;
  fs.writeFileSync(lib.FIXTURE, JSON.stringify(state, null, 1) + '\n');
  console.log('wrote', lib.FIXTURE, 'league', state.league, 'errors', g.errors);
  await g.close(); await browser.close();
  process.exit(g.errors.length ? 1 : 0);
})();
