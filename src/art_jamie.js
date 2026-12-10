'use strict';
/* Jamie: hand-authored pixel parts (legs / torso / arms / head / bun) rigged into animation poses.
   Design: auburn hair swept back into a man bun (top-knot at the crown) over a buzzed undercut,
   light stubble, teal jacket, white tee, jeans, red sneakers, orange scarf (the tail is simulated
   in player.js; the knot is drawn over the collar). Sprites face RIGHT; anchor = feet centre. */
(() => {
  const A = J.art;
  // Hue-shifted ramps: shadows lean purple/blue, highlights lean warm.
  const P = {
    o: '#2a1631', // coloured outline (deep plum)
    H: '#5a2117', h: '#963b1f', y: '#cf6630', z: '#f59b4f', // hair (long, on top)
    d: '#8a5446', D: '#6b3a37', // buzzed undercut (flat stubble tones)
    S: '#c46a55', s: '#f6b993', l: '#ffe2c6', u: '#b87560', // skin / face stubble
    e: '#1c1028', W: '#ffffff', m: '#7e2636',
    R: '#a8341c', r: '#ef6c27', q: '#ffb65c', // scarf
    J: '#124d57', j: '#1d8582', i: '#4cc9b4', k: '#0b3640', // jacket
    t: '#f3efe2', T: '#a9a3c4', // tee
    P: '#1c2a62', p: '#3554a6', n: '#6a8ddd', // jeans
    B: '#741226', b: '#d42f3d', c: '#ff7a6a', w: '#efe3cc', // sneakers
    g: '#e8a24a', G: '#9c5a1e', // belt buckle / misc
  };
  J.JAMIE_PAL = P;
  // a statue palette for the 'stone' pose: J.drawJamie(ctx, 'stone', x, y, { variant: 'jstone' })
  A.variant('jstone', { H: '#4a4a5c', h: '#6c6c80', y: '#8a8a9c', z: '#a8a8b8', d: '#606074', D: '#4a4a5c', S: '#70708a', s: '#9a9aae', l: '#b8b8c8', u: '#7c7c92', e: '#3a3a4c', W: '#b8b8c8', m: '#4a4a5c', R: '#55556a', r: '#7c7c92', q: '#9a9aae', J: '#4a4a5c', j: '#6c6c80', i: '#9a9aae', k: '#3a3a4c', t: '#a8a8b8', T: '#7c7c92', P: '#3a3a4c', p: '#55556a', n: '#7c7c92', B: '#4a4a5c', b: '#6c6c80', c: '#8a8a9c', w: '#a8a8b8', g: '#8a8a9c', G: '#55556a' });

  const def = (name, grid, o) => {
    const d = A.def(name, P, grid, o);
    if (grid.split('\n').map((r) => r.trim()).filter(Boolean).some((r) => r.length !== d.w)) console.warn('jamie sprite: ragged rows in ' + name);
    return d;
  };
  const stamp = (name, base, over, ox, oy) => A.compose(name, A.defs[base].w, A.defs[base].h, [{ name: base, x: 0, y: 0 }, { name: over, x: ox, y: oy }]);

  // ---------------- BUNS (drawn over the head so they can lag a pixel behind it) ----------------
  def('j_bun', `
    .ooo.
    ozyho
    oyhHH
    ohHH.
    .oo..
  `);
  def('j_bun_c', `
    .ooo.
    ozyho
    oyhHo
    .HHH.
  `);
  def('j_bun_b', `
    .ooo.
    ozyho
    oyhHo
    ohHHo
    .ooo.
  `);
  // ---------------- HEADS (14x13) ----------------
  // head(name, grid, bun sprite, bun x, bun y): defines name (with bun; the HUD icon) and name_nb (rig)
  const head = (name, grid, bun, bx, by) => {
    def(name + '_nb', grid);
    stamp(name, name + '_nb', bun, bx, by);
    A.defs[name].bun = A.defs[name + '_nb'].bun = { s: bun, x: bx, y: by };
  };
  const face = (name, base, px) => {
    const b = A.defs[base].bun;
    A.patch(name + '_nb', base + '_nb', px);
    stamp(name, name + '_nb', b.s, b.x, b.y);
    A.defs[name].bun = A.defs[name + '_nb'].bun = b;
  };
  // side (3/4) view, facing right
  head('j_head', `
    ..............
    ......ooooo...
    ....ooyzzyyoo.
    ...oyyzzyyhhho
    ..ohyyyhhhhhho
    ..ohhhhhhhHhho
    ..oHHHHhhsslso
    ..oddddSssssso
    ..odddsSesseso
    ..oDddsSessess
    ...oDdussmmsso
    ....oDuuusuuo.
    .....ooooooo..
  `, 'j_bun', 0, 0);
  face('j_head_blink', 'j_head', [[8, 8, 's'], [11, 8, 's'], [8, 9, 'e'], [11, 9, 'e']]);
  face('j_head_hurt', 'j_head', [[8, 7, 'H'], [11, 7, 'H'], [8, 8, 'S'], [11, 8, 'S'], [8, 9, 'e'], [11, 9, 'e'], [9, 10, 'o'], [10, 10, 'o']]);
  face('j_head_happy', 'j_head', [[8, 9, 's'], [11, 9, 's'], [9, 10, 'W'], [10, 10, 'W'], [11, 10, 'W'], [9, 11, 'm'], [10, 11, 'm'], [7, 9, 'S']]);
  face('j_head_up', 'j_head', [[8, 7, 'e'], [11, 7, 'e'], [8, 9, 's'], [11, 9, 's']]);
  face('j_head_grit', 'j_head', [[8, 8, 'H'], [11, 8, 'H'], [9, 10, 'W'], [10, 10, 'W'], [11, 10, 'W']]);
  face('j_head_shock', 'j_head', [[9, 8, 'W'], [12, 8, 'W'], [9, 10, 'o'], [10, 10, 'o'], [9, 11, 'm'], [10, 11, 'm']]);
  // facing the camera
  head('j_head_front', `
    ..............
    ..............
    ....ooooooo...
    ..ooyzzyyyhoo.
    .ohyzzyyyhhhho
    .ohhyyhhhhhhho
    .odHhhsslhhHdo
    .oddsssssssddo
    .osdsesssesdso
    .osdsesssesdso
    ..oduSsmmsSudo
    ...ouuusuuuo..
    ....ooooooo...
  `, 'j_bun_c', 5, 0);
  face('j_head_front_blink', 'j_head_front', [[5, 8, 's'], [9, 8, 's']]);
  face('j_head_grin', 'j_head_front', [[5, 9, 's'], [9, 9, 's'], [4, 9, 'S'], [10, 9, 'S'], [5, 10, 's'], [9, 10, 's'], [6, 10, 'W'], [7, 10, 'W'], [8, 10, 'W'], [6, 11, 'm'], [7, 11, 'm'], [8, 11, 'm']]);
  // from behind
  head('j_head_back', `
    ..............
    ..............
    ....ooooooo...
    ..oohyyhyyhoo.
    .ohyyhyhyhyhho
    .ohhyhhhhhyhho
    .oHHhhHhHhhHHo
    .oddddddddddDo
    .osdddddddddso
    .osDdddddddDso
    ..oDDdddddDDo.
    ...oDDdSdDDo..
    ....ooooooo...
  `, 'j_bun_b', 5, 1);

  // ---------------- TORSOS (16 wide, no arms); scarf collar on top, belt row on the hips ----------------
  def('j_t_side', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....oJJjrttjo...
    ....oJJjjtTjo...
    ....oJJjjtTjo...
    ....oJJjjtTjo...
    ....okJJjtTjo...
    .....oJJjJjko...
    .....oPGgPPo....
  `);
  def('j_t_low', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....oJjjrttjo...
    ....oJjjjtTjo...
    ....okJjjtTjo...
    .....oJjjJjko...
    .....oPGgPPo....
  `);
  def('j_t_front', `
    .....oRrrqo.....
    ....oRrrrrrRo...
    ....ojjrrrjJo...
    ....ojjttTjJo...
    ....ojjttTjJo...
    ....ojjttTjJo...
    ....okjttTJko...
    .....ojttTJo....
    .....oPGgPPo....
  `);
  def('j_t_back', `
    .....oRrrro.....
    ....oRrrrrrRo...
    ....oJjjjjjJo...
    ....oJjjijjJo...
    ....oJjjijjJo...
    ....oJjjjjjJo...
    ....okJjjjJko...
    .....oJJJJJo....
    .....oPPPPPo....
  `);

  // ---------------- ARMS ----------------
  // arm(name, shoulderX, shoulderY, grid) also makes _f (shaded far-side copy) and _m / _fm (mirrored)
  const arm = (name, ax, ay, grid) => {
    const b = def(name, grid), m = { j: 'J', i: 'j', s: 'S', l: 's' };
    def(name + '_f', b.rows.map((r) => r.replace(/[jisl]/g, (c) => m[c])).join('\n'));
    A.mirrorDef(name + '_m', name); A.mirrorDef(name + '_fm', name + '_f');
    A.defs[name].sh = A.defs[name + '_f'].sh = [ax, ay];
    A.defs[name + '_m'].sh = A.defs[name + '_fm'].sh = [b.w - 1 - ax, ay];
  };
  arm('j_a_down', 1, 0, `
    okko
    ojio
    ojio
    ojio
    ojjo
    osso
    osso
    .oo.
  `);
  arm('j_a_fwd', 1, 0, `
    .oo.....
    ojio.oo.
    ojjiosso
    .ojjjsso
    ..ojjoo.
    ...oo...
  `);
  arm('j_a_fwd2', 1, 0, `
    .oo..
    ojio.
    ojio.
    ojjio
    .ojso
    .osso
    ..oo.
  `);
  arm('j_a_upf', 1, 5, `
    .....oo.
    ....osso
    ...oisso
    ..ojio..
    .ojio...
    ojjo....
    .oo.....
  `);
  arm('j_a_out', 1, 1, `
    .ooooooo.
    ojjiiisso
    ojjjjjsso
    .ooooooo.
  `);
  arm('j_a_dfwd', 1, 0, `
    .oo....
    ojio...
    ojjio..
    .ojjio.
    ..ojsso
    ...osso
    ....oo.
  `);
  arm('j_a_hip', 3, 0, `
    ..oo.
    .ojio
    ojjio
    ojjo.
    ojso.
    .osso
    ..oo.
  `);
  arm('j_a_bent', 1, 5, `
    ...oo.
    ..osso
    ..osso
    ..ojio
    .ojjo.
    ojjo..
    .oo...
  `);
  arm('j_a_thumb', 1, 4, `
    ......oo..
    .....olo..
    .....oso..
    .oooooslso
    ojjiiossso
    ojjjjossso
    .ooooooooo
  `);
  arm('j_a_hang', 1, 10, `
    ....oo.
    ...osso
    ...osso
    ...ojio
    ...ojio
    ...ojio
    ...ojio
    ...ojio
    ..ojio.
    .ojjo..
    ojjo...
    .oo....
  `);

  // ---------------- LEGS (16 wide); hips on row 0; planted soles on the second-last row ----------------
  def('j_l_stand', `
    .....opnpPPo....
    .....opnoPPo....
    .....oppoPPo....
    .....oppoPPo....
    .....obbboBBo...
    ....obbbcoBBbo..
    ....owwwwowwwo..
    .....oooo.ooo...
  `);
  def('j_l_run1', `
    .....opnpPPo....
    ....oPPoppnpo...
    ...oPPo.ooppno..
    ..oPPo....oppo..
    .oBBo.....oppbo.
    .oBBo......obbco
    ..owo......owwwo
    ...o........ooo.
  `);
  def('j_l_run2', `
    .....opnpPPo....
    ....oPPoppno....
    .ooPPPo.oppo....
    oBBPPo..oppo....
    oBBwo..obbbo....
    .ooo...obbbco...
    .......owwwwo...
    ........oooo....
  `);
  def('j_l_run3', `
    .....opnpPPo....
    ....oppnoPPPPo..
    ...oppo..ooPPo..
    ..oppo.....oPPo.
    .obbo.....oBBBo.
    .obbco....owwwo.
    ..owwo.....ooo..
    ...oo...........
  `);
  def('j_l_run4', `
    .....opnpPPo....
    ....oppoPPPPo...
    ...opno.ooPPPo..
    ..oppo....oPPo..
    .obbo.....oPPBo.
    .obco......oBBbo
    ..owo......owwwo
    ...o........ooo.
  `);
  def('j_l_run5', `
    .....opnpPPo....
    ....oppoPPPo....
    .oopnpo.oPPo....
    obbppo..oPPo....
    obcwo..oBBBo....
    .ooo...oBBBbo...
    .......owwwwo...
    ........oooo....
  `);
  def('j_l_run6', `
    .....opnpPPo....
    ....oPPPoppnpo..
    ...oPPo..oopno..
    ..oPPo.....oppo.
    .oBBo.....obbbo.
    .oBBbo....owwwo.
    ..owwo.....ooo..
    ...oo...........
  `);
  def('j_l_jump', `
    .....opnpPPo....
    ....oPPoppnno...
    ...oPPo.oopppo..
    ...oPPo...obbo..
    ..oBBo....obbco.
    ..oBBbo...owwwo.
    ..owwo.....ooo..
    ...oo...........
  `);
  def('j_l_fall', `
    .....opnpPPo....
    ....oPPo.opno...
    ...oPPo...oppo..
    ...oPPo...oppo..
    ..oBBo....obbo..
    ..oBBbo...obbco.
    ..owwwo...owwwo.
    ...ooo.....ooo..
  `);
  def('j_l_skid', `
    .....opnpPPo....
    ....oppnoPPPo...
    ...oppo..oPPPo..
    ..oppo....oPPo..
    .obbbo....oPBBo.
    .obbbco....oBBbo
    .owwwwo....owwwo
    ..oooo......ooo.
  `);
  def('j_l_crouch', `
    ....oppnnPPPo...
    ...oppoppnPPPo..
    ...obbboobBBBo..
    ..obbbbcooBBBbo.
    ..owwwwwo.owwwwo
    ...ooooo...oooo.
  `);
  def('j_l_pound', `
    ....oppnnPPPo...
    ...oppopnoPPPo..
    ...obbo...oBBo..
    ...obbco.oBBbo..
    ...owwwo.owwwo..
    ....ooo...ooo...
  `);
  def('j_l_climbA', `
    .....oPppppo....
    .....oPpoppo....
    .....oPpoobbo...
    ....oBbbo.obbo..
    ....oBbbo..owo..
    ....owwwo...o...
    .....ooo........
    ................
  `);
  A.mirrorDef('j_l_climbB', 'j_l_climbA');
  def('j_l_front', `
    .....oPpppPo....
    ....oPpnopnPo...
    ....oPpo.opPo...
    ....oPpo.opPo...
    ...oobbo.obboo..
    ..obbbbo.obbbbo.
    ..owwwwo.owwwwo.
    ...oooo...oooo..
  `);
  def('j_l_fbend', `
    .....oPpppPo....
    ...ooPpnopnPoo..
    ..obbbpo.opbbbo.
    ..obbbbo.obbbbo.
    ..owwwwo.owwwwo.
    ...oooo...oooo..
  `);
  def('j_l_fstep', `
    .....oPpppPo....
    ....oPpnopnPo...
    ....oPpo.oppPo..
    ....oPpo..oppo..
    ...oobbo..obbo..
    ..obbbbo..obbbo.
    ..owwwwo...owo..
    ...oooo.....o...
  `);
  A.mirrorDef('j_l_fstepB', 'j_l_fstep');
  def('j_l_swimA', `
    .....opnpPPo....
    ...oopppoPPPo...
    ..obbppo.oPPBo..
    ..obbco..oPBBo..
    ..owwo....oBwo..
    ...oo......oo...
  `);
  def('j_l_swimB', `
    .....opnpPPo....
    ....oppnPPPo....
    ..oopppPPPo.....
    .obbppPPoo......
    obbcoBBBo.......
    owwooBBwo.......
    .oo..ooo........
  `);
  def('j_l_surf', `
    ....oppnpPPPo...
    ...oppnoooPPPo..
    ..oppoo...ooPPo.
    .obbbo.....oBBo.
    .obbbco....oBBbo
    .owwwwo....owwwo
    ..oooo......ooo.
  `);

  // ---------------- Tiny Jamie (10x12 frames, hand-drawn whole) ----------------
  def('j_tiny_idle', `
    .oo.oooo..
    oyhoyzyho.
    ohHhhhhhho
    .oodHslsso
    ..odsesess
    ..oDussmo.
    .oRrrrqo..
    .oJjtTjo..
    .okjtTjo..
    ..oPoPo...
    .oBboBbo..
    .owwowwo..
  `);
  def('j_tiny_run1', `
    .oo.oooo..
    oyhoyzyho.
    ohHhhhhhho
    .oodHslsso
    ..odsesess
    ..oDussmo.
    .oRrrrqo..
    ojJjtTjoo.
    oskjtTjso.
    .oPoooPo..
    oBbo.oBbo.
    owwo.owwo.
  `);
  def('j_tiny_run2', `
    ..........
    .oo.oooo..
    oyhoyzyho.
    ohHhhhhhho
    .oodHslsso
    ..odsesess
    ..oDussmo.
    .oRrrrqo..
    .oJjtTjo..
    ..oPPPo...
    ..oBbbo...
    ..owwwo...
  `);
  def('j_tiny_jump', `
    ooo.oooo.o
    oyhoyzyhos
    ooHhhhhhho
    .oodHslsso
    ..odsesess
    ..oDussmo.
    .oRrrrqoo.
    .oJjtTjo..
    .okjtTjo..
    .oPo.oPo..
    oBbo.oBbo.
    owwo..owo.
  `);
  // anchor the tiny frames at the feet centre (player.js draws them with J.art.draw at the feet)
  for (const n of ['idle', 'run1', 'run2', 'jump']) { A.defs['j_tiny_' + n].ax = 5; A.defs['j_tiny_' + n].ay = 12; }

  // ---------------- POSES ----------------
  // l / t / h: legs, torso, head sprite. ty: torso+head y offset, hy / hx: extra head offset, tx: torso+head x offset.
  // arms: [sprite, shoulderX, shoulderY, layer] in torso cells ('b' = behind the body, 'f' = in front). bun: [dx, dy] lag of the bun.
  // hand: [x, y] in torso cells, exported in the layout for things held or hooked.
  // shoulder sockets in torso cells: side view near / far / far raised; front + back view left / right (and raised)
  const N = [6, 3], F = [10, 3], FU = [11, 2], SL = [3, 3], SR = [13, 3], UL = [3, 2], UR = [12, 2];
  const a = (name, at, layer, dx = 0, dy = 0) => [name, at[0] + dx, at[1] + dy, layer || 'f'];
  const DN = a('j_a_down', N);
  const POSES = {
    idle: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head', arms: [DN] },
    idle2: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head', hy: 1, arms: [a('j_a_down', N, 'f', 0, 1)], bun: [0, -1] },
    blink: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head_blink', arms: [DN] },
    run1: { l: 'j_l_run1', t: 'j_t_side', h: 'j_head', hx: 1, arms: [a('j_a_fwd_m', N), a('j_a_fwd_f', F, 'b')] },
    run2: { l: 'j_l_run2', t: 'j_t_side', h: 'j_head', hx: 1, ty: 1, arms: [a('j_a_fwd2_m', N), a('j_a_fwd2_f', F, 'b')], bun: [0, -1] },
    run3: { l: 'j_l_run3', t: 'j_t_side', h: 'j_head', hx: 1, ty: -1, arms: [a('j_a_fwd2', N), a('j_a_fwd2_fm', F, 'b')], bun: [0, 1] },
    run4: { l: 'j_l_run4', t: 'j_t_side', h: 'j_head', hx: 1, arms: [a('j_a_fwd', N), a('j_a_fwd_fm', F, 'b')] },
    run5: { l: 'j_l_run5', t: 'j_t_side', h: 'j_head', hx: 1, ty: 1, arms: [a('j_a_fwd2', N), a('j_a_fwd2_fm', F, 'b')], bun: [0, -1] },
    run6: { l: 'j_l_run6', t: 'j_t_side', h: 'j_head', hx: 1, ty: -1, arms: [a('j_a_fwd2_m', N), a('j_a_fwd2_f', F, 'b')], bun: [0, 1] },
    jump: { l: 'j_l_jump', t: 'j_t_side', h: 'j_head', arms: [a('j_a_upf', FU), a('j_a_fwd2_fm', F, 'b', -2)], bun: [0, 1] },
    peak: { l: 'j_l_jump', t: 'j_t_side', h: 'j_head', arms: [a('j_a_out_m', N), a('j_a_out_f', F, 'b')] },
    fall: { l: 'j_l_fall', t: 'j_t_side', h: 'j_head_shock', arms: [a('j_a_upf_m', N), a('j_a_upf_f', FU, 'b')], bun: [0, -1] },
    skid: { l: 'j_l_skid', t: 'j_t_side', h: 'j_head_grit', ty: 1, hx: -1, arms: [a('j_a_upf_m', N), a('j_a_out_f', F, 'b')], bun: [1, 0] },
    crouch: { l: 'j_l_crouch', t: 'j_t_low', h: 'j_head', hx: 1, arms: [a('j_a_fwd2', N, 'f', 0, -1)] },
    lookup: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head_up', hx: -1, arms: [DN] },
    climb1: { l: 'j_l_climbA', t: 'j_t_back', h: 'j_head_back', arms: [a('j_a_upf', UR), a('j_a_upf_m', UL, 'f', 0, 3)] },
    climb2: { l: 'j_l_climbB', t: 'j_t_back', h: 'j_head_back', arms: [a('j_a_upf', UR, 'f', 0, 3), a('j_a_upf_m', UL)], bun: [0, 1] },
    hurt: { l: 'j_l_fall', t: 'j_t_side', h: 'j_head_hurt', hx: -1, arms: [a('j_a_upf_m', N), a('j_a_upf', FU)], bun: [0, -1] },
    sad: { l: 'j_l_stand', t: 'j_t_low', h: 'j_head_blink', hy: 2, hx: 1, arms: [a('j_a_down', N, 'f', 0, -1)] }, // game over: slumped, eyes shut
    win: { l: 'j_l_front', t: 'j_t_front', h: 'j_head_grin', arms: [a('j_a_upf', UR), a('j_a_upf_m', UL)] },
    wall: { l: 'j_l_fall', t: 'j_t_side', h: 'j_head_grit', arms: [a('j_a_upf', FU), a('j_a_fwd2_fm', F, 'b', -2)], bun: [0, -1] },
    pound: { l: 'j_l_pound', t: 'j_t_side', h: 'j_head_grit', arms: [a('j_a_upf_m', N), a('j_a_upf_f', FU, 'b')], bun: [0, -1] },
    dash: { l: 'j_l_run1', t: 'j_t_side', h: 'j_head_grit', ty: 2, hx: 2, arms: [a('j_a_out_m', N, 'f', 0, 1), a('j_a_out', F)], bun: [-1, 0] },
    throw: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head_grit', hx: 1, arms: [a('j_a_out', N, 'f', 1)], hand: [15, 3] },
    hold: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head', arms: [a('j_a_upf', FU)], hand: [16, -2] },
    holdfall: { l: 'j_l_jump', t: 'j_t_side', h: 'j_head', arms: [a('j_a_upf', FU)], hand: [16, -2], bun: [0, -1] },
    // ---- level-clear routine ----
    dance1: { l: 'j_l_fstep', t: 'j_t_front', h: 'j_head_grin', hx: -1, arms: [a('j_a_upf', UR), a('j_a_hip_m', SL, 'f', 1)], bun: [1, 0] },
    dance2: { l: 'j_l_fbend', t: 'j_t_front', h: 'j_head_front_blink', arms: [a('j_a_bent', UR, 'f', 0, 1), a('j_a_bent_m', UL, 'f', 0, 1)], bun: [0, -1] },
    dance3: { l: 'j_l_fstepB', t: 'j_t_front', h: 'j_head_grin', hx: 1, arms: [a('j_a_upf_m', UL), a('j_a_hip', SR, 'f', -1)], bun: [-1, 0] },
    dance4: { l: 'j_l_front', t: 'j_t_back', h: 'j_head_back', arms: [a('j_a_out', SR, 'f', -1), a('j_a_out_m', SL, 'f', 1)], bun: [0, 1] },
    front: { l: 'j_l_front', t: 'j_t_front', h: 'j_head_front', arms: [a('j_a_down', SL), a('j_a_down_m', SR)] },
    thumbsup: { l: 'j_l_front', t: 'j_t_front', h: 'j_head_grin', arms: [a('j_a_hip_m', SL, 'f', 1), a('j_a_thumb', UR, 'f', 0, 2)], hand: [18, 3] },
    // ---- abilities ----
    swim1: { l: 'j_l_swimA', t: 'j_t_side', h: 'j_head', hx: 1, arms: [a('j_a_out', N, 'f', 1), a('j_a_out_f', F, 'b', 0, -1)] },
    swim2: { l: 'j_l_swimB', t: 'j_t_side', h: 'j_head', hx: 1, arms: [a('j_a_dfwd_m', N), a('j_a_fwd2_f', F, 'b')], bun: [-1, 0] },
    swing1: { l: 'j_l_skid', t: 'j_t_side', h: 'j_head_grit', hx: -1, arms: [a('j_a_upf_fm', N, 'b', 1, -1), a('j_a_upf_m', N)], hand: [1, -2], bun: [1, 0] },
    swing2: { l: 'j_l_skid', t: 'j_t_side', h: 'j_head_grit', ty: 1, hx: 1, arms: [a('j_a_dfwd_f', F, 'b', 0, -1), a('j_a_dfwd', N, 'f', 1)], hand: [12, 8], bun: [-1, -1] },
    hang: { l: 'j_l_fall', t: 'j_t_side', h: 'j_head_up', arms: [a('j_a_hang', FU, 'f', 2), a('j_a_down_f', F, 'b', -5)], hand: [17, -8], bun: [0, 1] },
    cast: { l: 'j_l_skid', t: 'j_t_side', h: 'j_head_grit', hx: 1, arms: [a('j_a_out', N, 'f', 1), a('j_a_fwd2_fm', F, 'b', -2)], hand: [15, 3] },
    surf: { l: 'j_l_surf', t: 'j_t_side', h: 'j_head', arms: [a('j_a_out_m', N), a('j_a_upf_f', FU, 'b', 0, 1)] },
    stone: { l: 'j_l_front', t: 'j_t_front', h: 'j_head_front_blink', arms: [a('j_a_down', SL, 'f', 1), a('j_a_down_m', SR, 'f', -1)] },
  };
  J.JAMIE_POSES = POSES;
  // Returns the layout of a pose (positions relative to feet-centre anchor), used by draw + accessories.
  J.jamiePose = (name, over) => {
    const p = over ? Object.assign({}, POSES[name] || POSES.idle, over) : (POSES[name] || POSES.idle);
    const L = A.defs[p.l], T = A.defs[p.t], H = A.defs[p.h];
    const tx = -8 + (p.tx || 0);
    const legsY = -L.h; // the bottom of the legs sits on the ground; short defs are crouched poses
    const torsoY = legsY - T.h + 1 + (p.ty || 0);
    const neckY = torsoY;
    const headY = neckY - H.h + 1 + (p.hy || 0);
    const lay = { p, L, T, H, legs: { x: -8, y: legsY }, torso: { x: tx, y: torsoY }, head: { x: tx + 1 + (p.hx || 0), y: headY }, neckY };
    if (p.hand) lay.hand = { x: tx + p.hand[0], y: torsoY + p.hand[1] };
    return lay;
  };
  // draw Jamie with feet-centre at (x,y). opts: {flip, variant, sx, sy, scale, alpha, sil, over, scarf, t}
  J.drawJamie = (ctx, name, x, y, o = {}) => {
    const lay = J.jamiePose(name, o.over), p = lay.p;
    const sc = o.scale || 1;
    const flip = !!o.flip;
    // squash & stretch without resampling: whole-pixel offsets per body part
    // (squash: head and torso sink into the legs; stretch: they lift a little)
    const q = Math.max(-2, Math.min(3, Math.round((1 - (o.sy || 1)) * 7)));
    const qT = q > 0 ? Math.ceil(q / 2) : Math.round(q / 2);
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
    const put = (nm, px0, py0) => {
      const d = A.defs[nm];
      const c = o.sil ? A.silhouette(nm, o.sil, flip) : A.get(nm, o.variant || '', flip);
      if (!c) return;
      // part's left edge in un-flipped space is px0; flipped mirrors around x
      const px = flip ? -(px0 + d.w) : px0;
      const dx = Math.round(x + px * sc), dy = Math.round(y + py0 * sc);
      if (sc === 1) ctx.drawImage(c, dx, dy);
      else ctx.drawImage(c, dx, dy, d.w * sc, d.h * sc);
    };
    const arms = p.arms || [];
    const putArm = (a) => { const sh = A.defs[a[0]].sh; put(a[0], lay.torso.x + a[1] - sh[0], lay.torso.y + a[2] - sh[1] + qT); };
    for (const a of arms) if (a[3] === 'b') putArm(a);
    put(p.l, lay.legs.x, lay.legs.y);
    put(p.t, lay.torso.x, lay.torso.y + qT);
    const hb = lay.H.bun;
    if (hb && A.defs[p.h + '_nb']) {
      const b = p.bun || [0, 0];
      put(p.h + '_nb', lay.head.x, lay.head.y + q);
      // the bun trails the head: pose lag plus one more pixel while squashed / stretched
      put(hb.s, lay.head.x + hb.x + b[0], lay.head.y + q + hb.y + b[1] + (q > 1 ? 1 : q < 0 ? -1 : 0));
    } else put(p.h, lay.head.x, lay.head.y + q);
    for (const a of arms) if (a[3] !== 'b') putArm(a);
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
