'use strict';
// ================= HAPTICS & SOUND =================
function buzz(p) { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; if (SET.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
// Graph: voices → sfxBus / musicBus → master → soft limiter → speakers. An echo send gives big moments a tail.
let AC = null, master = null, sfxBus = null, musicBus = null, echoIn = null, noiseBuf = null;
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      const lim = AC.createDynamicsCompressor();
      lim.threshold.value = -16; lim.knee.value = 8; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.25;
      master = AC.createGain(); master.gain.value = 0.55; master.connect(lim); lim.connect(AC.destination);
      sfxBus = AC.createGain(); sfxBus.connect(master);
      musicBus = AC.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
      echoIn = AC.createGain(); const dl = AC.createDelay(1), fb = AC.createGain(), lp = AC.createBiquadFilter(), wet = AC.createGain();
      dl.delayTime.value = 0.23; fb.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 2400; wet.gain.value = 0.5;
      echoIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(master);
      noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.6, AC.sampleRate);
      const nd = noiseBuf.getChannelData(0); for (let k = 0; k < nd.length; k++) nd[k] = Math.random() * 2 - 1;
    } catch (e) { AC = null; return null; }
  }
  if (AC.state === 'suspended' && !document.hidden) AC.resume().catch(() => {});
  return AC;
}
// One voice. o: type, vol, when, slide, wet (echo send 0..1), atk (attack s), lp (lowpass Hz), gate ('sound'|'music').
function vox(f, d, o = {}) {
  const gate = o.gate || 'sound'; if (!SET[gate]) return;
  const a = audio(); if (!a) return;
  try {
    const t = a.currentTime + (o.when || 0), osc = a.createOscillator(), g = a.createGain(), vol = Math.min(0.3, o.vol || 0.1), atk = o.atk || 0.008;
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let node = osc;
    if (o.lp) { const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; osc.connect(fl); node = fl; }
    node.connect(g); g.connect(gate === 'music' ? musicBus : sfxBus);
    if (o.wet) { const s = a.createGain(); s.gain.value = o.wet; g.connect(s); s.connect(echoIn); }
    osc.start(t); osc.stop(t + d + 0.05);
  } catch (e) {}
}
function tone(f, d = 0.08, type = 'sine', vol = 0.18, when = 0, slide, gate = 'sound') { vox(f, d, { type, vol, when, slide, gate }); }
// A soft filtered-noise swoosh (rising when up=true).
function swoosh(d = 0.45, vol = 0.07, when = 0, up = true) {
  if (!SET.sound) return; const a = audio(); if (!a || !noiseBuf) return;
  try {
    const t = a.currentTime + when, src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noiseBuf; bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(up ? 400 : 3000, t); bp.frequency.exponentialRampToValueAtTime(up ? 3200 : 500, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(bp); bp.connect(g); g.connect(sfxBus); src.start(t); src.stop(t + d + 0.05);
  } catch (e) {}
}
// Big moments duck the music for a few seconds so they stand out.
function duck(sec) {
  if (!AC || !musicBus || !SET.music) return;
  try { const t = AC.currentTime, p = musicBus.gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0.2, t + 0.08); p.linearRampToValueAtTime(1, t + sec); } catch (e) {}
}
// Anti-fatigue: the same sound repeated quickly plays quieter and shorter.
const sfxLast = {};
function again(k, ms) { const t = performance.now(), r = t - (sfxLast[k] || -1e9) < ms; sfxLast[k] = t; return r; }
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];
const MAJ = [0, 4, 7, 12, 16, 19, 24], st = (r, n) => r * Math.pow(2, n / 12);
const sfx = {
  // Ladder 0: taps and UI.
  tap(level, rhythm) { const f = PENTA[Math.min(9, Math.floor(level * 9.99))]; tone(f, 0.07, 'triangle', 0.11); if (rhythm) tone(f * 2, 0.09, 'sine', 0.07, 0.02); },
  tick() { tone(880, 0.035, 'triangle', 0.06); },
  // Ladder 1: small gains.
  coin() { tone(1318.5, 0.05, 'triangle', 0.08); tone(1760, 0.09, 'triangle', 0.08, 0.05); },
  buy() { tone(660, 0.07, 'triangle', 0.14); tone(990, 0.1, 'triangle', 0.13, 0.06); },
  sparkle() { tone(2093, 0.08, 'sine', 0.05); tone(2637, 0.1, 'sine', 0.045, 0.06); },
  bark() { tone(560, 0.09, 'square', 0.06, 0, 280); tone(600, 0.1, 'square', 0.06, 0.13, 300); },
  error() { vox(220, 0.14, { type: 'sawtooth', vol: 0.08, lp: 900, slide: 170 }); vox(165, 0.18, { type: 'sawtooth', vol: 0.08, lp: 800, when: 0.13, slide: 130 }); },
  alarm() { [0, 0.12, 0.24].forEach((w, k) => vox(k % 2 ? 900 : 700, 0.1, { type: 'square', vol: 0.05, lp: 2200, when: w })); },
  // Ladder 2: medium rewards.
  coins() { [0, 0.06, 0.12, 0.18].forEach((w, k) => vox(PENTA[5 + k], 0.09, { type: 'triangle', vol: 0.09, when: w })); },
  magnitude() { [0, 0.07, 0.14].forEach((w, k) => vox(PENTA[4 + 2 * k], 0.16, { type: 'sine', vol: 0.1, when: w, wet: 0.25 })); },
  milestone() { [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => vox(f, 0.13, { type: 'triangle', vol: 0.14, when: k * 0.07 })); },
  gold() { [1046.5, 1318.5, 1567.98, 2093].forEach((f, k) => vox(f, 0.14, { type: 'sine', vol: 0.11, when: k * 0.05, wet: 0.3 })); },
  frenzy() { PENTA.forEach((f, k) => tone(f, 0.08, 'triangle', 0.09, k * 0.03)); },
  // Ladder 3: unlocks and new features.
  fanfare() {
    const soft = again('fanfare', 2500), v = soft ? 0.6 : 1;
    [523.25, 659.25, 783.99].forEach((f, k) => vox(f, 0.14, { type: 'square', vol: 0.06 * v, lp: 3000, when: k * 0.1 }));
    vox(1046.5, soft ? 0.3 : 0.5, { type: 'square', vol: 0.07 * v, lp: 3000, when: 0.3, wet: 0.2 }); vox(783.99, soft ? 0.3 : 0.5, { type: 'triangle', vol: 0.1 * v, when: 0.3 });
  },
  // Ladder 4: the ×N burst. d = log10 of the multiplier: bigger boost → higher root, more notes, longer tail.
  burst(d) {
    if (!(d > 0)) d = 1; duck(2);
    const x = Math.min(d, 6), soft = again('burst', 1800), v = soft ? 0.6 : 1;
    const root = 392 * Math.pow(2, Math.min(x, 4) / 4), n = soft ? 3 : Math.min(7, 3 + Math.floor(x));
    if (x >= 1 && !soft) vox(130, 0.5, { type: 'sine', vol: 0.18, slide: 55 });
    for (let k = 0; k < n; k++) vox(st(root, MAJ[k]), 0.16, { type: 'triangle', vol: 0.13 * v, when: k * 0.06, wet: 0.15 });
    const tEnd = n * 0.06, hold = soft ? 0.35 : 0.5 + 0.2 * Math.min(x, 4);
    [0, 4, 7, 12].forEach(s => vox(st(root, s), hold, { type: s ? 'triangle' : 'square', vol: (s ? 0.07 : 0.05) * v, lp: 2600, when: tEnd, wet: 0.25 }));
    if (x >= 2 && !soft) [0, 0.07, 0.14, 0.21].forEach((w, k) => vox(st(root * 4, MAJ[k]), 0.25, { type: 'sine', vol: 0.045, when: tEnd + 0.15 + w, wet: 0.5 }));
    if (x >= 3 && !soft) vox(st(root * 4, 24), 0.9, { type: 'sine', vol: 0.05, when: tEnd + 0.5, wet: 0.6 });
  },
  // Ladder 5: you passed a rival in the Світова рада. rank 1 adds the top note.
  overtake(rank) {
    if (rank === undefined) try { rank = wiRank(); } catch (e) {}
    duck(2.2); sfxLast.overtake = performance.now();
    swoosh(0.4, 0.06);
    [[0, 4, 7], [5, 9, 12], [7, 11, 14]].forEach((c, j) => c.forEach(s => vox(st(523.25, s), 0.22, { type: 'triangle', vol: 0.07, when: 0.35 + j * 0.14, wet: 0.2 })));
    [0, 4, 7, 12].forEach(s => vox(st(523.25, s), 0.8, { type: 'triangle', vol: 0.06, lp: 3000, when: 0.8, wet: 0.3 }));
    if (rank === 1) vox(2093, 0.9, { type: 'sine', vol: 0.07, when: 0.95, wet: 0.5 });
  },
  // 2nd or 3rd place at the end of a season.
  podium() { duck(2.5); [0, 4, 7, 12].forEach((s, k) => vox(st(523.25, s), 0.2, { type: 'triangle', vol: 0.12, when: k * 0.1, wet: 0.2 })); [0, 4, 7].forEach(s => vox(st(1046.5, s), 0.9, { type: 'sine', vol: 0.06, when: 0.45, wet: 0.4 })); },
  // A rival passed you: two soft falling notes, no alarm.
  overtaken() { vox(659.25, 0.2, { type: 'sine', vol: 0.06, wet: 0.3 }); vox(523.25, 0.32, { type: 'sine', vol: 0.06, when: 0.16, wet: 0.3 }); },
  // Ladder 6: Oligarchy era begins — deep swell, then a cascade of coins.
  era() {
    duck(3.5);
    [0, 7, 12, 16].forEach(s => vox(st(130.81, s), 1.6, { type: 'sawtooth', vol: 0.05, lp: 700, atk: 0.5, wet: 0.2 }));
    vox(65.4, 1.4, { type: 'sine', vol: 0.16, atk: 0.3 });
    for (let k = 0; k < 8; k++) vox(PENTA[2 + (k % 8)], 0.1, { type: 'triangle', vol: 0.07, when: 0.9 + k * 0.06, wet: 0.3 });
    [0, 4, 7, 12].forEach(s => vox(st(523.25, s), 0.9, { type: 'triangle', vol: 0.07, when: 1.45, wet: 0.35 }));
  },
  // Ladder 6: a new world opens — boom, a long rising run, a wide held chord with bells.
  newWorld() {
    duck(4);
    vox(110, 0.8, { type: 'sine', vol: 0.2, slide: 45 }); swoosh(0.7, 0.05);
    const run = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    run.forEach((s, k) => vox(st(392, s), 0.14, { type: 'triangle', vol: 0.1, when: 0.1 + k * 0.055, wet: 0.2 }));
    const t = 0.1 + run.length * 0.055;
    [-12, 0, 4, 7, 12].forEach(s => vox(st(392, s), 1.5, { type: s < 0 ? 'sine' : 'triangle', vol: s < 0 ? 0.12 : 0.06, lp: 2800, when: t, atk: 0.04, wet: 0.35 }));
    [24, 28, 31, 36].forEach((s, k) => vox(st(392, s), 0.6, { type: 'sine', vol: 0.04, when: t + 0.3 + k * 0.12, wet: 0.6 }));
  },
  // Ladder 7 (top): the crown of the Світова рада — timpani, a brass call, a held royal chord, bell cascade.
  crown() {
    duck(5);
    [0, 0.18, 0.36].forEach((w, k) => vox(k < 2 ? 98 : 131, 0.45, { type: 'sine', vol: 0.2, when: w, slide: 50 }));
    const brass = (f, w, d, vol = 0.06) => { vox(f, d, { type: 'sawtooth', vol, lp: 1800, when: w, atk: 0.03, wet: 0.25 }); vox(f, d, { type: 'triangle', vol: vol * 1.2, when: w, atk: 0.03 }); };
    brass(392, 0.55, 0.18); brass(523.25, 0.75, 0.18); brass(659.25, 0.95, 0.18); brass(783.99, 1.15, 0.45);
    brass(659.25, 1.62, 0.14); brass(783.99, 1.78, 0.14);
    [0, 4, 7, 12, 16].forEach(s => brass(st(523.25, s), 1.95, 1.4, 0.035));
    vox(65.4, 1.6, { type: 'sine', vol: 0.15, when: 1.95, atk: 0.05 });
    [0, 4, 7, 12, 16, 19, 24].forEach((s, k) => vox(st(1046.5, s), 0.5, { type: 'sine', vol: 0.04, when: 2.2 + k * 0.09, wet: 0.6 }));
  }
};
// Passive overtakes in the Світова рада get their own sound (checked every 2 s; silent if a button already played it).
let rankSeen = { s: -1, r: 0, ids: [] }, rankAt = 0, rankDownAt = -1e9;
// A rank change in the Rada is a moment: who you passed (with their sore-loser line) or who passed you.
function rankDrama(ids, r, up) {
  const R = RIVALS.find(x => x.id === ids[ids.length - 1]); if (!R || !$('modal').hidden) return;
  const onWorld = world === 'emp' && mapView === 'world', T = RIV_TXT[R.id] || { v: 'в', lose: '' };
  if (up) { toast(`${R.e} ${R.n} позаду, ти #${r}! «${T.lose}»`, onWorld ? null : () => toEmp('world'), 4200, 1); return; }
  const t = performance.now(); if (t - rankDownAt < 45000) return; rankDownAt = t;
  sfx.overtaken();
  toast(`${R.e} ${R.n} обігна${T.v} тебе, ти #${r}.${onWorld ? '' : ' Відповісти: Світ →'}`, onWorld ? null : () => toEmp('world'), 4200, 1);
}
function rankWatch() {
  const t = performance.now(); if (t - rankAt < 2000) return; rankAt = t;
  try {
    if (!S.wi || !townUnlocked() || !S.wi.riv.length || !(S.wi.me > 0)) return;
    const B = wiBoard(), r = B.findIndex(x => x.me) + 1, above = B.slice(0, r - 1).map(x => x.id);
    if (rankSeen.s === S.wi.season && r !== rankSeen.r) {
      if (r < rankSeen.r && t - (sfxLast.overtake || -1e9) > 4000) sfx.overtake(r);
      rankDrama(r < rankSeen.r ? rankSeen.ids.filter(id => !above.includes(id)) : above.filter(id => !rankSeen.ids.includes(id)), r, r < rankSeen.r);
    }
    if (rankSeen.s === S.wi.season && r !== rankSeen.r) { wiLastChange = { from: rankSeen.r, to: r, season: S.wi.season, at: now() }; try { document.dispatchEvent(new CustomEvent('collie:rank', { detail: wiLastChange })); } catch (e) {} }
    rankSeen = { s: S.wi.season, r, ids: above };
  } catch (e) { console.error(e); }
}
// Calm optional music (off by default): I–vi–IV–V pads at 70 BPM, a soft bass and a sparse pentatonic melody with echo.
const BEAT_S = 60 / 70, CHORDS = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], MEL = [0, 2, 4, 7, 9, 12, 14];
let musicBeat = 0, musicT = 0, musicOn = false, musicSeed = 7;
const mrand = () => ((musicSeed = (musicSeed * 16807) % 2147483647) / 2147483647);
setInterval(() => {
  if (document.hidden) return;
  rankWatch();
  if (!AC || !musicBus) { if (SET.music && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) audio(); return; }
  const want = SET.music && AC.state === 'running';
  if (want !== musicOn) {
    musicOn = want; const t = AC.currentTime, p = musicBus.gain;
    try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(want ? 1 : 0, t + (want ? 1.5 : 0.3)); } catch (e) {}
    if (want) { musicT = t + 0.1; musicBeat = 0; }
  }
  if (!musicOn) return;
  if (musicT < AC.currentTime) musicT = AC.currentTime + 0.05;
  while (musicT < AC.currentTime + 0.6) {
    const when = musicT - AC.currentTime, bar = Math.floor(musicBeat / 4), b = musicBeat % 4, ch = CHORDS[Math.floor(bar / 2) % 4], R = 261.63;
    if (b === 0 && bar % 2 === 0) ch.forEach(s => vox(st(R, s), BEAT_S * 8 + 0.4, { type: 'triangle', vol: 0.022, lp: 900, atk: 0.9, when, gate: 'music' }));
    if (b === 0 || b === 2) vox(st(R / 2, ch[0] < -4 ? ch[0] + 12 : ch[0]), BEAT_S * 1.8, { type: 'sine', vol: 0.05, atk: 0.05, when, gate: 'music' });
    if (mrand() < (b % 2 ? 0.25 : 0.45)) vox(st(R * 2, MEL[Math.floor(mrand() * MEL.length)]), BEAT_S * 1.2, { type: 'sine', vol: 0.028, atk: 0.03, when, wet: 0.35, gate: 'music' });
    musicT += BEAT_S; musicBeat = (musicBeat + 1) % 32;
  }
}, 250);
