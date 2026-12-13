/* Entities: enemies, pickups, platforms, projectiles and the boss. */
(function (L) {
'use strict';
const T = 16, TI = L.TI, G = L.G, I = L.input;
const SZ = {
  chomplet: [12, 12], snail: [14, 12], shell: [12, 10], bee: [14, 10], snap: [12, 20], frog: [14, 12], bat: [12, 12], spiky: [14, 10], gloop: [12, 10], spider: [10, 10], wisp: [12, 14], slammer: [30, 30], boss: [34, 34],
};
const ENEMY = new Set(Object.keys(SZ));
L.isEnemy = e => e.hp !== undefined;
L.spawn = function (d) {
  const k = d.k, e = { k, def: d, x: d.x * T, y: d.y * T, w: 8, h: 8, vx: 0, vy: 0, t: 0, dir: -1, acc: 0 };
  if (ENEMY.has(k)) {
    const [w, h] = SZ[k]; e.w = w; e.h = h; e.x = d.x * T - w / 2; e.y = d.y * T - h; e.hp = k === 'boss' ? 6 : 1; e.dir = d.dir || -1; e.home = { x: e.x, y: e.y };
    if (k === 'bee') { e.range = d.range || 40; e.cx = e.x; e.cy = e.y; }
    if (k === 'bat') { if (d.hang) { e.hang = true; e.y = d.y * T; } else e.fly = true; e.home = { x: e.x, y: e.y }; }
    if (k === 'spider') { e.y = d.y * T; e.len = d.len || 48; e.home = { x: e.x, y: e.y }; e.anchor = e.y; }
    if (k === 'slammer') { e.y = d.y * T; e.home = { x: e.x, y: e.y }; e.st = 'wait'; }
    if (k === 'snap') { e.base = d.y * T; e.y = e.base; e.st = 'hide'; e.home = { x: e.x, y: e.y }; }
    if (k === 'wisp') { e.y = d.y * T - h; e.home = { x: e.x, y: e.y }; }
    if (k === 'boss') { e.x = d.x * T - w / 2; e.y = -60; e.st = 'enter'; e.armed = false; e.inv = 0; e.hp = 6; e.max = 6; }
  } else if (k === 'coin') { e.w = 10; e.h = 12; e.x = d.x * T - 5; e.y = d.y * T - 6; }
  else if (k === 'petal') { e.w = 14; e.h = 14; e.x = d.x * T - 7; e.y = d.y * T - 7; e.n = d.n; }
  else if (k === 'power') { e.w = 14; e.h = 14; e.x = d.x * T - 7; e.y = d.y * T - 7; e.id = d.id; e.settled = true; e.base = e.y; }
  else if (k === 'sign') { e.w = 16; e.h = 16; e.x = d.x * T - 8; e.y = d.y * T - 16; e.text = d.text; }
  else if (k === 'checkpoint') { e.w = 16; e.h = 28; e.x = d.x * T; e.y = d.y * T - 28; e.on = false; }
  else if (k === 'goal') { e.x = d.x * T; e.y = d.y * T; e.w = 16; e.h = 9 * T; e.hit = false; e.flagY = 0; G.goalGround = d.y; }
  else if (k === 'mplat') { e.w = d.w * T; e.h = 8; e.x = d.x * T; e.y = d.y * T; e.bx = e.x; e.by = e.y; e.phase = 0; e.sp = d.speed || 0.6; e.dx = d.dx || 0; e.dy = d.dy || 0; e.ddx = 0; e.ddy = 0; }
  else if (k === 'spring') { e.w = 14; e.h = 10; e.x = d.x * T - 7; e.y = d.y * T - 10; e.comp = 0; }
  else if (k === 'warp') { e.w = 22; e.h = 6; e.cx = (Math.floor(d.x) + 1) * T; e.x = e.cx - 11; e.y = d.y * T - 3; }
  else if (k === 'cannon') { e.w = 16; e.h = 16; e.x = d.x * T; e.y = (d.y - 1) * T; e.dir = d.dir || -1; e.t = 60 + (d.x * 7 % 50 | 0); G.w.g[(d.y - 1) * G.w.w + Math.floor(d.x)] = 1; }
  else if (k === 'shroom') { e.w = 12; e.h = 12; e.x = d.x * T - 6; e.y = d.y * T - 12; e.c = d.c || 0; }
  else if (k === 'bossgate') { e.w = 4; e.h = 4; e.x = d.x * T; e.y = d.y * T; }
  else if (k === 'captive') { e.w = 16; e.h = 24; e.x = d.x * T - 8; e.y = d.y * T - 26; }
  G.ents.push(e); return e;
};
L.spawnPower = function (id, x, y) {
  const e = L.spawn({ k: 'power', x: 0, y: 0, id }); e.x = x - 7; e.y = y; e.emerge = 24; e.base = y - 16; e.settled = false; e.walker = (id === 'sunberry' || id === 'heart'); e.vx = e.walker ? 0.7 : 0; e.dir = 1; G.sfx('sprout');
  return e;
};
// ------------------------------------------------------------------ enemy damage
L.hitEnemy = function (e, kind, dir) {
  if (e.dead || e.alive === false) return false;
  const k = e.k;
  if (k === 'boss') return bossHit(e, kind);
  if (k === 'slammer') return false;
  if (k === 'wisp' && !(kind === 'fire' || kind === 'bomb' || kind === 'star' || kind === 'lantern' || kind === 'boom')) return false;
  if (kind === 'ice') { if (k === 'wisp') return false; e.frozen = 320; G.sfx('freeze'); G.spark(e.x + e.w / 2, e.y + e.h / 2, 8, ['#a4dcff', '#eafaff'], 1.4, 0.02); e.vx = 0; return true; }
  if (e.frozen > 0 && (kind === 'stomp' || kind === 'pound')) { e.frozen = 0; kill(e, 'fling', 0, 'shatter'); return true; }
  if (kind === 'stomp' || kind === 'pound') {
    if (k === 'snap') return false; if (k === 'spiky' && kind === 'stomp') return false;
    if (k === 'snail') { if (e.shell) { e.shellMove = false; e.vx = 0; return true; } e.shell = true; e.w = 12; e.h = 10; e.y += 2; e.vx = 0; e.shellMove = false; e.shellT = 0; G.score += 100; G.pop(e.x, e.y - 8, '100'); return true; }
    kill(e, k === 'chomplet' ? 'flat' : 'fling', 0); return true;
  }
  if (kind === 'shell' && e.shell) return false;
  kill(e, 'fling', dir || (Math.random() < 0.5 ? -1 : 1)); return true;
};
function kill(e, how, dir, tag) {
  e.dead = 1; e.dt = 0; e.how = how; G.score += 100; G.sfx(how === 'flat' ? 'stomp' : 'kick');
  const p = G.p; p.combo = (p.combo || 0) + 1; const vals = [100, 200, 400, 800, 1000]; const v = vals[Math.min(4, p.combo - 1)]; G.score += v;
  G.pop(e.x, e.y - 6, '' + v, '#fff7c0');
  if (how === 'fling') { e.vy = -3.2; e.vx = (dir || (G.p.x < e.x ? 1 : -1)) * 1.3; }
  if (tag === 'shatter') { G.spark(e.x + e.w / 2, e.y + e.h / 2, 16, ['#a4dcff', '#eafaff', '#58a4e0'], 2.4, 0.08); e.dt = 99; G.addCoin(1, e.x, e.y); }
  G.puff(e.x + e.w / 2, e.y + e.h, 4, '#fff6dc', 1);
}
function bossHit(e, kind) {
  if (e.inv > 0 || e.st === 'enter' || e.st === 'die') return false;
  const dmg = kind === 'bomb' ? 2 : kind === 'stomp' || kind === 'pound' ? (e.st === 'stun' || kind === 'pound' ? 2 : 1) : kind === 'star' ? 0 : 1;
  if (kind === 'ice') { return false; } if (dmg <= 0) return false;
  e.hp -= dmg; e.inv = 70; G.sfx('bosshit'); G.shakeIt(7); G.hitstop = 8; G.spark(e.x + e.w / 2, e.y + e.h / 2, 22, ['#ff9ad0', '#ffd452', '#fff'], 2.8);
  if (e.hp <= 0) { e.st = 'die'; e.t = 0; e.vx = e.vy = 0; G.sfx('boom'); L.audio.music(null); G.score += 5000; for (const o of G.ents) if (L.isEnemy(o) && o !== e) kill(o, 'fling', 1); G.shots = G.shots.filter(s => s.k === 'fire'); }
  else { e.st = 'hurt'; e.t = 0; }
  return true;
}
// ------------------------------------------------------------------ enemy brains
function body(e, grav) { e.vy = Math.min(e.vy + (grav === undefined ? 0.3 : grav), 6); G.moveX(e, e.vx); G.moveY(e, e.vy); e.ground = e.landed; }
function ledgeAhead(e) { const fx = e.vx > 0 ? e.x + e.w + 1 : e.x - 1, ty = Math.floor((e.y + e.h + 2) / T); return !G.solid(G.tile(Math.floor(fx / T), ty)) && G.tile(Math.floor(fx / T), ty) !== TI.ONEWAY; }
function near(e, r) { const p = G.p; return Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)) < r && Math.abs(p.y - e.y) < r; }
function onScreen(e, m) { const c = G.cam; return e.x + e.w > c.x - m && e.x < c.x + L.W + m && e.y + e.h > c.y - m && e.y < c.y + L.H + m; }
function think(e) {
  const p = G.p, k = e.k; e.t++; e.anim = e.t;
  if (!onScreen(e, 70) && k !== 'boss' && e.t > 2 && !e.awake) { return; } e.awake = true;
  switch (k) {
    case 'chomplet': if (e.t === 1 || !e.vx) e.vx = e.dir * 0.42; body(e); if (e.hitX) { e.dir = -e.dir; e.vx = e.dir * 0.42; } else if (e.ground && ledgeAhead(e) && e.def.turn) { e.dir = -e.dir; e.vx = e.dir * 0.42; } break;
    case 'snail':
      if (e.shell) {
        if (e.shellMove) { e.vx = e.dir * 3.0; } else e.vx = 0; body(e); if (e.hitX) { e.dir = -e.dir; e.vx = e.dir * 3.0; G.sfx('bump'); }
        if (e.shellMove) for (const o of G.ents) if (o !== e && L.isEnemy(o) && !o.dead && o.k !== 'boss' && o.k !== 'slammer' && overlap(e, o)) L.hitEnemy(o, 'shell', e.dir);
        if (!e.shellMove) { e.shellT++; if (e.shellT > 420) { e.shell = false; e.h = 12; e.w = 14; e.y -= 2; e.vx = e.dir * 0.3; } }
      } else { e.vx = e.dir * 0.3; body(e); if (e.hitX || (e.ground && ledgeAhead(e))) { e.dir = -e.dir; } }
      break;
    case 'bee': { e.x = e.cx + Math.sin(e.t * 0.022) * e.range; e.y = e.cy + Math.sin(e.t * 0.06) * 8; e.dir = Math.cos(e.t * 0.022) > 0 ? 1 : -1; break; }
    case 'snap': {
      const d = Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)); const cyc = e.t % 200;
      let off = 0; if (cyc < 40) off = cyc / 40; else if (cyc < 120) off = 1; else if (cyc < 160) off = 1 - (cyc - 120) / 40; else off = 0;
      if (d < 22 && cyc < 40) { e.t -= 1; off = 0; }
      e.y = e.base - 4 - off * 20 + 2; e.open = cyc > 60 && cyc < 110 ? (Math.floor(e.t / 8) % 2) : 0; e.out = off > 0.4; break; }
    case 'frog': {
      if (e.ground) { e.vx = 0; e.cool = (e.cool || 70) - 1; if (e.cool <= 0) { e.cool = 70 + (e.t * 13 % 40); e.vy = -5; e.dir = p.x < e.x ? -1 : 1; e.vx = e.dir * 1.2; } }
      body(e, 0.3); break; }
    case 'bat':
      if (e.hang) { if (near(e, 78) && Math.abs(p.y - e.y) < 120) { e.hang = false; e.fly = true; e.t = 0; e.vx = (p.x < e.x ? -1 : 1) * 1.1; e.vy = 0; } }
      else { e.dir = e.vx < 0 ? -1 : 1; e.vy = Math.sin(e.t * 0.09) * 1.1 + (e.t < 40 ? 0.9 : -0.1); e.x += e.vx; e.y += e.vy; if (e.t > 220) e.dead = 1, e.how = 'fling', e.vy = -1; if (e.def && !e.def.hang) { e.vx = Math.cos(e.t * 0.02) * 1.0; } }
      break;
    case 'spiky': if (!e.vx) e.vx = e.dir * 0.4; body(e); if (e.hitX || (e.ground && ledgeAhead(e))) { e.dir = -e.dir; e.vx = e.dir * 0.4; } break;
    case 'gloop': if (e.ground) { e.vx = 0; e.cool = (e.cool || 40 + (e.x % 30)) - 1; if (e.cool <= 0) { e.cool = 50; e.vy = -3.8; e.vx = (e.dir = (p.x < e.x ? -1 : 1)) * 0.5; } } body(e, 0.25); break;
    case 'spider': { const ph = (Math.sin(e.t * 0.03) + 1) / 2; e.y = e.anchor + 6 + ph * e.len; break; }
    case 'wisp': {
      const facing = (p.face > 0 && e.x > p.x) || (p.face < 0 && e.x < p.x);
      e.shy = facing && !(p.timers.lantern > 0 && false);
      if (p.timers.lantern > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 70) { L.hitEnemy(e, 'lantern', 0); break; }
      if (!e.shy) { const dx = p.x + p.w / 2 - (e.x + e.w / 2), dy = p.y + p.h / 2 - (e.y + e.h / 2), d = Math.hypot(dx, dy) || 1; if (d < 150) { e.x += dx / d * 0.55; e.y += dy / d * 0.45; } }
      e.y += Math.sin(e.t * 0.05) * 0.2; e.dir = p.x < e.x ? -1 : 1; break; }
    case 'slammer': {
      const dx = p.x + p.w / 2 - (e.x + e.w / 2);
      if (e.st === 'wait') { if (Math.abs(dx) < 26 && p.y > e.y) { e.st = 'warn'; e.wt = 0; } }
      else if (e.st === 'warn') { e.wt++; e.x = e.home.x + (e.wt % 4 < 2 ? -1 : 1); if (e.wt > 22) { e.x = e.home.x; e.st = 'fall'; e.vy = 0; } }
      else if (e.st === 'fall') { e.vy = Math.min(e.vy + 0.7, 9); G.moveY(e, e.vy); if (e.landed || e.y > e.home.y + 150) { e.st = 'rest'; e.wt = 0; G.shakeIt(5); G.sfx('pound'); G.puff(e.x + 15, e.y + e.h, 8, '#e8dcc0', 2); } }
      else if (e.st === 'rest') { e.wt++; if (e.wt > 50) e.st = 'rise'; }
      else if (e.st === 'rise') { e.y -= 0.9; if (e.y <= e.home.y) { e.y = e.home.y; e.st = 'wait'; } }
      break; }
    case 'boss': bossThink(e); break;
  }
}
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
L.overlap = overlap;
// ------------------------------------------------------------------ boss
function bossThink(e) {
  if (!G.bossFight) return;
  const p = G.p, ar = { x0: 208 * T + 8, x1: 249 * T - 8 }, cx = e.x + e.w / 2;
  if (e.inv > 0) e.inv--; e.t++;
  const phase = e.hp > 4 ? 1 : e.hp > 2 ? 2 : 3;
  if (e.st === 'enter') { e.y += (60 - e.y) * 0.04; e.x += ((ar.x0 + ar.x1) / 2 - cx) * 0.03; if (e.t > 100) { e.st = 'hover'; e.t = 0; e.armed = true; e.dir = -1; G.sfx('bosshit'); L.audio.music('boss'); } }
  else if (e.st === 'hover') {
    const sp = 0.9 + phase * 0.25; e.x += e.dir * sp; if (e.x + e.w / 2 > ar.x1) e.dir = -1; if (e.x + e.w / 2 < ar.x0) e.dir = 1;
    e.y = 48 + Math.sin(e.t * 0.06) * 10;
    if (phase >= 2 && e.t % (95 - phase * 15) === 0) bossSpore(e);
    if (e.t > 170 - phase * 20) { e.st = 'tele'; e.t = 0; }
  } else if (e.st === 'tele') { e.x += (p.x - e.x) * 0.02; e.y -= 0.3; if (e.t > 40) { e.st = 'dive'; e.t = 0; e.tx = p.x + p.w / 2 - e.w / 2; G.sfx('gust'); } }
  else if (e.st === 'dive') { e.x += (e.tx - e.x) * 0.1; e.y += 4.8 + phase * 0.5; if (e.y + e.h >= 12 * T) { e.y = 12 * T - e.h; e.st = 'stun'; e.t = 0; G.shakeIt(8); G.sfx('pound'); G.puff(e.x + 17, e.y + e.h, 12, '#e8dcc0', 2.2); for (let s = -1; s <= 1; s += 2) G.shots.push({ k: 'wave', x: e.x + 17, y: 12 * T - 6, vx: s * (1.6 + phase * 0.3), vy: 0, t: 0 }); } }
  else if (e.st === 'stun') { if (e.t > 130 - phase * 10) { e.st = 'rise'; e.t = 0; } }
  else if (e.st === 'rise') { e.y -= 3; if (e.y < 48) { e.st = 'hover'; e.t = 0; } }
  else if (e.st === 'hurt') { e.y -= 1.2; if (e.t > 40) { e.st = 'rise'; e.t = 0; } }
  else if (e.st === 'die') {
    e.t++; if (e.t % 6 === 0) { G.sfx('boom'); G.shakeIt(6); G.spark(e.x + Math.random() * e.w, e.y + Math.random() * e.h, 14, ['#ff9ad0', '#ffd452', '#fff', '#ff6a52'], 3); }
    e.y += 0.6; if (e.t > 150) { e.dead = 1; e.how = 'gone'; G.bossDone = true; G.state = 'play'; G.bossCam = null; L.audio.music(null); G.sfx('fanfare'); const lily = G.ents.find(o => o.k === 'captive'); if (lily) lily.free = true; for (let x = 206; x <= 207; x++) for (let y = 0; y <= 11; y++) G.setTile(x, y, 0); G.flash = 10; }
  }
}
function bossSpore(e) { const p = G.p; const dx = p.x - e.x, dy = p.y - e.y; const d = Math.hypot(dx, dy) || 1; G.shots.push({ k: 'spore', x: e.x + 17, y: e.y + 20, vx: dx / d * 1.8, vy: dy / d * 1.8, t: 0 }); G.sfx('shoot'); }
// ------------------------------------------------------------------ player projectiles
L.shootForm = function (p) {
  const f = p.form, cx = p.x + p.w / 2, y = p.y + p.h * 0.45, d = p.face, cnt = k => G.shots.filter(s => s.k === k).length;
  if (f === 'ember') { if (cnt('fire') >= 2) return; G.shots.push({ k: 'fire', x: cx + d * 8, y, vx: d * 3.4, vy: 0.5, t: 0 }); G.sfx('shoot'); }
  else if (f === 'frost') { if (cnt('ice') >= 2) return; G.shots.push({ k: 'ice', x: cx + d * 8, y, vx: d * 3.6, vy: 0, t: 0 }); G.sfx('freeze'); }
  else if (f === 'boomerang') { if (cnt('boom')) return; G.shots.push({ k: 'boom', x: cx + d * 8, y, vx: d * 3.4, vy: 0, t: 0, out: true, d }); G.sfx('shoot'); }
  else if (f === 'bomb') { if (cnt('bomb')) return; G.shots.push({ k: 'bomb', x: cx + d * 6, y: y - 4, vx: d * 2.0 + p.vx * 0.4, vy: -3.2, t: 0 }); G.sfx('shoot'); }
  else return;
  p.shoot = 14; p.throwT = 12;
};
function explode(s) {
  G.sfx('bomb'); G.shakeIt(8); G.flash = 3; G.hitstop = 3;
  G.spark(s.x, s.y, 26, ['#ffd452', '#ff9a34', '#fff', '#e36a1e'], 3.2, 0.04); G.puff(s.x, s.y, 10, '#6a6a7a', 2.2);
  for (const e of G.ents) if (L.isEnemy(e) && !e.dead && Math.hypot(e.x + e.w / 2 - s.x, e.y + e.h / 2 - s.y) < 38) L.hitEnemy(e, 'bomb', Math.sign(e.x - s.x) || 1);
  const tx0 = Math.floor((s.x - 28) / T), tx1 = Math.floor((s.x + 28) / T), ty0 = Math.floor((s.y - 28) / T), ty1 = Math.floor((s.y + 28) / T);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) { const t = G.tile(tx, ty); if (Math.hypot(tx * T + 8 - s.x, ty * T + 8 - s.y) > 34) continue;
    if (t === TI.BRICK || t === TI.CRUMBLE) { G.setTile(tx, ty, 0); G.chunks(tx * T, ty * T, G.lv.theme); G.score += 50; }
    else if (t === TI.HIDDEN || t === TI.Q) { G.bumpTile(tx, ty, false); } }
  const p = G.p; if (Math.hypot(p.x + p.w / 2 - s.x, p.y + p.h / 2 - s.y) < 22 && p.inv <= 0) { /* bombs are kind to Jamie: a shove only */ p.vy = -4; p.vx += Math.sign(p.x - s.x) * 1.5; }
}
function stepShots() {
  const p = G.p;
  for (const s of G.shots) {
    s.t++;
    if (s.k === 'fire') { s.vy = Math.min(s.vy + 0.22, 4.5); s.x += s.vx; if (wallAt(s.x + Math.sign(s.vx) * 3, s.y)) { s.dead = 1; G.spark(s.x, s.y, 6, ['#ffd452', '#ff9a34'], 1.4); } s.y += s.vy; if (G.solid(G.tile(Math.floor(s.x / T), Math.floor((s.y + 4) / T))) && s.vy > 0) { s.vy = -2.9; s.y = Math.floor((s.y + 4) / T) * T - 4; } if (G.solid(G.tile(Math.floor(s.x / T), Math.floor((s.y - 4) / T))) && s.vy < 0) { s.dead = 1; } if (s.t > 220) s.dead = 1; }
    else if (s.k === 'ice') { s.x += s.vx; if (wallAt(s.x + Math.sign(s.vx) * 3, s.y)) { s.dead = 1; G.spark(s.x, s.y, 8, ['#a4dcff', '#fff'], 1.6, 0.02); } if (s.t > 100) s.dead = 1; if (s.t % 4 === 0) G.spark(s.x, s.y, 1, ['#eafaff'], 0.4, 0.01); }
    else if (s.k === 'boom') {
      const tx = p.x + p.w / 2, ty = p.y + p.h / 2;
      if (s.out) { s.x += s.vx; s.vx *= 0.975; if (Math.abs(s.vx) < 0.6 || wallAt(s.x + s.d * 4, s.y)) s.out = false; }
      else { const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy) || 1; s.x += dx / d * 3.8; s.y += dy / d * 3.8; if (d < 9) s.dead = 1; }
      const tl = G.tile(Math.floor(s.x / T), Math.floor(s.y / T)); if (tl === TI.Q || tl === TI.HIDDEN) { if (!s.bumped) { G.bumpTile(Math.floor(s.x / T), Math.floor(s.y / T), false); s.bumped = 1; } }
      if (s.t > 240) s.dead = 1;
      for (const e of G.ents) { if ((e.k === 'coin' || e.k === 'power' && !e.emerge) && Math.abs(e.x + e.w / 2 - s.x) < 12 && Math.abs(e.y + e.h / 2 - s.y) < 12) { e.x += (tx - e.x) * 0.5; e.y += (ty - e.y) * 0.5; e.pulled = 1; } }
    }
    else if (s.k === 'bomb') { s.vy = Math.min(s.vy + 0.24, 5); s.x += s.vx; if (wallAt(s.x + Math.sign(s.vx) * 3, s.y)) { s.vx = -s.vx * 0.4; } s.y += s.vy; if (G.solid(G.tile(Math.floor(s.x / T), Math.floor((s.y + 5) / T))) && s.vy > 0) { s.vy = -s.vy * 0.45; s.vx *= 0.7; s.y = Math.floor((s.y + 5) / T) * T - 5; if (Math.abs(s.vy) < 0.8) s.vy = 0; } if (s.t > 62) { explode(s); s.dead = 1; } if (s.t % 8 === 0) G.spark(s.x + 3, s.y - 6, 1, ['#ffd452', '#ff9a34'], 0.6, 0.01); }
    else if (s.k === 'ball') { s.x += s.vx; if (wallAt(s.x + Math.sign(s.vx) * 3, s.y) || s.t > 400) { s.dead = 1; G.spark(s.x, s.y, 6, ['#a8a8bc', '#fff'], 1.2); } }
    else if (s.k === 'spore') { s.x += s.vx; s.y += s.vy; if (s.t > 240 || wallAt(s.x, s.y)) { s.dead = 1; G.spark(s.x, s.y, 8, ['#ff9ad0', '#a98af0'], 1.4); } }
    else if (s.k === 'wave') { s.x += s.vx; if (s.t > 90 || wallAt(s.x + Math.sign(s.vx) * 4, s.y - 2)) s.dead = 1; if (s.t % 3 === 0) G.puff(s.x, s.y + 4, 1, '#ffd0ff', 0.4); }
    // hits
    if (s.dead) continue;
    if (s.k === 'fire' || s.k === 'ice' || s.k === 'boom') for (const e of G.ents) if (L.isEnemy(e) && !e.dead && e.alive !== false && Math.abs(e.x + e.w / 2 - s.x) < e.w / 2 + 5 && Math.abs(e.y + e.h / 2 - s.y) < e.h / 2 + 5) { if (e.frozen > 0 && s.k === 'fire') { e.frozen = 0; } const hit = L.hitEnemy(e, s.k === 'boom' ? 'boom' : s.k, Math.sign(s.vx)); if (hit && s.k !== 'boom') { s.dead = 1; G.spark(s.x, s.y, 8, s.k === 'ice' ? ['#a4dcff', '#fff'] : ['#ffd452', '#ff9a34', '#fff'], 1.8); break; } else if (!hit && s.k !== 'boom' && e.k !== 'wisp') { s.dead = 1; G.spark(s.x, s.y, 5, ['#fff', '#ccc'], 1.2); break; } }
    if (s.k === 'bomb') for (const e of G.ents) if (L.isEnemy(e) && !e.dead && e.k !== 'slammer' && Math.abs(e.x + e.w / 2 - s.x) < e.w / 2 + 5 && Math.abs(e.y + e.h / 2 - s.y) < e.h / 2 + 5) { explode(s); s.dead = 1; break; }
    if (s.k === 'ball' || s.k === 'spore' || s.k === 'wave') {
      const hb = { x: s.x - 3, y: s.y - 3, w: 6, h: 6 };
      if (s.k === 'ball' && p.vy > 0 && p.y + p.h - (s.y - 4) < 9 && overlap(hb, p)) { s.dead = 1; p.vy = -4; G.sfx('stomp'); G.pop(s.x, s.y - 6, '50'); G.score += 50; }
      else if (overlap(hb, { x: p.x, y: p.y, w: p.w, h: p.h })) { if (p.timers.star > 0) s.dead = 1; else G.hurt(s.k); }
    }
  }
  G.shots = G.shots.filter(s => !s.dead);
}
function wallAt(x, y) { return G.solid(G.tile(Math.floor(x / T), Math.floor(y / T))); }
// ------------------------------------------------------------------ main entity step
const slowBase = () => (G.p.timers.hourglass > 0 ? 0.4 : 1);
L.stepEnts = function () {
  const p = G.p, slow = slowBase(), list = G.ents;
  if (p.ground) p.combo = 0;
  for (const e of list) {
    const k = e.k;
    if (e.dead) { e.dt = (e.dt || 0) + 1; if (e.how === 'fling') { e.vy += 0.28; e.x += e.vx; e.y += e.vy; } if (e.dt > (e.how === 'flat' ? 22 : 90)) e.gone = 1; continue; }
    if (L.isEnemy(e)) {
      if (e.frozen > 0) { e.frozen--; if (e.frozen < 70 && e.frozen % 6 < 3 && e.frozen > 0) e.shake = 1; if (e.frozen === 0) { G.spark(e.x + e.w / 2, e.y + e.h / 2, 10, ['#a4dcff', '#fff'], 1.6, 0.05); } if (e.k === 'gloop' || e.k === 'chomplet' || e.k === 'snail') { G.moveY(e, 1); } continue; }
      if (k === 'boss') { think(e); } else { e.acc += slow; while (e.acc >= 1) { e.acc -= 1; think(e); } }
      if (e.dead) continue;
      if (G.state === 'play' && !p.clear && e.y < G.w.h * T + 60) playerVsEnemy(p, e);
      if (e.y > G.w.h * T + 40) e.gone = 1;
      continue;
    }
    switch (k) {
      case 'coin': e.t++; if (overlap(p, e)) { e.gone = 1; G.addCoin(1, e.x + 5, e.y + 6); G.spark(e.x + 5, e.y + 6, 4, ['#fff3a6', '#ffd452'], 1, 0.02); } break;
      case 'petal': e.t++; if (overlap(p, e)) { e.gone = 1; G.petals[e.n] = true; G.sfx('petal'); G.score += 1000; G.pop(e.x - 8, e.y - 10, 'LILY PETAL!', '#ffb0d0'); G.spark(e.x + 7, e.y + 7, 30, ['#ff8fb0', '#ffd0dc', '#fff', '#ffd452'], 2.6, 0.02); G.flash = 5; G.secrets = (G.secrets || 0) + (e.n > 0 ? 1 : 0); const sv = G.save.petals[G.lv.id] = G.save.petals[G.lv.id] || [0, 0, 0]; sv[e.n] = 1; G.persist(); } break;
      case 'power': stepPower(e, p, slow); break;
      case 'mplat': { e.phase += e.sp * 0.03 * slow; const ox = (1 - Math.cos(e.phase)) / 2 * e.dx, oy = (1 - Math.cos(e.phase)) / 2 * e.dy; e.dx_ = e.x; e.dy_ = e.y; const nx = e.bx + ox, ny = e.by + oy; e.mx = nx - e.x; e.my = ny - e.y; e.x = nx; e.y = ny; e.dxf = e.mx; e.dyf = e.my; break; }
      case 'spring': if (e.comp > 0) e.comp--; if (p.vy >= 0 && !p.dead && p.x + p.w > e.x && p.x < e.x + e.w && p.y + p.h >= e.y + 2 && p.y + p.h <= e.y + 12 && e.comp === 0 && !p.clear) { p.vy = I.jump ? -8.3 : -7.1; p.ground = false; p.y = e.y - p.h; p.jumpHeld = true; e.comp = 10; G.sfx('spring'); G.puff(e.x + 7, e.y + 8, 5, '#fff', 1.2); } break;
      case 'checkpoint': if (!e.on && Math.abs(p.x - e.x) < 14 && !p.dead) { e.on = true; G.checkpoint = { x: Math.floor(e.x / T), y: Math.floor((e.y + 28) / T) }; G.packCarry(); G.sfx('power'); G.pop(e.x - 10, e.y - 6, 'CHECKPOINT', '#ffb0d0'); G.spark(e.x + 8, e.y + 6, 14, ['#ff8fb0', '#fff', '#ffd452'], 2); } break;
      case 'goal': if (!e.hit && p.x + p.w > e.x + 4 && p.x < e.x + 12 && !p.dead && G.state === 'play') { e.hit = true; G.state = 'clear'; p.clear = 1; p.poleX = e.x; p.x = e.x + 8 - p.w / 2 - 6; p.vx = 0; p.vy = 0; p.face = 1; const h = (e.y + 9 * T - (p.y + p.h)) / (9 * T); G.pop(e.x, p.y - 10, '' + Math.round(h * 5000 / 100) * 100, '#fff7c0'); G.score += Math.round(h * 5000 / 100) * 100; G.sfx('flag'); L.audio.music(null); G.clearT = 0; G.packCarry(); } if (e.hit) e.flagY = Math.min(8 * T - 10, e.flagY + 2.2); break;
      case 'sign': e.show = Math.abs(p.x + p.w / 2 - (e.x + 8)) < 40 && Math.abs(p.y + p.h - (e.y + 16)) < 40; break;
      case 'warp': if (p.ground && !G.warp && p.x + p.w / 2 > e.cx - 10 && p.x + p.w / 2 < e.cx + 10 && Math.abs(p.y + p.h - (e.y + 3)) < 3 && I.down && !p.dead) { G.warp = { t: 0, ph: 'in', tx: e.def.tx, ty: e.def.ty, cx: e.cx }; G.sfx('warp'); p.vx = 0; } break;
      case 'cannon': e.t--; if (e.t <= 0 && onScreen(e, 0) && Math.abs(p.x - e.x) < 190 && ((p.x - e.x) * e.dir > 0)) { e.t = 150; G.shots.push({ k: 'ball', x: e.x + 8 + e.dir * 10, y: e.y + 10, vx: e.dir * 1.5, vy: 0, t: 0 }); G.sfx('bump'); G.spark(e.x + 8 + e.dir * 12, e.y + 9, 6, ['#a8a8bc', '#fff'], 1.2); e.recoil = 8; } if (e.recoil > 0) e.recoil--; break;
      case 'bossgate': if (!e.on && p.x > e.x + 20 && !G.bossDone) { e.on = true; for (let y = 0; y <= 11; y++) G.setTile(206, y, 1); G.sfx('bump'); G.shakeIt(5); G.boss = G.ents.find(o => o.k === 'boss'); G.bossFight = true; G.flash = 4; } break;
      case 'captive': e.t++; if (e.free && !p.dead && Math.abs(p.x - e.x) < 40 && G.state === 'play') { G.state = 'ending'; G.endT = 0; G.sfx('fanfare'); G.packCarry(); G.save.done[3] = 1; G.persist(); } break;
    }
  }
  if (G.warp) stepWarp();
  stepShots();
  // dead player: mplat etc. keep moving; gc
  G.ents = G.ents.filter(e => !e.gone);
};
function stepWarp() {
  const w = G.warp, p = G.p; w.t++;
  if (w.ph === 'in') { p.y += 0.9; p.x += (w.cx - p.w / 2 - p.x) * 0.2; if (w.t > 24) { w.ph = 'fade'; w.t = 0; } }
  else if (w.ph === 'fade') { if (w.t === 6) { p.x = w.tx * T; p.y = (w.ty - 2) * T - p.h; p.vy = 0; p.vx = 0; G.zone = G.zoneAt(p.x); G.snapCam = true; G.updateCamera(true); } if (w.t > 12) { G.warp = null; p.ground = false; G.sfx('warp'); } }
}
function playerVsEnemy(p, e) {
  if (p.dead || p.clear) return;
  if (!overlap(p, e)) return;
  if (e.k === 'boss') { if (e.st === 'enter' || e.st === 'die' || e.st === 'hurt') return; const above = p.vy > 0.5 && p.y + p.h - e.y < 18; if (above) { if (L.hitEnemy(e, 'stomp')) { p.vy = -6.5; p.jumpHeld = true; } } else if (p.timers.star > 0) { } else G.hurt('boss'); return; }
  if (p.timers.star > 0) { L.hitEnemy(e, 'star', Math.sign(e.x - p.x)); return; }
  if (e.k === 'snail' && e.shell) { if (!e.shellMove) { e.shellMove = true; e.dir = p.x + p.w / 2 < e.x + e.w / 2 ? 1 : -1; e.vx = e.dir * 3; G.sfx('kick'); e.kickGrace = 10; p.vy = Math.min(p.vy, -2); G.score += 100; return; } else if (p.vy > 0.3 && p.y + p.h - e.y < 10) { e.shellMove = false; e.vx = 0; p.vy = -4; G.sfx('stomp'); return; } else { if (!e.kickGrace) G.hurt('shell'); return; } }
  const stompGeom = p.vy > 0.2 && (p.y + p.h) - e.y < Math.max(8, p.vy * 2 + 5);
  if (p.pound === 2 && (p.y + p.h) - e.y < 14) { if (L.hitEnemy(e, 'pound', 0)) { p.vy = -3; } else G.hurt(e.k); return; }
  if (stompGeom && e.k !== 'snap' && e.k !== 'wisp' && e.k !== 'slammer') {
    if (L.hitEnemy(e, 'stomp', 0)) { p.vy = I.jump ? -6.4 : -4.2; p.jumpHeld = I.jump; p.ground = false; G.hitstop = 2; G.spark(p.x + p.w / 2, p.y + p.h, 6, ['#fff', '#ffd452'], 1.6); return; }
  }
  if (e.kickGrace) e.kickGrace--;
  G.hurt(e.k);
}
function stepPower(e, p, slow) {
  e.t++;
  if (e.emerge > 0) { e.emerge--; e.y -= 16 / 24; if (e.emerge === 0) { e.settled = true; e.vy = 0; } return; }
  if (e.walker) { e.vy = Math.min(e.vy + 0.3, 5); G.moveX(e, e.vx * e.dir); if (e.hitX) e.dir = -e.dir; G.moveY(e, e.vy); if (e.y > G.w.h * T + 30) e.gone = 1; }
  else if (!e.pulled) { e.y = (e.base !== undefined ? e.base : e.y) + Math.sin(e.t * 0.07) * 2.2; if (e.vy) { e.base += e.vy; e.vy += 0.3; if (e.vy > 3) e.vy = 0; } }
  if (overlap(p, e) && !p.dead && !p.clear) { e.gone = 1; G.givePower(e.id); }
}
// ------------------------------------------------------------------ fx
L.stepFx = function () {
  for (const f of G.fx) {
    f.t++;
    if (f.k === 'coinpop') { f.y += f.vy; f.vy += 0.4; if (f.t > 22) f.dead = 1; continue; }
    if (f.k === 'ring') { f.x += f.vx; if (f.t > 20) f.dead = 1; continue; }
    f.x += f.vx; f.y += f.vy; f.vy += f.g; if (f.t > f.life) f.dead = 1;
  }
  G.fx = G.fx.filter(f => !f.dead); if (G.fx.length > 400) G.fx.splice(0, G.fx.length - 400);
  for (const o of G.pops) o.t++; G.pops = G.pops.filter(o => o.t < 60);
};
})(window.LILY = window.LILY || {});
