/* Hex: connect your two sides of a rhombus board. Bot plays by shortest-path (resistance) evaluation. */
(() => {
  const SIZES = { 7: '7×7', 9: '9×9', 11: '11×11' };
  const COLORS = ['#ff2fb9', '#27e8ff'];
  const NAMES = ['Рожеві', 'Блакитні'];

  Arcade.register({
    id: 'hex',
    title: 'Хекс',
    hue: '#27e8ff',
    desc: 'Стратегія на шестикутниках: з’єднайте свої береги раніше за суперника. Нічиїх не буває.',
    art: `<svg viewBox="0 0 48 48"><g stroke="#ffffff33" stroke-width="1.2"><path d="M12 8l6 3.5v7L12 22l-6-3.5v-7Z" fill="#ff2fb9"/><path d="M24 8l6 3.5v7L24 22l-6-3.5v-7Z" fill="#171034"/><path d="M36 8l6 3.5v7L36 22l-6-3.5v-7Z" fill="#27e8ff"/><path d="M18 18.5l6 3.5v7l-6 3.5-6-3.5v-7Z" fill="#ff2fb9"/><path d="M30 18.5l6 3.5v7l-6 3.5-6-3.5v-7Z" fill="#27e8ff"/><path d="M24 29l6 3.5v7L24 43l-6-3.5v-7Z" fill="#ff2fb9"/></g></svg>`,
    rules: `<p>Гравці по черзі ставлять фішки на порожні шестикутники.</p>
      <ul><li><b style="color:#ff2fb9">Рожеві</b> з’єднують верхній і нижній край.</li>
      <li><b style="color:#27e8ff">Блакитні</b> з’єднують лівий і правий край.</li>
      <li>Перемагає той, хто першим побудує неперервний ланцюжок між своїми краями.</li>
      <li>Нічиї не буває: хтось обов’язково з’єднає свої краї.</li></ul>
      <p>Можна грати проти комп’ютера або вдвох на одному екрані.</p>`,
    bestLabel: store => { const s = store.get('hex:score', { w: 0, l: 0 }); return s.w || s.l ? `Проти бота ${s.w}:${s.l}` : ''; },

    mount(root, ctx) {
      const { h, store, modal, toolBtn } = ctx;
      const NS = 'http://www.w3.org/2000/svg';
      let N = store.get(ctx.ns('size'), 9), mode = store.get(ctx.ns('mode'), 'bot');
      let board, turn, over, last, history, humanSide = 0, starter = 0;

      const sizeSel = h('select', { class: 'g-select', id: 'hx-size', 'aria-label': 'Розмір поля' }, ...Object.entries(SIZES).map(([k, v]) => h('option', { value: k }, v)));
      sizeSel.value = String(N);
      const seg = h('div', { class: 'seg' });
      const modeBtns = { bot: h('button', { onclick: () => setMode('bot') }, 'Проти бота'), duo: h('button', { onclick: () => setMode('duo') }, 'Удвох') };
      seg.append(modeBtns.bot, modeBtns.duo);
      const turnEl = h('span', { class: 'hx-turn' });
      root.append(h('div', { class: 'g-bar' }, sizeSel, seg));
      root.append(h('div', { class: 'g-bar', style: { justifyContent: 'center' } }, turnEl));
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'hx-svg');
      root.append(svg);
      root.append(h('div', { class: 'tools', style: { gridTemplateColumns: '1fr 1fr' } },
        toolBtn('undo', 'Назад', () => undo()),
        toolBtn('refresh', 'Нова гра', () => newGame())));

      const idx = (r, c) => r * N + c;
      const neigh = i => {
        const r = (i / N) | 0, c = i % N, out = [];
        for (const [dr, dc] of [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, -1]]) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nc >= 0 && nr < N && nc < N) out.push(idx(nr, nc));
        }
        return out;
      };
      // Player 0 links row 0 to row N-1; player 1 links col 0 to col N-1.
      const isStart = (p, i) => p === 0 ? i < N : i % N === 0;
      const isEnd = (p, i) => p === 0 ? i >= N * (N - 1) : i % N === N - 1;

      function setMode(m) { mode = m; store.set(ctx.ns('mode'), m); newGame(); }

      function newGame() {
        N = +sizeSel.value; store.set(ctx.ns('size'), N);
        board = Array(N * N).fill(-1); over = false; last = -1; history = [];
        if (mode === 'bot') { humanSide = 0; starter = store.get(ctx.ns('starter'), 0); store.set(ctx.ns('starter'), 1 - starter); }
        else starter = 0;
        turn = starter;
        modeBtns.bot.classList.toggle('on', mode === 'bot'); modeBtns.duo.classList.toggle('on', mode === 'duo');
        build(); render();
        if (mode === 'bot' && turn !== humanSide) botMove();
      }

      // ---------- geometry ----------
      let polys = [], s = 0;
      function build() {
        svg.innerHTML = '';
        const avail = Math.min(window.innerWidth - 32, 640);
        // width = w*(N + (N-1)/2) + margins; w = sqrt3*s
        s = avail / (Math.sqrt(3) * (N + (N - 1) / 2) + 1.2);
        const w = Math.sqrt(3) * s;
        const pad = s * 0.9;
        const W = w * (N + (N - 1) / 2) + pad * 2, H = s * (1.5 * (N - 1) + 2) + pad * 2;
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
        const center = (r, c) => [pad + w / 2 + w * (c + r / 2), pad + s + 1.5 * s * r];
        const corner = (x, y, k, rr = s) => { const a = Math.PI / 180 * (60 * k - 30); return [x + rr * Math.cos(a), y + rr * Math.sin(a)]; };
        // Edge bands: pink top/bottom, cyan left/right.
        const edge = (pts, color) => { const p = document.createElementNS(NS, 'polyline'); p.setAttribute('points', pts.map(q => q.join(',')).join(' ')); p.setAttribute('fill', 'none'); p.setAttribute('stroke', color); p.setAttribute('stroke-width', s * 0.32); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); p.style.filter = `drop-shadow(0 0 6px ${color})`; svg.append(p); };
        const R = s * 1.18;
        const top = [], bottom = [], left = [], right = [];
        // Corner k sits at angle 60k-30°: 0 upper-right, 1 lower-right, 2 bottom, 3 lower-left, 4 upper-left, 5 top.
        for (let c = 0; c < N; c++) {
          const [x, y] = center(0, c); top.push(corner(x, y, 4, R), corner(x, y, 5, R));
          const [x2, y2] = center(N - 1, c); bottom.push(corner(x2, y2, 3, R), corner(x2, y2, 2, R));
        }
        for (let r = 0; r < N; r++) {
          const [x, y] = center(r, 0); left.push(corner(x, y, 4, R), corner(x, y, 3, R));
          const [x2, y2] = center(r, N - 1); right.push(corner(x2, y2, 0, R), corner(x2, y2, 1, R));
        }
        edge(top, COLORS[0]); edge(bottom, COLORS[0]); edge(left, COLORS[1]); edge(right, COLORS[1]);
        polys = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const [x, y] = center(r, c);
          const p = document.createElementNS(NS, 'polygon');
          p.setAttribute('points', [0, 1, 2, 3, 4, 5].map(k => corner(x, y, k, s * 0.96).join(',')).join(' '));
          p.setAttribute('class', 'hx-cell');
          const i = idx(r, c);
          p.addEventListener('click', () => humanMove(i));
          svg.append(p); polys.push(p);
        }
      }

      // ---------- game logic ----------
      function winPath(p, b = board) {
        const prev = new Map(), q = [];
        for (let i = 0; i < N * N; i++) if (b[i] === p && isStart(p, i)) { prev.set(i, -1); q.push(i); }
        while (q.length) {
          const i = q.shift();
          if (isEnd(p, i)) { const path = []; for (let k = i; k !== -1; k = prev.get(k)) path.push(k); return path; }
          for (const j of neigh(i)) if (b[j] === p && !prev.has(j)) { prev.set(j, i); q.push(j); }
        }
        return null;
      }

      function place(i) {
        if (over || board[i] !== -1) return false;
        board[i] = turn; last = i; history.push(i);
        const path = winPath(turn);
        if (path) { over = true; render(path); finish(turn); return true; }
        turn = 1 - turn; render(); return true;
      }
      function humanMove(i) {
        if (mode === 'bot' && turn !== humanSide) return;
        if (place(i) && mode === 'bot' && !over) botMove();
      }
      function undo() {
        if (over || !history.length) return;
        const steps = mode === 'bot' ? (turn === humanSide ? 2 : 1) : 1;
        for (let k = 0; k < steps && history.length; k++) { board[history.pop()] = -1; turn = 1 - turn; }
        if (mode === 'bot' && turn !== humanSide && history.length === 0) { turn = starter; }
        last = history.length ? history[history.length - 1] : -1;
        render();
        if (mode === 'bot' && turn !== humanSide) botMove();
      }
      function finish(p) {
        let title, body;
        if (mode === 'bot') {
          const sc = store.get(ctx.ns('score'), { w: 0, l: 0 });
          p === humanSide ? sc.w++ : sc.l++;
          store.set(ctx.ns('score'), sc);
          title = p === humanSide ? 'Перемога!' : 'Бот переміг';
          body = `Рахунок проти бота: <b>${sc.w}:${sc.l}</b>.`;
        } else { title = `${NAMES[p]} перемогли!`; body = 'Ланцюжок з’єднав обидва краї.'; }
        ctx.after(() => modal({ title, body, actions: [{ label: 'Дошка' }, { label: 'Ще раз', primary: true, onClick: newGame }] }), 700);
      }

      // Shortest path cost for player p: own stones 0, empty 1, opponent blocked (0-1 BFS).
      function dist(p, b) {
        const D = new Array(N * N).fill(Infinity), dq = [];
        for (let i = 0; i < N * N; i++) if (isStart(p, i) && b[i] !== 1 - p) { D[i] = b[i] === p ? 0 : 1; b[i] === p ? dq.unshift(i) : dq.push(i); }
        let best = Infinity;
        while (dq.length) {
          const i = dq.shift();
          if (isEnd(p, i)) best = Math.min(best, D[i]);
          for (const j of neigh(i)) {
            if (b[j] === 1 - p) continue;
            const w = b[j] === p ? 0 : 1, nd = D[i] + w;
            if (nd < D[j]) { D[j] = nd; w ? dq.push(j) : dq.unshift(j); }
          }
        }
        return best;
      }
      function botMove() {
        ctx.after(() => {
          if (over) return;
          const me = turn, op = 1 - me, b = board.slice();
          const empties = []; for (let i = 0; i < N * N; i++) if (b[i] === -1) empties.push(i);
          let best = -1, bestScore = -Infinity;
          const mid = (N - 1) / 2;
          for (const i of empties) {
            b[i] = me;
            const dm = dist(me, b);
            if (dm === 0) { best = i; b[i] = -1; break; }
            const dOpBlock = dist(op, b);
            b[i] = op; const dOpIfThey = dist(op, b);
            b[i] = -1;
            const r = (i / N) | 0, c = i % N;
            // Prefer moves that shorten our path, lengthen theirs, and take cells the opponent wants.
            const score = dOpBlock * 1.0 - dm * 1.1 - dOpIfThey * 0.35 - (Math.abs(r - mid) + Math.abs(c - mid)) * 0.02 + Math.random() * 0.05;
            if (score > bestScore) { bestScore = score; best = i; }
          }
          place(best);
        }, 260);
      }

      function render(path) {
        board.forEach((v, i) => {
          let cls = 'hx-cell' + (v >= 0 ? ' p' + v : '') + (i === last ? ' last' : '');
          if (path && path.includes(i)) cls += ' win';
          polys[i].setAttribute('class', cls);
        });
        const who = mode === 'bot' ? (turn === humanSide ? 'Ваш хід' : 'Бот думає…') : `Хід: ${NAMES[turn]}`;
        turnEl.innerHTML = over ? 'Гру завершено' : `<span class="hx-dot" style="background:${COLORS[turn]};box-shadow:0 0 8px ${COLORS[turn]}"></span>${who} · ${turn === 0 ? 'верх ↔ низ' : 'ліво ↔ право'}`;
      }

      sizeSel.onchange = newGame;
      const onResize = () => { if (board) { build(); render(over ? winPath(1 - turn) || winPath(turn) : null); } };
      window.addEventListener('resize', onResize);
      newGame();
      return () => window.removeEventListener('resize', onResize);
    }
  });
})();
