// Offline catch-up: the basket modal, collecting it, the offline cap, night shift, short absences.
'use strict';
const { assert, closeModals, badState, lateState } = require('./lib');

const H = 3600e3;
async function basket(t, g) {
  const p = g.page;
  await p.waitForSelector('#modal:not([hidden]) .basket', { timeout: 5000 });
  const txt = await p.locator('#modal').innerText();
  const s0 = await g.E(() => ({ pending: window.__collie.S.pending, sec: window.__collie.S.pendingSec, cut: window.__collie.S.pendingCut, money: window.__collie.S.money, buys: window.__collie.S.autoBuys || 0 }));
  for (let k = 0; k < 5; k++) { await p.locator('#modal .basket').dispatchEvent('pointerdown'); await p.waitForTimeout(60); }
  await p.waitForTimeout(200);
  const s1 = await g.E(() => ({ pending: window.__collie.S.pending, money: window.__collie.S.money, hidden: document.getElementById('modal').hidden }));
  return { txt, s0, s1 };
}

module.exports = [
  {
    name: '3 h away: basket collects the offline income',
    async run(t) {
      const st = lateState(); for (const k of Object.keys(st.auto)) st.auto[k].on = true;
      st.pending = -1e300; st.ap = Object.assign({}, st.ap, { night: Math.max(2, (st.ap || {}).night || 0) });
      const g = await t.open({ state: st, awayMs: 3 * H });
      const r = await basket(t, g);
      assert(/Поки тебе не було/.test(r.txt), 'basket modal title missing: ' + r.txt.slice(0, 80));
      assert(r.s0.pending > 0, 'nothing pending after 3 h: ' + r.s0.pending);
      assert(Math.abs(r.s0.sec - 3 * 3600) < 120 && !r.s0.cut, `pendingSec ${r.s0.sec}, cut ${r.s0.cut}`);
      assert(r.s0.buys > 0, 'night shift bought nothing offline (Нічна зміна II set)');
      assert(r.s1.hidden, 'basket modal still open after 5 taps');
      assert(r.s1.pending < -1e299, 'pending not cleared: ' + r.s1.pending);
      assert(r.s1.money >= r.s0.pending - 1e-6, `money after collecting (10^${r.s1.money}) below the basket (10^${r.s0.pending})`);
      const bs = await badState(g.page); assert(!bs.length, 'non-finite: ' + bs.join(','));
      await g.page.waitForTimeout(3500); await closeModals(g.page); // night-shift toast comes after 3.2 s
      t.note(`basket 10^${r.s0.pending.toFixed(2)}, night shift ${r.s0.buys} buys`);
    }
  },
  {
    name: '3 days away: capped at the offline limit',
    async run(t) {
      const g = await t.open({ state: lateState(), awayMs: 72 * H });
      const r = await basket(t, g);
      assert(r.s0.cut === true, 'pendingCut should be true after 72 h');
      assert(r.s0.sec < 72 * 3600 && r.s0.sec >= 8 * 3600, 'pendingSec not capped: ' + r.s0.sec);
      assert(/Довше ніж/.test(r.txt), 'cap note missing in the basket text');
      t.note('cap ' + (r.s0.sec / 3600) + ' h');
    }
  },
  {
    name: 'early player: 1 h away gives a basket',
    async run(t) {
      const g0 = await t.open({ state: null });
      await closeModals(g0.page);
      const st = await g0.E(() => { const S = window.__collie.S; S.biz[0].lvl = 10; S.biz[0].mgr = true; S.biz[1].lvl = 3; S.biz[1].mgr = true; S.stats.taps = 50; S.money = 2; S.run = 3; S.total = 3; return JSON.parse(JSON.stringify(S)); });
      const g = await t.open({ state: st, awayMs: 1 * H });
      const r = await basket(t, g);
      assert(r.s0.pending > 0 && r.s1.hidden, 'early basket did not work: ' + JSON.stringify(r.s0));
    }
  },
  {
    name: 'short absence (10 s): no basket',
    async run(t) {
      const st = lateState(); st.pending = -1e300; // a real save can carry an uncollected basket
      const g = await t.open({ state: st, awayMs: 10e3 });
      await g.page.waitForTimeout(800);
      assert(!(await g.page.locator('#modal:not([hidden]) .basket').count()), 'basket shown after only 10 s away');
    }
  },
  {
    name: 'returning to the tab runs catch-up',
    async run(t) {
      const g = await t.open({ state: lateState() });
      const p = g.page; await closeModals(p);
      // Pretend the tab was hidden for 2 h: move "saved" back, then fire visibilitychange (visible).
      await g.E(() => { window.__collie.S.saved = Date.now() - 2 * 3600e3; document.dispatchEvent(new Event('visibilitychange')); });
      await p.waitForSelector('#modal:not([hidden]) .basket', { timeout: 4000 });
      await closeModals(p);
      assert(await g.E(() => window.__collie.S.pending) < -1e299, 'pending not collected');
    }
  }
];
require('./run-all').runFile(__filename);
