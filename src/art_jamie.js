'use strict';
/* Jamie — hand-authored pixel parts (head / torso / legs) composed into animation frames. */
(() => {
  const A = J.art;
  // Hue-shifted ramps: shadows lean purple/blue, highlights lean warm.
  const P = {
    o: '#2a1631', // coloured outline (deep plum)
    H: '#5a2117', h: '#963b1f', y: '#cf6630', z: '#f59b4f', // hair
    S: '#c46a55', s: '#f6b993', l: '#ffe2c6', u: '#a8624f', // skin / stubble
    e: '#1c1028', W: '#ffffff', m: '#7e2636',
    R: '#a8341c', r: '#ef6c27', q: '#ffb65c', // scarf
    J: '#124d57', j: '#1d8582', i: '#4cc9b4', k: '#0b3640', // jacket
    t: '#f3efe2', T: '#a9a3c4', // tee
    P: '#1c2a62', p: '#3554a6', n: '#6a8ddd', // jeans
    B: '#741226', b: '#d42f3d', c: '#ff7a6a', w: '#efe3cc', // sneakers
    g: '#e8a24a', G: '#9c5a1e', // belt buckle / misc
  };
  J.JAMIE_PAL = P;

  // ---------------- HEAD (14x13), facing right ----------------
  A.def('j_head', P, `
    ......oo.oo...
    ...oozyhoyho..
    ..ozyyyhhyhho.
    .ozyyhhhhhhhho
    ohyyhhhhhhhhho
    ohyhhhHhhhHhho
    oHhhhHhhHhhHho
    oHhhHSssHslHso
    oHhHSsssesseso
    oHHSsSssessess
    oHHSSssssmmsso
    .oHSuussuuuso.
    ...oooooooo...
  `);
  A.def('j_head_back', P, `
    ......oo.oo...
    ...oozyhoyho..
    ..ozyyyhhyhho.
    .ozyyhhhhhhhho
    ohyyhhhhhhhhho
    ohyhhhHhhhHhho
    oHhhhHhhHhhHho
    oHhhHhhHhhHhho
    oHhHhhHhhHhhho
    oHHsHhhhhhHsHo
    oHHSHhhhhhHSHo
    .oHHHhhhhHHHo.
    ...oooooooo...
  `);
  A.patch('j_head_blink', 'j_head', [[8, 8, 's'], [11, 8, 's'], [7, 9, 'e'], [12, 9, 'e']]);
  A.patch('j_head_hurt', 'j_head', [[8, 8, 'e'], [7, 8, 's'], [7, 9, 'e'], [8, 9, 's'], [11, 8, 'e'], [12, 9, 'e'], [11, 9, 's'], [9, 10, 'o'], [10, 10, 'o'], [7, 7, 'H'], [12, 7, 'H']]);
  A.patch('j_head_happy', 'j_head', [[8, 9, 's'], [7, 9, 'e'], [9, 9, 'e'], [11, 9, 's'], [10, 9, 'e'], [12, 9, 'e'], [9, 10, 'm'], [10, 10, 'W'], [11, 10, 'm']]);
  A.patch('j_head_up', 'j_head', [[8, 9, 's'], [11, 9, 's'], [8, 7, 'e'], [11, 7, 'e']]);
  A.patch('j_head_grit', 'j_head', [[7, 7, 'H'], [12, 7, 's'], [9, 10, 'W'], [10, 10, 'W'], [8, 10, 'm'], [11, 10, 'm']]);
  A.patch('j_head_shock', 'j_head', [[9, 10, 'o'], [10, 10, 'o'], [9, 11, 'o'], [10, 11, 'm']]);

  // ---------------- TORSOS (16 wide), facing right; scarf top = neck; belt row = hips ----------------
  const T = (name, grid, neck = 0) => { A.def(name, P, grid); A.defs[name].neck = neck; };
  T('j_t_idle', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....oJjRrtjjo...
    ....oJjjRtkijo..
    ....oJjjjtkijo..
    ....oJjjjtkijo..
    ....okJjjtosso..
    .....oJjjJjoo...
    .....oPGgPPo....
  `);
  T('j_t_runA', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....oJjRrtjjoo..
    ....oJjjRtkjiso.
    ...ooJjjjtkooo..
    ..osJoJjjtTjo...
    ..oo.oJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_runB', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....oJjRrtjjo...
    ...oJJjjRtjjoSo.
    ..oJJoJjjtjjko..
    .oso.oJjjtTjo...
    .oo..oJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_up', `
    .....oRrrqo.oso.
    ....oRrrrrrojo..
    ....oJjRrtjjio..
    ...ooJjjRtjjoo..
    ..osoJjjjtTjo...
    ..oo.oJjjtTjo...
    .....oJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_out', `
    .....oRrrqo.....
    ....oRrrrrro....
    ..ooJjjRrtjjoo..
    .oijjjjjRtjjjio.
    osoooJjjjtTjooso
    oo...oJjjtTjo.oo
    .....oJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_throw', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....oJjRrtjjoooo
    ....oJjjRtkjjiso
    ....oJjjjtkoooo.
    ....okJjjtTjo...
    .....oJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_hurt', `
    .oo..oRrrqo..oo.
    .os.oRrrrrro.so.
    ..ojoJjRrtjjojo.
    ...ojJjjRtjjjo..
    ....oJjjjtTjo...
    .....oJjjtTjo...
    .....oJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_win', `
    ............oso.
    .....oRrrqo.oio.
    ....oRrrrrrojo..
    ....oJjRrtjjjo..
    ....oJjjRtTjo...
    ....oJjjjtTjo...
    ....oJjjjtTjo...
    ....okJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `, 1);
  T('j_t_climbA', `
    ............oso.
    .....oRrrro.ojo.
    ....oRrrrrrojo..
    ...ojJjjjjjjjo..
    ..osoJjjjjjjo...
    ..ojoJjjjjjjo...
    ...ooJjjjjjjo...
    .....oJjjjjko...
    .....oJjjjjko...
    .....oPPPPPPo...
  `, 1);
  T('j_t_wall', `
    .....oRrrqo..oo.
    ....oRrrrrro.oso
    ....oJjRrtjjooio
    ....oJjjRtjjjjo.
    ....oJjjjtTjoo..
    ....okJjjtTjo...
    .....oJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_dash', `
    ......oRrrqo....
    .....oRrrrrro...
    oooooJjRrtjjo...
    osiijjjjRtjjjo..
    ooookJjjjtTjo...
    .....oJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_crouch', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....oJjRrtjjoo..
    ....oJjjRtkjiso.
    ....okJjjtkooo..
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  T('j_t_hold', `
    .....oRrrqo.oso.
    ....oRrrrrrojo..
    ....oJjRrtjjio..
    ....oJjjRtkjoo..
    ....oJjjjtkijo..
    ....oJjjjtkijo..
    ....okJjjtosso..
    .....oJjjJjoo...
    .....oPGgPPo....
  `);
  A.mirrorDef('j_t_climbB', 'j_t_climbA'); A.defs.j_t_climbB.neck = 1;

  // ---------------- LEGS (16x8); hips on row 0 (cols 5..11); planted soles on row 6, outline row 7 ----------------
  const L = (name, grid) => A.def(name, P, grid);
  L('j_l_stand', `
    .....oPppPno....
    .....oPpoPno....
    .....oPpoPpo....
    .....oPpoPpo....
    ....oBbbobbbo...
    ....oBbboBbbco..
    ....owwwowwwwo..
    .....ooo.oooo...
  `);
  L('j_l_run1', `
    .....oPppPno....
    ....oPPopPpno...
    ...oPPo..oppo...
    ..oBBo....oppo..
    .oBBBo....obbbo.
    .owwo.....obbbco
    ..oo......owwwwo
    ...........oooo.
  `);
  L('j_l_run2', `
    .....oPppPno....
    ....oPPoppno....
    ...oPPo.oppo....
    .oBBPo..oppo....
    .oBBo..obbbo....
    .owo...obbbco...
    ..o....owwwwo...
    ........oooo....
  `);
  L('j_l_run3', `
    .....oPppPno....
    .....oppPPPo....
    .....oppoPPPo...
    .....oppo.oPPo..
    ....obbbo.oBBBo.
    ....obbbco.owwo.
    ....owwwwo..oo..
    .....oooo.......
  `);
  L('j_l_run4', `
    .....oPppPno....
    ....oppoPPPno...
    ...oppo..oPPo...
    ..obbo....oPPo..
    .obbbo....oBBBo.
    .owwo.....oBBBco
    ..oo......owwwwo
    ...........oooo.
  `);
  L('j_l_run5', `
    .....oPppPno....
    ....oppoPPno....
    ...oppo.oPPo....
    .obbpo..oPPo....
    .obbo..oBBBo....
    .owo...oBBBco...
    ..o....owwwwo...
    ........oooo....
  `);
  L('j_l_run6', `
    .....oPppPno....
    .....oPPpppo....
    .....oPPoppno...
    .....oPPo.oppo..
    ....oBBBo.obbbo.
    ....oBBBco.owwo.
    ....owwwwo..oo..
    .....oooo.......
  `);
  L('j_l_jump', `
    .....oPppPno....
    ....oPPoppppo...
    ...oPPo.oooppo..
    ...oBBo...obbbo.
    ..oBBBo...obbbco
    ..owwwo...owwwwo
    ...ooo.....oooo.
    ................
  `);
  L('j_l_fall', `
    .....oPppPno....
    ....oPPo.opno...
    ...oPPo...oppo..
    ...oBBo...obbo..
    ..oBBBo...obbbo.
    ..owwwo...obbbco
    ...ooo....owwwwo
    ...........oooo.
  `);
  L('j_l_skid', `
    .....oPppPno....
    .....oPPoppno...
    ....oPPo.oppno..
    ...oPPo...oppo..
    ..oBBBo...obbbo.
    ..oBBBco..obbbco
    ..owwwwo..owwwwo
    ...oooo....oooo.
  `);
  L('j_l_crouch', `
    ....oPPppppno...
    ...oPPopppppno..
    ...oBBBoobbbbo..
    ...oBBBcoobbbbco
    ...owwwwo.owwwwo
    ....oooo...oooo.
  `);
  L('j_l_climbA', `
    .....oPPPPPo....
    .....oPPoPPo....
    .....oPPooBBo...
    ....oBBBo.oBBo..
    ....oBBBo..owo..
    ....owwwo...o...
    .....ooo........
    ................
  `);
  A.mirrorDef('j_l_climbB', 'j_l_climbA');
  L('j_l_pound', `
    ....oPPppppno...
    ...oPPoPpoppno..
    ...oBBo...obbo..
    ...oBBBo.obbbo..
    ...owwwo.owwwo..
    ....ooo...ooo...
  `);

  // ---------------- Tiny Jamie (10x12 frames, hand-drawn whole) ----------------
  A.def('j_tiny_idle', P, `
    ..oo.oo...
    .ohyohho..
    ohyhhhhho.
    oHhHslsso.
    oHSsesesso
    .oSsssmso.
    .oRrrrqo..
    .oJjtTjo..
    .okjtTjo..
    ..oPoPo...
    .oBboBbo..
    .owwowwo..
  `);
  A.def('j_tiny_run1', P, `
    ..oo.oo...
    .ohyohho..
    ohyhhhhho.
    oHhHslsso.
    oHSsesesso
    .oSsssmso.
    .oRrrrqo..
    ojJjtTjoo.
    oskjtTjso.
    .oPoooPo..
    oBbo.oBbo.
    owwo.owwo.
  `);
  A.def('j_tiny_run2', P, `
    ..oo.oo...
    .ohyohho..
    ohyhhhhho.
    oHhHslsso.
    oHSsesesso
    .oSsssmso.
    .oRrrrqo..
    .oJjtTjo..
    .okjtTjo..
    ..oPPPo...
    ..oBbbo...
    ..owwwo...
  `);
  A.def('j_tiny_jump', P, `
    ..oo.oo.os
    .ohyohhooo
    ohyhhhhho.
    oHhHslsso.
    oHSsesesso
    .oSsssmso.
    .oRrrrqo..
    .oJjtTjo..
    .okjtTjo..
    .oPo.oPo..
    oBbo.oBbo.
    owwo..owo.
  `);

  // ---------------- POSES: runtime composition ----------------
  // each pose: legs, torso, head, ty (torso+head y offset), hy (extra head offset), hx
  const POSES = {
    idle: { l: 'j_l_stand', t: 'j_t_idle', h: 'j_head' },
    idle2: { l: 'j_l_stand', t: 'j_t_idle', h: 'j_head', hy: 1 },
    blink: { l: 'j_l_stand', t: 'j_t_idle', h: 'j_head_blink' },
    run1: { l: 'j_l_run1', t: 'j_t_runA', h: 'j_head', ty: 1 },
    run2: { l: 'j_l_run2', t: 'j_t_runA', h: 'j_head', ty: 1 },
    run3: { l: 'j_l_run3', t: 'j_t_idle', h: 'j_head', ty: 0, hy: -1 },
    run4: { l: 'j_l_run4', t: 'j_t_runB', h: 'j_head', ty: 1 },
    run5: { l: 'j_l_run5', t: 'j_t_runB', h: 'j_head', ty: 1 },
    run6: { l: 'j_l_run6', t: 'j_t_idle', h: 'j_head', ty: 0, hy: -1 },
    jump: { l: 'j_l_jump', t: 'j_t_up', h: 'j_head' },
    peak: { l: 'j_l_jump', t: 'j_t_out', h: 'j_head' },
    fall: { l: 'j_l_fall', t: 'j_t_out', h: 'j_head_shock' },
    skid: { l: 'j_l_skid', t: 'j_t_out', h: 'j_head_grit', ty: 1 },
    crouch: { l: 'j_l_crouch', t: 'j_t_crouch', h: 'j_head' },
    lookup: { l: 'j_l_stand', t: 'j_t_idle', h: 'j_head_up' },
    climb1: { l: 'j_l_climbA', t: 'j_t_climbA', h: 'j_head_back' },
    climb2: { l: 'j_l_climbB', t: 'j_t_climbB', h: 'j_head_back' },
    hurt: { l: 'j_l_fall', t: 'j_t_hurt', h: 'j_head_hurt' },
    sad: { l: 'j_l_stand', t: 'j_t_crouch', h: 'j_head_blink', hy: 2, ty: 1 }, // game over: slumped, eyes shut
    win: { l: 'j_l_stand', t: 'j_t_win', h: 'j_head_happy' },
    wall: { l: 'j_l_fall', t: 'j_t_wall', h: 'j_head_grit' },
    pound: { l: 'j_l_pound', t: 'j_t_up', h: 'j_head_grit' },
    dash: { l: 'j_l_run1', t: 'j_t_dash', h: 'j_head_grit', ty: 2, hx: 2 },
    throw: { l: 'j_l_stand', t: 'j_t_throw', h: 'j_head_grit' },
    hold: { l: 'j_l_stand', t: 'j_t_hold', h: 'j_head' },
    holdfall: { l: 'j_l_jump', t: 'j_t_hold', h: 'j_head' },
  };
  J.JAMIE_POSES = POSES;
  // Returns the layout of a pose (positions relative to feet-centre anchor), used by draw + accessories.
  J.jamiePose = (name, over = {}) => {
    const p = Object.assign({}, POSES[name] || POSES.idle, over);
    const L = A.defs[p.l], T = A.defs[p.t], H = A.defs[p.h];
    const lx = -8, ly = -L.h - (L.h < 8 ? 0 : 0) - (8 - L.h > 0 ? 0 : 0);
    // legs: bottom of the def sits on the ground (y=0); short defs (6 rows) are crouch/pound poses
    const legsY = -L.h;
    const torsoY = legsY - T.h + 1 + (p.ty || 0);
    const neckY = torsoY + (T.neck || 0);
    const headY = neckY - H.h + 2 + (p.hy || 0);
    return { p, L, T, H, legs: { x: lx, y: legsY }, torso: { x: lx, y: torsoY }, head: { x: lx + 1 + (p.hx || 0), y: headY }, neckY };
  };
  // draw Jamie with feet-centre at (x,y). opts: {flip, variant, sx, sy, scale, alpha, sil, overT, overL, overH}
  J.drawJamie = (ctx, name, x, y, o = {}) => {
    const lay = J.jamiePose(name, o.over);
    const sc = o.scale || 1;
    const flip = !!o.flip;
    // squash & stretch without resampling: whole-pixel offsets per body part
    // (squash: head and torso sink into the legs; stretch: they lift a little)
    const q = Math.max(-2, Math.min(3, Math.round((1 - (o.sy || 1)) * 7)));
    const off = { L: 0, T: q > 0 ? Math.ceil(q / 2) : Math.round(q / 2), H: q };
    const parts = [['L', lay.p.l, lay.legs], ['T', lay.p.t, lay.torso], ['H', lay.p.h, lay.head]];
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    // menus and cut-scenes: a static scarf (gameplay simulates its own in player.js)
    const f = flip ? -1 : 1, ny = Math.round(y + (lay.neckY + 1 + q) * sc);
    if (o.scarf) {
      const t = o.t || 0, pts = [];
      for (let k = 0; k <= 4; k++) {
        if (o.scarf === 'blow') pts.push([x - f * (3 + k * 3) * sc, ny + Math.round((Math.sin(t * 0.25 + k * 1.3) * Math.min(k, 2) * 0.6 + k * 0.4) * sc)]);
        else pts.push([x - f * (3 + Math.round(k * 0.7 + Math.sin(t * 0.05) * k * 0.2)) * sc, ny + k * 2 * sc]);
      }
      J.drawScarfTail(ctx, pts, f, sc);
    }
    for (const [k, nm, pos] of parts) {
      const d = A.defs[nm];
      const c = o.sil ? A.silhouette(nm, o.sil, flip) : A.get(nm, o.variant || '', flip);
      // part's left edge in un-flipped space is pos.x; flipped mirrors around x
      const px = flip ? -(pos.x + d.w) : pos.x;
      const dx = x + px * sc, dy = y + (pos.y + off[k]) * sc;
      if (sc === 1) ctx.drawImage(c, Math.round(dx), Math.round(dy));
      else ctx.drawImage(c, Math.round(dx), Math.round(dy), d.w * sc, d.h * sc);
    }
    lay.squash = q;
    if (o.scarf) J.drawScarfKnotAt(ctx, x, ny, f, sc);
    if (o.alpha !== undefined) ctx.globalAlpha = 1;
    return lay;
  };
  const SCARF = ['#a8341c', '#ef6c27', '#ffb65c'];
  // 2-px cloth band with a 1-px outline through the given points, forked frayed tip
  J.drawScarfTail = (ctx, nodes, facing, sc = 1) => {
    const pts = [], w = 2 * sc;
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i], b = nodes[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      for (let k = 0; k < n; k++) pts.push([Math.round(a[0] + (b[0] - a[0]) * (k / n)), Math.round(a[1] + (b[1] - a[1]) * (k / n)), i]);
    }
    ctx.fillStyle = '#2a1631';
    for (const [x, y] of pts) ctx.fillRect(x - 1, y - 1, w + 2, w + 2);
    for (const [x, y, i] of pts) { ctx.fillStyle = i === 0 ? SCARF[0] : SCARF[1]; ctx.fillRect(x, y, w, w); ctx.fillStyle = (i + y) % 3 === 0 ? SCARF[2] : SCARF[1]; ctx.fillRect(x, y, w, sc); }
    const tip = pts[pts.length - 1];
    if (tip) { const d = J.sign(tip[0] - pts[0][0]) || -facing; ctx.fillStyle = '#2a1631'; ctx.fillRect(tip[0] + d * w, tip[1] - 1, 2 * sc, 2 * sc); ctx.fillRect(tip[0] + d * w, tip[1] + w - 1, 2 * sc, 2 * sc); ctx.fillStyle = SCARF[1]; ctx.fillRect(tip[0] + d * w, tip[1], sc, sc); ctx.fillRect(tip[0] + d * w, tip[1] + w, sc, sc); }
  };
  J.drawScarfKnotAt = (ctx, x, ny, facing, sc = 1) => {
    const x0 = x - 4 * sc;
    ctx.fillStyle = '#2a1631'; ctx.fillRect(x0 - sc, ny - sc, 10 * sc, 4 * sc);
    ctx.fillStyle = SCARF[1]; ctx.fillRect(x0, ny, 8 * sc, 2 * sc);
    ctx.fillStyle = SCARF[2]; ctx.fillRect(x0 + sc, ny, 4 * sc, sc);
    ctx.fillStyle = SCARF[0]; ctx.fillRect(x0 + (facing > 0 ? 0 : 6 * sc), ny, 2 * sc, 2 * sc);
  };
})();
