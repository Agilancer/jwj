'use strict';
/* Bosses: King Grumble (Level 5) and Baron Gloomhorn (Level 10). */
(() => {
  const TS = J.TILE;
  const { SOLID } = J.tiles;
  const A = J.art;
  const alive = (p) => p.state !== 'dead' && p.state !== 'win' && p.state !== 'door';

  class Boss extends J.Ent {
    constructor(level, x, y, w, h) {
      super(level, x + 8 - w / 2, y + 16 - h, w, h);
      this.enemy = true; this.isBoss = true; this.alwaysAwake = true; this.awake = true;
      this.mode = 'wait'; this.mt = 0; this.dir = -1; this.flash = 0; this.iframes = 0;
      this.dying = false;
    }
    setMode(m) { this.mode = m; this.mt = 0; }
    facePlayer() { this.dir = this.p.cx < this.cx ? -1 : 1; }
    fall() { this.vy = Math.min(this.vy + 0.35, 7); J.phys.moveY(this, this.level.room, this.level); }
    startIntro() {
      const L = this.level;
      L.boss = this; L.bossMode = true;
      L.bossCard = { name: this.name, sub: this.sub, t: 0 };
      J.audio.playSong('boss');
      this.setMode('intro');
    }
    // generic per-frame flow; subclasses implement act()
    update() {
      this.t++; this.mt++;
      if (this.flash > 0) this.flash--;
      if (this.iframes > 0) this.iframes--;
      const L = this.level;
      if (L.bossCard) { L.bossCard.t++; if (L.bossCard.t > 150) L.bossCard = null; }
      if (this.mode === 'wait') { this.fall(); if (this.p.cx > this.level.room.pxW * 0.12 || this.t > 40) this.startIntro(); return; }
      if (this.mode === 'dead') { this.updateDeath(); return; }
      this.act();
      this.contact();
    }
    defeat() {
      const L = this.level;
      this.setMode('dead'); this.dying = true;
      J.audio.stopSong(); J.audio.play('bosshit'); L.hitstop(30); L.shake(6, 40);
      L.popScore(this.cx, this.y, 10000, '#ffe27a');
    }
    updateDeath() {
      const L = this.level;
      if (this.mt % 8 === 0 && this.mt < 120) {
        const x = this.x + Math.random() * this.w, y = this.y + Math.random() * this.h;
        L.particles.burst(x, y, 10, { color: ['#ffffff', '#ffe27a', '#ff8a2a', this.hurtColor || '#d6a8ff'], speed: 3, life: 30, size: 3, fade: true, shrink: true, drag: 0.9 });
        L.particles.add({ type: 'ring', x, y, r0: 2, r1: 20, life: 14, color: '#ffffff' });
        J.audio.play('break'); L.shake(3, 8);
      }
      if (this.mt === 120) {
        J.audio.play('secret');
        L.particles.burst(this.cx, this.cy, 50, { color: ['#ffffff', '#ffe27a', '#8ee0ff', '#ff9ad8'], speed: 5, life: 70, size: 2, fade: true, drag: 0.94 });
        for (let i = 0; i < 12; i++) { const c = new J.Coin(L, this.cx - 6, this.y, { loose: true, vx: J.rr(-2.5, 2.5), vy: J.rr(-6, -3), life: 400 }); L.add(c); }
        this.spawnGoal();
        this.dead = true;
        L.bossMode = false; L.boss = null;
        J.audio.playSong(this.level.def.music);
      }
    }
    spawnGoal() {
      const L = this.level, room = L.room;
      const g = room.def.bossGoal || [room.w - 6, room.baseH - 3];
      const e = J.spawnEntity(L, room, { spec: 'goal', x: g[0], y: g[1] });
      e.room = room; room.entities.push(e);
      L.particles.burst(g[0] * TS + 8, g[1] * TS, 30, { color: ['#ffffff', '#ffe27a'], speed: 3, life: 40, size: 2, fade: true });
      L.flashMessage('RING THE BELL!');
    }
    // stomp helper; returns true if the player bounced on us
    stompCheck(vulnerable) {
      const p = this.p, L = this.level;
      if (!alive(p) || !J.overlap(this, p)) return false;
      const above = (p.vy > 0 || p.poundT > 0) && p.prevBottom <= this.y + 10 + Math.max(0, p.vy - 3);
      if (!above) return false;
      J.stompBounce(p, L, this.cx, this.y);
      p.vy = -7; p.x += J.sign(p.cx - this.cx) * 2;
      if (vulnerable && this.iframes === 0) this.takeHit();
      else { J.audio.play('bump'); L.particles.burst(p.cx, p.bottom, 6, { color: ['#ffffff', '#ffe27a'], speed: 2, life: 14, size: 1 }); }
      return true;
    }
    takeHit() {
      const L = this.level;
      this.hp--; this.flash = 40; this.iframes = 50;
      J.audio.play('bosshit'); L.hitstop(10); L.shake(5, 16);
      L.particles.burst(this.cx, this.y + 6, 20, { color: ['#ffffff', '#ffe27a', this.hurtColor || '#d6a8ff'], speed: 3.5, life: 30, size: 2, fade: true });
      if (this.hp <= 0) this.defeat(); else this.onHit();
    }
    hit(kind) {
      // projectiles bounce off bosses (stomp them!)
      if (kind === 'fire' || kind === 'ice' || kind === 'yoyo') { J.audio.play('bump'); return 'block'; }
      return 'block';
    }
    hurtPlayer() { const p = this.p; if (alive(p) && J.overlap(this, p) && p.iframes === 0 && !(p.invincible > 0)) p.hurt(this); }
    drawSprite(ctx, cx, cy, name, o = {}) {
      const flip = this.dir < 0;
      const X = Math.round(this.cx - cx + (o.ox || 0)), Y = Math.round(this.y + this.h - cy + (o.oy || 0));
      if (this.flash > 0 && this.flash % 6 < 3) { A.draw(ctx, name, X, Y, { flip, sil: '#ffffff' }); return; }
      A.draw(ctx, name, X, Y, { flip });
    }
  }

  // ======================= KING GRUMBLE =======================
  class KingGrumble extends Boss {
    constructor(level, x, y) {
      super(level, x, y, 62, 44);
      this.name = 'KING GRUMBLE'; this.sub = 'TYRANT OF GRUMBLE KEEP';
      this.hp = this.maxHp = 3; this.hurtColor = '#b07ae0';
      this.charges = 0;
    }
    act() {
      const L = this.level, p = this.p;
      const rage = this.maxHp - this.hp; // 0..2
      // landing shockwaves leave a beat after the impact (readable, jumpable)
      if (this.waves > 0 && --this.waves === 0) {
        L.add(new J.Shockwave(L, this.x - 4, this.y + this.h, -1));
        L.add(new J.Shockwave(L, this.x + this.w + 4, this.y + this.h, 1));
      }
      switch (this.mode) {
        case 'intro':
          this.fall(); this.facePlayer();
          if (this.mt === 60) { J.audio.play('roar'); L.shake(4, 30); }
          if (this.mt > 130) this.setMode('walk');
          break;
        case 'walk': {
          this.facePlayer();
          this.vx = this.dir * (0.7 + rage * 0.25);
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.t % 16 === 0 && this.onGround) { J.audio.play('step'); L.dust(this.cx - this.dir * 26, this.y + this.h, 2); }
          if (this.mt > 100 - rage * 25) {
            // final phase: every other attack is a royal belly-hop
            if (rage >= 2 && !this.hopNext) { this.hopNext = true; this.setMode('hop'); }
            else { this.hopNext = false; this.setMode('windup'); }
          }
          break;
        }
        case 'hop': {
          // squat (telegraph), hop toward Jamie, land: floor shockwaves + rocks shaken loose over the ledges
          if (this.mt < 28) {
            this.vx = 0; this.fall(); this.facePlayer();
            if (this.mt % 5 === 0) L.dust(this.cx + J.rr(-24, 24), this.y + this.h, 1);
            if (this.mt === 1) J.audio.play('roar');
            break;
          }
          if (this.mt === 28) { this.vy = -7.2; this.vx = J.clamp((p.cx - this.cx) / 48, -2.8, 2.8); this.onGround = false; J.audio.play('jump2'); }
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.onGround && this.mt > 34) {
            this.vx = 0; L.shake(7, 22); J.audio.play('pound'); L.hitstop(4);
            L.dust(this.x, this.y + this.h, 8, -1); L.dust(this.x + this.w, this.y + this.h, 8, 1);
            this.waves = 8;
            // the ledges are no refuge: one rock over each, warning shadows first
            const ledges = [];
            for (let ty = 2; ty < L.room.h - 2; ty++) for (let tx = 1; tx < L.room.w - 1; tx++) if (L.room.tileAt(tx, ty) === J.tiles.T.ONEWAY && L.room.tileAt(tx - 1, ty) !== J.tiles.T.ONEWAY && L.room.tileAt(tx + 1, ty) === J.tiles.T.ONEWAY) ledges.push(tx * TS + 24);
            ledges.forEach((x, i) => L.add(new RockDrop(L, x, 4 + i * 14)));
            this.setMode('hopland');
          }
          break;
        }
        case 'hopland':
          this.vx = 0; this.fall();
          if (this.mt > 34) this.setMode('windup');
          break;
        case 'windup':
          this.vx = 0; this.fall(); this.facePlayer();
          if (this.mt % 6 === 0) L.particles.add({ x: this.cx + this.dir * 14, y: this.y - 2, vy: -1, vx: -this.dir * 0.5, life: 20, color: '#ffffff', size: 3, fade: true, shrink: true });
          if (this.mt === 1) J.audio.play('roar');
          if (this.mt > 45 - rage * 8) { this.setMode('charge'); this.chargeDir = this.dir; }
          break;
        case 'charge': {
          this.dir = this.chargeDir;
          this.vx = this.dir * (3.0 + rage * 0.5);
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.t % 3 === 0) L.dust(this.cx - this.dir * 30, this.y + this.h, 1, -this.dir);
          if (this.hitWall) {
            J.audio.play('thud'); L.shake(6, 22); L.hitstop(6);
            this.vy = -4; this.vx = -this.dir * 1.5;
            this.setMode('crash');
            if (rage >= 1) this.dropRocks(2 + rage);
          }
          break;
        }
        case 'crash':
          this.x += this.vx; this.vx *= 0.96; this.fall();
          if (this.onGround && this.mt > 10) { this.setMode('flipped'); J.audio.play('thud'); L.dust(this.cx, this.y + this.h, 8); }
          break;
        case 'flipped':
          this.vx = 0; this.fall();
          if (this.mt % 20 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.cx + J.rr(-8, 8), y: this.y - 4, vy: -0.5, life: 20, fade: true });
          if (this.mt > 170 - rage * 30) { this.setMode('recover'); this.vy = -5; J.audio.play('jump2'); }
          break;
        case 'hurt':
          this.fall();
          if (this.mt > 40) { this.setMode('recover'); this.vy = -6; this.vx = -J.sign(p.cx - this.cx) * 2; J.audio.play('roar'); }
          break;
        case 'recover':
          this.x += this.vx; this.vx *= 0.95; this.fall();
          if (this.onGround && this.mt > 8) { this.vx = 0; L.shake(3, 10); this.setMode('walk'); }
          break;
        default: break;
      }
      // keep inside the room
      this.x = J.clamp(this.x, TS, L.room.pxW - TS - this.w);
    }
    dropRocks(n) {
      const L = this.level;
      for (let i = 0; i < n; i++) {
        const x = J.clamp(this.p.cx + J.rr(-90, 90) + (i - n / 2) * 40, TS * 2, L.room.pxW - TS * 2);
        L.add(new RockDrop(L, x, 20 + i * 25));
      }
    }
    onHit() { this.setMode('hurt'); }
    contact() {
      const p = this.p;
      if (!alive(p) || this.mode === 'intro' && this.mt < 60) return;
      const vulnerable = this.mode === 'flipped';
      if (this.stompCheck(vulnerable)) { if (vulnerable && this.mode !== 'dead') this.setMode('hurt'); return; } // the final hit must not undo defeat()
      if (this.mode === 'flipped' || this.mode === 'hurt') return; // harmless when on his back
      this.hurtPlayer();
    }
    draw(ctx, cx, cy) {
      let f = 'king1';
      if (this.mode === 'walk') f = 'king' + (1 + Math.floor(this.t / 8) % 4);
      else if (this.mode === 'windup') f = 'king_windup';
      else if (this.mode === 'charge') f = 'king_charge';
      else if (this.mode === 'hop') f = this.mt < 28 ? 'king_windup' : 'king_charge'; // squat, then airborne
      else if (this.mode === 'hopland') f = this.mt < 8 ? 'king_windup' : 'king1';
      else if (this.mode === 'flipped' || this.mode === 'crash') f = Math.floor(this.t / 6) % 2 ? 'king_flip2' : 'king_flip';
      else if (this.mode === 'hurt' || this.mode === 'dead') f = 'king_hurt';
      if (!A.defs[f]) f = 'king1';
      const shake = this.mode === 'windup' || (this.mode === 'hop' && this.mt < 28) ? (this.t % 4 < 2 ? 1 : -1) : this.mode === 'dead' ? Math.round(J.rr(-2, 2)) : 0;
      this.drawSprite(ctx, cx, cy, f, { ox: shake, oy: this.mode === 'charge' ? (this.t % 6 < 3 ? 0 : -1) : 0 });
    }
  }

  // falling rock with a ground warning shadow
  class RockDrop extends J.Ent {
    constructor(level, x, delay) { super(level, x - 7, -24, 14, 14); this.delay = delay; this.alwaysAwake = true; this.groundY = this.findGround(x); this.warn = 50; }
    findGround(x) {
      const room = this.level.room, tx = Math.floor(x / TS);
      let ty = 0; while (ty < room.h && SOLID.has(room.tileAt(tx, ty))) ty++; // skip the ceiling
      for (; ty < room.h; ty++) if (SOLID.has(room.tileAt(tx, ty))) return ty * TS;
      return room.pxH;
    }
    update() {
      this.t++;
      if (this.t < this.delay) return;
      if (this.warn > 0) { this.warn--; return; }
      this.vy = Math.min(this.vy + 0.35, 7); this.y += this.vy;
      const p = this.p;
      if (alive(p) && J.overlap(this, p)) p.hurt(this);
      if (this.y + this.h >= this.groundY) { this.dead = true; this.level.particles.burst(this.cx, this.groundY, 10, { color: ['#c8b8a8', '#8a7a6a', '#5a4a3a'], speed: 2.5, angle: -Math.PI / 2, spread: 2, g: 0.2, life: 26, size: 2 }); J.audio.play('thud'); this.level.shake(2, 6); }
    }
    draw(ctx, cx, cy) {
      if (this.t < this.delay) return;
      const gx = Math.round(this.cx - cx), gy = Math.round(this.groundY - cy);
      const k = this.warn > 0 ? 1 - this.warn / 50 : 1;
      ctx.fillStyle = 'rgba(20,10,30,0.45)';
      const w = Math.round(4 + 8 * k); ctx.fillRect(gx - w, gy - 2, w * 2, 2);
      if (this.warn > 0) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.floor(this.t / 4) * Math.PI / 2); A.draw(ctx, 'rock', 0, 4, { scale: 2 }); ctx.restore();
    }
  }

  // ======================= BARON GLOOMHORN =======================
  class BaronGloomhorn extends Boss {
    constructor(level, x, y) {
      super(level, x, y, 34, 50); // drawn 68 px tall; the hitbox covers hide, not horns or cape
      this.name = 'BARON GLOOMHORN'; this.sub = 'LORD OF THE MOLTEN CITADEL';
      this.hp = this.maxHp = 5; this.hurtColor = '#ff8a2a';
      this.light = 70; this.seq = 0;
    }
    get rage() { return this.hp <= 2; }
    act() {
      const L = this.level;
      const rage = this.rage;
      if (this.waves > 0 && --this.waves === 0) {
        L.add(new J.Shockwave(L, this.x - 4, this.y + this.h, -1));
        L.add(new J.Shockwave(L, this.x + this.w + 4, this.y + this.h, 1));
      }
      switch (this.mode) {
        case 'intro':
          this.fall(); this.facePlayer();
          if (this.mt === 70) { J.audio.play('roar'); L.shake(5, 40); this.breathFx(); }
          if (this.mt > 140) this.setMode('walk');
          break;
        case 'walk':
          this.facePlayer(); this.vx = this.dir * (rage ? 1.1 : 0.8);
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.t % 14 === 0 && this.onGround) { J.audio.play('step'); L.shake(1, 4); }
          if (this.mt > (rage ? 50 : 80)) this.nextAttack();
          break;
        case 'breath':
          this.vx = 0; this.fall();
          if (this.mt < 30) { this.facePlayer(); if (this.mt % 4 === 0) L.particles.add({ x: this.cx + this.dir * 16, y: this.y + 12, vx: this.dir * 0.3, vy: -0.6, life: 16, color: J.pick(['#ffd860', '#ff7a1e']), size: 2, fade: true, glow: true }); }
          if (this.mt === 30) this.breathFx();
          if (this.mt === 32 || (rage && this.mt === 52)) this.fireSpread(rage ? 5 : 3);
          if (this.mt > (rage ? 80 : 60)) this.setMode('walk');
          break;
        case 'crouch':
          this.vx = 0; this.fall(); this.facePlayer();
          if (this.mt % 6 === 0) L.dust(this.cx + J.rr(-12, 12), this.y + this.h, 1);
          if (this.mt > 36) {
            const dx = J.clamp(this.p.cx - this.cx, -200, 200);
            this.vy = -7.6; this.vx = dx / 52; this.onGround = false; J.audio.play('jump2');
            this.setMode('leap');
          }
          break;
        case 'leap':
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.onGround && this.mt > 5) {
            this.vx = 0; L.shake(7, 22); J.audio.play('pound'); L.hitstop(4);
            L.dust(this.x, this.y + this.h, 8, -1); L.dust(this.x + this.w, this.y + this.h, 8, 1);
            this.waves = 8; // shockwaves roll out a beat after the impact (no more pop on Jamie)
            this.setMode(rage && !this.didDouble ? 'crouch' : 'land');
            this.didDouble = !this.didDouble && rage;
          }
          break;
        case 'land':
          this.fall(); if (this.mt > 30) this.setMode('walk');
          break;
        case 'aim':
          this.vx = 0; this.fall();
          if (this.mt < 10) this.facePlayer();
          if (this.mt % 5 === 0) L.dust(this.cx - this.dir * 8, this.y + this.h, 1, -this.dir);
          if (this.mt === 1) J.audio.play('roar');
          if (this.mt > 34) { this.chargeDir = this.dir; this.setMode('charge'); }
          break;
        case 'charge':
          this.dir = this.chargeDir; this.vx = this.dir * (rage ? 4.2 : 3.4);
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.t % 3 === 0) L.dust(this.cx - this.dir * 14, this.y + this.h, 2, -this.dir);
          if (this.hitWall) {
            J.audio.play('thud'); L.shake(7, 26); L.hitstop(8);
            this.setMode('stuck');
            L.flashMessage('HIS HORNS ARE STUCK!');
          }
          break;
        case 'stuck':
          this.vx = 0; this.fall();
          if (this.mt % 10 === 0) L.particles.add({ x: this.cx + this.dir * 16, y: this.y + this.h - 2, vx: J.rr(-1, 1), vy: -1.5, g: 0.15, life: 24, color: J.pick(['#c8b8a8', '#8a7a6a']), size: 2 });
          if (this.mt > (rage ? 120 : 160)) { this.setMode('free'); this.vy = -5; this.vx = -this.dir * 2; J.audio.play('roar'); L.shake(3, 10); }
          break;
        case 'hurt':
          this.fall();
          if (this.mt > 40) { this.setMode('free'); this.vy = -6; this.vx = -this.dir * 2.5; J.audio.play('roar'); this.breathFx(); }
          break;
        case 'free':
          this.x += this.vx; this.vx *= 0.95; this.fall();
          if (this.onGround && this.mt > 8) { this.vx = 0; this.setMode('walk'); }
          break;
        default: break;
      }
      this.x = J.clamp(this.x, TS, L.room.pxW - TS - this.w);
      if (this.t % 4 === 0) L.particles.add({ x: this.cx + J.rr(-6, 6), y: this.y + J.rr(14, 26), vy: -0.4, life: 18, color: J.pick(['#ffd860', '#ff7a1e']), size: 1, fade: true, glow: true });
    }
    nextAttack() {
      const order = ['breath', 'crouch', 'aim', 'breath', 'aim', 'crouch'];
      const m = order[this.seq++ % order.length];
      this.setMode(m);
    }
    breathFx() { this.level.particles.burst(this.cx + this.dir * 20, this.y + 16, 14, { color: ['#ffd860', '#ff7a1e', '#ff4a1a'], speed: 2.5, angle: this.dir > 0 ? 0 : Math.PI, spread: 1.2, life: 24, size: 2, fade: true, glow: true }); }
    fireSpread(n) {
      const L = this.level, p = this.p;
      const base = Math.atan2(p.cy - (this.y + 16), p.cx - (this.cx + this.dir * 20));
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.22;
        const s = new J.EShot(L, this.cx + this.dir * 22, this.y + 16, Math.cos(a) * 2.6, Math.sin(a) * 2.6, { w: 12, h: 8, frames: A.defs.e_bfire1 ? ['e_bfire1', 'e_bfire2'] : ['fireball0', 'fireball1'], ghost: true, life: 260, light: 34, trail: ['#ffd860', '#ff7a1e'] });
        L.add(s);
      }
      J.audio.play('fire'); L.shake(2, 8);
    }
    onHit() { this.setMode('hurt'); }
    contact() {
      const p = this.p;
      if (!alive(p) || (this.mode === 'intro' && this.mt < 70)) return;
      const vulnerable = this.mode === 'stuck';
      if (this.stompCheck(vulnerable)) { if (vulnerable && this.mode !== 'dead') this.setMode('hurt'); return; }
      if (this.mode === 'stuck' || this.mode === 'hurt') return;
      this.hurtPlayer();
    }
    draw(ctx, cx, cy) {
      let f = 'baron_idle1', o = {};
      switch (this.mode) {
        case 'walk': f = Math.floor(this.t / 12) % 2 ? 'baron_walk1' : 'baron_walk2'; break;
        case 'breath': f = this.mt >= 28 ? 'baron_breath' : 'baron_idle2'; o.ox = this.mt < 28 && this.mt % 4 < 2 ? 1 : 0; break;
        case 'crouch': case 'land': f = 'baron_crouch'; break;
        case 'leap': f = 'baron_jump'; break;
        case 'aim': f = 'baron_crouch'; o.ox = this.mt % 4 < 2 ? 1 : -1; break;
        case 'charge': f = Math.floor(this.t / 5) % 2 ? 'baron_walk1' : 'baron_walk2'; break;
        case 'stuck': f = 'baron_stuck'; o.ox = this.dir * 8 + (this.mt % 8 < 4 ? 1 : 0); break;
        case 'hurt': case 'dead': f = 'baron_hurt'; o.ox = Math.round(J.rr(-1, 1)); break;
        default: f = Math.floor(this.t / 30) % 2 ? 'baron_idle2' : 'baron_idle1';
      }
      if (!A.defs[f]) f = 'king1';
      this.drawSprite(ctx, cx, cy, f, o);
    }
  }

  // registry: other files add bosses with J.registerBoss('kind', Class) -> new Class(level, xPx, yPx)
  J.Boss = Boss;
  J.BOSSES = { king: KingGrumble, baron: BaronGloomhorn };
  J.registerBoss = (kind, cls) => { J.BOSSES[kind] = cls; };
  J.makeBoss = (level, kind, x, y) => new (J.BOSSES[kind] || KingGrumble)(level, x, y);
})();
