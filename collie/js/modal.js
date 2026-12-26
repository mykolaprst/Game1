'use strict';
// ================= MODAL & TOAST =================
let modalAt = 0; // when the last window opened: chapters wait for a quiet moment
function modal({ emoji, title, text, node, actions = [{ label: 'Добре', primary: true }], sticky }) {
  const m = $('modal'); modalAt = now(); m.innerHTML = ''; m.className = ''; delete m.dataset.shop;
  const acts = h('div', { class: 'm-actions' });
  for (const a of actions) acts.append(h('button', { class: a.primary ? 'act' : 'btn-ghost', onclick: () => { m.hidden = true; sfx.tick(); a.on && a.on(); } }, a.label));
  m.append(h('div', { class: 'm-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    emoji ? h('div', { class: 'm-emoji' }, emoji) : null, h('h2', null, title), text ? h('p', { html: text }) : null, node || null, actions.length ? acts : null));
  m.hidden = false;
  m.onclick = e => { if (e.target === m && !sticky) m.hidden = true; };
}
// One toast at a time, under the header. The next one waits for the current to be read; a long queue keeps only
// the newest two. prio (a rank change in the Rada) goes first.
let toastT = 0, toastQ = [], toastEl = null, toastTo = 0;
function toast(msg, on, ms, prio) {
  const x = { msg, on, ms: ms || (on ? 3600 : 2600) };
  if (prio) toastQ.unshift(x); else { toastQ = toastQ.filter(q => q.msg !== msg); toastQ.push(x); }
  if (toastQ.length > 2) toastQ.splice(prio ? 1 : 0, toastQ.length - 2);
  // A waiting message lets the current one stay for 1.4 s at least.
  if (!toastEl) toastNext(); else { clearTimeout(toastT); toastT = setTimeout(toastNext, Math.max(0, Math.min(toastTo, toastEl.__at + 1400) - performance.now())); }
}
function toastNext() {
  clearTimeout(toastT); if (toastEl) toastEl.remove(); toastEl = null;
  const x = toastQ.shift(); if (!x) return;
  const t = toastEl = h('div', { class: 'toast' + (x.on ? ' tap' : ''), role: 'status' }, x.msg); document.body.append(t);
  t.__at = performance.now(); toastTo = t.__at + x.ms;
  if (x.on) t.addEventListener('click', () => { if (toastEl === t) toastNext(); sfx.tick(); x.on(); });
  toastT = setTimeout(toastNext, toastQ.length ? 1400 : x.ms);
}
function openSettings() {
  const row = (key, title, sub) => {
    const sw = h('button', { class: 'switch' + (SET[key] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!SET[key]), 'aria-label': title });
    sw.addEventListener('click', () => {
      SET[key] = !SET[key]; sw.classList.toggle('on', SET[key]); sw.setAttribute('aria-checked', String(SET[key])); saveSettings();
      if (key === 'sound' || key === 'music') audio();
      if (key === 'vib') buzz(30);
      sfx.tick();
    });
    return h('div', { class: 'set-row' }, h('div', null, title, h('small', null, sub)), sw);
  };
  const vibNote = navigator.vibrate ? 'Телефон легко вібрує від дотиків і нагород' : 'Цей браузер не підтримує вібрацію (iPhone)';
  const cloudTxt = { local: 'Прогрес зберігається тільки на цьому пристрої', connecting: 'Шукаю твій збережений прогрес…', waiting: 'Немає зв’язку з сервером. Грай далі, прогрес збережеться пізніше', ok: 'Прогрес збережено в інтернеті ✓', error: 'Зараз прогрес зберігається лише на цьому пристрої. Скоро спробую ще раз' }[cloud.st];
  const syncBox = h('div', { style: 'margin-top:10px;display:flex;flex-direction:column;gap:8px' }, h('p', { style: 'font-size:13px' }, '☁️ ' + cloudTxt));
  if (cloud.mode === 'server') {
    const codeEl = h('b', { style: 'font-size:20px;letter-spacing:.08em;user-select:text;-webkit-user-select:text' }, cloud.code || '…');
    const copy = h('button', { class: 'btn-ghost', onclick: () => { try { navigator.clipboard.writeText(cloud.code); toast('Код скопійовано'); } catch (e) {} } }, 'Копіювати');
    const input = h('input', { placeholder: 'Код з іншого пристрою', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', style: 'flex:1;min-width:0;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card-2);color:var(--ink);font:inherit;font-size:15px;text-transform:uppercase' });
    const msg = h('small', { style: 'color:var(--hot);min-height:1em' });
    const go = h('button', { class: 'act' }, 'Завантажити');
    go.addEventListener('click', async () => {
      if (!input.value.trim()) return deny(go);
      go.textContent = '…';
      const err = await linkCode(input.value);
      go.textContent = 'Завантажити';
      if (err) { msg.textContent = err; deny(go); } else { $('modal').hidden = true; toast('☁️ Готово! Тепер тут твоя гра з кодом ' + cloud.code); }
    });
    syncBox.append(
      h('p', { style: 'font-size:13px' }, 'Хочеш грати й на іншому пристрої? Введи там цей код:'),
      h('div', { style: 'display:flex;gap:8px;align-items:center;justify-content:center' }, codeEl, copy),
      h('div', { style: 'display:flex;gap:8px' }, input, go), msg);
  }
  modal({ emoji: '⚙️', title: 'Налаштування', node: h('div', null,
    row('sound', 'Звуки', 'Гавкіт, монети, фанфари'),
    row('music', 'Музика', 'Тиха мелодія на фоні'),
    row('vib', 'Вібрація', vibNote),
    row('calm', 'Менше руху', 'Без конфеті, тремтіння екрана й анімацій'),
    row('saver', 'Економія батареї', 'Простіша картинка. Вмикається сама, коли заряду менше ніж 20%'),
    syncBox),
    actions: [{ label: 'Готово', primary: true }] });
}
