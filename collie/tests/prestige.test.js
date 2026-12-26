// Prestige (retire for medals on the Glory tab).
'use strict';
const { assert, closeModals, badState, openTab, tabIds, lateState } = require('./lib');

const gloryTab = p => openTab(p, 'glory');

module.exports = [
  {
    name: '5.2 review: Драйв survives a night, medals of an older save stay claimable, a wipe resets the buy amount, a hidden tab is paid',
    async run(t) {
      const g = await t.open({ state: null }), p = g.page; await closeModals(p);
      const r = await g.E(() => {
        const o = {}; S.style = 'drive'; S.medals = S.medalsEarned = 20; S.resets = 1; S.runTap = 0; S.runA = 1800; S.stats.taps = 5400;
        const a = lStyle(); catchUp(8 * 3600); o.night = Math.abs(lStyle() - a) < 1e-9 && a > 1;
        const x = fresh(); delete x.runT; delete x.medAt; x.total = x.run = x.money = 11.5; const keep = S; S = normalize(JSON.parse(JSON.stringify(x))); o.medals = has(claimable()); S = normalize(JSON.parse(JSON.stringify(S))); o.again = has(claimable()); S = keep;
        buyN = SET.buyN = 100; hardReset(); S.money = 1; o.cost = lvlCost(BIZ[0], S.biz[0].lvl, buyCount(0)); o.buyN = buyN;
        return o;
      });
      assert(r.night, 'a night away kills Драйв'); assert(r.medals && r.again, 'the older save lost its first medals'); assert(r.buyN === 1 && r.cost < 1, 'after a wipe the first purchase costs 10^' + r.cost);
      const hid = await g.E(async () => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); S.saved = now() - 9000; await new Promise(f => setTimeout(f, 5600)); return (now() - S.saved) / 1000; });
      assert(hid > 14, 'autosave moved the clock of a hidden tab: ' + hid);
    }
  },
  {
    name: 'story: chapters come one at a time and in order, the port after the port',
    async run(t) {
      const g = await t.open({ state: null }); await closeModals(g.page);
      const r = await g.E(() => {
        const names = STORY.map(C => C.n), seen = []; S.resets = 1; S.story.ch = 5; S.auto.main.lv = 1; S.mk.route.town = 12; chAt = 0; lastTap = 0; let tn = now();
        for (let k = 0; k < 6; k++) { tn += 61000; storyAt = 0; storyCheck(tn); seen.push(names[S.story.ch]); }
        return { seen, road: names.indexOf('Усі дороги'), sea: names.indexOf('За море') };
      });
      assert(r.road < r.sea && r.seen[0] === 'Своя еліта' && r.seen[1] === 'Усі дороги' && r.seen[5] === 'Усі дороги', JSON.stringify(r));
    }
  },
  {
    name: 'form of the pack: medals grow back over time, away time counts, the advice waits for it',
    async run(t) {
      const g = await t.open({ state: null }); await closeModals(g.page);
      const r = await g.E(() => {
        S.medals = S.medalsEarned = 20; S.resets = 1; S.total = 60; S.runT = 0; const a = packForm(), n0 = uiRetireNow();
        catchUp(formSec() / 2); const b = packForm(); catchUp(formSec()); const c = packForm(), n1 = uiRetireNow();
        S.style = 'drive'; S.runTap = S.stats.taps; const idle = lStyle(); S.stats.taps += 1e6; const act = lStyle(); S.style = 'flock'; const flock = lStyle(); S.style = 'trade'; const alone = lStyle();
        return { a, b, c, n0, n1, idle, act, flock, alone };
      });
      assert(Math.abs(r.a - 0.6) < 0.01 && Math.abs(r.b - 0.8) < 0.02 && r.c === 1, 'form: ' + [r.a, r.b, r.c]);
      assert(!r.n0 && r.n1, 'the advice ignores the form'); assert(r.idle === 0 && r.act > r.flock && r.flock > 0 && r.alone === 0, 'characters: ' + JSON.stringify(r));
    }
  },
  {
    name: 'fewer milestones in 5.2: an older save loses no income in any world',
    async run(t) {
      const g = await t.open({ state: null }); await closeModals(g.page);
      const r = await g.E(raw => {
        const o = JSON.parse(raw); delete o.runT; delete o.style; const cnt = l => Math.min(80, Math.floor(l / 25)), out = [];
        const lost = Object.fromEntries(['main', ...LAYERS].map(k => [k, (k === 'main' ? o.biz : o[k].biz).map(b => (cnt(b.lvl) - msCount(b.lvl)) * L2)])), l0 = o.legacy || 0;
        S = normalize(o); const again = normalize(JSON.parse(JSON.stringify(S))).legacy === S.legacy;
        for (const k in lost) out.push([k, Math.max(...lost[k]) - (S.legacy - l0)]);
        return { out, again, form: packForm() };
      }, JSON.stringify(lateState()));
      assert(r.out.every(x => x[1] <= 1e-9), 'not paid back: ' + JSON.stringify(r.out)); assert(r.again && r.form === 1, 'paid twice, or the form was reset');
    }
  },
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
      const btn = p.locator('#list .act.wide', { hasText: 'Почати нову імперію' });
      assert(await btn.count() === 1, 'claim button not found (fixture should have medals to claim)');
      await btn.click(); await p.waitForTimeout(200);
      assert(/бонус/.test(await p.locator('#modal h2').textContent()), 'the character sheet is missing');
      await p.locator('#modal .act', { hasText: 'Почати' }).nth(2).click(); await p.waitForTimeout(400);
      const h2 = await p.locator('#modal:not([hidden]) h2').textContent().catch(() => '');
      assert(/Нова імперія/.test(h2) && /Торгівля/.test(await p.evaluate(() => document.getElementById('modal').textContent)), 'the new empire does not name its character: ' + h2);
      const f = await g.E(() => [S.style, packForm(), lStyle() > 0, document.getElementById('events').textContent.includes('\u{1F4AA}') || !!document.querySelector('#events [title^="Зграя звикає"]')]);
      assert(f[0] === 'trade' && f[1] < 0.7 && f[2] && f[3], 'style, form or its pill: ' + f);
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
