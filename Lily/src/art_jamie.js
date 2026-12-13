/* Jamie: a parametric pixel painter. Every frame is drawn fresh from joints (hip, knee, ankle, shoulder, hand)
   so the run cycle, jump, skid, glide... all share one body. Cached by pose key. Light from the upper left. */
(function (L) {
'use strict';
const R = L.R, C = L.C, S = L.Spr;
R.lhair = L.ramp(['#120a1c', '#2a1840', '#47296a', '#6a4694', '#9a78c8']);
const BW = 44, BH = 56, FLOOR = 52, CX = 22;     // buffer; foot line; centre x
L.JAMIE_BUF = { w: BW, h: BH, floor: FLOOR, cx: CX };

function leg(s, hx, hy, ax, ay, a, b, w, ramp) {          // hip -> knee -> ankle with forward knee
  let dx = ax - hx, dy = ay - hy, d = Math.hypot(dx, dy) || 1;
  const reach = a + b - 0.05; if (d > reach) { ax = hx + dx / d * reach; ay = hy + dy / d * reach; dx = ax - hx; dy = ay - hy; d = reach; }
  const h = Math.sqrt(Math.max(0, a * a - (d / 2) * (d / 2)));
  const kx = hx + dx / 2 + (dy / d) * h, ky = hy + dy / 2 - (dx / d) * h;
  s.limb(hx, hy, kx, ky, w, ramp); s.limb(kx, ky, ax, ay, w - 0.4, ramp);
  return [kx, ky];
}
function arm(s, sx, sy, ang, len, bend, w, sleeve, skin, glove) {     // ang from straight-down, + = forward
  const ex = sx + Math.sin(ang) * len * 0.5 + bend, ey = sy + Math.cos(ang) * len * 0.5;
  const a2 = ang + (bend ? bend * 0.35 : 0);
  const hx = ex + Math.sin(a2) * len * 0.5, hy = ey + Math.cos(a2) * len * 0.5;
  s.limb(sx, sy, ex, ey, w, sleeve); s.limb(ex, ey, hx - Math.sin(a2) * 1.2, hy - Math.cos(a2) * 1.2, w - 0.6, sleeve);
  s.ell(hx, hy, w / 2 + 0.2, w / 2 + 0.2, glove || skin);
  return [hx, hy];
}

L.paintJamie = function (o) {
  const s = new S(BW, BH), big = !!o.big, ph = o.ph || 0, pose = o.pose, f = o.f | 0;
  const girl = o.who !== 'jamie';
  let legL = big ? 12 : 9, torso = big ? 11 : 7, hrx = big ? 5.6 : 5.2, hry = big ? 5.2 : 4.8;
  if (girl) { legL = big ? 11 : 9; torso = big ? 9 : 6; hrx = big ? 6.2 : 5.8; hry = big ? 5.8 : 5.4; }
  let lw = big ? 4 : 3.4, aw = big ? 3.4 : 3, bootH = big ? 4 : 3;
  if (o.tiny) { legL = 4; torso = 3; hrx = 3.9; hry = 3.6; lw = 2.2; aw = 2; bootH = 2; }
  const sp = o.speed || 0;                                  // 0..1 horizontal speed
  let bob = 0, lean = 0, drop = 0, headDx = 0, headDy = 0, mouth = 'smile', eyes = 'open';
  let legs = [{ dx: 0, lift: 0, ay: 0 }, { dx: 0, lift: 0, ay: 0 }];
  let arms = [{ a: 0.1, b: 0 }, { a: -0.1, b: 0 }];         // [back, front]
  let air = false, scarfLift = 0, hatTilt = 0;
  const run = pose === 'run';
  if (pose === 'idle') { bob = f === 1 ? 1 : 0; arms = [{ a: -0.08 - bob * 0.05, b: 0 }, { a: 0.12 + bob * 0.05, b: 0 }]; legs[0].dx = -2; legs[1].dx = 2; if (f === 2) eyes = 'blink'; if (f === 3) { mouth = 'smirk'; } }
  else if (pose === 'walk' || run) {
    const stride = run ? 5.4 : 3.8, liftH = run ? 4.6 : 3, ampArm = run ? 1.05 : 0.7;
    for (let i = 0; i < 2; i++) { const p = ph + i * Math.PI; legs[i].dx = Math.sin(p) * stride; legs[i].lift = Math.max(0, Math.cos(p)) * liftH; }
    arms = [{ a: -Math.sin(ph) * ampArm * -1, b: run ? 0.6 : 0.3 }, { a: Math.sin(ph) * ampArm * -1, b: run ? 0.6 : 0.3 }];
    arms[0].a = Math.sin(ph) * ampArm; arms[1].a = -Math.sin(ph) * ampArm;
    bob = Math.abs(Math.sin(ph)) > 0.5 ? 0 : 1; if (!run) bob = Math.cos(ph * 2) > 0.2 ? 0 : 1;
    lean = run ? 2 : 0.6; if (run) mouth = 'open'; scarfLift = 1;
  } else if (pose === 'jump') {
    air = true; lean = 1; legs[0] = { dx: -3.5, fy: -3.5 }; legs[1] = { dx: 4, fy: -6.2 };
    arms = [{ a: -0.9, b: 0.4 }, { a: 2.4, b: 0.7 }]; mouth = 'open'; scarfLift = -2;
  } else if (pose === 'fall') {
    air = true; lean = 0; legs[0] = { dx: -4, fy: -1.4 }; legs[1] = { dx: 3.4, fy: -1 };
    arms = [{ a: -1.9, b: 0.5 }, { a: 1.9, b: 0.5 }]; mouth = 'open'; scarfLift = 3;
  } else if (pose === 'skid') {
    lean = -3; legs[0] = { dx: 4.6, lift: 0 }; legs[1] = { dx: 1.4, lift: 0 }; arms = [{ a: 0.5, b: 0 }, { a: 1.5, b: 0.4 }]; mouth = 'grit'; drop = 1; scarfLift = 3;
  } else if (pose === 'crouch') {
    drop = big ? 6 : 4; lean = 2; legs[0] = { dx: -3, lift: 0 }; legs[1] = { dx: 3.5, lift: 0 }; arms = [{ a: 0.3, b: 0 }, { a: 0.9, b: 0.3 }]; headDy = 1; mouth = 'smirk';
  } else if (pose === 'hurt') {
    air = true; lean = -2; legs[0] = { dx: -3, fy: -2 }; legs[1] = { dx: 3, fy: -3 }; arms = [{ a: -2.4, b: 0 }, { a: 2.4, b: 0 }]; mouth = 'ouch'; eyes = 'shut';
  } else if (pose === 'dead') {
    air = true; lean = -1; legs[0] = { dx: -3.5, fy: -2 }; legs[1] = { dx: 3.5, fy: -2 }; arms = [{ a: -2.8, b: 0 }, { a: 2.8, b: 0 }]; mouth = 'ouch'; eyes = 'x';
  } else if (pose === 'throw') {
    lean = 1; legs[0] = { dx: -3, lift: 0 }; legs[1] = { dx: 3, lift: 0 }; arms = [{ a: -0.5, b: 0 }, { a: 1.57, b: 0 }]; mouth = 'smirk';
  } else if (pose === 'glide') {
    air = true; lean = 2; legs[0] = { dx: -3, fy: -1.5 }; legs[1] = { dx: 2, fy: -1.5 }; arms = [{ a: -1.75, b: 0 }, { a: 1.75, b: 0 }]; mouth = 'open'; scarfLift = 4;
  } else if (pose === 'pound') {
    air = true; lean = 0; legs[0] = { dx: -1.4, fy: 0 }; legs[1] = { dx: 1.6, fy: 0 }; arms = [{ a: 2.9, b: 0 }, { a: 2.9, b: 0 }]; mouth = 'grit'; scarfLift = 5;
  } else if (pose === 'wall') {
    lean = 2; legs[0] = { dx: 3, fy: -2.5 }; legs[1] = { dx: 4.2, fy: 0.8 }; arms = [{ a: 2.7, b: 0.2 }, { a: 2.4, b: 0.2 }]; mouth = 'grit';
  } else if (pose === 'win') {
    bob = f % 2; legs[0].dx = -2; legs[1].dx = 2; arms = [{ a: -0.2, b: 0 }, { a: 2.95, b: 0.0 }]; mouth = 'grin'; eyes = 'happy';
  } else if (pose === 'swim') {
    air = true; legs[0] = { dx: -3, fy: -1 + Math.sin(ph) * 2 }; legs[1] = { dx: 2, fy: -1 - Math.sin(ph) * 2 }; arms = [{ a: -1.0 + Math.sin(ph) * .4, b: 0 }, { a: 1.2 - Math.sin(ph) * .4, b: 0 }];
  }
  // ---- joints ----
  const hipX = CX - 1 + (pose === 'crouch' ? -1 : 0), hipY = FLOOR - legL - drop - (air ? 2 : 0) + (air && o.big ? 0 : 0);
  const shY = hipY - torso + bob, shX = hipX + lean;
  const headX = shX + 1 + headDx, headY = shY - hry + 1.5 + headDy;
  const skin = R.skin, boot = o.iron ? R.gray : R.boot;
  const acc = o.accent || R.red;
  return (girl ? L.paintLily2 : L.paintJamie2)(o, { s, hipX, hipY, shX, shY, headX, headY, legL, torso, hrx, hry, lw, aw, bootH, bob, lean, drop, legs, arms, air, mouth, eyes, scarfLift, pose, sp, big, acc, skin, boot, gl: o.gloves ? R.green : null });
};

L.paintJamie2 = function (o, g) {
  const { s, hipX, hipY, shX, shY, headX, headY, legL, torso, hrx, hry, lw, aw, bootH, legs, arms, air, mouth, eyes, scarfLift, pose, sp, big, acc, skin, boot, gl } = g;
  const t = o.t || 0, pants = R.khaki, shirt = R.white;
  // 1. scarf tail
  {
    const nseg = 3 + Math.round(sp * 4) + (air ? 2 : 0);
    let px = shX - 3, py = shY + 1.2;
    for (let k = 0; k < nseg; k++) {
      const wave = Math.sin(t * 0.3 + k * 0.9) * (0.6 + sp * 1.2);
      px -= 1.5 + sp * 0.5; py += 0.15 + wave * 0.45 - scarfLift * 0.1;
      s.ell(px, py, 1.7, k < 2 ? 1.7 : 1.3, acc);
    }
    px = shX - 2; py = shY + 3.2;
    for (let k = 0; k < 2 + Math.round(sp * 2); k++) { px -= 1.3; py += 0.4 + Math.sin(t * 0.3 + k * 1.3) * 0.4 - scarfLift * 0.08; s.ell(px, py, 1.3, 1.2, acc); }
  }
  // 2. wings
  if (o.wings) {
    const flap = air ? t * 0.45 : 0;
    for (let k = 0; k < 4; k++) {
      const ang = 3.7 + k * 0.32 + Math.sin(flap + k * 0.25) * (air ? 0.3 : 0.05), l = 8 - k * 0.8;
      s.limb(shX - 2, shY + 3, shX - 2 + Math.cos(ang) * l, shY + 3 + Math.sin(ang) * l, 2.2, R.white);
    }
  }
  // 3. back arm + back leg
  const sleeve = R.teal, sy = shY + 2.4, armLen = big ? 8.5 : 6.8;
  arm(s, shX - 1.2, sy, arms[0].a, armLen, arms[0].b, aw, R.teal.map((c, i) => R.teal[Math.max(0, i - 1)]), skin, gl);
  const front = (legs[0].lift || 0) >= (legs[1].lift || 0) && !air && pose !== 'crouch' ? 1 : 1;
  const order = [0, 1];
  // leg drawer
  function doLeg(i, ramp) {
    const gg = legs[i], bx = hipX + (i ? 1 : -0.6), a = legL * 0.52;
    let ax = hipX + gg.dx + (i ? 0.5 : 0), ay = FLOOR - bootH - (gg.lift || 0);
    if (gg.fy !== undefined) ay = hipY + legL - bootH + 1 + gg.fy;
    if (pose === 'crouch') ay = FLOOR - bootH;
    leg(s, bx, hipY, ax, ay, a, a, lw, ramp);
    const by = Math.round(ay + 0.4), bxx = Math.round(ax), bw = big ? 7 : 6;
    s.box(bxx - 2, by - 1, bw, bootH + 1, boot, 1);
    s.rect(bxx - 1, by, bw - 3, 1, boot[3]);
    s.rect(bxx - 2, by + bootH, bw, 1, boot[0]);
    if (o.iron) { s.rect(bxx - 2, by - 1, bw, 1, R.gray[4]); s.rect(bxx + bw - 4, by + 1, 1, 1, R.gold[3]); }
    if (o.springs) for (let q = 0; q < 3; q++) s.rect(bxx - 1, by - 3 + q, bw - 2, 1, q === 1 ? R.gold[1] : R.gold[3]);
  }
  const backI = air ? 0 : ((legs[0].dx < legs[1].dx) ? 0 : 1);
  const darkP = R.khaki.map((c, i) => R.khaki[Math.max(0, i - 1)]);
  doLeg(backI, darkP); doLeg(1 - backI, pants);
  // 4. torso
  const rows = Math.max(3, Math.round(hipY - shY));
  for (let j = -1; j <= rows; j++) {
    const k = j / rows, cxr = shX + (hipX - shX) * k, half = (big ? 4.4 : 3.8) - k * (big ? 0.6 : 0.5) + (j <= 0 ? -0.4 : 0);
    for (let x = Math.floor(cxr - half - 0.5); x <= Math.ceil(cxr + half); x++) {
      const dxr = (x + 0.5 - cxr) / (half + 0.5);
      if (Math.abs(dxr) > 1) continue;
      let ti = dxr < -0.45 ? 4 : dxr < 0.2 ? 3 : dxr < 0.7 ? 2 : 1;
      if (j === rows) ti = Math.min(ti, 1);
      s.set(x, shY + j, sleeve[ti]);
    }
  }
  // belt + buckle
  s.rect(Math.round(hipX - 3), Math.round(hipY - 0), big ? 8 : 7, 1, boot[1]); s.set(Math.round(hipX + 1), Math.round(hipY), R.gold[3]);
  // shirt V and zipper
  const fx = Math.round(shX + 1.3);
  for (let j = 1; j < Math.min(rows - 1, 5); j++) s.set(fx + (j < 3 ? 0 : 0), shY + j + 0, j < 3 ? shirt[2] : sleeve[1]);
  s.set(fx - 1, shY + 1, shirt[3]);
  // satchel strap
  s.line(Math.round(shX - 2.5), shY + 1, Math.round(hipX + 2), Math.round(hipY - 1), boot[2]);
  // form badge on chest
  if (o.form === 'boomerang') { s.set(fx + 1, shY + 3, R.green[4]); s.set(fx, shY + 4, R.green[3]); }
  if (o.form === 'bomb') { s.rect(Math.round(hipX - 3), Math.round(hipY - 2), 3, 2, R.gray[0]); s.set(Math.round(hipX - 2), Math.round(hipY - 3), R.orange[4]); }
  if (o.form === 'fire') { s.set(fx + 1, shY + 3, R.orange[4]); s.set(fx + 1, shY + 4, R.orange[3]); }
  if (o.form === 'frost') { s.set(fx + 1, shY + 3, R.ice[4]); s.set(fx, shY + 4, R.ice[3]); s.set(fx + 2, shY + 4, R.ice[3]); }
  // 5. neck + scarf band
  s.rect(Math.round(headX - 1.5), Math.round(shY - 1), 3, 2, skin[1]);
  s.ell(shX + 0.4, shY + 0.6, 4.4, 2, acc);
  s.rect(Math.round(shX - 2), Math.round(shY + 1), 5, 1, acc[1]);
  // 6. head
  const hx = headX, hy = headY;
  s.ell(hx, hy, hrx, hry, skin);
  // ear
  s.ell(hx - 1.6, hy + 1.2, 1.2, 1.5, skin.map((c, i) => skin[Math.min(4, i + 0)]), { flat: 2 }); s.set(Math.round(hx - 1.6), Math.round(hy + 1.2), skin[1]);
  // hair: back + top + fringe
  const hairR = R.hair;
  s.ell(hx - 0.6, hy - 1.1, hrx + 0.7, hry + 0.5, hairR, { clip: (x, y) => y < hy - 1.4 || (x < hx - 1.5 && y < hy + 2.4) || (x < hx - 3) });
  // fringe swoosh
  for (let i = 0; i < 6; i++) s.set(Math.round(hx - 1 + i), Math.round(hy - hry + 0.4 + (i > 3 ? 1.5 : i > 1 ? 1 : 0.5)), hairR[i > 3 ? 2 : 3]);
  s.set(Math.round(hx + hrx - 1.5), Math.round(hy - 1.7), hairR[2]); s.set(Math.round(hx + hrx - 1.5), Math.round(hy - 2.7), hairR[2]);
  // tousled tufts
  s.set(Math.round(hx - 3), Math.round(hy - hry - 0.6), hairR[3]); s.set(Math.round(hx - 2), Math.round(hy - hry - 1.4), hairR[4]); s.set(Math.round(hx + 0), Math.round(hy - hry - 1.2), hairR[3]); s.set(Math.round(hx + 2), Math.round(hy - hry - 0.4), hairR[3]);
  s.set(Math.round(hx - hrx - 0.5), Math.round(hy - 0.6), hairR[2]); s.set(Math.round(hx - hrx - 1), Math.round(hy + 0.4), hairR[1]);
  // sideburn
  s.rect(Math.round(hx - 2.5), Math.round(hy + 0.2), 1, 3, hairR[1]);
  // headband (power accent)
  if (o.band) { for (let i = -4; i <= 5; i++) { const yy = Math.round(hy - 2.2 + (Math.abs(i) > 3 ? 0.6 : 0)); s.set(Math.round(hx + i), yy, o.band[3]); s.set(Math.round(hx + i), yy + 1, o.band[1]); } s.set(Math.round(hx - 5), Math.round(hy - 1), o.band[3]); }
  // face
  const ex = Math.round(hx + 2.3), ey = Math.round(hy - 0.4);
  if (eyes === 'open') { s.rect(ex, ey, 2, 2, R.white[3]); s.set(ex + 1, ey, R.hair[0]); s.set(ex + 1, ey + 1, R.hair[0]); s.set(ex, ey - 1, hairR[0]); s.set(ex + 1, ey - 1, hairR[0]); s.set(ex + 2, ey - 1, hairR[1]); }
  else if (eyes === 'blink') { s.rect(ex, ey + 1, 3, 1, hairR[0]); }
  else if (eyes === 'shut') { s.set(ex, ey, hairR[0]); s.set(ex + 1, ey + 1, hairR[0]); s.set(ex + 2, ey, hairR[0]); s.rect(ex, ey - 1, 3, 1, hairR[0]); }
  else if (eyes === 'x') { s.set(ex, ey, R.red[1]); s.set(ex + 1, ey + 1, R.red[1]); s.set(ex + 1, ey, R.red[1]); s.set(ex, ey + 1, R.red[1]); }
  else if (eyes === 'happy') { s.set(ex, ey + 1, hairR[0]); s.set(ex + 1, ey, hairR[0]); s.set(ex + 2, ey + 1, hairR[0]); }
  s.set(Math.round(hx + hrx - 0.4), Math.round(hy + 1.2), skin[1]);              // nose
  s.set(Math.round(hx + hrx - 1.2), Math.round(hy + 0.9), skin[3]);
  const my = Math.round(hy + 2.9), mx = Math.round(hx + 2.4);
  if (mouth === 'smile') { s.set(mx, my, R.red[1]); s.set(mx + 1, my, R.red[1]); s.set(mx + 2, my - 1, R.red[1]); }
  else if (mouth === 'smirk') { s.set(mx, my, R.red[1]); s.set(mx + 1, my, R.red[1]); s.set(mx + 2, my - 1, R.red[1]); }
  else if (mouth === 'open') { s.rect(mx, my - 1, 2, 2, R.red[0]); s.set(mx, my - 1, R.white[3]); }
  else if (mouth === 'grin') { s.rect(mx - 0, my - 1, 3, 2, R.white[3]); s.rect(mx, my + 1, 3, 1, R.red[0]); }
  else if (mouth === 'grit') { s.rect(mx, my, 3, 1, R.white[2]); s.rect(mx, my - 0, 3, 0, R.red[0]); s.set(mx + 3, my - 1, R.red[1]); }
  else if (mouth === 'ouch') { s.rect(mx, my - 1, 2, 3, R.red[0]); }
  // stubble & jaw shading
  for (let i = 0; i < 7; i++) { const sx = Math.round(hx - 1 + i), syy = Math.round(hy + hry - 1.2 + (i % 2) * 0.0); if (L.hash(sx, syy, 5) < 0.75 && i > 0 && i < 6) s.set(sx, syy, skin[1]); }
  s.set(Math.round(hx + 3.2), my + 1, skin[1]);
  // feather cap (gear)
  if (o.feather) { const fx0 = hx - 1, fy0 = hy - hry - 1; s.limb(fx0, fy0 + 1, fx0 - 3, fy0 - 6, 2, R.green); s.set(Math.round(fx0 - 3), Math.round(fy0 - 7), R.green[4]); s.set(Math.round(fx0 - 1), Math.round(fy0 - 2), R.white[3]); }
  // 7. front leg is already drawn; front arm
  const farm = arm(s, shX + 1.4, sy, arms[1].a, armLen, arms[1].b, aw, sleeve, skin, gl);
  // held item flourish for throw
  if (pose === 'throw') { s.set(Math.round(farm[0]) + 2, Math.round(farm[1]), acc[4]); }
  // 8. outline + rim light
  s.outline();
  return s;
};


// ---- Lily: a young girl. Ponytail with a ribbon, a white lily in her hair, pink tunic with a flared skirt, teal leggings.
L.paintLily2 = function (o, g) {
  const { s, hipX, hipY, shX, shY, headX, headY, legL, torso, hrx, hry, lw, aw, bootH, legs, arms, air, mouth, eyes, scarfLift, pose, sp, big, acc, skin, boot, gl } = g;
  const t = o.t || 0, hairR = R.lhair, tunic = R.pink, tunicD = R.pink.map((c, i) => R.pink[Math.max(0, i - 1)]), legR = R.teal, legD = R.teal.map((c, i) => R.teal[Math.max(0, i - 1)]);
  const hx = headX, hy = headY;
  // 1. ponytail (behind everything): swings with speed, lifts in the air
  {
    const nseg = 5 + Math.round(sp * 3) + (air ? 1 : 0); let px = hx - hrx + 1, py = hy - 2.2;
    for (let k = 0; k < nseg; k++) { const wave = Math.sin(t * 0.28 + k * 0.8) * (0.5 + sp * 1.1); px -= 1.3 + sp * 0.55; py += 0.55 + wave * 0.45 - scarfLift * 0.09 - (k > 2 ? 0 : 0); const r = 2.5 - k * 0.2; s.ell(px, py, Math.max(1.1, r), Math.max(1.1, r - 0.2), hairR); }
    s.ell(hx - hrx + 0.8, hy - 2.4, 1.7, 1.7, acc);                         // ribbon
  }
  // 2. wings (gear)
  if (o.wings) { const flap = air ? t * 0.45 : 0; for (let k = 0; k < 4; k++) { const ang = 3.7 + k * 0.32 + Math.sin(flap + k * 0.25) * (air ? 0.3 : 0.05), l = 8 - k * 0.8; s.limb(shX - 2, shY + 3, shX - 2 + Math.cos(ang) * l, shY + 3 + Math.sin(ang) * l, 2.2, R.white); } }
  const sy = shY + 2.2, armLen = big ? 8 : 6.4;
  arm(s, shX - 1.2, sy, arms[0].a, armLen, arms[0].b, aw, tunicD, skin, gl);
  function doLeg(i, ramp) {
    const gg = legs[i], bx = hipX + (i ? 1 : -0.6), a = legL * 0.52;
    let ax = hipX + gg.dx + (i ? 0.5 : 0), ay = FLOOR - bootH - (gg.lift || 0);
    if (gg.fy !== undefined) ay = hipY + legL - bootH + 1 + gg.fy;
    if (pose === 'crouch') ay = FLOOR - bootH;
    leg(s, bx, hipY, ax, ay, a, a, lw - 0.4, ramp);
    const by = Math.round(ay + 0.4), bxx = Math.round(ax), bw = big ? 6 : 5;
    s.box(bxx - 2, by - 1, bw, bootH + 1, boot, 1); s.rect(bxx - 1, by, bw - 3, 1, boot[3]); s.rect(bxx - 2, by + bootH, bw, 1, boot[0]);
    s.rect(bxx - 2, by - 1, bw - 1, 1, o.accent ? acc[3] : R.white[2]);                     // cuffed socks / form-colour trim
    if (o.iron) { s.rect(bxx - 2, by - 1, bw, 1, R.gray[4]); s.rect(bxx - 2, by + 1, bw, 1, R.gray[2]); }
    if (o.springs) for (let q = 0; q < 3; q++) s.rect(bxx - 1, by - 3 + q, bw - 2, 1, q === 1 ? R.gold[1] : R.gold[3]);
  }
  const backI = air ? 0 : ((legs[0].dx < legs[1].dx) ? 0 : 1);
  doLeg(backI, legD); doLeg(1 - backI, legR);
  // 3. torso (tunic), a white collar, sash
  const rows = Math.max(3, Math.round(hipY - shY));
  for (let j = -1; j <= rows; j++) {
    const k = j / rows, cxr = shX + (hipX - shX) * k, half = (big ? 3.9 : 3.5) - k * 0.2 + (j <= 0 ? -0.3 : 0);
    for (let x = Math.floor(cxr - half - 0.5); x <= Math.ceil(cxr + half); x++) {
      const dxr = (x + 0.5 - cxr) / (half + 0.5); if (Math.abs(dxr) > 1) continue;
      let ti = dxr < -0.45 ? 4 : dxr < 0.2 ? 3 : dxr < 0.7 ? 2 : 1; s.set(x, shY + j, tunic[ti]);
    }
  }
  // flared skirt in the form colour
  const skirt = o.form ? acc : R.purple;
  for (let j = 0; j < 4; j++) { const half = 4 + j * 0.8, cy = Math.round(hipY - 1 + j + (pose === 'crouch' ? 0 : 0)); for (let x = Math.round(hipX - half); x <= Math.round(hipX + half); x++) { const dxr = (x - hipX) / half; s.set(x, cy, j === 3 ? R.white[2] : skirt[dxr < -0.3 ? 4 - (j > 1 ? 1 : 0) : dxr < 0.3 ? 3 - (j > 1 ? 1 : 0) : 2]); } }
  s.rect(Math.round(hipX - 3), Math.round(hipY - 2), 7, 1, R.white[3]);                                        // sash
  const fx = Math.round(shX + 1.3); s.set(fx, shY + 2, R.gold[3]); s.set(fx, shY + 4, R.gold[3]);              // buttons
  s.line(Math.round(shX - 2.5), shY + 1, Math.round(hipX + 2), Math.round(hipY - 2), boot[2]);                 // satchel strap
  if (o.form === 'boomerang') { s.set(fx + 1, shY + 3, R.green[4]); } if (o.form === 'bomb') { s.rect(Math.round(hipX - 3), Math.round(hipY - 3), 3, 2, R.gray[0]); }
  // 4. neck, collar and a ribbon bow in the form colour
  s.rect(Math.round(headX - 1.5), Math.round(shY - 1), 3, 2, skin[1]);
  s.ell(shX + 0.6, shY + 0.4, 4, 1.7, R.white);
  s.ell(shX + 2.6, shY + 1.4, 1.8, 1.4, acc); s.ell(shX + 0.6, shY + 1.4, 1.6, 1.3, acc); s.set(Math.round(shX + 1.6), Math.round(shY + 1.4), acc[0]);
  // 5. head: big, soft, young
  s.ell(hx, hy, hrx, hry, skin);
  s.ell(hx - 1.8, hy + 1.4, 1.2, 1.4, skin, { flat: 2 });
  // hair: a smooth cap with a side-swept fringe, a bright sheen
  s.ell(hx - 0.6, hy - 1.2, hrx + 0.6, hry + 0.5, hairR, { clip: (x, y) => y < hy - 1.6 || (x < hx - 2.5 && y < hy + 3) });
  for (let i = 0; i < 8; i++) { const yy = Math.round(hy - hry + 0.5 + (i > 5 ? 3 : i > 3 ? 2 : i > 1 ? 1 : 0)); s.set(Math.round(hx - 2 + i), yy, hairR[i > 5 ? 2 : 3]); s.set(Math.round(hx - 2 + i), yy - 1, hairR[2]); }
  s.set(Math.round(hx + hrx - 1.2), Math.round(hy - 1.4), hairR[2]); s.set(Math.round(hx + hrx - 1.2), Math.round(hy - 0.4), hairR[1]);
  s.rect(Math.round(hx - 4), Math.round(hy - hry + 1), 3, 1, hairR[4]); s.set(Math.round(hx - 3), Math.round(hy - hry + 2), hairR[4]); s.set(Math.round(hx - 1), Math.round(hy - hry + 1), hairR[4]);
  s.rect(Math.round(hx - hrx - 0.5), Math.round(hy - 0.5), 2, 4, hairR[1]);
  // the white lily over the ear
  { const fx0 = Math.round(hx - 2.5), fy0 = Math.round(hy - hry + 2); for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1]]) s.set(fx0 + dx, fy0 + dy, R.white[3]); s.set(fx0, fy0, R.gold[3]); s.set(fx0 - 1, fy0 + 1, R.white[1]); s.set(fx0 + 1, fy0 - 1, R.white[2]); }
  if (o.band) { for (let i = -4; i <= 5; i++) { const yy = Math.round(hy - 2.4 + (Math.abs(i) > 3 ? 0.6 : 0)); s.set(Math.round(hx + i), yy, o.band[3]); s.set(Math.round(hx + i), yy + 1, o.band[1]); } }
  // face: big eyes with a highlight, a blush, a small mouth
  const ex = Math.round(hx + 2.3), ey = Math.round(hy - 0.2), ink = R.purple[0];
  if (eyes === 'open') { s.rect(ex, ey - 1, 3, 4, R.white[3]); s.rect(ex + 1, ey - 1, 2, 4, R.purple[2]); s.rect(ex + 1, ey, 2, 3, ink); s.set(ex + 1, ey - 1, R.white[3]); s.set(ex + 2, ey + 1, R.white[3]); s.rect(ex, ey - 2, 4, 1, hairR[0]); s.set(ex + 3, ey - 1, hairR[0]); }
  else if (eyes === 'blink') { s.rect(ex, ey + 1, 4, 1, hairR[0]); }
  else if (eyes === 'shut') { s.set(ex, ey, hairR[0]); s.set(ex + 1, ey + 1, hairR[0]); s.set(ex + 2, ey + 1, hairR[0]); s.set(ex + 3, ey, hairR[0]); s.rect(ex, ey - 1, 4, 1, hairR[0]); }
  else if (eyes === 'x') { s.set(ex, ey, R.red[1]); s.set(ex + 1, ey + 1, R.red[1]); s.set(ex + 2, ey + 2, R.red[1]); s.set(ex + 2, ey, R.red[1]); s.set(ex, ey + 2, R.red[1]); }
  else if (eyes === 'happy') { s.set(ex, ey + 2, hairR[0]); s.set(ex + 1, ey + 1, hairR[0]); s.set(ex + 2, ey + 1, hairR[0]); s.set(ex + 3, ey + 2, hairR[0]); }
  s.set(ex + 1, Math.round(hy + 3.1), R.pink[3]); s.set(ex + 2, Math.round(hy + 3.1), R.pink[2]);              // blush
  s.set(Math.round(hx + hrx - 0.5), Math.round(hy + 1.8), skin[1]);                                              // nose
  const my = Math.round(hy + 4), mx = Math.round(hx + 2.6);
  if (mouth === 'smile' || mouth === 'smirk') { s.set(mx, my, R.red[1]); s.set(mx + 1, my + 1, R.red[1]); s.set(mx + 2, my, R.red[1]); }
  else if (mouth === 'open') { s.rect(mx, my - 1, 2, 2, R.red[0]); s.set(mx, my - 1, R.white[3]); s.set(mx + 1, my, R.pink[3]); }
  else if (mouth === 'grin') { s.rect(mx - 1, my - 1, 4, 2, R.white[3]); s.rect(mx - 1, my + 1, 4, 1, R.red[0]); }
  else if (mouth === 'grit') { s.rect(mx, my, 3, 1, R.white[2]); }
  else if (mouth === 'ouch') { s.rect(mx, my - 1, 2, 3, R.red[0]); }
  if (o.feather) { const fx0 = hx - 1, fy0 = hy - hry - 1; s.limb(fx0, fy0 + 1, fx0 - 3, fy0 - 6, 2, R.green); s.set(Math.round(fx0 - 3), Math.round(fy0 - 7), R.green[4]); s.set(Math.round(fx0 - 1), Math.round(fy0 - 2), R.white[3]); }
  const farm = arm(s, shX + 1.4, sy, arms[1].a, armLen, arms[1].b, aw, tunic, skin, gl);
  if (pose === 'throw') s.set(Math.round(farm[0]) + 2, Math.round(farm[1]), acc[4]);
  s.outline();
  return s;
};

// ---- animation sheet -------------------------------------------------------------------------
const cache = new Map();
L.jamieImg = function (k) {               // k: {pose,f,ph,t,big,speed,accent,band,form,iron,springs,wings,gloves,feather,face}
  const key = [k.pose, k.f | 0, Math.round((k.ph || 0) * 4), k.big ? 1 : 0, Math.round((k.speed || 0) * 3), (k.t | 0) % 28 >> 1, k.tiny ? 1 : 0, k.who || 'lily', k.form || '', k.iron ? 1 : 0, k.springs ? 1 : 0, k.wings ? 1 : 0, k.gloves ? 1 : 0, k.feather ? 1 : 0, k.face || 1].join('|');
  let c = cache.get(key);
  if (!c) {
    const form = k.form, A = { fire: R.orange, frost: R.ice, boomerang: R.green, bomb: R.purple }[form];
    const spr = L.paintJamie({ ...k, accent: A || R.red, band: A || null, face: 1 });
    const right = spr.canvas(), left = spr.flipped().canvas();
    c = { r: right, l: left, w: spr.w, h: spr.h };
    if (cache.size > 1400) cache.clear();
    cache.set(key, c);
  }
  return (k.face || 1) > 0 ? c.r : c.l;
};
})(window.LILY = window.LILY || {});
