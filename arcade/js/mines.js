/* Minesweeper: safe first click, flags, chording, long-press flagging on touch. */
(() => {
  const LEVELS = {
    easy: { name: 'Легко', w: 9, h: 9, m: 10 },
    medium: { name: 'Середньо', w: 12, h: 12, m: 24 },
    hard: { name: 'Складно', w: 16, h: 16, m: 42 }
  };
  const NUM_COLORS = ['', '#27e8ff', '#4dffa6', '#ff2fb9', '#b18cff', '#ffc93c', '#ff8a3d', '#ffffff', '#ff4d6d'];
  const MINE_SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" fill="#ff4d6d"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3" stroke="#ff4d6d" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="10" r="1.6" fill="#fff"/></svg>';
  const FLAG_SVG = '<svg viewBox="0 0 24 24"><path d="M6 21V4" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M6 4h12l-3 4 3 4H6Z" fill="#ff2fb9"/></svg>';

  Arcade.register({
    id: 'mines',
    title: 'Сапер',
    hue: '#ff4d6d',
    desc: 'Відкрийте всі безпечні клітинки. Цифри показують, скільки мін поруч.',
    art: `<svg viewBox="0 0 48 48"><rect x="3" y="3" width="42" height="42" rx="6" fill="#1a1238" stroke="#ff4d6d" stroke-width="2.5"/><circle cx="24" cy="24" r="8" fill="#ff4d6d"/><path d="M24 10v6M24 32v6M10 24h6M32 24h6M14 14l4 4M30 30l4 4M14 34l4-4M30 18l4-4" stroke="#ff4d6d" stroke-width="2.5" stroke-linecap="round"/><circle cx="21" cy="21" r="2" fill="#fff"/></svg>`,
    rules: `<p>Під деякими клітинками сховані міни. Відкрийте всі інші клітинки.</p>
      <ul><li>Цифра показує, скільки мін у 8 сусідніх клітинках.</li>
      <li>Перший хід завжди безпечний.</li>
      <li><b>Прапорець</b>: утримуйте клітинку, увімкніть режим прапорців кнопкою або клацніть правою кнопкою миші.</li>
      <li>Торкніться відкритої цифри, коли навколо стоїть стільки ж прапорців, щоб відкрити решту сусідів.</li></ul>`,
    bestLabel: store => { const b = store.get('mines:best', {}); const k = ['hard', 'medium', 'easy'].find(x => b[x]); return k ? `Рекорд · ${LEVELS[k].name} ${Arcade.fmt(b[k])}` : ''; },

    mount(root, ctx) {
      const { h, store, fmt, modal, toolBtn } = ctx;
      const BEST = ctx.ns('best');
      let L, grid, state, flagMode = false;
      // grid: {mine, n, open, flag}

      const diffSel = h('select', { class: 'g-select', id: 'ms-diff', 'aria-label': 'Складність' },
        ...Object.entries(LEVELS).map(([k, v]) => h('option', { value: k }, `${v.name} · ${v.w}×${v.h}`)));
      diffSel.value = store.get(ctx.ns('diff'), 'easy');
      const minesEl = h('b'), timerEl = h('b', null, '00:00');
      root.append(h('div', { class: 'g-bar' }, diffSel, h('span', null, 'Міни ', minesEl), h('span', null, 'Час ', timerEl)));
      const board = h('div', { class: 'ms-board' });
      const frame = h('div', { class: 'frame' }, h('div', { class: 'inner' }, board));
      root.append(frame);
      const flagBtn = toolBtn('flag', 'Прапорці', () => { flagMode = !flagMode; flagBtn.classList.toggle('on', flagMode); });
      root.append(h('div', { class: 'tools', style: { gridTemplateColumns: '1fr 1fr' } }, flagBtn, toolBtn('refresh', 'Нова гра', () => newGame())));
      root.append(h('div', { class: 'hint-line' }, 'Утримуйте клітинку, щоб поставити прапорець.'));

      const idx = (x, y) => y * L.w + x;
      const neigh = i => {
        const x = i % L.w, y = (i / L.w) | 0, out = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < L.w && ny < L.h) out.push(idx(nx, ny));
        }
        return out;
      };

      function newGame() {
        L = LEVELS[diffSel.value]; store.set(ctx.ns('diff'), diffSel.value);
        grid = Array.from({ length: L.w * L.h }, () => ({ mine: false, n: 0, open: false, flag: false }));
        state = { started: false, over: false, time: 0, opened: 0 };
        const cell = Math.floor(Math.min(window.innerWidth - 38, 640, window.innerHeight * 0.62) / L.w);
        board.style.gridTemplateColumns = `repeat(${L.w}, ${cell}px)`;
        board.style.gridAutoRows = `${cell}px`;
        board.style.fontSize = `${Math.round(cell * 0.55)}px`;
        board.innerHTML = '';
        grid.forEach((_, i) => board.append(h('div', { class: 'ms-cell', 'data-i': i })));
        render();
      }

      function plant(safe) {
        const banned = new Set([safe, ...neigh(safe)]);
        const pool = ctx.shuffle([...grid.keys()].filter(i => !banned.has(i)));
        pool.slice(0, L.m).forEach(i => { grid[i].mine = true; });
        grid.forEach((c, i) => { c.n = neigh(i).filter(j => grid[j].mine).length; });
        state.started = true;
      }

      function open(i) {
        const c = grid[i];
        if (state.over || c.open || c.flag) return;
        if (!state.started) plant(i);
        if (c.mine) { c.open = true; return lose(i); }
        const stack = [i];
        while (stack.length) {
          const k = stack.pop(), g = grid[k];
          if (g.open || g.flag) continue;
          g.open = true; state.opened++;
          if (g.n === 0) for (const j of neigh(k)) if (!grid[j].open) stack.push(j);
        }
        if (state.opened === L.w * L.h - L.m) win();
      }
      function chord(i) {
        const c = grid[i];
        if (!c.open || !c.n) return;
        const ns = neigh(i);
        if (ns.filter(j => grid[j].flag).length !== c.n) return;
        for (const j of ns) if (!grid[j].open && !grid[j].flag) { open(j); if (state.over) return; }
      }
      function toggleFlag(i) {
        const c = grid[i];
        if (state.over || c.open) return;
        c.flag = !c.flag;
        navigator.vibrate && navigator.vibrate(15);
      }
      function act(i, flag) {
        if (state.over) return;
        const c = grid[i];
        if (c.open) chord(i);
        else if (flag) toggleFlag(i);
        else open(i);
        render();
      }

      function lose(i) {
        state.over = true;
        grid.forEach(c => { if (c.mine && !c.flag) c.open = true; });
        render(i);
        board.closest('.frame').classList.add('shake');
        ctx.after(() => board.closest('.frame').classList.remove('shake'), 600);
        ctx.after(() => modal({ title: 'Бабах!', body: 'Ви натрапили на міну. Спробуйте ще раз.', actions: [{ label: 'Переглянути' }, { label: 'Нова гра', primary: true, onClick: newGame }] }), 700);
      }
      function win() {
        state.over = true;
        grid.forEach(c => { if (c.mine) c.flag = true; });
        const best = store.get(BEST, {}), k = diffSel.value, prev = best[k];
        let extra = '';
        if (!prev || state.time < prev) { best[k] = state.time; store.set(BEST, best); extra = '<br><b>Новий рекорд!</b>'; }
        else extra = `<br>Рекорд: ${fmt(prev)}`;
        ctx.after(() => modal({ title: 'Розміновано!', body: `${L.name}: <b>${fmt(state.time)}</b>.${extra}`, actions: [{ label: 'Нова гра', primary: true, onClick: newGame }] }), 400);
      }

      function render(boom = -1) {
        const kids = board.children;
        grid.forEach((c, i) => {
          const el = kids[i];
          let cls = 'ms-cell', html = '';
          if (c.open) {
            cls += ' open';
            if (c.mine) { cls += i === boom ? ' boom' : ' mine'; html = MINE_SVG; }
            else if (c.n) html = `<span style="color:${NUM_COLORS[c.n]}">${c.n}</span>`;
          } else if (c.flag) {
            html = FLAG_SVG;
            if (state.over && !c.mine) cls += ' wrong';
          }
          if (el.className !== cls) el.className = cls;
          if (el.innerHTML !== html) el.innerHTML = html;
        });
        minesEl.textContent = L.m - grid.filter(c => c.flag).length;
        timerEl.textContent = fmt(state.time);
      }

      // Pointer handling: tap = open (or flag in flag mode), long-press = flag, right-click = flag.
      let press = null;
      board.addEventListener('contextmenu', e => e.preventDefault());
      board.addEventListener('pointerdown', e => {
        const el = e.target.closest('.ms-cell'); if (!el) return;
        const i = +el.dataset.i;
        if (e.button === 2) { act(i, true); press = null; return; }
        if (e.button !== 0) return;
        press = { i, x: e.clientX, y: e.clientY, long: false };
        press.t = setTimeout(() => { if (press && press.i === i) { press.long = true; act(i, !grid[i].open); } }, 380);
      });
      const cancel = () => { if (press) clearTimeout(press.t); press = null; };
      board.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) cancel(); });
      board.addEventListener('pointerleave', cancel);
      board.addEventListener('pointerup', e => {
        if (!press) return;
        clearTimeout(press.t);
        if (!press.long) act(press.i, flagMode);
        press = null;
      });

      ctx.every(() => {
        if (state.started && !state.over && !document.hidden && !ctx.modalOpen()) { state.time++; timerEl.textContent = fmt(state.time); }
      }, 1000);
      diffSel.onchange = newGame;
      ctx.onKey(e => { if (e.key.toLowerCase() === 'f') flagBtn.click(); });
      newGame();
      return cancel;
    }
  });
})();
