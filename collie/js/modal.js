'use strict';
// ================= MODAL & TOAST =================
function modal({ emoji, title, text, node, actions = [{ label: 'Добре', primary: true }], sticky }) {
  const m = $('modal'); m.innerHTML = '';
  const acts = h('div', { class: 'm-actions' });
  for (const a of actions) acts.append(h('button', { class: a.primary ? 'act' : 'btn-ghost', onclick: () => { m.hidden = true; sfx.tick(); a.on && a.on(); } }, a.label));
  m.append(h('div', { class: 'm-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    emoji ? h('div', { class: 'm-emoji' }, emoji) : null, h('h2', null, title), text ? h('p', { html: text }) : null, node || null, actions.length ? acts : null));
  m.hidden = false;
  m.onclick = e => { if (e.target === m && !sticky) m.hidden = true; };
}
let toastT = null;
// A priority toast (a rank change in the Rada) is not replaced by ordinary ones; they wait their turn.
let toastHold = 0;
function toast(msg, on, ms, prio) {
  const tp = performance.now();
  if (!prio && tp < toastHold) { setTimeout(() => toast(msg, on, ms), toastHold - tp + 60); return; }
  if (prio) toastHold = tp + (ms || 3600);
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = h('div', { class: 'toast' + (on ? ' tap' : ''), role: 'status' }, msg); document.body.append(t);
  if (on) t.addEventListener('click', () => { t.remove(); sfx.tick(); on(); });
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), ms || (on ? 3600 : 2600));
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
  const vibNote = navigator.vibrate ? 'Легка вібрація на тапах і нагородах' : 'Цей браузер не підтримує вібрацію (iPhone)';
  const cloudTxt = { local: 'Прогрес зберігається тільки на цьому пристрої', connecting: 'Підключаю хмару…', waiting: 'Хмара поки не відповідає — грай, збережу пізніше', ok: 'Прогрес у хмарі ✓', error: 'Хмара недоступна, прогрес на пристрої. Спробую ще.' }[cloud.st];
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
      if (err) { msg.textContent = err; deny(go); } else { $('modal').hidden = true; toast('☁️ Пристрій під’єднано до коду ' + cloud.code); }
    });
    syncBox.append(
      h('p', { style: 'font-size:13px' }, 'Твій код синхронізації. Введи його на іншому пристрої, щоб продовжити гру там:'),
      h('div', { style: 'display:flex;gap:8px;align-items:center;justify-content:center' }, codeEl, copy),
      h('div', { style: 'display:flex;gap:8px' }, input, go), msg);
  }
  modal({ emoji: '⚙️', title: 'Налаштування', node: h('div', null,
    row('sound', 'Звуки', 'Тапи, монети, фанфари'),
    row('music', 'Музика', 'Тиха мелодія на фоні'),
    row('vib', 'Вібрація', vibNote),
    row('calm', 'Менше руху', 'Без конфеті, тряски й анімацій'),
    row('saver', 'Економія батареї', 'Менше кадрів, без декоративних анімацій. Вмикається сама, коли заряд нижче 20%'),
    syncBox),
    actions: [{ label: 'Готово', primary: true }] });
}
