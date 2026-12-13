/* Items, power-up icons, enemies, the boss, Lily herself. Everything painted from primitives, outlined, light upper-left. */
(function (L) {
'use strict';
const R = L.R, S = L.Spr, C = L.C;
function inPoly(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if (((p[i][1] > y) !== (p[j][1] > y)) && (x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) c = !c; } return c; }
function poly(s, pts, ramp) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  const n = ramp.length;
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) if (inPoly(pts, x + 0.5, y + 0.5)) {
    const t = 1 - (0.5 * ((x - x0) / (x1 - x0 || 1)) + 0.7 * ((y - y0) / (y1 - y0 || 1))) * 0.8 - 0.05; s.set(x, y, ramp[L.clamp(Math.floor(t * n), 0, n - 1)]);
  }
}
function mk(w, h, fn, outline = true) { const s = new S(w + 2, h + 2); const g = new S(w, h); fn(g); s.blit(g, 1, 1); if (outline) s.outline(); return s; }
function star(cx, cy, ro, ri) { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? ri : ro; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; }
L.polyFill = poly; L.mk = mk;
// ------------------------------------------------------------------ power-up icons
const ICON = {
  sunberry(s) { s.ell(8, 9.5, 5.6, 5.4, R.red); s.ell(8, 3.5, 3, 1.8, R.green); s.limb(8, 4, 8, 6, 1.5, R.green); s.set(5, 7, R.red[4]); s.set(6, 6, R.white[3]); s.set(10, 12, R.red[0]); },
  ember(s) { s.limb(8, 15, 8, 9, 2, R.green); s.ell(5, 13, 2.5, 1.2, R.green); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 1.2566; s.ell(8 + Math.cos(a) * 3.4, 6 + Math.sin(a) * 3.4, 2.5, 2.5, R.orange); } s.ell(8, 6, 2.1, 2.1, R.gold); s.set(7, 5, R.gold[4]); },
  frost(s) { s.limb(8, 15, 8, 9, 2, R.green); for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * 1.0472; s.ell(8 + Math.cos(a) * 3.6, 6 + Math.sin(a) * 3.6, 2.2, 2.4, R.ice); } s.ell(8, 6, 2.2, 2.2, R.white); },
  boomerang(s) { for (let a = 0; a < 1; a += 0.04) { const t = -2.4 + a * 2.6, x = 4 + Math.cos(t) * 7 + 3, y = 12 + Math.sin(t) * 9; s.ell(x, y, 2.3 - Math.abs(a - 0.5) * 2.2, 2.3 - Math.abs(a - .5) * 2.2, R.green); } s.limb(3, 12, 6, 7, 1.5, R.green); s.set(11, 4, R.green[4]); },
  bomb(s) { s.ell(8, 10, 5.4, 5.4, R.gray.map((c, i) => R.gray[Math.max(0, i - 1)])); s.set(5, 7, R.white[3]); s.set(6, 7, R.white[2]); s.limb(10, 5, 12, 2, 1.4, R.brown); s.ell(12.5, 2, 1.8, 1.8, R.orange); s.set(13, 1, R.gold[4]); s.rect(4, 11, 8, 1, R.red[2]); },
  star(s) { poly(s, star(8, 8.5, 7.5, 3.4), R.gold); s.set(6, 8, R.hair[0]); s.set(10, 8, R.hair[0]); s.set(7, 10, R.hair[0]); s.set(8, 10, R.hair[0]); s.set(9, 10, R.hair[0]); s.set(6, 4, R.white[3]); },
  sneakers(s) { poly(s, [[3, 4], [8, 4], [9, 9], [14, 11], [14, 14], [2, 14], [2, 6]], R.blue); s.rect(2, 13, 12, 2, R.white[2]); s.rect(2, 14, 12, 1, R.white[0]); s.rect(5, 7, 3, 1, R.white[3]); for (let k = 0; k < 3; k++) s.line(1 - 0, 4 + k, 0, 2 + k * 2, R.white[3]); s.limb(3, 5, 0, 1, 2, R.white); },
  magnet(s) { for (let a = 0; a <= 1; a += 0.05) { const t = Math.PI * (1 + a), x = 8 + Math.cos(t) * 5, y = 9 + Math.sin(t) * 5 * -1 * 1; s.ell(x, 9 + Math.abs(Math.sin(t)) * 4.5, 2.1, 2.1, R.red); } s.limb(3, 10, 3, 4, 4, R.red); s.limb(13, 10, 13, 4, 4, R.red); s.rect(1, 2, 4, 3, R.gray[4]); s.rect(11, 2, 4, 3, R.gray[4]); s.rect(1, 4, 4, 1, R.gray[2]); s.rect(11, 4, 4, 1, R.gray[2]); },
  lantern(s) { s.rect(5, 1, 6, 2, R.gray[1]); s.set(7, 0, R.gray[3]); s.set(8, 0, R.gray[3]); s.box(3, 3, 10, 10, R.gold, 2); s.ell(8, 8, 3, 3.6, R.white.map(() => R.gold[4])); s.ell(8, 8, 2, 2.6, [C('#fff6c0'), C('#ffffff')]); s.rect(3, 13, 10, 2, R.gray[1]); s.rect(3, 3, 1, 10, R.gray[2]); s.rect(12, 3, 1, 10, R.gray[1]); },
  hourglass(s) { s.rect(2, 0, 12, 2, R.brown[3]); s.rect(2, 14, 12, 2, R.brown[3]); poly(s, [[4, 2], [12, 2], [8, 8]], R.ice); poly(s, [[8, 8], [4, 14], [12, 14]], R.ice); poly(s, [[6, 11], [10, 11], [8, 9]], R.gold); s.rect(7, 12, 2, 2, R.gold[3]); s.rect(4, 2, 1, 1, R.white[3]); },
  clover(s) { [[5, 5], [11, 5], [5, 11], [11, 11]].forEach(p => s.ell(p[0], p[1], 3.4, 3.4, R.gold)); s.ell(8, 8, 2, 2, R.gold); s.limb(8, 10, 10, 15, 1.5, R.green); },
  tonic(s) { s.ell(8, 10.5, 5.2, 4.8, R.purple); s.rect(6, 3, 4, 4, R.white[2]); s.rect(6, 3, 1, 4, R.white[3]); s.rect(5, 1, 6, 2, R.brown[3]); s.ell(8, 11, 3.6, 2.6, R.pink); s.set(5, 8, R.white[3]); s.set(6, 8, R.white[3]); },
  feather(s) { s.ell(7, 11, 6, 3.4, R.teal); s.rect(2, 12, 11, 2, R.teal[1]); s.limb(8, 10, 12, 2, 2.2, R.green); s.limb(8, 10, 13, 1, 1, R.green); s.set(12, 1, R.green[4]); s.ell(7, 9, 2, 1, R.teal.map(() => R.teal[4])); },
  wings(s) { s.ell(8, 9, 3.2, 3.2, R.gold); s.ell(8, 9, 1.6, 1.6, R.red); for (let k = 0; k < 3; k++) { s.limb(5, 8, 0.5, 2 + k * 3.2, 2, R.white); s.limb(11, 8, 15.5, 2 + k * 3.2, 2, R.white); } },
  springboots(s) { poly(s, [[3, 2], [9, 2], [9, 8], [14, 10], [14, 13], [3, 13]], R.brown); for (let k = 0; k < 3; k++) s.rect(2, 13 + 0, 0, 0, 0); s.rect(1, 13, 14, 1, R.gold[3]); for (let k = 0; k < 4; k++) { s.rect(2, 14 + (k % 2) * 0, 3, 1, 0); } s.rect(3, 13, 10, 2, R.gold[2]); for (let x = 3; x < 13; x += 2) s.set(x, 14, R.gold[4]); s.rect(4, 3, 4, 1, R.brown[4]); },
  gloves(s) { s.box(4, 6, 8, 8, R.green, 2); s.rect(3, 12, 10, 3, R.green[1]); for (let k = 0; k < 4; k++) s.rect(4 + k * 2, 1 + (k === 0 || k === 3 ? 2 : 0), 2, 6, R.green[k === 1 ? 3 : 2]); s.rect(1, 7, 3, 2, R.green[3]); s.set(6, 9, R.green[4]); s.rect(3, 13, 10, 1, R.gold[3]); },
  ironboots(s) { poly(s, [[3, 1], [9, 1], [9, 7], [14, 9], [14, 14], [3, 14]], R.gray); s.rect(2, 13, 13, 2, R.gray[1]); s.rect(3, 4, 6, 1, R.gray[1]); s.set(4, 2, R.white[3]); s.set(11, 11, R.gold[3]); s.set(6, 9, R.gray[4]); },
  bubble(s) { s.ell(8, 8, 7, 7, [C('#2a5f9a'), C('#4f98d8'), C('#8fd0f4'), C('#c8ecff')], { flat: 0 }); s.ell(8, 8, 6, 6, [C('#3a78b8'), C('#6cb4ec'), C('#a8e0ff'), C('#dcf4ff')]); s.ell(8, 8.6, 4.6, 4.4, [C('#6cb4ec'), C('#8ccaf4'), C('#a8e0ff')]); s.rect(4, 4, 2, 1, R.white[3]); s.set(4, 5, R.white[3]); s.set(11, 11, R.white[3]); s.set(12, 10, R.white[3]); },
  heart(s) { s.ell(5.4, 5.6, 3.6, 3.6, R.red); s.ell(10.6, 5.6, 3.6, 3.6, R.red); poly(s, [[1.6, 7], [14.4, 7], [8, 15]], R.red); s.rect(3, 3, 2, 1, R.white[3]); s.set(3, 4, R.white[3]); },
  oneup(s) { for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * 1.0472; s.ell(8 + Math.cos(a) * 4.4, 8 + Math.sin(a) * 4.4, 3, 3.4, R.pink); } s.ell(8, 8, 3.4, 3.4, R.white); s.set(7, 7, R.hair[0]); s.set(9, 7, R.hair[0]); s.set(7, 9, R.pink[2]); s.set(8, 9, R.pink[2]); s.set(9, 9, R.pink[2]); },
};
L.ICON_SPR = {};
L.iconCanvas = function (id) { return L.ICON_SPR[id] || (L.ICON_SPR[id] = mk(16, 16, g => ICON[id](g)).canvas()); };
// ------------------------------------------------------------------ pickups
function coinSpr(f) { const w = [6, 5, 2, 5][f] ; return mk(10, 14, g => { const cx = 5, rx = Math.max(1, w / 2 + (f === 2 ? 0 : 0)); g.ell(cx, 7, rx, 6.2, R.gold); if (rx > 2) { g.rect(Math.round(cx) - 1, 4, 2, 6, R.gold[1]); g.set(Math.round(cx - rx + 1), 3, R.gold[4]); } else g.rect(4, 2, 2, 10, R.gold[3]); }); }
function petalSpr(f) {
  return mk(18, 18, g => {
    const pul = Math.sin(f * 1.57) * 0.5;
    for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * 1.0472 + 0.05; g.ell(9 + Math.cos(a) * (4.6 + pul), 9 + Math.sin(a) * (4.6 + pul), 2.6, 3.6, k % 2 ? R.pink : R.white.map((c, i) => i < 1 ? R.pink[3] : c)); }
    g.ell(9, 9, 3.4, 3.4, R.gold); g.set(8, 8, R.gold[4]); g.set(9, 8, R.gold[4]); g.set(11, 6, R.white[3]); g.set(5, 11, R.white[3]);
  });
}
L.buildPickups = function () {
  const out = { coin: [0, 1, 2, 3].map(f => coinSpr(f).canvas()), petal: [0, 1, 2, 3].map(f => petalSpr(f).canvas()), icons: {} };
  for (const id in ICON) out.icons[id] = L.iconCanvas(id);
  return out;
};
// ------------------------------------------------------------------ enemies (painted facing LEFT)
const E = {};
function both(spr) { return { l: spr.canvas(), r: spr.flipped().canvas(), w: spr.w, h: spr.h }; }
function chomplet(f, flat) {
  const s = mk(16, 14, g => {
    g.rect(3 + (f ? 1 : 0), 11, 4, 3, R.boot[1]); g.rect(9 - (f ? 1 : 0), 11, 4, 3, R.boot[1]); g.rect(3 + (f ? 1 : 0), 11, 4, 1, R.boot[3]); g.rect(9 - (f ? 1 : 0), 11, 4, 1, R.boot[3]);
    g.ell(8, 7.4, 7, 6.2, R.brown); g.ell(8, 4.2, 7, 4.2, R.orange.map((c, i) => R.orange[Math.max(0, i - 1)]), { clip: (x, y) => y < 6 });
    g.rect(2, 6, 12, 1, R.brown[1]); for (const x of [4, 8, 11]) { g.set(x, 2, R.orange[3]); g.set(x + 1, 3, R.orange[3]); }
    g.rect(3, 7, 4, 3, R.white[3]); g.rect(8, 7, 4, 3, R.white[3]); g.set(4, 8, R.ink || R.hair[0]); g.rect(4, 8, 1, 2, R.hair[0]); g.rect(9, 8, 1, 2, R.hair[0]);
    g.line(3, 6, 6, 7, R.hair[0]); g.line(12, 6, 9, 7, R.hair[0]); g.set(6, 11, R.white[3]); g.set(9, 11, R.white[3]);
  });
  if (!flat) return s;
  const o = new S(s.w, s.h); for (let y = 0; y < s.h; y += 2) for (let x = 0; x < s.w; x++) o.set(x, s.h - 1 - (y >> 1), s.get(x, y)); return o;
}
function snail(f) {
  return mk(18, 14, g => {
    g.ell(8, 11.5, 7.5, 2.6, R.green); g.rect(1, 9, 3, 3, R.green[3]);
    g.limb(3, 9, 3, 4 + f, 1.6, R.green); g.limb(5, 9, 6, 5 - f, 1.6, R.green); g.ell(3, 3.5 + f, 1.6, 1.6, R.white); g.set(2, 3 + f, R.hair[0]); g.ell(6, 4.5 - f, 1.6, 1.6, R.white); g.set(5, 4 - f, R.hair[0]);
    g.ell(11, 6.5, 6, 6, R.orange); g.ell(11, 6.5, 3.8, 3.8, R.orange.map((c, i) => R.orange[Math.max(0, i - 1)])); g.ell(11, 6.5, 1.9, 1.9, R.gold);
    g.set(8, 3, R.orange[4]); g.set(9, 2, R.orange[4]); g.line(11, 3, 14, 6, R.orange[1]);
  });
}
function shell(f) { return mk(14, 12, g => { g.ell(7, 6.5, 6.5, 5.4, R.orange); g.ell(7, 6.5, 3.8, 3.4, R.orange.map((c, i) => R.orange[Math.max(0, i - 1)])); g.ell(7, 6.5, 1.8, 1.6, R.gold); const ox = f ? 2 : 0; g.rect(2 + ox, 10, 4, 2, R.cream || R.skin[3]); g.set(11 - ox, 3, R.orange[4]); g.line(2, 5 + ox, 12, 7 - ox, R.orange[1]); }); }
function bee(f) {
  return mk(18, 16, g => {
    g.ell(5, 4 - (f ? 2 : 0), 3.4, 2.2 + (f ? 0.8 : 0), R.white.map((c, i) => [C('#a8c8f0'), C('#d4e8ff'), C('#fff'), C('#fff')][i])); g.ell(9, 3 - (f ? 2 : 0), 3.4, 2.2 + (f ? 0.8 : 0), R.white.map((c, i) => [C('#a8c8f0'), C('#d4e8ff'), C('#fff'), C('#fff')][i]));
    g.ell(8, 9, 6.8, 4.6, R.gold); for (const x of [8, 11, 14]) g.rect(x, 5, 2, 9, R.hair[0]); g.rect(0, 0, 0, 0, 0);
    g.ell(3.5, 8.5, 2.6, 2.6, R.gold); g.set(2, 8, R.hair[0]); g.set(2, 9, R.hair[0]); g.rect(1, 6, 2, 1, R.hair[0]); g.set(1, 7, R.hair[0]); g.set(8, 5, R.gold[4]); g.set(9, 5, R.gold[4]);
    g.set(16, 10, R.gray[2]); g.set(17, 11, R.gray[1]); g.line(2, 5, 0, 2, R.hair[0]);
  });
}
function snap(open) {
  return mk(18, 26, g => {
    g.limb(9, 25, 9, 14, 3, R.green); g.ell(3, 22, 3.6, 1.5, R.green); g.ell(15, 20, 3.6, 1.5, R.green);
    if (open) { g.ell(9, 6, 8, 5.4, R.red, { clip: (x, y) => y < 8 }); g.ell(9, 12, 8, 4.6, R.red, { clip: (x, y) => y > 9 }); g.rect(2, 7, 14, 3, R.red[0]); g.ell(9, 8.5, 5.5, 1.6, R.pink[1]); for (let x = 3; x < 16; x += 3) { g.set(x, 7, R.white[3]); g.set(x, 6, R.white[3]); g.set(x + 1, 10, R.white[3]); g.set(x + 1, 11, R.white[3]); } }
    else { g.ell(9, 8, 8.4, 7, R.red); g.rect(2, 9, 14, 1, R.red[0]); for (let x = 3; x < 16; x += 3) { g.set(x, 9, R.white[3]); g.set(x, 10, R.white[2]); } }
    g.rect(5, 3, 3, 3, R.white[3]); g.set(6, 4, R.red[1]); g.rect(11, 2, 2, 2, R.white[3]); g.set(4, 1, R.white[2]);
  });
}
function frog(st) {
  return mk(18, 16, g => {
    const sq = st === 0;
    g.ell(9, sq ? 10 : 8, 7.4, sq ? 4.6 : 5.4, R.green);
    g.ell(4.5, sq ? 5 : 3, 2.6, 2.6, R.green); g.ell(13, sq ? 5 : 3, 2.6, 2.6, R.green);
    g.ell(4, sq ? 5 : 3, 1.6, 1.8, R.white); g.set(3, sq ? 5 : 3, R.hair[0]); g.ell(12.5, sq ? 5 : 3, 1.6, 1.8, R.white); g.set(12, sq ? 5 : 3, R.hair[0]);
    g.rect(2, sq ? 10 : 9, 11, 1, R.green[0]); g.ell(6, 12.5, 3, 1.6, R.green); g.ell(13, 12.5, 3, 1.6, R.green);
    if (!sq) { g.rect(3, 14, 4, 1, R.green[1]); g.rect(12, 14, 4, 1, R.green[1]); } g.ell(9, 10.5, 3.6, 2, R.green.map((c, i) => R.gold[i]));
  });
}
function bat(f, hang) {
  return mk(20, 14, g => {
    if (hang) { g.ell(10, 7, 4, 5.4, R.purple); g.ell(6, 7, 2.2, 5, R.purple.map((c, i) => R.purple[Math.max(0, i - 1)])); g.ell(14, 7, 2.2, 5, R.purple.map((c, i) => R.purple[Math.max(0, i - 1)])); g.set(9, 5, R.gold[4]); g.set(11, 5, R.gold[4]); return; }
    const up = f === 0;
    poly(g, up ? [[10, 7], [1, 1], [4, 6], [3, 9], [7, 8]] : [[10, 7], [1, 11], [5, 9], [4, 7], [7, 6]], R.purple); poly(g, up ? [[10, 7], [19, 1], [16, 6], [17, 9], [13, 8]] : [[10, 7], [19, 11], [15, 9], [16, 7], [13, 6]], R.purple);
    g.ell(10, 7, 3.6, 4, R.purple); g.set(9, 5, R.gold[4]); g.set(11, 5, R.gold[4]); g.set(8, 3, R.purple[3]); g.set(12, 3, R.purple[3]); g.set(9, 9, R.white[3]); g.set(11, 9, R.white[3]);
  });
}
function spiky(f) {
  return mk(18, 14, g => {
    g.rect(3 + f, 11, 3, 3, R.gray[1]); g.rect(11 - f, 11, 3, 3, R.gray[1]);
    g.ell(9, 8, 8, 5.4, R.blue); g.ell(9, 6, 8, 4, R.blue.map((c, i) => R.blue[Math.min(4, i + 1)]), { clip: (x, y) => y < 6 });
    for (const x of [4, 8, 12]) poly(g, [[x - 1.5, 5], [x + 1.5, 5], [x, 0]], R.white); g.rect(0, 6, 0, 0, 0);
    g.ell(3, 9, 2.6, 2.6, R.gold); g.set(2, 8, R.hair[0]); g.line(1, 7, 3, 8, R.hair[0]); g.line(5, 8, 7, 9, 0);
  });
}
function gloop(f) {
  const h = f ? 11 : 9;
  return mk(16, 12, g => { const yb = 12 - h; g.ell(8, yb + h / 2 + 0.5, f ? 6.2 : 7.4, h / 2 + 0.2, R.teal); g.rect(3, yb + h - 1, 10, 1, R.teal[0]); g.rect(4, yb + 2, 2, 1, R.white[3]); g.rect(5, yb + 3, 1, 1, R.white[3]); g.rect(4, yb + h / 2 + 0, 3, 2, R.white[3]); g.rect(9, yb + h / 2 + 0, 3, 2, R.white[3]); g.rect(5, yb + h / 2 + 1, 1, 1, R.hair[0]); g.rect(10, yb + h / 2 + 1, 1, 1, R.hair[0]); });
}
function spider(f) {
  return mk(16, 14, g => {
    for (let k = 0; k < 4; k++) { const a = k * 3 - 4.5 + (f ? 1 : 0); g.line(8, 7, 8 - 4 - k, 5 + a * 0.6, R.purple[1]); g.line(8 - 4 - k, 5 + a * .6, 8 - 5 - k, 11 + (f ? -1 : 1), R.purple[1]); g.line(8, 7, 8 + 4 + k, 5 + a * 0.6, R.purple[1]); g.line(8 + 4 + k, 5 + a * .6, 8 + 5 + k, 11 + (f ? -1 : 1), R.purple[1]); }
    g.ell(8, 7.4, 4.8, 4.6, R.purple.map((c, i) => R.purple[Math.max(0, i - 1)])); g.set(8, 6, R.red[3]); g.set(7, 7, R.red[3]); g.set(9, 7, R.red[3]); g.set(8, 8, R.red[3]);
    g.rect(5, 9, 2, 2, R.gold[4]); g.rect(9, 9, 2, 2, R.gold[4]); g.set(6, 10, R.hair[0]); g.set(10, 10, R.hair[0]);
  });
}
function wisp(shy, f) {
  return mk(18, 20, g => {
    g.ell(9, 8, 7.2, 7, R.ice.map((c, i) => [C('#7a8ec8'), C('#aab8e8'), C('#d8e2ff'), C('#f0f4ff'), C('#ffffff')][i]));
    for (let x = 2; x < 17; x++) { const h = 13 + Math.round(Math.sin(x * 1.1 + f * 1.6) * 2.2) + 3; for (let y = 12; y <= h; y++) g.set(x, y, R.ice.map((c, i) => [C('#7a8ec8'), C('#aab8e8'), C('#d8e2ff'), C('#f0f4ff'), C('#ffffff')][i])[y > h - 1 ? 0 : y > 12 + 1 ? 1 : 2]); }
    if (shy) { g.ell(5, 8, 2.6, 2.4, R.ice.map(() => C('#c4d0f4'))); g.ell(13, 8, 2.6, 2.4, R.ice.map(() => C('#c4d0f4'))); g.rect(4, 7, 3, 1, C('#8a9ad0')); g.rect(12, 7, 3, 1, C('#8a9ad0')); g.rect(7, 11, 4, 1, C('#8a9ad0')); }
    else { g.rect(4, 5, 3, 4, R.hair[0]); g.rect(11, 5, 3, 4, R.hair[0]); g.set(5, 6, R.red[4]); g.set(12, 6, R.red[4]); g.ell(9, 12, 3.4, 2.2, R.red.map(() => R.hair[0])); for (let x = 7; x < 12; x += 2) g.set(x, 11, R.white[3]); g.line(3, 4, 7, 6, R.hair[0]); g.line(15, 4, 11, 6, R.hair[0]); }
  });
}
function slammer(angry) {
  return mk(32, 32, g => {
    g.box(0, 0, 32, 32, R.stone, 3);
    for (let k = 0; k < 4; k++) poly(g, [[3 + k * 7, 31], [9 + k * 7, 31], [6 + k * 7, 26]], R.gray.map((c, i) => R.gray[Math.min(4, i + 1)]));
    for (const [x, y] of [[3, 3], [27, 3], [3, 22], [27, 22]]) { g.rect(x, y, 2, 2, R.stone[0]); g.set(x, y, R.stone[4]); }
    g.rect(5, 9, 8, 6, R.white[3]); g.rect(19, 9, 8, 6, R.white[3]); g.rect(angry ? 8 : 7, 10, 4, 5, angry ? R.red[2] : R.hair[0]); g.rect(angry ? 20 : 21, 10, 4, 5, angry ? R.red[2] : R.hair[0]);
    g.line(4, 7, 13, 11, R.hair[0]); g.line(5, 7, 14, 12, R.hair[0]); g.line(27, 7, 19, 11, R.hair[0]); g.line(26, 7, 18, 12, R.hair[0]);
    g.rect(9, 19, 14, 4, R.hair[0]); for (let x = 10; x < 23; x += 3) g.rect(x, 19, 2, 2, R.white[3]);
  });
}
function cannon() { return mk(16, 16, g => { g.box(1, 7, 14, 9, R.gray, 3); g.ell(10, 11, 7, 4.4, R.gray.map((c, i) => R.gray[Math.max(0, i - 1)])); g.ell(2.5, 11, 2.6, 3.8, R.gray.map(() => R.gray[0])); g.ell(2, 11, 1.2, 2.4, [C('#0a0612'), C('#0a0612')]); g.rect(4, 7, 1, 8, R.gray[4]); g.ell(10, 15, 4, 1.4, R.brown); g.rect(6, 13, 8, 2, R.brown[2]); g.set(13, 8, R.orange[3]); g.set(14, 7, R.gold[3]); }); }
function ball() { return mk(8, 8, g => { g.ell(4, 4, 3.6, 3.6, R.gray.map((c, i) => R.gray[Math.max(0, i - 1)])); g.set(2, 2, R.white[3]); }); }
// ---- boss: Queen Noctua (a great moth)
function moth(f, hurt) {
  const wy = [-6, 0, 7][f];
  return mk(60, 48, g => {
    const wr = R.purple, wr2 = R.pink;
    const wing = (sx) => { const pts = [[30 + sx * 6, 20], [30 + sx * 29, 3 + wy], [30 + sx * 29, 22 + wy * 0.5], [30 + sx * 24, 40 + wy * 0.3], [30 + sx * 8, 34]]; poly(g, pts, wr); const lo = [[30 + sx * 6, 26], [30 + sx * 22, 28 + wy * 0.5], [30 + sx * 18, 44 + wy * 0.2], [30 + sx * 8, 36]]; poly(g, lo, R.purple.map((c, i) => R.purple[Math.min(4, i + 0)])); g.ell(30 + sx * 20, 14 + wy * 0.7, 5.6, 5.6, R.gold); g.ell(30 + sx * 20, 14 + wy * 0.7, 3.4, 3.4, R.red); g.ell(30 + sx * 20, 14 + wy * 0.7, 1.4, 1.6, [R.hair[0], R.hair[0]]); g.set(30 + sx * 19, 12 + wy * .7, R.white[3]); for (let k = 0; k < 4; k++) g.set(30 + sx * (11 + k * 4), 30 + k, R.pink[3]); };
    wing(-1); wing(1);
    g.ell(30, 28, 6.6, 12, R.gray.map((c, i) => R.purple[Math.min(4, i)]));
    for (let y = 22; y < 38; y += 4) g.rect(25, y, 10, 1, R.purple[1]);
    g.ell(30, 14, 7, 6.8, R.skin.map((c, i) => hurt ? R.white[Math.min(3, i)] : R.pink[Math.min(4, i + 0)]));
    g.rect(24, 12, 5, 4, R.hair[0]); g.rect(31, 12, 5, 4, R.hair[0]); g.rect(25, 13, 3, 2, R.red[3]); g.rect(32, 13, 3, 2, R.red[3]); g.line(24, 10, 29, 12, R.hair[0]); g.line(36, 10, 31, 12, R.hair[0]);
    g.rect(28, 18, 4, 2, R.hair[0]);
    g.limb(27, 8, 20, 0, 1.4, R.purple); g.limb(33, 8, 40, 0, 1.4, R.purple); g.set(20, 0, R.gold[4]); g.set(40, 0, R.gold[4]);
    // crown
    for (let k = 0; k < 3; k++) poly(g, [[24 + k * 5, 9], [28 + k * 5, 9], [26 + k * 5, 3 + (k === 1 ? -2 : 1)]], R.gold);
  });
}
function lily(f) {
  return mk(18, 28, g => {
    g.ell(9, 8, 4.6, 4.6, R.skin);
    g.ell(9, 6, 5.6, 4.8, R.hair.map((c, i) => [C('#120a1c'), C('#241438'), C('#3c2456'), C('#5a3a7a'), C('#8a62a8')][i]), { clip: (x, y) => y < 7 || x < 5 || x > 13 });
    g.rect(3, 6, 3, 14 + f, C('#241438')); g.rect(3, 8, 1, 12, C('#3c2456')); g.rect(13, 6, 2, 10, C('#241438'));
    g.set(8, 8, R.hair[0]); g.set(11, 8, R.hair[0]); g.set(10, 10, R.red[2]); g.set(9, 10, R.red[2]);
    poly(g, [[6, 13], [12, 13], [15, 26], [3, 26]], R.white.map((c, i) => [R.pink[1], R.pink[3], R.pink[4], C('#fff'), C('#fff')][i]));
    g.rect(6, 13, 6, 3, R.white[3]); g.rect(7, 16, 4, 1, R.pink[2]); g.rect(4, 25, 10, 1, R.pink[2]);
    g.limb(6, 14, 3, 19 - f * 2, 2, R.skin); g.limb(12, 14, 15, f ? 8 : 18, 2, R.skin); g.set(15, f ? 7 : 18, R.skin[3]);
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 1.2566; g.ell(12.5 + Math.cos(a) * 1.7, 3 + Math.sin(a) * 1.7, 1.3, 1.3, R.white); } g.set(12, 3, R.gold[3]); g.set(13, 3, R.gold[3]);
  });
}
function cage(open) { return mk(40, 44, g => { for (let x = 2; x <= 36; x += 5) g.rect(x, open ? 2 : 4, 2, open ? 12 : 38, R.gold[2]); g.rect(0, 0, 40, 4, R.gold[3]); g.rect(0, 0, 40, 1, R.gold[4]); g.rect(0, 40, 40, 4, R.gold[1]); g.ell(20, 1, 6, 3, R.gold); }); }
function flag(f) {
  return mk(26, 18, g => { const w = [0, 1, 2, 1][f]; for (let x = 0; x < 26; x++) { const h = 16 - Math.floor(x * 0.25), off = Math.round(Math.sin(x * 0.4 + f * 1.6) * 1.5); for (let y = 0; y < h; y++) g.set(x, y + 1 + off, y < 2 ? R.pink[4] : y > h - 3 ? R.pink[1] : R.pink[3]); } g.ell(10, 8, 4, 3.4, R.white); g.set(10, 8, R.gold[3]); g.set(9, 8, R.gold[3]); g.set(10, 7, R.gold[3]); });
}
function checkpoint(on) { return mk(16, 28, g => { g.rect(7, 4, 2, 24, R.brown[2]); g.rect(7, 4, 1, 24, R.brown[4]); g.ell(8, 3, 3, 3, R.gold); if (on) { poly(g, [[9, 6], [16, 9], [9, 13]], R.pink); g.set(11, 9, R.white[3]); } else { poly(g, [[9, 6], [15, 10], [9, 14]], R.gray); } g.rect(3, 26, 10, 2, R.brown[1]); g.rect(3, 26, 10, 1, R.brown[3]); }); }
// ---- shots
function fire(f) { return mk(10, 10, g => { g.ell(5, 5, 3.6 + (f % 2) * 0.4, 3.6, R.orange); g.ell(5, 5, 1.8, 1.8, R.gold); g.set(4, 4, R.white[3]); if (f & 1) g.set(8, 1, R.orange[3]); else g.set(1, 8, R.orange[3]); }); }
function iceb(f) { return mk(10, 10, g => { poly(g, [[5, 0], [9, 5], [5, 10], [1, 5]], R.ice); g.set(4, 3, R.white[3]); if (f & 1) g.set(8, 1, R.white[3]); else g.set(1, 8, R.white[3]); }); }
function boom(f) { return mk(14, 14, g => { const a = f * Math.PI / 2; for (let k = -1; k <= 1; k += 1) { } for (let t = 0; t < 1; t += 0.06) { const aa = -1.2 + t * 2.4 + a, x = 7 + Math.cos(aa) * 4.6, y = 7 + Math.sin(aa) * 4.6; g.ell(x, y, 1.8, 1.8, R.green); } g.ell(7 + Math.cos(a - 1.2) * 4.6, 7 + Math.sin(a - 1.2) * 4.6, 1.2, 1.2, R.green.map(() => R.green[4])); }); }
function spark(f) { return mk(8, 8, g => { g.ell(4, 4, 2.4 + f * 0.4, 2.4 + f * 0.4, R.gold); g.set(4, 4, R.white[3]); }); }
L.buildEnemies = function () {
  const o = {};
  o.chomplet = { f: [chomplet(0), chomplet(1)].map(both), flat: both(chomplet(0, true)) };
  o.snail = { f: [snail(0), snail(1)].map(both), shell: [shell(0), shell(1)].map(both) };
  o.bee = { f: [bee(0), bee(1)].map(both) };
  o.snap = { f: [snap(false), snap(true)].map(both) };
  o.frog = { f: [frog(0), frog(1)].map(both) };
  o.bat = { f: [bat(0), bat(1)].map(both), hang: both(bat(0, true)) };
  o.spiky = { f: [spiky(0), spiky(1)].map(both) };
  o.gloop = { f: [gloop(0), gloop(1)].map(both) };
  o.spider = { f: [spider(0), spider(1)].map(both) };
  o.wisp = { shy: [wisp(true, 0), wisp(true, 1)].map(both), mad: [wisp(false, 0), wisp(false, 1)].map(both) };
  o.slammer = { f: [slammer(false), slammer(true)].map(both) };
  o.cannon = both(cannon()); o.ball = both(ball());
  o.moth = { f: [0, 1, 2].map(i => both(moth(i, false))), hurt: [0, 1, 2].map(i => both(moth(i, true))) };
  o.lily = [lily(0), lily(1)].map(both); o.cage = [cage(false), cage(true)].map(both);
  o.flag = [0, 1, 2, 3].map(i => flag(i).canvas()); o.checkpoint = [checkpoint(false).canvas(), checkpoint(true).canvas()];
  o.fire = [0, 1, 2, 3].map(i => fire(i).canvas()); o.ice = [0, 1, 2, 3].map(i => iceb(i).canvas()); o.boom = [0, 1, 2, 3].map(i => boom(i).canvas()); o.spark = [0, 1, 2].map(i => spark(i).canvas());
  o.bombS = mk(12, 12, g => { g.ell(6, 7, 4.6, 4.6, R.gray.map((c, i) => R.gray[Math.max(0, i - 1)])); g.set(4, 5, R.white[3]); g.limb(8, 3, 9, 1, 1.2, R.brown); g.set(9, 0, R.orange[3]); }).canvas();
  return o;
};
})(window.LILY = window.LILY || {});
