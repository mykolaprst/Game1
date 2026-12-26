'use strict';
// ================= SAVE (device + cloud) =================
function save() {
  S.saved = now(); store.set(SAVE, S);
  const d = dayNum(); if (store.get(SAVE + '-day') !== d) { backup(); store.set(SAVE + '-day', d); }
}
// A spare copy of the save, kept before anything replaces it (cloud adopt, reset) and once a day.
function backup() { try { localStorage.setItem(SAVE + '.bak', JSON.stringify(S)); } catch (e) {} }
// Two cloud backends: the game's own server (Netlify, sync code) or, inside the Claude viewer, the artifact database.
const SYNC_KEY = 'collie-sync-code';
const cloud = { st: 'local', mode: null, ref: null, code: store.get(SYNC_KEY), ready: false, writing: false, last: '' };
function setCloud(st) {
  // Status rides on the settings button as a dot, so the header stays one row on phones.
  cloud.st = st; const b = $('setBtn'); b.dataset.cloud = st;
  b.title = { local: 'Налаштування', connecting: 'Налаштування. Шукаю збережений прогрес', waiting: 'Налаштування. Немає зв’язку з сервером', ok: 'Налаштування. Прогрес збережено в інтернеті', error: 'Налаштування. Прогрес лише на цьому пристрої' }[st];
}
// A newer reset wins; otherwise more lifetime earnings win (they only ever grow; the basket waiting to be collected counts too).
// A save written by an older game version has to lead by ×10: it must not roll back a migrated one over small change.
const lifeL = s => ladd(s.total, s.pending);
const isNewer = (r, v = r && r.v) => !!r && ((r.resetAt || 0) > (S.resetAt || 0)
  || ((r.resetAt || 0) === (S.resetAt || 0) && lifeL(r) > lifeL(S) + (v < S.v ? 1 : 4.3e-5)));
function considerRemote(saveDoc) {
  if (!saveDoc || typeof saveDoc.json !== 'string') return false;
  try {
    const v = JSON.parse(saveDoc.json).v || 2, remote = normalize(JSON.parse(saveDoc.json));
    if (!isNewer(remote, v)) return false;
    if (v < 4) keepPre5(saveDoc.json);
    adopt(remote); return true;
  } catch (e) { return false; }
}
async function cloudInit() {
  const c = window.claude;
  if (c && typeof c.use === 'function') return artifactInit(c);
  if (/^https?:$/.test(location.protocol)) return serverInit();
}
async function artifactInit(c) {
  setCloud('connecting');
  let db = null, user = null, uid = null;
  try { [db, user] = await Promise.all([c.use('db'), c.use('user')]); } catch (e) {}
  if (!db || !user) return setCloud('local');
  try { uid = await user.id(); } catch (e) {}
  if (!uid) return setCloud('local');
  try { cloud.ref = db.doc('data/users/' + uid + '/save'); } catch (e) { return setCloud('error'); }
  cloud.mode = 'artifact';
  const timer = setTimeout(() => { if (!cloud.ready) setCloud('waiting'); }, 10000);
  cloud.ref.onSnapshot(snap => {
    if (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites)) return;
    clearTimeout(timer);
    if (snap.exists) considerRemote(snap.data());
    const first = !cloud.ready; cloud.ready = true; setCloud('ok');
    if (first) cloudSave();
  }, () => { clearTimeout(timer); setCloud('error'); });
}
async function api(method, path, body, code) {
  const r = await fetch('api/' + path, {
    method, keepalive: method === 'PUT' && body && body.length < 60000,
    headers: Object.assign({ 'content-type': 'application/json' }, code ? { 'x-sync-code': code } : {}),
    body
  });
  let data = null; try { data = await r.json(); } catch (e) {}
  return { status: r.status, data };
}
let serverRetry = null;
async function serverInit() {
  clearTimeout(serverRetry);
  cloud.mode = 'server'; setCloud('connecting');
  try {
    if (!cloud.code) {
      const r = await api('POST', 'new');
      if (r.status !== 200 || !r.data || !r.data.code) throw new Error('new');
      cloud.code = r.data.code; store.set(SYNC_KEY, cloud.code);
    }
    const r = await api('GET', 'save', null, cloud.code);
    if (r.status === 404) { cloud.code = null; store.set(SYNC_KEY, null); return serverInit(); }
    if (r.status !== 200) throw new Error('get');
    considerRemote(r.data && r.data.save);
    cloud.ready = true; setCloud('ok'); cloudSave();
  } catch (e) {
    setCloud('error');
    serverRetry = setTimeout(serverInit, 60000);
  }
}
// Switch this device to another device's sync code: load that save, then keep saving there.
async function linkCode(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})(.{4})$/, '$1-$2-$3');
  if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return 'У коді має бути 12 символів, наприклад ABCD-EFGH-JKLM';
  let r;
  try { r = await api('GET', 'save', null, code); } catch (e) { return 'Немає зв’язку з сервером'; }
  if (r.status === 404 || r.status === 400) return 'Такого коду не знайдено';
  if (r.status !== 200) return 'Сервер не відповів, спробуй пізніше';
  const doc = r.data && r.data.save;
  let remote = null;
  try { remote = doc && readSave(doc.json); } catch (e) {}
  cloud.code = code; store.set(SYNC_KEY, code); cloud.ready = true; cloud.last = '';
  if (remote) adopt(remote); else cloudSave();
  setCloud('ok');
  return '';
}
function adopt(remote) {
  backup();
  S = remote; heat = 0; frenzyUntil = 0;
  // The new save may not have the world the player is looking at; go back to the farm.
  if (world !== 'main') { world = 'main'; delete scene.dataset.world; dogEl.firstChild.src = ART.hero; }
  const away = (now() - (S.saved || now())) / 1000;
  catchUp(away); save();
  updatePhase(); renderTabs(); renderList(); renderEvents();
  toast('☁️ Завантажено твій новіший прогрес');
  if (S.mig) setTimeout(showMigration, 400); else if (has(S.pending)) setTimeout(showBasket, 400);
}
async function cloudSave() {
  if (!cloud.ready) return;
  if (cloud.writing) { cloud.again = true; return; }
  const json = JSON.stringify(S), cmp = json.replace(/"saved":\d+,?/, '');
  if (cmp === cloud.last) return;
  const doc = { json, total: Math.max(0, lifeL(S)), lt: 1, resetAt: S.resetAt || 0, savedAt: now() };
  cloud.writing = true;
  try {
    if (cloud.mode === 'artifact' && cloud.ref) { await cloud.ref.set(doc); cloud.last = cmp; setCloud('ok'); }
    else if (cloud.mode === 'server' && cloud.code) {
      const r = await api('PUT', 'save', JSON.stringify(doc), cloud.code);
      if (r.status === 200) { cloud.last = cmp; setCloud('ok'); }
      else if (r.status === 409) { considerRemote(r.data && r.data.save); setCloud('ok'); }
      else setCloud('error');
    }
  } catch (e) { setCloud('error'); }
  finally { cloud.writing = false; if (cloud.again) { cloud.again = false; setTimeout(cloudSave, 1500); } }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { save(); cloudSave(); if (AC && AC.state === 'running') AC.suspend().catch(() => {}); }
  else { if (AC && (SET.sound || SET.music)) AC.resume().catch(() => {}); catchUp((now() - S.saved) / 1000); save(); last = performance.now(); refresh(true); showBasket(); lastInput = performance.now(); schedule(); }
});
window.addEventListener('pagehide', () => { save(); cloudSave(); });
setInterval(() => { if (!document.hidden) save(); }, 5000); // a hidden tab stands still: its time is paid on return
setInterval(() => { if (!document.hidden) cloudSave(); }, 45000);
$('till').onclick = () => { // how to read the big numbers, and the switch to powers of ten
  sfx.tick();
  modal({ emoji: '💰', title: 'Як читати великі числа', text: `У тебе <b>${money(S.money)}</b>.<br>Після тисяч, мільйонів, мільярдів і трильйонів назви скорочено: квдрлн, квінтлн, секстлн… Далі назви закінчуються, і гра ставить літери: aa, ab, ac… Кожна наступна назва або пара літер у <b>1000 разів</b> більша за попередню.`,
    actions: [{ label: SET.sci ? 'Показувати назви' : 'Показувати 1,23×10⁴⁵', on: () => { SET.sci = !SET.sci; saveSettings(); refresh(true); renderList(); } }, { label: 'Зрозуміло', primary: true }] });
};
$('medalChip').onclick = () => setTab('glory');
$('starChip').onclick = openStars;
$('setBtn').onclick = openSettings;
document.addEventListener('pointerdown', () => { if (SET.sound || SET.music) audio(); }, { once: true });
