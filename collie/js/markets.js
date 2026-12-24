'use strict';
// ================= STARS, ROADS, NEWS =================
// ⭐ buys roads (permanent), hype and contracts (short), the star tower. News boost or hurt a world for a few minutes.
const MK_W = { main: { e: '🏡', n: 'Ферма' }, town: { e: '🏘', n: 'Містечко' }, fab: { e: '🏭', n: 'Фабрика' }, port: { e: '\uE009', n: 'Порт' }, lab: { e: '\uE00A', n: 'Лабораторія' } };
// A road level: ×3 for good, plus a share of the world's own log up to level 20, so roads never fade.
const ROUTE_L = L3, ROUTE_SC = 0.0015, ROUTE_SCAP = 20;
const HYPE_C = 3, HYPE_X = 10, DEAL_X = 25, FIX_C = 1; // hype: price and multiplier; contract multiplier; price of a fix
const mkOpen = k => k === 'main' || !!(LD[k] && LD[k].st());
const routeLv = k => S.mk.route[k] || 0;
const roadsSum = () => W5.reduce((a, k) => a + routeLv(k), 0);
const lRoadAt = (k, l) => l * ROUTE_L + ROUTE_SC * Math.min(l, ROUTE_SCAP) * autoT(k);
const lRoad = k => lRoadAt(k, routeLv(k));
const routeCost = l => Math.ceil(2 * Math.pow(1.35, l));
const mkEvL = k => { let l = 0; const t = now(); for (const e of S.mk.ev) if (e.k === k && e.until > t) l += e.l; return l; };
// Everything that multiplies a world from outside: head manager, legacy of old saves, roads, news, Council.
// News and hype work only while playing.
const lLegacy = k => S.legacy + S.legacySh * autoT(k);
const lMk = k => lAuto(k) + lLegacy(k) + lRoad(k) + (offlineCalc ? 0 : mkEvL(k)) + lWorld() + lRadaSh(k);
const mkHot = k => { const t = now(); return mkOpen(k) && S.mk.ev.some(e => e.k === k && e.until > t && e.l > 0); };
const mkAction = () => { const t = now(); return S.mk.news.some(n => (n.deal || n.fix) && !n.done && n.until > t); };
const incL = k => k === 'main' ? perSec() : lPerSec(k);
const supN = n => String(n).replace(/\d/g, d => SUP[d]);
const xN = l => l < 3 ? num(Math.round(Math.pow(10, l) * 100) / 100) : numL(l);
const mkInt = (a, b) => Math.floor(rand(a, b + 1));
const mkPick = a => a[Math.floor(Math.random() * a.length)];
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
let mkNextNews = now() + rand(90, 200) * 1000, mkMagToast = 0;
// +1⭐ for every new power of ten in any world, from the town on (before that the marks only follow along).
// A token bucket keeps a sudden jump from paying hundreds: at most MAG_H records an hour are rewarded.
const MAG_H = 60;
let magBank = MAG_H, magAt = now();
function mkMags() {
  const M = S.mk; let gain = 0, best = null;
  const on = townUnlocked();
  for (const k of W5) {
    if (!mkOpen(k)) continue;
    const f = Math.floor(k === 'main' ? S.total : LD[k].st().total);
    if (!(f >= 1)) continue;
    if (!on || M.mag[k] === undefined) { M.mag[k] = Math.max(f, M.mag[k] || 0); continue; }
    if (f > M.mag[k]) { gain += f - M.mag[k]; best = { k, f }; M.mag[k] = f; }
  }
  magBank = Math.min(MAG_H, magBank + (now() - magAt) / 3600e3 * MAG_H); magAt = now();
  gain = Math.min(gain, Math.floor(magBank));
  if (!gain) return;
  magBank -= gain; addStars(gain); wiTake(0.003 * gain, 'me');
  const tn = now();
  if (tn - mkMagToast > 15000 && !document.hidden) { mkMagToast = tn; toast(`⭐ Рекорд: ${MK_W[best.k].e} ${MK_W[best.k].n} — уже 10${supN(best.f)} за весь час · +${gain}⭐`); sfx.magnitude(); }
  mapLive();
}
const NEWS_UP = ['🎪 Ярмарок', '🚢 Іноземні купці скуповують усе', '📱 Блогерка зняла ролик — черги до каси', '🌾 Свято врожаю', '🎉 Місто гуляє', '🏆 Твій товар переміг на виставці'];
const NEWS_DOWN = ['⛈️ Шторм перекрив дороги', '🪧 Страйк вантажників', '🐛 Шкідники в коморах', '🔌 Вимкнули світло'];
function mkNews() {
  const M = S.mk, open = W5.filter(mkOpen), k = mkPick(open), W = MK_W[k], r = Math.random(), tn = now();
  const id = tn.toString(36) + mkInt(0, 999);
  let n;
  if (r < 0.5) {
    const m = mkPick([3, 4, 5, 8]), sec = mkInt(120, 240), before = incL(k);
    M.ev.push({ k, l: Math.log10(m), until: tn + sec * 1000 });
    n = { t: `${mkPick(NEWS_UP)}: ${W.e} ${W.n} ×${m} на ${Math.round(sec / 60)} хв`, k, good: 1 };
    if (world === k && $('modal').hidden) setTimeout(() => burst(k, before, 'Добра новина!'), 300);
  } else if (r < 0.68) {
    n = { t: `🤝 Купець пропонує контракт: ${W.e} ${W.n} ×${DEAL_X} на 3 хв за 2⭐`, k, deal: { c: 2, m: DEAL_X, sec: 180 }, until: tn + 150000 };
  } else if (r < 0.84) {
    M.ev.push({ k, l: Math.log10(0.5), until: tn + 90000, id });
    n = { t: `${mkPick(NEWS_DOWN)}: ${W.e} ${W.n} ×0,5 на 1,5 хв. Залагодь за 1⭐`, k, fix: id, until: tn + 90000, bad: 1 };
  } else {
    const g = mkInt(1, 3); addStars(g); wiTake(0.002 * g, 'me');
    n = { t: `📰 Газета написала про твою імперію: +${g}⭐`, good: 1 };
  }
  n.at = tn; n.id = id; M.news.unshift(n); if (M.news.length > 8) M.news.length = 8;
  toast(n.t + (n.deal || n.fix ? ' · Імперія' : ''), n.deal || n.fix ? () => toEmp('mk') : null);
  if (n.bad) sfx.error(); else sfx.sparkle();
  mapLive(true);
}
function mkEvents(tn) {
  mkMags();
  if (S.mk.ev.some(e => e.until <= tn)) S.mk.ev = S.mk.ev.filter(e => e.until > tn);
  if (tn > mkNextNews && townUnlocked()) { mkNextNews = tn + rand(150, 330) * 1000; mkNews(); }
  const wb = $('worlds');
  wb.querySelectorAll('button[data-k]').forEach(b => b.classList.toggle('hot', mkHot(b.dataset.k)));
  rivalMoves(tn);
  const md = wb.querySelector('.wd-map .dot'); if (md) md.hidden = !mkAction();
}
// Big centre-screen "×N" with income before → after: the boost you bought, made visible.
function burst(k, before, title, snd) {
  const after = incL(k), d = after - before, W = MK_W[k];
  const el = h('div', { class: 'burst', role: 'status' },
    h('div', { class: 'burst-x' }, has(before) && d > 0.001 ? '×' + xN(d) : '🚀'), h('b', null, title),
    has(before) ? h('small', null, `${W.e} ${W.n}: ${money(before)}/с → ${money(after)}/с`) : null);
  document.querySelectorAll('.burst').forEach(x => x.remove());
  document.body.append(el); setTimeout(() => el.remove(), 2400);
  const dx = has(before) && d > 0.001 ? d : 1; if (snd) sfx[snd](); else sfx.burst(dx); buzz(dx >= 2 ? [40, 30, 80, 40, 120] : [40, 30, 80]); confetti(innerWidth / 2, innerHeight * 0.36, 40);
}
// ---- ⭐ from the Council: a steady income per minute, from the town on ----
// Base 1/хв, +0,5 per extra open world, +1 per level of the 🗼 Зоряна вежа. A tower level costs 25·(l+1)⭐, so it pays
// back in 25·(l+1) minutes. ×(1…2) when you are behind the Council leader, ×1,5 while you tap; offline half the base.
const TOWER_SOFT = 20, STAR_TAP = 1.5, STAR_OFF = 0.5;
const towerCost = l => l < TOWER_SOFT ? 25 * (l + 1) : Math.ceil(25 * (l + 1) * (1 + (l - TOWER_SOFT + 1) / 4)); // past 20 it climbs faster
function starParts() {
  const on = townUnlocked(), worlds = W5.filter(mkOpen).length;
  const p = { base: on ? 1 : 0, worlds: on ? 0.5 * Math.max(0, worlds - 1) : 0, tower: on ? S.star.tw : 0, behind: 1, tap: 1 };
  p.sum = p.base + p.worlds + p.tower;
  if (on && S.wi.riv.length) { const lead = Math.max(...S.wi.riv.map(r => r.v)); if (lead > S.wi.me) p.behind = 1 + Math.min(1, (lead - S.wi.me) / Math.max(1, lead)); }
  if (on && now() - lastTap < 3000) p.tap = STAR_TAP;
  p.rate = p.sum * p.behind * p.tap; // per minute
  return p;
}
const starRate = () => starParts().rate; // ⭐ per minute right now
const starRateTxt = () => { const r = starRate(); return r >= 10 ? num(Math.round(r)) : String(Math.round(r * 10) / 10).replace('.', ','); };
function starTick(dt, off) {
  if (!(dt > 0) || !townUnlocked()) return 0;
  const P = starParts(), g = (off ? P.sum * STAR_OFF : P.rate) * dt / 60;
  addStars(g); S.star.got += g;
  return g;
}
function buyTower(btn) {
  const l = S.star.tw;
  if (!townUnlocked()) { deny(btn); return toast('🗼 Зоряна вежа відкривається разом з Містечком'); }
  if (!spendStars(towerCost(l), btn)) return;
  S.star.tw = l + 1; celebrate(`🗼 Зоряна вежа ${roman(l + 1)}: +1⭐ щохвилини (тепер +${starRate().toFixed(1)}/хв)`, 'fanfare'); save(); openMap(true);
}
const MK_ACC = { town: 'Містечко', fab: 'Фабрику', port: 'Порт', lab: 'Лабораторію' };
const MK_GEN = { main: 'Ферми', town: 'Містечка', fab: 'Фабрики', port: 'Порту', lab: 'Лабораторії' };
function buyRoute(k, btn) {
  const l = routeLv(k), c = routeCost(l);
  if (!spendStars(c, btn)) return;
  const before = incL(k); S.mk.route[k] = l + 1;
  burst(k, before, `Дорога до ${MK_GEN[k] || MK_W[k].n} ${roman(l + 1)}`); save(); openMap(true);
}
function hype(k, btn) {
  if (!spendStars(HYPE_C, btn)) return;
  const before = incL(k);
  S.mk.ev.push({ k, l: Math.log10(HYPE_X), until: now() + 180000, hype: 1 }); S.mk.hypes++; wiTake(0.01, 'me');
  burst(k, before, `Ажіотаж: ${MK_W[k].n} ×${HYPE_X} на 3 хв!`); save(); openMap(true);
}
function takeDeal(n, btn) {
  if (n.done || n.until <= now()) return deny(btn);
  if (!spendStars(n.deal.c, btn)) return;
  const before = incL(n.k); n.done = 1;
  S.mk.ev.push({ k: n.k, l: Math.log10(n.deal.m), until: now() + n.deal.sec * 1000 }); wiNews(n);
  burst(n.k, before, n.riv ? 'Альянс укладено!' : 'Контракт підписано!'); save(); openMap(true);
}
function fixNews(n, btn) {
  if (n.done || n.until <= now()) return deny(btn);
  if (!spendStars(FIX_C, btn)) return;
  const before = incL(n.k); n.done = 1; S.mk.ev = S.mk.ev.filter(e => e.id !== n.fix); wiNews(n);
  burst(n.k, before, n.riv ? 'Атаку відбито!' : 'Проблему залагоджено'); save(); openMap(true);
}
