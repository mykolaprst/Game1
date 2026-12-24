'use strict';
// Balance v2: lower cost growth, speed ×2 every 25 levels, cheaper late businesses (see docs, section 4).
const BIZ = [
  { name: 'Пасовище', e: '🐑', cost: 4, coef: 1.07, time: 0.6, rev: 1 },
  { name: 'Стрижка вовни', e: '✂️', cost: 60, coef: 1.12, time: 3, rev: 60 },
  { name: 'Прядильня', e: '🧶', cost: 720, coef: 1.11, time: 6, rev: 540 },
  { name: 'Сироварня', e: '🧀', cost: 8640, coef: 1.10, time: 12, rev: 4320 },
  { name: 'Школа дресирування', e: '🎓', cost: 103680, coef: 1.10, time: 24, rev: 51840 },
  { name: 'Аджиліті-арена', e: '🏅', cost: 1.244e6, coef: 1.09, time: 96, rev: 622080 },
  { name: 'Фрісбі-ліга', e: '🥏', cost: 1.493e7, coef: 1.09, time: 384, rev: 7.465e6 },
  { name: 'Розплідник чемпіонів', e: '🏆', cost: 1.792e8, coef: 1.08, time: 1536, rev: 8.958e7 },
  { name: 'Кіностудія «Колі»', e: '🎬', cost: 9e8, coef: 1.08, time: 6144, rev: 1.075e9 },
  { name: 'Колі Глобал', e: '🌍', cost: 8e9, coef: 1.07, time: 36864, rev: 2.98e10 }
];
// Each manager has a look of their own (art direction, section 8).
const MANAGERS = [
  { name: 'Бім', cost: 1e3, note: 'Ніколи не губить жодної вівці', art: { coat: '#1b1b1b', hi: '#555', acc: 'whistle' } },
  { name: 'Тінь', cost: 1.5e4, note: 'Стриже швидше, ніж ти встигаєш моргнути', art: { coat: '#7d8ca3', hi: '#c3cfdf', merle: '#2c3444', eye: '#3f88c9' } },
  { name: 'Ріо', cost: 1e5, note: 'Знає кожен вузлик на пряжі', art: { coat: '#8a4a24', hi: '#c98652', acc: 'yarn' } },
  { name: 'Луна', cost: 5e5, note: 'Нюхом відчуває ідеальну витримку сиру', art: { coat: '#1b1b1b', hi: '#555', tan: true, acc: 'apron' } },
  { name: 'Джек', cost: 1.2e6, note: 'Вчить цуценят команді «лежати» за день', art: { coat: '#1b1b1b', hi: '#555', acc: 'glasses' } },
  { name: 'Мія', cost: 1e7, note: 'Чемпіонка з аджиліті трьох сезонів', art: { coat: '#c58a68', hi: '#efc3a2', merle: '#7a3d22', acc: 'medal' } },
  { name: 'Фред', cost: 1.11e8, note: 'Ловить фрісбі в польоті з будь-якої відстані', art: { coat: '#6b3b1f', hi: '#a5734c', acc: 'cap' } },
  { name: 'Ейс', cost: 5.55e8, note: 'Чує талант у цуценяти з першого «гав»', art: { coat: '#a9b1ba', hi: '#e7ecf0', acc: 'rosette' } },
  { name: 'Зірка', cost: 1e10, note: 'Зіграла головну роль у дванадцяти фільмах', art: { coat: '#c98a3a', hi: '#f5c77e', acc: 'shades' } },
  { name: 'Барон', cost: 1e11, note: 'Тримає лапу на пульсі світових ринків', art: { coat: '#5c5f66', hi: '#9a9ea6', acc: 'monocle' } }
];
const MILESTONES = Array.from({ length: 80 }, (_, k) => 25 * (k + 1));
const UPG_NAMES = ['Нові свистки', 'М’які щітки', 'Золоті веретена', 'Альпійська закваска', 'Клікер-тренажери', 'Нові бар’єри', 'Легкі фрісбі', 'Родовід із медалями', 'Кінокамери 8K', 'Глобальна логістика'];
const roman = n => { if (n >= 4000) return n.toLocaleString('uk-UA'); let r = ''; for (const [v, t] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { r += t; n -= v; } return r; };
// 120 upgrades in groups of 6: five single-business ×3, then one all-business ×2.
// Endless: the first 120 keep their old prices, after that each costs more than the last, faster and faster.
// Prices are logarithms (lc), so they never overflow.
const UPGRADES = [], upgTiers = {};
const upgLc = n => { const d = Math.max(0, n - 119); return Math.log10(2.5e5) + n * Math.log10(2.6) + 0.4 * d + 0.012 * d * d; };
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
const DAILY = [
  { k: 'taps', n: 300, e: '👆', t: 'Тапни 300 разів' },
  { k: 'gold', n: 2, e: '✨', t: 'Злови 2 золоті вівці' },
  { k: 'herd', n: 2, e: '🐑', t: 'Двічі зажени втікачів' },
  { k: 'frenzy', n: 3, e: '🔥', t: 'Розпали Азарт 3 рази' },
  { k: 'levels', n: 50, e: '🏡', t: 'Купи 50 рівнів бізнесів' },
  { k: 'orders', n: 3, e: '📦', t: 'Виконай 3 замовлення' },
  { k: 'rhythm', n: 30, e: '🥁', t: 'Влучи в ритм 30 разів' }
];
const PTS = { taps: 0.1, gold: 25, herd: 15, frenzy: 10, orders: 20, rhythm: 0.5, levels: 0.2, races: 30, dailies: 100, bones: 10 };
const WEEK_TIERS = [{ p: 300, n: 'Бронза', e: '🥉' }, { p: 1200, n: 'Срібло', e: '🥈' }, { p: 4000, n: 'Золото', e: '🥇' }];
const ACH = [
  { id: 'tap100', e: '🐾', n: 'Перші кроки', d: '100 тапів', t: () => S.stats.taps >= 100 },
  { id: 'tap1k', e: '👆', n: 'Невтомна лапа', d: '1 000 тапів', t: () => S.stats.taps >= 1000 },
  { id: 'tap10k', e: '🥁', n: 'Барабанщик', d: '10 000 тапів', t: () => S.stats.taps >= 10000 },
  { id: 'mgr1', e: '🐕', n: 'Перший помічник', d: 'Найми менеджера', t: () => S.biz.some(b => b.mgr) },
  { id: 'mgrAll', e: '🐺', n: 'Повна зграя', d: 'Усі 10 менеджерів', t: () => S.biz.every(b => b.mgr) },
  { id: 'biz5', e: '🏡', n: 'Ферма росте', d: '5 бізнесів', t: () => S.biz.filter(b => b.lvl).length >= 5 },
  { id: 'bizAll', e: '🌍', n: 'Імперія', d: 'Усі 10 бізнесів', t: () => S.biz.every(b => b.lvl) },
  { id: 'lvl100', e: '💯', n: 'Сотня', d: 'Бізнес 100 рівня', t: () => S.biz.some(b => b.lvl >= 100) },
  { id: 'lvl500', e: '🚀', n: 'Розгін', d: 'Бізнес 500 рівня', t: () => S.biz.some(b => b.lvl >= 500) },
  { id: 'gold1', e: '✨', n: 'Золоте руно', d: 'Злови золоту вівцю', t: () => S.stats.gold >= 1 },
  { id: 'gold25', e: '👑', n: 'Золотошукач', d: '25 золотих овець', t: () => S.stats.gold >= 25 },
  { id: 'herd10', e: '🐑', n: 'Справжній пастух', d: '10 разів зажени втікачів', t: () => S.stats.herd >= 10 },
  { id: 'frenzy10', e: '🔥', n: 'Азартний', d: '10 разів Азарт', t: () => S.stats.frenzy >= 10 },
  { id: 'rhythm100', e: '🎵', n: 'Чуття ритму', d: '100 влучань у ритм', t: () => S.stats.rhythm >= 100 },
  { id: 'orders25', e: '📦', n: 'Надійний постачальник', d: '25 замовлень', t: () => S.stats.orders >= 25 },
  { id: 'race5', e: '🏁', n: 'Спринтер', d: 'Виграй 5 гонок', t: () => S.stats.races >= 5 },
  { id: 'streak7', e: '📅', n: 'Тиждень поспіль', d: 'Серія 7 днів', t: () => S.streak.count >= 7 },
  { id: 'retire1', e: '🎖️', n: 'Ветеран', d: 'Піди на пенсію', t: () => S.resets >= 1 },
  { id: 'million', e: '💰', n: 'Мільйонер', d: '₴1 млн за всю гру', t: () => S.total >= 6 },
  { id: 'billion', e: '🏦', n: 'Мільярдер', d: '₴1 млрд за всю гру', t: () => S.total >= 9 },
  { id: 'e50', e: '🌌', n: 'Астроном', d: '₴10⁵⁰ за всю гру', t: () => S.total >= 50 },
  { id: 'e100', e: '🪐', n: 'Гугол', d: '₴10¹⁰⁰ за всю гру', t: () => S.total >= 100 },
  { id: 'e200', e: '☄️', n: 'Галактика вовни', d: '₴10²⁰⁰ за всю гру', t: () => S.total >= 200 },
  { id: 'e300', e: '♾️', n: 'Край числа', d: '₴10³⁰⁰ за всю гру', t: () => S.total >= 300 },
  { id: 'worlds5', e: '🗺️', n: 'Імперія п’яти світів', d: 'Відкрий Лабораторію', t: () => !!S.lab },
  { id: 'res10', e: '🔬', n: 'Науковець', d: '10 рівнів досліджень', t: () => !!S.lab && Object.values(S.lab.res || {}).reduce((a, b) => a + (+b || 0), 0) >= 10 },
  { id: 'retire10', e: '🎗️', n: 'Досвідчений', d: '10 разів на пенсію', t: () => S.resets >= 10 },
  { id: 'retire50', e: '🏛️', n: 'Легенда', d: '50 разів на пенсію', t: () => S.resets >= 50 },
  { id: 'league5', e: '🏆', n: 'Еліта', d: 'Дійди до 5-ї ліги', t: () => (S.league || 0) >= 5 },
  { id: 'lvl2500', e: '🧗', n: 'Глибина', d: 'Бізнес 2500 рівня', t: () => S.biz.some(b => b.lvl >= 2500) },
  { id: 'auto1k', e: '🤖', n: 'Повна автоматизація', d: 'Автопілоти купили 1 000 речей', t: () => (S.autoBuys || 0) >= 1000 },
  { id: 'road1', e: '🛣️', n: 'Перша дорога', d: 'Збудуй дорогу між світами', t: () => Object.values(S.mk.route).some(x => x > 0) },
  { id: 'road25', e: '🗺️', n: 'Мережа доріг', d: '25 рівнів доріг', t: () => Object.values(S.mk.route).reduce((a, b) => a + b, 0) >= 25 },
  { id: 'hype10', e: '🔥', n: 'Король ажіотажу', d: '10 разів Ажіотаж', t: () => S.mk.hypes >= 10 },
  { id: 'inf100', e: '⭐', n: 'Впливовий', d: 'Отримай 100⭐', t: () => S.mk.earned >= 100 },
  { id: 'olig1', e: '👑', n: 'Перший олігарх', d: 'Підвищ колі до олігарха', t: () => S.eco.c[5] >= 1 },
  { id: 'off5', e: '🏝️', n: 'Острівна імперія', d: '5 офшорів', t: () => S.eco.off >= 5 },
  { id: 'audit1', e: '📦', n: 'Контрабандист', d: 'Проверни 3 контрабанди', t: () => S.eco.audits >= 1 || S.eco.smug >= 3 },
  { id: 'dogs100', e: '🐕', n: 'Ціле суспільство', d: '100 колі в кастах', t: () => S.eco.c.slice(1).reduce((a, b) => a + Math.floor(b), 0) >= 100 },
  { id: 'wi1', e: '🌍', n: 'Світовий гравець', d: 'Стань першим у Світовій раді', t: () => S.wi.season > 0 && S.wi.riv.length > 0 && townUnlocked() && wiRank() === 1 },
  { id: 'crown3', e: '👑', n: 'Три корони', d: 'Виграй 3 сезони Світової ради', t: () => S.wi.crowns >= 3 }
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
  heroPort: 'art/hero-port.webp', heroLab: 'art/hero-lab.webp', portCoin: 'art/port-coin.webp', idea: 'art/idea.webp',
  map: 'art/map.webp', boatswain: 'art/boatswain.webp', scientist: 'art/scientist.webp',
  caste: ['art/caste0.webp', 'art/caste1.webp', 'art/caste2.webp', 'art/caste3.webp', 'art/caste4.webp', 'art/caste5.webp'],
  agentUp: 'art/agent-up.webp', agentDeal: 'art/agent-deal.webp', black: 'art/black.webp', offshore: 'art/offshore.webp', tax: 'art/tax.webp',
  wool: 'art/wool.webp', rep: 'art/rep.webp', goods: 'art/goods.webp',
  ev: [['art/w0.webp', 'art/w1.webp', 'art/w2.webp', 'art/w3.webp', 'art/w4.webp'], ['art/s0.webp', 'art/s1.webp', 'art/s2.webp', 'art/s3.webp', 'art/s4.webp']]
};
// Treats: boosts the player keeps and uses when they choose.
const TREATS = {
  x2: { n: 'Медове печиво', d: 'Прибуток ферми ×2 на 10 хв. Кожне наступне: +1 до множника (до ×11), далі +час' },
  warp: { n: 'Пісочний годинник', d: 'Одразу дохід ферми за 1 годину' },
  auto: { n: 'Свисток', d: 'Зграя тапає за тебе 1 хв (8 тапів/с)' }
};
// Permanent upgrades for tennis balls and platinum sheep; they survive retirement.
// Every toy and platinum wonder has levels now: the first level is what it used to be, each next one costs more.
const TOYS = [
  { id: 'squeak', art: 'ball', n: 'М’ячик-пищалка', d: l => `Тапи ×${num(Math.pow(3, l))}`, cost: 4, k: 1.9, max: 30 },
  { id: 'frisbee', art: 'frisbee', n: 'Фрісбі', d: l => `Золоті вівці на ${30 * l}% частіше`, cost: 8, k: 1.9, max: 10 },
  { id: 'rope', art: 'rope', n: 'Канат', d: l => `Азарт триває ${10 + 5 * l} с`, cost: 12, k: 1.9, max: 10 },
  { id: 'cannon', art: 'cannon', n: 'Тенісна гармата', d: l => `Автотап ${2 * l} ${plural(2 * l, 'раз', 'рази', 'разів')} на секунду, завжди`, cost: 20, k: 1.9, max: 8 },
  { id: 'goose', art: 'goose', n: 'Гусак-пищалка', d: l => `Нагороди замовлень і втікачів ×${1 + 2 * l}`, cost: 30, k: 1.9, max: 15 },
  { id: 'lamp', art: 'lamp', n: 'Нічник', d: l => `Офлайн-дохід ×${1 + l}, ліміт щонайменше ${8 + 4 * l} год`, cost: 45, k: 1.9, max: 10 },
  { id: 'yarn', art: 'yarn', n: 'Вовняний клубок', d: l => `Вовна з ферми дає Містечку ×${num(Math.pow(1.5, l))}`, cost: 25, k: 1.8, max: 30, need: () => !!S.town, lock: 'Відкривається з Містечком' },
  { id: 'anchor', art: 'anchor', n: 'Гумовий якір', d: l => `Порт заробляє ×${num(Math.pow(2, l))}`, cost: 50, k: 1.8, max: 30, need: () => !!S.port, lock: 'Відкривається з Портом' },
  { id: 'flask', art: 'flask', n: 'Гумова колба', d: l => `Лабораторія заробляє ×${num(Math.pow(2, l))}`, cost: 60, k: 1.8, max: 30, need: () => !!S.lab, lock: 'Відкривається з Лабораторією' },
  { id: 'helmet', art: 'helmet', n: 'Каска', d: l => `Цехи Фабрики працюють ×${num(Math.pow(1.5, l))} швидше`, cost: 40, k: 1.8, max: 30, need: () => !!S.fab, lock: 'Відкривається з Фабрикою' }
];
const PLATS = [
  { id: 'fleece', n: 'Платинове руно', d: l => `Прибуток усіх бізнесів ×${num(Math.pow(3, l))}`, cost: 1, k: 1.7, max: 40 },
  { id: 'whistle', n: 'Платиновий свисток', d: l => `Усі цикли бізнесів ×${num(Math.pow(1.5, l))} швидші`, cost: 2, k: 1.7, max: 25 },
  { id: 'collar', n: 'Платиновий нашийник', d: l => `Кожна медаль дає +${2 + l}% замість +2%`, cost: 3, k: 1.8, max: 20 },
  { id: 'larder', n: 'Платинова комора', d: l => `Ласощі й бусти діють ×${1 + l} довше`, cost: 4, k: 2, max: 5 },
  { id: 'star', n: 'Платинова зірка', d: l => `Прибуток ферми ×${num(Math.pow(10, l))}`, cost: 6, k: 1.8, max: 30 }
];
// ---- Endless levels ----
// Past an item's old max the levels go on; the price exponent grows quadratically (max + e + e(e+1)/12 for e
// levels over), so each next level is a bit further away but never closed. Items marked cap keep their effect
// at max (a duration, a rate, a limit), and every level over max is 🎖 Майстерність: all worlds ×1,25.
const xExp = (max, l) => l <= max ? l : max + (l - max) + (l - max) * (l - max + 1) / 12;
const MAST_L = Math.log10(1.25);
const capIds = (arr, ids) => ids.forEach(id => { const X = arr.find(x => x.id === id); if (X) X.cap = 1; });
capIds(TOYS, ['frisbee', 'rope', 'cannon', 'lamp']);
capIds(PLATS, ['larder']);
const capMap = arr => Object.fromEntries(arr.filter(x => x.cap).map(x => [x.id, x.max]));
const TOY_CAP = capMap(TOYS), PLAT_CAP = capMap(PLATS);
const itemCost = (X, l) => { const c = Math.ceil(X.cost * Math.pow(X.k, xExp(X.max, l))); return isFinite(c) ? c : null; };
// Text for a capped item past its max.
const mastX = n => { const v = Math.pow(1.25, n); return v < 100 ? (Math.round(v * 100) / 100).toString().replace('.', ',') : num(v); };
const mastTxt = (X, l, dfn) => !X.cap || l < X.max ? null : l === X.max ? `${dfn(X.max)} (макс). Далі: 🎖 Майстерність — усі світи ×1,25 за кожен рівень` : `${dfn(X.max)} (макс) · 🎖 Майстерність ${l - X.max}: усі світи ×${mastX(l - X.max)}. Далі: ще ×1,25`;
const lvTitle = (X, l, dfn) => X.cap && l > X.max ? `🎖 Майстерність ${l - X.max}: усі світи ×${mastX(l - X.max)}` : dfn(l);
// Medal shop: spending medals gives up their +2% each, in exchange for a perk that stays forever.
// Medal skills: every level costs more (base × k^level). Later skills unlock with leagues.
const PERKS = [
  { id: 'start', e: '🚀', n: 'Ранній старт', d: l => `Після перезапуску відкрито ${Math.min(10, l + 1)} перших бізнесів`, base: 5, k: 3, max: 9 },
  { id: 'pack', e: '🐕', n: 'Вірна зграя', d: l => `Менеджери ${l} ${plural(l, 'першого бізнесу', 'перших бізнесів', 'перших бізнесів')} найняті одразу після перезапуску`, base: 8, k: 3, max: 10 },
  { id: 'pantry', e: '🍪', n: 'Комора', d: l => `+${l} медове печиво щодня`, base: 6, k: 4, max: 5 },
  { id: 'nose', e: '👃', n: 'Довгий нюх', d: l => `Бусти тривають на ${25 * l}% довше`, base: 5, k: 2.5, max: 12 },
  { id: 'gold', e: '✨', n: 'Золоте чуття', d: l => `Золоті вівці на ${15 * l}% частіше`, base: 6, k: 2.6, max: 10 },
  { id: 'night', e: '🌙', n: 'Нічна зміна', d: l => `Офлайн-ліміт ${8 + 4 * l} год`, base: 8, k: 2.6, max: 10 },
  { id: 'bark', e: '🥁', n: 'Гучний гавкіт', d: l => `Тапи ×${num(Math.pow(2, l))}`, base: 60, k: 3, max: 20, league: 1 },
  { id: 'herd', e: '🐑', n: 'Пастуша інтуїція', d: l => `Прибуток усіх бізнесів ×${num(Math.pow(1.5, l))}`, base: 150, k: 2.4, max: 30, league: 3 },
  { id: 'spirit', e: '🏆', n: 'Чемпіонський дух', d: l => `Кожна медаль сильніша на +${num(0.5 * l)}%`, base: 2500, k: 4, max: 8, league: 5 }
];
capIds(PERKS, ['start', 'pack', 'pantry', 'nose', 'gold', 'night']);
const PERK_CAP = capMap(PERKS);
// Perk prices are logs: medals run to 10^500+, far past what a plain number holds.
// Past max each level adds 2,5·e(e+1) more orders of magnitude: with 10^540 medals that is ~14 levels per perk,
// and a few more after every reset (affordable levels grow like the square root of the medal log).
const perkCostL = (P, l) => { const e = Math.max(0, l - P.max); return Math.log10(P.base) + Math.min(l, P.max) * Math.log10(P.k) + e * Math.log10(P.k) + 2.5 * e * (e + 1); };
// Leagues: the long-term ladder. Climb by lifetime medals; each league doubles all income for good and opens new skills.
const LEAGUE_NAMES = [['Аматорська ліга', '🐾'], ['Районна ліга', '🥉'], ['Обласна ліга', '🥈'], ['Національна ліга', '🥇'], ['Європейська ліга', '🏆'],
  ['Світова ліга', '🌍'], ['Ліга легенд', '👑'], ['Зал слави', '🌟'], ['Безсмертні', '🚀']];
const leagueAt = i => i ? Math.log10(25) + i - 1 : ZERO; // log of lifetime medals
const leagueName = i => i < LEAGUE_NAMES.length ? LEAGUE_NAMES[i][0] : `Безсмертні ${roman(i - LEAGUE_NAMES.length + 2)}`;
const leagueIcon = i => LEAGUE_NAMES[Math.min(i, LEAGUE_NAMES.length - 1)][1];
const leagueReward = i => ({ balls: 2 + 3 * i, plat: Math.floor(i / 2), x2: 1 + Math.floor(i / 3) });
const leagueFor = m => m >= leagueAt(1) ? Math.floor(m - leagueAt(1) + 1e-9) + 1 : 0;
const lLeague = () => (S.league || 0) * L2;

// Event worlds: a parallel economy for 3 days, then the next world. The farm keeps running meanwhile.
const WORLDS = [
  { id: 'winter', e: '❄️', name: 'Зимові Карпати', cur: '❄️',
    biz: ['Катання на санях', 'В’язальна хатинка', 'Какао-кіоск', 'Лижна школа', 'Зимовий ярмарок'],
    mgr: ['Сніжок', 'Хуртовина', 'Зефірка', 'Слалом', 'Ялинка'] },
  { id: 'sea', e: '🌊', name: 'Морське узбережжя', cur: '🐚',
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
  { p: 1e6, r: { x2: 1 } },
  { p: 1e8, r: { x2: 1, warp: 1, balls: 2 } },
  { p: 5e9, r: { balls: 3, auto: 1 } },
  { p: 5e11, r: { balls: 5, medals: 2 } },
  { p: 5e14, r: { balls: 8, warp: 2, plat: 1 } },
  { p: 5e15, r: { balls: 10, plat: 2 } }
];
// Town (opens in the 3rd league) and Factory (opens with the town's Export house). Both stay forever.
const TOWN_LEAGUE = 3;
const TOWN_BIZ = [
  { name: 'Вовняна крамниця', m: 'Пряжа', cost: 10, coef: 1.11, time: 2, rev: 3, mgr: 500 },
  { name: 'Ательє', m: 'Голка', cost: 400, coef: 1.12, time: 8, rev: 150, mgr: 2e4 },
  { name: 'Сирний ресторан', m: 'Бринза', cost: 2e4, coef: 1.12, time: 25, rev: 5000, mgr: 1e6 },
  { name: 'Фестивальна сцена', m: 'Оплеск', cost: 1e6, coef: 1.12, time: 80, rev: 2e5, mgr: 5e7 },
  { name: 'Експортний дім', m: 'Митниця', cost: 2e8, coef: 1.13, time: 240, rev: 3e7, mgr: 1e10 }
];
const FAB_BIZ = [
  { name: 'Прядильня', m: 'Веретено', cost: 20, coef: 1.12, time: 3, rev: 5, mgr: 1000 },
  { name: 'Ткацька майстерня', m: 'Човник', cost: 1000, coef: 1.12, time: 12, rev: 300, mgr: 6e4 },
  { name: 'Фабрика іграшок', m: 'Пищик', cost: 6e4, coef: 1.13, time: 40, rev: 1.2e4, mgr: 4e6 },
  { name: 'Сироварня', m: 'Моцарела', cost: 4e6, coef: 1.13, time: 120, rev: 6e5, mgr: 2.5e8 },
  { name: 'Логістичний склад', m: 'Фура', cost: 3e8, coef: 1.14, time: 360, rev: 3e7, mgr: 2e10 }
];
// Port (opens with the factory's Logistics depot) and Lab (opens with the port's Trade fleet).
const PORT_BIZ = [
  { name: 'Причал', m: 'Канат', cost: 30, coef: 1.12, time: 3, rev: 8, mgr: 1500 },
  { name: 'Портовий кран', m: 'Гак', cost: 1500, coef: 1.12, time: 12, rev: 450, mgr: 9e4 },
  { name: 'Вантажне судно', m: 'Якір', cost: 9e4, coef: 1.13, time: 40, rev: 1.8e4, mgr: 6e6 },
  { name: 'Маяк', m: 'Промінь', cost: 6e6, coef: 1.13, time: 120, rev: 9e5, mgr: 4e8 },
  { name: 'Торговий флот', m: 'Адмірал', cost: 5e8, coef: 1.14, time: 360, rev: 5e7, mgr: 3e10 }
];
const LAB_BIZ = [
  { name: 'Дослідна станція', m: 'Пробірка', cost: 50, coef: 1.12, time: 3, rev: 12, mgr: 2500 },
  { name: 'Теплиця', m: 'Паросток', cost: 2500, coef: 1.12, time: 12, rev: 700, mgr: 1.5e5 },
  { name: 'Робомайстерня', m: 'Шестерня', cost: 1.5e5, coef: 1.13, time: 40, rev: 3e4, mgr: 1e7 },
  { name: 'Антенна станція', m: 'Сигнал', cost: 1e7, coef: 1.13, time: 120, rev: 1.5e6, mgr: 7e8 },
  { name: 'Вежа науки', m: 'Кварк', cost: 8e8, coef: 1.14, time: 360, rev: 8e7, mgr: 5e10 }
];
// Endless research in the Lab: each level doubles one part of the empire. Prices are logs of lab ideas.
const RESEARCH = [
  { id: 'farm', e: '🏡', n: 'Генетика овець', d: 'прибуток Ферми', c0: 2 },
  { id: 'tap', e: '👆', n: 'Нейросвисток', d: 'сила тапу на Фермі', c0: 2.5 },
  { id: 'town', e: '🏘', n: 'Урбаністика', d: 'прибуток Містечка', c0: 3 },
  { id: 'fab', e: '🏭', n: 'Автоматизація', d: 'прибуток Фабрики', c0: 3.5 },
  { id: 'port', e: '\uE009', n: 'Навігація', d: 'прибуток Порту', c0: 4 }
];
const resCost = (R, l) => R.c0 + 0.8 * l + 0.03 * l * l;
prepBiz(EV_BIZ); prepBiz(TOWN_BIZ); prepBiz(FAB_BIZ); prepBiz(PORT_BIZ); prepBiz(LAB_BIZ);
const img = (src, cls) => { const i = new Image(); i.src = src; i.alt = ''; i.draggable = false; if (cls) i.className = cls; i.decoding = 'async'; return i; };
