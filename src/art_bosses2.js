'use strict';
/* Boss art: Queen Thornelia, Maestro Phantasmo, Jester Jangles.
   These bosses are puppets built from many parts (heads, petals, hands, props) that boss2.js
   animates procedurally. The parts are painted at load time by a tiny shape painter (shaded
   ellipses / polygons / limbs with top-left light, selective inner outlines, coloured outer
   outline) and then hand-detailed with pixel stamps, and registered as ordinary J.art sprites. */
(() => {
  const A = J.art;

  // ------------------------------------------------------------------ painter
  class Painter {
    constructor(w, h) { this.w = w; this.h = h; this.ch = new Array(w * h).fill(null); this.part = new Int16Array(w * h); this.ramps = ['']; this.sep = [false]; this.n = 0; this.tf = null; }
    rot(a, px, py) { this.tf = a === undefined ? null : { c: Math.cos(a), s: Math.sin(a), px, py, a }; return this; }
    pt(x, y) { const t = this.tf; if (!t) return [x, y]; const dx = x - t.px, dy = y - t.py; return [t.px + dx * t.c - dy * t.s, t.py + dx * t.s + dy * t.c]; }
    begin(ramp, o) { this.n++; this.ramps[this.n] = ramp; this.sep[this.n] = !(o && o.join); }
    put(x, y, ramp, s) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const n = ramp.length, i = Math.max(0, Math.min(n - 1, Math.floor((s * 0.5 + 0.5) * n)));
      this.ch[y * this.w + x] = ramp[i]; this.part[y * this.w + x] = this.n;
    }
    // shaded ellipse; o: {light, rot, clip(x,y), join, flat}
    ell(cx, cy, rx, ry, ramp, o = {}) {
      this.begin(ramp, o);
      const [X, Y] = this.pt(cx, cy), ang = (o.rot || 0) + (this.tf ? this.tf.a : 0), c = Math.cos(ang), s = Math.sin(ang), R = Math.max(rx, ry) + 2;
      for (let y = Math.floor(Y - R); y <= Y + R; y++) for (let x = Math.floor(X - R); x <= X + R; x++) {
        const ex = x + 0.5 - X, ey = y + 0.5 - Y;
        const u = (ex * c + ey * s) / rx, v = (-ex * s + ey * c) / ry, d = u * u + v * v;
        if (d > 1 || (o.clip && !o.clip(x, y))) continue;
        const nz = Math.sqrt(1 - d), nx = u * c - v * s, ny = u * s + v * c;
        this.put(x, y, ramp, o.flat !== undefined ? o.flat : (-0.5 * nx - 0.7 * ny + 0.5 * nz) * 1.3 - 0.55 + (o.light || 0));
      }
      return this;
    }
    // shaded polygon (gradient toward the top-left light); o: {light, flat, gx, gy, join, clip}
    poly(pts, ramp, o = {}) {
      this.begin(ramp, o);
      pts = pts.map((p) => this.pt(p[0], p[1]));
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rx = (x1 - x0) / 2 || 1, ry = (y1 - y0) / 2 || 1;
      const gx = o.gx ?? 0.6, gy = o.gy ?? 0.85;
      for (let y = Math.floor(y0) - 1; y <= y1 + 1; y++) for (let x = Math.floor(x0) - 1; x <= x1 + 1; x++) {
        const qx = x + 0.5, qy = y + 0.5; let ins = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > qy) !== (b[1] > qy) && qx < (b[0] - a[0]) * (qy - a[1]) / (b[1] - a[1] + 1e-9) + a[0]) ins = !ins; }
        if (!ins || (o.clip && !o.clip(x, y))) continue;
        this.put(x, y, ramp, o.flat !== undefined ? o.flat : -((qx - mx) / rx * gx + (qy - my) / ry * gy) + (o.light || 0));
      }
      return this;
    }
    // thick limb along a polyline; widths per vertex (diameter)
    limb(pts, widths, ramp, o = {}) {
      this.begin(ramp, o);
      pts = pts.map((p) => this.pt(p[0], p[1]));
      const S = [];
      for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) + 1; for (let k = 0; k <= n; k++) { const t = k / n; S.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (widths[i] + (widths[i + 1] - widths[i]) * t) / 2]); } }
      const xs = S.map((q) => q[0]), ys = S.map((q) => q[1]), m = Math.max(...widths);
      for (let y = Math.floor(Math.min(...ys) - m); y <= Math.max(...ys) + m; y++) for (let x = Math.floor(Math.min(...xs) - m); x <= Math.max(...xs) + m; x++) {
        let best = 9, bx = 0, by = 0;
        for (const q of S) { const dx = x + 0.5 - q[0], dy = y + 0.5 - q[1], d = Math.hypot(dx, dy) / q[2]; if (d < best) { best = d; bx = dx / q[2]; by = dy / q[2]; } }
        if (best > 1) continue;
        this.put(x, y, ramp, o.flat !== undefined ? o.flat : (-0.5 * bx - 0.7 * by + 0.5 * Math.sqrt(1 - best * best)) * 1.3 - 0.5 + (o.light || 0));
      }
      return this;
    }
    px(x, y, c) { [x, y] = this.pt(x, y); x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) { this.ch[y * this.w + x] = c === '.' ? null : c; this.part[y * this.w + x] = c === '.' ? 0 : this.n; } return this; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return this; }
    // hand-drawn detail rows; ' ' = leave, '.' = erase. Stamps follow the transform's position only.
    st(x, y, rows) {
      [x, y] = this.pt(x, y); x = Math.round(x); y = Math.round(y); const t = this.tf; this.tf = null;
      rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== ' ') this.px(x + i, y + j, r[i]); });
      this.tf = t; return this;
    }
    // recolour existing pixels inside a mask (for stripes, spots, patterns): map {from: to}
    tint(test, map) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = y * this.w + x, c = this.ch[i]; if (c && map[c] && test(x, y)) this.ch[i] = map[c]; } return this; }
    out(name, pal, o = {}) {
      const { w, h, ch, part } = this, res = ch.slice();
      if (o.inner !== false) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, a = part[i]; if (!ch[i] || !a) continue;
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const b = part[yy * w + xx];
          if (b > a && ch[yy * w + xx] && this.sep[b] && this.ramps[a]) { res[i] = this.ramps[a][0]; break; }
        }
      }
      const ol = o.ol === undefined ? 'o' : o.ol;
      if (ol) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (ch[i]) continue;
        if ((x > 0 && ch[i - 1]) || (x < w - 1 && ch[i + 1]) || (y > 0 && ch[i - w]) || (y < h - 1 && ch[i + w])) res[i] = ol;
      }
      const rows = []; for (let y = 0; y < h; y++) { let r = ''; for (let x = 0; x < w; x++) r += res[y * w + x] || '.'; rows.push(r); }
      return A.def(name, pal, rows, { ax: o.ax ?? Math.round(w / 2), ay: o.ay ?? h });
    }
  }
  A.Painter = A.Painter || Painter;
  const P = (w, h) => new Painter(w, h);
  const TAU = Math.PI * 2;

  // =====================================================================================
  // QUEEN THORNELIA
  // =====================================================================================
  const TP = {
    o: '#2a1631', O: '#3a0a2a',
    // crimson bulb
    a: '#5e0f3c', b: '#96194c', c: '#cc2e5c', d: '#ee5c78', e: '#ffa2a8',
    // lily petals
    p: '#6a1a5e', q: '#b23a90', r: '#ee76ba', s: '#ffbcdc', t: '#fff2f6',
    // leaf greens
    f: '#12402e', g: '#1f6a38', h: '#3c9c3e', i: '#7cd048', j: '#c8f47a',
    // lips / lime
    k: '#5a8a14', l: '#a6d62a', m: '#e4f87a',
    // gold
    G: '#8a5210', H: '#d8921c', Y: '#ffd23e', Z: '#fff6a8',
    // roots / wood
    u: '#3c2218', v: '#6a3c22', x: '#9c6436', y: '#cc9a5c',
    // mouth
    M: '#3a0618', N: '#7a1030', T: '#ff7a96', U: '#ffb4c0',
    w: '#ffffff', W: '#d8d2ec', K: '#1a0a20', E: '#ffe23e', F: '#ff8a1e', B: '#58c8ff', R: '#ff3a4a',
  };
  const BULB = 'abcde', GRN = 'fghij', PET = 'pqrst', ROOT = 'uvxy', GOLD = 'GHYZ';

  // ---- head (side view, facing right): two jaws hinged at the back, crown and eye ride the upper jaw
  function thHead(name, open, mood) {
    const g = P(58, 56), hx = 15, hy = 32; // hinge
    const up = -open * 0.42, lo = open * 0.2;
    const lineY = (x) => 33 - (x - 14) * 0.06;
    // maw interior
    if (open > 0.05) {
      g.poly([[hx, hy], g.rot(up, hx, hy).pt(46, 30), g.rot(lo, hx, hy).pt(45, 36)].map((q) => q), 'MN', { flat: -0.6 }); g.rot();
      g.poly([[hx + 4, hy + 1], g.rot(lo, hx, hy).pt(40, 34), g.pt(30, 37), [hx + 6, hy + 4]], 'NTU', { light: 0.1, join: true }); g.rot(); // tongue
    }
    // lower jaw
    const un = (ang) => { const c = Math.cos(-ang), sn = Math.sin(-ang); return (x, y) => { const dx = x + 0.5 - hx, dy = y + 0.5 - hy; return [hx + dx * c - dy * sn, hy + dx * sn + dy * c]; }; };
    const ul = un(lo), uu = un(up);
    g.rot(lo, hx, hy);
    g.ell(29, 34, 19, 14, BULB, { light: -0.3, clip: (x, y) => { const q = ul(x, y); return q[1] >= lineY(q[0]) + 1; } });
    g.st(22, 42, [' dd ', 'dddd', ' cc ']); g.st(33, 43, ['dd', 'cc']);
    for (let x = 20; x <= 46; x += 1) { g.px(x, lineY(x) + 1.5, x % 3 ? 'l' : 'm'); g.px(x, lineY(x) + 2.5, 'k'); } // lower lip
    for (let x = 26; x <= 44; x += 6) g.st(x, lineY(x) - 0.5, [' w ', 'wWw']); // lower teeth
    g.rot();
    // upper jaw (drawn later so it overlaps the lower)
    g.rot(up, hx, hy);
    g.ell(29, 30, 20, 16, BULB, { clip: (x, y) => { const q = uu(x, y); return q[1] <= lineY(q[0]) + 1 || q[0] <= 17; } });
    // pale spots on the crown of the bulb
    g.st(17, 21, [' tt ', 'tttt', 'tttU', ' UU ']); g.st(27, 16, [' tt', 'ttt', 'tUU']); g.st(11, 28, ['tt', 'tU', 'UU']); g.st(40, 20, ['tt', 'tU']); g.st(23, 26, ['tt', 'UU']);
    for (let x = 19; x <= 48; x += 1) { g.px(x, lineY(x) - 0.5, x % 3 ? 'l' : 'm'); g.px(x, lineY(x) + 0.5, 'k'); } // upper lip
    for (let x = 23; x <= 46; x += 6) g.st(x, lineY(x) + 1.5, ['wWw', 'wW ', ' w ']); // fangs
    g.st(45, lineY(46) + 1, ['ww', 'wW', 'w ', 'w ']);
    // crown
    g.poly([[17, 17], [16, 6], [21, 12], [25, 3], [29, 11], [34, 5], [34, 16], [25, 14]], GOLD, { light: 0.15 });
    g.st(24, 4, ['R']); g.st(15, 6, ['B']); g.st(34, 5, ['B']); g.st(24, 12, ['Z']); g.st(20, 14, ['G']); g.st(29, 13, ['G']);
    // eye
    const ex = 34, ey = 22;
    if (mood === 'hurt') g.st(ex, ey, ['K   K', ' K K ', '  K  ', ' K K ', 'K   K']);
    else if (mood === 'dizzy') g.st(ex - 1, ey - 1, [' KKKK ', 'KwwwwK', 'KwKKwK', 'KwKwwK', 'KwwwKK', ' KKKK ']);
    else if (mood === 'shut') g.st(ex - 1, ey + 1, ['K     K', ' KKKKK ', '  a a  ']);
    else {
      g.st(ex - 2, ey - 3, mood === 'angry' ? ['KK      ', 'aKKK    ', ' wEEKKK ', 'KEEKKEwK', 'KEEKKEEK', ' KEEEEK ', '  KKKK  '] : ['  KKKK  ', ' KEEEEKK', 'KEEKKEwK', 'KEEKKEEK', 'KEEKKEEK', ' KFEEFK ', '  KKKK  ']);
      g.st(ex + 6, ey - 5, ['K K', ' K ']); // lashes
    }
    g.rot();
    return g.out(name, TP, { ax: 29, ay: 32 });
  }
  thHead('th_head', 0, 'idle'); thHead('th_head_angry', 0.12, 'angry'); thHead('th_head_open', 1, 'angry'); thHead('th_head_half', 0.5, 'angry');
  thHead('th_head_hurt', 0.7, 'hurt'); thHead('th_head_dizzy', 0.35, 'dizzy'); thHead('th_head_blink', 0, 'shut');

  // ---- petals: 12 pre-rotated lily petals (anchor at the root)
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU, g = P(36, 36), c = Math.cos(a), s = Math.sin(a);
    g.ell(18 + c * 9, 18 + s * 9, 10.5, 5.2, PET, { rot: a, light: 0.15 });
    g.poly([[18 + c * 14 - s * 3.5, 18 + s * 14 + c * 3.5], [18 + c * 23, 18 + s * 23], [18 + c * 14 + s * 3.5, 18 + s * 14 - c * 3.5]], PET, { join: true, light: 0.2 }); // pointed tip
    for (let d = 3; d < 17; d++) g.px(18 + c * d, 18 + s * d, d < 7 ? 'p' : 'q'); // rib
    g.px(18 + c * 19, 18 + s * 19, 't');
    g.out('th_petal' + k, TP, { ax: 18, ay: 18 });
  }
  // ---- stalk segments and thorn
  { const g = P(13, 13); g.ell(6.5, 6.5, 5.5, 5.5, GRN); g.out('th_seg', TP, { ax: 6, ay: 6 }); }
  { const g = P(13, 13); g.ell(6.5, 6.5, 5.5, 5.5, 'fghi', { light: -0.15 }); g.out('th_seg2', TP, { ax: 6, ay: 6 }); }
  { const g = P(9, 9); g.ell(4.5, 4.5, 3.5, 3.5, GRN); g.out('th_seg_s', TP, { ax: 4, ay: 4 }); }
  { const g = P(8, 7); g.poly([[1, 5], [6, 3], [1, 1]], 'yWw', { gx: -0.8, gy: 0.3 }); g.out('th_thorn', TP, { ax: 1, ay: 3 }); }
  // ---- leaf arm (points right; root at the left)
  function leaf(name, w, bend) {
    const g = P(w + 6, 22), n = 10, top = [], bot = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = 2 + t * w, y = 11 + Math.sin(t * Math.PI) * bend * 0.5 - t * t * bend, hw = Math.sin(Math.pow(t, 0.7) * Math.PI) * 6.2 + 0.6; top.push([x, y - hw]); bot.unshift([x, y + hw * 0.8]); }
    g.poly(top.concat(bot), GRN, { light: 0.1 });
    for (let i = 1; i < n; i++) { const t = i / n, x = 2 + t * w, y = 11 + Math.sin(t * Math.PI) * bend * 0.5 - t * t * bend; g.px(x, y, 'f'); g.px(x + 0.5, y, 'f'); if (i % 2 === 0 && i < n - 1) { g.px(x - 1, y - 2, 'g'); g.px(x - 2, y - 3, 'g'); g.px(x - 1, y + 2, 'f'); } }
    return g.out(name, TP, { ax: 2, ay: 11 });
  }
  leaf('th_leaf', 26, 2); leaf('th_leaf_up', 26, 7); leaf('th_leaf_dn', 26, -5);
  // ---- rooted base: calyx bulb in a fan of leaves, roots gripping the soil
  function thBase(name, pose) {
    const g = P(84, 44), by = 42;
    if (pose === 0) {
      for (const [x, d] of [[10, -1], [74, 1]]) g.limb([[42 + d * 14, by - 6], [42 + d * 24, by - 9], [x, by - 1]], [7, 6, 3], ROOT);
      for (const [x, d] of [[22, -1], [62, 1]]) g.limb([[42 + d * 8, by - 5], [x, by - 7], [x + d * 4, by]], [7, 6, 3], ROOT, { light: 0.1 });
      // leaves fanning out
      for (const d of [-1, 1]) {
        g.poly([[42 + d * 8, by - 8], [42 + d * 24, by - 24], [42 + d * 40, by - 18], [42 + d * 30, by - 8], [42 + d * 16, by - 3]], GRN, { light: d < 0 ? 0.2 : -0.1 });
        g.poly([[42 + d * 6, by - 12], [42 + d * 12, by - 30], [42 + d * 24, by - 30], [42 + d * 22, by - 14], [42 + d * 12, by - 6]], GRN, { light: d < 0 ? 0.35 : 0.05 });
        for (let k = 0; k < 9; k++) { g.px(42 + d * (12 + k * 3), by - 10 - k * 1.2, 'f'); g.px(42 + d * (10 + k * 1.2), by - 14 - k * 1.8, 'g'); }
      }
    } else {
      // uprooted: four root legs in a walk pose
      const s = pose === 1 ? 1 : -1;
      g.limb([[30, by - 14], [18 - s * 3, by - 12], [12 - s * 6, by - 1]], [8, 6, 3], 'uvx', { light: -0.2 });
      g.limb([[54, by - 14], [66 - s * 3, by - 12], [72 - s * 6, by - 1]], [8, 6, 3], 'uvx', { light: -0.2 });
      g.limb([[36, by - 12], [26 + s * 4, by - 9], [24 + s * 7, by - 1]], [9, 7, 4], ROOT);
      g.limb([[48, by - 12], [58 + s * 4, by - 9], [60 + s * 7, by - 1]], [9, 7, 4], ROOT);
      for (const x of [12 - s * 6, 72 - s * 6, 24 + s * 7, 60 + s * 7]) g.st(x - 3, by - 2, ['  vv  ', 'vxxxxv']);
      for (const d of [-1, 1]) {
        g.poly([[42 + d * 8, by - 14], [42 + d * 22, by - 30], [42 + d * 36, by - 26], [42 + d * 26, by - 14], [42 + d * 14, by - 10]], GRN, { light: d < 0 ? 0.2 : -0.1 });
        for (let k = 0; k < 8; k++) g.px(42 + d * (12 + k * 2.6), by - 16 - k * 1.4, 'f');
      }
    }
    const cy = pose === 0 ? by - 12 : by - 20;
    g.ell(42, cy, 15, 12, 'fghij');
    // calyx sepals and thorns
    for (const d of [-1, 0, 1]) g.poly([[42 + d * 9 - 5, cy - 6], [42 + d * 11, cy - 17], [42 + d * 9 + 5, cy - 6]], 'ghij', { light: 0.1 });
    g.st(31, cy - 1, ['w', 'W']); g.st(52, cy + 1, ['w', 'W']); g.st(41, cy + 3, ['w', 'W']); g.st(36, cy + 7, ['W']); g.st(48, cy + 7, ['W']);
    g.tint((x, y) => y > cy + 6 && Math.abs(x - 42) < 12, { h: 'g', i: 'h', j: 'i' });
    return g.out(name, TP, { ax: 42, ay: by + 1 });
  }
  thBase('th_base', 0); thBase('th_legs1', 1); thBase('th_legs2', 2);
  // ---- thorn vine (tileable 16x16 body, tip) and the rumbling mound
  { const g = P(20, 16); g.limb([[10, -2], [8, 4], [12, 12], [10, 18]], [7, 7, 7, 7], GRN);
    g.st(1, 3, ['wW  ', ' yWg']); g.st(15, 9, ['  Ww', 'gWy ']); g.st(13, 1, [' Ww', 'Wy ']); g.st(2, 12, ['wW ', ' yW']);
    g.out('th_vine', TP, { ax: 10, ay: 16, ol: 'o' }); }
  { const g = P(20, 20); g.limb([[10, 22], [11, 12], [9, 5]], [7, 6, 2], GRN); g.poly([[6, 7], [9, -1], [12, 7]], 'yWw', { join: true });
    g.st(2, 12, ['wW ', ' yW']); g.st(14, 14, [' Ww', 'Wy ']);
    g.out('th_vinetip', TP, { ax: 10, ay: 20 }); }
  for (let f = 0; f < 2; f++) { const g = P(28, 10); g.ell(14, 10, 11 + f, 5 + f, 'uvxy', { light: 0.1 }); g.st(8 + f, 5 - f, ['u  u', ' uu ']); g.st(16, 6 - f, ['u u', ' u ']); if (f) { g.st(3, 2, ['x']); g.st(23, 1, ['y']); g.st(13, 0, ['x']); } g.out('th_mound' + (f + 1), TP, { ax: 14, ay: 10 }); }
  // ---- seed pod, biting bud, pollen
  { const g = P(14, 14); g.ell(7, 7, 5, 5, 'vxyZ'); g.st(6, 0, ['W']); g.st(12, 6, ['W']); g.st(1, 6, ['W']); g.st(6, 12, ['W']); g.st(2, 2, ['W']); g.st(11, 2, ['W']); g.st(2, 11, ['W']); g.st(11, 11, ['W']); g.st(5, 6, ['u u', ' u ']); g.out('th_pod', TP, { ax: 7, ay: 14 }); }
  function bud(name, open, step) {
    const g = P(20, 20);
    g.limb([[10, 12], [10, 17]], [4, 4], GRN);
    g.st(5 + step, 17, ['vxx ', 'uvvx']); g.st(11 - step, 17, [' xxv', 'xvvu']);
    g.poly([[3, 13], [1, 10], [7, 12]], GRN); g.poly([[17, 13], [19, 10], [13, 12]], GRN);
    g.ell(10, 8 + open, 7, 5, BULB, { light: -0.2 });
    g.ell(10, 7 - open, 7.5, 5.5, BULB, { clip: (x, y) => y <= 7 - open });
    for (let x = 4; x <= 16; x++) g.px(x, 8 - open, x % 2 ? 'l' : 'm');
    if (open) { g.rect(5, 8, 11, open, 'M'); g.st(6, 8, ['w w w w w']); g.st(7, 7 + open, ['w w w w']); } else g.st(6, 9, ['w w w w w']);
    g.st(11, 3 - open, ['EK']); g.st(7, 3 - open, ['EK']); g.st(8, 1 - open, ['e']);
    return g.out(name, TP, { ax: 10, ay: 20 });
  }
  bud('th_bud1', 0, 0); bud('th_bud2', 2, 1); bud('th_bud3', 3, 0);
  { const g = P(20, 8); g.ell(10, 6, 8, 3, BULB); g.st(4, 4, ['l m l m l m']); g.st(6, 2, ['K K  K K']); g.out('th_bud_flat', TP, { ax: 10, ay: 8 }); }
  for (let f = 0; f < 2; f++) {
    const g = P(30, 26), PO = 'FEZw';
    const bl = f ? [[9, 14, 7], [16, 9, 7], [21, 15, 7], [14, 17, 7]] : [[10, 13, 7], [17, 10, 6], [20, 16, 7], [13, 17, 6]];
    for (const [x, y, r] of bl) g.ell(x, y, r, r - 1, PO, { join: true, light: 0.1 });
    g.st(9, 11, ['F  F']); g.st(18, 14, ['F']); g.st(12, 17, ['F F']); g.st(15, 7, ['w']); g.st(8, 9, ['w']);
    g.out('th_pollen' + (f + 1), Object.assign({}, TP, { o: '#a85a10' }), { ax: 15, ay: 13 });
  }

  // =====================================================================================
  // MAESTRO PHANTASMO
  // =====================================================================================
  const PP = {
    o: '#1a1030', K: '#0c0618',
    // ectoplasm
    a: '#1c4a70', b: '#2e8a9c', c: '#5ccac0', d: '#a8f2de', e: '#ecfff6',
    // tailcoat
    f: '#1a1030', g: '#34205e', h: '#58389c', i: '#8c64d4', j: '#c0a0f4',
    // gold / brass
    G: '#6a3a10', H: '#b8741a', Y: '#f4c43a', Z: '#fff4a8',
    // reds
    r: '#7a0c2c', R: '#e0243e', S: '#ff7a8c', T: '#ffd0d8',
    // wood
    u: '#2c1420', v: '#5a2a26', x: '#8a4a30', y: '#b87444',
    w: '#ffffff', W: '#cfd4f0', V: '#8e94c4', E: '#ffe23e', B: '#58c8ff', N: '#241640', n: '#4a3480', M: '#7a5ac0',
  };
  const ECTO = 'abcde', COAT = 'fghij', BRASS = 'GHYZ', WOOD = 'uvxy';
  function phBody(name, open, tail) {
    const g = P(52, 66);
    // wisp tail
    g.limb(tail ? [[25, 36], [24, 47], [17, 56], [8, 57], [5, 52]] : [[25, 36], [22, 47], [18, 55], [12, 61], [5, 62]], [20, 15, 9, 5, 1], ECTO);
    // coat tails
    g.poly([[14, 30], [4 + tail * 2, 52], [11, 47], [15, 50 - tail * 2], [20, 36]], COAT, { light: -0.2 });
    g.poly([[32, 32], [40 - tail * 2, 51], [34, 47], [29, 50], [26, 38]], COAT, { light: -0.1 });
    // torso
    g.poly([[12, 9], [38, 9], [41, 22], [36, 37], [15, 37], [9, 22]], COAT, { light: 0.15 });
    if (open) {
      g.ell(26, 22, 9.5, 11, 'KN', { flat: -0.9 });
      for (let k = 0; k < 3; k++) { g.st(18, 17 + k * 4, ['V       V']); g.st(19, 18 + k * 4, ['WV   VW']); }
      g.poly([[12, 9], [18, 9], [15, 24], [17, 36], [14, 37], [8, 22]], COAT, { light: 0.3 });
      g.poly([[34, 9], [40, 9], [43, 22], [38, 37], [35, 36], [37, 24]], COAT, { light: -0.05 });
    } else {
      g.poly([[20, 9], [32, 9], [29, 29], [24, 29]], 'VWww', { light: 0.3 });
      g.st(26, 16, ['Y']); g.st(26, 21, ['Y']); g.st(26, 26, ['H']);
      for (let k = 0; k < 20; k++) { g.px(20 + k * 0.2, 9 + k, 'f'); g.px(32 - k * 0.16, 9 + k, 'f'); } // lapel edges
      g.st(16, 14, ['j', 'ij', ' ij']); g.st(34, 14, [' h', 'hg', 'g']);
    }
    // epaulettes
    for (const x of [12, 39]) { g.ell(x, 11, 6, 4, BRASS, { light: 0.1 }); g.st(x - 5, 14, ['H Y H Y H Y', 'G H G H G H']); }
    // bow tie
    g.st(22, 8, ['RS   SR', 'RRSrSRR', 'rR r Rr']);
    g.st(15, 36, ['YHYHYHYHYHYHYHYHYHYHY']); // gold hem
    return g.out(name, PP, { ax: 26, ay: 24 });
  }
  phBody('ph_body1', 0, 0); phBody('ph_body2', 0, 1); phBody('ph_open1', 1, 0); phBody('ph_open2', 1, 1);
  // bowing torso (bent forward, coat thrown open, heart cavity toward the audience)
  { const g = P(56, 60);
    g.limb([[22, 32], [20, 43], [14, 52], [6, 56]], [20, 15, 8, 2], ECTO);
    g.poly([[10, 26], [2, 46], [9, 42], [16, 34]], COAT, { light: -0.2 }); g.poly([[18, 30], [14, 50], [21, 44], [26, 34]], COAT, { light: -0.1 });
    g.poly([[10, 20], [26, 8], [46, 14], [44, 30], [28, 36], [12, 34]], COAT, { light: 0.15 });
    g.ell(34, 22, 9, 9.5, 'KN', { flat: -0.9 });
    for (let k = 0; k < 3; k++) g.st(27, 18 + k * 4, ['V      V', ' WV  VW ']);
    g.ell(16, 20, 6, 4, BRASS); g.ell(44, 14, 5, 4, BRASS);
    g.st(40, 30, ['RS SR', 'RRSRR']);
    g.out('ph_bow', PP, { ax: 26, ay: 24 }); }
  function phHead(name, mood) {
    const g = P(42, 40);
    // wild swept-back mane
    g.poly([[10, 20], [1, 17], [8, 14], [0, 8], [9, 9], [6, 1], [14, 6], [17, 0], [21, 6], [27, 1], [27, 8], [33, 6], [30, 14], [14, 16]], 'VWww', { light: 0.25 });
    g.poly([[9, 22], [2, 27], [9, 27], [6, 33], [13, 29]], 'VWww', { light: 0 });
    g.ell(21, 20, 12, 11.5, ECTO, { light: 0.1 });
    g.poly([[13, 26], [31, 26], [27, 36], [20, 38], [15, 34]], ECTO, { join: true, light: -0.35 });
    g.st(11, 9, ['   w  w    w', ' w ww www ww', 'wwwwwwwwwwwww']); // fringe
    // sockets and eyes
    if (mood === 'hurt') { g.st(16, 16, ['K  K', ' KK ', ' KK ', 'K  K']); g.st(25, 16, ['K  K', ' KK ', ' KK ', 'K  K']); }
    else if (mood === 'dizzy') { g.st(15, 15, [' KKK ', 'KwwwK', 'KwKwK', 'KwwKK', ' KKK ']); g.st(24, 15, [' KKK ', 'KwwwK', 'KwKwK', 'KKwwK', ' KKK ']); }
    else if (mood === 'bow') { g.st(15, 18, ['K   K', ' KKK ']); g.st(24, 18, ['K   K', ' KKK ']); }
    else {
      g.st(15, 15, [' KKKK', 'KKEEK', 'KEEwK', 'KKEEK', ' KKK ']); g.st(24, 15, ['KKKK ', 'KEEKK', 'KEwEK', 'KEEKK', ' KKK ']);
      g.st(13, 12, mood === 'sing' ? ['  KKK', 'KK   '] : ['KK   ', '  KKK']); g.st(24, 12, mood === 'sing' ? ['KKK  ', '   KK'] : ['   KK', 'KKK  ']);
    }
    // monocle with its chain
    if (mood !== 'hurt') { g.st(23, 13, [' YYYYY ', 'Y     Y']); g.st(23, 20, ['Y     Y', ' YYYYY ']); g.st(23, 15, ['Y', 'Y', 'Y', 'Y', 'Y']); g.st(29, 15, ['Y', 'Y', 'Y', 'Y', 'Y']); g.st(30, 21, ['H', ' H', ' H', '  H', '  H']); }
    // nose and mouth
    g.st(20, 22, ['Ka', 'K ']);
    if (mood === 'sing' || mood === 'hurt') g.st(16, 26, [' KKKKKK ', 'KwwwwwwK', 'KKrrrrKK', 'KKrRRrKK', ' KKRRKK ', '  KKKK  ']);
    else if (mood === 'dizzy') g.st(16, 28, ['KK  KK  K', '  KK  KK ']);
    else g.st(14, 26, ['K          K', 'KKwwwwwwwwKK', ' KwKwKwKwKK ', '  KKwwwwKK  ', '    KKKK    ']);
    return g.out(name, PP, { ax: 21, ay: 36 });
  }
  phHead('ph_head', 'idle'); phHead('ph_head_sing', 'sing'); phHead('ph_head_hurt', 'hurt'); phHead('ph_head_dizzy', 'dizzy'); phHead('ph_head_bow', 'bow');
  // gloves
  { const g = P(12, 12); g.ell(6, 6.5, 4, 4, 'VWw', { light: 0.2 }); g.st(3, 1, ['w w w', 'w w w']); g.st(1, 6, ['w']); g.st(4, 9, ['VVV']); g.out('ph_hand', PP, { ax: 6, ay: 6 }); }
  { const g = P(12, 12); g.ell(6, 6, 4.5, 4, 'VWw', { light: 0.2 }); g.st(3, 4, ['V V V']); g.st(4, 9, ['VVV']); g.out('ph_fist', PP, { ax: 6, ay: 6 }); }
  // heart
  for (let f = 0; f < 2; f++) { const g = P(18, 17), r = 4 + f * 0.6; g.ell(6, 6, r, r, 'rRST'); g.ell(12, 6, r, r, 'rRST', { join: true }); g.poly([[1.5 - f * 0.5, 7], [16.5 + f * 0.5, 7], [9, 15 + f]], 'rRS', { join: true, light: 0.1 }); g.st(4, 3, ['Tw', 'T ']); g.out('ph_heart' + (f + 1), PP, { ax: 9, ay: 8 }); }
  // notes: eighth, beamed pair, and the golden bouncing note
  { const g = P(12, 16); g.ell(4.5, 11.5, 3.5, 2.8, 'nMj', { rot: -0.4 }); g.rect(7, 2, 2, 9, 'M'); g.st(8, 1, ['jj', 'Mjj', ' MM', '  M']); g.out('ph_note1', Object.assign({}, PP, { o: '#58c8ff' }), { ax: 6, ay: 8 }); }
  { const g = P(18, 16); g.ell(4.5, 12, 3.5, 2.8, 'nMj', { rot: -0.4 }); g.ell(12.5, 10.5, 3.5, 2.8, 'nMj', { rot: -0.4 }); g.rect(7, 3, 2, 9, 'M'); g.rect(15, 2, 2, 8, 'M'); g.st(7, 1, ['   jjjjjjj', 'jjjMMMMMMM', 'MMM']); g.out('ph_note2', Object.assign({}, PP, { o: '#ff9ad8' }), { ax: 9, ay: 8 }); }
  for (let f = 0; f < 2; f++) { const g = P(20, 24); g.ell(8, 16 + f, 6.5, 5 - f * 0.6, BRASS, { rot: -0.3 }); g.rect(13, 3 + f, 2, 13, 'Y'); g.st(14, 2 + f, ['ZZ', 'YZZ', ' YYZ', '  HY', '   H']); g.st(5, 14 + f, ['K K', '   ', 'KKK']); g.st(4, 12 + f, ['Z']); g.out('ph_gold' + (f + 1), Object.assign({}, PP, { o: '#6a3a10' }), { ax: 9, ay: 22 }); }
  // flying instruments (ghostly, face right)
  { const g = P(34, 16); g.ell(9, 8, 7, 6, WOOD); g.ell(17, 8, 5.5, 5, WOOD, { join: true }); g.rect(21, 7, 9, 2, 'u'); g.st(30, 5, ['vv', 'vxv', 'vxv', 'vv']); g.rect(3, 8, 26, 1, 'W'); g.st(8, 5, ['u', ' u']); g.st(8, 10, [' u', 'u']); g.st(13, 4, ['K']); g.st(13, 12, ['K']); g.out('ph_violin', Object.assign({}, PP, { o: '#58c8ff' }), { ax: 17, ay: 8 }); }
  { const g = P(34, 18); g.poly([[24, 9], [32, 2], [32, 16]], BRASS, { light: 0.2 }); g.rect(4, 8, 22, 3, 'Y'); g.rect(4, 8, 22, 1, 'Z'); g.rect(8, 11, 12, 4, 'H'); g.rect(9, 12, 10, 2, 'K'); g.st(10, 5, ['Y  Y  Y', 'H  H  H', 'H  H  H']); g.st(2, 7, ['H', 'Y', 'Y', 'Y', 'H']); g.out('ph_trumpet', Object.assign({}, PP, { o: '#58c8ff' }), { ax: 17, ay: 9 }); }
  { const g = P(24, 22); g.rect(3, 6, 18, 12, 'R'); g.tint((x, y) => y > 5 && y < 18 && ((x + y) % 6 < 2), { R: 'w' }); g.ell(12, 6, 9.5, 3.5, 'WwV', { flat: 0.2 }); g.ell(12, 18, 9.5, 2.5, BRASS, { flat: -0.2 }); g.rect(2, 6, 1, 12, 'Y'); g.rect(21, 6, 1, 12, 'H'); g.st(6, 1, ['x       x', ' x     x ', '  x   x  ']); g.out('ph_drum', Object.assign({}, PP, { o: '#58c8ff' }), { ax: 12, ay: 11 }); }
  // chandelier
  { const g = P(68, 40);
    g.rect(33, 1, 2, 8, 'H'); g.ell(34, 12, 7, 5, BRASS);
    for (const d of [-1, 1]) {
      g.limb([[34 + d * 5, 14], [34 + d * 16, 22], [34 + d * 26, 16]], [4, 4, 3], BRASS, { light: d < 0 ? 0.1 : -0.1 }); g.limb([[34 + d * 3, 16], [34 + d * 8, 26], [34 + d * 14, 22]], [4, 4, 3], BRASS);
      for (const [x, y] of [[26, 16], [14, 22]]) { g.rect(34 + d * x - 2, y - 2, 4, 2, 'Y'); g.rect(34 + d * x - 1, y - 8, 3, 6, 'w'); g.st(34 + d * x - 1, y - 12, [' E ', 'EZE', ' E ']); }
    }
    g.poly([[28, 17], [40, 17], [34, 30]], 'BWw', { light: 0.2 });
    for (const x of [10, 20, 48, 58]) g.st(x, 26, ['B', 'W', 'B']);
    g.poly([[4, 30], [64, 30], [58, 36], [10, 36]], BRASS, { light: -0.1 }); g.st(12, 37, ['B   W   B   W   B   W   B   W   B   W   B']);
    g.out('ph_chand', PP, { ax: 34, ay: 38 }); }
  // the great pipe organ (backdrop set piece, 208x150)
  { const g = P(208, 150), cx = 104;
    g.poly([[18, 150], [18, 96], [40, 84], [168, 84], [190, 96], [190, 150]], WOOD, { light: -0.1, gy: 0.5 });
    g.poly([[60, 150], [60, 118], [148, 118], [148, 150]], WOOD, { light: 0.25 });
    for (let i = -8; i <= 8; i++) {
      const x = cx + i * 10.5, top = 14 + Math.abs(i) * 6 + (Math.abs(i) % 2) * 5, w = 9 - Math.abs(i) * 0.2;
      g.begin(BRASS); const x0 = Math.round(x - 4);
      for (let c = 0; c < 9; c++) for (let y = top - Math.max(0, 5 - Math.abs(c - 3) * 2 - (c > 3 ? 1 : 0)); y < 100; y++) g.px(x0 + c, y, 'GHYZYYHHG'[c]);
      g.st(x0 + 2, 76, ['GGGGG', 'KKKKK', 'GKKKG', ' HHH ']); g.rect(x0, 92, 9, 1, 'G'); g.rect(x0, 93, 9, 1, 'Z');
    }
    g.rect(40, 100, 128, 4, 'H'); g.rect(40, 100, 128, 1, 'Z'); g.rect(40, 104, 128, 1, 'G');
    // keyboards
    for (let r = 0; r < 2; r++) { const y = 121 + r * 9; g.rect(66, y, 76, 5, 'w'); g.rect(66, y + 5, 76, 1, 'V'); for (let x = 66; x < 142; x += 4) { g.rect(x, y, 1, 5, 'V'); if ((x / 4) % 7 !== 2 && (x / 4) % 7 !== 6) g.rect(x + 3, y, 2, 3, 'K'); } }
    for (let x = 28; x < 60; x += 8) { g.st(x, 122, ['YZ', 'HY']); g.st(208 - x - 2, 122, ['YZ', 'HY']); g.st(x, 132, ['RS', 'rR']); g.st(208 - x - 2, 132, ['BW', 'aB']); }
    g.rect(18, 146, 172, 4, 'u'); g.rect(22, 110, 1, 36, 'y'); g.rect(185, 110, 1, 36, 'u');
    g.st(cx - 7, 105, ['    YYYYY    ', '  YYZZZZZYY  ', ' YZZ  Y  ZZY ', ' YZ   YY  ZY ', ' YZ   Y Y ZY ', ' YZ YYY   ZY ', ' YZZYYY  ZZY ', '  YYZZZZZYY  ', '    YYYYY    ']);
    g.out('ph_organ', Object.assign({}, PP, { G: '#3a1e1c', H: '#7a4a1c', Y: '#b88a2c', Z: '#e8c868', u: '#1e0e1c', v: '#3c1c26', x: '#5c3030', y: '#7c4a3a', w: '#d8d4e8', V: '#7a78a8' }), { ax: cx, ay: 150 }); }
  { const g = P(10, 10); g.ell(5, 4, 3.5, 3.5, 'rRS'); g.st(4, 3, ['r']); g.st(4, 7, ['b', 'bc', 'b']); g.out('ph_rose', PP, { ax: 5, ay: 5 }); }
})();
