'use strict';
// ================= TAP, COMBO, RHYTHM =================
const scene = $('scene'), dogEl = $('dog'), beatEl = $('beat');
const BEAT = 1000;
const beatPhase = () => (performance.now() % BEAT) / BEAT;
function floatText(x, y, text, cls) {
  const f = h('div', { class: 'float' + (cls ? ' ' + cls : ''), style: `left:${x}px;top:${y}px` }, text);
  scene.append(f); setTimeout(() => f.remove(), 900);
  const all = scene.querySelectorAll('.float'); if (all.length > 14) all[0].remove();
}
// Shrinks the big money line until it fits next to the chips (only when its length changes).
function fitMoney() {
  const me = $('money'); me.style.fontSize = '';
  let sz = parseFloat(getComputedStyle(me).fontSize);
  while (me.scrollWidth > me.clientWidth + 1 && sz > 15) { sz -= 1.5; me.style.fontSize = sz + 'px'; }
}
addEventListener('resize', () => fitMoney());
// Scene and dog rects, cached: reading them every tap forced a layout. Dropped on resize, scroll,
// world switch and whenever the header, world bar or scene change size (which moves the scene).
let sceneR = null, dogR = null;
const dropRects = () => { sceneR = dogR = null; };
const sceneRect = () => sceneR || (sceneR = scene.getBoundingClientRect());
const dogRect = () => dogR || (dogR = dogEl.getBoundingClientRect());
addEventListener('resize', dropRects); addEventListener('scroll', dropRects, { passive: true });
if (window.ResizeObserver) { const ro = new ResizeObserver(dropRects); [document.querySelector('header.top'), $('worlds'), scene].forEach(el => el && ro.observe(el)); }
function doTap(e) {
  const t = now(), auto = !!e.auto;
  if (!auto) {
    const gap = t - lastTap; lastTap = t;
    if (t >= frenzyUntil) {
      heat = Math.min(1, heat + (gap < 400 ? 0.04 : 0.012));
      if (heat >= 1) startFrenzy();
    }
  }
  const ev = isLayer(world) && LD[world].st() ? world : null;
  let v = ev ? lTapBase(ev) : tapBase();
  if (t < frenzyUntil) v += Math.log10(5);
  let rhythm = false;
  if (!auto && S.stats.taps >= 40) { const p = beatPhase(); if (p > 0.86 || p < 0.08) { rhythm = true; v += L3; } }
  const crit = !auto && Math.random() < CRIT_P;
  if (crit) v += Math.log10(CRIT_X);
  if (ev) lEarn(ev, v); else earn(v);
  if (!auto) { track('taps'); if (rhythm) track('rhythm'); }
  if (auto) {
    // Auto-taps only show a number now and then: none on the Imperia screen, while idle or in battery saver.
    if (t - autoSq > 600 && world !== 'emp' && !saverOn() && !document.body.classList.contains('idle')) {
      autoSq = t;
      const r = sceneRect(), d = dogRect(), x = d.left + d.width * rand(0.3, 0.7) - r.left, y = d.top + d.height * rand(0.2, 0.5) - r.top - 20;
      floatText(x, y, '+' + (ev ? lMoney(ev, v) : money(v)), ''); dogEl.classList.add('squish'); setTimeout(() => dogEl.classList.remove('squish'), 60);
    }
    return;
  }
  const label = ev ? lMoney(ev, v) : money(v), r = sceneRect(), x = e.clientX - r.left, y = e.clientY - r.top - 20;
  if (crit) { const sec = ev ? 0 : pw(v - perSec()); floatText(x, y - 24, `КРИТ ×${CRIT_X}! +${label}${sec >= 1 ? ` · ${num(sec)} с доходу` : ''}`, 'gold'); buzz([12, 30, 12]); }
  else floatText(x, y, (rhythm ? 'Ритм! ' : '') + '+' + label, rhythm ? 'gold' : '');
  sfx.tap(t < frenzyUntil ? 1 : heat, rhythm);
  buzz(rhythm ? [10, 25, 14] : 8);
  if (rhythm) { beatEl.classList.add('hit'); setTimeout(() => beatEl.classList.remove('hit'), 120); }
  dogEl.classList.add('squish'); setTimeout(() => dogEl.classList.remove('squish'), 70);
  replay($('money'), 'bump');
  if (Math.random() < 0.35) {
    const sh = img(ART.sheep, 'sheep'); sh.style.cssText = `left:-40px;bottom:${6 + Math.random() * 40}px;animation-duration:${1.2 + Math.random() * 0.8}s`;
    scene.append(sh); setTimeout(() => sh.remove(), 2100);
  }
  if (S.stats.taps % 25 === 0) { const b = h('div', { class: 'bark' }, 'Гав!'); scene.append(b); setTimeout(() => b.remove(), 900); sfx.bark(); }
  if (S.stats.taps === 40) toast('🥁 Тапай, коли кільце стискається до собаки, — ритм дає ×3!');
  if (!ev && Math.random() < 1 / 200) bone(x, y);
  { const th = $('tapHint'), hid = S.stats.taps > 30; if (th.hidden !== hid) th.hidden = hid; }
}
// ===== ⚡ Імпульс: the impulsive part of the growth model =====
// Between impulses the farm's log T grows smoothly (dT/dt = g, slowing near a wall). At moments t_k the state jumps:
// ΔT(t_k) = I(T). The charge q fills in IMP_T seconds while growth flows, and up to 3× faster when it stalls
// (σ = 1 − g_short / g_long): an impulsive control that answers a wall with a kick, without moving the wall.
// The kick is state, not a multiplier: every open world gets 2–6 minutes of its income (2 + 4·σ̄), plus 1⭐.
// v4.13: σ is smoothed (EMA of the log-growth rate over ~1 and ~10 minutes) and held at 0 for 2 minutes after a
// reset. Charge times are random (Gamma(3), mean 1) — a variable-interval schedule with the same mean rhythm.
// 3% of impulses are a jackpot ×5. The kick is measured in income: κ = ΔT / (g·m); its running mean scales m down,
// so one impulse never moves the farm's log by more than ~m minutes of its own growth (bounded in T, not just money).
const IMP_T = 300, IMP_MIN = 2, IMP_SIG = 4, IMP_SAMPLE = 10, IMP_JP = 0.03, IMP_JPX = 5, IMP_HOLD = 120;
let impPrev = null, eS = 0, eL = 0, impAt = 0, impSig = 0, impHoldTo = 0, impRes = -1, telAt = 0;
const gamma3 = () => -Math.log((1 - Math.random()) * (1 - Math.random()) * (1 - Math.random())) / 3;
function impSample(t) {
  if (S.resets !== impRes) { impRes = S.resets; impPrev = null; eS = eL = 0; impHoldTo = t + IMP_HOLD * 1000; }
  const v = incL('main');
  if (impPrev) {
    const d = (v - impPrev.v) / Math.max(1, (t - impPrev.t) / 1000);
    if (d > -1) { eS += (d - eS) * Math.min(1, IMP_SAMPLE / 60); eL += (d - eL) * Math.min(1, IMP_SAMPLE / 600); }
  } else eS = eL = 0;
  impPrev = { t, v };
  impSig = t < impHoldTo ? 0 : impStall();
}
function impStall() {
  if (!(eL > 1e-9)) return eS > 1e-9 ? 0 : (impPrev ? 1 : 0);
  return Math.max(0, Math.min(1, 1 - eS / eL));
}
function telTick(t) {
  if (t - telAt < 60000) return; telAt = t;
  const r2 = x => Math.round(x * 100) / 100, li = k => LD[k] && LD[k].st() ? r2(lPerSec(k)) : 0;
  S.tel.push([Math.round(t / 60000), r2(incL('main')), li('town'), li('fab'), li('port'), li('lab')]);
  if (S.tel.length > 180) S.tel.splice(0, S.tel.length - 180);
}
function impTick(dt, off) {
  const I = S.imp; if (!I) return;
  const t = now();
  if (!off) { telTick(t); if (t - impAt >= IMP_SAMPLE * 1000) { impAt = t; impSample(t); } }
  if (S.resets < 1 && S.stats.taps < 200) return;
  if (I.q >= 1) return;
  const sg = off ? 0 : impSig, dq = dt / (IMP_T * (I.r || 1)) * (1 + 2 * sg);
  I.sig = I.q > 0 ? (I.sig * I.q + sg * dq) / (I.q + dq) : sg;
  I.q = Math.min(1, I.q + dq);
}
// Running mean of κ (how many minutes of growth one minute of income turns into). Only damps, never boosts.
const impKappa = () => { const L = (S.imp && S.imp.log) || []; if (L.length < 3) return 1; return L.reduce((a, x) => a + x.k, 0) / L.length; };
const impMin = () => (IMP_MIN + IMP_SIG * Math.min(1, (S.imp && S.imp.sig) || 0)) / Math.max(1, impKappa());
function fireImp() {
  const I = S.imp; if (!I || I.q < 1) return;
  const jp = Math.random() < IMP_JP, m = impMin() * (jp ? IMP_JPX : 1), l = Math.log10(60 * m), before = incL('main');
  const gMin = Math.max(eL, 1e-6) * 60; // the farm's own log-growth per minute
  earn(perSec() + l);
  LAYERS.forEach(k => { if (LD[k].st()) lEarn(k, lPerSec(k) + l); });
  I.q = 0; I.n++; const sig = I.sig; I.sig = 0; I.r = Math.max(0.25, gamma3());
  if (!offlineCalc) setTimeout(() => {
    const dT = incL('main') - before;
    if (eL > 1e-6 && isFinite(dT) && dT >= 0) { I.log.push({ k: Math.min(20, dT / (gMin * m)), dT: Math.round(dT * 100) / 100, m: Math.round(m * 10) / 10 }); if (I.log.length > 20) I.log.shift(); }
  }, 5000);
  burst('main', before, `${jp ? '💥 ДЖЕКПОТ-імпульс ×5' : '⚡ Імпульс'}! Усі світи: +${m.toFixed(1)} хв доходу${sig > 0.3 ? ' · стіна пробиває сильніше' : ''}${starBonus(jp ? 5 : 1)}`, 'fanfare');
  renderList(); save();
}
function impUi() {
  const I = S.imp, b = $('impBtn'), on = !!I && (S.resets >= 1 || S.stats.taps >= 200);
  if (b.hidden !== !on) b.hidden = !on; if (!on) return;
  const full = I.q >= 1; b.classList.toggle('full', full);
  setText($('impL'), full ? `ІМПУЛЬС · +${impMin().toFixed(1)} хв` : `${Math.floor(I.q * 100)}%${impSig > 0.3 ? ' · стіна ×' + (1 + 2 * impSig).toFixed(1) : ''}`);
}
function startFrenzy() {
  frenzyUntil = now() + frenzyMs(); heat = 0; track('frenzy');
  scene.classList.add('frenzy');
  sfx.frenzy(); buzz([40, 30, 40, 30, 80]); quake();
  toast(`🔥 АЗАРТ! Тапи ×5 на ${frenzyMs() / 1000} секунд`);
}
function bone(x, y) {
  track('bones');
  const roll = Math.random();
  sfx.gold(); buzz([30, 30, 60]);
  floatText(x, y - 20, '🦴 Кістка-сюрприз!', 'big');
  if (roll < 0.35) { const v = incomeFor(90); earn(v); toast(`🦴 У кістці був скарб: ${money(v)}`); }
  else if (roll < 0.6) { heat = 1; startFrenzy(); }
  else if (roll < 0.8) { addBoost(3, 20, 'Кістка'); toast('🦴 Прибуток ×3 на 20 секунд!'); }
  else { const k = ['x2', 'warp', 'auto'][Math.floor(Math.random() * 3)]; toast(`🦴 У кістці були ласощі: ${grant({ [k]: 1 })}`); }
}
scene.addEventListener('pointerdown', e => {
  if (e.target.closest('.gold-sheep, .runaway')) return;
  if (escape) { herdAt(e.clientX, e.clientY); return; }
  doTap(e);
});
scene.addEventListener('pointermove', e => {
  if (!escape || !(e.buttons & 1 || e.pointerType === 'touch')) return;
  herdAt(e.clientX, e.clientY);
});
scene.addEventListener('contextmenu', e => e.preventDefault());
