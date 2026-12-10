'use strict';
/* Art for new gadgets and props (src/props2.js). Hand-authored grids plus a few round
   sprites generated from distance fields (so they stay pixel-clean at any direction). */
(() => {
  const A = J.art;
  // shared item palette + a 4-tone "switch colour" ramp (1 dark .. 4 glint) and lamp glass (5, 6)
  const Q = Object.assign({}, J.ITEM_PAL, {
    1: '#8e1230', 2: '#e8343c', 3: '#ff8a6a', 4: '#ffd9c8',
    5: '#3c4a6e', 6: '#5c6c94', u: '#3a2a4a', x: '#6a1a8a',
  });
  const D = (name, grid, ax, ay) => {
    const d = A.def(name, Q, grid);
    const raw = (Array.isArray(grid) ? grid : grid.split('\n').map((r) => r.trim()).filter((r) => r.length));
    if (raw.some((r) => r.length !== d.w)) console.warn('art_props2: ragged rows in', name);
    d.ax = ax ?? Math.floor(d.w / 2); d.ay = ay ?? d.h;
    return d;
  };
  // colour variants for switches / switch blocks / fire bars / red coins / lamps
  A.variant('p2_red', {});
  A.variant('p2_blue', { 1: '#24479c', 2: '#3a8ee8', 3: '#8ee0ff', 4: '#e6fbff' });
  A.variant('p2_green', { 1: '#1d6a3a', 2: '#4cb43a', 3: '#b8f06a', 4: '#f0ffd0' });
  A.variant('p2_yellow', { 1: '#8a4a12', 2: '#e8a018', 3: '#ffd84a', 4: '#fff6c0' });
  A.variant('p2_ice', { U: '#ffffff', O: '#9fe2f6', r: '#5aa8d8', Y: '#e6fbff', D: '#24479c' });
  A.variant('p2_spark', { U: '#ffffff', O: '#fff0a0', r: '#ffc93a', Y: '#ffffff', D: '#d88a18' });
  A.variant('p2_slime', { U: '#f0ffd0', O: '#b8f06a', r: '#4cb43a', Y: '#f0ffd0', D: '#1d6a3a' });
  A.variant('p2_redcoin', { Y: '#ffd9c8', y: '#ff5a4a', G: '#b81e2e', g: '#7a1020' });
  A.variant('p2_lampon', { 5: '#ffe27a', 6: '#ffffff' });
  A.variant('p2_lit', { R: '#ffffff', r: '#ffd27a', D: '#ff8a6a', T: '#ffffff' });

  // ---------- helpers for generated sprites ----------
  // add a 1 px outline (4-neighbour) of `ch` around everything opaque
  const outline = (rows, ch = 'o') => {
    const h = rows.length, w = rows[0].length, g = rows.map((r) => r.split(''));
    const out = g.map((r) => r.slice());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (g[y][x] !== '.') continue;
      if ((x > 0 && g[y][x - 1] !== '.') || (x < w - 1 && g[y][x + 1] !== '.') || (y > 0 && g[y - 1][x] !== '.') || (y < h - 1 && g[y + 1][x] !== '.')) out[y][x] = ch;
    }
    return out.map((r) => r.join(''));
  };
  // rows from a per-pixel function f(dx, dy, dist, angle) -> char, on a size x size grid
  const field = (w, h, f) => {
    const rows = [];
    for (let y = 0; y < h; y++) { let r = ''; for (let x = 0; x < w; x++) { const dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2; r += f(dx, dy, Math.hypot(dx, dy), Math.atan2(dy, dx)) || '.'; } rows.push(r); }
    return rows;
  };
  const lit = (dx, dy) => (-dx - dy * 1.3); // light from the upper left

  // ================= SWITCH + SWITCH BLOCKS =================
  D('p2_switch', `
    .oooooooooooooo.
    o43333333333332o
    o32222222222221o
    o322222WW222221o
    o32222WWWW22221o
    o32222WWWW22221o
    o32222WWWW22221o
    o322222WW222221o
    o322222WW222221o
    o32222222222221o
    o322222WW222221o
    o322222WW222221o
    o32222222222221o
    o32222222222221o
    o21111111111111o
    .oooooooooooooo.
  `);
  D('p2_sblock', `
    .oooooooooooooo.
    o43333333333332o
    o32222222222221o
    o32oo222222oo21o
    o32o4222222o421o
    o32222222222221o
    o32222222222221o
    o32222222222221o
    o32222222222221o
    o32222222222221o
    o32222222222221o
    o32oo222222oo21o
    o32o4222222o421o
    o32222222222221o
    o21111111111111o
    .oooooooooooooo.
  `);
  D('p2_sblock_off', `
    .22.22.22.22.22.
    2..............2
    2..............2
    ................
    2..............2
    2..............2
    ................
    2..............2
    2..............2
    ................
    2..............2
    2..............2
    ................
    2..............2
    2..............2
    .22.22.22.22.22.
  `);

  // ================= KEY + LOCK =================
  D('p2_key', `
    ..oooooo..
    .oYYYYyyo.
    oYYoooyyGo
    oYo...oyGo
    oYo...oyGo
    oYYoooyGGo
    .oyyyyGGo.
    ..ooyGoo..
    ...oyGo...
    ...oyGo...
    ...oyGooo.
    ...oyGyGo.
    ...oyGoo..
    ...oyGyGo.
    ...oyGooo.
    ...oooo...
  `);
  D('p2_lock', `
    oooooooooooooooo
    oSSSSSSSSSSSSSso
    oSsssssssssssZZo
    oSsZsssssssZssZo
    oSsssoooooossZZo
    oSssoYYYYyyosZZo
    oSssoYyeeyGosZZo
    oSssoYyeeyGosZZo
    oSssoYyeeyGosZZo
    oSssoYyyyyGosZZo
    oSssoyGGGGGosZZo
    oSsssoooooossZZo
    oSsZsssssssZssZo
    oSsssssssssssZZo
    osZZZZZZZZZZZZZo
    oooooooooooooooo
  `);

  // ================= P-SWITCH + COIN BLOCK =================
  D('p2_pswitch0', `
    ....oooooooo....
    ..ooBBBBBBBBoo..
    .oBBWBbbbbbbbbo.
    .oBWbbWWWWbbbbo.
    oBBbbbWbbWbbbbNo
    oBbbbbWWWWbbbbNo
    oBbbbbWbbbbbbbNo
    oBbbbbWbbbbbbNNo
    oBbbbbbbbbbbbNNo
    .obbbbbbbbbbNNo.
    .oNNNNNNNNNNNNo.
    oooooooooooooooo
    oZSSsssssssssZZo
    oooooooooooooooo
  `);
  D('p2_pswitch1', `
    ..oooooooooooo..
    .oBBbbbbbbbbNNo.
    oooooooooooooooo
    oZSSsssssssssZZo
    oooooooooooooooo
  `);
  D('p2_coinblk', `
    .oooooooooooooo.
    oYYYYYYYYYYYYYyo
    oYyyyyyyyyyyyyGo
    oYyyyyooooyyyyGo
    oYyyyoYYyGoyyyGo
    oYyyoYyyyyGoyyGo
    oYyyoYyGGyGoyyGo
    oYyyoYyGGyGoyyGo
    oYyyoYyGGyGoyyGo
    oYyyoYyGGyGoyyGo
    oYyyoYyyyyGoyyGo
    oYyyyoyyGGoyyyGo
    oYyyyyooooyyyyGo
    oYyyyyyyyyyyyyGo
    oyGGGGGGGGGGGGGo
    .oooooooooooooo.
  `);

  // ================= DONUT =================
  D('p2_donut', `
    ..oooooooooooo..
    .oPPPPPPPPPPPPo.
    oPPWPPpPPPBPPPpo
    oPPPPPPYPPPPpPpo
    opPPLPPPPPPRPppo
    oopppppppppppqoo
    oTToqqqqqqqqoTmo
    oTTTooooooooTTmo
    .onTTTTTTTTTTmo.
    ..oommmmmmmmoo..
    ....oooooooo....
  `, 8, 0);

  // ================= HUB BLOCK (fire bar / spike ball / pendulum anchor) =================
  D('p2_hub', `
    oooooooooooooooo
    oSSSSSSSSSSSSSso
    oSsssssssssssZZo
    oSsZsssssssZssZo
    oSssssoooossssZo
    oSsssoZZZZosssZo
    oSssoZsSSsZossZo
    oSssoZSSSsZossZo
    oSssoZSsssZossZo
    oSssoZssssZossZo
    oSsssoZZZZosssZo
    oSssssoooossssZo
    oSsZsssssssZssZo
    oSsssssssssssZZo
    osZZZZZZZZZZZZZo
    oooooooooooooooo
  `);

  // ================= CRATE + TNT =================
  D('p2_crate', `
    oooooooooooooooo
    otttttttttttttKo
    otkkkkkkkkkkkkKo
    otkooooooooookKo
    otkoKtkkkkktokKo
    otkokKtkkktkokKo
    otkokkKtktkkokKo
    otkokkkKtkkkokKo
    otkokkktKkkkokKo
    otkokktkKtkkokKo
    otkoktkkkKtkokKo
    otkotkkkkkKtokKo
    otkooooooooookKo
    otkkkkkkkkkkkkKo
    oKKKKKKKKKKKKKKo
    oooooooooooooooo
  `);
  D('p2_tnt', `
    oooooooooooooooo
    oRRRRRRRRRRRRRro
    oRrrrrrrrrrrrrDo
    oRrrrrrrrrrrrrDo
    oooooooooooooooo
    oTTTTTTTTTTTTTTo
    oToooToTToToooTo
    oTToTTooToTToTTo
    oTToTToTooTToTTo
    oTToTToTToTToTTo
    oTToTToTToTToTTo
    oTTTTTTTTTTTTTTo
    oooooooooooooooo
    oRrrrrrrrrrrrrDo
    oDDDDDDDDDDDDDDo
    oooooooooooooooo
  `);
  D('p2_fuse', `
    ..oo
    .oKo
    oKo.
    oKo.
  `, 1, 4);

  // ================= NOTE BLOCK =================
  D('p2_note', `
    .oooooooooooooo.
    oWWWWWWWWWWWWWTo
    oWTTTTTTTTTTTTno
    oWTTTTTTqqTTTTno
    oWTTTTTTqpqTTTno
    oWTTTTTTqTpqTTno
    oWTTTTTTqTTqTTno
    oWTTTTTTqTTTTTno
    oWTTTTTTqTTTTTno
    oWTTTqqqqTTTTTno
    oWTTqppqqTTTTTno
    oWTTqpqqqTTTTTno
    oWTTTqqqTTTTTTno
    oWTTTTTTTTTTTTno
    oTnnnnnnnnnnnnno
    .oooooooooooooo.
  `);

  // ================= CHEST =================
  D('p2_chest0', `
    ..oooooooooooo..
    .oMnnnnnnnnnnMo.
    oMnmmmmmmmmmmmMo
    oMmmmmmmmmmmmmMo
    oYYYYYYooYYYYYGo
    ooooooYyyGoooooo
    oMmmmmoYyGommmMo
    oMmmmmoyGGommmMo
    oMmmmmmooommmmMo
    oMmmmmmmmmmmmmMo
    oYyyyyyyyyyyyyGo
    oMMMMMMMMMMMMMMo
    oooooooooooooooo
  `);
  D('p2_chest1', `
    ..oooooooooooo..
    .oMnnnnnnnnnnMo.
    oMnmmmmmmmmmmmMo
    oYYYYYYYYYYYYYGo
    oooooooooooooooo
    oeAAAAAAAAAAAAeo
    oeAAAAAAAAAAAAeo
    oeYyYWyYyYyYWyeo
    ooooooYyyGoooooo
    oMmmmmoYyGommmMo
    oMmmmmoyGGommmMo
    oMmmmmmooommmmMo
    oMmmmmmmmmmmmmMo
    oYyyyyyyyyyyyyGo
    oMMMMMMMMMMMMMMo
    oooooooooooooooo
  `);

  // ================= SIGNPOST =================
  D('p2_sign', `
    oooooooooooooooo
    otttttttttttttKo
    otkkkkkkkkkkkkKo
    otkKKKKkkKKKkkKo
    otkkkkkkkkkkkkKo
    otkKKKkkKKKKKkKo
    otkkkkkkkkkkkkKo
    otkKKKKKkkKKkkKo
    otkkkkkkkkkkkkKo
    oKKKKKKKKKKKKKKo
    oooooooooooooooo
    ......otKo......
    ......otKo......
    ......otKo......
    ......otKo......
    ......otKo......
  `);

  // ================= LAMP POST =================
  const pole = Array(14).fill('......oSZo......'); pole[4] = '.....oSSsZo.....';
  D('p2_lamp', [
    '......oooo......',
    '.....oZSSZo.....',
    '...oooooooooo...',
    '..oZSSSSSSSsZo..',
    '...oooooooooo...',
    '...o56555555o...',
    '...o56655555o...',
    '...o56655555o...',
    '...o55655555o...',
    '...o55555555o...',
    '...o55555555o...',
    '...oooooooooo...',
    '....oZSSSsZo....',
    '.....oooooo.....',
    ...pole,
    '.....oSSsZo.....',
    '....oSSsssZo....',
    '...oSsssssZZo...',
    '...oooooooooo...',
  ]);

  // ================= MINE CART =================
  D('p2_cart', `
    oooooooooooooooooooooooo
    oSSSSSSSSSSSSSSSSSSSSsZo
    oooooooooooooooooooooooo
    .otttttttttttttttttttKo.
    .otkkkkkKkkkkkkKkkkkkKo.
    .otkkkkkKkkkkkkKkkkkkKo.
    .otkkkkkKkkkkkkKkkkkkKo.
    ..okkkkkKkkkkkkKkkkkKo..
    ..oKKKKKKKKKKKKKKKKKKo..
    ...oooooooooooooooooo...
  `, 12, 0);
  D('p2_wheel0', `
    ..oooo..
    .oSssZo.
    oSsoosZo
    osoSZoZo
    osoZZoZo
    oZsoosZo
    .oZZZZo.
    ..oooo..
  `, 4, 4);
  D('p2_wheel1', `
    ..oooo..
    .osSsZo.
    oSosZoZo
    osSooZZo
    osZooZZo
    oZosZoZo
    .oZZZZo.
    ..oooo..
  `, 4, 4);

  // ================= TELEPORT PAD / VENT / LASER =================
  D('p2_tele', `
    ..oooooooooooo..
    .oVVVVVVVVVVVVo.
    oVvBBvvvvvvBBvXo
    oXXXXXXXXXXXXXXo
    oooooooooooooooo
  `);
  D('p2_vent', `
    ..oooooooooooo..
    .oSSssssssssZZo.
    .oooeeeeeeeeooo.
    oSSsssssssssssZo
    oSsssssssssssZZo
    oZZZZZZZZZZZZZZo
    oooooooooooooooo
  `);
  D('p2_laser', `
    oooooooooooo....
    oSSSSSSSSSso....
    oSsssssssZZo....
    oSsZsssZssZo....
    oSsssssssZZooo..
    oSssoooosZZoSso.
    oSsorRRoosZoSsZo
    oSsoRWWRosZorrRo
    oSsoRWWRosZorrRo
    oSsorRRoosZoZZZo
    oSssoooosZZoZZo.
    oSsssssssZZooo..
    oSsZsssZssZo....
    oSsssssssZZo....
    osZZZZZZZZZo....
    oooooooooooo....
  `, 8, 8);

  // ================= BARREL (round blast barrel + direction arrows) =================
  D('p2_barrel', outline(field(24, 24, (dx, dy, d) => {
    if (d > 11) return '.';
    if (d > 8.6) { const l = lit(dx, dy); return l > 7 ? 'S' : l > -5 ? 's' : 'Z'; } // iron hoop
    if (d > 7.8) return 'o';
    const yy = Math.floor(dy + 12);
    if (yy % 5 === 2) return 'K'; // plank seams
    if (lit(dx, dy) > 5) return 't';
    if (lit(dx, dy) < -6) return 'M';
    return 'k';
  })), 12, 12);
  D('p2_arrow_u', `
    ....o....
    ...oWo...
    ..oWYYo..
    .oWYYYyo.
    oWYYYYYyo
    oooYYyooo
    ..oYYyo..
    ..oYYyo..
    ..oYYyo..
    ..ooooo..
  `, 4, 5);
  D('p2_arrow_ur', `
    ..oooooooo
    ..oWYYYYyo
    ...oYYYYyo
    ..oYYYYYyo
    .oYYYoYYyo
    oYYYo.oYyo
    oYYo...oyo
    .oo.....oo
  `, 5, 4);

  // ================= BUMPER =================
  const bumper = (hit) => outline(field(22, 22, (dx, dy, d, a) => {
    if (d > 10) return '.';
    if (d > 6.6) { // striped rubber ring
      const seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 2;
      if (hit) return seg ? 'W' : 'Y';
      const l = lit(dx, dy);
      return seg ? (l > 6 ? 'W' : l < -7 ? 's' : 'S') : (l > 6 ? 'R' : l < -7 ? 'D' : 'r');
    }
    if (d > 5.8) return 'o';
    const l = lit(dx, dy);
    if (hit) return l > 0 ? 'W' : 'Y';
    return l > 3.5 ? 'Y' : l < -3 ? 'G' : 'y'; // brass cap
  }));
  D('p2_bumper0', bumper(false), 11, 11);
  D('p2_bumper1', bumper(true), 11, 11);

  // ================= BUBBLE =================
  D('p2_bubble', field(22, 22, (dx, dy, d, a) => {
    if (d > 10.4) return '.';
    if (d > 9.3) return (a < -1.9 && a > -2.9) ? 'W' : 'c';
    if (d > 7 && d < 8.3 && a < -1.8 && a > -2.9) return 'W'; // glint arc
    if (d > 7.6 && d < 8.6 && a > 0.4 && a < 1.2) return 'B'; // reflected light
    return '.';
  }), 11, 11);
  D('p2_bubble_pop', field(22, 22, (dx, dy, d, a) => {
    if (d > 10.8 || d < 8.6) return '.';
    return Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12) % 2 ? 'W' : '.';
  }), 11, 11);

  // ================= SPIKE BALLS =================
  const spikeball = (size, core, spikes) => outline(field(size, size, (dx, dy, d, a) => {
    const k = Math.pow(Math.abs(Math.cos(a * spikes / 2)), 7);
    const edge = core + (size / 2 - 1.2 - core) * k;
    if (d > edge) return '.';
    if (d > core) return k > 0.86 && d > core + 1.5 ? 'S' : 's'; // spike
    const l = lit(dx, dy);
    return l > core * 0.75 ? 's' : l > -core * 0.35 ? 'Z' : 'u';
  }));
  D('p2_spikeball', spikeball(20, 5.6, 8), 10, 10);
  D('p2_spikebig', spikeball(28, 8.2, 8), 14, 14);
  // a glint on each ball
  for (const [n, x, y] of [['p2_spikeball', 7, 7], ['p2_spikebig', 10, 10]]) { const d = A.defs[n]; const r = d.rows.map((s) => s.split('')); r[y][x] = 'W'; r[y][x + 1] = 'S'; r[y + 1][x] = 'S'; d.rows = r.map((s) => s.join('')); }

  // ================= BUFFER STOP (end of a mine-cart line) =================
  // striped beam on a post with a diagonal brace; the round buffer faces the oncoming cart (left)
  {
    const rows = [];
    for (let y = 0; y < 16; y++) {
      let r = '';
      for (let x = 0; x < 16; x++) {
        let c = '.';
        const d = (x - 9) - (y - 8);
        if (y >= 8 && x >= 8 && d >= -1 && d <= 2) c = d === -1 || d === 2 ? 'o' : d === 0 ? 't' : 'K'; // brace
        if (y >= 8 && x >= 4 && x <= 7) c = x === 4 || x === 7 ? 'o' : x === 5 ? 't' : 'K'; // post
        if (y >= 13 && x >= 2) c = y === 13 || y === 15 || x === 2 ? 'o' : x === 3 ? 'k' : 'K'; // sleeper
        if (y >= 2 && y <= 7 && x >= 4) c = x === 4 || x === 15 || y === 2 || y === 7 ? 'o' : y === 6 ? '1' : ((x + y) & 3) < 2 ? '2' : 'W'; // beam
        if (x <= 3 && y >= 3 && y <= 6) c = x === 0 || x === 3 ? 'o' : x === 1 ? (y < 5 ? 'S' : y === 5 ? 's' : 'Z') : (y < 5 ? 's' : 'Z'); // buffer
        if (x >= 1 && x <= 2 && (y === 2 || y === 7)) c = 'o';
        r += c;
      }
      rows.push(r);
    }
    D('p2_cartstop', rows, 8, 16);
  }

  // ================= CHECKPOINT FLAG =================
  {
    const pole = ['...oo...', '..oYyo..', '..oyGo..', '...oo...'];
    for (let i = 0; i < 25; i++) pole.push(i % 7 === 3 ? '..oSZo..' : '..oSso..');
    pole.push('.oooooo.', '.oSssZo.', 'oSsssssZ', 'oooooooo');
    pole[31] = 'oSssssZo';
    D('p2_flagpole', pole, 4, pole.length);
    // flying flag (colour ramp 1..4, recoloured by p2_red/blue/green/yellow): a swallow-tailed
    // pennant with a pale disc, three wave frames (the wave grows away from the pole)
    for (let f = 0; f < 3; f++) {
      const GW = 13, GH = 12, rows = [];
      for (let y = 0; y < GH; y++) {
        let r = '';
        for (let x = 0; x < GW; x++) {
          const bx = x - 1, o = Math.round(Math.sin(bx * 0.6 - f * 2.1) * (bx / 10) * 1.3);
          const top = 2 + o, bot = 9 + o, mid = (top + bot) / 2;
          let c = '.';
          if (bx >= 0 && bx <= 10 && y >= top && y <= bot && !(bx >= 9 && Math.abs(y - mid) < (bx - 8) * 0.9)) {
            const ex = bx - 3.5, ey = y - mid;
            c = ex * ex + ey * ey < 3.6 ? '4' : y === top ? '4' : y === bot ? '1' : Math.cos(bx * 0.6 - f * 2.1) > 0.3 ? '3' : '2';
          }
          r += c;
        }
        rows.push(r);
      }
      D('p2_flag' + f, outline(rows), 0, 0);
    }
    D('p2_flag_off', `
      ooooooo
      oSsssZo
      oZssZZo
      oZsZZo.
      osZZZo.
      osZZo..
      oZsZo..
      oZZo...
      oZo....
      oo.....
    `, 0, 0);
  }

  // ================= RED RING =================
  D('p2_ring', outline(field(14, 34, (dx, dy) => {
    const e = (dx / 6) * (dx / 6) + (dy / 16) * (dy / 16);
    if (e > 1 || e < 0.42) return '.';
    const l = lit(dx, dy * 0.4);
    return e > 0.86 && l < 0 ? 'D' : l > 3 ? 'R' : e < 0.55 ? 'D' : 'r';
  })), 7, 17);
  D('p2_ring_spent', outline(field(14, 34, (dx, dy) => {
    const e = (dx / 6) * (dx / 6) + (dy / 16) * (dy / 16);
    if (e > 1 || e < 0.42) return '.';
    return lit(dx, dy * 0.4) > 3 ? 's' : 'Z';
  })), 7, 17);
})();
