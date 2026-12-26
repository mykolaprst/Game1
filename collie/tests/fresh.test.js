// A brand-new player: welcome, first taps, first purchases, every farm tab.
'use strict';
const { assert, closeModals, badText, openTab, tabIds } = require('./lib');

module.exports = [
  {
    name: 'first minutes: the hint itself starts the business, the goal never asks for a long wait, a good upgrade shows a dot',
    async run(t) {
      const g = await t.open({ state: null }), p = g.page; await closeModals(p);
      await p.locator('.biz[data-i="0"] .bar').click(); assert(await g.E(() => S.stats.starts) === 1, 'a tap on the hint did nothing');
      const r = await g.E(() => {
        S.biz[0].lvl = 30; S.biz[0].mgr = true; S.biz[1].lvl = 6; S.biz[1].mgr = true; S.biz[2].lvl = 1; S.money = 2; S.total = S.run = 4; S.stats.starts = 9; ngAt = -1; slowN++;
        const G = nearestGoal(), w = goalWait(G); S.money = 7; const dot = UI_DOT.upg(); return { t: G.t, w, dot, hire: goalWait({ cost: LG(MANAGERS[2].cost) }) };
      });
      assert(r.w <= 120, 'the goal waits ' + r.w + ' s: ' + r.t); assert(r.dot, 'no dot for an affordable upgrade');
    }
  },
  {
    name: 'welcome modal, taps earn money',
    async run(t) {
      const g = await t.open({ state: null });
      const p = g.page;
      assert(await p.locator('#modal:not([hidden]) h2').count(), 'welcome modal not shown on first start');
      const title = await p.locator('#modal h2').textContent();
      assert(/Колі Тайкун/.test(title), 'welcome title: ' + title);
      await p.locator('#modal .m-actions .act').click();
      assert(await p.locator('#modal[hidden]').count(), 'welcome modal did not close');
      assert(await g.E(() => document.getElementById('worlds').hidden), 'world row should be hidden for a new player');
      assert(await g.E(() => window.__collie.S.resetAt) === 0, 'fresh resetAt must be 0 (else a new device outranks the cloud save)');
      const box = await p.locator('#scene').boundingBox();
      for (let k = 0; k < 40; k++) { await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(15); }
      const st = await g.E(() => ({ taps: window.__collie.S.stats.taps, money: window.__collie.S.money }));
      assert(st.taps >= 40, 'taps counted: ' + st.taps);
      assert(st.money > 0, 'money (log10) after 40 taps should be > 0, got ' + st.money);
      t.note(`taps ${st.taps}, money 10^${st.money.toFixed(2)}`);
      assert(!(await badText(p)), 'broken number on screen: ' + await badText(p));
    }
  },
  {
    name: 'first minutes: short welcome, a hint on the business, orders differ, chapters do not interrupt',
    async run(t) {
      const g = await t.open({ state: null }), p = g.page;
      const words = (await p.locator('#modal p').first().textContent()).trim().split(/\s+/).length;
      assert(words <= 20, 'the welcome is ' + words + ' words long'); await closeModals(p);
      assert(await p.locator('.biz.hint').count() === 1, 'no hint on the first business');
      for (let i = 0; i < 3; i++) { await p.locator('.biz.hint .icon-btn').click(); await g.E(() => { S.biz[0].prog = 1; }); await p.waitForTimeout(400); }
      assert(await g.E(() => S.stats.starts) === 3 && !(await p.locator('.biz.hint').count()), 'the hint must go after three starts');
      const same = await g.E(() => { let bad = 0; for (let k = 0; k < 300; k++) { S.orders = [null, null, null]; for (let i = 0; i < 3; i++) S.orders[i] = newOrder(); if (new Set(S.orders.map(o => o.type + (o.i ?? ''))).size < 3) bad++; } return bad; });
      assert(same === 0, same + ' of 300 order sets had two alike');
      await g.E(() => { S.stats.taps = 31; lastTap = 0; }); await p.waitForFunction(() => S.story.ch >= 0, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500);
      const r = await g.E(() => ({ ch: S.story.ch, win: !document.getElementById('modal').hidden, dot: !document.querySelector('[data-tab=goals] .dot').hidden }));
      assert(r.ch === 0 && !r.win && r.dot, 'chapter 1 should be a line and a dot, not a window: ' + JSON.stringify(r));
      await openTab(p, 'goals'); await p.waitForTimeout(300);
      assert(await g.E(() => document.querySelector('[data-tab=goals] .dot').hidden), 'the dot stays after the chapter was seen');
    }
  },
  {
    name: 'the buy amount survives a reload, «До ×2» after a new empire',
    async run(t) {
      const g = await t.open({ state: null }), p = g.page; await closeModals(p);
      const def = await g.E(() => { S.run = S.total = 20; const b = buyN; retire(); return [b, buyN]; });
      assert(def.join() === '1,next', 'default amounts: ' + def); await p.waitForTimeout(1500); await closeModals(p); // the league window comes a moment later
      await p.locator('#buySeg button[data-n="100"]').click(); await p.reload(); await p.waitForTimeout(600);
      assert(await g.E(() => buyN) === 100, 'the buy amount was forgotten');
    }
  },
  {
    name: 'buy levels, "ДО ×2" buys to the next milestone',
    async run(t) {
      const g = await t.open({ state: null });
      const p = g.page; await closeModals(p);
      await g.E(() => { const S = window.__collie.S; S.money = 9; S.biz[0].lvl = 60; S.biz[1].lvl = 7; window.__collie.renderList(); });
      const lv0 = await g.E(() => window.__collie.S.biz[0].lvl);
      await p.locator('#buySeg button', { hasText: '+1' }).first().click();
      await p.locator('.biz .buy').first().click();
      assert(await g.E(() => window.__collie.S.biz[0].lvl) === lv0 + 1, '×1 buy did not add one level');
      await p.locator('#buySeg button', { hasText: 'До бонусу' }).click(); await p.waitForTimeout(150);
      await p.locator('.biz .buy').nth(1).click(); await p.waitForTimeout(150);
      const lv = await g.E(() => window.__collie.S.biz.slice(0, 3).map(b => b.lvl));
      assert(lv[1] > 7 && lv[1] % 25 === 0, 'ДО ×2 should land on a milestone (multiple of 25), got ' + lv[1]);
      t.note('levels ' + lv.join(','));
    }
  },
  {
    name: 'tabs unlock step by step and render',
    async run(t) {
      const g = await t.open({ state: null });
      const p = g.page; await closeModals(p);
      assert((await tabIds(p)).join() === 'biz,upg', 'a new player should see two tabs, got ' + await tabIds(p));
      await g.E(() => { window.__collie.S.stats.taps = 40; }); await p.waitForTimeout(700);
      const ids = await tabIds(p); assert(ids.join() === 'biz,upg,goals', 'after 40 taps: ' + ids);
      for (const id of ids) {
        await openTab(p, id);
        assert(await g.E(() => document.getElementById('list').children.length) > 0, id + ' is empty');
        const bad = await badText(p); assert(!bad, `tab ${id} shows broken number: ${bad}`);
      }
      await p.click('#setBtn'); await p.waitForTimeout(200);
      assert(/Налаштування/.test(await p.locator('#modal h2').textContent()), 'settings modal did not open');
      await closeModals(p);
    }
  },
  {
    name: 'treats: cookie boosts stack into one chip, capped',
    async run(t) {
      const g = await t.open({ state: null });
      await closeModals(g.page);
      const r = await g.E(() => {
        const C = window.__collie; C.S.treats = 14; const m = [];
        for (let i = 0; i < 14; i++) { C.useTreat('x2', document.body); const b = C.S.boosts.find(x => x.label === 'Печиво'); m.push(b ? b.mult : 0); }
        return { m, left: C.S.treats, none: C.useTreat('x2', document.body), n: C.S.boosts.filter(x => x.label === 'Печиво').length, chips: document.querySelectorAll('#events .boost').length };
      });
      assert(r.n === 1, 'cookie boosts should merge into one, got ' + r.n);
      assert(Math.max(...r.m) <= 11, 'cookie multiplier above cap 11: ' + r.m.join(','));
      assert(r.left === 0 && r.none === false, 'each use must cost one treat, and none left must refuse: ' + JSON.stringify(r));
      assert(r.chips >= 1, 'no boost chip in the event strip');
      t.note('mults ' + r.m.join(','));
    }
  },
  {
    name: 'treats: the hourglass pays an hour, the whistle taps, a wrong kind costs nothing',
    async run(t) {
      const g = await t.open({ state: null }); await closeModals(g.page);
      const r = await g.E(() => {
        const C = window.__collie, S = C.S; S.treats = 3; S.biz[0].lvl = 50; S.biz[0].mgr = true; S.money = 1;
        const bad = C.useTreat('nope'), l0 = S.treats, inc = C.perSec(), m0 = S.money; C.useTreat('warp', document.body);
        const gain = Math.log10(10 ** S.money - 10 ** m0) - inc; C.useTreat('auto', document.body);
        return { bad, l0, gain, left: S.treats, auto: autoUntil > Date.now() };
      });
      assert(r.bad === false && r.l0 === 3, 'an unknown kind used a treat');
      assert(Math.abs(r.gain - Math.log10(3600)) < 0.01, 'hourglass should give 1 h of income, gave 10^' + r.gain + ' s');
      assert(r.left === 1 && r.auto, 'whistle did not start: ' + JSON.stringify(r));
    }
  },
  {
    name: 'shop: ⭐ prices, unlocks, max level',
    async run(t) {
      const g = await t.open({ state: null }); await closeModals(g.page);
      const r = await g.E(() => {
        const C = window.__collie, S = C.S, X = id => C.SHOP.find(x => x.id === id), b = document.createElement('button'); S.stars = 0;
        const poor = (C.buyItem(X('squeak'), b), S.shop.squeak || 0);
        S.stars = 1e6; const c = C.itemCost(X('squeak'), 0), s0 = S.stars; C.buyItem(X('squeak'), b); const paid = s0 - S.stars;
        for (let i = 0; i < 20; i++) C.buyItem(X('frisbee'), b);
        const s1 = S.stars; C.buyItem(X('yarn'), b);
        const rising = C.SHOP.every(x => { for (let l = 1; l < (x.max || 60); l++) if (!(C.itemCost(x, l) > C.itemCost(x, l - 1))) return false; return !x.max || C.itemCost(x, x.max) === null; });
        return { poor, c, paid, squeak: S.shop.squeak, fr: S.shop.frisbee, yarn: S.shop.yarn || 0, same: s1 === S.stars, rising };
      });
      assert(r.poor === 0, 'bought without ⭐'); assert(r.paid === r.c && r.squeak === 1, 'wrong price: ' + JSON.stringify(r));
      assert(r.fr === 10, 'capped item went past its max: ' + r.fr); assert(r.yarn === 0 && r.same, 'a locked item was sold');
      assert(r.rising, 'prices do not rise, or a maxed item still has a price');
    }
  },
  {
    name: 'daily: two tasks of three open the chest once, the third gives a treat',
    async run(t) {
      const g = await t.open({ state: null }); await closeModals(g.page);
      const r = await g.E(() => {
        const C = window.__collie, S = C.S, b = document.createElement('button'), d = S.daily; d.ids = [0, 4, 5]; d.prog = [0, 0, 0];
        C.claimDaily(b); const early = d.claimed; track('taps', 1000); track('levels', 49); track('orders', 2); C.claimDaily(b); const part = d.claimed;
        track('levels'); const s0 = S.stars, t0 = S.treats; C.claimDaily(b); const s1 = S.stars; C.claimDaily(b); track('orders'); track('orders');
        return { early, part, prog: d.prog, claimed: d.claimed, stars: s1 - s0, treats: S.treats - t0, twice: S.stars !== s1 };
      });
      assert(!r.early && !r.part, 'the chest opened before two were done'); assert(r.prog.join() === '300,50,3', 'progress: ' + r.prog);
      assert(r.claimed && r.stars === 6 && r.treats === 3 && !r.twice, 'chest reward: ' + JSON.stringify(r));
    }
  },
  {
    name: 'golden sheep can be caught',
    async run(t) {
      const g = await t.open({ state: null });
      const p = g.page; await closeModals(p);
      await g.E(() => { window.__collie.S.money = 1; window.__collie.spawnGold(); });
      await p.waitForSelector('.gold-sheep', { timeout: 3000 });
      await p.waitForTimeout(600);
      await p.locator('.gold-sheep').dispatchEvent('pointerdown');
      await p.waitForTimeout(400);
      const n = await g.E(() => window.__collie.S.stats.gold);
      assert(n === 1, 'stats.gold after catching: ' + n);
    }
  }
];
require('./run-all').runFile(__filename);
