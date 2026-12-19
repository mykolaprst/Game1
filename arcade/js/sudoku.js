/* Sudoku: unique-solution generator, notes, hints, undo, autosave. */
(() => {
  const ROW = i => (i / 9) | 0, COL = i => i % 9, BOX = i => ((ROW(i) / 3) | 0) * 3 + ((COL(i) / 3) | 0);
  const PEERS = Array.from({ length: 81 }, (_, i) => {
    const s = [];
    for (let j = 0; j < 81; j++) if (j !== i && (ROW(j) === ROW(i) || COL(j) === COL(i) || BOX(j) === BOX(i))) s.push(j);
    return s;
  });
  const { shuffle } = Arcade;

  function countSolutions(grid, limit = 2) {
    const g = grid.slice();
    const rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0);
    for (let i = 0; i < 81; i++) if (g[i]) {
      const b = 1 << g[i];
      if ((rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]) & b) return 0;
      rows[ROW(i)] |= b; cols[COL(i)] |= b; boxes[BOX(i)] |= b;
    }
    let count = 0;
    const solve = () => {
      let best = -1, bestMask = 0, bestCount = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        const mask = ~(rows[ROW(i)] | cols[COL(i)] | boxes[BOX(i)]) & 0x3fe;
        let c = 0; for (let m = mask; m; m &= m - 1) c++;
        if (c < bestCount) { best = i; bestMask = mask; bestCount = c; if (c <= 1) break; }
      }
      if (best === -1) return ++count >= limit;
      if (!bestCount) return false;
      const r = ROW(best), c = COL(best), bx = BOX(best);
      for (let d = 1; d <= 9; d++) {
        const b = 1 << d;
        if (!(bestMask & b)) continue;
        g[best] = d; rows[r] |= b; cols[c] |= b; boxes[bx] |= b;
        if (solve()) return true;
        g[best] = 0; rows[r] &= ~b; cols[c] &= ~b; boxes[bx] &= ~b;
      }
      return false;
    };
    solve();
    return count;
  }

  function fullGrid() {
    const g = Array(81).fill(0);
    const fill = i => {
      if (i === 81) return true;
      for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
        if (PEERS[i].every(p => g[p] !== d)) { g[i] = d; if (fill(i + 1)) return true; }
      }
      g[i] = 0; return false;
    };
    fill(0);
    return g;
  }

  const TARGET = { easy: 40, medium: 32, hard: 27, expert: 23 };
  const DIFF_NAMES = { easy: 'Легко', medium: 'Середньо', hard: 'Складно', expert: 'Експерт' };
  function generate(diff) {
    const solution = fullGrid();
    const puzzle = solution.slice();
    let clues = 81;
    for (const i of shuffle([...Array(41).keys()])) {
      if (clues <= TARGET[diff]) break;
      const j = 80 - i, a = puzzle[i], b = puzzle[j];
      puzzle[i] = 0; puzzle[j] = 0;
      if (countSolutions(puzzle, 2) !== 1) { puzzle[i] = a; puzzle[j] = b; }
      else clues -= (i === j ? 1 : 2);
    }
    return { puzzle, solution };
  }

  Arcade.register({
    id: 'sudoku',
    title: 'Судоку',
    hue: '#ff2fb9',
    desc: 'Цифри 1–9 у кожному рядку, стовпці та блоці. Чотири рівні складності.',
    art: `<svg viewBox="0 0 48 48"><rect x="3" y="3" width="42" height="42" rx="6" fill="none" stroke="#ff2fb9" stroke-width="2.5"/><path d="M17 3v42M31 3v42M3 17h42M3 31h42" stroke="#ff2fb9" stroke-opacity=".5" stroke-width="1.5"/><text x="10" y="14.5" font-size="10" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">5</text><text x="24" y="28.5" font-size="10" font-weight="800" fill="#27e8ff" text-anchor="middle" font-family="sans-serif">3</text><text x="38" y="42.5" font-size="10" font-weight="800" fill="#ffc93c" text-anchor="middle" font-family="sans-serif">9</text></svg>`,
    rules: `<p>Заповніть сітку так, щоб у кожному <b>рядку</b>, <b>стовпці</b> та <b>блоці 3×3</b> були всі цифри від 1 до 9 без повторів.</p>
      <ul><li>Торкніться клітинки, потім цифри внизу.</li>
      <li><b>Нотатки</b> вмикають режим маленьких цифр-кандидатів.</li>
      <li><b>Підказка</b> ставить одну правильну цифру (3 на гру).</li>
      <li>Після 3 помилок гра закінчується.</li></ul>
      <p class="desk-only">Клавіатура: стрілки, 1–9, N нотатки, H підказка, Backspace стерти, Ctrl+Z скасувати.</p>`,
    bestLabel: store => { const b = store.get('sudoku:best', {}); const k = ['expert', 'hard', 'medium', 'easy'].find(x => b[x]); return k ? `Рекорд · ${DIFF_NAMES[k]} ${Arcade.fmt(b[k])}` : ''; },

    mount(root, ctx) {
      const { h, store, fmt, modal, toolBtn } = ctx;
      const SAVE = ctx.ns('save'), BEST = ctx.ns('best');
      const MAX_MISTAKES = 3, MAX_HINTS = 3;
      let S = null, sel = -1, notesMode = false;
      const cells = [], padBtns = [];

      const diffSel = h('select', { class: 'g-select', id: 'sd-diff', 'aria-label': 'Складність' },
        ...Object.entries(DIFF_NAMES).map(([k, v]) => h('option', { value: k }, v)));
      const mistakesEl = h('b', null, '0/3'), timerEl = h('b', null, '00:00');
      root.append(h('div', { class: 'g-bar' }, diffSel, h('span', null, 'Помилки ', mistakesEl), h('span', null, 'Час ', timerEl)));

      const board = h('div', { class: 'sd-board' });
      for (let i = 0; i < 81; i++) {
        const el = h('div', { class: `sd-cell r${ROW(i)} c${COL(i)}`, onpointerdown: () => { sel = i; render(); } });
        board.append(el); cells.push(el);
      }
      root.append(h('div', { class: 'frame' }, h('div', { class: 'inner' }, board)));

      const notesBtn = toolBtn('pencil', 'Нотатки', () => { notesMode = !notesMode; render(); });
      const hintBtn = toolBtn('bulb', 'Підказка', () => hint());
      const hintBadge = h('span', { class: 'badge' }, '3');
      hintBtn.querySelector('span').append(' ', hintBadge);
      root.append(h('div', { class: 'tools' },
        toolBtn('undo', 'Назад', () => undo()),
        toolBtn('erase', 'Стерти', () => erase()),
        notesBtn, hintBtn,
        toolBtn('refresh', 'Нова', () => askNew())));

      const pad = h('div', { class: 'numpad' });
      for (let d = 1; d <= 9; d++) {
        const b = h('button', { onclick: () => input(d) }, String(d), h('small'));
        pad.append(b); padBtns.push(b);
      }
      root.append(pad);

      function newGame(diff = diffSel.value) {
        const { puzzle, solution } = generate(diff);
        S = { diff, puzzle, solution, values: puzzle.slice(), notes: Array.from({ length: 81 }, () => []), hinted: [], mistakes: 0, hintsLeft: MAX_HINTS, time: 0, over: false, history: [] };
        sel = puzzle.findIndex(v => !v); diffSel.value = diff;
        render(); save();
      }
      const save = () => store.set(SAVE, S);
      const locked = i => S.puzzle[i] || S.hinted.includes(i);
      const snapshot = i => { S.history.push({ i, v: S.values[i], n: S.notes[i].slice() }); if (S.history.length > 200) S.history.shift(); };
      const clearPeerNotes = (i, d) => { for (const p of PEERS[i]) { const k = S.notes[p].indexOf(d); if (k >= 0) S.notes[p].splice(k, 1); } };

      function input(d) {
        if (S.over || sel < 0 || locked(sel)) return;
        const i = sel;
        if (notesMode) {
          if (S.values[i]) return;
          snapshot(i);
          const n = S.notes[i], k = n.indexOf(d);
          k >= 0 ? n.splice(k, 1) : n.push(d);
        } else {
          if (S.values[i] === d) return;
          snapshot(i);
          S.values[i] = d; S.notes[i] = [];
          if (d !== S.solution[i]) {
            S.mistakes++;
            if (S.mistakes >= MAX_MISTAKES) return finish(false);
          } else { clearPeerNotes(i, d); flash(i); }
        }
        render(); save(); checkWin();
      }
      function erase() {
        if (S.over || sel < 0 || locked(sel) || (!S.values[sel] && !S.notes[sel].length)) return;
        snapshot(sel); S.values[sel] = 0; S.notes[sel] = []; render(); save();
      }
      function undo() {
        if (S.over) return;
        const u = S.history.pop(); if (!u) return;
        S.values[u.i] = u.v; S.notes[u.i] = u.n; sel = u.i; render(); save();
      }
      function hint() {
        if (S.over || S.hintsLeft <= 0) return;
        let i = sel;
        if (i < 0 || S.values[i] === S.solution[i]) {
          const open = [...Array(81).keys()].filter(k => S.values[k] !== S.solution[k]);
          if (!open.length) return;
          i = open[ctx.rand(open.length)];
        }
        S.values[i] = S.solution[i]; S.notes[i] = []; S.hinted.push(i); S.hintsLeft--;
        clearPeerNotes(i, S.values[i]);
        S.history = S.history.filter(u => u.i !== i);
        sel = i; flash(i); render(); save(); checkWin();
      }
      function flash(i) {
        const groups = [
          [...Array(9).keys()].map(k => ROW(i) * 9 + k),
          [...Array(9).keys()].map(k => k * 9 + COL(i)),
          [...Array(81).keys()].filter(k => BOX(k) === BOX(i))
        ];
        for (const g of groups) if (g.every(k => S.values[k] === S.solution[k]))
          g.forEach((k, n) => ctx.after(() => { cells[k].classList.remove('flash'); void cells[k].offsetWidth; cells[k].classList.add('flash'); }, n * 30));
      }
      const checkWin = () => { if (S.values.every((v, i) => v === S.solution[i])) finish(true); };
      function finish(won) {
        S.over = true; render(); save();
        let extra = '';
        if (won) {
          const best = store.get(BEST, {}), prev = best[S.diff];
          if (!prev || S.time < prev) { best[S.diff] = S.time; store.set(BEST, best); extra = '<br><b>Новий рекорд!</b>'; }
          else extra = `<br>Рекорд: ${fmt(prev)}`;
        }
        ctx.after(() => modal({
          title: won ? 'Розв’язано!' : 'Гру закінчено',
          body: won ? `${DIFF_NAMES[S.diff]}: <b>${fmt(S.time)}</b>, помилок: ${S.mistakes}.${extra}` : 'Три помилки. Спробуйте нову сітку.',
          actions: [{ label: 'Нова гра', primary: true, onClick: () => newGame() }]
        }), won ? 700 : 250);
      }
      function askNew() {
        if (S.over || !S.values.some((v, i) => v && !S.puzzle[i])) return newGame();
        modal({ title: 'Нова гра?', body: 'Прогрес поточної сітки буде втрачено.', actions: [{ label: 'Продовжити' }, { label: 'Нова гра', primary: true, onClick: () => newGame() }] });
      }

      function render() {
        const selVal = sel >= 0 ? S.values[sel] : 0;
        for (let i = 0; i < 81; i++) {
          const el = cells[i], v = S.values[i], given = !!S.puzzle[i];
          el.classList.toggle('given', given);
          el.classList.toggle('hinted', S.hinted.includes(i));
          el.classList.toggle('err', !!v && !given && v !== S.solution[i]);
          el.classList.toggle('sel', i === sel);
          el.classList.toggle('peer', sel >= 0 && i !== sel && PEERS[sel].includes(i));
          el.classList.toggle('same', !!selVal && i !== sel && v === selVal);
          if (v) el.textContent = v;
          else if (S.notes[i].length) el.innerHTML = '<div class="sd-notes">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<span class="${d === selVal ? 'hl' : ''}">${S.notes[i].includes(d) ? d : ''}</span>`).join('') + '</div>';
          else el.textContent = '';
        }
        for (let d = 1; d <= 9; d++) {
          const placed = S.values.filter((v, i) => v === d && v === S.solution[i]).length;
          padBtns[d - 1].classList.toggle('done', placed >= 9);
          padBtns[d - 1].querySelector('small').textContent = 9 - placed;
        }
        mistakesEl.textContent = `${S.mistakes}/${MAX_MISTAKES}`;
        timerEl.textContent = fmt(S.time);
        hintBadge.textContent = S.hintsLeft;
        notesBtn.classList.toggle('on', notesMode);
      }

      diffSel.onchange = () => newGame();
      ctx.every(() => {
        if (S && !S.over && !document.hidden && !ctx.modalOpen()) { S.time++; timerEl.textContent = fmt(S.time); if (S.time % 5 === 0) save(); }
      }, 1000);
      ctx.onKey(e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
        if (/^[1-9]$/.test(e.key)) return input(+e.key);
        const r = ROW(Math.max(sel, 0)), c = COL(Math.max(sel, 0));
        const moves = { ArrowUp: ((r + 8) % 9) * 9 + c, ArrowDown: ((r + 1) % 9) * 9 + c, ArrowLeft: r * 9 + (c + 8) % 9, ArrowRight: r * 9 + (c + 1) % 9 };
        if (e.key in moves) { e.preventDefault(); sel = moves[e.key]; return render(); }
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') return erase();
        if (e.key.toLowerCase() === 'n') { notesMode = !notesMode; return render(); }
        if (e.key.toLowerCase() === 'h') return hint();
      });

      const saved = store.get(SAVE, null);
      if (saved && saved.puzzle && !saved.over) {
        S = saved; S.history = S.history || [];
        sel = S.puzzle.findIndex((v, i) => !v && !S.values[i]);
        diffSel.value = S.diff; render();
      } else newGame('medium');
      return () => S && save();
    }
  });
})();
