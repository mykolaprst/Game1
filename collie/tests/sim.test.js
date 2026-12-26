// The simulator is the base of every balance decision, so it must keep running after refactors.
'use strict';
const { assert } = require('./lib');
const { runMany } = require('./sim');
module.exports = [{
  name: 'a simulated player gets through the first hour',
  async run(t) {
    const [r] = await runMany([{ h: 1 }], 1);
    assert(r.first.retire > 0 && r.first.town > 0 && isFinite(r.S1.total), 'no retire or town in an hour: ' + JSON.stringify(r.first));
    t.note(`log₴ ${r.S1.total.toFixed(0)}, town ${r.first.town.toFixed(1)} min`);
  }
}];
require('./run-all').runFile(__filename);
