'use strict';
/* Art for the ability locks (src/locks.js): one prop per ability that only that ability opens.
   Hand-authored grids for the small props, plus generated 9-slice materials (hard rock, bomb wall)
   so walls of any size stay seamless. Glyphs: 9x9 ability emblems shown on badges and hint bubbles. */
(() => {
  const A = J.art;
  const Q = Object.assign({}, J.ITEM_PAL, {
    1: '#211a30', 2: '#3a3150', 3: '#564b70', 4: '#7a6f98', 5: '#aca2c8', // hard rock (cool violet basalt)
    6: '#4e3c3a', 7: '#7c6458', 8: '#a8907c', 9: '#d6c2a8', // bomb-wall stone (warm)
    0: '#2e2e44', z: '#3a3a58', x: '#140c1e', // iron darks, slot black
    u: '#2ec4a6', j: '#167a78', // teal
    Q: '#ff4a3a', q: '#ffd0c0', // lamp (variants swap these)
  });
  const D = (name, grid, ax, ay) => {
    const d = A.def(name, Q, grid);
    const raw = (Array.isArray(grid) ? grid : grid.split('\n').map((r) => r.trim()).filter((r) => r.length));
    if (raw.some((r) => r.length !== d.w)) console.warn('art_locks: ragged rows in', name);
    d.ax = ax ?? Math.floor(d.w / 2); d.ay = ay ?? d.h;
    return d;
  };
  A.variant('lk_red', { Q: '#ff4a3a', q: '#ffd0c0' });
  A.variant('lk_green', { Q: '#4cd84a', q: '#e0ffd0' });
  A.variant('lk_amber', { Q: '#ffb020', q: '#fff2b0' });
  A.variant('lk_lit', { x: '#ffe24a', 0: '#fff6c0', z: '#ffffff' }); // a conduit's bulb, powered

  // ================= ABILITY GLYPHS (9x9) =================
  const G = {
    thunder: `
      .....ooo.
      ....oWYo.
      ...oWYo..
      ..oWYYooo
      .oYYYYYYo
      .oooYYGo.
      ...oYGo..
      ..oYGo...
      ..ooo....`,
    boomerang: `
      ..ooooo..
      .onnnnnoo
      onnmmmmMo
      onmMoooo.
      onmo.....
      onmo.....
      .onmo....
      .oMMo....
      ..oo.....`,
    bomb: `
      ......oYo
      .....oto.
      ...ooozo.
      ..ozzzzo.
      .ozSzzz0o
      .ozszzz0o
      .ozzzz00o
      ..o0000o.
      ...oooo..`,
    grapple: `
      ...ooo...
      ...oSo...
      .ooosooo.
      .oSSSSZo.
      .ooosooo.
      o..oSo..o
      oSooSooSo
      .oSSsSZo.
      ..ooooo..`,
    drill: `
      .........
      oooo.....
      onSsoo...
      omsSssoo.
      omSsSsSso
      omZsZsoo.
      oMZZoo...
      oooo.....
      .........`,
    cloud: `
      .........
      ...ooo...
      ..oWWWoo.
      .ooWWWWWo
      oWWWWWWWo
      oWWWWWWco
      ocWcWccco
      .ooooooo.
      .........`,
    cloak: `
      ...ooo...
      ..oVVVo..
      .oVvvvVo.
      .ovXXXvo.
      .oXWXWXo.
      .ovXXXvo.
      oVvvvvvVo
      ovvXvXvvo
      ooooooooo`,
    bubble: `
      ..ooooo..
      .oBBBBBo.
      oBWWCCCBo
      oBWCCCCBo
      oBCCCCCBo
      oBCCCCCbo
      oBbCCCbbo
      .obbbbbo.
      ..ooooo..`,
    stone: `
      ..ooooo..
      ..o...o..
      .ooooooo.
      .o55443o.
      oo54443oo
      o5444332o
      o4443322o
      o3332222o
      ooooooooo`,
    gale: `
      ......oo.
      .ooooouWo
      oWWWWWWo.
      .ooooooo.
      oWWWWWWWo
      .ooooooo.
      ouuuuuuo.
      .oooooujo
      ......oo.`,
    seed: `
      .oo...oo.
      oLLo.oLLo
      oLlloLllo
      .oFlllFo.
      ..ooloo..
      ...olo...
      ..ooloo..
      .otkkkKo.
      ..ooooo..`,
    blink: `
      ....o....
      ...oVo...
      ...oJo...
      .ooVJVoo.
      oVJWWWJVo
      .ooVJVoo.
      ...oJo...
      ...oVo...
      ....o....`,
    hammer: `
      .ooooooo.
      oSSSsssZo
      osssssZZo
      oZZZZZZZo
      .ooookoo.
      ....oko..
      ....oko..
      ....oKo..
      ....ooo..`,
    buddy: `
      ...ooo...
      ..obBBo..
      .obBeBBoo
      .obBBBBOo
      obbBBBBoo
      oNbbbBBo.
      .oNNbbbo.
      ..ooUoUo.
      ....o.o..`,
    surf: `
      .......oo
      ......onO
      .....onOo
      ....onOuo
      ...onOuo.
      ..onOuo..
      .onOOo...
      onOOo....
      .ooo.....`,
  };
  for (const k in G) D('gl_' + k, G[k], 4, 9);

  // round badge the glyphs sit on (13x13): dark enamel with a bevelled brass rim
  const field = (w, h, f) => { const rows = []; for (let y = 0; y < h; y++) { let r = ''; for (let x = 0; x < w; x++) { const dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2; r += f(dx, dy, Math.hypot(dx, dy), Math.atan2(dy, dx)) || '.'; } rows.push(r); } return rows; };
  D('lk_badge', field(13, 13, (dx, dy, d) => (d > 6.6 ? '.' : d > 5.7 ? 'o' : d > 4.8 ? (dx + dy < -1 ? 'Y' : dx + dy > 2 ? 'g' : 'G') : 'e')), 6, 13);
  // hint bubble (15x17): white speech bubble with a tail; the glyph goes inside
  D('lk_bubble', `
    ..ooooooooooo..
    .oWWWWWWWWWWWo.
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    oWWWWWWWWWWWWwo
    .owwwwwwwwwwwo.
    ..ooooWWwoooo..
    ......oWwo.....
    .......owo.....
    ........o......
  `, 7, 17);

  // ================= GENERATED 9-SLICE MATERIALS =================
  // A cell sprite = a 16x16 slice of a 48x48 tileable texture (so a 3x3 block never repeats) with
  // an outline + bevel on the sides that face open air. mask bits: 1 up, 2 right, 4 down, 8 left
  // (set = a neighbour cell is there, no edge). Names: <mat>_<variant 0..8>_<mask 0..15>.
  function slice(mat, tex, v, mask, edge) {
    const ox = (v % 3) * 16, oy = ((v / 3) | 0) * 16, rows = [];
    for (let y = 0; y < 16; y++) {
      let r = '';
      for (let x = 0; x < 16; x++) {
        const up = !(mask & 1), rt = !(mask & 2), dn = !(mask & 4), lf = !(mask & 8);
        let c = tex[oy + y][ox + x];
        // round the open corners
        if ((up && lf && x + y < 2) || (up && rt && (15 - x) + y < 2) || (dn && lf && x + (15 - y) < 2) || (dn && rt && (15 - x) + (15 - y) < 2)) c = '.';
        else if ((up && y === 0) || (dn && y === 15) || (lf && x === 0) || (rt && x === 15) || (up && lf && x + y === 2) || (up && rt && 15 - x + y === 2) || (dn && lf && x + 15 - y === 2) || (dn && rt && 30 - x - y === 2)) c = 'o';
        else c = edge(c, x, y, up, rt, dn, lf);
        r += c;
      }
      rows.push(r);
    }
    D(mat + '_' + v + '_' + mask, rows, 0, 0);
  }
  const tileable = (fn) => { const tex = []; for (let y = 0; y < 48; y++) { let r = ''; for (let x = 0; x < 48; x++) r += fn(x, y); tex.push(r); } return tex; };
  const wrapD = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 48 - d); };

  // ---- hard rock (bigrock): Voronoi facets of violet basalt, dark seams, lit facet rims, rare crystals
  const SEEDS = [];
  for (let i = 0; i < 11; i++) SEEDS.push([J.hash(i, 3, 71) * 48, J.hash(i, 9, 71) * 48, [3, 4, 3, 4, 3][i % 5]]);
  const rockTex = tileable((x, y) => {
    let a = 1e9, b = 1e9, ai = 0;
    for (let i = 0; i < SEEDS.length; i++) {
      const s = SEEDS[i], d = Math.hypot(wrapD(x, s[0]), wrapD(y, s[1]));
      if (d < a) { b = a; a = d; ai = i; } else if (d < b) b = d;
    }
    const gap = b - a, s = SEEDS[ai];
    if (gap < 1.1) return '1'; // seam
    // the facet's lit side faces up-left: compare against its seed
    let dx = x - s[0], dy = y - s[1];
    if (dx > 24) dx -= 48; if (dx < -24) dx += 48; if (dy > 24) dy -= 48; if (dy < -24) dy += 48;
    const lit = -dx - dy;
    if (gap < 2.2) return lit > 0 ? '5' : '2';
    let tone = s[2];
    if (lit > 7) tone++; else if (lit < -9) tone--;
    if (J.hash(x, y, 13) < 0.035) return tone > 3 ? 'B' : '2';
    return String(Math.max(2, Math.min(5, tone)));
  });
  const rockEdge = (c, x, y, up, rt, dn, lf) => {
    if (up && y === 1) return c === '1' ? '4' : '5';
    if (lf && x === 1) return c === '1' ? '3' : '4';
    if (dn && y === 14) return '1';
    if (rt && x === 14) return c === '5' ? '3' : '2';
    if (dn && y === 13 && c !== '1') return '2';
    return c;
  };
  for (let v = 0; v < 9; v++) for (let m = 0; m < 16; m++) slice('lk_rock', rockTex, v, m, rockEdge);

  // ---- bomb wall: heavy dressed stone courses held by iron straps, split by one big crack
  const wallTex = tileable((x, y) => {
    const course = (y / 8) | 0, yy = y % 8, off = course % 2 ? 6 : 0, bx = (x + off) % 12, blk = ((x + off) / 12 | 0) * 7 + course * 3;
    if (yy === 7 || bx === 11) return '6';
    const tone = J.hash(blk, course, 5);
    let c = tone < 0.3 ? '7' : tone < 0.8 ? '8' : '9';
    if (yy === 0 || bx === 0) c = c === '9' ? '9' : String(+c + 1 > 9 ? 9 : +c + 1);
    if (yy === 6 || bx === 10) c = '7';
    if (J.hash(x, y, 31) < 0.06) c = '7';
    return c;
  });
  const wallEdge = (c, x, y, up, rt, dn, lf) => {
    if (up && y === 1) return '9';
    if (dn && y === 14) return '6';
    if (lf && x === 1) return c === '6' ? '7' : '9';
    if (rt && x === 14) return '6';
    return c;
  };
  for (let v = 0; v < 9; v++) for (let m = 0; m < 16; m++) slice('lk_wall', wallTex, v, m, wallEdge);

  // ================= PROP SPRITES =================
  // hook ring: a bolted bracket, two chain links and a brass ring (16x16, hangs from the tile top)
  D('lk_ring', `
    ....oooooooo....
    ....oSWsZWso....
    .....oZZZZo.....
    .......oo.......
    ......oSZo......
    ......oZso......
    .......oo.......
    .....oooooo.....
    ....oYYyyyGo....
    ...oYoooooyGo...
    ...oYo....oGo...
    ...oyo....oGo...
    ...oyo....oGo...
    ...oGoooooGgo...
    ....oGGGggggo...
    .....oooooo.....
  `, 8, 16);
  // soil patch: a tilled mound (18x7) that sits on the ground surface
  D('lk_soil', `
    ....oooooooooo....
    ..oomMmmMmMmmMoo..
    .omMKmMKmmKMmKMmo.
    oMKKaKKaKKaKKaKKKo
    oKaKKKaKKKKaKKaKKo
    oKKKaKKKKaKKKKKaKo
    oooooooooooooooooo
  `, 9, 7);
  // the soil's sign stake: a little board for the seed glyph (13x19, anchor at its foot)
  D('lk_stake', `
    .ooooooooooo.
    otttttttttkKo
    otkkkkkkkkkKo
    otkkkkkkkkkKo
    otkkkkkkkkkKo
    otkkkkkkkkkKo
    otkkkkkkkkkKo
    otkkkkkkkkkKo
    otkkkkkkkkkKo
    otkkkkkkkkkKo
    oKKKKKKKKKKKo
    .ooooookooooo
    .....okKo....
    .....okKo....
    .....okKo....
    .....okKo....
    .....okKo....
    .....oKKo....
    ......oo.....
  `, 6, 19);
  // peg: a stout wooden post with an iron band, wedge foot hidden in the ground (14x16)
  D('lk_peg', `
    ..oooooooooo..
    .oTTTTttttkko.
    ottttttkkkkKKo
    okkkkkkkkkKKKo
    .oooooooooooo.
    ..oSWsssssZo..
    ..oZZZZZZZ0o..
    ..otkkkkkkKo..
    ..otkkrrkkKo..
    ..otkrrrrkKo..
    ..otkkrrkkKo..
    ..otkkkkkkKo..
    ..oSWsssssZo..
    ..oZZZZZZZ0o..
    ..otkkkkkKKo..
    ..otkkkkkKKo..
  `, 7, 16);
  // a peg driven flush: only its cap shows (14x5, sits on the floor)
  D('lk_peg_down', `
    ..oooooooooo..
    .oTTTTttttkko.
    ottttttkkkkKKo
    okkkkkkkkkKKKo
    .oooooooooooo.
  `, 7, 5);
  // pressure plate (16x5) and pressed (16x3)
  D('lk_plate', `
    ..oooooooooooo..
    .oYUUUUUUUUUUyo.
    o5444444444433Go
    o333333333333322
    oooooooooooooooo
  `, 8, 5);
  D('lk_plate_down', `
    .oooooooooooooo.
    oYUUUUUUUUUUUUyo
    oooooooooooooooo
  `, 8, 3);
  // conduit: a dead power node (glass bulb on a copper coil over an iron base with a bolt plate)
  D('lk_conduit', `
    ......oooo......
    .....oxzzxo.....
    ....oxz0zzxo....
    ....oxzzzzxo....
    .....oxzzxo.....
    ....oooooooo....
    ...onnnnnnnmo...
    ...oMMMMMMMMo...
    ...onnnnnnnmo...
    ...oMMMMMMMMo...
    ..oooooooooooo..
    .oZsssssssssZZo.
    .os0YY00YY000Zo.
    .os00YY00YY00Zo.
    .oZZZZZZZZZZZZo.
    oooooooooooooooo
  `, 8, 16);
  // bird slot: a little birdhouse coin box with a perch (16x18)
  D('lk_birdhouse', `
    .......oo.......
    ......oRRo......
    .....oRRrro.....
    ....oRRrrrro....
    ...oRRrrrrrDo...
    ..oRrrrrrrrrDo..
    .oooooooooooooo.
    ..otkkkkkkkkKo..
    ..otkkoooookKo..
    ..otkoxxxxxokKo.
    ..otkoxYYYxokKo.
    ..otkoxxxxxokKo.
    ..otkkoooookKo..
    ..otkkkkkkkkKo..
    ..oooooooooooo..
    ....oSSsZo......
    ...ooooooo......
    ................
  `, 8, 18);
  // corner switch: a bullseye paddle on a swivel stand (16x16), and its flipped (hit) face
  const targ = (lit) => field(14, 14, (dx, dy, d) => {
    if (d > 6.9) return '.';
    if (d > 6.0) return 'o';
    const ring = Math.floor(d / 1.5) % 2;
    const sh = dx + dy > 3 ? 1 : 0;
    if (lit) return ring ? (sh ? 'F' : 'l') : (d < 1.6 ? 'W' : sh ? 'w' : 'W');
    return ring ? (sh ? 'D' : 'r') : (sh ? 'w' : 'W');
  });
  const stand = ['......oSSo......', '.....oZZZZo.....'];
  const pad16 = (rows) => rows.map((r) => ('.' + r + '.'));
  D('lk_target', pad16(targ(false)).concat(stand), 8, 16);
  D('lk_target_on', pad16(targ(true)).concat(stand), 8, 16);
  // pinwheel: four folded blades, generated at four angles (the blades are 90-degree symmetric)
  const PINC = [['R', 'r'], ['Y', 'y'], ['B', 'b'], ['L', 'l']];
  for (let f = 0; f < 4; f++) {
    const rows = field(21, 21, (dx, dy, d, a) => {
      if (d < 1.6) return 'S';
      if (d > 10.2) return '.';
      const rel = (((a - f * Math.PI / 8) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2); // 0..90 degrees inside a blade sector
      const bi = (Math.floor(((a - f * Math.PI / 8) + Math.PI * 4) / (Math.PI / 2)) % 4);
      const span = 1.12 * Math.min(1, d / 10); // each blade is a paper triangle, widest at its tip,
      if (rel > span || d > 10.2 - rel * 2.6) return '.'; // its outer edge swept back (gaps between blades)
      const c = PINC[bi];
      return rel < span * 0.5 ? c[0] : c[1];
    });
    // outline around the blades
    const h = rows.length, w = rows[0].length, g = rows.map((r) => r.split('')), out = g.map((r) => r.slice());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === '.' && ((x > 0 && g[y][x - 1] !== '.') || (x < w - 1 && g[y][x + 1] !== '.') || (y > 0 && g[y - 1][x] !== '.') || (y < h - 1 && g[y + 1][x] !== '.'))) out[y][x] = 'o';
    D('lk_pin' + f, out.map((r) => r.join('')), 10, 10);
  }
  // laser grid housings: ceiling cap (16x6) and floor console (16x8) with three lenses
  D('lk_las_top', `
    oooooooooooooooo
    oZsssssssssssZZo
    o0ZZZZZZZZZZZZ0o
    .ooQoooQoooQoo..
    ..oqo.oqo.oqo...
    ...o...o...o....
  `, 0, 0);
  D('lk_las_bot', `
    ...o...o...o....
    ..oqo.oqo.oqo...
    .ooQoooQoooQoo..
    o0ZZZZZZZZZZZZ0o
    oZsssssssssssZZo
    oZs0000000000sZo
    oZZZZZZZZZZZZZZo
    oooooooooooooooo
  `, 0, 8);
  // gate: portcullis bars (16x16), the bottom cell with spikes, and the housing with its lamp
  const BARS = '.oSso.oSso.oSso.';
  D('lk_gate', [BARS, BARS, BARS, BARS, BARS, 'oooooooooooooooo', 'oSSSSSSSSSSSSSso', 'osWsssWsssWssZZo', 'oZZZZZZZZZZZZZZo', 'oooooooooooooooo', BARS, BARS, BARS, BARS, BARS, BARS], 0, 0);
  D('lk_gate_end', [BARS, BARS, BARS, BARS, BARS, 'oooooooooooooooo', 'oSSSSSSSSSSSSSso', 'osWsssWsssWssZZo', 'oZZZZZZZZZZZZZZo', 'oooooooooooooooo', BARS, BARS, BARS, '.oSso.oSso.oSso.', '..oo...oo...oo..', '................'], 0, 0);
  D('lk_gate_cap', `
    oooooooooooooooo
    oSSSSSooooSSSSso
    oszzzoqQQ0ozzzZo
    oszzzoQQQ0ozzzZo
    oZZZZZo00oZZZZZo
    oooooooooooooooo
  `, 0, 6);
  // lift platform pieces (16x8): left end, middle, right end; hazard-striped steel
  D('lk_lift_l', `
    oooooooooooooooo
    oSSSSSSSSSSSSSSS
    osyyoyyoyyoyyoyy
    oZyoyyoyyoyyoyyo
    oZZZZZZZZZZZZZZZ
    .o0000000000o000
    ..oooooooooooooo
    ................
  `, 0, 0);
  D('lk_lift_m', `
    oooooooooooooooo
    SSSSSSSSSSSSSSSS
    yyoyyoyyoyyoyyoy
    yoyyoyyoyyoyyoyy
    ZZZZZZZZZZZZZZZZ
    000o0000000o0000
    oooooooooooooooo
    ................
  `, 0, 0);
  D('lk_lift_r', `
    oooooooooooooooo
    SSSSSSSSSSSSSSso
    yoyyoyyoyyoyyoZo
    oyyoyyoyyoyyoyZo
    ZZZZZZZZZZZZZZZo
    000o0000000000o.
    ooooooooooooooo.
    ................
  `, 0, 0);
})();
