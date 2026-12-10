'use strict';
/* Jump World Jamie — core: namespace, math helpers, display scaling. */
const J = (window.J = {});

J.TILE = 16;
J.DT = 1 / 60;
J.view = { w: 426, h: 240, scale: 4 };
J.debug = /[?&]debug/.test(location.search);
J.params = new URLSearchParams(location.search);

// ---------- math ----------
J.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
J.lerp = (a, b, t) => a + (b - a) * t;
J.sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
// pixel-exact circles (no anti-aliased edges on the low-res canvas)
J.pxRing = (ctx, cx, cy, r) => {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  if (r <= 0) { ctx.fillRect(cx, cy, 1, 1); return; }
  let x = r, y = 0, err = 1 - r;
  while (x >= y) {
    ctx.fillRect(cx + x, cy + y, 1, 1); ctx.fillRect(cx - x, cy + y, 1, 1); ctx.fillRect(cx + x, cy - y, 1, 1); ctx.fillRect(cx - x, cy - y, 1, 1);
    if (x !== y) { ctx.fillRect(cx + y, cy + x, 1, 1); ctx.fillRect(cx - y, cy + x, 1, 1); ctx.fillRect(cx + y, cy - x, 1, 1); ctx.fillRect(cx - y, cy - x, 1, 1); }
    y++;
    if (err < 0) err += 2 * y + 1; else { x--; err += 2 * (y - x) + 1; }
  }
};
J.pxDisc = (ctx, cx, cy, r) => {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5); ctx.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1); }
};
// everything outside a circle of radius R (iris wipes), in row spans
J.pxIris = (ctx, cx, cy, R) => {
  const vw = J.view.w, vh = J.view.h; cx = Math.round(cx); cy = Math.round(cy); R = Math.max(0, R);
  const top = Math.max(0, Math.min(vh, Math.ceil(cy - R))), bot = Math.max(0, Math.min(vh, Math.floor(cy + R) + 1));
  if (top > 0) ctx.fillRect(0, 0, vw, top);
  if (bot < vh) ctx.fillRect(0, bot, vw, vh - bot);
  for (let y = top; y < bot; y++) {
    const dy = y + 0.5 - cy, hw = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy)));
    if (cx - hw > 0) ctx.fillRect(0, y, cx - hw, 1);
    if (cx + hw < vw) ctx.fillRect(cx + hw, y, vw - (cx + hw), 1);
  }
};
J.approach = (v, target, amt) => (v < target ? Math.min(v + amt, target) : Math.max(v - amt, target));
J.ease = {
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inQuad: (t) => t * t,
  outBack: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1),
};
J.overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
J.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// deterministic hash for per-tile variation
J.hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
// seeded RNG (mulberry32)
J.rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
J.rand = Math.random;
J.rr = (a, b) => a + Math.random() * (b - a);
J.pick = (arr) => arr[(Math.random() * arr.length) | 0];

// colour helpers
J.hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return h.length === 7 ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [((n >> 8) & 15) * 17, ((n >> 4) & 15) * 17, (n & 15) * 17];
};
J.rgb = (r, g, b, a = 1) => (a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`);
J.mix = (c1, c2, t) => {
  const a = J.hex(c1), b = J.hex(c2);
  return J.rgb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
};
J.mixHex = (c1, c2, t) => {
  const a = J.hex(c1), b = J.hex(c2);
  const f = (i) => Math.round(a[i] + (b[i] - a[i]) * t).toString(16).padStart(2, '0');
  return '#' + f(0) + f(1) + f(2);
};

J.makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  c.ctx = x;
  return c;
};

// ---------- display ----------
J.canvas = document.getElementById('game');
J.ctx = J.canvas.getContext('2d', { alpha: false });
J.screen = J.makeCanvas(426, 240); // low-res back buffer
J.sctx = J.screen.ctx;

J.resize = () => {
  const dpr = Math.min(window.devicePixelRatio || 1, 4);
  const cw = Math.max(1, Math.round(window.innerWidth * dpr));
  const ch = Math.max(1, Math.round(window.innerHeight * dpr));
  J.canvas.width = cw; J.canvas.height = ch;
  J.canvas.style.width = window.innerWidth + 'px';
  J.canvas.style.height = window.innerHeight + 'px';
  // Always an integer scale, so every game pixel is the same size: the scale whose
  // view height is closest to 232 game pixels (~14.5 tiles) within 190-300.
  // Windows with no such scale get bars top and bottom instead of a fractional scale.
  let s = 1, best = Infinity;
  for (let k = 1; Math.floor(ch / k) >= 190; k++) { const h = Math.floor(ch / k); if (h <= 300 && Math.abs(h - 232) < best) { best = Math.abs(h - 232); s = k; } }
  let vh = Math.floor(ch / s);
  J.view.letterboxY = 0;
  if (vh > 300) { vh = 300; J.view.letterboxY = Math.floor((ch - vh * s) / 2); }
  let vw = Math.floor(cw / s);
  const maxW = Math.round(vh * 2.4);
  J.view.letterbox = 0;
  if (vw > maxW) { vw = maxW; }
  vw = Math.max(vw, Math.min(300, Math.floor(cw / s)));
  J.view.letterbox = Math.floor((cw - vw * s) / 2);
  J.view.w = vw; J.view.h = vh; J.view.scale = s; J.view.dpr = dpr;
  // safe-area insets (notches, rounded corners) in game pixels, for the HUD
  if (!J.safeProbe) { J.safeProbe = document.createElement('div'); J.safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)'; document.body.appendChild(J.safeProbe); }
  const cs = getComputedStyle(J.safeProbe), toGame = (v) => Math.ceil(Math.max(0, (parseFloat(v) || 0) - J.view.letterbox / dpr) * dpr / s);
  J.view.safeL = toGame(cs.paddingLeft); J.view.safeR = toGame(cs.paddingRight); J.view.safeT = Math.ceil((parseFloat(cs.paddingTop) || 0) * dpr / s);
  if (J.screen.width !== vw || J.screen.height !== vh) {
    J.screen.width = vw; J.screen.height = vh;
    J.sctx.imageSmoothingEnabled = false;
  }
  J.ctx.imageSmoothingEnabled = false;
  // touch control sizing (CSS px) relative to the short side
  const short = Math.min(window.innerWidth, window.innerHeight);
  const root = document.documentElement.style;
  const d = J.clamp(short * 0.40, 118, 190);
  root.setProperty('--dpad', d + 'px');
  root.setProperty('--abtn', J.clamp(short * 0.22, 66, 104) + 'px');
  root.setProperty('--bbtn', J.clamp(short * 0.18, 54, 86) + 'px');
  J.portrait = J.isTouch && window.innerHeight > window.innerWidth * 1.05;
  document.body.classList.toggle('portrait', !!J.portrait);
  if (J.onResize) J.onResize();
};

J.present = () => {
  const s = J.view.scale;
  J.ctx.fillStyle = '#000';
  if (J.view.letterbox || J.view.letterboxY) J.ctx.fillRect(0, 0, J.canvas.width, J.canvas.height);
  J.ctx.drawImage(J.screen, 0, 0, J.view.w, J.view.h, J.view.letterbox, J.view.letterboxY || 0, J.view.w * s, J.view.h * s);
};

J.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
if (J.isTouch) document.body.classList.add('touch');
window.addEventListener('resize', () => J.resize());
window.addEventListener('orientationchange', () => setTimeout(J.resize, 120));

// ---------- persistence ----------
J.SAVE_KEY = 'jwj-save-v1';
J.loadSave = () => {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(J.SAVE_KEY)); } catch (e) { s = null; }
  if (!s || typeof s !== 'object') s = {};
  s.unlocked = s.unlocked || 1;
  s.gems = s.gems || {};
  for (let i = 1; i <= 40; i++) s.gems[i] = s.gems[i] || [0, 0, 0];
  s.cleared = s.cleared || {};
  s.best = s.best || {};
  s.secrets = s.secrets || {};
  s.opts = Object.assign({ music: true, sfx: true, shake: true, haptics: true, flash: true }, s.opts || {});
  return s;
};
J.save = J.loadSave();
// Screen-flash strength: 1 normally, 0.3 when the player picked FLASHES: REDUCED (opts.flash false).
J.flashK = () => (J.save.opts.flash === false ? 0.3 : 1);
J.writeSave = () => { try { localStorage.setItem(J.SAVE_KEY, JSON.stringify(J.save)); } catch (e) { /* private mode */ } };
