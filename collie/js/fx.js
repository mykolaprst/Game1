'use strict';
// ================= VISUAL FX =================
const fx = $('fx'), fxc = fx.getContext('2d');
// Bars: write a width only when it moved by half a percent or more, so a 60-fps loop does not force layout.
function setW(el, w) {
  if (!el) return;
  const v = typeof w === 'string' && w.endsWith('%') ? (Math.round(parseFloat(w) * 2) / 2) + '%' : w;
  if (el._w !== v) { el._w = v; el.style.width = v; }
}
let parts = [], fxDirty = false;
function sizeFx() { const d = Math.min(2, window.devicePixelRatio || 1); fx.width = innerWidth * d; fx.height = innerHeight * d; fxc.setTransform(d, 0, 0, d, 0, 0); }
window.addEventListener('resize', sizeFx); sizeFx();
function confetti(x, y, n = 50, colors = ['#ffb400', '#ff5a3c', '#2e9b4f', '#3b8bff', '#ff7bc4', '#ffffff']) {
  if (SET.calm || saverOn()) return;
  for (let k = 0; k < n; k++) {
    const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), sp = rand(160, 520);
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rand(0, 6.28), vr: rand(-10, 10), s: rand(5, 9), c: colors[k % colors.length], life: rand(0.9, 1.6) });
  }
  if (parts.length > 400) parts.splice(0, parts.length - 400);
}
function drawFx(dt) {
  if (!parts.length) { if (fxDirty) { fxc.clearRect(0, 0, innerWidth, innerHeight); fxDirty = false; } return; }
  fxDirty = true; fxc.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => (p.life -= dt) > 0);
  for (const p of parts) {
    p.vy += 900 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    fxc.save(); fxc.translate(p.x, p.y); fxc.rotate(p.r); fxc.globalAlpha = Math.min(1, p.life * 2);
    fxc.fillStyle = p.c; fxc.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); fxc.restore();
  }
}
function quake() { replay($('app'), 'quake'); }
// One-shot animations through the Web Animations API: restarting a CSS class needed a forced
// reflow (offsetWidth) every time. Same keyframes and timing as the CSS versions they replace.
function anims() {
  if (anims.t) return anims.t;
  const k = (ease, ...fs) => fs.map(f => Object.assign({ easing: ease }, f));
  const I = { transform: 'none' }, bez = 'cubic-bezier(.3, 1.6, .5, 1)';
  return (anims.t = {
    bump: [k('ease-out', I, { offset: 0.4, transform: 'scale(1.04)' }, I), 180],
    ping: [k(bez, I, { offset: 0.4, transform: 'scale(1.06)' }, I), 350],
    nope: [k('ease', I, { offset: 0.2, transform: 'translateX(-5px)' }, { offset: 0.4, transform: 'translateX(5px)' }, { offset: 0.6, transform: 'translateX(-3px)' }, { offset: 0.8, transform: 'translateX(2px)' }, I), 300],
    quake: [k('ease', I, { offset: 0.2, transform: 'translate(-4px, 2px)' }, { offset: 0.4, transform: 'translate(4px, -2px)' }, { offset: 0.6, transform: 'translate(-3px, -1px)' }, { offset: 0.8, transform: 'translate(2px, 1px)' }, I), 320],
    basket: [k(bez, I, { offset: 0.3, transform: 'scale(1.18, 0.86) rotate(-6deg)' }, { offset: 0.7, transform: 'scale(0.95, 1.06) rotate(4deg)' }, I), 220],
  });
}
function replay(el, name) {
  if (!el || SET.calm || !el.animate) return;
  const a = el.__anim; if (a) a.cancel();
  const [kf, ms] = anims()[name]; el.__anim = el.animate(kf, ms);
}
function celebrate(msg, sound) { toast(msg); sfx[sound || 'milestone'](); buzz([30, 40, 60]); confetti(innerWidth / 2, innerHeight * 0.3, 70); }

// ================= ART: clay dogs =================
dogEl.append(img(ART.hero));
function updatePhase() {
  const n = S.biz.filter(b => b.lvl).length;
  scene.dataset.phase = n <= 3 ? 'morning' : n <= 5 ? 'noon' : n <= 7 ? 'sunset' : 'night';
}
