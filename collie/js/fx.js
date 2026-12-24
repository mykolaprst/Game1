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
let gid = 0;
const ACC = {
  whistle: '<path d="M44 95 Q60 107 76 95" stroke="#d33a3a" stroke-width="2.5" fill="none"/><rect x="66" y="98" width="15" height="7" rx="3.5" fill="#d7dde3"/><rect x="66" y="98" width="15" height="3" rx="1.5" fill="#fff" opacity=".7"/>',
  yarn: '<circle cx="97" cy="101" r="13" fill="#e0525b"/><circle cx="93" cy="96" r="5" fill="#f08a91" opacity=".7"/><path d="M86 96 Q97 89 108 98 M85 104 Q97 97 109 106 M91 90 Q101 101 95 113" stroke="#b33440" stroke-width="1.8" fill="none"/>',
  apron: '<path d="M38 96 L82 96 L86 120 L34 120 Z" fill="#8fc3e8"/><path d="M38 96 L82 96 L83 102 L37 102 Z" fill="#b5d9f2"/><path d="M40 96 Q60 84 80 96" stroke="#5f97bf" stroke-width="3" fill="none"/>',
  glasses: '<g fill="rgba(200,230,255,.25)" stroke="#222" stroke-width="2.6"><circle cx="43" cy="55" r="10"/><circle cx="77" cy="55" r="10"/></g><path d="M53 54 Q60 49 67 54" stroke="#222" stroke-width="2.6" fill="none"/>',
  medal: '<path d="M50 92 L60 106 L70 92" stroke="#d6283b" stroke-width="5" fill="none"/><circle cx="60" cy="108" r="8.5" fill="#f5c542"/><circle cx="58" cy="106" r="3" fill="#fff3c4"/>',
  cap: '<path d="M30 33 Q60 2 90 33 Z" fill="#e8443a"/><path d="M40 22 Q55 12 68 14" stroke="#ff8a80" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M60 31 Q88 25 106 34 Q90 40 70 35 Z" fill="#c22f27"/><circle cx="60" cy="14" r="3" fill="#fff"/>',
  rosette: '<g transform="translate(80 103)"><path d="M-5 8 L-9 20 L-3 16 L0 22 L3 9" fill="#2a52a8"/><circle r="11" fill="#3b6fd8"/><circle r="11" fill="none" stroke="#2a52a8" stroke-width="3" stroke-dasharray="3 2"/><circle r="5" fill="#f5c542"/></g>',
  shades: '<g fill="#151515"><rect x="30" y="46" width="25" height="16" rx="7"/><rect x="65" y="46" width="25" height="16" rx="7"/><rect x="54" y="49" width="12" height="3"/></g><rect x="34" y="49" width="9" height="3" rx="1.5" fill="rgba(255,255,255,.55)"/><rect x="69" y="49" width="9" height="3" rx="1.5" fill="rgba(255,255,255,.55)"/>',
  monocle: '<circle cx="77" cy="55" r="10" fill="rgba(200,230,255,.25)" stroke="#d4a017" stroke-width="2.5"/><path d="M86 60 Q93 80 85 96" stroke="#d4a017" stroke-width="1.2" fill="none"/><path d="M45 100 L58 106 L45 113 Z M75 100 L62 106 L75 113 Z" fill="#7a1f3d"/><circle cx="60" cy="106" r="4.5" fill="#5e1530"/>'
};
function dogSVG(o) {
  const id = 'd' + (++gid), eye = o.eye || '#5a3418';
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><defs>
<radialGradient id="${id}c" cx="34%" cy="26%" r="80%"><stop offset="0" stop-color="${o.hi}"/><stop offset=".55" stop-color="${o.coat}"/><stop offset="1" stop-color="${o.coat}"/></radialGradient>
<radialGradient id="${id}w" cx="40%" cy="25%" r="85%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e2dacb"/></radialGradient>
<clipPath id="${id}h"><ellipse cx="60" cy="60" rx="40" ry="36"/></clipPath></defs>
<ellipse cx="60" cy="116" rx="36" ry="4" fill="rgba(0,0,0,.16)"/>
<ellipse cx="60" cy="110" rx="38" ry="18" fill="url(#${id}w)"/>
<path d="M20 46 L26 6 Q40 14 50 32 Z" fill="url(#${id}c)"/><path d="M100 46 L94 6 Q80 14 70 32 Z" fill="url(#${id}c)"/>
<path d="M28 36 L30 16 Q38 22 44 32 Z" fill="#d79a9a"/><path d="M92 36 L90 16 Q82 22 76 32 Z" fill="#d79a9a"/>
<ellipse cx="60" cy="60" rx="40" ry="36" fill="url(#${id}c)"/>
${o.merle ? `<g clip-path="url(#${id}h)" fill="${o.merle}" opacity=".85"><ellipse cx="30" cy="68" rx="10" ry="7"/><ellipse cx="88" cy="42" rx="9" ry="11"/><ellipse cx="84" cy="78" rx="7" ry="5"/><ellipse cx="30" cy="38" rx="6" ry="8"/><ellipse cx="98" cy="62" rx="5" ry="7"/></g>` : ''}
${o.tan ? '<g fill="#c8803e"><ellipse cx="43" cy="45" rx="5" ry="3"/><ellipse cx="77" cy="45" rx="5" ry="3"/><ellipse cx="33" cy="74" rx="8" ry="7"/><ellipse cx="87" cy="74" rx="8" ry="7"/></g>' : ''}
<path d="M55 24 Q60 20 65 24 L73 70 Q60 82 47 70 Z" fill="url(#${id}w)"/>
<ellipse cx="60" cy="80" rx="24" ry="17" fill="url(#${id}w)"/>
<circle cx="43" cy="55" r="5.8" fill="${eye}"/><circle cx="77" cy="55" r="5.8" fill="${eye}"/>
<circle cx="44.8" cy="53.2" r="2" fill="#fff"/><circle cx="78.8" cy="53.2" r="2" fill="#fff"/>
${o.tongue ? '<path class="tongue" d="M55 83 Q60 98 65 83 Z" fill="#ff7b8a"/>' : ''}
<ellipse cx="60" cy="72" rx="7.5" ry="5.2" fill="#161616"/><ellipse cx="58" cy="70.5" rx="2.6" ry="1.4" fill="#fff" opacity=".45"/>
<path d="M60 77 Q55 84 49 80 M60 77 Q65 84 71 80" stroke="#161616" stroke-width="2" fill="none" stroke-linecap="round"/>
<ellipse cx="40" cy="64" rx="5" ry="3" fill="#ff9aa8" opacity=".35"/><ellipse cx="80" cy="64" rx="5" ry="3" fill="#ff9aa8" opacity=".35"/>
${o.acc ? ACC[o.acc] : ''}</svg>`;
}
dogEl.append(img(ART.hero));
function updatePhase() {
  const n = S.biz.filter(b => b.lvl).length;
  scene.dataset.phase = n <= 3 ? 'morning' : n <= 5 ? 'noon' : n <= 7 ? 'sunset' : 'night';
}
