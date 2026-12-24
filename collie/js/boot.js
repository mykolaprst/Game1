'use strict';
// ================= BOOT =================
saveSettings();
ensureDaily();
if (evUnlocked()) ensureEv();
updatePhase(); renderTabs(); renderSeg(); renderList(); renderEvents();
$('tapHint').hidden = S.stats.taps > 30;
catchUp((now() - (S.saved || now())) / 1000);
if (S.mig) showMigration();
else if (S.migrated === 1) {
  S.migrated = 2; save();
  modal({ emoji: '🎉', title: 'Колі Тайкун 2.0', text: 'Нове: Азарт, ритм, золоті вівці, втікачі, замовлення, скриня дня й серії, досягнення, нові світи, звук і вібрація. Баланс оновлено — вартість старих покращень повернуто грошима.', actions: [{ label: 'Гав, поїхали!', primary: true, on: showBasket }] });
} else if (!S.stats.taps && !has(S.run)) {
  modal({ emoji: '🐾', title: 'Колі Тайкун', text: 'Тапай по колі, щоб гнати овець і заробляти гривні. Тапай швидко — розпалиш <b>Азарт</b>. Лови <b>золотих овець</b>, виконуй замовлення, наймай собак-менеджерів і будуй пастушу імперію!', actions: [{ label: 'Гав, поїхали!', primary: true }] });
} else showBasket();
updateSceneBtns();
$('pantryBtn').addEventListener('pointerdown', e => e.stopPropagation());
$('pantryBtn').onclick = openPantry;
$('impBtn').addEventListener('pointerdown', e => e.stopPropagation());
$('impBtn').onclick = fireImp;
save();
schedule();
cloudInit();
// Installable app when served from its own site (not inside the Claude viewer).
if ('serviceWorker' in navigator && !window.claude && /^https:$|^http:$/.test(location.protocol) && !/claude/.test(location.hostname) && document.querySelector('link[rel=manifest]')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
