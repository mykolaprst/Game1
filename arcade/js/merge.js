/* Merge: slide numbered tiles; equal tiles fuse and double. */
(() => {
  const PALETTE = ['#3b2a7a', '#4b2fa0', '#7a2fb9', '#b52fb9', '#ff2fb9', '#ff4d6d', '#ff8a3d', '#ffc93c', '#c8ff3c', '#4dffa6', '#27e8ff', '#8fb8ff', '#ffffff'];
  const colorFor = v => PALETTE[Math.min(Math.log2(v) - 1, PALETTE.length - 1)];

  Arcade.register({
    id: 'merge',
    title: 'Злиття',
    hue: '#b18cff',
    desc: 'Зсувайте плитки свайпом. Однакові числа зливаються й подвоюються.',
    art: `<svg viewBox="0 0 48 48"><rect x="4" y="4" width="18" height="18" rx="4" fill="#4b2fa0"/><rect x="26" y="4" width="18" height="18" rx="4" fill="#ff2fb9"/><rect x="4" y="26" width="18" height="18" rx="4" fill="#ffc93c"/><rect x="26" y="26" width="18" height="18" rx="4" fill="#27e8ff"/><g font-family="sans-serif" font-weight="800" text-anchor="middle" font-size="9"><text x="13" y="16" fill="#fff">4</text><text x="35" y="16" fill="#fff">32</text><text x="13" y="38" fill="#1a1238">256</text><text x="35" y="38" fill="#1a1238">2K</text></g></svg>`,
    rules: `<p>Проведіть пальцем (або натисніть стрілку), і всі плитки зсунуться в той бік.</p>
      <ul><li>Дві плитки з однаковим числом зливаються в одну з подвоєним числом.</li>
      <li>Після кожного ходу з’являється нова плитка 2 або 4.</li>
      <li>Гра триває, доки є можливий хід. Набирайте якомога більше очок.</li>
      <li>Скасувати хід можна 3 рази за гру.</li></ul>`,
    bestLabel: store => { const b = store.get('merge:best', 0); return b ? `Рекорд · ${b}` : ''; },

    mount(root, ctx) {
      const { h, store, modal, toolBtn } = ctx;
      const SAVE = ctx.ns('save'), BEST = ctx.ns('best');
      let n = 4, tiles = [], score = 0, nextId = 1, over = false, undos = 3, prev = null, busy = false, maxTile = 0;

      const seg = h('div', { class: 'seg' });
      const sizeBtns = [4, 5].map(k => h('button', { onclick: () => { if (k !== n) { n = k; fresh(); } } }, `${k}×${k}`));
      sizeBtns.forEach(b => seg.append(b));
      const scoreEl = h('b', null, '0'), bestEl = h('b', null, '0');
      root.append(h('div', { class: 'g-bar' }, seg, h('span', null, 'Очки ', scoreEl), h('span', null, 'Рекорд ', bestEl)));
      const board = h('div', { class: 'mg-board' });
      root.append(h('div', { class: 'frame' }, h('div', { class: 'inner' }, board)));
      const undoBtn = toolBtn('undo', 'Назад', () => undo());
      const undoBadge = h('span', { class: 'badge' }, '3');
      undoBtn.querySelector('span').append(' ', undoBadge);
      root.append(h('div', { class: 'tools', style: { gridTemplateColumns: '1fr 1fr' } }, undoBtn, toolBtn('refresh', 'Нова гра', () => askNew())));
      root.append(h('div', { class: 'hint-line' }, 'Свайп по полю або стрілки на клавіатурі'));

      let B = 0, gap = 0, cell = 0;
      const els = new Map();
      function geometry() {
        B = board.getBoundingClientRect().width;
        gap = Math.max(6, Math.round(B * 0.022));
        cell = (B - gap * (n + 1)) / n;
      }
      const posOf = (r, c) => `translate(${gap + c * (cell + gap)}px, ${gap + r * (cell + gap)}px)`;

      function drawSlots() {
        board.innerHTML = ''; els.clear();
        geometry();
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          board.append(h('div', { class: 'mg-slot', style: { width: cell + 'px', height: cell + 'px', transform: posOf(r, c) } }));
        }
      }
      function styleTile(el, t) {
        const col = colorFor(t.v), light = Math.log2(t.v) >= 8;
        el.style.background = col;
        el.style.color = light ? '#1a1238' : '#fff';
        el.style.boxShadow = t.v >= 64 ? `0 0 ${Math.min(26, Math.log2(t.v) * 2)}px ${col}` : 'none';
        const digits = String(t.v).length;
        el.style.fontSize = Math.round(cell * (digits <= 2 ? 0.42 : digits === 3 ? 0.34 : digits === 4 ? 0.27 : 0.22)) + 'px';
        el.firstChild.textContent = t.v;
      }
      function mkTile(t, isNew) {
        const el = h('div', { class: 'mg-tile' + (isNew ? ' new' : ''), style: { width: cell + 'px', height: cell + 'px', transform: posOf(t.r, t.c) } }, h('span'));
        styleTile(el, t);
        board.append(el); els.set(t.id, el);
      }
      function spawn() {
        const empty = [];
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!tiles.some(t => t.r === r && t.c === c)) empty.push([r, c]);
        if (!empty.length) return;
        const [r, c] = empty[ctx.rand(empty.length)];
        const t = { id: nextId++, v: Math.random() < 0.9 ? 2 : 4, r, c };
        tiles.push(t); mkTile(t, true);
      }

      function fresh() {
        tiles = []; score = 0; over = false; undos = 3; prev = null; maxTile = 0;
        sizeBtns.forEach((b, i) => b.classList.toggle('on', [4, 5][i] === n));
        drawSlots(); spawn(); spawn(); updateStats(); save();
      }
      function restore(s) {
        n = s.n; score = s.score; undos = s.undos; over = false; prev = null;
        sizeBtns.forEach((b, i) => b.classList.toggle('on', [4, 5][i] === n));
        drawSlots();
        tiles = s.tiles.map(t => ({ ...t, id: nextId++ }));
        tiles.forEach(t => mkTile(t, false));
        maxTile = Math.max(0, ...tiles.map(t => t.v));
        updateStats();
      }
      const snapshot = () => ({ n, score, undos, tiles: tiles.map(({ v, r, c }) => ({ v, r, c })) });
      const save = () => store.set(SAVE, over ? null : snapshot());

      function lines(dir) {
        // Each line lists cells from the edge tiles move toward.
        const out = [];
        for (let k = 0; k < n; k++) {
          const line = [];
          for (let j = 0; j < n; j++) {
            if (dir === 'left') line.push([k, j]);
            if (dir === 'right') line.push([k, n - 1 - j]);
            if (dir === 'up') line.push([j, k]);
            if (dir === 'down') line.push([n - 1 - j, k]);
          }
          out.push(line);
        }
        return out;
      }

      function move(dir) {
        if (over || busy || ctx.modalOpen()) return;
        const at = new Map(tiles.map(t => [t.r * n + t.c, t]));
        const before = snapshot();
        let moved = false, gained = 0;
        const removed = [], merged = [];
        for (const line of lines(dir)) {
          const res = []; // {tile, merged}
          for (const [r, c] of line) {
            const t = at.get(r * n + c); if (!t) continue;
            const lastE = res[res.length - 1];
            if (lastE && !lastE.merged && lastE.tile.v === t.v) {
              lastE.merged = true; lastE.tile.v *= 2; gained += lastE.tile.v;
              const [tr, tc] = line[res.length - 1];
              t.r = tr; t.c = tc; removed.push(t); merged.push(lastE.tile); moved = true;
            } else {
              const [tr, tc] = line[res.length];
              if (t.r !== tr || t.c !== tc) moved = true;
              t.r = tr; t.c = tc; res.push({ tile: t, merged: false });
            }
          }
        }
        if (!moved) return;
        prev = before;
        score += gained;
        busy = true;
        tiles.forEach(t => { const el = els.get(t.id); el.classList.remove('new', 'merged'); el.style.transform = posOf(t.r, t.c); });
        tiles = tiles.filter(t => !removed.includes(t));
        setTimeout(() => {
          removed.forEach(t => { els.get(t.id).remove(); els.delete(t.id); });
          merged.forEach(t => { const el = els.get(t.id); styleTile(el, t); el.classList.add('merged'); el.style.zIndex = 2; setTimeout(() => { el.style.zIndex = ''; }, 200); });
          spawn(); busy = false;
          const top = Math.max(...tiles.map(t => t.v));
          if (top > maxTile && top >= 256 && maxTile) toast(`Плитка ${top}!`);
          maxTile = Math.max(maxTile, top);
          updateStats(); save();
          if (!canMove()) gameOver();
        }, 115);
      }
      function canMove() {
        if (tiles.length < n * n) return true;
        const at = new Map(tiles.map(t => [t.r * n + t.c, t.v]));
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const v = at.get(r * n + c);
          if ((c < n - 1 && at.get(r * n + c + 1) === v) || (r < n - 1 && at.get((r + 1) * n + c) === v)) return true;
        }
        return false;
      }
      function gameOver() {
        over = true; save();
        const best = store.get(BEST, 0);
        const rec = score > best;
        if (rec) store.set(BEST, score);
        updateStats();
        ctx.after(() => modal({ title: 'Ходів немає', body: `Очки: <b>${score}</b>. Найбільша плитка: <b>${maxTile}</b>.${rec ? '<br><b>Новий рекорд!</b>' : ''}`, actions: [{ label: 'Нова гра', primary: true, onClick: fresh }] }), 400);
      }
      function undo() {
        if (!prev || undos <= 0 || busy) return;
        undos--;
        const s = { ...prev, undos };
        prev = null; restore(s); save();
      }
      function askNew() {
        if (over || score === 0) return fresh();
        modal({ title: 'Нова гра?', body: `Поточні очки (${score}) буде втрачено.`, actions: [{ label: 'Продовжити' }, { label: 'Нова гра', primary: true, onClick: fresh }] });
      }
      function updateStats() {
        scoreEl.textContent = score;
        const best = Math.max(store.get(BEST, 0), score);
        if (score > store.get(BEST, 0)) store.set(BEST, score);
        bestEl.textContent = best;
        undoBadge.textContent = undos;
        undoBtn.disabled = !prev || undos <= 0;
      }
      let toastEl = null;
      function toast(msg) {
        toastEl && toastEl.remove();
        toastEl = h('div', { style: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', zIndex: 5, padding: '10px 18px', borderRadius: '12px', background: 'rgba(6,4,15,.85)', border: '1px solid var(--gold)', color: 'var(--gold)', fontFamily: 'var(--display)', fontWeight: 800, pointerEvents: 'none', animation: 'pop .25s ease' } }, msg);
        board.append(toastEl);
        const el = toastEl; ctx.after(() => el.remove(), 1100);
      }

      // Input
      let start = null;
      board.addEventListener('pointerdown', e => { start = { x: e.clientX, y: e.clientY }; board.setPointerCapture(e.pointerId); });
      board.addEventListener('pointerup', e => {
        if (!start) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      });
      ctx.onKey(e => {
        const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
        const d = map[e.key] || map[e.key.toLowerCase()];
        if (d) { e.preventDefault(); move(d); }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      });
      let lastW = window.innerWidth;
      const onResize = () => {
        if (window.innerWidth === lastW || busy) return; // ignore phone address-bar height changes
        lastW = window.innerWidth;
        const keep = prev, wasOver = over;
        restore(snapshot()); prev = keep; over = wasOver; updateStats();
      };
      window.addEventListener('resize', onResize);

      const saved = store.get(SAVE, null);
      if (saved && saved.tiles && saved.tiles.length) restore(saved); else fresh();
      return () => window.removeEventListener('resize', onResize);
    }
  });
})();
