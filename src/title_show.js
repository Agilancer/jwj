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
    dust(x, y, n = 4, dir = 0) { this.particles.burst(x, y, n, { type: 'smoke', color: ['#fff6e0', '#e8dcc8', '#c8b8a8'], speed: 1.2, angle: dir ? (dir > 0 ? 0 : Math.PI) : -Math.PI / 2, spread: dir ? 1.2 : Math.PI, life: 20, size: 2, drag: 0.9, g: -0.02 }); },
    sparkle(x, y, n = 6, color = SPARK) {
      const stars = (n + 1) >> 1;
      this.particles.burst(x, y, stars, { type: 'star', color, speed: 1.6, life: 26, size: n > 8 ? 2 : 1, fade: true, drag: 0.9 });
      if (n - stars > 0) this.particles.burst(x, y, n - stars, { color, speed: 2, life: 24, size: 1, fade: true, drag: 0.92 });
    },
  };
  W.particles = new J.Particles(W);
  // the same stage seen from behind the logo (fireworks, things in the far sky)
  const WB = Object.create(W);
  WB.particles = new J.Particles(WB);
  const AMB = new J.Ambient(W);

  // ---- sound: sparse and quiet. Only key beats, never two within ~8 frames, no haptics on the title ----
  let sfxLast = -99;
  const realPlay = (name) => { const h = J.haptic; J.haptic = null; try { J.audio.play(name); } finally { J.haptic = h; } };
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
      this.tiny = false; this.lie = 0; this.scarf = true; this.k0 = 0; this.k1 = 0; this.k2 = 0; this.k3 = 0; this.ref = null; this.str = '';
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
    // a 16x16 block (bottom-centre anchor): look 'brick' 'lucky' 'used' 'hard' or any sprite name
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
  const stomp = (foe, h = 18) => {
    const j = jump(() => foe.x, () => foe.y - foe.h, h);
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
    if (a.kind === 'coin' && a.popT) { a.popT--; if (a.popT % 3 === 0) W.particles.add({ type: 'star', x: a.x + J.rr(-3, 3), y: a.y - 4, life: 12, color: '#ffe27a', fade: true }); if (!a.popT) { W.sparkle(a.x, a.y - 7, 6); W.particles.add({ type: 'pow', x: a.x, y: a.y - 7, size: 2, color: '#ffe27a' }); W.popScore(a.x, a.y - 12, 200); despawn(a); } }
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
    if (look === 'brick' || look === 'lucky' || look === 'used' || look === 'hard') {
      const T = J.tiles.getSprites(a.theme || (S.v && S.v.ground) || 'meadow');
      let c = T.brick;
      if (look === 'lucky') { const m = (W.t + (a.k0 | 0)) % 72; c = T.lucky[m < 12 ? m >> 2 : 3]; } else if (look === 'used') c = T.used; else if (look === 'hard') c = T.hard;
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
  const mkVis = () => ({ bg: 'meadow', ground: 'meadow', water: '', tint: '', scroll: 0, sv: 0, gx: 0, gv: 0 });
  const VIS = mkVis(), PREV = mkVis();
  const copyVis = (d, s) => { d.bg = s.bg; d.ground = s.ground; d.water = s.water; d.tint = s.tint; d.scroll = s.scroll; d.sv = s.sv; d.gx = s.gx; d.gv = s.gv; };
  function drawBackdrop(ctx, v) { J.bg.draw(ctx, v.bg, Math.round(v.scroll), 0, 0, W.t / 60); }
  function drawGround(ctx, v) {
    const vw = S.vw, vh = S.vh, GY = S.GY;
    if (v.ground) {
      const c = groundStrip(v.ground), off = ((Math.round(v.gx) % c.width) + c.width) % c.width;
      for (let x = -off; x < vw; x += c.width) ctx.drawImage(c, x, GY - 16);
      if (GY + 48 < vh) { ctx.drawImage(c, 0, c.height - 1, c.width, 1, 0, GY + 48, vw, vh - GY - 48); }
    }
    if (v.water) drawWater(ctx, v.water, v.ground ? S.gap0 : 0, v.ground ? S.gap1 : vw, GY + (v.ground ? 6 : 4));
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
        rep(5, seq(bump(blk), wait(10))), until(() => !LIST.some((b) => b.active && b.kind === 'item')), pose('win', 40), wait(10), exit(1))),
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
        run(S.vw * 0.8), until(() => !LIST.some((b) => b.active && b.kind === 'item')), call((a) => { a.variant = 'flame'; a.sil = '#ffffff'; S.flash('#fff6c0', 4, 0.3); }), wait(4), call((a) => { a.sil = ''; }),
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
    const grow = { s() {}, u() { const H = GY - topY(); stalk.k1 = Math.min(H, stalk.k1 + 2.2); if ((W.t & 7) === 0) W.particles.add({ type: 'leaf', x: sx + J.rr(-4, 4), y: GY - stalk.k1, vx: J.rr(-0.6, 0.6), vy: -0.4, life: 50, color: '#6cc04a' }); return stalk.k1 >= H; } };
    const wither = { s() {}, u(a) { stalk.k1 = Math.max(0, stalk.k1 - 1.1); a.y = Math.min(GY, Math.max(a.y, GY - stalk.k1 + 10)); a.pose = 'climb1'; if ((W.t & 5) === 0) W.particles.add({ type: 'leaf', x: sx + J.rr(-6, 6), y: GY - stalk.k1, vx: J.rr(-0.8, 0.8), vy: 0.3, life: 60, color: '#b8a040' }); return stalk.k1 <= 0 || a.y >= GY; } };
    S.run(
      on(j, seq(walk(sx + 12), face(-1), pose('crouch', 14), call(() => { const s = S.prop('seed', sx, GY - 8, { phys: true, lands: true, vx: -0.3, vy: -1 }); if (s) s.run(fall(), wait(10), remove()); sfx('sprout', 2); }), wait(24),
        set({ pose: 'lookup' }), grow, set({ pose: '' }), emote('ts_bang', 30), wait(20), walk(sx), climbTo(() => topY() + 6, 1.1), call((a) => { a.phys = true; }), jump(R.cx, 'logo', 10),
        wait(10), routine(2, 50), walk(R.x1 - 4), call((a) => { a.x = sx; }), climbTo(() => topY() + 18, 2), wither, call((a) => { a.pose = ''; a.phys = true; a.y = GY; a.on = 'floor'; }), pose('sad', 30), exit(-1))),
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
    Math.random = S.fxr || MR; J.audio.play = quietPlay;
    try {
      if (W.slow > 0) { W.slow--; if (W.slow & 1) step(); } else step();
    } finally { Math.random = MR; J.audio.play = AP; }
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
  TS.list = () => VIGS.map((v, i) => i + ': ' + v.name + (v.logo ? ' [logo]' : '') + (v.calm ? ' [calm]' : '') + ' - ' + v.desc);
  TS.info = () => ({ i: S.i, name: S.v && S.v.name, t: S.t, mode: D.mode, count: D.count, actors: LIST.length, particles: W.particles.list.length });
  // advance the title n frames right now (update + draw), for screenshots at exact moments
  TS.seek = (n) => { for (let k = 0; k < n; k++) { J.ui.title.update(); J.sctx.imageSmoothingEnabled = false; J.ui.title.draw(J.sctx); } J.present(); return TS.info(); };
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
