'use strict';
// ================= LOOP & EVENTS =================
let last = performance.now(), lastEv = 0;
// One bad frame must never stop the game: errors are logged and the loop goes on.
// Battery: full 60 fps only while something moves (input in the last 4 s, confetti, frenzy, a chase or race).
// Otherwise the loop runs on a timer at 10 fps, 5 fps after 8 s idle (saver: 20 fps active, 4 fps idle) and stops while the page is hidden.
// Income is time-based, so the frame rate never changes the economy.
const IDLE_MS = 4000;
let loopRaf = 0, loopT = 0, idleCls = false;
function frame(t) {
  loopRaf = 0; loopT = 0;
  try { frameBody(typeof t === 'number' ? t : performance.now()); } catch (e) { console.error(e); }
  schedule();
}
function schedule() {
  if (loopRaf || loopT || document.hidden) return;
  const tp = performance.now(), act = tp - lastInput < IDLE_MS || parts.length > 0 || now() < frenzyUntil || !!escape || (race && race.state === 'run') || (brk && brk.state === 'run');
  const idle = tp - lastInput > 8000;
  if (idle !== idleCls) { idleCls = idle; document.body.classList.toggle('idle', idle); }
  if (act && !saverOn()) loopRaf = requestAnimationFrame(frame);
  else loopT = setTimeout(frame, act ? 50 : saverOn() ? 250 : idle ? 200 : 100);
}
function wake() { lastInput = performance.now(); if (loopT) { clearTimeout(loopT); loopT = 0; schedule(); } }
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) addEventListener(ev, wake, { passive: true, capture: true });
try {
  if (navigator.getBattery) navigator.getBattery().then(b => {
    const upd = () => { const v = !b.charging && b.level <= 0.2; if (v !== batLow) { batLow = v; saveSettings(); if (v) toast('🔋 Заряд нижче 20% — вмикаю економію батареї'); } };
    upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd);
  }).catch(() => {});
} catch (e) {}
// The combo meter: DOM writes only when a value changes (it sits at 0 most of the time).
let heatPct = -1, heatHid = null;
function heatUi(pct, label, hid) {
  if (pct !== heatPct) { heatPct = pct; setW($('heatFill'), pct + '%'); }
  setText($('heatL'), label);
  if (hid !== heatHid) { heatHid = hid; $('heatW').hidden = hid; }
}
function frameBody(t) {
  frameN++; inFrame = true;
  try { frameStep(t); } finally { inFrame = false; }
}
function frameStep(t) {
  const dt = Math.min((t - last) / 1000, 1); last = t;
  tick(dt); evTick(dt); LAYERS.forEach(k => lTick(k, dt)); autoRun(dt); ecoTick(dt); wiTick(dt); starTick(dt); impTick(dt);
  if (frameN % 15 === 0) impUi();
  const tn = now();
  // Combo meter cools down when the player stops tapping.
  if (tn >= frenzyUntil) {
    if (scene.classList.contains('frenzy')) scene.classList.remove('frenzy');
    if (tn - lastTap > 500) heat = Math.max(0, heat - 0.3 * dt);
    heatUi(heat * 100, heat > 0.02 ? `Азарт ${Math.floor(heat * 100)}%` : '', heat <= 0.02);
  } else {
    heatUi((frenzyUntil - tn) / 100, `АЗАРТ ×5 · ${Math.ceil((frenzyUntil - tn) / 1000)} с`, false);
  }
  // Auto-taps: the whistle treat (8/s for a minute) and the tennis cannon toy (2/s, always).
  const autoRate = (tn < autoUntil ? 8 : 0) + 2 * tl('cannon');
  if (autoRate && !document.hidden) {
    autoAcc = Math.min(autoAcc + dt * autoRate, 20);
    while (autoAcc >= 1) { autoAcc--; doTap({ auto: true }); }
  }
  // Rhythm ring shrinks onto the dog once per beat.
  if (S.stats.taps >= 40 && !SET.calm && tn - lastTap < 2500) {
    const p = beatPhase(), a = 0.5 - 0.5 * Math.cos(p * 2 * Math.PI);
    beatEl.style.opacity = (0.12 + 0.4 * a).toFixed(2);
    beatEl.style.transform = `scale(${(1.7 - 0.7 * p).toFixed(3)})`;
    beatOn = true;
  } else if (beatOn) { beatEl.style.opacity = '0'; beatOn = false; }
  if (escape) {
    const left = (escape.until - tn) / 6000;
    setW(escape.bar.firstChild, Math.max(0, left * 100) + '%');
    if (left <= 0) endEscape();
  }
  if (tn > mkNextTick) mkTick(tn);
  if (tn - lastEv > 250) { lastEv = tn; events(tn); }
  refresh();
  drawFx(dt);
}
function events(tn) {
  if (autoUntil && tn > autoUntil) { autoUntil = 0; renderEvents(); }
  if (ensureEv()) { if (world === 'ev') { switchWorld('main'); toast('🎉 Подія завершилась — у світі вже нова!'); } else updateSceneBtns(); }
  mkEvents(tn);
  // A chapter never lands right on top of another modal: it waits ~4 s after the last one closes.
  if (document.hidden || !$('modal').hidden) { storyAt = tn + 2500; return; }
  if (leagueFor(S.medalsEarned) > (S.league || 0)) return checkLeague();
  storyCheck(tn);
  if (world === 'main') {
    if (!gold && !escape && tn > nextGold) { spawnGold(); nextGold = tn + rand(60, 180) * 1000 / goldFreq(); }
    if (!escape && !gold && tn > nextEscape && S.stats.taps > 20 && !(brk && brk.state === 'run')) spawnEscape();
    if (race) {
      if (race.state === 'run' && gotOf(race) >= race.target) endRace(true);
      else if (tn > race.until) endRace(false);
    } else if (!brk && tn > raceCooldown && tn - lastBuyAt > 150000 && S.biz[1].lvl) offerRace();
    if (brk) {
      if (brk.state === 'offer' && tn > brk.until) endBreak(null);
      else if (brk.state === 'run') {
        if (brk.type === 'hunt' && gotOf(brk) >= brk.target) endBreak(true);
        else if (tn > brk.until) endBreak(false);
        else if (brk.type === 'rain' && tn > brk.next) { spawnGold('rain'); brk.next = tn + 800; }
      }
    } else if (!race && tn > brkCooldown && S.biz[2].lvl && (brkWall() > 240 || tn > brkForceAt)) offerBreak();
  } else if (isLayer(world) && world !== 'ev' && LD[world].st() && !gold && tn > nextGold) { spawnLayerGold(world); nextGold = tn + rand(60, 180) * 1000 / goldFreq(); }
  autoReport(); dayGrowth();
  let ordersChanged = false;
  S.orders.forEach((o, k) => { if (!o && tn >= S.orderAt[k]) { S.orders[k] = newOrder(); ordersChanged = true; } });
  if (ordersChanged) renderOrders();
  if (S.boosts.some(b => b.until <= tn)) renderEvents();
  const d = S.daily; ensureDaily(); ensureWeek();
  if (d !== S.daily && tab === 'goals') renderList();
  checkAch();
}
