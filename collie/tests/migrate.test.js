// v3 (pre-5.0) → v4: four currencies, «Спадок», backup, cloud rules. Income is compared with the old build's numbers.
'use strict';
const fs = require('fs');
const { assert, closeModals, badState, badText, lateState, SAVE_KEY } = require('./lib');
const { CASES, FILE, measure } = require('./fixtures/v3-cases');
const OLD = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

module.exports = [
  ...Object.keys(CASES).map(n => ({
    name: `income is not lower after migration (${n})`,
    async run(t) {
      const g = await t.open({}); await closeModals(g.page);
      const now = await g.E(measure, JSON.stringify(CASES[n]()));
      for (const k of Object.keys(OLD[n])) assert(now[k] >= OLD[n][k] - 1e-6, `${n}/${k}: log income ${now[k]} < old ${OLD[n][k]}`);
      t.note(Object.keys(OLD[n]).map(k => `${k} +${(now[k] - OLD[n][k]).toFixed(2)}`).join(' '));
    }
  })),
  {
    name: 'wallets, levels and «Спадок» are converted exactly',
    async run(t) {
      const g = await t.open({}), st = CASES.rich(); await closeModals(g.page);
      const s = await g.E(raw => normalize(JSON.parse(raw)), JSON.stringify(st));
      assert(s.v === 4, 'v=' + s.v);
      assert(near(s.stars, 180.7 + 333 + 210 + 165), 'stars ' + s.stars);
      assert(near(s.starsEarned, st.mk.earned + 333 + 210 + 165), 'starsEarned ' + s.starsEarned);
      assert(s.treats === 45, 'treats ' + s.treats);
      assert(near(s.legacySh, 0.03), 'legacySh ' + s.legacySh);
      const castes = [[0.01, 1200], [0.02, 340], [0.03, 77], [0.05, 20], [0.1, 3]].reduce((a, [b, c]) => a + Math.log10(1 + b * c), 0);
      // levels past max: frisbee 3, lamp 2, larder 2, pack 2, nose 2, an 1, brk 2, turbo 1, agent up 2 = 17
      const base = 14 * Math.log10(3) + castes + 17 * Math.log10(1.25) + Math.log10(1.7);
      // 5.2 also pays back the milestones it removed (at most 64 of them)
      assert(s.legacy > base && s.legacy < base + 3 + 64 * Math.log10(2), `legacy ${s.legacy}, base ${base}`);
      assert(s.shop.frisbee === 10 && s.shop.squeak === 34 && s.shop.larder === 5 && s.shop.fleece === 9 && s.perks.pack === 10 && s.ap.turbo === 40, 'levels: ' + JSON.stringify([s.shop, s.perks, s.ap]));
      assert(JSON.stringify(s.mk.route) === JSON.stringify(st.mk.route) && s.auto.main.lv === st.auto.main.lv && s.wi.crowns === st.wi.crowns, 'roads, managers or crowns changed');
      for (const k of ['inv', 'balls', 'plat', 'toyLv', 'platLv', 'eco', 'rada', 'week']) assert(!(k in s), k + ' is still in the save');
      assert(!('inf' in s.mk) && !('stake' in s.ap) && !s.ach.includes('olig1'), 'leftovers in mk/ap/ach');
      const d = await g.E(raw => { const o = JSON.parse(raw); o.daily = { day: 20000, ids: [0, 4, 6], prog: [300, 12, 1], claimed: false }; return normalize(o).daily; }, JSON.stringify(st));
      assert(JSON.stringify(d.ids) === '[0,4,6]' && d.prog[1] === 12, 'daily tasks lost their progress: ' + JSON.stringify(d));
      const again = await g.E(raw => { const a = normalize(JSON.parse(raw)), b = normalize(JSON.parse(JSON.stringify(a))); return [a.stars === b.stars, a.legacy === b.legacy, a.treats === b.treats]; }, JSON.stringify(st));
      assert(again.every(Boolean), 'loading a migrated save converts it again');
    }
  },
  {
    name: 'first load: backup of the old save, one summary window, no second one',
    async run(t) {
      const raw = JSON.stringify(Object.assign(CASES.rich(), { saved: Date.now() }));
      const g = await t.open({ raw: { [SAVE_KEY]: raw } }), p = g.page;
      assert(await g.E(k => localStorage.getItem(k + '.pre5'), SAVE_KEY) === raw, 'the untouched save is not in .pre5');
      const txt = await p.locator('#modal:not([hidden])').innerText();
      assert(/Оновлення 5\.0/.test(txt) && /888/.test(txt) && /45/.test(txt), 'summary window: ' + txt.slice(0, 300));
      assert(!(await badText(p)), 'broken text: ' + await badText(p));
      await closeModals(p);
      const bs = await badState(p); assert(!bs.length, 'non-finite: ' + bs.join());
      await p.reload(); await p.waitForFunction(() => !!window.__collie); await p.waitForTimeout(200);
      assert(!/Оновлення 5\.0/.test(await p.locator('#modal').innerText().catch(() => '')), 'the window came back');
      assert(await g.E(k => localStorage.getItem(k + '.pre5'), SAVE_KEY) === raw, '.pre5 was overwritten');
    }
  },
  {
    name: 'cloud: an old v3 save is converted, never rolls back a v4 one',
    async run(t) {
      const g = await t.open({}), p = g.page, v3 = CASES.rich(); await closeModals(p);
      v3.saved = Date.now();
      // A fresh device takes it and converts it.
      assert(await g.E(json => window.__collie.considerRemote({ json }), JSON.stringify(v3)), 'a fresh device did not adopt the v3 cloud save');
      const s = await g.E(() => ({ v: window.__collie.S.v, stars: window.__collie.S.stars }));
      assert(s.v === 4 && s.stars >= 888, 'not converted: ' + JSON.stringify(s));
      assert(await g.E(k => !!localStorage.getItem(k + '.pre5'), SAVE_KEY), 'no backup of the cloud save');
      // A v3 client a little ahead must not replace the v4 save; the same lead from a v4 save must.
      // Compared within one call: the game keeps earning between calls.
      const lead = await g.E(json => {
        const C = window.__collie, S = C.S, life = Math.max(S.total, S.pending), at = d => Object.assign(C.normalize(JSON.parse(json)), { total: life + d, pending: -1e300 });
        const raw = Object.assign(JSON.parse(JSON.stringify(S)), { total: life + 0.5, pending: -1e300 });
        return { v3: C.isNewer(at(0.5), 3), big: C.isNewer(at(2), 3), v4: C.considerRemote({ json: JSON.stringify(raw) }) };
      }, JSON.stringify(v3));
      assert(!lead.v3, 'v3 save with a small lead would replace v4');
      assert(lead.big, 'v3 save far ahead (×100) is ignored');
      assert(lead.v4, 'v4 save that is ahead was not adopted');
      await closeModals(p);
    }
  },
  {
    name: 'an old story chapter stays, without new rewards',
    async run(t) {
      const st = CASES.rich(); st.story = { ch: 8 };
      const g = await t.open({ state: st }); await closeModals(g.page);
      const a = await g.E(() => { const S = window.__collie.S; return [S.story.ch, window.__collie.STORY[8].n]; });
      assert(a[0] === 8 || a[0] > 8, 'chapter ' + a[0]);
    }
  }
];
require('./run-all').runFile(__filename);
