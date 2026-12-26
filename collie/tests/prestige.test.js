// Prestige (retire for medals on the Glory tab).
'use strict';
const { assert, closeModals, badState, openTab, tabIds, lateState } = require('./lib');

const gloryTab = p => openTab(p, 'glory');

module.exports = [
  {
    name: 'leagues: ×10 steps up to the eighth, then longer; an old save keeps its league and income',
    async run(t) {
      const g = await t.open({ state: null }); await closeModals(g.page);
      const r = await g.E(() => {
        const at = [1, 2, 8, 9, 10, 11].map(leagueAt), bad = [], steps = [];
        for (let i = 1; i < 60; i++) if (leagueFor(leagueAt(i)) !== i || leagueFor(leagueAt(i) - 0.01) !== i - 1) bad.push(i);
        const o = fresh(); delete o.lg0; o.medalsEarned = o.medals = 2737.06; o.league = 2736;
        const N = normalize(JSON.parse(JSON.stringify(o))), again = normalize(JSON.parse(JSON.stringify(N))); S = N;
        const old = [N.league, N.lg0, again.lg0, leagueFor(N.medalsEarned)]; for (const k of [1, 2, 3]) steps.push(+(leagueAt(2736 + k) - leagueAt(2735 + k)).toFixed(6));
        for (let i = 2700; i < 2760; i++) if (leagueFor(leagueAt(i)) !== i) bad.push(i);
        return { d: at.slice(1).map((x, i) => +(x - at[i]).toFixed(6)), bad, old, steps };
      });
      assert(r.d.join() === '1,6,2,3,4', 'steps: ' + r.d); assert(!r.bad.length, 'leagueFor and leagueAt disagree at ' + r.bad);
      assert(r.old.join() === '2736,2736,2736,2736' && r.steps.join() === '2,3,4', 'old save: ' + JSON.stringify(r));
    }
  },
  {
    name: 'retire: medals up, farm reset, other worlds kept',
    async run(t) {
      const st = lateState(); for (const k of Object.keys(st.auto)) st.auto[k].on = false;
      const g = await t.open({ state: st });
      const p = g.page; await closeModals(p);
      await gloryTab(p);
      const s0 = await g.E(() => { const S = window.__collie.S; return { medals: S.medals, resets: S.resets, town: S.town && S.town.biz.map(b => b.lvl).join(), lab: S.lab && S.lab.biz.map(b => b.lvl).join(), inf: S.mk.inf, crowns: S.wi.crowns, auto: S.auto.main.lv }; });
      const btn = p.locator('#list .act.wide', { hasText: 'Перезапуск' });
      assert(await btn.count() === 1, 'claim button not found (fixture should have medals to claim)');
      await btn.click(); await p.waitForTimeout(200);
      assert(/нову імперію/.test(await p.locator('#modal h2').textContent()), 'confirm modal missing');
      await p.locator('#modal .m-actions .act', { hasText: 'Почати' }).click(); await p.waitForTimeout(400);
      const h2 = await p.locator('#modal:not([hidden]) h2').textContent().catch(() => '');
      assert(/^\+/.test(h2.trim()), 'result modal should start with "+N медалей": ' + h2);
      await closeModals(p);
      const s1 = await g.E(() => { const S = window.__collie.S; return { medals: S.medals, resets: S.resets, money: S.money, upg: S.upg.length, lv: S.biz.map(b => b.lvl), town: S.town && S.town.biz.map(b => b.lvl).join(), lab: S.lab && S.lab.biz.map(b => b.lvl).join(), inf: S.mk.inf, crowns: S.wi.crowns, auto: S.auto.main.lv }; });
      assert(s1.resets === s0.resets + 1, 'resets not counted');
      assert(s1.medals > s0.medals, `medals did not grow (${s0.medals} -> ${s1.medals})`);
      assert(s1.upg === 0, 'farm upgrades not reset: ' + s1.upg);
      assert(Math.max(...s1.lv) <= 1, 'farm levels not reset: ' + s1.lv);
      assert(s1.town === s0.town && s1.lab === s0.lab, 'town/lab should survive retirement');
      assert(s1.crowns === s0.crowns && s1.auto === s0.auto, 'crowns/autopilots should survive');
      const bs = await badState(p); assert(!bs.length, 'non-finite: ' + bs.join(','));
      t.note(`medals 10^${s0.medals.toFixed(2)} -> 10^${s1.medals.toFixed(2)}`);
    }
  },
  {
    name: 'new player cannot retire',
    async run(t) {
      const g = await t.open({ state: null });
      const p = g.page; await closeModals(p);
      assert(!(await tabIds(p)).includes('glory'), 'Слава is open before the first medal');
      await g.E(() => window.__collie.retire()); await p.waitForTimeout(200);
      assert(await g.E(() => window.__collie.S.resets) === 0, 'resets changed');
    }
  }
];
require('./run-all').runFile(__filename);
