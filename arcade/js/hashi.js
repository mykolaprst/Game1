/* Hashi (bridges): generated from a random connected bridge network, so every puzzle has a solution. */
(() => {
  const LEVELS = {
    easy: { name: 'Легко', n: 7, islands: 9 },
    medium: { name: 'Середньо', n: 9, islands: 15 },
    hard: { name: 'Складно', n: 11, islands: 23 }
  };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const { rand, shuffle } = Arcade;

  function generate(n, target) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const occ = Array.from({ length: n }, () => Array(n).fill(0)); // 0 empty, 1 island, 2 bridge
      const isl = [], br = [];
      const at = new Map();
      const add = (x, y) => { occ[y][x] = 1; at.set(y * n + x, isl.length); isl.push({ x, y }); };
      const nearIsland = (x, y) => DIRS.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < n && ny < n && occ[ny][nx] === 1; });
      add(rand(n), rand(n));
      let tries = 0;
      while (isl.length < target && tries++ < 4000) {
        const a = isl[rand(isl.length)];
        const [dx, dy] = DIRS[rand(4)];
        const d = 2 + rand(Math.max(1, Math.min(4, n - 2)));
        const tx = a.x + dx * d, ty = a.y + dy * d;
        if (tx < 0 || ty < 0 || tx >= n || ty >= n || occ[ty][tx]) continue;
        let clear = true;
        for (let k = 1; k < d; k++) if (occ[a.y + dy * k][a.x + dx * k]) { clear = false; break; }
        if (!clear) continue;
        occ[ty][tx] = 9; // temporarily reserve so the neighbour check ignores itself
        const bad = nearIsland(tx, ty);
        occ[ty][tx] = 0;
        if (bad) continue;
        for (let k = 1; k < d; k++) occ[a.y + dy * k][a.x + dx * k] = 2;
        const ai = at.get(a.y * n + a.x);
        add(tx, ty);
        br.push({ a: ai, b: isl.length - 1, c: Math.random() < 0.45 ? 2 : 1 });
      }
      if (isl.length < target) continue;
      // Extra bridges between islands that already see each other add loops and variety.
      isl.forEach((a, ai) => {
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          let x = a.x + dx, y = a.y + dy, path = [];
          while (x < n && y < n && occ[y][x] === 0) { path.push([x, y]); x += dx; y += dy; }
          if (x < n && y < n && occ[y][x] === 1 && path.length && Math.random() < 0.35) {
            const bi = at.get(y * n + x);
            if (br.some(b => (b.a === ai && b.b === bi) || (b.a === bi && b.b === ai))) continue;
            path.forEach(([px, py]) => { occ[py][px] = 2; });
            br.push({ a: ai, b: bi, c: Math.random() < 0.35 ? 2 : 1 });
          }
        }
      });
      isl.forEach(i => { i.v = 0; });
      br.forEach(b => { isl[b.a].v += b.c; isl[b.b].v += b.c; });
      return isl.map(({ x, y, v }) => ({ x, y, v }));
    }
    return null;
  }

  Arcade.register({
    id: 'hashi',
    title: 'Хаші',
    hue: '#ffc93c',
    desc: 'З’єднайте острови мостами так, щоб число на кожному збіглося з кількістю мостів.',
    art: `<svg viewBox="0 0 48 48"><path d="M11 11H37M11 37V11M37 15v18M33 37H15" stroke="#ffc93c" stroke-width="2.5"/><path d="M41 15v18" stroke="#ffc93c" stroke-width="2.5" transform="translate(-8 0)" opacity="0"/><circle cx="11" cy="11" r="7" fill="#140c2b" stroke="#27e8ff" stroke-width="2.5"/><circle cx="37" cy="11" r="7" fill="#140c2b" stroke="#27e8ff" stroke-width="2.5"/><circle cx="11" cy="37" r="7" fill="#140c2b" stroke="#27e8ff" stroke-width="2.5"/><circle cx="37" cy="37" r="7" fill="#140c2b" stroke="#4dffa6" stroke-width="2.5"/><text x="11" y="14.5" font-size="10" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">2</text><text x="37" y="14.5" font-size="10" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">3</text><text x="11" y="40.5" font-size="10" font-weight="800" fill="#fff" text-anchor="middle" font-family="sans-serif">1</text><text x="37" y="40.5" font-size="10" font-weight="800" fill="#4dffa6" text-anchor="middle" font-family="sans-serif">2</text></svg>`,
    rules: `<p>Кожне коло — острів. Число показує, скільки мостів має до нього вести.</p>
      <ul><li>Мости йдуть лише по горизонталі або вертикалі й не перетинаються.</li>
      <li>Між двома островами може бути 1 або 2 мости.</li>
      <li>Усі острови мають утворити одну зв’язану мережу.</li>
      <li>Торкніться острова, потім сусіднього, або проведіть пальцем від одного до іншого. Повторне з’єднання додає другий міст, третє прибирає мости.</li></ul>`,
    bestLabel: store => { const n = store.get('hashi:solved', 0); return n ? `Розв’язано: ${n}` : ''; },

    mount(root, ctx) {
      const { h, store, modal, toolBtn } = ctx;
      const SAVE = ctx.ns('save');
      const NS = 'http://www.w3.org/2000/svg';
      let P = null; // {diff, n, islands, bridges: {key: count}, history, won}
      let sel = -1, size = 0, cs = 0;

      const diffSel = h('select', { class: 'g-select', id: 'hs-diff', 'aria-label': 'Складність' },
        ...Object.entries(LEVELS).map(([k, v]) => h('option', { value: k }, `${v.name} · ${v.n}×${v.n}`)));
      const leftEl = h('b');
      root.append(h('div', { class: 'g-bar' }, diffSel, h('span', null, 'Острови ', leftEl)));
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'hs-svg');
      root.append(h('div', { class: 'frame' }, h('div', { class: 'inner' }, svg)));
      root.append(h('div', { class: 'tools' },
        toolBtn('undo', 'Назад', () => undo()),
        toolBtn('reset', 'Скинути', () => { if (P.won) return; pushHist(); P.bridges = {}; render(); save(); }),
        toolBtn('refresh', 'Нова', () => newGame())));

      const key = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
      const save = () => store.set(SAVE, P);
      const pushHist = () => { P.history.push(JSON.stringify(P.bridges)); if (P.history.length > 100) P.history.shift(); };

      function newGame() {
        const L = LEVELS[diffSel.value];
        let islands = null;
        while (!islands) islands = generate(L.n, L.islands);
        P = { diff: diffSel.value, n: L.n, islands, bridges: {}, history: [], won: false };
        sel = -1; layout(); render(); save();
      }

      function layout() {
        size = Math.floor(Math.min(window.innerWidth - 38, 560, window.innerHeight * 0.62));
        cs = size / P.n;
        svg.setAttribute('width', size); svg.setAttribute('height', size);
        svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
      }

      // Neighbour of island i in direction (dx,dy): the first island along that line.
      function neighbor(i, dx, dy) {
        const a = P.islands[i];
        let x = a.x + dx, y = a.y + dy;
        while (x >= 0 && y >= 0 && x < P.n && y < P.n) {
          const j = P.islands.findIndex(s => s.x === x && s.y === y);
          if (j >= 0) return j;
          x += dx; y += dy;
        }
        return -1;
      }
      const neighbors = i => DIRS.map(([dx, dy]) => neighbor(i, dx, dy)).filter(j => j >= 0);

      function crosses(a, b) {
        const A = P.islands[a], B = P.islands[b];
        for (const [k, c] of Object.entries(P.bridges)) {
          if (!c) continue;
          const [p, q] = k.split('-').map(Number);
          if (p === a || p === b || q === a || q === b) continue;
          const C = P.islands[p], D = P.islands[q];
          if (A.y === B.y && C.x === D.x) {
            const [x1, x2] = [Math.min(A.x, B.x), Math.max(A.x, B.x)], [y1, y2] = [Math.min(C.y, D.y), Math.max(C.y, D.y)];
            if (C.x > x1 && C.x < x2 && A.y > y1 && A.y < y2) return true;
          } else if (A.x === B.x && C.y === D.y) {
            const [y1, y2] = [Math.min(A.y, B.y), Math.max(A.y, B.y)], [x1, x2] = [Math.min(C.x, D.x), Math.max(C.x, D.x)];
            if (A.x > x1 && A.x < x2 && C.y > y1 && C.y < y2) return true;
          }
        }
        return false;
      }

      function cycle(a, b) {
        if (P.won || !neighbors(a).includes(b)) return false;
        const k = key(a, b), cur = P.bridges[k] || 0;
        if (cur === 0 && crosses(a, b)) {
          svg.closest('.frame').classList.add('shake');
          ctx.after(() => svg.closest('.frame').classList.remove('shake'), 500);
          return false;
        }
        pushHist();
        const next = (cur + 1) % 3;
        if (next) P.bridges[k] = next; else delete P.bridges[k];
        render(); save(); checkWin();
        return true;
      }

      function undo() {
        if (P.won || !P.history.length) return;
        P.bridges = JSON.parse(P.history.pop()); render(); save();
      }

      const degree = i => Object.entries(P.bridges).reduce((s, [k, c]) => { const [p, q] = k.split('-').map(Number); return s + (p === i || q === i ? c : 0); }, 0);

      function checkWin() {
        if (!P.islands.every((s, i) => degree(i) === s.v)) return;
        const seen = new Set([0]), stack = [0];
        while (stack.length) {
          const i = stack.pop();
          for (const k of Object.keys(P.bridges)) {
            const [p, q] = k.split('-').map(Number);
            const j = p === i ? q : q === i ? p : -1;
            if (j >= 0 && !seen.has(j)) { seen.add(j); stack.push(j); }
          }
        }
        if (seen.size !== P.islands.length) {
          modal({ title: 'Майже!', body: 'Усі числа збігаються, але острови мають бути з’єднані в одну мережу.' });
          return;
        }
        P.won = true; sel = -1; render(); save();
        store.set(ctx.ns('solved'), store.get(ctx.ns('solved'), 0) + 1);
        ctx.after(() => modal({ title: 'Усі острови з’єднано!', body: `${LEVELS[P.diff].name}: мережу побудовано.`, actions: [{ label: 'Нова гра', primary: true, onClick: newGame }] }), 500);
      }

      function el(tag, attrs) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
      const cx = i => (P.islands[i].x + 0.5) * cs, cy = i => (P.islands[i].y + 0.5) * cs;

      function render() {
        svg.innerHTML = '';
        svg.classList.toggle('won', P.won);
        // faint dot grid
        const dots = el('g', { fill: 'rgba(255,255,255,0.08)' });
        for (let y = 0; y < P.n; y++) for (let x = 0; x < P.n; x++) dots.append(el('circle', { cx: (x + 0.5) * cs, cy: (y + 0.5) * cs, r: 1.5 }));
        svg.append(dots);
        for (const [k, c] of Object.entries(P.bridges)) {
          const [a, b] = k.split('-').map(Number);
          const horiz = P.islands[a].y === P.islands[b].y;
          const offs = c === 2 ? [-0.12 * cs, 0.12 * cs] : [0];
          for (const o of offs) svg.append(el('line', { class: 'hs-bridge', x1: cx(a) + (horiz ? 0 : o), y1: cy(a) + (horiz ? o : 0), x2: cx(b) + (horiz ? 0 : o), y2: cy(b) + (horiz ? o : 0) }));
        }
        const cand = sel >= 0 ? neighbors(sel) : [];
        let left = 0;
        P.islands.forEach((s, i) => {
          const d = degree(i);
          if (d !== s.v) left++;
          const cls = 'hs-island' + (d === s.v ? ' done' : d > s.v ? ' over' : '') + (i === sel ? ' sel' : cand.includes(i) ? ' cand' : '');
          const g = el('g', { class: cls, 'data-i': i });
          g.append(el('circle', { cx: cx(i), cy: cy(i), r: cs * 0.36 }));
          const t = el('text', { x: cx(i), y: cy(i), 'font-size': cs * 0.38 }); t.textContent = s.v;
          g.append(t);
          svg.append(g);
        });
        leftEl.textContent = left;
      }

      function islandAt(e) {
        const r = svg.getBoundingClientRect();
        const x = (e.clientX - r.left) / cs, y = (e.clientY - r.top) / cs;
        let best = -1, bd = 0.62;
        P.islands.forEach((s, i) => { const d = Math.hypot(s.x + 0.5 - x, s.y + 0.5 - y); if (d < bd) { bd = d; best = i; } });
        return best;
      }
      let dragFrom = -1;
      svg.addEventListener('pointerdown', e => { dragFrom = islandAt(e); if (dragFrom >= 0) svg.setPointerCapture(e.pointerId); });
      svg.addEventListener('pointerup', e => {
        const to = islandAt(e), from = dragFrom; dragFrom = -1;
        if (P.won) return;
        if (from >= 0 && to >= 0 && to !== from) { cycle(from, to); sel = -1; return render(); }
        if (to < 0) { sel = -1; return render(); }
        if (sel >= 0 && sel !== to) { if (!cycle(sel, to)) { sel = to; } else sel = -1; return render(); }
        sel = sel === to ? -1 : to; render();
      });

      const onResize = () => { if (P) { layout(); render(); } };
      window.addEventListener('resize', onResize);
      diffSel.onchange = newGame;
      ctx.onKey(e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } });

      const saved = store.get(SAVE, null);
      if (saved && saved.islands && !saved.won) { P = saved; P.history = P.history || []; diffSel.value = P.diff; layout(); render(); }
      else { diffSel.value = 'easy'; newGame(); }
      return () => window.removeEventListener('resize', onResize);
    }
  });
})();
