#!/usr/bin/env node
// Scorecard of game design for QUALITY.md: simulated players instead of opinions. About a minute.
//   node collie/tests/audit.js
'use strict';
const { runMany } = require('./sim');
const SEEDS = [1, 2, 3], H = 2.5;
// Everyone restarts when the game advises it, except the timing group at the end.
const V = { base: {}, max: { max: 1 }, dumb: { dumb: 1 }, rnd: { rnd: 1 }, drive: { style: 'drive' }, trade: { style: 'trade' }, calm: { taps: 0 }, calmdrive: { taps: 0, style: 'drive' }, starRnd: { starRnd: 1 }, nogold: { nogold: 1 }, noherd: { noherd: 1 }, noord: { noord: 1 }, nodaily: { nodaily: 1 }, noimp: { noimp: 1 }, notreat: { notreat: 1 },
  asap: { advice: 0 }, run10: { advice: 0, minrun: 600 }, run20: { advice: 0, minrun: 1200 }, run30: { advice: 0, minrun: 1800 }, ret1e3: { advice: 0, ret: 1e3 } };
(async () => {
  const jobs = []; for (const k in V) for (const seed of SEEDS) jobs.push({ h: H, seed, k, advice: 1, ...V[k] });
  jobs.push({ h: 0.5, k: 'msg', log: 1, taps: 1.5, nostar: 1, notreat: 1, noperk: 1, advice: 1 }, { h: 168, k: 'casual', advice: 1, ses: 300, gap: 14400, taps: 1.5 }, { h: 336, k: 'rare', advice: 1, ses: 600, gap: 86400, taps: 0 });
  const R = await runMany(jobs, 4), of = k => R.filter((_, i) => jobs[i].k === k);
  const T = {}; for (const k in V) T[k] = of(k).reduce((a, r) => a + r.S1.total, 0) / SEEDS.length;
  const pc = (a, b) => ((a / b - 1) * 100).toFixed(0) + '%', med = f => { const a = of('base').map(r => r.first[f]).sort((x, y) => x - y)[1]; return a == null ? '—' : a.toFixed(1) + ' min'; };
  const best = Math.max(...['base', 'asap', 'run10', 'run20', 'run30', 'ret1e3'].map(k => T[k])), L = of('msg')[0].LOG, last = r => r.first.lab == null ? '—' : (r.first.lab / 1440).toFixed(1) + ' days';
  console.log('Progress = log10 of lifetime ₴ after ' + H + ' h of active play, mean of ' + SEEDS.length + ' seeds: ' + T.base.toFixed(0));
  console.table({
    '1 first affordable row vs thinking': pc(T.dumb, T.max), '1 random purchases vs thinking': pc(T.rnd, T.base), '1 character Драйв / Торгівля vs Отара': pc(T.drive, T.base) + ' / ' + pc(T.trade, T.base), '1 no taps: Драйв vs Отара': pc(T.calmdrive, T.calm), '1 no taps vs active': pc(T.calm, T.base), '1 «Макс» vs buying by steps': pc(T.max, T.base), '1 ⭐ random vs cheapest': pc(T.starRnd, T.base),
    '2 without gold sheep': pc(T.nogold, T.base), '2 without runaways': pc(T.noherd, T.base), '2 without orders': pc(T.noord, T.base), '2 without the daily chest': pc(T.nodaily, T.base), '2 without the Impulse': pc(T.noimp, T.base), '2 without treats': pc(T.notreat, T.base),
    '3 business 5 / 10': med('biz5') + ' / ' + med('biz10'), '3 first retire / town': med('retire') + ' / ' + med('town'),
    '4 last world, 6×5 min a day': last(of('casual')[0]), '4 last world, 1×10 min a day': last(of('rare')[0]),
    '5 retires per hour': (of('base')[0].S1.res / H).toFixed(0), '5 following the advice vs best timing': pc(T.base, best),
    '6 messages per minute': (L.filter(x => x[1] !== 'modal').length / 30).toFixed(1), '6 windows per 10 minutes': (L.filter(x => x[1] === 'modal').length / 3).toFixed(1)
  });
  console.log('timing: ' + ['base', 'asap', 'run10', 'run20', 'run30', 'ret1e3'].map(k => k + ' ' + T[k].toFixed(0)).join(', '));
})();
