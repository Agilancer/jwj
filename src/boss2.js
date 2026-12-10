'use strict';
/* Bosses: Queen Thornelia, Maestro Phantasmo, Jester Jangles.
   Each is a three-phase set piece (hp 6: phases change at 4 and 2 hp left) built as a puppet of
   many sprite parts. Rules shared by all three:
   - every attack is telegraphed (pose + sound + particles) and has one consistent dodge;
   - a punish window follows each attack sequence: STOMP the exposed weak point;
   - attack abilities (hitByPower / projectiles) deal 1 damage ONLY during that same window,
     and are deflected at any other time; 50 frames of invulnerability follow every hit. */
(() => {
  const TS = J.TILE, A = J.art, R = J.RoomBuilder;
  const { SOLID, T } = J.tiles;
  const TAU = Math.PI * 2;
  const alive = (p) => p.state !== 'dead' && p.state !== 'win' && p.state !== 'door';
  const lerp = J.lerp, clamp = J.clamp;
  J.BOSS_ARENAS = J.BOSS_ARENAS || {};

  // first floor (solid or one-way) at or below y in column x
  const floorBelow = (room, x, y) => {
    const tx = Math.floor(x / TS);
    for (let ty = Math.max(0, Math.floor(y / TS)); ty < room.h; ty++) { const t = room.tileAt(tx, ty); if (SOLID.has(t) || t === T.ONEWAY) return ty * TS; }
    return room.pxH;
  };
  const hurtBox = (p, b) => { if (alive(p) && p.iframes === 0 && !(p.invincible > 0) && J.overlap(b, p)) p.hurt(b); };
  const star = (ctx, x, y, c = '#ffe27a') => { ctx.fillStyle = '#2a1631'; ctx.fillRect(x - 2, y - 1, 5, 3); ctx.fillRect(x - 1, y - 2, 3, 5); ctx.fillStyle = c; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); };
  const dizzyStars = (ctx, x, y, t, r = 14) => { for (let i = 0; i < 3; i++) { const a = t * 0.12 + i * TAU / 3; if (Math.sin(a) < 0.2 || true) star(ctx, Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * 4), i === 1 ? '#ffffff' : '#ffe27a'); } };

  class StageBoss extends J.Boss {
    constructor(level, x, y, w, h) { super(level, x, y, w, h); this.hp = this.maxHp = 6; this.seq = 0; this.shown = 1; }
    get phase() { return this.hp > 4 ? 1 : this.hp > 2 ? 2 : 3; }
    get vulnerable() { return false; }
    // abilities: one point of damage, only while the weak point is exposed
    hitByPower(kind, dmg, src) {
      if (this.mode === 'dead' || this.mode === 'wait' || this.dying) return false;
      if (!this.vulnerable || this.iframes > 0) {
        if (this.t - (this.lastBlock || -99) > 8) { this.lastBlock = this.t; J.audio.play('bump'); this.level.particles.burst(src ? src.cx : this.cx, src ? src.cy : this.cy, 4, { color: ['#ffffff', '#ffe27a'], speed: 1.5, life: 10, size: 1 }); }
        return false;
      }
      this.takeHit();
      return true;
    }
    hit(kind, src) { return this.hitByPower(kind, 1, src) ? 'hit' : 'block'; }
    onHit() { this.setMode(this.phase !== this.shown ? 'transform' : 'hurt'); }
    part(ctx, name, x, y, o = {}) {
      if (this.flash > 0 && this.flash % 6 < 3) o = Object.assign({}, o, { sil: '#ffffff', variant: undefined });
      A.draw(ctx, name, Math.round(x), Math.round(y), o);
    }
    // the common end of every death scene
    finishDeath(coinsAt) {
      const L = this.level, c = coinsAt || { x: this.cx, y: this.y };
      J.audio.play('secret');
      L.particles.burst(c.x, c.y, 50, { color: ['#ffffff', '#ffe27a', '#8ee0ff', '#ff9ad8'], speed: 5, life: 70, size: 2, fade: true, drag: 0.94 });
      for (let i = 0; i < 12; i++) L.add(new J.Coin(L, c.x - 6, c.y, { loose: true, vx: J.rr(-2.5, 2.5), vy: J.rr(-6, -3), life: 400 }));
      this.spawnGoal();
      this.dead = true;
      L.bossMode = false; L.boss = null;
      J.audio.playSong(L.def.music);
    }
    boom(x, y, big) {
      const L = this.level;
      L.particles.burst(x, y, big ? 18 : 10, { color: ['#ffffff', '#ffe27a', '#ff8a2a', this.hurtColor], speed: big ? 4 : 3, life: 30, size: 3, fade: true, shrink: true, drag: 0.9 });
      L.particles.add({ type: 'ring', x, y, r0: 2, r1: big ? 30 : 18, life: 14, color: '#ffffff' });
      J.audio.play('break'); L.shake(big ? 5 : 3, 8);
    }
  }

  // =====================================================================================
  // QUEEN THORNELIA  (kind 'thornelia')
  // The entity rectangle is her HEAD (the weak point); the rooted bulb is a second hurt box.
  // =====================================================================================
  A.variant('th_p2', { p: '#7a1a1a', q: '#d0401e', r: '#ff8a2a', s: '#ffd060', t: '#fff6c0' });
  A.variant('th_p3', { p: '#2a1050', q: '#5a2aa0', r: '#9a5ae8', s: '#d0a8ff', t: '#f4e8ff' });

  class ThornVine extends J.Ent {
    constructor(level, x, gy, delay, height, warn = 50) { super(level, x - 6, gy, 12, 0); this.gx = x; this.gy = gy; this.delay = delay; this.H = height; this.warn = warn; this.alwaysAwake = true; this.k = 0; }
    update() {
      this.t++; const L = this.level, t = this.t - this.delay;
      if (t < 0) return;
      if (t === 0) J.audio.play('crumble');
      if (t < this.warn) { if (t % 4 === 0) L.particles.add({ x: this.gx + J.rr(-9, 9), y: this.gy - 1, vx: J.rr(-0.6, 0.6), vy: J.rr(-1.8, -0.6), g: 0.12, life: 18, color: J.pick(['#9c6436', '#6a3c22', '#cc9a5c']), size: 2 }); return; }
      const u = t - this.warn;
      if (u === 0) { J.audio.play('vine'); L.shake(2, 6); L.dust(this.gx, this.gy, 5); }
      this.k = u < 7 ? u / 7 : u < 52 ? 1 : Math.max(0, 1 - (u - 52) / 14);
      if (u > 66) { this.dead = true; return; }
      this.h = Math.round(this.H * this.k); this.y = this.gy - this.h;
      if (this.h > 6 && u < 56) hurtBox(this.p, this);
    }
    draw(ctx, cx, cy) {
      const t = this.t - this.delay; if (t < 0) return;
      const X = Math.round(this.gx - cx), Y = Math.round(this.gy - cy);
      if (t < this.warn) { A.draw(ctx, t % 8 < 4 ? 'th_mound1' : 'th_mound2', X + (t % 4 < 2 ? 1 : -1), Y); return; }
      const h = Math.round(this.H * this.k);
      ctx.save(); ctx.beginPath(); ctx.rect(X - 16, Y - h - 4, 32, h + 4); ctx.clip();
      const top = Y - h;
      for (let y = top + 18, i = 0; y < Y + 16; y += 16, i++) A.draw(ctx, 'th_vine', X + Math.round(Math.sin(this.t * 0.2 + i) * 1), y + 16, { flip: i % 2 === 1 });
      A.draw(ctx, 'th_vinetip', X + Math.round(Math.sin(this.t * 0.2 - 1) * 1), top + 20);
      ctx.restore();
      A.draw(ctx, 'th_mound2', X, Y);
    }
  }

  // biting bud: sprouts from a seed pod, toddles after Jamie, wilts after a while. One stomp.
  class BitingBud extends J.ent.Walker {
    constructor(l, x, y, o = {}) { super(l, x, y, { kind: 'thornbud', w: 14, h: 14, frames: ['th_bud1', 'th_bud2', 'th_bud1', 'th_bud3'], animRate: 8, flat: 'th_bud_flat', speed: 0.5, score: 200 }); this.life = (o && o.life) || 0; this.noBob = true; this.grow = 0; }
    think() {
      if (this.grow < 16) { this.grow++; this.fall(); return; }
      if (this.t % 50 === 1) this.facePlayer();
      this.walk();
      if (this.life && this.t > this.life) { this.dead = true; this.level.particles.burst(this.cx, this.cy, 8, { color: ['#7cd048', '#c8f47a', '#ee5c78'], speed: 1.6, life: 22, size: 2, fade: true }); }
    }
    contact() { if (this.grow >= 16) super.contact(); }
    draw(ctx, cx, cy) {
      if (this.life && this.t > this.life - 90 && this.t % 6 < 3 && !this.dying) return;
      if (this.grow < 16 && !this.flatT && !this.dying) { const k = 0.3 + 0.7 * J.ease.outBack(this.grow / 16); this.spr(ctx, 'th_bud1', cx, cy, { flip: this.dir < 0, sx: k, sy: k }); return; }
      super.draw(ctx, cx, cy);
    }
  }
  J.registerEnemy('thornbud', BitingBud);

  class SeedPod extends J.Ent {
    constructor(level, x, y, tx, frames, boss) {
      super(level, x - 5, y - 5, 10, 10); this.alwaysAwake = true; this.boss = boss;
      this.ty = floorBelow(level.room, tx, y); this.tx = tx; this.g = 0.11;
      this.vx = (tx - x) / frames; this.vy = (this.ty - 6 - y) / frames - 0.5 * this.g * frames;
    }
    update() {
      this.t++; const L = this.level;
      this.vy += this.g; this.x += this.vx; this.y += this.vy;
      hurtBox(this.p, this);
      if (this.t % 4 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 12, color: J.pick(['#c8f47a', '#7cd048']), size: 2, fade: true, shrink: true });
      if (this.vy > 0 && this.y + this.h >= this.ty) {
        this.dead = true; J.audio.play('sprout'); L.dust(this.cx, this.ty, 5);
        L.particles.burst(this.cx, this.ty - 4, 8, { color: ['#cc9a5c', '#9c6436', '#fff6a8'], speed: 2, life: 20, size: 2, g: 0.15 });
        const buds = L.entities.filter((e) => e.kindE === 'thornbud' && !e.dead && !e.dying && !e.flatT).length;
        if (buds < 3) { const b = new BitingBud(L, this.cx - 8, this.ty - 16, { life: 620 }); b.awake = true; L.add(b); }
      }
    }
    draw(ctx, cx, cy) {
      const gx = Math.round(this.tx - cx), gy = Math.round(this.ty - cy), k = clamp(1 - (this.ty - this.y) / 120, 0.2, 1), w = Math.round(3 + 5 * k);
      ctx.fillStyle = 'rgba(20,10,30,0.4)'; ctx.fillRect(gx - w, gy - 2, w * 2, 2);
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.floor(this.t / 5) * Math.PI / 2); A.draw(ctx, 'th_pod', 0, 7); ctx.restore();
    }
  }

  class PollenCloud extends J.Ent {
    constructor(level, x, y, tx, ty) { super(level, x - 8, y - 7, 16, 14); this.alwaysAwake = true; this.sx = x; this.sy = y; this.tx = tx; this.ty = ty; this.life = 400; this.ph = Math.random() * 6; }
    update() {
      this.t++; const L = this.level, k = Math.min(1, this.t / 260), e = J.ease.outQuad(k);
      this.x = lerp(this.sx, this.tx, e) - 8 + Math.sin(this.t * 0.04 + this.ph) * 10; this.y = lerp(this.sy, this.ty, e) - 7 + Math.sin(this.t * 0.07 + this.ph) * 6;
      if (this.t > 24 && this.t < this.life - 30) hurtBox(this.p, this);
      if (this.t % 6 === 0) L.particles.add({ x: this.cx + J.rr(-9, 9), y: this.cy + J.rr(-7, 7), vy: 0.25, life: 26, color: J.pick(['#ffe23e', '#fff6a8', '#ff8a1e']), size: 1, fade: true });
      if (this.t > this.life) this.dead = true;
    }
    draw(ctx, cx, cy) {
      const a = this.t < 24 ? this.t / 24 : this.t > this.life - 30 ? (this.life - this.t) / 30 : 1;
      if (a < 1 && this.t % 4 < 2) return;
      A.draw(ctx, Math.floor(this.t / 12) % 2 ? 'th_pollen1' : 'th_pollen2', Math.round(this.cx - cx), Math.round(this.cy - cy));
    }
  }

  class Thornelia extends StageBoss {
    constructor(level, x, y) {
      super(level, x, y, 30, 26);
      this.name = 'QUEEN THORNELIA'; this.sub = 'EMPRESS OF THE WHISPERING WILDS';
      this.hurtColor = '#ff9ad8';
      this.base = { x: x + 8 - 22, y: y + 16 - 24, w: 44, h: 24, vx: 0, vy: 0 };
      this.hx = x + 8; this.hy = y + 16 - 14; this.rise = 0; this.flare = 0; this.rooted = true; this.petals = 12; this.sq = 1;
      this.sync();
    }
    get bx() { return this.base.x + 22; }
    get gy() { return this.base.y + 24; }
    get vulnerable() { return this.mode === 'stuck'; }
    sync() { this.x = this.hx - 15; this.y = this.hy - 13; }
    fall() {}
    rest() { return [this.bx + this.dir * 20 + Math.sin(this.t * 0.031) * 7, this.gy - (this.rooted ? 86 : 94) + Math.sin(this.t * 0.057) * 4]; }
    headTo(tx, ty, k = 0.08) { this.hx += (tx - this.hx) * k; this.hy += (ty - this.hy) * k; }
    next() {
      const S = this.phase === 1 ? ['vines', 'pods', 'lunge'] : this.phase === 2 ? ['pollen', 'vines', 'pods', 'lunge'] : ['leap', 'vines', 'leap', 'lunge'];
      this.setMode(S[this.seq++ % S.length]);
    }
    vines(delay, offs, height) {
      const L = this.level, px = clamp(this.p.cx, 28, L.room.pxW - 28);
      for (const o of offs) {
        const x = clamp(px + o, 24, L.room.pxW - 24);
        if (Math.abs(x - this.bx) < 30) continue; // never through her own bulb
        L.add(new ThornVine(L, x, floorBelow(L.room, x, this.gy - 8), delay, height));
      }
    }
    act() {
      const L = this.level, p = this.p, ph = this.phase, b = this.base;
      const [rx, ry] = this.rest();
      this.flare = Math.max(0, this.flare - 0.02);
      if (!this.rooted) { b.vy = Math.min(b.vy + 0.35, 7); J.phys.moveX(b, L.room); J.phys.moveY(b, L.room); b.x = clamp(b.x, TS, L.room.pxW - TS - b.w); }
      if (this.waves > 0 && --this.waves === 0) { L.add(new J.Shockwave(L, b.x - 6, this.gy, -1)); L.add(new J.Shockwave(L, b.x + b.w + 6, this.gy, 1)); }
      switch (this.mode) {
        case 'intro':
          this.facePlayer();
          this.rise = J.ease.outBack(clamp((this.mt - 20) / 50, 0, 1));
          this.headTo(rx, lerp(this.gy - 14, ry, this.rise), 0.3);
          if (this.mt === 20) { J.audio.play('vine'); L.shake(3, 20); }
          if (this.mt < 70 && this.mt % 3 === 0) L.particles.add({ x: this.bx + J.rr(-26, 26), y: this.gy - 2, vx: J.rr(-1, 1), vy: J.rr(-2.5, -1), g: 0.15, life: 24, color: J.pick(['#9c6436', '#6a3c22', '#3c9c3e']), size: 2 });
          if (this.mt === 80) { J.audio.play('roar'); L.shake(5, 36); this.flare = 1.6; }
          if (this.mt > 140) this.setMode('idle');
          break;
        case 'idle':
          this.facePlayer(); this.headTo(rx, ry);
          if (!this.rooted) { b.vx = Math.abs(p.cx - this.bx) > 70 ? J.sign(p.cx - this.bx) * 0.55 : 0; if (b.vx && this.t % 22 === 0) { J.audio.play('step'); L.shake(1, 4); L.dust(this.bx - this.dir * 20, this.gy, 2); } }
          if (this.mt > (ph === 1 ? 70 : ph === 2 ? 55 : 80)) { b.vx = 0; this.next(); }
          break;
        case 'vines': {
          // leaves plunge into the soil; the ground rumbles where thorn vines will erupt
          this.headTo(this.bx + this.dir * 12, ry + 16 + (this.mt % 6 < 3 ? 1 : 0), 0.1);
          if (this.mt === 1) { J.audio.play('roar'); this.vines(8, ph === 1 ? [0, -72, 72] : [0, -56, 56, 112, -112], 58); }
          if (this.mt === 62) this.vines(8, ph === 1 ? [-36, 36] : [-28, 28, 84, -84], 58);
          if (ph === 3 && this.mt === 120) this.vines(4, [0, -44, 44, 88, -88], 58);
          if (this.mt % 9 === 0 && this.mt < 120) L.shake(1, 5);
          if (this.mt > (ph === 3 ? 230 : 185)) this.setMode('idle');
          break;
        }
        case 'pods': {
          // rears back, cheeks full, then spits seed pods that sprout into biting buds
          const n = ph === 1 ? 2 : 3, per = 34, k = this.mt % per, i = Math.floor(this.mt / per);
          this.facePlayer();
          this.headTo(rx - this.dir * (k < 22 ? 12 : -6), ry - (k < 22 ? 8 : 0), 0.2);
          if (i >= 1 && i <= n && k === 22) {
            const tx = clamp(i === 1 ? p.cx : this.bx + (i === 2 ? -1 : 1) * this.dir * (70 + i * 22), 28, L.room.pxW - 28);
            L.add(new SeedPod(L, this.hx + this.dir * 18, this.hy + 2, tx, 84, this));
            J.audio.play('cannon'); this.flare = 0.6;
            L.particles.burst(this.hx + this.dir * 18, this.hy + 2, 6, { color: ['#c8f47a', '#ffffff'], speed: 2, life: 14, size: 2, fade: true });
          }
          if (this.mt > per * (n + 1) + 20) this.setMode('idle');
          break;
        }
        case 'pollen': {
          // shakes her petals (yellow dust), then three slow pollen clouds drift out
          const shake = this.mt < 50;
          this.headTo(rx + (shake ? (this.mt % 8 < 4 ? 5 : -5) : 0), ry - 6, 0.25);
          if (this.mt === 1) J.audio.play('magnet');
          if (shake && this.mt % 3 === 0) L.particles.add({ x: this.hx + J.rr(-24, 24), y: this.hy + J.rr(-22, 22), vy: 0.4, life: 24, color: J.pick(['#ffe23e', '#fff6a8']), size: 2, fade: true });
          if (this.mt === 50 || this.mt === 75 || this.mt === 100) {
            const i = (this.mt - 50) / 25, tx = clamp(i === 0 ? p.cx : p.cx + (i === 1 ? -80 : 80), 30, L.room.pxW - 30);
            L.add(new PollenCloud(L, this.hx, this.hy, tx, this.gy - 22 - i * 16)); J.audio.play('pop'); this.flare = 0.8;
          }
          if (this.mt > 130) this.setMode('idle');
          break;
        }
        case 'leap': {
          // (uprooted) squats on her roots, then leaps at Jamie; the landing sends out shockwaves
          this.headTo(rx, ry + (this.mt < 34 ? 12 : -4), 0.2);
          if (this.mt < 34) { b.vx = 0; this.facePlayer(); this.sq = 1 - 0.25 * Math.min(1, this.mt / 20); if (this.mt === 1) J.audio.play('roar'); if (this.mt % 5 === 0) L.dust(this.bx + J.rr(-24, 24), this.gy, 1); break; }
          if (this.mt === 34) { this.sq = 1.15; b.vy = -7.4; b.vx = clamp((p.cx - this.bx) / 46, -3, 3); b.onGround = false; J.audio.play('jump2'); }
          if (b.onGround && this.mt > 40) {
            this.sq = 0.8; b.vx = 0; L.shake(7, 22); J.audio.play('pound'); L.hitstop(4); this.waves = 8;
            L.dust(b.x, this.gy, 8, -1); L.dust(b.x + b.w, this.gy, 8, 1);
            this.setMode('land');
          }
          break;
        }
        case 'land':
          this.sq = lerp(this.sq, 1, 0.15); this.headTo(rx, ry + 8, 0.15);
          if (this.mt > 40) { this.sq = 1; this.setMode('idle'); }
          break;
        case 'lunge': {
          // rears up high, quivers, then slams her head down where Jamie stood: stuck = stomp window
          const wind = ph === 3 ? 44 : 54;
          if (this.mt < wind) {
            if (this.mt < wind - 16) { this.facePlayer(); this.tx = clamp(p.cx, this.bx - 168, this.bx + 168); if (Math.abs(this.tx - this.bx) < 44) this.tx = this.bx + this.dir * 44; this.ty = floorBelow(L.room, this.tx, Math.min(p.y + p.h - 2, this.gy - 8)) - 12; }
            this.headTo(this.bx - this.dir * 10 + (this.mt % 4 < 2 ? 2 : -2), this.gy - 124, 0.14);
            if (this.mt === 1) { J.audio.play('roar'); this.flare = 1.2; }
            if (this.mt % 5 === 0) L.particles.add({ x: this.hx + J.rr(-20, 20), y: this.hy + J.rr(-20, 10), vy: -1, life: 16, color: '#ffffff', size: 2, fade: true, shrink: true });
          } else if (this.mt < wind + 9) {
            const k = (this.mt - wind + 1) / 9; if (this.mt === wind) { this.sx0 = this.hx; this.sy0 = this.hy; J.audio.play('dash'); }
            this.hx = lerp(this.sx0, this.tx, k * k); this.hy = lerp(this.sy0, this.ty, k * k);
          } else {
            this.hx = this.tx; this.hy = this.ty;
            L.shake(7, 22); L.hitstop(5); J.audio.play('thud'); L.dust(this.hx - 14, this.hy + 12, 8, -1); L.dust(this.hx + 14, this.hy + 12, 8, 1);
            L.particles.burst(this.hx, this.hy + 8, 12, { color: ['#cc9a5c', '#9c6436', '#ffffff'], speed: 3, angle: -Math.PI / 2, spread: 2.4, g: 0.2, life: 30, size: 2 });
            hurtBox(p, this); // the slam itself still bites
            this.setMode('stuck'); if (!this.toldStuck) { this.toldStuck = true; L.flashMessage('HER HEAD IS STUCK!'); }
          }
          break;
        }
        case 'stuck':
          if (this.mt % 20 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.hx + J.rr(-12, 12), y: this.hy - 16, vy: -0.5, life: 20, fade: true });
          if (this.mt > (ph === 1 ? 190 : ph === 2 ? 160 : 135)) { this.setMode('recover'); J.audio.play('roar'); }
          break;
        case 'recover':
          this.headTo(rx, ry, 0.07); if (this.mt > 45) this.setMode('idle');
          break;
        case 'hurt':
          this.headTo(this.bx - this.dir * 14 + J.rr(-3, 3), this.gy - 112, 0.16);
          if (this.mt % 6 === 0) this.shed();
          if (this.mt > 50) this.setMode('idle');
          break;
        case 'transform':
          // phase change: thrash, shed and re-bloom in new colours; at phase 3 she tears herself out of the ground
          this.headTo(this.bx + Math.sin(this.mt * 0.3) * 26, this.gy - 108 + Math.cos(this.mt * 0.45) * 8, 0.2);
          if (this.mt % 5 === 0 && this.mt < 60) this.shed();
          if (this.mt === 2) J.audio.play('roar');
          if (this.mt < 60 && this.mt % 8 === 0) L.shake(3, 8);
          if (this.mt === 60) {
            this.shown = this.phase; this.flare = 2; this.flash = 24; J.audio.play('giant'); L.shake(6, 30);
            L.particles.add({ type: 'ring', x: this.hx, y: this.hy, r0: 6, r1: 70, life: 22, color: '#ffffff' });
            if (this.shown === 3 && this.rooted) {
              this.rooted = false; b.vy = -5; b.onGround = false; J.audio.play('break');
              for (let i = 0; i < 14; i++) L.particles.add({ type: 'debris', x: this.bx + J.rr(-30, 30), y: this.gy - 4, vx: J.rr(-2.5, 2.5), vy: J.rr(-5, -2), g: 0.25, life: 50, color: '#9c6436', color2: '#3c2218' });
              L.flashMessage('SHE HAS TORN UP HER ROOTS!');
            }
          }
          if (this.mt > 110) this.setMode('idle');
          break;
        default: break;
      }
      this.sync();
    }
    shed() {
      const k = (Math.random() * 12) | 0, a = k / 12 * TAU;
      this.level.particles.add({ type: 'sprite', sprite: 'th_petal' + k, x: this.hx + Math.cos(a) * 18, y: this.hy + Math.sin(a) * 18, vx: Math.cos(a) * 1.2 + J.rr(-0.4, 0.4), vy: -1, g: 0.06, drag: 0.97, life: 60, fade: true });
    }
    contact() {
      const p = this.p, m = this.mode;
      if (!alive(p) || (m === 'intro' && this.mt < 80)) return;
      if (this.stompCheck(this.vulnerable)) return;
      if (m === 'stuck' || m === 'hurt' || m === 'transform' || m === 'recover') return;
      this.hurtPlayer();
      hurtBox(p, { x: this.base.x + 4, y: this.base.y + 4, w: this.base.w - 8, h: this.base.h - 4 });
    }
    updateDeath() {
      // petals fall one by one, the stalk wilts, then the bulb bursts into a shower of seeds and blossoms
      const L = this.level, t = this.mt;
      if (t < 96) {
        this.hx = this.bx + Math.sin(t * 0.33) * (30 - t * 0.2); this.hy = this.gy - 104 + Math.cos(t * 0.5) * 8;
        if (t % 8 === 0 && this.petals > 0) { this.petals--; this.shed(); J.audio.play('pop'); L.shake(2, 6); L.particles.burst(this.hx, this.hy, 6, { color: ['#ffffff', '#ffbcdc', '#ee76ba'], speed: 2.5, life: 24, size: 2, fade: true }); }
      } else if (t < 150) {
        const k = J.ease.inQuad((t - 96) / 54);
        this.hx = lerp(this.hx, this.bx + this.dir * 46, 0.08); this.hy = lerp(this.gy - 104, this.gy - 12, k);
        if (t === 149) { J.audio.play('thud'); L.shake(5, 14); L.dust(this.hx, this.gy, 10); }
      } else if (t < 200) {
        if (t % 7 === 0) this.boom(this.bx + J.rr(-26, 26), this.gy - J.rr(4, 40), false);
        if (t % 7 === 3) this.boom(this.hx + J.rr(-16, 16), this.hy + J.rr(-12, 8), false);
      } else if (t === 200) {
        this.boom(this.bx, this.gy - 20, true); this.boom(this.hx, this.hy, true); L.shake(8, 30); this.gone = true;
        for (let i = 0; i < 24; i++) { const k = (Math.random() * 12) | 0; L.particles.add({ type: 'sprite', sprite: 'th_petal' + k, x: this.bx + J.rr(-30, 30), y: this.gy - J.rr(10, 60), vx: J.rr(-2.5, 2.5), vy: J.rr(-5, -1), g: 0.08, drag: 0.97, life: 110, fade: true }); }
        L.particles.burst(this.bx, this.gy - 20, 40, { color: ['#7cd048', '#c8f47a', '#3c9c3e', '#ffd23e'], speed: 5, life: 60, size: 3, g: 0.12, fade: true });
      } else if (t === 236) this.finishDeath({ x: this.bx, y: this.gy - 40 });
      this.sync();
    }
    draw(ctx, cx, cy) {
      if (this.gone) return;
      const m = this.mode, d = this.dir, flip = d < 0;
      const bx = Math.round(this.bx - cx), gy = Math.round(this.gy - cy), hx = Math.round(this.hx - cx), hy = Math.round(this.hy - cy);
      const dead = m === 'dead', wilt = dead && this.mt > 96, low = m === 'stuck' || wilt;
      const shake = (m === 'vines' && this.mt < 120) || (m === 'transform' && this.mt < 60) || (dead && this.mt >= 150) ? (this.t % 4 < 2 ? 1 : -1) : 0;
      // bulb (rooted) or root legs
      const walking = !this.rooted && Math.abs(this.base.vx) > 0.1 && this.base.onGround;
      const bn = this.rooted ? 'th_base' : walking ? (Math.floor(this.t / 11) % 2 ? 'th_legs1' : 'th_legs2') : this.base.onGround === false ? 'th_legs2' : 'th_legs1';
      const o = this.sq !== 1 ? { sx: 2 - this.sq, sy: this.sq } : {};
      this.part(ctx, bn, bx + shake, gy + (walking && Math.floor(this.t / 11) % 2 ? 0 : 0), o);
      if (m === 'wait') return;
      // stalk: a quadratic curve of beads from the bulb to the back of the head
      const x0 = bx, y0 = gy - (this.rooted ? 30 : 38) * this.sq, x2 = hx - d * 10, y2 = hy + 6;
      const lowK = clamp((y2 - (y0 - 60)) / 60, 0, 1);
      const x1 = lerp((x0 + x2) / 2 - d * 16, (x0 + x2) / 2, lowK), y1 = lerp((y0 + y2) / 2, y0 - 54, lowK);
      const len = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1), n = Math.max(4, Math.ceil(len / 5));
      let lx = 0, ly = 0;
      for (let i = 0; i <= n; i++) {
        const u = i / n, v = 1 - u, X = v * v * x0 + 2 * v * u * x1 + u * u * x2, Y = v * v * y0 + 2 * v * u * y1 + u * u * y2;
        if (i % 4 === 2 && i < n - 1) this.part(ctx, 'th_thorn', X + ((i >> 2) % 2 ? 4 : -4), Y, { flip: (i >> 2) % 2 === 0 });
        this.part(ctx, (i >> 1) % 2 ? 'th_seg' : 'th_seg2', X, Y);
        if (i === Math.round(n * 0.42)) { lx = X; ly = Y; }
      }
      // leaf arms
      const lf = low ? 'th_leaf_dn' : m === 'lunge' || m === 'transform' || m === 'hurt' || this.flare > 0.5 ? 'th_leaf_up' : 'th_leaf';
      const bob = Math.round(Math.sin(this.t * 0.09) * 1.5);
      this.part(ctx, lf, lx + 4, ly + bob, {}); this.part(ctx, lf, lx - 4, ly - bob, { flip: true });
      // petal collar behind the head
      const variant = this.shown === 2 ? 'th_p2' : this.shown === 3 ? 'th_p3' : undefined;
      const pcx = hx - d * 4, pcy = hy, vs = low ? 0.55 : 1;
      for (let k = 0; k < 12; k++) {
        if (dead && ((k * 7) % 12) >= this.petals) continue;
        const a = k / 12 * TAU, r = (low ? 7 : 9) + this.flare * 5 + Math.sin(this.t * 0.11 + k * 1.05) * 1.6;
        this.part(ctx, 'th_petal' + k, pcx + Math.cos(a) * r, pcy + Math.sin(a) * r * vs + (low ? 4 : 0), { variant });
      }
      // head
      let hn = 'th_head';
      if (m === 'stuck' || wilt) hn = 'th_head_dizzy';
      else if (m === 'hurt' || dead || (m === 'transform' && this.mt < 60)) hn = 'th_head_hurt';
      else if (m === 'pods') hn = this.mt % 34 >= 22 ? 'th_head_open' : 'th_head_half';
      else if (m === 'lunge') hn = this.mt % 8 < 4 ? 'th_head_open' : 'th_head_half';
      else if (m === 'pollen' || (m === 'intro' && this.mt > 80 && this.mt < 125) || (m === 'transform') || this.flare > 0.9) hn = 'th_head_open';
      else if (m === 'vines' || m === 'leap' || m === 'recover') hn = 'th_head_angry';
      else if (this.t % 170 > 163) hn = 'th_head_blink';
      this.part(ctx, hn, hx + shake, hy, { flip });
      if (m === 'stuck') dizzyStars(ctx, hx, hy - 22, this.t, 16);
    }
  }
  J.registerBoss('thornelia', Thornelia);
  J.BOSS_ARENAS.thornelia = () => {
    const t = new R(34, 16, { theme: 'canopy', music: 'boss', bossGoal: [29, 13] });
    t.fill(0, 0, 33, 1, '#'); t.ground(0, 33, 14); t.fill(0, 0, 0, 15, '#'); t.fill(33, 0, 33, 15, '#');
    t.door(2, 13, {});
    // two one-way boughs: out of reach of the thorn vines, but not of pods, pollen or the lunge
    t.str(5, 10, '----'); t.str(25, 10, '----');
    t.e(17, 13, 'boss:thornelia');
    return t.room();
  };
})();
