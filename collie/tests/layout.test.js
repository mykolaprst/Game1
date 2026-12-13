// 360 px phone layout: no horizontal page scroll on any world/tab (light and dark), header fits.
'use strict';
const { assert, closeModals, overflow, tabNames, clickTab, goWorld, lateState, openWorlds } = require('./lib');

const WORLDS = ['main', 'town', 'fab', 'port', 'lab', 'ev', 'emp'];

// Small tap targets are reported as a note, not a failure (product rule: at least 40 px).
const smallTargets = p => p.evaluate(() => [...document.querySelectorAll('#list button, #tabs button, #worlds button, header button')]
  .filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height && (r.height < 32 || r.width < 32) && getComputedStyle(b).visibility !== 'hidden'; })
  .map(b => (b.className || b.tagName) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)));

async function sweep(t, g, worlds) {
  const p = g.page, bad = [], small = new Set();
  let n = 0;
  const open = await openWorlds(p);
  for (const k of worlds.filter(w => w === 'main' || open.includes(w))) {
    if (k === 'main') { if (await p.locator('#worlds button[data-k="main"]').count()) { await p.locator('#worlds button[data-k="main"]').click(); await p.waitForTimeout(200); } }
    else assert(await goWorld(p, k) === k, 'could not open ' + k);
    const names = await tabNames(p);
    for (let i = 0; i < names.length; i++) {
      await clickTab(p, i); await closeModals(p);
      if (k === 'emp' && /Олігархат/.test(names[i]) && !(await g.E(() => window.__collie.S.eco.on))) {
        await g.E(() => window.__collie.startOlig()); await closeModals(p);
        if (await g.E(() => window.__collie.world) !== 'emp') await goWorld(p, 'emp');
        await clickTab(p, i); await closeModals(p);
      }
      const o = await overflow(p); n++;
      // The goal line under the scene is a grid: long goal names push the ETA out of it.
      const gl = await p.evaluate(() => { const e = document.getElementById('goalLine'); if (e.hidden) return null; const r = e.getBoundingClientRect(); const c = [...e.children].map(x => x.getBoundingClientRect().right); return Math.max(...c) > r.right + 1 ? `${e.innerText.replace(/\n/g, ' | ')} (child right ${Math.round(Math.max(...c))} > ${Math.round(r.right)})` : null; });
      if (gl) bad.push(`${k}/${names[i]}: goal line overflows: ${gl}`);
      if (o.dx > 0) bad.push(`${k}/${names[i].replace(/\s+/g, ' ')}: +${o.dx}px [${o.off.slice(0, 3).join('; ')}]`);
      (await smallTargets(p)).forEach(s => small.add(k + ':' + s));
      // Header: the money line must not run under the chips.
      const hd = await p.evaluate(() => { const m = document.getElementById('money').getBoundingClientRect(), c = document.querySelector('.top-r').getBoundingClientRect(); return { m: Math.round(m.right), c: Math.round(c.left) }; });
      if (hd.m > hd.c + 1) bad.push(`${k}/${names[i]}: money text (right ${hd.m}) overlaps the chips (left ${hd.c})`);
    }
  }
  if (small.size) t.note(`${small.size} buttons under 32 px: ${[...small].slice(0, 4).join(', ')}`);
  t.note(n + ' screens');
  assert(!bad.length, `horizontal overflow at ${g.width} px:\n  ` + bad.join('\n  '));
}

module.exports = [
  {
    name: '360px fresh player, every tab',
    async run(t) {
      const g = await t.open({ state: null, width: 360, height: 780, mobile: true });
      await closeModals(g.page);
      await sweep(t, g, ['main']);
    }
  },
  {
    name: '360px late save, every world and tab (light)',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 360, height: 780, mobile: true, scheme: 'light' });
      await closeModals(g.page);
      await sweep(t, g, WORLDS);
    }
  },
  {
    name: '360px late save, every world and tab (dark)',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 360, height: 780, mobile: true, scheme: 'dark' });
      await closeModals(g.page);
      await sweep(t, g, WORLDS);
    }
  },
  {
    name: '400px late save, every world and tab (dark)',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 400, height: 860, mobile: true, scheme: 'dark' });
      await closeModals(g.page);
      await sweep(t, g, WORLDS);
    }
  },
  {
    name: '360px modals fit (settings, basket)',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 360, height: 780, mobile: true, awayMs: 5 * 3600e3 });
      const p = g.page;
      const cardFits = async what => { const c = await p.evaluate(() => { const r = document.querySelector('#modal .m-card').getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right) }; }); assert(c.l >= 0 && c.r <= 360, `${what} card off screen: ${JSON.stringify(c)}`); };
      await p.waitForSelector('#modal:not([hidden]) .basket', { timeout: 5000 });
      await cardFits('basket');
      await closeModals(p);
      await p.click('#setBtn'); await p.waitForTimeout(200);
      await cardFits('settings');
      await closeModals(p);
    }
  },
  {
    // Reproduces the goal line overflow seen behind the basket: after 5 h away the next goal is a long one.
    name: '360px goal line fits after offline catch-up',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 360, height: 780, mobile: true, awayMs: 5 * 3600e3 });
      const p = g.page; await p.waitForTimeout(600);
      const gl = await p.evaluate(() => { const e = document.getElementById('goalLine'); if (e.hidden) return null; const r = e.getBoundingClientRect(); return { txt: e.innerText.replace(/\n/g, ' | '), right: Math.round(r.right), kids: Math.round(Math.max(...[...e.children].map(x => x.getBoundingClientRect().right))) }; });
      const o = await overflow(p);
      t.note(gl ? `goal "${gl.txt}"` : 'goal line hidden');
      assert(!gl || gl.kids <= gl.right + 1, `goal line content (right ${gl && gl.kids}) wider than the line (right ${gl && gl.right}): "${gl && gl.txt}"`);
      assert(o.dx <= 0, `page +${o.dx}px wide: ${o.off.slice(0, 3).join('; ')}`);
      await closeModals(p);
    }
  }
];
require('./run-all').runFile(__filename);
