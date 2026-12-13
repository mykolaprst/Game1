// Shared helpers for the Колі Тайкун regression suite.
// Node + Playwright (already installed globally), no npm install needed.
//
// Env:
//   COLLIE_DIR   checkout to test (folder with index.html). Default: the folder above tests/.
//   COLLIE_SAVE  path to a real save to use as the "late game" save instead of the fixture.
//                Accepts the cloud doc shape ({ json: "<state>" , ... }) or a raw state object.
//   HEADED=1     show the browser.
'use strict';
const path = require('path');
const fs = require('fs');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const DIR = path.resolve(process.env.COLLIE_DIR || path.join(__dirname, '..'));
const INDEX = path.join(DIR, 'index.html');
const URL = 'file://' + INDEX;
const SAVE_KEY = 'collie-tycoon-v2';
const OUT = path.join(__dirname, 'out');
const FIXTURE = path.join(__dirname, 'fixtures', 'late-game.json');

if (!fs.existsSync(INDEX)) throw new Error('index.html not found in COLLIE_DIR=' + DIR);

function launch() { return chromium.launch({ headless: !process.env.HEADED }); }

// Same day number the game uses (local midnight); Node and Chromium share the machine's timezone.
function dayNum(t = Date.now()) { const d = new Date(t); return Math.floor((t - d.getTimezoneOffset() * 60000) / 864e5); }

// Read a save file. Returns the state object (parsed).
function readSave(p) {
  const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
  return typeof raw.json === 'string' ? JSON.parse(raw.json) : raw;
}
// The late-game state: COLLIE_SAVE if given, else the synthetic fixture. A fresh copy each call.
function lateState() { return readSave(process.env.COLLIE_SAVE || FIXTURE); }
const lateSource = () => process.env.COLLIE_SAVE ? 'COLLIE_SAVE' : 'fixture';

// Deterministic Math.random (mulberry32), installed before the game script runs.
const SEED_SCRIPT = seed => `(() => { let a = ${seed >>> 0}; Math.random = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();`;

/**
 * Open the game in a new browser context.
 * opts:
 *   state      state object to put in localStorage (null = fresh player)
 *   raw        { key: string } raw localStorage entries to seed instead of / besides state
 *   awayMs     how long ago the save was made (default 0: no offline catch-up)
 *   keepSeason keep wi.season as is (default false: set to today so no season-end modal pops up)
 *   width, height, scheme ('light'|'dark'), mobile (bool), hash (default '#debug'), seed (default 1, null = real random)
 */
async function open(browser, opts = {}) {
  const width = opts.width || 400, height = opts.height || 860;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: opts.scheme || 'light', isMobile: !!opts.mobile, hasTouch: !!opts.mobile, deviceScaleFactor: 1 });
  const seeds = {};
  if (opts.state) {
    const s = JSON.parse(JSON.stringify(opts.state));
    s.saved = Date.now() - (opts.awayMs || 0);
    if (!opts.keepSeason && s.wi && typeof s.wi === 'object') s.wi.season = dayNum();
    seeds[SAVE_KEY] = JSON.stringify(s);
  }
  Object.assign(seeds, opts.raw || {});
  // Seed once per tab: later reloads keep whatever the game saved. The flag lives in window.name, not in
  // sessionStorage: a storage write made just before page.reload() is sometimes lost in Chromium (the old
  // renderer's write never reaches the new document), and a lost flag would silently re-seed the old save.
  await ctx.addInitScript(seedsIn => {
    window.__seedLog = (window.__seedLog || '') + `[${location.protocol} name=${window.name} len=${(() => { try { return localStorage.length; } catch (e) { return 'x'; } })()}]`;
    if (location.protocol !== 'file:' || window.name === '__collie_seeded') return; // init scripts also run on about:blank
    window.name = '__collie_seeded';
    localStorage.clear();
    for (const k of Object.keys(seedsIn)) localStorage.setItem(k, seedsIn[k]);
  }, seeds);
  if (opts.seed !== null) await ctx.addInitScript(SEED_SCRIPT(opts.seed || 1));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text() + (m.location() && m.location().url ? ' @' + path.basename(m.location().url) + ':' + m.location().lineNumber : '')); });
  page.on('requestfailed', r => { if (!/^data:/.test(r.url())) errors.push('requestfailed: ' + r.url().replace('file://' + DIR + '/', '') + ' ' + (r.failure() || {}).errorText); });
  await page.goto(URL + (opts.hash === undefined ? '#debug' : opts.hash));
  if ((opts.hash === undefined ? '#debug' : opts.hash) === '#debug') await page.waitForFunction(() => !!window.__collie, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  const G = {
    page, ctx, errors, width,
    E: (fn, arg) => page.evaluate(fn, arg),
    close: () => ctx.close().catch(() => {})
  };
  return G;
}

// Dismiss whatever modal is open: tap the offline basket 5 times, or press the last action button.
async function closeModals(page, max = 8) {
  for (let i = 0; i < max; i++) {
    if (!(await page.locator('#modal:not([hidden])').count())) return i;
    if (await page.locator('#modal .basket').count()) {
      for (let k = 0; k < 5 && await page.locator('#modal .basket').count(); k++) { await page.locator('#modal .basket').dispatchEvent('pointerdown'); await page.waitForTimeout(60); }
      await page.waitForTimeout(200); continue;
    }
    const acts = page.locator('#modal .m-actions button');
    if (await acts.count()) await acts.last().click();
    else await page.evaluate(() => { document.getElementById('modal').hidden = true; });
    await page.waitForTimeout(250);
  }
  return max;
}
// Modals that pop up a bit later (season end, league) need a short wait first.
async function settle(page, ms = 1800) { await page.waitForTimeout(ms); await closeModals(page); }

// Horizontal overflow of the page; lists the widest offenders.
async function overflow(page) {
  return page.evaluate(() => {
    // In mobile emulation a too-wide page grows the layout viewport (innerWidth > clientWidth) instead of scrolling.
    const W = document.documentElement.clientWidth, dx = Math.max(document.documentElement.scrollWidth, innerWidth) - W;
    const off = [];
    if (dx > 0) for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect(); if (!r.width || r.right <= W + 1) continue;
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { const pr = p.getBoundingClientRect(); if (pr.right <= W + 1) { clipped = true; break; } } p = p.parentElement; }
      if (clipped) continue;
      off.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''} right=${Math.round(r.right)} "${(el.textContent || '').trim().slice(0, 30)}"`);
      if (off.length > 6) break;
    }
    return { dx, off };
  });
}

// Visible text that shows a broken number.
async function badText(page) {
  return page.evaluate(() => {
    const t = document.getElementById('app').innerText + '\n' + document.querySelector('nav.tabs').innerText + '\n' + (document.getElementById('modal').hidden ? '' : document.getElementById('modal').innerText);
    const m = t.match(/.{0,25}(NaN|undefined|Infinity|\[object Object\]|-1e\+?300).{0,25}/);
    return m ? m[0].replace(/\n/g, ' ') : '';
  });
}

// State sanity: no NaN/null in numbers the save carries.
async function badState(page) {
  return page.evaluate(() => {
    const out = []; const seen = new Set();
    (function walk(o, p) {
      if (out.length > 5 || o === null || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
      for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'number' && !isFinite(v)) out.push(p + k + '=' + v); else if (v && typeof v === 'object') walk(v, p + k + '.'); }
    })(window.__collie.S, '');
    const j = JSON.stringify(window.__collie.S); if (/NaN/.test(j)) out.push('NaN in JSON');
    return out;
  });
}

// Worlds the loaded save can open, in nav order: main, town, fab, port, lab, ev, emp.
const openWorlds = page => page.evaluate(() => [...document.querySelectorAll('#worlds button')].filter(b => !b.classList.contains('locked'))
  .map(b => b.dataset.k || (b.classList.contains('wd-ev') ? 'ev' : b.classList.contains('wd-map') ? 'emp' : '?')));
const tabNames = page => page.evaluate(() => [...document.querySelectorAll('#tabs button')].map(b => b.textContent.trim()));
// Clicks through the DOM: when a page overflows at 360 px the bottom bar can sit outside the visual viewport,
// and a pointer click would hang; overflow itself is checked by layout.test.js.
async function clickTab(page, i) { await page.evaluate(i => document.querySelectorAll('#tabs button')[i].click(), i); await page.waitForTimeout(250); }
async function goWorld(page, k) {
  if (k === 'emp') await page.locator('#worlds .wd-map').click();
  else if (k === 'ev') await page.locator('#worlds .wd-ev').click();
  else await page.locator(`#worlds button[data-k="${k}"]`).click();
  await page.waitForTimeout(300);
  return page.evaluate(() => window.__collie.world);
}

class AssertError extends Error {}
function assert(cond, msg) { if (!cond) throw new AssertError(msg); }

module.exports = { openWorlds, DIR, URL, INDEX, OUT, FIXTURE, SAVE_KEY, launch, open, closeModals, settle, overflow, badText, badState, tabNames, clickTab, goWorld, assert, readSave, lateState, lateSource, dayNum };
