/* Leap World Lily — core: constants, math, palette helpers and the pixel-sprite painter. */
(function (L) {
'use strict';
L.W = 384; L.H = 216; L.T = 16;
L.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
L.lerp = (a, b, t) => a + (b - a) * t;
L.sign = v => v < 0 ? -1 : v > 0 ? 1 : 0;
// deterministic hash noise
L.hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s | 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
L.rng = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
L.rand = Math.random;

// ---- colour ----
const cc = {};
L.C = hex => {                       // '#rrggbb' -> packed ABGR (little-endian ImageData)
  if (typeof hex === 'number') return hex;
  let v = cc[hex]; if (v !== undefined) return v;
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return cc[hex] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
};
L.rgb = c => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
L.pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
L.mix = (a, b, t) => { const A = L.rgb(L.C(a)), B = L.rgb(L.C(b)); return L.pack(A[0] + (B[0] - A[0]) * t | 0, A[1] + (B[1] - A[1]) * t | 0, A[2] + (B[2] - A[2]) * t | 0); };
L.css = c => { c = L.C(c); return 'rgb(' + (c & 255) + ',' + ((c >> 8) & 255) + ',' + ((c >> 16) & 255) + ')'; };
L.ramp = arr => arr.map(L.C);

// Master ramps (dark -> light). One light source: top-left.
L.R = {
  skin:  L.ramp(['#7a4a3a', '#b5714f', '#dd9a6e', '#f2bd91', '#ffdcbc']),
  hair:  L.ramp(['#2f1410', '#5a2416', '#8e3d1c', '#c0622a', '#e8924a']),
  teal:  L.ramp(['#0f3446', '#18586e', '#23828f', '#45b5ab', '#8fe3c8']),
  red:   L.ramp(['#44101c', '#861a2b', '#c92f3c', '#ef5e4c', '#ff9a72']),
  khaki: L.ramp(['#43362a', '#715b40', '#a08658', '#cfb27c', '#ead8a6']),
  boot:  L.ramp(['#21120f', '#472818', '#74442a', '#a26a3a']),
  white: L.ramp(['#7d83a3', '#b6bdd8', '#e6eafa', '#ffffff']),
  gold:  L.ramp(['#6b3a10', '#b2701a', '#e8a826', '#ffd452', '#fff3a6']),
  orange:L.ramp(['#5b1c10', '#a63a14', '#e36a1e', '#ff9a34', '#ffd27a']),
  ice:   L.ramp(['#17335e', '#2c63a6', '#58a4e0', '#a4dcff', '#eafaff']),
  green: L.ramp(['#123a26', '#1f6b34', '#3a9e3c', '#76cf4e', '#c4f27c']),
  purple:L.ramp(['#2a1650', '#4d2a86', '#7a4bc0', '#a98af0', '#d6c4ff']),
  pink:  L.ramp(['#5a1840', '#a02e6a', '#e0568c', '#ff8fb0', '#ffd0dc']),
  stone: L.ramp(['#1f2233', '#3b4058', '#5f6785', '#8b93b0', '#bcc4dc']),
  brown: L.ramp(['#2e1a16', '#5a3626', '#8a5a38', '#b88450', '#dcb27a']),
  blue:  L.ramp(['#10224a', '#1e4a94', '#2f7ad6', '#5fb0ff', '#b4e0ff']),
  gray:  L.ramp(['#2a2a34', '#4a4a5a', '#7a7a90', '#a8a8bc', '#d8d8e8']),
};
L.INK = L.C('#150d22');

// ---- Spr: a pixel buffer with shaded primitives ----
class Spr {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.d[y * this.w + x] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  // ellipse shaded from a ramp; light from upper-left
  ell(cx, cy, rx, ry, ramp, o) {
    o = o || {}; const lx = o.lx === undefined ? -0.55 : o.lx, ly = o.ly === undefined ? -0.65 : o.ly, n = ramp.length;
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      if (o.clip && !o.clip(x, y)) continue;
      const z = Math.sqrt(1 - d2);
      let t = 0.5 + 0.5 * (-(nx * lx + ny * ly) * 0.9 + (z - 0.55) * 0.55) * 1.25;
      t = L.clamp(t, 0, 0.999);
      let i = Math.floor(t * n);
      if (o.flat) i = o.flat;
      this.set(x, y, ramp[i]);
    }
  }
  // thick line with 2-tone shading (lit upper-left edge)
  limb(x0, y0, x1, y1, w, ramp, hi) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2)), r = w / 2;
    const mid = ramp[Math.min(2, ramp.length - 1)], dark = ramp[Math.max(0, 1)], lit = ramp[Math.min(3, ramp.length - 1)];
    for (let pass = 0; pass < 3; pass++) {
      const col = pass === 0 ? dark : pass === 1 ? mid : lit, off = pass === 0 ? 0.6 : pass === 1 ? 0 : -0.7, rr = pass === 0 ? r : pass === 1 ? r - 0.5 : Math.max(0.5, r - 1.3);
      if (pass === 2 && w < 3) continue;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, x = x0 + (x1 - x0) * t + off, y = y0 + (y1 - y0) * t + off * 0.6;
        for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++)
          if ((xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 <= rr * rr + 0.25) this.set(xx, yy, col);
      }
    }
  }
  line(x0, y0, x1, y1, c) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  // rounded rectangle shaded vertically/horizontally with a ramp
  box(x, y, w, h, ramp, r = 1) {
    const n = ramp.length;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const cx = (i < r ? r - i : i >= w - r ? i - (w - r - 1) : 0), cy = (j < r ? r - j : j >= h - r ? j - (h - r - 1) : 0);
      if (cx && cy && cx + cy > r + 1) continue;
      let t = 0.5 - (i / w - 0.5) * 0.35 - (j / h - 0.5) * 0.65 + 0.12;
      this.set(x + i, y + j, ramp[L.clamp(Math.floor(t * n), 0, n - 1)]);
    }
  }
  blit(s, x, y) { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const c = s.d[j * s.w + i]; if (c >>> 24) this.set(x + i, y + j, c); } }
  flipped() { const o = new Spr(this.w, this.h); for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) o.d[j * this.w + (this.w - 1 - i)] = this.d[j * this.w + i]; return o; }
  // coloured outline: each outline pixel takes a darkened version of the neighbour it hugs
  outline(col, strength = 0.32) {
    const w = this.w, h = this.h, src = this.d, out = new Uint32Array(src);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[y * w + x] >>> 24) continue;
      let best = 0;
      if (x > 0 && src[y * w + x - 1] >>> 24) best = src[y * w + x - 1];
      else if (x < w - 1 && src[y * w + x + 1] >>> 24) best = src[y * w + x + 1];
      else if (y > 0 && src[(y - 1) * w + x] >>> 24) best = src[(y - 1) * w + x];
      else if (y < h - 1 && src[(y + 1) * w + x] >>> 24) best = src[(y + 1) * w + x];
      if (!best) continue;
      if (col) out[y * w + x] = col; else {
        const r = best & 255, g = (best >> 8) & 255, b = (best >> 16) & 255;
        out[y * w + x] = L.pack((r * strength + 14) | 0, (g * strength + 8) | 0, (b * strength + 26) | 0);
      }
    }
    this.d = out; return this;
  }
  // 1px lighter rim on pixels whose upper-left neighbour is empty (adds punch)
  rim(ramps) { return this; }
  tint(fn) { for (let i = 0; i < this.d.length; i++) if (this.d[i] >>> 24) this.d[i] = fn(this.d[i]); return this; }
  white() { const o = new Spr(this.w, this.h); for (let i = 0; i < this.d.length; i++) if (this.d[i] >>> 24) o.d[i] = L.pack(255, 255, 255); return o; }
  canvas() { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; const x = c.getContext('2d'); const id = x.createImageData(this.w, this.h); new Uint32Array(id.data.buffer).set(this.d); x.putImageData(id, 0, 0); return c; }
}
L.Spr = Spr;
// map a ramp index safely
L.pick = (ramp, i) => ramp[L.clamp(i | 0, 0, ramp.length - 1)];
// ordered 4x4 dither threshold
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
L.bayer = (x, y) => B4[(y & 3) * 4 + (x & 3)] / 16;
})(window.LILY = window.LILY || {});
