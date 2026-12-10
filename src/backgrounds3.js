'use strict';
/* Parallax backgrounds for worlds 6-8 (Starfall Reach, Abyssal Coast, Velscour's Dominion).
   Everything is painted into 640x320 Uint32 buffers once and cached by J.bg.get().
   Reminder of how J.bg.draw frames them: the sky is static with its bottom edge on the view
   bottom (so only its lower ~240 rows and left ~430 columns are on screen), ordinary layers
   sit with row 320 on the view bottom (+off) and `top` layers hang from the view top. */
(() => {
  const { BW, BH, BAYER, ridge } = J.bg.kit;
  const S = J.bg.STYLES;
  const TAU = Math.PI * 2;

  // ---------- colour + pixel primitives (colours are '#rrggbb' or packed ABGR numbers) ----------
  const kc = {};
  const K = (c) => {
    if (typeof c === 'number') return c;
    let v = kc[c];
    if (v === undefined) { const n = parseInt(c.slice(1), 16); v = kc[c] = (0xff000000 | (n & 255) << 16 | (n & 0xff00) | (n >> 16) & 255) >>> 0; }
    return v;
  };
  const mix = (a, b, t) => {
    a = K(a); b = K(b); if (t <= 0) return a; if (t >= 1) return b;
    const r = (a & 255) + ((b & 255) - (a & 255)) * t, g = (a >> 8 & 255) + ((b >> 8 & 255) - (a >> 8 & 255)) * t, bl = (a >> 16 & 255) + ((b >> 16 & 255) - (a >> 16 & 255)) * t;
    return (0xff000000 | bl << 16 | g << 8 | r) >>> 0;
  };
  const TH = new Float32Array(16); for (let i = 0; i < 16; i++) TH[i] = (BAYER[i] + 0.5) / 16;
  const th = (x, y) => TH[(y & 3) << 2 | (x & 3)];
  const wx = (x) => ((x | 0) % BW + BW) % BW;
  const mk = () => ({ w: BW, h: BH, d: new Uint32Array(BW * BH) });
  const P = (B, x, y, c) => { y |= 0; if (y >= 0 && y < BH) B.d[y * BW + wx(x)] = K(c); };
  const G = (B, x, y) => { y |= 0; return y >= 0 && y < BH ? B.d[y * BW + wx(x)] : 0; };
  const D = (B, x, y, c, v) => { x |= 0; y |= 0; if (v > th(x, y)) P(B, x, y, c); };          // dithered put, coverage v
  // soft light: mixes over what is there in `steps` dithered levels (stays crisp, no smooth alpha soup)
  const L = (B, x, y, c, a, steps = 4) => {
    x |= 0; y |= 0; if (!(a > 0) || y < 0 || y >= BH) return;
    const q = Math.min(steps, Math.floor(a * steps + th(x, y))) / steps; if (q <= 0) return;
    const i = y * BW + wx(x), e = B.d[i];
    if (e) B.d[i] = mix(e, c, q); else if (q > 0.5) B.d[i] = K(c);
  };
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // pick a tone from a ramp with dithered transitions, v in 0..1 (a null entry leaves the pixel alone)
  const tone = (ramp, v, x, y) => ramp[clamp(Math.floor(v * (ramp.length - 1) + th(x, y)), 0, ramp.length - 1)];

  // vertical dithered gradient; stops are hex or [pos 0..1, hex]
  function grad(stops, steps = 4) {
    const B = mk(), st = stops.map((s, i) => (Array.isArray(s) ? s : [i / (stops.length - 1), s]));
    const tabs = []; for (let i = 0; i < st.length - 1; i++) { const t = []; for (let q = 0; q <= steps; q++) t.push(mix(st[i][1], st[i + 1][1], q / steps)); tabs.push(t); }
    for (let y = 0, i = 0; y < BH; y++) {
      const t = y / (BH - 1); while (i < st.length - 2 && t > st[i + 1][0]) i++;
      const f = clamp((t - st[i][0]) / (st[i + 1][0] - st[i][0])) * steps, tab = tabs[i];
      for (let x = 0; x < BW; x++) B.d[y * BW + x] = tab[Math.min(steps, Math.floor(f + th(x, y)))];
    }
    return B;
  }
  // value noise that tiles every 640 px in x; fbm() sums octaves. sq > 1 flattens it into streaks.
  function vnoise(seed, cell) {
    const nx = BW / cell, ny = Math.ceil(BH * 4 / cell) + 2, g = new Float32Array(nx * ny), r = J.rng(seed);
    for (let i = 0; i < g.length; i++) g[i] = r();
    return (x, y) => {
      const gx = x / cell, gy = Math.abs(y) / cell, x0 = Math.floor(gx), y0 = Math.floor(gy) % (ny - 1);
      let fx = gx - x0, fy = gy - Math.floor(gy); fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const xa = ((x0 % nx) + nx) % nx, xb = (xa + 1) % nx, r0 = y0 * nx, r1 = r0 + nx;
      const a = g[r0 + xa], b = g[r0 + xb], c = g[r1 + xa], d = g[r1 + xb];
      return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
    };
  }
  function fbm(seed, cell, oct, sq = 1) {
    const ns = []; let tot = 0;
    for (let i = 0, c = cell, a = 1; i < oct && c >= 5; i++, c /= 2, a *= 0.5) { ns.push([vnoise(seed + i * 17, c), a]); tot += a; }
    return (x, y) => { let s = 0; for (let i = 0; i < ns.length; i++) s += ns[i][0](x, y * sq) * ns[i][1]; return s / tot; };
  }
  // samples a smooth field f on a 2 px grid over rows y0..y1 and interpolates: a quarter of the
  // noise evaluations for big sky fields (the per-pixel dither keeps the detail crisp)
  function grid2(f, y0, y1) {
    const w = BW >> 1, h = ((y1 - y0) >> 1) + 2, A = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) A[j * w + i] = f(i * 2, y0 + j * 2);
    return (x, y) => {
      const gx = (((x % BW) + BW) % BW) / 2, gy = clamp((y - y0) / 2, 0, h - 1.001), i0 = gx | 0, j0 = gy | 0, fx = gx - i0, fy = gy - j0, i1 = (i0 + 1) % w, r0 = j0 * w, r1 = r0 + w;
      const top = A[r0 + i0] + (A[r0 + i1] - A[r0 + i0]) * fx, bot = A[r1 + i0] + (A[r1 + i1] - A[r1 + i0]) * fx;
      return top + (bot - top) * fy;
    };
  }
  const paint = (c, x, y, a, b) => (typeof c === 'function' ? c(x, y, a, b) : c);
  function ell(B, cx, cy, rx, ry, c) { // c: colour or (x, y, u, v) => colour|0 with u,v in -1..1
    for (let y = Math.floor(-ry); y <= ry; y++) for (let x = Math.floor(-rx); x <= rx; x++) {
      const u = x / rx, v = y / ry; if (u * u + v * v > 1) continue;
      const col = paint(c, Math.round(cx + x), Math.round(cy + y), u, v); if (col) P(B, cx + x, cy + y, col);
    }
  }
  function rect(B, x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const col = paint(c, x + i, y + j, i, j); if (col) P(B, x + i, y + j, col); } }
  function line(B, x0, y0, x1, y1, c, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); for (let k = 0; k < w; k++) P(B, x + k, y, c); }
  }
  function poly(B, pts, c) { // scanline fill, c colour or (x, y) => colour|0
    let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(BH - 1, Math.floor(y1)); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) { const col = paint(c, x, y); if (col) P(B, x, y, col); }
    }
  }
  // dithered radial glow (soft light) from full strength at r0 down to nothing at r1
  function halo(B, cx, cy, r0, r1, c, max = 1, pow = 1.5, sy = 1) {
    for (let y = Math.floor(-r1 / sy); y <= r1 / sy; y++) for (let x = -r1; x <= r1; x++) {
      const d = Math.hypot(x, y * sy); if (d > r1) continue;
      L(B, cx + x, cy + y, c, max * Math.pow(1 - clamp((d - r0) / (r1 - r0)), pow));
    }
  }
  function stars(B, n, seed, y0, y1, cols) {
    const r = J.rng(seed);
    for (let i = 0; i < n; i++) {
      const x = Math.floor(r() * BW), y = Math.floor(y0 + r() * (y1 - y0)), k = r(), c = cols[Math.floor(r() * cols.length)];
      P(B, x, y, k < 0.25 ? cols[0] : mix(c, G(B, x, y), 0.35 + r() * 0.4));
      if (k < 0.035) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P(B, x + dx, y + dy, mix(c, G(B, x + dx, y + dy), 0.55)); P(B, x, y, '#ffffff'); }
    }
  }
  // silhouette under a height line. pal: { edge, light, mid, dark, haze }. Lit from the upper left
  // like kit.mountains; o.haze = [y0, y1, max] fades the foot into pal.haze (distance mist),
  // o.tex(x, y, d, c, top) may return a replacement colour for texture.
  function land(B, hf, pal, o = {}) {
    const H = new Float32Array(BW); for (let x = 0; x < BW; x++) H[x] = hf(x);
    const p = { edge: K(pal.edge || pal.light), light: K(pal.light), mid: K(pal.mid), dark: K(pal.dark || pal.mid) }, hz = pal.haze ? K(pal.haze) : 0;
    const lk = o.lit === undefined ? 40 : o.lit;
    for (let x = 0; x < BW; x++) {
      const top = Math.round(H[x]), s = (H[(x + BW - 3) % BW] - H[(x + 3) % BW]) / 6; // >0 rising to the right
      const Ld = Math.min(o.maxLit || 26, Math.max(0, (s - 0.08) * lk)), Dd = Math.min(o.maxDark || 34, Math.max(0, (-s - 0.12) * lk));
      for (let y = Math.max(0, top); y < BH; y++) {
        const d = y - top; let c = p.mid;
        if (d === 0) c = p.edge;
        else if (Ld > 0 && d < Ld + 2 && (d < Ld - 2 || (Ld + 2 - d) / 4 > th(x, y))) c = p.light;
        else if (Dd > 0 && d < Dd + 2 && (d < Dd - 2 || (Dd + 2 - d) / 4 > th(x, y))) c = p.dark;
        if (o.tex) { const t = o.tex(x, y, d, c, top); if (t) c = K(t); }
        if (hz && y > o.haze[0]) { const a = clamp((y - o.haze[0]) / (o.haze[1] - o.haze[0])) * (o.haze[2] || 1); if (a > th(x, y)) c = hz; }
        B.d[y * BW + x] = c;
      }
    }
    return H;
  }
  // dithered mist band over rows y0..y1 (coverage a0 -> a1); only=true leaves empty pixels empty
  function fog(B, y0, y1, c, a0, a1, only, wave) {
    for (let y = Math.max(0, y0); y < Math.min(BH, y1); y++) for (let x = 0; x < BW; x++) {
      if (only && !B.d[y * BW + x]) continue;
      let a = a0 + (a1 - a0) * (y - y0) / (y1 - y0); if (wave) a *= wave(x, y);
      if (a > th(x, y)) B.d[y * BW + x] = K(c);
    }
  }
  const hash = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

  // =====================================================================================
  //  WORLD 6: STARFALL REACH
  // =====================================================================================

  // shaded sphere: ramp dark -> light, optional bands(v, u) offset, lit from the upper left
  function planet(B, cx, cy, r, ramp, o = {}) {
    const lx = o.lx === undefined ? -0.55 : o.lx, ly = o.ly === undefined ? -0.5 : o.ly, lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d2 = (x * x + y * y) / (r * r); if (d2 > 1) continue;
      const u = x / r, v = y / r, z = Math.sqrt(1 - d2);
      let l = clamp(u * lx + v * ly + z * lz + 0.12);
      if (o.bands) l = clamp(l * (0.78 + 0.3 * o.bands(u, v, z)));
      let c = tone(ramp, l, cx + x, cy + y);
      if (o.surf) c = o.surf(cx + x, cy + y, u, v, l, c) || c;
      if (d2 > 1 - 2.2 / r && o.rim && l > 0.3) c = o.rim;
      if (c) P(B, cx + x, cy + y, c);
    }
  }
  // tilted ring; half = -1 draws the part behind the planet, +1 the part in front
  function ring(B, cx, cy, r0, r1, sq, tilt, half, ramp, pr) {
    const ca = Math.cos(tilt), sa = Math.sin(tilt);
    for (let y = -r1; y <= r1; y++) for (let x = -r1; x <= r1; x++) {
      const rx = x * ca + y * sa, ry = (-x * sa + y * ca) / sq, d = Math.hypot(rx, ry);
      if (d < r0 || d > r1 || (ry < 0 ? -1 : 1) !== half) continue;
      const t = (d - r0) / (r1 - r0), gap = Math.abs(t - 0.58) < 0.05 || t > 0.93 && t < 0.96;
      if (gap) continue;
      // the planet's shadow falls across the ring to the lower right
      const sh = pr && x > 0 && Math.abs(-x * 0.55 + y * 0.84 + pr * 0.1) < pr * 0.82 && half < 0;
      const v = sh ? 0.08 : 0.35 + 0.65 * Math.sin(t * 19 + 1) * 0.5 + 0.3 * (1 - t);
      const c = tone(ramp, clamp(v), cx + x, cy + y);
      if (c) D(B, cx + x, cy + y, c, sh ? 0.5 : 0.55 + 0.45 * Math.sin(t * 3.1));
    }
  }
  function crater(B, cx, cy, rx, pal) {
    const ry = Math.max(2, Math.round(rx * 0.32));
    ell(B, cx, cy, rx + 2, ry + 1, (x, y, u, v) => (v < -0.2 ? pal.light : v > 0.55 ? pal.dark : 0));           // raised rim
    ell(B, cx, cy, rx, ry, (x, y, u, v) => {
      const s = -u * 0.7 - v * 0.9;                     // inner wall facing away from the light is dark
      return s > 0.25 ? (s > 0.6 || th(x, y) < 0.5 ? pal.pit : pal.dark) : s < -0.5 ? pal.light : pal.dark;
    });
  }

  S.moon = () => {
    const sky = grad(['#04030c', '#070818', '#0c1028', '#141c3e', '#1e2c54', '#2c3e68']);
    const mw = fbm(5, 160, 4);
    for (let y = 0; y < 260; y++) for (let x = 0; x < BW; x++) { // a faint galactic band falling to the right
      const b = 1 - Math.abs((y - 60 - x * 0.22 + 40 * Math.sin(x / BW * TAU)) / 46);
      if (b > 0) L(sky, x, y, '#4a4a8a', b * (mw(x, y) - 0.3) * 0.9, 3);
    }
    stars(sky, 330, 11, 0, 285, ['#ffffff', '#b8c4ff', '#ffe0c0', '#9a9ae0', '#c8a0e8']);
    // the ringed giant
    const PX = 258, PY = 158, PR = 54, ringR = ['#2a2648', '#4e4470', '#7a6890', '#a890a8', '#d0b8b8'];
    halo(sky, PX, PY, PR, PR + 26, '#5a4a8a', 0.4, 2);
    ring(sky, PX, PY, PR * 1.28, PR * 2.05, 0.27, -0.33, -1, ringR, PR);
    const bn = ridge(77, 1, [2, 5, 9]);
    planet(sky, PX, PY, PR, ['#0d0c22', '#1c1838', '#3a2c58', '#644670', '#946080', '#bc8a90', '#dcb4a0'], {
      bands: (u, v) => Math.sin((v + u * 0.34) * 13 + bn((u + 1) * 160) * 1.6) * 0.5 + 0.5 * Math.sin((v + u * 0.34) * 31), rim: '#c8a0b0',
      surf: (x, y, u, v, l) => (Math.hypot(u + 0.2 - (v - 0.34) * 0.3, (v - 0.34) * 2.6) < 0.2 && l > 0.3 ? (Math.hypot(u + 0.2, (v - 0.34) * 2.6) < 0.1 ? '#d89a80' : '#a86a78') : 0),
    });
    ring(sky, PX, PY, PR * 1.28, PR * 2.05, 0.27, -0.33, 1, ringR, 0);
    // earthrise, low on the left
    const en = fbm(9, 40, 3), EX = 84, EY = 204, ER = 17;
    halo(sky, EX, EY, ER, ER + 14, '#4a80d0', 0.55, 1.6);
    planet(sky, EX, EY, ER, ['#0a1030', '#12285e', '#1c4a96', '#2e74c8', '#5aa0e0'], {
      rim: '#9ad0ff', surf: (x, y, u, v, l) => { if (l < 0.32) return 0; const n = en(x * 4, y * 4); return n > 0.6 ? (l > 0.6 ? '#f4fbff' : '#b8d4f0') : en(x * 3 + 90, y * 3) > 0.58 ? (l > 0.6 ? '#5ab07a' : '#2e7a66') : 0; },
    });

    const far = mk(), ff = ridge(21, 1, [1, 2, 3, 5, 8, 13, 21]);
    land(far, (x) => 222 - Math.abs(ff(x + 320)) * 44 - ff(x + 90) * 8, { edge: '#46527e', light: '#36426e', mid: '#2a345e', dark: '#222a52', haze: '#2c3e68' }, { haze: [214, 262, 0.6], lit: 30 });
    land(far, (x) => 240 - Math.abs(ff(x)) * 50 - ff(x + 200) * 9, { edge: '#7880ae', light: '#565e8e', mid: '#3c426e', dark: '#2a2e56', haze: '#343c68' }, { haze: [236, 300, 0.7], lit: 30,
      tex: (x, y, d) => (d > 3 && d < 40 && hash((x >> 1) * 9 + (y >> 1) * 211) < 0.035 ? '#30365e' : 0) });
    const mid = mk(), mf = ridge(23, 1, [1, 2, 3, 5]), mp = { light: '#9298bc', dark: '#4c5078', pit: '#34365e' };
    const MH = land(mid, (x) => 262 - mf(x) * 9 - Math.max(0, mf(x * 3 + 70)) * 7, { edge: '#a4aaca', light: '#7e84aa', mid: '#62668e', dark: '#4c5078' }, { lit: 60,
      tex: (x, y, d) => (d > 3 && hash(x * 7 + (y >> 1) * 131) < 0.022 ? '#50547e' : d > 2 && hash(x * 13 + y * 57) < 0.012 ? '#8086ae' : 0) });
    const r = J.rng(31);
    for (let i = 0; i < 13; i++) { const x = Math.floor(i * 49 + r() * 30), dy = 9 + r() * 46; crater(mid, x, MH[wx(x)] + dy, Math.round(5 + dy * 0.28 + r() * 6), mp); }
    { // a forgotten lander and its flag
      const x = 372, y = Math.round(MH[x]) - 1;
      rect(mid, x - 5, y - 11, 11, 6, (px, py, i, j) => (i < 3 ? '#e8d8a8' : j === 2 ? '#8a7450' : '#c0a870')); rect(mid, x - 3, y - 14, 7, 3, '#9aa0c0'); P(mid, x - 1, y - 13, '#2a2e52'); P(mid, x + 1, y - 13, '#2a2e52');
      line(mid, x - 4, y - 5, x - 8, y, '#40446c'); line(mid, x + 4, y - 5, x + 8, y, '#40446c'); line(mid, x, y - 5, x, y - 2, '#40446c'); rect(mid, x - 9, y, 3, 1, '#b4bad8'); rect(mid, x + 7, y, 3, 1, '#b4bad8');
      line(mid, x + 21, y - 15, x + 21, y + 1, '#d8dcf0'); rect(mid, x + 22, y - 15, 8, 5, (px, py, i, j) => (i > 7 - Math.abs(j - 2) * 3 ? 0 : j === 2 && i < 5 ? '#f0e0a8' : j < 2 ? '#e0905c' : '#b8684a'));
    }
    const near = mk(), nf = ridge(29, 1, [2, 3, 5, 9]);
    const NH = land(near, (x) => 290 - nf(x) * 6 - Math.pow(Math.max(0, nf(x * 2 + 300)), 2) * 30, { edge: '#6e6ea4', light: '#4a4a7c', mid: '#31315c', dark: '#222246' }, { lit: 50, tex: (x, y, d) => (d > 4 && hash(x * 5 + (y >> 1) * 77) < 0.03 ? '#26264c' : 0) });
    for (let i = 0; i < 12; i++) { // boulders
      const x = Math.floor(i * 53 + r() * 34), w = 4 + Math.floor(r() * 9), y = NH[wx(x)] + 2;
      ell(near, x, y - w * 0.45, w, w * 0.7, (px, py, u, v) => (v < -0.55 || (u < -0.5 && v < 0.2) ? '#6e6ea4' : u + v < -0.2 ? '#4a4a7c' : u + v > 0.7 ? '#1c1c3e' : '#31315c'));
    }
    return { sky, layers: [{ B: far, f: 0.07, yf: 0.06 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.45, yf: 0.3 }], particles: 'dust' };
  };

  S.comet = () => {
    const sky = grad(['#050a20', '#08143a', '#0c2452', '#124068', '#226a84', '#5aa6aa', '#a8dcd0']);
    stars(sky, 240, 41, 0, 230, ['#ffffff', '#c0e0ff', '#a0c0f0', '#d0fff0']);
    // aurora: two folded curtains, brightest along their lower hem
    const a1 = ridge(43, 1, [1, 2, 3, 5]), fold = ridge(44, 1, [7, 11, 17, 23]);
    for (const [base, amp, len, c1, c2, str] of [[150, 22, 70, '#58f0a8', '#2aa0c0', 0.62], [112, 18, 56, '#a078f8', '#5868d8', 0.42]]) {
      for (let x = 0; x < BW; x++) {
        const hem = base + a1(x + base * 3) * amp, f = 0.55 + 0.45 * fold(x + base), ll = len * (0.7 + 0.3 * fold(x * 2 + 99));
        for (let y = Math.floor(hem - ll); y <= hem + 3; y++) {
          const t = (hem - y) / ll; if (t < 0) { L(sky, x, y, c1, str * f * 0.6, 3); continue; }
          L(sky, x, y, t < 0.3 ? c1 : c2, str * f * Math.pow(clamp(1 - t), 1.5) * (hash(x >> 1) < 0.4 ? 0.55 : 1), 5);
        }
      }
    }
    // the comet: dust tail fanning up to the left, a straighter blue ion tail, blazing head
    const HX = 318, HY = 176, rays = ridge(47, 1, [3, 7, 13, 21, 34]);
    const tail = (ang, len, w0, spread, cols, str, wob) => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let y = 20; y < 215; y++) for (let x = -60; x < 360; x++) {
        const dx = x - HX, dy = y - HY, u = dx * ca + dy * sa; if (u < -3 || u > len) continue;
        const w = w0 + u * spread, v = (-dx * sa + dy * ca + wob * u * u / len) / w; if (Math.abs(v) > 1.6) continue;
        const a = Math.pow(1 - clamp(u / len), 1.25) * Math.exp(-v * v * 1.6) * (0.72 + 0.38 * rays((v * 60 + 320) * (1 + u / len)));
        L(sky, x, y, cols[a > 0.6 ? 0 : a > 0.28 ? 1 : 2], a * str, 6);
      }
    };
    tail(Math.PI + 0.36, 340, 6, 0.19, ['#f4fff8', '#b0f0f4', '#60b0e0'], 1.15, 0.1);
    tail(Math.PI + 0.2, 300, 2, 0.035, ['#d0f0ff', '#70b8ff', '#5088e8'], 0.7, 0);
    halo(sky, HX, HY, 3, 22, '#c8f4ff', 0.9, 1.6); ell(sky, HX, HY, 5, 5, (x, y, u, v) => (u * u + v * v < 0.45 ? '#ffffff' : '#d8fbff'));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 6; k < 12; k++) D(sky, HX + dx * k, HY + dy * k, '#ffffff', 1.3 - k / 10);

    const far = mk(), ff = ridge(51, 1, [1, 2, 3, 5, 8, 13]), sn = ridge(52, 1, [5, 11, 19]);
    land(far, (x) => 236 - Math.abs(ff(x)) * 74 - ff(x + 99) * 12, { edge: '#b4dce4', light: '#7fb4cc', mid: '#5088b0', dark: '#3c6c98', haze: '#8cc8c8' }, { haze: [232, 290, 0.85], lit: 34,
      tex: (x, y, d, c, top) => { const s = (13 + sn(x) * 7) * clamp((205 - top) / 14); return d < s && (d < s - 2 || th(x, y) < 0.5) ? (c === K('#3c6c98') ? '#a8cce0' : '#eefaff') : 0; } });
    // terraced ice canyon walls
    const mid = mk(), cf = ridge(53, 1, [1, 2, 3, 5]), cj = ridge(54, 1, [9, 17, 31]);
    const mesa = (x) => { const q = Math.max(0, cf(x) * 0.5 + 0.42) * 3.6 + cj(x) * 0.1, f = q - Math.floor(q); return 276 - 26 * (Math.floor(q) + sstep(0.4, 0.6, f)) - cj(x * 2) * 3; };
    land(mid, mesa, { edge: '#c8e4f0', light: '#6aa4c4', mid: '#3a6c98', dark: '#2a5080', haze: '#2a5080' }, { lit: 14, maxLit: 20, maxDark: 24, haze: [250, 330, 0.8],
      tex: (x, y, d, c) => {
        if (d < 3) return d === 2 && hash(x * 3) < 0.5 ? '#a8cce0' : '#d8eef8';                                  // snow cap
        const col = x >> 1, fl = 5 + hash(col * 7) * hash(col * 13) * 46;                                        // fluted face: long icy runnels
        if (d < fl) return hash(col * 5) < 0.3 ? '#86b8d4' : hash(col * 5) > 0.72 ? '#2c5a88' : c === K('#3a6c98') ? '#4c80aa' : 0;
        return 0;
      } });
    // near: jagged ice shards
    const near = mk(), r = J.rng(57);
    land(near, (x) => 292 - cj(x + 40) * 4, { edge: '#6aa4d0', light: '#2c5c8c', mid: '#1c4070', dark: '#122c58' }, { lit: 30 });
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(i * 21.3 + r() * 14), h = 16 + Math.floor(r() * r() * 70), w = 4 + Math.floor(r() * 5 + h * 0.1), lean = (r() - 0.5) * h * 0.5, tx = x + lean, ty = 292 - h;
      poly(near, [[x - w, 310], [tx, ty], [x + 1, 310]], (px, py) => (th(px, py) < 0.25 && py > ty + h * 0.4 ? '#3c78aa' : '#2c5c8c'));
      poly(near, [[x + 1, 310], [tx, ty], [x + w, 310]], (px, py) => (py > 296 && th(px, py) < 0.5 ? '#122c58' : '#183a68'));
      line(near, x - w, 310, tx, ty, '#6aa4d0'); P(near, tx, ty, '#b8e0f4'); P(near, tx, ty + 1, '#b8e0f4');
    }
    return { sky, layers: [{ B: far, f: 0.07, yf: 0.06 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.46, yf: 0.3 }], particles: 'snow' };
  };

  S.station = () => {
    const sky = grad(['#030510', '#050a1c', '#08122c', '#0c1c40', '#102a54']);
    stars(sky, 300, 61, 0, 320, ['#ffffff', '#b8c8ff', '#ffe8d0', '#90a0e0']);
    // the world below: a vast limb with weather, an atmosphere line and the terminator off to the right
    const CX = 150, CY = 668, R = 470, cl0 = fbm(63, 160, 5, 2.2), ln0 = fbm(64, 80, 4);
    const cl = grid2((x, y) => cl0(x + (R - Math.hypot(x - CX, y - CY)) * 0.4, y * 1.2), 150, BH), ln = grid2((x, y) => ln0(x * 1.3 + 50, y * 1.3), 150, BH);
    for (let y = 150; y < BH; y++) for (let x = 0; x < BW; x++) {
      const d = Math.hypot(x - CX, y - CY), e = R - d;
      if (e < 0) { if (e > -12) L(sky, x, y, '#58b0f0', Math.pow(1 + e / 12, 2) * 0.7 * clamp(1.15 - x / 520), 5); continue; }
      const lit = clamp(1.1 - Math.max(0, x - 60) / 470) * clamp(0.45 + e / 90);
      const n = cl(x, y), g = ln(x, y);
      let c = tone(['#06102e', '#0a2050', '#10367a', '#1a55a0', '#2a78c0'], lit, x, y);
      if (g > 0.57) c = tone(['#081c38', '#10403c', '#1e6a4c', '#4a9058', '#8aa860'], lit * (0.7 + (g - 0.57) * 2), x, y);
      if (n > 0.5) { const cv = clamp((n - 0.5) * 5); if (cv > th(x, y)) c = tone(['#0c1a40', '#2a4a80', '#6a90c0', '#b0d0f0', '#f0f8ff'], lit * (0.75 + cv * 0.3), x, y); }
      if (e < 3) c = mix(c, '#8ad4ff', 0.55 * lit + 0.1);
      sky.d[y * BW + x] = K(c);
    }
    ell(sky, 352, 118, 9, 9, (x, y, u, v) => (u * 0.6 + v * 0.6 > 0.25 ? (u * 0.6 + v * 0.6 > 0.55 ? 0 : '#3a4468') : (Math.hypot(u + 0.3, v - 0.1) < 0.28 ? '#8a94b8' : '#b8c0dc')));

    // far: another arm of the station, drifting past outside
    const far = mk();
    const panel = (x, y, w, h) => rect(far, x, y, w, h, (px, py, i, j) => (i === 0 || j === 0 || i === w - 1 || j === h - 1 ? '#5a6890' : i % 8 === 0 || j % 9 === 0 ? '#22305c' : (i + j * 2) % 23 < 4 ? '#3c5a98' : '#2c4480'));
    const arm = (x, y) => {
      rect(far, x - 70, y - 2, 140, 4, (px, py, i, j) => (j === 0 ? '#7a84a8' : (i + j) % 6 === 0 ? '#2e3654' : '#4a5478'));
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const px = x + s * (22 + k * 26) - 10; panel(px, y - 34, 20, 30); panel(px, y + 6, 20, 30); }
      ell(far, x, y, 9, 13, (px, py, u, v) => (u < -0.45 ? '#9aa4c4' : u > 0.5 ? '#3a4262' : (py & 3) === 0 ? '#4a5478' : '#6a7498'));
      rect(far, x - 2, y - 26, 4, 13, '#4a5478'); ell(far, x, y - 28, 6, 3, '#7a84a8'); P(far, x, y - 32, '#ff6a6a');
    };
    arm(150, 150); arm(470, 196);
    for (let x = 0; x < BW; x++) for (let j = 0; j < 3; j++) { // a long truss tying them together
      const y = 236 + j * 5; P(far, x, y, j === 0 ? '#6a7498' : '#39425f'); if (j < 2 && x % 10 < 5) P(far, x, y + 1 + (x % 10), '#39425f'); else if (j < 2) P(far, x, y + 10 - (x % 10), '#39425f');
    }
    // mid: the hull wall with long viewports (hangs from the top)
    const wall = mk(), wn = fbm(66, 40, 3);
    const WP = ['#161b2c', '#1e2538', '#283046', '#343e58'];
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const cx = x % 160;
      const rx = Math.max(Math.abs(cx - 79.5) - 44, 0), ry = Math.max(Math.abs(y - 111.5) - 52, 0), rd = Math.hypot(rx, ry); // rounded box, radius 14
      if (rd < 11) { const g = cx + y - 92; if (rd < 8 && y < 96 && cx < 70 && (g === 0 || g === 1 || g === 9) && cx > 28 + (g === 9 ? 8 : 0) && y > 52 + (g === 9 ? 6 : 0)) D(wall, x, y, '#8aa8d8', g === 9 ? 0.5 : 0.8); continue; }      // glass (with a faint glint)
      let c;
      if (rd < 13) c = y < 111 ? '#0e1220' : '#10141f';                                                   // gasket
      else if (rd < 17) c = (cx - 79.5) + (y - 111.5) * 1.4 < 0 ? '#5a6684' : '#3a4460';                   // bevelled frame, lit upper left
      else if (rd < 18) c = '#141926';
      else {
        const v = 0.42 + (wn(x, y) - 0.5) * 0.5 + (y < 30 ? 0.2 : 0) - (y > 250 ? 0.15 : 0);
        c = tone(WP, clamp(v), x, y);
        if (cx === 0 || cx === 159) c = '#10141f'; else if (cx === 1) c = '#343e58';                       // plate seams
        if (y === 30 || y === 196 || y === 262) c = '#10141f'; else if (y === 31 || y === 197 || y === 263) c = '#343e58';
        if ((cx === 8 || cx === 151) && y % 16 === 8) c = '#4a5674';                                       // rivets
        if (y > 208 && y < 250 && cx > 30 && cx < 130) {                                                   // service panel: vents and a conduit
          const vy = (y - 208) % 6; c = cx > 96 ? (vy < 2 ? '#0e1220' : vy === 2 ? '#3a4460' : '#1e2538') : y > 224 && y < 231 ? (y === 225 ? '#56708a' : '#2c4658') : c;
          if (cx === 31 || cx === 129 || y === 209 || y === 249) c = '#10141f';
        }
        if (y > 8 && y < 16) c = (x >> 3) % 5 === 0 ? '#10141f' : y === 9 ? '#5a8a9a' : '#2c5460';                  // light strip
      }
      wall.d[y * BW + x] = K(c);
    }
    for (let i = 0; i < 4; i++) { const x = i * 160 + 14, y = 220; rect(wall, x, y, 5, 3, i % 2 ? '#3a9a78' : '#b05a4a'); P(wall, x + 1, y + 1, i % 2 ? '#9affd0' : '#ff9a80'); }
    // near: girders and cross-bracing
    const near = mk(), GD = '#0a0d18', GL = '#232b42', GM = '#131827';
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const cx = x % 320, cyy = y % 96; let c = 0;
      if (cx < 22) { // lattice column
        const i = cx, t = (cyy / 96) * 2, zig = t < 1 ? t : 2 - t, dgx = 3 + zig * 15;
        c = i < 3 || i > 18 ? (i === 0 ? GL : GM) : Math.abs(i - dgx) < 1.6 ? (i - dgx < 0 ? GL : GM) : cyy < 3 ? (cyy === 0 ? GL : GM) : 0;
      }
      if (y >= 2 && y < 20) { const j = y - 2, hx = x % 32; c = j < 3 || j > 14 ? (j === 0 ? GL : GM) : Math.hypot(hx - 16, j - 8.5) < 4.5 ? (c || 0) : Math.hypot(hx - 16, j - 8.5) < 5.6 ? GD : GM; }
      if (c) near.d[y * BW + x] = K(c);
    }
    for (const gx of [22, 342]) for (let k = 0; k < 14; k++) { const x = gx + k, y = 20 + k; rect(near, x, y, 1, 4, k % 2 ? GM : GL); } // gussets
    return { sky, layers: [{ B: far, f: 0.05, yf: 0.04, drift: 1.5 }, { B: wall, f: 0.28, yf: 0, top: true }, { B: near, f: 0.6, yf: 0, top: true }], particles: 'sparks' };
  };

  // a giant alien mushroom: curved tapering stalk, domed cap with glow spots and a skirt of gills
  function fungus(B, x, base, h, capR, pal, seed) {
    const r = J.rng(seed), lean = (r() - 0.5) * h * 0.35, sw = Math.max(2, capR * 0.16);
    const tx = (t) => x + lean * t * t;
    for (let i = 0; i <= h; i++) {
      const t = i / h, cx = tx(t), w = sw * (1.5 - t * 0.7) + (t < 0.12 ? (0.12 - t) * sw * 6 : 0);
      for (let k = Math.round(-w); k <= Math.round(w); k++) { const u = k / w; P(B, cx + k, base - i, u < -0.45 ? pal.sl : u > 0.5 ? pal.sd : (i % 9 === 0 && u < 0.3 ? pal.sd : pal.sm)); }
    }
    const cx = Math.round(tx(1)), cy = base - h, ry = capR * 0.62;
    for (let y = Math.floor(-ry); y <= 3; y++) for (let k = -capR; k <= capR; k++) {
      const u = k / capR, v = y / ry;
      if (y > 0) { if (Math.abs(u) < 0.94 - y * 0.05 && ((k + capR * 2) % 3 !== 0 || y === 1)) P(B, cx + k, cy + y, y === 1 ? pal.cd : pal.gill); continue; }
      if (u * u + v * v > 1) continue;
      const l = -u * 0.5 - v * 0.75 + 0.25;
      let c = tone([pal.cd, pal.cm, pal.cl, pal.ch], clamp(l), cx + k, cy + y);
      if (u * u + v * v > 1 - 2.4 / capR && l > 0.1) c = pal.ch;
      P(B, cx + k, cy + y, c);
    }
    const ns = 3 + Math.floor(capR / 5);
    for (let i = 0; i < ns; i++) { // luminous spots
      const a = Math.PI * (1.08 + 0.84 * (i + r() * 0.6) / ns), d = 0.35 + r() * 0.5, sx = cx + Math.cos(a) * capR * d, sy = cy + Math.sin(a) * ry * d, sr = capR > 14 && r() < 0.5 ? 2 : 1;
      ell(B, sx, sy, sr + 0.4, sr * 0.7 + 0.2, pal.glow); if (sr > 1) P(B, sx, sy, '#ffffff');
    }
  }

  S.nebula = () => {
    const sky = grad(['#07051a', '#0e0a2c', '#1a1044', '#2a1858', '#3c2268', '#583074']);
    const n1 = fbm(71, 160, 5), n2 = fbm(72, 160, 5), n3 = fbm(73, 80, 4);
    const R1 = [0, '#2c1860', '#4a2078', '#7a2e8c', '#a84a98', '#d478a4'], R2 = [0, '#162c6a', '#1c4a84', '#247a94', '#4cb0a4'];
    const W3 = (x, y) => n3(x * 1.3, y * 1.3) - 0.5;
    const fa = grid2((x, y) => { const w = W3(x, y); return n1(x + w * 70, y + w * 50); }, 0, 300), fb = grid2((x, y) => { const w = W3(x, y); return n2(x + w * 70 + 200, y + w * 50); }, 0, 300);
    for (let y = 0; y < 300; y++) for (let x = 0; x < BW; x++) {
      const env = clamp(1.15 - Math.abs(y - 150 - 40 * Math.sin(x / BW * TAU)) / 130);
      const a = (fa(x, y) - 0.44) * 3.1 * env, b = (fb(x, y) - 0.5) * 3.4 * clamp(1.2 - Math.abs(y - 190 + 50 * Math.sin(x / BW * TAU + 1)) / 110);
      let c = a > 0 ? tone(R1, clamp(a), x, y) : 0; if (c) P(sky, x, y, c);
      c = b > 0 ? tone(R2, clamp(b), x, y) : 0; if (c && (b > a || th(x + 2, y + 1) < 0.5)) P(sky, x, y, c);
    }
    stars(sky, 260, 74, 0, 300, ['#ffffff', '#ffd8f0', '#b0f0ff', '#d0b0ff']);
    // twin moons
    planet(sky, 96, 150, 15, ['#2a1858', '#4a2a78', '#7a4a98', '#b488b8', '#e8c8d8'], { rim: '#f4dcec' });
    planet(sky, 126, 168, 6, ['#1c2a60', '#2a5a88', '#58a0a8', '#a0e0d0'], {});

    // far: drifting islets trailing threads of light
    const far = mk(), r = J.rng(75);
    for (let i = 0; i < 6; i++) {
      const cx = Math.round(i * 107 + 30 + r() * 40), cy = Math.round(150 + r() * 74), w = Math.round(20 + r() * 30), dep = Math.round(w * (0.9 + r() * 0.5)), jag = ridge(100 + i, 1, [13, 29]);
      for (let y = 0; y < dep; y++) {
        const ww = w * (1 - Math.pow(y / dep, 0.75)) * (1 + jag(y * 4) * 0.1);
        for (let k = Math.round(-ww); k <= Math.round(ww); k++) { const u = k / Math.max(1, ww); P(far, cx + k, cy + y, u < -0.4 ? '#584a94' : u > 0.45 ? '#2c2460' : '#40347a'); }
      }
      for (let k = -w - 1; k <= w + 1; k++) { P(far, cx + k, cy - 1, k < 0 ? '#5ab4b0' : '#3e8c98'); P(far, cx + k, cy, '#2e6a80'); if (hash(k * 7 + i) < 0.3) P(far, cx + k, cy - 2, '#5ab4b0'); }
      for (let j = 0; j < 2; j++) { const fx = cx - w * 0.5 + j * w * 0.8 + r() * 6, fh = 7 + r() * 9; line(far, fx, cy - 2, fx, cy - fh, '#6a5aa0'); ell(far, fx, cy - fh, 3 + fh * 0.3, 2 + fh * 0.12, (px, py, u, v) => (v < -0.2 && u < 0.3 ? '#c47ab0' : '#8a4a98')); }
      const lx = cx + Math.round(w * 0.5); for (let y = 1; y < 70 + r() * 40; y++) D(far, lx + Math.round(Math.sin(y / 9) * 1.2), cy + y, y < 6 ? '#c8fff0' : '#6ad8d0', 0.95 - y / 115);
    }
    // mid: the fungal forest
    const mid = mk(), mf = ridge(76, 1, [1, 2, 3, 5]);
    const pals = [
      { sl: '#9484c4', sm: '#6a5a9c', sd: '#463a78', cd: '#1c4a78', cm: '#247a94', cl: '#3aa8a8', ch: '#7ad8c0', gill: '#164068', glow: '#c8fff0' },
      { sl: '#9484c4', sm: '#6a5a9c', sd: '#463a78', cd: '#5a2470', cm: '#8c3a8c', cl: '#bc5a9c', ch: '#e894b4', gill: '#481c60', glow: '#ffe8b0' },
      { sl: '#8478b8', sm: '#5e5090', sd: '#40346c', cd: '#3a2a80', cm: '#5a48a8', cl: '#7c70cc', ch: '#a8a4e8', gill: '#2c2068', glow: '#b0f0ff' },
    ];
    for (const p of pals) for (const k in p) if (k !== 'glow') p[k] = mix(p[k], '#2c2068', 0.34); else p[k] = mix(p[k], '#4cb0a4', 0.3);
    const gy = (x) => 268 - mf(x) * 12;
    for (let i = 0; i < 26; i++) { const x = Math.floor(hash(i * 3 + 1) * BW), s = hash(i * 5 + 2); if (i < 14) fungus(mid, x, Math.round(gy(wx(x))) + 3, 14 + s * 22, 6 + s * 7, pals[2], 300 + i); }
    land(mid, gy, { edge: '#5ab4b0', light: '#34708c', mid: '#284c7c', dark: '#1e3468' }, { lit: 60, tex: (x, y, d) => (d === 1 ? '#2e6a80' : d < 9 && hash(x * 3 + y * 91) < 0.05 ? '#3aa8a8' : 0) });
    const spots = [[40, 122, 30, 0], [118, 70, 18, 1], [196, 150, 38, 1], [300, 96, 24, 0], [362, 58, 15, 2], [428, 136, 34, 0], [520, 84, 22, 1], [588, 112, 27, 2]];
    for (const [x, h, cr, p] of spots) fungus(mid, x, Math.round(gy(x)) + 4, h, cr, pals[p], x);
    for (let x = 0; x < BW; x++) { const y = Math.round(gy(x)); if (hash(x * 17) < 0.2) { const hh = 2 + Math.floor(hash(x * 5) * 5); for (let k = 0; k < hh; k++) P(mid, x, y - k, k === hh - 1 ? '#7ad8c0' : '#34708c'); } }
    // near: dark fronds and bulb-lanterns
    const near = mk(), nf = ridge(78, 1, [2, 3, 5, 8]);
    const NH = land(near, (x) => 288 - nf(x) * 7, { edge: '#3a2c84', light: '#2a1e68', mid: '#1c1450', dark: '#140e3c' }, { lit: 50 });
    for (let i = 0; i < 20; i++) {
      const x = Math.floor(i * 32 + r() * 22), base = NH[wx(x)] + 2, h = 22 + r() * 50, curl = (r() - 0.5) * 2.4, bulb = i % 3 === 0;
      let px = x, py = base, a = -Math.PI / 2 + (r() - 0.5) * 0.4;
      for (let k = 0; k < h; k++) {
        a += curl * (k / h) * (k / h) * 0.12; px += Math.cos(a); py += Math.sin(a); const w = Math.max(0, Math.round(2.4 * (1 - k / h)));
        for (let j = -w; j <= w; j++) P(near, px + j, py, j === -w && w ? '#3a2c84' : '#1c1450');
        if (!bulb && k % 4 === 1 && k > 6) { const s = (k >> 2) % 2 ? 1 : -1, ln = 3 + (h - k) * 0.12; line(near, px, py, px + s * ln, py - ln * 0.6, '#2a1e68'); }
      }
      if (bulb) { ell(near, px, py - 2, 4, 5, (qx, qy, u, v) => (u * u + v * v > 0.6 ? '#2c7a8c' : v < -0.1 && u < 0.2 ? '#c8fff0' : '#58d0c0')); halo(near, px, py - 2, 4, 9, '#58d0c0', 0.5); }
      else { P(near, px, py, '#7ad8c0'); P(near, px, py - 1, '#c8fff0'); }
    }
    return { sky, layers: [{ B: far, f: 0.08, yf: 0.07, drift: 1 }, { B: mid, f: 0.22, yf: 0.18 }, { B: near, f: 0.48, yf: 0.3 }], particles: 'spores' };
  };

  S.mothership = () => {
    const sky = grad(['#030808', '#061210', '#0a1e1a', '#0e2c24', '#143e30', '#1c5a40']);
    // far: the hull's inner skin, organic ribs with dim conduits between them
    const far = mk(), wn = grid2(fbm(81, 80, 4), 0, BH);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const cx = x % 80, u = (cx - 40) / 40, bow = Math.sin(y / 320 * Math.PI * 3 + Math.floor(x / 80)) * 3;
      const d = Math.abs(cx - 40 + bow);            // distance from the rib spine
      let c;
      if (d < 7) c = d < 1 ? '#2c5a4c' : cx - 40 + bow < 0 ? (d > 5 ? '#0c1c1a' : '#1e4038') : (d > 5 ? '#081412' : '#132a26');
      else {
        const seg = (y + Math.round(u * u * 14)) % 34, v = 0.4 + (wn(x, y) - 0.5) * 0.7 - Math.abs(u) * 0.0 + (seg < 3 ? -0.3 : seg < 5 ? 0.25 : 0);
        c = tone(['#071312', '#0b1c1a', '#102824', '#16362e'], clamp(v), x, y);
      }
      far.d[y * BW + x] = K(c);
    }
    for (let i = 0; i < 8; i++) for (let y = 0; y < BH; y++) { // pulsing conduits in every other bay
      if (i % 2) continue; const x = i * 80 + 2 + Math.round(Math.sin(y / 23 + i) * 2);
      P(far, x, y, '#0a1a16'); P(far, x + 1, y, (y + i * 9) % 46 < 5 ? '#6ae8a0' : (y + i * 9) % 46 < 9 ? '#2a8a60' : '#174a38'); P(far, x + 2, y, '#0a1a16');
    }
    for (const [PX, PY, R] of [[200, 118, 30], [520, 150, 24]]) { // portholes onto open space: a green world turning far below
      for (let y = -R - 7; y <= R + 7; y++) for (let x = -R - 7; x <= R + 7; x++) {
        const d = Math.hypot(x, y); if (d > R + 7) continue;
        let c;
        if (d > R) {
          const l = 0.5 - (x + y) / (d * 1.6) - (d > R + 6 ? 0.5 : 0), bolt = d > R + 2.5 && d < R + 4.5 && Math.round((Math.atan2(y, x) + Math.PI) / TAU * 16 * 4) % 4 === 0;
          c = bolt ? '#8a82a4' : tone(['#0a0a14', '#1c1a2c', '#2c2840', '#423c5a', '#625a7c'], clamp(l), PX + x, PY + y);
        } else {
          const qx = x - R * 0.35, qy = y - R * 2.1, pr = R * 1.75, pd = Math.hypot(qx, qy);
          if (pd < pr) { const nz = Math.sqrt(1 - (pd / pr) ** 2), l = clamp(-qx / pr * 0.5 - qy / pr * 0.6 + nz * 0.4); c = pd > pr - 1.5 ? '#9af0c0' : tone(['#06201a', '#0c3a2c', '#18604a', '#2e8a62', '#6ac090'], clamp(l * (0.8 + 0.3 * Math.sin(qy * 0.5 + qx * 0.12))), PX + x, PY + y); }
          else c = hash((PX + x) * 13 + (PY + y) * 7) < 0.012 ? '#c8d8ff' : tone(['#04060e', '#060a18', '#0a1022'], clamp(0.6 - d / R * 0.5), PX + x, PY + y);
          if (Math.abs(x + y + R * 0.7) < 1 && x < -2 && y < -2) c = mix(c, '#d8fff0', 0.5);                    // a glint on the glass
          if (d > R - 2) c = '#050808';
        }
        P(far, PX + x, PY + y, c);
      }
      halo(far, PX, PY, R + 7, R + 26, '#2a6a58', 0.3, 1.5);
    }
    // mid: energy cores and rows of sleeper pods
    const mid = mk();
    for (const X of [96, 416]) {
      for (let y = 0; y < BH; y++) for (let k = -30; k <= 30; k++) {
        const a = Math.abs(k), clampRing = y % 64 < 9, pul = 0.75 + 0.25 * Math.sin(y / 11 + X);
        if (clampRing && a < 17) { const j = y % 64; P(mid, X + k, y, j === 0 ? '#3a6a5c' : j === 8 ? '#081412' : k < -9 ? '#28483f' : k > 8 ? '#0e1f1c' : '#1a342e'); continue; }
        if (a < 12) P(mid, X + k, y, tone(['#0e3a2c', '#145a40', '#227a50', '#38a068', '#62c088'], clamp((1 - a / 12) * pul * 0.95 + (k < 0 ? 0.08 : 0)), X + k, y));
        else if (a < 14) P(mid, X + k, y, k < 0 ? '#3a7a68' : '#123a2e');
        else L(mid, X + k, y, '#2ca868', Math.pow(1 - (a - 14) / 17, 2) * 0.35 * pul, 4);
      }
    }
    const MT = ['#1c1a2c', '#2c2840', '#423c5a', '#625a7c', '#8a82a4'];                 // the ship's violet-grey metal
    const pod = (x, y, s) => { // a glass capsule of green fluid with something asleep inside, capped in metal
      line(mid, x - 1, y - 30, x - 1, y - 22, MT[1], 3); P(mid, x - 1, y - 27, '#ff6ad8');
      ell(mid, x, y, 10, 18, (px, py, u, v) => {
        if (Math.abs(v) > 0.72) return tone(MT, clamp(0.6 - u * 0.5 - (Math.abs(v) > 0.9 ? 0.2 : 0) + (v < 0 ? 0.15 : 0)), px, py);     // caps
        if (u * u + v * v > 0.8) return u < 0 ? MT[3] : MT[0];                                                                          // rim
        const hd = Math.hypot(u * 1.25, (v + 0.32) * 1.9) < 0.34, bd = Math.abs(u) < 0.36 - (v - 0.05) * 0.22 && v > -0.12 && v < 0.62;   // the sleeper: head and hunched body
        if (hd || bd) return hd && u < -0.05 && v < -0.36 ? '#1e5a44' : '#0c2c22';
        if (u < -0.55 && u > -0.72 && v < 0.4) return '#b8f8d0';                                                                       // glass glint
        return tone(['#145038', '#1e6c4c', '#2c9060', '#4cb478'], clamp(0.62 - u * 0.35 - v * 0.25), px, py);
      });
      for (let k = 0; k < 3; k++) P(mid, x + 3 - k * 2, y - 4 - k * 4, '#8ae8b0');                                                       // a rising bubble trail
    };
    for (const [y0, s] of [[84, 1], [206, 1]]) {
      for (let x = 0; x < BW; x++) { const c = Math.abs((x % 320) - 96) < 15; if (!c) { P(mid, x, y0 - 31, MT[3]); P(mid, x, y0 - 30, MT[2]); P(mid, x, y0 - 29, x % 16 < 2 ? MT[2] : MT[1]); P(mid, x, y0 - 28, MT[0]); if (x % 32 === 8) { P(mid, x, y0 - 30, '#ff6ad8'); P(mid, x + 1, y0 - 30, '#c03aa8'); } } }
      for (let i = 0; i < 8; i++) { const x = 170 + i * 38 + (i > 3 ? 130 : 0) + (y0 > 100 ? 19 : 0); if (Math.abs((wx(x) % 320) - 96) > 34) pod(wx(x), y0, s); }
    }
    // near: black ribs arching overhead with hanging cables
    const near = mk();
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const cx = (x % 320) - 160, d = Math.hypot(cx / 150, (y - 300) / 290);   // big elliptical arch per 320
      let c = 0;
      if (d > 1) c = d < 1.025 ? '#2a7a5c' : d < 1.05 ? '#3a3456' : d < 1.1 ? '#16122a' : ((Math.atan2(y - 300, cx) * 40) | 0) % 5 === 0 ? '#16122a' : '#0a0812';
      if (Math.abs(cx) > 150) c = Math.abs(cx) === 151 || Math.abs(cx) === 150 ? '#2a7a5c' : Math.abs(cx) < 153 ? '#3a3456' : Math.abs(cx) > 157 ? '#16122a' : '#0a0812';
      if (c) near.d[y * BW + x] = K(c);
    }
    const r = J.rng(83);
    for (let i = 0; i < 9; i++) { // cables sagging between the ribs
      const x0 = Math.floor(r() * BW), w = 50 + r() * 90, sag = 20 + r() * 50, y0 = 6 + r() * 20;
      for (let k = 0; k <= w; k++) { const t = k / w, y = y0 + Math.sin(t * Math.PI) * sag; P(near, x0 + k, y, '#0a0812'); P(near, x0 + k, y + 1, '#0a0812'); if (k % 3 === 0) P(near, x0 + k, y - 1, '#2c2842'); }
    }
    return { sky, layers: [{ B: far, f: 0.12, yf: 0, top: true }, { B: mid, f: 0.3, yf: 0, top: true }, { B: near, f: 0.62, yf: 0, top: true }], particles: 'dust' };
  };

  // =====================================================================================
  //  WORLD 7: ABYSSAL COAST
  // =====================================================================================
  // tapering, curling limb (tentacle / kelp stipe / rib). Returns the tip.
  function limb(B, x, y, a, len, w0, curl, pal, o = {}) {
    let px = x, py = y;
    for (let k = 0; k < len; k++) {
      const t = k / len; a += (typeof curl === 'function' ? curl(t, k) : curl * t); px += Math.cos(a); py += Math.sin(a);
      const w = Math.max(o.tip || 0.6, w0 * Math.pow(1 - t, o.taper || 1)), nx = -Math.sin(a), ny = Math.cos(a);
      for (let j = -w; j <= w; j += 0.5) {
        const u = j / w; let c = u < -0.55 ? pal.light : u > 0.5 ? pal.dark : pal.mid;
        if (o.sucker && u > 0.15 && u < 0.75 && k % o.sucker < 2 && w > 2) c = pal.glow;
        if (o.band && k % o.band === 0 && w > 1.5) c = pal.dark;
        P(B, px + nx * j, py + ny * j, c);
      }
      if (o.leaf && k % o.leaf === 2 && k < len - 4) { const s = (k / o.leaf | 0) % 2 ? 1 : -1, ll = o.leafLen * (1 - t * 0.6); for (let q = 0; q < ll; q++) { const lx = px + s * q, ly = py - q * 0.35 + (q * q) / ll * 0.5; P(B, lx, ly, pal.light); P(B, lx, ly + 1, q > 1 && q < ll - 2 ? pal.mid : pal.dark); if (q > 2 && q < ll - 3) P(B, lx, ly + 2, pal.dark); } }
    }
    return [px, py];
  }
  // sharp-crested sea swell, periodic over 640
  const swell = (comps) => (x) => { let s = 0; for (const [f, a, ph] of comps) s += a * Math.pow(1 - Math.abs(Math.sin(Math.PI * f * x / BW + ph)), 2.2); return s; };
  // billowing cloud-top line
  const puffs = (seed, amp) => { const a = ridge(seed, 1, [1, 2, 3]), r = ridge(seed + 1, 1, [2, 5]); return (x) => amp * (0.5 + 0.5 * a(x)) + Math.abs(Math.sin(Math.PI * 7 * x / BW + r(x) * 1.2)) * 9 + Math.abs(Math.sin(Math.PI * 19 * x / BW + 1)) * 4; };

  S.coral = () => {
    const sky = grad(['#c4f6e8', '#8ee8de', '#58d0d8', '#36acd0', '#2688bc', '#1e68a4', '#184e8c']);
    const sh = ridge(91, 1, [2, 3, 5, 8, 13]), cau = fbm(92, 40, 3, 3);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const s = sh(x - y * 0.5), a = sstep(0.15, 0.75, s) * clamp(1.1 - y / 300) * 0.55;       // slanting shafts of sunlight
      if (a > 0) L(sky, x, y, '#e8fff0', a, 5);
      if (y < 70) { const c = cau(x + y, y * 2); if (c > 0.6) L(sky, x, y, '#ffffff', (c - 0.6) * 3 * (1 - y / 70), 3); } // surface caustics
    }
    // far: pale reef shelves
    const far = mk(), ff = ridge(93, 1, [1, 2, 3, 5, 8]);
    const fy = (x) => 232 - Math.max(0, ff(x)) * 46 - ff(x * 2 + 50) * 8;
    const pinnacle = (cx, ty, w, pal, seed) => { // a reef tower rising out of the blue, coral heads crowding its crown
      const jg = ridge(seed, 1, [7, 13, 23]);
      for (let y = ty; y < BH; y++) {
        const t = (y - ty) / (BH - ty), hw = w * (0.55 + 0.45 * Math.sqrt(t)) * (y - ty < 6 ? 0.7 + (y - ty) * 0.05 : 1) + jg(y * 4) * 3 - Math.max(0, 0.3 - t) * 6 * Math.sin(y * 0.4);
        for (let k = Math.round(-hw); k <= Math.round(hw); k++) { const u = k / hw; let c = u < -0.5 ? pal.light : u > 0.45 ? pal.dark : pal.mid; if ((y + Math.round(jg(k * 9) * 4)) % 15 === 0 && Math.abs(u) < 0.9) c = pal.dark; if (((y - ty) / 120) * pal.hz[1] > th(cx + k, y)) c = pal.hz[0]; P(far, cx + k, y, c); }
      }
      for (let i = 0; i < 6; i++) { const bx = cx - w * 0.6 + hash(seed + i) * w * 1.2, br = 3 + hash(seed * 3 + i) * 5; ell(far, bx, ty + 1, br, br * 0.7, (px, py, u, v) => (v > 0.2 ? 0 : v < -0.3 && u < 0.3 ? pal.cl : pal.cm)); }
    };
    const PF = { light: '#3aa2c8', mid: '#3196c0', dark: '#2b8ab8', cl: '#62b4c8', cm: '#4aa4c4', hz: ['#2a86b6', 0.8] }, PN = { light: '#3c9ac6', mid: '#2e86b6', dark: '#2676aa', cl: '#8ab0c4', cm: '#6a9cbc', hz: ['#2580b2', 0.9] };
    for (const [x, t, w] of [[60, 170, 14], [250, 186, 10], [380, 150, 18], [560, 176, 12]]) pinnacle(x, t, w, PF, x + 1);
    for (const [x, t, w] of [[140, 156, 20], [470, 140, 24]]) pinnacle(x, t, w, PN, x + 7);
    for (let a = 0; a <= 1; a += 0.003) { const s = Math.sin(a * Math.PI), x = 146 + a * 104, y = 206 - Math.pow(s, 0.7) * 50, th0 = 7 + (1 - s) * 14; for (let k = 0; k < th0; k++) P(far, x, y + k, k < 2 ? PN.light : k > th0 - 3 ? PN.dark : PN.mid); } // a natural arch between two towers
    land(far, fy, { edge: '#5cc4d4', light: '#48b0cc', mid: '#3a9cc4', dark: '#2e88b8', haze: '#2a80b4' }, { haze: [236, 300, 0.8], lit: 30 });
    for (let i = 0; i < 40; i++) { const x = Math.floor(hash(i * 3 + 5) * BW), y = Math.round(fy(x)), h = 4 + hash(i) * 12; for (let k = 0; k < h; k++) { P(far, x + Math.round(Math.sin(k / 3 + i) * 1.2), y - k, '#3a9cc4'); if (k % 3 === 0) P(far, x + 1, y - k, '#48b0cc'); } }
    // shoals of fish, swimming left
    const fish = mk(), r = J.rng(94);
    for (const [sx, sy, n, rw, rh, c] of [[110, 150, 42, 60, 20, '#2a84b8'], [400, 120, 30, 46, 15, '#3294c0'], [540, 196, 24, 40, 12, '#2a84b8'], [250, 215, 16, 30, 9, '#2478ac']]) {
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r()), x = Math.round(sx + Math.cos(a) * d * rw + Math.sin(a * 3) * 4), y = Math.round(sy + Math.sin(a) * d * rh), big = r() < 0.3;
        for (let k = 0; k < (big ? 5 : 3); k++) P(fish, x + k, y, c); if (big) { P(fish, x + 1, y - 1, c); P(fish, x + 2, y - 1, c); P(fish, x + 1, y + 1, c); P(fish, x + 2, y + 1, c); }
        P(fish, x + (big ? 5 : 3), y - 1, c); P(fish, x + (big ? 5 : 3), y + 1, c); if (big) P(fish, x + 1, y - 1, mix(c, '#c4f6e8', 0.35));
      }
    }
    // mid: the reef itself
    const mid = mk(), mf = ridge(95, 1, [1, 2, 3, 5, 8]), W = '#2a7eb4';
    const q = (c, t = 0.3) => mix(c, W, t);                                              // tint by the water
    const gy = (x) => 262 - mf(x) * 13 - Math.max(0, mf(x * 2 + 99)) * 12;
    const branch = (x, y, a, len, w, depth, cs) => { // staghorn coral
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
      for (let k = -w; k <= w; k++) line(mid, x + k, y, ex + k * 0.6, ey, k < 0 ? cs[2] : k === w && w ? cs[0] : cs[1]);
      if (depth > 0) { branch(ex, ey, a - 0.35 - hash(x * 7 + depth) * 0.4, len * 0.74, Math.max(0, w - 1), depth - 1, cs); branch(ex, ey, a + 0.3 + hash(y * 5 + depth) * 0.45, len * 0.7, Math.max(0, w - 1), depth - 1, cs); if (depth > 1 && hash(x + y) < 0.6) branch(ex, ey, a + (hash(x * 3) - 0.5) * 0.3, len * 0.8, Math.max(0, w - 1), depth - 2, cs); }
      else { P(mid, ex, ey - 1, cs[3]); P(mid, ex, ey, cs[3]); }
    };
    const fan = (x, y, rad, cs) => { // sea fan: a lace of ribs
      for (let i = 0; i <= 14; i++) { const a = -Math.PI * (0.1 + 0.8 * i / 14); for (let d = 3; d < rad * (0.8 + 0.2 * Math.sin(i * 2.1)); d++) { const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 1.05; P(mid, px, py, i % 2 ? cs[1] : cs[2]); if (d % 5 === 0) P(mid, px + 1, py, cs[0]); } }
      for (let d = 6; d < rad; d += 6) for (let a = -Math.PI * 0.9; a < -Math.PI * 0.1; a += 0.9 / d) D(mid, x + Math.cos(a) * d, y + Math.sin(a) * d * 1.05, cs[0], 0.7);
      line(mid, x, y, x, y + 4, cs[0], 2);
    };
    const dome = (x, y, rx, cs) => ell(mid, x, y, rx, rx * 0.72, (px, py, u, v) => { if (v > 0.1) return 0; const l = -u * 0.45 - v * 0.8 + 0.15, g = ((px + Math.round(Math.sin(py * 0.9) * 2)) % 4 === 0); return g && l > 0.2 ? cs[0] : tone(cs, clamp(l), px, py); });
    const tubes = (x, y, n, cs) => { for (let i = 0; i < n; i++) { const tx = Math.round(x + i * 5 - n * 2.5), h = Math.round(10 + hash(x + i * 9) * 16); rect(mid, tx, y - h, 4, h + 3, (px, py, a) => (a === 0 ? cs[2] : a === 3 ? cs[0] : cs[1])); rect(mid, tx, y - h - 1, 4, 2, (px, py, a, b) => (b === 0 && (a === 1 || a === 2) ? '#103c68' : cs[3])); } };
    const table = (x, y, w, cs) => { rect(mid, x - 2, y - 9, 4, 10, cs[0]); ell(mid, x, y - 11, w, 3.4, (px, py, u, v) => (v < -0.3 ? cs[3] : v > 0.4 ? cs[0] : u < 0 ? cs[2] : cs[1])); };
    const PINK = ['#8c3a6c', '#c05a88', '#e088a4', '#f8b8c0'].map((c) => q(c)), ORNG = ['#a04a30', '#d47a40', '#f0a858', '#ffd088'].map((c) => q(c)), PURP = ['#4a2a88', '#7048b0', '#9a74d0', '#c4a8e8'].map((c) => q(c)), YEL = ['#8a7030', '#c0a040', '#e0c860', '#f8e898'].map((c) => q(c)), TEAL = ['#14606c', '#1e8a88', '#3cb4a0', '#84dcc0'].map((c) => q(c, 0.2));
    const things = [[30, 'b', PINK], [78, 'd', YEL], [112, 'f', PURP], [160, 't', TEAL], [196, 'u', ORNG], [240, 'b', ORNG], [286, 'd', PURP], [322, 'f', PINK], [372, 'b', PINK], [410, 't', YEL], [446, 'u', PURP], [490, 'd', ORNG], [530, 'f', TEAL], [570, 'b', PURP], [612, 't', PINK]];
    for (const [x, k, cs] of things) {
      const y = Math.round(gy(x)) + 3;
      if (k === 'b') branch(x, y, -Math.PI / 2 + (hash(x) - 0.5) * 0.3, 13 + hash(x * 3) * 6, 2, 3, cs); else if (k === 'f') fan(x, y, 26 + hash(x) * 12, cs); else if (k === 'd') dome(x, y + 2, 13 + hash(x) * 8, cs); else if (k === 'u') tubes(x, y, 4, cs); else table(x, y, Math.round(13 + hash(x) * 7), cs);
    }
    land(mid, gy, { edge: '#5cb8c8', light: '#3c8cb4', mid: '#2c6ea4', dark: '#225890', haze: '#1e5a98' }, { lit: 50, haze: [276, 320, 0.7], tex: (x, y, d) => (d > 1 && d < 14 && hash(x * 5 + (y >> 1) * 61) < 0.05 ? '#225890' : d > 0 && d < 5 && hash(x * 11 + y * 7) < 0.07 ? (hash(x) < 0.5 ? PINK[2] : YEL[2]) : 0) });
    // near: kelp forest
    const near = mk(), KP = { light: '#2c9a7c', mid: '#1a6c68', dark: '#104a58' };
    for (let i = 0; i < 17; i++) { const x = Math.floor(i * 38 + r() * 26), h = 50 + r() * 110, ph = r() * 6; limb(near, x, 322, -Math.PI / 2, h, 1.6, (t, k) => Math.cos(k / 13 + ph) * 0.035, KP, { leaf: 7, leafLen: 9 + r() * 5, tip: 1 }); }
    land(near, (x) => 300 - mf(x * 2 + 300) * 9, { edge: '#2c7a8c', light: '#1e5a80', mid: '#16466c', dark: '#103458' }, { lit: 50 });
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: fish, f: 0.1, yf: 0.08, drift: 5 }, { B: mid, f: 0.24, yf: 0.18 }, { B: near, f: 0.48, yf: 0.3 }], particles: 'bubbles', shafts: true };
  };

  // a galleon (or what is left of one). o: { s scale, tilt, flip, masts:[height factors], sails 0..1, ghost coverage, seed }
  function galleon(B, X, WL, pal, o = {}) {
    const s = o.s || 1, ca = Math.cos(o.tilt || 0), sa = Math.sin(o.tilt || 0), fl = o.flip ? -1 : 1, r = J.rng(o.seed || 1), cov = o.ghost || 1;
    const T = (x, y) => [X + fl * (x * ca - y * sa) * s, WL + (x * sa + y * ca) * s + (o.sink || 0)];
    const put = (x, y, c) => { if (y < WL + (o.cut === undefined ? 99 : o.cut)) { if (cov < 1) D(B, x, y, c, cov); else P(B, x, y, c); } };
    const pl = (pts, c) => {
      const tp = pts.map((p) => T(p[0], p[1])); let y0 = 1e9, y1 = -1e9; for (const p of tp) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      for (let y = Math.ceil(y0); y <= Math.floor(y1); y++) {
        const xs = []; for (let i = 0; i < tp.length; i++) { const a = tp[i], b = tp[(i + 1) % tp.length]; if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) { const col = paint(c, x, y); if (col) put(x, y, col); }
      }
    };
    const ln = (x0, y0, x1, y1, c, w = 1) => { const a = T(x0, y0), b = T(x1, y1), n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])))); for (let i = 0; i <= n; i++) for (let k = 0; k < w; k++) put(Math.round(a[0] + (b[0] - a[0]) * i / n) + k, Math.round(a[1] + (b[1] - a[1]) * i / n), c); };
    const mastX = [-30, 0, 28], mastH = [58, 76, 54];
    mastX.forEach((mx, i) => { // masts, yards, sails and rigging stand behind the hull
      const hf = (o.masts || [1, 1, 1])[i], h = mastH[i] * hf, top = -16 - h; if (hf <= 0) return;
      ln(mx, -14, mx, top, pal.mid, Math.max(1, Math.round(2 * s))); ln(mx, -14, mx, top, pal.light);
      if (hf < 0.99) { ln(mx, top, mx + 3, top - 3, pal.mid); ln(mx - 1, top, mx - 2, top - 2, pal.light); return; }       // snapped
      ln(mx - 3, top + 6, mx + 3, top + 6, pal.light); ln(mx - 3, top + 5, mx - 3, top + 3, pal.mid); ln(mx + 3, top + 5, mx + 3, top + 3, pal.mid); // crow's nest
      ln(mx, top, mx - 7, top + 1, pal.sail); ln(mx, top + 1, mx - 4, top + 2, pal.sail);
      ln(mx, top + 2, -52, -24, pal.rope); ln(mx, top + 2, 54, -20, pal.rope);
      for (let j = 0; j < 3; j++) {
        const yy = top + 10 + j * (h - 18) / 3, w = (13 + j * 3) * (i === 1 ? 1.15 : 0.9), sh = (h - 18) / 3 - 4;
        ln(mx - w, yy, mx + w, yy, pal.mid); ln(mx - w, yy - 1, mx + w, yy - 1, pal.light);
        if (r() < (o.sails === undefined ? 0.8 : o.sails)) { // a torn sail
          const pts = [[mx - w + 1, yy + 1], [mx + w - 1, yy + 1]], nseg = 6, torn = r() < 0.5 ? r() * 0.6 : 0;
          for (let k = 0; k <= nseg; k++) { const t = 1 - k / nseg, dep = sh * (0.55 + r() * 0.5) * (t < torn ? 0.25 : 1); pts.push([mx - w + 2 + (2 * w - 4) * t + (r() - 0.5) * 2, yy + 1 + dep]); }
          pl(pts, (x, y) => ((x * 3 + y) % 11 === 0 ? pal.sailD : (x + y * 2) % 23 < 2 ? 0 : th(x, y) < 0.3 ? pal.sailD : pal.sail));
        }
      }
    });
    ln(50, -20, 76, -32, pal.mid, Math.max(1, Math.round(1.5 * s))); ln(76, -32, 28, -16 - mastH[2] * 0.7, pal.rope);
    const hull = [[-52, -16], [-54, -30], [-34, -29], [-32, -15], [22, -14], [38, -19], [56, -22], [42, 2], [34, 8], [-40, 8], [-50, 0]];
    pl(hull, (x, y) => ((y - WL | 0) % 4 === 0 ? pal.dark : y > WL + o.sink * 0 - 2 * s && th(x, y) < 0.5 ? pal.dark : pal.mid));
    for (let i = 0; i < 6; i++) { const a = hull[i], b = hull[i + 1]; ln(a[0], a[1], b[0], b[1], pal.light); }
    ln(-50, -8, 46, -9, pal.light);
    for (let k = 0; k < 3; k++) { const p = T(-48 + k * 5, -23); put(p[0], p[1], pal.win); put(p[0] + 1, p[1], pal.win); put(p[0], p[1] + 1, pal.win); }
    for (let k = 0; k < 6; k++) { const p = T(-22 + k * 10, -4); put(p[0], p[1], pal.dark); put(p[0] + 1, p[1], pal.dark); if (k % 2 === 0 && o.lit) put(p[0], p[1], pal.win); }
    if (o.hole) { const p = T(8, -2); ell(B, p[0], p[1], 6 * s, 4 * s, (x, y, u, v) => (hash(x * 7 + y * 3) < 0.25 && u * u + v * v > 0.5 ? 0 : pal.hole)); }
  }

  S.wreck = () => {
    const HZ = 232;
    const sky = grad([[0, '#050814'], [0.2, '#081024'], [0.4, '#0e1e36'], [0.58, '#18344a'], [0.725, '#2a5260'], [0.726, '#1a4250'], [0.86, '#12303e'], [1, '#0a1c2a']]);
    stars(sky, 150, 101, 0, 190, ['#ffffff', '#b8d8e0', '#90b0c8']);
    const MX = 236, MY = 132, cl = grid2(fbm(102, 160, 4, 5), 60, 230);
    halo(sky, MX, MY, 21, 90, '#3e7a80', 0.42, 2); halo(sky, MX, MY, 21, 40, '#9ac8b8', 0.42, 1.5);
    planet(sky, MX, MY, 21, ['#8ab0a4', '#b0d0bc', '#d4ecd0', '#eefae4', '#f8fff0'], { lx: -0.3, ly: -0.3, surf: (x, y, u, v) => (Math.hypot(u - 0.25, v + 0.3) < 0.24 || Math.hypot(u + 0.35, v - 0.25) < 0.17 || Math.hypot(u - 0.2, v - 0.45) < 0.13 ? '#b0d0bc' : 0) });
    for (let y = 60; y < 226; y++) for (let x = 0; x < BW; x++) { // long thin cloud, silvered where it crosses the moonlight
      const c = cl(x, y) - 0.56 - Math.abs(y - 150) / 600; if (c <= 0) continue;
      const lit = clamp(1 - Math.hypot(x - MX, (y - MY) * 1.4) / 150), under = cl(x, y + 3) - 0.56 - Math.abs(y + 3 - 150) / 600 <= 0;
      L(sky, x, y, under ? mix('#22424e', '#c8e8d8', lit) : mix('#0a1628', '#3a6a70', lit), Math.min(1, c * 10) * 0.85, 4);
    }
    for (let y = HZ; y < BH; y++) for (let x = 0; x < BW; x++) { // the sea, with the moon's road on it
      const dy = y - HZ, w = 6 + dy * 0.5, g = Math.abs(x - MX) / w, hsh = hash((x >> (dy < 20 ? 1 : 2)) * 7 + y * 131);
      if (g < 1 && hsh < (1 - g) * 0.7) P(sky, x, y, g < 0.35 && hsh < 0.25 ? '#e8faea' : '#7cb8a8');
      else if (hsh < 0.05) P(sky, x, y, dy < 12 ? '#2a5660' : '#204a56'); else if (hsh > 0.96) P(sky, x, y, '#081622');
    }
    // far: phantom galleons on the horizon, pale as the haze, their lanterns still burning
    const far = mk(), GP = { light: '#6a9c9a', mid: '#467a80', dark: '#386a72', sail: '#5e9294', sailD: '#4a8086', rope: '#467a80', win: '#c8ffd0', hole: '#18344a' };
    const GP2 = {}; for (const k in GP) GP2[k] = k === 'win' ? GP[k] : mix(GP[k], '#2a5260', 0.35);
    galleon(far, 112, HZ + 3, GP, { s: 0.6, seed: 5, sails: 0.95, cut: 1, lit: true });
    galleon(far, 420, HZ + 2, GP2, { s: 0.42, seed: 9, flip: true, sails: 0.9, cut: 1, lit: true });
    galleon(far, 566, HZ + 2, GP2, { s: 0.28, seed: 12, sails: 1, cut: 1 });
    for (const [gx, w] of [[112, 40], [420, 28], [566, 18]]) for (let k = -w; k <= w; k++) for (let j = 2; j < 8; j++) if (hash((gx + k) * 3 + j * 17) < 0.5 * (1 - Math.abs(k) / w) * (1 - j / 8)) P(far, gx + k, HZ + j, j < 4 ? '#8cc4b4' : '#5c9494'); // their wan glow on the water
    fog(far, HZ - 18, HZ + 2, '#2a5260', 0, 0.5, true);
    // mid: the graveyard of ships, run aground on black rocks
    const mid = mk(), WP = { light: '#6a9a9a', mid: '#2a4854', dark: '#1a303c', sail: '#3e646a', sailD: '#2c4e58', rope: '#34566a', win: '#8ae0b0', hole: '#0a1620' };
    const WL = 262, rk = ridge(104, 1, [2, 3, 5, 9, 17]);
    galleon(mid, 150, WL - 2, WP, { s: 1.15, tilt: -0.2, seed: 21, masts: [1, 0.55, 1], sails: 0.55, sink: 8, hole: true });
    galleon(mid, 470, WL, WP, { s: 0.95, tilt: 0.3, flip: true, seed: 33, masts: [0.4, 1, 0.3], sails: 0.5, sink: 12, hole: true });
    land(mid, (x) => WL + 6 - Math.pow(Math.max(0, rk(x) - 0.15), 1.4) * 60, { edge: '#4a747c', light: '#2c4a56', mid: '#1a2e3a', dark: '#12222e', haze: '#163a48' }, { lit: 30, haze: [WL + 4, WL + 40, 0.9], tex: (x, y) => (y >= WL + 2 && y <= WL + 3 && hash(x * 3 + y) < 0.5 ? '#6a9c98' : 0) });
    // fog banks rolling over the water: solid wisps with lit crowns, not a veil over everything
    const mist = mk(), fn = fbm(105, 160, 4, 5), fg = grid2((x, y) => fn(x, y), 196, 300);
    for (let y = 198; y < 298; y++) {
      const E = (yy) => Math.max(Math.exp(-Math.pow((yy - 226) / 6, 2)) * 0.8, Math.exp(-Math.pow((yy - 274) / 9, 2))) * 0.17, env = E(y);
      for (let x = 0; x < BW; x++) {
        const v = fg(x, y) - 0.68 + env; if (v <= 0) continue;
        const crown = fg(x, y - 2) - 0.68 + E(y - 2) <= 0;
        if (v > 0.01 || th(x, y) < 0.5) P(mist, x, y, crown ? '#6a9a98' : v > 0.05 ? '#2e5660' : '#3c6870');
      }
    }
    // near: reef rocks, a drowned mast and hull ribs
    const near = mk(), NP = { light: '#2e4e5a', mid: '#0c1822', dark: '#060e16' }, nk = ridge(106, 1, [2, 3, 5, 8, 13, 21]);
    for (let i = 0; i < 7; i++) { const x = 380 + i * 13, h = 34 + Math.sin(i / 6 * Math.PI) * 26; limb(near, x, 300, -Math.PI / 2 - 0.25, h, 2.2, 0.012, NP, { tip: 1 }); } // ribs of a hull
    line(near, 372, 292, 470, 284, '#0c1822', 3); line(near, 372, 291, 470, 283, '#2e4e5a');
    for (let k = 0; k < 110; k++) { const px = 150 + k * 0.22; P(near, px, 296 - k, '#2e4e5a'); P(near, px + 1, 296 - k, '#0c1822'); P(near, px + 2, 296 - k, '#0c1822'); }
    line(near, 152, 214, 198, 222, '#0c1822', 2); line(near, 152, 213, 198, 221, '#2e4e5a');
    poly(near, [[156, 223], [192, 229], [188, 252], [178, 245], [172, 260], [162, 246], [158, 252]], (px, py) => ((px + py) % 9 === 0 ? '#12222e' : th(px, py) < 0.25 ? '#1c3440' : '#142632'));
    land(near, (x) => 296 - Math.pow(Math.max(0, nk(x)), 1.3) * 44, { edge: '#3c6470', light: '#1c3440', mid: '#0c1822', dark: '#060e16' }, { lit: 26, tex: (x, y) => (y >= 294 && y <= 295 && hash(x * 5 + y) < 0.45 ? '#4a747c' : y > 295 ? '#0a1a26' : 0) });
    return { sky, layers: [{ B: far, f: 0.04, yf: 0.03, drift: 0.6 }, { B: mid, f: 0.18, yf: 0.14 }, { B: mist, f: 0.26, yf: 0.16, drift: 5 }, { B: near, f: 0.46, yf: 0.3 }], particles: 'mist' };
  };

  S.storm = () => {
    const HZ = 236, n = fbm(111, 160, 5, 1.8), n2 = fbm(112, 80, 4, 1.4);
    const sky = grad([[0, '#0a0e18'], [0.4, '#141c2a'], [0.737, '#2a3a4c'], [0.738, '#16283a'], [1, '#0c1826']]);
    const RA = ['#080b14', '#0f1420', '#182030', '#232e42', '#31405a', '#46587a', '#62749c', '#8a98c4', '#bcc6ea', '#eef0ff'];
    const LX = 190, LY = 156;
    const vf = grid2((x, y) => { const w = n2(x, y) - 0.5; return n(x + w * 60, y + w * 40); }, 0, HZ);
    for (let y = 0; y < HZ; y++) for (let x = 0; x < BW; x++) {
      const v = vf(x, y), k = clamp((v - 0.3) * 2.3 + (y / HZ - 0.5) * 0.25);
      const lit = clamp(1 - Math.hypot(x - LX, (y - LY) * 1.25) / 150), b = lit * lit * Math.max(0, v - 0.28) * 2.6; // lit from inside by lightning: the billows glow, the gaps stay dark
      let c = tone(RA, clamp(k * 0.55 + b), x, y);
      if (y > HZ - 26) c = mix(c, '#3c5062', (y - (HZ - 26)) / 26 * 0.6);                       // rain veil over the horizon
      sky.d[y * BW + x] = K(c);
    }
    for (let y = HZ; y < BH; y++) for (let x = 0; x < BW; x++) { const h = hash((x >> 2) * 7 + y * 131); if (h < 0.06) P(sky, x, y, '#3a5266'); else if (h > 0.95) P(sky, x, y, '#0a1420'); if (Math.abs(x - LX) < 40 + (y - HZ) && h < 0.13) P(sky, x, y, '#6a80a4'); }
    // scud racing under the cloud base
    const scud = mk(), sn = grid2(fbm(113, 160, 4, 2.6), 66, 202);
    for (let y = 70; y < 200; y++) for (let x = 0; x < BW; x++) { const v = sn(x, y) - 0.56 - Math.abs(y - 112) / 160; if (v > 0) { const c = v > 0.07 ? '#0c111c' : sn(x, y - 3) - 0.56 - Math.abs(y - 115) / 160 < 0.01 ? '#2c3a52' : '#141a28'; if (v > 0.01 || th(x, y) < 0.5) P(scud, x, y, c); } }
    // far swell and the lighthouse on its rock
    const far = mk(), w1 = swell([[5, 9, 0.3], [13, 4, 1.1]]), rk = ridge(114, 1, [3, 5, 9, 17]);
    {
      const X = 452, BASE = 236, TOP = BASE - 82;
      for (const s of [-1, 1]) for (let d = 5; d < 200; d++) { // the beam: a dithered wedge of light, strongest near the lamp
        const sp = 1.5 + d * 0.16, cy = TOP + 6 - d * 0.04;
        for (let y = Math.floor(cy - sp); y <= cy + sp; y++) { const off = Math.abs(y - cy) / sp, a = (1 - d / 200) * (1 - off * off) * (s < 0 ? 1 : 0.7); if (a * 1.25 > th(X + s * d, y)) P(far, X + s * d, y, off < 0.35 && a > 0.4 ? '#e8e0b0' : a > 0.3 ? '#a8a488' : '#6a7280'); }
      }
      for (let y = 0; y < 70; y++) { const w = 5 + y * 0.07; for (let k = Math.round(-w); k <= Math.round(w); k++) { const band = Math.floor(y / 14) % 2 === 0, u = k / w; P(far, X + k, TOP + 12 + y, band ? (u < -0.3 ? '#b8b4b8' : u > 0.4 ? '#5a5c6c' : '#8a8a94') : (u < -0.3 ? '#8a4a4c' : u > 0.4 ? '#421f2c' : '#642f38')); } }
      rect(far, X - 7, TOP + 10, 15, 2, '#2a3040'); rect(far, X - 4, TOP + 2, 9, 8, (px, py, i) => (i === 0 || i === 8 || i === 4 ? '#2a3040' : '#fff4c0')); poly(far, [[X - 6, TOP + 2], [X, TOP - 5], [X + 6, TOP + 2]], '#2a3040'); P(far, X, TOP - 6, '#2a3040'); P(far, X, TOP - 7, '#2a3040');
      for (let k = -60; k <= 60; k++) { const h = (1 - Math.pow(Math.abs(k) / 60, 1.6)) * 20 + rk(k * 7 + 300) * 5; for (let y = 0; y < h + 6; y++) P(far, X + k, BASE + 4 - y, y > h - 2 ? '#3c4a5c' : k < -10 + rk(y * 30) * 14 ? '#283444' : '#161f2c'); }
    }
    land(far, (x) => 244 - w1(x), { edge: '#8aa0ac', light: '#34495c', mid: '#22364a', dark: '#192a3c' }, { lit: 40, maxLit: 6, tex: (x, y, d, c, top) => (d > 0 && d < 3 && top < 239 && hash(x * 3 + y) < 0.6 ? '#b8c8cc' : d > 3 && hash((x >> 2) * 5 + y * 17) < 0.07 ? '#34495c' : 0) });
    // nearer, heavier seas
    const wave = (seed, base, comps, pal) => {
      const B = mk(), w = swell(comps), top = (x) => base - w(x), mx = comps.reduce((s, c) => s + c[1], 0);
      land(B, top, pal, { lit: 30, maxLit: 14, maxDark: 20, tex: (x, y, d, c, tp) => {
        const crest = (base - tp) / mx;                                    // foam on the high crests, streaks down the faces
        if (crest > 0.42 && d < 1 + crest * 5 && (d < crest * 3 || hash(x * 7 + y * 3 + seed) < 0.6)) return d < 2 ? '#e4f0f0' : '#a8c0c8';
        if (d > 2 && d < 30 && hash(((x + d) >> 2) * 11 + (d >> 1) * 5 + seed) < 0.1) return pal.streak; return 0;
      } });
      for (let x = 0; x < BW; x++) { const tp = top(x), crest = (base - tp) / mx; if (crest > 0.6) for (let k = 1; k < 9; k++) D(B, x + k * 0.8, tp - k, '#c8d8dc', (crest - 0.55) * 1.6 * (1 - k / 9) * (hash(x * 13 + k) < 0.5 ? 1 : 0)); } // spindrift blown off the top
      return B;
    };
    const midW = wave(1, 268, [[4, 18, 0.9], [9, 8, 2.2], [17, 3, 0.4]], { edge: '#3a5468', light: '#2a4258', mid: '#1a2e44', dark: '#111f32', streak: '#2a4258' });
    const nearW = wave(2, 296, [[3, 24, 2.0], [7, 11, 0.6], [13, 4, 1.7]], { edge: '#2c4458', light: '#1e3348', mid: '#101e30', dark: '#0a1422', streak: '#1e3348' });
    // rain, driven hard from the right
    const rain = mk(), r = J.rng(115);
    for (let i = 0; i < 620; i++) { const x = Math.floor(r() * BW), y = Math.floor(r() * BH), len = 5 + Math.floor(r() * 9), c = r() < 0.25 ? '#8a9cb8' : '#56688a'; for (let k = 0; k < len; k++) P(rain, x - Math.round(k * 0.45), (y + k) % BH, c); }
    return { sky, layers: [{ B: scud, f: 0.04, yf: 0.03, drift: 9 }, { B: far, f: 0.1, yf: 0.08 }, { B: midW, f: 0.24, yf: 0.16, drift: 7 }, { B: nearW, f: 0.5, yf: 0.3, drift: 16 }, { B: rain, f: 0.8, yf: 0, top: true, drift: 190 }], particles: 'rain' };
  };

  // ruined colonnade on a floating rock
  function temple(B, x, base, n, hgt, pal, seed) {
    const r = J.rng(seed), sp = 11, w = n * sp + 6;
    for (let y = 0; y < w * 0.55; y++) { const ww = (w / 2 + 4) * (1 - Math.pow(y / (w * 0.55), 0.8)); for (let k = Math.round(-ww); k <= Math.round(ww); k++) { const u = k / Math.max(1, ww); P(B, x + w / 2 + k, base + 4 + y, u < -0.35 ? pal.rl : u > 0.4 ? pal.rd : (y + k * 2) % 9 === 0 ? pal.rd : pal.rm); } }
    for (let j = 0; j < 2; j++) rect(B, x - 3 + j * 2, base + j * 2, w + 6 - j * 4, 2, (px, py, i, jj) => (jj === 0 ? pal.hi : pal.mid));
    const tops = [];
    for (let i = 0; i < n; i++) {
      const broken = r() < 0.4, h = Math.round(broken ? hgt * (0.3 + r() * 0.5) : hgt), cx = x + 3 + i * sp; tops.push(broken ? 0 : 1);
      rect(B, cx, base - h, 5, h, (px, py, a, b) => (broken && b < 3 && hash(px * 5 + py) < 0.5 ? 0 : a === 0 ? pal.hi : a < 2 ? pal.light : a === 4 ? pal.dark : pal.mid));
      if (!broken) rect(B, cx - 1, base - h - 2, 7, 2, (px, py, a, b) => (b === 0 ? pal.hi : pal.light));
    }
    for (let i = 0; i < n - 1; i++) if (tops[i] && tops[i + 1]) rect(B, x + 2 + i * sp, base - hgt - 6, sp + 6, 4, (px, py, a, b) => (b === 0 ? pal.hi : b === 3 ? pal.dark : pal.mid));
    if (tops[0] && tops[1] && n > 2 && tops[2]) poly(B, [[x + 1, base - hgt - 7], [x + 2 + sp, base - hgt - 16], [x + 4 + sp * 2 + 3, base - hgt - 7]], (px, py) => (py < base - hgt - 14 || px < x + 3 + (base - hgt - 7 - py) * 1.3 ? pal.hi : pal.mid));
  }

  S.ruins = () => {
    const sky = grad(['#262666', '#40408a', '#6c56a0', '#a66ca4', '#de8ca0', '#fcb49c', '#ffd8a4', '#fff0c4']);
    stars(sky, 60, 121, 0, 110, ['#ffffff', '#d0c8ff']);
    const SX = 122, SY = 230, cs = grid2(fbm(122, 160, 4, 6), 70, 266);
    halo(sky, SX, SY, 18, 110, '#fff0c0', 0.75, 1.5); halo(sky, SX, SY, 18, 40, '#ffffe8', 0.8, 1.2);
    for (let y = 70; y < 262; y++) for (let x = 0; x < BW; x++) { // high streaks of cloud catching the first light on their bellies
      const v = cs(x, y) - 0.56 + 0.06 * Math.sin(y / 30); if (v <= 0) continue;
      const under = cs(x, y + 3) - 0.56 + 0.06 * Math.sin((y + 3) / 30) <= 0, warm = clamp(1.2 - Math.hypot(x - SX, y - SY) / 300);
      L(sky, x, y, under ? mix('#ffc0a8', '#fff4d0', warm) : mix('#8c64a8', '#e89aa8', warm * (y / 262)), Math.min(1, v * 12) * 0.9, 4);
    }
    ell(sky, SX, SY, 17, 17, (x, y, u, v) => (u * u + v * v > 0.78 ? '#fff4c8' : '#fffff0'));            // the sun, just clearing the cloud sea
    for (const [dy, w] of [[-4, 30], [3, 40]]) for (let k = -w; k <= w; k++) L(sky, SX + k, SY + dy, '#c890b0', 0.8 * (1 - Math.abs(k) / w), 3); // thin cloud across its face
    // far: the cloud sea rolling to the horizon
    const seaB = mk(), p1 = puffs(123, 12), p0 = puffs(129, 8);
    land(seaB, (x) => 246 - p0(x + 200) * 0.6, { edge: '#ffe8c8', light: '#f8c8b8', mid: '#e4a4b4', dark: '#c688ac', haze: '#f0b4b0' }, { lit: 20, maxLit: 5, maxDark: 6, haze: [250, 290, 0.6] });
    land(seaB, (x) => 262 - p1(x), { edge: '#fff4dc', light: '#fcd4c0', mid: '#eab0b8', dark: '#c48cb0', haze: '#d49cb4' }, { lit: 20, maxLit: 6, maxDark: 9, haze: [270, 320, 0.7] });
    // far ruins adrift
    const far = mk(), TP = { hi: '#c8a8cc', light: '#a88cbc', mid: '#8870a8', dark: '#6c5894', rl: '#9078ac', rm: '#74609c', rd: '#5c4c88' };
    for (const [x, y, n, h, sd] of [[36, 190, 4, 24, 1], [214, 156, 3, 18, 2], [300, 214, 5, 28, 3], [520, 172, 4, 22, 4], [610, 222, 2, 16, 5]]) temple(far, x, y, n, h, TP, sd);
    for (let i = 0; i < 14; i++) { const x = hash(i * 7 + 1) * BW, y = 150 + hash(i * 3) * 80, w = 2 + hash(i) * 4; ell(far, x, y, w, w * 0.8, (px, py, u, v) => (v < -0.2 ? '#a88cbc' : u > 0.3 ? '#5c4c88' : '#74609c')); } // drifting rubble
    // mid: the broken colossus, shoulder-deep in cloud, and its fallen hand
    const mid = mk(), CP = ['#4c4480', '#625492', '#7c68a4', '#a084b4', '#d4a8b8', '#ffd8b8'], mossy = fbm(124, 20, 2), crack = ridge(125, 1, [7, 13, 29, 53]);
    const stone = (x, y, l) => { let c = tone(CP, clamp(l), x, y); if (mossy(x, y) > 0.76 && l < 0.6 && th(x, y) < 0.75) c = l > 0.3 ? '#62807c' : '#4a6470'; return c; };
    {
      const X = 440; // a colossal armoured guardian, broken at the shoulder, its spear snapped
      const cap = (x0, y0, x1, y1, r0, r1, o = {}) => { // tapered capsule with cylindrical shading, lit from the upper left (the dawn)
        const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, R = Math.max(r0, r1);
        for (let y = Math.floor(Math.min(y0, y1) - R); y <= Math.max(y0, y1) + R; y++) for (let x = Math.floor(Math.min(x0, x1) - R); x <= Math.max(x0, x1) + R; x++) {
          const t = clamp(((x - x0) * dx + (y - y0) * dy) / L2), ex = x - (x0 + dx * t), ey = y - (y0 + dy * t), r = r0 + (r1 - r0) * t, d = Math.hypot(ex, ey);
          if (d > r || (o.cut && o.cut(x, y))) continue;
          const nx = ex / r, ny = ey / r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          let l = -nx * 0.62 - ny * 0.42 + nz * 0.45 + 0.12 + (o.dl || 0);
          if (d > r - 1.2) l = nx < 0.2 && ny < 0.4 ? l + 0.25 : l - 0.3;
          if (o.tex) l = o.tex(x, y, l, t, nx);
          P(mid, x, y, stone(x, y, l));
        }
      };
      const sx = (k) => (x, y) => x - X > k + crack(y * 7) * 5;
      cap(X, 300, X, 246, 30, 30, { tex: (x, y, l) => l - ((y - 262) % 12 === 0 ? 0.3 : 0) });                                  // tassets
      cap(X, 246, X, 202, 30, 38, { cut: (x, y) => x - X > 30 - (202 - y) * 0 && y < 214 + crack(x * 5) * 6, tex: (x, y, l) => l - (y === 230 || y === 231 ? 0.35 : 0) - (Math.abs(x - X) < 1.5 && y > 206 ? 0.25 : 0) + (Math.abs(x - X) < 1.5 && x < X ? 0.15 : 0) });
      cap(X, 186, X, 176, 9, 9, { dl: -0.15 });                                                                                         // neck
      cap(X - 34, 198, X - 34, 198, 15, 15, { tex: (x, y, l) => l - (Math.abs(Math.hypot(x - X + 34, y - 198) - 10) < 0.7 ? 0.3 : 0) }); // pauldron
      cap(X - 42, 200, X - 60, 166, 9, 8);                                                                                              // the raised arm
      cap(X - 60, 166, X - 56, 128, 8, 7, { tex: (x, y, l, t) => l - (t > 0.55 && t < 0.62 ? 0.3 : 0) });
      for (let y = 56; y < 250; y++) { if (y < 64 && hash(y * 3) < (64 - y) / 8) continue; for (let k = -1; k <= 1; k++) P(mid, X - 56 + k, y, stone(X - 56 + k, y, k < 0 ? 0.62 : k > 0 ? 0.18 : 0.38)); } // the spear, snapped off
      cap(X - 56, 124, X - 56, 124, 8.5, 8.5, { tex: (x, y, l) => l - ((x - X + 56 + 40) % 4 === 0 && y > 120 ? 0.2 : 0) });        // fist around it
      cap(X + 34, 200, X + 34, 200, 13, 13, { cut: sx(36) });                                                                       // the other shoulder, sheared away
      cap(X, 168, X, 142, 14, 13, { tex: (x, y, l) => { const ax = Math.abs(x - X); if (y > 152 && y < 156 && ax < 10) return -0.2; if (y >= 156 && y < 168 && ax < 2.5) return -0.15; if (y === 151 && ax < 11) return l + 0.25; return l; } }); // helm, T-shaped visor
      for (let y = 118; y < 144; y++) for (let k = -2; k <= 2; k++) if (Math.abs(k) <= 2 - (y < 122 ? (122 - y) / 2 : 0)) P(mid, X + k, y, stone(X + k, y, 0.7 - k * 0.18 - (y - 118) / 80)); // crest
      for (let i = 0; i < 46; i++) { const t = i / 46, x = X + 30 - t * 34 + crack(i * 11) * 4, y = 192 + t * 70; P(mid, x, y, stone(x, y, -0.2)); P(mid, x + 1, y, stone(x + 1, y, 0.1)); } // a long crack
      for (const [hx, len] of [[X - 46, 22], [X - 24, 34], [X + 12, 18], [X + 26, 40]]) for (let k = 0; k < len; k++) { const y = 186 + Math.round(hash(hx) * 10) + k; P(mid, hx + Math.round(Math.sin(k / 5 + hx) * 1.2), y, k % 5 === 0 ? '#7aa890' : '#4e7c70'); } // hanging vines
      for (const [dx, dy, s] of [[54, 188, 5], [64, 206, 3], [50, 222, 4], [70, 176, 2], [60, 160, 3]]) ell(mid, X + dx, dy, s, s * 0.8, (px, py, u, v) => stone(px, py, 0.5 - u * 0.4 - v * 0.3)); // the pieces, still hanging in the air
    }
    {
      const X = 150, Y = 236; // open hand
      for (let i = 0; i < 4; i++) { const fx = X - 15 + i * 10, fh = [30, 38, 36, 26][i], lean = (i - 1.5) * 2.2; for (let y = 0; y < fh; y++) for (let k = 0; k < 8; k++) { const jt = y === Math.round(fh * 0.4) || y === Math.round(fh * 0.72); if (y > fh - 2 && (k === 0 || k === 7)) continue; P(mid, fx + k + Math.round(lean * y / fh), Y - y, stone(fx + k, Y - y, 0.55 - k / 10 + (k === 0 ? 0.4 : 0) - (jt ? 0.3 : 0))); } }
      for (let y = 0; y < 40; y++) for (let k = -18; k <= 24; k++) { if (k > 20 - y * 0.1 || k < -18 + y * 0.1) continue; P(mid, X + k, Y + y, stone(X + k, Y + y, 0.5 - k / 50 + (k < -15 + y * 0.1 ? 0.4 : 0) - (y < 2 ? 0.2 : 0) - ((k + y * 2) % 23 === 0 ? 0.3 : 0))); }
      for (let y = 0; y < 22; y++) for (let k = 0; k < 9; k++) P(mid, X + 22 + k + Math.round(y * 0.5), Y + 14 - y, stone(X + 22 + k, Y + 14 - y, 0.4 - k / 12 + (k === 0 ? 0.35 : 0)));
    }
    const mc = puffs(126, 10);
    land(mid, (x) => 276 - mc(x) * 0.9, { edge: '#fff6e4', light: '#ffdcc8', mid: '#f0b8bc', dark: '#cc94b4' }, { lit: 20, maxLit: 7, maxDark: 9 });
    // near: bright cloud tops with a few toppled columns
    const near = mk(), nc = puffs(127, 14);
    for (const [x, h, tl] of [[90, 46, 0.12], [380, 34, -0.2], [566, 56, 0.05]]) for (let y = 0; y < h; y++) for (let k = 0; k < 11; k++) { if (y > h - 4 && hash(k * 3 + y + x) < 0.5) continue; P(near, x + k + Math.round(y * tl), 300 - y, k === 0 ? '#e8c0c0' : k < 3 ? '#b890b0' : k > 8 ? '#5c4a84' : (k % 3 === 0 ? '#6c5894' : '#846ca4')); }
    land(near, (x) => 296 - nc(x), { edge: '#ffffff', light: '#fff0e0', mid: '#fcd4cc', dark: '#dca8bc' }, { lit: 20, maxLit: 8, maxDark: 10 });
    return { sky, layers: [{ B: seaB, f: 0.04, yf: 0.03, drift: 1.5 }, { B: far, f: 0.09, yf: 0.07 }, { B: mid, f: 0.2, yf: 0.15 }, { B: near, f: 0.44, yf: 0.3, drift: 4 }], particles: 'pollen', foot: ['#6e4064', 0.62] };
  };

  S.lair = () => {
    const sky = grad(['#0c2244', '#0a1a3a', '#07122c', '#050c20', '#040816', '#02040c']);
    const sh = ridge(131, 1, [2, 3, 5]);
    for (let y = 0; y < 240; y++) for (let x = 0; x < BW; x++) { const a = sstep(0.3, 0.9, sh(x - y * 0.3)) * (1 - y / 240) * 0.35; if (a > 0) L(sky, x, y, '#2c6a94', a, 4); } // the last of the daylight
    { // something vast passing far overhead, only a shadow against the gloom, and an eye
      const sh = (x, y) => { L(sky, x, y, '#040a1a', 0.5, 3); return 0; };
      ell(sky, 470, 92, 104, 14, sh); ell(sky, 372, 95, 30, 11, sh); ell(sky, 470, 104, 60, 8, sh);
      poly(sky, [[566, 90], [612, 70], [604, 92], [614, 112], [566, 98]], sh); poly(sky, [[440, 80], [468, 62], [480, 80]], sh);
      P(sky, 360, 92, '#3a8a90'); P(sky, 361, 92, '#58c0b8');
    }
    for (let i = 0; i < 240; i++) { const x = hash(i * 7 + 1) * BW, y = hash(i * 13 + 2) * 260, b = hash(i * 3); L(sky, x, y, b < 0.15 ? '#7ae8e0' : '#2a7a90', 0.35 + b * 0.6, 3); } // drifting plankton
    // far: trench walls and colossal arms rising behind them
    const far = mk(), FP = { light: '#1c3660', mid: '#122446', dark: '#0c1a36', glow: '#2a6a88' }, ff = ridge(132, 1, [1, 2, 3, 5, 8, 13]);
    { // far off and high up: a drift of ghostly jellyfish and a shoal of lantern fish, hazed into the
      // water (no outline, no bright core) so nothing out here reads as an enemy or a pickup
      const water = (y) => mix('#0a1a3a', '#07122c', clamp((y - 80) / 120));
      const jelly = (x, y, s, k) => {
        const bell = mix(water(y), '#5aa8c8', k), rim = mix(water(y), '#7ac4d8', k * 1.1), tent = mix(water(y), '#4a8aa8', k * 0.75);
        halo(far, x, y, s * 0.6, s * 2.2, '#1c4a6a', 0.3, 1.6);
        ell(far, x, y, s, s * 0.75, (px, py, u, v) => (v > 0.3 ? 0 : v < -0.45 && u < 0.1 ? rim : bell));
        for (let i = -1; i <= 1; i++) for (let q = 0; q < s * 2.2; q++) D(far, x + i * s * 0.45 + Math.sin(q / 3 + i + x) * 1.1, y + s * 0.3 + q, tent, 0.8 - q / (s * 2.8));
      };
      for (const [x, y, s, k] of [[214, 128, 7, 0.36], [268, 104, 4, 0.28], [452, 100, 5, 0.3], [548, 132, 8, 0.4], [604, 108, 4, 0.28], [76, 112, 5, 0.3]]) jelly(x, y, s, k);
      const fish = (x, y, d, k) => { // a lantern fish: a dark sliver of a body with one dim lure
        const c = mix(water(y), '#2a4a70', k), lure = mix(water(y), '#6ab8c0', k * 1.2);
        ell(far, x, y, 4, 1.6, c); P(far, x - 5 * d, y - 1, c); P(far, x - 5 * d, y + 1, c); P(far, x - 4 * d, y, c);
        P(far, x + 2 * d, y - 2, c); P(far, x + 3 * d, y - 3, c); P(far, x + 5 * d, y - 3, lure);
      };
      const rf = J.rng(136);
      for (let i = 0; i < 14; i++) fish(330 + rf() * 90 + (i % 3) * 8, 150 + rf() * 26 - i * 0.8, i % 4 === 3 ? -1 : 1, 0.38);
      for (let i = 0; i < 8; i++) fish(20 + rf() * 70, 168 + rf() * 18, -1, 0.32);
    }
    limb(far, 110, 330, -Math.PI / 2 + 0.2, 250, 20, (t) => -0.004 - t * t * 0.03, FP, { sucker: 12, taper: 0.8 });
    limb(far, 360, 330, -Math.PI / 2 - 0.25, 210, 17, (t) => 0.003 + t * t * 0.034, FP, { sucker: 12, taper: 0.8 });
    limb(far, 520, 330, -Math.PI / 2 + 0.1, 170, 14, (t) => -0.02 * Math.sin(t * 5), FP, { sucker: 12, taper: 0.8 });
    land(far, (x) => 250 - Math.pow(Math.abs(ff(x)), 0.8) * 70 - ff(x * 2 + 40) * 10, { edge: '#1e3c66', light: '#152c52', mid: '#0e1e3e', dark: '#0a1630', haze: '#040816' }, { lit: 16, haze: [250, 320, 0.8] });
    // mid: the leviathan's skeleton and things that glow
    const mid = mk(), BP = { light: '#7088a8', mid: '#4c6086', dark: '#33446a', glow: '#33446a' }, r = J.rng(133);
    const spineY = (x) => 258 - Math.sin((x - 60) / 420 * Math.PI) * 26;
    for (let i = 0; i < 15; i++) { // ribs, far side then near side
      const x = 96 + i * 25, h = 62 + Math.sin(i / 14 * Math.PI) * 58, y = spineY(x);
      limb(mid, x + 5, y, -Math.PI / 2 - 0.42, h * 0.72, 2, 0.03, { light: '#26365a', mid: '#1e2c4c', dark: '#18243f' }, { tip: 1, taper: 0.5 });
      limb(mid, x, y, -Math.PI / 2 + 0.55, h, 3.4, -0.036, BP, { tip: 1, taper: 0.5 });
    }
    for (let x = 60; x < 500; x++) { const y = spineY(x), seg = (x - 60) % 12; for (let k = -4; k <= 4; k++) if (seg > 1) P(mid, x, y + k, k < -2 ? '#7088a8' : k > 2 ? '#33446a' : '#4c6086'); if (seg === 6 || seg === 7) for (let k = 5; k < 10; k++) P(mid, x, y - k, '#4c6086'); }
    {
      const X = 36, Y = 240; // skull
      ell(mid, X, Y, 34, 22, (px, py, u, v) => { const e = Math.hypot(u - 0.3, (v + 0.15) * 1.4); if (e < 0.3) return e < 0.1 ? '#2a7a88' : '#0a1630'; if (Math.hypot(u + 0.75, v * 2 - 0.2) < 0.12) return '#22304e'; return v > 0.55 && u < 0.5 ? 0 : tone(['#2c3c62', '#4c6086', '#7088a8', '#90a4bc'], clamp(0.5 - u * 0.2 - v * 0.7), px, py); });
      for (let k = 0; k < 9; k++) poly(mid, [[X - 30 + k * 6, Y + 11], [X - 27 + k * 6, Y + 19 + (k % 2) * 3], [X - 24 + k * 6, Y + 11]], '#90a4bc');
      poly(mid, [[X - 28, Y + 22], [X + 20, Y + 20], [X + 30, Y + 8], [X + 34, Y + 26], [X - 20, Y + 30]], (px, py) => (py < Y + 23 ? '#7088a8' : '#3a4c72'));
      halo(mid, X + 10, Y - 3, 3, 10, '#1e5a70', 0.3);
    }
    const mfl = ridge(134, 1, [2, 3, 5, 9]);
    const MH = land(mid, (x) => 278 - mfl(x) * 8, { edge: '#2a4a78', light: '#1a3058', mid: '#101e40', dark: '#0a1430', haze: '#050c20' }, { lit: 40, haze: [284, 320, 0.8] });
    // tube worms on the trench floor: dim cool tips, low against the rock (decor, not pickups)
    for (let i = 0; i < 46; i++) { const x = Math.floor(r() * BW), y = MH[x], c = mix(r() < 0.65 ? '#58c0d0' : '#8a80d0', '#101e40', 0.55), h = 2 + Math.floor(r() * 7); for (let k = 0; k < h; k++) P(mid, x + (k > 3 ? Math.round(Math.sin(k + i)) : 0), y - k, k === h - 1 ? c : '#1a3058'); }
    // near: arms reaching across, lit along their suckers
    const near = mk(), NP = { light: '#1c3460', mid: '#081228', dark: '#040a18', glow: '#1a6a7a' }, nf = ridge(135, 1, [2, 3, 5, 8, 13]);
    limb(near, 60, 330, -Math.PI / 2 + 0.5, 190, 13, (t) => -0.006 - t * t * 0.045, NP, { sucker: 9, taper: 0.9 });
    limb(near, 300, 330, -Math.PI / 2 - 0.4, 150, 11, (t) => 0.004 + t * t * 0.05, NP, { sucker: 9, taper: 0.9 });
    limb(near, 470, 330, -Math.PI / 2 + 0.3, 210, 14, (t) => -0.03 * Math.sin(t * 6 + 1) - t * 0.01, NP, { sucker: 9, taper: 0.9 });
    limb(near, 600, 330, -Math.PI / 2 - 0.1, 110, 9, (t) => 0.01 + t * t * 0.06, NP, { sucker: 9, taper: 0.9 });
    land(near, (x) => 300 - Math.pow(Math.max(0, nf(x)), 1.2) * 30, { edge: '#1c3460', light: '#0e1c3a', mid: '#081228', dark: '#040a18' }, { lit: 30 });
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.15 }, { B: near, f: 0.48, yf: 0.3 }], particles: 'dust' };
  };

  // =====================================================================================
  //  WORLD 8: VELSCOUR'S DOMINION
  // =====================================================================================

  // gnarled, leafless tree: recursive tapering limbs that wander as they grow (sprung back
  // toward their starting heading, so they stay upright), lit from the left
  function deadTree(B, x, base, h, w, pal, seed, o = {}) {
    const r = J.rng(seed), gn = o.gnarl || 1;
    const seg = (px, py, a, len, w0, depth) => {
      const a0 = a;
      for (let k = 0; k < len; k++) {
        a += (a0 - a) * 0.1 + (r() - 0.5) * 0.24 * gn;
        px += Math.cos(a); py += Math.sin(a);
        const ww = Math.max(0.5, w0 * (1 - (k / len) * 0.45)), nx = -Math.sin(a), ny = Math.cos(a);
        for (let j = -ww; j <= ww; j += 0.5) { const u = j / ww; P(B, px + nx * j, py + ny * j, u < -0.35 ? pal.light : u > 0.4 ? pal.dark : pal.mid); }
        if (pal.rim && ww > 1.2) P(B, px - nx * (ww + 0.5), py - ny * (ww + 0.5), pal.rim);
        if (depth === 0 && k > 2 && r() < 0.2) { const s = r() < 0.5 ? -1 : 1, ta = a + s * (0.6 + r() * 0.5); for (let q = 1; q < 3 + r() * 4; q++) P(B, px + Math.cos(ta) * q, py + Math.sin(ta) * q, pal.mid); } // twigs
      }
      if (depth > 0) {
        const n = 2 + (r() < 0.35 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const na = clamp(a + (i - (n - 1) / 2) * (0.5 + r() * 0.4) + (r() - 0.5) * 0.3, -Math.PI + 0.4, -0.4);
          seg(px, py, na, len * (0.6 + r() * 0.2), Math.max(0.6, w0 * 0.64), depth - 1);
        }
      }
    };
    for (const s of [-1, 1]) for (let k = 0; k < w * 2.2; k++) { const t = k / (w * 2.2); for (let j = 0; j < (1 - t) * w * 0.8 + 1; j++) P(B, x + s * (w * 0.6 + k), base - j + t * 2, s < 0 ? pal.light : pal.dark); } // root flare
    seg(x, base, -Math.PI / 2 + (r() - 0.5) * 0.3, h * (o.trunk || 0.42), w, o.depth || 4);
  }

  S.ashen = () => {
    const sky = grad([[0, '#141013'], [0.28, '#221a1d'], [0.5, '#3a2527'], [0.68, '#58322f'], [0.82, '#7a4a3e'], [0.92, '#8e6052'], [1, '#93756a']]);
    // the blood-red sun, low and swollen, veiled by bands of smoke
    const SX = 292, SY = 182, SR = 31, sm = fbm(141, 160, 4, 3.2);
    halo(sky, SX, SY, SR, SR + 90, '#9a2c26', 0.5, 2.2); halo(sky, SX, SY, SR, SR + 26, '#c8463a', 0.45, 1.4);
    ell(sky, SX, SY, SR, SR, (x, y, u, v) => tone(['#8e1a20', '#ac2426', '#c83430', '#dc5440', '#ee7c58'], clamp(0.82 - v * 0.28 - (u * u + v * v) * 0.55), x, y));
    const smg = grid2(sm, 30, 306);
    for (let y = 30; y < 300; y++) for (let x = 0; x < BW; x++) {
      const v = smg(x, y) - 0.47 - Math.abs(y - 175) / 700; if (v <= 0) continue;
      const near = clamp(1 - Math.hypot(x - SX, (y - SY) * 1.6) / 160), lip = smg(x, y + 4) - 0.47 - Math.abs(y + 4 - 175) / 700 <= 0;
      L(sky, x, y, lip && near > 0.1 ? mix('#5a2a2a', '#c4503c', near) : mix('#1c1416', '#3e2224', near), Math.min(1, v * 9) * 0.92, 4);
    }
    // columns of smoke from distant fires, leaning with the wind and spreading as they rise
    for (const [px, top, lean] of [[86, 96, 46], [512, 124, 34]]) {
      for (let y = top; y < 250; y++) {
        const t = (250 - y) / (250 - top), cx = px + t * t * lean + Math.sin(y / 13) * 1.5 * t, w = 2.5 + t * 12 + t * t * 20;
        for (let x = Math.floor(cx - w * 1.6); x <= cx + w * 1.6; x++) {
          const d = Math.abs(x - cx) / w + (sm(x * 1.7 + px, y * 2.4) - 0.5) * 1.3; if (d > 1) continue;
          L(sky, x, y, t < 0.12 ? '#6a3a32' : x < cx - w * 0.25 ? '#5a4442' : '#3a2c2c', (1 - d) * (1 - t * 0.75) * 1.3, 4);
        }
      }
      for (let k = -4; k <= 4; k++) L(sky, px + k, 250, '#ff7a3a', 1 - Math.abs(k) / 5, 3);
    }

    // far: broken ranges, and on the highest of them the Demon Lord's citadel
    const far = mk(), ff = ridge(142, 1, [1, 2, 3, 5, 8, 13]);
    land(far, (x) => 226 - Math.pow(Math.abs(ff(x + 40)), 0.9) * 46 - ff(x * 3) * 5, { edge: '#7a5852', light: '#6a4c4a', mid: '#5a4244', dark: '#4e3a3e', haze: '#86685e' }, { haze: [214, 256, 0.85], lit: 30 });
    {
      const X = 452, Y = 206, cd = '#3a2a30', cl = '#4e3a3e';
      const spire = (x, w, h) => { poly(far, [[x - w, Y], [x - w, Y - h], [x, Y - h - w * 2.6], [x + w, Y - h], [x + w, Y]], (px) => (px < x - w + 1 ? cl : cd)); };
      for (const [dx, w, h] of [[-26, 3, 20], [-16, 4, 30], [-5, 5, 46], [6, 4, 38], [16, 3, 26], [25, 2, 16]]) spire(X + dx, w, h);
      rect(far, X - 30, Y - 12, 61, 13, cd); for (let k = -30; k < 31; k += 4) rect(far, X + k, Y - 14, 2, 2, cd);
      for (const [dx, dy] of [[-5, -38], [6, -30], [-16, -22], [-2, -16], [10, -9]]) { P(far, X + dx, Y + dy, '#ff5a3a'); P(far, X + dx, Y + dy + 1, '#c8322a'); }
      halo(far, X, Y - 50, 2, 16, '#c8322a', 0.5);
    }
    // mid: ash dunes and a drowned dead wood
    const mid = mk(), mf = ridge(143, 1, [1, 2, 3, 5]);
    const gy = (x) => 262 - mf(x) * 10 - Math.max(0, mf(x * 2 + 77)) * 8;
    const TP = { light: '#5e4e50', mid: '#44383c', dark: '#362c30' };
    for (let i = 0; i < 13; i++) { const x = Math.floor(i * 49.2 + hash(i * 7) * 24), s = hash(i * 13); deadTree(mid, x, Math.round(gy(wx(x))) + 3, 34 + s * 44, 1.6 + s * 1.4, TP, 400 + i, { depth: 3, trunk: 0.4 }); }
    land(mid, gy, { edge: '#a08e8a', light: '#7c6c6a', mid: '#665858', dark: '#584c4e', haze: '#6e6062' }, { lit: 50, haze: [270, 320, 0.6], tex: (x, y, d) => (d > 1 && hash((x >> 2) * 17 + y * 3) < 0.05 ? '#5a4e50' : 0) });
    for (const [x, len] of [[150, 38], [420, 30]]) { const y = Math.round(gy(x)) + 1; rect(mid, x, y - 4, len, 4, (px, py, i, j) => (i === len - 1 ? '#2e2628' : j === 0 ? '#5e4e50' : j === 3 ? '#362c30' : '#44383c')); ell(mid, x + len, y - 2, 2, 2, '#2e2628'); }
    // near: charred hills, great black trees with a red rim from the sun, embers in the cracks
    const near = mk(), nf = ridge(144, 1, [2, 3, 5, 9]);
    const NH = land(near, (x) => 292 - nf(x) * 8 - Math.pow(Math.max(0, nf(x * 2 + 19)), 2) * 18, { edge: '#5a3a36', light: '#3a2c2e', mid: '#2a2124', dark: '#20191c' }, { lit: 40,
      tex: (x, y, d) => (d > 3 && hash(x * 7 + y * 131) < 0.006 ? '#ff6a2a' : d > 2 && hash((x >> 1) * 5 + (y >> 1) * 77) < 0.04 ? '#20191c' : 0) });
    const NP = { light: '#3a2c2e', mid: '#241c1f', dark: '#1a1416', rim: '#5e302c' };
    for (const [x, h, w] of [[40, 150, 4.5], [214, 112, 3.6], [336, 170, 5], [512, 132, 4]]) deadTree(near, x, Math.round(NH[x]) + 4, h, w, NP, x * 3 + 1, { depth: 4, trunk: 0.44, gnarl: 1.2 });
    for (let i = 0; i < 9; i++) { const x = Math.floor(i * 71 + 30 + hash(i) * 20), y = Math.round(NH[wx(x)]) + 2, h = 6 + Math.floor(hash(i * 9) * 10); rect(near, x, y - h, 4, h + 2, (px, py, a, b) => (b === 0 && a > 1 ? 0 : a === 0 ? '#3a2c2e' : '#1e1719')); P(near, x + 1, y - h, '#ff6a2a'); } // stumps, some still smouldering
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.15 }, { B: near, f: 0.46, yf: 0.3 }], particles: 'ash' };
  };

  // a rock stack rising out of mist: rough flanks, strata, cracks, lit from the left
  function stack(B, cx, top, w, pal, hz) {
    const jg = ridge(cx * 7 + 3, 1, [11, 23, 41]), cr = ridge(cx * 3 + 1, 1, [5, 9]);
    for (let y = top; y < BH; y++) {
      const d = y - top, ww = w * (0.82 + 0.18 * Math.min(1, d / 50)) + jg(y * 3) * 2.6 - (d < 4 ? (4 - d) * 0.8 : 0);
      for (let k = Math.round(-ww); k <= Math.round(ww); k++) {
        const u = k / ww; let c = d < 2 ? pal.edge : u < -0.6 ? pal.light : u > 0.5 ? pal.dark : pal.mid;
        if (d > 3 && (y + Math.round(cr(k * 4) * 4)) % 17 === 0 && Math.abs(u) < 0.95) c = pal.dark;                                    // strata
        else if (d > 6 && Math.abs(k - Math.round(cr(y * 2) * w * 0.4)) < 1 && hash(Math.floor(y / 9) + cx) < 0.6) c = pal.dark;        // a crack
        else if (d > 2 && d < 5 && u < 0.3) c = pal.light;
        if (hz && ((y - hz[0]) / (hz[1] - hz[0])) * hz[2] > th(cx + k, y)) c = pal.haze;
        P(B, cx + k, y, c);
      }
    }
  }
  // the skeleton of something vast, laid across a gap: vertebrae for a deck, ribs hanging beneath
  function skeleton(B, x0, x1, y0, sag, s, ramp) {
    const sy = (x) => y0 + Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * sag, sp = Math.round(17 * s);
    const bl = (x, y, l) => tone(ramp, clamp(l), x, y);
    for (let x = x0 + sp; x <= x1 - sp * 0.5; x += sp) {
      const t = (x - x0) / (x1 - x0), len = Math.round((22 + Math.pow(Math.sin(t * Math.PI), 0.6) * 88) * s), tot = 2.1 + t * 0.4;
      limb(B, x + 2 * s, sy(x) + 3 * s, Math.PI / 2 - 0.62, len, 2.6 * s + 0.6, (q) => (tot / len) * (0.3 + q * 1.4), { light: ramp[3], mid: ramp[2], dark: ramp[0] }, { tip: 0.6, taper: 0.7 });
    }
    for (let x = x0; x <= x1; x++) {
      const i = (x - x0) % sp, y = Math.round(sy(x)), hh = Math.round(5 * s), t = (x - x0) / (x1 - x0);
      if (i < Math.max(1, Math.round(2 * s))) continue;
      const end = i < 3 * s || i > sp - 2 * s;
      for (let k = -hh; k <= hh; k++) P(B, x, y + k, bl(x, y + k, 0.62 - (k / hh) * 0.4 - (end ? 0.18 : 0) + (k === -hh ? 0.2 : 0)));
      const sh = Math.round((7 + Math.sin(t * Math.PI) * 7) * s);                                                                  // dorsal spines raked back
      if (i > sp * 0.3 && i < sp * 0.6) for (let k = 1; k < sh; k++) P(B, x + Math.round(k * 0.45), y - hh - k, bl(x, y - k, i < sp * 0.45 ? 0.75 : 0.35));
    }
  }

  S.bone = () => {
    const sky = grad([[0, '#0c0618'], [0.25, '#1a0e36'], [0.45, '#311852'], [0.6, '#4e2470'], [0.7, '#703284'], [0.76, '#84428c'], [0.84, '#5a2a70'], [0.93, '#2c1444'], [1, '#160a26']]);
    stars(sky, 140, 151, 0, 190, ['#ffffff', '#e0c8ff', '#a890d8']);
    // a sickly moon hanging over the chasm, crossed by thin violet cloud
    planet(sky, 132, 112, 17, ['#3a4a3e', '#6a8a6a', '#9ab894', '#cce0b8', '#eef8dc'], { lx: -0.7, ly: -0.2, surf: (x, y, u, v) => (Math.hypot(u - 0.3, v + 0.2) < 0.22 || Math.hypot(u + 0.1, v - 0.4) < 0.16 ? '#8aa884' : 0) });
    halo(sky, 132, 112, 17, 44, '#7a9a7a', 0.3, 2);
    const cs = grid2(fbm(152, 160, 4, 6), 60, 234);
    for (let y = 60; y < 230; y++) for (let x = 0; x < BW; x++) { const v = cs(x, y) - 0.55; if (v > 0) L(sky, x, y, cs(x, y + 3) - 0.55 <= 0 ? '#a8649c' : '#3a1c5a', Math.min(1, v * 10) * 0.8, 4); }
    // far: stone stacks rising out of the abyss, and another skeleton bridging two of them
    const far = mk(), MIST = '#58296e';
    const FP = { edge: '#8a5a9a', light: '#6a4284', mid: '#563474', dark: '#482a66', haze: MIST };
    for (const [x, t, w] of [[30, 200, 15], [176, 184, 21], [300, 206, 12], [430, 176, 18], [560, 194, 14]]) stack(far, x, t, w, FP, [t + 8, t + 80, 1]);
    skeleton(far, 448, 548, 182, 7, 0.42, ['#4e3268', '#5e3e78', '#74548a', '#8c6c9c', '#a284ae']);
    skeleton(far, 190, 286, 188, 6, 0.36, ['#4e3268', '#5e3e78', '#74548a', '#8c6c9c', '#a284ae']);
    // mid: the great ribcage bridge between two bluffs; its horned skull rests on the left one
    const mid = mk(), MP = { edge: '#9a6aa6', light: '#6a4486', mid: '#4c2c6a', dark: '#3a2056', haze: '#3a1c56' };
    stack(mid, 66, 224, 42, MP, [236, 330, 1.1]); stack(mid, 440, 232, 34, MP, [246, 330, 1.1]); stack(mid, 606, 214, 20, MP, [228, 330, 1.1]);
    const BN = ['#3a2454', '#543c6e', '#725a88', '#927c9e', '#b4a0b6'];
    const bl = (x, y, l) => tone(BN, clamp(l), x, y);
    skeleton(mid, 102, 418, 212, 18, 1, BN);
    {
      const X = 70, Y = 206; // the skull, snout to the left, jaw hanging open
      const hp = { light: BN[4], mid: BN[2], dark: BN[0] };
      limb(mid, X + 18, Y - 8, -0.55, 44, 4.6, (q) => -0.03 - q * 0.05, hp, { tip: 0.6, taper: 0.9 });                                          // swept-back horn
      poly(mid, [[X + 4, Y + 9], [X - 38, Y + 9], [X - 40, Y + 13], [X - 32, Y + 18], [X + 10, Y + 18], [X + 18, Y + 12]], (px, py) => bl(px, py, py < Y + 12 ? 0.55 : 0.28)); // lower jaw
      for (let k = 0; k < 6; k++) poly(mid, [[X - 34 + k * 6, Y + 10], [X - 32 + k * 6, Y + 5], [X - 30 + k * 6, Y + 10]], BN[3]);                        // its teeth
      ell(mid, X + 8, Y - 2, 22, 15, (px, py, u, v) => (v > 0.6 ? 0 : bl(px, py, 0.62 - u * 0.2 - v * 0.6)));                                     // cranium
      poly(mid, [[X - 8, Y - 11], [X - 42, Y - 3], [X - 44, Y + 2], [X - 40, Y + 6], [X - 6, Y + 6]], (px, py) => bl(px, py, 0.66 - (py - Y + 11) / 17 * 0.6)); // snout
      for (let k = 0; k < 7; k++) poly(mid, [[X - 40 + k * 5, Y + 5], [X - 38 + k * 5, Y + 10], [X - 36 + k * 5, Y + 5]], BN[4]);
      ell(mid, X - 4, Y - 4, 6, 4.5, (px, py, u, v) => (u * u + v * v < 0.16 ? '#b8e890' : '#160a26'));                                          // eye socket, a cold light deep inside
      line(mid, X - 12, Y - 10, X + 2, Y - 9, BN[4], 1); line(mid, X - 12, Y - 9, X + 2, Y - 8, BN[1], 1);                                        // brow ridge
      ell(mid, X - 40, Y - 1, 2, 1.5, '#1e0e34');
      halo(mid, X - 4, Y - 4, 1, 9, '#88c070', 0.35);
      limb(mid, X + 4, Y - 14, -1.05, 34, 3.4, (q) => -0.02 - q * 0.06, hp, { tip: 0.5, taper: 0.9 });
    }
    // near: black crags at the chasm's lip, broken ribs jutting up
    const near = mk(), nf = ridge(154, 1, [2, 3, 5, 8, 13]);
    const NH = land(near, (x) => 298 - Math.pow(Math.max(0, nf(x)), 1.6) * 34 - Math.abs(nf(x * 5)) * 6, { edge: '#5a3a74', light: '#2e1c44', mid: '#1e1230', dark: '#160c26' }, { lit: 30 });
    for (const [x, len, a, w] of [[180, 120, -Math.PI / 2 + 0.5, 6], [196, 80, -Math.PI / 2 + 0.6, 4], [520, 96, -Math.PI / 2 - 0.45, 5]]) limb(near, x, Math.round(NH[x]) + 8, a, len, w, (q) => (a > -Math.PI / 2 ? -1 : 1) * (0.006 + q * 0.014), { light: '#5a4870', mid: '#36284a', dark: '#22182f' }, { tip: 0.8, taper: 0.8 });
    return { sky, layers: [{ B: far, f: 0.07, yf: 0.06 }, { B: mid, f: 0.2, yf: 0.15 }, { B: near, f: 0.46, yf: 0.3 }], particles: 'dust' };
  };

  // a black glass spire in flat facets with hard violet edge lights
  function spike(B, x, base, w, h, lean, pal) {
    const tx = x + lean, ty = base - h, rx = x + w * 0.18;
    poly(B, [[x - w, base], [tx, ty], [rx, base]], (px, py) => (((px - x) * 2 + (py - base)) % 29 === 0 ? pal.sheen : (py - ty) / h < 0.25 && th(px, py) < 0.5 ? pal.sheen : pal.lit));
    poly(B, [[rx, base], [tx, ty], [x + w, base]], (px, py) => (th(px, py) < 0.18 && py > ty + h * 0.5 ? pal.mid : pal.dark));
    line(B, x - w, base, tx, ty, pal.edge); line(B, rx, base, tx, ty, pal.mid); P(B, tx, ty, pal.glint); P(B, tx, ty + 1, pal.glint);
  }

  S.obsidian = () => {
    const sky = grad([[0, '#050309'], [0.35, '#0c0716'], [0.6, '#1a0e2c'], [0.78, '#2c1446'], [0.9, '#40205c'], [1, '#4c2a66']]);
    stars(sky, 110, 161, 0, 200, ['#ffffff', '#c8a8ff', '#8a6ad0']);
    // a black sun in eclipse: a thin white ring, a violet corona and long fine streamers
    const EX = 300, EY = 128, ER = 20, str = ridge(162, 1, [5, 7, 11, 13, 19, 23]);
    for (let y = EY - 110; y < EY + 110; y++) for (let x = EX - 150; x < EX + 150; x++) {
      const dx = x - EX, dy = y - EY, d = Math.hypot(dx, dy); if (d < ER) continue;
      const a = Math.atan2(dy, dx), s = Math.pow(Math.abs(str((a / TAU + 0.5) * BW)), 2.2), reach = 12 + s * 130 * (Math.abs(Math.sin(a)) < 0.5 ? 1 : 0.55);
      const v = Math.pow(clamp(1 - (d - ER) / reach), 2.6) * 0.85 + Math.pow(clamp(1 - (d - ER) / 10), 2) * 0.5;
      if (v > 0.02) L(sky, x, y, v > 0.6 ? '#e8d0ff' : v > 0.3 ? '#a070e0' : '#5a2c94', Math.min(1, v * 1.3), 5);
    }
    ell(sky, EX, EY, ER + 1, ER + 1, (x, y, u, v) => (u * u + v * v > 0.84 ? (u + v < 0 ? '#ffffff' : '#e8d8ff') : '#05020a'));
    const SP = (k) => ({ lit: mix('#3c2a5c', '#4c2a66', k), sheen: mix('#6a54a0', '#4c2a66', k), mid: mix('#2a1c44', '#4c2a66', k), dark: mix('#1a1030', '#4c2a66', k), edge: mix('#a888e0', '#4c2a66', k), glint: mix('#f0e0ff', '#4c2a66', k) });
    // far: a forest of glass spires on the horizon, in clumps
    const far = mk(), r = J.rng(163), fp = SP(0.55);
    for (let c = 0; c < 9; c++) { const cx = c * 71 + r() * 30, n = 3 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const h = 16 + r() * r() * 96 * (i === 0 ? 1 : 0.6), w = 3 + h * 0.11; spike(far, Math.floor(cx + (r() - 0.5) * 30), 262, w, h, (r() - 0.5) * h * 0.3, fp); } }
    for (let x = 0; x < BW; x++) for (let y = 256; y < BH; y++) P(far, x, y, y === 256 ? fp.edge : fp.dark);
    fog(far, 190, 262, '#4c2a66', 0, 0.6, true);
    // mid: the labyrinth: walls of polished black glass at two depths, crystal growing along their
    // tops, blocks returning into the distance at their ends, pointed gateways onto darkness
    const mid = mk();
    const band = (ramp, v, x, y) => ramp[clamp(Math.floor(v * (ramp.length - 1) + 0.5 + (th(x, y) - 0.5) * 0.4), 0, ramp.length - 1)]; // crisp bands, narrow dithered seams
    const wall = (y0, segs, P0, refl) => {
      const R = [P0.base, P0.r1, P0.r2, P0.r3];
      for (const [x0, x1, gate] of segs) {
        const ret = 9, gx = (x0 + x1) / 2, gw = 9, gt = y0 + 30, sh = hash(x0 * 3) * 60;
        for (let y = y0; y < BH; y++) for (let x = x0; x < x1 + ret; x++) {
          const dt = y - y0;
          if (x >= x1) { // the return face, running back into depth
            const q = x - x1, yt = y0 + Math.round(q * 0.55); if (y < yt) continue;
            P(mid, x, y, y === yt ? P0.r2 : q === ret - 1 ? P0.base : y < yt + 4 ? P0.r1 : P0.side); continue;
          }
          if (gate && Math.abs(x - gx) <= gw && y > gt - 18) { // gothic opening
            const ax = Math.abs(x - gx), inside = y >= gt ? ax <= gw - 1 : Math.hypot(ax + gw - 1, y - gt) <= (gw - 1) * 2 && Math.hypot(ax - gw + 1, y - gt) <= (gw - 1) * 2;
            if (inside) { P(mid, x, y, y > BH - 40 && th(x, y) < (y - BH + 40) / 60 ? '#2a1846' : '#06030c'); continue; }
            const ins2 = y >= gt ? ax <= gw + 1 : Math.hypot(ax + gw + 1, y - gt) <= (gw + 1) * 2 && Math.hypot(ax - gw - 1, y - gt) <= (gw + 1) * 2;
            if (ins2) { P(mid, x, y, x < gx ? P0.edge : P0.r1); continue; }
          }
          let c;
          if (dt === 0) c = P0.edge; else if (x === x0) c = P0.edge; else if (x === x0 + 1) c = P0.r2;
          else {
            c = band(R, clamp(1 - dt / refl) * 0.98 + (x - x0 < 12 ? 0.12 : 0), x, y);                        // the violet sky mirrored near the top
            const g = ((x - x0 + sh) - dt * 0.7) % 96;                                                         // a broad glass sheen, then a thin one
            if ((g >= 0 && g < 7) || (g >= 11 && g < 13)) c = R[Math.min(3, R.indexOf(c) + 1)];
          }
          P(mid, x, y, c);
        }
        for (let x = x0 + 3; x < x1 - 2; x += 4 + Math.floor(hash(x * 7) * 9)) { if (gate && Math.abs(x - gx) < gw + 6) continue; const h = 3 + hash(x * 13 + y0) * hash(x) * 22; spike(mid, x, y0 + 1, 2 + h * 0.18, h, (hash(x * 5) - 0.5) * h * 0.5, P0.sp); }
        if (gate) spike(mid, Math.round(gx), y0 + 1, 6, 26, 0, P0.sp);
      }
    };
    const WB = { base: '#1c1232', r1: '#271a42', r2: '#34245a', r3: '#4a3878', side: '#140c26', edge: '#8a6cc4', sp: SP(0.4) };
    const WF = { base: '#0e0a1a', r1: '#181028', r2: '#251a40', r3: '#3a2c64', side: '#08060f', edge: '#9a7ad8', sp: SP(0.12) };
    wall(186, [[0, 70, 0], [104, 214, 1], [250, 300, 0], [336, 452, 1], [490, 560, 0], [594, 632, 0]], WB, 46);
    fog(mid, 200, 320, '#2c1446', 0.15, 0.5, true);
    wall(230, [[20, 150, 1], [186, 262, 0], [300, 384, 0], [420, 546, 1], [580, 616, 0]], WF, 40);
    fog(mid, 266, 320, '#1a0e2c', 0, 0.45, true);
    // near: shards bursting from the floor
    const near = mk(), np = { lit: '#22183a', sheen: '#4a3a78', mid: '#160f28', dark: '#0c0818', edge: '#8a6ad0', glint: '#e8d8ff' };
    for (let i = 0; i < 14; i++) { const x = Math.floor(i * 46 + r() * 30), h = 24 + r() * r() * 110, w = 6 + h * 0.16; spike(near, x, 312, w, h, (r() - 0.5) * h * 0.7, np); }
    const nr = ridge(164, 1, [3, 5, 9]);
    land(near, (x) => 300 - nr(x) * 3, { edge: '#6a4ab0', light: '#1c1430', mid: '#100a1e', dark: '#0a0614' }, { lit: 20 });
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.15 }, { B: near, f: 0.46, yf: 0.3 }], particles: 'sparkle' };
  };

  // round arch on two piers, lit from the left
  function arch(B, x, base, w, h, t, pal) {
    const R = w / 2, cx = x + R, sy = base - h + R;
    for (let y = base - h; y <= base; y++) for (let k = 0; k <= w; k++) {
      const px = x + k, dx = px - cx, dy = y - sy;
      if (y < sy) { const d = Math.hypot(dx, dy); if (d > R || d < R - t) continue; } else if (k >= t && k <= w - t) continue;
      const lit = y < sy ? -dx / R * 0.5 - dy / R * 0.6 : k < t ? (k < 2 ? 1 : 0.4) : (k > w - 2 ? -0.5 : 0);
      P(B, px, y, lit > 0.5 ? pal.hi : lit > 0.1 ? pal.light : lit < -0.3 ? pal.dark : pal.mid);
    }
  }
  // a run of steps floating in the void; dir = 1 climbs to the right; inv draws it upside down
  function stairs(B, x, y, n, sw, sh, dir, pal, inv) {
    for (let i = 0; i < n; i++) for (let k = 0; k < sw; k++) {
      const px = x + (i * sw + k) * dir, top = -(i + 1) * sh, bot = -(i * sh) + sh + 3 - (k / sw) * sh;
      for (let j = top; j <= bot; j++) {
        const c = j === top ? pal.hi : j < top + 2 ? pal.light : bot - j < 2 ? pal.dark : (k === 0 && dir > 0) || (k === sw - 1 && dir < 0) ? pal.light : pal.mid;
        P(B, px, inv ? y - j : y + j, c);
      }
    }
  }
  // a floating sliver of mirror: a pale slice of the sky, bright edge on the lit side
  function shard(B, pts, ramp, edge) {
    let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    poly(B, pts, (x, y) => tone(ramp, clamp(1 - ((y - y0) / (y1 - y0 + 1)) * 0.8 + ((x + y) % 9 === 0 ? 0.25 : 0)), x, y));
    line(B, pts[0][0], pts[0][1], pts[1][0], pts[1][1], edge);
  }

  S.echo = () => {
    const HZ = 236;
    const sky = grad([[0, '#0a0a1e'], [0.3, '#17163a'], [0.52, '#2a2658'], [0.66, '#433a78'], [0.735, '#6e60a0'], [0.74, '#a89cd0'], [0.75, '#5e5290'], [0.85, '#302a60'], [1, '#141230']]);
    stars(sky, 90, 171, 0, 200, ['#ffffff', '#c0d8ff', '#a8a0e0']);
    // echoes: rings spreading from one bright point in the void
    for (const [rad, a] of [[26, 0.9], [44, 0.7], [66, 0.55], [92, 0.42], [122, 0.3], [156, 0.2]]) for (let i = 0; i < rad * 7; i++) {
      const ang = (i / (rad * 7)) * TAU, x = 300 + Math.cos(ang) * rad, y = 140 + Math.sin(ang) * rad * 0.92; if (y > HZ - 2) continue;
      L(sky, x, y, '#b8d0ff', a * (0.6 + 0.4 * Math.sin(ang * 3 + rad)), 4);
    }
    ell(sky, 300, 140, 7, 7, (x, y, u, v) => (u * u + v * v > 0.5 ? '#c8d8ff' : '#ffffff')); halo(sky, 300, 140, 7, 20, '#a0b8ff', 0.6);
    // far: endless arcades standing on the mirror plane, and their reflections
    const far = mk();
    const fade = (p, k) => { const o = {}; for (const n in p) o[n] = mix(p[n], '#5a4e8c', k); return o; };
    const AP = { hi: '#c8bce4', light: '#a498c8', mid: '#8478b0', dark: '#665a98' };
    const arcade = (P0, w, h, t, pal) => {
      for (let x = 0; x < BW; x += P0) arch(far, x, HZ - 1, w, h, t, pal);
      for (let x = 0; x < BW; x++) for (let j = 0; j < 5; j++) P(far, x, HZ - h - 5 + j, j === 0 ? pal.hi : j === 4 ? pal.dark : pal.mid);  // entablature
      for (let x = 0; x < BW; x++) P(far, x, HZ - 1, pal.light);
    };
    arcade(20, 20, 28, 3, fade(AP, 0.65));
    arcade(64, 64, 74, 7, fade(AP, 0.46));
    for (let x = 0; x < BW; x += 64) for (let y = HZ - 84; y < HZ - 79; y++) for (let k = 26; k < 38; k++) P(far, x + k, y, y === HZ - 84 ? '#a89cd0' : '#6e62a0'); // blocks along the top
    for (let y = HZ; y < BH; y++) { // reflection: squashed, fading, shivering a little
      const sy = HZ - 1 - (y - HZ) * 1.25, wob = Math.round(Math.sin(y * 1.3) * 0.7);
      for (let x = 0; x < BW; x++) { const c = G(far, x + wob, sy); if (c && th(x, y) < 0.85 - (y - HZ) / 140) far.d[y * BW + x] = mix(c, '#3a3270', 0.5 + (y - HZ) / 160); }
    }
    // mid: floating stairs that lead nowhere and an arch adrift on its slab, all well above the
    // horizon and hazed into the void (no lit top edges, so none of it reads as a ledge)
    const mid = mk(), SP = { hi: '#8278b0', light: '#7a70aa', mid: '#625a96', dark: '#4e4882' }, PA = { hi: '#887eb6', light: '#7e74ae', mid: '#665e9a', dark: '#524a86' };
    const slab = (x, y, w) => { rect(mid, x, y, w, 5, (px, py, i, j) => (j === 4 ? '#463e7a' : i < 2 ? '#7e74ae' : '#665e9a')); poly(mid, [[x + 3, y + 5], [x + w - 3, y + 5], [x + w * 0.62, y + 5 + w * 0.3], [x + w * 0.4, y + 5 + w * 0.22]], (px, py) => (py < y + 8 ? '#524a86' : px < x + w * 0.45 ? '#4e4882' : '#463e7a')); };
    arch(mid, 146, 150, 44, 70, 6, PA); slab(136, 150, 64); stairs(mid, 84, 176, 5, 7, 6, 1, SP);
    arch(mid, 452, 118, 34, 52, 5, PA); slab(444, 118, 50);
    stairs(mid, 264, 100, 5, 7, 6, -1, SP, true); stairs(mid, 330, 186, 6, 6, 5, 1, SP); stairs(mid, 566, 166, 4, 7, 6, -1, SP);
    // mirror shards drifting high in the sky. They live in layers pinned to the top of the view
    // (top: true), so in tall rooms they never slide down to the floor line, where a shard would
    // read as a spike; the long slivers lie across the sky, never a point hanging downward
    const sh1 = mk(), MR = ['#4e4888', '#6e6cac', '#8e96cc', '#b0bce0'];
    for (const [x, y, s, a] of [[60, 52, 12, 0.3], [250, 70, 8, -0.5], [396, 34, 11, 1.2], [610, 60, 14, 2.2], [530, 26, 7, 0.8]]) {
      const pts = [0, 2.2, 4.1].map((q, i) => [x + Math.cos(a + q) * s * (i === 1 ? 1.4 : 1), y + Math.sin(a + q) * s * (i === 1 ? 1.4 : 1)]);
      shard(sh1, pts, MR, '#c8d4f0');
    }
    const sh2 = mk(), NR = ['#3a3470', '#4a4282', '#5e5a98', '#7a7cb4'];
    shard(sh2, [[40, 50], [128, 24], [104, 64]], NR, '#9aa4d0');
    shard(sh2, [[360, 70], [470, 54], [430, 86]], NR, '#9aa4d0');
    // near: the mirror plane itself
    const near = mk(), er = ridge(172, 1, [3, 5]);
    land(near, (x) => 300 - er(x) * 2, { edge: '#5a5698', light: '#2a2658', mid: '#1c1a44', dark: '#141230' }, { lit: 20 });
    return { sky, layers: [{ B: far, f: 0.05, yf: 0.04 }, { B: sh1, f: 0.12, top: true, drift: 1.2 }, { B: mid, f: 0.18, yf: 0.14, drift: 1.2 }, { B: sh2, f: 0.3, top: true }, { B: near, f: 0.46, yf: 0.3 }], particles: 'sparkle' };
  };

  // the Demon Lord's sigil: a ring with two great horns and a slit eye
  function sigil(B, cx, cy, s, c, cd) {
    for (let y = -s; y <= s; y++) for (let x = -s; x <= s; x++) { const d = Math.hypot(x, y); if (d <= s && d > s * 0.62) P(B, cx + x, cy + y, y > s * 0.3 && x > 0 ? cd : c); }
    for (const sg of [-1, 1]) for (let i = 0; i < s * 2.2; i++) { const t = i / (s * 2.2), x = cx + sg * (s * 0.55 + Math.sin(t * 2.2) * s * 0.75), y = cy - s * 0.6 - t * s * 1.5, w = Math.max(0, Math.round((1 - t) * 1.6)); for (let k = -w; k <= w; k++) P(B, x + k, y, sg > 0 && k === w ? cd : c); }
    ell(B, cx, cy, Math.max(1, s * 0.16), s * 0.42, c);
  }

  S.throne = () => {
    const sky = grad([[0, '#070306'], [0.35, '#12060c'], [0.6, '#200a10'], [0.78, '#3a0e10'], [0.9, '#6a1c12'], [1, '#a03c14']]);
    // far: the back wall of the hall, pierced by tall windows of burning glass
    const far = mk();
    const GL = ['#6a1424', '#8a1c2a', '#4a1c5e', '#a8501e', '#74286a', '#9a1e24'];
    const wins = [[40, 56, 30, 134], [200, 36, 38, 160], [360, 56, 30, 134], [520, 36, 38, 160]].map(([cx, y0, W, H]) => ({ cx, y0, W, H }));
    const inWin = (w, dx, y, pad) => { const h2 = w.W / 2 + pad; if (Math.abs(dx) > h2 || y > w.y0 + w.H + pad) return false; return y >= w.y0 || (Math.hypot(Math.abs(dx) + h2, y - w.y0) <= h2 * 2 && Math.hypot(Math.abs(dx) - h2, y - w.y0) <= h2 * 2); };
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      let c = 0;
      for (const w of wins) {
        const dx = x - w.cx; if (Math.abs(dx) > w.W / 2 + 4) continue;
        if (inWin(w, dx, y, 0)) {
          const lx = dx + 100, ly = y - w.y0 + 200, lead = lx % 6 === 0 || ly % 11 === 0 || dx === 0;
          const md = Math.hypot(dx, y - (w.y0 + w.H * 0.4)), med = md < w.W * 0.4;
          if (med) c = md > w.W * 0.4 - 1.5 ? '#1a080c' : md > w.W * 0.4 - 3 ? '#e0a050' : '#4a1018';
          else if (lead) c = '#1a080c';
          else { const h = hash(Math.floor(lx / 6) * 31 + Math.floor(ly / 11) * 7 + w.cx); c = GL[Math.floor(h * GL.length)]; if (th(x, y) < 0.3 && y - w.y0 < w.H * 0.28) c = mix(c, '#ffc890', 0.3); }
        } else if (inWin(w, dx, y, 4)) c = dx < 0 ? '#4a2228' : dx > w.W / 2 ? '#1e0c12' : '#2e141a';           // deep splayed reveal
        if (c) break;
      }
      if (!c) { // dressed stone, darkening upward into the vaults, warming toward the lava glow below
        const row = Math.floor(y / 10), bx = (x + (row & 1) * 12) % 24, joint = y % 10 === 0 || bx === 0;
        const v = 0.42 + (hash(row * 53 + Math.floor((x + (row & 1) * 12) / 24)) - 0.5) * 0.3 - (y < 120 ? (120 - y) / 220 : 0);
        c = tone(['#100608', '#1a0a0e', '#241014', '#30161a'], clamp(v), x, y);
        if (joint) c = '#0c0406'; else if (y % 10 === 1 || bx === 1) c = mix(c, '#3a1c20', 0.5);
        if (y > 190) c = mix(c, '#8a2a12', ((y - 190) / 130) * 0.55);
      }
      far.d[y * BW + x] = K(c);
    }
    for (const w of wins) { halo(far, w.cx, w.y0 + w.H * 0.55, w.W * 0.5, w.W * 1.5, '#7a2030', 0.22, 1.5, 0.45); sigil(far, w.cx, Math.round(w.y0 + w.H * 0.4) + 2, Math.round(w.W * 0.2), '#ffd080', '#a85a18'); rect(far, w.cx - w.W / 2 - 5, w.y0 + w.H + 4, w.W + 10, 3, (px, py, i, j) => (j === 0 ? '#5a2a26' : '#1a080c')); }
    for (let x = 0; x < BW; x++) { // the gallery rail, and the glow of the lava far below it
      for (let y = 236; y < 242; y++) P(far, x, y, y === 236 ? '#8a4428' : y < 239 ? '#3a1612' : '#1a0806');
      if (x % 12 < 4) for (let y = 242; y < 258; y++) P(far, x, y, x % 12 === 0 ? '#8a4428' : x % 12 === 3 ? '#1a0806' : '#3a1612');
      for (let y = 258; y < 262; y++) P(far, x, y, y === 258 ? '#8a4428' : '#1a0806');
      for (let y = 262; y < BH; y++) { const t = (y - 262) / 58; P(far, x, y, tone(['#3a0e0c', '#5a160e', '#7a2410', '#a03a16', '#c0561c'], clamp(t * 1.05 + (hash(x >> 3) - 0.5) * 0.25), x, y)); }
      for (let y = 242; y < 258; y++) if (x % 12 >= 4 && th(x, y) < (y - 242) / 30) P(far, x, y, '#5a160e');
    }
    // mid: two colossal pillars per turn, each hung with a banner of the Demon Lord; vault ribs overhead
    const mid = mk(), PL = ['#0e0508', '#1a0a0e', '#2a1216', '#3c1a1c', '#56261e'];
    const PW = 26;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const cx = ((x + 60) % 320) - 160; let c = 0;                                       // pillars at x = 100 and 420
      const ax = Math.abs(cx);
      if (ax <= PW + 6 && ((y > 30 && y < 48) || y > 296)) {                                // capital and plinth blocks
        const u = cx / (PW + 6); c = tone(PL, clamp(0.7 - u * 0.45 - (y === 47 || y === 297 ? 0.6 : 0) + (y === 31 || y === 298 ? 0.25 : 0)), x, y);
        if (y > 36 && y < 42 && (x & 3) === 0) c = PL[0];
      } else if (ax <= PW) {
        const u = cx / PW, fl = ((cx + 40) % 7) === 0, l = 0.58 - u * 0.42 + (u < -0.88 ? 0.35 : 0) - (fl ? 0.22 : 0);
        c = tone(PL, clamp(l), x, y);
        if (y > 180 && u > 0.2 && ((y - 180) / 140) * (u - 0.2) * 2.6 > th(x, y)) c = y > 250 ? '#a8401c' : '#6a2014';   // lava light licking the shaft
      } else if (y < 34) {                                                                   // the vault: ribs springing from the capitals
        const vx = ax - PW, rad = Math.hypot(vx - 134, y + 100);
        if (rad < 138 && rad > 130) c = rad > 136 ? '#0c0406' : rad > 133 ? '#2e1418' : '#4a2224';
        else if (rad >= 138) c = '#0e0508';
      }
      if (c) mid.d[y * BW + x] = K(c);
    }
    const banner = (x, y, w, h) => {
      rect(mid, x - 4, y - 3, w + 8, 3, (px, py, i, j) => (j === 0 ? '#e0a050' : '#6a3a14')); P(mid, x - 5, y - 2, '#ffd080'); P(mid, x + w + 4, y - 2, '#ffd080');
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const tail = j - (h - w / 2), notch = tail > 0 && Math.abs(i - w / 2 + 0.5) < tail; if (notch) continue;
        const fold = Math.sin((i / w) * Math.PI * 3 + 0.6), edge = i === 0 || i === w - 1 || (tail > -1 && Math.abs(Math.abs(i - w / 2 + 0.5) - tail) < 1.2);
        const c = edge ? (i >= w / 2 ? '#7a4a14' : '#d09040') : i === 2 || i === w - 3 ? '#4a0c16' : tone(['#3a0812', '#5a101c', '#7a1a24', '#94282e'], clamp(0.5 + fold * 0.32 - (j / h) * 0.25), x + i, y + j);
        P(mid, x + i, y + j, c);
      }
      sigil(mid, x + w / 2 - 0.5, y + 36, 8, '#e0a050', '#7a4a14');
      for (let j = 0; j < 4; j++) { P(mid, x + w / 2 - 0.5, y + h - 2 + j + 2, '#d09040'); }
    };
    for (const X of [100, 420]) banner(X - 17, 54, 34, 140);
    // near: one huge pillar in shadow, rimmed by the lava below, and chains with braziers
    const near = mk(), NP = ['#060204', '#0e0608', '#180a0c', '#26100e'];
    for (let y = 0; y < BH; y++) for (let k = -34; k <= 34; k++) {
      const u = k / 34, fl = ((k + 40) % 9) === 0; let c = tone(NP, clamp(0.45 - u * 0.4 - (fl ? 0.2 : 0) + (u < -0.9 ? 0.3 : 0)), 300 + k, y);
      if (u > 0.55 && ((y - 120) / 200) * (u - 0.55) * 4 > th(300 + k, y)) c = y > 240 ? '#8a3014' : '#4a160e';
      if (k === 34) c = y > 160 ? '#b04a1a' : '#3a1210';
      P(near, 300 + k, y, c);
    }
    const chain = (x0, len) => { for (let k = 0; k < len; k++) { if (k % 6 < 4) { P(near, x0, k, '#3a2224'); P(near, x0 + 1, k, '#120808'); } else { P(near, x0 - 1, k, '#4a2a2a'); P(near, x0 + 2, k, '#120808'); } } return len; };
    for (const [x0, len] of [[120, 120], [530, 82]]) { // braziers hanging on chains
      const y = chain(x0, len); chain(x0 - 8, len - 4); chain(x0 + 9, len - 4);
      halo(near, x0, y + 1, 4, 30, '#ff7a2a', 0.42, 1.6);
      poly(near, [[x0 - 11, y], [x0 + 12, y], [x0 + 7, y + 9], [x0 - 6, y + 9]], (px, py) => (py === y ? '#8a4a28' : px < x0 - 4 ? '#3a1a14' : '#1a0a08'));
      for (let k = -9; k <= 9; k++) { const fh = 4 + Math.round(Math.abs(Math.sin(k * 1.7)) * 6 * (1 - Math.abs(k) / 11)); for (let j = 1; j <= fh; j++) P(near, x0 + k, y - j, j > fh - 2 ? '#ffd060' : j > fh * 0.5 ? '#ff9a2a' : '#e8501a'); }
    }
    return { sky, layers: [{ B: far, f: 0.08, yf: 0.06 }, { B: mid, f: 0.24, yf: 0, top: true }, { B: near, f: 0.58, yf: 0, top: true }], particles: 'embers' };
  };

  // =====================================================================================
  //  WORLD 1-2 ARENAS: interiors for the boss and fortress rooms (no bgwall needed)
  //  Framing reminder: with the camera on the floor, layer row ~288 meets the floor of a
  //  15-row arena and row ~272 the floor of a 17-row room; the play band is rows ~110-288.
  //  Everything here stays darker than the room's tiles; the only bright notes are the
  //  sky in the windows and small warm lights, all kept above the floor line.
  // =====================================================================================

  // equilateral pointed (gothic) arch: inside test for an opening of width w centred on dx = 0,
  // springing at ys (dy measured from the springing line, negative above it)
  const ogive = (dx, dy, w) => dy >= 0 ? Math.abs(dx) <= w / 2 : Math.hypot(dx + w / 2, dy) <= w && Math.hypot(dx - w / 2, dy) <= w;
  // round (Roman) arch, same convention
  const roundArch = (dx, dy, w) => dy >= 0 ? Math.abs(dx) <= w / 2 : Math.hypot(dx, dy) <= w / 2;
  // dark chain of oval links from (x, y0) down to y1, lit on its left
  function chainV(B, x, y0, y1, pal, link = 6) {
    for (let y = y0; y < y1; y++) {
      const k = (y - y0) % link, side = ((y - y0) / link | 0) % 2;
      if (side === 0) { if (k === 0 || k === link - 1) P(B, x, y, pal[1]); else { P(B, x - 1, y, pal[2]); P(B, x + 1, y, pal[0]); } }
      else { P(B, x, y, k === 0 || k === link - 1 ? pal[0] : pal[1]); }
    }
  }
  // drooping chain between two points (catenary-ish sag), links alternating
  function chainSag(B, x0, y0, x1, y1, sag, pal) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.1);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
      const k = i % 6; P(B, x, y, k < 3 ? pal[1] : pal[0]); if (k === 1) P(B, x, y - 1, pal[2]); if (k === 4) P(B, x, y + 1, pal[0]);
    }
  }

  // King Grumble's throne hall: moonlit lancet windows in an ashlar wall, clustered pillars
  // hung with royal banners, and candle chandeliers hanging from the vault
  S.keep = () => {
    // seen only through the windows: a moonlit night over far peaks and the towers of the keep
    const sky = grad([[0, '#080616'], [0.3, '#121636'], [0.55, '#1e2852'], [0.7, '#2e3c6c'], [0.8, '#4a5a8c'], [0.86, '#5e6c9c'], [1, '#26284a']]);
    stars(sky, 150, 181, 40, 236, ['#ffffff', '#c8d4ff', '#9aa8e0']);
    for (const [cx, cy, r] of [[96, 168, 11], [300, 150, 9], [520, 176, 12]]) { halo(sky, cx, cy, r, r * 3.4, '#8a9ad0', 0.35, 1.6); ell(sky, cx, cy, r, r, (x, y, u, v) => (u * u + v * v > 0.72 ? '#c8d0f0' : u + v < -0.5 ? '#ffffff' : '#eef0ff')); } // the moon, wherever a window frames it
    const pk = ridge(182, 1, [2, 3, 5, 8]);
    land(sky, (x) => 236 - Math.abs(pk(x)) * 34, { edge: '#5a6694', light: '#3e4a7a', mid: '#2e3864', dark: '#262e56', haze: '#3a4878' }, { lit: 30, haze: [220, 260, 0.6] });
    for (let i = 0; i < 9; i++) { const x = i * 71 + 30, h = 18 + (i * 37 % 4) * 7; rect(sky, x, 250 - h, 6 + (i % 2) * 3, h, '#1c2040'); for (let k = 0; k < 4; k++) P(sky, x + k * 2, 250 - h - 1, '#1c2040'); if (i % 3 === 0) P(sky, x + 2, 254 - h + 6, '#e0b060'); }
    // far: the hall's back wall
    const far = mk(), WALL = ['#0c0a16', '#130f22', '#1a152c', '#221b36', '#2a2240'];
    const wins = [50, 210, 370, 530].map((cx) => ({ cx, top: 112, ys: 150, bot: 246, w: 44 }));
    const glass = (w, dx, y) => { // the two lancets and the oculus above them
      if (y > w.bot) return false;
      if (ogive(dx + 10, y - (w.ys + 14), 16) || ogive(dx - 10, y - (w.ys + 14), 16)) return y >= w.ys - 6;
      return Math.hypot(dx, y - (w.ys - 10)) <= 7.5;
    };
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      let c = 0;
      for (const w of wins) {
        const dx = x - w.cx; if (Math.abs(dx) > w.w / 2 + 6) continue;
        const inOuter = ogive(dx, y - w.ys, w.w) && y >= w.top && y <= w.bot, inReveal = ogive(dx, y - w.ys, w.w + 10) && y >= w.top - 6 && y <= w.bot + 6;
        if (inOuter) {
          if (glass(w, dx, y)) {
            const lead = (x + y) % 8 === 0 || (x - y + 800) % 8 === 0 || (y === w.ys + 28 || y === w.ys + 62);
            c = lead ? '#0a0814' : 0;                                                  // leaded panes: the sky shows between
          } else c = tone(['#221d36', '#30294a', '#41385e', '#544a74'], clamp(0.55 - dx / 40 - (y - w.top) / 260), x, y);   // tracery, moonlit from the left
        } else if (inReveal) c = dx < 0 ? '#28203c' : '#100c1a';                           // the deep splay of the reveal
        if (c !== 0 || inOuter) { if (c === 0) c = -1; break; }
      }
      if (c === -1) continue;
      if (!c) { // dressed stone courses, darkening up into the vault
        const row = Math.floor(y / 12), off = (row & 1) * 14, bx = (x + off) % 28, joint = y % 12 === 0 || bx === 0;
        const v = 0.5 + (hash(row * 61 + Math.floor((x + off) / 28)) - 0.5) * 0.35 - (y < 150 ? (150 - y) / 240 : 0) - (y > 252 ? 0.2 : 0);
        c = joint ? '#0a0812' : tone(WALL, clamp(v), x, y);
        if (!joint && (y % 12 === 1 || bx === 1)) c = mix(c, '#2e2846', 0.35);
      }
      far.d[y * BW + x] = K(c);
    }
    for (const w of wins) { // moonlight spilling round each window and slanting down the wall
      halo(far, w.cx, w.ys + 30, w.w * 0.5, w.w * 1.3, '#4a4a80', 0.16, 1.4, 0.55);
      for (let y = w.bot + 7; y < 300; y++) { const t = (y - w.bot) / 60, x0 = w.cx - 14 + t * 22, x1 = w.cx + 14 + t * 30; for (let x = Math.floor(x0); x <= x1; x++) if (G(far, x, y)) L(far, x, y, '#5a5a90', 0.13 * (1 - (y - w.bot) / 60), 3); }
      rect(far, w.cx - w.w / 2 - 6, w.bot + 7, w.w + 12, 3, (px, py, i, j) => (j === 0 ? '#241e36' : '#0e0a16'));   // sill in shadow (no lit edge)
    }
    // mid: clustered pillars carrying the vault, each hung with the King's banner
    const mid = mk(), PL = ['#0c0816', '#151024', '#1e1830', '#28203e', '#342a4c', '#463a62'];
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const cx = ((x + 40) % 320) - 160, ax = Math.abs(cx); let c = 0;                    // pillars at x = 120 and 440
      if (y < 96 && ax < 150) {                                                             // vault ribs springing from the capitals
        const rad = Math.hypot(ax - 150, y + 54);
        if (rad < 156 && rad > 146) c = rad > 154 ? '#08060e' : rad > 150 ? tone(PL, 0.55 - cx / 300, x, y) : PL[1];
        else if (rad >= 156) c = PL[0];
      }
      if (ax <= 22 && y >= 84 && y < 100) {                                                 // capital
        const u = cx / 22; c = tone(PL, clamp(0.75 - u * 0.4 - (y === 99 ? 0.5 : 0) + (y < 86 ? 0.2 : 0)), x, y);
        if (y > 89 && y < 94 && (x & 3) === 0) c = PL[1];
      } else if (ax <= 18 && y >= 100) {                                                    // three shafts bundled together
        const sh = ax < 7 ? cx / 7 : (ax - 12) / 6 * Math.sign(cx), seam = ax === 7 || ax === 8;
        c = seam ? PL[0] : tone(PL, clamp(0.55 - sh * 0.35 - cx / 60 + (cx < -16 ? 0.25 : 0)), x, y);
        if (cx === -18 || (cx === -6 && !seam)) c = '#5a5080';                                // moonlight down the left edges
      }
      if (c) mid.d[y * BW + x] = K(c);
    }
    const banner = (x, y, w, h) => { // purple field, gold border, the crown, a swallowtail
      rect(mid, x - 3, y - 3, w + 6, 3, (px, py, i, j) => (j === 0 ? '#a8843a' : '#4a3418'));
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const tail = j - (h - w / 2), notch = tail > 0 && Math.abs(i - w / 2 + 0.5) < tail; if (notch) continue;
        const fold = Math.sin((i / w) * Math.PI * 2.5 + 0.4), edge = i === 0 || i === w - 1 || (tail > -1 && Math.abs(Math.abs(i - w / 2 + 0.5) - tail) < 1.2);
        P(mid, x + i, y + j, edge ? (i < w / 2 ? '#a8843a' : '#6a4e1e') : i === 2 || i === w - 3 ? '#2a0c2a' : tone(['#2e0c30', '#44143e', '#5c1e4c', '#74305a'], clamp(0.45 + fold * 0.3 - (j / h) * 0.3), x + i, y + j));
      }
      const cx = x + w / 2 - 0.5, cy = y + 30; // the crown
      rect(mid, cx - 7, cy + 2, 15, 3, (px, py, i, j) => (j === 2 ? '#6a4e1e' : '#c09a48'));
      for (const [dx, hh] of [[-7, 6], [-3, 4], [0, 8], [3, 4], [7, 6]]) for (let k = 0; k < hh; k++) { P(mid, cx + dx, cy + 2 - k, k === hh - 1 ? '#e0c070' : '#c09a48'); if (dx > 0) P(mid, cx + dx + 1, cy + 2 - k, '#6a4e1e'); }
      P(mid, cx, cy + 3, '#a02a3a'); P(mid, cx - 4, cy + 3, '#3a4aa0'); P(mid, cx + 4, cy + 3, '#3a4aa0');
    };
    for (const X of [120, 440]) banner(X - 14, 108, 28, 118);
    // top: candle chandeliers on chains from the vault
    const top = mk(), CH = ['#0a0810', '#2a2232', '#5a4a3a'];
    for (const [x0, len] of [[280, 50], [600, 42]]) {
      chainV(top, x0, 0, len, CH);
      const y = len + 8;
      for (const s of [-1, 1]) for (let k = 0; k <= 26; k++) { const t = k / 26; P(top, x0 + s * k, len + t * 8 - Math.sin(t * Math.PI) * 3, '#2a2232'); }   // stays
      for (const [rw, dy, cut] of [[26, 0, 0], [14, -8, 1]]) {                                                                                   // two iron hoops
        for (let k = -rw; k <= rw; k++) { const yy = y + dy + Math.round((k * k) / (rw * 6)); P(top, x0 + k, yy, k < -rw / 3 ? '#7a6040' : k < rw / 3 ? '#4a3a2c' : '#2e2228'); P(top, x0 + k, yy + 1, '#140e14'); if (k % 5 === 0) P(top, x0 + k, yy + 2, '#2e2228'); }
        for (let k = -rw + 2 + cut * 2; k <= rw - 2; k += 8 - cut * 2) {
          const yy = y + dy + Math.round((k * k) / (rw * 6)), cy = yy - 6;
          rect(top, x0 + k - 1, cy, 3, 6, (px) => (px === x0 + k - 1 ? '#f0e4c8' : px === x0 + k ? '#d0c0a0' : '#9a8a72'));                       // candle
          P(top, x0 + k - 1, yy - 1, '#5a4430'); P(top, x0 + k + 1, yy - 1, '#5a4430');                                                           // cup
          halo(top, x0 + k, cy - 3, 1, 11, '#ff9a40', 0.28, 1.5);
          P(top, x0 + k, cy - 1, '#ffc050'); P(top, x0 + k, cy - 2, '#fff2b8'); P(top, x0 + k, cy - 3, '#ffd070'); P(top, x0 + k, cy - 4, '#ff9a30');   // flame
        }
      }
      for (let k = 0; k < 6; k++) P(top, x0, y + 2 + k, k % 2 ? '#2e2228' : '#6a5438');                                                         // finial
    }
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.04 }, { B: mid, f: 0.2, yf: 0.12 }, { B: top, f: 0.3, yf: 0, top: true }], particles: 'dust' };
  };

  // a riveted steel I-beam column, lit from the left, with an optional warm glow from below
  function ibeam(B, x, y0, y1, w, pal, warm) {
    for (let y = y0; y < y1; y++) for (let k = 0; k < w; k++) {
      const flange = k < 3 || k >= w - 3, u = k / (w - 1);
      let c = flange ? (k === 0 ? pal[3] : k < 3 ? pal[2] : k === w - 1 ? pal[0] : pal[1]) : (u < 0.5 ? pal[1] : pal[0]);
      if (!flange && (y % 24 === 4 || y % 24 === 5) && (k === 4 || k === w - 5)) c = y % 24 === 4 ? pal[2] : pal[0];   // rivets
      if (warm && y > warm[0] && (y - warm[0]) / (y1 - warm[0]) * (u + 0.2) > th(x + k, y) * 1.3) c = mix(c, warm[1], 0.35);
      P(B, x + k, y, c);
    }
  }

  // Gear Works: a foundry hall. High gridded windows, distant blast furnaces pouring iron into
  // ladles through the smoke, a steel frame carrying a gantry crane, chains and hooks overhead
  S.foundry = () => {
    const sky = grad([[0, '#0a080c'], [0.3, '#16121a'], [0.55, '#241c22'], [0.72, '#36262a'], [0.86, '#4e3028'], [1, '#6a3a24']]);
    // far: the far wall of the hall with its windows, smelters standing in the smoke in front of
    // it; the whole lower half warms toward the glow of molten iron below the floor (no hard
    // floor line anywhere, so nothing out here reads as a ledge)
    const far = mk(), FW = ['#120e14', '#17121a', '#1d171e', '#241d22'];
    const glowA = (y) => clamp((y - 140) / 170) * 0.62;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const wx0 = x % 80, wy = y - 34; let c;
      if (wx0 >= 16 && wx0 < 64 && wy >= 0 && wy < 84) {                          // tall steel-framed window, dusk beyond
        const gx = (wx0 - 16) % 12, gy = wy % 14, frame = wx0 < 18 || wx0 > 61 || wy < 2 || wy > 81;
        c = frame || gx === 0 || gy === 0 ? '#0e0b10' : tone(['#261e24', '#30262a', '#3e3030', '#4c3a34'], clamp(0.2 + wy / 120 + (hash(Math.floor(x / 12) * 7 + Math.floor(wy / 14)) - 0.5) * 0.45), x, y);
        if (!frame && gx !== 0 && gy !== 0 && hash(Math.floor(x / 12) * 31 + Math.floor(wy / 14) * 3) < 0.12) c = '#141016';   // a broken pane
      } else c = tone(FW, clamp(0.45 - (y < 34 ? (34 - y) / 70 : 0)), x, y);
      far.d[y * BW + x] = K(c);
    }
    const smelt = fbm(141, 64, 4);
    const furnace = (x, base, w, h) => { // blast furnace: a stack on a hearth, uptake and downcomer, a hot-blast stove beside it
      const S2 = ['#161114', '#1c1618', '#241c1e', '#2e2426'];
      for (let y = base - h; y < BH; y++) {
        const t = Math.min(1, (y - (base - h)) / h), ww = w * (t < 0.12 ? 0.45 + t * 3 : t < 0.7 ? 0.8 + (t - 0.12) * 0.35 : 1);
        for (let k = -ww / 2; k <= ww / 2; k++) { const u = k / (ww / 2); P(far, x + k, y, k > ww / 2 - 1.5 && th(x + k, y) < t * 1.2 - 0.2 ? '#4a2418' : tone(S2, clamp(0.5 - u * 0.45 + ((y - base) % 9 === 0 ? -0.2 : 0)), x + k, y)); }   // rim-lit low on the right by the glow
      }
      rect(far, x - 2, base - h - 30, 4, 30, (px) => (px === x - 2 ? '#2e2426' : '#1c1618'));                    // uptake
      line(far, x + 2, base - h - 26, x + w * 0.9, base - h * 0.4, '#1c1618', 3);                                   // downcomer
      rect(far, x + w * 0.9 - 4, base - h * 0.4, 8, BH, (px) => (px < x + w * 0.9 - 2 ? '#2a2224' : '#181316'));    // hot-blast stove
    };
    for (const [x, h] of [[100, 120], [330, 96], [520, 132]]) furnace(x, 250, 34, h);
    for (let i = 0; i < 6; i++) { const x = i * 107 + 50, h = 170 + (i * 53) % 60; rect(far, x, 262 - h, 7, BH, (px) => (px === x ? '#262022' : '#181416')); for (let k = 0; k < 3; k++) rect(far, x - 1, 262 - h + 6 + k * 40, 9, 2, '#120e10'); } // stacks
    for (let y = 120; y < BH; y++) for (let x = 0; x < BW; x++) {                       // smoke, then the furnace glow rising from below
      const n = smelt(x, y * 1.6), sm = sstep(0.45, 0.8, n) * 0.4 * clamp((y - 120) / 60);
      if (sm > 0) L(far, x, y, '#3e302e', sm, 4);
      L(far, x, y, '#6a3420', glowA(y) * (0.8 + 0.4 * n), 4);
    }
    for (const x of [100, 330, 520]) { // each furnace's taphole glowing at its foot, down at floor level inside the haze
      halo(far, x, 262, 3, 24, '#9a401a', 0.35, 1.4, 0.8);
      for (let y = 258; y <= 266; y++) for (let k = -3; k <= 3; k++) if (roundArch(k, y - 261, 7)) P(far, x + k, y, Math.abs(k) === 3 || y === 258 ? '#3a1a14' : y > 263 ? '#e8963a' : (k + y) % 3 === 0 ? '#a8401a' : '#d8702a');
    }
    // mid: the steel frame of the hall, a gantry crane girder across the top, a ladle on its chains
    const mid = mk(), ST = ['#121418', '#1c2026', '#2a3038', '#3e4650'];
    for (const X of [40, 360]) {
      ibeam(mid, X, 70, BH, 16, ST, [180, '#7a3a1a']);
      ibeam(mid, X + 120, 70, BH, 12, ST, [190, '#7a3a1a']);
      for (let k = 0; k < 120; k += 2) { const t = k / 120; P(mid, X + 16 + k, 92 + t * 60, ST[1]); P(mid, X + 16 + k, 93 + t * 60, ST[0]); P(mid, X + 16 + k, 152 - t * 60, ST[1]); P(mid, X + 16 + k, 153 - t * 60, ST[0]); }   // X-bracing, high up
    }
    for (let x = 0; x < BW; x++) for (let y = 60; y < 78; y++) {                                       // the crane girder
      const j = y - 60; let c = j < 3 ? (j === 0 ? ST[3] : ST[2]) : j > 14 ? (j === 17 ? ST[0] : ST[1]) : ((x + j) % 18 < 2 || (x - j + 900) % 18 < 2) ? ST[1] : 0;
      if (c) P(mid, x, y, c);
    }
    for (let x = 0; x < BW; x += 9) { P(mid, x, 61, '#56606a'); P(mid, x, 76, '#2a3038'); }
    const ladle = (x, y0, y) => {
      rect(mid, x - 14, y0, 28, 6, (px, py, i, j) => (j === 0 ? ST[3] : i < 3 ? ST[2] : ST[1]));            // trolley
      for (const s of [-1, 1]) for (let k = 0; k < y - y0 - 6; k++) P(mid, x + s * (10 - k * 0.12), y0 + 6 + k, k % 4 < 2 ? ST[2] : ST[0]);
      ell(mid, x, y + 12, 16, 14, (px, py, u, v) => (v < -0.7 ? 0 : u < -0.55 ? '#3a3036' : u > 0.4 ? '#141012' : '#241c20'));   // the bucket
      for (let k = -14; k <= 14; k++) { P(mid, x + k, y + 3, k < -6 ? '#4a3c40' : '#2e2428'); P(mid, x + k, y + 2, mix('#ff9a40', '#7a3018', Math.abs(k) / 16)); }  // rim, the iron inside glowing
      halo(mid, x, y + 1, 6, 22, '#c05a20', 0.25, 1.4, 1.6);
    };
    ladle(250, 78, 122); ladle(570, 78, 104);
    // top: chains and hooks hanging from the roof trusses
    const top = mk(), CH = ['#0a0a0e', '#22242a', '#3e424a'];
    for (const [x, len, hook] of [[60, 70, 1], [92, 44, 0], [196, 90, 1], [308, 56, 1], [420, 80, 0], [452, 62, 1], [540, 96, 1]]) {
      chainV(top, x, 0, len, CH);
      if (hook) { for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI * 1.1; P(top, x + Math.sin(a) * 3 - 1, len + 2 + (1 - Math.cos(a)) * 3, k < 3 ? CH[2] : CH[1]); } P(top, x, len, CH[2]); P(top, x, len + 1, CH[1]); }
      else { rect(top, x - 3, len, 7, 8, (px, py, i, j) => (j === 0 ? CH[2] : i < 2 ? CH[2] : i > 4 ? CH[0] : CH[1])); P(top, x, len + 3, CH[0]); }   // pulley block
    }
    for (let x = 0; x < BW; x++) for (let y = 0; y < 14; y++) { const j = y; if (j > 10 || ((x + j) % 20 < 2) || ((x - j + 1000) % 20 < 2) || j < 2) P(top, x, y, j < 2 ? CH[0] : j > 11 ? CH[0] : CH[1]); }   // roof truss chord
    return { sky, layers: [{ B: far, f: 0.05, yf: 0.04 }, { B: mid, f: 0.16, yf: 0.1 }, { B: top, f: 0.28, yf: 0, top: true }], particles: 'sparks', foot: ['#120a0a', 0.4] };
  };

  // Baron Gloomhorn's forge citadel: a vast cavern of smelters tipping molten rock into
  // channels, seen through the arches of a basalt hall whose piers hold roaring furnaces;
  // great chains droop between the piers and across the vault
  S.citadel = () => {
    const sky = grad([[0, '#080305'], [0.35, '#160608'], [0.6, '#2a0c0c'], [0.78, '#46140e'], [0.9, '#6a2410'], [1, '#8a3414']]);
    // far: the cavern. Its walls drip with distant lava falls; crucibles on gantries pour into channels
    const far = mk(), cav = fbm(151, 80, 4);
    const cw = ridge(152, 1, [1, 2, 3, 5, 8]);
    for (let x = 0; x < BW; x++) { // the cavern roof and walls close in from above
      const r = 70 + cw(x) * 40;
      for (let y = 0; y < r; y++) P(far, x, y, tone(['#0c0406', '#140608', '#1c0a0c', '#26100e'], clamp(0.3 + (y / r) * 0.5 + (cav(x, y) - 0.5) * 0.4), x, y));
    }
    for (let y = 60; y < BH; y++) for (let x = 0; x < BW; x++) {                           // heat haze and the glow of the channels below
      const n = cav(x * 1.3, y * 2);
      L(far, x, y, '#5a1a10', clamp((y - 130) / 150) * 0.6 * (0.8 + 0.4 * n), 4);
      if (y > 240) L(far, x, y, '#a83a14', clamp((y - 240) / 80) * 0.5, 4);
    }
    const smelter = (x, base, h, w) => { // a blast furnace: flared hearth, bellied bosh, tapering stack, hood and chimney
      const S3 = ['#100507', '#170809', '#200b0c', '#2c0f0e', '#3a1410'];
      const prof = (t) => (t < 0.08 ? 0.5 + t * 2.5 : t < 0.55 ? 0.7 + (t - 0.08) * 0.55 : t < 0.8 ? 0.96 : 0.96 + (t - 0.8) * 0.3);
      for (let y = base - h; y < BH; y++) {
        const t = Math.min(1.05, (y - (base - h)) / h), ww = w * prof(t);
        for (let k = -ww / 2; k <= ww / 2; k++) {
          const u = k / (ww / 2), ring = (y - base + 400) % 18 < 2;
          let c = tone(S3, clamp(0.35 + u * 0.3 - (ring ? 0.22 : 0) + (u > 0.55 ? t * 0.45 : 0) - (u < -0.8 ? 0.2 : 0)), x + k, y);
          if (ring && (k | 0) % 6 === 0) c = S3[3];                                                                   // rivets on the hoops
          P(far, x + k, y, c);
        }
      }
      rect(far, x - 3, base - h - 30, 6, 30, (px) => (px < x - 1 ? '#160808' : px > x + 1 ? '#0e0406' : '#200b0c'));  // chimney
      for (const [vy, vx] of [[0.4, 0.2], [0.62, -0.15]]) { const yy = Math.round(base - h + vy * h), xx = Math.round(x + vx * w); rect(far, xx, yy, 1, 5, (px, py, i, j) => (j < 2 ? '#d8702a' : '#9a3a16')); halo(far, xx, yy + 2, 1, 6, '#6a2010', 0.3, 1.5); }   // vent slits
      const ty = base - 9, tx = Math.round(x + w * 0.1);                                                               // the hearth door, roaring
      halo(far, tx, ty, 3, 22, '#a83c16', 0.4, 1.4, 0.8);
      for (let y = ty - 6; y <= ty + 4; y++) for (let k = -4; k <= 4; k++) if (roundArch(k, y - (ty - 2), 9)) P(far, tx + k, y, Math.abs(k) > 3 || y === ty - 6 ? '#3a1410' : y > ty + 1 ? '#ffb050' : (k + y) % 3 === 0 ? '#a8361a' : '#f08030');
    };
    for (const [x, h, w] of [[52, 150, 40], [214, 118, 32], [372, 168, 44], [536, 130, 34]]) smelter(x, 262, h, w);
    for (let y = 230; y < BH; y++) for (let x = 0; x < BW; x++) L(far, x, y, '#8a3012', clamp((y - 230) / 90) * 0.55, 4);   // their feet sink into the glow
    // mid: the hall. Basalt piers, each with a furnace mouth, carry round arches open to the cavern
    const mid = mk(), BS = ['#0a0406', '#12080a', '#1a0c0e', '#241214', '#301a1a'];
    const PIER = 64, ARCH = 320 - PIER;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const px = ((x + 32) % 320), inPier = px < PIER, ax = px - PIER - ARCH / 2;
      let open = !inPier && roundArch(ax, y - 150, ARCH - 8);                                // the arch opening
      if (open) continue;
      const row = Math.floor(y / 14), bx = (x + (row & 1) * 16) % 32, joint = y % 14 === 0 || bx === 0;
      let v = 0.42 + (hash(row * 47 + Math.floor((x + (row & 1) * 16) / 32)) - 0.5) * 0.3 - (y < 90 ? (90 - y) / 200 : 0);
      if (!inPier) { const d = Math.hypot(ax, Math.min(0, y - 150)) - (ARCH - 8) / 2; if (d < 10 && y < 150) v += 0.3 * (1 - d / 10) - (ax > 0 ? 0.25 : 0); }   // voussoirs catch the cavern light
      if (inPier && px > PIER - 4) v -= 0.25;
      if (inPier && px < 3) v += 0.25;
      let c = joint ? BS[0] : tone(BS, clamp(v), x, y);
      if (y > 170) c = mix(c, '#5a1a10', clamp((y - 170) / 150) * 0.5);                      // warmed from below
      mid.d[y * BW + x] = K(c);
    }
    const furnaceMouth = (cx, y0) => { // arched furnace door in the pier: grate bars over a roaring fire
      const w = 30, h = 40;
      for (let y = y0 - 8; y < y0 + h + 6; y++) for (let k = -w / 2 - 5; k <= w / 2 + 5; k++) {
        const dx = k, dy = y - (y0 + 14), inner = roundArch(dx, dy, w) && y >= y0 && y < y0 + h, rim = roundArch(dx, dy, w + 10) && y >= y0 - 6 && y < y0 + h + 5;
        if (inner) {
          const heat = clamp(1 - (y - y0) / h * 0.3 - Math.abs(dx) / w * 0.8);
          let c = tone(['#5a140c', '#a8301a', '#e8641c', '#ffa040', '#ffd880'], clamp(heat * 0.9 - (y0 + h - y < 5 ? 0.3 : 0)), cx + k, y);
          if (k % 6 === 0 || (y - y0) % 13 === 12) c = (y - y0) % 13 === 12 ? '#1a0806' : '#2a0e08';                  // grate
          P(mid, cx + k, y, c);
        } else if (rim) P(mid, cx + k, y, dx < 0 ? '#4a2014' : '#1e0c0a');
      }
      halo(mid, cx, y0 + 22, w * 0.5, w * 1.5, '#8a2a12', 0.3, 1.4, 0.8);
    };
    for (const X of [0, 320]) furnaceMouth(X, 198);                                         // piers are centred on x = 0 and 320
    for (const X of [0, 320]) for (let i = 0; i < 2; i++) { // chains drooping from the piers across the arch, low swags under the crown
      const y0 = 120 + i * 18;
      chainSag(mid, X + 30, y0, X + 290, y0, 26 + i * 12, ['#0a0406', '#2e1612', '#4a2418']);
    }
    // top: great chains swagged across the vault, one carrying a hanging cage
    const top = mk(), CH = ['#080304', '#241010', '#40201a'];
    chainSag(top, -20, 4, 300, 4, 58, CH); chainSag(top, 300, 4, 660, 4, 42, CH);
    chainSag(top, 120, 0, 460, 0, 30, CH);
    { const cx = 470, y0 = 0, len = 60; chainV(top, cx, y0, len, CH); // a gibbet cage
      for (let y = len; y < len + 26; y++) for (let k = -9; k <= 9; k++) { const edge = Math.abs(k) === 9 || y === len || y === len + 25; const bar = k % 4 === 0; if (edge || bar) P(top, cx + k, y, k < 0 ? CH[2] : CH[1]); }
      for (let k = -6; k <= 6; k++) P(top, cx + k, len - 1 - Math.round((36 - k * k) / 12), CH[2]); }
    return { sky, layers: [{ B: far, f: 0.05, yf: 0.04 }, { B: mid, f: 0.18, yf: 0.1 }, { B: top, f: 0.3, yf: 0, top: true }], particles: 'embers', foot: ['#160606', 0.4] };
  };
})();
