/* 24: combine four numbers with + − × ÷ to make exactly 24. Exact fractions throughout. */
(() => {
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const R = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
  const OPS = {
    '+': (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d),
    '−': (a, b) => R(a.n * b.d - b.n * a.d, a.d * b.d),
    '×': (a, b) => R(a.n * b.n, a.d * b.d),
    '÷': (a, b) => b.n === 0 ? null : R(a.n * b.d, a.d * b.n)
  };
  const is24 = x => x.n === 24 && x.d === 1;
  const show = x => x.d === 1 ? String(x.n) : `${x.n}/${x.d}`;

  // Returns {count, sample, needsFraction} over all evaluation orders.
  function solve(nums) {
    let count = 0, sample = null, intOnly = 0;
    const rec = (items, frac) => {
      if (items.length === 1) {
        if (is24(items[0].v)) { count++; if (!frac) intOnly++; if (!sample || (!frac && sample.frac)) sample = { expr: items[0].e, frac }; }
        return;
      }
      for (let i = 0; i < items.length; i++) for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        const rest = items.filter((_, k) => k !== i && k !== j);
        for (const [op, f] of Object.entries(OPS)) {
          if ((op === '+' || op === '×') && i > j) continue; // commutative: skip mirror
          const v = f(items[i].v, items[j].v);
          if (!v) continue;
          rec([...rest, { v, e: `(${items[i].e} ${op} ${items[j].e})` }], frac || v.d !== 1);
        }
      }
    };
    rec(nums.map(n => ({ v: R(n), e: String(n) })), false);
    const expr = sample ? sample.expr.replace(/^\((.*)\)$/, '$1') : null;
    return { count, expr, needsFraction: count > 0 && intOnly === 0 };
  }

  const LEVELS = {
    easy: { name: 'Легко', max: 9, ok: s => s.count >= 24 },
    medium: { name: 'Середньо', max: 9, ok: s => s.count >= 6 && s.count < 24 },
    hard: { name: 'Складно', max: 13, ok: s => s.count > 0 && (s.count <= 5 || s.needsFraction) }
  };
  function puzzle(diff) {
    const L = LEVELS[diff];
    for (let i = 0; i < 5000; i++) {
      const nums = [0, 0, 0, 0].map(() => 1 + Arcade.rand(L.max));
      const s = solve(nums);
      if (L.ok(s)) return { nums, solution: s.expr };
    }
    return { nums: [1, 2, 3, 4], solution: '1 × 2 × 3 × 4' };
  }

  Arcade.register({
    id: 'game24',
    title: '24',
    hue: '#ffc93c',
    desc: 'Чотири числа, чотири дії. Отримайте рівно 24, використавши кожне число один раз.',
    art: `<svg viewBox="0 0 48 48"><rect x="4" y="8" width="18" height="24" rx="3" fill="#140c2b" stroke="#ffc93c" stroke-width="2" transform="rotate(-8 13 20)"/><rect x="26" y="8" width="18" height="24" rx="3" fill="#140c2b" stroke="#27e8ff" stroke-width="2" transform="rotate(8 35 20)"/><text x="24" y="44" font-size="16" font-weight="900" fill="#ffc93c" text-anchor="middle" font-family="sans-serif">24</text><text x="12" y="25" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">8</text><text x="36" y="25" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">3</text></svg>`,
    rules: `<p>Використайте <b>усі чотири числа</b> рівно по одному разу та дії + − × ÷, щоб отримати <b>24</b>.</p>
      <ul><li>Торкніться числа, потім дії, потім другого числа. Два числа замінить результат.</li>
      <li>Дроби дозволені: 8 ÷ 3 дає 8/3.</li>
      <li>Коли лишиться одне число 24, раунд виграно.</li>
      <li>Кожна задача має розв’язок. «Пропустити» покаже його й обнулить серію.</li></ul>
      <p class="desk-only">Клавіатура: 1–4 обирають картку, + - * / дію, Backspace скасовує хід.</p>`,
    bestLabel: store => { const b = store.get('game24:bestStreak', 0); return b ? `Найкраща серія · ${b}` : ''; },

    mount(root, ctx) {
      const { h, store, modal, toolBtn, fmt } = ctx;
      let diff = store.get(ctx.ns('diff'), 'easy');
      let P, slots, sel = -1, op = null, history, streak = store.get(ctx.ns('streak'), 0), solved = store.get(ctx.ns('solved'), 0), time = 0, done = false;

      const seg = h('div', { class: 'seg' });
      const diffBtns = Object.entries(LEVELS).map(([k, v]) => { const b = h('button', { onclick: () => { diff = k; store.set(ctx.ns('diff'), k); next(); } }, v.name); b.dataset.k = k; seg.append(b); return b; });
      const streakEl = h('b'), timerEl = h('b', null, '00:00');
      root.append(h('div', { class: 'g-bar' }, seg, h('span', null, 'Серія ', streakEl), h('span', null, timerEl)));
      const numsEl = h('div', { class: 't24-nums' });
      const cards = [0, 1, 2, 3].map(i => { const b = h('button', { class: 't24-num', onclick: () => tapNum(i) }); numsEl.append(b); return b; });
      root.append(numsEl);
      const opsEl = h('div', { class: 't24-ops' });
      const opBtns = Object.keys(OPS).map(o => { const b = h('button', { onclick: () => tapOp(o), 'aria-label': o }, o); opsEl.append(b); return b; });
      root.append(opsEl);
      const logEl = h('div', { class: 't24-log' });
      root.append(logEl);
      root.append(h('div', { class: 'tools' },
        toolBtn('undo', 'Назад', () => undo()),
        toolBtn('reset', 'Скинути', () => reset()),
        toolBtn('skip', 'Пропустити', () => skip())));

      function next() {
        P = puzzle(diff); done = false; time = 0;
        diffBtns.forEach(b => b.classList.toggle('on', b.dataset.k === diff));
        reset();
      }
      function reset() {
        if (done) return;
        slots = P.nums.map(n => ({ v: R(n), gone: false }));
        sel = -1; op = null; history = []; logEl.textContent = 'Оберіть число';
        render();
      }
      function tapNum(i) {
        if (done || slots[i].gone) return;
        if (sel === -1 || sel === i) { sel = sel === i ? -1 : i; op = null; return render(); }
        if (!op) { sel = i; return render(); }
        const a = slots[sel].v, b = slots[i].v, v = OPS[op](a, b);
        if (!v) { flashBad('На нуль ділити не можна'); return; }
        history.push({ slots: slots.map(s => ({ ...s })), log: logEl.textContent });
        logEl.textContent = `${show(a)} ${op} ${show(b)} = ${show(v)}`;
        slots[sel].gone = true; slots[i].v = v;
        const left = slots.filter(s => !s.gone);
        sel = left.length === 1 ? -1 : i; op = null;
        render();
        if (left.length === 1) {
          if (is24(left[0].v)) win();
          else flashBad(`Вийшло ${show(left[0].v)}, а треба 24`);
        }
      }
      function tapOp(o) { if (done || sel === -1) return; op = op === o ? null : o; render(); }
      function undo() {
        if (done || !history.length) return;
        const u = history.pop(); slots = u.slots; logEl.textContent = u.log; sel = -1; op = null; render();
      }
      function flashBad(msg) {
        logEl.textContent = msg;
        numsEl.classList.add('shake'); ctx.after(() => numsEl.classList.remove('shake'), 550);
      }
      function win() {
        done = true; streak++; solved++;
        store.set(ctx.ns('streak'), streak); store.set(ctx.ns('solved'), solved);
        if (streak > store.get(ctx.ns('bestStreak'), 0)) store.set(ctx.ns('bestStreak'), streak);
        render();
        ctx.after(() => modal({ title: '24!', body: `Розв’язано за <b>${fmt(time)}</b>. Серія: <b>${streak}</b>. Усього розв’язано: ${solved}.`, actions: [{ label: 'Далі', primary: true, onClick: next }] }), 450);
      }
      function skip() {
        if (done) return next();
        streak = 0; store.set(ctx.ns('streak'), 0);
        modal({ title: 'Розв’язок', body: `<p style="font-size:20px;color:var(--text);text-align:center;font-weight:800">${P.solution} = 24</p><p>Серію обнулено.</p>`, actions: [{ label: 'Наступна', primary: true, onClick: next }], onClose: next });
        render();
      }
      function render() {
        slots.forEach((s, i) => {
          const c = cards[i];
          c.className = 't24-num' + (s.gone ? ' gone' : '') + (i === sel ? ' sel' : '') + (done && !s.gone ? ' win' : '');
          c.innerHTML = s.v.d === 1 ? String(s.v.n) : `${s.v.n}<small>/${s.v.d}</small>`;
        });
        opBtns.forEach(b => b.classList.toggle('on', b.textContent === op));
        streakEl.textContent = streak;
      }

      ctx.every(() => { if (!done && !document.hidden && !ctx.modalOpen()) { time++; timerEl.textContent = fmt(time); } }, 1000);
      ctx.onKey(e => {
        if (/^[1-4]$/.test(e.key)) { const live = slots.map((s, i) => s.gone ? -1 : i).filter(i => i >= 0); const i = live[+e.key - 1]; if (i != null) tapNum(i); }
        const map = { '+': '+', '-': '−', '*': '×', 'x': '×', '/': '÷' };
        if (map[e.key]) tapOp(map[e.key]);
        if (e.key === 'Backspace') undo();
        if (e.key === 'Enter' && done) { ctx.closeModal(); }
      });
      next();
    }
  });
})();
