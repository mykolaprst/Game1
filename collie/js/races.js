'use strict';
// ================= RACES =================
function offerRace() {
  const rate = ladd(perSec(), tapBase(0) + Math.log10(4));
  race = { state: 'offer', target: Math.max(Math.log10(200), rate + Math.log10(45)), until: now() + 30000 };
  renderEvents(); sfx.sparkle(); buzz(20);
}
function startRace() {
  if (!race) return;
  race.state = 'run'; race.base = S.total; race.got = ZERO; race.until = now() + 45000;
  sfx.tick(); buzz([20, 40, 20]); renderEvents();
}
function endRace(win) {
  if (win) {
    track('races'); addBoost(2, 180, 'Гонка');
    celebrate('🏁 Гонку виграно! Прибуток ×2 на 3 хвилини', 'fanfare');
  } else if (race && race.state === 'run') toast('🏁 Майже! Наступна гонка скоро.');
  race = null; raceCooldown = now() + rand(240, 420) * 1000; lastBuyAt = now();
  renderEvents();
}

// ================= BREAKTHROUGH (wall detector) =================
// When the next useful purchase is more than ~4 minutes of income away, offer something active to do.
function offerBreak(force) {
  const roll = Math.random(), type = force || (roll < 0.4 ? 'rain' : roll < 0.8 ? 'hunt' : 'gift');
  brk = { type, state: 'offer', until: now() + 45000, caught: 0 };
  if (type === 'hunt') brk.target = Math.max(Math.log10(500), ladd(farmRate(), tapBase(0) + Math.log10(5)) + Math.log10(60));
  renderEvents(); sfx.sparkle(); buzz([20, 40, 20]);
}
function startBreak() {
  if (!brk) return;
  if (brk.type === 'gift') { const txt = grant({ warp: 1, x2: 1 }); celebrate(`🎁 Сусідка принесла ласощі: ${txt}. Відкрий 🎒 на сцені`, 'fanfare'); return endBreak(null); }
  brk.state = 'run';
  if (brk.type === 'rain') { brk.until = now() + 20000; brk.next = 0; }
  else { brk.base = S.total; brk.got = ZERO; brk.until = now() + 90000; }
  sfx.tick(); buzz([20, 40, 20]); renderEvents();
}
function endBreak(win) {
  const b = brk; brk = null; brkCooldown = now() + rand(360, 600) * 1000; brkForceAt = now() + rand(480, 720) * 1000;
  if (b && b.state === 'run') {
    if (b.type === 'rain') celebrate(`🌧️ Дощ скінчився: зловлено ${b.caught} ${plural(b.caught, 'вівцю', 'вівці', 'овець')}!`, 'coins');
    else if (win) { const v = incomeFor(300); earn(v); const txt = grant({ balls: 2, x2: 1 }); celebrate(`📜 Спецзамовлення виконано! +${money(v)} і ${txt}`, 'fanfare'); }
    else toast('📜 Не встигли… наступний прорив скоро');
  }
  renderEvents(); updateSceneBtns();
}
