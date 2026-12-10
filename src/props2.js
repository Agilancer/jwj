'use strict';
/* New gadgets and props: level entities registered with J.registerSpawn (see docs/roster/props.md).
   Rules they all follow:
   - no per-frame allocation (lists are cached, particles are bounded by the level's pool);
   - a gadget that drives Jamie (rope, barrel, cart, teleporter, gravity zone) puts him in the
     'cutscene' state and owns him through p._ctl; it lets go the moment anything else changes
     his state (a hit, a death, the goal), so they are all safe with enemies around;
   - everything is rebuilt with the level on a respawn, so nothing needs to be reset by hand. */
(() => {
  const TS = J.TILE;
  const { T, SOLID } = J.tiles;
  const A = J.art;
  const { Ent, playerAlive } = J.ent;
  const K = J.PHYS;
  const OUT = '#2a1631';
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const DEG = Math.PI / 180;
  const SPIKES_V = [T.SPIKES_DOWN];

  // ======================= sound (own tiny synth; the SFX table is closed) =======================
  let sndOut = null, sndBuf = null;
  const snd = (fn) => {
    const a = J.audio, c = a && a.ctx && a.ctx();
    if (!c || !a.ready || !J.save.opts.sfx || c.state !== 'running') return;
    if (!sndOut) {
      sndOut = c.createGain(); const bus = a.sfxOut && a.sfxOut(); sndOut.gain.value = bus ? 0.9 : 0.36; sndOut.connect(bus || c.destination);
      sndBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
      const d = sndBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    fn(c, c.currentTime + 0.005);
  };
  const tone = (c, t, type, f0, f1, dur, vol) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sndOut); o.start(t); o.stop(t + dur + 0.05);
  };
  const hiss = (c, t, dur, vol, f0, f1, type = 'bandpass') => {
    const s = c.createBufferSource(); s.buffer = sndBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sndOut); s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.02);
  };
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];
  const S = {
    note: (i) => snd((c, t) => { const f = SCALE[Math.min(i, SCALE.length - 1)]; tone(c, t, 'triangle', f, f, 0.32, 0.4); tone(c, t, 'square', f * 2, f * 2, 0.08, 0.05); }),
    redcoin: (i) => snd((c, t) => { const f = SCALE[Math.min(i, SCALE.length - 1)]; tone(c, t, 'square', f, f, 0.07, 0.12); tone(c, t + 0.07, 'square', f * 1.5, f * 1.5, 0.2, 0.12); }),
    tick: (hi) => snd((c, t) => tone(c, t, 'square', hi ? 1500 : 1000, 0, 0.04, 0.1)),
    blast: () => snd((c, t) => { hiss(c, t, 0.35, 0.7, 900, 120, 'lowpass'); tone(c, t, 'triangle', 220, 50, 0.3, 0.6); tone(c, t, 'square', 500, 1400, 0.12, 0.08); }),
    load: () => snd((c, t) => { tone(c, t, 'triangle', 180, 90, 0.12, 0.5); hiss(c, t, 0.08, 0.2, 500); }),
    boom: () => snd((c, t) => { hiss(c, t, 0.7, 1.0, 700, 60, 'lowpass'); tone(c, t, 'triangle', 150, 30, 0.6, 0.9); tone(c, t + 0.02, 'sawtooth', 90, 40, 0.3, 0.3); }),
    fuse: () => snd((c, t) => hiss(c, t, 0.12, 0.12, 6000, 3000, 'highpass')),
    click: (on) => snd((c, t) => { tone(c, t, 'square', on ? 440 : 660, 0, 0.06, 0.14); tone(c, t + 0.06, 'square', on ? 660 : 440, 0, 0.1, 0.14); }),
    key: () => snd((c, t) => [1318.5, 1568, 2093].forEach((f, i) => tone(c, t + i * 0.06, 'triangle', f, f, 0.18, 0.3))),
    unlock: () => snd((c, t) => { tone(c, t, 'square', 300, 0, 0.05, 0.15); hiss(c, t + 0.05, 0.1, 0.3, 2500); [523, 659, 784, 1046].forEach((f, i) => tone(c, t + 0.16 + i * 0.07, 'square', f, f, 0.14, 0.12)); }),
    boing: () => snd((c, t) => { tone(c, t, 'sine', 300, 900, 0.16, 0.5); tone(c, t, 'square', 1200, 600, 0.06, 0.08); }),
    warp: () => snd((c, t) => { tone(c, t, 'sine', 400, 2400, 0.25, 0.3); tone(c, t + 0.2, 'sine', 2400, 500, 0.3, 0.3); tone(c, t, 'square', 800, 3200, 0.2, 0.05); }),
    charge: () => snd((c, t) => tone(c, t, 'sawtooth', 200, 1800, 0.62, 0.09)),
    zap: () => snd((c, t) => { tone(c, t, 'sawtooth', 1800, 300, 0.25, 0.16); hiss(c, t, 0.2, 0.25, 4000); }),
    ring: () => snd((c, t) => [784, 988, 1175, 1568].forEach((f, i) => tone(c, t + i * 0.05, 'triangle', f, f, 0.3, 0.3))),
    fanfare: () => snd((c, t) => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(c, t + i * 0.09, 'square', f, f, i === 6 ? 0.5 : 0.1, 0.13))),
    flip: (up) => snd((c, t) => tone(c, t, 'sine', up ? 300 : 900, up ? 900 : 300, 0.22, 0.3)),
    rattle: () => snd((c, t) => { tone(c, t, 'triangle', 110, 70, 0.05, 0.3); hiss(c, t, 0.03, 0.1, 1800); }),
    gust: () => snd((c, t) => hiss(c, t, 0.5, 0.2, 500, 1500)),
    creak: () => snd((c, t) => tone(c, t, 'sawtooth', 140, 110, 0.12, 0.05)),
    bubble: () => snd((c, t) => tone(c, t, 'sine', 300, 800, 0.1, 0.18)),
  };

  // ======================= shared helpers =======================
  const ownDraw = (p) => Object.prototype.hasOwnProperty.call(p, 'draw');
  const NODRAW = () => {};
  const canTake = (p) => !p._ctl && p.state === 'normal' && !(p.mega > 0) && !p.climbing;
  function take(p, e) {
    p._ctl = e; p.state = 'cutscene'; p.stateT = 0; p.dashT = 0; p.poundT = 0; p.climbing = false; p.crouch = false;
    p.floating = false; p.wallSliding = false; p.jetting = false; p.onGround = false; p.ground = null; p.buffer = 0; p.coyote = 0;
  }
  function free(p, e) {
    if (p._ctl !== e) return;
    p._ctl = null; p.climbing = false;
    if (e.flyCam) p.flying = false;
    if (ownDraw(p)) delete p.draw;
    if (p.state === 'cutscene') { p.state = 'normal'; p.stateT = 0; }
  }
  // true while `e` still owns Jamie; lets go if something else (a hit, the goal) took him away
  function owns(p, e) {
    if (p._ctl !== e) return false;
    if (p.state !== 'cutscene') { free(p, e); return false; }
    return true;
  }
  const dirIn = () => (J.input.held.right ? 1 : 0) - (J.input.held.left ? 1 : 0);
  const boxSolid = (room, x, y, w, h) => {
    const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 0.01) / TS), y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 0.01) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (SOLID.has(room.tileAt(tx, ty))) return true;
    return false;
  };
  const hitCircle = (p, x, y, r) => { const nx = J.clamp(x, p.x + 1, p.x + p.w - 1), ny = J.clamp(y, p.y + 2, p.y + p.h - 1); const dx = x - nx, dy = y - ny; return dx * dx + dy * dy < r * r; };
  const vis = (x, y, w, h, cx, cy, m = 24) => x + w > cx - m && x < cx + J.view.w + m && y + h > cy - m && y < cy + J.view.h + m;
  // head-bonk / landing detection for solid block entities (call track() at the end of update)
  const bonked = (e, p) => e._pvy < -0.5 && p.vy === 0 && Math.abs(p.y - (e.y + e.h)) < 0.01 && p.x + p.w > e.x && p.x < e.x + e.w && playerAlive(p);
  const landed = (e, p) => p.onGround && p.ground === e && !e._on;
  const track = (e, p) => { e._pvy = p.vy; e._on = p.onGround && p.ground === e; };
  // Move a platform and carry its rider in the same frame (no one-frame lag, so Jamie stays put
  // on a platform that swings or reverses). e.dx stays 0 so the player's own carry adds nothing;
  // e.dy feeds the landing tolerance in J.phys.moveY. A wall scrapes him off sideways and a
  // ceiling lets the platform rise through him instead of crushing him.
  function carry(e, nx, ny) {
    const p = e.level.player, on = p.onGround && p.ground === e && p.state !== 'cutscene' && playerAlive(p);
    const dx = nx - e.x;
    e.dx = 0; e.dy = ny - e.y; e.x = nx; e.y = ny;
    if (!on) return;
    const room = e.level.room;
    if (dx && !boxSolid(room, p.x + dx + 0.5, p.y + 2, p.w - 1, p.h - 4)) p.x += dx;
    if (!boxSolid(room, p.x + 0.5, e.y - p.h, p.w - 1, p.h - 2)) p.y = e.y - p.h;
  }
  const setFlags = (e, solid, platform) => { if (e.solid === solid && e.platform === platform) return; e.solid = solid; e.platform = platform; e.level.refreshSolids(); };
  const themeStyle = (room) => {
    const th = room.theme || '';
    if (/jungle|swamp|falls|canopy|forest|meadow|coral|temple/.test(th)) return 'vine';
    if (/castle|manor|clock|factory|station|mother|grave|bone|obsidian|throne|lair|wreck|echo|ashen|lava/.test(th)) return 'chain';
    return 'rope';
  };
  const LINE = {
    rope: ['#5e3a24', '#c8955a', '#e8c08a'], vine: ['#1d6a3a', '#4cb43a', '#b8f06a'], chain: ['#3a3a58', '#a2a6c8', '#eef0ff'],
  };
  // a rope / vine / chain between two world points (pixel dots, dark rim first)
  function drawLine(ctx, x0, y0, x1, y1, cx, cy, style) {
    const pal = LINE[style] || LINE.rope, len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / 2));
    const ux = (x1 - x0) / n, uy = (y1 - y0) / n;
    ctx.fillStyle = OUT;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + ux * i - cx) - 2, Math.round(y0 + uy * i - cy) - 1, 4, 4);
    for (let i = 0; i <= n; i++) {
      const X = Math.round(x0 + ux * i - cx) - 1, Y = Math.round(y0 + uy * i - cy);
      if (style === 'chain') { ctx.fillStyle = (i >> 1) % 2 ? pal[1] : pal[0]; ctx.fillRect(X, Y, 2, 2); if ((i >> 1) % 2 && i % 2 === 0) { ctx.fillStyle = pal[2]; ctx.fillRect(X, Y, 1, 1); } }
      else { ctx.fillStyle = i % 4 < 2 ? pal[1] : pal[0]; ctx.fillRect(X, Y, 2, 2); if (i % 4 === 0) { ctx.fillStyle = pal[2]; ctx.fillRect(X, Y, 1, 1); } }
    }
    if (style === 'vine') for (let i = 5; i < n - 2; i += 9) { // leaves, alternating sides
      const X = Math.round(x0 + ux * i - cx), Y = Math.round(y0 + uy * i - cy), s = (i / 9 | 0) % 2 ? 1 : -1;
      ctx.fillStyle = pal[0]; ctx.fillRect(X + (s > 0 ? 1 : -5), Y - 1, 5, 4);
      ctx.fillStyle = pal[2]; ctx.fillRect(X + (s > 0 ? 2 : -4), Y, 3, 1); ctx.fillStyle = pal[1]; ctx.fillRect(X + (s > 0 ? 2 : -4), Y + 1, 3, 1);
    }
  }
  const PLANK = {
    wood: ['#9a6a44', '#c8955a', '#5e3a24', '#e8c08a'], metal: ['#8a8aa8', '#d0d0e8', '#5a5a78', '#eef0ff'],
    gold: ['#e8a018', '#ffd84a', '#8a4a12', '#fff6c0'], tech: ['#3a8ee8', '#8ee0ff', '#24479c', '#e6fbff'], candy: ['#ff9ad8', '#ffd0ec', '#d84a9a', '#ffffff'],
  };
  function drawPlank(ctx, X, Y, w, style, h = 8) {
    const c = PLANK[style] || PLANK.wood;
    ctx.fillStyle = OUT; ctx.fillRect(X, Y, w, h);
    ctx.fillStyle = c[0]; ctx.fillRect(X + 1, Y + 1, w - 2, h - 2);
    ctx.fillStyle = c[1]; ctx.fillRect(X + 1, Y + 1, w - 2, 2);
    ctx.fillStyle = c[3]; ctx.fillRect(X + 2, Y + 1, w - 6, 1);
    ctx.fillStyle = c[2]; ctx.fillRect(X + 1, Y + h - 2, w - 2, 1);
    for (let k = 4; k < w - 3; k += 8) ctx.fillRect(X + k, Y + 4, 2, 1);
    ctx.fillStyle = c[3]; ctx.fillRect(X + 1, Y + 3, 1, h - 5); ctx.fillStyle = c[2]; ctx.fillRect(X + w - 2, Y + 3, 1, h - 5);
  }
  const platStyle = (room) => { const th = room.theme || ''; return /station|mother|moon|comet|nebula|factory/.test(th) ? 'tech' : /gumdrop|choco|toybox|carnival|bigtop/.test(th) ? 'candy' : /castle|manor|clock|obsidian|throne|bone|ashen|echo|cave|lava/.test(th) ? 'metal' : 'wood'; };
  // sprite drawn rotated by quarter turns about its centre (pixel exact)
  function drawRot(ctx, name, X, Y, q, o) {
    if (!(q & 3)) { A.draw(ctx, name, X, Y, o); return; }
    ctx.save(); ctx.translate(X, Y); ctx.rotate((q & 3) * Math.PI / 2); A.draw(ctx, name, 0, 0, o); ctx.restore();
  }
  // the fireball of an explosion: a white flash, then hot rings that cool and break into smoke
  const BOOM_PUFFS = [[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1], [-0.87, 0.5], [-0.87, -0.5]];
  class Boom extends Ent {
    constructor(L, x, y, r) { super(L, x - r, y - r, r * 2, r * 2); this.bx = x; this.by = y; this.r = r; this.layer = 'front'; this.alwaysAwake = true; this.light = 90; this.lightA = 1; }
    update() { this.t++; this.light = Math.max(0, 90 - this.t * 4); if (this.t > 26) this.dead = true; }
    draw(ctx, cx, cy) {
      const t = this.t, r = this.r, X = Math.round(this.bx - cx), Y = Math.round(this.by - cy);
      if (t < 3) { ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, X, Y, r * (0.55 + t * 0.2)); return; }
      const k = Math.min(1, (t - 3) / 12), R = r * (0.75 + 0.35 * J.ease.outQuad(k));
      if (t < 15) {
        ctx.fillStyle = OUT; J.pxDisc(ctx, X, Y, R + 1);
        ctx.fillStyle = t < 8 ? '#ff8a2a' : '#e8343c'; J.pxDisc(ctx, X, Y, R);
        ctx.fillStyle = t < 8 ? '#ffe27a' : '#ff8a2a'; J.pxDisc(ctx, X - 1, Y - 1, R * (0.72 - k * 0.3));
        ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, X - 2, Y - 2, R * Math.max(0, 0.42 - k * 0.42));
      }
      // puffs drifting out and up as the fire dies
      const q = Math.max(0, (t - 8) / 18);
      if (t >= 8) for (let i = 0; i < 6; i++) {
        const d = BOOM_PUFFS[i], pr = Math.max(1, r * 0.42 * (1 - q));
        const px = X + Math.round(d[0] * r * (0.6 + q * 0.6)), py = Y + Math.round(d[1] * r * (0.6 + q * 0.6) - q * 10);
        ctx.fillStyle = OUT; J.pxDisc(ctx, px, py, pr + 1);
        ctx.fillStyle = t < 14 ? '#ff8a2a' : q < 0.6 ? '#8a6a8a' : '#5c5c80'; J.pxDisc(ctx, px, py, pr);
        ctx.fillStyle = t < 14 ? '#ffe27a' : '#b8a8c8'; J.pxDisc(ctx, px - 1, py - 1, pr * 0.5);
      }
    }
  }
  function explode(L, x, y, src) {
    const room = L.room, p = L.player;
    S.boom(); L.shake(7, 22); L.hitstop(4);
    L.add(new Boom(L, x, y, 18));
    L.particles.add({ type: 'ring', x, y, r0: 4, r1: 44, life: 14, color: '#ffffff' });
    L.particles.add({ type: 'ring', x, y, r0: 2, r1: 30, life: 18, color: '#ffd060' });
    L.particles.burst(x, y, 22, { color: ['#ffffff', '#ffe27a', '#ff8a2a', '#e8343c'], speed: 4.5, life: 28, size: 3, fade: true, shrink: true, drag: 0.9, glow: true });
    L.particles.burst(x, y, 10, { color: ['#5c5c80', '#3a2a4a', '#a2a6c8'], speed: 1.6, life: 50, size: 4, fade: true, shrink: true, drag: 0.94, g: -0.03 });
    const tx0 = Math.floor(x / TS), ty0 = Math.floor(y / TS);
    for (let ty = ty0 - 2; ty <= ty0 + 2; ty++) for (let tx = tx0 - 2; tx <= tx0 + 2; tx++) {
      if (Math.hypot(tx * TS + 8 - x, ty * TS + 8 - y) > 33) continue;
      const t = room.tileAt(tx, ty);
      if (tx >= 0 && ty >= 0 && tx < room.w && ty < room.h && (t === T.BRICK || t === T.CRACKED || t === T.COINBRICK)) L.breakTile(tx, ty);
    }
    for (const e of room.entities) {
      if (e.dead || e === src) continue;
      const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
      if (e.enemy && !e.dying && d < 44) { if (e.hit) e.hit('bump', src); }
      else if (e.kind === 'tnt' && d < 44) e.ignite(10 + (d | 0) / 4 | 0);
      else if (e.kind === 'crate' && d < 40) e.smash();
    }
    if (playerAlive(p) && Math.hypot(p.cx - x, p.y + p.h / 2 - y) < 30) p.hurt({ x: x - 4, w: 8 });
  }

  // Momentum carry: Jamie's air control pulls any speed above a run back to RUN within a few
  // frames; a launch (rope release, barrel exit, bumper) keeps its speed for a moment instead.
  // Ends on landing, on a wall, when JUMP state changes hands, or when steered the other way.
  class Fling extends Ent {
    constructor(L) { super(L, 0, 0, 0, 0); this.alwaysAwake = true; this.v = 0; this.n = 0; }
    update() {
      const p = this.p;
      if (this.n <= 0 || p.state !== 'normal' || p.onGround || p.hitWall || dirIn() === -J.sign(this.v) || J.sign(p.vx) !== J.sign(this.v)) { this.n = 0; this.dead = true; this.level._fling = null; return; }
      this.n--; this.v = J.approach(this.v, J.sign(this.v) * K.RUN, 0.035);
      if (Math.abs(p.vx) < Math.abs(this.v)) p.vx = this.v;
    }
  }
  function fling(L, v, n) {
    let f = L._fling;
    if (!f || f.dead || f.room !== L.room) f = L._fling = L.add(new Fling(L));
    f.v = v; f.n = n;
  }

  // ======================= 1. ROPE =======================
  class Rope extends Ent {
    constructor(L, x, y, args, room) {
      const len = num(args[0], 5) * TS;
      super(L, x, y, 16, len);
      this.kind = 'rope'; this.ax = x + 8; this.ay = y; this.len = len;
      this.amp = num(args[1], 50) * DEG; this.ph = num(args[2], 0) * DEG;
      this.style = args[3] || themeStyle(room);
      this.om = 0.042 * Math.sqrt(80 / len); // slower for long ropes, like a real pendulum
      this.alwaysAwake = true; this.cool = 0; this.grip = 0; this.a = 0;
    }
    update() {
      this.t++;
      const p = this.p, th = this.om * this.t + this.ph;
      const a = this.a = this.amp * Math.sin(th), sn = Math.sin(a), cs = Math.cos(a);
      this.x = this.ax + Math.min(0, sn * this.len) - 4; this.w = Math.abs(sn * this.len) + 8; this.h = cs * this.len;
      if (this.cool > 0) this.cool--;
      if (owns(p, this)) {
        if (p.iframes > 0) p.iframes--;
        const inp = J.input, climb = (inp.held.down ? 1 : 0) - (inp.held.up ? 1 : 0);
        if (climb) { this.grip = J.clamp(this.grip + climb * 1.1, Math.min(24, this.len - 4), this.len - 3); p.animDist += 1; }
        const d = dirIn(); if (d) p.facing = d;
        const va = this.amp * this.om * Math.cos(th), vt = this.grip * va; // tangential speed
        p.x = this.ax + sn * this.grip - p.w / 2; p.y = this.ay + cs * this.grip - 6;
        p.vx = vt * cs; p.vy = 0; p.onGround = false; p.climbing = true;
        if (Math.abs(a) > this.amp * 0.96 && !this.creaked) { this.creaked = true; S.creak(); } else if (Math.abs(a) < this.amp * 0.5) this.creaked = false;
        if (inp.pressed.jump) {
          free(p, this); this.cool = 45;
          // the swing's speed plus a push from the d-pad, kept up in the air for a moment
          const vx = J.clamp(vt * cs * 1.3 + d * 0.9, -4.2, 4.2);
          p.vx = vx; p.airJumps = 0; p.canDash = true;
          if (inp.held.down) { p.vy = Math.max(0, -vt * sn); }
          else { p.vy = Math.min(0, -vt * sn) * 0.6 - 5.0; p.jumpHeld = true; p.sqx = 0.8; p.sqy = 1.2; J.audio.play('jump'); }
          if (Math.abs(p.vx) > 0.4) p.facing = J.sign(p.vx);
          if (Math.abs(vx) > K.RUN) fling(this.level, vx, 40);
        }
        return;
      }
      if (this.cool === 0 && canTake(p) && !p.onGround && playerAlive(p) && p.vy > -5) {
        // any part of the rope touching Jamie (a forgiving box) catches him; he takes hold at
        // the touching point nearest his hands
        let best = -1, bd = 1e9;
        const hy = p.y + 6, x0 = p.x - 5, x1 = p.x + p.w + 5, y0 = p.y - 3, y1 = p.y + p.h + 3;
        for (let s = Math.min(20, this.len * 0.3); s <= this.len + 2; s += 3) {
          const rx = this.ax + sn * s, ry = this.ay + cs * s;
          if (rx > x0 && rx < x1 && ry > y0 && ry < y1 && Math.abs(ry - hy) < bd) { bd = Math.abs(ry - hy); best = s; }
        }
        if (best >= 0) {
          take(p, this); this.grip = J.clamp(best, Math.min(24, this.len - 4), this.len - 3);
          p.climbing = true; p.vy = 0; J.audio.play('land'); S.creak();
          this.level.particles.burst(p.cx, p.y + 6, 5, { color: [LINE[this.style][2], '#ffffff'], speed: 1.2, life: 14, size: 1, fade: true });
        }
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.ax - this.len, this.ay, this.len * 2, this.len, cx, cy)) return;
      const sn = Math.sin(this.a), cs = Math.cos(this.a), bx = this.ax + sn * this.len, by = this.ay + cs * this.len;
      const pal = LINE[this.style];
      // ceiling hook
      const X = Math.round(this.ax - cx), Y = Math.round(this.ay - cy);
      drawLine(ctx, this.ax, this.ay + 2, bx, by, cx, cy, this.style);
      ctx.fillStyle = OUT; ctx.fillRect(X - 4, Y - 1, 8, 5); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X - 3, Y, 6, 3); ctx.fillStyle = '#eef0ff'; ctx.fillRect(X - 3, Y, 5, 1);
      // knot / tassel at the free end
      const TX = Math.round(bx - cx), TY = Math.round(by - cy);
      ctx.fillStyle = OUT; ctx.fillRect(TX - 3, TY - 2, 6, 7);
      ctx.fillStyle = pal[1]; ctx.fillRect(TX - 2, TY - 1, 4, 5); ctx.fillStyle = pal[2]; ctx.fillRect(TX - 2, TY - 1, 2, 2); ctx.fillStyle = pal[0]; ctx.fillRect(TX - 2, TY + 3, 4, 1);
    }
  }

  // ======================= 2. BLAST BARREL =======================
  const DIRS = [[0, -1], [0.7071, -0.7071], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071]];
  const DIRNAME = { u: 0, ur: 1, r: 2, dr: 3, d: 4, dl: 5, l: 6, ul: 7 };
  const parseDir8 = (v, d = 0) => (v in DIRNAME ? DIRNAME[v] : ((num(v, d) % 8) + 8) % 8);
  class Barrel extends Ent {
    constructor(L, x, y, args) {
      super(L, x - 2, y - 2, 20, 20);
      this.kind = 'barrel'; this.bx = x + 8; this.by = y + 8;
      this.dir = this.d0 = parseDir8(args[0], 0);
      this.mode = args[1] === 'auto' || args[1] === 'aim' ? args[1] : 'hold';
      this.dist = num(args[2], 6) * TS;
      this.d1 = args[3] !== undefined && args[3] !== '' ? parseDir8(args[3]) : -1;
      this.sweep = 1; this.rt = 0; this.phase = 0; this.cool = 0; this.kick = 0; this.left = 0; this.light = 0;
      if (this.d1 >= 0) { const cw = (this.d1 - this.d0 + 8) % 8; this.span = cw <= 4 ? cw : cw - 8; this.pos = 0; }
    }
    load(p) {
      take(p, this); p.draw = NODRAW; this.phase = 1; this.t0 = this.t; this.kick = 8;
      p.vx = 0; p.vy = 0; S.load();
      this.level.particles.burst(this.bx, this.by, 6, { color: ['#fff6e0', '#e8dcc8'], speed: 1.5, life: 16, size: 2, fade: true });
    }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      if (this.cool > 0) this.cool--;
      if (this.kick > 0) this.kick--;
      if (this.mode === 'aim' && this.phase !== 2 && ++this.rt >= 24) { // tick round in 45 degree steps
        this.rt = 0;
        if (this.d1 < 0) this.dir = (this.dir + 1) % 8;
        else if (this.span) { this.pos += this.sweep * J.sign(this.span); if (this.pos === this.span || this.pos === 0) this.sweep = -this.sweep; this.dir = (this.d0 + this.pos + 8) % 8; }
        if (this.onScreen()) S.tick(this.phase === 1);
      }
      if (this.phase && !owns(p, this)) { this.phase = 0; this.cool = 30; }
      if (this.phase === 0) {
        if (this.cool === 0 && canTake(p) && playerAlive(p) && p.x + p.w > this.bx - 9 && p.x < this.bx + 9 && p.y + p.h > this.by - 9 && p.y < this.by + 9) this.load(p);
        return;
      }
      if (this.phase === 1) {
        p.x = this.bx - p.w / 2; p.y = this.by - p.h / 2; p.vx = 0; p.vy = 0;
        const since = this.t - this.t0;
        if (this.mode === 'auto' ? since >= 16 : (J.input.pressed.jump && since > 3)) {
          this.phase = 2; this.left = this.dist; this.kick = 10; this.cool = 24;
          delete p.draw;
          const u = DIRS[this.dir];
          S.blast(); L.shake(3, 8);
          L.particles.burst(this.bx + u[0] * 12, this.by + u[1] * 12, 14, { color: ['#ffffff', '#fff0a0', '#ffb040', '#c8c0e0'], speed: 3.5, angle: Math.atan2(u[1], u[0]), spread: 1.1, life: 22, size: 3, fade: true, shrink: true, drag: 0.9 });
          L.particles.add({ type: 'ring', x: this.bx + u[0] * 10, y: this.by + u[1] * 10, r0: 3, r1: 16, life: 10, color: '#ffffff' });
          this.fdir = this.dir;
        }
        return;
      }
      // ---- flight: a straight line, no gravity ----
      const u = DIRS[this.fdir], room = L.room;
      if (p.iframes > 0) p.iframes--;
      if (u[0]) p.facing = u[0] > 0 ? 1 : -1;
      p.vx = u[0] * 5; p.vy = u[1] * 5; p.onGround = false;
      let end = false;
      for (let k = 0; k < 2 && !end; k++) {
        const st = Math.min(3.4, this.left);
        p.x += u[0] * st; p.y += u[1] * st; this.left -= st;
        if (boxSolid(room, p.x + 1, p.y + 1, p.w - 2, p.h - 2)) { p.x -= u[0] * st; p.y -= u[1] * st; end = true; J.audio.play('bump'); L.dust(p.cx, p.y + p.h / 2, 5); p.vx = 0; p.vy = Math.min(0, p.vy * 0.2); this.left = -1; }
        else if (this.left <= 0 || p.x < 0 || p.x + p.w > room.pxW || p.y > room.pxH + 8) end = true;
        // caught by the next barrel?
        if (!this.others) this.others = room.entities.filter((e) => e.kind === 'barrel' && e !== this);
        for (const b of this.others) if (b.phase === 0 && b.cool === 0 && !b.dead && Math.abs(p.cx - b.bx) < 9 && Math.abs(p.y + p.h / 2 - b.by) < 9) { this.phase = 0; p._ctl = null; p.state = 'normal'; b.load(p); return; }
      }
      if (L.t % 2 === 0) L.particles.add({ x: p.cx + J.rr(-3, 3), y: p.y + p.h / 2 + J.rr(-4, 4), life: 16, color: J.pick(['#ffffff', '#fff0a0', '#ffd060']), size: 2, fade: true, shrink: true });
      if (end) {
        this.phase = 0; free(p, this);
        if (this.left >= 0) { p.vx = u[0] * 3.6; p.vy = u[1] < 0 ? u[1] * 4.6 : u[1] * 3; if (u[0]) fling(L, p.vx, 30); }
        p.jumpHeld = false; p.airJumps = 0; p.canDash = true;
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - 4, this.y - 4, 28, 28, cx, cy)) return;
      const u = DIRS[this.dir];
      const rec = this.phase === 2 || (this.phase === 0 && this.kick > 0) ? -Math.round(this.kick * 0.4) : 0;
      const wob = this.phase === 1 ? (this.t % 4 < 2 ? 1 : 0) : 0;
      const X = Math.round(this.bx - cx + u[0] * rec) + wob, Y = Math.round(this.by - cy + u[1] * rec);
      // muzzle lip towards the firing direction
      const mx = X + Math.round(u[0] * 10), my = Y + Math.round(u[1] * 10);
      ctx.fillStyle = OUT; ctx.fillRect(mx - 5, my - 5, 10, 10);
      ctx.fillStyle = '#5c5c80'; ctx.fillRect(mx - 4, my - 4, 8, 8); ctx.fillStyle = '#1c1028'; ctx.fillRect(mx - 3, my - 3, 6, 6);
      A.draw(ctx, 'p2_barrel', X, Y, {});
      const armed = this.phase === 1 && (this.mode !== 'auto') && this.t % 16 < 8;
      const o = armed || (this.phase === 1 && this.mode === 'auto' && this.t % 4 < 2) ? { sil: '#ffffff' } : {};
      if (this.dir % 2 === 0) drawRot(ctx, 'p2_arrow_u', X, Y, this.dir / 2, o); else drawRot(ctx, 'p2_arrow_ur', X, Y, (this.dir - 1) / 2, o);
      if (this.phase === 1 && this.mode !== 'auto') { const k = Math.floor(this.t / 12) % 2; J.font.draw(ctx, 'JUMP!', X, Y - 24 - k, { color: '#ffffff', outline: OUT, align: 'center' }); }
    }
  }

  // ======================= 3. ON/OFF SWITCH + BLOCKS =======================
  const COLS = ['red', 'blue', 'green', 'yellow'];
  const swState = (room) => room._sw || (room._sw = { red: false, blue: false, green: false, yellow: false, t: {} });
  class Switch extends Ent {
    constructor(L, x, y, args, room) { super(L, x, y, 16, 16); this.kind = 'switch'; this.col = COLS.includes(args[0]) ? args[0] : 'red'; this.solid = true; this.rm = room; this.bump = 0; this.cool = 0; }
    toggle() {
      const L = this.level, st = swState(this.rm);
      st[this.col] = !st[this.col]; this.cool = 24;
      for (const e of this.rm.entities) if (e.kind === 'switch' && e.col === this.col) e.bump = 10;
      S.click(st[this.col]); L.shake(2, 6);
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 4, r1: 22, life: 12, color: '#ffffff' });
    }
    update() {
      this.t++;
      const p = this.p;
      if (this.bump > 0) this.bump--;
      if (this.cool > 0) this.cool--;
      else if (bonked(this, p) || (landed(this, p) && this._pvy > 1.5)) this.toggle();
      else for (const e of this.level.entities) if (e.projectile && !e.dead && !e.enemyShot && e.x + e.w > this.x - 3 && e.x < this.x + 19 && e.y + e.h > this.y - 3 && e.y < this.y + 19) { this.toggle(); break; }
      track(this, p);
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, 16, 16, cx, cy)) return;
      const on = swState(this.rm)[this.col];
      const X = Math.round(this.x - cx) + 8, Y = Math.round(this.y - cy) + 16 - Math.round(Math.sin(this.bump / 10 * Math.PI) * 4);
      A.draw(ctx, 'p2_switch', X, Y, { variant: 'p2_' + this.col });
      if (on) { ctx.fillStyle = OUT; ctx.fillRect(X - 6, Y - 14, 12, 12); A.draw(ctx, 'p2_sblock_off', X, Y, { variant: 'p2_' + this.col }); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, Y - 12, 2, 5); ctx.fillRect(X - 1, Y - 6, 2, 2); }
      if (this.bump > 6) A.draw(ctx, 'p2_switch', X, Y, { sil: '#ffffff', alpha: 0.6 });
    }
  }
  class SBlock extends Ent {
    constructor(L, x, y, args, room) {
      super(L, x, y, 16, 16); this.kind = 'sblock'; this.col = COLS.includes(args[0]) ? args[0] : 'red';
      this.base = args[1] !== 'off'; this.rm = room; this.alwaysAwake = true; this.solid = this.base; this.platform = false; this.pop = 0; this.on = this.base;
    }
    update() {
      const want = this.base !== swState(this.rm)[this.col];
      if (want !== this.on) { this.on = want; this.pop = 10; }
      if (this.pop > 0) this.pop--;
      // never close on top of Jamie: wait until he is clear
      const solid = this.on && (this.solid || !J.overlap(this, this.p));
      if (solid !== this.solid) setFlags(this, solid, false);
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, 16, 16, cx, cy)) return;
      const X = Math.round(this.x - cx) + 8, Y = Math.round(this.y - cy) + 16, v = 'p2_' + this.col;
      if (this.on) {
        if (this.pop > 0) { const s = 1 + this.pop * 0.03; ctx.save(); ctx.translate(X, Y - 8); ctx.scale(s, s); A.draw(ctx, 'p2_sblock', 0, 8, { variant: v }); ctx.restore(); if (this.pop > 6) A.draw(ctx, 'p2_sblock', X, Y, { sil: '#ffffff', alpha: 0.7 }); }
        else A.draw(ctx, 'p2_sblock', X, Y, { variant: v, alpha: this.solid ? 1 : 0.5 });
      } else {
        ctx.globalAlpha = 0.14; ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 7, Y - 15, 14, 14); ctx.globalAlpha = 1;
        A.draw(ctx, 'p2_sblock_off', X, Y, { variant: v, alpha: this.pop > 0 ? 1 : 0.75 });
      }
    }
  }

  // ======================= 4. KEY + LOCK =======================
  class Key extends Ent {
    constructor(L, x, y) { super(L, x + 3, y, 10, 16); this.kind = 'key'; this.state = 0; this.light = 26; this.alwaysAwake = true; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      if (this.state === 0) {
        if (playerAlive(p) && J.overlap(this, p)) {
          this.state = 1; (L._keys || (L._keys = [])).push(this); S.key();
          L.popText(this.cx, this.y - 8, 'KEY!', '#ffe27a'); L.sparkle(this.cx, this.cy, 12);
        }
        if (this.t % 24 === 0 && this.onScreen()) L.sparkle(this.cx + J.rr(-6, 6), this.cy + J.rr(-7, 7), 1);
      } else if (this.state === 1) { // trail behind Jamie's shoulder
        const i = L._keys.indexOf(this);
        const tx = p.cx - p.facing * (13 + i * 9) - 5, ty = p.y - 2 + Math.sin(this.t * 0.1 + i) * 2;
        this.x += (tx - this.x) * 0.16; this.y += (ty - this.y) * 0.16;
      } else if (this.state === 2) { // fly into the lock
        const k = this.lock, tx = k.x + 3, ty = k.y + k.h / 2 - 8;
        this.x += (tx - this.x) * 0.25; this.y += (ty - this.y) * 0.25; this.ft++;
        if (this.ft > 16) { this.dead = true; k.open(); }
      }
    }
    draw(ctx, cx, cy) {
      const bob = this.state === 0 ? Math.round(Math.sin(this.t * 0.08) * 2) : 0;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy) + bob;
      if (this.state === 0 && this.t % 60 < 5) A.draw(ctx, 'p2_key', X, Y, { sil: '#ffffff' });
      else A.draw(ctx, 'p2_key', X, Y, { flip: this.state === 1 && this.p.facing < 0 });
    }
  }
  class Lock extends Ent {
    constructor(L, x, y, args) { const n = Math.max(1, num(args[0], 2)); super(L, x, y, 16, n * 16); this.kind = 'lock'; this.n = n; this.solid = true; this.alwaysAwake = true; this.opening = 0; this.wait = false; }
    open() { this.opening = 1; S.unlock(); this.level.hitstop(4); this.level.shake(3, 10); }
    update() {
      this.t++;
      const L = this.level, p = this.p, keys = L._keys;
      if (keys) for (const k of keys) if (k.room !== L.room && k.state === 1) { // bring carried keys through doors
        k.room.entities = k.room.entities.filter((e) => e !== k); k.x = p.x; k.y = p.y; L.add(k);
      }
      if (this.opening) {
        this.opening++;
        const step = Math.floor((this.opening - 12) / 5);
        if (this.opening > 12 && (this.opening - 12) % 5 === 0 && step < this.n) {
          const yy = this.y + step * 16 + 8;
          L.particles.burst(this.cx, yy, 10, { color: ['#ffffff', '#ffe27a', '#a2a6c8'], speed: 2.6, life: 26, size: 2, fade: true, drag: 0.92 });
          for (let k = 0; k < 4; k++) L.particles.add({ type: 'debris', x: this.cx + (k % 2 ? 4 : -4), y: yy + (k > 1 ? 4 : -4), vx: (k % 2 ? 1.4 : -1.4) * J.rr(0.7, 1.3), vy: -J.rr(2, 4), g: 0.3, life: 50, color: '#a2a6c8', color2: '#5c5c80' });
          J.audio.play('break');
        }
        if (step >= this.n) { this.dead = true; L.popScore(this.cx, this.y, 500, '#ffe27a'); }
        return;
      }
      if (!this.wait && keys && keys.length && playerAlive(p) && p.x + p.w > this.x - 26 && p.x < this.x + this.w + 26 && p.y + p.h > this.y - 16 && p.y < this.y + this.h + 16) {
        const k = keys.shift(); k.state = 2; k.lock = this; k.ft = 0; this.wait = true;
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, 16, this.h, cx, cy)) return;
      const gone = this.opening > 12 ? Math.floor((this.opening - 12) / 5) + 1 : 0;
      const sh = this.opening && this.opening <= 12 ? (this.opening % 4 < 2 ? 1 : -1) : 0;
      for (let i = gone; i < this.n; i++) {
        const X = Math.round(this.x - cx) + 8 + sh, Y = Math.round(this.y - cy) + (i + 1) * 16;
        A.draw(ctx, 'p2_lock', X, Y, {});
        if (this.opening && this.opening <= 12) A.draw(ctx, 'p2_lock', X, Y, { sil: '#ffffff', alpha: 0.5 });
        else if ((this.t + i * 9) % 90 < 4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 3, Y - 11, 2, 2); }
      }
    }
  }

  // ======================= 5. P-SWITCH =======================
  function pbUpdate() { this.t++; }
  function pbDraw(ctx, cx, cy) {
    if (!vis(this.x, this.y, 16, 16, cx, cy)) return;
    const X = Math.round(this.x - cx) + 8, Y = Math.round(this.y - cy) + 16, ps = this._pb.sw;
    if (ps.timer < 90 && ps.timer % 10 < 5) { A.draw(ctx, 'p2_coinblk', X, Y, { alpha: 0.55 }); return; }
    A.draw(ctx, 'p2_coinblk', X, Y, {});
    if ((this.level.t + this.x) % 80 < 4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 5, Y - 13, 2, 2); }
  }
  class PSwitch extends Ent {
    constructor(L, x, y, args) {
      super(L, x, y + 4, 16, 12); this.kind = 'pswitch'; this.platform = true; this.alwaysAwake = true; this.layer = 'front';
      this.dur = num(args[0], 8) * 60; this.timer = 0; this.rest = 0; this.blocks = []; this.bcoins = []; this.by = y + 4;
    }
    press() {
      const L = this.level, room = L.room, p = this.p;
      this.timer = this.dur; this.y = this.by + 8; this.h = 4; p.y = this.y - p.h;
      J.audio.play('pound'); S.click(true); L.shake(4, 12); L.hitstop(3);
      L.particles.add({ type: 'ring', x: this.cx, y: this.y, r0: 4, r1: 40, life: 16, color: '#8ee0ff' });
      this.blocks.length = 0; this.bcoins.length = 0;
      for (const e of room.entities) {
        if (e.kind !== 'coin' || e.dead || e.loose || e._pb || e.magnet || J.overlap(e, p)) continue;
        e._pb = { sw: this }; e.x -= 2; e.y -= 1; e.w = 16; e.h = 16; e.solid = true; e.update = pbUpdate; e.draw = pbDraw;
        this.blocks.push(e);
        if (e.onScreen && vis(e.x, e.y, 16, 16, L.cam.x, L.cam.y, 0)) L.particles.burst(e.x + 8, e.y + 8, 3, { color: ['#ffffff', '#ffe27a'], speed: 1.4, life: 14, size: 1, fade: true });
      }
      for (let ty = 0; ty < room.h; ty++) for (let tx = 0; tx < room.w; tx++) {
        if (room.tiles[ty * room.w + tx] !== T.BRICK) continue;
        room.setTile(tx, ty, T.EMPTY);
        const c = new J.ent.Coin(L, tx * TS, ty * TS); c._brick = ty * room.w + tx; L.add(c); this.bcoins.push(c);
      }
      L.refreshSolids();
    }
    release() {
      const L = this.level, room = L.room, p = this.p;
      for (const e of this.blocks) {
        if (e.dead || !e._pb) continue;
        e._pb = null; e.x += 2; e.y += 1; e.w = 12; e.h = 14; e.solid = false; delete e.update; delete e.draw;
      }
      for (const c of this.bcoins) {
        if (c.dead) continue;
        const i = c._brick, tx = i % room.w, ty = (i / room.w) | 0;
        if (J.overlap(p, { x: tx * TS, y: ty * TS, w: TS, h: TS })) continue; // stays a coin rather than trapping Jamie
        c.dead = true; room.setTile(tx, ty, T.BRICK);
      }
      this.blocks.length = 0; this.bcoins.length = 0;
      L.refreshSolids(); J.audio.play('powerdown'); this.rest = 60;
    }
    update() {
      this.t++;
      const p = this.p;
      if (this.timer > 0) {
        this.timer--;
        const iv = this.timer > 240 ? 30 : this.timer > 120 ? 15 : this.timer > 50 ? 8 : 5;
        if (this.timer % iv === 0) S.tick(this.timer <= 120);
        if (this.timer === 0) this.release();
      } else if (this.rest > 0) { if (--this.rest === 0) { this.y = this.by; this.h = 12; J.audio.play('pop'); } }
      else if (landed(this, p)) this.press();
      track(this, p);
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.by + 12 - cy);
      const down = this.timer > 0 || this.rest > 0;
      A.draw(ctx, down ? 'p2_pswitch1' : 'p2_pswitch0', X, Y, {});
      if (!down && this.t % 70 < 5) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 5, Y - 11, 2, 2); }
      if (this.timer > 0) { // countdown bar, top centre
        const w = 64, bx = Math.round(J.view.w / 2 - w / 2), by = 24, k = this.timer / this.dur;
        if (this.timer > 90 || this.timer % 8 < 5) {
          ctx.fillStyle = OUT; ctx.fillRect(bx - 1, by - 1, w + 2, 7);
          ctx.fillStyle = '#24479c'; ctx.fillRect(bx, by, w, 5);
          ctx.fillStyle = this.timer > 120 ? '#8ee0ff' : '#ff8a6a'; ctx.fillRect(bx, by, Math.ceil(w * k), 5);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, Math.ceil(w * k), 1);
          A.draw(ctx, 'p2_pswitch0', bx - 10, by + 10, {});
        }
      }
    }
  }

  // ======================= 6. RED RING + RED COINS =======================
  class Front extends Ent { // a helper drawn on the front layer by its owner
    constructor(owner) { super(owner.level, owner.x, owner.y, owner.w, owner.h); this.owner = owner; this.layer = 'front'; this.alwaysAwake = true; }
    update() { if (this.owner.dead) this.dead = true; }
    draw(ctx, cx, cy) { this.owner.drawFront(ctx, cx, cy); }
  }
  class RedRing extends Ent {
    constructor(L, x, y, args) {
      super(L, x + 5, y - 5, 6, 26); this.kind = 'redring'; this.cxp = x + 8; this.cyp = y + 8; this.layer = 'back';
      this.item = args[0] || '1up'; this.dur = num(args[1], 10) * 60; this.state = 0; this.timer = 0; this.light = 30; this.alwaysAwake = true; this.got = 0; this.spin = 0;
    }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      if (!this.front) this.front = L.add(new Front(this));
      if (this.spin > 0) this.spin--;
      if (this.state === 0) {
        if (playerAlive(p) && J.overlap(this, p)) {
          this.coins = this.room.entities.filter((e) => e.kind === 'redcoin' && !e.dead);
          if (!this.coins.length) return;
          this.state = 1; this.timer = this.dur; this.got = 0; this.spin = 30;
          for (const c of this.coins) c.show(this);
          S.ring(); L.hitstop(3);
          L.particles.burst(this.cxp, this.cyp, 20, { color: ['#ffffff', '#ff8a6a', '#e8343c'], speed: 3, life: 30, size: 2, fade: true, drag: 0.92 });
          L.popText(this.cxp, this.cyp - 24, 'RED COINS!', '#ff8a6a');
        }
      } else if (this.state === 1) {
        this.timer--;
        const iv = this.timer > 240 ? 30 : this.timer > 120 ? 15 : 8;
        if (this.timer % iv === 0) S.tick(this.timer <= 120);
        if (this.timer <= 0) { this.state = 2; this.timer = 90; for (const c of this.coins) c.hide(); J.audio.play('powerdown'); }
      } else if (this.state === 2) { if (--this.timer <= 0) this.state = 0; }
    }
    collect(c) {
      const L = this.level;
      this.got++;
      S.redcoin(this.got - 1);
      L.popText(c.cx, c.y - 6, this.got + '/' + this.coins.length, '#ff8a6a');
      L.particles.burst(c.cx, c.cy, 8, { color: ['#ffffff', '#ff8a6a', '#e8343c'], speed: 2, life: 20, size: 2, fade: true });
      L.score += 100; J.session.score += 100;
      if (this.got >= this.coins.length) {
        this.state = 3; S.fanfare(); L.hitstop(5);
        const icon = J.POWER_ICON[this.item];
        if (icon && A.defs[icon]) L.add(J.makeItem(L, this.item, c.cx, c.y + 14));
        else for (let i = 0; i < 10; i++) L.add(new J.ent.Coin(L, c.x - 2, c.y - 4, { loose: true, life: 420, vx: J.rr(-2, 2), vy: J.rr(-5.5, -3) }));
        L.particles.burst(c.cx, c.cy, 26, { color: ['#ffffff', '#ffe27a', '#ff8a6a', '#8ee0ff'], speed: 3.5, life: 40, size: 2, fade: true, drag: 0.93 });
        L.flashMessage('ALL RED COINS!');
      }
    }
    half(ctx, cx, cy, right) {
      if (!vis(this.cxp - 8, this.cyp - 18, 16, 36, cx, cy)) return;
      const spent = this.state === 3, name = spent ? 'p2_ring_spent' : 'p2_ring';
      const c = A.get(name);
      if (!c) return;
      const bob = spent ? 0 : Math.round(Math.sin(this.t * 0.07) * 1.5);
      // a quick spin when triggered: squash the width
      const sw = this.spin > 0 ? Math.abs(Math.cos(this.spin * 0.35)) : 1;
      const X = Math.round(this.cxp - cx), Y = Math.round(this.cyp - cy) - 17 + bob;
      ctx.globalAlpha = this.state === 1 || this.state === 2 ? 0.4 : 1;
      const hw = Math.max(1, Math.round(7 * sw));
      if (right) ctx.drawImage(c, 7, 0, 7, 34, X, Y, hw, 34); else ctx.drawImage(c, 0, 0, 7, 34, X - hw, Y, hw, 34);
      ctx.globalAlpha = 1;
      if (!right && this.state === 0 && this.t % 40 < 6) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 5, Y + 6, 2, 2); }
    }
    draw(ctx, cx, cy) { this.half(ctx, cx, cy, false); }
    drawFront(ctx, cx, cy) {
      this.half(ctx, cx, cy, true);
      if (this.state === 1) { // time left, top centre
        const w = 64, bx = Math.round(J.view.w / 2 - w / 2), by = 34, k = this.timer / this.dur;
        if (this.timer > 90 || this.timer % 8 < 5) {
          ctx.fillStyle = OUT; ctx.fillRect(bx - 1, by - 1, w + 2, 7);
          ctx.fillStyle = '#7a1020'; ctx.fillRect(bx, by, w, 5);
          ctx.fillStyle = '#ff5a4a'; ctx.fillRect(bx, by, Math.ceil(w * k), 5);
          ctx.fillStyle = '#ffd9c8'; ctx.fillRect(bx, by, Math.ceil(w * k), 1);
          A.draw(ctx, 'coin0', bx - 9, by + 10, { variant: 'p2_redcoin' });
          J.font.draw(ctx, this.got + '/' + this.coins.length, bx + w + 5, by - 1, { color: '#ffd9c8', outline: OUT });
        }
      }
    }
  }
  class RedCoin extends Ent {
    constructor(L, x, y) { super(L, x + 2, y + 1, 12, 14); this.kind = 'redcoin'; this.on = false; this.ring = null; this.alwaysAwake = true; }
    show(ring) { this.on = true; this.ring = ring; this.t = 0; this.level.particles.burst(this.cx, this.cy, 6, { color: ['#ffffff', '#ff8a6a'], speed: 1.6, life: 18, size: 1, fade: true }); }
    hide() { this.on = false; this.level.particles.burst(this.cx, this.cy, 4, { color: ['#c8c0e0', '#ffffff'], speed: 1, life: 14, size: 1, fade: true }); }
    update() { this.t++; if (this.on && playerAlive(this.p) && J.overlap(this, this.p)) { this.dead = true; this.ring.collect(this); } }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, 12, 14, cx, cy)) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy);
      if (!this.on) { if ((this.level.t + this.x * 3) % 120 < 8) { ctx.fillStyle = '#ffd9c8'; ctx.fillRect(X, Y - 8, 1, 1); } return; }
      if (this.ring.timer < 120 && this.t % 6 < 3) return;
      const f = Math.floor(this.level.t / 5) % 6, fr = [0, 1, 2, 3, 2, 1][f];
      const pop = this.t < 8 ? -Math.round(Math.sin(this.t / 8 * Math.PI) * 4) : 0;
      A.draw(ctx, 'coin' + fr, X, Y + pop, { variant: 'p2_redcoin' });
    }
  }

  // ======================= 7. DONUT =======================
  class Donut extends Ent {
    constructor(L, x, y, args) { const n = Math.max(1, num(args[0], 1)); super(L, x, y, n * 16, 8); this.kind = 'donut'; this.n = n; this.oy = y; this.platform = true; this.dx = 0; this.dy = 0; this.c = 0; this.state = 0; this.ft = 0; this.alwaysAwake = true; }
    update() {
      this.t++;
      const p = this.p, on = p.onGround && p.ground === this;
      if (this.state === 0) {
        if (on) { this.c++; if (this.c === 1) S.creak(); if (this.c % 12 === 0) S.creak(); } else if (this.c > 0) this.c = Math.max(0, this.c - 2);
        if (this.c >= 36) { this.state = 1; this.ft = 0; this.vy = 0; J.audio.play('crumble'); }
        this.dy = 0;
      } else if (this.state === 1) {
        this.ft++; this.vy = Math.min(this.vy + 0.22, 5.5);
        carry(this, this.x, this.y + this.vy);
        if (this.ft % 3 === 0 && this.onScreen()) this.level.particles.add({ x: this.x + J.rr(2, this.w - 2), y: this.y, vy: -0.5, life: 16, color: J.pick(['#ffd0ec', '#fff6d8']), size: 1, fade: true });
        if (this.y > this.level.room.pxH + 32 || this.ft >= 240) { this.state = 2; setFlags(this, false, false); this.dy = 0; }
      } else if (this.state === 2) {
        this.ft++;
        if (this.ft >= 240) { this.state = 3; this.ft = 0; this.y = this.oy; this.c = 0; setFlags(this, false, true); if (this.onScreen()) { J.audio.play('pop'); this.level.particles.burst(this.cx, this.y + 4, 8, { color: ['#ffffff', '#ffd0ec'], speed: 1.6, life: 18, size: 2, fade: true }); } }
      } else if (++this.ft > 16) this.state = 0;
    }
    draw(ctx, cx, cy) {
      if (this.state === 2 || !vis(this.x, this.y, this.w, 12, cx, cy)) return;
      const sh = this.state === 0 && this.c > 0 ? (this.t % 4 < 2 ? 1 : -1) * (this.c > 18 ? 1 : this.t % 8 < 4 ? 1 : 0) : 0;
      const a = this.state === 3 ? this.ft / 16 : 1;
      for (let i = 0; i < this.n; i++) A.draw(ctx, 'p2_donut', Math.round(this.x - cx) + i * 16 + 8 + sh, Math.round(this.y - cy) + (this.state === 0 && this.c > 0 ? 1 : 0), { alpha: a });
    }
  }

  // ======================= 8. WEIGHT LIFT + SCALE PAIR =======================
  class Lift extends Ent {
    constructor(L, x, y, args, room) {
      const wT = num(args[1], 3); super(L, x + 8 - wT * 8, y, wT * 16, 8);
      this.kind = 'lift'; this.platform = true; this.oy = y; this.range = num(args[0], 4) * TS; this.dx = 0; this.dy = 0; this.alwaysAwake = true; this.style = platStyle(room); this.snd = 0;
    }
    update() {
      this.t++;
      const p = this.p, on = p.onGround && p.ground === this;
      let ny = this.y;
      if (on) ny = Math.min(this.oy + this.range, this.y + 1); else ny = Math.max(this.oy, this.y - 0.7);
      if (on && ny !== this.y && this.t - this.snd > 14) { this.snd = this.t; S.creak(); }
      if (on && !this._on) { J.audio.play('land'); this.dip = 6; }
      if (this.dip > 0) this.dip--;
      carry(this, this.x, ny); this._on = on;
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.oy - 20, this.w, this.range + 40, cx, cy)) return;
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy), OY = Math.round(this.oy - cy), mid = X + this.w / 2;
      // guide rail down the travel, pulley at the top
      ctx.fillStyle = OUT; ctx.fillRect(mid - 2, OY - 12, 4, this.range + 22);
      ctx.fillStyle = '#5c5c80'; ctx.fillRect(mid - 1, OY - 12, 2, this.range + 22);
      ctx.fillStyle = '#a2a6c8'; for (let yy = (OY - 12) | 0; yy < OY + this.range + 8; yy += 6) ctx.fillRect(mid - 1, yy + ((this.y - this.oy) % 6 | 0), 1, 2);
      ctx.fillStyle = OUT; ctx.fillRect(mid - 5, OY - 16, 10, 6); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(mid - 4, OY - 15, 8, 4); ctx.fillStyle = '#eef0ff'; ctx.fillRect(mid - 4, OY - 15, 7, 1);
      ctx.fillStyle = OUT; ctx.fillRect(mid - 5, OY + this.range + 8, 10, 4); ctx.fillStyle = '#5c5c80'; ctx.fillRect(mid - 4, OY + this.range + 9, 8, 2);
      drawPlank(ctx, X, Y, this.w, this.style);
      // weight arrows: lit while sinking
      const on = this._on;
      ctx.fillStyle = on ? '#ffe27a' : OUT;
      for (const ax of [X + 5, X + this.w - 8]) { ctx.fillRect(ax, Y + 9, 3, 1); ctx.fillRect(ax + 1, Y + 10, 1, 1); }
    }
  }
  class Pan extends Ent { // one pan of a scale; the Scale entity moves both
    constructor(owner, x, y, w) { super(owner.level, x, y, w, 8); this.platform = true; this.dx = 0; this.dy = 0; this.alwaysAwake = true; this.owner = owner; this.kind = 'pan'; }
    update() { if (this.owner.dead) this.dead = true; }
    draw() {}
  }
  class Scale extends Ent {
    constructor(L, x, y, args, room) {
      const wT = num(args[2], 2); super(L, x + 8 - wT * 8, y, wT * 16, 8);
      this.kind = 'scale'; this.gap = num(args[0], 5) * TS; this.range = num(args[1], 3) * TS; this.oy = y; this.o = 0; this.alwaysAwake = true; this.style = platStyle(room); this.snd = 0;
    }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      if (!this.a) { this.a = L.add(new Pan(this, this.x, this.oy, this.w)); this.b = L.add(new Pan(this, this.x + this.gap, this.oy, this.w)); }
      const onA = p.onGround && p.ground === this.a, onB = p.onGround && p.ground === this.b;
      const o0 = this.o;
      if (onA) this.o = Math.min(this.range, this.o + 0.9); else if (onB) this.o = Math.max(-this.range, this.o - 0.9); else this.o = J.approach(this.o, 0, 0.4);
      if (this.o !== o0 && (onA || onB) && this.t - this.snd > 14) { this.snd = this.t; S.creak(); }
      carry(this.a, this.a.x, this.oy + this.o); carry(this.b, this.b.x, this.oy - this.o);
    }
    draw(ctx, cx, cy) {
      if (!this.a || !vis(this.x, this.oy - this.range - 40, this.gap + this.w, this.range * 2 + 60, cx, cy)) return;
      const top = this.oy - this.range - 28;
      const ax = this.a.x + this.w / 2, bx = this.b.x + this.w / 2;
      // beam + pulleys, ropes down to each pan
      const X0 = Math.round(ax - cx), X1 = Math.round(bx - cx), TY = Math.round(top - cy);
      ctx.fillStyle = OUT; ctx.fillRect(X0 - 2, TY - 1, X1 - X0 + 4, 4); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X0 - 1, TY, X1 - X0 + 2, 2); ctx.fillStyle = '#eef0ff'; ctx.fillRect(X0 - 1, TY, X1 - X0 + 2, 1);
      drawLine(ctx, ax, top + 4, ax, this.a.y, cx, cy, 'chain'); drawLine(ctx, bx, top + 4, bx, this.b.y, cx, cy, 'chain');
      for (const X of [X0, X1]) { ctx.fillStyle = OUT; J.pxDisc(ctx, X, TY + 1, 4); ctx.fillStyle = '#ffc93a'; J.pxDisc(ctx, X, TY + 1, 3); ctx.fillStyle = OUT; ctx.fillRect(X, TY + 1, 1, 1); }
      drawPlank(ctx, Math.round(this.a.x - cx), Math.round(this.a.y - cy), this.w, this.style);
      drawPlank(ctx, Math.round(this.b.x - cx), Math.round(this.b.y - cy), this.w, this.style);
    }
  }

  // ======================= 9. FIRE BAR / 23. SPIKE BALL =======================
  const barStyle = (room, arg) => (arg && arg !== 'fire' ? arg : arg === 'fire' ? '' : /snow|ice|frost|comet|moon/.test(room.theme || '') ? 'ice' : /station|mother|factory|clock|storm/.test(room.theme || '') ? 'spark' : /swamp|jungle|choco/.test(room.theme || '') ? 'slime' : '');
  const BARCOL = { '': ['#ffd060', '#ff8a2a'], ice: ['#ffffff', '#9fe2f6'], spark: ['#ffffff', '#fff0a0'], slime: ['#f0ffd0', '#b8f06a'] };
  class FireBar extends Ent {
    constructor(L, x, y, args, room) {
      super(L, x, y, 16, 16); this.kind = 'firebar'; this.solid = true; this.n = Math.max(1, num(args[0], 6)); this.sp = num(args[1], 1.6) * DEG; this.ang = num(args[2], 0) * DEG;
      this.style = barStyle(room, args[3]); this.light = 40; this.alwaysAwake = true;
    }
    update() {
      this.t++; this.ang += this.sp;
      const p = this.p;
      if (!playerAlive(p) || Math.abs(p.cx - this.cx) > this.n * 8 + 24 || Math.abs(p.y + p.h / 2 - this.cy) > this.n * 8 + 30) return;
      const cs = Math.cos(this.ang), sn = Math.sin(this.ang);
      for (let i = 1; i <= this.n; i++) if (hitCircle(p, this.cx + cs * i * 8, this.cy + sn * i * 8, 3)) { p.hurt({ x: this.cx + cs * i * 8 - 4, w: 8 }); break; }
      if (this.t % 4 === 0 && this.onScreen()) { const i = 1 + (Math.random() * this.n | 0); this.level.particles.add({ x: this.cx + cs * i * 8, y: this.cy + sn * i * 8, vy: -0.4, life: 12, color: J.pick(BARCOL[this.style] || BARCOL['']), size: 1, fade: true, glow: i === this.n }); }
    }
    draw(ctx, cx, cy) {
      const R = this.n * 8 + 8;
      if (!vis(this.cx - R, this.cy - R, R * 2, R * 2, cx, cy)) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      A.draw(ctx, 'p2_hub', X, Y + 8, {});
      const cs = Math.cos(this.ang), sn = Math.sin(this.ang), v = this.style ? 'p2_' + this.style : '';
      for (let i = 1; i <= this.n; i++) A.draw(ctx, (Math.floor(this.t / 4) + i) % 2 ? 'fireball0' : 'fireball1', X + Math.round(cs * i * 8), Y + Math.round(sn * i * 8) + 4, { variant: v });
    }
  }
  class SpikeBall extends Ent {
    constructor(L, x, y, args) {
      super(L, x, y, 16, 16); this.kind = 'spikeball'; this.solid = true; this.len = num(args[0], 3) * TS; this.sp = num(args[1], 1.4) * DEG; this.ang = num(args[2], 0) * DEG; this.alwaysAwake = true; this.bx = 0; this.by = 0;
    }
    update() {
      this.t++; this.ang += this.sp;
      this.bx = this.cx + Math.cos(this.ang) * this.len; this.by = this.cy + Math.sin(this.ang) * this.len;
      const p = this.p;
      if (playerAlive(p) && hitCircle(p, this.bx, this.by, 7)) p.hurt({ x: this.bx - 4, w: 8 });
    }
    draw(ctx, cx, cy) {
      const R = this.len + 12;
      if (!vis(this.cx - R, this.cy - R, R * 2, R * 2, cx, cy)) return;
      drawLine(ctx, this.cx, this.cy, this.bx, this.by, cx, cy, 'chain');
      A.draw(ctx, 'p2_hub', Math.round(this.cx - cx), Math.round(this.cy - cy) + 8, {});
      A.draw(ctx, 'p2_spikeball', Math.round(this.bx - cx), Math.round(this.by - cy), {});
    }
  }

  // ======================= 10. PENDULUM + SWING PLATFORM =======================
  class Pendulum extends Ent {
    constructor(L, x, y, args) {
      const len = num(args[0], 5) * TS; super(L, x, y, 16, len);
      this.kind = 'pendulum'; this.ax = x + 8; this.ay = y + 3; this.len = len; this.amp = num(args[1], 60) * DEG;
      this.om = 0.042 * Math.sqrt(80 / len) * num(args[2], 1); this.ph = num(args[3], 0) * DEG; this.alwaysAwake = true; this.bx = this.ax; this.by = this.ay + len; this.side = 0;
    }
    update() {
      this.t++;
      const a = this.amp * Math.sin(this.om * this.t + this.ph);
      this.bx = this.ax + Math.sin(a) * this.len; this.by = this.ay + Math.cos(a) * this.len;
      const p = this.p;
      if (playerAlive(p) && hitCircle(p, this.bx, this.by, 10)) p.hurt({ x: this.bx - 4, w: 8 });
      const s = J.sign(a); // whoosh through the bottom of the arc
      if (s !== this.side) { this.side = s; if (this.onScreen(60)) snd((c, t) => hiss(c, t, 0.22, 0.12, 300, 1200)); }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.ax - this.len - 14, this.ay - 4, this.len * 2 + 28, this.len + 20, cx, cy)) return;
      const X = Math.round(this.ax - cx), Y = Math.round(this.ay - cy);
      drawLine(ctx, this.ax, this.ay, this.bx, this.by, cx, cy, 'chain');
      ctx.fillStyle = OUT; ctx.fillRect(X - 6, Y - 4, 12, 7); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X - 5, Y - 3, 10, 5); ctx.fillStyle = '#eef0ff'; ctx.fillRect(X - 5, Y - 3, 9, 1); ctx.fillStyle = '#5c5c80'; ctx.fillRect(X - 5, Y + 1, 10, 1);
      A.draw(ctx, 'p2_spikebig', Math.round(this.bx - cx), Math.round(this.by - cy), {});
    }
  }
  class SwingPlat extends Ent {
    constructor(L, x, y, args, room) {
      const wT = num(args[3], 3), len = num(args[0], 5) * TS; super(L, x + 8 - wT * 8, y + len, wT * 16, 8);
      this.kind = 'swingplat'; this.platform = true; this.ax = x + 8; this.ay = y + 3; this.len = len; this.amp = num(args[1], 45) * DEG;
      this.om = 0.042 * Math.sqrt(80 / len) * num(args[2], 1); this.ph = num(args[4], 0) * DEG; this.dx = 0; this.dy = 0; this.alwaysAwake = true; this.style = platStyle(room);
    }
    update() {
      this.t++;
      const a = this.amp * Math.sin(this.om * this.t + this.ph);
      carry(this, this.ax + Math.sin(a) * this.len - this.w / 2, this.ay + Math.cos(a) * this.len - 3);
    }
    draw(ctx, cx, cy) {
      if (!vis(this.ax - this.len - this.w, this.ay - 4, this.len * 2 + this.w * 2, this.len + 20, cx, cy)) return;
      const X = Math.round(this.ax - cx), Y = Math.round(this.ay - cy);
      drawLine(ctx, this.ax - 2, this.ay, this.x + 3, this.y + 1, cx, cy, 'chain'); drawLine(ctx, this.ax + 2, this.ay, this.x + this.w - 3, this.y + 1, cx, cy, 'chain');
      ctx.fillStyle = OUT; ctx.fillRect(X - 6, Y - 4, 12, 7); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X - 5, Y - 3, 10, 5); ctx.fillStyle = '#eef0ff'; ctx.fillRect(X - 5, Y - 3, 9, 1);
      drawPlank(ctx, Math.round(this.x - cx), Math.round(this.y - cy), this.w, this.style);
    }
  }

  // ======================= 11. TRACK PLATFORM =======================
  class TrackPlat extends Ent {
    constructor(L, x, y, args, room) {
      const wT = num(args[1], 3); super(L, x + 8 - wT * 8, y, wT * 16, 8);
      this.kind = 'tplat'; this.platform = true; this.dx = 0; this.dy = 0; this.alwaysAwake = true; this.style = platStyle(room);
      this.speed = num(args[2], 1); this.waiting = args[3] === 'wait';
      // path nodes (platform top-centre), from moves like r6d3l6u3
      const pts = [[x + 8, y]]; let px = x + 8, py = y;
      const re = /([udlr])(\d+(?:\.\d+)?)/g; let m;
      while ((m = re.exec(args[0] || 'r4'))) { const n = +m[2] * TS; if (m[1] === 'r') px += n; else if (m[1] === 'l') px -= n; else if (m[1] === 'u') py -= n; else py += n; pts.push([px, py]); }
      this.loop = Math.abs(px - pts[0][0]) < 1 && Math.abs(py - pts[0][1]) < 1 && pts.length > 2;
      this.pts = pts; this.seg = []; let tot = 0;
      for (let i = 0; i < pts.length - 1; i++) { const l = Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1]); this.seg.push(l); tot += l; }
      this.total = tot || 1; this.s = 0; this.dirS = 1;
      // rail dots every 8 px
      const dots = [];
      for (let i = 0; i < pts.length - 1; i++) { const l = this.seg[i], n = Math.round(l / 8); for (let k = 0; k < n; k++) dots.push(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / n, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / n); }
      this.dots = dots;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
      this.bb = [x0 - this.w / 2, y0 - 4, x1 - x0 + this.w, y1 - y0 + 16];
    }
    at(s) {
      for (let i = 0; i < this.seg.length; i++) { if (s <= this.seg[i] || i === this.seg.length - 1) { const k = this.seg[i] ? Math.min(1, s / this.seg[i]) : 0, a = this.pts[i], b = this.pts[i + 1]; this.px = a[0] + (b[0] - a[0]) * k; this.py = a[1] + (b[1] - a[1]) * k; return; } s -= this.seg[i]; }
    }
    update() {
      this.t++;
      const p = this.p;
      if (this.waiting) { if (p.onGround && p.ground === this) { this.waiting = false; S.click(true); } else { this.dx = 0; this.dy = 0; return; } }
      if (this.loop) this.s = (this.s + this.speed) % this.total;
      else { this.s += this.speed * this.dirS; if (this.s >= this.total) { this.s = this.total; this.dirS = -1; } else if (this.s <= 0) { this.s = 0; this.dirS = 1; } }
      this.at(this.s);
      carry(this, this.px - this.w / 2, this.py);
    }
    draw(ctx, cx, cy) {
      const b = this.bb;
      if (!vis(b[0], b[1], b[2], b[3], cx, cy)) return;
      const d = this.dots, vw = J.view.w, vh = J.view.h;
      for (let i = 0; i < d.length; i += 2) {
        const X = Math.round(d[i] - cx), Y = Math.round(d[i + 1] - cy) + 3;
        if (X < -4 || Y < -4 || X > vw + 4 || Y > vh + 4) continue;
        ctx.fillStyle = OUT; ctx.fillRect(X - 1, Y - 1, 3, 3); ctx.fillStyle = (i / 2) % 2 ? '#a2a6c8' : '#eef0ff'; ctx.fillRect(X, Y, 1, 1);
      }
      for (let i = 0; i < this.pts.length; i++) {
        if (this.loop && i === this.pts.length - 1) break;
        const X = Math.round(this.pts[i][0] - cx), Y = Math.round(this.pts[i][1] - cy) + 3;
        ctx.fillStyle = OUT; ctx.fillRect(X - 3, Y - 3, 7, 7); ctx.fillStyle = '#ffc93a'; ctx.fillRect(X - 2, Y - 2, 5, 5); ctx.fillStyle = '#fff0a0'; ctx.fillRect(X - 2, Y - 2, 3, 2); ctx.fillStyle = OUT; ctx.fillRect(X, Y, 1, 1);
      }
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy);
      drawPlank(ctx, X, Y, this.w, this.style);
      // rail clamp under the middle
      ctx.fillStyle = OUT; ctx.fillRect(X + this.w / 2 - 3, Y + 1, 6, 5); ctx.fillStyle = '#ffc93a'; ctx.fillRect(X + this.w / 2 - 2, Y + 2, 4, 3);
      if (this.waiting && this.t % 40 < 20) J.font.draw(ctx, '!', X + this.w / 2, Y - 10, { color: '#ffe27a', outline: OUT, align: 'center' });
    }
  }

  // ======================= 12. BUMPER =======================
  class Bumper extends Ent {
    constructor(L, x, y, args) { super(L, x - 2, y - 2, 20, 20); this.kind = 'bumper'; this.hit = 0; this.cool = 0; this.pow = num(args[0], 6.2); this.light = 24; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      if (this.hit > 0) this.hit--;
      if (this.cool > 0) { this.cool--; return; }
      if (!playerAlive(p) || p.state === 'cutscene' || !hitCircle(p, this.cx, this.cy, 10)) return;
      let nx = p.cx - this.cx, ny = p.y + p.h / 2 - this.cy; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
      if (ny > -0.3 && p.onGround) { ny = -0.55; const k = Math.hypot(nx, ny); nx /= k; ny /= k; }
      p.vx = nx * this.pow; p.vy = ny * this.pow - 1; if (p.onGround) { p.y -= 2; p.onGround = false; }
      if (Math.abs(p.vx) > K.RUN) fling(L, p.vx, 24);
      p.jumpHeld = false; p.airJumps = 0; p.canDash = true; p.dashT = 0; p.poundT = 0; p.wallLock = 9; p.sqx = 0.8; p.sqy = 1.2;
      this.hit = 10; this.cool = 8; S.boing(); L.hitstop(2); L.shake(2, 5);
      L.popScore(this.cx, this.y - 6, 10);
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 8, r1: 20, life: 10, color: '#ffffff' });
      L.particles.burst(this.cx + nx * 10, this.cy + ny * 10, 6, { color: ['#ffffff', '#ffe27a', '#ff8a6a'], speed: 2.5, angle: Math.atan2(ny, nx), spread: 1.4, life: 16, size: 2, fade: true });
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - 4, this.y - 4, 28, 28, cx, cy)) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      if (this.hit > 4) { ctx.save(); ctx.translate(X, Y); const s = 1 + (this.hit - 4) * 0.05; ctx.scale(s, s); A.draw(ctx, 'p2_bumper1', 0, 0, {}); ctx.restore(); }
      else { A.draw(ctx, 'p2_bumper0', X, Y, {}); if ((this.t + this.x) % 50 < 5) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 3, Y - 3, 2, 2); } }
    }
  }

  // ======================= 13. TELEPORTER =======================
  class Tele extends Ent {
    constructor(L, x, y, args) { super(L, x, y + 11, 16, 5); this.kind = 'tele'; this.id = args[0] || '0'; this.auto = args[1] === 'auto'; this.block = false; this.seq = 0; this.arrive = 0; this.flash = 0; this.light = 30; this.layer = 'front'; this.alwaysAwake = true; }
    onPad(p) { return p.onGround && Math.abs(p.cx - this.cx) < 7 && Math.abs(p.y + p.h - (this.y + 5)) < 3; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      if (this.arrive > 0) this.arrive--;
      if (this.flash > 0) this.flash--;
      if (this.mate === undefined) this.mate = this.room.entities.find((e) => e.kind === 'tele' && e.id === this.id && e !== this) || null;
      if (this.seq) {
        if (!owns(p, this)) { this.seq = 0; return; }
        this.seq++;
        const at = this.seq > 14 ? this.mate : this; // pinned to this pad, then to the one he arrives on
        p.x = at.cx - p.w / 2; p.vx = 0; p.vy = 0; p.onGround = true;
        if (this.seq === 8) p.draw = NODRAW;
        if (this.seq === 14) {
          const m = this.mate;
          p.x = m.cx - p.w / 2; p.y = m.y + 5 - p.h; if (p.scarf) for (const s of p.scarf) { s.x = s.px = p.cx; s.y = s.py = p.y + 8; }
          L.cam.snap(L, p); m.arrive = 24; m.block = m.auto; m.flash = 12; this.flash = 12;
          L.particles.burst(m.cx, m.y - 8, 18, { color: ['#ffffff', '#d6a8ff', '#8ee0ff'], speed: 2.6, life: 26, size: 2, fade: true, drag: 0.92 });
        }
        if (this.seq === 18) delete p.draw;
        if (this.seq >= 24) { this.seq = 0; free(p, this); }
        return;
      }
      const on = playerAlive(p) && this.onPad(p);
      if (this.block) { if (!on) this.block = false; return; }
      this.near = on && !!this.mate && canTake(p) && this.arrive === 0;
      if (this.near && (this.auto || J.input.pressed.up)) {
        take(p, this); p.onGround = true; this.seq = 1; S.warp();
        L.particles.burst(this.cx, this.y - 8, 14, { color: ['#ffffff', '#d6a8ff', '#8ee0ff'], speed: 2.2, life: 22, size: 2, fade: true, drag: 0.92 });
      }
    }
    draw(ctx, cx, cy) {
      const on = vis(this.x, this.y - 40, 16, 48, cx, cy);
      if (on) {
        const X = Math.round(this.cx - cx), Y = Math.round(this.y + 5 - cy);
        A.draw(ctx, 'p2_tele', X, Y, {});
        // running lights + a soft column
        const k = Math.floor(this.t / 6) % 4;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 6 + k * 3, Y - 3, 2, 1); ctx.fillRect(X + 4 - k * 3, Y - 3, 2, 1);
        const act = this.seq || this.arrive;
        ctx.globalAlpha = act ? 0.5 : 0.13 + 0.05 * Math.sin(this.t * 0.1); ctx.fillStyle = act ? '#ffffff' : '#d6a8ff';
        const hw = act ? Math.max(1, 7 - Math.abs((this.seq || (24 - this.arrive)) - 8) * 0.6 | 0) : 6;
        ctx.fillRect(X - hw, Y - 34, hw * 2, 30); ctx.globalAlpha = 1;
        ctx.fillStyle = '#eec0ff';
        for (let i = 0; i < 3; i++) { const yy = ((this.t * (act ? 2 : 0.5) + i * 11) % 30) | 0; ctx.fillRect(X - 5 + i * 4, Y - 5 - yy, 1, 2); }
        if (this.near && !this.auto && !this.seq) { const b = Math.floor(this.t / 15) % 2; J.font.draw(ctx, '^', X, Y - 46 - b, { color: '#ffffff', outline: OUT, align: 'center' }); }
      }
      if (this.flash > 0) { ctx.globalAlpha = this.flash / 12 * 0.45; ctx.fillStyle = '#f0e0ff'; ctx.fillRect(0, 0, J.view.w, J.view.h); ctx.globalAlpha = 1; }
    }
  }

  // ======================= 14. GRAVITY ZONE (flip) / LOW-G ZONE / LIFT BEAM =======================
  function flipDraw(ctx, cx, cy) {
    const yc = Math.round(this.y + this.h / 2 - cy);
    ctx.save(); ctx.translate(0, 2 * yc); ctx.scale(1, -1);
    J.Player.prototype.draw.call(this, ctx, cx, cy);
    ctx.restore();
  }
  class GravZone extends Ent {
    constructor(L, x, y, args) { super(L, x, y, num(args[0], 6) * TS, num(args[1], 6) * TS); this.kind = 'gravzone'; this.layer = 'back'; this.alwaysAwake = true; this.flyCam = true; this.g = false; this.buf = 0; this.coy = 0; this.jh = false; this.pulse = 0; }
    fx(up) {
      const p = this.p, L = this.level;
      S.flip(up); this.pulse = 14;
      L.particles.burst(p.cx, p.y + p.h / 2, 10, { color: ['#ffffff', '#d6a8ff', '#8ee0ff'], speed: 2, life: 20, size: 2, fade: true, drag: 0.9 });
    }
    update() {
      this.t++;
      const p = this.p, L = this.level, room = L.room, inp = J.input;
      if (this.pulse > 0) this.pulse--;
      const my = p.y + p.h / 2;
      const inside = p.cx > this.x && p.cx < this.x + this.w && my > this.y && my < this.y + this.h;
      if (!owns(p, this)) {
        if (!(inside && canTake(p) && playerAlive(p))) return;
        const vx = p.vx, vy = p.vy;
        take(p, this); p.vx = vx; p.vy = vy; p.draw = flipDraw; this.g = false; this.buf = 0; this.coy = 0; this.jh = false; this.fx(true);
        p.flying = true; // the camera centres Jamie instead of framing his 'feet' low on screen
      } else if (!inside) { free(p, this); p.jumpHeld = false; this.fx(false); return; }
      // ---- mirrored platforming: gravity pulls up, the ceiling is the floor ----
      if (p.iframes > 0) p.iframes--;
      const d = dirIn();
      if (d) { const turning = J.sign(p.vx) === -d && Math.abs(p.vx) > 0.3; p.vx = J.approach(p.vx, d * K.RUN, turning ? (this.g ? K.TURN : K.AIR_ACC * 1.4) : this.g ? K.ACC : K.AIR_ACC); p.facing = d; }
      else p.vx = J.approach(p.vx, 0, this.g ? K.DEC : K.AIR_DEC);
      if (inp.pressed.jump) this.buf = K.BUFFER; else if (this.buf > 0) this.buf--;
      if (this.g) this.coy = K.COYOTE; else if (this.coy > 0) this.coy--;
      if (this.buf > 0 && this.coy > 0) {
        this.buf = 0; this.coy = 0; this.jh = true; this.g = false;
        p.vy = K.JUMP + (Math.abs(p.vx) > 2 ? K.RUN_JUMP_BONUS : 0); p.sqx = 0.78; p.sqy = 1.22; J.audio.play('jump'); L.dust(p.cx, p.y, 3);
      }
      if (!inp.held.jump) { if (this.jh && p.vy > -K.CUT) p.vy = -K.CUT; this.jh = false; }
      let g = p.vy > 0 ? K.G_UP : K.G_DOWN;
      if (inp.held.jump && Math.abs(p.vy) < K.APEX_V && !this.g) g *= 0.5;
      p.vy = Math.max(p.vy - g, -K.MAX_FALL);
      const pre = p.vy;
      J.phys.moveX(p, room, L);
      J.phys.moveY(p, room, L);
      const g2 = pre < 0 && p.vy === 0;
      if (g2 && !this.g && pre < -3.5) { p.sqx = 1.2; p.sqy = 0.8; L.dust(p.cx, p.y, 4); J.audio.play('land'); }
      this.g = g2;
      // hanging spikes ('v') are the floor spikes of the flipped world; a ceiling that is solid
      // floor spikes ('^') is just their flat base
      if (p.overlapsTile(SPIKES_V)) { p.hurt({ x: p.cx - 4, w: 8 }); if (p.state === 'hurt') p.vy = 3.4; return; }
      p.onGround = g2;
      if (g2) p.animDist += Math.abs(p.vx);
      if (p.x < 0) { p.x = 0; p.vx = 0; } else if (p.x + p.w > room.pxW) { p.x = room.pxW - p.w; p.vx = 0; }
      if (p.y + p.h < -48) { free(p, this); p.die('pit'); }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.h, cx, cy, 0)) return;
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy), w = this.w, h = this.h;
      const x0 = Math.max(0, X), x1 = Math.min(J.view.w, X + w), y0 = Math.max(0, Y), y1 = Math.min(J.view.h, Y + h);
      ctx.globalAlpha = 0.16 + (this.pulse > 0 ? this.pulse * 0.012 : 0); ctx.fillStyle = '#b07ae0'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      // chevrons drifting upward
      ctx.globalAlpha = 0.5; ctx.fillStyle = '#eec0ff';
      for (let gx = 8; gx < w; gx += 24) for (let gy = 0; gy < h + 24; gy += 24) {
        const xx = X + gx, yy = Y + h - ((gy + this.t * 0.6 + (gx % 48 ? 12 : 0)) % (h + 8));
        if (yy < Y + 2 || yy > Y + h - 4 || xx < -8 || xx > J.view.w + 8) continue;
        ctx.fillRect(xx, yy, 2, 1); ctx.fillRect(xx - 2, yy + 1, 2, 1); ctx.fillRect(xx + 2, yy + 1, 2, 1); ctx.fillRect(xx - 4, yy + 2, 2, 1); ctx.fillRect(xx + 4, yy + 2, 2, 1);
      }
      // dashed frame
      ctx.globalAlpha = 0.8; ctx.fillStyle = '#d6a8ff';
      const o = (this.t >> 2) % 8;
      for (let k = -o; k < w; k += 8) { const a = Math.max(0, k), b = Math.min(w, k + 4); if (b > a) { ctx.fillRect(X + a, Y, b - a, 1); ctx.fillRect(X + w - b, Y + h - 1, b - a, 1); } }
      for (let k = -o; k < h; k += 8) { const a = Math.max(0, k), b = Math.min(h, k + 4); if (b > a) { ctx.fillRect(X + w - 1, Y + a, 1, b - a); ctx.fillRect(X, Y + h - b, 1, b - a); } }
      ctx.globalAlpha = 1;
    }
  }
  class LowG extends Ent {
    constructor(L, x, y, args) { super(L, x, y, num(args[0], 8) * TS, num(args[1], 6) * TS); this.kind = 'lowg'; this.layer = 'back'; this.k = J.clamp(num(args[2], 55), 10, 100) / 100; this.was = false; }
    update() {
      this.t++;
      const p = this.p;
      const inside = playerAlive(p) && p.state !== 'cutscene' && p.cx > this.x && p.cx < this.x + this.w && p.y + p.h / 2 > this.y && p.y + p.h / 2 < this.y + this.h;
      if (inside && !p.onGround) { p.vy -= (p.vy < 0 ? K.G_UP : K.G_DOWN) * (1 - this.k); if (p.vy > 3.2) p.vy = 3.2; }
      if (inside !== this.was) { this.was = inside; S.flip(inside); }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.h, cx, cy, 0)) return;
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy), w = this.w, h = this.h;
      const x0 = Math.max(0, X), x1 = Math.min(J.view.w, X + w), y0 = Math.max(0, Y), y1 = Math.min(J.view.h, Y + h);
      ctx.globalAlpha = 0.12; ctx.fillStyle = '#8ee0ff'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.globalAlpha = 0.6; ctx.fillStyle = '#e6fbff';
      for (let i = 0; i < (w * h) / 900; i++) { // slow motes
        const xx = X + ((J.hash(i, 3, 1) * w + Math.sin(this.t * 0.01 + i) * 6) % w), yy = Y + h - ((J.hash(i, 7, 2) * h + this.t * 0.15) % h);
        if (xx > 0 && xx < J.view.w && yy > 0 && yy < J.view.h) ctx.fillRect(xx | 0, yy | 0, 1 + (i % 3 === 0), 1 + (i % 3 === 0));
      }
      ctx.globalAlpha = 0.7; ctx.fillStyle = '#9fe2f6';
      const o = (this.t >> 3) % 8;
      for (let k = -o; k < w; k += 8) { const a = Math.max(0, k), b = Math.min(w, k + 3); if (b > a) { ctx.fillRect(X + a, Y, b - a, 1); ctx.fillRect(X + a, Y + h - 1, b - a, 1); } }
      ctx.globalAlpha = 1;
    }
  }
  class Beam extends Ent {
    constructor(L, x, y, args) { const h = num(args[0], 6) * TS; super(L, x - 2, y + 16 - h, 20, h); this.kind = 'beam'; this.by = y + 16; this.sp = num(args[1], 2.6); this.light = 40; this.was = false; }
    update() {
      this.t++;
      const p = this.p;
      const inside = playerAlive(p) && p.state !== 'cutscene' && p.cx > this.x && p.cx < this.x + this.w && p.y + p.h > this.y && p.y < this.by;
      if (inside) {
        const target = J.input.held.down ? 1.4 : -this.sp;
        if (!dirIn()) p.vx = J.approach(p.vx, J.clamp((this.cx - p.cx) * 0.12, -1, 1), 0.12);
        p.vy = J.approach(p.vy, target, 0.9); p.jumpHeld = false; p.airJumps = 0;
        if (p.onGround && target < 0) { p.y -= 1; p.onGround = false; }
        if (this.t % 3 === 0) this.level.particles.add({ x: p.cx + J.rr(-6, 6), y: p.y + p.h, vy: 1, life: 12, color: J.pick(['#8ee0ff', '#ffffff']), size: 1, fade: true });
      }
      if (inside !== this.was) { this.was = inside; if (inside) S.flip(true); }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.h, cx, cy)) return;
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy), B = Math.round(this.by - cy);
      ctx.globalAlpha = 0.18 + 0.04 * Math.sin(this.t * 0.2); ctx.fillStyle = '#8ee0ff'; ctx.fillRect(X + 2, Y, 16, B - Y - 5);
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#e6fbff'; ctx.fillRect(X + 6, Y, 8, B - Y - 5);
      ctx.globalAlpha = 0.75;
      for (let i = 0; i < 6; i++) { const yy = B - 6 - ((this.t * 1.6 + i * (this.h / 6)) % (this.h - 8)); ctx.fillRect(X + 3 + (i * 5) % 14, yy | 0, 1, 4); }
      ctx.globalAlpha = 1;
      A.draw(ctx, 'p2_tele', X + 10, B, {});
      ctx.fillStyle = this.t % 8 < 4 ? '#ffffff' : '#8ee0ff'; ctx.fillRect(X + 4, B - 3, 12, 1);
    }
  }

  // ======================= 15. BUBBLES =======================
  class Bubble extends Ent {
    constructor(L, x, y, rise, speed) { super(L, x - 9, y - 9, 18, 5); this.kind = 'bubble'; this.platform = true; this.dx = 0; this.dy = 0; this.bx = x; this.rise = rise; this.sp = speed; this.y0 = y; this.ride = 0; this.alwaysAwake = true; this.ph = Math.random() * 6; }
    pop() {
      if (this.dead) return;
      this.dead = true; const L = this.level;
      if (this.onScreen(40)) { J.audio.play('pop'); L.particles.add({ type: 'sprite', sprite: 'p2_bubble_pop', x: this.cx, y: this.y + 9, life: 8, fade: true }); L.particles.burst(this.cx, this.y + 9, 6, { color: ['#ffffff', '#9fe2f6'], speed: 2, life: 14, size: 1, fade: true }); }
    }
    update() {
      this.t++;
      const p = this.p, L = this.level, on = p.onGround && p.ground === this;
      if (on) { if (this.ride === 0) { S.bubble(); this.sq = 6; } this.ride++; }
      if (this.sq > 0) this.sq--;
      const ny = this.y - (on ? this.sp * 0.75 : this.sp), nx = this.bx + Math.sin(this.t * 0.05 + this.ph) * 3 - 9;
      const t = L.room.tileAt(Math.floor((nx + 9) / TS), Math.floor((ny - 1) / TS));
      if (SOLID.has(t) || this.y0 - ny > this.rise || this.ride > 170 || ny < -24) { this.pop(); return; }
      carry(this, nx, ny);
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, 20, 20, cx, cy)) return;
      if (this.ride > 110 && this.t % 6 < 3) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + 9 - cy) + (this.sq > 0 ? 1 : 0);
      const grow = Math.min(1, this.t / 14);
      ctx.globalAlpha = 0.22; ctx.fillStyle = '#9fe2f6'; J.pxDisc(ctx, X, Y, Math.round(9 * grow)); ctx.globalAlpha = 1;
      if (grow < 1) { ctx.fillStyle = '#9fe2f6'; J.pxRing(ctx, X, Y, Math.round(9 * grow)); }
      else A.draw(ctx, 'p2_bubble', X, Y, this.sq > 0 ? { sx: 1.1, sy: 0.9 } : {});
    }
  }
  class BubbleSpawner extends Ent {
    constructor(L, x, y, args) { super(L, x, y + 9, 16, 7); this.kind = 'bubblespawner'; this.period = Math.max(30, num(args[0], 150)); this.rise = num(args[1], 8) * TS; this.sp = num(args[2], 0.7); this.t = num(args[3], 0); }
    update() {
      this.t++;
      const L = this.level;
      if (this.t % this.period === 0 && this.onScreen(220)) { L.add(new Bubble(L, this.cx, this.y - 6, this.rise, this.sp)); if (this.onScreen()) S.bubble(); }
      if (this.t % this.period > this.period - 30 && this.t % 5 === 0 && this.onScreen()) L.particles.add({ x: this.cx + J.rr(-4, 4), y: this.y + 2, vy: -0.8, life: 14, color: '#c8f0ff', size: 1, fade: true });
    }
    draw(ctx, cx, cy) { if (vis(this.x, this.y, 16, 8, cx, cy)) A.draw(ctx, 'p2_vent', Math.round(this.cx - cx), Math.round(this.y + 7 - cy), {}); }
  }

  // ======================= 16. WIND ZONE =======================
  class WindZone extends Ent {
    constructor(L, x, y, args) { super(L, x, y, num(args[0], 8) * TS, num(args[1], 5) * TS); this.kind = 'windzone'; this.fx = num(args[2], 10) / 10; this.fy = num(args[3], 0) / 10; this.layer = 'front'; this.was = false; }
    push(e, room, L) {
      if (this.fx) { const vx = e.vx; e.vx = this.fx; J.phys.moveX(e, room, e.isPlayer ? L : null); e.vx = e.hitWall ? 0 : vx; }
    }
    update() {
      this.t++;
      const p = this.p, L = this.level, room = L.room;
      const inside = playerAlive(p) && p.state !== 'cutscene' && J.overlap(this, p);
      if (inside) {
        this.push(p, room, L);
        if (this.fy && !p.onGround) p.vy += this.fy * 0.32;
        else if (this.fy < -1.4 && p.onGround) { p.y -= 1; p.onGround = false; p.vy = -1; }
        if (this.fy < 0 && p.vy < this.fy * 2.2) p.vy = this.fy * 2.2;
      }
      if (inside !== this.was) { this.was = inside; if (inside) S.gust(); }
      if (this.fx && this.t % 2 === 0) for (const e of room.entities) if (e.enemy && !e.dead && !e.dying && e.w <= 16 && e.gravity && J.overlap(this, e)) this.push(e, room, L);
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.h, cx, cy, 0)) return;
      const X = this.x - cx, Y = this.y - cy, w = this.w, h = this.h, n = Math.max(4, (w * h) / 700 | 0);
      const sp = Math.hypot(this.fx, this.fy) || 1, ux = this.fx / sp, uy = this.fy / sp, len = 6 + sp * 5;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < n; i++) {
        const life = 40 + (i * 7) % 30, k = ((this.t + i * 13) % life) / life;
        const sx = J.hash(i, (this.t + i * 13) / life | 0, 5) * w, sy = J.hash(i, (this.t + i * 13) / life | 0, 9) * h;
        const px = ((sx + ux * k * sp * 60) % w + w) % w, py = ((sy + uy * k * sp * 60) % h + h) % h;
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.55;
        const xx = Math.round(X + px), yy = Math.round(Y + py);
        if (xx < -20 || yy < -20 || xx > J.view.w + 20 || yy > J.view.h + 20) continue;
        if (Math.abs(ux) >= Math.abs(uy)) ctx.fillRect(xx, yy + Math.round(Math.sin(k * 6 + i) * 1.5), Math.round(len), 1); else ctx.fillRect(xx + Math.round(Math.sin(k * 6 + i) * 1.5), yy, 1, Math.round(len));
      }
      ctx.globalAlpha = 1;
    }
  }

  // ======================= 17. CRATE + TNT =======================
  class Crate extends Ent {
    constructor(L, x, y, args) { super(L, x, y, 16, 16); this.kind = 'crate'; this.solid = true; this.item = args[0] || ''; this.pushT = 0; this.slide = 0; }
    smash() {
      if (this.dead) return;
      this.dead = true; const L = this.level;
      for (let k = 0; k < 6; k++) L.particles.add({ type: 'debris', x: this.cx + J.rr(-5, 5), y: this.cy + J.rr(-5, 5), vx: J.rr(-2, 2), vy: J.rr(-4.5, -1.5), g: 0.3, life: 50, color: '#c8955a', color2: '#5e3a24' });
      J.audio.play('break'); L.popScore(this.cx, this.y - 4, 50);
      if (this.item === 'coin') { L.addCoin(this.cx, this.y); L.add(new J.CoinPop(L, this.cx, this.y + 8)); }
      else if (this.item && J.POWER_ICON[this.item]) L.add(J.makeItem(L, this.item, this.cx, this.y + 16));
    }
    update() {
      this.t++;
      const L = this.level, room = L.room, p = this.p;
      const wasAir = !this.onGround, pvy = this.vy;
      this.vy = Math.min(this.vy + 0.35, 6.5);
      J.phys.moveY(this, room, L);
      if (this.onGround && wasAir && pvy > 2) { J.audio.play('thud'); L.dust(this.cx, this.y + 16, 5); L.shake(2, 5); }
      if (this.y > room.pxH + 32) { this.dead = true; return; }
      if (pvy > 2) { // a falling crate flattens foes and bonks Jamie
        for (const e of room.entities) if (e.enemy && !e.dead && !e.dying && J.overlap(this, e) && e.hit) e.hit('bump', this);
        if (playerAlive(p) && J.overlap(this, p) && p.y > this.y) { p.hurt(this); this.smash(); return; }
      }
      if (!playerAlive(p)) return;
      const vOver = p.y + p.h > this.y + 3 && p.y < this.y + this.h - 1;
      // smashed by a dash, Mega Jamie or a ground pound
      if ((p.dashT > 0 || p.mega > 0) && vOver && p.x + p.w >= this.x - 2 && p.x <= this.x + this.w + 2) { this.smash(); return; }
      if (p.ground === this && p.poundT > 0) { this.smash(); return; }
      // pushing: walk into a side for a moment
      const d = dirIn();
      const side = d > 0 && Math.abs(p.x + p.w - this.x) < 2.5 ? 1 : d < 0 && Math.abs(p.x - (this.x + this.w)) < 2.5 ? -1 : 0;
      if (side && vOver && p.onGround && p.state === 'normal' && this.onGround) {
        if (++this.pushT > 7) {
          this.vx = side; J.phys.moveX(this, room, L);
          if (!this.hitWall) { p.x = side > 0 ? this.x - p.w : this.x + this.w; p.vx = side * 0.9; p.animDist += 1; if (this.t % 8 === 0) { L.dust(side > 0 ? this.x : this.x + this.w, this.y + 16, 1, -side); S.creak(); } }
          this.vx = 0;
        }
      } else this.pushT = 0;
    }
    draw(ctx, cx, cy) { if (vis(this.x, this.y, 16, 16, cx, cy)) A.draw(ctx, 'p2_crate', Math.round(this.x - cx) + 8, Math.round(this.y - cy) + 16, {}); }
  }
  class TNT extends Ent {
    constructor(L, x, y) { super(L, x, y, 16, 16); this.kind = 'tnt'; this.solid = true; this.fuse = 0; this.light = 0; }
    ignite(n) { if (this.fuse === 0 || n < this.fuse) { if (this.fuse === 0) S.fuse(); this.fuse = Math.max(1, n); } }
    update() {
      this.t++;
      const L = this.level, room = L.room, p = this.p;
      this.vy = Math.min(this.vy + 0.35, 6.5); J.phys.moveY(this, room, L);
      if (this.y > room.pxH + 32) { this.dead = true; return; }
      if (this.fuse > 0) {
        this.light = 30;
        if (this.fuse % 8 === 0) S.fuse();
        if (this.fuse % 2 === 0) L.particles.add({ x: this.cx + 4, y: this.y - 3, vx: J.rr(-0.8, 0.8), vy: J.rr(-1.6, -0.4), g: 0.08, life: 12, color: J.pick(['#ffffff', '#ffe27a', '#ff8a2a']), size: 1, glow: true });
        if (--this.fuse === 0) { this.dead = true; explode(L, this.cx, this.cy, this); return; }
      } else {
        if (landed(this, p) || bonked(this, p)) this.ignite(70);
        else if (p.ground === this && p.poundT > 0) this.ignite(8);
        else if (p.dashT > 0 && J.overlap(p, { x: this.x - 3, y: this.y, w: 22, h: 16 })) this.ignite(12);
        else for (const e of room.entities) if (e.projectile && !e.dead && e.x + e.w > this.x - 2 && e.x < this.x + 18 && e.y + e.h > this.y - 2 && e.y < this.y + 18) { this.ignite(14); if (e.pop && e.kind !== 'yoyo') e.pop(); break; }
      }
      track(this, p);
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y - 6, 16, 22, cx, cy)) return;
      const X = Math.round(this.x - cx) + 8, Y = Math.round(this.y - cy) + 16;
      const hot = this.fuse > 0 && (this.fuse < 24 ? this.fuse % 4 < 2 : this.fuse % 10 < 5);
      const s = this.fuse > 0 && this.fuse < 16 ? 1 + (16 - this.fuse) * 0.012 : 1;
      A.draw(ctx, 'p2_fuse', X + 3, Y - 16, {});
      if (s > 1) { ctx.save(); ctx.translate(X, Y); ctx.scale(s, s); A.draw(ctx, 'p2_tnt', 0, 0, { variant: hot ? 'p2_lit' : '' }); ctx.restore(); }
      else A.draw(ctx, 'p2_tnt', X, Y, { variant: hot ? 'p2_lit' : '' });
      if (this.fuse > 0) { ctx.fillStyle = this.t % 4 < 2 ? '#ffffff' : '#ffe27a'; ctx.fillRect(X + 5, Y - 21, 2, 2); }
    }
  }

  // ======================= 18. MINE CART =======================
  class Cart extends Ent {
    constructor(L, x, y, args) {
      super(L, x - 2, y + 4, 20, 12); this.kind = 'minecart'; this.ox = this.x; this.oy = this.y;
      this.dir = args[0] === 'l' || args[0] === '-1' ? -1 : 1; this.speed = num(args[1], 34) / 10;
      this.state = 0; this.buf = 0; this.coy = 0; this.jh = false; this.gone = 0; this.spin = 0; this.alwaysAwake = true;
    }
    reset() { this.x = this.ox; this.y = this.oy; this.vx = 0; this.vy = 0; this.state = 0; this.layer = undefined; if (this.onScreen()) { J.audio.play('pop'); this.level.particles.burst(this.cx, this.cy, 10, { color: ['#ffffff', '#e8dcc8'], speed: 1.8, life: 18, size: 2, fade: true }); } }
    crash() {
      const L = this.level, p = this.p;
      if (owns(p, this)) { free(p, this); p.vx = this.dir * 1.9; p.vy = -7.2; p.jumpHeld = false; p.onGround = false; p.airJumps = 0; }
      J.audio.play('break'); J.audio.play('thud'); L.shake(5, 14); L.hitstop(3);
      for (let k = 0; k < 8; k++) L.particles.add({ type: 'debris', x: this.cx + J.rr(-8, 8), y: this.cy + J.rr(-5, 5), vx: J.rr(-2.5, 2.5) - this.dir, vy: J.rr(-5, -1.5), g: 0.3, life: 55, color: k % 2 ? '#c8955a' : '#a2a6c8', color2: '#5e3a24' });
      L.particles.burst(this.cx + this.dir * 10, this.cy, 10, { color: ['#ffffff', '#ffe27a'], speed: 3, life: 16, size: 1, fade: true });
      for (const e of L.room.entities) if (e.kind === 'cartstop' && Math.abs(e.cx - (this.cx + this.dir * 18)) < 12 && Math.abs(e.cy - this.cy) < 16) e.hit = 14; // the buffer flinches
      this.state = 3; this.gone = 150; this.layer = undefined;
    }
    update() {
      this.t++;
      const L = this.level, room = L.room, p = this.p, inp = J.input;
      if (this.state === 3) { if (--this.gone <= 0 && !J.overlap(p, { x: this.ox, y: this.oy - 16, w: 20, h: 28 })) this.reset(); return; }
      const riding = this.state === 1 && owns(p, this);
      if (this.state === 1 && !riding) this.state = 2; // Jamie was knocked out: the cart runs on empty
      if (this.state === 0) {
        this.vy = Math.min(this.vy + 0.4, 7); J.phys.moveY(this, room, L);
        if (canTake(p) && playerAlive(p) && p.vy > 0 && !p.onGround && p.x + p.w > this.x + 2 && p.x < this.x + this.w - 2 && p.y + p.h > this.y - 2 && p.y + p.h < this.y + 10) {
          take(p, this); this.state = 1; this.layer = 'front'; this.buf = 0; this.jh = false; this.vx = this.dir * 0.8;
          J.audio.play('land'); S.load(); L.dust(this.cx, this.y + this.h, 6); p.sqx = 1.25; p.sqy = 0.75;
        }
        return;
      }
      // ---- rolling ----
      this.vx = J.approach(this.vx, this.dir * this.speed, 0.14);
      if (riding) {
        if (p.iframes > 0) p.iframes--;
        if (inp.pressed.jump) this.buf = K.BUFFER; else if (this.buf > 0) this.buf--;
        if (inp.pressed.up) { // bail out
          free(p, this); p.vx = this.vx * 0.6; p.vy = -K.JUMP; p.jumpHeld = true; p.onGround = false; J.audio.play('jump'); this.state = 2; this.layer = undefined;
        }
      }
      if (this.onGround) this.coy = K.COYOTE; else if (this.coy > 0) this.coy--;
      if (this.state === 1 && this.buf > 0 && this.coy > 0) { this.buf = 0; this.coy = 0; this.vy = -6.3; this.jh = true; J.audio.play('jump'); L.dust(this.cx, this.y + this.h, 4); }
      if (!inp.held.jump || this.state !== 1) { if (this.jh && this.vy < K.CUT) this.vy = K.CUT; this.jh = false; }
      this.vy = Math.min(this.vy + (this.vy < 0 ? K.G_UP : K.G_DOWN), 7.5);
      const wasAir = !this.onGround, pvy = this.vy;
      J.phys.moveX(this, room, L);
      if (this.hitWall) { this.crash(); return; }
      J.phys.moveY(this, room, L);
      if (this.onGround && wasAir && pvy > 2) { J.audio.play('thud'); L.dust(this.cx, this.y + this.h, 5); L.shake(2, 5); }
      if (this.y > room.pxH + 40) { if (this.state === 1 && owns(p, this)) { free(p, this); p.y = room.pxH + 30; } this.state = 3; this.gone = 120; this.layer = undefined; return; }
      this.spin += Math.abs(this.vx);
      if (this.onGround) {
        if (this.t % 3 === 0) L.particles.add({ x: this.cx - this.dir * 8, y: this.y + this.h - 1, vx: -this.dir * J.rr(0.5, 2), vy: J.rr(-1.6, -0.3), g: 0.12, life: 10, color: J.pick(['#ffffff', '#ffe27a', '#ff8a2a']), size: 1, glow: true });
        if (this.t % 9 === 0 && this.onScreen()) S.rattle();
      }
      if (this.state === 1) {
        // the cart rams foes out of the way (a box that also covers Jamie)
        const bx = Math.min(this.x, this.x + this.dir * 10), by = this.y - 20;
        for (const e of room.entities) if (e.enemy && !e.dead && !e.dying && e.x + e.w > bx && e.x < bx + this.w + 10 && e.y + e.h > by && e.y < this.y + this.h && e.hit) { if (e.hit('mega', p) !== 'pass') { L.hitstop(2); L.shake(2, 5); } }
        p.x = this.cx - p.w / 2; p.y = this.y + this.h - 6 - p.h; p.vx = 0; p.vy = this.onGround ? 0 : this.vy; p.onGround = this.onGround; p.facing = this.dir;
      }
    }
    draw(ctx, cx, cy) {
      if (this.state === 3 || !vis(this.x - 4, this.y - 4, 28, 20, cx, cy)) return;
      const bounce = this.onGround && this.state && (this.spin % 12 < 2) ? 1 : 0;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y - cy) - 2 + bounce;
      const w = Math.floor(this.spin / 5) % 2 ? 'p2_wheel1' : 'p2_wheel0';
      A.draw(ctx, w, X - 6, Y + 10 - bounce, {}); A.draw(ctx, w, X + 6, Y + 10 - bounce, {});
      A.draw(ctx, 'p2_cart', X, Y, {});
      if (this.state === 0 && this.t % 60 < 30) { J.font.draw(ctx, this.dir > 0 ? '>>' : '<<', X, Y - 12, { color: '#ffe27a', outline: OUT, align: 'center' }); }
    }
  }

  // ======================= 19. LAMP POST =======================
  class Lamp extends Ent {
    constructor(L, x, y, args) { super(L, x + 3, y - 16, 10, 32); this.kind = 'lamp'; this.r = num(args[0], 110); this.on = args[1] === 'on'; this.light = this.on ? this.r : 18; this.lightA = this.on ? 1 : 0.55; this.grow = this.on ? 1 : 0; this.alwaysAwake = true; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      if (!this.on && playerAlive(p) && J.overlap(this, p)) {
        this.on = true; J.audio.play('checkpoint'); S.click(true);
        L.particles.burst(this.cx, this.y + 8, 16, { color: ['#ffffff', '#ffe27a', '#ffd060'], speed: 2.6, life: 28, size: 2, fade: true, drag: 0.92, glow: true });
        L.particles.add({ type: 'ring', x: this.cx, y: this.y + 8, r0: 6, r1: 40, life: 16, color: '#ffe27a' });
      }
      if (this.on) {
        this.grow = Math.min(1, this.grow + 0.05); this.light = Math.max(18, this.r * J.ease.outQuad(this.grow)); this.lightA = 0.55 + 0.45 * this.grow;
        if (this.t % 30 === 0 && this.onScreen()) L.particles.add({ x: this.cx + J.rr(-5, 5), y: this.y + J.rr(4, 12), vy: -0.3, life: 30, color: '#fff6c0', size: 1, fade: true });
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - 12, this.y - 8, 34, 44, cx, cy)) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + 32 - cy);
      if (this.on) { ctx.globalAlpha = 0.16 + 0.04 * Math.sin(this.t * 0.13); ctx.fillStyle = '#ffe27a'; J.pxDisc(ctx, X, Y - 24, 11); ctx.globalAlpha = 0.12; J.pxDisc(ctx, X, Y - 24, 16); ctx.globalAlpha = 1; }
      A.draw(ctx, 'p2_lamp', X, Y, { variant: this.on ? 'p2_lampon' : '' });
      if (!this.on && this.t % 50 < 25) { ctx.fillStyle = '#8ee0ff'; ctx.fillRect(X - 1, Y - 25, 2, 2); }
    }
  }

  // ======================= 20. NOTE BLOCK =======================
  class NoteBlock extends Ent {
    constructor(L, x, y) { super(L, x, y, 16, 16); this.kind = 'note'; this.solid = true; this.dip = 0; this.up = 0; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      if (this.dip > 0) this.dip--;
      if (this.up > 0) this.up--;
      // the chain of notes resets once Jamie stands on anything else
      if (p.onGround && !(p.ground && p.ground.kind === 'note')) L._notes = 0;
      if (p.onGround && p.ground === this && playerAlive(p) && p.state !== 'cutscene') {
        const held = J.input.held.jump || p.buffer > 0; p.buffer = 0;
        const n = L._notes = (L._notes || 0) + 1;
        p.vy = held ? -8.1 : -5.0; p.onGround = false; p.jumpHeld = false; p.airJumps = 0; p.canDash = true; p.y -= 1; p.sqx = 0.75; p.sqy = 1.25;
        this.dip = 10; S.note(n - 1);
        L.particles.add({ type: 'text', text: '+', x: this.cx, y: this.y - 4, life: 1, color: '#fff' });
        L.particles.burst(this.cx, this.y, 5, { color: ['#ff9ad8', '#8ee0ff', '#ffe27a', '#b8f06a'], speed: 2, angle: -Math.PI / 2, spread: 1.6, life: 24, size: 2, fade: true, g: 0.05 });
      } else if (bonked(this, p)) { this.up = 10; S.note(0); L.particles.burst(this.cx, this.y, 4, { color: ['#ff9ad8', '#ffe27a'], speed: 1.6, angle: -Math.PI / 2, spread: 1.4, life: 20, size: 2, fade: true }); for (const e of L.entities) if (e.enemy && !e.dead && e.x < this.x + 18 && e.x + e.w > this.x - 2 && Math.abs(e.y + e.h - this.y) < 4 && e.hit) e.hit('bump', p); }
      track(this, p);
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y - 6, 16, 28, cx, cy)) return;
      const off = this.dip > 0 ? Math.round(Math.sin(this.dip / 10 * Math.PI) * 4) : this.up > 0 ? -Math.round(Math.sin(this.up / 10 * Math.PI) * 4) : 0;
      A.draw(ctx, 'p2_note', Math.round(this.x - cx) + 8, Math.round(this.y - cy) + 16 + off, {});
    }
  }

  // ======================= 21. CHEST =======================
  class Chest extends Ent {
    constructor(L, x, y, args) { super(L, x, y + 3, 16, 13); this.kind = 'chest'; this.item = args[0] || 'coins'; this.open = 0; this.near = false; this.light = 20; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      if (this.open) { if (this.open < 30) this.open++; return; }
      this.near = playerAlive(p) && p.state === 'normal' && J.overlap(this, p);
      const stomp = this.near && p.vy > 2 && p.prevBottom <= this.y + 6;
      if (this.near && ((J.input.pressed.up && p.onGround) || stomp)) {
        this.open = 1; this.near = false; this.light = 44;
        if (stomp) { p.vy = -4.5; p.jumpHeld = false; }
        S.fanfare(); L.hitstop(4); L.shake(2, 8);
        L.particles.burst(this.cx, this.y, 22, { color: ['#ffffff', '#ffe27a', '#ffd060', '#8ee0ff'], speed: 3.2, angle: -Math.PI / 2, spread: 2, life: 36, size: 2, fade: true, drag: 0.93, g: 0.04 });
        L.particles.add({ type: 'ring', x: this.cx, y: this.y, r0: 4, r1: 30, life: 14, color: '#ffe27a' });
        const icon = J.POWER_ICON[this.item];
        if (icon && A.defs[icon]) L.add(J.makeItem(L, this.item, this.cx, this.y + 12, { emerge: true })); // rises out of the chest, like out of a block
        else { const n = num(this.item.replace(/\D/g, ''), 10); for (let i = 0; i < n; i++) L.add(new J.ent.Coin(L, this.cx - 8, this.y - 14, { loose: true, life: 480, vx: (i - (n - 1) / 2) * 0.45 + J.rr(-0.3, 0.3), vy: J.rr(-6, -3.5) })); }
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y - 20, 16, 36, cx, cy)) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + 13 - cy);
      if (this.open) { const pop = this.open < 8 ? -Math.round(Math.sin(this.open / 8 * Math.PI) * 3) : 0; A.draw(ctx, 'p2_chest1', X, Y + pop, {}); return; }
      const hop = this.near ? 0 : (this.t % 120 < 8 ? -Math.round(Math.sin((this.t % 120) / 8 * Math.PI) * 2) : 0);
      A.draw(ctx, 'p2_chest0', X, Y + hop, {});
      if (this.t % 45 < 5) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X + 4, Y - 11 + hop, 2, 2); }
      if (this.near) { const k = Math.floor(this.t / 15) % 2; J.font.draw(ctx, '^', X, Y - 24 - k, { color: '#ffffff', outline: OUT, align: 'center' }); }
    }
  }

  // ======================= 22. SIGNPOST =======================
  class Sign extends Ent {
    constructor(L, x, y, args) {
      super(L, x, y, 16, 16); this.kind = 'signpost'; this.layer = 'back'; this.show = 0;
      const text = (args.join(':') || 'HELLO!').replace(/_/g, ' ').toUpperCase();
      this.lines = [];
      for (const para of text.split('|')) { let ln = ''; for (const w of para.split(' ')) { if (ln && (ln + ' ' + w).length > 22) { this.lines.push(ln); ln = w; } else ln = ln ? ln + ' ' + w : w; } this.lines.push(ln); }
      this.bw = Math.max(...this.lines.map((s) => J.font.width(s))) + 10; this.bh = this.lines.length * 9 + 7;
    }
    update() {
      this.t++;
      const p = this.p, near = playerAlive(p) && Math.abs(p.cx - this.cx) < 30 && Math.abs(p.y + p.h - (this.y + 16)) < 40;
      if (near && this.show === 0) J.audio.play('move');
      this.show = J.approach(this.show, near ? 1 : 0, 0.12);
      if (!this.front) this.front = this.level.add(new Front(this));
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, 16, 16, cx, cy)) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + 16 - cy);
      A.draw(ctx, 'p2_sign', X, Y, {});
      if (this.show < 0.3 && this.t % 60 < 30) J.font.draw(ctx, '!', X, Y - 27, { color: '#ffe27a', outline: OUT, align: 'center' });
    }
    drawFront(ctx, cx, cy) {
      if (this.show <= 0.05) return;
      const k = J.ease.outBack(this.show), w = this.bw, h = this.bh;
      const X = Math.round(this.cx - cx), Y = Math.round(this.y - cy);
      const bx = J.clamp(X - (w >> 1), 3, Math.max(3, J.view.w - w - 3)), by = Math.max(3, Y - 8 - h - Math.round(k * 4));
      ctx.globalAlpha = Math.min(1, this.show * 1.6);
      ctx.fillStyle = OUT; ctx.fillRect(bx, by - 1, w, h + 2); ctx.fillRect(bx - 1, by, w + 2, h);
      ctx.fillStyle = '#fff6d8'; ctx.fillRect(bx, by, w, h); ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, w, 1); ctx.fillStyle = '#e8d0a8'; ctx.fillRect(bx, by + h - 1, w, 1);
      const tx = J.clamp(X, bx + 5, bx + w - 6); // tail
      ctx.fillStyle = OUT; ctx.fillRect(tx - 3, by + h, 7, 1); ctx.fillRect(tx - 2, by + h + 1, 5, 1); ctx.fillRect(tx - 1, by + h + 2, 3, 1); ctx.fillRect(tx, by + h + 3, 1, 1);
      ctx.fillStyle = '#fff6d8'; ctx.fillRect(tx - 2, by + h - 1, 5, 2); ctx.fillRect(tx - 1, by + h + 1, 3, 1); ctx.fillRect(tx, by + h + 2, 1, 1);
      for (let i = 0; i < this.lines.length; i++) J.font.draw(ctx, this.lines[i], bx + 5, by + 4 + i * 9, { color: '#3a1a4a' });
      ctx.globalAlpha = 1;
    }
  }

  // ======================= 23. LASER GATE =======================
  const D4 = { r: [1, 0, 0], d: [0, 1, 1], l: [-1, 0, 2], u: [0, -1, 3], 0: [0, -1, 3], 1: [1, 0, 0], 2: [0, 1, 1], 3: [-1, 0, 2] };
  class Laser extends Ent {
    constructor(L, x, y, args) {
      super(L, x, y, 16, 16); this.kind = 'laser'; this.solid = true; this.alwaysAwake = true;
      this.d = D4[args[0]] || D4.r; this.max = num(args[1], 6) * TS; this.onT = num(args[2], 60); this.offT = Math.max(50, num(args[3], 90)); this.t = num(args[4], 0);
      this.len = 0; this.fire = false; this.warn = 0; this.light = 0; this.hb = { x: 0, y: 0, w: 0, h: 0 };
    }
    measure() {
      const room = this.level.room, d = this.d; let n = 0;
      while (n < this.max / TS && !SOLID.has(room.tileAt(Math.floor(this.cx / TS) + d[0] * (n + 1), Math.floor(this.cy / TS) + d[1] * (n + 1)))) n++;
      this.len = n * TS;
      const x0 = this.cx + d[0] * 8, y0 = this.cy + d[1] * 8, x1 = x0 + d[0] * this.len, y1 = y0 + d[1] * this.len;
      this.hb.x = Math.min(x0, x1) - (d[0] ? 0 : 2); this.hb.y = Math.min(y0, y1) - (d[1] ? 0 : 2); this.hb.w = d[0] ? this.len : 4; this.hb.h = d[1] ? this.len : 4;
    }
    update() {
      this.t++;
      const per = this.onT + this.offT, ph = this.t % per, p = this.p, vis2 = this.onScreen(this.max);
      if (ph === 0 || !this.len) this.measure();
      this.fire = ph >= this.offT; this.warn = !this.fire && ph >= this.offT - 40 ? (ph - (this.offT - 40)) / 40 : 0;
      this.light = this.fire ? 50 : this.warn ? 20 : 0;
      if (ph === this.offT - 40 && vis2) S.charge();
      if (ph === this.offT && vis2) { S.zap(); this.level.shake(1, 4); }
      if (this.fire) {
        if (playerAlive(p) && J.overlap(this.hb, p)) p.hurt({ x: this.hb.x + this.hb.w / 2 - 4, w: 8 });
        if (this.t % 2 === 0 && vis2) { const d = this.d; this.level.particles.add({ x: this.cx + d[0] * (8 + this.len) + J.rr(-2, 2), y: this.cy + d[1] * (8 + this.len) + J.rr(-2, 2), vx: -d[0] * J.rr(0.5, 2) + J.rr(-1, 1), vy: -d[1] * J.rr(0.5, 2) + J.rr(-1, 1), life: 10, color: J.pick(['#ffffff', '#ff8a6a', '#ffe27a']), size: 1, glow: true }); }
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - this.max, this.y - this.max, this.max * 2 + 16, this.max * 2 + 16, cx, cy)) return;
      const d = this.d, X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      const x0 = X + d[0] * 8, y0 = Y + d[1] * 8, len = this.len;
      if (this.fire) { // core + glow, with a wobbling edge
        const w = this.t % 4 < 2 ? 6 : 4;
        ctx.fillStyle = '#e8343c'; if (d[0]) ctx.fillRect(d[0] > 0 ? x0 : x0 - len, y0 - w / 2, len, w); else ctx.fillRect(x0 - w / 2, d[1] > 0 ? y0 : y0 - len, w, len);
        ctx.fillStyle = '#ff8a6a'; if (d[0]) ctx.fillRect(d[0] > 0 ? x0 : x0 - len, y0 - 2, len, 4); else ctx.fillRect(x0 - 2, d[1] > 0 ? y0 : y0 - len, 4, len);
        ctx.fillStyle = '#ffffff'; if (d[0]) ctx.fillRect(d[0] > 0 ? x0 : x0 - len, y0 - 1, len, 2); else ctx.fillRect(x0 - 1, d[1] > 0 ? y0 : y0 - len, 2, len);
        ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, x0 + d[0] * len, y0 + d[1] * len, this.t % 4 < 2 ? 3 : 2);
      } else if (this.warn) { // telegraph: a thin dotted line that fills in, blinking faster
        const blink = Math.floor(this.warn * this.warn * 14) % 2 === 0;
        ctx.fillStyle = blink ? '#ff8a6a' : '#ffffff'; ctx.globalAlpha = 0.45 + this.warn * 0.5;
        for (let k = 0; k < len; k += 4) { if (d[0]) ctx.fillRect(x0 + d[0] * k - (d[0] < 0 ? 2 : 0), y0, 2, 1); else ctx.fillRect(x0, y0 + d[1] * k - (d[1] < 0 ? 2 : 0), 1, 2); }
        ctx.globalAlpha = 1;
      }
      drawRot(ctx, 'p2_laser', X, Y, d[2], {});
      if (this.fire || this.warn) { ctx.fillStyle = this.fire || this.t % 4 < 2 ? '#ffffff' : '#ff8a6a'; J.pxDisc(ctx, X + d[0] * 6, Y + d[1] * 6, this.fire ? 2 : 1 + Math.round(this.warn * 2)); }
    }
  }

  // ======================= 24. BOOST PAD =======================
  class BoostPad extends Ent {
    constructor(L, x, y, args) { super(L, x, y + 11, 16, 5); this.kind = 'boostpad'; this.dir = args[0] === 'l' || args[0] === '-1' ? -1 : 1; this.sp = num(args[1], 47) / 10; this.bt = 0; this.cool = 0; this.light = 16; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      if (this.cool > 0) this.cool--;
      if (this.bt > 0) {
        this.bt--;
        if (p.state !== 'normal' || p.hitWall || dirIn() === -this.dir) this.bt = 0;
        else { p.vx = this.dir * this.sp; p.facing = this.dir; if (this.t % 2 === 0) L.particles.add({ x: p.cx - this.dir * 6, y: p.y + J.rr(4, p.h - 2), vx: -this.dir * 1.5, life: 12, color: J.pick(['#ffffff', '#ffe27a', '#8ee0ff']), size: 2, fade: true, shrink: true }); }
      }
      if (this.cool === 0 && playerAlive(p) && p.state === 'normal' && p.onGround && p.x + p.w > this.x + 2 && p.x < this.x + 14 && Math.abs(p.y + p.h - (this.y + 5)) < 3) {
        this.bt = 34; this.cool = 30; p.vx = this.dir * this.sp; p.facing = this.dir;
        J.audio.play('dash'); S.flip(true); L.shake(2, 5);
        L.particles.burst(this.cx, this.y, 10, { color: ['#ffffff', '#ffe27a', '#8ee0ff'], speed: 3, angle: this.dir > 0 ? Math.PI : 0, spread: 1, life: 18, size: 2, fade: true });
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, 16, 6, cx, cy)) return;
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy);
      ctx.fillStyle = OUT; ctx.fillRect(X, Y, 16, 5); ctx.fillStyle = '#24479c'; ctx.fillRect(X + 1, Y + 1, 14, 3); ctx.fillStyle = '#3a8ee8'; ctx.fillRect(X + 1, Y + 1, 14, 1);
      const o = (this.t >> 1) % 6;
      for (let k = -6; k < 16; k += 6) { // chevrons sliding the way it flings
        const xx = this.dir > 0 ? k + o : 13 - k - o;
        ctx.fillStyle = this.cool > 20 ? '#ffffff' : '#ffe27a';
        for (let r = 0; r < 3; r++) { const px = xx + (this.dir > 0 ? (r === 1 ? 1 : 0) : (r === 1 ? -1 : 0)); if (px >= 1 && px <= 13) ctx.fillRect(X + px, Y + 1 + r, 2, 1); }
      }
    }
  }

  // ======================= 8b. SEESAW =======================
  // seesaw:<w tiles>:<max deg>  a plank on a pivot that tips toward Jamie's weight and levels out
  // when he leaves. Its platform top follows the slope under Jamie (only Jamie: keep foes off it).
  class Seesaw extends Ent {
    constructor(L, x, y, args, room) {
      const hl = Math.max(2, num(args[0], 6)) * 8;
      super(L, x + 8 - hl, y + 4, hl * 2, 8);
      this.kind = 'seesaw'; this.platform = true; this.px = x + 8; this.py = y + 8; this.hl = hl; this.a = 0; this.va = 0;
      this.max = J.clamp(num(args[1], 24), 5, 40) * DEG; this.dx = 0; this.dy = 0; this.alwaysAwake = true; this.style = platStyle(room); this.snd = 0; this.post = -1;
    }
    update() {
      this.t++;
      const p = this.p, on = p.onGround && p.ground === this && playerAlive(p) && p.state !== 'cutscene';
      if (on) this.va += J.clamp((p.cx - this.px) / this.hl, -1, 1) * 0.0016;
      else this.va -= this.a * 0.003; // levels out again
      this.va *= on ? 0.95 : 0.92;
      this.a += this.va;
      if (this.a > this.max || this.a < -this.max) {
        this.a = J.clamp(this.a, -this.max, this.max);
        if (Math.abs(this.va) > 0.01 && this.onScreen()) { J.audio.play('bump'); this.level.dust(this.px + J.sign(this.a) * this.hl * 0.9, this.py + Math.abs(Math.sin(this.a)) * this.hl, 3); }
        this.va = 0;
      }
      const cs = Math.cos(this.a), tn = Math.tan(this.a);
      this.x = this.px - this.hl * cs; this.w = this.hl * 2 * cs;
      const ny = this.py - 4 + (J.clamp(p.cx, this.x, this.x + this.w) - this.px) * tn;
      this.dy = ny - this.y; this.y = ny; this.dx = 0;
      if (on && !boxSolid(this.level.room, p.x + 0.5, ny - p.h, p.w - 1, p.h - 2)) p.y = ny - p.h;
      if (on && Math.abs(this.va) > 0.006 && this.t - this.snd > 18) { this.snd = this.t; S.creak(); }
      if (this.post < 0) { // the post reaches down to the ground below the pivot
        const room = this.level.room, tx = Math.floor(this.px / TS); let ty = Math.floor(this.py / TS) + 1, n = 0;
        while (n < 14 && !SOLID.has(room.tileAt(tx, ty + n))) n++;
        this.post = n >= 14 ? 0 : (ty + n) * TS - this.py;
      }
    }
    draw(ctx, cx, cy) {
      const R = this.hl + 8;
      if (!vis(this.px - R, this.py - R, R * 2, R * 2 + this.post, cx, cy)) return;
      const X = Math.round(this.px - cx), Y = Math.round(this.py - cy);
      if (this.post > 0) { // post + foot
        ctx.fillStyle = OUT; ctx.fillRect(X - 3, Y, 6, this.post);
        ctx.fillStyle = '#5c5c80'; ctx.fillRect(X - 2, Y, 4, this.post); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X - 2, Y, 1, this.post);
        ctx.fillStyle = OUT; ctx.fillRect(X - 6, Y + this.post - 4, 12, 4); ctx.fillStyle = '#8a8aa8'; ctx.fillRect(X - 5, Y + this.post - 3, 10, 3); ctx.fillStyle = '#d0d0e8'; ctx.fillRect(X - 5, Y + this.post - 3, 10, 1);
      }
      // the plank, one pixel column at a time along its length (stays pixel-clean at any tilt)
      const c = PLANK[this.style] || PLANK.wood, sn = Math.sin(this.a), cs = Math.cos(this.a), hl = this.hl;
      for (let i = -hl; i < hl; i++) {
        const x = Math.round(X + i * cs), y = Math.round(Y - 4 + i * sn), edge = i === -hl || i === hl - 1;
        ctx.fillStyle = OUT; ctx.fillRect(x, y - 1, 1, 9);
        if (edge) continue;
        ctx.fillStyle = c[0]; ctx.fillRect(x, y + 1, 1, 5);
        ctx.fillStyle = (i + hl) % 16 === 8 ? c[2] : c[1]; ctx.fillRect(x, y, 1, 2);
        ctx.fillStyle = c[2]; ctx.fillRect(x, y + 5, 1, 2);
        if ((i + hl) % 8 === 4) { ctx.fillStyle = c[2]; ctx.fillRect(x, y + 3, 1, 1); }
      }
      // pivot bolt
      ctx.fillStyle = OUT; J.pxDisc(ctx, X, Y, 3); ctx.fillStyle = '#ffc93a'; J.pxDisc(ctx, X, Y, 2); ctx.fillStyle = '#fff0a0'; ctx.fillRect(X - 1, Y - 1, 1, 1);
    }
  }

  // ======================= 18b. BUFFER STOP =======================
  // cartstop[:l]  a solid railway buffer at the end of a mine-cart run: the cart crashes into it
  // and throws Jamie out. Its buffer faces left (a cart rolling right); ':l' faces right.
  class CartStop extends Ent {
    constructor(L, x, y, args) { super(L, x, y, 16, 16); this.kind = 'cartstop'; this.solid = true; this.flip = args[0] === 'l'; this.hit = 0; }
    update() { if (this.hit > 0) this.hit--; }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, 16, 16, cx, cy)) return;
      const sh = this.hit > 0 ? (this.hit % 4 < 2 ? 1 : -1) : 0;
      A.draw(ctx, 'p2_cartstop', Math.round(this.x - cx) + 8 + sh, Math.round(this.y - cy) + 16, { flip: this.flip, sil: this.hit > 6 ? '#ffffff' : undefined });
    }
  }

  // ======================= 19b. DARK ZONE =======================
  // darkzone:<w>:<h>  part of a room that is dark while Jamie is inside it (a cave mouth, a
  // manor's unlit wing). The first zone in a room drives room.dark for all of them; the switch
  // happens under a short dim, so the lit darkness never pops in.
  class DarkZone extends Ent {
    constructor(L, x, y, args) { super(L, x, y, num(args[0], 10) * TS, num(args[1], 10) * TS); this.kind = 'darkzone'; this.layer = 'front'; this.alwaysAwake = true; this.fade = 0; this.to = false; this.zones = null; }
    update() {
      this.t++;
      const room = this.room, p = this.p;
      if (!this.zones) { this.zones = room.entities.filter((e) => e.kind === 'darkzone'); this.master = this.zones[0] === this; this.base = !!room.dark; }
      if (!this.master) return;
      const px = p.cx, py = p.y + p.h / 2;
      let inside = false;
      for (const z of this.zones) if (px > z.x && px < z.x + z.w && py > z.y && py < z.y + z.h) { inside = true; break; }
      const want = inside || this.base;
      if (this.fade) { this.fade++; if (this.fade === 10) room.dark = this.to; if (this.fade >= 20) this.fade = 0; }
      else if (want !== room.dark) { this.to = want; if (want) this.fade = 1; else { room.dark = false; this.fade = 10; } }
    }
    draw(ctx) {
      if (!this.master || !this.fade) return;
      const a = this.to ? (this.fade < 10 ? this.fade / 10 : 0) : 1 - (this.fade - 10) / 10;
      if (a <= 0) return;
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#060310'; ctx.fillRect(0, 0, J.view.w, J.view.h); ctx.globalAlpha = 1;
    }
  }

  // ======================= 22b. CHECKPOINT FLAG =======================
  // cpflag[:red|blue|green|yellow]  a checkpoint (same rules as 'checkpoint') drawn as a flag
  // pole: a limp grey flag at the foot runs up the pole and flies in colour when touched.
  const flagCol = (room) => { const th = room.theme || ''; return /snow|ice|sea|coral|wreck|storm|ruins|lair|moon|comet|station|nebula|mother/.test(th) ? 'blue' : /forest|jungle|swamp|temple|falls|canopy|meadow|grave|pumpkin/.test(th) ? 'green' : /desert|beach|gumdrop|choco|toybox|carnival|bigtop|sky/.test(th) ? 'yellow' : 'red'; };
  class CpFlag extends J.ent.Checkpoint {
    constructor(L, x, y, args, room) { super(L, x, y); this.col = COLS.includes(args[0]) ? args[0] : flagCol(room); this.raise = -1; }
    update() {
      super.update();
      if (this.raise < 0) this.raise = this.on ? 1 : 0; // already reached before a respawn: flying from the start
      if (this.on && this.raise < 1) { this.raise = Math.min(1, this.raise + 0.045); if (this.level.t % 3 === 0) this.level.particles.add({ x: this.cx + 4, y: this.y + 30 - this.raise * 26, vy: -0.4, life: 16, color: '#ffffff', size: 1, fade: true }); }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - 4, this.y - 4, 26, 40, cx, cy)) return;
      const X = Math.round(this.cx - cx), B = Math.round(this.y + this.h - cy);
      A.draw(ctx, 'p2_flagpole', X, B, {});
      if (!this.on) { A.draw(ctx, 'p2_flag_off', X + 1, B - 15, {}); return; }
      const k = J.ease.outBack(this.raise), fy = Math.round(B - 30 + (1 - k) * 16);
      const f = this.raise < 1 ? 1 : Math.floor(this.level.t / 8) % 3;
      A.draw(ctx, 'p2_flag' + f, X + 1, fy, { variant: 'p2_' + this.col });
      if (this.level.t % 40 < 4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 2, B - 32, 1, 1); }
    }
  }

  // ======================= 23b. CRUSHER (timed piston ram) =======================
  // crusher:<dir d|u|l|r>:<len tiles>:<wait frames>:<phase>:<w tiles>  placed on the tile next to the
  // wall / ceiling / floor it is bolted to; slams `dir` up to len tiles (or to the first solid tile),
  // holds, then winds back. It shakes and puffs steam for half a second before every slam.
  // Solid between slams (ride it, stand on it); only the slam itself hurts.
  const CR_DIR = { d: [0, 1, 0], l: [-1, 0, 1], u: [0, -1, 2], r: [1, 0, 3] };
  class Crusher extends Ent {
    constructor(L, x, y, args) {
      const d = CR_DIR[args[0]] || CR_DIR.d, wT = J.clamp(num(args[4], 2), 1, 4), vert = d[1] !== 0;
      super(L, vert ? x + 8 - wT * 8 : x, vert ? y : y + 8 - wT * 8, vert ? wT * 16 : 16, vert ? 16 : wT * 16);
      this.kind = 'crusher'; this.solid = true; this.alwaysAwake = true; this.d = d; this.wT = wT;
      this.x0 = this.x; this.y0 = this.y; this.len = num(args[1], 3) * TS; this.wait = Math.max(20, num(args[2], 90));
      this.st = 0; this.st_t = -num(args[3], 0); this.o = 0; this.sp = 0; this.reach = 0; this.light = 0;
    }
    setPhase(s) { this.st = s; this.st_t = 0; }
    measure() { // free travel before the head meets a solid tile
      const room = this.level.room, d = this.d; let o = 0;
      while (o < this.len && !boxSolid(room, this.x0 + d[0] * (o + 2) + 1, this.y0 + d[1] * (o + 2) + 1, this.w - 2, this.h - 2)) o += 2;
      return o;
    }
    // push Jamie out of the head's path (to the nearer side of a vertical ram, ahead of a
    // sideways one, or up onto it); false when he is pinned and there is nowhere to go
    shove(p, hx, hy) {
      const room = this.level.room, d = this.d;
      if (d[1]) {
        const lx = hx - p.w - 0.5, rx = hx + this.w + 0.5, a = p.cx < hx + this.w / 2 ? lx : rx, b = a === lx ? rx : lx;
        if (!boxSolid(room, a + 0.5, p.y + 1, p.w - 1, p.h - 2)) { p.x = a; return true; }
        if (!boxSolid(room, b + 0.5, p.y + 1, p.w - 1, p.h - 2)) { p.x = b; return true; }
        return false;
      }
      const nx = d[0] > 0 ? hx + this.w + 0.5 : hx - p.w - 0.5;
      if (!boxSolid(room, nx + 0.5, p.y + 1, p.w - 1, p.h - 2)) { p.x = nx; p.vx = d[0] * 2.5; return true; }
      const ny = hy - p.h - 0.5;
      if (!boxSolid(room, p.x + 0.5, ny + 1, p.w - 1, p.h - 2)) { p.y = ny; return true; }
      return false;
    }
    update() {
      this.t++; this.st_t++;
      const L = this.level, p = this.p, d = this.d, room = L.room, near = this.onScreen(40);
      const rider = p.onGround && p.ground === this && playerAlive(p) && p.state !== 'cutscene';
      let no = this.o;
      if (this.st === 0) { if (this.st_t >= this.wait) { this.setPhase(1); if (near) S.creak(); } }
      else if (this.st === 1) { // telegraph: shake, rattle and puff steam from the mount
        if (this.st_t % 6 === 0 && near) { S.rattle(); L.particles.add({ x: this.cx - d[0] * this.w / 2 + J.rr(-4, 4), y: this.cy - d[1] * this.h / 2 + J.rr(-4, 4), vx: J.rr(-0.6, 0.6), vy: -0.8, life: 22, color: J.pick(['#ffffff', '#c8c0e0']), size: 2, fade: true, g: -0.02 }); }
        if (this.st_t >= 30) { this.setPhase(2); this.reach = this.measure(); this.sp = 2; }
      } else if (this.st === 2) { this.sp = Math.min(this.sp + 1.2, 9); no = Math.min(this.reach, this.o + this.sp); } // slam
      else if (this.st === 3) { if (this.st_t >= 40) this.setPhase(4); } // hold
      else no = Math.max(0, this.o - 1.2); // wind back
      if (no !== this.o) {
        const hx = this.x0 + d[0] * no, hy = this.y0 + d[1] * no;
        if (rider) { // a rider squeezed against a ceiling stops the ram (and is hurt by a slam)
          if (hy < this.y && boxSolid(room, p.x + 0.5, hy - p.h, p.w - 1, p.h - 2)) { if (this.st === 2) p.hurt({ x: p.cx - 4, w: 8 }); no = this.o; }
        } else if (playerAlive(p) && p.state !== 'cutscene' && p.x + p.w > hx && p.x < hx + this.w && p.y + p.h > hy && p.y < hy + this.h) {
          if (this.st === 2) { p.hurt({ x: this.cx - d[0] * 40 - 4, w: 8 }); if (!this.shove(p, hx, hy)) no = this.o; }
          else no = this.o; // winding back never pushes him: it waits
        }
      }
      const slammed = this.st === 2 && this.st_t > 0 && (no >= this.reach || no === this.o);
      if (this.st === 4 && no <= 0) this.setPhase(0);
      // move the head and carry a rider
      const dx = d[0] * (no - this.o);
      this.o = no; this.x = this.x0 + d[0] * no; this.y = this.y0 + d[1] * no;
      if (rider) {
        if (dx && !boxSolid(room, p.x + dx + 0.5, p.y + 2, p.w - 1, p.h - 4)) p.x += dx;
        if (!boxSolid(room, p.x + 0.5, this.y - p.h, p.w - 1, p.h - 2)) p.y = this.y - p.h;
      }
      if (slammed) {
        this.setPhase(3);
        if (rider && d[1] < 0) { p.vy = -7.2; p.onGround = false; p.jumpHeld = false; p.y -= 1; J.audio.play('spring'); } // a rising ram flings its rider
        if (near) {
          J.audio.play('thud'); L.shake(4, 12);
          const ex = this.cx + d[0] * this.w / 2, ey = this.cy + d[1] * this.h / 2;
          if (d[1]) { L.dust(this.x + 4, ey, 5, -1); L.dust(this.x + this.w - 4, ey, 5, 1); } else { L.dust(ex, this.y + 4, 4); L.dust(ex, this.y + this.h - 4, 4); }
        }
      }
      if (this.st === 2) for (const e of L.entities) if (e.enemy && !e.dead && !e.dying && e.hit && J.overlap(this, e)) e.hit('shell', this);
      this.light = this.st === 1 ? 20 : 0;
    }
    draw(ctx, cx, cy) {
      const d = this.d, ext = this.len + 16;
      if (!vis(Math.min(this.x0, this.x0 + d[0] * ext), Math.min(this.y0, this.y0 + d[1] * ext), this.w + Math.abs(d[0]) * ext, this.h + Math.abs(d[1]) * ext, cx, cy)) return;
      const shake = this.st === 1 ? (this.st_t % 4 < 2 ? 1 : -1) : 0;
      // piston rod from the mount to the back of the head
      const rodLen = Math.round(this.o) + 4;
      if (d[1]) {
        const X = Math.round(this.cx - cx) - 3 + shake, Y0 = d[1] > 0 ? Math.round(this.y0 - cy) - 3 : Math.round(this.y0 + 16 - cy) - rodLen + 3;
        ctx.fillStyle = OUT; ctx.fillRect(X, Y0, 6, rodLen); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X + 1, Y0, 4, rodLen); ctx.fillStyle = '#eef0ff'; ctx.fillRect(X + 1, Y0, 1, rodLen); ctx.fillStyle = '#5c5c80'; ctx.fillRect(X + 4, Y0, 1, rodLen);
        const MY = d[1] > 0 ? Math.round(this.y0 - cy) - 3 : Math.round(this.y0 + 16 - cy); // mount plate
        ctx.fillStyle = OUT; ctx.fillRect(X - 4, MY, 14, 3); ctx.fillStyle = '#5c5c80'; ctx.fillRect(X - 3, MY + (d[1] > 0 ? 0 : 1), 12, 2);
      } else {
        const Y = Math.round(this.cy - cy) - 3 + shake, X0 = d[0] > 0 ? Math.round(this.x0 - cx) - 3 : Math.round(this.x0 + 16 - cx) - rodLen + 3;
        ctx.fillStyle = OUT; ctx.fillRect(X0, Y, rodLen, 6); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X0, Y + 1, rodLen, 4); ctx.fillStyle = '#eef0ff'; ctx.fillRect(X0, Y + 1, rodLen, 1); ctx.fillStyle = '#5c5c80'; ctx.fillRect(X0, Y + 4, rodLen, 1);
        const MX = d[0] > 0 ? Math.round(this.x0 - cx) - 3 : Math.round(this.x0 + 16 - cx);
        ctx.fillStyle = OUT; ctx.fillRect(MX, Y - 4, 3, 14); ctx.fillStyle = '#5c5c80'; ctx.fillRect(MX + (d[0] > 0 ? 0 : 1), Y - 3, 2, 12);
      }
      // the head, authored facing down and turned by quarter turns (pixel exact)
      const hw = this.wT * 16, X = Math.round(this.cx - cx) + (d[1] ? shake : 0), Y = Math.round(this.cy - cy) + (d[1] ? 0 : shake);
      ctx.save(); ctx.translate(X, Y); if (d[2]) ctx.rotate(d[2] * Math.PI / 2); ctx.translate(-hw / 2, -8);
      ctx.fillStyle = OUT; ctx.fillRect(0, 0, hw, 13);
      ctx.fillStyle = '#8a8aa8'; ctx.fillRect(1, 1, hw - 2, 11);
      ctx.fillStyle = '#d0d0e8'; ctx.fillRect(1, 1, hw - 2, 1); ctx.fillStyle = '#5c5c80'; ctx.fillRect(1, 10, hw - 2, 2);
      for (let k = 2; k < hw - 2; k += 4) { ctx.fillStyle = (k >> 2) % 2 ? OUT : '#ffd84a'; ctx.fillRect(k, 3, 2, 2); ctx.fillRect(k + 1, 5, 2, 2); } // hazard band
      ctx.fillStyle = '#eef0ff'; ctx.fillRect(2, 8, 1, 1); ctx.fillRect(hw - 3, 8, 1, 1);
      for (let k = 0; k < hw; k += 4) { ctx.fillStyle = OUT; ctx.fillRect(k, 12, 4, 1); ctx.fillRect(k + 1, 13, 2, 2); ctx.fillStyle = '#d0d0e8'; ctx.fillRect(k + 1, 12, 2, 1); ctx.fillRect(k + 1, 13, 1, 1); } // teeth
      if (this.st === 1 && this.st_t % 8 < 4) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#ff5a4a'; ctx.fillRect(1, 1, hw - 2, 11); ctx.globalAlpha = 1; }
      ctx.restore();
    }
  }

  // ======================= registry =======================
  const reg = (kind, C) => J.registerSpawn(kind, (level, x, y, args, room) => new C(level, x, y, args || [], room));
  reg('rope', Rope); reg('barrel', Barrel);
  reg('switch', Switch); reg('sblock', SBlock);
  reg('key', Key); reg('lock', Lock);
  reg('pswitch', PSwitch);
  reg('redring', RedRing); reg('redcoin', RedCoin);
  reg('donut', Donut);
  reg('lift', Lift); reg('scale', Scale);
  reg('firebar', FireBar); reg('spikeball', SpikeBall);
  reg('pendulum', Pendulum); reg('swingplat', SwingPlat);
  reg('tplat', TrackPlat);
  reg('bumper', Bumper);
  reg('tele', Tele);
  reg('gravzone', GravZone); reg('lowg', LowG); reg('beam', Beam);
  reg('bubblespawner', BubbleSpawner);
  reg('windzone', WindZone);
  reg('crate', Crate); reg('tnt', TNT);
  reg('minecart', Cart);
  reg('lamp', Lamp); reg('lightswitch', Lamp);
  reg('note', NoteBlock);
  reg('chest', Chest);
  reg('signpost', Sign);
  reg('laser', Laser);
  reg('boostpad', BoostPad);
  reg('seesaw', Seesaw); reg('cartstop', CartStop); reg('darkzone', DarkZone); reg('cpflag', CpFlag); reg('crusher', Crusher);
  J.props2 = { explode, Rope, Barrel, Switch, SBlock, Key, Lock, PSwitch, RedRing, RedCoin, Donut, Lift, Scale, FireBar, SpikeBall, Pendulum, SwingPlat, TrackPlat, Bumper, Tele, GravZone, LowG, Beam, Bubble, BubbleSpawner, WindZone, Crate, TNT, Cart, Lamp, NoteBlock, Chest, Sign, Laser, BoostPad, Seesaw, CartStop, DarkZone, CpFlag, Crusher, Boom, Fling };
})();
