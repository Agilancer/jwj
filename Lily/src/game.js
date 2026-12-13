/* Leap World Lily — simulation: world grid, Jamie's physics, power-ups, camera. Entities live in ents.js. */
(function (L) {
'use strict';
const T = 16, TI = L.TI, W = L.W, H = L.H, I = L.input;
const G = L.G = { t: 0, ents: [], shots: [], fx: [], pops: [], shake: 0, state: 'title', coins: 0, score: 0, lives: 3, autorun: false, hitstop: 0, flash: 0 };
L.POWERS = {
  sunberry:  { name: 'SUNBERRY', kind: 'form', desc: 'A sweet red berry. Grow big and take an extra hit.' },
  ember:     { name: 'EMBER BLOSSOM', kind: 'form', desc: 'Throw bouncing fireballs with B.' },
  frost:     { name: 'FROST LILY', kind: 'form', desc: 'Freeze foes into ice blocks you can stand on.' },
  boomerang: { name: 'BOOMERANG LEAF', kind: 'form', desc: 'Throw a leaf that returns and grabs coins.' },
  bomb:      { name: 'BOMB POP', kind: 'form', desc: 'Lob bombs that smash bricks and reveal secrets.' },
  star:      { name: 'STARLIGHT', kind: 'timed', desc: 'Invincible. Everything you touch is toast.', time: 660 },
  sneakers:  { name: 'GALE SNEAKERS', kind: 'timed', desc: 'Run like the wind.', time: 780 },
  magnet:    { name: 'COIN MAGNET', kind: 'timed', desc: 'Coins fly to you.', time: 960 },
  lantern:   { name: 'GLOW LANTERN', kind: 'timed', desc: 'Lights the dark and reveals hidden blocks and walls.', time: 1500 },
  hourglass: { name: 'HOURGLASS', kind: 'timed', desc: 'Time slows to a crawl for everyone but you.', time: 600 },
  clover:    { name: 'GOLD CLOVER', kind: 'timed', desc: 'Every coin is worth double.', time: 1500 },
  tonic:     { name: 'TINY TONIC', kind: 'timed', desc: 'Shrink to squeeze through tiny tunnels.', time: 900 },
  feather:   { name: 'FEATHER CAP', kind: 'gear', desc: 'Hold jump while falling to glide.' },
  wings:     { name: 'WING CHARM', kind: 'gear', desc: 'Jump again in mid-air.' },
  springboots:{ name: 'SPRING BOOTS', kind: 'gear', desc: 'Jump much higher.' },
  gloves:    { name: 'GECKO GLOVES', kind: 'gear', desc: 'Cling to walls and kick off to jump higher.' },
  ironboots: { name: 'IRON BOOTS', kind: 'gear', desc: 'Press down in the air to ground-pound. Walk on spikes.' },
  bubble:    { name: 'BUBBLE SHIELD', kind: 'gear', desc: 'Pops to absorb one hit.' },
  heart:     { name: 'HEART FRUIT', kind: 'instant', desc: 'Restores a heart and adds one.' },
  oneup:     { name: 'LILY 1-UP', kind: 'instant', desc: 'An extra life.' },
};
L.POWER_ORDER = Object.keys(L.POWERS);
const solid = t => t === 1 || t === 3 || t === 4 || t === 5 || (t >= 8 && t <= 12);
G.solid = solid;
// ------------------------------------------------------------------ save
G.save = { petals: {}, journal: {}, best: {}, done: {} };
try { const s = JSON.parse(localStorage.getItem('lily.save') || 'null'); if (s) G.save = Object.assign(G.save, s); } catch (e) {}
G.persist = function () { try { localStorage.setItem('lily.save', JSON.stringify(G.save)); } catch (e) {} };

// ------------------------------------------------------------------ world
G.tile = function (x, y) {
  const w = G.w;
  if (x < 0 || x >= w.w) return TI.SOLID; if (y < 0) return TI.SOLID * (x < 0 ? 1 : 0); if (y >= w.h) return 0;
  return w.g[y * w.w + x];
};
G.setTile = function (x, y, t) { if (x >= 0 && y >= 0 && x < G.w.w && y < G.w.h) G.w.g[y * G.w.w + x] = t; };
G.zoneAt = function (px) { const z = G.lv.zones; for (let i = 0; i < z.length; i++) if (px >= z[i].x0 * T && px < (z[i].x1 + 1) * T) return z[i]; return z[0] || { x0: 0, x1: G.w.w }; };

// rectangle-vs-grid collision. returns flags.
function overlapsSolid(b, ox, oy) {
  const x0 = Math.floor((b.x + ox) / T), x1 = Math.floor((b.x + ox + b.w - 0.01) / T), y0 = Math.floor((b.y + oy) / T), y1 = Math.floor((b.y + oy + b.h - 0.01) / T);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (solid(G.tile(x, y))) return true;
  return false;
}
G.overlapsSolid = overlapsSolid;
G.moveX = function (b, dx) {
  b.hitX = 0; if (!dx) return;
  b.x += dx;
  const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
  if (dx > 0) { const tx = Math.floor((b.x + b.w - 0.01) / T); for (let y = y0; y <= y1; y++) if (solid(G.tile(tx, y))) { b.x = tx * T - b.w; b.hitX = 1; break; } }
  else { const tx = Math.floor(b.x / T); for (let y = y0; y <= y1; y++) if (solid(G.tile(tx, y))) { b.x = (tx + 1) * T; b.hitX = -1; break; } }
};
G.moveY = function (b, dy, isPlayer) {
  b.landed = false; b.bonk = null; if (!dy) return;
  const prevB = b.y + b.h; b.y += dy;
  const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
  if (dy > 0) {
    const ty = Math.floor((b.y + b.h - 0.01) / T);
    for (let x = x0; x <= x1; x++) { const t = G.tile(x, ty); if (solid(t) || ((t === TI.ONEWAY || t === TI.BRIDGE) && prevB <= ty * T + 0.01 && !b.drop)) { b.y = ty * T - b.h; b.landed = true; b.vy = 0; b.landTile = [x, ty]; break; } }
    if (!b.landed) { const s = G.platformBelow(b, prevB); if (s) { b.y = s.y - b.h; b.landed = true; b.vy = 0; b.ride = s.e; } }
  } else {
    const ty = Math.floor(b.y / T); let best = null, bd = 1e9;
    for (let x = x0; x <= x1; x++) { const t = G.tile(x, ty); if (solid(t) || (t === TI.HIDDEN && isPlayer)) { const d = Math.abs(x * T + 8 - (b.x + b.w / 2)); if (d < bd) { bd = d; best = x; } } }
    if (best !== null) { b.y = (ty + 1) * T; b.vy = 0; b.bonk = [best, ty]; }
  }
};
// moving platforms and frozen foes act as one-way floors
G.platformBelow = function (b, prevB) {
  for (const e of G.ents) {
    if (!(e.k === 'mplat' || (e.frozen > 0 && e !== b))) continue;
    const top = e.k === 'mplat' ? e.y : e.y + 2, ex = e.x, ew = e.w;
    if (b.x + b.w > ex + 1 && b.x < ex + ew - 1 && prevB <= top + 3.5 && b.y + b.h >= top && b.y + b.h <= top + 10) return { y: top, e };
  }
  return null;
};
// ------------------------------------------------------------------ juice helpers
G.pop = (x, y, text, col) => G.pops.push({ x, y, text, t: 0, col: col || '#fff' });
G.puff = function (x, y, n, col, spd) { for (let i = 0; i < n; i++) G.fx.push({ x, y, vx: (Math.random() - 0.5) * (spd || 1.2), vy: -Math.random() * (spd || 1.2) * 0.8, life: 18 + Math.random() * 10, t: 0, c: col || '#fff6dc', s: 1 + (Math.random() * 2 | 0), g: 0.02, k: 'dust' }); };
G.spark = function (x, y, n, cols, spd, grav) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = (0.4 + Math.random()) * (spd || 1.6); G.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 20 + Math.random() * 18, t: 0, c: cols[(Math.random() * cols.length) | 0], s: 1 + (Math.random() < 0.3 ? 1 : 0), g: grav === undefined ? 0.06 : grav, k: 'spark' }); } };
G.chunks = function (x, y, theme) { const cols = theme === 'cave' ? ['#64559c', '#43386f', '#8f80c8'] : theme === 'citadel' ? ['#b07a8c', '#76568a', '#eaa98e'] : ['#e36a1e', '#a63a14', '#ff9a34']; for (let i = 0; i < 8; i++) G.fx.push({ x: x + (i % 2) * 8 + 2, y: y + (i >> 1) * 4, vx: (i % 2 ? 1 : -1) * (0.6 + Math.random()), vy: -2.6 - Math.random() * 1.6, life: 60, t: 0, c: cols[i % 3], s: 3, g: 0.22, k: 'chunk' }); };
G.shakeIt = (n) => { G.shake = Math.max(G.shake, n); };
G.sfx = n => L.audio.sfx(n);

// ------------------------------------------------------------------ player
function newPlayer() {
  return { x: 0, y: 0, w: 10, h: 22, vx: 0, vy: 0, face: 1, ground: false, big: false, form: null, hearts: 3, maxHearts: 3, inv: 0, coyote: 0, jbuf: 0, crouch: false, pound: 0, airJumps: 1,
    gear: {}, timers: {}, shield: 0, dead: 0, anim: 0, ph: 0, wall: 0, gliding: false, shoot: 0, throwT: 0, skid: false, jumpHeld: false, drop: false, tiny: false, clear: 0, trail: [], landT: 0, flap: 0 };
}
G.newPlayer = newPlayer;
function dims(p) { const big = p.big, tiny = p.timers.tonic > 0; return tiny ? { w: 8, h: p.crouch ? 10 : 15 } : big ? { w: 12, h: p.crouch ? 21 : 30 } : { w: 10, h: p.crouch ? 17 : 22 }; }
function setSize(p, w, h) { if (w === p.w && h === p.h) return true; const old = { x: p.x, y: p.y, w: p.w, h: p.h }; const cx = p.x + p.w / 2, bot = p.y + p.h; p.w = w; p.h = h; p.x = cx - w / 2; p.y = bot - h; if (h > old.h && overlapsSolid(p, 0, 0)) { p.x = old.x; p.y = old.y; p.w = old.w; p.h = old.h; return false; } return true; }
G.setSize = setSize;
function playerSpeed(p) { const run = I.run || G.autorun; return (run ? (p.timers.sneakers > 0 ? 3.4 : 2.35) : 1.45); }

G.givePower = function (id) {
  const p = G.p, def = L.POWERS[id]; if (!def) return;
  G.save.journal[id] = 1; G.persist();
  G.sfx(id === 'oneup' ? 'oneup' : 'power'); G.flash = 6;
  G.pop(p.x + p.w / 2, p.y - 6, def.name, '#ffe27a');
  G.spark(p.x + p.w / 2, p.y + p.h / 2, 14, ['#fff6a8', '#ffd452', '#ffffff'], 2);
  const pls = () => { if (!p.big) { const bot = p.y + p.h; p.big = true; const d = dims(p); setSize(p, d.w, d.h); } };
  if (def.kind === 'form') { if (id === 'sunberry') { if (!p.big) pls(); else { G.score += 1000; G.pop(p.x, p.y - 16, '1000'); } } else { pls(); p.form = id; } }
  else if (def.kind === 'timed') { p.timers[id] = def.time; if (id === 'star') L.audio.sfx('star'); if (id === 'tonic') { const d = dims(p); setSize(p, d.w, d.h); } }
  else if (def.kind === 'gear') { if (id === 'bubble') p.shield = 1; else p.gear[id] = true; if (id === 'wings') p.airJumps = 1; }
  else if (id === 'heart') { p.maxHearts = Math.min(5, p.maxHearts + 1); p.hearts = p.maxHearts; }
  else if (id === 'oneup') { G.lives++; G.pop(p.x, p.y - 22, '1UP', '#9bff9b'); }
  G.score += 200;
};
G.hurt = function (src, force) {
  const p = G.p; if (p.dead || p.clear) return false;
  if (p.inv > 0 && !force) return false; if (p.timers.star > 0 && !force) return false;
  if (p.shield) { p.shield = 0; p.inv = 90; G.sfx('hurt'); G.spark(p.x + p.w / 2, p.y + p.h / 2, 18, ['#8fd0f4', '#c8ecff', '#fff'], 2, 0.02); G.pop(p.x, p.y - 8, 'POP!', '#bfe8ff'); G.hitstop = 5; return true; }
  G.sfx('hurt'); G.hitstop = 6; G.shakeIt(4); I.rumble(0.7, 0.4, 180);
  if (p.form) { p.form = null; p.inv = 110; }
  else if (p.big) { p.big = false; const d = dims(p); setSize(p, d.w, d.h); p.inv = 110; }
  else { p.hearts--; p.inv = 110; if (p.hearts <= 0) { G.kill(); return true; } }
  p.vy = -3.6; p.vx = -p.face * 1.4; p.hurtT = 24; p.ground = false; p.pound = 0;
  G.spark(p.x + p.w / 2, p.y + p.h / 2, 10, ['#ff6a52', '#ffd452', '#fff'], 1.8);
  return true;
};
G.kill = function () {
  const p = G.p; if (p.dead) return; p.dead = 1; p.vy = -6; p.vx = 0; p.form = null; p.gear = {}; p.timers = {}; p.shield = 0; p.big = false;
  L.audio.music(null); G.sfx('die'); I.rumble(1, 0.6, 350); G.state = 'dying'; G.deathT = 0;
};
G.addCoin = function (n, x, y) {
  const p = G.p, v = (p.timers.clover > 0 ? 2 : 1) * (n || 1);
  G.coins += v; G.score += 10 * v; G.sfx('coin');
  if (p.timers.clover > 0) G.spark(x, y, 4, ['#fff3a6', '#ffd452'], 1.2, 0.02);
  if (G.coins >= 100) { G.coins -= 100; G.lives++; G.sfx('oneup'); G.pop(p.x, p.y - 24, '1UP', '#9bff9b'); }
};

G.bumpTile = function (tx, ty, byFoot) {
  const t = G.tile(tx, ty), p = G.p, key = tx + ',' + ty; G.w.bump[key] = 8;
  const above = G.ents.filter(e => e.hp !== undefined && e.alive !== false && Math.abs(e.x + e.w / 2 - (tx * T + 8)) < 12 && Math.abs(e.y + e.h - ty * T) < 3);
  above.forEach(e => L.hitEnemy(e, 'bump', 0));
  const items = G.ents.filter(e => e.k === 'power' && e.settled && Math.abs(e.x + e.w / 2 - (tx * T + 8)) < 12 && Math.abs(e.y + e.h - ty * T) < 4); items.forEach(e => { e.vy = -3; e.settled = false; });
  if (t === TI.BRICK) {
    if (p.big || byFoot || p.timers.star > 0) { G.setTile(tx, ty, 0); G.sfx('brick'); G.chunks(tx * T, ty * T, G.lv.theme); G.score += 50; G.shakeIt(2); }
    else { G.sfx('bump'); }
  } else if (t === TI.Q || t === TI.HIDDEN) {
    const c = G.w.cont[key] || 'coin'; G.setTile(tx, ty, TI.USED); G.sfx('bump');
    if (c === 'coin') { G.addCoin(1, tx * T + 8, ty * T); G.fx.push({ k: 'coinpop', x: tx * T + 8, y: ty * T - 4, vy: -5, t: 0 }); }
    else L.spawnPower(c, tx * T + 8, ty * T);
  } else G.sfx('bump');
};

G.respawn = function () {
  const lv = G.lv, c = G.checkpoint;
  const keepCoins = G.coins; G.loadLevel(lv.idx, c);
};

function updatePlayer(p) {
  const lv = G.lv;
  if (p.clear) return clearWalk(p);
  p.anim++; if (p.inv > 0) p.inv--; if (p.hurtT > 0) p.hurtT--;
  for (const k in p.timers) if (p.timers[k] > 0) { p.timers[k]--; if (p.timers[k] === 0) { if (k === 'tonic') { const d = dims(p); if (!setSize(p, d.w, d.h)) p.timers.tonic = 1; } } }
  if (p.shoot > 0) p.shoot--; if (p.throwT > 0) p.throwT--;
  let dir = (I.right ? 1 : 0) - (I.left ? 1 : 0);
  // crouch
  const wasC = p.crouch;
  if (p.ground && I.down && !p.pound) p.crouch = true; else if (p.crouch && (!I.down || !p.ground)) { p.crouch = false; const d = dims(p); if (!setSize(p, d.w, d.h)) p.crouch = true; else if (!p.ground) { } }
  if (p.crouch !== wasC || p.crouch) { const d = dims(p); setSize(p, d.w, d.h); }
  if (!p.crouch) { const d = dims(p); if (d.h !== p.h || d.w !== p.w) setSize(p, d.w, d.h); }
  if (p.hurtT > 12) dir = 0;
  const maxv = playerSpeed(p), acc = p.ground ? (I.run || G.autorun ? 0.11 : 0.09) : 0.08;
  p.skid = false;
  if (p.pound === 1) { p.vx = 0; p.vy = 0; p.poundT--; if (p.poundT <= 0) { p.pound = 2; p.vy = 7.4; G.sfx('gust'); } }
  else if (p.crouch && p.ground) { p.vx *= 0.9; if (Math.abs(p.vx) < 0.05) p.vx = 0; if (dir) p.face = dir; }
  else if (dir && !(p.hurtT > 12)) {
    p.face = dir;
    if (p.vx * dir < -0.4 && p.ground) { p.vx += dir * 0.26; p.skid = Math.abs(p.vx) > 1.1; if (p.skid && p.anim % 4 === 0) G.puff(p.x + p.w / 2 - dir * 4, p.y + p.h, 1, '#e8dcc0', 0.8); }
    else if (Math.abs(p.vx) < maxv) p.vx = L.clamp(p.vx + dir * acc, -maxv, maxv);
    else p.vx -= Math.sign(p.vx) * 0.04;
  } else if (!(p.hurtT > 12)) { p.vx -= Math.sign(p.vx) * Math.min(Math.abs(p.vx), p.ground ? 0.1 : 0.018); }
  // coyote / buffer
  if (p.ground) { p.coyote = 6; p.airJumps = p.gear.wings ? 1 : 0; } else if (p.coyote > 0) p.coyote--;
  if (I.jumpP) p.jbuf = 7; else if (p.jbuf > 0) p.jbuf--;
  // wall contact (gecko gloves)
  p.wall = 0;
  if (p.gear.gloves && !p.ground && p.pound === 0) {
    const cy = p.y + p.h * 0.45; const r = G.tile(Math.floor((p.x + p.w + 1) / T), Math.floor(cy / T)), l = G.tile(Math.floor((p.x - 1.5) / T), Math.floor(cy / T));
    if (solid(r) && dir > 0) p.wall = 1; else if (solid(l) && dir < 0) p.wall = -1;
  }
  // jump
  if (p.jbuf > 0 && p.pound === 0 && !p.crouch || (p.jbuf > 0 && p.crouch && p.ground)) {
    if (p.coyote > 0) {
      p.vy = -(5.75 + Math.abs(p.vx) * 0.22 + (p.gear.springboots ? 2.1 : 0)); p.ground = false; p.coyote = 0; p.jbuf = 0; p.jumpHeld = true; G.sfx(p.gear.springboots ? 'spring' : p.big ? 'bigjump' : 'jump'); G.puff(p.x + p.w / 2, p.y + p.h, 4, '#fff6dc', 1);
      if (p.crouch) { p.crouch = false; const d = dims(p); setSize(p, d.w, d.h); }
    } else if (p.wall) { p.vy = -5.7; p.vx = -p.wall * 2.5; p.face = -p.wall; p.jbuf = 0; p.jumpHeld = true; G.sfx('jump'); p.wall = 0; G.puff(p.x + (p.face > 0 ? 0 : p.w), p.y + p.h / 2, 5, '#c4f27c', 1); }
    else if (p.airJumps > 0 && p.gear.wings) { p.vy = -5.2; p.airJumps--; p.jbuf = 0; p.jumpHeld = true; p.flap = 14; G.sfx('wing'); G.spark(p.x + p.w / 2, p.y + p.h, 8, ['#ffffff', '#dfe8ff'], 1.4, 0.02); }
  }
  // iron boots pound
  if (p.gear.ironboots && !p.ground && I.downP && p.pound === 0 && p.vy > -1 && p.hurtT < 1) { p.pound = 1; p.poundT = 9; p.vx = 0; }
  // gravity
  let g = p.vy < 0 ? (I.jump && p.jumpHeld ? 0.27 : 0.6) : 0.38;
  if (!I.jump) p.jumpHeld = false;
  p.gliding = false;
  if (p.pound === 0) {
    if (p.vy > 0.2 && I.jump && p.gear.feather && !p.ground) { p.gliding = true; p.vy = Math.min(p.vy + 0.05, 0.95); g = 0; if (Math.abs(p.vx) < 1.8 && dir) p.vx += dir * 0.03; if (p.anim % 6 === 0) G.puff(p.x + p.w / 2, p.y + p.h * 0.4, 1, '#c4f27c', 0.5); }
    else if (p.wall && p.vy > 0) { p.vy = Math.min(p.vy, 1.0); g = 0.06; if (p.anim % 5 === 0) G.puff(p.x + (p.wall > 0 ? p.w : 0), p.y + p.h * 0.6, 1, '#e8f4d0', 0.4); }
  }
  if (p.pound !== 1) p.vy = Math.min(p.vy + g, p.pound === 2 ? 8 : 6.8);
  const px = p.x, wasGround = p.ground;
  p.drop = I.down && p.ground && false;
  p.ride = null;
  G.moveX(p, p.vx + (p.carry ? p.carry.x : 0)); if (p.hitX) { p.vx = 0; }
  G.moveY(p, p.vy + (p.carry ? 0 : 0), true);
  if (p.carry) { p.carry = null; }
  if (p.bonk) { G.bumpTile(p.bonk[0], p.bonk[1], false); }
  if (p.landed) {
    if (!wasGround) { G.puff(p.x + p.w / 2, p.y + p.h, 5, '#fff6dc', 1.3); p.landT = 6; if (p.pound === 2) groundPound(p); }
    p.ground = true; p.pound = 0;
    if (p.ride) { const e = p.ride; p.carry = null; p.x += e.mx || 0; p.y += e.my || 0; }
  } else { if (p.vy > 0 || !wasGround || true) p.ground = false; }
  if (p.landed === false && p.ground && !G.groundBelow(p)) p.ground = false;
  if (p.landT > 0) p.landT--;
  if (p.flap > 0) p.flap--;
  // running dust / gale trail
  if (p.ground && Math.abs(p.vx) > 2 && p.anim % 5 === 0) G.puff(p.x + p.w / 2 - Math.sign(p.vx) * 4, p.y + p.h, 1, '#e8dcc0', 0.6);
  if (p.timers.sneakers > 0 && Math.abs(p.vx) > 1.5) { p.trail.push({ x: p.x, y: p.y, f: p.face, t: 12 }); }
  p.trail = p.trail.filter(o => --o.t > 0);
  // spikes
  if (!p.gear.ironboots && p.inv <= 0 && p.timers.star <= 0) {
    const x0 = Math.floor((p.x + 1) / T), x1 = Math.floor((p.x + p.w - 1) / T), y0 = Math.floor((p.y + p.h - 5) / T), y1 = Math.floor((p.y + p.h - 1) / T);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (G.tile(x, y) === TI.SPIKE && p.y + p.h > y * T + 8) { G.hurt('spike'); p.vy = -5; p.vx = -p.face * 1.2; y = 99; break; }
  }
  // crumble blocks under feet
  if (p.ground) { const ty = Math.floor((p.y + p.h + 1) / T); for (let x = Math.floor((p.x + 1) / T); x <= Math.floor((p.x + p.w - 1) / T); x++) if (G.tile(x, ty) === TI.CRUMBLE) { const k = x + ',' + ty; if (!G.w.crumble[k]) G.w.crumble[k] = 22; } }
  // magnet
  if (p.timers.magnet > 0) for (const e of G.ents) if (e.k === 'coin' || (e.k === 'fcoin')) { const dx = p.x + p.w / 2 - e.x, dy = p.y + p.h / 2 - e.y, d = Math.hypot(dx, dy); if (d < 72 && d > 1) { e.x += dx / d * 3.4; e.y += dy / d * 3.4; } }
  // shoot
  if (I.runP && p.form && p.shoot <= 0 && !p.crouch && p.pound === 0) L.shootForm(p);
  // pit
  if (p.y > G.w.h * T + 30) { G.hurtPit = true; G.kill(); }
  if (p.x < 0) { p.x = 0; p.vx = Math.max(0, p.vx); }
  const z = G.zone; if (z) { const lo = z.x0 * T; if (p.x < lo) { p.x = lo; p.vx = Math.max(0, p.vx); } }
  // body timers for the hourglass pitch etc
  p.ph += Math.abs(p.vx) * 0.13 + (Math.abs(p.vx) > 0.1 ? 0.04 : 0);
}
G.groundBelow = function (p) {
  const y = p.y + p.h + 0.8, x0 = Math.floor((p.x + 0.5) / T), x1 = Math.floor((p.x + p.w - 0.5) / T), ty = Math.floor(y / T);
  for (let x = x0; x <= x1; x++) { const t = G.tile(x, ty); if (solid(t) || ((t === TI.ONEWAY || t === TI.BRIDGE) && p.y + p.h <= ty * T + 1)) return true; }
  const s = G.platformBelow(p, p.y + p.h); return !!s;
};
function groundPound(p) {
  G.sfx('pound'); G.shakeIt(6); G.hitstop = 3;
  for (let i = -1; i <= 1; i++) { const tx = Math.floor((p.x + p.w / 2) / T) + i, ty = Math.floor((p.y + p.h + 1) / T); const t = G.tile(tx, ty); if (t === TI.BRICK || t === TI.CRUMBLE) { G.setTile(tx, ty, 0); G.sfx('brick'); G.chunks(tx * T, ty * T, G.lv.theme); } }
  for (let k = -1; k <= 1; k += 2) G.fx.push({ k: 'ring', x: p.x + p.w / 2, y: p.y + p.h, vx: k * 2.4, t: 0 });
  for (const e of G.ents) if (e.hp !== undefined && e.alive !== false && e.ground !== false && Math.abs(e.x + e.w / 2 - (p.x + p.w / 2)) < 36 && Math.abs(e.y + e.h - (p.y + p.h)) < 14) L.hitEnemy(e, 'pound', 0);
  G.spark(p.x + p.w / 2, p.y + p.h, 14, ['#e8dcc0', '#ffffff', '#ffd452'], 2.2);
}
function clearWalk(p) {
  p.anim++; p.clear++;
  if (p.clear < 40 && p.poleX !== undefined) { p.vx = 0; p.vy = 0; if (!p.landed) p.y += 1.6; G.moveY(p, 0); const gy = (G.goalGround || 12) * T - p.h; if (p.y > gy) p.y = gy; }
  else { p.vx = 1.3; p.vy = Math.min(p.vy + 0.38, 6); p.face = 1; G.moveX(p, p.vx); G.moveY(p, p.vy); p.ground = p.landed; }
  p.ph += 0.18;
}
G.updatePlayer = updatePlayer;

// ------------------------------------------------------------------ level load
G.loadLevel = function (idx, cp) {
  const lv = L.LEVELS[idx]; lv.idx = idx; G.lv = lv;
  G.w = { w: lv.w, h: lv.h, g: Uint8Array.from(lv.g), cont: Object.assign({}, lv.cont), bump: {}, crumble: {}, gone: {} };
  G.ents = []; G.shots = []; G.fx = []; G.pops = [];
  const keepP = G.carry;
  const p = G.p = newPlayer();
  if (G.carry) { Object.assign(p, G.carry); }
  const st = cp || lv.start; G.checkpoint = cp || null;
  p.x = st.x * T + 3; const d = dims(p); p.w = d.w; p.h = d.h; p.y = st.y * T - p.h;
  if (cp) { p.hearts = Math.max(p.hearts, 3); }
  for (const d of lv.ents) L.spawn(d);
  if (cp) for (const e of G.ents) if (e.k === 'checkpoint' && Math.abs(e.x - cp.x * T) < 20) e.on = true;
  G.collected = G.collected || {}; G.petals = (cp && G.petals && G.petalLv === idx) ? G.petals : [false, false, false]; G.petalLv = idx;
  G.secrets = (cp && G.secretsLv === idx) ? G.secrets : 0; G.secretsLv = idx;
  G.frames = (cp && G.frameLv === idx) ? G.frames : 0; G.frameLv = idx;
  G.state = 'play'; G.zone = G.zoneAt(p.x); G.snapCam = true; G.t = 0; G.deathT = 0; G.bossDone = false; G.boss = null;
  L.audio.music(lv.music);
  // already-collected coins stay collected? no: per attempt. petals already collected this run are removed
  if (G.petals) G.ents = G.ents.filter(e => !(e.k === 'petal' && G.petals[e.n]));
  if (cp && G.removedEnts) { /* keep it simple: everything respawns */ }
  G.cam = G.cam || { x: 0, y: 0 }; G.updateCamera(true);
};
G.startRun = function (idx) { G.carry = null; G.coins = 0; G.lives = 3; G.score = G.score || 0; G.checkpoint = null; G.petals = null; G.secrets = 0; G.frames = 0; G.runLevel = idx; G.loadLevel(idx, null); };
// carry gear between levels
G.packCarry = function () { const p = G.p; G.carry = { big: p.big, form: p.form, hearts: p.hearts, maxHearts: p.maxHearts, gear: Object.assign({}, p.gear) }; };

// ------------------------------------------------------------------ camera
G.updateCamera = function (snap) {
  const p = G.p, z = G.zone = G.zoneAt(p.x + p.w / 2), c = G.cam;
  const lo = z.x0 * T, hi = (z.x1 + 1) * T - W;
  let tx = p.x + p.w / 2 - W / 2 + L.clamp(p.vx * 12, -30, 30);
  if (G.bossCam) tx = G.bossCam.x;
  tx = L.clamp(tx, lo, Math.max(lo, hi));
  const maxY = G.w.h * T - H; let ty = p.y + p.h - H * 0.62; ty = L.clamp(ty, 0, maxY);
  if (!G.bossCam) { if (c.ty === undefined) c.ty = ty; if (p.ground || p.y + p.h > c.ty + H * 0.9 || p.y < c.ty + 40 || snap) { c.ty += (ty - c.ty) * (snap ? 1 : 0.09); } }
  else c.ty = maxY;
  c.ty = L.clamp(c.ty, 0, maxY);
  if (snap) { c.x = tx; c.ty = ty; c.y = ty; } else { c.x += (tx - c.x) * 0.14; c.y = c.ty; }
  c.x = L.clamp(c.x, lo, Math.max(lo, hi));
};

// ------------------------------------------------------------------ main step
G.step = function () {
  if (G.hitstop > 0) { G.hitstop--; if (I.jumpP && G.p) G.p.jbuf = 7; return; }
  G.t++; if (G.state === 'play') G.frames++;
  const p = G.p;
  // crumble timers & bumps
  for (const k in G.w.bump) if (--G.w.bump[k] <= 0) delete G.w.bump[k];
  for (const k in G.w.crumble) { if (G.p.timers.hourglass > 0 && G.t % 5 > 1) continue; if (--G.w.crumble[k] <= 0) { const [x, y] = k.split(',').map(Number); delete G.w.crumble[k]; G.setTile(x, y, 0); G.w.gone[k] = 240; G.chunks(x * T, y * T, G.lv.theme); G.sfx('bump'); } }
  for (const k in G.w.gone) { if (--G.w.gone[k] <= 0) { const [x, y] = k.split(',').map(Number); delete G.w.gone[k]; if (!G.overlapsSolid({ x: G.p.x, y: G.p.y, w: G.p.w, h: G.p.h }, 0, 0) || true) { const t = G.lv.g[y * G.lv.w + x]; G.setTile(x, y, t); } } }
  if (G.state === 'dying') { G.deathT++; p.vy = Math.min(p.vy + 0.32, 8); p.y += p.vy; if (G.deathT === 100) { if (G.lives <= 0) { G.state = 'gameover'; L.ui.gameover(); } else { G.lives--; G.respawn(); } } L.stepEnts(); L.stepFx(); return; }
  if (G.state === 'play' || G.state === 'clear') { updatePlayer(p); }
  if (G.state === 'play' && p.timers.hourglass > 0 && G.t % 12 === 0) G.sfx('tick');
  L.stepEnts();
  L.stepFx();
  G.updateCamera(G.snapCam); G.snapCam = false;
  if (G.shake > 0) G.shake *= 0.86; if (G.shake < 0.3) G.shake = 0;
  if (G.flash > 0) G.flash--;
};
})(window.LILY = window.LILY || {});
