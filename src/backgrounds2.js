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
    glow(sky, 230, 200, 124, '#f6f8cc', 0.8, 4);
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
    glow(sky, 236, 150, 84, '#8ea86a', 0.55, 4);
    orb(sky, 236, 150, 21, ['#b4c47c', '#dce8a4', '#f2f6c8'], 7);
    for (let i = 0; i < 4; i++) { const y = 142 + i * 10 + (i % 2) * 3, x0 = 168 + ((i * 53) % 60); streak(sky, x0, y, 80 + i * 16, 2 + (i % 2), '#22383a', '#3c5a50', '#182a2e'); }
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
    for (let x = 0; x < W; x += 2) { if (J.hash(x >> 2, 3, 9) > 0.42) continue; let y = 60; while (y < 200 && !M[y * W + x]) y++; if (y >= 200) continue; while (y < 230 && M[y * W + x]) y++; const len = 4 + J.hash(x, 1, 4) * 22 * (0.5 + 0.5 * Math.sin(x / 7)); for (let k = 0; k < len; k++) pt(mid, x, y + k, k < 2 ? '#2c4844' : k > len - 2 ? '#2a4440' : '#1e3a38'); }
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
    for (let x = 0; x < W; x++) { if (J.hash(x >> 1, 8, 2) > 0.6) continue; let y = 10; while (y < 90 && M[y * W + x]) y++; const len = 4 + J.hash(x, 2, 6) * 30 * (0.45 + 0.55 * Math.abs(Math.sin(x / 9))); for (let k = 0; k < len; k++) pt(top, x, y + k, k > len - 2 ? '#16282a' : '#0e1e20'); }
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
    return { sky, layers: [{ B: clouds, f: 0.03, yf: 0.03, drift: 3 }, { B: far, f: 0.08, yf: 0.07 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.44, yf: 0.32, off: 36 }], particles: 'mist', foot: ['#2e4a5e', 0.62] };
  };

  S.canopy = () => {
    const sky = grad(['#a8487a', '#dc6452', '#f29a4e', '#fbca6c', '#fff0b0'], [0, 0.25, 0.5, 0.76, 1]);
    glow(sky, 215, 224, 126, '#fff2c0', 0.8, 4);
    for (let i = 0; i < 7; i++) { const y = 96 + i * 17 + (i % 2) * 5, x0 = (i * 211) % W, w = 120 + (i * 37) % 90; streak(sky, x0, y, w, 2 + (i % 2), i % 3 ? '#f4ac6c' : '#e2785c', i % 3 ? '#fcc888' : '#f09468', i % 3 ? '#e0905c' : '#c8604e'); }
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
    glow(sky, 150, 172, 104, '#e89a50', 0.6, 4);
    orb(sky, 150, 172, 36, ['#e8964a', '#f8c468', '#ffe8a0'], 5);
    for (let i = 0; i < 5; i++) { const y = 152 + i * 11 + (i % 2) * 4, x0 = 50 + ((i * 67) % 110), w = 100 + i * 18; streak(sky, x0, y, w, 2 + (i % 2), i % 2 ? '#4c2450' : '#6a2e4c', i % 2 ? '#6a3a5a' : '#8a4a52', '#3a1c44'); }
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
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.44, yf: 0.32, off: 34 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'leaves', foot: ['#180e1e', 0.5] };
  };

  S.graveyard = () => {
    const sky = grad(['#0c1024', '#182040', '#2c3c5c', '#52647c', '#7c8c98'], [0, 0.3, 0.58, 0.84, 1]);
    stars(sky, 60, 101, 50, 170, ['#e0e8ff', '#8090b8', '#56648c']);
    glow(sky, 250, 130, 74, '#8aa0c0', 0.5, 4);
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

  // Inside the clock tower's shaft (L19): a brick wall with tall leaded windows, and behind the glass the
  // going train of the clock turning in its own dim light. Both layers tile vertically (tileY) so the
  // climb keeps scrolling past new windows and wheels.
  S.clockshaft = () => {
    const sky = grad(['#0e080c', '#140c10', '#181014', '#140c10'], [0, 0.4, 0.75, 1]);
    // ---- far: the clockwork behind the glass ----
    const far = mk(), bp = ['#3a2620', '#6a4a30', '#98723f', '#c49a58'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // the machine room's back wall: dark riveted plates
      const u = x % 80, v = y % 64; let c = bay(x, y) < 0.5 ? '#1e1418' : '#24181c';
      if (u === 0 || v === 0) c = '#120a0e'; else if (u === 1 || v === 1) c = '#2c1e20'; else if ((u === 5 || u === 75) && (v === 5 || v === 59)) c = '#3a2a28';
      pt(far, x, y, c);
    }
    for (const [x, y, r] of [[120, 90, 70], [430, 230, 80], [300, 20, 50]]) for (const dy of [-H, 0, H]) halo(far, x, y + dy, 0, r, '#4a2e22', 0.6);
    for (const x of [74, 214, 372, 520]) pillar(far, x, 0, H, 6, ['#1a1014', '#3e2c28', '#5e4634']); // arbors
    // a dense train of wheels on a jittered grid (every window, wherever the parallax puts it, looks onto several)
    const rw = J.rng(733), wheels = [];
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 7; gx++) {
      const r = 16 + rw() * 30;
      wheels.push([R(gx * 91.4 + (gy & 1) * 45 + rw() * 22), R(gy * 80 + 30 + rw() * 24), R(r), Math.max(8, R(r * 0.45)), rw()]);
    }
    wheels.sort((a, b) => a[2] - b[2]); // small wheels first: the big ones overlap them, as if nearer
    for (const [x, y, r, n, ph] of wheels) for (const dy of [-H, 0, H]) if (y + dy + r + 8 > 0 && y + dy - r - 8 < H) cog(far, x, y + dy, r, n, bp, ph, r > 40 ? 6 : 5);
    for (const [x0, len] of [[250, 170], [560, 120]]) for (let y = 0; y < len; y++) { const X = x0 + (y % 6 < 3 ? 0 : 1); pt(far, X, y, y % 3 === 0 ? '#5c4432' : '#3e2c28'); pt(far, X + 1, y, '#140c10'); } // chains
    { const x = 300, y = 200; for (let k = 0; k < 100; k++) { pt(far, x, (y - 100 + k + H) % H, '#5c4432'); pt(far, x + 1, (y - 100 + k + H) % H, '#24181c'); } disc(far, x, y, 9, '#6e5236'); disc(far, x - 1, y - 1, 6, '#8a6a44'); disc(far, x - 3, y - 3, 2, '#a8865a'); } // pendulum bob
    // ---- near: the tower wall and its windows (the glass panes are holes onto the far layer) ----
    const near = mk(), WIN = [107, 320, 533], ww = 30, wy0 = 46, wy1 = 286; // half-width; arch springs at wy0 + ww
    const inWin = (x, y, g) => { // g: grow the shape by g px (frame rings)
      for (const cx of WIN) {
        const dx = x - cx; if (Math.abs(dx) > ww + g) continue;
        if (y > wy1 + g) continue;
        if (y >= wy0 + ww) return true;
        const dy = y - (wy0 + ww); if (dx * dx + dy * dy <= (ww + g) * (ww + g)) return true;
      }
      return false;
    };
    const bk = ['#1c1014', '#2a181a', '#32201e', '#3c2824'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (inWin(x, y, 0)) continue;
      let c;
      if (inWin(x, y, 2)) c = '#120a0e'; // dark reveal, then a stone frame
      else if (inWin(x, y, 5)) { const lit = x - WIN.reduce((b, v) => (Math.abs(x - v) < Math.abs(x - b) ? v : b)) < 0; c = inWin(x, y - 1, 5) ? (lit ? '#5a4238' : '#3a2a28') : '#6e5444'; }
      else if (inWin(x, y, 6)) c = '#120a0e';
      else { // brick, 16 x 8, staggered, with a lit top edge and the odd darker brick
        const row = y >> 3, bx = (x + (row & 1) * 8) >> 4, lx = (x + (row & 1) * 8) & 15, ly = y & 7, hh = J.hash(bx, row, 19);
        c = lx === 0 || ly === 7 ? bk[0] : ly === 0 ? bk[3] : hh < 0.2 ? bk[1] : (hh > 0.85 && bay(x, y) < 0.5) ? bk[3] : bk[2];
      }
      pt(near, x, y, c);
    }
    for (const cx of WIN) { // leading: a centre mullion and transoms, iron with a lit edge
      for (let y = wy0 + 2; y <= wy1; y++) { pt(near, cx - 1, y, '#3a2c2c'); pt(near, cx, y, '#160e12'); }
      for (let y = wy0 + ww + 20; y < wy1; y += 48) for (let x = cx - ww; x <= cx + ww; x++) { pt(near, x, y, '#3a2c2c'); pt(near, x, y + 1, '#160e12'); }
      for (let k = 0; k < 120; k++) { // two faint sheen streaks on the glass
        const y = wy0 + ww + 10 + k * 1.6, x1 = cx - 22 + k * 0.32;
        if (y > wy1 - 4) break;
        if (bay(R(x1), R(y)) < 0.5) pt(near, x1, y, '#4a4656');
        if (k % 2 === 0) pt(near, x1 + 5, y + 3, '#3a3846');
      }
      rect(near, cx - ww - 7, wy1 + 3, 2 * ww + 15, 4, '#6e5444'); rect(near, cx - ww - 7, wy1 + 3, 2 * ww + 15, 1, '#8a6c56'); rect(near, cx - ww - 7, wy1 + 7, 2 * ww + 15, 2, '#120a0e'); // sill
    }
    for (const x of [214, 426]) { // brass steam pipes between the windows
      for (let y = 0; y < H; y++) { rect(near, x - 3, y, 7, 1, '#5c4430'); pt(near, x - 2, y, '#8a6a40'); pt(near, x + 3, y, '#2a1c18'); pt(near, x - 3, y, '#1c1014'); }
      for (let y = 30; y < H; y += 80) { rect(near, x - 5, y, 11, 4, '#6e5236'); rect(near, x - 5, y, 11, 1, '#a07c4c'); rect(near, x - 5, y + 3, 11, 1, '#2a1c18'); }
    }
    return { sky, layers: [{ B: far, f: 0.14, yf: 0.14, tileY: true }, { B: near, f: 0.32, yf: 0.32, tileY: true }], particles: 'dust' };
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
    tint(far, '#2a0a16', 0.36); tint(mid, '#2a0a16', 0.24); tint(top, '#2a0a16', 0.14);
    for (let i = 0; i < 10; i++) for (let t = 0; t < 3; t++) { const y = 128 + t * 54 - 14; disc(far, i * 64, y, 2, '#ffc860'); disc(far, i * 64, y, 1, '#fff6c8'); }
    return { sky, layers: [{ B: far, f: 0.08, yf: 0.06 }, { B: mid, f: 0.22, yf: 0.16 }, { B: near, f: 0.46, yf: 0.3, off: 34 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'sparkle' };
  };

  // =====================================================================================
  // WORLD 5: SUGARSPIRE
  // =====================================================================================
  // mask a vertical run in column x
  function mvert(x, y0, y1) { x = wx(R(x)); y0 = Math.max(0, R(y0)); y1 = Math.min(H - 1, R(y1)); for (let y = y0; y <= y1; y++) M[y * W + x] = mv; if (y0 < my0) my0 = y0; if (y1 > my1) my1 = y1; }
  // gumdrop dome: rounded cap, faintly flared sides
  function mgum(cx, base, w, h) { for (let y = R(base - h); y <= base; y++) { const u = (y - (base - h)) / h, v = Math.min(1, u / 0.55), hw = (w / 2) * (0.84 + 0.16 * u) * Math.sqrt(Math.max(0, 1 - (1 - v) * (1 - v))); mrow(y, cx - hw, cx + hw); } }
  // per-column profile of a row of rounded domes (candy hills); returns a Float32Array of tops
  function domes(base, list) {
    const T = new Float32Array(W).fill(H + 10);
    for (const [cx, w, h] of list) for (let k = -w; k <= w; k++) { const u = k / w, x = wx(R(cx + k)), t = base - h * Math.pow(Math.max(0, 1 - u * u), 0.62); if (t < T[x]) T[x] = t; }
    return T;
  }
  // ordered-dither quantiser with narrow transition bands (flat tones, dithered seams only)
  const qd = (t, x, y) => { const i = Math.floor(t), f = t - i; return i + (f > 0.72 ? 1 : f < 0.28 ? 0 : bay(x, y) < (f - 0.28) / 0.44 ? 1 : 0); };
  // painter's row of rounded hills / gumdrops, back to front. Every pixel is lit as a dome
  // (light from the upper left) and quantised to four tones; a dome standing in front of
  // another gets a dark outline where they meet. list: [cx, halfWidth, height, pal?]
  // pal = [outline, dark, mid, light, highlight]; o: exp (shape), haze/h0/h1/hm, bottom, top (Float32Array out)
  function hills(B, base, list, pal0, o = {}) {
    const ex = o.exp || 0.62, hz = o.haze ? C(o.haze) : 0, h0 = o.h0 || 0, h1 = o.h1 || H, hm = o.hm || 0, bot = o.bottom || H;
    const T = o.top || new Float32Array(W).fill(H + 10), sp = o.sparkle || 0;
    for (const [cx, w, h, pp] of list) {
      const P = (pp || pal0).map(C), n = Math.ceil(w), tk = new Float32Array(2 * n + 3).fill(1e9), X0 = R(cx);
      for (let k = -n; k <= n; k++) { const u = k / w; if (u * u < 1) tk[k + n + 1] = R(base - h * Math.pow(1 - u * u, ex)); }
      for (let k = -n; k <= n; k++) {
        const top = tk[k + n + 1]; if (top > 1e8) continue;
        const X = wx(X0 + k), u = k / w, eL = tk[k + n], eR = tk[k + n + 2];
        if (top < T[X]) T[X] = top;
        for (let y = Math.max(0, top); y < bot; y++) {
          const i = y * W + X, ny = cl((base - y) / h) * 0.9, nz = Math.sqrt(Math.max(0, 1 - u * u - ny * ny));
          const L = -0.6 * u + 0.45 * ny + 0.66 * nz;
          let idx = 1 + Math.min(3, qd(cl((L + 0.12) / 0.95) * 3, X, y));
          let c = P[idx];
          if (sp && idx >= 3 && J.hash(X, y, sp) < 0.045) c = P[4];
          if (y === top || y < eL || y < eR) {
            const oi = y === top ? (y > 0 ? i - W : -1) : y < eL ? y * W + wx(X - 1) : y * W + wx(X + 1);
            c = oi >= 0 && B.d[oi] ? P[0] : u < 0.3 ? P[4] : P[2];
          }
          if (hz && bay(X, y) < cl((y - h0) / (h1 - h0)) * hm) c = hz;
          B.d[i] = c;
        }
      }
    }
    return T;
  }
  // soft glow as a few flat rings blended toward hex (seams dithered narrowly), over painted pixels
  function glow(B, cx, cy, r, hex, a, steps, ex) {
    const [gr, gg, gb] = J.hex(hex); steps = steps || 3; ex = ex || 1.4;
    for (let y = Math.max(0, R(cy - r)); y <= Math.min(H - 1, R(cy + r)); y++) for (let x = R(cx - r); x <= R(cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy); if (d >= r) continue;
      const lv = Math.min(steps, qd(Math.pow(1 - d / r, ex) * steps, x, y)); if (lv <= 0) continue;
      const i = y * W + wx(x), v = B.d[i]; if (!v) continue;
      const t = a * lv / steps, r0 = v & 255, g0 = (v >> 8) & 255, b0 = (v >> 16) & 255;
      B.d[i] = ((255 << 24) | (R(b0 + (gb - b0) * t) << 16) | (R(g0 + (gg - g0) * t) << 8) | R(r0 + (gr - r0) * t)) >>> 0;
    }
  }
  // solid lens-shaped cloud streak with a lit top edge and a shaded underside
  function streak(B, x0, y, w, th, hex, top, under) {
    for (let k = 0; k <= w; k++) {
      const u = k / w, ht = th * Math.pow(Math.sin(PI * u), 0.7), a = R(y - ht * 0.6), b = R(y + ht * 0.4);
      for (let yy = a; yy <= b; yy++) pt(B, x0 + k, yy, yy === a && top ? top : yy === b && under && b > a ? under : hex);
    }
  }
  // icing hanging below a profile: depth array (thin cap + rounded drips)
  function icing(seed, T, cap, every, len, minTop) {
    const r = J.rng(seed), D = new Float32Array(W);
    for (let x = 0; x < W; x++) D[x] = T[x] < (minTop || H) ? cap : 0;
    for (let x = r() * every; x < W + every; x += every * (0.55 + r() * 0.9)) {
      const w = 1.6 + r() * 2.4, L = cap + 2 + r() * len, X = R(x);
      if (T[wx(X)] >= (minTop || H)) continue;
      for (let k = -Math.ceil(w); k <= w; k++) { const u = k / w; if (u * u <= 1) { const i = wx(X + k); D[i] = Math.max(D[i], L * Math.sqrt(1 - u * u) + (1 - Math.abs(u)) * 1.5); } }
    }
    return D;
  }
  // swirl lollipop on a stick. pal = [outline, a, b, aDark, bDark, shine]
  function lolly(B, x, base, h, r, pal) {
    rect(B, x - 1, base - h, 2, h, '#f4ece8'); rect(B, x, base - h, 1, h, '#c8b8c0');
    const cy = base - h - r + 2;
    for (let y = -r - 1; y <= r + 1; y++) for (let k = -r - 1; k <= r + 1; k++) {
      const d = Math.hypot(k, y); if (d > r + 0.4) continue;
      const a = Math.atan2(y, k), s = ((a / (2 * PI) + d / (r * 0.62)) % 1 + 1) % 1, g = (k + y) / (r + 0.01), X = x + k, Y = cy + y;
      let c = s < 0.5 ? pal[1] : pal[2];
      if (g > 0.55 && (g > 0.85 || bay(X, Y) < 0.5)) c = s < 0.5 ? pal[3] : pal[4];
      if (d > r - 0.9) c = pal[0];
      else if (g < -0.7 && d > r * 0.45 && d < r - 1.2 && bay(X, Y) < 0.6) c = pal[5];
      pt(B, X, Y, c);
    }
  }
  // striped candy cane with its hook curling right. cols = [redDark, red, redLight, whiteDark, white, whiteLight]
  function cane(B, x0, base, h, w, R0, cols, flip) {
    const hy = base - h + R0, hx = x0 + w / 2 + R0 * (flip ? -1 : 1), stemTop = hy;
    for (let y = R(base - h - w / 2 - 1); y <= base; y++) for (let x = R(x0 - (flip ? 2 * R0 + w : 0)) - 1; x <= R(x0 + w + (flip ? 0 : 2 * R0)) + 1; x++) {
      let s = -1, u = 0, lit = false;
      if (x >= x0 && x < x0 + w && y >= stemTop) { s = (base - y) + (x - x0) * 0.9; u = (x - x0 + 0.5) / w; lit = true; }
      else if (y < stemTop + 0.5) {
        const dx = x - hx, dy = y - hy, d = Math.hypot(dx, dy);
        if (Math.abs(d - R0) <= w / 2) { const th = Math.atan2(-dy, flip ? -dx : dx); if (th >= -0.35) { s = h - R0 + (PI - th) * R0 + (d - R0) * 0.9; u = (R0 + w / 2 - d) / w; lit = th > PI / 2; if (!lit) u = 1 - u; } }
      }
      if (s < 0) continue;
      const red = (s % 8) < 4, b = bay(x, y) < 0.5;
      let c = red ? cols[1] : cols[4];
      if (u < 0.22 || (u < 0.35 && b)) c = red ? cols[2] : cols[5];
      else if (u > 0.78 || (u > 0.64 && b)) c = red ? cols[0] : cols[3];
      pt(B, x, y, c);
    }
  }
  // sprinkles: little two-pixel rods on painted pixels inside [y0, y1)
  function sprinkle(B, n, seed, y0, y1, cols) { const r = J.rng(seed); for (let i = 0; i < n; i++) { const x = R(r() * W), y = R(y0 + r() * (y1 - y0)), c = cols[(r() * cols.length) | 0], i0 = y * W + wx(x); if (!B.d[i0] || !B.d[i0 + W] || !B.d[y * W + wx(x + 1)]) continue; if (r() < 0.5) { pt(B, x, y, c); pt(B, x + 1, y, c); } else { pt(B, x, y, c); pt(B, x, y + 1, c); } } }
  // tower of the far candy castle with a swirl-striped cone roof
  function spire(B, cx, base, w, h, rh, pal, stripe) {
    pillar(B, cx, base - h, base, w, [pal[0], pal[1], pal[2]]);
    for (let k = 0; k < rh; k++) { const hw = (w / 2 + 2) * (k / rh), y = base - h - rh + k; for (let j = -R(hw); j <= R(hw); j++) { const X = cx + j, st = ((j + k * 0.7 + 100) % 6) < 3; let c = st ? stripe : pal[1]; if (j < -hw * 0.45) c = st ? pal[3] : pal[2]; else if (j > hw * 0.5) c = pal[0]; pt(B, X, y, c); } }
    rect(B, cx - w / 2 - 2, base - h, w + 4, 2, pal[0]);
    pt(B, cx, base - h - rh - 1, pal[3]); pt(B, cx, base - h - rh - 2, pal[3]); rect(B, cx + 1, base - h - rh - 2, 3, 2, stripe);
    if (h > 16) { rect(B, cx - 1, base - h + 6, 2, 3, '#fff6dc'); }
  }

  S.gumdrop = () => {
    const sky = grad(['#6c98e4', '#94b4f2', '#c0c0f2', '#ecc8e6', '#ffdce6', '#fff2ea'], [0, 0.22, 0.46, 0.68, 0.86, 1]);
    glow(sky, 150, 176, 92, '#fff4f4', 0.85, 4);
    orb(sky, 150, 176, 18, ['#ffe6ec', '#fff4f4', '#ffffff']);
    // cotton-candy clouds drifting across
    const clouds = mk(), rc = J.rng(401);
    const pinkC = ['#e4a6d0', '#f4c4e0', '#ffe6f2'], blueC = ['#aab8ee', '#c8d4fa', '#eef0ff'];
    for (let i = 0; i < 7; i++) K.cloud(clouds, 30 + i * 92 + rc() * 30, 64 + rc() * 86, 44 + rc() * 40, i % 2 ? pinkC : blueC);
    // far: rounded candy mountains with icing caps, and the Sugarspire on the skyline
    const far = mk(), rf = J.rng(402);
    { // the castle (drawn first so the mountains stand in front of its base)
      const cx = 400, b = 222, pal = ['#b09ad8', '#c2b0e4', '#d4c6f0', '#ecdcf8'], st = '#e8b6d6';
      for (let k = 0; k < 7; k++) { const x = cx - 54 + k * 18, hh = 52 + ((k * 37) % 4) * 8 - Math.abs(k - 3) * 6; rect(far, x - 9, b - hh + 18, 18, hh, pal[1]); rect(far, x - 9, b - hh + 18, 18, 1, pal[2]); for (let j = 0; j < 18; j += 4) rect(far, x - 9 + j, b - hh + 15, 2, 3, pal[1]); }
      for (const [x, h, w, rh] of [[cx - 62, 70, 10, 22], [cx - 34, 92, 12, 28], [cx, 128, 16, 40], [cx + 30, 100, 12, 30], [cx + 58, 76, 10, 22], [cx - 14, 84, 8, 20], [cx + 16, 88, 8, 22]]) spire(far, x, b, w, h, rh, pal, st);
      for (let k = 0; k < 7; k++) { const x = cx - 54 + k * 18; rect(far, x - 2, b - 30 + (k % 2) * 4, 4, 6, '#a48ccc'); rect(far, x - 2, b - 30 + (k % 2) * 4, 4, 2, '#fff2dc'); }
    }
    const fd = []; for (let i = 0; i < 9; i++) fd.push([i * 71 + rf() * 30, 40 + rf() * 34, 46 + rf() * 58]);
    fd.sort((a, b) => b[2] - a[2]);
    const FT = hills(far, 250, fd, ['#9a88cc', '#a898d8', '#b6a8e2', '#c6baec', '#d6ccf4'], { exp: 0.8, haze: '#e4d4f2', h0: 196, h1: 266, hm: 0.85 });
    { const D = icing(403, FT, 4, 9, 11, 222); for (let x = 0; x < W; x++) if (D[x] > 0) mvert(x, FT[x], FT[x] + D[x] * Math.min(1, (222 - FT[x]) / 14)); shade(far, ['#d8c8ee', '#ece0f6', '#faf4fc', '#ffffff'], { rim: 2, sh: 1 }); }
    // mid-back: pink candy hills with lollipop trees
    const hb = mk(), rb = J.rng(404);
    const bd = []; for (let i = 0; i < 10; i++) bd.push([i * 64 + rb() * 24, 36 + rb() * 26, 22 + rb() * 30]);
    const BT = hills(hb, 272, bd, ['#c48ab2', '#d29cbe', '#dfb0cc', '#eac4da', '#f6dcea'], { haze: '#f2d6e6', h0: 236, h1: 300, hm: 0.6 });
    const lpA = [['#b07aa8', '#f6dcea', '#e2a0c2', '#dcc0d4', '#c890b0', '#ffffff'], ['#8aa0c8', '#e4eefa', '#a6c2ec', '#c4d0e0', '#90a8d0', '#ffffff'], ['#90b8a8', '#eefaf4', '#a8dcc4', '#d0e4dc', '#90c4ac', '#ffffff']];
    for (let i = 0; i < 8; i++) { const x = (i * 83 + 29) % W, t = BT[x]; if (t > 258) continue; lolly(hb, x, R(t) + 3, 14 + (i * 7) % 8, 6, lpA[i % 3]); }
    // mid-front: mint hills, gumdrops and lollipop trees
    const mid = mk(), r2 = J.rng(406);
    const md = []; for (let i = 0; i < 8; i++) md.push([i * 80 + r2() * 30, 46 + r2() * 30, 18 + r2() * 24]);
    const gp = [['#c4709a', '#c4709a', '#da8cae', '#eeaac2', '#ffd6e0'], ['#7aac5c', '#7aac5c', '#96c472', '#b4da90', '#dcf4b8'], ['#d4a24e', '#d4a24e', '#e6bc64', '#f4d488', '#fff2c4'], ['#7a6cbc', '#7a6cbc', '#9284d0', '#ac9ee2', '#d8d0f6']];
    const MT = new Float32Array(W).fill(H + 10);
    const gums = []; for (let i = 0; i < 7; i++) { const x = (i * 97 + 34) % W, w = 9 + (i % 3) * 3; gums.push([x, w, w * 1.5, gp[i % 4]]); }
    hills(mid, 288, md, ['#4e9488', '#64ac9c', '#78bead', '#90d0bc', '#ace2cc'], { haze: '#bce4d6', h0: 266, h1: 320, hm: 0.5, top: MT });
    for (const g of gums) { const t = MT[wx(R(g[0]))]; if (t < 276) hills(mid, R(t) + 5, [g], null, { exp: 0.32, sparkle: 11, bottom: R(t) + 6 }); }
    const lpB = [['#d890ae', '#fbe6ee', '#e8709a', '#d8c0cc', '#d0789a', '#ffffff'], ['#88bccc', '#f2fafc', '#58b4c8', '#c4d8dc', '#6aaabb', '#ffffff']];
    for (let i = 0; i < 7; i++) { const x = (i * 89 + 70) % W, t = MT[x]; if (t > 272) continue; lolly(mid, x, R(t) + 3, 22 + (i * 5) % 10, 8 + (i % 2), lpB[i % 2]); }
    sprinkle(mid, 160, 407, 250, 320, ['#fff4f8', '#f4a8c4', '#f8e08a', '#a8c8f4']);
    tint(mid, '#eedcf0', 0.22);  // pushed toward the sky: the candy here is scenery, not something to grab
    // near: big sugared gumdrops, candy canes and lollipops on an icing bank
    const near = mk(), r3 = J.rng(408);
    const nd = []; for (let i = 0; i < 12; i++) nd.push([i * 54 + r3() * 20, 30 + r3() * 20, 6 + r3() * 10]);
    const NT = domes(300, nd);
    const caneC = ['#9a2c48', '#c8465e', '#e8788a', '#c8b4c0', '#f2e8ee', '#ffffff'];
    for (let i = 0; i < 3; i++) { const x = i * 213 + 150 + r3() * 30; cane(near, R(x), R(NT[wx(R(x))]) + 4, 64 + r3() * 24, 6, 9, caneC, i === 1); }
    for (let i = 0; i < 3; i++) { const x = i * 213 + 60 + r3() * 40, X = wx(R(x)); lolly(near, R(x), R(NT[X]) + 4, 42 + r3() * 14, 13, ['#d88aac', '#fbe8f0', '#d0507e', '#e0ccd8', '#c46a8e', '#ffffff']); }
    const big = [['#a84c72', '#a84c72', '#c4628a', '#dc84a2', '#f6bcd0'], ['#5e8c42', '#5e8c42', '#78a854', '#98c46e', '#cce8aa'], ['#be863a', '#be863a', '#d8a24c', '#ecc06a', '#fae2a8'], ['#5e52a4', '#5e52a4', '#7668bc', '#9284d2', '#c8c0f0'], ['#3e7caa', '#3e7caa', '#5496c4', '#74b2dc', '#b4dcf6']];
    const gl = []; for (let i = 0; i < 9; i++) { const x = i * 71 + 20 + r3() * 26, w = 12 + r3() * 9; gl.push([x, w, w * 1.55, big[i % 5]]); }
    for (const g of gl) hills(near, R(NT[wx(R(g[0]))]) + 9, [g], null, { exp: 0.32, sparkle: 13, bottom: R(NT[wx(R(g[0]))]) + 10 });
    mcol((x) => NT[x]);
    shade(near, ['#c0809e', '#d498b4', '#e6b4ca', '#f6d2e2'], { rim: 3 });
    { const D = icing(409, NT, 3, 7, 8); for (let x = 0; x < W; x++) mvert(x, NT[x], NT[x] + D[x]); shade(near, ['#e8cad8', '#f6e4ee', '#fff6fa', '#ffffff'], { rim: 2, sh: 1 }); }
    sprinkle(near, 260, 410, 280, 320, ['#fff6fa', '#e86890', '#f6d060', '#78b8e8', '#88d088']);
    tint(near, '#f4dcea', 0.38); // the front candy sits back in the haze so enemies and pickups own the colour
    return { sky, layers: [{ B: clouds, f: 0.04, yf: 0.03, drift: 4 }, { B: far, f: 0.08, yf: 0.06 }, { B: hb, f: 0.16, yf: 0.12 }, { B: mid, f: 0.26, yf: 0.2 }, { B: near, f: 0.46, yf: 0.32, off: 30 }], particles: 'sprinkles', foot: ['#6e5082', 0.62] };
  };

  // poured stream (waterfall of chocolate, etc.): vertical streaks, dark edges. cols = [edge, dark, mid, light, shine]
  function stream(B, x0, w, y0, y1, cols, seed) {
    for (let k = 0; k < w; k++) {
      const x = R(x0 + k), e = Math.min(k, w - 1 - k);
      for (let y = R(y0); y < y1; y++) {
        const h = J.hash(x, (y - x * 5) >> 3, seed), g = k / w;
        let c = e < 1 ? cols[0] : g < 0.3 ? (h < 0.3 ? cols[2] : cols[3]) : g > 0.72 ? (h < 0.5 ? cols[1] : cols[2]) : h < 0.18 ? cols[1] : h > 0.86 ? cols[4] : h > 0.55 ? cols[3] : cols[2];
        if (y - y0 < 3 && e >= 1) c = cols[3];
        pt(B, x, y, c);
      }
    }
  }
  // tilted wafer roll with a spiral stripe. o = [outline, dark, mid, light, stripeDark, stripe]
  function roll(B, x0, y0, ang, len, w, o) {
    const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
    for (let t = 0; t <= len; t += 0.5) for (let s = -w / 2 - 1; s <= w / 2 + 1; s += 0.5) {
      const X = R(x0 + ca * t + nx * s), Y = R(y0 + sa * t + ny * s), u = (s + w / 2) / w;
      let c;
      if (u < 0 || u > 1 || t < 0.6 || t > len - 0.6) c = o[0];
      else { const st = ((t + u * w * 0.9) % 7) < 3; c = st ? (u > 0.7 ? o[4] : o[5]) : u < 0.25 ? o[3] : u > 0.72 ? o[1] : o[2]; }
      pt(B, X, Y, c);
    }
  }
  // dark chocolate bar chunk with raised squares. p = [outline, dark, mid, light, shine]
  function bar(B, x, y, cw, ch, nx, ny, p) {
    const w = nx * cw + 2, h = ny * ch + 2;
    rect(B, x, y, w, h, p[0]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const sx = x + 1 + i * cw, sy = y + 1 + j * ch;
      rect(B, sx, sy, cw, ch, p[1]); rect(B, sx + 1, sy + 1, cw - 2, ch - 2, p[2]);
      rect(B, sx + 1, sy + 1, cw - 2, 1, p[3]); rect(B, sx + 1, sy + 1, 1, ch - 2, p[3]); pt(B, sx + 1, sy + 1, p[4]);
      rect(B, sx + 2, sy + ch - 2, cw - 3, 1, p[1]);
    }
  }

  // glossy sheet fall that pours over a lip and parts into strands lower down; streaked
  // body, lit left edges, shaded right edges. cols = [dark, mid, light, shine, lip]
  function sheet(B, x0, w, y0, y1, cols, seed) {
    const r = J.rng(seed), n = Math.max(2, R(w / 13)), gaps = [];
    for (let i = 1; i < n; i++) gaps.push(i / n + (r() - 0.5) * 0.12);
    const inside = (k, v) => { if (k < 0 || k >= w) return false; const u = k / w; for (const g of gaps) if (Math.abs(u - g) * w < v * 3.2 - 0.9) return false; return true; };
    for (let y = R(y0); y < y1; y++) {
      const m = y - y0, v = m / (y1 - y0);
      for (let k = 0; k < w; k++) {
        if (!inside(k, v)) continue;
        const X = R(x0 + k), hs = J.hash(X, (y - X * 4) >> 3, seed);
        let c = hs < 0.22 ? cols[0] : hs > 0.84 ? cols[2] : cols[1];
        if (hs > 0.97) c = cols[3];
        if (!inside(k - 1, v) || !inside(k - 2, v)) c = cols[2];
        else if (!inside(k + 1, v) || (!inside(k + 2, v) && bay(X, y) < 0.5)) c = cols[0];
        if (m < 2) c = cols[4]; else if (m < 4 && bay(X, y) < 0.5) c = cols[2];
        pt(B, X, y, c);
      }
    }
  }

  S.choco = () => {
    const sky = grad(['#56263e', '#8a3a48', '#bc5c4a', '#e08a4e', '#f2b466', '#fcd894'], [0, 0.2, 0.42, 0.64, 0.82, 1]);
    glow(sky, 210, 206, 110, '#ffe2a0', 0.8, 4);
    orb(sky, 210, 206, 22, ['#ffcc74', '#ffe2a0', '#fff6d6']);
    for (const [x, y, w, t, c, tc, uc] of [[60, 120, 150, 3, '#a84c4c', '#c8644e', '#8a3a46'], [300, 104, 190, 4, '#9e4848', '#be5e4e', '#80344a'], [470, 140, 120, 3, '#c0644c', '#d87c50', '#a04c4a'], [120, 168, 130, 3, '#d27a4e', '#ea9a58', '#b8644c'], [380, 178, 170, 4, '#d8844e', '#f0a65c', '#c06c4c'], [560, 196, 90, 2, '#e6984f', '#f6b862', '#cc7a4c'], [10, 196, 70, 2, '#e29250', '#f4b460', '#c8764c']]) streak(sky, x, y, w, t, c, tc, uc);
    // far: truffle mountains drizzled with white chocolate, with thin chocolate falls
    const far = mk(), rf = J.rng(421);
    const fd = []; for (let i = 0; i < 9; i++) fd.push([i * 71 + rf() * 30, 38 + rf() * 30, 40 + rf() * 52]);
    fd.sort((a, b) => b[2] - a[2]);
    const FT = hills(far, 248, fd, ['#6e3432', '#7e3e38', '#904a3e', '#a45846', '#b8684e'], { exp: 0.85, haze: '#dc9264', h0: 192, h1: 262, hm: 0.85, bottom: 274 });
    { const D = icing(422, FT, 3, 10, 10, 214); for (let x = 0; x < W; x++) if (D[x] > 0) mvert(x, FT[x], FT[x] + D[x] * Math.min(1, (214 - FT[x]) / 12)); shade(far, ['#d8a888', '#e6bc9a', '#f2d2b0', '#faE2c4'.toLowerCase()], { rim: 2, sh: 1, haze: '#dc9264', h0: 190, h1: 262, hm: 0.6 }); }
    for (const fx of [118, 352, 520]) { let bx = fx; for (let x = fx - 20; x < fx + 20; x++) if (FT[wx(x)] > FT[wx(bx)]) bx = x; stream(far, bx - 2, 5, FT[wx(bx)] + 2, 250, ['#7a3e36', '#8a4a3c', '#9a5442', '#b06a4e', '#c8845e'], 5); }
    // mid: stacked wafer mesas, flat-topped and hazed toward the sky (no chocolate-drip caps: those mark
    // the real platforms in front); the great chocolate falls pour off them
    const mid = mk(), r2 = J.rng(423), hz = (h, k = 0.34) => J.mixHex(h, '#e6a274', k);
    const wf = ['#8a5638', '#a06842', '#b27a4e', '#c48c5a'].map((h) => hz(h)), cr = ['#c4a07e', '#d8b894'].map((h) => hz(h)), wo = hz('#6a3e28');
    const slab = (x0, y0, w, h) => {
      x0 = R(x0); w = R(w);
      for (let y = y0; y < y0 + h; y++) for (let k = 0; k < w; k++) {
        const x = x0 + k, u = k / w, m = y - y0;
        let c = wf[1];
        if (m === 0) c = wf[3]; else if (m === h - 1) c = wf[0];
        else if ((k + 3) % 6 === 0 || m % 5 === 2) c = wf[0];
        else if ((k + 2) % 6 === 0 || m % 5 === 3) c = wf[2];
        if (u < 0.07 && m > 0) c = wf[3]; else if (u > 0.8 && (u > 0.9 || bay(x, y) < 0.5)) c = c === wf[3] || c === wf[2] ? wf[1] : wf[0];
        if (k === 0 || k === w - 1) c = wo;
        pt(mid, x, y, c);
      }
    };
    const cliffs = [[8, 72, 198], [98, 44, 216], [168, 100, 176], [298, 60, 206], [390, 112, 186], [534, 66, 210], [606, 30, 226]];
    for (const [x0, w, top] of cliffs) {
      let y = top, sx = x0, sw = w, first = true;
      while (y < 272) {
        const sh = 9 + (r2() * 4 | 0);
        if (!first) { sx = x0 + (r2() - 0.5) * 7; sw = w + (r2() - 0.4) * 9; }
        slab(sx, y, sw, sh); y += sh; first = false;
        rect(mid, sx + 1, y, sw - 2, 3, cr[1]); rect(mid, sx + 1, y + 2, sw - 2, 1, cr[0]); rect(mid, sx + sw * 0.8, y, sw * 0.2 - 1, 3, cr[0]); y += 3;
      }
      rect(mid, x0, top - 1, w, 1, wo); rect(mid, x0 + 1, top, R(w * 0.8), 1, hz('#d8a070', 0.2)); // a plain wafer edge on top
    }
    fog(mid, 226, 270, '#b8744e', 0, 0.5, true);
    const fcol = ['#4e2618', '#64321e', '#82462c', '#c48858', '#a8683e'].map((h) => hz(h, 0.26));
    const falls = [[188, 58, 176], [416, 54, 186], [22, 28, 198]];
    for (const [fx, fw, ft] of falls) {
      sheet(mid, fx, fw, ft - 2, 272, fcol, fx);
      mclump(fx + fw / 2, 269, fw * 0.6 + 8, 5, 14, 3, 8, r2);
    }
    shade(mid, ['#8a4c30', '#ac6a44', '#cc8c5c', '#ecb47e'], { rim: 2, sh: 2 });
    // the chocolate river
    for (let y = 270; y < H; y++) { const t = (y - 270) / 50; for (let x = 0; x < W; x++) pt(mid, x, y, ['#7a4028', '#64321e', '#542a1a', '#46221a'][Math.min(3, qd(t * 3.2, x, y))]); }
    for (let i = 0; i < 220; i++) { const x = r2() * W, y = 272 + 2 * ((r2() * 24) | 0), len = 3 + r2() * 9; rect(mid, x, y, len, 1, y < 284 ? '#9a5a36' : '#6e3822'); if (y < 284) pt(mid, x + len, y, '#7a4028'); }
    for (const [fx, fw] of falls) for (let k = -8; k < fw + 8; k++) { pt(mid, fx + k, 270, '#c48a5c'); if (bay(fx + k, 271) < 0.6) pt(mid, fx + k, 271, '#a0603c'); }
    mist(mid, 266, 7, '#b8784e', 0.45, 428);
    // near: a bank of chocolate chunks, wafer rolls and chips
    const near = mk(), r3 = J.rng(425), nf = ridge(426, 6, [2, 3, 5]), ny = (x) => 298 - nf(x);
    for (let i = 0; i < 5; i++) { const x = i * 128 + 20 + r3() * 50; roll(near, x, ny(x) + 6, -PI / 2 + (r3() - 0.5) * 0.9, 50 + r3() * 30, 9, ['#3a1c12', '#9a6438', '#c08650', '#e0b07a', '#4a2416', '#6a3420']); }
    const bp = ['#1e0c08', '#3a1a12', '#4e241a', '#6a3424', '#8a4a34'];
    for (let i = 0; i < 6; i++) { const x = i * 107 + 60 + r3() * 40, nxs = 2 + (r3() * 3 | 0), nys = 2 + (i % 2); bar(near, R(x), R(ny(x)) - nys * 9 + 4, 10, 9, nxs, nys, bp); }
    mcol(ny); shade(near, ['#24100a', '#341810', '#4a2416', '#643222'], { rim: 2 });
    { const T = new Float32Array(W); for (let x = 0; x < W; x++) T[x] = ny(x); const D = icing(427, T, 3, 8, 7); for (let x = 0; x < W; x++) mvert(x, T[x], T[x] + D[x]); shade(near, ['#4a2418', '#5e2e1e', '#764028', '#94583a'], { rim: 2, sh: 1 }); }
    for (let i = 0; i < 20; i++) { const x = (i * 33 + 7) % W, y = R(ny(x)) + 6 + (i % 3) * 5, s = 2 + (i % 2); for (let k = 0; k <= s * 2; k++) { const hw = R((k / (s * 2)) * s); rect(near, x - hw, y - s * 2 + k, hw * 2 + 1, 1, k < 2 ? '#4a2416' : '#2a120c'); } pt(near, x - 1, y - s, '#643222'); }
    return { sky, layers: [{ B: far, f: 0.07, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.44, yf: 0.32, off: 30 }], particles: 'sugar' };
  };

  // 5x5 glyphs for toy blocks
  const GLYPH = {
    A: ['.###.', '#...#', '#####', '#...#', '#...#'], B: ['####.', '#...#', '####.', '#...#', '####.'], C: ['.####', '#....', '#....', '#....', '.####'],
    J: ['..###', '...#.', '...#.', '#..#.', '.##..'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], 1: ['..#..', '.##..', '..#..', '..#..', '.###.'],
    2: ['####.', '....#', '.###.', '#....', '#####'], 3: ['####.', '....#', '.###.', '....#', '####.'], '*': ['..#..', '#####', '.###.', '.#.#.', '#...#'],
  };
  function glyph(B, ch, x, y, s, hex) { const g = GLYPH[ch]; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (g[j][i] === '#') rect(B, x + i * s, y + j * s, s, s, hex); }
  // wooden letter block in oblique view; (x, y) = top-left of the front face, s = face size.
  // p = [outline, dark, mid, light, top, letter, letterShade]
  function block(B, x, y, s, p, ch) {
    x = R(x); y = R(y); const d = R(s * 0.32);
    for (let j = 0; j < d; j++) { rect(B, x + d - j, y - d + j, s, 1, p[4]); pt(B, x + d - j + s, y - d + j, p[2]); for (let k = 0; k <= j; k++) pt(B, x + s + k, y - j + j - k + j - j, p[1]); }
    for (let k = 0; k < d; k++) for (let j = 0; j < s; j++) pt(B, x + s + k, y + j - k, k === d - 1 ? p[0] : p[1]);
    rect(B, x, y, s, s, p[2]); rect(B, x + 2, y + 2, s - 4, s - 4, p[2]);
    rect(B, x + 1, y + 1, s - 2, 1, p[3]); rect(B, x + 1, y + 1, 1, s - 2, p[3]); rect(B, x + 1, y + s - 2, s - 2, 1, p[1]); rect(B, x + s - 2, y + 1, 1, s - 2, p[1]);
    rect(B, x + 3, y + 3, s - 6, 1, p[1]); rect(B, x + 3, y + 3, 1, s - 6, p[1]); rect(B, x + 3, y + s - 4, s - 6, 1, p[3]); rect(B, x + s - 4, y + 3, 1, s - 6, p[3]);
    for (let k = 0; k <= s + d; k++) { pt(B, x + k, y - (k > s ? k - s : 0) - (k <= s ? 0 : 0), k <= s ? p[0] : p[0]); }
    rect(B, x, y, 1, s, p[0]); rect(B, x, y + s - 1, s, 1, p[0]); line(B, x, y, x + d, y - d, p[0]); line(B, x + d, y - d, x + s + d, y - d, p[0]); line(B, x + s + d, y - d, x + s + d, y + s - d, p[0]); line(B, x + s, y + s - 1, x + s + d, y + s - d - 1, p[0]); line(B, x + s, y, x + s + d, y - d, p[0]); rect(B, x + s, y, 1, s, p[0]);
    if (ch) { const gs = Math.max(1, R((s - 8) / 7)), gx = x + R((s - gs * 5) / 2), gy = y + R((s - gs * 5) / 2); glyph(B, ch, gx + 1, gy + 1, gs, p[6]); glyph(B, ch, gx, gy, gs, p[5]); }
  }
  // five-point star, filled. pal = [outline, body, light]
  function star5(B, cx, cy, r, pal) {
    const pts = []; for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    mpoly(pts); shade(B, [pal[0], pal[1], pal[2]], { rim: 1, sh: 1 });
  }

  S.toybox = () => {
    // the playroom wall: striped wallpaper with little stars, a rail, beadboard, skirting, floorboards
    const sky = mk(), wp = ['#8aa2da', '#96aee2', '#a2baea'], pl = [266, 270, 276, 284, 294, 306, 320], PLJ = [], PLE = [];
    for (let y = 0; y < H; y++) { PLJ[y] = pl.findIndex((v) => y < v); PLE[y] = pl.includes(y + 1) ? 2 : pl.includes(y) || y === 264 ? 1 : 0; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c;
      if (y < 204) {
        const sx = x % 32, lt = cl(0.25 + y / 220), shade0 = bay(x, y) < lt;
        c = sx < 16 ? (shade0 ? wp[2] : wp[1]) : (shade0 ? wp[1] : wp[0]);
        if (sx === 0 || sx === 15) c = wp[0];
        const my = (y + (((x / 32) | 0) % 2) * 20) % 40, mx = sx - 8;
        if (sx < 16 && ((Math.abs(mx) + Math.abs(my - 20) * 0.8 < 3.2 && (mx === 0 || my === 20)) || (Math.abs(mx) <= 1 && Math.abs(my - 20) <= 1))) c = '#c4d2f4';
      } else if (y < 210) c = y === 204 ? '#fff6ec' : y < 207 ? '#ecdccc' : y === 209 ? '#9a8a8c' : '#c8b4a8';
      else if (y < 254) { c = x % 8 === 0 ? '#c4b098' : x % 8 === 1 ? '#f2e6d4' : '#e4d4be'; if (y === 210) c = '#a8968c'; else if (y > 248) c = '#cdb9a2'; }
      else if (y < 264) c = y === 254 ? '#fffaf0' : y < 258 ? '#f0e4d6' : y < 263 ? '#d8c8b6' : '#8a6a5a';
      else { const j = PLJ[y]; c = j % 2 ? '#a8744c' : '#b4805a'; if (PLE[y] === 2) c = '#7c5034'; else if (PLE[y] === 1) c = '#c8966a'; if (((x + j * 53) % (90 + j * 20)) === 0) c = '#7c5034'; }
      pt(sky, x, y, c);
    }
    for (let x = 0; x < W; x++) if (bay(x, 264) < 0.5) pt(sky, x, 264, '#6a4a3a');
    // far: window on the night, bookshelf, crayon drawings, a clock, a dresser and its lamp
    const far = mk();
    { // the window
      const x0 = 46, y0 = 76, w = 92, h = 108;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) pt(far, x, y, bay(x, y) < (y - y0) / h * 1.3 ? '#34407c' : '#222a5a');
      stars(far, 26, 441, y0 + 4, y0 + h - 30, ['#fff6d8', '#a8b0e0', '#6a74b0']);
      orb(far, x0 + 64, y0 + 26, 9, ['#c8c8e0', '#f0f0fa', '#ffffff']); disc(far, x0 + 68, y0 + 23, 8, '#262e60');
      for (let i = 0; i < 3; i++) streak(far, x0 + 6 + i * 28, y0 + 70 + i * 9, 34, 3, '#3e4a86', '#56629e', '#2c3670');
      for (let x = x0; x < x0 + w; x++) { const t = 92 + Math.sin(x / 9) * 3 + Math.sin(x / 4) * 1.5; for (let y = R(y0 + t); y < y0 + h; y++) pt(far, x, y, y < y0 + t + 1 ? '#3a3a6a' : '#1c1e40'); }
      rect(far, x0 - 4, y0 - 4, w + 8, 4, '#f4ece4'); rect(far, x0 - 4, y0 + h, w + 8, 4, '#f4ece4'); rect(far, x0 - 4, y0, 4, h, '#e8dcd2'); rect(far, x0 + w, y0, 4, h, '#d4c4bc'); rect(far, x0 + w / 2 - 2, y0, 4, h, '#e8dcd2'); rect(far, x0, y0 + h / 2 - 2, w, 4, '#e8dcd2');
      rect(far, x0 - 8, y0 + h + 4, w + 16, 4, '#fff8f0'); rect(far, x0 - 8, y0 + h + 7, w + 16, 1, '#b8a8a0');
      for (const s of [-1, 1]) for (let y = y0 - 8; y < y0 + h + 4; y++) { const u = (y - y0 + 8) / (h + 12), pinch = 1 - 0.55 * Math.exp(-Math.pow((u - 0.62) / 0.12, 2)), ww = R(22 * pinch); for (let k = 0; k < ww; k++) { const X = s < 0 ? x0 - 10 + k : x0 + w + 10 - k, ck = ((X >> 2) + (y >> 2)) % 2; let c = ck ? '#e8a8b8' : '#f6e0e4'; if (k === 0) c = '#c88898'; else if (k > ww - 3) c = ck ? '#d0909e' : '#e0c4ca'; pt(far, X, y, c); } }
      rect(far, x0 - 20, y0 - 12, w + 40, 4, '#c8a078'); rect(far, x0 - 20, y0 - 12, w + 40, 1, '#e8c498'); disc(far, x0 - 21, y0 - 10, 3, '#e8c498'); disc(far, x0 + w + 20, y0 - 10, 3, '#e8c498');
    }
    { // crayon drawings taped to the wall
      const dr = (x, y, k) => { rect(far, x, y, 30, 24, '#fcf8ee'); rect(far, x + 29, y + 1, 1, 23, '#d8d0c4'); rect(far, x + 1, y + 23, 29, 1, '#d8d0c4'); rect(far, x + 12, y - 2, 6, 3, '#e8e0b8');
        if (k === 0) { disc(far, x + 7, y + 7, 3, '#f8c040'); for (let a = 0; a < 8; a++) pt(far, x + 7 + R(Math.cos(a * 0.785) * 5), y + 7 + R(Math.sin(a * 0.785) * 5), '#f0a030'); for (let j = 0; j < 6; j++) rect(far, x + 17 - j, y + 9 + j, 2 + j * 2, 1, '#e05050'); rect(far, x + 13, y + 15, 9, 6, '#f0d8a0'); rect(far, x + 16, y + 17, 3, 4, '#a06040'); rect(far, x + 1, y + 21, 28, 2, '#60b060'); }
        else { for (let k2 = 0; k2 < 3; k2++) line(far, x + 4 + k2 * 8, y + 18, x + 4 + k2 * 8 + 3, y + 6, ['#5070d0', '#d05080', '#50a050'][k2]); disc(far, x + 22, y + 8, 3, '#f8c040'); rect(far, x + 3, y + 19, 24, 1, '#6080e0'); } };
      dr(180, 96, 0); dr(214, 110, 1);
    }
    { // bookshelf with books, a bear and a rocket
      const x0 = 276, top = 130, w = 78, b = 262;
      rect(far, x0, top, w, b - top, '#7a5040'); rect(far, x0, top, 3, b - top, '#9a6a50'); rect(far, x0 + w - 3, top, 3, b - top, '#5a3a30'); rect(far, x0 - 3, top - 4, w + 6, 4, '#a87658'); rect(far, x0 - 3, top - 4, w + 6, 1, '#c89070');
      const sy = [top + 4, top + 46, top + 88];
      for (const yy of sy) { rect(far, x0 + 3, yy, w - 6, 38, '#4a2e2a'); rect(far, x0 + 3, yy + 38, w - 6, 4, '#9a6a50'); rect(far, x0 + 3, yy + 38, w - 6, 1, '#b88060'); }
      const bc = ['#c06060', '#5a80c0', '#e0b050', '#60a070', '#a070c0', '#e08050'];
      let bx = x0 + 5; let i = 0; while (bx < x0 + w - 8) { const bw = 4 + (i * 3) % 4, bh = 24 + (i * 7) % 12, c = bc[i % 6]; rect(far, bx, sy[1] + 38 - bh, bw, bh, c); rect(far, bx, sy[1] + 38 - bh, 1, bh, J.mixHex(c, '#ffffff', 0.3)); rect(far, bx, sy[1] + 38 - bh + 4, bw, 2, J.mixHex(c, '#000000', 0.25)); bx += bw + 1; i++; }
      bx = x0 + 5; while (bx < x0 + 40) { const bw = 5, bh = 28 + (i * 5) % 8, c = bc[i % 6]; rect(far, bx, sy[2] + 38 - bh, bw, bh, c); rect(far, bx, sy[2] + 38 - bh, 1, bh, J.mixHex(c, '#ffffff', 0.3)); bx += bw + 1; i++; }
      { const cx = x0 + 56, by = sy[2] + 38; disc(far, cx, by - 10, 8, '#b07a4a'); disc(far, cx, by - 22, 6, '#b07a4a'); disc(far, cx - 5, by - 27, 2, '#b07a4a'); disc(far, cx + 5, by - 27, 2, '#b07a4a'); disc(far, cx, by - 20, 2, '#e0b888'); pt(far, cx - 2, by - 23, '#2a1a1a'); pt(far, cx + 2, by - 23, '#2a1a1a'); disc(far, cx, by - 9, 4, '#d8a070'); rect(far, cx - 6, by - 16, 12, 2, '#c84848'); }
      { const cx = x0 + 20, by = sy[0] + 38; rect(far, cx - 4, by - 26, 8, 22, '#e8e8f0'); rect(far, cx - 4, by - 26, 2, 22, '#ffffff'); rect(far, cx + 2, by - 26, 2, 22, '#b8b8c8'); for (let k = 0; k < 6; k++) rect(far, cx - 4 + k * 0.7, by - 32 + k, 8 - k * 1.4, 1, '#d04848'); disc(far, cx, by - 18, 2, '#5aa0e0'); rect(far, cx - 7, by - 8, 3, 6, '#d04848'); rect(far, cx + 4, by - 8, 3, 6, '#d04848'); }
      { const cx = x0 + 52, by = sy[0] + 38; disc(far, cx, by - 9, 9, '#5a9ad8'); for (let k = -8; k <= 8; k++) pt(far, cx + k, by - 9 + R(Math.sin(k / 3) * 2), '#f6f0e0'); disc(far, cx - 3, by - 13, 2, '#a8d0f8'); }
    }
    { // wall clock
      const cx = 420, cy = 104; disc(far, cx, cy, 15, '#c87850'); disc(far, cx, cy, 13, '#fbf4e8'); for (let a = 0; a < 12; a++) pt(far, cx + R(Math.cos(a * PI / 6) * 10), cy + R(Math.sin(a * PI / 6) * 10), '#8a6a5a'); line(far, cx, cy, cx, cy - 8, '#4a3a3a'); line(far, cx, cy, cx + 6, cy + 2, '#4a3a3a'); pt(far, cx, cy, '#c84848'); pt(far, cx - 9, cy - 9, '#e8a078');
    }
    { // dresser and lamp
      const x0 = 490, top = 196, w = 104, b = 262;
      glow(sky, x0 + 70, 150, 70, '#fff0c0', 0.5, 3);
      rect(far, x0, top, w, b - top, '#d89a6a'); rect(far, x0, top, w, 2, '#f0b888'); rect(far, x0 + w - 3, top, 3, b - top, '#a86e4a'); rect(far, x0 - 3, top - 4, w + 6, 4, '#e8aa78'); rect(far, x0 - 3, top - 4, w + 6, 1, '#fcc898');
      for (let j = 0; j < 3; j++) { const yy = top + 6 + j * 19; rect(far, x0 + 6, yy, w - 12, 16, '#c88a5c'); rect(far, x0 + 6, yy, w - 12, 1, '#e8aa78'); rect(far, x0 + 6, yy + 15, w - 12, 1, '#a06844'); disc(far, x0 + w / 2, yy + 8, 2, '#f8e0a0'); }
      rect(far, x0 + 4, b - 2, 6, 2, '#8a5a3c'); rect(far, x0 + w - 10, b - 2, 6, 2, '#8a5a3c');
      const lx = x0 + 70; rect(far, lx - 6, top - 6, 12, 2, '#5aa0a0'); rect(far, lx - 1, top - 30, 2, 24, '#5aa0a0'); for (let k = 0; k < 16; k++) rect(far, lx - 8 - k * 0.4, top - 50 + k, 16 + k * 0.8, 1, k < 2 ? '#fff4c8' : '#ffe09a'); rect(far, lx - 14, top - 35, 28, 1, '#e8b870');
      for (let i = 0; i < 2; i++) { const bx = x0 + 14 + i * 9; block(far, bx, top - 13, 9, ['#6a4a4a', '#a85a5a', '#c87070', '#e89898', '#f0b0b0', '#fff0e0', '#a85a5a'], null); }
    }
    // pennant garland
    { const pts = rope(far, 150, 52, 470, 52, 26, '#8a6a6a', 16); pts.forEach(([X, Y], i) => { const c = ['#e88a8a', '#f0d070', '#8ac8e8', '#a8d890'][i % 4]; for (let k = 0; k < 9; k++) rect(far, X - 5 + k * 0.5, Y + 1 + k, 10 - k, 1, c); pt(far, X - 5, Y + 1, '#ffffff'); }); }
    // mid: towers of giant letter blocks, a stacking-ring toy and the train track
    const mid = mk();
    const bp = { r: ['#5a2a3a', '#a04a50', '#c4646a', '#dc8a86', '#e8a49e', '#fff2e2', '#7a3440'], y: ['#6a4a2a', '#c8963c', '#e4b454', '#f2cc7a', '#f8dc98', '#fff8e8', '#9a6a28'], b: ['#2a3a6a', '#4a6aa8', '#6488c4', '#88a8dc', '#a8c2ec', '#f4f8ff', '#344e88'], g: ['#2a5a3a', '#4a8a56', '#62a46a', '#86c084', '#a4d6a0', '#f4fff0', '#386a42'] };
    const towers = [[30, [['r', 'A'], ['y', 'B'], ['b', 'C']]], [200, [['g', 'J'], ['r', 'W']]], [344, [['b', '1'], ['y', '2'], ['g', '3'], ['r', '*']]], [520, [['y', 'C'], ['b', 'A']]]];
    for (const [x, list] of towers) list.forEach(([k, ch], i) => block(mid, x + ((i * 5) % 7) - 3, 254 - i * 34, 32, bp[k], ch));
    block(mid, 82, 254, 32, bp.g, 'J'); block(mid, 560, 254, 32, bp.r, '1'); block(mid, 600, 262, 24, bp.b, null);
    { // stacking rings
      const cx = 140, b = 286; for (let i = 0; i < 6; i++) { const rw = 22 - i * 3, y = b - 8 - i * 7, c = ['#c4646a', '#e4a454', '#e4d460', '#7ab86a', '#6488c4', '#9a7ac4'][i]; for (let k = -rw; k <= rw; k++) { const u = k / rw, hh = R(4 * Math.sqrt(1 - u * u)); for (let j = -hh; j <= hh; j++) pt(mid, cx + k, y + j, u < -0.5 ? J.mixHex(c, '#ffffff', 0.25) : u > 0.55 ? J.mixHex(c, '#000000', 0.25) : c); } }
      rect(mid, cx - 2, b - 56, 4, 14, '#e8c890'); disc(mid, cx, b - 58, 4, '#e88a6a'); disc(mid, cx - 1, b - 59, 1, '#ffc0a0');
    }
    // the wooden track
    for (let x = 0; x < W; x++) { rect(mid, x, 282, 1, 6, '#c8965e'); pt(mid, x, 282, '#e8b880'); pt(mid, x, 284, '#9a6a40'); pt(mid, x, 285, '#a87648'); pt(mid, x, 287, '#7a5030'); if (x % 64 === 0) rect(mid, x, 283, 1, 4, '#7a5030'); }
    // the train (own layer so it can drift along the track)
    const train = mk();
    { const ty = 282, x0 = 40;
      const wheel = (cx, r, c) => { disc(train, cx, ty - r + 1, r, '#2a2a3a'); disc(train, cx, ty - r + 1, r - 1, c); pt(train, cx, ty - r + 1, '#2a2a3a'); pt(train, cx - 1, ty - r, J.mixHex(c, '#ffffff', 0.4)); };
      // engine faces right
      const ex = x0 + 110;
      rect(train, ex, ty - 30, 22, 22, '#c84a4a'); rect(train, ex, ty - 30, 22, 2, '#e87070'); rect(train, ex + 4, ty - 26, 10, 8, '#ffe8b0'); rect(train, ex + 4, ty - 26, 10, 1, '#c8a070'); rect(train, ex - 2, ty - 34, 26, 4, '#5a5a8a'); rect(train, ex - 2, ty - 34, 26, 1, '#8a8ab8');
      for (let k = 0; k < 26; k++) { const hw = 7; for (let j = -hw; j <= hw; j++) pt(train, ex + 22 + k, ty - 16 + j, j < -4 ? '#6a8ad0' : j > 4 ? '#344e88' : '#4a6aa8'); } for (let k = 0; k < 26; k += 6) rect(train, ex + 22 + k, ty - 23, 2, 15, '#e4b454');
      rect(train, ex + 36, ty - 32, 6, 10, '#3a3a5a'); rect(train, ex + 34, ty - 34, 10, 3, '#5a5a8a'); disc(train, ex + 28, ty - 25, 2, '#e4b454');
      for (let k = 0; k < 6; k++) rect(train, ex + 48 + k, ty - 9 + k * 0.5 - 2, 2, 8 - k, '#c84a4a');
      wheel(ex + 8, 6, '#e4b454'); wheel(ex + 28, 5, '#e4b454'); wheel(ex + 42, 5, '#e4b454'); rect(train, ex + 8, ty - 6, 34, 1, '#9a9ab8');
      // carriages
      const car = (cx, c, c2) => { rect(train, cx, ty - 24, 34, 16, c); rect(train, cx, ty - 24, 34, 2, J.mixHex(c, '#ffffff', 0.35)); rect(train, cx, ty - 10, 34, 2, J.mixHex(c, '#000000', 0.25)); for (let k = 0; k < 3; k++) { rect(train, cx + 4 + k * 10, ty - 20, 6, 6, '#fff2cc'); rect(train, cx + 4 + k * 10, ty - 20, 6, 1, '#d8b888'); } rect(train, cx - 2, ty - 28, 38, 4, c2); rect(train, cx - 2, ty - 28, 38, 1, J.mixHex(c2, '#ffffff', 0.3)); wheel(cx + 8, 5, '#c8c8d8'); wheel(cx + 26, 5, '#c8c8d8'); rect(train, cx + 34, ty - 12, 4, 2, '#5a5a6a'); };
      car(x0, '#62a46a', '#386a42'); car(x0 + 38, '#e4b454', '#9a6a28'); car(x0 + 76 - 2, '#6488c4', '#344e88');
    }
    // near: floor toys in the foreground
    const near = mk();
    for (let y = 296; y < H; y++) for (let x = 0; x < W; x++) pt(near, x, y, ['#8a5a3c', '#7a4c32', '#6a4028'][Math.min(2, qd((y - 296) / 24 * 2, x, y))]);
    for (let x = 0; x < W; x++) { pt(near, x, 296, '#a8744c'); if ((x % 120) === 0) rect(near, x, 296, 1, 24, '#5a3622'); }
    { // beach ball
      const cx = 92, cy = 284, r = 14; for (let y = -r; y <= r; y++) for (let k = -r; k <= r; k++) { const d = Math.hypot(k, y); if (d > r) continue; const a = Math.atan2(y, k * 1.6), sg = ((a + PI) / (2 * PI) * 6 | 0) % 3, g = (k + y) / r; let c = ['#c85a5a', '#f2ead8', '#4a7ac0'][sg]; if (g > 0.5) c = J.mixHex(c, '#2a1a2a', 0.35); else if (g < -0.6) c = J.mixHex(c, '#ffffff', 0.3); if (d > r - 1) c = '#3a2a3a'; pt(near, cx + k, cy + y, c); } disc(near, cx - 5, cy - 6, 2, '#ffffff'); }
    { // spinning top
      const cx = 250, b = 296; for (let k = 0; k < 16; k++) { const hw = R(k < 10 ? 2 + k * 1.3 : 15 - (k - 10) * 2.4); rect(near, cx - hw, b - k - 4, hw * 2 + 1, 1, k % 4 < 2 ? '#d8a040' : '#5a8ac0'); pt(near, cx - hw, b - k - 4, '#2a2030'); pt(near, cx + hw, b - k - 4, '#2a2030'); } rect(near, cx - 1, b - 26, 2, 6, '#8a6a4a'); pt(near, cx, b - 3, '#2a2030'); }
    { // crayons
      const cr = ['#d04848', '#3a7ad0', '#e8b830', '#48a050']; cr.forEach((c, i) => { const x = 380 + i * 4, y = 292 - i * 2; rect(near, x, y, 26, 4, c); rect(near, x, y, 26, 1, J.mixHex(c, '#ffffff', 0.35)); rect(near, x + 5, y, 12, 4, J.mixHex(c, '#000000', 0.2)); for (let k = 0; k < 4; k++) rect(near, x + 26 + k, y + k * 0.5, 1, 4 - k, c); });
    }
    block(near, 470, 268, 26, bp.r, 'B'); block(near, 506, 276, 20, bp.y, null);
    { // toy soldier
      const cx = 600, b = 296; rect(near, cx - 4, b - 14, 3, 14, '#2a2a4a'); rect(near, cx + 1, b - 14, 3, 14, '#2a2a4a'); rect(near, cx - 5, b - 30, 10, 16, '#c84848'); rect(near, cx - 5, b - 30, 2, 16, '#e87070'); rect(near, cx - 5, b - 22, 10, 2, '#f0e0c0'); disc(near, cx, b - 34, 4, '#f0c8a0'); rect(near, cx - 4, b - 48, 8, 12, '#2a2a3a'); rect(near, cx - 4, b - 48, 2, 12, '#4a4a5a'); pt(near, cx - 1, b - 34, '#2a1a1a'); pt(near, cx + 2, b - 34, '#2a1a1a'); rect(near, cx + 6, b - 40, 2, 26, '#8a8a9a');
    }
    // top: a mobile of stars, a moon, a cloud and a little plane
    const top = mk(), rt = J.rng(445);
    rect(top, 0, 0, W, 8, '#5a6aa8'); rect(top, 0, 7, W, 1, '#3a4a80');
    for (let i = 0; i < 4; i++) {
      const cx = i * 160 + 80, bar0 = 26 + (i % 2) * 6;
      rect(top, cx, 8, 1, bar0 - 8, '#3a4a80'); rect(top, cx - 40, bar0, 80, 2, '#c8a078'); rect(top, cx - 40, bar0, 80, 1, '#e8c498');
      for (let k = 0; k < 3; k++) {
        const hx = cx - 34 + k * 34, len = 14 + R(rt() * 26), y = bar0 + 2 + len;
        rect(top, hx, bar0 + 2, 1, len, '#3a4a80');
        const kind = (i + k) % 4;
        if (kind === 0) star5(top, hx, y + 7, 8, ['#a87030', '#e8b848', '#fce090']);
        else if (kind === 1) { mdisc(hx, y + 8, 8); cut(() => mdisc(hx + 4, y + 5, 7)); shade(top, ['#a89058', '#e8d498', '#fff4c8'], { rim: 1, sh: 1 }); }
        else if (kind === 2) { mclump(hx, y + 6, 9, 3, 6, 3, 5, rt); shade(top, ['#8a9ac8', '#dce4f6', '#ffffff'], { rim: 1, sh: 1 }); }
        else { rect(top, hx - 9, y + 4, 18, 5, '#d85a5a'); rect(top, hx - 9, y + 4, 18, 1, '#f08a8a'); rect(top, hx - 2, y + 1, 4, 12, '#4a7ac0'); rect(top, hx - 2, y + 1, 1, 12, '#7aa8e0'); rect(top, hx + 9, y + 3, 2, 7, '#e8b848'); rect(top, hx - 11, y + 2, 3, 4, '#d85a5a'); }
      }
    }
    tint(far, '#a4b4e2', 0.2); tint(mid, '#a8b4de', 0.24); tint(train, '#a8b4de', 0.24); tint(near, '#4a3242', 0.22); tint(top, '#4a5a98', 0.38);
    return { sky, layers: [{ B: far, f: 0.08, yf: 0.06 }, { B: mid, f: 0.22, yf: 0.16 }, { B: train, f: 0.22, yf: 0.16, drift: -14 }, { B: near, f: 0.46, yf: 0.32, off: 30 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'dust', foot: ['#3a2a2a', 0.5] };
  };

  // firework burst frozen mid-bloom: drooping rays of dots, bright near the tip. cols = [glow, tail, body, tip]
  function burst(B, cx, cy, r, n, cols, seed) {
    const rr = J.rng(seed);
    glow(B, cx, cy, r * 1.5, cols[0], 0.35, 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + rr() * 0.2, L = r * (0.8 + rr() * 0.25);
      for (let t = 0.25; t <= 1; t += 0.06) {
        const x = cx + Math.cos(a) * L * t, y = cy + Math.sin(a) * L * t + t * t * r * 0.28;
        if (t < 0.55 && ((t * 50) | 0) % 2) continue;
        pt(B, x, y, t > 0.9 ? cols[3] : t > 0.6 ? cols[2] : cols[1]);
      }
    }
    pt(B, cx, cy, cols[3]);
  }
  // string of light bulbs on a sagging wire; returns nothing. cols cycle through bulbs
  function bulbs(B, x0, y0, x1, y1, sag, wire, cols, step) {
    const pts = rope(B, x0, y0, x1, y1, sag, wire, step || 8);
    pts.forEach(([X, Y], i) => { const c = cols[i % cols.length]; pt(B, X, Y + 1, c); pt(B, X, Y + 2, c); pt(B, X + 1, Y + 1, J.mixHex(c, '#ffffff', 0.5)); });
  }
  // pointed striped tent. pal = [outline, stripeA dark, stripeA, stripeB dark, stripeB, trim]
  function tent(B, cx, base, w, h, rh, pal, door) {
    const x0 = R(cx - w / 2);
    for (let y = base - h; y < base; y++) for (let k = 0; k < w; k++) { const st = (((k + 2) / 8) | 0) % 2, u = k / w; let c = st ? pal[2] : pal[4]; if (u > 0.68) c = st ? pal[1] : pal[3]; if (k === 0 || k === w - 1) c = pal[0]; pt(B, x0 + k, y, c); }
    for (let k = 0; k < rh; k++) { const hw = (w / 2 + 3) * (k / rh), y = base - h - rh + k; for (let j = -R(hw); j <= R(hw); j++) { const u = j / (hw + 0.01), st = ((((u + 1) * 4) | 0) % 2); let c = st ? pal[2] : pal[4]; if (u > 0.35) c = st ? pal[1] : pal[3]; if (Math.abs(j) === R(hw)) c = pal[0]; pt(B, cx + j, y, c); } }
    for (let k = -R(w / 2 + 3); k <= R(w / 2 + 3); k++) { const sc = R(Math.abs(Math.sin(k / 3)) * 2); rect(B, cx + k, base - h, 1, 2 + sc, pal[5]); pt(B, cx + k, base - h + 2 + sc, pal[0]); }
    rect(B, cx, base - h - rh - 8, 1, 8, pal[0]); for (let k = 0; k < 4; k++) rect(B, cx + 1, base - h - rh - 8 + k * 0.5, 6 - k * 1.5, 1, pal[5]);
    if (door) { for (let y = 0; y < h * 0.62; y++) { const hw = R(Math.min(w * 0.16, (y + 2) * 0.4)); rect(B, cx - hw, base - R(h * 0.62) + y, hw * 2 + 1, 1, y < 2 ? door[1] : door[0]); } }
  }

  S.carnival = () => {
    const sky = grad(['#16123a', '#261c52', '#4a2a68', '#843e76', '#c45e72', '#ec9070', '#fcc488'], [0, 0.18, 0.36, 0.54, 0.7, 0.86, 1]);
    stars(sky, 90, 451, 0, 150, ['#fff4e0', '#a898d0', '#6a5a98']);
    burst(sky, 116, 146, 28, 22, ['#f8a8d0', '#a8406a', '#f070a8', '#ffe0f0'], 1);
    burst(sky, 336, 122, 36, 26, ['#ffe6a0', '#a86a30', '#f8c050', '#fff8d8'], 2);
    burst(sky, 540, 158, 22, 18, ['#a8f0ff', '#3a7aa0', '#70d0f0', '#e8ffff'], 3);
    burst(sky, 236, 176, 14, 14, ['#c8f8b0', '#4a8a50', '#90e070', '#f0fff0'], 4);
    for (const [x, y, w] of [[40, 196, 110], [300, 210, 150], [500, 186, 90]]) streak(sky, x, y, w, 3, '#b45a74', '#d07a7e', '#94486c');
    // far: low hills, a roller coaster and distant tents, all in the dusk haze
    const far = mk(), hf = ridge(452, 8, [2, 3, 5]);
    const ct = (x) => 196 + 34 * Math.cos((x / W) * PI * 4) + 14 * Math.sin((x / W) * PI * 6 + 1) + (Math.abs(((x + 40) % 320) - 160) < 30 ? -18 * Math.cos(((((x + 40) % 320) - 160) / 30) * PI / 2) : 0);
    for (let x = 0; x < W; x++) { const y = ct(x); mrow(R(y), x, x + 1); mrow(R(y) + 1, x, x); if (x % 10 === 0) mline(x, y, x, 262, 0.6); if (x % 20 === 0) { mline(x, y + 3, x + 10, Math.max(y, ct(x + 10)) + 24, 0.5); mline(x + 10, ct(x + 10) + 3, x, Math.max(y, ct(x)) + 24, 0.5); } }
    for (let i = 0; i < 5; i++) { const x = 40 + i * 130, b = 258; mpoly([[x - 16, b], [x + 16, b], [x + 16, b - 10], [x, b - 24], [x - 16, b - 10]]); mrect(x, b - 30, 1, 6); }
    mcol((x) => 254 - hf(x));
    shade(far, ['#3c2c5c', '#46325e', '#563a6a', '#6c4676'], { rim: 1, sh: 0, haze: '#7c4a72', h0: 190, h1: 270, hm: 0.55 });
    for (let x = 4; x < W; x += 9) { const y = R(ct(x)) - 1; pt(far, x, y, (x / 9 | 0) % 2 ? '#ffd88a' : '#ff9ab8'); }
    for (let i = 0; i < 40; i++) { const x = (i * 53) % W, y = 252 - hf(x) + 2 + (i % 4); pt(far, x, y, i % 3 ? '#ffd88a' : '#f8a8c8'); }
    // the ferris wheel
    const wheel = mk(), cx = 210, cy = 172, Rw = 72;
    { const st = ['#2c2048', '#3e2c5c', '#56407a', '#7a5c9a'];
      for (const s of [-1, 1]) { mline(cx, cy, cx + s * 40, 276, 3, 4); mline(cx + s * 16, cy + 40, cx + s * 26, cy + 40, 1.2); }
      mline(cx - 26, cy + 66, cx + 26, cy + 66, 1.4);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; mline(cx, cy, cx + Math.cos(a) * Rw, cy + Math.sin(a) * Rw, 1.1, 0.7); }
      for (let a = 0; a < PI * 2; a += 0.004) { mrow(R(cy + Math.sin(a) * Rw), cx + Math.cos(a) * Rw - 1, cx + Math.cos(a) * Rw + 1); mrow(R(cy + Math.sin(a) * (Rw - 7)), cx + Math.cos(a) * (Rw - 7), cx + Math.cos(a) * (Rw - 7)); }
      for (let i = 0; i < 32; i++) { const a0 = (i / 32) * PI * 2, a1 = ((i + 1) / 32) * PI * 2; mline(cx + Math.cos(a0) * Rw, cy + Math.sin(a0) * Rw, cx + Math.cos(a1) * (Rw - 7), cy + Math.sin(a1) * (Rw - 7), 0.5); }
      mdisc(cx, cy, 9);
      shade(wheel, st, { rim: 1, sh: 1 });
      disc(wheel, cx, cy, 6, '#8a6aa8'); disc(wheel, cx - 1, cy - 1, 3, '#c8a8e0'); pt(wheel, cx, cy, '#ffe8b0');
      const gc = [['#c85a6a', '#e88a8a'], ['#e0a050', '#f8c878'], ['#5a8ac8', '#88b8e8'], ['#6aa870', '#98d098']];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * PI * 2 + PI / 16, px0 = R(cx + Math.cos(a) * Rw), py0 = R(cy + Math.sin(a) * Rw), c = gc[i % 4];
        rect(wheel, px0, py0, 1, 4, '#2c2048');
        const gx = px0 - 5, gy = py0 + 4;
        rect(wheel, gx, gy, 11, 9, c[0]); rect(wheel, gx, gy, 11, 1, c[1]); rect(wheel, gx + 2, gy + 2, 7, 3, '#ffe6a8'); rect(wheel, gx + 2, gy + 2, 7, 1, '#ffd080'); rect(wheel, gx - 1, gy - 1, 13, 1, '#2c2048'); rect(wheel, gx, gy + 9, 11, 1, '#2c2048'); rect(wheel, gx + 10, gy, 1, 9, J.mixHex(c[0], '#000000', 0.3));
      }
      for (let i = 0; i < 64; i++) { const a = (i / 64) * PI * 2, X = R(cx + Math.cos(a) * (Rw + 1)), Y = R(cy + Math.sin(a) * (Rw + 1)); pt(wheel, X, Y, i % 2 ? '#ffe0a0' : '#ffa0c0'); }
      for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; for (let t = 0.3; t < 0.95; t += 0.16) pt(wheel, cx + Math.cos(a) * Rw * t, cy + Math.sin(a) * Rw * t, '#ffe8b8'); }
      // ticket booth at the foot
      rect(wheel, cx - 16, 252, 32, 24, '#4a2e5a'); rect(wheel, cx - 16, 252, 3, 24, '#5e3c6e'); rect(wheel, cx - 9, 258, 18, 8, '#ffd890'); rect(wheel, cx - 9, 258, 18, 1, '#e8a860'); for (let k = -18; k < 18; k++) rect(wheel, cx + k, 248, 1, 4 + (Math.abs(Math.sin(k / 3)) * 2 | 0), ((k + 40) >> 2) % 2 ? '#c85a6a' : '#e8d0c0');
    }
    // a helter-skelter in the distance on the wheel layer
    { const hx = 470, b = 270, hh = 120; for (let y = b - hh; y < b; y++) { const hw = 8 + (y - (b - hh)) * 0.06; for (let k = -R(hw); k <= R(hw); k++) pt(wheel, hx + k, y, k < -hw * 0.4 ? '#a87a9a' : k > hw * 0.4 ? '#6a4a72' : '#8a6488'); } for (let k = 0; k < 18; k++) { const hw = 13 * k / 18; for (let j = -R(hw); j <= R(hw); j++) pt(wheel, hx + j, b - hh - 18 + k, ((j + 40) >> 2) % 2 ? '#c46a7a' : '#e8c8b8'); } rect(wheel, hx, b - hh - 26, 1, 8, '#3e2c5c'); rect(wheel, hx + 1, b - hh - 26, 5, 3, '#f0a0b8');
      for (let t = 0; t < 7 * PI; t += 0.02) { const y = b - 6 - t * (hh - 10) / (7 * PI), hw = 8 + (y - (b - hh)) * 0.06 + 5, X = hx + Math.cos(t) * hw; if (Math.sin(t) > -0.2) { pt(wheel, X, y, '#e8d0a8'); pt(wheel, X, y + 1, '#b08870'); pt(wheel, X, y + 2, '#b08870'); } } }
    // mid: striped tents with lit doorways, a carousel, lamp posts with string lights
    const mid = mk();
    const tp = [['#2c1630', '#7a3446', '#9a4656', '#b49090', '#d4b0a6', '#e8c070'], ['#1e1a38', '#2e4a6a', '#3e6286', '#a8a4b4', '#cac4cc', '#e8c070']];
    const door = ['#ffd890', '#fff0c0'];
    tent(mid, 60, 276, 56, 30, 34, tp[0], door); tent(mid, 330, 278, 70, 34, 40, tp[1], door); tent(mid, 410, 274, 40, 24, 26, tp[0], door); tent(mid, 600, 276, 48, 28, 30, tp[1], door);
    { // carousel
      const ccx = 180, b = 278, cw = 96;
      for (let y = 0; y < 10; y++) rect(mid, ccx - cw / 2, b - 10 + y, cw, 1, y < 2 ? '#e8c070' : y < 4 ? '#b08850' : '#6a4a4a');
      for (let k = 0; k < 9; k++) { const x = ccx - cw / 2 + 6 + k * 10.5; rect(mid, x, b - 56, 2, 46, '#e8d0a0'); rect(mid, x, b - 56, 1, 46, '#fff0c8'); if (k % 2 === 0) { const hy = b - 36 + (k % 4) * 3; rect(mid, x - 5, hy, 12, 6, '#f4ece0'); rect(mid, x - 5, hy + 5, 12, 1, '#b8a8a8'); rect(mid, x + 6, hy - 5, 4, 6, '#f4ece0'); rect(mid, x - 4, hy + 6, 1, 5, '#c8b8b0'); rect(mid, x + 5, hy + 6, 1, 5, '#c8b8b0'); rect(mid, x - 6, hy, 1, 3, '#c85a6a'); } }
      rect(mid, ccx - cw / 2 - 4, b - 62, cw + 8, 7, '#e8c070'); rect(mid, ccx - cw / 2 - 4, b - 62, cw + 8, 1, '#fff0b0'); for (let x = ccx - cw / 2 - 4; x < ccx + cw / 2 + 4; x += 6) pt(mid, x + 2, b - 59, '#fff8d8');
      for (let k = 0; k < 26; k++) { const hw = (cw / 2 + 6) * (k / 26), y = b - 88 + k; for (let j = -R(hw); j <= R(hw); j++) { const u = j / (hw + 0.01), st = (((u + 1) * 6) | 0) % 2; pt(mid, ccx + j, y, st ? (u > 0.3 ? '#7a3446' : '#a84a5a') : (u > 0.3 ? '#b49090' : '#e0c4b4')); } }
      for (let k = -cw / 2 - 6; k <= cw / 2 + 6; k++) { const sc = R(Math.abs(Math.sin(k / 4)) * 3); rect(mid, ccx + k, b - 62 - 1, 1, 1, '#c89848'); for (let j = 0; j < sc; j++) pt(mid, ccx + k, b - 55 + j, '#a84a5a'); }
      disc(mid, ccx, b - 90, 3, '#e8c070'); rect(mid, ccx, b - 102, 1, 10, '#2c1630'); rect(mid, ccx + 1, b - 102, 6, 3, '#f0a0b8');
    }
    const posts = [0, 120, 250, 380, 500];
    for (const x of posts) { rect(mid, x, 222, 2, 56, '#2c2040'); rect(mid, x - 3, 220, 8, 2, '#3e2c5c'); lamp(mid, x + 1, 216, 2, '#fff6d0', '#ffd890', '#8a5a6a', 10); }
    for (let i = 0; i < posts.length; i++) { const a = posts[i], b = i + 1 < posts.length ? posts[i + 1] : W; bulbs(mid, a + 1, 222, b + 1, 222, 14, '#2c2040', ['#ffe08a', '#ff9ab8', '#a8e8ff', '#c8f0a0'], 7); }
    for (let x = 0; x < W; x++) { for (let y = 276; y < H; y++) pt(mid, x, y, bay(x, y) < (y - 276) / 40 ? '#2a1a34' : '#3a2440'); if (bay(x, 276) < 0.7) pt(mid, x, 276, '#5a3a5a'); }
    // near: food stalls under scalloped awnings and a balloon seller
    const near = mk(), nb = 300;
    for (let y = nb; y < H; y++) for (let x = 0; x < W; x++) pt(near, x, y, '#1a1024');
    const stall = (x, w, c1, c2) => {
      rect(near, x, nb - 40, w, 40, '#24162e'); rect(near, x, nb - 40, 2, 40, '#342040'); rect(near, x + 4, nb - 30, w - 8, 12, '#e8a860'); rect(near, x + 4, nb - 30, w - 8, 1, '#ffd890'); rect(near, x + 4, nb - 19, w - 8, 2, '#a86a48');
      for (let k = 0; k < 6; k++) { rect(near, x + 8 + k * ((w - 16) / 6), nb - 26, 3, 4, ['#f0e0c0', '#c86a50', '#f8d070'][k % 3]); }
      for (let y = 0; y < 12; y++) for (let k = -3; k < w + 3; k++) { const st = (((k + 30) / 6) | 0) % 2; pt(near, x + k, nb - 54 + y, y < 1 ? '#1a1024' : st ? c1 : c2); }
      for (let k = -3; k < w + 3; k++) { const ph = ((k + 30) % 6) / 6, d = R(Math.sin(ph * PI) * 3); for (let j = 0; j < d; j++) pt(near, x + k, nb - 42 + j, (((k + 30) / 6) | 0) % 2 ? c1 : c2); }
      rect(near, x - 2, nb - 56, w + 4, 2, '#1a1024');
    };
    stall(40, 64, '#8a3446', '#c8a898'); stall(300, 72, '#2e4a6a', '#b8b4c0'); stall(520, 56, '#7a5a2a', '#d0bc98');
    { // balloon seller
      const bx = 200; rect(near, bx - 3, nb - 30, 6, 30, '#1e1428'); disc(near, bx, nb - 34, 4, '#1e1428');
      const bc = [['#a83a50', '#d86078'], ['#c88a30', '#f0b850'], ['#3a6aa0', '#5a90d0'], ['#4a8a50', '#70b878'], ['#7a4a9a', '#a070c8']];
      for (let i = 0; i < 7; i++) { const a = -PI / 2 + (i - 3) * 0.32, L = 44 + (i % 3) * 8, ex = bx + 4 + Math.cos(a) * L * 0.6, ey = nb - 34 + Math.sin(a) * L; line(near, bx + 4, nb - 30, ex, ey + 7, '#c8b8c8'); const c = bc[i % 5]; mell(ex, ey, 6, 7.5); shade(near, ['#1e1428', c[0], c[1], J.mixHex(c[1], '#ffffff', 0.4)], { rim: 2, sh: 1 }); pt(near, R(ex) - 2, R(ey) - 3, '#ffffff'); pt(near, ex, ey + 8, c[0]); }
    }
    // top: bunting and string lights
    const top = mk();
    for (let i = 0; i < 4; i++) { const pts = rope(top, i * 160, 14, i * 160 + 160, 14, 18, '#2a1a34', 12); pts.forEach(([X, Y], k) => { const c = ['#c8506a', '#e8b850', '#4a8ac8', '#6ab070'][(k + i) % 4]; for (let j = 0; j < 10; j++) rect(top, X - 5 + j * 0.5, Y + 1 + j, 10 - j, 1, j === 0 ? J.mixHex(c, '#ffffff', 0.3) : c); }); }
    for (let i = 0; i < 4; i++) bulbs(top, i * 160 + 80, 6, i * 160 + 240, 6, 30, '#2a1a34', ['#ffe08a', '#ffb0c8', '#b0f0ff'], 9);
    return { sky, layers: [{ B: far, f: 0.05, yf: 0.04 }, { B: wheel, f: 0.12, yf: 0.1 }, { B: mid, f: 0.24, yf: 0.18 }, { B: near, f: 0.46, yf: 0.32, off: 30 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'fireworks', foot: ['#1e1226', 0.5] };
  };

  // blend every painted pixel toward hex by a (atmospheric tint of a whole layer, no dithering)
  function tint(B, hex, a, y0, y1) {
    const [tr, tg, tb] = J.hex(hex);
    for (let i = (y0 || 0) * W, n = (y1 || H) * W; i < n; i++) { const v = B.d[i]; if (!v) continue; const r0 = v & 255, g0 = (v >> 8) & 255, b0 = (v >> 16) & 255; B.d[i] = ((255 << 24) | (R(b0 + (tb - b0) * a) << 16) | (R(g0 + (tg - g0) * a) << 8) | R(r0 + (tr - r0) * a)) >>> 0; }
  }
  // spotlight cone from (x0, y0) to (x1, y1), half-widths w0 -> w1, brightening what it falls on
  function beam(B, x0, y0, x1, y1, w0, w1, hex, a) {
    const [gr, gg, gb] = J.hex(hex);
    for (let y = Math.max(0, R(y0)); y <= Math.min(H - 1, R(y1)); y++) {
      const v = (y - y0) / (y1 - y0), cx = x0 + (x1 - x0) * v, hw = w0 + (w1 - w0) * v;
      for (let x = R(cx - hw); x <= R(cx + hw); x++) {
        const e = 1 - Math.abs(x - cx) / hw, lv = Math.min(2, qd(e * 3.2, x, y)); if (lv <= 0) continue;
        const i = y * W + wx(x), p = B.d[i]; if (!p) continue;
        const t = a * lv / 2 * (1 - v * 0.35), r0 = p & 255, g0 = (p >> 8) & 255, b0 = (p >> 16) & 255;
        B.d[i] = ((255 << 24) | (R(b0 + (gb - b0) * t) << 16) | (R(g0 + (gg - g0) * t) << 8) | R(r0 + (gr - r0) * t)) >>> 0;
      }
    }
  }

  S.bigtop = () => {
    // the canvas: panels radiating from two king-pole peaks per repeat, dark at the crown
    const sky = mk(), far = mk();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px0 = x < 320 ? 160 : 480, dx = x - px0, dy = y + 70, a = Math.atan2(dx, dy), st = ((((a / PI) * 22) | 0) + 40) % 2;
      const sag = Math.abs(((a / PI) * 22 % 1 + 1) % 1 - 0.5);
      const lt = cl((y - 10) / 210) + (sag < 0.08 ? -0.15 : 0);
      const lv = Math.max(0, Math.min(3, qd(lt * 3, x, y)));
      let c = st ? ['#240a16', '#3a1020', '#521828', '#6a2030'][lv] : ['#2a1a22', '#46303a', '#64484c', '#7e5e5a'][lv];
      if (Math.abs(x - 320) < 1 || x === 0) c = '#1a0810';
      const i = y * W + x; far.d[i] = C(c); sky.d[i] = lv < 2 ? far.d[i] : C(st ? '#3a1020' : '#46303a');
    }
    // grandstand: tiers of benches packed with a silhouetted crowd, rim-lit from the rigging
    const rc = J.rng(461);
    const person = (x, y, r, col, rim) => {
      disc(far, x, y, r, col); rect(far, x - r - 2, y + r - 1, r * 2 + 5, 9, col); rect(far, x - r - 1, y + r - 2, r * 2 + 3, 1, col);
      for (let a = -2.7; a < -1.1; a += 0.25) pt(far, x + Math.cos(a) * r, y + Math.sin(a) * r, rim);
      pt(far, x - r - 1, y + r - 1, rim);
    };
    for (let row = 0; row < 7; row++) {
      const by = 194 + row * 13, f = row / 6, r = R(2 + f * 2), gap = 7 + f * 5;
      const col = J.mixHex('#2c1824', '#0e040a', f), rim = J.mixHex('#7a5a64', '#6a4450', f), bench = J.mixHex('#6a4442', '#4a2a2a', f);
      rect(far, 0, by, W, 13, J.mixHex('#4e3240', '#2e1822', f)); rect(far, 0, by + 10, W, 1, J.mixHex(bench, '#8a6040', 0.4)); rect(far, 0, by + 11, W, 2, bench);
      for (let x = rc() * gap; x < W; x += gap * (0.8 + rc() * 0.5)) {
        if (((x + 40) % 160) < 14) continue; // aisles
        const hx = R(x), hy = by + 2 + (rc() < 0.25 ? -1 : 0);
        person(hx, hy, r, col, rim);
        const k = rc();
        if (k < 0.08) { rect(far, hx - r, hy - r - 3, r * 2 + 1, 3, col); rect(far, hx - r - 1, hy - r, r * 2 + 3, 1, col); }
        else if (k < 0.16) { line(far, hx - r - 1, hy + 2, hx - r - 3, hy - 6, col); line(far, hx + r + 1, hy + 2, hx + r + 3, hy - 6, col); }
        else if (k < 0.2 && row > 3) { rect(far, hx + r, hy + 3, 3, 4, '#c8b8a0'); rect(far, hx + r, hy + 3, 3, 1, '#ffe8a0'); pt(far, hx + r + 1, hy + 5, '#a84040'); }
        else if (k < 0.25) pt(far, hx + r + 1, hy + 4, rc() < 0.5 ? '#ffe08a' : '#a8e8ff');
      }
    }
    for (let x = 0; x < W; x++) { const a = ((x + 40) % 160); if (a < 12) for (let y = 194; y < 285; y++) pt(far, x, y, (y >> 2) % 2 ? '#2e1a20' : '#3a2228'); }
    rect(far, 0, 284, W, 3, '#8a6a3a'); rect(far, 0, 284, W, 1, '#c8a050'); for (let x = 0; x < W; x += 10) rect(far, x, 276, 2, 8, '#6a4a2a');
    rect(far, 0, 276, W, 2, '#a88040');
    for (let y = 287; y < H; y++) for (let x = 0; x < W; x++) pt(far, x, y, bay(x, y) < (y - 287) / 40 ? '#2a1018' : '#381820');
    beam(far, 120, 0, 60, 300, 6, 46, '#fff0c8', 0.32); beam(far, 300, 0, 380, 300, 6, 52, '#fff0c8', 0.3); beam(far, 520, 0, 470, 300, 5, 40, '#ffd8e8', 0.28);
    // mid: king poles, rigging, trapezes, a tightrope and a rope ladder
    const mid = mk(), pole = (x) => {
      for (let y = 0; y < 286; y++) for (let k = -3; k <= 3; k++) { const st = ((y + k * 1.5 + 200) % 14) < 7; let c = st ? '#94363e' : '#b8a898'; if (k <= -2) c = st ? '#b04a52' : '#d4c6b4'; else if (k >= 2) c = st ? '#62222c' : '#86786e'; if (Math.abs(k) === 3) c = '#2a1018'; pt(mid, x + k, y, c); }
      rect(mid, x - 6, 280, 13, 6, '#6a4a3a'); rect(mid, x - 6, 280, 13, 1, '#a88060');
    };
    const poles = [150, 470];
    for (const x of poles) {
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) line(mid, x, 10 + k * 18, x + s * (90 + k * 40), -10, '#3a2028');
      pole(x);
      rect(mid, x - 14, 120, 29, 4, '#8a6a4a'); rect(mid, x - 14, 120, 29, 1, '#c8a070'); rect(mid, x - 14, 124, 29, 1, '#4a2a22'); line(mid, x - 12, 124, x - 3, 140, '#4a2a22'); line(mid, x + 12, 124, x + 3, 140, '#4a2a22');
    }
    rope(mid, poles[0] + 14, 121, poles[1] - 14, 121, 6, '#c8b8a0');
    rope(mid, poles[1] + 14, 121, poles[0] + W - 14, 121, 6, '#c8b8a0');
    const trap = (x, y0, len, w) => { line(mid, x - w / 2, y0, x - w / 2 + 1, y0 + len, '#c8b8a0'); line(mid, x + w / 2, y0, x + w / 2 - 1, y0 + len, '#c8b8a0'); rect(mid, x - w / 2, y0 + len, w + 1, 2, '#c8a050'); rect(mid, x - w / 2, y0 + len, w + 1, 1, '#f0d080'); };
    trap(236, 0, 132, 14); trap(292, 0, 158, 14); trap(560, 0, 146, 16); trap(40, 0, 124, 12);
    { const x = 380; for (let y = 0; y < 170; y++) { pt(mid, x, y + Math.sin(y / 40) * 2, '#a89880'); pt(mid, x + 8, y + Math.sin(y / 40) * 2, '#a89880'); if (y % 9 === 0) line(mid, x, y, x + 8, y, '#c8b8a0'); } }
    // near: the ring curb with gold stars, a pedestal and the front row
    const near = mk();
    for (let x = 0; x < W; x++) {
      const t = 274 + R(Math.sin((x / W) * PI * 2) * 3);
      for (let y = t; y < t + 12; y++) { const m = y - t; pt(near, x, y, m < 2 ? '#e8c060' : m < 3 ? '#a87a3a' : m > 10 ? '#5a1622' : ((x % 32) < 16 ? '#a8303c' : '#8a2432')); }
      if (x % 32 === 8) { const sy = t + 7; for (let k = -2; k <= 2; k++) { pt(near, x + k, sy, '#f0d070'); pt(near, x, sy + k, '#f0d070'); } pt(near, x, sy, '#fff8d0'); }
      for (let y = t + 12; y < H; y++) pt(near, x, y, bay(x, y) < (y - t - 12) / 20 ? '#140810' : '#1e0c16');
    }
    { const x = 260, b = 276; for (let k = 0; k < 20; k++) { const hw = 13 - Math.abs(k - 10) * 0.3; rect(near, x - hw, b - 22 + k, hw * 2, 1, k < 3 ? '#f0d070' : k > 16 ? '#c8a050' : (k % 6 < 3 ? '#3a5aa8' : '#c84a5a')); } for (let k = -2; k <= 2; k++) { pt(near, x + k, b - 12, '#ffffff'); pt(near, x, b - 12 + k, '#ffffff'); } }
    for (let i = 0; i < 46; i++) { const x = i * 14 + ((i * 7) % 5), hy = 300 + ((i * 13) % 5), col = i % 3 ? '#0c040a' : '#12060e'; disc(near, x, hy, 5, col); rect(near, x - 8, hy + 3, 17, 20, col); if (i % 9 === 4) { rect(near, x + 5, hy - 12, 2, 10, col); disc(near, x + 6, hy - 13, 2, col); } }
    // top: scalloped valance and hanging bulbs
    const top = mk();
    for (let x = 0; x < W; x++) {
      const bx = x % 40, dip = R(Math.sin((bx / 40) * PI) * 9), st = (x % 20) < 10;
      for (let y = 0; y < 16 + dip; y++) pt(top, x, y, y < 3 ? '#1a0810' : st ? (y > 10 + dip ? '#7a2030' : '#a02c3a') : (y > 10 + dip ? '#a89080' : '#d0c0aa'));
      rect(top, x, 16 + dip, 1, 2, '#c89a48'); pt(top, x, 18 + dip, x % 2 ? '#8a6a30' : '#e8c060');
    }
    for (let i = 0; i < 16; i++) { const x = i * 40 + 20, y = 25 + 9; rect(top, x, y, 1, 4, '#3a2028'); lamp(top, x, y + 6, 1, '#fffae0', '#ffd890', '#8a5a40', 5); }
    return { sky, layers: [{ B: far, f: 0.06, yf: 0.05 }, { B: mid, f: 0.2, yf: 0.16 }, { B: near, f: 0.44, yf: 0.32, off: 30 }, { B: top, f: 0.6, yf: 0.4, top: true }], particles: 'confetti' };
  };

  // direct-draw painters other background files may reuse (all take a kit buffer first)
  J.bg.kit2 = { grad, halo, glow, streak, tint, beam, mist, fog, orb, rope, pillar, column, blade, frond, lolly, cane, block, tent, bulbs, burst, sheet, hills, icing, qd };
})();
