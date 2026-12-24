'use strict';
// ================= MARKETS & INFLUENCE =================
// Every world has a market whose price drifts (×0,7 … ×2,5), news that boost or hurt it, and roads
// bought with ⭐ Influence. Influence comes from each new power of ten any world reaches.
const MK_KEYS = ['main', 'town', 'fab', 'port', 'lab'];
const MK_W = { main: { e: '🏡', n: 'Ферма' }, town: { e: '🏘', n: 'Містечко' }, fab: { e: '🏭', n: 'Фабрика' }, port: { e: '', n: 'Порт' }, lab: { e: '', n: 'Лабораторія' } };
const ROUTE_L = Math.log10(3), HYPE_C = 3, HYPE_L = 1, FIX_C = 1;
const MK_SK = [
  { id: 'an', e: '🕵️', n: 'Аналітик', d: 'новини приходять частіше', max: 3, c: l => 8 * Math.pow(2, l) },
  { id: 'long', e: '🎪', n: 'Довгі свята', d: 'добрі новини тривають на 50% довше', max: 3, c: l => 8 * Math.pow(2, l) },
  { id: 'brk', e: '📈', n: 'Брокер', d: 'ціни на всіх ринках у середньому вищі', max: 5, c: l => 10 * Math.pow(2, l) },
  { id: 'pr', e: '📣', n: 'Піар', d: 'Ажіотаж дає ×20 замість ×10', max: 1, c: () => 40 }
];
const mkSkRaw = id => (S.mk.sk && S.mk.sk[id]) || 0;
const mkSk = id => { const K = MK_SK.find(x => x.id === id); return Math.min(mkSkRaw(id), K ? K.max : Infinity); };
MK_SK.forEach(K => { K.cap = 1; });
const mkMean = () => 0.06 + 0.03 * mkSk('brk');
function mkStep(x) { return Math.min(0.4, Math.max(-0.15, x + (mkMean() - x) * 0.2 + (Math.random() + Math.random() + Math.random() - 1.5) * 0.09)); }
const mkPrice = {}, mkHist = {};
MK_KEYS.forEach(k => { let x = 0.06; mkHist[k] = []; for (let i = 0; i < 40; i++) { x = Math.min(0.4, Math.max(-0.15, x + (0.06 - x) * 0.2 + (Math.random() + Math.random() + Math.random() - 1.5) * 0.09)); mkHist[k].push(x); } mkPrice[k] = x; });
const mkOpen = k => k === 'main' || !!(LD[k] && LD[k].st());
const routeLv = k => S.mk.route[k] || 0;
const routeCost = l => Math.ceil(2 * Math.pow(1.35, l));
const mkEvL = k => { let l = 0; const t = now(); for (const e of S.mk.ev) if (e.k === k && e.until > t) l += e.l; return l; };
// Log multiplier a world gets from its market. Roads count offline too; prices and news only while playing.
// 🎖 Майстерність: every level past the max of a capped skill, toy or agent: all worlds ×1,25.
function mastery() {
  let n = 0; const add = (arr, lv) => arr.forEach(X => { if (X.cap) n += Math.max(0, lv(X.id) - X.max); });
  add(TOYS, id => S.toyLv[id] || 0); add(PLATS, id => S.platLv[id] || 0); add(PERKS, id => S.perks[id] || 0);
  add(MK_SK, mkSkRaw); add(AP_UP, apRaw);
  if (S.eco && S.eco.ag) for (const id in AGENTS) n += Math.max(0, (S.eco.ag[id].lv || 0) - AGENTS[id].max);
  return n;
}
const lMk = k => lAuto(k) + mastery() * MAST_L + (S.mk ? routeLv(k) * ROUTE_L + (offlineCalc ? 0 : mkPrice[k] + mkEvL(k)) + lEco(k) + lStake() + lWorld() + lRadaSh(k) : 0);
const mkHot = k => { const t = now(); return mkOpen(k) && S.mk.ev.some(e => e.k === k && e.until > t && e.l > 0); };
const mkAction = () => { const t = now(); return S.mk.news.some(n => (n.deal || n.fix) && !n.done && n.until > t); };
const incL = k => k === 'main' ? perSec() : lPerSec(k);
const mkMoney = (k, a) => k === 'main' ? money(a) : lMoney(k, a);
const supN = n => String(n).replace(/\d/g, d => SUP[d]);
const xN = l => l < 3 ? num(Math.round(Math.pow(10, l) * 100) / 100) : numL(l);
const mkInt = (a, b) => Math.floor(rand(a, b + 1));
const mkPick = a => a[Math.floor(Math.random() * a.length)];
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
let mkNextTick = 0, mkNextNews = now() + rand(90, 200) * 1000, mkMagToast = 0;
function mkTick(tn) {
  mkNextTick = tn + 15000;
  MK_KEYS.forEach(k => { mkPrice[k] = mkStep(mkPrice[k]); mkHist[k].push(mkPrice[k]); if (mkHist[k].length > 40) mkHist[k].shift(); });
  S.mk.ev = S.mk.ev.filter(e => e.until > tn);
}
// +1 ⭐ for every new power of ten in any world.
function mkMags() {
  const M = S.mk; let gain = 0, best = null;
  for (const k of MK_KEYS) {
    if (!mkOpen(k)) continue;
    const f = Math.floor(k === 'main' ? S.total : LD[k].st().total);
    if (!(f >= 1)) continue;
    if (M.mag[k] === undefined) { M.mag[k] = f; continue; }
    if (f > M.mag[k]) { gain += Math.min(f - M.mag[k], 60); best = { k, f }; M.mag[k] = f; }
  }
  if (!gain) return;
  M.inf += gain; M.earned += gain; wiTake(0.003 * gain, 'me');
  const tn = now();
  if (tn - mkMagToast > 15000 && !document.hidden) { mkMagToast = tn; toast(`⭐ Рекорд: ${MK_W[best.k].e} ${MK_W[best.k].n} — уже 10${supN(best.f)} за весь час · +${gain}⭐`); sfx.magnitude(); }
  mapLive();
}
const NEWS_UP = ['🎪 Ярмарок', '🚢 Іноземні купці скуповують усе', '📱 Блогерка зняла ролик — черги до каси', '🌾 Свято врожаю', '🎉 Місто гуляє', '🏆 Твій товар переміг на виставці'];
const NEWS_DOWN = ['⛈️ Шторм перекрив дороги', '🪧 Страйк вантажників', '🐛 Шкідники в коморах', '🔌 Вимкнули світло'];
function mkNews() {
  const M = S.mk, open = MK_KEYS.filter(mkOpen), k = mkPick(open), W = MK_W[k], r = Math.random(), tn = now();
  const id = tn.toString(36) + mkInt(0, 999);
  let n;
  if (r < 0.5) {
    const m = mkPick([3, 4, 5, 8]), sec = Math.round(mkInt(120, 240) * (1 + 0.5 * mkSk('long'))), before = incL(k);
    M.ev.push({ k, l: Math.log10(m), until: tn + sec * 1000 });
    n = { t: `${mkPick(NEWS_UP)}: ${W.e} ${W.n} ×${m} на ${Math.round(sec / 60)} хв`, k, good: 1 };
    if (world === k && $('modal').hidden) setTimeout(() => burst(k, before, 'Добра новина на ринку!'), 300);
  } else if (r < 0.68) {
    n = { t: `🤝 Купець пропонує контракт: ${W.e} ${W.n} ×${25 + 5 * agLv('deal')} на 3 хв за 2⭐`, k, deal: { c: 2, m: 25 + 5 * agLv('deal'), sec: 180 }, until: tn + 150000 };
  } else if (r < 0.84) {
    M.ev.push({ k, l: Math.log10(0.5), until: tn + 90000, id });
    n = { t: `${mkPick(NEWS_DOWN)}: ${W.e} ${W.n} ×0,5 на 1,5 хв. Залагодь за 1⭐`, k, fix: id, until: tn + 90000, bad: 1 };
  } else {
    const g = mkInt(1, 3); M.inf += g; M.earned += g; wiTake(0.002 * g, 'me');
    n = { t: `📰 Газета написала про твою імперію: +${g}⭐`, good: 1 };
  }
  n.at = tn; n.id = id; M.news.unshift(n); if (M.news.length > 8) M.news.length = 8;
  toast(n.t + (n.deal || n.fix ? ' · Імперія → Ринки' : ''), n.deal || n.fix ? () => toEmp('mk') : null);
  if (n.bad) sfx.error(); else sfx.sparkle();
  mapLive(true);
}
function mkEvents(tn) {
  mkMags();
  if (tn > mkNextNews && townUnlocked()) { mkNextNews = tn + rand(150, 330) * 1000 / (1 + 0.35 * mkSk('an') + 0.1 * agLv('deal')); mkNews(); }
  const wb = $('worlds');
  wb.querySelectorAll('button[data-k]').forEach(b => b.classList.toggle('hot', mkHot(b.dataset.k)));
  dealerRun(); rivalMoves(tn);
  const md = wb.querySelector('.wd-map .dot'); if (md) md.hidden = !mkAction();
}
// Big centre-screen "×N" with income before → after: the boost you bought, made visible.
function burst(k, before, title, snd) {
  const after = incL(k), d = after - before, W = MK_W[k];
  const el = h('div', { class: 'burst', role: 'status' },
    h('div', { class: 'burst-x' }, has(before) && d > 0.001 ? '×' + xN(d) : '🚀'), h('b', null, title),
    has(before) ? h('small', null, `${W.e} ${W.n}: ${mkMoney(k, before)}/с → ${mkMoney(k, after)}/с`) : null);
  document.querySelectorAll('.burst').forEach(x => x.remove());
  document.body.append(el); setTimeout(() => el.remove(), 2400);
  const dx = has(before) && d > 0.001 ? d : 1; if (snd) sfx[snd](); else sfx.burst(dx); buzz(dx >= 2 ? [40, 30, 80, 40, 120] : [40, 30, 80]); confetti(innerWidth / 2, innerHeight * 0.36, 40);
}
function mkSpend(c, btn) { if (S.mk.inf < c) { deny(btn); toast(`Треба ${c}⭐ Зірок, є ${Math.floor(S.mk.inf)}. Зірки капають щохвилини (+${starRate().toFixed(1)}/хв) і за нові розряди ×10`); return false; } S.mk.inf -= c; return true; }
// ---- ⭐ Зірки: a steady income per minute that grows with the empire ----
// Base 1/хв, +0,5 per extra open world, +0,25 per offshore, +1 per level of the 🗼 Зоряна вежа (bought with ⭐:
// capital never piled up, the oligarchy agent spends it). Level l costs 25·(l+1)⭐, so it pays back in 25·(l+1) minutes.
// Online it is ×(1…2) when you are behind the Rada leader and ×1,5 while you tap. Offline it runs at half the base.
// Extra stars: new powers of ten, gold sheep, orders, the daily chest and Rada rewards. Agents never spend stars.
const TOWER_MAX = Infinity, TOWER_SOFT = 20, STAR_TAP = 1.5, STAR_OFF = 0.5;
const towerCost = l => l < TOWER_SOFT ? 25 * (l + 1) : Math.ceil(25 * (l + 1) * (1 + (l - TOWER_SOFT + 1) / 4)); // past 20 it climbs faster
function starParts() {
  const on = townUnlocked(), E = S.eco, worlds = MK_KEYS.filter(mkOpen).length;
  const p = { base: on ? 1 : 0, worlds: on ? 0.5 * Math.max(0, worlds - 1) : 0, off: on && E && E.on ? 0.25 * Math.min(E.off, 20) : 0, tower: on ? S.star.tw : 0, behind: 1, tap: 1 };
  p.sum = p.base + p.worlds + p.off + p.tower;
  if (on && S.wi && S.wi.riv.length) { const lead = Math.max(...S.wi.riv.map(r => r.v)); if (lead > S.wi.me) p.behind = 1 + Math.min(1, (lead - S.wi.me) / Math.max(1, lead)); }
  if (on && now() - lastTap < 3000) p.tap = STAR_TAP;
  p.rate = p.sum * p.behind * p.tap; // per minute
  return p;
}
const starRate = () => starParts().rate; // ⭐ per minute right now
const starRateTxt = () => { const r = starRate(); return r >= 10 ? num(Math.round(r)) : String(Math.round(r * 10) / 10).replace('.', ','); };
function starTick(dt, off) {
  if (!(dt > 0) || !townUnlocked()) return 0;
  const P = starParts(), g = (off ? P.sum * STAR_OFF : P.rate) * dt / 60;
  S.mk.inf += g; S.mk.earned += g; S.star.got += g;
  return g;
}
// Small star rewards for active play; returns the text to add to a toast.
function starBonus(n) { if (!townUnlocked() || !(n > 0)) return ''; S.mk.inf += n; S.mk.earned += n; return ` · +${n}⭐`; }
function buyTower(btn) {
  const l = S.star.tw; if (l >= TOWER_MAX) return;
  if (!townUnlocked()) { deny(btn); return toast('🗼 Зоряна вежа відкривається разом із Зірками'); }
  if (!mkSpend(towerCost(l), btn)) return;
  S.star.tw = l + 1; celebrate(`🗼 Зоряна вежа ${roman(l + 1)}: +1⭐ щохвилини (тепер +${starRate().toFixed(1)}/хв)`, 'fanfare'); save(); openMap(true);
}
const MK_ACC = { town: 'Містечко', fab: 'Фабрику', port: 'Порт', lab: 'Лабораторію' };
const MK_GEN = { main: 'Ферми', town: 'Містечка', fab: 'Фабрики', port: 'Порту', lab: 'Лабораторії' };
function buyRoute(k, btn) {
  const l = routeLv(k), c = routeCost(l); if (!mkSpend(c, btn)) return;
  const before = incL(k); S.mk.route[k] = l + 1;
  burst(k, before, `Дорога до ${MK_GEN[k] || MK_W[k].n} ${roman(l + 1)}`); save(); openMap(true);
}
function hype(k, btn) {
  if (!mkSpend(HYPE_C, btn)) return;
  const before = incL(k), m = mkSk('pr') ? Math.log10(20) : HYPE_L;
  S.mk.ev.push({ k, l: m, until: now() + 180000, hype: 1 }); S.mk.hypes++; wiTake(0.01, 'me');
  burst(k, before, `Ажіотаж: ${MK_W[k].n} ×${mkSk('pr') ? 20 : 10} на 3 хв!`); save(); openMap(true);
}
function takeDeal(n, btn) {
  if (n.done || n.until <= now()) return deny(btn);
  if (!mkSpend(n.deal.c, btn)) return;
  const before = incL(n.k); n.done = 1;
  S.mk.ev.push({ k: n.k, l: Math.log10(n.deal.m), until: now() + n.deal.sec * 1000 }); wiNews(n);
  burst(n.k, before, n.riv ? 'Альянс укладено!' : 'Контракт підписано!'); save(); openMap(true);
}
function fixNews(n, btn) {
  if (n.done || n.until <= now()) return deny(btn);
  if (!mkSpend(FIX_C, btn)) return;
  const before = incL(n.k); n.done = 1; S.mk.ev = S.mk.ev.filter(e => e.id !== n.fix); wiNews(n);
  burst(n.k, before, n.riv ? 'Атаку відбито!' : 'Проблему залагоджено'); save(); openMap(true);
}
function buyMkSk(K, btn) {
  const l = mkSkRaw(K.id);
  if (!mkSpend(K.c(l), btn)) return;
  S.mk.sk[K.id] = l + 1; celebrate(`${K.e} ${K.n} ${roman(l + 1)}: ${lvTitle(K, l + 1, () => K.d)}`, 'fanfare'); save(); openMap(true);
}
function spark(arr) {
  const w = 84, hh = 22, mn = -0.15, mx = 0.4, y = v => (hh - (v - mn) / (mx - mn) * hh).toFixed(1);
  const pts = arr.map((v, i) => `${(i / (arr.length - 1) * w).toFixed(1)},${y(v)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${hh}" aria-hidden="true"><line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="2 3"/><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
}
