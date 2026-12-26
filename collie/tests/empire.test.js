// Empire screen: map with roads and news, World Council, autopilots (incl. the lab autopilot).
'use strict';
const { assert, closeModals, settle, badText, openTab, goWorld, lateState } = require('./lib');

async function openEmp(t, extra) {
  const s = lateState(); if (extra) extra(s);
  const g = await t.open({ state: s });
  await closeModals(g.page);
  // Freeze ⭐ income (records, achievements, per-minute), so spending checks are exact.
  await g.E(() => { const M = window.__collie.S.mk; for (const k of ['main', 'town', 'fab', 'port', 'lab']) M.mag[k] = 1e9; window.__addStars = addStars; window.addStars = () => ''; });
  await openTab(g.page, 'emp');
  return g;
}
const S = g => g.E(() => JSON.parse(JSON.stringify(window.__collie.S)));
const onEmp = g => g.E(() => document.body.dataset.tab === 'emp');
// A button of a world's card: 0 manager, 1 road, 2 hype.
const duo = (p, w, i) => p.locator('#list .emp-w').nth(w).locator('.emp-a > *').nth(i);

module.exports = [
  {
    name: 'one row per world, a row opens its world',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      assert(await p.locator('#list .emp-w').count() === 5, 'expected 5 world rows');
      const bad = await badText(p); assert(!bad, 'broken number: ' + bad);
      await p.locator('#list .emp-h').nth(1).click(); await p.waitForTimeout(200);
      assert(await g.E(() => window.__collie.world + document.body.dataset.tab) === 'townbiz', 'the town row did not open the town');
    }
  },
  {
    name: 'map: hype keeps screen and scroll',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      const inf0 = (await S(g)).stars, ev0 = (await S(g)).mk.ev.filter(e => e.hype).length;
      await g.E(() => window.scrollTo(0, 400)); const y0 = await g.E(() => scrollY);
      const hy = duo(p, 0, 2);
      await hy.scrollIntoViewIfNeeded(); const y1 = await g.E(() => scrollY);
      await hy.click(); await p.waitForTimeout(400);
      const s = await S(g);
      // ⭐ also trickle in every second, so allow the small income earned during the test.
      assert(s.stars - (inf0 - 3) > -1e-9 && s.stars - (inf0 - 3) < 0.5, `hype should cost 3⭐: ${inf0} -> ${s.stars}`);
      assert(s.mk.ev.filter(e => e.hype).length === ev0 + 1, 'no hype event added');
      assert(await p.locator('.burst').count(), 'no ×N burst after hype');
      assert(await onEmp(g), 'left the empire tab after hype');
      const y2 = await g.E(() => scrollY);
      assert(Math.abs(y2 - y1) < 40, `scroll jumped after hype: ${y1} -> ${y2}`);
      t.note(`inf ${inf0}→${s.stars}, scroll ${y0}/${y1}→${y2}`);
    }
  },
  {
    name: 'autopilots: upgrading an agent keeps the scroll position',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      await g.E(() => { window.__collie.S.stars = 5000; });
      const b = duo(p, 4, 0); // the last world manager
      await b.scrollIntoViewIfNeeded();
      await g.E(() => window.scrollBy(0, 60)); const y1 = await g.E(() => scrollY);
      assert(y1 > 30, `test needs a scrolled page, scrollY=${y1}`);
      const lv0 = JSON.stringify((await S(g)).auto);
      await b.click(); await p.waitForTimeout(400);
      assert(JSON.stringify((await S(g)).auto) !== lv0, 'the upgrade did not buy anything');
      const y2 = await g.E(() => scrollY);
      assert(Math.abs(y2 - y1) < 40, `scroll jumped after an autopilot upgrade: ${y1} -> ${y2}`);
      t.note(`scroll ${y1} -> ${y2}`);
    }
  },
  {
    name: 'map: road upgrade and news actions',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      const r0 = (await S(g)).mk.route;
      await duo(p, 0, 1).click(); await p.waitForTimeout(300);
      const r1 = (await S(g)).mk.route;
      const sum = r => Object.values(r).reduce((a, b) => a + b, 0);
      assert(sum(r1) === sum(r0) + 1, `road not bought: ${JSON.stringify(r0)} -> ${JSON.stringify(r1)}`);
      // News: generate a few and act on the first live one (deal or fix), if any.
      await g.E(() => { for (let i = 0; i < 8; i++) window.__collie.mkNews(); });
      await p.waitForTimeout(300);
      const nb = p.locator('#list .news .act');
      if (await nb.count()) { const inf = (await S(g)).stars; await nb.first().click(); await p.waitForTimeout(300); assert((await S(g)).stars < inf, 'news action did not spend ⭐'); t.note('news action ok'); }
      else t.note('no actionable news generated');
      assert((await S(g)).mk.news.length >= 1, 'news list empty');
    }
  },
  {
    name: 'world council: lobby op, rival move, season rollover',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      // Actions give less the bigger your share; start from a small share so the full +3% applies.
      const me0 = await g.E(() => window.__collie.S.wi.me);
      await g.E(() => { const W = window.__collie.S.wi; W.me = W.riv.reduce((a, r) => a + r.v, 0) / 5; });
      const s0 = await S(g);
      await p.locator('#list .act.wide', { hasText: 'Переконати Раду' }).click(); await p.waitForTimeout(300);
      const s1 = await S(g);
      assert((s1.wi.uses.council || 0) === (s0.wi.uses.council || 0) + 1, 'lobby op not counted');
      // Operations move share points of the Rada (lobby = +3%), taken from the rivals.
      const sh = w => w.me / (w.me + w.riv.reduce((a, r) => a + r.v, 0));
      assert(sh(s1.wi) - sh(s0.wi) > 0.025, `lobby gave no share: ${(sh(s0.wi) * 100).toFixed(1)}% -> ${(sh(s1.wi) * 100).toFixed(1)}%`);
      await g.E(m => { window.__collie.S.wi.me = m; }, me0); // back to the save's real standing for the rollover checks
      assert(s1.stars < s0.stars, 'lobby did not cost ⭐');
      assert(await g.E(() => document.querySelectorAll('#list .wi-row').length) === 6, 'leaderboard should have 6 rows');
      // Rival move (forced: far-future time passes the cooldown).
      const n0 = s1.mk.news.length;
      await g.E(() => window.__collie.rivalMoves(Date.now() + 1e10));
      // The fixture's day has only just begun: give everyone the standing of a full day.
      await g.E(() => { const W = window.__collie.S.wi; W.me *= 1000; W.riv.forEach(r => { r.v *= 1000; }); });
      const s2 = await S(g);
      assert(s2.mk.news.length === Math.min(8, n0 + 1) && s2.mk.news[0].riv, 'rival move did not post news');
      await closeModals(p);
      // Season rollover.
      const h0 = s2.wi.hist.length, rank = await g.E(() => window.__collie.wiRank()), cr0 = s2.wi.crowns;
      const st0 = await g.E(() => { window.addStars = window.__addStars; const C = window.__collie; C.S.wi.season -= 1; const a = C.S.stars; C.wiSeason(); return C.S.stars - a; });
      await p.waitForSelector('#modal:not([hidden]) h2', { timeout: 4000 });
      const mt = await p.locator('#modal h2').textContent();
      assert(/Світова рада|Корона/.test(mt), 'season modal title: ' + mt);
      const s3 = await S(g);
      assert(s3.wi.hist.length === Math.min(10, h0 + 1) && s3.wi.hist[0].r === rank, 'season history not recorded');
      const rw = await g.E(([r, d]) => window.__collie.wiDayReward(r, d), [rank, t.lib.dayNum() - 1]);
      assert(Math.abs(st0 - rw.stars) < 1e-6 && s3.wi.crowns === cr0 + (rw.crown || 0), `day reward wrong: ${st0}⭐, crowns ${cr0} -> ${s3.wi.crowns}, expected ${JSON.stringify(rw)}`);
      assert(s3.wi.me < s2.wi.me && s3.wi.riv.length === 5 && s3.wi.season === t.lib.dayNum(), `new season not reset (me ${s2.wi.me} -> ${s3.wi.me}, season ${s3.wi.season})`);
      await closeModals(p);
      t.note(`rank #${rank}, ${mt.trim()}`);
    }
  },
  {
    name: 'council: a place can be lost overnight, never after 24 hours',
    async run(t) {
      const g = await openEmp(t);
      const r = await g.E(() => {
        const W = S.wi, P = W.par, set = () => { W.me = 5000 * P; W.riv.forEach((x, i) => { x.v = (4600 - i * 500) * P; x.f = 1; }); W.uses = {}; };
        set(); wiRace = 86400; wiAdvance(12 * 3600, true); wiCacheT = -1e9; const night = wiRank();
        set(); wiRace = 0; wiAdvance(12 * 3600, true); wiCacheT = -1e9; const held = wiRank();
        const m0 = W.me; wiRecord(WI_T.recN); const m1 = W.me; wiRecord(50); return { night, held, rec: m1 > m0, more: W.me > m1 };
      });
      assert(r.night > 1 && r.held === 1, 'overnight race: ' + JSON.stringify(r)); assert(r.rec && !r.more, 'daily limit of records: ' + JSON.stringify(r));
    }
  },
  {
    name: 'council: the chapter of the week pays and gives a decree',
    async run(t) {
      const g = await openEmp(t);
      const r = await g.E(() => {
        window.addStars = window.__addStars; const W = S.wi, mon = weekOf(dayNum()) * 7 - 3; W.week = null; W.pick = 0; W.decree = null;
        for (let i = 0; i < 7; i++) weekDayPts(mon + i, i < 5 ? 1 : 6); const sum = weekSum(), s0 = S.stars, txt = weekDayPts(mon + 7, 2), pay = S.stars - s0, next = weekSum();
        setTab('emp'); renderList(); const b = [...document.querySelectorAll('.wk .item .act')]; const n = b.length; b[2].click(); const on = decreeOn('lobby'), sh = lobbySh(), left = document.querySelectorAll('.wk .item').length;
        W.decree.to = dayNum(); return { sum, pay, txt, next, n, on, sh, left, off: !decreeOn('lobby') };
      });
      assert(r.sum === 15 && r.pay === 20 && /указ/.test(r.txt) && r.next === 2, 'week: ' + JSON.stringify(r)); assert(r.n === 3 && r.on && Math.abs(r.sh - 0.045) < 1e-9 && r.left === 0 && r.off, 'decree: ' + JSON.stringify(r));
    }
  },
  {
    name: 'events: four rules in turn, each one works',
    async run(t) {
      const g = await openEmp(t);
      const r = await g.E(() => {
        const k0 = evKey(), o = {}, S0 = evKey; const at = i => { window.evKey = () => i; };
        const ids = []; const orig = EV_RULES.slice(); const only = id => { EV_RULES.fill(orig.find(x => x.id === id)); };
        for (let i = 0; i < 4; i++) ids.push(EV_RULES[(k0 + i) % 4].id);
        only('night'); const tap = lTapBase('ev'), mgr = lMgrCost('ev', 1), gold = goldFreq(); offlineCalc = true; const nt = lRevenue('ev', 0); only('tap'); const day = lRevenue('ev', 0); offlineCalc = false;
        o.tap = lTapBase('ev') - tap; only('cheap'); o.mgr = mgr - lMgrCost('ev', 1); o.town = lMgrCost('town', 1) === TOWN_BIZ[1].lm; only('gold'); o.gold = goldFreq() / gold; o.night = nt - day; o.ids = new Set(ids).size; orig.forEach((x, i) => { EV_RULES[i] = x; }); return o;
      });
      assert(r.ids === 4 && Math.abs(r.tap - Math.log10(3)) < 0.01 && Math.abs(r.mgr - 1) < 1e-9 && r.town && Math.abs(r.gold - 2) < 1e-9 && Math.abs(r.night - Math.log10(2)) < 1e-9, JSON.stringify(r));
    }
  },
  {
    name: 'council: crown only for first place on Sunday',
    async run(t) {
      const g = await openEmp(t);
      const r = await g.E(() => { const C = window.__collie, o = []; for (let d = 20000; d < 20007; d++) o.push([C.weekDay(d), C.wiDayReward(1, d), C.wiDayReward(2, d), C.wiDayReward(3, d), C.wiDayReward(5, d)]); return o; });
      for (const [wd, a, b, c, e] of r) assert((wd === 6 ? a.crown === 1 : !a.crown && a.stars === 30) && !b.crown && b.stars === 10 && c.stars === 5 && !e.stars, 'rewards of weekday ' + wd + ': ' + JSON.stringify([a, b, c, e]));
    }
  },
  {
    name: 'balance: income feedback stays below 1, roads do not fade',
    async run(t) {
      const g = await openEmp(t);
      // Developed: managers and roads at the levels where their share of the log stops growing, first place in the Council.
      const b = await g.E(() => { const C = window.__collie, S = C.S; for (const k of W5) { S.auto[k].lv = 60; S.mk.route[k] = 20; } S.wi.me = S.wi.riv.reduce((a, r) => a + r.v, 0) / 2; wiCacheT = -1e9; return C.balanceA(); });
      assert(b.a >= 0.75 && b.a <= 0.85, 'a = ' + b.a + ' is outside 0.75–0.85 on a developed save');
      const r = await g.E(() => { const C = window.__collie; return { rho: C.specRad(C.balanceK()), d: [0, 5, 15].map(l => lRoadAt('main', l + 1) - lRoadAt('main', l)), at: C.autoT('main') }; });
      assert(r.rho < 1, 'spectral radius ' + r.rho);
      assert(r.d.every(x => x > Math.log10(3)), 'a road level gives less than ×3: ' + r.d);
      t.note(`a ${b.a.toFixed(3)}, rho ${r.rho.toFixed(3)}`);
    }
  },
  {
    name: 'managers: turbo, pause, night shift',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      const tb0 = (await S(g)).ap.turbo;
      await p.locator('#list .item', { hasText: 'Турбо' }).locator('.act').click(); await p.waitForTimeout(300);
      assert((await S(g)).ap.turbo === tb0 + 1, 'turbo upgrade not bought');
      assert(await onEmp(g), 'left the empire tab after buying');
      // Pause / resume lives on the manager's card on Розвиток.
      await goWorld(p, 'main'); await openTab(p, 'upg');
      const on0 = (await S(g)).auto.main.on, pause = p.locator('#list .item.head .btn-ghost');
      await pause.click(); await p.waitForTimeout(200);
      assert((await S(g)).auto.main.on === !on0, 'pause toggle did nothing');
      await pause.click(); await p.waitForTimeout(200);
      await g.E(() => { const S = window.__collie.S; S.ap.night = Math.max(2, S.ap.night); S.auto.main.on = true; });
      const b0 = (await S(g)).autoBuys || 0;
      await g.E(() => window.__collie.nightShift(7200));
      const b1 = (await S(g)).autoBuys || 0;
      assert(b1 > b0, `night shift bought nothing (${b0} -> ${b1})`);
      t.note(`night shift +${b1 - b0} buys`);
    }
  },
  {
    name: 'lab autopilot «Лаборант Пробірка» hires and buys',
    async run(t) {
      const g = await t.open({ state: Object.assign(lateState(), {}) });
      const p = g.page; await closeModals(p);
      await g.E(() => {
        const C = window.__collie, S = C.S;
        // A real save may not have reached the lab yet: open it the way the game does (port's 5th business).
        if (!S.lab) { S.port.biz[4].lvl = Math.max(1, S.port.biz[4].lvl); C.ensureLayers(); C.renderList(); }
        S.lab.money = 9; S.stars = 500; S.auto.lab.lv = 0; S.auto.lab.on = true;
      });
      await g.E(() => window.__collie.ensureLayers());
      await g.E(() => window.__collie.setTab('biz')); // re-renders the world row, so a just-opened lab gets its button
      assert(await goWorld(p, 'lab') === 'lab', 'could not open the lab');
      await openTab(p, 'upg');
      const card = p.locator('#list .item.head', { hasText: 'Пробірка' });
      assert(await card.count() === 1, 'lab manager card not found on the lab upgrades tab');
      await card.locator('.act').click(); await p.waitForTimeout(500); await closeModals(p);
      assert(await g.E(() => window.__collie.S.auto.lab.lv) === 1, 'lab autopilot not hired');
      assert(await g.E(() => window.__collie.autoRateOf('lab')) > 0, 'lab autopilot rate is 0');
      const before = await g.E(() => window.__collie.S.lab.biz.map(b => b.lvl).join(','));
      await g.E(() => { for (let i = 0; i < 40; i++) window.__collie.autoRun(0.5); });
      const after = await g.E(() => window.__collie.S.lab.biz.map(b => b.lvl).join(','));
      assert(after !== before, 'lab autopilot bought nothing: ' + before);
      t.note(`lab levels ${before} -> ${after}`);
    }
  }
];
require('./run-all').runFile(__filename);
