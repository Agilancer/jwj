'use strict';
/* Art for the 14 hittable blocks (src/blocks.js). Every block shares the lucky block's build
   (src/tiles.js paintLucky): a dark rounded outline, a two-step bevel lit from the top left,
   corner rivets, and an icon with a one-pixel drop shadow that tells you what the block does.
   Frames are generated from small grids so the bevels stay identical across all fourteen. */
(() => {
  const A = J.art;
  const OUT = '#2a1631';

  // ---------- grid helpers ----------
  const grid = (w, h, ch = '.') => Array.from({ length: h }, () => Array(w).fill(ch));
  const rowsOf = (s) => (Array.isArray(s) ? s : s.split('\n').map((r) => r.trim()).filter((r) => r.length));
  // the bevelled block body: o outline, 4 highlight, 3 light, 2 body, 5 under-shade, 1 dark
  function body(w = 16, h = 16, o = {}) {
    const g = grid(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let c = '2';
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) c = 'o';
      else if ((x === 1 && y === h - 2) || (x === w - 2 && y === 1)) c = '2';
      else if (x === 1 || y === 1) c = '4';
      else if (x === w - 2 || y === h - 2) c = '1';
      else if (x === 2 || y === 2) c = '3';
      else if (x === w - 3 || y === h - 3) c = '5';
      if ((x === 0 || x === w - 1) && (y === 0 || y === h - 1)) c = '.';
      g[y][x] = c;
    }
    if (o.rivets !== false) for (const [cx, cy] of o.rivets || [[3, 3], [w - 5, 3], [3, h - 5], [w - 5, h - 5]]) { g[cy][cx] = '4'; g[cy + 1][cx + 1] = '1'; }
    return g;
  }
  // stamp a grid of chars ('.' = clear) at (x, y); `sh` = drop-shadow char one pixel down-right
  function stamp(g, x0, y0, rows, sh) {
    rows = rowsOf(rows);
    const put = (x, y, c) => { if (g[y] && x >= 0 && x < g[y].length) g[y][x] = c; };
    if (sh) rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') put(x0 + x + 1, y0 + y + 1, sh); });
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') put(x0 + x, y0 + y, r[x]); });
    return g;
  }
  // rows from a per-pixel function f(dx, dy, dist) on a w x h grid centred on (cx, cy)
  const field = (w, h, cx, cy, f) => {
    const out = [];
    for (let y = 0; y < h; y++) { let r = ''; for (let x = 0; x < w; x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy; r += f(dx, dy, Math.hypot(dx, dy), x, y) || '.'; } out.push(r); }
    return out;
  };
  // 4-neighbour outline of `ch` around everything opaque
  const ring = (rows, ch) => {
    rows = rowsOf(rows); const h = rows.length, w = rows[0].length, g = rows.map((r) => r.split('')), o = g.map((r) => r.slice());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === '.' && ((x > 0 && g[y][x - 1] !== '.') || (x < w - 1 && g[y][x + 1] !== '.') || (y > 0 && g[y - 1][x] !== '.') || (y < h - 1 && g[y + 1][x] !== '.'))) o[y][x] = ch;
    return o.map((r) => r.join(''));
  };
  // pixel line on a grid
  const line = (g, x0, y0, x1, y1, c) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); if (g[y] && g[y][x] !== undefined) g[y][x] = c; }
  };
  const ramp = (d1, d5, b2, l3, h4) => ({ o: OUT, 1: d1, 5: d5, 2: b2, 3: l3, 4: h4 });
  const def = (name, pal, g, ax, ay) => { const rows = g.map((r) => (Array.isArray(r) ? r.join('') : r)); const d = A.def(name, pal, rows); d.ax = ax ?? (d.w >> 1); d.ay = ay ?? d.h; return d; };

  // spent twin: every colour mapped by brightness onto the used-block browns (icons stay as dents)
  const USED = ['#4a2e24', '#6e4632', '#8e6244', '#a87a54', '#c49a6c'];
  const lum = (c) => { const [r, g, b] = J.hex(c); return r * 0.3 + g * 0.55 + b * 0.15; };
  function spent(name, base) {
    const b = A.defs[base], pal = {};
    for (const k in b.pal) { const c = b.pal[k]; pal[k] = c === OUT ? OUT : USED[Math.min(4, Math.floor(lum(c) / 52))]; }
    const d = A.def(name, pal, b.rows); d.ax = b.ax; d.ay = b.ay; return d;
  }

  // =============================== 1. CLOCK ===============================
  // an alarm-clock dial; the minute hand sweeps through eight positions (frames 0-7)
  const PCLOCK = Object.assign(ramp('#1c2a7a', '#2a44a8', '#3a66d6', '#7aa8ff', '#d8ecff'), {
    s: '#141c5c', w: '#fff4dc', W: '#ffffff', v: '#d0c4e4', n: '#22285a', h: '#2a1631', r: '#ff4a5a', y: '#ffd84a', b: '#ffc02a', B: '#a8640e',
  });
  const HANDS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  function clockFrame(k, opts = {}) {
    const g = body(16, 16, { rivets: [[3, 11], [11, 11]] });
    // bells on the shoulders, then the dial (centre pixel 7,8)
    stamp(g, 2, 2, ['.bb', 'bbB'], null); stamp(g, 11, 2, ['bb.', 'Bbb'], null);
    const dial = field(11, 11, 5.5, 5.5, (dx, dy, d) => (d < 4.2 ? (dx + dy > 3.2 ? 'v' : dx + dy < -4 ? 'W' : 'w') : d < 5.3 ? 'n' : ''));
    // drop shadow then dial
    dial.forEach((r, y) => { for (let x = 0; x < 11; x++) if (r[x] !== '.') { const gy = 3 + y + 1, gx = 2 + x + 1; if (g[gy] && gx < 15 && (dial[y + 1] === undefined || dial[y + 1][x + 1] === '.' || dial[y + 1][x + 1] === undefined)) g[gy][gx] = 's'; } });
    stamp(g, 2, 3, dial, null);
    // hour ticks
    g[4][7] = 'n'; g[12][7] = 'n'; g[8][3] = 'n'; g[8][11] = 'n';
    // hands: hour hand fixed toward 10 o'clock, minute hand at k * 45 degrees
    const [hx, hy] = HANDS[opts.hour ?? 7];
    line(g, 7, 8, 7 + hx * 2, 8 + hy * 2, 'h');
    const [mx, my] = HANDS[k];
    line(g, 7, 8, 7 + mx * 3, 8 + my * 3, opts.second ? 'r' : 'h');
    g[8 + my * 3][7 + mx * 3] = 'r';
    g[8][7] = 'y';
    return g;
  }
  for (let k = 0; k < 8; k++) def('blk_clock' + k, PCLOCK, clockFrame(k));
  spent('blk_clock_spent', 'blk_clock0');

  // =============================== 2. SLOT ===============================
  // a red casino block with a gold-rimmed reel window (faces are drawn into it by blocks.js)
  // and three bulbs underneath that chase (frames 0-2)
  const PSLOT = Object.assign(ramp('#6e0e26', '#a01a34', '#d42e3e', '#ff7a6a', '#ffd0c0'), {
    k: '#1a0e24', g: '#ffc02a', G: '#a8580e', Y: '#fff4a0', b: '#5a1a2e', B: '#fff4a0', c: '#ffe27a',
  });
  function slotFrame(k) {
    const g = body(16, 16, { rivets: false });
    // window frame: gold rim around a dark slot (the reel shows through x 4..11, y 3..10)
    for (let y = 2; y <= 11; y++) for (let x = 3; x <= 12; x++) {
      const edge = x === 3 || x === 12 || y === 2 || y === 11;
      g[y][x] = edge ? (y === 2 || x === 3 ? 'Y' : 'G') : 'k';
    }
    g[2][3] = 'g'; g[11][12] = 'G';
    // bulbs
    [5, 8, 11].forEach((x, i) => { const on = i === k; g[13][x - 1] = on ? 'B' : 'b'; g[13][x] = on ? 'c' : 'b'; });
    return g;
  }
  for (let k = 0; k < 3; k++) def('blk_slot' + k, PSLOT, slotFrame(k));
  spent('blk_slot_spent', 'blk_slot0');
  // reel faces, 8x8 (the reel paper is drawn by code behind them)
  const PFACE = Object.assign({}, { o: OUT, y: '#ffd84a', Y: '#fff4a0', d: '#c07a10', r: '#ff3048', R: '#a8102e', W: '#ffffff', g: '#5ad04a', G: '#1d7a3a', p: '#ff5aa8', b: '#3a8ee8', c: '#8ee0ff', s: '#f4f0f8', S: '#a8a0c0', k: '#2a1631' });
  def('blk_face_coin', PFACE, rowsOf(`
    ..oooo..
    .oYyyyo.
    oYyddyyo
    oyydyydo
    oyydyydo
    oyydyydo
    .oyyydo.
    ..oooo..`), 4, 8);
  def('blk_face_heart', PFACE, rowsOf(`
    .oo..oo.
    oWro.rro
    orrrorrR
    orrrrrRR
    .orrrRRo
    ..orRRo.
    ...oRo..
    ....o...`), 4, 8);
  def('blk_face_1up', PFACE, rowsOf(`
    .oooooo.
    oGgggggo
    oggWgggG
    ogWWgggG
    oggWgggG
    oggWgggG
    oGgWWgGG
    .oooooo.`), 4, 8);
  def('blk_face_power', PFACE, rowsOf(`
    ...oo...
    ...oYo..
    .ooYYooo
    oYYYYYYo
    .oYpYpo.
    .oYYYYo.
    oYYooYYo
    ooo..ooo`), 4, 8);
  def('blk_face_skull', PFACE, rowsOf(`
    .oooooo.
    osssssso
    osksskSo
    oskksskS
    ossSsSSo
    .osssSo.
    .osososo
    ..ooooo.`), 4, 8);
  // lever on the right flank: up and pulled
  const PLEV = { o: OUT, r: '#ff4a5a', R: '#a8102e', W: '#ffd0d0', s: '#c8c8e0', S: '#6a6a8a' };
  def('blk_lever0', PLEV, rowsOf(`
    .oo.
    oWro
    orRo
    .oo.
    .os.
    .os.
    .oSo
    .oSo
    ooSo
    oSSo`), 1, 10);
  def('blk_lever1', PLEV, rowsOf(`
    ....
    ....
    ....
    .oo.
    oWro
    orRo
    .ooo
    .oSo
    ooSo
    oSSo`), 1, 10);

  // =============================== 3. QUAKE ===============================
  // cracked bedrock with a live seismograph line; it shrinks with every charge used
  const PQUAKE = Object.assign(ramp('#5a2414', '#7e3a1c', '#b85a24', '#f09040', '#ffd890'), {
    z: '#ff8a2a', y: '#ffe27a', Y: '#ffffff', s: '#4a1a0e', c: '#3a1408', p: '#ffe27a', P: '#ff8a2a', q: '#4a1a0e',
  });
  // a glowing fissure splits the rock; its core pulses (frames 0-2)
  const FISS = rowsOf(`
    ......cz..
    .....czc..
    .....zyc..
    ....czc...
    ...czyc...
    ..czyyzc..
    ..cc.czyc.
    ......czc.
    ......cyz.
    .......c..`);
  function quakeFrame(size, k, charges) {
    const g = body(size, size, { rivets: size >= 14 ? [[3, 3], [size - 5, 3]] : false });
    const sc = size / 16, glow = ['y', 'z', 'Y'][k];
    const f = FISS.map((r) => r.replace(/y/g, glow));
    if (size === 16) stamp(g, 3, 2, f, null);
    else if (size === 14) stamp(g, 2, 2, f.slice(1, 10).map((r) => r.slice(0, 10)), null);
    else stamp(g, 2, 2, f.slice(2, 9).map((r) => r.slice(1, 9)), null);
    void sc;
    // charge pips along the bottom
    for (let i = 0; i < 3; i++) { const x = Math.round(size / 2) - 3 + i * 2; if (g[size - 3]) g[size - 3][x] = i < charges ? 'p' : 'q'; }
    return g;
  }
  [[16, 3], [14, 2], [12, 1]].forEach(([s, c]) => { for (let k = 0; k < 3; k++) def('blk_quake' + c + '_' + k, PQUAKE, quakeFrame(s, k, c)); });
  // spent: a little lump of rubble
  def('blk_quake0', PQUAKE, rowsOf(`
    ..oooooo..
    .o4433332o
    o43322225o
    o3c22c225o
    o322c2225o
    o22222c25o
    o25222255o
    .o5511111o
    ..oooooooo`).map((r) => r.padEnd(10, '.')));
  spent('blk_quake_spent', 'blk_quake0');

  // =============================== 4. FROST ===============================
  // an ice block with a snowflake; icicles hang below the block (sprite is 19 tall, anchored at 16)
  const PFROST = Object.assign(ramp('#1e4a9a', '#2a6ac8', '#4aa0ea', '#a8e4ff', '#ffffff'), {
    f: '#ffffff', F: '#c8f0ff', s: '#183c86', i: '#c8f0ff', I: '#6ab0ec', g: '#ffffff',
  });
  const FLAKE = rowsOf(`
    ...f.f.f...
    ....fff....
    .f..fFf..f.
    ..ff.f.ff..
    ...fFfFf...
    .ffFfWfFff.
    ...fFfFf...
    ..ff.f.ff..
    .f..fFf..f.
    ....fff....
    ...f.f.f...`);
  // glint positions travel around the arms (frames 0-3)
  const GLINT = [[5, 0], [9, 2], [10, 5], [1, 8]];
  function frostFrame(k) {
    const g = body(16, 16, { rivets: false });
    stamp(g, 2, 2, FLAKE.map((r) => r.replace('W', 'f')), 's');
    const [gx, gy] = GLINT[k]; g[2 + gy][2 + gx] = 'g';
    if (k === 1 || k === 3) g[7][7] = 'F';
    // icicles
    const out = g.concat([Array(16).fill('.'), Array(16).fill('.'), Array(16).fill('.')]);
    const ice = (x, n) => { for (let i = 0; i < n; i++) { out[15 + i][x] = i === n - 1 ? 'o' : 'I'; out[15 + i][x - 1] = i < n - 1 ? 'o' : out[15 + i][x - 1]; out[15 + i][x + 1] = i < n - 1 ? 'o' : out[15 + i][x + 1]; } out[15][x] = 'i'; };
    ice(4, 3); ice(10, 2); ice(12, 3);
    for (const x of [4, 10, 12]) out[15][x] = 'I';
    return out;
  }
  for (let k = 0; k < 4; k++) def('blk_frost' + k, PFROST, frostFrame(k), 8, 16);
  spent('blk_frost_spent', 'blk_frost0');

  // =============================== 5. MAGNET ===============================
  // a red horseshoe magnet, tips down, with field arcs that pulse (frames 0-2)
  const PMAG = Object.assign(ramp('#2e2e4e', '#46466e', '#68689a', '#a8acd0', '#eef0ff'), {
    m: '#e8343c', M: '#8e1230', H: '#ff9a8a', t: '#eef0ff', T: '#9a9ab8', s: '#22223e', f: '#8ee0ff', F: '#4a8ae8',
  });
  const HORSE = rowsOf(`
    ..oooooo..
    .oHmmmmMo.
    oHmMooMmMo
    omMo..oMmo
    omMo..oMmo
    omMo..oMmo
    otTo..otTo
    otTo..otTo
    oooo..oooo`);
  function magFrame(k) {
    const g = body(16, 16, { rivets: false });
    stamp(g, 3, 2, HORSE, 's');
    // field arcs under the tips grow outwards
    const arcs = [[[4, 12], [11, 12]], [[3, 12], [4, 13], [11, 13], [12, 12]], [[2, 11], [3, 13], [12, 13], [13, 11]]][k];
    for (const [x, y] of arcs) if (g[y] && g[y][x] !== 'o') g[y][x] = k === 2 ? 'F' : 'f';
    return g;
  }
  for (let k = 0; k < 3; k++) def('blk_magnet' + k, PMAG, magFrame(k));
  spent('blk_magnet_spent', 'blk_magnet0');

  // =============================== 6. HEART ===============================
  // a heart that beats: rest (9x8) and beat (11x10)
  const PHEART = Object.assign(ramp('#8a1a4e', '#b82a66', '#e2508a', '#ff9ac0', '#ffe2f0'), {
    r: '#ff3048', R: '#b8122e', k: '#4a0a22', W: '#ffffff', w: '#ff9aa8', s: '#6a1040',
  });
  const H0 = rowsOf(`
    .kk...kk.
    kWwk.krrk
    kwrrkrrRk
    krrrrrrRk
    .krrrrRk.
    ..krrRk..
    ...kRk...
    ....k....`);
  const H1 = rowsOf(`
    .kkk...kkk.
    kwWwk.krrrk
    kwwrrkrrrRk
    kwrrrrrrrRk
    krrrrrrrRRk
    .krrrrrrRk.
    ..krrrrRk..
    ...krrRk...
    ....kRk....
    .....k.....`);
  function heartFrame(big) {
    const g = body(16, 16, { rivets: big ? false : [[3, 12], [11, 12]] });
    const h = big ? H1 : H0, w = h[0].length, hh = h.length;
    const x0 = big ? 2 : 3, y0 = big ? 3 : 4;
    stamp(g, x0, y0, h, 's');
    return g;
  }
  def('blk_heart0', PHEART, heartFrame(false));
  def('blk_heart1', PHEART, heartFrame(true));
  spent('blk_heart_spent', 'blk_heart0');
  // the heart that flies to Jamie
  def('blk_heartfly', PHEART, H1.map((r) => r), 5, 10);

  // =============================== 7. BRIDGE ===============================
  // a wooden block with iron bands; a rolled plank and an arrow show which way the bridge unrolls
  const PBRIDGE = Object.assign(ramp('#4e2c18', '#6e4228', '#9a6a44', '#c8955a', '#f0cc90'), {
    n: '#a2a6c8', N: '#5a5a78', p: '#f0cc90', P: '#b07a48', q: '#7a4a28', a: '#fff6e0', s: '#3a2010', A: '#ffd84a',
  });
  function bridgeFrame(dir, k) {
    const g = body(16, 16, { rivets: false });
    // iron bands top and bottom with rivets
    for (let x = 1; x <= 14; x++) { g[3][x] = x === 1 || x === 14 ? g[3][x] : 'n'; g[12][x] = x === 1 || x === 14 ? g[12][x] : 'N'; }
    g[3][3] = 'a'; g[3][12] = 'a'; g[12][3] = 'n'; g[12][12] = 'n';
    if (dir === 'u') {
      // a little ladder and an up arrow
      const lad = rowsOf(`
        .A.
        AAA
        .A.
        .A.`);
      stamp(g, 3, 4 - k, ['P...P', 'PqqqP', 'P...P', 'PqqqP', 'P...P', 'PqqqP', 'P...P'], 's');
      stamp(g, 10, 5 - k, lad.map((r) => r.replace(/A/g, 'a')), 's');
      return g;
    }
    // an arrow over a little run of planks: which way the bridge unrolls
    stamp(g, 3 + k, 4, ['....a..', 'aaaaaa.', 'aaaaaaa', 'aaaaaa.', '....a..'], 's');
    stamp(g, 2, 9, ['pPp.pPp.pP', 'qqq.qqq.qq'], 's');
    return g;
  }
  // the block itself is leaf green (wood-brown would read as an already-used block)
  const PBRIDGEB = Object.assign({}, PBRIDGE, ramp('#174a2a', '#22663a', '#36904a', '#6cc45c', '#c8f2a0'));
  for (let k = 0; k < 2; k++) { def('blk_bridge_r' + k, PBRIDGEB, bridgeFrame('r', k)); def('blk_bridge_u' + k, PBRIDGEB, bridgeFrame('u', k)); }
  A.mirrorDef('blk_bridge_l0', 'blk_bridge_r0'); A.mirrorDef('blk_bridge_l1', 'blk_bridge_r1');
  for (const n of ['blk_bridge_l0', 'blk_bridge_l1']) { A.defs[n].ax = 8; A.defs[n].ay = 16; }
  spent('blk_bridge_r_spent', 'blk_bridge_r0'); spent('blk_bridge_l_spent', 'blk_bridge_l0'); spent('blk_bridge_u_spent', 'blk_bridge_u0');
  // bridge pieces: a plank (16x6) with rope rails, and a rope-ladder segment (16x16)
  def('blk_plank', PBRIDGE, rowsOf(`
    oooooooooooooooo
    o4pppppppppppp3o
    o3pPPPPPPPPPPP2o
    oqqqqqqqqqqqqqqo
    oooooooooooooooo
    .o1o........o1o.`), 8, 6);
  def('blk_plank_rolled', PBRIDGE, rowsOf(`
    .oooooo.
    oppPPPPo
    opqqqqPo
    oPqppqPo
    oPqqqqPo
    .oooooo.`), 4, 6);
  def('blk_ladder', PBRIDGE, rowsOf(`
    ..oPo....oPo....
    ..oPoooooo3o....
    ..o3pppppp3o....
    ..oPqqqqqqPo....
    ..oPoooooo3o....
    ..oPo....oPo....
    ..o3o....o3o....
    ..oPo....oPo....
    ..oPoooooo3o....
    ..o3pppppp3o....
    ..oPqqqqqqPo....
    ..oPoooooo3o....
    ..oPo....oPo....
    ..o3o....o3o....
    ..oPo....oPo....
    ..oPo....oPo....`).map((r) => '.' + r.slice(0, 15)), 8, 16);

  // =============================== 8. BALLOON ===============================
  const PBAL = Object.assign(ramp('#2c4a9e', '#3c64c4', '#5a8ae6', '#9cc4ff', '#e4f2ff'), {
    r: '#ff4a5a', R: '#b8203a', y: '#ffe04a', Y: '#d89a18', g: '#6ad84a', G: '#2a9a3a', W: '#ffffff', l: '#e8f0ff', s: '#203a80', k: '#2a1631',
  });
  const BAL = (c, C) => [`.oo.`, `o${'W'}${c}o`, `o${c}${C}o`, `.o${C}o`, '..o.'].map((r) => r);
  function balFrame(k) {
    const g = body(16, 16, { rivets: [[3, 12], [11, 12]] });
    const b1 = [0, -1, 0, 1][k], b2 = [-1, 0, 1, 0][k], b3 = [1, 0, -1, 0][k];
    // strings to a knot
    line(g, 4, 8 + b1, 7, 12, 'l'); line(g, 7, 7 + b2, 7, 12, 'l'); line(g, 10, 8 + b3, 7, 12, 'l');
    stamp(g, 2, 3 + b1, BAL('r', 'R'), 's');
    stamp(g, 9, 3 + b3, BAL('g', 'G'), 's');
    stamp(g, 5, 2 + b2, BAL('y', 'Y'), 's');
    g[12][7] = 'k'; g[13][7] = 'l';
    return g;
  }
  for (let k = 0; k < 4; k++) def('blk_balloon' + k, PBAL, balFrame(k));
  spent('blk_balloon_spent', 'blk_balloon0');
  // a single big balloon (Jamie's bunch), colour by variant
  def('blk_bal', { o: OUT, a: '#ff4a5a', A: '#b8203a', W: '#ffffff', w: '#ffb0b8', k: '#2a1631' }, rowsOf(`
    ..ooooo..
    .oWwaaao.
    oWwaaaaao
    owaaaaaAo
    oaaaaaaAo
    oaaaaaAAo
    .oaaaAAo.
    ..oaAAo..
    ...oko...
    ....o....`), 4, 10);
  A.variant('blk_bal_y', { a: '#ffe04a', A: '#d89a18', w: '#fff6b0' });
  A.variant('blk_bal_g', { a: '#6ad84a', A: '#2a9a3a', w: '#c8f8a0' });
  A.variant('blk_bal_b', { a: '#5aa8ff', A: '#2a5ad0', w: '#c8e8ff' });
  A.variant('blk_bal_p', { a: '#ff7ad8', A: '#c0308a', w: '#ffd0f0' });

  // =============================== 9. BOMB ===============================
  // iron block with hazard-striped bands and a cartoon bomb; the fuse spark flickers (0-1),
  // 'blk_bomb_lit' is the hot red warning frame
  const PBOMB = Object.assign(ramp('#1c1c2e', '#2c2c44', '#40405c', '#6e6e90', '#a8a8cc'), {
    b: '#2a2440', B: '#544e78', W: '#d8d8f0', f: '#c8955a', y: '#ffe27a', Y: '#ffffff', r: '#ff8a2a', h: '#ffc02a', H: '#2a1631', s: '#12121e',
  });
  const BOMBI = rowsOf(`
    .......fy.
    ......f.yY
    ...oooo.r.
    ..obbbbo..
    .obWBbbbo.
    obWBbbbbbo
    obBbbbbbbo
    obbbbbbbbo
    .obbbbbbo.
    ..oooooo..`);
  function bombFrame(k, lit) {
    const g = body(16, 16, { rivets: false });
    for (let x = 2; x <= 13; x++) { g[13][x] = (x >> 1) % 2 ? 'h' : 'H'; }
    let ic = BOMBI.map((r) => r);
    if (k === 1) ic = ic.map((r, i) => (i === 0 ? '.......fY.' : i === 1 ? '......f.ry' : i === 2 ? '...oooo.y.' : r));
    stamp(g, 3, 2, ic, 's');
    return g;
  }
  def('blk_bomb0', PBOMB, bombFrame(0)); def('blk_bomb1', PBOMB, bombFrame(1));
  const PBOMBL = Object.assign({}, PBOMB, { 1: '#7a1020', 5: '#a81c2c', 2: '#e8343c', 3: '#ff8a6a', 4: '#ffe0c0', b: '#5a1020', B: '#a8304a', h: '#ffffff' });
  def('blk_bomb_lit', PBOMBL, bombFrame(1));

  // =============================== 10. SEER ===============================
  // a violet block with an eye: closed (lashes), half and open (the iris is drawn by code so it can look around)
  const PSEER = Object.assign(ramp('#3a1468', '#55209a', '#7a3ac8', '#b07af0', '#ecd8ff'), {
    w: '#fff6ff', v: '#d8c4f0', l: '#2a1631', L: '#ffd84a', s: '#2a0e50', c: '#ffe27a',
  });
  const EYES = {
    closed: rowsOf(`
      ..........
      ..........
      ..........
      .l......l.
      ..llllll..
      .l..l.l..l
      ...l..l...`),
    half: rowsOf(`
      ..........
      ..........
      ...llll...
      .ll....ll.
      lvwwwwwwvl
      .llwwwwll.
      ...llll...`),
    open: rowsOf(`
      ...llll...
      .llwwwwll.
      lvwwwwwwwl
      lwwwwwwwwl
      lvwwwwwwvl
      .llvwwvll.
      ...llll...`),
  };
  for (const [n, e] of Object.entries(EYES)) {
    const g = body(16, 16, { rivets: [[3, 12], [11, 12]] });
    stamp(g, 3, 4, e, 's');
    // a little crown of three stars over the eye
    g[2][7] = 'c'; g[3][5] = n === 'closed' ? '3' : 'c'; g[3][9] = n === 'closed' ? '3' : 'c';
    def('blk_seer_' + n, PSEER, g);
  }
  spent('blk_seer_spent', 'blk_seer_closed');

  // =============================== 11. PINATA ===============================
  // a paper pinata block: fringed stripes and a face that gets battered (stages 0-4)
  const PPIN = {
    o: OUT, a: '#ff5aa8', A: '#c0307a', b: '#ffd84a', B: '#d8961a', c: '#4ad8e0', C: '#1a96b0', d: '#ff8a3a', D: '#c8501a', e: '#2a1631', w: '#ffffff',
    k: '#ff9ab0', t: '#fff4a0', T: '#ffc02a', x: '#5a2a4a', W: '#e8e0f0',
  };
  const STRIPES = ['a', 'b', 'c', 'd'];
  function pinFrame(stage) {
    const g = grid(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const band = Math.floor((y - 1) / 4), c = STRIPES[((band % 4) + 4) % 4];
      // fringe: the lower edge of each band has notches of its darker tone
      const ly = (y - 1) % 4;
      let ch = ly === 3 && (x + band) % 2 === 0 ? c.toUpperCase() : c;
      if (ly === 0 && x % 3 === 1) ch = c.toUpperCase();
      if (x === 0 || y === 0 || x === 15 || y === 15) ch = 'o';
      else if (x === 14 || y === 14) ch = c.toUpperCase();
      if ((x === 0 || x === 15) && (y === 0 || y === 15)) ch = '.';
      g[y][x] = ch;
    }
    // face (stage-dependent)
    const eyes = [
      [[5, 6], [5, 7], [10, 6], [10, 7]],
      [[5, 6], [5, 7], [9, 7], [10, 7], [11, 7]],
      [[4, 7], [5, 7], [6, 7], [9, 7], [10, 7], [11, 7]],
      [[4, 6], [6, 6], [5, 7], [4, 8], [6, 8], [9, 6], [11, 6], [10, 7], [9, 8], [11, 8]],
      [[4, 6], [6, 6], [5, 7], [4, 8], [6, 8], [9, 6], [11, 6], [10, 7], [9, 8], [11, 8]],
    ][stage];
    for (const [x, y] of eyes) g[y][x] = 'e';
    if (stage === 0) { g[6][5] = 'w'; g[6][10] = 'w'; }
    // cheeks + mouth
    g[9][3] = 'k'; g[9][12] = 'k';
    const mouth = [[[6, 10], [7, 11], [8, 11], [9, 10]], [[6, 10], [7, 10], [8, 10], [9, 11]], [[6, 11], [7, 10], [8, 10], [9, 11]], [[6, 11], [7, 10], [8, 11], [9, 10]], [[6, 10], [7, 11], [8, 10], [9, 11]]][stage];
    for (const [x, y] of mouth) g[y][x] = 'e';
    // damage: patches, tears and a gold peek inside
    if (stage >= 1) { g[3][12] = 'W'; g[3][13] = 'x'; g[4][12] = 'x'; }
    if (stage >= 2) { g[12][3] = 'x'; g[13][3] = 'x'; g[13][4] = 'x'; g[2][4] = 'W'; g[2][5] = 'W'; }
    if (stage >= 3) { g[11][12] = 't'; g[12][12] = 'T'; g[12][11] = 't'; g[11][13] = 'x'; g[13][12] = 'x'; }
    if (stage >= 4) { g[4][2] = 't'; g[5][2] = 'T'; g[4][3] = 'x'; g[1][8] = 'x'; g[2][8] = 't'; g[13][8] = 't'; g[13][9] = 'T'; }
    return g;
  }
  for (let s = 0; s < 5; s++) def('blk_pinata' + s, PPIN, pinFrame(s));

  // =============================== 12. DOMINO ===============================
  // ivory face, a brass pin on the dividing line, pips; the back (dark, gold star) is the toppled state
  const PDOM = Object.assign(ramp('#8a7a68', '#b8a890', '#e8dcc8', '#fff6e0', '#ffffff'), { k: '#2a1631', K: '#6a5a6a', g: '#ffc02a', G: '#a8580e', s: '#c8b8a0' });
  const PIPS = {
    0: [], 1: [[7, 3]], 2: [[4, 2], [10, 4]], 3: [[4, 2], [7, 3], [10, 4]], 4: [[4, 2], [10, 2], [4, 4], [10, 4]],
    5: [[4, 2], [10, 2], [7, 3], [4, 4], [10, 4]], 6: [[4, 1], [7, 1], [10, 1], [4, 4], [7, 4], [10, 4]],
  };
  const DOM_FACES = [[1, 2], [3, 4], [5, 6], [2, 5], [6, 1], [4, 3]];
  function domFrame(a, b) {
    const g = body(16, 16, { rivets: false });
    for (let x = 2; x <= 13; x++) { g[7][x] = 'K'; g[8][x] = 's'; }
    g[7][7] = 'g'; g[7][8] = 'G'; g[8][7] = 'G';
    const pip = (x, y) => { g[y][x] = 'k'; g[y][x + 1] = 'k'; g[y + 1][x] = 'k'; g[y + 1][x + 1] = 'K'; };
    for (const [x, y] of PIPS[a]) pip(x - 1 + 1, y + 1);
    for (const [x, y] of PIPS[b]) pip(x - 1 + 1, y + 8);
    return g;
  }
  DOM_FACES.forEach(([a, b], i) => def('blk_domino' + i, PDOM, domFrame(a, b)));
  const PDOMB = Object.assign(ramp('#1a1428', '#2a2240', '#3e3456', '#5e5480', '#8a84b0'), { g: '#ffc02a', G: '#a8580e', Y: '#fff4a0', s: '#100a1c' });
  {
    const g = body(16, 16);
    stamp(g, 5, 5, ['..Y..', '.gYg.', 'YYgGG', '.gGg.', '..G..'].map((r) => r), 's');
    def('blk_domino_back', PDOMB, g);
  }
  // the edge-on frame of a flip (4 px wide)
  def('blk_domino_edge', PDOM, rowsOf(`
    .oo.
    o43o
    o32o
    o32o
    o32o
    o32o
    o32o
    oKKo
    o32o
    o32o
    o32o
    o32o
    o32o
    o32o
    o21o
    .oo.`), 2, 16);

  // =============================== 13. LIFT ===============================
  // teal machine block: chevrons light up in sequence (frames 0-2), jets in the base
  const PLIFT = Object.assign(ramp('#12424a', '#1a6068', '#22888a', '#4ac8b0', '#c0ffe8'), {
    c: '#fff6a0', h: '#7ae8c0', C: '#0e3a40', s: '#0a2e34', n: '#3a3a58', N: '#8a8aa8', y: '#ffc02a', Y: '#2a1631',
  });
  const CHEV = ['...c...', '..ccc..', '.cc.cc.', 'cc...cc'];
  function liftFrame(k) {
    const g = body(16, 16, { rivets: false });
    // hazard tread along the top
    for (let x = 2; x <= 13; x++) g[2][x] = (x >> 1) % 2 ? 'y' : 'Y';
    for (let i = 0; i < 3; i++) {
      const lvl = (2 - i), on = k === lvl, dim = (k + 1) % 3 === lvl;
      stamp(g, 4, 4 + i * 3, CHEV.map((r) => r.replace(/c/g, on ? 'c' : dim ? 'h' : 'C')), i === 2 ? 's' : null);
    }
    // nozzles
    g[14][4] = 'N'; g[14][5] = 'n'; g[14][10] = 'N'; g[14][11] = 'n';
    return g;
  }
  for (let k = 0; k < 3; k++) def('blk_lift' + k, PLIFT, liftFrame(k));
  def('blk_jet0', { o: OUT, y: '#fff6a0', r: '#ff8a2a', w: '#ffffff' }, rowsOf(`
    owwo
    .yy.
    .ry.
    ..r.`), 2, 0);
  def('blk_jet1', { o: OUT, y: '#fff6a0', r: '#ff8a2a', w: '#ffffff' }, rowsOf(`
    owwo
    .yy.
    .yr.
    .rr.
    .r..`), 2, 0);

  // =============================== 14. DISCO ===============================
  // a mirror ball on a magenta block; glints and coloured flecks travel over the facets (frames 0-3)
  const PDISCO = Object.assign(ramp('#4a1460', '#6a1c88', '#9a2ab8', '#d060e8', '#ffd0ff'), {
    a: '#f0f4ff', b: '#a8b4d8', c: '#5a6488', W: '#ffffff', p: '#ff5aa8', q: '#4ad8e0', r: '#ffe04a', s: '#300a40', k: '#2a1631', h: '#c8c8e0',
  });
  function discoFrame(k) {
    const g = body(16, 16, { rivets: [[3, 12], [11, 12]] });
    g[2][7] = 'h'; g[3][7] = 'h';
    const ball = field(10, 10, 5, 5, (dx, dy, d, x, y) => {
      if (d > 4.9) return '';
      if (d > 4.2) return 'k';
      const lit = -dx - dy, chk = ((x + (y >> 1) * 1) & 1) ^ ((y >> 1) & 1);
      return lit > 2.5 ? (chk ? 'a' : 'b') : lit > -2 ? (chk ? 'b' : 'a') : (chk ? 'c' : 'b');
    });
    stamp(g, 3, 4, ball, 's');
    const fl = [[[5, 6, 'W'], [9, 9, 'p'], [6, 11, 'q']], [[6, 6, 'W'], [10, 7, 'q'], [5, 10, 'r']], [[7, 5, 'W'], [9, 11, 'r'], [4, 8, 'p']], [[5, 7, 'W'], [10, 10, 'p'], [8, 6, 'q']]][k];
    for (const [x, y, c] of fl) if (g[y][x] !== 'k') g[y][x] = c;
    return g;
  }
  for (let k = 0; k < 4; k++) def('blk_disco' + k, PDISCO, discoFrame(k));
  spent('blk_disco_spent', 'blk_disco0');
  // the big mirror ball that drops in during the party (24x24, generated)
  {
    const rows = field(23, 23, 11.5, 11.5, (dx, dy, d, x, y) => {
      if (d > 11.4) return '';
      if (d > 10.4) return 'k';
      const lit = -dx - dy * 1.2, chk = ((x >> 1) + (y >> 1)) & 1;
      if ((x & 1) === 0 && (y & 1) === 0 && ((x + y) & 3) === 0) return 'c';
      return lit > 7 ? (chk ? 'W' : 'a') : lit > -4 ? (chk ? 'a' : 'b') : (chk ? 'b' : 'c');
    });
    def('blk_mirrorball', PDISCO, rows, 11, 0);
  }

  // =============================== HUD icons (9x9) ===============================
  const PICO = { o: OUT, w: '#fff4dc', n: '#22285a', h: '#2a1631', r: '#ff4a5a', b: '#3a66d6', m: '#e8343c', M: '#8e1230', t: '#eef0ff', v: '#fff6ff', l: '#2a1631', i: '#7a3ac8', a: '#f0f4ff', A: '#a8b4d8', c: '#5a6488', p: '#ff5aa8', q: '#4ad8e0' };
  def('blk_ico_clock', PICO, rowsOf(`
    ..ooooo..
    .owwwwwo.
    owwwhwwwo
    owwwhwwwo
    owwwhhrwo
    owwwwwwwo
    owwwwwwwo
    .owwwwwo.
    ..ooooo..`), 4, 9);
  def('blk_ico_magnet', PICO, rowsOf(`
    .ooooooo.
    ommmmmmMo
    ommMoommo
    omMo.oMmo
    omMo.oMmo
    otto.otto
    otto.otto
    oooo.oooo
    .........`), 4, 9);
  def('blk_ico_seer', PICO, rowsOf(`
    .........
    ..ooooo..
    .ovvvvvo.
    ovviiivvo
    ovvilivvo
    ovviiivvo
    .ovvvvvo.
    ..ooooo..
    .........`), 4, 9);
  def('blk_ico_disco', PICO, rowsOf(`
    ....o....
    ..ooooo..
    .oaAaAao.
    oaAaApaAo
    oAaAaAaco
    oaAqAaAco
    .oAaAaco.
    ..ooooo..
    .........`), 4, 9);
  // a music note that floats over dancing foes (colour by variant)
  def('blk_note', { o: OUT, n: '#ff5aa8', N: '#ffd0f0' }, rowsOf(`
    ..oooo
    ..oNno
    ..onoo
    ..oo..
    oooo..
    oNno..
    onno..
    oooo..`), 3, 8);
  A.variant('blk_note_c', { n: '#4ad8e0', N: '#d0fbff' });
  A.variant('blk_note_y', { n: '#ffd84a', N: '#fff6c0' });
  A.variant('blk_note_g', { n: '#6ad84a', N: '#d8ffc0' });
})();
