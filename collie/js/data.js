'use strict';
// Farm businesses: speed ×2 at 25, 50, 100 and then every 100 levels (MILESTONES).
const BIZ = [
  { name: 'Пасовище', e: '🐑', cost: 4, coef: 1.07, time: 0.6, rev: 1 },
  { name: 'Стрижка вовни', e: '✂️', cost: 120, coef: 1.12, time: 3, rev: 60 },
  { name: 'Прядильня', e: '🧶', cost: 2880, coef: 1.11, time: 6, rev: 540 },
  { name: 'Сироварня', e: '🧀', cost: 69120, coef: 1.10, time: 12, rev: 4320 },
  { name: 'Школа дресирування', e: '🎓', cost: 1.659e6, coef: 1.10, time: 24, rev: 51840 },
  { name: 'Аджиліті-арена', e: '🏅', cost: 3.981e7, coef: 1.09, time: 96, rev: 622080 },
  { name: 'Фрісбі-ліга', e: '🥏', cost: 9.552e8, coef: 1.09, time: 384, rev: 7.465e6 },
  { name: 'Розплідник чемпіонів', e: '🏆', cost: 2.294e10, coef: 1.08, time: 1536, rev: 8.958e7 },
  { name: 'Кіностудія «Колі»', e: '🎬', cost: 2.304e11, coef: 1.08, time: 6144, rev: 1.075e9 },
  { name: 'Колі Глобал', e: '🌍', cost: 4.096e12, coef: 1.07, time: 36864, rev: 2.98e10 }
];
const MANAGERS = [
  { name: 'Бім', cost: 1000, note: 'Ніколи не губить жодної вівці' },
  { name: 'Тінь', cost: 30000, note: 'Стриже швидше, ніж ти встигаєш моргнути' },
  { name: 'Ріо', cost: 400000, note: 'Знає кожен вузлик на пряжі' },
  { name: 'Луна', cost: 4e6, note: 'Нюхом відчуває ідеальну витримку сиру' },
  { name: 'Джек', cost: 1.92e7, note: 'Вчить цуценят команді «лежати» за день' },
  { name: 'Мія', cost: 3.2e8, note: 'Чемпіонка з аджиліті трьох сезонів' },
  { name: 'Фред', cost: 7.104e9, note: 'Ловить фрісбі в польоті з будь-якої відстані' },
  { name: 'Ейс', cost: 7.104e10, note: 'Чує талант у цуценяти з першого «гав»' },
  { name: 'Зірка', cost: 2.56e12, note: 'Зіграла головну роль у дванадцяти фільмах' },
  { name: 'Барон', cost: 5.12e13, note: 'Тримає лапу на пульсі світових ринків' }
];
const MILESTONES = [25, 50, 100, ...Array.from({ length: 19 }, (_, k) => 200 + 100 * k)]; // speed ×2 at each, up to level 2000
// Tuning in one place. After a new empire the medals work at `lo` of their log and get back to full in `min` minutes («Форма зграї»).
const FORM = { lo: 0.6, min: 30, at: 8 }; // `at`: medal log from which the full time is needed; fewer medals, less time
// «Характер імперії»: picked at every new empire. A share of the medal log (softly capped), so it matters at any scale.
const DRIVE = 0.12;
const STYLE = [
  { id: 'flock', e: '🐑', n: 'Отара', d: 'Діє завжди, нічого робити не треба', sh: () => 0.08 },
  { id: 'drive', e: '🔥', n: 'Драйв', d: 'Працює, якщо часто тиснути на собаку', sh: () => DRIVE * Math.min(1, (S.stats.taps - S.runTap) / Math.max(60, 1.5 * S.runT)) },
  { id: 'trade', e: '🌍', n: 'Торгівля', d: 'Зростає з кожним новим світом', sh: () => 0.04 * LAYERS.filter(k => S[k]).length }
];
const MED = { at: 12, k: 0.5 }; // medals = (lifetime / 10^at)^k
const UPG_NAMES = ['Нові свистки', 'М’які щітки', 'Золоті веретена', 'Альпійська закваска', 'Клікер-тренажери', 'Нові бар’єри', 'Легкі фрісбі', 'Родовід із медалями', 'Кінокамери 8K', 'Глобальна логістика'];
const roman = n => { if (n >= 4000) return n.toLocaleString('uk-UA'); let r = ''; for (const [v, t] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { r += t; n -= v; } return r; };
// 120 upgrades in groups of 6: five single-business ×3, then one all-business ×2.
// Endless: the first 120 cost ×2 more each, after that the price climbs faster and faster.
// Prices are logarithms (lc), so they never overflow.
const UPGRADES = [], upgTiers = {};
const upgLc = n => { const d = Math.max(0, n - 119); return 4 + n * 0.3 + 0.4 * d + 0.012 * d * d; };
function upgAt(n) {
  while (UPGRADES.length <= n) {
    const m = UPGRADES.length, g = Math.floor(m / 6), k = m % 6, target = k < 5 ? (g * 5 + k) % 10 : -1;
    upgTiers[target] = (upgTiers[target] || 0) + 1;
    UPGRADES.push({ lc: upgLc(m), target, mult: k < 5 ? 3 : 2, tier: upgTiers[target] });
  }
  return UPGRADES[n];
}
upgAt(119);
// The cheapest upgrades not bought yet.
function openUpg(max) { const own = new Set(S.upg), out = []; for (let u = 0; out.length < max; u++) if (!own.has(u)) { upgAt(u); out.push(u); } return out; }
// Tap upgrades: 40 at the old price, then endless and steeper.
const tapLc = k => { const d = Math.max(0, k - 39); return Math.log10(50) + k * Math.log10(9) + 0.5 * d + 0.02 * d * d; };
const prepBiz = list => list.forEach(B => { B.lc = Math.log10(B.cost); B.lr = Math.log10(B.rev); B.lk = Math.log10(B.coef); if (B.mgr) B.lm = Math.log10(B.mgr); });
prepBiz(BIZ);
// Three of these a day; all three done open the chest. k = the counter in S.stats (see track()).
const DAILY = [
  { k: 'taps', n: 300, e: '👆', t: 'Торкнись собаки 300 разів' },
  { k: 'gold', n: 2, e: '✨', t: 'Злови 2 золоті вівці' },
  { k: 'herd', n: 2, e: '🐑', t: 'Двічі поверни вівець, що втекли' },
  { k: 'frenzy', n: 3, e: '🔥', t: 'Тричі розпали Азарт: швидко тисни на собаку' },
  { k: 'levels', n: 50, e: '🏡', t: 'Купи 50 рівнів у бізнесах' },
  { k: 'orders', n: 3, e: '📦', t: 'Виконай 3 замовлення' },
  { k: 'rhythm', n: 30, e: '🥁', t: '30 разів торкнись собаки в ритм' }
];
const ACH = [
  { id: 'tap100', e: '🐾', n: 'Перші кроки', d: 'Торкнись собаки 100 разів', t: () => S.stats.taps >= 100 },
  { id: 'tap1k', e: '👆', n: 'Невтомна лапа', d: 'Торкнись собаки 1 000 разів', t: () => S.stats.taps >= 1000 },
  { id: 'tap10k', e: '🥁', n: 'Барабанщик', d: 'Торкнись собаки 10 000 разів', t: () => S.stats.taps >= 10000 },
  { id: 'mgr1', e: '🐕', n: 'Перший помічник', d: 'Найми першого собаку-менеджера', t: () => S.biz.some(b => b.mgr) },
  { id: 'mgrAll', e: '🐺', n: 'Повна зграя', d: 'Найми всіх 10 менеджерів', t: () => S.biz.every(b => b.mgr) },
  { id: 'biz5', e: '🏡', n: 'Ферма росте', d: 'Відкрий 5 бізнесів', t: () => S.biz.filter(b => b.lvl).length >= 5 },
  { id: 'bizAll', e: '🌍', n: 'Імперія', d: 'Відкрий усі 10 бізнесів', t: () => S.biz.every(b => b.lvl) },
  { id: 'lvl100', e: '💯', n: 'Сотня', d: 'Розвинь бізнес до 100 рівня', t: () => S.biz.some(b => b.lvl >= 100) },
  { id: 'lvl500', e: '🚀', n: 'Розгін', d: 'Розвинь бізнес до 500 рівня', t: () => S.biz.some(b => b.lvl >= 500) },
  { id: 'gold1', e: '✨', n: 'Золоте руно', d: 'Злови золоту вівцю', t: () => S.stats.gold >= 1 },
  { id: 'gold25', e: '👑', n: 'Золотошукач', d: 'Злови 25 золотих овець', t: () => S.stats.gold >= 25 },
  { id: 'herd10', e: '🐑', n: 'Справжній пастух', d: '10 разів поверни вівець, що втекли', t: () => S.stats.herd >= 10 },
  { id: 'frenzy10', e: '🔥', n: 'Азартний', d: 'Розпали Азарт 10 разів', t: () => S.stats.frenzy >= 10 },
  { id: 'rhythm100', e: '🎵', n: 'Чуття ритму', d: 'Торкнись собаки в ритм 100 разів', t: () => S.stats.rhythm >= 100 },
  { id: 'orders25', e: '📦', n: 'Надійний постачальник', d: 'Виконай 25 замовлень', t: () => S.stats.orders >= 25 },
  { id: 'streak7', e: '📅', n: 'Тиждень поспіль', d: 'Відкрий скриню дня 7 днів поспіль', t: () => S.streak.count >= 7 },
  { id: 'retire1', e: '🎖️', n: 'Ветеран', d: 'Почни нову імперію', t: () => S.resets >= 1 },
  { id: 'million', e: '💰', n: 'Мільйонер', d: 'Зароби мільйон гривень', t: () => S.total >= 6 },
  { id: 'billion', e: '🏦', n: 'Мільярдер', d: 'Зароби мільярд гривень', t: () => S.total >= 9 },
  { id: 'e50', e: '🌌', n: 'Астроном', d: 'Зароби число з 50 нулями', t: () => S.total >= 50 },
  { id: 'e100', e: '🪐', n: 'Гугол', d: 'Зароби число зі 100 нулями', t: () => S.total >= 100 },
  { id: 'e200', e: '☄️', n: 'Галактика вовни', d: 'Зароби число з 200 нулями', t: () => S.total >= 200 },
  { id: 'e300', e: '♾️', n: 'Край числа', d: 'Зароби число з 300 нулями', t: () => S.total >= 300 },
  { id: 'worlds5', e: '🗺️', n: 'Імперія п’яти світів', d: 'Відкрий Лабораторію', t: () => !!S.lab },
  { id: 'res10', e: '🔬', n: 'Науковець', d: 'Проведи 10 досліджень у Лабораторії', t: () => !!S.lab && Object.values(S.lab.res || {}).reduce((a, b) => a + (+b || 0), 0) >= 10 },
  { id: 'retire10', e: '🎗️', n: 'Досвідчений', d: 'Почни 10 нових імперій', t: () => S.resets >= 10 },
  { id: 'retire50', e: '🏛️', n: 'Легенда', d: 'Почни 50 нових імперій', t: () => S.resets >= 50 },
  { id: 'league5', e: '🏆', n: 'Еліта', d: 'Дійди до Світової ліги', t: () => (S.league || 0) >= 5 },
  { id: 'lvl2500', e: '🧗', n: 'Глибина', d: 'Розвинь бізнес до 2500 рівня', t: () => S.biz.some(b => b.lvl >= 2500) },
  { id: 'auto1k', e: '🤖', n: 'Повна автоматизація', d: 'Управителі зробили 1 000 покупок', t: () => (S.autoBuys || 0) >= 1000 },
  { id: 'road1', e: '🛣️', n: 'Перша дорога', d: 'Збудуй дорогу між світами', t: () => Object.values(S.mk.route).some(x => x > 0) },
  { id: 'road25', e: '🗺️', n: 'Мережа доріг', d: 'Покращ дороги 25 разів', t: () => Object.values(S.mk.route).reduce((a, b) => a + b, 0) >= 25 },
  { id: 'hype10', e: '🔥', n: 'Король ажіотажу', d: 'Влаштуй ажіотаж 10 разів', t: () => S.mk.hypes >= 10 },
  { id: 'inf100', e: '⭐', n: 'Впливовий', d: 'Збери 100 зірок', t: () => S.starsEarned >= 100 },
  { id: 'wi1', e: '🌍', n: 'Світовий гравець', d: 'Стань першим у Світовій раді', t: () => S.wi.season > 0 && S.wi.riv.length > 0 && townUnlocked() && wiRank() === 1 },
  { id: 'crown3', e: '👑', n: 'Три корони', d: 'Тричі здобудь корону Світової ради', t: () => S.wi.crowns >= 3 }
];

// Painted with Nano Banana 3 (fal.ai); files in art/. Listed literally so the single-file build can inline them.
const ART = {
  hero: 'art/hero.webp', sheep: 'art/sheep.webp', gold: 'art/gold.webp',
  m: ['art/m0.webp', 'art/m1.webp', 'art/m2.webp', 'art/m3.webp', 'art/m4.webp', 'art/m5.webp', 'art/m6.webp', 'art/m7.webp', 'art/m8.webp', 'art/m9.webp'],
  b: ['art/b0.webp', 'art/b1.webp', 'art/b2.webp', 'art/b3.webp', 'art/b4.webp', 'art/b5.webp', 'art/b6.webp', 'art/b7.webp', 'art/b8.webp', 'art/b9.webp'],
  ball: 'art/ball.webp', plat: 'art/plat.webp',
  t: { x2: 'art/t-x2.webp', warp: 'art/t-warp.webp', auto: 'art/t-auto.webp' },
  toy: { yarn: 'art/toy-yarn.webp', helmet: 'art/toy-helmet.webp', frisbee: 'art/toy-frisbee.webp', rope: 'art/toy-rope.webp', cannon: 'art/toy-cannon.webp', goose: 'art/toy-goose.webp', lamp: 'art/toy-lamp.webp', anchor: 'art/toy-anchor.webp', flask: 'art/toy-flask.webp' },
  heroW: ['art/hero-winter.webp', 'art/hero-sea.webp'],
  town: ['art/t0.webp', 'art/t1.webp', 'art/t2.webp', 'art/t3.webp', 'art/t4.webp'],
  fab: ['art/f0.webp', 'art/f1.webp', 'art/f2.webp', 'art/f3.webp', 'art/f4.webp'],
  heroTown: 'art/hero-town.webp', heroFab: 'art/hero-fab.webp', steward: 'art/steward.webp',
  port: ['art/p0.webp', 'art/p1.webp', 'art/p2.webp', 'art/p3.webp', 'art/p4.webp'],
  lab: ['art/l0.webp', 'art/l1.webp', 'art/l2.webp', 'art/l3.webp', 'art/l4.webp'],
  heroPort: 'art/hero-port.webp', heroLab: 'art/hero-lab.webp',
  map: 'art/map.webp', boatswain: 'art/boatswain.webp', scientist: 'art/scientist.webp',
  ev: [['art/w0.webp', 'art/w1.webp', 'art/w2.webp', 'art/w3.webp', 'art/w4.webp'], ['art/s0.webp', 'art/s1.webp', 'art/s2.webp', 'art/s3.webp', 'art/s4.webp']]
};
// 🍪 Treats: one supply, three ways to spend a treat (useTreat(kind)).
const TREATS = {
  x2: { e: '🍪', n: 'З’їсти печиво', d: 'Ферма 10 хвилин заробляє вдвічі більше' },
  warp: { e: '⏳', n: 'Пісочний годинник', d: 'Одразу отримай усе, що ферма заробляє за годину' },
  auto: { e: '📯', n: 'Свиснути зграї', d: 'Зграя цілу хвилину жене овець замість тебе' }
};
// ---- Скарбничка ----
// One shop of permanent upgrades for ⭐; levels live in S.shop and survive retirement.
// art: a key of ART.toy, 'ball' or 'plat'. Items with max stop there; the rest are endless and get steeper past `soft`.
const SHOP = [
  { id: 'squeak', art: 'ball', n: 'М’ячик-пищалка', d: l => `Кожен дотик приносить ${times(Math.pow(3, l))} більше грошей`, cost: 4, k: 1.9, soft: 30 },
  { id: 'frisbee', art: 'frisbee', n: 'Фрісбі', d: l => `Золоті вівці з’являються на ${30 * l}% частіше`, cost: 8, k: 1.9, max: 10 },
  { id: 'fleece', art: 'plat', n: 'Платинове руно', d: l => `Ферма заробляє ${times(Math.pow(3, l))} більше`, cost: 10, k: 1.7, soft: 40 },
  { id: 'rope', art: 'rope', n: 'Канат', d: l => `Азарт триває ${10 + 5 * l} секунд`, cost: 12, k: 1.9, max: 10 },
  { id: 'cannon', art: 'cannon', n: 'Тенісна гармата', d: l => `Сама жене овець: ${2 * l} ${plural(2 * l, 'раз', 'рази', 'разів')} на секунду`, cost: 20, k: 1.9, max: 8 },
  { id: 'whistle', art: 'plat', n: 'Платиновий свисток', d: l => `Бізнеси Ферми працюють ${times(Math.pow(1.5, l))} швидше`, cost: 20, k: 1.7, soft: 25 },
  { id: 'yarn', art: 'yarn', n: 'Вовняний клубок', d: l => `Вовна з Ферми допомагає Містечку ${times(Math.pow(1.5, l))} сильніше`, cost: 25, k: 1.8, soft: 30, need: () => !!S.town, lock: 'Спершу відкрий Містечко' },
  { id: 'goose', art: 'goose', n: 'Гусак-пищалка', d: l => `Замовлення і вівці-втікачі приносять ${times(1 + 2 * l)} більше`, cost: 30, k: 1.9, soft: 15 },
  { id: 'collar', art: 'plat', n: 'Платиновий нашийник', d: l => `Кожна медаль додає ${2 + l}% до доходу замість 2%`, cost: 30, k: 1.8, soft: 20 },
  { id: 'helmet', art: 'helmet', n: 'Каска', d: l => `Фабрика працює ${times(Math.pow(1.5, l))} швидше`, cost: 40, k: 1.8, soft: 30, need: () => !!S.fab, lock: 'Спершу відкрий Фабрику' },
  { id: 'larder', art: 'plat', n: 'Платинова комора', d: l => `Смаколики й тимчасові бонуси діють ${times(1 + l)} довше`, cost: 40, k: 2, max: 5 },
  { id: 'lamp', art: 'lamp', n: 'Нічник', d: l => `Поки тебе немає, ферма заробляє ${times(1 + l)} більше, і так ${8 + 4 * l} годин`, cost: 45, k: 1.9, max: 10 },
  { id: 'anchor', art: 'anchor', n: 'Гумовий якір', d: l => `Порт заробляє ${times(Math.pow(2, l))} більше`, cost: 50, k: 1.8, soft: 30, need: () => !!S.port, lock: 'Спершу відкрий Порт' },
  { id: 'star', art: 'plat', n: 'Платинова зірка', d: l => `Ферма заробляє ${times(Math.pow(10, l))} більше`, cost: 60, k: 1.8, soft: 30 },
  { id: 'flask', art: 'flask', n: 'Гумова колба', d: l => `Лабораторія заробляє ${times(Math.pow(2, l))} більше`, cost: 60, k: 1.8, soft: 30, need: () => !!S.lab, lock: 'Спершу відкрий Лабораторію' }
];
const shopArt = X => X.art === 'ball' ? ART.ball : X.art === 'plat' ? ART.plat : ART.toy[X.art];
// Past `soft` the price exponent grows quadratically, so each next level is a bit further away but never closed.
const xExp = (soft, l) => l <= soft ? l : l + (l - soft) * (l - soft + 1) / 12;
// ⭐ price of the next level at level l; null = maxed.
const itemCost = (X, l) => { if (X.max && l >= X.max) return null; const c = Math.ceil(X.cost * Math.pow(X.k, xExp(X.soft || X.max, l))); return isFinite(c) ? c : null; };
// Medal skills (S.perks): bought with 🏅, kept forever; a spent medal stops giving its own bonus. Later skills unlock with leagues.
// max = the skill stops there; soft = endless, much steeper past that level.
const PERKS = [
  { id: 'start', e: '🚀', n: 'Ранній старт', d: l => `Нова імперія починає одразу з ${Math.min(10, l + 1)} бізнесами`, base: 5, k: 3, max: 9 },
  { id: 'pack', e: '🐕', n: 'Вірна зграя', d: l => `У новій імперії одразу працює ${l} ${plural(l, 'менеджер', 'менеджери', 'менеджерів')}`, base: 8, k: 3, max: 10 },
  { id: 'pantry', e: '🍪', n: 'Комора', d: l => `Щодня ${l} ${plural(l, 'смаколик', 'смаколики', 'смаколиків')} у подарунок`, base: 6, k: 4, max: 5 },
  { id: 'nose', e: '👃', n: 'Довгий нюх', d: l => `Тимчасові бонуси діють на ${25 * l}% довше`, base: 5, k: 2.5, max: 12 },
  { id: 'gold', e: '✨', n: 'Золоте чуття', d: l => `Золоті вівці з’являються на ${15 * l}% частіше`, base: 6, k: 2.6, max: 10 },
  { id: 'night', e: '🌙', n: 'Нічна варта', d: l => `Без тебе ферма працює до ${8 + 4 * l} годин`, base: 8, k: 2.6, max: 10 },
  { id: 'bark', e: '🥁', n: 'Гучний гавкіт', d: l => `Кожен дотик приносить ${times(Math.pow(2, l))} більше грошей`, base: 60, k: 3, soft: 20, league: 1 },
  { id: 'herd', e: '🐑', n: 'Пастуша інтуїція', d: l => `Усі бізнеси заробляють ${times(Math.pow(1.5, l))} більше`, base: 150, k: 2.4, soft: 30, league: 3 },
  { id: 'spirit', e: '🏆', n: 'Чемпіонський дух', d: l => `Кожна медаль додає ще ${num(0.5 * l)}% до доходу`, base: 2500, k: 4, soft: 8, league: 5 }
];
// Log price of the next level; null = maxed. Past `soft` each level adds 2,5·e(e+1) more orders of magnitude,
// so affordable levels grow like the square root of the medal log.
const perkCostL = (P, l) => { if (P.max && l >= P.max) return null; const e = P.max ? 0 : Math.max(0, l - P.soft); return Math.log10(P.base) + l * Math.log10(P.k) + 2.5 * e * (e + 1); };
// Leagues: the long-term ladder. Climb by lifetime medals; each league doubles all income for good and opens new skills.
const LEAGUE_NAMES = [['Аматорська ліга', '🐾'], ['Районна ліга', '🥉'], ['Обласна ліга', '🥈'], ['Національна ліга', '🥇'], ['Європейська ліга', '🏆'],
  ['Світова ліга', '🌍'], ['Ліга легенд', '👑'], ['Зал слави', '🌟'], ['Безсмертні', '🚀']];
// Up to S.lg0 (8, or where an older save already stood) a league takes ×10 medals; after that the step grows by one more
// order each time (×100, ×1000, …), so leagues grow like the square root of the medal log and never run away.
const lgBase = () => Math.log10(25) + S.lg0 - 1;
const leagueAt = i => { if (!i) return ZERO; const k = i - S.lg0; return k <= 0 ? Math.log10(25) + i - 1 : lgBase() + k * (k + 3) / 2; }; // log of lifetime medals
const leagueName = i => i < LEAGUE_NAMES.length ? LEAGUE_NAMES[i][0] : `Безсмертні ${roman(i - LEAGUE_NAMES.length + 2)}`;
const leagueIcon = i => LEAGUE_NAMES[Math.min(i, LEAGUE_NAMES.length - 1)][1];
const leagueReward = i => ({ stars: i <= 10 ? 5 : 2, treats: 1 });
const leagueFor = m => {
  const d = m - lgBase() + 1e-9; if (d >= 0) return S.lg0 + Math.floor((Math.sqrt(9 + 8 * d) - 3) / 2);
  return Math.max(0, Math.floor(m - Math.log10(25) + 1e-9) + 1);
};
const lLeague = () => (S.league || 0) * L2;

// Event worlds: a parallel economy for 3 days, then the next world. The farm keeps running meanwhile.
const WORLDS = [
  { id: 'winter', e: '❄️', name: 'Зимові Карпати',
    biz: ['Катання на санях', 'В’язальна хатинка', 'Какао-кіоск', 'Лижна школа', 'Зимовий ярмарок'],
    mgr: ['Сніжок', 'Хуртовина', 'Зефірка', 'Слалом', 'Ялинка'] },
  { id: 'sea', e: '🌊', name: 'Морське узбережжя',
    biz: ['Пляжний вигул', 'Крамниця мушель', 'Морозиво на пляжі', 'Серф-школа', 'Маяк-готель'],
    mgr: ['Бриз', 'Перлина', 'Пломбір', 'Хвиля', 'Капітан'] }
];
const EV_BIZ = [
  { cost: 5, coef: 1.08, time: 1, rev: 2, mgr: 100 },
  { cost: 150, coef: 1.10, time: 4, rev: 90, mgr: 3000 },
  { cost: 4500, coef: 1.10, time: 10, rev: 2000, mgr: 9e4 },
  { cost: 1.35e5, coef: 1.09, time: 30, rev: 5e4, mgr: 2.7e6 },
  { cost: 4e6, coef: 1.08, time: 90, rev: 1.2e6, mgr: 8e7 }
];
const EV_UPG = [0, 1, 2, 3, 4, -1, 0, 1, 2, 3, 4, -1].map((target, n) => ({ target, mult: target === -1 ? 2 : 3, lc: Math.log10(2e4) + n * Math.log10(6) }));
// Tiers tuned with sim: ~2 min, 10 min, 1 h, 6 h, 1 day, 2 days of normal play.
const EV_TIERS = [
  { p: 1e6, r: { stars: 2, treats: 1 } },
  { p: 1e8, r: { stars: 4, treats: 1 } },
  { p: 5e9, r: { stars: 6, treats: 1 } },
  { p: 5e11, r: { stars: 10, medals: 2 } },
  { p: 5e12, r: { stars: 15, treats: 2 } },
  { p: 5e13, r: { stars: 25, treats: 2 } }
];
// Town (opens in the 3rd league) and Factory (opens with the town's Export house). Both stay forever.
const TOWN_LEAGUE = 3;
const TOWN_BIZ = [
  { name: 'Вовняна крамниця', m: 'Пряжа', cost: 10, coef: 1.11, time: 2, rev: 3, mgr: 500 },
  { name: 'Ательє', m: 'Голка', cost: 400, coef: 1.12, time: 8, rev: 150, mgr: 2e4 },
  { name: 'Сирний ресторан', m: 'Бринза', cost: 2e4, coef: 1.12, time: 25, rev: 5000, mgr: 1e6 },
  { name: 'Фестивальна сцена', m: 'Оплеск', cost: 1e6, coef: 1.12, time: 80, rev: 2e5, mgr: 5e7 },
  { name: 'Експортний дім', m: 'Митниця', cost: 2e8, coef: 1.13, time: 240, rev: 3e7, mgr: 1e10, gate: 24 }
];
const FAB_BIZ = [
  { name: 'Прядильня', m: 'Веретено', cost: 20, coef: 1.12, time: 3, rev: 5, mgr: 1000 },
  { name: 'Ткацька майстерня', m: 'Човник', cost: 1000, coef: 1.12, time: 12, rev: 300, mgr: 6e4 },
  { name: 'Фабрика іграшок', m: 'Пищик', cost: 6e4, coef: 1.13, time: 40, rev: 1.2e4, mgr: 4e6 },
  { name: 'Сироварня', m: 'Моцарела', cost: 4e6, coef: 1.13, time: 120, rev: 6e5, mgr: 2.5e8 },
  { name: 'Логістичний склад', m: 'Фура', cost: 3e8, coef: 1.14, time: 360, rev: 3e7, mgr: 2e10, gate: 21 }
];
// Port (opens with the factory's Logistics depot) and Lab (opens with the port's Trade fleet).
const PORT_BIZ = [
  { name: 'Причал', m: 'Канат', cost: 30, coef: 1.12, time: 3, rev: 8, mgr: 1500 },
  { name: 'Портовий кран', m: 'Гак', cost: 1500, coef: 1.12, time: 12, rev: 450, mgr: 9e4 },
  { name: 'Вантажне судно', m: 'Якір', cost: 9e4, coef: 1.13, time: 40, rev: 1.8e4, mgr: 6e6 },
  { name: 'Маяк', m: 'Промінь', cost: 6e6, coef: 1.13, time: 120, rev: 9e5, mgr: 4e8 },
  { name: 'Торговий флот', m: 'Адмірал', cost: 5e8, coef: 1.14, time: 360, rev: 5e7, mgr: 3e10, gate: 23.5 }
];
const LAB_BIZ = [
  { name: 'Дослідна станція', m: 'Пробірка', cost: 50, coef: 1.12, time: 3, rev: 12, mgr: 2500 },
  { name: 'Теплиця', m: 'Паросток', cost: 2500, coef: 1.12, time: 12, rev: 700, mgr: 1.5e5 },
  { name: 'Робомайстерня', m: 'Шестерня', cost: 1.5e5, coef: 1.13, time: 40, rev: 3e4, mgr: 1e7 },
  { name: 'Антенна станція', m: 'Сигнал', cost: 1e7, coef: 1.13, time: 120, rev: 1.5e6, mgr: 7e8 },
  { name: 'Вежа науки', m: 'Кварк', cost: 8e8, coef: 1.14, time: 360, rev: 8e7, mgr: 5e10 }
];
// Endless research in the Lab: each level doubles one part of the empire. Prices are logs of the lab's own ₴.
const RESEARCH = [
  { id: 'farm', e: '🏡', n: 'Генетика овець', d: 'прибуток Ферми', c0: 2 },
  { id: 'tap', e: '👆', n: 'Нейросвисток', d: 'гроші за кожен дотик', c0: 2.5 },
  { id: 'town', e: '🏘', n: 'Урбаністика', d: 'прибуток Містечка', c0: 3 },
  { id: 'fab', e: '🏭', n: 'Автоматизація', d: 'прибуток Фабрики', c0: 3.5 },
  { id: 'port', e: '\uE009', n: 'Навігація', d: 'прибуток Порту', c0: 4 }
];
const resCost = (R, l) => R.c0 + 0.8 * l + 0.03 * l * l;
prepBiz(EV_BIZ); prepBiz(TOWN_BIZ); prepBiz(FAB_BIZ); prepBiz(PORT_BIZ); prepBiz(LAB_BIZ);
const img = (src, cls) => { const i = new Image(); i.src = src; i.alt = ''; i.draggable = false; if (cls) i.className = cls; i.decoding = 'async'; return i; };
