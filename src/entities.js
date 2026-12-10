'use strict';
/* Entities: items, props, projectiles and the enemy roster (36 animated types). */
(() => {
  const TS = J.TILE;
  const { T, SOLID } = J.tiles;
  const A = J.art;

  J.POWER_NAMES = {
    flame: 'Flame Pepper', frost: 'Frost Mint', yoyo: 'Yo-Yo Glove', rocket: 'Rocket Boots', gecko: 'Gecko Gloves', hardhat: 'Hard Hat',
    pogo: 'Pogo Spring', jetpack: 'Jetpack', dash: 'Dash Scarf', umbrella: 'Umbrella', lantern: 'Lantern', tiny: 'Tiny Tonic',
    soda: 'Rainbow Soda', muffin: 'Mega Muffin', magnet: 'Coin Magnet', watch: 'Slow-Mo Watch', shield: 'Bubble Shield', heart: 'Heart Berry', '1up': 'Golden Token',
  };
  J.POWER_HINTS = {
    flame: 'B: THROW FIREBALLS', frost: 'B: FREEZE FOES INTO ICE', yoyo: 'B: YO-YO GRABS COINS & FOES', rocket: 'JUMP AGAIN IN MID-AIR',
    gecko: 'CLING TO WALLS & WALL-JUMP', hardhat: 'BREAK BRICKS - DOWN IN AIR TO POUND', pogo: 'BOING! HOLD JUMP FOR BIG BOUNCES',
    jetpack: 'HOLD JUMP IN MID-AIR TO FLY', dash: 'B: AIR-DASH - SMASH CRACKED WALLS', umbrella: 'HOLD JUMP TO FLOAT & RIDE WIND',
    lantern: 'LIGHTS THE DARK - REVEALS SECRETS', tiny: 'SHRINK TO SQUEEZE INTO GAPS',
  };
  const ICON = { flame: 'pu_flame', frost: 'pu_frost', yoyo: 'pu_yoyo', rocket: 'pu_rocket', gecko: 'pu_gecko', hardhat: 'pu_hardhat', pogo: 'pu_pogo', jetpack: 'pu_jetpack', dash: 'pu_dash', umbrella: 'pu_umbrella', lantern: 'pu_lantern', tiny: 'pu_tiny', soda: 'pu_soda', muffin: 'pu_muffin', magnet: 'pu_magnet', watch: 'pu_watch', shield: 'pu_shield', heart: 'pu_heart', '1up': 'pu_1up' };
  J.POWER_ICON = ICON;

  // ======================= BASE =======================
  class Ent {
    constructor(level, x, y, w, h) { this.level = level; this.x = x; this.y = y; this.w = w; this.h = h; this.vx = 0; this.vy = 0; this.t = 0; this.dead = false; }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get p() { return this.level.player; }
    update() { this.t++; }
    draw() {}
    spr(ctx, name, cx, cy, o = {}) { A.draw(ctx, name, Math.round(this.x + this.w / 2 - cx + (o.ox || 0)), Math.round(this.y + this.h - cy + (o.oy || 0)), o); }
    touching(o, pad = 0) { return o.x + o.w > this.x - pad && o.x < this.x + this.w + pad && o.y + o.h > this.y - pad && o.y < this.y + this.h + pad; }
    onScreen(m = 32) { const c = this.level.cam; return this.x + this.w > c.x - m && this.x < c.x + J.view.w + m && this.y + this.h > c.y - m && this.y < c.y + J.view.h + m; }
  }
  J.Ent = Ent;
  const playerAlive = (p) => p.state !== 'dead' && p.state !== 'win' && p.state !== 'door';

  // ======================= COLLECTIBLES =======================
  const COIN_SPIN = [0, 4, 1, 5, 2, 6, 3, 7];
  const ZAP = ['#ffffff', undefined, '#5a7aff']; // thunder-kill flicker (Enemy.drawFrame)
  class Coin extends Ent {
    constructor(level, x, y, opts = {}) { super(level, x + 2, y + 1, 12, 14); this.kind = 'coin'; this.pickup = true; this.phase = opts.phase ?? ((x / 16 + y / 16) % 4); this.vy = opts.vy || 0; this.vx = opts.vx || 0; this.loose = !!opts.loose; this.life = opts.life || 0; }
    update() {
      this.t++;
      const p = this.p;
      if (this.magnet) { const dx = p.cx - this.cx, dy = p.y + 10 - this.cy, d = Math.hypot(dx, dy) || 1; this.x += dx / d * 4; this.y += dy / d * 4; if (this.t % 3 === 0) this.level.particles.add({ type: 'star', x: this.cx, y: this.cy, life: 12, color: '#ffe27a', fade: true }); }
      else if (this.loose) { this.vy = Math.min(this.vy + 0.25, 5); J.phys.moveX(this, this.level.room); J.phys.moveY(this, this.level.room); if (this.onGround) this.vx *= 0.9; if (this.t > this.life) this.dead = true; }
      if (playerAlive(p) && J.overlap(this, p)) this.collect();
    }
    collect() { this.dead = true; this.level.addCoin(this.cx, this.y); this.level.sparkle(this.cx, this.cy, 4); this.level.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 2, r1: 9, life: 8, color: '#fff0a0' }); }
    draw(ctx, cx, cy) {
      if (this.loose && this.life - this.t < 60 && this.t % 4 < 2) return;
      // every coin spins in step, so rows read as one shape: an 8-step turn, then the face rests with a glint
      const c = this.level.t % 60;
      this.spr(ctx, c < 32 ? 'coin' + COIN_SPIN[c >> 2] : c >= 44 && c < 48 ? 'coin8' : c >= 48 && c < 52 ? 'coin9' : 'coin0', cx, cy);
    }
  }
  J.Coin = Coin;

  class CoinPop extends Ent {
    constructor(level, x, y) { super(level, x - 6, y - 14, 12, 14); this.vy = -5; }
    update() { this.t++; this.y += this.vy; this.vy += 0.32; if (this.t % 3 === 0) this.level.particles.add({ type: 'star', x: this.cx + J.rr(-3, 3), y: this.cy + 4, life: 12, color: '#ffe27a', fade: true }); if (this.t > 26) { this.dead = true; this.level.sparkle(this.cx, this.cy, 6); this.level.particles.add({ type: 'pow', x: this.cx, y: this.cy, size: 2, color: '#ffe27a' }); } }
    draw(ctx, cx, cy) { this.spr(ctx, 'coin' + COIN_SPIN[(this.t >> 1) % 8], cx, cy); }
  }
  J.CoinPop = CoinPop;

  class Gem extends Ent {
    constructor(level, x, y, idx) { super(level, x, y - 2, 16, 14); this.kind = 'gem'; this.idx = idx; this.got = level.gems[idx]; this.light = 36; this.lightColor = '#5ac8ff'; }
    update() { this.t++; if (playerAlive(this.p) && J.overlap(this, this.p)) { this.dead = true; this.level.collectGem(this.idx, this.cx, this.cy); } if (this.t % 14 === 0 && this.onScreen()) this.level.particles.add({ type: 'star', x: this.cx + J.rr(-8, 8), y: this.cy + J.rr(-8, 8), life: 18, color: this.t % 28 ? '#8ee0ff' : '#ffffff', size: this.t % 42 ? 1 : 2, fade: true }); }
    draw(ctx, cx, cy) {
      const bob = Math.round(Math.sin(this.level.t * 0.08) * 2);
      const k = Math.floor(this.level.t / 6) % 16, f = k < 10 ? 'gem0' : k < 14 ? 'gem' + (k - 8) : k === 14 ? 'gem1' : 'gem0'; // a sparkle runs across the facets
      if (this.got) this.spr(ctx, f, cx, cy, { oy: bob, alpha: 0.5 });
      else this.spr(ctx, f, cx, cy, { oy: bob });
    }
  }

  // ---------------- power-up items ----------------
  const MOVERS = new Set(['muffin', '1up', 'soda', 'heart']);
  class Item extends Ent {
    constructor(level, kind, x, y, opts = {}) {
      super(level, x - 7, y - 14, 14, 14);
      this.kind = 'item'; this.item = kind; this.pickup = true;
      this.emerge = opts.emerge ? 16 : 0;
      this.baseY = this.y;
      if (opts.emerge) { this.y += 2; }
      this.dir = 1; this.vx = 0; this.layerT = 0;
      this.mover = MOVERS.has(kind);
    }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      if (this.emerge > 0) { this.y -= 1; this.emerge--; this.layer = 'back'; if (this.emerge === 0) { this.layer = undefined; this.popT = 10; L.sparkle(this.cx, this.cy, 8); L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 3, r1: 13, life: 10, color: '#ffffff' }); if (this.mover) { this.dir = p.cx < this.cx ? -1 : 1; if (this.item === 'heart') this.dir *= -1; } } return; }
      if (this.popT > 0) this.popT--;
      if (!this.mover && this.t % 24 === 0 && this.onScreen()) L.particles.add({ type: 'star', x: this.cx + J.rr(-7, 7), y: this.cy + J.rr(-7, 5), life: 16, color: '#fff6c0', fade: true });
      if (this.pulled) { const dx = p.cx - this.cx, dy = p.y + 8 - this.cy, d = Math.hypot(dx, dy) || 1; this.x += dx / d * 4.5; this.y += dy / d * 4.5; }
      else if (this.mover) {
        this.vx = this.dir * (this.item === 'soda' ? 1.6 : 1.1);
        this.vy = Math.min(this.vy + 0.3, 5);
        J.phys.moveX(this, L.room, L); if (this.hitWall) this.dir *= -1;
        J.phys.moveY(this, L.room, L);
        if (this.onGround && this.item === 'soda') this.vy = -4.5;
        if (this.y > L.room.pxH + 32) this.dead = true;
      }
      if (playerAlive(p) && J.overlap(this, p)) { this.dead = true; p.collect(this.item, this.cx, this.y); }
    }
    draw(ctx, cx, cy) {
      const bob = this.mover || this.emerge ? 0 : Math.round(Math.sin(this.t * 0.1) * 1.5);
      if (this.emerge > 0) {
        // clip to above the block
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, Math.round(this.baseY + 16 - cy)); ctx.clip();
        this.spr(ctx, ICON[this.item], cx, cy, { oy: 1 }); ctx.restore(); return;
      }
      // [abilities pass] both ability slots full and Jamie close: the slot-choice chips (abilities.js)
      if (J.hudSlots && J.hudSlots.pickHint) J.hudSlots.pickHint(ctx, this, cx, cy);
      if (!this.mover && this.t % 50 < 4) { this.spr(ctx, ICON[this.item], cx, cy, { oy: bob + 1, sil: '#ffffff' }); return; }
      // fresh out of the block: a springy pop; at rest: a soft halo so power-ups read on any backdrop
      if (this.popT > 0) { const k = this.popT / 10, s = Math.sin(k * Math.PI * 2) * 0.22 * k; this.spr(ctx, ICON[this.item], cx, cy, { oy: bob + 1, sx: 1 - s, sy: 1 + s }); return; }
      this.spr(ctx, ICON[this.item], cx, cy, { oy: bob + 1, glow: '#ffe8a0', glowR: 11 + ((this.t >> 4) & 1), glowA: 0.6 });
    }
    // dark rooms (Level.drawPickupsLit): the icon alone, over the darkness
    drawLit(ctx, cx, cy) {
      if (this.emerge > 0 || this.popT > 0 || (!this.mover && this.t % 50 < 4)) return;
      this.spr(ctx, ICON[this.item], cx, cy, { oy: (this.mover ? 0 : Math.round(Math.sin(this.t * 0.1) * 1.5)) + 1 });
    }
  }
  J.Item = Item;
  J.makeItem = (level, kind, x, y, opts) => new Item(level, kind, x, y, opts);

  // ======================= PROPS =======================
  class Checkpoint extends Ent {
    constructor(level, x, y) { super(level, x + 2, y - 16, 12, 32); this.kind = 'checkpoint'; this.on = false; this.swing = 0; this.light = 0; }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      if (!this.on && L.checkpoint && L.checkpoint.room === this.room.name && Math.abs(L.checkpoint.x - this.cx) < 4) this.on = true;
      if (!this.on && playerAlive(p) && J.overlap(this, p)) {
        this.on = true; this.swing = 1;
        L.checkpoint = { room: this.room.name, x: this.cx, y: this.y + this.h };
        J.audio.play('checkpoint');
        L.particles.burst(this.cx, this.y + 6, 12, { type: 'star', color: ['#ffe27a', '#ffffff', '#ff9ad8'], speed: 3, life: 40, size: 2, fade: true, drag: 0.92 });
        J.fx.confetti(L, this.cx, this.y + 4, 22);
        J.fx.shockwave(L, this.cx, this.y + 6, 26, '#ffffff', '#ffe27a');
        L.particles.add({ type: 'glow', x: this.cx, y: this.y + 6, size: 26, color: '#ffe27a', life: 14, shrink: true });
        L.flash('#fff6d0', 4, 0.2);
        L.popText(this.cx, this.y - 8, 'CHECKPOINT!', '#9be466');
        if (p.hearts < 3) { p.hearts = 3; }
      }
      if (this.swing > 0) { this.swing += 1; if (this.swing % 16 === 0 && this.swing < 60) L.particles.add({ type: 'ring', x: this.cx, y: this.y + 6, r0: 3, r1: 12 + this.swing / 5, life: 14, color: '#ffe27a' }); }
      if (this.swing > 90) this.swing = 0;
      if (this.on && this.t % 26 === 0 && this.onScreen()) L.particles.add({ type: 'star', x: this.cx + J.rr(-7, 7), y: this.y + J.rr(0, 12), life: 16, color: '#ffe27a', fade: true });
      this.light = this.on ? 40 : 0; this.lightColor = '#ffd86a';
    }
    draw(ctx, cx, cy) {
      const a = this.swing ? Math.sin(this.swing * 0.35) * 3 * (1 - this.swing / 90) : 0;
      this.spr(ctx, 'bellpost0', cx, cy, { variant: this.on ? '' : 'bell_off', ox: 0 });
      if (a) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(Math.round(this.cx - cx + a * 2), Math.round(this.y - cy + 2), 1, 1); }
      if (this.on && this.level.t % 30 < 15) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(this.cx - cx - 4), Math.round(this.y - cy + 1), 1, 1); }
    }
  }

  // Goal bell tower: touch the pole; the higher, the more points.
  class Goal extends Ent {
    constructor(level, x, y) { super(level, x + 6, y - 16 * 8 + 16, 4, 16 * 8); this.kind = 'goal'; this.rung = false; this.swing = 0; }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      // anything that passes the pole counts, even a leap clean over the bell (it rings at full height)
      if (!this.rung && playerAlive(p) && p.x + p.w > this.x - 2 && p.x < this.x + this.w + 2 && p.y < this.y + this.h) {
        this.rung = true; this.swing = 1;
        // Bell chime: the strike height (feet on the pole, 0 = base, 1 = bell) sets the score on a
        // continuous curve (every pixel of height counts); crossing 30% / 60% / 90% adds a chime.
        const frac = J.clamp(1 - (p.y + p.h - this.y) / this.h, 0, 1);
        this.chimes = 1 + (frac >= 0.3) + (frac >= 0.6) + (frac >= 0.9);
        this.power = 0.35 + frac * 0.65;
        const pts = Math.round((50 + 2950 * frac * frac) / 10) * 10 + (this.chimes - 1) * 250;
        const ty = Math.max(L.cam.y + 64, p.y - 24); // a leap clean over the bell keeps its words on screen
        L.popScore(this.cx, ty + 16, pts, '#ffe27a');
        L.popText(this.cx, ty, ['DING', 'DING-DONG', 'DING-DONG-DING', 'GRAND CHIME!'][this.chimes - 1], this.chimes === 4 ? '#8ee0ff' : '#ffffff');
        L.win(this);
        // the strike: sparks off the bell, a ring through the air, and for a GRAND CHIME the works
        const bx = this.x + 17, by = this.y + 16;
        J.fx.hitSpark(L, this.cx, p.y + p.h / 2, '#ffe27a', 1 + frac);
        J.fx.shockwave(L, bx, by, 22 + 16 * frac, '#ffffff', '#ffe27a');
        L.particles.burst(bx, by, 6 + this.chimes * 3, { type: 'star', color: ['#ffe27a', '#ffffff', '#fff0a0'], speed: 2.6, life: 40, size: 2, fade: true, drag: 0.93 });
        if (this.chimes >= 4) { L.slowMotion(28); L.flash('#ffffff', 8, 0.55); L.cam.addTrauma(0.45); J.fx.celebrate(L, bx, by - 24, 7); }
        else if (this.chimes >= 2) { J.fx.confetti(L, bx, by, 10 * this.chimes); for (let k = 1; k < this.chimes; k++) J.fx.fireworks(L, bx + J.rr(-60, 30), by + 10, { delay: k * 20, rise: 40 + k * 14 }); }
      }
      if (this.swing) {
        this.swing++;
        // the extra chimes ring out one after another
        if (this.chimes > 1 && this.swing % 18 === 0 && this.swing / 18 < this.chimes) {
          J.audio.play('bell');
          this.level.particles.add({ type: 'shock', x: this.x + 17, y: this.y + 16, r0: 3, r1: 16 + this.swing / 3, life: 18, color: '#ffffff', color2: '#ffe27a' });
          this.level.particles.burst(this.x + 17, this.y + 16, 5, { type: 'star', color: ['#ffe27a', '#ffffff'], speed: 2, life: 30, size: 2, fade: true, drag: 0.93 });
          this.level.cam.punch(0, 1.5);
        }
      }
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy);
      // pole
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X - 1, Y + 8, 6, this.h - 8);
      ctx.fillStyle = '#e8e0f0'; ctx.fillRect(X, Y + 8, 4, this.h - 8);
      ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X + 3, Y + 8, 1, this.h - 8);
      for (let k = 0; k < this.h - 16; k += 12) { ctx.fillStyle = '#ff8a6a'; ctx.fillRect(X, Y + 14 + k, 4, 2); }
      // base
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X - 5, Y + this.h - 6, 14, 6);
      ctx.fillStyle = '#5c5c80'; ctx.fillRect(X - 4, Y + this.h - 5, 12, 5);
      ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X - 4, Y + this.h - 5, 12, 1);
      // top knob + arm + bell
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X - 1, Y + 1, 6, 6); ctx.fillStyle = '#ffc93a'; ctx.fillRect(X, Y + 2, 4, 4); ctx.fillStyle = '#fff0a0'; ctx.fillRect(X, Y + 2, 2, 1);
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X + 4, Y + 6, 16, 3); ctx.fillStyle = '#8a4a12'; ctx.fillRect(X + 4, Y + 7, 15, 1);
      const a = this.swing ? Math.sin(this.swing * 0.3) * 0.5 * (this.power || 1) * Math.max(0, 1 - this.swing / 160) : Math.sin(this.level.t * 0.05) * 0.06;
      ctx.save(); ctx.translate(X + 17, Y + 9); ctx.rotate(a);
      A.draw(ctx, 'goalbell', 0, 0, {});
      ctx.restore();
      if (!this.rung && this.level.t % 40 < 20) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X + 12, Y + 14, 1, 2); }
    }
  }

  class Spring extends Ent {
    constructor(level, x, y) { super(level, x, y + 4, 16, 12); this.kind = 'spring'; this.platform = true; this.comp = 0; }
    update() {
      this.t++;
      const p = this.p;
      if (this.comp > 0) this.comp--;
      // Walked into from the side, Jamie steps up onto the spring and is launched (big with
      // JUMP held or buffered), so a runner is never dropped into the pit a spring guards.
      // A mid-air bump below the top just stops at the lip.
      if (p.ground !== this && p.state !== 'dead' && p.y + p.h > this.y + 2 && p.y < this.y + this.h && p.x + p.w > this.x + 2 && p.x < this.x + this.w - 2) {
        if (p.onGround || (p.vy >= 0 && p.y + p.h - this.y < 10)) { p.y = this.y - p.h; p.vy = 0; p.onGround = true; p.ground = this; }
        else {
          const left = p.x + p.w / 2 < this.cx;
          p.x = left ? this.x + 2 - p.w : this.x + this.w - 2;
          if (left ? p.vx > 0 : p.vx < 0) p.vx = 0;
        }
      }
      if (p.onGround && p.ground === this && this.comp === 0) {
        this.comp = 14;
        const big = J.input.held.jump || p.buffer > 0; p.buffer = 0;
        p.vy = big ? -10.6 : -8.6; p.onGround = false; p.jumpHeld = false; p.airJumps = 0;
        p.sqx = 0.7; p.sqy = 1.3; p.y -= 2;
        J.audio.play('spring'); this.level.dust(this.cx, this.y + 4, 4);
      }
    }
    draw(ctx, cx, cy) { const f = this.comp > 10 ? 'spring1' : this.comp > 4 ? 'spring2' : 'spring0'; A.draw(ctx, f, Math.round(this.cx - cx), Math.round(this.y + this.h - cy), {}); }
  }

  // Bouncy mushroom cap (forest): wide platform that springs you up
  class Bouncer extends Ent {
    constructor(level, x, y, wTiles = 3, col = 'red') { super(level, x - (wTiles - 1) * 8, y + 4, wTiles * 16, 8); this.platform = true; this.comp = 0; this.col = col; this.stemH = 0; }
    update() {
      this.t++;
      const p = this.p;
      if (this.comp > 0) this.comp--;
      if (p.onGround && p.ground === this) {
        p.vy = J.input.held.jump ? -9.6 : -7.2; p.onGround = false; p.jumpHeld = false; p.airJumps = 0; p.y -= 1;
        p.sqx = 0.75; p.sqy = 1.25; this.comp = 12; J.audio.play('spring');
      }
      if (!this.stemH) { let ty = Math.floor((this.y + 8) / TS); let n = 0; while (n < 12 && !SOLID.has(this.level.room.tileAt(Math.floor(this.cx / TS), ty + n))) n++; this.stemH = n * TS + 8; }
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy) + (this.comp > 6 ? 2 : 0);
      const pal = this.col === 'red' ? ['#2a1631', '#8e1230', '#e8343c', '#ff8a6a', '#fff6d8'] : ['#2a1631', '#24479c', '#3a8ee8', '#8ee0ff', '#e6fbff'];
      // stem
      const sx = Math.round(this.cx - cx) - 4;
      ctx.fillStyle = pal[0]; ctx.fillRect(sx - 1, Y + 6, 10, this.stemH);
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(sx, Y + 6, 8, this.stemH); ctx.fillStyle = '#c8b8a0'; ctx.fillRect(sx + 6, Y + 6, 2, this.stemH);
      ctx.fillStyle = '#fff6e0'; ctx.fillRect(sx + 1, Y + 6, 1, this.stemH);
      // cap
      const w = this.w;
      const sq = this.comp > 6 ? 1 : 0;
      ctx.fillStyle = pal[0]; ctx.fillRect(X + 2, Y - 3 + sq, w - 4, 1); ctx.fillRect(X, Y - 2 + sq, w, 10 - sq);
      ctx.fillStyle = pal[2]; ctx.fillRect(X + 1, Y - 2 + sq, w - 2, 8 - sq);
      ctx.fillStyle = pal[3]; ctx.fillRect(X + 3, Y - 2 + sq, w - 8, 2);
      ctx.fillStyle = pal[1]; ctx.fillRect(X + 1, Y + 4, w - 2, 2);
      ctx.fillStyle = pal[4];
      for (let k = 6; k < w - 6; k += 12) { ctx.fillRect(X + k, Y + sq, 4, 3); ctx.fillRect(X + k + 1, Y - 1 + sq, 2, 1); }
      ctx.fillStyle = pal[0]; ctx.fillRect(X + 1, Y + 6, w - 2, 1);
    }
  }

  class Fan extends Ent {
    constructor(level, x, y, hTiles = 7) { super(level, x, y + 8, 16, 8); this.kind = 'fan'; this.hT = hTiles; this.solid = true; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      const top = this.y - this.hT * TS;
      if (p.x + p.w > this.x - 2 && p.x < this.x + this.w + 2 && p.y + p.h > top && p.y + p.h <= this.y + 1) p.inUpdraft = this;
      if (this.onScreen() && L.t % 4 === 0) L.particles.add({ x: this.x + J.rr(1, 15), y: this.y - 2, vy: -3 - Math.random() * 1.5, life: this.hT * 4, color: '#ffffff', size: 1, fade: true });
    }
    draw(ctx, cx, cy) {
      const L = this.level;
      A.draw(ctx, L.t % 6 < 3 ? 'fan0' : 'fan1', Math.round(this.cx - cx), Math.round(this.y + this.h - cy), {});
      ctx.globalAlpha = 0.12; ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 3; k++) { const yy = ((L.t * 3 + k * 37) % (this.hT * TS)); ctx.fillRect(Math.round(this.x - cx + 2 + k * 5), Math.round(this.y - cy - yy), 1, 10); }
      ctx.globalAlpha = 1;
    }
  }

  // Geyser (beach): periodic water column that launches
  class Geyser extends Ent {
    constructor(level, x, y, hTiles = 6, period = 180, phase = 0) { super(level, x, y + 12, 16, 4); this.hT = hTiles; this.period = period; this.t = phase; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      const ph = this.t % this.period;
      this.active = ph > this.period - 80;
      this.warn = ph > this.period - 120 && !this.active;
      const top = this.y - this.hT * TS * (this.active ? Math.min(1, (ph - (this.period - 80)) / 10) : 0);
      this.top = top;
      if (this.active && p.x + p.w > this.x && p.x < this.x + this.w && p.y + p.h > top && p.y < this.y) { p.vy = Math.min(p.vy, -6.5); p.onGround = false; p.jumpHeld = false; }
      if (this.warn && L.t % 6 === 0) L.particles.add({ x: this.x + J.rr(3, 13), y: this.y, vy: -1.5, g: 0.1, life: 14, color: '#c8f0ff', size: 2 });
      if (this.active && this.onScreen() && L.t % 2 === 0) L.particles.add({ x: this.x + J.rr(0, 16), y: top + 4, vx: J.rr(-1, 1), vy: -1, g: 0.2, life: 18, color: J.pick(['#ffffff', '#c8f0ff', '#8ee0ff']), size: 2 });
      if (this.active && ph === this.period - 79 && this.onScreen()) J.audio.play('spring');
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy);
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X, Y - 2, 16, 6); ctx.fillStyle = '#7a8aa8'; ctx.fillRect(X + 1, Y - 1, 14, 4); ctx.fillStyle = '#1a2a4a'; ctx.fillRect(X + 4, Y - 1, 8, 2);
      if (!this.active) return;
      const top = Math.round(this.top - cy);
      ctx.fillStyle = '#2e7ad0'; ctx.fillRect(X + 2, top, 12, Y - top);
      ctx.fillStyle = '#8ee0ff'; ctx.fillRect(X + 4, top, 8, Y - top);
      ctx.fillStyle = '#ffffff';
      for (let yy = top; yy < Y; yy += 6) ctx.fillRect(X + 5 + ((yy + this.t) % 5), yy + (this.t % 6), 2, 3);
      ctx.fillStyle = '#e6fbff'; ctx.fillRect(X, top - 3, 16, 4); ctx.fillRect(X + 3, top - 5, 10, 2);
    }
  }

  class Door extends Ent {
    constructor(level, room, d) { super(level, d.x * TS, (d.y - 1) * TS, 16, 32); this.d = d; this.layer = 'back'; this.kind = 'door'; this.locked = false; }
    update() {
      this.t++;
      const p = this.p;
      this.near = playerAlive(p) && p.state === 'normal' && p.onGround && Math.abs(p.cx - this.cx) < 9 && Math.abs(p.bottom - (this.y + this.h)) < 4;
      if (this.near && J.input.pressed.up && this.d.to) this.level.useDoor(this);
      if (this.d.hidden) {
        // hidden doors shimmer into view only when Jamie is right beside them
        const dd = playerAlive(p) ? Math.hypot(p.cx - this.cx, p.bottom - (this.y + this.h)) : 999;
        this.reveal = J.clamp(1 - (dd - 20) / 36, 0, 1);
        if (this.reveal > 0 && this.reveal < 1 && this.t % 6 === 0) this.level.particles.add({ type: 'sprite', sprite: 'spark1', x: this.x + J.rr(2, 14), y: this.y + J.rr(2, 30), life: 16, fade: true });
      }
    }
    draw(ctx, cx, cy) {
      if (this.d.hidden) {
        if (!this.reveal) return;
        ctx.globalAlpha = this.reveal; this.spr(ctx, 'door', cx, cy); ctx.globalAlpha = 1;
      } else this.spr(ctx, 'door', cx, cy);
      if (this.near && this.d.to) { const k = Math.floor(this.level.t / 15) % 2; J.font.draw(ctx, '^', Math.round(this.cx - cx), Math.round(this.y - cy - 10 - k), { color: '#ffffff', outline: '#2a1631', align: 'center' }); }
    }
  }
  J.Door = Door;

  class SecretZone extends Ent {
    constructor(level, x, y) { super(level, x, y, 16, 16); this.alwaysAwake = true; }
    update() { if (J.overlap(this, this.p)) { this.dead = true; this.level.foundSecret('zone-' + this.room.name + '-' + this.x + '-' + this.y, this.cx, this.cy); } }
  }

  // Moving / falling platforms
  class Platform extends Ent {
    constructor(level, x, y, opts) {
      const wT = opts.w || 3;
      super(level, x, y, wT * TS, opts.style === 'cloud' ? 12 : 8);
      this.platform = true; this.opts = opts; this.ox = x; this.oy = y; this.mode = opts.mode; this.range = (opts.range || 3) * TS; this.speed = opts.speed || 0.02; this.phase = opts.phase || 0;
      this.style = opts.style || J.tiles.THEMES[level.def.theme].platform || 'log';
      // with no explicit style, a moving platform wears its theme's own ledge art (cached strip)
      const thK = level.room && level.room.theme || level.def.theme;
      if (!opts.style && this.style !== 'cloud' && J.tiles.THEMES[thK] && J.tiles.THEMES[thK].ledge && J.tiles.platformStrip) this.strip = J.tiles.platformStrip(thK, wT, 8);
      this.dx = 0; this.dy = 0; this.fallT = 0; this.alwaysAwake = true;
    }
    update() {
      this.t++;
      const p = this.p;
      const ox = this.x, oy = this.y;
      const ph = this.t * this.speed + this.phase;
      if (this.mode === 'h') this.x = this.ox + (Math.sin(ph) * 0.5 + 0.5) * this.range;
      else if (this.mode === 'v') this.y = this.oy - (Math.sin(ph) * 0.5 + 0.5) * this.range;
      else if (this.mode === 'c') { this.x = this.ox + Math.cos(ph) * this.range * 0.5; this.y = this.oy + Math.sin(ph) * this.range * 0.5; }
      else if (this.mode === 'fall') {
        if (p.onGround && p.ground === this && this.fallT === 0) this.fallT = 1;
        if (this.fallT > 0) { this.fallT++; if (this.fallT > 30) { this.vy = Math.min(this.vy + 0.2, 6); this.y += this.vy; } }
        if (this.y > this.level.room.pxH + 40) { this.y = this.oy; this.vy = 0; this.fallT = -240; }
        if (this.fallT < 0) { this.fallT++; if (this.fallT === 0) this.y = this.oy; }
      }
      this.dx = this.x - ox; this.dy = this.y - oy;
      // carry the player vertically
      if (p.ground === this && p.onGround) { p.y = this.y - p.h; }
    }
    draw(ctx, cx, cy) {
      if (this.fallT < 0) return;
      const X = Math.round(this.x - cx) + (this.fallT > 0 && this.fallT < 30 ? (this.t % 4 < 2 ? 1 : -1) : 0), Y = Math.round(this.y - cy);
      const w = this.w;
      if (this.strip) { ctx.drawImage(this.strip, X, Y); return; }
      if (this.style === 'cloud') {
        ctx.fillStyle = '#2a1631'; ctx.fillRect(X + 2, Y - 1, w - 4, this.h + 2); ctx.fillRect(X, Y + 2, w, this.h - 3);
        ctx.fillStyle = '#d6e6ff'; ctx.fillRect(X + 1, Y + 3, w - 2, this.h - 5); ctx.fillRect(X + 3, Y, w - 6, this.h);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(X + 3, Y, w - 8, 4); ctx.fillRect(X + 2, Y + 2, 4, 3);
        for (let k = 6; k < w - 4; k += 9) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X + k, Y - 2, 6, 3); ctx.fillStyle = '#2a1631'; ctx.fillRect(X + k, Y - 3, 6, 1); }
        ctx.fillStyle = '#a6b8e0'; ctx.fillRect(X + 3, Y + this.h - 3, w - 6, 2);
        return;
      }
      if (this.style === 'girder' || this.style === 'metal') {
        ctx.fillStyle = '#2a1631'; ctx.fillRect(X, Y, w, 8);
        ctx.fillStyle = '#c05a2a'; ctx.fillRect(X + 1, Y + 1, w - 2, 6); ctx.fillStyle = '#ff9a5a'; ctx.fillRect(X + 1, Y + 1, w - 2, 1); ctx.fillStyle = '#7a2a12'; ctx.fillRect(X + 1, Y + 6, w - 2, 1);
        for (let k = 3; k < w - 3; k += 8) { ctx.fillStyle = '#7a2a12'; ctx.fillRect(X + k, Y + 3, 2, 2); }
        return;
      }
      if (this.style === 'stone' || this.style === 'castle') {
        ctx.fillStyle = '#2a1631'; ctx.fillRect(X, Y, w, 8);
        ctx.fillStyle = '#8a8aa8'; ctx.fillRect(X + 1, Y + 1, w - 2, 6); ctx.fillStyle = '#c8c8e0'; ctx.fillRect(X + 1, Y + 1, w - 2, 1); ctx.fillStyle = '#5a5a78'; ctx.fillRect(X + 1, Y + 6, w - 2, 1);
        for (let k = 16; k < w; k += 16) { ctx.fillStyle = '#2a1631'; ctx.fillRect(X + k, Y + 1, 1, 6); }
        return;
      }
      // log / default
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X, Y, w, 8);
      ctx.fillStyle = '#9a6a44'; ctx.fillRect(X + 1, Y + 1, w - 2, 6); ctx.fillStyle = '#c8955a'; ctx.fillRect(X + 1, Y + 1, w - 2, 2); ctx.fillStyle = '#5e3a24'; ctx.fillRect(X + 1, Y + 6, w - 2, 1);
      for (let k = 5; k < w - 4; k += 11) { ctx.fillStyle = '#5e3a24'; ctx.fillRect(X + k, Y + 3, 5, 1); }
      ctx.fillStyle = '#e8c08a'; ctx.fillRect(X + 1, Y + 2, 2, 3); ctx.fillRect(X + w - 3, Y + 2, 2, 3);
    }
  }

  class VineGrow extends Ent {
    constructor(level, tx, ty) { super(level, tx * TS, ty * TS, 16, 16); this.tx = tx; this.ty0 = ty; this.len = 0; this.layer = 'back'; this.alwaysAwake = true; this.max = 0; const room = level.room; let n = 0; while (ty - n >= 0 && !SOLID.has(room.tileAt(tx, ty - n)) && n < 14) n++; this.max = n; }
    update() {
      this.t++;
      if (this.len < this.max && this.t % 4 === 0) { this.level.room.setTile(this.tx, this.ty0 - this.len, T.VINE); this.len++; }
    }
    draw(ctx, cx, cy) {
      const X = this.tx * TS - cx;
      for (let i = 0; i < this.len; i++) {
        const Y = (this.ty0 - i) * TS - cy;
        ctx.fillStyle = '#1d6a3a'; ctx.fillRect(X + 7, Y, 3, 16);
        ctx.fillStyle = '#4cb43a'; ctx.fillRect(X + 7, Y, 2, 16);
        const s = i % 2 ? 1 : -1;
        ctx.fillStyle = '#1d6a3a'; ctx.fillRect(X + 8 + s * 5 - 2, Y + 4, 5, 4);
        ctx.fillStyle = '#b8f06a'; ctx.fillRect(X + 8 + s * 5 - 1, Y + 5, 3, 2);
      }
      if (this.len) { const Y = (this.ty0 - this.len + 1) * TS - cy; ctx.fillStyle = '#ff9ad8'; ctx.fillRect(X + 6, Y - 2, 5, 4); ctx.fillStyle = '#fff0a0'; ctx.fillRect(X + 8, Y - 1, 1, 1); }
    }
  }
  J.VineGrow = VineGrow;

  // Decorative waterfall: 'waterfall:hTiles:wTiles:liquid' falls from the marked tile downward.
  // Purely visual (drawn behind the terrain); mist and droplets where it lands.
  class Waterfall extends Ent {
    constructor(level, x, y, hT = 6, wT = 2, liq) { super(level, x, y, wT * TS, hT * TS); this.kind = 'waterfall'; this.layer = 'back'; this.noShadow = true; this.liq = liq; }
    update() {
      this.t++;
      if (this.t % 3 || !this.onScreen(24)) return;
      const pal = J.LIQ[this.liq] || J.LIQ[J.liquidOf(this.room)], pp = this.level.particles, by = this.y + this.h;
      pp.add({ type: 'smoke', x: this.x + J.rr(0, this.w), y: by - 2, vx: J.rr(-0.6, 0.6), vy: J.rr(-0.7, -0.2), life: 22, size: 3, color: this.t % 2 ? '#ffffff' : pal[3] });
      if (this.t % 6 === 0) pp.add({ type: 'spark', x: this.x + J.rr(0, this.w), y: by - 3, vx: J.rr(-1.4, 1.4), vy: J.rr(-2.6, -1.2), g: 0.2, life: 22, len: 1.5, color: pal[3] });
    }
    draw(ctx, cx, cy) {
      const pal = J.LIQ[this.liq] || J.LIQ[J.liquidOf(this.room)];
      const X = Math.round(this.x - cx), w = this.w, t = this.level.t;
      const y0 = Math.max(0, Math.round(this.y - cy)), y1 = Math.min(J.view.h, Math.round(this.y + this.h - cy));
      if (y1 <= y0 || X > J.view.w || X + w < 0) return;
      const Y = Math.round(this.y - cy);
      // a rounded sheet: lit band on the left, body, shadowed right side, dark rims
      const H = y1 - y0, lit = Math.max(2, w >> 3);
      ctx.fillStyle = pal[1]; ctx.fillRect(X, y0, w, H);
      ctx.fillStyle = pal[2]; ctx.fillRect(X + 2, y0, lit, H);
      ctx.fillStyle = pal[0]; ctx.fillRect(X + w - 1 - lit, y0, lit, H); ctx.fillRect(X, y0, 1, H); ctx.fillRect(X + w - 1, y0, 1, H);
      for (let yy = y0 + ((y0 + (t >> 1)) & 1); yy < y1; yy += 2) ctx.fillRect(X + w - 2 - lit, yy, 1, 1); // dithered step into the shadow
      // falling streaks: each 2-px column carries three dashes at its own speed (the bright ones on the lit side)
      for (let k = 1; k < w - 1; k += 2) {
        const h1 = J.hash(k, 3, this.x | 0), sp = 3 + h1 * 2.5, span = this.h + 24, litSide = k < w * 0.45;
        for (let j = 0; j < 3; j++) {
          const len = 5 + ((h1 * 97 + j * 5) % 12 | 0), yy = Y + ((t * sp + h1 * span + j * span * 0.37) % span) - 20;
          const a = Math.max(y0, Math.round(yy)), b = Math.min(y1, Math.round(yy) + len);
          if (b <= a) continue;
          ctx.fillStyle = litSide ? ((k + j) % 3 === 0 ? '#ffffff' : pal[3]) : (k + j) % 3 === 0 ? pal[3] : pal[2];
          ctx.fillRect(X + k, a, (k + j) % 4 === 0 ? 2 : 1, b - a);
        }
      }
      if (Y >= 0) { // the lip: water curling over the edge in a bright, bobbing foam band
        ctx.fillStyle = pal[2]; ctx.fillRect(X, Y, w, 3);
        ctx.fillStyle = pal[3]; for (let k = 0; k < w; k += 2) ctx.fillRect(X + k, Y + ((t >> 2) + k & 2 ? 0 : 1), 2, 2);
        ctx.fillStyle = '#ffffff'; for (let k = 1; k < w; k += 6) ctx.fillRect(X + k + ((t >> 3) & 1), Y, 2, 1);
      }
      // churn at the foot
      const by = Math.round(this.y + this.h - cy);
      if (by > 0 && by <= J.view.h + 4) { ctx.fillStyle = '#ffffff'; for (let k = -2; k < w + 2; k += 3) { const r = 1 + ((k + (t >> 2)) & 1); ctx.fillRect(X + k, by - 2 - r - ((t >> 3) + k & 1), 3, r + 1); } ctx.fillStyle = pal[3]; ctx.fillRect(X - 3, by - 1, w + 6, 1); }
    }
  }

  // Decorative light sources (torches, crystals, lamps)
  class Light extends Ent {
    constructor(level, x, y, kind) { super(level, x + 4, y + 2, 8, 12); this.kindL = kind; this.light = kind === 'torch' ? 56 : 44; this.lightColor = kind === 'torch' ? '#ff9a3a' : '#5ac8ff'; this.layer = 'back'; this.alwaysAwake = true; }
    update() { this.t++; if (this.kindL === 'torch' && this.t % 5 === 0 && this.onScreen()) this.level.particles.add({ type: 'ember', x: this.cx + J.rr(-1, 1), y: this.y, vy: -0.6, life: 22, glow: false }); else if (this.kindL !== 'torch' && this.t % 40 === 0 && this.onScreen()) this.level.particles.add({ type: 'star', x: this.cx + J.rr(-5, 5), y: this.y + J.rr(0, 10), life: 14, color: '#c8f4ff', fade: true }); }
    draw(ctx, cx, cy) {
      if (this.kindL === 'torch') this.spr(ctx, 'torch' + Math.floor(this.level.t / 5) % 3, cx, cy, { oy: 2 });
      else this.spr(ctx, 'crystal' + (Math.sin(this.level.t * 0.05 + this.x) > 0 ? 1 : 0), cx, cy, { oy: 1 });
    }
  }

  // ======================= PROJECTILES =======================
  class Proj extends Ent {
    constructor(level, x, y, w, h) { super(level, x - w / 2, y - h / 2, w, h); this.projectile = true; }
    hitEnemies(kind, once = true) {
      for (const e of this.level.entities) {
        if (!e.enemy || e.dead || e.dying || !J.overlap(this, e)) continue;
        const r = e.hit(kind, this);
        if (once && r !== 'pass') { this.pop(); return true; }
      }
      return false;
    }
    pop() { this.dead = true; }
    hurtPlayer() { const p = this.p; if (playerAlive(p) && J.overlap(this, p)) { if (p.invincible > 0 || p.mega > 0) { this.pop(); return; } p.hurt(this); } }
  }

  class Fireball extends Proj {
    constructor(level, x, y, dir) { super(level, x, y, 8, 8); this.kind = 'flame'; this.owner = level.player; this.vx = dir * 4.2; this.vy = 1.5; this.light = 30; this.lightColor = '#ff8a2a'; this.bounces = 0; }
    update() {
      this.t++;
      const L = this.level;
      this.vy = Math.min(this.vy + 0.36, 5);
      J.phys.moveX(this, L.room, L);
      if (this.hitWall) { this.pop(); return; }
      J.phys.moveY(this, L.room, L);
      if (this.onGround) { this.vy = -3.2; this.bounces++; if (this.bounces > 6) { this.pop(); return; } }
      if (!this.onScreen(16) || this.y > L.room.pxH) { this.dead = true; return; }
      for (const e of L.entities) if (e.kind === 'icecube' && !e.dead && J.overlap(this, e)) { e.melt(); this.pop(); return; }
      if (this.hitEnemies('fire')) return;
      if (this.t % 3 === 0) L.particles.add({ x: this.cx, y: this.cy, vy: -0.4, life: 12, color: J.pick(['#ffd060', '#ff8a2a']), size: 2, fade: true, shrink: true, glow: true });
    }
    pop() { this.dead = true; const pp = this.level.particles; pp.burst(this.cx, this.cy, 6, { type: 'spark', color: ['#ffd060', '#ff8a2a', '#ffffff'], speed: 2.2, life: 14, len: 2, fade: true, drag: 0.9 }); pp.add({ type: 'pow', x: this.cx, y: this.cy, size: 2, color: '#ffb040' }); pp.add({ type: 'smoke', x: this.cx, y: this.cy, vy: -0.4, life: 16, size: 2.5, color: '#5a4a58' }); J.audio.play('thud'); }
    draw(ctx, cx, cy) { this.spr(ctx, Math.floor(this.t / 3) % 2 ? 'fireball0' : 'fireball1', cx, cy); }
  }
  J.Fireball = Fireball;

  class IceShard extends Proj {
    constructor(level, x, y, dir) { super(level, x, y, 10, 6); this.kind = 'frost'; this.owner = level.player; this.vx = dir * 4.6; this.dir = dir; }
    update() {
      this.t++;
      const L = this.level;
      J.phys.moveX(this, L.room, L);
      if (this.hitWall || this.t > 50 || !this.onScreen(8)) { this.pop(); return; }
      if (this.hitEnemies('ice')) return;
      if (this.t % 2 === 0) L.particles.add({ x: this.cx - this.dir * 4, y: this.cy + J.rr(-2, 2), life: 14, color: J.pick(['#ffffff', '#9fe2f6']), size: 1, fade: true });
    }
    pop() { this.dead = true; this.level.particles.burst(this.cx, this.cy, 5, { type: 'shard', color: ['#ffffff', '#9fe2f6'], color2: '#5aa8d8', speed: 1.8, life: 18, size: 2, g: 0.15, fade: true }); this.level.particles.add({ type: 'star', x: this.cx, y: this.cy, life: 10, color: '#e6fbff', size: 2 }); }
    draw(ctx, cx, cy) { this.spr(ctx, 'iceshard', cx, cy, { flip: this.dir < 0 }); }
  }
  J.IceShard = IceShard;

  class Yoyo extends Proj {
    constructor(level, p) { super(level, p.cx, p.y + 9, 6, 6); this.kind = 'yoyo'; this.owner = p; this.dir = p.facing; this.out = true; this.dist = 0; this.hitSet = new Set(); }
    update() {
      this.t++;
      const L = this.level, p = this.owner;
      const hx = p.cx + this.dir * 4, hy = p.y + 9;
      if (this.out) { this.dist += 5; if (this.dist >= 80) this.out = false; }
      else { this.dist -= 6; if (this.dist <= 0) { this.dead = true; return; } }
      this.x = hx + this.dir * this.dist - 3; this.y = hy - 3;
      // tiles: bump lucky blocks and stop at walls
      const tx = Math.floor(this.cx / TS), ty = Math.floor(this.cy / TS);
      const t = L.room.tileAt(tx, ty);
      if (this.out && SOLID.has(t)) { if (t === T.LUCKY || t === T.LUCKYITEM || t === T.COINBRICK) L.bumpTile(tx, ty, p); this.out = false; J.audio.play('bump'); }
      for (const e of L.entities) {
        if (e.dead || this.hitSet.has(e) || !J.overlap(this, e)) continue;
        if (e.kind === 'coin') { e.collect(); continue; }
        if (e.kind === 'item' && !e.emerge) { e.pulled = true; continue; }
        if (e.enemy && !e.dying) { this.hitSet.add(e); e.hit('yoyo', this); this.out = false; }
      }
    }
    draw(ctx, cx, cy) {
      const p = this.owner;
      const hx = Math.round(p.cx + this.dir * 4 - cx), hy = Math.round(p.y + 9 - cy);
      ctx.fillStyle = '#fff6d8';
      const n = Math.abs(this.dist);
      for (let k = 0; k < n; k += 2) ctx.fillRect(hx + this.dir * k, hy, 1, 1);
      A.draw(ctx, 'yoyo', Math.round(this.cx - cx), Math.round(this.y + this.h - cy), {});
    }
  }
  J.Yoyo = Yoyo;

  // Generic enemy projectile (arcing or straight)
  class EShot extends Proj {
    constructor(level, x, y, vx, vy, o = {}) { super(level, x, y, o.w || 8, o.h || 8); this.vx = vx; this.vy = vy; this.g = o.g ?? 0; this.sprite = o.sprite || 'rock'; this.frames = o.frames; this.stompable = !!o.stompable; this.ghost = !!o.ghost; this.life = o.life || 400; this.flip = vx < 0; this.light = o.light || 0; this.spin = o.spin; this.fireproof = true; this.trail = o.trail; this.enemyShot = true; }
    update() {
      this.t++;
      const L = this.level;
      this.vy += this.g;
      if (this.ghost) { this.x += this.vx; this.y += this.vy; }
      else {
        J.phys.moveX(this, L.room); if (this.hitWall) { this.pop(); return; }
        J.phys.moveY(this, L.room); if (this.onGround || this.hitCeil) { this.pop(); return; }
      }
      if (this.t > this.life || this.y > L.room.pxH + 20) { this.dead = true; return; }
      const p = this.p;
      if (playerAlive(p) && J.overlap(this, p)) {
        if (this.stompable && p.vy > 0 && p.prevBottom <= this.y + 4) { this.dead = true; stompBounce(p, L, this.cx, this.y); return; }
        if (p.invincible > 0 || p.mega > 0) { this.pop(); return; }
        p.hurt(this);
      }
      if (this.trail && this.t % 3 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 14, color: J.pick(this.trail), size: 2, fade: true, shrink: true });
    }
    pop() { this.dead = true; this.level.particles.burst(this.cx, this.cy, 5, { color: this.trail || ['#c8b8a8', '#8a7a6a'], speed: 1.4, life: 14, size: 2, fade: true }); }
    draw(ctx, cx, cy) {
      const name = this.frames ? this.frames[Math.floor(this.t / 4) % this.frames.length] : this.sprite;
      if (this.spin) { const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy); ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.floor(this.t / 3) * Math.PI / 2); const d = A.defs[name]; A.draw(ctx, name, 0, d ? Math.round(d.h / 2) : 0, {}); ctx.restore(); return; }
      this.spr(ctx, name, cx, cy, { flip: this.flip });
    }
  }
  J.EShot = EShot;

  class Bolt extends Ent {
    constructor(level, x, y) { super(level, x - 4, y, 8, 0); this.alwaysAwake = true; this.light = 60; let ty = Math.floor(y / TS); let n = 0; while (n < 20 && !SOLID.has(level.room.tileAt(Math.floor(x / TS), ty + n))) n++; this.h = n * TS - (y % TS); J.audio.play('cannon'); level.shake(2, 8); }
    update() { this.t++; if (this.t > 14) this.dead = true; const p = this.p; if (this.t > 2 && playerAlive(p) && J.overlap(this, p)) p.hurt(this); }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.y - cy);
      let x = X;
      for (let yy = 0; yy < this.h; yy += 6) { const nx = X + Math.round(J.hash(yy, this.t >> 1, 3) * 8 - 4); ctx.fillStyle = '#fff6a0'; ctx.fillRect(Math.min(x, nx) - 1, Y + yy, Math.abs(nx - x) + 3, 7); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.min(x, nx), Y + yy + 1, Math.abs(nx - x) + 1, 5); x = nx; }
      if (this.t < 4) { ctx.fillStyle = 'rgba(255,255,220,0.25)'; ctx.fillRect(0, 0, J.view.w, J.view.h); }
    }
  }

  class Shockwave extends Ent {
    constructor(level, x, y, dir) { super(level, x - 8, y - 10, 16, 10); this.dir = dir; this.vx = dir * 2.6; this.alwaysAwake = true; this.light = 30; }
    update() {
      this.t++; const L = this.level;
      this.x += this.vx;
      const tx = Math.floor((this.cx + this.dir * 8) / TS), ty = Math.floor((this.y + this.h + 2) / TS);
      if (SOLID.has(L.room.tileAt(tx, Math.floor(this.cy / TS))) || !SOLID.has(L.room.tileAt(tx, ty)) || this.t > 200) { this.dead = true; return; }
      const p = this.p; if (playerAlive(p) && J.overlap(this, p)) p.hurt(this);
      if (this.t % 3 === 0) L.particles.add({ x: this.cx, y: this.y + this.h, vy: -1, vx: -this.dir * 0.5, life: 16, color: J.pick(['#ffd060', '#ff7a1e']), size: 2, fade: true });
    }
    draw(ctx, cx, cy) { const n = A.defs.e_shock1 ? (Math.floor(this.t / 4) % 2 ? 'e_shock1' : 'e_shock2') : null; if (n) this.spr(ctx, n, cx, cy, { flip: this.dir < 0 }); else { ctx.fillStyle = '#ff7a1e'; ctx.fillRect(Math.round(this.x - cx), Math.round(this.y - cy), 16, 10); } }
  }
  J.Shockwave = Shockwave;

  // ======================= ICE CUBE (frozen enemy) =======================
  class IceCube extends Ent {
    constructor(level, enemy) {
      const w = Math.max(16, Math.ceil(enemy.w / 8) * 8 + 4), h = Math.max(16, Math.ceil(enemy.h / 8) * 8 + 2);
      super(level, enemy.cx - w / 2, enemy.y + enemy.h - h, w, h);
      this.kind = 'icecube'; this.solid = true; this.enemy = null; this.frozen = enemy; this.life = 420; this.alwaysAwake = true;
      this.fname = enemy.frameName ? enemy.frameName() : null; this.fflip = enemy.dir < 0;
    }
    update() {
      this.t++;
      const L = this.level;
      this.vy = Math.min(this.vy + 0.35, 6);
      J.phys.moveY(this, L.room);
      if (this.y > L.room.pxH) { this.dead = true; return; }
      const tile = L.room.tileAt(Math.floor(this.cx / TS), Math.floor((this.y + this.h - 2) / TS));
      if (tile === T.LIQUIDTOP || tile === T.LIQUID) { this.melt(); return; }
      if (this.t > this.life) {
        this.dead = true;
        const e = this.frozen; e.dead = false; e.frozenT = 0; e.x = this.cx - e.w / 2; e.y = this.y + this.h - e.h; e.vy = 0; e.awake = true; e.flash = 10;
        L.add(e); J.audio.play('thaw');
        L.particles.burst(this.cx, this.cy, 10, { type: 'shard', color: ['#ffffff', '#9fe2f6', '#e6fbff'], color2: '#5aa8d8', speed: 2.6, life: 30, size: 3, fade: true });
        L.particles.add({ type: 'pow', x: this.cx, y: this.cy, size: 3, color: '#9fe2f6' });
      }
      if (this.t % 30 === 0 && this.onScreen()) L.particles.add({ type: 'star', x: this.x + J.rr(2, this.w - 2), y: this.y + J.rr(2, this.h - 2), life: 12, color: '#ffffff', size: 1 });
    }
    melt() { this.dead = true; this.level.particles.burst(this.cx, this.cy, 8, { type: 'shard', color: ['#ffffff', '#9fe2f6'], color2: '#5aa8d8', speed: 2.4, life: 26, size: 3, fade: true }); this.level.particles.burst(this.cx, this.cy, 5, { type: 'smoke', color: ['#ffffff', '#d8f4ff'], speed: 1, angle: -Math.PI / 2, spread: 2, life: 26, size: 3, g: -0.02 }); J.audio.play('thaw'); this.level.popScore(this.cx, this.y, 200); }
    draw(ctx, cx, cy) {
      const X = Math.round(this.x - cx) + (this.life - this.t < 60 && this.t % 4 < 2 ? 1 : 0), Y = Math.round(this.y - cy);
      if (this.fname) { ctx.save(); ctx.globalAlpha = 0.85; A.draw(ctx, this.fname, X + this.w / 2, Y + this.h - 1, { flip: this.fflip }); ctx.restore(); }
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#9fe2f6'; ctx.fillRect(X + 1, Y + 1, this.w - 2, this.h - 2); ctx.globalAlpha = 1;
      ctx.fillStyle = '#2a6aa0'; ctx.fillRect(X, Y + 1, 1, this.h - 2); ctx.fillRect(X + this.w - 1, Y + 1, 1, this.h - 2); ctx.fillRect(X + 1, Y, this.w - 2, 1); ctx.fillRect(X + 1, Y + this.h - 1, this.w - 2, 1);
      ctx.fillStyle = '#e6fbff'; ctx.fillRect(X + 1, Y + 1, this.w - 2, 2); ctx.fillRect(X + 1, Y + 1, 2, this.h - 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X + 3, Y + 4, 2, 4); ctx.fillRect(X + this.w - 5, Y + 3, 1, 1);
      ctx.fillStyle = '#5aa8d8'; ctx.fillRect(X + 2, Y + this.h - 3, this.w - 4, 1);
    }
  }

  // ======================= ENEMIES =======================
  function stompBounce(p, L, x, y) {
    const held = J.input.held.jump;
    p.vy = held ? -J.PHYS.STOMP_HELD : -J.PHYS.STOMP; p.jumpHeld = held; p.onGround = false; p.airJumps = 0; p.canDash = true;
    p.stompGrace = held ? 0 : 10;
    p.poundT = 0;
    p.stompChain = (p.stompChain || 0) + 1;
    const table = [100, 200, 400, 800, 1000, 2000, 4000, 8000];
    if (p.stompChain > table.length) { J.session.lives++; J.audio.play('oneup'); L.popText(x, y - 8, '1UP', '#9be466'); }
    else L.popScore(x, y - 4, table[p.stompChain - 1]);
    L.hitstop(3);
    L.particles.add({ type: 'ring', x, y, r0: 2, r1: 12, life: 10, color: '#ffffff' });
    L.particles.add({ type: 'pow', x, y: y + 1, size: 3, color: '#ffe27a' });
    L.particles.burst(x, y, 2 + Math.min(4, p.stompChain), { type: 'star', color: ['#ffffff', '#ffe27a'], speed: 2.4, speedMin: 1.2, angle: -Math.PI / 2, spread: 2.6, life: 20, size: p.stompChain > 2 ? 2 : 1, fade: true, drag: 0.92 });
    L.cam.punch(0, 2);
  }
  J.stompBounce = stompBounce;

  class Enemy extends Ent {
    constructor(level, x, y, cfg) {
      const w = cfg.w || 14, h = cfg.h || 12;
      super(level, x + 8 - w / 2, y + 16 - h, w, h);
      this.enemy = true; this.kindE = cfg.kind;
      Object.assign(this, { frames: ['bug1'], animRate: 10, speed: 0.5, stompable: true, spiky: false, hp: 1, fireproof: false, iceproof: false, yoyoproof: false, score: 100, gravity: true, edgeTurn: false, flat: null, harmful: true }, cfg);
      // art files may add more frames than a class lists: ['e_tot1','e_tot2'] picks up e_tot3, e_tot4... if drawn
      { const last = this.frames[this.frames.length - 1], m = /^(.*?)(\d+)$/.exec(last || ''); if (m && this.frames.length === +m[2]) for (let k = +m[2] + 1; A.defs[m[1] + k]; k++) this.frames.push(m[1] + k); }
      this.dir = cfg.dir || -1;
      this.flash = 0; this.stunT = 0; this.dying = false; this.flatT = 0;
      this.sqx = 1; this.sqy = 1; this.airT = 0; this.spawnT = 0;
    }
    // squash & stretch: set the scale, it eases back to 1 by itself (draw via drawFrame)
    squash(sx, sy) { this.sqx = sx; this.sqy = sy; }
    // opt-in entrance: enemy.spawnIn() -> a puff, then it grows in over n frames (harmless meanwhile)
    spawnIn(n = 16) { this.spawnT = n; this.spawnDur = n; J.fx.poof(this.level, this.cx, this.cy, J.clamp(Math.max(this.w, this.h) / 18, 0.6, 2)); return this; }
    frameName() { return this.frames[Math.floor(this.t / this.animRate) % this.frames.length]; }
    update() {
      this.t++;
      if (this.flash > 0) this.flash--;
      if (this.sqx !== 1 || this.sqy !== 1) { this.sqx += (1 - this.sqx) * 0.28; this.sqy += (1 - this.sqy) * 0.28; if (Math.abs(1 - this.sqx) < 0.04 && Math.abs(1 - this.sqy) < 0.04) { this.sqx = 1; this.sqy = 1; } }
      if (this.flatT > 0) {
        this.flatT++;
        if (this.flatT > 30) { this.dead = true; const pp = this.level.particles; pp.add({ type: 'smoke', x: this.cx - 3, y: this.y + this.h - 2, vx: -0.5, vy: -0.4, life: 14, size: 2, color: '#fff6e0' }); pp.add({ type: 'smoke', x: this.cx + 3, y: this.y + this.h - 2, vx: 0.5, vy: -0.5, life: 16, size: 2, color: '#e8dcc8' }); }
        return;
      }
      if (this.dying) {
        if (this.dieFx === 'poof') { // held for a beat as a white flash, then gone in a puff
          if (this.t - this.dieT >= 6) { this.dead = true; J.fx.poof(this.level, this.cx, this.cy, J.clamp(Math.max(this.w, this.h) / 18, 0.6, 2.2), this.poofColor); }
          return;
        }
        this.vy += 0.3; this.y += this.vy; this.x += this.vx;
        if (this.y > this.level.room.pxH + 40 || this.t - this.dieT > 120) this.dead = true;
        return;
      }
      if (this.spawnT > 0) { this.spawnT--; this.fall(); return; }
      if (this.stunT > 0) { this.stunT--; this.fall(); this.contact(); return; }
      const wasG = this.onGround, pd = this.dir;
      this.think();
      if (this.dead || this.dying) return;
      // presentation only: a squash on landing, a stretch on take-off, a lean into each turn
      if (this.gravity && !this.noSquash) {
        if (this.onGround) {
          if (!wasG && this.airT > 7) { this.sqx = 1.25; this.sqy = 0.75; if (this.airT > 14 && this.onScreen()) J.fx.dustLand(this.level, this.cx, this.y + this.h, this.w); }
          else if (this.dir !== pd && this.sqx === 1) { this.sqx = 0.84; this.sqy = 1.1; }
          this.airT = 0;
        } else { if (wasG && this.vy < -1.5) { this.sqx = 0.8; this.sqy = 1.22; } this.airT++; }
      }
      this.contact();
    }
    think() { this.walk(); }
    fall() { if (!this.gravity) return; this.vy = Math.min(this.vy + 0.32, 6); J.phys.moveY(this, this.level.room, this.level); }
    walk() {
      const L = this.level;
      this.vx = this.dir * this.speed;
      J.phys.moveX(this, L.room, L);
      if (this.hitWall) this.dir *= -1;
      this.fall();
      if (this.edgeTurn && this.onGround) {
        const fx = this.dir > 0 ? this.x + this.w + 1 : this.x - 1;
        if (!J.phys.groundAhead(L.room, fx, this.y + this.h + 2)) this.dir *= -1;
      }
      // bump into other enemies
      if (this.onGround) for (const e of L.entities) if (e !== this && e.enemy && e.walker && !e.dead && !e.dying && J.overlap(this, e) && J.sign(e.cx - this.cx) === this.dir) { this.dir *= -1; break; }
      // avoid liquids/sand
      const ft = L.room.tileAt(Math.floor((this.dir > 0 ? this.x + this.w + 2 : this.x - 2) / TS), Math.floor((this.y + this.h + 2) / TS));
      if (this.onGround && (ft === T.LIQUIDTOP || ft === T.SAND)) this.dir *= -1;
    }
    facePlayer() { this.dir = this.p.cx < this.cx ? -1 : 1; }
    // player contact: stomp / damage
    contact() {
      const p = this.p, L = this.level;
      if (!playerAlive(p) || !J.overlap(this, p) || this.frozenT) return;
      if (p.invincible > 0 || p.mega > 0) { this.hit('star', p); return; }
      if (p.dashT > 0 && this.stompable && !this.spiky) { this.hit('dash', p); p.iframes = Math.max(p.iframes, 8); return; }
      const falling = p.vy > 0 || p.poundT > 0;
      const above = p.prevBottom <= this.y + Math.max(6, this.h * 0.45) + Math.max(0, p.vy - 3);
      if (falling && above) {
        if (this.stompable && (!this.spiky || p.has('hardhat') || p.has('pogo'))) { const pound = p.poundT > 0; stompBounce(p, L, this.cx, this.y); if (pound) p.vy = -3; this.hit(pound ? 'pound' : 'stomp', p); return; }
        if (this.spiky && (p.has('hardhat') || p.has('pogo'))) { stompBounce(p, L, this.cx, this.y); J.audio.play('bump'); return; }
      }
      if (this.harmful) p.hurt(this);
    }
    // returns 'pass' to let a projectile continue
    hit(kind, src) {
      const L = this.level;
      if (this.dying || this.dead) return 'pass';
      if (kind === 'fire' && this.fireproof) { L.particles.burst(this.cx, this.cy, 4, { color: ['#ffffff', '#ffd060'], speed: 1, life: 10, size: 1 }); return 'block'; }
      if (kind === 'ice' && this.iceproof) return 'block';
      if (kind === 'yoyo' && this.yoyoproof) return 'block';
      if (kind === 'ice') { this.freeze(); return 'hit'; }
      if (this.shieldFront && (kind === 'fire' || kind === 'yoyo') && src && J.sign(src.cx - this.cx) === this.dir) { J.audio.play('bump'); L.particles.burst(this.cx + this.dir * 6, this.cy, 4, { color: ['#ffffff', '#ffd060'], speed: 1.5, life: 10, size: 1 }); return 'block'; }
      if (kind === 'stomp' || kind === 'pound') {
        this.hp--;
        if (this.hp > 0) { this.flash = 12; this.sqx = 1.3; this.sqy = 0.7; J.audio.play('stomp'); this.onHurt && this.onHurt(kind); return 'hit'; }
        J.audio.play('stomp');
        if (this.flat) { this.flatT = 1; this.harmful = false; L.dust(this.cx, this.y + this.h, 4); J.fx.dustLand(L, this.cx, this.y + this.h, this.w + 4); this.onDie && this.onDie(kind); return 'hit'; }
        this.kill(kind); return 'hit';
      }
      if (kind === 'bump' || kind === 'star' || kind === 'mega' || kind === 'shell' || kind === 'dash' || kind === 'pound') { this.kill(kind); return 'hit'; }
      // fire / yoyo
      this.hp -= kind === 'fire' ? 1 : 1;
      if (this.hp > 0) { this.flash = 10; this.sqx = 0.85; this.sqy = 1.15; J.fx.hitSpark(L, src ? (src.cx + this.cx) / 2 : this.cx, src ? (src.cy + this.cy) / 2 : this.cy, kind === 'fire' ? '#ffb040' : '#ffe27a', 0.5); L.hitstop(2); J.audio.play('kick'); this.onHurt && this.onHurt(kind); return 'hit'; }
      this.kill(kind); return 'hit';
    }
    // Defeat: a white flash and a beat of hit-stop, then either a 'poof' (stomped or burnt: the
    // foe pops into a smoke puff with stars) or a 'spin' (knocked away: it tumbles off screen in
    // quarter turns). Set this.deathStyle = 'poof' | 'spin' to force one; this.poofColor tints the puff.
    kill(kind) {
      const L = this.level;
      const fling = kind === 'star' || kind === 'shell' || kind === 'dash' || kind === 'mega';
      const away = J.sign(this.cx - L.player.cx) || 1;
      this.dying = true; this.dieT = this.t; this.dieKind = kind;
      this.dieFx = this.deathStyle || (kind === 'stomp' || kind === 'pound' || kind === 'fire' ? 'poof' : 'spin');
      this.dieDir = away;
      this.vy = fling ? -4.8 : -4.2; this.vx = fling ? away * 2.2 : kind === 'yoyo' ? away * 0.9 : 0;
      J.audio.play(kind === 'star' || kind === 'shell' ? 'kick' : 'kick');
      // a multi-kill (bolt, bomb, hammer) pops several scores at once: Level.popWord stacks them.
      // A thunder kill's pop starts clear of the bolt's strike flare (drawn where the bolt met the foe)
      L.popScore(this.cx, kind === 'thunder' ? this.y - 16 : this.y, kind === 'stomp' ? 0 : this.score * 2);
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 2, r1: 14, life: 10, color: '#ffffff' });
      if (kind === 'fire') { L.particles.burst(this.cx, this.cy, 6, { type: 'ember', speed: 2, speedMin: 0.6, life: 36, size: 2, g: -0.01, drag: 0.94 }); if (!this.poofColor) this.poofColor = ['#5a4a58', '#3a2c3c', '#ffb040']; }
      else if (kind !== 'stomp') J.fx.hitSpark(L, this.cx, this.cy, '#ffe27a', fling ? 1 : 0.6);
      if (kind !== 'star' && kind !== 'mega' && kind !== 'stomp' && kind !== 'pound') L.hitstop(3); // (stomps bring their own; star runs must not stutter)
      if (fling) L.cam.addTrauma(0.12);
      this.onDie && this.onDie(kind);
    }
    freeze() {
      const L = this.level;
      this.dead = true; this.frozenT = 1;
      L.add(new IceCube(L, this)); J.audio.play('freeze');
    }
    stun(n) { if (this.gravity && this.onGround) { this.stunT = n; this.vy = -2.5; } }
    drawFrame(ctx, cx, cy, name, o = {}) {
      const flip = this.dir < 0;
      if (this.dying) {
        const d = A.defs[name]; if (!d) return;
        const dt = this.t - this.dieT, poof = this.dieFx === 'poof';
        if (!poof && dt > 70 && (dt & 1)) return;
        // centre the sprite on the body whatever its anchor is, so it can spin in place
        const kx = poof ? 1 + dt * 0.07 : 1, ky = poof ? Math.max(0.4, 1 - dt * 0.09) : 1;
        const ax = flip ? d.w - d.ax : d.ax;
        const X = Math.round(this.cx - cx + (ax - d.w / 2) * kx), Y = Math.round((poof ? this.y + this.h - d.h * ky / 2 : this.cy) - cy + (d.ay - d.h / 2) * ky);
        // a thunder kill is zapped: white, itself, electric blue, in 2-frame beats for its first tumbles
        const white = poof ? (this.dieKind === 'fire' && dt > 2 ? '#ffb040' : '#ffffff') : dt < 4 ? '#ffffff' : this.dieKind === 'thunder' && dt < 16 ? ZAP[(dt >> 1) % 3] : undefined;
        A.draw(ctx, name, X, Y, { flip, sil: white, sx: kx, sy: ky, rot: poof ? 0 : 90 * ((dt / 4 | 0) % 4) * (this.dieDir || 1) });
        return;
      }
      const sq = this.sqx !== 1 || this.sqy !== 1;
      if (this.flash > 0 && (this.flash % 4 < 2 || this.flash > 8)) { this.spr(ctx, name, cx, cy, Object.assign(sq ? { flip, sil: '#ffffff', sx: this.sqx, sy: this.sqy } : { flip, sil: '#ffffff' }, o)); return; }
      this.spr(ctx, name, cx, cy, Object.assign(sq ? { flip, sx: this.sqx, sy: this.sqy } : { flip }, o));
    }
    draw(ctx, cx, cy) {
      if (this.flatT > 0) { // squashed flat: splats wide, settles, blinks away
        if (this.flat && !(this.flatT > 22 && (this.flatT & 1))) { const k = Math.max(0, 1 - this.flatT / 7); this.spr(ctx, this.flat, cx, cy, k > 0 ? { flip: this.dir < 0, sx: 1 + 0.4 * k, sil: this.flatT < 3 ? '#ffffff' : undefined } : { flip: this.dir < 0 }); }
        return;
      }
      if (this.spawnT > 0 && !this.dying) { const k = 1 - this.spawnT / (this.spawnDur || 16); this.spr(ctx, this.frameName(), cx, cy, { flip: this.dir < 0, sx: 0.6 + 0.4 * k, sy: 0.3 + 0.7 * k, sil: this.spawnT % 4 < 2 ? '#ffffff' : undefined }); return; }
      const st = this.stunT > 0 ? { oy: 0 } : {};
      // two-frame walkers get a four-beat cycle: contact, lift, contact, lift (1 px bob between poses)
      if (!this.stunT && this.gravity && this.onGround && this.frames.length === 2 && Math.abs(this.vx) > 0.05 && !this.noBob) st.oy = Math.floor(this.t / Math.max(2, this.animRate / 2)) % 2 ? -1 : 0;
      this.drawFrame(ctx, cx, cy, this.frameName(), st);
    }
  }
  J.Enemy = Enemy;

  // ---------- walkers ----------
  class Walker extends Enemy { constructor(l, x, y, cfg) { super(l, x, y, cfg); this.walker = true; } }

  const has = (n) => !!A.defs[n];
  const fr = (...names) => names.filter(has).length ? names.filter(has) : ['bug1', 'bug2'];

  class Bug extends Walker { constructor(l, x, y, o) { super(l, x, y, { kind: 'bug', w: 14, h: 12, frames: ['bug1', 'bug2'], flat: 'bug_flat', speed: 0.45, edgeTurn: !!o.edge }); } }
  class Tot extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'tot', w: 14, h: 14, frames: fr('e_tot1', 'e_tot2'), flat: has('e_tot_flat') ? 'e_tot_flat' : null, speed: 0.35, animRate: 12, edgeTurn: !!o.edge }); }
    hit(kind, src) { const r = super.hit(kind, src); if (kind === 'stomp') { const p = this.p; p.vy = J.input.held.jump ? -8.8 : -6.6; J.audio.play('spring'); } return r; }
  }
  class Acorn extends Walker { constructor(l, x, y, o) { super(l, x, y, { kind: 'acorn', w: 14, h: 16, frames: fr('e_acorn1', 'e_acorn2', 'e_acorn3', 'e_acorn4'), flat: has('e_acorn_flat') ? 'e_acorn_flat' : null, speed: 0.55, animRate: 8, shieldFront: true, edgeTurn: !!o.edge, score: 200 }); } }
  class Guard extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'guard', w: 14, h: 24, frames: fr('e_guard1', 'e_guard2'), flat: has('e_guard_flat') ? 'e_guard_flat' : null, speed: 0.5, hp: 2, edgeTurn: true, score: 300, animRate: 12 }); void o; }
    onHurt() { this.speed = 0.9; this.animRate = 7; if (has('e_guard_bare1')) this.frames = fr('e_guard_bare1', 'e_guard_bare2', 'e_guard_bare3', 'e_guard_bare4'); this.level.particles.add({ type: 'sprite', sprite: 'acc_hardhat', x: this.cx, y: this.y, vy: -3, vx: -this.dir, g: 0.25, life: 40, fade: true }); }
  }
  class Gearbot extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'gearbot', w: 14, h: 16, frames: fr('e_gearbot1', 'e_gearbot2'), flat: has('e_gearbot_flat') ? 'e_gearbot_flat' : null, speed: 0.5, edgeTurn: !!o.edge, score: 200 }); this.mode = 0; this.mt = 0; }
    think() {
      this.mt++;
      if (this.mode === 0) { this.speed = 0.5; this.animRate = 10; this.walk(); if (this.mt > 160 && Math.abs(this.p.cx - this.cx) < 140) { this.mode = 1; this.mt = 0; this.facePlayer(); } }
      else if (this.mode === 1) { this.vx = 0; this.fall(); if (this.mt % 6 === 0) this.level.particles.add({ x: this.cx - this.dir * 8, y: this.y + 4, vy: -0.8, life: 16, color: '#c8c8e0', size: 2, fade: true }); if (this.mt > 40) { this.mode = 2; this.mt = 0; } }
      else { this.speed = 2.0; this.animRate = 4; this.walk(); if (this.mt > 70) { this.mode = 0; this.mt = 0; } }
    }
    draw(ctx, cx, cy) { if (this.mode === 1 && !this.dying && !this.flatT) { this.drawFrame(ctx, cx, cy, this.frames[0], { ox: this.mt % 4 < 2 ? 1 : -1 }); return; } super.draw(ctx, cx, cy); }
  }
  class Scarab extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'scarab', w: 14, h: 10, frames: fr('e_scarab1', 'e_scarab2'), speed: 0.8, animRate: 6, edgeTurn: !!o.edge, score: 200 }); this.hopT = 0; }
    think() {
      const p = this.p;
      if (this.onGround && this.hopT <= 0 && Math.abs(p.cx - this.cx) < 80 && Math.abs(p.cy - this.cy) < 64) { this.facePlayer(); this.vy = -5; this.hopT = 90; this.onGround = false; }
      if (this.hopT > 0) this.hopT--;
      if (!this.onGround && this.vy !== 0) { this.vx = this.dir * 1.4; J.phys.moveX(this, this.level.room, this.level); if (this.hitWall) this.dir *= -1; this.fall(); return; }
      this.walk();
    }
    frameName() { if (!this.onGround && has('e_scarab_fly1')) return Math.floor(this.t / 3) % 2 ? 'e_scarab_fly1' : 'e_scarab_fly2'; return super.frameName(); }
  }
  class Imp extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'imp', w: 12, h: 14, frames: fr('e_imp1', 'e_imp2', 'e_imp3', 'e_imp4'), speed: 0.6, animRate: 6, fireproof: true, edgeTurn: true, score: 300, light: 26 }); this.shootT = 90 + ((x / 16) % 60); void o; }
    think() {
      const p = this.p, L = this.level;
      this.shootT--;
      if (this.shootT < 20 && this.shootT > 0) { this.vx = 0; this.fall(); this.facePlayer(); return; }
      if (this.shootT <= 0) {
        this.shootT = 150;
        if (Math.abs(p.cx - this.cx) < 200) {
          const dx = p.cx - this.cx; const vx = J.clamp(dx / 50, -2.6, 2.6);
          L.add(new EShot(L, this.cx + this.dir * 6, this.y + 2, vx, -4.5, { w: 8, h: 8, g: 0.2, frames: ['fireball0', 'fireball1'], light: 24, trail: ['#ffd060', '#ff8a2a'] }));
          J.audio.play('fire');
        }
      }
      if (this.onGround && Math.random() < 0.01) this.vy = -3.5;
      this.walk();
    }
    frameName() { if (this.shootT < 20 && has('e_imp_throw')) return 'e_imp_throw'; return super.frameName(); }
  }
  class Penguin extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'penguin', w: 12, h: 14, frames: fr('e_penguin1', 'e_penguin2'), speed: 0.45, score: 200, edgeTurn: !!o.edge }); this.slide = 0; this.cool = 60; }
    think() {
      const p = this.p;
      if (this.cool > 0) this.cool--;
      if (!this.slide && this.cool === 0 && Math.abs(p.cy - this.cy) < 40 && Math.abs(p.cx - this.cx) < 150 && J.sign(p.cx - this.cx) === this.dir) { this.slide = 110; this.speed = 2.6; this.h = 9; this.y += 5; J.audio.play('dash'); }
      if (this.slide) { this.slide--; if (this.level.t % 4 === 0) this.level.particles.add({ x: this.cx - this.dir * 6, y: this.y + this.h, vy: -0.6, vx: -this.dir * 0.5, life: 16, color: '#ffffff', size: 2, fade: true }); if (!this.slide) { this.speed = 0.45; this.y -= 5; this.h = 14; this.cool = 120; } }
      this.walk();
    }
    frameName() { if (this.slide && has('e_penguin_slide')) return 'e_penguin_slide'; return super.frameName(); }
  }
  class Yeti extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'yeti', w: 16, h: 18, frames: fr('e_yeti1', 'e_yeti2'), speed: 0.4, hp: 2, edgeTurn: true, score: 400, animRate: 14 }); this.throwT = 100; void o; }
    think() {
      const p = this.p, L = this.level;
      this.throwT--;
      if (this.throwT < 24 && this.throwT > 0) { this.vx = 0; this.fall(); this.facePlayer(); return; }
      if (this.throwT <= 0) {
        this.throwT = 140;
        if (Math.abs(p.cx - this.cx) < 220) { const dx = p.cx - this.cx; L.add(new EShot(L, this.cx, this.y - 8, J.clamp(dx / 55, -3, 3), -4.8, { w: 8, h: 8, g: 0.2, sprite: has('e_snowball') ? 'e_snowball' : 'rock', trail: ['#ffffff', '#d6e6ff'] })); J.audio.play('kick'); }
      }
      this.walk();
    }
    onHurt() { this.speed = 0.8; }
    frameName() { if (this.throwT < 24 && has('e_yeti_throw')) return 'e_yeti_throw'; return super.frameName(); }
  }
  class Golem extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'golem', w: 18, h: 18, frames: fr('e_golem1', 'e_golem2'), speed: 0.3, hp: 2, edgeTurn: true, fireproof: true, score: 500, animRate: 16, light: 30 }); void o; }
    onHurt() { this.frames = fr('e_golem_hit'); this.speed = 0.7; this.light = 0; this.level.particles.burst(this.cx, this.y, 10, { color: ['#8ee0ff', '#d6a8ff', '#ffffff'], speed: 2.5, life: 30, size: 2, g: 0.15 }); J.audio.play('break'); }
    think() { this.walk(); if (this.onGround && this.t % this.animRate === 0 && this.t % (this.animRate * 2) === 0 && this.onScreen()) this.level.shake(1, 4); }
  }
  class Crab extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'crab', w: 18, h: 11, frames: fr('e_crab1', 'e_crab2'), speed: 0.7, animRate: 8, edgeTurn: !!o.edge, score: 200 }); this.pause = 0; }
    think() { if (this.pause > 0) { this.pause--; this.vx = 0; this.fall(); return; } if (Math.random() < 0.006) this.pause = 40; this.walk(); }
    frameName() { if (this.pause > 0) return this.frames[Math.floor(this.t / 5) % this.frames.length]; return this.frames[0 + (Math.floor(this.t / this.animRate) % 2)]; }
    drawFrame(ctx, cx, cy, n, o) { o = o || {}; super.drawFrame(ctx, cx, cy, n, o); }
  }
  class Cactus extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'cactus', w: 12, h: 18, frames: fr('e_cactus1', 'e_cactus2', 'e_cactus3', 'e_cactus4'), speed: 0.35, spiky: true, stompable: false, edgeTurn: true, score: 300, animRate: 12 }); this.shootT = 120 + ((x / 16) % 40); void o; }
    think() {
      const L = this.level;
      this.shootT--;
      if (this.shootT < 30 && this.shootT > 0) { this.vx = 0; this.fall(); return; }
      if (this.shootT <= 0) {
        this.shootT = 160;
        if (this.onScreen()) {
          for (const a of [-2.4, -1.57, -0.7]) { const s = new EShot(L, this.cx, this.y + 4, Math.cos(a) * 2.6, Math.sin(a) * 2.6, { w: 6, h: 4, g: 0.08, sprite: has('e_needle') ? 'e_needle' : 'iceshard', ghost: true, life: 120 }); s.flip = Math.cos(a) < 0; L.add(s); }
          J.audio.play('pop');
        }
      }
      this.walk();
    }
    frameName() { if (this.shootT < 30 && has('e_cactus_shoot')) return 'e_cactus_shoot'; return super.frameName(); }
  }
  class Spikeback extends Walker { constructor(l, x, y, o) { super(l, x, y, { kind: 'spikeback', w: 14, h: 11, frames: ['spike1', 'spike2'], speed: 0.4, spiky: true, stompable: false, edgeTurn: !!o.edge, score: 200 }); } }
  class Worm extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'worm', w: 14, h: 8, frames: fr('e_worm1', 'e_worm2'), speed: 0.3, animRate: 16, edgeTurn: true, light: 46, score: 100 }); void o; }
    think() { const ph = Math.floor(this.t / this.animRate) % 2; this.speed = ph ? 0.05 : 0.45; this.walk(); }
  }
  class Armo extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'armo', w: 14, h: 11, frames: ['armo1', 'armo2'], speed: 0.5, edgeTurn: !!o.edge, score: 200 }); this.ball = 0; this.ballT = 0; this.kickGrace = 0; }
    think() {
      const L = this.level;
      if (this.kickGrace > 0) this.kickGrace--;
      if (this.ball === 1) { this.vx = 0; this.fall(); this.ballT++; if (this.ballT > 300) { this.ball = 0; this.frames = ['armo1', 'armo2']; this.harmful = true; } return; }
      if (this.ball === 2) {
        this.vx = this.dir * 3.8; J.phys.moveX(this, L.room, L);
        if (this.hitWall) { this.dir *= -1; J.audio.play('bump'); if (this.onScreen()) L.shake(1, 4); const wt = this.wallTile; if (wt) { const tt = L.room.tileAt(wt.tx, wt.ty); if (tt === T.BRICK || tt === T.LUCKY || tt === T.LUCKYITEM || tt === T.COINBRICK) L.bumpTile(wt.tx, wt.ty, { canBreakBricks: () => tt === T.BRICK }); } }
        this.fall();
        for (const e of L.entities) if (e !== this && e.enemy && !e.dead && !e.dying && J.overlap(this, e)) e.hit('shell', this);
        return;
      }
      this.walk();
    }
    contact() {
      const p = this.p, L = this.level;
      if (!this.ball) return super.contact();
      if (!playerAlive(p) || !J.overlap(this, p)) return;
      if (p.invincible > 0 || p.mega > 0) { this.hit('star', p); return; }
      const above = p.vy > 0 && p.prevBottom <= this.y + 6;
      if (this.ball === 1) { // kick
        if (this.kickGrace > 0) return;
        this.ball = 2; this.dir = p.cx < this.cx ? 1 : -1; this.kickGrace = 12; J.audio.play('kick'); L.popScore(this.cx, this.y, 400);
        if (above) stompBounce(p, L, this.cx, this.y);
        return;
      }
      if (above) { stompBounce(p, L, this.cx, this.y); this.ball = 1; this.ballT = 0; this.kickGrace = 8; J.audio.play('stomp'); return; }
      if (this.kickGrace === 0) p.hurt(this);
    }
    hit(kind, src) {
      if ((kind === 'stomp' || kind === 'pound') && !this.ball) { this.ball = 1; this.ballT = 0; this.kickGrace = 8; J.audio.play('stomp'); return 'hit'; }
      return super.hit(kind, src);
    }
    frameName() { if (this.ball) return Math.floor(this.t / (this.ball === 2 ? 3 : 30)) % 2 ? 'armo_ball0' : 'armo_ball1'; return super.frameName(); }
  }

  // ---------- hoppers / flyers ----------
  class Frog extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'frog', w: 14, h: 12, frames: ['frog_sit'], score: 200 }); this.wait = 60 + (x % 40); void o; }
    think() {
      const L = this.level;
      if (this.onGround) { this.vx = 0; this.wait--; if (this.wait <= 0) { this.facePlayer(); this.vy = -5.4; this.vx = this.dir * 1.4; this.wait = 70; this.onGround = false; } }
      else { J.phys.moveX(this, L.room, L); if (this.hitWall) this.dir *= -1; }
      if (this.onGround) this.vx = 0;
      this.vy = Math.min(this.vy + 0.3, 6); const v = this.vx; J.phys.moveY(this, L.room, L); this.vx = v;
    }
    frameName() { return this.onGround ? (this.wait < 15 && this.wait % 4 < 2 ? 'frog_jump' : 'frog_sit') : 'frog_jump'; }
  }
  class Bee extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'bee', w: 14, h: 11, frames: ['bee1', 'bee2'], animRate: 2, gravity: false, score: 200 }); this.ox = this.x; this.oy = this.y; this.vert = o.args[0] === 'v'; this.range = (+o.args[1] || 3) * TS; }
    think() {
      const ph = this.t * 0.025;
      if (this.vert) { this.y = this.oy + Math.sin(ph) * this.range * 0.5; this.x = this.ox + Math.sin(ph * 3) * 3; this.facePlayer(); }
      else { const nx = this.ox + Math.sin(ph) * this.range; this.dir = nx > this.x ? 1 : -1; this.x = nx; this.y = this.oy + Math.sin(this.t * 0.12) * 4; }
    }
  }
  class Swooper extends Enemy {
    constructor(l, x, y, o, cfg) { super(l, x, y, Object.assign({ gravity: false, score: 200 }, cfg)); this.mode = 0; this.hx = this.x; this.hy = this.y; void o; }
    think() {
      const p = this.p;
      if (this.mode === 0) { if (Math.abs(p.cx - this.cx) < 70 && p.y > this.y && p.y - this.y < 150) { this.mode = 1; this.facePlayer(); this.vx = this.dir * 1.6; this.vy = 2.8; J.audio.play('flap'); } return; }
      if (this.mode === 1) { this.vy -= 0.06; this.x += this.vx; this.y += this.vy; if (this.vy < -1.5) this.mode = 2; return; }
      this.x += this.vx; this.y += this.vy; this.vy = Math.max(this.vy - 0.02, -1.5);
      if (this.y < this.hy - 40 || !this.onScreen(80)) { this.mode = 3; }
      if (this.mode === 3) { this.vy = 0; this.vx = this.dir * 1.2; }
    }
  }
  class Bat extends Swooper {
    constructor(l, x, y, o) { super(l, x, y, o, { kind: 'bat', w: 12, h: 8, frames: ['bat1', 'bat2'], animRate: 4 }); this.y = y; this.hy = y; }
    frameName() { return this.mode === 0 ? 'bat_hang' : super.frameName(); }
    draw(ctx, cx, cy) { if (this.mode === 0 && !this.dying) { A.draw(ctx, 'bat_hang', Math.round(this.cx - cx), Math.round(this.y - cy), {}); return; } const n = this.frameName(); if (this.dying) return super.draw(ctx, cx, cy); A.draw(ctx, n, Math.round(this.cx - cx), Math.round(this.cy - cy), { flip: this.dir < 0, sil: this.flash % 4 >= 2 ? '#ffffff' : undefined }); }
  }
  class Owl extends Swooper {
    constructor(l, x, y, o) { super(l, x, y, o, { kind: 'owl', w: 14, h: 12, frames: fr('e_owl1', 'e_owl2'), animRate: 6, score: 300 }); }
    frameName() { return this.mode === 0 && has('e_owl_perch') ? 'e_owl_perch' : super.frameName(); }
    think() { if (this.mode === 0) this.facePlayer(); super.think(); }
  }
  class Gull extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'gull', w: 16, h: 9, frames: fr('e_gull1', 'e_gull2'), animRate: 7, gravity: false, score: 200 }); this.oy = this.y; this.ox = this.x; this.dive = 0; void o; }
    think() {
      const p = this.p;
      if (this.dive === 0) {
        this.vx = this.dir * 1.0; this.x += this.vx; this.y = this.oy + Math.sin(this.t * 0.05) * 6;
        if (Math.abs(this.x - this.ox) > 96) this.dir = this.x > this.ox ? -1 : 1;
        if (Math.abs(p.cx - this.cx) < 60 && p.y > this.y + 20 && J.sign(p.cx - this.cx) === this.dir) { this.dive = 1; this.vy = 2.6; this.vx = this.dir * 1.8; J.audio.play('flap'); }
      } else { this.x += this.vx; this.y += this.vy; this.vy -= 0.05; if (this.vy < -1.2) { this.vy = -1.2; } if (this.y <= this.oy) { this.y = this.oy; this.dive = 0; } }
    }
  }
  class Spider extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'spider', w: 12, h: 10, frames: fr('e_spider1', 'e_spider2', 'e_spider3', 'e_spider4'), animRate: 6, gravity: false, score: 200 }); this.top = y; this.y = y + 2; this.base = this.y; this.mode = 0; this.drop = (+o.args[0] || 6) * TS; }
    think() {
      const p = this.p;
      if (this.mode === 0) { this.y = this.base + Math.sin(this.t * 0.06) * 2; if (Math.abs(p.cx - this.cx) < 44 && p.y > this.y) this.mode = 1; }
      else if (this.mode === 1) { this.y += 3; if (this.y >= this.base + this.drop) { this.mode = 2; this.wait = 50; } }
      else if (this.mode === 2) { if (--this.wait <= 0) this.mode = 3; }
      else { this.y -= 0.8; if (this.y <= this.base) { this.y = this.base; this.mode = 0; } }
    }
    draw(ctx, cx, cy) {
      if (!this.dying) { ctx.fillStyle = '#e8e0f0'; ctx.fillRect(Math.round(this.cx - cx), Math.round(this.top - cy), 1, Math.max(0, Math.round(this.y - this.top))); }
      if (this.dying) return super.draw(ctx, cx, cy);
      const n = this.frameName(); const d = A.defs[n];
      A.draw(ctx, n, Math.round(this.cx - cx), Math.round(this.y - cy) + (d && d.ay > 0 ? d.h : 0), { sil: this.flash % 4 >= 2 ? '#ffffff' : undefined });
    }
  }
  class Nimbo extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'nimbo', w: 24, h: 12, frames: fr('e_nimbo1'), animRate: 20, gravity: false, score: 400, stompable: true, iceproof: true }); this.ox = this.x; this.charge = 0; this.cool = 120; void o; }
    think() {
      const p = this.p, L = this.level;
      const tx = J.clamp(p.cx - this.w / 2, this.ox - 160, this.ox + 160);
      this.x += J.clamp(tx - this.x, -0.9, 0.9);
      this.y += Math.sin(this.t * 0.05) * 0.2;
      if (this.cool > 0) this.cool--;
      if (this.charge > 0) { this.charge++; if (this.charge > 50) { this.charge = 0; this.cool = 150; L.add(new Bolt(L, this.cx, this.y + this.h)); } }
      else if (this.cool === 0 && Math.abs(p.cx - this.cx) < 24 && p.y > this.y) { this.charge = 1; }
    }
    frameName() { return this.charge > 0 && (this.charge % 6 < 3) && has('e_nimbo2') ? 'e_nimbo2' : (has('e_nimbo1') ? (Math.floor(this.t / 8) % 24 === 0 && has('e_nimbo3') ? 'e_nimbo3' : 'e_nimbo1') : 'bee1'); }
  }
  class Jelly extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'jelly', w: 12, h: 14, frames: fr('e_jelly1', 'e_jelly2'), animRate: 18, gravity: false, stompable: false, score: 300, light: 30 }); this.oy = this.y; this.range = (+o.args[0] || 3) * TS; }
    think() { const ph = (this.t % 120) / 120; this.y = this.oy - Math.abs(Math.sin(ph * Math.PI)) * this.range; }
    frameName() { const ph = (this.t % 120) / 120; return ph < 0.15 ? this.frames[1] || this.frames[0] : ph < 0.3 ? this.frames[2] || this.frames[0] : this.frames[0]; }
  }
  class Shade extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'shade', w: 12, h: 14, frames: fr('e_shade1', 'e_shade2'), animRate: 10, gravity: false, score: 400, iceproof: true }); this.ox = this.x; this.oy = this.y; void o; }
    think() {
      const p = this.p;
      const ph = this.t % 240;
      this.visible = ph < 160;
      this.harmful = this.visible; this.stompable = this.visible;
      if (this.visible) { this.facePlayer(); const dx = p.cx - this.cx, dy = p.cy - this.cy, d = Math.hypot(dx, dy) || 1; if (d < 220) { this.x += dx / d * 0.45; this.y += dy / d * 0.35; } }
      this.y += Math.sin(this.t * 0.08) * 0.3;
    }
    contact() { if (this.visible) super.contact(); }
    hit(k, s) { if (!this.visible) return 'pass'; return super.hit(k, s); }
    draw(ctx, cx, cy) {
      const ph = this.t % 240;
      const a = ph < 140 ? 1 : ph < 160 ? 1 - (ph - 140) / 20 : ph > 220 ? (ph - 220) / 20 * 0.6 : 0.08;
      ctx.globalAlpha = Math.max(0.08, a); super.draw(ctx, cx, cy); ctx.globalAlpha = 1;
    }
  }
  class Wisp extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'wisp', w: 12, h: 14, frames: fr('e_wisp1', 'e_wisp2', 'e_wisp3'), animRate: 5, gravity: false, stompable: false, fireproof: true, yoyoproof: true, score: 300, light: 44 }); this.ox = this.x; this.oy = this.y; this.r = (+o.args[0] || 2) * TS; this.sp = (+o.args[1] || 1) * 0.03; this.ph = (+o.args[2] || 0); this.mode = o.args[0] === undefined ? 'float' : 'orbit'; }
    think() {
      if (this.mode === 'orbit') { const a = this.t * this.sp + this.ph; this.x = this.ox + Math.cos(a) * this.r; this.y = this.oy + Math.sin(a) * this.r; }
      else { this.x = this.ox + Math.sin(this.t * 0.02) * 40; this.y = this.oy + Math.sin(this.t * 0.07) * 8; this.dir = Math.cos(this.t * 0.02) > 0 ? 1 : -1; }
      if (this.t % 4 === 0 && this.onScreen()) this.level.particles.add({ x: this.cx + J.rr(-3, 3), y: this.y + this.h - 2, vy: 0.3, life: 14, color: J.pick(['#ffb040', '#ff4a1a']), size: 1, fade: true });
    }
    draw(ctx, cx, cy) {
      if (this.mode === 'orbit' && !this.dying) { // chain of embers to centre
        for (let k = 1; k < 4; k++) { const f = k / 4; ctx.fillStyle = k % 2 ? '#ffb040' : '#ff4a1a'; ctx.fillRect(Math.round(this.ox + 6 + (this.x - this.ox) * f - cx), Math.round(this.oy + 7 + (this.y - this.oy) * f - cy), 2, 2); }
        ctx.fillStyle = '#2a1631'; ctx.fillRect(Math.round(this.ox + 3 - cx), Math.round(this.oy + 4 - cy), 8, 8); ctx.fillStyle = '#5c5c80'; ctx.fillRect(Math.round(this.ox + 4 - cx), Math.round(this.oy + 5 - cy), 6, 6);
      }
      super.draw(ctx, cx, cy);
    }
  }
  class Zap extends Enemy {
    // crawls clockwise around solid tiles
    constructor(l, x, y, o) { super(l, x, y, { kind: 'zap', w: 10, h: 10, frames: fr('e_zap1', 'e_zap2'), animRate: 3, gravity: false, stompable: false, fireproof: true, yoyoproof: true, score: 300, light: 36 }); this.x = x + 3; this.y = y + 3; this.d = 0; this.sp = 1; this.ccw = o.args[0] === 'ccw'; }
    think() {
      const room = this.level.room;
      const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      const solidAt = (px, py) => SOLID.has(room.tileAt(Math.floor(px / TS), Math.floor(py / TS)));
      // follow walls: keep a solid on the right-hand side (or left for ccw)
      for (let s = 0; s < 1; s++) {
        const [dx, dy] = DIRS[this.d];
        const side = DIRS[(this.d + (this.ccw ? 3 : 1)) % 4];
        const cx = this.x + 5, cy2 = this.y + 5;
        const ahead = solidAt(cx + dx * 6, cy2 + dy * 6);
        const sideS = solidAt(cx + side[0] * 7 + dx * -4, cy2 + side[1] * 7 + dy * -4);
        if (this.x % TS === 3 && this.y % TS === 3) {
          if (!solidAt(cx + side[0] * 8, cy2 + side[1] * 8)) { this.d = (this.d + (this.ccw ? 3 : 1)) % 4; }
          else if (solidAt(cx + dx * 8, cy2 + dy * 8)) { this.d = (this.d + (this.ccw ? 1 : 3)) % 4; }
        }
        void ahead; void sideS;
        const [mx, my] = DIRS[this.d]; this.x += mx * this.sp; this.y += my * this.sp;
      }
      if (this.t % 6 === 0 && this.onScreen()) this.level.particles.add({ x: this.cx + J.rr(-5, 5), y: this.cy + J.rr(-5, 5), life: 8, color: J.pick(['#ffffff', '#fff6a0', '#8ee0ff']), size: 1 });
    }
    draw(ctx, cx, cy) { this.drawFrame(ctx, cx, cy, this.frameName(), { oy: 0 }); }
  }
  class Magma extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'magma', w: 12, h: 12, frames: fr('e_magma1', 'e_magma2'), animRate: 6, gravity: false, stompable: false, fireproof: true, yoyoproof: true, score: 300, light: 50 }); this.baseY = this.y; this.wait = (+o.args[0] || 0) * 30 + 30; this.jump = (+o.args[1] || 6) * TS; this.vy = 0; this.inLava = true; }
    think() {
      if (this.inLava) { this.y = this.baseY + 24; this.harmful = false; if (--this.wait <= 0) { this.inLava = false; this.harmful = true; this.vy = -Math.sqrt(2 * 0.25 * this.jump); J.audio.play('pop'); } return; }
      this.vy += 0.25; this.y += this.vy;
      if (this.t % 3 === 0) this.level.particles.add({ x: this.cx + J.rr(-3, 3), y: this.y + this.h, vy: 0.5, life: 16, color: J.pick(['#ffd860', '#ff7a1e']), size: 2, fade: true, glow: true });
      if (this.vy > 0 && this.y >= this.baseY + 24) { this.inLava = true; this.wait = 90; this.level.particles.burst(this.cx, this.baseY + 16, 8, { color: ['#ffd860', '#ff7a1e'], speed: 2, angle: -Math.PI / 2, spread: 1.4, g: 0.2, life: 24, size: 2 }); }
    }
    draw(ctx, cx, cy) {
      if (this.inLava) return;
      if (this.vy > 0 && has('e_magma_fall1')) { this.drawFrame(ctx, cx, cy, Math.floor(this.t / 4) % 2 ? 'e_magma_fall2' : 'e_magma_fall1'); return; } // falls upright, flames trailing up
      const n = this.frameName();
      if (this.vy > 0) { const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy); ctx.save(); ctx.translate(X, Y); ctx.scale(1, -1); const d = A.defs[n]; A.draw(ctx, n, 0, d ? Math.round(d.h / 2) : 0, {}); ctx.restore(); return; }
      this.drawFrame(ctx, cx, cy, n);
    }
  }
  class Puffer extends Enemy {
    // leaps out of water in an arc, puffs up near the player
    constructor(l, x, y, o) { super(l, x, y, { kind: 'puffer', w: 12, h: 10, frames: fr('e_puffer1', 'e_puffer2'), animRate: 6, gravity: false, score: 200 }); this.baseY = this.y; this.wait = (+o.args[0] || 0) * 30 + 40; this.inWater = true; this.dir = o.args[1] === 'r' ? 1 : -1; this.big = false; }
    think() {
      const p = this.p;
      if (this.inWater) { this.y = this.baseY + 20; this.harmful = false; if (--this.wait <= 0 && this.onScreen(64)) { this.inWater = false; this.harmful = true; this.vy = -6.4; this.vx = this.dir * 1.3; } return; }
      this.vy += 0.18; this.y += this.vy; this.x += this.vx;
      const near = Math.hypot(p.cx - this.cx, p.cy - this.cy) < 40;
      if (near !== this.big) { this.big = near; this.stompable = !near; this.spiky = near; const c = this.cx, b = this.y + this.h; this.w = near ? 18 : 12; this.h = near ? 18 : 10; this.x = c - this.w / 2; this.y = b - this.h; if (near) J.audio.play('pop'); }
      if (this.vy > 0 && this.y > this.baseY + 20) { this.inWater = true; this.wait = 100; this.big = false; this.w = 12; this.h = 10; this.stompable = true; this.spiky = false; this.x -= this.vx * 30; }
    }
    frameName() { return this.big && has('e_puffer_big') ? 'e_puffer_big' : super.frameName(); }
    draw(ctx, cx, cy) { if (this.inWater) return; super.draw(ctx, cx, cy); }
  }
  class Icicle extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'icicle', w: 8, h: 14, frames: fr('e_icicle'), gravity: false, stompable: false, spiky: true, score: 100, fireproof: false, iceproof: true }); this.x = x + 4; this.y = y; this.mode = 0; void o; }
    think() {
      const p = this.p, L = this.level;
      if (this.mode === 0) { if (Math.abs(p.cx - this.cx) < 28 && p.y > this.y && p.y - this.y < 200) { this.mode = 1; this.mt = 0; J.audio.play('crumble'); } }
      else if (this.mode === 1) { if (++this.mt > 28) this.mode = 2; }
      else {
        this.vy = Math.min(this.vy + 0.4, 7); this.y += this.vy;
        for (const e of L.entities) if (e !== this && e.enemy && !e.dying && !e.dead && J.overlap(this, e)) e.hit('shell', this);
        const t = L.room.tileAt(Math.floor(this.cx / TS), Math.floor((this.y + this.h) / TS));
        if (SOLID.has(t) || t === T.ONEWAY || this.y > L.room.pxH) { this.dead = true; L.particles.burst(this.cx, this.y + this.h, 10, { color: ['#ffffff', '#9fe2f6', '#5aa8d8'], speed: 2.5, angle: -Math.PI / 2, spread: 2, g: 0.2, life: 24, size: 2 }); J.audio.play('break'); }
      }
    }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      const n = this.mode === 1 && has('e_icicle_shake') ? 'e_icicle_shake' : this.frames[0];
      const d = A.defs[n]; const shake = this.mode === 1 ? (this.t % 4 < 2 ? 1 : -1) : 0;
      A.draw(ctx, n, Math.round(this.cx - cx) + shake, Math.round(this.y - cy) + (d && d.ay > 0 ? d.h : 0), {});
    }
  }

  // ---------- pop-up ambushers ----------
  class Snap extends Enemy {
    // pops out of the ground every few seconds (not when the player stands right next to it)
    constructor(l, x, y, o) { super(l, x, y, { kind: 'snap', w: 12, h: 24, frames: fr('e_snap_closed', 'e_snap_open'), gravity: false, stompable: false, spiky: true, score: 300 }); this.groundY = y + 16; this.rise = 0; this.mode = 0; this.mt = (+o.args[0] || 0) * 30; this.layer = 'back'; }
    think() {
      const p = this.p;
      this.mt++;
      if (this.mode === 0) { this.rise = 0; if (this.mt > 90 && Math.abs(p.cx - this.cx) > 22) { this.mode = 1; this.mt = 0; } }
      else if (this.mode === 1) { this.rise = Math.min(24, this.rise + 1); if (this.rise >= 24) { this.mode = 2; this.mt = 0; } }
      else if (this.mode === 2) { this.facePlayer(); if (this.mt > 80) { this.mode = 3; this.mt = 0; } }
      else { this.rise = Math.max(0, this.rise - 1); if (this.rise === 0) { this.mode = 0; this.mt = 0; } }
      this.y = this.groundY - this.rise; this.h = Math.max(1, this.rise);
      this.harmful = this.rise > 4;
    }
    contact() { if (this.rise > 4) super.contact(); }
    hit(k, s) { if (this.rise < 6 && k !== 'pound' && k !== 'star') return 'pass'; return super.hit(k, s); }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      const n = this.mode === 2 && Math.floor(this.mt / 10) % 2 ? this.frames[1] || this.frames[0] : this.frames[0];
      const X = Math.round(this.cx - cx), Y = Math.round(this.groundY - cy);
      ctx.save(); ctx.beginPath(); ctx.rect(X - 20, Y - 40, 40, 40); ctx.clip();
      A.draw(ctx, n, X, Y + (24 - this.rise), { flip: this.dir < 0, sil: this.flash % 4 >= 2 ? '#ffffff' : undefined });
      ctx.restore();
    }
  }
  class Mole extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'mole', w: 14, h: 14, frames: fr('e_mole1'), gravity: false, score: 300 }); this.groundY = this.y + this.h; this.mode = 0; this.mt = (+o.args[0] || 0) * 30; }
    think() {
      const p = this.p, L = this.level;
      this.mt++;
      this.facePlayer();
      if (this.mode === 0) { this.harmful = false; this.stompable = false; if (this.mt > 70 && Math.abs(p.cx - this.cx) < 180 && Math.abs(p.cx - this.cx) > 20) { this.mode = 1; this.mt = 0; J.audio.play('pop'); } }
      else if (this.mode === 1) { this.harmful = true; this.stompable = true; if (this.mt === 26) { const dx = p.cx - this.cx; L.add(new EShot(L, this.cx + this.dir * 4, this.y, J.clamp(dx / 48, -2.8, 2.8), -4.6, { w: 8, h: 8, g: 0.2, sprite: has('e_rock_small') ? 'e_rock_small' : 'rock', spin: true, stompable: false })); J.audio.play('kick'); } if (this.mt > 56) { this.mode = 0; this.mt = 0; } }
    }
    contact() { if (this.mode === 1) super.contact(); }
    hit(k, s) { if (this.mode === 0 && k !== 'pound' && k !== 'star') return 'pass'; return super.hit(k, s); }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      if (this.mode === 0) { if (has('e_mole_peek')) this.spr(ctx, 'e_mole_peek', cx, cy, { flip: this.dir < 0, oy: 1 }); return; }
      const n = this.mt > 20 && this.mt < 36 && has('e_mole2') ? 'e_mole2' : 'e_mole1';
      const rise = Math.min(1, this.mt / 6);
      this.drawFrame(ctx, cx, cy, has(n) ? n : 'frog_sit', { oy: Math.round((1 - rise) * 10) });
    }
  }
  class Snake extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'snake', w: 10, h: 20, frames: fr('e_snake1', 'e_snake2'), gravity: false, score: 200, animRate: 14 }); this.groundY = y + 16; this.rise = 0; this.mode = 0; this.mt = (+o.args[0] || 0) * 30; this.layer = 'back'; }
    think() {
      const p = this.p;
      this.mt++;
      if (this.mode === 0) { if (this.mt > 60 && Math.abs(p.cx - this.cx) < 120) { this.mode = 1; this.mt = 0; } }
      else if (this.mode === 1) { this.rise = Math.min(18, this.rise + 1.5); if (this.rise >= 18) { this.mode = 2; this.mt = 0; } }
      else if (this.mode === 2) { this.facePlayer(); this.x += Math.sin(this.t * 0.15) * 0.4; if (this.mt > 100) { this.mode = 3; } }
      else { this.rise = Math.max(0, this.rise - 1); if (this.rise === 0) { this.mode = 0; this.mt = 0; } }
      this.h = Math.max(1, this.rise); this.y = this.groundY - this.rise;
      this.harmful = this.rise > 4;
    }
    contact() { if (this.rise > 4) super.contact(); }
    hit(k, s) { if (this.rise < 6 && k !== 'pound' && k !== 'star') return 'pass'; return super.hit(k, s); }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      const X = Math.round(this.cx - cx), Y = Math.round(this.groundY - cy);
      ctx.save(); ctx.beginPath(); ctx.rect(X - 16, Y - 40, 32, 40); ctx.clip();
      A.draw(ctx, this.frameName(), X, Y + 22 - Math.round(this.rise), { flip: this.dir < 0, sil: this.flash % 4 >= 2 ? '#ffffff' : undefined });
      ctx.restore();
      if (this.rise > 0) { ctx.fillStyle = '#e8a458'; ctx.fillRect(X - 6, Y - 1, 12, 2); }
    }
  }

  // ---------- hazards ----------
  class Thud extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'thud', w: 28, h: 28, frames: ['thud_idle'], gravity: false, stompable: false, fireproof: true, iceproof: true, yoyoproof: true, score: 0 }); this.x = x + 2; this.y = y; this.homeY = this.y; this.mode = 0; this.mt = 0; this.platform = true; void o; }
    think() {
      const p = this.p, L = this.level;
      const oy = this.y;
      if (this.mode === 0) { if (Math.abs(p.cx - this.cx) < 40 && p.y > this.y) { this.mode = 1; this.vy = 0; } }
      else if (this.mode === 1) {
        this.vy = Math.min(this.vy + 0.5, 7); this.y += this.vy;
        const ty = Math.floor((this.y + this.h) / TS);
        const tx0 = Math.floor((this.x + 2) / TS), tx1 = Math.floor((this.x + this.w - 2) / TS);
        let hit = false; for (let tx = tx0; tx <= tx1; tx++) if (SOLID.has(L.room.tileAt(tx, ty)) || L.room.tileAt(tx, ty) === T.ONEWAY) hit = true;
        if (hit || this.y > L.room.pxH) { this.y = ty * TS - this.h; this.mode = 2; this.mt = 0; if (this.onScreen()) { L.shake(4, 14); J.audio.play('thud'); L.dust(this.x + 4, this.y + this.h, 5, -1); L.dust(this.x + this.w - 4, this.y + this.h, 5, 1); } }
        for (const e of L.entities) if (e !== this && e.enemy && !e.dying && !e.dead && J.overlap(this, e)) e.hit('shell', this);
      } else if (this.mode === 2) { if (++this.mt > 50) this.mode = 3; }
      else { this.y -= 1; if (this.y <= this.homeY) { this.y = this.homeY; this.mode = 0; } }
      this.dy = this.y - oy; this.dx = 0;
      if (p.ground === this && p.onGround) p.y = this.y - p.h;
    }
    contact() {
      const p = this.p;
      if (!playerAlive(p)) return;
      const box = { x: this.x + 2, y: this.y + 4, w: this.w - 4, h: this.h - 4 };
      if (J.overlap(box, p) && !(p.onGround && p.ground === this)) { if (this.mode === 1 && p.y > this.y) p.hurt(this); else if (p.y + p.h > this.y + 6) p.hurt(this); }
    }
    hit(k, s) { if (k === 'star' || k === 'mega') return 'block'; void s; return 'block'; }
    frameName() { return this.mode === 0 ? (Math.abs(this.p.cx - this.cx) < 70 ? 'thud_angry' : 'thud_idle') : 'thud_angry'; }
    draw(ctx, cx, cy) {
      // piston rod up to the ceiling the press hangs from
      const L = this.level;
      if (this.rodTop === undefined) { let ty = Math.floor(this.homeY / TS) - 1; while (ty > 0 && !SOLID.has(L.room.tileAt(Math.floor(this.cx / TS), ty))) ty--; this.rodTop = (ty + 1) * TS; }
      const x = Math.round(this.cx - cx) - 3, y0 = Math.round(this.rodTop - cy), y1 = Math.round(this.y - 4 - cy);
      if (y1 > y0) {
        ctx.fillStyle = '#2a1631'; ctx.fillRect(x - 1, y0, 8, y1 - y0);
        ctx.fillStyle = '#a2a6c8'; ctx.fillRect(x, y0, 6, y1 - y0);
        ctx.fillStyle = '#eef0ff'; ctx.fillRect(x + 1, y0, 1, y1 - y0);
        ctx.fillStyle = '#5c5c80'; ctx.fillRect(x + 5, y0, 1, y1 - y0);
      }
      super.draw(ctx, cx, cy);
      // steam while the press resets
      if (this.mode === 3 && L.t % 6 === 0 && this.onScreen()) L.particles.add({ x: this.cx + J.rr(-12, 12), y: this.y + 4, vy: -0.6, vx: J.rr(-0.3, 0.3), life: 26, color: '#e8e8f4', size: 3, fade: true, shrink: true });
    }
  }
  class Cannon extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'cannon', w: 16, h: 16, frames: ['cannon'], gravity: false, stompable: false, fireproof: true, iceproof: true, yoyoproof: true, score: 0, harmful: false }); this.solid = true; this.cool = 60 + (x % 90); this.fixedDir = o.args[0] === 'l' ? -1 : o.args[0] === 'r' ? 1 : 0; this.recoil = 0; }
    think() {
      const p = this.p, L = this.level;
      this.dir = this.fixedDir || (p.cx < this.cx ? -1 : 1);
      if (this.recoil > 0) this.recoil--;
      if (--this.cool <= 0) {
        this.cool = 150;
        const dx = Math.abs(p.cx - this.cx);
        if (this.onScreen(8) && dx > 32 && (!this.fixedDir || J.sign(p.cx - this.cx) === this.fixedDir)) {
          L.add(new EShot(L, this.cx + this.dir * 10, this.y + 6, this.dir * 1.7, 0, { w: 12, h: 7, sprite: 'cannonball', ghost: true, stompable: true, life: 600 }));
          this.recoil = 8; J.audio.play('cannon'); L.particles.burst(this.cx + this.dir * 10, this.y + 6, 8, { color: ['#ffffff', '#c8c8e0', '#8a8aa8'], speed: 1.5, life: 20, size: 3, fade: true, shrink: true });
        }
      }
    }
    contact() {}
    hit(k) { if (k === 'mega' || k === 'pound') { this.kill(k); return 'hit'; } return 'block'; }
    draw(ctx, cx, cy) { this.drawFrame(ctx, cx, cy, 'cannon', { ox: this.recoil > 4 ? -this.dir : 0 }); }
  }
  class Saw extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'saw', w: 14, h: 14, frames: ['saw0', 'saw1'], animRate: 2, gravity: false, stompable: false, spiky: true, fireproof: true, iceproof: true, yoyoproof: true, score: 0 }); this.x = x + 1; this.y = y + 1; this.ox = this.x; this.oy = this.y; this.mode = o.args[0] || 'h'; this.range = (+o.args[1] || 4) * TS; this.sp = (+o.args[2] || 1) * 0.02; this.alwaysAwake = true; }
    think() {
      const a = this.t * this.sp;
      if (this.mode === 'h') this.x = this.ox + (Math.sin(a) * 0.5 + 0.5) * this.range;
      else if (this.mode === 'v') this.y = this.oy + (Math.sin(a) * 0.5 + 0.5) * this.range;
      else { this.x = this.ox + Math.cos(a) * this.range * 0.5; this.y = this.oy + Math.sin(a) * this.range * 0.5; }
      if (this.t % 5 === 0 && this.onScreen()) this.level.particles.add({ x: this.cx, y: this.y + this.h, vx: J.rr(-1, 1), vy: -1, g: 0.15, life: 12, color: '#ffe070', size: 1 });
    }
    hit() { return 'block'; }
    draw(ctx, cx, cy) {
      // track
      ctx.fillStyle = 'rgba(42,22,49,0.5)';
      if (this.mode === 'h') ctx.fillRect(Math.round(this.ox + 7 - cx), Math.round(this.oy + 7 - cy), this.range, 1);
      else if (this.mode === 'v') ctx.fillRect(Math.round(this.ox + 7 - cx), Math.round(this.oy + 7 - cy), 1, this.range);
      A.draw(ctx, this.frameName(), Math.round(this.cx - cx), Math.round(this.cy - cy), {});
    }
  }
  class Devil extends Enemy {
    // Dust devil: drifts back and forth; flings Jamie skyward (no damage)
    constructor(l, x, y, o) { super(l, x, y, { kind: 'devil', w: 14, h: 22, frames: fr('e_devil1', 'e_devil2', 'e_devil3'), animRate: 3, stompable: false, fireproof: true, iceproof: true, yoyoproof: true, harmful: false, score: 0 }); this.ox = this.x; this.range = (+o.args[0] || 4) * TS; }
    think() {
      this.x = this.ox + Math.sin(this.t * 0.012) * this.range * 0.5;
      this.dir = Math.cos(this.t * 0.012) > 0 ? 1 : -1;
      this.fall();
      if (this.t % 3 === 0 && this.onScreen()) this.level.particles.add({ x: this.cx + J.rr(-7, 7), y: this.y + this.h - J.rr(0, 6), vx: J.rr(-1, 1), vy: -0.6, life: 20, color: J.pick(['#ffe0a0', '#e8a458']), size: 1, fade: true });
    }
    contact() {
      const p = this.p;
      if (!playerAlive(p) || !J.overlap(this, p)) return;
      if (p.vy > -6) { p.vy = -9; p.onGround = false; p.jumpHeld = false; p.vx += J.sign(p.cx - this.cx) * 1.5; J.audio.play('jump2'); this.level.particles.burst(p.cx, p.bottom, 10, { color: ['#ffe0a0', '#e8a458'], speed: 2, life: 20, size: 2, fade: true }); }
    }
    hit(k) { if (k === 'star' || k === 'mega') return 'pass'; return 'pass'; }
  }

  // ======================= SPAWN TABLE =======================
  const ENEMIES = {
    bug: Bug, tot: Tot, acorn: Acorn, guard: Guard, gearbot: Gearbot, scarab: Scarab, imp: Imp, penguin: Penguin, yeti: Yeti, golem: Golem, crab: Crab, cactus: Cactus,
    spikeback: Spikeback, worm: Worm, armo: Armo, frog: Frog, bee: Bee, bat: Bat, owl: Owl, gull: Gull, spider: Spider, nimbo: Nimbo, jelly: Jelly, shade: Shade,
    wisp: Wisp, zap: Zap, magma: Magma, puffer: Puffer, icicle: Icicle, snap: Snap, mole: Mole, snake: Snake, thud: Thud, cannon: Cannon, saw: Saw, devil: Devil,
  };
  J.ENEMY_TYPES = Object.keys(ENEMIES);
  // ---- registries: other files add enemies and props without editing this one ----
  J.ENEMIES = ENEMIES;
  const SPAWNERS = {};
  J.SPAWNERS = SPAWNERS;
  // J.registerEnemy('kind', Class)  -> Class is constructed as new Class(level, xPx, yPx, { args, edge })
  J.registerEnemy = (kind, cls) => { ENEMIES[kind] = cls; if (!J.ENEMY_TYPES.includes(kind)) J.ENEMY_TYPES.push(kind); };
  // J.registerSpawn('kind', (level, xPx, yPx, args, room) => entity)  for props / gadgets
  J.registerSpawn = (kind, fn) => { SPAWNERS[kind] = fn; };
  J.ent = { Ent, Coin, CoinPop, Gem, Item, Checkpoint, Goal, Spring, Bouncer, Fan, Geyser, Door, SecretZone, Platform, VineGrow, Light, Waterfall, Proj, Fireball, IceShard, Yoyo, EShot, Bolt, Shockwave, IceCube, Enemy, Walker, Swooper, stompBounce, playerAlive, has, fr };

  J.spawnEntity = (level, room, s) => {
    const parts = s.spec.split(':');
    const kind = parts[0], args = parts.slice(1);
    const x = s.x * TS, y = s.y * TS;
    const opts = { args, edge: args.includes('edge') };
    if (ENEMIES[kind]) { const e = new ENEMIES[kind](level, x, y, opts); if (args.includes('r')) e.dir = 1; return e; }
    if (SPAWNERS[kind]) return SPAWNERS[kind](level, x, y, args, room);
    switch (kind) {
      case 'coin': return new Coin(level, x, y);
      case 'gem': return new Gem(level, x, y, +args[0] || 0);
      case 'item': return new Item(level, args[0], x + 8, y + 16);
      case 'checkpoint': return new Checkpoint(level, x, y);
      case 'goal': return new Goal(level, x, y);
      case 'spring': return new Spring(level, x, y);
      case 'bounce': return new Bouncer(level, x, y, +args[0] || 3, args[1] || 'red');
      case 'fan': return new Fan(level, x, y, +args[0] || 7);
      case 'geyser': return new Geyser(level, x, y, +args[0] || 6, +args[1] || 180, +args[2] || 0);
      case 'secretzone': return new SecretZone(level, x, y);
      case 'torch': return new Light(level, x, y, 'torch');
      case 'crystal': return new Light(level, x, y, 'crystal');
      case 'waterfall': return new Waterfall(level, x, y, +args[0] || 6, +args[1] || 2, args[2]);
      case 'plat': {
        // plat:mode:range:w:speed:phase:style   e.g. plat:h:4:3  plat:fall::2  plat:v:5:3:1:0:cloud
        const [mode, range, w, speed, phase, style] = args;
        return new Platform(level, x, y, { mode, range: +range || 3, w: +w || 3, speed: (+speed || 1) * 0.02, phase: +phase || 0, style: style || undefined });
      }
      case 'boss': return J.makeBoss ? J.makeBoss(level, args[0], x, y) : null;
      default: console.warn('unknown spawn', s.spec); return null;
    }
  };
  J.EShotClass = EShot;
})();
