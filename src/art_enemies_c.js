'use strict';
/* Enemy art set C (Whispering Wilds + Spookmoor).
   Sprites are built with a tiny raster kit (shaded balls, polygons, pixel stamps, auto outline) so every
   creature gets a full set of animation frames from one parametric drawing. Light comes from the top left. */
(() => {
  const A = J.art;

  // ---------------- raster kit ----------------
  function Cv(w, h) { this.w = w; this.h = h; this.g = Array.from({ length: h }, () => new Array(w).fill('.')); this.on = null; }
  const K = Cv.prototype;
  K.set = function (x, y, ch) {
    x = Math.floor(x); y = Math.floor(y);
    if (!ch || x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    if (this.on && !this.on.includes(this.g[y][x])) return this;
    this.g[y][x] = ch === '_' ? '.' : ch; return this;
  };
  K.get = function (x, y) { return (this.g[y] && this.g[y][x]) || '.'; };
  // restrict drawing to pixels that currently hold one of `chars`
  K.only = function (chars, fn) { const was = this.on; this.on = chars; fn(); this.on = was; return this; };
  K.ell = function (cx, cy, rx, ry, ch) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.set(x, y, ch);
    }
    return this;
  };
  // shaded ellipse; ramp = dark, mid, light[, spec]
  K.ball = function (cx, cy, rx, ry, ramp, k = {}) {
    const lo = k.lo ?? -0.42, hi = k.hi ?? 0.45;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d2 = dx * dx + dy * dy; if (d2 > 1) continue;
      const v = -(dx * 0.6 + dy * 0.8);
      this.set(x, y, v < lo && d2 > 0.25 ? ramp[0] : v > hi ? ramp[2] : ramp[1]);
    }
    if (ramp[3] && !k.nospec) { const sx = cx - rx * 0.42, sy = cy - ry * 0.5; this.set(sx, sy, ramp[3]); if (rx > 5) this.set(sx + 1, sy, ramp[3]); }
    return this;
  };
  K.rect = function (x, y, w, h, ch) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch); return this; };
  K.line = function (x0, y0, x1, y1, ch) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    for (let i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n + 0.001, y0 + (y1 - y0) * i / n + 0.001, ch);
    return this;
  };
  K.poly = function (pts, ch) {
    let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9;
    for (const [x, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      const px = x + 0.5, py = y + 0.5; let ins = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) ins = !ins;
      }
      if (ins) this.set(x, y, ch);
    }
    return this;
  };
  // rows of chars; '.' = leave, '_' = erase
  K.stamp = function (x, y, rows, flip) {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[flip ? r.length - 1 - i : i]; if (ch !== '.') this.set(x + i, y + j, ch); } });
    return this;
  };
  K.outline = function (ch) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.g[y][x] !== '.') continue;
      if (this.get(x - 1, y) !== '.' || this.get(x + 1, y) !== '.' || this.get(x, y - 1) !== '.' || this.get(x, y + 1) !== '.') add.push([x, y]);
    }
    for (const [x, y] of add) this.g[y][x] = ch;
    return this;
  };
  K.def = function (name, pal, ax, ay) {
    // trim empty rows/cols is NOT done: every frame of a creature shares one canvas so frames never jitter
    A.def(name, pal, this.g.map((r) => r.join('')), { ax: ax ?? Math.floor(this.w / 2), ay: ay ?? this.h });
    return this;
  };
  // eyes: white with a dark pupil looking along dx (1 = forward/right); kinds: n(ormal) mad shut dizzy wide
  K.eye = function (x, y, kind = 'n', W = 'W', e = 'e') {
    if (kind === 'shut') { this.set(x, y + 1, e).set(x + 1, y + 2, e).set(x + 2, y + 1, e); return this; }
    if (kind === 'dizzy') { this.set(x, y, e).set(x + 2, y, e).set(x + 1, y + 1, e).set(x, y + 2, e).set(x + 2, y + 2, e); return this; }
    this.rect(x, y, 3, 3, W);
    if (kind === 'wide') { this.rect(x, y - 1, 3, 1, W); this.set(x + 1, y, e).set(x + 1, y + 1, e); return this; }
    this.set(x + 2, y + 1, e).set(x + 2, y + 2, e).set(x + 1, y + 2, e);
    if (kind === 'mad') { this.set(x, y, e).set(x + 1, y, e); this.set(x, y - 1, e); }
    return this;
  };
  J.artKitC = Cv;

  // =====================================================================================
  //                                WORLD 3: WHISPERING WILDS
  // =====================================================================================

  // ---------- Snapjaw (chomper): piranha ----------
  {
    const P = { o: '#16204a', W: '#ffffff', e: '#140c24', a: '#1d4a80', b: '#2a82ac', c: '#56c6c0', d: '#d0fbe6', r: '#d8402e', s: '#ff8a50', q: '#96203a', t: '#fff8e6', k: '#4a0c20', y: '#ffd23a', f: '#7fe0d0', p: '#ff5a5a' };
    const mk = (name, o) => {
      const c = new Cv(28, 22), by = 11 + (o.bob || 0), tw = o.tail || 0, st = o.stretch || 0;
      // tail fin (two lobes, swishes)
      c.poly([[8, by], [1 - st, by - 7 + tw], [4 - st, by + tw * 0.5], [1 - st, by + 7 + tw]], 'a');
      c.poly([[8, by - 1], [2 - st, by - 5 + tw], [5 - st, by - 1 + tw * 0.5]], 'b');
      c.set(3 - st, by - 4 + tw, 'c');
      // dorsal fin
      c.poly([[9, by - 5], [11, by - 10 + (o.fin || 0)], [14, by - 9 + (o.fin || 0)], [18, by - 5]], 'a');
      c.line(11, by - 8 + (o.fin || 0), 13, by - 6, 'b'); c.set(12, by - 9 + (o.fin || 0), 'f');
      // body
      c.ball(15, by, 8.6 + st * 0.5, 7.2 - st * 0.4, 'abcd');
      c.only('ab', () => { c.ell(15, by + 6, 8.5, 4.2, 'r'); });
      c.only('r', () => { c.ell(13, by + 4.2, 5, 1.6, 's'); c.ell(19, by + 7, 5, 2, 'q'); });
      // scales glint
      c.only('b', () => { c.set(11, by - 1, 'c').set(13, by + 1, 'c').set(10, by + 2, 'a').set(9, by - 2, 'c'); });
      // pectoral fin
      c.poly([[12, by + 3], [8 - (o.fin ? 1 : 0), by + 7 + (o.fin || 0)], [13, by + 6]], 'y'); c.set(10, by + 6 + (o.fin || 0), 's');
      // mouth
      const m = o.mouth || 0;
      if (m === 0) { // closed: fierce underbite
        c.ell(20.5, by + 4.2, 4.2, 2.6, 'q'); c.rect(18, by + 3, 6, 1, 'r');
        c.rect(17, by + 2, 8, 1, 'k');
        c.set(18, by + 1, 't').set(20, by + 1, 't').set(22, by + 1, 't').set(24, by + 1, 't'); c.set(18, by, 't').set(22, by, 't');
      } else {
        const g = m === 1 ? 2 : 4;
        c.ell(21, by + 2, 4.4, g + 1.2, 'k');
        c.ell(21.5, by + 3 + g, 4.4, 2.2, 'q'); c.rect(19, by + 2 + g, 5, 1, 'r');
        for (let i = 0; i < 4; i++) { c.set(18 + i * 2, by + 1 - (g > 2 ? 2 : 1), 't'); c.set(18 + i * 2, by + 1 + g, 't'); if (g > 2) { c.set(18 + i * 2, by, i % 2 ? 'k' : 't'); c.set(19 + i * 2, by + g, i % 2 ? 't' : 'k'); } }
        if (g > 2) c.set(21, by + 2, 'p').set(22, by + 3, 'p').set(21, by + 3, 'r');
      }
      // eye
      const ex = 17, ey = by - 5;
      if (o.eye === 'dizzy') c.eye(ex, ey, 'dizzy');
      else { c.rect(ex, ey, 4, 4, 'W'); c.rect(ex + 2, ey + 1, 2, 2, o.eye === 'mad' ? 'q' : 'e'); c.set(ex + 2, ey + 1, 'e'); c.line(ex - 1, ey - 2, ex + 4, ey, 'o'); c.set(ex, ey, 'o'); c.set(ex + 1, ey, o.eye === 'mad' ? 'o' : 'W'); }
      c.outline('o').def(name, P, 15, 20);
    };
    [[-2, 0, 0], [0, 1, -1], [2, 0, 0], [0, -1, 1]].forEach(([tail, bob, fin], i) => mk('ec_chomp' + (i + 1), { tail, bob, fin }));
    mk('ec_chomp_tell1', { mouth: 1, eye: 'mad', tail: -2, fin: -1 });
    mk('ec_chomp_tell2', { mouth: 2, eye: 'mad', tail: 2, fin: -1, bob: -1 });
    mk('ec_chomp_bite1', { mouth: 2, eye: 'mad', tail: 0, stretch: 2 });
    mk('ec_chomp_bite2', { mouth: 1, eye: 'mad', tail: 1, stretch: 2 });
    mk('ec_chomp_tired', { mouth: 1, eye: 'dizzy', tail: 3, bob: 1, fin: 1 });
  }

  // ---------- Shellback (turtle ferry) ----------
  {
    const P = { o: '#1a2a3a', W: '#ffffff', e: '#140c24', a: '#1f6a4a', b: '#3aa85a', c: '#8ee06a', d: '#e6ffb0', k: '#14503e', h: '#c89a3a', i: '#f0cc6a', j: '#fff2b0', g: '#8a6420', p: '#ff9ad8', q: '#fff0a0', r: '#ff7a8a', m: '#d84a9a' };
    const mk = (name, o) => {
      const c = new Cv(34, 20), by = (o.bob || 0), ph = o.ph || 0;
      // flippers (back pair behind the shell)
      const fa = [0, 2, 3, 1][ph], fb = [3, 1, 0, 2][ph];
      c.poly([[7, 13 + by], [1, 13 + by + fa], [3, 16 + by + fa], [9, 16 + by]], 'h'); c.line(2, 14 + by + fa, 6, 14 + by, 'i');
      c.poly([[22, 14 + by], [27, 15 + by + fb], [24, 18 + by + fb], [19, 16 + by]], 'h'); c.line(21, 15 + by, 25, 16 + by + fb, 'i');
      // tail
      c.poly([[5, 11 + by], [1, 10 + by + (ph % 2)], [5, 13 + by]], 'h');
      // head + neck
      const hx = 27 + (o.duck ? -2 : 0), hy = 9 + by + (o.duck ? 2 : 0);
      c.rect(22, hy + 1, 5, 4, 'h'); c.rect(22, hy + 1, 5, 1, 'i');
      c.ball(hx + 1.5, hy + 1, 4.2, 4, 'gij'.replace('g', 'g').replace('i', 'h').replace('j', 'i'));
      c.set(hx - 1, hy - 1, 'j').set(hx, hy - 2, 'j');
      if (o.eye === 'shut') { c.set(hx + 1, hy, 'e').set(hx + 2, hy + 1, 'e').set(hx + 3, hy, 'e'); }
      else { c.rect(hx + 1, hy - 1, 2, 3, 'W'); c.set(hx + 2, hy, 'e').set(hx + 2, hy + 1, 'e'); }
      c.set(hx + 3, hy + 3, 'g').set(hx + 4, hy + 2, 'g'); if (o.smile) c.set(hx + 2, hy + 3, 'g');
      c.set(hx, hy + 2, 'r');
      // shell: flat-topped dome
      c.poly([[3, 12 + by], [4, 7 + by], [8, 3 + by], [19, 3 + by], [23, 7 + by], [24, 12 + by]], 'b');
      c.only('b', () => {
        c.poly([[15, 9 + by], [24, 6 + by], [24, 13 + by], [8, 13 + by]], 'a');
        c.poly([[5, 7 + by], [8, 4 + by], [18, 4 + by], [14, 7 + by]], 'c');
        c.rect(8, 3 + by, 9, 1, 'd');
        // plates
        c.line(10, 4 + by, 8, 8 + by, 'k'); c.line(8, 8 + by, 10, 12 + by, 'k');
        c.line(17, 4 + by, 19, 8 + by, 'k'); c.line(19, 8 + by, 17, 12 + by, 'k'); c.line(9, 8 + by, 18, 8 + by, 'k');
        c.line(13, 3 + by, 13, 5 + by, 'k');
      });
      // rim
      c.rect(3, 12 + by, 22, 2, 'i'); c.rect(3, 13 + by, 22, 1, 'h'); c.rect(4, 12 + by, 8, 1, 'j');
      for (let x = 6; x < 24; x += 4) c.set(x, 13 + by, 'g');
      // a little flower riding on the shell
      c.set(6, 3 + by, 'p').set(5, 4 + by, 'p').set(7, 4 + by, 'p').set(6, 5 + by, 'm').set(6, 4 + by, 'q');
      c.outline('o').def(name, P, 14, 20);
    };
    for (let i = 0; i < 4; i++) mk('ec_shell' + (i + 1), { ph: i, bob: [0, 1, 0, 1][i] > 0 && i === 1 ? 1 : 0 });
    mk('ec_shell_blink', { ph: 0, eye: 'shut' });
    mk('ec_shell_ride1', { ph: 0, bob: 1, duck: 1, eye: 'shut', smile: 1 });
    mk('ec_shell_ride2', { ph: 2, bob: 1, duck: 1, smile: 1 });
  }

  // ---------- Bogglob (splitting mud slime) + globlets ----------
  {
    const P = { o: '#2a1a2e', W: '#ffffff', e: '#140c24', a: '#4a3424', b: '#7a5a34', c: '#a8884a', d: '#e0c88a', l: '#3aa85a', L: '#8ee06a', F: '#1f6a4a', p: '#ff9ad8', q: '#fff0a0', m: '#3a2418', r: '#d86a5a' };
    const mk = (name, o) => {
      const big = !o.small;
      const c = new Cv(big ? 28 : 16, big ? 22 : 13);
      const w = (big ? 11 : 5.6) * (o.sx || 1), h = (big ? 8.5 : 4.6) * (o.sy || 1), cx = c.w / 2, base = c.h - 2;
      const cy = base - h + 1;
      // drips / puddle skirt
      c.ell(cx, base - 0.5, w + 1.5, 2.2, 'a');
      c.ball(cx, cy, w, h, 'abcd');
      c.rect(Math.floor(cx - w), Math.floor(cy), Math.ceil(w * 2), Math.ceil(base - cy), 'b');
      c.only('b', () => { c.ell(cx + w * 0.4, base - 1, w * 0.9, h * 0.55, 'a'); c.ell(cx - w * 0.3, cy - h * 0.2, w * 0.55, h * 0.5, 'c'); });
      c.set(cx - w * 0.5, cy - h * 0.55, 'd'); if (big) c.set(cx - w * 0.5 + 1, cy - h * 0.55, 'd').set(cx - w * 0.5 - 1, cy - h * 0.55 + 1, 'd');
      // bubbles in the mud
      if (big) { c.set(cx + 6, cy + 1, 'c').set(cx + 7, cy + 3, 'c').set(cx - 8, cy + 4, 'a'); }
      const wob = o.wob || 0;
      // lumps
      c.ell(cx - w + 2, base - 1, 2.5, 1.6 + (wob > 0 ? 1 : 0), 'b'); c.ell(cx + w - 2, base - 1, 2.5, 1.6 + (wob < 0 ? 1 : 0), 'a');
      // face
      const fy = Math.round(cy - (big ? 1 : 1)), fx = Math.round(cx) + (big ? 1 : 0);
      if (big) {
        if (o.eye === 'shut') { c.stamp(fx - 5, fy - 1, ['e.e', '.e.']); c.stamp(fx + 2, fy - 1, ['e.e', '.e.']); }
        else if (o.eye === 'wide') { c.rect(fx - 5, fy - 3, 4, 5, 'W'); c.rect(fx + 2, fy - 3, 4, 5, 'W'); c.rect(fx - 4, fy - 1, 2, 2, 'e'); c.rect(fx + 3, fy - 1, 2, 2, 'e'); }
        else { c.rect(fx - 5, fy - 2, 4, 4, 'W'); c.rect(fx + 2, fy - 2, 4, 4, 'W'); c.rect(fx - 3, fy - 1, 2, 3, 'e'); c.rect(fx + 4, fy - 1, 2, 3, 'e'); c.set(fx - 3, fy - 1, 'W'); c.set(fx + 4, fy - 1, 'W'); }
        if (o.mouth === 'o') { c.rect(fx - 1, fy + 3, 3, 3, 'm'); c.set(fx, fy + 5, 'r'); }
        else { c.stamp(fx - 3, fy + 3, ['m.....m', '.mmmmm.']); c.set(fx - 1, fy + 5, 'r').set(fx, fy + 5, 'r'); }
        c.set(fx - 6, fy + 2, 'r').set(fx + 6, fy + 2, 'r');
      } else {
        if (o.eye === 'shut') { c.set(fx - 3, fy, 'e').set(fx - 2, fy, 'e').set(fx + 1, fy, 'e').set(fx + 2, fy, 'e'); }
        else { c.rect(fx - 3, fy - 1, 2, 3, 'W'); c.rect(fx + 1, fy - 1, 2, 3, 'W'); c.set(fx - 2, fy, 'e').set(fx - 2, fy + 1, 'e').set(fx + 2, fy, 'e').set(fx + 2, fy + 1, 'e'); }
        c.set(fx - 1, fy + 2, 'm').set(fx, fy + 2, 'm');
      }
      // lily pad hat with a sprout
      const ty = Math.round(cy - h);
      if (big) {
        c.ell(cx - 2 + wob, ty + 0.5, 5, 1.6, 'l'); c.rect(cx - 5 + wob, ty, 5, 1, 'L'); c.set(cx + 2 + wob, ty + 1, 'F').set(cx + 1 + wob, ty + 1, 'F');
        c.line(cx - 1 + wob, ty, cx + wob * 2, ty - 3, 'F'); c.set(cx + wob * 2, ty - 4, 'p').set(cx + wob * 2 - 1, ty - 3, 'p').set(cx + wob * 2 + 1, ty - 3, 'p').set(cx + wob * 2, ty - 3, 'q');
      } else { c.set(cx + wob, ty - 1, 'L').set(cx + 1 + wob, ty - 2, 'l').set(cx + wob, ty, 'F'); }
      c.outline('o').def(name, P);
    };
    mk('ec_glob1', {}); mk('ec_glob2', { sx: 1.08, sy: 0.9, wob: 1 }); mk('ec_glob3', {}); mk('ec_glob4', { sx: 0.93, sy: 1.1, wob: -1 });
    mk('ec_glob_squat', { sx: 1.18, sy: 0.72, eye: 'shut' }); mk('ec_glob_air', { sx: 0.86, sy: 1.2, eye: 'wide', mouth: 'o', wob: -1 });
    mk('ec_glob_hurt', { sx: 1.2, sy: 0.66, eye: 'wide', mouth: 'o', wob: 1 });
    mk('ec_globlet1', { small: 1 }); mk('ec_globlet2', { small: 1, sx: 1.1, sy: 0.86, wob: 1 }); mk('ec_globlet3', { small: 1 }); mk('ec_globlet4', { small: 1, sx: 0.9, sy: 1.14, wob: -1 });
    mk('ec_globlet_air', { small: 1, sx: 0.85, sy: 1.25 });
    mk('ec_globlet_flat', { small: 1, sx: 1.3, sy: 0.45, eye: 'shut' });
  }

  // ---------- Fuzzpede (ceiling caterpillar) ----------
  {
    const P = { o: '#2a1a40', W: '#ffffff', e: '#140c24', a: '#4a8a1e', b: '#8ed02e', c: '#d6f46a', d: '#fbffc8', v: '#9550dc', V: '#d6a8ff', k: '#5a2a9a', r: '#ff7a8a', y: '#ffd23a', f: '#e8ffb0', m: '#3a1a30' };
    const mk = (name, o) => {
      const c = new Cv(30, 18), base = 16;
      const ph = o.ph || 0;
      if (o.ball) { // curled up into a fuzzy wheel while it drops: segment seams spiral out like a pinwheel
        const rot = o.rot || 0, mx = 15, my = 9;
        for (let i = 0; i < 5; i++) {                      // fuzz tufts and tucked feet around the rim
          const a = rot + (i + 0.5) * Math.PI * 2 / 5;
          c.set(mx + Math.cos(a) * 8.6, my + Math.sin(a) * 8.4, 'f'); c.set(mx + Math.cos(a + 0.5) * 8.2, my + Math.sin(a + 0.5) * 8, 'f');
          c.rect(mx + Math.cos(a - 0.35) * 7.4 - 0.5, my + Math.sin(a - 0.35) * 7.2 - 0.5, 2, 2, 'k');
        }
        c.ball(mx, my, 7, 6.8, 'abcd', { nospec: 1 });
        c.only('bcd', () => { for (let i = 0; i < 5; i++) for (let r = 2.2; r < 7; r += 0.5) { const a = rot + i * Math.PI * 2 / 5 + r * 0.16; c.set(mx + Math.cos(a) * r, my + Math.sin(a) * r, 'a'); } });
        c.only('bc', () => { for (let i = 0; i < 5; i++) { const a = rot + (i + 0.5) * Math.PI * 2 / 5 + 0.6; c.set(mx + Math.cos(a) * 5, my + Math.sin(a) * 5, 'v'); } });
        c.set(mx - 4, my - 4, 'd').set(mx - 3, my - 5, 'd');
        // face tucked in the middle, antennae poking out
        c.line(mx + 1, my - 2, mx + 3, my - 5, 'k'); c.set(mx + 3, my - 6, 'y'); c.line(mx + 2, my - 1, mx + 5, my - 3, 'k'); c.set(mx + 6, my - 3, 'y');
        c.rect(mx - 1, my - 1, 3, 3, 'W'); c.rect(mx, my, 2, 2, 'e'); c.set(mx - 2, my + 2, 'r').set(mx + 2, my + 2, 'r');
        c.outline('o').def(name, P, 15, 17); return;
      }
      // 4 body segments from tail to head, rippling like an inchworm
      const lift = (i) => (o.flat ? 0 : Math.round(Math.sin((ph / 4) * Math.PI * 2 - i * 1.4) * 1.6 + 1.2));
      const xs = [5, 10, 15, 21], rs = [3.4, 4, 4.2, 5];
      // fuzz (drawn first, peeks out behind the segments)
      xs.forEach((x, i) => { const y = base - rs[i] - lift(i); c.set(x - 1, y - rs[i] - 1, 'f').set(x + 2, y - rs[i], 'f'); if (i < 3) c.set(x - 3, y - rs[i] + 1, 'f'); });
      // feet
      xs.forEach((x, i) => { const up = lift(i) > 1; if (!up) { c.rect(x - 2, base - 1, 2, 2, 'k'); c.rect(x + 1, base - 1, 2, 2, 'k'); } else { c.rect(x - 1, base - lift(i), 2, 2, 'k'); } });
      xs.forEach((x, i) => {
        const y = base - rs[i] - lift(i) + (o.flat ? 2 : 0), ry = rs[i] * (o.flat ? 0.6 : 1);
        c.ball(x, y - 0.5, rs[i], ry, 'abcd', { nospec: i < 3 });
        if (i < 3) c.only('ab', () => { c.set(x, y - 1, 'v').set(x + 1, y - 1, 'v').set(x, y, 'k'); });
      });
      // head details
      const hy = base - rs[3] - lift(3) + (o.flat ? 2 : 0), hx = 21;
      c.line(hx - 1, hy - 5, hx - 3, hy - 8 + (ph % 2), 'k'); c.set(hx - 3, hy - 9 + (ph % 2), 'y');
      c.line(hx + 2, hy - 5, hx + 3, hy - 8 + ((ph + 1) % 2), 'k'); c.set(hx + 4, hy - 9 + ((ph + 1) % 2), 'y');
      if (o.eye === 'dizzy') c.eye(hx, hy - 3, 'dizzy');
      else if (o.eye === 'wide') { c.rect(hx, hy - 4, 4, 5, 'W'); c.rect(hx + 1, hy - 2, 2, 2, 'e'); }
      else { c.rect(hx, hy - 3, 4, 4, 'W'); c.rect(hx + 2, hy - 2, 2, 2, 'e'); c.set(hx + 2, hy - 2, 'W'); }
      if (o.mouth === 'o') c.rect(hx + 2, hy + 2, 2, 2, 'm'); else { c.set(hx + 1, hy + 2, 'm').set(hx + 2, hy + 3, 'm').set(hx + 3, hy + 3, 'm').set(hx + 4, hy + 2, 'm'); }
      c.set(hx - 2, hy + 1, 'r').set(hx - 1, hy + 1, 'r');
      c.outline('o').def(name, P, 14, 17);
    };
    for (let i = 0; i < 4; i++) mk('ec_fuzz' + (i + 1), { ph: i });
    mk('ec_fuzz_tell', { ph: 1, eye: 'wide', mouth: 'o' });
    for (let i = 0; i < 4; i++) mk('ec_fuzz_ball' + (i + 1), { ball: 1, rot: i * Math.PI / 2 });
    mk('ec_fuzz_dizzy', { flat: 0, ph: 0, eye: 'dizzy', mouth: 'o' });
    mk('ec_fuzz_flat', { flat: 1, eye: 'dizzy' });
  }

  // ---------- Voltel (electric eel): head, body beads, tail; 'z' = charged ----------
  {
    const base = { o: '#1a1440', W: '#ffffff', e: '#140c24', a: '#2a2470', b: '#4a48b8', c: '#7f8af0', d: '#c8d4ff', y: '#ffd23a', Y: '#fff6a0', m: '#140c24', r: '#ff7a8a', t: '#ffffff' };
    const hot = Object.assign({}, base, { o: '#7a5a00', a: '#e0a010', b: '#ffd23a', c: '#fff6a0', d: '#ffffff', y: '#ffffff', Y: '#ffffff' });
    for (const [suf, P] of [['', base], ['z', hot]]) {
      const head = (name, o) => {
        const c = new Cv(18, 14);
        c.poly([[5, 2], [8, 0], [11, 3]], 'a'); c.set(8, 1, 'b');                // crest fin
        c.ball(8.5, 7.5, 7, 5.4, 'abcd');
        c.only('ab', () => c.ell(9, 11.5, 6, 2.2, 'y')); c.only('y', () => c.rect(6, 10, 4, 1, 'Y'));
        c.set(3, 6, 'y').set(4, 8, 'y').set(5, 5, 'Y');                           // freckle lights
        if (o.eye === 'dizzy') c.eye(9, 4, 'dizzy');
        else { c.rect(9, 4, 4, 4, 'W'); c.rect(11, 5, 2, 2, 'e'); c.line(8, 2, 13, 4, 'o'); c.set(9, 4, 'o'); }
        if (o.mouth) { c.rect(11, 9, 5, 3, 'm'); c.set(11, 9, 't').set(13, 9, 't').set(15, 9, 't').set(12, 11, 't').set(14, 11, 't'); c.set(13, 10, 'r'); }
        else { c.rect(11, 10, 5, 1, 'm'); c.set(12, 9, 't').set(14, 9, 't'); }
        c.outline('o').def(name, P, 9, 7);
      };
      head('ec_volt_head' + suf, {}); head('ec_volt_bite' + suf, { mouth: 1 }); head('ec_volt_dizzy' + suf, { eye: 'dizzy', mouth: 1 });
      // body beads come in pairs: outlined, and fill-only (drawn in a second pass so the body reads as one smooth tube)
      const seg = (name, r, stripe) => {
        const mkc = (fin) => { const c = new Cv(r * 2 + 3, r * 2 + 5), m = r + 1.5, my = m + 2; if (fin) c.poly([[m - 2.5, my - r + 1.5], [m - 3.5, my - r - 2], [m + 0.5, my - r + 1]], 'a'); c.ball(m, my, r, r, 'abcd', { nospec: r < 4 }); c.only('ab', () => { c.ell(m, my + r * 0.8, r * 0.8, r * 0.45, 'y'); if (stripe) { c.set(m - 1, my - 1, 'y').set(m, my, 'Y'); } }); return [c, m, my]; };
        const [c1, m, my] = mkc(r > 3); c1.outline('o').def(name, P, Math.floor(m), Math.floor(my));
        const [c2] = mkc(false); c2.def(name + 'f', P, Math.floor(m), Math.floor(my));
      };
      seg('ec_volt_seg' + suf, 4.5, 1); seg('ec_volt_seg2' + suf, 3.5, 0); seg('ec_volt_seg3' + suf, 2.5, 0);
      { const c = new Cv(11, 11); c.poly([[9, 5.5], [1, 1], [3, 5.5], [1, 10]], 'a'); c.poly([[9, 5], [2, 2], [4, 5]], 'b'); c.set(3, 3, 'c'); c.outline('o').def('ec_volt_tail' + suf, P, 8, 5); }
    }
    const S = { y: '#fff6a0', W: '#ffffff', b: '#8ee0ff' };
    A.def('ec_spark1', S, ['..y....', '..yW...', 'yyWWy..', '..WWyyb', '...Wy..', '...y...', '...b...'], { ax: 3, ay: 3 });
    A.def('ec_spark2', S, ['b.....y', '.y...y.', '..W.W..', '...W...', '..W.W..', '.y...y.', 'y.....b'], { ax: 3, ay: 3 });
  }

  // ---------- Cocomonk (vine-swinging coconut thrower) ----------
  {
    const P = { o: '#2a1631', W: '#ffffff', e: '#140c24', a: '#5a2e1c', b: '#96562c', c: '#c88848', d: '#f0c080', f: '#f6d8a8', g: '#d8a878', h: '#ffeed0', m: '#5a1a28', r: '#ff7a8a', t: '#ffffff', k: '#3e2416', n: '#7a4a2a', N: '#a87848', x: '#e8343c' };
    const mk = (name, o) => {
      const c = new Cv(26, 32), sw = o.sway || 0;
      const hx = 13, hy = 12, bx = 13 - sw * 0.5, byy = 21;
      // tail (curls behind, follows the swing late)
      c.line(bx - 3, byy + 3, bx - 7 - sw, byy + 5, 'a'); c.line(bx - 7 - sw, byy + 5, bx - 9 - sw, byy + 2, 'a'); c.line(bx - 9 - sw, byy + 2, bx - 8 - sw, byy, 'a'); c.set(bx - 7 - sw, byy, 'b');
      // legs dangle and trail the swing
      const lx = sw * -1.5;
      c.line(bx - 2, byy + 4, bx - 3 + lx, byy + 8, 'a'); c.line(bx - 1, byy + 4, bx - 2 + lx, byy + 8, 'b'); c.rect(bx - 4 + lx, byy + 8, 3, 2, 'g');
      c.line(bx + 2, byy + 4, bx + 3 + lx, byy + 7 + (o.kick || 0), 'a'); c.line(bx + 3, byy + 4, bx + 4 + lx, byy + 7 + (o.kick || 0), 'b'); c.rect(bx + 3 + lx, byy + 7 + (o.kick || 0), 3, 2, 'g');
      // hanging arm (far arm, straight up to the vine)
      c.line(bx - 4, byy - 2, hx - 9, hy - 3, 'a'); c.line(bx - 4, byy - 3, hx - 9, hy - 4, 'b'); c.line(bx - 5, byy - 3, hx - 10, hy - 4, 'a');
      c.line(hx - 9, hy - 4, hx - 2, 2, 'b'); c.line(hx - 10, hy - 4, hx - 3, 2, 'a'); c.line(hx - 8, hy - 4, hx - 1, 2, 'a');
      c.rect(hx - 3, 0, 4, 3, 'g'); c.rect(hx - 3, 0, 2, 1, 'f');
      // torso
      c.ball(bx, byy, 5, 5.6, 'abcd', { nospec: 1 }); c.only('abc', () => c.ell(bx + 0.5, byy + 1, 3, 3.8, 'g')); c.only('g', () => c.ell(bx, byy, 2, 2.4, 'f'));
      // head
      c.ball(hx - 5.5, hy - 1, 2.4, 2.6, 'abc'); c.set(hx - 6, hy - 1, 'g');           // ears
      c.ball(hx + 6, hy - 1, 2.4, 2.6, 'abc'); c.set(hx + 6, hy - 1, 'g');
      c.ball(hx, hy, 6.4, 5.8, 'abcd');
      c.only('abcd', () => { c.ell(hx - 2.2, hy - 0.5, 2.9, 3, 'f'); c.ell(hx + 3, hy - 0.5, 2.9, 3, 'f'); c.ell(hx + 0.5, hy + 2.6, 4.6, 2.9, 'f'); });
      c.only('f', () => { c.ell(hx + 2, hy + 4.4, 4, 1.4, 'g'); c.set(hx - 3, hy - 2, 'h').set(hx - 2, hy - 3, 'h'); });
      c.set(hx - 1, hy - 6, 'a').set(hx, hy - 7, 'b').set(hx + 1, hy - 6, 'a');          // tuft
      // face
      if (o.eye === 'shut') { c.stamp(hx - 3, hy - 1, ['e.e', '.e.']); c.stamp(hx + 2, hy - 1, ['e.e', '.e.']); }
      else if (o.eye === 'mad') { c.rect(hx - 3, hy - 2, 2, 3, 'e'); c.rect(hx + 3, hy - 2, 2, 3, 'e'); c.set(hx - 3, hy - 2, 'W'); c.set(hx + 3, hy - 2, 'W'); c.line(hx - 4, hy - 4, hx - 1, hy - 3, 'k'); c.line(hx + 2, hy - 3, hx + 5, hy - 4, 'k'); }
      else { c.rect(hx - 3, hy - 2, 2, 3, 'e'); c.rect(hx + 3, hy - 2, 2, 3, 'e'); c.set(hx - 3, hy - 2, 'W'); c.set(hx + 3, hy - 2, 'W'); }
      c.set(hx, hy + 1, 'k').set(hx + 1, hy + 1, 'k');
      if (o.mouth === 'grin') { c.rect(hx - 2, hy + 3, 6, 2, 'm'); c.rect(hx - 2, hy + 3, 6, 1, 't'); c.set(hx, hy + 3, 'g').set(hx + 2, hy + 3, 'g'); }
      else if (o.mouth === 'o') { c.rect(hx, hy + 3, 3, 3, 'm'); c.set(hx + 1, hy + 5, 'r'); }
      else { c.stamp(hx - 2, hy + 3, ['k....k', '.kkkk.']); }
      c.set(hx - 4, hy + 2, 'r').set(hx + 5, hy + 2, 'r');
      // near arm
      const sx = bx + 3, sy = byy - 3;
      if (o.arm === 'up') { c.line(sx, sy, sx + 4, sy - 6, 'a'); c.line(sx + 1, sy, sx + 5, sy - 6, 'b'); c.rect(sx + 4, sy - 8, 3, 2, 'g'); c.ball(sx + 6, sy - 12.5, 4, 4, 'knN'); c.set(sx + 7, sy - 11, 'a').set(sx + 5, sy - 11, 'a').set(sx + 6, sy - 13, 'a'); }
      else if (o.arm === 'throw') { c.line(sx, sy, sx + 6, sy + 1, 'a'); c.line(sx, sy + 1, sx + 6, sy + 2, 'b'); c.rect(sx + 6, sy, 3, 3, 'g'); }
      else if (o.arm === 'flail') { c.line(sx, sy, sx + 5, sy - 3, 'a'); c.line(sx, sy + 1, sx + 5, sy - 2, 'b'); c.rect(sx + 5, sy - 4, 2, 3, 'g'); }
      else { c.line(sx, sy, sx + 2 - sw, sy + 6, 'a'); c.line(sx + 1, sy, sx + 3 - sw, sy + 6, 'b'); c.rect(sx + 1 - sw, sy + 6, 3, 2, 'g'); }
      c.outline('o').def(name, P, 12, 0);
    };
    mk('ec_monk1', { sway: -1 }); mk('ec_monk2', { sway: 0, kick: 1 }); mk('ec_monk3', { sway: 1 }); mk('ec_monk4', { sway: 0, eye: 'shut' });
    mk('ec_monk_tell', { sway: 0, arm: 'up', eye: 'mad', mouth: 'grin' });
    mk('ec_monk_throw', { sway: 1, arm: 'throw', eye: 'mad', mouth: 'o', kick: 1 });
    mk('ec_monk_hurt', { sway: -1, arm: 'flail', eye: 'shut', mouth: 'o', kick: 1 });
    { const c = new Cv(10, 10); c.ball(5, 5, 4, 4, 'knN'); c.set(6, 6, 'a').set(4, 6, 'a').set(5, 4, 'a'); c.set(3, 3, 'c'); c.outline('o').def('ec_coconut', P, 5, 9); }
  }

  // ---------- Puffseed (rising dandelion bounce pad) ----------
  {
    const P = { o: '#3a3a6e', W: '#ffffff', e: '#140c24', a: '#b8c4ec', b: '#e4ecff', c: '#ffffff', s: '#8a9ad0', k: '#5e3a24', t: '#c8955a', T: '#f0c88a', g: '#4cb43a', G: '#1d6a3a', r: '#ff7a8a', y: '#fff0a0', m: '#5e3a24' };
    const mk = (name, o) => {
      const c = new Cv(22, 26), sw = o.sway || 0, sq = o.sq || 0, cx = 11, fy = 8 + sq;
      // spokes
      const hubY = fy + 4, R = 9, ry = R - 1.5 - sq * 1.2;
      const tips = [];
      for (let i = 0; i < 7; i++) { const a = Math.PI * (1.04 + (i / 6) * 0.92), k = o.pop ? 1.35 : 1, fl = i === 0 || i === 6 ? 0 : (o.flut || 0) * (i % 2 ? 1 : -1) * 0.8; tips.push([cx + Math.cos(a) * R * k + (i % 2 ? sw * 0.6 : 0), hubY + Math.sin(a) * ry * k + fl]); }
      if (!o.pop) for (const [tx, ty] of tips) c.line(cx, hubY, tx, ty, 's');
      // fluff tufts on the spoke tips, plus a soft inner crown
      if (!o.pop) { c.ball(cx - 3, hubY - ry * 0.55, 2.4, 2.2, 'abc', { lo: -0.3, hi: 0 }); c.ball(cx + 3, hubY - ry * 0.5, 2.4, 2.2, 'abc', { lo: -0.3, hi: 0 }); }
      tips.forEach(([tx, ty]) => c.ball(tx, ty, o.pop ? 1.7 : 2.5, o.pop ? 1.7 : 2.4 - sq * 0.25, 'abc', { lo: -0.3, hi: 0 }));
      c.set(cx - 5, hubY - ry - 1, 'y').set(cx + 7, hubY - ry + 2, 'y');
      // stem + seed body
      const sx = cx + sw, sy = 19;
      c.line(cx, fy + 3, sx, sy - 3, 'G'); c.set(cx + (sw > 0 ? 1 : sw < 0 ? -1 : 0), fy + 5, 'g');
      c.ball(sx, sy + 0.5, 3.6, 4.2, 'ktT'); c.set(sx, sy + 5, 'k');
      if (o.eye === 'shut') { c.set(sx - 2, sy, 'e').set(sx + 1, sy, 'e'); } else if (o.eye === 'wide') { c.rect(sx - 2, sy - 1, 2, 2, 'W'); c.rect(sx + 1, sy - 1, 2, 2, 'W'); c.set(sx - 1, sy, 'e').set(sx + 2, sy, 'e'); }
      else { c.rect(sx - 2, sy - 1, 1, 2, 'e'); c.rect(sx + 1, sy - 1, 1, 2, 'e'); }
      c.set(sx - 1, sy + 2, 'm').set(sx, sy + 2, 'm'); c.set(sx - 3, sy + 1, 'r').set(sx + 2, sy + 1, 'r');
      // leaf arms
      c.line(sx - 3, sy + 1, sx - 6, sy - 1 - (o.arms || 0), 'g'); c.line(sx + 3, sy + 1, sx + 6, sy - 1 - (o.arms || 0), 'g');
      c.outline('o').def(name, P, 11, 25);
    };
    mk('ec_puff1', { sway: -1, flut: 1 }); mk('ec_puff2', { sway: 0, arms: 1 }); mk('ec_puff3', { sway: 1, flut: -1 }); mk('ec_puff4', { sway: 0, arms: -1, eye: 'shut' });
    mk('ec_puff_squash', { sq: 3, eye: 'shut', arms: 2 });
    mk('ec_puff_pop', { pop: 1, eye: 'wide', arms: 2 });
  }

  // ---------- Tiki Stomper (3-hit mini heavy) ----------
  {
    const P = { o: '#2a1631', W: '#ffffff', e: '#140c24', a: '#5a2e1c', b: '#9c5628', c: '#d08844', d: '#ffc888', k: '#3a1c14', t: '#fff6d8', T: '#d8c8a0', y: '#ffd23a', Y: '#fff6a0', O: '#ff8a2a', R: '#e8343c', q: '#2ab0a0', Q: '#7ff0d8', m: '#4a0c20', r: '#ff5a6a', s: '#a2a6c8', S: '#e8e8f4', g: '#4cb43a', G: '#1d6a3a', L: '#b8f06a' };
    const mk = (name, o) => {
      const c = new Cv(28, 38), sq = o.sq || 0, top = 12 + sq, bot = 33, cx = 14, fl = o.flame;
      // feet
      const fo = o.feet || 0;
      if (o.air) { c.rect(cx - 7, bot + 1, 5, 3, 'a'); c.rect(cx + 2, bot + 1, 5, 3, 'a'); c.rect(cx - 7, bot + 1, 5, 1, 'b'); c.rect(cx + 2, bot + 1, 5, 1, 'b'); }
      else { c.rect(cx - 8, bot + 1 - (fo > 0 ? 1 : 0), 6, 3, 'a'); c.rect(cx + 2, bot + 1 - (fo < 0 ? 1 : 0), 6, 3, 'a'); c.rect(cx - 8, bot + 1 - (fo > 0 ? 1 : 0), 6, 1, 'b'); c.rect(cx + 2, bot + 1 - (fo < 0 ? 1 : 0), 6, 1, 'b'); }
      // leaf skirt
      for (let i = 0; i < 6; i++) { c.poly([[cx - 10 + i * 4, bot - 2], [cx - 9 + i * 4 + 2, bot + 2 + (i % 2)], [cx - 6 + i * 4, bot - 2]], i % 2 ? 'g' : 'G'); }
      // mask body
      const w = 9 + sq * 0.6;
      c.poly([[cx - w + 1, top], [cx + w - 1, top], [cx + w, top + 3], [cx + w, bot - 2], [cx + w - 2, bot], [cx - w + 2, bot], [cx - w, bot - 2], [cx - w, top + 3]], 'b');
      c.only('b', () => { c.rect(cx + w - 3, top, 4, 30, 'a'); c.rect(cx - w, bot - 3, 30, 3, 'a'); c.rect(cx - w, top, 3, bot - top - 4, 'c'); c.rect(cx - w, top, w * 2 - 4, 2, 'c'); c.rect(cx - w + 1, top, 4, 1, 'd'); c.set(cx - w + 1, top + 2, 'd'); });
      // wood grain
      c.only('b', () => { c.line(cx - 4, top + 2, cx - 4, top + 4, 'a'); c.line(cx + 3, bot - 8, cx + 3, bot - 5, 'a'); });
      // painted cheeks
      c.rect(cx - w + 1, top + 12, 3, 2, 'q'); c.rect(cx + w - 4, top + 12, 3, 2, 'q'); c.set(cx - w + 1, top + 12, 'Q'); c.rect(cx - w + 1, top + 15, 2, 1, 'R'); c.rect(cx + w - 3, top + 15, 2, 1, 'R');
      // brow ridge
      const mad = o.eye === 'mad' ? 1 : 0;
      c.poly([[cx - 8, top + 3 - mad], [cx - 1, top + 5], [cx - 1, top + 7], [cx - 8, top + 5 - mad]], 'k');
      c.poly([[cx + 8, top + 3 - mad], [cx + 1, top + 5], [cx + 1, top + 7], [cx + 8, top + 5 - mad]], 'k');
      c.rect(cx - 7, top + 3 - mad, 3, 1, 'a');
      // eyes
      const ey = top + 7;
      if (o.eye === 'dizzy') { c.stamp(cx - 7, ey, ['kkkkk', 'kYYYk', 'kYkYk', 'kYYkk', 'kkkkk']); c.stamp(cx + 2, ey, ['kkkkk', 'kYkYk', 'kkYkk', 'kYkYk', 'kkkkk']); }
      else if (o.eye === 'hurt') { c.stamp(cx - 7, ey, ['YkkkY', 'kYkYk', 'kkYkk', 'kYkYk', 'YkkkY']); c.stamp(cx + 2, ey, ['YkkkY', 'kYkYk', 'kkYkk', 'kYkYk', 'YkkkY']); }
      else { c.rect(cx - 7, ey, 5, 5 - mad, 'k'); c.rect(cx + 2, ey, 5, 5 - mad, 'k'); c.rect(cx - 6, ey + 1, 3, 3 - mad, 'y'); c.rect(cx + 3, ey + 1, 3, 3 - mad, 'y'); c.set(cx - 6, ey + 1, 'Y').set(cx + 3, ey + 1, 'Y'); c.set(cx - 4, ey + 2, 'R').set(cx + 5, ey + 2, 'R'); }
      // nose
      c.rect(cx - 1, top + 6, 2, 8, 'c'); c.rect(cx + 1, top + 7, 1, 7, 'a'); c.rect(cx - 2, top + 13, 5, 2, 'c'); c.rect(cx - 2, top + 15, 5, 1, 'a'); c.set(cx - 1, top + 6, 'd');
      // mouth
      const my = top + 17;
      if (o.mouth === 'open') { c.rect(cx - 6, my, 12, 4 - (sq > 2 ? 1 : 0), 'm'); c.rect(cx - 5, my, 10, 1, 't'); for (let x = -4; x < 5; x += 2) c.set(cx + x, my, 'T'); c.rect(cx - 3, my + 2, 5, 2, 'r'); }
      else if (o.mouth === 'tongue') { c.rect(cx - 6, my, 12, 2, 'm'); c.rect(cx - 1, my + 1, 4, 4, 'r'); c.set(cx, my + 2, 'R'); c.rect(cx - 5, my, 3, 1, 't'); }
      else { c.rect(cx - 7, my, 14, 4, 'k'); c.rect(cx - 6, my + 1, 12, 2, 't'); for (let x = -4; x < 6; x += 2) c.rect(cx + x, my + 1, 1, 2, 'T'); for (let x = -5; x < 6; x += 3) c.set(cx + x, my + 2, 'k'); }
      // crown: flames (spiky) or smoke
      const ct = top - 1;
      c.rect(cx - w + 2, ct, w * 2 - 4, 1, 'k');
      if (fl !== undefined) {
        [[-6, 6, 0], [0, 9, 1], [6, 6, 2]].forEach(([dx, hh, i]) => {
          const lean = [-1, 0, 1, 0][(fl + i) % 4], h2 = hh + [0, 2, 1, -1][(fl + i * 2) % 4];
          c.poly([[cx + dx - 3.5, ct], [cx + dx - 2 + lean * 0.5, ct - h2 * 0.5], [cx + dx + lean + 0.5, ct - h2], [cx + dx + 2.5 + lean * 0.5, ct - h2 * 0.45], [cx + dx + 3.5, ct]], 'O');
          c.poly([[cx + dx - 1.5, ct], [cx + dx + lean * 0.5 + 0.5, ct - h2 * 0.6], [cx + dx + 2, ct]], 'y');
          c.set(cx + dx, ct - 1, 'Y'); c.set(cx + dx + lean, ct - h2, 'R');
        });
        c.set(cx - 3 + (fl % 2) * 7, ct - 9 - (fl % 3), 'y');
      } else {
        c.rect(cx - 7, ct - 1, 4, 1, 'k'); c.rect(cx - 1, ct - 1, 3, 1, 'k'); c.rect(cx + 5, ct - 1, 3, 1, 'k');
        const s = o.smoke || 0;
        c.ball(cx - 5 + s, ct - 5 - s, 2.2, 2, 'sSS', { nospec: 1 }); c.ball(cx + 4 - s, ct - 4 - s * 2, 1.8, 1.6, 'sSS', { nospec: 1 }); c.set(cx, ct - 3 - s, 's');
      }
      c.outline('o').def(name, P, 14, 37);
    };
    for (let i = 0; i < 4; i++) mk('ec_tiki' + (i + 1), { flame: i, feet: [1, 0, -1, 0][i], sq: i % 2 });
    mk('ec_tiki_tell', { flame: 1, sq: 4, eye: 'mad', mouth: 'open' });
    mk('ec_tiki_air', { flame: 2, sq: -2, eye: 'mad', mouth: 'open', air: 1 });
    mk('ec_tiki_dizzy1', { sq: 3, eye: 'dizzy', mouth: 'tongue', smoke: 0 });
    mk('ec_tiki_dizzy2', { sq: 2, eye: 'dizzy', mouth: 'tongue', smoke: 1 });
    mk('ec_tiki_hurt', { sq: 5, eye: 'hurt', mouth: 'open', smoke: 1 });
  }

  // =====================================================================================
  //                                   WORLD 4: SPOOKMOOR
  // =====================================================================================

  // ---------- Shygeist (chases while you look away, hides its face when watched) ----------
  {
    const P = { o: '#3a2a7a', W: '#ffffff', e: '#1c1040', a: '#8a7ad8', b: '#d4ccff', c: '#ffffff', d: '#ffffff', m: '#4a1040', r: '#ff5a8a', R: '#ff9ac0', t: '#ffffff', s: '#b0a4f0', y: '#8ee0ff' };
    const mk = (name, o) => {
      const c = new Cv(26, 26), cx = 12, ph = o.ph || 0, sq = o.shy ? 1 : 0;
      // body: dome + skirt with a wavy hem and a curling tail wisp
      c.ball(cx, 10 + sq, 8.5, 8, 'abc');
      c.rect(cx - 8, 10 + sq, 17, 9, 'b');
      c.only('b', () => { c.rect(cx + 5, 8, 4, 14, 'a'); c.rect(cx - 8, 9, 3, 8, 'c'); });
      for (let i = 0; i < 4; i++) { const x = cx - 8 + i * 4.4 + [0, 1, 2, 1][ph] * 0.8, dy = [0, 1, 0, -1][(ph + i) % 4]; c.ball(x + 1.6, 19 + dy + sq, 2.6, 2.6, 'abb'); }
      c.only('b', () => c.ell(cx + 4, 20, 5, 2, 'a'));
      // tail wisp trailing behind
      c.poly([[cx - 8, 17], [cx - 12, 19 + [0, 1, 2, 1][ph]], [cx - 8, 21]], 'b'); c.set(cx - 12, 18 + [0, 1, 2, 1][ph], 's');
      c.set(cx - 5, 4 + sq, 'c').set(cx - 4, 3 + sq, 'c');
      if (o.hurt) {
        c.stamp(cx - 3, 7, ['e.e', '.e.', 'e.e']); c.stamp(cx + 4, 7, ['e.e', '.e.', 'e.e']);
        c.ell(cx + 2.5, 14.5, 2.4, 2.6, 'm'); c.set(cx + 2, 15, 'r').set(cx + 3, 16, 'r');
        c.ball(cx + 11, 8, 2.6, 2.2, 'abc'); c.ball(cx - 9, 7, 2.4, 2, 'abb');
      } else if (o.shy) {
        // blush + hands over the eyes
        c.rect(cx - 5, 12, 2, 1, 'R'); c.rect(cx + 6, 12, 2, 1, 'R'); c.rect(cx - 6, 13, 3, 1, 'r'); c.rect(cx + 5, 13, 3, 1, 'r');
        c.stamp(cx + 1, 15, ['m.m', '.m.']);
        c.ball(cx - 2, 9, 3.4, 3, 'acc'); c.ball(cx + 5, 9, 3.4, 3, 'acc');
        c.line(cx - 4, 7, cx - 4, 10, 's'); c.line(cx - 2, 7, cx - 2, 10, 's'); c.line(cx + 4, 7, cx + 4, 10, 's'); c.line(cx + 6, 7, cx + 6, 10, 's');
        if (o.peek) { c.rect(cx + 2, 8, 1, 2, 'e'); }
        c.set(cx + 10, 4, 'y').set(cx + 10, 5, 'y').set(cx + 11, 6, 'y');
      } else {
        // mean face: slanted eyes, wide grin with fangs and a tongue
        c.poly([[cx - 3, 6], [cx + 1, 8], [cx + 1, 11], [cx - 3, 10]], 'e'); c.poly([[cx + 8, 6], [cx + 4, 8], [cx + 4, 11], [cx + 8, 10]], 'e');
        c.set(cx - 1, 9, 'r').set(cx + 5, 9, 'r'); c.set(cx - 2, 8, 'W');
        c.rect(cx - 3, 13, 12, 4, 'm'); c.set(cx - 3, 13, 'b').set(cx + 8, 13, 'b').set(cx - 3, 16, 'b').set(cx + 8, 16, 'b');
        c.set(cx - 2, 13, 't').set(cx + 7, 13, 't').set(cx - 2, 14, 't').set(cx + 7, 14, 't').set(cx + 1, 13, 't').set(cx + 4, 13, 't');
        c.rect(cx + 1, 15, 4, 3 + (o.lick ? 1 : 0), 'r'); c.set(cx + 2, 16, 'R');
        // grabby arms
        const ay = 12 + [0, -1, 0, 1][ph];
        c.ball(cx + 11, ay, 2.6, 2.2, 'abc'); c.ball(cx - 9, ay + 2, 2.4, 2, 'abb');
      }
      c.outline('o').def(name, P, 12, 24);
    };
    for (let i = 0; i < 4; i++) mk('ec_shy' + (i + 1), { ph: i, lick: i % 2 });
    mk('ec_shy_hide1', { shy: 1, ph: 0 }); mk('ec_shy_hide2', { shy: 1, ph: 2 }); mk('ec_shy_peek', { shy: 1, ph: 1, peek: 1 }); mk('ec_shy_hurt', { hurt: 1, ph: 3 });
    // outline-only copies of the shy frames: the see-through ghost is drawn at ~78% and these go on top
    // fully opaque, so it never loses its edge against a dark graveyard sky
    for (const n of ['ec_shy_hide1', 'ec_shy_hide2', 'ec_shy_peek']) { const d = A.defs[n]; A.def(n + '_ol', P, d.rows.map((r) => r.replace(/[^o]/g, '.')), { ax: d.ax, ay: d.ay }); }
  }

  // ---------- Jack-o'-Trot (pumpkin walker that leaves a witch-flame) ----------
  {
    const P = { o: '#3a1430', W: '#ffffff', e: '#140c24', a: '#a8401a', b: '#f07a1e', c: '#ffb040', d: '#ffe89a', k: '#6a2410', y: '#fff6a0', Y: '#ffd23a', g: '#4cb43a', G: '#1d6a3a', L: '#b8f06a', f: '#5a2a6a', F: '#8a4aa0', h: '#c890e0' };
    const mk = (name, o) => {
      const c = new Cv(24, 24), cx = 12, sq = o.sq || 0, by = 12 + (o.bob || 0) + sq, ry = 7 - sq, rx = 9 + sq * 0.6, ph = o.ph || 0;
      // boots
      if (!o.flat) {
        const l = [[-5, 0], [-4, -1], [-3, 0], [-6, 0]][ph], r = [[3, 0], [2, 0], [1, 0], [4, -1]][ph];
        c.rect(cx + l[0], 20 + l[1], 4, 3, 'f'); c.rect(cx + l[0], 20 + l[1], 3, 1, 'F'); c.set(cx + l[0] + 3, 22 + l[1], 'F');
        c.rect(cx + r[0], 20 + r[1], 4, 3, 'f'); c.rect(cx + r[0], 20 + r[1], 3, 1, 'F'); c.set(cx + r[0] + 3, 22 + r[1], 'F');
      }
      // stem + curly vine
      c.rect(cx - 1, by - ry - 3, 3, 4, 'G'); c.set(cx - 1, by - ry - 3, 'g').set(cx, by - ry - 4, 'G').set(cx + 1, by - ry - 4, 'G');
      const cur = [0, 1, 0, -1][ph];
      c.line(cx + 2, by - ry - 2, cx + 6, by - ry - 3 + cur, 'g'); c.set(cx + 7, by - ry - 2 + cur, 'g').set(cx + 6, by - ry - 1 + cur, 'L');
      c.poly([[cx - 2, by - ry - 1], [cx - 7, by - ry - 2 - cur], [cx - 5, by - ry + 1]], 'g'); c.set(cx - 5, by - ry - 1 - cur, 'L');
      // pumpkin: three overlapping ribs
      c.ball(cx - 4.5, by, rx * 0.55, ry - 0.4, 'abcd', { nospec: 1 }); c.ball(cx + 4.5, by, rx * 0.55, ry - 0.4, 'aabc', { nospec: 1 });
      c.ball(cx, by, rx * 0.62, ry, 'abcd');
      c.only('abc', () => { c.line(cx - 4, by - ry + 2, cx - 5, by + ry - 2, 'a'); c.line(cx + 4, by - ry + 2, cx + 5, by + ry - 2, 'a'); });
      // carved face glowing from inside
      const fy = by - 2;
      if (o.eye === 'x') { c.stamp(cx - 6, fy - 1, ['k.k', '.k.', 'k.k']); c.stamp(cx + 3, fy - 1, ['k.k', '.k.', 'k.k']); }
      else {
        c.poly([[cx - 6, fy + 2], [cx - 3.5, fy - 2.5], [cx - 1, fy + 2]], 'k'); c.poly([[cx + 2, fy + 2], [cx + 4.5, fy - 2.5], [cx + 7, fy + 2]], 'k');
        c.set(cx - 4, fy, 'y').set(cx - 4, fy + 1, 'Y').set(cx - 3, fy + 1, 'y').set(cx - 5, fy + 1, 'Y');
        c.set(cx + 4, fy, 'y').set(cx + 4, fy + 1, 'Y').set(cx + 5, fy + 1, 'y').set(cx + 3, fy + 1, 'Y');
        if (o.eye === 'mad') { c.set(cx - 5, fy - 1, 'b').set(cx - 6, fy, 'b'); }
      }
      c.set(cx, fy + 2, 'k').set(cx + 1, fy + 2, 'k');
      const my = fy + 4 - (sq > 1 ? 1 : 0);
      c.stamp(cx - 6, my, ['k...........k', 'kkYkkyYkkYkkk', '.kyYyyyYyyYk.', '..kkYkkykkk..']);
      c.only('k', () => { c.set(cx - 3, my + 1, 'k'); });
      c.outline('o').def(name, P, 12, 23);
    };
    for (let i = 0; i < 4; i++) mk('ec_jack' + (i + 1), { ph: i, bob: [0, -1, 0, -1][i] });
    mk('ec_jack_tell', { ph: 0, sq: 1.5, eye: 'mad' });
    mk('ec_jack_flat', { flat: 1, sq: 4, eye: 'x', bob: 5 });
    mk('ec_jack_hurt', { ph: 2, eye: 'x', bob: -1 });
    // witch-flame hazard
    const FP = { o: '#14403a', a: '#1e8a5a', b: '#4ad87a', c: '#c0ffb0', d: '#ffffff', e: '#140c24' };
    const flame = (name, ph, small) => {
      const c = new Cv(14, 20), cx = 7, hh = small ? 8 : 14 + [0, 1, -1][ph], lean = [-1, 0, 1][ph];
      c.poly([[cx - 4.5, 18], [cx - 5, 14], [cx - 2 + lean, 18 - hh * 0.6], [cx + lean * 1.5 + 0.5, 18 - hh], [cx + 3 + lean, 18 - hh * 0.55], [cx + 5, 14], [cx + 4.5, 18]], 'a');
      c.ell(cx, 15, 4.6, 3.6, 'a');
      c.poly([[cx - 3, 18], [cx - 3, 14], [cx + lean, 18 - hh * 0.7], [cx + 3, 14], [cx + 3, 18]], 'b'); c.ell(cx, 15.5, 3, 2.6, 'b');
      c.ell(cx, 16, 1.8, 2, 'c'); c.set(cx, 16, 'd');
      if (!small) { c.set(cx - 2, 14, 'e').set(cx + 1, 14, 'e'); c.set(cx - 4 + ph * 3, 18 - hh - 2, 'b'); }
      c.outline('o').def(name, FP, 7, 19);
    };
    flame('ec_wflame1', 0); flame('ec_wflame2', 1); flame('ec_wflame3', 2); flame('ec_wflame_out', 1, 1);
  }

  // ---------- Grave Grabber (burrowing hand) ----------
  {
    const P = { o: '#1e2a3a', a: '#3e7a6a', b: '#74b88a', c: '#b4e8a8', d: '#eaffd0', k: '#2a5a54', n: '#e8e0c0', N: '#fffbe6', v: '#53288e', V: '#9550dc', I: '#d6a8ff', m: '#4a3424', M: '#7a5a34', t: '#a8884a', T: '#d8c08a', g: '#4cb43a', s: '#8a8aa8' };
    const hand = (name, o) => {
      const c = new Cv(22, 32), cx = 11, ph = o.ph || 0;
      // tattered sleeve
      c.rect(cx - 4, 22, 8, 10, 'v'); c.rect(cx - 4, 22, 2, 10, 'V'); c.rect(cx + 2, 22, 2, 10, 'v');
      c.rect(cx - 5, 20, 10, 3, 'V'); c.rect(cx - 5, 20, 4, 1, 'I'); c.set(cx - 5, 23, 'V').set(cx - 2, 23, 'V').set(cx + 3, 23, 'V');
      // wrist + palm
      c.rect(cx - 3, 15, 6, 6, 'b'); c.rect(cx + 1, 15, 2, 6, 'a'); c.rect(cx - 3, 15, 1, 6, 'c');
      c.ball(cx, 12, 5.4, 4.6, 'abcd', { nospec: 1 });
      if (o.fist) {
        // closed fist
        c.ball(cx, 9, 6, 4.4, 'abcd');
        for (let i = 0; i < 4; i++) { c.rect(cx - 5 + i * 3, 6, 2, 4, i < 3 ? 'c' : 'b'); c.set(cx - 5 + i * 3, 10, 'k'); c.set(cx - 3 + i * 3, 7, 'k'); }
        c.ball(cx - 5, 12, 2.4, 2, 'abc');
      } else {
        // four fingers + thumb, each curling in turn
        const tips = [[-6, 5], [-2, 1], [2, 1], [6, 4]];
        tips.forEach(([dx, y], i) => {
          const curl = (o.curl ? 3 : 0) + (ph === i ? 2 : ph === (i + 1) % 4 ? 1 : 0), bx = cx + dx * 0.6, tx = cx + dx + (o.curl ? -J.sign(dx) : 0), ty = y + curl;
          c.line(bx - 1, 9, tx - 1, ty, 'c'); c.line(bx, 9, tx, ty, 'b'); c.line(bx + 1, 9, tx + 1, ty, 'a');
          c.set(tx - 1, ty - 1, 'n').set(tx, ty - 1, 'N').set(tx + 1, ty - 1, 'n');      // claws
        });
        c.line(cx - 4, 13, cx - 9, 10 + (ph % 2), 'b'); c.line(cx - 4, 14, cx - 9, 11 + (ph % 2), 'a'); c.set(cx - 10, 9 + (ph % 2), 'N');
        // lifelines
        c.only('bc', () => { c.line(cx - 2, 11, cx + 2, 13, 'k'); c.set(cx - 1, 14, 'k'); });
      }
      // stitches on the wrist
      c.set(cx - 2, 17, 'k').set(cx, 17, 'k').set(cx + 1, 18, 'k').set(cx - 1, 18, 'k');
      c.outline('o').def(name, P, 11, 32);
    };
    for (let i = 0; i < 4; i++) hand('ec_grab' + (i + 1), { ph: i });
    hand('ec_grab_curl', { curl: 1, ph: 0 }); hand('ec_grab_fist', { fist: 1 });
    const mound = (name, ph) => {
      const c = new Cv(26, 12), cx = 13, hh = [5, 6, 5, 4][ph];
      c.ball(cx, 11, 10 + (ph === 3 ? 1 : 0), hh, 'mMt');
      c.rect(cx - 10, 10, 20, 1, 'm');
      c.set(cx - 5, 11 - hh + 2, 'T').set(cx - 4, 11 - hh + 1, 'T'); c.set(cx + 3, 9, 'm').set(cx + 5, 8, 'm').set(cx - 1, 8, 'm').set(cx, 7, 'm');
      c.set(cx - 8 - (ph % 2), 7 - (ph % 2), 't').set(cx + 8 + (ph % 2), 6 - ((ph + 1) % 2), 't'); c.set(cx + 2, 11 - hh - 1 - (ph % 2), 'M');
      c.set(cx - 7, 9, 'g').set(cx - 8, 8, 'g').set(cx + 7, 9, 's');
      // a little bone poking out of the churned dirt (wobbles as it tunnels)
      const bx = cx + 3 + (ph % 2), byy = 11 - hh;
      c.line(bx, byy + 1, bx + 4, byy - 1, 'n'); c.set(bx - 1, byy + 1, 'N').set(bx, byy + 2, 'n').set(bx + 4, byy - 2, 'N').set(bx + 5, byy - 1, 'n');
      c.outline('o').def(name, P, 13, 11);
    };
    for (let i = 0; i < 4; i++) mound('ec_mound' + (i + 1), i);
  }

  // ---------- Mr. Vanish (teleporting card-throwing phantom) ----------
  {
    const P = { o: '#1e1238', W: '#ffffff', e: '#140c24', a: '#3a2468', b: '#5c3aa0', c: '#8a62d8', d: '#c0a0ff', k: '#241640', K: '#3c2a5c', h: '#5a4a80', R: '#e8343c', r: '#8e1230', p: '#ff8a6a', f: '#b8b0e0', F: '#eeeaff', G: '#ffffff', y: '#ffd23a', Y: '#fff6a0', m: '#3a0c28', t: '#ffffff', g: '#ffc93a' };
    const mk = (name, o) => {
      const c = new Cv(30, 36), cx = 14, ph = o.ph || 0, hy = 14;
      // cape: wide shoulders tapering to a wispy tail, red lining showing at the hem
      const tw = [0, 1, 2, 1][ph];
      c.poly([[cx - 8, 19], [cx + 8, 19], [cx + 9, 26], [cx + 5 - tw, 31], [cx - 1 - tw * 1.5, 35], [cx - 3, 30], [cx - 9, 27]], 'b');
      c.only('b', () => { c.poly([[cx + 3, 19], [cx + 9, 19], [cx + 9, 27], [cx + 4 - tw, 31], [cx, 34]], 'a'); c.rect(cx - 8, 19, 3, 6, 'c'); c.poly([[cx - 3, 22], [cx + 3, 22], [cx + 1, 31], [cx - 2, 30]], 'r'); c.poly([[cx - 2, 22], [cx + 1, 22], [cx, 29]], 'R'); });
      c.set(cx - 7, 20, 'd');
      // collar
      c.poly([[cx - 9, 21], [cx - 6, 16], [cx - 2, 20]], 'R'); c.poly([[cx + 9, 21], [cx + 6, 16], [cx + 2, 20]], 'r'); c.set(cx - 6, 17, 'p');
      c.set(cx, 21, 'y').set(cx, 22, 'g');
      // head
      c.ball(cx, hy, 6.2, 5.6, 'fFG');
      // top hat
      c.rect(cx - 8, hy - 6, 17, 2, 'k'); c.rect(cx - 8, hy - 6, 8, 1, 'K');
      c.poly([[cx - 5, hy - 6], [cx - 6, hy - 14], [cx + 7, hy - 14], [cx + 6, hy - 6]], 'k'); c.rect(cx - 5, hy - 13, 2, 5, 'K'); c.rect(cx - 5, hy - 14, 11, 1, 'h');
      c.rect(cx - 5, hy - 9, 11, 2, 'R'); c.rect(cx + 3, hy - 9, 3, 2, 'r'); c.set(cx - 5, hy - 9, 'p');
      // face
      if (o.eye === 'glow') { c.rect(cx - 3, hy - 2, 3, 3, 'y'); c.rect(cx + 2, hy - 2, 3, 3, 'y'); c.set(cx - 2, hy - 1, 'Y').set(cx + 3, hy - 1, 'Y'); c.line(cx - 4, hy - 4, cx - 1, hy - 3, 'e'); c.line(cx + 2, hy - 3, cx + 5, hy - 4, 'e'); }
      else if (o.eye === 'x') { c.stamp(cx - 3, hy - 2, ['e.e', '.e.', 'e.e']); c.stamp(cx + 2, hy - 2, ['e.e', '.e.', 'e.e']); }
      else { c.rect(cx - 3, hy - 2, 2, 3, 'e'); c.rect(cx + 2, hy - 2, 2, 3, 'e'); c.set(cx - 3, hy - 2, 'y'); c.set(cx + 2, hy - 2, 'y'); c.stamp(cx + 1, hy - 3, ['.ggg.', 'g...g', 'g...g', 'g...g', '.ggg.']); c.line(cx + 6, hy, cx + 7, hy + 4, 'g'); }
      // moustache + grin
      c.stamp(cx - 4, hy + 2, ['e..ee..e', '.ee..ee.']);
      if (o.mouth === 'o') c.rect(cx - 1, hy + 4, 2, 2, 'm'); else c.rect(cx - 2, hy + 4, 5, 1, 'm');
      // floating gloves
      const gy = 24 + [0, -1, 0, 1][ph];
      if (o.cast) {
        c.ball(cx + 11, 10, 2.6, 2.4, 'fFG');
        // fan of three cards
        c.poly([[cx + 8, 8], [cx + 6, 2], [cx + 9, 1], [cx + 11, 7]], 'F'); c.poly([[cx + 10, 7], [cx + 10, 0], [cx + 13, 0], [cx + 13, 7]], 'G'); c.poly([[cx + 12, 7], [cx + 14, 1], [cx + 17, 2], [cx + 15, 8]], 'F');
        c.set(cx + 11, 3, 'R').set(cx + 8, 4, 'e').set(cx + 15, 4, 'R');
        c.ball(cx - 11, gy - 2, 2.6, 2.4, 'fFG');
      } else { c.ball(cx + 11, gy, 2.6, 2.4, 'fFG'); c.ball(cx - 11, gy + 1 - (ph % 2) * 2, 2.6, 2.4, 'fFG'); }
      c.outline('o').def(name, P, 14, 35);
    };
    for (let i = 0; i < 4; i++) mk('ec_van' + (i + 1), { ph: i });
    mk('ec_van_tell', { ph: 1, cast: 1, eye: 'glow' });
    mk('ec_van_throw', { ph: 3, eye: 'glow', mouth: 'o' });
    mk('ec_van_hurt', { ph: 2, eye: 'x', mouth: 'o' });
    const CP = { o: '#1e1238', W: '#ffffff', F: '#d8d0f0', R: '#e8343c', e: '#241640' };
    A.def('ec_card1', CP, ['.ooooo.', 'oWWWWFo', 'oWRWWFo', 'oWWRWFo', 'oWRRRFo', 'oWWRWFo', 'oWWWRFo', 'oFFFFFo', '.ooooo.'], { ax: 3, ay: 9 });
    A.def('ec_card2', CP, ['..ooo..', '.oWWFo.', '.oWRFo.', '.oWRFo.', '.oRRFo.', '.oWRFo.', '.oWRFo.', '.oFFFo.', '..ooo..'], { ax: 3, ay: 9 });
    A.def('ec_card3', CP, ['...o...', '..oWo..', '..oWo..', '..oRo..', '..oRo..', '..oRo..', '..oWo..', '..oFo..', '...o...'], { ax: 3, ay: 9 });
    const poof = (name, r, n) => { const c = new Cv(26, 26); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + r; c.ball(13 + Math.cos(a) * r * 5, 13 + Math.sin(a) * r * 4.4, 4.6 - r * 1.3, 4.4 - r * 1.3, 'bcd', { lo: -0.3, hi: 0.2 }); } if (r < 1.5) c.ball(13, 13, 5 - r * 2, 5 - r * 2, 'cdd'); c.set(4, 5, 'y').set(21, 7, 'Y').set(19, 21, 'y'); c.outline('o').def(name, P, 13, 13); };
    poof('ec_poof1', 0.8, 5); poof('ec_poof2', 1.4, 6); poof('ec_poof3', 2, 6);
  }

  // ---------- Bonestack (stack of three chattering skulls) ----------
  {
    const P = { o: '#2a1e44', W: '#ffffff', e: '#1a1030', a: '#8e86b0', b: '#e4dece', c: '#fffdf0', d: '#ffffff', k: '#3a2a54', g: '#6aff8a', G: '#c8ffd0', t: '#fff8e0', s: '#b8b0c8', y: '#ffd23a', Y: '#fff6a0', O: '#ff8a2a', w: '#f0e8d0', x: '#d0c4a8', r: '#ff5a6a' };
    const mk = (name, o) => {
      const c = new Cv(22, 26), cx = 11, top = 9, jaw = o.jaw || 0;
      // candle on top (only the top skull)
      if (o.candle) {
        c.rect(cx - 1, top - 5, 3, 5, 'w'); c.rect(cx + 1, top - 5, 1, 5, 'x'); c.set(cx - 2, top - 1, 'w').set(cx + 2, top - 2, 'w');
        const f = o.candle; c.poly([[cx - 1.5, top - 5], [cx + (f === 1 ? -0.5 : 1), top - 9.5], [cx + 2.5, top - 5]], 'O'); c.set(cx, top - 6, 'y').set(cx + (f === 1 ? 0 : 1), top - 7, 'Y');
      }
      // feet (only the bottom skull): two little bones
      if (o.feet !== undefined) { const f = o.feet; const l = [0, -1, 0, 0][f], r = [0, 0, 0, -1][f]; c.rect(cx - 6 + [0, 1, 2, 1][f], 22 + l, 4, 2, 'b'); c.rect(cx + 2 - [0, 1, 2, 1][f], 22 + r, 4, 2, 'b'); c.rect(cx - 6 + [0, 1, 2, 1][f], 23 + l, 4, 1, 'a'); c.rect(cx + 2 - [0, 1, 2, 1][f], 23 + r, 4, 1, 'a'); }
      // jaw
      c.rect(cx - 5, top + 9 + jaw, 11, 3, 'b'); c.rect(cx + 3, top + 9 + jaw, 3, 3, 'a'); c.rect(cx - 4, top + 9 + jaw, 9, 1, 't');
      for (let x = -4; x < 5; x += 2) c.set(cx + x + 1, top + 9 + jaw, 'k');
      if (jaw) { c.rect(cx - 4, top + 8, 9, jaw + 1, 'e'); c.set(cx, top + 9, 'r').set(cx + 1, top + 9, 'r'); }
      // cranium
      c.ball(cx, top + 3, 8.4, 6.6, 'abcd');
      c.rect(cx - 6, top + 6, 13, 3, 'b'); c.rect(cx + 4, top + 5, 3, 4, 'a'); c.rect(cx - 5, top + 8, 11, 1, 't'); for (let x = -4; x < 5; x += 2) c.set(cx + x + 1, top + 8, 'k');
      // cracks
      c.set(cx + 4, top - 2, 'a').set(cx + 5, top - 1, 'a').set(cx + 4, top, 'a');
      // sockets with glowing pupils
      const mad = o.eye === 'mad';
      c.ell(cx - 2.5, top + 3.5, 2.6, 2.6, 'e'); c.ell(cx + 4, top + 3.5, 2.6, 2.6, 'e');
      if (o.eye === 'x') { c.set(cx - 3, top + 3, 'a').set(cx + 4, top + 3, 'a'); }
      else { c.set(cx - 2, top + 3, 'g').set(cx - 2, top + 4, 'g').set(cx - 1, top + 3, 'G'); c.set(cx + 4, top + 3, 'g').set(cx + 4, top + 4, 'g').set(cx + 5, top + 3, 'G'); }
      if (mad) { c.line(cx - 6, top, cx - 1, top + 2, 'k'); c.line(cx + 2, top + 2, cx + 7, top, 'k'); }
      c.set(cx + 1, top + 6, 'k').set(cx, top + 7, 'k').set(cx + 1, top + 7, 'k');
      c.outline('o').def(name, P, 11, 25);
    };
    mk('ec_skull1', {}); mk('ec_skull2', { jaw: 2 }); mk('ec_skull_mad', { jaw: 1, eye: 'mad' });
    mk('ec_skull_top1', { candle: 1 }); mk('ec_skull_top2', { candle: 2, jaw: 2 });
    for (let i = 0; i < 4; i++) mk('ec_skull_walk' + (i + 1), { feet: i, jaw: i % 2 ? 2 : 0 });
    mk('ec_skull_hurt', { eye: 'x', jaw: 2 });
    mk('ec_skull_solo1', { feet: 0, candle: 1, eye: 'mad' }); mk('ec_skull_solo2', { feet: 1, candle: 2, eye: 'mad', jaw: 2 }); mk('ec_skull_solo3', { feet: 2, candle: 1, eye: 'mad' }); mk('ec_skull_solo4', { feet: 3, candle: 2, eye: 'mad', jaw: 2 });
  }

  // ---------- Cuckoo Clock (wall clock with a spring-loaded bird) ----------
  {
    const P = { o: '#2a1631', W: '#ffffff', e: '#140c24', a: '#5a2e1c', b: '#96562c', c: '#c88848', d: '#f0c080', k: '#3a1c14', R: '#b02a3a', r: '#7a1430', p: '#e85a5a', f: '#e8e0c8', F: '#fffbe8', s: '#b8a888', y: '#ffc93a', Y: '#fff0a0', G: '#d88a18', g: '#4cb43a', L: '#b8f06a', N: '#24479c', B: '#3a8ee8', C: '#8ee0ff', O: '#ff9a3c', m: '#8e1230', t: '#ffffff' };
    const clock = (name, o) => {
      const c = new Cv(28, 36), cx = 13;
      // house body
      c.rect(cx - 9, 11, 19, 22, 'b'); c.rect(cx + 6, 11, 4, 22, 'a'); c.rect(cx - 9, 11, 2, 22, 'c'); c.rect(cx - 9, 31, 19, 2, 'a');
      c.only('b', () => { for (let y = 14; y < 31; y += 4) c.rect(cx - 7, y, 13, 1, 'a'); });
      // roof
      c.poly([[cx - 12, 12], [cx + 0.5, 0], [cx + 13, 12]], 'R'); c.only('R', () => { c.poly([[cx + 1, 1], [cx + 13, 12], [cx + 4, 12]], 'r'); c.line(cx - 10, 11, cx, 2, 'p'); for (let y = 5; y < 12; y += 3) c.rect(cx - 12, y, 26, 1, 'r'); });
      c.rect(cx - 12, 12, 26, 1, 'k');
      // dial with a face
      c.ball(cx, 20, 7, 7, 'sfF', { nospec: 1 }); c.ell(cx, 20, 5.6, 5.6, 'F'); c.only('F', () => c.ell(cx + 1.5, 21.5, 5, 5, 'f'));
      c.set(cx, 15, 'k').set(cx, 25, 'k').set(cx - 5, 20, 'k').set(cx + 5, 20, 'k');
      if (o.mad) { c.rect(cx - 3, 18, 2, 2, 'e'); c.rect(cx + 2, 18, 2, 2, 'e'); c.line(cx - 4, 16, cx - 1, 17, 'e'); c.line(cx + 1, 17, cx + 4, 16, 'e'); c.rect(cx - 2, 22, 5, 2, 'm'); c.rect(cx - 2, 22, 5, 1, 't'); }
      else if (o.eye === 'x') { c.stamp(cx - 4, 17, ['e.e', '.e.', 'e.e']); c.stamp(cx + 2, 17, ['e.e', '.e.', 'e.e']); c.rect(cx - 1, 22, 3, 2, 'm'); }
      else { c.rect(cx - 3, 18, 2, 3, 'e'); c.rect(cx + 2, 18, 2, 3, 'e'); c.set(cx - 3, 18, 'W'); c.set(cx + 2, 18, 'W'); c.stamp(cx - 2, 22, ['e...e', '.eee.']); }
      // little door under the roof
      c.rect(cx - 2, 6, 5, 5, o.open ? 'e' : 'a'); if (!o.open) { c.rect(cx - 2, 6, 5, 1, 'c'); c.set(cx + 1, 8, 'y'); } else { c.rect(cx + 3, 6, 2, 5, 'c'); }
      // side hatch the bird springs from
      c.rect(cx + 10, 15, 3, 9, 'a'); c.rect(cx + 10, 15, 3, 1, 'c'); if (o.open) c.rect(cx + 11, 17, 2, 5, 'e'); else { c.rect(cx + 11, 17, 2, 5, 'b'); c.set(cx + 12, 19, 'y'); }
      // carved leaves
      c.poly([[cx - 9, 30], [cx - 13, 27], [cx - 9, 25]], 'g'); c.set(cx - 11, 27, 'L'); c.poly([[cx - 9, 16], [cx - 12, 14], [cx - 9, 13]], 'g');
      c.outline('o').def(name, P, 13, 33);
    };
    clock('ec_clock', {}); clock('ec_clock_tell', { mad: 1 }); clock('ec_clock_open', { mad: 1, open: 1 }); clock('ec_clock_broke', { eye: 'x', open: 1 });
    { const c = new Cv(9, 9); c.ball(4.5, 4.5, 3.4, 3.4, 'GyY'); c.set(3, 3, 'W'); c.outline('o').def('ec_pend', P, 4, 4); }
    const bird = (name, o) => {
      const c = new Cv(20, 16), cx = 9, cy = 8;
      c.poly([[cx - 4, cy + 1], [cx - 9, cy - 2 + (o.wing || 0)], [cx - 8, cy + 3], [cx - 4, cy + 4]], 'N'); c.set(cx - 8, cy - 1 + (o.wing || 0), 'B');   // tail
      c.ball(cx, cy, 6, 5.4, 'NBC'); c.only('NB', () => c.ell(cx + 1, cy + 3.5, 4, 2.4, 'F'));
      c.poly([[cx - 3, cy], [cx - 6, cy + 3 - (o.wing || 0) * 2], [cx, cy + 3]], 'N'); c.set(cx - 3, cy + 1, 'C');                                       // wing
      c.set(cx - 1, cy - 6, 'p').set(cx, cy - 7, 'R').set(cx + 1, cy - 6, 'R');                                                                     // crest
      if (o.eye === 'x') c.eye(cx + 1, cy - 3, 'dizzy'); else { c.rect(cx + 1, cy - 3, 3, 3, 'W'); c.rect(cx + 2, cy - 2, 2, 2, 'e'); c.line(cx, cy - 5, cx + 4, cy - 4, 'o'); }
      if (o.open) { c.poly([[cx + 5, cy - 2], [cx + 10, cy - 3], [cx + 6, cy]], 'y'); c.poly([[cx + 5, cy + 1], [cx + 9, cy + 3], [cx + 5, cy + 3]], 'O'); c.set(cx + 6, cy, 'm').set(cx + 7, cy + 1, 'm').set(cx + 5, cy, 'm'); }
      else { c.poly([[cx + 5, cy - 2], [cx + 10, cy], [cx + 5, cy + 2]], 'y'); c.line(cx + 5, cy + 1, cx + 8, cy + 1, 'O'); }
      c.outline('o').def(name, P, 9, 15);
    };
    bird('ec_cuckoo1', {}); bird('ec_cuckoo2', { open: 1, wing: 1 }); bird('ec_cuckoo_dizzy', { eye: 'x', open: 1, wing: -1 });
  }

  // ---------- Opera Masks (tethered pair: laughing one is soft, weeping one is spiked) ----------
  {
    const mk = (name, P, o) => {
      const c = new Cv(24, 28), cx = 12, ph = o.ph || 0, sad = !!o.sad;
      // ribbons tied at the temples, rippling behind the mask (one per side, forked ends)
      const ribbon = (side) => {
        const x0 = cx + side * (o.thin ? 2 : 7.5), y0 = 9;
        let px = x0, py = y0;
        for (let i = 1; i <= 8; i++) {
          const wave = Math.sin(i * 0.9 - ph * Math.PI / 2) * (0.2 + i * 0.16), x = x0 + side * i * (o.thin ? 0.9 : 0.55), y = y0 + i * 1.05 + wave;
          c.line(px, py, x, y, i < 3 || i % 3 === 0 ? 'R' : 'r'); px = x; py = y;
        }
        c.set(px + side, py - 1, 'r').set(px + side, py + 1, 'r');       // swallow-tail end
        c.rect(x0 - 1, y0 - 1, 2, 2, 'R'); c.set(x0 - (side < 0 ? 1 : 0), y0 - 1, 'r');
      };
      ribbon(-1); ribbon(1);
      // the weeping mask wears a halo of silver thorns (reads as "don't stomp" at a glance)
      if (sad) {
        if (o.thin) { c.poly([[cx - 1.5, 6], [cx, 0], [cx + 1.5, 6]], 's'); c.poly([[cx - 1.5, 18], [cx, 25], [cx + 1.5, 18]], 's'); c.set(cx, 2, 'S').set(cx, 3, 'S'); }
        else {
          [[-8, 4, -1.5], [-4, 2, -0.6], [0, 0, 0], [4, 2, 0.6], [8, 4, 1.5]].forEach(([dx, ty, lean]) => {
            const bx = cx + dx, tx = bx + lean * 2, by = dx === 0 ? 6 : 6 + Math.abs(dx) * 0.25;
            c.poly([[bx - 2.2, by + 1], [tx, ty], [bx + 2.2, by + 1]], 's'); c.line(bx - 1, by, tx, ty + 1, 'S');
          });
          for (const side of [-1, 1]) { c.poly([[cx + side * 7, 12], [cx + side * 12, 14.5], [cx + side * 7, 17]], 's'); c.line(cx + side * 8, 13.5, cx + side * 11, 14.5, 'S'); }
        }
      }
      // face plate: broad brow tapering to a pointed chin, lit from the top left
      const w = o.thin ? 2.5 : 8.5;
      c.ball(cx, 11, w, 7.5, 'abcd', { nospec: 1 });
      c.poly([[cx - w, 11], [cx + w, 11], [cx + w * 0.82, 18], [cx + w * 0.36, 23], [cx, 24.5], [cx - w * 0.36, 23], [cx - w * 0.82, 18]], 'b');
      c.only('b', () => { c.ell(cx + w * 0.75, 17, w * 0.55, 8, 'a'); c.ell(cx - w * 0.55, 13, w * 0.3, 4, 'c'); });
      c.only('bc', () => c.ell(cx + 1, 24.5, w * 0.6, 1.6, 'a'));
      c.set(cx - w * 0.5, 6, 'd').set(cx - w * 0.5 + 1, 5, 'd');
      if (o.thin) { c.set(cx, 12, 'a').set(cx + 1, 13, 'a'); c.outline('o').def(name, P, 12, 27); return; }
      const hurt = !!o.hurt;
      if (!sad) {
        // laughing: raised brows, eyes squeezed into happy arcs, a big open grin
        c.stamp(cx - 8, 5, ['.kkk.', 'k...k']); c.stamp(cx + 3, 5, ['.kkk.', 'k...k']);
        if (hurt) { c.stamp(cx - 7, 8, ['e.e', '.e.', 'e.e']); c.stamp(cx + 4, 8, ['e.e', '.e.', 'e.e']); }
        else { c.stamp(cx - 7, 8, ['.ee.', 'e..e', 'e..e']); c.stamp(cx + 3, 8, ['.ee.', 'e..e', 'e..e']); }
        c.rect(cx - 9, 13, 2, 1, 'p'); c.rect(cx + 7, 13, 2, 1, 'p'); c.set(cx - 8, 14, 'p').set(cx + 7, 14, 'p');
        const open = hurt ? 3 : ph % 2 ? 4 : 3;
        c.poly([[cx - 6, 14], [cx + 6, 14], [cx + 4, 14 + open * 0.8], [cx, 15 + open], [cx - 4, 14 + open * 0.8]], 'e');
        c.rect(cx - 5, 14, 11, 1, 'e'); c.rect(cx - 4, 15, 9, 1, 't'); c.set(cx - 2, 15, 'e').set(cx + 2, 15, 'e');
        c.ell(cx + 0.5, 15 + open - 0.8, 2.4, 1.1, 'm');
        c.set(cx - 7, 13, 'e').set(cx + 7, 13, 'e');
      } else {
        // weeping: brows knitted upward, drooping sockets with red glints, a quivering frown, a rolling tear
        c.line(cx - 8, 7, cx - 3, 5, 'k'); c.line(cx + 3, 5, cx + 8, 7, 'k');
        c.poly([[cx - 8, 8], [cx - 2.5, 7.5], [cx - 2.5, 11], [cx - 7, 10.5]], 'e'); c.poly([[cx + 8, 8], [cx + 2.5, 7.5], [cx + 2.5, 11], [cx + 7, 10.5]], 'e');
        if (hurt) { c.set(cx - 5, 9, 'b'); c.set(cx + 4, 9, 'b'); }
        else { c.set(cx - 4, 9, 'g').set(cx - 4, 10, 'G'); c.set(cx + 4, 9, 'g').set(cx + 4, 10, 'G'); }
        const q = ph % 2 ? 1 : 0;
        c.poly([[cx - 6, 20], [cx - 3, 16.5 + q * 0.5], [cx, 16], [cx + 3, 16.5 - q * 0.5], [cx + 6, 20], [cx + 3, 18.5], [cx, 18.2], [cx - 3, 18.5]], 'e');
        c.set(cx - 1, 17, 'm').set(cx + 1, 17, 'm');
        if (!hurt) { const ty = 11 + ph * 2; c.set(cx - 6, ty, 't').set(cx - 6, ty + 1, 'T').set(cx - 5, ty + 1, 't'); if (ph > 0) c.set(cx - 6, ty - 1, 'T'); }
      }
      c.set(cx, 11, 'a').set(cx + 1, 12, 'a').set(cx, 12, 'k');
      if (hurt) { c.line(cx - 2, 2, cx + 1, 7, 'e'); c.line(cx + 1, 7, cx - 1, 10, 'e'); }   // cracked
      c.outline('o').def(name, P, 12, 27);
    };
    const gold = { o: '#3a1e28', e: '#2a1020', a: '#c0700e', b: '#ffbe2a', c: '#ffe680', d: '#ffffff', r: '#b0203a', R: '#ff6a7a', p: '#ff7a6a', t: '#ffffff', m: '#e8343c', k: '#8a4a12', s: '#a2a6c8', S: '#eef0ff', g: '#ff3a4a', G: '#ffb0a0', T: '#8ee0ff' };
    const blue = { o: '#141a44', e: '#0c1030', a: '#2a44a0', b: '#5a8af0', c: '#a8d0ff', d: '#ffffff', r: '#4a2a8a', R: '#a07af0', p: '#8a9af0', t: '#e8fbff', T: '#8ee0ff', m: '#3a1040', k: '#0c1030', s: '#9aa2d0', S: '#f4f6ff', g: '#ff3a4a', G: '#ffb0a0' };
    for (let i = 0; i < 4; i++) { mk('ec_mask_joy' + (i + 1), gold, { ph: i }); mk('ec_mask_woe' + (i + 1), blue, { ph: i, sad: 1 }); }
    mk('ec_mask_joy_thin', gold, { thin: 1, ph: 1 }); mk('ec_mask_woe_thin', blue, { thin: 1, ph: 1, sad: 1 });
    mk('ec_mask_joy_hurt', gold, { hurt: 1, ph: 1 }); mk('ec_mask_woe_hurt', blue, { hurt: 1, ph: 0, sad: 1 });
  }
})();
