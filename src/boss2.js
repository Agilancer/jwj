'use strict';
/* Bosses: Queen Thornelia, Maestro Phantasmo, Jester Jangles.
   Each is a three-phase set piece (hp 6: phases change at 4 and 2 hp left) built as a puppet of
   many sprite parts. Rules shared by all three:
   - every attack is telegraphed (pose + sound + particles) and locks its aim at least 24 frames
     before it lands; each has one consistent dodge;
   - each boss has its OWN way to open a punish window (Thornelia: her bulb opens while she drives
     her roots into the soil; Phantasmo: golden notes stomped back at him, a chandelier dropped on
     him, his bow; Jangles: his own bombs and cannons turned on him, the wire bounced under him,
     the real jack-in-the-box found among decoys); a STOMP on the exposed weak point deals damage;
   - attack abilities (hitByPower / projectiles) deal damage ONLY during the same windows and are
     deflected at any other time; 50 frames of invulnerability follow every hit;
   - text hints appear only after the player has missed the same kind of window twice;
   - every phase is a checkpoint: dying resumes the fight at the current phase from the door,
     with the intro skipped. */
(() => {
  const TS = J.TILE, A = J.art;
  const { SOLID, T } = J.tiles;
  const TAU = Math.PI * 2;
  const alive = (p) => p.state !== 'dead' && p.state !== 'win' && p.state !== 'door';
  const lerp = J.lerp, clamp = J.clamp;

  // first floor (solid or one-way) at or below y in column x
  const floorBelow = (room, x, y) => {
    const tx = Math.floor(x / TS);
    for (let ty = Math.max(0, Math.floor(y / TS)); ty < room.h; ty++) { const t = room.tileAt(tx, ty); if (SOLID.has(t) || t === T.ONEWAY) return ty * TS; }
    return room.pxH;
  };
  // (nothing hurts once the boss is beaten: a vine still rising, a note or a cannonball in the air)
  const hurtBox = (p, b) => { if (alive(p) && p.iframes === 0 && !(p.invincible > 0) && !p.level.bossBeaten && J.overlap(b, p)) p.hurt(b); };
  const star = (ctx, x, y, c = '#ffe27a') => { ctx.fillStyle = '#2a1631'; ctx.fillRect(x - 2, y - 1, 5, 3); ctx.fillRect(x - 1, y - 2, 3, 5); ctx.fillStyle = c; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); };
  // whole-pixel line (Bresenham) and dotted line, for batons, wires and aim lines
  const pxLine = (ctx, x0, y0, x1, y1, dot = 0, ph = 0) => {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, k = ph;
    for (let n = 0; n < 2000; n++) {
      if (!dot || (k++ % dot) < dot / 2) ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  const dizzyStars = (ctx, x, y, t, r = 14) => { for (let i = 0; i < 3; i++) { const a = t * 0.12 + i * TAU / 3; if (Math.sin(a) < 0.2 || true) star(ctx, Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * 4), i === 1 ? '#ffffff' : '#ffe27a'); } };

  class StageBoss extends J.Boss {
    constructor(level, x, y, w, h) { super(level, x, y, w, h); this.hp = this.maxHp = 6; this.seq = 0; this.shown = 1; this.misses = {}; }
    get phase() { return this.hp > 4 ? 1 : this.hp > 2 ? 2 : 3; }
    get vulnerable() { return false; }
    // the box Jamie has to land on during the punish window
    weakBox() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    // damage an ability deals during a punish window (0 = immune). gale and bubble only push.
    powerDmg(kind, dmg) { return kind === 'gale' || kind === 'bubble' ? 0 : kind === 'hammer' ? 2 : dmg; }
    // abilities: damage only while the weak point is exposed
    hitByPower(kind, dmg = 1, src) {
      if (this.mode === 'dead' || this.mode === 'wait' || this.dying) return false;
      const d = this.powerDmg(kind, dmg);
      if (!this.vulnerable || this.iframes > 0 || d <= 0) {
        if (this.t - (this.lastBlock || -99) > 8) { this.lastBlock = this.t; J.audio.play('bump'); this.level.particles.burst(src ? src.cx : this.cx, src ? src.cy : this.cy, 4, { color: ['#ffffff', '#ffe27a'], speed: 1.5, life: 10, size: 1 }); }
        return false;
      }
      this.takeHit(d);
      return true;
    }
    hit(kind, src) { return this.hitByPower(kind, 1, src) ? 'hit' : 'block'; }
    // dmg 1 (stomps, most abilities) or 2 (hammer); one hit never skips a whole phase
    takeHit(dmg = 1) {
      const floor = this.hp > 4 ? 4 : this.hp > 2 ? 2 : 0;
      this.hp -= Math.max(0, Math.min((dmg | 0) - 1, this.hp - floor - 1));
      super.takeHit();
    }
    onHit() {
      if (this.phase !== this.shown) { this.saveCheckpoint(this.phase); this.setMode('transform'); } else this.setMode('hurt');
    }
    // a punish window closed unused: the hint shows on the 2nd miss (and every 3rd after that)
    missed(key, text) {
      const n = this.misses[key] = (this.misses[key] || 0) + 1;
      if (n >= 2 && (n - 2) % 3 === 0) this.level.flashMessage(text);
    }
    // ---- checkpoints: the fight's start and every phase change. A retry respawns Jamie by the
    // door and the boss resumes at that phase with a one-second sting instead of the intro.
    saveCheckpoint(phase) {
      const L = this.level, room = this.room || L.room, d = room.doors && room.doors[0];
      const at = d ? { x: d.x * TS + 8 + 22, y: (d.y + 1) * TS } : room.start ? { x: room.start.x, y: room.start.y } : { x: TS * 3 + 8, y: this.y + this.h };
      L.checkpoint = { room: room.name, x: at.x, y: at.y, fight: true, boss: { kind: this.bossKind, phase } };
    }
    startIntro() {
      const L = this.level, cp = L.checkpoint && L.checkpoint.boss && L.checkpoint.boss.kind === this.bossKind ? L.checkpoint.boss : null;
      if (cp && cp.beaten) { this.dead = true; this.spawnGoal(); return; } // beaten already, died before the bell
      super.startIntro();
      // the arena's song (e.g. 'boss2') carries on through the intro card instead of switching to 'boss'
      const s = L.room.def.music; if (s && s !== 'boss' && J.audio.SONGS && J.audio.SONGS[s]) J.audio.playSong(s);
      if (cp && cp.phase) {
        // a retry: no name card, no roar; resume() starts the act loop so the first attack comes
        // about 40 frames after the respawn
        L.bossCard = null;
        this.hp = cp.phase === 3 ? 2 : cp.phase === 2 ? 4 : 6; this.shown = cp.phase; this.seq = 0;
        this.flash = 16;
        this.resume(cp.phase);
      } else this.saveCheckpoint(1);
    }
    // set up the stage for a phase without the transformation beat (subclasses)
    resume() {}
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
      if (L.checkpoint && L.checkpoint.boss && L.checkpoint.boss.kind === this.bossKind) L.checkpoint.boss.beaten = true;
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
  // The entity rectangle is her HEAD; the bulb at her base is a second hurt box. Her weak point is
  // the heart inside the bulb: it splits open only while she drives her roots into the soil (the
  // vine attack), and then the entity rectangle moves onto the open bulb.
  // =====================================================================================
  A.variant('th_p2', { p: '#7a1a1a', q: '#d0401e', r: '#ff8a2a', s: '#ffd060', t: '#fff6c0' });
  A.variant('th_p3', { p: '#2a1050', q: '#5a2aa0', r: '#9a5ae8', s: '#d0a8ff', t: '#f4e8ff' });

  class ThornVine extends J.Ent {
    constructor(level, x, gy, delay, height, warn = 50) { super(level, x - 6, gy, 12, 0); this.gx = x; this.gy = gy; this.delay = delay; this.H = height; this.warn = warn; this.alwaysAwake = true; this.k = 0; this.bossHazard = true; }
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
    constructor(l, x, y, o = {}) { super(l, x, y, { kind: 'thornbud', w: 14, h: 14, frames: ['th_bud1', 'th_bud2', 'th_bud1', 'th_bud3'], animRate: 8, flat: 'th_bud_flat', speed: 0.5, score: 200 }); this.life = (o && o.life) || 0; this.noBob = true; this.grow = 0; this.bossHazard = true; }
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
      super(level, x - 5, y - 5, 10, 10); this.alwaysAwake = true; this.boss = boss; this.bossHazard = true;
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
    constructor(level, x, y, tx, ty) { super(level, x - 8, y - 7, 16, 14); this.alwaysAwake = true; this.sx = x; this.sy = y; this.tx = tx; this.ty = ty; this.life = 400; this.ph = Math.random() * 6; this.bossHazard = true; }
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
      this.bossKind = 'thornelia'; this.open = false; this.openT = 0;
      this.sync();
    }
    get bx() { return this.base.x + 22; }
    get gy() { return this.base.y + 24; }
    get vulnerable() { return this.open; }
    setMode(m) { super.setMode(m); this.open = false; }
    // the open bulb (the weak point): rooted, its top is 30 px up; on root legs, 38
    bulbBox() { const top = this.rooted ? 30 : 38; return { x: this.bx - 14, y: this.gy - top, w: 28, h: top - 6 }; }
    weakBox() { return this.bulbBox(); }
    sync() {
      if (this.open) { const b = this.bulbBox(); this.x = b.x; this.y = b.y; this.w = b.w; this.h = b.h; }
      else { this.x = this.hx - 15; this.y = this.hy - 13; this.w = 30; this.h = 26; }
    }
    // fire burns her: 2 damage
    powerDmg(kind, dmg) { return kind === 'fire' ? 2 : super.powerDmg(kind, dmg); }
    resume(ph) {
      if (ph === 3) this.rooted = false;
      this.hy = this.gy - 60; this.setMode('idle'); this.mt = (ph === 1 ? 46 : 40) - 40;
    }
    fall() {}
    rest() { return [this.bx + this.dir * 20 + Math.sin(this.t * 0.031) * 7, this.gy - (this.rooted ? 86 : 94) + Math.sin(this.t * 0.057) * 4]; }
    headTo(tx, ty, k = 0.08) { this.hx += (tx - this.hx) * k; this.hy += (ty - this.hy) * k; }
    next() {
      // every other act is the vine channel (the opening): at most ~6 s between openings
      const S = this.phase === 1 ? ['vines', 'pods', 'vines', 'lunge'] : this.phase === 2 ? ['vines', 'pollen', 'vines', 'pods', 'vines', 'lunge'] : ['vines', 'leap', 'vines', 'lunge'];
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
          if (this.mt > (ph === 1 ? 46 : 40)) { b.vx = 0; this.next(); }
          break;
        case 'vines': {
          // she drives her roots into the soil (head thrown back, leaves down): rumbling mounds mark
          // where thorn vines will erupt under Jamie. While she channels the second wave her bulb
          // splits open and the heart glows: THE OPENING. From phase 2 two guard vines flank the bulb
          // late in the window, so the stomp has to come early.
          const o0 = 64, o1 = ph === 1 ? 176 : ph === 2 ? 166 : 156, back = this.mt >= o0 - 14 && this.mt < o1;
          b.vx = 0;
          if (back) this.headTo(this.bx - this.dir * 28 + (this.mt % 6 < 3 ? 1 : -1), this.gy - 120, 0.1);
          else this.headTo(this.bx + this.dir * 12, ry + 16 + (this.mt % 6 < 3 ? 1 : 0), 0.1);
          if (this.mt === 1) { J.audio.play('roar'); this.vines(8, ph === 1 ? [0, -72, 72] : [0, -56, 56, 112, -112], 58); }
          if (this.mt === 62) {
            this.vines(8, ph === 1 ? [-36, 36] : [-28, 28, 84, -84], 58);
            if (ph > 1) for (const d of [-1, 1]) L.add(new ThornVine(L, this.bx + d * 38, this.gy, 20, 52));
          }
          if (this.mt === o0) {
            this.open = true; this.openT = 0; J.audio.play('sprout'); J.audio.play('secret'); this.flare = 1;
            const h = this.gy - (this.rooted ? 20 : 28);
            L.particles.add({ type: 'ring', x: this.bx, y: h, r0: 4, r1: 30, life: 16, color: '#ffffff' });
            L.particles.burst(this.bx, h, 12, { color: ['#ffffff', '#ffbcdc', '#ffd23e'], speed: 2.2, angle: -Math.PI / 2, spread: 2, life: 26, size: 2, g: 0.05, fade: true });
          }
          if (this.open) {
            this.openT++;
            if (this.openT % 5 === 0) L.particles.add({ x: this.bx + J.rr(-8, 8), y: this.gy - (this.rooted ? 24 : 32), vy: -0.7, life: 22, color: J.pick(['#ffffff', '#ffd23e', '#ffbcdc']), size: 1, fade: true, glow: true });
            if (this.openT % 30 === 1) J.audio.play('tick');
          }
          if (this.mt === o1) { this.open = false; J.audio.play('thud'); L.shake(2, 6); this.missed('bulb', 'HER BULB OPENS - STOMP IT!'); }
          if (this.mt % 9 === 0 && this.mt < 120) L.shake(1, 5);
          if (this.mt > o1 + 12) this.setMode('idle');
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
          if (this.mt === 46 || this.mt === 66 || this.mt === 86) {
            const i = (this.mt - 46) / 20, tx = clamp(i === 0 ? p.cx : p.cx + (i === 1 ? -80 : 80), 30, L.room.pxW - 30);
            L.add(new PollenCloud(L, this.hx, this.hy, tx, this.gy - 22 - i * 16)); J.audio.play('pop'); this.flare = 0.8;
          }
          if (this.mt > 112) this.setMode('idle');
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
          // rears up high and quivers, locks onto Jamie's spot (white sparks stop following) at least
          // 28 frames before the slam, then bites into the ground there. Dodge: move once she locks.
          const wind = ph === 3 ? 46 : 54;
          if (this.mt < wind) {
            if (this.mt < wind - 28) { this.facePlayer(); this.tx = clamp(clamp(p.cx, this.bx - 168, this.bx + 168), TS * 2 + 8, L.room.pxW - TS * 2 - 8); if (Math.abs(this.tx - this.bx) < 44) this.tx = this.bx + this.dir * 44; this.ty = floorBelow(L.room, this.tx, Math.min(p.y + p.h - 2, this.gy - 8)) - 12; }
            if (this.mt === wind - 28) J.audio.play('select');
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
            this.sync(); hurtBox(p, this);
            this.setMode('recover');
          }
          break;
        }
        case 'recover':
          // she wrenches her jaws out of the soil and pulls back (no opening: the bulb stays shut)
          if (this.mt < 22) { this.hx = this.tx + (this.mt % 4 < 2 ? 1 : -1); if (this.mt % 6 === 0) L.dust(this.hx + J.rr(-10, 10), this.ty + 12, 2); }
          else this.headTo(rx, ry, 0.09);
          if (this.mt === 22) J.audio.play('break');
          if (this.mt > 56) this.setMode('idle');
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
      // the open bulb: a stomp hurts her; her head is thrown back and harmless while she channels
      if (this.open) { this.stompCheck(true); return; }
      if (this.stompCheck(false)) return;
      if (m === 'hurt' || m === 'transform' || m === 'recover') return;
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
      const dead = m === 'dead', wilt = dead && this.mt > 96, low = (m === 'recover' && this.mt < 22) || wilt;
      const shake = (m === 'vines' && this.mt < 120) || (m === 'transform' && this.mt < 60) || (dead && this.mt >= 150) ? (this.t % 4 < 2 ? 1 : -1) : 0;
      // bulb (rooted) or root legs
      const walking = !this.rooted && Math.abs(this.base.vx) > 0.1 && this.base.onGround;
      const open = this.open;
      const bn = this.rooted ? (open ? 'th_base_open' : 'th_base') : open ? 'th_legs1_open' : walking ? (Math.floor(this.t / 11) % 2 ? 'th_legs1' : 'th_legs2') : this.base.onGround === false ? 'th_legs2' : 'th_legs1';
      const o = this.sq !== 1 ? { sx: 2 - this.sq, sy: this.sq } : open && this.openT < 8 ? { sx: 1.1 - this.openT / 80, sy: 0.9 + this.openT / 80 } : {};
      this.part(ctx, bn, bx + shake, gy, o);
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
      if (open) {
        // the open bulb is drawn again over the foot of the stalk, with a pulsing halo round the heart
        const hy = gy - (this.rooted ? 16 : 24);
        this.part(ctx, bn, bx + shake, gy, o);
        const q = (this.openT % 30) / 30; // a ping ripples out of the heart
        ctx.globalAlpha = 1 - q; ctx.fillStyle = '#ffffff'; J.pxRing(ctx, bx, hy - 4, 11 + Math.round(q * 12)); ctx.globalAlpha = 1;
        if (this.openT % 24 < 2) { ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, bx, hy, 3); }
        star(ctx, bx + Math.round(Math.cos(this.openT * 0.1) * 16), hy - 12 + Math.round(Math.sin(this.openT * 0.1) * 3), '#fff6a8');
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
      if (wilt) hn = 'th_head_dizzy';
      else if (m === 'hurt' || dead || (m === 'transform' && this.mt < 60)) hn = 'th_head_hurt';
      else if (m === 'pods') hn = this.mt % 34 >= 22 ? 'th_head_open' : 'th_head_half';
      else if (m === 'lunge') hn = this.mt % 8 < 4 ? 'th_head_open' : 'th_head_half';
      else if (m === 'pollen' || (m === 'intro' && this.mt > 80 && this.mt < 125) || (m === 'transform') || this.flare > 0.9) hn = 'th_head_open';
      else if (open) hn = this.openT % 40 < 30 ? 'th_head_open' : 'th_head_half';
      else if (m === 'vines' || m === 'leap' || m === 'recover') hn = 'th_head_angry';
      else if (this.t % 170 > 163) hn = 'th_head_blink';
      this.part(ctx, hn, hx + shake, hy, { flip });
    }
  }
  J.registerBoss('thornelia', Thornelia);
  // =====================================================================================
  // MAESTRO PHANTASMO  (kind 'phantasmo')
  // A ghost conductor in front of his pipe organ. Everything runs on a visible beat: the four
  // lamps on the organ light up 1-2-3-4, the pipes pulse and his baton gem flashes on every beat.
  // Openings: GOLDEN NOTES (in every volley, the trumpet's fan and the vanish ring) can be stomped
  // back at him; a CHANDELIER can be dropped on him by leading him under it; both stun him for a
  // stomp. At the end of each number he takes a BOW (heart exposed, low on the stage).
  // =====================================================================================
  A.variant('ph_p2', { a: '#24145e', b: '#4e2ea6', c: '#8c62e6', d: '#c8aaff', e: '#f4ecff' });
  A.variant('ph_p3', { a: '#4e0a26', b: '#9c1c44', c: '#f0505e', d: '#ffaa9c', e: '#fff0e6' });
  const PH_VAR = [undefined, undefined, 'ph_p2', 'ph_p3'];

  // the pipe organ backdrop with its four beat lamps
  class PhOrgan extends J.Ent {
    constructor(level, boss, x, floorY) { super(level, x - 104, floorY - 150, 208, 150); this.boss = boss; this.layer = 'back'; this.alwaysAwake = true; this.pulse = 0; this.burst = []; }
    update() { this.t++; if (this.pulse > 0) this.pulse--; }
    draw(ctx, cx, cy) {
      const B = this.boss, X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy);
      A.draw(ctx, 'ph_organ', X, Y);
      // pipes pulse on the beat (brighter on the downbeat)
      if (this.pulse > 0) {
        ctx.globalAlpha = this.pulse / 14 * (B.beat % 4 === 0 ? 0.55 : 0.3); ctx.fillStyle = '#fff4a8';
        for (let i = -8; i <= 8; i++) { if (this.burst[i + 8]) continue; const x = Math.round(X + i * 10.5 - 4), top = 14 + Math.abs(i) * 6 + (Math.abs(i) % 2) * 5; ctx.fillRect(x + 3, Y - 150 + top + 4, 2, 70 - top); }
        ctx.globalAlpha = 1;
      }
      for (let i = 0; i < 17; i++) if (this.burst[i]) { const k = i - 8, x = Math.round(X + k * 10.5 - 4), top = 14 + Math.abs(k) * 6 + (Math.abs(k) % 2) * 5; ctx.fillStyle = '#1a0e14'; ctx.fillRect(x + 1, Y - 150 + top, 7, 6); }
      // four beat lamps on each wing of the console: the count-in lights them one by one
      for (let j = 0; j < 8; j++) {
        const i = j & 3, lx = X + (j < 4 ? -76 + i * 8 : 52 + i * 8), ly = Y - 34, on = B.lampOn(i);
        if (on) { ctx.fillStyle = i === 3 ? '#ff5a6a' : '#ffe27a'; ctx.globalAlpha = 0.3; J.pxDisc(ctx, lx, ly, 6); ctx.globalAlpha = 1; }
        ctx.fillStyle = '#0c0610'; J.pxDisc(ctx, lx, ly, 4); ctx.fillStyle = '#7a5a34'; J.pxDisc(ctx, lx, ly, 3);
        ctx.fillStyle = on ? (i === 3 ? '#ff5a6a' : '#fff4a8') : '#3a1e24'; J.pxDisc(ctx, lx, ly, 2);
        ctx.fillStyle = on ? '#ffffff' : '#5a3436'; ctx.fillRect(lx - 1, ly - 1, 1, 1);
      }
    }
  }

  // a note projectile. kind: low (jump it), high (stay grounded), gold (stomp it back!), free (rings / fans)
  class PhNote extends J.Ent {
    constructor(level, boss, x, y, vx, vy, kind) {
      const s = kind === 'gold' ? 14 : kind === 'high' ? 14 : 10;
      super(level, x - s / 2, y - s / 2, s, kind === 'high' ? 10 : s);
      this.boss = boss; this.vx = vx; this.vy = vy; this.kindN = kind; this.alwaysAwake = true; this.light = kind === 'gold' ? 34 : 22; this.life = 520; this.bossHazard = true;
    }
    update() {
      this.t++; const L = this.level, p = this.p, B = this.boss;
      if (this.back) {
        // stomped back: homes in on the Maestro's heart
        const h = B.heartPos(), dx = h.x - this.cx, dy = h.y - this.cy, d = Math.hypot(dx, dy) || 1;
        this.vx = lerp(this.vx, dx / d * 5, 0.2); this.vy = lerp(this.vy, dy / d * 5, 0.2);
        this.x += this.vx; this.y += this.vy;
        if (this.t % 2 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 18, color: J.pick(['#fff4a8', '#f4c43a', '#ffffff']), size: 2, fade: true, shrink: true, glow: true });
        if (d < 12 || this.t > 120) { this.dead = true; B.noteHit(this); }
        return;
      }
      this.x += this.vx; this.y += this.vy;
      if (this.t > this.life || this.x < -40 || this.x > L.room.pxW + 40 || this.y > L.room.pxH + 30 || this.y < -60) {
        this.dead = true; if (this.kindN === 'gold' && B.mode !== 'dead') B.missed('gold', 'STOMP A GOLD NOTE BACK AT HIM!');
        return;
      }
      if (!alive(p) || !J.overlap(this, p)) return;
      if (this.kindN === 'gold' && (p.vy > 0 || p.poundT > 0) && p.prevBottom <= this.y + 8 + Math.max(0, p.vy - 3)) {
        J.stompBounce(p, L, this.cx, this.y); J.audio.play('spring'); this.back = true; this.t = 0; this.light = 40;
        L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 3, r1: 22, life: 14, color: '#fff4a8' });
        if (!B.toldNote) { B.toldNote = true; L.flashMessage('RIGHT BACK AT YOU!'); }
        return;
      }
      if (p.invincible > 0 || p.mega > 0) { this.dead = true; this.pop(); return; }
      hurtBox(p, this);
    }
    pop() { this.level.particles.burst(this.cx, this.cy, 6, { color: ['#ffffff', '#c0a0f4', '#58c8ff'], speed: 1.5, life: 16, size: 2, fade: true }); }
    draw(ctx, cx, cy) {
      const B = this.boss, hop = this.back ? 0 : Math.round(-3 * Math.max(0, 1 - B.beatT / 8)); // every note hops on the beat
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy) + hop, k = this.kindN;
      if (k === 'gold') { A.draw(ctx, this.t % 16 < 8 ? 'ph_gold1' : 'ph_gold2', X, Y + 6, { flip: this.vx < 0 && !this.back }); if (!this.back && this.t % 24 < 4) A.draw(ctx, 'ph_gold1', X, Y + 6, { sil: '#ffffff' }); return; }
      A.draw(ctx, k === 'high' ? 'ph_note2' : 'ph_note1', X, Y + (k === 'high' ? 4 : 3), { flip: this.vx < 0 });
    }
  }

  // flying instruments, summoned by the baton: violin (aimed dash), trumpet (three-note fan), drum (slam + shockwaves)
  class PhInstrument extends J.Ent {
    constructor(level, boss, kind, x, y, aimK) {
      super(level, x - 10, y - 7, 20, 14); this.boss = boss; this.kindI = kind; this.alwaysAwake = true; this.light = 30; this.st = 'enter'; this.st0 = 0; this.sx0 = x; this.sy0 = y; this.aimK = aimK || 1; this.ang = 0; this.alpha = 0;
      const p = this.p, side = J.sign(boss.fx - p.cx) || 1, fl = boss.floorY;
      if (kind === 'violin') { this.tx = clamp(p.cx + side * 128, 40, level.room.pxW - 40); this.ty = fl - 40; }
      else if (kind === 'trumpet') { this.tx = clamp(p.cx + side * 104, 40, level.room.pxW - 40); this.ty = fl - 100; }
      else { this.tx = clamp(p.cx, 40, level.room.pxW - 40); this.ty = fl - 128; }
      this.flip = this.tx > p.cx;
    }
    set(st) { this.st = st; this.st0 = this.t; }
    update() {
      this.t++; const L = this.level, p = this.p, u = this.t - this.st0, B = this.boss;
      const aim = Math.round((this.kindI === 'violin' ? 52 : this.kindI === 'trumpet' ? 44 : 50) * this.aimK);
      this.alpha = Math.min(1, this.alpha + 0.08);
      switch (this.st) {
        case 'enter': {
          const k = J.ease.outQuad(Math.min(1, u / 30));
          this.x = lerp(this.sx0, this.tx, k) - 10; this.y = lerp(this.sy0, this.ty, k) - 7 - Math.sin(k * Math.PI) * 24;
          if (u === 1) J.audio.play('magnet');
          if (u % 3 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 16, color: J.pick(['#a8f2de', '#ffffff', '#58c8ff']), size: 2, fade: true, shrink: true });
          if (u >= 30) this.set('aim');
          break;
        }
        case 'aim': {
          // violin and trumpet track Jamie, the drum hovers over him; all lock on before they strike
          this.lock = u >= aim - 26; // locked 26 frames before it strikes
          if (!this.lock) { this.ax = p.cx; this.ay = p.y + p.h / 2; this.flip = this.ax < this.cx; }
          if (this.kindI === 'drum' && !this.lock) { this.x = J.approach(this.x, clamp(p.cx, 32, L.room.pxW - 32) - 10, 1.8); }
          this.ang = Math.atan2(this.ay - this.cy, this.ax - this.cx);
          if (this.lock && u % 4 === 0) J.audio.play('tick');
          if (u >= aim) {
            if (this.kindI === 'violin') { this.vx = Math.cos(this.ang) * 5; this.vy = Math.sin(this.ang) * 5; J.audio.play('dash'); this.set('go'); }
            else if (this.kindI === 'trumpet') {
              // a three-note fan; the middle one is golden (stomp it back)
              for (let i = -1; i <= 1; i++) { const sp = i ? 1.8 : 1.4; L.add(new PhNote(L, B, this.cx + Math.cos(this.ang) * 14, this.cy + Math.sin(this.ang) * 14, Math.cos(this.ang + i * 0.32) * sp, Math.sin(this.ang + i * 0.32) * sp, i ? 'free' : 'gold')); }
              J.audio.play('giant'); J.audio.play('coin'); L.shake(2, 8); this.set('blast');
            }
            else { this.vy = 1; J.audio.play('dash'); this.set('go'); }
          }
          break;
        }
        case 'blast': if (u > 34) this.set('leave'); break;
        case 'go':
          if (this.kindI === 'drum') {
            this.vy = Math.min(this.vy + 0.6, 8); this.y += this.vy;
            if (this.y + this.h >= B.floorY) {
              this.y = B.floorY - this.h; L.shake(6, 18); J.audio.play('pound'); L.hitstop(3); L.dust(this.cx, B.floorY, 8);
              L.add(new J.Shockwave(L, this.x - 6, B.floorY, -1)); L.add(new J.Shockwave(L, this.x + this.w + 6, B.floorY, 1));
              this.vy = -4; this.set('leave');
            }
          } else { this.x += this.vx; this.y += this.vy; if (u % 2 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 14, color: J.pick(['#a8f2de', '#58c8ff']), size: 2, fade: true, shrink: true }); if (u > 70) this.dead = true; }
          break;
        case 'leave':
          this.alpha -= 0.12; if (this.kindI === 'drum') { this.vy += 0.3; this.y += this.vy; }
          if (this.alpha <= 0) this.dead = true;
          break;
        default: break;
      }
      if (this.st === 'leave' || this.alpha < 0.6 || !alive(p) || !J.overlap(this, p)) return;
      // stomping an instrument breaks it (and cancels its attack)
      if ((p.vy > 0 || p.poundT > 0) && p.prevBottom <= this.y + 6 + Math.max(0, p.vy - 3)) {
        J.stompBounce(p, L, this.cx, this.y); J.audio.play('break'); this.dead = true;
        L.particles.burst(this.cx, this.cy, 12, { color: this.kindI === 'violin' ? ['#b87444', '#8a4a30', '#ffffff'] : this.kindI === 'drum' ? ['#e0243e', '#ffffff', '#f4c43a'] : ['#f4c43a', '#fff4a8', '#ffffff'], speed: 2.5, life: 24, size: 2, fade: true });
        return;
      }
      hurtBox(p, this);
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy), u = this.t - this.st0;
      // aim telegraphs: a dotted line (violin, trumpet) or a shadow on the stage (drum)
      if (this.st === 'aim') {
        if (this.kindI === 'drum') {
          const gy = Math.round(this.boss.floorY - cy), w = this.lock ? 12 : 6 + Math.round(u / 10);
          ctx.fillStyle = this.lock ? 'rgba(255,60,80,0.55)' : 'rgba(20,10,30,0.45)'; ctx.fillRect(X - w, gy - 2, w * 2, 2);
        } else if (u > 6) {
          ctx.fillStyle = this.lock ? (u % 4 < 2 ? '#ff5a6a' : '#ffffff') : 'rgba(168,242,222,0.6)';
          const len = this.kindI === 'violin' ? 260 : 120;
          pxLine(ctx, X, Y, X + Math.cos(this.ang) * len, Y + Math.sin(this.ang) * len, this.lock ? 0 : 6, -this.t);
        }
      }
      const shake = this.st === 'aim' && this.lock ? (this.t % 4 < 2 ? 1 : -1) : 0, bob = this.st === 'aim' && !this.lock ? Math.round(Math.sin(this.t * 0.2) * 1.5) : 0;
      const n = this.kindI === 'violin' ? 'ph_violin' : this.kindI === 'trumpet' ? 'ph_trumpet' : 'ph_drum', d = A.defs[n];
      const o = { flip: this.flip, alpha: this.alpha };
      if (this.st === 'aim' && this.kindI === 'trumpet' && this.lock) { o.sx = 1.1; o.sy = 1.1; }
      if (this.st === 'aim' && u % 10 < 2) o.sil = '#ffffff';
      A.draw(ctx, n, X + shake, Y + bob + (d ? d.h - d.ay : 0), o);
    }
  }

  // chandeliers: drop when the Maestro cuts their chain; land one on him for a long stun
  class PhChandelier extends J.Ent {
    constructor(level, boss, x, hangY) { super(level, x - 28, hangY - 22, 56, 22); this.boss = boss; this.hx = x; this.hangY = hangY; this.st = 'hang'; this.st0 = 0; this.alwaysAwake = true; this.light = 44; this.drop = 0; }
    set(st) { this.st = st; this.st0 = this.t; }
    get ready() { return this.st === 'hang'; }
    cut() { this.set('shake'); J.audio.play('crumble'); }
    update() {
      this.t++; const L = this.level, u = this.t - this.st0, B = this.boss;
      switch (this.st) {
        case 'hang': this.y = this.hangY - 22; break;
        case 'shake':
          if (u % 6 === 0) { J.audio.play('tick'); L.particles.add({ x: this.hx + J.rr(-20, 20), y: this.y + 4, vy: 0.6, g: 0.05, life: 50, color: J.pick(['#e8dcc8', '#c8b8a8']), size: 1, fade: true }); }
          if (u >= 54) { this.vy = 0; this.set('fall'); J.audio.play('dash'); }
          break;
        case 'fall': {
          this.vy = Math.min(this.vy + 0.4, 9); this.y += this.vy;
          const hb = { x: this.x + 4, y: this.y + 6, w: this.w - 8, h: 16 };
          hurtBox(this.p, hb);
          if (B.canKO && J.overlap(hb, B)) B.ko(this);
          if (this.y + this.h >= B.floorY) {
            this.y = B.floorY - this.h; this.set('broken'); J.audio.play('break'); J.audio.play('thud'); L.shake(7, 20); L.hitstop(4);
            L.particles.burst(this.hx, B.floorY - 6, 26, { color: ['#ffffff', '#8ee0ff', '#58c8ff', '#f4c43a'], speed: 3.5, angle: -Math.PI / 2, spread: 2.6, g: 0.18, life: 40, size: 2 });
            L.dust(this.hx - 24, B.floorY, 6, -1); L.dust(this.hx + 24, B.floorY, 6, 1);
          }
          break;
        }
        case 'broken': if (u > 100) { this.set('lower'); this.y = this.hangY - 22 - 120; } break;
        case 'lower': this.y = this.hangY - 22 - 120 * (1 - J.ease.outQuad(Math.min(1, u / 70))); if (u >= 70) this.set('hang'); break;
        default: break;
      }
    }
    draw(ctx, cx, cy) {
      const u = this.t - this.st0, X = Math.round(this.hx - cx), Yb = Math.round(this.y + this.h - cy), top = Math.round(32 - cy);
      const sway = this.st === 'shake' ? (u % 4 < 2 ? 1 : -1) * (1 + (u > 36 ? 1 : 0)) : this.st === 'hang' ? Math.round(Math.sin(this.t * 0.03)) : 0;
      if (this.st !== 'fall' && this.st !== 'broken') {
        ctx.fillStyle = '#6a3a10'; for (let y = top; y < Yb - 36; y += 3) ctx.fillRect(X - 1 + (y % 6 < 3 ? 0 : 1) + Math.round(sway * (y - top) / 60), y, 2, 2); // chain
        if (this.st === 'shake') { ctx.fillStyle = '#ff5a6a'; ctx.fillRect(X - 2, top + 2, 4, 2); }
      }
      if (this.st === 'shake' || this.st === 'fall') {
        const gy = Math.round(this.boss.floorY - cy), k = this.st === 'fall' ? 1 : Math.min(1, u / 54), w = Math.round(10 + 20 * k);
        ctx.fillStyle = this.st === 'fall' || u > 40 ? 'rgba(255,60,80,0.5)' : 'rgba(20,10,30,0.45)'; ctx.fillRect(X - w, gy - 2, w * 2, 2);
      }
      if (this.st === 'broken') { const a = u > 80 ? (100 - u) / 20 : 1; if (a > 0) A.draw(ctx, 'ph_chand', X, Yb + 2, { alpha: Math.max(0.05, a), sy: 0.7 }); return; }
      A.draw(ctx, 'ph_chand', X + sway, Yb + 2);
    }
  }

  // a stage spotlight (darkness phase): lights its target with a soft lag
  class PhSpot extends J.Ent {
    constructor(level, target, floorY) { super(level, target.cx - 4, floorY - 50, 8, 8); this.target = target; this.alwaysAwake = true; this.light = 0; this.floorY = floorY; }
    update() { this.t++; this.light = Math.min(70, this.light + 3); const tg = this.target; this.x = lerp(this.x, tg.cx - 4, 0.06); this.y = lerp(this.y, Math.min(tg.cy, this.floorY - 30) - 4, 0.06); }
  }

  class Phantasmo extends StageBoss {
    constructor(level, x, y) {
      super(level, x, y, 26, 50);
      this.name = 'MAESTRO PHANTASMO'; this.sub = 'PHANTOM OF THE MIDNIGHT OPERA';
      this.hurtColor = '#a8f2de';
      this.floorY = y + 16; this.fx = x + 8; this.fy = this.floorY - 100; this.alpha = 0;
      this.beat = 0; this.beatT = 0; this.beatLen = 36; this.count = -1; this.hands = null; this.spin = 0; this.lean = 0; this.trackX = [];
      this.light = 64; this.lightA = 0.9; this.bossKind = 'phantasmo';
      this.sync();
    }
    get vulnerable() { return (this.mode === 'bow' && this.mt > 22) || (this.mode === 'stunned' && this.mt > 16); }
    resume(ph) {
      this.setUpStage(); this.alpha = 1; this.fy = this.floorY - 104;
      if (ph === 3) { const L = this.level; L.room.dark = true; this.spots = [L.add(new PhSpot(L, this.p, this.floorY)), L.add(new PhSpot(L, this, this.floorY))]; }
      this.setMode('float'); this.mt = (ph === 1 ? 40 : ph === 2 ? 36 : 30) - 40;
    }
    get canKO() { return this.mode === 'chandelier' && !this.gone; }
    get exposed() { return this.mode === 'bow' || this.mode === 'stunned' || this.mode === 'hurt' || this.mode === 'dead'; }
    weakBox() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    fall() {}
    sync() {
      if (this.mode === 'bow') { this.w = 34; this.h = 30; this.x = this.fx - 17 + this.dir * 8; this.y = this.fy - 28; }
      else if (this.mode === 'stunned') { this.w = 30; this.h = 40; this.x = this.fx - 15; this.y = this.fy - 38; }
      else { this.w = 26; this.h = 50; this.x = this.fx - 13; this.y = this.fy - 38; }
    }
    // offsets from the waist for the low poses (see J.PH_POSE in art_bosses2.js): neck/chin, heart, gloves
    pose() {
      const d = this.dir, bow = this.mode === 'bow', r = bow ? J.PH_POSE.bow : J.PH_POSE.slump, s = Math.sin(r), c = Math.cos(r);
      const nx = d * s * 25, ny = -c * 25;
      return bow ? { nx: Math.round(nx + d * 8), ny: Math.round(ny + 20), hx: Math.round(d * s * 12), hy: Math.round(-c * 12), bx: -d * 24, by: -30, ox: Math.round(nx + d * 16), oy: Math.round(ny + 12) }
        : { nx: Math.round(nx + d * 3), ny: Math.round(ny + 6), hx: Math.round(d * s * 12), hy: Math.round(-c * 12), bx: d * 20, by: 12, ox: -d * 20, oy: 12 };
    }
    heartPos() { if (this.mode === 'bow' || this.mode === 'stunned') { const q = this.pose(); return { x: this.fx + q.hx, y: this.fy + q.hy }; } return { x: this.fx, y: this.fy - 2 }; }
    lampOn(i) { return this.count >= 0 && this.count >= i && this.count < 4 ? true : this.mode === 'volley' && this.count >= 4 && this.beat % 4 === i && this.beatT < 12; }
    setUpStage() {
      if (this.stage) return; const L = this.level, room = this.room || L.room;
      this.stage = true;
      const add = (e) => { e.room = room; room.entities.push(e); return e; };
      this.organ = add(new PhOrgan(L, this, room.pxW / 2, this.floorY));
      this.chands = [add(new PhChandelier(L, this, room.pxW * 0.27, 84)), add(new PhChandelier(L, this, room.pxW * 0.73, 84))];
    }
    update() { this.setUpStage(); super.update(); }
    goTo(tx, ty, k = 0.06, max = 3) { this.fx += clamp((tx - this.fx) * k, -max, max); this.fy += clamp((ty - this.fy) * k, -max, max); }
    homeX() { const p = this.p, W = this.level.room.pxW; return clamp(p.cx < W / 2 ? p.cx + 150 : p.cx - 150, 60, W - 60); }
    onBeat() {
      const L = this.level;
      if (this.organ) this.organ.pulse = 14;
      if (this.count >= 0 && this.count < 4) { J.audio.play(this.count === 3 ? 'select' : 'tick'); L.popText(this.fx + this.dir * 20, this.fy - 58, ['1', '2', '3', '4!'][this.count], this.count === 3 ? '#ff7a8c' : '#fff4a8'); }
      if (this.alpha > 0.5 && this.mode !== 'dead') L.particles.add({ type: 'ring', x: this.baton ? this.baton.x : this.fx, y: this.baton ? this.baton.y : this.fy, r0: 1, r1: this.beat % 4 === 0 ? 9 : 6, life: 10, color: '#fff4a8' });
    }
    next() {
      const S = this.phase === 1 ? ['volley', 'swoop', 'bow'] : this.phase === 2 ? ['vanish', 'volley', 'chandelier', 'swoop', 'bow'] : ['volley', 'vanish', 'chandelier', 'swoop', 'bow'];
      const m = S[this.seq++ % S.length];
      this.setMode(m); this.sub2 = 0; this.count = -1; this.wantCount = false; this.cue = null;
      if (m === 'volley') { this.side = this.p.cx < this.level.room.pxW / 2 ? 1 : -1; }
      if (m === 'swoop') this.queue = this.phase === 1 ? ['violin', 'trumpet'] : this.phase === 2 ? ['drum', 'violin', 'trumpet'] : ['violin', 'drum', 'trumpet'];
    }
    act() {
      const L = this.level, p = this.p, ph = this.phase, W = L.room.pxW, fl = this.floorY;
      this.beatLen = ph === 1 ? 36 : ph === 2 ? 30 : 24;
      if (++this.beatT >= this.beatLen) {
        this.beatT = 0; this.beat++;
        if (this.count >= 0) this.count++; else if (this.wantCount) { this.count = 0; this.wantCount = false; this.vx0 = this.fx; this.sub2 = 1; }
        this.onBeat();
      }
      if (this.mode !== 'vanish' && this.mode !== 'stunned' && this.mode !== 'bow') this.facePlayer();
      this.trackX.push(p.cx); if (this.trackX.length > 24) this.trackX.shift();
      this.spin *= 0.9; this.lean = lerp(this.lean, 0, 0.1);
      switch (this.mode) {
        case 'intro':
          // he materialises out of a swirl of notes above the organ, bows to the house, then strikes up
          if (this.mt < 50) { if (this.mt % 3 === 0) { const a = this.mt * 0.5; L.particles.add({ x: this.fx + Math.cos(a) * (50 - this.mt), y: this.fy + Math.sin(a) * (40 - this.mt * 0.7), life: 14, color: J.pick(['#a8f2de', '#fff4a8', '#ffffff']), size: 2, fade: true, glow: true }); } }
          if (this.mt === 50) { this.alpha = 1; this.flash = 12; J.audio.play('secret'); L.particles.add({ type: 'ring', x: this.fx, y: this.fy, r0: 4, r1: 44, life: 18, color: '#a8f2de' }); }
          if (this.mt === 110) { J.audio.play('giant'); L.shake(5, 30); if (this.organ) this.organ.pulse = 30; }
          if (this.mt > 150) { this.setMode('float'); }
          break;
        case 'float':
          this.goTo(this.homeX(), fl - 104 + Math.sin(this.t * 0.05) * 6, 0.04, 2);
          if (this.mt > (ph === 1 ? 40 : ph === 2 ? 36 : 30)) this.next();
          break;
        case 'volley': {
          // glide to the far side, count in 1-2-3-4 on the organ lamps, then one note per beat
          const pat = ph === 1 ? 'LG.LG' : ph === 2 ? 'LLG.HL.G' : 'LHG.LHL.G';
          const tx = this.side > 0 ? clamp(p.cx + 170, 64, W - 48) : clamp(p.cx - 170, 48, W - 64);
          if (this.count < 4) this.goTo(this.sub2 ? this.vx0 : tx, fl - 76, 0.05, 2.2);
          else this.goTo(this.vx0, fl - 76 + Math.sin(this.t * 0.1) * 2, 0.1, 1);
          if (this.count < 0 && this.mt > 20) this.wantCount = true;
          const i = this.count - 4;
          if (this.beatT === 0 && this.count >= 3) {
            // the note announced a beat ago (lane ring) leaves now, toward the side Jamie was on
            const q = this.cue;
            if (q) {
              const k = q.c === 'L' ? 'low' : q.c === 'H' ? 'high' : 'gold', sp = (ph === 1 ? 1.5 : ph === 2 ? 1.8 : 2.25) * (k === 'gold' ? 0.8 : 1);
              L.add(new PhNote(L, this, q.x, q.y, q.d * sp, 0, k));
              J.audio.play(k === 'gold' ? 'coin' : 'pop'); this.lean = q.d * 4;
              L.particles.burst(q.x, q.y, 6, { color: k === 'gold' ? ['#fff4a8', '#f4c43a'] : ['#a8f2de', '#ffffff'], speed: 1.5, life: 14, size: 2, fade: true });
            }
            const c = pat[i + 1], d = J.sign(p.cx - this.fx) || this.dir;
            this.cue = c && c !== '.' ? { x: this.fx + d * 18, y: c === 'H' ? fl - 30 : c === 'G' ? fl - 9 : fl - 7, c, d } : null;
          }
          if (i >= pat.length + 3) { this.cue = null; this.count = -1; this.setMode('float'); }
          break;
        }
        case 'swoop': {
          // the baton summons one instrument at a time
          this.goTo(this.homeX(), fl - 110 + Math.sin(this.t * 0.06) * 4, 0.04, 2);
          // the next instrument is summoned as soon as the last one has struck
          if (!this.inst || this.inst.dead || this.inst.st === 'go' || this.inst.st === 'blast' || this.inst.st === 'leave') {
            if (this.queue.length && this.mt > 20 && (!this.instT || this.t - this.instT > 16)) {
              const b = this.baton || { x: this.fx, y: this.fy - 20 };
              this.inst = L.add(new PhInstrument(L, this, this.queue.shift(), b.x, b.y, ph === 3 ? 0.8 : 1)); this.lean = this.dir * 6;
              L.particles.burst(b.x, b.y, 10, { color: ['#ffffff', '#fff4a8', '#a8f2de'], speed: 2, life: 16, size: 2, fade: true });
            } else if (!this.queue.length && this.mt > 40) { this.inst = null; this.setMode('float'); }
          } else this.instT = this.t;
          break;
        }
        case 'chandelier': {
          // he flies up and cuts the chain of the chandelier nearest Jamie, then hovers low and
          // shadows Jamie a beat behind: lead him under it and he takes the crash himself
          if (!this.ch) {
            const c = this.chands.filter((c) => c.ready).sort((a, b) => Math.abs(a.hx - p.cx) - Math.abs(b.hx - p.cx))[0];
            if (!c) { this.setMode('float'); break; }
            this.ch = c;
          }
          const c = this.ch;
          if (this.sub2 === 0) {
            this.goTo(c.hx + (this.fx < c.hx ? -36 : 36), c.hangY + 6, 0.08, 3);
            if (this.mt > 40) { this.sub2 = 1; this.mt = 0; this.lean = -this.dir * 6; c.cut(); J.audio.play('kick'); L.particles.burst(c.hx, 40, 10, { color: ['#ffffff', '#fff4a8'], speed: 2.5, life: 16, size: 2, fade: true }); }
          } else {
            this.goTo(this.trackX[0], fl - 62 + Math.sin(this.t * 0.1) * 2, 0.07, 1.6);
            if (c.st !== 'shake' && c.st !== 'fall') { this.ch = null; this.missed('lure', 'LURE HIM UNDER THE CHANDELIER!'); this.setMode('float'); }
          }
          break;
        }
        case 'vanish': {
          // spin, burst into cards, a ring marks where he will reappear, then a flourish of notes
          if (this.sub2 === 0) {
            this.spin = 1; this.goTo(this.fx, this.fy - 0.5, 0.1);
            if (this.mt === 1) J.audio.play('magnet');
            if (this.mt >= 30) {
              this.sub2 = 1; this.mt = 0; this.alpha = 0; J.audio.play('pop');
              L.particles.burst(this.fx, this.fy - 6, 18, { color: ['#ffffff', '#e0243e', '#1a1030', '#f4c43a'], speed: 3, life: 30, size: 2, fade: true, drag: 0.92 });
              const spots = [[W * 0.2, fl - 92], [W * 0.5, fl - 128], [W * 0.8, fl - 92]];
              const far = spots.filter((s) => Math.abs(s[0] - p.cx) > 72);
              const s = far[(this.seq + this.beat) % far.length] || spots[1];
              this.rx = s[0]; this.ry = s[1];
            }
          } else if (this.sub2 === 1) {
            if (this.mt % 4 === 0) L.particles.add({ x: this.rx + J.rr(-12, 12), y: this.ry + 20, vy: -1.2, life: 20, color: J.pick(['#a8f2de', '#ffffff']), size: 2, fade: true, glow: true });
            if (this.mt >= 40) {
              this.sub2 = 2; this.mt = 0; this.fx = this.rx; this.fy = this.ry; this.alpha = 1; this.flash = 10; J.audio.play('giant');
              // a ring of notes; the one flying closest to Jamie is golden
              const n = ph === 3 ? 10 : 8, aj = Math.atan2(p.y + p.h / 2 - this.fy, p.cx - this.fx);
              let gi = 0, best = 9;
              for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU, e = Math.abs(Math.atan2(Math.sin(a - aj), Math.cos(a - aj))); if (e < best) { best = e; gi = k; } }
              for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU, sp = k === gi ? 0.9 : 1.05; L.add(new PhNote(L, this, this.fx + Math.cos(a) * 10, this.fy + Math.sin(a) * 10, Math.cos(a) * sp, Math.sin(a) * sp, k === gi ? 'gold' : 'free')); }
              L.particles.add({ type: 'ring', x: this.fx, y: this.fy, r0: 6, r1: 40, life: 16, color: '#ffffff' });
            }
          } else {
            this.goTo(this.rx, this.ry + Math.sin(this.t * 0.1) * 3, 0.1);
            if (ph === 3 && this.mt === 40) { const n = 10; for (let k = 0; k < n; k++) { const a = k / n * TAU; L.add(new PhNote(L, this, this.fx + Math.cos(a) * 10, this.fy + Math.sin(a) * 10, Math.cos(a) * 1.05, Math.sin(a) * 1.05, 'free')); } J.audio.play('giant'); }
            if (this.mt > 70) this.setMode('float');
          }
          break;
        }
        case 'bow': {
          // the finale of every number: he sinks to the stage and bows, heart on show, while roses rain
          const bx = this.bowX ?? (this.bowX = clamp(Math.abs(this.fx - p.cx) < 60 ? p.cx + (this.fx < p.cx ? -90 : 90) : this.fx, 60, W - 60));
          this.goTo(bx, fl - 16, 0.1, 3);
          if (this.mt === 22) J.audio.play('secret');
          if (this.mt > 22 && this.mt % 9 === 0) L.particles.add({ type: 'sprite', sprite: 'ph_rose', x: bx + J.rr(-80, 80), y: L.cam.y - 6, vx: J.rr(-0.3, 0.3), vy: 0.6, g: 0.03, life: 140 });
          if (this.mt > (ph === 1 ? 150 : ph === 2 ? 130 : 115)) { this.bowX = undefined; this.missed('bow', 'HE TAKES A BOW - STOMP HIM!'); this.setMode('rise'); }
          break;
        }
        case 'stunned':
          // KO'd by his own golden note or a chandelier: slumped on the stage, heart pounding
          this.goTo(this.fx, fl - 16, 0.15, 4);
          if (this.mt % 20 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.fx + J.rr(-10, 10), y: this.fy - 30, vy: -0.5, life: 20, fade: true });
          if (this.mt > (ph === 1 ? 160 : ph === 2 ? 145 : 130)) { this.missed('stun', 'HE IS STUNNED - STOMP HIM!'); this.setMode('rise'); }
          break;
        case 'rise':
          this.goTo(this.fx, fl - 100, 0.05, 2);
          if (this.mt > 40) this.setMode('float');
          break;
        case 'hurt':
          this.goTo(this.fx - this.dir * 30, fl - 110, 0.06, 3); this.spin = 1;
          if (this.mt % 4 === 0) L.particles.add({ x: this.fx + J.rr(-10, 10), y: this.fy + J.rr(-10, 10), vy: -1, life: 24, color: J.pick(['#a8f2de', '#ffffff']), size: 2, fade: true });
          if (this.mt > 60) this.setMode('float');
          break;
        case 'transform': {
          // a crescendo: he rises over the organ, the pipes blast; for the finale the house lights go out
          this.goTo(W / 2, fl - 130, 0.06, 3); this.spin = this.mt < 60 ? 1 : 0;
          if (this.mt === 2) { J.audio.play('roar'); this.count = -1; }
          if (this.mt < 60 && this.mt % 6 === 0) { L.shake(2, 6); if (this.organ) this.organ.pulse = 14; for (let i = 0; i < 3; i++) L.particles.add({ x: W / 2 + J.rr(-90, 90), y: fl - 150 + J.rr(0, 30), vy: -1.5, vx: J.rr(-0.5, 0.5), life: 30, color: J.pick(['#ffffff', '#d8d4e8']), size: 3, fade: true, shrink: true }); }
          if (this.mt === 60) {
            this.shown = this.phase; this.seq = 0; this.flash = 24; J.audio.play('giant'); L.shake(6, 30);
            L.particles.add({ type: 'ring', x: this.fx, y: this.fy, r0: 6, r1: 80, life: 22, color: '#ffffff' });
            L.flashMessage(this.shown === 2 ? 'ALLEGRO! THE TEMPO RISES!' : 'THE FINALE: LIGHTS OUT!');
          }
          if (this.shown === 3 && this.mt === 80) { L.room.dark = true; J.audio.play('thud'); L.shake(3, 10); this.spots = [L.add(new PhSpot(L, p, fl)), L.add(new PhSpot(L, this, fl))]; }
          if (this.mt > 120) this.setMode('float');
          break;
        }
        default: break;
      }
      this.fx = clamp(this.fx, 30, W - 30);
      this.sync();
    }
    noteHit(note) {
      const L = this.level;
      L.particles.burst(note.cx, note.cy, 16, { color: ['#fff4a8', '#f4c43a', '#ffffff'], speed: 3, life: 26, size: 2, fade: true });
      if (this.mode === 'dead' || this.mode === 'stunned' || this.mode === 'hurt' || this.mode === 'transform' || this.alpha < 1) { J.audio.play('bump'); return; }
      this.stun();
    }
    ko() { if (this.mode !== 'chandelier') return; this.level.flashMessage('BRAVO! WHAT A CRASH!'); this.stun(); }
    stun() {
      const L = this.level;
      J.audio.play('bosshit'); L.hitstop(6); L.shake(5, 16); this.flash = 16; this.cue = null; this.count = -1;
      if (this.ch) { this.ch = null; }
      this.setMode('stunned');
    }
    contact() {
      const p = this.p, m = this.mode;
      if (!alive(p) || this.alpha < 1 || m === 'intro') return;
      if (this.stompCheck(this.vulnerable)) return;
      if (m === 'bow' || m === 'stunned' || m === 'hurt' || m === 'transform' || m === 'rise') return;
      this.hurtPlayer();
    }
    updateDeath() {
      // the final curtain: the music unravels, the organ pipes burst one by one, he dissolves into
      // notes, the house lights come up and his heart breaks into a shower of light; one rose remains
      const L = this.level, t = this.mt, W = L.room.pxW, fl = this.floorY;
      this.spin = t < 50 ? 1 : 0; this.lean = t >= 50 && t < 140 ? (t % 4 < 2 ? 2 : -2) : 0;
      if (t < 60) { this.goTo(W / 2, fl - 90, 0.05, 2); if (t % 5 === 0) L.particles.add({ type: 'sprite', sprite: J.pick(['ph_note1', 'ph_note2']), x: this.fx + J.rr(-12, 12), y: this.fy + J.rr(-20, 10), vx: J.rr(-0.6, 0.6), vy: -0.8, life: 50, fade: true }); }
      if (t >= 40 && t < 140 && t % 6 === 0 && this.organ) {
        const order = [0, 16, 1, 15, 2, 14, 3, 13, 4, 12, 5, 11, 6, 10, 7, 9, 8], i = order[(t - 40) / 6 | 0];
        if (i !== undefined && !this.organ.burst[i]) { this.organ.burst[i] = 1; const k = i - 8, top = 14 + Math.abs(k) * 6 + (Math.abs(k) % 2) * 5; this.boom(this.organ.cx + k * 10.5, this.organ.y + top + 4, false); }
      }
      if (t === 140) { if (L.room.dark) { L.room.dark = false; J.audio.play('checkpoint'); } for (const s of this.spots || []) s.dead = true; }
      if (t >= 140 && t < 200) {
        this.alpha = Math.max(0, 1 - (t - 140) / 50); this.fy -= 0.3;
        if (t % 3 === 0) L.particles.add({ type: 'sprite', sprite: J.pick(['ph_note1', 'ph_note2', 'ph_gold1']), x: this.fx + J.rr(-20, 20), y: this.fy + J.rr(-30, 30), vx: J.rr(-0.5, 0.5), vy: J.rr(-1.6, -0.6), life: 60, fade: true });
      }
      if (t === 236) { this.boom(this.fx, this.fy, true); this.boom(this.fx - 10, this.fy - 8, true); L.shake(8, 30); this.heartGone = true; L.particles.burst(this.fx, this.fy, 40, { color: ['#ff7a8c', '#ffffff', '#e0243e', '#fff4a8'], speed: 4.5, life: 60, size: 3, fade: true, drag: 0.95 }); L.particles.add({ type: 'sprite', sprite: 'ph_rose', x: this.fx, y: this.fy, vy: 0.4, g: 0.012, life: 240 }); }
      if (t === 270) this.finishDeath({ x: this.fx, y: this.fy });
      if (t < 236) this.sync();
    }
    draw(ctx, cx, cy) {
      const m = this.mode, L = this.level, d = this.dir, flip = d < 0;
      const variant = PH_VAR[this.shown];
      // telegraphs that live on the stage
      if (this.cue) { const X = Math.round(this.cue.x - cx), Y = Math.round(this.cue.y - cy), r = 3 + (this.beatT * 6 / this.beatLen | 0); ctx.fillStyle = this.cue.c === 'G' ? '#f4c43a' : this.cue.c === 'H' ? '#ff9ad8' : '#58c8ff'; J.pxRing(ctx, X, Y, r); if (this.cue.c === 'H') { ctx.fillRect(X - 9, Y, 4, 1); ctx.fillRect(X + 6, Y, 4, 1); } }
      if (m === 'vanish' && this.sub2 === 1) { const X = Math.round(this.rx - cx), Y = Math.round(this.ry - cy), r = 22 - Math.round(this.mt / 3); ctx.fillStyle = this.mt % 6 < 3 ? '#a8f2de' : '#ffffff'; J.pxRing(ctx, X, Y, Math.max(3, r)); J.pxRing(ctx, X, Y, Math.max(2, r - 9)); }
      if (this.alpha <= 0 || m === 'wait' || (m === 'intro' && this.mt < 50)) return;
      const bob = Math.round(Math.sin(this.t * 0.07) * 2), X = Math.round(this.fx - cx), Y = Math.round(this.fy - cy) + (m === 'bow' || m === 'stunned' ? 0 : bob);
      const low = m === 'bow' || m === 'stunned', pose = low ? this.pose() : null;
      const sx = this.spin > 0.05 ? Math.max(0.15, Math.abs(Math.cos(this.t * 0.35))) : 1;
      const o = { flip: this.spin > 0.05 ? Math.cos(this.t * 0.35) < 0 : flip, variant, alpha: this.alpha < 1 ? this.alpha : undefined };
      if (sx < 1) { o.sx = sx; }
      const exposed = this.exposed && !this.heartGone;
      // body
      if (low) {
        this.part(ctx, m === 'bow' ? 'ph_bow' : 'ph_slump', X, Y, o);
      } else {
        const tail = Math.floor(this.t / 12) % 2;
        this.part(ctx, (exposed ? 'ph_open' : 'ph_body') + (tail + 1), X + Math.round(this.lean * 0.5), Y, o);
      }
      // the heart, beating in the open coat
      if (exposed || (m === 'dead' && !this.heartGone)) {
        const hb = this.t % 30 < 5 || (this.t % 30 > 9 && this.t % 30 < 13), hx = low ? X + pose.hx : X, hy = low ? Y + pose.hy : Y - 2;
        this.part(ctx, hb || (m === 'dead' && this.mt > 200 && this.t % 8 < 4) ? 'ph_heart2' : 'ph_heart1', hx, hy, { alpha: this.alpha < 1 && m !== 'dead' ? this.alpha : undefined });
        if (this.vulnerable && this.t % 20 < 10) { ctx.fillStyle = '#ffffff'; J.pxRing(ctx, hx, hy, 11 + (this.t % 20 >> 2)); }
      }
      if (m === 'dead' && this.alpha <= 0) return; // only the heart remains
      // head
      let hn = 'ph_head';
      if (m === 'stunned') hn = 'ph_head_dizzy';
      else if (m === 'hurt' || m === 'dead' || (m === 'transform' && this.mt < 60)) hn = 'ph_head_hurt';
      else if (m === 'bow') hn = 'ph_head_bow';
      else if (m === 'volley' && this.count >= 4) hn = this.beatT < 10 ? 'ph_head_sing' : 'ph_head';
      else if ((m === 'intro' && this.mt > 100) || m === 'transform' || (m === 'vanish' && this.sub2 === 2 && this.mt < 20)) hn = 'ph_head_sing';
      const hx = low ? X + pose.nx : X + Math.round(this.lean), hy = low ? Y + pose.ny + (m === 'stunned' ? Math.round(Math.sin(this.t * 0.1) * 2) : 0) : Y - 13;
      this.part(ctx, hn, hx, hy, o);
      if (m === 'stunned') dizzyStars(ctx, hx, hy - 30, this.t, 14);
      // gloves and baton (the gem flashes on every beat)
      if (sx < 0.6) return;
      const sh = { x: X + d * 12, y: Y - 8 };
      let bx, by, ox, oy;
      const k = this.beatT / this.beatLen, e = 1 - Math.pow(1 - k, 3), path = [[6, 14], [-4, 6], [20, 4], [10, -16]];
      if (low) { bx = X + pose.bx; by = Y + pose.by; ox = X + pose.ox; oy = Y + pose.oy; }
      else if (m === 'volley' || m === 'swoop' || m === 'float' || m === 'intro' || m === 'rise') {
        const a = path[(this.beat + 3) % 4], b = path[this.beat % 4];
        bx = sh.x + d * lerp(a[0], b[0], e); by = sh.y + lerp(a[1], b[1], e);
        ox = X - d * 16 + Math.round(Math.sin(this.t * 0.08) * 3); oy = Y + 2 + Math.round(Math.cos(this.t * 0.06) * 3);
      } else if (m === 'chandelier' && this.sub2 === 0) { bx = sh.x + d * 8; by = sh.y - 22; ox = X - d * 14; oy = Y - 4; }
      else { bx = sh.x + d * 10; by = sh.y - 12 + Math.round(Math.sin(this.t * 0.2) * 4); ox = X - d * 18; oy = Y - 14 + Math.round(Math.cos(this.t * 0.2) * 4); }
      if (this.alpha < 1) ctx.globalAlpha = this.alpha;
      this.part(ctx, 'ph_hand', ox, oy, { flip: !flip });
      // baton
      const ang = low ? (m === 'bow' ? 1.3 : 0.1) : clamp(0.75 + (by - sh.y) / 30, 0.3, 1.4), tx = bx + d * Math.cos(ang) * 15, ty = by - Math.sin(ang) * 15;
      ctx.fillStyle = '#1a1030'; pxLine(ctx, bx, by + 1, tx, ty + 1); ctx.fillStyle = '#ecfff6'; pxLine(ctx, bx, by, tx, ty);
      this.baton = { x: tx + cx, y: ty + cy };
      const fl = this.beatT < 6;
      ctx.fillStyle = '#1a1030'; ctx.fillRect(Math.round(tx) - 2, Math.round(ty) - 2, 5, 5); ctx.fillStyle = fl ? '#ffffff' : '#58c8ff'; ctx.fillRect(Math.round(tx) - 1, Math.round(ty) - 1, 3, 3);
      if (fl) { ctx.fillStyle = '#fff4a8'; ctx.fillRect(Math.round(tx) - 4, Math.round(ty), 9, 1); ctx.fillRect(Math.round(tx), Math.round(ty) - 4, 1, 9); }
      this.part(ctx, 'ph_fist', bx, by, { flip });
      ctx.globalAlpha = 1;
    }
  }
  J.registerBoss('phantasmo', Phantasmo);
  // =====================================================================================
  // JESTER JANGLES  (kind 'jangles')
  // A mad acrobat built as a puppet: sprite head, torso, gloves and shoes on striped tube limbs,
  // and three floppy hat prongs (spring-damped tips with a bell on each). He rides a giant ball in
  // phases 1-2 and a unicycle on the high wire in phase 3.
  // Punish windows: DAZED after he tumbles off his ball or the wire (stomp his head), and the
  // jack-in-the-box game (stomp the head with GOLDEN bells; the grey-belled heads are decoys).
  // =====================================================================================
  const INK = '#2a1631', CONF = ['#ff6a6a', '#ffd23e', '#36c8b0', '#3a7ae6', '#d2acff', '#ffffff'];
  const O_N = {}, O_F = { flip: true }, O_W = { sil: '#ffffff' }, O_WF = { sil: '#ffffff', flip: true }, O_DULL = { variant: 'jg_dull' }, O_DULLF = { variant: 'jg_dull', flip: true };
  const so = (flip, white) => (white ? (flip ? O_WF : O_W) : (flip ? O_F : O_N));
  const confetti = (L, x, y, n, sp = 3) => L.particles.burst(x, y, n, { color: CONF, speed: sp, angle: -Math.PI / 2, spread: 2.4, g: 0.07, life: 70, size: 2, drag: 0.95 });
  // striped tube limb in whole pixels: an ink pass, then the fill; bend pushes the joint sideways
  const tube = (ctx, x0, y0, x1, y1, r, c1, c2, bend = 0) => {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1, jx = (x0 + x1) / 2 - (y1 - y0) / len * bend, jy = (y0 + y1) / 2 + (x1 - x0) / len * bend;
    for (let pass = 0; pass < 2; pass++) {
      let i = 0; ctx.fillStyle = INK;
      for (let s = 0; s < 2; s++) {
        const ax = s ? jx : x0, ay = s ? jy : y0, bx = s ? x1 : jx, by = s ? y1 : jy, n = Math.max(1, Math.round(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
        for (let k = s; k <= n; k++, i++) {
          if (pass) ctx.fillStyle = ((i / 3) | 0) & 1 ? c2 : c1;
          J.pxDisc(ctx, ax + (bx - ax) * k / n, ay + (by - ay) * k / n, pass ? r : r + 1);
        }
      }
    }
  };
  // a zigzag coil spring between two points
  const coil = (ctx, x0, y0, x1, y1, n = 4, w = 4) => {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1, px = -(y1 - y0) / len * w, py = (x1 - x0) / len * w;
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? '#e4dcf0' : INK;
      let lx = x0, ly = y0;
      for (let k = 1; k <= n * 2; k++) {
        const q = k / (n * 2), s = k === n * 2 ? 0 : (k & 1 ? 1 : -1), nx = x0 + (x1 - x0) * q + px * s, ny = y0 + (y1 - y0) * q + py * s;
        if (pass) pxLine(ctx, lx, ly, nx, ny);
        else { pxLine(ctx, lx, ly + 1, nx, ny + 1); pxLine(ctx, lx + 1, ly, nx + 1, ny); pxLine(ctx, lx - 1, ly, nx - 1, ny); pxLine(ctx, lx, ly - 1, nx, ny - 1); }
        lx = nx; ly = ny;
      }
    }
  };
  // the three hat prongs: [base dx, base dy, rest tip dx, rest tip dy] from the chin, colour, shine
  const PRONG = [[-8, -27, -21, -38, '#9a62ec', '#d2acff'], [0, -31, 2, -48, '#ee2a40', '#ff8a90'], [8, -27, 22, -37, '#ffd23e', '#fff6a8']];
  class Prongs {
    constructor() { this.p = new Float32Array(6); this.v = new Float32Array(6); this.ok = false; this.bells = 3; }
    // x, y = chin (world), d = facing, droop 0..1 (dizzy / falling hat)
    update(x, y, d, droop = 0) {
      for (let i = 0; i < 3; i++) {
        const P = PRONG[i], j = i * 2, tx = x + d * P[2] * (1 - droop * 0.25), ty = y + P[3] + droop * (i === 1 ? 18 : 24);
        if (!this.ok) { this.p[j] = tx; this.p[j + 1] = ty; continue; }
        const k = 0.15 - i * 0.02;
        this.v[j] = (this.v[j] + (tx - this.p[j]) * k) * 0.8; this.v[j + 1] = (this.v[j + 1] + (ty - this.p[j + 1]) * k) * 0.8;
        this.p[j] += this.v[j]; this.p[j + 1] += this.v[j + 1];
      }
      this.ok = true;
    }
    kick(vx, vy) { for (let i = 0; i < 3; i++) { this.v[i * 2] += vx * (0.7 + i * 0.3); this.v[i * 2 + 1] += vy * (1.2 - i * 0.2); } }
    // x, y = chin on screen
    draw(ctx, cx, cy, x, y, d, dull, white) {
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 3; i++) {
        const P = PRONG[i], bx = x + d * P[0], by = y + P[1], tx = this.p[i * 2] - cx, ty = this.p[i * 2 + 1] - cy;
        const kx = bx + (tx - bx) * 0.2, ky = Math.min(by, ty) - 9;
        for (let k = 0; k <= 12; k++) {
          const s = k / 12, u = 1 - s, px = u * u * bx + 2 * u * s * kx + s * s * tx, py = u * u * by + 2 * u * s * ky + s * s * ty, r = s < 0.45 ? 2 : 1;
          if (!pass) { ctx.fillStyle = INK; J.pxDisc(ctx, px, py, r + 1); continue; }
          ctx.fillStyle = white ? '#ffffff' : dull && i === 2 ? '#8a84a8' : P[4]; J.pxDisc(ctx, px, py, r);
          if (!white && s < 0.9) { ctx.fillStyle = dull && i === 2 ? '#b4aecc' : P[5]; ctx.fillRect(Math.round(px), Math.round(py) - r, 1, 1); }
        }
      }
      for (let i = 0; i < this.bells; i++) A.draw(ctx, 'jg_bell', Math.round(this.p[i * 2] - cx), Math.round(this.p[i * 2 + 1] - cy) + 1, white ? O_W : dull ? O_DULL : O_N);
    }
  }

  // ---- props and projectiles ----
  // the big top's rigging: bunting, and two striped poles with the high wire coiled on top
  class JgRig extends J.Ent {
    constructor(level, boss) { super(level, 0, 0, 16, 16); this.boss = boss; this.layer = 'back'; this.alwaysAwake = true; }
    update() { this.t++; }
    draw(ctx, cx, cy) {
      const B = this.boss, W = this.level.room.pxW, cols = ['#ee2a40', '#ffd23e', '#3a7ae6', '#36c8b0', '#9a62ec'];
      // bunting across the tent
      for (let x = 20, i = 0; x < W - 20; x += 14, i++) {
        const sag = Math.sin((x - 20) / (W - 40) * Math.PI) * 14, X = Math.round(x - cx), Y = Math.round(38 + sag - cy), sw = Math.round(Math.sin(this.t * 0.04 + i) * 1);
        ctx.fillStyle = '#c8a870'; ctx.fillRect(X, Y - 1, 14, 1);
        ctx.fillStyle = INK; for (let r = 0; r < 9; r++) { const hw = Math.round((8 - r) / 2) + 1; ctx.fillRect(X + 7 - hw + (r > 4 ? sw : 0), Y + r, hw * 2, 1); }
        ctx.fillStyle = cols[i % 5]; for (let r = 0; r < 8; r++) { const hw = Math.round((7 - r) / 2); if (hw > 0) ctx.fillRect(X + 7 - hw + (r > 4 ? sw : 0), Y + r, hw * 2, 1); }
      }
      // poles
      for (let i = 0; i < 2; i++) {
        const X = Math.round(B.poles[i] - cx), top = Math.round(B.ropeY - 6 - cy), bot = Math.round(B.floorY - cy);
        ctx.fillStyle = INK; ctx.fillRect(X - 3, top, 7, bot - top);
        for (let y = top + 1; y < bot; y++) { const b = ((y + cy) >> 2) & 1; ctx.fillStyle = b ? '#ee2a40' : '#fff2ea'; ctx.fillRect(X - 2, y, 5, 1); ctx.fillStyle = b ? '#9a0c28' : '#dcc8dc'; ctx.fillRect(X + 2, y, 1, 1); }
        ctx.fillStyle = INK; J.pxDisc(ctx, X, top - 2, 4); ctx.fillStyle = '#d8901c'; J.pxDisc(ctx, X, top - 2, 3); ctx.fillStyle = '#ffd23e'; J.pxDisc(ctx, X - 1, top - 3, 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, top - 4, 1, 1);
        if (!B.rope || B.rope.ext <= 0) { ctx.fillStyle = INK; J.pxDisc(ctx, X, top + 7, 4); ctx.fillStyle = '#c8a870'; J.pxDisc(ctx, X, top + 7, 3); ctx.fillStyle = '#8a6a44'; J.pxRing(ctx, X, top + 7, 1); }
      }
    }
  }

  // the high wire (phase 3): a thin platform. Landing on it bounces the wire and topples Jangles.
  class JgRope extends J.Ent {
    constructor(level, boss, x0, x1, y) { super(level, x0 + 4, y, 0, 4); this.boss = boss; this.x0 = x0; this.x1 = x1; this.ry = y; this.platform = true; this.ext = 0; this.twang = 0; this.on = false; this.dx = 0; this.dy = 0; this.alwaysAwake = true; }
    update() {
      this.t++; const p = this.p;
      if (this.ext > 0 && this.ext < 1) this.ext = Math.min(1, this.ext + 1 / 28);
      this.x = this.x0 + 4; this.y = this.ry; this.w = this.ext >= 1 ? this.x1 - this.x0 - 8 : 0;
      const on = this.w > 0 && p.onGround && p.ground === this;
      if (on && !this.on) { this.twang = 36; J.audio.play('spring'); this.boss.ropeBounce(p.cx); }
      this.on = on;
      if (this.twang > 0) this.twang--;
    }
    draw(ctx, cx, cy) {
      if (this.ext <= 0) return;
      const mid = (this.x0 + this.x1) / 2, a = this.x0 + (mid - this.x0) * this.ext, b = this.x1 - (this.x1 - mid) * this.ext, Y = Math.round(this.ry - cy);
      for (let s = 0; s < 2; s++) {
        const xa = Math.round((s ? b : this.x0) - cx), xb = Math.round((s ? this.x1 : a) - cx);
        if (xb <= xa) continue;
        if (this.twang > 0) {
          for (let x = xa; x < xb; x += 2) {
            const k = (x + cx - this.x0) / (this.x1 - this.x0), off = Math.round(Math.sin(k * 26 - this.t * 0.9) * Math.sin(k * Math.PI) * this.twang / 10);
            ctx.fillStyle = INK; ctx.fillRect(x, Y - 1 + off, 2, 4); ctx.fillStyle = '#f0e0b8'; ctx.fillRect(x, Y + off, 2, 1); ctx.fillStyle = '#b8946a'; ctx.fillRect(x, Y + 1 + off, 2, 1);
          }
        } else { ctx.fillStyle = INK; ctx.fillRect(xa, Y - 1, xb - xa, 4); ctx.fillStyle = '#f0e0b8'; ctx.fillRect(xa, Y, xb - xa, 1); ctx.fillStyle = '#b8946a'; ctx.fillRect(xa, Y + 1, xb - xa, 1); }
      }
    }
  }

  // a juggling pin thrown in a straight line
  class JgPin extends J.Ent {
    constructor(level, x, y, vx, vy) { super(level, x - 5, y - 5, 10, 10); this.vx = vx; this.vy = vy; this.alwaysAwake = true; this.light = 18; this.bossHazard = true; }
    update() {
      this.t++; const L = this.level, p = this.p;
      this.x += this.vx; this.y += this.vy;
      if (this.t > 400 || this.y > L.room.pxH + 20 || this.y < -60 || this.x < -30 || this.x > L.room.pxW + 30) { this.dead = true; return; }
      if (this.t % 4 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 12, color: J.pick(['#ffffff', '#ff8a90']), size: 1, fade: true });
      if (!alive(p) || !J.overlap(this, p)) return;
      if (p.invincible > 0 || p.mega > 0) { this.dead = true; L.particles.burst(this.cx, this.cy, 6, { color: ['#ffffff', '#ee2a40'], speed: 1.5, life: 14, size: 2, fade: true }); return; }
      hurtBox(p, this);
    }
    draw(ctx, cx, cy) { A.draw(ctx, 'jg_pin' + ((this.t >> 2) & 7), Math.round(this.cx - cx), Math.round(this.cy - cy)); }
  }

  // a bomb: lobbed (or dropped) onto a red ring that shows its blast; harmless until it blows.
  // A lit bomb on the ground can be KICKED (stomp it or run into it): it skids away, rebounds off
  // the walls and blows up at once if it hits Jangles' ball. Any blast that reaches his ball (or
  // him, mid-cartwheel) knocks him off: his own bombs are the trap.
  class JgBomb extends J.Ent {
    constructor(level, boss, x0, y0, x1, y1, T, fuse, drop) {
      super(level, x0 - 6, y0 - 12, 12, 12); this.boss = boss; this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1; this.drop = drop; this.fuse = fuse; this.isBomb = true;
      this.T = drop ? Math.max(8, Math.round(Math.sqrt(2 * Math.max(1, y1 - y0) / 0.25))) : T; this.alwaysAwake = true; this.light = 18; this.st = 'fly'; this.st0 = 0; this.bx = x0; this.by = y0;
      this.left = fuse; this.vx = 0; this.vy = 0; this.kicked = false; this.kickCd = 0; this.toss = 0;
    }
    kick(d) {
      const L = this.level;
      this.kicked = true; this.vx = d * 3.4; this.kickCd = 12; this.left = Math.max(this.left, 46);
      J.audio.play('kick'); L.particles.add({ type: 'ring', x: this.bx, y: this.by - 6, r0: 2, r1: 12, life: 8, color: '#ffffff' }); L.dust(this.bx - d * 6, this.by, 3, -d);
    }
    explode() {
      const L = this.level, B = this.boss;
      this.st = 'boom'; this.st0 = this.t; this.light = 64;
      L.particles.burst(this.bx, this.by - 8, 16, { color: ['#ffffff', '#ffd23e', '#ff8a2a', '#ff6a6a'], speed: 3, life: 24, size: 3, fade: true, shrink: true, drag: 0.9 });
      L.particles.add({ type: 'ring', x: this.bx, y: this.by - 8, r0: 4, r1: 24, life: 12, color: '#ffffff' });
      J.audio.play('break'); L.shake(3, 8);
      B.blastAt(this.bx, this.by - 8, 24);
      if (this.toss && this.toss === B.tossAct && --B.tossLeft === 0 && B.lastKnock < this.toss && B.mode !== 'dead') B.missed('kick', 'KICK A BOMB AT HIM!');
    }
    update() {
      this.t++; const L = this.level, u = this.t - this.st0, p = this.p, B = this.boss, W = L.room.pxW;
      if (this.st === 'fly') {
        const q = Math.min(1, this.t / this.T);
        this.bx = lerp(this.x0, this.x1, q); this.by = this.drop ? this.y0 + (this.y1 - this.y0) * q * q : lerp(this.y0, this.y1, q) - Math.sin(q * Math.PI) * 48;
        if (this.t % 3 === 0) L.particles.add({ x: this.bx + 2, y: this.by - 16, vy: -0.4, life: 10, color: J.pick(['#ffd23e', '#fff6a8', '#ff8a2a']), size: 1, fade: true, glow: true });
        if (q >= 1) { this.st = 'lit'; this.st0 = this.t; J.audio.play('step'); L.dust(this.bx, this.by, 2); }
      } else if (this.st === 'lit') {
        const left = --this.left;
        if (left % (left < 20 ? 5 : 10) === 0) J.audio.play('tick');
        if (u % 3 === 0) L.particles.add({ x: this.bx + 2, y: this.by - 16, vy: -0.6, vx: J.rr(-0.3, 0.3), life: 10, color: J.pick(['#ffd23e', '#ffffff']), size: 1, fade: true, glow: true });
        if (this.kickCd > 0) this.kickCd--;
        if (this.kicked) {
          // skidding: rebounds off the walls, drops off ledges
          this.bx += this.vx;
          if (this.bx < TS + 6 || this.bx > W - TS - 6) { this.bx = clamp(this.bx, TS + 6, W - TS - 6); this.vx = -this.vx; J.audio.play('bump'); }
          const fl = floorBelow(L.room, this.bx, this.by - 4);
          if (this.by < fl || this.vy < 0) { this.vy = Math.min(this.vy + 0.3, 6); this.by = Math.min(fl, this.by + this.vy); if (this.by >= fl) this.vy = 0; }
          if (u % 2 === 0) L.particles.add({ x: this.bx - J.sign(this.vx) * 6, y: this.by - 2, life: 10, color: J.pick(['#e8dcc8', '#c8b8a8']), size: 2, fade: true });
          this.x1 = this.bx; this.y1 = this.by;
        }
        this.x = this.bx - 6; this.y = this.by - 12;
        // Jamie kicks it: a stomp (bounces him off it) or running into it. Standing still under a
        // falling bomb is no kick: it just blows up on him.
        if (this.kickCd === 0 && alive(p) && J.overlap(this, p)) {
          const d = J.sign(this.bx - p.cx);
          if ((p.vy > 0 || p.poundT > 0) && p.prevBottom <= this.y + 8 + Math.max(0, p.vy - 3)) { J.stompBounce(p, L, this.bx, this.y); this.kick(d || p.facing || 1); }
          else if (p.state !== 'hurt' && Math.abs(p.vx) > 0.4 && J.sign(p.vx) === (d || J.sign(p.vx))) this.kick(J.sign(p.vx));
        }
        if (left <= 0 || (this.kicked && B.bombTouch(this))) this.explode();
      } else {
        // the blast hurts for a few frames, inside the ring
        if (u < 5 && alive(p) && p.iframes === 0 && !(p.invincible > 0)) {
          const qx = clamp(this.bx, p.x, p.x + p.w) - this.bx, qy = clamp(this.by - 8, p.y, p.y + p.h) - (this.by - 8);
          if (qx * qx + qy * qy < 22 * 22) p.hurt(this);
        }
        if (u >= 5) this.dead = true;
      }
      this.x = this.bx - 6; this.y = this.by - 12;
    }
    draw(ctx, cx, cy) {
      const X1 = Math.round(this.x1 - cx), Y1 = Math.round(this.y1 - cy);
      if (this.st === 'boom') return;
      // the blast ring on the ground
      const left = this.st === 'lit' ? this.left : 99, hot = left < 24 && this.t % 6 < 3;
      ctx.save(); ctx.beginPath(); ctx.rect(X1 - 26, Y1 - 34, 52, 34); ctx.clip();
      ctx.globalAlpha = this.st === 'fly' ? 0.45 : 0.75; ctx.fillStyle = hot ? '#ffffff' : '#ff5a6a'; J.pxRing(ctx, X1, Y1 - 6, 22);
      ctx.globalAlpha = 1; ctx.restore();
      ctx.fillStyle = hot ? '#ffffff' : '#ff5a6a'; ctx.fillRect(X1 - 22, Y1 - 1, 44, 1);
      const flash = this.st === 'lit' && (left < 24 ? this.t % 4 < 2 : this.t % 12 < 2);
      const spin = this.kicked ? ((this.t >> 1) & 1) : (this.t >> 2) & 1;
      A.draw(ctx, spin ? 'jg_bomb1' : 'jg_bomb2', Math.round(this.bx - cx), Math.round(this.by - cy), flash ? (this.vx < 0 ? O_WF : O_W) : this.vx < 0 ? O_F : O_N);
    }
  }

  // a confetti cannonball: high arc onto a marked spot, bursts on landing. A shot from a cannon
  // Jamie has turned flies at Jangles instead (harmless to Jamie on the way) and knocks him off.
  class JgCball extends J.Ent {
    constructor(level, boss, x0, y0, x1, y1, T, h, atBoss) { super(level, x0 - 6, y0 - 6, 12, 12); this.boss = boss; this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1; this.T = T; this.hh = h; this.atBoss = atBoss; this.alwaysAwake = true; this.light = 24; this.q = 0; this.bossHazard = true; }
    update() {
      this.t++; const L = this.level, p = this.p, q = this.q = Math.min(1, this.t / this.T);
      if (this.atBoss && this.boss.canKnock()) { const tg = this.boss.target(this.T - this.t); this.x1 = lerp(this.x1, tg.x, 0.2); this.y1 = lerp(this.y1, tg.y + 7, 0.2); } // homes in on him
      const x = lerp(this.x0, this.x1, q), y = lerp(this.y0, this.y1 - 7, q) - Math.sin(q * Math.PI) * this.hh;
      this.x = x - 6; this.y = y - 6;
      if (this.t % 3 === 0) L.particles.add({ x, y, life: 14, color: J.pick(this.atBoss ? ['#ffd23e', '#ffffff'] : CONF), size: this.atBoss ? 2 : 1, fade: true });
      if (!this.atBoss) hurtBox(p, this);
      if (q >= 1) {
        confetti(L, x, y, 14, 3); L.particles.add({ type: 'ring', x, y, r0: 2, r1: 16, life: 10, color: '#ffffff' }); J.audio.play('pop'); L.shake(2, 6);
        const b = { x: x - 14, y: y - 14, w: 28, h: 28 }; hurtBox(p, b);
        this.boss.blastAt(x, y, this.atBoss ? 22 : 14);
        this.dead = true;
      }
    }
    draw(ctx, cx, cy) {
      const X1 = Math.round(this.x1 - cx), Y1 = Math.round(this.y1 - cy), r = Math.round(4 + (1 - this.q) * 14);
      if (this.atBoss) { ctx.fillStyle = this.t % 4 < 2 ? '#ffffff' : '#ffd23e'; J.pxRing(ctx, X1, Y1 - 7, r + 4); }
      else { ctx.fillStyle = this.q > 0.7 ? (this.t % 4 < 2 ? '#ffffff' : '#ff5a6a') : '#ffd23e'; J.pxRing(ctx, X1, Y1 - 7, r); ctx.fillRect(X1 - 10, Y1 - 1, 20, 1); }
      A.draw(ctx, 'jg_cball', Math.round(this.cx - cx), Math.round(this.cy - cy));
    }
  }

  // a circus cannon lowered onto a podium: the spark runs down its fuse, then it fires at Jamie.
  // If Jamie gets to it (jump onto the podium and touch it) it swivels round onto Jangles.
  class JgCannon extends J.Ent {
    constructor(level, boss, x, dir, delay, shots) {
      super(level, x - 16, 0, 32, 26); this.boss = boss; this.px = x; this.dir = dir; this.delay = delay; this.shots = shots; this.alwaysAwake = true; this.light = 26;
      this.top = floorBelow(level.room, x, boss.ropeY + 8); this.yb = level.cam.y - 50; this.ys = this.yb; this.st = 'wait'; this.st0 = 0; this.fuseLen = 54;
    }
    set(st) { this.st = st; this.st0 = this.t; }
    leave() { if (this.st !== 'raise') this.set('raise'); }
    update() {
      this.t++; const L = this.level, u = this.t - this.st0;
      switch (this.st) {
        case 'wait': if (u >= this.delay) { this.set('lower'); J.audio.play('crumble'); } break;
        case 'lower': this.yb = lerp(this.ys, this.top, J.ease.outQuad(Math.min(1, u / 40))); if (u >= 40) { this.set('fuse'); J.audio.play('thud'); L.dust(this.px, this.top, 4); this.fuseLen = 54; } break;
        case 'fuse': {
          if (u % 8 === 0) J.audio.play('tick');
          if (this.turned && u % 4 === 0) L.particles.add({ x: this.px + J.rr(-12, 12), y: this.yb - 26, vy: -0.8, life: 14, color: J.pick(['#ffd23e', '#ffffff']), size: 1, fade: true, glow: true });
          const k = u / this.fuseLen, fx = this.px - this.dir * lerp(24, 12, k), fy = this.yb - lerp(26, 17, k);
          if (u % 2 === 0) L.particles.add({ x: fx, y: fy, vy: -0.8, vx: J.rr(-0.5, 0.5), life: 10, color: J.pick(['#ffd23e', '#ffffff', '#ff8a2a']), size: 1, fade: true, glow: true });
          if (u >= this.fuseLen) this.fire();
          break;
        }
        case 'fired': if (u >= 30) { if (this.shots > 0) { this.set('fuse'); this.fuseLen = 36; } else this.set('raise'); } break;
        case 'raise': this.yb -= Math.min(4, 1 + u * 0.15); if (this.yb < L.cam.y - 60) this.dead = true; break;
        default: break;
      }
      this.x = this.px - 16; this.y = this.yb - 26;
      const p = this.p;
      if (!this.turned && (this.st === 'fuse' || this.st === 'fired') && alive(p) && J.overlap(this, p)) {
        this.turned = true; this.flash = 12; J.audio.play('select'); J.audio.play('kick');
        L.popText(this.px, this.yb - 40, 'AIM!', '#ffd23e'); L.particles.add({ type: 'ring', x: this.px, y: this.yb - 14, r0: 3, r1: 22, life: 12, color: '#ffd23e' });
        if (this.st === 'fuse' && this.fuseLen - (this.t - this.st0) < 24) this.st0 = this.t - this.fuseLen + 24; // never fires on Jamie's toes
      }
      if (this.flash > 0) this.flash--;
    }
    fire() {
      const L = this.level, B = this.boss, p = this.p, W = L.room.pxW, T = B.phase === 3 ? 58 : 66;
      this.shots--; this.set('fired');
      const mx = this.px + this.dir * 18, my = this.yb - 24;
      if (this.turned) {
        // turned on its master: aimed where he will be
        const tg = B.target(T);
        L.add(new JgCball(L, B, mx, my, tg.x, tg.y + 7, T, Math.max(30, my - tg.y + 40), true));
      } else {
        const tx = clamp(p.cx + p.vx * 16, 30, W - 30), ty = floorBelow(L.room, tx, Math.min(p.y + p.h - 4, B.floorY - 4));
        L.add(new JgCball(L, B, mx, my, tx, ty, T, 70, false));
      }
      J.audio.play('cannon'); L.shake(3, 8);
      L.particles.burst(mx, my, 8, { color: ['#ffffff', '#d8d4e8', '#a49ec0'], speed: 1.5, angle: this.dir > 0 ? -0.5 : Math.PI + 0.5, spread: 1.2, life: 26, size: 3, fade: true, drag: 0.9 });
      confetti(L, mx, my, 6, 2);
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.px - cx), Y = Math.round(this.yb - cy), u = this.t - this.st0;
      if (this.st === 'wait') return;
      if (this.st === 'lower' || this.st === 'raise') { ctx.fillStyle = '#c8a870'; ctx.fillRect(X - 1, 0, 2, Math.max(0, Y - 28)); }
      const shake = this.st === 'fuse' && this.fuseLen - u < 14 ? (u % 4 < 2 ? 1 : -1) : 0;
      A.draw(ctx, this.st === 'fired' && u < 10 ? 'jg_cannon2' : 'jg_cannon1', X + shake, Y, so(this.dir < 0, this.flash > 0 && this.flash % 4 < 2));
      if (this.turned && this.st !== 'raise') {
        // a golden reticle rides on Jangles while a turned cannon is loaded
        const B = this.boss, tg = B.target(0), tx = Math.round(tg.x - cx), ty = Math.round(tg.y - cy), r = 14 + (this.t % 16 < 8 ? 0 : 2);
        if (B.canKnock()) { ctx.fillStyle = '#ffd23e'; J.pxRing(ctx, tx, ty, r); ctx.fillRect(tx - r - 4, ty, 6, 1); ctx.fillRect(tx + r - 1, ty, 6, 1); ctx.fillRect(tx, ty - r - 4, 1, 6); ctx.fillRect(tx, ty + r - 1, 1, 6); }
        star(ctx, X, Y - 34, this.t % 8 < 4 ? '#ffd23e' : '#ffffff');
      }
      if (this.st === 'fuse') {
        // the fuse, burning down to the touch hole
        const k = u / this.fuseLen, x0 = X - this.dir * 24, y0 = Y - 26, x1 = X - this.dir * 12, y1 = Y - 17, sx = lerp(x0, x1, k), sy = lerp(y0, y1, k);
        ctx.fillStyle = INK; pxLine(ctx, sx, sy + 1, x1, y1 + 1); ctx.fillStyle = '#c8a870'; pxLine(ctx, sx, sy, x1, y1);
        star(ctx, Math.round(sx), Math.round(sy), this.t % 4 < 2 ? '#ffffff' : '#ffd23e');
      }
    }
  }

  // jack-in-the-box: one holds the real Jangles (golden, jingling bells); the grey-belled decoys spit pins
  class JgJack extends J.Ent {
    constructor(level, boss, x, real, delay) {
      super(level, x - 12, -60, 24, 30); this.boss = boss; this.bx = x; this.real = real; this.delay = delay; this.alwaysAwake = true;
      this.st = 'drop'; this.st0 = 0; this.ext = 0; this.by = level.cam.y - 20; this.vy = 0; this.prongs = new Prongs(); this.enemy = !real; this.warn = 0; this.light = 34; this.fd = 1; this.chx = x; this.chy = this.by - 26;
    }
    set(st) { this.st = st; this.st0 = this.t; }
    update() {
      this.t++; const L = this.level, B = this.boss, FL = B.floorY, p = this.p, u = this.t - this.st0;
      this.fd = p.cx < this.bx ? -1 : 1;
      switch (this.st) {
        case 'drop':
          if (this.t < this.delay) break;
          this.vy = Math.min(this.vy + 0.35, 7); this.by += this.vy;
          if (this.by >= FL) { this.by = FL; this.set('rattle'); J.audio.play('thud'); L.shake(2, 6); L.dust(this.bx - 12, FL, 3, -1); L.dust(this.bx + 12, FL, 3, 1); }
          break;
        case 'rattle':
          // the real one jingles and glitters even with the lid shut
          if (this.real && u % 6 === 0) L.particles.add({ x: this.bx + J.rr(-12, 12), y: FL - 24 + J.rr(-2, 2), vy: -0.8, life: 18, color: J.pick(['#ffd23e', '#fff6a8', '#ffffff']), size: 1, fade: true, glow: true });
          if (this.real && u % 16 === 0) J.audio.play('coin');
          if (u >= 50) { this.set('pop'); J.audio.play('spring'); L.particles.add({ type: 'ring', x: this.bx, y: FL - 26, r0: 2, r1: 16, life: 10, color: '#ffffff' }); }
          break;
        case 'pop': this.ext = Math.min(1, u / 10); if (u >= 10) { this.set('up'); this.prongs.kick(0, -5); } break;
        case 'up':
          if (this.real) {
            if (u % 24 === 0) J.audio.play('coin');
            if (u % 5 === 0) { const i = (u / 5 | 0) % 3; L.particles.add({ x: this.prongs.p[i * 2] + J.rr(-3, 3), y: this.prongs.p[i * 2 + 1] + 4, vy: -0.6, life: 16, color: J.pick(['#ffd23e', '#ffffff']), size: 1, fade: true, glow: true }); }
          } else {
            // a decoy flashes and gasps, then spits a pin at Jamie
            const c = (u + this.delay * 4) % 96;
            this.warn = c >= 64 && c < 88 ? 1 : 0;
            if (c === 64) { J.audio.play('tick'); this.aimA = Math.atan2(p.y + p.h / 2 - (this.chy - 12), p.cx - this.chx); } // aim locked 24 frames ahead
            if (c === 88 && this.aimA !== undefined) { const a = this.aimA; L.add(new JgPin(L, this.chx + this.fd * 6, this.chy - 8, Math.cos(a) * 1.7, Math.sin(a) * 1.7)); J.audio.play('pop'); }
          }
          break;
        case 'retract': this.ext = Math.max(0, 1 - u / 8); if (u >= 8) this.burst(); break;
        default: break;
      }
      this.chx = this.bx; this.chy = this.by - 26 - this.ext * 12 + (this.st === 'up' ? Math.round(Math.sin(this.t * 0.16) * 2) : 0);
      this.x = this.chx - 12; this.y = this.chy - 26; this.w = 24; this.h = 30;
      this.prongs.update(this.chx, this.chy, this.fd, 0);
      // stomping a decoy pops it; touching one is harmless
      if (!this.real && this.st === 'up' && alive(p) && J.overlap(this, p) && (p.vy > 0 || p.poundT > 0) && p.prevBottom <= this.y + 10 + Math.max(0, p.vy - 3)) { J.stompBounce(p, L, this.cx, this.y); this.pop(); }
    }
    hit() { if (this.real || this.st !== 'up') return 'pass'; this.pop(); return 'hit'; }
    pop() {
      const L = this.level; this.dead = true;
      confetti(L, this.chx, this.chy - 10, 16, 2.5); L.particles.add({ type: 'ring', x: this.chx, y: this.chy - 12, r0: 3, r1: 20, life: 12, color: '#d2acff' });
      J.audio.play('pop'); J.audio.play('bump'); L.popText(this.chx, this.chy - 44, 'DECOY!', '#d2acff');
    }
    finish() { if (!this.dead && this.st !== 'retract') this.set('retract'); }
    burst() { confetti(this.level, this.bx, this.by - 14, 10, 2); J.audio.play('pop'); this.dead = true; }
    draw(ctx, cx, cy) {
      const B = this.boss, X = Math.round(this.bx - cx), Yb = Math.round(this.by - cy), u = this.t - this.st0, FL = B.floorY;
      if (this.st === 'drop') {
        if (this.t < this.delay) return;
        const k = clamp(1 - (FL - this.by) / 200, 0.2, 1), w = Math.round(14 * k); ctx.fillStyle = 'rgba(20,10,30,0.45)'; ctx.fillRect(X - w, Math.round(FL - cy) - 2, w * 2, 2);
      }
      const sh = this.st === 'rattle' ? (u % 6 < 3 ? 1 : -1) : 0;
      if (this.ext > 0) {
        const hx = Math.round(this.chx - cx), hy = Math.round(this.chy - cy), white = this.real ? B.flash > 0 && B.flash % 6 < 3 : this.warn && this.t % 4 < 2;
        coil(ctx, X, Yb - 22, hx, hy + 2, 3, 4);
        ctx.fillStyle = INK; J.pxDisc(ctx, hx, hy + 1, 6); ctx.fillStyle = '#fff2ea'; J.pxDisc(ctx, hx, hy + 1, 5); ctx.fillStyle = '#a888b0'; ctx.fillRect(hx - 4, hy + 4, 9, 1);
        this.prongs.draw(ctx, cx, cy, hx, hy, this.fd, !this.real, white);
        A.draw(ctx, 'jg_head_' + (this.real || !this.warn ? 'grin' : 'shock'), hx, hy, this.real || white ? so(this.fd < 0, white) : this.fd < 0 ? O_DULLF : O_DULL);
      }
      A.draw(ctx, this.ext > 0 ? 'jg_box_open' : 'jg_box', X + sh, Yb);
    }
  }

  class Jangles extends StageBoss {
    constructor(level, x, y) {
      super(level, x, y, 24, 50);
      this.name = 'JESTER JANGLES'; this.sub = 'MADCAP KING OF THE BIG TOP';
      this.hurtColor = '#ffd23e';
      this.floorY = y + 16; this.ropeY = this.floorY - 88;
      this.hx = x + 8; this.hy = this.floorY - 62; this.form = 'mount';
      // the ball (b*), the unicycle wheel (w*) and what he is riding
      this.riding = 'ball'; this.bx = this.hx; this.bAir = 0; this.bvx = 0; this.bvy = 0; this.rot = 0; this.ballScale = 1; this.bSquash = 0; this.ballGone = false; this.bo = { sx: 1, sy: 1 };
      this.wheel = 'none'; this.ux = this.hx; this.uvx = 0; this.wx = 0; this.wy = 0; this.wvx = 0; this.wvy = 0;
      this.prongs = new Prongs(); this.jugT = 0; this.jugRate = 0.028; this.jugN = 3; this.jugKind = 'pin';
      this.lean = 0; this.squash = 0; this.spring = 0; this.throwT = 0; this.tada = 0; this.thrown = 0; this.arc = null; this.clones = 0; this.cartA = 0; this.cartV = 0; this.cdir = 1;
      this.pz = { f0x: 0, f0y: 0, f1x: 0, f1y: 0, h0x: 0, h0y: 0, h1x: 0, h1y: 0, chx: 0, chy: 0, mood: 'idle', droop: 0, knee: 2, jug: false, hold: false };
      this.jp = { x: 0, y: 0, k: 0 }; this.aim = { x: 0, y: 0, on: false, lock: false };
      this.bRect = { x: 0, y: 0, w: 36, h: 38 }; this.wRect = { x: 0, y: 0, w: 22, h: 22 };
      this.light = 60; this.lightA = 0.8; this.bossKind = 'jangles'; this.lastKnock = -9999; this.actT = 0; this.tossLeft = 0;
      this.pose(); this.sync();
    }
    get vulnerable() { return (this.mode === 'dazed' && this.mt > 6) || (this.mode === 'boxes' && !!this.realJack && this.realJack.st === 'up'); }
    resume(ph) {
      this.setUpStage();
      if (ph === 3) {
        const W = this.level.room.pxW;
        this.ballGone = true; this.rope.ext = 1; this.riding = 'uni'; this.wheel = 'ride'; this.ux = W / 2 + 40; this.form = 'mount';
      }
      this.tada = 40; this.setMode('roll'); this.mt = (ph === 1 ? 70 : ph === 2 ? 50 : 40) - 40; this.mount(); this.pose(); this.sync();
    }
    // a Bomb Bag blast knocks him off whatever he rides, just like his own bombs (no damage by itself)
    hitByPower(kind, dmg, src) {
      if (kind === 'bomb' && !this.vulnerable && this.canKnock()) { this.knockOff(src ? src.cx : this.hx); return false; }
      return super.hitByPower(kind, dmg, src);
    }
    setMode(m) { super.setMode(m); this.sub2 = 0; }
    face() { this.dir = this.p.cx < this.hx ? -1 : 1; }
    setUpStage() {
      if (this.stage) return; this.stage = true;
      const L = this.level, W = L.room.pxW;
      this.poles = [TS * 4.5, W - TS * 4.5];
      L.add(new JgRig(L, this));
      this.rope = L.add(new JgRope(L, this, this.poles[0], this.poles[1], this.ropeY));
    }
    update() { this.setUpStage(); super.update(); }
    // 'wait' (before the intro): just juggle on the ball
    fall() { this.jugT += this.jugRate; this.mount(); this.pose(); this.sync(); this.prongs.update(this.pz.chx, this.pz.chy, this.dir, 0); }
    startArc(x1, y1, T, h) { this.arc = { x0: this.hx, y0: this.hy, x1, y1, T, h, u: 0 }; }
    stepArc() {
      const a = this.arc; if (!a) return true;
      a.u++; const q = Math.min(1, a.u / a.T);
      this.hx = lerp(a.x0, a.x1, q); this.hy = lerp(a.y0, a.y1, q) - Math.sin(q * Math.PI) * a.h;
      if (q >= 1) { this.arc = null; return true; }
      return false;
    }
    rideTo(tx, sp) {
      const W = this.level.room.pxW;
      if (this.riding === 'ball') {
        this.bvx = J.approach(this.bvx, clamp((tx - this.bx) * 0.04, -sp, sp), 0.06);
        this.bx = clamp(this.bx + this.bvx, TS + 22, W - TS - 22); this.rot += this.bvx / 21; this.lean = this.bvx * 3;
      } else if (this.riding === 'uni') {
        this.uvx = J.approach(this.uvx, clamp((tx - this.ux) * 0.04, -sp, sp), 0.06);
        this.ux = clamp(this.ux + this.uvx, this.poles[0] + 26, this.poles[1] - 26); this.rot += this.uvx / 12; this.lean = this.uvx * 3;
      }
    }
    // hip position from whatever he rides
    mount() {
      const FL = this.floorY;
      if (this.riding === 'ball') { this.hx = this.bx; this.hy = FL - this.bAir - 43 * this.ballScale - 19 + this.squash * 6 + (this.bAir > 0 ? 0 : Math.round(Math.sin(this.t * 0.12))); }
      else if (this.riding === 'uni') { this.hx = this.ux; this.wx = this.ux; this.wy = this.ropeY - 13; this.hy = this.wy - 19 + this.squash * 4; }
      if (this.wheel === 'carry') { this.wx = this.hx; this.wy = this.hy + 19; }
    }
    looseBall() {
      const W = this.level.room.pxW;
      if (this.bAir > 0 || this.bvy < 0) { this.bvy += 0.3; this.bAir = Math.max(0, this.bAir - this.bvy); if (this.bAir <= 0) this.bvy = this.bvy > 2 ? -this.bvy * 0.4 : 0; }
      this.bx += this.bvx; this.bvx *= 0.972; this.rot += this.bvx / 21;
      if (this.bx < TS + 22 || this.bx > W - TS - 22) { this.bx = clamp(this.bx, TS + 22, W - TS - 22); this.bvx = -this.bvx * 0.6; if (Math.abs(this.bvx) > 0.6) J.audio.play('bump'); }
    }
    looseWheel() {
      const FL = this.floorY;
      this.wvy += 0.3; this.wy += this.wvy; this.wx += this.wvx; this.rot += this.wvx / 12;
      if (this.wy >= FL - 13) { this.wy = FL - 13; if (this.wvy > 2) { this.wvy *= -0.4; J.audio.play('bump'); } else this.wvy = 0; this.wvx *= 0.9; }
    }
    // position of juggled object i: a three-ball cascade between his hands
    jugPos(i) {
      const tau = this.jugT * 3, g = Math.floor((tau - i) / 3) * 3 + i, s = tau - g, from = (g & 1) ? 1 : -1, hx = this.hx, hy = this.hy - 6, jp = this.jp;
      if (s < 2) { const q = s / 2; jp.x = hx + lerp(from * 6, -from * 12, q); jp.y = hy - Math.sin(q * Math.PI) * 42; jp.k = Math.floor(s * 6); }
      else { const q = s - 2; jp.x = hx + lerp(-from * 12, -from * 6, q); jp.y = hy + Math.sin(q * Math.PI) * 4; jp.k = 0; }
      return jp;
    }
    // where hands, feet and chin go this frame (world space), and his face
    pose() {
      const z = this.pz, m = this.mode, d = this.dir, t = this.t, u = this.mt, FL = this.floorY, hx = this.hx, hy = this.hy, f = this.form;
      z.jug = false; z.hold = false; z.knee = 2; z.droop = 0; z.mood = 'idle';
      z.chx = hx + this.lean * 0.7; z.chy = hy - 20;
      if (f === 'cart') { z.chx = hx; z.chy = hy + 15; }
      else if (f === 'sit') { z.chx = hx + d * 3; z.chy = hy - 18; }
      // feet
      if (this.spring > 0) { z.f0x = hx - d * 6; z.f1x = hx + d * 6; z.f0y = z.f1y = f === 'air' ? hy + 22 : FL - 6; }
      else if (f === 'mount' && this.riding === 'ball') { const top = FL - this.bAir - 43 * this.ballScale, w = Math.sin(this.rot * 3) * 2; z.f0x = hx - d * 5 + w; z.f1x = hx + d * 5 - w; z.f0y = z.f1y = top - 6; z.knee = 2 + this.squash * 4; }
      else if ((f === 'mount' && this.riding === 'uni') || this.wheel === 'carry') { const a = this.rot; z.f0x = this.wx - Math.cos(a) * 5; z.f0y = this.wy - Math.sin(a) * 5; z.f1x = this.wx + Math.cos(a) * 5; z.f1y = this.wy + Math.sin(a) * 5; z.knee = 3; }
      else if (f === 'sit') { z.f0x = hx + d * 12; z.f0y = FL - 6; z.f1x = hx + d * 21; z.f1y = FL - 7; z.knee = -4 * d; }
      else { const s = Math.sin(t * 0.5) * 3; z.f0x = hx - d * 6 + s; z.f0y = hy + 16; z.f1x = hx + d * 6 - s; z.f1y = hy + 15; z.knee = 3; }
      // hands
      const shY = hy - 16, s0 = hx - d * 9, s1 = hx + d * 9;
      if (f === 'sit') { z.h0x = hx - d * 13; z.h0y = FL - 6; z.h1x = hx + d * 14; z.h1y = FL - 10; z.mood = 'dizzy'; z.droop = 1; }
      else if (f === 'air') { const s = Math.sin(t * 0.6) * 5; z.h0x = s0 - d * 8; z.h0y = shY - 12 + s; z.h1x = s1 + d * 8; z.h1y = shY - 12 - s; z.mood = 'shock'; z.droop = 0.3; }
      else if (m === 'wobble') { const a = t * 0.45; z.h0x = s0 + Math.cos(a) * 12; z.h0y = shY + Math.sin(a) * 12; z.h1x = s1 + Math.cos(a + Math.PI) * 12; z.h1y = shY + Math.sin(a + Math.PI) * 12; z.mood = 'shock'; }
      else if (this.tada > 0 || (m === 'intro' && u >= 40 && u < 100)) { z.h0x = hx - d * 18; z.h0y = shY - 18; z.h1x = hx + d * 18; z.h1y = shY - 18; z.mood = 'grin'; }
      else if (this.aim.on) { z.h0x = s0 - d * 10; z.h0y = shY + 2; z.h1x = s1 + d * 3; z.h1y = shY - 15; z.hold = true; z.mood = this.aim.lock ? 'angry' : 'grin'; }
      else if (this.throwT > 0) { const k = this.throwT / 10; z.h1x = s1 + d * (13 - k * 8); z.h1y = shY - 2 - k * 12; z.h0x = s0 - d * 6; z.h0y = shY + 6; z.mood = 'grin'; if (this.jugN > 0) z.jug = true; }
      else if (this.jugN > 0 && f === 'mount') {
        const tau = this.jugT * 3, G = Math.floor(tau), fr = tau - G, side = (G & 1) ? 1 : -1, dip = Math.sin(Math.min(1, fr * 2.5) * Math.PI) * 4;
        const lx = hx - 11 + (side < 0 ? 3 : 0), ly = hy - 6 + (side < 0 ? -dip : 0), rx = hx + 11 - (side > 0 ? 3 : 0), ry = hy - 6 + (side > 0 ? -dip : 0);
        if (d > 0) { z.h0x = lx; z.h0y = ly; z.h1x = rx; z.h1y = ry; } else { z.h0x = rx; z.h0y = ry; z.h1x = lx; z.h1y = ly; }
        z.jug = true; z.mood = this.jugKind === 'bomb' ? 'whistle' : (t % 200 < 60 ? 'grin' : 'idle');
      } else { const s = Math.sin(t * 0.1) * 2; z.h0x = s0 - d * 12; z.h0y = shY + 2 + s; z.h1x = s1 + d * 12; z.h1y = shY + 2 - s; }
      if ((m === 'hop' && this.sub2 === 0) || m === 'cannons' || (m === 'transform' && u >= 40)) z.mood = 'angry';
      if (m === 'hurt' || (m === 'transform' && u < 40)) z.mood = 'hurt';
      if (m === 'dead') z.mood = u < 74 ? 'shock' : 'hurt';
      if (f === 'cart') z.mood = this.sub2 === 2 ? 'grin' : this.sub2 === 4 ? 'dizzy' : 'whistle';
    }
    sync() {
      const f = this.form, hx = this.hx, hy = this.hy, FL = this.floorY;
      if (this.mode === 'boxes' && this.realJack) { const R = this.realJack; this.x = R.x; this.y = R.y; this.w = R.w; this.h = R.h; }
      else if (f === 'hidden') { this.x = hx - 12; this.y = -400; this.w = 24; this.h = 30; }
      else if (f === 'cart') { this.x = hx - 15; this.y = hy - 15; this.w = 30; this.h = 30; }
      else if (f === 'sit') { this.x = hx - 15; this.y = hy - 44; this.w = 30; this.h = FL - (hy - 44); }
      else { this.x = hx - 12; this.y = hy - 50; this.w = 24; this.h = 50; }
      const s = this.ballScale; this.bRect.x = this.bx - 18 * s; this.bRect.y = FL - this.bAir - 40 * s; this.bRect.w = 36 * s; this.bRect.h = 38 * s;
      this.wRect.x = this.wx - 11; this.wRect.y = this.wy - 11;
    }
    pick() {
      // openings: toss (kick a bomb back), boxes (the real jack), cannons (turn one on him), and in
      // phase 3 the wire itself (bounce it while he performs)
      const S = this.phase === 1 ? ['toss', 'hop'] : this.phase === 2 ? ['boxes', 'toss', 'cartwheel', 'cannons'] : ['wire', 'drop', 'cannons'];
      const m = S[this.seq++ % S.length];
      this.setMode(m); this.thrown = 0; this.actT = this.t;
    }
    // an attack ended: if he was never knocked off during it, the opening was missed
    endAct(key, text) { if (this.lastKnock < this.actT) this.missed(key, text); }
    act() {
      const L = this.level, p = this.p, ph = this.phase, W = L.room.pxW, FL = this.floorY, m = this.mode, u = this.mt;
      this.lean *= 0.88; this.squash *= 0.86; this.jugT += this.jugRate;
      switch (m) {
        case 'intro':
          // the ta-da entrance: a juggling flourish, a fanfare of confetti, a honking laugh
          this.face();
          if (u === 40) { J.audio.play('secret'); confetti(L, this.hx - 30, this.hy - 30, 24, 4); confetti(L, this.hx + 30, this.hy - 30, 24, 4); this.prongs.kick(0, -4); }
          if (u > 70 && u < 120 && u % 12 === 0) { J.audio.play('pop'); L.popText(this.hx + this.dir * 24, this.hy - 70, 'HA!', '#ffd23e'); this.squash = 0.6; this.prongs.kick(0, 2); }
          if (u > 140) this.setMode('roll');
          break;
        case 'roll':
          // a breather between acts: he balances, juggles and keeps his distance
          if (!this.riding) { this.setMode('getup'); break; }
          this.face();
          if (this.riding === 'uni') this.rideTo(clamp(p.cx + (p.cx < W / 2 ? 70 : -70), this.poles[0] + 30, this.poles[1] - 30), 1.2);
          else this.rideTo(clamp(p.cx < W / 2 ? p.cx + 130 : p.cx - 130, 70, W - 70), ph === 1 ? 1.1 : 1.5);
          if (u > (ph === 1 ? 70 : ph === 2 ? 50 : 40)) this.pick();
          break;
        case 'toss': {
          // he swaps his pins for bombs and juggles them (whistling: the telegraph), then lobs them at
          // Jamie one by one; each lands on a red ring showing its blast. Dodge: leave the rings.
          const n = 3, t0 = 56, gap = 26;
          this.face(); this.rideTo(this.bx, 0.5);
          if (u === 1) { this.jugKind = 'bomb'; this.jugRate = 0.04; this.jugN = n; J.audio.play('select'); }
          if (u < t0 && u % 12 === 0) J.audio.play('tick');
          if (u >= t0 && (u - t0) % gap === 0 && this.thrown < n) {
            const tx = clamp(p.cx + (this.thrown === 2 ? p.vx * 24 : 0), 30, W - 30), ty = floorBelow(L.room, tx, Math.min(p.y + p.h - 4, FL - 4));
            const b = L.add(new JgBomb(L, this, this.hx + this.dir * 12, this.hy - 30, tx, ty, 46, 72, false));
            if (this.thrown === 0) { this.tossLeft = n; this.tossAct = this.actT; }
            b.toss = this.actT;
            this.thrown++; this.jugN = n - this.thrown; this.throwT = 10; J.audio.play('flap');
          }
          if (u > t0 + gap * n + 24) { this.jugKind = 'pin'; this.jugRate = 0.028; this.jugN = 3; this.setMode('roll'); }
          break;
        }
        case 'hop':
          // he crouches deep on the ball (telegraph), then makes big bounces at Jamie (two, three from
          // phase 2); a shadow marks each landing, locked at take-off (run under him). Landing on one
          // of his own lit bombs knocks him off.
          if (this.sub2 === 0) {
            this.face(); this.squash = 1; this.rideTo(this.bx, 0.3);
            if (u === 1) J.audio.play('select');
            if (u % 6 === 0) L.dust(this.bx + J.rr(-18, 18), FL, 1);
            if (u >= 34) { this.hops = 0; this.hopGo(); }
          } else if (this.sub2 === 1) {
            this.bvy += 0.24; this.bAir = Math.max(0, this.bAir - this.bvy); this.bx += this.bvx; this.rot += this.bvx / 21; this.lean = this.bvx * 2;
            if (this.bx < TS + 22 || this.bx > W - TS - 22) { this.bx = clamp(this.bx, TS + 22, W - TS - 22); this.bvx = -this.bvx * 0.5; }
            if (this.bAir <= 0 && this.bvy > 0) {
              this.hops++; this.bvy = 0; this.bSquash = 8; this.squash = 1; L.shake(4, 10); J.audio.play('thud'); L.dust(this.bx - 20, FL, 4, -1); L.dust(this.bx + 20, FL, 4, 1); this.prongs.kick(0, 5);
              if (this.hops >= (ph === 1 ? 2 : 3)) { this.setMode('roll'); this.mt = -16; break; }
              this.sub2 = 2; this.mt = 0;
            }
          } else { this.face(); this.squash = 0.6; if (u >= 12) this.hopGo(); }
          break;
        case 'tumble': case 'fall':
          if (this.stepArc()) { this.form = 'sit'; J.audio.play('thud'); L.shake(3, 10); L.dust(this.hx, FL, 6); this.prongs.kick(0, 6); this.setMode('dazed'); }
          break;
        case 'dazed':
          // the punish window: sitting in a daze with his head on show. STOMP!
          this.form = 'sit';
          if (u % 24 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.hx + J.rr(-10, 10), y: this.hy - 64, vy: -0.5, life: 20, fade: true });
          if (u > (ph === 1 ? 170 : ph === 2 ? 150 : 135)) { this.missed('daze', 'HE IS DIZZY - STOMP HIM!'); this.setMode('getup'); }
          break;
        case 'hurt':
          if (this.arc) { if (this.stepArc()) { this.form = 'sit'; L.dust(this.hx, FL, 4); } }
          if (u > 34 && !this.arc) this.setMode('getup');
          break;
        case 'getup':
          // springs pop out of his shoes and he boings back onto the ball (or, on the high wire, onto
          // the unicycle and up to the rope)
          if (this.sub2 === 0) {
            if (this.form === 'sit' && u < 22) {
              this.spring = u / 22; this.hy = FL - 8 - this.spring * 12; if (u === 1) J.audio.play('spring');
              if (this.wheel === 'loose') this.wx = J.approach(this.wx, this.hx, 2);
              break;
            }
            this.spring = 0; this.sub2 = 1; this.form = 'air'; J.audio.play('jump2'); this.prongs.kick(0, 4);
            if (this.phase === 3 && this.rope && this.rope.ext >= 1) {
              // back up to the wire, never right on top of Jamie if he is standing on it
              let tx = clamp(this.hx, this.poles[0] + 40, this.poles[1] - 40);
              if (this.rope.on && Math.abs(tx - this.p.cx) < 64) tx = clamp(this.p.cx + (tx < this.p.cx ? -72 : 72), this.poles[0] + 40, this.poles[1] - 40);
              this.wheel = 'carry'; this.startArc(tx, this.ropeY - 32, 44, 70);
            }
            else this.startArc(this.bx, FL - 62, 40, 60);
          }
          if (this.stepArc()) this.land();
          break;
        case 'boxes':
          // he bounds up into the rigging; three jack-in-the-boxes drop into the ring and pop open.
          // The real Jangles jingles (golden bells, sparkles); the grey-belled decoys spit pins.
          if (this.sub2 === 0) {
            if (u === 1) { this.riding = null; this.form = 'air'; this.startArc(this.hx, L.cam.y - 90, 30, 0); J.audio.play('spring'); this.prongs.kick(0, 6); }
            if (this.stepArc()) {
              this.sub2 = 1; this.mt = 0; this.form = 'hidden';
              const r = (Math.random() * 3) | 0;
              this.jacks = [0.25, 0.5, 0.75].map((k, i) => L.add(new JgJack(L, this, Math.round(W * k), i === r, i * 10)));
              this.realJack = this.jacks[r];
            }
          } else {
            const R = this.realJack;
            if (R && R.st === 'up' && R.t - R.st0 > 280) { this.missed('box', 'FIND THE ONE WITH GOLDEN BELLS!'); this.endBoxes(false); this.setMode('getup'); this.sub2 = 1; this.startArc(this.bx, FL - 62, 44, 70); J.audio.play('spring'); }
          }
          break;
        case 'cartwheel':
          // he hops off the ball, curls up and revs (dust, ticking, arrows: telegraph; the direction
          // is locked when he hops off), then cartwheels across the ring to the far wall. Dodge: jump
          // over him. A blast that catches him mid-cartwheel bowls him over.
          if (this.sub2 === 0) {
            if (u === 1) { this.riding = null; this.form = 'air'; this.cdir = p.cx < this.bx ? -1 : 1; this.startArc(clamp(this.bx - this.cdir * 36, TS + 20, W - TS - 20), FL - 18, 26, 30); J.audio.play('jump2'); }
            if (this.stepArc()) { this.sub2 = 1; this.mt = 0; this.form = 'cart'; this.passes = 0; this.cartV = 0; J.audio.play('land'); }
          } else if (this.sub2 === 1 || this.sub2 === 3) {
            this.cartV = J.approach(this.cartV, 0.25, 0.008); this.cartA += this.cartV * this.cdir;
            if (u % 8 === 0) { J.audio.play('tick'); L.dust(this.hx - this.cdir * 12, FL, 2, -this.cdir); }
            if (u >= (this.sub2 === 1 ? 44 : 28)) { this.sub2 = 2; this.mt = 0; J.audio.play('dash'); }
          } else if (this.sub2 === 2) {
            this.hx += this.cdir * 3.3; this.cartA += 0.32 * this.cdir;
            if (u % 3 === 0) L.particles.add({ x: this.hx - this.cdir * 14, y: FL - 18 + J.rr(-12, 12), vx: -this.cdir, life: 14, color: J.pick(CONF), size: 2, fade: true });
            if (u % 12 === 0) J.audio.play('flap');
            if (this.hx < TS + 18 || this.hx > W - TS - 18) {
              this.hx = clamp(this.hx, TS + 18, W - TS - 18); J.audio.play('thud'); L.shake(4, 12); this.passes++; this.cdir *= -1; this.prongs.kick(this.cdir * 4, -3);
              if (this.passes >= 1) { this.sub2 = 4; this.mt = 0; } else { this.sub2 = 3; this.mt = 0; this.cartV = 0.06; }
            }
          } else {
            this.cartA += 0.05 * this.cdir;
            if (u === 24) { this.form = 'air'; this.startArc(this.bx, FL - 62, 40, 70); J.audio.play('jump2'); }
            if (u > 24 && this.stepArc()) this.land();
          }
          break;
        case 'cannons': {
          // two cannons are lowered onto the podiums; their sparks run down the fuses, then confetti
          // balls arc at Jamie, each onto a marked spot. Dodge: step off the marks.
          if (u === 1) { const n = ph === 3 ? 3 : 2; this.cans = [L.add(new JgCannon(L, this, this.poles[0], 1, 0, n)), L.add(new JgCannon(L, this, this.poles[1], -1, 34, n))]; J.audio.play('select'); this.jugRate = 0.04; }
          this.face();
          if (this.riding === 'uni') this.rideTo(W / 2 + Math.sin(u * 0.02) * 60, 0.8); else this.rideTo(W / 2, 1);
          let done = u > 30;
          if (this.cans) for (const c of this.cans) if (!c.dead) done = false;
          if (done) { this.cans = null; this.jugRate = 0.028; this.endAct('cannon', 'TOUCH A CANNON TO TURN IT ON HIM!'); this.setMode('roll'); }
          break;
        }
        case 'wire': {
          // on the wire: he raises a pin and takes aim at Jamie (dotted line), locks on (line turns
          // red, ticking) 26 frames before the throw, then throws. Three pins. Dodge: move once the
          // line turns red. Opening: bounce the wire under him while he aims.
          const per = 58, k = (u / per) | 0, v = u % per, a = this.aim;
          if (k >= 3) { a.on = false; this.endAct('wire', 'JUMP ON THE WIRE TO SHAKE HIM!'); this.setMode('roll'); break; }
          this.face();
          if (v < 10) this.rideTo(clamp(p.cx + (this.ux < p.cx ? -60 : 60), this.poles[0] + 30, this.poles[1] - 30), 1.4); else this.rideTo(this.ux, 0.3);
          a.on = v < 40; a.lock = v >= 14;
          if (v === 1) J.audio.play('select');
          if (!a.lock) { a.x = p.cx; a.y = p.y + p.h / 2; }
          if (a.lock && v % 4 === 0 && v < 40) J.audio.play('tick');
          if (v === 40) { const hx = this.pz.h1x, hy = this.pz.h1y - 6, an = Math.atan2(a.y - hy, a.x - hx); L.add(new JgPin(L, hx, hy, Math.cos(an) * 2.4, Math.sin(an) * 2.4)); this.throwT = 10; J.audio.play('flap'); }
          break;
        }
        case 'drop': {
          // he juggles bombs and drops them from the wire right over Jamie; each falls onto a red ring
          const n = 4, gap = 42;
          if (u === 1) { this.jugKind = 'bomb'; this.jugRate = 0.045; this.jugN = 3; J.audio.play('select'); }
          this.face(); this.rideTo(p.cx, 1.7);
          if (u >= 40 && (u - 40) % gap === 0 && this.thrown < n) {
            const x = this.ux + this.dir * 4, ty = floorBelow(L.room, x, this.ropeY + 8);
            L.add(new JgBomb(L, this, x, this.hy - 2, x, ty, 0, 44, true)); this.thrown++; this.throwT = 8; J.audio.play('flap');
          }
          if (u > 40 + gap * n + 20) { this.jugKind = 'pin'; this.jugRate = 0.028; this.endAct('wire', 'JUMP ON THE WIRE TO SHAKE HIM!'); this.setMode('roll'); }
          break;
        }
        case 'wobble':
          // Jamie bounced the wire mid-act: arms windmilling, he teeters... and falls
          this.lean = Math.sin(u * 0.4) * (3 + u / 8);
          if (u === 1) {
            J.audio.play('select'); L.popText(this.hx, this.hy - 72, 'WHOA!', '#ffd23e');
            if (this.cans) { for (const c of this.cans) c.leave(); this.cans = null; }
            this.aim.on = false; this.jugKind = 'pin'; this.jugRate = 0.028;
          }
          if (u % 10 === 0) J.audio.play('tick');
          if (u >= this.wobDur) {
            const s = J.sign(this.lean) || 1;
            this.riding = null; this.wheel = 'loose'; this.wvy = -1; this.wvx = s * 0.8;
            this.form = 'air'; this.startArc(clamp(this.hx - s * 16, 40, W - 40), FL - 8, 34, 14); J.audio.play('jump2');
            this.setMode('fall');
          }
          break;
        case 'transform': this.transform(u); break;
        default: break;
      }
      if (this.throwT > 0) this.throwT--;
      if (this.tada > 0) this.tada--;
      if (this.bSquash > 0) this.bSquash--;
      if (this.riding !== 'ball' && !this.ballGone) this.looseBall();
      if (this.wheel === 'loose') this.looseWheel();
      this.mount(); this.pose(); this.sync();
      this.prongs.update(this.pz.chx, this.pz.chy, this.dir, this.pz.droop);
    }
    hopGo() {
      const W = this.level.room.pxW, T = 53;
      this.sub2 = 1; this.mt = 0; this.bvy = -6.4; this.bvx = clamp((this.p.cx - this.bx) / T, -2.6, 2.6);
      this.landX = clamp(this.bx + this.bvx * T, TS + 22, W - TS - 22); J.audio.play('spring'); this.squash = 0; this.prongs.kick(0, 4);
    }
    // where to aim at him (a turned cannon), T frames ahead
    target(T) {
      const W = this.level.room.pxW;
      if (this.riding === 'ball') return { x: clamp(this.bx + this.bvx * T * 0.6, 40, W - 40), y: this.floorY - this.bAir - 24 * this.ballScale };
      if (this.riding === 'uni') return { x: clamp(this.ux + this.uvx * T * 0.6, this.poles[0] + 26, this.poles[1] - 26), y: this.hy - 8 };
      return { x: this.hx, y: this.hy - 10 };
    }
    // can a blast knock him over right now? (riding, or mid-cartwheel)
    canKnock() {
      const m = this.mode;
      if (this.dying || m === 'dead' || m === 'intro' || m === 'transform' || m === 'hurt' || m === 'boxes' || m === 'getup' || m === 'dazed' || m === 'tumble' || m === 'fall' || m === 'wobble') return false;
      return (this.form === 'mount' && !!this.riding) || this.form === 'cart';
    }
    hitRect() { return this.riding === 'ball' ? this.bRect : this.riding === 'uni' ? this.wRect : this; }
    // a sliding kicked bomb touching his ball (or him, mid-cartwheel)
    bombTouch(b) { return this.canKnock() && (J.overlap(b, this.hitRect()) || J.overlap(b, this)); }
    blastAt(x, y, r) {
      if (!this.canKnock()) return;
      for (const R of [this.hitRect(), this]) {
        const qx = clamp(x, R.x, R.x + R.w) - x, qy = clamp(y, R.y, R.y + R.h) - y;
        if (qx * qx + qy * qy < r * r) { this.knockOff(x); return; }
      }
    }
    // knocked off his ball / unicycle (or bowled over mid-cartwheel): he lands on his bottom, dazed
    knockOff(sx) {
      if (!this.canKnock()) return false;
      const L = this.level, W = L.room.pxW, FL = this.floorY, s = J.sign(this.hx - sx) || -this.dir;
      this.lastKnock = this.t; this.aim.on = false; this.jugKind = 'pin'; this.jugN = 3; this.jugRate = 0.028; this.throwT = 0; this.spring = 0;
      if (this.cans) { for (const c of this.cans) c.leave(); this.cans = null; }
      this.flash = 14; L.hitstop(6); L.shake(6, 16); J.audio.play('cannon'); J.audio.play('jump2'); this.prongs.kick(s * 5, -6);
      L.popText(this.hx, this.hy - 70, J.pick(['OOF!', 'YEOW!', 'WHOOPS!']), '#ffd23e'); confetti(L, this.hx, this.hy - 20, 12, 3);
      const wasUni = this.riding === 'uni';
      if (this.riding === 'ball') { this.bvx = -s * 3.4; this.bvy = this.bAir > 0 ? 0 : -2; }
      if (wasUni) { this.wheel = 'loose'; this.wvy = -1; this.wvx = s * 0.8; }
      this.riding = null; this.form = 'air';
      this.startArc(clamp(this.hx + s * (wasUni ? 24 : 44), 50, W - 50), FL - 8, wasUni ? 36 : 40, wasUni ? 16 : 44);
      this.setMode(wasUni ? 'fall' : 'tumble');
      return true;
    }
    land() {
      if (this.wheel === 'carry') { this.riding = 'uni'; this.wheel = 'ride'; this.ux = this.hx; this.uvx = 0; }
      else { this.riding = 'ball'; this.bvx = 0; this.bAir = 0; this.bvy = 0; }
      this.form = 'mount'; this.squash = 1; J.audio.play('land'); this.prongs.kick(0, 4); this.setMode('roll');
    }
    endBoxes(hit) {
      const R = this.realJack, L = this.level, W = L.room.pxW;
      for (const j of this.jacks || []) j.finish();
      this.jacks = null; this.realJack = null;
      if (!R) return;
      this.hx = R.chx; this.hy = R.chy + 10; this.form = 'air';
      if (hit) this.startArc(clamp(R.chx - this.dir * 30, 40, W - 40), this.floorY - 8, 26, 30);
      confetti(L, R.chx, R.chy, 20);
    }
    // Jamie lands on the wire: mid-act (aiming, juggling bombs, cueing cannons) it throws him off
    // balance; between acts he just rides it out and laughs
    ropeBounce(x) {
      const m = this.mode, L = this.level;
      L.particles.add({ type: 'ring', x, y: this.ropeY, r0: 2, r1: 16, life: 12, color: '#ffffff' });
      if (this.riding !== 'uni' || this.dying || this.form !== 'mount') return;
      if (m === 'wire' || m === 'drop' || m === 'cannons') { this.lastKnock = this.t; this.wobDur = 40; this.setMode('wobble'); }
      else if (m === 'roll') { this.squash = 0.8; this.lean = J.sign(this.ux - x) * 4; if (this.t - (this.laughT || -99) > 40) { this.laughT = this.t; L.popText(this.hx, this.hy - 70, 'HA!', '#ffd23e'); J.audio.play('pop'); } }
    }
    transform(u) {
      const L = this.level, W = L.room.pxW, FL = this.floorY;
      if (u === 1) { J.audio.play('roar'); this.prongs.kick(0, -6); }
      // 1) back up onto the ball in one bound
      if (this.riding !== 'ball' && !this.ballGone && u <= 40) {
        if (u === 6) { this.startArc(this.bx, FL - 62, 34, 60); this.form = 'air'; J.audio.play('jump2'); }
        if (u > 6 && this.stepArc()) { this.riding = 'ball'; this.form = 'mount'; this.bvx = 0; this.squash = 1; J.audio.play('land'); }
        return;
      }
      if (this.shown === 1) {
        // SEND IN THE CLOWNS: he spins, his doubles flicker out of him, confetti everywhere
        this.rideTo(W / 2, 1);
        if (u === 50) { this.flash = 20; J.audio.play('giant'); L.shake(5, 24); this.clones = 1; L.flashMessage('SEND IN THE CLOWNS!'); confetti(L, 40, FL - 60, 24, 4); confetti(L, W - 40, FL - 60, 24, 4); }
        if (u > 50 && u < 110 && u % 10 === 0) { J.audio.play('pop'); confetti(L, this.hx + J.rr(-50, 50), this.hy - 40, 8); }
        if (u > 50) this.clones = Math.max(0, 1 - (u - 50) / 60);
        if (u > 50 && u < 110) this.dir = (u >> 3) & 1 ? 1 : -1;
        if (u >= 124) { this.shown = 2; this.seq = 0; this.clones = 0; this.tada = 30; this.setMode('roll'); }
        return;
      }
      // THE HIGH WIRE: the ball swells and pops, the wire unrolls between the poles, a unicycle drops
      // onto it and he lands on the seat
      if (u > 40 && u < 80) { this.ballScale = 1 + (u - 40) / 40 * 0.3; this.lean = u % 4 < 2 ? 1.5 : -1.5; if (u % 6 === 0) J.audio.play('tick'); }
      if (u === 80) {
        this.ballGone = true; this.ballScale = 1; this.riding = null; this.form = 'air';
        J.audio.play('cannon'); J.audio.play('break'); L.shake(8, 26); L.hitstop(4);
        L.particles.burst(this.bx, FL - 26, 30, { color: ['#d0243e', '#ff6a6a', '#3a7ae6', '#ffffff', '#ffd23e'], speed: 4.5, life: 50, size: 3, g: 0.15, drag: 0.95 });
        L.particles.add({ type: 'ring', x: this.bx, y: FL - 26, r0: 6, r1: 50, life: 18, color: '#ffffff' });
        this.startArc(W / 2, this.ropeY - 32, 64, 80); this.rope.ext = 0.001; J.audio.play('vine');
        this.wheel = 'drop'; this.wx = W / 2; this.wy = L.cam.y - 30; this.wvy = 0;
      }
      if (u > 80) {
        if (this.wheel === 'drop') { this.wvy += 0.3; this.wy = Math.min(this.ropeY - 13, this.wy + this.wvy); this.rot += 0.1; if (this.wy >= this.ropeY - 13) { this.wheel = 'ride'; J.audio.play('thud'); this.ux = this.wx; } }
        if (this.form === 'air' && this.stepArc()) { this.riding = 'uni'; this.wheel = 'ride'; this.ux = W / 2; this.form = 'mount'; this.squash = 1; this.tada = 50; J.audio.play('secret'); confetti(L, this.hx, this.hy - 40, 24, 4); L.flashMessage('THE HIGH WIRE ACT!'); }
      }
      if (u >= 190) { this.shown = 3; this.seq = 0; this.setMode('roll'); }
    }
    onHit() {
      if (this.mode === 'boxes') this.endBoxes(true);
      this.aim.on = false; this.jugKind = 'pin'; this.jugN = 3; this.jugRate = 0.028; this.spring = 0;
      if (this.cans) { for (const c of this.cans) c.leave(); this.cans = null; }
      this.prongs.kick(J.rr(-3, 3), -5);
      super.onHit();
    }
    contact() {
      const p = this.p, m = this.mode;
      if (!alive(p) || m === 'intro') return;
      if (m === 'boxes') { if (this.vulnerable) this.stompCheck(true); return; }
      if (this.form === 'hidden') return;
      if (this.stompCheck(this.vulnerable)) return;
      if (m === 'dazed' || m === 'hurt' || m === 'transform' || m === 'tumble' || m === 'fall' || m === 'getup' || m === 'wobble') return;
      this.hurtPlayer();
      if (this.riding === 'ball') hurtBox(p, this.bRect);
      else if (this.riding === 'uni') hurtBox(p, this.wRect);
    }
    firework(x, y) {
      const L = this.level, c = [['#ff6a6a', '#ffd23e'], ['#36c8b0', '#a0f4dc'], ['#d2acff', '#ffffff'], ['#3a7ae6', '#94ccff']][(this.mt >> 4) % 4];
      L.particles.burst(x, y, 30, { color: [c[0], c[1], '#ffffff'], speed: 3.4, speedMin: 2.4, life: 50, size: 2, g: 0.04, drag: 0.95, fade: true, glow: true });
      L.particles.burst(x, y, 10, { color: c[1], speed: 1.2, life: 30, size: 3, fade: true, shrink: true, glow: true });
      L.particles.add({ type: 'ring', x, y, r0: 2, r1: 34, life: 16, color: c[0] }); L.particles.add({ type: 'ring', x, y, r0: 1, r1: 18, life: 12, color: '#ffffff' });
      J.audio.play(this.mt % 48 < 24 ? 'cannon' : 'break');
    }
    updateDeath() {
      // the big finish: his bells pop off one by one, springs burst out of his shoes and he rockets
      // straight up out of the big top; fireworks; his empty hat drifts down into the ring
      const L = this.level, t = this.mt, FL = this.floorY;
      if (t === 1) { this.aim.on = false; this.jugN = 0; this.clones = 0; this.spring = 0; if (this.cans) for (const c of this.cans) c.leave(); if (this.form !== 'mount') this.form = 'sit'; }
      if (this.riding !== 'ball' && !this.ballGone) this.looseBall();
      if (this.wheel === 'loose') this.looseWheel();
      if (t < 50) {
        this.lean = t % 4 < 2 ? 2 : -2;
        if (t % 14 === 13 && this.prongs.bells > 0) {
          const i = --this.prongs.bells, x = this.prongs.p[i * 2], y = this.prongs.p[i * 2 + 1];
          L.particles.add({ type: 'sprite', sprite: 'jg_bell', x, y, vx: J.rr(-1.5, 1.5), vy: -3, g: 0.2, life: 70 });
          L.particles.add({ type: 'ring', x, y, r0: 2, r1: 12, life: 10, color: '#ffd23e' }); J.audio.play('coin'); this.prongs.kick(0, -3);
        }
      }
      if (t >= 50 && t < 74) {
        if (t === 50) { J.audio.play('spring'); if (this.riding) { this.riding = null; this.form = 'sit'; this.hy = FL - 8; if (this.wheel === 'ride') { this.wheel = 'loose'; this.wvx = 0.6; } } }
        this.spring = (t - 50) / 24; this.hy = FL - 8 - this.spring * 14 + (t > 64 ? 4 : 0);
      }
      if (t === 74) { this.form = 'air'; this.spring = 1; this.vyD = -3; J.audio.play('spring'); J.audio.play('cannon'); L.shake(5, 14); confetti(L, this.hx, FL - 10, 30, 4); L.dust(this.hx, FL, 8); }
      if (t > 74 && !this.gone) {
        this.vyD -= 0.45; this.hy += this.vyD;
        if (t % 2 === 0) L.particles.add({ x: this.hx + J.rr(-6, 6), y: this.hy + 20, vy: 1, life: 30, color: J.pick(CONF), size: 2, fade: true });
        if (this.hy < L.cam.y - 120) { this.gone = true; L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.hx, y: L.cam.y + 10, life: 30, fade: true }); J.audio.play('select'); }
      }
      // fireworks: a rocket climbs, then bursts
      if (t >= 84 && t < 230 && (t - 84) % 22 === 0) {
        const k = (t - 84) / 22, x = L.cam.x + J.view.w * [0.3, 0.7, 0.5, 0.2, 0.8, 0.4, 0.6][k % 7], y = L.cam.y + [60, 50, 36, 70, 64, 44, 56][k % 7];
        L.particles.add({ x, y: FL, vy: (y - FL) / 16, life: 16, color: '#fff6a8', size: 2, glow: true }); J.audio.play('jet');
        this.fw = this.fw || { x: 0, y: 0, t: 0 }; this.fw.x = x; this.fw.y = y; this.fw.t = t + 16;
      }
      if (this.fw && t === this.fw.t) this.firework(this.fw.x, this.fw.y);
      if (t === 120) this.hat = { x: this.hx, x0: this.hx, y: L.cam.y - 10, landed: 0 };
      const h = this.hat;
      if (h) {
        if (!h.landed) {
          h.y += 1.4; h.x = h.x0 + Math.sin((t - 120) * 0.045) * 26;
          if (h.y >= FL + 15) { h.y = FL + 15; h.landed = t; J.audio.play('land'); L.dust(h.x, FL, 4); }
        }
        this.prongs.update(h.x, h.y, 1, h.landed ? 0.8 : 0.4);
        if (h.landed && t - h.landed === 30) { this.boom(h.x, FL - 10, true); this.finishDeath({ x: h.x, y: FL - 20 }); }
      } else if (!this.gone) { this.mount(); this.pose(); this.prongs.update(this.pz.chx, this.pz.chy, this.dir, this.pz.droop); }
      if (!this.gone) { this.pose(); this.sync(); }
      if (t > 600 && !this.dead) this.finishDeath();
    }
    draw(ctx, cx, cy) {
      const m = this.mode, FL = this.floorY, white = this.flash > 0 && this.flash % 6 < 3, t = this.t;
      // telegraphs on the ring floor
      if (m === 'hop' && this.sub2 === 1) {
        const X = Math.round(this.landX - cx), Y = Math.round(FL - cy), w = Math.round(22 - clamp(this.bAir / 80, 0, 1) * 8);
        ctx.fillStyle = this.bvy > 0 && this.bAir < 40 ? 'rgba(255,60,80,0.6)' : 'rgba(20,10,30,0.45)'; ctx.fillRect(X - w, Y - 2, w * 2, 2);
      }
      if (m === 'cartwheel' && (this.sub2 === 1 || this.sub2 === 3)) {
        ctx.fillStyle = (t >> 2) & 1 ? '#ffffff' : '#ff5a6a';
        for (let k = 0; k < 3; k++) { const X = Math.round(this.hx - cx + this.cdir * (26 + k * 12 + ((t >> 1) % 6))), Y = Math.round(FL - cy) - 6; for (let j = 0; j < 4; j++) { ctx.fillRect(X - this.cdir * j, Y - j, 1, 1); ctx.fillRect(X - this.cdir * j, Y + j, 1, 1); } }
      }
      if (this.aim.on) {
        const z = this.pz, a = this.aim; ctx.fillStyle = a.lock ? (t % 4 < 2 ? '#ff5a6a' : '#ffffff') : 'rgba(255,210,62,0.7)';
        const x0 = z.h1x - cx, y0 = z.h1y - 6 - cy, an = Math.atan2(a.y - z.h1y + 6, a.x - z.h1x);
        pxLine(ctx, x0, y0, x0 + Math.cos(an) * 220, y0 + Math.sin(an) * 220, a.lock ? 0 : 6, -t);
      }
      // the ball
      if (!this.ballGone) {
        const f = ((Math.floor(this.rot / (TAU / 24)) % 24) + 24) % 24, X = Math.round(this.bx - cx), Y = Math.round(FL - this.bAir - cy), q = this.bSquash / 8;
        if (this.bAir > 2) { const w = Math.round(16 - Math.min(10, this.bAir / 8)); ctx.fillStyle = 'rgba(20,10,30,0.35)'; ctx.fillRect(X - w, Math.round(FL - cy) - 2, w * 2, 2); }
        this.bo.sx = this.ballScale * (1 + q * 0.14); this.bo.sy = this.ballScale * (1 - q * 0.14);
        A.draw(ctx, 'jg_ball' + f, X, Y, this.bo);
      }
      // the unicycle
      if (this.wheel !== 'none') {
        const WX = Math.round(this.wx - cx), WY = Math.round(this.wy - cy), f = ((Math.floor(this.rot / (Math.PI / 9)) % 3) + 3) % 3;
        A.draw(ctx, 'jg_wheel' + f, WX, WY);
        const seated = (this.riding === 'uni' || this.wheel === 'carry') && !this.gone;
        const sx = seated ? Math.round(this.hx - cx) : WX, sy = seated ? Math.round(this.hy - cy) + 2 : WY - 18;
        ctx.fillStyle = INK; pxLine(ctx, WX - 1, WY, sx - 1, sy); pxLine(ctx, WX + 1, WY, sx + 1, sy); ctx.fillStyle = '#a49ec0'; pxLine(ctx, WX, WY, sx, sy);
        ctx.fillStyle = INK; ctx.fillRect(sx - 6, sy - 1, 12, 4); ctx.fillStyle = '#d0243e'; ctx.fillRect(sx - 5, sy, 10, 2);
        if (!seated) { const a = this.rot; ctx.fillStyle = '#6a6488'; pxLine(ctx, WX - Math.cos(a) * 5, WY - Math.sin(a) * 5, WX + Math.cos(a) * 5, WY + Math.sin(a) * 5); }
      }
      // the hat, after the finale
      if (this.hat) {
        const X = Math.round(this.hat.x - cx), Y = Math.round(this.hat.y - cy);
        this.prongs.draw(ctx, cx, cy, X, Y, 1, false, false); A.draw(ctx, 'jg_hat', X, Y);
      }
      if (this.form === 'hidden' || this.gone) return;
      if (this.clones > 0) { ctx.globalAlpha = 0.45; const o = Math.round(this.clones * 52); this.drawBody(ctx, cx - o, cy, false, true); this.drawBody(ctx, cx + o, cy, false, true); ctx.globalAlpha = 1; }
      if (this.form === 'cart') this.drawCart(ctx, cx, cy, white);
      else this.drawBody(ctx, cx, cy, white, false);
      if (m === 'dazed') dizzyStars(ctx, Math.round(this.pz.chx - cx), Math.round(this.pz.chy - cy) - 44, t, 16);
    }
    drawBody(ctx, cx, cy, white, ghost) {
      const z = this.pz, d = this.dir, X = Math.round(this.hx - cx), Y = Math.round(this.hy - cy), o = so(d < 0, white), W2 = white ? '#ffffff' : null;
      const sy = Y - 16, h0x = Math.round(z.h0x - cx), h0y = Math.round(z.h0y - cy), h1x = Math.round(z.h1x - cx), h1y = Math.round(z.h1y - cy);
      const f0x = Math.round(z.f0x - cx), f0y = Math.round(z.f0y - cy), f1x = Math.round(z.f1x - cx), f1y = Math.round(z.f1y - cy);
      // back arm
      tube(ctx, X - d * 9, sy, h0x, h0y, 1, W2 || '#ffd23e', W2 || '#d8901c', d * 3);
      A.draw(ctx, 'jg_glove', h0x, h0y, o);
      // legs (or springs) and shoes
      if (this.spring > 0) { coil(ctx, X - d * 4, Y, f0x, f0y - 2, 3, 3); coil(ctx, X + d * 4, Y, f1x, f1y - 2, 3, 3); }
      else { tube(ctx, X - d * 4, Y - 1, f0x, f0y, 2, W2 || '#9a62ec', W2 || '#ffd23e', z.knee * d); tube(ctx, X + d * 4, Y - 1, f1x, f1y, 2, W2 || '#ffd23e', W2 || '#9a62ec', z.knee * d); }
      A.draw(ctx, 'jg_shoe', f0x, f0y, o); A.draw(ctx, 'jg_shoe', f1x, f1y, o);
      A.draw(ctx, 'jg_torso', X, Y, o);
      // hat prongs (behind the head), then the head
      const chx = Math.round(z.chx - cx), chy = Math.round(z.chy - cy);
      if (!ghost) this.prongs.draw(ctx, cx, cy, chx, chy, d, false, white);
      A.draw(ctx, 'jg_head_' + z.mood, chx, chy, o);
      // front arm
      tube(ctx, X + d * 9, sy, h1x, h1y, 1, W2 || '#9a62ec', W2 || '#6230b0', -d * 3);
      A.draw(ctx, 'jg_glove', h1x, h1y, o);
      // what he juggles or holds
      if (z.hold) A.draw(ctx, 'jg_pin' + (d > 0 ? 1 : 7), h1x, h1y - 6, white ? O_W : O_N);
      if (z.jug && !ghost) for (let i = 0; i < this.jugN; i++) {
        const q = this.jugPos(i), bomb = this.jugKind === 'bomb';
        A.draw(ctx, bomb ? (((this.t >> 3) + i) & 1 ? 'jg_bomb1' : 'jg_bomb2') : 'jg_pin' + ((q.k + i * 3) & 7), Math.round(q.x - cx), Math.round(q.y - cy) + (bomb ? 8 : 0), white ? O_W : O_N);
      }
    }
    drawCart(ctx, cx, cy, white) {
      const X = Math.round(this.hx - cx), Y = Math.round(this.hy - cy), a = this.cartA, o = so(this.dir < 0, white), W2 = white ? '#ffffff' : null;
      for (let k = 0; k < 4; k++) {
        const b = a + k * Math.PI / 2, ex = X + Math.round(Math.cos(b) * 20), ey = Y + Math.round(Math.sin(b) * 20), leg = !(k & 1);
        tube(ctx, X, Y, ex, ey, leg ? 2 : 1, W2 || (leg ? '#9a62ec' : '#ffd23e'), W2 || (leg ? '#ffd23e' : '#d8901c'), 0);
        A.draw(ctx, leg ? 'jg_shoe' : 'jg_glove', ex, ey, o);
      }
      const chx = Math.round(this.pz.chx - cx), chy = Math.round(this.pz.chy - cy);
      this.prongs.draw(ctx, cx, cy, chx, chy, this.dir, false, white);
      A.draw(ctx, 'jg_head_' + this.pz.mood, chx, chy, o);
    }
  }
  J.registerBoss('jangles', Jangles);
})();
