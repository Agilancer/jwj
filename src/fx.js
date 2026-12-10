'use strict';
/* Extra visual effects: ready-made "juice" built on Level.particles, the camera and Level.flash.
   Every helper takes the Level first and world-pixel coordinates. All are safe to call often:
   particles are pooled and capped, and nothing here allocates per frame while idle.
   Reference: docs/roster/fx.md */
(() => {
  const fx = {};
  const TAU = Math.PI * 2;
  const WARM = ['#ffffff', '#ffe27a', '#ffb040', '#ff7a1e'];
  const PARTY = ['#ff5a6a', '#ffe060', '#5ad0ff', '#9be466', '#ff9ad8', '#ffffff', '#c890ff'];
  const SMOKE = ['#fff6e0', '#e8dcc8', '#c8b8a8'];
  const onScreen = (L, x, y, m = 48) => x > L.cam.x - m && x < L.cam.x + J.view.w + m && y > L.cam.y - m && y < L.cam.y + J.view.h + m;

  // ---- screen level ----
  // fx.flash(level, '#ffffff', 6, 0.6): full-screen flash that steps down over `frames`
  fx.flash = (L, color = '#ffffff', frames = 6, alpha = 0.6) => L.flash(color, frames, alpha);
  // fx.slowmo(level, 40): half-speed world for `frames` ticks (inputs pressed meanwhile are kept)
  fx.slowmo = (L, frames = 30) => L.slowMotion(frames);
  // fx.shake(level, 0.5): add camera trauma (0..1); shake grows with its square and drains by itself
  fx.shake = (L, trauma = 0.4) => L.cam.addTrauma(trauma);
  // fx.punch(level, dx, dy): one-way camera jolt in pixels that springs back
  fx.punch = (L, dx, dy) => L.cam.punch(dx, dy);

  // ---- rings, sparks, puffs ----
  // fx.shockwave(level, x, y, 28, '#ffffff'): fat expanding impact ring
  fx.shockwave = (L, x, y, r = 28, color = '#ffffff', color2) => {
    L.particles.add({ type: 'shock', x, y, r0: 2, r1: r, life: Math.round(10 + r * 0.22), color, color2: color2 || color });
  };
  // fx.hitSpark(level, x, y, '#ffe27a', 1): starburst + a few streaks, for any blow that lands
  fx.hitSpark = (L, x, y, color = '#ffe27a', size = 1) => {
    const pp = L.particles;
    pp.add({ type: 'pow', x, y, size: Math.round(2 + size), color });
    pp.burst(x, y, Math.round(4 + size * 3), { type: 'spark', color: ['#ffffff', color], speed: 2.6 + size, speedMin: 1.2, life: 12, drag: 0.88, len: 2, fade: true });
  };
  // fx.poof(level, x, y, 1, colors): cartoon smoke puff with stars (defeats, vanishings, spawns)
  fx.poof = (L, x, y, size = 1, color = SMOKE) => {
    const pp = L.particles, n = Math.round(5 + size * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.5, s = (0.7 + Math.random() * 0.7) * (0.8 + size * 0.4);
      pp.add({ type: 'smoke', x: x + Math.cos(a) * 3 * size, y: y + Math.sin(a) * 3 * size, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.25, life: 18 + Math.random() * 10, size: 2.5 + size * 1.5, drag: 0.9, color: Array.isArray(color) ? J.pick(color) : color });
    }
    pp.add({ type: 'smoke', x, y, life: 14, size: 3 + size * 2, color: '#ffffff' });
    pp.burst(x, y, Math.round(3 + size * 2), { type: 'star', color: ['#ffffff', '#ffe27a'], speed: 2.4, speedMin: 1.2, life: 24, size: 2, fade: true, drag: 0.9 });
  };
  // fx.rays(level, x, y, 10, colors, speed): long light streaks flying straight out
  fx.rays = (L, x, y, n = 10, color = ['#ffffff', '#8ee0ff'], speed = 5) => {
    const pp = L.particles, a0 = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU, s = speed * (i & 1 ? 1 : 0.7);
      pp.add({ type: 'spark', x: x + Math.cos(a) * 4, y: y + Math.sin(a) * 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 16, drag: 0.9, len: 3, fade: true, color: Array.isArray(color) ? color[i % color.length] : color });
    }
  };
  // fx.explosion(level, x, y, 1): flash of light, fireball smoke, streaks, embers, ring, shake.
  // size ~0.5 (pop) .. 1 (bomb) .. 2.5 (boss); opts: { colors, smoke, quiet (no shake), flash }
  fx.explosion = (L, x, y, size = 1, opts = {}) => {
    const pp = L.particles, cols = opts.colors || WARM, vis = onScreen(L, x, y, 96);
    if (!vis) return;
    pp.add({ type: 'glow', x, y, size: 22 * size + 8, color: cols[2] || cols[0], life: 12, shrink: true, glow: true });
    pp.add({ type: 'pow', x, y, size: Math.round(3 + size * 2), color: cols[1] || '#ffe27a', life: 10 });
    fx.shockwave(L, x, y, 18 + size * 16, '#ffffff', cols[1]);
    // fireball: hot puffs first, smoke after
    const n = Math.round(5 + size * 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, d = Math.random() * 7 * size, s = 0.4 + Math.random() * 1.1 * size;
      pp.add({ type: 'smoke', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.3, life: 14 + Math.random() * 8, size: 3 + size * 2.5, drag: 0.9, color: cols[1 + (i % (cols.length - 1))] });
      pp.add({ type: 'smoke', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * s * 0.7, vy: Math.sin(a) * s * 0.7 - 0.5, g: -0.012, life: 30 + Math.random() * 18, delay: 6 + (i & 3) * 2, size: 3 + size * 2.5, drag: 0.93, color: (opts.smoke || ['#5a4a58', '#3a2c3c', '#7a6a70'])[i % 3] });
    }
    pp.burst(x, y, Math.round(8 + size * 6), { type: 'spark', color: ['#ffffff', cols[1], cols[2]], speed: 3.5 + size * 1.5, speedMin: 1.5, life: 18, drag: 0.9, len: 2, g: 0.06, fade: true });
    pp.burst(x, y, Math.round(4 + size * 4), { type: 'ember', speed: 2.2 + size, speedMin: 0.8, g: 0.05, life: 50, size: 2, drag: 0.96 });
    if (!opts.quiet) { L.cam.addTrauma(Math.min(0.7, 0.22 + size * 0.2)); }
    if (opts.flash || size >= 1.5) L.flash('#fff6d0', 4, Math.min(0.5, 0.15 + size * 0.12));
  };
  // fx.confetti(level, x, y, 24): a popper's burst that flutters down
  fx.confetti = (L, x, y, n = 24, opts = {}) => {
    L.particles.burst(x, y, n, { type: 'confetti', color: opts.colors || PARTY, speed: opts.speed || 4.5, speedMin: 1.5, angle: opts.angle ?? -Math.PI / 2, spread: opts.spread ?? 2.2, life: opts.life || 110, g: 0.05, drag: 0.95, fade: true });
  };
  // fx.confettiRain(level, 60): confetti drifting down across the whole view
  fx.confettiRain = (L, n = 50) => {
    const pp = L.particles;
    for (let i = 0; i < n; i++) pp.add({ type: 'confetti', x: L.cam.x + Math.random() * J.view.w, y: L.cam.y - 6 - Math.random() * 30, vx: J.rr(-0.5, 0.5), vy: J.rr(0.6, 1.4), g: 0.01, drag: 0.99, life: 170 + Math.random() * 80, delay: (Math.random() * 70) | 0, color: J.pick(PARTY), fade: true });
  };
  // fx.fireworks(level, x, y, { color, delay, rise, size }): a rocket climbs `rise` px from (x, y),
  // then bursts: a two-tone shell of streaks, a ring, and late crackling glitter. Bursts that would
  // open above the top of the view are pulled down into it.
  const lighten = {};
  const tint = (c) => lighten[c] || (lighten[c] = /^#[0-9a-f]{6}$/i.test(c) ? J.mixHex(c, '#ffffff', 0.55) : c);
  fx.fireworks = (L, x, y, opts = {}) => {
    const pp = L.particles, color = opts.color || J.pick(['#ff5a6a', '#ffe060', '#5ad0ff', '#9be466', '#ff9ad8', '#c890ff']);
    const size = opts.size || 1, frames = 22;
    let rise = opts.rise ?? 56;
    const top = L.cam.y + 22 + 30 * size;
    if (y - rise < top) { const by = top + Math.random() * 24; y = Math.max(y, by + 24); rise = y - by; }
    const burst = (q) => {
      const bx = q ? q.x : x, by = q ? q.y : y, n = Math.round(24 * size), hi = tint(color);
      pp.add({ type: 'glow', x: bx, y: by, size: 30 * size, color, life: 16, shrink: true, glow: true });
      pp.add({ type: 'pow', x: bx, y: by, size: 3, color: hi });
      fx.shockwave(L, bx, by, 14 * size, '#ffffff', color);
      const a0 = Math.random() * TAU;
      for (let i = 0; i < n; i++) { // outer shell: long streaks in the main colour
        const a = a0 + (i / n) * TAU, s = (2.5 + (i % 3) * 0.25) * size;
        pp.add({ type: 'spark', x: bx, y: by, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.03, drag: 0.955, life: 46 + (i & 3) * 4, len: 2.5, fade: true, color: i % 4 ? color : '#ffffff', glow: (i & 7) === 0 });
      }
      for (let i = 0; i < (n >> 1); i++) { // inner shell: shorter, paler
        const a = a0 + ((i + 0.5) / (n >> 1)) * TAU, s = 1.4 * size;
        pp.add({ type: 'spark', x: bx, y: by, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.03, drag: 0.95, life: 36, len: 2, fade: true, color: hi });
      }
      for (let i = 0; i < Math.round(9 * size); i++) { // crackle: glitter that pops after the shell opens
        const a = Math.random() * TAU, d = (14 + Math.random() * 26) * size;
        pp.add({ type: 'star', x: bx + Math.cos(a) * d, y: by + Math.sin(a) * d, vy: 0.25, life: 18 + (i & 3) * 3, delay: 14 + ((Math.random() * 16) | 0), color: i & 1 ? '#ffffff' : hi, size: 2, fade: true });
      }
      if (onScreen(L, bx, by)) J.audio.play('pop');
    };
    if (rise <= 0) { burst(null); return; }
    pp.add({ type: 'spark', x, y, vx: J.rr(-0.3, 0.3), vy: -(rise / frames) * 1.9, drag: 0.93, life: frames, delay: opts.delay || 0, len: 3, color: '#fff6c0', glow: true, onDone: burst });
  };
  // fx.celebrate(level, x, y): the full show (grand chimes, boss defeats): volleys of fireworks
  // spread over the view near x, a confetti popper at (x, y) and confetti drifting down
  fx.celebrate = (L, x, y, volleys = 6) => {
    const vw = J.view.w, vh = J.view.h, c = L.cam;
    for (let i = 0; i < volleys; i++) {
      const bx = J.clamp(x + J.rr(-110, 90), c.x + 30, c.x + vw - 30), by = c.y + vh * (0.14 + Math.random() * 0.26), rise = 50 + Math.random() * 40;
      fx.fireworks(L, bx, Math.min(c.y + vh - 8, by + rise), { delay: i * 16 + 4, rise, size: 0.9 + Math.random() * 0.45 });
    }
    fx.confetti(L, x, y, 30);
    fx.confettiRain(L, 60);
  };
  // fx.gemBurst(level, x, y, colors): collect burst with rays for gems and other treasures
  fx.gemBurst = (L, x, y, color = ['#ffffff', '#8ee0ff', '#3a8ee8']) => {
    const pp = L.particles;
    pp.add({ type: 'glow', x, y, size: 34, color: color[1], life: 16, shrink: true, glow: true });
    fx.rays(L, x, y, 12, color, 5.5);
    fx.shockwave(L, x, y, 30, '#ffffff', color[1]);
    pp.burst(x, y, 10, { type: 'star', color, speed: 3, speedMin: 1, life: 40, size: 2, fade: true, drag: 0.92 });
    pp.burst(x, y, 6, { type: 'shard', color, speed: 3, speedMin: 1.5, angle: -Math.PI / 2, spread: 2.4, life: 36, size: 3, fade: true });
    L.flash(color[1], 4, 0.22);
  };
  // fx.splash(level, x, surfaceY, 'water', 1): column of droplets, side spray and ripples
  fx.splash = (L, x, y, liquid = 'water', power = 1) => {
    if (!onScreen(L, x, y)) return;
    const pp = L.particles, pal = (J.LIQ && J.LIQ[liquid]) || ['#1e5ab0', '#2e7ad0', '#5ab0f0', '#c8f0ff'];
    const hot = liquid === 'lava', n = Math.round(6 + power * 6);
    for (let i = 0; i < n; i++) { // the column: fast in the middle, slower at the edges
      const u = (i / (n - 1)) * 2 - 1, s = (4.2 - Math.abs(u) * 2.2) * (0.6 + power * 0.45) * (0.8 + Math.random() * 0.3);
      pp.add({ type: hot ? 'ember' : 'spark', x: x + u * 5, y, vx: u * 1.3, vy: -s, g: 0.24, life: 34, len: 1.5, size: hot && i & 1 ? 2 : 1, color: pal[2 + (i & 1)], color2: hot ? pal[2] : null, drag: 0.99 });
    }
    pp.add({ type: 'ripple', x, y: y - 1, r0: 3, r1: 14 + power * 8, life: 20, color: pal[3] });
    pp.add({ type: 'ripple', x, y: y - 1, r0: 1, r1: 9 + power * 5, life: 26, delay: 5, color: pal[2] });
    if (hot) { pp.add({ type: 'glow', x, y, size: 16 + power * 6, color: '#ff7a1e', life: 12, shrink: true, glow: true }); pp.burst(x, y - 2, 3, { type: 'smoke', color: ['#4a2a30', '#6a3a30'], speed: 0.8, angle: -Math.PI / 2, spread: 1.2, life: 30, size: 3, g: -0.01 }); }
    else pp.burst(x, y - 1, Math.round(2 + power * 2), { type: 'smoke', color: [pal[3], '#ffffff'], speed: 1, angle: -Math.PI / 2, spread: 2.4, life: 14, size: 2 });
  };
  // fx.trail(level, x, y, kind, color): one puff of a trail; call every few frames from update().
  // kinds: 'spark' 'fire' 'ice' 'magic' 'smoke' 'star' 'bubble' 'glow'
  fx.trail = (L, x, y, kind = 'spark', color) => {
    const pp = L.particles;
    switch (kind) {
      case 'fire': pp.add({ type: 'ember', x: x + J.rr(-1, 1), y, vx: J.rr(-0.2, 0.2), vy: -0.5, life: 16, size: 2 }); if (Math.random() < 0.3) pp.add({ type: 'smoke', x, y, vy: -0.4, life: 16, size: 2, color: '#5a4a58' }); break;
      case 'ice': pp.add({ type: 'star', x: x + J.rr(-2, 2), y: y + J.rr(-2, 2), life: 14, color: color || '#9fe2f6', size: 1, fade: true }); break;
      case 'magic': pp.add({ type: 'star', x: x + J.rr(-3, 3), y: y + J.rr(-3, 3), vy: -0.2, life: 20, color: color || J.pick(['#c890ff', '#ff9ad8', '#8ee0ff']), size: 2, fade: true, glow: true }); break;
      case 'smoke': pp.add({ type: 'smoke', x, y, vx: J.rr(-0.2, 0.2), vy: -0.3, life: 20, size: 2.5, color: color || '#c8b8a8' }); break;
      case 'star': pp.add({ type: 'star', x, y, life: 16, color: color || '#ffe27a', size: 1, fade: true }); break;
      case 'bubble': pp.add({ type: 'bubble', x, y, vx: J.rr(-0.2, 0.2), vy: -0.3, life: 30, size: Math.random() < 0.5 ? 1 : 2, color: color || '#c8f0ff' }); break;
      case 'glow': pp.add({ type: 'glow', x, y, size: 7, color: color || '#ffd27a', life: 10, shrink: true, glow: true }); break;
      default: pp.add({ type: 'spark', x, y, vx: J.rr(-0.6, 0.6), vy: J.rr(-0.6, 0.6), life: 10, len: 2, color: color || '#ffe27a', fade: true });
    }
  };
  // fx.dustLand(level, x, feetY, w, soft): twin puffs kicked sideways by a landing
  // (soft: one small, short-lived puff per foot, for everyday hops)
  fx.dustLand = (L, x, y, w = 12, soft = false) => {
    const pp = L.particles, h = w / 2;
    if (soft) { for (let s = -1; s <= 1; s += 2) pp.add({ type: 'smoke', x: x + s * h, y: y - 1, vx: s * 0.7, vy: -0.25, drag: 0.86, life: 11, size: 1.6, color: SMOKE[1] }); return; }
    for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 2; k++) pp.add({ type: 'smoke', x: x + s * h, y: y - 1, vx: s * (0.9 + k * 0.6), vy: -0.3 - k * 0.2, drag: 0.88, life: 14 + k * 4, size: 2 + (w > 16 ? 1 : 0), color: SMOKE[k] });
  };
  // fx.glint(level, x, y, size=1): a gleam on something shiny (the level-clear thumbs-up): a white
  // four-point star that snaps open, holds and closes over ~14 frames, plus a few motes
  fx.glint = (L, x, y, size = 1) => {
    const p = L.particles.add({ type: 'glint', x, y, life: 14, size, color: '#fff6c0' });
    if (p) L.particles.burst(x, y, 3 + Math.round(size * 2), { type: 'star', color: ['#ffffff', '#ffe27a'], speed: 1.4, life: 18, size: 1, fade: true, drag: 0.9 });
    return p;
  };

  // ---- lightning between two points ----
  // fx.lightning(level, x0, y0, x1, y1, { color, life, width, forks, quiet }): a jagged, flickering
  // bolt that lasts a few frames (purely visual: deal damage yourself). Lights dark rooms.
  class BoltFx {
    constructor(L, x0, y0, x1, y1, o) {
      this.level = L; this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1;
      this.x = Math.min(x0, x1); this.y = Math.min(y0, y1); this.w = Math.abs(x1 - x0) || 1; this.h = Math.abs(y1 - y0) || 1;
      this.vx = 0; this.vy = 0; this.t = 0; this.dead = false; this.alwaysAwake = true; this.awake = true; this.layer = 'front'; this.noShadow = true;
      this.life = o.life || 10; this.color = o.color || '#9fd8ff'; this.wide = o.width || 1; this.forks = o.forks ?? 1; this.seed = (Math.random() * 1e6) | 0;
      this.light = 70; this.lightColor = this.color; this.glow = false;
    }
    update() { if (++this.t > this.life) this.dead = true; }
    path(ctx, cx, cy, x0, y0, x1, y1, seed, jit, core) {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / 9)), nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1);
      let px = x0, py = y0;
      for (let i = 1; i <= n; i++) {
        const u = i / n, j = i === n ? 0 : (J.hash(seed, i, 5) - 0.5) * jit;
        const qx = x0 + (x1 - x0) * u + nx * j, qy = y0 + (y1 - y0) * u + ny * j;
        const m = Math.max(1, Math.round(Math.max(Math.abs(qx - px), Math.abs(qy - py))));
        for (let k = 0; k <= m; k++) {
          const X = Math.round(px + (qx - px) * k / m - cx), Y = Math.round(py + (qy - py) * k / m - cy);
          if (core) ctx.fillRect(X, Y, 1, 1); else ctx.fillRect(X - this.wide, Y - this.wide, this.wide * 2 + 1, this.wide * 2 + 1);
        }
        px = qx; py = qy;
      }
    }
    draw(ctx, cx, cy) {
      if (this.t > this.life * 0.6 && (this.t & 1)) return; // dying flicker
      const seed = this.seed + (this.t >> 1) * 31;
      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass ? '#ffffff' : this.color;
        this.path(ctx, cx, cy, this.x0, this.y0, this.x1, this.y1, seed, 14, pass);
        for (let f = 0; f < this.forks; f++) { // short forks peel off the trunk
          const u = 0.3 + J.hash(seed, f, 8) * 0.5, bx = this.x0 + (this.x1 - this.x0) * u, by = this.y0 + (this.y1 - this.y0) * u;
          const a = Math.atan2(this.y1 - this.y0, this.x1 - this.x0) + (J.hash(f, seed, 3) - 0.5) * 1.8, l = 14 + J.hash(seed, f, 1) * 18;
          if (!pass) this.path(ctx, cx, cy, bx, by, bx + Math.cos(a) * l, by + Math.sin(a) * l, seed + f * 7 + 3, 8, true);
        }
      }
    }
  }
  fx.lightning = (L, x0, y0, x1, y1, opts = {}) => {
    const b = new BoltFx(L, x0, y0, x1, y1, opts);
    L.add(b);
    const pp = L.particles;
    pp.add({ type: 'glow', x: x1, y: y1, size: 18, color: b.color, life: 10, shrink: true, glow: true });
    pp.add({ type: 'pow', x: x1, y: y1, size: 3, color: b.color });
    pp.burst(x1, y1, 6, { type: 'spark', color: ['#ffffff', b.color], speed: 3, speedMin: 1, life: 14, len: 2, g: 0.1, fade: true });
    if (!opts.quiet) { L.flash('#eaf4ff', 3, 0.25); L.cam.addTrauma(0.2); }
    return b;
  };

  // ---- sounds that belong to an effect ----
  // 'thumbs': the level-clear thumbs-up gleam (a bright C-major "ting" with a shimmer). Registered
  // on the game's SFX table so J.audio.play('thumbs') honours the sound option like any other sfx.
  const SND = {
    thumbs: (t) => {
      const ac = J.audio.ctx && J.audio.ctx(), out = J.audio.sfxOut && J.audio.sfxOut();
      if (!ac || !out) return;
      const tone = (type, at, dur, f0, f1, vol) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, at);
        if (f1) o.frequency.exponentialRampToValueAtTime(f1, at + Math.min(dur, 0.06));
        g.gain.value = 0; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + 0.05);
      };
      const f = J.audio.freq;
      tone('square', t, 0.05, f('G5'), 0, 0.05); // the flick of the wrist
      tone('square', t + 0.045, 0.06, f('C6'), 0, 0.05);
      tone('sine', t + 0.09, 0.9, f('C7') * 0.98, f('C7'), 0.15); // the gleam: a bell-like ping
      tone('sine', t + 0.09, 0.6, f('G7') * 1.004, 0, 0.05);
      tone('triangle', t + 0.09, 0.32, f('C7'), 0, 0.1);
      ['E8', 'G7', 'C8', 'E7'].forEach((n, i) => tone('sine', t + 0.2 + i * 0.055, 0.16, f(n), 0, 0.035)); // glitter tail
    },
  };
  if (J.audio && J.audio.SFX) for (const k in SND) if (!J.audio.SFX[k]) J.audio.SFX[k] = SND[k];

  J.fx = fx;
})();
