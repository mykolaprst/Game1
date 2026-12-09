/* Neon Arcade core: router, game registry, modal, storage and small helpers shared by every game. */
(() => {
  const games = [];
  const app = document.getElementById('app');
  const modalEl = document.getElementById('modal');

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  }

  const store = {
    get(k, d) { try { const v = localStorage.getItem('neon-arcade:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('neon-arcade:' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('neon-arcade:' + k); } catch (e) {} }
  };

  const fmt = t => `${String((t / 60) | 0).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  const rand = n => (Math.random() * n) | 0;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  };

  const ICONS = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 4"/><path d="M12 17.5h.01"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    erase: '<path d="M20 20H8l-5-5 10-10 8 8-7 7"/><path d="m6 12 7 7"/>',
    pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2Z"/>',
    refresh: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    reset: '<path d="M4 4v6h6"/><path d="M20 20v-6h-6"/><path d="M5 15a8 8 0 0 0 14 2M19 9A8 8 0 0 0 5 7"/>',
    play: '<path d="M7 4l13 8-13 8Z"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    skip: '<path d="M5 4l10 8-10 8Z"/><path d="M19 5v14"/>'
  };
  const icon = (name) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  function toolBtn(name, label, onClick, title) {
    const b = h('button', { class: 'tbtn', title: title || label, onclick: onClick });
    b.innerHTML = icon(name) + `<span>${label}</span>`;
    return b;
  }

  // ---------- Modal ----------
  let modalOnClose = null;
  function closeModal() {
    modalEl.hidden = true; modalEl.innerHTML = '';
    const f = modalOnClose; modalOnClose = null; f && f();
  }
  function modal({ title, body, actions = [{ label: 'Добре', primary: true }], dismissible = true, onClose }) {
    modalEl.innerHTML = '';
    const card = h('div', { class: 'm-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    card.append(h('h2', null, title));
    const b = h('div', { class: 'm-body' });
    if (typeof body === 'string') b.innerHTML = body; else if (body) b.append(body);
    card.append(b);
    const acts = h('div', { class: 'm-actions' });
    for (const a of actions) {
      acts.append(h('button', {
        class: 'btn' + (a.primary ? ' primary' : ''),
        onclick: () => { modalOnClose = null; closeModal(); a.onClick && a.onClick(); }
      }, a.label));
    }
    if (actions.length) card.append(acts);
    modalEl.append(card);
    modalEl.hidden = false;
    modalOnClose = onClose || null;
    modalEl.onclick = e => { if (dismissible && e.target === modalEl) closeModal(); };
    const first = acts.querySelector('.primary') || acts.querySelector('button');
    first && setTimeout(() => first.focus(), 30);
    return { close: closeModal, card };
  }

  // ---------- Router ----------
  let current = null; // { cleanup, keys, timers }

  function teardown() {
    if (!current) return;
    current.timers.forEach(t => { clearInterval(t); clearTimeout(t); });
    current.cleanup && current.cleanup();
    current = null;
    if (!modalEl.hidden) { modalOnClose = null; closeModal(); }
  }

  function renderMenu() {
    teardown();
    document.title = 'Неонові головоломки';
    app.innerHTML = '';
    const menu = h('div', { class: 'menu' });
    menu.append(h('header', { class: 'menu-head' },
      h('h1', { class: 'logo' }, 'Неонові головоломки'),
      h('p', null, `${games.length} ${plural(games.length, 'гра', 'гри', 'ігор')} для тренування логіки, рахунку та стратегії`)));
    const grid = h('div', { class: 'cards' });
    for (const g of games) {
      const best = g.bestLabel ? g.bestLabel(store) : '';
      const card = h('button', { class: 'card-game', style: { '--hue': g.hue }, onclick: () => { location.hash = g.id; } });
      card.innerHTML = g.art + `<h3>${g.title}</h3><p>${g.desc}</p><div class="best">${best || ''}</div>`;
      grid.append(card);
    }
    menu.append(grid);
    app.append(menu);
    window.scrollTo(0, 0);
  }

  function openGame(g) {
    teardown();
    document.title = g.title + ' · Неонові головоломки';
    app.innerHTML = '';
    const screen = h('div', { class: 'screen', style: { '--hue': g.hue } });
    const back = h('button', { class: 'icon-btn', title: 'До меню', 'aria-label': 'До меню', onclick: () => { location.hash = ''; } });
    back.innerHTML = icon('back');
    const help = h('button', { class: 'icon-btn', title: 'Правила', 'aria-label': 'Правила', onclick: () => modal({ title: g.title, body: g.rules }) });
    help.innerHTML = icon('help');
    screen.append(h('div', { class: 'g-head' }, back, h('h2', null, g.title), help));
    const body = h('div', { class: 'g-body' });
    screen.append(body);
    app.append(screen);
    window.scrollTo(0, 0);

    const timers = [];
    const keyHandlers = [];
    const onKeyDown = e => {
      if (!modalEl.hidden) { if (e.key === 'Escape') closeModal(); return; }
      if (e.target && /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      for (const fn of keyHandlers) fn(e);
    };
    document.addEventListener('keydown', onKeyDown);
    const ctx = {
      h, store, modal, closeModal, fmt, rand, shuffle, plural, icon, toolBtn,
      ns: (k) => g.id + ':' + k,
      onKey: fn => keyHandlers.push(fn),
      every: (fn, ms) => { const t = setInterval(fn, ms); timers.push(t); return t; },
      after: (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; },
      modalOpen: () => !modalEl.hidden
    };
    let gameCleanup = null;
    current = { timers, cleanup: () => { document.removeEventListener('keydown', onKeyDown); gameCleanup && gameCleanup(); } };
    gameCleanup = g.mount(body, ctx) || null;
    if (!store.get('seen:' + g.id, false)) {
      store.set('seen:' + g.id, true);
      modal({ title: g.title, body: g.rules, actions: [{ label: 'Грати', primary: true }] });
    }
  }

  function route() {
    const id = location.hash.replace('#', '');
    const g = games.find(x => x.id === id);
    g ? openGame(g) : renderMenu();
  }

  window.Arcade = {
    register: g => games.push(g),
    start: () => { window.addEventListener('hashchange', route); route(); },
    h, store, fmt, rand, shuffle, plural, icon
  };
})();
