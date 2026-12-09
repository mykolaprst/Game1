/* Tower of Hanoi: 3–8 discs, move counter against the 2^n−1 optimum, auto-solve from any position. */
(() => {
  const DISC_COLORS = ['#ff2fb9', '#ff4d6d', '#ff8a3d', '#ffc93c', '#c8ff3c', '#4dffa6', '#27e8ff', '#8f7bff'];

  Arcade.register({
    id: 'hanoi',
    title: 'Ханойська вежа',
    hue: '#ff8a3d',
    desc: 'Перенесіть вежу з дисків на інший стрижень, не кладучи більший диск на менший.',
    art: `<svg viewBox="0 0 48 48"><path d="M10 40V12M24 40V12M38 40V12" stroke="#5a5290" stroke-width="2.5" stroke-linecap="round"/><path d="M3 41h42" stroke="#5a5290" stroke-width="3" stroke-linecap="round"/><rect x="3" y="33" width="14" height="6" rx="3" fill="#ff2fb9"/><rect x="5" y="26" width="10" height="6" rx="3" fill="#ffc93c"/><rect x="33" y="33" width="10" height="6" rx="3" fill="#27e8ff"/><rect x="20" y="33" width="8" height="6" rx="3" fill="#4dffa6"/></svg>`,
    rules: `<p>Перенесіть усі диски з лівого стрижня на <b>правий</b>.</p>
      <ul><li>За один хід можна взяти лише верхній диск.</li>
      <li>Більший диск не можна класти на менший.</li>
      <li>Торкніться стрижня, щоб підняти диск, і іншого, щоб опустити.</li>
      <li>Мінімальна кількість ходів для n дисків: 2ⁿ − 1.</li></ul>
      <p>«Показати» розв’яже головоломку з поточної позиції.</p>`,
    bestLabel: store => { const b = store.get('hanoi:perfect', 0); return b ? `Ідеально до ${b} дисків` : ''; },

    mount(root, ctx) {
      const { h, store, modal, toolBtn } = ctx;
      let n = store.get(ctx.ns('n'), 4), usedAuto = false, pegs, lifted = -1, moves = 0, history = [], auto = null, won = false;

      const sel = h('select', { class: 'g-select', id: 'hn-n', 'aria-label': 'Кількість дисків' }, ...[3, 4, 5, 6, 7, 8].map(k => h('option', { value: k }, `${k} ${ctx.plural(k, 'диск', 'диски', 'дисків')}`)));
      sel.value = String(n);
      const movesEl = h('b'), minEl = h('b');
      root.append(h('div', { class: 'g-bar' }, sel, h('span', null, 'Ходи ', movesEl), h('span', null, 'Мінімум ', minEl)));
      const stage = h('div', { class: 'hn-stage' });
      const pegEls = [0, 1, 2].map(p => { const e = h('div', { class: 'hn-peg', onclick: () => tap(p), role: 'button', 'aria-label': `Стрижень ${p + 1}` }); stage.append(e); return e; });
      root.append(h('div', { class: 'frame' }, h('div', { class: 'inner' }, stage)));
      const solveBtn = toolBtn('play', 'Показати', () => autoSolve());
      root.append(h('div', { class: 'tools' }, toolBtn('undo', 'Назад', () => undo()), toolBtn('reset', 'Спочатку', () => start()), solveBtn));
      root.append(h('div', { class: 'hint-line desk-only' }, 'Клавіші 1, 2, 3 — стрижні'));

      function start() {
        stopAuto();
        n = +sel.value; store.set(ctx.ns('n'), n);
        pegs = [[...Array(n).keys()].map(k => n - 1 - k), [], []]; // disc ids, bigger number = bigger disc
        lifted = -1; moves = 0; history = []; won = false; usedAuto = false;
        render();
      }
      function legal(a, b) { return pegs[a].length && (!pegs[b].length || pegs[b][pegs[b].length - 1] > pegs[a][pegs[a].length - 1]); }
      function doMove(a, b, record = true) {
        pegs[b].push(pegs[a].pop()); moves++;
        if (record) history.push([a, b]);
      }
      function tap(p) {
        if (auto || won) return;
        if (lifted === -1) { if (pegs[p].length) lifted = p; return render(); }
        if (p === lifted) { lifted = -1; return render(); }
        if (!legal(lifted, p)) { pegEls[p].classList.add('shake'); ctx.after(() => pegEls[p].classList.remove('shake'), 550); return; }
        doMove(lifted, p); lifted = -1; render(); check();
      }
      function undo() {
        if (auto || won || !history.length) return;
        const [a, b] = history.pop(); pegs[a].push(pegs[b].pop()); moves--; lifted = -1; render();
      }
      function check() {
        if (pegs[2].length !== n) return;
        won = true;
        const min = 2 ** n - 1, perfect = moves === min && !usedAuto;
        if (perfect && n > store.get(ctx.ns('perfect'), 0)) store.set(ctx.ns('perfect'), n);
        render();
        ctx.after(() => modal({
          title: perfect ? 'Ідеально!' : 'Вежу перенесено!',
          body: usedAuto ? `Розв’язок показано за ${moves} ходів.` : perfect ? `${moves} ходів — це мінімум для ${n} дисків.` : `Ходів: <b>${moves}</b>. Мінімум: ${min}. Спробуйте ще раз.`,
          actions: n < 8 && perfect ? [{ label: 'Ще раз' , onClick: start }, { label: `${n + 1} дисків`, primary: true, onClick: () => { sel.value = String(n + 1); start(); } }] : [{ label: 'Ще раз', primary: true, onClick: start }]
        }), 300);
      }

      // Solver from any legal position: move disc d (and everything smaller) onto peg t.
      function plan() {
        const where = []; pegs.forEach((p, i) => p.forEach(d => { where[d] = i; }));
        const out = [];
        const go = (d, t) => {
          if (d < 0) return;
          if (where[d] === t) return go(d - 1, t);
          const other = 3 - where[d] - t;
          go(d - 1, other);
          out.push([where[d], t]); where[d] = t;
          go(d - 1, t);
        };
        go(n - 1, 2);
        return out;
      }
      function autoSolve() {
        if (won) return;
        if (auto) return stopAuto();
        const steps = plan(); if (!steps.length) return;
        usedAuto = true; lifted = -1;
        solveBtn.classList.add('on'); solveBtn.querySelector('span').textContent = 'Стоп';
        const delay = Math.max(90, 520 - n * 55);
        auto = setInterval(() => {
          const s = steps.shift();
          if (!s) return stopAuto();
          doMove(s[0], s[1]); render();
          if (!steps.length) { stopAuto(); check(); }
        }, delay);
      }
      function stopAuto() {
        if (auto) clearInterval(auto); auto = null;
        solveBtn.classList.remove('on'); solveBtn.querySelector('span').textContent = 'Показати';
      }

      function render() {
        pegEls.forEach((el, p) => {
          el.innerHTML = '';
          el.classList.toggle('target', lifted >= 0 && p !== lifted && legal(lifted, p));
          pegs[p].forEach((d, k) => {
            const w = 28 + (d / Math.max(1, n - 1)) * 68;
            const top = k === pegs[p].length - 1;
            el.append(h('div', { class: 'hn-disc' + (top && p === lifted ? ' lift' : ''), style: { width: w + '%', background: DISC_COLORS[d], color: DISC_COLORS[d] } }));
          });
        });
        movesEl.textContent = moves; minEl.textContent = 2 ** n - 1;
      }

      sel.onchange = start;
      ctx.onKey(e => {
        if (/^[1-3]$/.test(e.key)) tap(+e.key - 1);
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      });
      start();
      return stopAuto;
    }
  });
})();
