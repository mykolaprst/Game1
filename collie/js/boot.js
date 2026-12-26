'use strict';
// ================= BOOT =================
saveSettings();
ensureDaily();
if (evUnlocked()) ensureEv();
updatePhase(); renderTabs(); renderSeg(); renderList(); renderEvents();
$('tapHint').hidden = S.stats.taps > 30;
if (S.migrated === 1) S.migrated = 2;
catchUp((now() - (S.saved || now())) / 1000);
if (S.mig) showMigration();
else if (!S.stats.taps && !has(S.run)) {
  modal({ emoji: '🐾', title: 'Колі Тайкун', text: 'Ти бордер-колі К’юті Патуті. У тебе одна вівця. У Доберманів увесь світ.<br><b>Тисни на собаку, заробляй і забери його!</b>', actions: [{ label: 'Гав, поїхали!', primary: true }] });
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
