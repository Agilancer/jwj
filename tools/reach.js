#!/usr/bin/env node
'use strict';
/* Level reachability checker. Simulates Jamie's real jump physics (and, on request, his abilities)
   from every place he can stand, climb, swim or cling (a BFS over tiles) and reports whether the
   goal, checkpoints, gems, secrets and doors can be reached. Props are modelled from their spawn
   specs (ropes, barrels, bumpers, note blocks, platforms, lifts, switches, keys...), so routes need
   no reachHints unless they use something the checker cannot simulate.

   Usage: node tools/reach.js [level | first-last] [options]
     --power a[,b]  carry one or two abilities in (older first). Any ability name is accepted; the
                    ones that move Jamie or open walls are simulated, a little more cautiously than
                    the game: rocket jetpack umbrella cloud dash drill blink grapple gecko pogo
                    tiny surf seed hardhat stone bomb hammer; cloak thunder gale buddy boomerang
                    open their locks
     --all-powers   run each level with no ability carried in, then name the abilities that open each
                    gem / secret / door / goal it misses; ends with the "exit with no ability" check
     --no-pickups   ignore abilities found inside the level ('!' and hidden blocks, '$', item:, chest:)
     --strict       hidden blocks are absent (no hidden vines) and fake walls 'f' count as solid
     --no-geyser    geysers never fire (checks the gaps they bridge are still jumpable)
     --breakable    cracked walls 'x' and bricks 'b' count as air
     --map          print every room with the reached cells marked '*'
     --time         print the run time on stderr (REACH_DEBUG=1 also prints BFS states per pass)
   Rooms with a `rise` flag also get a warning when the route idles for more than about a second
   below the flood's final line. Blocks (src/blocks.js) are solid; bridge, bomb, balloon and lift
   blocks change routes once hit. Ability locks (src/locks.js) are shut until their ability is in
   hand; gates open with their opener's ability; the grapple swings from hook rings. Unknown spawn
   kinds are named once on stderr and ignored (see docs/roster/engine.md). */
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'src');
const t0 = Date.now();

// ======================= LOADING =======================
global.J = {};
const registered = new Set();
require(path.join(SRC, 'levels.js'));
try { require(path.join(SRC, 'levels2.js')); } catch (e) { if (!/Cannot find module/.test(e.message)) throw e; }
// Boss arenas and the world 3-8 level files may touch the game at load time (J.registerSpawn,
// J.ent...): load them in a permissive stub world, then drop everything they added except levels.
{
  const Stub = class {};
  const stubFn = new Proxy(function () {}, { get: (t, k) => (k === 'prototype' ? Stub.prototype : stubFn), apply: () => stubFn, construct: () => ({}) });
  const keep = new Set(Object.keys(J));
  const loose = new Proxy({}, { get: (t, k) => (k in t ? t[k] : stubFn), set: (t, k, v) => { t[k] = v; return true; } });
  for (const k of ['Boss', 'Ent', 'Enemy', 'Walker']) J[k] = Stub;
  J.ent = loose; J.art = loose; J.audio = loose; J.tiles = { T: loose, SOLID: new Set(), THEMES: {} }; J.input = loose;
  J.registerBoss = () => {};
  J.registerEnemy = J.registerSpawn = (k) => { if (typeof k === 'string') registered.add(k); };
  J.BOSS_ARENAS = J.BOSS_ARENAS || {};
  const real = global.J;
  global.J = new Proxy(real, { get: (t, k) => (k in t ? t[k] : loose) }); // anything else a file reads is a stub
  const load = (f, optional) => {
    try { require(path.join(SRC, f + '.js')); } catch (e) { if (!(optional && /Cannot find module/.test(e.message))) console.warn(`reach: could not load ${f}.js (${String(e.message).split('\n')[0]})`); }
  };
  for (const f of ['boss2', 'boss3', 'boss4']) load(f);
  for (const w of [3, 4, 5, 6, 7, 8]) load('levels_w' + w, true);
  global.J = real;
  for (const k of Object.keys(J)) if (!keep.has(k) && k !== 'BOSS_ARENAS' && k !== 'LEVELS') delete J[k];
}
// every spawn kind the game knows (read from the sources, so new enemies/props need no edit here)
const KNOWN = new Set('coin gem item checkpoint goal spring bounce fan geyser secretzone torch crystal waterfall plat boss'.split(' '));
let ABILITY_NAMES = [];
for (const f of fs.readdirSync(SRC)) {
  if (!f.endsWith('.js')) continue;
  const s = fs.readFileSync(path.join(SRC, f), 'utf8');
  for (const m of s.matchAll(/register(?:Enemy|Spawn)\(\s*'(\w+)'/g)) KNOWN.add(m[1]);
  for (const m of s.matchAll(/\breg\('(\w+)'/g)) KNOWN.add(m[1]);
  for (const m of s.matchAll(/const (?:ENEMIES|KINDS)\s*=\s*\{([^}]*)\}/g)) for (const k of m[1].matchAll(/(\w+)\s*:/g)) KNOWN.add(k[1]);
  const a = s.match(/const ABILITIES = \[([^\]]*)\]/); if (a) ABILITY_NAMES.push(...a[1].match(/\w+/g));
  const b = s.match(/NEW_POWER_ICONS = \{([^}]*)\}/); if (b) ABILITY_NAMES.push(...[...b[1].matchAll(/(\w+)\s*:/g)].map((m) => m[1]));
}
for (const k of registered) KNOWN.add(k);
ABILITY_NAMES = [...new Set(ABILITY_NAMES)];

// ======================= OPTIONS =======================
const args = process.argv.slice(2);
const argVal = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const range = args.find((a) => /^\d+(-\d+)?$/.test(a) && args[args.indexOf(a) - 1] !== '--power');
const [FIRST, LAST] = range ? (range.includes('-') ? range.split('-').map(Number) : [+range, +range]) : [1, Infinity];
const STRICT = args.includes('--strict');
const BREAKABLE = args.includes('--breakable');
const NOGEYSER = args.includes('--no-geyser');
const PICKUPS = !args.includes('--no-pickups');
let PICK = PICKUPS; // per run: --all-powers also runs without pickups
const ALLPOWERS = args.includes('--all-powers');
const CARRY = (argVal('--power') || '').split(',').filter(Boolean);
for (const a of CARRY) if (!ABILITY_NAMES.includes(a)) { console.error(`reach: unknown ability '${a}' (one of: ${ABILITY_NAMES.join(' ')})`); process.exit(2); }
if (CARRY.length > 2) { console.error('reach: at most two abilities (two slots)'); process.exit(2); }

const warned = new Set();
const warnOnce = (k, msg) => { if (!warned.has(k)) { warned.add(k); console.error('reach: ' + msg); } };

// ======================= PHYSICS & TABLES =======================
const TS = 16;
const K = { RUN: 2.35, AIR: 0.13, AIRDEC: 0.045, GUP: 0.264, GDN: 0.45, MAXF: 7, JUMP: 6.0, BONUS: 0.35, CUT: -2.1 };
// abilities the checker simulates (bit masks); the rest carry no movement
const MOVERS = ['rocket', 'jetpack', 'umbrella', 'cloud', 'dash', 'drill', 'blink', 'grapple', 'gecko', 'pogo', 'tiny', 'surf', 'seed', 'hardhat', 'stone', 'bomb', 'hammer'];
// abilities that only open ability locks (src/locks.js); they get bits too, but no movement
const LOCKERS = ['cloak', 'thunder', 'gale', 'buddy', 'boomerang'];
const P = {}; MOVERS.concat(LOCKERS).forEach((n, i) => { P[n] = 1 << i; });
const POUND = P.hardhat | P.stone | P.drill; // what pounds a block from above
const MOVEM = MOVERS.reduce((m, n) => m | P[n], 0);
const SIDEHIT = P.hammer | P.dash | P.drill | P.bomb | P.thunder | P.boomerang; // hits a block from beside
const AIRM = P.rocket | P.jetpack | P.umbrella | P.cloud | P.dash | P.drill | P.blink | P.grapple;
const BREAKERS = P.drill | P.hammer | P.dash | P.bomb | P.hardhat | P.stone;
const pmask = (n) => P[n] || 0;
// tile flags
const SOL = 1, ONE = 2, SPK = 4, LIQ = 8, LTOP = 16, VINE = 32, SAND = 64, BRK = 128, CRK = 256, CBR = 512, PLAT = 1024,
  SPR = 2048, FAN = 4096, NOST = 8192, SB = 16384, LOCK = 32768, SWIM = 65536, LOWG = 131072, NOTE = 262144, BOOST = 524288,
  ABL = 1 << 20, ROCK = 1 << 21, BWALL = 1 << 22, PEG = 1 << 23, GLASS = 1 << 24, SOIL = 1 << 25, // ABL: flags swap to AF[i] while NEED[i] is held
  // ENT: a solid ENTITY in the game, not a tile (gates, pegs, conduits, key locks, switch blocks, crates, blocks...):
  //   Blink never crosses one while it is solid, and a seed does not take root on one.
  // LASER: a laser grid column (Blink never crosses it, cloaked or not; no gecko cling, no grapple hook).
  // LKC: a lock prop's cell; a seed that touches it is turned away ("nope") and dies.
  ENT = 1 << 26, LASER = 1 << 27, LKC = 1 << 28;
// what Blink can never cross while it is solid (src/abilities.js blink, src/locks.js blinkBlocked): solid
// entities other than glass, and the standing cells of hard rock and bomb walls (USED tiles there)
const NOBLINK = ENT | ROCK | BWALL;
const SWING_LEN = 40, SWING_G = 0.32, BAL_DUR = 240; // hook-ring swing, balloon ride (src/abilities.js, src/blocks.js)
// the 14 lucky-style blocks of src/blocks.js: all solid 16x16
const BLOCKS = new Set(['clockblock', 'slotblock', 'quakeblock', 'frostblock', 'magnetblock', 'heartblock', 'bridgeblock', 'balloonblock', 'bombblock', 'seerblock', 'pinatablock', 'domino', 'liftblock', 'discoblock']);
const OPENERS = { conduit: 'thunder', pinwheel: 'gale', plate: 'stone', birdslot: 'buddy', cornerswitch: 'boomerang' }; // gate openers
const TILE = { '#': SOL, X: SOL, b: SOL | BRK, c: SOL | CBR, '?': SOL, '!': SOL, U: SOL, '=': SOL, x: SOL | CRK, '[': SOL, ']': SOL, I: SOL, '<': SOL, '>': SOL, '^': SOL | SPK, v: SOL, '-': ONE, s: ONE | SAND, '~': LIQ | LTOP, w: LIQ, '|': VINE, ':': VINE };
const DEFAULT_LEGEND = { o: 'coin', 1: 'gem:0', 2: 'gem:1', 3: 'gem:2', k: 'checkpoint', E: 'goal', S: 'spring', F: 'fan', '+': 'secretzone', T: 'torch', C: 'crystal' };
const RISE_SWIM = new Set(['water', 'sea', 'swamp', 'choco', 'soda', 'ink', 'coolant', 'mirror', 'mercury']);
const DIRS8 = [[0, -1], [0.7071, -0.7071], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071]];
const DIRNAME = { u: 0, ur: 1, r: 2, dr: 3, d: 4, dl: 5, l: 6, ul: 7 };
const dir8 = (v, d) => (v in DIRNAME ? DIRNAME[v] : ((num(v, d) % 8) + 8) % 8);
const COLS = ['red', 'blue', 'green', 'yellow'];
const DEG = Math.PI / 180;
const num = (v, d) => (v === undefined || v === '' || !Number.isFinite(+v) ? d : +v);
const approach = (v, t, a) => (v < t ? Math.min(v + a, t) : Math.max(v - a, t));
// props/enemies that move Jamie in ways the checker does not simulate: named once, then ignored
const UNMODELLED = { gravzone: 1, windzone: 1, minecart: 1, sentinel: 1, crusher: 1 };
const WAIT = { plat: 60, ride: 90, rope: 40, aim: 96, auto: 16 }; // idle frames a route spends on each mechanism

// ======================= ROOM PREPARATION =======================
// One level -> rooms with typed-array tile flags, entity tables and the BFS node space.
function prepare(def, broken, armed) {
  const L = { rooms: {}, list: [], ents: [], locks: 0, keys: 0, rise: false, pickups: [], trigs: [], needs: 0 };
  let base = 0;
  for (const [name, r] of Object.entries(def.rooms)) {
    const rows = r.map, h = rows.length, w = Math.max(...rows.map((s) => s.length));
    const legend = Object.assign({}, def.legend || {}, r.legend || {});
    const liq = (r.rise && r.rise.liquid) || r.liquid || '';
    let swim = r.swim; if (swim === undefined && r.rise && RISE_SWIM.has(liq)) swim = true;
    const grav = +r.gravity || 1;
    const R = {
      name, w, h, base, legend, rows, def: r, swim: !!swim && liq !== 'lava' && liq !== 'acid', grav, maxF: Math.ceil(240 / Math.min(1, grav)),
      F: new Uint32Array(w * h), SV: new Float32Array(w * h), FV: new Uint8Array(w * h), GK: new Float32Array(w * h).fill(grav),
      SBC: new Uint8Array(w * h), LID: new Uint8Array(w * h), GRP: new Int32Array(w * h).fill(-1), WT: new Uint16Array(w * h), BD: new Int8Array(w * h),
      NEED: new Uint32Array(w * h), AF: new Uint32Array(w * h), post: [], gates: [], openers: [], rings: [], soils: [],
      groups: [], marks: [], doors: [], ropes: [], barrels: [], bumpers: [], teles: new Map(), acts: new Map(), hints: r.reachHints || [], rise: r.rise || null,
    };
    if (R.rise) L.rise = true;
    L.rooms[name] = R; L.list.push(R); base += w * h;
    const cellCh = (x, y) => rows[y][x] || '.';
    const dl = [], hid = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = cellCh(x, y), i = y * w + x;
      if (legend[c]) { addSpec(L, R, x, y, legend[c]); continue; }
      let f = TILE[c] || 0;
      if (c === 'f' && STRICT) f = SOL;
      if (BREAKABLE && (c === 'x' || c === 'b')) f = 0;
      if ((f & LIQ) && R.swim) f |= SWIM;
      R.F[i] |= f;
      if (c === 'D') dl.push({ x, y });
      if (c === 'h' || c === '!' || c === '$') hid.push({ x, y, c });
      if (DEFAULT_LEGEND[c] && c !== 'o' && c !== 'T' && c !== 'C') addSpec(L, R, x, y, DEFAULT_LEGEND[c]);
      if (c === '@') R.start = { x, y };
    }
    dl.sort((a, b) => a.x - b.x || a.y - b.y);
    (r.doors || []).forEach((d, i) => { if (dl[i]) Object.assign(dl[i], d); });
    R.doors = dl;
    // items hidden in blocks / placed: vines grow above their block, abilities can be picked up
    hid.sort((a, b) => a.x - b.x || a.y - b.y);
    hid.forEach((hc, i) => {
      const item = r.items && r.items[i];
      if (!item) return;
      if (item === 'vine' && hc.c !== '$' && !(STRICT && hc.c === 'h')) for (let y = hc.y - 1; y >= 0 && !(R.F[y * w + hc.x] & SOL); y--) R.F[y * w + hc.x] |= VINE;
      if (P[item] && PICK && !(STRICT && hc.c === 'h')) L.pickups.push({ R, x: hc.x, y: hc.y, item, bump: hc.c !== '$' });
    });
    for (const fn of R.post) fn(); // tiles written by locks (rock, walls, currents) replace the map's
    // gates open while an opener of theirs (same id, same room) has its ability in hand; shut, a gate is a
    // solid entity (no blink across it, no seed on it); open, it is the map's own cell again
    for (const g of R.gates) {
      let need = 0; for (const o of R.openers) if (o.id === g.id) need |= P[o.need];
      if (!need) warnOnce('gate:' + R.name + g.id, `gate '${g.id}' in room ${R.name} has no opener: it stays shut`);
      L.needs |= need;
      if (g.lift) { if (need) for (let q = 0; q < g.w; q++) addAct(R, g.x + q, g.y - 1, { lift: g.h, need }); continue; }
      for (let j = 0; j < g.h && g.y - j >= 0; j++) { const c = (g.y - j) * w + g.x; R.AF[c] = R.F[c]; R.F[c] |= SOL | ENT | LKC | (need ? ABL : 0); R.NEED[c] = need; }
    }
    // blocks that change the room once bumped: bridges, ladders, bombs (chains), balloon rides
    const mine = L.trigs.filter((t) => t.R === R);
    for (const t of mine) t.armed = t.armed || armed.has(t.key);
    for (let more = true; more;) { more = false; for (const t of mine) if (t.armed && t.kind === 'bombblock') for (const u of mine) if (!u.armed && u.kind === 'bombblock' && Math.abs(u.x - t.x) <= 1 && Math.abs(u.y - t.y) <= 1) { u.armed = true; more = true; } }
    for (const t of mine) {
      for (let k = 2; k <= 5; k++) { if (t.y + k - 1 >= h || (R.F[(t.y + k - 1) * w + t.x] & SOL)) break; addAct(R, t.x, t.y + k, { trig: t }); } // head bonk
      addAct(R, t.x, t.y - 1, { trig: t, need: POUND }); // pound from above
      for (const d of [-1, 1]) addAct(R, t.x + d, t.y, { trig: t, need: SIDEHIT }); // hammer, dash, drill, bomb or a shot from beside
      if (!t.armed || t.ent) continue;
      armed.add(t.key);
      if (t.kind === 'bombblock') { R.F[t.y * w + t.x] = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = t.x + dx, yy = t.y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && (R.F[yy * w + xx] & (BRK | CRK))) R.F[yy * w + xx] = ONE; } }
      else if (t.dir === 'u') { for (let k = 1; k <= t.len && t.y - k >= 0 && !R.F[(t.y - k) * w + t.x]; k++) R.F[(t.y - k) * w + t.x] |= VINE; }
      else for (let k = 1; k <= t.len; k++) { const xx = t.x + (t.dir === 'l' ? -k : k); if (xx < 0 || xx >= w || (R.F[t.y * w + xx] & SOL)) break; R.F[t.y * w + xx] |= PLAT; }
    }
    for (const c of broken) if (c >= R.base && c < R.base + w * h) R.F[c - R.base] = ONE; // a broken tile: open, or still a floor for a player who left it
    R.ablMask = 0; for (let i = 0; i < w * h; i++) if (R.F[i] & ABL) R.ablMask |= R.NEED[i];
    // gravity / low-gravity zones scale each cell
    for (let i = 0; i < w * h; i++) if (R.GK[i] !== grav) { R.F[i] |= LOWG; R.lowg = true; }
    R.props = R.barrels.length + R.ropes.length + R.bumpers.length > 0;
    R.swMask = 0; R.lockMask = 0;
    for (let i = 0; i < w * h; i++) { if (R.F[i] & SB) R.swMask |= 1 << (R.SBC[i] & 7); if (R.F[i] & LOCK) R.lockMask |= 1 << R.LID[i]; }
  }
  // only abilities that move Jamie or open one of this level's locks are worth a BFS state
  L.pickups = L.pickups.filter((pk) => P[pk.item] & (MOVEM | L.needs));
  // tele pairs, pickups as BFS actions
  for (const R of L.list) for (const list of R.teles.values()) if (list.length > 1) list.forEach((t, i) => addAct(R, t.x, t.y, { tele: list[(i + 1) % list.length] }));
  for (const pk of L.pickups) {
    const { R } = pk;
    pk.key = R.name + ':' + pk.x + ',' + pk.y;
    if (pk.bump) {
      pk.armed = armed.has(pk.key);
      for (let dx = -1; dx <= 1; dx++) addAct(R, pk.x + dx, pk.y - 1, { pick: pk });
      for (let k = 2; k <= 5; k++) { if (pk.y + k - 1 >= R.h || (R.F[(pk.y + k - 1) * R.w + pk.x] & SOL)) break; addAct(R, pk.x, pk.y + k, { bump: pk }); }
    }
    else { pk.armed = true; for (let dx = -1; dx <= 1; dx++) for (let dy = 0; dy <= 1; dy++) addAct(R, pk.x + dx, pk.y + dy, { pick: pk }); }
  }
  L.cells = base; L.ENTBASE = base; L.NODES = (base + L.ents.length) * NK;
  L.roomOf = new Uint8Array(base);
  L.list.forEach((R, k) => L.roomOf.fill(k, R.base, R.base + R.w * R.h));
  return L;
}
function addAct(R, x, y, a) {
  if (x < 0 || y < 0 || x >= R.w || y >= R.h) return;
  const i = y * R.w + x; let l = R.acts.get(i); if (!l) R.acts.set(i, (l = [])); l.push(a);
}
function setF(R, x, y, f) { if (x >= 0 && y >= 0 && x < R.w && y < R.h) R.F[y * R.w + x] |= f; }
function platCells(R, cells, landable, wait) {
  const g = R.groups.length, list = [];
  for (const [x, y] of cells) {
    if (x < 0 || y < 0 || x >= R.w || y >= R.h) continue;
    const i = y * R.w + x;
    if (landable) R.F[i] |= PLAT;
    if (R.GRP[i] < 0) R.GRP[i] = g;
    if (wait) R.WT[i] = Math.max(R.WT[i], wait);
    list.push(i);
  }
  R.groups.push(list);
}
function spanCells(px0, px1, row) { const out = []; for (let x = Math.floor(px0 / TS); x <= Math.floor((px1 - 0.01) / TS); x++) out.push([x, row]); return out; }
function addSpec(L, R, x, y, spec) {
  const [k, ...a] = String(spec).split(':');
  const i = y * R.w + x, px = x * TS, py = y * TS;
  switch (k) {
    case 'coin': case 'torch': case 'crystal': case 'redring': case 'redcoin': case 'lamp': case 'lightswitch': case 'signpost': case 'darkzone':
    case 'pswitch': case 'laser': case 'pendulum': case 'waterfall': return;
    case 'gem': R.marks.push({ x, y, label: 'gem' + ((+a[0] || 0) + 1) }); return;
    case 'checkpoint': case 'cpflag': R.marks.push({ x, y, label: 'checkpoint' }); return;
    case 'goal': R.marks.push({ x, y, label: 'GOAL', goal: true }); return;
    case 'secretzone': R.marks.push({ x, y, label: 'secret' }); return;
    case 'boss': R.marks.push({ x, y, label: spec, boss: true }); return;
    case 'item': case 'chest':
      if (PICK && P[a[0]]) L.pickups.push({ R, x, y, item: a[0], bump: false });
      return;
    case 'spring': R.F[i] |= SPR; R.SV[i] = 10.6; return;
    case 'bounce': { const wT = +a[0] || 3; for (let j = 0; j < wT; j++) { const xx = x - Math.floor((wT - 1) / 2) + j; setF(R, xx, y, SPR); if (xx >= 0 && xx < R.w) R.SV[y * R.w + xx] = 9.6; } return; }
    case 'fan': R.F[i] |= FAN | PLAT; R.FV[i] = +a[0] || 7; return;
    case 'beam': R.F[i] |= FAN; R.FV[i] = +a[0] || 6; return;
    case 'geyser': if (!NOGEYSER) { R.F[i] |= SPR; R.SV[i] = 8.5; R.WT[i] = Math.round((+a[1] || 180) / 2); } return;
    case 'devil': { const rg = +a[0] || 4; for (let j = -Math.ceil(rg / 2); j <= Math.ceil(rg / 2); j++) { const xx = x + j; setF(R, xx, y, SPR); if (xx >= 0 && xx < R.w) R.SV[y * R.w + xx] = 9; } return; }
    case 'cannon': R.F[i] |= PLAT; return;
    case 'thud': { const c = []; for (let yy = y; yy < R.h && !(R.F[Math.min(R.h - 1, yy + 2) * R.w + x] & SOL) && yy + 2 < R.h; yy++) c.push([x, yy], [x + 1, yy]); platCells(R, c, true, WAIT.plat); return; }
    case 'plat': {
      const mode = a[0], rg = +a[1] || 3, wT = +a[2] || 3, c = [];
      if (mode === 'h') for (let j = 0; j < rg + wT; j++) c.push([x + j, y]);
      else if (mode === 'v') { for (let j = 0; j <= rg; j++) for (let q = 0; q < wT; q++) c.push([x + q, y - j]); }
      else if (mode === 'c') { const r2 = Math.ceil(rg / 2); for (let j = -r2; j <= r2; j++) for (let q = -r2; q < wT + r2; q++) c.push([x + q, y + j]); }
      else for (let q = 0; q < wT; q++) c.push([x + q, y]);
      // a moving platform swings on a sine of (speed * 0.02) rad/frame: waiting for it is half a cycle
      platCells(R, c, true, mode === 'h' || mode === 'v' || mode === 'c' ? Math.round(Math.PI / ((+a[3] || 1) * 0.02)) : 0); return;
    }
    case 'donut': { const n = Math.max(1, num(a[0], 1)), c = []; for (let q = 0; q < n; q++) c.push([x + q, y]); platCells(R, c, true, 0); return; }
    case 'lift': { // rests at the top; sinks while ridden, rises empty: land at the top, ride down
      const wT = num(a[1], 3), rg = Math.round(num(a[0], 4)); platCells(R, spanCells(px + 8 - wT * 8, px + 8 + wT * 8, y), true, 0);
      const c = []; for (let j = 0; j <= rg; j++) c.push(...spanCells(px + 8 - wT * 8, px + 8 + wT * 8, y + j));
      platCells(R, c, false, rg * TS); return;
    }
    case 'scale': { // two pans gap apart; each sinks under Jamie
      const wT = num(a[2], 2), gap = num(a[0], 5) * TS, rg = Math.round(num(a[1], 3));
      for (const ox of [0, gap]) {
        platCells(R, spanCells(px + 8 - wT * 8 + ox, px + 8 + wT * 8 + ox, y), true, 0);
        const c = []; for (let j = 0; j <= rg; j++) c.push(...spanCells(px + 8 - wT * 8 + ox, px + 8 + wT * 8 + ox, y + j));
        platCells(R, c, false, WAIT.ride);
      }
      return;
    }
    case 'swingplat': {
      const wT = num(a[3], 3), len = num(a[0], 5) * TS, amp = num(a[1], 45) * DEG, c = [];
      for (let s = -4; s <= 4; s++) { const an = amp * s / 4, cx = px + 8 + Math.sin(an) * len, top = py + Math.cos(an) * len; c.push(...spanCells(cx - wT * 8, cx + wT * 8, Math.floor(top / TS))); }
      platCells(R, c, true, WAIT.ride); return;
    }
    case 'tplat': {
      const wT = num(a[1], 3), pts = [[px + 8, py]]; let qx = px + 8, qy = py; const re = /([udlr])(\d+(?:\.\d+)?)/g; let m;
      while ((m = re.exec(a[0] || 'r4'))) { const n = +m[2] * TS; if (m[1] === 'r') qx += n; else if (m[1] === 'l') qx -= n; else if (m[1] === 'u') qy -= n; else qy += n; pts.push([qx, qy]); }
      const c = [];
      for (let j = 0; j < pts.length - 1; j++) { const [ax, ay] = pts[j], [bx, by] = pts[j + 1], n = Math.max(1, Math.round((Math.abs(bx - ax) + Math.abs(by - ay)) / 8)); for (let q = 0; q <= n; q++) { const cx = ax + (bx - ax) * q / n, cy = ay + (by - ay) * q / n; c.push(...spanCells(cx - wT * 8, cx + wT * 8, Math.floor(cy / TS))); } }
      if (a[3] === 'wait') { platCells(R, spanCells(px + 8 - wT * 8, px + 8 + wT * 8, y), true, 0); platCells(R, c, false, WAIT.ride); } else platCells(R, c, true, WAIT.ride);
      return;
    }
    case 'seesaw': { const hl = Math.max(2, num(a[0], 6)) * 8; platCells(R, spanCells(px + 8 - hl, px + 8 + hl, y), true, 0); return; }
    case 'bubblespawner': { const rise = Math.round(num(a[1], 8)), c = []; for (let j = 1; j <= rise; j++) c.push([x, y - j]); platCells(R, c, true, Math.round(Math.max(30, num(a[0], 150)) / 2)); return; }
    case 'turtle': case 'ducky': case 'shellback': { // ride-on swimmers: a floor along their stretch of surface
      if (a.includes('v')) { warnOnce('vshell', "vertical 'shellback:v' is not modelled"); return; }
      let ly = y; while (ly < R.h && !(R.F[ly * R.w + x] & LTOP) && !(TILE[R.rows[ly][x]] & LTOP)) ly++;
      if (ly >= R.h) return;
      const isTop = (xx) => xx >= 0 && xx < R.w && (TILE[R.rows[ly][xx] || '.'] & LTOP);
      let x0 = x, x1 = x; while (isTop(x0 - 1)) x0--; while (isTop(x1 + 1)) x1++;
      const rg = Math.round(num(a[0], k === 'shellback' ? 5 : 0));
      if (rg > 0) { x0 = Math.max(x0, k === 'shellback' ? x : x - rg); x1 = Math.min(x1, x + rg); }
      const c = []; for (let xx = x0; xx <= x1; xx++) c.push([xx, ly]);
      platCells(R, c, true, WAIT.ride); return;
    }
    case 'note': R.F[i] |= SOL | NOTE | SPR | ENT; R.SV[i] = 8.1; return;
    case 'crate': case 'tnt': case 'cartstop': R.F[i] |= SOL | ENT; return;
    case 'firebar': case 'spikeball': R.F[i] |= SOL | NOST | ENT; return;
    case 'switch': R.F[i] |= SOL | ENT; { const c = Math.max(0, COLS.indexOf(a[0])); for (let dy = -1; dy <= 5; dy++) if (dy) addAct(R, x, y + dy, { sw: 1 << c }); } return;
    case 'sblock': R.F[i] |= SB | ENT; R.SBC[i] = Math.max(0, COLS.indexOf(a[0])) | (a[1] !== 'off' ? 8 : 0); return;
    case 'key': { const b = 1 << (L.keys++ & 7); for (let dx = -1; dx <= 1; dx++) for (let dy = 0; dy <= 1; dy++) addAct(R, x + dx, y + dy, { key: b }); return; }
    case 'lock': {
      const n = Math.max(1, num(a[0], 2)), id = L.locks++ & 7;
      for (let j = 0; j < n; j++) { setF(R, x, y + j, LOCK | ENT); if (y + j < R.h) R.LID[(y + j) * R.w + x] = id; }
      for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= n; dy++) addAct(R, x + dx, y + dy, { lock: 1 << id });
      return;
    }
    case 'boostpad': R.F[i] |= BOOST; R.BD[i] = a[0] === 'l' || a[0] === '-1' ? -1 : 1; return;
    case 'tele': { const id = a[0] || '0'; if (!R.teles.has(id)) R.teles.set(id, []); R.teles.get(id).push({ x, y }); return; }
    case 'lowg': { const k2 = Math.min(100, Math.max(10, num(a[2], 55))) / 100; for (let yy = y; yy < y + num(a[1], 6) && yy < R.h; yy++) for (let xx = x; xx < x + num(a[0], 8) && xx < R.w; xx++) R.GK[yy * R.w + xx] = R.grav * k2; return; }
    case 'rope': {
      const len = num(a[0], 5) * TS;
      L.ents.push({ type: 'rope', R, id: L.ents.length, wait: WAIT.rope, ax: px + 8, ay: py, len, amp: num(a[1], 50) * DEG, om: 0.042 * Math.sqrt(80 / len), smin: Math.min(20, len * 0.3) });
      R.ropes.push(L.ents[L.ents.length - 1]); return;
    }
    case 'barrel': {
      const d0 = dir8(a[0], 0), mode = a[1] === 'auto' || a[1] === 'aim' ? a[1] : 'hold', d1 = a[3] !== undefined && a[3] !== '' ? dir8(a[3], 0) : -1;
      let dirs = [d0];
      if (mode === 'aim') {
        if (d1 < 0) dirs = [0, 1, 2, 3, 4, 5, 6, 7];
        else { const cw = (d1 - d0 + 8) % 8, span = cw <= 4 ? cw : cw - 8; dirs = []; for (let j = 0; j <= Math.abs(span); j++) dirs.push((d0 + j * Math.sign(span) + 8) % 8); }
      }
      const b = { type: 'barrel', R, id: L.ents.length, bx: px + 8, by: py + 8, dirs, dist: num(a[2], 6) * TS, wait: mode === 'aim' ? WAIT.aim : mode === 'auto' ? WAIT.auto : 0 };
      L.ents.push(b); R.barrels.push(b); return;
    }
    case 'bumper': R.bumpers.push({ cx: px + 8, cy: py + 8, pow: num(a[0], 6.2) }); return;
    // ---- blocks (src/blocks.js): all solid 16x16; bridge, bomb and balloon change routes once hit
    case 'bridgeblock': case 'bombblock': case 'balloonblock': {
      const d = String(a[0] || 'r').toLowerCase();
      R.F[i] |= SOL | ENT;
      L.trigs.push({ R, x, y, kind: k, key: 'T' + R.name + ':' + x + ',' + y, dir: d === 'l' || d === 'u' ? d : 'r', len: Math.max(1, Math.round(num(a[1], 6))), ent: k === 'balloonblock', armed: false });
      return;
    }
    case 'liftblock': R.F[i] |= SOL | ENT; addAct(R, x, y - 1, { lift: Math.max(1, Math.round(num(a[0], 4))), need: POUND }); return; // a pound on top rides it up
    case 'frostblock': warnOnce('frost', "'frostblock' is a plain solid block here (its ice-cube stepping stones are not modelled)"); R.F[i] |= SOL | ENT; return;
    case 'clockblock': case 'slotblock': case 'quakeblock': case 'magnetblock': case 'heartblock': case 'seerblock': case 'pinatablock': case 'domino': case 'discoblock':
      R.F[i] |= SOL | ENT; return;
    // ---- ability locks (src/locks.js): solid or a hazard until the ability is in hand
    case 'bigrock': case 'bombwall': case 'glasswall': { // tall ones rise from the spawn tile
      const big = k === 'bigrock', wT = Math.max(1, num(big ? a[0] : a[1], big ? 3 : 1)), hT = Math.max(1, num(big ? a[1] : a[0], 3));
      const fl = SOL | LKC | (big ? ROCK : k === 'bombwall' ? BWALL : GLASS);
      R.post.push(() => { for (let j = 0; j < hT && y - j >= 0; j++) for (let q = 0; q < wT && x + q < R.w; q++) R.F[(y - j) * R.w + x + q] = fl; });
      return;
    }
    case 'peg': R.F[i] |= SOL | PEG | ENT | LKC; return;
    case 'lasergrid': { // beams hurt unless cloaked; cloaked or not, blink never crosses it and a seed dies on it
      const hT = Math.max(2, num(a[0], 3)); L.needs |= P.cloak;
      R.post.push(() => { for (let j = 0; j < hT && y - j >= 0; j++) { const c = (y - j) * R.w + x; R.AF[c] = R.F[c] | LASER | LKC; R.F[c] |= SOL | NOST | ABL | LASER | LKC; R.NEED[c] = P.cloak; } });
      return;
    }
    case 'current': { // a fast stream: no swimming in it, surfing rides it
      const wT = Math.max(2, num(a[0], 12)), d = Math.max(1, num(a[2], 2));
      R.post.push(() => { for (let q = 0; q < wT && x + q < R.w; q++) for (let j = 0; j < d && y + j < R.h; j++) R.F[(y + j) * R.w + x + q] = j ? LIQ : LIQ | LTOP; });
      return;
    }
    case 'soil': R.soils.push({ x, y }); return;
    case 'hookring': { const e = { type: 'ring', R, id: L.ents.length, rx: px + 8, ry: py + 11, wait: 0 }; L.ents.push(e); R.rings.push(e); return; }
    case 'conduit': R.F[i] |= SOL | ENT | LKC; R.openers.push({ id: a[0] || 'a', need: OPENERS[k] }); return;
    case 'pinwheel': case 'plate': case 'birdslot': case 'cornerswitch': R.openers.push({ id: a[0] || 'a', need: OPENERS[k] }); return;
    case 'gate': { // gate:id:h:u|d|lift:w
      const mode = a[2] === 'd' || a[2] === 'lift' ? a[2] : 'u', hT = Math.max(1, num(a[1], 3));
      if (mode !== 'lift') { R.gates.push({ id: a[0] || 'a', x, y, h: hT }); return; }
      const wT = Math.max(1, num(a[3], 3));
      for (let q = 0; q < wT; q++) setF(R, x + q, y, PLAT);
      R.gates.push({ id: a[0] || 'a', x, y, h: hT, w: wT, lift: true }); return;
    }
    default:
      if (UNMODELLED[k]) { warnOnce('u:' + k, `'${k}' is not simulated (routes through it need reachHints)`); return; }
      if (!KNOWN.has(k)) warnOnce('k:' + k, `unknown spawn kind '${k}' (ignored)`);
  }
}

// ======================= COLLISION =======================
const NK = 5, STAND = 0, VIN = 1, WALLL = 2, WALLR = 3, CLOUD = 4;
let CR = null, PWM = 0, TINY = false, SURF = false, PW = 10, PH = 22, CSW = 0, CLK = 0, DYN = false; // DYN: a state-dependent cell was read
function cf(R, tx, ty) {
  if (tx < 0 || tx >= R.w) return ty >= R.h ? 0 : SOL;
  if (ty < 0 || ty >= R.h) return 0;
  const i = ty * R.w + tx; let f = R.F[i];
  if (!(f & (ABL | SB | LOCK))) return f;
  DYN = true;
  if ((f & ABL) && (PWM & R.NEED[i])) f = R.AF[i];
  if ((f & SB) && ((CSW >> (R.SBC[i] & 7)) & 1) !== (R.SBC[i] >> 3)) f |= SOL;
  if ((f & LOCK) && !((CLK >> R.LID[i]) & 1)) f |= SOL;
  return f;
}
const solid = (R, tx, ty) => (cf(R, tx, ty) & SOL) !== 0;
function boxSolid(R, x, y, w, h) {
  for (let ty = Math.floor(y / TS); ty <= Math.floor((y + h - 0.01) / TS); ty++) for (let tx = Math.floor(x / TS); tx <= Math.floor((x + w - 0.01) / TS); tx++) if (solid(R, tx, ty)) return true;
  return false;
}
function standable(R, x, y) {
  const h = cf(R, x, y); if (h & SOL) return false;
  if (!TINY && solid(R, x, y - 1)) return false;
  const f = cf(R, x, y + 1);
  if (f & SPK) return (PWM & P.pogo) !== 0;
  if (f & NOST) return false;
  return (f & (SOL | ONE | PLAT | SPR)) !== 0 || (h & SPR) !== 0 || (SURF && (f & LTOP) !== 0);
}

// ======================= BFS STATE =======================
let LV, STATES, SMAP, Q, CSID = 0, CWAIT = 0, CUR = -1, TRACK = false;
function stateId(p0, p1, sw, keys, locks) {
  const k = p0 + ',' + p1 + ',' + sw + ',' + keys + ',' + locks;
  let id = SMAP.get(k);
  if (id === undefined) {
    id = STATES.length; SMAP.set(k, id);
    STATES.push({ p0, p1, sw, keys, locks, mask: pmask(p0) | pmask(p1), seen: new Uint8Array(LV.NODES), par: TRACK ? new Float64Array(LV.NODES).fill(-1) : null, wt: TRACK ? new Uint16Array(LV.NODES) : null });
  }
  return id;
}
function setState(sid) {
  const s = STATES[sid];
  CSID = sid; PWM = s.mask; TINY = (PWM & P.tiny) !== 0; SURF = (PWM & P.surf) !== 0; PW = TINY ? 6 : 10; PH = TINY ? 11 : 22; CSW = s.sw; CLK = s.locks;
}
function pushNode(sid, node, wait) {
  if (REC && sid === CSID) REC.push(node, wait || 0);
  const st = STATES[sid]; if (st.seen[node]) return;
  st.seen[node] = 1;
  if (st.par) { st.par[node] = CUR; st.wt[node] = Math.min(65535, wait || 0); }
  Q.push(sid * LV.NODES + node);
}
function emit(kind, tx, ty, R = CR) {
  if (tx < 0 || ty < 0 || tx >= R.w || ty >= R.h) return;
  if (kind === STAND && !standable(R, tx, ty)) return;
  const i = ty * R.w + tx;
  pushNode(CSID, (R.base + i) * NK + kind, CWAIT + (kind === STAND ? R.WT[Math.min(R.h - 1, ty + 1) * R.w + tx] : 0));
}
const emitEnt = (e) => pushNode(CSID, (LV.ENTBASE + e.id) * NK, CWAIT + (e.wait || 0));

// ======================= FLIGHT SIMULATION =======================
// One flight with fixed inputs: dir (held from frame `lock`), jump held for `hold` frames (and again
// during [rh0, rh1)), optional dash/drill motion. Lands -> STAND node; grabs a vine / swims -> VIN;
// clings with gecko -> WALL; caught by a barrel or rope -> that entity. Abilities in `acts` branch off
// child flights at three moments (early, apex, falling).
function sim(R, s) {
  let x = s.x, y = s.y, vx = s.vx, vy = s.vy, jh = s.jh, used = s.used || 0, lock = s.lock || 0;
  let flN = s.flN || 0, flV = s.flV || 0, dashT = s.dashT || 0, drillT = s.drillT || 0, fuel = 120, bumpCool = 0, bumps = 0;
  const W = PW, H = PH, dir = s.dir, hold = s.hold, rh0 = s.rh0 || 0, rh1 = s.rh1 || 0, depth = s.depth || 0;
  const acts = depth < 2 ? (s.acts || 0) & PWM & AIRM : 0;
  let apex = vy >= 0 ? 0 : -1, wallDone = false, hitW = 0;
  const gmul = TINY ? 0.68 : 1;
  for (let f = 0; f < R.maxF; f++) {
    if (apex < 0 && vy >= 0) apex = f;
    const holding = f < hold || (f >= rh0 && f < rh1);
    if (!holding) jh = false;
    const d = f < lock ? 0 : dir;
    if (acts && dashT <= 0 && drillT <= 0 && (f === apex || (depth === 0 && (f === 4 || f === apex + 14))) && (acts & ~used)) branchAir(R, x, y, vx, vy, used, s.acts, depth, f === apex);
    // ---- horizontal ----
    if (dashT > 0) vx = s.dashDir * 5.2;
    else if (drillT > 0) vx = s.drillDir * 4.9;
    else {
      vx = d ? approach(vx, d * K.RUN, K.AIR) : approach(vx, 0, K.AIRDEC);
      if (flN > 0) {
        if (d === -Math.sign(flV) || Math.sign(vx) !== Math.sign(flV)) flN = 0;
        else { flN--; flV = approach(flV, Math.sign(flV) * K.RUN, 0.035); if (Math.abs(vx) < Math.abs(flV)) vx = flV; }
      }
    }
    // ---- vertical ----
    let g = (vy < 0 ? K.GUP : K.GDN) * gmul, maxFall = K.MAXF;
    if (R.lowg) { const ci = Math.min(R.h - 1, Math.max(0, Math.floor((y + H / 2) / TS))) * R.w + Math.min(R.w - 1, Math.max(0, Math.floor((x + W / 2) / TS))); g *= R.GK[ci]; if (R.F[ci] & LOWG) maxFall = 3.2; } else g *= R.grav;
    if (holding && Math.abs(vy) < 1) g *= 0.5;
    if (!holding && jh && vy < K.CUT) vy = K.CUT;
    if ((PWM & P.umbrella) && holding && vy > 0) { maxFall = 1.1; g *= 0.5; }
    if ((PWM & P.jetpack) && holding && !jh && fuel > 0 && vy > -1.2) { vy = Math.max(vy - 0.62, -3); fuel--; g = 0; }
    if ((PWM & P.gecko) && hitW && hitW === d && vy > 0) maxFall = 1.3;
    if (dashT > 0) { g = 0; vy = 0; if (--dashT === 0) vx = s.dashDir * K.RUN; }
    if (drillT > 0) { if (s.drillAir) { g = 0; vy = 0; } if (--drillT === 0) vx = Math.max(-K.RUN, Math.min(K.RUN, vx)); }
    vy = Math.min(vy + g, maxFall);
    // ---- move x ----
    x += vx; hitW = 0;
    const r0 = Math.floor(y / TS), r1 = Math.floor((y + H - 0.01) / TS);
    let wallTx = 0;
    if (vx > 0) { const tx = Math.floor((x + W - 0.01) / TS); for (let ty = r0; ty <= r1; ty++) if (solid(R, tx, ty)) { x = tx * TS - W; hitW = 1; wallTx = tx; break; } }
    else if (vx < 0) { const tx = Math.floor(x / TS); for (let ty = r0; ty <= r1; ty++) if (solid(R, tx, ty)) { x = (tx + 1) * TS; hitW = -1; wallTx = tx; break; } }
    if (hitW) {
      if (dashT > 0 && (cf(R, wallTx, r0) & CRK || cf(R, wallTx, r1) & CRK)) dashT = 0; // a dash ends on the cracked wall it breaks
      vx = 0;
      if ((PWM & P.gecko) && !wallDone && vy > 0 && hitW === d && !(cf(R, wallTx, r1) & SPK) && !((cf(R, wallTx, r0) | cf(R, wallTx, r1)) & LASER)) { // a laser grid zaps, it is no wall
        wallDone = true; emit(hitW > 0 ? WALLR : WALLL, Math.floor((x + W / 2) / TS), Math.floor((y + H - 0.01) / TS), R);
      }
    }
    // ---- move y ----
    const pb = y + H;
    y += vy;
    const lx = Math.floor(x / TS), rx = Math.floor((x + W - 0.01) / TS);
    if (vy >= 0) {
      const ty = Math.floor((y + H - 0.01) / TS);
      for (let tx = lx; tx <= rx; tx++) {
        const fl = cf(R, tx, ty);
        if (SURF && (fl & LTOP) && !(fl & SOL) && pb <= ty * TS + 4.5) { emit(STAND, Math.floor((x + W / 2) / TS), ty - 1, R); return; }
        if ((fl & SOL) || ((fl & (ONE | PLAT)) && pb <= ty * TS + 0.5) || ((fl & SPR) && pb <= ty * TS + 8.5)) {
          y = ty * TS - H;
          const cx = Math.floor((x + W / 2) / TS);
          if ((cf(R, cx, ty) & SPK) && !(PWM & P.pogo)) return;
          if (standable(R, cx, ty - 1)) emit(STAND, cx, ty - 1, R); else emit(STAND, tx, ty - 1, R);
          return;
        }
      }
    } else {
      const ty = Math.floor(y / TS);
      for (let tx = lx; tx <= rx; tx++) if (solid(R, tx, ty)) { y = (ty + 1) * TS; vy = 0; break; }
    }
    // ---- liquids, pits, vines ----
    const mx = Math.floor((x + W / 2) / TS), my = Math.floor((y + H - 4) / TS);
    const fm = cf(R, mx, my);
    if (fm & LIQ) { if (fm & SWIM) emit(VIN, mx, my, R); return; }
    if (y > R.h * TS + 24) return;
    if (!TINY) { const vyc = Math.floor((y + 8) / TS); if (cf(R, mx, vyc) & VINE) { emit(VIN, mx, vyc, R); return; } }
    // ---- props that catch or bounce Jamie ----
    if (!R.props) continue;
    for (const b of R.barrels) if (x + W > b.bx - 9 && x < b.bx + 9 && y + H > b.by - 9 && y < b.by + 9) { emitEnt(b); return; }
    if (vy > -5) for (const rp of R.ropes) {
      const dx = x + W / 2 - rp.ax, dy = y + 6 - rp.ay;
      if (dy <= 0) continue;
      const dd = Math.hypot(dx, dy);
      if (dd >= rp.smin && dd <= rp.len + 2 && Math.abs(Math.atan2(dx, dy)) <= rp.amp) { emitEnt(rp); return; }
    }
    if (bumpCool > 0) bumpCool--;
    else for (const bp of R.bumpers) {
      const nx0 = Math.max(x, Math.min(bp.cx, x + W)), ny0 = Math.max(y, Math.min(bp.cy, y + H));
      if (Math.hypot(nx0 - bp.cx, ny0 - bp.cy) >= 10) continue;
      let nx = x + W / 2 - bp.cx, ny = y + H / 2 - bp.cy; const dd = Math.hypot(nx, ny) || 1; nx /= dd; ny /= dd;
      vx = nx * bp.pow; vy = ny * bp.pow - 1; jh = false; lock = f + 10; used &= ~(P.rocket | P.dash);
      if (Math.abs(vx) > K.RUN) { flN = 24; flV = vx; } else flN = 0;
      bumpCool = 8; if (++bumps > 8) return;
      break;
    }
  }
}
// child flights for the air abilities Jamie holds (each used once per flight chain)
function branchAir(R, x, y, vx, vy, used, acts, depth, atApex) {
  const a = acts & PWM & AIRM & ~used, nd = depth + 1, W = PW, H = PH;
  const kid = (o) => sim(R, Object.assign({ x, y, vx, vy, hold: 0, jh: false, used, acts, depth: nd }, o));
  if (a & P.rocket) for (const d of [-1, 0, 1]) for (const hold of depth ? [999] : [999, 6]) kid({ vy: -5.7, dir: d, hold, jh: true, used: used | P.rocket });
  if (a & P.jetpack) for (const d of [-1, 0, 1]) for (const n of depth ? [400] : [45, 400]) kid({ dir: d, rh0: 1, rh1: n, used: used | P.jetpack });
  if ((a & P.umbrella) && vy >= 0) for (const d of [-1, 0, 1]) kid({ dir: d, rh0: 0, rh1: 9999, used: used | P.umbrella });
  if ((a & P.cloud) && atApex) { // a cloud under the feet: stand on it (the node's floor is the row below, a little low)
    const cx = Math.floor((x + W / 2) / TS), cy = Math.ceil((y + H + 2) / TS) - 1;
    if (!solid(R, cx, cy) && !solid(R, cx, cy - 1)) emit(CLOUD, cx, cy, R);
  }
  if (a & P.dash) for (const dd of [-1, 1]) for (const d of [dd, 0]) kid({ vy: 0, dir: d, dashT: 13, dashDir: dd, used: used | P.dash });
  if (a & P.drill) for (const dd of [-1, 1]) for (const d of [dd, 0]) kid({ vy: 0, dir: d, drillT: 13, drillDir: dd, drillAir: true, used: used | P.drill });
  if (a & P.blink) for (const dd of [-1, 1]) { const nx = blinkTo(R, x, y, dd); if (nx !== null) for (const d of [dd, 0]) kid({ x: nx, vx: dd * Math.max(Math.abs(vx), 1.6), vy: Math.min(vy, 0) * 0.5 - 0.6, dir: d, used: used | P.blink }); }
  if ((a & P.grapple) && atApex) for (const fc of [-1, 1]) for (const up of [false, true]) { if (up && fc < 0) continue; grapple(R, x, y, vx, vy, fc, up, false, used | P.grapple, acts, nd); }
  else if ((a & P.grapple) && R.rings.length) for (const fc of [-1, 1]) { const rg = ringFor(R, x, y, fc); if (rg) emitEnt(rg); }
}
// blink (src/abilities.js): the farthest free spot 8-64 px ahead. Tile walls on the way may be at most 2
// tiles thick; glass any thickness. Never across a solid entity (a shut gate, a peg, a conduit, a key lock,
// a block, a crate...), a standing cell of hard rock or a bomb wall, or a laser grid (even cloaked).
function blinkTo(R, x, y, dir) {
  const W = PW, H = PH, r0 = Math.floor(y / TS), r1 = Math.floor((y + H - 0.01) / TS);
  for (let d = 64; d >= 8; d -= 2) {
    const nx = x + dir * d;
    if (nx < 0 || nx > R.w * TS - W || boxSolid(R, nx, y, W, H)) continue;
    // the swept box (where Jamie is, where he lands and everything between) holds nothing blink can't cross
    const a0 = Math.floor(Math.min(x, nx) / TS), a1 = Math.floor((Math.max(x, nx) + W - 0.01) / TS);
    const c0 = Math.floor((dir > 0 ? x + W : nx + W) / TS), c1 = Math.floor((dir > 0 ? nx : x) / TS);
    let ok = true;
    for (let ty = r0; ty <= r1 && ok; ty++) {
      for (let tx = a0; tx <= a1; tx++) { const f = cf(R, tx, ty); if ((f & LASER) || ((f & SOL) && (f & NOBLINK))) { ok = false; break; } }
      let run = 0;
      for (let tx = c0; tx <= c1 && ok; tx++) { const f = cf(R, tx, ty); if ((f & SOL) && !(f & GLASS)) { if (++run > 2) ok = false; } else run = 0; }
    }
    if (ok) return nx;
  }
  return null;
}
// grapple: hook flies 45 degrees forward (or straight up) up to 124 px; Jamie reels in, then flings on
// past the hook or hangs from it and jumps off
function grapple(R, x, y, vx, vy, face, up, ground, used, acts, depth) {
  if (R.rings.length) { const rg = ringFor(R, x, y, face); if (rg) { emitEnt(rg); return; } }
  const W = PW, H = PH, hdx = up ? 0 : face * 0.7071, hdy = up ? -1 : -0.7071;
  let len = 0, hx = 0, hy = 0, hooked = false;
  for (let t = 0; t < 14 && !hooked; t++) {
    if (!ground) { vx *= 0.92; vy = Math.min(vy + 0.22, 5); x += vx; if (boxSolid(R, x, y, W, H)) x -= vx; y += vy; if (boxSolid(R, x, y, W, H)) { y -= vy; vy = 0; } }
    const ox = x + W / 2 + face * 4, oy = y + 4;
    for (let i = 0; i < 6; i++) {
      len += 2; hx = ox + hdx * len; hy = oy + hdy * len;
      const fl = cf(R, Math.floor(hx / TS), Math.floor(hy / TS));
      if ((fl & LASER) && (fl & SOL)) return; // the hook flies through a laser grid, but reeling in through it zaps Jamie
      if ((fl & (SOL | ONE)) && !(fl & SPK)) { hooked = true; break; }
      if (len >= 124 || hy < -8) return;
    }
  }
  if (!hooked) return;
  let spd = 2, stuck = 0;
  for (let t = 1; t <= 71; t++) {
    spd = Math.min(7.2, spd + 0.8);
    const dx = hx - (x + W / 2), dy = hy - (y + 4), d = Math.hypot(dx, dy) || 1;
    const bx = x, by = y; let wall = false, ceil = false;
    x += dx / d * spd; if (boxSolid(R, x, y, W, H)) { x = bx; wall = true; }
    y += dy / d * spd; if (boxSolid(R, x, y, W, H)) { if (dy < 0) ceil = true; y = by; }
    if (Math.hypot(x - bx, y - by) < 0.8) stuck++; else stuck = 0;
    if (d < 13 || stuck > 3 || t > 70) {
      const fvx = dx / d * spd * 0.8, fvy = Math.min(dy / d * spd * 0.85, -3.2);
      if (!ceil && !wall && stuck <= 3 && dy < -4) { sim(R, { x, y, vx: fvx, vy: fvy, dir: Math.sign(dx), hold: 0, jh: false, used, acts, depth }); sim(R, { x, y, vx: fvx, vy: fvy, dir: 0, hold: 0, jh: false, used, acts: 0, depth }); return; }
      // hang: jump off either way, or let go
      for (const fc of [-1, 1]) {
        sim(R, { x, y, vx: fc * 1.2, vy: -5.2, dir: fc, hold: 999, jh: true, used, acts, depth });
        sim(R, { x, y, vx: fc * 1.2, vy: -5.2, dir: 0, hold: 999, jh: true, used, acts: 0, depth });
        sim(R, { x, y, vx: 0, vy: 0, dir: fc, hold: 0, jh: false, used, acts: 0, depth });
      }
      return;
    }
  }
}

// ======================= NODE EXPANSION =======================
// Each node expands twice: MODE 0 flies every plain flight (no ability presses; cached per node and
// physics-changing powers, so states that differ only by an air ability share it), MODE 1 flies the
// few flights that branch into ability presses plus the abilities used from the ground.
let MODE = 0, REC = null;
const PHYS = P.tiny | P.surf | P.pogo | P.gecko | P.umbrella, GROUNDM = P.dash | P.drill | P.blink | P.grapple | P.seed;
function fly(R, o) { if (MODE === 0) { o.acts = 0; sim(R, o); } else if (o.acts && (PWM & AIRM)) sim(R, o); }
function jumpSet(R, x, y, py, v0s, extra) {
  // the flush-left and flush-right spots in the tile; standing or full-run take-offs (a mid offset
  // and a half-speed take-off were measured to add nothing on levels 1-40)
  for (const off of [0, 6]) for (const dir of [-1, 0, 1]) for (const [v0, jh, runOnly, vxs] of v0s) for (const vx0 of vxs || [0, 2.35]) for (const hold of jh ? [0, 8, 16, 999] : [0, 999]) {
    if (dir === 0 && vx0 > 0) continue;
    if (runOnly && vx0 < 2.35) continue;
    const air = off === (dir < 0 ? 0 : 6) && hold === 999 && vx0 === (dir ? Math.max(...(vxs || [2.35])) : 0) && !runOnly;
    fly(R, Object.assign({ x: x * TS + off, y: py, vx: dir * vx0, vy: -v0, dir, hold, jh, acts: air ? AIRM : 0 }, extra));
  }
}
function expandStand(R, x, y) {
  const i = y * R.w + x, below = Math.min(R.h - 1, y + 1) * R.w + x;
  const ff = cf(R, x, y + 1), hf = cf(R, x, y);
  const onSpike = (ff & SPK) !== 0, note = (ff & NOTE) !== 0;
  const spr = (ff & SPR) && y + 1 < R.h ? R.SV[below] : (hf & SPR) ? R.SV[i] : 0;
  const surfOff = SURF && (ff & LTOP) && !(ff & (SOL | ONE | PLAT)) ? 4 : 0;
  const py = (y + 1) * TS - PH + surfOff;
  // walk
  if (!onSpike && !note) for (const d of [-1, 1]) if (standable(R, x + d, y)) emit(STAND, x + d, y, R);
  // ride a moving platform anywhere along its path
  if (ff & PLAT || R.GRP[below] >= 0) {
    const g = y + 1 < R.h ? R.GRP[below] : -1;
    if (g >= 0) { CWAIT = R.WT[below]; for (const c of R.groups[g]) { const cx = c % R.w, cy = (c - cx) / R.w - 1; if (cy >= 0 && !solid(R, cx, cy) && (TINY || !solid(R, cx, cy - 1))) pushNode(CSID, (R.base + cy * R.w + cx) * NK + STAND, CWAIT); } CWAIT = 0; }
  }
  // fans and beams: ride up the column, then drift off its top
  const fanI = (ff & FAN) && y + 1 < R.h ? below : (hf & FAN) ? i : -1;
  if (fanI >= 0) {
    const n = R.FV[fanI]; let top = y;
    for (let k = 1; k <= n; k++) { if (solid(R, x, y - k) || solid(R, x, y - k - 1)) break; top = y - k; for (const d of [-1, 0, 1]) if (standable(R, x + d, y - k)) emit(STAND, x + d, y - k, R); }
    const lift = (PWM & P.umbrella) ? -3.2 : -1.2;
    for (const dir of [-1, 1]) for (const vx0 of [0, 1.2, 2.35]) for (const hold of [0, 999]) fly(R, { x: x * TS + 3, y: (top + 1) * TS - PH, vx: dir * vx0, vy: lift, dir, hold, jh: false, acts: hold ? AIRM : 0 });
  }
  // jumps
  let v0s;
  if (note) v0s = [[8.1, false], [5.0, false]];
  else if (onSpike) v0s = [[6.5, true]];
  else if (ff & SAND) v0s = [[3.9, true]];
  else {
    v0s = TINY ? [[5.0, true]] : [[K.JUMP, true], [K.JUMP + K.BONUS, true, true]];
    if (spr) v0s.unshift([spr, true]);
    if (PWM & P.pogo) v0s.push([7.4, true]);
  }
  CWAIT = spr && y + 1 < R.h ? R.WT[below] || R.WT[i] : 0;
  jumpSet(R, x, y, py, v0s);
  CWAIT = 0;
  // walk off edges, drop through one-way floors
  for (const dir of [-1, 1]) for (const vx0 of [0.6, 2.35]) fly(R, { x: x * TS + 3 + dir * 8, y: py, vx: dir * vx0, vy: 0, dir, hold: 0, jh: false, acts: vx0 > 1 ? AIRM : 0 });
  if ((ff & ONE) && !(ff & SOL)) fly(R, { x: x * TS + 3, y: py + 17, vx: 0, vy: 0.5, dir: 0, hold: 0, jh: false, acts: AIRM });
  // boost pads: a jump at speed from the pad or a few tiles past it
  if (hf & BOOST) {
    const bd = R.BD[i];
    for (const k of [0, 10, 20, 30]) {
      const sx = x * TS + 3 + bd * 4.7 * k; let ok = true;
      for (let tx = x; tx !== Math.floor((sx + PW / 2) / TS) + bd && ok; tx += bd) if (!standable(R, tx, y)) ok = false;
      if (!ok) break;
      for (const hold of [999, 8]) for (const d of [bd, 0]) fly(R, { x: sx, y: py, vx: bd * 4.7, vy: -(K.JUMP + K.BONUS), dir: d, hold, jh: true, flN: 34 - k, flV: bd * 4.7, acts: hold > 100 ? AIRM : 0 });
    }
  }
  // abilities used from the ground
  if (MODE === 0) return;
  if (PWM & P.dash) for (const dd of [-1, 1]) sim(R, { x: x * TS + 3, y: py, vx: dd * 5.2, vy: 0, dir: dd, hold: 0, jh: false, dashT: 13, dashDir: dd, used: P.dash, acts: AIRM, depth: 1 });
  if (PWM & P.drill) for (const dd of [-1, 1]) sim(R, { x: x * TS + 3, y: py, vx: dd * 4.9, vy: 0, dir: dd, hold: 0, jh: false, drillT: 20, drillDir: dd, used: 0, acts: AIRM, depth: 1 });
  if (PWM & P.blink) for (const dd of [-1, 1]) { const nx = blinkTo(R, x * TS + 3, py, dd); if (nx !== null) sim(R, { x: nx, y: py, vx: dd * 1.6, vy: 0, dir: dd, hold: 0, jh: false, acts: AIRM, depth: 1 }); }
  if (PWM & P.grapple) for (const fc of [-1, 1]) for (const up of [false, true]) grapple(R, x * TS + 3, py, 0, 0, fc, up, true, P.grapple, AIRM, 1);
  if ((PWM & P.seed) && !TINY) {
    // a beanstalk at the feet: the seed takes root only on a solid TILE or a one-way floor (on an entity,
    // a platform, spikes, liquid or a lock it fizzles) in an empty cell
    if (plantable(ff) && !(hf & (SOL | ONE | LIQ | SPR | FAN))) for (let k = 0; k <= 4; k++) { const f = cf(R, x, y - k); if (f & ~VINE) break; seedJump(R, x, y - k); }
    // soil: a 10-tile stalk where a thrown seed lands on the patch (walls, gates and locks on the way stop it)
    for (const so of R.soils) if (Math.abs(so.x - x) <= 6 && so.y - y >= -3 && so.y - y <= 6 && seedToSoil(R, x, py, so)) for (let k = 0; k < 10 && !solid(R, so.x, so.y - k); k++) emit(VIN, so.x, so.y - k, R);
  }
}
const plantable = (ff) => ((ff & SOL) !== 0 && !(ff & (ENT | GLASS | ROCK | BWALL | LASER | SPK))) || ((ff & ONE) !== 0 && !(ff & (SOL | SAND)));
function seedJump(R, x, y) { for (const d of [-1, 0, 1]) for (const hold of [999, 8]) sim(R, { x: x * TS + 3, y: (y + 1) * TS - PH, vx: d * 1.5, vy: -K.JUMP * 0.85, dir: d, hold, jh: true, acts: hold > 100 ? AIRM : 0 }); emit(VIN, x, y, R); }
// the Seed Pouch's seed (src/abilities.js Seed): a 5x5 shot from Jamie's hand, dropped (DOWN) or lobbed from a
// stand or a run, falling at 0.3; walls stop it, a lock it touches turns it away. True when one of those
// throws from the tile at (x, top py) lands on soil patch `so` (the game's soilAt: same row, centres < 17 px)
function seedToSoil(R, x, py, so) {
  const sxc = so.x * TS + 8;
  for (const off of [0, 3, 6]) for (const f of [-1, 1]) for (const [vx0, vy0] of [[0.5, 0], [1.9, -3.4], [2.84, -3.4]]) {
    if ((sxc - (x * TS + off + PW / 2)) * f < -24) continue;
    let sx = x * TS + off + PW / 2 + f * 6 - 2.5, sy = py + 8 - 2.5, vx = f * vx0, vy = vy0;
    for (let t = 0; t < 150; t++) {
      vy = Math.min(vy + 0.3, 6);
      if (vx) {
        sx += vx;
        const tx = Math.floor((vx > 0 ? sx + 4.99 : sx) / TS);
        for (let ty = Math.floor(sy / TS); ty <= Math.floor((sy + 4.99) / TS); ty++) if (solid(R, tx, ty)) { sx = vx > 0 ? tx * TS - 5 : (tx + 1) * TS; vx = 0; break; }
      }
      const pb = sy + 5; sy += vy;
      let land = -1;
      const l = Math.floor(sx / TS), r = Math.floor((sx + 4.99) / TS);
      if (vy >= 0) { const ty = Math.floor((sy + 4.99) / TS); for (let tx = l; tx <= r; tx++) { const fl = cf(R, tx, ty); if ((fl & SOL) || ((fl & (ONE | PLAT)) && pb <= ty * TS + 0.5)) { sy = ty * TS - 5; land = ty - 1; break; } } }
      else { const ty = Math.floor(sy / TS); for (let tx = l; tx <= r; tx++) if (solid(R, tx, ty)) { sy = (ty + 1) * TS; vy = 0; break; } }
      // a lock within 2 px says nope; liquid or the bottom of the room ends it
      let gone = false;
      for (let ty = Math.floor((sy - 2) / TS); ty <= Math.floor((sy + 6.99) / TS) && !gone; ty++) for (let tx = Math.floor((sx - 2) / TS); tx <= Math.floor((sx + 6.99) / TS); tx++) if (cf(R, tx, ty) & LKC) { gone = true; break; }
      if (gone || (cf(R, Math.floor((sx + 2.5) / TS), Math.floor((sy + 2.5) / TS)) & LIQ) || sy > R.h * TS) break;
      if (land >= 0) { if (land === so.y && Math.abs(sx + 2.5 - sxc) < 17) return true; break; }
    }
  }
  return false;
}
function expandVine(R, x, y) {
  const here = cf(R, x, y), mv = VINE | SWIM;
  const climbable = (tx, ty) => { const f = cf(R, tx, ty); return (f & mv) !== 0 && !(f & SOL) && (!TINY || (f & SWIM)); };
  for (const d of [-1, 1]) { if (climbable(x, y + d)) emit(VIN, x, y + d, R); if (climbable(x + d, y)) emit(VIN, x + d, y, R); if (standable(R, x + d, y)) emit(STAND, x + d, y, R); }
  if (standable(R, x, y)) emit(STAND, x, y, R);
  const py = (y + 1) * TS - PH;
  if (here & SWIM) { // swimming: leap out at the surface
    if (!(cf(R, x, y - 1) & LIQ)) for (const d of [-1, 0, 1]) for (const hold of [999, 8]) fly(R, { x: x * TS + 3, y: py, vx: d * 1.5, vy: -5.4, dir: d, hold, jh: true, acts: hold > 100 ? AIRM : 0 });
    return;
  }
  for (const d of [-1, 0, 1]) {
    for (const hold of [999, 8]) fly(R, { x: x * TS + 3, y: py, vx: d * 1.5, vy: -K.JUMP * 0.85, dir: d, hold, jh: true, acts: hold > 100 ? AIRM : 0 });
    fly(R, { x: x * TS + 3, y: py, vx: 0, vy: 0, dir: d, hold: 0, jh: false, acts: AIRM });
  }
}
function expandWall(R, x, y, side) {
  // slide down the wall; jump off it (back to the same wall to climb)
  if (!(cf(R, x, y + 1) & (SOL | ONE | PLAT))) { if (solid(R, x + side, y + 1) && !(cf(R, x + side, y + 1) & (SPK | LASER))) emit(side > 0 ? WALLR : WALLL, x, y + 1, R); }
  else if (standable(R, x, y)) emit(STAND, x, y, R);
  const px = side > 0 ? (x + side) * TS - PW : (x + 1) * TS, py = (y + 1) * TS - PH;
  if (boxSolid(R, px, py, PW, PH)) return;
  for (const d of [-side, 0, side]) for (const hold of [999, 8]) fly(R, { x: px, y: py, vx: -side * 2.8, vy: -5.8, dir: d, lock: 9, hold, jh: true, acts: hold > 100 ? AIRM : 0 });
  fly(R, { x: px, y: py, vx: 0, vy: 1.3, dir: -side, hold: 0, jh: false, acts: AIRM });
}
function expandCloud(R, x, y) {
  // a cloud is small and short-lived: stand-still or short-run jumps from its middle
  const py = (y + 1) * TS - PH;
  for (const dir of [-1, 0, 1]) for (const vx0 of dir ? [0, 1.2] : [0]) for (const hold of [0, 8, 999]) fly(R, { x: x * TS + 3, y: py, vx: dir * vx0, vy: -K.JUMP, dir, hold, jh: true, used: P.cloud, acts: hold > 100 && vx0 === (dir ? 1.2 : 0) ? AIRM : 0 });
  for (const dir of [-1, 1]) fly(R, { x: x * TS + 3 + dir * 10, y: py, vx: dir * 1.2, vy: 0, dir, hold: 0, jh: false, used: P.cloud, acts: AIRM });
}
function expandEnt(e) {
  const R = e.R, W = PW, H = PH;
  CWAIT = e.wait || 0;
  if (e.type === 'barrel') {
    for (const di of e.dirs) {
      const u = DIRS8[di]; let x = e.bx - W / 2, y = e.by - H / 2, left = e.dist, end = false, hit = false;
      for (let guard = 0; !end && guard < 400; guard++) for (let k = 0; k < 2 && !end; k++) {
        const st = Math.min(3.4, left); x += u[0] * st; y += u[1] * st; left -= st;
        if (boxSolid(R, x + 1, y + 1, W - 2, H - 2)) { x -= u[0] * st; y -= u[1] * st; end = true; hit = true; }
        else if (left <= 0 || x < 0 || x + W > R.w * TS || y > R.h * TS + 8) end = true;
        for (const ob of R.barrels) if (ob !== e && Math.abs(x + W / 2 - ob.bx) < 9 && Math.abs(y + H / 2 - ob.by) < 9) { emitEnt(ob); end = true; hit = null; break; }
      }
      if (hit === null || y > R.h * TS + 8) continue;
      const vx = hit ? 0 : u[0] * 3.6, vy = hit ? Math.min(0, u[1]) : u[1] < 0 ? u[1] * 4.6 : u[1] * 3;
      for (const d of [-1, 0, 1]) for (const hold of [999, 0]) fly(R, { x, y, vx, vy, dir: d, hold, jh: false, flN: !hit && u[0] ? 30 : 0, flV: vx, acts: hold ? AIRM : 0 });
    }
  } else if (e.type === 'ring') { // swinging from a hook ring: pump from a dead hang, let go anywhere along the arc
    let rl = SWING_LEN; while (rl > 16 && boxSolid(R, e.rx - W / 2, e.ry + rl - 4, W, H)) rl -= 4;
    let a = 0, w = 0, x = e.rx - W / 2, y = e.ry + rl - 4;
    const done = new Set();
    for (let t = 1; t <= 600; t++) {
      const a0 = a;
      w += -SWING_G / rl * Math.sin(a) + (w >= 0 ? 0.0016 : -0.0016) * Math.cos(a); w *= 0.996; a += w;
      if (Math.abs(a) > 1.45) { a = Math.sign(a) * 1.45; w *= -0.2; }
      const tx = e.rx + Math.sin(a) * rl - W / 2, ty = e.ry + Math.cos(a) * rl - 4;
      if (boxSolid(R, tx, ty, W, H)) { a = a0; w *= -0.3; if (t > 12) emit(STAND, Math.floor((x + W / 2) / TS), Math.floor((y + H - 0.01) / TS), R); continue; }
      x = tx; y = ty;
      const v = w * rl, vx = Math.max(-5, Math.min(5, Math.cos(a) * v * 1.1)), vy = Math.min(-Math.sin(a) * v * 1.05 - 2.2, -2.4), key = Math.round(a * 8) * 64 + Math.round(vx * 2);
      if (done.has(key)) continue;
      done.add(key);
      for (const d of [-1, 0, 1]) for (const hold of [999, 8]) fly(R, { x, y, vx, vy, dir: d, hold, jh: true, flN: Math.abs(vx) > K.RUN ? 40 : 0, flV: vx, acts: hold > 100 ? AIRM : 0 });
    }
  } else if (e.type === 'rope') {
    const gmin = Math.min(24, e.len - 4), gmax = e.len - 3;
    for (let gr = gmin; ; gr = Math.min(gmax, gr + 16)) {
      for (let k = 0; k < 16; k++) {
        const th = k * Math.PI / 8, an = e.amp * Math.sin(th), va = e.amp * e.om * Math.cos(th), sn = Math.sin(an), cs = Math.cos(an), vt = gr * va;
        const x = e.ax + sn * gr - W / 2, y = e.ay + cs * gr - 6;
        if (boxSolid(R, x, y, W, H)) continue;
        for (const d of [-1, 0, 1]) {
          const vx = Math.max(-4.2, Math.min(4.2, vt * cs * 1.3 + d * 0.9)), fl = Math.abs(vx) > K.RUN ? 40 : 0;
          for (const hold of [999, 8]) fly(R, { x, y, vx, vy: Math.min(0, -vt * sn) * 0.6 - 5.0, dir: d, hold, jh: true, flN: fl, flV: vx, acts: hold > 100 ? AIRM : 0 });
          fly(R, { x, y, vx, vy: Math.max(0, -vt * sn), dir: d, hold: 0, jh: false, flN: fl, flV: vx, acts: 0 });
        }
      }
      if (gr >= gmax) break;
    }
  }
  CWAIT = 0;
}
// doors, hints, pickups, keys, locks, switches, teleporters at a node
function actions(R, x, y, kind) {
  if (kind === STAND || kind === VIN) {
    for (const d of R.doors) if (d.x === x && d.y === y && d.to) { const T = LV.rooms[d.to], td = T && T.doors[d.door || 0]; if (td) pushNode(CSID, (T.base + td.y * T.w + td.x) * NK + STAND, 0); }
    // designer hints [x0, y0, x1, y1(, room)]: standing near x0,y0 reaches x1,y1 (or the first free spot above it)
    for (const hn of R.hints) if (Math.abs(hn[0] - x) <= 1 && Math.abs(hn[1] - y) <= 1) {
      const T = LV.rooms[hn[4] || R.name]; if (!T || hn[2] < 0 || hn[3] < 0 || hn[2] >= T.w || hn[3] >= T.h) continue;
      let ty = hn[3]; while (ty > 0 && ty > hn[3] - 3 && solid(T, hn[2], ty)) ty--;
      pushNode(CSID, (T.base + ty * T.w + hn[2]) * NK + STAND, 0); pushNode(CSID, (T.base + ty * T.w + hn[2]) * NK + VIN, 0);
    }
  }
  const list = R.acts.get(y * R.w + x);
  if (!list) return;
  const s = STATES[CSID], node = (R.base + y * R.w + x) * NK + kind;
  for (const a of list) {
    if (a.tele && kind === STAND) pushNode(CSID, (R.base + a.tele.y * R.w + a.tele.x) * NK + STAND, 0);
    else if (a.bump && !a.bump.armed && (kind === STAND || kind === VIN)) armNow(a.bump);
    else if (a.pick && a.pick.armed) {
      const it = a.pick.item; if (it === s.p0 || it === s.p1) continue;
      const [n0, n1] = s.p1 ? [s.p1, it] : s.p0 ? [s.p0, it] : ['', it];
      pushNode(stateId(n0, n1, s.sw, s.keys, s.locks), node, 0);
    } else if (a.key && !(s.keys & a.key)) pushNode(stateId(s.p0, s.p1, s.sw, s.keys | a.key, s.locks), node, 0);
    else if (a.lock && !(s.locks & a.lock) && popc(s.keys) > popc(s.locks)) pushNode(stateId(s.p0, s.p1, s.sw, s.keys, s.locks | a.lock), node, 0);
    else if (a.sw && kind === STAND) pushNode(stateId(s.p0, s.p1, s.sw ^ a.sw, s.keys, s.locks), node, 0);
    else if (a.trig) {
      if (a.need && !(PWM & a.need)) continue;
      if (a.trig.ent) { if (kind === STAND) balloonRide(R, x, y); } else if (kind === STAND || kind === VIN) a.trig.armed = true; // bridges and bombs: the next pass rebuilds the room
    } else if (a.lift && kind === STAND && (PWM & a.need)) liftRide(R, x, y, a.lift);
  }
}
// a lift (lift block, gate lift) carries Jamie up to n tiles, stopping under a ceiling
function liftRide(R, x, y, n) {
  for (let k = 1; k <= n; k++) { const yy = y - k; if (yy < 0 || solid(R, x, yy) || (!TINY && solid(R, x, yy - 1))) break; pushNode(CSID, (R.base + yy * R.w + x) * NK + STAND, k * 8); }
}
// a balloon block's bunch lifts Jamie from where he stands: ~4 s floating up, steering; JUMP lets go
function balloonRide(R, cx, cy) {
  const W = PW, H = PH;
  for (const d of [-1, 0, 1]) {
    let x = cx * TS + 3, y = (cy + 1) * TS - H, vx = 0, vy = -1.2;
    for (let t = 1; t <= BAL_DUR; t++) {
      vx = approach(vx, d * 1.4, 0.1); vy = approach(vy, t > BAL_DUR - 30 ? 0.6 : -0.75, 0.09);
      x += vx; if (boxSolid(R, x, y, W, H)) { x -= vx; vx = 0; }
      y += vy; if (boxSolid(R, x, y, W, H)) { y -= vy; vy = vy < 0 ? 0.6 : -0.5; }
      if (t % 20 === 0) for (const d2 of [-1, 0, 1]) for (const hold of [999, 8]) sim(R, { x, y, vx, vy: -4.4, dir: d2, hold, jh: true, acts: hold > 100 ? AIRM : 0 });
    }
    for (const d2 of [-1, 0, 1]) sim(R, { x, y, vx, vy, dir: d2, hold: 0, jh: false, acts: AIRM });
  }
}
// the hook ring the grapple aims at instead (src/locks.js ringFor): nearest one above, ahead, in sight
function ringFor(R, x, y, face) {
  const hx = x + PW / 2 + face * 4, hy = y + 4; let best = null, bd = 124;
  for (const e of R.rings) {
    const dx = e.rx - hx, dy = e.ry - hy, d = Math.hypot(dx, dy);
    if (d > bd || dy > -6 || dx * face < -24) continue;
    let clear = true; const n = Math.ceil(d / 4);
    for (let i = 1; i < n && clear; i++) if (solid(R, Math.floor((hx + dx * i / n) / TS), Math.floor((hy + dy * i / n) / TS))) clear = false;
    if (clear) { bd = d; best = e; }
  }
  return best;
}
// a block's item pops out once Jamie bumps it: every state already standing beside its top takes it now
function armNow(pk) {
  pk.armed = true;
  const R = pk.R, cur = CSID;
  for (let dx = -1; dx <= 1; dx++) {
    const x = pk.x + dx, y = pk.y - 1; if (x < 0 || y < 0 || x >= R.w) continue;
    for (let sid = 0; sid < STATES.length; sid++) for (const kind of [STAND, VIN]) {
      if (!STATES[sid].seen[(R.base + y * R.w + x) * NK + kind]) continue;
      CSID = sid; const s = STATES[sid], it = pk.item;
      if (it !== s.p0 && it !== s.p1) { const [n0, n1] = s.p1 ? [s.p1, it] : s.p0 ? [s.p0, it] : ['', it]; pushNode(stateId(n0, n1, s.sw, s.keys, s.locks), (R.base + y * R.w + x) * NK + kind, 0); }
    }
  }
  CSID = cur;
}
const popc = (v) => { let n = 0; while (v) { n += v & 1; v >>= 1; } return n; };

// ======================= ONE LEVEL =======================
function bfs(def, carry, broken, armed) {
  LV = prepare(def, broken, armed); STATES = []; SMAP = new Map(); Q = []; TRACK = LV.rise;
  const main = LV.rooms.main || LV.list[0];
  if (!main.start) return null;
  CUR = -1;
  pushNode(stateId(carry[0] && carry[1] ? carry[0] : '', carry[1] || carry[0] || '', 0, 0, 0), (main.base + main.start.y * main.w + main.start.x) * NK + STAND, 0);
  const cache = new Map();
  for (let qh = 0; qh < Q.length; qh++) {
    const v = Q[qh], sid = Math.floor(v / LV.NODES), node = v - sid * LV.NODES, kind = node % NK, cell = (node - kind) / NK;
    setState(sid); CUR = v;
    const ent = cell >= LV.ENTBASE ? LV.ents[cell - LV.ENTBASE] : null;
    const R = CR = ent ? ent.R : LV.list[LV.roomOf[cell]], li = cell - R.base, x = li % R.w, y = (li - x) / R.w;
    if (!ent) actions(R, x, y, kind);
    // an expansion that never read a switch block, key lock or ability lock is shared by every state
    // with the same physics; one that did is keyed by the switch / key / ability bits too
    const sl = ':' + (CSW & R.swMask) + ':' + (CLK & R.lockMask) + ':' + (PWM & R.ablMask);
    for (let mode = 0; mode < 2; mode++) {
      if (mode && !(PWM & (AIRM | GROUNDM))) break;
      const base = node + ':' + (PWM & (mode ? AIRM | GROUNDM | PHYS : PHYS)) + ':' + mode, rec = cache.get(base + ':*') || cache.get(base + sl);
      if (rec) { for (let j = 0; j < rec.length; j += 2) pushNode(sid, rec[j], rec[j + 1]); continue; }
      REC = []; MODE = mode; DYN = false; expand(ent, R, x, y, kind); MODE = 0;
      cache.set(base + (DYN ? sl : ':*'), REC); REC = null;
    }
  }
  return LV;
}
function expand(ent, R, x, y, kind) {
  if (ent) expandEnt(ent);
  else if (kind === STAND) expandStand(R, x, y);
  else if (kind === VIN) expandVine(R, x, y);
  else if (kind === WALLL || kind === WALLR) expandWall(R, x, y, kind === WALLR ? 1 : -1);
  else expandCloud(R, x, y);
}
// cells a breaking ability opens next to the places Jamie reached
function breakables(L, broken) {
  const add = [];
  for (const s of STATES) {
    const m = s.mask; if (!(m & BREAKERS)) continue;
    PWM = m; TINY = (m & P.tiny) !== 0; CSW = s.sw; CLK = s.locks;
    for (let n = 0; n < s.seen.length; n++) {
      if (!s.seen[n]) continue;
      const kind = n % NK, cell = (n - kind) / NK; if (cell >= L.ENTBASE || kind === CLOUD) continue;
      const R = L.list[L.roomOf[cell]], li = cell - R.base, x = li % R.w, y = (li - x) / R.w;
      const brk = (tx, ty, mask) => { if (tx < 0 || ty < 0 || tx >= R.w || ty >= R.h) return false; const c = R.base + ty * R.w + tx; if ((R.F[ty * R.w + tx] & mask) && !broken.has(c)) { add.push(c); return true; } return false; };
      // the same ability repeated while moving on chews through a whole run of bricks
      const run = (dx, dy, mask) => { for (let k = 1; k <= 10; k++) { const tx = x + dx * k, ty = y + dy * k; if (!brk(tx, ty, mask) && (tx < 0 || ty < 0 || tx >= R.w || ty >= R.h || (R.F[ty * R.w + tx] & SOL))) break; } };
      const rows = TINY ? [y] : [y, y - 1];
      for (const d of [-1, 1]) {
        // a wall face opens only where every tile in Jamie's rows breaks (or is already open)
        const opens = (tx, mask) => rows.every((r) => !solid(R, tx, r) || (cf(R, tx, r) & mask));
        const mk = ((m & (P.drill | P.hammer | P.bomb)) ? BRK | CRK : (m & P.dash) ? CRK : 0) | (m & P.drill ? ROCK : 0) | (m & P.hammer ? PEG : 0) | (m & P.bomb ? BWALL : 0);
        if (!mk) continue;
        for (let k = 1; k <= 10 && opens(x + d * k, mk); k++) for (const r of rows) brk(x + d * k, r, mk);
      }
      if (kind !== STAND) continue;
      if (m & P.hardhat) { for (let k = TINY ? 1 : 2; k <= 5; k++) { if (solid(R, x, y - k)) { if (cf(R, x, y - k) & BRK) run(0, -1, BRK); break; } } run(0, 1, BRK | CRK | CBR); }
      if (m & (P.stone | P.drill)) run(0, 1, BRK | CRK | (m & P.drill ? ROCK : 0));
      if (m & P.bomb) for (const bx of [x, x - 2, x + 2]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.hypot(dx * TS, dy * TS + 4) <= 38) brk(bx + dx, y + dy, BRK | CRK | BWALL);
    }
  }
  return add;
}
function armPickups(L) { // a block's item can be taken once Jamie can bump the block from below
  let n = 0;
  const any = (R, x, y) => { if (x < 0 || y < 0 || x >= R.w || y >= R.h) return false; const c = (R.base + y * R.w + x) * NK; for (const s of STATES) if (s.seen[c + STAND] || s.seen[c + VIN]) return true; return false; };
  for (const pk of L.pickups) if (!pk.armed) {
    for (let k = 2; k <= 5; k++) { if (pk.y + k - 1 >= pk.R.h || (pk.R.F[(pk.y + k - 1) * pk.R.w + pk.x] & SOL)) break; if (any(pk.R, pk.x, pk.y + k)) { pk.armed = true; n++; break; } }
  }
  return n;
}
function analyse(li, carry, quiet, pick = PICKUPS) {
  const def = J.LEVELS[li - 1];
  PICK = pick;
  const broken = new Set(), armed = new Set();
  let L;
  for (let it = 0; it < 12; it++) {
    L = bfs(def, carry, broken, armed);
    if (!L) return null;
    const nb = breakables(L, broken), na = armPickups(L) + L.trigs.filter((t) => t.armed && !armed.has(t.key)).length;
    if (process.env.REACH_DEBUG) console.error(`L${li} it${it} states=${STATES.map((q) => q.p0 + '/' + q.p1 + (q.sw ? ' sw' + q.sw : '') + (q.keys ? ' k' + q.keys : '')).join(' ')} q=${Q.length} broke=${nb.length} armed=${na}`);
    if (!nb.length && !na) break;
    for (const c of nb) broken.add(c);
    for (const pk of L.pickups) if (pk.armed) armed.add(pk.key);
    for (const t of L.trigs) if (t.armed) armed.add(t.key);
  }
  return report(li, def, L, carry, quiet);
}

// ======================= REPORT =======================
function report(li, def, L, carry, quiet) {
  const union = new Uint8Array(L.cells);
  let count = 0;
  for (const s of STATES) for (let n = 0; n < s.seen.length; n++) if (s.seen[n]) { const c = Math.floor(n / NK); if (c < L.cells && !union[c]) { union[c] = 1; count++; } }
  const at = (R, x, y) => x >= 0 && y >= 0 && x < R.w && y < R.h && union[R.base + y * R.w + x] === 1;
  // a mark counts as reached from a reached cell next to it, one row above it, or up to two rows below it;
  // from two rows below only when the hop up is not through a solid tile (a gem on a ledge is not taken
  // from under the ledge: that let a seed's stalk under a closed gallery's floor "reach" the gem inside)
  const hard = (R, x, y) => x < 0 || y < 0 || x >= R.w || y >= R.h || (R.F[y * R.w + x] & SOL) !== 0;
  const near = (R, m) => {
    for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!at(R, m.x + dx, m.y + dy)) continue;
      if (dy === 2 && (hard(R, m.x + dx, m.y + 1) || (dx && hard(R, m.x + dx, m.y)))) continue;
      return true;
    }
    return false;
  };
  const marks = [], out = [];
  let ok = true;
  for (const R of L.list) {
    for (const m of R.marks) {
      const r = near(R, m);
      marks.push({ id: `${m.label} @ ${R.name} ${m.x},${m.y}`, reached: r, goal: m.goal || m.boss });
      out.push(`${r ? 'ok ' : 'XX '} ${m.boss ? m.label + ' @ ' + R.name : m.label + ' @ ' + R.name + ' ' + m.x + ',' + m.y}`);
      if (!r && (m.goal || m.boss)) ok = false;
    }
    for (const d of R.doors) if (d.to) {
      const r = at(R, d.x, d.y);
      marks.push({ id: `door ${R.name} ${d.x},${d.y} -> ${d.to}`, reached: r });
      out.push(`${r ? 'ok ' : '-- '} door ${R.name} ${d.x},${d.y} -> ${d.to}`);
    }
    if (R.rise) { const w = riseWait(L, R); if (w) out.push(w); }
  }
  const main = L.rooms.main || L.list[0];
  let maxX = 0; for (let y = 0; y < main.h; y++) for (let x = 0; x < main.w; x++) if (union[main.base + y * main.w + x] && x > maxX) maxX = x;
  const tags = [carry.join('+'), STRICT && 'strict', BREAKABLE && 'breakable', NOGEYSER && 'no-geyser', !PICK && 'no-pickups'].filter(Boolean).join(',');
  const head = `L${li} ${def.name}${tags ? ' [' + tags + ']' : ''}: ${ok ? 'COMPLETABLE' : 'BLOCKED'}  (furthest ${main.name} x=${maxX}, ${count} nodes)`;
  if (!quiet) {
    console.log(head);
    for (const l of out) console.log('   ' + l);
    if (args.includes('--map')) for (const R of L.list) {
      console.log('   room ' + R.name);
      for (let y = 0; y < R.h; y++) { let s = ''; for (let x = 0; x < R.w; x++) s += at(R, x, y) ? '*' : R.rows[y][x] || '.'; console.log('   ' + s); }
    }
  }
  return { ok, head, out, marks, needs: L.needs };
}
// rising rooms: idle time the found route spends below the flood's final line
function riseWait(L, R) {
  const to = num(R.rise.to, 0);
  const targets = [];
  for (const m of R.marks) if (m.goal) targets.push([m.x, m.y]);
  for (const d of R.doors) if (d.to) targets.push([d.x, d.y]);
  for (const [tx, ty] of targets) for (let sid = 0; sid < STATES.length; sid++) {
    const s = STATES[sid];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = tx + dx, y = ty + dy; if (x < 0 || y < 0 || x >= R.w || y >= R.h) continue;
      const n = (R.base + y * R.w + x) * NK + STAND; if (!s.seen[n]) continue;
      let v = sid * L.NODES + n, idle = 0;
      for (let guard = 0; v >= 0 && guard < 100000; guard++) {
        const ss = Math.floor(v / L.NODES), nn = v - ss * L.NODES, c = Math.floor(nn / NK);
        if (c < L.cells && L.list[L.roomOf[c]] === R && Math.floor((c - R.base) / R.w) > to) idle += STATES[ss].wt[nn];
        v = STATES[ss].par[nn];
      }
      return idle > 60 ? `!!  rise ${R.name}: the route idles ~${idle} frames below row ${to} (more than ~1 s: the flood may catch Jamie)` : null;
    }
  }
  return null;
}

// ======================= MAIN =======================
const levels = [];
for (let i = 1; i <= J.LEVELS.length; i++) if (i >= FIRST && i <= LAST) levels.push(i);
if (range && !levels.length) console.log(`L${FIRST}: not built yet`);
let all = true;
const needSummary = [], exitFails = [];
let analysed = 0;
for (const li of levels) {
  const def = J.LEVELS[li - 1];
  if (!def) { if (range) console.log('L' + li + ': not built yet'); continue; }
  if (!def.rooms) { console.log(`L${li} ${def.name || ''}: no rooms (skipped)`); continue; }
  if (!ALLPOWERS) { const r = analyse(li, CARRY); if (!r) { console.log(`L${li} ${def.name}: no start '@'`); all = false; } else all = r.ok && all; continue; }
  // --all-powers: a bare run (no ability at all) names the marks that need one; each simulated ability
  // carried in alone shows which open them. The exit check is the run with the level's own power-ups.
  analysed++;
  const real = analyse(li, [], true, true), bare = PICKUPS ? analyse(li, [], true, false) : real;
  if (!real) { console.log(`L${li} ${def.name}: no start '@'`); all = false; continue; }
  all = real.ok && all;
  if (!real.ok) exitFails.push(`L${li}`);
  const need = new Map(bare.marks.filter((m) => !m.reached).map((m) => [m.id, []]));
  if (need.size) for (const ab of MOVERS.concat(LOCKERS.filter((n) => real.needs & P[n]))) {
    const r = analyse(li, [ab], true, false); if (!r) continue;
    for (const m of r.marks) if (need.has(m.id) && m.reached) need.get(m.id).push(ab);
  }
  console.log(real.head.replace(/: (COMPLETABLE|BLOCKED)/, ': $1 with no ability carried in'));
  real.marks.forEach((m, k) => {
    const n = need.get(m.id), l = real.out.find((o) => o.slice(4).trim() === m.id || o.slice(4).trim() === m.id.replace(/ \d+,\d+$/, '')) || real.out[k];
    if (!n) { console.log('   ' + l); return; }
    const what = n.length ? 'needs ' + n.join('|') : 'needs 2+ abilities or a prop the checker skips';
    console.log('   ' + l + '   ' + what + (m.reached ? '  (a power-up in the level gives it)' : ''));
    needSummary.push(`L${li} ${m.id}: ${n.length ? n.join('|') : '?'}`);
  });
  for (const l of real.out) if (l.startsWith('!!')) console.log('   ' + l);
}
if (ALLPOWERS) {
  console.log(`\nexit with no ability carried in: ${exitFails.length ? 'FAILS on ' + exitFails.join(' ') : 'every level ok'} (${analysed} levels)`);
  const by = {}; for (const l of needSummary) for (const a of (l.split(': ').pop()).split('|')) by[a] = (by[a] || 0) + 1;
  console.log('marks opened per ability: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} ${n}`).join(', '));
}
if (args.includes('--time')) console.error(`reach: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(all ? 0 : 1);
