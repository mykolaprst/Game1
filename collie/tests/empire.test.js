// Imperia (emp) screen: markets, oligarchy, world council, autopilots (incl. the lab autopilot).
// Oligarchy checks are deliberately loose: that screen is being redesigned.
'use strict';
const { assert, closeModals, settle, badText, tabNames, clickTab, goWorld, lateState } = require('./lib');

const EMP = { mk: 0, olig: 1, world: 2, auto: 3 };
async function openEmp(t, extra) {
  const s = lateState(); if (extra) extra(s);
  const g = await t.open({ state: s });
  await closeModals(g.page);
  // Freeze ⭐ income from new powers of ten, so spending checks are exact.
  await g.E(() => { const M = window.__collie.S.mk; for (const k of ['main', 'town', 'fab', 'port', 'lab']) M.mag[k] = 1e9; });
  assert(await goWorld(g.page, 'emp') === 'emp', 'Imperia button did not open the empire screen');
  return g;
}
const S = g => g.E(() => JSON.parse(JSON.stringify(window.__collie.S)));
const title = g => g.E(() => document.getElementById('tabTitle').textContent.trim());

module.exports = [
  {
    name: 'tabs and dashboard chips',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      const names = await tabNames(p);
      assert(names.length === 4, 'expected 4 empire tabs, got ' + names.join('|'));
      const titles = [];
      for (let i = 0; i < 4; i++) { await clickTab(p, i); await closeModals(p); titles.push(await title(g)); assert(await g.E(() => document.querySelectorAll('#list .map').length) === 1, 'no .map body on tab ' + names[i]); }
      assert(new Set(titles).size === 4, 'tab titles not distinct: ' + titles.join('|'));
      // The four chips on top switch tabs too.
      for (let i = 3; i >= 0; i--) { await p.locator('.emp-dash .emp-k').nth(i).click(); await p.waitForTimeout(200); assert(await title(g) === titles[i], `chip ${i} opened "${await title(g)}"`); }
      const bad = await badText(p); assert(!bad, 'broken number: ' + bad);
      await p.locator('#worlds button[data-k="main"]').click(); await p.waitForTimeout(200);
      assert(await g.E(() => window.__collie.world) === 'main', 'could not leave the empire screen to the farm');
      t.note(titles.join(' | '));
    }
  },
  {
    name: 'markets: hype keeps screen and scroll',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      await clickTab(p, EMP.mk);
      const inf0 = (await S(g)).mk.inf, ev0 = (await S(g)).mk.ev.filter(e => e.hype).length;
      await g.E(() => window.scrollTo(0, 400)); const y0 = await g.E(() => scrollY);
      const hy = p.locator('#list .act.sm', { hasText: 'Ажіотаж' }).first();
      await hy.scrollIntoViewIfNeeded(); const y1 = await g.E(() => scrollY);
      await hy.click(); await p.waitForTimeout(400);
      const s = await S(g);
      // v4.9: ⭐ also trickle in every second, so allow the small income earned during the test.
      assert(s.mk.inf - (inf0 - 3) > -1e-9 && s.mk.inf - (inf0 - 3) < 0.5, `hype should cost 3⭐: ${inf0} -> ${s.mk.inf}`);
      assert(s.mk.ev.filter(e => e.hype).length === ev0 + 1, 'no hype event added');
      assert(await p.locator('.burst').count(), 'no ×N burst after hype');
      assert(await g.E(() => window.__collie.world) === 'emp' && /Ринки/.test(await title(g)), 'left the markets tab after hype');
      const y2 = await g.E(() => scrollY);
      assert(Math.abs(y2 - y1) < 40, `scroll jumped after hype: ${y1} -> ${y2}`);
      t.note(`inf ${inf0}→${s.mk.inf}, scroll ${y0}/${y1}→${y2}`);
    }
  },
  {
    name: 'autopilots: upgrading an agent keeps the scroll position',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      await clickTab(p, EMP.auto);
      await g.E(() => { window.__collie.S.mk.inf = 5000; }); // v4.9.8: manager levels cost ⭐
      const bs = p.locator('#list .ol-row', { hasText: 'Лаборант' }).locator('button.act.sm', { hasText: '⭐' }); // the last world manager
      const n = await bs.count(); assert(n > 0, 'no affordable autopilot upgrade on the late save');
      const b = bs.first(); await b.scrollIntoViewIfNeeded();
      await g.E(() => window.scrollBy(0, 60)); const y1 = await g.E(() => scrollY);
      assert(y1 > 200, `test needs a scrolled page, scrollY=${y1}`);
      const lv0 = JSON.stringify((await S(g)).auto);
      await b.click(); await p.waitForTimeout(400);
      assert(JSON.stringify((await S(g)).auto) !== lv0, 'the upgrade did not buy anything');
      const y2 = await g.E(() => scrollY);
      assert(Math.abs(y2 - y1) < 40, `scroll jumped after an autopilot upgrade: ${y1} -> ${y2}`);
      t.note(`scroll ${y1} -> ${y2}`);
    }
  },
  {
    name: 'markets: road upgrade and news actions',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      await clickTab(p, EMP.mk);
      const r0 = (await S(g)).mk.route;
      await p.locator('.map-ar .act.sm').first().click(); await p.waitForTimeout(300);
      const r1 = (await S(g)).mk.route;
      const sum = r => Object.values(r).reduce((a, b) => a + b, 0);
      assert(sum(r1) === sum(r0) + 1, `road not bought: ${JSON.stringify(r0)} -> ${JSON.stringify(r1)}`);
      // News: generate a few and act on the first live one (deal or fix), if any.
      await g.E(() => { for (let i = 0; i < 8; i++) window.__collie.mkNews(); });
      await p.waitForTimeout(300);
      const nb = p.locator('.mk-news .act');
      if (await nb.count()) { const inf = (await S(g)).mk.inf; await nb.first().click(); await p.waitForTimeout(300); assert((await S(g)).mk.inf < inf, 'news action did not spend ⭐'); t.note('news action ok'); }
      else t.note('no actionable news generated');
      assert((await S(g)).mk.news.length >= 1, 'news list empty');
    }
  },
  {
    name: 'oligarchy: opens and renders (loose)',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      await clickTab(p, EMP.olig); await closeModals(p);
      const intro = p.locator('#list .act', { hasText: 'Олігархат' });
      if (!(await g.E(() => window.__collie.S.eco.on)) && await intro.count()) {
        await intro.first().click(); await p.waitForTimeout(300);
        await closeModals(p);
      } else if (!(await g.E(() => window.__collie.S.eco.on))) {
        await g.E(() => window.__collie.startOlig()); await closeModals(p); t.note('opened via startOlig(): no intro button found');
      }
      assert(await g.E(() => window.__collie.S.eco.on) === 1, 'oligarchy did not open');
      await g.E(() => { window.__collie.ecoTick(30); });
      if (await g.E(() => window.__collie.world) !== 'emp') await goWorld(p, 'emp');
      await clickTab(p, EMP.olig); await closeModals(p);
      assert(await g.E(() => document.querySelectorAll('#list .map *').length) > 5, 'oligarchy tab is empty after opening');
      const bad = await badText(p); assert(!bad, 'broken number: ' + bad);
      t.note('cap 10^' + (await g.E(() => window.__collie.S.eco.cap)).toFixed(2));
    }
  },
  {
    name: 'world council: lobby op, rival move, season rollover',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      await clickTab(p, EMP.world);
      // v4.9.9: actions give less the bigger your share; start from a small share so the full +3% applies.
      const me0 = await g.E(() => window.__collie.S.wi.me);
      await g.E(() => { const W = window.__collie.S.wi; W.me = W.riv.reduce((a, r) => a + r.v, 0) / 5; });
      const s0 = await S(g);
      await p.locator('.mk-sk', { hasText: 'Лобі у Світовій раді' }).locator('.act').click(); await p.waitForTimeout(300);
      const s1 = await S(g);
      assert((s1.wi.uses.council || 0) === (s0.wi.uses.council || 0) + 1, 'lobby op not counted');
      // v4.9.5: operations move share points of the Rada (lobby = +3%), taken from the rivals.
      const sh = w => w.me / (w.me + w.riv.reduce((a, r) => a + r.v, 0));
      assert(sh(s1.wi) - sh(s0.wi) > 0.025, `lobby gave no share: ${(sh(s0.wi) * 100).toFixed(1)}% -> ${(sh(s1.wi) * 100).toFixed(1)}%`);
      await g.E(m => { window.__collie.S.wi.me = m; }, me0); // back to the save's real standing for the rollover checks
      assert(s1.mk.inf < s0.mk.inf, 'lobby did not cost ⭐');
      assert(await g.E(() => document.querySelectorAll('.wi-board .wi-row').length) === 6, 'leaderboard should have 6 rows');
      // Rival move (forced: far-future time passes the cooldown).
      const n0 = s1.mk.news.length;
      await g.E(() => window.__collie.rivalMoves(Date.now() + 1e10));
      const s2 = await S(g);
      assert(s2.mk.news.length === Math.min(8, n0 + 1) && s2.mk.news[0].riv, 'rival move did not post news');
      await closeModals(p);
      // Season rollover.
      const h0 = s2.wi.hist.length, rank = await g.E(() => window.__collie.wiRank()), cr0 = s2.wi.crowns, la0 = s2.rada.laurels;
      await g.E(() => { window.__collie.S.wi.season -= 1; window.__collie.wiSeason(); });
      await p.waitForSelector('#modal:not([hidden]) h2', { timeout: 4000 });
      const mt = await p.locator('#modal h2').textContent();
      assert(/Сезон Світової ради/.test(mt), 'season modal title: ' + mt);
      const s3 = await S(g);
      assert(s3.wi.hist.length === Math.min(10, h0 + 1) && s3.wi.hist[0].r === rank, 'season history not recorded');
      // v4.9: the daily #1 wins a 🌿 laurel; crowns come only from a weekly Cup final (which runs if the rollover crossed Monday).
      const cupWin = !!(s3.rada.fin && s3.rada.fin.r === 1 && Date.now() - s3.rada.fin.at < 60000);
      assert(s3.wi.crowns === cr0 + (cupWin ? 1 : 0), 'crown count wrong: ' + cr0 + ' -> ' + s3.wi.crowns);
      assert(s3.rada.laurels === Math.min(10, la0 + (rank === 1 ? 1 : 0)), `laurels wrong for rank ${rank}: ${la0} -> ${s3.rada.laurels}`);
      assert(Object.values(s3.rada.pts).reduce((a, b) => a + b, 0) > 0 || (s3.rada.fin && Date.now() - s3.rada.fin.at < 60000), 'cup points not awarded');
      assert(s3.wi.me < s2.wi.me && s3.wi.riv.length === 5 && s3.wi.season === t.lib.dayNum(), `new season not reset (me ${s2.wi.me} -> ${s3.wi.me}, season ${s3.wi.season})`);
      await closeModals(p);
      t.note(`rank #${rank}, ${mt.trim()}`);
    }
  },
  {
    name: 'autopilot HQ: upgrades, night shift, rows',
    async run(t) {
      const g = await openEmp(t), p = g.page;
      await clickTab(p, EMP.auto);
      assert(await p.locator('.ap-kpi').count(), 'no autopilot KPIs');
      const rows = await g.E(() => [...document.querySelectorAll('.aphq .ol-row b')].map(x => x.textContent));
      for (const n of ['Управителька Зоря', 'Бригадир Гвинтик', 'Боцман Якорик', 'Професорка Колба', 'Лаборант Пробірка'])
        assert(rows.some(r => r.includes(n)), 'autopilot row missing: ' + n + ' in ' + rows.join(','));
      const tb0 = (await S(g)).ap.turbo;
      await p.locator('.aphq .mk-sk', { hasText: 'Турбо' }).locator('.act').click(); await p.waitForTimeout(300);
      assert((await S(g)).ap.turbo === tb0 + 1, 'turbo upgrade not bought');
      assert(await g.E(() => window.__collie.world) === 'emp' && /Автопілоти/.test(await title(g)), 'left the autopilot tab after buying');
      // Pause / resume the farm autopilot.
      const on0 = (await S(g)).auto.main.on;
      await p.locator('.aphq .ol-row', { hasText: 'Управителька Зоря' }).locator('.btn-ghost').click(); await p.waitForTimeout(200);
      assert((await S(g)).auto.main.on === !on0, 'pause toggle did nothing');
      await p.locator('.aphq .ol-row', { hasText: 'Управителька Зоря' }).locator('.btn-ghost').click(); await p.waitForTimeout(200);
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
        S.lab.money = 9; S.auto.lab.lv = 0; S.auto.lab.on = true;
      });
      await g.E(() => window.__collie.ensureLayers());
      await g.E(() => window.__collie.setTab('biz')); // re-renders the world row, so a just-opened lab gets its button
      assert(await goWorld(p, 'lab') === 'lab', 'could not open the lab');
      const names = await tabNames(p);
      const ui = names.findIndex(n => /Покращення/.test(n));
      assert(ui >= 0, 'lab has no upgrades tab: ' + names.join('|'));
      await clickTab(p, ui);
      const card = p.locator('.auto-card', { hasText: 'Пробірка' });
      assert(await card.count() === 1, 'lab autopilot card not found on the lab upgrades tab');
      await card.locator('.act').click(); await p.waitForTimeout(500); await closeModals(p);
      assert(await g.E(() => window.__collie.S.auto.lab.lv) === 1, 'lab autopilot not hired');
      assert(await g.E(() => window.__collie.autoRateOf('lab')) > 0, 'lab autopilot rate is 0');
      const before = await g.E(() => window.__collie.S.lab.biz.map(b => b.lvl).join(','));
      await g.E(() => { for (let i = 0; i < 40; i++) window.__collie.autoRun(0.5); });
      const after = await g.E(() => window.__collie.S.lab.biz.map(b => b.lvl).join(','));
      assert(after !== before, 'lab autopilot bought nothing: ' + before);
      t.note(`lab levels ${before} -> ${after}`);
      // It also shows in the HQ.
      await goWorld(p, 'emp'); await clickTab(p, EMP.auto);
      const row = await p.locator('.aphq .ol-row', { hasText: 'Лаборант Пробірка' }).innerText();
      assert(/працює/.test(row), 'HQ row for lab autopilot does not say it works: ' + row.replace(/\n/g, ' '));
    }
  }
];
require('./run-all').runFile(__filename);
