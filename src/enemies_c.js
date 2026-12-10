'use strict';
/* Enemies set C: 8 for the Whispering Wilds (world 3) and 7 for Spookmoor (world 4).
   Art lives in art_enemies_c.js (sprites 'ec_*'). See docs/roster/enemies_c.md for spec strings. */
(() => {
  const TS = J.TILE;
  const { T, SOLID } = J.tiles;
  const A = J.art;
  const { Ent, Enemy, Walker, EShot, Shockwave, stompBounce, playerAlive } = J.ent;

  const F4 = (b) => [b + '1', b + '2', b + '3', b + '4'];
  const nums = (o) => o.args.filter((a) => a === '' || !isNaN(+a)).map(Number);
  const tileAt = (room, x, y) => room.tileAt(Math.floor(x / TS), Math.floor(y / TS));
  const solidAt = (room, x, y) => SOLID.has(tileAt(room, x, y));
  const wetAt = (room, x, y) => { const t = tileAt(room, x, y); return t === T.LIQUID || t === T.LIQUIDTOP; };
  const hard = (k) => k === 'star' || k === 'mega';
  // heavy hits from the new abilities break through shields, crowns and shyness (light ones don't)
  const HEAVY = new Set(['bomb', 'hammer', 'drill', 'stone', 'thunder']);
  const tough = (k) => hard(k) || HEAVY.has(k);
  const clink = (e) => { J.audio.play('bump'); e.level.particles.burst(e.cx, e.cy, 4, { color: ['#ffffff', '#ffd060'], speed: 1.5, life: 10, size: 1 }); return 'block'; };
  const sil = (e) => (e.flash > 0 && e.flash % 4 < 2 ? '#ffffff' : undefined);
  const pcy = (p) => p.y + p.h / 2;           // the player has cx but no cy getter

  // =====================================================================================
  //                                WORLD 3: WHISPERING WILDS
  // =====================================================================================

  // Snapjaw: piranha. Patrols, then winds up and lunges in a straight line; worn out afterwards.
  class Chomper extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'chomper', w: 18, h: 13, frames: F4('ec_chomp'), animRate: 7, gravity: false, score: 300 });
      this.y = y + 2; this.hx = this.x; this.hy = this.y; this.range = (nums(o)[0] || 4) * TS; this.mode = 0; this.mt = 0;
    }
    swim(dx, dy) {
      const r = this.level.room, nx = this.cx + dx, ny = this.cy + dy, ex = nx + J.sign(dx) * 9;
      const ok = this.free ? (x, y) => !solidAt(r, x, y) : (x, y) => wetAt(r, x, y);
      if (!ok(ex, ny) || !ok(nx, ny - 5) || !ok(nx, ny + 6)) return false;
      this.x += dx; this.y += dy; return true;
    }
    think() {
      const p = this.p, L = this.level; this.mt++;
      if (this.free === undefined) this.free = !wetAt(L.room, this.cx, this.cy);   // placed in open air: a flying fish
      const dx = p.cx - this.cx, dy = pcy(p) - this.cy;
      if (this.mode === 0) {
        if (Math.abs(this.x + this.dir * 0.6 - this.hx) > this.range || !this.swim(this.dir * 0.6, Math.sin(this.t * 0.06) * 0.25)) this.dir *= -1;
        if (this.mt > 70 && playerAlive(p) && Math.abs(dx) < 104 && Math.abs(dy) < 60 && (this.free || wetAt(L.room, p.cx, pcy(p)) || Math.abs(dy) < 24)) { this.mode = 1; this.mt = 0; this.facePlayer(); J.audio.play('tick'); }
      } else if (this.mode === 1) {            // wind-up: 0.55 s of gnashing and bubbles
        this.facePlayer();
        if (this.mt % 5 === 0) L.particles.add({ x: this.cx + this.dir * 8, y: this.cy, vx: this.dir * 0.4, vy: -0.7, life: 22, color: J.pick(['#ffffff', '#c8f0ff']), size: 2, fade: true });
        if (this.mt === 16) J.audio.play('tick');
        if (this.mt >= 34) { const d = Math.hypot(dx, dy) || 1; this.vx = dx / d * 3.1; this.vy = dy / d * 3.1; this.dir = J.sign(this.vx) || this.dir; this.mode = 2; this.mt = 0; J.audio.play('dash'); }
      } else if (this.mode === 2) {            // lunge
        if (!this.swim(this.vx, this.vy) || this.mt > 30) { this.mode = 3; this.mt = 0; }
      } else if (this.mode === 3) {            // worn out: the safe moment to bop it
        this.swim(0, 0.12);
        if (this.mt > 85) { this.mode = 4; this.mt = 0; }
      } else {                                 // swim home
        const hx = this.hx - this.x, hy = this.hy - this.y, d = Math.hypot(hx, hy);
        if (d < 2 || this.mt > 260) { this.mode = 0; this.mt = 0; }
        else { this.dir = J.sign(hx) || this.dir; if (!this.swim(hx / d * 0.8, hy / d * 0.8)) { this.hx = this.x; this.hy = this.y; this.mode = 0; this.mt = 0; } }
      }
    }
    frameName() {
      if (this.dying) return 'ec_chomp_tired';
      if (this.mode === 1) return this.mt < 14 || this.mt % 8 < 4 ? 'ec_chomp_tell1' : 'ec_chomp_tell2';
      if (this.mode === 2) return this.mt % 8 < 4 ? 'ec_chomp_bite1' : 'ec_chomp_bite2';
      if (this.mode === 3) return 'ec_chomp_tired';
      return super.frameName();
    }
    draw(ctx, cx, cy) {
      const n = this.frameName();
      if (this.dying) return this.drawFrame(ctx, cx, cy, n);
      const o = { oy: 3 };
      if (this.mode === 1) o.ox = this.mt % 4 < 2 ? 1 : -1;
      if (this.mode === 2) for (let k = 2; k > 0; k--) this.spr(ctx, n, cx, cy, { flip: this.dir < 0, ox: -this.vx * k * 3, oy: 3 - this.vy * k * 3, alpha: 0.3 / k + 0.1, sil: '#c8f7e0' });
      if (this.mode === 3) o.oy = 3 + Math.round(Math.sin(this.t * 0.15));
      this.drawFrame(ctx, cx, cy, n, o);
    }
  }

  // Voltel: electric eel that laps a racetrack lane at constant speed (so its body always trails out
  // properly). Every few seconds it charges up; while lit the whole body shocks and yo-yos fizzle on it.
  class Voltel extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'voltel', w: 14, h: 10, frames: ['ec_volt_head'], gravity: false, score: 400 });
      const n = nums(o);
      this.vert = o.args.includes('v'); this.L = Math.max(1, n[0] || 5) * TS; this.r = 9; this.sp = 0.85;
      this.P = 2 * this.L + 2 * Math.PI * this.r;
      this.ph = ((n[1] || 0) % 1) * this.P; this.cyc = Math.round((n[1] || 0) * 320);
      this.mx = x + 8; this.my = y + 8;                      // lane centre
      this.s = this.ph; this.place();
    }
    // position along the lane at arc length s (top straight -> right U-turn -> bottom straight -> left U-turn)
    at(s, out) {
      const L = this.L, r = this.r, P = this.P; s = ((s % P) + P) % P;
      let u, w, du;
      if (s < L) { u = s - L / 2; w = -r; du = 1; }
      else if (s < L + Math.PI * r) { const th = (s - L) / r; u = L / 2 + Math.sin(th) * r; w = -Math.cos(th) * r; du = Math.cos(th); }
      else if (s < 2 * L + Math.PI * r) { u = L / 2 - (s - L - Math.PI * r); w = r; du = -1; }
      else { const th = (s - 2 * L - Math.PI * r) / r; u = -L / 2 - Math.sin(th) * r; w = Math.cos(th) * r; du = -Math.cos(th); }
      if (this.vert) { out.x = this.mx + w; out.y = this.my + u; out.d = w < 0 ? -1 : 1; }
      else { out.x = this.mx + u; out.y = this.my + w; out.d = du > 0.05 ? 1 : du < -0.05 ? -1 : (w < 0 ? 1 : -1); }
      return out;
    }
    place() { const q = this.at(this.s, Voltel.tmp); this.x = q.x - this.w / 2; this.y = q.y - this.h / 2; if (this.vert) this.facePlayer(); else this.dir = q.d; }
    think() {
      const L = this.level, p = this.p;
      this.s += this.sp; this.place();
      const c = (this.t + this.cyc) % 320;
      this.tell = c >= 176 && c < 214; this.hot = c >= 214 && c < 290;
      this.spiky = this.hot; this.stompable = !this.hot; this.light = this.hot ? 54 : this.tell ? 28 : 0;
      if (!this.onScreen()) return;
      if (c === 176 || c === 190 || c === 202) J.audio.play('tick');
      if (c === 214) J.audio.play('shield');
      const s = Voltel.tmp;
      if (this.tell && c % 5 === 0) { this.at(this.s - 6 - ((c * 7) % 30), s); L.particles.add({ x: s.x + J.rr(-5, 5), y: s.y + J.rr(-5, 5), life: 8, color: J.pick(['#fff6a0', '#ffffff']), size: 1 }); }
      if (this.hot) {
        if (c % 3 === 0) { this.at(this.s - J.rr(4, 34), s); L.particles.add({ x: s.x + J.rr(-6, 6), y: s.y + J.rr(-6, 6), vx: J.rr(-0.5, 0.5), vy: J.rr(-0.5, 0.5), life: 10, color: J.pick(['#ffffff', '#fff6a0', '#8ee0ff']), size: J.pick([1, 2]) }); }
        if (playerAlive(p)) for (const d of Voltel.SEG) { this.at(this.s - d[0], s); if (Math.abs(p.cx - s.x) < p.w / 2 + d[2] && Math.abs(pcy(p) - s.y) < p.h / 2 + d[2]) { p.hurt(this); break; } }
      }
    }
    hit(k, src) {
      if (this.hot && k === 'yoyo') { J.audio.play('bump'); this.level.particles.burst(this.cx, this.cy, 5, { color: ['#ffffff', '#fff6a0', '#8ee0ff'], speed: 1.6, life: 10, size: 1 }); return 'block'; }
      return super.hit(k, src);
    }
    draw(ctx, cx, cy) {
      if (this.dying) return this.drawFrame(ctx, cx, cy, 'ec_volt_dizzy');
      const z = this.hot || (this.tell && this.t % 6 < 3) ? 'z' : '', s = Voltel.tmp, sl = sil(this);
      for (let pass = 0; pass < 2; pass++) for (let i = Voltel.SEG.length - 1; i >= 0; i--) {
        const [d, name] = Voltel.SEG[i], bob = Math.round(Math.sin(this.t * 0.2 - i * 0.9) * 1.2);
        if (pass && name === 'ec_volt_tail') continue;
        this.at(this.s - d, s);
        A.draw(ctx, name + z + (pass ? 'f' : ''), Math.round(s.x - cx), Math.round(s.y - cy) + (this.vert ? 0 : bob), { flip: s.d < 0, sil: sl });
      }
      const head = this.hot ? (this.t % 10 < 5 ? 'ec_volt_bite' : 'ec_volt_head') : this.tell ? 'ec_volt_bite' : 'ec_volt_head';
      A.draw(ctx, head + z, Math.round(this.cx - cx), Math.round(this.cy - cy), { flip: this.dir < 0, sil: sl });
      if (this.hot) for (let k = 0; k < 4; k++) { if ((this.t + k * 3) % 6 >= 3) continue; this.at(this.s - 6 - k * 8, s); A.draw(ctx, (this.t + k) % 12 < 6 ? 'ec_spark1' : 'ec_spark2', Math.round(s.x - cx + ((this.t * 7 + k * 5) % 9) - 4), Math.round(s.y - cy + ((this.t * 5 + k * 3) % 9) - 4), {}); }
    }
    frameName() { return 'ec_volt_head'; }
  }
  // body pieces: [distance behind the head along the lane, sprite, hit radius]
  Voltel.SEG = [[7, 'ec_volt_seg', 4], [11.5, 'ec_volt_seg', 4], [16, 'ec_volt_seg2', 3], [20.5, 'ec_volt_seg2', 3], [25, 'ec_volt_seg3', 2], [29, 'ec_volt_seg3', 2], [33, 'ec_volt_tail', 2]];
  Voltel.tmp = { x: 0, y: 0, d: 1 };

  // Shellback: friendly turtle ferry. A moving platform that floats on any liquid surface (placed one row
  // above the surface it snaps down onto it), or with 'v' swims a vertical route in swim rooms.
  class Shellback extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'shellback', w: 22, h: 10, frames: F4('ec_shell'), animRate: 9, gravity: false, harmful: false, stompable: false, score: 0 });
      const n = nums(o);
      this.y = y - 3; this.ox = this.x; this.oy = this.y; this.snapped = false; this.vert = o.args.includes('v'); this.range = (n[0] || 5) * TS; this.sp = (n[1] || 1) * 0.012; this.ph = n[2] || 0;
      this.platform = true; this.alwaysAwake = true; this.dx = 0; this.dy = 0; this.sink = 0; this.dir = 1; this.blink = 0; this.wl = null;
    }
    think() {
      const p = this.p, L = this.level;
      if (!this.snapped) {                     // (the room isn't known in the constructor) placed above a surface: drop onto it
        this.snapped = true;
        for (let k = 0, ty = Math.floor((this.oy + 3) / TS); k < 3; k++) { const t = tileAt(L.room, this.cx, (ty + k) * TS); if (t === T.LIQUIDTOP) { this.oy = this.y = (ty + k) * TS - 3; break; } if (t !== T.EMPTY) break; }
      }
      const px = this.x, py = this.y, a = this.t * this.sp + this.ph, k = 0.5 - 0.5 * Math.cos(a);
      let by = this.oy;
      if (this.vert) by = this.oy - k * this.range; else { this.x = this.ox + k * this.range; this.dir = Math.sin(a) >= 0 ? 1 : -1; }
      const riding = p.onGround && p.ground === this;
      if (riding && !this.riding) { this.sink = 4; J.audio.play('land'); }        // a little dip as Jamie lands
      this.sink += ((riding ? 2 : 0) - this.sink) * 0.15; this.riding = riding;
      this.y = by + Math.sin(this.t * 0.05) + this.sink;
      this.dx = this.x - px; this.dy = this.y - py;
      if (riding) p.y = this.y - p.h;
      if (this.blink > 0) this.blink--;
      // waterline: the surface tile under the shell, if any (drawn half-submerged)
      this.wl = null;
      for (let r = Math.floor(this.y / TS); r <= Math.floor((this.y + 18) / TS); r++) if (tileAt(L.room, this.cx, r * TS) === T.LIQUIDTOP) { this.wl = r * TS + 3; break; }
      if (this.wl !== null && this.onScreen() && this.t % 7 === 0 && Math.abs(this.dx) > 0.05) L.particles.add({ x: this.cx - this.dir * 13, y: this.wl, vx: -this.dir * 0.5, vy: -0.25, life: 16, color: J.pick(['#ffffff', '#c8f0ff']), size: 1, fade: true });
      if (this.vert && this.onScreen() && this.t % 20 === 0) L.particles.add({ x: this.cx + 10, y: this.y + 4, vy: -0.6, life: 40, color: '#c8f0ff', size: 1, fade: true });
    }
    contact() {}
    hit(k) { void k; this.blink = 24; return 'block'; }
    frameName() { if (this.riding) return Math.floor(this.t / 14) % 2 ? 'ec_shell_ride1' : 'ec_shell_ride2'; if (this.blink > 0 || this.t % 150 < 8) return 'ec_shell_blink'; return super.frameName(); }
    draw(ctx, cx, cy) {
      const n = this.frameName(), X = Math.round(this.cx - cx), Y = Math.round(this.y + 17 - cy), o = { flip: this.dir < 0 };
      if (this.wl === null) { A.draw(ctx, n, X, Y, o); return; }
      const W = Math.round(this.wl - cy);
      ctx.save(); ctx.globalAlpha = 0.45; A.draw(ctx, n, X, Y, o); ctx.restore();                         // submerged part, seen through the water
      ctx.save(); ctx.beginPath(); ctx.rect(X - 20, Y - 24, 40, W - (Y - 24)); ctx.clip(); A.draw(ctx, n, X, Y, o); ctx.restore();
      ctx.fillStyle = '#ffffff';                                                                           // ripple hugging the shell
      const sh = Math.floor(this.t / 6) % 3;
      ctx.fillRect(X - 13 - sh, W, 3, 1); ctx.fillRect(X + 10 + sh, W, 3, 1); ctx.globalAlpha = 0.6; ctx.fillRect(X - 9, W + 1, 2, 1); ctx.fillRect(X + 7, W + 1, 2, 1); ctx.globalAlpha = 1;
    }
  }

  // Cocomonk: swings on a vine under a ceiling and lobs stompable coconuts.
  class Cocomonk extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'cocomonk', w: 14, h: 20, frames: F4('ec_monk'), animRate: 12, gravity: false, score: 300 });
      this.ax = x + 8; this.ay = y; this.len = (nums(o)[0] || 2.5) * TS; this.cool = 90 + (x % 50); this.mode = 0; this.mt = 0; this.place();
    }
    place() { const a = Math.sin(this.t * 0.04) * 0.85; this.hxp = this.ax + Math.sin(a) * this.len; this.hyp = this.ay + Math.cos(a) * this.len; this.x = this.hxp - 7; this.y = this.hyp + 8; this.sw = Math.cos(this.t * 0.04); }
    think() {
      const p = this.p, L = this.level;
      this.place(); this.facePlayer();
      if (this.mode === 0) { if (--this.cool <= 0 && playerAlive(p) && Math.abs(p.cx - this.cx) < 180 && this.onScreen()) { this.mode = 1; this.mt = 0; J.audio.play('tick'); } }
      else if (this.mode === 1) {              // wind-up: coconut held high for 0.55 s
        this.mt++;
        if (this.mt % 7 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.hxp + this.dir * 9 + J.rr(-4, 4), y: this.hyp + J.rr(0, 6), life: 12, fade: true });
        if (this.mt === 17) J.audio.play('tick');
        if (this.mt >= 34) {
          const dx = p.cx - this.cx;
          L.add(new EShot(L, this.cx + this.dir * 8, this.y - 2, J.clamp(dx / 50, -2.6, 2.6), -3.2, { w: 8, h: 8, g: 0.18, sprite: 'ec_coconut', spin: true, stompable: true }));
          J.audio.play('kick'); this.mode = 2; this.mt = 0;
        }
      } else if (++this.mt > 16) { this.mode = 0; this.cool = 150; }
    }
    frameName() {
      if (this.flash > 0) return 'ec_monk_hurt';
      if (this.mode === 1) return 'ec_monk_tell';
      if (this.mode === 2) return 'ec_monk_throw';
      if (this.t % 130 < 8) return 'ec_monk4';
      const s = this.sw * this.dir; return s > 0.4 ? 'ec_monk1' : s < -0.4 ? 'ec_monk3' : 'ec_monk2';
    }
    draw(ctx, cx, cy) {
      if (this.dying) return this.drawFrame(ctx, cx, cy, 'ec_monk_hurt');
      const n = Math.ceil(this.len / 2);
      for (let i = 0; i <= n; i++) {
        const f = i / n, X = Math.round(this.ax + (this.hxp - this.ax) * f - cx), Y = Math.round(this.ay + (this.hyp - this.ay) * f - cy);
        ctx.fillStyle = '#1d6a3a'; ctx.fillRect(X - 1, Y, 3, 2); ctx.fillStyle = '#4cb43a'; ctx.fillRect(X - 1, Y, 1, 2);
        if (i % 6 === 3) { ctx.fillStyle = '#1d6a3a'; ctx.fillRect(X + (i % 12 === 3 ? 2 : -4), Y, 3, 2); ctx.fillStyle = '#b8f06a'; ctx.fillRect(X + (i % 12 === 3 ? 2 : -3), Y, 2, 1); }
      }
      A.draw(ctx, this.frameName(), Math.round(this.hxp - cx), Math.round(this.hyp - cy - 1), { flip: this.dir < 0, sil: sil(this) });
    }
  }

  // Bogglob: big mud slime. Any hit splits it into two hopping globlets.
  class Hopper extends Enemy {
    hop(vy, vx, wait) {
      const L = this.level;
      if (this.land > 0) this.land--;
      if (this.onGround) {
        this.vx = 0; this.wait--;
        if (this.wait <= 0) {
          this.facePlayer();
          const fx = this.cx + this.dir * (vx * 30);
          const safe = J.phys.groundAhead(L.room, fx, this.y + this.h + 2) || J.phys.groundAhead(L.room, fx, this.y + this.h + 18);
          this.vy = vy; this.vx = safe ? this.dir * vx : 0; this.wait = wait; this.onGround = false; L.dust(this.cx, this.y + this.h, 3);
        }
      } else { J.phys.moveX(this, L.room, L); if (this.hitWall) { this.dir *= -1; this.vx = this.dir * 0.6; } }
      const v = this.vx; this.vy = Math.min(this.vy + 0.3, 6); J.phys.moveY(this, L.room, L); this.vx = v;
      if (this.justLanded) { this.land = 9; L.dust(this.cx, this.y + this.h, 3); }
    }
  }
  class Bogglob extends Hopper {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'bogglob', w: 22, h: 16, frames: F4('ec_glob'), animRate: 9, score: 200 }); this.wait = 50 + (x % 40); this.land = 0; void o; }
    think() { this.hop(-4.6, 1.0, 92); }
    frameName() { if (this.dying) return 'ec_glob_hurt'; if (!this.onGround) return this.vy < 1 ? 'ec_glob_air' : 'ec_glob3'; if (this.land > 0 || this.wait < 14) return 'ec_glob_squat'; return super.frameName(); }
    hit(kind, src) {
      if (this.dying || this.dead) return 'pass';
      if (kind === 'ice' || kind === 'bump' || kind === 'shell' || hard(kind)) return super.hit(kind, src);
      const L = this.level;
      this.dead = true; J.audio.play('pop'); J.audio.play('stomp'); L.popScore(this.cx, this.y, this.score);
      L.particles.burst(this.cx, this.cy, 14, { color: ['#7a5a34', '#a8884a', '#4a3424'], speed: 2.6, life: 26, size: 2, g: 0.2 });
      L.particles.add({ type: 'sprite', sprite: 'ec_glob_hurt', x: this.cx, y: this.y + this.h, life: 8, fade: true });
      for (const d of [-1, 1]) {
        const g = new Globlet(L, 0, 0, { args: [] });
        g.x = this.cx + d * 6 - g.w / 2; g.y = this.y + 4; g.vy = -4.2; g.vx = d * 1.3; g.dir = d; g.grace = 26; g.onGround = false; g.awake = true; g.wait = 30 + (d > 0 ? 12 : 0);
        L.add(g);
      }
      return 'hit';
    }
  }
  class Globlet extends Hopper {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'globlet', w: 10, h: 8, frames: F4('ec_globlet'), animRate: 7, flat: 'ec_globlet_flat', score: 100 }); this.wait = 30; this.land = 0; this.grace = 0; void o; }
    think() { if (this.grace > 0) { this.grace--; this.harmful = this.grace === 0; } this.hop(-3.5, 1.15, 44); }
    frameName() { if (!this.onGround) return 'ec_globlet_air'; if (this.land > 0 || this.wait < 8) return 'ec_globlet2'; return super.frameName(); }
  }

  // Fuzzpede: crawls along ceilings, drops on Jamie as a ball, sits dazed, then walks the floor.
  class Fuzzpede extends Walker {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'fuzzpede', w: 20, h: 10, frames: F4('ec_fuzz'), animRate: 8, speed: 0.45, flat: 'ec_fuzz_flat', edgeTurn: true, score: 200 });
      this.mode = o.args.includes('floor') ? 3 : 0; this.mt = 0;
      if (this.mode === 0) { this.y = y; this.gravity = false; }
    }
    think() {
      const L = this.level, p = this.p, room = L.room; this.mt++;
      if (this.mode === 0) {
        const nx = this.dir > 0 ? this.x + this.w + 1 : this.x - 1;
        if (!solidAt(room, this.cx, this.y - 2)) { this.mode = 2; this.gravity = true; return; }
        if (solidAt(room, nx, this.cy) || !solidAt(room, nx, this.y - 2)) this.dir *= -1; else this.x += this.dir * this.speed;
        if (playerAlive(p) && Math.abs(p.cx - this.cx) < 24 && p.y > this.y && p.y - this.y < 150) { this.mode = 1; this.mt = 0; J.audio.play('tick'); }
      } else if (this.mode === 1) {            // 0.45 s wiggle before letting go
        if (this.mt === 12) J.audio.play('tick');
        if (this.mt > 27) { this.mode = 2; this.gravity = true; this.vy = 0; J.audio.play('flap'); }
      } else if (this.mode === 2) {
        this.vx = 0; this.fall();
        if (this.onGround) { this.mode = 4; this.mt = 0; L.dust(this.cx, this.y + this.h, 5); J.audio.play('land'); }
      } else if (this.mode === 4) { this.vx = 0; this.fall(); if (this.mt > 60) { this.mode = 3; this.facePlayer(); } }
      else this.walk();
    }
    frameName() {
      if (this.dying) return 'ec_fuzz_dizzy';
      if (this.mode === 1) return 'ec_fuzz_tell';
      if (this.mode === 2) return 'ec_fuzz_ball' + (1 + Math.floor(this.t / 3) % 4);
      if (this.mode === 4) return 'ec_fuzz_dizzy';
      return super.frameName();
    }
    draw(ctx, cx, cy) {
      if (this.mode > 1 || this.dying || this.flatT > 0) { if (this.mode === 4 && !this.dying && !this.flatT) return this.drawFrame(ctx, cx, cy, this.frameName(), { oy: 1 }); return super.draw(ctx, cx, cy); }
      const X = Math.round(this.cx - cx) + (this.mode === 1 ? (this.mt % 4 < 2 ? 1 : -1) : 0), Y = Math.round(this.y - cy) - 1;
      ctx.save(); ctx.translate(X, Y); ctx.scale(1, -1);
      A.draw(ctx, this.frameName(), 0, 0, { flip: this.dir < 0, sil: sil(this) });
      ctx.restore();
    }
  }

  // Puffseed: harmless dandelion that keeps floating up from its root. One springy bounce, then it pops.
  class Puffseed extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'puffseed', w: 18, h: 10, frames: F4('ec_puff'), animRate: 10, gravity: false, harmful: false, score: 100 });
      const n = nums(o);
      this.ox = this.x; this.oy = this.y - 12; this.rise = (n[0] || 6) * TS; this.mode = 0; this.mt = -Math.round((n[1] || 0) * 30); this.sq = 0;
    }
    get hidden() { return this.mode === 2 || this.mt < 0; }
    think() {
      this.mt++;
      if (this.sq > 0) this.sq--;
      if (this.mode === 0) {
        if (this.mt < 0) return;
        this.y = this.oy - this.mt * 0.42; this.x = this.ox + Math.sin(this.t * 0.05) * 3;
        if (this.mt * 0.42 >= this.rise) this.pop();
      } else if (this.mode === 1) { if (this.mt > 14) { this.mode = 2; this.mt = 0; } }
      else if (this.mt > 44) { this.mode = 0; this.mt = 0; this.y = this.oy; this.x = this.ox; }
    }
    pop() {
      if (this.mode !== 0) return;
      this.mode = 1; this.mt = 0;
      if (this.onScreen()) { J.audio.play('pop'); for (let i = 0; i < 7; i++) this.level.particles.add({ x: this.cx + J.rr(-8, 8), y: this.cy + J.rr(-5, 3), vx: J.rr(-0.7, 0.7), vy: J.rr(-0.6, 0.1), g: 0.01, drag: 0.97, life: 50, color: J.pick(['#ffffff', '#e4ecff']), size: 2, fade: true }); }
    }
    contact() {
      const p = this.p, L = this.level;
      if (this.mode !== 0 || this.mt < 8 || !playerAlive(p) || !J.overlap(this, p)) return;
      if (p.vy > 0 && p.prevBottom <= this.y + 7 + Math.max(0, p.vy)) {
        stompBounce(p, L, this.cx, this.y);
        p.vy = J.input.held.jump ? -9.3 : -7; J.audio.play('spring'); this.sq = 6; this.pop();
      }
    }
    hit(kind, src) { if (this.hidden || this.mode !== 0) return 'pass'; if (kind === 'ice') return super.hit(kind, src); this.level.popScore(this.cx, this.y, this.score); this.pop(); return 'hit'; }
    frameName() { return this.mode === 1 ? (this.sq > 0 ? 'ec_puff_squash' : 'ec_puff_pop') : super.frameName(); }
    draw(ctx, cx, cy) {
      if (this.hidden) return;
      const grow = this.mode === 0 && this.mt < 12 ? 0.4 + this.mt * 0.05 : 1;
      A.draw(ctx, this.frameName(), Math.round(this.cx - cx), Math.round(this.y + this.h + 14 - cy), grow < 1 ? { sx: grow, sy: grow } : {});
    }
  }

  // Tiki Stomper: 3-hit heavy. Its burning crown shrugs everything off; the leap-slam snuffs the flames for a moment.
  class Tiki extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'tiki', w: 18, h: 25, frames: F4('ec_tiki'), animRate: 7, hp: 3, score: 800, spiky: true, stompable: false, fireproof: true, light: 36 });
      this.mode = 0; this.mt = 30; void o;
    }
    lit(on) { this.spiky = on; this.stompable = !on; this.fireproof = on; this.light = on ? 36 : 0; }
    think() {
      const L = this.level, p = this.p; this.mt++;
      const dx = p.cx - this.cx;
      if (this.mode === 0) {                   // stalk
        this.facePlayer();
        const fx = this.dir > 0 ? this.x + this.w + 2 : this.x - 2;
        this.vx = Math.abs(dx) > 12 && J.phys.groundAhead(L.room, fx, this.y + this.h + 2) ? this.dir * 0.28 : 0;
        J.phys.moveX(this, L.room, L); this.fall();
        if (this.mt > 110 && this.onGround && Math.abs(dx) < 150 && playerAlive(p)) { this.mode = 1; this.mt = 0; J.audio.play('step'); }
      } else if (this.mode === 1) {            // crouch: 0.55 s
        this.vx = 0; this.fall();
        if (this.mt % 8 === 0) { L.dust(this.cx - 8, this.y + this.h, 1, -1); L.dust(this.cx + 8, this.y + this.h, 1, 1); }
        if (this.mt === 16) J.audio.play('step');
        if (this.mt >= 33) {
          let vx = J.clamp(dx / 42, -1.5, 1.5);
          if (!J.phys.groundAhead(L.room, this.cx + vx * 42, this.y + this.h + 2)) vx = 0;
          this.vx = vx; this.jvx = vx; this.vy = -6.6; this.onGround = false; this.mode = 2; this.mt = 0; J.audio.play('jump2');
        }
      } else if (this.mode === 2) {            // leap
        this.vx = this.jvx; J.phys.moveX(this, L.room, L); if (this.hitWall) this.jvx = 0; this.fall();
        if (this.onGround && this.mt > 4) {
          this.mode = 3; this.mt = 0; this.lit(false);
          if (this.onScreen()) { L.shake(4, 12); J.audio.play('thud'); }
          L.dust(this.x, this.y + this.h, 5, -1); L.dust(this.x + this.w, this.y + this.h, 5, 1);
          L.add(new Shockwave(L, this.cx - 12, this.y + this.h, -1)); L.add(new Shockwave(L, this.cx + 12, this.y + this.h, 1));
          L.particles.burst(this.cx, this.y - 4, 8, { color: ['#e8e8f4', '#a2a6c8'], speed: 1.2, life: 30, size: 3, fade: true, shrink: true });
        }
      } else if (this.mode === 3) {            // dazed, flames out: the punish window (1.7 s)
        this.vx = 0; this.fall();
        if (this.mt % 12 === 0) L.particles.add({ x: this.cx + J.rr(-6, 6), y: this.y - 3, vy: -0.5, life: 26, color: '#c8c8e0', size: 2, fade: true });
        if (this.mt > 100) this.reignite();
      } else { this.vx = 0; this.fall(); if (this.mt > 26) this.reignite(); }
    }
    reignite() {
      this.lit(true); this.mode = 0; this.mt = 50;
      if (this.onScreen()) J.audio.play('fire');
      this.level.particles.burst(this.cx, this.y - 2, 10, { color: ['#ffd23a', '#ff8a2a', '#e8343c'], speed: 2, angle: -Math.PI / 2, spread: 1.6, life: 20, size: 2, fade: true });
    }
    hit(kind, src) { if (this.spiky && !tough(kind)) return clink(this); return super.hit(kind, src); }
    onHurt() { this.mode = 4; this.mt = 0; this.level.shake(2, 6); }
    frameName() {
      if (this.dying) return 'ec_tiki_hurt';
      if (this.mode === 1) return 'ec_tiki_tell';
      if (this.mode === 2) return 'ec_tiki_air';
      if (this.mode === 3) return Math.floor(this.t / 10) % 2 ? 'ec_tiki_dizzy1' : 'ec_tiki_dizzy2';
      if (this.mode === 4) return 'ec_tiki_hurt';
      return super.frameName();
    }
    draw(ctx, cx, cy) {
      const o = {};
      if (this.mode === 1) o.ox = this.mt % 4 < 2 ? 1 : -1;
      if (this.mode === 3 && this.mt < 8) { o.sx = 1.15; o.sy = 0.85; }
      this.drawFrame(ctx, cx, cy, this.frameName(), o);
    }
  }

  // =====================================================================================
  //                                   WORLD 4: SPOOKMOOR
  // =====================================================================================

  // Shygeist: creeps up behind Jamie; hides its face (and cannot be hit) while he looks at it.
  class Shygeist extends Enemy {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'shygeist', w: 16, h: 17, frames: F4('ec_shy'), animRate: 7, gravity: false, score: 400 }); this.shy = false; this.un = 0; this.a = 1; void o; }
    think() {
      const p = this.p, dx = p.cx - this.cx, dy = pcy(p) - this.cy, d = Math.hypot(dx, dy) || 1;
      this.looked = playerAlive(p) && Math.abs(dx) > 4 && J.sign(-dx) === p.facing;
      if (this.looked) { if (!this.shy && this.onScreen()) J.audio.play('move'); this.shy = true; this.un = 16; } else if (this.un > 0) this.un--; else this.shy = false;
      this.stompable = !this.shy;
      this.facePlayer();
      if (!this.shy && d < 240) { this.vx = J.clamp(this.vx + dx / d * 0.05, -0.95, 0.95); this.vy = J.clamp(this.vy + dy / d * 0.05, -0.8, 0.8); }
      else { this.vx *= 0.8; this.vy *= 0.8; }
      this.x += this.vx; this.y += this.vy + Math.sin(this.t * 0.08) * 0.25;
      this.a += ((this.shy ? 0.78 : 1) - this.a) * 0.2; // see-through while shy, but never below ~78%
    }
    hit(k, s) { if (this.shy && !tough(k)) return 'pass'; return super.hit(k, s); }
    frameName() { if (this.dying) return 'ec_shy_hurt'; if (!this.shy) return super.frameName(); if (!this.looked) return 'ec_shy_peek'; return Math.floor(this.t / 14) % 2 ? 'ec_shy_hide1' : 'ec_shy_hide2'; }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      const n = this.frameName(), o = { oy: 3, ox: this.shy && this.looked ? (this.t % 6 < 3 ? 0 : 1) : 0 };
      ctx.globalAlpha = this.a; this.drawFrame(ctx, cx, cy, n, o); ctx.globalAlpha = 1;
      if (this.a < 0.99 && !(this.flash > 0) && A.defs[n + '_ol']) this.spr(ctx, n + '_ol', cx, cy, Object.assign({ flip: this.dir < 0 }, o)); // a solid outline on top
    }
  }

  // Jack-o'-Trot: pumpkin walker. Wherever it is squashed, a witch-flame burns for a few seconds.
  class WitchFlame extends Ent {
    constructor(level, x, y) { super(level, x - 4, y - 10, 8, 10); this.light = 40; this.life = 230; this.alwaysAwake = true; }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      this.vy = Math.min(this.vy + 0.3, 5); J.phys.moveY(this, L.room, L);
      if (this.t > this.life || this.y > L.room.pxH || wetAt(L.room, this.cx, this.y + this.h - 2)) { this.dead = true; return; }
      if (this.t > 26 && this.t < this.life - 20 && playerAlive(p) && J.overlap(this, p)) p.hurt(this);
      if (this.t % 6 === 0 && this.onScreen()) L.particles.add({ x: this.cx + J.rr(-3, 3), y: this.y, vy: -0.7, life: 18, color: J.pick(['#c0ffb0', '#4ad87a']), size: 1, fade: true });
    }
    draw(ctx, cx, cy) {
      const small = this.t < 26 || this.t > this.life - 20;
      if (this.t > this.life - 20 && this.t % 4 < 2) return;
      this.spr(ctx, small ? 'ec_wflame_out' : 'ec_wflame' + (1 + Math.floor(this.t / 6) % 3), cx, cy, {});
    }
  }
  class Jacko extends Walker {
    constructor(l, x, y, o) { super(l, x, y, { kind: 'jacko', w: 16, h: 15, frames: F4('ec_jack'), animRate: 8, speed: 0.5, flat: 'ec_jack_flat', edgeTurn: !!o.edge, score: 200, light: 26 }); this.hopT = 0; }
    think() {
      // a little startled hop when Jamie gets close in front of it
      const p = this.p;
      if (this.hopT > 0) this.hopT--;
      if (this.onGround && this.hopT === 0 && Math.abs(p.cx - this.cx) < 44 && Math.abs(pcy(p) - this.cy) < 30 && J.sign(p.cx - this.cx) === this.dir) { this.vy = -3.2; this.hopT = 120; this.onGround = false; }
      this.walk();
    }
    frameName() { return this.dying ? 'ec_jack_hurt' : this.onGround ? super.frameName() : 'ec_jack_tell'; }
    onDie(kind) { if (kind === 'ice') return; const L = this.level; L.add(new WitchFlame(L, this.cx, this.y + this.h)); if (this.onScreen()) J.audio.play('fire'); }
  }

  // Grave Grabber: a mound that tunnels after Jamie's feet, rumbles, then a hand bursts up.
  class Grabber extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'grabber', w: 12, h: 1, frames: F4('ec_grab'), animRate: 7, gravity: false, score: 300, harmful: false });
      this.groundY = y + 16; this.ox = this.x; this.range = (nums(o)[0] || 6) * TS; this.rise = 0; this.mode = 0; this.mt = 0; this.y = this.groundY - 1;
    }
    think() {
      const p = this.p, L = this.level, room = L.room; this.mt++;
      if (this.mode === 0) {
        const dx = p.cx - this.cx; this.moving = false;
        if (Math.abs(dx) > 3 && Math.abs(dx) < 230) {
          const s = J.sign(dx) * 1.15, nx = this.cx + s + J.sign(dx) * 7;
          if (Math.abs(this.x + s - this.ox) <= this.range && solidAt(room, nx, this.groundY + 2) && !solidAt(room, nx, this.groundY - 2)) { this.x += s; this.moving = true; }
        }
        if (this.moving && this.mt % 5 === 0 && this.onScreen()) L.particles.add({ x: this.cx + J.rr(-6, 6), y: this.groundY - 2, vx: J.rr(-0.5, 0.5), vy: -1.2, g: 0.15, life: 14, color: J.pick(['#7a5a34', '#a8884a']), size: 2 });
        if (this.mt > 50 && playerAlive(p) && Math.abs(dx) < 10 && Math.abs(p.bottom - this.groundY) < 56) { this.mode = 1; this.mt = 0; J.audio.play('crumble'); }
      } else if (this.mode === 1) {            // rumble: 0.55 s to step away
        if (this.mt % 3 === 0) L.particles.add({ x: this.cx + J.rr(-8, 8), y: this.groundY - 2, vx: J.rr(-0.8, 0.8), vy: J.rr(-2.2, -1), g: 0.18, life: 16, color: J.pick(['#7a5a34', '#a8884a', '#4a3424']), size: 2 });
        if (this.mt === 16) J.audio.play('crumble');
        if (this.mt >= 33) { this.mode = 2; this.mt = 0; J.audio.play('pop'); }
      } else if (this.mode === 2) { this.rise = Math.min(26, this.rise + 4.5); if (this.rise >= 26) { this.mode = 3; this.mt = 0; } }
      else if (this.mode === 3) { if (this.mt > 75) this.mode = 4; }
      else { this.rise = Math.max(0, this.rise - 1.5); if (this.rise === 0) { this.mode = 0; this.mt = 0; } }
      this.h = Math.max(1, this.rise); this.y = this.groundY - this.h; this.harmful = this.rise > 6;
    }
    contact() { if (this.rise > 6) super.contact(); }
    hit(k, s) { if (this.rise < 6 && k !== 'pound' && !tough(k)) return 'pass'; return super.hit(k, s); }
    frameName() { if (this.dying) return 'ec_grab_curl'; if (this.mode === 4) return 'ec_grab_fist'; if (this.mode === 3 && this.mt > 50) return 'ec_grab_curl'; return super.frameName(); }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      const X = Math.round(this.cx - cx), Y = Math.round(this.groundY - cy);
      if (this.rise > 0) {
        ctx.save(); ctx.beginPath(); ctx.rect(X - 20, Y - 44, 40, 44); ctx.clip();
        A.draw(ctx, this.frameName(), X, Y + 32 - Math.round(this.rise), { flip: this.dir < 0, sil: sil(this) });
        ctx.restore();
      }
      const busy = this.moving || this.mode === 1;
      A.draw(ctx, 'ec_mound' + (busy ? 1 + Math.floor(this.t / 4) % 4 : this.rise > 0 ? 4 : 1), X + (this.mode === 1 ? (this.mt % 4 < 2 ? 1 : -1) : 0), Y + 1, {});
    }
  }

  // Mr. Vanish: pops in near Jamie, fans three cards, lingers a moment, vanishes again. 2 hits.
  class Vanish extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'vanish', w: 16, h: 24, frames: F4('ec_van'), animRate: 8, gravity: false, hp: 2, score: 600 });
      this.hx = this.x; this.hy = this.y; this.leash = (nums(o)[0] || 10) * TS; this.mode = 1; this.mt = 0;
    }
    get solid2() { return this.mode >= 1 && this.mode <= 4; }
    think() {
      const p = this.p, L = this.level; this.mt++;
      this.harmful = this.solid2; this.facePlayer();
      const dx = p.cx - this.cx;
      if (this.mode === 0) { if (this.mt > 18) { this.mode = 1; this.mt = 0; } }
      else if (this.mode === 1) { if (this.mt > 46) { if (Math.abs(dx) < 210 && playerAlive(p) && this.onScreen()) { this.mode = 2; this.mt = 0; J.audio.play('tick'); } else this.mt = 0; } }
      else if (this.mode === 2) {              // cards fanned overhead: 0.55 s
        if (this.mt % 6 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.cx + this.dir * 11 + J.rr(-4, 4), y: this.y - 6 + J.rr(-4, 4), life: 12, fade: true });
        if (this.mt === 17) J.audio.play('tick');
        if (this.mt >= 33) {
          const a0 = Math.atan2(pcy(p) - (this.y + 6), dx);
          for (const da of [-0.32, 0, 0.32]) L.add(new EShot(L, this.cx + this.dir * 10, this.y + 4, Math.cos(a0 + da) * 2, Math.sin(a0 + da) * 2, { w: 6, h: 8, frames: ['ec_card1', 'ec_card2', 'ec_card3', 'ec_card2'], ghost: true, life: 150, trail: ['#ffffff', '#d6a8ff'] }));
          J.audio.play('yoyo'); this.mode = 3; this.mt = 0;
        }
      } else if (this.mode === 3) { if (this.mt > 18) { this.mode = 4; this.mt = 0; } }
      else if (this.mode === 4) { if (this.mt > 64) this.poof(); }
      else if (this.mode === 5) { if (this.mt > 16) { this.mode = 6; this.mt = 0; } }
      else if (this.mt > 50) { this.teleport(); this.mode = 0; this.mt = 0; if (this.onScreen()) J.audio.play('magnet'); }
      this.bob = Math.round(Math.sin(this.t * 0.07) * 2);
    }
    poof() { if (this.mode === 5 || this.mode === 6) return; this.mode = 5; this.mt = 0; if (this.onScreen()) J.audio.play('pop'); }
    teleport() {
      const p = this.p, room = this.level.room;
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1, tx = p.cx + side * J.rr(64, 112) * (Math.random() < 0.5 || i > 5 ? 1 : -1), ty = p.y - J.rr(4, 30);
        if (Math.abs(tx - this.hx) > this.leash || tx < 16 || tx > room.pxW - 16 || ty < 8) continue;
        if (solidAt(room, tx - 8, ty) || solidAt(room, tx + 8, ty) || solidAt(room, tx - 8, ty + 23) || solidAt(room, tx + 8, ty + 23) || solidAt(room, tx, ty + 12)) continue;
        this.x = tx - this.w / 2; this.y = ty; return;
      }
      this.x = this.hx; this.y = this.hy;
    }
    contact() { if (this.solid2) super.contact(); }
    hit(k, s) { if (!this.solid2) return 'pass'; return super.hit(k, s); }
    onHurt() { this.poof(); }
    frameName() { if (this.flash > 0 || this.dying) return 'ec_van_hurt'; if (this.mode === 2) return 'ec_van_tell'; if (this.mode === 3) return 'ec_van_throw'; return super.frameName(); }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      if (this.mode === 6) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      if (this.mode === 0 || this.mode === 5) {
        const k = this.mode === 0 ? this.mt / 18 : 1 - this.mt / 16;      // 0 = gone, 1 = here
        if (k > 0.45) { ctx.globalAlpha = Math.min(1, (k - 0.45) * 2); this.drawFrame(ctx, cx, cy, this.frames[0], { oy: 6 }); ctx.globalAlpha = 1; }
        A.draw(ctx, k < 0.3 ? 'ec_poof3' : k < 0.65 ? 'ec_poof2' : 'ec_poof1', X, Y, { alpha: k > 0.65 ? 1 - (k - 0.65) * 2.6 : 1 });
        return;
      }
      this.drawFrame(ctx, cx, cy, this.frameName(), { oy: 6 + (this.bob || 0) });
    }
  }

  // Bonestack: a tottering stack of skulls. Each hit knocks the top one off; the last skull panics and runs.
  class Bonestack extends Walker {
    constructor(l, x, y, o) {
      const n = J.clamp(Math.round(nums(o)[0] || 3), 1, 4);
      super(l, x, y, { kind: 'bonestack', w: 14, h: 13 * n + 1, frames: F4('ec_skull_solo'), animRate: 7, speed: 0.3 + (3 - n) * 0.25, hp: n, edgeTurn: true, score: 300 });
    }
    onHurt() {
      const L = this.level;
      L.particles.add({ type: 'sprite', sprite: 'ec_skull_hurt', x: this.cx, y: this.y + 16, vx: -this.dir * 1.6, vy: -4, g: 0.3, life: 44, fade: true });
      L.particles.burst(this.cx, this.y + 6, 6, { color: ['#ffffff', '#e4dece', '#8e86b0'], speed: 2, life: 18, size: 2, g: 0.2 });
      this.h -= 13; this.y += 13; this.speed += 0.25; J.audio.play('break');
    }
    think() { this.walk(); if (this.hp === 1 && this.onGround && this.t % 36 === 0) { this.vy = -2.8; this.onGround = false; } }
    frameName() { return this.dying ? 'ec_skull_hurt' : this.frames[Math.floor(this.t / this.animRate) % 4]; }
    draw(ctx, cx, cy) {
      if (this.dying || this.flatT > 0) return super.draw(ctx, cx, cy);
      const n = this.hp, f = Math.floor(this.t / this.animRate) % 4, step = f % 2 ? -1 : 0;
      if (n === 1) return this.drawFrame(ctx, cx, cy, 'ec_skull_solo' + (f + 1), {});
      for (let i = 0; i < n; i++) {
        const chat = Math.floor((this.t + i * 9) / 12) % 3 === 0;
        const name = i === 0 ? 'ec_skull_walk' + (f + 1) : i === n - 1 ? (Math.floor(this.t / 9) % 2 ? 'ec_skull_top1' : 'ec_skull_top2') : chat ? 'ec_skull2' : 'ec_skull1';
        this.drawFrame(ctx, cx, cy, name, { ox: i ? Math.round(Math.sin(this.t * 0.09 + i * 1.1) * i * 1.3) : 0, oy: i ? -i * 13 + 3 + step : 0 });
      }
    }
  }

  // Cuckoo Clock: ticks, glares, then punches a spring-loaded bird out sideways. Bop the bird to break the clock.
  class ClockHusk extends Ent {
    constructor(level, x, y, dir) { super(level, x - 9, y - 30, 18, 30); this.bx = x; this.by = y; this.dir = dir; this.layer = 'back'; }
    update() { this.t++; if (this.t % 40 === 0 && this.onScreen()) this.level.particles.add({ x: this.bx + J.rr(-4, 4), y: this.by - 26, vy: -0.5, life: 30, color: '#c8c8e0', size: 2, fade: true }); }
    draw(ctx, cx, cy) { A.draw(ctx, 'ec_clock_broke', Math.round(this.bx - cx), Math.round(this.by - cy), { flip: this.dir < 0 }); }
  }
  class Cuckoo extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'cuckoo', w: 14, h: 11, frames: ['ec_cuckoo1'], gravity: false, score: 500, harmful: false });
      const n = nums(o);
      this.bx = x + 8; this.by = y + 16; this.reach = (n[0] || 3) * TS; this.mt = Math.round((n[1] || 0) * 30); this.ext = 0; this.mode = 0;
      if (o.args.includes('r')) this.dir = 1;
      this.seat();
    }
    seat() { this.x = this.bx + this.dir * (15 + this.ext) - 7; this.y = this.by - 20; }
    think() {
      this.mt++;
      if (this.floor === undefined) this.floor = solidAt(this.level.room, this.bx, this.by + 4);   // standing on the floor, or hung on a wall
      const vis = this.onScreen(40);
      if (this.mode === 0) { if (this.mt % 30 === 0 && vis) J.audio.play('tick'); if (this.mt >= 110) { this.mode = 1; this.mt = 0; if (vis) J.audio.play('door'); } }
      else if (this.mode === 1) { if (this.mt % 8 === 0 && vis) J.audio.play('tick'); if (this.mt > 34) { this.mode = 2; this.mt = 0; if (vis) J.audio.play('spring'); } }   // 0.55 s glare
      else if (this.mode === 2) { this.ext = Math.min(this.reach, this.ext + this.reach / 7); if (this.ext >= this.reach) { this.mode = 3; this.mt = 0; } }
      else if (this.mode === 3) { if (this.mt % 20 === 1 && vis) J.audio.play('select'); if (this.mt > 56) this.mode = 4; }
      else { this.ext = Math.max(0, this.ext - this.reach / 24); if (this.ext === 0) { this.mode = 0; this.mt = 0; } }
      this.seat(); this.harmful = this.ext > 6;
    }
    contact() { if (this.ext > 6) super.contact(); }
    hit(k, s) { if (this.ext <= 6 && k !== 'pound' && !tough(k)) return 'block'; return super.hit(k, s); }
    onDie() {
      const L = this.level; L.add(new ClockHusk(L, this.bx, this.by, this.dir)); J.audio.play('break');
      L.particles.burst(this.bx, this.by - 16, 10, { color: ['#a2a6c8', '#ffc93a', '#96562c'], speed: 2.6, life: 30, size: 2, g: 0.2 });
    }
    frameName() { return this.dying ? 'ec_cuckoo_dizzy' : this.mode === 3 && Math.floor(this.mt / 8) % 2 ? 'ec_cuckoo2' : 'ec_cuckoo1'; }
    draw(ctx, cx, cy) {
      if (this.dying) return super.draw(ctx, cx, cy);
      const X = Math.round(this.bx - cx), Y = Math.round(this.by - cy), d = this.dir;
      const a = Math.sin(this.t * 0.105) * 0.55, shake = this.mode === 1 ? (this.mt % 4 < 2 ? 1 : -1) : 0;
      if (!this.floor) {                       // wall clock: the pendulum hangs below the case
        const px = X + Math.round(Math.sin(a) * 10), py = Y + Math.round(Math.cos(a) * 10);
        ctx.fillStyle = '#2a1631'; for (let k = 0; k < 5; k++) ctx.fillRect(X + Math.round((px - X) * k / 5), Y + Math.round((py - Y) * k / 5), 1, 2);
        A.draw(ctx, 'ec_pend', px, py, {});
      }
      A.draw(ctx, this.mode === 0 ? 'ec_clock' : this.mode === 1 ? 'ec_clock_tell' : 'ec_clock_open', X + shake, Y, { flip: d < 0 });
      if (this.floor) {                        // standing clock: a little brass pendulum swings across the lower panel
        const px = X + shake + Math.round(Math.sin(a) * 4);
        ctx.fillStyle = '#2a1631'; ctx.fillRect(X + shake, Y - 10, 1, 1); ctx.fillRect(Math.round((X + shake + px) / 2), Y - 9, 1, 2);
        ctx.fillRect(px - 2, Y - 8, 5, 4); ctx.fillStyle = '#ffc93a'; ctx.fillRect(px - 1, Y - 7, 3, 2); ctx.fillStyle = '#fff0a0'; ctx.fillRect(px - 1, Y - 7, 1, 1);
      }
      if (this.ext > 2) {
        const hy = Y - 14, x0 = X + d * 12;
        for (let k = 0; k < this.ext - 2; k += 2) { const tri = Math.abs((k % 8) - 4) - 2; ctx.fillStyle = '#2a1631'; ctx.fillRect(x0 + d * k - 1, hy + tri - 1, 3, 3); ctx.fillStyle = k % 8 < 4 ? '#eef0ff' : '#a2a6c8'; ctx.fillRect(x0 + d * k, hy + tri, 1, 1); }
        const bob = this.mode === 3 ? Math.round(Math.sin(this.mt * 0.5) * 1.5 * Math.max(0, 1 - this.mt / 30)) : 0;
        A.draw(ctx, this.frameName(), Math.round(this.cx - cx), Math.round(this.y + this.h + 2 - cy) + bob, { flip: d < 0, sil: sil(this) });
      }
    }
  }

  // Opera Masks: a tethered pair circling each other. Only the laughing one can be hurt, and they trade faces.
  class Masks extends Enemy {
    constructor(l, x, y, o) {
      super(l, x, y, { kind: 'masks', w: 14, h: 16, frames: ['ec_mask_joy1'], gravity: false, score: 500 });
      const n = nums(o), s = o.second;
      this.second = s || null; this.dir = 1;
      this.ox = s ? s.ox : x + 8; this.oy = s ? s.oy : y + 8; this.r = s ? s.r : (n[0] || 2) * TS; this.range = s ? s.range : (n[1] || 0) * TS;
      this.mate = s || null; this.seat();
    }
    seat() {
      const t = this.level.t, a = t * 0.028 + (this.second ? Math.PI : 0), c = this.ox + Math.sin(t * 0.008) * this.range;
      this.x = c + Math.cos(a) * this.r - this.w / 2; this.y = this.oy + Math.sin(a) * this.r * 0.8 - this.h / 2;
    }
    think() {
      const L = this.level, t = L.t;
      if (!this.second && !this.mate) { this.mate = new Masks(L, 0, 0, { args: [], second: this }); this.mate.awake = true; L.add(this.mate); }
      const m = this.mate;
      if (m && m.dying) { this.kill('shell'); return; }
      this.seat();
      const c = t % 360;
      this.woe = (Math.floor(t / 360) % 2 === 1) !== !!this.second;
      this.turn = c >= 320;                    // 0.65 s of spinning before the faces swap
      this.spiky = this.woe; this.stompable = !this.woe;
      if (!this.second && this.onScreen()) { if (c === 320 || c === 334 || c === 348) J.audio.play('tick'); if (c === 0) J.audio.play('door'); }
      if (c === 0 && this.onScreen()) L.sparkle(this.cx, this.cy, 5, this.woe ? ['#ffffff', '#a8d0ff'] : ['#ffffff', '#ffe680']);
    }
    hit(k, s) { if (this.woe && !tough(k)) return clink(this); return super.hit(k, s); }
    frameName() {
      const b = this.woe ? 'ec_mask_woe' : 'ec_mask_joy';
      if (this.dying) return b + '_hurt';
      if (this.turn && this.level.t % 8 < 4) return b + '_thin';
      return b + (1 + Math.floor((this.level.t + (this.second ? 12 : 0)) / 8) % 4);
    }
    draw(ctx, cx, cy) {
      const m = this.mate;
      if (!this.second && m && !m.dead && !m.dying && !this.dying) {
        for (let k = 1; k < 9; k++) { const f = k / 9; ctx.fillStyle = k % 2 ? '#ff9ad8' : '#ffe27a'; ctx.fillRect(Math.round(this.cx + (m.cx - this.cx) * f - cx) - 1, Math.round(this.cy + (m.cy - this.cy) * f + Math.sin(f * Math.PI) * 6 - cy), 2, 2); }
      }
      this.drawFrame(ctx, cx, cy, this.frameName(), { oy: 6 + Math.round(Math.sin(this.level.t * 0.09 + (this.second ? 2 : 0)) * 1.2) });
    }
  }

  J.registerEnemy('chomper', Chomper);
  J.registerEnemy('voltel', Voltel);
  J.registerEnemy('shellback', Shellback);
  J.registerEnemy('cocomonk', Cocomonk);
  J.registerEnemy('bogglob', Bogglob);
  J.registerEnemy('globlet', Globlet);
  J.registerEnemy('fuzzpede', Fuzzpede);
  J.registerEnemy('puffseed', Puffseed);
  J.registerEnemy('tiki', Tiki);
  J.registerEnemy('shygeist', Shygeist);
  J.registerEnemy('jacko', Jacko);
  J.registerEnemy('grabber', Grabber);
  J.registerEnemy('vanish', Vanish);
  J.registerEnemy('bonestack', Bonestack);
  J.registerEnemy('cuckoo', Cuckoo);
  J.registerEnemy('masks', Masks);
})();
