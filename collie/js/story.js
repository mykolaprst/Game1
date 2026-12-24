'use strict';
// ================= CHRONICLE: the story of Імперія К’юті Патуті =================
// Twelve chapters and a finale. S.story.ch is the last chapter reached (-1 = not started). Each chapter's goal
// is the next chapter's condition. An old save that already meets several jumps to the newest one at once.
const rivOk = () => !!(S.wi && townUnlocked() && S.wi.riv.length && S.wi.me > 0);
const bizOpen = (a, b) => S.biz.slice(a, b).filter(x => x.lvl > 0).length;
const toFarm = t => { if (world !== 'main') switchWorld('main'); if (tab !== t) setTab(t); };
const toEmp = v => { if (!townUnlocked()) return toFarm('glory'); if (world === 'emp') { if (mapView !== v) setETab(v); } else { mapView = v; switchWorld('emp'); } };
const toLayer = k => { if (LD[k] && LD[k].st()) switchWorld(k); else toEmp('mk'); };
const STORY = [
  { n: 'Одна вівця', e: '🐑', t: 'Одна вівця, один бордер-колі й велика мрія. Світом поки правлять інші породи, але все колись починається з пасовища.',
    at: () => S.stats.taps > 30 || S.biz[1].lvl > 0 || S.resets > 0, r: { x2: 1 }, snd: 'milestone',
    g: { t: 'Відкрий 🧀 Сироварню', p: () => bizOpen(1, 4) / 3, s: () => `${bizOpen(1, 4)}/3: ✂️ Стрижка → 🧶 Прядильня → 🧀 Сироварня`, go: () => toFarm('biz') } },
  { n: 'Лист із печаткою', e: '✉️', t: 'Лист від Доберман-Імперії: «Мила ферма. Продай, поки просимо ввічливо». Ти не продаєш.',
    at: () => S.biz[3].lvl > 0, r: { balls: 3 }, snd: 'fanfare',
    g: { t: 'Відкрий 🌍 Колі Глобал', p: () => bizOpen(0, 10) / 10, s: () => `${bizOpen(0, 10)}/10 бізнесів ферми`, go: () => toFarm('biz') } },
  { n: 'Двері Ради', e: '🚪', t: 'Світова рада відповідає: «Фермерів не приймаємо. Приходьте з медалями».',
    at: () => S.biz[9].lvl > 0, r: { balls: 5 }, snd: 'fanfare',
    g: { t: 'Почни нову імперію за 🏅 медалі', p: () => has(claimable()) ? 1 : 0, s: () => has(claimable()) ? `Готово: +${numL(claimable())} 🏅 · вкладка «Слава»` : 'Медалі накопичуються з заробітком · вкладка «Слава»', go: () => toFarm('glory') } },
  { n: 'Не пенсія, а ребрендинг', e: '🏅', t: 'Гроші згоріли, легенда лишилась. Медалі — твоя репутація.',
    at: () => S.resets >= 1, r: { plat: 1 }, snd: 'fanfare',
    g: { t: `Дійди до ліги «${leagueName(TOWN_LEAGUE)}»: там відкриється Містечко`, p: () => Math.max(0, Math.min(1, S.medalsEarned / leagueAt(TOWN_LEAGUE))),
      s: () => `Зараз: ${leagueName(S.league || 0)} · ${Math.min(S.league || 0, TOWN_LEAGUE)}/${TOWN_LEAGUE}`, go: () => toFarm('glory') } },
  { n: 'Шосте крісло', e: '🪑', t: 'Містечко на карті, і Рада нарешті дала тобі крісло. Останнє, шосте, поруч із Коргі.',
    at: () => !!S.town, r: { inf: 5 }, snd: 'newWorld',
    g: { t: 'Стань #5 у Світовій раді', p: () => { if (!rivOk()) return 0; const B = wiBoard(); return Math.min(1, S.wi.me / Math.max(1, B[4].v)); },
      s: () => rivOk() ? `Зараз #${wiRank()} з 6 · Імперія → 🌍 Світ` : 'Набирай 🌍 світовий вплив · Імперія → 🌍 Світ', go: () => toEmp('world') } },
  { n: 'Коргі позаду', e: '🫖', t: 'Коргі оголосили жалобу з чаюванням. Кожен суперник позаду — усі твої світи ×1,5. Ось навіщо Рада.',
    at: () => rivOk() && wiRank() <= 5, r: { inf: 5 }, snd: 'overtake',
    g: { t: 'Відкрий 🏦 Олігархат', p: () => 0, s: () => 'Імперія → 🏦 Олігархат', go: () => toEmp('olig') } },
  { n: 'Своя еліта', e: '🎩', t: 'Доберман-Імперію тримають генерали й офшори. Тепер у тебе свої.',
    at: () => ecoOn(), r: { cap: 1 }, snd: 'era',
    g: { t: 'Відкрий ⚓ Порт', p: () => S.fab ? S.fab.biz.filter(b => b.lvl > 0).length / 5 : 0,
      s: () => S.fab ? `Фабрика: ${S.fab.biz.filter(b => b.lvl > 0).length}/5 бізнесів, останній відкриває Порт` : 'Спершу відкрий Фабрику: Містечко → Експортний дім', go: () => toLayer(S.fab ? 'fab' : 'town') } },
  { n: 'За море', e: '🚢', t: 'Хаскі-Холдинг роками тримав морські шляхи. Сьогодні з твого Порту вийшов перший корабель. Хаскі виють.',
    at: () => !!S.port, r: { inf: 10 }, snd: 'newWorld',
    g: { t: 'Збери 3 офшори 🏝', p: () => Math.min(1, (S.eco.off || 0) / 3), s: () => `${S.eco.off || 0}/3 · Імперія → 🏦 Олігархат`, go: () => toEmp('olig') } },
  { n: 'Офшорна імперія', e: '🏝', t: 'Три острови, три печатки, жодного зайвого питання. Пуделі вже пишуть скаргу до Ради.',
    at: () => (S.eco.off || 0) >= 3, r: { plat: 1 }, snd: 'fanfare',
    g: { t: 'Відкрий 🧪 Лабораторію', p: () => S.port ? S.port.biz.filter(b => b.lvl > 0).length / 5 : 0,
      s: () => S.port ? `Порт: ${S.port.biz.filter(b => b.lvl > 0).length}/5 бізнесів, останній відкриває Лабораторію` : 'Спершу відкрий Порт', go: () => toLayer(S.port ? 'port' : 'fab') } },
  { n: 'Патенти Пуделів', e: '🧪', t: 'Пудель-Корпорація запатентувала навіть кучері. Твоя відповідь — дослідження без кінця.',
    at: () => !!S.lab, r: { inf: 15 }, snd: 'newWorld',
    g: { t: 'Виграй сезон Ради й отримай корону 👑', p: () => rivOk() ? (6 - wiRank()) / 5 : 0, s: () => rivOk() ? `Зараз #${wiRank()} з 6 · сезон закінчується опівночі` : 'Імперія → 🌍 Світ', go: () => toEmp('world') } },
  { n: 'Корона', e: '👑', t: 'Рада вперше віддала корону колі. Доберман-Імперія мовчить — найгучніше, що вона робила.',
    at: () => S.wi.crowns >= 1, r: { balls: 10 }, snd: 'crown',
    g: { t: 'Збери 3 корони 👑', p: () => Math.min(1, S.wi.crowns / 3), s: () => `${S.wi.crowns}/3 · щодня новий сезон`, go: () => toEmp('world') } },
  { n: 'Три корони', e: '👑', t: 'Суперники вже не сміються, вони рахують.',
    at: () => S.wi.crowns >= 3, r: { plat: 2 }, snd: 'crown',
    g: { t: 'Велика Отара: 👑7 · 🏝10 · Ліга легенд', p: () => (Math.min(1, S.wi.crowns / 7) + Math.min(1, (S.eco.off || 0) / 10) + Math.min(1, (S.league || 0) / 6)) / 3,
      s: () => `👑 ${Math.min(S.wi.crowns, 7)}/7 · 🏝 ${Math.min(S.eco.off || 0, 10)}/10 · ${(S.league || 0) >= 6 ? '✓ ' : ''}${leagueName(Math.min(S.league || 0, 6))}`, go: () => toEmp('world') } },
  { n: 'Велика Отара', e: '🌟', fin: 1, t: 'Рада зібралась востаннє й проголосувала одноголосно. Навіть Такса-Трест. Відтепер світ — одна велика отара, і пасеш її ти.',
    at: () => S.wi.crowns >= 7 && (S.eco.off || 0) >= 10 && (S.league || 0) >= 6, r: { inf: 25 }, snd: 'crown' }
];
const chNum = i => STORY[i].fin ? '★' : String(i + 1);
// Story rewards: grant() covers treats, balls and platinum; ⭐ and a start of 💼 capital are added here.
function storyGive(r) {
  const out = [];
  const g = {}; for (const k of ['x2', 'balls', 'plat']) if (r[k]) g[k] = r[k];
  if (Object.keys(g).length) out.push(grant(g));
  if (r.inf) { S.mk.inf += r.inf; S.mk.earned += r.inf; out.push(`+${r.inf}⭐`); }
  if (r.cap) { const c = Math.max(Math.log10(1000), (ecoOn() ? capRateL() : 0) + Math.log10(600)); S.eco.cap = ladd(S.eco.cap, c); out.push(capMoney(c)); }
  return out.join(' ');
}
let storyAt = 0;
function storyCheck(tn) {
  if (tn - storyAt < 1500 || tn - lastTap < 1500) return; storyAt = tn;
  const st = S.story; let top = st.ch;
  for (let i = STORY.length - 1; i > st.ch; i--) { let ok = false; try { ok = STORY[i].at(); } catch (e) {} if (ok) { top = i; break; } }
  if (top <= st.ch) return;
  const from = st.ch, sum = {};
  for (let i = from + 1; i <= top; i++) for (const [k, v] of Object.entries(STORY[i].r)) sum[k] = k === 'cap' ? 1 : (sum[k] || 0) + v;
  const gift = storyGive(sum);
  st.ch = top; save();
  const C = STORY[top], skip = top - from - 1;
  // A save that already went far (first look at the chronicle, or several chapters at once) catches up quietly:
  // a tappable toast with the newest chapter and the rewards, no modal over whatever the player is doing.
  if (skip > 0) { toast(`📜 Хроніка: розділ ${chNum(top)} «${C.n}» · ${gift}`, openChronicle, 5000); sfx.magnitude(); storyLive(); return; }
  sfx[C.snd || 'fanfare'](); buzz([30, 40, 60]); if (!SET.calm) confetti(innerWidth / 2, innerHeight * 0.3, 60);
  const nx = C.g ? `<br><br><b>Далі:</b> ${C.g.t}` : '';
  modal({ emoji: C.e, title: `Розділ ${chNum(top)}: «${C.n}»`,
    text: `<i>${C.t}</i><br><br>Нагорода: <b>${gift}</b>${nx}`,
    actions: C.g ? [{ label: 'Пізніше' }, { label: 'До мети →', primary: true, on: () => C.g.go() }] : [{ label: 'Добре', primary: true }] });
  storyLive();
}
// The full chronicle: every chapter reached, the current goal, the ones still ahead as locked lines.
function openChronicle() {
  const ch = S.story.ch, box = h('div', { class: 'chr-list' });
  STORY.forEach((C, i) => {
    if (i <= ch) box.append(h('div', { class: 'chr-it' + (i === ch ? ' cur' : '') }, h('span', { class: 'chr-e' }, C.e),
      h('div', null, h('b', null, `${chNum(i)}. ${C.n}`), h('small', null, C.t))));
    else box.append(h('div', { class: 'chr-it lock' }, h('span', { class: 'chr-e' }, '🔒'), h('div', null, h('b', null, `${chNum(i)}. ${i === ch + 1 ? C.n : '…'}`), h('small', null, i === ch + 1 && STORY[ch] && STORY[ch].g ? 'Мета: ' + STORY[ch].g.t : 'Попереду'))));
  });
  const C = STORY[ch], go = C && C.g ? [{ label: 'Закрити' }, { label: 'До мети →', primary: true, on: () => C.g.go() }] : [{ label: 'Закрити', primary: true }];
  modal({ emoji: null, title: '📜 Хроніка імперії', node: box, actions: go });
  const cur = box.querySelector('.cur'); if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 0);
}
// The compact card at the top of the Imperia screen.
function storyCard(upd) {
  const ch = S.story.ch; if (ch < 0) return null;
  const C = STORY[ch], G = C.g;
  const fill = h('i'), sub = h('small', { class: 'chr-s' });
  const card = h('div', { class: 'chr-card' + (G ? '' : ' fin') },
    h('button', { class: 'chr-head', 'aria-label': 'Відкрити хроніку' }, h('span', { class: 'chr-e' }, C.e),
      h('div', null, h('small', { class: 'chr-k' }, `📜 Хроніка · розділ ${chNum(ch)} з ${STORY.length - 1}`), h('b', null, C.n), h('small', { class: 'chr-t' }, C.t)), h('span', { class: 'chr-more' }, '›')));
  card.firstChild.addEventListener('click', () => { sfx.tick(); openChronicle(); });
  if (G) {
    const go = h('button', { class: 'act sm' }, 'До мети →'); go.addEventListener('click', () => { sfx.tick(); G.go(); });
    card.append(h('div', { class: 'chr-goal' }, h('div', null, h('b', null, '🎯 ' + G.t), sub, h('div', { class: 'gb' }, fill)), go));
    upd.push(() => { let p = 0; try { p = G.p(); } catch (e) {} setW(fill, (Math.max(0, Math.min(1, p)) * 100).toFixed(1) + '%'); try { setText(sub, G.s()); } catch (e) {} });
  }
  return card;
}
// One line on the farm, under the scene and the boosts: the chapter's goal and how far it is.
let storyKey = '';
function renderStoryLine() {
  const el = $('storyLine'), ch = S.story.ch, C = STORY[ch];
  const show = world === 'main' && ch >= 0 && C && !!C.g;
  if (el.hidden === show) el.hidden = !show;
  if (!show) return;
  const key = ch + '';
  if (key !== storyKey) {
    storyKey = key; el.innerHTML = '';
    el.append(h('span', { class: 'ge' }, '📜'), h('div', null, h('b', null, C.g.t), h('small')), h('span', { class: 'eta' }, '›'), h('div', { class: 'gb' }, h('i')));
    el.onclick = () => { sfx.tick(); C.g.go(); };
    el.setAttribute('aria-label', `Розділ ${chNum(ch)}: ${C.n}. Мета: ${C.g.t}`);
  }
  let p = 0; try { p = C.g.p(); } catch (e) {}
  setW(el.querySelector('.gb i'), (Math.max(0, Math.min(1, p)) * 100).toFixed(1) + '%');
  let s = ''; try { s = C.g.s(); } catch (e) {}
  setText(el.querySelector('small'), `Розділ ${chNum(ch)} · ${s}`);
}
function storyLive() { storyKey = ''; renderStoryLine(); if (world === 'emp') mapLive(true); }
let mapView = 'mk';
const olSec = (title, ...kids) => h('div', { class: 'mk-sec' }, h('div', { class: 'sec-h', style: 'margin:0' }, title), ...kids);
const etaTxt = s => !isFinite(s) ? '—' : s < 3600 ? mmss(s * 1000) : durLong(s);
// One screen: what you have, the next big goal, what the agent is doing, the caste ladder and one lever.
function renderOlig(node, upd) {
  const E = S.eco;
  if (!E.on) {
    const go = h('button', { class: 'act' }, '🏦 Відкрити Олігархат');
    go.addEventListener('click', () => { $('modal').hidden = true; startOlig(); });
    node.append(h('div', { class: 'ol-intro' }, img(ART.caste[5], 'ol-hero'), h('b', null, 'Новий рівень гри'),
      h('p', { style: 'margin:0;font-size:13.5px' }, 'Одна валюта, 💼 Капітал. Наймай бордер-колі в касти й збирай на офшори: кожен множить усі світи ×3.'), go));
    return;
  }
  const btn = (label, cls, on, ok) => { const b = h('button', { class: (cls || 'act') + ' sm' }, label); b.addEventListener('click', () => on(b)); if (ok) refsCost(b, ok); return b; };
  const farm = l => mkMoney('main', l) + '/с', pct = x => num(Math.round(x * 100));
  // Balance and the total effect.
  const capB = h('b'), capR = h('small'), mulB = h('b');
  node.append(h('div', { class: 'ol-bal' }, h('div', null, capB, capR), h('div', { class: 'mul' }, mulB, h('small', null, 'усі світи від Олігархату'))));
  upd.push(() => { setText(capB, capMoney(E.cap)); setText(capR, `+${numL(capRateL())} капіталу/с`); setText(mulB, '×' + xN(ecoWL())); });
  // The goal track: the next offshore.
  // The best buy by gain per price, offshore included (-1 = the offshore).
  let bestK = 0, bestS = -Infinity;
  for (const x of capCands()) { const s = Math.log10(x.g) - x.cost; if (s > bestS) { bestS = s; bestK = x.off ? -1 : x.k; } }
  const offBest = bestK === -1;
  const n = E.off, opens = offUnlock(n + 1);
  const barI = h('i'), etaT = h('small'), fromTo = h('small');
  const track = h('div', { class: 'ol-track' });
  for (let i = Math.max(0, n - 2); i < n + 4; i++) track.append(h('span', { class: 'mk-tag' + (i < n ? ' done' : i === n ? ' next' : '') }, `${i < n ? '✓' : i === n ? '🎯' : '🏝'} ${offName(i)}`));
  node.append(h('div', { class: 'ol-goal' },
    h('small', { class: 'ol-k' }, '🎯 Наступна ціль'),
    h('div', { class: 'ol-goal-t' }, img(ART.offshore), h('div', null, h('b', null, `Офшор ${roman(n + 1)}: ${offName(n)}`),
      h('div', { class: 'ol-gives' }, `Усі ${ecoWorlds()} ${plural(ecoWorlds(), 'світ', 'світи', 'світів')} ×3 (разом ×${num(Math.pow(3, ecoWorlds()))})${E.off < OFF_SHN ? ` · ферма ще ×${xN(OFF_SH * autoT('main'))}` : ''} · капітал ×2${opens ? ' · ' + opens : ''} `, offBest ? h('span', { class: 'ol-best' }, 'найвигідніше') : null), fromTo)),
    h('div', { class: 'ol-risk ol-prog' }, barI),
    h('div', { class: 'ol-goal-b' }, etaT, btn(`Купити ${capMoney(offL())}`, null, b => buyOff(b), () => E.cap >= offL())),
    track));
  upd.push(() => {
    const f = incL('main'), have = E.cap, c = offL(), p = Math.min(1, pw(have - c));
    setW(barI, (p * 100).toFixed(1) + '%');
    setText(fromTo, `🏡 Ферма: ${farm(f)} → ${farm(f + OFF_W + (E.off < OFF_SHN ? OFF_SH * autoT('main') : 0))}`);
    setText(etaT, have >= c ? 'Можна купувати!' : `${Math.floor(p * 100)}% · ще ${etaTxt(pw(lsub(c, have) - capRateL()))}`);
  });
  // The upgrade agent: what it is saving for.
  const A = E.ag.up, agT = h('small');
  const agAct = !A.lv ? btn('🤖 Найняти', 'btn-ghost', () => setETab('auto'))
    : btn(A.on ? 'Пауза' : 'Увімкнути', 'btn-ghost', () => { A.on = !A.on; sfx.tick(); save(); openMap(true); });
  node.append(h('div', { class: 'ol-row ol-agent' }, img(ART.agentUp), h('div', null, h('b', null, `🛠️ ${AGENTS.up.n}${A.lv ? ' ' + roman(A.lv) : ''}`)), agT, agAct));
  upd.push(() => {
    if (!A.lv) return setText(agT, 'Сам рахує, що дасть найбільше, і копить на офшор. Наймається у вкладці 🤖 Авто');
    if (!A.on) return setText(agT, 'На паузі');
    const p = capPlan();
    setText(agT, (!p ? '—' : p.buy ? `Купує: ${p.buy.n}` : p.eta <= AG_HORIZON ? `Копить на: ${p.target.n} · ще ${etaTxt(p.eta)}` : `Наступне: ${p.target.n} · ще ${etaTxt(p.eta)}`));
  });
  // The caste ladder.
  const rows = [];
  for (let k = 1; k < 6; k++) {
    const C = CASTES[k];
    if (!casteOpen(k)) {
      rows.push(h('div', { class: 'ol-row locked' }, img(ART.caste[k]), h('div', null, h('b', null, `${C.e} ${C.n}`)),
        h('small', null, `Кожен: +${pct(C.b)}% усім світам і +${num(C.inc)}💼/с. 🔒 Відкриються з офшором ${roman(C.off)} (${offName(C.off - 1)})`), h('span')));
      continue;
    }
    const cnt = h('span', { class: 'ol-cnt' }), sub = h('small'), cost = casteL(k);
    upd.push(() => {
      const cN = casteN(k), f = incL('main'), d = Math.log10((1 + C.b * (cN + 1)) / (1 + C.b * cN));
      setText(cnt, cN ? `${num(cN)} · +${pct(C.b * cN)}%` : '0');
      const nx = (Math.floor(cN / CASTE_MS) + 1) * CASTE_MS;
      sub.textContent = `Кожен: +${pct(C.b)}% усім світам, +${num(C.inc * casteMul(cN))}💼/с · на ${num(nx)} капітал касти ×2 (ще ${num(nx - cN)})`;
      sub.append(h('br'), `🏡 ${farm(f)} → ${farm(f + d)}`);
    });
    rows.push(h('div', { class: 'ol-row' + (k === bestK ? ' best' : '') }, img(ART.caste[k]),
      h('div', null, h('b', null, `${C.e} ${C.n} `), cnt, k === bestK ? h('span', { class: 'ol-best' }, 'найвигідніше') : null), sub,
      h('div', { class: 'ol-btns' }, btn(`⬆ ${capMoney(cost)}`, null, b => hire(k, b), () => E.cap >= cost), btn('Макс', 'btn-ghost', b => hire(k, b, true), () => E.cap >= cost))));
  }
  node.append(olSec('🐕 Касти: кожен колі множить усі світи', ...rows));
  // Contraband: the one optional lever.
  const sB = btn('📦', null, b => buySmug(b), () => smugOpen() && !smugWait());
  upd.push(() => setText(sB, !smugOpen() ? '🔒' : smugWait() ? `⏳ ${mmss(smugWait())}` : '📦 Запустити'));
  node.append(olSec('📦 Контрабанда',
    h('div', { class: 'ol-row' + (smugOpen() ? '' : ' locked') }, img(ART.black), h('div', null, h('b', null, `Усі світи ×${SMUG.x} на ${SMUG.sec} с`)),
      h('small', null, smugOpen() ? 'Безкоштовно, раз на 10 хв' : `🔒 Відкривається з офшором ${roman(SMUG_OFF)} (${offName(SMUG_OFF - 1)})`), sB)));
  node.append(h('div', { class: 'ol-note' }, '💼 Капітал приносять касти й офшори, навіть коли тебе немає. Кожен колі додає відсоток до всіх світів, кожен офшор множить їх ×3, капітал ×2 і відкриває нову касту. Кожні 25 у касті подвоюють її капітал.'));
}
let mapTimer = 0, mapNeedsDraw = false;
const mapIsOpen = () => world === 'emp' && mapView !== 'auto';
// The empire screen: markets, oligarchy, world council and autopilots, each a full tab like a world.
const EMP_TABS = [{ id: 'mk', e: '🗺', label: 'Ринки', title: '🗺 Ринки імперії' }, { id: 'olig', e: '🏦', label: 'Олігархат', title: '🏦 Олігархат' },
  { id: 'world', e: '🌍', label: 'Світ', title: '🌍 Світова рада' }, { id: 'auto', e: '🤖', label: 'Авто', title: '🤖 Автопілоти' }];
function empDash(upd) {
  const chip = (id, e, lab) => { const v = h('b'), b = h('button', { class: 'emp-k' + (mapView === id ? ' on' : '') }, h('span', { class: 'e' }, e), v, h('small', null, lab)); b.addEventListener('click', () => { if (mapView !== id) setETab(id); }); return [b, v]; };
  const [b1, v1] = chip('mk', '⭐', 'Зірки'), [b2, v2] = chip('olig', '💼', 'Капітал'), [b3, v3] = chip('world', '🌍', 'Місце'), [b4, v4] = chip('auto', '🤖', 'покупок/с');
  upd.push(() => {
    setText(v1, num(Math.floor(S.mk.inf))); setText(b1.querySelector('small'), `Зірки +${starRateTxt()}/хв`);
    setText(v2, ecoOn() ? numL(S.eco.cap) : '🔒');
    setText(v3, S.wi ? '#' + wiRank() : '—');
    setText(v4, num(['main', 'town', 'fab', 'port', 'lab'].reduce((a, k) => a + (S.auto[k] && S.auto[k].on && (k === 'main' || LD[k].st()) ? autoRateOf(k) : 0), 0)));
  });
  return h('div', { class: 'emp-dash' }, b1, b2, b3, b4);
}
function renderEmp() {
  const y = window.scrollY, upd = [];
  list.innerHTML = ''; refs = [];
  const node = h('div', { class: 'map emp' + (mapView === 'auto' ? ' aphq' : '') });
  if (mapView === 'auto') buildAuto(node, upd); else buildMap(node, upd);
  const sc = storyCard(upd); if (sc) list.append(sc);
  list.append(empDash(upd), node);
  upd.forEach(f => f());
  window.scrollTo(0, y);
  clearInterval(mapTimer); mapNeedsDraw = false;
  mapTimer = setInterval(() => {
    if (world !== 'emp') { clearInterval(mapTimer); return; }
    if (mapNeedsDraw) { mapNeedsDraw = false; renderEmp(); return; }
    upd.forEach(f => f());
  }, 1000);
}
function openMap(keep) {
  if (world === 'emp') { if (!keep && mapView === 'auto') { mapView = 'mk'; renderTabs(); } renderEmp(); return; }
  if (keep) return;
  if (mapView === 'auto') mapView = 'mk';
  switchWorld('emp');
}
function openAuto(keep) {
  if (world === 'emp') { if (!keep) { mapView = 'auto'; renderTabs(); } renderEmp(); return; }
  if (keep) return;
  mapView = 'auto'; switchWorld('emp');
}
// Called when something on the map changed by itself (news, ⭐): redraw if the map is open.
function mapLive(redraw) { if (mapIsOpen()) { if (redraw) openMap(true); else mapNeedsDraw = true; } }
// The action of a live deal or attack, with a countdown. When it runs out, the button goes and the line dims.
function newsAct(n, row, when, upd, pre) {
  const b = h('button', { class: 'act sm' }, n.deal ? `Підписати · ${n.deal.c}⭐` : `${n.riv ? 'Відбити' : 'Залагодити'} · ${FIX_C}⭐`);
  b.addEventListener('click', () => n.deal ? takeDeal(n, b) : fixNews(n, b));
  refsCost(b, () => S.mk.inf >= (n.deal ? n.deal.c : FIX_C));
  upd.push(() => {
    const left = n.until - now(), p = pre ? pre() + ' · ' : '';
    if (n.done || left <= 0) { if (b.isConnected) b.remove(); row.classList.add('old'); setText(when, p + (n.done ? '✓ зроблено' : 'час минув')); return; }
    setText(when, `${p}ще ${mmss(left)}`);
  });
  return b;
}
function buildMap(node, upd) {
  const M = S.mk, tn = now();
  if (mapView === 'world') renderWorld(node, upd); else if (mapView === 'olig') renderOlig(node, upd); else {
  const infB = h('div', { class: 'big' });
  const rateB = h('b');
  upd.push(() => { setText(infB, `⭐ ${num(Math.floor(M.inf))}`); setText(rateB, `Зірки · +${starRateTxt()}/хв`); });
  node.append(h('div', { class: 'mk-top inf' }, infB, h('div', null, rateB, h('small', null, 'Зірки капають щохвилини, а ще за нові розряди ×10, золотих овець, замовлення і скриню дня. Витрачай на дороги, ажіотаж і контракти.'))));
  { // 🗼 Зоряна вежа: +1⭐/хв per level, bought with stars.
    const l = S.star.tw, c = towerCost(l), maxed = l >= TOWER_MAX, P = starParts();
    const why = [`база ${P.base}`, P.worlds ? `світи +${P.worlds}` : '', P.off ? `офшори +${P.off}` : '', P.tower ? `вежа +${P.tower}` : '', P.behind > 1 ? `наздоганяєш лідера Ради ×${(Math.round(P.behind * 10) / 10).toString().replace('.', ',')}` : '', P.tap > 1 ? `тапи ×${String(STAR_TAP).replace('.', ',')}` : ''].filter(Boolean).join(' · ');
    const tb = maxed ? h('span', { class: 'done-tag' }, 'Макс ✓') : h('button', { class: 'act sm' }, `${num(c)}⭐`);
    if (!maxed) { tb.addEventListener('click', () => buyTower(tb)); refsCost(tb, () => S.mk.inf >= c); }
    node.append(h('div', { class: 'mk-sk' }, h('b', null, `🗼 Зоряна вежа${l ? ' ' + roman(l) : ''}`), h('small', null, `+1⭐/хв за рівень (зараз ${l}) · окупиться за ${num(c)} хв. Зараз: ${why}.`), tb));
  }
  MAP_ORDER.forEach((M2, j) => {
    const k = M2.k, L = k === 'main' ? null : LD[k].st(), open = k === 'main' || !!L;
    const W = WORLD_NAV.find(x => x.k === k);
    const inc = h('span', { class: 'map-inc' }), tot = h('small');
    const go = h('button', { class: 'map-go' }, h('b', null, open ? M2.n : `🔒 ${M2.n}`), h('small', null, open ? M2.what : W.lock()), open ? inc : null, open ? tot : null);
    go.addEventListener('click', () => { if (!open) return deny(go); $('modal').hidden = true; if (world !== k) switchWorld(k); });
    const body = h('div', null, go);
    if (open) {
      const price = h('span'), sp = h('span', { class: 'mk-sp' }), tags = h('div', { class: 'mk-tags' });
      body.append(h('div', { class: 'mk-row' }, '📊 Ринок', sp, price), tags);
      // A world that has barely started (no managers or a handful of levels) gets one clear next step instead of hype.
      const behind = k !== 'main' && (!L.biz.some(b => b.mgr) || lvSum(L) < 25);
      const hy = behind ? h('button', { class: 'act mk-cta' }, `Наступний крок: відбудуй ${MK_ACC[k] || M2.n}\u00a0→`) : h('button', { class: 'act sm' }, `🔥 Ажіотаж ×${mkSk('pr') ? 20 : 10} · ${HYPE_C}⭐`);
      hy.addEventListener('click', () => { if (behind) { $('modal').hidden = true; switchWorld(k); } else hype(k, hy); });
      body.append(h('div', { class: 'mk-acts' }, hy));
      let lastSp = '';
      upd.push(() => {
        if (k === 'main') { setText(inc, `+${money(perSec())}/с`); setText(tot, `За весь час: ${money(S.total)} · ліга ${leagueName(S.league || 0)}`); }
        else { setText(inc, `+${lMoney(k, lPerSec(k))}/с`); setText(tot, `Зароблено ${lMoney(k, L.total)} · рівнів ${num(lvSum(L))}`); }
        const p = mkPrice[k], up = p >= mkHist[k][Math.max(0, mkHist[k].length - 2)];
        setText(price, `${up ? '📈' : '📉'} ×${num(Math.pow(10, p))}`); price.className = p >= 0 ? 'mk-up' : 'mk-down';
        const svg = spark(mkHist[k]); if (svg !== lastSp) { lastSp = svg; sp.innerHTML = svg; sp.className = p >= 0 ? 'mk-up' : 'mk-down'; }
        const t2 = now(), evs = S.mk.ev.filter(e => e.k === k && e.until > t2);
        const txt = evs.map(e => `${e.l < 0 ? '⚠️' : e.hype ? '🔥' : '✨'} ×${xN(e.l)} ${mmss(e.until - t2)}`).join('|') + (routeLv(k) ? `|🛣 ×${numL(routeLv(k) * ROUTE_L)}` : '');
        if (tags.dataset.t !== txt) { tags.dataset.t = txt; tags.innerHTML = ''; txt.split('|').filter(Boolean).forEach(x => tags.append(h('span', { class: 'mk-tag' + (x.startsWith('⚠️') ? ' bad' : '') }, x))); }
      });
      if (!behind) refsCost(hy, () => S.mk.inf >= HYPE_C);
    }
    node.append(h('div', { class: 'map-st' + (open ? '' : ' locked') + (world === k ? ' here' : '') }, img(M2.pic(), 'map-pic'), body));
    // The arrow to the next stage carries its link and the road you can upgrade.
    const F = MAP_FWD[j], val = h('b'), to = MAP_ORDER[(j + 1) % MAP_ORDER.length].k, ok = F[2]();
    if (ok) upd.push(() => { setText(val, '×' + numL(F[1]())); });
    const ar = h('div', { class: 'map-ar' }, h('span', { class: 'arr' }, j === 4 ? '↺' : '↓'), ok ? F[0] : '…', ok ? val : null);
    if (ok) {
      const l = routeLv(to), c = routeCost(l), rb = h('button', { class: 'act sm' }, `🛣 ×3 · ${c}⭐`);
      rb.addEventListener('click', () => buyRoute(to, rb));
      refsCost(rb, () => S.mk.inf >= c);
      // The road's text sits next to its button, so it is clear what the button buys.
      ar.append(h('div', { class: 'rt-line' }, h('small', { class: 'rt' }, l ? `Дорога ${roman(l)}: ${MK_W[to].n} ×${numL(l * ROUTE_L)} назавжди. Наступна ще ×3` : `Збудуй дорогу: ${MK_W[to].n} ×3 назавжди`), rb));
    }
    node.append(ar);
  });
  // News feed: the story of your markets.
  const news = h('div', { class: 'mk-news' });
  if (!M.news.length) news.append(h('div', { class: 'old' }, 'Поки тихо. Новини з’являються кожні кілька хвилин.'));
  M.news.forEach(n => {
    const live = (n.deal || n.fix) && !n.done && n.until > tn, when = h('small');
    const ago = () => `${durLong(Math.max(1, (now() - n.at) / 1000))} тому`;
    const row = h('div', { class: (n.until && n.until <= tn) || n.done ? 'old' : '' }, h('span', null, n.t), when);
    setText(when, `${ago()}${n.done ? ' · ✓ зроблено' : (n.deal || n.fix) && !live ? ' · час минув' : ''}`);
    if (live) { row.append(newsAct(n, row, when, upd, ago)); }
    news.append(row);
  });
  node.append(h('div', { class: 'mk-sec' }, h('div', { class: 'sec-h', style: 'margin:0' }, '📰 Новини ринку'), news));
  // Market skills.
  const sk = h('div', { class: 'mk-sec' }, h('div', { class: 'sec-h', style: 'margin:0' }, '🎓 Біржові навички'));
  MK_SK.forEach(K => {
    const l = mkSkRaw(K.id), c = K.c(l);
    const b = h('button', { class: 'act sm' }, `${num(c)}⭐`);
    b.addEventListener('click', () => buyMkSk(K, b)); refsCost(b, () => S.mk.inf >= c);
    sk.append(h('div', { class: 'mk-sk' }, h('b', null, `${K.e} ${K.n}${l ? ' ' + roman(l) : ''}`), h('small', null, mastTxt(K, l, () => K.d) || K.d), b));
  });
  node.append(sk);
  const back = LINKS.filter(r => r[6]() && !['Вовна', 'Замовлення', 'Вантажі', 'Гранти', 'Наука'].includes(r[3]));
  if (back.length) {
    const vals = back.map(() => h('b'));
    upd.push(() => back.forEach((r, j) => { setText(vals[j], '×' + numL(r[5]())); }));
    node.append(h('div', { class: 'map-back' }, h('div', { class: 'sec-h', style: 'margin:0' }, 'Зворотні зв’язки'),
      back.map((r, j) => h('div', null, r[0], '→', r[2], h('span', null, `${r[3]}: ${r[4]}`), vals[j]))));
  }
  }
}
// Map buttons light up when affordable (same steady yellow as everywhere else).
// Price-dependent buttons: one shared 500 ms timer instead of one interval per button.
// A button is dropped once it is detached (checked from its first tick, 500 ms after creation, as before).
const costBtns = []; let costT = 0;
function refsCost(btn, ok) {
  setOff(btn, !ok()); costBtns.push({ btn, ok, t: performance.now() + 490 });
  if (!costT) costT = setInterval(costTick, 500);
}
