// Static checks of the code plus the first thing a new player must be able to do.
'use strict';
const fs = require('fs'), path = require('path');
const { assert, closeModals, clickTab, DIR } = require('./lib');

module.exports = [
  {
    name: 'no name is declared twice across js files',
    async run() {
      const seen = {};
      for (const f of fs.readdirSync(path.join(DIR, 'js'))) {
        for (const m of fs.readFileSync(path.join(DIR, 'js', f), 'utf8').matchAll(/^(?:async )?(?:function|const|let) (\w+)/gm)) {
          assert(!seen[m[1]], `${m[1]} is declared in ${seen[m[1]]} and ${f}`); seen[m[1]] = f;
        }
      }
    }
  },
  {
    name: 'a new player can hire the first manager',
    async run(t) {
      const g = await t.open({}); await closeModals(g.page);
      await g.E(() => { window.__collie.S.money = 4; });
      await clickTab(g.page, 1);
      await g.E(() => document.querySelector('#list .item .act').click());
      assert(await g.E(() => window.__collie.S.biz[0].mgr), 'the hire button did not hire the manager');
    }
  }
];
