'use strict';
/* Art for the shooter stages. Sprites are painted with a small shape painter (shaded ellipses,
   polygons, stamped pixel rows, automatic coloured outline) and registered through J.art.def,
   so they use the same cache / flip / silhouette pipeline as every other sprite. */
(() => {
  const A = J.art, TAU = Math.PI * 2;
  // one shared palette: 4-tone hue-shifted ramps (dark -> highlight)
  const PAL = {
    o: '#2a1631', x: '#1c1028', w: '#ffffff',
    A: '#7a1630', B: '#c8283a', C: '#f0584a', D: '#ffa884', // red
    E: '#a8341c', F: '#ef6c27', G: '#ffb65c', H: '#ffe6a0', // orange
    I: '#a8641a', J: '#eeaa28', K: '#ffdc4a', L: '#fff8b8', // yellow
    M: '#1c5244', N: '#2f9450', O: '#7ad05a', P: '#d4f48a', // green
    Q: '#124d57', R: '#1d8582', S: '#4cc9b4', T: '#b4f4e0', // teal
    U: '#1c2a62', V: '#3554a6', W: '#5a9af0', X: '#b4e2ff', // blue
    a: '#34184e', b: '#6a3aa0', c: '#a06ae0', d: '#dcb4ff', // purple
    e: '#8a1e5a', f: '#e04a8a', g: '#ff8ac0', h: '#ffd4ea', // pink
    i: '#34344e', j: '#62628a', k: '#a0a0c4', l: '#e2e2f6', // steel
    m: '#4a2a22', n: '#8a4a2a', p: '#c07a40', q: '#ecb878', // brown
    r: '#6a5668', s: '#b0a092', t: '#e8dcc0', u: '#fffaf0', // bone
    1: '#16142a', 2: '#2a2846', 3: '#46466c', 4: '#7070a0', // slate
    5: '#1a7ab8', 6: '#4ad8ff', 7: '#d4ffff',               // glow cyan
    8: '#c8300e', 9: '#ff7a1e', 0: '#ffd860',               // lava
    y: '#f6b993', Y: '#c46a55', z: '#963b1f', Z: '#cf6630', // skin / hair
    '+': '#ff3a8a', '*': '#ffb0d8',                          // enemy-shot magenta
  };
  J.SHMUP_PAL = PAL;

  function Pt(w, h) {
    const g = []; for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
    const inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const o = {
      w, h, g,
      px(x, y, c) { x = Math.round(x); y = Math.round(y); if (inb(x, y)) g[y][x] = c; return o; },
      get(x, y) { return inb(x, y) ? g[y][x] : '.'; },
      rect(x, y, rw, rh, c) { for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) o.px(xx, yy, c); return o; },
      // shaded ellipse; ramp = chars dark->light (1 char = flat). lx,ly = light direction
      ell(cx, cy, rx, ry, ramp, lx = -0.5, ly = -0.8) {
        const n = ramp.length;
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const u = (x - cx) / (rx + 0.35), v = (y - cy) / (ry + 0.35);
          if (u * u + v * v > 1) continue;
          let c = ramp[0];
          if (n > 1) { const L = u * lx + v * ly; const k = n === 4 ? (L > 0.6 ? 3 : L > 0.1 ? 2 : L > -0.5 ? 1 : 0) : n === 3 ? (L > 0.4 ? 2 : L > -0.4 ? 1 : 0) : (L > 0 ? 1 : 0); c = ramp[k]; }
          o.px(x, y, c);
        }
        return o;
      },
      // filled polygon; with a ramp it is shaded top (light) to bottom (dark)
      poly(pts, ramp) {
        let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        const n = ramp.length;
        for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
          const xs = [];
          for (let i = 0; i < pts.length; i++) {
            const a = pts[i], b = pts[(i + 1) % pts.length];
            if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
          }
          xs.sort((p, q) => p - q);
          const f = (y - y0) / Math.max(1, y1 - y0);
          const c = n === 1 ? ramp : n === 4 ? ramp[f < 0.14 ? 3 : f < 0.45 ? 2 : f < 0.8 ? 1 : 0] : n === 3 ? ramp[f < 0.3 ? 2 : f < 0.75 ? 1 : 0] : ramp[f < 0.5 ? 1 : 0];
          for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) o.px(x, y, c);
        }
        return o;
      },
      line(x0, y0, x1, y1, c, th = 1) {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (th === 1) o.px(x, y, c); else o.rect(Math.round(x), Math.round(y), th, th, c); }
        return o;
      },
      // stamp hand-drawn rows ('.'/' ' transparent, '_' erases)
      rows(x, y, rs) { rs.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = r[i]; if (c === '.' || c === ' ') continue; o.px(x + i, y + j, c === '_' ? '.' : c); } }); return o; },
      // replace colour a with b inside a box
      swap(a, b, x0 = 0, y0 = 0, x1 = w, y1 = h) { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (inb(x, y) && g[y][x] === a) g[y][x] = b; return o; },
      outline(c = 'o') {
        const add = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (g[y][x] !== '.') continue;
          if ((inb(x - 1, y) && g[y][x - 1] !== '.') || (inb(x + 1, y) && g[y][x + 1] !== '.') || (inb(x, y - 1) && g[y - 1][x] !== '.') || (inb(x, y + 1) && g[y + 1][x] !== '.')) add.push([x, y]);
        }
        for (const [x, y] of add) g[y][x] = c;
        return o;
      },
      def(name, opts) { return A.def(name, PAL, g.map((r) => r.join('')), opts || { ax: w >> 1, ay: h >> 1 }); },
    };
    return o;
  }
  J.shmupPt = Pt;
  const D = (name, grid, opts) => { const d = A.def(name, PAL, grid); d.ax = opts && opts.ax !== undefined ? opts.ax : d.w >> 1; d.ay = opts && opts.ay !== undefined ? opts.ay : d.h >> 1; return d; };
  J.shmupD = D;

  // =====================================================================================
  // JAMIE'S RIDES (face right). The head (j_head, 14x13) is drawn by the scene at .head
  // =====================================================================================
  const RIDE = {};
  J.SHMUP_RIDES = RIDE;

  // ---- 1: little red biplane ----
  for (let f = 0; f < 3; f++) for (const bank of [-1, 0, 1]) {
    const p = Pt(46, 30), b = bank;
    // tail
    p.poly([[2, 6 - b], [7, 5 - b], [11, 13], [4, 14 - b]], 'DCBA');
    p.rect(3, 8 - b, 5, 1, 'K');
    p.poly([[1, 13 - b], [9, 12], [9, 15], [2, 15 - b]], 'CBA');
    // fuselage
    p.ell(21, 15, 16, 5.6, 'ABCD');
    p.poly([[4, 12 - b], [14, 10], [14, 20], [5, 16 - b]], 'DCBA');
    p.rect(9, 15, 22, 1, 'K'); p.rect(9, 16, 22, 1, 'J');
    // lower wing
    p.poly([[17, 20 + b], [34, 20 + b], [33, 23 + b], [16, 23 + b]], b > 0 ? 'DCB' : 'CBA');
    p.rect(18, 20 + b, 15, 1, b > 0 ? 'K' : 'D');
    // wheel
    p.line(25, 23, 26, 26, 'i'); p.ell(27, 27, 2, 2, 'i4'); p.px(27, 27, 'k');
    // struts
    p.line(23, 7, 22, 20, 'm'); p.line(33, 7, 32, 20, 'm'); p.line(24, 7, 31, 19, '4');
    // upper wing
    p.poly([[19, 4 - b], [37, 4 - b], [36, 7 - b], [18, 7 - b]], b < 0 ? 'CBA' : 'DCB');
    p.rect(20, 4 - b, 16, 1, b < 0 ? 'B' : 'K');
    if (b < 0) p.rect(20, 6 - b, 15, 1, 'A');
    // cowl + propeller
    p.ell(37, 15, 3, 5.2, 'ijkl');
    p.rect(40, 14, 2, 3, 'j'); p.px(42, 15, 'l');
    if (f === 0) { p.rect(42, 5, 1, 21, 'n'); p.rect(42, 5, 1, 3, 'q'); p.rect(42, 23, 1, 3, 'p'); }
    else if (f === 1) { p.rect(42, 9, 1, 13, 'q'); p.rect(43, 11, 1, 9, 'p'); }
    // cockpit hole + windshield
    p.rect(9, 10, 11, 2, 'x'); p.poly([[20, 6], [22, 6], [24, 11], [19, 11]], 'X7');
    p.outline();
    if (f === 2) { for (let y = 4; y <= 26; y += 2) p.px(43, y, 'l'); p.px(44, 10, 'l'); p.px(44, 20, 'l'); p.px(44, 15, 'w'); }
    p.def('sh_plane' + (bank + 1) + f, { ax: 23, ay: 15 });
  }
  RIDE[1] = { spr: 'sh_plane', banks: true, head: [-15, -17], gun: [22, 1], hit: [-3, 0], frames: 3, scarf: [-13, -6], shot: 'sh_ps1' };

  // copy the part of a painted body that must cover Jamie's chin (drawn over the head)
  const rimOf = (p, name, x0, y0, x1, y1, ax, ay, extra) => {
    const r = Pt(p.w, p.h);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (p.g[y][x] !== '.') r.g[y][x] = p.g[y][x];
    if (extra) extra(r);
    r.def(name, { ax, ay });
  };

  // ---- 2: yellow mini submarine ----
  for (let f = 0; f < 3; f++) {
    const p = Pt(48, 32);
    if (f === 0) p.rect(2, 13, 2, 13, 'k'); else if (f === 1) p.rect(2, 16, 2, 7, 'l'); else { p.rect(2, 14, 1, 11, 'k'); p.rect(3, 17, 1, 5, 'l'); }
    p.rect(4, 17, 3, 5, 'j');
    p.poly([[5, 10], [11, 14], [11, 25], [5, 29]], 'ABCD');
    p.rect(14, 2, 2, 9, 'j'); p.rect(14, 2, 5, 2, 'k'); p.px(19, 2, '6'); p.px(19, 3, '6');
    p.ell(27, 10, 9, 8, 'U'); p.ell(24, 7, 4, 3, 'V');
    p.ell(25, 20, 18, 9, 'IJKL');
    p.rect(9, 25, 32, 1, 'F'); p.rect(12, 26, 26, 1, 'E');
    p.ell(14, 20, 2.6, 2.6, '5'); p.ell(14, 20, 1.6, 1.6, '6'); p.px(13, 19, '7');
    p.ell(37, 21, 2.6, 2.6, '5'); p.ell(37, 21, 1.6, 1.6, '6'); p.px(36, 20, '7');
    p.rect(31, 27, 11, 3, 'j'); p.rect(31, 27, 11, 1, 'k'); p.rect(42, 28, 1, 1, 'x');
    p.ell(43, 18, 1.6, 2, 'Lw');
    for (let x = 12; x < 40; x += 5) p.px(x, 15, 'I');
    p.outline();
    p.def('sh_sub1' + f, { ax: 24, ay: 19 });
    if (f === 0) rimOf(p, 'sh_sub_rim1', 15, 12, 40, 16, 24, 19, (r) => { r.rows(18, 3, ['...77', '..7', '.7', '7']); r.px(34, 6, 'X'); r.px(35, 8, 'X'); r.px(35, 9, 'X'); });
  }
  RIDE[2] = { spr: 'sh_sub', banks: true, shear: 0.07, head: [-4, -18], rim: 'sh_sub_rim', gun: [20, 9], hit: [2, 1], frames: 3, scarf: null, shot: 'sh_ps2', bubbles: [-22, 0] };

  // ---- 3: witch's broom with a lantern ----
  for (let f = 0; f < 2; f++) {
    const p = Pt(56, 32);
    p.poly([[0, 13 + f], [12, 17], [12, 23], [0, 27 - f]], 'IJKL');
    for (let i = 0; i < 4; i++) p.line(1, 15 + i * 3 + (i < 2 ? f : -f), 10, 18 + i, 'I');
    p.rect(11, 17, 2, 6, 'B'); p.rect(11, 17, 2, 1, 'D');
    p.line(12, 20, 52, 15, 'n', 2); p.line(13, 19, 52, 14, 'q');
    // lantern
    p.line(52, 16, 52 + f, 19, 'i'); p.ell(52 + f, 23, 3, 3.4, 'JKLw'); p.rect(50 + f, 19, 5, 1, 'i'); p.rect(51 + f, 27, 3, 1, 'i');
    // little black cat on the bristles
    p.rows(3, 8 + f, ['x...x', 'xx.xx', 'xxxxx', 'xKxKx', 'xxxxx', '.xxx.', '.xxxx', '.xxxxx']); p.px(9, 14 + f, 'x'); p.px(10, 13 - f, 'x'); p.px(10, 12 - f, 'x');
    // Jamie: leg, sneaker, jacket, arm
    p.poly([[25, 17], [31, 17], [32, 25], [27, 25]], 'UVW');
    p.rect(27, 25, 7, 3, 'B'); p.rect(27, 25, 6, 1, 'C'); p.rect(27, 28, 7, 1, 'u');
    p.poly([[22, 6], [32, 6], [33, 18], [22, 18]], 'QRS'); p.rect(30, 7, 2, 9, 'u'); p.rect(28, 7, 2, 10, 'S');
    p.line(27, 10, 37, 15, 'R', 2); p.line(27, 10, 36, 14, 'S'); p.rect(38, 14, 2, 3, 'y');
    p.rect(22, 5, 10, 2, 'F'); p.rect(22, 5, 10, 1, 'G');
    p.outline();
    p.def('sh_broom1' + f, { ax: 28, ay: 16 });
  }
  RIDE[3] = { spr: 'sh_broom', banks: true, shear: 0.06, head: [-8, -23], gun: [24, 4], hit: [0, -3], frames: 2, scarf: [-6, -10], shot: 'sh_ps3', sparkle: [-27, 4] };

  // ---- 4: retro rocket ----
  for (let f = 0; f < 2; f++) {
    const p = Pt(50, 32);
    p.poly([[5, 5], [14, 5], [20, 12], [9, 12]], 'ABCD'); p.poly([[9, 22], [20, 22], [14, 29], [5, 29]], 'ABC');
    p.ell(28, 9, 9, 8, 'U'); p.ell(25, 6, 4, 3, 'V');
    p.ell(26, 17, 19, 7.6, 'jklw');
    p.poly([[40, 11], [49, 17], [40, 23]], 'ABCD'); p.swap('j', 'A', 39, 0, 50, 32).swap('k', 'B', 39, 0, 50, 32).swap('l', 'C', 39, 0, 50, 32).swap('w', 'D', 39, 0, 50, 32);
    p.swap('j', 'Q', 13, 0, 16, 32).swap('k', 'R', 13, 0, 16, 32).swap('l', 'S', 13, 0, 16, 32).swap('w', 'T', 13, 0, 16, 32);
    p.rect(4, 12, 4, 11, 'i'); p.rect(2, 13, 2, 9, 'j'); p.rect(2, 13, 2, 1, 'k');
    p.ell(35, 18, 2.6, 2.6, '5'); p.ell(35, 18, 1.6, 1.6, '6'); p.px(34, 17, '7');
    p.poly([[6, 15], [17, 15], [20, 18], [6, 19]], 'ABCD');
    for (let x = 19; x < 38; x += 6) p.px(x, 23, 'j');
    p.outline();
    p.def('sh_rocket1' + f, { ax: 25, ay: 17 });
    if (f === 0) rimOf(p, 'sh_rocket_rim1', 17, 10, 40, 15, 25, 17, (r) => { r.rows(20, 2, ['...77', '..7', '.7', '7']); r.px(36, 5, 'X'); r.px(37, 7, 'X'); });
  }
  RIDE[4] = { spr: 'sh_rocket', banks: true, shear: 0.08, head: [-4, -17], rim: 'sh_rocket_rim', gun: [24, 1], hit: [2, 0], frames: 2, scarf: null, shot: 'sh_ps4', flame: [-23, 0] };

  // ---- 5: young dragon ----
  for (let f = 0; f < 4; f++) {
    const p = Pt(64, 48), wy = [0, 1, 2, 1][f];
    // far wing
    const wingTip = [[-14, -16], [-17, -6], [-15, 9], [-17, -6]][f];
    p.poly([[30, 22], [30 + wingTip[0] + 8, 22 + wingTip[1] + 2], [30 + wingTip[0] + 16, 22 + wingTip[1] * 0.5 + 3], [38, 24]], 'E');
    // tail
    p.poly([[4, 30 + wy], [16, 24], [22, 24], [22, 31], [12, 32]], 'MNOP');
    p.poly([[0, 27 + wy], [5, 28 + wy], [6, 33 + wy], [1, 35 + wy]], 'FGH');
    // body + belly
    p.ell(30, 27, 13, 7.5, 'MNOP'); p.ell(31, 31, 10, 3.2, 'stu');
    for (let x = 23; x < 40; x += 3) p.px(x, 32, 's');
    // legs
    p.poly([[22, 31], [27, 31], [25, 38], [21, 37]], 'MNO'); p.rect(20, 37, 6, 2, 'N'); p.px(20, 39, 'u'); p.px(23, 39, 'u');
    p.poly([[35, 31], [40, 30], [41, 36], [37, 37]], 'MNO'); p.rect(37, 36, 6, 2, 'N'); p.px(40, 38, 'u'); p.px(43, 38, 'u');
    // neck + head
    p.poly([[38, 22], [46, 13], [52, 16], [44, 29]], 'MNOP');
    p.poly([[42, 27], [49, 18], [51, 19], [45, 30]], 'stu');
    p.ell(52, 13, 7, 5.4, 'MNOP');
    p.poly([[54, 11], [63, 13], [63, 17], [54, 18]], 'NOP'); p.rect(55, 17, 8, 1, 'M'); p.px(62, 13, 'M'); p.px(60, 18, 'u'); p.px(57, 18, 'u');
    p.poly([[45, 9], [41, 3], [48, 8]], 'tu'); p.poly([[49, 8], [47, 2], [52, 8]], 'tu');
    p.rect(53, 10, 3, 3, 'w'); p.rect(55, 10, 1, 3, 'x'); p.px(54, 11, 'x'); p.rect(52, 9, 4, 1, 'M');
    for (let i = 0; i < 4; i++) p.px(16 + i * 5, 23 - (i > 1 ? 1 : 0), 'F');
    // Jamie: leg + jacket + arm
    p.poly([[27, 22], [32, 22], [33, 29], [29, 29]], 'UVW'); p.rect(29, 29, 6, 2, 'B'); p.rect(29, 29, 5, 1, 'C');
    p.poly([[25, 12], [34, 12], [35, 23], [25, 23]], 'QRS'); p.rect(32, 13, 2, 8, 'u'); p.rect(30, 13, 2, 9, 'S');
    p.line(30, 16, 39, 20, 'R', 2); p.line(30, 16, 38, 19, 'S'); p.rect(40, 19, 2, 3, 'y');
    p.rect(25, 11, 9, 2, 'F'); p.rect(25, 11, 9, 1, 'G');
    // near wing (behind the saddle)
    const a = [24, 22], t = [a[0] + wingTip[0], a[1] + wingTip[1]];
    const mid = [a[0] + wingTip[0] * 0.2 - 6, a[1] + wingTip[1] * 0.75];
    p.poly([a, [t[0] + 1, t[1]], [t[0] - 4, t[1] + (wingTip[1] < 0 ? 9 : -7)], [mid[0] - 3, mid[1] + (wingTip[1] < 0 ? 8 : -5)], [a[0] - 9, a[1] + (wingTip[1] < 0 ? 1 : -1)], [a[0] - 3, a[1] + 3]], wingTip[1] < 0 ? 'EFGH' : 'HGFE');
    p.line(a[0], a[1], t[0], t[1], 'M', 2); p.line(a[0], a[1], t[0], t[1], 'O');
    p.line(a[0] - 1, a[1], mid[0] - 3, mid[1] + (wingTip[1] < 0 ? 7 : -4), 'E');
    p.px(t[0], t[1] - 1, 'u');
    p.outline();
    p.def('sh_dragon1' + f, { ax: 32, ay: 24 });
  }
  RIDE[5] = { spr: 'sh_dragon', banks: true, shear: 0.05, head: [-10, -26], gun: [31, -9], hit: [-2, -4], frames: 4, slow: 7, scarf: [-8, -13], shot: 'sh_ps5' };
  // bank frames for the rides painted level: shear the columns so the nose tips up (bank 0) or down (bank 2)
  const shear = (src, dst, k) => {
    const d = A.defs[src], H = d.h + 4, rows = [];
    for (let y = 0; y < H; y++) rows.push(new Array(d.w).fill('.'));
    for (let x = 0; x < d.w; x++) { const dy = Math.round(-(x - d.ax) * k); for (let y = 0; y < d.h; y++) { const c = d.rows[y][x]; if (c !== '.' && c !== ' ') { const yy = y + 2 + dy; if (yy >= 0 && yy < H) rows[yy][x] = c; } } }
    A.def(dst, d.pal, rows.map((r) => r.join('')), { ax: d.ax, ay: d.ay + 2 });
  };
  J.shmupShear = shear;
  for (const n of [2, 3, 4, 5]) {
    const R = RIDE[n];
    for (let f = 0; f < R.frames; f++) { shear(R.spr + '1' + f, R.spr + '0' + f, R.shear); shear(R.spr + '1' + f, R.spr + '2' + f, -R.shear); }
    if (R.rim) { shear(R.rim + '1', R.rim + '0', R.shear); shear(R.rim + '1', R.rim + '2', -R.shear); }
  }

  // =====================================================================================
  // SHOTS, PICKUPS, MARKERS
  // =====================================================================================
  // player shots per ride: bolt, pellet, lance (ramp dark->white)
  const SHOTRAMP = { 1: 'IKLw', 2: 'RSTw', 3: 'NOPw', 4: '567w', 5: '90Lw' };
  for (const n in SHOTRAMP) {
    const r = SHOTRAMP[n];
    Pt(11, 5).rect(1, 1, 8, 3, r[1]).rect(3, 1, 6, 3, r[2]).rect(5, 2, 4, 1, r[3]).px(9, 2, r[3]).px(1, 2, r[0]).outline().def('sh_ps' + n + 'a');
    Pt(7, 7).ell(3, 3, 2, 2, r[1] + r[2]).px(3, 3, r[3]).px(4, 3, r[3]).outline().def('sh_ps' + n + 'b');
    Pt(22, 5).rect(1, 1, 19, 3, r[2]).rect(1, 2, 20, 1, r[3]).rect(1, 1, 4, 3, r[1]).px(1, 2, r[0]).outline().def('sh_ps' + n + 'c');
    Pt(26, 7).rect(1, 2, 23, 3, r[2]).rect(1, 3, 24, 1, r[3]).rect(8, 1, 14, 5, r[2]).rect(10, 2, 13, 3, r[3]).rect(1, 2, 4, 3, r[1]).outline().def('sh_ps' + n + 'd');
  }
  // torpedo look for the sub's basic shot, fireball for the dragon
  Pt(13, 7).rect(3, 2, 7, 3, 'k').rect(3, 2, 7, 1, 'l').rect(10, 2, 2, 3, 'B').px(11, 3, 'C').px(2, 1, 'j').px(2, 5, 'j').px(1, 3, '7').px(2, 3, 'j').outline().def('sh_ps2a');
  Pt(13, 9).ell(7, 4, 4, 3, '90Lw', 0.9, 0).px(2, 3, '9').px(1, 5, '8').px(3, 5, '9').px(2, 2, '8').outline().def('sh_ps5a');
  // enemy shots: magenta ring, white core, dark outline (reserved colour family)
  for (let f = 0; f < 2; f++) {
    Pt(9, 9).ell(4, 4, 3, 3, '+').ell(4, 4, f ? 2 : 1.4, f ? 2 : 1.4, '*').px(4, 4, 'w').px(3, 3, 'w').outline().outline('x').def('sh_eb' + f);
    Pt(15, 15).ell(7, 7, 5.6, 5.6, '+').ell(7, 7, f ? 4 : 3.2, f ? 4 : 3.2, '*').ell(6, 6, 1.4, 1.4, 'w').outline().outline('x').def('sh_ebig' + f);
    Pt(13, 7).poly([[1, 3], [5, 1], [11, 3], [5, 5]], '+').rect(3, 3, 7, 1, '*').px(f ? 3 : 5, 3, 'w').outline().outline('x').def('sh_espike' + f);
  }
  // pickups: round badges
  const badge = (name, ramp, glyph) => { for (let f = 0; f < 2; f++) { const p = Pt(15, 15); p.ell(7, 7, 6, 6, ramp); p.ell(7, 7, 4.3, 4.3, ramp[0] + ramp[0]); p.rows(5, 4, glyph); if (f) { p.px(3, 3, 'w'); p.px(4, 2, 'w'); p.px(2, 4, 'w'); } else p.px(4, 3, 'w'); p.outline(); p.def(name + f); } };
  badge('sh_pu_spread', 'ABCD', ['.www.', 'w....', '.www.', '....w', '....w', 'wwww.']);
  badge('sh_pu_rapid', 'IJKL', ['wwww.', 'w...w', 'wwww.', 'w.w..', 'w..w.', 'w...w']);
  badge('sh_pu_pierce', 'UVWX', ['wwww.', 'w...w', 'w...w', 'wwww.', 'w....', 'w....']);
  badge('sh_pu_option', 'MNOP', ['.www.', 'w...w', 'w...w', 'w...w', 'w...w', '.www.']);
  badge('sh_pu_special', 'abcd', ['..w..', '..w..', 'wwwww', '.www.', '.w.w.', 'w...w']);
  badge('sh_pu_shield', 'QRST', ['.www.', 'w...w', 'w...w', 'w...w', '.w.w.', '..w..']);
  badge('sh_pu_heart', 'efgh', ['.w.w.', 'wwwww', 'wwwww', '.www.', '..w..', '.....']);
  // buddy drone
  for (let f = 0; f < 2; f++) { const p = Pt(15, 13); p.poly(f ? [[3, 5], [8, 1], [9, 6]] : [[2, 8], [7, 10], [8, 6]], 'kl'); p.ell(8, 7, 4, 3.4, 'QRST'); p.rect(9, 6, 2, 2, 'w'); p.px(10, 7, 'x'); p.rect(11, 8, 3, 1, 'J'); p.px(4, 7, 'F'); p.outline(); p.def('sh_opt' + f); }
  // edge warning arrow (points left), hit glint
  Pt(13, 13).poly([[1, 6], [8, 0], [8, 12]], 'K').rect(8, 4, 4, 5, 'K').rect(5, 3, 1, 5, 'x').px(5, 9, 'x').outline().def('sh_warn');
  D('sh_glint', ['..w..', '.w7w.', 'w767w', '.w7w.', '..w..']);

  // core colour variants: a weak point turns yellow, then flashing red, as it nears death
  A.variant('shc_y', { 5: '#b06a10', 6: '#ffc22a', 7: '#fff2a0' });
  A.variant('shc_r', { 5: '#8a1020', 6: '#ff4a3a', 7: '#ffc0a0' });
  // vertical warning arrow (points down) for lightning / column telegraphs
  Pt(13, 13).poly([[6, 12], [0, 5], [12, 5]], 'K').rect(4, 0, 5, 5, 'K').rect(5, 6, 3, 1, 'x').rect(6, 8, 1, 1, 'x').outline().def('sh_warnv');

  // =====================================================================================
  // ENEMIES (face LEFT, light from the upper left). E(name, w, h, paint(p, frame), frames)
  // =====================================================================================
  const E = (name, w, h, fn, frames = 2, opts) => {
    for (let f = 0; f < frames; f++) { const p = Pt(w, h); const post = fn(p, f); p.outline(); if (post) post(p); p.def(frames > 1 ? name + f : name, opts); }
  };
  J.shmupE = E;
  // small cartoon eye looking left: white 3x3 with a 1x2 pupil on its left edge
  const eye = (p, x, y, pc = 'x', w = 'w') => { p.rect(x, y, 3, 3, w); p.rect(x, y + 1, 1, 2, pc); };
  const angry = (p, x, y, c = 'x', dir = 1) => { p.px(x, y, c); p.px(x + 1, y + dir * 0 , c); p.px(x + 2, y + dir, c); };

  // ---------------------------------------------------------------- 1 SKYWARD DASH
  E('sh1_gull', 20, 14, (p, f) => {
    p.poly([[14, 7], [19, 5], [19, 10], [14, 9]], 'jk'); p.px(19, 5, 'i');
    if (f === 1) { p.poly([[9, 9], [13, 13], [17, 13], [14, 8]], 'jkl'); p.rect(14, 13, 3, 1, 'i'); }
    p.ell(11, 8, 6.5, 3, 'jklw'); p.rect(7, 10, 8, 1, 'k');
    p.ell(5, 6, 3.6, 3.2, 'kllw');
    if (f === 0) { p.poly([[8, 7], [10, 2], [14, 0], [19, 1], [15, 3], [13, 7]], 'kllw'); p.rect(15, 1, 4, 1, 'i'); p.px(14, 0, 'j'); }
    p.rows(0, 6, ['.KJ', 'KJJ', '..J']); p.rect(4, 5, 1, 2, 'x'); p.px(5, 4, 'k');
  });
  E('sh1_puff', 16, 14, (p, f) => {
    const r = f ? 0.6 : 0;
    p.ell(5, 8, 4 + r, 4 + r, 'kXlw'); p.ell(10, 7, 5, 5, 'kXlw'); p.ell(7, 4, 3.6, 3.2, 'kXlw'); p.ell(12, 9, 3.4, 3.4, 'kXlw');
    p.rect(4, 6, 1, 2, 'x'); p.rect(8, 6, 1, 2, 'x'); p.px(4, 6, 'U'); p.px(8, 6, 'U');
    p.rect(3, 9, 2, 1, 'g'); p.rect(9, 9, 2, 1, 'g');
    if (f) { p.rect(5, 10, 3, 2, 'o'); p.px(6, 10, 'e'); } else p.rect(5, 10, 2, 1, 'o');
  });
  E('sh1_dart', 23, 12, (p, f) => {
    p.poly([[15, 5], [22, 3], [22, 9], [16, 8]], 'mn'); p.px(22, 6, 'p');
    p.ell(11, 7, 6.5, 3, 'mnpq'); p.rect(6, 9, 9, 1, 't'); p.rect(7, 10, 6, 1, 's');
    p.ell(5, 6, 3.6, 3.2, 'npqq'); p.rect(3, 7, 3, 2, 't');
    p.poly(f ? [[9, 6], [14, 2], [22, 2], [17, 4], [12, 7]] : [[9, 6], [13, 0], [21, 0], [16, 3], [12, 7]], 'mnpq'); p.rect(f ? 18 : 17, f ? 2 : 0, 4, 1, 'm');
    p.rows(0, 6, ['.KK', 'KJJ', '.J.']); p.px(4, 5, 'K'); p.px(3, 5, 'x'); p.rect(2, 4, 4, 1, 'm');
  });
  E('sh1_nimb', 22, 17, (p, f) => {
    p.ell(6, 9, 5.5, 4.5, '234k'); p.ell(14, 8, 7, 5.5, '234k'); p.ell(9, 5, 5, 4, '234k'); p.ell(17, 5, 3.5, 3, '234k');
    p.rect(2, 11, 18, 2, '3'); p.rect(3, 13, 16, 1, '2');
    p.rows(5, 6, ['xx..xx', '.Kx.Kx', '.KK.KK']); p.rows(6, 10, ['.xxx.', 'x...x']);
    const z = f ? [[9, 14], [11, 14], [10, 16]] : [[12, 14], [14, 14], [13, 16]];
    p.poly([[z[0][0], z[0][1]], [z[1][0], z[1][1]], [z[2][0], z[2][1]]], 'K');
    p.px(f ? 15 : 6, 15, 'W'); p.px(f ? 4 : 17, 15 - f, 'W');
  });
  E('sh1_gyro', 26, 24, (p, f) => {
    p.rect(12, 2, 2, 4, 'j');
    p.poly([[20, 9], [25, 6], [25, 15], [21, 16]], 'ABC');
    p.ell(13, 13, 9, 8, 'ijkl');
    p.rect(5, 16, 17, 2, 'B'); p.rect(5, 16, 17, 1, 'C');
    for (const x of [7, 11, 15, 19]) p.px(x, 10, 'i');
    p.ell(7, 12, 3.2, 3.2, 'ABCD'); p.px(6, 11, 'w'); p.px(7, 11, 'w');
    p.rect(0, 18, 6, 3, 'j'); p.rect(0, 18, 6, 1, 'k'); p.px(0, 19, 'x');
    p.rect(9, 21, 8, 2, 'i');
    if (f === 0) { p.rect(1, 1, 24, 1, 'k'); p.px(1, 1, 'l'); p.px(24, 1, 'l'); } else { p.rect(7, 1, 12, 1, 'l'); p.rect(4, 0, 4, 1, 'k'); p.rect(18, 0, 4, 1, 'k'); }
    p.rect(11, 0, 4, 2, 'j');
  });
  E('sh1_kite', 18, 22, (p, f) => {
    const tail = f ? [[9, 14], [11, 16], [10, 18], [12, 20]] : [[9, 14], [10, 16], [12, 18], [11, 20]];
    for (let i = 0; i < tail.length - 1; i++) p.line(tail[i][0], tail[i][1], tail[i + 1][0], tail[i + 1][1], 'n');
    p.rows(tail[1][0] - 1, tail[1][1], ['B.B', '.B.']); p.rows(tail[3][0] - 1, tail[3][1] - 1, ['K.K', '.K.']);
    p.poly([[8, 0], [8, 13], [1, 7]], 'BCD'); p.poly([[8, 0], [15, 7], [8, 13]], 'JKL');
    p.line(8, 1, 8, 12, 'n'); p.line(2, 7, 14, 7, 'n');
    p.rows(4, 5, ['xx.xx', 'wx.wx']); p.rows(5, 9, ['xxx']);
  });
  E('sh1_isle', 40, 22, (p) => {
    p.poly([[1, 6], [39, 6], [33, 13], [25, 21], [17, 20], [9, 15], [4, 11]], 'mnpq');
    p.poly([[9, 15], [17, 20], [25, 21], [21, 14]], '34');
    p.rect(1, 4, 38, 3, 'N'); p.rect(1, 4, 38, 1, 'O'); p.rect(3, 3, 6, 1, 'O'); p.rect(25, 3, 9, 1, 'O'); p.px(14, 3, 'P');
    for (const x of [5, 13, 22, 31]) p.rect(x, 9 + (x % 3), 5, 1, 'm');
    p.line(12, 17, 11, 21, 'n'); p.line(28, 15, 29, 19, 'n'); p.line(20, 20, 20, 21, 'n');
  }, 1, { ax: 20, ay: 11 });
  E('sh1_tur', 16, 14, (p, f) => {
    p.line(8, 8, 2 + f, 2 + f, 'i', 3); p.line(8, 7, 3 + f, 2 + f, 'k'); p.rect(2 + f, 2 + f, 2, 2, 'x');
    p.ell(8, 10, 6, 4.4, 'ijkl'); p.rect(2, 11, 13, 3, 'j'); p.rect(2, 13, 13, 1, 'i');
    p.rect(8, 8, 3, 2, f ? 'K' : 'B'); p.px(4, 12, 'i'); p.px(8, 12, 'i'); p.px(12, 12, 'i');
  }, 2);
  E('sh1_carry', 16, 23, (p, f) => {
    p.line(3, 11, 5, 17, 'n'); p.line(13, 11, 11, 17, 'n');
    p.ell(8, 7, 7, 7, 'ABCD'); p.ell(8, 7, 2.6, 7, 'jklw'); p.rect(7, 13, 3, 2, 'B');
    p.rect(3, 17, 11, 6, 'J'); p.rect(3, 17, 11, 1, 'K'); p.rect(7, 17, 3, 6, 'B'); p.rect(3, 19, 11, 1, 'B'); p.rect(7, 17, 1, 6, 'C');
    p.rows(5, 15 - f, ['B.B']);
  });
  E('sh1_mid', 48, 32, (p, f) => {
    p.ell(24, 10, 19, 9, 'abcd');
    for (const x of [12, 24, 36]) p.line(x, 17, x - 2, 21, 'm');
    p.ell(24, 10, 19, 2.2, 'ab'); p.rect(6, 10, 37, 1, 'a');
    p.rows(19, 4, ['.uuu.', 'uxuxu', 'uuuuu', '.u.u.']);
    p.poly([[1, 19], [8, 19], [10, 26], [5, 23]], 'npq');
    p.poly([[6, 20], [42, 20], [38, 29], [11, 29]], 'mnpq'); p.rect(6, 19, 36, 2, 'm'); p.rect(6, 19, 36, 1, 'p');
    for (const x of [14, 22, 30]) { p.rect(x, 23, 3, 3, 'x'); p.px(x + 1, 24, 'J'); }
    p.rect(42, 8, 3, 5, 'j');
    if (f === 0) { p.rect(45, 2, 1, 17, 'n'); p.rect(45, 2, 1, 2, 'q'); } else { p.rect(45, 6, 1, 9, 'q'); p.rect(46, 8, 1, 5, 'p'); }
    p.rect(22, 0, 1, 2, 'm'); p.rect(23, 0, 4, 2, 'B');
  });

  // ---------------------------------------------------------------- 2 DEEP DIVE
  E('sh2_fish', 17, 11, (p, f) => {
    p.poly(f ? [[12, 5], [16, 1], [16, 10]] : [[12, 5], [16, 2], [15, 9]], 'EF');
    p.poly([[5, 2], [9, 0], [11, 2]], 'EF');
    p.ell(7, 5, 6, 3.8, 'EFGH'); p.rect(3, 8, 7, 1, 'H');
    p.rect(9, 2, 1, 7, 'w'); p.rect(10, 2, 1, 7, 'o');
    eye(p, 2, 3); p.px(1, 7, 'o'); p.poly([[6, 7], [8, 10], [9, 7]], f ? 'EF' : 'F');
  });
  E('sh2_jelly', 14, 17, (p, f) => {
    for (let i = 0; i < 4; i++) { const x0 = 3 + i * 2.6; for (let y = 8; y < 16 - (i & 1); y++) p.px(x0 + Math.round(Math.sin(y * 0.7 + i + f * Math.PI) * 1), y, y % 3 ? 'f' : 'g'); }
    p.ell(7, 6, 6, 5.4, 'efgh'); p.rect(0, 8, 14, 1, '.'); p.rect(1, 7, 12, 1, 'e');
    p.rect(3, 2, 2, 2, 'h'); p.px(2, 4, 'h');
    p.rect(4, 5, 1, 2, 'x'); p.rect(8, 5, 1, 2, 'x'); p.px(6, 7, 'o');
  });
  E('sh2_urch', 20, 20, (p, f) => {
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + f * 0.13, L = 9 - (i % 2) - f; p.line(10, 10, Math.round(10 + Math.cos(a) * L), Math.round(10 + Math.sin(a) * L), i % 2 ? 'a' : 'b'); }
    p.ell(10, 10, 5.5, 5.5, 'abcd');
    p.rows(6, 8, ['x...x', 'wx.wx', 'ww.ww']); p.rect(8, 13, 4, 1, 'x');
  });
  E('sh2_squid', 14, 19, (p, f) => {
    for (let i = 0; i < 4; i++) { const x0 = 3 + i * 2.5; for (let y = 11; y < 18; y++) p.px(x0 + Math.round(Math.sin(y * 0.6 + i * 1.3 + f * 2) * 1.2), y, 'f'); }
    p.poly([[7, 0], [13, 6], [12, 11], [2, 11], [1, 6]], 'efgh');
    p.poly([[1, 2], [3, 5], [1, 6]], 'f'); p.poly([[13, 2], [11, 5], [13, 6]], 'e');
    eye(p, 2, 6); eye(p, 7, 6); p.rect(5, 4, 4, 1, 'h');
  });
  E('sh2_shark', 28, 13, (p, f) => {
    p.poly(f ? [[23, 6], [27, 1], [26, 6], [27, 11]] : [[23, 6], [27, 2], [26, 6], [26, 12]], 'jk');
    p.poly([[11, 4], [15, 0], [17, 4]], 'jk');
    p.poly([[0, 7], [5, 4], [18, 3], [24, 6], [18, 10], [5, 10]], 'ijkl');
    p.rect(3, 8, 15, 2, 'l'); p.rect(5, 10, 10, 1, 'k');
    p.poly([[12, 9], [15, 12], [16, 9]], 'j');
    p.rows(1, 7, ['xxxxxx', 'wxwxw.']); p.px(6, 5, 'w'); p.px(5, 5, 'x'); p.rect(4, 4, 3, 1, 'i');
    p.px(9, 5, 'i'); p.px(9, 7, 'i'); p.px(10, 6, 'i');
  });
  E('sh2_clam', 18, 12, (p, f) => {
    p.ell(9, 8, 8, 3.4, 'abcd'); p.rect(1, 9, 16, 3, 'b'); p.rect(1, 11, 16, 1, 'a');
    if (f) { p.poly([[2, 7], [4, 0], [14, 0], [16, 7]], 'abcd'); p.rect(3, 5, 12, 3, 'g'); p.ell(9, 6, 2.4, 2.2, 'klw'); p.px(8, 5, 'w'); for (const x of [5, 9, 13]) p.line(x, 1, x - (x - 9) * 0.2, 4, 'b'); }
    else { p.ell(9, 6, 8, 3.6, 'abcd'); for (const x of [4, 7, 11, 14]) p.line(9, 9, x, 3, 'b'); p.rect(2, 8, 14, 1, 'a'); }
    p.px(2, 10, 'h'); p.px(15, 10, 'h');
  });
  E('sh2_eel', 28, 11, (p, f) => {
    for (let i = 9; i >= 0; i--) { const x = 5 + i * 2.3, y = 5 + Math.sin(i * 0.8 + f * Math.PI) * 1.6; p.ell(x, y, 2.6, 2.6 - i * 0.1, 'MNOP'); }
    p.ell(4, 5, 4, 3.2, 'MNOP'); p.rect(0, 6, 4, 2, 'B'); p.rect(0, 6, 3, 1, 'o');
    p.px(3, 3, 'K'); p.px(2, 3, 'x');
    for (const i of [2, 4, 6, 8]) p.px(Math.round(5 + i * 2.3), Math.round(4 + Math.sin(i * 0.8 + f * Math.PI) * 1.6), 'K');
  });
  E('sh2_block', 18, 18, (p) => {
    p.rect(1, 1, 16, 16, 'R'); p.rect(1, 1, 16, 2, 'S'); p.rect(1, 1, 2, 16, 'S'); p.rect(15, 1, 2, 16, 'Q'); p.rect(1, 15, 16, 2, 'Q'); p.px(2, 2, 'T'); p.px(3, 2, 'T');
    p.line(5, 4, 8, 8, 'Q'); p.line(8, 8, 7, 13, 'Q'); p.line(8, 8, 12, 10, 'Q'); p.px(6, 5, 'S');
    p.ell(12, 5, 1.6, 1.2, 'rt'); p.ell(4, 12, 1.4, 1.2, 'rt');
  }, 1);
  E('sh2_carry', 22, 16, (p, f) => {
    p.poly(f ? [[7, 11], [3, 15], [8, 14]] : [[7, 11], [4, 15], [9, 13]], 'NO'); p.poly(f ? [[15, 11], [19, 15], [16, 12]] : [[15, 11], [20, 14], [16, 12]], 'MN');
    p.ell(12, 8, 8, 5.4, 'MNOP'); for (const x of [8, 12, 16]) { p.line(x, 4, x - 1, 11, 'M'); } p.rect(6, 10, 13, 1, 'M');
    p.ell(12, 4, 3, 2.6, 'IJKL'); p.px(11, 3, 'w');
    p.ell(3, 9, 3.2, 2.8, 'NOP'); p.rect(0, 10, 2, 1, 'M'); p.rect(2, 8, 1, 2, 'x'); p.px(3, 8, 'w');
  });
  E('sh2_mid', 40, 34, (p, f) => {
    for (const x of [10, 14, 18]) p.line(x, 26, x - 3 + f, 32, 'B');
    p.ell(25, 15, 14, 13, 'EFGH');
    for (let i = 0; i < 3; i++) p.ell(25 + i * 2, 15 - i, 10 - i * 3, 9 - i * 3, i % 2 ? 'EF' : 'FG');
    for (const [x, y] of [[16, 3], [24, 1], [32, 3], [37, 9]]) p.poly([[x - 2, y + 3], [x, y - 3], [x + 2, y + 3]], 'tu');
    p.ell(11, 22, 7, 6, 'ABCD');
    p.line(8, 17, 6, 10, 'B'); p.line(12, 17, 13, 10, 'B'); eye(p, 4, 8); eye(p, 12, 8);
    p.ell(5, 26, 5, 4, 'BCD'); if (f) { p.poly([[0, 22], [4, 25], [0, 27]], '.'); } else p.rect(0, 25, 3, 1, 'A');
    p.rect(8, 22, 4, 1, 'x');
  });
  // terrain decorations (anchored at their base)
  E('sh2_kelp', 10, 26, (p) => { for (let y = 2; y < 26; y++) { const x = Math.round(4 + Math.sin(y * 0.35) * 2); p.rect(x, y, 3, 1, 'N'); p.px(x, y, 'O'); if (y % 6 === 0) p.rect(x + 3, y - 1, 2, 2, 'O'); if (y % 6 === 3) p.rect(x - 2, y - 1, 2, 2, 'N'); } }, 1, { ax: 5, ay: 24 });
  E('sh2_coral', 18, 15, (p) => {
    const br = [[9, 14, 9, 7], [9, 9, 4, 4], [4, 4, 3, 1], [4, 4, 6, 2], [9, 7, 14, 3], [14, 3, 16, 1], [14, 3, 12, 0], [9, 7, 10, 2]];
    for (const [a, b, c, d] of br) p.line(a, b, c, d, 'f', 2); for (const [, , c, d] of br) p.px(c, d, 'h'); p.rect(7, 13, 5, 2, 'e');
  }, 1, { ax: 9, ay: 13 });
  E('sh2_coral2', 14, 11, (p) => { p.ell(7, 7, 6, 4, 'abcd'); for (let x = 2; x < 13; x += 3) p.line(x, 4, x + 1, 9, 'a'); for (let i = 0; i < 5; i++) p.line(3 + i * 2, 3, 2 + i * 2.2, 0, 'g'); }, 1, { ax: 7, ay: 9 });

  // ---------------------------------------------------------------- 3 MIDNIGHT FLIGHT
  E('sh3_bat', 18, 11, (p, f) => {
    if (f) { p.poly([[7, 4], [1, 6], [2, 10], [5, 8], [7, 7]], 'abc'); p.poly([[11, 4], [17, 6], [16, 10], [13, 8], [11, 7]], 'abc'); }
    else { p.poly([[7, 5], [0, 0], [1, 3], [3, 3], [4, 6], [7, 7]], 'abc'); p.poly([[11, 5], [18, 0], [17, 3], [15, 3], [14, 6], [11, 7]], 'abc'); }
    p.ell(9, 6, 3.4, 3.2, 'abcd'); p.px(7, 2, 'b'); p.px(11, 2, 'b');
    p.px(7, 5, 'K'); p.px(10, 5, 'K'); p.px(8, 8, 'w'); p.px(10, 8, 'w');
  });
  E('sh3_ghost', 16, 18, (p, f) => {
    p.ell(8, 7, 6.5, 6.5, 'kdlw'); p.rect(2, 7, 13, 6, 'l'); p.rect(12, 7, 3, 6, 'd');
    for (let x = 2; x < 15; x++) { const L = ((x + f * 2) % 4 < 2) ? 3 : 1; p.rect(x, 13, 1, L, x > 11 ? 'd' : 'l'); }
    p.rect(4, 6, 2, 3, 'x'); p.rect(8, 6, 2, 3, 'x'); p.px(4, 6, 'U'); p.px(8, 6, 'U'); p.rect(5, 10, 3, 2, 'x'); p.px(6, 11, 'f');
    p.rect(4, 3, 2, 1, 'w');
  });
  E('sh3_jack', 20, 15, (p, f) => {
    if (f) { p.poly([[3, 6], [0, 2], [1, 7]], 'ab'); p.poly([[17, 6], [20, 2], [19, 7]], 'ab'); } else { p.poly([[3, 7], [0, 10], [3, 10]], 'ab'); p.poly([[17, 7], [20, 10], [17, 10]], 'ab'); }
    p.ell(10, 8, 7, 5.8, 'EFGH'); for (const x of [7, 13]) p.line(x, 3, x, 13, 'E');
    p.rect(9, 0, 2, 3, 'N'); p.px(11, 1, 'O');
    p.poly([[5, 7], [7, 5], [8, 8]], 'K'); p.poly([[10, 7], [12, 5], [13, 8]], 'K'); p.px(6, 7, 'L');
    p.rows(5, 10, ['KKKKKKK', '.K.K.K.']);
  });
  E('sh3_witch', 22, 17, (p, f) => {
    p.poly([[14, 10], [21, 7 + f], [21, 15 - f], [14, 13]], 'IJK'); p.line(15, 11, 20, 9 + f, 'I'); p.line(15, 12, 20, 13, 'I');
    p.line(1, 12, 15, 11, 'n', 2); p.line(1, 11, 15, 10, 'q');
    p.poly([[7, 6], [13, 6], [15, 12], [6, 12]], 'abc'); p.poly([[12, 8], [16, 10 + f], [13, 12]], 'a');
    p.ell(7, 6, 3, 2.8, 'NOP'); p.px(3, 7, 'O'); p.px(4, 7, 'N'); p.px(5, 5, 'x'); p.px(6, 8, 'x');
    p.poly([[4, 4], [11, 4], [10, 2], [12, 0], [8, 1]], 'abc'); p.rect(4, 4, 8, 1, 'a'); p.rect(6, 3, 4, 1, 'K');
    p.rect(9, 7, 2, 3, 'D');
  });
  E('sh3_skull', 24, 20, (p, f) => {
    for (let i = 0; i < 4; i++) p.poly([[12, 3 + i * 4], [23 - (i + f) % 2 * 3, 1 + i * 5], [14, 6 + i * 4]], i % 2 ? 'VW' : 'WX');
    p.ell(9, 8, 8, 7.4, 'rstu'); p.rect(4, 13, 10, 4, 's'); p.rect(4, 13, 10, 1, 't');
    for (let x = 5; x < 14; x += 2) p.rect(x, 15, 1, 2, 'r');
    p.ell(5, 8, 2.4, 2.4, 'x'); p.ell(11, 8, 2.4, 2.4, 'x'); p.px(5, 8, f ? 'C' : 'B'); p.px(11, 8, f ? 'C' : 'B');
    p.poly([[8, 11], [9, 9], [10, 11]], 'x'); p.rect(5, 2, 4, 1, 'u');
  });
  E('sh3_crow', 18, 11, (p, f) => {
    p.poly([[12, 5], [17, 3], [17, 8], [12, 7]], '12');
    if (f) p.poly([[7, 6], [11, 10], [15, 10], [12, 6]], '123');
    p.ell(9, 6, 5, 2.6, '1234'); p.ell(4, 5, 3, 2.6, '234');
    if (!f) { p.poly([[7, 5], [10, 0], [16, 0], [12, 6]], '234'); p.rect(12, 0, 4, 1, '1'); } else p.rect(12, 10, 3, 1, '1');
    p.rows(0, 5, ['JJ', '.I']); p.px(3, 4, 'C');
  });
  E('sh3_tower', 18, 52, (p) => {
    p.rect(2, 7, 14, 45, '3'); p.rect(2, 7, 4, 45, '4'); p.rect(13, 7, 3, 45, '2');
    for (let y = 10; y < 52; y += 6) { p.rect(2, y, 14, 1, '2'); const o = (y / 6) % 2 ? 5 : 9; p.rect(o, y - 5, 1, 5, '2'); }
    p.rect(1, 3, 16, 4, '3'); p.rect(1, 3, 16, 1, '4'); for (const x of [1, 6, 11]) p.rect(x, 0, 3, 3, '3');
    p.rect(7, 18, 4, 6, 'x'); p.rect(8, 19, 2, 5, 'K'); p.px(8, 19, 'L'); p.rect(7, 36, 4, 5, 'x'); p.rect(8, 37, 2, 4, 'J');
    for (let y = 26; y < 50; y += 3) p.px(2 + Math.round(Math.sin(y) * 1.5) + 1, y, 'M'); p.rect(3, 30, 2, 2, 'N');
  }, 1, { ax: 9, ay: 26 });
  E('sh3_garg', 16, 14, (p, f) => {
    p.poly([[9, 4], [15, f ? 0 : 2], [14, 8], [10, 9]], '234');
    p.ell(8, 9, 5, 4, '234k'); p.ell(5, 5, 3.4, 3, '234k');
    p.poly([[3, 2], [2, 0], [5, 2]], '4'); p.poly([[6, 2], [7, 0], [8, 3]], '4');
    p.px(3, 5, f ? 'C' : 'B'); p.px(5, 5, f ? 'C' : 'B'); p.rect(2, 7, 3, 1, 'x'); p.px(2, 8, 'w');
    p.rect(4, 12, 3, 2, '2'); p.rect(10, 12, 3, 2, '2');
  });
  E('sh3_carry', 18, 22, (p, f) => {
    p.ell(8, 7, 6, 6, 'kdlw'); p.rect(2, 7, 12, 5, 'l'); for (let x = 2; x < 14; x++) p.rect(x, 12, 1, (x + f) % 3 ? 2 : 1, 'l');
    p.rect(4, 6, 2, 2, 'x'); p.rect(8, 6, 2, 2, 'x'); p.rect(6, 9, 2, 1, 'x');
    p.line(12, 9, 13, 14, 'l'); p.ell(13, 18, 4, 3.4, 'EFGH'); p.rect(10, 15, 7, 1, 'E'); p.px(12, 17, 'x'); p.px(14, 17, 'x'); p.rect(12, 19, 3, 1, 'x');
    p.px(11, 14, 'f'); p.px(13, 14, 'K'); p.px(15, 14, 'O');
  });
  E('sh3_mid', 38, 38, (p, f) => {
    for (let i = 0; i < 5; i++) p.poly([[8 + i * 5, 36], [10 + i * 5, 29 - ((i + f) % 2) * 3], [12 + i * 5, 36]], 'NOP');
    p.line(10, 28, 7, 35, 'x', 2); p.line(28, 28, 31, 35, 'x', 2);
    p.ell(19, 21, 15, 11, '1234'); p.rect(3, 9, 32, 4, '3'); p.rect(3, 9, 32, 1, '4'); p.rect(5, 12, 28, 1, '2');
    p.ell(19, 10, 13, 2.4, 'MNOP'); p.ell(12 + f * 8, 7, 3, 2.6, 'NOP'); p.ell(25 - f * 6, 6, 2, 1.8, 'OP'); p.px(18, 5 - f, 'P');
    p.rows(9, 17, ['xxx....xxx', '.CCx..xCC.', '.CDC..CDC.']); p.rows(11, 23, ['x......x', '.xxxxxx.', '.w.ww.w.']);
    p.rect(5, 20, 2, 4, '4');
  });

  // ---------------------------------------------------------------- 4 ASTEROID RUN
  E('sh4_ufo', 20, 11, (p, f) => {
    p.ell(10, 4, 4.4, 3.6, 'VWX7'); p.ell(10, 5, 2, 2, 'NO'); p.px(9, 4, 'x');
    p.ell(10, 7, 9, 2.8, 'ijkl'); p.rect(2, 8, 17, 1, 'i');
    for (let i = 0; i < 4; i++) p.px(4 + i * 4, 8, (i + f) % 2 ? 'K' : 'C');
  });
  E('sh4_drone', 14, 14, (p, f) => {
    p.line(9, 3, 11, 0, 'j'); p.px(11, 0, f ? 'C' : 'K');
    p.poly([[10, 6], [13, 4], [13, 10], [10, 9]], 'ij');
    p.ell(7, 7, 5, 5, 'ijkl'); p.ell(5, 7, 2.4, 2.4, 'ABCD'); p.px(4, 6, 'w'); p.rect(3 + f, 7, 1, 1, 'x');
  });
  const rock = (name, w, h, seed, crat) => E(name, w, h, (p) => {
    const R = J.rng(seed); const cx = w / 2, cy = h / 2;
    for (let i = 0; i < 5; i++) p.ell(cx + (R() - 0.5) * w * 0.35, cy + (R() - 0.5) * h * 0.3, w * (0.26 + R() * 0.1), h * (0.26 + R() * 0.1), 'mrst');
    for (let i = 0; i < crat; i++) { const x = cx + (R() - 0.5) * w * 0.5, y = cy + (R() - 0.5) * h * 0.5, r = 1 + R() * w * 0.08; p.ell(x, y, r, r * 0.8, 'mr', 0.5, 0.8); }
  }, 1);
  rock('sh4_rockL', 28, 26, 7, 4); rock('sh4_rockM', 16, 15, 9, 2); rock('sh4_rockS', 9, 9, 3, 0);
  E('sh4_seek', 22, 9, (p, f) => {
    p.poly([[17, 4], [21, 0 + f], [21, 8 - f]], f ? 'KL' : 'FK');
    p.poly([[13, 1], [17, 1], [17, 7], [13, 7]], 'B'); p.ell(10, 4, 7.6, 2.6, 'jklw'); p.poly([[0, 4], [4, 1], [4, 7]], 'BCD');
    p.rect(8, 3, 2, 2, 'C'); p.px(8, 3, 'D');
  });
  E('sh4_gun', 24, 15, (p, f) => {
    p.poly([[20, 5], [23, 3], [23, 11], [20, 9]], f ? '67' : '56');
    p.poly([[1, 7], [8, 2], [20, 2], [21, 12], [8, 12]], 'abcd'); p.rect(3, 8, 17, 1, 'a');
    p.rect(0, 9, 7, 2, 'j'); p.rect(0, 9, 7, 1, 'k'); p.px(0, 10, 'x');
    p.ell(11, 5, 3, 2.4, 'MNOP'); p.px(10, 4, 'w'); p.rect(14, 12, 4, 2, 'a');
  });
  E('sh4_orb', 24, 24, (p, f) => {
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; p.line(12, 12, Math.round(12 + Math.cos(a) * 11), Math.round(12 + Math.sin(a) * 11), 'j', 2); }
    p.ell(12, 12, 9.5, 9.5, 'ijkl'); p.line(3, 12, 21, 12, 'i'); p.line(12, 3, 12, 21, 'i');
    p.ell(12, 12, 4.4, 4.4, 'ABCD'); p.rect(10 + f, 11, 2, 2, 'x'); p.px(10, 10, 'w');
  });
  E('sh4_comet', 22, 12, (p, f) => {
    p.poly([[5, 2], [21, 4 + f], [21, 7 - f], [5, 10]], 'VW'); p.poly([[5, 4], [17, 5], [17, 7], [5, 8]], 'X7');
    p.ell(5, 6, 4.4, 4.4, 'WX7w'); p.px(3, 5, 'x'); p.px(6, 5, 'x'); p.rect(3, 8, 3, 1, 'U');
    if (f) p.px(14, 2, 'w'); else p.px(16, 10, 'w');
  });
  E('sh4_pylon', 14, 18, (p, f) => {
    p.rect(1, 0, 12, 4, 'j'); p.rect(1, 3, 12, 1, 'i'); p.rect(1, 0, 12, 1, 'k'); p.rect(4, 4, 6, 8, 'j'); p.rect(4, 4, 2, 8, 'k'); p.rect(9, 4, 1, 8, 'i');
    p.ell(7, 13, 4, 3.6, 'efgh'); p.ell(7, 14, 2, 2, f ? 'hw' : 'gh'); p.px(2, 2, 'K'); p.px(11, 2, f ? 'C' : 'K');
  });
  E('sh4_block', 18, 18, (p) => {
    p.rect(1, 1, 16, 16, 'j'); p.rect(1, 1, 16, 1, 'l'); p.rect(1, 1, 1, 16, 'k'); p.rect(16, 1, 1, 16, 'i'); p.rect(1, 16, 16, 1, 'i');
    for (let x = 2; x < 16; x++) p.px(x, 7 + ((x >> 1) % 2), (x >> 1) % 2 ? 'K' : 'x'); p.rect(2, 7, 14, 2, 'K'); for (let x = 2; x < 16; x += 4) p.rect(x, 7, 2, 2, 'x');
    for (const [x, y] of [[3, 3], [14, 3], [3, 13], [14, 13]]) p.px(x, y, 'l');
    p.line(9, 10, 12, 14, 'i'); p.line(9, 10, 6, 13, 'i');
  }, 1);
  E('sh4_carry', 20, 16, (p, f) => {
    p.poly([[15, 6], [19, 5 + f], [19, 11 - f], [15, 10]], 'FK');
    p.ell(9, 8, 8, 6.4, 'ijkl'); p.rect(2, 8, 15, 1, 'i');
    p.poly([[9, 3], [10, 6], [13, 6], [10.5, 8], [11.5, 11], [9, 9], [6.5, 11], [7.5, 8], [5, 6], [8, 6]], 'K'); p.px(9, 5, 'L');
  });
  E('sh4_mid', 48, 28, (p, f) => {
    p.poly([[40, 8], [47, 6], [47, 20], [40, 18]], f ? '67' : '56');
    p.poly([[2, 14], [12, 5], [40, 4], [42, 22], [12, 23]], 'abcd'); p.rect(8, 14, 32, 1, 'a'); p.rect(12, 18, 28, 1, 'a');
    p.poly([[14, 5], [22, 0], [32, 0], [34, 5]], 'abc'); p.ell(24, 3, 4, 2, 'MNOP');
    for (let x = 16; x < 38; x += 6) p.rect(x, 10, 3, 2, (x / 6) % 2 ? 'O' : 'P');
    p.rect(0, 9, 10, 2, 'j'); p.rect(0, 17, 10, 2, 'j'); p.rect(0, 9, 10, 1, 'k'); p.rect(0, 17, 10, 1, 'k');
    p.line(30, 0, 34, -4, 'j'); p.rect(26, 23, 8, 3, 'a');
  });

  // ---------------------------------------------------------------- 5 STORM THE DOMINION
  E('sh5_imp', 16, 15, (p, f) => {
    if (f) { p.poly([[9, 6], [15, 1], [14, 7]], 'ab'); } else { p.poly([[9, 7], [15, 10], [13, 5]], 'ab'); }
    p.poly([[10, 10], [14, 13], [12, 10]], 'B');
    p.ell(7, 8, 5, 5, 'ABCD'); p.poly([[3, 4], [2, 0], [5, 3]], 'tu'); p.poly([[8, 3], [10, 0], [10, 4]], 'tu');
    p.px(4, 7, 'K'); p.px(7, 7, 'K'); p.px(4, 6, 'x'); p.px(7, 6, 'x'); p.rows(3, 10, ['xxxx', '.w.w']);
  });
  E('sh5_wisp', 12, 16, (p, f) => {
    p.poly([[6, 15], [1, 10], [2, 6], [4 + f, 0], [6, 5], [9 - f, 1], [11, 8], [10, 12]], 'EFGH'); p.ell(6, 10, 3, 3.4, 'KL'); p.px(5, 9, 'w');
    p.px(4, 9, 'x'); p.px(7, 9, 'x');
  });
  E('sh5_blob', 16, 16, (p, f) => {
    const sy = f ? 0.85 : 1.1, sx = f ? 1.1 : 0.9;
    p.ell(8, 9, 6.5 * sx, 6 * sy, '890L'); p.px(8, Math.round(9 - 6 * sy) - 1, '9'); p.px(8, Math.round(9 - 6 * sy) - 2, '0');
    p.rect(4, 8, 2, 3, 'w'); p.rect(9, 8, 2, 3, 'w'); p.rect(4, 9, 1, 2, 'x'); p.rect(9, 9, 1, 2, 'x'); p.rect(6, 12, 3, 1, '8');
  });
  E('sh5_vult', 26, 16, (p, f) => {
    p.poly([[18, 7], [25, 6], [25, 10], [18, 10]], 'rs'); for (let x = 19; x < 25; x += 2) p.px(x, 9, 'x');
    if (f) p.poly([[9, 8], [14, 15], [20, 15], [16, 8]], 'ars'); else p.poly([[9, 7], [12, 0], [22, 0], [16, 7]], 'arst');
    if (!f) for (let x = 13; x < 22; x += 3) p.line(x, 1, x - 2, 6, 'a'); else for (let x = 14; x < 20; x += 3) p.line(x, 14, x - 2, 9, 'a');
    p.ell(12, 8, 6, 3, 'rstu'); for (let x = 9; x < 17; x += 2) p.rect(x, 7, 1, 3, 'r');
    p.ell(5, 6, 3.4, 3, 'stu'); p.poly([[0, 7], [3, 5], [3, 9]], 'r'); p.px(0, 8, 'r');
    p.px(5, 5, 'x'); p.px(4, 5, 'C');
  });
  E('sh5_garg', 24, 20, (p, f) => {
    p.poly(f ? [[10, 7], [22, 0], [23, 6], [19, 9]] : [[10, 8], [23, 14], [21, 9], [16, 7]], '123'); if (!f) p.line(12, 8, 22, 2, '3'); else p.line(12, 8, 22, 13, '2');
    p.ell(11, 12, 6, 6, '1234'); p.line(8, 8, 14, 16, '9'); p.px(11, 12, '0');
    p.ell(6, 7, 4, 3.6, '1234'); p.poly([[3, 4], [1, 0], [5, 3]], 'st'); p.poly([[7, 3], [9, 0], [9, 4]], 'st');
    p.px(4, 7, '0'); p.px(7, 7, '0'); p.rows(2, 9, ['xxxx', 'w.w.']);
    p.rect(7, 17, 3, 3, '2'); p.rect(13, 17, 3, 3, '2'); p.px(7, 19, 'u'); p.px(13, 19, 'u');
  });
  E('sh5_tur', 16, 14, (p, f) => {
    p.poly([[1, 13], [3, 7], [13, 7], [15, 13]], 'mnp');
    p.ell(8, 6, 5, 4.6, 'rstu'); p.rect(4, 9, 8, 3, 's');
    p.rect(1, 6, 4, 3, 'x'); p.rect(0, 6, 2, 3, 'r');
    p.px(6, 5, f ? '0' : '9'); p.px(10, 5, f ? '0' : '9'); p.rect(5, 4, 2, 1, 'x'); p.rect(9, 4, 2, 1, 'x');
    for (let x = 5; x < 12; x += 2) p.px(x, 10, 'r');
  });
  E('sh5_golem', 28, 28, (p, f) => {
    p.ell(14, 14, 12, 11.5, '1234'); p.ell(8, 21, 5, 4, '123');
    const c = f ? '0' : '9';
    p.line(14, 3, 11, 10, c); p.line(11, 10, 15, 15, c); p.line(21, 6, 19, 12, c); p.line(5, 15, 9, 18, c); p.line(22, 19, 18, 23, c);
    p.rows(5, 9, ['xxxx..xxxx', '.00x...00x', '.0Lx...0Lx']);
    p.rows(6, 17, ['xxxxxxxx', 'x9.9.9.x', 'xxxxxxxx']);
  });
  E('sh5_bat', 18, 11, (p, f) => {
    if (f) { p.poly([[7, 4], [1, 6], [2, 10], [5, 8], [7, 7]], 'EFG'); p.poly([[11, 4], [17, 6], [16, 10], [13, 8], [11, 7]], 'EFG'); }
    else { p.poly([[7, 5], [0, 0], [1, 3], [3, 3], [4, 6], [7, 7]], 'EFG'); p.poly([[11, 5], [18, 0], [17, 3], [15, 3], [14, 6], [11, 7]], 'EFG'); }
    p.ell(9, 6, 3.4, 3.2, '890L'); p.px(7, 2, '8'); p.px(11, 2, '8'); p.px(7, 5, 'x'); p.px(10, 5, 'x');
  });
  E('sh5_block', 18, 18, (p) => {
    p.rect(1, 1, 16, 16, '2'); p.rect(1, 1, 16, 2, '3'); p.rect(1, 1, 2, 16, '3'); p.rect(15, 1, 2, 16, '1'); p.rect(1, 15, 16, 2, '1'); p.px(2, 2, '4');
    p.line(4, 5, 8, 9, '9'); p.line(8, 9, 7, 14, '9'); p.line(8, 9, 13, 8, '9'); p.px(8, 9, '0'); p.px(5, 6, '0');
  }, 1);
  E('sh5_carry', 20, 20, (p, f) => {
    if (f) { p.poly([[7, 4], [0, 1], [2, 7]], 'ab'); p.poly([[13, 4], [20, 1], [18, 7]], 'ab'); } else { p.poly([[7, 5], [0, 8], [3, 3]], 'ab'); p.poly([[13, 5], [20, 8], [17, 3]], 'ab'); }
    p.ell(10, 5, 3.6, 3.4, 'abcd'); p.px(9, 4, 'K'); p.px(11, 4, 'K'); p.line(8, 8, 6, 11, 'a'); p.line(12, 8, 14, 11, 'a');
    p.rect(4, 11, 12, 8, 'n'); p.rect(4, 11, 12, 3, 'p'); p.rect(4, 11, 12, 1, 'q'); p.rect(4, 14, 12, 1, 'J'); p.rect(9, 13, 2, 3, 'K'); p.rect(5, 11, 1, 8, 'J'); p.rect(14, 11, 1, 8, 'J');
  });
  E('sh5_mid', 46, 32, (p, f) => {
    p.poly([[30, 16], [45, 14 + f], [45, 17 + f]], '12');
    p.poly(f ? [[6, 15], [20, 2], [34, 10], [36, 16]] : [[6, 15], [22, 0], [34, 8], [36, 16]], '1234');
    p.poly(f ? [[6, 17], [20, 31], [34, 22], [36, 17]] : [[6, 17], [22, 29], [34, 24], [36, 17]], '1234');
    p.ell(18, 16, 14, 6, '1234'); p.ell(6, 16, 5, 4.4, '234');
    p.line(10, 15, 30, 15, '9'); p.line(14, 12, 24, f ? 4 : 3, '9'); p.line(14, 20, 24, f ? 28 : 27, '9'); p.px(20, 15, '0'); p.px(26, 15, '0');
    p.rows(2, 13, ['0x', '0L']); p.rows(2, 17, ['0x', '0L']); p.rect(0, 15, 3, 2, 'x');
  });
  // ember spikes / bone ribs along the lava terrain
  E('sh5_spike', 10, 18, (p) => { p.poly([[5, 0], [9, 17], [1, 17]], '1234'); p.line(5, 4, 4, 15, '9'); p.px(5, 1, 's'); }, 1, { ax: 5, ay: 16 });
  E('sh5_bone', 18, 12, (p) => { for (let i = 0; i < 4; i++) p.line(3 + i * 4, 11, 1 + i * 4 + (i > 1 ? 4 : 0), 2 + i % 2, 't', 2); p.rect(1, 9, 16, 2, 's'); p.ell(3, 2, 1.6, 1.6, 'tu'); }, 1, { ax: 9, ay: 10 });

  // =====================================================================================
  // BOSSES (multi-part; weak points use the cyan glow family 5/6/7 so the shc_y/shc_r variants recolour them)
  // =====================================================================================
  // ---- 1: CAPTAIN THUNDERHEAD (storm-cloud zeppelin) ----
  E('sb1_hull', 104, 36, (p) => {
    p.poly([[84, 9], [100, 1], [103, 2], [101, 14], [88, 15]], 'ABCD'); p.poly([[84, 27], [100, 35], [103, 34], [101, 22], [88, 21]], 'ABC');
    p.ell(50, 18, 49, 15, 'ijkl');
    for (let x = 14; x < 96; x += 10) { for (let y = 4; y < 33; y++) { const u = (x - 50) / 50, v = (y - 18) / 15.4; if (u * u + v * v < 0.96) p.px(x, y, 'j'); } }
    p.rect(3, 17, 94, 3, 'B'); p.rect(3, 17, 94, 1, 'C'); p.rect(3, 19, 94, 1, 'A');
    p.rect(12, 7, 70, 1, 'l'); p.rect(20, 6, 40, 1, 'w');
    for (let x = 30; x < 80; x += 9) { p.rect(x, 25, 4, 3, 'x'); p.rect(x + 1, 26, 2, 2, 'K'); }
    p.poly([[88, 16], [103, 16], [103, 20], [88, 20]], 'BC');
  }, 1, { ax: 52, ay: 18 });
  for (let f = 0; f < 2; f++) E('sb1_cloud' + f, 90, 28, (p) => {
    const R = J.rng(5 + f), bl = [];
    for (let i = 0; i < 9; i++) bl.push([8 + i * 9.4 + R() * 3, 15 - Math.sin(i / 8 * Math.PI) * 6 + R() * 3, 7 + R() * 4 + Math.sin(i / 8 * Math.PI) * 3]);
    for (const b of bl) p.ell(b[0], b[1] + 2, b[2], b[2] * 0.85, '2');
    for (const b of bl) p.ell(b[0], b[1], b[2], b[2] * 0.8, '234k');
    p.rect(2, 22, 86, 5, '3'); p.rect(2, 25, 86, 2, '2');
    for (let i = 0; i < 5; i++) p.px(10 + i * 17 + f * 4, 20, 'k');
  }, 1, { ax: 45, ay: 14 });
  const face = (p, mode) => {
    // brows, eyes, red nose, handlebar moustache
    p.poly([[1, 5], [11, 8], [11, 10], [1, 8]], '1'); p.poly([[14, 8], [24, 4], [24, 7], [14, 10]], '1');
    for (const ex of [3, 15]) { p.rect(ex, 10, 6, 5, 'w'); p.rect(ex, 11, 3, 3, mode === 2 ? 'C' : 'K'); p.rect(ex, 12, 2, 1, 'x'); p.rect(ex + 3, 10, 3, 1, 'l'); }
    p.ell(12, 17, 3.4, 3, 'BCD'); p.px(11, 16, 'h');
    p.poly([[2, 23], [6, 20], [12, 21], [18, 20], [23, 23], [24, 20], [21, 18], [12, 19], [3, 18], [0, 20]], 'kllw');
    p.px(0, 21, 'l'); p.px(24, 21, 'l');
    if (mode === 1) { p.ell(12, 25, 3, 2.6, 'x'); p.ell(12, 25, 1.6, 1.4, 'A'); p.ell(4, 22, 3, 2.6, 'fg'); p.ell(20, 22, 3, 2.6, 'fg'); }
    else if (mode === 2) { p.rect(6, 23, 13, 3, 'x'); for (let x = 7; x < 18; x += 2) p.rect(x, 23, 1, 2, 'w'); }
    else { p.rect(8, 24, 9, 1, 'x'); p.px(7, 23, 'x'); p.px(17, 23, 'x'); }
  };
  for (let m = 0; m < 3; m++) E('sb1_face' + m, 26, 28, (p) => face(p, m), 1, { ax: 13, ay: 14 });
  E('sb1_hat', 34, 20, (p) => {
    p.poly([[4, 3], [26, 1], [31, 6], [30, 11], [3, 11]], 'ltww'); p.rect(3, 9, 28, 1, 's');
    p.rect(3, 11, 28, 4, 'U'); p.rect(3, 11, 28, 1, 'V');
    p.poly([[0, 15], [20, 15], [16, 18], [1, 18]], '12'); p.rect(20, 15, 12, 1, '2');
    p.rows(14, 4, ['..K..', '.KKK.', '..K..', 'K.K.K', '.KKK.']); p.px(15, 4, 'L');
  }, 1, { ax: 17, ay: 12 });
  E('sb1_gond', 46, 20, (p) => {
    p.poly([[18, 2], [44, 2], [42, 16], [22, 16]], 'mnpq'); p.rect(18, 2, 26, 2, 'm'); p.rect(18, 2, 26, 1, 'q');
    for (let x = 24; x < 42; x += 6) { p.rect(x, 6, 4, 4, 'x'); p.rect(x + 1, 7, 2, 2, 'K'); p.px(x + 1, 7, 'L'); }
    p.rect(1, 1, 18, 2, 'i'); p.rect(1, 17, 18, 2, 'i'); p.rect(1, 1, 18, 1, 'k');
    for (const x of [1, 9, 17]) p.rect(x, 1, 2, 18, 'j'); p.px(1, 1, 'l'); p.px(9, 1, 'l');
    p.rect(22, 16, 20, 2, 'm'); p.rect(28, 18, 8, 2, 'n');
  }, 1, { ax: 23, ay: 10 });
  for (let f = 0; f < 2; f++) E('sb1_core' + f, 16, 16, (p) => {
    p.ell(8, 8, 6.6, 6.6, '5677'); p.ell(8, 8, 3.4, 3.4, '7w');
    p.poly([[9, 2], [5, 9], [8, 9], [6, 14], [11, 6], [8, 6]], f ? 'w' : 'K');
  }, 1, { ax: 8, ay: 8 });
  for (let f = 0; f < 2; f++) E('sb1_puff' + f, 16, 15, (p) => {
    p.ell(5, 9, 4.6 + f * 0.4, 4.4, '4klw'); p.ell(10, 8, 5.4, 5.4, '4klw'); p.ell(7, 4.5, 4, 3.6, '4klw'); p.rect(2, 11, 12, 2, 'k'); p.rect(3, 13, 10, 1, '4');
    p.rect(4, 7, 2, 2, 'x'); p.rect(9, 7, 2, 2, 'x'); p.px(3, 6, 'x'); p.px(11, 6, 'x'); p.rect(5, 11, 5, 1, 'x');
  }, 1, { ax: 8, ay: 8 });
  for (let f = 0; f < 2; f++) E('sb1_eng' + f, 12, 26, (p) => {
    if (f === 0) { p.rect(8, 1, 2, 24, 'n'); p.rect(8, 1, 2, 3, 'q'); p.rect(8, 22, 2, 3, 'p'); } else { p.rect(8, 7, 2, 12, 'q'); p.rect(9, 4, 1, 18, 'p'); }
    p.ell(4, 13, 3.4, 3.4, 'ijkl'); p.px(3, 12, 'w');
  }, 1, { ax: 2, ay: 13 });
  for (let f = 0; f < 3; f++) E(f < 2 ? 'sb1_gun' + f : 'sb1_gunX', 22, 18, (p) => {
    p.rect(11, 0, 2, 4, 'i');
    if (f === 2) { p.line(7, 11, 1, 15, '2', 3); p.ell(12, 9, 7, 5.4, '123'); p.px(10, 8, '9'); p.px(14, 11, '9'); return; }
    p.rect(1, 9, 9, 4, 'j'); p.rect(1, 9, 9, 1, 'l'); p.rect(0, 9, 2, 4, 'i'); p.rect(0, 10, 1, 2, f ? 'K' : 'x');
    p.ell(12, 9, 7.4, 5.8, 'ijkl'); p.rect(5, 9, 15, 1, 'J'); p.rect(5, 10, 15, 1, 'I');
    p.ell(16, 8, 2.4, 2.4, '234'); p.px(15, 7, 'K');
    p.poly([[18, 6], [21, 3], [21, 14], [18, 12]], 'ABC');
  }, 1, { ax: 11, ay: 9 });

  // ---- 2: GLIMMERJAW (anglerfish) ----
  for (let f = 0; f < 2; f++) E('sb2_body' + f, 108, 72, (p) => {
    p.poly([[92, 34], [107, 16], [104, 36], [107, 56]], 'abc'); for (let i = 0; i < 4; i++) p.line(94, 34, 105, 20 + i * 11, 'a');
    p.ell(58, 36, 40, 26, 'abcd');
    p.ell(40, 34, 30, 24, 'abcd');
    p.poly([[46, 50], [62, 50], [70, 64], [52, 60]], 'abc'); p.line(48, 52, 62, 62, 'a');
    p.ell(54, 46, 30, 12, 'stu', -0.3, -0.9); p.rect(26, 50, 50, 1, 's');
    for (let x = 52; x < 96; x += 7) p.px(x, 26 + ((x / 7) % 2) * 3, 'K');
    if (f === 0) {
      p.poly([[6, 38], [28, 40], [46, 44], [34, 52], [10, 50], [3, 44]], 'abcd');
      p.poly([[3, 40], [44, 42], [44, 44], [3, 44]], 'x');
      for (let x = 6; x < 42; x += 5) { p.poly([[x, 41], [x + 2, 36], [x + 3, 41]], 'tu'); p.poly([[x + 2, 44], [x + 3, 48], [x + 5, 44]], 'tu'); }
    } else {
      p.poly([[1, 24], [30, 34], [46, 44], [30, 54], [1, 66], [6, 46]], 'x');
      p.poly([[10, 46], [36, 46], [30, 54], [12, 60]], 'e'); p.ell(22, 50, 6, 3, 'ef');
      for (let i = 0; i < 6; i++) { const x = 3 + i * 5; p.poly([[x, 26 + i * 1.7], [x + 2, 32 + i * 1.5], [x + 4, 27 + i * 1.7]], 'tu'); }
      for (let i = 0; i < 6; i++) { const x = 3 + i * 5; p.poly([[x, 64 - i * 2], [x + 2, 58 - i * 2], [x + 4, 63 - i * 2]], 'tu'); }
      p.ell(18, 46, 8, 4, '9', 0, 0); p.ell(18, 46, 4, 2, '0', 0, 0);
    }
    p.ell(38, 22, 5, 5, 'IJK'); p.ell(38, 22, 3.6, 3.6, 'w'); p.rect(36, 21, 2, 3, 'x'); p.px(39, 20, 'L');
    p.poly([[30, 16], [44, 14], [46, 17], [32, 19]], 'a');
    p.poly([[60, 34], [74, 28], [80, 40], [68, 42]], 'bcd'); p.line(62, 35, 78, 33, 'b'); p.line(62, 37, 78, 39, 'b');
  }, 1, { ax: 52, ay: 35 });
  for (let f = 0; f < 2; f++) E('sb2_lure' + f, 16, 16, (p) => {
    p.ell(8, 8, 5.4, 5.4, '5677'); p.ell(7, 7, 2.6, 2.6, '7w');
    if (f) { p.px(8, 0, '6'); p.px(8, 15, '6'); p.px(0, 8, '6'); p.px(15, 8, '6'); }
  }, 1, { ax: 8, ay: 8 });
  E('sb2_fin', 24, 18, (p) => {
    for (let i = 0; i < 4; i++) p.poly([[4 + i * 5, 14], [1 + i * 5, 1 + (i % 2) * 3], [7 + i * 5, 13]], 'abcd');
    p.ell(12, 13, 8, 4.6, 'abcd'); p.ell(10, 12, 4, 3, 'efgh'); p.px(9, 11, 'w');
  }, 1, { ax: 12, ay: 11 });
  E('sb2_stub', 14, 7, (p) => { p.poly([[1, 6], [3, 1], [6, 4], [9, 0], [12, 6]], 'ab'); }, 1, { ax: 7, ay: 4 });

  // ---- 3: COUNT BATULA ----
  for (let f = 0; f < 2; f++) E('sb3_body' + f, 42, 54, (p) => {
    p.poly([[4, 18], [21, 26], [38, 18], [34, 32], [21, 30], [8, 32]], 'AB'); p.poly([[6, 18], [21, 26], [36, 18], [32, 30], [21, 28], [10, 30]], 'BC');
    p.poly([[11, 28], [31, 28], [33, 48], [9, 48]], '1234'); p.poly([[17, 28], [25, 28], [23, 44], [19, 44]], 'ltw'); p.rect(20, 29, 2, 3, 'B');
    p.rect(11, 48, 4, 5, '2'); p.rect(27, 48, 4, 5, '2'); p.px(10, 52, 'u'); p.px(14, 52, 'u'); p.px(26, 52, 'u'); p.px(31, 52, 'u');
    p.poly([[9, 2], [13, 12], [6, 13]], 'abc'); p.poly([[33, 2], [29, 12], [36, 13]], 'abc'); p.poly([[10, 6], [12, 12], [8, 12]], 'f'); p.poly([[32, 6], [30, 12], [34, 12]], 'f');
    p.ell(21, 16, 10, 9.4, 'abcd'); p.ell(21, 19, 7, 5.6, 'cdl', -0.3, -0.9);
    p.poly([[15, 8], [21, 13], [27, 8], [21, 11]], 'a');
    p.rows(14, 13, f ? ['CCC.....CCC', 'CDC.....CDC', '.C.......C.'] : ['www.....www', 'wCx.....xCw', '.w.......w.']);
    p.ell(21, 17, 1.6, 1.2, 'e');
    if (f) { p.rect(16, 21, 10, 4, 'x'); p.rect(17, 21, 1, 3, 'w'); p.rect(24, 21, 1, 3, 'w'); p.rect(18, 24, 6, 1, 'B'); }
    else { p.rect(16, 21, 10, 1, 'x'); p.rect(17, 22, 1, 2, 'w'); p.rect(24, 22, 1, 2, 'w'); }
  }, 1, { ax: 21, ay: 26 });
  E('sb3_wrap', 48, 58, (p) => {
    p.poly([[9, 2], [13, 12], [6, 13]], 'abc'); p.poly([[39, 2], [35, 12], [42, 13]], 'abc');
    p.poly([[24, 8], [44, 20], [40, 56], [24, 50], [8, 56], [4, 20]], '1234');
    p.line(24, 18, 24, 50, '1'); p.line(14, 18, 10, 54, '2'); p.line(34, 18, 38, 54, '2');
    p.poly([[4, 20], [24, 10], [44, 20], [24, 24]], 'AB');
    p.ell(24, 13, 8, 6, 'abcd'); p.rows(19, 11, ['CC...CC', 'CD...DC']);
    p.rect(22, 30, 4, 4, 'J');
  }, 1, { ax: 24, ay: 28 });
  const wing = (p, wf) => {
    // root at the right (46, 22); finger bones fan to the upper left
    const tips = [[[2, 2], [6, 16], [14, 28]], [[1, 10], [5, 22], [14, 34]], [[3, 22], [9, 34], [18, 42]]][wf];
    const root = [46, 22], mid = [30, 8 + wf * 8];
    const pts = [root, mid, tips[0], [tips[0][0] + 6, tips[0][1] + 9], tips[1], [tips[1][0] + 7, tips[1][1] + 6], tips[2], [30, 30 + wf * 4], [40, 30]];
    p.poly(pts, 'abcd');
    p.line(root[0], root[1], mid[0], mid[1], '1', 2); for (const t of tips) p.line(mid[0], mid[1], t[0], t[1], '1');
    p.px(mid[0] - 1, mid[1] - 1, 'u'); p.px(mid[0] - 2, mid[1] - 2, 'u');
  };
  for (let f = 0; f < 3; f++) E('sb3_wing' + f, 50, 46, (p) => wing(p, f), 1, { ax: 25, ay: 22 });
  E('sb3_wingX', 50, 46, (p) => { p.poly([[46, 22], [32, 14], [28, 22], [34, 30], [40, 30]], 'ab'); p.line(46, 22, 30, 14, '1', 2); p.line(30, 14, 24, 8, '1'); p.line(30, 14, 26, 24, '1'); }, 1, { ax: 25, ay: 22 });
  for (let f = 0; f < 2; f++) E('sb3_med' + f, 14, 14, (p) => { p.ell(7, 7, 6, 6, 'IJKL'); p.ell(7, 7, 3.6, 3.6, '5677'); p.px(6, 5, 'w'); if (f) p.px(8, 8, 'w'); }, 1, { ax: 7, ay: 7 });
  for (let f = 0; f < 2; f++) E('sb3_fam' + f, 16, 11, (p) => {
    if (f) { p.poly([[6, 4], [1, 6], [2, 10], [6, 7]], 'ef'); p.poly([[10, 4], [15, 6], [14, 10], [10, 7]], 'ef'); }
    else { p.poly([[6, 5], [0, 0], [2, 4], [6, 7]], 'ef'); p.poly([[10, 5], [16, 0], [14, 4], [10, 7]], 'ef'); }
    p.ell(8, 6, 3, 3, 'efgh'); p.px(6, 5, 'C'); p.px(9, 5, 'C'); p.px(7, 2, 'e'); p.px(9, 2, 'e');
  }, 1, { ax: 8, ay: 6 });

  // ---- 4: DREADNOUGHT XARGON ----
  E('sb4_hull', 130, 114, (p) => {
    const plate = (pts) => p.poly(pts, 'ijkl');
    plate([[12, 32], [26, 14], [128, 12], [128, 46], [58, 46], [44, 44], [8, 44]]);
    plate([[12, 82], [26, 100], [128, 102], [128, 68], [58, 68], [44, 70], [8, 70]]);
    p.poly([[56, 44], [128, 44], [128, 70], [56, 70]], 'ijk');
    p.poly([[20, 46], [58, 46], [58, 68], [20, 68]], '1'); p.rect(20, 46, 38, 2, '2'); p.rect(20, 66, 38, 2, '2');
    for (let y = 49; y < 66; y += 4) p.rect(22, y, 34, 1, '2');
    p.poly([[0, 38], [14, 30], [16, 44], [4, 44]], 'abcd'); p.poly([[0, 76], [14, 84], [16, 70], [4, 70]], 'abc');
    for (const y of [24, 36, 78, 90]) p.rect(28, y, 96, 1, 'j');
    for (const x of [48, 72, 96, 118]) { p.rect(x, 14, 1, 30, 'j'); p.rect(x, 70, 1, 30, 'j'); }
    for (let x = 56; x < 126; x += 8) { p.rect(x, 40, 4, 2, 'N'); p.rect(x, 72, 4, 2, 'N'); p.px(x, 40, 'P'); p.px(x, 72, 'P'); }
    p.rect(30, 16, 90, 2, 'l'); p.rect(60, 50, 66, 2, 'a'); p.rect(60, 62, 66, 2, 'a');
    p.poly([[64, 20], [80, 20], [84, 30], [60, 30]], 'abcd'); p.rect(66, 24, 12, 3, 'O');
    for (const [x, y] of [[30, 20], [30, 94], [110, 20], [110, 94], [64, 56]]) p.px(x, y, 'l');
  }, 1, { ax: 64, ay: 57 });
  for (let f = 0; f < 2; f++) E('sb4_core' + f, 20, 20, (p) => { p.ell(10, 10, 8, 8, '2'); p.ell(10, 10, 7, 7, '5677'); p.ell(9, 9, 3.4 + f, 3.4 + f, '7w'); p.rect(2, 9, 16, 2, f ? '6' : '5'); }, 1, { ax: 10, ay: 10 });
  E('sb4_bar', 8, 28, (p) => { p.rect(1, 1, 6, 26, '3'); p.rect(1, 1, 2, 26, '4'); p.rect(6, 1, 1, 26, '2'); for (let y = 3; y < 26; y += 6) p.rect(1, y, 6, 2, 'K'); p.rect(1, 1, 6, 1, 'k'); }, 1, { ax: 4, ay: 14 });
  E('sb4_barX', 8, 28, (p) => { p.poly([[1, 1], [7, 1], [6, 5], [3, 7], [1, 5]], '23'); p.poly([[1, 27], [7, 27], [7, 22], [4, 21], [1, 23]], '23'); }, 1, { ax: 4, ay: 14 });
  for (let f = 0; f < 3; f++) E(f < 2 ? 'sb4_tur' + f : 'sb4_turX', 20, 14, (p) => {
    if (f === 0) { p.rect(0, 5, 9, 3, 'j'); p.rect(0, 5, 9, 1, 'l'); p.px(0, 6, 'x'); } else if (f === 1) { p.line(8, 7, 1, 1, 'j', 3); p.line(8, 6, 2, 1, 'l'); p.rect(1, 1, 2, 2, 'x'); }
    p.ell(11, 9, 7, 5, f === 2 ? '123' : 'abcd'); p.rect(3, 11, 16, 3, f === 2 ? '2' : 'i'); p.rect(3, 13, 16, 1, '2');
    if (f < 2) { p.rect(9, 7, 3, 2, 'C'); p.px(9, 7, 'D'); } else { p.px(8, 6, '9'); p.line(2, 10, 6, 8, 'x'); }
  }, 1, { ax: 10, ay: 8 });
  for (let f = 0; f < 3; f++) E(f < 2 ? 'sb4_pod' + f : 'sb4_podX', 20, 16, (p) => {
    p.poly([[2, 3], [18, 1], [18, 15], [2, 13]], f === 2 ? '123' : 'ijkl'); p.rect(2, 7, 16, 1, 'i');
    for (let i = 0; i < 3; i++) { const y = 3 + i * 4; if (f === 1) { p.rect(1, y, 6, 3, 'x'); p.rect(0, y, 3, 3, 'B'); p.px(0, y + 1, 'D'); } else p.rect(2, y, 5, 3, f === 2 ? '1' : 'j'); }
    p.rect(14, 3, 2, 10, f === 2 ? '2' : 'a');
  }, 1, { ax: 10, ay: 8 });
  for (let f = 0; f < 2; f++) E('sb4_msl' + f, 16, 12, (p) => {
    p.poly([[11, 6], [15, 3 - f], [15, 9 + f]], f ? 'KL' : 'FK');
    p.poly([[7, 1], [12, 2], [12, 10], [7, 11]], 'AB');
    p.ell(6, 6, 5.4, 4.2, 'ABCD'); p.poly([[0, 6], [3, 3], [3, 9]], 'ijk'); p.px(5, 4, 'w'); p.rect(4, 6, 2, 1, f ? 'L' : 'K');
  }, 1, { ax: 7, ay: 6 });

  // ---- 5: IGNAROK THE BONE WYRM ----
  for (let f = 0; f < 2; f++) E('sb5_head' + f, 58, 46, (p) => {
    p.poly([[32, 11], [44, 3], [57, 3], [47, 8], [38, 16]], 'rstu'); p.px(57, 3, '1'); p.px(56, 3, '2'); p.px(55, 4, 's');
    p.poly([[38, 19], [50, 15], [57, 19], [47, 20], [40, 24]], 'rst'); p.px(57, 19, '2');
    if (f) {
      p.poly([[3, 22], [30, 24], [42, 26], [36, 34], [10, 32]], '8'); p.poly([[8, 24], [28, 26], [36, 28], [30, 32], [12, 30]], '90'); p.ell(16, 27, 5, 2, '0L');
      p.poly([[6, 38], [26, 34], [40, 28], [42, 34], [30, 40], [12, 44], [5, 42]], 'rstu');
      for (let x = 8; x < 34; x += 5) p.poly([[x, 38 - (x - 8) * 0.18], [x + 2, 33 - (x - 8) * 0.18], [x + 4, 37 - (x - 8) * 0.18]], 'u');
    } else {
      p.poly([[5, 27], [28, 28], [42, 27], [38, 34], [16, 37], [5, 33]], 'rstu');
      for (let x = 7; x < 34; x += 4) p.poly([[x, 28], [x + 2, 25], [x + 3, 28]], 'u');
    }
    p.poly([[0, 21], [8, 13], [24, 8], [40, 10], [48, 16], [47, 26], [32, 29], [10, 27], [1, 25]], 'rstu');
    for (let x = 4; x < 28; x += 4) p.poly([[x, 25], [x + 2, f ? 29 : 28], [x + 3, 25]], 'u');
    p.rect(17, 11, 16, 2, 's'); p.rect(18, 13, 14, 1, '1');
    p.ell(26, 18, 5.4, 4.4, '1'); p.ell(26, 18, 3.6, 3, '5677'); p.px(25, 17, 'w'); p.px(24, 17, '7');
    p.rect(4, 17, 3, 2, '1'); p.px(4, 17, 'x');
    p.line(33, 11, 41, 21, '9'); p.line(41, 21, 45, 17, '0'); p.line(36, 25, 44, 24, '9'); p.px(42, 22, 'L');
    p.rect(10, 14, 6, 1, 'u');
  }, 1, { ax: 26, ay: 20 });
  // spine segments: a vertebra disc with dorsal and ventral spikes; a molten cord is drawn between them in code
  const vert = (p, kind, f) => {
    p.poly([[9, 9], [12, 0], [16, 1], [15, 9]], 'rstu'); p.poly([[10, 17], [12, 23], [14, 17]], 'rst');
    if (kind === 'vent') { p.ell(12, 13, 8.6, 7.6, 'rstu'); p.ell(12, 13, 5.4, 4.6, f ? '90L0' : '890L'); p.line(4, 10, 7, 13, '9'); p.line(19, 15, 17, 13, '9'); p.px(11, 12, 'L'); }
    else { p.ell(12, 13, 7.4, 6.4, 'rstu'); p.ell(12, 13, 4.4, 3.8, kind === 'broken' ? '12' : 'r'); p.ell(12, 13, 2.2, 1.8, kind === 'broken' ? '2' : '89'); p.rect(5, 13, 3, 1, 's'); p.rect(17, 13, 3, 1, 's'); }
  };
  E('sb5_seg', 24, 26, (p) => vert(p, 'seg', 0), 1, { ax: 12, ay: 13 });
  for (let f = 0; f < 2; f++) E('sb5_vent' + f, 24, 26, (p) => vert(p, 'vent', f), 1, { ax: 12, ay: 13 });
  E('sb5_segX', 24, 26, (p) => vert(p, 'broken', 0), 1, { ax: 12, ay: 13 });
  E('sb5_tail', 32, 16, (p) => { p.poly([[2, 8], [12, 3], [31, 8], [12, 13]], 'rstu'); p.line(4, 8, 30, 8, 's'); p.poly([[9, 4], [12, 0], [15, 4]], 'tu'); p.poly([[20, 5], [23, 2], [25, 6]], 'tu'); p.ell(7, 8, 2.4, 2, '89'); }, 1, { ax: 8, ay: 8 });
})();
