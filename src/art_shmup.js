'use strict';
/* Art for the shooter stages. Sprites are painted with a small shape painter (shaded ellipses,
   polygons, stamped pixel rows, automatic coloured outline) and registered through J.art.def,
   so they use the same cache / flip / silhouette pipeline as every other sprite. */
(() => {
  const A = J.art;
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
    if (f === 0) rimOf(p, 'sh_sub_rim', 15, 12, 40, 16, 24, 19, (r) => { r.rows(18, 3, ['...77', '..7', '.7', '7']); r.px(34, 6, 'X'); r.px(35, 8, 'X'); r.px(35, 9, 'X'); });
  }
  RIDE[2] = { spr: 'sh_sub', head: [-4, -18], rim: 'sh_sub_rim', gun: [20, 9], hit: [2, 1], frames: 3, scarf: null, shot: 'sh_ps2', bubbles: [-22, 0] };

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
  RIDE[3] = { spr: 'sh_broom', head: [-8, -23], gun: [24, 4], hit: [0, -3], frames: 2, scarf: [-6, -10], shot: 'sh_ps3', sparkle: [-27, 4] };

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
    if (f === 0) rimOf(p, 'sh_rocket_rim', 17, 10, 40, 15, 25, 17, (r) => { r.rows(20, 2, ['...77', '..7', '.7', '7']); r.px(36, 5, 'X'); r.px(37, 7, 'X'); });
  }
  RIDE[4] = { spr: 'sh_rocket', head: [-4, -17], rim: 'sh_rocket_rim', gun: [24, 1], hit: [2, 0], frames: 2, scarf: null, shot: 'sh_ps4', flame: [-23, 0] };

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
  RIDE[5] = { spr: 'sh_dragon', head: [-10, -26], gun: [31, -9], hit: [-2, -4], frames: 4, slow: 7, scarf: [-8, -13], shot: 'sh_ps5' };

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
})();
