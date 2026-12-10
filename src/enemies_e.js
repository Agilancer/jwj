'use strict';
/* Enemies set E: World 7 "Abyssal Coast" and World 8 "Velscour's Dominion" (15 kinds).
   Art lives in src/art_enemies_e.js; spec strings and placement notes in docs/roster/enemies_e.md.
   Every attack has a ~0.4-0.6 s wind-up (frame + particles + sound) before it lands. */
(() => {
  const TS = J.TILE;
  const { T, SOLID } = J.tiles;
  const A = J.art;
  const { Ent, Enemy, Walker, EShot, Shockwave, stompBounce, playerAlive } = J.ent;

  // ---------------------------------------------------------------- helpers
  const tileAt = (room, x, y) => room.tileAt(Math.floor(x / TS), Math.floor(y / TS));
  const solidAt = (room, x, y) => SOLID.has(tileAt(room, x, y));
  const liquidAt = (room, x, y) => { const t = tileAt(room, x, y); return t === T.LIQUID || t === T.LIQUIDTOP; };
  // "under water": deep liquid, or the surface tile below its wave line
  const wetAt = (room, x, y) => { const t = tileAt(room, x, y); return t === T.LIQUID || (t === T.LIQUIDTOP && ((y % TS) + TS) % TS >= 7); };
  // A map marker leaves its own cell empty: when a swimmer is placed inside a pool, refill it.
  const healWater = (room, tx, ty) => {
    if (room.tileAt(tx, ty) !== T.EMPTY) return;
    const l = room.tileAt(tx - 1, ty), r = room.tileAt(tx + 1, ty), u = room.tileAt(tx, ty - 1), d = room.tileAt(tx, ty + 1);
    if (l === T.LIQUIDTOP || r === T.LIQUIDTOP) room.setTile(tx, ty, T.LIQUIDTOP);
    else if (l === T.LIQUID || r === T.LIQUID || ((u === T.LIQUID || u === T.LIQUIDTOP) && d === T.LIQUID)) room.setTile(tx, ty, T.LIQUID);
  };
  const pcy = (p) => p.y + p.h / 2; // the player has cx but no cy
  const num = (args, i, d) => { const v = parseFloat(args[i]); return Number.isFinite(v) ? v : d; };
  const sfx = (e, name) => { if (e.onScreen(16)) J.audio.play(name); };
  const burst = (L, x, y, n, color, o) => L.particles.burst(x, y, n, Object.assign({ color, speed: 1.5, life: 20, size: 2, fade: true }, o));
  const ring = (L, x, y, r, color = '#ffffff') => L.particles.add({ type: 'ring', x, y, r0: 2, r1: r, life: 12, color });
  const mote = (L, x, y, vx, vy, color, life = 16, o) => L.particles.add(Object.assign({ x, y, vx, vy, life, color, size: 1, fade: true }, o));
  const hitsBox = (p, x, y, w, h) => playerAlive(p) && p.x < x + w && p.x + p.w > x && p.y < y + h && p.y + p.h > y;
  const boxNearCircle = (e, x, y, r) => { const nx = J.clamp(x, e.x, e.x + e.w), ny = J.clamp(y, e.y, e.y + e.h); return (nx - x) * (nx - x) + (ny - y) * (ny - y) < r * r; };
  // push Jamie sideways through the tile collision (wind), leaving his own state untouched
  const shove = (p, L, vx) => { const v = p.vx, hw = p.hitWall, wt = p.wallTile; p.vx = vx; J.phys.moveX(p, L.room, L); p.vx = v; p.hitWall = hw; p.wallTile = wt; };
  const BUBBLE = ['#e6fbff', '#9fd8f0', '#ffffff'];
  const bubble = (L, x, y) => mote(L, x, y, J.rr(-0.2, 0.2), -0.5 - Math.random() * 0.4, J.pick(BUBBLE), 30, { size: Math.random() < 0.3 ? 2 : 1 });
  // pixel-art fireball: stepped discs that swell and break up into smoke
  class Boom extends Ent {
    constructor(L, x, y, r) { super(L, x - r, y - r, r * 2, r * 2); this.r = r; this.alwaysAwake = true; this.light = r * 3; this.layer = 'front'; }
    update() { this.t++; if (this.t > 14) this.dead = true; }
    disc(ctx, x, y, r, col) { ctx.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); ctx.fillRect(x - w, y + dy, w * 2 + 1, 1); } }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy), k = this.t / 14, r = Math.round(this.r * Math.min(1, 0.45 + this.t / 5));
      if (this.t < 3) { this.disc(ctx, X, Y, r + 2, '#ffffff'); return; }
      this.disc(ctx, X, Y, r, k < 0.5 ? '#ff7a1e' : '#c8341e');
      this.disc(ctx, X, Y - 1, Math.round(r * (0.75 - k * 0.4)), k < 0.6 ? '#ffc93a' : '#ff7a1e');
      if (k < 0.7) this.disc(ctx, X - 1, Y - 2, Math.round(r * (0.45 - k * 0.4)), '#fff6a0');
    }
  }
  const explode = (L, x, y, r, src) => {
    if (J.fx && typeof J.fx.explosion === 'function') J.fx.explosion(L, x, y, r);
    else {
      L.add(new Boom(L, x, y, Math.round(r * 0.7)));
      ring(L, x, y, r + 4, '#fff6a0');
      burst(L, x, y, 12, ['#ffffff', '#fff6a0', '#ffc93a', '#ff7a1e'], { speed: 3.2, life: 16 });
      burst(L, x, y - 4, 7, ['#8a7a8a', '#5c4c64', '#c8b8c8'], { speed: 1.1, life: 40, size: 3, g: -0.04, drag: 0.94, shrink: true });
    }
    J.audio.play('cannon'); if (src.onScreen(0)) L.shake(3, 10);
    const p = L.player;
    if (playerAlive(p) && boxNearCircle(p, x, y, r)) p.hurt(src);
    for (const e of L.entities) if (e.enemy && !e.dead && !e.dying && e !== src && boxNearCircle(e, x, y, r)) e.hit('bomb', src);
  };

  // Shared drawing for this set: a pose() per state, a hurt frame used for hit flashes and the
  // defeat tumble, and per-frame draw options (offsets, squash & stretch, palette variant).
  const SetE = (Sup) => class extends Sup {
    cycle(rate = this.animRate, list = this.frames) { return list[Math.floor(this.t / rate) % list.length]; }
    pose() { return this.cycle(); }
    frameName() { return this.pose(); }
    look() { return null; }
    draw(ctx, cx, cy) {
      if (this.flatT > 0) { super.draw(ctx, cx, cy); return; }
      const n = (this.dying || this.flash > 0) && this.hurtF ? this.hurtF : this.pose();
      this.drawFrame(ctx, cx, cy, n, this.look() || undefined);
    }
  };
  const EnemyE = SetE(Enemy), WalkerE = SetE(Walker);

  // Free swimmer: no gravity; if it starts under water it never leaves the liquid.
  class Swimmer extends EnemyE {
    constructor(l, x, y, cfg) { super(l, x, y, Object.assign({ gravity: false }, cfg)); this.ready = false; this.svx = 0; this.svy = 0; this.stx = Math.floor(x / TS); this.sty = Math.floor(y / TS); }
    inWater(x, y) { const room = this.level.room, c = x + this.w / 2; return wetAt(room, c, y + 3) && wetAt(room, c, y + this.h - 2); }
    setup() { healWater(this.level.room, this.stx, this.sty); this.wet = this.inWater(this.x, this.y); this.hx = this.x; this.hy = this.y; }
    swim(vx, vy) {
      const room = this.level.room;
      this.bumpX = false; this.bumpY = false;
      const ox = this.x; this.vx = vx; J.phys.moveX(this, room);
      if (this.hitWall) this.bumpX = true; else if (this.wet && !this.inWater(this.x, this.y)) { this.x = ox; this.bumpX = true; }
      const oy = this.y; this.vy = vy; J.phys.moveY(this, room);
      if (this.onGround || this.hitCeil) this.bumpY = true; else if (this.wet && !this.inWater(this.x, this.y)) { this.y = oy; this.bumpY = true; }
    }
    think() { if (!this.ready) { this.ready = true; this.setup(); } this.mt = (this.mt || 0) + 1; this.act(); if (this.wet && this.t % 70 === 0 && this.onScreen()) bubble(this.level, this.cx + this.dir * 6, this.y + 2); }
    act() {}
  }

  // =====================================================================================
  // WORLD 7 · ABYSSAL COAST
  // =====================================================================================

  // ---- Gloomgill: territorial angler fish. Lure flares + jaws open (0.5 s), then it lunges.
  class Angler extends Swimmer {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'angler', w: 20, h: 12, frames: ['e_angler1', 'e_angler2', 'e_angler3', 'e_angler4'], animRate: 9, score: 300, light: 34 });
      this.hurtF = 'e_angler_hurt'; this.range = num(o.args, 0, 3) * TS; this.mode = 'swim'; this.cool = 30;
    }
    act() {
      const p = this.p, L = this.level, dx = p.cx - this.cx, dy = pcy(p) - this.cy;
      if (this.mode === 'swim') {
        if ((this.x < this.hx - this.range && this.dir < 0) || (this.x > this.hx + this.range && this.dir > 0)) this.dir = -this.dir;
        this.swim(this.dir * 0.45, J.clamp(this.hy + Math.sin(this.t * 0.05) * 3 - this.y, -0.4, 0.4));
        if (this.bumpX) this.dir = -this.dir;
        if (this.cool > 0) this.cool--;
        else if (playerAlive(p) && J.sign(dx) === this.dir && Math.abs(dx) < 92 && Math.abs(dy) < 28) { this.mode = 'tele'; this.mt = 0; sfx(this, 'magnet'); }
      } else if (this.mode === 'tele') {
        this.swim(-this.dir * 0.15, 0); this.light = 60;
        if (this.mt % 3 === 0) mote(L, this.cx + this.dir * 13 + J.rr(-2, 2), this.y - 3 + J.rr(-2, 2), J.rr(-0.3, 0.3), -0.4, J.pick(['#fff6a0', '#ffe27a', '#ffffff']), 18, { glow: true });
        if (this.mt >= 30) { this.mode = 'lunge'; this.mt = 0; this.sp = 3.9; sfx(this, 'kick'); bubble(L, this.cx - this.dir * 8, this.cy); }
      } else if (this.mode === 'lunge') {
        this.sp *= 0.955; this.swim(this.dir * this.sp, J.clamp(dy * 0.04, -0.5, 0.5));
        if (this.mt % 3 === 0) bubble(L, this.cx - this.dir * 10, this.cy + J.rr(-3, 3));
        if (this.bumpX || this.sp < 0.7 || this.mt > 44) { this.mode = 'rest'; this.mt = 0; this.light = 34; }
      } else {
        this.swim(0, Math.sin(this.t * 0.1) * 0.1);
        if (this.mt > 50) { this.mode = 'swim'; this.cool = 45; }
      }
    }
    pose() {
      if (this.mode === 'tele') return this.mt % 8 < 4 ? 'e_angler_tele' : 'e_angler_tele2';
      if (this.mode === 'lunge') return this.mt % 8 < 4 ? 'e_angler_bite' : 'e_angler_tele2';
      return this.cycle(this.mode === 'rest' ? 14 : 9);
    }
    look() { return this.mode === 'tele' ? { ox: this.mt % 4 < 2 ? -this.dir : 0 } : this.mode === 'lunge' && this.mt < 12 ? { sx: 1.12, sy: 0.9 } : null; }
  }

  // ---- Inkling: pulse-jetting squid that chases in bursts and leaves drifting ink behind.
  class Inkling extends Swimmer {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'inkling', w: 12, h: 16, frames: ['e_inkling1', 'e_inkling4'], animRate: 16, score: 200 });
      this.hurtF = 'e_inkling_hurt'; this.mode = 'sink'; this.cool = 30 + (x % 40); this.reach = num(o.args, 0, 9) * TS;
    }
    act() {
      const p = this.p, L = this.level, dx = p.cx - this.cx, dy = pcy(p) - 6 - this.cy;
      if (this.mode === 'sink') {
        this.svx *= 0.9; this.swim(this.svx, 0.3 + Math.sin(this.t * 0.1) * 0.05);
        if (--this.cool <= 0 && playerAlive(p) && Math.abs(dx) < this.reach && Math.abs(dy) < this.reach * 0.8) { this.mode = 'tele'; this.mt = 0; sfx(this, 'pop'); }
      } else if (this.mode === 'tele') {
        this.swim(0, 0.05);
        if (this.mt % 5 === 0) bubble(L, this.cx + J.rr(-5, 5), this.y + 4);
        if (this.mt >= 24) {
          const d = Math.hypot(dx, dy) || 1;
          this.svx = J.clamp(dx / d * 2.4, -2.1, 2.1); if (Math.abs(this.svx) < 0.6) this.svx = (J.sign(dx) || this.dir) * 0.6;
          this.svy = dy < -8 ? J.clamp(dy / d * 2.4, -2.4, -0.9) : -0.9;
          this.dir = J.sign(this.svx) || this.dir;
          this.mode = 'jet'; this.mt = 0; sfx(this, 'flap');
          for (let k = 1; k <= 2; k++) L.particles.add({ type: 'sprite', sprite: 'e_ink' + k, x: this.cx + J.rr(-4, 4), y: this.y + this.h + J.rr(0, 4), vx: -this.svx * 0.15, vy: -this.svy * 0.1, life: 44, fade: true, drag: 0.94 });
        }
      } else {
        this.svx *= 0.955; this.svy *= 0.955; this.swim(this.svx, this.svy);
        if (this.mt % 5 === 0 && this.mt < 16) L.particles.add({ type: 'sprite', sprite: 'e_ink' + (2 + (this.mt & 1)), x: this.cx + J.rr(-2, 2), y: this.y + this.h + 2, vx: -this.svx * 0.1, vy: -0.05, life: 36, fade: true, drag: 0.95 });
        if (this.mt >= 26) { this.mode = 'sink'; this.cool = 50; }
      }
    }
    onDie() { for (let k = 0; k < 5; k++) this.level.particles.add({ type: 'sprite', sprite: 'e_ink' + (1 + (k % 3)), x: this.cx + J.rr(-6, 6), y: this.cy + J.rr(-4, 8), vx: J.rr(-0.6, 0.6), vy: J.rr(-0.6, 0.3), life: 50, fade: true, drag: 0.94 }); }
    pose() {
      if (this.mode === 'tele') return 'e_inkling_tele';
      if (this.mode === 'jet') return this.mt < 7 ? 'e_inkling2' : this.mt < 16 ? 'e_inkling3' : 'e_inkling4';
      return this.cycle();
    }
    look() { return this.mode === 'tele' ? { sx: 1 + this.mt / 120, sy: 1 - this.mt / 120, ox: this.mt % 4 < 2 ? 1 : 0 } : null; }
  }

  // ---- Zapeel: long electric eel. Head stompable; every few seconds it charges (0.66 s of
  // flashing + crackle) and then its WHOLE body is electrified for ~1 s.
  const EEL_N = 6, EEL_GAP = 4, EEL_BUF = 64;
  class Zapeel extends Swimmer {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'eel', w: 12, h: 9, frames: ['e_eel_head1'], score: 400 });
      this.hurtF = 'e_eel_hurt'; this.range = num(o.args, 0, 5) * TS; this.calm = num(o.args, 1, 2.4) * 60;
      this.trail = new Float32Array(EEL_BUF * 2); this.th = 0; this.tn = 0; this.phase = 'calm'; this.pt = (x * 7) % 60; this.box = { x: 0, y: 0, w: 8, h: 8 };
    }
    setup() {
      super.setup();
      for (let k = EEL_BUF - 1; k >= 0; k--) this.rec(this.cx - this.dir * k * 1.5, this.cy);
    }
    rec(x, y) { this.th = (this.th + 1) % EEL_BUF; this.trail[this.th * 2] = x; this.trail[this.th * 2 + 1] = y; this.tn = Math.min(EEL_BUF, this.tn + 1); }
    seg(i) { const n = Math.min(this.tn - 1, i * EEL_GAP), k = (this.th - n + EEL_BUF) % EEL_BUF; this.sx = this.trail[k * 2]; this.sy = this.trail[k * 2 + 1]; }
    act() {
      const L = this.level;
      const slow = this.phase === 'calm' ? 0.85 : 0.4;
      if ((this.x < this.hx - this.range && this.dir < 0) || (this.x > this.hx + this.range && this.dir > 0)) this.dir = -this.dir;
      this.swim(this.dir * slow, J.clamp(this.hy + Math.sin(this.t * 0.035) * 10 - this.y, -0.6, 0.6));
      if (this.bumpX) this.dir = -this.dir;
      const lx = this.trail[this.th * 2], ly = this.trail[this.th * 2 + 1];
      if (Math.hypot(this.cx - lx, this.cy - ly) >= 1.5) this.rec(this.cx, this.cy);
      this.pt++;
      if (this.phase === 'calm') { if (this.pt > this.calm && this.onScreen()) { this.phase = 'charge'; this.pt = 0; sfx(this, 'magnet'); } }
      else if (this.phase === 'charge') {
        if (this.pt % 4 === 0) { this.seg(1 + (this.pt >> 2) % EEL_N); mote(L, this.sx + J.rr(-4, 4), this.sy + J.rr(-4, 4), 0, -0.3, J.pick(['#fff6a0', '#ffffff']), 10); }
        if (this.pt % 10 === 0) sfx(this, 'tick');
        if (this.pt >= 40) { this.phase = 'zap'; this.pt = 0; this.spiky = true; this.stompable = false; this.light = 56; sfx(this, 'shield'); }
      } else {
        if (this.pt % 2 === 0) { this.seg(J.rr(0, EEL_N + 1) | 0); burst(L, this.sx, this.sy, 1, ['#ffffff', '#fff6a0', '#8ee0ff'], { speed: 2.2, life: 8, size: 1 }); }
        if (this.pt % 9 === 0) sfx(this, 'jet');
        if (this.pt >= 56) { this.phase = 'calm'; this.pt = 0; this.spiky = false; this.stompable = true; this.light = 0; }
      }
    }
    contact() {
      super.contact();
      if (this.phase !== 'zap' || this.dead || this.dying) return;
      const p = this.p; if (!playerAlive(p) || p.invincible > 0 || p.mega > 0) return;
      for (let i = 1; i <= EEL_N; i++) { this.seg(i); const b = this.box; b.x = this.sx - 4; b.y = this.sy - 4; if (J.overlap(b, p)) { p.hurt(b); return; } }
    }
    freeze() { burst(this.level, this.cx, this.cy, 12, ['#ffffff', '#9fe2f6', '#5aa8d8'], { speed: 2.4 }); J.audio.play('freeze'); this.kill('ice'); }
    onDie() { for (let i = 1; i <= EEL_N; i++) { this.seg(i); this.level.particles.add({ type: 'sprite', sprite: i === EEL_N ? 'e_eel_tail' : 'e_eel_seg', x: this.sx, y: this.sy + 5, vx: J.rr(-1, 1), vy: J.rr(-2.5, -1), g: 0.18, life: 50, fade: true }); } }
    variant() { return this.phase === 'zap' ? (this.pt % 6 < 3 ? 'eel_zap' : 'eel_warn') : this.phase === 'charge' && this.pt % 8 < 4 ? 'eel_warn' : ''; }
    pose() { return this.phase === 'calm' ? (Math.floor(this.t / 30) % 4 === 0 ? 'e_eel_head2' : 'e_eel_head1') : 'e_eel_head2'; }
    look() { const v = this.variant(); return v ? { variant: v, ox: this.phase === 'zap' && this.pt % 4 < 2 ? 1 : 0 } : null; }
    // body: one pass with outlines, then the fills again without them, so the segments read as
    // one continuous outlined eel instead of a string of beads
    draw(ctx, cx, cy) {
      if (!this.dying && this.tn) {
        const v = this.variant();
        for (let pass = 0; pass < 2; pass++) for (let i = EEL_N; i >= 1; i--) {
          this.seg(i); const x1 = this.sx, y1 = this.sy; this.seg(i - 1);
          const wob = this.phase === 'zap' && (this.t + i) % 4 < 2 ? 1 : 0;
          A.draw(ctx, i === EEL_N ? 'e_eel_tail' : 'e_eel_seg', Math.round(x1 - cx), Math.round(y1 - cy + 5 - wob), { flip: this.sx < x1, variant: pass ? (v || 'eel') + '_nl' : v });
        }
      }
      super.draw(ctx, cx, cy);
    }
  }

  // ---- Ferryback: friendly sea turtle that ferries Jamie along the water surface.
  // 'dip' makes it dive on a cycle: worried face + bubbles for 1 s first.
  class Ferryback extends EnemyE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'turtle', w: 30, h: 12, frames: ['e_turtle1', 'e_turtle2', 'e_turtle3', 'e_turtle4'], animRate: 10, gravity: false, stompable: false, harmful: false, iceproof: true, score: 0 });
      this.platform = true; this.dx = 0; this.dy = 0; this.range = num(o.args, 0, 0) * TS; this.dipper = o.args.includes('dip'); this.cycleT = num(o.args, 1, 4) * 60;
      this.mode = 'swim'; this.mt = 0; this.ready = false; this.sink = 0; this.sq = 0; this.duck = 0;
    }
    setup() {
      const room = this.level.room, tx = Math.floor(this.cx / TS), ty = Math.floor(this.y / TS);
      this.hx = this.x; this.surf = null;
      for (let k = 0; k < 6; k++) if (room.tileAt(tx, ty + k) === T.LIQUIDTOP) { this.surf = (ty + k) * TS + 4; break; }
      if (this.surf !== null) this.y = this.surf - 8; else { this.gravity = true; this.edgeTurn = true; this.y -= 4; this.h = 16; }
    }
    think() {
      if (!this.ready) { this.ready = true; this.setup(); }
      const p = this.p, L = this.level, room = L.room; this.mt++;
      const ox = this.x, oy = this.y;
      const rider = p.onGround && p.ground === this;
      if (rider && !this.rider) { this.sq = 8; J.audio.play('bump'); }
      this.rider = rider;
      if (this.sq > 0) this.sq--; if (this.duck > 0) this.duck--;
      const sp = this.mode === 'swim' ? (rider ? 0.85 : 0.55) : this.mode === 'worry' ? 0.25 : 0;
      if (this.surf === null) { // on land: plods along, turning at edges
        this.speed = sp * 0.6; if (this.mode === 'swim' || this.mode === 'worry') this.walk(); else { this.vx = 0; this.fall(); }
        if (this.hitWall) { this.mode = 'turn'; this.mt = 0; }
      } else if (sp) {
        const fx = this.dir > 0 ? this.x + this.w + 2 : this.x - 2;
        const shore = room.tileAt(Math.floor(fx / TS), Math.floor(this.surf / TS)) !== T.LIQUIDTOP || solidAt(room, fx, this.y + 2);
        if (shore || (this.range && (this.dir > 0 ? this.x + sp > this.hx + this.range : this.x - sp < this.hx - this.range))) { if (this.mode === 'swim') { this.mode = 'turn'; this.mt = 0; } }
        else this.x += this.dir * sp;
      }
      if (this.mode === 'turn' && this.mt >= (rider ? 50 : 30)) { this.dir = -this.dir; this.mode = 'swim'; this.mt = 0; }
      if (this.dipper && this.surf !== null) {
        this.dipT = (this.dipT || 0) + 1;
        const c = this.dipT % (this.cycleT + 170);
        if (c === this.cycleT) { this.mode = 'worry'; this.mt = 0; }
        if (this.mode === 'worry') { if (this.mt % 15 === 0) sfx(this, 'tick'); if (this.mt % 6 === 0) bubble(L, this.cx + J.rr(-12, 12), this.surf + 2); if (this.mt >= 60) { this.mode = 'dive'; this.mt = 0; sfx(this, 'flap'); burst(L, this.cx, this.surf, 8, BUBBLE, { speed: 1.6, angle: -Math.PI / 2, spread: 1.6, g: 0.12 }); } }
        if (this.mode === 'dive') { this.sink = Math.min(18, this.sink + 1); this.platform = this.sink < 6; if (this.mt % 8 === 0) bubble(L, this.cx + J.rr(-10, 10), this.surf + 4); if (this.mt >= 100) { this.mode = 'rise'; this.mt = 0; } }
        if (this.mode === 'rise') { this.sink = Math.max(0, this.sink - 1); if (this.sink === 0) { this.mode = 'swim'; this.mt = 0; this.platform = true; burst(L, this.cx, this.surf, 6, BUBBLE, { speed: 1.2, angle: -Math.PI / 2, spread: 1.4, g: 0.12 }); } }
      }
      if (this.surf !== null) this.y = this.surf - 8 + Math.round(Math.sin(this.t * 0.06)) + (this.sq > 4 ? 1 : 0) + Math.min(this.sink, 6);
      this.dx = this.x - ox; this.dy = this.y - oy;
      if (rider) p.y = this.y - p.h;
    }
    contact() {}
    hit(kind) { if (kind === 'star' || kind === 'mega') return 'pass'; if (this.duck === 0) { this.duck = 30; this.flash = 6; J.audio.play('bump'); } return 'block'; }
    pose() {
      if (this.mode === 'worry') return this.mt % 16 < 8 ? 'e_turtle_tele' : 'e_turtle_tele2';
      if (this.duck > 0 || this.mode === 'dive') return 'e_turtle_dip';
      return this.cycle(this.mode === 'turn' ? 16 : this.rider ? 8 : 11);
    }
    draw(ctx, cx, cy) {
      if (this.mode === 'dive' && this.sink >= 18) return;
      const n = this.pose(), d = A.defs[n]; if (!d) return;
      // the shell top is the platform surface (sprite top = outline row just above it)
      const X = Math.round(this.cx - cx), Y = Math.round(this.y - cy) - 1 + d.h;
      const o = { flip: this.dir < 0, sil: this.flash > 0 && this.flash % 4 < 2 ? '#ffffff' : undefined };
      if (this.sink > 0 && this.surf !== null) { // slip under the waterline
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, Math.round(this.surf - cy) + 4); ctx.clip();
        A.draw(ctx, n, X, Y + Math.max(0, this.sink - 6), o); ctx.restore(); return;
      }
      A.draw(ctx, n, X, Y, o);
    }
  }

  // ---- Polly Roger: pirate parrot. Squawks over Jamie (0.47 s, the fuse lights) and drops a
  // bomb that bounces once and goes off a second later. The blast also hurts other foes.
  class PollyBomb extends Ent {
    constructor(L, x, y, vx) { super(L, x - 4, y - 4, 8, 8); this.vx = vx; this.vy = 0.6; this.fuse = 80; this.bounced = false; this.landed = false; this.alwaysAwake = true; this.light = 16; }
    update() {
      this.t++;
      const L = this.level, room = L.room, p = this.p;
      this.vy = Math.min(this.vy + 0.22, 5);
      J.phys.moveX(this, room, L); if (this.hitWall) this.vx = -this.vx * 0.5;
      J.phys.moveY(this, room, L);
      if (this.onGround) {
        if (!this.bounced) { this.bounced = true; this.vy = -2; this.vx *= 0.5; J.audio.play('bump'); }
        else if (!this.landed) { this.landed = true; this.vx = 0; L.dust(this.cx, this.y + this.h, 2); }
      }
      if (liquidAt(room, this.cx, this.cy)) { this.dead = true; burst(L, this.cx, this.cy, 8, ['#ffffff', '#c8d0e8'], { speed: 1, angle: -Math.PI / 2, spread: 1.2, life: 26, g: -0.03 }); J.audio.play('thaw'); return; }
      if (!this.bounced && playerAlive(p) && J.overlap(this, p)) this.fuse = 0; // a direct hit goes off at once
      if (this.t % 3 === 0) mote(L, this.cx + 1, this.y - 3, J.rr(-0.6, 0.6), -0.8, J.pick(['#fff6a0', '#ffc93a', '#ff7a1e']), 10);
      if (this.fuse % (this.fuse > 30 ? 16 : 6) === 0) sfx(this, 'tick');
      if (--this.fuse <= 0) { this.dead = true; explode(L, this.cx, this.cy - 2, 22, this); return; }
      if (this.y > room.pxH + 16) this.dead = true;
    }
    draw(ctx, cx, cy) {
      const hot = this.fuse < 45 && this.t % (this.fuse < 20 ? 4 : 8) < (this.fuse < 20 ? 2 : 3);
      const s = this.fuse < 12 ? 1 + (12 - this.fuse) * 0.02 : 1;
      this.spr(ctx, this.t % 6 < 3 ? 'e_bomb1' : 'e_bomb2', cx, cy, { oy: 1, variant: hot ? 'bomb_hot' : '', sx: s, sy: s });
    }
  }
  class Polly extends EnemyE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'parrot', w: 14, h: 14, frames: ['e_parrot1', 'e_parrot2', 'e_parrot3', 'e_parrot4'], animRate: 6, gravity: false, score: 300 });
      this.hurtF = 'e_parrot_hurt'; this.range = num(o.args, 0, 5) * TS; this.ox = this.x; this.oy = this.y; this.mode = 'fly'; this.mt = 0; this.bomb = true; this.reload = 0;
    }
    think() {
      const p = this.p, L = this.level; this.mt++;
      if (this.mode === 'fly') {
        this.x += this.dir * 0.9; this.y = this.oy + Math.sin(this.t * 0.06) * 3;
        if ((this.x > this.ox + this.range && this.dir > 0) || (this.x < this.ox - this.range && this.dir < 0)) this.dir = -this.dir;
        if (!this.bomb && --this.reload <= 0) { this.bomb = true; L.sparkle(this.cx, this.y + this.h + 6, 4); sfx(this, 'pop'); }
        if (this.bomb && playerAlive(p) && p.y > this.y + 12 && p.y - this.y < 180 && Math.abs(p.cx - (this.cx + this.dir * 20)) < 26) { this.mode = 'tele'; this.mt = 0; sfx(this, 'flap'); }
      } else {
        this.x += this.dir * 0.2; this.y = this.oy + Math.sin(this.t * 0.06) * 3;
        if (this.mt % 3 === 0) mote(L, this.cx + this.dir * 2 + 1, this.y + this.h + 1, J.rr(-0.6, 0.6), -0.6, J.pick(['#fff6a0', '#ffc93a']), 8);
        if (this.mt % 9 === 0) sfx(this, 'tick');
        if (this.mt >= 28) { L.add(new PollyBomb(L, this.cx + this.dir * 2, this.y + this.h + 4, this.dir * 0.6)); this.bomb = false; this.reload = 150; this.mode = 'fly'; this.mt = 0; sfx(this, 'flap'); }
      }
    }
    pose() { return this.mode === 'tele' ? (this.mt % 6 < 3 ? 'e_parrot_tele' : 'e_parrot_tele2') : this.cycle(); }
    draw(ctx, cx, cy) {
      if (this.bomb && !this.dying) {
        const hot = this.mode === 'tele' && this.mt % 6 < 3;
        A.draw(ctx, this.t % 8 < 4 ? 'e_bomb1' : 'e_bomb2', Math.round(this.cx + this.dir * 2 - cx), Math.round(this.y + this.h + 9 - cy), { variant: hot ? 'bomb_hot' : '' });
      }
      super.draw(ctx, cx, cy);
    }
  }

  // ---- Gusty: storm sprite. Inhales (0.53 s, cheeks swell, air streams in) then blows a
  // 7-tile gust that shoves Jamie away (no damage: the danger is the ledge behind you).
  class Gusty extends EnemyE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'gusty', w: 12, h: 14, frames: ['e_gusty1', 'e_gusty2', 'e_gusty3', 'e_gusty4'], animRate: 8, gravity: false, score: 300 });
      this.hurtF = 'e_gusty_hurt'; this.ox = this.x; this.oy = this.y; this.mode = 'idle'; this.mt = 0; this.cool = 50 + (x % 50);
      this.reach = num(o.args, 0, 7) * TS; this.fixedDir = o.args.includes('l') ? -1 : o.args.includes('r') ? 1 : 0;
    }
    think() {
      const p = this.p, L = this.level; this.mt++;
      const dx = p.cx - this.cx;
      if (this.fixedDir) this.dir = this.fixedDir; else if (this.mode === 'idle' && Math.abs(dx) > 4) this.dir = J.sign(dx);
      const back = this.mode === 'blow' ? Math.min(this.mt, 10) * 0.6 : this.mode === 'idle' ? Math.max(0, 6 - this.mt * 0.2) : 0;
      this.x = this.ox + Math.sin(this.t * 0.021) * 5 - this.dir * back; this.y = this.oy + Math.sin(this.t * 0.05) * 4;
      if (this.mode === 'idle') {
        if (this.cool > 0) this.cool--;
        else if (playerAlive(p) && Math.abs(dx) < this.reach + 16 && Math.abs(pcy(p) - this.cy) < 56 && J.sign(dx) === this.dir) { this.mode = 'inhale'; this.mt = 0; sfx(this, 'yoyo'); }
      } else if (this.mode === 'inhale') {
        if (this.mt % 2 === 0) { const r = J.rr(18, 34), a = J.rr(-0.9, 0.9); L.particles.add({ x: this.cx + this.dir * Math.cos(a) * r, y: this.cy + Math.sin(a) * r, vx: -this.dir * Math.cos(a) * 1.6, vy: -Math.sin(a) * 1.6, life: 12, color: J.pick(['#ffffff', '#d6f4ff']), size: 1, fade: true }); }
        if (this.mt >= 32) { this.mode = 'blow'; this.mt = 0; sfx(this, 'dash'); }
      } else {
        const x0 = this.dir > 0 ? this.cx + 4 : this.cx - 4 - this.reach, y0 = this.cy - 22;
        if (hitsBox(p, x0, y0, this.reach, 44)) { const f = 1 - Math.abs(p.cx - this.cx) / (this.reach + 32) * 0.4; shove(p, L, this.dir * (p.onGround ? 0.75 : 1.35) * f); }
        if (this.mt % 2 === 0 && this.onScreen()) L.particles.add({ x: this.cx + this.dir * J.rr(6, 30), y: y0 + J.rr(4, 40), vx: this.dir * J.rr(2.6, 4), vy: J.rr(-0.15, 0.15), life: Math.round(this.reach / 3.4), color: J.pick(['#ffffff', '#d6f4ff', '#9fd8f0']), size: 1, fade: true });
        if (this.mt % 10 === 0) sfx(this, 'jet');
        if (this.mt >= 72) { this.mode = 'idle'; this.mt = 0; this.cool = 100; }
      }
    }
    pose() { return this.mode === 'inhale' ? 'e_gusty_inhale' : this.mode === 'blow' ? 'e_gusty_blow' : this.cycle(); }
    draw(ctx, cx, cy) {
      // procedural wind: streaks rushing out (blow) or curling in (late inhale) show the push zone
      if (!this.dying && (this.mode === 'blow' || (this.mode === 'inhale' && this.mt > 12))) {
        const blow = this.mode === 'blow', R = this.reach, ox = Math.round(this.cx - cx), oy = Math.round(this.cy - cy);
        const fade = blow ? Math.min(1, (72 - this.mt) / 16) : 0.5;
        for (let k = 0; k < 9; k++) {
          const sp = blow ? 3.4 + (k % 3) * 0.6 : -1.6, ph = (k * 37 + this.mt * sp) % (blow ? R : 40);
          const d = blow ? 6 + ph : 34 + ((ph + 40) % 40) * -0.7, len = blow ? 6 + (k % 4) * 3 : 4;
          const ly = ((k * 29) % 40) - 20 + Math.round(Math.sin((this.mt + k * 11) * 0.2) * 1.5);
          const x = this.dir > 0 ? ox + d : ox - d - len;
          ctx.globalAlpha = fade * (blow ? 1 - ph / R * 0.7 : 0.8);
          ctx.fillStyle = k % 3 ? '#e6f8ff' : '#ffffff';
          ctx.fillRect(x, oy + (blow ? ly : Math.round(ly * (d - 6) / 40)), len, 1);
        }
        ctx.globalAlpha = 1;
      }
      super.draw(ctx, cx, cy);
    }
    look() {
      if (this.mode === 'inhale') { const s = 1 + Math.min(this.mt, 30) * 0.005; return { sx: s, sy: s, ox: this.mt > 24 && this.mt % 4 < 2 ? 1 : 0 }; }
      if (this.mode === 'blow') return { sx: this.mt < 6 ? 0.9 : 1, sy: this.mt < 6 ? 1.08 : 1 };
      return null;
    }
  }

  // ---- Ruin Sentinel: floating idol mask. While Jamie FACES it, it is stone: harmless,
  // invulnerable and solid on top (a moving step you can park). Turn your back and it wakes
  // (0.37 s shimmer) and drifts after you through walls.
  class Sentinel extends EnemyE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'sentinel', w: 16, h: 18, frames: ['e_sentinel1', 'e_sentinel2', 'e_sentinel3', 'e_sentinel4'], animRate: 9, gravity: false, score: 500, fireproof: true });
      this.hurtF = 'e_sentinel_hurt'; this.mode = 'stone'; this.mt = 0; this.platform = true; this.harmful = false; this.stompable = false; this.dx = 0; this.dy = 0;
      this.speed = num(o.args, 0, 1) * 0.62;
    }
    seen() {
      const p = this.p; if (!playerAlive(p)) return true;
      const dx = this.cx - p.cx;
      if (Math.abs(dx) > 320 || Math.abs(this.cy - pcy(p)) > 240) return true; // dormant far away
      return J.sign(dx) === p.facing || dx === 0;
    }
    think() {
      const p = this.p, L = this.level; this.mt++;
      const ox = this.x, oy = this.y;
      const ride = p.onGround && p.ground === this;
      const seen = ride || this.seen();
      if (this.mode === 'stone') { if (!seen) { this.mode = 'wake'; this.mt = 0; sfx(this, 'crumble'); burst(L, this.cx, this.cy, 5, ['#c0b49c', '#8a7d7c', '#f0ead0'], { speed: 1.2, g: 0.15 }); } }
      else if (this.mode === 'wake') {
        if (seen) this.petrify();
        else { if (this.mt % 4 === 0) mote(L, this.cx + J.rr(-7, 7), this.cy - 4, 0, -0.4, J.pick(['#5ad8f0', '#e6fbff']), 14, { glow: true }); if (this.mt >= 22) { this.mode = 'hunt'; this.mt = 0; this.platform = false; this.harmful = true; this.stompable = true; this.light = 30; } }
      } else if (seen) this.petrify();
      else {
        const dx = p.cx - this.cx, dy = pcy(p) - 4 - this.cy, d = Math.hypot(dx, dy) || 1;
        this.x += dx / d * this.speed; this.y += dy / d * this.speed * 0.8;
        if (Math.abs(dx) > 2) this.dir = J.sign(dx);
        if (this.t % 6 === 0) mote(L, this.cx + J.rr(-6, 6), this.y + this.h + 4, 0, 0.3, J.pick(['#c0b49c', '#8a7d7c']), 16);
      }
      this.dx = this.x - ox; this.dy = this.y - oy;
      if (ride) p.y = this.y - p.h;
    }
    petrify() {
      const L = this.level;
      this.mode = 'stone'; this.mt = 0; this.platform = true; this.harmful = false; this.stompable = false; this.light = 0;
      sfx(this, 'bump'); ring(L, this.cx, this.cy, 14, '#c0b49c'); burst(L, this.cx, this.y + this.h, 4, ['#c0b49c', '#8a7d7c'], { speed: 1, g: 0.15 });
    }
    contact() { if (this.mode === 'hunt') super.contact(); }
    hit(kind, src) {
      if (this.dying || this.dead) return 'pass';
      if (this.mode !== 'hunt' && kind !== 'mega' && kind !== 'bomb') { if (this.flash === 0) { this.flash = 6; J.audio.play('bump'); burst(this.level, this.cx, this.cy, 4, ['#ffffff', '#f0ead0'], { speed: 1.2, life: 10, size: 1 }); } return 'block'; }
      return super.hit(kind, src);
    }
    onDie() { for (let k = 0; k < 6; k++) this.level.particles.add({ type: 'debris', x: this.cx + J.rr(-6, 6), y: this.cy + J.rr(-6, 6), vx: J.rr(-1.5, 1.5), vy: J.rr(-3, -1), g: 0.25, life: 40, color: '#c0b49c', color2: '#574a5e' }); J.audio.play('break'); }
    pose() { return this.mode === 'stone' ? 'e_sentinel_stone' : this.mode === 'wake' ? (this.mt % 8 < 4 ? 'e_sentinel_stone' : 'e_sentinel1') : this.cycle(); }
    look() {
      const o = this._o || (this._o = {});
      o.oy = 7; o.ox = this.mode === 'wake' ? (this.mt % 4 < 2 ? 1 : -1) : 0;
      o.variant = this.mode === 'stone' || (this.mode === 'wake' && this.mt % 8 < 4) ? 'sentinel_stone' : '';
      return o;
    }
  }

  // ---- Slingstar: clings to a wall. Jamie crosses its line: it squishes (0.5 s, boing) and
  // flings itself spinning across to the far wall (spiky while flying), knocking out foes.
  class Slingstar extends EnemyE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'star', w: 14, h: 14, frames: ['e_star1'], gravity: false, score: 300 });
      this.hurtF = 'e_star_hurt'; this.mode = 'cling'; this.mt = 0; this.cool = 40; this.maxRun = num(o.args, 0, 16) * TS; this.spin = 0; this.ready = false; this.wall = 0;
      this.y -= 1;
    }
    setup() {
      const room = this.level.room, tx = Math.floor(this.cx / TS), ty = Math.floor(this.cy / TS);
      if (SOLID.has(room.tileAt(tx - 1, ty))) { this.x = tx * TS; this.wall = -1; this.dir = 1; }
      else if (SOLID.has(room.tileAt(tx + 1, ty))) { this.x = (tx + 1) * TS - this.w; this.wall = 1; this.dir = -1; }
      else { this.wall = 0; this.gravity = true; }
    }
    think() {
      if (!this.ready) { this.ready = true; this.setup(); }
      const p = this.p, L = this.level, room = L.room; this.mt++;
      if (this.mode === 'cling') {
        if (!this.wall) this.fall();
        if (this.cool > 0) this.cool--;
        else if (playerAlive(p) && J.sign(p.cx - this.cx) === this.dir && Math.abs(p.cx - this.cx) < 190 && Math.abs(pcy(p) - this.cy) < 22) { this.mode = 'tele'; this.mt = 0; sfx(this, 'spring'); }
      } else if (this.mode === 'tele') {
        if (!this.wall) this.fall();
        if (this.mt % 5 === 0) L.dust(this.wall ? (this.wall < 0 ? this.x : this.x + this.w) : this.cx - this.dir * 6, this.cy + J.rr(-5, 5), 1, this.dir);
        if (this.mt >= 30) { this.mode = 'fling'; this.mt = 0; this.sx0 = this.x; this.spiky = true; this.stompable = false; this.wall = 0; sfx(this, 'dash'); }
      } else if (this.mode === 'fling' || this.mode === 'drop') {
        this.spin += this.dir * 0.42;
        this.vx = this.dir * (this.mode === 'fling' ? 3.3 : 1.2); J.phys.moveX(this, room, L);
        if (this.mode === 'drop') { this.vy = Math.min(this.vy + 0.3, 6); J.phys.moveY(this, room, L); if (this.onGround) { this.mode = 'cling'; this.mt = 0; this.cool = 60; this.spiky = false; this.stompable = true; this.spin = 0; L.dust(this.cx, this.y + this.h, 3); sfx(this, 'bump'); return; } }
        for (const e of L.entities) if (e !== this && e.enemy && !e.dead && !e.dying && J.overlap(this, e)) e.hit('shell', this);
        if (this.t % 3 === 0) mote(L, this.cx - this.dir * 6, this.cy + J.rr(-4, 4), 0, 0, J.pick(['#fff0b0', '#ffbe5a']), 12);
        if (this.hitWall) {
          this.wall = this.dir; this.dir = -this.dir; this.mode = 'cling'; this.mt = 0; this.cool = 80; this.spiky = false; this.stompable = true; this.spin = 0; this.vy = 0; this.gravity = false;
          sfx(this, 'thud'); L.dust(this.wall > 0 ? this.x + this.w : this.x, this.cy, 4, -this.wall); if (this.onScreen()) L.shake(1, 4);
        } else if (this.mode === 'fling' && Math.abs(this.x - this.sx0) > this.maxRun) { this.mode = 'drop'; this.vy = 0; this.gravity = true; }
      }
    }
    pose() {
      if (this.mode === 'tele') return 'e_star_tele';
      if (this.mode === 'fling' || this.mode === 'drop') return 'e_star_spin';
      return this.t % 110 < 6 ? 'e_star2' : 'e_star1';
    }
    look() {
      if (this.mode !== 'tele') return null;
      const k = Math.min(1, this.mt / 20);
      return { sx: 1 - 0.18 * k, sy: 1 + 0.08 * k, ox: (this.wall || -this.dir) * Math.round(2 * k) + (this.mt % 4 < 2 ? 0 : 1) };
    }
    draw(ctx, cx, cy) {
      if ((this.mode !== 'fling' && this.mode !== 'drop') || this.dying) { super.draw(ctx, cx, cy); return; }
      const d = A.defs.e_star_spin; if (!d) return;
      for (let k = 2; k >= 0; k--) {
        const X = Math.round(this.cx - cx - this.dir * k * 7), Y = Math.round(this.cy - cy);
        ctx.save(); ctx.translate(X, Y); ctx.rotate(this.spin - this.dir * k * 0.4);
        A.draw(ctx, 'e_star_spin', 0, Math.round(d.h / 2), k ? { sil: '#ffbe5a', alpha: 0.45 - k * 0.15 } : {});
        ctx.restore();
      }
    }
  }

  // =====================================================================================
  // WORLD 8 · VELSCOUR'S DOMINION
  // =====================================================================================

  // ---- Dread Knight (mini-heavy, 3 hp): tower shield blocks shots from the front and stomps
  // just clang off the helm. Get close and he raises the greatsword (0.6 s) and slams it into
  // the floor (from the second hit on, the slam sends a shockwave). The blade sticks for ~1.6 s:
  // stomp him then. Shots from behind hurt too. Frost only chills him (slower).
  const SHIELDED = new Set(['fire', 'yoyo', 'boomerang', 'bubble', 'stone', 'gale', 'dash']);
  class DreadKnight extends WalkerE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'dknight', w: 18, h: 24, frames: ['e_dknight1', 'e_dknight2', 'e_dknight3', 'e_dknight4'], animRate: 11, speed: 0.32, hp: 3, edgeTurn: true, score: 1500, iceproof: false });
      this.hurtF = 'e_dknight_hurt'; this.mode = 'walk'; this.mt = 0; this.cool = 60; this.chill = 0; void o;
    }
    think() {
      const p = this.p, L = this.level; this.mt++;
      if (this.chill > 0) { this.chill--; if (this.t % 6 === 0) mote(L, this.cx + J.rr(-8, 8), this.y + J.rr(0, this.h), 0, 0.3, J.pick(['#ffffff', '#9fe2f6']), 14); }
      const slow = this.chill > 0 ? 0.55 : 1, dx = p.cx - this.cx;
      if (this.mode === 'walk') {
        if (this.cool > 0) this.cool--;
        if (this.t % 40 === 0 && playerAlive(p) && Math.abs(dx) < 220 && Math.abs(pcy(p) - this.cy) < 64) this.facePlayer();
        this.speed = (0.32 + 0.12 * (3 - this.hp)) * slow; this.walk();
        if (this.onGround && this.t % 44 === 0 && this.onScreen()) J.audio.play('step');
        if (this.cool === 0 && this.onGround && playerAlive(p) && J.sign(dx) === this.dir && Math.abs(dx) < 50 && Math.abs(p.y + p.h - this.y - this.h) < 36) { this.mode = 'tele'; this.mt = 0; this.vx = 0; sfx(this, 'roar'); }
      } else if (this.mode === 'tele') {
        this.vx = 0; this.fall();
        if (this.mt % 4 === 0) mote(L, this.cx + this.dir * 4 + J.rr(-1, 1), this.y - 14 + J.rr(-2, 2), 0, -0.2, '#ffffff', 10, { glow: true });
        if (this.mt >= Math.round(36 / slow)) { this.mode = 'slam'; this.mt = 0; }
      } else if (this.mode === 'slam') {
        if (this.mt <= 5 && J.phys.groundAhead(L.room, this.dir > 0 ? this.x + this.w + 3 : this.x - 3, this.y + this.h + 2)) { this.vx = this.dir * 3; J.phys.moveX(this, L.room, L); } else this.vx = 0; // lunging step into the swing
        this.fall();
        const bx = this.dir > 0 ? this.x + this.w - 2 : this.x - 24, by = this.y + this.h - 12;
        if (this.mt === 1) {
          sfx(this, 'thud'); if (this.onScreen()) L.shake(3, 10);
          L.dust(bx + 11, this.y + this.h, 6); burst(L, bx + 11, this.y + this.h - 2, 6, ['#ffffff', '#ffd27a', '#c0b0ec'], { speed: 2.2, angle: -Math.PI / 2, spread: 2, life: 14, size: 1 });
          if (this.hp < 3) L.add(new Shockwave(L, bx + 11 + this.dir * 8, this.y + this.h, this.dir));
        }
        if (this.mt <= 8 && hitsBox(p, bx, by, 26, 12)) p.hurt({ x: bx, y: by, w: 26, h: 12 });
        if (this.mt >= 10) { this.mode = 'stuck'; this.mt = 0; }
      } else if (this.mode === 'stuck') {
        this.vx = 0; this.fall();
        if (this.mt % 24 === 12) { sfx(this, 'step'); burst(L, this.cx + this.dir * 14, this.y + this.h - 2, 3, ['#c0b0ec', '#8270c4', '#ffffff'], { speed: 1.2, angle: -Math.PI / 2, spread: 1.4, life: 14, size: 1 }); }
        if (this.mt >= Math.round(96 / slow)) { this.mode = 'pull'; this.mt = 0; }
      } else if (this.mode === 'pull') {
        this.vx = 0; this.fall();
        if (this.mt >= 16) { this.mode = 'walk'; this.mt = 0; this.cool = 70; }
      } else { // reel: knocked back a step after a hit
        this.vx = -this.dir * 1.2; J.phys.moveX(this, L.room, L); this.fall();
        if (this.onGround && this.mt > 8) { this.mode = 'walk'; this.mt = 0; this.cool = 40; this.facePlayer(); }
      }
    }
    // Landing on the helm outside the punish window is a plain bounce (no damage, no score chain).
    contact() {
      const p = this.p, L = this.level;
      if (this.mode !== 'stuck' && playerAlive(p) && J.overlap(this, p) && !(p.invincible > 0 || p.mega > 0) && !(p.dashT > 0) && p.poundT === 0 && p.vy > 0 && p.prevBottom <= this.y + 10 + Math.max(0, p.vy - 3)) {
        const held = J.input.held.jump; p.vy = held ? -6.6 : -4.8; p.jumpHeld = held; p.onGround = false; p.y = this.y - p.h;
        J.audio.play('bump'); burst(L, p.cx, this.y, 5, ['#ffffff', '#ffe9a0'], { speed: 1.8, life: 10, size: 1 }); ring(L, p.cx, this.y, 10, '#c0b0ec');
        return;
      }
      super.contact();
    }
    damage(kind) {
      if (this.flash > 0) return 'block';
      this.hp--;
      if (this.hp <= 0) { this.kill(kind); if (kind === 'stomp') this.level.popScore(this.cx, this.y - 6, this.score); return 'hit'; }
      this.flash = 16; J.audio.play('bosshit'); this.mode = 'reel'; this.mt = 0; this.vy = -2.2; this.onGround = false;
      burst(this.level, this.cx, this.y + 6, 8, ['#c0b0ec', '#8270c4', '#ffffff'], { speed: 2 });
      return 'hit';
    }
    hit(kind, src) {
      const L = this.level;
      if (this.dying || this.dead) return 'pass';
      if (kind === 'stomp') {
        if (this.mode !== 'stuck') { J.audio.play('bump'); burst(L, this.cx, this.y, 5, ['#ffffff', '#ffe9a0'], { speed: 1.8, life: 10, size: 1 }); return 'block'; }
        return this.damage(kind);
      }
      if (kind === 'ice') { this.chill = 240; J.audio.play('freeze'); burst(L, this.cx, this.cy, 8, ['#ffffff', '#9fe2f6'], { speed: 1.6 }); return 'hit'; }
      if (kind === 'star' || kind === 'mega') { this.kill(kind); return 'hit'; }
      if (src && SHIELDED.has(kind) && this.mode !== 'stuck' && J.sign(src.cx - this.cx) === this.dir) {
        J.audio.play('bump'); burst(L, this.cx + this.dir * 10, this.cy, 4, ['#ffffff', '#ffd060'], { speed: 1.5, life: 10, size: 1 }); return 'block';
      }
      return this.damage(kind);
    }
    pose() {
      switch (this.mode) {
        case 'tele': case 'pull': return 'e_dknight_tele';
        case 'slam': return 'e_dknight_slam';
        case 'stuck': return Math.floor(this.mt / 12) % 2 ? 'e_dknight_stuck2' : 'e_dknight_stuck1';
        case 'reel': return 'e_dknight_hurt';
        default: return Math.abs(this.vx) > 0.05 ? this.cycle() : this.frames[0];
      }
    }
    look() {
      if (this.mode === 'tele') return { ox: this.mt > 18 && this.mt % 4 < 2 ? 1 : 0, sy: 1 + Math.min(this.mt, 20) * 0.003 };
      if (this.mode === 'slam' && this.mt < 4) return { sx: 1.06, sy: 0.94 };
      if (this.mode === 'stuck' && this.mt % 24 < 4) return { ox: -this.dir };
      return null;
    }
  }

  // ---- Rattlebones: skeleton soldier. A stomp (or any blow) knocks it into a bone pile; the
  // pile rattles (0.67 s) and stands back up faster each time. Stomp the pile to scatter it.
  class Rattlebones extends WalkerE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'rattle', w: 12, h: 20, frames: ['e_rattle1', 'e_rattle2', 'e_rattle3', 'e_rattle4'], animRate: 8, speed: 0.5, edgeTurn: !!o.edge, score: 300 });
      this.hurtF = 'e_rattle_hurt'; this.mode = 'walk'; this.mt = 0;
    }
    think() {
      const L = this.level; this.mt++;
      if (this.mode === 'walk') { this.walk(); return; }
      this.vx = 0; this.fall();
      if (this.mode === 'pile' && this.mt >= 150) { this.mode = 'rattle'; this.mt = 0; }
      else if (this.mode === 'rattle') {
        if (this.mt % 6 === 0) { sfx(this, 'tick'); mote(L, this.cx + J.rr(-6, 6), this.y + 2, J.rr(-0.5, 0.5), -1, '#f0ead0', 12, { g: 0.1 }); }
        if (this.mt >= 40) this.rise();
      } else if (this.mode === 'rise' && this.mt >= 10) { this.mode = 'walk'; this.mt = 0; this.harmful = true; }
    }
    resize(h) { const b = this.y + this.h; this.h = h; this.y = b - h; }
    collapse() {
      const L = this.level;
      this.mode = 'pile'; this.mt = 0; this.harmful = false; this.resize(10); this.speed = Math.min(1.1, this.speed + 0.15);
      J.audio.play('break');
      for (let k = 0; k < 4; k++) L.particles.add({ type: 'sprite', sprite: 'e_bone', x: this.cx, y: this.y, vx: J.rr(-1.6, 1.6), vy: J.rr(-3, -1.5), g: 0.25, life: 26, fade: true });
    }
    rise() { this.mode = 'rise'; this.mt = 0; this.resize(20); this.facePlayer(); this.vy = -2.4; J.audio.play('vine'); this.level.dust(this.cx, this.y + this.h, 3); }
    scatter(kind) {
      const L = this.level;
      this.dead = true; J.audio.play('break');
      if (kind !== 'stomp') L.popScore(this.cx, this.y, this.score * 2);
      L.particles.add({ type: 'sprite', sprite: 'e_skull', x: this.cx, y: this.y + 8, vx: (J.sign(this.cx - L.player.cx) || 1) * 1.2, vy: -3.6, g: 0.22, life: 50, fade: true });
      for (let k = 0; k < 6; k++) L.particles.add({ type: 'sprite', sprite: 'e_bone', x: this.cx + J.rr(-4, 4), y: this.y + 6, vx: J.rr(-2, 2), vy: J.rr(-3.5, -1.5), g: 0.25, life: 40, fade: true });
      ring(L, this.cx, this.cy, 14);
    }
    contact() { if (this.mode === 'walk' || this.mode === 'rise') super.contact(); else { const p = this.p; if (playerAlive(p) && J.overlap(this, p) && p.vy > 0 && p.prevBottom <= this.y + 6) { stompBounce(p, this.level, this.cx, this.y); this.scatter('stomp'); } } }
    hit(kind, src) {
      if (this.dying || this.dead) return 'pass';
      if (this.mode !== 'walk' && this.mode !== 'rise') { this.scatter(kind); return 'hit'; }
      if (kind === 'ice' || kind === 'fire' || kind === 'star' || kind === 'mega' || kind === 'pound' || kind === 'bump' || kind === 'bomb') return super.hit(kind, src);
      if (kind !== 'stomp') J.audio.play('kick');
      this.collapse(); return 'hit';
    }
    pose() {
      if (this.mode === 'pile') return 'e_rattle_pile1';
      if (this.mode === 'rattle') return this.mt % 6 < 3 ? 'e_rattle_pile2' : 'e_rattle_pile3';
      if (this.mode === 'rise') return 'e_rattle_hurt';
      return this.cycle(Math.max(5, Math.round(8 * 0.5 / this.speed)));
    }
    look() { return this.mode === 'rattle' ? { ox: this.mt % 4 < 2 ? 1 : -1 } : this.mode === 'rise' ? { sy: 0.7 + this.mt * 0.03, sx: 1.15 - this.mt * 0.015 } : null; }
  }

  // ---- Gloomhound: lurks as a shadow puddle (harmless, untouchable) that slides under Jamie.
  // It stops and boils (0.57 s), then the hound erupts upward, prowls, and sinks again.
  class Gloomhound extends WalkerE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'hound', w: 20, h: 12, frames: ['e_hound1', 'e_hound2', 'e_hound3', 'e_hound4'], animRate: 5, speed: 1.6, edgeTurn: true, score: 500, flat: 'e_hound_flat' });
      this.hurtF = 'e_hound_hurt'; this.mode = 'lurk'; this.mt = 0; this.cool = 40; this.harmful = false; this.stompable = false; this.light = 14; this.sense = num(o.args, 0, 8) * TS;
    }
    think() {
      const p = this.p, L = this.level, room = L.room; this.mt++;
      const dx = p.cx - this.cx;
      if (this.mode === 'lurk') {
        if (this.cool > 0) this.cool--;
        const hunting = this.cool === 0 && playerAlive(p) && Math.abs(dx) < this.sense && Math.abs(p.y + p.h - this.y - this.h) < 56;
        if (hunting && Math.abs(dx) > 5) this.dir = J.sign(dx);
        const sp = hunting ? 1.25 : 0.3;
        const ahead = J.phys.groundAhead(room, this.dir > 0 ? this.x + this.w + 1 : this.x - 1, this.y + this.h + 2);
        if (ahead && (!hunting || Math.abs(dx) > 5)) { this.vx = this.dir * sp; J.phys.moveX(this, room, L); if (this.hitWall && !hunting) this.dir = -this.dir; }
        else if (!ahead && !hunting) this.dir = -this.dir;
        this.fall();
        if (hunting && (Math.abs(dx) < 12 || this.mt > 300)) { this.mode = 'boil'; this.mt = 0; sfx(this, 'magnet'); }
      } else if (this.mode === 'boil') {
        this.vx = 0; this.fall(); this.light = 14 + this.mt;
        if (this.mt % 2 === 0) mote(L, this.cx + J.rr(-10, 10), this.y + this.h - 2, 0, -0.8 - Math.random() * 0.6, J.pick(['#9a8ae8', '#c8b8ff', '#fff6a0']), 18, { glow: true });
        if (this.mt >= 34) {
          this.mode = 'leap'; this.mt = 0; this.vy = -6.2; this.light = 14; this.vx = J.clamp(dx * 0.03, -0.9, 0.9); this.onGround = false;
          this.harmful = true; this.stompable = true; this.dir = J.sign(dx) || this.dir; sfx(this, 'jump2');
          burst(L, this.cx, this.y + this.h, 10, ['#352a6e', '#574aa6', '#9a8ae8'], { speed: 2.4, angle: -Math.PI / 2, spread: 1.6, g: 0.15, life: 22 });
        }
      } else if (this.mode === 'leap') {
        this.vy = Math.min(this.vy + 0.3, 6); J.phys.moveX(this, room, L); J.phys.moveY(this, room, L);
        if (this.onGround) { this.mode = 'run'; this.mt = 0; this.facePlayer(); L.dust(this.cx, this.y + this.h, 4); sfx(this, 'land'); }
      } else if (this.mode === 'run') {
        this.speed = 1.7; this.walk();
        if (this.mt >= 80) { this.mode = 'sink'; this.mt = 0; }
      } else {
        this.vx = 0; this.fall();
        if (this.mt % 4 === 0) mote(L, this.cx + J.rr(-8, 8), this.y + this.h - 3, 0, -0.5, '#574aa6', 14);
        if (this.mt >= 22) { this.mode = 'lurk'; this.mt = 0; this.cool = 70; this.harmful = false; this.stompable = false; }
      }
    }
    contact() { if (this.harmful) super.contact(); }
    hit(kind, src) { if (this.mode === 'lurk' || this.mode === 'boil') return 'pass'; return super.hit(kind, src); }
    pose() {
      if (this.mode === 'lurk') return this.cycle(9, PUD);
      if (this.mode === 'boil') return this.mt % 6 < 3 ? 'e_hound_pud3' : 'e_hound_pud2';
      if (this.mode === 'leap') return 'e_hound_leap';
      if (this.mode === 'sink') return 'e_hound2';
      return this.cycle();
    }
    look() {
      if (this.mode === 'boil') return { ox: this.mt % 4 < 2 ? 1 : 0, sx: 1 + this.mt * 0.004 };
      if (this.mode === 'sink') { const k = 1 - this.mt / 24; return { sy: Math.max(0.2, k), sx: 1 + (1 - k) * 0.3 }; }
      if (this.mode === 'leap') return { sy: this.vy < -3 ? 1.12 : 1, sx: this.vy < -3 ? 0.9 : 1 };
      return null;
    }
  }
  const PUD = ['e_hound_pud1', 'e_hound_pud2', 'e_hound_pud1', 'e_hound_pud3'];

  // ---- Hexmage: hooded demon mage. Casts a slow homing hex (0.6 s staff glow first), is open
  // for half a second, then blinks away: a swirl marks where it will reappear.
  class HexOrb extends EShot {
    constructor(L, x, y, dir) { super(L, x, y, dir * 0.9, -0.35, { w: 8, h: 8, ghost: true, frames: ['e_hexorb1', 'e_hexorb2'], stompable: true, life: 300, light: 30, trail: ['#d8ff8a', '#8fe04a', '#eaffb0'] }); }
    update() {
      if (this.t >= this.life - 1) { this.pop(); return; }
      const p = this.p;
      if (playerAlive(p) && this.t > 14) {
        const dx = p.cx - this.cx, dy = pcy(p) - this.cy, d = Math.hypot(dx, dy) || 1;
        this.vx += dx / d * 0.03; this.vy += dy / d * 0.03;
        const s = Math.hypot(this.vx, this.vy); if (s > 1.05) { this.vx *= 1.05 / s; this.vy *= 1.05 / s; }
      }
      this.flip = this.vx < 0;
      super.update();
    }
    draw(ctx, cx, cy) { if (this.life - this.t < 40 && this.t % 4 < 2) return; super.draw(ctx, cx, cy); }
  }
  class Hexmage extends EnemyE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'mage', w: 12, h: 22, frames: ['e_mage1', 'e_mage2', 'e_mage3', 'e_mage4'], animRate: 9, score: 600, fireproof: true, flat: 'e_mage_flat' });
      this.hurtF = 'e_mage_hurt'; this.range = num(o.args, 0, 5) * TS; this.mode = 'idle'; this.mt = 0; this.wait = 50 + (x % 40); this.alpha = 1; this.light = 22; this.ready = false;
    }
    think() {
      const p = this.p, L = this.level; this.mt++;
      if (!this.ready) { this.ready = true; this.hx = this.x; this.hy = this.y; }
      const dx = p.cx - this.cx;
      if (this.mode !== 'gone') this.fall();
      if (this.mode === 'idle') {
        if (Math.abs(dx) > 3) this.dir = J.sign(dx);
        if (this.mt >= this.wait && playerAlive(p) && Math.abs(dx) < 230 && Math.abs(pcy(p) - this.cy) < 120 && this.onScreen()) { this.mode = 'cast'; this.mt = 0; sfx(this, 'shield'); }
      } else if (this.mode === 'cast') {
        const sx = this.cx + this.dir * 7, sy = this.y + 1;
        if (this.mt % 2 === 0) { const a = Math.random() * 6.28, r = J.rr(10, 16); L.particles.add({ x: sx + Math.cos(a) * r, y: sy + Math.sin(a) * r, vx: -Math.cos(a) * r / 10, vy: -Math.sin(a) * r / 10, life: 10, color: J.pick(['#d8ff8a', '#8fe04a', '#ffffff']), size: 1, fade: true, glow: true }); }
        if (this.mt >= 36) { L.add(new HexOrb(L, sx, sy, this.dir)); sfx(this, 'pop'); this.mode = 'open'; this.mt = 0; }
      } else if (this.mode === 'open') {
        if (this.mt >= 32) { this.mode = 'out'; this.mt = 0; sfx(this, 'yoyo'); }
      } else if (this.mode === 'out') {
        this.alpha = 1 - this.mt / 18;
        if (this.mt === 9) { this.harmful = false; this.stompable = false; }
        if (this.mt % 3 === 0) mote(L, this.cx + J.rr(-6, 6), this.y + J.rr(0, this.h), 0, -0.6, J.pick(['#ff9ab8', '#dc4c84', '#d8ff8a']), 16);
        if (this.mt >= 18) { this.mode = 'gone'; this.mt = 0; this.alpha = 0; this.tx = this.pickSpot(); }
      } else if (this.mode === 'gone') {
        const a = this.mt * 0.3, r = 10 - this.mt * 0.25;
        mote(L, this.tx + this.w / 2 + Math.cos(a) * r, this.y + this.h / 2 + Math.sin(a) * r, 0, -0.2, J.pick(['#ff9ab8', '#d8ff8a', '#ffffff']), 12, { glow: true });
        if (this.mt >= 30) { this.x = this.tx; this.mode = 'in'; this.mt = 0; this.facePlayer(); }
      } else if (this.mode === 'in') {
        this.alpha = this.mt / 16;
        if (this.mt === 8) { this.harmful = true; this.stompable = true; }
        if (this.mt >= 16) { this.mode = 'idle'; this.mt = 0; this.alpha = 1; this.wait = 70; }
      }
    }
    pickSpot() {
      const room = this.level.room, p = this.p, w = this.w;
      for (let k = 0; k < 12; k++) {
        const x = Math.round(this.hx + (Math.random() * 2 - 1) * this.range);
        if (Math.abs(x + w / 2 - p.cx) < 56 || Math.abs(x - this.x) < 24) continue;
        if (!J.phys.groundAhead(room, x + w / 2, this.hy + this.h + 2)) continue;
        if (solidAt(room, x + 1, this.hy + 2) || solidAt(room, x + w - 1, this.hy + 2) || solidAt(room, x + 1, this.hy + this.h - 2) || solidAt(room, x + w - 1, this.hy + this.h - 2)) continue;
        return x;
      }
      return this.x;
    }
    contact() { if (this.harmful) super.contact(); }
    hit(kind, src) { if (this.mode === 'gone' || (this.mode === 'out' && this.mt >= 9) || (this.mode === 'in' && this.mt < 8)) return 'pass'; return super.hit(kind, src); }
    pose() {
      if (this.mode === 'cast') return this.mt < 18 ? 'e_mage_cast1' : 'e_mage_cast2';
      if (this.mode === 'open') return this.mt < 10 ? 'e_mage_cast1' : this.cycle(6);
      return this.cycle();
    }
    look() { return this.mode === 'cast' && this.mt >= 18 ? { ox: this.mt % 4 < 2 ? 1 : 0 } : null; }
    draw(ctx, cx, cy) {
      if (this.mode === 'gone') return;
      if (this.alpha < 1 && !this.dying) { ctx.globalAlpha = Math.max(0, this.alpha); super.draw(ctx, cx, cy); ctx.globalAlpha = 1; if (this.t % 2 === 0) this.spr(ctx, this.pose(), cx, cy, { flip: this.dir < 0, sil: '#ff9ab8', alpha: (1 - this.alpha) * 0.5, oy: -2 }); return; }
      super.draw(ctx, cx, cy);
    }
  }

  // ---- Hauntmail: an empty suit of armour. Hops at Jamie after raising its gauntlets (0.43 s).
  // Knock it down and the haunted helmet flies off and keeps chasing until it's stomped too.
  class HauntHelm extends EnemyE {
    constructor(l, x, y, o, born) {
      super(l, x, y, { kind: 'helm', w: 12, h: 11, frames: ['e_helm1', 'e_helm2', 'e_helm3', 'e_helm4'], animRate: 6, gravity: false, score: 300, light: 20 });
      this.hurtF = 'e_helm_hurt'; this.mode = born ? 'pop' : 'chase'; this.mt = 0; this.svx = 0; this.svy = born ? -3.2 : 0; void o;
    }
    think() {
      const p = this.p, L = this.level; this.mt++;
      if (this.mode === 'pop') { this.svy += 0.15; this.y += this.svy; if (this.mt >= 26) { this.mode = 'chase'; this.mt = 0; this.svy = 0; } }
      else {
        const dx = p.cx - this.cx, dy = pcy(p) - 10 - this.cy, near = playerAlive(p) && Math.abs(dx) < 260 && Math.abs(dy) < 200; // outrun it and it just hovers
        if (Math.abs(dx) > 3 && near) this.dir = J.sign(dx);
        this.svx = J.approach(this.svx, near ? J.clamp(dx * 0.02, -0.8, 0.8) : 0, 0.03); this.svy = J.approach(this.svy, near ? J.clamp(dy * 0.02, -0.6, 0.6) : 0, 0.03);
        this.x += this.svx; this.y += this.svy + Math.sin(this.t * 0.12) * 0.35;
      }
      if (this.t % 5 === 0) mote(L, this.cx - this.dir * 3 + J.rr(-2, 2), this.y + 1, 0, -0.5, J.pick(['#5ad8f0', '#e6fbff']), 14, { glow: true });
    }
    look() { return this.mode === 'pop' ? { ox: this.mt % 4 < 2 ? 1 : -1 } : null; }
  }
  class Hauntmail extends WalkerE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'mail', w: 14, h: 24, frames: ['e_mail1', 'e_mail2', 'e_mail3', 'e_mail4'], animRate: 10, speed: 0.45, edgeTurn: true, score: 300 });
      this.hurtF = 'e_mail_hurt'; this.mode = 'walk'; this.mt = 0; this.cool = 60; this.helm = null; void o;
    }
    think() {
      const p = this.p, L = this.level; this.mt++;
      const dx = p.cx - this.cx;
      if (this.mode === 'walk') {
        if (this.cool > 0) this.cool--;
        this.walk();
        if (this.cool === 0 && this.onGround && playerAlive(p) && J.sign(dx) === this.dir && Math.abs(dx) < 76 && Math.abs(p.y + p.h - this.y - this.h) < 24) { this.mode = 'tele'; this.mt = 0; sfx(this, 'step'); }
      } else if (this.mode === 'tele') {
        this.vx = 0; this.fall();
        if (this.mt % 4 === 0) mote(L, this.cx + J.rr(-3, 3), this.y + 1, 0, -0.8, J.pick(['#5ad8f0', '#e6fbff']), 16, { glow: true });
        if (this.mt >= 26) { this.mode = 'lunge'; this.mt = 0; this.vy = -3.4; this.onGround = false; sfx(this, 'jump2'); }
      } else if (this.mode === 'lunge') {
        this.vx = this.dir * 2.1; J.phys.moveX(this, L.room, L); this.fall();
        if (this.onGround && this.mt > 4) { this.mode = 'walk'; this.mt = 0; this.cool = 100; L.dust(this.cx, this.y + this.h, 3); sfx(this, 'step'); }
      } else { // heap: lies there while its helmet is about; crumbles once the helmet is gone
        this.vx = 0; this.fall();
        if (this.helm && (this.helm.dead || this.helm.dying)) { this.helm = null; this.mt = 0; this.mode = 'fade'; }
        if (this.mode === 'fade' && this.mt >= 40) { this.dead = true; burst(L, this.cx, this.y + 4, 6, ['#b4c4e6', '#6676a8'], { speed: 1, g: 0.1 }); }
      }
    }
    split() {
      const L = this.level;
      this.mode = 'heap'; this.mt = 0; this.harmful = false; this.stompable = false;
      const b = this.y + this.h; this.h = 9; this.y = b - 9;
      this.helm = new HauntHelm(L, this.cx - 8, this.y - 26, null, true); this.helm.dir = this.dir; this.helm.awake = true; L.add(this.helm);
      J.audio.play('kick'); ring(L, this.cx, this.y - 4, 12, '#5ad8f0');
      for (let k = 0; k < 3; k++) L.particles.add({ type: 'debris', x: this.cx + J.rr(-5, 5), y: this.y, vx: J.rr(-1.2, 1.2), vy: J.rr(-2.5, -1), g: 0.25, life: 24, color: '#b4c4e6', color2: '#3a4274' });
    }
    contact() { if (this.mode !== 'heap' && this.mode !== 'fade') super.contact(); }
    hit(kind, src) {
      if (this.dying || this.dead || this.mode === 'heap' || this.mode === 'fade') return 'pass';
      if (kind === 'ice' || kind === 'star' || kind === 'mega' || kind === 'bump') return super.hit(kind, src);
      if (kind !== 'stomp') J.audio.play('kick');
      this.split(); return 'hit';
    }
    pose() {
      if (this.mode === 'heap' || this.mode === 'fade') return 'e_mail_heap';
      if (this.mode === 'tele') return 'e_mail_tele';
      if (this.mode === 'lunge') return 'e_mail2';
      return this.cycle();
    }
    look() {
      if (this.mode === 'fade') return { alpha: 1 - this.mt / 40, ox: this.mt % 4 < 2 ? 1 : 0 };
      if (this.mode === 'tele') return { ox: this.mt % 4 < 2 ? 1 : 0, sy: 0.94, sx: 1.05 };
      if (this.mode === 'lunge') return { sy: this.vy < 0 ? 1.08 : 0.95, sx: this.vy < 0 ? 0.94 : 1.04 };
      return null;
    }
  }
  // 'mail' places a whole suit; 'mail:helm' places a lone haunted helmet (flier).
  class MailSpawn { constructor(l, x, y, o) { return o.args[0] === 'helm' ? new HauntHelm(l, x, y, o, false) : new Hauntmail(l, x, y, o); } }

  // ---- Cinderdrip: molten blob crawling along a ceiling. Swells (0.67 s, hiss) over Jamie and
  // lets a drop fall that leaves a burning puddle for 2.5 s. Bonk the ceiling near it to knock it
  // down: dazed on the floor it can be stomped, otherwise it floats back up.
  class FirePuddle extends Ent {
    constructor(L, x, y) { super(L, x - 6, y - 6, 12, 6); this.life = 150; this.light = 30; this.alwaysAwake = true; }
    update() {
      this.t++; const L = this.level, p = this.p;
      if (this.t > this.life) { this.dead = true; return; }
      if (this.t > 4 && hitsBox(p, this.x + 1, this.y + 1, this.w - 2, this.h) && !(p.invincible > 0 || p.mega > 0)) p.hurt(this);
      if (this.t % 7 === 0 && this.onScreen()) mote(L, this.x + J.rr(1, this.w - 1), this.y, J.rr(-0.2, 0.2), -0.7, J.pick(['#fff6a0', '#ffc93a', '#ff7a1e']), 18, { glow: true });
    }
    draw(ctx, cx, cy) {
      const left = this.life - this.t;
      if (left < 40 && this.t % 4 < 2) return;
      const s = left < 40 ? 0.5 + left / 80 : Math.min(1, this.t / 8);
      this.spr(ctx, 'e_dripfire' + (1 + Math.floor(this.t / 5) % 3), cx, cy, { oy: 1, sy: s, sx: 1.4 });
    }
  }
  class DripBlob extends EShot {
    constructor(L, x, y) { super(L, x, y, 0, 0.4, { w: 6, h: 8, g: 0.2, sprite: 'e_dripblob', light: 24, trail: ['#ffd060', '#ff7a1e'] }); }
    pop() {
      const L = this.level;
      this.dead = true;
      if (liquidAt(L.room, this.cx, this.y + this.h + 1)) { burst(L, this.cx, this.y + this.h, 6, ['#ffffff', '#c8d0e8'], { speed: 1, angle: -Math.PI / 2, spread: 1, g: -0.03, life: 24 }); J.audio.play('thaw'); return; }
      burst(L, this.cx, this.y + this.h, 6, ['#fff6a0', '#ffc93a', '#ff7a1e'], { speed: 1.6, angle: -Math.PI / 2, spread: 2, g: 0.15, life: 16 });
      if (this.onGround) { L.add(new FirePuddle(L, this.cx, this.y + this.h)); J.audio.play('fire'); }
    }
  }
  class Cinderdrip extends EnemyE {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'drip', w: 14, h: 10, frames: ['e_drip1', 'e_drip2', 'e_drip3', 'e_drip4'], animRate: 10, gravity: false, stompable: false, spiky: true, fireproof: true, score: 400, light: 28 });
      this.hurtF = 'e_drip_hurt'; this.mode = 'crawl'; this.mt = 0; this.cool = 40; this.speed = num(o.args, 0, 1) * 0.35; this.ready = false; this.ceilY = null;
    }
    setup() {
      const room = this.level.room, tx = Math.floor(this.cx / TS), ty = Math.floor(this.y / TS);
      for (let k = 0; k <= 8; k++) if (SOLID.has(room.tileAt(tx, ty - k))) { this.ceilY = (ty - k + 1) * TS; this.y = this.ceilY; break; }
      if (this.ceilY === null) { this.mode = 'fallen'; this.gravity = true; this.spiky = false; this.stompable = true; }
    }
    think() {
      if (!this.ready) { this.ready = true; this.setup(); }
      const p = this.p, L = this.level, room = L.room; this.mt++;
      const hc = p.hitCeil;
      if (hc && this.ceilY !== null && (this.mode === 'crawl' || this.mode === 'swell' || this.mode === 'spent') && (hc.ty + 1) * TS === this.ceilY && Math.abs(hc.tx * TS + 8 - this.cx) < 30) { this.knock(); return; }
      if ((this.mode === 'crawl' || this.mode === 'spent') && !solidAt(room, this.x + 2, this.ceilY - 2) && !solidAt(room, this.x + this.w - 2, this.ceilY - 2)) { this.knock(); return; } // its ceiling was smashed
      if (this.mode === 'crawl') {
        const fx = this.dir > 0 ? this.x + this.w + 1 : this.x - 1;
        if (!solidAt(room, fx, this.ceilY - 2) || solidAt(room, fx, this.ceilY + 4)) this.dir = -this.dir; else this.x += this.dir * this.speed;
        if (this.cool > 0) this.cool--;
        else if (playerAlive(p) && p.y > this.y && p.y - this.y < 14 * TS && Math.abs(p.cx - this.cx) < 18) { this.mode = 'swell'; this.mt = 0; sfx(this, 'fire'); }
      } else if (this.mode === 'swell') {
        if (this.mt % 5 === 0) mote(L, this.cx + J.rr(-3, 3), this.y + 12, 0, 0.6, J.pick(['#fff6a0', '#ffc93a']), 10, { glow: true });
        if (this.mt >= 40) { L.add(new DripBlob(L, this.cx, this.y + 13)); sfx(this, 'pop'); this.mode = 'spent'; this.mt = 0; }
      } else if (this.mode === 'spent') {
        if (this.mt >= 90) { this.mode = 'crawl'; this.mt = 0; this.cool = 30; }
      } else if (this.mode === 'fallen') {
        this.fall();
        if (this.onGround) { this.mode = 'dazed'; this.mt = 0; L.dust(this.cx, this.y + this.h, 4); sfx(this, 'thud'); }
      } else if (this.mode === 'dazed') {
        this.vx = 0; this.fall();
        if (this.mt % 10 === 0) mote(L, this.cx + Math.cos(this.mt * 0.3) * 7, this.y - 3, 0, -0.2, '#fff6a0', 12);
        if (this.mt >= 170 && this.ceilY !== null) { this.mode = 'return'; this.mt = 0; this.gravity = false; this.stompable = false; this.spiky = true; sfx(this, 'fire'); }
      } else if (this.mode === 'return') {
        this.y -= 2.2; if (this.t % 3 === 0) mote(L, this.cx + J.rr(-4, 4), this.y + this.h, 0, 0.5, J.pick(['#ffc93a', '#ff7a1e']), 12);
        if (this.y <= this.ceilY) { this.y = this.ceilY; this.mode = 'crawl'; this.mt = 0; this.cool = 60; }
      }
    }
    knock() {
      const L = this.level;
      this.mode = 'fallen'; this.mt = 0; this.gravity = true; this.vy = 0.5; this.spiky = false; this.stompable = true; this.cool = 60;
      J.audio.play('kick'); burst(L, this.cx, this.y, 6, ['#fff6a0', '#ffc93a'], { speed: 1.5, life: 14, size: 1 });
    }
    hit(kind, src) {
      if (this.dying || this.dead) return 'pass';
      if (kind === 'ice') { burst(this.level, this.cx, this.cy, 10, ['#ffffff', '#c8d0e8'], { speed: 1.2, angle: -Math.PI / 2, spread: 2, g: -0.04, life: 30 }); J.audio.play('thaw'); this.kill('ice'); return 'hit'; }
      if (kind === 'bump' && this.mode === 'crawl') { this.knock(); return 'hit'; }
      return super.hit(kind, src);
    }
    pose() {
      if (this.mode === 'swell') return 'e_drip_swell';
      if (this.mode === 'spent') return this.mt < 60 ? 'e_drip_spent' : this.cycle();
      if (this.mode === 'fallen' || this.mode === 'dazed') return this.mt % 40 < 34 || this.mode === 'fallen' ? 'e_drip_hurt' : 'e_drip2';
      return this.cycle();
    }
    draw(ctx, cx, cy) {
      const n = this.dying || this.flash > 0 ? this.hurtF : this.pose(), d = A.defs[n]; if (!d) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y - cy);
      if (this.dying) { const hh = Math.round(d.h / 2); ctx.save(); ctx.translate(X, Y + hh); ctx.scale(1, -1); A.draw(ctx, n, 0, 1 - hh, { flip: this.dir < 0 }); ctx.restore(); return; }
      const sw = this.mode === 'swell' ? Math.min(1, this.mt / 30) : 0;
      const o = { flip: this.dir < 0, sil: this.flash > 0 && this.flash % 4 < 2 ? '#ffffff' : undefined };
      if (sw) { o.sx = 1 - sw * 0.1 + (this.mt % 6 < 3 ? 0.04 : 0); o.sy = 1 + sw * 0.15; }
      // the hanging sprites are anchored at their top row; stretch them downwards from the ceiling
      if (o.sy) { const h = Math.round(d.h * o.sy), w = Math.round(d.w * o.sx); ctx.drawImage(o.sil ? A.silhouette(n, o.sil, o.flip) : A.get(n, '', o.flip), X - Math.round(w / 2), Y - 1, w, h); return; }
      A.draw(ctx, n, X, Y, o);
    }
  }

  // ---- Soulbound: two flaming skulls joined by a searing tether. The pair scissors open and
  // shut ('v' vertical, 'h' horizontal) or turns like a bar ('spin'); time the gap. Destroy one
  // and the tether snaps: the other wails (0.6 s, turns blue) and hunts Jamie for 8 s.
  class SoulSkull extends EnemyE {
    constructor(l, x, y, o, lead) {
      super(l, x, y, { kind: 'soul', w: 12, h: 12, frames: ['e_soul1', 'e_soul2', 'e_soul3', 'e_soul4'], animRate: 5, gravity: false, score: 400, fireproof: true, light: 24 });
      this.hurtF = 'e_soul_hurt'; this.mode = 'bound'; this.mt = 0; this.svx = 0; this.svy = 0;
      if (lead) { this.mate = lead; this.lead = false; this.alwaysAwake = true; }
      else {
        this.lead = true; this.mate = null;
        const a = o.args;
        this.r = num(a, 0, 3) * TS; this.sp = num(a, 1, 1);
        this.style = a.includes('spin') ? 'spin' : a.includes('h') ? 'h' : 'v';
        this.ox = this.cx; this.oy = this.cy; this.ph = (x * 0.37) % 6.28;
      }
    }
    place(e, px, py) { e.x = px - e.w / 2; e.y = py - e.h / 2; }
    think() {
      const p = this.p, L = this.level; this.mt++;
      if (this.lead && !this.mate) { this.mate = new SoulSkull(L, this.x, this.y, null, this); L.add(this.mate); }
      if (this.mode === 'bound') {
        const m = this.mate;
        if (!m || m.dead || m.dying) { this.unbind(); return; }
        if (Math.abs(p.cx - this.cx) > 3) this.dir = J.sign(p.cx - this.cx);
        if (!this.lead) return; // the leader moves both
        const t = this.t * this.sp + this.ph * 40;
        let th, sep, cx = this.ox, cy = this.oy;
        if (this.style === 'spin') { th = t * 0.012; sep = this.r; }
        else {
          sep = this.r * (0.12 + 0.88 * (0.5 - 0.5 * Math.cos(t * 0.018)));
          if (this.style === 'v') { th = Math.PI / 2; cx += Math.sin(t * 0.007) * this.r * 0.6; }
          else { th = Math.sin(t * 0.011) * 0.3; cy += Math.sin(t * 0.023) * 14; }
        }
        const ux = Math.cos(th) * sep, uy = Math.sin(th) * sep;
        this.place(this, cx - ux, cy - uy + Math.sin(this.t * 0.1) * 1.5); this.place(m, cx + ux, cy + uy - Math.sin(this.t * 0.1) * 1.5);
        if (this.t % 4 === 0 && this.onScreen()) { const f = Math.random(); mote(L, this.cx + (m.cx - this.cx) * f, this.cy + (m.cy - this.cy) * f, J.rr(-0.3, 0.3), -0.4, J.pick(['#ffd0f0', '#ff7ac8', '#ffffff']), 12, { glow: true }); }
        this.tether(m);
      } else if (this.mode === 'wail') {
        if (this.mt % 4 === 0) burst(L, this.cx, this.cy, 2, ['#8ee0ff', '#5ad8f0', '#ffffff'], { speed: 1.4, life: 12, size: 1 });
        if (this.mt >= 36) { this.mode = 'hunt'; this.mt = 0; }
      } else if (this.mode === 'hunt') {
        const dx = p.cx - this.cx, dy = pcy(p) - 4 - this.cy, d = Math.hypot(dx, dy) || 1;
        this.svx += dx / d * 0.04; this.svy += dy / d * 0.04;
        const s = Math.hypot(this.svx, this.svy); if (s > 1.0) { this.svx /= s; this.svy /= s; }
        this.x += this.svx; this.y += this.svy; if (Math.abs(dx) > 3) this.dir = J.sign(dx);
        if (this.t % 4 === 0) mote(L, this.cx + J.rr(-3, 3), this.y + 2, 0, -0.6, J.pick(['#8ee0ff', '#5ad8f0']), 14, { glow: true });
        if (this.mt >= 480) { this.mode = 'fade'; this.mt = 0; this.harmful = false; this.stompable = false; }
      } else {
        this.y -= 0.6; if (this.mt >= 40) this.dead = true;
      }
    }
    // the beam hurts along its length (the skulls themselves use the normal contact)
    tether(m) {
      const p = this.p; if (!playerAlive(p) || p.invincible > 0 || p.mega > 0) return;
      const x0 = this.cx, y0 = this.cy, dx = m.cx - x0, dy = m.cy - y0, len = Math.hypot(dx, dy);
      if (len < 14) return;
      for (let s = 7; s < len - 7; s += 3) {
        const x = x0 + dx * s / len, y = y0 + dy * s / len;
        if (x > p.x + 1 && x < p.x + p.w - 1 && y > p.y + 2 && y < p.y + p.h - 1) { p.hurt({ x: x - 2, y: y - 2, w: 4, h: 4 }); return; }
      }
    }
    unbind() {
      const L = this.level, m = this.mate;
      this.mode = 'wail'; this.mt = 0; this.svx = 0; this.svy = 0;
      J.audio.play('roar');
      if (m) for (let s = 0; s <= 1; s += 0.125) burst(L, this.cx + (m.cx - this.cx) * s, this.cy + (m.cy - this.cy) * s, 1, ['#ffd0f0', '#ff7ac8', '#ffffff'], { speed: 1.6, life: 18, size: 1 });
    }
    contact() { if (this.mode !== 'fade') super.contact(); }
    hit(kind, src) { if (this.mode === 'fade') return 'pass'; return super.hit(kind, src); }
    pose() { return this.mode === 'wail' ? 'e_soul_free' : this.cycle(); }
    look() {
      const free = this.mode !== 'bound';
      if (!free) return null;
      const o = this._o || (this._o = {});
      o.variant = 'soul_blue'; o.ox = this.mode === 'wail' && this.mt % 4 < 2 ? 1 : 0; o.alpha = this.mode === 'fade' ? 1 - this.mt / 40 : undefined;
      return o;
    }
    draw(ctx, cx, cy) {
      const m = this.mate;
      if (this.lead && this.mode === 'bound' && m && !m.dead && !m.dying && !this.dying) {
        const x0 = this.cx - cx, y0 = this.cy - cy, dx = m.cx - this.cx, dy = m.cy - this.cy, len = Math.hypot(dx, dy);
        const nx = -dy / (len || 1), ny = dx / (len || 1);
        for (let s = 5; s < len - 5; s += 2) {
          const j = (J.hash(s, this.t >> 2, 9) - 0.5) * 3 * Math.sin(Math.PI * s / len);
          const x = Math.round(x0 + dx * s / len + nx * j), y = Math.round(y0 + dy * s / len + ny * j);
          ctx.fillStyle = '#c8409a'; ctx.fillRect(x - 1, y - 1, 3, 3);
          ctx.fillStyle = (s + this.t) % 6 < 3 ? '#ffffff' : '#ffd0f0'; ctx.fillRect(x, y, 1, 1);
        }
      }
      super.draw(ctx, cx, cy);
    }
  }

  // ---------------------------------------------------------------- registry
  const KINDS = {
    angler: Angler, inkling: Inkling, eel: Zapeel, turtle: Ferryback, parrot: Polly, gusty: Gusty, sentinel: Sentinel, star: Slingstar,
    dknight: DreadKnight, rattle: Rattlebones, hound: Gloomhound, mage: Hexmage, mail: MailSpawn, drip: Cinderdrip, soul: SoulSkull,
  };
  for (const k in KINDS) J.registerEnemy(k, KINDS[k]);
  J.ENEMIES_E = Object.keys(KINDS);
})();
