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
  class Camera {
    constructor() { this.x = 0; this.y = 0; this.focus = 1; this.look = 0; this.groundY = null; this.shake = 0; this.shakeT = 0; this.sx = 0; this.sy = 0; }
    snap(level, p) {
      this.focus = p.facing; this.look = this.focus * J.view.w * 0.1;
      this.groundY = p.y + p.h;
      this.x = this.clampX(level, p.x + p.w / 2 - J.view.w / 2 + this.look);
      this.fr = Camera.frame();
      this.y = this.clampY(level, this.groundY - J.view.h * this.fr);
    }
    clampX(level, x) { const W = level.room.pxW; if (W <= J.view.w) return Math.round((W - J.view.w) / 2); return J.clamp(x, 0, W - J.view.w); }
    clampY(level, y) { return J.clamp(y, Math.min(0, level.room.pxH - J.view.h), Math.max(0, level.room.pxH - J.view.h)); }
    update(level, p) {
      const vw = J.view.w, vh = J.view.h;
      // dual forward focus: flip look-ahead only after moving clearly in the new direction
      if (p.vx > 1 && this.focus < 0) { this.turnAcc = (this.turnAcc || 0) + p.vx; if (this.turnAcc > 30) { this.focus = 1; this.turnAcc = 0; } }
      else if (p.vx < -1 && this.focus > 0) { this.turnAcc = (this.turnAcc || 0) - p.vx; if (this.turnAcc > 30) { this.focus = -1; this.turnAcc = 0; } }
      else if (Math.abs(p.vx) < 0.2) this.turnAcc = 0;
      const lookTarget = this.focus * vw * (level.bossMode ? 0 : 0.1);
      this.look = J.approach(this.look, lookTarget, 1.6);
      let tx = p.x + p.w / 2 - vw / 2 + this.look;
      if (level.lockX !== undefined) tx = level.lockX;
      this.x += (tx - this.x) * 0.12;
      this.x = this.clampX(level, this.x);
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
      // swimming / flying: there is as much to see below as above, so centre a bit more
      const want = p.swimming || p.flying ? 0.6 : Camera.frame();
      this.fr = this.fr === undefined ? want : J.approach(this.fr, want, 0.004);
      const ty = this.groundY - vh * this.fr;
      const k = p.onGround ? 0.1 : 0.14;
      this.y += (ty - this.y) * k;
      this.y = this.clampY(level, this.y);
      // shake
      if (this.shakeT > 0 && J.save.opts.shake) { this.shakeT--; const a = this.shake * (this.shakeT / this.shakeDur); this.sx = Math.round((Math.random() * 2 - 1) * a); this.sy = Math.round((Math.random() * 2 - 1) * a); }
      else { this.sx = 0; this.sy = 0; }
    }
    // where the ground line sits, as a share of the view height: low in the frame, like
    // the classics, so most of the screen is the path ahead and above Jamie
    static frame() { return J.isTouch && !document.body.classList.contains('hide-touch') ? 0.76 : 0.8; }
    kick(amount, frames = 12) { if (amount >= this.shake * (this.shakeT / (this.shakeDur || 1))) { this.shake = amount; this.shakeT = frames; this.shakeDur = frames; } }
    get ix() { return Math.round(this.x) + this.sx; }
    get iy() { return Math.round(this.y) + this.sy; }
  }
  J.Camera = Camera;

  // ======================= PARTICLES =======================
  class Particles {
    constructor() { this.list = []; }
    add(p) { if (this.list.length < 600) this.list.push(Object.assign({ vx: 0, vy: 0, g: 0, life: 30, t: 0, size: 1, drag: 1 }, p)); }
    burst(x, y, n, opts) { for (let i = 0; i < n; i++) { const a = (opts.angle ?? -Math.PI / 2) + (Math.random() - 0.5) * (opts.spread ?? Math.PI * 2); const s = J.rr(opts.speedMin ?? 0.5, opts.speed ?? 2); this.add(Object.assign({}, opts, { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: Math.round(J.rr((opts.life || 30) * 0.6, opts.life || 30)), color: Array.isArray(opts.color) ? J.pick(opts.color) : opts.color })); } }
    update() {
      for (const p of this.list) { p.t++; p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; }
      this.list = this.list.filter((p) => p.t < p.life);
    }
    draw(ctx, cx, cy) {
      for (const p of this.list) {
        const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
        if (x < -20 || y < -20 || x > J.view.w + 20 || y > J.view.h + 20) continue;
        const k = 1 - p.t / p.life;
        if (p.type === 'sprite') { J.art.draw(ctx, p.sprite, x, y, { alpha: p.fade ? k : 1 }); continue; }
        if (p.type === 'ring') { ctx.fillStyle = p.color; ctx.globalAlpha = k; J.pxRing(ctx, x, y, p.r0 + (p.r1 - p.r0) * (p.t / p.life)); ctx.globalAlpha = 1; continue; }
        if (p.type === 'text') { // dark backing strip keeps pop-up words legible on any background
          const ty = y - Math.round(p.t * 0.4), tw = J.font.width(p.text);
          if (p.text.length > 4) { ctx.fillStyle = 'rgba(20,10,30,0.55)'; ctx.fillRect(x - Math.ceil(tw / 2) - 3, ty - 2, tw + 6, 10); }
          J.font.draw(ctx, p.text, x, ty, { color: p.color, outline: '#2a1631', align: 'center' }); continue;
        }
        if (p.type === 'debris') { ctx.fillStyle = p.color; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = p.color2 || '#2a1631'; ctx.fillRect(x - 2, y + 1, 4, 1); ctx.fillRect(x + 1, y - 2, 1, 4); continue; }
        const s = p.shrink ? Math.max(1, Math.round(p.size * k)) : p.size;
        ctx.globalAlpha = p.fade ? Math.max(0, k) : 1;
        ctx.fillStyle = p.color;
        ctx.fillRect(x - (s >> 1), y - (s >> 1), s, s);
        ctx.globalAlpha = 1;
      }
    }
  }
  J.Particles = Particles;

  // ======================= LIQUIDS =======================
  const LIQ = {
    water: ['#1e5ab0', '#2e7ad0', '#5ab0f0', '#c8f0ff'], sea: ['#1a4a9a', '#2a74c8', '#52a8ec', '#d0f4ff'],
    lava: ['#8a1408', '#d0380e', '#ff7a1e', '#ffd860'], swamp: ['#1e3a22', '#2e5a2e', '#4a8a3a', '#a0d070'], acid: ['#2a6a12', '#4aa01e', '#8ad83a', '#e0ff8a'],
  };
  J.drawLiquid = (ctx, room, x0, y0, x1, y1, cx, cy, t) => {
    const th = J.tiles.THEMES[room.theme];
    const pal = LIQ[room.def.liquid || th.liquid] || LIQ.water;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const tt = room.tileAt(tx, ty);
      if (tt !== T.LIQUIDTOP && tt !== T.LIQUID) continue;
      const X = tx * TS - cx, Y = ty * TS - cy;
      if (tt === T.LIQUID) { ctx.fillStyle = pal[0]; ctx.fillRect(X, Y, TS, TS); if ((tx + ty) % 3 === 0) { ctx.fillStyle = pal[1]; ctx.fillRect(X + ((t * 0.3 + tx * 5) % 16 | 0), Y + 6, 3, 1); } continue; }
      ctx.fillStyle = pal[1]; ctx.fillRect(X, Y + 4, TS, 12);
      ctx.fillStyle = pal[0]; ctx.fillRect(X, Y + 12, TS, 4);
      for (let px = 0; px < TS; px++) {
        const wx = tx * TS + px;
        const h = Math.round(Math.sin(wx * 0.35 + t * 0.08) * 1.5 + Math.sin(wx * 0.13 - t * 0.05) * 1);
        ctx.fillStyle = pal[2]; ctx.fillRect(X + px, Y + 3 + h, 1, 2);
        ctx.fillStyle = pal[3]; ctx.fillRect(X + px, Y + 2 + h, 1, 1);
      }
      if (pal === LIQ.lava && J.hash(tx, Math.floor(t / 40), 7) < 0.08) { ctx.fillStyle = pal[3]; ctx.fillRect(X + 6, Y + 6 + (t % 40) / 8, 2, 2); }
    }
  };

  // ======================= LEVEL =======================
  class Level {
    constructor(index, opts = {}) {
      this.index = index;
      this.def = J.LEVELS[index - 1];
      this.rooms = {};
      this.particles = new Particles();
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
      J.audio.playSong(this.room.def.music || this.def.music);
    }
    refreshSolids() { this.solids = this.room.entities.filter((e) => (e.solid || e.platform) && !e.dead); }
    get entities() { return this.room.entities; }
    add(e) { e.room = this.room; this.room.entities.push(e); if (e.solid || e.platform) this.solids.push(e); return e; }
    // ----- effects -----
    shake(a, f) { this.cam.kick(a, f); }
    hitstop(n) { this.freeze = Math.max(this.freeze, n); }
    popScore(x, y, amount, color = '#fff6d0') { this.score += amount; J.session.score += amount; this.particles.add({ type: 'text', text: String(amount), x, y, life: 40, color }); }
    popText(x, y, text, color = '#ffe27a') { this.particles.add({ type: 'text', text, x, y, life: 60, color }); }
    dust(x, y, n = 4, dir = 0) { this.particles.burst(x, y, n, { color: ['#fff6e0', '#e8dcc8', '#c8b8a8'], speed: 1.2, angle: dir ? (dir > 0 ? 0 : Math.PI) : -Math.PI / 2, spread: dir ? 1.2 : Math.PI, life: 18, size: 2, fade: true, drag: 0.9, g: -0.02 }); }
    sparkle(x, y, n = 6, color = ['#ffffff', '#fff0a0', '#ffe060']) { this.particles.burst(x, y, n, { color, speed: 2, life: 24, size: 1, fade: true, drag: 0.92 }); }
    addCoin(x, y, n = 1) {
      this.coins += n; J.session.coins += n;
      this.popScore(x, y - 8, 10 * n);
      J.audio.play('coin');
      while (J.session.coins >= 100) { J.session.coins -= 100; J.session.lives++; J.audio.play('oneup'); this.popText(this.player.x + 6, this.player.y - 16, '1UP', '#9be466'); }
    }
    collectGem(i, x, y) {
      if (!this.gemsThisRun[i]) { this.gemsThisRun[i] = 1; this.gems[i] = 1; J.save.gems[this.index] = this.gems.slice(); J.writeSave(); }
      J.audio.play('gem'); this.hitstop(6);
      this.popScore(x, y, 1000, '#8ee0ff');
      this.particles.burst(x, y, 20, { color: ['#ffffff', '#8ee0ff', '#3a8ee8'], speed: 3, life: 40, size: 2, fade: true, drag: 0.9 });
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
      const bump = () => { room.bumps.push({ tx, ty, t: 0 }); kill(); };
      if (t === T.LUCKY || t === T.LUCKYITEM || t === T.HIDDEN) {
        const meta = room.meta.get(i) || {};
        room.setTile(tx, ty, T.USED); bump();
        const it = t === T.LUCKY ? 'coin' : meta.item || 'coin';
        if (t === T.HIDDEN) { this.foundSecret('hidden-' + room.name + '-' + i, x, y); }
        if (it === 'coin') { this.addCoin(x, y); this.add(new J.CoinPop(this, x, y)); }
        else if (it === 'vine') { J.audio.play('vine'); this.growVine(tx, ty - 1); }
        else { J.audio.play('sprout'); this.add(J.makeItem(this, it, x, y + 8, { emerge: true })); }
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
      setTimeout(() => J.audio.playSong('clear'), 600);
      this.state = 'win'; this.stateT = 0;
      this.shake(2, 10);
      this.particles.burst(p.cx, p.y, 30, { color: ['#ffe27a', '#ffffff', '#ff9ad8', '#8ee0ff'], speed: 3.5, life: 50, size: 2, fade: true, drag: 0.95 });
    }
    onPlayerDeath() { if (!this.over) { this.over = 'dead'; } }
    // ----- main update -----
    update() {
      if (this.state === 'play' || this.state === 'boss') this.time++;
      this.t++;
      for (const m of this.messages) m.t++;
      this.messages = this.messages.filter((m) => m.t < 120);
      if (this.freeze > 0) { this.freeze--; this.particles.update(); if (J.input.pressed.jump && this.player) this.player.buffer = J.PHYS.BUFFER; return; } // keep jump presses during hit-stop
      if (this.state === 'win') { this.stateT++; if (this.stateT > 300 && !this.over) this.over = 'win'; }
      if (this.transition) { this.updateTransition(); this.particles.update(); this.cam.update(this, this.player); return; }
      const room = this.room;
      const p = this.player;
      if (this.slowmo > 0) this.slowmo--;
      p.update();
      const slow = this.slowmo > 0;
      for (const e of room.entities) {
        if (e.dead) continue;
        if (slow && e.enemy && (this.t % 5 < 3)) { if (e.anim) e.anim(); continue; }
        if (!e.awake) { if (e.x + e.w > this.cam.x - 48 && e.x < this.cam.x + J.view.w + 48 && e.y < this.cam.y + J.view.h + 64 && e.y + e.h > this.cam.y - 96) e.awake = true; else if (!e.alwaysAwake) continue; }
        e.update();
        if (e.enemy && e.y > room.pxH + 64) e.dead = true;
      }
      if (room.entities.some((e) => e.dead)) { room.entities = room.entities.filter((e) => !e.dead); this.refreshSolids(); }
      // tiles: bumps and crumbles
      for (const b of room.bumps) b.t++;
      room.bumps = room.bumps.filter((b) => b.t < 10);
      for (const [i, c] of room.crumbles) {
        c.t++;
        if (!c.gone && c.t > 34) { c.gone = true; c.t = 0; const tx = i % room.w, ty = (i / room.w) | 0; J.audio.play('crumble'); for (let k = 0; k < 5; k++) this.particles.add({ type: 'debris', x: tx * TS + 3 + k * 3, y: ty * TS + 4, vx: J.rr(-0.8, 0.8), vy: J.rr(-1, 0.5), g: 0.25, life: 40, color: '#a0e4ff', color2: '#2a6aa0' }); }
        else if (c.gone && c.t > 200) { const tx = i % room.w, ty = (i / room.w) | 0; if (!J.overlap(p, { x: tx * TS, y: ty * TS, w: TS, h: TS })) room.crumbles.delete(i); }
      }
      this.particles.update();
      this.ambient();
      this.cam.update(this, p);
    }
    ambient() {
      const st = J.bg.get(J.tiles.THEMES[this.room.theme].bg).particles;
      if (this.room.def.indoor) return;
      const vw = J.view.w, vh = J.view.h, cx = this.cam.x, cy = this.cam.y;
      const r = Math.random();
      if (st === 'snow' && r < 0.5) this.particles.add({ x: cx + Math.random() * (vw + 100), y: cy - 4, vx: -0.4 + Math.random() * 0.3, vy: 0.5 + Math.random() * 0.4, life: 400, color: Math.random() < 0.5 ? '#ffffff' : '#d6e6ff', size: Math.random() < 0.3 ? 2 : 1 });
      else if (st === 'embers' && r < 0.25) this.particles.add({ x: cx + Math.random() * vw, y: cy + vh + 4, vx: Math.random() * 0.4 - 0.2, vy: -0.4 - Math.random() * 0.6, life: 300, color: J.pick(['#ff7a2a', '#ffb040', '#ff4a1a']), size: 1, fade: true });
      else if (st === 'leaves' && r < 0.05) this.particles.add({ x: cx + Math.random() * (vw + 80), y: cy - 4, vx: -0.3 - Math.random() * 0.3, vy: 0.4, life: 500, color: J.pick(['#5cbc48', '#a0e070', '#e8a040']), size: 2, wob: true });
      else if (st === 'dust' && r < 0.08) this.particles.add({ x: cx + Math.random() * vw, y: cy + Math.random() * vh, vx: Math.random() * 0.2 - 0.1, vy: -0.05, life: 240, color: J.pick(['#7ae0ff', '#c890ff', '#ffffff']), size: 1, fade: true });
      else if (st === 'sand' && r < 0.15) this.particles.add({ x: cx + vw + 4, y: cy + Math.random() * vh, vx: -2 - Math.random() * 2, vy: 0.1, life: 300, color: '#ffe0a0', size: 1 });
      else if (st === 'sparkle' && r < 0.04) this.particles.add({ x: cx + Math.random() * vw, y: cy + Math.random() * vh * 0.7, life: 50, type: 'sprite', sprite: 'spark1', fade: true });
      else if (st === 'pollen' && r < 0.03) this.particles.add({ x: cx + Math.random() * vw, y: cy + Math.random() * vh, vx: 0.2, vy: -0.1, life: 300, color: '#fff6c0', size: 1, fade: true });
      else if (st === 'sparks' && r < 0.04) this.particles.burst(cx + Math.random() * vw, cy + Math.random() * vh * 0.4, 5, { color: ['#ffe070', '#ffffff'], speed: 2, g: 0.15, life: 30, size: 1 });
    }
    // ----- drawing -----
    draw(ctx) {
      const room = this.room, cam = this.cam;
      const cx = cam.ix, cy = cam.iy;
      const th = J.tiles.THEMES[room.theme];
      const maxCamY = Math.max(0, (room.baseH || room.h) * TS - J.view.h); // parallax anchored to the authored map
      J.bg.draw(ctx, room.def.bg || th.bg, cx, cy, maxCamY, this.t / 60);
      const bgInfo = J.bg.get(room.def.bg || th.bg);
      if (bgInfo.shafts) this.drawShafts(ctx);
      // terrain back + front (prerendered)
      ctx.drawImage(room.backCanvas, cx, cy, J.view.w, J.view.h, 0, 0, J.view.w, J.view.h);
      // entities behind terrain (vines, doors, decor)
      for (const e of room.entities) if (e.layer === 'back' && !e.dead) e.draw(ctx, cx, cy);
      ctx.drawImage(room.terrainCanvas, cx, cy, J.view.w, J.view.h, 0, 0, J.view.w, J.view.h);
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
      J.drawLiquid(ctx, room, x0, y0, x1, y1, cx, cy, this.t);
      // entities
      for (const e of room.entities) if (e.layer !== 'back' && e.layer !== 'front' && !e.dead) e.draw(ctx, cx, cy);
      this.player.draw(ctx, cx, cy);
      for (const e of room.entities) if (e.layer === 'front' && !e.dead) e.draw(ctx, cx, cy);
      this.particles.draw(ctx, cx, cy);
      if (room.dark) this.drawDarkness(ctx, cx, cy);
      // frame areas outside a room narrower than the screen
      if (cx < 0) { ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, -cx, J.view.h); ctx.fillStyle = '#2a1631'; ctx.fillRect(-cx - 2, 0, 2, J.view.h); }
      if (cx + J.view.w > room.pxW) { const x = room.pxW - cx; ctx.fillStyle = '#140c1c'; ctx.fillRect(x, 0, J.view.w - x, J.view.h); ctx.fillStyle = '#2a1631'; ctx.fillRect(x, 0, 2, J.view.h); }
      if (this.slowmo > 0) { ctx.fillStyle = 'rgba(80,120,255,0.12)'; ctx.fillRect(0, 0, J.view.w, J.view.h); }
      if (bgInfo.heat && (this.t % 2 === 0)) { /* subtle heat shimmer handled by palette */ }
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
      // quantise: 0..3 bands of darkness, ordered dither between bands
      const AMB = 0.8, B4 = J.BAYER4 || (J.BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16));
      const pix = this.darkPix, bx0 = (cx - ox) / 2, by0 = (cy - oy) / 2;
      const A = [0, Math.round(AMB * 255 / 3), Math.round(AMB * 255 * 2 / 3), Math.round(AMB * 255)].map((al) => ((al << 24) | (16 << 16) | (3 << 8) | 6) >>> 0);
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
      // warm lantern tint
      if (p.lantern) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.08;
        const g = ctx.createRadialGradient(p.x + 6 - cx, p.y + 10 - cy, 4, p.x + 6 - cx, p.y + 10 - cy, 110);
        g.addColorStop(0, '#ffcf6a'); g.addColorStop(1, 'rgba(255,207,106,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, J.view.w, J.view.h); ctx.restore();
      }
    }
  }
  J.Level = Level;
})();
