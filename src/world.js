'use strict';
/* World: rooms (tile maps), collision, camera, particles, level runtime. */
(() => {
  const TS = J.TILE;
  const { T, SOLID, CHARMAP, DYNAMIC } = J.tiles;

  // ======================= ROOM =======================
  class Room {
    constructor(level, name, def) {
      this.level = level; this.name = name; this.def = def;
      this.theme = def.theme || level.def.theme;
      if (!J.tiles.THEMES[this.theme]) { console.warn('unknown tile theme "' + this.theme + '", using meadow'); this.theme = J.tiles.THEMES[level.def.theme] ? level.def.theme : 'meadow'; }
      let rows = def.map;
      this.w = Math.max(...rows.map((r) => r.length));
      this.baseH = rows.length;
      // Touch screens: the camera frames the ground a little higher than on desktop (the
      // thumbs rest on the bottom corners). Give it room to do that by continuing each
      // column's bottom tile down a few rows (ground stays ground, pits stay pits).
      const ext = J.isTouch ? 3 : 0;
      if (ext > 0) {
        const last = rows[rows.length - 1];
        let pad = '';
        for (let x = 0; x < this.w; x++) {
          const ch = last[x] || ' ', t = CHARMAP[ch];
          pad += t === undefined || t === T.EMPTY ? '.' : t === T.LIQUIDTOP ? 'w' : ['#', 'X', 'w', 's', 'I', '[', ']', ','].includes(ch) ? ch : SOLID.has(t) ? 'X' : '.';
        }
        rows = rows.concat(Array(ext).fill(pad));
      }
      this.h = rows.length;
      this.tiles = new Uint8Array(this.w * this.h);
      this.bg = new Uint8Array(this.w * this.h);
      this.meta = new Map(); // tile index -> {item, coins}
      this.spawns = [];
      this.doors = [];
      this.start = null;
      this.dark = !!def.dark || (J.tiles.THEMES[this.theme] && J.tiles.THEMES[this.theme].dark && def.dark !== false);
      this.bumps = [];
      this.crumbles = new Map();
      this.revealed = new Set();
      const legend = Object.assign({}, level.def.legend || {}, def.legend || {});
      const cells = [];
      for (let y = 0; y < this.h; y++) {
        const row = rows[y];
        for (let x = 0; x < this.w; x++) {
          const ch = row[x] || ' ';
          let t = CHARMAP[ch];
          if (t !== undefined && !legend[ch]) { this.tiles[y * this.w + x] = t; if (t === T.LUCKYITEM || t === T.HIDDEN) cells.push({ x, y, kind: 'block' }); continue; }
          // entity markers
          if (ch === ' ' || ch === '.') continue;
          if (ch === '@') { this.start = { x: x * TS + 8, y: (y + 1) * TS }; continue; }
          if (ch === '$') { cells.push({ x, y, kind: 'placed' }); continue; }
          if (ch === 'D') { this.doors.push({ x, y }); continue; }
          const spec = legend[ch] || DEFAULT_LEGEND[ch];
          if (spec) this.spawns.push({ spec, x, y });
          else console.warn('unknown map char', ch, 'in', level.def.name, name, x, y);
        }
      }
      // an entity marker drawn inside water/lava would leave a dry hole: fill it from its neighbours
      {
        const isLiq = (t) => t === T.LIQUID || t === T.LIQUIDTOP, at = (x, y) => (x >= 0 && y >= 0 && x < this.w && y < this.h ? this.tiles[y * this.w + x] : T.EMPTY);
        const marks = this.spawns.map((s) => [s.x, s.y]).concat(cells.filter((c) => c.kind === 'placed').map((c) => [c.x, c.y]));
        marks.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
        for (const [x, y] of marks) {
          if (at(x, y) !== T.EMPTY) continue;
          const U = at(x, y - 1), L = at(x - 1, y), R = at(x + 1, y);
          if (isLiq(U)) this.tiles[y * this.w + x] = T.LIQUID;
          else if (L === T.LIQUIDTOP || R === T.LIQUIDTOP) this.tiles[y * this.w + x] = T.LIQUIDTOP;
          else if (L === T.LIQUID && (R === T.LIQUID || SOLID.has(R)) || R === T.LIQUID && SOLID.has(L)) this.tiles[y * this.w + x] = T.LIQUID;
        }
      }
      // bg walls
      if (def.bgwall === 'all' || def.bgwall === 'windows') this.bg.fill(1);
      if (def.bgwall === 'windows') { // arched windows onto the parallax scenery
        const y0 = Math.max(2, Math.round(this.baseH * 0.18)), y1 = Math.round(this.baseH * 0.55);
        for (let x0 = 5; x0 + 5 < this.w; x0 += 13) for (let y = y0; y <= y1; y++) for (let x = x0; x < x0 + 5; x++) {
          if (y === y0 && (x === x0 || x === x0 + 4)) continue;
          this.bg[y * this.w + x] = 0;
        }
      }
      for (const r of def.bgRects || []) for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) if (x < this.w && y < this.h) this.bg[y * this.w + x] = 1;
      for (let i = 0; i < this.tiles.length; i++) if (this.tiles[i] === T.BGWALL) { this.bg[i] = 1; this.tiles[i] = T.EMPTY; }
      // item list: column-major order of '!' 'h' '$'
      cells.sort((a, b) => a.x - b.x || a.y - b.y);
      const items = (def.items || []).slice();
      for (const c of cells) {
        const it = items.length ? items.shift() : 'coin';
        if (c.kind === 'placed') this.spawns.push({ spec: 'item:' + it, x: c.x, y: c.y });
        else this.meta.set(c.y * this.w + c.x, { item: it });
      }
      if (items.length) console.warn('unused items in', level.def.name, name, items);
      this.doors.sort((a, b) => a.x - b.x || a.y - b.y);
      (def.doors || []).forEach((d, i) => { if (this.doors[i]) Object.assign(this.doors[i], d); });
      for (let i = 0; i < this.tiles.length; i++) if (this.tiles[i] === T.COINBRICK) this.meta.set(i, { coins: 8 });
      J.tiles.prerender(this);
      this.sprites = J.tiles.getSprites(this.theme);
      this.entities = [];
      this.pxW = this.w * TS; this.pxH = this.h * TS;
      // open-sky rooms let the camera rise a little above row 0, so the top rows never hide under the HUD
      let open = 0; for (let x = 0; x < this.w; x++) if (this.tiles[x] === T.EMPTY || this.tiles[x] === T.VINE || this.tiles[x] === T.ONEWAY) open++;
      this.headroom = def.headroom !== undefined ? def.headroom : !def.indoor && !this.dark && open >= this.w * 0.8 ? 28 : 0;
    }
    idx(x, y) { return y * this.w + x; }
    tileAt(x, y) {
      if (x < 0 || x >= this.w) return y >= this.h ? T.EMPTY : T.HARD;
      if (y < 0) return this.def.openTop ? T.EMPTY : this.tiles[x] === T.EMPTY ? T.EMPTY : this.tiles[x];
      if (y >= this.h) return T.EMPTY;
      return this.tiles[y * this.w + x];
    }
    setTile(x, y, t) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.tiles[y * this.w + x] = t; }
    bgAt(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.bg[y * this.w + x]; }
    isSolid(x, y) { return SOLID.has(this.tileAt(x, y)); }
  }
  const DEFAULT_LEGEND = { o: 'coin', '1': 'gem:0', '2': 'gem:1', '3': 'gem:2', k: 'checkpoint', E: 'goal', S: 'spring', F: 'fan', '+': 'secretzone', T: 'torch', C: 'crystal' };
  J.Room = Room;

  // ======================= PHYSICS =======================
  const P = {};
  // solid test with one-way & hidden-block logic. dir: 'x', 'down', 'up'
  P.blocks = (room, tx, ty, e, dir) => {
    const t = room.tileAt(tx, ty);
    if (SOLID.has(t)) {
      if (t === T.CRUMBLE) { const c = room.crumbles.get(room.idx(tx, ty)); if (c && c.gone) return false; }
      return true;
    }
    if (t === T.ONEWAY && dir === 'down' && !e.dropThrough) return e.prevBottom <= ty * TS + 0.5;
    if (t === T.HIDDEN && dir === 'up' && e.isPlayer && e.prevTop >= (ty + 1) * TS - 0.5) return true;
    return false;
  };
  P.solidRects = (level) => level.solids;
  P.moveX = (e, room, level) => {
    e.hitWall = 0;
    if (!e.vx) return;
    e.x += e.vx;
    const top = Math.floor(e.y / TS), bot = Math.floor((e.y + e.h - 0.01) / TS);
    if (e.vx > 0) {
      const tx = Math.floor((e.x + e.w - 0.01) / TS);
      for (let ty = top; ty <= bot; ty++) if (P.blocks(room, tx, ty, e, 'x')) { e.x = tx * TS - e.w; e.hitWall = 1; e.wallTile = { tx, ty }; break; }
    } else {
      const tx = Math.floor(e.x / TS);
      for (let ty = top; ty <= bot; ty++) if (P.blocks(room, tx, ty, e, 'x')) { e.x = (tx + 1) * TS; e.hitWall = -1; e.wallTile = { tx, ty }; break; }
    }
    if (level && !e.noSolids) for (const s of level.solids) {
      if (s === e || s.dead || !s.solid || !J.overlap(e, s)) continue;
      if (e.vx > 0) { e.x = s.x - e.w; e.hitWall = 1; } else { e.x = s.x + s.w; e.hitWall = -1; }
    }
    if (e.hitWall) e.vx = 0;
  };
  P.moveY = (e, room, level) => {
    e.prevBottom = e.y + e.h; e.prevTop = e.y;
    const wasGround = e.onGround;
    e.onGround = false; e.hitCeil = null; e.ground = null; e.groundTile = 0;
    e.y += e.vy;
    const left = Math.floor(e.x / TS), right = Math.floor((e.x + e.w - 0.01) / TS);
    if (e.vy >= 0) {
      const ty = Math.floor((e.y + e.h - 0.01) / TS);
      for (let tx = left; tx <= right; tx++) {
        if (P.blocks(room, tx, ty, e, 'down')) { e.y = ty * TS - e.h; e.vy = 0; e.onGround = true; e.groundTile = room.tileAt(tx, ty); e.groundTX = tx; e.groundTY = ty; break; }
      }
    } else {
      const ty = Math.floor(e.y / TS);
      const hits = [];
      for (let tx = left; tx <= right; tx++) if (P.blocks(room, tx, ty, e, 'up')) hits.push(tx);
      if (hits.length) {
        // corner correction (player only): slide around a corner if overlap is small
        if (e.isPlayer && hits.length === 1 && right > left) {
          const tx = hits[0];
          const overlapL = (tx + 1) * TS - e.x, overlapR = e.x + e.w - tx * TS;
          if (tx === left && overlapL <= 5 && !P.blocks(room, tx + 1, ty, e, 'up')) { e.x = (tx + 1) * TS; return finishY(); }
          if (tx === right && overlapR <= 5 && !P.blocks(room, tx - 1, ty, e, 'up')) { e.x = tx * TS - e.w; return finishY(); }
        }
        const cxT = Math.floor((e.x + e.w / 2) / TS);
        const tx = hits.includes(cxT) ? cxT : hits[0];
        e.y = (ty + 1) * TS; e.vy = 0; e.hitCeil = { tx, ty };
      }
    }
    function finishY() { return null; }
    // solid entities (ice cubes) and platforms
    if (level) {
      for (const s of level.solids) {
        if (s === e || s.dead) continue;
        if (s.solid) {
          if (!J.overlap(e, s)) continue;
          if (e.vy >= 0 && e.prevBottom <= s.y + 2) { e.y = s.y - e.h; e.vy = 0; e.onGround = true; e.ground = s; }
          else if (e.vy < 0 && e.prevTop >= s.y + s.h - 2) { e.y = s.y + s.h; e.vy = 0; }
        } else if (s.platform && e.vy >= 0 && !e.dropThrough) {
          const sTop = s.y;
          if (e.x + e.w > s.x && e.x < s.x + s.w && e.prevBottom <= sTop + 1 + Math.max(0, s.dy || 0) && e.y + e.h >= sTop) {
            e.y = sTop - e.h; e.vy = 0; e.onGround = true; e.ground = s;
          }
        }
      }
    }
    e.justLanded = e.onGround && !wasGround;
  };
  // is there ground under a point (for edge-aware walkers)
  P.groundAhead = (room, x, y) => {
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    const t = room.tileAt(tx, ty);
    return SOLID.has(t) || t === T.ONEWAY;
  };
  J.phys = P;

  // ======================= CAMERA =======================
  // Touch: the d-pad covers the bottom-left corner of the screen. touchGuard() is the game-px x
  // of its right edge (0 when the on-screen controls are off); near a room's left edge the frame
  // may run past the edge (into the dark margin) so Jamie always stands right of the d-pad,
  // including at the start of a level. Read from the page about once a second.
  let guardAt = -1e9, guardX = 0, guardW = 0, guardS = 0;
  const touchGuard = () => {
    if (!J.isTouch) return 0;
    const cl = document.body.classList;
    if (!cl.contains('touch') || cl.contains('hide-touch')) return 0;
    const now = performance.now();
    if (now - guardAt < 1000 && guardW === J.view.w && guardS === J.view.scale) return guardX;
    guardAt = now; guardW = J.view.w; guardS = J.view.scale;
    const el = document.getElementById('dpad'), dpr = J.view.dpr || 1;
    let right = 0; // CSS px
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width) right = r.right;
      else { // hidden (a menu is up while the level is built): where it will be, from its CSS
        const cs = getComputedStyle(document.documentElement), sl = J.safeProbe ? parseFloat(getComputedStyle(J.safeProbe).paddingLeft) || 0 : 0;
        right = 14 + sl + (parseFloat(cs.getPropertyValue('--dpad')) || 150);
      }
    }
    guardX = right ? Math.ceil((right * dpr - (J.view.letterbox || 0)) / J.view.scale) + 4 : 0;
    return guardX;
  };
  class Camera {
    constructor() { this.x = 0; this.y = 0; this.focus = 1; this.look = 0; this.groundY = null; this.shake = 0; this.shakeT = 0; this.sx = 0; this.sy = 0; this.trauma = 0; this.px = 0; this.py = 0; this.fallT = 0; this.lookY = 0; this.nt = 0; }
    snap(level, p) {
      this.focus = p.facing; this.look = this.focus * J.view.w * 0.1;
      this.groundY = p.y + p.h; this.fallT = 0; this.lookY = 0;
      this.mx = this.leftLimit(level, p); this.zx = undefined;
      this.x = this.clampX(level, level.lockX !== undefined ? level.lockX : p.x + p.w / 2 - J.view.w / 2 + this.look);
      this.fr = Camera.frame();
      this.y = this.clampY(level, level.lockY !== undefined ? level.lockY : this.groundY - J.view.h * this.fr);
    }
    clampX(level, x) { const W = level.room.pxW; if (W <= J.view.w) return Math.round((W - J.view.w) / 2); return J.clamp(x, Math.min(0, this.mx || 0), W - J.view.w); }
    // lowest camera x: 0, or less on touch so Jamie stays clear of the d-pad (never with a locked frame)
    leftLimit(level, p) { if (level.lockX !== undefined || !p) return 0; const g = touchGuard(); return g ? Math.min(0, Math.floor(p.x - g)) : 0; }
    clampY(level, y) { const r = level.room; return J.clamp(y, Math.min(-(r.headroom || 0), r.pxH - J.view.h), Math.max(0, r.pxH - J.view.h)); }
    update(level, p) {
      if (level.closeUp) { this.closeUp(level, p); return; }
      const vw = J.view.w, vh = J.view.h;
      // the left limit follows Jamie down at once, and eases back up (a pad taking over, say)
      const mx = this.leftLimit(level, p);
      this.mx = this.mx === undefined || mx < this.mx ? mx : Math.min(mx, this.mx + 4);
      // dual forward focus: flip look-ahead only after moving clearly in the new direction
      if (p.vx > 1 && this.focus < 0) { this.turnAcc = (this.turnAcc || 0) + p.vx; if (this.turnAcc > 30) { this.focus = 1; this.turnAcc = 0; } }
      else if (p.vx < -1 && this.focus > 0) { this.turnAcc = (this.turnAcc || 0) - p.vx; if (this.turnAcc > 30) { this.focus = -1; this.turnAcc = 0; } }
      else if (Math.abs(p.vx) < 0.2) this.turnAcc = 0;
      const lookTarget = this.focus * vw * (level.bossMode ? 0 : 0.1);
      this.look = J.approach(this.look, lookTarget, 1.6);
      let tx = p.x + p.w / 2 - vw / 2 + this.look;
      // boss rooms / set pieces: level.lockX (and optionally level.lockY) pin the frame; the
      // camera eases onto the lock and stays there until the lock is cleared (set to undefined)
      if (level.lockX !== undefined) tx = level.lockX;
      // an autoscroll room (room.def.autoscroll) drives the frame along its own axis exactly
      const sc = level.scroll && level.scroll.on ? level.scroll : null;
      if (sc && sc.dir === 'right') this.x = sc.pos;
      else { this.x += (tx - this.x) * 0.12; this.x = this.clampX(level, this.x); }
      // platform snapping (vertical): follow ground height; in air only when leaving a comfort band
      const feet = p.y + p.h;
      if (p.onGround || p.climbing || p.swimming || p.flying) this.groundY = feet;
      else {
        const sy = feet - this.y;
        if (sy < vh * 0.28) this.groundY = feet + vh * 0.36; // rising high: follow
        else if (sy > vh * 0.88) this.groundY = feet;
        if (this.groundY === null) this.groundY = feet;
      }
      if (p.vy > 6 && !p.onGround) this.groundY = Math.max(this.groundY, feet);
      // a long fast fall: lean the frame downward so the landing comes into view early
      if (!p.onGround && p.vy > 5.5 && !p.swimming && !p.flying && !p.floating) this.fallT++; else this.fallT = 0;
      this.lookY = J.approach(this.lookY, this.fallT > 10 ? vh * 0.16 : 0, this.fallT > 10 ? 1.2 : 2.5);
      // swimming / flying: there is as much to see below as above, so centre a bit more
      const want = p.swimming || p.flying ? 0.6 : Camera.frame();
      this.fr = this.fr === undefined ? want : J.approach(this.fr, want, 0.004);
      let ty = this.groundY - vh * this.fr + this.lookY;
      if (level.lockY !== undefined) ty = level.lockY;
      const k = p.onGround ? 0.1 : 0.14;
      if (sc && sc.dir === 'up') this.y = sc.pos;
      else { this.y += (ty - this.y) * k; this.y = this.clampY(level, this.y); }
      this.updateShake();
    }
    // Level-clear close-up: the frame eases to centre Jamie (feet at 70 % of its height) and is
    // zoomed by level.zoom around him. (zx, zy) is the top-left of the zoomed frame (vw/z x vh/z
    // world px, kept inside the room; Level.drawZoom shows it). The camera itself sits where a plain
    // render puts Jamie at the same screen point as the zoomed one, so code that reads Jamie's
    // screen position from the camera (the closing iris, the touch-control fade) still finds him.
    closeUp(level, p) {
      const vw = J.view.w, vh = J.view.h, z = level.zoom || 1, room = level.room;
      const zw = vw / z, zh = vh / z, jx = p.x + p.w / 2, jy = p.y + p.h / 2;
      if (this.zx === undefined) { this.fcx = this.x + vw / 2; this.fcy = this.y + vh / 2; }
      // ease the frame's centre; the zoom shrinks the frame around it
      const cxT = jx, cyT = p.y + p.h - zh * 0.2;
      this.fcx += (cxT - this.fcx) * 0.18; this.fcy += (cyT - this.fcy) * 0.18;
      const W = room.pxW, H = room.pxH, top = -(room.headroom || 0);
      this.fcx = W <= zw ? W / 2 : J.clamp(this.fcx, zw / 2, W - zw / 2);
      this.fcy = H - top <= zh ? H - zh / 2 : J.clamp(this.fcy, top + zh / 2, H - zh / 2);
      this.zx = this.fcx - zw / 2; this.zy = this.fcy - zh / 2;
      this.x = z * this.zx - (z - 1) * jx; this.y = z * this.zy - (z - 1) * jy;
      this.updateShake();
    }
    // Shake = the classic timed kick (amount px for N frames, squared fall-off) plus a trauma
    // pool (0..1, shake grows with its square and drains steadily) plus a directional punch
    // that springs back. Offsets are whole pixels. Honours the "screen shake" option.
    updateShake() {
      this.nt++;
      let a = 0;
      if (this.shakeT > 0) { this.shakeT--; const u = this.shakeT / this.shakeDur; a = this.shake * u * (2 - u); }
      if (this.trauma > 0) { a += 7 * this.trauma * this.trauma; this.trauma = Math.max(0, this.trauma - 0.028); }
      this.px *= 0.72; this.py *= 0.72;
      if (!J.save.opts.shake) { this.sx = 0; this.sy = 0; return; }
      if (a > 0.05) {
        // alternate direction every frame (crisper than white noise), with a random magnitude
        const s = this.nt & 1 ? 1 : -1;
        this.sx = Math.round(s * a * (0.45 + Math.random() * 0.55));
        this.sy = Math.round((this.nt & 2 ? 1 : -1) * a * (0.45 + Math.random() * 0.55));
      } else { this.sx = 0; this.sy = 0; }
      this.sx += Math.round(this.px); this.sy += Math.round(this.py);
    }
    // where the ground line sits, as a share of the view height: low in the frame, like
    // the classics, so most of the screen is the path ahead and above Jamie
    static frame() { return J.isTouch && !document.body.classList.contains('hide-touch') ? 0.76 : 0.8; }
    kick(amount, frames = 12) { if (amount >= this.shake * (this.shakeT / (this.shakeDur || 1))) { this.shake = amount; this.shakeT = frames; this.shakeDur = frames; } }
    addTrauma(t) { this.trauma = Math.min(1, this.trauma + t); }
    punch(dx, dy) { this.px += dx; this.py += dy; } // one-way jolt (px) that springs back
    get ix() { return Math.round(this.x) + this.sx; }
    get iy() { return Math.round(this.y) + this.sy; }
  }
  J.Camera = Camera;

  // ======================= PARTICLES =======================
  // Pooled: particle objects are recycled, so bursts cost no garbage once the pool is warm.
  // Fields: x y vx vy g life color size drag fade shrink type (+ per-type extras, see docs/roster/fx.md)
  // Types: (none)=square · sprite · ring · text · debris · spark · smoke · star · leaf · petal · shard ·
  //        bubble · confetti · ember · glow · ghost · shock · pow · ripple · fly · glint
  const PMAX = 600;
  const PKEYS = ['type', 'x', 'y', 'vx', 'vy', 'g', 'life', 't', 'size', 'drag', 'color', 'color2', 'fade', 'shrink', 'glow', 'wob', 'sprite', 'text', 'r0', 'r1', 'ph', 'len', 'flip', 'tx', 'ty', 'lay', 'scale', 'variant', 'wind', 'alpha', 'rot', 'delay', 'onDone', 'stack'];
  const PDEF = { type: undefined, x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 30, t: 0, size: 1, drag: 1, color: '#ffffff', color2: null, fade: false, shrink: false, glow: false, wob: false, sprite: null, text: null, r0: 0, r1: 0, ph: 0, len: 0, flip: false, tx: 0, ty: 0, lay: null, scale: 1, variant: '', wind: 0, alpha: 1, rot: 0, delay: 0, onDone: null, stack: false };
  // how far a pop-up word has risen at frame t of its life (an ease-out: quick, then it hangs)
  const popRise = (life, t) => { const u = Math.min(1, Math.max(0, t) / life); return Math.round(life * 0.4 * (1 - (1 - u) * (1 - u) * (1 - u))); };
  const FLUTTER = { leaf: 1, petal: 1, confetti: 1 };
  const EMBER = ['#7a1e10', '#d0380e', '#ff8a2a', '#ffd060', '#fff6c0'];
  const shadeCache = {};
  const shade = (c) => shadeCache[c] || (shadeCache[c] = /^#[0-9a-f]{6}$/i.test(c) ? J.mixHex(c, '#2a1631', 0.4) : c);
  // dithered smoke puffs: radius x fade stage, cached per colour
  const puffCache = {};
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function puff(color, r, stage) {
    const key = color + '|' + r + '|' + stage;
    let c = puffCache[key];
    if (c) return c;
    const s = r * 2 + 1;
    c = puffCache[key] = J.makeCanvas(s, s);
    const x = c.ctx, dk = shade(color), thr = [16, 12, 8, 4][stage];
    for (let yy = 0; yy < s; yy++) for (let xx = 0; xx < s; xx++) {
      const dx = xx - r, dy = yy - r, dd = dx * dx + dy * dy;
      if (dd > r * r + r * 0.6) continue;
      if (B4[(yy & 3) * 4 + (xx & 3)] >= thr) continue;
      // lit from the upper left: a darker crescent on the lower right gives the puff volume
      const lo = (dx + dy) > r * 0.55 && r > 1;
      x.fillStyle = lo ? dk : color; x.fillRect(xx, yy, 1, 1);
    }
    return c;
  }
  class Particles {
    constructor(level) { this.list = []; this.pool = []; this.level = level || null; }
    // returns the live particle (or null when the cap is reached) so callers may tweak it
    add(p) {
      const n = this.list.length;
      if (n >= PMAX && !(p.type === 'text' && n < PMAX + 40)) return null;
      const o = this.pool.pop() || {};
      for (let i = 0; i < PKEYS.length; i++) { const k = PKEYS[i]; o[k] = PDEF[k]; }
      for (const k in p) o[k] = p[k];
      o.t = -o.delay;
      if (!o.ph) o.ph = Math.random() * 6.283;
      const ty = o.type;
      if (ty === 'ghost') this.initGhost(o);
      else if (ty === 'ember') { if (p.glow === undefined) o.glow = true; o.wob = true; if (!p.life) o.life = 50; }
      else if (FLUTTER[ty]) { o.wob = true; if (p.drag === undefined) o.drag = 0.94; if (p.g === undefined) o.g = 0.035; if (!o.color2) o.color2 = shade(o.color); if (p.size === undefined) o.size = 2; }
      else if (ty === 'bubble') { o.wob = true; if (p.g === undefined) o.g = -0.02; if (p.size === undefined) o.size = 2; }
      else if (ty === 'shard') { if (p.g === undefined) o.g = 0.25; if (!o.color2) o.color2 = shade(o.color); if (p.size === undefined) o.size = 3; }
      else if (ty === 'smoke') { if (p.drag === undefined) o.drag = 0.92; if (p.size === undefined) o.size = 3; }
      else if (ty === 'spark') { if (!o.len) o.len = 2; }
      else if (ty === 'pow') { if (!p.life) o.life = 9; }
      else if (ty === 'shock') { if (!o.r1) o.r1 = 24; if (!p.life) o.life = 16; }
      this.list.push(o);
      return o;
    }
    // afterimage of Jamie's current frame (falls back to a streak when no layout is known)
    initGhost(o) {
      const pl = this.level && this.level.player;
      if (!pl) return;
      o.x = pl.x + pl.w / 2; o.y = pl.y + pl.h; o.flip = pl.facing < 0; o.scale = pl.mega > 0 ? 2 : 1;
      if (pl.power === 'tiny' && !pl.mega) o.sprite = pl.onGround ? 'j_tiny_idle' : 'j_tiny_jump';
      else if (pl.layout && pl.layout.p) o.lay = pl.layout;
      o.vx = 0; o.vy = 0;
    }
    burst(x, y, n, opts) {
      const a0 = opts.angle ?? -Math.PI / 2, sp = opts.spread ?? Math.PI * 2, s0 = opts.speedMin ?? 0.5, s1 = opts.speed ?? 2, life = opts.life || 30;
      const cols = Array.isArray(opts.color) ? opts.color : null;
      for (let i = 0; i < n; i++) {
        const o = this.add(opts);
        if (!o) return;
        const a = a0 + (Math.random() - 0.5) * sp, s = J.rr(s0, s1);
        o.x = x; o.y = y; o.vx = Math.cos(a) * s; o.vy = Math.sin(a) * s;
        o.life = Math.round(J.rr(life * 0.6, life));
        if (cols) { o.color = J.pick(cols); if (o.color2 && !opts.color2) o.color2 = shade(o.color); }
      }
    }
    update() {
      const list = this.list, L = this.level, wind = L ? L.wind || 0 : 0;
      let w = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.t++;
        if (p.t > 0) {
          if (p.type === 'fly' && L) { // homes on a point of the screen (the HUD coin counter)
            const tx = L.cam.ix + p.tx, ty = L.cam.iy + p.ty, k = Math.min(1, 0.05 + p.t * 0.012);
            p.vx *= 0.9; p.vy *= 0.9;
            p.x += (tx - p.x) * k + p.vx; p.y += (ty - p.y) * k + p.vy;
            if (Math.abs(tx - p.x) < 4 && Math.abs(ty - p.y) < 4) p.t = p.life;
          } else {
            p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy;
            if (p.wob) p.x += Math.sin(p.t * 0.13 + p.ph) * 0.45 + wind * 0.3;
          }
        }
        if (p.t < p.life) list[w++] = p;
        else { if (p.onDone) { const f = p.onDone; p.onDone = null; f(p); } p.lay = null; this.pool.push(p); }
      }
      list.length = w;
    }
    clear() { for (const p of this.list) { p.lay = null; p.onDone = null; this.pool.push(p); } this.list.length = 0; }
    // layer: undefined = everything; 'under' = only afterimages (drawn before the entities, so a
    // ghost never veils the sprite that cast it); 'over' = everything else
    draw(ctx, cx, cy, layer) {
      const list = this.list, vw = J.view.w, vh = J.view.h;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (p.t < 0) continue;
        if (layer && (p.type === 'ghost') !== (layer === 'under')) continue;
        const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
        if (x < -24 || y < -24 || x > vw + 24 || y > vh + 24) continue;
        const k = 1 - p.t / p.life;
        switch (p.type) {
          case 'sprite': case 'fly': J.art.draw(ctx, p.sprite, x, y, { alpha: p.fade ? k : 1, flip: p.flip, variant: p.variant }); break;
          case 'ring': ctx.fillStyle = p.color; ctx.globalAlpha = k; J.pxRing(ctx, x, y, p.r0 + (p.r1 - p.r0) * (p.t / p.life)); ctx.globalAlpha = 1; break;
          case 'shock': { // fat impact ring: bright leading edge, coloured trailing edge, thins as it fades
            const u = p.t / p.life, r = p.r0 + (p.r1 - p.r0) * (1 - (1 - u) * (1 - u));
            ctx.globalAlpha = k > 0.5 ? 1 : k > 0.25 ? 0.6 : 0.3;
            ctx.fillStyle = p.color; J.pxRing(ctx, x, y, r);
            if (k > 0.35 && r > 3) { ctx.fillStyle = p.color2 || p.color; J.pxRing(ctx, x, y, r - 1); }
            if (k > 0.7 && r > 4) J.pxRing(ctx, x, y, r - 2);
            ctx.globalAlpha = 1; break;
          }
          case 'ripple': { // flat ring on a liquid surface
            const hw = Math.round(p.r0 + (p.r1 - p.r0) * (p.t / p.life));
            ctx.globalAlpha = k > 0.5 ? 0.9 : 0.45; ctx.fillStyle = p.color;
            ctx.fillRect(x - hw, y, 3, 1); ctx.fillRect(x + hw - 2, y, 3, 1);
            if (hw > 5) { ctx.fillRect(x - hw + 4, y - 1, 2, 1); ctx.fillRect(x + hw - 5, y - 1, 2, 1); }
            ctx.globalAlpha = 1; break;
          }
          case 'text': { // dark backing strip keeps pop-up words legible on any background
            if (p.life - p.t < 8 && (p.t & 1)) break; // blink out
            const ty = y - popRise(p.life, p.t), tw = J.font.width(p.text);
            if (p.text.length > 4) { ctx.fillStyle = 'rgba(20,10,30,0.55)'; ctx.fillRect(x - Math.ceil(tw / 2) - 3, ty - 2, tw + 6, 10); }
            J.font.draw(ctx, p.text, x, ty, { color: p.t < 3 ? '#ffffff' : p.color, outline: '#2a1631', align: 'center' }); break;
          }
          case 'debris': ctx.fillStyle = p.color; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = p.color2 || '#2a1631'; ctx.fillRect(x - 2, y + 1, 4, 1); ctx.fillRect(x + 1, y - 2, 1, 4); break;
          case 'spark': { // velocity-stretched streak with a white-hot head
            const dx = p.vx * p.len, dy = p.vy * p.len, n = Math.max(1, Math.min(12, Math.round(Math.max(Math.abs(dx), Math.abs(dy)))));
            if (p.fade) ctx.globalAlpha = k > 0.5 ? 1 : k > 0.25 ? 0.65 : 0.35;
            ctx.fillStyle = p.color;
            const s = p.size;
            for (let j = 1; j <= n; j++) ctx.fillRect(x - Math.round(dx * j / n), y - Math.round(dy * j / n), s, s);
            ctx.fillStyle = k > 0.4 ? '#ffffff' : p.color; ctx.fillRect(x, y, s, s);
            ctx.globalAlpha = 1; break;
          }
          case 'smoke': { // growing puff, fades through four dither densities
            const u = p.t / p.life, r = Math.max(1, Math.min(14, Math.round(p.size * (0.5 + 1.1 * (1 - (1 - u) * (1 - u))))));
            const c = puff(p.color, r, u < 0.4 ? 0 : u < 0.62 ? 1 : u < 0.82 ? 2 : 3);
            ctx.drawImage(c, x - r, y - r); break;
          }
          case 'star': { // four-point twinkle
            const f = (Math.floor(p.t / 3 + p.ph) & 3), big = p.size >= 2, r = f === 2 ? (big ? 3 : 2) : f === 0 ? 0 : 1;
            if (p.fade && k < 0.3 && r > 1) { ctx.fillStyle = p.color; ctx.fillRect(x, y, 1, 1); break; }
            ctx.fillStyle = p.color;
            if (r) { ctx.fillRect(x - r, y, r * 2 + 1, 1); ctx.fillRect(x, y - r, 1, r * 2 + 1); }
            if (r > 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
            else { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1); }
            break;
          }
          case 'glint': { // a gleam: four-point star that snaps open, holds, then closes (J.fx.glint)
            const t = p.t, s = p.size || 1, r = Math.round((t < 2 ? 2 : t < 4 ? 4 : t < 9 ? 6 : t < 12 ? 3 : 1) * s);
            ctx.fillStyle = p.color; ctx.fillRect(x - r, y, r * 2 + 1, 1); ctx.fillRect(x, y - r, 1, r * 2 + 1);
            ctx.fillStyle = '#ffffff';
            if (r > 2) { const q = r >> 1; ctx.fillRect(x - q, y, q * 2 + 1, 1); ctx.fillRect(x, y - q, 1, q * 2 + 1); ctx.fillRect(x - 1, y - 1, 3, 3); }
            else ctx.fillRect(x, y, 1, 1);
            if (r >= 5) { const d = Math.round(2 * s) + 1; ctx.fillStyle = p.color; ctx.fillRect(x - d, y - d, 1, 1); ctx.fillRect(x + d, y - d, 1, 1); ctx.fillRect(x - d, y + d, 1, 1); ctx.fillRect(x + d, y + d, 1, 1); }
            break;
          }
          case 'leaf': case 'petal': { // flutters through four attitudes, showing its light and dark side
            const f = Math.floor(p.t / 5 + p.ph) & 3;
            if (p.fade && k < 0.25 && (p.t & 1)) break;
            ctx.fillStyle = f & 2 ? p.color2 : p.color;
            if (f === 0) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 2, 1); }
            else if (f === 1) { ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x, y - 1, 1, 1); }
            else if (f === 2) { ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x + 1, y, 1, 1); }
            else { ctx.fillRect(x + 1, y - 1, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x, y + 1, 1, 1); }
            if (p.size > 2 && !(f & 1)) { ctx.fillStyle = p.color2; ctx.fillRect(x, y, 1, 1); }
            break;
          }
          case 'confetti': {
            const f = Math.floor(p.t / 4 + p.ph) & 3;
            if (p.fade && k < 0.2 && (p.t & 1)) break;
            ctx.fillStyle = f === 2 ? p.color2 : p.color;
            if (f === 0) ctx.fillRect(x - 1, y - 1, 3, 2); else if (f === 1) ctx.fillRect(x - 1, y, 3, 1); else if (f === 2) ctx.fillRect(x - 1, y - 1, 2, 2); else ctx.fillRect(x, y - 1, 1, 3);
            break;
          }
          case 'shard': { // tumbling angular fragment
            const f = Math.floor(p.t / 4 + p.ph) & 3, s = p.size;
            if (p.fade && k < 0.25 && (p.t & 1)) break;
            ctx.fillStyle = p.color2;
            if (f === 0) { ctx.fillRect(x, y, s, 1); ctx.fillRect(x, y - 1, s - 1, 1); if (s > 2) ctx.fillRect(x, y - 2, 1, 1); ctx.fillStyle = p.color; ctx.fillRect(x, y - 1, 1, 1); }
            else if (f === 1) { ctx.fillRect(x, y - s + 1, 1, s); ctx.fillRect(x + 1, y - s + 2, 1, s - 1); ctx.fillStyle = p.color; ctx.fillRect(x, y - s + 1, 1, 2); }
            else if (f === 2) { ctx.fillRect(x - s + 1, y, s, 1); ctx.fillRect(x - s + 2, y + 1, s - 1, 1); ctx.fillStyle = p.color; ctx.fillRect(x - 1, y, 2, 1); }
            else { ctx.fillRect(x, y, 1, s); ctx.fillRect(x - 1, y, 1, s - 1); ctx.fillStyle = p.color; ctx.fillRect(x, y + 1, 1, 1); }
            break;
          }
          case 'bubble': {
            const r = p.size;
            ctx.fillStyle = p.color;
            if (p.life - p.t <= 3) { ctx.fillRect(x - r - 1, y, 1, 1); ctx.fillRect(x + r + 1, y, 1, 1); ctx.fillRect(x, y - r - 1, 1, 1); ctx.fillRect(x, y + r + 1, 1, 1); break; } // pop
            if (r <= 1) { ctx.fillRect(x, y, 1, 1); break; }
            ctx.globalAlpha = 0.85; J.pxRing(ctx, x, y, r); ctx.globalAlpha = 1;
            ctx.fillStyle = '#ffffff'; ctx.fillRect(x - (r >> 1), y - (r >> 1), 1, 1);
            break;
          }
          case 'ember': { // cools from white-hot to dull red, flickering
            if (((p.t + (p.ph * 10 | 0)) % 7) === 0) break;
            ctx.fillStyle = p.color2 ? (k > 0.5 ? p.color : p.color2) : EMBER[Math.min(4, (k * 5) | 0)];
            const s = p.size > 1 && k > 0.5 ? 2 : 1;
            ctx.fillRect(x, y, s, s);
            break;
          }
          case 'glow': { // additive disc
            const r = Math.round(p.size * (p.shrink ? Math.max(0.15, k) : 1));
            if (r >= 2) J.art.drawGlow(ctx, x, y, r, p.color, p.fade ? (k > 0.66 ? 1 : k > 0.33 ? 0.6 : 0.3) : p.alpha);
            break;
          }
          case 'ghost': { // afterimage silhouette of Jamie's frame
            ctx.globalAlpha = k > 0.66 ? 0.6 : k > 0.33 ? 0.4 : 0.2;
            if (p.lay) {
              const lay = p.lay, q = lay.squash || 0, sc = p.scale;
              const parts = [[lay.p.l, lay.legs, 0], [lay.p.t, lay.torso, q > 0 ? Math.ceil(q / 2) : Math.round(q / 2)], [lay.p.h, lay.head, q]];
              for (let j = 0; j < 3; j++) {
                const nm = parts[j][0], pos = parts[j][1], d = J.art.defs[nm]; if (!d) continue;
                const c = J.art.silhouette(nm, p.color, p.flip), px = p.flip ? -(pos.x + d.w) : pos.x;
                ctx.drawImage(c, x + px * sc, y + (pos.y + parts[j][2]) * sc, d.w * sc, d.h * sc);
              }
            } else if (p.sprite) J.art.draw(ctx, p.sprite, x, y, { sil: p.color, flip: p.flip });
            else { ctx.fillStyle = p.color; ctx.fillRect(x - 5, y - 14, 10, 2); ctx.fillRect(x - 4, y - 8, 8, 1); }
            ctx.globalAlpha = 1; break;
          }
          case 'pow': { // impact starburst: core -> eight rays -> flying tips
            const f = p.t, s = p.size, c2 = p.color;
            if (f < 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - s, y - 1, s * 2 + 1, 3); ctx.fillRect(x - 1, y - s, 3, s * 2 + 1); break; }
            const r0 = f < 5 ? 1 : s + f - 4, r1 = s * 2 + f;
            ctx.fillStyle = f < 5 ? '#ffffff' : c2;
            ctx.fillRect(x - r1, y, r1 - r0 + 1, 1); ctx.fillRect(x + r0, y, r1 - r0 + 1, 1); ctx.fillRect(x, y - r1, 1, r1 - r0 + 1); ctx.fillRect(x, y + r0, 1, r1 - r0 + 1);
            const d0 = Math.round(r0 * 0.7), d1 = Math.round(r1 * 0.6);
            ctx.fillStyle = c2;
            for (let j = d0; j <= d1; j++) { ctx.fillRect(x + j, y + j, 1, 1); ctx.fillRect(x - j, y + j, 1, 1); ctx.fillRect(x + j, y - j, 1, 1); ctx.fillRect(x - j, y - j, 1, 1); }
            break;
          }
          default: {
            const s = p.shrink ? Math.max(1, Math.round(p.size * k)) : p.size;
            if (p.fade) ctx.globalAlpha = Math.max(0, k);
            ctx.fillStyle = p.color;
            ctx.fillRect(x - (s >> 1), y - (s >> 1), s, s);
            if (p.fade) ctx.globalAlpha = 1;
          }
        }
      }
    }
  }
  J.Particles = Particles;

  // ======================= AMBIENT LAYERS =======================
  // Weather and atmosphere: fixed-size screen-space fields with parallax depth and wind. Each
  // mote lives in a wrapped "layer space", so nothing is spawned or freed while playing.
  // Part of each field (cfg.back, default half) sits behind the terrain (far, small, dim), the rest in front.
  const AMB = {
    snow: { n: 190, back: 0.35, vx: -0.25, vy: 0.55, wk: 0.9, sway: 0.3, cols: ['#ffffff', '#e6f0ff', '#c8dcf8'] },
    rain: { n: 120, vx: -1.6, vy: 6.4, wk: 1.6, sway: 0, cols: ['#e8f4ff', '#b0d0f4', '#7a98c8'] },
    embers: { n: 50, vx: 0.05, vy: -0.55, wk: 0.5, sway: 0.35, cols: ['#ffd060', '#ff8a2a', '#ff4a1a'] },
    ash: { n: 70, vx: -0.15, vy: 0.3, wk: 0.8, sway: 0.3, cols: ['#d8d0d8', '#9a90a0', '#5a5060'] },
    leaves: { n: 26, vx: -0.45, vy: 0.42, wk: 1.2, sway: 0.5, cols: ['#a0e070', '#5cbc48', '#e8a040', '#3a8a3a'] },
    petals: { n: 36, vx: -0.35, vy: 0.36, wk: 1.2, sway: 0.5, cols: ['#fff0f8', '#ffb0d8', '#ff8ac0', '#d8609a'] },
    confetti: { n: 40, vx: -0.1, vy: 0.5, wk: 0.8, sway: 0.5, cols: ['#ff5a6a', '#ffe060', '#5ad0ff', '#9be466', '#ff9ad8', '#ffffff'] },
    dust: { n: 30, vx: 0.04, vy: -0.04, wk: 0.2, sway: 0.12, cols: ['#7ae0ff', '#c890ff', '#ffffff'] },
    motes: { n: 34, vx: 0.05, vy: -0.03, wk: 0.2, sway: 0.1, cols: ['#fff6d8', '#ffe8a8', '#ffffff'] },
    pollen: { n: 20, vx: 0.18, vy: -0.08, wk: 0.5, sway: 0.2, cols: ['#fff6c0', '#ffe890', '#ffffff'] },
    spores: { n: 30, vx: 0.03, vy: -0.14, wk: 0.4, sway: 0.25, cols: ['#d8ff70', '#8ae060', '#f4ffc0'] },
    sand: { n: 50, vx: -3.2, vy: 0.12, wk: 2, sway: 0.1, cols: ['#fff0c0', '#ffe0a0', '#e0b070'] },
    fireflies: { n: 18, vx: 0, vy: 0, wk: 0.1, sway: 0, cols: ['#f8ffd0', '#d8ff70', '#8ac840'] },
    bubbles: { n: 26, vx: 0, vy: -0.45, wk: 0, sway: 0.3, cols: ['#e6fbff', '#a8e0ff', '#6ab0e8'] },
    stars: { n: 60, vx: 0, vy: 0, wk: 0, sway: 0, cols: ['#ffffff', '#c8d8ff', '#ffe8b0'], far: true },
    bats: { n: 5, vx: 0.7, vy: 0, wk: 0, sway: 0, cols: ['#1a1024', '#2e2040'], far: true },
    sparkle: { n: 9, vx: 0, vy: 0, wk: 0, sway: 0, cols: ['#ffffff'] },
    sugar: { n: 40, vx: -0.1, vy: 0.3, wk: 0.6, sway: 0.25, cols: ['#fff8ec', '#ffe4c8', '#f4c89a'] },
  };
  // names background styles use for the same effect, and extra layers some styles imply
  const AMB_ALIAS = { mist: 'fog', sprinkles: 'confetti', fireworks: 'sparks' };
  const AMB_EXTRA = { storm: ['lightning'], graveyard: ['bats'], swamp: ['fog'], wreck: ['fog'] };
  const AMB_SPECIAL = { fog: 1, lightning: 1, sparks: 1 };
  let fogCanvas = null;
  function fogTile() { // tileable band of dithered mist blobs
    if (fogCanvas) return fogCanvas;
    const W = 256, H = 56, c = fogCanvas = J.makeCanvas(W, H), x = c.ctx, rnd = J.rng(77);
    const dens = new Float32Array(W * H);
    for (let k = 0; k < 30; k++) {
      const bx = rnd() * W, by = 18 + rnd() * 20, rx = 22 + rnd() * 40, ry = 4 + rnd() * 9;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        let dx = Math.abs(xx - bx); if (dx > W / 2) dx = W - dx;
        const d = (dx * dx) / (rx * rx) + ((yy - by) * (yy - by)) / (ry * ry);
        if (d < 1) dens[yy * W + xx] += (1 - d) * 0.6;
      }
    }
    x.fillStyle = '#ffffff';
    for (let yy = 0; yy < H; yy++) {
      const env = Math.sin(Math.PI * (yy + 0.5) / H); // thins out toward the top and bottom: no hard band edges
      for (let xx = 0; xx < W; xx++) { const q = Math.min(1, dens[yy * W + xx]) * env; if (q * 16 > B4[(yy & 3) * 4 + (xx & 3)] + 0.5) x.fillRect(xx, yy, 1, 1); }
    }
    return c;
  }
  class Ambient {
    constructor(level) { this.level = level; this.layers = []; this.names = []; this.key = ''; this.t = 0; this.bolt = 0; this.boltSeed = 1; this.nextBolt = 240; this.fog = false; this.sparks = false; this.lightning = false; this.vw = 0; this.vh = 0; this.fogX = 0; }
    // names: string ('rain'), list (['rain','fog']) or 'rain,fog'. Unknown names are ignored.
    set(names) {
      let list = !names ? [] : Array.isArray(names) ? names : String(names).split(/[\s,+|]+/);
      list = list.filter((n) => AMB[n] || AMB_SPECIAL[n]);
      const key = list.join(',') + '|' + J.view.w + 'x' + J.view.h;
      if (key === this.key) return;
      this.key = key; this.names = list; this.layers.length = 0;
      this.fog = list.includes('fog'); this.sparks = list.includes('sparks'); this.lightning = list.includes('lightning'); this.rain = list.includes('rain');
      const vw = this.vw = J.view.w, vh = this.vh = J.view.h, area = (vw * vh) / (426 * 240);
      for (const name of list) {
        const cfg = AMB[name]; if (!cfg) continue;
        const n = Math.max(2, Math.min(240, Math.round(cfg.n * area)));
        const ly = { name, cfg, n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), ph: new Float32Array(n), back: cfg.far ? n : Math.round(n * (cfg.back || 0.5)) };
        for (let i = 0; i < n; i++) {
          ly.x[i] = Math.random() * 4096; ly.y[i] = Math.random() * 4096; ly.ph[i] = Math.random() * 6.283;
          ly.z[i] = cfg.far ? 0.04 + Math.random() * 0.06 : i < ly.back ? 0.35 + Math.random() * 0.3 : 0.9 + Math.random() * 0.4;
        }
        this.layers.push(ly);
      }
    }
    update() {
      const L = this.level, t = ++this.t, wind = L.wind || 0;
      this.fogX += 0.12 * (1 + wind);
      for (const ly of this.layers) {
        const c = ly.cfg, n = ly.n, X = ly.x, Y = ly.y, Z = ly.z, PH = ly.ph;
        if (ly.name === 'fireflies') { for (let i = 0; i < n; i++) { X[i] += Math.sin(t * 0.013 + PH[i]) * 0.35 + wind * 0.05; Y[i] += Math.cos(t * 0.017 + PH[i] * 2) * 0.25; } continue; }
        if (ly.name === 'bats') { for (let i = 0; i < n; i++) { X[i] += (0.5 + (i % 3) * 0.2) * (i & 1 ? -1 : 1); Y[i] += Math.sin(t * 0.05 + PH[i]) * 0.3; } continue; }
        if (!c.vx && !c.vy) continue;
        for (let i = 0; i < n; i++) {
          const z = Z[i];
          X[i] += (c.vx + wind * c.wk) * z + (c.sway ? Math.sin(t * 0.03 + PH[i]) * c.sway : 0);
          Y[i] += c.vy * z * (0.8 + (i % 5) * 0.1);
        }
      }
      if (this.rain && L.room) this.splashes(L);
      if (this.sparks && Math.random() < 0.04) L.particles.burst(L.cam.x + Math.random() * J.view.w, L.cam.y + Math.random() * J.view.h * 0.4, 5, { type: 'spark', color: ['#ffe070', '#ffb040'], speed: 2, g: 0.15, life: 30, size: 1, fade: true });
      if (this.lightning) {
        if (this.bolt > 0) this.bolt--;
        if (--this.nextBolt <= 0) { this.nextBolt = 320 + ((Math.random() * 520) | 0); this.bolt = 16; this.boltSeed = (Math.random() * 1e6) | 0; this.thunder = 14 + ((Math.random() * 20) | 0); }
        if (this.thunder > 0 && --this.thunder === 0) J.audio.play('thunder');
      }
    }
    // rain hitting the ground: a couple of tiny crowns a frame on the first surface below the top of the view
    splashes(L) {
      const room = L.room, cam = L.cam, pp = L.particles;
      const ty0 = Math.max(0, Math.floor(cam.y / TS)), ty1 = Math.min(room.h - 1, Math.floor((cam.y + J.view.h) / TS));
      for (let k = 0; k < 2; k++) {
        const wx = cam.x + Math.random() * J.view.w, tx = Math.floor(wx / TS);
        let ty = ty0, tt = 0;
        for (; ty <= ty1; ty++) { tt = room.tileAt(tx, ty); if (SOLID.has(tt) || tt === T.ONEWAY || tt === T.LIQUIDTOP) break; }
        if (ty > ty1 || (ty === ty0 && ty > 0)) continue; // nothing in view, or the view starts inside a wall
        if (tt === T.LIQUIDTOP) { pp.add({ type: 'ripple', x: wx, y: ty * TS + 3, r0: 1, r1: 5, life: 12, color: '#e8f4ff' }); continue; }
        const y = ty * TS - 1;
        pp.add({ type: 'spark', x: wx, y, vx: -0.6, vy: -1.1, g: 0.22, life: 8, len: 1, color: '#d8ecff' });
        pp.add({ type: 'spark', x: wx + 1, y, vx: 0.6, vy: -1.2, g: 0.22, life: 8, len: 1, color: '#b0d0f4' });
      }
    }
    // back = true: the far half, drawn between the parallax background and the terrain
    draw(ctx, cx, cy, back) {
      const vw = J.view.w, vh = J.view.h, t = this.t, M = 12, W = vw + M * 2, H = vh + M * 2;
      if (vw !== this.vw || vh !== this.vh) { const nm = this.names; this.key = ''; this.set(nm); }
      if (back && this.bolt > 0) this.drawBolt(ctx);
      for (const ly of this.layers) {
        const c = ly.cfg, X = ly.x, Y = ly.y, Z = ly.z, PH = ly.ph, cols = c.cols, name = ly.name;
        const i0 = back ? 0 : ly.back, i1 = back ? ly.back : ly.n;
        for (let i = i0; i < i1; i++) {
          const z = Z[i];
          let x = (X[i] - cx * z) % W; if (x < 0) x += W; x = (x - M) | 0;
          let y = (Y[i] - cy * z) % H; if (y < 0) y += H; y = (y - M) | 0;
          const ph = PH[i], near = z > 0.8;
          switch (name) {
            case 'snow': ctx.fillStyle = near ? cols[i & 1] : cols[2]; if (near && i % 3 === 0) ctx.fillRect(x, y, 2, 2); else ctx.fillRect(x, y, 1, 1); break;
            case 'rain': // slanted streaks (the slant follows the fall: one pixel across per four down)
              if (near) { ctx.fillStyle = cols[i & 1]; ctx.fillRect(x + 1, y, 1, 4); ctx.fillRect(x, y + 4, 1, 4); if (i % 3 === 0) ctx.fillRect(x - 1, y + 8, 1, 2); }
              else { ctx.fillStyle = cols[2]; ctx.fillRect(x + 1, y, 1, 2); ctx.fillRect(x, y + 2, 1, 3); } break;
            case 'embers': { if ((t + i * 7) % 11 < 2) break; ctx.fillStyle = cols[(i + (t >> 4)) % 3]; ctx.fillRect(x, y, near && i % 4 === 0 ? 2 : 1, near && i % 4 === 0 ? 2 : 1); break; }
            case 'ash': { const hot = i % 7 === 0; ctx.fillStyle = hot ? ((t >> 3) & 1 ? '#ff8a2a' : '#ffd060') : cols[near ? i % 2 : 2]; ctx.fillRect(x, y, near && i % 3 === 0 ? 2 : 1, 1); break; }
            case 'leaves': case 'petals': {
              const f = Math.floor(t / 6 + ph * 3) & 3;
              ctx.fillStyle = cols[(i + (f >> 1)) % 3];
              if (near && i % 4 === 0) { // a big one close to the lens: two-tone, five pixels
                ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 2, 1); ctx.fillRect(x + (f & 1 ? 1 : -2), y + (f & 2 ? 1 : -1), 2, 1);
                ctx.fillStyle = cols[3]; ctx.fillRect(x - 1 + (f & 1), y + 1, 2, 1); break;
              }
              if (!near) { ctx.fillRect(x, y, f & 1 ? 1 : 2, f & 1 ? 2 : 1); break; }
              if (f === 0) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 2, 1); } else if (f === 1) { ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x, y - 1, 1, 1); } else if (f === 2) { ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x + 1, y, 1, 1); } else { ctx.fillRect(x + 1, y - 1, 1, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x, y + 1, 1, 1); }
              break;
            }
            case 'confetti': { const f = Math.floor(t / 4 + ph * 3) & 3; ctx.fillStyle = cols[i % cols.length]; if (!near) { ctx.fillRect(x, y, 1, 1); break; } if (f === 0) ctx.fillRect(x - 1, y - 1, 3, 2); else if (f === 1) ctx.fillRect(x - 1, y, 3, 1); else if (f === 2) ctx.fillRect(x - 1, y - 1, 2, 2); else ctx.fillRect(x, y - 1, 1, 3); break; }
            case 'dust': case 'motes': case 'pollen': {
              const s = Math.sin(t * 0.02 + ph); if (s < -0.2) break;
              ctx.fillStyle = cols[i % 3]; if (s < 0.3) ctx.globalAlpha = 0.5;
              if (near && i % 5 === 0 && s > 0.75) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } else ctx.fillRect(x, y, near && i % 3 === 0 ? 2 : 1, 1);
              ctx.globalAlpha = 1; break;
            }
            case 'spores': { const s = Math.sin(t * 0.04 + ph); ctx.fillStyle = cols[i % 3]; ctx.fillRect(x, y, 1, 1); if (near && s > 0.7) { ctx.globalAlpha = 0.5; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); ctx.globalAlpha = 1; } break; }
            case 'sand': ctx.fillStyle = cols[near ? i & 1 : 2]; ctx.fillRect(x, y, near ? 3 + (i & 1) : 2, 1); break;
            case 'fireflies': { // slow pulse: dark, ember, glowing (with a halo), ember
              const s = Math.sin(t * 0.045 + ph * 3); if (s < -0.3) break;
              if (s > 0.2) J.art.drawGlow(ctx, x, y, near ? 7 : 4, '#b8f050', near ? 1 : 0.6);
              ctx.fillStyle = s > 0.2 ? cols[0] : cols[2]; ctx.fillRect(x, y, 1, 1);
              if (near && s > 0.6) { ctx.fillStyle = cols[1]; ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x, y - 1, 1, 1); ctx.fillRect(x, y + 1, 1, 1); }
              break;
            }
            case 'bubbles': { ctx.fillStyle = cols[near ? 0 : 2]; if (near && i % 3 === 0) { ctx.globalAlpha = 0.7; J.pxRing(ctx, x, y, 2); ctx.globalAlpha = 1; ctx.fillRect(x - 1, y - 1, 1, 1); } else ctx.fillRect(x, y, 1, 1); break; }
            case 'stars': { y = (y * 0.62) | 0; const s = Math.sin(t * 0.03 + ph * 5); if (s < -0.75) break; ctx.fillStyle = cols[i % 3]; if (s < -0.2) ctx.globalAlpha = 0.5; ctx.fillRect(x, y, 1, 1); if (i % 6 === 0 && s > 0.6) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } ctx.globalAlpha = 1; break; }
            case 'bats': { // little flapping silhouettes high in the sky; every third one is nearer and bigger
              y = 10 + ((y * 0.4) | 0); const up = ((t >> 2) + i * 3) & 3, big = i % 3 === 0;
              ctx.fillStyle = cols[big ? 0 : 1];
              ctx.fillRect(x - 1, y, 3, 2); ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1);
              const wy = up === 0 ? -2 : up === 2 ? 1 : 0, wl = big ? 4 : 2;
              ctx.fillRect(x - 1 - wl, y + wy, wl, 1); ctx.fillRect(x + 2, y + wy, wl, 1);
              if (big) { ctx.fillRect(x - 2, y + (wy >> 1), 1, 1); ctx.fillRect(x + 2, y + (wy >> 1), 1, 1); }
              break;
            }
            case 'sparkle': { // glints that re-seat themselves each cycle
              const cyc = Math.floor((t + i * 9) / 46), f = (t + i * 9) % 46; if (f > 14) break;
              const sx = (J.hash(i, cyc, 3) * vw) | 0, sy = (J.hash(cyc, i, 5) * vh * 0.7) | 0, r = f < 4 ? 1 : f < 10 ? 2 : 1;
              ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - r, sy, r * 2 + 1, 1); ctx.fillRect(sx, sy - r, 1, r * 2 + 1); break;
            }
            default: break;
          }
        }
      }
      if (back && this.fog) this.drawFog(ctx, cx); // behind the terrain: mist hangs in the scenery, never over the ground Jamie stands on
      if (!back && this.bolt > 12) { // sky lightning lights the whole screen (honours the FLASHES option)
        ctx.globalAlpha = (this.bolt > 14 ? 0.55 : 0.25) * J.flashK(); ctx.fillStyle = this.bolt > 14 ? '#ffffff' : '#dce6ff';
        ctx.fillRect(0, 0, vw, vh); ctx.globalAlpha = 1;
      }
    }
    drawFog(ctx, cx) {
      const f = fogTile(), vw = J.view.w, vh = J.view.h, t = this.t;
      for (let k = 0; k < 3; k++) {
        const z = 0.5 + k * 0.35, y = Math.round(vh * (0.4 + k * 0.17) + Math.sin(t * 0.01 + k * 2) * 3);
        const off = (((cx * z + this.fogX * (1 + k * 0.6) + k * 90) % 256) + 256) % 256;
        ctx.globalAlpha = 0.1 + k * 0.05;
        for (let x = -Math.round(off); x < vw; x += 256) ctx.drawImage(f, x, y);
      }
      ctx.globalAlpha = 1;
    }
    drawBolt(ctx) { // a jagged fork in the far sky
      const vw = J.view.w, vh = J.view.h, s = this.boltSeed;
      if (this.bolt < 5 || (this.bolt & 1 && this.bolt < 12)) return;
      let x = Math.round(vw * (0.15 + J.hash(s, 1, 2) * 0.7)), y = 0;
      const end = vh * (0.35 + J.hash(s, 2, 2) * 0.3);
      for (let k = 0; y < end; k++) {
        const nx = x + Math.round((J.hash(s, k, 9) - 0.5) * 22), ny = y + 6 + Math.round(J.hash(k, s, 4) * 10);
        const n = Math.max(Math.abs(nx - x), ny - y);
        for (let j = 0; j <= n; j++) { const px = Math.round(x + (nx - x) * j / n), py = Math.round(y + (ny - y) * j / n); ctx.fillStyle = '#b8c8ff'; ctx.fillRect(px - 1, py, 3, 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(px, py, 1, 1); }
        x = nx; y = ny;
      }
    }
  }
  J.Ambient = Ambient;
  J.AMBIENT_NAMES = Object.keys(AMB).concat(Object.keys(AMB_SPECIAL));

  // ======================= LIQUIDS =======================
  // palettes: [deep, body, light, foam]
  const LIQ = {
    water: ['#1e5ab0', '#2e7ad0', '#5ab0f0', '#c8f0ff'], sea: ['#1a4a9a', '#2a74c8', '#52a8ec', '#d0f4ff'],
    // swamp = bog: olive-brown and matte (never the green of a grassy bank)
    lava: ['#8a1408', '#d0380e', '#ff7a1e', '#ffd860'], swamp: ['#1c180c', '#3a3216', '#5a4e22', '#7e7034'], acid: ['#2a6a12', '#4aa01e', '#8ad83a', '#e0ff8a'],
    choco: ['#3a1c10', '#5e3018', '#8a5028', '#f0dcb0'], poison: ['#2e1048', '#5a1e8a', '#9a4ad8', '#e8b0ff'], ink: ['#08060e', '#16102a', '#3a2a6a', '#8a6ae0'],
    soda: ['#a02a6a', '#d04a90', '#ff8ac0', '#ffe0f0'], mercury: ['#3a3a58', '#6a6a8e', '#a8a8c8', '#f0f0ff'], plasma: ['#0a2a6a', '#1a5ac0', '#30d0f0', '#d0ffff'],
    coolant: ['#0a4a5a', '#128a8a', '#28c0b8', '#c0fff0'], nebula: ['#3a0a5a', '#7a1ea0', '#c040d0', '#ffb0f0'], mirror: ['#2a1a6a', '#5a44c0', '#9a8af0', '#f4ecff'],
  };
  const LIQ_GLOW = { lava: '#ff5a10', acid: '#6ad020', poison: '#8a30d0', plasma: '#30d0f0', nebula: '#c040d0', coolant: '#28c0b8' };
  const THICK = new Set(['lava', 'choco', 'ink', 'swamp']); // syrupy: slow swell, bubbles on the skin, no glints
  J.LIQ = LIQ;
  // instant-kill liquids carry a danger edge: [lip, abyss] = the deep colour pushed toward near-black
  const liqEdgeCache = {};
  function liqEdge(name) {
    let e = liqEdgeCache[name];
    if (e) return e;
    const c = J.hex(LIQ[name][0]), to = (k) => '#' + [6, 3, 12].map((v, i) => Math.round(c[i] + (v - c[i]) * k).toString(16).padStart(2, '0')).join('');
    return (liqEdgeCache[name] = [to(0.6), to(0.82)]);
  }
  // which liquid a room holds: the room's own, else the theme's wish, else the theme's default
  J.liquidOf = (room) => {
    const th = J.tiles.THEMES[room.theme] || {};
    const d = room.def.liquid;
    return LIQ[d] ? d : LIQ[th.liquidWanted] ? th.liquidWanted : LIQ[th.liquid] ? th.liquid : 'water';
  };
  const liqGlowCache = {};
  function liqGlow(color) { // 16 x 14 strip of rising light, dithered, for emissive liquids
    let c = liqGlowCache[color];
    if (c) return c;
    c = liqGlowCache[color] = J.makeCanvas(16, 14);
    const rgb = J.hex(color), img = c.ctx.createImageData(16, 14), d = img.data;
    for (let y = 0; y < 14; y++) for (let x = 0; x < 16; x++) {
      const q = Math.pow((y + 1) / 14, 1.5) * 4; let k = q | 0;
      if (q - k > (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) k++;
      const i = (y * 16 + x) * 4; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = k * 24;
    }
    c.ctx.putImageData(img, 0, 0);
    return c;
  }
  J.drawLiquid = (ctx, room, x0, y0, x1, y1, cx, cy, t) => {
    const name = J.liquidOf(room), pal = LIQ[name], thick = THICK.has(name);
    const sp = thick ? 0.5 : 1; // syrupy liquids roll slower
    // Liquids that kill (all but swim rooms; lava and acid always) get a danger edge: a dark lip over the
    // crest, whitecaps churning on it, and (all but glowing lava) a drop into near-black under the
    // surface, so they read as a deep fall rather than a floor.
    const lethal = !(room.def.swim && name !== 'lava' && name !== 'acid'), edge = lethal ? liqEdge(name) : null, deep = lethal && name !== 'lava';
    let surfY = null, sx0 = 1e9, sx1 = -1e9;
    for (let ty = y0; ty <= y1; ty++) {
      const Y = ty * TS - cy;
      for (let tx = x0; tx <= x1; tx++) {
        const tt = room.tileAt(tx, ty);
        if (tt !== T.LIQUIDTOP && tt !== T.LIQUID) continue;
        let rx = tx; // merge the run of like tiles into wide fills
        while (rx < x1 && room.tileAt(rx + 1, ty) === tt) rx++;
        const X = tx * TS - cx, W = (rx - tx + 1) * TS;
        if (tt === T.LIQUID && deep) { // the deep colour dithers out into the abyss in the row under the surface
          const under = room.tileAt(tx, ty - 1) === T.LIQUIDTOP;
          ctx.fillStyle = edge[1]; ctx.fillRect(X, Y, W, TS);
          if (under) {
            ctx.fillStyle = pal[0]; ctx.fillRect(X, Y, W, 3);
            for (let px = (tx * TS) & 1; px < W; px += 2) ctx.fillRect(X + px, Y + 3, 1, 1);
            for (let px = (tx * TS + 1) & 3; px < W; px += 4) ctx.fillRect(X + px, Y + 5, 1, 1);
            for (let k = tx; k <= rx; k++) if ((k * 7 + ty * 13) % 5 < 2) ctx.fillRect((k - tx) * TS + X + ((t * 0.3 * sp + k * 5) % 13 | 0), Y + 1, 3, 1); // slow current
          }
          tx = rx; continue;
        }
        if (tt === T.LIQUID) {
          ctx.fillStyle = pal[0]; ctx.fillRect(X, Y, W, TS);
          const under = room.tileAt(tx, ty - 1) === T.LIQUIDTOP;
          ctx.fillStyle = pal[1];
          if (under) for (let px = (tx * TS) & 1; px < W; px += 2) ctx.fillRect(X + px, Y, 1, 1); // dithered step from body to deep
          for (let k = tx; k <= rx; k++) { // slow drifting streaks of lighter current
            const h = (k * 7 + ty * 13) % 5;
            if (h < 2) ctx.fillRect((k - tx) * TS + X + ((t * 0.3 * sp + k * 5) % 13 | 0), Y + 4 + h * 5, 3 + h, 1);
            else if (h === 4) ctx.fillRect((k - tx) * TS + X + 12 - ((t * 0.2 * sp + k * 3) % 12 | 0), Y + 11, 2, 1);
          }
          tx = rx; continue;
        }
        if (surfY === null || Y < surfY) surfY = Y;
        if (X < sx0) sx0 = X; if (X + W > sx1) sx1 = X + W;
        const dk = deep ? 10 : 13; // lethal liquids darken sooner under the crest
        ctx.fillStyle = pal[1]; ctx.fillRect(X, Y + 4, W, 12);
        ctx.fillStyle = pal[0]; ctx.fillRect(X, Y + dk, W, 16 - dk);
        for (let px = (tx * TS) & 1; px < W; px += 2) ctx.fillRect(X + px, Y + dk - 1, 1, 1);
        // rolling crest: light band with a foam cap, drawn as runs of equal height
        const wx0 = tx * TS, wave = (wx) => Math.round(Math.sin(wx * 0.35 + t * 0.08 * sp) * 1.5 + Math.sin(wx * 0.13 - t * 0.05 * sp) * 1);
        let runS = 0, runH = 0;
        for (let px = 0; px <= W; px++) {
          const h = px === W ? 99 : wave(wx0 + px);
          if (px === 0) { runH = h; continue; }
          if (h !== runH) {
            ctx.fillStyle = pal[2]; ctx.fillRect(X + runS, Y + 3 + runH, px - runS, Math.max(2, 1 - runH)); // reaches the body even on the highest swell
            ctx.fillStyle = pal[3]; ctx.fillRect(X + runS, Y + 2 + runH, px - runS, 1);
            if (lethal) { ctx.fillStyle = edge[0]; ctx.fillRect(X + runS, Y + 1 + runH, px - runS, 1); }
            runS = px; runH = h;
          }
        }
        if (lethal && !thick) for (let k = tx; k <= rx; k++) { // whitecaps churning along the crest
          const u = (t * 0.35 + J.hash(k, ty, 5) * 64) % 24;
          if (u >= 16) continue;
          const wx = k * TS + (u | 0), h = wave(wx + 1), sx = wx - cx;
          ctx.fillStyle = pal[3]; ctx.fillRect(sx, Y + 1 + h, 3, 1);
          if (u < 3 || u > 13) continue; // a fleck as it forms and fades; a spray cap in between
          ctx.fillRect(sx + 1, Y + h, 1, 1);
          ctx.fillStyle = edge[0]; ctx.fillRect(sx, Y + h, 1, 1); ctx.fillRect(sx + 2, Y + h, 1, 1); ctx.fillRect(sx + 1, Y + h - 1, 1, 1);
        }
        // surface highlights: glints sliding along the swell, and a second soft band beneath
        for (let k = tx; k <= rx; k++) {
          const KX = (k - tx) * TS + X, hsh = J.hash(k, ty, 11);
          ctx.fillStyle = pal[2];
          ctx.fillRect(KX + ((t * 0.12 * sp + hsh * 16) % 16 | 0), Y + 8 + ((k * 3) % 3), 4, 1);
          if (hsh < 0.5) ctx.fillRect(KX + 15 - ((t * 0.09 * sp + hsh * 40) % 16 | 0), Y + 10, 2, 1);
          const g = (t + ((hsh * 97) | 0)) % 97;
          if (!thick && g < 10) { ctx.fillStyle = '#ffffff'; const gx = KX + ((hsh * 12) | 0), gy = Y + 3 + Math.round(Math.sin((k * TS + 8) * 0.35 + t * 0.08) * 1.5); ctx.fillRect(gx, gy, g < 3 || g > 7 ? 1 : 3, 1); if (g >= 3 && g <= 7) ctx.fillRect(gx + 1, gy - 1, 1, 1); }
          if (thick) { // slow bubbles swell and burst on the skin
            const cyc = Math.floor(t / 64 + hsh * 3), bt = (t + ((hsh * 192) | 0)) % 64;
            if (J.hash(k, cyc, 7) < 0.3) {
              const bx = KX + 3 + ((J.hash(cyc, k, 2) * 9) | 0);
              ctx.fillStyle = pal[3];
              if (bt < 40) { const r = bt < 14 ? 1 : 2; ctx.fillRect(bx, Y + 5 - (r >> 1), r + 1, 1); ctx.fillStyle = pal[2]; ctx.fillRect(bx - 1, Y + 6, r + 3, 1); }
              else if (bt < 46) { ctx.fillRect(bx - 2, Y + 3, 1, 1); ctx.fillRect(bx + 3, Y + 3, 1, 1); ctx.fillRect(bx, Y + 1, 1, 1); }
            }
          }
        }
        const gc = LIQ_GLOW[name];
        if (gc) { // emissive liquids light the air just above them
          const g = liqGlow(gc), op = ctx.globalCompositeOperation;
          ctx.globalCompositeOperation = 'lighter';
          for (let k = tx; k <= rx; k++) ctx.drawImage(g, (k - tx) * TS + X, Y - 10 + ((t >> 4) + k & 1));
          ctx.globalCompositeOperation = op;
        }
        tx = rx;
      }
    }
    J.drawLiquid.x0 = sx0; J.drawLiquid.x1 = sx1; // screen-x extent of the surfaces just drawn
    return surfY;
  };

  // ======================= ROOM FLAG: AUTOSCROLL =======================
  // room.def.autoscroll = { speed: px/frame, dir: 'right' | 'up', start, stop, hold }
  //   right: the view's left edge runs from column `start` until its right edge reaches column `stop`.
  //   up:    the view's bottom edge starts at the bottom of row `start` and rises until its top edge
  //          reaches row `stop`.
  // The scroll starts when the camera reaches `start` (or at once, after `hold` frames, when Jamie
  // starts or respawns inside the section). The trailing edge pushes Jamie and crushes him against a
  // wall; he can't leave the view ahead. In an 'up' scroll, dropping out of the bottom is a fall.
  class AutoScroll {
    constructor(level, room, o) {
      this.level = level; this.room = room; this.o = o;
      this.dir = o.dir === 'up' ? 'up' : 'right';
      this.speed = Math.max(0.05, Math.abs(+o.speed || 0.5));
      this.state = 'wait'; this.pos = 0; this.hold = 0; this.lock = false; this.t = 0;
    }
    get on() { return this.state === 'run'; }
    // [first, last] camera position (px) along the scroll axis
    range() {
      const r = this.room, o = this.o;
      if (this.dir === 'right') {
        const max = Math.max(0, r.pxW - J.view.w), a = J.clamp((+o.start || 0) * TS, 0, max);
        return [a, J.clamp(((o.stop === undefined ? r.w - 1 : +o.stop) + 1) * TS - J.view.w, a, max)];
      }
      const top = Math.min(-(r.headroom || 0), r.pxH - J.view.h), max = Math.max(0, r.pxH - J.view.h);
      const a = J.clamp(((o.start === undefined ? r.h - 1 : +o.start) + 1) * TS - J.view.h, top, max);
      return [a, J.clamp((+o.stop || 0) * TS, top, a)];
    }
    begin(pos, hold) { this.state = 'run'; this.pos = pos; this.hold = hold; }
    release() { if (this.lock) { this.level.lockX = undefined; this.lock = false; } }
    update(p) {
      if (this.state === 'done') return;
      const L = this.level, right = this.dir === 'right', [a, b] = this.range(), first = this.t++ === 0;
      const vw = J.view.w, vh = J.view.h, hold = this.o.hold === undefined ? 60 : +this.o.hold;
      if (this.state === 'wait') {
        if (right) {
          if (p.cx >= b + vw) { this.state = 'done'; return; }
          if (first && p.cx > a + vw * 0.3) this.begin(J.clamp(p.cx - vw * 0.3, a, b), hold); // a checkpoint inside: framed on Jamie
          else if (L.cam.x >= a - 0.5) this.begin(J.clamp(L.cam.x, a, b), first ? hold : 0);
        } else {
          if (p.y + p.h <= b) { this.state = 'done'; return; }
          if (first && p.y + p.h < a + vh * 0.75) this.begin(J.clamp(p.y + p.h - vh * 0.75, b, a), hold);
          else if (L.cam.y <= a + 0.5) this.begin(J.clamp(L.cam.y, b, a), first ? hold : 0);
        }
        if (this.state !== 'run') return;
      }
      const live = p.state !== 'dead' && p.state !== 'win' && L.state !== 'win';
      if (!live) return;
      if (this.hold > 0) this.hold--;
      else this.pos = right ? Math.min(b, this.pos + this.speed) : Math.max(b, this.pos - this.speed);
      if (right && (L.lockX === undefined || this.lock)) { L.lockX = this.pos; this.lock = true; } // blink and Jamie's own clamp respect the frame
      if (p.state === 'door') return;
      if (right) {
        const lo = this.pos, hi = lo + vw;
        if (p.x < lo) { p.x = lo; if (p.vx < 0) p.vx = 0; }
        if (p.x + p.w > hi) { p.x = hi - p.w; if (p.vx > 0) p.vx = 0; }
        if (p.x <= lo + 0.5 && this.squeezed(p)) { L.shake(4, 12); p.die('crush'); }
      } else {
        if (p.y < this.pos) { p.y = this.pos; if (p.vy < 0) p.vy = 0; }
        if (p.y > this.pos + vh + 4) p.die('pit');
      }
      if (this.pos === b) { this.state = 'done'; this.release(); }
    }
    // pinned by the trailing edge inside a wall or a solid block?
    squeezed(p) {
      const room = this.room, x0 = Math.floor((p.x + 1) / TS), x1 = Math.floor((p.x + p.w - 1.01) / TS);
      const y0 = Math.floor((p.y + 3) / TS), y1 = Math.floor((p.y + p.h - 3.01) / TS);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const t = room.tileAt(tx, ty);
        if (!SOLID.has(t)) continue;
        if (t === T.CRUMBLE) { const c = room.crumbles.get(room.idx(tx, ty)); if (c && c.gone) continue; }
        return true;
      }
      for (const s of this.level.solids) if (s.solid && !s.dead && p.x + 1 < s.x + s.w && p.x + p.w - 1 > s.x && p.y + 3 < s.y + s.h && p.y + p.h - 3 > s.y) return true;
      return false;
    }
  }
  J.AutoScroll = AutoScroll;

  // ======================= ROOM FLAG: RISING LIQUID =======================
  // room.def.rise = { liquid, speed: px/frame, from: row, to: row, delay: frames, pauses: [[row, frames]], gap }
  // The surface rises smoothly from row `from` to row `to`. Rows it passes are flooded with real
  // liquid tiles, so swimming, surfing, splashes and enemies behave as in any pool; the smooth band
  // between the drawn surface and the flooded rows is painted here with the same crest, and a
  // lethal liquid kills at the drawn surface. A respawn at a checkpoint in the room restarts the
  // flood `gap` rows (default 6) under the checkpoint (or at `from` if that is higher).
  const RISE_SWIM = new Set(['water', 'sea', 'swamp', 'choco', 'soda', 'ink', 'coolant', 'mirror', 'mercury']);
  const FLOODS = new Set([T.EMPTY, T.VINE, T.CHAIN, T.ONEWAY, T.LIQUIDTOP, T.LIQUID]);
  class Rise {
    constructor(level, room, o) {
      this.level = level; this.room = room; this.o = o;
      const d = room.def;
      if (o.liquid && LIQ[o.liquid]) {
        if (d.liquid && d.liquid !== o.liquid) console.warn('rise: room liquid "' + d.liquid + '" replaced by "' + o.liquid + '"');
        d.liquid = o.liquid;
      }
      this.name = J.liquidOf(room);
      if (RISE_SWIM.has(this.name) && d.swim === undefined) d.swim = true; // water lets Jamie swim
      this.lethal = !(d.swim && this.name !== 'lava' && this.name !== 'acid'); // as Player.senseLiquid sees it
      this.speed = Math.max(0.01, +o.speed || 0.3);
      const H = room.h;
      this.top = J.clamp(o.to === undefined ? 0 : +o.to, 0, H - 1);
      let from = J.clamp(o.from === undefined ? H - 1 : +o.from, this.top, H);
      const cp = level.checkpoint;
      if (cp && cp.room === room.name) from = Math.max(this.top, Math.min(from, Math.floor((cp.y - 1) / TS) + (o.gap === undefined ? 6 : +o.gap)));
      this.surf = from * TS + 4; this.end = this.top * TS + 4; this.row = H;
      this.wait = o.delay === undefined ? 60 : Math.max(0, +o.delay);
      this.pauses = (o.pauses || []).map((q) => ({ y: +q[0] * TS + 4, f: +q[1] || 0 })).filter((q) => q.y < this.surf).sort((u, v) => v.y - u.y);
      this.flood(from);
    }
    // flood every row from r down: r carries the surface tiles, the rows under it the body
    flood(r) {
      const room = this.room, w = room.w, tl = room.tiles;
      if (r >= this.row) return;
      for (let y = Math.max(0, r); y < Math.min(this.row, room.h); y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (FLOODS.has(tl[i])) tl[i] = y === r ? T.LIQUIDTOP : T.LIQUID; }
      if (this.row < room.h) for (let x = 0; x < w; x++) { const i = this.row * w + x; if (tl[i] === T.LIQUIDTOP) tl[i] = T.LIQUID; }
      this.row = r;
    }
    update(p) {
      const L = this.level;
      if (p.state === 'dead' || p.state === 'win' || L.state === 'win') return;
      if (this.wait > 0) { if (--this.wait === 0 && this.surf > this.end) L.shake(2, 18); }
      else if (this.surf > this.end) {
        let s = this.surf - this.speed;
        const q = this.pauses[0];
        if (q && s <= q.y) { s = q.y; this.pauses.shift(); this.wait = q.f; }
        this.surf = Math.max(s, this.end);
        const r = Math.ceil((this.surf - 4) / TS - 1e-6); // a row floods once the surface reaches its waterline
        if (r < this.row) this.flood(r);
      }
      // a lethal liquid kills at the surface that is drawn (the flooded tiles lag by up to a row)
      if (this.lethal && p.state !== 'door' && !p.has('surf') && p.y + p.h > this.surf + 2) {
        const pal = LIQ[this.name];
        L.particles.burst(p.cx, this.surf, 16, { color: [pal[3], pal[2]], speed: 3, angle: -Math.PI / 2, spread: 1.4, g: 0.2, life: 30, size: 2 });
        p.die('pit');
      }
    }
    // the band between the smooth surface and the top flooded row, with the shared rolling crest
    draw(ctx, cx, cy, x0, x1) {
      const room = this.room, r = this.row, S = Math.round(this.surf - cy), vh = J.view.h;
      if (S > vh + 4 || S < -16) return;
      const name = this.name, pal = LIQ[name], thick = name === 'lava' || name === 'choco' || name === 'ink', sp = thick ? 0.5 : 1, t = this.level.t;
      const yb = r * TS - cy, gc = LIQ_GLOW[name], op = ctx.globalCompositeOperation;
      for (let tx = x0; tx <= x1; tx++) {
        const up = room.tileAt(tx, r - 1);
        if (SOLID.has(up) || up === T.FAKE) continue;
        const dn = room.tileAt(tx, r), wet = dn === T.LIQUIDTOP || dn === T.LIQUID, bot = wet ? yb + 6 : yb, X = tx * TS - cx;
        if (bot > S) { ctx.fillStyle = pal[1]; ctx.fillRect(X, S, TS, bot - S); }
        // the crest (the same wave as J.drawLiquid, so the band and the flooded rows meet seamlessly)
        let runS = 0, runH = 0;
        for (let px = 0; px <= TS; px++) {
          const wx = tx * TS + px;
          const h = px === TS ? 99 : Math.round(Math.sin(wx * 0.35 + t * 0.08 * sp) * 1.5 + Math.sin(wx * 0.13 - t * 0.05 * sp) * 1);
          if (px === 0) { runH = h; continue; }
          if (h !== runH) {
            ctx.fillStyle = pal[2]; ctx.fillRect(X + runS, S - 1 + runH, px - runS, 2);
            ctx.fillStyle = pal[3]; ctx.fillRect(X + runS, S - 2 + runH, px - runS, 1);
            runS = px; runH = h;
          }
        }
        const hsh = J.hash(tx, 3, 11), gy = S + 4 + (tx * 3) % 3; // a glint sliding along the swell
        if (gy < bot) { ctx.fillStyle = pal[2]; ctx.fillRect(X + ((t * 0.12 * sp + hsh * 16) % 16 | 0), gy, 4, 1); }
        if (gc) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(liqGlow(gc), X, S - 14 + ((t >> 4) + tx & 1)); ctx.globalCompositeOperation = op; }
      }
    }
    // over everything: a tint under a swimmable surface; a warning glow when a lethal one is just off screen
    drawOver(ctx, cx, cy) {
      const vw = J.view.w, vh = J.view.h, S = Math.round(this.surf - cy), pal = LIQ[this.name];
      if (!this.lethal) { if (S < vh) { ctx.globalAlpha = 0.2; ctx.fillStyle = pal[0]; ctx.fillRect(0, Math.max(0, S), vw, vh - Math.max(0, S)); ctx.globalAlpha = 1; } return; }
      const gap = S - vh;
      if (gap <= 0 || gap >= 96 || this.surf <= this.end) return;
      const k = (1 - gap / 96) * (0.75 + 0.25 * Math.sin(this.level.t * 0.15));
      ctx.fillStyle = pal[2];
      for (let i = 0; i < 4; i++) { ctx.globalAlpha = k * (0.08 + i * 0.09); ctx.fillRect(0, vh - 16 + i * 4, vw, 4); }
      ctx.globalAlpha = 1;
    }
  }
  J.Rise = Rise;

  // ======================= SHARED LOOK-UPS =======================
  const DUST = ['#fff6e0', '#e8dcc8', '#c8b8a8'], SPARKLE = ['#ffffff', '#fff0a0', '#ffe060'];
  const shadowCache = {};
  function shadowSprite(w) { // 3-row dithered ellipse: checkered rim, solid heart
    let c = shadowCache[w];
    if (c) return c;
    c = shadowCache[w] = J.makeCanvas(w, 3);
    const x = c.ctx; x.fillStyle = 'rgba(24,10,36,0.42)';
    const row = (y, a, b) => { for (let i = a; i < w - a; i++) if ((i >= b && i < w - b) || ((i + y) & 1)) x.fillRect(i, y, 1, 1); };
    row(0, Math.round(w * 0.2), Math.round(w * 0.34));
    x.fillRect(w > 6 ? 1 : 0, 1, w > 6 ? w - 2 : w, 1);
    row(2, Math.round(w * 0.1), Math.round(w * 0.24));
    return c;
  }
  // darkness: ambient tops out at 80 %, in three steps (ABGR words for the image buffer)
  const DARK_B4 = J.BAYER4 || (J.BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16));
  const DARK_A = [0, Math.round(0.8 * 255 / 3), Math.round(0.8 * 255 * 2 / 3), Math.round(0.8 * 255)].map((al) => ((al << 24) | (16 << 16) | (3 << 8) | 6) >>> 0);
  // terrain whose top edge keeps a rim of light in the dark (fake walls look like ground, so they
  // get one too; hidden blocks never do), and what covers a top edge (no rim under it)
  const RIM_T = new Set([...SOLID, T.ONEWAY, T.FAKE, T.SAND].filter((t) => t !== T.SPIKES && t !== T.SPIKES_DOWN));
  const RIM_COVER = new Set([...RIM_T, T.SPIKES, T.SPIKES_DOWN]);
  const RIM_LIGHT = 0.667; // light on a rim cell: darkness band 1 of 3, steady (no dither)
  let causticCanvas = null;
  function causticTile() { // 64 x 64 tileable net of wavering light lines
    if (causticCanvas) return causticCanvas;
    const c = causticCanvas = J.makeCanvas(64, 64), x = c.ctx, K = Math.PI * 2 / 64;
    x.fillStyle = '#c8f4ff';
    for (let yy = 0; yy < 64; yy++) for (let xx = 0; xx < 64; xx++) {
      const a = Math.sin(xx * K * 2 + Math.sin(yy * K * 3) * 1.6) + Math.sin(yy * K * 3 + Math.sin(xx * K * 2) * 1.8);
      if (Math.abs(a) < 0.16) x.fillRect(xx, yy, 1, 1);
    }
    return c;
  }
  J.shadowSprite = shadowSprite;

  // ======================= LEVEL =======================
  // The level-clear close-up fades the HUD out (L.hudA: 1 = normal, 0 = gone). ui.drawHUD draws at
  // full strength, so it is wrapped once (on the first Level): while fading it is drawn through a
  // cached layer at a stepped alpha; at 0 it is skipped. A drawHUD that handles L.hudA itself can
  // set `drawHUD.honoursHudA = true` and is left alone.
  let hudLayer = null;
  function hookHud() {
    const ui = J.ui, draw = ui && ui.drawHUD;
    if (!draw || draw.honoursHudA) return;
    const wrapped = (ctx, L) => {
      const a = L && L.hudA < 1 ? Math.ceil(L.hudA * 4) / 4 : 1;
      if (a >= 1) return draw(ctx, L);
      if (a <= 0) return;
      const vw = J.view.w, vh = J.view.h;
      if (!hudLayer || hudLayer.width !== vw || hudLayer.height !== vh) hudLayer = J.makeCanvas(vw, vh);
      hudLayer.ctx.clearRect(0, 0, vw, vh);
      draw(hudLayer.ctx, L);
      ctx.globalAlpha = a; ctx.drawImage(hudLayer, 0, 0); ctx.globalAlpha = 1;
    };
    wrapped.honoursHudA = true;
    ui.drawHUD = wrapped;
  }
  const PIT = '#06030c';
  let pitPats = null; // the three dither steps of a pit's edge (CanvasPatterns, made once)
  class Level {
    constructor(index, opts = {}) {
      this.index = index;
      this.def = J.LEVELS[index - 1];
      this.rooms = {};
      this.particles = new Particles(this);
      this.amb = new Ambient(this);
      this.wind = 0; this.flashFx = null; this.slowT = 0;
      this.hudA = 1; this.zoom = 1; this.zoomT = 0; this.closeUp = false; // level-clear close-up (updateClear)
      hookHud();
      this.coinArrive = (q) => { this.particles.add({ type: 'star', x: q.x, y: q.y - 3, life: 10, color: '#ffe27a', size: 2 }); };
      this.cam = new Camera();
      this.t = 0;
      this.freeze = 0;
      this.coins = 0; this.score = 0;
      this.gems = (J.save.gems[index] || [0, 0, 0]).slice();
      this.gemsThisRun = [0, 0, 0];
      this.checkpoint = opts.checkpoint || null;
      this.secretsFound = new Set(opts.secrets || []);
      this.time = 0;
      this.state = 'play';
      this.stateT = 0;
      this.solids = [];
      this.slowmo = 0;
      this.player = new J.Player(this);
      J.session.applyTo(this.player);
      const startRoom = this.checkpoint ? this.checkpoint.room : 'main';
      this.enterRoom(startRoom, this.checkpoint ? { x: this.checkpoint.x, y: this.checkpoint.y } : null);
      this.cam.snap(this, this.player);
      this.messages = [];
    }
    getRoom(name) {
      if (!this.rooms[name]) {
        const r = new Room(this, name, this.def.rooms[name]);
        this.rooms[name] = r;
        for (const s of r.spawns) { const e = J.spawnEntity(this, r, s); if (e) { e.room = r; r.entities.push(e); } }
        r.doors.forEach((d, i) => { d.index = i; const e = new J.Door(this, r, d); e.room = r; r.entities.push(e); });
      }
      return this.rooms[name];
    }
    enterRoom(name, pos) {
      this.room = this.getRoom(name);
      const p = this.player;
      const at = pos || this.room.start || { x: 32, y: 64 };
      p.x = at.x - p.w / 2; p.y = at.y - p.h; p.vx = 0; p.vy = 0;
      this.refreshSolids();
      this.cam.snap(this, p);
      this.roomFlags();
      this.setAmbient();
      J.audio.playSong(this.room.def.music || this.def.music);
    }
    // Ambient layers for the current room: room.def.ambient (string / list; '' for none) wins,
    // else the background style's `particles` (not indoors). Swim rooms always get bubbles.
    setAmbient() {
      const room = this.room, d = room.def;
      const th = J.tiles.THEMES[room.theme] || {};
      let names = d.ambient !== undefined ? d.ambient : d.indoor ? null : (J.bg.get(d.bg || th.bg) || {}).particles;
      names = !names ? [] : Array.isArray(names) ? names.slice() : String(names).split(/[\s,+|]+/);
      names = names.map((n) => AMB_ALIAS[n] || n);
      if (d.ambient === undefined && !d.indoor) for (const n of AMB_EXTRA[d.bg || th.bg] || []) if (!names.includes(n)) names.push(n);
      if (d.swim && !d.rise && !names.includes('bubbles')) names.push('bubbles');
      this.amb.set(names);
    }
    // opt-in room flags (see docs/roster/engine.md): an autoscroll section restarts on every entry;
    // a rising liquid lives with its room (it is rebuilt with the level after a miss)
    roomFlags() {
      const room = this.room, d = room.def;
      if (this.scroll) this.scroll.release();
      this.scroll = d.autoscroll ? new AutoScroll(this, room, d.autoscroll) : null;
      this.rise = d.rise ? room.rise || (room.rise = new Rise(this, room, d.rise)) : null;
    }
    refreshSolids() { this.solids = this.room.entities.filter((e) => (e.solid || e.platform) && !e.dead); }
    get entities() { return this.room.entities; }
    add(e) { e.room = this.room; this.room.entities.push(e); if (e.solid || e.platform) this.solids.push(e); return e; }
    // ----- effects -----
    shake(a, f) { this.cam.kick(a, f); }
    hitstop(n) { this.freeze = Math.max(this.freeze, n); }
    popScore(x, y, amount, color = '#fff6d0') { if (!amount) return; this.score += amount; J.session.score += amount; this.popWord(x, y, String(amount), 40, color); }
    // A pop-up word that would touch a live one stacks above it, 8 px a line (10 for words with a
    // backing strip), so a multi-kill reads 200 / 200 / 200 instead of "20(20(200". Pops rise on an
    // ease-out, so a newer one placed under an older one would catch it up: each height is tested
    // against every live pop over the new pop's whole rise (an older pop's blink-out is ignored).
    popWord(x, y, text, life, color) {
      const list = this.particles.list, w = J.font.width(text) + 2, strip = text.length > 4;
      const near = this.popNear || (this.popNear = []); // live pops that share columns with this one
      near.length = 0;
      for (let i = 0; i < list.length; i++) {
        const q = list[i];
        if (q.stack && q.t >= 0 && q.t < q.life - 8 && Math.abs(q.x - x) * 2 < w + J.font.width(q.text) + 4) near.push(q);
      }
      let dy = 0;
      for (let k = 0; k < 40 && near.length; k++, dy -= 2) {
        let clash = false;
        for (let i = 0; i < near.length && !clash; i++) {
          const q = near[i], gap = strip || q.text.length > 4 ? 10 : 8, n = Math.min(life, q.life - q.t - 8);
          for (let f = 0; f <= n; f += 2) if (Math.abs(y + dy - popRise(life, f) - (q.y - popRise(q.life, q.t + f))) < gap) { clash = true; break; }
        }
        if (!clash) break;
      }
      near.length = 0;
      const o = this.particles.add({ type: 'text', text, x, y: y + dy, life, color });
      if (o) o.stack = true;
      return o;
    }
    // full-screen impact flash: colour, frames, peak alpha (steps down, never a smooth fade).
    // Every flash through here (J.fx.flash, explosions, gems, bell, death...) honours the
    // FLASHES option: alpha x J.flashK() (0.3 when reduced). Callers pass the full-strength alpha.
    flash(color = '#ffffff', frames = 6, alpha = 0.6) { alpha *= J.flashK ? J.flashK() : 1; if (!this.flashFx || this.flashFx.t >= this.flashFx.dur || alpha >= this.flashFx.a) this.flashFx = { color, t: 0, dur: frames, a: alpha }; }
    // brief global slow motion (half speed) for big moments
    slowMotion(frames) { this.slowT = Math.max(this.slowT, frames); }
    popText(x, y, text, color = '#ffe27a') { this.popWord(x, y, text, 60, color); }
    dust(x, y, n = 4, dir = 0) { this.particles.burst(x, y, n, { type: 'smoke', color: DUST, speed: 1.2, angle: dir ? (dir > 0 ? 0 : Math.PI) : -Math.PI / 2, spread: dir ? 1.2 : Math.PI, life: 20, size: 2, drag: 0.9, g: -0.02 }); }
    sparkle(x, y, n = 6, color = SPARKLE) {
      const stars = (n + 1) >> 1;
      this.particles.burst(x, y, stars, { type: 'star', color, speed: 1.6, life: 26, size: n > 8 ? 2 : 1, fade: true, drag: 0.9 });
      if (n - stars > 0) this.particles.burst(x, y, n - stars, { color, speed: 2, life: 24, size: 1, fade: true, drag: 0.92 });
    }
    addCoin(x, y, n = 1) {
      this.coins += n; J.session.coins += n;
      this.score += 10 * n; J.session.score += 10 * n; // no floating "10": the coin itself flies to the HUD
      J.audio.play('coin');
      // the coin itself flies up to the HUD counter
      this.particles.add({ type: 'fly', sprite: 'coin_s', x: x - 3, y: y + 4, vx: J.rr(-2.5, 2.5), vy: J.rr(-3.5, -1.5), tx: (J.view.safeL || 0) + 38, ty: (J.view.safeT || 0) + 13, life: 70, onDone: this.coinArrive });
      while (J.session.coins >= 100) { J.session.coins -= 100; J.session.lives++; J.audio.play('oneup'); this.popText(this.player.x + 6, this.player.y - 16, '1UP', '#9be466'); }
    }
    collectGem(i, x, y) {
      if (!this.gemsThisRun[i]) { this.gemsThisRun[i] = 1; this.gems[i] = 1; J.save.gems[this.index] = this.gems.slice(); J.writeSave(); }
      J.audio.play('gem'); this.hitstop(6);
      this.popScore(x, y, 1000, '#8ee0ff');
      this.particles.burst(x, y, 14, { color: ['#ffffff', '#8ee0ff', '#3a8ee8'], speed: 3, life: 40, size: 2, fade: true, drag: 0.9 });
      J.fx.gemBurst(this, x, y);
      this.flashMessage('STAR GEM ' + (this.gems.reduce((a, b) => a + b, 0)) + '/3');
    }
    foundSecret(id, x, y) {
      if (this.secretsFound.has(id)) return;
      this.secretsFound.add(id);
      J.save.secrets[this.index] = Array.from(new Set([...(J.save.secrets[this.index] || []), id])); J.writeSave();
      J.audio.play('secret');
      this.flashMessage('SECRET FOUND!');
      if (x !== undefined) this.sparkle(x, y, 16, ['#ffffff', '#c890ff', '#8ee0ff']);
    }
    flashMessage(text) { this.messages.push({ text, t: 0 }); }
    // ----- tiles -----
    bumpTile(tx, ty, by) {
      const room = this.room;
      const t = room.tileAt(tx, ty);
      const i = room.idx(tx, ty);
      const x = tx * TS + 8, y = ty * TS;
      const p = by;
      const kill = () => { for (const e of room.entities) if (e.enemy && !e.dead && e.x < x + 10 && e.x + e.w > x - 10 && Math.abs(e.y + e.h - y) < 4) e.hit && e.hit('bump', by); };
      const bump = () => {
        room.bumps.push({ tx, ty, t: 0 }); kill();
        // a puff off each top corner and a little grit knocked loose underneath
        this.particles.add({ type: 'smoke', x: x - 6, y: y - 1, vx: -0.7, vy: -0.8, life: 14, size: 2, color: '#fff6e0' });
        this.particles.add({ type: 'smoke', x: x + 6, y: y - 1, vx: 0.7, vy: -0.8, life: 14, size: 2, color: '#fff6e0' });
        this.particles.add({ type: 'pow', x, y: y + 16, size: 2, color: '#ffe27a' });
      };
      if (t === T.LUCKY || t === T.LUCKYITEM || t === T.HIDDEN) {
        const meta = room.meta.get(i) || {};
        room.setTile(tx, ty, T.USED); bump();
        const it = t === T.LUCKY ? 'coin' : meta.item || 'coin';
        if (t === T.HIDDEN) { this.foundSecret('hidden-' + room.name + '-' + i, x, y); }
        if (it === 'coin') { this.addCoin(x, y); this.add(new J.CoinPop(this, x, y)); }
        else if (it === 'vine') { J.audio.play('vine'); this.growVine(tx, ty - 1); }
        else { J.audio.play('sprout'); this.add(J.makeItem(this, it, x, y + 8, { emerge: true })); this.sparkle(x, y - 2, 6); }
        return true;
      }
      if (t === T.COINBRICK) {
        const meta = room.meta.get(i) || { coins: 1 };
        meta.coins--; room.meta.set(i, meta);
        this.addCoin(x, y); this.add(new J.CoinPop(this, x, y)); bump();
        if (meta.coins <= 0) room.setTile(tx, ty, T.USED);
        return true;
      }
      if (t === T.BRICK) {
        if (p && p.canBreakBricks && p.canBreakBricks()) { this.breakTile(tx, ty); kill(); return true; }
        bump(); J.audio.play('bump'); return true;
      }
      if (t === T.USED || t === T.HARD) { J.audio.play('bump'); return false; }
      J.audio.play('bump');
      return false;
    }
    breakTile(tx, ty) {
      const room = this.room;
      const t = room.tileAt(tx, ty);
      room.setTile(tx, ty, T.EMPTY);
      const x = tx * TS + 8, y = ty * TS + 8;
      const pal = t === T.CRACKED ? J.tiles.THEMES[room.theme].bodyPal : J.tiles.THEMES[room.theme].brick;
      for (let k = 0; k < 4; k++) this.particles.add({ type: 'debris', x: x + (k % 2 ? 4 : -4), y: y + (k > 1 ? 4 : -4), vx: (k % 2 ? 1.5 : -1.5) * J.rr(0.7, 1.3), vy: (k > 1 ? -3 : -5) * J.rr(0.8, 1.1), g: 0.3, life: 60, color: pal[2], color2: pal[0] });
      const pp = this.particles;
      pp.burst(x, y, 6, { type: 'shard', color: [pal[2], pal[1] || pal[2], pal[3] || pal[2]], color2: pal[0], speed: 3.2, speedMin: 1.2, angle: -Math.PI / 2, spread: 2.6, g: 0.28, life: 44, size: 3, fade: true });
      pp.burst(x, y, 4, { type: 'smoke', color: DUST, speed: 1, life: 22, size: 3, drag: 0.9 });
      pp.add({ type: 'pow', x, y, size: 3, color: pal[3] || '#ffffff' });
      J.audio.play('break');
      this.shake(2, 6);
      this.popScore(x, y - 8, 50);
      if (t === T.CRACKED) this.foundSecret('crack-' + room.name + '-' + tx, x, y);
    }
    growVine(tx, ty) { this.add(new J.VineGrow(this, tx, ty)); }
    // ----- flow -----
    useDoor(door) {
      if (this.transition) return;
      const p = this.player;
      p.state = 'door'; p.stateT = 0; p.vx = 0;
      J.audio.play('door');
      this.transition = { kind: 'door', t: 0, door };
    }
    updateTransition() {
      const tr = this.transition;
      tr.t++;
      if (tr.t === 22) {
        const d = tr.door.d;
        const target = this.getRoom(d.to);
        const td = target.doors[d.door || 0];
        this.enterRoom(d.to, td ? { x: td.x * TS + 8, y: (td.y + 1) * TS } : null);
        if (d.secret) this.foundSecret('door-' + d.to, this.player.cx, this.player.y);
      }
      if (tr.t >= 44) { this.transition = null; this.player.state = 'normal'; }
    }
    win(goal) {
      const p = this.player;
      if (p.state === 'win') return;
      p.state = 'win'; p.stateT = 0; p.vx = 0; p.vy = Math.max(p.vy, 0); p.invincible = 0; p.mega = 0; p.iframes = 0;
      if (goal) { p.x = goal.x - p.w - 1; }
      J.audio.stopSong(); J.audio.setRate(1); J.audio.play('bell');
      this.state = 'win'; this.stateT = 0; // the clear jingle starts at frame 36 (update), in step with the dance
      this.shake(2, 10);
      this.particles.burst(p.cx, p.y, 16, { color: ['#ffe27a', '#ffffff', '#ff9ad8', '#8ee0ff'], speed: 3.5, life: 50, size: 2, fade: true, drag: 0.95 });
      this.particles.burst(p.cx, p.y, 14, { type: 'star', color: ['#ffe27a', '#ffffff', '#ff9ad8', '#8ee0ff'], speed: 3, life: 44, size: 2, fade: true, drag: 0.94 });
      this.flash('#fff6d0', 5, 0.35);
    }
    onPlayerDeath() { if (!this.over) { this.over = 'dead'; } }
    // Level-clear close-up: when Jamie turns to the camera ('front') the HUD fades out (stepped) and the
    // camera centres him; on the thumbs-up the view punches in to 2x (eased over 10 frames, then exact)
    updateClear(p) {
      const ph = p.win && p.win.phase;
      if (ph !== 'front' && ph !== 'thumb') return;
      this.closeUp = true;
      this.hudA = Math.max(0, this.hudA - 1 / 12);
      if (ph === 'thumb' && this.zoomT < 10) { this.zoomT++; const u = this.zoomT / 10; this.zoom = 2 - (1 - u) * (1 - u) * (1 - u); }
    }
    // the close-up's zoomed frame (camera.zx/zy, see Camera.closeUp) blown up to fill the view, nearest-neighbour
    drawZoom(ctx) {
      const z = this.zoom, cam = this.cam, vw = J.view.w, vh = J.view.h;
      const sw = vw / z, sh = vh / z, cw = Math.ceil(sw), ch = Math.ceil(sh);
      const sx = J.clamp(Math.round(cam.zx) - Math.round(cam.x), 0, vw - cw), sy = J.clamp(Math.round(cam.zy) - Math.round(cam.y), 0, vh - ch);
      let c = this.zoomCanvas;
      if (!c || c.width !== vw || c.height !== vh) c = this.zoomCanvas = J.makeCanvas(vw, vh);
      c.ctx.clearRect(0, 0, cw, ch);
      c.ctx.drawImage(ctx.canvas, sx, sy, cw, ch, 0, 0, cw, ch);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(c, 0, 0, sw, sh, 0, 0, vw, vh);
    }
    // ----- main update -----
    update() {
      // global slow motion: every other tick is skipped (button presses on a skipped tick are kept)
      if (this.slowT > 0 && (--this.slowT & 1)) {
        const pr = J.input.pressed, pd = this.pend || (this.pend = {});
        for (const k in pr) if (pr[k]) { pd[k] = true; this.pendAny = true; }
        this.cam.updateShake();
        return;
      }
      if (this.pendAny) { const pr = J.input.pressed, pd = this.pend; for (const k in pd) if (pd[k]) { pr[k] = true; pd[k] = false; } this.pendAny = false; }
      if (this.state === 'play' || this.state === 'boss') this.time++;
      this.t++;
      if (this.flashFx && ++this.flashFx.t >= this.flashFx.dur) this.flashFx = null;
      this.wind = Math.sin(this.t * 0.004) * 0.45 + Math.sin(this.t * 0.0113 + 1) * 0.3 + (this.room.def.wind || 0);
      for (const m of this.messages) m.t++;
      if (this.messages.length && this.messages[0].t >= 120) this.messages = this.messages.filter((m) => m.t < 120); // (no new array on quiet frames)
      if (this.freeze > 0) { this.freeze--; if (this.player) this.watchPlayer(this.player); this.particles.update(); this.cam.updateShake(); if (J.input.pressed.jump && this.player) this.player.buffer = J.PHYS.BUFFER; return; } // keep jump presses during hit-stop
      if (this.state === 'win') {
        this.stateT++;
        // the dance (player.updateScripted) counts its beats from frame 36: the jingle starts on that
        // frame, so hit-stop, slow motion or a hitch can never pull the two apart
        if (this.stateT === 36) J.audio.playSong('clear');
        if (this.stateT > 336 && !this.over) this.over = 'win'; // the thumbs-up (frame 228) holds ~1.8 s before the fade
      }
      if (this.transition) { this.updateTransition(); this.particles.update(); this.cam.update(this, this.player); return; }
      const room = this.room;
      const p = this.player;
      if (this.slowmo > 0) this.slowmo--;
      p.update();
      if (this.state === 'win') this.updateClear(p);
      if (this.scroll) this.scroll.update(p);
      if (this.rise) this.rise.update(p);
      this.wetCheck(p, room);
      // slowFoes: the clock block (src/blocks.js) slows foes, their shots and hazards marked slowable
      const slow = this.slowmo > 0 || this.slowFoes > 0;
      for (const e of room.entities) {
        if (e.dead) continue;
        if (slow && (e.enemy || (this.slowFoes > 0 && (e.enemyShot || e.slowable))) && (this.t % 5 < 3)) { if (e.anim) e.anim(); continue; }
        if (!e.awake) { if (e.x + e.w > this.cam.x - 48 && e.x < this.cam.x + J.view.w + 48 && e.y < this.cam.y + J.view.h + 64 && e.y + e.h > this.cam.y - 96) e.awake = true; else if (!e.alwaysAwake) continue; }
        e.update();
        if (e.vy > 0.5 || e._wet) this.wetCheck(e, room);
        if (e.enemy && e.y > room.pxH + 64) e.dead = true;
      }
      if (room.entities.some((e) => e.dead)) { room.entities = room.entities.filter((e) => !e.dead); this.refreshSolids(); }
      // tiles: bumps and crumbles
      if (room.bumps.length) { for (const b of room.bumps) b.t++; room.bumps = room.bumps.filter((b) => b.t < 10); }
      for (const [i, c] of room.crumbles) {
        c.t++;
        if (!c.gone && c.t > 34) { c.gone = true; c.t = 0; const tx = i % room.w, ty = (i / room.w) | 0; J.audio.play('crumble'); for (let k = 0; k < 5; k++) this.particles.add({ type: 'debris', x: tx * TS + 3 + k * 3, y: ty * TS + 4, vx: J.rr(-0.8, 0.8), vy: J.rr(-1, 0.5), g: 0.25, life: 40, color: '#a0e4ff', color2: '#2a6aa0' }); }
        else if (c.gone && c.t > 200) { const tx = i % room.w, ty = (i / room.w) | 0; if (!J.overlap(p, { x: tx * TS, y: ty * TS, w: TS, h: TS })) room.crumbles.delete(i); }
      }
      this.watchPlayer(p);
      this.particles.update();
      this.ambient();
      this.cam.update(this, p);
    }
    // Jamie's own code plays the sounds; the world adds the visual punch when he is hit or downed
    watchPlayer(p) {
      const st = p.state, was = this.pState;
      this.pState = st;
      if (st === was || was === undefined) return;
      const x = p.x + p.w / 2, y = p.y + p.h / 2;
      if (st === 'hurt') {
        J.fx.hitSpark(this, x, y, '#ff6a7a', 1);
        this.particles.add({ type: 'shock', x, y, r0: 3, r1: 18, life: 12, color: '#ffffff', color2: '#ff6a7a' });
        this.cam.addTrauma(0.22); this.flash('#ff3050', 4, 0.16);
      } else if (st === 'dead' && p.deathKind !== 'pit') {
        this.flash('#ffffff', 6, 0.45); this.cam.addTrauma(0.35);
        J.fx.shockwave(this, x, y, 34, '#ffffff', '#ff6a7a');
        this.particles.burst(x, y, 10, { type: 'star', color: ['#ffffff', '#ffe27a', '#ff9ad8'], speed: 3, speedMin: 1.4, life: 34, size: 2, fade: true, drag: 0.92 });
        this.particles.add({ type: 'pow', x, y, size: 4, color: '#ff6a7a' });
      }
    }
    // things dropping into (or bursting out of) a liquid throw up a splash column
    wetCheck(e, room) {
      const tx = Math.floor((e.x + e.w / 2) / TS), ty = Math.floor((e.y + e.h - 3) / TS);
      const t = room.tileAt(tx, ty), wet = t === T.LIQUIDTOP || t === T.LIQUID;
      if (wet === !!e._wet) return;
      e._wet = wet;
      if (e.noSplash || e.projectile && !wet) return;
      let sy = ty; while (sy > ty - 3 && room.tileAt(tx, sy) === T.LIQUID) sy--;
      if (wet && room.tileAt(tx, sy) !== T.LIQUIDTOP) return; // deep under water: no surface to break
      if (!wet) { const b = room.tileAt(tx, ty + 1); if (b !== T.LIQUIDTOP && b !== T.LIQUID) return; sy = ty + 1; }
      J.fx.splash(this, e.x + e.w / 2, sy * TS + 4, J.liquidOf(room), wet ? J.clamp((e.w + Math.abs(e.vy || 0) * 3) / 22, 0.5, 1.6) : 0.5);
    }
    // per-frame atmosphere: wind-blown ambient layers, and life on any liquid in view
    ambient() {
      this.amb.update();
      const room = this.room;
      if ((this.t & 7) !== 0) return;
      // pick a random column on screen; if it holds a liquid surface, let it do something
      const tx = Math.floor((this.cam.x + Math.random() * J.view.w) / TS);
      const y0 = Math.max(0, Math.floor(this.cam.y / TS)), y1 = Math.min(room.h - 1, Math.floor((this.cam.y + J.view.h) / TS));
      for (let ty = y0; ty <= y1; ty++) {
        if (room.tileAt(tx, ty) !== T.LIQUIDTOP) continue;
        const name = J.liquidOf(room), pal = LIQ[name], x = tx * TS + Math.random() * 16, y = ty * TS + 4, pp = this.particles;
        if (name === 'lava') { pp.add({ type: 'ember', x, y, vx: J.rr(-0.3, 0.3), vy: J.rr(-1.6, -0.6), g: -0.005, life: 50 + Math.random() * 40, size: Math.random() < 0.3 ? 2 : 1 }); if (Math.random() < 0.25) pp.add({ type: 'smoke', x, y: y - 2, vy: -0.5, life: 40, size: 3, color: '#4a2a30', g: -0.01 }); }
        else if (name === 'acid' || name === 'poison') pp.add({ type: 'bubble', x, y: y - 1, vy: -0.4, life: 40 + Math.random() * 30, size: Math.random() < 0.5 ? 1 : 2, color: pal[3] });
        else if (name === 'choco' || name === 'ink' || name === 'swamp') { if (Math.random() < 0.4) pp.add({ type: 'bubble', x, y: y - 1, vy: -0.2, life: 26, size: 2, color: pal[2] }); }
        else if (Math.random() < 0.5) pp.add({ type: 'star', x, y: y - 2, life: 16, color: pal[3], size: 1 });
        break;
      }
    }
    // ----- drawing -----
    // Bottomless pits read as deadly: just under the lip of the lower bank (below its grass/cap), each open
    // column steps through a 6 px ordered dither into solid black. Drawn in world space, so the dither stays
    // put and nothing floats above the ground when the camera rides high; it starts no higher than the last
    // 4 rows of the authored map.
    drawPitShade(ctx, room, cx, cy) {
      if (!room.pits) {
        room.pits = [];
        const y = room.h - 1, W = room.w, solid = (x, r) => SOLID.has(room.tiles[r * W + x]);
        for (let x = 0; x < W; x++) {
          if (room.tiles[y * W + x] !== T.EMPTY) continue;
          const last = room.pits[room.pits.length - 1];
          if (last && last[1] === x - 1) last[1] = x; else room.pits.push([x, x, 0]);
        }
        const lip = (x) => { if (x < 0 || x >= W || !solid(x, y)) return -1; let r = y; while (r > 0 && solid(x, r - 1)) r--; return r * TS; };
        for (const p of room.pits) { const a = Math.max(lip(p[0] - 1), lip(p[1] + 1)); p[2] = Math.max(a < 0 ? room.pxH - 32 : a, (room.baseH || room.h) * TS - 64); }
      }
      if (!room.pits.length) return;
      const vw = J.view.w, vh = J.view.h, bot = Math.max(room.pxH, cy + vh) + 1;
      if (!pitPats) pitPats = [4, 8, 12].map((n) => { const c = J.makeCanvas(4, 4); c.ctx.fillStyle = PIT; for (let i = 0; i < 16; i++) if (B4[i] < n) c.ctx.fillRect(i & 3, i >> 2, 1, 1); return ctx.createPattern(c, 'repeat'); });
      ctx.save(); ctx.translate(-cx, -cy);
      for (const [x0, x1, top] of room.pits) {
        const X = x0 * TS, W = (x1 - x0 + 1) * TS;
        if (X + W < cx || X > cx + vw || top > cy + vh) continue;
        for (let k = 0; k < 3; k++) { ctx.fillStyle = pitPats[k]; ctx.fillRect(X, top + 4 + k * 2, W, 2); }
        ctx.fillStyle = PIT; ctx.fillRect(X, top + 10, W, bot - top - 10);
      }
      ctx.restore();
    }
    draw(ctx) {
      const room = this.room, cam = this.cam;
      const cx = cam.ix, cy = cam.iy;
      const th = J.tiles.THEMES[room.theme];
      const maxCamY = Math.max(0, (room.baseH || room.h) * TS - J.view.h); // parallax anchored to the authored map
      J.bg.draw(ctx, room.def.bg || th.bg, cx, cy, maxCamY, this.t / 60);
      const bgInfo = J.bg.get(room.def.bg || th.bg) || {};
      if (bgInfo.heat) this.shimmer(ctx, Math.round(J.view.h * 0.42), Math.round(J.view.h * 0.86), 2); // hot air over the far scenery
      if (bgInfo.shafts) this.drawShafts(ctx);
      this.amb.draw(ctx, cx, cy, true);
      // terrain back + front (prerendered). On touch screens the frame may run past the left edge of
      // a wide room (Jamie stays clear of the d-pad): the parallax fills that margin and the room's
      // edge column carries on out to the screen edge, so it reads as more of the world, not a void.
      const margin = cx < 0 && room.pxW > J.view.w;
      ctx.drawImage(room.backCanvas, cx, cy, J.view.w, J.view.h, 0, 0, J.view.w, J.view.h);
      if (margin) this.edgeColumn(ctx, room.backCanvas, cx, cy);
      // entities behind terrain (vines, doors, decor)
      for (const e of room.entities) if (e.layer === 'back' && !e.dead) e.draw(ctx, cx, cy);
      this.drawPitShade(ctx, room, cx, cy);
      ctx.drawImage(room.terrainCanvas, cx, cy, J.view.w, J.view.h, 0, 0, J.view.w, J.view.h);
      if (margin) this.edgeColumn(ctx, room.terrainCanvas, cx, cy);
      // dynamic tiles
      const x0 = Math.max(0, Math.floor(cx / TS)), x1 = Math.min(room.w - 1, Math.floor((cx + J.view.w) / TS));
      const y0 = Math.max(0, Math.floor(cy / TS)), y1 = Math.min(room.h - 1, Math.floor((cy + J.view.h) / TS));
      const S = room.sprites;
      const lanternOn = !!this.player.lantern;
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const t = room.tiles[ty * room.w + tx];
        if (!DYNAMIC.has(t)) continue;
        let X = tx * TS - cx, Y = ty * TS - cy;
        const b = room.bumps.find((bb) => bb.tx === tx && bb.ty === ty);
        if (b) Y -= Math.round(Math.sin((b.t / 10) * Math.PI) * 5);
        switch (t) {
          case T.BRICK: case T.COINBRICK: ctx.drawImage(S.brick, X, Y); break;
          case T.LUCKY: case T.LUCKYITEM: { const f = Math.floor(this.t / 8) % 12; ctx.drawImage(S.lucky[f < 3 ? f : 3], X, Y); break; }
          case T.USED: ctx.drawImage(S.used, X, Y); break;
          case T.CRUMBLE: {
            const c = room.crumbles.get(ty * room.w + tx);
            if (c && c.gone) { if (c.t > 170) { ctx.globalAlpha = (c.t - 170) / 30; ctx.drawImage(S.crumble[0], X, Y); ctx.globalAlpha = 1; } break; }
            const stg = c ? Math.min(2, Math.floor(c.t / 12)) : 0;
            ctx.drawImage(S.crumble[stg], X + (c ? Math.round(Math.sin(c.t * 1.7) * (stg + 0.5)) : 0), Y);
            break;
          }
          case T.CRACKED: ctx.drawImage(S.cracked, X, Y); break;
          case T.FAKE: {
            const pp = this.player;
            const inside = pp.x + pp.w > tx * TS - 24 && pp.x < tx * TS + TS + 24 && pp.y + pp.h > ty * TS - 24 && pp.y < ty * TS + TS + 24;
            const near = inside && J.overlap(pp, { x: tx * TS - 20, y: ty * TS - 20, w: TS + 40, h: TS + 40 });
            ctx.globalAlpha = near ? 0.35 : lanternOn && Math.hypot(pp.x - tx * TS, pp.y - ty * TS) < 90 ? 0.75 : 1;
            ctx.drawImage(S.fake, X, Y); ctx.globalAlpha = 1; break;
          }
          case T.CONV_L: case T.CONV_R: { const f = Math.floor(this.t / 4) % 4; ctx.drawImage(S.conv[t === T.CONV_R ? f : 3 - f], X, Y); break; }
          case T.SAND: { // sinking sand: darker than solid ground, slowly drawn downward
            const top = room.tileAt(tx, ty - 1) !== T.SAND;
            ctx.fillStyle = '#a8642e'; ctx.fillRect(X, Y, TS, TS);
            const drift = (this.t * 0.15) | 0;
            for (let k = 0; k < 4; k++) { // swirl streaks sink and wrap within the tile
              const yy = ((k * 4 + drift + tx * 3) % 16), xx = ((k * 7 + tx * 5) % 12);
              ctx.fillStyle = '#c8803e'; ctx.fillRect(X + xx, Y + yy, 4, 1);
              ctx.fillStyle = '#7a4222'; ctx.fillRect(X + xx + 1, Y + ((yy + 1) % 16), 3, 1);
            }
            if (top) {
              ctx.fillStyle = '#5a2a1a'; ctx.fillRect(X, Y, TS, 1);
              ctx.fillStyle = '#ffd283'; ctx.fillRect(X, Y + 1, TS, 1);
              ctx.fillStyle = '#e8a458'; ctx.fillRect(X, Y + 2, TS, 1);
              const dp = ((this.t >> 4) + tx * 5) % 12; // a dimple drifting across the surface
              ctx.fillStyle = '#7a4222'; ctx.fillRect(X + dp + 1, Y + 2, 3, 1); ctx.fillRect(X + dp, Y + 1, 1, 1); ctx.fillRect(X + dp + 4, Y + 1, 1, 1);
            }
            ctx.fillStyle = '#5a2a1a';
            if (!SOLID.has(room.tileAt(tx - 1, ty)) && room.tileAt(tx - 1, ty) !== T.SAND) ctx.fillRect(X, Y, 1, TS);
            if (!SOLID.has(room.tileAt(tx + 1, ty)) && room.tileAt(tx + 1, ty) !== T.SAND) ctx.fillRect(X + TS - 1, Y, 1, TS);
            break;
          }
          case T.HIDDEN: {
            if (lanternOn) { const pp = this.player; const d = Math.hypot(pp.x + 6 - tx * TS - 8, pp.y + 10 - ty * TS - 8); if (d < 96) { ctx.globalAlpha = 0.25 + 0.2 * Math.sin(this.t * 0.15); ctx.drawImage(S.lucky[3], X, Y); ctx.globalAlpha = 1; } }
            break;
          }
          default: break;
        }
      }
      const surfY = J.drawLiquid(ctx, room, x0, y0, x1, y1, cx, cy, this.t);
      if (this.rise) this.rise.draw(ctx, cx, cy, x0, x1);
      // entities
      this.drawShadows(ctx, cx, cy);
      this.particles.draw(ctx, cx, cy, 'under');
      for (const e of room.entities) if (e.layer !== 'back' && e.layer !== 'front' && !e.dead) e.draw(ctx, cx, cy);
      this.player.draw(ctx, cx, cy);
      for (const e of room.entities) if (e.layer === 'front' && !e.dead) e.draw(ctx, cx, cy);
      if (!room.dark) this.drawGlows(ctx, cx, cy, 1);
      this.particles.draw(ctx, cx, cy, 'over');
      this.amb.draw(ctx, cx, cy, false);
      // heat haze rising off lava
      if (surfY !== null && J.liquidOf(room) === 'lava') this.shimmer(ctx, Math.max(0, surfY - 44), Math.min(J.view.h, surfY + 2), 1, J.drawLiquid.x0 - 24, J.drawLiquid.x1 + 24);
      if (this.rise) this.rise.drawOver(ctx, cx, cy);
      else if (room.def.swim) this.drawUnderwater(ctx, cx, cy);
      if (room.dark) { this.drawDarkness(ctx, cx, cy); this.drawPickupsLit(ctx, cx, cy); this.drawGlows(ctx, cx, cy, 0.7); }
      // frame areas outside a room narrower than the screen (a wide room's touch margin is drawn above)
      if (cx < 0 && !margin) { ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, -cx, J.view.h); ctx.fillStyle = '#2a1631'; ctx.fillRect(-cx - 2, 0, 2, J.view.h); }
      if (cx + J.view.w > room.pxW) { const x = room.pxW - cx; ctx.fillStyle = '#140c1c'; ctx.fillRect(x, 0, J.view.w - x, J.view.h); ctx.fillStyle = '#2a1631'; ctx.fillRect(x, 0, 2, J.view.h); }
      if (this.slowmo > 0) { ctx.fillStyle = 'rgba(80,120,255,0.12)'; ctx.fillRect(0, 0, J.view.w, J.view.h); }
      const fl = this.flashFx;
      if (fl) { // impact flash: full strength for the first third, then two steps down
        const u = fl.t / fl.dur;
        ctx.globalAlpha = fl.a * (u < 0.34 ? 1 : u < 0.67 ? 0.55 : 0.25);
        ctx.fillStyle = fl.color; ctx.fillRect(0, 0, J.view.w, J.view.h); ctx.globalAlpha = 1;
      }
      if (this.zoom > 1 && this.cam.zx !== undefined) this.drawZoom(ctx);
    }
    // A prerendered layer's edge column, repeated leftward over the margin left of x = 0. Column 0 is
    // drawn with an edge against the room's outside, so each tile row copies the first of columns 1-4
    // whose 3 x 3 neighbourhood matches column 0's (an inner tile, no seam), else column 0 itself.
    edgeColumn(ctx, layer, cx, cy) {
      const room = this.room, h = room.h, vh = J.view.h;
      let src = room.edgeSrc;
      if (!src) {
        const w = room.w, T0 = room.tiles, B = room.bg;
        src = room.edgeSrc = new Uint8Array(h);
        const same = (c, y) => y < 0 || y >= h || (T0[y * w + c] === T0[y * w] && B[y * w + c] === B[y * w]);
        for (let y = 0; y < h; y++) for (let c = 1; c <= 4 && c + 1 < w; c++) {
          let ok = true;
          for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) ok = same(c + dx, y + dy);
          if (ok) { src[y] = c; break; }
        }
      }
      const y0 = Math.max(0, Math.floor(cy / TS)), y1 = Math.min(h - 1, Math.floor((cy + vh) / TS));
      for (let a = y0; a <= y1;) { // runs of rows that copy the same column
        let b = a;
        while (b < y1 && src[b + 1] === src[a]) b++;
        const sy = a * TS, sh = (b - a + 1) * TS;
        // (from column 0 itself when an inner column matched: that hides its outside edge too)
        for (let x = src[a] ? -cx : -cx - TS; x > -TS; x -= TS) ctx.drawImage(layer, src[a] * TS, sy, TS, sh, x, sy - cy, TS, sh);
        a = b + 1;
      }
    }
    // Heat shimmer: rows y0..y1 of what is on screen so far are re-drawn a pixel left or right in a
    // rolling wave. One copy of the band to a scratch canvas, then cheap row blits from it.
    // xa..xb (optional) limits the wobble to a span of columns (the air over a lava pool).
    shimmer(ctx, y0, y1, step, xa = 0, xb = J.view.w) {
      const vw = J.view.w, h = y1 - y0;
      xa = Math.max(1, Math.round(xa)); xb = Math.min(vw - 1, Math.round(xb));
      const ww = xb - xa;
      if (h < 4 || ww < 4) return;
      let s = this.shimCanvas;
      if (!s || s.width < vw || s.height < h) s = this.shimCanvas = J.makeCanvas(vw, Math.max(h, 64));
      s.ctx.drawImage(ctx.canvas, xa - 1, y0, ww + 2, h, 0, 0, ww + 2, h);
      const t = this.t;
      for (let y = 0; y < h; y += step) {
        const d = Math.round(Math.sin(y * 0.55 - t * 0.12) * 0.75 + Math.sin(y * 0.21 + t * 0.07) * 0.5);
        if (d) ctx.drawImage(s, 1, y, ww, step, xa + d, y0 + y, ww, step);
      }
    }
    // Soft contact shadows: a small dithered ellipse on the ground under Jamie, foes and items,
    // shrinking as they rise. Cached per width.
    drawShadows(ctx, cx, cy) {
      const room = this.room, vw = J.view.w, vh = J.view.h;
      const one = (e, force) => {
        const ex = e.x + e.w / 2 - cx;
        if (ex < -20 || ex > vw + 20) return;
        const bottom = e.y + e.h;
        let gy = -1;
        if (e.onGround) gy = bottom;
        else {
          const tx = Math.floor((e.x + e.w / 2) / TS), ty0 = Math.floor((bottom - 1) / TS);
          for (let k = 1; k <= 5; k++) { const t = room.tileAt(tx, ty0 + k); if (SOLID.has(t) || t === T.ONEWAY) { gy = (ty0 + k) * TS; break; } if (t === T.LIQUIDTOP || t === T.LIQUID) break; }
          if (gy < 0 && !force) return;
        }
        if (gy < 0) return;
        const hgt = gy - bottom; if (hgt > 80 || hgt < -2) return;
        const Y = gy - cy; if (Y < 0 || Y > vh) return;
        const wd = Math.max(4, Math.min(40, Math.round((e.shadowW || e.w) * 0.95 * (1 - hgt / 110)))) & ~1;
        const s = shadowSprite(wd), X = Math.round(ex) - (wd >> 1);
        let a = 0, b = wd;
        if (!(e.onGround && e.ground)) { // on tiles: clip at a ledge so no shadow hangs over a drop
          const wl = X + cx, gty = Math.floor(gy / TS), ok = (wx) => { const t = room.tileAt(Math.floor(wx / TS), gty); return SOLID.has(t) || t === T.ONEWAY; };
          if (!ok(wl)) a = (Math.floor(wl / TS) + 1) * TS - wl;
          if (!ok(wl + wd - 1)) b = Math.floor((wl + wd - 1) / TS) * TS - wl;
          if (b - a < 3) return;
        }
        ctx.drawImage(s, a, 0, b - a, 3, X + a, Y, b - a, 3);
      };
      for (const e of room.entities) {
        if (e.dead || e.noShadow) continue;
        if (e.enemy) { if ((e.gravity || e.shadow) && !e.dying && !e.flatT) one(e); }
        else if (e.shadow || (e.kind === 'item' && !e.emerge) || e.loose) one(e);
      }
      const p = this.player;
      if (p.state !== 'dead' && !p.swimming && !(p.iframes > 0 && Math.floor(p.iframes / 3) % 2 === 0)) one(p);
    }
    // Emissive things bloom: an additive, pre-rendered, dithered halo keyed by e.light (radius),
    // e.lightColor (default warm) and e.glow === false to opt out.
    drawGlows(ctx, cx, cy, k) {
      const vw = J.view.w, vh = J.view.h, fl = (this.t >> 2) & 1;
      const op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      for (const e of this.room.entities) {
        if (!e.light || e.dead || e.glow === false) continue;
        const ex = Math.round(e.x + (e.w || 0) / 2 - cx), ey = Math.round(e.y + (e.h || 0) / 2 - cy);
        if (ex < -40 || ey < -40 || ex > vw + 40 || ey > vh + 40) continue;
        const r = Math.max(6, Math.min(40, Math.round(e.light * 0.5))) + fl;
        const g = J.art.glow(r, e.lightColor || '#ffb24a', k);
        ctx.drawImage(g, ex - r, ey - r);
      }
      const p = this.player;
      if (p.lantern) { const g = J.art.glow(60 + fl, '#ffcf6a', 0.5); ctx.drawImage(g, Math.round(p.x + 6 - cx) - (g.width >> 1), Math.round(p.y + 10 - cy) - (g.height >> 1)); }
      ctx.globalCompositeOperation = op;
    }
    // Dark rooms: pickups (e.pickup: coins, power-up items) are drawn again over the darkness at
    // 75 %, so a trail of coins still reads outside the light. They are not lights: nothing around
    // them is lit. An entity may give drawLit(ctx, cx, cy) for a plainer redraw than draw().
    drawPickupsLit(ctx, cx, cy) {
      const vw = J.view.w, vh = J.view.h;
      for (const e of this.room.entities) {
        if (!e.pickup || e.dead || e.x + e.w < cx - 8 || e.x > cx + vw + 8 || e.y + e.h < cy - 8 || e.y > cy + vh + 8) continue;
        ctx.globalAlpha = 0.75;
        if (e.drawLit) e.drawLit(ctx, cx, cy); else e.draw(ctx, cx, cy);
      }
      ctx.globalAlpha = 1;
    }
    // Swim rooms: a cool tint over everything and a band of rippling caustic light near the top
    // (fixed to the room's top, or the screen's when deeper) that thins out in 12-px steps.
    drawUnderwater(ctx, cx, cy) {
      const vw = J.view.w, vh = J.view.h, t = this.t;
      const pal = LIQ[J.liquidOf(this.room)];
      ctx.globalAlpha = 0.2; ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, vw, vh); ctx.globalAlpha = 1;
      const c = causticTile(), op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      const top = Math.max(0, -cy), band = Math.round(vh * 0.45), S = 12;
      for (let k = 0; k < 2; k++) {
        const ox = ((((cx * (0.8 + k * 0.3) + t * (k ? -0.21 : 0.3)) | 0) % 64) + 64) % 64, oy = ((((cy * 0.5 + t * 0.08 * (k + 1)) | 0) % 64) + 64) % 64;
        const h = k ? band : Math.round(band * 0.7), a0 = k ? 0.1 : 0.15;
        for (let sy = 0; sy < h && top + sy < vh; sy += S) {
          ctx.globalAlpha = a0 * (1 - sy / h);
          let src = (sy + oy) % 64, dy = top + sy, left = Math.min(S, h - sy);
          while (left > 0) { // a strip of the tile, wrapping at its bottom edge
            const n = Math.min(left, 64 - src);
            for (let x = -ox; x < vw; x += 64) ctx.drawImage(c, 0, src, 64, n, x, dy, 64, n);
            left -= n; dy += n; src = 0;
          }
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = op;
    }
    drawShafts(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 160 - this.cam.x * 0.2) % (J.view.w + 200) + J.view.w + 200) % (J.view.w + 200) - 100;
        ctx.globalAlpha = 0.05 + 0.02 * Math.sin(this.t * 0.02 + i);
        ctx.fillStyle = '#fff6c0';
        const vh = J.view.h; // slanted beam drawn in whole-pixel row spans (no soft edges)
        for (let y = 0; y < vh; y++) { const f = y / vh, l = Math.round(x + 80 * f), r = Math.round(x + 40 + 100 * f); ctx.fillRect(l, y, r - l, 1); }
      }
      ctx.restore();
    }
    // Darkness for cave rooms, done the pixel-art way: light is summed on a half-resolution
    // grid (2x2 px cells), then quantised to four dithered bands (ordered 4x4 Bayer, aligned
    // to the world so the pattern doesn't swim). Ambient darkness tops out at 80 %.
    drawDarkness(ctx, cx, cy) {
      const vw = J.view.w, vh = J.view.h, gw = Math.ceil(vw / 2) + 1, gh = Math.ceil(vh / 2) + 1;
      if (!this.darkCanvas || this.darkCanvas.width !== gw || this.darkCanvas.height !== gh) {
        this.darkCanvas = J.makeCanvas(gw, gh);
        this.darkImg = this.darkCanvas.ctx.createImageData(gw, gh);
        this.darkPix = new Uint32Array(this.darkImg.data.buffer);
        this.darkBuf = new Float32Array(gw * gh);
      }
      const buf = this.darkBuf; buf.fill(0);
      const ox = cx & 1, oy = cy & 1; // keep cells on even world pixels
      const light = (x, y, r, a = 1) => {
        const lx = (x + ox) / 2, ly = (y + oy) / 2, lr = r / 2;
        const x0 = Math.max(0, Math.floor(lx - lr)), x1 = Math.min(gw - 1, Math.ceil(lx + lr));
        const y0 = Math.max(0, Math.floor(ly - lr)), y1 = Math.min(gh - 1, Math.ceil(ly + lr));
        const r2 = lr * lr;
        for (let yy = y0; yy <= y1; yy++) {
          const dy = yy + 0.5 - ly, row = yy * gw;
          for (let xx = x0; xx <= x1; xx++) {
            const dx = xx + 0.5 - lx, dd = dx * dx + dy * dy;
            if (dd >= r2) continue;
            const v = a * Math.min(1, (1 - Math.sqrt(dd) / lr) * 1.8), i = row + xx;
            buf[i] = 1 - (1 - buf[i]) * (1 - v);
          }
        }
      };
      const p = this.player;
      const flick = Math.sin(this.t * 0.3) * 2 + Math.sin(this.t * 0.71) * 1.5;
      light(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy, (p.lantern ? 120 : p.invincible > 0 ? 80 : 56) + flick);
      for (const e of this.room.entities) {
        if (e.dead) continue;
        const ex = e.x + (e.w || 0) / 2 - cx, ey = e.y + (e.h || 0) / 2 - cy;
        if (ex < -130 || ey < -130 || ex > vw + 130 || ey > vh + 130) continue;
        if (e.light) light(ex, ey, e.light + flick * 0.5, e.lightA || 0.9);
        else if (e.enemy) light(ex, ey, 18, 0.45); // foes are never fully invisible
      }
      for (const pt of this.particles.list) if (pt.glow) light(pt.x - cx, pt.y - cy, 14, 0.6);
      // a rim of light along every terrain top (the tile's own top 2 px: its edge and highlight), so
      // floors and ledges outside the light still read; the rest of the tile stays dark
      const room = this.room, rw = room.w, gone = (tx, ty) => { const c = room.crumbles.get(ty * rw + tx); return !!(c && c.gone); };
      const tx0 = Math.max(0, Math.floor(cx / TS)), tx1 = Math.min(rw - 1, Math.floor((cx + vw) / TS));
      const ty0 = Math.max(0, Math.floor(cy / TS)), ty1 = Math.min(room.h - 1, Math.floor((cy + vh) / TS));
      for (let ty = ty0; ty <= ty1; ty++) {
        const r = (ty * TS - cy + oy) >> 1;
        if (r < 0 || r >= gh) continue;
        const row = r * gw;
        for (let tx = tx0; tx <= tx1; tx++) {
          const t = room.tiles[ty * rw + tx];
          if (!RIM_T.has(t) || (t === T.CRUMBLE && gone(tx, ty))) continue;
          const up = room.tileAt(tx, ty - 1);
          if (RIM_COVER.has(up) && !(up === T.CRUMBLE && gone(tx, ty - 1))) continue;
          const c0 = (tx * TS - cx + ox) >> 1, c1 = Math.min(gw, c0 + TS / 2);
          for (let c = tx === 0 ? 0 : Math.max(0, c0); c < c1; c++) if (buf[row + c] < RIM_LIGHT) buf[row + c] = RIM_LIGHT; // (column 0 carries on into a touch margin)
        }
      }
      // quantise: 0..3 bands of darkness, ordered dither between bands
      const B4 = DARK_B4, A = DARK_A;
      const pix = this.darkPix, bx0 = (cx - ox) / 2, by0 = (cy - oy) / 2;
      for (let yy = 0; yy < gh; yy++) {
        const brow = ((yy + by0) & 3) * 4, row = yy * gw;
        for (let xx = 0; xx < gw; xx++) {
          const q = (1 - buf[row + xx]) * 3;
          let k = q | 0;
          if (q - k > B4[brow + ((xx + bx0) & 3)]) k++;
          pix[row + xx] = A[k];
        }
      }
      this.darkCanvas.ctx.putImageData(this.darkImg, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.darkCanvas, -ox, -oy, gw * 2, gh * 2);
    }
  }
  J.Level = Level;
})();
