'use strict';
/* Jamie, the hero. Hand-drawn heads / torsos / shoes / hands, plus a tiny pixel rig that rasterises
   jeans and sleeves from joint positions (so limbs keep the same volume in every frame).
   Design: auburn hair swept back into a man bun at the crown over a buzzed undercut (darker, flat,
   stubbly sides and back with the ear showing), light stubble, teal jacket over a white tee, jeans,
   red sneakers, long orange scarf (the tail and knot are drawn in player.js).
   Sprites face RIGHT; every pose is anchored at the feet centre. */
(() => {
  const A = J.art;
  // Hue-shifted ramps: shadows lean purple/blue, highlights lean warm.
  const P = {
    o: '#2a1631', // coloured outline (deep plum)
    H: '#5a2117', h: '#963b1f', y: '#cf6630', z: '#f59b4f', // hair (long, swept back)
    D: '#4e3444', d: '#765660', // buzzed undercut: flat, cool stubble tones
    S: '#c46a55', s: '#f6b993', l: '#ffe2c6', u: '#c98a74', // skin; u = light face stubble
    e: '#1c1028', W: '#ffffff', m: '#8e2a3a',
    R: '#a8341c', r: '#ef6c27', q: '#ffb65c', // scarf
    J: '#124d57', j: '#1d8582', i: '#4cc9b4', k: '#0b3640', // jacket
    t: '#f3efe2', T: '#a9a3c4', // tee
    P: '#1c2a62', p: '#3554a6', n: '#6a8ddd', // jeans
    B: '#741226', b: '#d42f3d', c: '#ff7a6a', w: '#efe3cc', // sneakers
    g: '#e8a24a', G: '#9c5a1e', // belt buckle / misc
  };
  J.JAMIE_PAL = P;
  // statue palette for the 'stone' pose: J.drawJamie(ctx, 'stone', x, y, { variant: 'jstone' })
  const STONE = { o: '#2a2838', H: '#4a4a5c', h: '#6c6c80', y: '#8a8a9c', z: '#a8a8b8', d: '#606074', D: '#4a4a5c', S: '#70708a', s: '#9a9aae', l: '#b8b8c8', u: '#7c7c92', e: '#3a3a4c', W: '#b8b8c8', m: '#4a4a5c', R: '#55556a', r: '#7c7c92', q: '#9a9aae', J: '#4a4a5c', j: '#6c6c80', i: '#9a9aae', k: '#3a3a4c', t: '#a8a8b8', T: '#7c7c92', P: '#3a3a4c', p: '#55556a', n: '#7c7c92', B: '#4a4a5c', b: '#6c6c80', c: '#8a8a9c', w: '#a8a8b8', g: '#8a8a9c', G: '#55556a' };
  A.variant('jstone', STONE);

  const rowsOf = (g) => (Array.isArray(g) ? g : g.split('\n').map((r) => r.trim()).filter(Boolean));
  const def = (name, grid, o) => {
    const rows = rowsOf(grid);
    if (rows.some((r) => r.length !== rows[0].length)) console.warn('jamie sprite: ragged rows in ' + name);
    return A.def(name, P, rows, o);
  };

  // =====================================================================================
  // HEADS (14x13). Each head is drawn without its bun ('<name>_nb', used by the rig so the bun
  // can lag a pixel behind) and with it ('<name>', e.g. 'j_head' = the HUD lives icon).
  // =====================================================================================
  def('j_bun', `
    .ooo..
    ozyho.
    oyyhHo
    ohhHo.
    .oo...
  `);
  def('j_bun_f', `
    .oooo.
    oyzzho
    ohyhHo
    .oHHo.
  `);
  def('j_bun_b', `
    .oooo.
    oyzzho
    ozyyho
    ohhhHo
    .eeee.
  `);
  // bun z: 'f' = drawn over the head (side / back views), 'b' = tucked behind the crown (front view)
  const head = (name, grid, bun, bx, by, z) => {
    def(name + '_nb', grid);
    const parts = [{ name: name + '_nb', x: 0, y: 0 }], bp = { name: bun, x: bx, y: by };
    if (z === 'b') parts.unshift(bp); else parts.push(bp);
    A.compose(name, 14, 13, parts);
    A.defs[name].bun = A.defs[name + '_nb'].bun = { s: bun, x: bx, y: by, z };
  };
  const face = (name, base, px) => {
    const b = A.defs[base].bun;
    A.patch(name + '_nb', base + '_nb', px);
    const parts = [{ name: name + '_nb', x: 0, y: 0 }], bp = { name: b.s, x: b.x, y: b.y };
    if (b.z === 'b') parts.unshift(bp); else parts.push(bp);
    A.compose(name, 14, 13, parts);
    A.defs[name].bun = A.defs[name + '_nb'].bun = b;
  };
  // side (3/4) view, facing right: hair swept up and back into the bun, shaved side with the ear
  head('j_head', `
    ..............
    .......ooo....
    .....oozzyoo..
    ...ooyzyyyyhoo
    ..ohhhyyhhhhho
    .oDDHhhhhhhhHo
    .oddDHHHhhhlso
    .odDddDSsssslo
    .oddSSdsseseso
    .odDsSdssesess
    ..oDdduussSmso
    ...oDuuuuuuuo.
    ....ooooooooo.
  `, 'j_bun', 0, 0, 'f');
  face('j_head_blink', 'j_head', [[8, 8, 's'], [11, 8, 's'], [7, 9, 'S'], [12, 9, 'e']]);
  face('j_head_hurt', 'j_head', [[8, 7, 'H'], [11, 7, 'H'], [8, 8, 's'], [11, 8, 's'], [7, 9, 'e'], [12, 9, 'e'], [10, 10, 'o'], [11, 10, 'o'], [10, 11, 'm'], [11, 11, 'o']]);
  face('j_head_happy', 'j_head', [[8, 8, 's'], [11, 8, 's'], [7, 8, 'e'], [9, 8, 'e'], [12, 8, 'e'], [10, 8, 'e'], [8, 9, 's'], [11, 9, 's'], [9, 10, 'o'], [10, 10, 'W'], [11, 10, 'W'], [12, 10, 'o'], [10, 11, 'm'], [11, 11, 'o']]);
  face('j_head_up', 'j_head', [[8, 7, 'e'], [11, 7, 'e'], [8, 9, 's'], [11, 9, 's'], [10, 10, 's'], [11, 10, 'o']]);
  face('j_head_grit', 'j_head', [[8, 8, 'H'], [11, 8, 'H'], [7, 8, 'S'], [12, 8, 'H'], [10, 10, 'W'], [11, 10, 'W'], [9, 10, 'o'], [12, 10, 'o']]);
  face('j_head_shock', 'j_head', [[8, 7, 'e'], [11, 7, 'e'], [10, 10, 'o'], [11, 10, 'o'], [10, 11, 'o'], [11, 11, 'm']]);
  // facing the camera: bun peeks over the crown, undercut and ears on both sides
  head('j_head_front', `
    ..............
    ..............
    ....oooooo....
    ...ohyzzyhho..
    ..ohyzyyyhhHo.
    .oDHhyhhhhHDo.
    .odHsslsssHdo.
    oSdssssssssdSo
    osdsessssesdso
    .odsessSsesdo.
    .oDussmSssuDo.
    ..oDuuuuuuDo..
    ...oooooooo...
  `, 'j_bun_f', 4, 0, 'b');
  face('j_head_front_blink', 'j_head_front', [[4, 8, 's'], [9, 8, 's']]);
  // big grin with a wink, for the thumbs up
  face('j_head_grin', 'j_head_front', [[3, 9, 'e'], [4, 8, 'e'], [5, 9, 'e'], [4, 9, 's'], [3, 10, 'S'], [10, 10, 'S'], [4, 10, 'o'], [5, 10, 'W'], [6, 10, 'W'], [7, 10, 'W'], [8, 10, 'W'], [9, 10, 'o'], [4, 11, 'u'], [5, 11, 'o'], [6, 11, 'm'], [7, 11, 'm'], [8, 11, 'o'], [9, 11, 'u']]);
  // both eyes shut in a happy squint, for the dance
  face('j_head_joy', 'j_head_front', [[3, 9, 'e'], [4, 8, 'e'], [5, 9, 'e'], [4, 9, 's'], [8, 9, 'e'], [9, 8, 'e'], [10, 9, 'e'], [9, 9, 's'], [3, 10, 'S'], [10, 10, 'S'], [5, 10, 'o'], [6, 10, 'W'], [7, 10, 'W'], [8, 10, 'o'], [6, 11, 'm'], [7, 11, 'm']]);
  // from behind: the bun and its tie, shaved back and sides
  head('j_head_back', `
    ..............
    ..............
    ....oooooo....
    ...ohyyhyho...
    ..ohyhhhhyho..
    .ohhhhhhhhhho.
    .odHHhhhhHHdo.
    oSdDHHHHHHDdSo
    osdddddddddsso
    .odDddddddDdo.
    .oDdddddddDDo.
    ..oDDddddDDo..
    ...oooooooo...
  `, 'j_bun_b', 4, 0, 'f');

  // =====================================================================================
  // TORSOS (16 wide, no arms). Rows 0-3 sit under the scarf knot player.js draws; belt row last.
  // =====================================================================================
  def('j_t_side', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....okJJrttjo...
    ....okJJJtTjo...
    ....okJJJtTjo...
    ....okJJJtTio...
    ....okkJJtTjo...
    .....okJJJjko...
    .....oPGgPPo....
  `);
  // leaning into a run: the chest (below the knot) a pixel ahead of the hips
  def('j_t_lean', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....okJJrttjo...
    ....okJJJtTjo...
    .....okJJJtTjo..
    .....okJJJtTio..
    ....okkJJtTjo...
    .....okJJJjko...
    .....oPGgPPo....
  `);
  // leaning back (skid, recoil): the chest a pixel behind the hips
  def('j_t_recoil', `
    .....oRrrqo.....
    ....oRrrrrro....
    ....okJJrttjo...
    ....okJJJtTjo...
    ...okJJJtTjo....
    ...okJJJtTio....
    ....okkJJtTjo...
    .....okJJJjko...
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
    ....oijttTjJo...
    ....oijttTjJo...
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

  // =====================================================================================
  // RIG: limbs are rasterised with a 2x2 brush, lit on their front/top edge, then outlined.
  // =====================================================================================
  const cellsOf = (pts) => {
    const m = new Map();
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1], n = Math.max(1, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      for (let k = 0; k <= n; k++) {
        const x = Math.round(a[0] + (b[0] - a[0]) * k / n), y = Math.round(a[1] + (b[1] - a[1]) * k / n);
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) m.set((x + dx) + ',' + (y + dy), [x + dx, y + dy]);
      }
    }
    return m;
  };
  // a layer = Map 'x,y' -> char. shade a limb: lit pixels on the leading (right) / top edge
  const limb = (pts, main, lit) => {
    const c = cellsOf(pts), L = new Map();
    for (const [k, [x, y]] of c) L.set(k, (!c.has((x + 1) + ',' + y) || !c.has(x + ',' + (y - 1))) && c.has((x - 1) + ',' + y) ? lit : main);
    return L;
  };
  const stampTo = (L, grid, x0, y0, remap) => {
    const rows = rowsOf(grid);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') L.set((x0 + x) + ',' + (y0 + y), remap && remap[r[x]] || r[x]); });
  };
  // flatten layers back-to-front onto a grid; each layer gets its own 1-px outline
  const flatten = (layers, w, h, ox, oy) => {
    const g = Array.from({ length: h }, () => Array(w).fill('.'));
    const put = (x, y, ch) => { const gx = x + ox, gy = y + oy; if (gx >= 0 && gy >= 0 && gx < w && gy < h) g[gy][gx] = ch; };
    for (const L of layers) {
      for (const [k] of L) {
        const [x, y] = k.split(',').map(Number);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!L.has((x + dx) + ',' + (y + dy))) put(x + dx, y + dy, 'o');
      }
      for (const [k, ch] of L) { const [x, y] = k.split(',').map(Number); put(x, y, ch); }
    }
    return g.map((r) => r.join(''));
  };

  // ---- shoes (facing right). [grid, dx, dy]: offset of the grid from the ankle (the shin brush's last top-left) ----
  const SHOE = {
    flat: [`
      Bbbb.
      Bbbbc
      wwwww
    `, -1, 1],
    heel: [`
      ...cc
      .Bbbc
      Bbbbw
      wwww.
    `, -1, 0],
    toe: [`
      Bb..
      Bbbc
      .wwc
    `, -1, 1],
    point: [`
      Bb..
      Bbbc
      .bww
    `, -1, 1],
    kick: [`
      wBb.
      wbbb
      .Bbc
    `, -2, 0],
    front: [`
      .bc.
      Bbbb
      wwww
    `, -1, 1],
  };
  const FAR_SHOE = { b: 'B', c: 'b' };
  // leg: hip, thigh vector, shin vector, shoe (legs-local cells: x from the feet centre, y down from the hip row)
  const leg = (spec, far) => {
    const [hip, tv, sv, shoe] = spec, knee = add(hip, tv), ankle = add(knee, sv);
    const L = limb([hip, knee, ankle], far ? 'P' : 'p', far ? 'p' : 'n');
    const s = SHOE[shoe || 'flat'];
    stampTo(L, s[0], ankle[0] + s[1], ankle[1] + s[2], far ? FAR_SHOE : null);
    return L;
  };
  // legs def: hip on row 0; the lowest foot (plus o.lift) stands on the ground below the last row; feet centre = column 12
  const legs = (name, near, far, o = {}) => {
    const layers = o.nearFirst ? [leg(near, false), leg(far, true)] : [leg(far, true), leg(near, false)];
    let low = 0;
    for (const L of layers) for (const k of L.keys()) low = Math.max(low, +k.split(',')[1]);
    def(name, flatten(layers, 24, o.h || low + 2 + (o.lift || 0), 12, 0));
  };
  const add = (a, d) => [a[0] + d[0], a[1] + d[1]];
  const NH = [-1, 0], FH = [0, 0]; // hips: near (camera side) and far leg
  const LN = (tv, sv, shoe) => [NH, tv, sv, shoe], LF = (tv, sv, shoe) => [FH, tv, sv, shoe];

  // ---- arms: shoulder (torso cells), upper-arm vector, forearm vector, hand ----
  const HAND = {
    thumb: [`
      l..
      s..
      sss
      sSS
    `, 0, -2],
  };
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const armLayer = (sh, ua, fa, hand, far) => {
    const e = add(sh, ua), w = add(e, fa);
    const L = limb([sh, e, w], far ? 'J' : 'j', far ? 'j' : 'i');
    const hd = HAND[hand];
    if (hd) { stampTo(L, hd[0], w[0] + hd[1], w[1] + hd[2]); L.hand = [w[0] + 1, w[1] + 1]; } else {
      const h = add(w, hand || [sgn(fa[0]), sgn(fa[1])]);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) L.set((h[0] + dx) + ',' + (h[1] + dy), far ? 'S' : (dy ? 'S' : 's'));
      if (!far) L.set(h[0] + ',' + (h[1] + 1), 's');
      L.hand = [h[0] + 1, h[1] + 1];
    }
    return L;
  };
  let armN = 0;
  const armMemo = {};
  const arm = (sh, ua, fa, hand, layer, far) => {
    const key = JSON.stringify([sh, ua, fa, hand, layer, far]);
    if (armMemo[key]) return armMemo[key];
    const L = armLayer(sh, ua, fa, hand, far);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const k of L.keys()) { const [x, y] = k.split(',').map(Number); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const name = 'j_arm' + (armN++);
    const d = def(name, flatten([L], x1 - x0 + 3, y1 - y0 + 3, 1 - x0, 1 - y0));
    d.ox = x0 - 1; d.oy = y0 - 1; d.layer = layer || (far ? 'b' : 'f'); d.hand = L.hand;
    return (armMemo[key] = name);
  };
  // shoulder sockets (torso cells): side view near / far, front & back view left / right
  const N = [6, 3], F = [10, 3], SL = [4, 3], SR = [11, 3];
  const AN = (ua, fa, hand, layer) => arm(N, ua, fa, hand, layer || 'f');
  const AF = (ua, fa, hand) => arm(F, ua, fa, hand, 'b', true);
  const AL = (ua, fa, hand, layer) => arm(SL, ua, fa, hand, layer || 'f');
  const AR = (ua, fa, hand, layer) => arm(SR, ua, fa, hand, layer || 'f');

  // =====================================================================================
  // LEGS
  // =====================================================================================
  legs('j_l_stand', [[-2, 0], [0, 2], [0, 2]], [[1, 0], [0, 2], [0, 2]]);
  // run: contact, down, passing (up) for each leg, near leg forward first
  legs('j_l_run1', LN([2, 2], [2, 1], 'heel'), LF([-2, 2], [-2, 1], 'toe'));
  legs('j_l_run2', LN([2, 1], [-1, 1], 'flat'), LF([-1, 2], [-3, 0], 'kick'));
  legs('j_l_run3', LN([0, 2], [0, 2], 'toe'), LF([2, 1], [0, 2], 'point'));
  legs('j_l_run4', LN([-2, 2], [-2, 1], 'toe'), LF([2, 2], [2, 1], 'heel'));
  legs('j_l_run5', LN([-1, 2], [-3, 0], 'kick'), LF([2, 1], [-1, 1], 'flat'));
  legs('j_l_run6', LN([2, 1], [0, 2], 'point'), LF([0, 2], [0, 2], 'toe'));
  legs('j_l_jump', LN([3, 0], [0, 2], 'point'), LF([-1, 2], [-2, 2], 'point'), { h: 9 });
  legs('j_l_peak', LN([2, 1], [-1, 2], 'point'), LF([-2, 1], [-1, 2], 'point'), { h: 9 });
  legs('j_l_fall', LN([1, 2], [0, 2], 'flat'), LF([-1, 2], [-1, 2], 'point'), { h: 9 });
  legs('j_l_skid', LN([2, 1], [2, 1], 'heel'), LF([-1, 2], [-1, 1], 'flat'));
  legs('j_l_crouch', LN([2, 0], [-1, 2], 'flat'), LF([3, 0], [-1, 2], 'flat'));
  legs('j_l_pound', LN([2, 0], [0, 2], 'point'), LF([2, 1], [-1, 1], 'point'), { h: 7 });
  legs('j_l_wall', LN([3, 0], [1, 2], 'toe'), LF([0, 2], [-1, 2], 'point'), { h: 9 });
  const FL = [-2, 0], FR = [1, 0];
  legs('j_l_front', [FL, [-1, 2], [0, 2], 'front'], [FR, [1, 2], [0, 2], 'front']);
  legs('j_l_fclose', [FL, [0, 2], [0, 2], 'front'], [FR, [0, 2], [0, 2], 'front']);
  legs('j_l_fbend', [FL, [-1, 1], [0, 2], 'front'], [FR, [1, 1], [0, 2], 'front']);
  legs('j_l_fstepL', [FL, [-1, 1], [0, 1], 'front'], [FR, [1, 2], [0, 2], 'front']);
  legs('j_l_fstepR', [FL, [-1, 2], [0, 2], 'front'], [FR, [1, 1], [0, 1], 'front']);
  legs('j_l_climbA', [FL, [0, 1], [0, 1], 'front'], [FR, [0, 2], [0, 2], 'front']);
  legs('j_l_climbB', [FL, [0, 2], [0, 2], 'front'], [FR, [0, 1], [0, 1], 'front']);
  legs('j_l_swimA', LN([-2, 1], [-2, 0], 'point'), LF([-1, 2], [-2, 1], 'point'), { h: 8 });
  legs('j_l_swimB', LN([-2, 0], [-3, 0], 'kick'), LF([-2, 1], [-3, 1], 'kick'), { h: 8 });
  legs('j_l_surf', LN([-2, 1], [-1, 2], 'flat'), LF([2, 1], [1, 2], 'flat'));
  legs('j_l_lunge', LN([2, 1], [1, 2], 'flat'), LF([-2, 1], [-2, 1], 'toe'));

  // =====================================================================================
  // POSES. Bun lag: the bun shows where the head was a frame ago (run hips 8/7/9 px -> lag -1/-1/+1).
  // l / t / h: legs, torso, head sprite. ty: torso+head y offset, hy / hx: extra head offset, tx: torso+head x.
  // arms: generated arm sprites ('b' behind the body, 'm' between torso and head, 'f' in front). bun: [dx, dy] lag.
  // hand: [x, y] in torso cells, exported in the layout for held / hooked things.
  // =====================================================================================
  const DN = () => [AF([0, 2], [0, 1]), AN([0, 2], [0, 1])];
  const REST = () => [AF([0, 2], [0, 1]), AN([-1, 2], [2, 1])]; // near hand resting on the front of the hip
  const POSES = {
    idle: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head', arms: REST() },
    idle2: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head', ty: 1, arms: REST(), bun: [0, -1] },
    blink: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head_blink', arms: REST() },
    run1: { l: 'j_l_run1', t: 'j_t_lean', h: 'j_head', hx: 1, arms: [AF([2, 1], [2, -1]), AN([-1, 2], [-2, 1])], bun: [0, -1] },
    run2: { l: 'j_l_run2', t: 'j_t_lean', h: 'j_head', hx: 1, arms: [AF([1, 2], [2, -1]), AN([-1, 2], [-1, 1])], bun: [0, -1] },
    run3: { l: 'j_l_run3', t: 'j_t_lean', h: 'j_head', hx: 1, arms: [AF([0, 2], [1, 1]), AN([0, 2], [1, 0])], bun: [-1, 1] },
    run4: { l: 'j_l_run4', t: 'j_t_lean', h: 'j_head', hx: 1, arms: [AF([-1, 2], [-2, 1]), AN([1, 2], [3, -1])], bun: [0, -1] },
    run5: { l: 'j_l_run5', t: 'j_t_lean', h: 'j_head', hx: 1, arms: [AF([-1, 2], [-1, 1]), AN([1, 2], [2, 0])], bun: [0, -1] },
    run6: { l: 'j_l_run6', t: 'j_t_lean', h: 'j_head', hx: 1, arms: [AF([0, 2], [1, 1]), AN([0, 2], [-1, 1])], bun: [-1, 1] },
    jump: { l: 'j_l_jump', t: 'j_t_side', h: 'j_head', arms: [AF([2, -1], [2, -2]), AN([-1, 2], [-2, 1])], bun: [0, 1] },
    peak: { l: 'j_l_peak', t: 'j_t_side', h: 'j_head', arms: [AF([2, 0], [2, -1]), AN([-2, 1], [-2, -1])] },
    fall: { l: 'j_l_fall', t: 'j_t_side', h: 'j_head_shock', arms: [AF([2, -1], [1, -2]), AN([-2, -1], [-1, -2])], bun: [0, -1] },
    skid: { l: 'j_l_skid', t: 'j_t_recoil', h: 'j_head_grit', ty: 1, hx: -1, arms: [AF([2, -1], [2, -1]), AN([-2, 0], [-2, -1])], bun: [1, 0] },
    crouch: { l: 'j_l_crouch', t: 'j_t_low', h: 'j_head', hx: 1, arms: [AF([1, 1], [2, 1]), AN([1, 1], [2, 1])] },
    lookup: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head_up', hx: -1, arms: DN() },
    climb1: { l: 'j_l_climbA', t: 'j_t_back', h: 'j_head_back', arms: [AR([1, -4], [0, -4]), AL([-1, -2], [0, -2])] },
    climb2: { l: 'j_l_climbB', t: 'j_t_back', h: 'j_head_back', arms: [AR([1, -2], [0, -2]), AL([-1, -4], [0, -4])], bun: [0, 1] },
    hurt: { l: 'j_l_fall', t: 'j_t_recoil', h: 'j_head_hurt', hx: -1, arms: [AF([2, -1], [2, -1]), AN([-2, -1], [-2, -1])], bun: [0, -1] },
    sad: { l: 'j_l_stand', t: 'j_t_low', h: 'j_head_blink', hy: 2, hx: 1, arms: [AN([0, 2], [0, 1])] },
    win: { l: 'j_l_front', t: 'j_t_front', h: 'j_head_joy', arms: [AR([2, -2], [1, -2]), AL([-2, -2], [-1, -2])] },
    wall: { l: 'j_l_wall', t: 'j_t_side', h: 'j_head_grit', arms: [AF([2, -1], [1, -2]), AN([3, 0], [3, -1])], bun: [-1, -1] },
    pound: { l: 'j_l_pound', t: 'j_t_low', h: 'j_head_grit', arms: [AF([2, -1], [1, -3]), AN([-2, -1], [-1, -3])], bun: [0, -1] },
    dash: { l: 'j_l_lunge', t: 'j_t_lean', h: 'j_head_grit', ty: 1, hx: 2, arms: [AF([-2, 1], [-2, 0]), AN([-2, 1], [-2, 1])], bun: [-1, 0] },
    throw: { l: 'j_l_lunge', t: 'j_t_side', h: 'j_head_grit', hx: 1, arms: [AF([-1, 2], [-1, 1]), AN([3, 0], [3, 0])] },
    hold: { l: 'j_l_stand', t: 'j_t_side', h: 'j_head', hx: -1, arms: [AF([0, 2], [0, 1]), AN([4, -3], [2, -4])] },
    holdfall: { l: 'j_l_peak', t: 'j_t_side', h: 'j_head', hx: -1, arms: [AF([1, 2], [0, 1]), AN([4, -3], [2, -4])], bun: [0, -1] },
    // ---- level-clear routine ----
    dance1: { l: 'j_l_fstepL', t: 'j_t_front', h: 'j_head_joy', tx: 1, arms: [AL([-2, 1], [2, 2]), AR([1, -2], [1, -3])], bun: [-1, 0] },
    dance2: { l: 'j_l_fbend', t: 'j_t_front', h: 'j_head_grin', arms: [AR([2, -2], [1, -2]), AL([-2, -2], [-1, -2])], bun: [0, -1] },
    dance3: { l: 'j_l_fstepR', t: 'j_t_front', h: 'j_head_joy', tx: -1, arms: [AR([2, 1], [-2, 2]), AL([-1, -2], [-1, -3])], bun: [1, 0] },
    dance4: { l: 'j_l_fstepR', t: 'j_t_back', h: 'j_head_back', arms: [AR([2, -1], [2, 0]), AL([-2, -1], [-2, 0])], bun: [0, 1] },
    front: { l: 'j_l_front', t: 'j_t_front', h: 'j_head_front', arms: [AR([0, 2], [0, 1]), AL([0, 2], [0, 1])] },
    thumbsup: { l: 'j_l_front', t: 'j_t_front', h: 'j_head_grin', arms: [AL([-2, 1], [2, 2]), AR([2, 0], [2, -1], 'thumb')] },
    // ---- abilities ----
    swim1: { l: 'j_l_swimA', t: 'j_t_side', h: 'j_head', hx: 1, arms: [AF([2, -1], [2, 0]), AN([2, -1], [3, 0])] },
    swim2: { l: 'j_l_swimB', t: 'j_t_side', h: 'j_head', hx: 1, arms: [AF([1, 2], [1, 1]), AN([1, 2], [0, 1])], bun: [-1, 0] },
    swing1: { l: 'j_l_lunge', t: 'j_t_side', h: 'j_head_grit', hx: 1, arms: [AF([-2, -3], [-1, -3]), AN([-2, -4], [-1, -4])], bun: [1, 0] },
    swing2: { l: 'j_l_lunge', t: 'j_t_lean', h: 'j_head_grit', ty: 1, hx: 1, arms: [AF([2, 1], [2, 2]), AN([2, 1], [2, 2])], bun: [-1, -1] },
    hang: { l: 'j_l_fall', t: 'j_t_side', h: 'j_head_up', hx: -1, arms: [AF([0, 2], [0, 1]), AN([4, -3], [2, -4])], bun: [0, 1] },
    cast: { l: 'j_l_lunge', t: 'j_t_side', h: 'j_head_grit', hx: 1, arms: [AF([-1, 2], [-1, 1]), AN([3, -1], [3, -1])] },
    surf: { l: 'j_l_surf', t: 'j_t_side', h: 'j_head', arms: [AF([2, 0], [2, -1]), AN([-2, 0], [-2, -1])] },
    stone: { l: 'j_l_front', t: 'j_t_front', h: 'j_head_front_blink', arms: [AL([0, 2], [0, 1]), AR([0, 2], [0, 1])] },
  };
  J.JAMIE_POSES = POSES;
  // Returns the layout of a pose (positions relative to the feet-centre anchor), used by draw + accessories.
  J.jamiePose = (name, over) => {
    const p = over ? Object.assign({}, POSES[name] || POSES.idle, over) : (POSES[name] || POSES.idle);
    const L = A.defs[p.l], T = A.defs[p.t], H = A.defs[p.h];
    const tx = -8 + (p.tx || 0);
    const legsY = -L.h; // the bottom of the legs sits on the ground; short defs are crouched poses
    const torsoY = legsY - T.h + 1 + (p.ty || 0);
    const neckY = torsoY;
    const headY = neckY - H.h + 1 + (p.hy || 0);
    const lay = { p, L, T, H, legs: { x: -12, y: legsY }, torso: { x: tx, y: torsoY }, head: { x: tx + 1 + (p.hx || 0), y: headY }, neckY };
    // hand: the grip point of the front-most arm (things held, thrown, hooked); a pose may name another arm
    const ha = p.hand || (p.arms && p.arms.length && A.defs[p.arms[p.handArm === undefined ? p.arms.length - 1 : p.handArm]].hand);
    if (ha) lay.hand = { x: tx + ha[0], y: torsoY + ha[1] };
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
      if (!d) return;
      const c = o.sil ? A.silhouette(nm, o.sil, flip) : A.get(nm, o.variant || '', flip);
      if (!c) return;
      // part's left edge in un-flipped space is px0; flipped mirrors around x
      const px = flip ? -(px0 + d.w) : px0;
      const dx = Math.round(x + px * sc), dy = Math.round(y + py0 * sc);
      if (sc === 1) ctx.drawImage(c, dx, dy);
      else ctx.drawImage(c, dx, dy, d.w * sc, d.h * sc);
    };
    const arms = p.arms || [];
    const putArm = (nm) => { const d = A.defs[nm]; put(nm, lay.torso.x + d.ox, lay.torso.y + d.oy + qT); };
    for (const a of arms) if (A.defs[a].layer === 'b') putArm(a);
    put(p.l, lay.legs.x, lay.legs.y);
    put(p.t, lay.torso.x, lay.torso.y + qT);
    for (const a of arms) if (A.defs[a].layer === 'm') putArm(a);
    const hb = lay.H.bun;
    if (hb && A.defs[p.h + '_nb']) {
      const b = p.bun || [0, 0];
      // the bun trails the head: pose lag plus one more pixel while squashed / stretched
      const bx = lay.head.x + hb.x + b[0], by = lay.head.y + q + hb.y + b[1] + (q > 1 ? 1 : q < 0 ? -1 : 0);
      if (hb.z === 'b') put(hb.s, bx, by);
      put(p.h + '_nb', lay.head.x, lay.head.y + q);
      if (hb.z !== 'b') put(hb.s, bx, by);
    } else put(p.h, lay.head.x, lay.head.y + q);
    for (const a of arms) if (A.defs[a].layer === 'f') putArm(a);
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

  // =====================================================================================
  // Tiny Jamie (10x12 frames, hand-drawn whole; anchored at the feet centre)
  // =====================================================================================
  def('j_tiny_idle', `
    .ooo......
    ozyhoooo..
    oyhyzyyhoo
    .oDHHhhhso
    .odSsesseo
    .oDdussmso
    ..oRrrrqo.
    ..oJjtTjo.
    ..okjtTso.
    ...oPoPo..
    ..oBboBbo.
    ..owwowwo.
  `);
  def('j_tiny_run1', `
    .ooo......
    ozyhoooo..
    oyhyzyyhoo
    .oDHHhhhso
    .odSsesseo
    .oDdussmso
    ..oRrrrqoo
    .osJjtTjso
    ..okjtTjo.
    ..oPoooPo.
    .oBbo.oBbo
    .owwo.owwo
  `);
  def('j_tiny_run2', `
    ..........
    ..ooo.....
    .ozyoooo..
    oohyzyyhoo
    .oDHHhhhso
    .odSsesseo
    .oDdussmso
    ..oRrrrqo.
    ..oJjtTso.
    ...oPPPo..
    ...oBbbo..
    ...owwwo..
  `);
  def('j_tiny_jump', `
    .ooo......
    ozyhoooo..
    oyhyzyyhoo
    .oDHHhhhso
    .odSsesseo
    .oDdussmso
    .ooRrrrqoo
    osJjjtTjso
    .ookjtTjo.
    ..oPo.oPo.
    .oBbo.oBbo
    .owwo..owo
  `);
  for (const n of ['idle', 'run1', 'run2', 'jump']) { A.defs['j_tiny_' + n].ax = 5; A.defs['j_tiny_' + n].ay = 12; }
})();
