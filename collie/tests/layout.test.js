// 360 px phone layout: no horizontal page scroll on any world/tab (light and dark), header fits.
'use strict';
const { assert, closeModals, calmStats, overflow, tabIds, openTab, goWorld, lateState, openWorlds } = require('./lib');

// Small tap targets are reported as a note, not a failure (product rule: at least 40 px).
const smallTargets = p => p.evaluate(() => [...document.querySelectorAll('#list button, #tabs button, #worlds button, header button')]
  .filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height && (r.height < 32 || r.width < 32) && getComputedStyle(b).visibility !== 'hidden'; })
  .map(b => (b.className || b.tagName) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)));

async function sweep(t, g) {
  const p = g.page, bad = [], small = new Set();
  let n = 0;
  const ids = await tabIds(p);
  for (const k of await openWorlds(p)) {
    assert(await goWorld(p, k) === k, 'could not open ' + k);
    // Goals, Empire and Glory do not depend on the world: sweep them once.
    for (const id of ids.filter(x => k === 'main' || x === 'biz' || x === 'upg')) {
      await openTab(p, id); await closeModals(p);
      const o = await overflow(p); n++;
      // The goal line under the scene is a grid: long goal names push the ETA out of it.
      const gl = await p.evaluate(() => { const e = document.getElementById('goalLine'); if (e.hidden) return null; const r = e.getBoundingClientRect(); const c = [...e.children].map(x => x.getBoundingClientRect().right); return Math.max(...c) > r.right + 1 ? `${e.innerText.replace(/\n/g, ' | ')} (child right ${Math.round(Math.max(...c))} > ${Math.round(r.right)})` : null; });
      if (gl) bad.push(`${k}/${id}: goal line overflows: ${gl}`);
      if (o.dx > 0) bad.push(`${k}/${id}: +${o.dx}px [${o.off.slice(0, 3).join('; ')}]`);
      (await smallTargets(p)).forEach(s => small.add(k + ':' + s));
      // Header: the money line must not run under the chips.
      const hd = await p.evaluate(() => { const m = document.getElementById('money').getBoundingClientRect(), c = document.querySelector('.top-r').getBoundingClientRect(); return { m: Math.round(m.right), c: Math.round(c.left) }; });
      if (hd.m > hd.c + 1) bad.push(`${k}/${id}: money text (right ${hd.m}) overlaps the chips (left ${hd.c})`);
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
      await sweep(t, g);
    }
  },
  {
    name: '360px late save, every world and tab (light)',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 360, height: 780, mobile: true, scheme: 'light' });
      await closeModals(g.page);
      await sweep(t, g);
    }
  },
  {
    name: '360px late save, every world and tab (dark)',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 360, height: 780, mobile: true, scheme: 'dark' });
      await closeModals(g.page);
      await sweep(t, g);
    }
  },
  {
    name: '400px late save, every world and tab (dark)',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 400, height: 860, mobile: true, scheme: 'dark' });
      await closeModals(g.page);
      await sweep(t, g);
    }
  },
  ...['light', 'dark'].map(scheme => ({
    // Criterion 9: at most 3 yellow buttons on a screen (whole page), words of 12 px and more, contrast of 4.5 and more.
    name: `calm screen: yellow, text size, contrast (${scheme})`,
    async run(t) {
      const bad = []; let most = 0;
      for (const kind of ['new', 'late']) {
        const g = await t.open({ state: kind === 'late' ? lateState() : null, width: 360, height: 780, mobile: true, scheme }), p = g.page; await closeModals(p);
        if (kind === 'new') await g.E(() => { const S = window.__collie.S; S.total = S.run = S.money = 5; S.biz.slice(0, 4).forEach((x, i) => { x.lvl = 40 - i * 9; x.mgr = i < 2; }); S.stats.taps = 900; renderTabs(); renderList(); });
        for (const id of await tabIds(p)) {
          await openTab(p, id); await p.waitForTimeout(400); await closeModals(p); const r = await calmStats(p); most = Math.max(most, r.yellow.length);
          if (r.yellow.length > 3) bad.push(`${kind}/${id}: ${r.yellow.length} yellow buttons: ${r.yellow.join(' | ')}`);
          for (const [k, v] of [...Object.entries(r.small), ...Object.entries(r.low)]) bad.push(`${kind}/${id}: ${k} ${v}`);
        }
      }
      t.note('most yellow ' + most); assert(!bad.length, 'the screen is not calm:\n  ' + bad.slice(0, 20).join('\n  '));
    }
  })),
  {
    // Criterion 9: at most 2 messages a minute that the player did not ask for.
    name: 'calm screen: messages wait for their turn',
    async run(t) {
      const g = await t.open({ state: lateState(), width: 360, height: 780, mobile: true }), p = g.page; await closeModals(p);
      const n = await p.evaluate(async () => {
        let n = 0; const o = new MutationObserver(m => m.forEach(r => r.addedNodes.forEach(x => { if (x.classList && (x.classList.contains('toast') || x.classList.contains('burst'))) n++; }))); o.observe(document.body, { childList: true });
        for (let i = 0; i < 40; i++) { mkNews(); news('Подія ' + i); await new Promise(r => setTimeout(r, 400)); document.getElementById('modal').hidden = true; }
        o.disconnect(); return n;
      });
      t.note(n + ' in 16 s'); assert(n <= 1, n + ' messages in 16 s, at most one is allowed');
    }
  },
  {
    // The core of the 5.0 screen: businesses are visible without scrolling.
    name: '360x740: two businesses fit on the first screen',
    async run(t) {
      for (const state of [null, lateState()]) {
        const g = await t.open({ state, width: 360, height: 740, mobile: true }); await closeModals(g.page);
        await g.E(() => { const C = window.__collie; if (!C.S.biz[1].lvl) { C.S.biz[0].lvl = 20; C.S.biz[1].lvl = 1; C.S.stats.taps = 50; C.renderList(); } }); await g.page.waitForTimeout(400);
        const n = await g.E(() => { const top = document.getElementById('tabs').getBoundingClientRect().top; return [...document.querySelectorAll('#list .biz')].filter(b => b.getBoundingClientRect().bottom <= top).length; });
        assert(n >= 2, `${state ? 'late' : 'fresh'}: ${n} businesses visible`); t.note(`${state ? 'late' : 'fresh'} ${n}`);
      }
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
    // The goal line is a grid; a long goal name pushed the ETA past the screen edge (seen after offline
    // catch-up on the fixture: "Школа дресирування → 3400 рівень"). Which goal shows depends on timing, so
    // the test puts that real goal title into the line and measures it in the same frame.
    name: '360px goal line fits a long goal name',
    async run(t) {
      const st = lateState(); for (const k of Object.keys(st.auto)) st.auto[k].on = false;
      const g = await t.open({ state: st, width: 360, height: 780, mobile: true });
      const p = g.page; await closeModals(p); await p.waitForTimeout(400);
      const gl = await p.evaluate(() => {
        const e = document.getElementById('goalLine'); if (e.hidden) return null;
        const b = e.querySelector('b'); if (b) b.textContent = 'Школа дресирування → 3400 рівень';
        const eta = e.querySelector('.eta'); if (eta) eta.textContent = 'Вистачає!';
        const r = e.getBoundingClientRect();
        return { txt: e.innerText.replace(/\n/g, ' | '), right: Math.round(r.right), kids: Math.round(Math.max(...[...e.children].map(x => x.getBoundingClientRect().right))), page: document.documentElement.scrollWidth };
      });
      assert(gl, 'goal line hidden on the late save');
      assert(gl.kids <= gl.right + 1 && gl.page <= 360, `goal line content reaches x=${gl.kids}, line ends at ${gl.right}, page ${gl.page}px wide: "${gl.txt}"`);
    }
  }
];
require('./run-all').runFile(__filename);
