'use strict';
/* Parallax backgrounds for worlds 3-5 (Whispering Wilds, Spookmoor, Sugarspire).
   Every style is painted once into 640x320 wrap-around pixel buffers. Shapes are first
   stamped into a shared mask, then shaded in one pass: rim light from the upper left, a
   shadow band on the lower right and a dithered fade into the haze colour of the layer,
   which is what gives the far layers their atmospheric perspective. */
(() => {
  const K = J.bg.kit, W = K.BW, H = K.BH, BAYER = K.BAYER, mk = K.mk;
  const C = (h) => J.tiles.C(h);
  const bay = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const wx = (x) => ((x % W) + W) % W;
  const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const R = Math.round, PI = Math.PI;
  const ridge = K.ridge;

  // ---------- direct drawing ----------
  const px = (B, x, y, c) => { y |= 0; if (y >= 0 && y < H) B.d[y * W + wx(x | 0)] = c; };
  const pt = (B, x, y, hex) => px(B, x, y, C(hex));
  function rect(B, x, y, w, h, hex) { const c = C(hex); x = R(x); y = R(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(B, x + i, y + j, c); }
  function line(B, x0, y0, x1, y1, hex) {
    const c = C(hex), n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) px(B, R(x0 + (x1 - x0) * i / n), R(y0 + (y1 - y0) * i / n), c);
  }
  // dithered rectangle: pf(x, y) gives the coverage 0..1. over: only on painted pixels
  function dfill(B, x0, y0, x1, y1, hex, pf, over) {
    const c = C(hex);
    for (let y = Math.max(0, y0 | 0); y <= Math.min(H - 1, y1 | 0); y++) for (let x = x0 | 0; x <= (x1 | 0); x++) {
      const i = y * W + wx(x);
      if (over && !B.d[i]) continue;
      if (bay(x, y) < pf(x, y)) B.d[i] = c;
    }
  }
  // vertical dithered gradient; pos = optional stop positions 0..1
  function grad(stops, pos) {
    const B = mk(), n = stops.length - 1, lut = [];
    for (let i = 0; i < n; i++) lut.push([0, 1, 2, 3, 4].map((q) => C(J.mixHex(stops[i], stops[i + 1], q / 4))));
    for (let y = 0; y < H; y++) {
      const v = y / (H - 1); let i, f;
      if (pos) { i = 0; while (i < n - 1 && v > pos[i + 1]) i++; f = cl((v - pos[i]) / (pos[i + 1] - pos[i])); } else { const t = v * n; i = Math.min(n - 1, t | 0); f = t - i; }
      const L = lut[i], row = y * W;
      for (let x = 0; x < W; x++) B.d[row + x] = L[Math.min(4, (f * 4 + bay(x, y)) | 0)];
    }
    return B;
  }
  // soft dithered glow between radius r0 and r1
  function halo(B, cx, cy, r0, r1, hex, a, over) {
    const c = C(hex);
    for (let y = Math.max(0, cy - r1) | 0; y <= Math.min(H - 1, cy + r1); y++) for (let x = (cx - r1) | 0; x <= cx + r1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r1 || d < r0) continue;
      const i = y * W + wx(x);
      if (over && !B.d[i]) continue;
      const f = 1 - (d - r0) / (r1 - r0);
      if (bay(x, y) < a * f * f) B.d[i] = c;
    }
  }
  function disc(B, cx, cy, r, hex) { const c = C(hex); for (let y = -r; y <= r; y++) { const hw = Math.sqrt(r * r - y * y + r * 0.8) | 0; for (let x = -hw; x <= hw; x++) px(B, cx + x, cy + y, c); } }
  // small light: bright core, coloured body, dithered halo
  function lamp(B, x, y, r, core, body, glow, gr) {
    halo(B, x, y, r, gr || r * 4, glow, 0.6);
    disc(B, x, y, r, body);
    if (r > 1) disc(B, x, y, r - 1, core); else pt(B, x, y, core);
  }
  // wavy band of mist; a = peak coverage
  function mist(B, yc, th, hex, a, seed, over) {
    const rf = ridge(seed, 1, [2, 3, 5, 9]);
    const c = C(hex);
    for (let x = 0; x < W; x++) {
      const m = rf(x), y0 = R(yc + m * th * 0.5), hh = th * (0.75 + 0.35 * rf(x * 2 + 77));
      for (let y = Math.max(0, R(y0 - hh)); y <= Math.min(H - 1, y0 + hh); y++) {
        const f = 1 - Math.abs(y - y0) / hh, i = y * W + x;
        if (over && !B.d[i]) continue;
        if (bay(x, y) < a * f * (1.2 - f * 0.2)) B.d[i] = c;
      }
    }
  }
  // dithered fog that thickens from y0 to y1
  const fog = (B, y0, y1, hex, a0, a1, over) => dfill(B, 0, y0, W - 1, y1, hex, (x, y) => a0 + (a1 - a0) * (y - y0) / Math.max(1, y1 - y0), over);

  // ---------- mask + shading ----------
  const M = new Uint8Array(W * H); let my0 = H, my1 = -1;
  let mv = 1; // 1 = add to the mask, 0 = cut out of it
  function mrow(y, x0, x1) {
    y |= 0; if (y < 0 || y >= H) return;
    if (y < my0) my0 = y; if (y > my1) my1 = y;
    x0 = R(x0); x1 = R(x1);
    if (x1 - x0 >= W - 1) { M.fill(mv, y * W, y * W + W); return; }
    for (let x = x0; x <= x1; x++) M[y * W + wx(x)] = mv;
  }
  const cut = (fn) => { mv = 0; fn(); mv = 1; };
  function mdisc(cx, cy, r) { cy = R(cy); for (let y = -Math.ceil(r); y <= r; y++) { const q = r * r - y * y; if (q >= 0) { const hw = Math.sqrt(q + r * 0.6); mrow(cy + y, cx - hw, cx + hw); } } }
  function mell(cx, cy, rx, ry) { cy = R(cy); for (let y = -Math.ceil(ry); y <= ry; y++) { const q = 1 - (y * y) / (ry * ry); if (q >= 0) { const hw = rx * Math.sqrt(q); mrow(cy + y, cx - hw, cx + hw); } } }
  function mrect(x, y, w, h) { for (let j = 0; j < h; j++) mrow(y + j, x, x + w - 1); }
  function mcol(hf, bottom) { for (let x = 0; x < W; x++) { const top = Math.max(0, R(hf(x))); for (let y = top; y < (bottom || H); y++) M[y * W + x] = 1; if (top < my0) my0 = top; } my1 = Math.max(my1, (bottom || H) - 1); }
  function mline(x0, y0, x1, y1, r0, r1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      const u = i / n, r = r0 + ((r1 === undefined ? r0 : r1) - r0) * u, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
      if (r < 0.8) mrow(R(y), R(x), R(x)); else mdisc(x, y, r);
    }
  }
  // convex-ish polygon by scanline (pts: [[x,y],...])
  function mpoly(pts) {
    let ya = Infinity, yb = -Infinity; for (const p of pts) { ya = Math.min(ya, p[1]); yb = Math.max(yb, p[1]); }
    for (let y = Math.ceil(ya); y <= yb; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) mrow(y, xs[i], xs[i + 1]);
    }
  }
  // leafy / cloudy cluster of discs
  function mclump(cx, cy, w, h, n, r0, r1, rnd) { for (let i = 0; i < n; i++) { const a = rnd() * PI * 2, d = Math.sqrt(rnd()); mdisc(cx + Math.cos(a) * d * w, cy + Math.sin(a) * d * h, r0 + rnd() * (r1 - r0)); } }
  // crooked branching tree
  function mtree(x, y, len, ang, r, depth, rnd, twist) {
    const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len, k = (rnd() - 0.5) * len * (twist || 0.3);
    const mx = (x + x1) / 2 - Math.sin(ang) * k, my = (y + y1) / 2 + Math.cos(ang) * k;
    mline(x, y, mx, my, r, r * 0.85); mline(mx, my, x1, y1, r * 0.85, r * 0.7);
    if (depth > 0) { const n = 2 + (rnd() < 0.35 ? 1 : 0); for (let i = 0; i < n; i++) mtree(x1, y1, len * (0.58 + rnd() * 0.18), ang + (i - (n - 1) / 2) * (0.7 + rnd() * 0.4) + (rnd() - 0.5) * 0.4, Math.max(0.5, r * 0.62), depth - 1, rnd, twist); }
  }
  // paint the mask into B. pal = [dark, mid, light, edge?]; o: rim, sh, haze/h0/h1/hm, flat, keep
  function shade(B, pal, o = {}) {
    if (my1 < my0) return;
    const d = C(pal[0]), m = C(pal[1]), l = C(pal[2]), e = C(pal[3] || pal[2]);
    const rim = o.rim || 2, sh = o.sh === undefined ? rim + 1 : o.sh, hz = o.haze ? C(o.haze) : 0, h0 = o.h0 || 0, h1 = o.h1 || H, hm = o.hm === undefined ? 0.75 : o.hm, flat = o.flat;
    for (let y = my0; y <= my1; y++) {
      const hp = hz ? cl((y - h0) / (h1 - h0)) * hm : 0;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (!M[i]) continue;
        let c = m;
        if (hp > 0 && bay(x, y) < hp) c = hz;
        else if (!flat) {
          const b = bay(x, y) < 0.5;
          if (y > 0 && !M[i - W]) c = e;
          else if (y >= rim && (!M[i - rim * W] || !M[(y - rim) * W + wx(x - rim)] || !M[y * W + wx(x - rim)] && false)) c = l;
          else if (b && y >= rim * 2 && (!M[i - rim * 2 * W] || !M[(y - rim * 2) * W + wx(x - rim * 2)])) c = l;
          else if (sh) {
            const ya = y + sh, yb = y + sh * 2;
            if (!M[y * W + wx(x + sh)] || (ya < H && !M[ya * W + wx(x + sh)])) c = d;
            else if (b && (!M[y * W + wx(x + sh * 2)] || (yb < H && !M[yb * W + wx(x + sh * 2)]))) c = d;
          }
        }
        B.d[i] = c;
      }
    }
    if (!o.keep) mclear();
  }
  function mclear() { if (my1 >= my0) M.fill(0, my0 * W, (my1 + 1) * W); my0 = H; my1 = -1; }

  // ---------- props ----------
  // big blade leaf growing from (x, y) at angle ang, curling by bend. pal = [outline, dark, light, rib]
  function blade(B, x, y, len, wid, ang, bend, pal) {
    const o = C(pal[0]), d = C(pal[1]), l = C(pal[2]), rb = C(pal[3]);
    let a = ang;
    for (let t = 0; t < len; t += 0.5) {
      const u = t / len; a += (bend / len) * 0.5; x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5;
      const hw = wid * Math.pow(Math.sin(PI * Math.pow(u, 0.7)), 0.8), nx = -Math.sin(a), ny = Math.cos(a);
      const slit = ((t * 2) | 0) % 14 === 0 && u > 0.2;
      for (let s = -hw - 1; s <= hw + 1; s += 0.5) {
        const as = Math.abs(s);
        if (slit && as > hw * 0.55) continue;
        let c = as > hw ? o : as < 0.6 ? rb : s * ny < 0 ? l : d;
        if (as <= hw && as > 1 && ((t + as * 1.6) | 0) % 6 === 0) c = s * ny < 0 ? d : o;
        px(B, R(x + nx * s), R(y + ny * s), c);
      }
    }
  }
  // feathery frond (fern / palm): curved spine with leaflets. pal = [dark, light]
  function frond(B, x, y, len, ang, bend, ll, pal) {
    const d = C(pal[0]), l = C(pal[1]);
    let a = ang;
    for (let t = 0; t < len; t++) {
      const u = t / len; a += bend / len; x += Math.cos(a); y += Math.sin(a);
      px(B, R(x), R(y), d);
      if (t % 2 === 0 && t > 2) {
        const L = ll * Math.sin(PI * Math.pow(u, 0.6)) + 1;
        for (const sgn of [-1, 1]) {
          const la = a + sgn * 1.15;
          for (let k = 1; k <= L; k++) px(B, R(x + Math.cos(la) * k), R(y + Math.sin(la) * k + k * k * 0.03), Math.sin(la) < 0 ? l : d);
        }
      }
    }
  }
  // round column / trunk drawn directly: lit left, dark right, dithered turn. pal = [dark, mid, light]
  function pillar(B, x, y0, y1, w, pal, o = {}) {
    const d = C(pal[0]), m = C(pal[1]), l = C(pal[2]);
    for (let y = Math.max(0, y0 | 0); y < Math.min(H, y1); y++) {
      const ww = o.wf ? o.wf(y) : w, xo = o.xf ? o.xf(y) : 0;
      for (let k = 0; k < ww; k++) {
        const u = k / ww, X = R(x + xo - ww / 2 + k);
        let c = m;
        if (u < 0.12) c = l; else if (u < 0.3) c = bay(X, y) < 0.5 ? l : m; else if (u > 0.8) c = d; else if (u > 0.58) c = bay(X, y) < 0.5 ? d : m;
        if (o.flute && ww > 6 && k % o.flute === o.flute - 1 && u > 0.12 && u < 0.85) c = d;
        if (o.bark && J.hash(X >> 1, (y / o.bark) | 0, x | 0) < 0.16 && u > 0.15) c = d;
        px(B, X, y, c);
      }
    }
  }
  // classical column with capital and plinth standing on base
  function column(B, x, base, w, h, pal, broken) {
    pillar(B, x, base - h, base, w, pal, { flute: 3 });
    const d = pal[0], m = pal[1], l = pal[2];
    rect(B, x - w / 2 - 2, base - 3, w + 4, 3, m); rect(B, x - w / 2 - 2, base - 3, w + 4, 1, l); rect(B, x + w / 2, base - 3, 2, 3, d);
    if (broken) { for (let k = 0; k < w; k++) { const n = 1 + ((k * 7 + (x | 0)) % 4); for (let j = 0; j < n; j++) px(B, R(x - w / 2 + k), base - h + j, 0); } return; }
    rect(B, x - w / 2 - 2, base - h - 4, w + 4, 4, m); rect(B, x - w / 2 - 2, base - h - 4, w + 4, 1, l); rect(B, x - w / 2 - 2, base - h - 1, w + 4, 1, d); rect(B, x + w / 2, base - h - 4, 2, 4, d);
  }
  // sagging rope / string between two points; returns points along it
  function rope(B, x0, y0, x1, y1, sag, hex, step) {
    const out = [], n = Math.ceil(Math.abs(x1 - x0)), c = C(hex);
    let py = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = x0 + (x1 - x0) * u, y = R(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
      px(B, R(x), y, c);
      if (py !== null && Math.abs(y - py) > 1) for (let k = Math.min(y, py) + 1; k < Math.max(y, py); k++) px(B, R(x), k, c);
      py = y;
      if (step && i % step === (step >> 1)) out.push([R(x), y]);
    }
    return out;
  }
  const stars = (B, n, seed, y0, y1, cols) => { const r = J.rng(seed); for (let i = 0; i < n; i++) { const x = r() * W, y = y0 + r() * (y1 - y0), k = r(); pt(B, x, y, cols[k < 0.15 ? 0 : k < 0.55 ? 1 : 2]); if (k < 0.05) { pt(B, x + 1, y, cols[2]); pt(B, x - 1, y, cols[2]); pt(B, x, y + 1, cols[2]); pt(B, x, y - 1, cols[2]); } } };
  // moon / sun disc with a soft terminator and craters. pal = [shade, body, light]
  function orb(B, cx, cy, r, pal, craters) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d2 = x * x + y * y; if (d2 > r * r + r * 0.6) continue;
      const g = (x + y) / r; // -1.4 (upper left) .. 1.4
      let c = pal[1];
      if (g < -0.35 && (g < -0.6 || bay(cx + x, cy + y) < 0.5)) c = pal[2];
      else if (g > 0.5 && (g > 0.8 || bay(cx + x, cy + y) < 0.5)) c = pal[0];
      pt(B, cx + x, cy + y, c);
    }
    if (craters) { const rr = J.rng(craters); for (let i = 0; i < 6; i++) { const a = rr() * 6.3, d = rr() * r * 0.7, cr = 1 + rr() * r * 0.16; const X = R(cx + Math.cos(a) * d), Y = R(cy + Math.sin(a) * d); for (let y = -cr; y <= cr; y++) for (let x = -cr; x <= cr; x++) if (x * x + y * y <= cr * cr) pt(B, X + x, Y + y, x + y > 0 ? pal[1] : pal[0]); } }
  }

  const S = J.bg.STYLES;

  // =====================================================================================
  // WORLD 3: WHISPERING WILDS
  // =====================================================================================
  S.jungle = () => {
    const sky = grad(['#2b7a8c', '#4fa59c', '#93cfa6', '#d6eeb6', '#f4f9d2'], [0, 0.3, 0.55, 0.8, 1]);
    halo(sky, 230, 200, 0, 120, '#f6f8cc', 0.85);
    // far: table mountains in haze, one long waterfall
    const far = mk(), rf = ridge(301, 1, [1, 2, 3, 5]), jag = ridge(302, 3, [9, 14, 23]);
    const tf = (x) => { const v = cl((rf(x) + 0.05) / 0.22), s = v * v * (3 - 2 * v); return 236 - (16 + s * 78 + jag(x) * (0.5 + s) + rf(x) * 14); };
    mcol(tf); shade(far, ['#62a4a2', '#78b8aa', '#98d0b8', '#b2e0c2'], { rim: 4, haze: '#c9e9bc', h0: 186, h1: 246, hm: 0.9 });
    let bx = 0; for (let x = 0; x < W; x++) if (tf(x) < tf(bx)) bx = x;
    bx += 14; { const t0 = R(tf(bx)) + 1; for (let y = t0; y < 232; y++) { pt(far, bx, y, '#ffffff'); pt(far, bx + 1, y, (y + bx) % 5 < 2 ? '#d4eee0' : '#ffffff'); pt(far, bx + 2, y, '#d4eee0'); if (y > t0 + 24) pt(far, bx - 1, y, '#e8f8ea'); } }
    const rm = J.rng(31); mclump(bx, 234, 22, 5, 14, 3, 7, rm); shade(far, ['#cfe9c8', '#e4f4d4', '#f6fbe4'], { rim: 2, sh: 0 });
    // far canopy with emergent umbrella trees
    const cano = mk(), cf = ridge(303, 16, [2, 3, 5]), rc = J.rng(32);
    for (let i = 0; i < 7; i++) { const x = i * 92 + rc() * 40, top = 222 - cf(x) - 26 - rc() * 22; rect(cano, x, top, 2, 40, '#4f9a8a'); line(cano, x, top + 12, x - 8, top + 4, '#4f9a8a'); line(cano, x + 1, top + 16, x + 9, top + 6, '#4f9a8a'); mell(x, top, 15 + rc() * 7, 5); mdisc(x - 8, top + 2, 5); mdisc(x + 9, top + 1, 6); }
    for (let x = 0; x < W; x += 7) mdisc(x + rc() * 5, 226 - cf(x) + rc() * 6, 7 + rc() * 7);
    mcol((x) => 228 - cf(x));
    shade(cano, ['#4f9a8a', '#63ae92', '#82c69e', '#98d4a8'], { rim: 3, haze: '#b2dcb0', h0: 222, h1: 300, hm: 0.9 });
    // mid: great trunks with buttress roots, lianas, a fern floor in the mist
    const mid = mk(), r2 = J.rng(33), tp = ['#1d5448', '#2a6c56', '#479068'];
    const tx = [];
    for (let i = 0; i < 6; i++) {
      const x = i * 107 + 20 + r2() * 46, w = 11 + r2() * 9, lean = (r2() - 0.5) * 16; tx.push(x);
      pillar(mid, x, 0, H, w, tp, { bark: 5, wf: (y) => w + (y > 236 ? (y - 236) * (y - 236) * 0.012 : 0) + (y < 60 ? (60 - y) * 0.1 : 0), xf: (y) => lean * Math.sin(y / 100) });
    }
    for (let i = 0; i < 6; i++) { const a = tx[i], b = (tx[(i + 1) % 6] + (i === 5 ? W : 0)), pts = rope(mid, a, 96 + r2() * 60, b, 80 + r2() * 70, 30 + r2() * 46, '#256650', 9); for (const [X, Y] of pts) { pt(mid, X, Y + 1, '#3a8660'); pt(mid, X + 1, Y + 2, '#256650'); } }
    for (let i = 0; i < 16; i++) mclump(i * 40 + r2() * 20, 20 + r2() * 46, 26, 22, 9, 7, 14, r2);
    shade(mid, ['#1b5a46', '#297254', '#40905e', '#58a868'], { rim: 3 });
    const ff = ridge(304, 9, [3, 5, 8]);
    for (let x = 0; x < W; x += 9) mdisc(x + r2() * 6, 268 - ff(x) + r2() * 5, 6 + r2() * 7);
    mcol((x) => 270 - ff(x));
    shade(mid, ['#1b5a46', '#297254', '#40905e', '#58a868'], { rim: 2, haze: '#77b890', h0: 262, h1: 330, hm: 0.7 });
    for (let i = 0; i < 26; i++) { const x = i * 25 + r2() * 14; frond(mid, x, 268 - ff(x), 16 + r2() * 12, -PI / 2 + (r2() - 0.5) * 1.8, (r2() - 0.5) * 2.4, 5, ['#297254', '#58a868']); }
    mist(mid, 244, 12, '#a6d6ac', 0.5, 41);
    // near: giant leaves and ferns
    const near = mk(), r3 = J.rng(34), lp = ['#0e3a2e', '#175240', '#2a7a4c', '#46a05a'], nf = ridge(305, 8, [2, 5]);
    mcol((x) => 296 - nf(x)); shade(near, ['#103c30', '#164c3a', '#226444'], { rim: 2 });
    for (let i = 0; i < 9; i++) {
      const x = i * 71 + r3() * 30, base = 300 - nf(x), n = 4 + (r3() * 3 | 0), big = i % 3 !== 1;
      for (let k = 0; k < n; k++) {
        const a = -PI / 2 + (k - (n - 1) / 2) * (1.9 / n) + (r3() - 0.5) * 0.3;
        if (big) blade(near, x, base, 40 + r3() * 34, 8 + r3() * 5, a, (a + PI / 2) * 1.1 + (r3() - 0.5) * 0.5, lp);
        else frond(near, x, base, 36 + r3() * 26, a, (a + PI / 2) * 1.6, 8, ['#175240', '#34884e']);
      }
      if (i % 4 === 2) { const fy = base - 44 - r3() * 10; line(near, x, base, x + 3, fy, '#175240'); for (let k = 0; k < 4; k++) { rect(near, x + 2 + (k % 2 ? 2 : -3), fy + k * 4, 4, 3, k % 2 ? '#c8663e' : '#e08a48'); } }
    }
    // top: hanging canopy and vines
    const top = mk(), r4 = J.rng(35);
    for (let i = 0; i < 22; i++) mclump(i * 30 + r4() * 16, 6 + r4() * 18, 20, 12, 7, 6, 12, r4);
    shade(top, ['#0c3028', '#134434', '#1f5c40', '#2c7048'], { rim: 2 });
    for (let i = 0; i < 20; i++) { const x = i * 32 + r4() * 22, len = 18 + r4() * 60, sw = r4() * 6.3; for (let y = 0; y < len; y++) { const X = x + Math.sin(y / 11 + sw) * 2.5; pt(top, X, 24 + y, '#134434'); if (y % 6 === 3) { pt(top, X + 1, 24 + y, '#2c7048'); pt(top, X + 2, 25 + y, '#1f5c40'); } if (y % 6 === 0) pt(top, X - 1, 24 + y, '#1f5c40'); } }
    return { sky, layers: [{ B: far, f: 0.05, yf: 0.04 }, { B: cano, f: 0.12, yf: 0.1 }, { B: mid, f: 0.26, yf: 0.2 }, { B: near, f: 0.46, yf: 0.32, off: 34 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'leaves', shafts: true };
  };

  S.swamp = () => {
    const sky = grad(['#0e1424', '#162632', '#2a4642', '#55704c', '#8a9658'], [0, 0.32, 0.6, 0.86, 1]);
    stars(sky, 70, 51, 60, 170, ['#c8d8b0', '#6a8a7a', '#48645c']);
    halo(sky, 236, 150, 18, 78, '#5a7a50', 0.55); halo(sky, 236, 150, 18, 40, '#9ab070', 0.6);
    orb(sky, 236, 150, 21, ['#b4c47c', '#dce8a4', '#f2f6c8'], 7);
    for (let i = 0; i < 5; i++) { const y = 138 + i * 9 + (i % 2) * 3, x0 = 176 + ((i * 53) % 60); dfill(sky, x0, y, x0 + 90 + i * 12, y + 2, '#2a4642', (x) => 0.8 * Math.sin(PI * (x - x0) / (90 + i * 12))); }
    // far: drowned treeline in haze, still water
    const far = mk(), r1 = J.rng(52), ff = ridge(311, 10, [2, 3, 7]);
    for (let i = 0; i < 22; i++) { const x = i * 29 + r1() * 16; mtree(x, 246, 14 + r1() * 12, -PI / 2 + (r1() - 0.5) * 0.3, 1.6, 2, r1, 0.4); }
    for (let x = 0; x < W; x += 6) mdisc(x, 240 - ff(x) * 0.6, 4 + r1() * 4);
    mcol((x) => 242 - ff(x) * 0.5, 249);
    shade(far, ['#2c4a48', '#32544c', '#3e6454'], { rim: 2, sh: 0, haze: '#4f6c52', h0: 200, h1: 250, hm: 0.6 });
    for (let y = 249; y < H; y++) for (let x = 0; x < W; x++) { const t = (y - 249) / 70; let c = bay(x, y) < t * 1.2 ? '#162a30' : '#20393c'; if (y === 249) c = '#5c7c5c'; else if (J.hash(x >> 3, y, 5) < 0.05 - t * 0.03 && y % 2) c = '#4a6a54'; pt(far, x, y, c); }
    for (let i = 0; i < 22; i++) { const x = i * 29 + ((i * 17) % 13); for (let y = 250; y < 262; y++) if (y % 2 === 0) pt(far, x + Math.sin(y) * 1.5, y, '#162a30'); }
    // mid: twisted mangroves standing on arched roots, moss curtains, fog
    const mid = mk(), r2 = J.rng(53);
    for (let i = 0; i < 5; i++) {
      const x = i * 128 + 30 + r2() * 50, by = 232 + r2() * 10, lean = (r2() - 0.5) * 0.5;
      for (let k = 0; k < 6; k++) { const s = k < 3 ? -1 : 1, sp = 10 + (k % 3) * 13 + r2() * 6; for (let t = 0; t <= 1.001; t += 0.04) { const a = t * PI / 2; mdisc(x + s * sp * Math.sin(a), by + 4 - 14 * Math.cos(a) * (1 - t * 0.2) + t * (44 - (k % 3) * 4), 1.8 - t * 0.6); } }
      mline(x, by + 6, x + lean * 40, by - 50, 6.5, 4.5);
      mtree(x + lean * 40, by - 50, 46 + r2() * 14, -PI / 2 + lean, 4.2, 3, r2, 0.7);
    }
    shade(mid, ['#101e26', '#182c32', '#2c4844', '#44644e'], { rim: 2, sh: 2, keep: true });
    // moss hanging from whatever is overhead
    for (let x = 0; x < W; x += 2) { if (J.hash(x >> 2, 3, 9) > 0.42) continue; let y = 60; while (y < 200 && !M[y * W + x]) y++; if (y >= 200) continue; while (y < 230 && M[y * W + x]) y++; const len = 6 + J.hash(x, 1, 4) * 26; for (let k = 0; k < len; k++) if (bay(x, y + k) < 1 - k / len * 0.8) pt(mid, x, y + k, k < 2 ? '#2c4844' : '#1e3a38'); }
    mclear();
    for (let i = 0; i < 9; i++) { const x = (i * 71 + 40) % W, y = 150 + ((i * 47) % 80); lamp(mid, x, y, 1, '#f6ffc0', '#d4f080', '#6e9448', 6); }
    for (let y = 262; y < H; y++) for (let x = 0; x < W; x++) pt(mid, x, y, bay(x, y) < (y - 262) / 40 ? '#0e1c22' : '#14262c');
    for (let x = 0; x < W; x++) if (J.hash(x >> 2, 0, 21) < 0.5) pt(mid, x, 262, '#3c5a4c');
    mist(mid, 252, 13, '#6f8f70', 0.55, 57); mist(mid, 214, 8, '#4f7060', 0.3, 58);
    // near: root arches, reeds and cattails
    const near = mk(), r3 = J.rng(54), nf = ridge(312, 5, [3, 4, 9]);
    for (let i = 0; i < 4; i++) { const x = i * 160 + 60 + r3() * 40; for (let k = 0; k < 4; k++) { const s = k < 2 ? -1 : 1, sp = 18 + (k % 2) * 22; for (let t = 0; t <= 1.001; t += 0.03) { const a = t * PI / 2; mdisc(x + s * sp * Math.sin(a), 246 - 34 * Math.cos(a) + t * 50, 3 - t); } } const bx = x + (r3() - 0.5) * 50, cx2 = bx + (r3() - 0.5) * 60; mline(x, 250, x, 214, 9, 8); mline(x, 214, bx, 120, 8, 7); mline(bx, 120, cx2, -10, 7, 7); mtree(bx, 122, 40, -PI / 2 + (bx > x ? 1 : -1) * 0.9, 3.4, 2, r3, 0.6); }
    mcol((x) => 292 - nf(x));
    shade(near, ['#081218', '#0d1a20', '#1a302e', '#2a4638'], { rim: 2, sh: 2 });
    for (let i = 0; i < 60; i++) {
      const x = i * 10.7 + r3() * 8, h = 18 + r3() * 34, ln = (r3() - 0.5) * 12, cat = r3() < 0.3;
      if ((i % 12) > 8) continue;
      for (let k = 0; k < h; k++) { const X = x + ln * (k / h) * (k / h); pt(near, X, 292 - k, k % 7 === 0 ? '#1a302e' : '#0d1a20'); }
      if (cat) rect(near, R(x + ln) - 1, 292 - h - 6, 3, 7, '#1c2422'), pt(near, R(x + ln) - 1, 292 - h - 5, '#2e3c34');
      else { line(near, x + ln, 292 - h, x + ln + 5, 292 - h + 7, '#1a302e'); }
    }
    fog(near, 280, H - 1, '#0b161c', 0.2, 0.9);
    // top: hanging moss and dead twigs
    const top = mk(), r4 = J.rng(55);
    for (let i = 0; i < 8; i++) mtree(i * 80 + r4() * 40, 4, 26 + r4() * 20, PI / 2 + (r4() - 0.5) * 1.4, 4, 2, r4, 0.6);
    mrect(0, 0, W, 14); shade(top, ['#060e14', '#0b171c', '#16282a'], { rim: 2, sh: 0, keep: true });
    for (let x = 0; x < W; x++) { if (J.hash(x >> 1, 8, 2) > 0.6) continue; let y = 10; while (y < 90 && M[y * W + x]) y++; const len = 5 + J.hash(x >> 1, 2, 6) * 34; for (let k = 0; k < len; k++) if (bay(x, y + k) < 1.1 - k / len) pt(top, x, y + k, '#0e1e20'); }
    mclear();
    return { sky, layers: [{ B: far, f: 0.07, yf: 0.06 }, { B: mid, f: 0.22, yf: 0.18 }, { B: near, f: 0.44, yf: 0.3, off: 30 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'fireflies' };
  };

  S.temple = () => {
    const sky = grad(['#a4f0dc', '#5ccaca', '#2a96b4', '#176690', '#10426e', '#0c2c54'], [0, 0.2, 0.42, 0.64, 0.86, 1]);
    for (let i = 0; i < 6; i++) { // shafts of sunlight from the surface
      const x0 = i * 107 + ((i * 37) % 40), w0 = 9 + (i % 3) * 8;
      for (let y = 0; y < 262; y++) {
        const f = y / 262, xl = x0 + y * 0.34, ww = w0 + y * 0.1, col = y < 56 ? '#c8fae8' : y < 124 ? '#78d6d0' : y < 196 ? '#38a4be' : '#1d7aa2';
        for (let k = 0; k < ww; k++) { const e = Math.min(k, ww - k) / ww; if (bay(R(xl + k), y) < (1 - f) * (0.2 + e * 1.1)) pt(sky, xl + k, y, col); }
      }
    }
    // far: a drowned acropolis in blue haze
    const far = mk(), r1 = J.rng(61), ff = ridge(321, 8, [2, 3, 5]);
    const temple = (x, base, n, ch, cw, gap) => {
      const w = n * gap + cw;
      for (let s = 0; s < 3; s++) mrect(x - 6 + s * 2, base - 4 - s * 4, w + 12 - s * 4, 4);
      for (let i = 0; i <= n; i++) mrect(x + i * gap, base - 12 - ch, cw, ch);
      mrect(x - 3, base - 12 - ch - 8, w + 6, 8);
      mpoly([[x - 6, base - 20 - ch], [x + w + 6, base - 20 - ch], [x + w / 2, base - 20 - ch - w * 0.2]]);
    };
    temple(70, 262, 6, 70, 7, 17); temple(232, 266, 3, 40, 6, 15);
    for (let s = 0; s < 6; s++) mrect(392 + s * 9, 262 - (s + 1) * 13, 150 - s * 18, 13); // ziggurat
    mrect(455, 172, 24, 14); mrect(461, 162, 12, 10);
    mrect(560, 150, 150, 120); cut(() => { for (let i = 0; i < 4; i++) { mdisc(585 + i * 36, 196, 12); mrect(573 + i * 36, 196, 25, 80); } }); // aqueduct
    cut(() => { mclump(640 + 50, 150, 30, 12, 8, 6, 12, r1); mclump(566, 152, 10, 10, 4, 4, 8, r1); });
    for (let i = 0; i < 5; i++) { const x = 330 + i * 13 + r1() * 4; mrect(x, 262 - 30 - r1() * 40, 6, 80); }
    mcol((x) => 262 - ff(x));
    shade(far, ['#1a6a94', '#2180a8', '#2c98ba', '#3eb0c8'], { rim: 2, haze: '#145a82', h0: 196, h1: 280, hm: 0.85 });
    for (let i = 0; i < 16; i++) { const x = 250 + (i % 6) * 13 + ((i * 7) % 9), y = 120 + ((i * 23) % 40); rect(far, x, y, 4, 1, '#3eb0c8'); pt(far, x + 1, y - 1, '#3eb0c8'); pt(far, x + 2, y + 1, '#2c98ba'); pt(far, x + 4, y - 1, '#2c98ba'); pt(far, x + 4, y + 1, '#2c98ba'); }
    // mid: colonnade, broken arch, kelp
    const mid = mk(), r2 = J.rng(62), mf = ridge(322, 7, [3, 4, 7]), cp = ['#0f4670', '#185e86', '#277c9c'];
    const kelp = (B, x, base, h, cols, amp) => { const ph = x * 0.7; for (let k = 0; k < h; k++) { const X = x + Math.sin(k / 9 + ph) * amp * (k / h + 0.3), y = base - k; pt(B, X, y, cols[0]); pt(B, X + 1, y, cols[1]); if (k % 7 === 2) { pt(B, X + 2, y, cols[1]); pt(B, X + 3, y - 1, cols[1]); pt(B, X + 2, y - 1, cols[2] || cols[1]); } if (k % 7 === 5) { pt(B, X - 1, y, cols[0]); pt(B, X - 2, y - 1, cols[0]); } } };
    for (let i = 0; i < 12; i++) kelp(mid, i * 53 + r2() * 30, 280, 50 + r2() * 70, ['#0d3e64', '#15587c'], 5);
    const hs = [];
    for (let i = 0; i < 10; i++) {
      const x = i * 64 + 14 + ((i * 29) % 18), broken = i % 3 === 1, h = broken ? 34 + r2() * 40 : 108 + (i % 2) * 14;
      hs.push([x, h, broken]);
      column(mid, x, 272, 13, h, cp, broken);
    }
    for (let i = 0; i < 10; i++) {
      const a = hs[i], b = hs[(i + 1) % 10], y = 272 - a[1] - 14;
      if (a[2]) continue;
      if (!b[2] && a[1] === b[1]) { const bx = b[0] + (i === 9 ? W : 0); rect(mid, a[0] - 10, y, bx - a[0] + 20, 10, cp[1]); rect(mid, a[0] - 10, y, bx - a[0] + 20, 2, cp[2]); rect(mid, a[0] - 10, y + 8, bx - a[0] + 20, 2, cp[0]); for (let k = a[0] - 6; k < bx + 8; k += 8) rect(mid, k, y + 3, 3, 4, cp[0]); }
      else { rect(mid, a[0] - 10, y, 30, 10, cp[1]); rect(mid, a[0] - 10, y, 30, 2, cp[2]); rect(mid, a[0] - 10, y + 8, 26, 2, cp[0]); for (let k = 0; k < 10; k++) rect(mid, a[0] + 20 - (k % 4), y + k, 1 + (k % 4), 1, cp[1]); }
    }
    for (let x = 0; x < W; x += 11) mdisc(x + r2() * 8, 274 - mf(x) + r2() * 4, 3 + r2() * 6);
    mcol((x) => 276 - mf(x));
    shade(mid, ['#0d3c62', '#134e76', '#1e6888', '#2a809a'], { rim: 2, haze: '#0e3860', h0: 276, h1: 330, hm: 0.6 });
    // near: fallen drums, coral, tall weed
    const near = mk(), r3 = J.rng(63), nf = ridge(323, 6, [2, 5, 7]), np = ['#07223c', '#0b304e', '#144866', '#1e5e78'];
    for (let i = 0; i < 9; i++) kelp(near, i * 74 + r3() * 40, 300, 70 + r3() * 90, ['#0b304e', '#144866', '#1e5e78'], 7);
    for (let i = 0; i < 7; i++) { const x = i * 93 + 30 + r3() * 30; mtree(x, 296, 14 + r3() * 8, -PI / 2 + (r3() - 0.5) * 0.4, 2.6, 3, r3, 0.2); }
    shade(near, ['#241e4c', '#342a62', '#4c3c7a', '#64508c'], { rim: 1, sh: 1 });
    for (let i = 0; i < 4; i++) { const x = i * 160 + 70 + r3() * 50; mrect(x, 276, 46, 20); mell(x, 286, 5, 10); mell(x + 46, 286, 5, 10); mrect(x + 56, 284, 14, 12); }
    for (let x = 0; x < W; x += 13) mdisc(x + r3() * 8, 296 - nf(x), 4 + r3() * 6);
    mcol((x) => 298 - nf(x));
    shade(near, np, { rim: 2 });
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.42, yf: 0.3, off: 30 }], particles: 'bubbles', shafts: true };
  };

  S.falls = () => {
    const sky = grad(['#2f7fdc', '#5aaaf0', '#9bd4fa', '#d8f0ff', '#f4fbff'], [0, 0.3, 0.6, 0.85, 1]);
    const clouds = mk(), rc = J.rng(71);
    for (let i = 0; i < 6; i++) K.cloud(clouds, 50 + i * 107 + rc() * 30, 96 + rc() * 50, 50 + rc() * 40, ['#b8d4f4', '#e4f0ff', '#ffffff']);
    // far: the great escarpment and its falls
    const far = mk(), r1 = J.rng(72), pf = ridge(331, 13, [1, 2, 3]), jg = ridge(332, 2.5, [11, 17, 26]);
    const falls = [[60, 16], [236, 52], [420, 10], [548, 26]];
    const lip = (x) => { let d = 0; for (const [fx, fw] of falls) { const u = Math.abs(wx(x - fx + W / 2) - W / 2) / (fw / 2 + 5); if (u < 1) d = Math.max(d, 7 * (1 - u * u)); } return d; };
    const top = (x) => 134 - pf(x) + jg(x) + lip(x);
    mcol(top);
    shade(far, ['#6e86be', '#88a0d2', '#a4bae4', '#c2d4f2'], { rim: 4, sh: 0, haze: '#d6ecfc', h0: 196, h1: 252, hm: 0.9 });
    for (let x = 0; x < W; x++) { // buttresses, cracks and ledges
      const t = R(top(x)), b = Math.sin(x / 9 + Math.sin(x / 23) * 2);
      for (let y = t + 5; y < 236; y++) {
        const fade = 1 - (y - t) / 110;
        if (b > 0.55 && bay(x, y) < fade * 0.9) pt(far, x, y, '#6e86be');
        else if (b < -0.6 && bay(x, y) < fade * 0.7) pt(far, x, y, '#a4bae4');
        if (((y + (x >> 5) * 7) % 26) === 0 && J.hash(x >> 3, y, 3) < 0.6 && bay(x, y) < fade + 0.2) pt(far, x, y, '#c2d4f2');
      }
      pt(far, x, t, '#b4e6b4'); pt(far, x, t + 1, '#8fcfa4'); pt(far, x, t + 2, bay(x, t) < 0.5 ? '#8fcfa4' : '#74b89a'); if (J.hash(x, 0, 8) < 0.4) pt(far, x, t + 3, '#74b89a');
    }
    for (const [fx, fw] of falls) {
      for (let k = -fw / 2; k < fw / 2; k++) {
        const x = R(fx + k), t = R(top(x)) + 1, e = Math.min(k + fw / 2, fw / 2 - k);
        if (fw > 40 && Math.abs(k + 4) < 5) continue; // a rock splits the widest fall
        for (let y = t; y < 244; y++) {
          const h = J.hash(x, (y - x * 3) >> 4, 7);
          pt(far, x, y, e < 1 ? '#a8c8ee' : h < 0.22 ? '#c2dcf6' : h > 0.72 ? '#ffffff' : '#e6f3ff');
        }
      }
    }
    { // rainbow in the spray
      const cx = 330, cy = 262, bands = ['#f4a0aa', '#f8c69a', '#f6eca4', '#b2e6b4', '#a2cef2', '#c2b2ea'];
      for (let y = 150; y < 250; y++) for (let x = cx - 100; x < cx + 100; x++) { const d = Math.hypot(x - cx, y - cy), bi = Math.floor((96 - d) / 2.4); if (bi < 0 || bi > 5) continue; if (bay(x, y) < 0.62 * cl((250 - y) / 60)) pt(far, x, y, bands[bi]); }
    }
    for (const [fx, fw] of falls) mclump(fx, 242, fw * 0.7 + 8, 6, 8 + fw / 3, 4, 9, r1);
    for (let x = 0; x < W; x += 8) mdisc(x + r1() * 5, 252 + r1() * 6 + pf(x * 2) * 0.3, 6 + r1() * 6);
    mcol(() => 256);
    shade(far, ['#c2dcf4', '#deeefc', '#ffffff'], { rim: 3, sh: 2 });
    // mid: green-capped buttes, one more fall
    const mid = mk(), r2 = J.rng(73), bf = ridge(333, 1, [2, 3, 5]), bj = ridge(334, 3, [9, 15, 22]);
    const mt = (x) => { const v = cl((bf(x) + 0.02) / 0.16), s = v * v * (3 - 2 * v); return 276 - s * (70 + bf(x * 2 + 99) * 26) - bj(x) * (0.4 + s) - 4; };
    mcol(mt);
    shade(mid, ['#3e5e96', '#5878b0', '#7c9cca', '#9ebade'], { rim: 4, haze: '#c6e0f6', h0: 236, h1: 292, hm: 0.92 });
    let wfx = 0; for (let x = 0; x < W; x++) if (mt(x) < mt(wfx)) wfx = x;
    for (let x = 0; x < W; x++) {
      const t = R(mt(x)), b = Math.sin(x / 6 + Math.sin(x / 17) * 2);
      if (t > 262) continue;
      for (let y = t + 6; y < 268; y++) { const fade = 1 - (y - t) / 80; if (b > 0.6 && bay(x, y) < fade) pt(mid, x, y, '#3e5e96'); else if (((y + (x >> 4) * 5) % 17) === 0 && J.hash(x >> 2, y, 5) < 0.5 && bay(x, y) < fade) pt(mid, x, y, '#9ebade'); }
    }
    for (let k = -9; k < 9; k++) { const x = wfx + 20 + k, t = R(mt(x)) + 1; for (let y = t; y < 284; y++) { const h = J.hash(x, (y - x * 3) >> 4, 9); pt(mid, x, y, Math.abs(k + 0.5) > 8 ? '#8fb4e0' : h < 0.25 ? '#c2dcf6' : h > 0.7 ? '#ffffff' : '#e6f3ff'); } }
    for (let x = 0; x < W; x += 5) { const t = mt(x); if (t < 240 && Math.abs(x - wfx - 20) > 13) mdisc(x + r2() * 3, t - 1 + r2() * 2, 4 + r2() * 5); }
    shade(mid, ['#368466', '#4ea276', '#78c488', '#a2dc98'], { rim: 2, sh: 2 });
    for (let i = 0; i < 30; i++) { const x = (i * 43 + 11) % W, t = mt(x); if (t < 236 && Math.abs(x - wfx - 20) > 16) K.tree(mid, x, R(t) + 1, 12 + (i * 7) % 9, ['#2c6e5e', '#368466', '#4ea276'], 'pine'); }
    for (let x = 0; x < W; x += 8) mdisc(x + r2() * 5, 286 + r2() * 6, 6 + r2() * 7);
    mclump(wfx + 20, 280, 22, 6, 12, 5, 10, r2);
    mcol(() => 290);
    shade(mid, ['#c2dcf4', '#deeefc', '#ffffff'], { rim: 3, sh: 2 });
    // near: boulders, pines, spray
    const near = mk(), r3 = J.rng(74), nf = ridge(335, 12, [2, 3, 7]);
    const ng = (x) => 292 - nf(x) - Math.max(0, nf(x * 3 + 50)) * 0.8;
    for (let i = 0; i < 26; i++) { const x = (i * 67 + 23) % W; if (nf(x) > -2) K.tree(near, x, R(ng(x)) + 2, 26 + (i * 11) % 22, ['#16403e', '#1f584a', '#2f7658'], 'pine'); }
    for (let x = 0; x < W; x += 16) mdisc(x + r3() * 10, ng(x) + 2, 5 + r3() * 8);
    mcol(ng);
    shade(near, ['#213e58', '#2d546c', '#44728a', '#6090a2'], { rim: 3 });
    for (let x = 0; x < W; x += 6) { const y = ng(x); if (J.hash(x, 2, 6) < 0.5) mdisc(x, y, 3 + J.hash(x, 1, 1) * 4); }
    shade(near, ['#1f5a4a', '#2c7458', '#479266', '#6cb478'], { rim: 2, sh: 2 });
    fog(near, 290, H - 1, '#cfe2f4', 0.05, 0.6);
    return { sky, layers: [{ B: clouds, f: 0.03, yf: 0.03, drift: 3 }, { B: far, f: 0.08, yf: 0.07 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.44, yf: 0.32, off: 36 }], particles: 'mist' };
  };

  S.canopy = () => {
    const sky = grad(['#a8487a', '#dc6452', '#f29a4e', '#fbca6c', '#fff0b0'], [0, 0.25, 0.5, 0.76, 1]);
    for (let i = 0; i < 7; i++) { const y = 96 + i * 17 + (i % 2) * 5, x0 = (i * 211) % W, w = 120 + (i * 37) % 90; dfill(sky, x0, y, x0 + w, y + 2 + (i % 2), i % 3 ? '#f8b870' : '#e87e5c', (x) => 0.85 * Math.sin(PI * (x - x0) / w)); }
    halo(sky, 215, 224, 22, 120, '#ffe7a0', 0.85); halo(sky, 215, 224, 22, 58, '#fff6d0', 0.8);
    orb(sky, 215, 224, 23, ['#ffe9a0', '#fff6cc', '#ffffee']);
    const leafy = (B, rnd, n, y0, y1, pal, rim) => { for (let i = 0; i < n; i++) mclump(i * (W / n) + rnd() * 20, y0 + rnd() * (y1 - y0), 24, 12, 8, 6, 13, rnd); shade(B, pal, { rim: rim || 3 }); };
    // far: colossal trunks melting into the glow
    const far = mk(), r1 = J.rng(81);
    for (let i = 0; i < 7; i++) { const x = i * 92 + r1() * 40, w = 16 + r1() * 22; mrect(x, 0, w, H); mline(x + w / 2, 150 + r1() * 60, x + w / 2 + (r1() < 0.5 ? -1 : 1) * (50 + r1() * 30), 100 + r1() * 40, 4, 2); }
    shade(far, ['#da8258', '#e69460', '#f2ac68'], { rim: 3 });
    leafy(far, r1, 14, 40, 110, ['#d07a56', '#de8c5c', '#eea464'], 3);
    for (let x = 0; x < W; x += 9) mdisc(x + r1() * 6, 268 + r1() * 12, 8 + r1() * 8);
    mcol(() => 276); shade(far, ['#d07a56', '#de8c5c', '#eea464'], { rim: 3 });
    // village layer: trunks with huts and rope bridges
    const vil = mk(), r2 = J.rng(82), vp = ['#a25650', '#bc6a54', '#da8a5c'], tx = [];
    for (let i = 0; i < 5; i++) {
      const x = i * 128 + 30 + r2() * 50, w = 20 + r2() * 10; tx.push([x, w]);
      pillar(vil, x, 0, H, w, vp, { bark: 6 });
      for (let y = 0; y < H; y++) pt(vil, R(x - w / 2), y, '#f6b86a');
    }
    for (let i = 0; i < 5; i++) {
      const [x, w] = tx[i], n = tx[(i + 1) % 5], bx = n[0] + (i === 4 ? W : 0), y = 170 + ((i * 37) % 50), y2 = 170 + (((i + 1) % 5 * 37) % 50);
      rope(vil, x + w / 2, y - 9, bx - n[1] / 2, y2 - 9, 9, '#8a4a4a');
      const pl = rope(vil, x + w / 2, y, bx - n[1] / 2, y2, 10, '#8a4a4a', 4);
      for (const [X, Y] of pl) { pt(vil, X, Y + 1, '#c87a52'); pt(vil, X + 1, Y + 1, '#c87a52'); for (let k = 1; k < 9; k += 2) pt(vil, X, Y - k, '#a25650'); }
      // hut on a platform around the trunk
      const hy = y + 2, hw = w + 22;
      rect(vil, x - hw / 2, hy, hw, 3, '#8a4a4a'); rect(vil, x - hw / 2, hy, hw, 1, '#da8a5c');
      line(vil, x - hw / 2 + 2, hy + 3, x - w / 2, hy + 14, '#8a4a4a'); line(vil, x + hw / 2 - 2, hy + 3, x + w / 2, hy + 14, '#8a4a4a');
      const sx = R(x + (i % 2 ? 1 : -1) * (w / 2 + 3) - 8);
      rect(vil, sx, hy - 15, 17, 15, '#b0604e'); rect(vil, sx, hy - 15, 2, 15, '#da8a5c'); rect(vil, sx + 14, hy - 15, 3, 15, '#8a4a4a');
      for (let k = 0; k < 12; k++) rect(vil, sx - 4 + k, hy - 16 - k, 25 - k * 2, 1, k % 3 === 2 ? '#7a4048' : '#96504c');
      for (let k = 0; k < 12; k++) pt(vil, sx - 4 + k, hy - 16 - k, '#da8a5c');
      rect(vil, sx + 6, hy - 10, 5, 6, '#fff2a8'); rect(vil, sx + 6, hy - 10, 5, 1, '#ffd070'); pt(vil, sx + 8, hy - 8, '#ffd070'); halo(vil, sx + 8, hy - 7, 3, 12, '#ffd070', 0.5, true);
    }
    leafy(vil, r2, 12, 20, 80, ['#7c6240', '#9a7e44', '#c2a24e', '#e6c660'], 3);
    // main: giant boughs, lanterns
    const mid = mk(), r3 = J.rng(83), mp = ['#46283e', '#623448', '#88484c'];
    const lantern = (B, x, y, len, big) => {
      for (let k = 0; k < len; k++) pt(B, x, y + k, '#46283e');
      const ly = y + len, s = big ? 1 : 0;
      halo(B, x, ly + 4, 3, 13 + s * 4, '#ffb050', 0.55);
      rect(B, x - 1, ly, 3, 1, '#46283e'); rect(B, x - 2 - s, ly + 1, 5 + s * 2, 6 + s, '#f0843a'); rect(B, x - 1 - s, ly + 2, 3 + s * 2, 4 + s, '#ffd060'); rect(B, x - s, ly + 3, 1 + s, 2, '#fff6c0'); rect(B, x - 1, ly + 7 + s, 3, 1, '#46283e'); pt(B, x, ly + 8 + s, '#c8503a');
    };
    const hang = [];
    for (let i = 0; i < 3; i++) {
      const x = i * 213 + 60 + r3() * 60, w = 40 + r3() * 16;
      const ends = [];
      for (let k = 0; k < 3; k++) { const s = (k + i) % 2 ? 1 : -1, y = 70 + k * 62 + r3() * 20, ex = x + s * (70 + r3() * 40), ey = y - 26 - r3() * 22; mline(x, y + 10, x + s * w * 0.6, y, 9, 7); mline(x + s * w * 0.6, y, ex, ey, 7, 2.5); hang.push([x + s * (w * 0.6 + 14 + r3() * 30), y - 2, 10 + r3() * 24]); ends.push([ex, ey]); }
      shade(mid, ['#46283e', '#623448', '#88484c', '#e09654'], { rim: 2 });
      for (const [ex, ey] of ends) mclump(ex, ey - 4, 28, 12, 11, 7, 13, r3);
      shade(mid, ['#34303a', '#4a463c', '#6c6a3e', '#a89a48'], { rim: 3 });
      pillar(mid, x, 0, H, w, mp, { bark: 7, wf: (y) => w + Math.sin(y / 37 + i) * 3 });
      for (let y = 0; y < H; y++) { const X = R(x - (w + Math.sin(y / 37 + i) * 3) / 2); pt(mid, X, y, '#f2a858'); if (bay(X, y) < 0.5) pt(mid, X + 1, y, '#d07a50'); }
    }
    for (const [x, y, len] of hang) lantern(mid, R(x), R(y) + 4, R(len), true);
    // near: dark leaf banks and boughs
    const near = mk(), r4 = J.rng(84), np = ['#221a2e', '#32243a', '#4c3440', '#805246'];
    for (let i = 0; i < 3; i++) { const x = i * 213 + 150 + r4() * 50; mline(x - 90, 330, x, 268, 10, 7); mline(x, 268, x + 70, 250, 7, 3); mclump(x + 70, 246, 26, 10, 9, 7, 12, r4); }
    for (let x = 0; x < W; x += 9) mdisc(x + r4() * 6, 290 + r4() * 10 + Math.sin(x / 50) * 8, 8 + r4() * 8);
    mcol(() => 298); shade(near, np, { rim: 3 });
    // top: hanging leaves and a string of lanterns
    const top = mk(), r5 = J.rng(85);
    for (let i = 0; i < 22; i++) mclump(i * 30 + r5() * 16, 6 + r5() * 16, 20, 11, 7, 6, 12, r5);
    shade(top, ['#2a2032', '#3c2c3a', '#5c4040', '#946444'], { rim: 2 });
    for (let i = 0; i < 4; i++) { const pts = rope(top, i * 160, 26, i * 160 + 160, 26, 22, '#3c2c3a', 32); for (const [X, Y] of pts) lantern(top, X, Y + 1, 3, false); }
    return { sky, layers: [{ B: far, f: 0.05, yf: 0.04 }, { B: vil, f: 0.14, yf: 0.12 }, { B: mid, f: 0.28, yf: 0.22 }, { B: near, f: 0.46, yf: 0.32, off: 30 }, { B: top, f: 0.62, yf: 0.4, top: true }], particles: 'leaves', shafts: true };
  };

  // =====================================================================================
  // WORLD 4: SPOOKMOOR
  // =====================================================================================
  // pumpkin with ribs; pal = [dark, mid, light, stem], face = glow colours or null
  function pumpkin(B, x, y, rx, ry, pal, face) {
    for (let dy = -ry; dy <= ry; dy++) {
      const v = dy / ry, hw = rx * Math.sqrt(Math.max(0, 1 - v * v));
      for (let dx = -R(hw); dx <= R(hw); dx++) {
        const u = dx / (hw + 0.01), X = x + dx, Y = y + dy;
        let c = pal[1];
        if (u + v < -0.55 && (u + v < -0.8 || bay(X, Y) < 0.5)) c = pal[2];
        else if (u > 0.55 || v > 0.6 || (u + v > 0.7 && bay(X, Y) < 0.5)) c = pal[0];
        if (rx > 4 && Math.abs(Math.abs(u) - 0.5) < 0.5 / hw) c = pal[0];
        pt(B, X, Y, c);
      }
    }
    rect(B, x - 1, y - ry - 2, 2, 3, pal[3]); if (rx > 6) pt(B, x + 1, y - ry - 3, pal[3]);
    if (face) {
      const s = Math.max(1, R(rx / 5));
      for (const e of [-1, 1]) for (let k = 0; k <= s; k++) rect(B, x + e * R(rx * 0.42) - k, y - R(ry * 0.3) + k - s, k * 2 + 1, 1, face[k === s ? 1 : 0]);
      for (let k = -R(rx * 0.6); k <= R(rx * 0.6); k++) { const zy = y + R(ry * 0.35) + ((k + 100) % 4 < 2 ? 0 : 1); pt(B, x + k, zy, face[0]); pt(B, x + k, zy + 1, face[1]); if (Math.abs(k) < rx * 0.4) pt(B, x + k, zy + 2, face[1]); }
    }
  }

  S.pumpkin = () => {
    const sky = grad(['#141034', '#2c1c4e', '#5c2c56', '#a8483e', '#e8843a'], [0, 0.3, 0.58, 0.82, 1]);
    stars(sky, 90, 91, 50, 190, ['#ffe8c0', '#a888b8', '#6c5890']);
    halo(sky, 150, 172, 34, 100, '#b85a44', 0.6); halo(sky, 150, 172, 34, 58, '#e89a50', 0.6);
    orb(sky, 150, 172, 36, ['#e8964a', '#f8c468', '#ffe8a0'], 5);
    for (let i = 0; i < 6; i++) { const y = 150 + i * 10 + (i % 2) * 4, x0 = 60 + ((i * 67) % 110), w = 110 + i * 14; dfill(sky, x0, y, x0 + w, y + 2, i % 2 ? '#5c2c56' : '#7c3650', (x) => 0.85 * Math.sin(PI * (x - x0) / w)); }
    for (const [bx, by] of [[196, 150], [214, 162], [108, 138]]) { rect(sky, bx - 3, by, 7, 1, '#2c1c4e'); pt(sky, bx - 4, by + 1, '#2c1c4e'); pt(sky, bx + 4, by + 1, '#2c1c4e'); pt(sky, bx, by - 1, '#2c1c4e'); pt(sky, bx - 2, by + 1, '#2c1c4e'); pt(sky, bx + 2, by + 1, '#2c1c4e'); }
    // far: hills, bare trees, a barn and a windmill against the glow
    const far = mk(), r1 = J.rng(92), hf = ridge(341, 22, [1, 2, 3, 5]), fy = (x) => 244 - hf(x) - 8;
    for (let i = 0; i < 14; i++) { const x = i * 46 + r1() * 24; if (i % 5 !== 2) mtree(x, fy(x) + 3, 10 + r1() * 9, -PI / 2 + (r1() - 0.5) * 0.3, 1.6, 3, r1, 0.4); }
    { const x = 108, b = R(fy(x)) + 4; mrect(x, b - 22, 34, 22); mpoly([[x - 3, b - 22], [x + 37, b - 22], [x + 30, b - 32], [x + 17, b - 38], [x + 4, b - 32]]); mrect(x + 40, b - 30, 9, 30); mell(x + 44, b - 30, 5, 4); }
    { const x = 470, b = R(fy(x)) + 4; mpoly([[x - 7, b], [x + 7, b], [x + 4, b - 34], [x - 4, b - 34]]); mpoly([[x - 6, b - 34], [x + 6, b - 34], [x, b - 42]]); for (let k = 0; k < 4; k++) { const a = 0.5 + k * PI / 2; mline(x, b - 33, x + Math.cos(a) * 24, b - 33 + Math.sin(a) * 24, 0.5, 0.5); mline(x + Math.cos(a) * 9 - Math.sin(a) * 2, b - 33 + Math.sin(a) * 9 + Math.cos(a) * 2, x + Math.cos(a) * 24 - Math.sin(a) * 3, b - 33 + Math.sin(a) * 24 + Math.cos(a) * 3, 1.4, 1.8); } }
    mcol(fy);
    shade(far, ['#36204e', '#42285a', '#583264', '#743c66'], { rim: 2, haze: '#8c4452', h0: 222, h1: 286, hm: 0.7 });
    rect(far, 120, R(fy(108)) - 9, 3, 4, '#ffc85a'); rect(far, 131, R(fy(108)) - 9, 3, 4, '#ffc85a'); rect(far, 469, R(fy(470)) - 12, 2, 3, '#ffc85a');
    // mid: the pumpkin field, scarecrows, a crooked fence
    const mid = mk(), r2 = J.rng(93), mf = ridge(342, 9, [2, 3, 4]), my = (x) => 262 - mf(x);
    const crow = (x) => {
      const b = R(my(x)) + 2, t = b - 46;
      mrect(x - 1, t, 2, 46); mline(x - 15, t + 12, x + 15, t + 11, 1.2, 1.2);
      mpoly([[x - 8, t + 10], [x + 8, t + 10], [x + 10, t + 30], [x + 3, t + 27], [x - 2, t + 32], [x - 9, t + 28]]);
      mdisc(x, t + 5, 4.5); mpoly([[x - 8, t + 2], [x + 8, t + 2], [x + 2, t - 9], [x - 1, t - 8]]);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) mline(x + s * 15, t + 12, x + s * (19 + k), t + 9 + k * 3, 0.5, 0.5);
    };
    for (let i = 0; i < 3; i++) crow(i * 213 + 80);
    for (let i = 0; i < 34; i++) { const x = i * 19 + ((i * 7) % 5); if (i % 11 > 7) continue; const b = my(x), h = 13 + (i % 3) * 2 - (i % 7 === 3 ? 5 : 0); mrect(x, b - h, 2, h + 4); mpoly([[x - 1, b - h], [x + 3, b - h], [x + 1, b - h - 3]]); if (i % 11 < 7) { mline(x, b - h + 4, x + 19, my(x + 19) - h + 3 + (i % 2) * 2, 0.6, 0.6); mline(x, b - h + 9, x + 19, my(x + 19) - h + 9, 0.6, 0.6); } }
    mcol(my);
    shade(mid, ['#1e1434', '#2a1a40', '#3c2650', '#54325c'], { rim: 2, haze: '#1e1434', h0: 270, h1: 330, hm: 0.5 });
    for (let i = 0; i < 3; i++) { const x = i * 213 + 80, t = R(my(x)) - 44; pt(mid, x - 2, t + 5, '#ffb040'); pt(mid, x + 2, t + 5, '#ffb040'); rect(mid, x - 7, t + 2, 15, 1, '#54325c'); }
    for (let j = 0; j < 5; j++) for (let x = 0; x < W; x++) { const y = my(x) + 5 + j * 6 + Math.sin(x / 40 + j) * 2; if (bay(x, R(y)) < 0.45) pt(mid, x, y, '#3c2650'); }
    for (let i = 0; i < 44; i++) { const x = (i * 37 + 11) % W, j = i % 4, y = my(x) + 3 + j * 6 + (i % 3); pumpkin(mid, x, R(y), 4 + (j > 1 ? 1 : 0), 3 + (j > 2 ? 1 : 0), ['#74342e', '#a8522c', '#d07a32', '#3a4a34']); }
    // near: big jack-o'-lanterns, vines, cornstalks
    const near = mk(), r3 = J.rng(94), nf = ridge(343, 6, [2, 3, 5]), ny = (x) => 296 - nf(x);
    for (let i = 0; i < 36; i++) { const x = i * 18 + r3() * 8; if ((i % 9) < 4) continue; const h = 40 + r3() * 26, b = ny(x); for (let k = 0; k < h; k++) { pt(near, x + Math.sin(k / 15) * 1.5, b - k, '#2a1a3a'); pt(near, x + 1 + Math.sin(k / 15) * 1.5, b - k, '#1a1028'); } for (let k = 12; k < h; k += 9) { const s = (k / 9 | 0) % 2 ? 1 : -1; for (let t = 0; t < 12; t++) { pt(near, x + s * t, b - k - 4 + t * t * 0.07 - t * 0.5, '#2a1a3a'); pt(near, x + s * t, b - k - 3 + t * t * 0.07 - t * 0.5, '#1a1028'); } } rect(near, x - 1, b - h - 4, 3, 6, '#4a3040'); }
    mcol(ny); shade(near, ['#100a1e', '#18102a', '#261a3c', '#34224a'], { rim: 2 });
    const pp = ['#5c2a2c', '#8e4428', '#b8642c', '#2c3a2c'];
    for (let i = 0; i < 9; i++) {
      const x = i * 71 + 20 + r3() * 26, big = i % 3 === 0, rx = big ? 15 : 8 + r3() * 4, ry = R(rx * 0.78), y = R(ny(x)) - ry + 3;
      if (big) halo(near, x, y, rx, rx + 14, '#a84a2a', 0.4);
      pumpkin(near, R(x), y, R(rx), ry, pp, big ? ['#ffd060', '#ff8a2a'] : null);
      for (let t = 0; t < 26; t++) { const vx = x + rx + t, vy = y + ry - 2 - Math.sin(t / 4) * 3; pt(near, vx, vy, '#2c3a2c'); if (t % 8 === 4) { rect(near, vx - 1, vy - 3, 4, 2, '#3a4c34'); pt(near, vx, vy - 4, '#3a4c34'); } }
    }
    // top: gnarled boughs with the last leaves
    const top = mk(), r4 = J.rng(95);
    for (let i = 0; i < 5; i++) mtree(i * 128 + r4() * 60, 2, 30 + r4() * 16, PI / 2 + (r4() - 0.5) * 1.6, 4.5, 3, r4, 0.7);
    mrect(0, 0, W, 13); shade(top, ['#0c0818', '#160e24', '#241634'], { rim: 2, sh: 0, keep: true });
    for (let i = 0; i < 70; i++) { const x = (i * 97) % W, y = 16 + ((i * 53) % 60); if (M[y * W + x] && !M[(y + 3) * W + x]) { rect(top, x, y + 2, 2, 3, i % 3 ? '#8a3e28' : '#b8642c'); pt(top, x + 1, y + 5, '#5c2a2c'); } }
    mclear();
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.44, yf: 0.32, off: 34 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'leaves' };
  };

  S.graveyard = () => {
    const sky = grad(['#0c1024', '#182040', '#2c3c5c', '#52647c', '#7c8c98'], [0, 0.3, 0.58, 0.84, 1]);
    stars(sky, 60, 101, 50, 170, ['#e0e8ff', '#8090b8', '#56648c']);
    halo(sky, 250, 130, 12, 70, '#3c5070', 0.6); halo(sky, 250, 130, 12, 30, '#8098b8', 0.6);
    orb(sky, 250, 130, 14, ['#a8b8d0', '#dfe8f4', '#ffffff'], 3);
    const rcl = J.rng(102);
    for (let i = 0; i < 7; i++) { const x = i * 92 + rcl() * 40, y = 120 + rcl() * 50; mclump(x, y, 40, 5, 12, 4, 9, rcl); }
    mclump(262, 138, 34, 3, 10, 3, 6, rcl);
    shade(sky, ['#1a2644', '#243254', '#34466a', '#465a80'], { rim: 2, sh: 2 });
    // far: the chapel on its hill
    const far = mk(), r1 = J.rng(103), hj = ridge(351, 5, [3, 5, 8]);
    const hy = (x) => { const d = Math.abs(wx(x - 330 + W / 2) - W / 2) / 190; return 258 - Math.max(0, 1 - d * d) * 50 - hj(x); };
    { const x = 310, b = R(hy(330)) + 3; mrect(x, b - 26, 44, 26); mpoly([[x - 3, b - 26], [x + 47, b - 26], [x + 22, b - 44]]); mrect(x + 34, b - 58, 14, 58); mpoly([[x + 32, b - 58], [x + 50, b - 58], [x + 41, b - 92]]); mrect(x + 40, b - 100, 2, 10); mrect(x + 37, b - 97, 8, 2); }
    for (let i = 0; i < 12; i++) { const x = i * 53 + r1() * 30; if (Math.abs(x - 332) > 46) mtree(x, hy(x) + 3, 12 + r1() * 12, -PI / 2 + (r1() - 0.5) * 0.4, 1.8, 3, r1, 0.5); }
    for (let i = 0; i < 40; i++) { const x = i * 16 + ((i * 7) % 9), b = hy(x) + 1; if (Math.abs(x - 332) < 30) continue; if (i % 3 === 0) { mrect(x, b - 8, 1, 8); mrect(x - 2, b - 6, 5, 1); } else { mrect(x, b - 5, 4, 5); mrect(x + 1, b - 6, 2, 1); } }
    mcol(hy);
    shade(far, ['#24344e', '#2c3e5e', '#3a5070', '#4c6482'], { rim: 2, haze: '#607288', h0: 226, h1: 280, hm: 0.8 });
    { const b = R(hy(330)) + 3; for (let k = 0; k < 3; k++) { rect(far, 316 + k * 9, b - 18, 3, 8, '#e8cc80'); pt(far, 317 + k * 9, b - 19, '#e8cc80'); } rect(far, 349, b - 46, 4, 7, '#e8cc80'); pt(far, 350, b - 47, '#e8cc80'); halo(far, 351, b - 43, 3, 12, '#8a8a70', 0.5, true); }
    // tombs: mask builders
    const tomb = (x, b, w, h, tilt, kind) => {
      const sh = (y) => x + (b - y) * tilt;
      if (kind === 0) { for (let y = b - h; y <= b + 3; y++) mrow(y, sh(y) - w / 2, sh(y) + w / 2); mdisc(sh(b - h), b - h, w / 2); }
      else if (kind === 1) { const a = Math.max(2, w / 4); for (let y = b - h - w / 2; y <= b + 3; y++) mrow(y, sh(y) - a / 2, sh(y) + a / 2); for (let y = 0; y < a; y++) mrow(b - h * 0.72 + y, sh(b - h * 0.72) - w / 2, sh(b - h * 0.72) + w / 2); if (w > 14) { mdisc(sh(b - h * 0.7), b - h * 0.7 + a / 2, w / 3.2); cut(() => mdisc(sh(b - h * 0.7), b - h * 0.7 + a / 2, w / 3.2 - a * 0.7)); for (let y = b - h - w / 2; y <= b; y++) mrow(y, sh(y) - a / 2, sh(y) + a / 2); for (let y = 0; y < a; y++) mrow(b - h * 0.72 + y, sh(b - h * 0.72) - w / 2, sh(b - h * 0.72) + w / 2); } mrect(sh(b) - w / 2, b - 2, w, 5); }
      else if (kind === 2) { for (let y = b - h; y <= b + 3; y++) { const u = (y - (b - h)) / h; mrow(y, sh(y) - w * (0.28 + u * 0.22), sh(y) + w * (0.28 + u * 0.22)); } mpoly([[sh(b - h) - w * 0.28, b - h], [sh(b - h) + w * 0.28, b - h], [sh(b - h), b - h - w * 0.5]]); mrect(sh(b) - w * 0.7, b - 3, w * 1.4, 6); }
      else { for (let y = b - h; y <= b + 3; y++) mrow(y, sh(y) - w / 2, sh(y) + w / 2); mrect(sh(b - h) - w / 2 - 2, b - h - 3, w + 4, 3); }
    };
    // mid: rows of crooked graves, railings, a mausoleum, fog
    const mid = mk(), r2 = J.rng(104), mf = ridge(352, 7, [2, 3, 5]), my = (x) => 266 - mf(x);
    for (let x = 0; x < W; x += 6) { const run = (x / 6 | 0) % 34; if (run > 21) continue; const b = my(x); mrect(x, b - 24, 1, 26); mpoly([[x - 1, b - 24], [x + 2, b - 24], [x, b - 28]]); if (run < 21) { mline(x, b - 20, x + 6, my(x + 6) - 20, 0.5, 0.5); mline(x, b - 5, x + 6, my(x + 6) - 5, 0.5, 0.5); } }
    { const x = 500, b = R(my(510)) + 2; mrect(x, b - 34, 46, 34); mpoly([[x - 4, b - 34], [x + 50, b - 34], [x + 23, b - 48]]); mrect(x - 3, b - 4, 52, 4); mrect(x + 22, b - 56, 2, 10); mrect(x + 19, b - 53, 8, 2); cut(() => { mrect(x + 17, b - 22, 12, 22); mdisc(x + 23, b - 22, 6); }); }
    for (let i = 0; i < 26; i++) { const x = i * 24.6 + r2() * 10; if (x > 486 && x < 560) continue; tomb(x, my(x), 9 + r2() * 5, 12 + r2() * 12, (r2() - 0.5) * 0.3, (i * 7) % 4); }
    mcol(my);
    shade(mid, ['#182640', '#223452', '#324a6a', '#486484'], { rim: 2, haze: '#182640', h0: 270, h1: 330, hm: 0.5 });
    { const b = R(my(510)) + 2; for (let y = b - 22; y < b; y++) for (let k = 0; k < 12; k++) pt(mid, 517 + k, y, bay(517 + k, y) < 0.3 ? '#182640' : '#0e1830'); }
    for (let i = 0; i < 60; i++) { const x = (i * 43) % W, b = my(x); pt(mid, x, b - 1, '#324a6a'); pt(mid, x + 1, b - 2, '#324a6a'); pt(mid, x - 1, b - 1, '#223452'); }
    mist(mid, 256, 9, '#8496aa', 0.5, 105); mist(mid, 276, 12, '#6c8098', 0.55, 106);
    // near: great headstones and a dead tree
    const near = mk(), r3 = J.rng(107), nf = ridge(353, 5, [2, 3, 7]), ny = (x) => 296 - nf(x);
    for (let i = 0; i < 2; i++) { const x = 150 + i * 330; mline(x, 300, x + 6, 236, 9, 6); mtree(x + 6, 238, 44, -PI / 2 + (i ? 0.3 : -0.3), 5.5, 4, r3, 0.6); }
    const big = [];
    for (let i = 0; i < 9; i++) { const x = i * 71 + 16 + r3() * 24, w = 20 + r3() * 12, h = 28 + r3() * 22, k = (i * 5) % 4, tl = (r3() - 0.5) * 0.24; if (Math.abs(x - 150) < 26 || Math.abs(x - 480) < 26) continue; tomb(x, ny(x), w, h, tl, k); big.push([x, ny(x), w, h, tl, k]); }
    mcol(ny);
    shade(near, ['#0a1020', '#111b30', '#1e2e48', '#30445e'], { rim: 2 });
    for (const [x, b, w, h, tl, k] of big) if (k === 0 || k === 3) for (let j = 0; j < 3; j++) { const y = b - h * 0.75 + j * 5; rect(near, x + (b - y) * tl - w * 0.28, y, w * 0.56 - (j === 2 ? 4 : 0), 1, '#0a1020'); }
    for (let i = 0; i < 80; i++) { const x = (i * 29) % W, b = ny(x); line(near, x, b, x + (i % 3) - 1, b - 3 - (i % 4), '#1e2e48'); }
    fog(near, 284, H - 1, '#56687e', 0.0, 0.5);
    // top: dead boughs
    const top = mk(), r4 = J.rng(108);
    for (let i = 0; i < 6; i++) mtree(i * 107 + r4() * 50, 2, 28 + r4() * 18, PI / 2 + (r4() - 0.5) * 1.7, 4.5, 3, r4, 0.7);
    mrect(0, 0, W, 12); shade(top, ['#070b18', '#0d1424', '#182438'], { rim: 2, sh: 0 });
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.44, yf: 0.32, off: 30 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'fog' };
  };

  // pointed (lancet) arch half-width at row y; spring = y where the curve starts
  const lancet = (y, spring, w) => (y >= spring ? w / 2 : Math.sqrt(Math.max(0, w * w - (spring - y) * (spring - y))) - w / 2);

  S.manor = () => {
    // wallpaper with a damask repeat above dark panelling
    const sky = grad(['#1a1024', '#281832', '#33203e', '#2c1a34'], [0, 0.3, 0.7, 1]);
    for (let y = 0; y < 246; y++) for (let x = 0; x < W; x++) {
      const cxm = ((x + ((y / 24 | 0) % 2) * 10) % 20) - 10, cym = (y % 24) - 12, d = Math.abs(cxm) * 1.5 + Math.abs(cym);
      if (d < 7 && d > 3.5) pt(sky, x, y, '#3c2648'); else if (d <= 1.2) pt(sky, x, y, '#44304e');
      else if (x % 20 === 10 && bay(x, y) < 0.3) pt(sky, x, y, '#231530');
    }
    for (let y = 246; y < H; y++) for (let x = 0; x < W; x++) { const k = x % 40, j = y - 246; let c = '#2a1822'; if (j < 2) c = '#5a3a3a'; else if (j < 5) c = '#3e2630'; else if (k < 2 || j === 12) c = '#1c0e18'; else if (k === 2 || j === 13) c = '#3e2630'; else if (k > 8 && k < 34 && j > 20 && j < 60) c = (k === 9 || j === 21) ? '#1c0e18' : (k === 33 || j === 59) ? '#3e2630' : '#24141e'; pt(sky, x, y, c); }
    // far: storm windows, portraits, sconces
    const far = mk(), r1 = J.rng(111);
    for (let i = 0; i < 4; i++) {
      const cx = 60 + i * 160, spring = 138, base = 236, w = 46;
      halo(far, cx, 180, 30, 74, '#3a3260', 0.45);
      for (let y = 90; y <= base + 4; y++) { const hw = y > base ? w / 2 + 6 : lancet(y, spring, w + 10); if (hw > 0) mrow(y, cx - hw, cx + hw); }
      shade(far, ['#33283e', '#463850', '#5e4e66', '#786880'], { rim: 2, sh: 2 });
      const rw = J.rng(120 + i);
      for (let y = 96; y < base; y++) {
        const hw = lancet(y, spring, w); if (hw <= 0) continue;
        for (let x = R(cx - hw); x <= R(cx + hw); x++) {
          const t = (y - 96) / 140; let c = bay(x, y) < t * 1.3 - 0.1 ? '#3c5280' : bay(x, y) < t * 2.2 ? '#2c3e6a' : '#1c2a50';
          if (J.hash(x - y, (y >> 3), 4) < 0.06 && y % 2) c = '#5a74a4';
          pt(far, x, y, c);
        }
      }
      for (let k = 0; k < 5; k++) { const bx = cx - 18 + rw() * 30, by = 120 + rw() * 60; for (let d = -9; d <= 9; d++) for (let e = -3; e <= 3; e++) if ((d * d) / 81 + (e * e) / 9 < 1 && Math.abs(bx + d - cx) < lancet(by + e, spring, w) - 1) pt(far, bx + d, by + e, e < -1 ? '#4a5e8c' : '#33456e'); }
      if (i === 1) { let lx = cx - 6, ly = 104; while (ly < 200) { const nx2 = lx + (rw() - 0.4) * 12, ny2 = ly + 8 + rw() * 10; if (Math.abs(nx2 - cx) > 16) break; line(far, lx, ly, nx2, ny2, '#f0f6ff'); line(far, lx + 1, ly, nx2 + 1, ny2, '#a8c0f0'); lx = nx2; ly = ny2; } }
      if (i === 3) { halo(far, cx + 6, 150, 6, 16, '#5a74a4', 0.6, true); orb(far, cx + 6, 150, 6, ['#b8c8e0', '#e4ecf8', '#ffffff']); }
      for (let y = 96; y < base; y++) { const hw = lancet(y, spring, w); if (hw > 1) { pt(far, cx, y, '#33283e'); pt(far, cx - 1, y, '#5e4e66'); } }
      for (const yy of [spring, 172, 204]) for (let x = cx - w / 2; x < cx + w / 2; x++) { pt(far, x, yy, '#5e4e66'); pt(far, x, yy + 1, '#33283e'); }
      rect(far, cx - w / 2 - 8, base + 1, w + 16, 4, '#5e4e66'); rect(far, cx - w / 2 - 8, base + 1, w + 16, 1, '#786880'); rect(far, cx - w / 2 - 8, base + 4, w + 16, 1, '#33283e');
      // drapes
      for (const s of [-1, 1]) for (let y = 92; y < base + 2; y++) { const u = (y - 92) / 150, ww = 9 + Math.sin(u * PI) * -4 + (y > 200 ? (y - 200) * 0.1 : 0); for (let k = 0; k < ww; k++) { const X = cx + s * (w / 2 + 9 - k); pt(far, X, y, (k + (y >> 4)) % 4 === 0 ? '#32101e' : k % 4 === 2 ? '#6c2032' : '#4c1626'); } }
      for (const s of [-1, 1]) rect(far, cx + s * (w / 2 + 5) - 3, 168, 7, 2, '#b08a44');
      // portrait and sconce between the windows
      const px0 = cx + 62, py0 = 150 + (i % 2) * 8;
      rect(far, px0, py0, 34, 42, '#7c5c34'); rect(far, px0, py0, 34, 2, '#c09a4c'); rect(far, px0, py0, 2, 42, '#c09a4c'); rect(far, px0 + 32, py0, 2, 42, '#58401c'); rect(far, px0, py0 + 40, 34, 2, '#58401c');
      rect(far, px0 + 4, py0 + 4, 26, 34, '#1e1426'); rect(far, px0 + 4, py0 + 4, 26, 1, '#58401c');
      for (let y = 0; y < 16; y++) rect(far, px0 + 17 - 5 - y * 0.5, py0 + 22 + y, 10 + y, 1, i % 2 ? '#3a2444' : '#2c3444');
      disc(far, px0 + 17, py0 + 15, 5, '#8c7468'); rect(far, px0 + 12, py0 + 9, 11, 3, i % 2 ? '#2a1a20' : '#584838'); pt(far, px0 + 15, py0 + 15, '#e8d070'); pt(far, px0 + 19, py0 + 15, '#e8d070');
      const sx = cx - 62, sy = 170;
      rect(far, sx - 3, sy + 6, 7, 2, '#7c5c34'); rect(far, sx, sy + 8, 1, 6, '#58401c'); rect(far, sx - 1, sy + 1, 2, 5, '#d8d0c0'); lamp(far, sx, sy - 2, 1, '#fff6c0', '#ffc050', '#a8643c', 12);
    }
    // mid: the grand staircase and gallery
    const mid = mk(), wp = ['#1e0e18', '#2e1a24', '#46282e', '#62403c'];
    const balus = (x0, y0, x1, y1, h) => { // handrail on turned balusters between two points
      const n = Math.abs(x1 - x0);
      for (let i = 0; i <= n; i++) { const x = x0 + Math.sign(x1 - x0) * i, y = R(y0 + (y1 - y0) * i / n); rect(mid, x, y - h, 1, 3, wp[2]); pt(mid, x, y - h, wp[3]); pt(mid, x, y - h + 2, wp[0]); if (i % 7 === 3) { for (let k = 3; k < h; k++) { const bw = (k > h * 0.35 && k < h * 0.7) ? 1 : 0; rect(mid, x - bw, y - h + k, 1 + bw * 2, 1, wp[1]); pt(mid, x - bw, y - h + k, wp[2]); } } }
    };
    for (let rep = 0; rep < 2; rep++) {
      const ox = rep * 320, gy = 190;
      // flights: up from the left, gallery, down to the right
      for (let x = 0; x < 100; x++) { const st = (x / 8 | 0), y = 280 - st * 7.2; for (let yy = R(y); yy < H; yy++) pt(mid, ox + 20 + x, yy, yy === R(y) ? wp[3] : yy < y + 2 ? wp[2] : (x % 8 === 0) ? wp[0] : (yy - R(y)) > 26 + (x % 8) ? wp[0] : wp[1]); }
      for (let x = 0; x < 100; x++) { const st = (x / 8 | 0), y = gy + st * 7.2 + 4; for (let yy = R(y); yy < H; yy++) pt(mid, ox + 220 + x, yy, yy === R(y) ? wp[3] : yy < y + 2 ? wp[2] : (x % 8 === 7) ? wp[0] : (yy - R(y)) > 26 + (7 - x % 8) ? wp[0] : wp[1]); }
      rect(mid, ox + 120, gy, 100, 8, wp[1]); rect(mid, ox + 120, gy, 100, 1, wp[3]); rect(mid, ox + 120, gy + 1, 100, 1, wp[2]); rect(mid, ox + 120, gy + 7, 100, 1, wp[0]);
      for (let x = 120; x < 220; x++) for (let y = gy + 8; y < H; y++) { const a = Math.hypot(x - 170, (y - (gy + 60)) * 0.9); pt(mid, ox + x, y, (a < 38 || (y > gy + 60 && Math.abs(x - 170) < 38)) ? (a > 35 && y <= gy + 60 ? wp[2] : '#140a12') : wp[1]); }
      balus(ox + 20, 280, ox + 120, gy, 16); balus(ox + 120, gy, ox + 220, gy, 16); balus(ox + 220, gy + 4, ox + 320, gy + 94, 16);
      for (const nx of [120, 219]) { rect(mid, ox + nx - 2, gy - 22, 5, 30, wp[2]); rect(mid, ox + nx - 2, gy - 22, 1, 30, wp[3]); rect(mid, ox + nx + 2, gy - 22, 1, 30, wp[0]); disc(mid, ox + nx, gy - 25, 3, wp[3]); }
      // long-case clock on the gallery
      const kx = ox + 162;
      rect(mid, kx, gy - 54, 16, 54, wp[1]); rect(mid, kx, gy - 54, 2, 54, wp[3]); rect(mid, kx + 14, gy - 54, 2, 54, wp[0]); rect(mid, kx - 2, gy - 58, 20, 4, wp[2]); rect(mid, kx - 2, gy - 4, 20, 4, wp[2]);
      disc(mid, kx + 8, gy - 44, 5, '#c8b48c'); pt(mid, kx + 8, gy - 44, wp[0]); line(mid, kx + 8, gy - 44, kx + 8, gy - 48, wp[0]); line(mid, kx + 8, gy - 44, kx + 11, gy - 43, wp[0]);
      rect(mid, kx + 5, gy - 34, 6, 26, '#140a12'); line(mid, kx + 8, gy - 34, kx + 9, gy - 16, '#b08a44'); disc(mid, kx + 9, gy - 14, 2, '#c09a4c');
    }
    // near: columns and heavy curtains
    const near = mk(), np = ['#0e0814', '#181020', '#281a30'];
    for (let i = 0; i < 3; i++) {
      const x = i * 213 + 40;
      pillar(near, x, 0, H, 22, np, { flute: 4 });
      rect(near, x - 15, 262, 30, 8, np[1]); rect(near, x - 15, 262, 30, 1, np[2]); rect(near, x - 17, 270, 34, 50, np[1]); rect(near, x - 17, 270, 34, 1, np[2]); rect(near, x + 12, 263, 5, 57, np[0]);
      for (let y = 0; y < 250; y++) { const u = y / 250, ww = 30 - Math.sin(u * PI) * 14 + u * 8; for (let k = 0; k < ww; k++) { const X = x + 14 + k; pt(near, X, y, (k % 7) < 2 ? '#3a0e1c' : (k % 7) === 4 ? '#18060e' : '#26091a'); } }
      rect(near, x + 12, 118, 20, 3, '#7c5c34'); rect(near, x + 12, 118, 20, 1, '#c09a4c');
    }
    // top: vault ribs and candle chandeliers
    const top = mk();
    for (let i = 0; i < 4; i++) { const cx = i * 160 + 80; for (let y = 0; y < 60; y++) { const hw = lancet(y + 10, 80, 150); for (let x = cx - 80; x < cx + 80; x++) if (Math.abs(x - cx) > hw - 5) pt(top, x, y, Math.abs(x - cx) > hw - 1 && Math.abs(x - cx) <= hw ? '#34243e' : '#160e20'); } }
    for (let i = 0; i < 2; i++) {
      const cx = i * 320 + 80;
      rect(top, cx, 10, 1, 34, '#0e0814'); for (let k = 0; k < 34; k += 3) pt(top, cx + (k % 2 ? 1 : -1), 10 + k, '#281a30');
      for (let x = -22; x <= 22; x++) { const y = 50 + R(Math.sqrt(1 - (x * x) / 500) * 5); rect(top, cx + x, y, 1, 2, '#3c2c24'); pt(top, cx + x, y, '#7c5c34'); }
      line(top, cx, 44, cx - 22, 52, '#281a30'); line(top, cx, 44, cx + 22, 52, '#281a30');
      for (const dx of [-21, -11, 0, 11, 21]) { const y = 50 + R(Math.sqrt(1 - (dx * dx) / 500) * 5) - 4; rect(top, cx + dx, y, 1, 4, '#d8d0c0'); lamp(top, cx + dx, y - 2, 1, '#fff6c0', '#ffc050', '#a8643c', 9); }
    }
    return { sky, layers: [{ B: far, f: 0.1, yf: 0.08 }, { B: mid, f: 0.24, yf: 0.18 }, { B: near, f: 0.46, yf: 0.3, off: 20 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'dust' };
  };

  // shaded cog wheel with spokes. pal = [dark, mid, light, edge]
  function cog(B, cx, cy, r, n, pal, ph, spokes) {
    const th = Math.max(3, R(r * 0.13)), ri = r * 0.74, hub = Math.max(3, r * 0.24), ns = spokes || 5;
    for (let y = -r - th; y <= r + th; y++) for (let x = -r - th; x <= r + th; x++) {
      const dd = Math.hypot(x, y); if (dd > r + th) continue;
      const a = Math.atan2(y, x) + (ph || 0), tu = (((a / (PI * 2)) * n) % 1 + 1) % 1;
      if (dd > r && tu > 0.5) continue;
      if (dd < hub * 0.35) continue;
      const g = (x + y) / (dd + 0.01), X = cx + x, Y = cy + y, b = bay(X, Y) < 0.5;
      let c = pal[1];
      if (dd < ri && dd > hub) {
        if (r < 12) continue;
        const sa = (((a / (PI * 2)) * ns) % 1 + 1) % 1, sw = (Math.max(2.5, r * 0.11) / dd) * ns / (PI * 2);
        if (Math.abs(sa - 0.5) > sw) continue;
        c = Math.abs(sa - 0.5) > sw * 0.6 ? (sa < 0.5 ? pal[2] : pal[0]) : pal[1];
      } else if (dd >= ri) {
        if (dd < ri + 2) c = g < -0.3 ? pal[0] : g > 0.3 ? pal[2] : pal[1];
        else if (dd > r + th - 1.5 || dd > r - 1 && tu <= 0.5 && (tu < 0.08 || tu > 0.42)) c = g < 0 ? pal[3] : pal[0];
        else if (g < -0.7 || (g < -0.35 && b)) c = pal[2];
        else if (g > 0.7 || (g > 0.35 && b)) c = pal[0];
      } else { c = g < -0.4 ? pal[2] : g > 0.5 ? pal[0] : pal[1]; if (dd > hub - 1.2) c = g < 0 ? pal[3] : pal[0]; }
      pt(B, X, Y, c);
    }
  }

  S.clocktower = () => {
    const sky = grad(['#0a0e2c', '#16204c', '#30356a', '#6a4a6c', '#c8805a'], [0, 0.3, 0.6, 0.84, 1]);
    stars(sky, 110, 131, 40, 210, ['#fff4d8', '#9c9cd0', '#5c5c98']);
    orb(sky, 96, 132, 11, ['#c8c8e8', '#eeeefc', '#ffffff']); disc(sky, 101, 129, 10, '#16204c'); for (let y = 118; y < 142; y++) for (let x = 90; x < 113; x++) if (Math.hypot(x - 101, y - 129) <= 10.4) pt(sky, x, y, bay(x, y) < (y - 96) / 160 ? '#30356a' : '#16204c');
    // far: the sleeping city, two more clock towers
    const far = mk(), r1 = J.rng(132);
    const lit = [];
    for (let x = 0; x < W;) { const w = 7 + (r1() * 12 | 0), h = 12 + r1() * 34, y = 300 - h, roof = r1(); mrect(x, y, w, 40 + h); if (roof < 0.4) mpoly([[x - 1, y], [x + w, y], [x + w / 2, y - w * 0.6]]); else if (roof < 0.55) { mrect(x + 2, y - 5, 2, 5); } for (let k = 0; k < 4; k++) if (r1() < 0.45) lit.push([x + 2 + (r1() * (w - 4) | 0), y + 4 + (r1() * (h - 4) | 0)]); x += w + (r1() < 0.3 ? 2 : 0); }
    const tower = (x, t, w) => { mrect(x - w / 2, t, w, 300 - t); mpoly([[x - w / 2 - 2, t], [x + w / 2 + 2, t], [x, t - w * 1.6]]); mrect(x - w / 2 - 2, t + w + 6, w + 4, 2); mrect(x, t - w * 1.6 - 6, 1, 7); };
    tower(200, 196, 20); tower(520, 214, 14); tower(400, 236, 10);
    shade(far, ['#1a1e48', '#232a58', '#30386c', '#424a80'], { rim: 2, haze: '#6a4a6c', h0: 250, h1: 320, hm: 0.55 });
    for (const [x, y] of lit) { pt(far, x, y, '#ffd070'); if ((x + y) % 3 === 0) pt(far, x, y + 1, '#e89850'); }
    for (const [x, t, rr] of [[200, 206, 7], [520, 221, 5], [400, 241, 3]]) { halo(far, x, t, rr, rr + 9, '#b89a70', 0.5); disc(far, x, t, rr, '#ffe9a0'); if (rr > 3) { disc(far, x, t, rr - 1, '#fff6cc'); line(far, x, t, x, t - rr + 2, '#30386c'); line(far, x, t, x + rr - 3, t + 1, '#30386c'); } }
    // the great dial, seen from behind its glass
    const dial = mk();
    const face = (cx, cy, r) => {
      for (let y = -r - 8; y <= r + 8; y++) for (let x = -r - 8; x <= r + 8; x++) {
        const d = Math.hypot(x, y), X = cx + x, Y = cy + y, g = (x + y) / (d + 0.01);
        if (d > r + 8) continue;
        if (d > r) { pt(dial, X, Y, d > r + 6.5 || d < r + 1.5 ? (g < 0 ? '#6c5468' : '#2a2444') : g < -0.5 ? '#5a4860' : g > 0.5 ? '#342c50' : '#453a5a'); continue; }
        const a = Math.atan2(y, x), ha = (((a / (PI * 2)) * 12) % 1 + 1) % 1, ma = (((a / (PI * 2)) * 60) % 1 + 1) % 1;
        let c = bay(X, Y) < 0.75 - d / r * 0.55 ? '#4c4a86' : '#3c3a74';
        if (d > r * 0.9 || (d > r * 0.6 && d < r * 0.63)) c = '#2e2c5e';
        if (d > r * 0.66 && d < r * 0.87 && Math.abs(ha - 0.5) > 0.5 - 0.035 * (r / (d + 1)) * 1.4) c = '#1c1a40';
        if (d > r * 0.9 && d < r * 0.97 && Math.abs(ma - 0.5) > 0.38) c = '#5c5a96';
        pt(dial, X, Y, c);
      }
      const hand = (ang, len, w) => { mline(cx - Math.cos(ang) * len * 0.18, cy - Math.sin(ang) * len * 0.18, cx + Math.cos(ang) * len * 0.75, cy + Math.sin(ang) * len * 0.75, w, w * 0.8); mline(cx + Math.cos(ang) * len * 0.75, cy + Math.sin(ang) * len * 0.75, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len, w * 1.5, 0.5); };
      hand(-2.2, r * 0.56, r * 0.04); hand(-0.35, r * 0.82, r * 0.03); mdisc(cx, cy, r * 0.07);
      shade(dial, ['#12102e', '#1a183c', '#28264e'], { rim: 1, sh: 0 });
    };
    face(330, 214, 82); face(30, 250, 44);
    // mid: the going train: bronze wheels, arbors, a pendulum
    const mid = mk(), bp = ['#2c2236', '#463442', '#684c48', '#8c6c56'];
    for (const [x, y0, y1] of [[96, 0, H], [250, 0, 190], [470, 90, H], [588, 0, 230]]) { pillar(mid, x, y0, y1, 6, ['#221a2e', '#352838', '#4e3a42']); }
    rect(mid, 0, 152, W, 5, '#352838'); rect(mid, 0, 152, W, 1, '#4e3a42'); rect(mid, 0, 156, W, 1, '#221a2e'); for (let x = 6; x < W; x += 16) pt(mid, x, 154, '#4e3a42');
    for (const [x, y, r, n, ph] of [[96, 196, 44, 20, 0], [171, 236, 30, 14, 0.25], [250, 150, 26, 12, 0.1], [302, 262, 16, 10, 0], [470, 180, 52, 24, 0.05], [548, 232, 22, 10, 0.3], [588, 152, 18, 10, 0], [400, 268, 20, 10, 0.2], [18, 262, 24, 12, 0.1]]) cog(mid, x, y, r, n, bp, ph, r > 40 ? 6 : 5);
    { const x = 360; for (let y = 0; y < 232; y++) { pt(mid, x, y, '#684c48'); pt(mid, x + 1, y, '#2c2236'); } halo(mid, x, 244, 10, 20, '#6c5040', 0.35); cog(mid, x, 244, 12, 1, ['#6a4c3c', '#a07a48', '#d0a85c', '#e8c878'], 0, 5); disc(mid, x, 244, 11, '#a07a48'); disc(mid, x - 1, 243, 8, '#c49a56'); disc(mid, x - 3, 241, 3, '#e8c878'); }
    // near: riveted iron frame and chains
    const near = mk(), ip = ['#0b0a1c', '#131228', '#1f1c38'];
    for (let i = 0; i < 3; i++) {
      const x = i * 213 + 50;
      rect(near, x, 0, 14, H, ip[1]); rect(near, x, 0, 2, H, ip[2]); rect(near, x + 11, 0, 3, H, ip[0]); for (let y = 6; y < H; y += 14) { pt(near, x + 4, y, ip[2]); pt(near, x + 8, y, ip[2]); pt(near, x + 4, y + 1, ip[0]); pt(near, x + 8, y + 1, ip[0]); }
      for (let k = 0; k < 199; k++) { const X = x + 14 + k, y = 210 + k * 0.35; rect(near, X, y, 1, 7, ip[1]); pt(near, X, y, ip[2]); pt(near, X, y + 6, ip[0]); const y2 = 280 - k * 0.35; rect(near, X, y2, 1, 7, ip[1]); pt(near, X, y2, ip[2]); pt(near, X, y2 + 6, ip[0]); }
      for (let y = 0; y < 150 + i * 30; y++) { const X = x + 90 + i * 17; pt(near, X + (y % 6 < 3 ? 0 : 1), y, y % 3 === 0 ? ip[2] : ip[1]); pt(near, X + (y % 6 < 3 ? 1 : 0), y, ip[0]); }
      rect(near, x + 87 + i * 17, 150 + i * 30, 7, 9, ip[1]); rect(near, x + 87 + i * 17, 150 + i * 30, 7, 1, ip[2]); rect(near, x + 89 + i * 17, 159 + i * 30, 3, 4, ip[0]);
    }
    rect(near, 0, 296, W, 24, ip[1]); rect(near, 0, 296, W, 1, ip[2]); for (let x = 5; x < W; x += 12) pt(near, x, 300, ip[2]);
    // top: beam and bells
    const top = mk();
    rect(top, 0, 0, W, 24, '#131228'); rect(top, 0, 23, W, 1, '#0b0a1c'); rect(top, 0, 20, W, 1, '#1f1c38'); for (let x = 4; x < W; x += 10) pt(top, x, 16, '#2c2848');
    for (let i = 0; i < 5; i++) {
      const x = i * 128 + 50, s = 9 + (i % 3) * 4, y = 30;
      rect(top, x - 1, 24, 2, 7, '#1f1c38');
      for (let k = 0; k < s * 1.5; k++) { const u = k / (s * 1.5), hw = R(s * (0.45 + 0.5 * u * u + (u > 0.85 ? 0.15 : 0))); for (let d = -hw; d <= hw; d++) pt(top, x + d, y + k, d < -hw * 0.5 ? '#6a5244' : d > hw * 0.4 ? '#261e30' : '#44343c'); pt(top, x - hw, y + k, '#8c6c56'); }
      rect(top, x - 1, y + s * 1.5, 3, 3, '#261e30');
    }
    return { sky, layers: [{ B: far, f: 0.05, yf: 0.04 }, { B: dial, f: 0.12, yf: 0.1 }, { B: mid, f: 0.26, yf: 0.2 }, { B: near, f: 0.46, yf: 0.32, off: 24 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'dust' };
  };

  S.opera = () => {
    const sky = grad(['#16080f', '#2c0e18', '#481622', '#3a111b', '#200a11'], [0, 0.3, 0.6, 0.85, 1]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x % 32) - 16, v = ((y + ((x / 32 | 0) % 2) * 16) % 32) - 16, d = Math.abs(u) + Math.abs(v); if (d === 9 || d < 2) { if (bay(x, y) < 0.7) pt(sky, x, y, '#5a1c28'); } }
    // far: three gilded tiers of boxes
    const far = mk(), gp = ['#6e4e34', '#96743f', '#c09c54', '#e0c478'];
    for (let t = 0; t < 3; t++) {
      const py = 128 + t * 54; // parapet top
      for (let x = 0; x < W; x++) {
        const bx = x % 64, sag = R(Math.sin((bx / 64) * PI) * 3);
        for (let y = py - 34; y < py; y++) { let c = bay(x, y) < (py - y) / 50 ? '#1a060e' : '#260a14'; const dr = 8 + Math.abs(bx - 32) * 0.35 - (py - 34 - y) * 0; if (y - (py - 34) < 12 - Math.sin((bx / 64) * PI) * 8) c = (bx + y) % 5 === 0 ? '#4c1220' : '#7a1c2c'; pt(far, x, y, c); }
        for (let y = py; y < py + 14; y++) { const j = y - py - sag; let c = gp[1]; if (j <= 0) c = j < -0 ? 0 : gp[3]; if (j === 1) c = gp[2]; else if (j > 10) c = gp[0]; const sw = Math.abs(((bx + 8) % 16) - 8), sy = 3 + R(Math.sqrt(Math.max(0, 36 - sw * sw * 0.6))); if (j === sy - 2 || (j < sy - 2 && j > 1 && (bx + 8) % 16 === 0)) c = gp[0]; else if (j === sy - 1) c = gp[2]; if (c) pt(far, x, y, c); else if (j < 0) pt(far, x, y, '#260a14'); }
        pt(far, x, py + 14, '#3a1420'); pt(far, x, py + 15, bay(x, py) < 0.5 ? '#3a1420' : 0x0 || '#2c0e18');
      }
      for (let i = 0; i < 46; i++) { const x = (i * 29 + t * 11) % W; if (x % 64 < 8 || x % 64 > 56) continue; const sag = R(Math.sin(((x % 64) / 64) * PI) * 3); disc(far, x, py - 3 + sag, 2, i % 4 === 0 ? '#5a2a34' : '#3a1420'); rect(far, x - 3, py + sag - 1, 7, 2, '#3a1420'); if (i % 9 === 0) pt(far, x + 1, py - 4 + sag, '#d8c8a0'); }
    }
    for (let i = 0; i < 10; i++) {
      const x = i * 64;
      pillar(far, x, 0, H, 9, [gp[0], gp[1], gp[2]], { flute: 3 });
      for (let t = 0; t < 3; t++) { const py = 128 + t * 54; rect(far, x - 6, py - 36, 13, 3, gp[2]); rect(far, x - 6, py - 33, 13, 1, gp[0]); rect(far, x - 6, py + 12, 13, 3, gp[1]); rect(far, x - 6, py + 12, 13, 1, gp[3]); lamp(far, x, py - 14, 2, '#fff6c8', '#ffd070', '#b07a40', 11); rect(far, x - 1, py - 11, 2, 3, gp[0]); }
    }
    // mid: the house curtain, drawn back in great swags
    const mid = mk(), cp = ['#3c0a18', '#6c1424', '#981e2e', '#c0383a'];
    for (let i = 0; i < 2; i++) {
      const cx = i * 320 + 60;
      for (let y = 0; y < H; y++) {
        const u = y / 205, pinch = y < 205 ? 1 - 0.62 * Math.pow(u, 2.2) : 0.38 + (y - 205) * 0.006, hw = 62 * pinch;
        for (let k = -R(hw); k <= R(hw); k++) { const f = k / hw, ph = Math.sin(f * 9.5 + Math.sin(y / 60) * 0.6), X = cx + k; pt(mid, X, y, ph > 0.6 ? cp[3] : ph > 0.1 ? cp[2] : ph > -0.5 ? (bay(X, y) < 0.5 ? cp[2] : cp[1]) : ph > -0.85 ? cp[1] : cp[0]); }
        pt(mid, cx - R(hw) - 1, y, cp[0]); pt(mid, cx + R(hw) + 1, y, cp[0]);
      }
      rect(mid, cx - 26, 201, 52, 7, gp[1]); rect(mid, cx - 26, 201, 52, 2, gp[3]); rect(mid, cx - 26, 206, 52, 2, gp[0]);
      for (let k = 0; k < 16; k++) { rect(mid, cx + 22 + (k % 3), 208 + k, 3, 1, k % 2 ? gp[2] : gp[1]); } disc(mid, cx + 24, 209, 3, gp[2]);
      for (let k = -60; k < 60; k++) { const X = cx + k; rect(mid, X, 300 - Math.abs(Math.sin(k / 6)) * 2, 1, 4, k % 2 ? gp[2] : gp[0]); }
    }
    // near: stalls
    const near = mk(), sp = ['#14050c', '#220912', '#36101a', '#4c1824'];
    for (let row = 0; row < 3; row++) {
      const by = 268 + row * 14;
      for (let i = 0; i < 28; i++) { const x = i * 23 + (row % 2) * 11; mrect(x - 8, by, 17, 60); mdisc(x - 3, by, 5); mdisc(x + 4, by, 5); mrect(x - 3, by - 5, 8, 5); if ((i * 7 + row * 3) % 5 < 2) { mdisc(x, by - 9, 4.2); mrect(x - 6, by - 5, 13, 3); } }
      shade(near, row === 0 ? ['#1c0810', '#2a0c16', '#3e1420', '#54202a'] : sp, { rim: 2, sh: 2 });
    }
    // top: valance, chandeliers
    const top = mk();
    for (let x = 0; x < W; x++) {
      const bx = x % 80, dip = R(Math.sin((bx / 80) * PI) * 16), ph = Math.sin(x * 0.55);
      for (let y = 0; y < 22 + dip; y++) pt(top, x, y, ph > 0.5 ? '#981e2e' : ph > -0.3 ? '#6c1424' : '#3c0a18');
      rect(top, x, 22 + dip, 1, 2, x % 2 ? gp[2] : gp[1]); pt(top, x, 24 + dip, x % 2 ? gp[0] : gp[2]); if (x % 2) pt(top, x, 25 + dip, gp[1]);
      if (bx < 3 || bx > 77) { rect(top, x, 22, 1, 12, gp[1]); }
    }
    for (let i = 0; i < 2; i++) {
      const cx = i * 320 + 220;
      rect(top, cx, 20, 1, 26, gp[0]);
      halo(top, cx, 62, 8, 44, '#8a5a34', 0.5);
      for (const [yy, rw, n] of [[50, 9, 3], [60, 20, 7], [70, 13, 5]]) {
        for (let k = -rw; k <= rw; k++) { const y = yy + R(Math.sqrt(1 - (k * k) / (rw * rw + 1)) * 3); pt(top, cx + k, y, gp[2]); pt(top, cx + k, y + 1, gp[0]); if ((k + 100) % 3 === 0) { pt(top, cx + k, y + 2, '#fff0d0'); pt(top, cx + k, y + 3, '#c8a878'); } }
        for (let j = 0; j < n; j++) { const k = R(-rw + (j + 0.5) * (2 * rw / n)); const y = yy + R(Math.sqrt(1 - (k * k) / (rw * rw + 1)) * 3); rect(top, cx + k, y - 3, 1, 3, '#f0e8d8'); pt(top, cx + k, y - 4, '#fff6c8'); pt(top, cx + k, y - 5, '#ffd070'); }
      }
      disc(top, cx, 46, 2, gp[2]); for (let k = 0; k < 6; k++) pt(top, cx, 76 + k, k % 2 ? '#fff0d0' : gp[1]);
    }
    return { sky, layers: [{ B: far, f: 0.08, yf: 0.06 }, { B: mid, f: 0.22, yf: 0.16 }, { B: near, f: 0.46, yf: 0.3, off: 34 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'sparkle' };
  };
})();
