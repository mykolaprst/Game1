// Save/load round trip, old-save migration (v1, v2 plain numbers, v3 toy lists), broken saves, .bak fallback.
'use strict';
const { assert, closeModals, badState, lateState, SAVE_KEY } = require('./lib');

// The parts of the state that must survive a reload exactly.
const snap = g => g.E(() => {
  const S = window.__collie.S, L = k => S[k] ? S[k].biz.map(b => b.lvl + (b.mgr ? 'm' : '')).join(',') + '/u' + S[k].upg.length : null;
  return JSON.stringify({ v: S.v, biz: S.biz.map(b => b.lvl + (b.mgr ? 'm' : '')).join(','), upg: S.upg.length, town: L('town'), fab: L('fab'), port: L('port'), lab: L('lab'),
    res: S.lab && S.lab.res, resets: S.resets, medals: S.medals.toFixed(6), league: S.league, route: S.mk.route, sk: S.mk.sk, ap: S.ap,
    auto: S.auto, crowns: S.wi.crowns, hist: S.wi.hist.length, eco: S.eco.on, perks: S.perks, toyLv: S.toyLv, platLv: S.platLv }); // ach left out: achievements can unlock between snapshots
});

// Autopilots keep buying levels; switch them off so two snapshots can be compared.
const lateQuiet = () => { const s = lateState(); for (const k of Object.keys(s.auto)) s.auto[k].on = false; return s; };

module.exports = [
  {
    name: 'round trip: change, reload, same state',
    async run(t) {
      const g = await t.open({ state: lateQuiet() });
      const p = g.page; await closeModals(p);
      // Change a few things the save must carry.
      await g.E(() => { const S = window.__collie.S; S.mk.route.port = 3; S.ap.bulk = 4; S.auto.fab.on = false; S.wi.crowns = 7; if (S.lab) S.lab.res.farm = 9; });
      await g.E(() => { window.__collie.renderList(); });
      const a = await snap(g);
      // The game saves on 'pagehide'. Playwright's reload does not reliably fire it (about 1 in 3 runs the
      // old page's writes are lost, even sessionStorage), so fire it ourselves; the 5 s autosave has its own test.
      await g.E(() => window.dispatchEvent(new Event('pagehide')));
      await p.reload(); await p.waitForFunction(() => !!window.__collie); await closeModals(p);
      const b = await snap(g);
      assert(a === b, 'state changed across reload:\n' + a + '\n' + b);
      const bs = await badState(p); assert(!bs.length, 'non-finite after reload: ' + bs.join(','));
      // The stored JSON parses and carries the same key fields.
      const stored = await g.E(k => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
      assert(stored && stored.mk.route.port === 3 && stored.wi.crowns === 7, 'localStorage save is missing changed fields');
    }
  },
  {
    name: 'autosave (every 5 s) survives a reload',
    async run(t) {
      const g = await t.open({ state: lateQuiet() });
      const p = g.page; await closeModals(p);
      await g.E(() => { window.__collie.S.wi.crowns = 9; window.__collie.S.mk.route.main = 4; });
      await p.waitForTimeout(5600);
      await p.reload(); await p.waitForFunction(() => !!window.__collie); await closeModals(p);
      const s = await g.E(() => [window.__collie.S.wi.crowns, window.__collie.S.mk.route.main]);
      assert(s[0] === 9 && s[1] === 4, 'autosave lost changes: ' + s);
    }
  },
  {
    name: 'save moves to a new device (copy of localStorage)',
    async run(t) {
      const g = await t.open({ state: lateQuiet() });
      await closeModals(g.page);
      await g.E(() => window.__collie.S.mk.route.lab = 2);
      await g.page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      const json = await g.E(k => localStorage.getItem(k), SAVE_KEY);
      const a = await snap(g);
      const g2 = await t.open({ raw: { [SAVE_KEY]: json } });
      await closeModals(g2.page);
      const b = await snap(g2);
      assert(a === b, 'copied save loads differently:\n' + a + '\n' + b);
    }
  },
  {
    name: 'v1 save migrates (2.0 modal, levels kept)',
    async run(t) {
      const v1 = { money: 5000, run: 1e5, total: 3e11, medals: 40, medalsEarned: 54, biz: [{ lvl: 120, mgr: true }, { lvl: 60, mgr: true }, { lvl: 30, mgr: false }].concat(Array(7).fill({ lvl: 0 })), upg: [0, 1, 2], tap: 3, taps: 999, resets: 2, saved: Date.now() - 3 * 3600e3 };
      const g = await t.open({ raw: { 'collie-tycoon-v1': JSON.stringify(v1) } });
      const p = g.page;
      const h2 = await p.locator('#modal:not([hidden]) h2').textContent();
      assert(/2\.0/.test(h2), 'v1 migration modal title: ' + h2);
      const s = await g.E(() => { const S = window.__collie.S; return { lv: S.biz.map(b => b.lvl), mgr: S.biz[0].mgr, medals: S.medals, v: S.v, migrated: S.migrated, money: S.money }; });
      assert(s.lv[0] === 120 && s.lv[1] === 60 && s.lv[2] === 30 && s.mgr, 'v1 levels lost: ' + s.lv);
      assert(Math.abs(s.medals - Math.log10(40)) < 1e-6, 'v1 medals not converted to log: ' + s.medals);
      assert(s.v === 3 && s.migrated === 2, `v=${s.v} migrated=${s.migrated}`);
      await closeModals(p);
      const bs = await badState(p); assert(!bs.length, 'non-finite: ' + bs.join(','));
    }
  },
  {
    name: 'v2 save (plain numbers) becomes logs',
    async run(t) {
      const st = lateState();
      const v2 = { v: 2, money: 1e5, run: 2e5, total: 1e9, medals: 3, medalsEarned: 3, pending: 0, biz: st.biz.map((b, i) => ({ lvl: i < 3 ? [40, 10, 3][i] : 0, prog: 0, running: false, mgr: i < 2 })),
        upg: [0, 1], tap: 1, resets: 1, started: Date.now() - 864e5, saved: Date.now(), stats: { taps: 500 }, ach: [], boosts: [], orders: [null, null, null], orderAt: [0, 0, 0], league: 0 };
      const g = await t.open({ raw: { [SAVE_KEY]: JSON.stringify(v2) } });
      await closeModals(g.page);
      const s = await g.E(() => { const S = window.__collie.S; return { v: S.v, money: S.money, total: S.total, medals: S.medals, inv: S.inv, mk: !!S.mk, eco: !!S.eco, lv: S.biz.slice(0, 3).map(b => b.lvl) }; });
      assert(s.v === 3, 'version not bumped: ' + s.v);
      assert(s.total >= 9 && s.total < 9.1, 'total should be ~log10(1e9)=9, got ' + s.total);
      assert(s.money >= 5 && s.money < 9, 'money should be ~log10(1e5)=5, got ' + s.money);
      assert(Math.abs(s.medals - Math.log10(3)) < 1e-6, 'medals not converted: ' + s.medals);
      assert(s.mk && s.eco && s.inv, 'missing new-version fields after normalize');
      assert(s.lv.join() === '40,10,3', 'levels changed: ' + s.lv);
    }
  },
  {
    name: 'v3 toy/platinum lists become levels',
    async run(t) {
      const st = lateState(); st.toys = ['squeak', 'rope']; st.plats = ['fleece']; st.toyLv = {}; st.platLv = {};
      const g = await t.open({ state: st });
      await closeModals(g.page);
      const s = await g.E(() => ({ t: window.__collie.S.toyLv, p: window.__collie.S.platLv, l: window.__collie.S.toys.length }));
      assert(s.t.squeak >= 1 && s.t.rope >= 1 && s.p.fleece >= 1 && s.l === 0, 'toys not migrated: ' + JSON.stringify(s));
    }
  },
  {
    name: 'broken fields fall back to safe values',
    async run(t) {
      const st = lateState();
      st.money = 'abc'; st.total = null; st.biz[0].lvl = NaN; st.biz[1].lvl = -5; st.town.biz = st.town.biz.slice(0, 3);
      st.mk = 5; st.wi = 'x'; st.eco = null; st.ap = { turbo: 'fast' }; st.orders = 'nope'; st.upg = [1, 1, 'x', -2, 3.5];
      for (const k of Object.keys(st.auto)) st.auto[k].on = false; // else the farm autopilot buys upgrades right away
      const g = await t.open({ raw: { [SAVE_KEY]: JSON.stringify(st).replace('"lvl":null', '"lvl":"NaN"') } });
      const p = g.page; await closeModals(p);
      const s = await g.E(() => { const S = window.__collie.S; return { town: S.town, lv: S.biz.slice(0, 2).map(b => b.lvl), mk: typeof S.mk.inf, wi: Array.isArray(S.wi.riv), eco: S.eco.c.length, ap: S.ap.turbo, orders: S.orders.length, upg: S.upg }; });
      assert(s.town === null || (s.town && s.town.biz.length === 5), 'bad town layer kept');
      assert(s.lv.every(x => Number.isFinite(x) && x >= 0), 'bad biz levels kept: ' + s.lv);
      assert(s.mk === 'number' && s.wi && s.eco === 6 && s.ap === 0 && s.orders === 3, 'normalize did not repair: ' + JSON.stringify(s));
      assert(JSON.stringify(s.upg) === '[1]', 'upg not cleaned: ' + JSON.stringify(s.upg));
      const bs = await badState(p); assert(!bs.length, 'non-finite after repair: ' + bs.join(','));
      await p.waitForTimeout(1500);
    }
  },
  {
    name: 'unreadable save falls back to the .bak copy',
    async run(t) {
      const st = lateState(); st.saved = Date.now();
      const g = await t.open({ raw: { [SAVE_KEY]: '{"v":3,"money":', [SAVE_KEY + '.bak']: JSON.stringify(st) } });
      await closeModals(g.page);
      const s = await g.E(() => ({ total: window.__collie.S.total, town: !!window.__collie.S.town }));
      assert(s.total > 100 && s.town, 'did not load the backup: ' + JSON.stringify(s));
    }
  }
];
require('./run-all').runFile(__filename);
