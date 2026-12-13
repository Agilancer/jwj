/* Tile painters: one pixel at a time, per theme. Autotiled by neighbour mask (1 up, 2 right, 4 down, 8 left = solid). */
(function (L) {
'use strict';
const R = L.R, S = L.Spr, H = L.hash;
const T = 16;
const THEMES = {
  meadow: { body: R.brown, cap: R.green, bg: 'sky' },
  cave:   { body: L.ramp(['#17122b', '#2a2148', '#43386f', '#64559c', '#8f80c8']), cap: L.ramp(['#17122b', '#2a2148', '#3d6f78', '#58b4a8', '#a8f0d0']) },
  citadel:{ body: L.ramp(['#231a3a', '#443463', '#76568a', '#b07a8c', '#eaa98e']), cap: L.ramp(['#341f43', '#7a4a78', '#c07a84', '#f0a98a', '#ffe0a8']) },
};
L.THEMES = THEMES;
const cache = {};
function dirtPix(th, x, y, v, mask) {
  const b = th.body, g = H(x, y, v * 3 + 1), blob = H(x >> 1, y >> 1, v + 9);
  let i = 2;
  if (blob < 0.14) i = 1; else if (blob > 0.9) i = 3;
  if (g < 0.012) i = 0; else if (g > 0.996) i = 4;
  return b[i];
}
function solid(theme, mask, v, ty) {
  const th = THEMES[theme], s = new S(T, T), b = th.body, cap = th.cap;
  const up = mask & 1, right = mask & 2, down = mask & 4, left = mask & 8;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let c = dirtPix(th, x, y, v, mask);
    if (theme === 'citadel') {                         // masonry
      const row = y >> 3, off = row ? 8 : 0, bx = (x + off) & 15;
      c = b[(row + (v & 1)) % 2 ? 2 : 3];
      if (H(x >> 2, y >> 2, v + 4) < 0.2) c = b[2];
      if ((y & 7) === 7) c = b[0]; else if ((y & 7) === 0) c = b[4];
      else if (bx === 15) c = b[1]; else if (bx === 0) c = b[4];
      else if (H(x, y, v) > 0.97) c = b[1];
    }
    // darker toward depth (no cap): gentle shading for layered ground
    if (!left && x === 0) c = b[4]; else if (!right && x === T - 1) c = b[0];
    if (!down && y === T - 1) c = b[0];
    if (down === 0 && y === T - 2 && theme !== 'citadel') c = b[1];
    // top cap
    if (!up) {
      if (theme === 'meadow') {
        const depth = 4 + (H(x + v * 16, 3, 2) < 0.45 ? 1 : 0) + ((x + v) % 5 === 0 ? 1 : 0) - (H(x, 7, v) < 0.2 ? 1 : 0);
        if (y < depth) { c = y === 0 ? cap[4] : y < 2 ? cap[3] : y < depth - 1 ? cap[2] : cap[1]; if (y === 1 && H(x, y, v) < 0.3) c = cap[4]; if (y === 0 && (x + v * 3) % 7 === 0) c = cap[3]; }
        else if (y === depth) c = b[0];
      } else if (theme === 'cave') {
        const depth = 2 + (H(x + v * 9, 1, 4) < 0.5 ? 1 : 0);
        if (y < depth) c = y === 0 ? cap[4] : cap[2]; else if (y === depth) c = b[1];
        if (y === 0 && H(x, 0, v + 3) < 0.5) c = cap[3];
      } else { if (y < 2) c = cap[y ? 3 : 4]; else if (y === 2) c = b[0]; }
    }
    if (!down && theme === 'cave' && y >= T - 3 && H(x + v, 5, 1) < 0.35 - (T - 1 - y) * 0.1) c = b[1];
    s.set(x, y, c);
  }
  // rounded outer corners
  const rm = (x, y) => s.set(x, y, 0);
  if (!up && !left) { rm(0, 0); } if (!up && !right) { rm(T - 1, 0); }
  if (!down && !left) { rm(0, T - 1); } if (!down && !right) { rm(T - 1, T - 1); }
  // cave: crystal specks / meadow pebbles
  if (theme === 'cave' && up && H(ty, v, 77) < 0.12) { const px = 4 + (v * 5) % 8, py = 5 + (v * 3) % 7; s.set(px, py, cap[4]); s.set(px, py + 1, cap[3]); s.set(px - 1, py + 1, cap[2]); s.set(px + 1, py + 1, cap[2]); }
  if (theme === 'meadow' && up && v === 1) { s.rect(6, 9, 3, 2, b[3]); s.rect(6, 9, 3, 1, b[4]); s.rect(6, 11, 3, 1, b[0]); }
  if (theme === 'meadow' && up && v === 2) { s.set(11, 8, b[4]); s.set(3, 12, b[4]); s.set(4, 12, b[3]); }
  return s;
}
function oneway(theme, v) {
  const s = new S(T, T);
  if (theme === 'meadow') {            // wooden log plank with grass tuft
    s.rect(0, 0, T, 6, R.brown[2]); s.rect(0, 0, T, 1, R.brown[4]); s.rect(0, 1, T, 1, R.brown[3]); s.rect(0, 5, T, 1, R.brown[1]); s.rect(0, 6, T, 1, R.brown[0]);
    for (let x = 0; x < T; x += 5) s.set(x + (v % 3), 3, R.brown[1]);
    s.set(1, 2, R.brown[1]); s.set(T - 2, 2, R.brown[1]); s.set(0, 0, 0); s.set(T - 1, 0, 0); s.set(0, 6, 0); s.set(T - 1, 6, 0);
    s.rect(2, 3, 1, 1, R.gray[3]); s.rect(13, 3, 1, 1, R.gray[3]);
  } else if (theme === 'cave') {      // glowing mushroom-cap shelf
    const c = R.teal;
    s.rect(0, 0, T, 5, c[2]); s.rect(0, 0, T, 1, c[4]); s.rect(0, 1, T, 1, c[3]); s.rect(0, 4, T, 1, c[1]); s.rect(0, 5, T, 1, c[0]);
    for (let x = 2; x < T; x += 4) { s.set(x, 2, c[4]); s.set(x + 1, 3, c[3]); }
    s.set(0, 0, 0); s.set(T - 1, 0, 0);
  } else {                            // carved marble ledge
    const c = R.stone;
    s.rect(0, 0, T, 5, c[3]); s.rect(0, 0, T, 1, c[4]); s.rect(0, 4, T, 1, c[1]); s.rect(0, 5, T, 1, c[0]);
    s.rect(7, 1, 2, 3, c[2]); s.rect(0, 5, 1, 1, 0); s.rect(T - 1, 5, 1, 1, 0);
  }
  return s;
}
function brick(theme) {
  const s = new S(T, T), c = theme === 'cave' ? R.purple : theme === 'citadel' ? R.pink : R.orange;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const row = y >> 2, off = row & 1 ? 4 : 0, bx = (x + off) & 7;
    let col = c[2];
    if ((y & 3) === 3) col = c[0]; else if ((y & 3) === 0) col = c[3];
    else if (bx === 7) col = c[1]; else if (bx === 0) col = c[3];
    if (x === 0 || y === 0) col = c[4]; if (x === T - 1 || y === T - 1) col = c[0];
    s.set(x, y, col);
  }
  return s;
}
function question(fr, used) {
  const s = new S(T, T), c = used ? R.brown : R.gold;
  s.box(0, 0, T, T, used ? R.brown : R.gold, 2);
  for (let x = 1; x < T - 1; x++) { s.set(x, 0, used ? c[3] : c[4]); s.set(x, T - 1, c[0]); }
  for (let y = 1; y < T - 1; y++) { s.set(0, y, used ? c[3] : c[4]); s.set(T - 1, y, c[1]); }
  s.set(0, 0, 0); s.set(T - 1, 0, 0); s.set(0, T - 1, 0); s.set(T - 1, T - 1, 0);
  [[2, 2], [T - 3, 2], [2, T - 3], [T - 3, T - 3]].forEach(p => s.set(p[0], p[1], c[0]));
  if (used) { s.rect(4, 4, 8, 8, R.brown[1]); s.rect(5, 5, 6, 6, R.brown[0]); return s; }
  const q = ['..XXXX..', '.XX..XX.', '.XX..XX.', '....XX..', '...XX...', '...XX...', '........', '...XX...'];
  q.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') { s.set(4 + i + 1, 3 + j + 1, c[0]); s.set(4 + i, 3 + j, R.white[3]); } }));
  // shine sweep
  const d = (fr * 6) % 24 - 4; for (let k = 0; k < 16; k++) { const x = d - k, y = k; if (x > 1 && x < T - 2 && y > 1 && y < T - 2 && (k < 4 || k > 5)) { s.set(x, y, R.gold[4]); } }
  return s;
}
function spikes(theme) {
  const s = new S(T, T), c = theme === 'cave' ? L.ramp(['#27304a', '#4a5a7a', '#8aa0c0', '#c8e0f4', '#ffffff']) : R.gray;
  for (let k = 0; k < 4; k++) for (let y = 7; y < 16; y++) {
    const half = 0.5 + (y - 7) / 8 * 2.0, cx = k * 4 + 2;
    for (let x = Math.ceil(cx - half); x < cx + half; x++) s.set(x, y, x < cx - 0.4 ? c[4] : x < cx + 0.4 ? c[3] : c[1]);
  }
  s.rect(0, 15, T, 1, c[0]);
  return s;
}
function pipePart(theme, top, rightHalf) {
  const s = new S(T, T), c = R.green, off = rightHalf ? 16 : 0;
  const prof = p => p < 0.08 ? 1 : p < 0.2 ? 3 : p < 0.3 ? 4 : p < 0.5 ? 3 : p < 0.75 ? 2 : p < 0.92 ? 1 : 0;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const gx = x + off; let lo = top && y < 12 ? 0 : 2, hi = 32 - lo;
    if (gx < lo || gx >= hi) continue;
    let i = prof((gx - lo + 0.5) / (hi - lo));
    if (top && y < 12) { if (y === 0 || y === 11) i = 0; else if (y === 1) i = Math.min(4, i + 1); else if (y === 10) i = Math.max(0, i - 1); if (gx === 0 || gx === 31) i = 0; }
    else if (!top || y >= 12) { if (gx === lo || gx === hi - 1) i = 0; if (top && y === 12) i = 0; }
    s.set(x, y, c[i]);
  }
  return s;
}
function crumble(theme, st) {
  const s = solid(theme, 1 | 0, 1, 0), c = R.stone;
  s.tint(col => L.mix(col, '#c8b090', 0.25));
  s.line(3, 3, 7, 8, R.brown[0]); s.line(7, 8, 6, 12, R.brown[0]); s.line(7, 8, 12, 10, R.brown[0]); s.line(12, 10, 13, 14, R.brown[0]);
  return s;
}
function bridge() { const s = new S(T, T); s.rect(0, 0, T, 4, R.brown[3]); s.rect(0, 0, T, 1, R.brown[4]); s.rect(0, 3, T, 1, R.brown[1]); for (let x = 3; x < T; x += 8) s.rect(x, 0, 1, 4, R.brown[1]); return s; }
function spring(c) {  // c = compression 0..2
  const s = new S(T, T), h = [10, 7, 4][c];
  const y0 = T - h;
  s.box(1, y0 - 3, 14, 4, R.red, 1);
  for (let y = y0 + 1; y < T - 2; y++) { const k = (y - y0) % 2; s.rect(3, y, 10, 1, k ? R.gray[2] : R.gray[4]); s.set(3, y, R.gray[1]); s.set(12, y, R.gray[1]); }
  s.box(1, T - 3, 14, 3, R.red, 1);
  return s.outline();
}
L.buildTiles = function () {
  const out = { solid: {}, oneway: {}, brick: {}, q: [], used: null, spikes: {}, pipe: {}, crumble: {}, bridge: null, spring: [] };
  for (const th of ['meadow', 'cave', 'citadel']) {
    out.solid[th] = {};
    for (let m = 0; m < 16; m++) { out.solid[th][m] = []; for (let v = 0; v < 3; v++) out.solid[th][m][v] = solid(th, m, v, 0).canvas(); }
    out.oneway[th] = [0, 1, 2].map(v => oneway(th, v).canvas()); out.brick[th] = brick(th).canvas(); out.spikes[th] = spikes(th).canvas(); out.crumble[th] = crumble(th).canvas();
  }
  for (let f = 0; f < 4; f++) out.q.push(question(f, false).canvas());
  out.used = question(0, true).canvas();
  out.pipe = { tl: pipePart('', true, false).canvas(), tr: pipePart('', true, true).canvas(), bl: pipePart('', false, false).canvas(), br: pipePart('', false, true).canvas() };
  out.bridge = bridge().canvas(); out.spring = [0, 1, 2].map(c => spring(c).canvas());
  return out;
};
})(window.LILY = window.LILY || {});
