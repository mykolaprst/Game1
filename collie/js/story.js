'use strict';
// ================= CHRONICLE: the story of Імперія К’юті Патуті =================
// Twelve chapters and a finale. S.story.ch is the last chapter reached (-1 = not started). Each chapter's goal
// is the next chapter's condition. An old save that already meets several jumps to the newest one at once.
const rivOk = () => !!(S.wi && townUnlocked() && S.wi.riv.length && S.wi.me > 0);
const bizOpen = (a, b) => S.biz.slice(a, b).filter(x => x.lvl > 0).length;
const toFarm = t => { if (world !== 'main') switchWorld('main'); if (tab !== t) setTab(t); };
const toEmp = () => { if (!townUnlocked()) return toFarm('glory'); setTab('emp'); };
const toLayer = k => { if (LD[k] && LD[k].st()) switchWorld(k); else toEmp(); };
const STORY = [
  { n: 'Одна вівця', e: '🐑', t: 'Одна вівця, один бордер-колі й велика мрія. Світом поки правлять інші породи, але все колись починається з пасовища.',
    at: () => S.stats.taps > 30 || S.biz[1].lvl > 0 || S.resets > 0, r: { treats: 1 }, snd: 'milestone',
    g: { t: 'Відкрий 🧀 Сироварню', p: () => bizOpen(1, 4) / 3, s: () => `Відкрито ${bizOpen(1, 4)} з 3: Стрижка вовни, Прядильня, Сироварня`, go: () => toFarm('biz') } },
  { n: 'Лист із печаткою', e: '✉️', t: 'Лист від Доберман-Імперії: «Мила ферма. Продай, поки просимо ввічливо». Ти не продаєш.',
    at: () => S.biz[3].lvl > 0, r: { stars: 3 }, snd: 'fanfare',
    g: { t: 'Відкрий 🌍 Колі Глобал', p: () => bizOpen(0, 10) / 10, s: () => `Відкрито ${bizOpen(0, 10)} з 10 бізнесів Ферми`, go: () => toFarm('biz') } },
  { n: 'Двері Ради', e: '🚪', t: 'Світова рада відповідає: «Фермерів не приймаємо. Приходьте з медалями».',
    at: () => S.biz[9].lvl > 0, r: { stars: 5 }, snd: 'fanfare',
    g: { t: 'Отримай медалі й почни нову імперію', p: () => has(claimable()) ? 1 : 0, s: () => has(claimable()) ? `Уже можна отримати ${numL(claimable())} 🏅 на вкладці «Медалі»` : 'Заробляй більше грошей, і з’явиться перша медаль', go: () => toFarm('glory') } },
  { n: 'Усе з нуля, крім слави', e: '🏅', t: 'Гроші згоріли, легенда лишилась. Медалі залишаться з тобою назавжди.',
    at: () => S.resets >= 1, r: { stars: 10 }, snd: 'fanfare',
    g: { t: 'Відкрий новий світ: Містечко', p: () => Math.max(0, Math.min(1, S.medalsEarned / leagueAt(TOWN_LEAGUE))),
      s: () => `Потрібна «${leagueName(TOWN_LEAGUE)}», а зараз у тебе «${leagueName(S.league || 0)}». Ліги зростають від медалей`, go: () => toFarm('glory') } },
  { n: 'Шосте крісло', e: '🪑', t: 'Містечко на карті, і Рада нарешті дала тобі крісло. Останнє, шосте, поруч із Коргі.',
    at: () => !!S.town, r: { stars: 5 }, snd: 'newWorld',
    g: { t: 'Посядь 5 місце у Світовій раді', p: () => { if (!rivOk()) return 0; const B = wiBoard(); return Math.min(1, S.wi.me / Math.max(1, B[4].v)); },
      s: () => rivOk() ? `Зараз у тебе ${wiRank()} місце з 6. Рада на вкладці «Світи»` : 'Збирай голоси у Світовій раді на вкладці «Світи»', go: () => toEmp() } },
  { n: 'Коргі позаду', e: '🫖', t: 'Коргі оголосили жалобу з чаюванням. За кожного суперника, якого ти випереджаєш, усі твої світи заробляють у 1,5 раза більше. Ось навіщо Рада.',
    at: () => rivOk() && wiRank() <= 5, r: { stars: 5 }, snd: 'overtake',
    g: { t: `Найми: ${AUTO.main.n}`, p: () => Math.min(1, S.stars / AUTO.main.hire), s: () => `Є ${num(Math.floor(S.stars))} зірок із ${AUTO.main.hire}. Найняти можна на вкладці «Світи»`, go: () => toEmp() } },
  { n: 'Своя еліта', e: '🎩', t: 'Доберман-Імперію тримають генерали. Тепер є свій і в тебе: Зоря веде ферму, а ти дивишся на карту світу.',
    at: () => autoLv('main') >= 1, r: { stars: 10 }, snd: 'fanfare',
    g: { t: 'Покращ дороги 10 разів', p: () => Math.min(1, roadsSum() / 10), s: () => `Зроблено ${roadsSum()} з 10. Дороги на вкладці «Світи»`, go: () => toEmp() } },
  { n: 'Усі дороги', e: '🛣️', t: 'Десять доріг, і всі чомусь ведуть до твоєї ферми. Пуделі вже пишуть скаргу до Ради.',
    at: () => roadsSum() >= 10, r: { stars: 10 }, snd: 'fanfare',
    g: { t: 'Відкрий ⚓ Порт', p: () => S.fab ? S.fab.biz.filter(b => b.lvl > 0).length / 5 : 0,
      s: () => S.fab ? `Відкрий усі бізнеси Фабрики. Зараз ${S.fab.biz.filter(b => b.lvl > 0).length} з 5` : 'Спершу відкрий Фабрику: для цього збудуй Експортний дім у Містечку', go: () => toLayer(S.fab ? 'fab' : 'town') } },
  { n: 'За море', e: '🚢', t: 'Хаскі-Холдинг роками тримав морські шляхи. Сьогодні з твого Порту вийшов перший корабель. Хаскі виють.',
    at: () => !!S.port, r: { stars: 10 }, snd: 'newWorld',
    g: { t: 'Відкрий 🧪 Лабораторію', p: () => S.port ? S.port.biz.filter(b => b.lvl > 0).length / 5 : 0,
      s: () => S.port ? `Відкрий усі бізнеси Порту. Зараз ${S.port.biz.filter(b => b.lvl > 0).length} з 5` : 'Спершу відкрий Порт', go: () => toLayer(S.port ? 'port' : 'fab') } },
  { n: 'Патенти Пуделів', e: '🧪', t: 'Пудель-Корпорація запатентувала навіть кучері. А ти відповідаєш дослідженнями, яким немає кінця.',
    at: () => !!S.lab, r: { stars: 15 }, snd: 'newWorld',
    g: { t: 'Здобудь корону: посядь 1 місце в Раді в неділю', p: () => rivOk() ? (6 - wiRank()) / 5 : 0, s: () => rivOk() ? `Зараз у тебе ${wiRank()} місце з 6. Корону дають у неділю опівночі` : 'Світова рада на вкладці «Світи»', go: () => toEmp() } },
  { n: 'Корона', e: '👑', t: 'Рада вперше віддала корону колі. Доберман-Імперія мовчить, і це найгучніше, що вона робила.',
    at: () => S.wi.crowns >= 1, r: { stars: 15 }, snd: 'crown',
    g: { t: 'Збери 3 корони 👑', p: () => Math.min(1, S.wi.crowns / 3), s: () => `Зібрано ${S.wi.crowns} з 3. Нову корону дають щонеділі`, go: () => toEmp() } },
  { n: 'Три корони', e: '👑', t: 'Суперники вже не сміються, вони рахують.',
    at: () => S.wi.crowns >= 3, r: { stars: 20 }, snd: 'crown',
    g: { t: 'Збери 7 корон, 50 покращень доріг і дійди до Ліги легенд', p: () => (Math.min(1, S.wi.crowns / 7) + Math.min(1, roadsSum() / 50) + Math.min(1, (S.league || 0) / 6)) / 3,
      s: () => `Корон ${Math.min(S.wi.crowns, 7)} з 7, доріг ${Math.min(roadsSum(), 50)} з 50, твоя ліга: ${leagueName(Math.min(S.league || 0, 6))}`, go: () => toEmp() } },
  { n: 'Велика Отара', e: '🌟', fin: 1, t: 'Рада проголосувала одноголосно. Навіть Такса-Трест. Відтепер світ — одна велика отара, і пасеш її ти.',
    at: () => S.wi.crowns >= 7 && roadsSum() >= 50 && (S.league || 0) >= 6, r: { stars: 25 }, snd: 'crown' }
];
const chNum = i => STORY[i].fin ? '★' : String(i + 1);
let storyAt = 0, chAt = 0;
function storyCheck(tn) {
  if (tn - storyAt < 1500 || tn - lastTap < 1500) return; storyAt = tn;
  const st = S.story, ok = i => { try { return STORY[i].at(); } catch (e) { return false; } }; let top = st.ch;
  if (st.ch >= 0 && tn - chAt < 60000) return; // one chapter at a time, in order; an old save's first look takes them all
  if (st.ch < 0 && S.resets) { top = STORY.length - 1; while (top >= 0 && !ok(top)) top--; } else if (top + 1 < STORY.length && ok(top + 1)) top++;
  if (top <= st.ch) return;
  const from = st.ch, sum = {};
  for (let i = from + 1; i <= top; i++) for (const [k, v] of Object.entries(STORY[i].r)) sum[k] = (sum[k] || 0) + v;
  const gift = grant(sum);
  st.ch = top; chAt = tn; save();
  const C = STORY[top], skip = top - from - 1;
  // A save that already went far (first look at the chronicle, or several chapters at once) catches up quietly:
  // a tappable toast with the newest chapter and the rewards, no modal over whatever the player is doing.
  if (skip > 0) { news(`📜 Історія: розділ ${chNum(top)} «${C.n}». ${gift}`, openChronicle, 5000, 3); sfx.magnitude(); storyLive(); return; }
  sfx[C.snd || 'fanfare'](); buzz([30, 40, 60]);
  // A window only on the farm screen and not within five minutes of another one; otherwise a line to tap.
  if (tab === 'biz' && tn - modalAt > 300000) openChapter(top, gift);
  else { storyNew = tab !== 'goals'; news(`${C.e} Розділ ${chNum(top)}: «${C.n}». ${gift}`, () => { storyNew = false; openChapter(top, gift); }, 5000, 3); }
  storyLive();
}
let storyNew = false; // an unread chapter: a dot on Цілі
function openChapter(i, gift) {
  const C = STORY[i];
  modal({ emoji: C.e, title: `Розділ ${chNum(i)}: «${C.n}»`,
    text: `<i>${C.t}</i>${gift ? `<br><br>Нагорода: <b>${gift}</b>` : ''}${C.g ? `<br><br><b>Далі:</b> ${C.g.t}` : ''}`,
    actions: C.g ? [{ label: 'Пізніше' }, { label: 'Показати де', primary: true, on: () => C.g.go() }] : [{ label: 'Добре', primary: true }] });
}
// The full chronicle: every chapter reached, the current goal, the ones still ahead as locked lines.
function openChronicle() {
  const ch = S.story.ch, box = h('div', { class: 'chr-list' });
  STORY.forEach((C, i) => {
    if (i <= ch) box.append(h('div', { class: 'chr-it' + (i === ch ? ' cur' : '') }, h('span', { class: 'chr-e' }, C.e),
      h('div', null, h('b', null, `${chNum(i)}. ${C.n}`), h('small', null, C.t))));
    else box.append(h('div', { class: 'chr-it lock' }, h('span', { class: 'chr-e' }, '🔒'), h('div', null, h('b', null, `${chNum(i)}. ${i === ch + 1 ? C.n : '…'}`), h('small', null, i === ch + 1 && STORY[ch] && STORY[ch].g ? 'Мета: ' + STORY[ch].g.t : 'Попереду'))));
  });
  const C = STORY[ch], go = C && C.g ? [{ label: 'Закрити' }, { label: 'Показати де', primary: true, on: () => C.g.go() }] : [{ label: 'Закрити', primary: true }];
  modal({ emoji: null, title: '📜 Історія твоєї імперії', node: box, actions: go });
  const cur = box.querySelector('.cur'); if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 0);
}
// The compact card at the top of the Imperia screen.
// One line on the farm, under the scene and the boosts: the chapter's goal and how far it is.
function storyLive() { renderGoal(); mapLive(); }
