'use strict';
/* Bosses: Overseer Zorb-9 (Level 30, boss:zorb) and Captain Krakenbeard (Level 35, boss:kraken).
   Arena rooms: J.BOSS_ARENAS.zorb() and J.BOSS_ARENAS.kraken(). The arenas are registered first and
   need only J.RoomBuilder, so tools that load level files without the game can still build them.
   Sprites live in src/art_bosses3.js; limbs, beams, tentacles, the ship and the effects are drawn
   here, pixel-clean (integer rects, J.pxDisc, square-brush lines). */
(() => {
  const TS = 16;
  // ======================= ARENAS =======================
  J.BOSS_ARENAS = J.BOSS_ARENAS || {};
  // a theme key that may not exist yet in this build falls back to a close existing one
  const themeOr = (k, fb) => (J.tiles && J.tiles.THEMES && !J.tiles.THEMES[k] ? fb : k);

  // Zorb's bridge: 32 x 16, low gravity. Two shield-node ledges, two perches by the walls.
  J.BOSS_ARENAS.zorb = () => {
    const t = new J.RoomBuilder(32, 16, { theme: themeOr('mothership', 'factory'), music: 'boss', bossGoal: [27, 13], gravity: 0.6, dark: false });
    t.fill(0, 0, 31, 1, 'X'); t.ground(0, 31, 14); t.fill(0, 0, 0, 15, 'X'); t.fill(31, 0, 31, 15, 'X');
    t.door(2, 13, {});
    t.str(5, 10, '-----'); t.str(22, 10, '-----');
    t.str(1, 7, '---'); t.str(28, 7, '---');
    t.e(7, 9, 'zorbnode'); t.e(24, 9, 'zorbnode');
    t.e(16, 13, 'boss:zorb');
    return t.room();
  };
  // Krakenbeard's deck: 34 x 16. The deck surface is row 12; the hull and rigging are drawn by
  // the boss over these tiles. Two yardarm perches (one-way) in the rigging.
  J.BOSS_ARENAS.kraken = () => {
    const t = new J.RoomBuilder(34, 16, { theme: themeOr('lair', 'beach'), music: 'boss', bossGoal: [28, 11], dark: false, liquid: 'sea' });
    t.ground(0, 33, 12);
    t.door(2, 11, {});
    t.str(6, 8, '----'); t.str(24, 8, '----');
    t.e(17, 11, 'boss:kraken');
    return t.room();
  };
  if (!J.Boss || !J.ent) return; // loaded by a tool without the game: arenas only

  const A = J.art;
  const { SOLID, T } = J.tiles;
  const alive = (p) => p.state !== 'dead' && p.state !== 'win' && p.state !== 'door';
  const sfx = (n) => J.audio.play(n);
  const box = (x, y, w, h) => ({ x, y, w, h });
  // square-brush pixel line
  const line = (ctx, x0, y0, x1, y1, w = 1) => {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, o = (w - 1) >> 1;
    let err = dx + dy;
    for (let i = 0; i < 1200; i++) {
      ctx.fillRect(x0 - o, y0 - o, w, w);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  // dashed line: `on` px drawn, `off` px skipped, scrolling with `ph`
  const dashed = (ctx, x0, y0, x1, y1, on, off, ph = 0) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
    for (let k = 0; k <= n; k++) if (((k + ph) % (on + off) + on + off) % (on + off) < on) ctx.fillRect(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), 1, 1);
  };
  const ellFill = (ctx, cx, cy, rx, ry) => {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); ctx.fillRect(cx - hw, cy + y, hw * 2 + 1, 1); }
  };
  const ellRing = (ctx, cx, cy, rx, ry, step = 1) => {
    cx = Math.round(cx); cy = Math.round(cy);
    const n = Math.round((rx + ry) * 3);
    for (let k = 0; k < n; k += step) { const a = k / n * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1); }
  };
  // the player came down on top of rect r: bounce him and report it
  const stompOn = (L, r, slack = 10) => {
    const p = L.player;
    if (!alive(p) || !J.overlap(r, p)) return false;
    if (!((p.vy > 0 || p.poundT > 0) && p.prevBottom <= r.y + slack + Math.max(0, p.vy - 3))) return false;
    J.stompBounce(p, L, r.x + r.w / 2, r.y);
    return true;
  };
  const hurtP = (L, src) => { const p = L.player; if (alive(p)) p.hurt(src); };
  // Each phase is a checkpoint: a retry puts Jamie back at the arena door and the boss resumes
  // at that phase with a short intro. Stored on the level checkpoint, so a fresh start of the
  // level (or a restart from the menu) clears it.
  const bossCheckpoint = (b, kind, phase, done = false) => {
    const L = b.level;
    L.checkpoint = { room: L.room.name, x: 4 * TS + 8, y: b.ckY, fight: true, boss: kind, phase, done };
  };
  const bossResume = (level, kind) => { const c = level.checkpoint; return c && c.boss === kind ? c : null; };
  // text hints are shown once, and only after Jamie has missed the opening twice
  const hint = (b, key, text) => { b.hints = b.hints || {}; if (b.hints[key]) return; b.hints[key] = true; b.level.flashMessage(text); };
  const boom = (L, x, y, n = 1, big = false) => {
    L.particles.burst(x, y, big ? 26 : 12, { color: ['#ffffff', '#fff6a0', '#ffb040', '#ff6a2a', '#8a4a5a'], speed: big ? 4 : 2.6, life: big ? 40 : 26, size: big ? 3 : 2, fade: true, shrink: true, drag: 0.9, glow: true });
    L.particles.add({ type: 'ring', x, y, r0: 2, r1: big ? 30 : 14, life: big ? 18 : 12, color: '#fff6c0' });
    for (let i = 0; i < n; i++) L.particles.add({ x: x + J.rr(-6, 6), y: y + J.rr(-6, 6), vx: J.rr(-0.4, 0.4), vy: J.rr(-0.8, -0.3), life: 50, color: J.pick(['#4a3a5a', '#6a5a7a', '#3a2a40']), size: 4, fade: true, drag: 0.96 });
  };

  // ======================= OVERSEER ZORB-9 =======================
  // Phase 1 (6-5): a hovering saucer whose brain dome is shielded by two generator nodes on the
  //   ledges. Tractor beam, half-floor laser sweep, diving drones. Stomp both nodes: the shield
  //   drops, the saucer stalls low with its dome open: stomp the brain.
  // Phase 2 (4-3): the nodes blow; four shield drones orbit the saucer instead. Stomp them as they
  //   swing low (each stomp is a big bounce: chain them up to the dome). Double laser sweep, faster
  //   tractor beam, orbiters peel off to dive.
  // Phase 3 (2-1): the saucer crashes; the brain scuttles on robot legs. Slow homing orbs (stomp
  //   them or outrun them), eye-bolts low (jump) or high (stay down), a leap with shockwaves.
  //   It overheats after its routine (glowing vents warn of it): stomp the brain.
  // Abilities hurt it only when the brain is exposed (stall / overheat), 1 damage per hit
  // (Hammer 2); nodes, drones and orbs fall to any attack.
  const ZDRONE_FR = ['zorb_drone1', 'zorb_drone2'];

  class ZorbNode extends J.Ent {
    constructor(level, x, y) {
      super(level, x - 1, y - 4, 18, 20);
      this.kind = 'zorbnode'; this.enemy = true; this.alwaysAwake = true; this.on = true; this.light = 26; this.flash = 0;
    }
    get top() { return { x: this.x + 4, y: this.y + 8, w: 10, h: 2 }; }
    update() {
      this.t++;
      if (this.flash > 0) this.flash--;
      const L = this.level;
      if (this.on && stompOn(L, this, 8)) this.shutOff();
      if (this.on && this.t % 7 === 0) L.particles.add({ x: this.cx + J.rr(-1, 1), y: this.y - 2, vy: -0.4, life: 16, color: J.pick(['#b4ffc0', '#35d07a']), size: 1, fade: true, glow: true });
      if (!this.on && this.t % 23 === 0) L.particles.add({ x: this.cx + J.rr(-4, 4), y: this.y + 6, vy: -0.5, vx: J.rr(-0.2, 0.2), life: 30, color: '#9aa0b8', size: 2, fade: true });
    }
    shutOff() {
      const L = this.level;
      this.on = false; this.flash = 16; this.light = 0;
      sfx('zap'); sfx('stomp'); L.shake(2, 8);
      L.particles.burst(this.cx, this.y + 4, 16, { color: ['#ffffff', '#b4ffc0', '#35d07a'], speed: 2.6, life: 24, size: 2, fade: true, glow: true });
      L.particles.add({ type: 'ring', x: this.cx, y: this.y + 10, r0: 3, r1: 16, life: 12, color: '#b4ffc0' });
    }
    reboot() { if (this.dead) return; this.on = true; this.light = 26; this.flash = 10; sfx('charge'); this.level.particles.add({ type: 'ring', x: this.cx, y: this.y + 10, r0: 14, r1: 3, life: 14, color: '#35d07a' }); }
    explode() { this.dead = true; boom(this.level, this.cx, this.cy, 3, true); sfx('boom'); sfx('break'); }
    hit() { if (!this.on) return 'pass'; this.shutOff(); return 'hit'; }
    draw(ctx, cx, cy) {
      const f = !this.on ? 'zorb_node_off' : this.t % 30 < 15 ? 'zorb_node1' : 'zorb_node2';
      this.spr(ctx, f, cx, cy, this.flash > 0 && this.flash % 4 < 2 ? { sil: '#ffffff' } : {});
    }
  }
  J.registerSpawn('zorbnode', (level, x, y) => new ZorbNode(level, x, y));

  // Drones: attack drones (phase 1) hover over Jamie and dive one at a time; shield drones
  // (phase 2) orbit the saucer. Both dive with a blinking-eye tell, crash into the floor, sit
  // dazed for a moment, then fly back. Stomp them (a big bounce) or hit them with anything.
  class ZorbDrone extends J.ent.Enemy {
    constructor(level, boss, x, y, o) {
      super(level, 0, 0, { kind: 'zdrone', w: 16, h: 12, frames: ZDRONE_FR.slice(), gravity: false, score: 200, animRate: 8 });
      this.x = x - 8; this.y = y - 6; this.boss = boss; this.alwaysAwake = true; this.awake = true;
      this.role = o.role; this.slot = o.slot; this.sm = 'launch'; this.st = 0; this.light = 18;
      this.vx = o.vx || 0; this.vy = o.vy || -1.5;
    }
    set(m) { this.sm = m; this.st = 0; }
    home() {
      const b = this.boss;
      if (this.role === 'orbit') { const a = b.orbA + this.slot * Math.PI / 2; return [J.clamp(b.sx + Math.cos(a) * 104, 30, b.W - 30), Math.max(50, b.sy + 2 + Math.sin(a) * 42)]; }
      return [this.hx, this.hy];
    }
    think() {
      this.st++;
      const L = this.level, p = this.p, b = this.boss;
      this.dir = p.cx < this.cx ? -1 : 1;
      if (b.dead || b.mode === 'dead') { this.kill('bump'); return; }
      switch (this.sm) {
        case 'launch': {
          this.x += this.vx; this.y += this.vy; this.vx *= 0.93; this.vy *= 0.93;
          if (this.st > 22) { if (this.role === 'attack') { this.hx = J.clamp(p.cx + (this.slot - 1) * 76, 40, L.room.pxW - 40); this.hy = b.floorY - 104; } this.set('return'); }
          break;
        }
        case 'return': case 'hover': {
          const [hx, hy] = this.home();
          if (this.role === 'orbit' && this.sm === 'hover') { this.x = hx - this.w / 2; this.y = hy - this.h / 2; break; }
          const dx = hx - this.cx, dy = hy - this.cy, d = Math.hypot(dx, dy);
          const sp = this.sm === 'return' ? 2.4 : 0.6;
          if (d > sp) { this.x += dx / d * Math.min(sp, d); this.y += dy / d * Math.min(sp, d); } else if (this.sm === 'return') this.set('hover');
          if (this.sm === 'hover') this.y += Math.sin(this.t * 0.08 + this.slot) * 0.3;
          if (this.role === 'attack' && this.sm === 'hover' && this.st > this.wait) this.aim();
          break;
        }
        case 'aim': // eye blinks red: dive coming at the end of it
          if (this.role === 'orbit') { const [hx, hy] = this.home(); this.x = hx - this.w / 2; this.y = hy - this.h / 2; }
          if (this.st % 8 === 1) sfx('tick');
          if (this.st > 32) {
            const tx = this.lockX, ty = this.lockY, dx = tx - this.cx, dy = Math.max(30, ty - this.cy), d = Math.hypot(dx, dy);
            this.vx = dx / d * 3.1; this.vy = dy / d * 3.1; this.set('dive'); sfx('whoosh');
          }
          break;
        case 'dive': {
          this.x += this.vx; this.y += this.vy;
          if (this.st % 2 === 0) L.particles.add({ x: this.cx - this.vx * 2, y: this.cy - this.vy * 2, life: 12, color: J.pick(['#ff4a52', '#ffb0a0']), size: 2, fade: true, shrink: true });
          const tx = Math.floor(this.cx / TS), ty = Math.floor((this.y + this.h) / TS);
          const floor = SOLID.has(L.room.tileAt(tx, ty)) || this.y + this.h >= b.floorY;
          if (floor || this.x < TS || this.x + this.w > L.room.pxW - TS) {
            if (floor) this.y = Math.min(this.y, ty * TS - this.h, b.floorY - this.h);
            this.x = J.clamp(this.x, TS, L.room.pxW - TS - this.w);
            sfx('clank'); L.shake(2, 6);
            L.particles.burst(this.cx, this.y + this.h, 8, { color: ['#ffffff', '#fff6a0', '#ffb040'], speed: 2, angle: -Math.PI / 2, spread: 2, life: 16, size: 1, g: 0.15 });
            this.set('dazed');
          }
          break;
        }
        case 'dazed':
          if (this.st % 10 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.cx + J.rr(-5, 5), y: this.y - 3, vy: -0.4, life: 16, fade: true });
          if (this.st > 56) { this.set('return'); this.wait = 90; }
          break;
        case 'recall': {
          const dx = b.sx - this.cx, dy = b.sy + 10 - this.cy, d = Math.hypot(dx, dy);
          if (d < 6) { this.dead = true; break; }
          this.x += dx / d * 3; this.y += dy / d * 3;
          break;
        }
        default: break;
      }
    }
    // the dive target is locked the moment the eye turns red (32 frames before it moves)
    aim() { if (this.sm === 'aim' || this.sm === 'dive' || this.sm === 'dazed' || this.sm === 'recall') return; const p = this.p; this.lockX = p.cx; this.lockY = p.y + p.h - 6; this.set('aim'); }
    recall() { if (!this.dying) this.set('recall'); }
    contact() { if (this.sm === 'recall' || this.sm === 'launch') return; super.contact(); }
    onDie() { boom(this.level, this.cx, this.cy, 1); sfx('pop'); }
    draw(ctx, cx, cy) {
      if (this.dying) { this.drawFrame(ctx, cx, cy, 'zorb_drone1'); return; }
      const aiming = this.sm === 'aim' && this.st % 8 < 4;
      this.drawFrame(ctx, cx, cy, this.sm === 'dazed' ? 'zorb_drone1' : this.frameName(), { oy: 3, sil: aiming ? '#ff4a52' : undefined });
      if (this.sm === 'aim') {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(this.cx - cx) - 1, Math.round(this.y - cy) + 5, 2, 2);
        if (this.st % 8 < 5) { const X = Math.round(this.lockX - cx), Y = Math.round(this.lockY - cy); ctx.fillStyle = '#ff4a52'; ctx.fillRect(X - 5, Y, 3, 1); ctx.fillRect(X + 3, Y, 3, 1); ctx.fillRect(X, Y - 5, 1, 3); ctx.fillRect(X, Y + 3, 1, 3); }
      }
    }
  }

  // slow homing orb (phase 3). Stomp it, outrun it, or hit it.
  class ZorbOrb extends J.ent.Enemy {
    constructor(level, x, y, a) {
      super(level, 0, 0, { kind: 'zorb', w: 10, h: 10, frames: ['zorb_orb1', 'zorb_orb2'], gravity: false, score: 100, animRate: 6 });
      this.x = x - 5; this.y = y - 5; this.a = a; this.sp = 2.4; this.alwaysAwake = true; this.awake = true; this.light = 26; this.life = 330;
    }
    think() {
      const p = this.p, L = this.level;
      if (this.refl) { this.flyBack(); return; }
      if (this.t > this.life) { this.kill('bump'); return; }
      const want = Math.atan2(p.y + p.h / 2 - this.cy, p.cx - this.cx);
      let da = want - this.a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      this.sp = J.approach(this.sp, 1.05, 0.04);
      if (this.t > 24) this.a += J.clamp(da, -0.022, 0.022);
      this.x += Math.cos(this.a) * this.sp; this.y += Math.sin(this.a) * this.sp;
      if (this.y + this.h > this.boss_floor) this.y = this.boss_floor - this.h;
      if (this.t % 3 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 18, color: J.pick(['#c04af0', '#f4b4ff', '#6a1eb0']), size: 2, fade: true, shrink: true });
    }
    kill() { this.dead = true; const L = this.level; L.particles.burst(this.cx, this.cy, 12, { color: ['#ffffff', '#f4b4ff', '#c04af0'], speed: 2, life: 20, size: 2, fade: true }); L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 2, r1: 12, life: 10, color: '#f4b4ff' }); sfx('pop'); }
    // stomped or shot, an orb turns green and flies back into the brain that made it
    hit() { if (this.dead || this.refl) return 'pass'; this.reflect(); return 'hit'; }
    contact() { if (!this.refl) super.contact(); }
    reflect() {
      const L = this.level, b = L.boss;
      if (!b || !b.brainRect) { this.kill(); return; }
      this.refl = true; this.reflT = this.t; this.boss = b; this.harmful = false; this.sp = 2.2;
      const r = b.brainRect(); this.a = Math.atan2(r.y + r.h / 2 - this.cy, r.x + r.w / 2 - this.cx);
      sfx('zap'); sfx('bump'); L.hitstop(3);
      L.particles.burst(this.cx, this.cy, 12, { color: ['#ffffff', '#b4ffc0', '#35d07a'], speed: 2.4, life: 18, size: 1, fade: true });
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 2, r1: 14, life: 10, color: '#b4ffc0' });
    }
    flyBack() {
      const L = this.level, b = this.boss;
      if (!b || b.dead || b.mode === 'dead' || this.t - this.reflT > 150) { this.kill(); return; }
      const r = b.brainRect(), want = Math.atan2(r.y + r.h / 2 - this.cy, r.x + r.w / 2 - this.cx);
      let da = want - this.a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      this.a += J.clamp(da, -0.16, 0.16); this.sp = J.approach(this.sp, 4.2, 0.2);
      this.x += Math.cos(this.a) * this.sp; this.y += Math.sin(this.a) * this.sp;
      if (this.t % 2 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 14, color: J.pick(['#ffffff', '#b4ffc0', '#35d07a']), size: 2, fade: true, shrink: true });
      if (J.overlap(this, box(r.x - 4, r.y - 4, r.w + 8, r.h + 10))) { this.dead = true; b.orbHit(this); }
    }
    draw(ctx, cx, cy) {
      const fade = !this.refl && this.life - this.t < 50 && this.t % 4 < 2;
      if (this.refl) this.spr(ctx, this.frameName(), cx, cy, { oy: 3, sil: this.t % 4 < 2 ? '#ffffff' : '#b4ffc0' });
      else if (!fade) this.spr(ctx, this.frameName(), cx, cy, { oy: 3 });
    }
  }

  // eye-bolt (phase 3): a fast bar of light at a fixed height
  class ZorbBolt extends J.Ent {
    constructor(level, x, y, dir) { super(level, x - 13, y - 2, 26, 5); this.vx = dir * 4.2; this.alwaysAwake = true; this.light = 30; this.dir = dir; }
    update() {
      this.t++; this.x += this.vx;
      const L = this.level;
      if (this.x < -40 || this.x > L.room.pxW + 40) { this.dead = true; return; }
      if (this.x < TS - 6 || this.x + this.w > L.room.pxW - TS + 6) { this.dead = true; L.particles.burst(this.dir > 0 ? L.room.pxW - TS : TS, this.cy, 8, { color: ['#ffffff', '#ff4a52', '#ffb0a0'], speed: 2, life: 14, size: 1, fade: true }); sfx('clank'); return; }
      const p = this.p; if (alive(p) && J.overlap(this, p)) hurtP(L, this);
      if (this.t % 2 === 0) L.particles.add({ x: this.cx - this.dir * 14, y: this.cy + J.rr(-1, 1), life: 10, color: J.pick(['#ff4a52', '#ffb0a0']), size: 1, fade: true });
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy);
      ctx.fillStyle = '#8e1430'; ctx.fillRect(X, Y, this.w, 5);
      ctx.fillStyle = '#ff4a52'; ctx.fillRect(X + 1, Y + 1, this.w - 2, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X + (this.dir > 0 ? 8 : 2), Y + 2, this.w - 10, 1);
    }
  }

  class Zorb extends J.Boss {
    constructor(level, x, y) {
      super(level, x, y, 96, 60);
      this.name = 'OVERSEER ZORB-9'; this.sub = 'MIND OF THE MOTHERSHIP';
      this.hp = this.maxHp = 6; this.hurtColor = '#ff9ec0';
      this.floorY = this.y + this.h; this.phase = 1; this.seq = 0;
      this.sx = x + 8; this.sy = -70; this.vx = 0; this.vy = 0;
      this.dome = 0; this.shield = true; this.shieldA = 1; this.orbA = Math.PI / 2; this.orbiters = []; this.nodes = []; this.drones = [];
      this.beam = 0; this.lz = null; this.arcs = []; this.heat = 0; this.light = 0;
      this.ckY = this.floorY; this.resume = bossResume(level, 'zorb');
      this.missedStall = 0; this.sinceBreak = 0; this.volleys = 0; this.volleyHit = false; this.missedOrbs = 0;
    }
    fall() {}
    setMode(m) { if (m !== 'laser') this.lz = null; if (m !== 'tractor') this.beam = 0; super.setMode(m); }
    setup() {
      const L = this.level;
      this.W = L.room.pxW; this.mid = this.W / 2;
      this.nodes = L.entities.filter((e) => e.kind === 'zorbnode');
      if (!this.nodes.length) for (const fx of [0.25, 0.75]) { const n = new ZorbNode(L, Math.round(this.W * fx / TS) * TS, this.floorY - 16); L.add(n); this.nodes.push(n); }
      this.sx = this.mid; this.ready = true;
      const r = this.resume;
      if (r && r.phase >= 2) {
        // retry from a phase checkpoint: the nodes are already scrap
        for (const n of this.nodes) n.dead = true;
        this.dmg = true; this.phase = r.phase; this.hp = this.maxHp - (r.phase - 1) * 2;
        if (r.phase === 3) { this.wx = this.mid; this.wy = this.floorY - 22; this.initLegs(true); this.shield = false; }
      }
      if (r && r.done) { this.spawnGoal(); this.dead = true; }
    }
    get open() { return this.mode === 'stall' && this.dome > 0.6; }
    // ---------- shared geometry ----------
    brainRect() {
      if (this.phase === 3) return box(this.wx - 19, this.wy - 26, 38, 18);
      return box(this.sx - 19, this.sy - 26, 38, 18);
    }
    syncBox() {
      if (this.phase === 3) { this.x = this.wx - 30; this.y = this.wy - 28; this.w = 60; this.h = this.floorY - this.y; }
      else { this.x = this.sx - 48; this.y = this.sy - 30; this.w = 96; this.h = 62; }
    }
    shieldUp() { return this.phase === 1 ? this.nodes.some((n) => n.on && !n.dead) : this.orbiters.some((d) => !d.dead && !d.dying); }
    steer(tx, ty, max = 1.2, acc = 0.06) {
      tx = J.clamp(tx, 72, this.W - 72);
      this.vx = J.approach(this.vx, J.clamp((tx - this.sx) * 0.05, -max, max), acc);
      this.vy = J.approach(this.vy, J.clamp((ty - this.sy) * 0.05, -max, max), acc);
      this.sx += this.vx; this.sy += this.vy;
    }
    // ---------- flow ----------
    update() {
      if (!this.ready) { this.setup(); if (this.dead) return; }
      super.update();
      this.syncBox();
      this.orbA += this.mode === 'stall' ? 0 : 0.016;
      for (const a of this.arcs) a.t++;
      this.arcs = this.arcs.filter((a) => a.t < a.life);
      if (this.phase < 3 && this.mode !== 'dead' && this.mode !== 'wait' && this.t % (this.phase === 2 ? 3 : 9) === 0) {
        const L = this.level;
        if (this.phase === 2) L.particles.add({ x: this.sx + J.rr(-40, 40), y: this.sy + J.rr(6, 14), vx: J.rr(-0.3, 0.3), vy: -0.6, life: 40, color: J.pick(['#4a3a5a', '#6a5a7a', '#8a7a8a']), size: 3, fade: true, drag: 0.98 });
        else L.particles.add({ x: this.sx + J.rr(-6, 6), y: this.sy + 33, vy: 0.6, life: 14, color: J.pick(['#b4ffc0', '#35d07a']), size: 1, fade: true });
      }
    }
    startIntro() {
      super.startIntro();
      if (!this.resume) bossCheckpoint(this, 'zorb', 1);
      // a phase-3 retry: he is already standing in the wreck (no roar) and walks 38 frames later
      if (this.phase === 3) { this.setMode('trans2'); this.mt = 252; this.wy = this.standY(); for (const f of this.feet) f.x = this.wx + f.rx; return; }
      this.sx = this.mid; this.sy = -70;
    }
    act() {
      const L = this.level, p = this.p;
      // the shield fails the moment its last node / drone goes down, whatever he was doing
      if (this.phase < 3 && this.shield && !['intro', 'stall', 'hurt', 'trans1', 'trans2', 'recover'].includes(this.mode) && !this.shieldUp()) this.breakShield();
      this.shieldA = J.approach(this.shieldA, this.shield ? 1 : 0, 0.08);
      if (this.phase === 3) { this.actWalker(); return; }
      const hoverY = 80 + Math.sin(this.t * 0.05) * 3;
      switch (this.mode) {
        case 'intro': {
          // a retry warps straight in (no roar) and is hovering 32 frames later; first attack ~30 after
          const quick = this.retry, k = Math.min(1, this.mt / (quick ? 30 : 90));
          this.sy = J.lerp(-70, 80, J.ease.outBack(k)); this.sx = this.mid;
          if (this.mt === 1) sfx('warp');
          if (this.mt === 80 && !quick) { sfx('roar2'); sfx('laugh'); L.shake(4, 30); }
          if (this.mt > (quick ? 32 : 150)) { if (this.phase === 2) this.launchOrbiters(); this.setMode('hover'); if (quick) this.mt = (this.phase === 2 ? 46 : 64) - 30; }
          break;
        }
        case 'hover':
          this.steer(p.cx + Math.sin(this.t * 0.013) * 60, hoverY, this.phase === 2 ? 1.5 : 1.1);
          if (this.mt > (this.phase === 2 ? 46 : 64)) this.nextAttack();
          break;
        case 'tractor': this.doTractor(); break;
        case 'laser': this.doLaser(); break;
        case 'drones': this.doDrones(); break;
        case 'dive': {
          this.steer(p.cx, hoverY, 0.8);
          if (this.mt === 1) {
            const live = this.orbiters.filter((d) => !d.dead && !d.dying && d.sm === 'hover');
            live.sort((a, b2) => Math.abs(a.cx - p.cx) + Math.abs(a.cy - p.y) * 0.5 - (Math.abs(b2.cx - p.cx) + Math.abs(b2.cy - p.y) * 0.5));
            live.slice(0, 2).forEach((d, i) => { d.delay = i * 40; });
            this.diveList = live.slice(0, 2);
          }
          for (const d of this.diveList || []) if (this.mt === 2 + d.delay && !d.dead) d.aim();
          if (this.mt > 150) this.setMode('hover');
          break;
        }
        case 'stall': {
          const k = Math.min(1, this.mt / 50);
          this.sx = J.approach(this.sx, J.clamp(this.sx, this.mid - 44, this.mid + 44), 1.2);
          this.sy = J.lerp(this.stallFrom, 154, J.ease.outQuad(k)) + (this.mt > 50 ? Math.sin(this.mt * 0.12) * 1.5 : 0);
          this.dome = J.approach(this.dome, 1, 0.05);
          if (this.mt % 12 === 0) { L.particles.add({ x: this.sx + J.rr(-44, 44), y: this.sy + 10, vx: J.rr(-0.3, 0.3), vy: -0.5, life: 40, color: J.pick(['#6a5a7a', '#9aa0b8', '#4a3a5a']), size: 3, fade: true }); }
          if (this.mt % 40 === 20) sfx('buzz');
          if (this.mt > 18 && this.mt % 16 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.sx + J.rr(-14, 14), y: this.sy - 30, vy: -0.4, life: 18, fade: true });
          if (this.mt > (this.phase === 1 ? 300 : 260)) { this.missedStall++; this.setMode('recover'); }
          break;
        }
        case 'hurt':
          this.dome = J.approach(this.dome, 0, 0.06);
          this.sy = J.approach(this.sy, 132, 1);
          if (this.mt === 30) { sfx('roar2'); L.shake(3, 16); }
          if (this.mt > 60) {
            if (this.phase === 1 && this.hp <= 4) this.setMode('trans1');
            else if (this.phase === 2 && this.hp <= 2) this.setMode('trans2');
            else this.setMode('recover');
          }
          break;
        case 'recover':
          this.dome = J.approach(this.dome, 0, 0.06);
          this.steer(this.sx, hoverY, 1.4, 0.08);
          if (this.mt === 40) this.rebootShield();
          if (this.mt > 70) this.setMode('hover');
          break;
        case 'trans1': this.doTrans1(); break;
        case 'trans2': this.doTrans2(); break;
        default: break;
      }
    }
    nextAttack() {
      const order = this.phase === 1 ? ['tractor', 'laser', 'drones', 'laser'] : ['laser', 'dive', 'tractor', 'dive', 'laser', 'tractor'];
      // two full cycles without breaking the shield: then (and only then) a hint
      if (++this.sinceBreak >= 8) hint(this, 'shield' + this.phase, this.phase === 1 ? 'STOMP THE SHIELD NODES!' : 'STOMP THE SHIELD DRONES!');
      this.setMode(order[this.seq++ % order.length]);
    }
    breakShield() {
      const L = this.level;
      this.shield = false; this.beam = 0; this.lz = null; this.stallFrom = this.sy;
      for (const d of this.drones) if (!d.dead) d.recall();
      sfx('shatter'); sfx('zap'); L.shake(4, 16); L.hitstop(6);
      L.particles.burst(this.sx, this.sy - 14, 30, { color: ['#ffffff', '#b4ffc0', '#4ac4ea'], speed: 3.4, life: 30, size: 2, fade: true, drag: 0.92 });
      L.particles.add({ type: 'ring', x: this.sx, y: this.sy - 14, r0: 20, r1: 46, life: 16, color: '#b4ffc0' });
      this.sinceBreak = 0;
      if (this.missedStall >= 2) hint(this, 'brain', 'STOMP THE BRAIN!');
      this.setMode('stall');
    }
    rebootShield() {
      const L = this.level;
      this.shield = true; sfx('charge');
      if (this.phase === 1) for (const n of this.nodes) n.reboot();
      else this.launchOrbiters();
      L.particles.add({ type: 'ring', x: this.sx, y: this.sy - 14, r0: 46, r1: 18, life: 16, color: '#b4ffc0' });
    }
    launchOrbiters() {
      const L = this.level;
      this.orbiters = this.orbiters.filter((d) => !d.dead && !d.dying);
      for (let i = 0; i < 4; i++) {
        if (this.orbiters.some((d) => d.slot === i)) continue;
        const d = new ZorbDrone(L, this, this.sx + (i - 1.5) * 16, this.sy + 8, { role: 'orbit', slot: i, vx: (i - 1.5) * 1.2, vy: -2.2 });
        L.add(d); this.orbiters.push(d);
      }
      sfx('buzz');
    }
    // ---------- attacks ----------
    doTractor() {
      const L = this.level, p = this.p, T0 = 50, T1 = T0 + (this.phase === 2 ? 150 : 125);
      if (this.mt === 1) { sfx('charge'); }
      if (this.mt <= T0) { this.steer(p.cx, 84, 1.8, 0.1); this.beam = 0; return; }
      this.steer(p.cx, 84, this.phase === 2 ? 0.6 : 0.38, 0.05);
      if (this.mt === T0 + 1) sfx('warp');
      if (this.mt % 18 === 0 && this.mt < T1) sfx('magic');
      this.beam = this.mt < T1 ? Math.min(1, (this.mt - T0) / 6) : 0;
      if (this.beam > 0) {
        const top = this.sy + 31;
        if (this.mt % 3 === 0) L.particles.add({ x: this.sx + J.rr(-20, 20), y: this.floorY - 2, vy: -1.6, vx: 0, life: 50, color: J.pick(['#b4ffc0', '#ffffff', '#35d07a']), size: 1, fade: true });
        // lifted: slow drift up toward the emitter; strafing still works (at ~60 % speed)
        const fr = J.clamp((p.y + p.h / 2 - top) / (this.floorY - top), 0, 1), half = 8 + 22 * fr;
        if (alive(p) && p.iframes === 0 && Math.abs(p.cx - this.sx) < half + 3 && p.y + p.h > top) {
          p.vy = J.approach(p.vy, -1.7, 0.4); p.vx *= 0.92; p.x += J.sign(this.sx - p.cx) * 0.25; p.onGround = false; p.jumpHeld = false;
          if (L.t % 4 === 0) L.particles.add({ x: p.cx + J.rr(-6, 6), y: p.y + p.h, vy: -0.8, life: 16, color: '#b4ffc0', size: 1, fade: true });
          if (p.y < top + 3) { hurtP(L, { x: this.sx - 1, w: 2 }); p.vy = 2.5; sfx('zap'); L.particles.burst(p.cx, p.y, 12, { color: ['#ffffff', '#b4ffc0'], speed: 2.5, life: 18, size: 1, fade: true }); }
        }
      }
      if (this.mt === T1) { sfx('whoosh'); }
      if (this.mt > T1 + 20) this.setMode('hover');
    }
    doLaser() {
      const L = this.level, p = this.p;
      const second = !!this.lzSecond;
      const T0 = second ? 1 : 32, T1 = T0 + (second ? 46 : 62), T2 = T1 + 42;
      if (this.mt === 1 && !second) {
        const d = J.sign(p.cx - this.sx) || 1;
        this.lzPark = J.clamp(p.cx - d * 58, 96, this.W - 96);
        this.lzDir = J.sign(p.cx - this.lzPark) || d;
      }
      if (this.mt < T0) { this.steer(this.lzPark, 78, 2.2, 0.14); return; }
      this.steer(this.lzPark, 78, 0.6, 0.1);
      const ex = this.sx, ey = this.sy + 31, d = this.lzDir;
      const endX = d > 0 ? this.W - TS - 2 : TS + 2, startX = this.lzPark + d * 6;
      if (this.mt === T0 || (!this.lz && this.mt < T1)) { if (this.mt === T0) sfx('charge'); this.lz = { tell: true, ex, ey, x0: startX, x1: endX, d }; }
      if (this.mt > T0 && this.mt < T1) { Object.assign(this.lz, { ex, ey }); if (this.mt % 10 === 0) sfx('tick'); if (this.mt % 3 === 0) L.particles.add({ x: ex + J.rr(-8, 8), y: ey + J.rr(2, 8), vx: (ex - (ex + J.rr(-8, 8))) * 0.05, vy: -0.6, life: 12, color: J.pick(['#ff4a52', '#ffb0a0', '#ffffff']), size: 1, fade: true, glow: true }); }
      if (this.mt === T1) { sfx('laser'); L.shake(2, 40); }
      if (this.mt >= T1 && this.mt <= T2) {
        const k = J.ease.inOutSine((this.mt - T1) / (T2 - T1));
        const fx = J.lerp(startX, endX, k);
        // march the beam until it meets a solid or one-way tile: ledges cast a shadow
        const dx = fx - ex, dy = this.floorY - ey, n = Math.ceil(Math.hypot(dx, dy) / 2);
        let hx = fx, hy = this.floorY;
        for (let i = 4; i <= n; i++) {
          const x = ex + dx * i / n, y = ey + dy * i / n, t = L.room.tileAt(Math.floor(x / TS), Math.floor(y / TS));
          if (SOLID.has(t) || (t === T.ONEWAY && y % TS < 4)) { hx = x; hy = y; break; }
        }
        this.lz = { tell: false, ex, ey, x0: startX, x1: endX, hx, hy, d };
        // hit test along the beam
        if (alive(p)) {
          const m = Math.ceil(Math.hypot(hx - ex, hy - ey) / 3);
          for (let i = 0; i <= m; i++) { const x = ex + (hx - ex) * i / m, y = ey + (hy - ey) * i / m; if (x > p.x - 2 && x < p.x + p.w + 2 && y > p.y - 2 && y < p.y + p.h + 2) { hurtP(L, { x: x - 1, w: 2 }); break; } }
        }
        if (this.mt % 2 === 0) L.particles.burst(hx, hy - 1, 2, { color: ['#ffffff', '#ffb0a0', '#ff4a52', '#ffd24a'], speed: 2.2, angle: -Math.PI / 2, spread: 2.4, g: 0.15, life: 18, size: 1 });
        if (this.mt % 4 === 0) L.particles.add({ x: hx, y: hy - 2, vy: -0.4, life: 40, color: J.pick(['#4a3a5a', '#6a5a7a']), size: 2, fade: true });
      }
      if (this.mt === T2 + 1) this.lz = null;
      if (this.mt > T2 + 12) {
        // phase 2: the other half, straight away (cross back under him while it charges)
        if (this.phase === 2 && !second) { this.lzSecond = true; this.lzDir = -this.lzDir; this.setMode('laser'); return; }
        this.lzSecond = false; this.setMode('hover');
      }
    }
    doDrones() {
      const L = this.level, p = this.p;
      this.steer(p.cx + 90 * (p.cx < this.mid ? 1 : -1), 76, 0.9);
      if (this.mt === 1) sfx('buzz');
      if (this.mt === 18 || this.mt === 30 || this.mt === 42) {
        const i = (this.mt - 18) / 12;
        const d = new ZorbDrone(L, this, this.sx + (i - 1) * 30, this.sy + 22, { role: 'attack', slot: i, vx: (i - 1) * 2, vy: 1.6 });
        d.wait = 40 + i * 54; L.add(d); this.drones.push(d);
      }
      this.drones = this.drones.filter((d) => !d.dead);
      if (this.mt > 340 || (this.mt > 60 && !this.drones.some((d) => !d.dying))) {
        for (const d of this.drones) d.recall();
        this.setMode('hover');
      }
    }
    doTrans1() {
      const L = this.level;
      this.dome = J.approach(this.dome, 0, 0.08);
      this.steer(this.mid, 74, 1.2);
      if (this.mt === 1) { sfx('roar2'); L.shake(6, 50); this.lz = null; this.beam = 0; }
      if (this.mt % 6 === 0 && this.mt < 100) L.particles.burst(this.sx + J.rr(-44, 44), this.sy + J.rr(4, 20), 4, { color: ['#ffffff', '#fff6a0', '#ffb040'], speed: 2, life: 14, size: 1, fade: true });
      this.nodes.forEach((n, i) => {
        if (n.dead) return;
        const at = 30 + i * 26;
        if (this.mt > at - 24 && this.mt < at && this.mt % 4 === 0) this.arcs.push({ x0: n.cx, y0: n.y, life: 5, t: 0, seed: this.mt });
        if (this.mt === at) n.explode();
      });
      if (this.mt === 100) { this.dmg = true; sfx('boom'); boom(L, this.sx + 30, this.sy + 8, 4, true); boom(L, this.sx - 20, this.sy - 20, 2); L.shake(5, 20); }
      if (this.mt === 120) { this.phase = 2; this.launchOrbiters(); this.shield = true; this.sinceBreak = 0; bossCheckpoint(this, 'zorb', 2); }
      if (this.mt > 190) { this.seq = 0; this.setMode('hover'); }
    }
    doTrans2() {
      const L = this.level;
      if (this.mt === 1) { this.lz = null; this.beam = 0; this.shield = false; sfx('buzz'); for (const d of this.orbiters.concat(this.drones)) if (!d.dead && !d.dying) d.kill('bump'); for (const n of this.nodes) if (!n.dead) n.explode(); L.flashMessage('CRITICAL FAILURE!'); }
      if (this.mt < 130) {
        // careening: wild loops, rim lights popping
        this.sx = J.clamp(this.mid + Math.sin(this.mt * 0.07) * 150 * Math.min(1, this.mt / 40), 70, this.W - 70);
        this.sy = 96 + Math.sin(this.mt * 0.15) * 14 + this.mt * 0.12;
        if (this.mt % 14 === 0) { boom(L, this.sx + J.rr(-44, 44), this.sy + J.rr(0, 18), 2); sfx('boom'); L.shake(3, 10); }
        if (this.mt % 2 === 0) L.particles.add({ x: this.sx + J.rr(-30, 30), y: this.sy + 10, vx: J.rr(-0.5, 0.5), vy: -0.4, life: 50, color: J.pick(['#3a2a40', '#4a3a5a', '#ff8a2a', '#ffd24a']), size: 3, fade: true });
        if (this.mt % 20 === 10) sfx('buzz');
      } else if (this.mt < 160) {
        // nose-dives into the middle of the floor
        const k = (this.mt - 130) / 30;
        this.sx = J.lerp(this.sx, this.mid, 0.12); this.sy = J.lerp(this.sy, this.floorY - 30, k * k);
        if (this.mt % 3 === 0) L.particles.add({ x: this.sx + J.rr(-30, 30), y: this.sy, vy: -1, life: 30, color: J.pick(['#ff8a2a', '#ffd24a', '#4a3a5a']), size: 3, fade: true });
      } else if (this.mt === 160) {
        this.sy = this.floorY - 30; sfx('thud'); sfx('boom'); L.shake(10, 40); L.hitstop(8);
        boom(L, this.sx, this.floorY - 10, 6, true); L.dust(this.sx - 50, this.floorY, 10, -1); L.dust(this.sx + 50, this.floorY, 10, 1);
      } else if (this.mt === 200) {
        // the hull bursts: the brain's cradle is all that is left
        sfx('boom'); sfx('shatter'); L.shake(8, 30); this.flashScreen = 10;
        boom(L, this.sx, this.sy + 10, 8, true);
        for (let i = 0; i < 18; i++) L.particles.add({ type: 'debris', x: this.sx + J.rr(-48, 48), y: this.sy + J.rr(0, 20), vx: J.rr(-3, 3), vy: J.rr(-6, -2), g: 0.25, life: 70, color: J.pick(['#7886ba', '#b2c0ea', '#454e82']), color2: '#23284a' });
        for (let i = 0; i < 12; i++) L.particles.add({ x: this.sx + J.rr(-20, 20), y: this.sy - 20 + J.rr(-10, 10), vx: J.rr(-2.5, 2.5), vy: J.rr(-4, -1), g: 0.2, life: 50, color: J.pick(['#c4f6ff', '#4ac4ea', '#ffffff']), size: 2, fade: true });
        this.phase = 3; this.wx = this.sx; this.wy = this.floorY - 22; this.wstand = 0; this.initLegs(true);
        bossCheckpoint(this, 'zorb', 3);
      }
      if (this.mt > 160 && this.mt < 200 && this.mt % 8 === 0) { L.particles.add({ x: this.sx + J.rr(-40, 40), y: this.sy, vy: -0.8, life: 50, color: J.pick(['#3a2a40', '#4a3a5a']), size: 4, fade: true }); }
    }
    // ---------- phase 3: the brain walker ----------
    initLegs(folded) {
      this.feet = [-30, -14, 14, 30].map((rx, i) => ({ rx, x: this.wx + rx * (folded ? 0.7 : 1), y: this.floorY, step: 0, fx: 0, fy: 0, tx: 0, front: i === 1 || i === 2 }));
      this.wvy = 0; this.air = false;
    }
    standY() { return this.floorY - 44; }
    actWalker() {
      const L = this.level, p = this.p;
      if (this.flashScreen > 0) this.flashScreen--;
      this.dir = p.cx < this.wx ? -1 : 1;
      const walkTo = (tx, sp) => { tx = J.clamp(tx, 48, this.W - 48); this.wx = J.approach(this.wx, tx, sp); };
      switch (this.mode) {
        case 'trans2':
          // stand up out of the wreck
          if (this.mt >= 200) {
            const k = J.clamp((this.mt - 210) / 40, 0, 1);
            this.wy = J.lerp(this.floorY - 22, this.standY(), J.ease.outBack(k));
            for (const f of this.feet) f.x = J.lerp(this.wx + f.rx * 0.7, this.wx + f.rx, k);
            if (this.mt === 250) { sfx('roar2'); L.shake(5, 24); }
            if (this.mt > 290) { this.seq = 0; this.setMode('wwalk'); }
          }
          break;
        case 'wwalk': {
          const want = this.wx < p.cx ? p.cx - 130 : p.cx + 130;
          const tx = (this.wx < 80 || this.wx > this.W - 80) ? this.mid : want;
          walkTo(tx, 0.9);
          this.wy = this.standY() + Math.sin(this.t * 0.2) * 1;
          this.heat = Math.max(0, this.heat - 0.8);
          if (this.mt > (this.hp <= 1 ? 50 : 70)) this.nextWalker();
          break;
        }
        case 'worbs': {
          this.wy = this.standY();
          if (this.mt === 1) {
            sfx('charge');
            if (this.volleys > 0 && !this.volleyHit && ++this.missedOrbs >= 2) hint(this, 'orbs', 'BOUNCE HIS ORBS BACK AT HIM!');
            this.volleys++; this.volleyHit = false;
          }
          if (this.mt < 44 && this.mt % 2 === 0) { const a = J.rr(0, Math.PI * 2); L.particles.add({ x: this.wx + Math.cos(a) * 30, y: this.wy - 14 + Math.sin(a) * 24, vx: -Math.cos(a) * 1.2, vy: -Math.sin(a) * 1.0, life: 24, color: J.pick(['#c04af0', '#f4b4ff']), size: 1, fade: true, glow: true }); }
          const n = this.hp <= 1 ? 4 : 3;
          for (let i = 0; i < n; i++) if (this.mt === 44 + i * 16) {
            const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.55;
            const o = new ZorbOrb(L, this.wx + Math.cos(a) * 14, this.wy - 22, a); o.boss_floor = this.floorY; L.add(o); sfx('magic'); sfx('warp');
          }
          this.heat += 0.6;
          if (this.mt > 44 + n * 16 + 30) { if (this.combo) { this.combo = false; this.setMode('wbolts'); } else this.setMode('wwalk'); }
          break;
        }
        case 'wbolts': {
          const pat = this.hp <= 1 ? ['low', 'high', 'low', 'low'] : ['low', 'high', 'low'];
          const per = this.hp <= 1 ? 46 : 54, i = Math.floor((this.mt - 1) / per), tt = (this.mt - 1) % per;
          if (i >= pat.length) { this.setMode('wwalk'); break; }
          const low = pat[i] === 'low';
          this.boltLow = low; this.boltT = tt;
          this.wy = J.approach(this.wy, low ? this.floorY - 30 : this.standY() - 8, 1.6);
          if (tt === 0) { sfx('charge'); this.boltDir = J.sign(p.cx - this.wx) || 1; }
          if (tt === 36) { const y = low ? this.floorY - 8 : this.floorY - 31; L.add(new ZorbBolt(L, this.wx + this.boltDir * 20, y, this.boltDir)); sfx('laser'); L.shake(1, 6); }
          this.heat += 0.5;
          break;
        }
        case 'wleap': {
          if (this.mt === 1) { this.leapX = J.clamp(p.cx, 60, this.W - 60); sfx('growl'); }
          if (this.mt < 40) { this.wy = J.approach(this.wy, this.floorY - 32, 0.8); if (this.mt % 6 === 0) L.dust(this.wx + J.rr(-24, 24), this.floorY, 1); break; }
          if (this.mt === 40) { this.air = true; this.lx0 = this.wx; this.ly0 = this.wy; sfx('jump2'); sfx('whoosh'); }
          if (this.air) {
            const k = Math.min(1, (this.mt - 40) / 48);
            this.wx = J.lerp(this.lx0, this.leapX, k);
            this.wy = J.lerp(this.ly0, this.standY(), k) - Math.sin(k * Math.PI) * 90;
            for (const f of this.feet) { f.x = this.wx + f.rx * 0.8; f.y = this.wy + 34; }
            if (k >= 1) {
              this.air = false; this.wy = this.floorY - 30;
              for (const f of this.feet) { f.x = this.wx + f.rx; f.y = this.floorY; }
              sfx('thud'); L.shake(7, 22); L.hitstop(4);
              L.dust(this.wx - 30, this.floorY, 8, -1); L.dust(this.wx + 30, this.floorY, 8, 1);
              this.waves = 8; this.landT = this.mt;
            }
          } else if (this.mt > this.landT + 30) this.setMode('wwalk');
          this.heat += 0.4;
          break;
        }
        case 'wover': {
          // overheated: legs buckle, vents steam, brain dazed (the punish window)
          this.wy = J.approach(this.wy, this.floorY - 22, 1.5);
          if (this.mt === 1) { sfx('buzz'); sfx('shatter'); L.shake(3, 10); }
          if (this.mt % 4 === 0) L.particles.add({ x: this.wx + J.pick([-20, 20]) + J.rr(-2, 2), y: this.wy + 4, vx: J.rr(-0.6, 0.6), vy: -1.4, life: 30, color: J.pick(['#ffffff', '#d8d8e8', '#b0b0c8']), size: 3, fade: true, drag: 0.97 });
          this.heat = Math.max(0, this.heat - 1.2);
          if (this.mt > 250) { this.setMode('wwalk'); sfx('charge'); }
          break;
        }
        case 'whurt':
          this.wy = J.approach(this.wy, this.standY(), 1.2);
          if (this.mt === 24) { sfx('roar2'); L.shake(3, 12); }
          if (this.mt > 56) this.setMode('wwalk');
          break;
        default: break;
      }
      if (this.waves > 0 && --this.waves === 0) {
        L.add(new J.Shockwave(L, this.wx - 34, this.floorY, -1));
        L.add(new J.Shockwave(L, this.wx + 34, this.floorY, 1));
      }
      this.stepLegs();
    }
    nextWalker() {
      const order = this.hp <= 1 ? ['combo', 'wleap', 'worbs', 'wbolts'] : ['worbs', 'wbolts', 'worbs', 'wleap'];
      let m = order[this.seq++ % order.length];
      if (m === 'combo') { this.combo = true; m = 'worbs'; }
      this.setMode(m);
    }
    stepLegs() {
      if (!this.feet || this.air) return;
      const moving = this.feet.some((f) => f.step > 0);
      for (const f of this.feet) {
        if (f.step > 0) {
          f.step++;
          const k = Math.min(1, f.step / 9);
          f.x = J.lerp(f.fx, f.tx, k); f.y = this.floorY - Math.sin(k * Math.PI) * 7;
          if (k >= 1) { f.step = 0; f.y = this.floorY; if (this.onScreen()) sfx('step'); }
        }
      }
      if (this.mode === 'wover' || (this.mode === 'trans2')) return;
      if (moving) return;
      let worst = null, wd = 12;
      for (const f of this.feet) { const d = Math.abs(f.x - (this.wx + f.rx)); if (d > wd) { wd = d; worst = f; } }
      if (worst) { worst.step = 1; worst.fx = worst.x; worst.tx = this.wx + worst.rx + J.sign(this.wx + worst.rx - worst.x) * 6; }
    }
    // ---------- player contact ----------
    contact() {
      const L = this.level, p = this.p;
      if (!alive(p) || this.mode === 'intro' || this.mode === 'wait') return;
      if (this.phase === 3) { this.contactWalker(); return; }
      if (this.mode === 'trans2') return;
      const sx = this.sx, sy = this.sy;
      // the saucer never hurts by touch: the brain is the target, the glass and hull are bouncy,
      // and its underside is a ceiling. Its weapons do the damage.
      if (this.open && this.iframes === 0 && stompOn(L, this.brainRect(), 12)) { p.vy = -7; this.damage(1); return; }
      const dome = box(sx - 26, sy - 32, 52, 30);
      if (!this.open && J.overlap(dome, p) && stompOn(L, dome, 12)) { p.vy = -6.5; sfx('zap'); L.particles.burst(p.cx, p.y + p.h, 10, { color: ['#ffffff', '#b4ffc0', '#4ac4ea'], speed: 2, life: 16, size: 1, fade: true }); return; }
      if (stompOn(L, box(sx - 50, sy + 4, 100, 8), 8)) { p.vy = Math.min(p.vy, -6); sfx('clank'); return; }
      for (const r of [box(sx - 30, sy + 20, 60, 12), box(sx - 48, sy + 8, 96, 12)]) {
        if (p.vy < 0 && J.overlap(r, p) && p.prevTop >= r.y + r.h - 8) { p.y = r.y + r.h; p.vy = 0.5; p.jumpHeld = false; sfx('bump'); break; }
      }
    }
    contactWalker() {
      const L = this.level, p = this.p;
      if (this.mode === 'trans2') return;
      const br = this.brainRect();
      if (this.open && this.iframes === 0 && stompOn(L, br, 12)) { p.vy = -6.5; this.damage(1); return; }
      if (J.overlap(br, p) && stompOn(L, br, 10)) { p.vy = -6; sfx('zap'); L.particles.burst(p.cx, p.y + p.h, 10, { color: ['#ffffff', '#f4b4ff'], speed: 2, life: 16, size: 1, fade: true }); return; }
      if (this.mode === 'wover' || this.mode === 'whurt') return;
      const body = box(this.wx - 26, this.wy - 8, 52, this.floorY - this.wy + 8);
      if (J.overlap(body, p)) hurtP(L, { x: this.wx - 1, w: 2 });
    }
    damage(n) {
      const L = this.level;
      this.hp = Math.max(0, this.hp - n); this.flash = 40; this.iframes = 60;
      sfx('bosshit'); L.hitstop(10); L.shake(5, 16);
      const r = this.brainRect();
      L.particles.burst(r.x + r.w / 2, r.y + 4, 22, { color: ['#ffffff', '#ffd6e2', '#ff9ec0', '#e8649e'], speed: 3.5, life: 30, size: 2, fade: true });
      if (this.hp <= 0) this.defeat(); else this.onHit();
    }
    onHit() { this.setMode(this.phase === 3 ? 'whurt' : 'hurt'); this.heat = 0; }
    // a reflected orb reached the brain
    orbHit(o) {
      const L = this.level;
      boom(L, o.cx, o.cy, 1, false); sfx('zap');
      if (this.mode === 'dead' || this.phase !== 3 || this.iframes > 0 || this.mode === 'trans2') return;
      this.volleyHit = true; this.missedOrbs = 0;
      this.damage(1);
    }
    hitByPower(kind, dmg = 1, src) {
      const L = this.level;
      if (this.mode === 'dead' || this.mode === 'wait' || this.mode === 'intro') return false;
      const r = this.brainRect();
      if (src && src.x !== undefined && src.w !== undefined && !J.overlap(src, box(r.x - 6, r.y - 6, r.w + 12, r.h + 18))) return false;
      if (!this.open || this.iframes > 0) { sfx('clank'); L.particles.burst(src && src.cx ? src.cx : r.x + r.w / 2, src && src.cy ? src.cy : r.y + 8, 5, { color: ['#ffffff', '#b4ffc0'], speed: 1.5, life: 10, size: 1 }); return false; }
      void dmg;
      this.damage(1); // one stomp's worth, whatever the power
      return true;
    }
    hit(kind, src) {
      if (kind === 'stomp' || kind === 'bump') return 'pass';
      return this.hitByPower(kind, 1, src) ? 'hit' : (src && src.x !== undefined && !J.overlap(src, this.phase === 3 ? box(this.wx - 30, this.wy - 30, 60, this.floorY - this.wy + 30) : box(this.sx - 50, this.sy - 30, 100, 62)) ? 'pass' : 'block');
    }
    // ---------- defeat: the brain pops and flies off like a balloon ----------
    defeat() {
      const L = this.level;
      if (this.phase < 3) { this.phase = 3; this.wx = this.sx; this.wy = Math.min(this.sy, this.floorY - 22); this.initLegs(true); }
      this.setMode('dead'); this.dying = true;
      bossCheckpoint(this, 'zorb', 3, true);
      J.audio.stopSong(); sfx('bosshit'); L.hitstop(40); L.shake(6, 40);
      L.popScore(this.wx, this.wy - 30, 10000, '#ffe27a');
      for (const e of L.entities) if ((e instanceof ZorbOrb || e instanceof ZorbBolt || e instanceof ZorbDrone) && !e.dead) { if (e.kill) e.kill('bump'); else e.dead = true; }
      this.bx = this.wx; this.by = this.wy - 12; this.bvx = 0; this.bvy = 0; this.bs = 1;
    }
    updateDeath() {
      const L = this.level, m = this.mt;
      if (this.flashScreen > 0) this.flashScreen--;
      if (m < 100) {
        // swelling and sparking
        this.wy = J.approach(this.wy, this.floorY - 20, 1);
        this.bs = 1 + m / 100 * 0.5 + (m > 60 ? Math.sin(m * 0.9) * 0.06 : 0);
        if (m % 7 === 0) { sfx('zap'); this.arcs.push({ x0: this.wx + J.rr(-30, 30), y0: this.wy + J.rr(-30, 0), life: 5, t: 0, seed: m, tx: this.wx, ty: this.wy - 14 }); }
        if (m % 10 === 0) boom(L, this.wx + J.rr(-26, 26), this.wy + J.rr(0, 16), 1);
        if (m % 4 === 0) L.particles.add({ x: this.wx + J.rr(-20, 20), y: this.wy - 20, vy: -1, life: 30, color: J.pick(['#ffd6e2', '#ffffff']), size: 1, fade: true });
        for (const a of this.arcs) a.t++;
        this.arcs = this.arcs.filter((a) => a.t < a.life);
      } else if (m === 100) {
        // POP: the cradle blows apart and the brain zips off, deflating
        sfx('boom'); sfx('squeak'); L.shake(9, 36); this.flashScreen = 12;
        boom(L, this.wx, this.wy + 4, 8, true);
        for (let i = 0; i < 16; i++) L.particles.add({ type: 'debris', x: this.wx + J.rr(-26, 26), y: this.wy + J.rr(0, 14), vx: J.rr(-3, 3), vy: J.rr(-6, -2), g: 0.25, life: 70, color: J.pick(['#7886ba', '#b2c0ea', '#454e82']), color2: '#23284a' });
        this.feet = null; this.bvx = J.rr(2, 3) * (this.wx < this.mid ? 1 : -1); this.bvy = -5;
        this.podGone = true;
      } else if (m < 230) {
        // a released balloon: thrust along a wobbling heading, shrinking
        this.bh = (this.bh === undefined ? -1.2 : this.bh) + Math.sin(m * 0.31) * 0.22 + 0.05;
        const sp = 4.2 * Math.max(0.3, 1 - (m - 100) / 160);
        this.bvx = J.lerp(this.bvx, Math.cos(this.bh) * sp, 0.25); this.bvy = J.lerp(this.bvy, Math.sin(this.bh) * sp, 0.25);
        this.bx += this.bvx; this.by += this.bvy;
        if (this.bx < 30 || this.bx > this.W - 30) { this.bh = Math.PI - this.bh; this.bx = J.clamp(this.bx, 30, this.W - 30); }
        if (this.by < 40 || this.by > this.floorY - 20) { this.bh = -this.bh; this.by = J.clamp(this.by, 40, this.floorY - 20); }
        this.bs = J.approach(this.bs, 0.35, 0.009);
        if (m % 2 === 0) L.particles.add({ x: this.bx - this.bvx * 3, y: this.by - this.bvy * 3, vx: -this.bvx * 0.2, vy: -this.bvy * 0.2, life: 24, color: J.pick(['#ffd6e2', '#ff9ec0', '#ffffff']), size: 2, fade: true, shrink: true });
        if (m % 20 === 0) sfx('squeak');
      } else if (m === 230) {
        sfx('pop'); sfx('secret'); this.bGone = true;
        L.particles.burst(this.bx, this.by, 40, { color: ['#ffffff', '#ffe27a', '#8ee0ff', '#ff9ad8'], speed: 4, life: 60, size: 2, fade: true, drag: 0.94 });
        L.particles.add({ type: 'ring', x: this.bx, y: this.by, r0: 2, r1: 34, life: 20, color: '#ffffff' });
        L.popText(this.bx, this.by - 10, 'POP!', '#ff9ec0');
        for (let i = 0; i < 12; i++) L.add(new J.Coin(L, this.bx - 6, this.by, { loose: true, vx: J.rr(-2.5, 2.5), vy: J.rr(-5, -2), life: 400 }));
      } else if (m === 260) {
        this.spawnGoal();
        this.dead = true; L.bossMode = false; L.boss = null;
        J.audio.playSong(L.def.music);
      }
    }
    // ---------- drawing ----------
    draw(ctx, cx, cy) {
      if (this.mode === 'wait') return;
      if (this.phase === 3 || this.mode === 'dead') this.drawWalker(ctx, cx, cy);
      else this.drawSaucer(ctx, cx, cy);
      // lightning arcs
      for (const a of this.arcs) {
        const tx = a.tx !== undefined ? a.tx : this.sx, ty = a.ty !== undefined ? a.ty : this.sy;
        const rnd = J.rng(a.seed * 31 + a.t);
        ctx.fillStyle = a.t % 2 ? '#ffffff' : '#b4ffc0';
        let px = a.x0, py = a.y0;
        for (let k = 1; k <= 7; k++) { const nx = J.lerp(a.x0, tx, k / 7) + (k < 7 ? (rnd() - 0.5) * 16 : 0), ny = J.lerp(a.y0, ty, k / 7) + (k < 7 ? (rnd() - 0.5) * 10 : 0); line(ctx, px - cx, py - cy, nx - cx, ny - cy, 1); px = nx; py = ny; }
      }
      if (this.flashScreen > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (Math.min(1, this.flashScreen / 14) * J.flashK()).toFixed(2) + ')'; ctx.fillRect(0, 0, J.view.w, J.view.h); }
    }
    drawEyes(ctx, X, Y, look, o = {}) {
      // X, Y = brain anchor (bottom centre) on screen; sockets at (+-8, -12)
      const p = this.p;
      for (const s of [-8, 8]) {
        const ex = X + s, ey = Y - 12;
        if (o.dizzy) {
          ctx.fillStyle = '#ffd6e2'; J.pxDisc(ctx, ex, ey, 3);
          const a = this.t * 0.3 + (s > 0 ? Math.PI : 0); ctx.fillStyle = '#2a1631';
          ctx.fillRect(Math.round(ex + Math.cos(a) * 2), Math.round(ey + Math.sin(a) * 2), 2, 2); ctx.fillRect(ex, ey, 1, 1);
          continue;
        }
        if (o.shut) { ctx.fillStyle = '#2a1631'; ctx.fillRect(ex - 3, ey, 7, 1); ctx.fillRect(ex - 2, ey + 1, 5, 1); continue; }
        ctx.fillStyle = o.red ? '#ffb0a0' : '#fff6f8'; J.pxDisc(ctx, ex, ey, 3);
        const dx = J.clamp((p.cx - (X + cxOf(this))) / 60, -1, 1), dy = J.clamp((p.cy - (Y - 12 + cyOf(this))) / 60, -1, 1);
        const px = Math.round(ex + dx * 1.6 - 1), py = Math.round(ey + dy * 1.4 - 1);
        ctx.fillStyle = o.red ? '#ff4a52' : '#35d07a'; ctx.fillRect(px - 1, py - 1, 4, 4);
        ctx.fillStyle = '#140c1c'; ctx.fillRect(px, py, 2, 2);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, py - 1, 1, 1);
        // a heavy brow while attacking
        if (look === 'angry') { ctx.fillStyle = '#6e1a58'; line(ctx, ex - 4, ey - 4 + (s < 0 ? -1 : 1), ex + 3, ey - 4 + (s < 0 ? 1 : -1), 1); }
      }
    }
    drawBrain(ctx, X, Y, o = {}) {
      const f = this.phase >= 2 || o.veins ? 'zorb_brain3' : Math.floor(this.t / 18) % 2 ? 'zorb_brain2' : 'zorb_brain1';
      const sc = o.scale || 1;
      if (sc !== 1) A.draw(ctx, f, X, Y, { sx: sc, sy: sc * (o.squash || 1) });
      else if (this.flash > 0 && this.flash % 6 < 3) A.draw(ctx, f, X, Y, { sil: '#ffffff' });
      else A.draw(ctx, f, X, Y, {});
      if (sc === 1) this.drawEyes(ctx, X, Y, o.look, o);
    }
    drawSaucer(ctx, cx, cy) {
      const L = this.level;
      const jit = this.mode === 'trans2' || this.mode === 'hurt' && this.mt < 20 ? Math.round(J.rr(-2, 2)) : 0;
      const X = Math.round(this.sx - cx) + jit, Y = Math.round(this.sy - cy);
      const domeY = Y + 4;
      // tethers from the generators to the dome
      if (this.shieldA > 0.05) {
        const tgts = this.phase === 1 ? this.nodes.filter((n) => n.on && !n.dead).map((n) => [n.cx, n.y - 2]) : this.orbiters.filter((d) => !d.dead && !d.dying).map((d) => [d.cx, d.cy]);
        for (const [tx, ty] of tgts) {
          const n = Math.max(4, Math.round(Math.hypot(tx - this.sx, ty - this.sy) / 10));
          let px = tx - cx, py = ty - cy;
          for (let k = 1; k <= n; k++) {
            const fx = J.lerp(tx, this.sx, k / n), fy = J.lerp(ty, this.sy - 14, k / n);
            const w = k < n ? Math.sin(this.t * 0.5 + k * 1.7) * 2.5 : 0;
            const nx = fx - cx + w, ny = fy - cy + w * 0.5;
            ctx.fillStyle = (k + (this.t >> 2)) % 3 ? '#35d07a' : '#b4ffc0'; line(ctx, px, py, nx, ny, 1);
            px = nx; py = ny;
          }
        }
      }
      // tractor beam (behind the hull)
      const ey = Y + 31;
      if (this.mode === 'tractor' && this.beam === 0 && this.mt > 2) {
        // tell: the beam's footprint, dashed, closing in on the floor
        const fy = Math.round(this.floorY - cy), k = Math.min(1, this.mt / 40), hw = Math.round(28 + (1 - k) * 20);
        ctx.fillStyle = this.mt % 6 < 3 ? '#b4ffc0' : '#35d07a';
        dashed(ctx, X - 7, ey, X - hw, fy, 3, 3, -this.mt); dashed(ctx, X + 7, ey, X + hw, fy, 3, 3, -this.mt);
        ellRing(ctx, X, fy - 1, hw, 3, 2);
      }
      if (this.beam > 0) {
        const fy = Math.round(this.floorY - cy), h = fy - ey;
        ctx.save(); ctx.globalAlpha = 0.28 * this.beam; ctx.fillStyle = '#35d07a';
        for (let y = 0; y < h; y++) { const hw = Math.round(7 + 23 * y / h); ctx.fillRect(X - hw, ey + y, hw * 2 + 1, 1); }
        ctx.globalAlpha = 0.5 * this.beam; ctx.fillStyle = '#b4ffc0';
        for (let y = ((this.t * 2) % 8); y < h; y += 8) { const hw = Math.round(7 + 23 * y / h); ctx.fillRect(X - hw + 1, ey + h - y, hw * 2 - 1, 1); }
        ctx.globalAlpha = 0.9 * this.beam;
        for (let y = 0; y < h; y++) { const hw = Math.round(7 + 23 * y / h); ctx.fillRect(X - hw, ey + y, 1, 1); ctx.fillRect(X + hw, ey + y, 1, 1); }
        ctx.restore();
        ctx.fillStyle = '#ffffff'; ellFill(ctx, X, fy - 1, 30, 2);
      }
      // laser: the tell paints the doomed half of the floor and a blinking charge line
      if (this.lz) {
        const lz = this.lz, fy = Math.round(this.floorY - cy);
        if (lz.tell) {
          const a = Math.min(lz.x0, lz.x1) - cx, b = Math.max(lz.x0, lz.x1) - cx;
          ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * (this.mt % 10 < 5 ? 1 : 0); ctx.fillStyle = '#ff4a52';
          for (let x = Math.round(a); x < b; x++) if (((x + cx) + (this.t >> 1)) % 8 < 4) ctx.fillRect(x, fy - 3, 1, 3);
          ctx.globalAlpha = 0.18; ctx.fillRect(Math.round(a), fy - 40, Math.round(b - a), 40);
          ctx.restore();
          ctx.fillStyle = this.mt % 6 < 3 ? '#ffffff' : '#ff4a52';
          dashed(ctx, lz.ex - cx, lz.ey - cy, lz.x0 - cx, fy, 2, 2, this.mt);
          // a chevron pointing along the sweep
          const ax = Math.round(lz.x0 - cx + lz.d * 20), ay = fy - 10;
          for (let k = 0; k < 3; k++) { const o2 = ((this.mt >> 2) + k) % 3 * 6; ctx.fillRect(ax + lz.d * o2, ay - 2, 1, 1); ctx.fillRect(ax + lz.d * (o2 + 1), ay - 1, 1, 1); ctx.fillRect(ax + lz.d * (o2 + 2), ay, 1, 1); ctx.fillRect(ax + lz.d * (o2 + 1), ay + 1, 1, 1); ctx.fillRect(ax + lz.d * o2, ay + 2, 1, 1); }
        } else {
          const x0 = lz.ex - cx, y0 = lz.ey - cy, x1 = lz.hx - cx, y1 = lz.hy - cy;
          ctx.fillStyle = '#8e1430'; line(ctx, x0, y0, x1, y1, 7);
          ctx.fillStyle = '#ff4a52'; line(ctx, x0, y0, x1, y1, 5);
          ctx.fillStyle = this.t % 4 < 2 ? '#ffffff' : '#ffb0a0'; line(ctx, x0, y0, x1, y1, 2);
          ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, x1, y1, 3 + (this.t % 3)); J.pxDisc(ctx, x0, y0 + 1, 4);
        }
      }
      // brain, dome, hull
      const open = this.dome;
      this.drawBrain(ctx, X, domeY, { dizzy: this.mode === 'stall' && this.mt > 24, look: ['laser', 'tractor', 'drones', 'dive'].includes(this.mode) ? 'angry' : '', red: this.lz && this.lz.tell, shut: this.mode === 'hurt' && this.mt < 40 });
      if (this.mode === 'stall' && this.mt > 24) for (let k = 0; k < 3; k++) { const a = this.t * 0.08 + k * 2.1; A.draw(ctx, 'spark1', Math.round(X + Math.cos(a) * 20), Math.round(domeY - 34 + Math.sin(a) * 4), {}); }
      if (open < 0.98) {
        ctx.save(); ctx.beginPath(); ctx.rect(X - 40, Y - 60, 80, 63); ctx.clip();
        const oy = Math.round(open * 36);
        A.draw(ctx, 'zorb_domefill', X, domeY + oy, { alpha: 0.22 });
        A.draw(ctx, this.dmg ? 'zorb_dome_crack' : 'zorb_dome', X, domeY + oy, {});
        ctx.restore();
      }
      const hullF = this.dmg ? 'zorb_saucer_dmg' : 'zorb_saucer';
      if (this.flash > 0 && this.flash % 6 < 3) A.draw(ctx, hullF, X, Y, { sil: '#ffffff' }); else A.draw(ctx, hullF, X, Y, {});
      // rim lights: a chase of green; red while charging; dead while stalled
      const tell = this.mode === 'laser' && this.lz && this.lz.tell || this.mode === 'tractor' && this.beam === 0 || this.mode === 'trans2';
      for (let k = 0; k < 8; k++) {
        const lx = -42 + k * 12, ly = 15 + Math.round(2.2 * (1 - Math.pow(lx / 50, 2)));
        const on = this.mode === 'stall' ? (this.t + k * 7) % 37 < 3 : (k + (this.t >> 3)) % 4 === 0 || tell;
        ctx.fillStyle = on ? (tell ? (this.t % 6 < 3 ? '#ff4a52' : '#ffb0a0') : '#b4ffc0') : '#157048';
        ctx.fillRect(X + lx, Y + ly - 1, 3, 2);
        if (on) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X + lx + 1, Y + ly - 1, 1, 1); }
      }
      // emitter glow
      const charge = this.mode === 'laser' && this.lz && this.lz.tell ? 1 : this.mode === 'tractor' ? 0.6 : 0;
      if (charge) { ctx.fillStyle = this.mode === 'laser' ? (this.t % 4 < 2 ? '#ffffff' : '#ff4a52') : '#b4ffc0'; J.pxDisc(ctx, X, Y + 31, 2 + (this.t % 6 < 3 ? 1 : 0)); }
      // the shield bubble
      if (this.shieldA > 0.05) {
        ctx.save(); ctx.globalAlpha = 0.18 * this.shieldA; ctx.fillStyle = '#4ac4ea'; ellFill(ctx, X, domeY - 16, 33, 24);
        ctx.globalAlpha = 0.85 * this.shieldA; ctx.fillStyle = this.t % 8 < 4 ? '#b4ffc0' : '#c4f6ff'; ellRing(ctx, X, domeY - 16, 33, 24, 1);
        ctx.globalAlpha = 0.5 * this.shieldA; ctx.fillStyle = '#ffffff';
        for (let k = 0; k < 6; k++) { const a = this.t * 0.03 + k * 1.05; const hx = Math.round(X + Math.cos(a) * 24), hy = Math.round(domeY - 16 + Math.sin(a) * 15); ctx.fillRect(hx - 1, hy, 3, 1); ctx.fillRect(hx, hy - 1, 1, 3); }
        ctx.restore();
      }
      void L;
    }
    drawLeg(ctx, hx, hy, fx, fy, side, cx, cy, back) {
      const L1 = 19, L2 = 21;
      const dx = fx - hx, dy = fy - hy, d = Math.min(Math.hypot(dx, dy), L1 + L2 - 1), a = Math.atan2(dy, dx);
      const a1 = Math.acos(J.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const ka = a - side * a1; // knee bends up and out
      const kx = hx + Math.cos(ka) * L1, ky = hy + Math.sin(ka) * L1;
      const fx2 = hx + Math.cos(a) * d, fy2 = hy + Math.sin(a) * d;
      const ox = -cx, oy = -cy;
      ctx.fillStyle = '#23284a'; line(ctx, hx + ox, hy + oy, kx + ox, ky + oy, 5); line(ctx, kx + ox, ky + oy, fx2 + ox, fy2 + oy, 4);
      ctx.fillStyle = back ? '#454e82' : '#7886ba'; line(ctx, hx + ox, hy + oy, kx + ox, ky + oy, 3); line(ctx, kx + ox, ky + oy, fx2 + ox, fy2 + oy, 2);
      ctx.fillStyle = back ? '#7886ba' : '#b2c0ea'; line(ctx, hx + ox, hy + oy - 1, kx + ox, ky + oy - 1, 1);
      ctx.fillStyle = '#23284a'; J.pxDisc(ctx, kx + ox, ky + oy, 3); ctx.fillStyle = back ? '#7886ba' : '#b2c0ea'; J.pxDisc(ctx, kx + ox, ky + oy, 2);
      ctx.fillStyle = '#35d07a'; ctx.fillRect(Math.round(kx + ox), Math.round(ky + oy), 1, 1);
      // claw foot
      const X = Math.round(fx2 + ox), Y = Math.round(fy2 + oy);
      ctx.fillStyle = '#23284a'; ctx.fillRect(X - 4, Y - 3, 9, 3); ctx.fillStyle = back ? '#454e82' : '#7886ba'; ctx.fillRect(X - 3, Y - 2, 7, 1);
    }
    drawWalker(ctx, cx, cy) {
      const X = Math.round(this.wx - cx), Y = Math.round(this.wy - cy);
      if (this.mode === 'trans2' && this.mt < 200) { this.drawSaucer(ctx, cx, cy); return; }
      const dead = this.mode === 'dead';
      // leap tell: a shadow where it will land
      if (this.mode === 'wleap' && this.mt < 88 && !(this.landT)) {
        const k = Math.min(1, this.mt / 40); ctx.save(); ctx.globalAlpha = 0.25 + 0.2 * k; ctx.fillStyle = '#140c1c';
        ellFill(ctx, Math.round(this.leapX - cx), Math.round(this.floorY - cy) - 1, Math.round(16 + 16 * k), 2); ctx.restore();
      }
      if (this.feet && !this.podGone) {
        const hipY = this.wy + 9;
        // back legs, then pod, then front legs
        for (const f of this.feet) if (!f.front) this.drawLeg(ctx, this.wx + (f.rx < 0 ? -21 : 21), hipY, f.x, f.y, f.rx < 0 ? -1 : 1, cx, cy, true);
      }
      if (!this.podGone) {
        // bolt tell: aim line at the bolt's height across the floor
        if (this.mode === 'wbolts' && this.boltT < 36) {
          const y = Math.round((this.boltLow ? this.floorY - 8 : this.floorY - 31) - cy);
          ctx.fillStyle = this.boltT % 6 < 3 ? '#ff4a52' : '#ffb0a0';
          const x0 = X + this.boltDir * 22, x1 = this.boltDir > 0 ? Math.round(this.W - TS - cx) : Math.round(TS - cx);
          dashed(ctx, x0, y, x1, y, 3, 3, -this.boltT * this.boltDir);
          ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, x0, y, 1 + (this.boltT % 4 < 2 ? 1 : 0));
        }
        this.drawBrain(ctx, X, Y + 5, { dizzy: this.mode === 'wover' && this.mt > 20, look: 'angry', red: this.mode === 'wbolts' || this.mode === 'worbs', scale: dead ? this.bs : 1, veins: true });
        if (this.mode === 'worbs' && this.mt < 60) { ctx.save(); ctx.globalAlpha = 0.3 + 0.3 * Math.sin(this.mt * 0.5); ctx.fillStyle = '#c04af0'; ellFill(ctx, X, Y - 12, 26, 18); ctx.restore(); }
        A.draw(ctx, 'zorb_pod', X, Y, this.flash > 0 && this.flash % 6 < 3 ? { sil: '#ffffff' } : {});
        // vents glow with heat: the overheat warning
        const hk = this.mode === 'wover' ? 1 : J.clamp(this.heat / 120, 0, 1);
        for (const vx of [-14, 14]) { ctx.fillStyle = hk > 0.66 ? (this.t % 6 < 3 ? '#ffffff' : '#ff4a52') : hk > 0.33 ? '#ff8a2a' : '#454e82'; ctx.fillRect(X + vx - 3, Y + 10, 7, 2); }
        if (this.mode === 'wover' && this.mt > 20) for (let k = 0; k < 3; k++) { const a = this.t * 0.08 + k * 2.1; A.draw(ctx, 'spark1', Math.round(X + Math.cos(a) * 18), Math.round(Y - 30 + Math.sin(a) * 4), {}); }
        if (this.feet) { const hipY = this.wy + 9; for (const f of this.feet) if (f.front) this.drawLeg(ctx, this.wx + (f.rx < 0 ? -21 : 21), hipY, f.x, f.y, f.rx < 0 ? -1 : 1, cx, cy, false); }
      } else if (!this.bGone) {
        // the deflating brain
        const bx = Math.round(this.bx - cx), by = Math.round(this.by - cy);
        A.draw(ctx, 'zorb_brain3', bx, by + Math.round(16 * this.bs), { sx: this.bs * (1 + Math.sin(this.mt * 0.8) * 0.08), sy: this.bs * (1 - Math.sin(this.mt * 0.8) * 0.08) });
      }
    }
  }
  // screen-space helpers for the eye tracking (the brain anchor is drawn relative to the camera)
  const cxOf = (z) => Math.round(z.level.cam.ix), cyOf = (z) => Math.round(z.level.cam.iy);
  J.registerBoss('zorb', Zorb);

  // ======================= CAPTAIN KRAKENBEARD =======================
  // Layout: the head rises from the sea behind the ship's far rail (drawn in the 'back' layer:
  // sky, sea, head, rearing tentacles, rail and masts), tentacles that land on the deck, the deck
  // itself and the lunging head are drawn in the default layer, and the ink splat plus every
  // telegraph are drawn in the 'front' layer so ink never hides a warning.
  const HOLE0 = 13 * TS, HOLE1 = 21 * TS; // the deck splits here in phase 2
  const KR = { o: '#2a1631', A: '#4e1030', B: '#8e2040', C: '#d0423e', D: '#ff8656', E: '#ffcc94', f: '#d88a8c', F: '#ffe0cc' };
  const WOOD = { n: '#140c1c', o: '#2a1631', d: '#3a1a12', w: '#5a2e1e', m: '#6a3a24', x: '#935230', X: '#cf8a4c', y: '#ffd24a', Y: '#b0761a', s: '#e8dcc0', S: '#b8a888' };
  const SEA = { deep: '#132a44', mid: '#1c3c5c', lite: '#2c5a7c', crest: '#5a90b0', foam: '#b8e4f0' };
  const SKY = [[-80, '#1a1634'], [36, '#251e44'], [72, '#3a2650'], [98, '#5a2e54'], [116, '#8a4052'], [128, '#c06250'], [135, '#f08e5a']];
  const HZ = 140;
  // cached pixel discs (tentacles, ink): built once per radius/colour, then only drawImage'd
  const DISCS = new Map();
  const disc = (r, col) => {
    const k = col + r; let c = DISCS.get(k);
    if (!c) { c = J.makeCanvas(r * 2 + 1, r * 2 + 1); c.ctx.fillStyle = col; J.pxDisc(c.ctx, r, r, r); DISCS.set(k, c); }
    return c;
  };
  const NSEG = 26;
  const mkSpine = () => Array.from({ length: NSEG }, () => ({ x: 0, y: 0 }));
  const SPA = mkSpine(), SPB = mkSpine();
  const bez = (out, x0, y0, x1, y1, x2, y2, x3, y3) => {
    for (let i = 0; i < NSEG; i++) {
      const s = i / (NSEG - 1), u = 1 - s, a = u * u * u, b = 3 * u * u * s, c = 3 * u * s * s, d = s * s * s;
      out[i].x = a * x0 + b * x1 + c * x2 + d * x3; out[i].y = a * y0 + b * y1 + c * y2 + d * y3;
    }
    return out;
  };
  const mixSp = (out, a, b, k) => { for (let i = 0; i < NSEG; i++) { out[i].x = J.lerp(a[i].x, b[i].x, k); out[i].y = J.lerp(a[i].y, b[i].y, k); } return out; };
  const tentR = (i, r0, r1) => Math.max(1, Math.round(J.lerp(r0, r1, i / (NSEG - 1))));
  // a tapered tentacle along a spine: outline, shade, body, highlight, then suckers on the underside
  function drawTent(ctx, pts, r0, r1, cx, cy, flash = false) {
    const cols = flash ? ['#ffffff', '#ffffff', '#ffe8e0', '#ffffff'] : [KR.o, KR.B, KR.C, KR.D];
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < NSEG; i++) {
        let r = tentR(i, r0, r1), ox = 0, oy = 0;
        if (pass === 0) r += 1;
        else if (pass === 2) { r = Math.max(1, r - 1); oy = -1; }
        else if (pass === 3) { if (r < 3) continue; oy = -Math.round(r * 0.5); ox = -1; r = Math.max(1, Math.round(r * 0.35)); }
        ctx.drawImage(disc(r, cols[pass]), Math.round(pts[i].x - cx) - r + ox, Math.round(pts[i].y - cy) - r + oy);
      }
    }
    if (flash) return;
    for (let i = 3; i < NSEG - 1; i += 2) {
      const a = pts[i - 1], b = pts[i + 1], r = tentR(i, r0, r1);
      if (r < 3) continue;
      let nx = -(b.y - a.y), ny = b.x - a.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (ny < 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
      const X = Math.round(pts[i].x - cx + nx * (r - 2)), Y = Math.round(pts[i].y - cy + ny * (r - 2));
      ctx.fillStyle = KR.f; ctx.fillRect(X - 1, Y - 1, 3, 2); ctx.fillStyle = KR.F; ctx.fillRect(X, Y - 1, 1, 1);
    }
  }
  const splash = (L, x, y, n = 14) => L.particles.burst(x, y, n, { color: ['#ffffff', SEA.foam, SEA.crest], speed: 3.2, angle: -Math.PI / 2, spread: 1.3, g: 0.2, life: 32, size: 2 });
  const splinters = (L, x, y, n = 8) => { for (let i = 0; i < n; i++) L.particles.add({ type: 'debris', x: x + J.rr(-10, 10), y, vx: J.rr(-2, 2), vy: J.rr(-4, -1.5), g: 0.25, life: 50, color: WOOD.X, color2: WOOD.w }); };

  // draws one slice of the boss in another layer; outlives the boss so the ship stays drawn
  class KrakLayer extends J.Ent {
    constructor(level, boss, layer, fn) { super(level, 0, 0, 1, 1); this.boss = boss; this.layer = layer; this.fn = fn; this.alwaysAwake = true; this.awake = true; this.kind = 'kraklayer'; }
    draw(ctx, cx, cy) { this.boss[this.fn](ctx, cx, cy); }
  }
  // a stuck tentacle you can run up: a platform whose top follows the tentacle under Jamie
  class KrakLimb extends J.Ent {
    constructor(level, boss, tent) { super(level, 0, 0, 1, 6); this.boss = boss; this.tent = tent; this.platform = true; this.dy = 4; this.kind = 'kraklimb'; this.alwaysAwake = true; this.awake = true; this.place(); }
    place() {
      const t = this.tent, a = t.xr + t.d * t.Ls * 0.04, b = t.xr + t.d * t.Ls * 0.8;
      this.x = Math.min(a, b); this.w = Math.abs(b - a);
      this.y = this.boss.lieTop(t, J.clamp(this.p.cx, this.x, this.x + this.w));
    }
    update() {
      this.t++;
      const p = this.p, on = p.onGround && p.ground === this;
      this.place();
      if (on && p.cx >= this.x && p.cx <= this.x + this.w && p.vy >= 0) p.y = this.y - p.h; // hug the slope on the way down
    }
  }
  // The ship's own cannons: stomp the plunger, and a moment later the cannon fires straight up
  // over the rail. It only connects with Krakenbeard while he rears up over it to lunge.
  const CANNON_X = [152, 272, 392];
  class KrakCannon extends J.Ent {
    constructor(level, boss, x, side) {
      super(level, x + side * 22 - 7, boss.deckY - 14, 14, 14);
      this.boss = boss; this.mx = x; this.side = side; this.platform = true; this.dy = 2; this.enemy = true; this.harmful = false;
      this.kind = 'krakcannon'; this.alwaysAwake = true; this.awake = true;
      this.fuse = 0; this.cool = 0; this.recoil = 0; this.shot = null; this.wasOn = false; this.pressed = 0; this.sinking = false;
    }
    update() {
      this.t++;
      const L = this.level, p = this.p, b = this.boss, D = b.deckY;
      if (this.sinking) { this.y += 0.8; this.pressed = 0; if (this.y > D + 40) this.dead = true; return; }
      const on = p.onGround && p.ground === this;
      if (on && !this.wasOn) this.press();
      this.wasOn = on;
      if (this.pressed > 0) this.pressed--;
      this.y = D - (this.pressed > 0 ? 9 : 14);
      if (this.cool > 0) this.cool--;
      if (this.recoil > 0) this.recoil--;
      if (this.fuse > 0) {
        if (this.t % 2 === 0) L.particles.add({ x: this.mx - this.side * 5, y: D - 16, vx: J.rr(-0.6, 0.6), vy: -1, life: 10, color: J.pick(['#ffffff', '#ffd24a', '#ff8a2a']), size: 1, fade: true, glow: true });
        if (--this.fuse === 0) this.fire();
      }
      if (this.shot) {
        const s = this.shot; s.t++;
        s.y = J.lerp(D - 28, s.ty, s.t / 10);
        if (s.t >= 10) { this.shot = null; b.cannonHit(this); }
      }
    }
    press() {
      const b = this.boss;
      if (this.fuse > 0 || this.cool > 0 || this.sinking || b.mode === 'dead' || b.gone) { sfx('bump'); return false; }
      this.fuse = 12; this.pressed = 40; sfx('tick'); sfx('click');
      return true;
    }
    fire() {
      const L = this.level, b = this.boss;
      this.cool = 50; this.recoil = 10; sfx('cannon'); L.shake(3, 8);
      L.particles.burst(this.mx, b.deckY - 30, 10, { color: ['#ffffff', '#d8d8e8', '#9a9ab0'], speed: 1.6, angle: -Math.PI / 2, spread: 1.4, life: 40, size: 3, fade: true, drag: 0.94, g: -0.02 });
      L.particles.burst(this.mx, b.deckY - 30, 8, { color: ['#ffffff', '#ffd24a', '#ff8a2a'], speed: 2.4, angle: -Math.PI / 2, spread: 1, life: 12, size: 2, fade: true, glow: true });
      this.shot = { t: 0, y: b.deckY - 28, ty: b.reared() ? b.hy - 50 : L.cam.y - 20 };
    }
    hit(kind) { if (kind === 'stomp' || kind === 'bump') return 'pass'; return this.press() ? 'hit' : 'pass'; }
    draw(ctx, cx, cy) {
      const b = this.boss, D = b.deckY, X = Math.round(this.mx - cx), Y = Math.round(D - cy), rc = this.recoil > 6 ? 2 : this.recoil > 0 ? 1 : 0;
      // carriage and wheels
      ctx.fillStyle = WOOD.o; ctx.fillRect(X - 12, Y - 9, 24, 8); ctx.fillStyle = WOOD.x; ctx.fillRect(X - 11, Y - 8, 22, 6); ctx.fillStyle = WOOD.X; ctx.fillRect(X - 11, Y - 8, 22, 1);
      for (const wx of [-8, 8]) { ctx.fillStyle = WOOD.o; J.pxDisc(ctx, X + wx, Y - 3, 4); ctx.fillStyle = WOOD.w; J.pxDisc(ctx, X + wx, Y - 3, 3); ctx.fillStyle = WOOD.X; ctx.fillRect(X + wx, Y - 3, 1, 1); }
      // barrel, aimed up over the rail
      const by = Y - 9 + rc;
      ctx.fillStyle = KR.o; ctx.fillRect(X - 6, by - 18, 12, 19); ctx.fillStyle = '#2c3052'; ctx.fillRect(X - 5, by - 17, 10, 17);
      ctx.fillStyle = '#4c548a'; ctx.fillRect(X - 4, by - 17, 2, 17); ctx.fillStyle = '#161828'; ctx.fillRect(X + 3, by - 17, 1, 17);
      ctx.fillStyle = KR.o; ctx.fillRect(X - 7, by - 21, 14, 4); ctx.fillStyle = '#4c548a'; ctx.fillRect(X - 6, by - 20, 12, 2); ctx.fillStyle = '#161828'; ctx.fillRect(X - 4, by - 20, 8, 1);
      ctx.fillStyle = WOOD.Y; ctx.fillRect(X - 6, by - 8, 12, 2);
      // touch-hole: glows when loaded, flickers fast while he rears up
      const ready = this.cool === 0 && this.fuse === 0 && !this.sinking;
      if (ready && ((this.t >> (b.reared() ? 1 : 3)) & 1)) { ctx.fillStyle = '#ffd24a'; ctx.fillRect(X - this.side * 4 - 1, by - 12, 2, 2); }
      // plunger box, its wire, and the handle Jamie stomps
      const px = Math.round(this.x + this.w / 2 - cx), hy = Math.round(this.y - cy);
      ctx.fillStyle = KR.o; line(ctx, X + this.side * 6, by - 4, px, Y - 3);
      ctx.fillStyle = KR.o; ctx.fillRect(px - 7, Y - 8, 14, 8); ctx.fillStyle = '#8e1430'; ctx.fillRect(px - 6, Y - 7, 12, 6); ctx.fillStyle = '#ff4a52'; ctx.fillRect(px - 6, Y - 7, 12, 1);
      ctx.fillStyle = '#ffd24a'; ctx.fillRect(px - 2, Y - 5, 4, 2);
      ctx.fillStyle = KR.o; ctx.fillRect(px - 1, hy, 3, Y - 8 - hy); ctx.fillRect(px - 7, hy - 1, 14, 3); ctx.fillStyle = '#b2c0ea'; ctx.fillRect(px - 6, hy, 12, 1);
      if (this.shot) A.draw(ctx, 'krak_ball', X, Math.round(this.shot.y - cy) + 7);
    }
  }
  class KrakPlank extends J.Ent {
    constructor(level, boss, x, i) { super(level, x, boss.deckY + 3, 36, 6); this.boss = boss; this.i = i; this.platform = true; this.dy = 2; this.kind = 'krakplank'; this.alwaysAwake = true; this.awake = true; }
    update() { this.t++; this.y = this.boss.deckY + 3 + Math.round(Math.sin(this.t * 0.05 + this.i * 2.1) * 2); }
    draw(ctx, cx, cy) {
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy);
      ctx.fillStyle = WOOD.o; ctx.fillRect(X - 1, Y - 1, this.w + 2, 8);
      ctx.fillStyle = WOOD.x; ctx.fillRect(X, Y, this.w, 6);
      ctx.fillStyle = WOOD.X; ctx.fillRect(X, Y, this.w, 1);
      ctx.fillStyle = WOOD.w; ctx.fillRect(X, Y + 5, this.w, 1); ctx.fillRect(X + 11, Y + 1, 1, 4); ctx.fillRect(X + 25, Y + 1, 1, 4);
      ctx.fillStyle = WOOD.d; ctx.fillRect(X + 3, Y + 2, 1, 1); ctx.fillRect(X + this.w - 4, Y + 2, 1, 1);
      ctx.fillStyle = SEA.foam; const f = (this.t >> 3) & 1; ctx.fillRect(X - 3 + f, Y + 6, 4, 1); ctx.fillRect(X + this.w - 1 - f, Y + 6, 4, 1);
    }
  }
  // anchor: thrown in an arc at the reticle, bites into the deck, then is dragged back along it
  class KrakAnchor extends J.Ent {
    constructor(level, boss, x, y, tx) { super(level, x - 10, y - 26, 20, 26); this.boss = boss; this.sx = x; this.sy = y; this.tx = tx; this.st = 'fly'; this.kind = 'krakanchor'; this.alwaysAwake = true; this.awake = true; this.dir = 1; this.st0 = 0; }
    update() {
      this.t++;
      const L = this.level, b = this.boss, D = b.deckY, p = this.p;
      if (this.st === 'fly') {
        const k = Math.min(1, this.t / 34);
        this.x = J.lerp(this.sx, this.tx, k) - 10; this.y = J.lerp(this.sy, D, k) - Math.sin(k * Math.PI) * 70 - 26;
        if (k >= 1) {
          this.y = D - 26; this.st0 = this.t;
          if (b.inHole(this.cx)) { splash(L, this.cx, D + 6, 18); sfx('splash'); this.st = 'lift'; return; }
          this.st = 'stuck'; this.hitT = 4; sfx('thud'); sfx('clank'); L.shake(5, 14); splinters(L, this.cx, D, 8);
          L.particles.burst(this.cx, D - 2, 10, { color: ['#ffffff', '#c8c0e0', '#7886ba'], speed: 2.4, angle: -Math.PI / 2, spread: 2.2, life: 20, size: 1 });
        }
        return;
      }
      if (this.st === 'stuck') {
        if (this.hitT > 0) { this.hitT--; if (alive(p) && J.overlap(this, p)) hurtP(L, this); }
        if (this.t - this.st0 > 40) {
          // reeled in along the deck, toward wherever Jamie dodged to: jump it
          this.dir = J.sign(p.cx - this.cx) || 1; this.dragged = 0; this.st = 'drag'; sfx('chain'); sfx('clank');
        }
        return;
      }
      if (this.st === 'drag') {
        this.x += this.dir * 2.6; this.dragged += 2.6;
        if (this.t % 3 === 0) L.particles.burst(this.cx - this.dir * 8, D - 1, 2, { color: ['#ffffff', '#ffd24a', '#ff8a2a'], speed: 2, angle: -Math.PI / 2 - this.dir * 0.8, spread: 0.8, g: 0.15, life: 14, size: 1 });
        if (this.t % 9 === 0) sfx('clank');
        if (alive(p) && J.overlap(this, p)) hurtP(L, this);
        if (b.inHole(this.cx)) { splash(L, this.cx, D + 6, 14); sfx('splash'); this.st = 'lift'; }
        else if (this.dragged > 170 || this.x < 4 || this.x + this.w > b.W - 4) this.st = 'lift';
        return;
      }
      // lift: reeled back up and away
      this.y -= 4; this.x += (b.hx - this.cx) * 0.04;
      if (this.y < -80) this.dead = true;
    }
    draw(ctx, cx, cy) {
      const b = this.boss, hx = b.armX !== undefined ? b.armX : b.hx;
      // chain back to the kraken
      const x0 = hx, y0 = 120, x1 = this.cx, y1 = this.y + 3, n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5));
      for (let i = 0; i <= n; i++) {
        const k = i / n, sag = Math.sin(k * Math.PI) * (this.st === 'drag' ? 4 : 14);
        const X = Math.round(J.lerp(x0, x1, k) - cx), Y = Math.round(J.lerp(y0, y1, k) + sag - cy);
        ctx.fillStyle = KR.o; ctx.fillRect(X - 1, Y - 1, 4, 3); ctx.fillStyle = i % 2 ? '#7886ba' : '#b2c0ea'; ctx.fillRect(X, Y, 2, 1);
      }
      A.draw(ctx, 'krak_anchor', Math.round(this.cx - cx), Math.round(this.y + this.h + 4 - cy), { flip: this.dir < 0 });
    }
  }
  // barrel bomb: lands, rolls at Jamie with a lit fuse. Stomp it to kick it away - into a stuck
  // tentacle for a free tentacle hit.
  class KrakBarrel extends J.Ent {
    constructor(level, boss, x, y, tx) { super(level, x - 8, y - 16, 16, 16); this.boss = boss; this.sx = x; this.sy = y; this.tx = tx; this.st = 'fly'; this.enemy = true; this.kind = 'krakbarrel'; this.alwaysAwake = true; this.awake = true; this.fuse = 0; this.roll = 0; }
    update() {
      this.t++;
      const L = this.level, b = this.boss, D = b.deckY, p = this.p;
      if (this.st === 'fly') {
        const k = Math.min(1, this.t / 32);
        this.x = J.lerp(this.sx, this.tx, k) - 8; this.y = J.lerp(this.sy, D, k) - Math.sin(k * Math.PI) * 60 - 16;
        if (k >= 1) { this.st = 'roll'; this.y = D - 16; this.fuse = b.phase === 3 ? 150 : 170; sfx('thud'); L.dust(this.cx, D, 4); }
        return;
      }
      if (this.st === 'sink') { this.y += 0.6; if (this.t % 6 === 0) L.particles.add({ x: this.cx + J.rr(-4, 4), y: D + 6, vy: -0.6, life: 20, color: SEA.foam, size: 1, fade: true }); if (this.t > 40) this.dead = true; return; }
      this.fuse--;
      if (this.st === 'roll') this.vx = J.approach(this.vx, J.sign(p.cx - this.cx) * (b.phase === 3 ? 0.9 : 0.7), 0.03);
      this.x += this.vx; this.roll += this.vx;
      if (this.t % 4 === 0) L.particles.add({ x: this.cx + 3, y: this.y - 4, vx: J.rr(-0.4, 0.4), vy: -0.8, life: 12, color: J.pick(['#ffffff', '#ffd24a', '#ff8a2a']), size: 1, fade: true, glow: true });
      if (this.t % 20 === 0) sfx('tick');
      if (this.st === 'kicked') for (const t of b.tents) if (t.st === 'stuck' && b.onLimb(t, this.cx, 4)) { this.explode(); return; }
      if (this.x < 2 || this.x + this.w > b.W - 2) { if (this.st === 'kicked') { this.explode(); return; } this.x = J.clamp(this.x, 2, b.W - 2 - this.w); this.vx = 0; }
      if (b.inHole(this.cx)) { this.st = 'sink'; this.t = 0; splash(L, this.cx, D + 6, 12); sfx('splash'); return; }
      if (alive(p)) {
        if (stompOn(L, this, 8)) { this.st = 'kicked'; this.vx = (J.sign(this.cx - p.cx) || p.facing || 1) * 4.2; this.fuse = Math.max(this.fuse, 80); p.vy = -5.5; sfx('stomp'); L.popText(this.cx, this.y - 6, 'KICK!', '#ffd24a'); return; }
        if (this.st !== 'kicked' && J.overlap(this, p)) { this.explode(); return; }
      }
      if (this.fuse <= 0) this.explode();
    }
    explode() {
      const L = this.level, b = this.boss, p = this.p;
      this.dead = true; sfx('boom'); L.shake(5, 16);
      boom(L, this.cx, this.cy, 1, true);
      if (alive(p) && J.overlap(box(this.cx - 28, this.cy - 30, 56, 52), p)) hurtP(L, this);
      for (const t of b.tents) if (t.st === 'stuck' && b.onLimb(t, this.cx, 22)) b.flinch(t);
    }
    hit(kind) { if (kind === 'stomp' || kind === 'bump' || this.st === 'fly' || this.st === 'sink') return 'pass'; this.explode(); return 'hit'; }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy);
      const blink = this.st !== 'fly' && this.fuse < 50 && this.fuse % 8 < 4;
      A.draw(ctx, (Math.floor(Math.abs(this.roll) / 6) & 1) ? 'krak_barrel2' : 'krak_barrel1', X, Y, blink ? { sil: '#ffffff' } : {});
      if (this.st !== 'sink') { ctx.fillStyle = WOOD.o; ctx.fillRect(X + 1, Y - 19, 2, 4); ctx.fillStyle = (this.t >> 2) & 1 ? '#ffd24a' : '#ffffff'; ctx.fillRect(X + 2, Y - 21, 2, 2); }
    }
  }
  // cannonball: a marker on the deck first, then the ball drops onto it
  class KrakBall extends J.Ent {
    constructor(level, boss, x, T, loud) { super(level, x - 6, -60, 12, 12); this.boss = boss; this.tx = x; this.T = T; this.loud = loud; this.layer = 'front'; this.kind = 'krakball'; this.alwaysAwake = true; this.awake = true; }
    update() {
      this.t++;
      const L = this.level, b = this.boss, D = b.deckY, p = this.p, t0 = this.T - 28;
      if (this.t === t0 - 14) { b.fire(this.tx); if (this.loud) sfx('cannon'); }
      if (this.t === t0) sfx('whoosh');
      if (this.t >= t0) this.y = J.lerp(L.cam.y - 30, D - 12, (this.t - t0) / 28);
      if (this.t >= this.T) {
        this.dead = true;
        if (b.inHole(this.tx)) { splash(L, this.tx, D + 6, 18); sfx('splash'); return; }
        sfx('boom'); L.shake(4, 10); boom(L, this.tx, D - 6, 1, false); splinters(L, this.tx, D, 4);
        if (alive(p) && Math.abs(p.cx - this.tx) < 18 && p.y + p.h > D - 30) hurtP(L, { x: this.tx - 1, w: 2 });
      }
    }
    draw(ctx, cx, cy) {
      const D = this.boss.deckY, X = Math.round(this.tx - cx), Y = Math.round(D - cy), k = Math.min(1, this.t / this.T);
      // shadow grows, target ring closes in and blinks faster
      ctx.globalAlpha = 0.25 + 0.4 * k; ctx.fillStyle = '#140c1c'; ellFill(ctx, X, Y - 1, Math.round(4 + 9 * k), 2); ctx.globalAlpha = 1;
      const per = k > 0.7 ? 4 : 10;
      if (this.t % per < per / 2 + 1) {
        ctx.fillStyle = '#ff4a52'; const r = Math.round(20 - 8 * k);
        ellRing(ctx, X, Y - 2, r, Math.max(3, Math.round(r * 0.35)));
        ctx.fillRect(X - 5, Y - 3, 11, 1); ctx.fillRect(X, Y - 7, 1, 9);
      }
      if (this.t >= this.T - 28) A.draw(ctx, 'krak_ball', Math.round(this.cx - cx), Math.round(this.y + this.h - cy));
    }
  }

  class Kraken extends J.Boss {
    constructor(level, x, y) {
      super(level, x, y, 92, 80);
      this.name = 'CAPTAIN KRAKENBEARD'; this.sub = 'TERROR OF THE SEVEN SEAS';
      this.hp = this.maxHp = 6; this.hurtColor = '#ff8656';
      this.deckY = y + 16; this.phase = 1; this.seq = 0;
      this.hx = x + 8; this.hy = this.deckY + 140; this.front = false; this.gone = false;
      this.tents = []; this.arm = null; this.cannons = null; this.ink = null; this.inkShot = null;
      this.storm = 0; this.bolt = 0; this.boltX = 0; this.nextBolt = 200; this.face = 'krak_head'; this.ouch = 0; this.dizzy = false;
      this.hatHop = 0; this.hatFly = null; this.broken = false; this.shadow = null; this.reticle = null; this.hitT = 0;
      this.inkLobes = Array.from({ length: 9 }, () => ({ dx: 0, dy: 0, r: 0 }));
      this.ckY = this.deckY; this.resume = bossResume(level, 'kraken'); this.atkCount = 0; this.missedLunge = 0; this.cannonsE = [];
    }
    fall() {}
    setup() {
      const L = this.level;
      this.W = L.room.pxW; this.mid = this.W / 2; this.hx = this.mid;
      this.layers = [new KrakLayer(L, this, 'back', 'drawBack'), new KrakLayer(L, this, undefined, 'drawFront'), new KrakLayer(L, this, 'front', 'drawTop')];
      for (const e of this.layers) L.add(e);
      // doors go after the scenery so they stay visible on the stern
      const ents = L.room.entities;
      for (const d of ents.filter((e) => e.kind === 'door')) { ents.splice(ents.indexOf(d), 1); ents.push(d); }
      this.buildShip();
      this.cannonsE = CANNON_X.map((x, i) => L.add(new KrakCannon(L, this, x, i === 2 ? -1 : 1)));
      this.ready = true;
      const r = this.resume;
      if (r && r.phase >= 2) {
        // retry from a phase checkpoint: the deck is already split (and the storm already up)
        this.breakDeck(true); this.phase = r.phase; this.hp = this.maxHp - (r.phase - 1) * 2;
        if (r.phase === 3) this.storm = 1;
      }
      if (r && r.done) { this.gone = true; this.storm = 0; this.spawnGoal(); this.dead = true; }
    }
    reared() { return this.mode === 'lungeTell' || (this.mode === 'lunge' && this.mt < 4); }
    startIntro() { super.startIntro(); if (!this.resume) bossCheckpoint(this, 'kraken', 1); }
    backY() { return this.deckY - 14 + Math.sin(this.t * 0.04) * 3; }
    restY() { return this.deckY + 50; }
    inHole(x) { return this.broken && x > HOLE0 + 1 && x < HOLE1 - 1; }
    hatRect() { const ay = this.hy - 80 + Math.round(this.hatHop); return box(this.hx - 44, ay - 34, 88, 34); }
    headBox() { return box(this.hx - 46, this.hy - 92, 92, 92); }
    syncBox() { const r = this.front ? this.headBox() : box(this.hx - 46, this.hy - 92, 92, 60); this.x = r.x; this.y = r.y; this.w = r.w; this.h = r.h; }
    // ---------- tentacle geometry ----------
    lieY(t, s) {
      const r = J.lerp(10, 3, s), D = this.deckY;
      let y = D - r;
      if (s < 0.35) { const u = s / 0.35; y = J.lerp(172, D - r, u * u * (3 - 2 * u)) - Math.sin(u * Math.PI) * 26; }
      if (s > 0.86) y -= (s - 0.86) / 0.14 * 7;
      return y;
    }
    lieTop(t, x) { const s = J.clamp((x - t.xr) / (t.d * t.Ls), 0, 1); return this.lieY(t, s) - J.lerp(10, 3, s); }
    onLimb(t, x, pad) { const a = t.xr + t.d * t.Ls * 0.3, b = t.xr + t.d * (t.Ls + 6); return x > Math.min(a, b) - pad && x < Math.max(a, b) + pad; }
    lieSpine(t, out) {
      const wob = t.st === 'hit' ? 3 * Math.max(0, 1 - t.t / 26) : 0.7;
      for (let i = 0; i < NSEG; i++) { const s = i / (NSEG - 1); out[i].x = t.xr + t.d * t.Ls * s; out[i].y = this.lieY(t, s) + (s > 0.4 ? Math.sin(this.t * 0.25 + s * 9) * wob * s : 0); }
      return out;
    }
    rearSpine(t, out, k) {
      const D = this.deckY, xr = t.xr, d = t.d, w = Math.sin(this.t * 0.09 + t.wig);
      const top = J.lerp(D + 40, 34, k);
      return bez(out, xr, J.lerp(D + 40, 174, k), xr - d * 18 + w * 4, J.lerp(D + 30, 110, k), xr + d * 30 + w * 7, top - 22, xr + d * 64 + w * 5, top + 14);
    }
    slamSpine(t) {
      if (t.st === 'rise') return this.rearSpine(t, SPA, J.ease.outQuad(Math.min(1, t.t / 20)));
      if (t.st === 'sink') return this.rearSpine(t, SPA, 1 - J.ease.inQuad(Math.min(1, t.t / 18)));
      const lie = this.lieSpine(t, SPB);
      if (t.st === 'fall') return mixSp(SPA, this.rearSpine(t, SPA, 1), lie, J.ease.inQuad(Math.min(1, t.t / 8)));
      if (t.st === 'retract') return mixSp(SPA, lie, this.rearSpine(t, SPA, 1), J.ease.inOutSine(Math.min(1, t.t / 16)));
      return lie;
    }
    sweepSpine(t) {
      const D = this.deckY, d = t.d;
      if (t.st === 'rise') {
        const k = J.ease.outQuad(Math.min(1, t.t / 18)), x0 = t.x0, w = Math.sin(this.t * 0.3) * 4;
        return bez(SPA, x0, D + 40, x0, J.lerp(D + 30, 120, k), x0 - d * 34 + w, J.lerp(D + 20, 40, k), x0 - d * 6 + w, J.lerp(D + 30, 70, k));
      }
      return bez(SPA, t.x - d * 150, 172, t.x - d * 96, 132, t.x - d * 70, D - 8, t.x + d * 48, D - 8);
    }
    addSlam(px, delay, o = {}) {
      const W = this.W, Ls = 150;
      let d = Math.random() < 0.5 ? 1 : -1;
      const ok = (dd) => { const xr = px - dd * Ls * 0.72; return xr > 30 && xr < W - 30 && xr + dd * Ls > 20 && xr + dd * Ls < W - 20; };
      if (!ok(d)) d = -d;
      let xr = J.clamp(px - d * Ls * 0.72, 30, W - 30);
      if (xr + d * Ls > W - 20) xr = W - 20 - Ls; else if (xr + d * Ls < 20) xr = 20 + Ls;
      const t = Object.assign({ type: 'slam', st: 'rise', t: -delay, xr, d, Ls, front: false, tell: [0, 56, 48, 42][this.phase], stuckT: [0, 140, 125, 110][this.phase], wig: Math.random() * 6 }, o);
      this.tents.push(t); return t;
    }
    addSweep(fromLeft, delay) {
      // it rears at the edge of the screen it will come from, then whips across the whole deck
      const c = this.level.cam.x, x0 = J.clamp(fromLeft ? c + 34 : c + J.view.w - 34, 40, this.W - 40);
      this.tents.push({ type: 'sweep', st: 'rise', t: -delay, d: fromLeft ? 1 : -1, x0, x: fromLeft ? Math.min(-70, x0 - 160) : Math.max(this.W + 70, x0 + 160), front: false, tell: [0, 48, 42, 38][this.phase] });
    }
    tickTents() {
      const L = this.level, p = this.p, D = this.deckY;
      for (const t of this.tents) {
        t.t++;
        if (t.t < 0) continue;
        if (t.type === 'sweep') {
          if (t.st === 'rise') { if (t.t === 1) { sfx('whoosh'); sfx('growl'); } if (t.t % 10 === 0) sfx('swish'); if (t.t >= t.tell) { t.st = 'go'; t.t = 0; t.front = true; sfx('swish'); } continue; }
          t.x += t.d * 6;
          if (t.t % 2 === 0) L.particles.add({ x: t.x + t.d * 50, y: D - J.rr(2, 16), vx: t.d * 2, life: 10, color: '#ffffff', size: 1, fade: true });
          if (t.t % 8 === 0) L.dust(t.x, D, 2, t.d);
          if (alive(p) && J.overlap(box(t.x - 48, D - 15, 96, 15), p)) hurtP(L, { x: t.x - t.d * 30, w: 2 });
          if ((t.d > 0 && t.x > this.W + 120) || (t.d < 0 && t.x < -120)) t.st = 'gone';
          continue;
        }
        switch (t.st) {
          case 'rise':
            if (t.t === 1) sfx('swish');
            if (t.t >= t.tell) { t.st = 'fall'; t.t = 0; t.front = true; sfx('whoosh'); }
            break;
          case 'fall':
            if (t.t >= 8) {
              t.st = 'stuck'; t.t = 0; t.hitT = 4;
              sfx('thud'); sfx('break'); L.shake(6, 18); L.hitstop(3);
              const x0 = Math.min(t.xr, t.xr + t.d * t.Ls), x1 = Math.max(t.xr, t.xr + t.d * t.Ls);
              for (let x = x0 + 20; x < x1; x += 26) { if (this.inHole(x)) splash(L, x, D + 6, 5); else L.dust(x, D, 2); }
              splinters(L, t.xr + t.d * t.Ls * 0.6, D, 6);
              t.limb = L.add(new KrakLimb(L, this, t));
            }
            break;
          case 'stuck': {
            if (t.hitT > 0) {
              t.hitT--;
              const x0 = Math.min(t.xr, t.xr + t.d * t.Ls), x1 = Math.max(t.xr, t.xr + t.d * t.Ls);
              if (alive(p) && J.overlap(box(x0, D - 48, x1 - x0, 48), p)) hurtP(L, { x: p.cx - 1 - J.sign(t.d) * 4, w: 2 });
            }
            if (t.t % 50 === 25) sfx('squeak');
            if (t.t > t.stuckT) this.retract(t);
            break;
          }
          case 'hit': if (t.t > 26) this.retract(t); break;
          case 'retract': if (t.t >= 16) { t.st = 'sink'; t.t = 0; t.front = false; } break;
          case 'sink': if (t.t >= 18) t.st = 'gone'; break;
          default: break;
        }
      }
      this.tents = this.tents.filter((t) => t.st !== 'gone');
    }
    retract(t) { t.st = 'retract'; t.t = 0; if (t.limb) { t.limb.dead = true; t.limb = null; } sfx('swish'); }
    // a barrel blast makes a stuck tentacle let go of the deck (no damage: it just clears the way)
    flinch(t) {
      if (!t || t.st !== 'stuck' || this.mode === 'dead') return false;
      t.st = 'hit'; t.t = 0; this.ouch = 24;
      if (t.limb) { t.limb.dead = true; t.limb = null; }
      sfx('squeak');
      this.level.particles.burst(t.xr + t.d * t.Ls * 0.9, this.deckY - 8, 10, { color: ['#ffffff', KR.F, KR.D], speed: 2.5, life: 20, size: 2, fade: true });
      return true;
    }
    fire(x) {
      // the nearer cannon flashes
      if (!this.cannons) return;
      const c = this.cannons.find((cc) => Math.abs(cc.x - x) === Math.min(...this.cannons.map((q) => Math.abs(q.x - x)))) || this.cannons[0];
      c.flash = 6;
      this.level.particles.burst(c.x, c.y - 18, 6, { color: ['#ffffff', '#d8d8e8', '#9a9ab0'], speed: 1.4, angle: -Math.PI / 2, spread: 1, life: 40, size: 3, fade: true, drag: 0.95, g: -0.02 });
    }
    volley(off) {
      const L = this.level, p = this.p, step = 64;
      const base = this.volleyX = off ? this.volleyX + step / 2 : p.cx;
      for (let k = -4; k <= 4; k++) {
        const x = base + k * step;
        if (x < 20 || x > this.W - 20) continue;
        L.add(new KrakBall(L, this, x, 62 + Math.abs(k) * 5, k % 2 === 0));
      }
    }
    // ---------- flow ----------
    update() {
      if (!this.ready) { this.setup(); if (this.dead) return; }
      super.update();
      if (this.dead) return;
      const L = this.level, p = this.p;
      if (this.mode !== 'wait') this.tickTents();
      if (this.ouch > 0) this.ouch--;
      if (this.hatHop < 0 || this.hatV) { this.hatV = (this.hatV || 0) + 0.5; this.hatHop = Math.min(0, this.hatHop + this.hatV); if (this.hatHop >= 0) this.hatV = 0; }
      if (this.bolt > 0) this.bolt--;
      if (this.storm > 0 && this.mode !== 'dead') {
        if (--this.nextBolt <= 0) { this.nextBolt = 220 + Math.floor(Math.random() * 200); this.strike(); }
        const cx = L.cam.x, cy = L.cam.y;
        for (let i = 0; i < 2; i++) if (Math.random() < this.storm) L.particles.add({ x: cx + Math.random() * (J.view.w + 60), y: cy - 4, vx: -1.4, vy: 6, life: 42, color: Math.random() < 0.5 ? '#8ab0d0' : '#c8e0f0', size: 1 });
      }
      if (this.ink) { this.ink.t++; if (this.ink.t > this.ink.life) this.ink = null; }
      if (this.inkShot) {
        const s = this.inkShot; s.t++;
        if (s.t >= 16) { this.inkShot = null; this.splat(s.sx, s.sy); }
      }
      if (this.cannons) for (const c of this.cannons) { c.k = Math.min(1, c.k + 0.05); if (c.flash > 0) c.flash--; }
      // the sea is not a pit: a dunk costs a heart and throws Jamie back onto the deck
      if (this.broken && alive(p) && p.cx > HOLE0 + 1 && p.cx < HOLE1 - 1 && p.y + p.h > this.deckY + 12) {
        splash(L, p.cx, this.deckY + 6, 20); sfx('splash');
        hurtP(L, { x: p.cx - 1, w: 2 });
        const side = p.cx < (HOLE0 + HOLE1) / 2 ? -1 : 1;
        p.y = this.deckY + 8 - p.h; p.vy = -8; p.vx = side * 3; p.onGround = false;
      }
      this.syncBox();
    }
    strike() { this.bolt = 10; this.boltX = this.level.cam.x + J.rr(40, J.view.w - 40); this.boltSeed = Math.floor(Math.random() * 1000); sfx('thunder'); }
    splat(sx, sy) {
      this.ink = { sx, sy, t: 0, life: 170 };
      for (const l of this.inkLobes) { const a = Math.random() * Math.PI * 2, d = Math.random() * 40; l.dx = Math.cos(a) * d * 1.3; l.dy = Math.sin(a) * d * 0.8; l.r = Math.round(J.rr(16, 30)); }
      this.inkLobes[0].dx = 0; this.inkLobes[0].dy = 0; this.inkLobes[0].r = 38;
      sfx('splash'); this.level.shake(2, 8);
    }
    pickFace() {
      if (this.mode === 'dead') return 'krak_head_ko';
      if (this.mode === 'hurt' || this.ouch > 0) return 'krak_head_hurt';
      if (this.roar > 0) return 'krak_head_roar';
      return 'krak_head';
    }
    act() {
      const L = this.level, p = this.p, D = this.deckY;
      if (this.roar > 0) this.roar--;
      if (!this.front && this.mode !== 'lungeTell') this.dir = p.cx < this.hx ? -1 : 1;
      switch (this.mode) {
        case 'intro': {
          // a retry gets the short version: no name card, no roar; he is up 32 frames after the
          // respawn and the first attack comes ~30 frames later
          const quick = this.retry, k = Math.min(1, this.mt / (quick ? 30 : 100));
          this.hy = J.lerp(D + 140, this.backY(), J.ease.outBack(k));
          if (this.mt === 1) sfx('splash');
          if (this.mt % 5 === 0 && this.mt < (quick ? 30 : 110)) splash(L, this.hx + J.rr(-50, 50), 168, 4);
          if (this.mt === 70 && !quick) { sfx('roar'); L.shake(5, 40); this.roar = 40; }
          if (!quick && this.mt === 130) sfx('laugh');
          if (this.mt > (quick ? 32 : 160)) { this.setMode('idle'); if (quick) this.mt = [0, 50, 40, 32][this.phase] - 30; }
          break;
        }
        case 'idle':
          this.hx = J.approach(this.hx, J.clamp(p.cx, 150, this.W - 150), 0.7);
          this.hy = J.approach(this.hy, this.backY(), 1.5);
          if (this.mt > [0, 50, 40, 32][this.phase]) {
            // every attack is followed by a lunge: the opening comes round every ~5 s
            if (this.atkCount >= 1 && !this.tents.some((t) => t.st === 'fall')) { this.atkCount = 0; this.setMode('lungeTell'); }
            else { this.atkCount++; this.nextAttack(); }
          }
          break;
        case 'slam': case 'slam2': {
          if (this.mt === 1) {
            this.addSlam(p.cx, 0); this.roar = 24; sfx('growl');
            if (this.mode === 'slam2') this.addSlam(J.clamp(p.cx < this.mid ? p.cx + 200 : p.cx - 200, 60, this.W - 60), 24);
          }
          this.hy = J.approach(this.hy, this.backY() - 6, 1);
          // done once everything has landed: the stuck tentacles stay a while as ramps
          const busy = this.tents.some((t) => t.type === 'slam' && (t.st === 'rise' || t.st === 'fall' || (t.st === 'stuck' && t.t < 30)));
          if (this.mt > 20 && !busy) this.setMode('idle');
          break;
        }
        case 'sweep': case 'sweep2': {
          if (this.mt === 1) { const fromLeft = p.cx > this.mid; this.addSweep(fromLeft, 0); if (this.mode === 'sweep2') this.addSweep(!fromLeft, 76); this.roar = 20; }
          if (this.mt > 30 && !this.tents.some((t) => t.type === 'sweep')) this.setMode('idle');
          break;
        }
        case 'anchor': {
          const T = [0, 62, 54, 48][this.phase];
          if (this.mt === 1) { this.arm = { item: 'anchor', side: p.cx < this.hx ? -1 : 1, k: 0 }; this.aimX = J.clamp(p.cx, 30, this.W - 30); sfx('growl'); }
          if (this.arm) this.arm.k = Math.min(1, this.arm.k + 0.06);
          if (this.mt < T - 14) this.aimX = J.approach(this.aimX, J.clamp(p.cx, 30, this.W - 30), 2.2);
          this.reticle = this.mt < T ? { x: this.aimX, k: this.mt / T } : null;
          if (this.mt % 16 === 8 && this.mt < T) sfx('swish');
          if (this.mt === T) {
            const [ax, ay] = this.armTip();
            this.anchorE = L.add(new KrakAnchor(L, this, ax, ay + 20, this.aimX));
            this.armX = ax; this.arm = null; sfx('whoosh'); this.roar = 16;
          }
          if (this.mt > T + 10 && (!this.anchorE || this.anchorE.dead || this.anchorE.st === 'lift')) { this.armX = undefined; this.setMode('idle'); }
          break;
        }
        case 'barrels': {
          const n = this.phase === 3 ? 4 : 3, gap = 34;
          if (this.mt === 1) { sfx('laugh'); this.arm = { item: 'barrel', side: 1, k: 0 }; }
          if (this.arm) this.arm.k = Math.min(1, this.arm.k + 0.08);
          for (let i = 0; i < n; i++) {
            if (this.mt === 6 + i * gap) { this.arm = { item: 'barrel', side: i % 2 ? -1 : 1, k: 0.3 }; }
            if (this.mt === 24 + i * gap) {
              const [ax, ay] = this.armTip();
              let tx = J.clamp(p.cx + (i % 2 ? -1 : 1) * J.rr(70, 120), 30, this.W - 30);
              if (this.inHole(tx)) tx = tx < (HOLE0 + HOLE1) / 2 ? HOLE0 - 20 : HOLE1 + 20;
              L.add(new KrakBarrel(L, this, ax, ay + 8, tx)); sfx('whoosh');
              this.arm = null;
            }
          }
          if (this.mt > 24 + n * gap + 20) this.setMode('idle');
          break;
        }
        case 'cannon': case 'cannon2': {
          const two = this.mode === 'cannon2';
          if (this.mt === 1) { this.cannons = [{ x: 84, y: 84, k: 0, flash: 0 }, { x: this.W - 84, y: 84, k: 0, flash: 0 }]; sfx('growl'); sfx('clank'); this.roar = 20; }
          if (this.mt === 24) this.volley(0);
          if (two && this.mt === 24 + 58) this.volley(1);
          if (this.mt > 24 + (two ? 58 : 0) + 110) { this.cannons = null; this.setMode('idle'); }
          break;
        }
        case 'ink': {
          // inhale (cheeks full, ink swirling in), spit a blob at the screen, then straight into the next attack
          this.roar = 4;
          if (this.mt === 1) { sfx('bubble'); }
          if (this.mt < 40 && this.mt % 3 === 0) { const a = Math.random() * Math.PI * 2; L.particles.add({ x: this.hx + Math.cos(a) * 60, y: this.hy - 40 + Math.sin(a) * 40, vx: -Math.cos(a) * 2, vy: -Math.sin(a) * 1.4, life: 28, color: J.pick(['#140c1c', '#2c3052', '#4c548a']), size: 2, fade: true }); }
          if (this.mt === 20) sfx('bubble');
          if (this.mt === 40) {
            const vw = J.view.w, sx = (p.cx - L.cam.x) < vw / 2 ? vw * 0.72 : vw * 0.28;
            this.inkShot = { x0: this.hx + this.dir * 14, y0: this.hy - 22, sx: Math.round(sx), sy: Math.round(J.view.h * 0.36), t: 0 };
            sfx('pop'); sfx('whoosh');
          }
          if (this.mt > 56) this.nextAttack();
          break;
        }
        case 'lungeTell': {
          const T = [0, 84, 74, 66][this.phase];
          if (this.mt === 1) {
            this.lx = J.clamp(p.cx, 110, this.W - 110); sfx('growl');
            if (this.missedLunge >= 2) hint(this, 'cannon', 'FIRE A CANNON AS HE REARS UP!');
          }
          if (this.mt === 14) { sfx('roar'); L.shake(4, 30); }
          this.roar = 2;
          if (this.mt < T - 26) this.lx = J.approach(this.lx, J.clamp(p.cx, 110, this.W - 110), 1.4);
          this.dir = p.cx < this.lx ? -1 : 1;
          this.hx = J.approach(this.hx, this.lx, 2.5); this.hy = J.approach(this.hy, D - 56, 2.4);
          this.shadow = { x: this.lx, k: this.mt / T };
          if (this.mt >= T) { this.setMode('lunge'); this.front = true; this.hx = this.lx; }
          break;
        }
        case 'lunge': {
          const k = Math.min(1, this.mt / 10);
          this.hy = J.lerp(D - 74, this.restY(), J.ease.inQuad(k));
          if (this.mt === 10) {
            this.shadow = null; this.hitT = 4;
            sfx('thud'); sfx('break'); sfx('splash'); L.shake(8, 30); L.hitstop(4);
            splinters(L, this.hx - 40, D, 8); splinters(L, this.hx + 40, D, 8);
            L.dust(this.hx - 50, D, 5, -1); L.dust(this.hx + 50, D, 5, 1);
            if (this.inHole(this.hx)) splash(L, this.hx, D + 6, 26);
          }
          if (this.hitT > 0) { this.hitT--; if (alive(p) && J.overlap(box(this.hx - 46, D - 74, 92, 74), p)) hurtP(L, { x: this.hx - 1, w: 2 }); }
          if (this.mt > 16) this.setMode('dazed');
          break;
        }
        case 'dazed':
          // stuck in the planks for a moment, shaking it off (harmless, and not an opening)
          this.dizzy = this.mt > 10;
          if (this.mt === 1) this.missedLunge++;
          if (this.mt === 30) sfx('bubble');
          if (this.mt > 64) this.setMode('retreat');
          break;
        case 'hurt': {
          // cannonball to the face: reels back behind the rail
          this.dizzy = false;
          const k = Math.min(1, this.mt / 50);
          this.hy = J.lerp(this.hurtY, this.backY(), J.ease.outQuad(k)) + (this.mt < 20 ? Math.sin(this.mt * 1.3) * 3 : 0);
          if (this.mt === 24) { sfx('roar'); L.shake(4, 20); }
          if (this.mt > 64) this.setMode(this.phase === 1 && this.hp <= 4 ? 'trans1' : this.phase === 2 && this.hp <= 2 ? 'trans2' : 'idle');
          break;
        }
        case 'retreat':
          this.dizzy = false;
          if (this.mt <= 18) this.hy = J.lerp(this.restY(), D - 74, J.ease.inQuad(this.mt / 18));
          if (this.mt === 18) { this.front = false; this.hy = D - 50; splash(L, this.hx, 168, 16); sfx('splash'); }
          if (this.mt > 18) this.hy = J.approach(this.hy, this.backY(), 2);
          if (this.mt > 46) { const a = this.after; this.after = null; this.setMode(a || 'idle'); }
          break;
        case 'trans1': this.doTrans1(); break;
        case 'trans2': this.doTrans2(); break;
        default: break;
      }
      this.face = this.pickFace();
    }
    nextAttack() {
      const O = { 1: ['slam', 'sweep', 'slam', 'anchor'], 2: ['slam2', 'barrels', 'cannon', 'slam2', 'anchor', 'sweep'], 3: ['ink', 'slam2', 'cannon2', 'ink', 'sweep2', 'slam2', 'barrels', 'anchor'] }[this.phase];
      this.setMode(O[this.seq++ % O.length]);
    }
    setMode(m) { if (m !== 'anchor') this.reticle = null; if (m !== 'lungeTell' && m !== 'lunge') this.shadow = null; super.setMode(m); }
    // phase 2: he smashes the middle of the deck in two
    doTrans1() {
      const L = this.level, m = this.mt, D = this.deckY, p = this.p;
      if (m === 1) {
        this.roar = 60; sfx('roar'); L.shake(5, 30);
        this.tents.push({ type: 'slam', st: 'rise', t: 0, xr: HOLE0 - 34, d: 1, Ls: 150, front: false, tell: 64, stuckT: 22, wig: 1 });
        this.tents.push({ type: 'slam', st: 'rise', t: -8, xr: HOLE1 + 34, d: -1, Ls: 150, front: false, tell: 64, stuckT: 22, wig: 3 });
      }
      if (m === 76) { sfx('break'); this.cracked = true; }
      if (m === 120) {
        this.tents.push({ type: 'slam', st: 'rise', t: 0, xr: HOLE0 - 34, d: 1, Ls: 150, front: false, tell: 36, stuckT: 18, wig: 2 });
        this.tents.push({ type: 'slam', st: 'rise', t: -4, xr: HOLE1 + 34, d: -1, Ls: 150, front: false, tell: 36, stuckT: 18, wig: 4 });
      }
      if (m === 166) this.breakDeck();
      if (m === 240) { this.phase = 2; this.seq = 0; this.atkCount = 0; bossCheckpoint(this, 'kraken', 2); this.setMode('idle'); }
      if (m > 1 && m < 240) this.hy = J.approach(this.hy, this.backY() - 12, 1);
      void p;
    }
    breakDeck(quiet = false) {
      const L = this.level, room = L.room, D = this.deckY, p = this.p;
      this.broken = true; this.cracked = false;
      for (let tx = HOLE0 / TS; tx < HOLE1 / TS; tx++) for (let ty = D / TS; ty < D / TS + 3; ty++) room.setTile(tx, ty, T.EMPTY);
      for (const c of this.cannonsE) if (this.inHole(c.mx)) { if (quiet) c.dead = true; else c.sinking = true; }
      L.add(new KrakPlank(L, this, HOLE0 + 16, 0)); L.add(new KrakPlank(L, this, HOLE1 - 52, 1));
      if (quiet) return;
      for (let i = 0; i < 30; i++) L.particles.add({ type: 'debris', x: J.rr(HOLE0, HOLE1), y: D + J.rr(-2, 6), vx: J.rr(-2.5, 2.5), vy: J.rr(-6, -2), g: 0.25, life: 60, color: J.pick([WOOD.X, WOOD.x]), color2: WOOD.w });
      for (let x = HOLE0 + 8; x < HOLE1; x += 20) splash(L, x, D + 6, 6);
      L.shake(10, 40); L.hitstop(6); sfx('break'); sfx('boom'); sfx('splash');
      // nobody gets dunked by the break itself: Jamie is thrown clear
      if (alive(p) && p.cx > HOLE0 - 4 && p.cx < HOLE1 + 4 && p.y + p.h > D - 40) {
        const side = p.cx < (HOLE0 + HOLE1) / 2 ? -1 : 1;
        p.vy = -7; p.vx = side * 3.2; p.onGround = false; p.y = Math.min(p.y, D - p.h - 1);
      }
      L.flashMessage('THE DECK IS SPLIT!');
    }
    // phase 3: he calls up a storm
    doTrans2() {
      const L = this.level, m = this.mt;
      this.hy = J.approach(this.hy, this.deckY - 50, 1.2);
      if (m === 1) { this.roar = 70; sfx('roar'); L.shake(6, 50); this.strike(); }
      this.storm = Math.min(1, m / 80);
      if (m === 60) { this.strike(); L.flashMessage('A STORM IS BREWING!'); }
      if (m === 110) { sfx('laugh'); this.roar = 30; }
      if (m > 150) { this.phase = 3; this.seq = 0; this.atkCount = 0; bossCheckpoint(this, 'kraken', 3); this.setMode('idle'); }
    }
    // ---------- arms that hold things behind the rail ----------
    armTip() {
      const a = this.arm, x = this.hx + a.side * 80, k = J.ease.outQuad(a.k || 0);
      if (a.item === 'anchor') { const an = this.mt * 0.24; return [x + Math.cos(an) * 22, J.lerp(200, 64, k) + Math.sin(an) * 10]; }
      if (a.item === 'flag') return [x + Math.sin(this.t * 0.2) * 8, J.lerp(200, 70, k)];
      return [x + Math.sin(this.t * 0.15) * 4, J.lerp(200, 70, k)];
    }
    // ---------- player contact ----------
    contact() {
      const L = this.level, p = this.p;
      if (!alive(p)) return;
      if (this.mode === 'dazed' && stompOn(L, this.hatRect(), 14)) { p.vy = -7; sfx('bump'); L.popText(this.hx, this.hatRect().y - 8, 'HAR!', KR.E); }
    }
    damage(n) {
      const L = this.level;
      this.hp = Math.max(0, this.hp - n); this.flash = 40; this.iframes = 60;
      sfx('bosshit'); L.hitstop(10); L.shake(5, 16);
      const r = this.hatRect();
      L.particles.burst(r.x + r.w / 2, r.y + 8, 22, { color: ['#ffffff', '#ffd24a', KR.E, KR.D], speed: 3.5, life: 30, size: 2, fade: true });
      this.hatV = -5; this.hatHop = -1; this.missedLunge = 0; this.hurtY = this.hy - 12; this.front = false;
      if (this.hp <= 0) this.defeat(); else this.setMode('hurt');
    }
    // the deck cannon's ball arrived
    cannonHit(c) {
      const L = this.level;
      if (this.reared() && this.iframes === 0 && Math.abs(this.hx - c.mx) < 54) {
        boom(L, c.mx, this.hy - 50, 2, true); boom(L, this.hx, this.hy - 60, 1, true); sfx('boom');
        this.damage(1);
      }
    }
    // abilities: only the reared-up head (the same opening as the cannons), one hit's worth
    hitByPower(kind, dmg = 1, src) {
      if (this.mode === 'dead' || !this.reared() || this.iframes > 0) return false;
      if (src && src.x !== undefined && src.w !== undefined && !J.overlap(src, this.headBox())) return false;
      void dmg; void kind;
      this.damage(1);
      return true;
    }
    hit(kind, src) {
      if (kind === 'stomp' || kind === 'bump') return 'pass';
      return this.hitByPower(kind, 1, src) ? 'hit' : 'pass';
    }
    // ---------- defeat: the hat flies, he waves a white flag and sinks ----------
    defeat() {
      const L = this.level;
      this.setMode('dead'); this.dying = true; this.dizzy = true; this.front = false; this.hy = Math.min(this.hy, this.deckY - 40);
      bossCheckpoint(this, 'kraken', 3, true);
      J.audio.stopSong(); sfx('bosshit'); L.hitstop(40); L.shake(7, 50);
      L.popScore(this.hx, this.hy - 120, 10000, '#ffe27a');
      for (const t of this.tents) if (t.st === 'stuck' || t.st === 'hit') this.retract(t);
      for (const e of L.entities) if ((e instanceof KrakBarrel || e instanceof KrakBall || e instanceof KrakAnchor) && !e.dead) { e.dead = true; L.particles.burst(e.cx, e.cy, 8, { color: ['#ffffff', '#d8d8e8'], speed: 2, life: 20, size: 2, fade: true }); }
      this.ink = null; this.inkShot = null; this.cannons = null; this.arm = null; this.reticle = null; this.shadow = null;
      const r = this.hatRect();
      const side = this.hx < this.mid ? -1 : 1; // away from the middle, so it lands on planks
      this.hatFly = { x: this.hx, y: r.y + r.h, vx: side * 1.7, vy: -7.5, landed: false };
    }
    updateDeath() {
      const L = this.level, m = this.mt, D = this.deckY;
      const h = this.hatFly;
      if (h && !h.landed) {
        h.vy += 0.28; h.x += h.vx; h.y += h.vy;
        if (h.x < 50 || h.x > this.W - 50) h.vx = -h.vx;
        if (h.vy > 0 && h.y >= D && !this.inHole(h.x)) {
          h.y = D; h.landed = true; sfx('thud'); L.dust(h.x, D, 6);
          for (let i = 0; i < 12; i++) L.add(new J.Coin(L, h.x - 6, D - 20, { loose: true, vx: J.rr(-2.5, 2.5), vy: J.rr(-6, -3), life: 400 }));
          sfx('coin');
        }
      }
      if (m < 80) { this.dizzy = true; if (m % 10 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.hx + J.rr(-30, 30), y: this.hy - 100, vy: -0.4, life: 18, fade: true }); }
      if (m === 30) L.popText(this.hx, this.hy - 110, 'ARRR...', KR.E);
      if (m > 60 && m < 150) this.hy = J.approach(this.hy, this.backY(), 1.2);
      if (m === 130) { this.arm = { item: 'flag', side: this.hx < this.mid ? 1 : -1, k: 0 }; sfx('magic'); }
      if (this.arm) this.arm.k = Math.min(1, this.arm.k + 0.04);
      if (m === 170) { const [fx, fy] = this.armTip(); L.popText(fx, fy - 20, 'I GIVE UP!', '#ffffff'); }
      if (m > 200) { this.hy += 0.9; if (m % 4 === 0) L.particles.add({ x: this.hx + J.rr(-50, 50), y: 170, vy: -0.8, life: 30, color: J.pick(['#ffffff', SEA.foam]), size: J.pick([1, 2]), fade: true }); if (m % 24 === 0) sfx('bubble'); }
      this.storm = Math.max(0, this.storm - 0.01);
      if (this.bolt > 0) this.bolt--;
      if (m === 330) {
        this.gone = true; this.arm = null; this.storm = 0;
        sfx('secret');
        L.particles.burst(this.hx, 170, 40, { color: ['#ffffff', '#ffe27a', SEA.foam], speed: 4, life: 60, size: 2, fade: true, drag: 0.94 });
        this.spawnGoal();
        this.dead = true; L.bossMode = false; L.boss = null;
        J.audio.playSong(L.def.music);
      }
      this.face = 'krak_head_ko';
      this.syncBox();
    }
    // ---------- drawing ----------
    draw() {} // everything is drawn by the three layer entities
    buildShip() {
      const W = this.W, D = this.deckY, H = this.level.room.pxH;
      // behind the action: stern cabin, masts, rigging, the far rail
      const b = this.shipB = J.makeCanvas(W, H), g = b.ctx;
      const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      for (const mx of [128, 416]) {
        R(WOOD.o, mx - 4, 0, 9, D); R(WOOD.w, mx - 3, 0, 7, D); R(WOOD.x, mx - 2, 0, 2, D); R(WOOD.d, mx + 2, 0, 1, D);
        for (let y = 24; y < D; y += 30) R(WOOD.d, mx - 3, y, 7, 2);
        // upper yard with a furled sail
        R(WOOD.o, mx - 40, 40, 81, 4); R(WOOD.w, mx - 39, 41, 79, 2); R(WOOD.x, mx - 39, 41, 79, 1);
        // rigging
        g.fillStyle = 'rgba(42,22,49,0.85)';
        line(g, mx, 30, mx - 70, D - 22); line(g, mx, 30, mx + 70, D - 22);
        line(g, mx - 44, 42, mx - 70, D - 22); line(g, mx + 44, 42, mx + 70, D - 22);
      }
      // crow's nest
      R(WOOD.o, 117, 12, 23, 12); R(WOOD.x, 118, 13, 21, 10); R(WOOD.X, 118, 13, 21, 2); R(WOOD.w, 118, 19, 21, 1);
      // stern cabin around the door
      R(WOOD.o, 0, 122, 58, D - 122); R(WOOD.w, 0, 124, 56, D - 124);
      for (let y = 128; y < D; y += 6) R(WOOD.d, 0, y, 56, 1);
      R(WOOD.o, 0, 118, 62, 6); R(WOOD.x, 0, 119, 61, 3); R(WOOD.X, 0, 119, 61, 1);
      R(WOOD.o, 6, 134, 14, 12); R('#ffd27a', 7, 135, 12, 10); R(WOOD.w, 12, 135, 1, 10); R(WOOD.w, 7, 140, 12, 1);
      // far rail (bulwark)
      R(WOOD.o, 56, 166, W - 56, 2); R(WOOD.X, 56, 168, W - 56, 1); R(WOOD.x, 56, 169, W - 56, 3); R(WOOD.o, 56, 172, W - 56, 1);
      R(WOOD.w, 56, 173, W - 56, D - 173);
      for (let y = 177; y < D; y += 5) R(WOOD.d, 56, y, W - 56, 1);
      for (let x = 58; x < W; x += 32) { R(WOOD.o, x - 1, 162, 6, D - 162); R(WOOD.x, x, 163, 4, D - 163); R(WOOD.X, x, 163, 1, D - 163); }
      // in front of Jamie: deck, hull, yards (they replace the theme's tiles)
      const f = this.shipF = J.makeCanvas(W, H), q = f.ctx;
      const Q = (c, x, y, w, h) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
      Q(WOOD.X, 0, D, W, 1); Q(WOOD.x, 0, D + 1, W, 3); Q(WOOD.w, 0, D + 4, W, 1); Q(WOOD.o, 0, D + 5, W, 1);
      for (let x = 0; x < W; x += 24) { Q(WOOD.w, x + ((x / 24) % 2 ? 12 : 0), D + 1, 1, 3); Q(WOOD.d, x + 5, D + 2, 1, 1); }
      for (let y = D + 6, i = 0; y < H; y += 6, i++) { Q(i % 2 ? WOOD.w : WOOD.m, 0, y, W, 6); Q(WOOD.d, 0, y, W, 1); }
      Q(WOOD.Y, 0, D + 10, W, 3); Q(WOOD.y, 0, D + 10, W, 1); Q(WOOD.o, 0, D + 13, W, 1);
      for (let x = 30; x < W - 10; x += 68) { Q(WOOD.o, x - 1, D + 18, 14, 12); Q(WOOD.n, x, D + 19, 12, 10); Q('#454e82', x + 3, D + 22, 6, 5); Q('#7886ba', x + 4, D + 23, 2, 1); Q(WOOD.Y, x - 1, D + 18, 14, 1); }
      Q('#2a1610', 0, H - 18, W, 18);
      for (let x = 4; x < W; x += 11) Q(x % 3 ? '#3a5a4a' : '#5a7a5a', x, H - 18 + (x % 5), 2, 2);
      for (const [x0, x1] of [[92, 165], [380, 453]]) {
        Q(WOOD.o, x0, 127, x1 - x0, 7); Q(WOOD.x, x0 + 1, 128, x1 - x0 - 2, 4); Q(WOOD.X, x0 + 1, 128, x1 - x0 - 2, 1); Q(WOOD.w, x0 + 1, 131, x1 - x0 - 2, 1);
        Q(WOOD.o, x0 + 6, 134, x1 - x0 - 12, 7); Q(WOOD.s, x0 + 7, 134, x1 - x0 - 14, 5); Q(WOOD.S, x0 + 7, 138, x1 - x0 - 14, 1);
        for (let x = x0 + 12; x < x1 - 8; x += 14) Q(WOOD.w, x, 134, 2, 6);
        const mx = (x0 + x1) >> 1; Q(WOOD.s, mx - 5, 126, 2, 9); Q(WOOD.s, mx + 4, 126, 2, 9);
      }
    }
    drawBack(ctx, cx, cy) {
      const vw = J.view.w, vh = J.view.h, D = this.deckY, t = this.level.t;
      // sky
      ctx.fillStyle = SKY[0][1]; ctx.fillRect(0, 0, vw, vh);
      for (let i = 1; i < SKY.length; i++) { ctx.fillStyle = SKY[i][1]; ctx.fillRect(0, SKY[i][0] - cy, vw, HZ - SKY[i][0]); }
      ctx.fillStyle = '#fff0c8'; J.pxDisc(ctx, 330 - Math.round(cx * 0.06), 36 - cy, 11);
      ctx.fillStyle = '#e8d4a8'; ctx.fillRect(326 - Math.round(cx * 0.06), 32 - cy, 3, 3); ctx.fillRect(334 - Math.round(cx * 0.06), 39 - cy, 2, 2);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 26; i++) { const sx = ((i * 97 + 13) % 600 - Math.round(cx * 0.05) + 600) % 600 - 80, sy = (i * 53) % 92 + 4; if ((i + (t >> 5)) % 7) ctx.fillRect(sx, sy - cy, 1, 1); }
      ctx.fillStyle = '#4a2e58';
      for (let i = 0; i < 4; i++) { const x = ((i * 170 - t * 0.1 - cx * 0.15) % 700 + 700) % 700 - 140, y = 66 + i * 13 - cy; ctx.fillRect(Math.round(x), y, 90 + i * 12, 3); ctx.fillRect(Math.round(x) + 14, y - 2, 50, 2); }
      // sea
      ctx.fillStyle = '#ffd0a0'; ctx.fillRect(0, HZ - cy, vw, 1);
      ctx.fillStyle = SEA.mid; ctx.fillRect(0, HZ + 1 - cy, vw, D - HZ + 8);
      ctx.fillStyle = SEA.lite; ctx.fillRect(0, HZ + 1 - cy, vw, 4);
      for (let r = 0; r < 6; r++) {
        const y = HZ + 6 + r * 5 + r * r - cy, sp = 0.15 + r * 0.12, len = 4 + r * 2;
        ctx.fillStyle = r < 3 ? SEA.lite : SEA.crest;
        for (let x = -((t * sp + r * 37 + cx * (0.2 + r * 0.1)) % 46); x < vw; x += 46) ctx.fillRect(Math.round(x), y, len, 1);
      }
      if (this.storm > 0) { ctx.globalAlpha = 0.5 * this.storm; ctx.fillStyle = '#080a18'; ctx.fillRect(0, 0, vw, D - cy + 8); ctx.globalAlpha = 1; }
      if (this.bolt > 4) {
        ctx.fillStyle = '#ffffff'; let x = this.boltX - cx, y = -4; const sd = this.boltSeed || 1;
        for (let i = 0; y < HZ - cy; i++) { const nx = x + (((sd * (i + 3) * 7919) % 17) - 8), ny = y + 12; line(ctx, x, y, nx, ny, 2); x = nx; y = ny; }
      }
      // back tentacles, head, arms
      for (const tn of this.tents) if (!tn.front && tn.t >= 0) drawTent(ctx, tn.type === 'sweep' ? this.sweepSpine(tn) : this.slamSpine(tn), 10, 3, cx, cy);
      if (!this.front && !this.gone) this.drawHead(ctx, cx, cy);
      if (this.arm && !this.gone) this.drawArm(ctx, cx, cy);
      if (this.cannons) for (const c of this.cannons) this.drawCannon(ctx, c, cx, cy);
      ctx.drawImage(this.shipB, cx, cy, vw, vh, 0, 0, vw, vh);
      // jolly roger on the main mast
      const fx = 416 - cx, fy = 0 - cy;
      for (let i = 0; i < 18; i++) { const o = Math.round(Math.sin(t * 0.15 - i * 0.5) * 1.5); ctx.fillStyle = KR.o; ctx.fillRect(fx + 4 + i, fy + 6 + o, 1, 14); ctx.fillStyle = '#161828'; ctx.fillRect(fx + 4 + i, fy + 7 + o, 1, 12); }
      ctx.fillStyle = '#e6f8ff'; const o2 = Math.round(Math.sin(t * 0.15 - 4) * 1.5); ctx.fillRect(fx + 10, fy + 9 + o2, 5, 4); ctx.fillRect(fx + 11, fy + 13 + o2, 3, 1); ctx.fillRect(fx + 8, fy + 15 + o2, 9, 1);
    }
    drawArm(ctx, cx, cy) {
      const a = this.arm, [tx, ty] = this.armTip(), bx = this.hx + a.side * 80;
      drawTent(ctx, bez(SPA, bx, this.deckY + 40, bx, J.lerp(this.deckY + 30, 130, a.k), tx - a.side * 16, ty + 30, tx, ty), 8, 3, cx, cy);
      const X = Math.round(tx - cx), Y = Math.round(ty - cy);
      if (a.item === 'anchor') A.draw(ctx, 'krak_anchor', X, Y + 30);
      else if (a.item === 'barrel') A.draw(ctx, 'krak_barrel1', X, Y + 10);
      else if (a.item === 'flag') { const fl = (this.t >> 3) & 1; ctx.fillStyle = WOOD.x; ctx.fillRect(X - 1, Y - 26, 2, 26); A.draw(ctx, 'krak_flag', X, Y - 12 + fl); }
    }
    drawCannon(ctx, c, cx, cy) {
      const k = J.ease.outQuad(c.k), y = J.lerp(this.deckY + 40, c.y, k), X = Math.round(c.x - cx), Y = Math.round(y - cy);
      drawTent(ctx, bez(SPA, c.x, this.deckY + 40, c.x - 10, J.lerp(this.deckY + 30, c.y + 40, k), c.x + 10, y + 26, c.x, y + 6), 8, 5, cx, cy);
      ctx.fillStyle = KR.o; ctx.fillRect(X - 6, Y - 20, 12, 22); ctx.fillStyle = '#2c3052'; ctx.fillRect(X - 5, Y - 19, 10, 20); ctx.fillStyle = '#4c548a'; ctx.fillRect(X - 4, Y - 19, 2, 20);
      ctx.fillStyle = KR.o; ctx.fillRect(X - 7, Y - 22, 14, 4); ctx.fillStyle = '#161828'; ctx.fillRect(X - 6, Y - 21, 12, 2);
      if (c.flash > 0) { ctx.fillStyle = c.flash > 3 ? '#ffffff' : '#ffd24a'; J.pxDisc(ctx, X, Y - 26, 5 + c.flash); }
    }
    drawHead(ctx, cx, cy) {
      const X = Math.round(this.hx - cx), Y = Math.round(this.hy - cy), flip = this.dir < 0;
      const fl = this.flash > 0 && this.flash % 6 < 3;
      A.draw(ctx, this.face, X, Y, fl ? { flip, sil: '#ffffff' } : { flip });
      const ex = X + 20 * this.dir, ey = Y - 33;
      if (!fl && (this.face === 'krak_head' || this.face === 'krak_head_roar')) {
        ctx.fillStyle = '#140c1c';
        if (this.dizzy) { const a0 = this.t * 0.25; for (let i = 0; i < 14; i++) { const a = a0 + i * 0.7, r = 1 + i * 0.45; ctx.fillRect(Math.round(ex + Math.cos(a) * r * 1.3), Math.round(ey + Math.sin(a) * r), 1, 1); } }
        else { const p = this.p, dx = J.clamp((p.cx - this.hx) * 0.03, -4, 4), dy = J.clamp((p.cy - (this.hy - 33)) * 0.03, -2, 3); ctx.fillRect(Math.round(ex + dx) - 2, Math.round(ey + dy) - 3, 5, 6); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(ex + dx) - 1, Math.round(ey + dy) - 2, 1, 1); }
      }
      if (!this.hatFly) {
        const r = this.hatRect();
        A.draw(ctx, 'krak_hat', X + this.dir * 2, r.y + r.h - cy, fl ? { flip, sil: '#ffffff' } : { flip });
      }
      if (this.dizzy) for (let i = 0; i < 4; i++) { const a = this.t * 0.08 + i * Math.PI / 2; ctx.fillStyle = i % 2 ? '#fff6b4' : '#ffd24a'; const sx = Math.round(X + Math.cos(a) * 40), sy = Math.round(Y - 112 + Math.sin(a) * 6); ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3); }
    }
    drawFront(ctx, cx, cy) {
      const vw = J.view.w, vh = J.view.h, D = this.deckY, t = this.level.t, H = this.level.room.pxH;
      ctx.drawImage(this.shipF, cx, cy, vw, vh, 0, 0, vw, vh);
      if (this.cracked) { ctx.fillStyle = WOOD.o; for (let x = HOLE0 + 6; x < HOLE1 - 6; x += 18) { line(ctx, x - cx, D + 1 - cy, x + 7 - cx, D + 9 - cy); line(ctx, x + 7 - cx, D + 9 - cy, x + 3 - cx, D + 18 - cy); } }
      if (this.broken) {
        const X0 = HOLE0 - cx, X1 = HOLE1 - cx;
        ctx.fillStyle = SEA.deep; ctx.fillRect(X0, D - cy, X1 - X0, H - D);
        ctx.fillStyle = SEA.mid; ctx.fillRect(X0, D + 7 - cy, X1 - X0, H - D - 7);
        ctx.fillStyle = SEA.foam;
        for (let x = 0; x < HOLE1 - HOLE0; x += 4) { const o = Math.round(Math.sin(t * 0.08 + x * 0.3) * 1.2); ctx.fillRect(X0 + x, D + 6 + o - cy, 3, 1); }
        ctx.fillStyle = SEA.crest; for (let x = (t >> 2) % 20; x < HOLE1 - HOLE0; x += 20) ctx.fillRect(X0 + x, D + 16 - cy, 6, 1);
        // splintered edges
        for (let i = 0; i < 6; i++) {
          const len = [6, 3, 8, 4, 5, 2][i], y = D + i * 4 - cy;
          ctx.fillStyle = WOOD.o; ctx.fillRect(X0 - 1, y, len + 2, 4); ctx.fillRect(X1 - len - 1, y, len + 2, 4);
          ctx.fillStyle = i ? WOOD.w : WOOD.x; ctx.fillRect(X0, y + 1, len, 2); ctx.fillRect(X1 - len, y + 1, len, 2);
          ctx.fillStyle = WOOD.X; ctx.fillRect(X0 + len - 1, y + 1, 1, 2); ctx.fillRect(X1 - len, y + 1, 1, 2);
        }
      }
      for (const tn of this.tents) if (tn.front && tn.t >= 0) drawTent(ctx, tn.type === 'sweep' ? this.sweepSpine(tn) : this.slamSpine(tn), 10, 3, cx, cy, tn.st === 'hit' && tn.t < 12 && tn.t % 4 < 2);
      if (this.front && !this.gone) {
        this.drawHead(ctx, cx, cy);
        if (this.inHole(this.hx)) { ctx.fillStyle = SEA.foam; for (let x = -50; x < 50; x += 3) ctx.fillRect(Math.round(this.hx - cx + x), Math.round(D + 6 + Math.sin(t * 0.2 + x) * 1.5 - cy), 2, 1); }
      }
      if (this.hatFly) { const h = this.hatFly; A.draw(ctx, 'krak_hat', Math.round(h.x - cx), Math.round(h.y - cy), { flip: h.vx < 0 }); }
      // the sea laps at the hull
      const by = H - 10 - cy;
      ctx.fillStyle = SEA.mid; ctx.fillRect(0, by + 3, vw, 10);
      ctx.fillStyle = SEA.foam; for (let x = -((t * 0.5 + cx) % 24); x < vw; x += 24) ctx.fillRect(Math.round(x), by + 2 + ((x / 24) & 1), 9, 1);
      ctx.fillStyle = SEA.crest; for (let x = -((t * 0.3 + cx) % 31); x < vw; x += 31) ctx.fillRect(Math.round(x), by + 7, 6, 1);
    }
    drawTop(ctx, cx, cy) {
      const vw = J.view.w, vh = J.view.h, D = this.deckY, t = this.level.t;
      if (this.ink) {
        const k = this.ink.t, life = this.ink.life, grow = Math.min(1, k / 6);
        ctx.globalAlpha = k > life - 40 ? Math.max(0, (life - k) / 40) : 1;
        for (const l of this.inkLobes) { const r = Math.max(1, Math.round(l.r * grow)), c = disc(r, '#140c1c'); ctx.drawImage(c, Math.round(this.ink.sx + l.dx * grow) - r, Math.round(this.ink.sy + l.dy * grow) - r); }
        ctx.fillStyle = '#140c1c';
        for (let i = 0; i < 6; i++) { const x = Math.round(this.ink.sx - 40 + i * 16), len = Math.round(Math.min(k * 0.4, 30 + (i * 13) % 20)); ctx.fillRect(x, this.ink.sy + 20, 3, len); ctx.fillRect(x - 1, this.ink.sy + 20 + len, 5, 3); }
        ctx.fillStyle = '#4c548a'; ctx.fillRect(Math.round(this.ink.sx - 14), Math.round(this.ink.sy - 18), 6, 2); ctx.fillRect(Math.round(this.ink.sx - 16), Math.round(this.ink.sy - 16), 2, 4);
        ctx.globalAlpha = 1;
      }
      if (this.inkShot) { const s = this.inkShot, k = s.t / 16, X = J.lerp(s.x0 - cx, s.sx, k), Y = J.lerp(s.y0 - cy, s.sy, k) - Math.sin(k * Math.PI) * 30; ctx.fillStyle = '#140c1c'; J.pxDisc(ctx, X, Y, 3 + k * 10); }
      // telegraphs (above the ink)
      for (const tn of this.tents) {
        if (tn.t < 0) continue;
        if (tn.type === 'slam' && tn.st === 'rise') {
          const k = Math.min(1, tn.t / tn.tell), x0 = Math.round(Math.min(tn.xr, tn.xr + tn.d * tn.Ls) - cx), x1 = Math.round(Math.max(tn.xr, tn.xr + tn.d * tn.Ls) - cx), Y = D - cy;
          ctx.globalAlpha = 0.25 + 0.5 * k; ctx.fillStyle = '#140c1c'; ctx.fillRect(x0, Y - 3, x1 - x0, 6); ctx.globalAlpha = 1;
          if (k < 0.7 || t % 6 < 3) {
            ctx.globalAlpha = 0.18 + 0.32 * k; ctx.fillStyle = '#ff4a52';
            for (let x = x0 + ((t >> 1) % 8); x < x1; x += 8) ctx.fillRect(x, Y - 44, 2, 42);
            ctx.globalAlpha = 1; ctx.fillStyle = '#ff4a52';
            dashed(ctx, x0, Y - 48, x0, Y, 3, 3, t >> 1); dashed(ctx, x1, Y - 48, x1, Y, 3, 3, t >> 1);
          }
        } else if (tn.type === 'sweep' && tn.st === 'rise') {
          const Y = D - 8 - cy, d = tn.d;
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.6;
          dashed(ctx, 0, Y, vw, Y, 6, 6, -d * t);
          ctx.globalAlpha = 1;
          if (t % 8 < 5) { ctx.fillStyle = '#ff4a52'; const ex = d > 0 ? 6 : vw - 6; for (let i = 0; i < 3; i++) { const x = ex + d * i * 9; for (let j = 0; j < 4; j++) { ctx.fillRect(x + d * j, Y - 4 + j, 2, 1); ctx.fillRect(x + d * j, Y + 4 - j, 2, 1); } } }
        }
      }
      if (this.shadow) {
        const k = Math.min(1, this.shadow.k), X = Math.round(this.shadow.x - cx), Y = D - cy;
        ctx.globalAlpha = 0.3 + 0.5 * k; ctx.fillStyle = '#140c1c'; ellFill(ctx, X, Y, Math.round(24 + 26 * k), 4); ctx.globalAlpha = 1;
        if (k < 0.7 || t % 6 < 3) { ctx.fillStyle = '#ff4a52'; dashed(ctx, X - 50, Y - 70, X - 50, Y, 3, 3, t >> 1); dashed(ctx, X + 50, Y - 70, X + 50, Y, 3, 3, t >> 1); }
      }
      if (this.reticle) {
        const k = this.reticle.k, X = Math.round(this.reticle.x - cx), Y = D - 8 - cy, r = Math.round(18 - 9 * k);
        if (k < 0.75 || t % 6 < 3) { ctx.fillStyle = '#ff4a52'; ellRing(ctx, X, Y, r, r); ctx.fillRect(X - r - 3, Y, 5, 1); ctx.fillRect(X + r - 1, Y, 5, 1); ctx.fillRect(X, Y - r - 3, 1, 5); ctx.fillRect(X, Y + r - 1, 1, 5); }
        ctx.globalAlpha = 0.25 + 0.35 * k; ctx.fillStyle = '#140c1c'; ellFill(ctx, X, D - cy, 6 + Math.round(6 * k), 2); ctx.globalAlpha = 1;
      }
      if (this.bolt > 6) { ctx.globalAlpha = 0.18 * J.flashK(); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, vw, vh); ctx.globalAlpha = 1; }
    }
  }
  J.registerBoss('kraken', Kraken);
})();
