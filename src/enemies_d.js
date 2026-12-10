'use strict';
/* Enemies set D: Sugarspire (world 5) and Starfall Reach (world 6). See docs/roster/enemies_d.md. */
(() => {
  const TS = J.TILE, A = J.art;
  const { T, SOLID } = J.tiles;
  const { Ent, Proj, Enemy, Shockwave, stompBounce, playerAlive } = J.ent;

  // ---------- helpers ----------
  const pcy = (p) => p.y + p.h / 2; // the player has cx but no cy
  const grav = (L) => (L.room && L.room.def && +L.room.def.gravity) || 1; // low-gravity rooms set room.def.gravity (~0.45)
  const solidAt = (L, px, py) => SOLID.has(L.room.tileAt(Math.floor(px / TS), Math.floor(py / TS)));
  const tileAtPx = (L, px, py) => L.room.tileAt(Math.floor(px / TS), Math.floor(py / TS));
  const isLiquid = (t) => t === T.LIQUIDTOP || t === T.LIQUID;
  const seq = (base, n) => Array.from({ length: n }, (_, i) => base + (i + 1));
  const cyc = (e, base, n, rate) => base + (1 + Math.floor(e.t / rate) % n);
  const hashPick = (x, y, arr) => arr[Math.floor(J.hash(Math.round(x / 4), Math.round(y / 4), 7) * arr.length) % arr.length];
  // what does the player's touch on a sub-box mean?  'star' | 'stomp' | 'side' | null
  function touch(e, box) {
    const p = e.p;
    if (!playerAlive(p) || !J.overlap(box, p)) return null;
    if (p.invincible > 0 || p.mega > 0) return 'star';
    const falling = p.vy > 0 || p.poundT > 0;
    const above = p.prevBottom <= box.y + Math.max(6, box.h * 0.45) + Math.max(0, p.vy - 3);
    return falling && above ? 'stomp' : 'side';
  }
  // harmless bounce off something springy / armoured
  const LIGHT = new Set(['fire', 'yoyo', 'boomerang', 'bubble', 'gale', 'buddy', 'shell', 'dash']);
  function bonk(p, vy = -5.2) { p.vy = vy; p.onGround = false; p.jumpHeld = false; p.airJumps = 0; p.canDash = true; p.poundT = 0; }

  // Base for this set: gravity-aware falling, palette variants, tumbling defeat, squash & stretch hooks.
  class DEnemy extends Enemy {
    constructor(l, x, y, cfg) { super(l, x, y, cfg); const m = /^(.*?)\d+$/.exec(this.frames[0] || ''); this.hurtF = cfg.hurtF || (m && A.defs[m[1] + '_hurt'] ? m[1] + '_hurt' : null); }
    // entities get their room only after construction, so terrain lookups wait for the first update
    update() { if (!this.inited) { this.inited = true; if (this.init) this.init(this.room || this.level.room); } super.update(); }
    fall() { if (!this.gravity) return; const g = grav(this.level); this.vy = Math.min(this.vy + 0.32 * g, g < 1 ? 4 : 6); J.phys.moveY(this, this.level.room, this.level); }
    drawFrame(ctx, cx, cy, name, o = {}) {
      if (this.variant && !o.variant) o.variant = this.variant;
      const flip = o.flip !== undefined ? o.flip : this.dir < 0;
      if (this.dying) {
        if (this.hurtF) name = this.hurtF;
        const d = A.defs[name]; if (!d) return;
        ctx.save(); ctx.translate(Math.round(this.cx - cx), Math.round(this.cy - cy)); ctx.rotate((this.t - this.dieT) * 0.22 * (this.vx < 0 ? -1 : 1));
        A.draw(ctx, name, 0, Math.round(d.h / 2), { flip, variant: o.variant }); ctx.restore(); return;
      }
      if (this.flash > 0 && this.flash % 4 < 2) { this.spr(ctx, name, cx, cy, Object.assign({}, o, { flip, sil: '#ffffff' })); return; }
      this.spr(ctx, name, cx, cy, Object.assign({}, o, { flip }));
    }
    draw(ctx, cx, cy) {
      if (this.flatT > 0) { if (this.flat) this.spr(ctx, this.flat, cx, cy, { flip: this.dir < 0, variant: this.variant, alpha: this.flatT > 22 ? 1 - (this.flatT - 22) / 9 : 1 }); return; }
      this.drawFrame(ctx, cx, cy, this.frameName());
    }
  }
  class DWalker extends DEnemy { constructor(l, x, y, cfg) { super(l, x, y, cfg); this.walker = true; } }

  // =====================================================================================
  //                                   WORLD 5 - SUGARSPIRE
  // =====================================================================================

  // ---- Gummo: a hopping gumdrop and a living spring. Its colour sets how it hops and how high it throws
  //      Jamie: warm (red, pink) = low, fast skips; green / yellow = middling; cool (blue, purple) = huge,
  //      slow arcs. A stomp never hurts it (no more splitting): it squashes and flings Jamie up, higher
  //      still when it was rising. Touching its side hurts. Shots, ice and heavy hits pop it. ----
  const GUM = { red: 'gum_red', yel: 'gum_yel', pur: 'gum_pur', blu: 'gum_blu', pnk: 'gum_pnk', grn: '' };
  const GUM_TIER = { red: 0, pnk: 0, grn: 1, yel: 1, blu: 2, pur: 2 };
  //  hop: its take-off speed, vx: speed across, wait: frames between hops; up / held: Jamie's launch (JUMP up / held)
  const GUM_HOP = [
    { hop: 2.5, vx: 1.45, wait: 14, up: 5.4, held: 6.6, ring: 12 }, // Jamie ~3.5 / ~5 tiles
    { hop: 3.7, vx: 0.85, wait: 34, up: 6.8, held: 8.0, ring: 16 }, // ~5.5 / ~7.5 tiles
    { hop: 5.4, vx: 0.6, wait: 52, up: 8.2, held: 9.8, ring: 22 }, // ~8 / ~11 tiles
  ];
  class Gummy extends DWalker {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'gummy', w: 16, h: 14, frames: seq('ed_gummy', 4), flat: 'ed_gummy_flat', score: 200 });
      this.edgeTurn = !!o.edge;
      const c = (o.args || []).find((a) => a in GUM) || 'grn'; // no colour = green (middle bounce), so placements stay predictable
      this.variant = GUM[c]; this.tier = GUM_HOP[GUM_TIER[c]];
      this.wait = 20 + Math.floor(J.hash(x, y, 3) * 30); this.landT = 0; this.boingT = 0;
    }
    think() {
      const L = this.level, tr = this.tier;
      if (this.boingT > 0) this.boingT--;
      if (this.landT > 0) this.landT--;
      if (this.onGround) {
        this.vx = 0;
        if (--this.wait <= 0) {
          // look before leaping: turn at walls, ledges (edge) and liquid
          const fx = this.cx + this.dir * (14 + tr.vx * 6), t = tileAtPx(L, fx, this.y + this.h + 4);
          if (solidAt(L, fx, this.cy) || isLiquid(t) || t === T.SPIKES || (this.edgeTurn && !SOLID.has(t) && t !== T.ONEWAY)) this.dir *= -1;
          const g = grav(L);
          this.vy = -tr.hop * Math.sqrt(g); this.vx = this.dir * tr.vx * (g < 1 ? 0.8 : 1); this.onGround = false; this.wait = tr.wait;
        }
      } else { const v = this.vx; J.phys.moveX(this, L.room, L); if (this.hitWall) { this.dir *= -1; this.vx = -v * 0.5; } else this.vx = v; }
      const v = this.vx; this.fall(); this.vx = v;
      if (this.justLanded) { this.landT = 7; this.vx = 0; if (this.onScreen()) L.dust(this.cx, this.y + this.h, 2); }
    }
    // the trampoline: a fixed launch per colour (JUMP held = higher), plus half of the gummy's own rise
    boing(p) {
      const L = this.level, tr = this.tier, g = grav(L);
      p.vy = -((J.input.held.jump ? tr.held : tr.up) + Math.max(0, -this.vy) * 0.5) * Math.sqrt(g);
      p.y = Math.min(p.y, this.y - p.h); p.onGround = false; p.jumpHeld = false; p.stompGrace = 0; p.airJumps = 0; p.canDash = true; p.poundT = 0;
      this.boingT = 10; this.landT = 9; this.squash(1.55, 0.5); if (this.onGround) this.wait = Math.max(this.wait, 12);
      J.audio.play('spring'); L.hitstop(2);
      L.particles.add({ type: 'ring', x: this.cx, y: this.y, r0: 3, r1: tr.ring, life: 12, color: '#ffffff' });
      L.particles.burst(this.cx, this.y + 2, 6, { color: ['#ffffff', '#ffd6ee', '#dcff8e'], speed: 2.2, angle: -Math.PI / 2, spread: 2.2, life: 16, size: 1, g: 0.1, fade: true });
    }
    contact() {
      const p = this.p, L = this.level;
      if (this.boingT > 0 || this.frozenT) return;
      const k = touch(this, this);
      if (!k) return;
      if (k === 'star') { this.hit('star', p); return; }
      if (p.dashT > 0) { this.hit('dash', p); p.iframes = Math.max(p.iframes, 8); return; }
      if (k === 'stomp') { if (p.poundT > 0) { stompBounce(p, L, this.cx, this.y); p.vy = -3; this.hit('pound', p); } else this.boing(p); return; }
      p.hurt(this);
    }
    hit(kind, src) { if (kind === 'stomp') { this.squash(1.4, 0.6); return 'block'; } return super.hit(kind, src); }
    onDie() { this.level.particles.burst(this.cx, this.cy, 9, { color: ['#ffffff', '#dcff8e', '#ffd6ee'], speed: 2, life: 22, size: 2, g: 0.15, fade: true }); }
    frameName() {
      if (!this.onGround) return 'ed_gummy' + (this.vy < 0 ? 3 : 4);
      if (this.landT > 0 || this.wait < 9) return 'ed_gummy2';
      return 'ed_gummy1';
    }
    draw(ctx, cx, cy) {
      if (this.flatT > 0 || this.dying) return super.draw(ctx, cx, cy);
      // jelly wobble while resting, plus the squash & stretch of a boing or a landing
      const w = this.onGround && this.landT === 0 && this.wait >= 9 ? Math.sin(this.t * 0.25) * 0.04 : 0;
      const sx = this.sqx + w, sy = this.sqy - w;
      this.drawFrame(ctx, cx, cy, this.frameName(), sx !== 1 || sy !== 1 ? { sx, sy } : {});
    }
  }
  J.registerEnemy('gummy', Gummy);

  // ---- Jack-in-the-box: rattles when you come close, then the clown springs out ----
  class Jackbox extends DEnemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'jackbox', w: 16, h: 13, frames: ['ed_jack_box1'], score: 400, harmful: false });
      this.mode = 0; this.mt = -(+o.args[0] || 0) * 30; this.ext = 0; this.maxExt = (+o.args[1] || 2.5) * TS; this.boxH = 13;
    }
    get head() { return { x: this.cx - 8, y: this.boxY - this.ext - 15, w: 16, h: 15 }; }
    get boxY() { return this.y + this.h - this.boxH; }
    think() {
      const p = this.p, L = this.level;
      // the box itself obeys gravity; the collision box grows upward with the spring
      const by = this.boxY; this.y = by; this.h = this.boxH; this.fall();
      this.mt++;
      if (this.mode === 0) { this.ext = 0; if (this.mt > 40 && Math.abs(p.cx - this.cx) < 68 && Math.abs(pcy(p) - this.cy) < 72) { this.mode = 1; this.mt = 0; } }
      else if (this.mode === 1) { // rattle: the telegraph (0.55 s)
        if (this.mt % 8 === 1) { J.audio.play('tick'); L.particles.burst(this.cx + J.rr(-6, 6), this.y, 2, { color: ['#ffffff', '#ffd23a'], speed: 1.4, life: 12, size: 1, fade: true }); }
        if (this.mt > 33) { this.mode = 2; this.mt = 0; J.audio.play('spring'); L.particles.burst(this.cx, this.y, 10, { color: ['#ffffff', '#ffd23a', '#ff5a5a', '#b47aff'], speed: 2.6, life: 26, size: 2, g: 0.12, fade: true }); }
      } else if (this.mode === 2) { // out: overshoot then bob
        const k = Math.min(1, this.mt / 9);
        this.ext = this.maxExt * (k < 1 ? k * 1.15 : 1 + Math.sin(this.mt * 0.3) * 0.12 * Math.max(0, 1 - this.mt / 50));
        if (this.mt > 95) { this.mode = 3; this.mt = 0; }
      } else if (this.mode === 3) { this.ext = Math.max(0, this.ext - 2.2); if (this.ext === 0) { this.mode = 0; this.mt = -20; J.audio.play('bump'); } }
      if (this.ext > 0 && !this.broken) { const hd = this.head; this.h = this.y + this.h - hd.y; this.y = hd.y; }
    }
    contact() {
      const p = this.p, L = this.level;
      if (this.broken || !playerAlive(p)) return;
      const box = { x: this.x, y: this.boxY, w: this.w, h: this.boxH };
      if (this.ext > 10) {
        const k = touch(this, this.head);
        if (k === 'star') { this.hit('star', p); return; }
        if (k === 'stomp') { stompBounce(p, L, this.cx, this.head.y); this.hit(p.poundT > 0 ? 'pound' : 'stomp', p); return; }
        if (k === 'side') { p.hurt(this); return; }
      }
      // the closed box is a harmless springy toy: bounce off its lid
      const k = this.ext < 10 ? touch(this, box) : null;
      if (k === 'star') this.hit('star', p);
      else if (k === 'stomp') { if (p.poundT > 0) { this.hit('pound', p); return; } bonk(p); J.audio.play('bump'); if (this.mode === 0) { this.mode = 1; this.mt = 0; } }
    }
    hit(kind, src) {
      if (this.broken) return 'pass';
      if (this.ext < 10 && (LIGHT.has(kind) || kind === 'stomp')) { J.audio.play('bump'); this.level.particles.burst(this.cx, this.cy, 3, { color: ['#ffffff', '#ffd23a'], speed: 1.2, life: 10, size: 1 }); if (this.mode === 0) { this.mode = 1; this.mt = 0; } return 'block'; }
      return super.hit(kind, src);
    }
    kill(kind) { // the head flies off; the empty box stays behind as scenery
      const L = this.level, hd = this.head;
      J.audio.play('kick'); L.popScore(this.cx, hd.y, this.score);
      L.particles.add({ type: 'sprite', sprite: 'ed_jack_hurt', x: this.cx, y: hd.y + 20, vx: J.sign(this.cx - this.p.cx) * 1.6 || 1, vy: -4.5, g: 0.28, life: 60, fade: true });
      L.particles.burst(this.cx, hd.y + 8, 10, { color: ['#ffffff', '#ffd23a', '#ff5a5a'], speed: 2.4, life: 22, size: 2, fade: true });
      L.particles.add({ type: 'ring', x: this.cx, y: hd.y + 8, r0: 2, r1: 16, life: 10, color: '#ffffff' });
      this.broken = true; this.enemy = false; this.harmful = false; this.springLeft = this.ext; this.y = this.boxY; this.h = this.boxH; this.ext = 0; void kind;
    }
    update() { if (this.broken) { this.t++; if (this.springLeft > 0) this.springLeft = Math.max(0, this.springLeft - 1.5); this.fall(); return; } super.update(); }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.boxY + this.boxH - cy);
      const spring = (len, sway) => { // zig-zag coil
        for (let i = 0; i < len; i += 2) { const k = Math.floor(i / 2) % 4, ox = [-3, 0, 3, 0][k] + Math.round(sway * i / Math.max(1, len)); ctx.fillStyle = '#2a1631'; ctx.fillRect(X + ox - 2, Y - 13 - i - 2, 5, 3); ctx.fillStyle = k % 2 ? '#b0b6d8' : '#f4f6ff'; ctx.fillRect(X + ox - 1, Y - 13 - i - 1, 3, 1); }
      };
      if (this.broken) { if (this.springLeft > 0) spring(this.springLeft, 0); A.draw(ctx, 'ed_jack_open', X, Y, { flip: this.dir < 0 }); return; }
      if (this.dying) return super.draw(ctx, cx, cy);
      const sil = this.flash > 0 && this.flash % 4 < 2 ? '#ffffff' : undefined;
      if (this.ext > 0) {
        const sway = this.mode === 2 ? Math.sin(this.mt * 0.22) * 3 * Math.max(0.3, 1 - this.mt / 60) : 0;
        spring(this.ext, sway);
        A.draw(ctx, 'ed_jack_open', X, Y, { flip: this.dir < 0, sil });
        const laugh = this.mode === 2 && this.mt > 12;
        const n = laugh ? (Math.floor(this.mt / 6) % 2 ? 'ed_jack_laugh1' : 'ed_jack_laugh2') : 'ed_jack_head' + (1 + Math.floor(this.t / 8) % 2);
        A.draw(ctx, n, X + Math.round(sway), Y - 13 - Math.round(this.ext) + 9 + (laugh && this.mt % 12 < 6 ? 1 : 0), { flip: this.p.cx < this.cx, sil });
        return;
      }
      if (this.mode === 1) { A.draw(ctx, this.mt % 6 < 3 ? 'ed_jack_rattle1' : 'ed_jack_rattle2', X + (this.mt % 4 < 2 ? 1 : -1), Y - (this.mt % 8 < 2 ? 1 : 0), { flip: this.dir < 0, sil }); return; }
      A.draw(ctx, Math.floor(this.t / 30) % 2 ? 'ed_jack_box2' : 'ed_jack_box1', X, Y, { flip: this.dir < 0, sil });
    }
  }
  J.registerEnemy('jackbox', Jackbox);

  // ---- Tin Trooper: wind-up soldier; spiked helmet and armoured front until the spring runs down ----
  class Trooper extends DWalker {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'trooper', w: 12, h: 24, frames: seq('ed_trooper', 4), flat: 'ed_trooper_flat', speed: 0.9, edgeTurn: !o.args.includes('fall'), score: 400, animRate: 6, spiky: true, shieldFront: true });
      this.mode = 0; this.mt = Math.floor(J.hash(x, y, 5) * 120); this.run = (+o.args.find((a) => +a > 0) || 4) * 60;
    }
    think() {
      const L = this.level;
      this.mt++;
      if (this.mode === 0) { // marching; slows as the spring unwinds
        const left = this.run - this.mt, slow = left < 70;
        this.speed = slow ? 0.25 + 0.5 * Math.max(0, left / 70) : 0.9; this.animRate = slow ? 12 : 6;
        this.walk();
        if (this.onGround && this.mt % (slow ? 24 : 12) === 0 && this.onScreen()) J.audio.play('tick');
        if (left <= 0) { this.mode = 1; this.mt = 0; this.spiky = false; this.shieldFront = false; this.harmful = false; this.vx = 0; }
      } else if (this.mode === 1) { // run down: slumped and harmless - the punish window
        this.vx = 0; this.fall();
        if (this.mt % 40 === 10 && this.onScreen()) L.particles.add({ type: 'text', text: 'z', x: this.cx + this.dir * 6, y: this.y - 2, life: 36, color: '#c8f4ff' });
        if (this.mt > 150) { this.mode = 2; this.mt = 0; }
      } else { // rewinding: key spins, body rattles (0.6 s warning)
        this.vx = 0; this.fall();
        if (this.mt % 5 === 0) J.audio.play('tick');
        if (this.mt > 36) { this.mode = 0; this.mt = 0; this.spiky = true; this.shieldFront = true; this.harmful = true; L.particles.burst(this.cx - this.dir * 8, this.cy, 5, { color: ['#fff8b8', '#ffd23a'], speed: 1.6, life: 14, size: 1, fade: true }); }
      }
    }
    frameName() {
      if (this.mode === 1) return this.flash > 0 ? 'ed_trooper_hurt' : 'ed_trooper_sleep1';
      if (this.mode === 2) return cyc(this, 'ed_trooper_wind', 4, 3);
      if (this.run - this.mt < 70) return cyc(this, 'ed_trooper_slow', 2, 12);
      return cyc(this, 'ed_trooper', 4, 6);
    }
    draw(ctx, cx, cy) {
      if (this.flatT > 0 || this.dying) return super.draw(ctx, cx, cy);
      const o = this.mode === 2 ? { ox: this.mt % 4 < 2 ? 1 : -1 } : this.mode === 1 ? { oy: Math.sin(this.t * 0.06) > 0 ? 1 : 0 } : {};
      this.drawFrame(ctx, cx, cy, this.frameName(), o);
    }
  }
  J.registerEnemy('trooper', Trooper);

  // ---- Quackers: friendly rubber duck. Hop on and it ferries Jamie across the river ----
  class Ducky extends DEnemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'ducky', w: 22, h: 9, frames: seq('ed_ducky', 4), gravity: false, stompable: false, harmful: false, fireproof: true, iceproof: true, yoyoproof: true, score: 0 });
      this.platform = true; this.dx = 0; this.dy = 0;
      this.sy0 = y; this.y = y + 7; this.baseY = this.y; this.home = this.x; this.range = (+o.args.find((a) => +a > 0) || 0) * TS; this.idle = 0; this.sink = 0; this.rideT = 0;
    }
    init(room) { // afloat: sit low in the water so its back (the platform top) is level with the drawn back
      const t = room.tileAt(Math.floor(this.cx / TS), Math.floor(this.sy0 / TS) + 1);
      this.afloat = isLiquid(t); if (this.afloat) { this.y = this.baseY = this.sy0 + 10; }
    }
    canGo(dir) {
      const L = this.level, fx = dir > 0 ? this.x + this.w + 2 : this.x - 2, wy = this.sy0 + 16;
      if (solidAt(L, fx, this.sy0 + 8) || solidAt(L, fx, this.sy0 - 6)) return false;
      if (this.afloat && !isLiquid(tileAtPx(L, fx, wy + 2)) && !isLiquid(tileAtPx(L, fx, wy + 10))) return false;
      const lim = this.range || (this.afloat ? 1e9 : 6 * TS);
      return Math.abs(fx - this.w / 2 - this.home) <= lim || J.sign(this.home - this.x) === dir;
    }
    think() {
      const p = this.p, ox = this.x, oy = this.y;
      const ridden = p.onGround && p.ground === this && playerAlive(p);
      if (ridden) {
        if (this.rideT === 0) { J.audio.play('pop'); this.level.particles.burst(this.cx, this.y + 8, 6, { color: ['#ffffff', '#e8b07a'], speed: 1.6, angle: -Math.PI / 2, spread: 2.4, g: 0.15, life: 18, size: 2, fade: true }); this.dir = p.facing || this.dir; }
        this.rideT++; this.idle = 0;
        if (!this.canGo(this.dir)) { this.dir *= -1; if (!this.canGo(this.dir)) this.dir *= -1; else J.audio.play('bump'); }
        else this.x += this.dir * Math.min(1.15, 0.3 + this.rideT * 0.03);
        if (this.t % 5 === 0) this.level.particles.add({ x: this.cx - this.dir * 11, y: this.y + 8, vx: -this.dir * 0.6, vy: -0.4, g: 0.05, life: 16, color: J.pick(['#ffffff', '#f6cfa0']), size: 2, fade: true, shrink: true });
      } else {
        this.rideT = 0; this.idle++;
        if (this.idle > 120 && Math.abs(this.x - this.home) > 1) { this.dir = J.sign(this.home - this.x); this.x += this.dir * 0.5; }
      }
      this.sink = J.approach(this.sink, ridden ? 2 : 0, 0.25);
      this.y = this.baseY + Math.sin(this.t * 0.07) * 1.2 + this.sink;
      this.dx = this.x - ox; this.dy = this.y - oy;
      if (ridden) p.y = this.y - p.h;
    }
    contact() {}
    hit(kind) { if (kind === 'star' || kind === 'mega') return 'pass'; return 'block'; }
    frameName() { return this.rideT > 0 ? (Math.floor(this.t / 8) % 2 ? 'ed_ducky_ride1' : 'ed_ducky_ride2') : cyc(this, 'ed_ducky', 4, 14); }
    draw(ctx, cx, cy) { this.spr(ctx, this.frameName(), cx, cy, { flip: this.dir < 0, oy: this.afloat ? 5 : 0, ox: this.dir * 2 }); }
  }
  J.registerEnemy('ducky', Ducky);

  // ---- Jolly Juggler: unicycling clown who lobs bouncing balls ----
  class JBall extends Proj {
    constructor(level, x, y, vx, vy, variant) { super(level, x, y, 8, 8); this.vx = vx; this.vy = vy; this.variant = variant; this.bounces = 0; this.enemyShot = true; this.fireproof = true; this.g = 0.2 * grav(level); }
    update() {
      this.t++;
      const L = this.level, vx = this.vx;
      this.vy = Math.min(this.vy + this.g, 5);
      J.phys.moveX(this, L.room); if (this.hitWall) { this.pop(); return; }
      this.vx = vx;
      J.phys.moveY(this, L.room);
      if (this.onGround) { if (++this.bounces > 3) { this.pop(); return; } this.vy = -3.3 * Math.sqrt(this.g / 0.2) * (1 - this.bounces * 0.08); J.audio.play('bump'); L.dust(this.cx, this.y + this.h, 2); }
      if (this.t > 420 || this.y > L.room.pxH + 20) { this.dead = true; return; }
      const p = this.p;
      if (playerAlive(p) && J.overlap(this, p)) {
        if (p.vy > 0 && p.prevBottom <= this.y + 5) { this.dead = true; stompBounce(p, L, this.cx, this.y); this.burst(); return; }
        if (p.invincible > 0 || p.mega > 0) { this.pop(); return; }
        p.hurt(this); this.pop();
      }
    }
    burst() { this.level.particles.burst(this.cx, this.cy, 7, { color: ['#ffffff', '#ff5a5a', '#ffd23a', '#5ac8ff'], speed: 1.8, life: 16, size: 2, fade: true }); }
    pop() { this.dead = true; this.burst(); J.audio.play('pop'); }
    draw(ctx, cx, cy) { A.draw(ctx, Math.floor(this.t / 5) % 2 ? 'ed_jball1' : 'ed_jball2', Math.round(this.cx - cx), Math.round(this.cy - cy) + 5, { variant: this.variant }); }
  }
  const BALLS = ['', 'ball_blu', 'ball_yel'];
  class Juggler extends DWalker {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'juggler', w: 12, h: 30, frames: seq('ed_juggler', 4), flat: 'ed_juggler_flat', speed: 0.45, edgeTurn: true, score: 400 });
      this.home = this.x; this.range = (+o.args.find((a) => +a > 0) || 2) * TS; this.cool = 70 + Math.floor(J.hash(x, y, 2) * 60); this.windT = 0; this.throwT = 0; this.roll = 0; this.next = 0;
    }
    think() {
      const p = this.p, L = this.level;
      if (this.throwT > 0) this.throwT--;
      if (this.windT > 0) { // wind-up: arm back, ball held high (0.5 s)
        this.vx = 0; this.fall(); this.facePlayer();
        if (this.windT === 30) J.audio.play('tick');
        if (this.windT % 6 === 0) L.particles.add({ x: this.cx - this.dir * 8 + J.rr(-2, 2), y: this.y + 2 + J.rr(-2, 2), life: 10, color: J.pick(['#ffffff', '#fff8b8']), size: 1 });
        if (--this.windT === 0) {
          const dx = p.cx - this.cx, g = grav(L);
          L.add(new JBall(L, this.cx + this.dir * 6, this.y + 6, J.clamp(dx / 70, -1.7, 1.7) || this.dir, -2.6 * Math.sqrt(g), BALLS[this.next % 3]));
          this.next++; this.throwT = 16; this.cool = 150; J.audio.play('kick');
        }
        return;
      }
      // can't sit still: rolls to and fro around its post
      if (Math.abs(this.x - this.home) > this.range && J.sign(this.x - this.home) === this.dir) this.dir *= -1;
      this.walk(); this.roll += this.speed;
      if (this.cool > 0) this.cool--;
      else if (this.onGround && Math.abs(p.cx - this.cx) < 170 && Math.abs(pcy(p) - this.cy) < 90 && this.onScreen(0)) this.windT = 30;
    }
    frameName() { if (this.flash > 0) return 'ed_juggler_hurt'; if (this.windT > 0) return 'ed_juggler_wind'; if (this.throwT > 0) return 'ed_juggler_throw'; return 'ed_juggler' + (1 + Math.floor(this.roll / 3) % 4); }
    draw(ctx, cx, cy) {
      super.draw(ctx, cx, cy);
      if (this.flatT > 0 || this.dying) return;
      // the balls still in the air: a tall juggling arc above the hat
      const n = this.windT > 0 || this.throwT > 0 ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const ph = ((this.t * 0.035 + i / 3) % 1), a = ph * Math.PI;
        const bx = this.cx + this.dir * 1 - Math.cos(a) * 8, by = this.y - 1 - Math.sin(a) * 13;
        A.draw(ctx, (this.t >> 2) % 2 ? 'ed_jball1' : 'ed_jball2', Math.round(bx - cx), Math.round(by - cy), { variant: BALLS[(i + this.next) % 3] });
      }
    }
  }
  J.registerEnemy('juggler', Juggler);

  // ---- Big Barnaby: strongman. Barbell overhead blocks stomps; after each slam he is winded ----
  class Quake extends Shockwave { // short-range floor ripple
    constructor(level, x, y, dir) { super(level, x, y, dir); this.vx = dir * 2.1; this.maxT = 46; }
    update() { super.update(); if (this.t > this.maxT) this.dead = true; }
    draw(ctx, cx, cy) { const k = Math.max(0, 1 - this.t / this.maxT); this.spr(ctx, 'ed_quake' + (1 + Math.floor(this.t / 4) % 3), cx, cy, { flip: this.dir < 0, sx: 0.8 + 0.4 * k, sy: 0.5 + 0.9 * k }); }
  }
  // His barbell is a LIFT: land on it while it is overhead (walking, heaving, picking it back up) and he
  // dips, then presses Jamie ~6 tiles straight up (~7 with JUMP held) instead of slamming. Walk into his
  // FRONT at floor level and he heaves (0.6 s) and slams: quakes both ways, then he pants (stomp him: 3 hp).
  const LIFT_DIP = 16, LIFT_V = 7.2, LIFT_V_HELD = 7.9;
  class Barnaby extends DWalker {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'barnaby', w: 20, h: 30, frames: seq('ed_barnaby', 4), flat: 'ed_barnaby_flat', speed: 0.3, hp: 3, edgeTurn: true, score: 1000, animRate: 11 });
      this.mode = 0; this.mt = 0; this.cool = 60; void o;
    }
    // top of the barbell (the lift deck) for the current pose
    barTop() { return this.y - 3 + (this.mode === 4 || this.mode === 3 ? 5 : this.mode === 5 && this.mt < 14 ? -5 : 0); } // matches the catch / press frames
    think() {
      const p = this.p, L = this.level;
      this.mt++;
      if (this.mode === 0) { // lumbering with the bar overhead
        this.walk(); if (this.cool > 0) this.cool--;
        if (this.onGround && this.t % 22 === 0 && this.onScreen()) L.shake(1, 3);
        // slam only at someone in front of him (or right at his back), down at his own level - not on the lift
        const dx = p.cx - this.cx, front = J.sign(dx) === this.dir || Math.abs(dx) < 22;
        if (this.cool === 0 && this.onGround && playerAlive(p) && front && Math.abs(dx) < 84 && pcy(p) > this.y + 4 && pcy(p) - this.cy < 56) { this.mode = 1; this.mt = 0; this.facePlayer(); J.audio.play('roar'); }
      } else if (this.mode === 4) { // lift, part 1: Jamie is on the bar; he dips at the knees (0.27 s)
        this.vx = 0; this.fall();
        const ok = playerAlive(p) && Math.abs(p.cx - this.cx) < 22 && p.y + p.h <= this.barTop() + 6;
        if (ok) { p.y = this.barTop() - p.h; p.vy = 0; p.x = J.approach(p.x, this.cx - p.w / 2, 0.6); }
        if (this.mt % 4 === 0) L.particles.add({ x: this.cx + J.rr(-10, 10), y: this.y + 4, vx: J.rr(-0.5, 0.5), vy: -1, g: 0.12, life: 14, color: '#c8f4ff', size: 1 });
        if (this.mt >= LIFT_DIP) {
          this.mode = 5; this.mt = 0;
          if (ok) { // PRESS: launch
            const g = grav(L);
            p.vy = -(J.input.held.jump || p.buffer > 0 ? LIFT_V_HELD : LIFT_V) * Math.sqrt(g); p.buffer = 0; p.y = this.barTop() - p.h - 1;
            p.onGround = false; p.jumpHeld = false; p.stompGrace = 0; p.airJumps = 0; p.canDash = true; p.poundT = 0; p.sqx = 0.7; p.sqy = 1.3;
            J.audio.play('spring'); J.audio.play('clank'); L.shake(2, 6);
            L.particles.add({ type: 'ring', x: this.cx, y: this.y - 8, r0: 4, r1: 20, life: 12, color: '#ffffff' });
            L.particles.burst(this.cx, this.y - 6, 8, { type: 'star', color: ['#ffffff', '#ffe27a'], speed: 2.4, angle: -Math.PI / 2, spread: 1.6, life: 18, size: 1, fade: true });
          }
        }
      } else if (this.mode === 5) { // lift, part 2: arms locked out, a proud grin (0.6 s), then back to walking
        this.vx = 0; this.fall();
        if (this.mt > 36) { this.mode = 0; this.mt = 0; this.cool = 50; }
      } else if (this.mode === 1) { // heave! (0.6 s)
        this.vx = 0; this.fall();
        if (this.mt % 5 === 0) L.particles.add({ x: this.cx + J.rr(-8, 8), y: this.y + 2, vx: J.rr(-0.6, 0.6), vy: -1.2, g: 0.12, life: 16, color: '#c8f4ff', size: 1 });
        if (this.mt > 36) {
          this.mode = 2; this.mt = 0; this.h = 24; this.y += 6;
          L.shake(4, 12); J.audio.play('thud'); L.dust(this.cx - 16, this.y + this.h, 5, -1); L.dust(this.cx + 16, this.y + this.h, 5, 1);
          for (const d of [-1, 1]) L.add(new Quake(L, this.cx + d * 18, this.y + this.h, d));
        }
      } else if (this.mode === 2) { // winded: the punish window (2 s)
        this.vx = 0; this.fall();
        if (this.mt % 24 === 0) L.particles.add({ x: this.cx + this.dir * 8, y: this.y + 2, vx: this.dir * 0.4, vy: -0.5, life: 22, color: '#e8f4ff', size: 2, fade: true, shrink: true });
        if (this.mt > 120) { this.mode = 3; this.mt = 0; this.y -= 6; this.h = 30; }
      } else { this.vx = 0; this.fall(); if (this.mt > 18) { this.mode = 0; this.mt = 0; this.cool = 80; } }
    }
    contact() {
      const p = this.p;
      if (this.mode === 4 || (this.mode === 5 && this.mt < 20)) return; // Jamie is riding the lift
      if (this.mode !== 2 && playerAlive(p) && !(p.invincible > 0 || p.mega > 0)) {
        // the barbell is a lift deck: land on it and he catches you (a ground pound still goes through)
        const bar = { x: this.cx - 17, y: this.barTop(), w: 34, h: 8 };
        if (touch(this, bar) === 'stomp' && !(p.poundT > 0)) {
          const L = this.level;
          this.mode = 4; this.mt = 0; this.vx = 0; p.vy = 0; p.y = this.barTop() - p.h; p.onGround = false; p.stompGrace = 0;
          J.audio.play('clank'); J.audio.play('bump'); L.hitstop(2);
          L.particles.burst(p.cx, bar.y, 5, { color: ['#ffffff', '#b0b6d8'], speed: 1.6, life: 10, size: 1 });
          return;
        }
      }
      super.contact();
    }
    onHurt() { this.speed = Math.min(0.6, this.speed + 0.12); this.level.particles.burst(this.cx, this.y, 6, { color: ['#c8f4ff', '#ffffff'], speed: 2, life: 18, size: 1, g: 0.1 }); if (this.mode === 2) this.mt = Math.max(this.mt, 70); }
    frameName() {
      if (this.mode === 1) return this.mt % 8 < 4 ? 'ed_barnaby_wind1' : 'ed_barnaby_wind2';
      if (this.mode === 2) return this.flash > 0 ? 'ed_barnaby_hurt' : this.mt < 10 ? 'ed_barnaby_slam' : (Math.floor(this.mt / 14) % 2 ? 'ed_barnaby_pant1' : 'ed_barnaby_pant2');
      if (this.mode === 3 || this.mode === 4) return 'ed_barnaby_catch';
      if (this.mode === 5) return this.mt < 14 ? 'ed_barnaby_press' : 'ed_barnaby_proud';
      return cyc(this, 'ed_barnaby', 4, 11);
    }
    draw(ctx, cx, cy) {
      if (this.flatT > 0 || this.dying) return super.draw(ctx, cx, cy);
      const o = this.mode === 1 ? { ox: this.mt % 4 < 2 ? 1 : -1 } : this.mode === 2 && this.mt < 8 ? { sx: 1.08, sy: 0.9 } : this.mode === 4 && this.mt > 10 ? { ox: this.mt % 4 < 2 ? 1 : 0 } : {};
      this.drawFrame(ctx, cx, cy, this.frameName(), o);
    }
  }
  J.registerEnemy('barnaby', Barnaby);

  // ---- Taffy Twist: a stretchy candy that spans the gap it is placed in as a sagging BRIDGE ----
  // It looks left and right along its row (up to 12 tiles each way) for an anchor: a ledge lip just below
  // the row, or a wall on it. Its two grabby hands grip the anchors and the strand between them is a
  // walkway that sags under Jamie and springs back (jump while it sags for a little extra lift). Only the
  // HANDS hurt: when Jamie comes within ~2 tiles of one, it rears up (0.45 s: trembles, squeaks, sheds
  // sugar), snatches upward (0.3 s) and then rests for 1.3 s. Stomp or shoot a hand to stun it limp for
  // 2.5 s. Heavy hits snap the whole taffy, and it pulls itself back together 5 s later (a bridge is never
  // lost for good). No gap under its tile, or 'taffy:floor': it lies across the floor as a 3-tile trap.
  const TAFFY_WIND = 27, TAFFY_GRAB = 18, TAFFY_REST = 78, TAFFY_STUN = 150, TAFFY_REGROW = 300;
  const HEAVY = new Set(['star', 'mega', 'pound', 'bomb', 'hammer', 'drill', 'stone', 'thunder', 'bump', 'shell']);
  const ledgeAt = (room, tx, ty) => { const t = room.tileAt(tx, ty); return SOLID.has(t) || t === T.ONEWAY; };
  class Taffy extends DEnemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'taffy', w: 16, h: 9, frames: ['ed_taffy_face1'], gravity: false, harmful: false, score: 200, iceproof: true });
      this.sx0 = x; this.sy0 = y; this.floorOnly = o.args.includes('floor');
      this.platform = true; this.ok = false; this.dy = 0; this.grow = 0; this.gone = 0;
      this.hands = [{ s: 0, t: 0, side: -1 }, { s: 0, t: 0, side: 1 }]; // s: 0 grip, 1 wind-up, 2 snatch, 3 rest, 4 stunned
      this.sag = 0; this.sagV = 0; this.sagX = 0; this.rode = false;
    }
    init(room) {
      const tx = Math.floor((this.sx0 + 8) / TS), ty = Math.floor(this.sy0 / TS);
      let aL = null, aR = null, row = ty;
      if (!this.floorOnly && !ledgeAt(room, tx, ty + 1)) {
        for (let k = tx - 1; k >= tx - 12; k--) if (ledgeAt(room, k, ty + 1) || SOLID.has(room.tileAt(k, ty))) { aL = (k + 1) * TS; break; }
        for (let k = tx + 1; k <= tx + 12; k++) if (ledgeAt(room, k, ty + 1) || SOLID.has(room.tileAt(k, ty))) { aR = k * TS; break; }
      }
      this.bridge = aL !== null && aR !== null && aR - aL >= 2 * TS;
      if (!this.bridge) { // floor trap on the first floor at or below the spawn tile
        if (!this.floorOnly) { let n = 0; while (n < 14 && !ledgeAt(room, tx, row + 1)) { row++; n++; } if (n >= 14) row = ty; }
        aL = (tx - 1) * TS; aR = (tx + 2) * TS;
      }
      this.aL = aL; this.aR = aR; this.top = (row + 1) * TS;
      this.x = aL + 5; this.w = aR - aL - 10; this.h = 6; this.y = this.top; this.ok = true;
      this.maxSag = this.bridge ? J.clamp((aR - aL) * 0.09, 4, 11) : 1; this.idleSag = this.bridge ? 2 : 0;
    }
    // strand surface at x: a soft idle droop, plus a V under Jamie's weight. The dip is capped near the
    // hands (level with the ledge for the last 6 px), so Jamie can always walk off onto the ledge
    surf(x) {
      const L = this.aL, R = this.aR; x = J.clamp(x, L, R);
      const f = (x - L) / (R - L);
      let d = this.idleSag * 4 * f * (1 - f);
      if (this.sag) { const s = J.clamp(this.sagX, L + 4, R - 4); d += this.sag * (x < s ? (x - L) / (s - L) : (R - x) / (R - s)); }
      return this.top + Math.min(d, Math.max(0, Math.min(x - L, R - x) - 6) * 0.5);
    }
    handBox(h) { const ax = h.side < 0 ? this.aL : this.aR, up = h.s === 2 ? 24 : 7; return { x: ax - 7, y: this.top - up, w: 14, h: up }; }
    think() {
      if (!this.ok) return;
      const p = this.p, L = this.level;
      if (this.gone > 0) { // snapped: pulls itself back together (waits while Jamie is in the way)
        if (--this.gone === 0) { if (J.overlap(p, { x: this.aL - 8, y: this.top - 24, w: this.aR - this.aL + 16, h: 28 })) this.gone = 30; else this.regrow(); }
        return;
      }
      if (this.grow > 0) this.grow--;
      const ridden = playerAlive(p) && p.onGround && p.ground === this;
      // Jamie's weight: the strand sinks under him (deepest mid-span) and springs back with a wobble
      let target = 0;
      if (ridden) { this.sagX = p.cx; const f = J.clamp((p.cx - this.aL) / (this.aR - this.aL), 0, 1); target = this.maxSag * 4 * f * (1 - f) + (this.bridge ? 1 : 0); if (!this.rode) { this.sagV += 1.2; if (this.onScreen()) J.audio.play('squeak'); } }
      this.sagV = (this.sagV + (target - this.sag) * 0.18) * (ridden ? 0.62 : 0.84); this.sag += this.sagV;
      if (Math.abs(this.sag) < 0.05 && Math.abs(this.sagV) < 0.05) { this.sag = 0; this.sagV = 0; }
      if (this.rode && !ridden && p.vy < -1 && this.sag > 2) p.vy -= Math.min(1.4, this.sag * 0.16); // the snap-back adds to a jump
      this.rode = ridden;
      const oy = this.y; this.y = this.surf(p.cx); this.dy = this.y - oy;
      if (ridden) p.y = this.y - p.h;
      for (const h of this.hands) this.handThink(h, p, L);
    }
    handThink(h, p, L) {
      h.t++;
      const ax = h.side < 0 ? this.aL : this.aR;
      if (h.s === 0) { // gripping the lip: harmless. Rears up when Jamie comes close at deck level
        if (this.grow === 0 && playerAlive(p) && Math.abs(p.cx - ax) < 34 && p.y + p.h > this.top - 44 && p.y < this.top + 6) { h.s = 1; h.t = 0; if (this.onScreen()) J.audio.play('squeak'); }
      } else if (h.s === 1) { // wind-up (0.45 s)
        if (h.t % 5 === 0) L.particles.add({ x: ax + J.rr(-5, 5), y: this.top - 8, vx: J.rr(-0.4, 0.4), vy: -0.6, g: 0.08, life: 16, color: J.pick(['#ffd6ee', '#ffffff', '#ff8ad0']), size: 1 });
        if (h.t === 14 && this.onScreen()) J.audio.play('tick');
        if (h.t >= TAFFY_WIND) { h.s = 2; h.t = 0; if (this.onScreen()) J.audio.play('chomp'); }
      } else if (h.s === 2) { if (h.t >= TAFFY_GRAB) { h.s = 3; h.t = 0; } } // the snatch: the only time it hurts
      else if (h.s === 3) { if (h.t >= TAFFY_REST) { h.s = 0; h.t = 0; } }
      else if (h.t >= TAFFY_STUN) { h.s = 0; h.t = 0; } // stunned
    }
    stunHand(h, n = TAFFY_STUN) {
      const L = this.level, ax = h.side < 0 ? this.aL : this.aR;
      h.s = 4; h.t = TAFFY_STUN - n; this.flash = 10;
      L.particles.burst(ax, this.top - 6, 6, { type: 'star', color: ['#ffffff', '#ffd6ee'], speed: 1.8, life: 16, size: 1, fade: true });
    }
    contact() {
      if (!this.ok || this.gone) return;
      const p = this.p, L = this.level;
      if (!playerAlive(p)) return;
      for (const h of this.hands) {
        const b = this.handBox(h), k = touch(this, b);
        if (!k) continue;
        if (k === 'star') { this.hit('star', p); return; }
        if (k === 'stomp' && h.s !== 4) { const pound = p.poundT > 0; stompBounce(p, L, b.x + 7, b.y); if (pound) { p.vy = -3; this.snap('pound'); } else { J.audio.play('stomp'); this.stunHand(h); } return; }
        if (h.s === 2 && p.dashT > 0) { this.stunHand(h); p.iframes = Math.max(p.iframes, 8); return; }
        if (h.s === 2 && k === 'side') { p.hurt({ x: b.x, w: b.w }); return; }
      }
    }
    hit(kind, src) {
      if (!this.ok || this.gone) return 'pass';
      if (HEAVY.has(kind)) { this.snap(kind); return 'hit'; }
      // anything lighter stuns the hand nearest the blow; shots that only cross the strand fly on
      const sx = src ? (src.cx ?? src.x) : this.cx, h = Math.abs(sx - this.aL) < Math.abs(sx - this.aR) ? this.hands[0] : this.hands[1];
      if (src && src !== this.p && Math.abs(sx - (h.side < 0 ? this.aL : this.aR)) > 18) return 'pass';
      J.audio.play('bump'); this.stunHand(h, kind === 'ice' ? 240 : TAFFY_STUN); return 'hit';
    }
    snap() {
      const L = this.level, n = Math.max(4, Math.round((this.aR - this.aL) / 10));
      J.audio.play('pop'); J.audio.play('kick'); L.popScore((this.aL + this.aR) / 2, this.top - 12, this.score);
      for (let i = 0; i <= n; i++) { const x = this.aL + (this.aR - this.aL) * i / n; L.particles.add({ x, y: this.surf(x) + 2, vx: J.rr(-1.2, 1.2), vy: J.rr(-2.6, -0.6), g: 0.18, life: 26, color: J.pick(['#ff8ad0', '#fff0f8', '#d8489a']), size: 2, fade: true }); }
      L.particles.add({ type: 'ring', x: (this.aL + this.aR) / 2, y: this.top, r0: 3, r1: 18, life: 10, color: '#ffffff' });
      this.gone = TAFFY_REGROW; this.platform = false; this.enemy = false; this.sag = 0; this.sagV = 0;
    }
    regrow() {
      this.platform = true; this.enemy = true; this.grow = 30; this.flash = 0;
      for (const h of this.hands) { h.s = 0; h.t = 0; J.fx.poof(this.level, h.side < 0 ? this.aL : this.aR, this.top - 4, 0.6); }
      if (this.onScreen()) J.audio.play('pop');
    }
    draw(ctx, cx, cy) {
      if (!this.ok || this.gone) return;
      const L = this.aL, R = this.aR, span = R - L, k = this.grow > 0 ? 1 - this.grow / 30 : 1, sil = this.flash > 0 && this.flash % 4 < 2;
      // the strand: a twisted candy rope sampled from a stripe texture, one column at a time
      const tex = A.get('ed_taffy_strand'), tw = tex ? tex.width : 1;
      for (let x = L; x < R; x++) {
        if (k < 1 && Math.min(x - L, R - 1 - x) > span / 2 * k) continue; // regrowing from both hands
        const X = x - cx, Y = Math.round(this.surf(x + 0.5)) - cy;
        if (tex) ctx.drawImage(tex, ((x % tw) + tw) % tw, 0, 1, tex.height, X, Y - 1, 1, tex.height);
      }
      // the candy body with its face rides the middle of the strand (it winces when stood on)
      const bx = this.rode ? J.clamp(this.p.cx, L + 10, R - 10) : (L + R) / 2;
      if (k >= 1) {
        const wind = this.hands.some((h) => h.s === 1 || h.s === 2), stun = this.hands.every((h) => h.s === 4);
        const face = this.rode ? 'ed_taffy_oof' : stun ? 'ed_taffy_dizzy' : wind ? 'ed_taffy_mad' : (this.t % 150 < 6 ? 'ed_taffy_face2' : 'ed_taffy_face1');
        A.draw(ctx, face, Math.round(bx - cx), Math.round(this.surf(bx)) - cy + 6, { flip: this.p.cx < bx, sil: sil ? '#ffffff' : undefined });
      }
      // the grabby hands
      for (const h of this.hands) {
        const ax = h.side < 0 ? L : R, flip = h.side < 0;
        let n = 'ed_taffy_hand', ox = 0;
        if (h.s === 1) { n = h.t % 6 < 3 ? 'ed_taffy_hand_wind1' : 'ed_taffy_hand_wind2'; ox = h.t > 14 && h.t % 4 < 2 ? 1 : 0; }
        else if (h.s === 2) n = h.t < 4 ? 'ed_taffy_hand_wind2' : 'ed_taffy_hand_grab';
        else if (h.s === 4) n = 'ed_taffy_hand_stun';
        if (k < 1) n = 'ed_taffy_hand';
        A.draw(ctx, n, Math.round(ax - cx) + ox, this.top - cy, { flip, sil: sil && h.s === 4 ? '#ffffff' : undefined });
      }
    }
  }
  J.registerEnemy('taffy', Taffy);

  // ---- Bonbon Bear: dangles from a balloon. Pop the balloon (a free bounce) and it drops and walks ----
  const BALLOONS = ['', 'bal_blu', 'bal_yel', 'bal_grn', 'bal_pur'];
  class Ballooner extends DEnemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'ballooner', w: 12, h: 34, frames: seq('ed_bonbear', 4), flat: 'ed_bonbear_flat', speed: 0.5, gravity: false, edgeTurn: !!o.edge, score: 200, animRate: 8 });
      const nums = o.args.filter((a) => a !== '' && !isNaN(+a)).map(Number);
      this.range = (nums[0] ?? 2) * TS; this.drift = (nums[1] || 0) * TS; this.ox = this.x; this.oy = this.y; this.mode = 0; this.ph = J.hash(x, y, 9) * 6.28;
      this.bal = hashPick(x, y, BALLOONS);
    }
    think() {
      const L = this.level;
      if (this.mode === 0) { // floating
        const a = this.t * 0.028 + this.ph;
        this.y = this.oy - (Math.sin(a) * 0.5 + 0.5) * this.range; this.x = this.ox + Math.sin(a * 0.5) * (this.drift || 3);
        this.facePlayer();
      } else if (this.mode === 1) { // dropped
        this.fall();
        if (this.onGround) { this.mode = 2; this.walker = true; this.facePlayer(); if (this.onScreen()) L.dust(this.cx, this.y + this.h, 3); this.landT = 10; }
      } else { if (this.landT > 0) { this.landT--; this.vx = 0; this.fall(); } else this.walk(); }
    }
    pop() {
      const L = this.level;
      L.particles.add({ type: 'sprite', sprite: 'ed_balloon_pop', x: this.cx, y: this.y + 20, life: 8 });
      L.particles.burst(this.cx, this.y + 8, 8, { color: ['#ffffff', '#ff5a5a', '#ffd23a'], speed: 2.4, life: 16, size: 2, fade: true });
      J.audio.play('pop');
      this.mode = 1; this.gravity = true; this.vy = -1; this.y += 20; this.h = 14;
    }
    contact() {
      if (this.mode !== 0) return super.contact();
      const p = this.p, L = this.level;
      const k = touch(this, { x: this.x - 1, y: this.y, w: this.w + 2, h: 15 });
      if (k === 'star') { this.hit('star', p); return; }
      if (k === 'stomp') { stompBounce(p, L, this.cx, this.y); this.pop(); return; }
      const b = touch(this, { x: this.x, y: this.y + 20, w: this.w, h: 14 });
      if (b === 'star') this.hit('star', p); else if (b) p.hurt(this);
    }
    frameName() { if (this.mode === 0) return Math.floor(this.t / 14) % 2 ? 'ed_bonbear_hang1' : 'ed_bonbear_hang2'; if (this.mode === 1) return Math.floor(this.t / 4) % 2 ? 'ed_bonbear_fall1' : 'ed_bonbear_fall2'; return cyc(this, 'ed_bonbear', 4, 8); }
    draw(ctx, cx, cy) {
      if (this.mode === 0 && !this.dying) {
        const sway = Math.round(Math.sin(this.t * 0.06) * 1.5), X = Math.round(this.cx - cx), Y = Math.round(this.y - cy);
        A.draw(ctx, Math.floor(this.t / 20) % 2 ? 'ed_balloon1' : 'ed_balloon2', X + sway + this.dir, Y + 21, { variant: this.bal, sil: this.flash > 0 && this.flash % 4 < 2 ? '#ffffff' : undefined });
      }
      if (this.flatT > 0 || this.dying) return super.draw(ctx, cx, cy);
      this.drawFrame(ctx, cx, cy, this.frameName(), this.mode === 2 && this.landT > 4 ? { sx: 1.2, sy: 0.8 } : {});
    }
  }
  J.registerEnemy('ballooner', Ballooner);

  // =====================================================================================
  //                                 WORLD 6 - STARFALL REACH
  // =====================================================================================

  // ---- Lunabun: copies Jamie. Every time Jamie jumps, it coils for 0.4 s and leaps after him (higher in low gravity) ----
  const LUNA_CROUCH = 24;
  class Lunabun extends DWalker {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'lunabun', w: 12, h: 18, frames: seq('ed_lunabun', 4), flat: 'ed_lunabun_flat', score: 200, animRate: 12 });
      this.crouch = 0; this.bored = 0; this.pg = true; this.big = false; this.landT = 0; void o;
    }
    think() {
      const p = this.p, L = this.level, g = grav(L);
      if (this.landT > 0) this.landT--;
      if (this.onGround) {
        this.vx = 0; this.facePlayer(); this.bored++;
        const jumped = this.pg && !p.onGround && p.vy < -1.5;
        if (this.crouch > 0) {
          if (--this.crouch === 0) { // spring! leap scales with the room's gravity so it always matches Jamie's hang time
            const v = this.big ? 5.6 : 3.2;
            this.vy = -v * Math.sqrt(g) * (g < 1 ? 1.25 : 1); this.vx = this.dir * (this.big ? 1.15 : 0.7) * (g < 1 ? 0.75 : 1); this.onGround = false; this.bored = 0;
            if (this.big) J.audio.play('jump2');
          }
        } else if (jumped && Math.abs(p.cx - this.cx) < 170) { // the tell: a 0.4 s coil (ears back, dust, a squeak)
          this.crouch = LUNA_CROUCH; this.big = true; if (this.onScreen()) { J.audio.play('squeak'); L.dust(this.cx, this.y + this.h, 2); }
        } else if (this.bored > 130) { this.crouch = LUNA_CROUCH; this.big = false; }
      } else { const v = this.vx; J.phys.moveX(this, L.room, L); this.vx = this.hitWall ? -v * 0.4 : v; }
      this.pg = p.onGround;
      const v = this.vx; this.fall(); this.vx = v;
      if (this.justLanded) { this.landT = 8; this.vx = 0; if (this.onScreen()) L.dust(this.cx, this.y + this.h, 3); }
    }
    frameName() { if (!this.onGround) return this.vy < 0 ? 'ed_lunabun_up' : 'ed_lunabun_down'; if (this.crouch > 0 || this.landT > 0) return 'ed_lunabun_crouch'; return cyc(this, 'ed_lunabun', 4, 12); }
    draw(ctx, cx, cy) {
      if (this.flatT > 0 || this.dying) return super.draw(ctx, cx, cy);
      // the coil deepens over the crouch, then a stretch on take-off
      const c = this.crouch > 0 ? 1 - this.crouch / LUNA_CROUCH : 0;
      const o = !this.onGround ? (this.vy < 0 ? { sx: 0.92, sy: 1.08 } : {}) : this.landT > 4 ? { sx: 1.12, sy: 0.88 } : c > 0 ? { sx: 1 + 0.12 * c, sy: 1 - 0.12 * c, ox: c > 0.6 && this.crouch % 4 < 2 ? 1 : 0 } : {};
      this.drawFrame(ctx, cx, cy, this.frameName(), o);
    }
  }
  J.registerEnemy('lunabun', Lunabun);

  // ---- Snatcher: saucer that shadows Jamie and hauls them up in a tractor beam ----
  class Ufo extends DEnemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'ufo', w: 28, h: 16, frames: seq('ed_ufo', 4), gravity: false, hp: 2, score: 600, animRate: 7, light: 34 });
      this.ox = this.x; this.oy = this.y; this.range = (+o.args.find((a) => +a > 0) || 6) * TS; this.mode = 0; this.mt = 0; this.cool = 80; this.beamH = 0;
    }
    beamLen() { const L = this.level; let n = 0; const by = this.y + this.h; while (n < 9 * TS && !solidAt(L, this.cx, by + n + 4)) n += 8; return n + 4; }
    think() {
      const p = this.p, L = this.level;
      this.mt++;
      const tx = J.clamp(p.cx - this.w / 2, this.ox - this.range, this.ox + this.range);
      const sp = this.mode === 0 ? 0.75 : this.mode === 2 ? 0.3 : 0;
      this.x += J.clamp(tx - this.x, -sp, sp);
      this.y = this.oy + Math.sin(this.t * 0.05) * 2.5;
      this.dir = p.cx < this.cx ? -1 : 1;
      if (this.cool > 0) this.cool--;
      if (this.mode === 0) {
        if (this.cool === 0 && Math.abs(p.cx - this.cx) < 16 && p.y > this.y + 8 && p.y - this.y < 9 * TS && playerAlive(p)) { this.mode = 1; this.mt = 0; J.audio.play('magnet'); }
      } else if (this.mode === 1) { // charging (0.6 s): lights blaze, a thin guide beam flickers
        this.beamH = this.beamLen();
        if (this.mt % 10 === 0) J.audio.play('tick');
        if (this.mt > 36) { this.mode = 2; this.mt = 0; J.audio.play('shield'); }
      } else if (this.mode === 2) { // beam on: lifts Jamie (no damage) - step sideways to slip out
        this.beamH = this.beamLen();
        const beam = { x: this.cx - 11, y: this.y + this.h, w: 22, h: this.beamH };
        if (playerAlive(p) && J.overlap(beam, p) && !(p.invincible > 0 || p.mega > 0)) {
          // lift Jamie to just under the hull and hold him there; a real jump (faster than the lift) is left alone
          if (p.vy > -1.5) p.vy = p.y > this.y + this.h + 4 ? Math.max(p.vy - 0.55, -1.5) : Math.min(p.vy, 0);
          if (p.onGround) { p.onGround = false; p.y -= 1; }
          p.airJumps = 0; p.coyote = Math.max(p.coyote || 0, 2); // the beam counts as footing: Jamie can jump off it into the hull
          if (this.mt % 3 === 0) L.particles.add({ x: p.cx + J.rr(-6, 6), y: p.y + p.h, vy: -1.2, life: 14, color: J.pick(['#8ef6ff', '#ffffff']), size: 1 });
        }
        if (this.mt > 110) { this.mode = 0; this.mt = 0; this.cool = 130; }
      }
    }
    contact() { // a head-butt into the hull from below dents it (that is how its own beam gets turned against it)
      const p = this.p;
      if (this.bonkT > 0) this.bonkT--;
      if (playerAlive(p) && J.overlap(this, p) && !this.frozenT && !(p.invincible > 0 || p.mega > 0) && p.vy < 0 && p.y > this.y + this.h - 6) {
        p.vy = 1.5; p.y = this.y + this.h + 1; J.audio.play('bump');
        if (!this.bonkT) { this.bonkT = 20; this.hit('headbutt', p); }
        return;
      }
      super.contact();
    }
    onHurt() { this.mode = 0; this.cool = 90; this.hurtT = 30; this.level.particles.burst(this.cx, this.cy, 8, { color: ['#8ef6ff', '#ffffff', '#ffd23a'], speed: 2.4, life: 18, size: 1 }); }
    frameName() { if (this.hurtT > 0) { this.hurtT--; return 'ed_ufo_hurt'; } if (this.mode) return Math.floor(this.t / 4) % 2 ? 'ed_ufo_charge1' : 'ed_ufo_charge2'; return cyc(this, 'ed_ufo', 4, 7); }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy);
      if (!this.dying && this.mode === 1) { ctx.fillStyle = this.mt % 6 < 3 ? '#8ef6ff' : '#ffffff'; ctx.globalAlpha = 0.35 + 0.4 * (this.mt / 36); ctx.fillRect(X - 1, Y, 2, this.beamH); ctx.globalAlpha = 1; }
      if (!this.dying && this.mode === 2) {
        const k = Math.min(1, this.mt / 8) * (this.mt > 100 ? (110 - this.mt) / 10 : 1), H = this.beamH;
        ctx.globalAlpha = 0.22 * k; ctx.fillStyle = '#8ef6ff';
        for (let y = 0; y < H; y += 4) { const w = 10 + Math.round(8 * y / H); ctx.fillRect(X - w, Y + y, w * 2, 4); }
        ctx.globalAlpha = 0.3 * k; ctx.fillStyle = '#ffffff';
        for (let y = 0; y < H; y += 4) { const w = 4 + Math.round(4 * y / H); ctx.fillRect(X - w, Y + y, w * 2, 4); }
        ctx.globalAlpha = 0.7 * k; // rings drifting up the beam
        for (let i = 0; i < 4; i++) { const y = H - ((this.t * 1.4 + i * H / 4) % H), w = 10 + Math.round(8 * y / H); ctx.fillRect(X - w, Y + Math.round(y), w * 2, 1); }
        ctx.globalAlpha = 1;
      }
      const tilt = this.mode === 0 ? J.clamp((J.clamp(this.p.cx - this.w / 2, this.ox - this.range, this.ox + this.range) - this.x) * 0.2, -1, 1) : 0;
      this.drawFrame(ctx, cx, cy, this.frameName(), { oy: 4, ox: Math.round(tilt), flip: false });
    }
  }
  J.registerEnemy('ufo', Ufo);

  // ---- Peeper: the starer. It only moves while Jamie LOOKS at it: face it and it opens its eye (0.4 s)
  //      and creeps toward him, bolder the longer he stares; turn away and it freezes, eye shut. ----
  const PEEP_OPEN = 24;
  class Peeper extends DEnemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'peeper', w: 14, h: 16, frames: seq('ed_peeper', 4), gravity: false, score: 400, animRate: 8 });
      this.mode = 0; this.mt = 0; this.st = 0; this.sp = 0; this.maxSp = +o.args.find((a) => +a > 0) || 0.8; // mode: 0 frozen, 1 opening, 2 creeping
    }
    think() {
      const p = this.p, dx = p.cx - this.cx;
      const watched = playerAlive(p) && Math.abs(dx) > 3 && p.facing === J.sign(-dx);
      this.mt++;
      if (!watched) { // freezes almost at once (3 frames of grace so a quick turn-around doesn't flicker)
        if (this.mode && ++this.st > 3) { this.mode = 0; this.mt = 0; this.sp = 0; this.st = 0; if (this.onScreen()) J.audio.play('move'); }
      } else {
        this.st = 0;
        if (this.mode === 0) { this.mode = 1; this.mt = 0; if (this.onScreen()) J.audio.play('squeak'); }
        else if (this.mode === 1 && this.mt >= PEEP_OPEN) { this.mode = 2; this.mt = 0; }
      }
      if (this.mode < 2) { this.y += Math.sin(this.t * 0.07) * 0.1; return; }
      // creeping: speeds up the longer it is stared at (to 1.6x its speed after ~3 s)
      this.facePlayer();
      const dy = pcy(p) - this.cy, d = Math.hypot(dx, dy) || 1;
      if (d > 260) return;
      this.sp = Math.min(this.maxSp * (1 + Math.min(0.6, this.mt / 300)), this.sp + 0.02);
      this.x += dx / d * this.sp; this.y += dy / d * this.sp * 0.8 + Math.sin(this.t * 0.1) * 0.2;
      if (this.mt % 40 === 20 && this.onScreen()) this.level.particles.add({ x: this.cx + this.dir * 3, y: this.cy - 2, vx: this.dir * 0.3, vy: -0.4, life: 18, color: '#b8ff5a', size: 1, fade: true });
    }
    hit(kind, src) { // eye shut: light shots glance off. Stomps always work.
      if (this.mode === 0 && LIGHT.has(kind) && kind !== 'dash') { J.audio.play('bump'); this.level.particles.burst(this.cx, this.cy, 4, { color: ['#ffffff', '#c8ffe8'], speed: 1.5, life: 10, size: 1 }); return 'block'; }
      return super.hit(kind, src);
    }
    frameName() { if (this.mode === 0) return 'ed_peeper_shy1'; if (this.mode === 1) return this.mt < 12 ? 'ed_peeper_shy2' : 'ed_peeper_peek'; return cyc(this, 'ed_peeper', 4, 6); }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      if (this.mode === 2 && this.sp > 0.4 && this.t % 2 === 0) this.spr(ctx, this.frameName(), cx, cy, { flip: this.dir < 0, alpha: 0.3, ox: -this.dir * 5, oy: 6 });
      const o = { oy: 6 + (this.mode === 2 ? Math.round(Math.sin(this.t * 0.2)) : 0) };
      if (this.mode === 1) { const k = this.mt / PEEP_OPEN; o.sx = 1 + 0.08 * Math.sin(k * Math.PI); o.sy = 1 - 0.06 * Math.sin(k * Math.PI); }
      this.drawFrame(ctx, cx, cy, this.frameName(), o);
    }
  }
  J.registerEnemy('peeper', Peeper);

  // ---- Grumblerock: a meteor that crashes down where marked, burns for a while, then gets up and walks ----
  class Flame extends Ent {
    constructor(level, x, y, life) { super(level, x - 5, y - 10, 10, 10); this.life = life; this.light = 28; this.alwaysAwake = true; }
    update() {
      this.t++; if (this.t > this.life) { this.dead = true; return; }
      const p = this.p; if (this.t > 6 && playerAlive(p) && J.overlap({ x: this.x + 2, y: this.y + 3, w: 6, h: 7 }, p)) p.hurt(this);
      if (this.t % 7 === 0) this.level.particles.add({ x: this.cx + J.rr(-3, 3), y: this.y + 2, vy: -0.7, life: 14, color: J.pick(['#ffd23a', '#ffa040']), size: 1, fade: true });
    }
    draw(ctx, cx, cy) { if (this.life - this.t < 40 && this.t % 4 < 2) return; const k = Math.min(1, this.t / 6); this.spr(ctx, 'ed_flame' + (1 + Math.floor(this.t / 5) % 3), cx, cy, { sx: 1, sy: 0.4 + 0.6 * k }); }
  }
  class Meteor extends DWalker {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'meteor', w: 16, h: 16, frames: seq('ed_meteor', 4), flat: 'ed_meteor_flat', speed: 0.45, edgeTurn: !!o.edge, score: 300, animRate: 9, harmful: false, stompable: false, fireproof: true });
      this.landY = y + 16; this.landX = this.x; this.mode = 0; this.mt = -(+o.args.find((a) => +a > 0) || 0) * 30; this.from = o.args.includes('l') ? -1 : 1;
      this.walker = false;
    }
    init(room) { // impact point: the first floor at or below the spawn tile
      const ty = Math.floor((this.landY - 16) / TS), tx = Math.floor((this.landX + this.w / 2) / TS); let n = 0;
      while (n < 14 && !SOLID.has(room.tileAt(tx, ty + 1 + n)) && room.tileAt(tx, ty + 1 + n) !== T.ONEWAY) n++;
      this.landY = (ty + 1 + n) * TS; this.y = this.landY - this.h;
    }
    think() {
      const p = this.p, L = this.level;
      this.mt++;
      if (this.mode === 0) { // hiding in the sky
        if (this.mt > 0 && Math.abs(p.cx - (this.landX + 8)) < 7 * TS && Math.abs(pcy(p) - this.landY) < 8 * TS) { this.mode = 1; this.mt = 0; J.audio.play('slowmo'); }
      } else if (this.mode === 1) { // warning marker on the floor (0.7 s)
        if (this.mt % 12 === 0) J.audio.play('tick');
        if (this.mt > 42) { // enter from above the screen on a slant
          const g = grav(L), vy = g < 1 ? 3 : 4.4, top = Math.min(L.cam.y - 24, this.landY - 10 * TS), n = Math.ceil((this.landY - this.h - top) / vy);
          this.mode = 2; this.mt = 0; this.fvy = vy; this.fvx = -this.from * 1.3; this.y = top; this.x = this.landX + this.from * 1.3 * n; this.harmful = true; this.dir = -this.from;
        }
      } else if (this.mode === 2) { // falling star
        this.x += this.fvx; this.y += this.fvy;
        if (this.t % 2 === 0) L.particles.add({ x: this.cx + J.rr(-4, 4), y: this.cy + J.rr(-4, 4), vx: -this.fvx * 0.3, vy: -this.fvy * 0.2, life: 18, color: J.pick(['#fff6a0', '#ffa040', '#ff5a1e']), size: 3, fade: true, shrink: true, glow: true });
        if (this.y + this.h >= this.landY) {
          this.y = this.landY - this.h; this.x = this.landX; this.mode = 3; this.mt = 0; this.spiky = true; this.light = 40;
          if (this.onScreen(40)) { L.shake(4, 14); J.audio.play('thud'); J.audio.play('break'); }
          L.particles.burst(this.cx, this.landY, 14, { color: ['#fff6a0', '#ffa040', '#b06a3a'], speed: 3.2, angle: -Math.PI / 2, spread: 2.6, g: 0.2, life: 28, size: 2 });
          for (const d of [-1, 1]) for (const k of [1, 2]) { const fx = this.cx + d * (6 + k * 10); if (solidAt(L, fx, this.landY + 4) && !solidAt(L, fx, this.landY - 4)) L.add(new Flame(L, fx, this.landY, 150 + k * 20)); }
        }
      } else if (this.mode === 3) { // red hot and dazed: do not touch
        if (this.mt % 5 === 0) L.particles.add({ x: this.cx + J.rr(-6, 6), y: this.y, vy: -0.8, life: 20, color: '#e8e8f4', size: 2, fade: true, shrink: true });
        if (this.mt > 110) { this.mode = 4; this.mt = 0; this.spiky = false; this.stompable = true; this.fireproof = false; this.walker = true; this.light = 0; this.facePlayer(); }
      } else this.walk();
    }
    contact() { if (this.mode >= 2) super.contact(); }
    hit(kind, src) { // red hot: shrugs off stomps and light shots, but heavy blows, ice and stars still count
      if (this.mode < 2) return 'pass';
      if (this.mode < 4 && (LIGHT.has(kind) || kind === 'stomp' || kind === 'pound')) { this.level.particles.burst(this.cx, this.cy, 4, { color: ['#ffffff', '#ffd23a'], speed: 1.5, life: 10, size: 1 }); return 'block'; }
      return super.hit(kind, src);
    }
    frameName() { return this.mode === 2 ? 'ed_meteor_fall' : this.mode === 3 ? 'ed_meteor_dizzy' : cyc(this, 'ed_meteor', 4, 9); }
    draw(ctx, cx, cy) {
      if (this.flatT > 0 || this.dying) return super.draw(ctx, cx, cy);
      if (this.mode === 0) return;
      if (this.mode === 1 || this.mode === 2) { // blinking warning + growing shadow on the impact spot
        const X = Math.round(this.landX + this.w / 2 - cx), Y = Math.round(this.landY - cy);
        ctx.fillStyle = 'rgba(42,22,49,0.45)'; const w = this.mode === 1 ? 4 + Math.round(this.mt / 6) : 12; ctx.fillRect(X - w, Y - 1, w * 2, 2);
        if (this.mode === 1 && this.mt % 10 < 6) A.draw(ctx, 'ed_warn', X, Y - 4 - (this.mt % 10 < 3 ? 1 : 0), {});
        if (this.mode === 1) return;
        ctx.save(); ctx.translate(Math.round(this.cx - cx), Math.round(this.cy - cy)); ctx.rotate(Math.floor(this.t / 3) * Math.PI / 4 * this.dir); A.draw(ctx, 'ed_meteor_fall', 0, 12, { variant: 'met_hot' }); ctx.restore(); return;
      }
      if (this.mode === 3) { const hot = this.mt < 80 || this.mt % 8 < 4; this.drawFrame(ctx, cx, cy, 'ed_meteor_dizzy', { variant: hot ? 'met_hot' : '', oy: 2, sx: this.mt < 6 ? 1.2 : 1, sy: this.mt < 6 ? 0.75 : 1 }); return; }
      this.drawFrame(ctx, cx, cy, this.frameName(), { oy: 1 });
    }
  }
  J.registerEnemy('meteor', Meteor);

  // ---- Bolt-O: sentry robot. Stops, paints an aiming line, then fires a floor-level laser: jump it ----
  class Bolto extends DWalker {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'bolto', w: 16, h: 20, frames: seq('ed_bolto', 4), flat: 'ed_bolto_flat', speed: 0.4, hp: 2, edgeTurn: true, score: 500, animRate: 9 });
      this.mode = 0; this.mt = 0; this.cool = 60 + Math.floor(J.hash(x, y, 4) * 60); this.len = 0; void o;
    }
    beam() { // from the muzzle to the first wall (max 13 tiles)
      const L = this.level, y = this.y + 9, x0 = this.cx + this.dir * 12; let n = 0;
      while (n < 13 * TS && !solidAt(L, x0 + this.dir * n, y)) n += 4;
      return { x: this.dir > 0 ? x0 : x0 - n, y: y - 2, w: n, h: 4 };
    }
    think() {
      const p = this.p, L = this.level;
      this.mt++;
      if (this.mode === 0) {
        this.walk(); if (this.cool > 0) this.cool--;
        if (this.cool === 0 && this.onGround && Math.abs(p.cx - this.cx) < 190 && Math.abs(pcy(p) - this.cy) < 44 && this.onScreen(0)) { this.mode = 1; this.mt = 0; this.facePlayer(); J.audio.play('magnet'); }
      } else if (this.mode === 1) { // lock on (0.65 s)
        this.vx = 0; this.fall();
        if (this.mt % 8 === 0) J.audio.play('tick');
        if (this.mt > 39) { this.mode = 2; this.mt = 0; J.audio.play('cannon'); L.shake(2, 6); }
      } else if (this.mode === 2) { // fire
        this.vx = 0; this.fall();
        const b = this.beam();
        if (this.mt > 1 && this.mt < 16 && playerAlive(p) && J.overlap(b, p)) p.hurt(this);
        if (this.mt % 2 === 0) { const ex = this.dir > 0 ? b.x + b.w : b.x; L.particles.add({ x: ex, y: b.y + 2, vx: -this.dir * J.rr(0.5, 2), vy: J.rr(-1.5, 1.5), life: 10, color: J.pick(['#ffffff', '#ff3a6a', '#ffd23a']), size: 1 }); }
        if (this.mt > 18) { this.mode = 0; this.mt = 0; this.cool = this.hp < 2 ? 80 : 120; }
      }
    }
    onHurt() { this.speed = 0.7; this.animRate = 6; this.mode = 0; this.cool = 50; this.level.particles.burst(this.cx, this.y + 4, 8, { color: ['#ffffff', '#ffd23a', '#8ef6ff'], speed: 2.4, life: 16, size: 1, g: 0.12 }); J.audio.play('break'); }
    frameName() { if (this.flash > 0) return 'ed_bolto_hurt'; if (this.mode === 1) return this.mt % 8 < 4 ? 'ed_bolto_charge1' : 'ed_bolto_charge2'; if (this.mode === 2) return this.mt < 14 ? 'ed_bolto_fire' : 'ed_bolto1'; return cyc(this, 'ed_bolto', 4, this.animRate); }
    draw(ctx, cx, cy) {
      if (this.flatT > 0 || this.dying) return super.draw(ctx, cx, cy);
      if (this.mode === 1) { // dotted aiming line, speeding up
        const b = this.beam(), Y = Math.round(b.y + 2 - cy), gap = 6;
        ctx.fillStyle = this.mt % 6 < 3 ? '#ff3a6a' : '#ffb0c0'; ctx.globalAlpha = 0.4 + 0.5 * this.mt / 40;
        for (let i = (this.t * 2) % gap; i < b.w; i += gap) ctx.fillRect(Math.round((this.dir > 0 ? b.x + i : b.x + b.w - i) - cx), Y, 2, 1);
        ctx.globalAlpha = 1;
      }
      if (this.mode === 2 && this.mt < 16) {
        const b = this.beam(), X = Math.round(b.x - cx), Y = Math.round(b.y + 2 - cy), k = this.mt < 4 ? 1 : Math.max(0, 1 - (this.mt - 4) / 12), h = Math.max(1, Math.round(3 * k));
        ctx.globalAlpha = 0.5 * k; ctx.fillStyle = '#ff3a6a'; ctx.fillRect(X, Y - h - 1, b.w, h * 2 + 3);
        ctx.globalAlpha = 1; ctx.fillStyle = '#ff9ab0'; ctx.fillRect(X, Y - h, b.w, h * 2 + 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y - Math.max(0, h - 1), b.w, Math.max(1, h * 2 - 1));
      }
      this.drawFrame(ctx, cx, cy, this.frameName(), this.mode === 1 ? { ox: this.mt > 24 && this.mt % 4 < 2 ? 1 : 0 } : {});
    }
  }
  J.registerEnemy('bolto', Bolto);

  // ---- Blinx: the swap-mage. It hovers around its home tile, drifting ±1.5 tiles. When Jamie comes within
  //      ~7 tiles, it marks BOTH spots with gathering sparkle rings (0.6 s, rising chime): if Jamie is still
  //      inside his ring when it fires, the two trade places in a flash. That can carry Jamie across a gap,
  //      up to a ledge, or out over a pit. Step out of the ring to refuse. It never swaps into solid tiles.
  //      After a swap it giggles where Jamie stood (1 s), floats home, and waits ~2.5 s before the next one. ----
  const BLINX_TELL = 36;
  const boxFree = (L, x, y, w, h) => {
    for (let ty = Math.floor((y + 1) / TS); ty <= Math.floor((y + h - 1) / TS); ty++) for (let tx = Math.floor((x + 1) / TS); tx <= Math.floor((x + w - 1) / TS); tx++) if (SOLID.has(L.room.tileAt(tx, ty))) return false;
    return x > 4 && x + w < L.room.pxW - 4 && y > -8;
  };
  class Blinx extends DEnemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'blinx', w: 12, h: 20, frames: seq('ed_blinx', 4), gravity: false, score: 500, animRate: 9 });
      this.hx = this.x; this.hy = this.y; this.mode = 0; this.mt = 0; this.cool = 30 + (+o.args.find((a) => +a > 0) || 0) * 30; this.ghost = [];
      this.ph = J.hash(x, y, 1) * 6.28;
    }
    // Jamie's box if he took Blinx's place (feet where Blinx's feet are)
    jamieAt(p) { return { x: this.cx - p.w / 2, y: this.y + this.h - p.h, w: p.w, h: p.h }; }
    think() {
      const p = this.p, L = this.level;
      this.mt++;
      if (this.mode === 0) { // hovering about home
        this.x = this.hx + Math.sin(this.t * 0.022 + this.ph) * 24; this.y = this.hy + Math.sin(this.t * 0.05) * 2; this.facePlayer();
        if (this.cool > 0) { this.cool--; return; }
        const dx = p.cx - this.cx, dy = pcy(p) - this.cy, j = this.jamieAt(p);
        if (playerAlive(p) && p.state === 'normal' && !p.mode && !p.climbing && !p.swimming && Math.abs(dx) < 7 * TS && Math.abs(dy) < 6 * TS && Math.abs(dx) > 20 &&
            boxFree(L, j.x, j.y, j.w, j.h) && boxFree(L, p.cx - this.w / 2, p.y + p.h - this.h, this.w, this.h)) {
          this.mode = 1; this.mt = 0; this.mark = { x: p.cx, y: p.y + p.h }; if (this.onScreen()) J.audio.play('magic');
        }
      } else if (this.mode === 1) { // the tell: rings gather at both spots
        this.y = this.hy + Math.sin(this.t * 0.05) * 2;
        if (this.mt % 12 === 0 && this.onScreen()) J.audio.play('tick');
        for (const [x, y] of [[this.cx, this.y + this.h], [this.mark.x, this.mark.y]]) if (this.mt % 3 === 0) { const a = Math.random() * 6.28, r = 16 * (1 - this.mt / BLINX_TELL) + 5; L.particles.add({ x: x + Math.cos(a) * r, y: y - 11 + Math.sin(a) * r, vx: -Math.cos(a) * 0.5, vy: -Math.sin(a) * 0.5, life: 9, color: J.pick(['#ffffff', '#8ef6ff', '#ffd23a']), size: 1 }); }
        if (this.mt >= BLINX_TELL) this.swap();
      } else if (this.mode === 2) { // giggling where Jamie stood
        this.facePlayer(); this.y += Math.sin(this.t * 0.1) * 0.2;
        if (this.mt > 60) { this.mode = 3; this.mt = 0; }
      } else { // floating home (it can pass through walls)
        const dx = this.hx - this.x, dy = this.hy - this.y, d = Math.hypot(dx, dy);
        if (d < 1.5) { this.x = this.hx; this.y = this.hy; this.mode = 0; this.mt = 0; this.cool = 150; this.ph = -this.t * 0.022; }
        else { const v = Math.min(1.3, d); this.x += dx / d * v; this.y += dy / d * v; this.dir = J.sign(dx) || this.dir; }
      }
      if (this.ghost.length && this.mt > 14) this.ghost.length = 0;
    }
    swap() {
      const p = this.p, L = this.level, m = this.mark, j = this.jamieAt(p);
      const inRing = playerAlive(p) && p.state === 'normal' && !p.mode && Math.abs(p.cx - m.x) < 16 && Math.abs(p.y + p.h - m.y) < 22;
      if (!inRing || !boxFree(L, j.x, j.y, j.w, j.h) || !boxFree(L, p.cx - this.w / 2, p.y + p.h - this.h, this.w, this.h)) { // refused: the spell fizzles
        this.mode = 0; this.mt = 0; this.cool = 90; J.audio.play('pop');
        L.particles.burst(m.x, m.y - 10, 8, { color: ['#ffffff', '#8ef6ff'], speed: 1.4, life: 14, size: 1, fade: true });
        return;
      }
      const from = { x: this.cx, y: this.cy }, to = { x: p.cx, y: p.y + p.h - this.h / 2 };
      if (p.after && p.pickPose) { p.after.length = 0; p.after.push({ x: p.cx, y: p.y + p.h, pose: p.pickPose(), flip: p.facing < 0, t: 0, color: '#8ef6ff' }); }
      this.ghost = [{ x: this.x, y: this.y }];
      const nx = p.cx - this.w / 2, ny = p.y + p.h - this.h;
      p.x = j.x; p.y = j.y; p.vx *= 0.3; p.vy = 0; p.onGround = false; p.ground = null; p.coyote = 8; p.airJumps = 0; p.canDash = true; p.poundT = 0; p.dashT = 0;
      this.x = nx; this.y = ny; this.mode = 2; this.mt = 0; this.facePlayer();
      J.audio.play('warp'); L.hitstop(3); L.shake(2, 6); L.flash && L.flash('#ffffff', 3, 0.18);
      for (const q of [from, to]) { L.particles.add({ type: 'ring', x: q.x, y: q.y, r0: 2, r1: 16, life: 12, color: '#8ef6ff' }); L.particles.add({ type: 'ring', x: q.x, y: q.y, r0: 16, r1: 2, life: 10, color: '#ffffff' }); }
      const n = Math.max(4, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 8)); // a trail of sparkles between the two spots
      for (let i = 0; i <= n; i++) L.particles.add({ type: 'star', x: from.x + (to.x - from.x) * i / n, y: from.y + (to.y - from.y) * i / n, life: 10 + (i % 3) * 4, color: J.pick(['#ffffff', '#8ef6ff', '#ffd23a']), size: 1 });
    }
    frameName() { if (this.mode === 1) return 'ed_blinx_cast'; if (this.mode === 2 && this.mt < 40) return this.mt % 12 < 6 ? 'ed_blinx_giggle1' : 'ed_blinx_giggle2'; return cyc(this, 'ed_blinx', 4, 9); }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      if (this.mode === 1) { // the two marks: closing rings of star points (each 8 points, turning)
        const k = this.mt / BLINX_TELL, r = Math.round(15 - 7 * k), on = this.mt % 6 < 3 || k < 0.6;
        for (const [x, y] of [[this.cx, this.y + this.h - 10], [this.mark.x, this.mark.y - 11]]) {
          const X = Math.round(x - cx), Y = Math.round(y - cy);
          for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + this.mt * 0.09; ctx.fillStyle = i % 2 ? '#8ef6ff' : on ? '#ffffff' : '#ffd23a'; ctx.fillRect(X + Math.round(Math.cos(a) * r) - 1, Y + Math.round(Math.sin(a) * r * 1.15) - 1, 2, 2); }
          ctx.globalAlpha = 0.25 + 0.35 * k; ctx.fillStyle = '#8ef6ff'; ctx.fillRect(X - r, Y + Math.round(r * 1.15), r * 2, 1); ctx.globalAlpha = 1;
        }
      }
      for (const g of this.ghost) { // Blinx's afterimage where it was (Jamie's own afterimage marks his old spot)
        const a = 0.6 * (1 - this.mt / 14); if (a > 0) A.draw(ctx, 'ed_blinx_cast', Math.round(g.x + this.w / 2 - cx), Math.round(g.y + this.h - cy) + 5, { sil: '#8ef6ff', alpha: a, flip: this.dir < 0 });
      }
      const o = { ox: this.dir * 2, oy: 5 };
      if (this.mode === 2 && this.mt < 8) { const k = this.mt / 8; o.sx = 0.4 + 0.6 * k; o.sy = 1.5 - 0.5 * k; }
      this.drawFrame(ctx, cx, cy, this.frameName(), o);
    }
  }
  J.registerEnemy('blinx', Blinx);

  // ---- Twinkles: two stars turning a JUMP ROPE between them. They hover 2 tiles above the floor under
  //      their tile, `radius` tiles either side of it. Each beat the rope is hauled up overhead and held there
  //      (the 0.55 s wind-up, with a tick), then whips down in front, sweeps along the floor (swish) and
  //      swings up behind. Only the floor sweep hurts: be in the air when it passes. With no floor within
  //      8 tiles below, the rope turns in mid-air around the tile and hurts at the top and bottom of its turn.
  //      Stomp a star to snap the rope; the other one panics, then chases. ----
  const TWV = ['', 'twin_blu'];
  const TW_HOLD = 0.34, TW_PULL = 0.3;
  class Twinkle extends DEnemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'twinkle', w: 12, h: 12, frames: seq('ed_twinkle', 4), gravity: false, score: 300, animRate: 6, light: 26 });
      const nums = o.args.filter((a) => a !== '' && !isNaN(+a)).map(Number);
      this.px = this.cx; this.py = this.cy; this.R = (nums[0] || 2) * TS;
      this.P = Math.max(48, Math.round(96 / (nums[1] || 1))); this.off = Math.round((nums[2] || 0) * this.P / 4); this.spin = o.args.includes('ccw') ? -1 : 1;
      this.hold = Math.max(TW_HOLD, 26 / this.P); // the overhead wind-up never drops under ~0.43 s, even on fast ropes
      this.alive = [true, true]; this.s = [{ x: 0, y: 0, w: 12, h: 12 }, { x: 0, y: 0, w: 12, h: 12 }]; this.lone = -1;
      this.floorY = null; this.ay = this.py; this.A = this.R * 0.9; this.th = 0; this.place();
    }
    init(room) { // find the floor under the tile: the pair hovers 2 tiles above it and the rope sweeps it
      const tx = Math.floor(this.px / TS); let ty = Math.floor(this.py / TS) + 1;
      for (let n = 0; n < 8; n++, ty++) { const t = room.tileAt(tx, ty); if (SOLID.has(t) || t === T.ONEWAY) { this.floorY = ty * TS; break; } }
      if (this.floorY !== null) { this.ay = this.floorY - 30; this.A = 33; }
      this.place();
    }
    // rope angle: 0 = overhead, PI = sweeping the floor. Held up through the wind-up, whipped round fast at the bottom
    angle() { return this.angleAt(this.t); }
    angleAt(t) {
      const u = (((t + this.off) % this.P) + this.P) % this.P / this.P;
      if (u < this.hold) return -TW_PULL * Math.sin(u / this.hold * Math.PI / 2);
      const s = (u - this.hold) / (1 - this.hold);
      return this.spin * (-TW_PULL + (Math.PI * 2 + TW_PULL) * (s - Math.sin(s * Math.PI * 2) / (Math.PI * 2)));
    }
    ropeY(u) { // height of the rope at fraction u of the way from star 0 to star 1
      const y = this.ay - this.A * Math.cos(this.th) * (1 - Math.pow(Math.abs(2 * u - 1), 3));
      return this.floorY !== null ? Math.min(y, this.floorY - 1) : y;
    }
    place() {
      const th = this.angle(), hold = ((this.t + this.off) % this.P) / this.P < this.hold;
      this.th = th;
      const lift = hold ? -2 : Math.round(Math.cos(th) * 2), lean = hold ? 1 : 0;
      this.s[0].x = this.px - this.R - 6 - lean; this.s[1].x = this.px + this.R - 6 + lean;
      this.s[0].y = this.s[1].y = this.ay - 6 + lift;
      this.x = this.s[0].x; this.w = this.s[1].x - this.s[0].x + 12; this.y = this.ay - 8; this.h = (this.floorY !== null ? this.floorY : this.ay + this.A + 2) - this.y;
    }
    think() {
      const p = this.p;
      if (this.lone < 0) {
        const pu = ((this.t - 1 + this.off) % this.P) / this.P, u = ((this.t + this.off) % this.P) / this.P;
        this.place();
        if (this.onScreen()) {
          if (u < pu) J.audio.play('tick'); // a new beat: the rope is hauled up overhead
          const c0 = Math.cos(this.angleAt(this.t - 1)), c1 = Math.cos(this.th);
          if (c0 > -0.95 && c1 <= -0.95) J.audio.play('swish'); // and it slaps along the floor
        }
        return;
      }
      // the survivor panics, then chases
      this.loneT++; this.facePlayer();
      if (this.loneT < 30) { this.x += this.vx; this.y += this.vy; this.vx *= 0.92; this.vy *= 0.92; return; }
      const dx = p.cx - this.cx, dy = pcy(p) - this.cy, d = Math.hypot(dx, dy) || 1;
      if (d < 240) { this.x += dx / d * 0.7; this.y += dy / d * 0.6 + Math.sin(this.t * 0.15) * 0.4; }
    }
    snap(i) { // star i is knocked out: the tether breaks
      const L = this.level, s = this.s[i], o = this.s[1 - i];
      L.particles.add({ type: 'sprite', sprite: 'ed_twinkle_hurt', x: s.x + 6, y: s.y + 14, vx: J.rr(-1, 1), vy: -3.5, g: 0.25, life: 40, fade: true });
      L.particles.burst(s.x + 6, s.y + 6, 10, { color: ['#ffffff', '#fff8b8', '#8ef6ff'], speed: 2.4, life: 20, size: 2, fade: true });
      L.particles.add({ type: 'ring', x: s.x + 6, y: s.y + 6, r0: 2, r1: 14, life: 10, color: '#ffffff' });
      L.popScore(s.x + 6, s.y, this.score); J.audio.play('kick');
      this.alive[i] = false; this.lone = 1 - i; this.loneT = 0; this.variant = TWV[1 - i];
      this.vx = (o.x - s.x) / (this.R * 2 || 1) * 2.4; this.vy = (o.y - s.y) / (this.R * 2 || 1) * 2.4 - 1;
      this.x = o.x; this.y = o.y; this.w = 12; this.h = 12; this.light = 20;
    }
    nearest(src) { if (!src) return 0; const d = (s) => Math.hypot(s.x + 6 - (src.cx ?? src.x), s.y + 6 - (src.cy ?? src.y)); return d(this.s[0]) <= d(this.s[1]) ? 0 : 1; }
    contact() {
      if (this.lone >= 0) return super.contact();
      const p = this.p, L = this.level;
      if (!playerAlive(p)) return;
      for (let i = 0; i < 2; i++) {
        const k = touch(this, this.s[i]);
        if (k === 'star' || k === 'stomp') { if (k === 'stomp') stompBounce(p, L, this.s[i].x + 6, this.s[i].y); this.snap(i); return; }
        if (k === 'side') { p.hurt({ x: this.s[i].x, w: 12 }); return; }
      }
      // the rope stings only where it crosses Jamie's plane: the floor sweep (and, in mid-air, the top of the turn)
      if (p.invincible > 0 || p.mega > 0) return;
      const c = Math.cos(this.th), x0 = this.s[0].x + 6, x1 = this.s[1].x + 6;
      if (!(c < -0.8 || (this.floorY === null && c > 0.8)) || p.x + p.w < x0 + 2 || p.x > x1 - 2) return;
      for (const ex of [p.x + 2, p.cx, p.x + p.w - 2]) {
        if (ex < x0 || ex > x1) continue;
        const ry = this.ropeY((ex - x0) / (x1 - x0));
        if (p.y + p.h > ry - 1 && p.y < ry + 2) { p.hurt({ x: ex - 2, w: 4 }); return; }
      }
    }
    hit(kind, src) {
      if (this.lone >= 0) return super.hit(kind, src);
      if (this.dying || this.dead) return 'pass';
      const i = this.nearest(src), s = this.s[i];
      if (src && src !== this.p && !J.overlap({ x: s.x - 3, y: s.y - 3, w: 18, h: 18 }, src)) return 'pass';
      this.snap(i); return 'hit';
    }
    frameName() { return cyc(this, this.lone >= 0 ? 'ed_twinkle_mad' : 'ed_twinkle', 4, this.lone >= 0 ? 3 : 6); }
    draw(ctx, cx, cy) {
      if (this.lone >= 0 || this.dying) { this.drawFrame(ctx, cx, cy, this.frameName(), { oy: 3, flip: false }); return; }
      // the star-bead rope: bright and thick while it swings in front (or lies in Jamie's plane), dim behind
      const x0 = Math.round(this.s[0].x + 6), x1 = Math.round(this.s[1].x + 6), c = Math.cos(this.th), sn = Math.sin(this.th) * this.spin;
      const live = c < -0.8 || (this.floorY === null && c > 0.8), front = sn > 0 || live, hold = ((this.t + this.off) % this.P) / this.P < this.hold;
      if (this.floorY !== null && c < -0.5) { // its shadow on the floor shows where the sweep lands
        ctx.globalAlpha = 0.3 * -c; ctx.fillStyle = '#2a1631'; ctx.fillRect(x0 + 4 - cx, this.floorY - cy, x1 - x0 - 8, 1); ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = front ? 1 : 0.5;
      let py = null;
      for (let x = x0 + 3; x <= x1 - 3; x++) {
        const y = Math.round(this.ropeY((x - x0) / (x1 - x0))), X = x - cx, Y = y - cy;
        const top = py === null ? Y : Math.min(py, Y), hgt = py === null ? 1 : Math.abs(py - Y) + 1; // join steep steps
        if (front) { ctx.fillStyle = live ? 'rgba(255,246,160,0.45)' : 'rgba(142,246,255,0.35)'; ctx.fillRect(X, top - 1, 1, hgt + 2); }
        ctx.fillStyle = (((x - x0) >> 1) + (this.t >> 2)) % 4 ? (live ? '#fff6a0' : '#ffd23a') : '#ffffff';
        ctx.fillRect(X, top, 1, hgt + (front ? 1 : 0));
        py = Y;
      }
      ctx.globalAlpha = 1;
      const n0 = this.frameName(), sil = this.flash > 0 && this.flash % 4 < 2 ? '#ffffff' : undefined;
      for (let i = 0; i < 2; i++) A.draw(ctx, hold ? 'ed_twinkle_pull' : n0, Math.round(this.s[i].x + 6 - cx), Math.round(this.s[i].y + 15 - cy), { variant: TWV[i], sil, flip: i === 1 });
    }
  }
  J.registerEnemy('twinkle', Twinkle);
})();
