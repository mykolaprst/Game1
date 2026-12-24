#!/usr/bin/env node
// Runs every tests/*.test.js and prints a pass/fail table.
//   node collie/tests/run-all.js                 all tests
//   node collie/tests/run-all.js empire offline  only tests whose file or name contains one of the words
//   COLLIE_DIR=/path/to/worktree/collie node collie/tests/run-all.js
//   COLLIE_SAVE=/path/to/save.json node collie/tests/run-all.js
'use strict';
const fs = require('fs');
const path = require('path');
const lib = require('./lib');

const TIMEOUT = +(process.env.TEST_TIMEOUT || 120000);

async function runTests(tests, filters = []) {
  const browser = await lib.launch();
  fs.mkdirSync(lib.OUT, { recursive: true });
  const rows = [];
  // Tests run JOBS at a time, each in its own browser context.
  const queue = tests.slice(), JOBS = +(process.env.JOBS || 3);
  const worker = async () => { for (let T; (T = queue.shift());) {
    if (filters.length && !filters.some(f => (T.file + ' ' + T.name).toLowerCase().includes(f.toLowerCase()))) continue;
    const games = [], notes = [];
    const t = {
      browser, lib,
      open: async opts => { const g = await lib.open(browser, opts); games.push(g); return g; },
      note: s => notes.push(String(s))
    };
    const t0 = Date.now();
    let result = 'PASS', err = '';
    try {
      await Promise.race([T.run(t), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout after ' + TIMEOUT / 1000 + 's')), TIMEOUT))]);
    } catch (e) {
      result = 'FAIL'; err = e instanceof Error ? (e.constructor.name === 'AssertError' ? e.message : e.message.split('\n').slice(0, 8).join(' ').replace(/\u001b\[[0-9;]*m/g, '').replace(/\s+/g, ' ')) : String(e);
    }
    // Any page error or console error anywhere in the test fails it.
    const errs = [...new Set(games.flatMap(g => g.errors))];
    if (errs.length) { result = 'FAIL'; err = (err ? err + ' || ' : '') + errs.length + ' page/console error(s): ' + errs.slice(0, 4).join(' ; '); }
    if (result === 'FAIL' && games.length) {
      const g = games[games.length - 1], shot = path.join(lib.OUT, (T.file + '-' + T.name).replace(/[^\w.-]+/g, '_') + '.png');
      try { await g.page.screenshot({ path: shot }); notes.push('screenshot ' + shot); } catch (e) {}
    }
    for (const g of games) await g.close();
    const row = { file: T.file, name: T.name, result, sec: ((Date.now() - t0) / 1000).toFixed(1), notes: [err, ...notes].filter(Boolean).join(' · ') };
    rows.push(row);
    console.log(`${result === 'PASS' ? 'ok  ' : 'FAIL'} ${T.file} › ${T.name} (${row.sec}s)${result === 'FAIL' ? '\n      ' + err : ''}`);
  } };
  await Promise.all(Array.from({ length: JOBS }, worker));
  await browser.close();
  printTable(rows);
  return rows;
}

function printTable(rows) {
  const w = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n); };
  const nw = Math.min(46, Math.max(4, ...rows.map(r => (r.file + ' › ' + r.name).length)));
  console.log('\n' + w('Test', nw) + ' | ' + w('Result', 6) + ' | ' + w('Time', 6) + ' | Notes');
  console.log('-'.repeat(nw) + '-+-' + '-'.repeat(6) + '-+-' + '-'.repeat(6) + '-+-' + '-'.repeat(40));
  for (const r of rows) console.log(w(r.file + ' › ' + r.name, nw) + ' | ' + w(r.result, 6) + ' | ' + w(r.sec + 's', 6) + ' | ' + r.notes.replace(/\s+/g, ' ').slice(0, 400));
  const f = rows.filter(r => r.result !== 'PASS').length;
  console.log(`\n${rows.length - f}/${rows.length} passed · checkout ${lib.DIR} · late save: ${lib.lateSource()}`);
}

function load(files) {
  const tests = [];
  for (const f of files) {
    const mod = require(path.resolve(f));
    for (const T of mod) tests.push(Object.assign({ file: path.basename(f, '.test.js') }, T));
  }
  return tests;
}

// Lets each test file run on its own: `node collie/tests/empire.test.js`.
function runFile(file) {
  if (require.main && require.main.filename === file) {
    runTests(load([file]), process.argv.slice(2)).then(r => process.exit(r.some(x => x.result !== 'PASS') ? 1 : 0), e => { console.error(e); process.exit(2); });
  }
}

module.exports = { runTests, runFile };

if (require.main === module) {
  const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort().map(f => path.join(__dirname, f));
  runTests(load(files), process.argv.slice(2)).then(r => process.exit(r.some(x => x.result !== 'PASS') ? 1 : 0), e => { console.error(e); process.exit(2); });
}
