'use strict';
/* Boss art: The Demon Lord Velscour.
   Everything here is authored as shapes (polygons, tapered tubes, ellipses) rasterised into
   the text-grid sprite DSL at load, with banded ramps, separating outlines and a rim light.
   Parts are small on purpose: src/boss4.js assembles them into a puppet (cape, wings and
   arms are drawn live so they can move smoothly). */
(() => {
  const A = J.art;

  // ---------------- palette (one shared map for every Velscour sprite) ----------------
  const PAL = {
    o: '#1a0d24', // outline
    // ashen skin
    a: '#4b3566', b: '#7c62a0', c: '#ab93cc', d: '#dccdf2',
    // night-steel armour
    e: '#241a3a', f: '#3d2f5e', g: '#5f4f8c', h: '#9488c4',
    // gold trim
    i: '#7a4a14', j: '#d8962a', k: '#ffe27a',
    // crimson (cape lining, tabard, horns, gems)
    l: '#4e0c22', m: '#981832', n: '#de3048', p: '#ff8a70',
    // silver hair / blade
    q: '#5c5c88', r: '#a4a6d0', s: '#e6e8ff', t: '#ffffff',
    // glow
    y: '#ffe27a', z: '#ff5a2a', v: '#ff5ad8', u: '#b03cff',
    // demon hide (true form)
    A: '#1c0a16', B: '#3c1226', C: '#6a1c30', D: '#a2303a', E: '#d85a48',
    // bone (fangs, claws)
    F: '#6a4a56', G: '#b89a94', H: '#f0e0cc',
    // molten cracks
    I: '#ff7a1e', K: '#ffd860',
    // throne stone
    L: '#181224', M: '#2a2040', N: '#40325e', O: '#5c4c84',
  };
  J.VEL_PAL = PAL;

  // ---------------- tiny shape rasteriser ----------------
  const grid = (w, h) => ({ w, h, g: Array.from({ length: h }, () => new Array(w).fill('.')) });
  const at = (S, x, y) => (x < 0 || y < 0 || x >= S.w || y >= S.h ? '.' : S.g[y][x]);
  const put = (S, x, y, ch) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < S.w && y < S.h) S.g[y][x] = ch; };
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // fill a shape {bb, inside} with a ramp picked by shade(x,y) in 0..1; sep draws a dark seam over whatever is underneath
  function fill(S, sh, ramp, shade, sep = 'o') {
    const x0 = Math.max(0, Math.floor(sh.bb[0])), y0 = Math.max(0, Math.floor(sh.bb[1])), x1 = Math.min(S.w - 1, Math.ceil(sh.bb[2])), y1 = Math.min(S.h - 1, Math.ceil(sh.bb[3]));
    const m = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (sh.inside(x + 0.5, y + 0.5)) m.push(x, y);
    if (sep) for (let i = 0; i < m.length; i += 2) for (const [dx, dy] of N4) { const nx = m[i] + dx, ny = m[i + 1] + dy; if (at(S, nx, ny) !== '.') S.g[ny][nx] = sep; }
    for (let i = 0; i < m.length; i += 2) {
      const x = m[i], y = m[i + 1];
      const v = shade ? shade(x + 0.5, y + 0.5) : 0.5;
      S.g[y][x] = ramp[J.clamp(Math.floor(v * ramp.length), 0, ramp.length - 1)];
    }
  }
  const poly = (pts) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return {
      bb: [x0, y0, x1, y1],
      inside: (x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; },
    };
  };
  const ell = (cx, cy, rx, ry) => ({ bb: [cx - rx, cy - ry, cx + rx, cy + ry], inside: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 });
  // tapered tube along a polyline (horns, fingers, claws)
  const tube = (pts, w0, w1) => {
    const L = [], R = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * (i / (n - 1))) / 2;
      L.push([pts[i][0] - (dy / d) * w, pts[i][1] + (dx / d) * w]); R.push([pts[i][0] + (dy / d) * w, pts[i][1] - (dx / d) * w]);
    }
    return poly(L.concat(R.reverse()));
  };
  // smooth a polyline (Catmull-Rom) so horns curve instead of kinking
  const curve = (pts, steps = 5) => {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < steps; s++) {
        const t = s / steps, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };
  // shading functions
  const lin = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; return (x, y) => ((x - ax) * dx + (y - ay) * dy) / l; };
  const ball = (cx, cy, rx, ry, lx = 0.5, ly = -0.7) => (x, y) => 0.5 + 0.55 * (((x - cx) / rx) * lx + ((y - cy) / ry) * ly);
  const flat = (v) => () => v;
  const rot = (pts, a, ox = 0, oy = 0) => pts.map(([x, y]) => [ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a)]);
  const mirror = (pts, cx) => pts.map(([x, y]) => [2 * cx - x, y]);
  const dots = (S, ch, list) => { for (const [x, y] of list) put(S, x, y, ch); };
  const hline = (S, x0, x1, y, ch) => { for (let x = x0; x <= x1; x++) put(S, x, y, ch); };
  // rim light: lit-side edge pixels of the given ramp step up one tone
  function rim(S, ramps, dx, dy) {
    const ch = [];
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
      const c = S.g[y][x]; if (c === '.' || c === 'o') continue;
      if (at(S, x + dx, y + dy) !== '.') continue;
      for (const r of ramps) { const i = r.indexOf(c); if (i >= 0 && i < r.length - 1) ch.push(x, y, r[i + 1]); }
    }
    for (let i = 0; i < ch.length; i += 3) S.g[ch[i + 1]][ch[i]] = ch[i + 2];
  }
  // pad by one pixel, add the outer outline, register
  function finish(S, name, ax, ay, o = {}) {
    if (o.rim) rim(S, o.rim, o.rimDx ?? 1, o.rimDy ?? 0);
    const w = S.w + 2, h = S.h + 2;
    const g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => at(S, x - 1, y - 1)));
    const outl = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === '.') for (const [dx, dy] of N4) { const c = (g[y + dy] || [])[x + dx]; if (c && c !== '.') { outl.push(x, y); break; } }
    for (let i = 0; i < outl.length; i += 2) g[outl[i + 1]][outl[i]] = o.outline || 'o';
    return A.def(name, PAL, g.map((r) => r.join('')), { ax: ax + 1, ay: ay + 1 });
  }
  J.velPaint = { grid, fill, poly, ell, tube, curve, lin, ball, flat, rot, mirror, dots, hline, put, at, finish, PAL };

  const SKIN = 'abcd', ARM = 'efgh', GOLD = 'ijk', RED = 'lmnp', HAIR = 'qrs', STEEL = 'qrst';

  // =====================================================================================
  //  STAGE 1-2: THE LORD  (puppet parts; all face right)
  // =====================================================================================

  // ---------------- head (30 x 34), anchor = base of the neck ----------------
  function head(name, expr) {
    const S = grid(32, 34);
    // far horn (behind everything): sweeps up and back
    fill(S, tube(curve([[11, 15], [8, 10], [5, 5], [1, 2]]), 5, 0.6), RED, lin(10, 16, 2, 2), null);
    // hair: swept back, long at the nape
    fill(S, poly([[6, 15], [10, 11], [17, 10], [21, 12], [12, 16], [11, 22], [9, 27], [6, 32], [3, 29], [5, 25], [2, 24], [4, 19]]), HAIR, lin(2, 30, 16, 10), null);
    dots(S, 'q', [[6, 20], [6, 21], [7, 22], [5, 27], [6, 28], [8, 18], [8, 19]]);
    // face
    fill(S, poly([[10, 14], [20, 12], [23, 15], [24, 20], [23, 24], [21, 27], [19, 30], [16, 29], [12, 26], [10, 21]]), SKIN, lin(9, 28, 23, 13));
    // pointed ear
    fill(S, poly([[11, 18], [5, 14], [8, 20], [11, 22]]), SKIN, lin(6, 22, 11, 15));
    dots(S, 'a', [[9, 19], [10, 20]]);
    // cheek / jaw shadow
    dots(S, 'b', [[12, 24], [13, 25], [13, 26], [14, 27], [15, 28], [11, 22], [11, 23]]);
    dots(S, 'c', [[14, 26], [15, 27]]);
    // crown: gold circlet with a widow's peak and a blood gem
    fill(S, poly([[9, 14], [10, 11], [14, 12], [18, 9], [20, 12], [23, 12], [24, 15], [20, 14], [18, 16], [15, 14], [10, 16]]), GOLD, lin(10, 16, 22, 10));
    dots(S, 'n', [[18, 12], [18, 13]]); dots(S, 'p', [[18, 11]]); dots(S, 'k', [[11, 12], [21, 12], [22, 13]]);
    // near horn: rises from the temple, sweeps forward then hooks back
    fill(S, tube(curve([[14, 13], [15, 7], [19, 3], [25, 1], [29, 3]]), 6, 0.6), RED, lin(14, 14, 27, 1));
    dots(S, 'l', [[15, 9], [16, 9], [16, 6], [17, 6], [19, 4], [20, 4]]); // ridges
    dots(S, 'p', [[26, 1], [27, 2]]);
    // brows + eyes + mouth per expression
    const eyeN = [[19, 19], [20, 19], [21, 19]], eyeF = [[23, 19]];
    if (expr === 'smirk') {
      dots(S, 'o', [[17, 17], [18, 17], [19, 18], [20, 18], [21, 18], [23, 18], [24, 17]]);
      dots(S, 'y', eyeN.concat(eyeF)); dots(S, 'z', [[19, 19]]);
      dots(S, 'a', [[22, 21], [22, 22]]); // nose shadow
      dots(S, 'o', [[17, 25], [18, 25], [19, 25], [20, 25], [21, 25], [22, 24], [23, 23]]); // one-sided smirk
      dots(S, 't', [[21, 26]]); // a fang
    } else if (expr === 'laugh') {
      dots(S, 'o', [[17, 18], [18, 17], [19, 17], [20, 18], [21, 18], [23, 17], [24, 17]]);
      dots(S, 'y', [[18, 19], [19, 18], [20, 19], [23, 18]]); // eyes squeezed into arcs
      dots(S, 'a', [[22, 21]]);
      fill(S, poly([[16, 23], [24, 22], [23, 27], [20, 29], [17, 27]]), 'l', flat(0), 'o');
      dots(S, 't', [[17, 23], [19, 23], [21, 23], [23, 23], [18, 27], [21, 27]]);
      dots(S, 'n', [[19, 26], [20, 26], [20, 27]]);
    } else if (expr === 'fury') {
      dots(S, 'o', [[16, 16], [17, 17], [18, 17], [19, 18], [20, 18], [21, 19], [23, 18], [24, 17], [24, 16]]);
      dots(S, 'z', [[19, 19], [20, 19], [23, 19]]); dots(S, 'y', [[20, 20], [21, 20], [23, 20]]);
      dots(S, 'a', [[22, 22]]);
      fill(S, poly([[16, 23], [24.5, 22], [24, 27], [20, 28], [16, 27]]), 'l', flat(0), 'o'); // snarl
      hline(S, 17, 23, 23, 't'); dots(S, 't', [[18, 24], [22, 24], [22, 25]]); // upper teeth, two fangs
      dots(S, 'n', [[19, 26], [20, 26], [21, 26]]);
    } else if (expr === 'hurt') {
      dots(S, 'o', [[17, 17], [18, 16], [19, 16], [20, 16], [23, 16], [24, 16]]);
      dots(S, 't', [[18, 18], [19, 18], [20, 18], [18, 19], [20, 19], [18, 20], [19, 20], [20, 20], [23, 18], [23, 19], [23, 20]]); dots(S, 'o', [[19, 19]]);
      dots(S, 'a', [[22, 22]]);
      fill(S, poly([[18, 24], [22, 24], [23, 26], [21, 28], [18, 27]]), 'l', flat(0), 'o');
      dots(S, 't', [[19, 24], [21, 24]]);
    } else { // dizzy: crossed eyes, slack jaw
      dots(S, 'o', [[18, 17], [20, 19], [19, 18], [20, 17], [18, 19], [23, 17], [23, 18], [23, 19], [24, 18], [22, 18]]);
      dots(S, 'a', [[22, 22]]);
      fill(S, poly([[17, 25], [22, 24], [22, 27], [19, 28]]), 'l', flat(0), 'o');
      dots(S, 'n', [[19, 27], [20, 27]]);
    }
    finish(S, name, 16, 30, { rim: [SKIN, HAIR], rimDx: 1 });
  }
  ['smirk', 'laugh', 'fury', 'hurt', 'dizzy'].forEach((e) => head('vel_head_' + e, e));

  // ---------------- torso + robe (40 x 52), anchor = centre of the hem ----------------
  (() => {
    const S = grid(40, 52);
    // high collar behind the neck (crimson inside, gold edge)
    fill(S, poly([[9, 0], [16, 3], [24, 3], [30, 0], [31, 9], [8, 9]]), RED, lin(8, 9, 28, 0), null);
    hline(S, 9, 12, 0, 'j'); hline(S, 27, 30, 0, 'j'); dots(S, 'j', [[13, 1], [14, 2], [26, 1], [25, 2], [9, 1], [30, 1]]);
    // far pauldron (his other shoulder, mostly hidden)
    fill(S, ell(31, 10, 6, 5), ARM, ball(31, 10, 6, 5), null);
    fill(S, poly([[33, 6], [38, 1], [36, 8]]), GOLD, lin(34, 8, 38, 1));
    // robe: long, split, tattered hem
    fill(S, poly([[10, 26], [30, 26], [33, 36], [36, 46], [38, 51], [33, 48], [30, 52], [26, 47], [22, 52], [18, 47], [14, 52], [11, 48], [6, 51], [4, 51], [6, 40], [8, 32]]), ARM, lin(4, 40, 36, 34));
    // robe folds
    for (const x of [10, 14, 28, 32]) for (let y = 30; y < 47; y++) if (at(S, x + ((y - 30) >> 3) * (x < 20 ? -1 : 1), y) !== '.') put(S, x + ((y - 30) >> 3) * (x < 20 ? -1 : 1), y, x < 20 ? 'e' : 'g');
    // tabard: crimson with a gold border and a sigil
    fill(S, poly([[16, 26], [26, 26], [27, 44], [22, 50], [16, 44]]), RED, lin(15, 46, 27, 26), 'j');
    dots(S, 'k', [[21, 32], [20, 33], [22, 33], [21, 34], [21, 35], [21, 36], [19, 35], [23, 35], [21, 38], [20, 39], [22, 39]]);
    // cuirass
    fill(S, poly([[8, 8], [31, 8], [34, 13], [31, 20], [29, 26], [11, 26], [8, 19], [5, 13]]), ARM, lin(6, 24, 32, 8));
    // plate lines + abdomen segments
    dots(S, 'e', [[12, 20], [13, 21], [14, 22], [27, 20], [26, 21], [25, 22], [15, 22], [16, 23], [24, 22], [23, 23]]);
    hline(S, 15, 25, 23, 'e');
    // gold filigree on the chest and the gorget
    hline(S, 12, 28, 9, 'j'); dots(S, 'k', [[20, 9], [21, 9], [27, 9]]);
    dots(S, 'j', [[14, 12], [15, 13], [16, 14], [26, 12], [25, 13], [24, 14], [17, 15], [23, 15]]);
    // heart gem
    fill(S, ell(20.5, 15.5, 3, 3), 'mnp', ball(20.5, 15.5, 3, 3), 'j');
    dots(S, 't', [[21, 14]]);
    // belt
    fill(S, poly([[10, 25], [30, 25], [30, 28], [10, 28]]), GOLD, lin(10, 28, 30, 25));
    fill(S, ell(20.5, 26.5, 2.4, 2.4), 'mn', ball(20.5, 26.5, 2, 2), 'i');
    finish(S, 'vel_body', 20, 52, { rim: [ARM], rimDx: 1 });
  })();

  // near pauldron (drawn over the sword arm's shoulder), anchor = shoulder joint
  (() => {
    const S = grid(16, 15);
    fill(S, poly([[6, 6], [3, 0], [10, 4]]), GOLD, lin(8, 6, 3, 0), null); // spike
    fill(S, ell(8, 9, 7.5, 5.5), ARM, ball(8, 9, 7.5, 5.5, 0.4, -0.8));
    for (let x = 1; x < 15; x++) if (at(S, x, 13) !== '.' || at(S, x, 12) !== '.') put(S, x, at(S, x, 13) !== '.' ? 13 : 12, 'j');
    dots(S, 'k', [[10, 12], [11, 12]]); dots(S, 'h', [[9, 5], [10, 5], [11, 6]]);
    finish(S, 'vel_pauldron', 8, 9);
  })();

  // gauntlet (closed hand), anchor = centre
  (() => {
    const S = grid(8, 8);
    fill(S, ell(4, 4, 4, 4), ARM, ball(4, 4, 4, 4));
    dots(S, 'j', [[1, 2], [1, 3], [1, 4], [1, 5]]); dots(S, 'h', [[5, 2], [6, 3]]);
    finish(S, 'vel_fist', 4, 4);
    const T = grid(10, 9); // open casting hand, palm up, fingers splayed
    fill(T, ell(4.5, 5.5, 3.5, 3), ARM, ball(4.5, 5.5, 3.5, 3));
    for (const [x, y] of [[1, 2], [3, 0], [6, 0], [8, 2]]) { put(T, x, y, 'g'); put(T, x, y + 1, 'g'); put(T, x < 5 ? x + 1 : x - 1, y + 2, 'f'); }
    dots(T, 'j', [[2, 7], [3, 8], [4, 8], [5, 8], [6, 7]]);
    finish(T, 'vel_palm', 5, 6);
  })();

  // ---------------- the great sword "Dolorous", 24 angles (anchor = grip) ----------------
  J.VEL_SWORD_N = 24;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, R = 54, S = grid(R * 2, R * 2), o = (p) => rot(p, a, R, R);
    // blade: straight spine, bellied cutting edge, a notch and a cruel point
    const blade = [[4, -3.2], [14, -3.6], [30, -3.2], [36, -5.2], [41, -3.4], [50, 0.5], [42, 3.6], [30, 3.2], [8, 3.6], [4, 3]];
    fill(S, poly(o(blade)), STEEL, (x, y) => { const dx = x - R, dy = y - R, v = -dx * Math.sin(a) + dy * Math.cos(a); return 0.62 - v * 0.14; }, null);
    // blood channel with glowing runes
    fill(S, poly(o([[6, -0.8], [34, -0.8], [38, 0], [34, 0.9], [6, 0.9]])), 'mn', (x, y) => ((Math.round((x - R) * Math.cos(a) + (y - R) * Math.sin(a))) % 6 < 2 ? 0.9 : 0.1), null);
    // crossguard: swept wings + gem
    fill(S, poly(o([[1, -9], [5, -10], [7, -6], [5, -2], [5, 2], [7, 6], [5, 10], [1, 9], [3, 5], [2, 0], [3, -5]])), GOLD, (x, y) => { const dx = x - R, dy = y - R; return 0.5 - (-dx * Math.sin(a) + dy * Math.cos(a)) * 0.05 + 0.2; });
    fill(S, ell(...o([[3.5, 0]])[0], 1.8, 1.8), 'np', flat(0.3), 'i');
    // grip + pommel
    fill(S, poly(o([[-7, -1.3], [1, -1.3], [1, 1.3], [-7, 1.3]])), 'le', (x, y) => ((Math.round((x - R) * Math.cos(a) + (y - R) * Math.sin(a)) & 1) ? 0.2 : 0.8), null);
    fill(S, ell(...o([[-8.5, 0]])[0], 2.2, 2.2), GOLD, ball(...o([[-8.5, 0]])[0], 2.2, 2.2));
    finish(S, 'vel_sword' + k, R, R);
  }

  // ---------------- the Obsidian Throne (back prop) ----------------
  (() => {
    const W = 64, H = 104, S = grid(W, H), cx = 32, TH = 'LMNO';
    // back: tall gothic slab with three spires
    fill(S, poly([[14, 100], [14, 34], [18, 20], [22, 30], [26, 12], [32, 0], [38, 12], [42, 30], [46, 20], [50, 34], [50, 100]]), TH, lin(14, 60, 54, 40), null);
    // inset crimson upholstery
    fill(S, poly([[20, 78], [20, 40], [26, 30], [32, 22], [38, 30], [44, 40], [44, 78]]), RED, lin(20, 80, 46, 24));
    for (let y = 34; y < 76; y += 8) for (let x = 24 + ((y >> 3) & 1) * 4; x < 42; x += 8) if (at(S, x, y) !== '.' && 'lmnp'.includes(at(S, x, y))) put(S, x, y, 'l'); // button tufts
    // gold filigree along the slab edge + eye gem at the apex
    for (let y = 14; y < 100; y++) for (const x of [15, 49]) if (at(S, x, y) !== '.' && at(S, x, y) !== 'o') put(S, x, y, y % 6 < 4 ? 'j' : 'i');
    fill(S, ell(32, 13, 3.4, 4.4), 'mnp', ball(32, 13, 3.4, 4.4), 'j');
    dots(S, 'o', [[32, 11], [32, 12], [32, 13], [32, 14], [32, 15]]); dots(S, 't', [[33, 11]]);
    // horn finials
    fill(S, tube(curve([[18, 22], [12, 14], [4, 10]]), 5, 0.6), RED, lin(18, 22, 4, 10));
    fill(S, tube(curve([[46, 22], [52, 14], [60, 10]]), 5, 0.6), RED, lin(46, 22, 60, 10));
    // arm rests ending in claws
    for (const s of [-1, 1]) {
      const X = (x) => cx + s * x;
      fill(S, poly([[X(16), 64], [X(28), 62], [X(30), 68], [X(28), 100], [X(18), 100]]), TH, s < 0 ? lin(4, 100, 16, 60) : lin(46, 100, 60, 62));
      fill(S, ell(X(27), 65, 4.5, 4), GOLD, ball(X(27), 65, 4.5, 4));
      dots(S, 'n', [[X(27), 65]]);
    }
    // seat + steps
    fill(S, poly([[16, 78], [48, 78], [50, 86], [14, 86]]), RED, lin(16, 88, 48, 76));
    fill(S, poly([[8, 86], [56, 86], [58, 94], [6, 94]]), TH, lin(8, 96, 56, 84));
    fill(S, poly([[2, 94], [62, 94], [63, 103], [1, 103]]), TH, lin(2, 106, 60, 92));
    hline(S, 9, 55, 87, 'j'); hline(S, 3, 61, 95, 'i');
    finish(S, 'vel_throne', 32, 104, { rim: [TH], rimDx: 1 });
  })();

  // =====================================================================================
  //  STAGE 3: THE TRUE DEMON  (front-facing colossus: skull, jaw, horns, hands)
  // =====================================================================================
  const HIDE = 'BCDE', BONE = 'FGH';
  // ---------------- skull (upper head, no jaw), 112 x 78; anchor = centre of the upper teeth line ----------------
  (() => {
    const W = 112, H = 80, S = grid(W, H), cx = 56;
    const sym = (pts, ramp, shade, sep) => { fill(S, poly(pts), ramp, shade, sep); fill(S, poly(mirror(pts, cx)), ramp, shade, sep); };
    // cranium
    fill(S, poly([[56, 4], [74, 6], [88, 14], [96, 28], [98, 42], [94, 54], [88, 62], [82, 74], [70, 78], [56, 79], [42, 78], [30, 74], [24, 62], [18, 54], [14, 42], [16, 28], [24, 14], [38, 6]]), HIDE, (x, y) => 0.92 - (y / H) * 0.75 - Math.abs(x - cx) / 160, null);
    // cheekbones
    sym([[20, 46], [34, 44], [40, 52], [36, 64], [26, 66], [20, 56]], HIDE, lin(26, 68, 32, 42), 'B');
    // brow ridge: one heavy, scowling bar
    sym([[56, 30], [44, 30], [30, 24], [18, 26], [16, 32], [28, 34], [42, 40], [56, 40]], HIDE, (x, y) => 0.95 - (y - 24) / 20, 'A');
    // eye sockets (the eyes themselves are drawn live so they can track Jamie)
    sym([[22, 36], [30, 36], [44, 42], [46, 48], [40, 52], [30, 52], [22, 46]], 'A', flat(0), 'A');
    // nose: two slits on a bony ridge
    fill(S, poly([[52, 40], [60, 40], [63, 60], [56, 64], [49, 60]]), HIDE, lin(50, 64, 60, 40), 'B');
    sym([[51, 55], [54, 53], [55, 60], [52, 61]], 'A', flat(0), null);
    // molten cracks
    const crack = (pts) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n); if (at(S, x, y) !== '.') { put(S, x, y, k % 5 === 2 ? 'K' : 'I'); } } } };
    crack([[30, 12], [34, 18], [32, 22]]); crack([[80, 10], [76, 16], [79, 21]]); crack([[18, 58], [24, 62], [23, 68], [28, 72]]); crack([[94, 56], [88, 60], [90, 66], [85, 71]]);
    crack([[44, 8], [47, 14], [45, 19], [48, 24]]); crack([[68, 9], [65, 15], [68, 20]]);
    // crown: jagged black-gold band across the brow, socket for the gem in the middle
    fill(S, poly([[22, 22], [26, 8], [32, 18], [38, 4], [44, 16], [50, 2], [56, 12], [62, 2], [68, 16], [74, 4], [80, 18], [86, 8], [90, 22], [84, 28], [56, 24], [28, 28]]), GOLD, (x, y) => 0.95 - (y - 2) / 30, 'o');
    for (let x = 26; x < 88; x += 6) put(S, x, 22 + Math.round(Math.abs(x - cx) / 10), 'n');
    fill(S, ell(56, 15, 8, 9), 'A', flat(0), 'i'); // gem socket (gem drawn live)
    // upper fangs
    for (let i = 0; i < 9; i++) {
      const x = 32 + i * 6, big = i === 1 || i === 7, len = big ? 13 : i === 4 ? 5 : 8;
      fill(S, poly([[x - 2.6, 70], [x + 2.6, 70], [x, 70 + len]]), BONE, lin(x - 3, 72, x + 3, 70), 'A');
    }
    hline(S, 30, 82, 70, 'A'); hline(S, 30, 82, 69, 'B');
    // warts / studs to break up the big planes
    dots(S, 'E', [[28, 40], [84, 40], [38, 26], [74, 26], [56, 44]]);
    dots(S, 'B', [[40, 60], [72, 60], [44, 66], [68, 66], [22, 34], [90, 34], [60, 50], [52, 50]]);
    H > 0 && finish(S, 'dem_skull', cx, 70, { rim: [HIDE], rimDx: 0, rimDy: -1 });
  })();
  // ---------------- jaw, 72 x 30; anchor = top centre (hinges under the skull) ----------------
  (() => {
    const W = 72, H = 30, S = grid(W, H), cx = 36;
    fill(S, poly([[4, 0], [68, 0], [66, 12], [58, 22], [46, 28], [36, 29], [26, 28], [14, 22], [6, 12]]), HIDE, (x, y) => 0.7 - (y / H) * 0.6 - Math.abs(x - cx) / 120, null);
    fill(S, poly([[10, 0], [62, 0], [58, 8], [36, 11], [14, 8]]), 'A', flat(0), 'B'); // gum line
    for (let i = 0; i < 8; i++) {
      const x = 15 + i * 6, big = i === 1 || i === 6, len = big ? 11 : 6;
      fill(S, poly([[x - 2.6, 9], [x + 2.6, 9], [x, 9 - len]]), BONE, lin(x - 3, 8, x + 3, 6), 'A');
    }
    fill(S, poly([[30, 22], [42, 22], [40, 29], [32, 29]]), HIDE, lin(30, 29, 42, 20), 'B'); // chin horn boss
    dots(S, 'I', [[20, 18], [21, 19], [22, 20], [52, 18], [51, 19], [50, 20]]); dots(S, 'K', [[21, 18], [51, 18]]);
    finish(S, 'dem_jaw', cx, 0, { rim: [HIDE], rimDx: 0, rimDy: -1 });
  })();
  // ---------------- great horn, 50 x 76 (right-hand one; flip for the left); anchor = root ----------------
  (() => {
    const S = grid(54, 80);
    const pts = curve([[6, 70], [20, 66], [34, 52], [40, 34], [36, 16], [26, 2]], 8);
    fill(S, tube(pts, 20, 1), BONE, (x, y) => 0.25 + (x - 6) / 70 + (70 - y) / 260, null);
    // growth rings
    for (let i = 6; i < pts.length - 6; i += 5) {
      const a = pts[i - 1], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, w = 10 * (1 - i / pts.length);
      for (let k = -w; k <= w; k++) { const x = Math.round(pts[i][0] - (dy / d) * k), y = Math.round(pts[i][1] + (dx / d) * k); if (at(S, x, y) !== '.') put(S, x, y, 'F'); }
    }
    dots(S, 'I', [[27, 4], [28, 6], [29, 8]]); dots(S, 'K', [[26, 2], [27, 3]]);
    finish(S, 'dem_horn', 6, 70);
  })();
  // ---------------- hands ----------------
  // claw (hovering, seen from the front, fingers hooked down): 48 x 46, anchor = bottom centre
  (() => {
    const S = grid(50, 48), cx = 25;
    // wrist cuff
    fill(S, poly([[14, 0], [36, 0], [38, 8], [12, 8]]), GOLD, lin(12, 8, 38, 0), null);
    dots(S, 'n', [[19, 4], [25, 4], [31, 4]]);
    // back of the hand
    fill(S, poly([[10, 7], [40, 7], [44, 16], [42, 26], [8, 26], [6, 16]]), HIDE, (x, y) => 0.95 - y / 34 - Math.abs(x - cx) / 90);
    // knuckle studs
    for (const x of [13, 21, 29, 37]) { fill(S, ell(x, 22, 3.4, 3), HIDE, ball(x, 22, 3.4, 3, 0, -1), 'B'); }
    // four hooked fingers + claws, thumb on the inside (right)
    const fx = [11, 20, 29, 38];
    fx.forEach((x, i) => {
      const out = (i - 1.5) * 2.2, len = i === 1 || i === 2 ? 38 : 34;
      fill(S, tube(curve([[x, 24], [x + out * 0.6, 31], [x + out, len - 2]]), 7.5, 5.5), HIDE, lin(x - 4, len, x + 4, 22), 'A');
      fill(S, poly([[x + out - 2.8, len - 3], [x + out + 2.8, len - 3], [x + out + (i < 2 ? -1 : 1), len + 9]]), BONE, lin(x + out - 3, len + 6, x + out + 3, len - 3), 'A');
      put(S, Math.round(x + out * 0.6), 30, 'B'); put(S, Math.round(x + out * 0.6) + 1, 30, 'B');
    });
    dots(S, 'I', [[18, 12], [19, 13], [20, 14], [21, 14], [30, 11], [31, 12], [31, 13]]); dots(S, 'K', [[20, 13], [31, 11]]);
    finish(S, 'dem_claw', cx, 47, { rim: [HIDE], rimDx: 0, rimDy: -1 });
  })();
  // flat hand (slammed / limp, palm on the floor): 60 x 26, anchor = bottom centre
  (() => {
    const S = grid(62, 28), cx = 31;
    fill(S, poly([[40, 2], [58, 0], [60, 12], [44, 14]]), GOLD, lin(42, 14, 60, 0), null); // cuff at the wrist end
    dots(S, 'n', [[48, 6], [53, 5]]);
    fill(S, poly([[18, 6], [44, 2], [48, 14], [46, 26], [18, 26], [14, 16]]), HIDE, (x, y) => 0.95 - y / 30);
    // fingers lying forward (toward -x), claws digging in
    for (let i = 0; i < 4; i++) {
      const y = 9 + i * 5;
      fill(S, tube(curve([[20, y], [12, y + 1], [6, y + 3 - i]]), 5.6, 4.4), HIDE, lin(8, y + 4, 14, y - 2), 'A');
      fill(S, poly([[7, y - 0.5 - i * 0.4], [7, y + 4.5 - i * 0.4], [0, y + 5 - i]]), BONE, lin(4, y + 5, 6, y), 'A');
    }
    for (const x of [22, 28, 34]) fill(S, ell(x, 8 - (x - 22) / 6, 3, 2.6), HIDE, ball(x, 8, 3, 2.6, 0, -1), 'B');
    dots(S, 'I', [[30, 16], [31, 17], [32, 18], [33, 18], [38, 12], [39, 13]]); dots(S, 'K', [[32, 17]]);
    finish(S, 'dem_flat', cx, 27, { rim: [HIDE], rimDx: 0, rimDy: -1 });
  })();
  // fist (sweeping, knuckles forward = right): 44 x 40, anchor = bottom centre
  (() => {
    const S = grid(46, 42), cx = 23;
    fill(S, poly([[0, 8], [12, 6], [12, 32], [0, 30]]), GOLD, lin(0, 32, 12, 6), null);
    dots(S, 'n', [[5, 13], [5, 19], [5, 25]]);
    fill(S, poly([[10, 4], [30, 2], [40, 8], [44, 20], [42, 34], [32, 40], [12, 38], [8, 22]]), HIDE, (x, y) => 0.98 - y / 44 + (x - cx) / 140);
    // four knuckles on the leading edge, thumb folded across
    for (let i = 0; i < 4; i++) fill(S, ell(38 - (i === 0 || i === 3 ? 2 : 0), 8 + i * 8.4, 5.6, 4.4), HIDE, ball(38, 8 + i * 8.4, 5.6, 4.4, 0.4, -0.7), 'A');
    fill(S, tube(curve([[14, 30], [24, 34], [33, 30]]), 8, 6), HIDE, lin(14, 38, 30, 26), 'A');
    fill(S, poly([[31, 27], [37, 29], [32, 33]]), BONE, lin(31, 33, 36, 27), 'A');
    dots(S, 'I', [[18, 12], [19, 13], [20, 14], [21, 15], [22, 15], [16, 20], [17, 21]]); dots(S, 'K', [[20, 13], [17, 20]]);
    finish(S, 'dem_fist', cx, 41, { rim: [HIDE], rimDx: 0, rimDy: -1 });
  })();
  // ---------------- shoulders / chest silhouette that looms behind the floor line ----------------
  (() => {
    const W = 220, H = 96, S = grid(W, H), cx = 110;
    // hide: lit from above, so the light falls off in arcs that follow the shoulders
    fill(S, poly([[cx, 6], [150, 10], [186, 24], [210, 50], [218, 95], [2, 95], [10, 50], [34, 24], [70, 10]]), 'ABC', (x, y) => 1.18 - Math.hypot((x - cx) / 150, (y + 30) / 96), null);
    for (const sgn of [-1, 1]) fill(S, tube(curve([[cx + sgn * 8, 36], [cx + sgn * 36, 31], [cx + sgn * 66, 35]], 6), 3, 1.5), 'BC', flat(0.6), null); // collarbones
    // ribs of fire
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) {
      const pts = curve([[cx + s * 8, 44 + r * 12], [cx + s * 30, 40 + r * 12], [cx + s * 52, 48 + r * 12]], 8);
      fill(S, tube(pts, 4, 1.5), 'CD', flat(0.3), null);
      for (let i = 2; i < pts.length - 2; i += 3) put(S, Math.round(pts[i][0]), Math.round(pts[i][1]), 'I');
    }
    for (let y = 40; y < 94; y++) put(S, cx, y, y % 4 < 2 ? 'I' : 'C');
    // the furnace heart behind the breastbone
    fill(S, ell(cx, 47, 3, 4), 'IK', ball(cx, 47, 3, 4, 0, -0.6), 'A'); // the ember heart behind the breastbone
    // shoulder spikes
    for (const s of [-1, 1]) for (const [x, y, l] of [[70, 14, 18], [84, 9, 12], [56, 22, 14]]) fill(S, poly([[cx + s * (x - 5), y + 6], [cx + s * (x + 5), y + 2], [cx + s * (x + 4), y - l]]), BONE, (px, py) => 0.2 + (y + 6 - py) / (l + 8), null);
    finish(S, 'dem_torso', cx, 96, { outline: 'A' });
  })();
})();
