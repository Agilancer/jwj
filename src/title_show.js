'use strict';
/* The TITLE SHOW: a living attract scene behind and on the title logo.
   A director plays short scripted vignettes back to back (shuffled, no repeats until all have played;
   the first one on a fresh load is the logo landing + dance). Each vignette is a small script on a tiny
   kinematic actor system (sprite / Jamie actors with velocity, gravity, ground, block and logo-surface
   collision) driven by a timeline DSL: seq(run(x), jump(x, 'logo'), routine(), exit(1)) ...
   Interface for ui.title: J.titleShow.enter(env), update(env), draw(ctx, 'back' | 'front', env),
   env = { t, vw, vh, menuOpen, menuBox: {x, y, w, h} | null, promptY }.
   Debug: ?scene=title&show=N plays vignette N first (then N+1...), &hold=1 loops it.
   The vignette list is in docs/roster/title_show.md (and J.titleShow.list()). */
(() => {
  const A = J.art, ui = J.ui;
  const TS = (J.titleShow = Object.assign(J.titleShow || {}, {}));
  if (TS.hosted === undefined) TS.hosted = false;

  // ======================= CONSTANTS =======================
  const GU = 0.264, GD = 0.45, MAXF = 6.5, RUNV = 2.2, WALKV = 1, STOMPV = 4.4, JH = 28; // JH: Jamie's height
  const RUNF = ['run1', 'run2', 'run3', 'run4', 'run5', 'run6'];
  const COINF = [];
  { const SP = [0, 4, 1, 5, 2, 6, 3, 7]; for (let c = 0; c < 60; c++) COINF.push(c < 32 ? 'coin' + SP[c >> 2] : c >= 44 && c < 48 ? 'coin8' : c >= 48 && c < 52 ? 'coin9' : 'coin0'); }
  const CHAIN = [100, 200, 400, 800, 1000, 2000, 4000, 8000];
  const NUMS = {}; const num = (n) => NUMS[n] || (NUMS[n] = String(n));
  const PARTY = ['#ff5a6a', '#ffe060', '#5ad0ff', '#9be466', '#ff9ad8', '#ffffff', '#c890ff'];
  const SPARK = ['#ffffff', '#fff6c0', '#ffe27a'];
  // frame lists from a base name: 'e_tot' -> e_tot1..e_tot4 (or the name itself)
  const FRAMES = new Map();
  const framesOf = (base) => {
    let f = FRAMES.get(base);
    if (f) return f;
    f = [];
    for (let k = 1; A.defs[base + k]; k++) f.push(base + k);
    if (!f.length) f.push(base);
    FRAMES.set(base, f);
    return f;
  };
  const has = (name) => !!A.defs[name];

  // ======================= THE STAGE (a light stand-in for a Level, so J.fx / J.Particles / J.Ambient work) =======================
  const cam = {
    x: 0, y: 0, ix: 0, iy: 0, tr: 0, px: 0, py: 0, ox: 0, oy: 0,
    addTrauma(t) { if (J.save.opts.shake !== false) this.tr = Math.min(1, this.tr + t); },
    punch(dx, dy) { if (J.save.opts.shake !== false) { this.px += dx; this.py += dy; } },
    step(t) {
      this.tr = Math.max(0, this.tr - 0.025);
      const s = this.tr * this.tr * 5;
      this.ox = Math.round(this.px + (s ? (J.hash(t, 1, 7) - 0.5) * 2 * s : 0));
      this.oy = Math.round(this.py + (s ? (J.hash(t, 2, 7) - 0.5) * 2 * s : 0));
      this.px *= 0.72; this.py *= 0.72;
      if (Math.abs(this.px) < 0.3) this.px = 0; if (Math.abs(this.py) < 0.3) this.py = 0;
    },
  };
  // shared particle specs: effects that are emitted every few frames fill one of these in and the pool
  // copies it, so nothing is allocated per frame
  const DUSTO = { type: 'smoke', color: ['#fff6e0', '#e8dcc8', '#c8b8a8'], speed: 1.2, angle: 0, spread: 0, life: 20, size: 2, drag: 0.9, g: -0.02 };
  const SPK1 = { type: 'star', color: null, speed: 1.6, life: 26, size: 1, fade: true, drag: 0.9 };
  const SPK2 = { color: null, speed: 2, life: 24, size: 1, fade: true, drag: 0.92 };
  const P_COIN = { type: 'star', x: 0, y: 0, vx: 0, vy: 0, life: 12, color: '#ffe27a', fade: true };
  const P_LEAF = { type: 'leaf', x: 0, y: 0, vx: 0, vy: 0, life: 50, color: '#6cc04a' };
  const P_LEAF2 = { type: 'leaf', x: 0, y: 0, vx: 0, vy: 0, life: 60, color: '#b8a040' };
  const P_SNOW = { type: 'smoke', x: 0, y: 0, vx: 0, vy: 0, life: 14, size: 1.5, color: '#ffffff' };
  const P_EMBER = { type: 'ember', x: 0, y: 0, vx: 0, vy: 0, life: 26, size: 2 };
  const P_SMOKE = { type: 'smoke', x: 0, y: 0, vx: 0, vy: 0, life: 40, size: 2.5, color: '#5a4a5a' };
  const P_FUSE = { type: 'spark', x: 0, y: 0, vx: 0, vy: 0, life: 8, len: 2, color: '#ffe070' };
  const P_GUST = { type: 'spark', x: 0, y: 0, vx: 0, vy: 0, life: 18, len: 6, color: '#ffffff', fade: true };
  const P_SPRAY = { type: 'bubble', x: 0, y: 0, vx: 0, vy: 0, life: 14, size: 1, color: '#ffffff' };
  const P_ICE = { type: 'star', x: 0, y: 0, vx: 0, vy: 0, life: 10, color: '#c8f0ff', fade: true };
  const spit = (o, x, y, vx = 0, vy = 0) => { o.x = x; o.y = y; o.vx = vx; o.vy = vy; return W.particles.add(o); };
  const W = {
    t: 0, wind: 0, room: null, player: null, cam, ents: [], stopT: 0, slow: 0,
    fl: { c: '#ffffff', t: 0, n: 1, a: 0 },
    flash(c = '#ffffff', n = 6, a = 0.6) { W.fl.c = c; W.fl.t = n; W.fl.n = n; W.fl.a = a; },
    hitstop(n) { W.stopT = Math.max(W.stopT, n); },
    slowMotion(n) { W.slow = Math.max(W.slow, n); },
    shake(px) { cam.addTrauma(Math.min(0.6, px * 0.08)); },
    add(e) { if (W.ents.length < 12) W.ents.push(e); },
    popScore(x, y, n, c) { if (n) this.particles.add({ type: 'text', text: num(n), x, y, life: 40, color: c || '#fff6d0' }); },
    popText(x, y, s, c) { this.particles.add({ type: 'text', text: s, x, y, life: 60, color: c || '#ffe27a' }); },
    dust(x, y, n = 4, dir = 0) { DUSTO.angle = dir ? (dir > 0 ? 0 : Math.PI) : -Math.PI / 2; DUSTO.spread = dir ? 1.2 : Math.PI; this.particles.burst(x, y, n, DUSTO); },
    sparkle(x, y, n = 6, color = SPARK) {
      const stars = (n + 1) >> 1;
      SPK1.color = color; SPK1.size = n > 8 ? 2 : 1; this.particles.burst(x, y, stars, SPK1);
      if (n - stars > 0) { SPK2.color = color; this.particles.burst(x, y, n - stars, SPK2); }
    },
  };
  W.particles = new J.Particles(W);
  // the same stage seen from behind the logo (fireworks, things in the far sky)
  const WB = Object.create(W);
  WB.particles = new J.Particles(WB);
  const AMB = new J.Ambient(W);

  // ---- sound: sparse and quiet. Only key beats, never two within ~8 frames, no haptics on the title ----
  let sfxLast = -99, playReal = null; // playReal: the game's own play() while update() has swapped in quietPlay
  // names the main sound bank lacks (an ability's own sounds: 'drill', 'gale', 'lob'...) go to the ability synth
  const realPlay = (name) => { if (J.sfx2 && !(J.audio.SFX && J.audio.SFX[name])) { J.sfx2(name); return; } const h = J.haptic; J.haptic = null; try { (playReal || J.audio.play)(name); } finally { J.haptic = h; } };
  const sfx = (name, gap = 8) => { if (W.t - sfxLast < gap) return; sfxLast = W.t; realPlay(name); };
  // effects called from J.fx make their own sounds; on the title only a far firework pop or thunder may pass
  let quietLast = -99;
  const quietPlay = (name) => { if ((name === 'pop' || name === 'thunder') && W.t - quietLast > 40 && W.t - sfxLast > 8) { quietLast = W.t; realPlay(name); } };

  // ======================= LOGO =======================
  const LP = () => ui.logoPos;
  const logoReady = () => !!(ui.logoPos && ui.logoPos.settled);
  // the logo's top under a pair of feet: the highest point within 3 px either side (null off the art)
  const surf = (x) => {
    const L = ui.logoPos; if (!L) return null;
    let best = null;
    for (let dx = -3; dx <= 3; dx += 3) { const s = L.surfaceY(x + dx); if (s !== null && (best === null || s < best)) best = s; }
    return best;
  };
  // flat runs of the logo's ragged top where an actor can stand with its head still in view:
  // R = the main dance floor (the ledge right of the banner), RR = the next run right of it,
  // L = the red spring cap on the left, TOP = the banner (often too close to the top edge to stand on)
  const stages = { R: null, RR: null, L: null, TOP: null };
  const mkStage = () => ({ x0: 0, x1: 0, cx: 0, rel: 0, w: 0 });
  const RUNS = []; for (let i = 0; i < 24; i++) RUNS.push(mkStage());
  function scanStages() {
    stages.R = stages.RR = stages.L = stages.TOP = null;
    const L = ui.logoPos; if (!L) return false;
    let n = 0, cur = null, base = 0;
    for (let c = 0; c <= L.w; c++) {
      const s = c < L.w ? L.surfaceY(L.x + c) : null;
      if (s !== null && cur && Math.abs(s - base) <= 2) { cur.x1 = L.x + c; if (s - L.y < cur.rel) cur.rel = s - L.y; continue; }
      if (cur && cur.x1 - cur.x0 >= 8 && n < RUNS.length - 1) n++;
      cur = null;
      if (s !== null) { cur = RUNS[n]; cur.x0 = cur.x1 = L.x + c; cur.rel = s - L.y; base = s; }
    }
    if (cur && cur.x1 - cur.x0 >= 8 && n < RUNS.length - 1) n++;
    let R = null, RR = null, Lf = null, TOP = null;
    for (let i = 0; i < n; i++) {
      const r = RUNS[i]; r.w = r.x1 - r.x0; r.cx = Math.round((r.x0 + r.x1) / 2);
      const u = (r.cx - L.x) / L.w, clear = L.y + r.rel - 31 >= 0;
      if (!TOP || r.rel < TOP.rel) TOP = r;
      if (clear && r.w >= 18 && u > 0.5 && u < 0.9 && (!R || r.rel < R.rel)) R = r;
      if (clear && r.w >= 8 && u < 0.16 && !Lf) Lf = r;
    }
    if (R) for (let i = 0; i < n; i++) { const r = RUNS[i]; if (r.x0 > R.x1 && r.w >= 18 && L.y + r.rel - 31 >= 0 && (!RR || r.w > RR.w)) RR = r; }
    if (!R) for (let i = 0; i < n; i++) { const r = RUNS[i]; if (L.y + r.rel - 31 >= 0 && r.w >= 16 && (!R || r.w > R.w)) R = r; }
    stages.R = R; stages.RR = RR || R; stages.L = Lf || R; stages.TOP = TOP;
    return !!R;
  }
  const nudge = (px) => { if (ui.logoNudge) ui.logoNudge(px); };

  // ======================= ACTORS =======================
  let nextId = 1;
  class Actor {
    constructor() { this.reset(); }
    reset() {
      this.active = false; this.id = nextId++; this.kind = 'spr'; this.tag = '';
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.px = 0; this.py = 0; this.dx = 0; this.dy = 0;
      this.phys = false; this.gm = 1; this.maxf = MAXF; this.lands = true; this.logo = false; this.plat = true; this.on = null;
      this.solid = false; this.w = 12; this.h = 16; this.flip = false;
      this.frames = null; this.rate = 8; this.ft = 0; this.anim = 1; this.frame = ''; this.pose = ''; this.dist = 0;
      this.layer = 2; this.alpha = 1; this.scale = 1; this.sx = 1; this.sy = 1; this.rot = 0; this.sil = ''; this.variant = ''; this.hide = false;
      this.sq = 0; this.dying = ''; this.dieT = 0; this.dieDir = 1; this.flat = ''; this.poofC = null;
      this.emo = ''; this.emoT = 0; this.cmd = null; this.upd = null; this.drawFn = null; this.gearB = null; this.gearF = null; this.onLand = null; this.onGet = null;
      this.collects = false; this.stomper = false; this.stompable = false; this.chain = 0; this.lastStomp = null; this.heavy = 1;
      this.follow = null; this.fox = 0; this.foy = 0; this.look = ''; this.bumpT = 0; this.fadeV = 0; this.cull = false;
      this.tiny = false; this.lift = 0; this.lie = 0; this.scarf = true; this.k0 = 0; this.k1 = 0; this.k2 = 0; this.k3 = 0; this.ref = null; this.str = '';
      this.trail = ''; this.trailC = undefined; this.glow = ''; this.autoL = 0; this.look = ''; this.theme = ''; this.lay = null;
      this.bounce = 0; this.onStomp = null; this.onBump = null; this.squashy = false; this.popT = 0; this.noGet = false; this.cols = null;
    }
    play(c) { this.cmd = c; if (c) c.s(this); return this; }
    run(...cs) { return this.play(cs.length === 1 ? cs[0] : seq(...cs)); }
    emote(e, n = 50) { this.emo = e; this.emoT = n; return this; }
    get top() { return this.y - this.h; }
  }
  const POOL = []; for (let i = 0; i < 96; i++) POOL.push(new Actor());
  const LIST = []; // active actors in spawn (= draw) order
  function spawn(o) {
    let a = null;
    for (let i = 0; i < POOL.length; i++) if (!POOL[i].active) { a = POOL[i]; break; }
    if (!a) return null; // pool exhausted: the script carries on without it
    a.reset(); a.active = true;
    if (o) Object.assign(a, o);
    a.px = a.x; a.py = a.y;
    LIST.push(a);
    return a;
  }
  function despawn(a) { if (!a || !a.active) return; a.active = false; a.cmd = null; }
  // a dummy that carries the vignette's own (scene-level) script
  const ROOT = new Actor();

  // ======================= THE SCENE (per-vignette runtime the scripts talk to) =======================
  const S = {
    i: -1, v: null, t: 0, vw: 426, vh: 240, GY: 206, cx: 213, rnd: Math.random, sig: {}, coins: 0, st: stages,
    vis: null, gap0: 0, gap1: 0, dark: 0, spot: null, overlay: null, under: null,
    // ---- spawning ----
    jamie(x, o) {
      return spawn(Object.assign({ kind: 'jamie', x, y: S.GY, phys: true, logo: true, collects: true, stomper: true, w: 12, h: JH, on: 'floor' }, o));
    },
    // an enemy (or any animated sprite) from its base name: frames, flat / hurt frames found by name
    foe(base, x, y, o) {
      const f = framesOf(base), d = A.defs[f[0]];
      return spawn(Object.assign({ kind: 'spr', x, y: y ?? S.GY, frames: f, w: d ? Math.min(d.w - 2, 28) : 14, h: d ? d.h - 1 : 14, phys: y === undefined, on: y === undefined ? 'floor' : null, stompable: true, flat: has(base + '_flat') ? base + '_flat' : '', flip: x > S.cx }, o));
    },
    prop(name, x, y, o) { const d = A.defs[name]; return spawn(Object.assign({ kind: 'spr', frame: name, x, y: y ?? S.GY, w: d ? d.w : 12, h: d ? d.h : 12, lands: false }, o)); },
    // a 16x16 block (bottom-centre anchor): look 'brick' 'lucky' 'used' 'hard' 'cracked' or any sprite name
    block(x, y, look = 'brick', o) { return spawn(Object.assign({ kind: 'block', x, y, look, solid: true, w: 16, h: 16, lands: false, layer: 2 }, o)); },
    coin(x, y, o) { return spawn(Object.assign({ kind: 'coin', x, y, w: 12, h: 14, lands: false }, o)); },
    item(name, x, y, o) { return spawn(Object.assign({ kind: 'item', frame: name, x, y, w: 14, h: 15, phys: true, lands: true, on: null }, o)); },
    fn(draw, o) { return spawn(Object.assign({ kind: 'fn', drawFn: draw, lands: false }, o)); },
    // coins along an arc from (x0, y0) to (x1, y1) bulging h px up
    coinArc(x0, y0, x1, y1, n, h, o) { const out = []; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0.5; out.push(S.coin(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * h), o)); } return out; },
    // ---- scripting ----
    run(...cs) { ROOT.play(cs.length === 1 ? cs[0] : seq(...cs)); },
    end() { ROOT.cmd = null; },
    // ---- effects ----
    poof(x, y, size = 1, c) { J.fx.poof(W, x, y, size, c); },
    spark(x, y, c = '#ffe27a', size = 1) { J.fx.hitSpark(W, x, y, c, size); },
    dust(x, y, w = 12) { J.fx.dustLand(W, x, y, w); },
    sparkle(x, y, n = 6, c) { W.sparkle(x, y, n, c); },
    score(x, y, n, c) { W.popScore(x, y, n, c); },
    text(x, y, s, c) { W.popText(x, y, s, c); },
    shake(t = 0.3) { cam.addTrauma(t); },
    flash(c = '#ffffff', n = 6, a = 0.5) { W.flash(c, n, a); },
    sfx, nudge, surf, logoReady,
    floorAt(x) { return S.gap1 > S.gap0 && x > S.gap0 && x < S.gap1 ? null : S.GY; },
    r(a, b) { return a + S.rnd() * (b - a); },
    ri(a, b) { return Math.floor(a + S.rnd() * (b - a + 1)); },
  };

  // ======================= COMMANDS (the timeline DSL) =======================
  // A command is { s(actor) start, u(actor) -> true when done }. Commands are built once when a
  // vignette starts (no allocation while it plays). Values may be functions of the actor.
  const V_ = (v, a) => (typeof v === 'function' ? v(a) : v);
  const seq = (...cs) => ({ i: 0, s(a) { this.i = 0; if (cs.length) cs[0].s(a); }, u(a) {
    for (let g = 0; g < 64 && this.i < cs.length; g++) { if (!cs[this.i].u(a)) return false; if (++this.i < cs.length) cs[this.i].s(a); }
    return this.i >= cs.length;
  } });
  const par = (...cs) => { const d = cs.map(() => false); return { s(a) { for (let i = 0; i < cs.length; i++) { d[i] = false; cs[i].s(a); } }, u(a) { let all = true; for (let i = 0; i < cs.length; i++) { if (!d[i]) d[i] = cs[i].u(a); all = all && d[i]; } return all; } }; };
  const race = (...cs) => ({ s(a) { for (const c of cs) c.s(a); }, u(a) { for (const c of cs) if (c.u(a)) return true; return false; } });
  const rep = (n, c) => ({ k: 0, s(a) { this.k = 0; this.n = V_(n, a); c.s(a); }, u(a) { for (let g = 0; g < 8; g++) { if (!c.u(a)) return false; if (++this.k >= this.n) return true; c.s(a); } return false; } });
  const forever = (c) => rep(Infinity, c);
  const wait = (n) => ({ k: 0, s(a) { this.k = 0; this.n = V_(n, a); }, u() { return ++this.k >= this.n; } });
  const call = (fn) => ({ s() {}, u(a) { fn(a); return true; } });
  const until = (fn) => ({ s() {}, u(a) { return !!fn(a); } });
  const set = (o) => ({ s() {}, u(a) { Object.assign(a, o); return true; } });
  const emit = (name) => call(() => { S.sig[name] = true; });
  const waitSig = (name) => until(() => S.sig[name]);
  // start a command on another actor and carry on at once
  const on = (b, c) => call(() => { if (b && b.active) b.play(c); });
  const waitFor = (b) => until(() => !b || !b.active || !b.cmd);
  const sfxC = (name) => call(() => sfx(name));
  const emote = (e, n = 50) => call((a) => a.emote(e, n));
  const face = (d) => call((a) => { a.flip = typeof d === 'object' ? d.x < a.x : d < 0; });
  const vel = (vx, vy) => call((a) => { a.vx = vx; if (vy !== undefined) { a.vy = vy; if (vy < 0) a.on = null; } });
  const remove = () => call((a) => despawn(a));
  const fadeTo = (al, n = 12) => ({ k: 0, s(a) { this.k = 0; this.a0 = a.alpha; }, u(a) { this.k++; a.alpha = this.a0 + (al - this.a0) * Math.min(1, this.k / n); return this.k >= n; } });
  // walk / run to x along whatever the actor stands on
  const moveTo = (tx, sp) => ({
    s(a) { this.tx = Math.round(V_(tx, a)); this.sp = V_(sp, a); a.flip = this.tx < a.x ? true : this.tx > a.x ? false : a.flip; },
    u(a) {
      if (Math.abs(this.tx - a.x) <= this.sp + 0.01) { a.x = this.tx; a.vx = 0; return true; }
      a.vx = this.tx < a.x ? -this.sp : this.sp; a.flip = a.vx < 0; return false;
    },
  });
  const run = (tx, sp = RUNV) => moveTo(tx, sp);
  const walk = (tx, sp = WALKV) => moveTo(tx, sp);
  // run off one side of the view (dir -1 / 1) and leave
  const exit = (dir, sp = RUNV) => seq(moveTo((a) => (dir < 0 ? -40 - a.w : S.vw + 40 + a.w), sp), remove());
  // kinematic glide to (x, y) over n frames (ease: 0 linear, 1 ease-in-out, 2 ease-out)
  const glide = (tx, ty, n, ease = 1) => ({
    k: 0,
    s(a) { this.k = 0; this.x0 = a.x; this.y0 = a.y; this.x1 = V_(tx, a); this.y1 = V_(ty, a); this.n = V_(n, a); a.on = null; a.phys = false; a.vx = a.vy = 0; },
    u(a) {
      this.k++; let u = Math.min(1, this.k / this.n);
      u = ease === 1 ? J.ease.inOutSine(u) : ease === 2 ? J.ease.outQuad(u) : ease === 3 ? J.ease.inQuad(u) : u;
      a.x = this.x0 + (this.x1 - this.x0) * u; a.y = this.y0 + (this.y1 - this.y0) * u;
      return this.k >= this.n;
    },
  });
  // hold a pose (Jamie) or a frame (sprites) for n frames
  const pose = (p, n) => ({ k: 0, s(a) { this.k = 0; if (a.kind === 'jamie') a.pose = p; else a.frame = p; }, u(a) { if (++this.k >= V_(n, a)) { if (a.kind === 'jamie') a.pose = ''; else a.frame = ''; return true; } return false; } });
  const setPose = (p) => call((a) => { if (a.kind === 'jamie') a.pose = p; else a.frame = p; });
  // the level-clear dance: dance 1-2-3-4 (12/10/12/8 frames), `loops` times
  const DT = [12, 10, 12, 8], DP = ['dance1', 'dance2', 'dance3', 'dance4'];
  const dance = (loops = 2, moon = false) => ({
    k: 0,
    s(a) { this.k = 0; },
    u(a) {
      let k = this.k++ % 42, i = 0; while (k >= DT[i]) k -= DT[i++];
      a.pose = DP[i];
      if (moon && i === 3 && k === 0) a.flip = !a.flip;
      if (k === 0 && i === 1) a.sq = 3; // the bounce
      if (this.k >= loops * 42) { a.pose = ''; return true; }
      return false;
    },
  });
  // the full routine: dance, face the camera, thumbs-up with the gleam
  const thumbs = (n = 60) => seq(call((a) => { a.pose = 'thumbsup'; const lay = J.jamiePose('thumbsup'); if (lay.hand) J.fx.glint(W, a.x + (a.flip ? -lay.hand.x : lay.hand.x), a.y + lay.hand.y, 1.2); sfx('thumbs', 4); }), wait(n), setPose(''));
  const routine = (loops = 2, hold = 60) => seq(dance(loops), pose('front', 24), thumbs(hold));
  // ---- jumping ----
  // frames until a falling body reaches height ty (simulates the same integrator as physics)
  const framesTo = (y, vy, ty, gm, mf) => { for (let n = 1; n < 360; n++) { vy = Math.min(vy + (vy < 0 ? GU : GD) * gm, mf); y += vy; if (vy > 0 && y >= ty) return n; } return 0; };
  const targetY = (ty, tx, a) => {
    if (typeof ty === 'function') ty = ty(a);
    return ty === undefined || ty === null ? a.y : ty === 'logo' ? (surf(tx) ?? a.y) : ty === 'floor' ? (S.floorAt(tx) ?? S.GY) : typeof ty === 'object' ? ty.y - ty.h : ty;
  };
  // a ballistic hop to (tx, ty) peaking h px above the higher end; tx and the target may move (homing).
  // ty: a number, 'logo' (the logo's top at tx), 'floor', an actor (its top) or undefined (same height).
  // o.thru: pass through the logo on the way (jumping down off it)
  const jump = (tx, ty, h = 20, o) => ({
    k: 0,
    s(a) {
      this.k = 0;
      const x1 = V_(tx, a), y1 = targetY(ty, x1, a);
      let apex = Math.min(a.y, y1) - V_(h, a);
      // Jamie's head stays in view: jumps near the top of the screen flatten out
      if (a.kind === 'jamie' && !(o && o.high)) apex = Math.max(apex, Math.min(JH + 3, Math.min(a.y, y1) - 4));
      a.vy = -Math.sqrt(2 * GU * a.gm * Math.max(2, a.y - apex)); a.on = null; a.phys = true;
      if (x1 !== a.x) a.flip = x1 < a.x;
      if (o && o.thru) a.logo = false;
      a.lastStomp = null;
      if (a.kind === 'jamie') { a.sq = -4; if (o && o.sfx) sfx(o.sfx); }
    },
    u(a) {
      this.k++;
      if (a.on && this.k > 1) { a.vx = 0; if (o && o.thru) a.logo = true; return true; }
      if (this.k > 420 || !a.active) return true;
      const x1 = V_(tx, a), n = framesTo(a.y, a.vy, targetY(ty, x1, a), a.gm, a.maxf);
      a.vx = n > 0 ? (x1 - a.x) / n : 0;
      return false;
    },
  });
  const hop = (h = 10) => jump((a) => a.x, undefined, h);
  // jump on a foe (homing on it); done once Jamie bounces off it (the bounce goes on into the next command)
  const THRU = { thru: true }; // jump option: pass through the logo letters
  const stomp = (foe, h = 18, o) => {
    const j = jump(() => foe.x, () => foe.y - foe.h, h, o);
    return { s(a) { j.s(a); }, u(a) { if (a.lastStomp === foe) return true; if (!foe.active || foe.dying) { return j.u(a); } return j.u(a); } };
  };
  // bonk a block from below (head first), then fall back down
  const bump = (blk) => ({
    k: 0,
    s(a) { this.k = 0; this.hit = false; const rise = a.y - JH - (blk.y) + 3; a.vy = -Math.sqrt(2 * GU * Math.max(4, rise)); a.on = null; this.x0 = a.x; },
    u(a) {
      this.k++;
      if (!this.hit) { a.vx = (blk.x - a.x) * 0.12; if (a.y - JH <= blk.y + 1 && a.vy < 0) { this.hit = true; a.vy = 1; a.y = blk.y + JH + 1; bumpBlock(blk, a); } }
      else a.vx = 0;
      return this.hit && a.on && this.k > 2;
    },
  });
  // fall with gravity until standing on something
  const fall = () => ({ k: 0, s(a) { this.k = 0; a.phys = true; a.on = null; }, u(a) { return ++this.k > 1 && (!!a.on || !a.active); } });
  const kill = (style = 'poof', dir) => call((a) => killActor(a, style, dir));

  // ======================= ACTOR BEHAVIOUR =======================
  function killActor(a, style = 'poof', dir) {
    if (!a.active || a.dying) return;
    a.dying = style; a.dieT = 0; a.cmd = null; a.solid = false; a.stompable = false;
    a.dieDir = dir || (a.flip ? 1 : -1);
    if (style === 'spin') { a.phys = true; a.on = null; a.vy = -4.2; a.vx = a.dieDir * 1.4; a.lands = false; a.logo = false; a.plat = false; W.particles.add({ type: 'ring', x: a.x, y: a.y - a.h / 2, r0: 2, r1: 14, life: 10, color: '#ffffff' }); J.fx.hitSpark(W, a.x, a.y - a.h / 2, '#ffe27a', 0.8); }
    if (style === 'flat') { a.vx = 0; a.phys = false; }
    if (style === 'poof') { a.vx = 0; a.vy = 0; a.phys = false; }
  }
  // Jamie lands on a stompable foe
  function doStomp(j, f, bounce = STOMPV) {
    killActor(f, f.flat || f.squashy ? 'flat' : 'poof');
    j.chain++;
    const x = f.x, y = f.y - f.h;
    if (j.chain > CHAIN.length) W.popText(x, y - 8, '1UP', '#9be466'); else W.popScore(x, y - 4, CHAIN[j.chain - 1]);
    W.particles.add({ type: 'ring', x, y, r0: 2, r1: 12, life: 10, color: '#ffffff' });
    W.particles.add({ type: 'pow', x, y: y + 1, size: 3, color: '#ffe27a' });
    W.particles.burst(x, y, 2 + Math.min(4, j.chain), { type: 'star', color: ['#ffffff', '#ffe27a'], speed: 2.4, speedMin: 1.2, angle: -Math.PI / 2, spread: 2.6, life: 20, size: j.chain > 2 ? 2 : 1, fade: true, drag: 0.92 });
    cam.punch(0, 2); W.hitstop(3); sfx(j.chain > CHAIN.length ? 'oneup' : 'stomp', 3);
    j.vy = -(f.bounce || bounce); j.on = null; j.lastStomp = f; j.sq = -5;
    if (f.onStomp) f.onStomp(f, j);
  }
  function bumpBlock(b, by) {
    b.bumpT = 10; sfx('bump', 4);
    if (b.look === 'lucky' || b.look === 'coin') {
      if (b.look === 'lucky') b.look = 'used';
      if (b.onBump) b.onBump(b, by);
      else { const c = S.coin(b.x, b.y - 16, { phys: true, lands: false, vy: -5.2, popT: 26 }); if (c) { c.gm = 0.75; } sfx('coin', 2); S.coins++; }
    } else if (b.onBump) b.onBump(b, by);
  }
  function collect(j, c) {
    despawn(c);
    if (c.kind === 'coin') {
      S.coins++; sfx('coin', 4);
      W.sparkle(c.x, c.y - 7, 4);
      W.particles.add({ type: 'ring', x: c.x, y: c.y - 7, r0: 2, r1: 9, life: 8, color: '#fff0a0' });
      if (c.onGet) c.onGet(c, j);
    } else {
      J.fx.gemBurst(W, c.x, c.y - 8, c.cols || ['#ffffff', '#ffe27a', '#ff9a2a']);
      sfx('powerup', 2);
      if (c.onGet) c.onGet(c, j);
    }
  }
  function land(a, what, y) {
    const v = a.vy;
    a.y = y; a.vy = 0; a.on = what;
    if (a.kind === 'jamie') { a.sq = v > 4 ? 7 : v > 2 ? 5 : 0; a.chain = 0; if (v > 2.5) J.fx.dustLand(W, a.x, y, 12, v < 4.5); }
    else if (v > 3 && a.kind === 'spr') { a.sq = 5; }
    if (what === 'logo' && v > 1.2) { nudge(Math.min(9, v * 0.75 * a.heavy)); if (v > 2.5 && a.kind === 'jamie') J.fx.dustLand(W, a.x, y, 12, true); }
    if (a.onLand) a.onLand(a, what, v);
  }
  function physics(a) {
    const ox = a.x, oy = a.py;
    if (a.follow) {
      const f = a.follow;
      if (!f.active) a.follow = null; else { a.x = f.x + a.fox; a.y = f.y + a.foy; }
    } else if (!a.phys) { a.x += a.vx; a.y += a.vy; }
    else {
      let grounded = false;
      if (a.on) {
        a.x += a.vx;
        if (a.on === 'floor') { const fy = S.floorAt(a.x); if (fy === null) a.on = null; else { a.y = fy; grounded = true; } }
        else if (a.on === 'logo') { const s = surf(a.x); if (s === null || s > a.y + 7) a.on = null; else { a.y = s; grounded = true; } }
        else { const p = a.on; if (!p.active || !p.solid || Math.abs(a.x - p.x) > p.w / 2 + 5) a.on = null; else { a.x += p.dx; a.y = p.y - p.h; grounded = true; } }
      }
      if (!grounded) {
        a.vy = Math.min(a.vy + (a.vy < 0 ? GU : GD) * a.gm, a.maxf);
        a.x += a.vx; a.y += a.vy;
        if (a.vy > 0) {
          let hit = false;
          if (a.plat) for (let i = 0; i < LIST.length; i++) {
            const b = LIST[i]; if (b === a || !b.active || !b.solid) continue;
            const top = b.y - b.h;
            if (Math.abs(a.x - b.x) <= b.w / 2 + 3 && oy <= top + 2 + Math.max(0, b.dy) && a.y >= top) { land(a, b, top); hit = true; break; }
          }
          if (!hit && a.logo) { const s = surf(a.x); if (s !== null && oy <= s + 3 && a.y >= s) { land(a, 'logo', s); hit = true; } }
          if (!hit && a.lands) { const fy = S.floorAt(a.x); if (fy !== null && a.y >= fy && oy <= fy + 6) land(a, 'floor', fy); }
        }
      }
    }
    a.dx = a.x - a.px; a.dy = a.y - a.py;
    if (a.kind === 'jamie' && a.on) a.dist += Math.abs(a.x - ox);
  }
  function interact(a) {
    // Jamie: coins and pickups by touch, stomps by landing on a foe
    if (a.collects || a.stomper) for (let i = 0; i < LIST.length; i++) {
      const b = LIST[i]; if (b === a || !b.active || b.dying) continue;
      const ax0 = a.x - a.w / 2, ax1 = a.x + a.w / 2, ay0 = a.y - a.h, ay1 = a.y;
      if (a.collects && (b.kind === 'coin' || b.kind === 'item') && !b.popT && !b.noGet) {
        if (ax1 > b.x - b.w / 2 && ax0 < b.x + b.w / 2 && ay1 > b.y - b.h && ay0 < b.y) collect(a, b);
      } else if (a.stomper && b.stompable && a.vy > 0.5 && !a.on) {
        const top = b.y - b.h;
        if (Math.abs(a.x - b.x) <= b.w / 2 + 5 && a.y >= top - 2 && a.y - a.vy <= top + 6) doStomp(a, b);
      }
    }
  }
  function tickActor(a) {
    if (a.sq > 0) a.sq--; else if (a.sq < 0) a.sq++;
    if (a.emoT > 0 && --a.emoT === 0) a.emo = '';
    if (a.bumpT > 0) a.bumpT--;
    if (a.kind !== 'jamie' && (a.anim === 2 || (a.anim === 1 && (Math.abs(a.vx) > 0.05 || !a.phys || !a.on)))) a.ft++;
    if (a.kind === 'coin' && a.popT) { a.popT--; if (a.popT % 3 === 0) spit(P_COIN, a.x + J.rr(-3, 3), a.y - 4); if (!a.popT) { W.sparkle(a.x, a.y - 7, 6); W.particles.add({ type: 'pow', x: a.x, y: a.y - 7, size: 2, color: '#ffe27a' }); W.popScore(a.x, a.y - 12, 200); despawn(a); } }
    if (a.trail && (W.t & 3) === 0) J.fx.trail(W, a.x, a.y - a.h / 2, a.trail, a.trailC);
    if (a.dying) {
      a.dieT++;
      if (a.dying === 'flat' && a.dieT >= 26) { J.fx.poof(W, a.x, a.y - 4, 0.8, a.poofC || undefined); despawn(a); }
      else if (a.dying === 'poof' && a.dieT >= 7) { J.fx.poof(W, a.x, a.y - a.h / 2, J.clamp(Math.max(a.w, a.h) / 18, 0.6, 2.2), a.poofC || undefined); despawn(a); }
      else if (a.dying === 'spin' && (a.y > S.vh + 60 || a.dieT > 160)) despawn(a);
    }
    if (a.fadeV) { a.alpha = J.clamp(a.alpha + a.fadeV, 0, 1); if (a.alpha <= 0 && a.fadeV < 0) { a.fadeV = 0; if (a.kind === 'block') a.solid = false; else despawn(a); } else if (a.alpha >= 1 && a.fadeV > 0) a.fadeV = 0; if (a.kind === 'block' && a.fadeV < 0 && a.alpha < 0.45) a.solid = false; }
    if (a.cull && (a.x < -140 || a.x > S.vw + 140 || a.y > S.vh + 80)) despawn(a);
  }

  // ======================= DRAWING ACTORS =======================
  const SO = { flip: false, alpha: undefined, sx: 1, sy: 1, rot: 0, sil: undefined, scale: 1, variant: undefined };
  const JO = { flip: false, variant: '', sx: 1, sy: 1, scale: 1, alpha: undefined, sil: undefined, scarf: 'hang', t: 0 };
  const spr = (ctx, name, x, y, flip = false, alpha, o) => {
    SO.flip = flip; SO.alpha = alpha !== undefined && alpha < 1 ? alpha : undefined; SO.sx = 1; SO.sy = 1; SO.rot = 0; SO.sil = undefined; SO.scale = 1; SO.variant = undefined;
    if (o) Object.assign(SO, o);
    A.draw(ctx, name, x, y, SO);
  };
  // a cached canvas of a Jamie pose (for poses drawn rotated: napping)
  const POSECACHE = {};
  const poseCanvas = (p, variant = '') => {
    const k = p + '|' + variant;
    if (POSECACHE[k]) return POSECACHE[k];
    const c = J.makeCanvas(40, 40);
    J.drawJamie(c.ctx, p, 20, 37, { variant });
    return (POSECACHE[k] = c);
  };
  const jamiePoseOf = (a) => {
    if (a.pose) return a.pose;
    if (a.on || !a.phys) {
      if (Math.abs(a.vx) > 0.25 && a.on) return RUNF[Math.floor(a.dist / 7.5) % 6];
      const c = (W.t + a.id * 37) % 200;
      return c < 5 ? 'blink' : (W.t >> 5) & 1 ? 'idle2' : 'idle';
    }
    return a.vy < -1.2 ? 'jump' : a.vy < 1.2 ? 'peak' : 'fall';
  };
  function drawActor(ctx, a, ox, oy) {
    if (a.hide || a.alpha <= 0) return;
    let X = Math.round(a.x + ox), Y = Math.round(a.y + oy);
    // actors standing on the logo follow its bob / spring as drawn this frame
    if (a.on === 'logo') { const s = surf(a.x); if (s !== null) Y = Math.round(s + oy); }
    else if (a.follow && a.follow.on === 'logo') { const s = surf(a.follow.x); if (s !== null) Y = Math.round(s + a.foy + oy); }
    if (a.drawFn) { a.drawFn(ctx, a, X, Y); return; }
    const k = a.kind;
    if (k === 'jamie') { drawJamieA(ctx, a, X, Y); return; }
    if (k === 'block') { drawBlock(ctx, a, X, Y); return; }
    if (k === 'coin') { spr(ctx, a.popT ? COINF[(W.t * 2) % 32] : COINF[(W.t + (a.k0 | 0)) % 60], X, Y, false, a.alpha); return; }
    // sprites (enemies, props, items)
    let name = a.frame || (a.frames ? a.frames[Math.floor(a.ft / a.rate) % a.frames.length] : '');
    if (!name) return;
    if (a.gearB) a.gearB(ctx, a, X, Y);
    if (a.dying) { drawDying(ctx, a, name, X, Y); return; }
    const sq = a.sq > 0 ? a.sq / 5 : 0;
    SO.flip = a.flip; SO.alpha = a.alpha < 1 ? a.alpha : undefined; SO.sx = a.sx * (1 + sq * 0.25); SO.sy = a.sy * (1 - sq * 0.25); SO.rot = a.rot; SO.sil = a.sil || undefined; SO.scale = a.scale; SO.variant = a.variant || undefined;
    A.draw(ctx, name, X, Y + (a.k === 'bob' ? 0 : 0), SO);
    if (a.gearF) a.gearF(ctx, a, X, Y);
    if (a.emo) drawEmote(ctx, a, X, Y - a.h * a.scale);
  }
  function drawDying(ctx, a, name, X, Y) {
    const d = A.defs[name]; if (!d) return;
    const dt = a.dieT;
    SO.flip = a.flip; SO.alpha = undefined; SO.rot = 0; SO.scale = a.scale; SO.variant = a.variant || undefined;
    if (a.dying === 'flat') {
      if (dt > 16 && (dt & 1)) return;
      const k = Math.max(0, 1 - dt / 7);
      if (a.flat) { SO.sx = 1 + 0.4 * k; SO.sy = 1; SO.sil = dt < 3 ? '#ffffff' : undefined; A.draw(ctx, a.flat, X, Y, SO); }
      else { SO.sx = 1.3 + 0.2 * k; SO.sy = 0.35; SO.sil = dt < 3 ? '#ffffff' : undefined; A.draw(ctx, name, X, Y, SO); }
      return;
    }
    const poof = a.dying === 'poof';
    if (!poof && dt > 70 && (dt & 1)) return;
    const kx = poof ? 1 + dt * 0.07 : 1, ky = poof ? Math.max(0.4, 1 - dt * 0.09) : 1;
    const ax = a.flip ? d.w - d.ax : d.ax;
    const DX = Math.round(X + (ax - d.w / 2) * kx * a.scale), DY = Math.round((poof ? Y - d.h * ky * a.scale / 2 : Y - a.h / 2) + (d.ay - d.h / 2) * ky * a.scale);
    SO.sx = kx; SO.sy = ky; SO.sil = poof ? '#ffffff' : dt < 4 ? '#ffffff' : undefined; SO.rot = poof ? 0 : 90 * ((dt / 4 | 0) % 4) * a.dieDir;
    A.draw(ctx, name, DX, DY, SO);
  }
  function drawEmote(ctx, a, X, topY) {
    const b = a.emoT > 40 ? Math.round((50 - Math.min(50, a.emoT)) / 3) - 3 : Math.round(Math.sin(W.t * 0.2) * 1);
    if (a.emo === 'zzz') { // three Z's drifting up and away
      for (let i = 0; i < 3; i++) { const u = ((W.t + i * 30) % 90) / 90; spr(ctx, i === 2 ? 'ts_Z' : 'ts_z', X + (a.flip ? -1 : 1) * Math.round(4 + u * 12 + Math.sin(u * 6) * 2), Math.round(topY + 4 - u * 22), false, u > 0.75 ? (1 - u) * 4 : 1); }
      return;
    }
    spr(ctx, a.emo, X + (a.flip ? -2 : 2), Math.round(topY - 3 + Math.min(0, b)));
  }
  // Jamie: palette, gear behind, the pose (scarf, squash), gear in front, emote
  function drawJamieA(ctx, a, X, Y) {
    const p = jamiePoseOf(a);
    if (a.lie) { // napping: the pose turned on its side, lying on whatever is under the feet point
      const c = poseCanvas(p, a.variant);
      ctx.save(); ctx.translate(X - a.lie * 14, Y - 5); ctx.rotate(a.lie * Math.PI / 2);
      if (a.alpha < 1) ctx.globalAlpha = a.alpha;
      ctx.drawImage(c, -20, -37); ctx.restore();
      if (a.emo) drawEmote(ctx, a, X + a.lie * 12, Y - 12);
      return;
    }
    if (a.gearB) a.gearB(ctx, a, X, Y);
    Y -= a.lift; // riding something drawn under him (pogo stick)
    if (a.tiny) {
      const f = !a.on && a.phys ? 'j_tiny_jump' : Math.abs(a.vx) > 0.25 ? (Math.floor(a.dist / 5) % 2 ? 'j_tiny_run1' : 'j_tiny_run2') : 'j_tiny_idle';
      spr(ctx, f, X, Y, a.flip, a.alpha);
    } else {
      const sq = a.sq > 0 ? a.sq : a.sq < 0 ? a.sq : 0;
      JO.flip = a.flip; JO.variant = a.variant; JO.sx = 1; JO.sy = sq > 0 ? 1 - sq * 0.045 : 1 - sq * 0.03; JO.scale = a.scale;
      JO.alpha = a.alpha < 1 ? a.alpha : undefined; JO.sil = a.sil || undefined; JO.scarf = a.scarf ? (Math.abs(a.vx) > 0.6 || (!a.on && a.phys) ? 'blow' : 'hang') : undefined; JO.t = W.t;
      if (p === 'climb1' || p === 'climb2' || p === 'stone' || p === 'swim1' || p === 'swim2') JO.scarf = undefined;
      a.lay = J.drawJamie(ctx, p, X, Y, JO);
    }
    if (a.gearF) a.gearF(ctx, a, X, Y);
    if (a.emo) drawEmote(ctx, a, X, Y - (a.tiny ? 13 : JH + 2) * a.scale);
  }
  // blocks: the theme's own brick / ? block / used block, or any sprite; bump and fade
  function drawBlock(ctx, a, X, Y) {
    const by = Y - 16 - (a.bumpT > 0 ? Math.round(Math.sin((10 - a.bumpT) / 10 * Math.PI) * 5) : 0);
    if (a.alpha < 1) ctx.globalAlpha = a.alpha;
    const look = a.look;
    if (look === 'brick' || look === 'lucky' || look === 'used' || look === 'hard' || look === 'cracked') {
      const T = J.tiles.getSprites(a.theme || (S.v && S.v.ground) || 'meadow');
      let c = T.brick;
      if (look === 'lucky') { const m = (W.t + (a.k0 | 0)) % 72; c = T.lucky[m < 12 ? m >> 2 : 3]; } else if (look === 'used') c = T.used; else if (look === 'hard') c = T.hard; else if (look === 'cracked') c = T.cracked;
      ctx.drawImage(c, X - 8, by);
    } else { ctx.globalAlpha = 1; spr(ctx, look, X, by + 16, false, a.alpha); }
    ctx.globalAlpha = 1;
    // a materialising block glints at its corners
    if (a.fadeV > 0 && a.alpha < 1) { ctx.fillStyle = '#ffffff'; const r = Math.round((1 - a.alpha) * 6); ctx.fillRect(X - 9 - r, by - 1, 3, 1); ctx.fillRect(X + 7 + r, by + 16, 3, 1); ctx.fillRect(X - 8, by - 2 - r, 1, 3); ctx.fillRect(X + 8, by + 15 + r, 1, 3); }
  }

  // ======================= JAMIE GEAR (draw hooks a vignette can plug into actor.gearB / gearF) =======================
  const GEAR = {
    umbrella(ctx, a, X, Y) { const lay = a.lay || J.jamiePose('holdfall'); spr(ctx, 'acc_umbrella', X + (a.flip ? -4 : 4), Y + lay.head.y - 4); },
    jetpack(ctx, a, X, Y) {
      const f = a.flip ? -1 : 1;
      spr(ctx, 'acc_jetpack', X - f * 8, Y - 21, a.flip);
      if (a.k3) { ctx.fillStyle = W.t % 4 < 2 ? '#ffe070' : '#ff8a20'; ctx.fillRect(X - f * 8 - 4, Y - 12, 2, 3 + (W.t % 3)); ctx.fillRect(X - f * 8 + 2, Y - 12, 2, 3 + ((W.t + 1) % 3)); }
    },
    hardhat(ctx, a, X, Y) { const lay = a.lay || J.jamiePose('idle'); spr(ctx, 'acc_hardhat', X + (a.flip ? -1 : 1), Y + lay.head.y + 2 + (lay.squash || 0), a.flip); },
    pogo(ctx, a, X, Y) { spr(ctx, 'acc_pogo', X, Y - 2 + (a.on ? 2 : 0)); },
    cape(ctx, a, X, Y) { const lay = a.lay || J.jamiePose('idle'); spr(ctx, 'acc_cape', X - (a.flip ? -1 : 1) * (1 + Math.min(3, Math.abs(a.vx))), Y + lay.neckY + 2, a.flip); },
    lantern(ctx, a, X, Y) { A.drawGlow(ctx, X + (a.flip ? -8 : 8), Y - 14, 30, '#ffd27a', 0.7); spr(ctx, 'acc_lantern', X + (a.flip ? -8 : 8), Y - 12); },
    // something held in the front hand: a.str = sprite name
    held(ctx, a, X, Y) { const lay = a.lay; if (!lay || !lay.hand || !a.str) return; const f = a.flip ? -1 : 1; spr(ctx, a.str, X + f * lay.hand.x - f * 2, Y + lay.hand.y + 3, a.flip); },
    // balloons on strings from the hand: a.k2 = how many
    balloons(ctx, a, X, Y) {
      const lay = a.lay || J.jamiePose('hold'), f = a.flip ? -1 : 1, hx = X + f * (lay.hand ? lay.hand.x : 4), hy = Y + (lay.hand ? lay.hand.y : -20);
      const n = a.k2 | 0, V = ['', 'p2_red', 'p2_blue', 'p2_green', 'p2_yellow'];
      for (let i = 0; i < n; i++) {
        const bx = hx + (i - (n - 1) / 2) * 9 + Math.round(Math.sin(W.t * 0.05 + i * 2) * 2), by = hy - 22 - (i & 1) * 5;
        ctx.fillStyle = '#e8dcc8'; for (let k = 0; k < 14; k++) ctx.fillRect(Math.round(hx + (bx - hx) * k / 14), Math.round(hy + (by + 2 - hy) * k / 14), 1, 1);
        spr(ctx, 'ed_balloon1', bx, by + 4, false, undefined, i ? { variant: undefined } : null);
      }
    },
    // a parachute canopy over the actor (lines to the shoulders)
    chute(ctx, a, X, Y) {
      const top = Y - a.h - 16, sw = Math.round(Math.sin(W.t * 0.06 + a.id) * 2);
      ctx.fillStyle = '#e8dcc8';
      for (let k = 0; k < 12; k++) { const u = k / 12; ctx.fillRect(Math.round(X - 11 + sw + (5 - 11) * u * -1 * 0 + (11 - 5) * u - 0), Math.round(top + 1 + (a.h * 0.45 + 14) * u), 1, 1); ctx.fillRect(Math.round(X + 11 + sw - (11 - 5) * u), Math.round(top + 1 + (a.h * 0.45 + 14) * u), 1, 1); }
      spr(ctx, 'ts_chute', X + sw, top);
    },
  };

  // ======================= SCENERY (backdrop, ground strip, water, tint) =======================
  const GROUND = {}; // theme -> cached strip canvas (decor row + 3 ground rows, 48 tiles wide)
  const groundStrip = (theme) => {
    if (GROUND[theme]) return GROUND[theme];
    const T = J.tiles.T;
    const room = { theme, w: 48, h: 4, tileAt: (x, y) => (y >= 1 && y < 4 ? T.GROUND : T.EMPTY), bgAt: () => false };
    J.tiles.prerender(room);
    return (GROUND[theme] = room.terrainCanvas);
  };
  const TINTS = {
    dusk: { c: '#ffb08a', a: 0.4 }, sunset: { c: '#ff9a6a', a: 0.45 }, night: { c: '#3a3c8a', a: 0.85 }, storm: { c: '#5a5a78', a: 0.6 },
    dawn: { c: '#ffd0e0', a: 0.3 }, deep: { c: '#3a6ab8', a: 0.5 }, autumn: { c: '#ffc890', a: 0.3 }, gloom: { c: '#6a4a8a', a: 0.5 },
  };
  const WATER = { sea: ['#0e3a6a', '#1e6ab0', '#3aa0e0', '#c8f0ff'], lagoon: ['#0a4a5a', '#128a8a', '#28c0b8', '#c0fff0'], night: ['#0a1430', '#16305a', '#2a5a8a', '#a8d8ff'], lava: ['#7a1a0a', '#c8401a', '#ff8a2a', '#fff0a0'] };
  const mkVis = () => ({ bg: 'meadow', ground: 'meadow', water: '', tint: '', scroll: 0, sv: 0, gx: 0, gv: 0, gap0: 0, gap1: 0 });
  const VIS = mkVis(), PREV = mkVis();
  const copyVis = (d, s) => { d.bg = s.bg; d.ground = s.ground; d.water = s.water; d.tint = s.tint; d.scroll = s.scroll; d.sv = s.sv; d.gx = s.gx; d.gv = s.gv; d.gap0 = s.gap0; d.gap1 = s.gap1; };
  function drawBackdrop(ctx, v) { J.bg.draw(ctx, v.bg, Math.round(v.scroll), 0, 0, W.t / 60); }
  function drawGround(ctx, v) {
    const vw = S.vw, vh = S.vh, GY = S.GY;
    const pit = v.gap1 > v.gap0;
    if (v.ground) {
      // a pit (v.gap0..v.gap1) is cut out of the strip; water / lava, if any, fills it
      if (pit) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, v.gap0, vh); ctx.rect(v.gap1, 0, vw - v.gap1, vh); ctx.clip(); }
      const c = groundStrip(v.ground), off = ((Math.round(v.gx) % c.width) + c.width) % c.width;
      for (let x = -off; x < vw; x += c.width) ctx.drawImage(c, x, GY - 16);
      if (GY + 48 < vh) { ctx.drawImage(c, 0, c.height - 1, c.width, 1, 0, GY + 48, vw, vh - GY - 48); }
      if (pit) ctx.restore();
    }
    if (v.water) drawWater(ctx, v.water, v.ground ? v.gap0 : 0, v.ground ? v.gap1 : vw, GY + (v.ground ? 6 : 4));
  }
  function drawWater(ctx, key, x0, x1, wy) {
    const P = WATER[key] || WATER.sea, vh = S.vh, t = W.t;
    x0 = Math.max(0, Math.round(x0)); x1 = Math.min(S.vw, Math.round(x1));
    if (x1 <= x0) return;
    ctx.fillStyle = P[1]; ctx.fillRect(x0, wy, x1 - x0, vh - wy);
    ctx.fillStyle = P[0]; ctx.fillRect(x0, wy + 12, x1 - x0, vh - wy - 12);
    for (let y = wy + 12; y < wy + 16; y += 2) for (let x = x0 + ((y >> 1) & 1); x < x1; x += 2) ctx.fillRect(x, y, 1, 1);
    // rolling crests and glints
    for (let x = x0; x < x1; x += 2) {
      const h = Math.round(Math.sin((x + t * 0.8) * 0.08) * 1.5 + Math.sin((x - t * 0.5) * 0.21) * 1);
      ctx.fillStyle = P[2]; ctx.fillRect(x, wy - 1 + h, 2, 2);
      if (((x + (t >> 2)) % 38) < 4) { ctx.fillStyle = P[3]; ctx.fillRect(x, wy - 1 + h, 2, 1); }
    }
    ctx.fillStyle = P[2];
    for (let i = 0; i < 9; i++) { const gx = Math.round(((i * 71 + t * (0.3 + (i % 3) * 0.15)) % (x1 - x0 + 20)) + x0 - 10), gy = wy + 5 + (i * 5) % 14; ctx.fillRect(gx, gy, 4 + (i % 3) * 2, 1); }
  }
  function drawTint(ctx, v) {
    const T = TINTS[v.tint]; if (!T) return;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = T.a; ctx.fillStyle = T.c; ctx.fillRect(0, 0, S.vw, S.vh); ctx.restore();
  }
  function drawScenery(ctx, v) { drawBackdrop(ctx, v); drawGround(ctx, v); drawTint(ctx, v); }
  // dissolve between two sceneries: an ordered-dither mask over an offscreen copy of the new one
  let OFF = null; const PATS = [];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function offscreen() {
    if (!OFF || OFF.width !== S.vw || OFF.height !== S.vh) {
      OFF = J.makeCanvas(S.vw, S.vh);
      if (!PATS.length) for (let k = 0; k <= 16; k++) { const c = J.makeCanvas(4, 4); c.ctx.fillStyle = '#fff'; for (let i = 0; i < 16; i++) if (BAYER[i] < k) c.ctx.fillRect(i & 3, i >> 2, 1, 1); PATS.push(c); }
      OFF.pats = PATS.map((c) => OFF.ctx.createPattern(c, 'repeat'));
    }
    return OFF;
  }

  // ======================= VIGNETTES =======================
  const VIGS = [];
  const vig = (name, desc, o, setup) => VIGS.push(Object.assign({ name, desc, setup, logo: false, calm: false, bg: 'meadow', ground: 'meadow', water: '', tint: '', amb: null, sv: 0.25, gv: 0, max: 960, seed: VIGS.length }, o));
  TS.VIGS = VIGS;

  // ---------- shared choreography ----------
  // a spring on the ground that launches whatever lands on it: spring.launch(actor, tx, ty, h)
  const springProp = (x, y) => {
    const s = S.prop('spring0', x, y ?? S.GY, { solid: true, w: 16, h: 11, k0: 0 });
    if (!s) return s;
    s.upd = (a) => { if (a.k0 > 0) { a.k0--; a.frame = a.k0 > 10 ? 'spring1' : a.k0 > 2 ? 'spring2' : 'spring0'; a.h = a.k0 > 10 ? 8 : 11; } };
    return s;
  };
  // land on the spring, squash it, get flung to (tx, ty)
  const springJump = (sp, tx, ty, h) => seq(jump(() => sp.x, sp, 14), call((a) => { sp.k0 = 16; a.sq = 6; a.pose = 'crouch'; sfx('spring', 2); }), wait(5), call((a) => { a.pose = ''; a.on = null; }), jump(tx, ty, h));
  // a block that fades in (with a glint) at (x, y); vanish(b) fades it out
  const fadeBlock = (x, y, look = 'brick', n = 10) => { const b = S.block(x, y, look, { alpha: 0, fadeV: 1 / n }); if (b) W.sparkle(x, y - 8, 4); return b; };
  const vanish = (b, n = 14) => { if (b && b.active) { b.fadeV = -1 / n; W.particles.burst(b.x, b.y - 8, 4, { type: 'star', color: ['#ffffff', '#c8f0ff'], speed: 1.2, life: 16, size: 1, fade: true }); } };
  // leave the logo: hop down through it to the floor at x
  const hopDown = (x, h = 14) => jump(x, 'floor', h, { thru: true });

  // ---------------------------------------------------------------------------------------------------
  // 0. GRAND OPENING: the logo drops in, Jamie runs in, bounces off a spring onto it, dances, thumbs-up
  vig('Grand opening', 'The logo drops in; Jamie dashes in, springs onto the logo, dances and gives a thumbs-up, then hops off.', { logo: true, bg: 'meadow', ground: 'meadow', sv: 0.3 }, () => {
    const R = S.st.R, spX = Math.max(30, R.x0 - 34);
    const j = S.jamie(-30);
    const sp = springProp(spX);
    S.run(
      on(j, seq(wait(14), run(spX - 52), until(logoReady), wait(10), springJump(sp, R.cx - 4, 'logo', 22), wait(16), routine(2, 70), wait(12),
        face(1), hop(6), wait(10), hopDown(Math.min(S.vw - 24, R.x1 + 40), 16), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 1. STOMP CHAIN: a parade of toadstools; Jamie bounces down the line without touching the ground
  vig('Stomp chain', 'A parade of Toadstool Tots marches in; Jamie bounces down the whole line, 100-200-400-800-1000.', { bg: 'forest', ground: 'forest' }, () => {
    const foes = [];
    for (let i = 0; i < 5; i++) { const f = S.foe('e_tot', S.vw + 10 + i * 28); if (f) { f.run(walk(-60, 0.8)); f.cull = true; foes.push(f); } }
    const j = S.jamie(-24);
    S.run(
      on(j, seq(run(S.vw * 0.18), wait(6), until(() => foes[0].x < S.vw * 0.66), ...foes.map((f) => stomp(f, 16)), fall(), wait(8), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 2. COIN ARCS: two rainbows of coins, then a coin block bonked until a 1UP pops out
  vig('Coin arcs', 'Jamie leaps through two rainbows of coins, then bonks a coin block again and again until a 1UP mushroom pops out and he catches it.', { bg: 'beach', ground: 'beach', tint: 'sunset' }, () => {
    const GY = S.GY, w = S.vw;
    S.coinArc(w * 0.14, GY - 24, w * 0.32, GY - 24, 6, 44); S.coinArc(w * 0.4, GY - 24, w * 0.58, GY - 24, 7, 52);
    const blk = S.block(Math.round(w * 0.74), GY - 52, 'lucky');
    blk.onBump = (b) => {
      b.k1++;
      if (b.k1 < 5) { b.look = 'lucky'; const c = S.coin(b.x, b.y - 16, { phys: true, lands: false, vy: -5.2, popT: 26, gm: 0.75 }); void c; sfx('coin', 2); S.coins++; return; }
      const it = S.item('pu_1up', b.x, b.y - 16, { phys: false, noGet: true, onGet: (c, j) => { W.popText(j.x, j.y - 36, '1UP', '#9be466'); sfx('oneup', 1); } });
      if (it) it.run(glide(b.x, b.y - 32, 16, 2), call((a) => { a.phys = true; a.noGet = false; a.vx = 1.1; a.on = null; }), until((a) => a.x > S.vw * 0.9), call((a) => { a.vx = -1.1; }), until(() => false));
      sfx('sprout', 2);
    };
    const j = S.jamie(-20);
    S.run(
      on(j, seq(run(w * 0.11), jump(w * 0.35, 'floor', 46), run(w * 0.37), jump(w * 0.61, 'floor', 54), run(blk.x), wait(4),
        rep(5, seq(bump(blk), wait(10))), until(() => !anyKind('item')), pose('win', 40), wait(10), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 3. BLOCK STAIRCASE: blocks fade in under his feet, up to the logo; they fade away behind him
  vig('Staircase of blocks', 'Blocks blink into being one step ahead of Jamie as he climbs to the logo; they fade away behind him, and the last one vanishes under his feet on the way down.', { logo: true, bg: 'toybox', ground: 'toybox' }, () => {
    const R = S.st.R, GY = S.GY;
    const steps = [], n = Math.max(3, Math.ceil((GY - (LP().y + R.rel)) / 26) - 1);
    const xs = [S.vw - 30, S.vw - 58];
    for (let i = 0; i < n; i++) steps.push({ x: xs[i & 1] - (i > 3 ? 4 : 0), y: GY - 26 * (i + 1) + 10 });
    const blocks = [];
    const climb = [];
    steps.forEach((p, i) => {
      climb.push(call(() => { blocks[i] = fadeBlock(p.x, p.y, 'brick', 8); sfx('pop', 6); }), wait(6), jump(p.x, () => p.y - 16, 12), call(() => { if (i > 0) vanish(blocks[i - 1], 20); }), wait(4));
    });
    const j = S.jamie(S.vw + 20);
    S.run(
      on(j, seq(walk(S.vw - 44), wait(10), ...climb, jump(R.x1 - 10, 'logo', 18), call(() => vanish(blocks[n - 1], 20)), wait(10), walk(R.cx), routine(2, 60),
        walk(R.x1 - 4), call(() => { blocks[0] = fadeBlock(R.x1 + 26, LP().y + R.rel + 30, 'lucky', 6); }), wait(8), jump(R.x1 + 26, () => blocks[0].y - 16, 10),
        wait(16), call(() => vanish(blocks[0], 10)), emote('ts_bang', 30), wait(10), fall(), wait(6), pose('lookup', 20), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 4. UMBRELLA DROP: he floats down from the sky under an umbrella and lands on the logo
  vig('Umbrella drop', 'Jamie drifts down from the sky under his umbrella onto the logo, dances, and a gust carries him off.', { logo: true, bg: 'sky', ground: 'sky', amb: 'leaves', variant: 'umbrella' }, () => {
    const R = S.st.RR;
    const j = S.jamie(R.cx + 50, { y: -40, on: null, phys: false, variant: 'umbrella', pose: 'holdfall', gearF: GEAR.umbrella });
    const drift = { k: 0, s(a) { this.k = 0; }, u(a) { this.k++; a.y += 0.7; a.x = R.cx + 50 - Math.min(50, this.k * 0.42) + Math.sin(this.k * 0.05) * 8 * Math.max(0, 1 - this.k / 130); const s = surf(a.x); if (s !== null && a.y >= s && this.k > 20) { a.y = s; a.on = 'logo'; a.phys = true; nudge(2); J.fx.dustLand(W, a.x, s, 12, true); return true; } return false; } };
    S.run(
      on(j, seq(drift, wait(10), call((a) => { a.pose = ''; a.gearF = null; a.variant = 'umbrella'; }), wait(10), routine(2, 50),
        call((a) => { a.pose = 'holdfall'; a.gearF = GEAR.umbrella; W.wind = 1; AMB.set('leaves'); }), wait(20), emote('ts_bang', 30),
        glide(() => S.vw + 60, -60, 110, 3))),
      waitFor(j), call(() => { W.wind = 0; }), wait(10),
    );
  });

  // 5. PARATROOPERS: toy soldiers drift down on parachutes; Jamie plucks them out of the sky
  vig('Paratroopers', 'Toy troopers float down on parachutes; Jamie leaps up and stomps each one mid-air, and the empty chutes flutter away.', { bg: 'toybox', ground: 'toybox' }, () => {
    const tr = [];
    const xs = [S.vw * 0.28, S.vw * 0.52, S.vw * 0.76];
    xs.forEach((x, i) => {
      const t = S.foe('ed_trooper', x, -30 - i * 50, { phys: false, gearB: GEAR.chute, rate: 12, anim: 2, autoL: 30, onStomp: (f) => { const c = S.prop('ts_chute', f.x, f.y - f.h - 16, { phys: false, vy: -0.6, vx: 0.4, cull: true, autoL: 1 }); if (c) c.run(seq(wait(50), fadeTo(0, 20), remove())); } });
      if (t) { t.vy = 0.55; t.k0 = x; t.upd = (a) => { if (!a.dying) a.x = a.k0 + Math.sin((W.t + a.id * 40) * 0.04) * 6; }; tr.push(t); }
    });
    const j = S.jamie(-20);
    const catchOne = (t) => seq(until(() => t.y > S.GY - 70), run(() => t.x - 14), stomp(t, 8), fall());
    S.run(
      on(j, seq(...tr.map(catchOne), wait(6), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 6. LUCKY BLOCKS: a row of ? blocks; coins, then a power-up that runs off and is chased down
  vig('Lucky blocks', 'Jamie bonks a row of lucky blocks for coins; the last one pops a Flame Pepper that skips away, and he chases it down.', { bg: 'desert', ground: 'desert' }, () => {
    const GY = S.GY, y = GY - 50, x0 = Math.round(S.vw * 0.3);
    const bl = [0, 1, 2, 3].map((i) => S.block(x0 + i * 16, y, 'lucky', { k0: i * 6 }));
    bl[3].onBump = (b) => {
      const it = S.item('pu_flame', b.x, b.y - 16, { phys: false, noGet: true });
      if (it) it.run(glide(b.x, b.y - 16, 1), glide(b.x, b.y - 32, 14, 2), call((a) => { a.phys = true; a.noGet = false; a.vx = 1.3; a.vy = -2; a.on = null; }), until((a) => a.on), call((a) => { a.vx = 1.3; }), until((a) => a.x > S.vw * 0.86), call((a) => { a.vx = -1.3; a.vy = -2.5; a.on = null; }), until(() => false));
      sfx('sprout', 2);
    };
    const j = S.jamie(-20);
    j.onGet = null;
    S.run(
      on(j, seq(run(bl[0].x), bump(bl[0]), run(bl[1].x), bump(bl[1]), run(bl[2].x), bump(bl[2]), run(bl[3].x), bump(bl[3]), wait(20),
        run(S.vw * 0.8), until(() => !anyKind('item')), call((a) => { a.variant = 'flame'; a.sil = '#ffffff'; S.flash('#fff6c0', 4, 0.3); }), wait(4), call((a) => { a.sil = ''; }),
        pose('win', 36), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 7. NAP ON THE LOGO (calm): Zzz; a bee lands on his nose, he wakes with a start and shoos it
  vig('Logo nap', 'Jamie naps on the logo, Zzz drifting up; a bee lands on him, he wakes with a start, shoos it off and nods off again.', { logo: true, calm: true, bg: 'meadow', ground: 'meadow', tint: 'dusk' }, () => {
    const R = S.st.R;
    const j = S.jamie(R.cx + 4, { on: 'logo', y: LP().y + R.rel, lie: 1, pose: 'blink' });
    j.emote('zzz', 9999);
    const b = S.foe('bee', -30, LP().y + R.rel - 40, { phys: false, rate: 3, anim: 2, stompable: false });
    S.run(
      wait(150),
      on(b, seq(glide(() => R.cx - 30, () => LP().y + R.rel - 34, 90, 1), glide(() => R.cx - 10, () => LP().y + R.rel - 20, 40, 1), glide(() => R.cx - 6, () => LP().y + R.rel - 12, 20, 2))),
      wait(160),
      call(() => { j.lie = 0; j.emo = ''; j.pose = 'fall'; j.on = null; j.vy = -2.6; j.phys = true; j.emote('ts_bang', 40); sfx('jump', 2); }),
      on(b, seq(glide(() => R.cx - 26, () => LP().y + R.rel - 50, 26, 2), set({ flip: true }), glide(-40, 30, 90, 3), remove())),
      wait(30), call(() => { j.pose = 'skid'; }), wait(20), call(() => { j.pose = 'front'; }), emote('ts_anger', 40), wait(50),
      call(() => { j.pose = ''; }), wait(30), call(() => { j.lie = 1; j.pose = 'blink'; j.emote('zzz', 9999); }), wait(160),
      call(() => { j.alpha = 1; }), on(j, seq(fadeTo(0, 30), remove())), wait(40),
    );
  });

  // ---------- more shared choreography ----------
  // climb straight up (vine, rope) to height ty at sp px/frame
  const climbTo = (ty, sp = 0.9) => ({
    s(a) { a.phys = false; a.on = null; a.vx = a.vy = 0; },
    u(a) { const y1 = V_(ty, a); a.y = Math.max(y1, a.y - sp); a.pose = ((a.y / 6) | 0) & 1 ? 'climb1' : 'climb2'; if (a.y <= y1) { a.pose = ''; return true; } return false; },
  });
  // Blink Charm: vanish in a sparkle, reappear at (tx, ty) a moment later
  const blinkTo = (tx, ty) => seq(
    call((a) => { W.sparkle(a.x, a.y - 14, 8, ['#ffffff', '#c8a0ff', '#8ee0ff']); W.particles.add({ type: 'ring', x: a.x, y: a.y - 14, r0: 4, r1: 16, life: 10, color: '#c8a0ff' }); a.hide = true; a.phys = false; a.on = null; a.vx = a.vy = 0; sfx('magic', 6); }),
    wait(8),
    call((a) => { a.x = V_(tx, a); a.y = targetY(ty, a.x, a); a.hide = false; a.sil = '#ffffff'; a.phys = true; W.particles.add({ type: 'ring', x: a.x, y: a.y - 14, r0: 16, r1: 3, life: 10, color: '#ffffff' }); W.sparkle(a.x, a.y - 14, 6, ['#ffffff', '#c8a0ff']); }),
    wait(3), set({ sil: '' }), fall());
  // a Cloud Shoes puff platform (top at `top`); it fades out after `life` frames
  const drawCloud = (ctx, a, X, Y) => { spr(ctx, 'cloudplat', X, Y - a.h + (((W.t + a.id * 9) >> 4) & 1), false, a.alpha); };
  const cloud = (x, top, life = 150) => {
    const c = S.fn(drawCloud, { x, y: top + 3, solid: true, w: 26, h: 3, alpha: 0, fadeV: 0.2, k0: life });
    if (c) { c.upd = (a) => { if (a.k0 > 0 && --a.k0 === 0) a.fadeV = -0.05; }; W.dust(x, top + 2, 5); }
    return c;
  };
  // bounce off something springy (note block, gummy): land on it, it squashes, fling to (tx, ty)
  const padJump = (pad, tx, ty, h, sound = 'spring') => seq(jump(() => pad.x, pad, 12), call((a) => { pad.bumpT = 10; pad.sq = 6; a.sq = 6; sfx(sound, 2); }), wait(3), call((a) => { a.on = null; }), jump(tx, ty, h));
  // ride along with (stand on / hang from) another actor
  const ride = (b, dx = 0, dy = 0) => call((a) => { a.follow = b; a.fox = dx; a.foy = dy; a.phys = false; a.on = null; a.vx = a.vy = 0; });
  // sparkles where something left the view
  const twinkle = (x, y) => call(() => { W.sparkle(V_(x), V_(y), 6); });
  // an invisible helper that runs a command alongside the main script (despawn it to stop it)
  S.task = (c) => { const t = S.fn(null, { hide: true }); if (t) t.play(c); return t; };

  // 8. THE LOGO'S OWN SPRING: a cannon fires Jamie at the red spring; it flings him over to the stage
  vig('Spring cap catapult', 'A cannon fires Jamie onto the logo\'s own red spring, which flings him across to the dance floor; after the dance he bounces off the spring again, up into the sky.', { logo: true, bg: 'carnival', ground: 'carnival' }, () => {
    const L = S.st.L, R = S.st.R, GY = S.GY;
    const can = S.prop('jg_cannon1', 34, GY, { layer: 2 });
    const j = S.jamie(-24);
    const fling = call((a) => { nudge(10); sfx('spring', 2); a.pose = 'crouch'; a.sq = 7; });
    S.run(
      on(j, seq(run(can.x - 4), hop(14), call((a) => { a.hide = true; a.phys = false; }), until(logoReady), wait(30),
        call(() => { can.sq = 5; }), wait(16),
        call((a) => { can.frame = 'jg_cannon2'; J.fx.poof(W, can.x + 20, GY - 26, 1.2); cam.addTrauma(0.25); sfx('cannon', 2); a.hide = false; a.phys = true; a.x = can.x + 16; a.y = GY - 22; }),
        jump(() => L.cx, 'logo', 18), fling, wait(6), call((a) => { a.pose = ''; a.on = null; }),
        set({ trail: 'spark' }), jump(R.cx, 'logo', 14), set({ trail: '' }), wait(14), routine(2, 50), wait(8),
        run(() => L.x1 + 30), jump(() => L.cx, 'logo', 12), fling, wait(6),
        call((a) => { a.pose = ''; a.on = null; a.phys = true; a.lands = false; a.logo = false; a.vy = -9; a.vx = -1.2; }), until((a) => a.y < -40), twinkle(() => L.cx - 30, 6), remove())),
      wait(130), call(() => { can.frame = 'jg_cannon1'; }), waitFor(j), wait(10),
    );
  });

  // 9. BEANSTALK: a seed, a sprout, a stalk up to the logo; when it withers he slides down with it
  vig('Beanstalk', 'Jamie plants a magic bean beside the logo, climbs the stalk to the top, dances, then slides down as the stalk withers away.', { logo: true, bg: 'jungle', ground: 'jungle' }, () => {
    const R = S.st.RR, GY = S.GY, sx = Math.min(S.vw - 14, R.x1 + 12), topY = () => LP().y + R.rel - 4;
    const stalk = S.fn((ctx, a, X) => {
      const h = Math.round(a.k1); if (h <= 0) return;
      for (let y = 0; y < h; y++) { const wx = Math.round(Math.sin((GY - y) * 0.09) * 2); ctx.fillStyle = '#2a1631'; ctx.fillRect(X + wx - 2, GY - y, 5, 1); ctx.fillStyle = (y & 7) < 4 ? '#6cc04a' : '#4a9a3a'; ctx.fillRect(X + wx - 1, GY - y, 3, 1); }
      for (let y = 10; y < h - 6; y += 12) { const wx = Math.round(Math.sin((GY - y) * 0.09) * 2), L = ((y / 12) | 0) & 1; spr(ctx, 'bean_leaf', X + wx + (L ? -1 : 1), GY - y, !!L); }
      spr(ctx, 'bean_bud', X + Math.round(Math.sin((GY - h) * 0.09) * 2), GY - h + 4);
    }, { x: sx, y: GY, layer: 1, k1: 0 });
    const j = S.jamie(S.vw + 20, { variant: 'seed', gearB: (ctx, a, X, Y) => spr(ctx, 'acc_seedbag', X - (a.flip ? -1 : 1) * 6, Y - 6, a.flip) });
    const grow = { s() {}, u() { const H = GY - topY(); stalk.k1 = Math.min(H, stalk.k1 + 2.6); if ((W.t & 7) === 0) spit(P_LEAF, sx + J.rr(-4, 4), GY - stalk.k1, J.rr(-0.6, 0.6), -0.4); return stalk.k1 >= H; } };
    const wither = { s() {}, u(a) { stalk.k1 = Math.max(0, stalk.k1 - 1.1); a.y = Math.min(GY, Math.max(a.y, GY - stalk.k1 + 10)); a.pose = 'climb1'; if ((W.t & 5) === 0) spit(P_LEAF2, sx + J.rr(-6, 6), GY - stalk.k1, J.rr(-0.8, 0.8), 0.3); return stalk.k1 <= 0 || a.y >= GY; } };
    S.run(
      on(j, seq(walk(sx + 12), face(-1), pose('crouch', 14), call(() => { const s = S.prop('seed', sx, GY - 8, { phys: true, lands: true, vx: -0.3, vy: -1 }); if (s) s.run(fall(), wait(10), remove()); sfx('sprout', 2); }), wait(24),
        set({ pose: 'lookup' }), grow, set({ pose: '' }), emote('ts_bang', 30), wait(20), walk(sx), climbTo(() => topY() + 6, 1.3), call((a) => { a.phys = true; }), jump(R.cx, 'logo', 10),
        wait(10), routine(2, 40), walk(R.x1 - 4), call((a) => { a.x = sx; }), climbTo(() => topY() + 18, 2), wither, call((a) => { a.pose = ''; a.phys = true; a.y = GY; a.on = 'floor'; }), pose('sad', 30), exit(-1))),
      waitFor(j), wait(10),
    );
  });

  // 10. ROCKET BOOTS: a double jump with a burst of flame up onto the logo; leaves by rocketing off the top
  vig('Rocket boots', 'With Rocket Boots Jamie double-jumps onto the logo in two blasts, dances, then rockets straight up out of view.', { logo: true, bg: 'station', ground: 'station' }, () => {
    const R = S.st.R;
    const j = S.jamie(-24, { variant: 'rocket' });
    const blast = call((a) => { W.particles.burst(a.x, a.y, 6, { type: 'smoke', color: ['#ffe070', '#ff8a20', '#ffffff'], speed: 1.6, angle: Math.PI / 2, spread: 1.6, life: 16, size: 2, drag: 0.9 }); W.particles.add({ type: 'ring', x: a.x, y: a.y, r0: 2, r1: 10, life: 8, color: '#ffb040' }); sfx('jet', 4); a.trail = 'spark'; });
    S.run(
      on(j, seq(run(R.cx - 70), call((a) => { a.vy = -6; a.on = null; a.vx = 1.6; a.sq = -4; sfx('jump', 2); }), until((a) => a.vy > -0.5), blast, jump(R.cx, 'logo', 14), set({ trail: '' }),
        wait(14), routine(2, 50), wait(10), pose('crouch', 12), blast, call((a) => { a.on = null; a.phys = true; a.logo = false; a.lands = false; a.vy = -8; a.gm = 0.2; }), until((a) => a.y < -40), twinkle(R.cx, 6), remove())),
      waitFor(j), wait(10),
    );
  });

  // 11. CLOUD SHOES: puffs of cloud form under his feet, a stair of clouds to the logo; rides one away
  vig('Cloud shoes', 'Jamie hops up a stair of cloud puffs he makes under his own feet, dances on the logo, then floats off on a cloud.', { logo: true, bg: 'sky', ground: 'sky', tint: 'dawn' }, () => {
    const R = S.st.RR, GY = S.GY, top = LP().y + R.rel, cx = Math.min(S.vw - 16, LP().x + LP().w + 16);
    const n = Math.max(2, Math.min(4, Math.round((GY - top) / 40)));
    const steps = []; for (let i = 1; i <= n; i++) steps.push({ x: cx + (i & 1 ? -3 : 3), y: Math.round(GY - (GY - top) * i / (n + 1)) });
    const j = S.jamie(S.vw + 20, { variant: 'cloud' });
    const climb = [];
    steps.forEach((p) => climb.push(call((a) => { a.vy = -5.6; a.on = null; a.vx = (p.x - a.x) / 26; sfx('jump', 6); }), until((a) => a.vy > 0 && a.y < p.y), call((a) => { cloud(a.x, a.y + 1); a.vx = 0; }), fall(), wait(6)));
    let raft = null;
    S.run(
      on(j, seq(walk(steps[0].x + 4), ...climb, jump(R.cx, 'logo', 16), wait(10), routine(2, 50),
        walk(R.x1 - 6), call((a) => { raft = cloud(Math.min(S.vw - 16, R.x1 + 16), a.y + 4, 9999); }), wait(10), jump(() => raft.x, () => raft, 6), wait(10),
        call(() => { raft.run(glide(S.vw + 50, raft.y - 30, 160, 3)); }), pose('win', 40), until((a) => a.x > S.vw + 30), remove())),
      waitFor(j), wait(10),
    );
  });

  // 12. GULL LADDER: gulls glide past at rising heights; a chain of stomps carries Jamie up to the logo
  vig('Gull ladder', 'Seagulls glide by at rising heights; Jamie bounces from back to back up onto the logo, dances, then hitches a ride with a passing gull.', { logo: true, bg: 'beach', ground: 'beach', amb: 'sparkle' }, () => {
    const R = S.st.R, GY = S.GY, top = LP().y + R.rel;
    const gulls = [];
    for (let i = 0; i < 3; i++) {
      const gy = Math.round(GY - 40 - (GY - top - 50) * i / 2);
      const g = S.foe('e_gull', S.vw + 30 + i * 60, gy, { phys: false, rate: 6, anim: 2, flip: true, cull: true, bounce: 6.4, k0: gy });
      if (g) { g.vx = -1.3; g.upd = (a) => { if (!a.dying) a.y = a.k0 + Math.sin(W.t * 0.08 + a.id) * 2; }; gulls.push(g); }
    }
    const taxi = S.foe('e_gull', -40, 30, { phys: false, rate: 6, anim: 2, stompable: false, flip: false, hide: true });
    const j = S.jamie(-24);
    S.run(
      on(j, seq(run(S.vw * 0.2), until(() => gulls[0].x < S.vw * 0.42), stomp(gulls[0], 10), stomp(gulls[1], 14), stomp(gulls[2], 14), jump(R.cx, 'logo', 18), wait(10), routine(2, 50), face(-1))),
      waitFor(j),
      on(taxi, seq(set({ hide: false }), glide(() => j.x, () => j.y - JH - 4, 70, 2))), waitFor(taxi),
      on(j, seq(ride(taxi, 0, JH + 8), set({ pose: 'hang' }), emote('ts_heart', 40))), on(taxi, seq(glide(S.vw + 50, 16, 120, 3), remove())),
      waitFor(taxi), call(() => despawn(j)), wait(10),
    );
  });

  // 13. GUMMY BOUNCE: a Gummy is the best trampoline; it bounces up after him and they dance together
  vig('Gummy bounce', 'Jamie bounces off a wobbly Gummy up onto the logo; the Gummy bounces up beside him and they dance together, then hop off side by side.', { logo: true, bg: 'gumdrop', ground: 'gumdrop' }, () => {
    const R = S.st.R, RR = S.st.RR;
    const g = S.foe('ed_gummy', Math.round(R.x0 - 20), undefined, { stompable: false, solid: true, w: 22, h: 20, rate: 10, flip: true });
    const j = S.jamie(-24);
    const gb = call((a) => { a.sq = 6; });
    S.run(
      until(logoReady),
      on(j, seq(run(g.x - 60), padJump(g, R.cx - 4, 'logo', 20, 'pogo'), wait(10))),
      until(() => j.on === 'logo'), wait(20),
      on(g, seq(gb, call((a) => { a.solid = false; a.logo = true; }), jump(() => (RR !== R ? RR.cx : R.x1 + 30), RR !== R ? 'logo' : 'floor', 40), gb, wait(10))),
      waitFor(g), wait(10),
      on(g, rep(4, seq(hop(8), gb, wait(6), call((a) => { a.flip = !a.flip; })))),
      on(j, routine(2, 50)), waitFor(j),
      on(j, seq(face(1), hop(6), hopDown(S.vw * 0.8, 18), exit(1))), wait(20),
      on(g, seq(hopDown(S.vw * 0.9, 18), call((a) => { a.vx = 1.2; a.flip = false; }), until((a) => a.x > S.vw + 30), remove())),
      waitFor(j), wait(10),
    );
  });

  // 14. BARNABY LIFT: the strongman hoists Jamie on his barbell and tosses him up; carries him off after
  vig('Barnaby lift', 'Jamie hops onto Big Barnaby\'s barbell; the strongman heaves and hurls him up onto the logo, and after the dance carries him off-stage.', { logo: true, bg: 'bigtop', ground: 'bigtop' }, () => {
    const R = S.st.R;
    const b = S.foe('ed_barnaby', S.vw + 30, undefined, { stompable: false, solid: true, w: 30, h: 38, rate: 12, flip: true });
    const j = S.jamie(-24);
    S.run(
      until(logoReady),
      on(b, seq(walk(R.cx + 6, 1.1), set({ anim: 0 }))),
      on(j, seq(run(R.cx - 70), until(() => !b.cmd), jump(() => b.x, b, 18), wait(10))),
      waitFor(j), wait(10),
      on(b, seq(set({ frame: 'ed_barnaby_wind1', sq: 4 }), wait(14), set({ frame: 'ed_barnaby_wind2' }), wait(14), call((a) => { a.frame = 'ed_barnaby_slam'; a.sq = 6; cam.addTrauma(0.3); sfx('thud', 2); j.on = null; j.vy = -6; }))),
      wait(2), on(j, seq(jump(R.cx, 'logo', 30), wait(8), routine(2, 50))),
      wait(30), on(b, forever(seq(set({ frame: 'ed_barnaby_pant1' }), wait(10), set({ frame: 'ed_barnaby_pant2' }), wait(10)))),
      waitFor(j), on(b, set({ frame: '', anim: 1 })),
      on(j, seq(jump(() => b.x, b, 10, { thru: true }), pose('win', 30))), waitFor(j),
      on(b, seq(walk(-60, 1.5), remove())), on(j, seq(until(() => !b.active), remove())), waitFor(b), wait(10),
    );
  });

  // 15. BLINK + SLIP: blinks up onto the logo, moonwalks off the edge, hangs on by his fingertips
  vig('Blink and slip', 'Jamie blinks up onto the logo in two teleports, moonwalks a little too far, slips off the edge, hangs on, hauls himself back up and blinks away.', { logo: true, bg: 'nebula', ground: 'moon' }, () => {
    const R = S.st.R, RR = S.st.RR, GY = S.GY;
    const edge = RR.x1;
    const j = S.jamie(-24, { variant: 'blink' });
    S.run(
      on(j, seq(run(R.cx - 60), wait(6), blinkTo(R.cx - 20, GY - 70), blinkTo(RR.cx, 'logo'), wait(16), dance(1), dance(1, true), call((a) => { a.flip = true; }),
        // the moonwalk: facing left, gliding right, until he runs out of logo
        { s() {}, u(a) { a.x += 0.6; a.pose = RUNF[(W.t >> 3) & 3]; return a.x >= edge + 3; } },
        call((a) => { a.pose = 'hurt'; a.emote('ts_bang', 40); a.on = null; a.phys = false; sfx('swish', 2); }), wait(6),
        call((a) => { a.pose = 'hang'; a.y = (surf(edge - 4) ?? a.y) + JH + 2; a.x = edge + 2; }), wait(50), emote('ts_drop', 40), wait(30),
        call((a) => { a.pose = 'climb1'; }), glide(edge + 2, () => (surf(edge - 4) ?? 50) + 10, 20), call((a) => { a.pose = 'climb2'; }), wait(8),
        call((a) => { a.phys = true; a.pose = ''; a.x = edge - 6; a.y = surf(edge - 6); a.on = 'logo'; }), wait(10), face(1), thumbs(40), wait(10), blinkTo(S.vw + 60, GY), remove())),
      waitFor(j), wait(10),
    );
  });

  // 16. DANCE-OFF: a note block launches him up; a penguin waddles up the other side and matches him move for move
  vig('Dance-off', 'A note block bounces Jamie onto the logo, where a penguin challenges him to a dance-off; they trade moves, high-five, and the penguin belly-slides away.', { logo: true, bg: 'snow', ground: 'snow', amb: 'snow' }, () => {
    const R = S.st.R, RR = S.st.RR, GY = S.GY;
    const nb = S.block(R.x0 - 30, GY - 22, 'p2_note');
    const pg = S.foe('e_penguin', S.vw + 20, undefined, { stompable: false, rate: 8, logo: true });
    const j = S.jamie(-24);
    const spin = { k: 0, s() { this.k = 0; }, u(a) { this.k++; a.rot = this.k * 30; if (this.k >= 12) { a.rot = 0; return true; } return false; } };
    const pgMove = seq(hop(10), call((a) => { a.flip = !a.flip; }), hop(10), call((a) => { a.flip = !a.flip; }), spin, wait(10));
    S.run(
      until(logoReady),
      on(j, seq(run(nb.x - 50), padJump(nb, R.cx - 4, 'logo', 34), wait(4), face(1))),
      on(pg, seq(walk(Math.min(S.vw - 10, RR.x1 + 14), 1), jump(() => RR.cx + 6, 'logo', 16), face(-1), wait(10))),
      waitFor(pg), waitFor(j),
      on(pg, emote('ts_anger', 40)), on(j, emote('ts_bang', 40)), wait(40),
      on(j, dance(1)), waitFor(j), on(pg, pgMove), waitFor(pg),
      on(j, seq(dance(1, true), face(1))), waitFor(j), on(pg, seq(pgMove, pgMove)), waitFor(pg),
      on(j, seq(emote('ts_heart', 40), hop(8))), on(pg, seq(emote('ts_heart', 40), hop(8))), wait(16),
      call(() => { W.sparkle((j.x + pg.x) / 2, j.y - 22, 8); sfx('clap', 2); }), wait(30),
      on(pg, seq(set({ frame: 'e_penguin_slide', h: 9, flip: false, vx: 2.2 }), until((a) => a.x > S.vw + 30), remove())),
      on(j, seq(wait(20), thumbs(40), face(1), hop(6), hopDown(S.vw * 0.86, 16), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 17. SPOTLIGHT: night falls, a stage lift raises Jamie into a spotlight on the logo; confetti; lights out
  vig('Spotlight', 'At night a stage lift raises Jamie to the logo into a spotlight; he dances, confetti rains, and the light closes on a wink.', { logo: true, bg: 'opera', ground: 'opera', tint: 'night' }, () => {
    const R = S.st.RR, GY = S.GY;
    const lift = S.prop('ts_liftdeck', Math.min(S.vw - 18, LP().x + LP().w + 18), GY + 6, { solid: true, w: 34, h: 6, layer: 1 });
    S.fn((ctx, a, X) => { const ly = Math.round(lift.y); if (ly >= GY) return; ctx.fillStyle = '#2a1631'; ctx.fillRect(X - 13, ly, 3, GY - ly); ctx.fillRect(X + 10, ly, 3, GY - ly); ctx.fillStyle = '#8a7aa8'; for (let y = ly + 2; y < GY; y += 6) { ctx.fillRect(X - 12, y, 1, 3); ctx.fillRect(X + 11, y, 1, 3); } }, { x: lift.x, y: GY, layer: 1 });
    const j = S.jamie(S.vw + 20);
    let lightR = 0, lx = 0, ly = 0, dark = 0;
    S.under = (ctx) => { if (dark <= 0) return; ctx.globalAlpha = dark * 0.55; ctx.fillStyle = '#0a0620'; ctx.fillRect(0, 0, S.vw, S.vh); ctx.globalAlpha = 1; };
    S.overlay = (ctx) => {
      if (lightR <= 0) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#fff0b0'; ctx.beginPath(); ctx.moveTo(S.vw - 14, 0); ctx.lineTo(S.vw + 4, 0); ctx.lineTo(lx + lightR, ly); ctx.lineTo(lx - lightR, ly); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.ellipse(lx, ly, lightR, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      spr(ctx, 'ts_spot', S.vw - 6, 10, true);
    };
    let lamp = null;
    const light = { s() {}, u() { lx = j.x; ly = j.y + 1; lightR = Math.min(16, lightR + 1); dark = Math.min(1, dark + 0.03); return false; } };
    S.run(
      until(logoReady),
      on(j, run(lift.x)), waitFor(j), call(() => { j.on = lift; j.y = lift.y - lift.h; }), wait(10),
      on(lift, glide(lift.x, () => LP().y + R.rel + 2, 120, 1)), call(() => { sfx('whoosh', 2); }),
      wait(40), call(() => { lamp = S.task(light); }), waitFor(lift),
      on(j, seq(walk(R.cx), wait(10), dance(3), pose('front', 20), call(() => { J.fx.confettiRain(W, 50); sfx('cheer', 2); }), thumbs(70), pose('blink', 8), setPose('front'))),
      waitFor(j), wait(30), call(() => despawn(lamp)),
      { s() {}, u() { lightR -= 0.6; return lightR <= 0; } }, call(() => despawn(j)), { s() {}, u() { dark -= 0.04; return dark <= 0; } }, wait(10),
    );
  });

  // ---------- bosses & gear helpers ----------
  // play a list of frames on a sprite actor at `rate` frames each, `loops` times
  const anim = (names, rate = 8, loops = 1) => ({ k: 0, s(a) { this.k = 0; }, u(a) { const i = Math.floor(this.k++ / rate); if (i >= names.length * loops) { return true; } a.frame = names[i % names.length]; return false; } });
  const KWALK = framesOf('king_walk'), KROAR = framesOf('king_roar'), KCHARGE = ['king_charge1', 'king_charge2', 'king_charge3', 'king_charge4'], KBACK = framesOf('king_back');
  // the King's big belly-flop: squat, leap, slam. Shakes the view and wobbles the logo.
  const kingThud = (h = 26) => seq(anim(['king_squat1', 'king_squat2'], 8), set({ frame: 'king_jump' }), call((a) => { a.vy = -Math.sqrt(2 * GU * h); a.on = null; a.phys = true; sfx('jump', 4); }),
    until((a) => a.vy > 0), set({ frame: 'king_fall' }), until((a) => a.on),
    call((a) => { a.frame = 'king_land'; a.sq = 6; cam.addTrauma(0.55); nudge(14); J.fx.shockwave ? J.fx.shockwave(W, a.x, a.y, 70) : 0; J.fx.dustLand(W, a.x - 30, a.y, 30); J.fx.dustLand(W, a.x + 30, a.y, 30); sfx('thud', 2); S.sig.thud = W.t; }), wait(16), set({ frame: '' }));
  // Jamie on a pogo stick: the stick is drawn under him, he rides 8 px higher
  const POGO = (ctx, a, X, Y) => spr(ctx, 'acc_pogo', X, Y - 10 + (a.on ? 2 : 0));
  // a grapple line from Jamie's hand to a.ref (the hook)
  const GRAPPLE = (ctx, a, X, Y) => {
    const r = a.ref; if (!r || !r.on) return;
    const lay = a.lay || J.jamiePose('swing1'), f = a.flip ? -1 : 1, hx = X + f * (lay.hand ? lay.hand.x : 4), hy = Y + (lay.hand ? lay.hand.y : -18);
    const n = Math.max(Math.abs(r.x - hx), Math.abs(r.y - hy)) | 0;
    ctx.fillStyle = '#2a1631';
    for (let i = 0; i <= n; i += 1) ctx.fillRect(Math.round(hx + (r.x - hx) * i / n), Math.round(hy + (r.y - hy) * i / n), 1, 1);
    spr(ctx, 'hook', Math.round(r.x), Math.round(r.y) + 3);
  };

  // 18. KING THUD: Jamie pogo-bounces about; the King belly-flops, the shock flings him up onto the logo
  vig('King thud', 'Jamie bounces about on a pogo stick; King Grumble crashes down to squash him, but the thud wobbles the logo and flings Jamie up onto it. The King tries again, flips onto his back, and waddles off.', { logo: true, bg: 'castle', ground: 'castle' }, () => {
    const R = S.st.R, GY = S.GY;
    const k = S.foe('king_walk', S.vw + 60, undefined, { frames: KWALK, stompable: false, w: 60, h: 44, rate: 6, flip: true, heavy: 2 });
    const j = S.jamie(-20, { variant: 'pogo', gearB: POGO, lift: 8 });
    const bounce = seq(hop(14), call((a) => { a.sq = 5; }), wait(2));
    S.run(
      until(logoReady),
      on(j, seq(walk(R.cx - 40, 1.2), forever(bounce))),
      wait(60), on(k, seq(walk(R.cx + 60, 1.1), set({ anim: 0 }), anim(KROAR, 8, 2), kingThud(30))),
      until(() => S.sig.thud), on(j, seq(call((a) => { a.on = null; a.vy = -7; a.emote('ts_bang', 40); }), jump(R.cx, 'logo', 16), wait(10), dance(1))),
      waitFor(j), on(k, seq(anim(KROAR, 6, 2), kingThud(34))), wait(30), on(j, seq(hop(10), dance(1))),
      wait(60), on(k, seq(set({ frame: 'king_jump', h: 40 }), call((a) => { a.vy = -4; a.on = null; }), until((a) => a.on), call((a) => { cam.addTrauma(0.3); nudge(6); sfx('thud', 2); }), anim(KBACK, 7, 4))),
      waitFor(j), on(j, seq(pose('front', 20), thumbs(50))), waitFor(k), wait(20),
      on(k, seq(set({ frame: '', anim: 1, rate: 4 }), walk(S.vw + 70, 1.6), remove())),
      on(j, seq(hop(6), hopDown(S.vw * 0.2, 16), forever(jump((a) => a.x - 34, undefined, 14)))),
      waitFor(k), until(() => j.x < -16), call(() => despawn(j)), wait(10),
    );
  });

  // 19. GRAPPLE: the hook bites a rivet on the logo, he swings up and over; zips off on the line at the end
  vig('Grapple swing', 'Jamie fires his grapple hook at a rivet on the logo, swings up in a big arc onto it, dances, and zips away on his line.', { logo: true, bg: 'clocktower', ground: 'clocktower', tint: 'dusk' }, () => {
    const R = S.st.RR, GY = S.GY;
    const hook = { x: 0, y: 0, on: false };
    const j = S.jamie(S.vw + 20, { variant: 'grapple', gearF: GRAPPLE, ref: hook });
    const ax = () => R.x1 - 4, ay = () => LP().y + R.rel + 3;
    // fire the hook from the hand to (tx, ty) over n frames
    const fire = (tx, ty, n) => ({ k: 0, s(a) { this.k = 0; hook.on = true; const lay = J.jamiePose('throw'); this.x0 = a.x + (a.flip ? -lay.hand.x : lay.hand.x); this.y0 = a.y + lay.hand.y; a.pose = 'throw'; sfx('swish', 4); },
      u() { this.k++; const u = Math.min(1, this.k / n); hook.x = this.x0 + (V_(tx) - this.x0) * u; hook.y = this.y0 + (V_(ty) - this.y0) * u; if (u >= 1) { W.particles.add({ type: 'ring', x: hook.x, y: hook.y, r0: 1, r1: 6, life: 8, color: '#ffffff' }); sfx('bump', 4); } return u >= 1; } });
    // reel in: pulled up the line to just under the hook
    const reel = { k: 0, s(a) { this.k = 0; this.x0 = a.x; this.y0 = a.y; a.phys = false; a.on = null; sfx('whoosh', 4); },
      u(a) { this.k++; const u = J.ease.inQuad(Math.min(1, this.k / 30)); a.x = this.x0 + (hook.x + 4 - this.x0) * u; a.y = this.y0 + (hook.y + JH + 2 - this.y0) * u; a.pose = 'swing1'; if ((this.k & 3) === 0) J.fx.trail(W, a.x, a.y - 14, 'spark'); return u >= 1; } };
    S.run(
      until(logoReady),
      on(j, seq(walk(Math.min(S.vw - 18, LP().x + LP().w + 18)), face(-1), wait(10), fire(ax, ay, 12), set({ pose: '' }), wait(8), reel,
        call((a) => { hook.on = false; a.pose = ''; a.phys = true; a.vy = -3; a.on = null; }), jump(R.cx, 'logo', 8), wait(10), routine(2, 50), face(1),
        fire(S.vw + 20, -10, 14), wait(4), set({ pose: 'swing2' }), glide(S.vw + 40, -30, 34, 3), call(() => { hook.on = false; }), remove())),
      waitFor(j), wait(10),
    );
  });

  // 20. JETPACK: swoops in with a loop-the-loop, lands on the logo; the pack sputters and drops him after the dance
  vig('Jetpack', 'Jamie swoops in on a jetpack, loops the loop and touches down on the logo; after his dance the pack sputters out and he drops, embarrassed, to the ground.', { logo: true, bg: 'factory', ground: 'factory' }, () => {
    const R = S.st.R, GY = S.GY;
    const j = S.jamie(-30, { y: GY - 60, on: null, phys: false, variant: 'jetpack', gearB: GEAR.jetpack, k3: 1 });
    const loop = { k: 0, s(a) { this.k = 0; this.cx = S.vw * 0.36; this.cy = GY - 30; }, u(a) {
      this.k++;
      if (this.k < 60) { a.x += 2.4; a.y = GY - 30 - Math.sin(this.k * 0.05) * 8; }
      else if (this.k < 150) { const th = (this.k - 60) / 90 * Math.PI * 2; a.x = this.cx + 26 * Math.sin(th) + (this.k - 60) * 0.6; a.y = this.cy - 26 + 26 * Math.cos(th); a.pose = th > 1.5 && th < 4.7 ? 'pound' : 'jump'; }
      else return true;
      if ((W.t & 3) === 0) J.fx.trail(W, a.x - (a.flip ? -8 : 8), a.y - 10, 'smoke');
      return false;
    } };
    S.run(
      until(logoReady),
      on(j, seq(loop, set({ pose: '' }), glide(() => Math.min(S.vw - 16, LP().x + LP().w + 14), () => LP().y + R.rel - 10, 70, 1), glide(R.cx, () => LP().y + R.rel - 16, 30, 1), call((a) => { a.phys = true; a.k3 = 0; }), fall(), wait(10), routine(2, 40),
        call((a) => { a.k3 = 1; }), wait(16), call((a) => { a.k3 = 0; J.fx.poof(W, a.x - 8, a.y - 16, 0.6, ['#888888', '#555555']); sfx('bump', 2); }), wait(10),
        call((a) => { a.k3 = 1; a.on = null; a.vy = -1.5; }), wait(10), call((a) => { a.k3 = 0; J.fx.poof(W, a.x - 8, a.y - 16, 0.8, ['#888888', '#444444']); a.emote('ts_bang', 40); }),
        call((a) => { a.logo = false; a.vx = 0.4; }), fall(), call((a) => { a.logo = true; }), pose('crouch', 16), emote('ts_drop', 40), wait(20), face(-1), walk(-40, 1.5), remove())),
      waitFor(j), wait(10),
    );
  });

  // 21. BALLOONS: floats up on a bunch of balloons; one pops, another, and he lands on the logo; catches a stray to leave
  vig('Balloon bunch', 'Jamie rises on a bunch of balloons; one by one they pop and drop him onto the logo. After the dance a stray balloon drifts by and he catches it to float away.', { logo: true, bg: 'meadow', ground: 'meadow', tint: 'dawn', amb: 'pollen' }, () => {
    const R = S.st.RR, GY = S.GY;
    const j = S.jamie(Math.min(S.vw - 18, LP().x + LP().w + 16), { y: GY, on: null, phys: false, pose: 'hold', gearF: GEAR.balloons, k2: 3 });
    const pop = call((a) => { const lay = J.jamiePose('hold'); const bx = a.x + (a.k2 - 2) * 9, by = a.y + lay.hand.y - 26; W.particles.add({ type: 'ring', x: bx, y: by, r0: 2, r1: 10, life: 8, color: '#ffffff' }); W.particles.burst(bx, by, 6, { color: ['#ff5a6a', '#ffffff'], speed: 2, life: 14, size: 1, fade: true }); a.k2--; sfx('pop', 2); a.emote('ts_bang', 24); });
    const stray = S.prop('ed_balloon1', -20, GY - 120, { autoL: 1, h: 22 });
    S.run(
      until(logoReady),
      on(j, seq(glide((a) => a.x, () => LP().y + R.rel - 34, 170, 1), glide(R.cx + 4, () => LP().y + R.rel - 30, 60, 1), pop, wait(30), pop, call((a) => { a.phys = true; a.vy = 0; a.gm = 0.35; }), fall(),
        pop, call((a) => { a.gm = 1; a.pose = ''; a.gearF = null; a.k2 = 0; }), wait(10), routine(2, 40))),
      waitFor(j), on(stray, glide(() => j.x + 8, () => j.y - 30, 90, 1)), waitFor(stray),
      call(() => { despawn(stray); j.k2 = 1; j.gearF = GEAR.balloons; j.pose = 'hold'; j.phys = false; j.on = null; }),
      on(j, seq(emote('ts_heart', 40), glide(() => S.vw * 0.5, -60, 150, 3), remove())), waitFor(j), wait(10),
    );
  });

  // 22. BUBBLE RIDE: Jamie bubbles a crab, rides the bubble up to the logo, then floats off in a bubble of his own
  vig('Bubble ride', 'Jamie traps a crab in a bubble and rides it up beside the logo; he hops across, the bubble pops and the crab tumbles away. After the dance he floats off in a bubble of his own.', { logo: true, bg: 'coral', ground: 'beach' }, () => {
    const R = S.st.RR, GY = S.GY, mx = Math.min(S.vw - 18, LP().x + LP().w + 16);
    const crab = S.foe('e_crab', S.vw + 20, undefined, { rate: 8, flip: true });
    const j = S.jamie(-20, { variant: 'bubble' });
    const drawB = (ctx, a, X, Y) => { spr(ctx, 'bubble_l', X, Y - 10 + Math.round(Math.sin(W.t * 0.1)), false, 0.85); };
    S.run(
      until(logoReady),
      on(crab, walk(mx, 0.8)),
      on(j, seq(run(mx - 64), face(1), until(() => !crab.cmd), pose('throw', 12),
        call(() => { const s = S.prop('bubble_s', j.x + 10, j.y - 14, { phys: false, vx: 2.4 }); if (s) s.run(until((a) => a.x >= crab.x - 4), remove()); sfx('bubble', 2); }), wait(10))),
      waitFor(j), until(() => !anyFrame('bubble_s')), call(() => {
        crab.phys = false; crab.vx = 0; crab.anim = 2; crab.stompable = false; crab.solid = true; crab.h = 22; crab.y -= 4;
        crab.gearF = drawB; sfx('bubble', 2);
      }),
      on(crab, glide(() => crab.x, GY - 30, 30, 2)), waitFor(crab),
      on(j, seq(jump(() => crab.x, crab, 12), wait(10))), waitFor(j),
      on(crab, glide(() => crab.x, () => LP().y + R.rel + 30, 130, 1)), waitFor(crab), wait(10),
      on(j, seq(jump(R.cx, 'logo', 8))), wait(16),
      call(() => { crab.gearF = null; W.particles.add({ type: 'ring', x: crab.x, y: crab.y - 10, r0: 4, r1: 16, life: 10, color: '#c8f0ff' }); sfx('pop', 2); crab.solid = false; killActor(crab, 'spin', 1); }),
      waitFor(j), on(j, seq(wait(10), routine(2, 40), pose('throw', 10), call((a) => { a.gearF = drawB; a.phys = false; a.on = null; sfx('bubble', 2); }), glide((a) => a.x + 30, -50, 160, 3), remove())),
      waitFor(j), wait(10),
    );
  });

  // 23. BARON VOLLEY: the Baron lobs bouncing fireballs; Jamie hops them, then freezes his snout with a Frost Mint
  vig('Baron volley', 'Baron Blaze stomps in and lobs a volley of bouncing fireballs; Jamie hops over every one, then lobs an ice shard into his open jaws. The Baron sneezes smoke and storms off.', { bg: 'lava', ground: 'lava', amb: 'embers' }, () => {
    const GY = S.GY;
    const b = S.foe('baron_walk', S.vw + 50, undefined, { stompable: false, w: 50, h: 70, rate: 6, flip: true, heavy: 2 });
    const j = S.jamie(-20, { variant: 'frost' });
    const fb = [];
    const shoot = call((a) => {
      const x = a.x - 34, y = a.y - 46;
      const f = S.prop('fireball0', x, y, { phys: true, lands: true, logo: false, plat: false, vx: -2.1, vy: -2.2, gm: 0.7, cull: true, frames: ['fireball0', 'fireball1'], frame: '', rate: 4, anim: 2, h: 8, w: 8 });
      if (f) { f.onLand = (o) => { o.vy = -3.8; o.on = null; W.particles.burst(o.x, o.y, 3, { type: 'ember', color: ['#ffe070', '#ff8a20'], speed: 1.2, angle: -Math.PI / 2, spread: 1.5, life: 16 }); }; f.trail = 'fire'; fb.push(f); }
      J.fx.poof(W, x, y, 0.5, ['#ff8a20', '#ffe070']); sfx('fire', 4);
    });
    const dodge = { s() {}, u(a) { for (let i = 0; i < fb.length; i++) { const f = fb[i]; if (f.active && f.x > a.x && f.x - a.x < 30 && f.x - a.x > 18 && a.on) { a.vy = -5.6; a.on = null; a.sq = -4; } } return false; } };
    let dj = null;
    const fbLeft = () => { for (let i = 0; i < fb.length; i++) if (fb[i].active && fb[i].x > j.x - 10) return true; return false; };
    S.run(
      on(j, seq(run(S.vw * 0.22), face(1))),
      on(b, seq(walk(S.vw * 0.78, 1), set({ anim: 0 }), anim(framesOf('baron_roar'), 7, 2), call(() => { cam.addTrauma(0.2); }),
        rep(4, seq(anim(['baron_aim1', 'baron_aim2', 'baron_aim3'], 5), set({ frame: 'baron_breath1' }), shoot, wait(6), set({ frame: 'baron_breath2' }), wait(24))), set({ frame: 'baron_inhale1' }))),
      wait(70), call(() => { dj = S.task(dodge); }),
      until(() => !b.cmd && !fbLeft()), wait(20), call(() => despawn(dj)),
      on(j, seq(pose('throw', 8), call((a) => { const s = S.prop('iceshard', a.x + 10, a.y - 18, { phys: true, lands: false, logo: false, plat: false, vx: 3.4, vy: -3.6, gm: 0.6 }); if (s) s.run(until(() => s.x >= b.x - 30), call(() => { W.sparkle(s.x, s.y, 8, ['#ffffff', '#8ee0ff']); despawn(s); })); sfx('ice', 2); }))),
      until(() => !anyFrame('iceshard')),
      on(b, seq(set({ sil: '#c8f0ff', frame: 'baron_hurt1' }), wait(6), set({ sil: '' }), anim(['baron_hurt1', 'baron_hurt2'], 6, 3), call((a) => { J.fx.poof(W, a.x - 30, a.y - 50, 1.2, ['#dddddd', '#aaaaaa']); sfx('boom', 2); cam.addTrauma(0.2); }), anim(['baron_stagger1', 'baron_stagger2'], 8, 2),
        set({ frame: '', anim: 1, flip: false, frames: framesOf('baron_walk'), rate: 4 }), walk(S.vw + 60, 1.8), remove())),
      on(j, seq(wait(40), pose('win', 40), thumbs(40), exit(1))), waitFor(b), waitFor(j), wait(10),
    );
  });

  // 24. KING CHASE & REVERSE: the King chases Jamie across; then Jamie comes back huge and chases the King
  vig('Chase and reverse', 'King Grumble charges after Jamie across the screen; a moment later they come back the other way, Jamie giant-sized on a Mega Muffin and the King running for his life.', { bg: 'meadow', ground: 'meadow', sv: 0.5 }, () => {
    const GY = S.GY;
    const j = S.jamie(-20);
    const k = S.foe('king_charge', -150, undefined, { frames: KCHARGE, stompable: false, w: 70, h: 44, rate: 4, flip: false });
    S.run(
      on(j, seq(walk(S.vw * 0.4, 1), face(-1), emote('ts_bang', 40), pose('hurt', 16), face(1), call((a) => { a.vx = 2.6; }), run(S.vw + 40, 2.6), remove())),
      wait(50), on(k, seq(run(S.vw + 140, 2.5), wait(60), call((a) => { a.flip = true; a.x = S.vw + 60; a.emote('ts_bang', 60); }), emit('back'), run(-160, 2.7), remove())),
      waitSig('back'), wait(36), call(() => {
        const big = S.jamie(S.vw + 60, { scale: 2, flip: true, heavy: 3, h: 56, w: 24, variant: 'rainbow0' });
        big.upd = (a) => { a.variant = 'rainbow' + ((W.t >> 2) % 6); if (a.on && Math.abs(a.vx) > 0.1 && Math.floor(a.dist / 15) !== a.k0) { a.k0 = Math.floor(a.dist / 15); cam.addTrauma(0.12); } };
        big.run(run(-140, 2.6), remove());
      }),
      waitFor(k), wait(30),
    );
  });

  // 25. THORNELIA: vines burst up in a wave; Jamie runs along their tops; the queen of thorns gets a flower and blushes
  vig('Thornelia\'s vines', 'Queen Thornelia\'s vines burst up from the ground in a rolling wave; Jamie hops from vine top to vine top, then offers the queen a flower. She blushes and sinks back into the earth.', { bg: 'canopy', ground: 'forest', amb: 'petals' }, () => {
    const GY = S.GY, N = 5;
    const drawVine = (ctx, a, X, Y) => {
      const h = Math.round(a.h); if (h <= 2) return;
      ctx.save(); ctx.beginPath(); ctx.rect(X - 12, Y - h - 20, 24, h + 20); ctx.clip();
      for (let y = Y; y > Y - h + 14; y -= 14) spr(ctx, 'th_vine', X + Math.round(Math.sin((y + W.t) * 0.05)), y);
      spr(ctx, 'th_vinetip', X, Y - h + 18);
      ctx.restore();
    };
    const vines = [];
    for (let i = 0; i < N; i++) vines.push(S.fn(drawVine, { x: Math.round(S.vw * (0.16 + i * 0.12)), y: GY, h: 0, w: 14, solid: true, layer: 1, k1: 30 + i * 10 }));
    const queen = S.prop('th_head', Math.round(S.vw * 0.84), GY + 30, { layer: 1, h: 40, gearB: (ctx) => { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, S.vw, GY - 2); ctx.clip(); }, gearF: (ctx) => ctx.restore() });
    const mound = S.prop('th_mound1', queen.x, GY, { layer: 1 });
    const j = S.jamie(-20);
    const grow = { s() {}, u() { let all = true; for (let i = 0; i < vines.length; i++) { const v = vines[i]; if (v.k1 > 0) { v.k1--; all = false; continue; } if (v.h < v.k2) { v.h = Math.min(v.k2, v.h + 2); if (v.h === 2) J.fx.dustLand(W, v.x, GY, 14); all = false; } } return all; } };
    vines.forEach((v, i) => { v.k2 = 30 + (i % 2) * 18 + i * 4; });
    S.run(
      on(queen, seq(glide(queen.x, GY - 6, 50, 2), call(() => { sfx('roar', 2); cam.addTrauma(0.2); }))), on(j, run(S.vw * 0.08)), wait(50), grow,
      on(j, seq(...vines.map((v) => jump(() => v.x, v, 14)), wait(10), jump(S.vw * 0.72, 'floor', 14), face(1), wait(10),
        call((a) => { a.pose = 'hold'; a.str = 'th_bud1'; a.gearF = GEAR.held; }), wait(30))),
      waitFor(j), call(() => { queen.frame = 'th_head_blink'; queen.emote('ts_heart', 80); W.sparkle(queen.x, queen.y - 30, 8, ['#ff9ad8', '#ffffff']); sfx('sparkle', 2); }),
      on(j, seq(wait(20), call((a) => { a.pose = ''; a.gearF = null; }), pose('win', 30))), wait(60),
      call(() => { for (const v of vines) v.k3 = 1; }), { s() {}, u() { let all = true; for (let i = 0; i < vines.length; i++) { const v = vines[i]; v.h = Math.max(0, v.h - 1.5); if (v.h > 0) all = false; } return all; } },
      on(queen, seq(glide(queen.x, GY + 40, 50, 3), remove())), wait(30), call(() => { J.fx.poof(W, mound.x, GY, 0.8); despawn(mound); }),
      on(j, seq(thumbs(30), exit(1))), waitFor(j), wait(10),
    );
  });

  // 26. PHANTASMO CONDUCTS: the ghostly maestro rises behind the logo and conducts; notes float out as stepping stones
  vig('Phantasmo conducts', 'Maestro Phantasmo rises behind the logo and conducts the title tune; music notes drift out of his baton and Jamie hops from note to note, then bows with him.', { bg: 'opera', ground: 'opera', tint: 'gloom', calm: false }, () => {
    const GY = S.GY;
    const ph = S.fn((ctx, a, X, Y) => {
      const lean = Math.round(Math.sin(W.t * 0.1) * 2), al = a.alpha;
      spr(ctx, a.k1 ? 'ph_bow' : 'ph_body1', X, Y, false, al * 0.92);
      spr(ctx, 'ph_head', X + lean, Y - 13 + (a.k1 ? 6 : 0), false, al * 0.92);
      if (!a.k1) {
        const bt = W.t * 0.16, hx = X + 26 + Math.round(Math.cos(bt) * 5), hy = Y - 2 + Math.round(Math.sin(bt * 2) * 4);
        spr(ctx, 'ph_hand', hx, hy, false, al); spr(ctx, 'ph_hand', X - 26 - Math.round(Math.cos(bt) * 3), Y + 2 + Math.round(Math.sin(bt) * 3), true, al);
        ctx.fillStyle = '#fff6d8'; for (let i = 0; i < 9; i++) ctx.fillRect(hx + Math.round(Math.cos(bt - 0.8) * i), hy - Math.round(Math.sin(bt + 1.2) * i * 0.8) - 4, 1, 1);
      }
    }, { x: Math.round(S.vw * 0.72), y: Math.round(S.vh * 0.62), layer: 0, alpha: 0 });
    const j = S.jamie(-20);
    const notes = [];
    const emitNote = (k) => call(() => {
      const n = S.prop(k & 1 ? 'ph_note2' : 'ph_note1', ph.x + 26, ph.y - 10, { phys: false, solid: true, w: 14, h: 9, layer: 2, alpha: 0, fadeV: 0.1, k0: k });
      if (n) { n.run(glide(Math.round(S.vw * (0.62 - k * 0.12)), GY - 26 - (k % 2) * 22 - k * 4, 70, 2), wait(150), fadeTo(0, 20), remove()); notes.push(n); }
      sfx('bell', 6);
    });
    S.run(
      on(ph, fadeTo(1, 50)), on(j, run(S.vw * 0.08)), wait(40),
      emitNote(0), wait(24), emitNote(1), wait(24), emitNote(2), wait(24), emitNote(3), wait(40),
      on(j, seq(...[3, 2, 1, 0].map((k) => jump(() => notes[k].x, () => notes[k], 12)), wait(16), dance(1), jump(S.vw * 0.66, 'floor', 12), face(-1))),
      waitFor(j), call(() => { ph.k1 = 1; }), on(j, pose('win', 40)), wait(50), call(() => { ph.k1 = 0; }),
      on(ph, seq(fadeTo(0, 40), remove())), on(j, seq(face(1), exit(1))), waitFor(j), wait(10),
    );
  });

  // 27. JANGLES JUGGLES: the jester juggles three foes; Jamie stomps one out of the air and the act collapses
  vig('Jangles juggles', 'Jangles the jester juggles three foes in a fountain; Jamie leaps in and stomps one out of the air, the act collapses on Jangles\'s head and he wobbles off dizzy.', { bg: 'bigtop', ground: 'bigtop' }, () => {
    const GY = S.GY;
    const jg = S.fn((ctx, a, X, Y) => {
      const d = a.flip ? -1 : 1, hipY = Y - 14, bob = Math.round(Math.sin(W.t * 0.2));
      const lx = X - 5, rx = X + 5, h0x = X - 16, h0y = hipY - 14 + Math.round(Math.sin(W.t * 0.3) * 3), h1x = X + 16, h1y = hipY - 14 + Math.round(Math.cos(W.t * 0.3) * 3);
      ctx.fillStyle = '#9a62ec'; ctx.fillRect(lx, hipY, 2, 12); ctx.fillStyle = '#ffd23e'; ctx.fillRect(rx - 1, hipY, 2, 12);
      spr(ctx, 'jg_shoe', lx, Y - 1, true); spr(ctx, 'jg_shoe', rx, Y - 1, false);
      ctx.fillStyle = '#ffd23e'; for (let i = 0; i < 8; i++) ctx.fillRect(Math.round(X - 9 + (h0x - X + 9) * i / 8), Math.round(hipY - 16 + (h0y - hipY + 16) * i / 8), 2, 2);
      ctx.fillStyle = '#9a62ec'; for (let i = 0; i < 8; i++) ctx.fillRect(Math.round(X + 9 + (h1x - X - 9) * i / 8), Math.round(hipY - 16 + (h1y - hipY + 16) * i / 8), 2, 2);
      spr(ctx, 'jg_torso', X, hipY + bob, a.flip);
      spr(ctx, 'jg_head_' + (a.str || 'idle'), X, hipY - 20 + bob, a.flip);
      spr(ctx, 'jg_glove', h0x, h0y); spr(ctx, 'jg_glove', h1x, h1y);
      if (a.emo) drawEmote(ctx, a, X, hipY - 52);
    }, { x: Math.round(S.vw * 0.66), y: GY, h: 50, w: 30, str: 'grin' });
    // three foes in a juggling fountain over his head (positions driven by the clock, phase per ball)
    const FO = ['e_tot', 'e_acorn', 'ec_chomp'];
    const balls = FO.map((f, i) => S.foe(f, jg.x, GY - 60, { phys: false, rate: 6, anim: 2, k0: i * 30, stompable: true }));
    const jug = { s() {}, u() { for (let i = 0; i < balls.length; i++) { const b = balls[i]; if (!b.active || b.dying || b.k3) continue; const u = ((W.t * 1.1 + b.k0) % 90) / 90, side = u < 0.5 ? -1 : 1, v = u < 0.5 ? u * 2 : (u - 0.5) * 2; b.x = jg.x + side * (16 - 32 * v); b.y = GY - 30 - Math.sin(v * Math.PI) * 58; b.rot = (W.t * 12) % 360; } return false; } };
    const j = S.jamie(-20);
    const settled = () => { for (let i = 0; i < balls.length; i++) { const b = balls[i]; if (b.active && !b.dying && !b.on) return false; } return true; };
    let juggler = null;
    S.run(
      call(() => { juggler = S.task(jug); }), on(j, run(S.vw * 0.3)), wait(30), on(j, seq(face(1), emote('ts_q', 50))), wait(80),
      // keep trying (a miss just lands him back on the floor); jumps pass through the logo letters
      on(j, forever(seq(until(() => balls[1].active && !balls[1].dying && balls[1].y < GY - 70 && balls[1].x > jg.x - 4), stomp(balls[1], 20, THRU), until((a) => !!a.on), set({ logo: true })))),
      until(() => !balls[1].active || balls[1].dying),
      call(() => { despawn(juggler); jg.str = 'shock'; for (const b of balls) if (b.active && !b.dying) { b.k3 = 1; b.rot = 0; b.phys = true; b.on = null; b.vx = 0; } }),
      until(settled), call(() => { jg.str = 'dizzy'; jg.emote('ts_star', 90); cam.addTrauma(0.15); sfx('bump', 2); for (const b of balls) if (b.active && !b.dying) killActor(b, 'spin', b.x < jg.x ? -1 : 1); }),
      wait(40), on(j, seq(fall(), pose('win', 30))), on(jg, seq(call((a) => { a.vx = 0; }), { s() {}, u(a) { a.x += 0.9; a.flip = ((W.t >> 4) & 1) === 1; return a.x > S.vw + 40; } }, remove())),
      waitFor(jg), on(j, seq(thumbs(40), exit(1))), waitFor(j), wait(10),
    );
  });

  // ---------- sea & sky helpers ----------
  const KR = ['#5a1a2a', '#c8505a', '#f08a7a', '#ffd0b8'];
  // a tentacle rising from the water at (X, Y): a.h is how far it reaches, k1 its sway phase
  const drawTentacle = (ctx, a, X, Y) => {
    if (a.h < 2) return;
    const n = Math.max(2, Math.round(a.h / 4));
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      const u = i / n, r = Math.max(2, Math.round(7 - u * 5)), sx = Math.round(Math.sin(W.t * 0.06 + a.k1 + u * 2.4) * 10 * u + (a.flip ? -1 : 1) * u * u * 8);
      ctx.fillStyle = pass ? (i & 1 ? KR[1] : KR[2]) : KR[0];
      J.pxDisc(ctx, X + sx, Y - i * 4, r + (pass ? 0 : 1));
      if (pass && r > 3 && (i % 3) === 1) { ctx.fillStyle = KR[3]; ctx.fillRect(X + sx + (a.flip ? -r + 1 : r - 2), Y - i * 4, 1, 1); }
    }
  };
  // a boat: hull + sail, bobbing with the swell (a solid platform for whoever stands in it)
  const drawBoat = (ctx, a, X, Y) => { spr(ctx, 'ts_sail', X - 4, Y - 6, a.flip); spr(ctx, 'ts_hull', X, Y + 2, a.flip); };
  const bobUpd = (base) => (a) => { a.y = base + Math.round(Math.sin(W.t * 0.05 + a.x * 0.02) * 2); };

  // 28. ZORB'S SAUCER: beams up a Toadstool Tot, comes down for Jamie, gets stomped on the dome and flees
  vig('Saucer abduction', 'Zorb\'s saucer hovers in and beams a Toadstool Tot up into the sky; when it swoops low for Jamie he bounces on the dome, and the saucer wobbles off, dropping the Tot.', { bg: 'moon', ground: 'moon', tint: '', amb: 'stars' }, () => {
    const GY = S.GY;
    const beam = { on: 0, x: 0, y: 0, w: 0 };
    const sc = S.fn((ctx, a, X, Y) => { spr(ctx, 'zorb_dome', X, Y + 6); spr(ctx, 'zorb_saucer', X, Y + Math.round(Math.sin(W.t * 0.08) * 1)); if ((W.t >> 3) & 1) { ctx.fillStyle = '#9be466'; ctx.fillRect(X - 40, Y + 14, 2, 2); ctx.fillRect(X + 38, Y + 14, 2, 2); } }, { x: -70, y: 6, w: 44, h: 28, layer: 0, solid: false });
    const tot = S.foe('e_tot', Math.round(S.vw * 0.42), undefined, { rate: 10, autoL: 1 });
    const j = S.jamie(-20);
    S.under = (ctx) => {
      if (!beam.on) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.18 + 0.06 * Math.sin(W.t * 0.3);
      ctx.fillStyle = '#9be466'; ctx.beginPath(); ctx.moveTo(sc.x - 8, sc.y + 26); ctx.lineTo(sc.x + 8, sc.y + 26); ctx.lineTo(beam.x + beam.w, GY); ctx.lineTo(beam.x - beam.w, GY); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    S.run(
      on(tot, walk(S.vw * 0.5, 0.4)), on(j, seq(run(S.vw * 0.12), face(1))),
      on(sc, glide(Math.round(S.vw * 0.5), 8, 90, 1)), waitFor(sc), call(() => { beam.on = 1; beam.x = tot.x; beam.w = 14; sfx('magic', 2); tot.cmd = null; tot.vx = 0; tot.phys = false; tot.anim = 2; tot.rate = 3; }),
      on(j, emote('ts_bang', 40)),
      on(tot, seq(glide(() => sc.x, 30, 90, 3), call((a) => { a.hide = true; }))), waitFor(tot), call(() => { beam.on = 0; sfx('pop', 2); }),
      on(sc, seq(glide(() => j.x + 50, GY - 62, 60, 1), set({ layer: 2, solid: true }))), waitFor(sc), call(() => { beam.on = 1; beam.x = j.x; beam.w = 10; }),
      on(j, seq(pose('hurt', 20), call((a) => { a.phys = false; }), glide((a) => a.x, (a) => a.y - 10, 20, 1), call((a) => { a.phys = true; a.on = null; a.vy = -1; beam.on = 0; }), fall(), wait(4), jump(() => sc.x, sc, 16))),
      waitFor(j), call(() => { j.on = null; j.vy = -STOMPV; W.popScore(sc.x, sc.y - 8, 1000); W.particles.add({ type: 'pow', x: sc.x, y: sc.y - 2, size: 3, color: '#ffe27a' }); sfx('stomp', 2); cam.addTrauma(0.2); sc.solid = false; }),
      on(j, seq(fall(), pose('win', 30))),
      on(sc, seq(rep(3, seq(call((a) => J.fx.poof(W, a.x - 30, a.y + 20, 0.6, ['#888888', '#cccccc'])), glide((a) => a.x + 10, (a) => a.y - 8, 8, 1), glide((a) => a.x - 10, (a) => a.y + 6, 8, 1))),
        call(() => { tot.hide = false; tot.x = sc.x; tot.y = sc.y + 30; tot.phys = true; tot.anim = 1; tot.emote('ts_q', 50); }), glide(S.vw + 90, -40, 70, 3), remove())),
      waitFor(sc), until(() => !tot.active || tot.on), on(tot, seq(wait(30), face(1), walk(S.vw + 30, 0.8), remove())), on(j, seq(wait(20), thumbs(40), exit(1))), waitFor(j), wait(10),
    );
  });

  // 29. KRAKENBEARD: Jamie's little boat; tentacles rise around it, he hops tip to tip; an inky retreat
  vig('Krakenbeard', 'Jamie sails his little boat over a calm sea until Krakenbeard\'s tentacles rise around it; he hops from tip to tip bopping each one, and the old pirate sinks away in a cloud of ink.', { bg: 'wreck', ground: '', water: 'sea', sv: 0.4 }, () => {
    const GY = S.GY, WY = GY + 4;
    const boat = S.fn(drawBoat, { x: -40, y: WY, solid: true, w: 30, h: 6, layer: 2 });
    boat.upd = bobUpd(WY);
    const j = S.jamie(-40, { y: WY - 6, on: boat });
    const tents = [];
    for (let i = 0; i < 3; i++) { const t = S.fn(drawTentacle, { x: Math.round(S.vw * (0.3 + i * 0.2)), y: WY + 6, h: 0, w: 10, solid: false, layer: 2, k1: i * 2, flip: i === 2 }); tents.push(t); }
    const head = S.fn((ctx, a, X, Y) => { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, S.vw, WY + 2); ctx.clip(); spr(ctx, 'krak_head', X, Y); spr(ctx, 'krak_hat', X - 2, Y - 74); ctx.restore(); }, { x: Math.round(S.vw * 0.8), y: WY + 100, layer: 1 });
    const rise = (t, h) => ({ s() {}, u() { t.h = Math.min(h, t.h + 2); if (t.h === 2) J.fx.splash(W, t.x, WY, 'water', 1); return t.h >= h; } });
    const tipY = (t) => () => t.y - t.h + 2;
    const sink = (t) => ({ s() {}, u() { t.h = Math.max(0, t.h - 3); return t.h <= 0; } });
    S.run(
      on(boat, glide(Math.round(S.vw * 0.18), WY, 120, 2)), wait(130), call(() => { cam.addTrauma(0.3); sfx('roar', 2); }),
      par(rise(tents[0], 60), seq(wait(14), rise(tents[1], 80)), seq(wait(28), rise(tents[2], 64))), on(j, emote('ts_bang', 40)), wait(20),
      on(head, glide(head.x, WY + 40, 60, 2)), wait(20),
      on(j, seq(...tents.map((t) => seq(jump(() => t.x, tipY(t), 14), call(() => { t.solid = false; W.popScore(t.x, t.y - t.h - 6, 200); W.particles.add({ type: 'pow', x: t.x, y: t.y - t.h, size: 3, color: '#ffe27a' }); sfx('stomp', 3); W.hitstop(3); }), call((a) => { a.on = null; a.vy = -STOMPV; }), call(() => { S.task(sink(t)); }))),
        jump(() => boat.x, boat, 16))),
      waitFor(j), call(() => { J.fx.poof(W, head.x, WY - 10, 2, ['#1a1030', '#3a2a5a', '#5a4a7a']); sfx('splash', 2); }),
      on(head, seq(glide(head.x, WY + 110, 50, 3), remove())), wait(30),
      on(j, seq(thumbs(40))), on(boat, glide(S.vw + 60, WY, 220, 3)), waitFor(boat), wait(10),
    );
    for (let i = 0; i < tents.length; i++) { tents[i].solid = true; tents[i].h = 0; }
    // a tentacle is a platform only at its tip
    for (let i = 0; i < tents.length; i++) tents[i].upd = (a) => { a.solid = a.h > 20; };
  });

  // 30. VELSCOUR IN THE STORM: lightning flashes reveal a huge silhouette looming behind the logo
  vig('Storm silhouette', 'A storm rolls in; in each flash of lightning a huge horned silhouette looms behind the logo. Jamie, lantern in hand, gulps, backs away and runs for it.', { bg: 'storm', ground: 'ruins', tint: 'storm', amb: 'rain' }, () => {
    const GY = S.GY;
    let lit = 0, eyes = 0;
    const VX = S.vw - 34, VY = GY - 6;
    S.under = (ctx) => {
      if (lit <= 0) return;
      const k = Math.min(1, lit / 6);
      ctx.globalAlpha = k * 0.45 * J.flashK(); ctx.fillStyle = '#e8e8ff'; ctx.fillRect(0, 0, S.vw, S.vh);
      SO.flip = true; SO.alpha = Math.min(1, k * 1.2); SO.sx = 1; SO.sy = 1; SO.rot = 0; SO.sil = '#120a20'; SO.scale = 2; SO.variant = undefined;
      A.draw(ctx, 'vel_body', VX, VY, SO); A.draw(ctx, 'vel_head_smirk', VX - 4, VY - 86, SO);
      ctx.globalAlpha = 1;
      if (eyes) { ctx.fillStyle = '#ff4a5a'; ctx.fillRect(VX - 14, VY - 122, 3, 2); ctx.fillRect(VX + 2, VY - 122, 3, 2); }
    };
    const j = S.jamie(-20, { gearF: GEAR.lantern });
    const strike = (x, big) => call(() => { lit = big ? 16 : 9; J.fx.lightning(W, x + S.r(-20, 20), 0, x, GY - 60, { life: 8, forks: 2, quiet: true }); W.flash('#ffffff', 6, big ? 0.14 : 0.08); if (big) { cam.addTrauma(0.25); sfx('thunder', 2); } });
    const fade = { s() {}, u() { if (lit > 0) lit--; return false; } };
    S.run(
      call(() => { S.task(fade); }), on(j, seq(walk(S.vw * 0.32, 0.9), face(1))), wait(90), strike(S.vw * 0.8, false), wait(80),
      strike(S.vw * 0.3, true), on(j, seq(emote('ts_bang', 40), pose('hurt', 20))), wait(70), call(() => { eyes = 1; }), strike(S.vw * 0.62, true), on(j, seq(emote('ts_drop', 50), set({ flip: true }), walk(S.vw * 0.26, 0.5))), wait(60),
      strike(S.vw * 0.45, true), on(j, seq(pose('hurt', 10), exit(-1, 3))), waitFor(j), wait(40),
    );
  });

  // 31. SAILING (calm): the map boat sails by with dolphins leaping alongside
  vig('Sailing', 'A calm sea: Jamie sails across in his little boat while dolphins leap alongside and a gull hitches a ride on the mast.', { calm: true, bg: 'beach', ground: '', water: 'lagoon', sv: 0.3 }, () => {
    const GY = S.GY, WY = GY + 4;
    const boat = S.fn(drawBoat, { x: -40, y: WY, solid: true, w: 30, h: 6 });
    boat.upd = bobUpd(WY);
    const j = S.jamie(-40, { y: WY - 6, on: boat });
    const leap = (d, x0) => seq(set({ hide: false, x: x0, y: WY + 6 }), call((a) => { a.phys = true; a.lands = false; a.logo = false; a.plat = false; a.on = null; a.vy = -4.2; a.vx = 1.6; a.gm = 0.55; J.fx.splash(W, a.x, WY, 'water', 0.6); }),
      until((a) => a.vy > 0 && a.y > WY + 4), call((a) => { J.fx.splash(W, a.x, WY, 'water', 0.6); a.hide = true; a.phys = false; a.vx = 0; a.vy = 0; }));
    const dol = [0, 1].map((i) => S.prop('ts_dolphin', -40, WY + 20, { hide: true, layer: 2, w: 18, h: 8 }));
    dol[0].upd = dol[1].upd = (a) => { if (a.phys) a.frame = a.vy < -1 ? 'ts_dolphin' : 'ts_dolphin'; a.rot = 0; };
    const gull = S.foe('e_gull', S.vw + 30, 40, { phys: false, flip: true, rate: 6, anim: 2, stompable: false, autoL: 1 });
    S.run(
      on(boat, glide(S.vw + 60, WY, 720, 0)),
      on(dol[0], seq(wait(100), leap(0, S.vw * 0.2), wait(70), leap(0, S.vw * 0.42), wait(90), leap(0, S.vw * 0.68))),
      on(dol[1], seq(wait(130), leap(1, S.vw * 0.24), wait(70), leap(1, S.vw * 0.46), wait(90), leap(1, S.vw * 0.72))),
      wait(200), on(gull, seq(glide(() => boat.x - 6, () => boat.y - 44, 120, 1), ride(boat, -6, -44), set({ anim: 0, frame: 'e_gull1' }))),
      wait(120), on(j, seq(face(-1), emote('ts_heart', 50))), waitFor(boat), call(() => { despawn(gull); }), wait(10),
    );
  });

  // 32. BANNER PLANE (calm): a biplane tows a banner across the sky
  vig('Banner plane', 'Jamie flies his biplane low across the sky towing a banner that reads WELCOME TO JUMP WORLD!', { calm: true, bg: 'sky', ground: 'sky', sv: 0.5 }, () => {
    const GY = S.GY, TXT = 'WELCOME TO JUMP WORLD!', tw = J.font.width(TXT) + 12;
    const plane = S.prop('sh_plane00', -60, Math.round((S.vh * 0.62 + 10 + S.GY) / 2), { frames: ['sh_plane00', 'sh_plane01', 'sh_plane02'].filter(has), frame: '', rate: 3, anim: 2, h: 20 });
    const ban = S.fn((ctx, a, X, Y) => {
      const px = Math.round(plane.x) - 22, py = Math.round(plane.y) - 2, bx = px - 26 - tw;
      ctx.fillStyle = '#2a1631'; for (let x = bx + tw; x < px; x += 2) ctx.fillRect(x, py + Math.round((x - bx - tw) * 0.05), 1, 1);
      for (let x = 0; x < tw; x += 4) { const wy = Math.round(Math.sin((W.t * 0.2) - x * 0.15) * 1.5); ctx.fillStyle = '#2a1631'; ctx.fillRect(bx + x, py - 6 + wy, 4, 13); ctx.fillStyle = (x >> 2) & 1 ? '#fff6d8' : '#ffe8c0'; ctx.fillRect(bx + x, py - 5 + wy, 4, 11); }
      ui.text(ctx, TXT, bx + 6, py - 3, { color: '#c02a3a', outline: null });
    }, { x: 0, y: 0, layer: 2 });
    void GY;
    S.run(
      on(plane, seq(glide(S.vw * 0.5 + tw / 2, () => plane.y - 6, 260, 0), glide(S.vw + 60 + tw + 30, () => plane.y + 2, 260, 0), remove())),
      waitFor(plane), call(() => despawn(ban)), wait(20),
    );
  });

  // 33. CONGA LINE (calm): a parade of foes dances across; Jamie joins the end of the line
  vig('Conga line', 'A conga line of foes shimmies across, each hopping on the beat; Jamie tags onto the end and dances along with them.', { calm: true, bg: 'carnival', ground: 'carnival', amb: 'confetti' }, () => {
    const KINDS = ['ed_trooper', 'e_tot', 'ec_chomp', 'e_penguin', 'e_acorn', 'ed_gummini', 'e_crab'];
    const line = KINDS.map((k, i) => S.foe(k, -24 - i * 24, undefined, { stompable: false, rate: 8, flip: false, k0: i }));
    void line;
    const last = line[line.length - 1];
    const j = S.jamie(Math.round(S.vw * 0.2));
    const beat = { s() {}, u() { const b = (W.t % 24) === 0; for (let i = 0; i < line.length; i++) { const f = line[i]; if (!f.active) continue; f.vx = 0.9; if (f.x > S.vw + 30) { despawn(f); continue; } if (b && f.on && (i & 1) === ((W.t / 24) & 1)) { f.vy = -2.2; f.on = null; } } return false; } };
    const conga = { s() {}, u(a) { a.vx = 0.9; a.flip = false; a.pose = a.on ? DP[(W.t / 12) & 3] : ''; return a.x > S.vw + 20; } };
    S.run(
      call(() => { S.task(beat); }),
      on(j, seq(face(-1), until(() => line[0].x > j.x - 50), emote('ts_note', 60), until(() => last.x > j.x + 4), face(1), wait(10), hop(6), conga, remove())),
      waitFor(j), wait(10),
    );
  });

  // 34. FISHING OFF THE LOGO (calm): reels in an old boot, then a fish that a gull snatches
  vig('Gone fishing', 'Jamie sits on the edge of the logo with a fishing rod; he reels in an old boot, then a fish, which a passing gull snatches from the hook.', { logo: true, calm: true, bg: 'falls', ground: '', water: 'lagoon', tint: 'dusk' }, () => {
    const R = S.st.RR, GY = S.GY, WY = GY + 4;
    const edge = R.x1 - 4;
    const line = { x: 0, y: 0, on: true, item: '' };
    const j = S.jamie(edge, { y: LP().y + R.rel, on: 'logo', pose: 'hold', flip: false });
    const rod = S.fn((ctx, a, X, Y) => {
      const lay = j.lay || J.jamiePose('hold'), hx = Math.round(j.x) + lay.hand.x, hy = Math.round(surf(j.x) ?? j.y) + lay.hand.y;
      const tx = hx + 12, ty = hy - 10;
      ctx.fillStyle = '#6a4a2a'; for (let i = 0; i <= 12; i++) ctx.fillRect(hx + i, hy - Math.round(i * 10 / 12), 1, 1);
      if (!line.on) return;
      ctx.fillStyle = '#e8dcc8'; const n = Math.max(1, Math.abs(line.y - ty) | 0); for (let i = 0; i < n; i += 2) ctx.fillRect(Math.round(tx + (line.x - tx) * i / n), Math.round(ty + (line.y - ty) * i / n), 1, 1);
      if (line.item) spr(ctx, line.item, Math.round(line.x), Math.round(line.y) + 4); else spr(ctx, 'ts_bobber', Math.round(line.x), Math.round(line.y) + 2 + (line.y >= WY - 1 ? Math.round(Math.sin(W.t * 0.1)) : 0));
    }, { x: 0, y: 0, layer: 2 });
    const cast = { k: 0, s() { this.k = 0; }, u() { this.k++; const lay = J.jamiePose('hold'); line.x = j.x + lay.hand.x + 12 + Math.min(this.k, 20) * 0.6; line.y = Math.min(WY, (surf(j.x) ?? j.y) - 10 + this.k * 3); if (line.y >= WY) { J.fx.splash(W, line.x, WY, 'water', 0.4); return true; } return false; } };
    const reel = (item) => ({ k: 0, s() { this.k = 0; line.item = item; J.fx.splash(W, line.x, WY, 'water', 0.8); sfx('splash', 4); }, u() { this.k++; line.y -= 2.4; return line.y <= (surf(j.x) ?? j.y) - 4; } });
    const gull = S.foe('e_gull', -30, 50, { phys: false, flip: false, rate: 6, anim: 2, stompable: false });
    S.run(
      wait(30), cast, wait(120), on(j, emote('ts_bang', 30)), reel('mg_boot'), on(j, emote('ts_drop', 40)), wait(40), call(() => { line.item = ''; const b = S.prop('mg_boot', line.x, line.y + 4, { phys: true, lands: false, logo: false, plat: false, vx: 1, vy: -2, cull: true }); void b; }),
      wait(20), cast, wait(150), on(j, emote('ts_bang', 30)), reel('mg_fish'), on(j, seq(emote('ts_heart', 40), set({ pose: 'win' }))),
      on(gull, glide(() => line.x, () => line.y - 4, 70, 1)), waitFor(gull), call(() => { line.item = ''; gull.gearF = (ctx, a, X, Y) => spr(ctx, 'mg_fish', X + 2, Y + 4); sfx('swish', 2); }),
      on(gull, seq(glide(S.vw + 40, 10, 80, 3), remove())), on(j, seq(set({ pose: '' }), emote('ts_anger', 60), pose('sad', 40), set({ pose: 'hold' }))), wait(90), cast, wait(60),
    );
  });

  // 35. SNOWMAN (calm): rolls three snowballs, stacks them, adds a carrot, a hat and twig arms
  vig('Snowman', 'In the falling snow Jamie rolls three snowballs, stacks them up, adds twig arms, a carrot nose and a top hat, and admires his snowman.', { calm: true, bg: 'snow', ground: 'snow', amb: 'snow' }, () => {
    const GY = S.GY, sx = Math.round(S.vw * 0.55);
    const parts = { b: 0, m: 0, t: 0, arms: 0, nose: 0, hat: 0, roll: 0, rx: 0, rs: 'ts_snow4', carry: '' };
    S.fn((ctx, a, X) => {
      if (parts.b) spr(ctx, 'ts_snow8', sx, GY + 1);
      if (parts.m) spr(ctx, 'ts_snow6', sx, GY - 16);
      if (parts.arms) { spr(ctx, 'ts_twig', sx - 10, GY - 20, true); spr(ctx, 'ts_twig', sx + 10, GY - 20); }
      if (parts.t) { spr(ctx, 'ts_snow4', sx, GY - 28); ctx.fillStyle = '#2a1631'; ctx.fillRect(sx - 3, GY - 35, 1, 1); ctx.fillRect(sx + 1, GY - 35, 1, 1); }
      if (parts.nose) spr(ctx, 'ts_carrot', sx + 4, GY - 31);
      if (parts.hat) spr(ctx, 'ts_tophat', sx, GY - 37);
      if (parts.roll) spr(ctx, parts.rs, Math.round(parts.rx), GY + 1);
    }, { x: sx, y: GY, layer: 1 });
    S.fn(() => {}, { hide: true });
    const j = S.jamie(-20, { variant: 'frost', gearF: (ctx, a, X, Y) => { if (parts.carry) spr(ctx, parts.carry, X, Y - 27); } });
    const roll = (from, size) => seq(call((a) => { a.x = from; }), call(() => { parts.roll = 1; parts.rs = size; }), { s() {}, u(a) { a.vx = 1.2; a.flip = false; parts.rx = a.x + 12; if ((W.t & 7) === 0) spit(P_SNOW, a.x + 6, GY, 0, -0.2); return a.x >= sx - 12; } }, call((a) => { a.vx = 0; parts.roll = 0; }));
    S.run(
      on(j, seq(run(S.vw * 0.2), roll(S.vw * 0.2, 'ts_snow8'), call(() => { parts.b = 1; sfx('thud', 4); }), run(S.vw * 0.3), pose('crouch', 14), call((a) => { a.pose = 'hold'; parts.carry = 'ts_snow6'; }), walk(sx - 14, 1.4), hop(8), call(() => { parts.m = 1; parts.carry = ''; sfx('bump', 4); }), set({ pose: '' }),
        run(S.vw * 0.3), pose('crouch', 14), call((a) => { a.pose = 'hold'; parts.carry = 'ts_snow4'; }), walk(sx - 14, 1.4), hop(14), call(() => { parts.t = 1; parts.carry = ''; sfx('bump', 4); }), set({ pose: '' }),
        walk(sx - 24), pose('throw', 10), call(() => { parts.arms = 1; sfx('pop', 4); }), wait(20), hop(16), call(() => { parts.nose = 1; }), wait(10), hop(18), call(() => { parts.hat = 1; W.sparkle(sx, GY - 40, 8); sfx('sparkle', 2); }),
        walk(sx - 50, 1.4), face(1), pose('win', 30), thumbs(40), face(-1), run(-30), remove())),
      until(() => !j.active), wait(10),
    );
  });

  // 36. RAINY DAY (calm): umbrella up, a frog hops puddle to puddle; Jamie can't resist a splash
  vig('Rainy day', 'Rain falls; Jamie strolls under his umbrella past a frog hopping from puddle to puddle, then shuts the umbrella and jumps in a puddle himself.', { calm: true, bg: 'swamp', ground: 'swamp', tint: 'storm', amb: 'rain' }, () => {
    const GY = S.GY, P = [0.3, 0.5, 0.7].map((u) => Math.round(S.vw * u));
    for (let i = 0; i < P.length; i++) S.prop('ts_puddle', P[i], GY + 1, { layer: 1 });
    const fr = S.prop('frog_sit', P[0] - 30, GY, { phys: true, lands: true, w: 14, h: 12, on: 'floor' });
    const fhop = (x) => seq(set({ frame: 'frog_jump' }), jump(x, 'floor', 18), set({ frame: 'frog_sit' }), call((a) => { J.fx.splash(W, a.x, GY, 'water', 0.5); sfx('splash', 6); }), wait(30));
    const j = S.jamie(-20, { variant: 'umbrella', gearF: GEAR.umbrella, pose: '' });
    j.gearF = (ctx, a, X, Y) => { const lay = a.lay || J.jamiePose('idle'); spr(ctx, 'acc_umbrella', X + (a.flip ? -4 : 4), Y + lay.head.y - 4); };
    S.run(
      on(fr, seq(wait(40), fhop(P[0]), fhop(P[1]), fhop(P[2]), set({ flip: true }), wait(80), set({ flip: false }), fhop(S.vw + 30), remove())),
      on(j, seq(walk(P[1] - 30, 0.8), face(1), wait(80), call((a) => { a.gearF = null; a.emote('ts_note', 40); }), wait(20), jump(P[1], 'floor', 18), call((a) => { J.fx.splash(W, a.x, GY, 'water', 1.2); sfx('splash', 2); }), pose('win', 30), wait(30),
        call((a) => { a.gearF = (ctx, b, X, Y) => { const lay = b.lay || J.jamiePose('idle'); spr(ctx, 'acc_umbrella', X + (b.flip ? -4 : 4), Y + lay.head.y - 4); }; }), walk(S.vw + 30, 0.9), remove())),
      waitFor(j), wait(10),
    );
  });

  // 37. CAMPFIRE (calm): night, fireflies, a marshmallow that catches fire; he eats it anyway
  vig('Campfire', 'Night falls over the forest; Jamie toasts a marshmallow over a crackling campfire while fireflies drift and an owl watches. It catches fire; he blows it out and eats it anyway.', { calm: true, bg: 'forest', ground: 'forest', tint: 'night', amb: 'fireflies' }, () => {
    const GY = S.GY, fx0 = Math.round(S.vw * 0.5);
    S.prop('ts_logs', fx0, GY, { layer: 1 });
    const fire = S.fn((ctx, a, X, Y) => { A.drawGlow(ctx, X, Y - 8, 44 + ((W.t >> 3) & 1) * 3, '#ffb040', 0.6); }, { x: fx0, y: GY, layer: 1 });
    fire.upd = (a) => { if ((W.t & 1) === 0) spit(P_EMBER, a.x + J.rr(-5, 5), a.y - 3, J.rr(-0.3, 0.3), J.rr(-1.2, -0.5)); if ((W.t % 9) === 0) spit(P_SMOKE, a.x, a.y - 14, 0, -0.4); };
    S.prop('ts_logs', Math.round(S.vw * 0.82), GY, { layer: 1 });
    const owl = S.foe('e_owl', Math.round(S.vw * 0.82), GY - 6, { phys: false, anim: 0, stompable: false, flip: true });
    const mal = { name: 'ts_mallow' };
    const j = S.jamie(-20, { str: 'ts_mallow', gearF: GEAR.held });
    j.gearF = (ctx, a, X, Y) => { if (a.pose !== 'hold' || !mal.name) return; const lay = a.lay; if (!lay || !lay.hand) return; spr(ctx, mal.name, X + lay.hand.x + 6, Y + lay.hand.y + 1); };
    S.run(
      on(j, seq(walk(fx0 - 28, 1.1), pose('crouch', 16), set({ pose: 'hold' }), wait(110), call(() => { mal.name = 'ts_mallow_burnt'; W.particles.burst(fx0 - 6, GY - 22, 6, { type: 'ember', speed: 1, angle: -Math.PI / 2, spread: 1.2, life: 20, size: 2 }); }), emote('ts_bang', 30), wait(30),
        call(() => { W.particles.burst(fx0 - 6, GY - 24, 5, { type: 'smoke', color: ['#5a4a5a', '#8a7a8a'], speed: 0.6, angle: -Math.PI / 2, spread: 1, life: 30, size: 2 }); }), wait(30), emote('ts_dots', 40), wait(40),
        call(() => { mal.name = ''; sfx('pop', 4); }), set({ pose: 'win' }), emote('ts_heart', 50), wait(60), set({ pose: '' }))),
      wait(120), on(owl, seq(set({ frame: 'e_owl2' }), wait(8), set({ frame: '' }))), waitFor(j), wait(20), on(j, seq(walk(-30, 1.2), remove())), waitFor(j), wait(10),
    );
  });

  // 38. LEAF PILE: autumn; he jumps into a big pile of leaves and a pumpkin-head pops out of it
  vig('Leaf pile', 'Autumn leaves drift down; Jamie takes a run-up and leaps into a big leaf pile. Leaves fly everywhere and a Jack-o\'-lantern pops out; he stomps it.', { bg: 'pumpkin', ground: 'forest', tint: 'autumn', amb: 'leaves' }, () => {
    const GY = S.GY, px = Math.round(S.vw * 0.56);
    const pile = S.prop('ts_leafpile', px, GY + 1, { layer: 2 });
    const jack = S.foe('ec_jack', px + 4, GY + 4, { hide: true, phys: false, rate: 8 });
    const burst = (n) => W.particles.burst(px, GY - 8, n, { type: 'leaf', color: ['#e0782a', '#c84a2a', '#f0b040', '#b8a040'], speed: 3.2, speedMin: 1.2, angle: -Math.PI / 2, spread: 2.4, life: 90, g: 0.05, drag: 0.96 });
    const j = S.jamie(-20);
    S.run(
      on(j, seq(walk(S.vw * 0.22, 1), face(1), pose('crouch', 16), run(px - 46, 2.4), jump(px, 'floor', 24))),
      waitFor(j), call(() => { burst(24); pile.sy = 0.6; pile.frame = 'ts_leafpile'; sfx('swish', 2); j.hide = true; }), wait(40), call(() => { burst(10); }), wait(20),
      call(() => { j.hide = false; j.y = GY; j.on = 'floor'; j.emote('ts_bang', 30); j.pose = 'hurt'; burst(14); jack.hide = false; jack.phys = true; jack.on = null; jack.vy = -5; jack.vx = 1.4; jack.emote('ts_anger', 50); sfx('pop', 2); }),
      wait(30), on(j, seq(set({ pose: '' }), stomp(jack, 16), fall(), pose('win', 30), thumbs(30), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 39. FIREWORKS (calm): night; Jamie sits on the logo and watches fireworks bloom behind it
  vig('Fireworks night', 'At night Jamie sits on the edge of the logo, swinging his feet, while fireworks bloom in the sky behind it; he cheers the big finale.', { logo: true, calm: true, bg: 'manor', ground: 'manor', tint: 'night' }, () => {
    const R = S.st.R;
    const j = S.jamie(R.cx, { y: LP().y + R.rel, on: 'logo', pose: 'crouch' });
    const shot = (u, d, c) => call(() => { J.fx.fireworks(WB, S.vw * u, S.vh * 0.85, { rise: Math.round(S.vh * 0.45 + d), color: c }); });
    S.run(
      wait(30), shot(0.2, 0, '#ff5a6a'), wait(50), shot(0.75, 20, '#5ad0ff'), wait(40), shot(0.45, 30, '#ffe060'), on(j, emote('ts_heart', 40)), wait(60),
      shot(0.3, 10, '#9be466'), wait(20), shot(0.62, 0, '#ff9ad8'), wait(60), on(j, seq(set({ pose: '' }), hop(8))),
      shot(0.15, 30), wait(10), shot(0.4, 0), wait(10), shot(0.6, 20), wait(10), shot(0.85, 10), on(j, seq(pose('win', 60))), wait(90),
      on(j, seq(thumbs(40), wait(10), fadeTo(0, 20), remove())), waitFor(j), wait(10),
    );
  });

  // ---------- ability gear: hand-held items and their timing (offsets as the game draws them) ----------
  const HXY = { x: 0, y: 0 };
  const handXY = (a) => { HXY.x = Math.round(a.x) + (a.flip ? -8 : 8); HXY.y = Math.round(a.y) - 11 - (a.lift | 0); return HXY; };
  const HELD = {
    // the Mighty Hammer: on the back, or mid-swing while a.k2 counts down from 20
    hammer(ctx, a, X, Y) {
      const f = a.flip ? -1 : 1, s = a.k2;
      if (s <= 0) { spr(ctx, 'hm_back', X - f * 7, Y - 9, a.flip); return; }
      if (s > 17) spr(ctx, 'hm_up', X - f * 3, Y - 17, a.flip); else if (s > 14) spr(ctx, 'hm_diag', X + f * 3, Y - 14, a.flip); else spr(ctx, 'hm_down', X + f * 5, Y - (s > 10 ? 4 : 5), a.flip);
    },
    drill(ctx, a, X, Y) { if (a.k2 > 0) spr(ctx, (W.t >> 1) & 1 ? 'acc_drill0' : 'acc_drill1', X + (a.flip ? -6 : 6), Y - 7, a.flip); },
    // a rod / horn held out while a.k2 > 0 (a.str = sprite)
    tool(ctx, a, X, Y) {
      if (a.k2 <= 0 || !a.str) return;
      const f = a.flip ? -1 : 1, horn = a.str === 'acc_horn';
      spr(ctx, a.str, X + f * 8 - f * (horn ? 3 : 2), Y - 11 + (horn ? 1 : 3), a.flip);
    },
    board(ctx, a, X, Y) { spr(ctx, 'acc_board', X + (a.flip ? -1 : 1), Y - 1 + (((W.t >> 3) & 1) ? 1 : 0), a.flip); },
    // something held up over the head while a.k2 > 0
    up(ctx, a, X, Y) { if (a.k2 > 0 && a.str) spr(ctx, a.str, X, Y - JH - 2); },
    cape(ctx, a, X, Y) { const lay = a.lay || J.jamiePose('idle'); spr(ctx, 'acc_cape', X - (a.flip ? -1 : 1) * (1 + Math.min(3, Math.abs(a.vx))), Y + lay.neckY + 2, a.flip, a.alpha); },
  };
  const tickK2 = (a) => { if (a.k2 > 0) a.k2--; };
  // swing the Mighty Hammer: wind-up, slam on frame 6 (ripple; everything in front within reach spins away)
  const smash = (reach) => seq(call((a) => { a.k2 = 20; a.pose = 'throw'; sfx('swish', 4); }), until((a) => a.k2 <= 14), call((a) => {
    const f = a.flip ? -1 : 1, hx = a.x + f * 16;
    J.fx.shockwave(W, hx, a.y - 2, 16); cam.addTrauma(0.22); sfx('thud', 2); W.dust(hx, a.y, 6);
    for (let i = 0; i < LIST.length; i++) { const b = LIST[i]; if (b.active && b.stompable && !b.dying && (b.x - a.x) * f > 0 && Math.abs(b.x - a.x) < reach && Math.abs(b.y - a.y) < 20) { killActor(b, 'spin', f); a.chain++; W.popScore(b.x, b.y - b.h, CHAIN[Math.min(7, a.chain - 1)]); } }
  }), until((a) => a.k2 <= 0), set({ pose: '' }));
  // something thrown that flies and pops the first foe it touches: o = { name, frames, vx, vy, gm, bounce, trail, hit(b, m), cols }
  const missile = (x, y, o) => {
    const m = S.prop(o.name, x, y, { phys: !!o.gm, gm: o.gm || 1, lands: !!o.bounce, logo: false, plat: false, vx: o.vx, vy: o.vy || 0, frames: o.frames || null, frame: o.frames ? '' : o.name, rate: 3, anim: 2, cull: true, w: 8, h: 8 });
    if (!m) return m;
    if (o.bounce) m.onLand = (a) => { a.vy = -o.bounce; a.on = null; };
    m.upd = (a) => {
      if (o.trail && (W.t & 1) === 0) J.fx.trail(W, a.x, a.y - 4, o.trail);
      for (let i = 0; i < LIST.length; i++) {
        const b = LIST[i];
        if (b === a || !b.active || !b.stompable || b.dying || Math.abs(b.x - a.x) > b.w / 2 + 4 || a.y < b.y - b.h - 2 || a.y - 8 > b.y) continue;
        if (o.hit) o.hit(b, a); else { killActor(b, 'spin', a.vx > 0 ? 1 : -1); a.k1++; W.popScore(b.x, b.y - b.h, 200); sfx('kick', 3); }
        J.fx.poof(W, a.x, a.y - 4, 0.5, o.cols); despawn(a); return;
      }
    };
    return m;
  };
  const SHARD = { type: 'shard', speed: 3.2, speedMin: 1.4, angle: -Math.PI / 2, spread: 2.6, life: 40, g: 0.25, size: 2, color: null };
  const BRICKC = ['#c86a3a', '#8a4a2a', '#f0a060'];
  const shards = (x, y, n, cols) => { SHARD.color = cols; W.particles.burst(x, y, n, SHARD); };
  const breakBlock = (b, cols = BRICKC) => { if (!b || !b.active) return; shards(b.x, b.y - 8, 8, cols); sfx('break', 3); W.popScore(b.x, b.y - 16, 50); despawn(b); };
  const anyKind = (kind) => { for (let i = 0; i < LIST.length; i++) { const b = LIST[i]; if (b.active && b.kind === kind) return true; } return false; };
  const anyFrame = (fr) => { for (let i = 0; i < LIST.length; i++) { const b = LIST[i]; if (b.active && b.frame === fr) return true; } return false; };
  const anyNear = (arr, x, d) => { for (let i = 0; i < arr.length; i++) { const f = arr[i]; if (f && f.active && !f.dying && Math.abs(f.x - x) < d) return true; } return false; };
  const anyAlive = (arr) => { for (let i = 0; i < arr.length; i++) if (arr[i] && arr[i].active && !arr[i].dying) return true; return false; };
  // a ground-pound from where he stands: up, hang, slam down onto whatever is below
  const groundPound = (h = 5) => seq(call((a) => { a.vy = -h; a.on = null; a.phys = true; sfx('jump', 4); }), until((a) => a.vy > -0.3), set({ pose: 'pound', phys: false, vx: 0, vy: 0 }), wait(8),
    call((a) => { a.phys = true; a.vy = 6.5; }), until((a) => a.on));

  // 40. HARD HAT: head-butts a row of bricks to rubble, then ground-pounds the last block flat
  vig('Hard hat', 'Wearing the Hard Hat, Jamie head-butts a whole row of bricks into rubble (one hides a coin), then ground-pounds the last block to bits.', { bg: 'underground', ground: 'underground' }, () => {
    const GY = S.GY, y = GY - 34, x0 = Math.round(S.vw * 0.12);
    const row = [0, 1, 2, 3, 4].map((i) => S.block(x0 + i * 16, y, 'brick'));
    row[2].look = 'lucky';
    const cr = S.block(Math.round(S.vw * 0.62), GY, 'cracked');
    const j = S.jamie(-20, { variant: 'hardhat', gearF: GEAR.hardhat });
    const butt = (b) => seq(run(b.x), bump(b), call(() => { if (b.look === 'brick') { breakBlock(b); cam.punch(0, -2); } }), wait(6));
    S.run(
      on(j, seq(...row.map(butt), run(cr.x - 34), wait(10), jump(() => cr.x, cr, 26), wait(14), groundPound(),
        call((a) => { a.pose = ''; cam.addTrauma(0.3); J.fx.shockwave(W, cr.x, GY - 2, 26); breakBlock(cr, ['#9a8a7a', '#5a4a3a', '#c8b8a8']); }), fall(), pose('win', 40), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 41. MIGHTY HAMMER: acorn soldiers march in; great smashes send them all spinning
  vig('Mighty hammer', 'A column of acorn soldiers marches in; Jamie hefts the Mighty Hammer and each great smash sends the front rank spinning off the screen.', { bg: 'forest', ground: 'forest', tint: 'autumn', amb: 'leaves' }, () => {
    const foes = [];
    for (let i = 0; i < 6; i++) { const f = S.foe(i === 5 ? 'e_tot' : 'e_acorn', S.vw + 10 + i * 24, undefined, { rate: 7 }); if (f) { f.run(walk(-60, 0.9)); foes.push(f); } }
    const j = S.jamie(-20, { variant: 'hammer', gearF: HELD.hammer, upd: tickK2 });
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.4)), face(1), wait(10),
        forever(seq(until(() => anyNear(foes, j.x + 18, 18)), smash(44), wait(6))))),
      until(() => !anyAlive(foes) && !j.k2), wait(30), on(j, seq(set({ pose: '' }), pose('win', 30), thumbs(40), exit(1))), waitFor(j), wait(10),
    );
  });

  // 42. YO-YO: coins on a high ledge; the yo-yo snags them one by one, then a buzzing bee
  vig('Yo-yo snatch', 'Coins sit on a ledge out of reach; Jamie flicks his Yo-Yo Glove and the yo-yo snatches them down one by one, then plucks a buzzing bee out of the air.', { bg: 'temple', ground: 'temple' }, () => {
    const GY = S.GY, lx = Math.round(S.vw * 0.66);
    for (let i = 0; i < 3; i++) S.block(lx + i * 16, GY - 52, 'hard', { autoL: 1 });
    const coins = [0, 1, 2].map((i) => S.coin(lx + i * 16, GY - 68, { autoL: 1, k0: i * 7 }));
    const bee = S.foe('bee', S.vw + 20, GY - 60, { phys: false, rate: 3, anim: 2, flip: true });
    const yo = { x: 0, y: 0, on: false };
    const j = S.jamie(-20, { variant: 'yoyo' });
    j.gearF = (ctx, a) => {
      if (!yo.on) return;
      const h = handXY(a), n = Math.max(1, Math.hypot(yo.x - h.x, yo.y - h.y) | 0);
      ctx.fillStyle = '#e8dcc8'; for (let i = 0; i < n; i += 2) ctx.fillRect(Math.round(h.x + (yo.x - h.x) * i / n), Math.round(h.y + (yo.y - h.y) * i / n), 1, 1);
      spr(ctx, 'yoyo', Math.round(yo.x), Math.round(yo.y) + 3);
    };
    // fling the yo-yo at t and reel it (and whatever it caught) back to the hand
    const fling = (t) => ({ k: 0, s(a) { this.k = 0; yo.on = true; a.pose = 'throw'; a.flip = t.x < a.x; sfx('yoyo', 4); }, u(a) {
      this.k++; const h = handXY(a), u = this.k <= 14 ? J.ease.outQuad(this.k / 14) : Math.max(0, 1 - (this.k - 14) / 12);
      yo.x = h.x + (t.x - h.x) * u; yo.y = h.y + (t.y - t.h / 2 - h.y) * u;
      if (this.k === 14) { if (t.kind === 'coin') { t.phys = false; t.follow = null; sfx('click', 2); } else { killActor(t, 'poof'); W.popScore(t.x, t.y - 12, 400); sfx('stomp', 3); } }
      if (this.k > 14 && t.kind === 'coin' && t.active) { t.x = yo.x; t.y = yo.y + 7; }
      if (this.k >= 26) { yo.on = false; a.pose = ''; if (t.kind === 'coin' && t.active) collect(a, t); return true; }
      return false;
    } });
    S.run(
      on(j, seq(walk(lx - 56), face(1), emote('ts_q', 40), wait(20), fling(coins[0]), wait(10), fling(coins[1]), wait(10), fling(coins[2]), wait(10), pose('win', 30))),
      waitFor(j), wait(10), on(bee, glide(() => j.x + 46, () => j.y - 44, 90, 1)), waitFor(bee), on(j, seq(emote('ts_bang', 24), wait(14), fling(bee), wait(10), thumbs(40), exit(1))), waitFor(j), wait(10),
    );
  });

  // 43. THUNDER ROD: a row of foes; one bolt arcs down the line and fries the lot
  vig('Thunder rod', 'A row of foes advances in step; Jamie raises the Thunder Rod and a single bolt arcs down the line and zaps every one of them.', { bg: 'storm', ground: 'castle', tint: 'storm', amb: 'rain' }, () => {
    const KINDS = ['e_tot', 'e_acorn', 'e_tot', 'e_wisp', 'e_tot'];
    const foes = KINDS.map((k, i) => { const f = S.foe(k, S.vw + 10 + i * 26, undefined, { rate: 7 }); if (f) f.run(walk(-60, 0.9)); return f; });
    const j = S.jamie(-20, { variant: 'thunder', gearF: HELD.tool, str: 'acc_rod', upd: tickK2 });
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.18)), face(1), until(() => foes[0].x < S.vw * 0.48), call((a) => { a.pose = 'cast'; a.k2 = 50; W.sparkle(handXY(a).x, HXY.y - 4, 6, ['#ffffff', '#fff27a']); }), wait(14),
        call((a) => {
          const h = handXY(a);
          for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (!f || !f.active) continue; const p = i ? foes[i - 1] : null; J.fx.lightning(W, p ? p.x : h.x + 2, p ? p.y - 8 : h.y - 4, f.x, f.y - 8, { life: 14, forks: 1, quiet: true }); }
          W.flash('#fffbe0', 6, 0.25); cam.addTrauma(0.3); sfx('thunder', 2);
        }), wait(8),
        call((a) => { for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (f && f.active && !f.dying) { killActor(f, 'spin', 1); W.popScore(f.x, f.y - f.h, CHAIN[i]); } } a.k2 = 0; }),
        wait(30), set({ pose: '' }), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 44. BOOMERANG: a big looping throw bonks two lucky blocks and a bat, then comes home
  vig('Boomerang', 'Jamie hurls his Boomerang in a great loop: it bonks two lucky blocks for coins, clips a bat on the way home, and he catches it without looking.', { bg: 'cave', ground: 'cave' }, () => {
    const GY = S.GY, jx = Math.round(S.vw * 0.12), x0 = jx + 8, y0 = GY - 16, rx = Math.round(S.vw * 0.36), cx = x0 + rx, ryU = 40, ryD = 6;
    const P = (th) => [Math.round(cx - Math.cos(th) * rx), Math.round(y0 - Math.sin(th) * (th < Math.PI ? ryU : ryD))];
    const p1 = P(0.62), p2 = P(2.5), p3 = P(1.5 * Math.PI);
    const b1 = S.block(p1[0], p1[1] + 8, 'lucky'), b2 = S.block(p2[0], p2[1] + 8, 'lucky', { k0: 20 });
    const bat = S.foe('bat', p3[0], p3[1] + 5, { phys: false, rate: 4, anim: 2 });
    bat.upd = (a) => { if (!a.dying) { a.y = p3[1] + 5 + Math.round(Math.sin(W.t * 0.08) * 3); a.x = p3[0] + Math.round(Math.sin(W.t * 0.03) * 8); } };
    const j = S.jamie(-20, { variant: 'boomerang' });
    const loop = { k: 0, s(a) { this.k = 0; a.pose = 'throw'; this.m = S.prop('boom0', x0, y0, { frames: ['boom0', 'boom1'], frame: '', rate: 2, anim: 2 }); sfx('boomerang', 4); },
      u(a) {
        const m = this.m; this.k++;
        const th = Math.min(2 * Math.PI, this.k / 110 * Math.PI * 2);
        m.x = cx - Math.cos(th) * rx; m.y = y0 - Math.sin(th) * (th < Math.PI ? ryU : ryD);
        if (this.k === 12) a.pose = '';
        if (b1.look === 'lucky' && Math.abs(m.x - b1.x) < 9 && Math.abs(m.y - (b1.y - 8)) < 10) bumpBlock(b1, a);
        if (b2.look === 'lucky' && Math.abs(m.x - b2.x) < 9 && Math.abs(m.y - (b2.y - 8)) < 10) bumpBlock(b2, a);
        if (bat.active && !bat.dying && Math.abs(m.x - bat.x) < 10 && Math.abs(m.y - (bat.y - 5)) < 10) { killActor(bat, 'spin', -1); W.popScore(bat.x, bat.y - 10, 400); sfx('kick', 3); }
        if (this.k >= 110) { despawn(m); W.sparkle(x0, y0, 4); sfx('catch', 2); return true; }
        return false;
      } };
    S.run(on(j, seq(walk(jx), face(1), wait(20), loop, wait(10), pose('win', 30), thumbs(40), exit(1))), waitFor(j), wait(10));
  });

  // 45. BOMB BAG: a brick wall blocks the way; a lobbed bomb, a big boom, and a gem behind it
  vig('Bomb wall', 'A brick wall blocks Jamie\'s path; he lobs a bomb from his Bomb Bag, ducks, and the blast scatters the bricks to reveal a gem.', { bg: 'ruins', ground: 'ruins' }, () => {
    const GY = S.GY, wx = Math.round(S.vw * 0.6), wall = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) wall.push(S.block(wx + c * 16, GY - r * 16, 'brick'));
    const gem = S.item('gem0', wx + 50, GY, { phys: false, onGet: () => sfx('gem', 2) });
    const j = S.jamie(-20, { variant: 'bomb' });
    S.run(
      on(j, seq(walk(wx - 64), face(1), emote('ts_anger', 40), wait(20), pose('throw', 8), call((a) => {
        const b = S.prop('bomb0', a.x + 8, a.y - 18, { frames: ['bomb0', 'bomb1'], frame: '', rate: 4, anim: 2, phys: true, lands: true, logo: false, plat: true, vx: 1.1, vy: -3.4, k0: 80 });
        if (b) b.upd = (o) => {
          if (o.on) o.vx = 0;
          if ((W.t & 3) === 0) spit(P_FUSE, o.x + 3, o.y - 12, J.rr(-0.6, 0.6), -0.8);
          if (--o.k0 <= 0) { J.fx.explosion(W, o.x, o.y - 6, 1); sfx('explode', 2); cam.addTrauma(0.4); for (let i = 0; i < wall.length; i++) breakBlock(wall[i]); despawn(o); S.sig.boom = 1; }
        };
        sfx('lob', 4);
      }), walk(wx - 84, 1.4), face(1), pose('crouch', 70))),
      until(() => S.sig.boom), wait(36), on(j, seq(emote('ts_heart', 30), run(gem.x + 2), pose('win', 30), thumbs(40), exit(1))), waitFor(j), wait(10),
    );
  });

  // 46. DRILL MITTS: bores straight through a stack of crates, then dives into the ground and pops up
  vig('Drill mitts', 'Jamie revs his Drill Mitts and bores straight through a stack of crates in a shower of splinters, then dives into the ground and pops up on the far side.', { bg: 'factory', ground: 'factory' }, () => {
    const GY = S.GY, cx = Math.round(S.vw * 0.4), crates = [];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) crates.push(S.block(cx + c * 16, GY - r * 16, 'p2_crate'));
    const WOOD = ['#c8904a', '#8a5a2a', '#f0c070'];
    const j = S.jamie(-20, { variant: 'drill', gearF: HELD.drill });
    const bore = { s(a) { a.pose = 'dash'; a.k2 = 999; sfx('drill', 2); }, u(a) {
      a.vx = 2; a.flip = false;
      for (let i = 0; i < crates.length; i++) { const c = crates[i]; if (c.active && Math.abs(c.x - a.x) < 12) { shards(c.x, c.y - 8, 7, WOOD); W.popScore(c.x, c.y - 16, 50); cam.addTrauma(0.1); despawn(c); sfx('break', 3); } }
      if ((W.t & 3) === 0) W.dust(a.x - 6, a.y, 2, -1);
      return a.x > cx + 70;
    } };
    const dive = { k: 0, s(a) { this.k = 0; this.h = 0; a.pose = 'pound'; a.phys = false; a.on = null; a.vx = a.vy = 0; a.k2 = 999; }, u(a) {
      this.k++;
      if (!this.h) { a.y = Math.min(GY, a.y + 4); if (a.y >= GY) { this.h = this.k; a.hide = true; J.fx.poof(W, a.x, GY - 2, 0.8, WOOD); cam.addTrauma(0.15); sfx('drill', 2); } return false; }
      const d = this.k - this.h;
      if (d < 50) { a.x += 1.6; if ((W.t & 3) === 0) { W.dust(a.x, GY, 2); cam.addTrauma(0.03); } return false; }
      a.hide = false; a.y = GY; a.phys = true; a.vy = -5; a.pose = ''; a.k2 = 0; J.fx.poof(W, a.x, GY - 2, 0.8); sfx('pop', 2);
      return true;
    } };
    S.run(on(j, seq(walk(cx - 50), face(1), call((a) => { a.k2 = 30; sfx('drill', 2); }), wait(30), bore, set({ pose: '', vx: 0, k2: 0 }), wait(16),
      call((a) => { a.vy = -4.6; a.on = null; sfx('jump', 4); }), until((a) => a.vy > 0), dive, fall(), pose('win', 30), thumbs(40), exit(1))), waitFor(j), wait(10));
  });

  // 47. GALE HORN: foes and a fireball come at him; one blast of the horn blows them all away
  vig('Gale horn', 'A pack of foes charges behind a fireball; Jamie toots the Gale Horn and the gust bats the fireball back and blows the whole pack tumbling off the screen.', { bg: 'desert', ground: 'desert', amb: 'sand' }, () => {
    const GY = S.GY;
    const foes = ['e_scarab', 'e_tot', 'e_cactus', 'e_scarab'].map((k, i) => { const f = S.foe(k, S.vw + 30 + i * 26, undefined, { rate: 8 }); if (f) f.run(walk(-60, 0.8)); return f; });
    const j = S.jamie(-20, { variant: 'gale', gearF: HELD.tool, str: 'acc_horn', upd: tickK2 });
    const fb = S.prop('fireball0', S.vw + 70, GY - 12, { frames: ['fireball0', 'fireball1'], frame: '', rate: 3, anim: 2, hide: true, trail: 'fire' });
    const gust = { k: 0, s(a) { this.k = 0; a.pose = 'cast'; a.k2 = 80; sfx('gale', 2); W.wind = 3; }, u(a) {
      this.k++;
      if ((this.k & 1) === 0) spit(P_GUST, a.x + 12, a.y - 20 + J.rr(-14, 14), 5, 0);
      if (fb.active) { fb.vx = Math.min(4, fb.vx + 0.4); fb.flip = false; }
      for (let i = 0; i < foes.length; i++) {
        const f = foes[i]; if (!f || !f.active || f.dying) continue;
        f.cmd = null; f.vx = Math.min(3.2, f.vx + 0.22);
        if (this.k > 16 && f.on) { f.vy = -2.4; f.on = null; }
        if (!f.on) f.rot = 90 * ((W.t >> 2) & 3);
        if (f.x > S.vw + 24) despawn(f);
      }
      return this.k > 80;
    } };
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.2)), face(1))), wait(60), call(() => { fb.hide = false; fb.vx = -1.6; fb.flip = true; fb.cull = true; }),
      until(() => fb.x < j.x + 60), on(j, seq(emote('ts_bang', 20), wait(6), gust, call(() => { W.wind = 0; }), set({ pose: '', k2: 0 }), wait(20), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 48. STONE SKIN: a golem lumbers in; Jamie leaps, turns to stone mid-air and flattens it
  vig('Stone drop', 'A rock golem lumbers in; Jamie jumps, turns to solid stone in mid-air and drops on it like a boulder, then pops back to himself.', { bg: 'obsidian', ground: 'obsidian' }, () => {
    const GY = S.GY;
    const g = S.foe('e_golem', S.vw + 20, undefined, { rate: 10, w: 20 });
    g.run(walk(Math.round(S.vw * 0.56), 0.8));
    const j = S.jamie(-20, { variant: 'stone' });
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.3)), face(1), until(() => !g.cmd), emote('ts_bang', 30), wait(30), call((a) => { a.vy = -5.6; a.on = null; a.vx = (g.x - a.x) / 34; sfx('jump', 2); }), until((a) => a.vy > -0.4),
        call((a) => { a.pose = 'stone'; a.variant = 'statue'; a.vx = (g.x - a.x) / 10; a.stomper = false; a.sil = '#ffffff'; W.particles.add({ type: 'ring', x: a.x, y: a.y - 14, r0: 4, r1: 16, life: 8, color: '#c8c0b0' }); sfx('stone', 2); a.maxf = 9; a.gm = 1.6; }),
        wait(3), set({ sil: '' }), until((a) => a.y >= g.y - g.h + 2 || a.on), call((a) => { killActor(g, 'flat'); W.popScore(g.x, g.y - 24, 1000); a.vx = 0; cam.addTrauma(0.45); J.fx.shockwave(W, g.x, GY - 2, 30); J.fx.dustLand(W, g.x, GY, 28); sfx('thud', 2); }), fall(),
        wait(40), call((a) => { a.pose = ''; a.variant = 'stone'; a.maxf = MAXF; a.gm = 1; a.stomper = true; a.sil = '#ffffff'; W.sparkle(a.x, a.y - 14, 8); sfx('unstone', 3); }), wait(3), set({ sil: '' }), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 49. BUDDY BIRD: his bird fetches a ring of coins from up high, pecks a spider down, and he stomps it
  vig('Buddy bird', 'Jamie\'s Buddy Bird flutters off to fetch a ring of coins he can\'t reach, pecks a dangling spider until it drops, and Jamie stomps it flat.', { bg: 'canopy', ground: 'jungle' }, () => {
    const GY = S.GY, cx = S.vw - 40, cy = GY - 80, sx = Math.round(S.vw * 0.6);
    const ring = []; for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; ring.push(S.coin(Math.round(cx + Math.cos(an) * 18), Math.round(cy + 7 + Math.sin(an) * 14), { autoL: 1, k0: i * 4 })); }
    const spi = S.foe('e_spider', sx, GY - 58, { phys: false, rate: 10, anim: 2, h: 13, layer: 1 });
    S.fn((ctx) => { if (!spi.active || spi.dying || spi.k1) return; ctx.fillStyle = '#e8dcc8'; const x = Math.round(spi.x); for (let y = 0; y < spi.y; y += 2) ctx.fillRect(x, y, 1, 1); }, { layer: 1 });
    spi.upd = (a) => {
      if (a.k0) { a.vy = Math.min(a.vy + 0.3, 5); a.y += a.vy; if (a.y + 13 >= GY) { a.y = GY - 13; a.vy = 0; a.k0 = 0; a.h = 0; a.rot = 180; a.sq = 5; S.sig.down = 1; W.dust(a.x, GY, 4); } }
      else if (!a.k1) a.y = GY - 58 + Math.round(Math.sin(W.t * 0.04) * 4);
    };
    const j = S.jamie(-20, { variant: 'buddy' });
    const bird = S.prop('bird0', -10, GY - 40, { frames: ['bird0', 'bird1', 'bird2', 'bird1'], frame: '', rate: 3, anim: 2, autoL: 1, h: 8 });
    const perch = (a) => { a.x = j.x - (j.flip ? -3 : 3); a.y = j.y - JH - 1; a.flip = j.flip; a.frame = 'bird0'; };
    const fetch = ring.map((c) => seq(glide(() => c.x, () => c.y - 2, 10, 0), call(() => { if (c.active) collect(j, c); })));
    S.run(
      call(() => { bird.upd = perch; }), on(j, seq(walk(Math.round(S.vw * 0.3)), face(1))), waitFor(j), wait(20), on(j, emote('ts_note', 40)), wait(20), call(() => { bird.upd = null; bird.frame = ''; sfx('chirp', 4); }),
      on(bird, seq(glide(cx - 30, cy + 4, 46, 1), ...fetch, glide(() => spi.x + 10, () => spi.y - 6, 40, 1),
        rep(3, seq(glide(() => spi.x + 4, () => spi.y - 2, 5, 0), call(() => { spi.sq = 4; W.particles.add({ type: 'pow', x: spi.x, y: spi.y + 4, size: 2, color: '#ffffff' }); sfx('peck', 4); }), glide(() => spi.x + 12, () => spi.y - 8, 8, 2))),
        call(() => { spi.k0 = 1; spi.k1 = 1; spi.emote('ts_bang', 30); }), glide(() => j.x - 3, () => j.y - JH - 1, 40, 1))),
      waitFor(bird), call(() => { bird.upd = perch; }), until(() => S.sig.down),
      on(j, seq(run(() => spi.x - 38), stomp(spi, 16), fall(), emote('ts_heart', 40), pose('win', 30), exit(1))), waitFor(j), call(() => despawn(bird)), wait(10),
    );
  });

  // 50. SURF BOARD: skims the waves, hops two spiky puffers and snags arcs of coins
  vig('Surf board', 'Jamie skims across the sea on his Surf Board, kicking up spray, and hops two spiky puffer fish, snagging an arc of coins over each.', { bg: 'beach', ground: '', water: 'sea', sv: 1, tint: 'sunset' }, () => {
    const GY = S.GY, WY = GY + 4, X1 = Math.round(S.vw * 0.32), X2 = Math.round(S.vw * 0.72);
    const pfs = [X1, X2].map((x) => { const p = S.foe('e_puffer', x, WY + 3, { phys: false, rate: 8, anim: 2, stompable: false }); if (p) p.upd = (a) => { a.y = WY + 3 + Math.round(Math.sin(W.t * 0.1 + a.x) * 2); }; return p; });
    S.coinArc(X1 - 34, WY - 18, X1 + 34, WY - 18, 5, 20); S.coinArc(X2 - 34, WY - 18, X2 + 34, WY - 18, 5, 20);
    const j = S.jamie(-30, { y: WY - 3, phys: false, on: null, variant: 'surf', pose: 'surf', gearB: HELD.board });
    const ride = { s(a) { a.k0 = 0; a.k1 = 0; }, u(a) {
      a.vx = 1.4; // (not physics-driven: the stage moves it by vx / vy each frame)
      if (!a.k0) {
        a.y = WY - 3 + Math.round(Math.sin(W.t * 0.12 + a.x * 0.05) * 1.5);
        if ((W.t & 1) === 0) spit(P_SPRAY, a.x - 12, WY - 1, -0.9, -0.7);
        const p = pfs[a.k1]; if (p && a.x > p.x - 30) { a.k0 = 1; a.k1++; a.vy = -4.8; sfx('jump', 4); J.fx.splash(W, a.x, WY, 'water', 0.5); }
      } else { a.vy += GD * 0.7; if (a.y + a.vy >= WY - 3) { a.y = WY - 3; a.k0 = 0; a.vy = 0; J.fx.splash(W, a.x, WY, 'water', 0.6); } }
      return a.x > S.vw + 30;
    } };
    S.run(on(j, seq(ride, remove())), waitFor(j), wait(10));
  });

  // 51. SHADOW CLOAK: tiptoes past the sleeping King, cloaked, and swipes the coin by his nose
  vig('Shadow cloak', 'King Grumble is fast asleep; Jamie throws on the Shadow Cloak and tiptoes right through him like a ghost, freezes when the King stirs, and pinches the coin by his nose.', { calm: true, bg: 'castle', ground: 'castle', tint: 'night' }, () => {
    const GY = S.GY, kx = Math.round(S.vw * 0.66);
    const k = S.foe('king_ko', kx, undefined, { frames: ['king_ko1'], anim: 0, stompable: false, w: 70, h: 40, flip: true });
    k.emote('zzz', 99999);
    k.upd = (a) => { a.sy = ((W.t >> 5) & 1) ? 1.04 : 1; };
    S.coin(kx - 54, GY - 1);
    const j = S.jamie(-20, { variant: 'cloak', gearB: HELD.cape });
    S.run(
      on(j, seq(walk(kx - 110, 0.9), face(1), emote('ts_bang', 30), wait(30), call((a) => { a.alpha = 0.45; W.sparkle(a.x, a.y - 14, 6, ['#8a6ac8', '#3a2a5a']); sfx('cloak', 2); }),
        walk(kx - 12, 0.55), call(() => { k.emote('ts_dots', 70); }), call((a) => { a.emote('ts_drop', 70); }), wait(70), call(() => { k.emote('zzz', 99999); }), wait(20),
        walk(kx + 70, 0.55), call((a) => { a.alpha = 1; W.sparkle(a.x, a.y - 14, 6, ['#8a6ac8', '#ffffff']); sfx('uncloak', 2); }), face(-1), emote('ts_heart', 40), wait(40), face(1), walk(S.vw + 30, 0.9), remove())),
      waitFor(j), wait(10),
    );
  });

  // 52. TINY TONIC: shrinks to squeeze through a mouse-hole under a wall, then pops back to full size
  vig('Tiny tonic', 'A tall wall with only a mouse-hole at the bottom; Jamie sips a Tiny Tonic, shrinks, scampers through the gap and pops back to full size on the other side.', { bg: 'manor', ground: 'manor' }, () => {
    const GY = S.GY, wx = Math.round(S.vw * 0.66);
    for (let r = 1; r < 5; r++) S.block(wx, GY - r * 16, 'hard', { solid: false, autoL: 1 });
    S.coinArc(wx + 30, GY - 4, wx + 90, GY - 4, 4, 0);
    const j = S.jamie(-20, { gearF: HELD.up, upd: tickK2 });
    const shrink = (tiny) => seq(call((a) => { a.sil = '#ffffff'; sfx(tiny ? 'powerdown' : 'powerup', 2); }), wait(4), call((a) => { a.tiny = tiny; a.h = tiny ? 12 : JH; a.sil = ''; W.sparkle(a.x, a.y - 8, 8); }), wait(4), call((a) => { a.sil = '#ffffff'; }), wait(3), set({ sil: '' }), wait(3), call((a) => { a.tiny = !tiny; }), wait(3), call((a) => { a.tiny = tiny; }));
    S.run(
      on(j, seq(walk(wx - 22), wait(10), hop(8), wait(10), emote('ts_q', 40), wait(40), call((a) => { a.str = 'pu_tiny'; a.k2 = 40; a.pose = 'hold'; sfx('click', 2); }), wait(44), set({ pose: '' }), shrink(true), wait(16), walk(wx + 90, 1.3), wait(10), face(-1), wait(10), shrink(false), face(1), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 53. DASH SCARF: air-dashes clean through a cracked wall and a line of coins, then dashes through a pack of foes
  vig('Dash scarf', 'A cracked wall stands in the way; Jamie knocks on it, backs up and air-dashes with the Dash Scarf clean through it and along a line of coins, then dashes straight through a pack of foes.', { bg: 'echo', ground: 'echo' }, () => {
    const GY = S.GY, wx = Math.round(S.vw * 0.36);
    const walls = [0, 1, 2].map((r) => S.block(wx, GY - r * 16, 'cracked'));
    for (let i = 0; i < 6; i++) S.coin(wx + 30 + i * 16, GY - 34);
    const STONE = ['#c8b88a', '#8a7a5a', '#f0e0b0'];
    const foes = [];
    const j = S.jamie(-20, { variant: 'dash' });
    // a dash: kinematic burst of speed that smashes walls and spins foes away (air: from where he is; ground: along the floor)
    const dash = (n) => ({ k: 0, s(a) { this.k = 0; a.pose = 'dash'; this.air = !a.on; if (this.air) { a.phys = false; a.vy = 0; } a.vx = 4.2; a.flip = false; sfx('dash', 2); W.particles.add({ type: 'ring', x: a.x - 6, y: a.y - 14, r0: 3, r1: 14, life: 8, color: '#ffffff' }); }, u(a) {
      this.k++; a.vx = 4.2;
      if ((this.k & 1) === 0) J.fx.trail(W, a.x - 10, a.y - 14 + ((this.k >> 1) % 3) * 4, 'spark');
      for (let i = 0; i < walls.length; i++) { const w = walls[i]; if (w.active && Math.abs(w.x - a.x) < 12) { breakBlock(w, STONE); cam.addTrauma(0.2); W.hitstop(2); } }
      for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (f.active && !f.dying && Math.abs(f.x - a.x) < 12) { killActor(f, 'spin', 1); a.chain++; W.popScore(f.x, f.y - f.h, CHAIN[Math.min(7, a.chain - 1)]); sfx('kick', 2); } }
      if (this.k >= n) { a.vx = 0; a.phys = true; a.pose = ''; return true; }
      return false;
    } });
    S.run(
      on(j, seq(walk(wx - 22), wait(10), emote('ts_q', 40), wait(20), pose('throw', 8), call(() => { for (let i = 0; i < 3; i++) walls[i].bumpT = 6; sfx('bump', 2); }), wait(12), pose('throw', 8), call(() => { walls[0].bumpT = 6; sfx('bump', 2); }), wait(20),
        walk(wx - 90, 1.2), face(1), emote('ts_anger', 30), wait(20), call((a) => { a.vy = -4.6; a.on = null; sfx('jump', 2); }), until((a) => a.vy > -1.8), dash(44), fall(), wait(20))),
      waitFor(j),
      call(() => { for (let i = 0; i < 3; i++) { const f = S.foe(i === 1 ? 'e_acorn' : 'e_tot', S.vw + 20 + i * 22, undefined, { rate: 7 }); if (f) { f.run(walk(-60, 1)); foes.push(f); } } }),
      on(j, seq(face(1), emote('ts_bang', 30), until(() => foes.length && foes[0].x < j.x + 70), pose('crouch', 8), dash(30), wait(10), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 54. GECKO GLOVES: wall-jumps up between two pillars to the gem on top
  vig('Gecko climb', 'A gem glints atop two stone pillars; Jamie wall-jumps back and forth between them with his Gecko Gloves, grabs the gem and leaps down.', { bg: 'falls', ground: 'falls' }, () => {
    const GY = S.GY, px = Math.round(S.vw * 0.8), gap = 34, H = 4, Lp = px - gap / 2 - 8, Rp = px + gap / 2 + 8;
    for (let r = 0; r < H; r++) { S.block(Lp, GY - r * 16, 'hard', { solid: r === H - 1, autoL: 1 }); S.block(Rp, GY - r * 16, 'hard', { solid: r === H - 1, autoL: 1 }); }
    S.item('gem2', Rp, GY - H * 16, { phys: false, autoL: 1, onGet: () => sfx('gem', 2) });
    const j = S.jamie(-20, { variant: 'gecko' });
    const L = px - gap / 2 + 6, Rx = px + gap / 2 - 6;
    const kick = (x, y) => seq(call((a) => { a.flip = x < a.x; a.pose = 'jump'; sfx('jump', 6); }), glide(x, y, 12, 2), call((a) => { a.pose = 'wall'; a.flip = x > px; W.dust(x + (x > px ? 6 : -6), y - 10, 2); }), wait(10));
    S.run(
      on(j, seq(walk(px), face(1), emote('ts_q', 30), wait(30), kick(L, GY - 14), kick(Rx, GY - 30), kick(L, GY - 46), call((a) => { a.phys = true; a.pose = ''; a.on = null; }), jump(Rp, GY - H * 16, 8),
        pose('win', 40), thumbs(30), jump(Rp + 34, 'floor', 10), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 55. LANTERN: a pitch-dark cave; the lantern light catches a Peeper creeping up behind him
  vig('Lantern and peeper', 'Deep in a dark cave Jamie\'s lantern lights a little circle; a Peeper creeps up behind him, freezing whenever he looks round, until he turns and shines the light right on it.', { bg: 'cave', ground: 'cave', tint: 'gloom' }, () => {
    const j = S.jamie(-20, { variant: 'lantern', gearF: GEAR.lantern });
    const PEEP = framesOf('ed_peeper');
    const pp = S.foe('ed_peeper', -70, undefined, { rate: 10, stompable: false, layer: 1, flip: false });
    let R0 = 44;
    S.under = (ctx) => { ctx.fillStyle = 'rgba(6,4,16,0.88)'; J.pxIris(ctx, j.x + (j.flip ? -8 : 8), j.y - 14, R0 + ((W.t >> 3) & 1)); };
    const creep = { s() {}, u(a) {
      if (j.flip) { a.vx = 0; a.frames = null; a.frame = 'ed_peeper_shy1'; } else { a.frame = ''; a.frames = PEEP; a.vx = j.x - a.x > 48 ? 1.3 : 0; }
      return false;
    } };
    S.run(
      on(pp, creep),
      on(j, seq(walk(Math.round(S.vw * 0.3), 0.8), wait(10), face(-1), emote('ts_q', 40), wait(30), face(1), walk(Math.round(S.vw * 0.46), 0.8), wait(20), face(-1), emote('ts_dots', 40), wait(36), face(1), walk(Math.round(S.vw * 0.6), 0.8), wait(30),
        call((a) => { a.flip = true; R0 = 74; sfx('bump', 2); }), emote('ts_bang', 40), call(() => { pp.cmd = null; pp.vx = 0; pp.frames = null; pp.frame = 'ed_peeper_shy1'; pp.emote('ts_bang', 40); }), wait(50),
        call(() => { pp.frame = ''; pp.frames = PEEP; pp.flip = true; pp.vx = -2.2; pp.cull = true; }), wait(40), call(() => { R0 = 44; }), face(1), walk(S.vw + 30, 0.9), remove())),
      waitFor(j), wait(10),
    );
  });

  // 56. FROST MINT: freezes a crab solid, hops on and rides the skidding ice block through a line of foes
  vig('Ice block ride', 'Jamie freezes a crab into a block of ice with a Frost Mint, hops on top and rides the skidding ice block straight through a line of foes.', { bg: 'snow', ground: 'snow', amb: 'snow' }, () => {
    const line = [0, 1, 2].map((i) => S.foe(i === 1 ? 'e_penguin' : 'e_tot', Math.round(S.vw * 0.72) + i * 24, undefined, { rate: 10, anim: 2, flip: true }));
    const crab = S.foe('e_crab', Math.round(S.vw * 0.42), undefined, { rate: 8 });
    const j = S.jamie(-20, { variant: 'frost' });
    let cube = null;
    const ICEO = { sx: 1.4, sy: 1.1 };
    const freeze = (b) => { b.cmd = null; b.vx = 0; b.anim = 0; b.stompable = false; b.solid = true; b.w = 20; b.h = 16; cube = b; b.gearF = (ctx, o, X, Y) => spr(ctx, 'icecube', X, Y + 1, false, 0.75, ICEO); W.sparkle(b.x, b.y - 8, 8, ['#ffffff', '#8ee0ff']); sfx('freeze', 2); };
    S.run(
      on(crab, forever(seq(walk(Math.round(S.vw * 0.38), 0.5), walk(Math.round(S.vw * 0.46), 0.5)))),
      on(j, seq(walk(Math.round(S.vw * 0.2)), face(1), wait(20), pose('throw', 10), call((a) => { missile(a.x + 8, a.y - 12, { name: 'iceshard', vx: 3, hit: freeze, cols: ['#ffffff', '#8ee0ff'] }); sfx('ice', 3); }))),
      until(() => cube), wait(30), on(j, seq(walk(() => cube.x - 30), wait(10), jump(() => cube.x, () => cube, 14), wait(16), set({ pose: 'surf' }), call(() => {
        cube.vx = 2.2; sfx('kick', 2); W.dust(cube.x - 10, cube.y, 4, -1);
        cube.upd = (a) => {
          for (let i = 0; i < line.length; i++) { const f = line[i]; if (f && f.active && !f.dying && Math.abs(f.x - a.x) < 16) { killActor(f, 'spin', 1); a.chain = (a.chain | 0) + 1; W.popScore(f.x, f.y - f.h, CHAIN[a.chain - 1]); sfx('kick', 2); } }
          if (a.x > S.vw + 40) despawn(a);
          if ((W.t & 3) === 0) spit(P_ICE, a.x - 10, a.y - 2);
        };
      }), wait(40), emote('ts_heart', 60), until((a) => a.x > S.vw + 24), remove())),
      waitFor(j), wait(10),
    );
  });

  // 57. FLAME PEPPER: a stream of bouncing fireballs pops a column of foes one after another
  vig('Fireball volley', 'Fired up by a Flame Pepper, Jamie flings a stream of bouncing fireballs that pop a column of marching foes one after another.', { bg: 'lava', ground: 'castle', amb: 'embers' }, () => {
    const foes = ['e_tot', 'e_wisp', 'e_acorn', 'e_tot', 'e_wisp', 'e_tot'].map((k, i) => { const f = S.foe(k, S.vw + 10 + i * 30, undefined, { rate: 8 }); if (f) f.run(walk(-60, 0.55)); return f; });
    const j = S.jamie(-20, { variant: 'flame' });
    const shot = seq(pose('throw', 6), call((a) => { missile(a.x + 8, a.y - 14, { name: 'fireball0', frames: ['fireball0', 'fireball1'], vx: 2.8, vy: 1, gm: 0.6, bounce: 2.6, trail: 'fire', cols: ['#ff8a20', '#ffe070'] }); sfx('fire', 4); }), wait(16));
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.14)), face(1), until(() => foes[0].x < S.vw * 0.84), rep(8, shot), until(() => !anyAlive(foes) || anyNear(foes, j.x, 30)), wait(20), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // a command built when it starts (for targets that only exist once the vignette is running)
  const lazy = (fn) => ({ s(a) { this.c = fn(); this.c.s(a); }, u(a) { return this.c.u(a); } });
  // walk to each loose pickup on the ground (items with physics) until none are left
  const fetchItems = (sp = 1.6) => ({ s() {}, u(a) {
    let best = null;
    for (let i = 0; i < LIST.length; i++) { const c = LIST[i]; if (c.active && c.kind === 'item' && c.phys && !c.noGet && (!best || Math.abs(c.x - a.x) < Math.abs(best.x - a.x))) best = c; }
    if (!best) { a.vx = 0; return true; }
    a.vx = best.x > a.x ? sp : -sp; a.flip = a.vx < 0;
    return false;
  } });

  // 58. VANISHING BRIDGE: a bridge builds itself under his feet over a lava pit and crumbles behind him
  vig('Vanishing bridge', 'Jamie strolls out over a lava pit on a bridge that builds itself one block ahead of his feet and crumbles away behind him, hopping a leaping lava bubble halfway.', { bg: 'ashen', ground: 'ashen', water: 'lava', amb: 'embers' }, () => {
    const GY = S.GY, g0 = Math.round(S.vw * 0.26), g1 = Math.round(S.vw * 0.74), mid = Math.round((g0 + g1) / 2);
    S.gap0 = g0; S.gap1 = g1;
    S.coinArc(g0 + 30, GY - 14, mid - 40, GY - 14, 3, 0); S.coinArc(mid + 34, GY - 14, g1 - 24, GY - 14, 3, 0);
    const j = S.jamie(-20);
    const blocks = []; let nx = g0 + 8;
    S.task({ s() {}, u() {
      if (nx < g1 && j.x + 34 > nx - 8) { const b = fadeBlock(nx, GY + 16, 'hard', 6); if (b) { b.theme = 'obsidian'; blocks.push(b); } nx += 16; }
      for (let i = 0; i < blocks.length; i++) { const b = blocks[i]; if (!b.k1 && b.alpha >= 1 && b.x < j.x - 30) { b.k1 = 1; vanish(b, 12); W.particles.burst(b.x, b.y - 4, 3, { type: 'ember', color: ['#ff8a2a', '#ffe070'], speed: 0.8, angle: Math.PI / 2, spread: 1, life: 30 }); } }
      return false;
    } });
    const pod = S.prop('fireball0', mid + 20, GY + 24, { frames: ['fireball0', 'fireball1'], frame: '', rate: 3, anim: 2, hide: true, scale: 2, logo: false, plat: false, lands: false });
    const leap = seq(call((a) => { a.hide = false; a.y = GY + 24; a.phys = true; a.gm = 0.5; a.vy = -4.2; a.trail = 'fire'; J.fx.splash(W, a.x, GY + 6, 'lava', 0.6); sfx('fire', 4); }),
      until((a) => a.vy > 0 && a.y > GY + 20), call((a) => { a.hide = true; a.phys = false; a.vy = 0; a.trail = ''; J.fx.splash(W, a.x, GY + 6, 'lava', 0.5); }));
    S.run(
      on(j, seq(walk(mid - 34, 0.9), face(1))), waitFor(j), on(pod, leap), on(j, emote('ts_bang', 30)), waitFor(pod), wait(20),
      on(j, seq(jump(mid + 30, GY, 18), walk(g1 + 30, 0.9), face(-1), wait(30), emote('ts_drop', 40), wait(30), face(1), exit(1))),
      wait(60), on(pod, leap), waitFor(j), wait(10),
    );
  });

  // 59. BLOCK RHYTHM: two sets of blocks blink in and out on the beat over a gap; he hops across in time
  vig('Block rhythm', 'Over a bottomless gap two sets of blocks blink in and out on the beat; Jamie waits for the rhythm and hops across in time, grabbing the coin above each block.', { bg: 'mothership', ground: 'mothership' }, () => {
    const GY = S.GY, n = 6, sp = 34, g0 = Math.round(S.vw * 0.2), xs = [], blocks = [];
    for (let k = 0; k < n; k++) xs.push(g0 + 20 + k * sp);
    const g1 = xs[n - 1] + 24;
    S.gap0 = g0; S.gap1 = g1;
    for (let k = 0; k < n; k++) { const on = (k & 1) === 0; blocks.push(S.block(xs[k], GY + 16, 'p2_note', { alpha: on ? 1 : 0, solid: on })); S.coin(xs[k], GY - 18, { k0: k * 5 }); }
    let ph = 0;
    const beat = { k: 0, s() {}, u() {
      if (++this.k >= 48) {
        this.k = 0; ph ^= 1;
        for (let k = 0; k < n; k++) { const b = blocks[k]; if ((k & 1) === ph) { b.fadeV = 1 / 5; b.solid = true; W.sparkle(b.x, b.y - 8, 3); } else b.fadeV = -1 / 5; }
        sfx('click', 4);
      }
      return false;
    } };
    S.task(beat);
    const j = S.jamie(-20);
    // hop onto block k just as the next beat brings it in
    const hopTo = (k) => seq(until(() => beat.k === 40 && ph === ((k & 1) ^ 1)), jump(xs[k], GY, 10));
    const hops = []; for (let k = 0; k < n; k++) hops.push(hopTo(k));
    S.run(
      on(j, seq(walk(g0 - 10), wait(10), emote('ts_note', 40), ...hops, until(() => beat.k === 40), jump(g1 + 20, GY, 10), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 60. METEOR SHOWER: meteor critters streak down and thud in, dizzy; he stomps along the dazed line
  vig('Meteor shower', 'Meteor critters streak down out of the night sky and thud into the ground, dizzy; Jamie stomps along the whole dazed line, and each one pops a coin.', { bg: 'comet', ground: 'comet' }, () => {
    const GY = S.GY, XS = [0.34, 0.48, 0.62, 0.76, 0.9], mets = [];
    const j = S.jamie(-20);
    const coinPop = (f) => { const c = S.coin(f.x, f.y - 16, { phys: true, lands: false, vy: -4.6, popT: 26 }); if (c) c.gm = 0.75; S.coins++; };
    const drop = (x, d) => seq(wait(d), call(() => {
      const m = S.foe('ed_meteor', Math.round(x + 46), -30, { phys: true, on: null, lands: true, logo: false, frames: null, frame: 'ed_meteor_fall', vx: -1.3, vy: 2.5, autoL: 1, trail: 'fire', stompable: false, flip: true, h: 20 });
      if (!m) return;
      m.onLand = (a) => { a.vx = 0; a.trail = ''; a.frame = 'ed_meteor_dizzy'; a.stompable = true; a.emote('ts_star', 9999); cam.addTrauma(0.18); J.fx.shockwave(W, a.x, GY - 2, 16); W.dust(a.x, GY, 6); sfx('thud', 4); };
      m.onStomp = coinPop;
      mets.push(m);
    }));
    const drops = []; for (let i = 0; i < XS.length; i++) drops.push(drop(S.vw * XS[i], i ? 26 : 30));
    const landed = () => { if (mets.length < XS.length) return false; for (let i = 0; i < mets.length; i++) if (!mets[i].stompable) return false; return true; };
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.16)), face(1))), ...drops, until(landed), wait(20), on(j, seq(emote('ts_bang', 30), wait(20),
        run(Math.round(S.vw * 0.22)), ...XS.map((x, i) => lazy(() => stomp(mets[i], i ? 10 : 14))), fall(), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 61. POPCORN RAIN: popcorn puffs pour down and bounce; he chains stomps across them up to a 1UP
  vig('Popcorn rain', 'A shower of popcorn puffs pours down from the sky and bounces all over the ground; Jamie stomps from one to the next without touching down until the combo tops out in a 1UP.', { bg: 'choco', ground: 'choco' }, () => {
    const GY = S.GY, N = 9, pops = [];
    for (let i = 0; i < N; i++) {
      const x = Math.round(S.vw * (0.3 + i * 0.068));
      const p = S.foe('ts_pop', x, -20 - i * 26, { phys: true, on: null, lands: true, logo: false, rate: 10, autoL: 1, w: 12, h: 12, flat: 'ts_pop_flat', flip: (i & 1) === 1 });
      if (!p) continue;
      p.onLand = (a, w, v) => { if (v > 3) { W.dust(a.x, GY, 2); sfx('pop', 6); } a.vy = -(1.6 + S.r(0, 1.4)); a.on = null; a.vx = 0; };
      pops.push(p);
    }
    const j = S.jamie(-20);
    const chain = pops.map((p) => stomp(p, 10));
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.17)), face(1))), wait(150), on(j, seq(emote('ts_bang', 30), wait(20), ...chain, fall(), pose('win', 40), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 62. SHELL SHOWER: shells rain down and clatter; he hops on one, then kicks it skidding into the rest
  vig('Shell shower', 'Shells rain out of the sky and clatter onto the sea floor; Jamie hops onto one, then kicks it skidding along to bowl over the rest (and a crab) for a big combo.', { bg: 'coral', ground: 'coral', amb: 'bubbles' }, () => {
    const GY = S.GY, shells = [];
    const XS = [0.42, 0.56, 0.68, 0.8, 0.9];
    for (let i = 0; i < XS.length; i++) {
      const s = S.prop('ts_shell1', Math.round(S.vw * XS[i]), -20 - i * 30, { frames: ['ts_shell1', 'ts_shell2'], frame: '', rate: 3, anim: 2, phys: true, on: null, lands: true, logo: false, autoL: 1, w: 16, h: 11 });
      if (!s) continue;
      s.onLand = (a, w, v) => { if (v > 2) { a.vy = -2; a.on = null; W.dust(a.x, GY, 3); sfx('bump', 6); } else { a.anim = 0; a.frames = null; a.frame = 'ts_shell1'; } };
      shells.push(s);
    }
    const crab = S.foe('e_crab', Math.round(S.vw * 0.74), undefined, { rate: 8 });
    crab.run(forever(seq(walk(Math.round(S.vw * 0.7), 0.4), walk(Math.round(S.vw * 0.78), 0.4))));
    const j = S.jamie(-20);
    const k0 = shells[0];
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.22)), face(1))), wait(150), call(() => { k0.solid = true; }),
      on(j, seq(run(k0.x - 40), jump(() => k0.x, k0, 16), wait(24), jump(k0.x - 18, 'floor', 8), face(1), wait(10), pose('throw', 8), call(() => {
        k0.solid = false; k0.frames = ['ts_shell1', 'ts_shell2']; k0.frame = ''; k0.anim = 2; k0.rate = 2; k0.vx = 3.6; sfx('kick', 2); W.particles.add({ type: 'pow', x: k0.x - 6, y: k0.y - 6, size: 2, color: '#ffffff' });
        k0.upd = (a) => {
          for (let i = 0; i < LIST.length; i++) { const b = LIST[i]; if (b === a || !b.active || b.dying || (b !== crab && shells.indexOf(b) < 0) || Math.abs(b.x - a.x) > 14) continue; killActor(b, 'spin', 1); a.chain++; W.popScore(b.x, b.y - b.h, CHAIN[Math.min(7, a.chain - 1)]); sfx('kick', 2); const c = S.coin(b.x, b.y - 16, { phys: true, lands: false, vy: -4.6, popT: 26 }); if (c) c.gm = 0.75; }
          if (a.x > S.vw + 30) despawn(a);
        };
      }), wait(70), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 63. GEM HUNT: faint glints mark four hidden gems; he finds each a different way
  vig('Gem hunt', 'Four gems are hidden around a gloomy lair, each marked by a faint glint: Jamie bonks a block for one, digs one out of the ground, stomps a guard for another and leaps for the last, then they circle him in triumph.', { bg: 'lair', ground: 'lair' }, () => {
    const GY = S.GY, X1 = Math.round(S.vw * 0.24), X2 = Math.round(S.vw * 0.42), X4 = Math.round(S.vw * 0.86);
    const got = [];
    const gemGet = (g) => { got.push(g.frame); sfx('gem', 2); };
    const blk = S.block(X1, GY - 36, 'lucky');
    blk.onBump = (b) => { S.item('gem1', b.x, b.y - 16, { vy: -4, vx: 1, lands: true, logo: false, onGet: gemGet, cols: ['#ffffff', '#9be466', '#4cb43a'] }); };
    const high = S.item('gem3', X4, GY - 52, { phys: false, autoL: 1, onGet: gemGet, cols: ['#ffffff', '#ff9ad8', '#d84a9a'] });
    const guard = S.foe('e_wisp', Math.round(S.vw * 0.68), undefined, { rate: 8 });
    guard.run(forever(seq(walk(Math.round(S.vw * 0.62), 0.5), walk(Math.round(S.vw * 0.74), 0.5))));
    guard.onStomp = (f) => { S.item('gem2', f.x, f.y - 12, { vy: -3.4, lands: true, logo: false, onGet: gemGet, cols: ['#ffffff', '#ffe27a', '#ff9a2a'] }); };
    // glints over the hiding places
    const spots = [[X1, GY - 60], [X2, GY - 4], [0, 0], [X4, GY - 60]];
    S.task(forever(seq(wait(30), call(() => { for (let i = 0; i < 4; i++) { const p = spots[i]; if (i === 2) { if (guard.active && !guard.dying) J.fx.glint(W, guard.x, guard.y - 20, 0.6); } else if ((i === 0 && blk.look === 'lucky') || (i === 1 && !S.sig.dug) || (i === 3 && high.active)) J.fx.glint(W, p[0], p[1], 0.6); } }))));
    const j = S.jamie(-20);
    const dig = seq(face(1), pose('crouch', 6), call(() => { W.dust(X2 + 4, GY, 4, 1); sfx('step', 4); }), pose('crouch', 10), call(() => { W.dust(X2 + 4, GY, 4, 1); }), pose('crouch', 10),
      call(() => { S.sig.dug = 1; J.fx.poof(W, X2 + 6, GY - 2, 0.6, ['#8a7a6a', '#c8b8a8']); S.item('gem0', X2 + 6, GY - 2, { vy: -3.6, lands: true, logo: false, onGet: gemGet }); sfx('pop', 3); }), wait(20));
    // the four gems in a little crown circling over his head
    const crown = S.fn((ctx, a) => {
      if (!a.k0 || !j.active) return;
      for (let i = 0; i < got.length; i++) { const an = W.t * 0.08 + i * Math.PI / 2; spr(ctx, got[i], Math.round(j.x + Math.cos(an) * 16), Math.round(j.y - 34 + Math.sin(an) * 5)); }
    }, { layer: 2 });
    S.run(
      on(j, seq(walk(X1), face(1), emote('ts_q', 30), wait(20), bump(blk), wait(30), fetchItems(), walk(X2 - 6), emote('ts_q', 30), wait(20), dig, fetchItems(),
        run(Math.round(S.vw * 0.5)), stomp(guard, 14), fall(), wait(10), fetchItems(),
        run(X4), wait(10), hop(36), fall(), wait(10), call(() => { crown.k0 = 1; W.sparkle(j.x, j.y - 34, 12); sfx('powerup', 2); }), pose('win', 60), thumbs(40), call(() => { crown.k0 = 0; }), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 64. TUG OF WAR: Jamie vs three acorn soldiers; back and forth, until he lets go
  vig('Tug of war', 'Jamie and a team of three acorn soldiers heave on a rope over a marker flag, back and forth, until Jamie gets an idea and simply lets go: they tumble away head over heels.', { bg: 'bone', ground: 'bone' }, () => {
    const GY = S.GY, cx = Math.round(S.vw * 0.5);
    const acorns = [0, 1, 2].map((i) => S.foe('e_acorn', cx + 36 + i * 18, undefined, { rate: 6, anim: 2, flip: true }));
    const AX = [cx + 36, cx + 54, cx + 72];
    const j = S.jamie(cx - 40, { pose: 'skid' });
    let pull = 0, slack = 0;
    // the rope: from his hands to the last soldier, sagging a little, with the marker flag at the middle
    S.fn((ctx) => {
      if (!j.active || slack > 30) return;
      const x0 = Math.round(j.x + 6), x1 = Math.round(acorns[2].x), y0 = Math.round(j.y - 12), y1 = GY - 10, sag = slack ? 3 + slack : 1;
      ctx.fillStyle = '#c8955a';
      for (let x = x0; x <= x1; x++) { const u = (x - x0) / Math.max(1, x1 - x0); ctx.fillRect(x, Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag), 1, 1); }
      const mx = Math.round((x0 + x1) / 2); spr(ctx, 'ts_flag', mx, Math.round((y0 + y1) / 2 + sag) + 18);
    }, { layer: 2 });
    // positions follow the tug; whoever is being dragged kicks up dust
    S.task({ s() {}, u() {
      if (!slack) { j.x = cx - 40 + pull; for (let i = 0; i < 3; i++) if (acorns[i].active && !acorns[i].dying) acorns[i].x = AX[i] + pull; }
      else slack++;
      return false;
    } });
    const tug = (to, n) => ({ k: 0, s() { this.k = 0; this.p0 = pull; }, u() { this.k++; const np = this.p0 + (to - this.p0) * J.ease.inOutSine(Math.min(1, this.k / n)); if ((W.t & 3) === 0 && Math.abs(np - pull) > 0.05) W.dust(np > pull ? j.x + 4 : acorns[2].x + 6, GY, 1, np > pull ? 1 : -1); pull = np; return this.k >= n; } });
    S.run(
      wait(30), tug(14, 60), on(j, emote('ts_drop', 40)), tug(18, 30), tug(-10, 50), tug(-6, 20), tug(-14, 40), tug(10, 40), tug(6, 16), tug(12, 20), on(j, emote('ts_bang', 30)), wait(30),
      call(() => { slack = 1; j.pose = 'hurt'; j.vy = -2; j.vx = -0.8; j.on = null; sfx('whoosh', 2); for (let i = 0; i < 3; i++) { const a = acorns[i]; killActor(a, 'spin', 1); W.popScore(a.x, a.y - a.h, CHAIN[i]); } }),
      wait(30), on(j, seq(set({ pose: '', vx: 0 }), wait(10), pose('win', 30), thumbs(40), exit(-1))), waitFor(j), wait(10),
    );
  });

  // 65. ENEMY TOWER: a wobbling tower of foes waddles in; he stomps it from the top down
  vig('Enemy tower', 'A wobbling tower of four mushroom foes waddles in; Jamie leaps to the top and stomps his way down it, bouncing off each in turn for a rising combo.', { bg: 'graveyard', ground: 'graveyard', tint: 'dusk' }, () => {
    const GY = S.GY, H = 17;
    const base = S.foe('e_tot', S.vw + 20, undefined, { rate: 9 });
    base.run(walk(Math.round(S.vw * 0.74), 0.6));
    const tower = [base];
    for (let i = 1; i < 4; i++) {
      const f = S.foe('e_tot', S.vw + 20, GY - i * H, { follow: base, fox: 0, foy: -i * H, rate: 9, anim: 2, flip: true });
      if (f) { const k = i; f.upd = (a) => { a.fox = Math.round(Math.sin(W.t * 0.09 + k) * k * 0.8); }; tower.push(f); }
    }
    const j = S.jamie(-20);
    const down = []; for (let i = tower.length - 1; i >= 0; i--) down.push(stomp(tower[i], i === tower.length - 1 ? 12 : 6));
    S.run(
      on(j, seq(walk(Math.round(S.vw * 0.24)), face(1))), waitFor(base), wait(10), on(j, seq(emote('ts_q', 40), wait(30), run(() => base.x - 44), ...down, fall(), pose('win', 30), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 66. SECRET BLOCK: a jump at thin air reveals a hidden block and a 1UP that he chases down
  vig('Secret block', 'Jamie stops at an empty-looking spot and jumps at thin air: the first try finds nothing, the second reveals a hidden block that pops a 1UP mushroom, and he chases it down.', { bg: 'jungle', ground: 'jungle', tint: 'dawn' }, () => {
    const GY = S.GY, bx = Math.round(S.vw * 0.3);
    const hb = S.block(bx, GY - 36, 'lucky', { alpha: 0, solid: false });
    let it = null;
    hb.onBump = (b) => {
      b.alpha = 1; b.solid = true; W.sparkle(b.x, b.y - 8, 10); sfx('secret', 2);
      it = S.item('pu_1up', b.x, b.y, { phys: false, noGet: true, layer: 1 });
      if (it) it.run(glide(b.x, b.y - 16, 24, 0), call((a) => { a.layer = 2; a.phys = true; a.on = null; a.lands = true; a.logo = false; a.noGet = false; a.vx = 1.6; }));
    };
    const chase = { s() {}, u(a) { if (!it || !it.active) { a.vx = 0; return true; } a.vx = it.x > a.x ? 2.4 : -2.4; a.flip = a.vx < 0; return false; } };
    const j = S.jamie(-20);
    S.run(
      on(j, seq(walk(bx - 40), wait(20), emote('ts_q', 40), wait(20), hop(26), wait(16), emote('ts_dots', 40), wait(30), walk(bx, 0.7), wait(16), face(-1), wait(16), face(1), wait(10), bump(hb), emote('ts_bang', 24), wait(36), chase,
        call((a) => { W.popText(a.x, a.y - 36, '1UP', '#9be466'); sfx('oneup', 2); }), pose('win', 40), thumbs(40), exit(1))),
      waitFor(j), wait(10),
    );
  });

  // 67. COIN RAIN: coins pour from the sky; he dashes back and forth catching them; a 10-coin streak is a 1UP
  vig('Coin rain', 'Coins pour out of the sky; Jamie dashes back and forth to catch each one before it lands, and a ten-coin streak earns a 1UP.', { bg: 'throne', ground: 'throne' }, () => {
    const GY = S.GY, N = 12;
    let streak = 0, spawned = 0;
    const onGet = (c) => { streak++; W.popScore(c.x, c.y - 16, streak); if (streak === 10) { W.popText(c.x, c.y - 30, '1UP', '#9be466'); sfx('oneup', 2); } };
    const XS = [0.42, 0.5, 0.45, 0.55, 0.48, 0.58, 0.52, 0.6, 0.54, 0.62, 0.86, 0.3];
    S.task(seq(wait(60), rep(N, seq(wait(28), call(() => {
      const c = S.coin(Math.round(S.vw * XS[spawned]), -12, { phys: true, on: null, lands: true, logo: false, gm: 0.35, maxf: 2.2, autoL: 1, onGet });
      if (c) c.onLand = (a) => { W.sparkle(a.x, a.y - 7, 4, ['#ffe27a', '#c0701c']); despawn(a); streak = 0; };
      spawned++;
    })))));
    const j = S.jamie(-20);
    // chase the coin that is lowest (closest to landing)
    const catcher = { s() {}, u(a) {
      let best = null;
      for (let i = 0; i < LIST.length; i++) { const c = LIST[i]; if (c.active && c.kind === 'coin' && c.phys && (!best || c.y > best.y)) best = c; }
      if (!best) { a.vx = 0; return spawned >= N; }
      const d = best.x - a.x; a.vx = Math.abs(d) < 2 ? 0 : d > 0 ? 2.4 : -2.4; if (a.vx) a.flip = a.vx < 0;
      return false;
    } };
    S.run(on(j, seq(walk(Math.round(S.vw * 0.3)), catcher, wait(10), pose('win', 30), thumbs(40), exit(1))), waitFor(j), wait(10));
  });

  // @@MORE@@

  // ======================= DIRECTOR =======================
  const D = { order: [], pos: 0, mode: 'idle', fade: 0, fadeN: 30, outT: 0, waitT: 0, first: true, hold: false, start: -1, count: 0, vw: 0, vh: 0, menu: false, next: -1 };
  TS.stats = D;
  const shuffle = (arr, rnd) => { for (let i = arr.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); const t = arr[i]; arr[i] = arr[k]; arr[k] = t; } return arr; };
  function buildOrder() {
    const idx = VIGS.map((v, i) => i);
    if (D.start >= 0) { D.order = idx.slice(D.start).concat(idx.slice(0, D.start)); return; }
    D.order = shuffle(idx.filter((i) => i !== 0), Math.random);
    if (D.first) D.order.unshift(0);
  }
  function nextIndex(calmOnly) {
    for (let tries = 0; tries < VIGS.length * 2; tries++) {
      if (D.pos >= D.order.length) { const keepStart = D.start; D.start = -1; D.first = false; buildOrder(); D.start = keepStart >= 0 ? -1 : -1; D.pos = 0; }
      const i = D.order[D.pos++], v = VIGS[i];
      if (calmOnly && !v.calm) continue;
      if (v.logo && !(ui.logoPos)) continue;
      return i;
    }
    return 0;
  }
  // set up vignette i: scenery (dissolving from the last one), actors, script
  function startVig(i) {
    const v = VIGS[i];
    for (let k = 0; k < LIST.length; k++) LIST[k].active = false;
    LIST.length = 0; W.ents.length = 0; W.wind = 0; W.slow = 0; W.stopT = 0;
    copyVis(PREV, VIS);
    VIS.bg = v.bg; VIS.ground = v.ground; VIS.water = v.water; VIS.tint = v.tint; VIS.sv = v.sv; VIS.gv = v.gv; VIS.gx = 0;
    if (PREV.bg !== VIS.bg) VIS.scroll = 0;
    D.fade = D.count > 0 && (PREV.bg !== VIS.bg || PREV.ground !== VIS.ground || PREV.tint !== VIS.tint || PREV.water !== VIS.water) ? D.fadeN : 0;
    S.i = i; S.v = v; S.t = 0; S.sig = {}; S.coins = 0; S.gap0 = 0; S.gap1 = 0; S.dark = 0; S.spot = null; S.overlay = null; S.under = null;
    S.vw = J.view.w; S.vh = J.view.h; S.GY = S.vh - 34; S.cx = Math.round(S.vw / 2);
    S.rnd = J.rng(1009 + v.seed * 7919);
    D.vw = S.vw; D.vh = S.vh;
    scanStages();
    if (v.logo && !stages.R) { D.mode = 'idle'; return false; }
    const bgDef = J.bg.STYLES[v.bg];
    let amb = v.amb;
    if (amb === null) { try { amb = J.bg.get(v.bg).particles || ''; } catch (e) { amb = ''; } }
    AMB.set(amb === 'stars' || amb === 'sparkle' || amb === 'dust' || amb === 'motes' || amb === 'pollen' || amb === 'spores' ? amb : amb);
    void bgDef;
    ROOT.reset(); ROOT.active = true;
    v.setup(S);
    VIS.gap0 = S.gap0; VIS.gap1 = S.gap1;
    if (D.count > 0 && (PREV.gap0 !== VIS.gap0 || PREV.gap1 !== VIS.gap1)) D.fade = D.fadeN;
    D.mode = 'play'; D.count++;
    return true;
  }
  function endVig() { D.mode = 'out'; D.outT = 0; }

  // ======================= ENTER / UPDATE / DRAW =======================
  const ENV0 = { t: 0, vw: 426, vh: 240, menuOpen: false, menuBox: null, promptY: 0 };
  let env = ENV0;
  TS.enter = (e) => {
    env = e || ENV0;
    const q = J.params || new URLSearchParams(location.search);
    if (q.get('show') !== null && D.start < 0 && D.count === 0) { D.start = J.clamp(+q.get('show') | 0, 0, VIGS.length - 1); D.hold = q.get('hold') === '1'; }
    for (let k = 0; k < LIST.length; k++) LIST[k].active = false;
    LIST.length = 0; ROOT.cmd = null;
    W.particles.clear(); WB.particles.clear();
    if (!D.order.length) { buildOrder(); D.pos = 0; }
    D.mode = 'idle'; D.waitT = 0;
  };
  function pickAndStart() {
    const calm = !!env.menuOpen;
    let i;
    if (D.hold && D.start >= 0) i = D.start;
    else i = nextIndex(calm);
    const v = VIGS[i];
    if (v.logo && !logoReady()) { // the logo is still dropping in: wait for it (or play something else)
      if (++D.waitT < 90 || !ui.logoPos) { D.pos--; if (D.pos < 0) D.pos = 0; return; }
    }
    D.waitT = 0;
    if (!startVig(i)) D.mode = 'idle';
  }
  function step() {
    W.t++; S.t++;
    if (D.mode === 'idle') { pickAndStart(); if (D.mode !== 'play') return; }
    if (J.view.w !== D.vw || J.view.h !== D.vh) { startVig(S.i); }
    // the menu opened over a busy vignette: wrap it up and go to a calm one
    if (env.menuOpen && D.mode === 'play' && S.v && !S.v.calm) endVig();
    VIS.scroll += VIS.sv; VIS.gx += VIS.gv;
    if (D.fade > 0) D.fade--;
    if (W.fl.t > 0) W.fl.t--;
    cam.step(W.t);
    if (W.stopT > 0) W.stopT--;
    else {
      for (let i = 0; i < LIST.length; i++) { const a = LIST[i]; a.px = a.x; a.py = a.y; }
      // the vignette's own script, then every actor's
      if (D.mode === 'play' && ROOT.cmd && ROOT.cmd.u(ROOT)) { ROOT.cmd = null; }
      for (let i = 0; i < LIST.length; i++) { const a = LIST[i]; if (a.active && a.cmd && !a.dying) { if (a.cmd.u(a)) a.cmd = null; } }
      for (let i = 0; i < LIST.length; i++) { const a = LIST[i]; if (a.active && a.upd) a.upd(a, S); }
      for (let i = 0; i < LIST.length; i++) { const a = LIST[i]; if (a.active && !(a.on && typeof a.on === 'object')) physics(a); }
      for (let i = 0; i < LIST.length; i++) { const a = LIST[i]; if (a.active && a.on && typeof a.on === 'object') physics(a); }
      for (let i = 0; i < LIST.length; i++) { const a = LIST[i]; if (a.active && !a.dying) interact(a); }
      for (let i = 0; i < LIST.length; i++) { const a = LIST[i]; if (a.active) tickActor(a); }
      let w = 0; for (let i = 0; i < LIST.length; i++) if (LIST[i].active) LIST[w++] = LIST[i];
      LIST.length = w;
    }
    W.particles.update(); WB.particles.update(); AMB.update();
    for (let i = W.ents.length - 1; i >= 0; i--) { W.ents[i].update(); if (W.ents[i].dead) W.ents.splice(i, 1); }
    if (D.mode === 'play' && (!ROOT.cmd || S.t > S.v.max)) endVig();
    if (D.mode === 'out') {
      D.outT++;
      for (let i = 0; i < LIST.length; i++) LIST[i].alpha = Math.min(LIST[i].alpha, 1 - D.outT / 12);
      if (D.outT >= 12 || !LIST.length) { D.mode = 'idle'; }
    }
  }
  TS.update = (e) => {
    env = e || env;
    const MR = Math.random, AP = J.audio.play;
    Math.random = S.fxr || MR; playReal = AP; J.audio.play = quietPlay;
    try {
      if (W.slow > 0) { W.slow--; if (W.slow & 1) step(); } else step();
    } finally { Math.random = MR; J.audio.play = AP; playReal = null; }
  };
  // seeded randomness for effects too, so a vignette plays out the same every time
  S.fxr = J.rng(4242);

  // autoL actors (things in the sky) pass behind the logo while they overlap it, so they never cover the name
  const behindLogo = (a) => { const L = ui.logoPos; if (!L) return false; const top = a.y - a.h - (a.autoL | 0); return a.x + a.w / 2 > L.x && a.x - a.w / 2 < L.x + L.w && a.y > L.y && top < L.y + L.h - 4; };
  function drawLayer(ctx, layer, ox, oy) { for (let i = 0; i < LIST.length; i++) { const a = LIST[i]; if (a.active && (a.autoL ? (behindLogo(a) ? 1 : 2) : a.layer) === layer) drawActor(ctx, a, ox, oy); } }
  TS.draw = (ctx, pass, e) => {
    env = e || env;
    const ox = cam.ox, oy = cam.oy;
    if (pass === 'back') {
      if (D.fade > 0) {
        drawScenery(ctx, PREV);
        const o = offscreen(), k = Math.round(16 * (1 - D.fade / D.fadeN));
        drawScenery(o.ctx, VIS);
        o.ctx.globalCompositeOperation = 'destination-in'; o.ctx.fillStyle = o.pats[k]; o.ctx.fillRect(0, 0, S.vw, S.vh); o.ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(o, 0, 0);
        AMB.draw(ctx, 0, 0, true);
        drawLayer(ctx, 0, ox, oy);
        WB.particles.draw(ctx, -ox, -oy);
      } else {
        drawBackdrop(ctx, VIS);
        AMB.draw(ctx, 0, 0, true);
        drawLayer(ctx, 0, ox, oy);
        WB.particles.draw(ctx, -ox, -oy);
        ctx.save(); ctx.translate(ox, oy); drawGround(ctx, VIS); ctx.restore();
        drawTint(ctx, VIS);
      }
      drawLayer(ctx, 1, ox, oy);
      if (S.under) S.under(ctx);
      return;
    }
    // front: actors on / in front of the logo, effects, weather, overlays; never over an open menu
    const mb = env.menuOpen && env.menuBox;
    if (mb) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, S.vw, S.vh); ctx.rect(mb.x - 3, mb.y - 3, mb.w + 6, mb.h + 6); ctx.clip('evenodd'); }
    drawLayer(ctx, 2, ox, oy);
    for (let i = 0; i < W.ents.length; i++) W.ents[i].draw(ctx, -ox, -oy);
    W.particles.draw(ctx, -ox, -oy);
    drawLayer(ctx, 3, ox, oy);
    AMB.draw(ctx, 0, 0, false);
    if (S.overlay) S.overlay(ctx);
    if (mb) ctx.restore();
    if (W.fl.t > 0) { ctx.globalAlpha = W.fl.a * (W.fl.t / W.fl.n) * J.flashK(); ctx.fillStyle = W.fl.c; ctx.fillRect(0, 0, S.vw, S.vh); ctx.globalAlpha = 1; }
  };

  // ======================= DEBUG =======================
  TS._vigs = VIGS;
  TS.list = () => VIGS.map((v, i) => i + ': ' + v.name + (v.logo ? ' [logo]' : '') + (v.calm ? ' [calm]' : '') + ' - ' + v.desc);
  TS.info = () => ({ i: S.i, name: S.v && S.v.name, t: S.t, mode: D.mode, count: D.count, actors: LIST.length, particles: W.particles.list.length });
  // advance the title n frames right now (update + draw), for screenshots at exact moments
  TS.seek = (n) => { for (let k = 0; k < n; k++) { J.ui.title.update(); J.sctx.imageSmoothingEnabled = false; J.ui.title.draw(J.sctx); } J.present(); return TS.info(); };
  TS.play = (i) => { D.start = i; D.hold = true; startVig(i); return TS.info(); };
  TS._internals = { S, D, W, LIST, stages, VIS, GEAR, seq, par, wait, call, jump, run, walk };

  // ======================= SHIM =======================
  // SHIM: remove once ui.title calls J.titleShow (the UI stream sets J.titleShow.hosted = true).
  // Until then this wraps the current ui.title so the show runs today: our back pass, the logo,
  // our front pass, then the old prompt and controls text.
  (() => {
    const T = ui.title;
    if (!T || T.showShim) return;
    T.showShim = true;
    const oEnter = T.enter, oUpdate = T.update, oDraw = T.draw;
    const ENV = { t: 0, vw: 426, vh: 240, menuOpen: false, menuBox: null, promptY: 0 };
    const fake = (J.params || new URLSearchParams(location.search)).get('fakemenu') === '1';
    const env = () => {
      ENV.t = T.t || 0; ENV.vw = J.view.w; ENV.vh = J.view.h; ENV.promptY = Math.round(J.view.h * 0.62);
      if (fake) { ENV.menuOpen = (T.t | 0) > 200; ENV.menuBox = ENV.menuBox || {}; const b = ENV.menuBox; b.w = 120; b.h = 70; b.x = Math.round(J.view.w / 2 - 60); b.y = Math.round(J.view.h * 0.56); }
      return ENV;
    };
    T.enter = function (arg) { oEnter.call(this, arg); if (!TS.hosted) TS.enter(env()); };
    T.update = function () { oUpdate.call(this); if (!TS.hosted && J.game.sceneName === 'title') TS.update(env()); };
    T.draw = function (ctx) {
      if (TS.hosted) { oDraw.call(this, ctx); return; }
      const vw = J.view.w, vh = J.view.h, e = env();
      TS.draw(ctx, 'back', e);
      ui.logo(ctx, vw / 2, Math.round(vh * 0.12), this.t, vh > 260 ? 4 : 3);
      TS.draw(ctx, 'front', e);
      if (e.menuOpen && e.menuBox) { const b = e.menuBox; ui.panel(ctx, b.x, b.y, b.w, b.h); ui.text(ctx, 'MENU', vw / 2, b.y + b.h / 2 - 3, { align: 'center' }); }
      else if (Math.floor(this.t / 30) % 2 === 0) ui.text(ctx, ui.prompt('PLAY'), vw / 2, e.promptY, { align: 'center', color: '#fff6d8' });
      ui.text(ctx, J.input.lastDevice === 'touch' ? 'LEFT: MOVE   RIGHT: JUMP / ACTION' : ui.controlsLine(), vw / 2, vh - 12, { align: 'center', color: '#e8dcc8' });
    };
  })();
})();
