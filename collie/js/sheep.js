'use strict';
// ================= GOLDEN SHEEP & RUNAWAYS =================
// 4% of them are platinum: a rare one that brings 10⭐.
function catchGold(e, g) { // removes the sheep and returns where it was caught, in scene coordinates
  e.stopPropagation();
  const r = scene.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  g.remove(); if (gold === g) gold = null;
  track('gold'); sfx.gold(); buzz([60, 30, 90]);
  return [x, y];
}
function releaseGold(g) {
  scene.append(g); gold = g; sfx.sparkle();
  setTimeout(() => { g.remove(); if (gold === g) gold = null; }, 4400);
}
function spawnGold() {
  const plat = Math.random() < 0.04;
  const g = h('button', { class: 'gold-sheep' + (plat ? ' plat' : ''), 'aria-label': plat ? 'Платинова вівця' : 'Золота вівця', style: `left:0;top:${rand(24, 120)}px` }, img(plat ? ART.plat : ART.gold));
  g.addEventListener('pointerdown', e => {
    const [x, y] = catchGold(e, g);
    confetti(e.clientX, e.clientY, 60, plat ? ['#e8e8ff', '#c9c9e8', '#ffffff'] : ['#ffd23f', '#ffb400', '#fff3c4']);
    if (plat) { addStars(10); quake(); floatText(x, y, '+10⭐', 'big'); celebrate('⭐ Платинова вівця! +10 зірок', 'fanfare'); return; }
    addStars(1);
    if (Math.random() < 0.5) { const v = incomeFor(120); earn(v); floatText(x, y, '+' + money(v), 'big'); toast(`✨ Золота вівця: ${money(v)}, +1 зірка`); }
    else { addBoost(7, 30, 'Золото'); floatText(x, y, 'у 7 разів більше!', 'big'); toast('✨ Золота вівця: 30 секунд Ферма заробляє у 7 разів більше, +1 зірка'); }
  });
  releaseGold(g);
}
// Gold sheep in the other worlds: pays two minutes of that world's income (or a few levels' worth when idle).
function spawnLayerGold(k) {
  const g = h('button', { class: 'gold-sheep', 'aria-label': 'Золота вівця', style: `left:0;top:${rand(24, 120)}px` }, img(ART.gold));
  g.addEventListener('pointerdown', e => {
    const [x, y] = catchGold(e, g), L = LD[k].st();
    if (!L) return;
    confetti(e.clientX, e.clientY, 60, ['#ffd23f', '#ffb400', '#fff3c4']);
    const v = Math.max(ladd(lPerSec(k), 0) + Math.log10(120), L.biz[0].lvl ? lUpgAt(k, 0).lc - 1 : 0);
    lEarn(k, v); addStars(1);
    floatText(x, y, '+' + money(v), 'big'); toast(`✨ Золота вівця: ${money(v)}, +1 зірка`);
  });
  releaseGold(g);
}
function spawnEscape() {
  escape = { until: now() + 6000, got: 0, total: 3, els: [] };
  scene.classList.add('escape');
  const w = scene.clientWidth;
  for (let k = 0; k < 3; k++) {
    const el = h('button', { class: 'runaway', 'aria-label': 'Вівця-втікачка', style: `left:${Math.round(w * (0.08 + k * 0.3) + rand(0, w * 0.12))}px;top:${Math.round(rand(50, 140))}px;animation-delay:${-k * 0.17}s` }, img(ART.sheep));
    el.addEventListener('pointerdown', e => { e.stopPropagation(); herd(el); });
    scene.append(el); escape.els.push(el);
  }
  const bar = h('div', { class: 'esc-bar' }, h('i')), lab = h('div', { class: 'esc-l' }, 'Вівці тікають! Проведи по них пальцем');
  scene.append(bar, lab); escape.bar = bar; escape.lab = lab;
  sfx.alarm(); buzz([30, 50, 30]);
}
function herdAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const sh = el && el.closest && el.closest('.runaway');
  if (sh) herd(sh);
}
function herd(el) {
  if (!escape || el.classList.contains('herded')) return;
  el.classList.add('herded'); escape.got++;
  sfx.coin(); buzz(15);
  if (escape.got >= escape.total) endEscape();
}
function endEscape() {
  if (!escape) return;
  const { got, total } = escape;
  escape.els.forEach(el => { if (!el.classList.contains('herded')) el.classList.add('gone'); });
  const old = escape; escape = null;
  setTimeout(() => { old.els.forEach(el => el.remove()); old.bar.remove(); old.lab.remove(); }, 500);
  scene.classList.remove('escape');
  if (got === total) {
    const v = incomeFor(60 * rewardMult()); earn(v); track('herd');
    sfx.milestone(); buzz([30, 40, 60]);
    const r = scene.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + 60, 50);
    toast(`🐑 Усі вдома! +${money(v)}`);
  } else if (got) { const v = incomeFor(15 * got * rewardMult()); earn(v); toast(`🐑 Повернулось ${got} з ${total}: +${money(v)}`); }
  else toast('🐑 Вівці втекли. Наступного разу пощастить!');
  nextEscape = now() + rand(150, 300) * 1000;
}
