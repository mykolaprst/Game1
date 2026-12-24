// Late-game smoke: the fixture (or COLLIE_SAVE) loads, every world and every tab renders without errors.
'use strict';
const { assert, closeModals, badText, badState, tabIds, openTab, goWorld, lateState, lateSource, openWorlds } = require('./lib');

module.exports = [
  {
    name: 'late save loads with all worlds open',
    async run(t) {
      const g = await t.open({ state: lateState() });
      const p = g.page; await closeModals(p);
      const nav = await g.E(() => [...document.querySelectorAll('#worlds button')].map(b => (b.dataset.k || b.className.replace('wd ', '')) + (b.classList.contains('locked') ? '(locked)' : '')));
      t.note(nav.join(' '));
      // The fixture opens every world; a real save (COLLIE_SAVE) may not have them all yet.
      const need = lateSource() === 'fixture' ? ['main', 'town', 'fab', 'port', 'lab', 'ev'] : ['main'];
      for (const k of need) assert(nav.includes(k), 'world button missing or locked: ' + k + ' in ' + nav.join(','));
      const bs = await badState(p); assert(!bs.length, 'non-finite numbers in state: ' + bs.join(', '));
      const tot0 = await g.E(() => window.__collie.S.total);
      await p.waitForTimeout(2500);
      const tot1 = await g.E(() => window.__collie.S.total);
      assert(tot1 > tot0, `lifetime total did not grow in 2.5 s (${tot0} -> ${tot1})`);
    }
  },
  {
    name: 'every world and every tab renders',
    async run(t) {
      const g = await t.open({ state: lateState() });
      const p = g.page; await closeModals(p);
      let n = 0;
      const ids = await tabIds(p); assert(ids.join() === 'biz,upg,goals,emp,glory', 'tabs: ' + ids);
      for (const k of await openWorlds(p)) {
        const w = await goWorld(p, k); assert(w === k, `switching to ${k} landed in ${w}`);
        for (const id of ids) {
          await openTab(p, id); await closeModals(p);
          const r = await g.E(() => ({ n: document.getElementById('list').children.length, w: window.__collie.world }));
          assert(r.w === k, `${k}/${id}: world changed to ${r.w}`); assert(r.n > 0, `${k}/${id} is empty`);
          const bad = await badText(p); assert(!bad, `${k}/${id} shows a broken number: "${bad}"`);
          n++;
        }
      }
      t.note(n + ' world/tab screens');
    }
  },
  {
    name: '10 simulated sessions keep the state finite',
    async run(t) {
      const g = await t.open({ state: lateState() });
      const p = g.page; await closeModals(p);
      for (let c = 0; c < 10; c++) {
        await g.E(() => { const C = window.__collie; for (let k = 0; k < 60; k++) { C.catchUp(20); C.autoRun(5); } C.ecoTick && C.ecoTick(60); C.wiTick(60); });
        await closeModals(p);
      }
      const bs = await badState(p); assert(!bs.length, 'non-finite numbers after sim: ' + bs.join(', '));
      const bad = await badText(p); assert(!bad, 'broken number on screen after sim: ' + bad);
      const size = await g.E(() => JSON.stringify(window.__collie.S).length);
      assert(size < 400000, 'save grew to ' + size + ' bytes');
      t.note('save ' + size + ' bytes');
    }
  }
];
require('./run-all').runFile(__filename);
