'use strict';
/* Boss art: Overseer Zorb-9, Captain Krakenbeard.
   The big parts are modelled in code (shaded ellipses and polygons on a character grid,
   then an outline pass and hand-placed details) and registered as ordinary sprites, so they
   show up in tools/sheet.html. Limbs, tentacles, eyes and beams are drawn live in boss3.js. */
(() => {
  const A = J.art;
  const PAL = {
    o: '#2a1631', W: '#ffffff', n: '#140c1c',
    // steel (Zorb's hull)
    a: '#23284a', b: '#454e82', c: '#7886ba', d: '#b2c0ea', e: '#ecf3ff',
    // brain pinks
    p: '#6e1a58', q: '#b03a80', r: '#e8649e', s: '#ff9ec0', t: '#ffd6e2',
    // green glow
    g: '#157048', h: '#35d07a', i: '#b4ffc0',
    // warning reds
    U: '#8e1430', u: '#ff4a52', v: '#ffb0a0',
    // gold
    Y: '#b0761a', y: '#ffd24a', z: '#fff6b4',
    // glass
    K: '#1a5c96', k: '#4ac4ea', l: '#c4f6ff',
    // kraken hide (crimson to peach)
    A: '#4e1030', B: '#8e2040', C: '#d0423e', D: '#ff8656', E: '#ffcc94',
    // suckers / belly
    f: '#d88a8c', F: '#ffe0cc',
    // captain's hat
    H: '#161828', I: '#2c3052', J: '#4c548a',
    // sea-foam beard
    M: '#4e7498', N: '#98c4dc', O: '#e6f8ff',
    // wood
    w: '#5a2e1e', x: '#935230', X: '#cf8a4c',
    // plasma
    m: '#6a1eb0', P: '#c04af0', Q: '#f4b4ff',
  };
  const LX = -0.5, LY = -0.62, LZ = 0.6;
  const TH = { 2: [0.2], 3: [-0.05, 0.6], 4: [-0.15, 0.3, 0.78], 5: [-0.2, 0.15, 0.5, 0.82] };

  class G {
    constructor(w, h) { this.w = w; this.h = h; this.g = Array.from({ length: h }, () => Array(w).fill('.')); }
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = c; return this; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.g[y][x] : '.'; }
    // lit ellipse; ramp runs dark -> light. o.cut = [y0, y1] keeps only those rows; o.flat = one tone
    ell(cx, cy, rx, ry, ramp, o = {}) {
      const th = TH[ramp.length] || [];
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        if (o.cut && (y < o.cut[0] || y > o.cut[1])) continue;
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const nx = (x - cx) / rx, ny = (y - cy) / ry, d = nx * nx + ny * ny;
          if (d > 1) continue;
          const lum = nx * LX + ny * LY + Math.sqrt(1 - d) * LZ + (o.bias || 0);
          let k = 0; while (k < th.length && lum > th[k]) k++;
          this.set(x, y, ramp[k]);
        }
      }
      return this;
    }
    ring(cx, cy, rx, ry, c, o = {}) {
      for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry) + 1; y++) {
        if (o.cut && (y < o.cut[0] || y > o.cut[1])) continue;
        for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx) + 1; x++) {
          const ins = (xx, yy) => { const nx = (xx - cx) / rx, ny = (yy - cy) / ry; return nx * nx + ny * ny <= 1; };
          if (ins(x, y) && !(ins(x - 1, y) && ins(x + 1, y) && ins(x, y - 1) && ins(x, y + 1))) this.set(x, y, c);
        }
      }
      return this;
    }
    rect(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c); return this; }
    line(x0, y0, x1, y1, c, th = 1) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); for (let a = 0; a < th; a++) for (let b = 0; b < th; b++) this.set(x + a, y + b, c); }
      return this;
    }
    path(pts, c, th = 1) { for (let k = 0; k + 1 < pts.length; k++) this.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], c, th); return this; }
    poly(pts, c) {
      let y0 = Infinity, y1 = -Infinity; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        const xs = [];
        for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x <= Math.round(xs[k + 1]); x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
      }
      return this;
    }
    // one step darker / lighter along a ramp, wherever the pixel is on that ramp
    tone(x, y, ramp, dk) { const k = ramp.indexOf(this.get(x, y)); if (k >= 0) this.set(x, y, ramp[J.clamp(k + dk, 0, ramp.length - 1)]); return this; }
    put(x, y, rows) { rows.forEach((r, j) => { for (let k = 0; k < r.length; k++) if (r[k] !== ' ') this.set(x + k, y + j, r[k]); }); return this; }
    outline(c = 'o') {
      const add = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.g[y][x] === '.' && (this.get(x - 1, y) !== '.' || this.get(x + 1, y) !== '.' || this.get(x, y - 1) !== '.' || this.get(x, y + 1) !== '.')) add.push([x, y]);
      for (const [x, y] of add) this.g[y][x] = c;
      return this;
    }
    // dark seam wherever two different ramps meet (reads as a part boundary)
    def(name, o) { return A.def(name, PAL, this.g.map((r) => r.join('')), o); }
  }
  J.art.Grid3 = G;

  // =====================================================================================
  //                                 OVERSEER ZORB-9
  // =====================================================================================
  const STEEL = 'abcde', PINK = 'pqrst';

  // ---- saucer hull, 104 x 32, anchor = top-centre of the collar ----
  const saucer = (name, dmg) => {
    const g = new G(104, 34);
    // belly dish and emitter
    g.ell(52, 19, 30, 9, 'aab', { bias: -0.1 });
    g.poly([[43, 24], [61, 24], [58, 31], [46, 31]], 'a');
    g.rect(46, 26, 58, 26, 'b'); g.rect(47, 29, 57, 30, 'g'); g.rect(49, 30, 55, 30, 'h'); g.rect(51, 30, 53, 30, 'i');
    // main disc
    g.ell(52, 13, 50, 8, STEEL);
    // rim band with light sockets (lit live)
    for (let x = 4; x <= 100; x++) { const yy = 14 + Math.round(2.2 * (1 - Math.pow((x - 52) / 50, 2))); if (g.get(x, yy) !== '.') { g.set(x, yy, 'a'); g.set(x, yy + 1, g.get(x, yy + 1) === '.' ? '.' : 'b'); } }
    // panel seams
    for (const sx of [22, 37, 67, 82]) for (let y = 6; y <= 13; y++) g.tone(sx + Math.round((y - 6) * (sx < 52 ? -0.5 : 0.5)), y, STEEL, -1);
    // collar the dome sits in
    g.ell(52, 6, 25, 4.5, 'bcde', { bias: 0.1 });
    g.ell(52, 5, 21, 3, 'aab');
    // rivets
    for (const rx of [12, 28, 44, 60, 76, 92]) { g.set(rx, 10, 'e'); g.set(rx + 1, 11, 'a'); }
    // side fins
    g.poly([[1, 12], [7, 9], [9, 13], [3, 15]], 'c'); g.poly([[102, 12], [96, 9], [94, 13], [100, 15]], 'b');
    if (dmg) {
      g.path([[30, 7], [33, 10], [31, 12], [35, 15]], 'o'); g.path([[70, 8], [68, 11], [72, 13]], 'o'); g.path([[84, 10], [86, 13]], 'o');
      g.rect(18, 11, 21, 12, 'a'); g.rect(74, 15, 78, 16, 'o'); g.set(19, 10, 'u'); g.set(76, 14, 'u');
    }
    g.outline();
    g.def(name, { ax: 52, ay: 2 });
  };
  saucer('zorb_saucer', false);
  saucer('zorb_saucer_dmg', true);

  // ---- glass dome: a flat tint (drawn translucent) and the glints/outline over it ----
  (() => {
    const f = new G(52, 36); f.ell(26, 35, 24, 33, 'k', { cut: [0, 34] }); f.def('zorb_domefill', { ax: 26, ay: 35 });
    const mk = (name, crack) => {
      const g = new G(52, 36);
      g.ring(26, 35, 24, 33, 'l', { cut: [0, 34] });
      g.ring(26, 35, 25, 34, 'K', { cut: [0, 34] });
      // glints
      g.path([[9, 22], [10, 15], [14, 9]], 'W'); g.path([[11, 22], [12, 16]], 'l'); g.path([[17, 6], [21, 4]], 'W');
      g.path([[43, 26], [44, 20]], 'l');
      if (crack) { g.path([[30, 2], [33, 8], [30, 12], [36, 17], [34, 22]], 'W'); g.path([[33, 8], [38, 9]], 'W'); g.path([[36, 17], [41, 18]], 'l'); g.path([[14, 26], [18, 22], [16, 18]], 'W'); }
      g.def(name, { ax: 26, ay: 35 });
    };
    mk('zorb_dome', false); mk('zorb_dome_crack', true);
  })();

  // ---- the brain, 44 x 30. k = pulse amount ----
  const brain = (name, k, veins) => {
    const g = new G(46, 32);
    const cx = 23, cy = 16;
    g.ell(cx - 9, cy - 1, 12 + k, 11 + k, PINK); g.ell(cx + 9, cy - 1, 12 + k, 11 + k, PINK);
    g.ell(cx, cy - 4, 12, 9 + k, PINK); g.ell(cx, cy + 4, 15, 8, PINK, { bias: -0.15 });
    // brain stem
    g.poly([[cx - 4, cy + 9], [cx + 4, cy + 9], [cx + 3, cy + 14], [cx - 3, cy + 14]], 'q'); g.rect(cx - 3, cy + 12, cx + 3, cy + 12, 'p');
    // folds: wandering grooves, one tone darker than whatever they cross, with a lit lip below
    const groove = (pts) => { for (let j = 0; j + 1 < pts.length; j++) { const [x0, y0] = pts[j], [x1, y1] = pts[j + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let q = 0; q <= n; q++) { const x = Math.round(x0 + (x1 - x0) * q / n), y = Math.round(y0 + (y1 - y0) * q / n); g.tone(x, y, PINK, -2); g.tone(x, y + 1, PINK, 1); } } };
    groove([[cx, cy - 12], [cx - 1, cy - 6], [cx + 1, cy - 1], [cx, cy + 5]]); // the great fissure
    groove([[cx - 18, cy - 4], [cx - 14, cy - 7], [cx - 10, cy - 5], [cx - 6, cy - 8], [cx - 3, cy - 6]]);
    groove([[cx - 19, cy + 2], [cx - 15, cy], [cx - 11, cy + 2], [cx - 7, cy - 1], [cx - 3, cy + 1]]);
    groove([[cx - 14, cy - 10], [cx - 10, cy - 11], [cx - 7, cy - 9]]);
    groove([[cx + 3, cy - 7], [cx + 7, cy - 9], [cx + 11, cy - 6], [cx + 15, cy - 8], [cx + 18, cy - 4]]);
    groove([[cx + 3, cy], [cx + 7, cy + 2], [cx + 11, cy - 1], [cx + 15, cy + 1], [cx + 19, cy + 2]]);
    groove([[cx + 6, cy - 11], [cx + 10, cy - 12], [cx + 14, cy - 10]]);
    groove([[cx - 13, cy + 7], [cx - 9, cy + 5], [cx - 5, cy + 7]]); groove([[cx + 5, cy + 7], [cx + 9, cy + 5], [cx + 13, cy + 7]]);
    if (veins) { g.path([[cx - 16, cy - 8], [cx - 13, cy - 3], [cx - 15, cy + 1]], 'u'); g.path([[cx + 12, cy - 10], [cx + 15, cy - 5], [cx + 13, cy - 1]], 'u'); g.path([[cx - 4, cy - 11], [cx - 6, cy - 8]], 'u'); }
    // eye sockets (the eyes themselves are drawn live so they can track Jamie)
    g.ell(cx - 8, cy + 3, 4.4, 4.4, 'p', { flat: 1 }); g.ell(cx + 8, cy + 3, 4.4, 4.4, 'p', { flat: 1 });
    g.outline();
    g.def(name, { ax: 23, ay: 31 });
  };
  brain('zorb_brain1', 0, false); brain('zorb_brain2', 1, false); brain('zorb_brain3', 1, true);

  // ---- phase-3 cradle: the dome's broken base on a walker chassis ----
  (() => {
    const g = new G(56, 22);
    g.ell(28, 9, 26, 7, STEEL); g.ell(28, 6, 21, 3.5, 'aab');
    g.ell(28, 15, 15, 5, 'aabc', { bias: -0.1 });
    g.rect(24, 17, 32, 18, 'g'); g.rect(26, 18, 30, 18, 'h');
    // broken glass teeth round the rim
    g.poly([[7, 6], [9, 0], [12, 6]], 'k'); g.poly([[13, 5], [16, 1], [18, 5]], 'l'); g.poly([[40, 5], [43, 0], [45, 5]], 'k'); g.poly([[46, 6], [48, 2], [50, 6]], 'l');
    for (const hx of [5, 50]) { g.ell(hx, 12, 4, 4, 'bcd'); g.set(hx, 12, 'a'); } // hip joints
    g.outline();
    g.def('zorb_pod', { ax: 28, ay: 4 });
  })();

  // ---- shield generator node, 20 x 24 (stomp it) ----
  const node = (name, on, lit) => {
    const g = new G(22, 26);
    g.rect(10, 1, 11, 6, 'c'); g.ell(10.5, 2, 2, 2, on ? (lit ? 'hi' : 'gh') : 'ab');
    g.ell(10.5, 14, 9, 8, STEEL);
    g.ell(10.5, 9, 8, 3, 'cde', { bias: 0.1 }); // flat stomp cap
    g.ell(10.5, 15, 5, 5, on ? (lit ? 'hiW' : 'ghi') : 'aab');
    g.ring(10.5, 15, 5.6, 5.6, 'a');
    g.poly([[3, 20], [6, 20], [4, 24], [2, 24]], 'b'); g.poly([[15, 20], [18, 20], [19, 24], [17, 24]], 'b');
    g.outline();
    g.def(name, { ax: 11, ay: 25 });
  };
  node('zorb_node1', true, false); node('zorb_node2', true, true); node('zorb_node_off', false, false);

  // ---- drone, 22 x 16: a little saucer with one red eye and a flat lid ----
  const drone = (name, f) => {
    const g = new G(24, 18);
    g.ell(12, 9, 10, 5, STEEL); g.ell(12, 5, 6, 3.4, 'cde', { bias: 0.15 });
    g.ell(12, 10, 3.2, 3.2, 'Uuv'); g.set(12, 10, f ? 'W' : 'v'); g.ring(12, 10, 3.6, 3.6, 'a');
    g.rect(10, 14, 14, 15, f ? 'h' : 'g'); g.set(12, 16, f ? 'i' : 'h');
    g.set(3, 9, f ? 'y' : 'Y'); g.set(21, 9, f ? 'Y' : 'y');
    g.outline();
    g.def(name, { ax: 12, ay: 17 });
  };
  drone('zorb_drone1', 0); drone('zorb_drone2', 1);

  // ---- slow homing orb, 14 x 14 ----
  const orb = (name, f) => {
    const g = new G(16, 16);
    g.ell(8, 8, 6, 6, 'mPQ'); g.ell(7 + f, 7, 2.6, 2.6, 'QW'); g.set(11 - f * 3, 11, 'Q');
    g.outline('m');
    g.def(name, { ax: 8, ay: 15 });
  };
  orb('zorb_orb1', 0); orb('zorb_orb2', 1);

  // =====================================================================================
  //                               CAPTAIN KRAKENBEARD
  // =====================================================================================
  const HIDE = 'ABCDE';

  // ---- head, 100 x 96, faces right. The hat, pupil, beard strands and maw are separate ----
  const head = (name, o = {}) => {
    const g = new G(100, 98);
    // mantle: a great bulb leaning back, then cheeks and jowls
    g.ell(44, 38, 37, 35, HIDE); g.ell(52, 42, 38, 34, HIDE);
    g.ell(54, 70, 33, 24, HIDE, { bias: -0.05 });
    g.ell(50, 86, 26, 11, 'AABC', { bias: -0.1 });
    // mottling: pale freckles high on the lit side, dark rings low
    for (const [x, y] of [[26, 20], [33, 14], [41, 11], [22, 30], [31, 26], [50, 14], [19, 40], [38, 20], [60, 18]]) { g.tone(x, y, HIDE, 1); g.tone(x + 1, y, HIDE, 1); g.tone(x, y + 1, HIDE, 1); }
    for (const [x, y] of [[74, 34], [80, 44], [70, 26], [82, 58], [24, 62], [18, 54], [76, 76]]) { g.tone(x, y, HIDE, -1); g.tone(x + 1, y, HIDE, -1); g.tone(x, y + 1, HIDE, -1); g.tone(x + 1, y + 1, HIDE, -1); }
    // brow ridge: a heavy scowl over both eyes
    g.path([[30, 49], [40, 51], [50, 55], [58, 54], [70, 49], [80, 46]], 'A', 2);
    g.path([[31, 47], [40, 49], [50, 53]], 'D'); g.path([[59, 52], [70, 47], [79, 44]], 'D');
    // the good eye (front): socket shadow, white, lid
    if (o.eye === 'shut') { g.path([[60, 62], [66, 65], [72, 62]], 'A', 2); g.path([[61, 66], [66, 68], [71, 66]], 'B'); }
    else if (o.eye === 'x') { g.path([[60, 58], [72, 68]], 'A', 2); g.path([[72, 58], [60, 68]], 'A', 2); }
    else {
      g.ell(66, 63, 10, 8.5, 'A', { flat: 1 }); g.ell(66, 63, 8.6, 7.2, 'FW', { bias: 0.25 });
      g.path([[57, 58], [62, 56], [70, 56], [75, 59]], 'A', 2); // angry upper lid
      g.rect(58, 69, 74, 69, 'B');
    }
    // eye patch (far eye) and its strap
    g.path([[20, 34], [30, 46], [38, 56]], 'H', 2); g.path([[48, 58], [60, 50], [78, 36], [84, 30]], 'H', 2);
    g.poly([[34, 54], [50, 55], [51, 64], [46, 71], [38, 71], [33, 63]], 'H');
    g.path([[36, 57], [48, 58]], 'J'); g.path([[36, 60], [40, 60]], 'I'); g.set(47, 60, 'y'); g.set(47, 61, 'Y');
    // siphon / nose bump between the eyes
    g.ell(55, 70, 3.5, 4, 'CDE');
    // cheeks blush
    for (const [x, y] of [[74, 74], [77, 75], [80, 74]]) g.tone(x, y, HIDE, 1);
    // moustache: two sea-foam curls hiding the beak
    const curl = (pts) => { g.path(pts, 'N', 3); g.path(pts.map(([x, y]) => [x, y]), 'O', 1); g.path(pts.map(([x, y]) => [x + 1, y + 2]), 'M', 1); };
    if (!o.maw) {
      curl([[55, 77], [62, 79], [70, 82], [77, 81], [81, 77]]); curl([[53, 77], [46, 80], [38, 83], [31, 82], [27, 78]]);
      g.rect(50, 76, 58, 78, 'N'); g.rect(51, 76, 57, 76, 'O');
    } else {
      // roaring: curls blown apart, beak and gullet showing
      curl([[66, 76], [73, 75], [80, 71], [84, 66]]); curl([[44, 77], [37, 77], [30, 74], [26, 69]]);
      g.ell(55, 84, 11, 9, 'n', { flat: 1 }); g.ell(55, 87, 7, 5, 'UUu');
      g.poly([[46, 78], [64, 78], [59, 84], [55, 86], [51, 84]], 'Y'); g.path([[47, 78], [63, 78]], 'z'); g.path([[52, 83], [55, 85], [58, 83]], 'o');
      g.ring(55, 84, 11, 9, 'A');
    }
    // gold earring on the trailing fin
    g.ring(15, 66, 3, 3.4, 'y'); g.set(13, 65, 'z'); g.set(17, 68, 'Y');
    // scar across the cheek
    g.path([[78, 62], [83, 68]], 'A'); g.set(79, 65, 'E'); g.set(82, 65, 'A');
    g.outline();
    g.def(name, { ax: 50, ay: 97 });
  };
  head('krak_head'); head('krak_head_roar', { maw: 1 }); head('krak_head_hurt', { eye: 'shut', maw: 1 }); head('krak_head_ko', { eye: 'x', maw: 1 });

  // ---- tricorn, 92 x 44, anchor = where it sits on the mantle ----
  (() => {
    const g = new G(94, 46);
    // crown
    g.ell(46, 22, 24, 15, 'HIJ', { bias: -0.05 });
    // plume
    const plume = [[64, 14], [70, 6], [78, 2], [87, 3], [91, 9]];
    g.path(plume, 'u', 3); g.path(plume.map(([x, y]) => [x, y]), 'v'); g.path(plume.map(([x, y]) => [x + 1, y + 2]), 'U');
    for (const [x, y] of [[72, 7], [79, 5], [86, 6]]) g.line(x, y, x + 2, y + 5, 'U');
    // the folded brim: two swept wings meeting at a centre peak
    const top = [[2, 30], [9, 15], [16, 13], [27, 22], [46, 12], [65, 22], [76, 13], [83, 15], [90, 30]];
    const bot = [[80, 39], [62, 36], [46, 38], [30, 36], [12, 39]];
    g.poly(top.concat(bot), (x, y) => (y > 33 ? 'H' : (x + y * 2) % 23 < 2 ? 'J' : 'I'));
    g.path(top, 'Y', 2); g.path(top.map(([x, y]) => [x, y]), 'y'); g.path([[9, 15], [16, 13]], 'z'); g.path([[40, 15], [46, 12], [52, 15]], 'z'); g.path([[76, 13], [83, 15]], 'z');
    g.path(bot, 'H');
    // skull and crossbones
    g.line(37, 22, 55, 32, 'O'); g.line(55, 22, 37, 32, 'O'); for (const [x, y] of [[36, 21], [56, 21], [36, 33], [56, 33]]) g.rect(x, y, x + 1, y + 1, 'W');
    g.ell(46, 25, 6, 5, 'NOW', { bias: 0.2 }); g.rect(43, 30, 49, 32, 'O'); g.set(44, 32, 'H'); g.set(46, 32, 'H'); g.set(48, 32, 'H');
    g.rect(43, 24, 44, 26, 'H'); g.rect(48, 24, 49, 26, 'H'); g.set(46, 28, 'H');
    g.outline();
    g.def('krak_hat', { ax: 46, ay: 40 });
  })();

  // ---- anchor, 26 x 30 ----
  (() => {
    const g = new G(28, 32);
    g.ring(14, 5, 3.6, 3.6, 'd'); g.ring(14, 5, 2.6, 2.6, 'c');
    g.rect(13, 8, 15, 24, 'c'); g.rect(13, 8, 13, 24, 'd'); g.rect(8, 11, 20, 12, 'c'); g.rect(8, 11, 20, 11, 'd');
    for (let k = 0; k <= 20; k++) { const a = Math.PI * k / 20, x = 14 - Math.cos(a) * 10, y = 19 + Math.sin(a) * 9; g.rect(Math.round(x), Math.round(y), Math.round(x) + 1, Math.round(y) + 1, k < 9 ? 'd' : 'b'); }
    g.poly([[1, 20], [5, 14], [7, 20]], 'd'); g.poly([[21, 20], [23, 14], [27, 20]], 'c');
    g.outline();
    g.def('krak_anchor', { ax: 14, ay: 31 });
  })();

  // ---- powder barrel, 16 x 18 (two roll frames) ----
  const barrel = (name, f) => {
    const g = new G(18, 18);
    g.ell(9, 9, 7.4, 7.4, 'wxX');
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + f * Math.PI / 4; g.line(9 + Math.cos(a) * 2, 9 + Math.sin(a) * 2, 9 + Math.cos(a) * 7, 9 + Math.sin(a) * 7, 'w'); }
    g.ring(9, 9, 7.4, 7.4, 'b'); g.ring(9, 9, 3, 3, 'b'); g.ell(9, 9, 2, 2, 'n', { flat: 1 }); g.set(6, 4, 'X'); g.set(5, 5, 'X');
    g.outline();
    g.def(name, { ax: 9, ay: 17 });
  };
  barrel('krak_barrel1', 0); barrel('krak_barrel2', 1);

  // ---- cannonball, ink glob, surrender flag ----
  (() => {
    let g = new G(14, 14); g.ell(7, 7, 5, 5, 'nabc'); g.set(5, 4, 'd'); g.outline(); g.def('krak_ball', { ax: 7, ay: 13 });
    g = new G(16, 16); g.ell(8, 8, 6, 6, 'nnHI'); g.set(5, 5, 'J'); g.set(6, 4, 'J'); g.set(12, 13, 'n'); g.set(3, 13, 'n'); g.outline('n'); g.def('krak_ink', { ax: 8, ay: 15 });
    g = new G(20, 16);
    g.poly([[2, 1], [17, 3], [15, 7], [18, 11], [2, 12]], (x, y) => ((x + y) % 7 === 0 ? 'N' : 'W')); g.path([[2, 12], [18, 11]], 'N');
    g.outline(); g.def('krak_flag', { ax: 1, ay: 14 });
  })();
})();
