/* Zebra (Einstein) puzzle: random street, clues added until the solution is unique, then pruned. */
(() => {
  const CATS = [
    { id: 'nat', name: 'Країна', vals: [
      { who: 'українець', gen: 'українця', label: 'Україна', emoji: 'UA' },
      { who: 'поляк', gen: 'поляка', label: 'Польща', emoji: 'PL' },
      { who: 'японець', gen: 'японця', label: 'Японія', emoji: 'JP' },
      { who: 'бразилець', gen: 'бразильця', label: 'Бразилія', emoji: 'BR' },
      { who: 'канадець', gen: 'канадця', label: 'Канада', emoji: 'CA' }] },
    { id: 'pet', name: 'Тварина', vals: [
      { who: 'власник кота', gen: 'власника кота', label: 'Кіт', emoji: '🐱' },
      { who: 'власник собаки', gen: 'власника собаки', label: 'Собака', emoji: '🐶' },
      { who: 'власник папуги', gen: 'власника папуги', label: 'Папуга', emoji: '🦜' },
      { who: 'власник рибок', gen: 'власника рибок', label: 'Рибки', emoji: '🐟' },
      { who: 'власник черепахи', gen: 'власника черепахи', label: 'Черепаха', emoji: '🐢' }] },
    { id: 'drink', name: 'Напій', vals: [
      { who: 'любитель кави', gen: 'любителя кави', label: 'Кава', emoji: '☕' },
      { who: 'любитель чаю', gen: 'любителя чаю', label: 'Чай', emoji: '🍵' },
      { who: 'любитель соку', gen: 'любителя соку', label: 'Сік', emoji: '🧃' },
      { who: 'любитель молока', gen: 'любителя молока', label: 'Молоко', emoji: '🥛' },
      { who: 'любитель какао', gen: 'любителя какао', label: 'Какао', emoji: '🍫' }] },
    { id: 'hobby', name: 'Хобі', vals: [
      { who: 'шахіст', gen: 'шахіста', label: 'Шахи', emoji: '♟️' },
      { who: 'художник', gen: 'художника', label: 'Малювання', emoji: '🎨' },
      { who: 'гітарист', gen: 'гітариста', label: 'Гітара', emoji: '🎸' },
      { who: 'бігун', gen: 'бігуна', label: 'Біг', emoji: '🏃' },
      { who: 'фотограф', gen: 'фотографа', label: 'Фото', emoji: '📷' }] },
    { id: 'color', name: 'Колір будинку', color: true, vals: [
      { who: 'мешканець червоного будинку', gen: 'мешканця червоного будинку', loc: 'у червоному будинку', house: 'Червоний будинок', label: 'Червоний', dot: '#ff4d6d' },
      { who: 'мешканець зеленого будинку', gen: 'мешканця зеленого будинку', loc: 'у зеленому будинку', house: 'Зелений будинок', label: 'Зелений', dot: '#4dffa6' },
      { who: 'мешканець синього будинку', gen: 'мешканця синього будинку', loc: 'у синьому будинку', house: 'Синій будинок', label: 'Синій', dot: '#3d7bff' },
      { who: 'мешканець жовтого будинку', gen: 'мешканця жовтого будинку', loc: 'у жовтому будинку', house: 'Жовтий будинок', label: 'Жовтий', dot: '#ffc93c' },
      { who: 'мешканець білого будинку', gen: 'мешканця білого будинку', loc: 'у білому будинку', house: 'Білий будинок', label: 'Білий', dot: '#ffffff' }] }
  ];
  const ORD_LOC = ['першому', 'другому', 'третьому', 'четвертому', 'п’ятому'];
  const ORD_NOM = ['перший', 'другий', 'третій', 'четвертий', 'п’ятий'];
  const LEVELS = { easy: { name: 'Легко · 3 будинки', n: 3, k: 3 }, medium: { name: 'Середньо · 4 будинки', n: 4, k: 4 }, hard: { name: 'Складно · 5 будинків', n: 5, k: 4 } };
  const { rand, shuffle } = Arcade;
  const cap = s => s[0].toUpperCase() + s.slice(1);

  function perms(n) {
    const out = [], a = [...Array(n).keys()];
    const rec = k => { if (k === n) return out.push(a.slice()); for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; rec(k + 1); [a[k], a[i]] = [a[i], a[k]]; } };
    rec(0); return out;
  }

  // A clue: {t, a:[cat,val], b:[cat,val], h}. pos[cat][val] = house index.
  function holds(c, pos) {
    const pa = pos[c.a[0]][c.a[1]];
    switch (c.t) {
      case 'at': return pa === c.h;
      case 'notAt': return pa !== c.h;
      case 'same': return pa === pos[c.b[0]][c.b[1]];
      case 'notSame': return pa !== pos[c.b[0]][c.b[1]];
      case 'leftOf': return pa + 1 === pos[c.b[0]][c.b[1]];
      case 'before': return pa < pos[c.b[0]][c.b[1]];
      case 'next': return Math.abs(pa - pos[c.b[0]][c.b[1]]) === 1;
    }
  }
  const cats = c => c.b ? [c.a[0], c.b[0]] : [c.a[0]];

  function countSolutions(clues, n, k, P, limit = 2) {
    // Pre-filter permutations per category using single-category clues.
    const lists = [];
    for (let c = 0; c < k; c++) {
      const single = clues.filter(cl => !cl.b && cl.a[0] === c);
      lists.push(P.filter(p => { const pos = []; pos[c] = p; return single.every(cl => holds(cl, pos)); }));
    }
    const byLevel = Array.from({ length: k }, () => []);
    for (const cl of clues) if (cl.b) byLevel[Math.max(...cats(cl))].push(cl);
    let count = 0;
    const pos = [];
    const rec = lvl => {
      if (lvl === k) return ++count >= limit;
      for (const p of lists[lvl]) {
        pos[lvl] = p;
        if (byLevel[lvl].every(cl => holds(cl, pos)) && rec(lvl + 1)) return true;
      }
      return false;
    };
    rec(0);
    return count;
  }

  function randomClue(sol, n, k, diff) {
    const c1 = rand(k), v1 = rand(n), h1 = sol[c1][v1];
    let c2 = rand(k - 1); if (c2 >= c1) c2++;
    const r = Math.random();
    const direct = diff === 'easy' ? 0.55 : diff === 'medium' ? 0.35 : 0.2;
    if (r < direct * 0.4) return { t: 'at', a: [c1, v1], h: h1 };
    if (r < direct) { const v2 = sol[c2].indexOf(h1); return { t: 'same', a: [c1, v1], b: [c2, v2] }; }
    const kinds = ['next', 'leftOf', 'before', 'notSame', 'notAt'];
    const t = kinds[rand(kinds.length)];
    if (t === 'notAt') { let hh = rand(n - 1); if (hh >= h1) hh++; return { t, a: [c1, v1], h: hh }; }
    if (t === 'notSame') { let v2 = rand(n); while (sol[c2][v2] === h1) v2 = rand(n); return { t, a: [c1, v1], b: [c2, v2] }; }
    // Relational clues: pick a partner house that makes the relation true.
    const options = [];
    for (let v2 = 0; v2 < n; v2++) {
      const h2 = sol[c2][v2];
      if (t === 'next' && Math.abs(h1 - h2) === 1) options.push(v2);
      if (t === 'leftOf' && h1 + 1 === h2) options.push(v2);
      if (t === 'before' && h1 < h2 && h2 - h1 > 1) options.push(v2);
    }
    if (!options.length) return null;
    return { t, a: [c1, v1], b: [c2, options[rand(options.length)]] };
  }

  function generate(diff) {
    const { n, k } = LEVELS[diff];
    // Colour is always in play for 4+ houses: it gives the street its look.
    const pool = shuffle([0, 1, 2, 3]);
    const catIdx = (k >= 4 ? [4, ...pool.slice(0, k - 1)] : pool.slice(0, k)).sort((a, b) => a - b);
    const cats = catIdx.map(ci => ({ ...CATS[ci], vals: shuffle(CATS[ci].vals.slice()).slice(0, n) }));
    const P = perms(n);
    const sol = cats.map(() => P[rand(P.length)]); // sol[c][v] = house
    const clues = [];
    const sig = c => JSON.stringify(c);
    let guard = 0;
    while (countSolutions(clues, n, k, P) !== 1 && guard++ < 400) {
      const c = randomClue(sol, n, k, diff);
      if (c && !clues.some(x => sig(x) === sig(c))) clues.push(c);
    }
    // Remove clues that are not needed.
    for (const c of shuffle(clues.slice())) {
      const i = clues.indexOf(c);
      clues.splice(i, 1);
      if (countSolutions(clues, n, k, P) !== 1) clues.splice(i, 0, c);
    }
    return { n, k, cats, sol, clues: shuffle(clues).map(c => phrase(c, cats, n)) };
  }

  function phrase(c, cats, n) {
    const A = cats[c.a[0]], a = A.vals[c.a[1]];
    const B = c.b ? cats[c.b[0]] : null, b = B ? B.vals[c.b[1]] : null;
    const houseOrd = h => (n % 2 === 1 && h === (n - 1) / 2 && n > 3 ? 'середньому' : ORD_LOC[h]);
    switch (c.t) {
      case 'at': return A.color ? `${a.house} — ${ORD_NOM[c.h]} зліва.` : `${cap(a.who)} живе в ${houseOrd(c.h)} будинку.`;
      case 'notAt': return A.color ? `${a.house} — не ${ORD_NOM[c.h]} зліва.` : `${cap(a.who)} не живе в ${ORD_LOC[c.h]} будинку.`;
      case 'same':
        if (B.color) return `${cap(a.who)} живе ${b.loc}.`;
        if (A.color) return `${cap(b.who)} живе ${a.loc}.`;
        return `${cap(a.who)} — це ${b.who}.`;
      case 'notSame':
        if (B.color) return `${cap(a.who)} живе не ${b.loc}.`;
        if (A.color) return `${cap(b.who)} живе не ${a.loc}.`;
        return `${cap(a.who)} — це не ${b.who}.`;
      case 'leftOf': return `${cap(a.who)} живе одразу ліворуч від ${b.gen}.`;
      case 'before': return `${cap(a.who)} живе десь лівіше, ніж ${b.who}.`;
      case 'next': return `${cap(a.who)} і ${b.who} — сусіди.`;
    }
  }

  Arcade.register({
    id: 'zebra',
    title: 'Зебра',
    hue: '#4dffa6',
    desc: 'Задача Ейнштейна: за підказками визначте, хто де живе і що любить.',
    art: `<svg viewBox="0 0 48 48"><path d="M4 22 12 14l8 8v18H4Z" fill="#ff4d6d" fill-opacity=".25" stroke="#ff4d6d" stroke-width="2"/><path d="M16 22l8-8 8 8v18H16Z" fill="#4dffa6" fill-opacity=".25" stroke="#4dffa6" stroke-width="2"/><path d="M28 22l8-8 8 8v18H28Z" fill="#3d7bff" fill-opacity=".25" stroke="#3d7bff" stroke-width="2"/><text x="24" y="35" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">?</text></svg>`,
    rules: `<p>На вулиці стоять будинки, пронумеровані зліва направо. У кожному живе одна людина. У кожної своя країна, тварина, напій, хобі, а будинок має свій колір.</p>
      <ul><li>Жодне значення не повторюється в різних будинках.</li>
      <li>Торкніться клітинки таблиці, щоб обрати значення.</li>
      <li>Торкніться підказки, щоб закреслити її як використану.</li>
      <li>«Сусіди» означає, що будинки стоять поруч. «Ліворуч» — ближче до першого будинку.</li></ul>
      <p>Розв’язок завжди єдиний, і до нього можна дійти логікою без вгадування.</p>`,
    bestLabel: store => { const n = store.get('zebra:solved', 0); return n ? `Розв’язано: ${n}` : ''; },

    mount(root, ctx) {
      const { h, store, modal, toolBtn, fmt } = ctx;
      const SAVE = ctx.ns('save');
      let Z = null; // {diff, n, k, cats, sol, clues, grid[c][house] = val|-1, used:[], won, time, hints}

      const diffSel = h('select', { class: 'g-select', id: 'zb-diff', 'aria-label': 'Складність' },
        ...Object.entries(LEVELS).map(([k, v]) => h('option', { value: k }, v.name)));
      const timerEl = h('b', null, '00:00');
      const bar = h('div', { class: 'g-bar', style: { width: 'min(100%, 640px)' } }, diffSel, h('span', null, 'Час ', timerEl));
      const wrap = h('div', { class: 'zb-wrap' });
      const table = h('table', { class: 'zb-table' });
      const clueList = h('ol', { class: 'zb-clues' });
      const tools = h('div', { class: 'tools', style: { width: '100%' } },
        toolBtn('erase', 'Очистити', () => { if (Z.won) return; Z.grid = Z.grid.map((r, c) => r.map((v, hh) => (Z.fixed[c][hh] ? v : -1))); render(); save(); }),
        toolBtn('bulb', 'Підказка', () => hint()),
        toolBtn('refresh', 'Нова', () => newGame()));
      wrap.append(table, tools, h('div', { class: 'hint-line', style: { maxWidth: 'none' } }, 'Підказки — торкніться, щоб закреслити'), clueList);
      root.append(bar, wrap);

      const save = () => store.set(SAVE, Z);
      function newGame() {
        const g = generate(diffSel.value);
        Z = { diff: diffSel.value, ...g, grid: g.cats.map(() => Array(g.n).fill(-1)), fixed: g.cats.map(() => Array(g.n).fill(false)), used: [], won: false, time: 0 };
        render(); save();
      }

      function valueView(cat, v) {
        const val = cat.vals[v];
        const icon = cat.color ? h('span', { class: 'zb-dot', style: { background: val.dot } }) : h('span', { class: 'zb-emoji', style: cat.id === 'nat' ? { fontSize: '13px', fontWeight: '800', color: 'var(--gold)' } : null }, val.emoji);
        return [icon, h('span', null, val.label)];
      }

      function pick(c, house) {
        if (Z.won || Z.fixed[c][house]) return;
        const cat = Z.cats[c];
        const picker = h('div', { class: 'zb-picker' });
        const m = modal({ title: `${cat.name} · будинок ${house + 1}`, body: picker, actions: [{ label: 'Очистити', onClick: () => set(c, house, -1) }, { label: 'Скасувати' }] });
        cat.vals.forEach((_, v) => {
          const takenAt = Z.grid[c].indexOf(v);
          picker.append(h('button', {
            class: (takenAt >= 0 && takenAt !== house ? 'taken' : '') + (takenAt === house ? ' cur' : ''),
            onclick: () => { m.close(); set(c, house, v); }
          }, ...valueView(cat, v), takenAt >= 0 && takenAt !== house ? h('small', { style: { color: 'var(--dim)', fontSize: '10px' } }, `зараз у №${takenAt + 1}`) : null));
        });
      }
      function set(c, house, v) {
        if (v >= 0) { const prev = Z.grid[c].indexOf(v); if (prev >= 0 && !Z.fixed[c][prev]) Z.grid[c][prev] = -1; else if (prev >= 0) return; }
        Z.grid[c][house] = v;
        render(); save(); check();
      }
      function hint() {
        if (Z.won) return;
        const wrong = [], empty = [];
        Z.grid.forEach((row, c) => row.forEach((v, hh) => { const want = Z.sol[c].indexOf(hh); if (v === -1) empty.push([c, hh]); else if (v !== want) wrong.push([c, hh]); }));
        const [c, hh] = (wrong.length ? wrong : empty)[ctx.rand((wrong.length ? wrong : empty).length)] || [];
        if (c == null) return;
        const want = Z.sol[c].indexOf(hh);
        const prev = Z.grid[c].indexOf(want); if (prev >= 0) Z.grid[c][prev] = -1;
        Z.grid[c][hh] = want; Z.fixed[c][hh] = true;
        render(); save(); check();
      }
      function check() {
        const full = Z.grid.every(r => r.every(v => v >= 0));
        if (!full) return;
        const ok = Z.grid.every((r, c) => r.every((v, hh) => Z.sol[c][v] === hh));
        if (!ok) { modal({ title: 'Є помилки', body: 'Таблиця заповнена, але щось не збігається з підказками. Перевірте ще раз.' }); return; }
        Z.won = true; render(); save();
        store.set(ctx.ns('solved'), store.get(ctx.ns('solved'), 0) + 1);
        ctx.after(() => modal({ title: 'Розгадано!', body: `Усі ${Z.n} будинки на своїх місцях. Час: <b>${fmt(Z.time)}</b>.`, actions: [{ label: 'Нова задача', primary: true, onClick: newGame }] }), 300);
      }

      function render() {
        table.innerHTML = '';
        const head = h('tr', null, h('th', { class: 'cat' }, '№'), ...[...Array(Z.n).keys()].map(i => h('th', null, `${i + 1}`)));
        table.append(h('thead', null, head));
        const body = h('tbody');
        Z.cats.forEach((cat, c) => {
          const tr = h('tr', null, h('th', { class: 'cat' }, cat.name));
          for (let hh = 0; hh < Z.n; hh++) {
            const v = Z.grid[c][hh];
            const dup = v >= 0 && Z.grid[c].indexOf(v) !== hh;
            const btn = h('button', { class: (v >= 0 ? 'set' : '') + (Z.fixed[c][hh] ? ' fixed' : '') + (dup ? ' bad' : ''), onclick: () => pick(c, hh), 'aria-label': `${cat.name}, будинок ${hh + 1}` },
              ...(v >= 0 ? valueView(cat, v) : [h('span', { style: { color: 'var(--dim)', fontSize: '18px' } }, '+')]));
            tr.append(h('td', null, btn));
          }
          body.append(tr);
        });
        table.append(body);
        clueList.innerHTML = '';
        Z.clues.forEach((t, i) => clueList.append(h('li', { class: Z.used.includes(i) ? 'used' : '', onclick: () => { const k = Z.used.indexOf(i); k >= 0 ? Z.used.splice(k, 1) : Z.used.push(i); render(); save(); } }, t)));
        timerEl.textContent = fmt(Z.time);
      }

      diffSel.onchange = newGame;
      ctx.every(() => { if (Z && !Z.won && !document.hidden && !ctx.modalOpen()) { Z.time++; timerEl.textContent = fmt(Z.time); if (Z.time % 10 === 0) save(); } }, 1000);
      const saved = store.get(SAVE, null);
      if (saved && saved.cats && !saved.won) { Z = saved; diffSel.value = Z.diff; render(); }
      else { diffSel.value = 'easy'; newGame(); }
      return () => Z && save();
    }
  });
})();
