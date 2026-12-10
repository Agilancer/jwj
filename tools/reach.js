#!/usr/bin/env node
/* Level reachability checker: simulates Jamie's real jump physics from every standable
   tile (BFS) and reports whether the goal, checkpoint, gems and doors can be reached
   without power-ups. Usage: node tools/reach.js [levelNumber] [--power rocket|tiny] [--map]
     [--strict]     hidden blocks are absent (no hidden vines) and fake walls 'f' count as solid:
                    the goal must still be reachable for a player who finds no secrets.
     [--no-geyser]  geysers never fire (checks the gaps they bridge are still jumpable)
     [--breakable]  cracked walls 'x' and bricks 'b' count as air (dash / hard hat / pound),
                    to check that power-gated gems really open up with their power. */
global.J = {};
require('../src/levels.js');
try { require('../src/levels2.js'); } catch (e) { if (!/Cannot find module/.test(e.message)) throw e; }
// Boss files define the arena rooms (J.BOSS_ARENAS.<kind>) that boss levels use. Load them in a
// permissive stub world: anything they touch at load time that isn't the room builder is a no-op.
{
  const Stub = class { constructor() {} };
  const stubFn = new Proxy(function () {}, { get: (t, k) => (k === 'prototype' ? Stub.prototype : stubFn), apply: () => stubFn, construct: () => ({}) });
  const keep = new Set(Object.keys(J));
  const loose = new Proxy({}, { get: (t, k) => (k in t ? t[k] : stubFn), set: (t, k, v) => { t[k] = v; return true; } });
  for (const k of ['Boss', 'Ent', 'Enemy', 'Walker']) J[k] = Stub;
  J.ent = loose; J.art = loose; J.audio = loose; J.tiles = { T: loose, SOLID: new Set(), THEMES: {} }; J.input = loose;
  J.registerBoss = J.registerEnemy = J.registerSpawn = () => {};
  J.BOSS_ARENAS = J.BOSS_ARENAS || {};
  for (const f of ['boss2', 'boss3', 'boss4']) { try { require('../src/' + f + '.js'); } catch (e) { console.warn('reach: could not load ' + f + '.js (' + e.message + ')'); } }
  for (const k of Object.keys(J)) if (!keep.has(k) && k !== 'BOSS_ARENAS' && k !== 'LEVELS') delete J[k];
}
for (const w of [3, 4, 5, 6, 7, 8]) require('../src/levels_w' + w + '.js');

const TS = 16;
const SOLID = new Set('#Xbc?!U=x[]I<>^'.split(''));
const ONEWAY = new Set(['-', 's']);
const LIQ = new Set(['~', 'w']);
const CLIMB = new Set(['|', ':']);
const K = { RUN: 2.35, ACC: 0.17, AIR: 0.13, GUP: 0.264, GDN: 0.45, MAXF: 7, JUMP: 6.0, BONUS: 0.35, CUT: -2.1 };
const args = process.argv.slice(2);
const only = args.find((a) => /^\d+$/.test(a));
const power = args.includes('--power') ? args[args.indexOf('--power') + 1] : null;
const TINY = power === 'tiny'; // Tiny Tonic: 6x11 hitbox, 5.0 jump, 0.68 gravity, fits 1-tile gaps
const STRICT = args.includes('--strict');
const BREAK = args.includes('--breakable');
const NOGEYSER = args.includes('--no-geyser'); // geysers off: the gaps they bridge must still be jumpable

function analyse(li) {
  const def = J.LEVELS[li - 1];
  const rooms = {};
  for (const [name, r] of Object.entries(def.rooms)) {
    const rows = r.map; const h = rows.length; const w = Math.max(...rows.map((s) => s.length));
    const legend = Object.assign({}, def.legend || {}, r.legend || {});
    const cell = (x, y) => { if (x < 0 || x >= w) return y >= h ? '.' : '#'; if (y < 0) return '.'; if (y >= h) return '.'; const c = rows[y][x] || '.'; return c; };
    const kind = (x, y) => {
      const c = cell(x, y); if (legend[c]) return 'ent';
      if (STRICT && c === 'f') return '#';
      if (BREAK && (c === 'x' || c === 'b')) return '.';
      return c;
    };
    rooms[name] = { name, rows, w, h, legend, cell, kind, doors: [], marks: {}, grav: +r.gravity || 1, swim: !!r.swim && !['lava', 'acid'].includes(r.liquid || ''), hints: r.reachHints || [] };
    // doors & marks
    const dl = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = cell(x, y);
      if (c === 'D') dl.push({ x, y });
      if ('@Ek123'.includes(c) && !legend[c]) (rooms[name].marks[c] = rooms[name].marks[c] || []).push({ x, y });
    }
    dl.sort((a, b) => a.x - b.x || a.y - b.y);
    (r.doors || []).forEach((d, i) => { if (dl[i]) Object.assign(dl[i], d); });
    rooms[name].doors = dl;
  }
  // per-room helpers
  function solidAt(R, tx, ty) { const c = R.kind(tx, ty); return SOLID.has(c); }
  function entAt(R, tx, ty) { const c = R.cell(tx, ty); return R.legend[c] || null; }
  // platform cells from moving platforms (approx: whole path is standable)
  for (const R of Object.values(rooms)) {
    R.extra = new Set(); R.springs = new Map(); R.vines = new Set(); R.fans = new Map();
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const c = R.cell(x, y);
      if (c === 'S' && !R.legend[c]) R.springs.set(x + ',' + y, 10.6);
      if (c === 'F' && !R.legend[c]) R.fans.set(x + ',' + y, 7);
      if (CLIMB.has(c)) R.vines.add(x + ',' + y);
      if (R.swim && LIQ.has(c)) R.vines.add(x + ',' + y); // swimming: move freely through liquid
      const spec = R.legend[c];
      if (!spec) continue;
      const [k, ...a] = spec.split(':');
      if (k === 'plat') {
        const mode = a[0], range = +a[1] || 3, wT = +a[2] || 3;
        if (mode === 'h') for (let i = 0; i < range + wT; i++) R.extra.add((x + i) + ',' + y);
        else if (mode === 'v') for (let j = 0; j <= range; j++) for (let i = 0; i < wT; i++) R.extra.add((x + i) + ',' + (y - j));
        else if (mode === 'c') { for (let j = -Math.ceil(range / 2); j <= Math.ceil(range / 2); j++) for (let i = -Math.ceil(range / 2); i < wT + Math.ceil(range / 2); i++) R.extra.add((x + i) + ',' + (y + j)); }
        else for (let i = 0; i < wT; i++) R.extra.add((x + i) + ',' + y);
      } else if (k === 'bounce') { const wT = +a[0] || 3; for (let i = 0; i < wT; i++) R.springs.set((x - Math.floor((wT - 1) / 2) + i) + ',' + y, 9.6); }
      else if (k === 'fan') { R.fans.set(x + ',' + y, +a[0] || 7); R.extra.add(x + ',' + y); }
      else if (k === 'geyser') { if (!NOGEYSER) R.springs.set(x + ',' + y, 8.5); }
      else if (k === 'devil') { const rg = +a[0] || 4; for (let i = -Math.ceil(rg / 2); i <= Math.ceil(rg / 2); i++) R.springs.set((x + i) + ',' + y, 9); }
      else if (k === 'cannon') { R.extra.add(x + ',' + y); }
      else if (k === 'thud') { for (let yy = y; yy < R.h && !SOLID.has(R.kind(x, yy + 2)); yy++) { R.extra.add(x + ',' + yy); R.extra.add((x + 1) + ',' + yy); } }
    }
    // hidden vine blocks grow vines above them
    const rr = def.rooms[R.name];
    const hid = [];
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) { const c = R.cell(x, y); if ((c === 'h' || c === '!' || c === '$') && !R.legend[c]) hid.push({ x, y, c }); }
    hid.sort((a, b) => a.x - b.x || a.y - b.y);
    hid.forEach((hcell, i) => { if (rr.items && rr.items[i] === 'vine' && hcell.c !== '$' && !(STRICT && hcell.c === 'h')) { for (let y = hcell.y - 1; y >= 0 && !solidAt(R, hcell.x, y); y--) R.vines.add(hcell.x + ',' + y); } });
  }
  const blocks = (R, tx, ty, dir, prevBottom) => {
    if (solidAt(R, tx, ty)) return true;
    const c = R.kind(tx, ty);
    if ((ONEWAY.has(c) || R.extra.has(tx + ',' + ty)) && dir === 'down') return prevBottom <= ty * TS + 0.5;
    if (dir === 'down' && R.springs.has(tx + ',' + ty) && prevBottom <= ty * TS + 8.5) return true;
    return false;
  };
  const standable = (R, x, y) => {
    if (solidAt(R, x, y) || (!TINY && solidAt(R, x, y - 1))) return false;
    const c = R.kind(x, y + 1);
    return SOLID.has(c) || ONEWAY.has(c) || R.extra.has(x + ',' + (y + 1)) || R.springs.has(x + ',' + (y + 1)) || R.springs.has(x + ',' + y);
  };
  // simulate one flight; returns landing node key or null
  function fly(R, px, py, vx, vy, dir, hold, dbl) {
    const w = TINY ? 6 : 10, h = TINY ? 11 : 22;
    let x = px, y = py, jumped = 0, air = dbl ? 1 : 0;
    for (let f = 0; f < Math.ceil(240 / Math.min(1, R.grav)); f++) {
      const holding = f < hold;
      vx = Math.abs(vx - dir * K.RUN) < K.AIR ? dir * K.RUN : vx + Math.sign(dir * K.RUN - vx) * K.AIR;
      if (!dir) vx *= 0.97;
      let g = (vy < 0 ? K.GUP : K.GDN) * (TINY ? 0.68 : 1) * R.grav;
      if (holding && Math.abs(vy) < 1) g *= 0.5;
      if (!holding && vy < K.CUT) vy = K.CUT;
      if (air && f === 18 && power === 'rocket') { vy = -5.7; air = 0; jumped = 1; }
      vy = Math.min(vy + g, K.MAXF);
      // x
      x += vx;
      const t0 = Math.floor(y / TS), t1 = Math.floor((y + h - 0.01) / TS);
      if (vx > 0) { const tx = Math.floor((x + w - 0.01) / TS); for (let ty = t0; ty <= t1; ty++) if (blocks(R, tx, ty, 'x')) { x = tx * TS - w; vx = 0; break; } }
      else if (vx < 0) { const tx = Math.floor(x / TS); for (let ty = t0; ty <= t1; ty++) if (blocks(R, tx, ty, 'x')) { x = (tx + 1) * TS; vx = 0; break; } }
      // y
      const prevBottom = y + h;
      y += vy;
      const l = Math.floor(x / TS), r = Math.floor((x + w - 0.01) / TS);
      if (vy >= 0) {
        const ty = Math.floor((y + h - 0.01) / TS);
        for (let tx = l; tx <= r; tx++) if (blocks(R, tx, ty, 'down', prevBottom)) {
          y = ty * TS - h;
          const cx = Math.floor((x + w / 2) / TS);
          const ny = ty - 1;
          const hz = R.kind(cx, ty) === '^' ? 'spike' : null;
          if (hz) return null;
          return { x: standable(R, cx, ny) ? cx : tx, y: ny, px: x };
        }
      } else {
        const ty = Math.floor(y / TS);
        for (let tx = l; tx <= r; tx++) if (blocks(R, tx, ty, 'up')) { y = (ty + 1) * TS; vy = 0; break; }
      }
      // liquids / pit
      const mx = Math.floor((x + w / 2) / TS), my = Math.floor((y + h - 4) / TS);
      if (LIQ.has(R.kind(mx, my))) { if (R.swim) return { x: mx, y: my, vine: true }; return null; }
      if (y > R.h * TS + 24) return null;
      // grab vines
      const vk = mx + ',' + Math.floor((y + 8) / TS);
      if (R.vines.has(vk)) return { x: mx, y: Math.floor((y + 8) / TS), vine: true };
      void jumped;
    }
    return null;
  }
  // BFS across rooms
  const seen = new Set(); const q = [];
  const key = (r, x, y) => r + ':' + x + ',' + y;
  const push = (r, x, y) => { const k = key(r, x, y); if (!seen.has(k)) { seen.add(k); q.push([r, x, y]); } };
  const start = rooms.main.marks['@'][0];
  push('main', start.x, start.y);
  while (q.length) {
    const [rn, x, y] = q.shift();
    const R = rooms[rn];
    const isVine = R.vines.has(x + ',' + y);
    // doors
    for (const d of R.doors) if (d.x === x && d.y === y && d.to) { const T = rooms[d.to]; const td = T && T.doors[d.door || 0]; if (td) push(d.to, td.x, td.y); }
    // designer hints for props the checker can't simulate (ropes, barrels, teleporters, lifts...):
    // [x0, y0, x1, y1] or [x0, y0, x1, y1, 'room']: standing near x0,y0 reaches x1,y1
    for (const hnt of R.hints) if (Math.abs(hnt[0] - x) <= 1 && Math.abs(hnt[1] - y) <= 1) push(hnt[4] || rn, hnt[2], hnt[3]);
    // walking neighbours
    for (const d of [-1, 1]) if (standable(R, x + d, y) || (isVine && R.vines.has((x + d) + ',' + y))) push(rn, x + d, y);
    if (isVine) { for (const d of [-1, 1]) { const k = x + ',' + (y + d); if (R.vines.has(k) && !solidAt(R, x, y + d)) push(rn, x, y + d); } if (standable(R, x, y)) push(rn, x, y); }
    // fans: rise up the column
    const fan = R.fans.get(x + ',' + (y + 1)) || R.fans.get(x + ',' + y);
    if (fan) {
      let top = y;
      for (let k = 1; k <= fan; k++) { if (solidAt(R, x, y - k) || solidAt(R, x, y - k - 1)) break; top = y - k; for (const d of [-1, 0, 1]) if (standable(R, x + d, y - k)) push(rn, x + d, y - k); }
      // hover at the top of the column, then drift off sideways
      for (const dir of [-1, 1]) for (const vx0 of [0, 1.2, 2.35]) for (const hold of [0, 999]) {
        const res = fly(R, x * TS + 3, (top + 1) * TS - (TINY ? 11 : 22), dir * vx0, -1.2, dir, hold);
        if (res && (standable(R, res.x, res.y) || res.vine)) push(rn, res.x, res.y);
      }
    }
    // jumps
    const spring = R.springs.get(x + ',' + (y + 1)) || R.springs.get(x + ',' + y);
    const inSand = R.kind(x, y + 1) === 's';
    const v0s = spring ? [spring, 6.35] : inSand ? [3.9] : TINY ? [5.0] : [6.0, 6.35];
    const pyBase = (y + 1) * TS - (TINY ? 11 : 22);
    for (const off of [0, 3, 6]) for (const dir of [-1, 0, 1]) for (const v0 of v0s) for (const vx0 of [0, 1.2, 2.35]) for (const hold of [0, 8, 16, 999]) {
      if (dir === 0 && vx0 > 0) continue;
      const res = fly(R, x * TS + off, pyBase, dir * vx0, -v0, dir, hold, power === 'rocket');
      if (res) { if (standable(R, res.x, res.y) || res.vine) push(rn, res.x, res.y); }
    }
    // walk off edges / drop through one-way
    for (const dir of [-1, 1]) for (const vx0 of [0.6, 2.35]) { const res = fly(R, x * TS + 3 + dir * 8, pyBase, dir * vx0, 0, dir, 0); if (res && standable(R, res.x, res.y)) push(rn, res.x, res.y); }
    if (ONEWAY.has(R.kind(x, y + 1))) { const res = fly(R, x * TS + 3, pyBase + 17, 0, 0.5, 0, 0); if (res && standable(R, res.x, res.y)) push(rn, res.x, res.y); }
  }
  // report
  const out = [];
  let ok = true;
  const near = (rn, m) => { for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) if (seen.has(key(rn, m.x + dx, m.y + dy))) return true; return false; };
  for (const [rn, R] of Object.entries(rooms)) {
    for (const [c, list] of Object.entries(R.marks)) {
      if (c === '@') continue;
      for (const m of list) {
        const r = near(rn, m);
        const label = { E: 'GOAL', k: 'checkpoint', 1: 'gem1', 2: 'gem2', 3: 'gem3' }[c];
        out.push(`${r ? 'ok ' : 'XX '} ${label} @ ${rn} ${m.x},${m.y}`);
        if (!r && c === 'E') ok = false;
      }
    }
    for (const d of R.doors) if (d.to) { const r = seen.has(key(rn, d.x, d.y)); out.push(`${r ? 'ok ' : '-- '} door ${rn} ${d.x},${d.y} -> ${d.to}`); }
    // boss entity
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) { const s = R.legend[R.cell(x, y)]; if (s && s.startsWith('boss')) { const r = near(rn, { x, y }); out.push(`${r ? 'ok ' : 'XX '} ${s} @ ${rn}`); if (!r) ok = false; } }
  }
  const reachedMax = Math.max(...[...seen].filter((k) => k.startsWith('main:')).map((k) => +k.split(':')[1].split(',')[0]));
  const tags = [power, STRICT && 'strict', BREAK && 'breakable', NOGEYSER && 'no-geyser'].filter(Boolean).join(',');
  console.log(`L${li} ${def.name}${tags ? ' [' + tags + ']' : ''}: ${ok ? 'COMPLETABLE' : 'BLOCKED'}  (furthest main x=${reachedMax}, ${seen.size} nodes)`);
  for (const l of out) console.log('   ' + l);
  if (args.includes('--map')) {
    for (const [rn, R] of Object.entries(rooms)) {
      console.log('   room ' + rn);
      for (let y = 0; y < R.h; y++) { let s = ''; for (let x = 0; x < R.w; x++) s += seen.has(key(rn, x, y)) ? '*' : R.cell(x, y); console.log('   ' + s); }
    }
  }
  return ok;
}
let all = true;
for (let i = 1; i <= J.LEVELS.length; i++) {
  if (only && +only !== i) continue;
  if (!J.LEVELS[i - 1]) { if (only) console.log('L' + i + ': not built yet'); continue; }
  all = analyse(i) && all;
}
process.exit(all ? 0 : 1);
