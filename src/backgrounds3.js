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
    const mid = mk(), mf = ridge(23, 1, [1, 2, 3, 5]), mp = { light: '#a2a8cc', dark: '#565a88', pit: '#3c3e6c' };
    const MH = land(mid, (x) => 262 - mf(x) * 9 - Math.max(0, mf(x * 3 + 70)) * 7, { edge: '#b4bad8', light: '#8e94ba', mid: '#70749e', dark: '#585c88' }, { lit: 60,
      tex: (x, y, d) => (d > 3 && hash(x * 7 + (y >> 1) * 131) < 0.022 ? '#5c6090' : d > 2 && hash(x * 13 + y * 57) < 0.012 ? '#9096be' : 0) });
    const r = J.rng(31);
    for (let i = 0; i < 13; i++) { const x = Math.floor(i * 49 + r() * 30), dy = 9 + r() * 46; crater(mid, x, MH[wx(x)] + dy, Math.round(5 + dy * 0.28 + r() * 6), mp); }
    { // a forgotten lander and its flag
      const x = 372, y = Math.round(MH[x]) - 1;
      rect(mid, x - 5, y - 11, 11, 6, (px, py, i, j) => (i < 3 ? '#e8d8a8' : j === 2 ? '#8a7450' : '#c0a870')); rect(mid, x - 3, y - 14, 7, 3, '#9aa0c0'); P(mid, x - 1, y - 13, '#2a2e52'); P(mid, x + 1, y - 13, '#2a2e52');
      line(mid, x - 4, y - 5, x - 8, y, '#40446c'); line(mid, x + 4, y - 5, x + 8, y, '#40446c'); line(mid, x, y - 5, x, y - 2, '#40446c'); rect(mid, x - 9, y, 3, 1, '#b4bad8'); rect(mid, x + 7, y, 3, 1, '#b4bad8');
      line(mid, x + 21, y - 15, x + 21, y + 1, '#d8dcf0'); rect(mid, x + 22, y - 15, 8, 5, (px, py, i, j) => (j === 2 ? '#f0f0ff' : i < 3 && j < 2 ? '#5a70c8' : '#d86a78'));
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
    land(mid, mesa, { edge: '#eefaff', light: '#8cd0e8', mid: '#4688bc', dark: '#2c5f98', haze: '#2c5f98' }, { lit: 14, maxLit: 20, maxDark: 24, haze: [250, 330, 0.8],
      tex: (x, y, d, c) => {
        if (d < 3) return d === 2 && hash(x * 3) < 0.5 ? '#bfe8f8' : '#eefaff';                                  // snow cap
        const col = x >> 1, fl = 5 + hash(col * 7) * hash(col * 13) * 46;                                        // fluted face: long icy runnels
        if (d < fl) return hash(col * 5) < 0.3 ? '#a4dcf0' : hash(col * 5) > 0.72 ? '#356ea8' : c === K('#4688bc') ? '#5c9ccc' : 0;
        return 0;
      } });
    // near: jagged ice shards
    const near = mk(), r = J.rng(57);
    land(near, (x) => 292 - cj(x + 40) * 4, { edge: '#a8e4ff', light: '#3f86c8', mid: '#235a9c', dark: '#153f78' }, { lit: 30 });
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(i * 21.3 + r() * 14), h = 16 + Math.floor(r() * r() * 70), w = 4 + Math.floor(r() * 5 + h * 0.1), lean = (r() - 0.5) * h * 0.5, tx = x + lean, ty = 292 - h;
      poly(near, [[x - w, 310], [tx, ty], [x + 1, 310]], (px, py) => (th(px, py) < 0.25 && py > ty + h * 0.4 ? '#5aa4dc' : '#3f86c8'));
      poly(near, [[x + 1, 310], [tx, ty], [x + w, 310]], (px, py) => (py > 296 && th(px, py) < 0.5 ? '#153f78' : '#1d4c8c'));
      line(near, x - w, 310, tx, ty, '#a8e4ff'); P(near, tx, ty, '#e8fbff'); P(near, tx, ty + 1, '#e8fbff');
    }
    return { sky, layers: [{ B: far, f: 0.07, yf: 0.06 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.46, yf: 0.3 }], particles: 'snow' };
  };

  S.station = () => {
    const sky = grad(['#030510', '#050a1c', '#08122c', '#0c1c40', '#102a54']);
    stars(sky, 300, 61, 0, 320, ['#ffffff', '#b8c8ff', '#ffe8d0', '#90a0e0']);
    // the world below: a vast limb with weather, an atmosphere line and the terminator off to the right
    const CX = 150, CY = 668, R = 470, cl = fbm(63, 160, 5, 2.2), ln = fbm(64, 80, 4);
    for (let y = 150; y < BH; y++) for (let x = 0; x < BW; x++) {
      const d = Math.hypot(x - CX, y - CY), e = R - d;
      if (e < 0) { if (e > -12) L(sky, x, y, '#58b0f0', Math.pow(1 + e / 12, 2) * 0.7 * clamp(1.15 - x / 520), 5); continue; }
      const lit = clamp(1.1 - Math.max(0, x - 60) / 470) * clamp(0.45 + e / 90);
      const n = cl(x + e * 0.4, y * 1.2), g = ln(x * 1.3 + 50, y * 1.3);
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
      const cx = x % 160, inX = cx >= 22 && cx < 138, inY = y >= 46 && y < 178;
      const dx = Math.max(22 - cx, cx - 137), dy = Math.max(46 - y, y - 177);                // distance outside the window box
      const cr = (c1, c2) => Math.hypot(Math.max(0, c1), Math.max(0, c2));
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
      void dx; void dy; void cr;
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
    for (let y = 0; y < 300; y++) for (let x = 0; x < BW; x++) {
      const w = n3(x * 1.3, y * 1.3) - 0.5, yy = y + w * 50, xx = x + w * 70, env = clamp(1.15 - Math.abs(y - 150 - 40 * Math.sin(x / BW * TAU)) / 130);
      const a = (n1(xx, yy) - 0.44) * 3.1 * env, b = (n2(xx + 200, yy) - 0.5) * 3.4 * clamp(1.2 - Math.abs(y - 190 + 50 * Math.sin(x / BW * TAU + 1)) / 110);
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
    const far = mk(), wn = fbm(81, 80, 4);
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
    // mid: energy cores and rows of sleeper pods
    const mid = mk();
    for (const X of [96, 416]) {
      for (let y = 0; y < BH; y++) for (let k = -30; k <= 30; k++) {
        const a = Math.abs(k), clampRing = y % 64 < 9, pul = 0.75 + 0.25 * Math.sin(y / 11 + X);
        if (clampRing && a < 17) { const j = y % 64; P(mid, X + k, y, j === 0 ? '#3a6a5c' : j === 8 ? '#081412' : k < -9 ? '#28483f' : k > 8 ? '#0e1f1c' : '#1a342e'); continue; }
        if (a < 12) P(mid, X + k, y, tone(['#124a38', '#1a6a48', '#2c9a5c', '#4cc078', '#84e0a0'], clamp((1 - a / 12) * pul * 0.95 + (k < 0 ? 0.08 : 0)), X + k, y));
        else if (a < 14) P(mid, X + k, y, k < 0 ? '#3a7a68' : '#123a2e');
        else L(mid, X + k, y, '#2ca868', Math.pow(1 - (a - 14) / 17, 2) * 0.45 * pul, 4);
      }
    }
    const pod = (x, y, s) => {
      line(mid, x, y - 17 * s, x, y - 27 * s, '#1a342e', 2);
      ell(mid, x, y, 10 * s, 17 * s, (px, py, u, v) => {
        const d = u * u + v * v;
        if (d > 0.8) return u + v < -0.3 ? '#4a8a70' : '#0c201c';
        if (Math.hypot(u * 1.5 + 0.1, v * 1.1 - 0.15) < 0.52 || Math.hypot(u * 1.9 - 0.05, v * 1.9 + 0.55) < 0.42) return '#0a2a20';       // the sleeper
        return tone(['#16503c', '#1e7050', '#2e9a64', '#5cc888'], clamp(0.55 - u * 0.4 - v * 0.35), px, py);
      });
      P(mid, x - 3 * s, y - 8 * s, '#b0f8c8'); P(mid, x - 4 * s, y - 6 * s, '#b0f8c8');
    };
    for (const [y0, s] of [[84, 1], [206, 1]]) {
      for (let x = 0; x < BW; x++) { const c = Math.abs((x % 320) - 96) < 15; if (!c) { P(mid, x, y0 - 28, '#28483f'); P(mid, x, y0 - 27, '#1a342e'); P(mid, x, y0 - 26, x % 16 < 2 ? '#3a6a5c' : '#0e1f1c'); } }
      for (let i = 0; i < 8; i++) { const x = 170 + i * 38 + (i > 3 ? 130 : 0) + (y0 > 100 ? 19 : 0); if (Math.abs((wx(x) % 320) - 96) > 34) pod(wx(x), y0, s); }
    }
    // near: black ribs arching overhead with hanging cables
    const near = mk();
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const cx = (x % 320) - 160, d = Math.hypot(cx / 150, (y - 300) / 290);   // big elliptical arch per 320
      let c = 0;
      if (d > 1) c = d < 1.03 ? '#1c4438' : d < 1.1 ? '#0a1c18' : ((Math.atan2(y - 300, cx) * 40) | 0) % 5 === 0 ? '#0a1a16' : '#050f0d';
      if (Math.abs(cx) > 150) c = Math.abs(cx) === 151 || Math.abs(cx) === 150 ? '#1c4438' : Math.abs(cx) > 157 ? '#0a1c18' : '#050f0d';
      if (c) near.d[y * BW + x] = K(c);
    }
    const r = J.rng(83);
    for (let i = 0; i < 9; i++) { // cables sagging between the ribs
      const x0 = Math.floor(r() * BW), w = 50 + r() * 90, sag = 20 + r() * 50, y0 = 6 + r() * 20;
      for (let k = 0; k <= w; k++) { const t = k / w, y = y0 + Math.sin(t * Math.PI) * sag; P(near, x0 + k, y, '#050f0d'); P(near, x0 + k, y + 1, '#050f0d'); if (k % 3 === 0) P(near, x0 + k, y - 1, '#16362e'); }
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
    pl(hull, (x, y) => ((y - WL | 0) % 4 === 0 ? pal.dark : (x + (y >> 2) * 5) % 13 === 0 ? pal.dark : pal.mid));
    for (let i = 0; i < 6; i++) { const a = hull[i], b = hull[i + 1]; ln(a[0], a[1], b[0], b[1], pal.light); }
    ln(-50, -8, 46, -9, pal.light);
    for (let k = 0; k < 3; k++) { const p = T(-48 + k * 5, -23); put(p[0], p[1], pal.win); put(p[0] + 1, p[1], pal.win); put(p[0], p[1] + 1, pal.win); }
    for (let k = 0; k < 6; k++) { const p = T(-22 + k * 10, -4); put(p[0], p[1], pal.dark); put(p[0] + 1, p[1], pal.dark); if (k % 2 === 0 && o.lit) put(p[0], p[1], pal.win); }
    if (o.hole) { const p = T(8, -2); ell(B, p[0], p[1], 6 * s, 4 * s, (x, y, u, v) => (hash(x * 7 + y * 3) < 0.25 && u * u + v * v > 0.5 ? 0 : pal.hole)); }
  }

  S.wreck = () => {
    const HZ = 232;
    const sky = grad([[0, '#050814'], [0.2, '#081024'], [0.4, '#0e1e36'], [0.58, '#18344a'], [0.725, '#2c5460'], [0.726, '#1c4450'], [0.86, '#12303e'], [1, '#0a1c2a']]);
    stars(sky, 150, 101, 0, 190, ['#ffffff', '#b8d8e0', '#90b0c8']);
    const MX = 236, MY = 146, cl = fbm(102, 160, 4, 4);
    halo(sky, MX, MY, 20, 74, '#5a9a98', 0.5, 1.8); halo(sky, MX, MY, 20, 34, '#b8e0c8', 0.45, 1.4);
    planet(sky, MX, MY, 21, ['#8ab0a4', '#b0d0bc', '#d4ecd0', '#eefae4', '#f8fff0'], { lx: -0.3, ly: -0.3, surf: (x, y, u, v) => (Math.hypot(u - 0.25, v + 0.3) < 0.24 || Math.hypot(u + 0.35, v - 0.25) < 0.17 || Math.hypot(u - 0.2, v - 0.45) < 0.13 ? '#b0d0bc' : 0) });
    for (let y = 60; y < HZ; y++) for (let x = 0; x < BW; x++) { const c = cl(x, y) - 0.5 - Math.abs(y - 150) / 500; if (c > 0) { const lit = clamp(1 - Math.hypot(x - MX, (y - MY) * 1.5) / 130); L(sky, x, y, lit > 0.45 ? '#6a9c98' : '#0c1a2c', Math.min(1, c * 7) * 0.85, 4); } } // wisps crossing the moon
    for (let y = HZ; y < BH; y++) for (let x = 0; x < BW; x++) { // the sea, with the moon's road on it
      const dy = y - HZ, w = 5 + dy * 0.55, g = Math.abs(x - MX) / w, hsh = hash((x >> (dy < 20 ? 1 : 2)) * 7 + y * 131);
      if (g < 1 && hsh < (1 - g) * 0.75) P(sky, x, y, g < 0.4 && hsh < 0.2 ? '#e8faea' : '#8cc4b4');
      else if (hsh < 0.045) P(sky, x, y, '#2c5c64'); else if (hsh > 0.96) P(sky, x, y, '#0a1c2a');
    }
    // far: phantom galleons on the horizon, half there
    const far = mk(), GP = { light: '#5c9494', mid: '#3c6c74', dark: '#2c5462', sail: '#6aa4a0', sailD: '#4a8086', rope: '#3c6c74', win: '#b8f0c0', hole: '#18344a' };
    galleon(far, 120, HZ + 3, GP, { s: 0.62, ghost: 0.78, seed: 5, sails: 0.95, cut: 1, lit: true });
    galleon(far, 420, HZ + 2, GP, { s: 0.44, ghost: 0.6, seed: 9, flip: true, sails: 0.9, cut: 1, lit: true });
    galleon(far, 560, HZ + 2, GP, { s: 0.3, ghost: 0.5, seed: 12, sails: 1, cut: 1 });
    for (const [gx, w] of [[120, 44], [420, 30], [560, 20]]) for (let k = -w; k <= w; k++) { D(far, gx + k, HZ + 2, '#8cc4b4', 0.5 * (1 - Math.abs(k) / w)); D(far, gx + k, HZ + 4, '#5c9494', 0.35); } // their wan glow on the water
    // mid: the graveyard of ships
    const mid = mk(), WP = { light: '#4a747c', mid: '#1e3440', dark: '#142430', sail: '#3a5c66', sailD: '#284650', rope: '#2a4854', win: '#8ae0b0', hole: '#0a1620' };
    const WL = 262, rk = ridge(104, 1, [2, 3, 5, 9, 17]);
    galleon(mid, 150, WL - 2, WP, { s: 1.15, tilt: -0.2, seed: 21, masts: [1, 0.55, 1], sails: 0.55, sink: 8, hole: true });
    galleon(mid, 470, WL, WP, { s: 0.95, tilt: 0.3, flip: true, seed: 33, masts: [0.4, 1, 0.3], sails: 0.5, sink: 12, hole: true });
    land(mid, (x) => WL + 6 - Math.pow(Math.max(0, rk(x) - 0.15), 1.4) * 60, { edge: '#4a747c', light: '#2c4a56', mid: '#1a2e3a', dark: '#12222e', haze: '#1c4450' }, { lit: 30, haze: [WL + 4, WL + 40, 0.9], tex: (x, y) => (y >= WL + 2 && y <= WL + 3 && hash(x * 3 + y) < 0.5 ? '#6a9c98' : 0) });
    // drifting sea fog
    const mist = mk(), fn = fbm(105, 160, 4, 5);
    for (let y = 170; y < 300; y++) for (let x = 0; x < BW; x++) { const v = fn(x, y) - 0.52 + 0.14 * (1 - Math.abs(y - 240) / 70); if (v > 0) D(mist, x, y, v > 0.1 ? '#5a8a8c' : '#44747a', Math.min(0.62, v * 6)); }
    // near: reef rocks, a drowned mast and hull ribs
    const near = mk(), NP = { light: '#2e4e5a', mid: '#0c1822', dark: '#060e16' }, nk = ridge(106, 1, [2, 3, 5, 8, 13, 21]);
    for (let i = 0; i < 7; i++) { const x = 380 + i * 13, h = 34 + Math.sin(i / 6 * Math.PI) * 26; limb(near, x, 300, -Math.PI / 2 - 0.25, h, 2.2, 0.012, NP, { tip: 1 }); } // ribs of a hull
    line(near, 372, 292, 470, 284, '#0c1822', 3); line(near, 372, 291, 470, 283, '#2e4e5a');
    for (let k = 0; k < 110; k++) { const px = 150 + k * 0.22; P(near, px, 296 - k, '#2e4e5a'); P(near, px + 1, 296 - k, '#0c1822'); P(near, px + 2, 296 - k, '#0c1822'); }
    line(near, 152, 214, 198, 222, '#0c1822', 2); line(near, 152, 213, 198, 221, '#2e4e5a');
    poly(near, [[156, 223], [192, 229], [188, 252], [178, 245], [172, 260], [162, 246], [158, 252]], (px, py) => ((px + py) % 9 === 0 ? '#12222e' : th(px, py) < 0.25 ? '#1c3440' : '#142632'));
    land(near, (x) => 296 - Math.pow(Math.max(0, nk(x)), 1.3) * 44, { edge: '#3c6470', light: '#1c3440', mid: '#0c1822', dark: '#060e16' }, { lit: 26, tex: (x, y) => (y >= 294 && y <= 295 && hash(x * 5 + y) < 0.45 ? '#4a747c' : y > 295 ? '#0a1a26' : 0) });
    return { sky, layers: [{ B: far, f: 0.04, yf: 0.03, drift: 0.6 }, { B: mid, f: 0.18, yf: 0.14 }, { B: mist, f: 0.26, yf: 0.16, drift: 5 }, { B: near, f: 0.46, yf: 0.3 }], particles: 'dust' };
  };

  S.storm = () => {
    const HZ = 236, n = fbm(111, 160, 5, 1.8), n2 = fbm(112, 80, 4, 1.4);
    const sky = grad([[0, '#0a0e18'], [0.4, '#141c2a'], [0.737, '#2a3a4c'], [0.738, '#16283a'], [1, '#0c1826']]);
    const RC = ['#080b14', '#0f1420', '#182030', '#232e42', '#31405a', '#46587a'], RL = ['#232e42', '#3a4a6c', '#5a6c98', '#8a98c4', '#c0c8ec', '#eef0ff'];
    const LX = 190, LY = 150;
    for (let y = 0; y < HZ; y++) for (let x = 0; x < BW; x++) {
      const w = n2(x, y) - 0.5, v = n(x + w * 60, y + w * 40), k = clamp((v - 0.3) * 2.3 + (y / HZ - 0.5) * 0.25);
      const lit = clamp(1 - Math.hypot(x - LX, (y - LY) * 1.4) / 120);                      // the cloud lit from inside by lightning
      let c = tone(RC, k, x, y);
      if (lit > 0) { const b = lit * lit * (0.35 + v * 1.2); if (b > 0.12) c = tone(RL, clamp(b * 1.15), x, y); }
      if (y > HZ - 26) c = mix(c, '#3c5062', (y - (HZ - 26)) / 26 * 0.6);                       // rain veil over the horizon
      sky.d[y * BW + x] = K(c);
    }
    for (let y = HZ; y < BH; y++) for (let x = 0; x < BW; x++) { const h = hash((x >> 2) * 7 + y * 131); if (h < 0.06) P(sky, x, y, '#3a5266'); else if (h > 0.95) P(sky, x, y, '#0a1420'); if (Math.abs(x - LX) < 40 + (y - HZ) && h < 0.13) P(sky, x, y, '#6a80a4'); }
    // scud racing under the cloud base
    const scud = mk(), sn = fbm(113, 160, 4, 2.6);
    for (let y = 70; y < 200; y++) for (let x = 0; x < BW; x++) { const v = sn(x, y) - 0.5 - Math.abs(y - 130) / 240; if (v > 0) { const c = v > 0.09 ? '#0a0e18' : sn(x, y - 3) - 0.5 - Math.abs(y - 133) / 240 < 0.01 ? '#2c3a52' : '#121826'; D(scud, x, y, c, Math.min(1, v * 14)); } }
    // far swell and the lighthouse on its rock
    const far = mk(), w1 = swell([[5, 9, 0.3], [13, 4, 1.1]]), rk = ridge(114, 1, [3, 5, 9, 17]);
    {
      const X = 452, BASE = 236, TOP = BASE - 82;
      for (const s of [-1, 1]) for (let y = -30; y <= 30; y++) for (let d = 6; d < 230; d++) { const sp = d * 0.13 + 1, off = Math.abs(y - s * d * 0.03); if (off < sp) D(far, X + s * d, TOP + 5 + y + d * 0.05, off < sp * 0.4 ? '#b8b490' : '#7c8080', 0.42 * (1 - d / 230) * (1 - off / sp)); }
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
    const midW = wave(1, 268, [[4, 18, 0.9], [9, 8, 2.2], [17, 3, 0.4]], { edge: '#9cb4bc', light: '#2a4258', mid: '#1a2e44', dark: '#111f32', streak: '#2a4258' });
    const nearW = wave(2, 296, [[3, 24, 2.0], [7, 11, 0.6], [13, 4, 1.7]], { edge: '#8aa4b0', light: '#1e3348', mid: '#101e30', dark: '#0a1422', streak: '#1e3348' });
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
    const SX = 122, SY = 252, cs = fbm(122, 160, 4, 6);
    halo(sky, SX, SY, 18, 110, '#fff0c0', 0.75, 1.5); halo(sky, SX, SY, 18, 40, '#ffffe8', 0.8, 1.2);
    ell(sky, SX, SY, 19, 19, (x, y, u, v) => (u * u + v * v > 0.8 ? '#fff4c8' : '#fffff0'));
    for (let y = 70; y < 262; y++) for (let x = 0; x < BW; x++) { // high streaks of cloud catching the first light on their bellies
      const v = cs(x, y) - 0.56 + 0.06 * Math.sin(y / 30); if (v <= 0) continue;
      const under = cs(x, y + 3) - 0.56 + 0.06 * Math.sin((y + 3) / 30) <= 0, warm = clamp(1.2 - Math.hypot(x - SX, y - SY) / 300);
      L(sky, x, y, under ? mix('#ffc0a8', '#fff4d0', warm) : mix('#8c64a8', '#e89aa8', warm * (y / 262)), Math.min(1, v * 12) * 0.9, 4);
    }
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
    const stone = (x, y, l) => { let c = tone(CP, clamp(l), x, y); if (mossy(x, y) > 0.72 && l < 0.7) c = l > 0.4 ? '#5c8478' : '#44686c'; return c; };
    {
      const X = 440, TOPY = 132;
      const cut = (x, y) => x - X > 14 - (y - TOPY) * 0.5 + crack(y * 9) * 7 && y < TOPY + 62;         // the sheared-off side of the head
      for (let y = TOPY + 66; y < BH; y++) for (let k = -92; k <= 92; k++) { // shoulders and chest
        const dy = y - (TOPY + 66), lim = Math.min(88, 30 + Math.sqrt(dy) * 11) + crack(y * 5 + 99) * 2; if (Math.abs(k) > lim) continue; if (k > 44 && dy < 22 + crack(k * 9) * 6) continue;
        const l = 0.45 - k / 150 - (lim - Math.abs(k) < 3 && k > 0 ? 0.3 : 0) + (k < 0 && lim + k < 3 ? 0.5 : 0) + (dy < 2 ? 0.4 : 0) - (Math.abs(k) < 13 && dy < 12 ? 0.25 : 0) - ((dy + Math.abs(k) / 3 | 0) % 26 === 0 ? 0.3 : 0); P(mid, X + k, y, stone(X + k, y, l));
      }
      rect(mid, X - 13, TOPY + 54, 27, 14, (px, py, i, j) => stone(px, py, 0.3 - i / 40 + (i < 2 ? 0.5 : 0) - (j < 5 ? 0.15 : 0))); // neck
      for (let y = -14; y < 60; y++) for (let k = -22; k <= 22; k++) { // head with a tall helm
        const w = y < 0 ? 15 + y * 0.6 : y < 34 ? 21 - Math.pow(Math.abs(y - 14) / 20, 2) * 3 : 21 - (y - 34) * 0.55; if (Math.abs(k) > w) continue; const px = X + k, py = TOPY + y; if (cut(px, py)) continue;
        let l = 0.5 - k / 44 + (w + k < 2.5 ? 0.5 : 0) - (w - k < 3 ? 0.25 : 0);
        if (y < 14) l += (y === 13 ? -0.4 : 0.08) - (k % 7 === 0 ? 0.15 : 0);                                        // helm dome and its ribs
        else { if (y < 18) l -= 0.3; if (y > 17 && y < 23 && Math.abs(Math.abs(k) - 9) < 5) l = y < 21 ? -0.2 : 0.15; if (Math.abs(k) < 2 && y > 18 && y < 36) l += k < 0 ? 0.3 : -0.25; if (y > 35 && y < 38 && Math.abs(k) < 5) l -= 0.3; if (y > 42 && y < 45 && Math.abs(k) < 8) l -= 0.35; if (y === 45 && Math.abs(k) < 6) l += 0.2; }
        if (cut(px + 2, py)) l = -0.2;
        P(mid, px, py, stone(px, py, l));
      }
      for (let y = -30; y < -12; y++) for (let k = -3; k <= 3; k++) if (Math.abs(k) <= (y + 31) / 4) P(mid, X + k, TOPY + y, stone(X + k, TOPY + y, 0.6 - k / 5)); // crest spike
      for (const [dx, dy, s] of [[34, 6, 5], [44, 24, 3], [30, 40, 4], [52, -8, 2], [40, -22, 3]]) ell(mid, X + dx, TOPY + dy, s, s * 0.8, (px, py, u, v) => stone(px, py, 0.5 - u * 0.4 - v * 0.3)); // the pieces, still hanging in the air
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
    return { sky, layers: [{ B: seaB, f: 0.04, yf: 0.03, drift: 1.5 }, { B: far, f: 0.09, yf: 0.07 }, { B: mid, f: 0.2, yf: 0.15 }, { B: near, f: 0.44, yf: 0.3, drift: 4 }], particles: 'pollen' };
  };

  S.lair = () => {
    const sky = grad(['#0c2244', '#0a1a3a', '#07122c', '#050c20', '#040816', '#02040c']);
    const sh = ridge(131, 1, [2, 3, 5]);
    for (let y = 0; y < 240; y++) for (let x = 0; x < BW; x++) { const a = sstep(0.3, 0.9, sh(x - y * 0.3)) * (1 - y / 240) * 0.35; if (a > 0) L(sky, x, y, '#2c6a94', a, 4); } // the last of the daylight
    // far: trench walls and colossal arms rising behind them
    const far = mk(), FP = { light: '#1c3660', mid: '#122446', dark: '#0c1a36', glow: '#2a6a88' }, ff = ridge(132, 1, [1, 2, 3, 5, 8, 13]);
    limb(far, 110, 330, -Math.PI / 2 + 0.2, 250, 20, (t) => -0.004 - t * t * 0.03, FP, { sucker: 12, taper: 0.8 });
    limb(far, 360, 330, -Math.PI / 2 - 0.25, 210, 17, (t) => 0.003 + t * t * 0.034, FP, { sucker: 12, taper: 0.8 });
    limb(far, 520, 330, -Math.PI / 2 + 0.1, 170, 14, (t) => -0.02 * Math.sin(t * 5), FP, { sucker: 12, taper: 0.8 });
    land(far, (x) => 250 - Math.pow(Math.abs(ff(x)), 0.8) * 70 - ff(x * 2 + 40) * 10, { edge: '#1e3c66', light: '#152c52', mid: '#0e1e3e', dark: '#0a1630', haze: '#040816' }, { lit: 16, haze: [250, 320, 0.8] });
    // mid: the leviathan's skeleton and things that glow
    const mid = mk(), BP = { light: '#93a8c4', mid: '#62789c', dark: '#3e5078', glow: '#3e5078' }, r = J.rng(133);
    const spineY = (x) => 258 - Math.sin((x - 60) / 420 * Math.PI) * 26;
    for (let i = 0; i < 15; i++) { // ribs, far side then near side
      const x = 96 + i * 25, h = 62 + Math.sin(i / 14 * Math.PI) * 58, y = spineY(x);
      limb(mid, x + 4, y, -Math.PI / 2 - 0.5, h * 0.8, 2.2, 0.03, { light: '#3e5078', mid: '#2c3c62', dark: '#22304e' }, { tip: 1, taper: 0.5 });
      limb(mid, x, y, -Math.PI / 2 + 0.55, h, 3.4, -0.036, BP, { tip: 1, taper: 0.5 });
    }
    for (let x = 60; x < 500; x++) { const y = spineY(x), seg = (x - 60) % 12; for (let k = -4; k <= 4; k++) if (seg > 1) P(mid, x, y + k, k < -2 ? '#93a8c4' : k > 2 ? '#3e5078' : '#62789c'); if (seg === 6 || seg === 7) for (let k = 5; k < 10; k++) P(mid, x, y - k, '#62789c'); }
    {
      const X = 36, Y = 240; // skull
      ell(mid, X, Y, 34, 22, (px, py, u, v) => { const e = Math.hypot(u - 0.3, (v + 0.15) * 1.4); if (e < 0.3) return e < 0.1 ? '#3ad8c8' : '#0a1630'; if (Math.hypot(u + 0.75, v * 2 - 0.2) < 0.12) return '#22304e'; return v > 0.55 && u < 0.5 ? 0 : tone(['#3e5078', '#62789c', '#93a8c4', '#b8c8d8'], clamp(0.5 - u * 0.2 - v * 0.7), px, py); });
      for (let k = 0; k < 9; k++) poly(mid, [[X - 30 + k * 6, Y + 11], [X - 27 + k * 6, Y + 19 + (k % 2) * 3], [X - 24 + k * 6, Y + 11]], '#b8c8d8');
      poly(mid, [[X - 28, Y + 22], [X + 20, Y + 20], [X + 30, Y + 8], [X + 34, Y + 26], [X - 20, Y + 30]], (px, py) => (py < Y + 23 ? '#93a8c4' : '#4a5e86'));
      halo(mid, X + 10, Y - 3, 3, 14, '#3ad8c8', 0.5);
    }
    const jelly = (x, y, s, c, c2) => { halo(mid, x, y, s, s * 2.6, c, 0.45, 1.6); ell(mid, x, y, s, s * 0.8, (px, py, u, v) => (v > 0.25 ? 0 : u * u + v * v > 0.7 ? c : v < -0.3 && u < 0.2 ? '#f0ffff' : c2)); for (let i = -2; i <= 2; i++) for (let k = 0; k < s * (2 + Math.abs(i % 2)); k++) D(mid, x + i * s * 0.36 + Math.sin(k / 3 + i) * 1.3, y + s * 0.2 + k, c, 0.95 - k / (s * 3.4)); };
    jelly(214, 150, 8, '#58e0d8', '#b4fff0'); jelly(300, 118, 5, '#d070e0', '#f4c0ff'); jelly(540, 166, 9, '#d070e0', '#f4c0ff'); jelly(590, 110, 5, '#58e0d8', '#b4fff0'); jelly(440, 96, 4, '#58e0d8', '#b4fff0');
    const mfl = ridge(134, 1, [2, 3, 5, 9]);
    const MH = land(mid, (x) => 278 - mfl(x) * 8, { edge: '#2a4a78', light: '#1a3058', mid: '#101e40', dark: '#0a1430', haze: '#050c20' }, { lit: 40, haze: [284, 320, 0.8] });
    for (let i = 0; i < 46; i++) { const x = Math.floor(r() * BW), y = MH[x], c = r() < 0.5 ? '#58e0d8' : r() < 0.6 ? '#d070e0' : '#e8e070', h = 2 + Math.floor(r() * 7); for (let k = 0; k < h; k++) P(mid, x + (k > 3 ? Math.round(Math.sin(k + i)) : 0), y - k, k === h - 1 ? c : '#1a3058'); if (h > 5) { P(mid, x - 1, y - h + 1, mix(c, '#101e40', 0.5)); P(mid, x + 1, y - h + 1, mix(c, '#101e40', 0.5)); } }
    // near: arms reaching across, lit along their suckers
    const near = mk(), NP = { light: '#1c3460', mid: '#081228', dark: '#040a18', glow: '#2cc4b4' }, nf = ridge(135, 1, [2, 3, 5, 8, 13]);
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

  void fog; void hash;
})();
