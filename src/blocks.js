'use strict';
/* The 14 hittable blocks (art: src/art_blocks.js, reference: docs/roster/blocks.md).
   Every block is a solid 16x16 entity: Jamie stands on it and foes walk on it. It answers a head
   bonk from below, a ground pound (or a drill dive / stone drop) from above, and Jamie's attacks
   from the side: hammer, drill, dash, Mega Jamie, kicked shells, his shots, blasts and lightning.
   Effects that outlive a block (slow time, coin magnet, seer sight, disco) run on one shared
   front-layer "host" per level; it follows Jamie from room to room and draws their overlays and
   HUD timers. Foes under a block spell (flipped by a quake, dancing at a disco) get a temporary
   own update/draw that is deleted again when the spell ends.
   Rules: no per-frame allocation in hot paths, particles stay within the level's pool, sounds
   come from a tiny synth of our own (the SFX table is closed). */
(() => {
  const TS = J.TILE;
  const { T, SOLID } = J.tiles;
  const A = J.art;
  const { Ent, playerAlive } = J.ent;
  const OUT = '#2a1631';
  const TAU = Math.PI * 2;
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const NONE = {}, SIL = { sil: '#ffffff' }, DIM = { alpha: 0.55 };

  // ======================= sound =======================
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
  const BASS = [110, 110, 164.8, 146.8, 110, 110, 196, 164.8];
  const S = {
    thunk: () => snd((c, t) => { tone(c, t, 'triangle', 240, 110, 0.09, 0.45); tone(c, t, 'square', 480, 220, 0.04, 0.05); }),
    tick: (hi) => snd((c, t) => { tone(c, t, 'square', hi ? 1760 : 1320, 0, 0.025, 0.07); tone(c, t, 'triangle', hi ? 880 : 660, 0, 0.05, 0.12); }),
    windDown: () => snd((c, t) => { tone(c, t, 'sine', 1300, 160, 0.75, 0.3); tone(c, t, 'square', 650, 80, 0.75, 0.035); for (let i = 0; i < 5; i++) tone(c, t + i * 0.1 + i * i * 0.02, 'square', i % 2 ? 1320 : 1760, 0, 0.025, 0.08); }),
    windUp: () => snd((c, t) => { tone(c, t, 'sine', 160, 1300, 0.45, 0.25); tone(c, t + 0.45, 'square', 1760, 0, 0.03, 0.08); }),
    reel: () => snd((c, t) => tone(c, t, 'square', 2400, 1900, 0.012, 0.035)),
    reelStop: () => snd((c, t) => { tone(c, t, 'triangle', 190, 90, 0.1, 0.5); hiss(c, t, 0.05, 0.25, 1600); tone(c, t + 0.07, 'square', 1568, 0, 0.1, 0.08); }),
    jackpot: () => snd((c, t) => [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => { tone(c, t + i * 0.06, 'square', f, f, 0.1, 0.1); tone(c, t + i * 0.06, 'triangle', f * 2, f * 2, 0.16, 0.1); })),
    dud: () => snd((c, t) => { tone(c, t, 'sawtooth', 392, 370, 0.2, 0.1); tone(c, t + 0.22, 'sawtooth', 370, 349, 0.2, 0.1); tone(c, t + 0.44, 'sawtooth', 349, 247, 0.55, 0.1); }),
    rumble: () => snd((c, t) => { hiss(c, t, 1.0, 1.0, 380, 45, 'lowpass'); tone(c, t, 'triangle', 72, 28, 0.9, 0.9); tone(c, t, 'sawtooth', 55, 30, 0.5, 0.18); hiss(c, t + 0.05, 0.25, 0.35, 1500, 300); }),
    frost: () => snd((c, t) => { [2093, 2637, 3136, 4186, 3520].forEach((f, i) => tone(c, t + i * 0.045, 'sine', f, f * 0.97, 0.45, 0.11)); hiss(c, t, 0.55, 0.3, 7000, 2500, 'highpass'); tone(c, t, 'triangle', 900, 300, 0.3, 0.2); }),
    magnet: () => snd((c, t) => { tone(c, t, 'sine', 150, 420, 0.5, 0.3); tone(c, t, 'square', 75, 210, 0.5, 0.04); tone(c, t + 0.4, 'sine', 840, 1260, 0.25, 0.15); }),
    beat: (k) => snd((c, t) => { tone(c, t, 'sine', 100, 45, 0.11, 0.55 * k); tone(c, t + 0.15, 'sine', 90, 40, 0.11, 0.4 * k); }),
    heal: () => snd((c, t) => [659, 784, 988, 1318, 1568].forEach((f, i) => tone(c, t + i * 0.07, 'triangle', f, f, 0.24, 0.26))),
    full: () => snd((c, t) => { tone(c, t, 'square', 660, 0, 0.06, 0.08); tone(c, t + 0.08, 'square', 523, 0, 0.1, 0.08); }),
    plank: (i) => snd((c, t) => { const f = 300 + i * 45; tone(c, t, 'triangle', f, f * 0.7, 0.07, 0.4); hiss(c, t, 0.04, 0.18, 1800); }),
    crack: () => snd((c, t) => { hiss(c, t, 0.08, 0.35, 1200, 400); tone(c, t, 'triangle', 160, 80, 0.06, 0.25); }),
    inflate: () => snd((c, t) => { tone(c, t, 'sine', 260, 640, 0.28, 0.25); hiss(c, t, 0.28, 0.1, 900, 1900); }),
    pop: () => snd((c, t) => { hiss(c, t, 0.07, 0.7, 3200, 700); tone(c, t, 'square', 900, 200, 0.05, 0.12); }),
    beep: (hi) => snd((c, t) => tone(c, t, 'square', hi ? 1660 : 1240, 0, 0.06, 0.11)),
    fuse: () => snd((c, t) => hiss(c, t, 0.14, 0.13, 6500, 3000, 'highpass')),
    seer: () => snd((c, t) => { [523, 784, 1046, 1568, 2093].forEach((f, i) => tone(c, t + i * 0.08, 'sine', f, f, 0.55, 0.16)); tone(c, t, 'triangle', 262, 262, 0.9, 0.14); hiss(c, t, 0.6, 0.12, 5000, 9000, 'highpass'); }),
    seerOff: () => snd((c, t) => [1568, 1046, 784].forEach((f, i) => tone(c, t + i * 0.07, 'sine', f, f, 0.25, 0.1))),
    glint: () => snd((c, t) => { tone(c, t, 'sine', 2637, 2637, 0.15, 0.08); tone(c, t + 0.05, 'sine', 3520, 3520, 0.2, 0.06); }),
    whack: (k) => snd((c, t) => { hiss(c, t, 0.1, 0.6, 900, 280, 'lowpass'); tone(c, t, 'triangle', 210 - k * 12, 90, 0.1, 0.5); tone(c, t, 'square', 700 + k * 90, 0, 0.04, 0.07); }),
    confetti: () => snd((c, t) => { hiss(c, t, 0.35, 0.6, 4200, 1200); tone(c, t, 'square', 300, 1200, 0.1, 0.14); [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(c, t + 0.12 + i * 0.07, 'square', f, f, 0.12, 0.09)); }),
    domino: (i) => snd((c, t) => { const f = SCALE[Math.min(i, SCALE.length - 1)]; tone(c, t, 'triangle', f * 0.5, f * 0.4, 0.06, 0.35); hiss(c, t, 0.03, 0.25, 2600); tone(c, t, 'square', f, f, 0.05, 0.05); }),
    fanfare: () => snd((c, t) => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(c, t + i * 0.09, 'square', f, f, i === 6 ? 0.5 : 0.1, 0.12))),
    jet: (up) => snd((c, t) => { tone(c, t, 'sawtooth', up ? 90 : 200, up ? 200 : 90, 0.4, 0.07); hiss(c, t, 0.4, 0.16, up ? 500 : 1300, up ? 1500 : 450); }),
    clunk: () => snd((c, t) => { tone(c, t, 'triangle', 140, 70, 0.12, 0.5); hiss(c, t, 0.06, 0.2, 900); }),
    stinger: () => snd((c, t) => {
      [110, 220, 110, 196, 110, 220, 247, 262].forEach((f, i) => { tone(c, t + i * 0.09, 'square', f, f, 0.08, 0.11); tone(c, t + i * 0.09, 'sine', 150, 50, 0.07, i % 2 ? 0 : 0.4); });
      [[523, 659, 784], [587, 740, 880]].forEach((ch, k) => ch.forEach((f) => tone(c, t + 0.36 + k * 0.36, 'sawtooth', f, f, 0.16, 0.045)));
      hiss(c, t + 0.72, 0.45, 0.22, 5000, 9000, 'highpass');
    }),
    kick: (f) => snd((c, t) => { tone(c, t, 'sine', 150, 45, 0.12, 0.45); tone(c, t, 'square', f, f, 0.13, 0.07); tone(c, t, 'triangle', f * 2, f * 2, 0.1, 0.08); }),
    hat: () => snd((c, t) => hiss(c, t, 0.035, 0.14, 8000, 7000, 'highpass')),
    scratch: () => snd((c, t) => { hiss(c, t, 0.28, 0.5, 3200, 300); tone(c, t, 'sawtooth', 420, 70, 0.28, 0.08); }),
  };

  // ======================= helpers =======================
  const vis = (x, y, w, h, cx, cy, m = 24) => x + w > cx - m && x < cx + J.view.w + m && y + h > cy - m && y < cy + J.view.h + m;
  const inView = (L, e, m = 0) => { const c = L.cam; return e.x + e.w > c.x - m && e.x < c.x + J.view.w + m && e.y + e.h > c.y - m && e.y < c.y + J.view.h + m; };
  const boxSolid = (room, x, y, w, h) => {
    const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 0.01) / TS), y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 0.01) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (SOLID.has(room.tileAt(tx, ty))) return true;
    return false;
  };
  const hitCircle = (p, x, y, r) => { const nx = J.clamp(x, p.x + 1, p.x + p.w - 1), ny = J.clamp(y, p.y + 2, p.y + p.h - 1); const dx = x - nx, dy = y - ny; return dx * dx + dy * dy < r * r; };
  const pxLine = (ctx, x0, y0, x1, y1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); };
  // head bonk / pound detection for a solid block (track() runs at the end of each sense)
  const bonked = (e, p) => e._pvy < -0.5 && p.vy === 0 && Math.abs(p.y - (e.y + e.h)) < 0.01 && p.x + p.w > e.x && p.x < e.x + e.w && playerAlive(p);
  const track = (e, p) => { e._pvy = p.vy; e._on = p.onGround && p.ground === e; };
  // a heavy drop that counts as a pound when it lands (Jamie's pound clears on the landing frame)
  const pounding = (p) => p.poundT > 0 || (p.mega > 0 && p.vy > 3) || (p.mode && p.mode.name === 'dive') || (p.stoneOn && p.vy > 2);
  const randomAbility = () => { const list = (J.ABILITIES || []).filter((k) => J.POWER_ICON[k] && A.defs[J.POWER_ICON[k]]); return list.length ? J.pick(list) : 'flame'; };
  const prizeKind = (k) => (k === 'ability' || k === 'power' || k === 'random' ? randomAbility() : k);
  function givePrize(L, kind, x, y) {
    kind = prizeKind(kind);
    if (J.POWER_ICON[kind] && A.defs[J.POWER_ICON[kind]]) { J.audio.play('sprout'); L.add(J.makeItem(L, kind, x, y + 8, { emerge: true })); L.sparkle(x, y - 2, 6); return; }
    const n = Math.max(1, num(String(kind).replace(/\D/g, ''), 5));
    for (let i = 0; i < n; i++) L.add(new J.ent.Coin(L, x - 8, y - 14, { loose: true, life: 480, vx: (i - (n - 1) / 2) * 0.45 + J.rr(-0.3, 0.3), vy: J.rr(-6, -3.5) }));
  }

  // what else can strike a block this frame: Jamie's shots, blasts, explosions, lightning, shells
  // (gathered once per frame for all blocks; the list is reused)
  const HIT = { t: -1, L: null, list: [], kind: [] };
  function hitters(L) {
    if (HIT.t === L.t && HIT.L === L) return HIT;
    HIT.t = L.t; HIT.L = L; HIT.list.length = 0; HIT.kind.length = 0;
    const Boom = J.props2 && J.props2.Boom;
    for (const e of L.entities) {
      let k = 0;
      if (J.Blast && e instanceof J.Blast) k = e.t <= 2 ? 2 : 0;
      else if (Boom && e instanceof Boom) k = e.t <= 2 ? 2 : 0;
      else if (e.dead) k = 0;
      else if (e.enemy) k = e.ball === 2 && !e.dying ? 4 : 0;
      else if ((e.projectile && !e.enemyShot && e.kind !== 'bomb') || e.kind === 'boomerang') k = 1;
      else if (e.len !== undefined && e.ox !== undefined && e.dx !== undefined && e.t <= 2 && e.layer === 'front') k = 3; // a lightning bolt
      if (k) { HIT.list.push(e); HIT.kind.push(k); }
    }
    return HIT;
  }
  // a shot that strikes a block bounces off (yo-yo and boomerang head home)
  function deflect(e) {
    if (e.kind === 'yoyo') e.out = false;
    else if (e.kind === 'boomerang') e.back = true;
    else if (e.pop) e.pop(); else e.dead = true;
  }

  // ======================= foe spells (temporary own update / draw) =======================
  const proto = (e) => Object.getPrototypeOf(e);
  const canSpell = (e) => e.enemy && !e.dead && !e.dying && !e.isBoss && !e.projectile && !(e.flatT > 0) && !(e.spawnT > 0) && !e.frozenT
    && typeof e.contact === 'function' && (e._blk || (!own(e, 'update') && !own(e, 'draw')));
  function endSpell(e) {
    const s = e._blk;
    if (!s) return;
    e._blk = null;
    if (own(e, 'update') && e.update === s.up) delete e.update;
    if (own(e, 'draw') && e.draw === s.dr) delete e.draw;
    if (s.kind === 'dance' && !e.gravity && !e.dying) e.y = s.y0;
  }
  function spell(e, kind, n, up, dr) {
    if (e._blk) endSpell(e);
    e._blk = { kind, t: n, n, up, dr, y0: e.y, k: 0, ph: Math.random() * TAU };
    e.update = up; if (dr) e.draw = dr;
    return e._blk;
  }
  const easeSq = (e) => {
    if (e.sqx === 1 && e.sqy === 1) return;
    e.sqx += (1 - e.sqx) * 0.28; e.sqy += (1 - e.sqy) * 0.28;
    if (Math.abs(1 - e.sqx) < 0.04 && Math.abs(1 - e.sqy) < 0.04) { e.sqx = 1; e.sqy = 1; }
  };
  // QUAKE: flipped on its back, legs kicking; harmless, and a touch kicks it away
  function flipUpdate() {
    const s = this._blk;
    if (!s || s.kind !== 'flip' || this.dead || this.dying || this.flatT > 0) { endSpell(this); return proto(this).update.call(this); }
    const L = this.level, p = this.p;
    this.t++; if (this.flash > 0) this.flash--; easeSq(this);
    if (this.vx) { this.vx *= 0.85; if (Math.abs(this.vx) < 0.05) this.vx = 0; else J.phys.moveX(this, L.room, L); }
    if (this.fall) this.fall();
    s.t--;
    if (s.t < 50 && s.t % 12 === 0 && this.onScreen(0)) L.particles.add({ type: 'smoke', x: this.cx + J.rr(-4, 4), y: this.y + this.h, vy: -0.4, life: 12, size: 2, color: '#fff6e0' });
    if (playerAlive(p) && J.overlap(this, p) && s.n - s.t > 8) {
      const above = p.vy > 0 && p.prevBottom <= this.y + 6;
      endSpell(this);
      if (above) J.stompBounce(p, L, this.cx, this.y);
      J.audio.play('kick');
      this.hit('bump', p);
      return;
    }
    if (s.t <= 0) { endSpell(this); this.vy = -2.4; this.onGround = false; this.flash = 8; this.squash(0.8, 1.25); if (this.onScreen(0)) J.audio.play('squeak'); }
  }
  function flipDraw(ctx, cx, cy) {
    const s = this._blk, P = proto(this);
    if (!s || s.kind !== 'flip') { P.draw.call(this, ctx, cx, cy); return; }
    const wob = s.t < 50 ? ((this.t >> 1) & 1 ? 1 : -1) : 0;
    ctx.save(); ctx.translate(wob, Math.round((this.y + this.h / 2 - cy) * 2)); ctx.scale(1, -1);
    P.draw.call(this, ctx, cx, cy);
    ctx.restore();
    // dizzy stars over the upturned belly
    const X = Math.round(this.cx - cx), Y = Math.round(this.y - cy) - 4;
    for (let i = 0; i < 3; i++) {
      const a = this.t * 0.16 + i * TAU / 3, x = X + Math.round(Math.cos(a) * 7), y = Y + Math.round(Math.sin(a) * 2);
      ctx.fillStyle = OUT; ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = i ? '#ffe27a' : '#ffffff'; ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1);
    }
  }
  function flipFoe(L, e, n) {
    if (e._blk && e._blk.kind === 'flip') { e._blk.t = Math.max(e._blk.t, n); e.vy = -2.6; e.onGround = false; return; }
    if (!canSpell(e)) return;
    spell(e, 'flip', n, flipUpdate, flipDraw);
    e.vy = -3.2; e.onGround = false; e.flash = 6; e.stunT = 0;
    L.particles.add({ type: 'pow', x: e.cx, y: e.y + e.h, size: 2, color: '#ffd890' });
    L.dust(e.cx, e.y + e.h, 3);
  }
  // DISCO: stops, flips to every beat, hops on the off-beats; fliers bob in place
  function danceUpdate() {
    const s = this._blk, H = this.level._blkHost;
    if (!s || s.kind !== 'dance' || this.dead || this.dying || this.flatT > 0 || !H || H.disco <= 0) { endSpell(this); return proto(this).update.call(this); }
    const L = this.level;
    this.t++; if (this.flash > 0) this.flash--; easeSq(this);
    if (H.beatT === 0) {
      s.k++; this.dir = this.dir > 0 ? -1 : 1; this.squash(1.24, 0.78);
      if (this.gravity && this.onGround && s.k % 2 === 0) { this.vy = -1.9; this.onGround = false; }
    } else if (H.beatT === 15) this.squash(0.86, 1.14);
    if (this.gravity) { if (this.fall) this.fall(); }
    else this.y = s.y0 + Math.round(Math.sin(L.t * 0.21 + s.ph) * 3);
    this.contact(); // still hurts on a side touch, still stompable
  }

  // ======================= the effect host =======================
  const BEAM = ['#ff5aa8', '#4ad8e0', '#ffd84a', '#9be466'];
  const NOTEV = ['', 'blk_note_c', 'blk_note_y', 'blk_note_g'];
  const MAXMARK = 64;
  class Host extends Ent {
    constructor(L) {
      super(L, 0, 0, 0, 0); this.kind = 'blockfx'; this.layer = 'front'; this.alwaysAwake = true;
      this.clock = 0; this.clockN = 1; this.tickT = 0;
      this.mag = 0; this.magN = 1;
      this.seer = 0; this.seerN = 1; this.seerBlk = null; this.marks = []; this.nMarks = 0; this.found = new Set();
      this.disco = 0; this.discoN = 1; this.beatT = 0; this.beatN = 0; this.ballY = -26; this.dancers = [];
      this.emb = [{ on: 0 }, { on: 0 }, { on: 0 }, { on: 0 }];
      for (let i = 0; i < MAXMARK; i++) this.marks.push({ k: 0, x: 0, y: 0, w: 0, h: 0, tx: 0, ty: 0 });
    }
    // a big ghost of the block's icon that swells out of it
    emblem(name, x, y) { const m = this.emb.find((q) => !q.on) || this.emb[0]; m.on = 1; m.name = name; m.x = x; m.y = y; m.t = 0; }
    startClock(n) {
      const L = this.level;
      if (this.clock <= 0) { S.windDown(); J.audio.play('slowmo'); J.audio.setRate(0.8); }
      this.clock = Math.max(this.clock, n); this.clockN = this.clock; L.slowFoes = this.clock;
    }
    startMagnet(n) { this.mag = Math.max(this.mag, n); this.magN = this.mag; this.pullCoins(); }
    startSeer(n, blk) { this.seer = Math.max(this.seer, n); this.seerN = this.seer; this.seerBlk = blk; this.scanSecrets(true); }
    startDisco(n) {
      if (this.disco <= 0) { this.beatT = 29; this.beatN = -1; }
      this.disco = Math.max(this.disco, n); this.discoN = this.disco;
      this.gather();
    }
    // the effects carry on in the next room; foes left behind are released
    onRoom() {
      for (const e of this.dancers) endSpell(e);
      this.dancers.length = 0; this.nMarks = 0; this.found.clear();
      if (this.disco > 0) this.gather();
      if (this.seer > 0) this.scanSecrets(true);
    }
    pullCoins() {
      const L = this.level;
      for (const e of L.entities) {
        if (e.kind !== 'coin' || e.dead || e.magnet || e._pb || !inView(L, e, 8)) continue;
        e.magnet = true;
        L.particles.add({ type: 'ring', x: e.cx, y: e.cy, r0: 1, r1: 8, life: 8, color: '#ffe27a' });
      }
    }
    gather() {
      const L = this.level;
      for (const e of L.entities) {
        if (this.dancers.length >= 24) break;
        if (!e.enemy || (e._blk && e._blk.kind === 'dance') || !inView(L, e, 4) || !canSpell(e)) continue;
        if (e._blk) endSpell(e);
        spell(e, 'dance', 0, danceUpdate, null);
        this.dancers.push(e);
        L.particles.add({ type: 'pow', x: e.cx, y: e.y, size: 2, color: '#ff9ad8' });
      }
    }
    endDisco() {
      const L = this.level;
      for (const e of this.dancers) {
        if (e._blk && e._blk.kind === 'dance') { endSpell(e); if (!e.dead && !e.dying && inView(L, e, 0)) { e.flash = 6; L.particles.add({ type: 'text', text: '!', x: e.cx, y: e.y - 6, life: 30, color: '#ffffff' }); } }
      }
      this.dancers.length = 0;
      S.scratch();
    }
    // secrets in view: hidden blocks, fake walls, cracked walls, secret / hidden doors, secret zones
    scanSecrets(first) {
      const L = this.level, room = L.room, c = L.cam, m = this.marks;
      let n = 0, fresh = 0;
      const put = (k, x, y, w, h, tx, ty) => { if (n >= MAXMARK) return; const q = m[n++]; q.k = k; q.x = x; q.y = y; q.w = w; q.h = h; q.tx = tx; q.ty = ty; };
      const tx0 = Math.max(0, Math.floor(c.x / TS) - 1), tx1 = Math.min(room.w - 1, Math.floor((c.x + J.view.w) / TS) + 1);
      const ty0 = Math.max(0, Math.floor(c.y / TS) - 1), ty1 = Math.min(room.h - 1, Math.floor((c.y + J.view.h) / TS) + 1);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const t = room.tiles[ty * room.w + tx];
        if (t !== T.HIDDEN && t !== T.FAKE && t !== T.CRACKED) continue;
        put(t, tx * TS, ty * TS, TS, TS, tx, ty);
        const key = ty * room.w + tx;
        if (!this.found.has(key)) { this.found.add(key); fresh++; if (!first || fresh < 12) L.sparkle(tx * TS + 8, ty * TS + 8, 3, ['#ffffff', '#e8c0ff', '#b07af0']); }
      }
      for (const e of room.entities) {
        if (e.dead) continue;
        if (e.kind === 'door' && e.d && (e.d.secret || e.d.hidden) && inView(L, e, 16)) put(100, e.x, e.y, e.w, e.h, 0, 0);
        else if (e instanceof J.ent.SecretZone && inView(L, e, 16)) put(101, e.x, e.y, e.w, e.h, 0, 0);
        else continue;
        const key = -1 - room.entities.indexOf(e);
        if (!this.found.has(key)) { this.found.add(key); fresh++; L.sparkle(e.cx, e.cy, 4, ['#ffffff', '#e8c0ff']); }
      }
      this.nMarks = n;
      if (fresh && !first) S.glint();
    }
    // nearest mark to a point (the seer's eye looks at it); null when none
    nearest(x, y) {
      let best = null, bd = 1e9;
      for (let i = 0; i < this.nMarks; i++) { const q = this.marks[i], d = Math.abs(q.x + q.w / 2 - x) + Math.abs(q.y + q.h / 2 - y); if (d < bd) { bd = d; best = q; } }
      return best;
    }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      if (this.clock > 0) {
        this.clock--; L.slowFoes = this.clock;
        const iv = this.clock > 120 ? 30 : 15;
        if (this.clock % iv === 0 && this.clock) { S.tick(this.clock % 60 === 0); this.tickT = 6; }
        if (this.clock === 0) { S.windUp(); J.audio.setRate(p.invincible > 0 ? 1.25 : 1); if (playerAlive(p)) L.popText(p.cx, p.y - 14, 'TIME RUNS', '#8ee0ff'); }
        // slowed foes trail a few blue motes
        if (this.t % 20 === 0) for (const e of L.entities) if (e.enemy && !e.dead && !e.dying && inView(L, e, 0) && Math.random() < 0.5) L.particles.add({ x: e.cx + J.rr(-4, 4), y: e.y + J.rr(0, e.h), vy: -0.25, life: 26, size: 1, color: J.pick(['#8ee0ff', '#d8ecff']), fade: true });
      }
      if (this.tickT > 0) this.tickT--;
      if (this.mag > 0) {
        this.mag--;
        if (this.mag % 3 === 0) this.pullCoins();
        if (this.mag % 30 === 0 && playerAlive(p)) L.particles.add({ type: 'ring', x: p.cx, y: p.y + p.h / 2, r0: 30, r1: 5, life: 16, color: '#ff7a8a' });
        if (this.mag === 0) J.audio.play('powerdown');
      }
      if (this.seer > 0) {
        this.seer--;
        if (this.seer % 8 === 0) this.scanSecrets(false);
        if (this.seer === 0) { this.nMarks = 0; S.seerOff(); if (this.seerBlk) this.seerBlk.closeEye(); }
      }
      if (this.disco > 0) {
        this.disco--;
        if (!playerAlive(p)) this.disco = 0;
        this.beatT = (this.beatT + 1) % 30;
        if (this.beatT === 0) {
          this.beatN++;
          S.kick(BASS[this.beatN & 7]);
          let k = 0;
          for (const e of this.dancers) {
            if (e.dead || e.dying || !inView(L, e, 0) || (k++ + this.beatN) % 2) continue;
            L.particles.add({ type: 'sprite', sprite: 'blk_note', variant: NOTEV[(k + this.beatN) & 3], x: e.cx + (e.dir > 0 ? 5 : -5), y: e.y - 3, vx: J.rr(-0.4, 0.4), vy: -0.7, life: 34, fade: true });
          }
        } else if (this.beatT === 15) S.hat();
        if (this.disco % 15 === 0) this.gather();
        if (this.disco === 0) this.endDisco();
      }
      this.ballY = J.approach(this.ballY, this.disco > 0 ? 42 + (J.view.safeT || 0) : -26, 2); // hangs just under the HUD chips
      for (const m of this.emb) if (m.on && ++m.t > 28) m.on = 0;
    }
    draw(ctx, cx, cy) {
      const vw = J.view.w, vh = J.view.h;
      if (this.clock > 0) this.drawClock(ctx, vw, vh);
      if (this.nMarks) this.drawSeer(ctx, cx, cy);
      if (this.disco > 0 || this.ballY > -26) this.drawDisco(ctx, vw, vh);
      for (const m of this.emb) {
        if (!m.on) continue;
        const k = m.t / 28;
        A.draw(ctx, m.name, Math.round(m.x - cx), Math.round(m.y - cy - k * 18), { scale: 1 + J.ease.outQuad(k) * 2.5, alpha: Math.max(0, 1 - k) });
      }
      this.drawChips(ctx, vw);
    }
    // a blue wash, a cool frame and a clock bezel of twelve tick bars round the screen; the lit one steps each tick
    drawClock(ctx, vw, vh) {
      const k = Math.min(1, (this.clockN - this.clock) / 12, this.clock / 30); // fade in / out
      ctx.globalAlpha = k;
      ctx.fillStyle = this.tickT > 3 ? 'rgba(70,110,255,0.19)' : 'rgba(70,110,255,0.13)'; ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = 'rgba(150,190,255,0.32)'; // frame
      ctx.fillRect(0, 0, vw, 3); ctx.fillRect(0, vh - 3, vw, 3); ctx.fillRect(0, 3, 3, vh - 6); ctx.fillRect(vw - 3, 3, 3, vh - 6);
      ctx.fillStyle = 'rgba(150,190,255,0.16)';
      ctx.fillRect(3, 3, vw - 6, 2); ctx.fillRect(3, vh - 5, vw - 6, 2); ctx.fillRect(3, 5, 2, vh - 10); ctx.fillRect(vw - 5, 5, 2, vh - 10);
      const lit = Math.floor((this.clockN - this.clock) / 30) % 12, hx = vw / 2, hy = vh / 2;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU, dx = Math.sin(a), dy = -Math.cos(a);
        const sx = Math.abs(dx) > 0.001 ? (hx - 9) / Math.abs(dx) : 1e9, sy = Math.abs(dy) > 0.001 ? (hy - 9) / Math.abs(dy) : 1e9;
        const s = Math.min(sx, sy), side = sx < sy; // on a left / right edge: the bar lies flat
        const x = Math.round(hx + dx * s), y = Math.round(hy + dy * s), on = i === lit, big = i % 3 === 0;
        const L = big ? 9 : 6, W = big ? 3 : 2, w = side ? L : W, h = side ? W : L;
        ctx.globalAlpha = k * (on ? 1 : 0.6);
        ctx.fillStyle = OUT; ctx.fillRect(x - (w >> 1) - 1, y - (h >> 1) - 1, w + 2, h + 2);
        ctx.fillStyle = on ? '#ffffff' : big ? '#d6e4ff' : '#9cb8f0'; ctx.fillRect(x - (w >> 1), y - (h >> 1), w, h);
        if (on) A.drawGlow(ctx, x, y, this.tickT > 0 ? 10 : 7, '#8ee0ff', 0.9);
      }
      ctx.globalAlpha = 1;
    }
    // marching-ant outlines round every secret in view
    drawSeer(ctx, cx, cy) {
      const room = this.level.room, ant = (this.t >> 2) & 3, fade = this.seer < 90 ? (this.seer >> 3) & 1 : 0;
      if (fade) return;
      const pulse = 0.16 + 0.1 * Math.sin(this.t * 0.15);
      for (let i = 0; i < this.nMarks; i++) {
        const q = this.marks[i], X = Math.round(q.x - cx), Y = Math.round(q.y - cy);
        if (q.k === 100) { // secret / hidden door
          A.draw(ctx, 'door', X + 8, Y + 32, { alpha: 0.5 });
          this.ants(ctx, X, Y, q.w, q.h, ant, true, true, true, true);
          if ((this.t >> 4) & 1) J.font.draw(ctx, '^', X + 8, Y - 9, { color: '#e8c0ff', outline: OUT, align: 'center' });
          continue;
        }
        if (q.k === 101) { // secret zone: a twinkling star
          const r = 3 + ((this.t >> 3) & 1);
          ctx.fillStyle = '#e8c0ff'; ctx.fillRect(X + 8 - r, Y + 8, r * 2 + 1, 1); ctx.fillRect(X + 8, Y + 8 - r, 1, r * 2 + 1);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(X + 7, Y + 7, 3, 3);
          continue;
        }
        const same = (dx, dy) => room.tileAt(q.tx + dx, q.ty + dy) === q.k;
        ctx.globalAlpha = pulse; ctx.fillStyle = q.k === T.CRACKED ? '#ffb070' : '#b07af0'; ctx.fillRect(X, Y, 16, 16); ctx.globalAlpha = 1;
        this.ants(ctx, X, Y, 16, 16, ant, !same(0, -1), !same(1, 0), !same(0, 1), !same(-1, 0));
        if (q.k === T.HIDDEN) J.font.draw(ctx, '?', X + 8, Y + 4, { color: '#ffffff', outline: OUT, align: 'center' });
      }
    }
    ants(ctx, X, Y, w, h, ph, top, right, bottom, left) {
      for (let s = 0; s < 2; s++) {
        ctx.fillStyle = s ? '#ffffff' : '#9a4af0';
        const o = s ? ph : (ph + 2) & 3;
        for (let i = o; i < w; i += 4) { if (top) ctx.fillRect(X + i, Y, 2, 1); if (bottom) ctx.fillRect(X + w - 1 - i - 1, Y + h - 1, 2, 1); }
        for (let i = o; i < h; i += 4) { if (right) ctx.fillRect(X + w - 1, Y + i, 1, 2); if (left) ctx.fillRect(X, Y + h - 1 - i - 1, 1, 2); }
      }
    }
    // the mirror ball drops in on its line; coloured beams sweep, glitter crosses the screen
    drawDisco(ctx, vw, vh) {
      const bx = Math.round(vw / 2), by = Math.round(this.ballY), on = this.disco > 0;
      if (on) {
        const k = Math.min(1, (this.discoN - this.disco) / 20, this.disco / 20);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {
          const a = Math.PI / 2 + Math.sin(this.t * 0.024 + i * 1.9) * 1.05, w = 0.085;
          ctx.globalAlpha = (0.12 + (this.beatT < 5 ? 0.07 : 0)) * k; ctx.fillStyle = BEAM[i];
          ctx.beginPath(); ctx.moveTo(bx, by + 11);
          ctx.lineTo(bx + Math.cos(a - w) * 420, by + 11 + Math.sin(a - w) * 420); ctx.lineTo(bx + Math.cos(a + w) * 420, by + 11 + Math.sin(a + w) * 420);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = (this.beatT < 6 ? 0.08 : 0.04) * k; ctx.fillStyle = BEAM[(this.beatN + 4) & 3]; ctx.fillRect(0, 0, vw, vh); ctx.globalAlpha = 1;
        for (let i = 0; i < 16; i++) {
          const a = this.t * 0.011 + i * 2.39996, x = (((Math.cos(a) * 0.5 + 0.5) * vw + i * 37 + this.t * 0.9) % vw + vw) % vw, y = (((i * 53 + Math.sin(a * 1.3) * 40) % vh) + vh) % vh;
          ctx.fillStyle = (i + (this.t >> 3)) % 3 ? '#ffffff' : BEAM[i & 3];
          ctx.fillRect(Math.round(x), Math.round(y), (i + (this.t >> 2)) % 5 ? 1 : 2, (i + (this.t >> 2)) % 5 ? 1 : 2);
        }
      }
      if (by <= -24) return;
      ctx.fillStyle = OUT; ctx.fillRect(bx - 1, 0, 3, Math.max(0, by + 1)); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(bx, 0, 1, Math.max(0, by + 1));
      A.draw(ctx, 'blk_mirrorball', bx, by, {});
      for (let i = 0; i < 4; i++) {
        const s = this.t >> 2;
        if (J.hash(i, s, 7) > 0.6) continue;
        const px = bx - 8 + ((J.hash(i, s, 3) * 16) | 0), py = by + 4 + ((J.hash(i, s, 5) * 15) | 0);
        ctx.fillStyle = i ? BEAM[i & 3] : '#ffffff'; ctx.fillRect(px, py, 1, 1);
      }
    }
    // HUD chips (top centre): icon + time bar for each running effect
    drawChips(ctx, vw) {
      const list = [this.clock > 0, this.mag > 0, this.seer > 0, this.disco > 0];
      let n = 0;
      for (const v of list) if (v) n++;
      if (!n) return;
      const st = J.view.safeT || 0, y = 27 + st;
      let x = Math.round(vw / 2 - (n * 34 - 4) / 2);
      if (this.clock > 0) { this.chip(ctx, x, y, 'blk_ico_clock', this.clock / this.clockN, '#8ee0ff', this.clock); x += 34; }
      if (this.mag > 0) { this.chip(ctx, x, y, 'blk_ico_magnet', this.mag / this.magN, '#ff7a8a', this.mag); x += 34; }
      if (this.seer > 0) { this.chip(ctx, x, y, 'blk_ico_seer', this.seer / this.seerN, '#c890ff', this.seer); x += 34; }
      if (this.disco > 0) { this.chip(ctx, x, y, 'blk_ico_disco', this.disco / this.discoN, BEAM[this.beatN & 3], this.disco); }
    }
    chip(ctx, x, y, ico, frac, col, left) {
      const blink = left < 120 && (left >> 3) & 1;
      ctx.fillStyle = OUT; ctx.fillRect(x - 1, y - 1, 32, 13);
      ctx.fillStyle = 'rgba(28,16,44,0.85)'; ctx.fillRect(x, y, 30, 11);
      ctx.fillStyle = '#8a7aa8'; ctx.fillRect(x, y, 30, 1);
      A.draw(ctx, ico, x + 6, y + 10, blink ? { alpha: 0.4 } : NONE);
      ctx.fillStyle = OUT; ctx.fillRect(x + 12, y + 3, 16, 5);
      const w = Math.max(1, Math.ceil(14 * frac));
      ctx.fillStyle = blink ? '#ff6a5a' : col; ctx.fillRect(x + 13, y + 4, w, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 13, y + 4, w, 1);
    }
  }
  // the level's host, made on first use; it moves with Jamie through doors
  function hostOf(L) {
    let h = L._blkHost;
    if (h && !h.dead) return h;
    h = L._blkHost = new Host(L); L.add(h);
    if (!own(L, 'enterRoom')) {
      const enter = L.enterRoom;
      L.enterRoom = function (name, pos) {
        enter.call(this, name, pos);
        const fx = this._blkHost;
        if (fx && !fx.dead && fx.room !== this.room) {
          const old = fx.room && fx.room.entities, i = old ? old.indexOf(fx) : -1;
          if (i >= 0) old.splice(i, 1);
          this.add(fx); fx.onRoom();
        }
      };
    }
    return h;
  }

  // ======================= the shared block =======================
  class Block extends Ent {
    constructor(L, x, y, args, kind) {
      super(L, x, y, 16, 16);
      this.kind = kind; this.solid = true; this.args = args;
      this.bx = x; this.by = y; this.bumpT = 0; this.bumpDir = -1; this.flashT = 0; this.shakeT = 0; this.cool = 0;
      this.spent = false; this.seen = new WeakSet(); this._pvy = 0; this._on = false; this._ppound = false; this._src = null;
      this.phase = ((x / 16) * 37 + (y / 16) * 13) % 220; this.X = 0; this.Y = 0;
    }
    update() {
      this.t++;
      if (this.bumpT > 0) this.bumpT--;
      if (this.flashT > 0) this.flashT--;
      if (this.shakeT > 0) this.shakeT--;
      if (this.cool > 0) this.cool--;
      this.sense();
      if (!this.dead) this.tick();
    }
    tick() {}
    busy() { return false; }
    sense() {
      const p = this.p;
      let how = null;
      this._src = p;
      if (this.solid) {
        if (bonked(this, p)) how = 'bonk';
        else if (this._ppound && p.onGround && p.ground === this && !this._on) how = 'pound';
        else if (this.onScreen(16)) how = this.struckBy(p);
      }
      track(this, p);
      this._ppound = playerAlive(p) && pounding(p);
      if (how && this.cool <= 0) { this.cool = 12; this.react(how, this._src); }
    }
    struckBy(p) {
      const x = this.x, y = this.y, w = this.w, h = this.h;
      if (playerAlive(p)) {
        if (p.y + p.h > y + 1 && p.y < y + h - 1 && p.x + p.w >= x - 3 && p.x <= x + w + 3) {
          if (p.dashT > 0) return 'dash';
          if (p.mega > 0) return 'mega';
          if (p.mode && p.mode.name === 'drill') return 'drill';
        }
        if (p.swingT === 14 && p.state === 'normal' && p.has && p.has('hammer')) {
          const bx = p.facing > 0 ? p.cx - 2 : p.cx - 30;
          if (bx < x + w && bx + 32 > x && p.y - 12 < y + h && p.y + p.h + 4 > y) return 'hammer';
        }
      }
      const H = hitters(this.level), list = H.list;
      for (let i = 0; i < list.length; i++) {
        const e = list[i], k = H.kind[i];
        if (this.seen.has(e)) continue;
        let hit = false;
        if (k === 1) {
          const g = 3 + Math.abs(e.vx || 0);
          hit = e.x + e.w > x - g && e.x < x + w + g && e.y + e.h > y + 1 && e.y < y + h - 1;
          if (hit) deflect(e);
        } else if (k === 2) hit = Math.hypot(e.cx - this.cx, e.cy - this.cy) < (e.R !== undefined ? e.R + 10 : 34);
        else if (k === 3) hit = e.x < x + w + 2 && e.x + e.w > x - 2 && e.y < y + h + 2 && e.y + e.h > y - 2;
        else if (k === 4) { if (e.x + e.w >= x - 2 && e.x <= x + w + 2 && e.y + e.h > y + 2 && e.y < y + h - 2) { this._src = e; return 'shell'; } continue; }
        if (hit) { this.seen.add(e); this._src = e; return k === 1 ? 'shot' : k === 2 ? 'blast' : 'zap'; }
      }
      return null;
    }
    react(how, src) {
      const L = this.level;
      this.bumpT = 10; this.bumpDir = how === 'bonk' ? -1 : how === 'pound' ? 1 : 0;
      if (!this.bumpDir) this.shakeT = 12;
      this.flashT = 5;
      const ix = how === 'bonk' || how === 'pound' || !src || src.cx === undefined ? this.cx : J.clamp(src.cx, this.x, this.x + this.w);
      const iy = how === 'bonk' ? this.y + this.h : how === 'pound' ? this.y : this.cy;
      L.particles.add({ type: 'pow', x: ix, y: iy, size: 2, color: '#ffffff' });
      if (how === 'bonk') {
        this.knockTop(src);
        L.particles.add({ type: 'smoke', x: this.x + 2, y: this.y - 1, vx: -0.7, vy: -0.8, life: 14, size: 2, color: '#fff6e0' });
        L.particles.add({ type: 'smoke', x: this.x + this.w - 2, y: this.y - 1, vx: 0.7, vy: -0.8, life: 14, size: 2, color: '#fff6e0' });
        L.cam.punch(0, -1);
      } else if (how === 'pound') { L.dust(this.cx - 6, this.y, 3, -1); L.dust(this.cx + 6, this.y, 3, 1); }
      else J.fx.hitSpark(L, ix, iy, '#ffe27a', 0.5);
      if (this.spent || this.busy()) { this.dud(how); return; }
      this.struck(how, src);
    }
    dud() { S.thunk(); }
    struck() {}
    // a bonk knocks out foes standing on the block and grabs coins sitting on it
    knockTop(src) {
      const L = this.level;
      for (const e of L.entities) {
        if (e.dead || e === this || e.x + e.w <= this.x - 1 || e.x >= this.x + this.w + 1 || Math.abs(e.y + e.h - this.y) > 3) continue;
        if (e.enemy && !e.dying && e.hit) e.hit('bump', src);
        else if (e.kind === 'coin' && !e._pb && e.collect) e.collect();
        else if (e.kind === 'item' && !e.emerge && e.mover) { e.vy = -4; e.y -= 1; }
      }
    }
    // screen anchor (bottom centre of the box) with the bump folded in; false when off screen
    at(cx, cy) {
      if (!vis(this.x, this.y - 8, this.w, this.h + 16, cx, cy)) return false;
      const k = this.bumpT > 0 ? Math.sin(this.bumpT / 10 * Math.PI) : 0;
      this.X = Math.round(this.x - cx) + (this.w >> 1) + (this.shakeT > 0 ? ((this.shakeT >> 1) & 1 ? 1 : -1) * Math.ceil(this.shakeT / 6) : 0);
      this.Y = Math.round(this.y - cy) + this.h + Math.round(k * 4 * this.bumpDir);
      return true;
    }
    paint(ctx, name, o) { A.draw(ctx, name, this.X, this.Y, o || (this.flashT > 2 ? SIL : NONE)); }
    // a glint that sweeps across the face now and then
    shine(ctx) {
      const g = (this.t + this.phase) % 220;
      if (g >= 26 || this.flashT) return;
      const X0 = this.X - 8, Y0 = this.Y - 16;
      ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff';
      for (let r = 2; r <= 13; r++) { const c = g - r; if (c >= 2 && c <= 12) ctx.fillRect(X0 + c, Y0 + r, c < 12 ? 2 : 1, 1); }
      ctx.globalAlpha = 1;
    }
  }

  // ======================= 1. CLOCK =======================
  class ClockBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'clockblock'); this.secs = Math.max(1, num(args[0], 8)); this.used = false; this.light = 0; this.lightColor = '#8ee0ff'; }
    busy() { return this.used; }
    struck() {
      const L = this.level, H = hostOf(L);
      this.used = true; this.light = 40;
      H.startClock(this.secs * 60); H.emblem('blk_ico_clock', this.cx, this.y);
      L.flash('#8ec8ff', 8, 0.35); L.hitstop(4); L.cam.addTrauma(0.2);
      J.fx.shockwave(L, this.cx, this.cy, 96, '#ffffff', '#8ee0ff');
      L.particles.burst(this.cx, this.cy, 12, { type: 'star', color: ['#ffffff', '#8ee0ff', '#d8ecff'], speed: 3, speedMin: 1, life: 30, size: 2, fade: true, drag: 0.92 });
      L.popText(this.cx, this.y - 10, 'SLOW TIME!', '#8ee0ff');
    }
    tick() {
      if (this.used) { const H = this.level._blkHost; if (!H || H.clock <= 0) { this.spent = true; this.light = 0; } }
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (this.spent) { this.paint(ctx, 'blk_clock_spent'); return; }
      if (this.used) { // running: the hand crawls round, the dial glows
        A.drawGlow(ctx, this.X, this.Y - 8, 14, '#5a8aff', 0.5 + 0.3 * Math.sin(this.t * 0.2));
        this.paint(ctx, 'blk_clock' + ((this.t >> 5) & 7)); return;
      }
      if (this.t % 160 < 14) this.X += (this.t >> 1) & 1 ? 1 : -1; // the alarm bells rattle now and then
      this.paint(ctx, 'blk_clock' + ((this.t >> 3) & 7));
      this.shine(ctx);
    }
  }

  // ======================= 2. SLOT =======================
  const STRIP = ['coin', 'heart', 'skull', 'power', 'coin', '1up', 'skull'];
  const FACE = { coin: 'blk_face_coin', heart: 'blk_face_heart', skull: 'blk_face_skull', power: 'blk_face_power', '1up': 'blk_face_1up' };
  class SlotBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'slotblock'); this.pos = Math.floor(x / 16) % STRIP.length; this.used = false; this.st = 0; this.from = 0; this.to = 0; this.lever = 0; this.pay = 0; this.win = 0; this.light = 0; this.lightColor = '#ffd84a'; }
    busy() { return this.used; }
    struck() {
      this.used = true; this.st = 1; this.from = this.pos; this.to = Math.round(this.pos); this.lever = 16;
      S.clunk(); this.alwaysAwake = true;
    }
    tick() {
      const L = this.level, n = STRIP.length;
      if (this.lever > 0) this.lever--;
      if (this.win > 0 && --this.win === 0) this.light = 0;
      if (!this.used) { // spinning; a soft clicking while Jamie is near
        const f0 = Math.floor(this.pos); this.pos += 0.11;
        if (Math.floor(this.pos) !== f0 && Math.abs(this.p.cx - this.cx) < 90 && Math.abs(this.p.cy - this.cy) < 70) S.reel();
        if (this.pos >= n) this.pos -= n;
        return;
      }
      if (this.st > 0) { // the reel stops: overshoots its face and settles back
        const k = Math.min(1, this.st / 18);
        this.pos = this.from + (this.to - this.from) * J.ease.outBack(k);
        if (++this.st > 18) { this.st = 0; this.pos = this.to; this.payout(STRIP[((this.to % n) + n) % n]); }
        return;
      }
      if (this.pay > 0 && this.t % 6 === 0) { this.pay--; L.addCoin(this.cx, this.y); L.add(new J.CoinPop(L, this.cx, this.y)); if (!this.pay) this.spent = true; }
    }
    payout(face) {
      const L = this.level, x = this.cx, y = this.y;
      S.reelStop(); this.bumpT = 8; this.bumpDir = -1;
      if (face === 'skull') {
        S.dud(); this.shakeT = 16; this.spent = true;
        J.fx.poof(L, x, y - 4, 0.8, ['#5a5a78', '#3a3a58', '#8a8aa8']);
        L.popText(x, y - 10, 'DUD...', '#a8a8c8');
        return;
      }
      S.jackpot(); this.win = 50; this.light = 36; L.hitstop(3);
      L.particles.burst(x, y + 6, 14, { type: 'star', color: ['#ffffff', '#ffe27a', '#ffd060'], speed: 3, speedMin: 1, angle: -Math.PI / 2, spread: 2.2, life: 26, size: 2, fade: true, drag: 0.92 });
      L.particles.add({ type: 'ring', x, y: y + 6, r0: 4, r1: 22, life: 12, color: '#ffe27a' });
      if (face === 'coin') { this.pay = 5; L.popText(x, y - 10, 'JACKPOT!', '#ffe27a'); return; }
      this.spent = true;
      givePrize(L, face === 'power' ? 'ability' : face, x, y);
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      const X = this.X, Y = this.Y, n = STRIP.length;
      const bulbs = this.win > 0 ? (this.t >> 1) % 3 : this.used ? 0 : (this.t >> 3) % 3;
      this.paint(ctx, this.spent && !this.win ? 'blk_slot_spent' : 'blk_slot' + bulbs);
      // the reel in its window (x 4..11, y 3..10)
      ctx.save(); ctx.beginPath(); ctx.rect(X - 4, Y - 13, 8, 8); ctx.clip();
      const f = Math.floor(this.pos), fr = this.pos - f;
      for (let k = -1; k <= 1; k++) {
        const idx = (((f + k) % n) + n) % n;
        A.draw(ctx, FACE[STRIP[idx]], X, Y - 5 + Math.round((k - fr) * 9), this.spent && !this.win ? DIM : this.win > 0 && this.win % 8 < 4 && k === 0 ? SIL : NONE);
      }
      if (!this.used) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(X - 4, Y - 13 + ((this.t * 3) & 7), 8, 1); } // spin blur
      ctx.restore();
      A.draw(ctx, this.lever > 0 ? 'blk_lever1' : 'blk_lever0', X + 8, Y - 4, NONE);
      if (!this.used) this.shine(ctx);
    }
  }

  // ======================= 3. QUAKE =======================
  class QuakeBlock extends Block {
    constructor(L, x, y, args) {
      super(L, x, y, args, 'quakeblock');
      this.ch = J.clamp(Math.round(num(args[0], 3)), 1, 3); this.waveT = -1; this.waveX = 0; this.waveY = 0; this.pend = []; this.light = 16; this.lightColor = '#ff8a2a';
      this.size();
    }
    size() { const s = [10, 12, 14, 16][this.ch]; this.w = s; this.h = s; this.x = this.bx + 8 - s / 2; this.y = this.by + 8 - s / 2; }
    struck() {
      const L = this.level, p = this.p;
      this.ch--;
      S.rumble(); L.shake(8, 34); L.cam.addTrauma(0.55); L.hitstop(5); L.flash('#ffb060', 6, 0.22);
      // the shock runs along the floor under Jamie (or under the block) out to both screen edges
      let gy = this.by + 16;
      if (playerAlive(p) && p.onGround) gy = p.y + p.h;
      else for (let ty = Math.floor((this.by + 16) / TS); ty < Math.floor((this.by + 16) / TS) + 14; ty++) if (SOLID.has(L.room.tileAt(Math.floor(this.cx / TS), ty))) { gy = ty * TS; break; }
      this.waveT = 0; this.waveX = this.cx; this.waveY = gy; this.pend.length = 0;
      for (const e of L.entities) if (e.enemy && !e.dead && !e.dying && e.gravity && e.onGround && inView(L, e, 8) && canSpell(e)) this.pend.push(e, Math.round(Math.abs(e.cx - this.cx) / 7));
      for (let k = 0; k < 8; k++) L.particles.add({ type: 'debris', x: this.cx + J.rr(-6, 6), y: this.cy + J.rr(-6, 6), vx: J.rr(-2.2, 2.2), vy: J.rr(-4.5, -1.5), g: 0.3, life: 46, color: '#b85a24', color2: '#5a2414' });
      J.fx.shockwave(L, this.cx, this.cy, 34, '#ffe27a', '#ff8a2a');
      L.popText(this.cx, this.y - 10, this.ch > 0 ? 'QUAKE! x' + this.ch : 'QUAKE!', '#ffb060');
      if (this.ch > 0) { this.size(); L.refreshSolids(); return; }
      // the last charge: the block falls apart into a pile of rubble
      this.spent = true; this.solid = false; this.w = 10; this.h = 9; this.x = this.bx + 3; this.y = this.by + 7; this.vy = -2; this.light = 0;
      L.refreshSolids(); S.crack();
    }
    tick() {
      const L = this.level;
      if (this.spent) { this.vy = Math.min(this.vy + 0.3, 6); J.phys.moveY(this, L.room); if (this.y > L.room.pxH + 32) this.dead = true; }
      if (this.waveT < 0) return;
      const t = ++this.waveT, d = t * 7;
      for (let i = 0; i < this.pend.length; i += 2) if (this.pend[i] && this.pend[i + 1] <= t) { flipFoe(L, this.pend[i], 240); this.pend[i] = null; }
      if (t % 2 === 0) for (let s = -1; s <= 1; s += 2) {
        const fx = this.waveX + s * d;
        let gy = this.waveY;
        const tx = Math.floor(fx / TS), ty = Math.floor(gy / TS);
        if (SOLID.has(L.room.tileAt(tx, ty - 1))) gy -= TS; else if (!SOLID.has(L.room.tileAt(tx, ty))) gy += TS;
        L.particles.add({ type: 'debris', x: fx, y: gy - 2, vx: s * J.rr(0.2, 1), vy: J.rr(-3.2, -1.6), g: 0.32, life: 22, color: '#c8955a', color2: '#5e3a24' });
        L.particles.add({ type: 'smoke', x: fx, y: gy - 3, vx: s * 0.4, vy: -0.5, life: 16, size: 3, color: '#e8dcc8' });
      }
      if (d > J.view.w) { this.waveT = -1; this.pend.length = 0; }
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (this.spent) { this.paint(ctx, 'blk_quake0'); return; }
      const f = (this.t >> 3) % 3;
      if (this.t % 90 < 8) this.X += (this.t & 1) ? 1 : -1; // a tremor runs through it
      A.drawGlow(ctx, this.X, this.Y - this.h / 2, 9 + f, '#ff8a2a', 0.35);
      this.paint(ctx, 'blk_quake' + this.ch + '_' + f);
      if (this.ch === 3) this.shine(ctx);
    }
  }

  // ======================= 4. FROST =======================
  class FrostBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'frostblock'); this.light = 14; this.lightColor = '#8ee0ff'; }
    struck() {
      const L = this.level, x = this.cx, y = this.cy;
      this.spent = true; this.light = 0;
      S.frost(); J.audio.play('freeze'); L.flash('#d8f8ff', 10, 0.45); L.hitstop(5); L.cam.addTrauma(0.25);
      J.fx.shockwave(L, x, y, 110, '#ffffff', '#8ee0ff');
      L.particles.burst(x, y, 16, { type: 'shard', color: ['#ffffff', '#bff4ff', '#8ee0ff'], color2: '#5aa8d8', speed: 3.6, speedMin: 1.2, life: 30, size: 2, fade: true });
      let n = 0;
      for (const e of L.entities) {
        if (e.enemyShot && !e.dead && inView(L, e, 0)) { e.dead = true; L.particles.burst(e.cx, e.cy, 4, { type: 'shard', color: ['#ffffff', '#bff4ff'], color2: '#5aa8d8', speed: 1.6, life: 20, size: 2, fade: true }); continue; }
        if (!e.enemy || e.dead || e.dying || e.isBoss || e.iceproof || e.projectile || e.flatT > 0 || typeof e.freeze !== 'function' || !inView(L, e, 0)) continue;
        endSpell(e); e.freeze(); n++;
        const c = L.entities[L.entities.length - 1];
        if (c && c.kind === 'icecube' && c.frozen === e) c.life = 360;
        // a frosty trail from the block to each foe
        for (let k = 1; k <= 7; k++) L.particles.add({ type: 'star', x: x + (e.cx - x) * k / 7, y: y + (e.cy - y) * k / 7, delay: k * 2, life: 14, size: k === 7 ? 2 : 1, color: k & 1 ? '#ffffff' : '#bff4ff', fade: true });
        L.particles.add({ type: 'ring', x: e.cx, y: e.cy, r0: 2, r1: 14, life: 12, delay: 14, color: '#bff4ff' });
      }
      L.popText(x, this.y - 10, n ? 'FREEZE!' : 'BRRR...', '#bff4ff');
      if (n > 1) L.popScore(x, this.y - 26, n * 100);
    }
    tick() {
      if (!this.spent && this.t % 70 === 0 && this.onScreen(0)) { // a drip off an icicle
        const k = (this.t / 70) % 3 | 0;
        this.level.particles.add({ x: this.cx - 4 + k * 4, y: this.y + 18, vy: 0.2, g: 0.15, life: 26, size: 1, color: '#bff4ff' });
      }
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (this.spent) { this.paint(ctx, 'blk_frost_spent'); return; }
      this.paint(ctx, 'blk_frost' + ((this.t >> 4) & 3));
      this.shine(ctx);
    }
  }

  // ======================= 5. MAGNET =======================
  class MagnetBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'magnetblock'); this.secs = Math.max(1, num(args[0], 12)); }
    struck() {
      const L = this.level, H = hostOf(L);
      this.spent = true;
      H.startMagnet(this.secs * 60); H.emblem('blk_ico_magnet', this.cx, this.y);
      S.magnet(); J.audio.play('magnet'); L.hitstop(3);
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 60, r1: 6, life: 16, color: '#ff7a8a' });
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 40, r1: 4, life: 14, delay: 6, color: '#ffffff' });
      L.popText(this.cx, this.y - 10, 'COIN MAGNET!', '#ff9aa8');
    }
    tick() {
      if (!this.spent && this.t % 24 === 0 && this.onScreen(0)) { // a speck of gold drawn into the poles
        const s = (this.t / 24) & 1 ? 1 : -1;
        this.level.particles.add({ x: this.cx + s * 5, y: this.y + 30, vy: -1.1, life: 12, size: 1, color: '#ffe27a', fade: true });
      }
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (this.spent) { this.paint(ctx, 'blk_magnet_spent'); return; }
      this.paint(ctx, 'blk_magnet' + ((this.t >> 3) % 3));
      this.shine(ctx);
    }
  }

  // ======================= 6. HEART =======================
  class HeartFly extends Ent {
    constructor(L, x, y) { super(L, x - 5, y - 10, 10, 10); this.layer = 'front'; this.alwaysAwake = true; this.vy = -3; this.light = 24; this.lightColor = '#ff7aa8'; }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      if (!playerAlive(p)) { this.dead = true; J.fx.poof(L, this.cx, this.cy, 0.5, ['#ff9ac0', '#ffe2f0']); return; }
      if (this.t < 14) { this.y += this.vy; this.vy *= 0.85; }
      else {
        const dx = p.cx - this.cx, dy = p.y + 8 - this.cy, d = Math.hypot(dx, dy) || 1, s = Math.min(6, 1.5 + this.t * 0.12);
        this.x += dx / d * Math.min(s, d); this.y += dy / d * Math.min(s, d);
        if (d < 8) { this.dead = true; p.collect('heart', this.cx, this.y); S.heal(); L.particles.burst(p.cx, p.y + 8, 10, { type: 'star', color: ['#ffffff', '#ff9ac0', '#ff4a7a'], speed: 2.4, life: 22, size: 2, fade: true }); return; }
      }
      if (this.t % 3 === 0) L.particles.add({ x: this.cx + J.rr(-3, 3), y: this.cy + J.rr(-3, 3), life: 14, size: 1, color: J.pick(['#ffffff', '#ff9ac0']), fade: true });
    }
    draw(ctx, cx, cy) {
      const s = 1 + Math.sin(this.t * 0.5) * 0.1;
      A.draw(ctx, 'blk_heartfly', Math.round(this.cx - cx), Math.round(this.y + this.h - cy), { scale: s, glow: '#ff7aa8', glowR: 10 });
    }
  }
  class HeartBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'heartblock'); this.light = 18; this.lightColor = '#ff7aa8'; }
    struck() {
      const L = this.level, p = this.p;
      if (p.hearts >= 3) { // full health: it keeps its heart for later
        this.shakeT = 14; S.full(); L.popText(this.cx, this.y - 10, 'FULL!', '#ffb0c8'); this.cool = 30;
        return;
      }
      this.spent = true; this.light = 0;
      L.add(new HeartFly(L, this.cx, this.y));
      J.audio.play('sprout'); L.hitstop(3);
      L.particles.burst(this.cx, this.y, 10, { type: 'star', color: ['#ffffff', '#ff9ac0', '#ff4a7a'], speed: 2.6, angle: -Math.PI / 2, spread: 2, life: 22, size: 2, fade: true });
      L.particles.add({ type: 'ring', x: this.cx, y: this.y - 4, r0: 3, r1: 16, life: 12, color: '#ff9ac0' });
    }
    tick() {
      if (this.spent) return;
      const p = this.p, per = this.per();
      if (this.t % per === 0 && p.hearts < 3 && playerAlive(p) && Math.abs(p.cx - this.cx) < 150 && Math.abs(p.cy - this.cy) < 110) S.beat(p.hearts <= 1 ? 0.9 : 0.5);
    }
    per() { const h = this.p.hearts; return h <= 1 ? 30 : h < 3 ? 44 : 80; }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (this.spent) { this.paint(ctx, 'blk_heart_spent'); return; }
      const ph = this.t % this.per(), beat = ph < 5 || (ph >= 9 && ph < 13);
      if (beat) A.drawGlow(ctx, this.X, this.Y - 8, 12, '#ff4a7a', 0.5);
      this.paint(ctx, beat ? 'blk_heart1' : 'blk_heart0');
      this.shine(ctx);
    }
  }

  // ======================= 7. BRIDGE =======================
  const BRIDGE_LIFE = 420, BRIDGE_BLINK = 120;
  class Planks extends Ent { // the one-way walkway a bridge block unrolls
    constructor(L, blk) { super(L, blk.x, blk.y, 0, 6); this.blk = blk; this.platform = true; this.dx = 0; this.dy = 0; this.alwaysAwake = true; this.kind = 'planks'; }
    update() { this.t++; }
    draw(ctx, cx, cy) { this.blk.drawPlanks(ctx, cx, cy); }
  }
  class BridgeBlock extends Block {
    constructor(L, x, y, args) {
      super(L, x, y, args, 'bridgeblock');
      const d = String(args[0] || 'r').toLowerCase();
      this.dir = d === 'l' || d === 'u' ? d : 'r'; this.len = Math.max(1, Math.round(num(args[1], 6)));
      this.state = 0; this.st = 0; this.n = 0; this.plat = null; this.rest = 0; this.lad = [];
    }
    busy() { return this.state !== 0 || this.rest > 0; }
    struck() {
      this.state = 1; this.st = 0; this.n = 0; this.alwaysAwake = true;
      J.audio.play('whoosh'); S.clunk();
      if (this.dir !== 'u') { this.plat = this.level.add(new Planks(this.level, this)); this.place(); }
    }
    cell(i) { return this.dir === 'u' ? [this.bx / TS, this.by / TS - i] : [this.bx / TS + (this.dir === 'r' ? i : -i), this.by / TS]; }
    canGrow() {
      const [tx, ty] = this.cell(this.n + 1), t = this.level.room.tileAt(tx, ty);
      return this.dir === 'u' ? t === T.EMPTY && ty >= 0 : !SOLID.has(t) && tx >= 0 && tx < this.level.room.w;
    }
    place() { const pl = this.plat; if (!pl) return; pl.w = this.n * TS; pl.x = this.dir === 'r' ? this.bx + TS : this.bx - this.n * TS; pl.y = this.by; }
    grow() {
      const L = this.level;
      this.n++;
      const [tx, ty] = this.cell(this.n);
      if (this.dir === 'u') { L.room.setTile(tx, ty, T.VINE); this.lad.push(ty); } else this.place();
      S.plank(this.n);
      L.particles.add({ type: 'smoke', x: tx * TS + 8, y: ty * TS + (this.dir === 'u' ? 12 : 4), vy: -0.4, life: 14, size: 2, color: '#e8dcc8' });
    }
    shrink() {
      const L = this.level, [tx, ty] = this.cell(this.n);
      if (this.dir === 'u') { if (L.room.tileAt(tx, ty) === T.VINE) L.room.setTile(tx, ty, T.EMPTY); this.lad.pop(); }
      this.n--; this.place();
      for (let k = 0; k < 3; k++) L.particles.add({ type: 'debris', x: tx * TS + 3 + k * 5, y: ty * TS + (this.dir === 'u' ? 8 : 3), vx: J.rr(-0.8, 0.8), vy: J.rr(-1.6, 0), g: 0.25, life: 40, color: '#c8955a', color2: '#4e2c18' });
      if (this.n % 2 === 0) S.crack();
    }
    tick() {
      if (this.rest > 0) { if (--this.rest === 0) { J.audio.play('pop'); this.bumpT = 8; this.bumpDir = -1; } }
      if (!this.state) return;
      this.st++;
      if (this.state === 1) { // unroll: a tile every 5 frames until the length or a wall
        if (this.st % 5 === 0) { if (this.n < this.len && this.canGrow()) this.grow(); else { this.state = 2; this.st = 0; } }
      } else if (this.state === 2) { // stand, then blink for the last 2 s
        if (this.st === BRIDGE_LIFE - BRIDGE_BLINK) J.audio.play('tick');
        if (this.st >= BRIDGE_LIFE) { this.state = 3; this.st = 0; }
      } else if (this.state === 3) { // crumble back from the far end
        if (this.st % 4 === 0) {
          if (this.n > 0) this.shrink();
          if (this.n <= 0) { this.state = 0; this.rest = 45; if (this.plat) { this.plat.dead = true; this.plat = null; } this.lad.length = 0; }
        }
      }
    }
    drawPlanks(ctx, cx, cy) {
      if (this.state === 2 && this.st > BRIDGE_LIFE - BRIDGE_BLINK && (this.st >> 2) & 1) return;
      const s = this.dir === 'r' ? 1 : -1;
      for (let i = 1; i <= this.n; i++) {
        const x = this.bx + 8 + s * i * TS - cx, y = this.by + 6 - cy;
        if (x < -16 || x > J.view.w + 16) continue;
        const sag = this.n > 2 && i < this.n ? Math.round(Math.sin(i / this.n * Math.PI) * 1) : 0;
        A.draw(ctx, 'blk_plank', Math.round(x), Math.round(y) + sag, NONE);
      }
      if (this.state === 1) A.draw(ctx, 'blk_plank_rolled', Math.round(this.bx + 8 + s * (this.n + 0.7) * TS - cx), Math.round(this.by + 6 - cy), { rot: 90 * ((this.t >> 1) & 3) });
    }
    draw(ctx, cx, cy) {
      if (this.dir === 'u' && this.n > 0 && !(this.state === 2 && this.st > BRIDGE_LIFE - BRIDGE_BLINK && (this.st >> 2) & 1)) {
        for (let i = 1; i <= this.n; i++) A.draw(ctx, 'blk_ladder', Math.round(this.bx + 8 - cx), Math.round(this.by - (i - 1) * TS - cy), NONE);
      }
      if (!this.at(cx, cy)) return;
      if (this.state || this.rest > 0) { this.paint(ctx, 'blk_bridge_' + this.dir + '_spent'); return; }
      this.paint(ctx, 'blk_bridge_' + this.dir + ((this.t >> 4) & 1));
      this.shine(ctx);
    }
  }

  // ======================= 8. BALLOON =======================
  const BAL_DUR = 240;
  const BAL_OFF = [[-7, -24], [0, -30], [7, -24]], BAL_VAR = ['', 'blk_bal_y', 'blk_bal_b'];
  const canFloat = (p) => playerAlive(p) && p.state === 'normal' && !p.mode && !p.climbing && !(p.mega > 0) && !p.swimming && !p._ctl;
  const balloonMode = () => ({
    name: 'balloon', t: 0, why: '',
    update(pl) {
      const L = pl.level, room = L.room, m = this, inp = J.input;
      m.t++;
      const d = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
      if (d) pl.facing = d;
      pl.vx = J.approach(pl.vx, d * 1.4, 0.1);
      pl.vy = J.approach(pl.vy, m.t > BAL_DUR - 30 ? 0.6 : -0.75, 0.09);
      J.phys.moveX(pl, room, L);
      J.phys.moveY(pl, room, L);
      if (pl.hitCeil) { L.bumpTile(pl.hitCeil.tx, pl.hitCeil.ty, pl); pl.vy = 0.6; }
      if (pl.onGround) pl.vy = Math.min(pl.vy, -0.5);
      pl.animDist += Math.abs(pl.vx);
      pl.postMove();
      if (pl.state !== 'normal') { m.why = 'hit'; return false; }
      if (inp.pressed.jump && m.t > 6) { m.why = 'jump'; pl.vy = -4.4; pl.onGround = false; pl.jumpHeld = true; pl.canDash = true; J.audio.play('jump'); return false; }
      if (m.t >= BAL_DUR) { m.why = 'time'; return false; }
      return true;
    },
    pose() { return 'hang'; },
    end() { if (!this.why) this.why = 'hit'; },
  });
  class Balloons extends Ent { // the bunch: flies from the block to Jamie's hand, lifts him, pops
    constructor(L, blk) { super(L, blk.cx - 8, blk.y - 30, 16, 30); this.blk = blk; this.state = 0; this.alwaysAwake = true; this.mode = null; this.n = 3; this.sx = blk.cx; this.sy = blk.y; this.hx = blk.cx; this.hy = blk.y; this.lost = 0; }
    hand() {
      const p = this.p, lay = p.layout, h = lay && lay.hand;
      if (h) { this.hx = p.cx + (p.facing < 0 ? -h.x - 1 : h.x); this.hy = p.y + p.h + h.y; } else { this.hx = p.cx + p.facing * 4; this.hy = p.y - 2; }
    }
    pop(i) {
      const L = this.level, o = BAL_OFF[i], x = this.hx + o[0], y = this.hy + o[1] - 6;
      S.pop();
      L.particles.burst(x, y, 7, { type: 'shard', color: [['#ff4a5a', '#ffe04a', '#5aa8ff'][i], '#ffffff'], speed: 2.4, life: 18, size: 2, fade: true });
      L.particles.add({ type: 'pow', x, y, size: 2, color: '#ffffff' });
    }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      if (this.state === 0) { // flying in
        this.hand();
        if (this.t >= 18) {
          if (canFloat(p)) { this.mode = balloonMode(); p.setMode(this.mode); p.vy = Math.min(p.vy, -1.2); this.state = 1; S.inflate(); }
          else { this.state = 2; this.t = 0; }
        }
        return;
      }
      if (this.state === 1) { // holding on
        this.hand();
        const m = this.mode, left = BAL_DUR - m.t, n = left > 60 ? 3 : left > 30 ? 2 : 1;
        while (this.n > n) { this.n--; this.pop(this.n === 2 ? 2 : 0); } // right one first, then the left
        if (p.mode === m) { if (m.t % 40 === 0) L.particles.add({ x: p.cx + J.rr(-3, 3), y: p.y + p.h, vy: 0.6, life: 14, size: 1, color: '#e8f0ff', fade: true }); return; }
        if (m.why === 'jump') { this.state = 2; this.t = 0; return; }
        for (let i = 0; i < 3; i++) if (this.n === 3 || i === 1 || (this.n === 2 && i === 0)) this.pop(i);
        this.done(); return;
      }
      // let go: the bunch drifts up and away
      this.hy -= 1.2 + this.t * 0.02; this.hx += Math.sin(this.t * 0.1) * 0.4;
      if (this.t > 70) this.done();
    }
    done() { this.dead = true; this.blk.out = false; this.blk.rest = 120; }
    draw(ctx, cx, cy) {
      let hx = this.hx, hy = this.hy;
      if (this.state === 0) { const k = J.ease.outQuad(Math.min(1, this.t / 18)); hx = this.sx + (this.hx - this.sx) * k; hy = this.sy + (this.hy - this.sy) * k; }
      const X = Math.round(hx - cx), Y = Math.round(hy - cy);
      const fade = this.state === 2 ? Math.max(0, 1 - this.t / 70) : 1;
      for (let i = 0; i < 3; i++) {
        if (this.state === 1 && !(this.n === 3 || i === 1 || (this.n === 2 && i === 0))) continue;
        const o = BAL_OFF[i], bob = Math.round(Math.sin(this.t * 0.12 + i * 2) * 1.5), bx = X + o[0], by = Y + o[1] + bob;
        ctx.fillStyle = '#e8f0ff'; ctx.globalAlpha = fade; pxLine(ctx, X, Y, bx, by); ctx.globalAlpha = 1;
        A.draw(ctx, 'blk_bal', bx, by, { variant: BAL_VAR[i], alpha: fade });
      }
    }
  }
  class BalloonBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'balloonblock'); this.out = false; this.rest = 0; }
    busy() { return this.out || this.rest > 0 || !canFloat(this.p); }
    struck() {
      const L = this.level;
      this.out = true; this.alwaysAwake = true;
      L.add(new Balloons(L, this)); S.inflate();
      L.particles.burst(this.cx, this.y, 8, { type: 'star', color: ['#ffffff', '#ff4a5a', '#ffe04a', '#5aa8ff'], speed: 2.4, angle: -Math.PI / 2, spread: 1.8, life: 22, size: 2, fade: true });
      L.popText(this.cx, this.y - 12, 'UP, UP!', '#9cc4ff');
    }
    tick() { if (this.rest > 0 && --this.rest === 0) { J.audio.play('pop'); this.bumpT = 8; this.bumpDir = -1; } }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (this.out || this.rest > 0) { this.paint(ctx, 'blk_balloon_spent'); return; }
      this.paint(ctx, 'blk_balloon' + ((this.t >> 3) & 3));
      this.shine(ctx);
    }
  }

  // ======================= 9. BOMB =======================
  class BombBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'bombblock'); this.fuse = 0; this.fuseN = 120; this.light = 0; this.lightColor = '#ff8a2a'; }
    busy() { return this.fuse > 0; }
    struck(how) { this.lightFuse(how === 'blast' ? 14 : 120); }
    lightFuse(n) {
      if (this.fuse && this.fuse <= n) return;
      this.fuse = n; this.fuseN = n; this.alwaysAwake = true; this.light = 30;
      S.fuse(); J.audio.play('charge');
      this.level.popText(this.cx, this.y - 10, n > 30 ? 'RUN!' : '!', '#ff8a6a');
    }
    tick() {
      if (!this.fuse) return;
      const L = this.level;
      this.fuse--;
      const iv = this.fuse > 80 ? 30 : this.fuse > 40 ? 15 : this.fuse > 16 ? 8 : 4;
      if (this.fuse % iv === 0) S.beep(this.fuse <= 40);
      if (this.fuse % 6 === 0) S.fuse();
      if (this.fuse % 2 === 0) L.particles.add({ x: this.cx + 3, y: this.y - 1, vx: J.rr(-1, 1), vy: J.rr(-1.8, -0.4), g: 0.08, life: 12, color: J.pick(['#ffffff', '#ffe27a', '#ff8a2a']), size: 1, glow: true });
      if (this.fuse <= 0) this.explode();
    }
    explode() {
      const L = this.level, x = this.cx, y = this.cy, p = this.p;
      this.dead = true; this.solid = false;
      L.add(new J.Blast(L, x, y, 24)); // breaks bricks and cracked walls in a 3x3, hurts foes
      J.fx.explosion(L, x, y, 1.1, { quiet: true });
      for (let k = 0; k < 6; k++) L.particles.add({ type: 'debris', x: x + J.rr(-5, 5), y: y + J.rr(-5, 5), vx: J.rr(-3, 3), vy: J.rr(-5, -2), g: 0.3, life: 50, color: '#6e6e90', color2: '#1c1c2e' });
      for (const e of L.entities) {
        if (e.dead || e === this) continue;
        const d = Math.hypot(e.cx - x, e.cy - y);
        if (e.kind === 'crate' && d < 34 && e.smash) e.smash();
        else if (e.kind === 'tnt' && d < 40 && e.ignite) e.ignite(10);
      }
      if (playerAlive(p) && hitCircle(p, x, y, 28)) p.hurt({ x: x - 4, w: 8 });
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (!this.fuse) { this.paint(ctx, 'blk_bomb' + ((this.t >> 2) & 1)); this.shine(ctx); return; }
      const f = this.fuse, hot = f < 24 ? f % 4 < 2 : f < 60 ? f % 10 < 5 : f % 20 < 10;
      const s = f < 20 ? 1 + (20 - f) * 0.012 : 1;
      A.drawGlow(ctx, this.X, this.Y - 8, 12 + (hot ? 4 : 0), '#ff6a2a', hot ? 0.8 : 0.4);
      A.draw(ctx, hot ? 'blk_bomb_lit' : 'blk_bomb' + ((this.t >> 1) & 1), this.X, this.Y + Math.round((s - 1) * 8), s > 1 ? { scale: s } : NONE);
    }
  }

  // ======================= 10. SEER =======================
  class SeerBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'seerblock'); this.secs = Math.max(1, num(args[0], 12)); this.used = false; this.open = 0; this.lx = 0; this.ly = 0; this.hint = null; this.light = 12; this.lightColor = '#b07af0'; }
    busy() { return this.used; }
    struck() {
      const L = this.level, H = hostOf(L);
      this.used = true; this.open = 1; this.light = 50;
      H.startSeer(this.secs * 60, this); H.emblem('blk_ico_seer', this.cx, this.y);
      S.seer(); L.flash('#c890ff', 10, 0.3); L.hitstop(4);
      J.fx.rays(L, this.cx, this.cy, 12, ['#ffffff', '#e8c0ff', '#b07af0'], 4.5);
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 6, r1: 70, life: 20, color: '#e8c0ff' });
      L.popText(this.cx, this.y - 10, H.nMarks ? 'SECRETS!' : 'I SEE...', '#e8c0ff');
    }
    closeEye() { this.spent = true; this.open = 0; this.light = 0; }
    // where is the nearest secret? (the eye glances at it while it peeks)
    lookFor() {
      const room = this.level.room, tx0 = this.bx / TS | 0, ty0 = this.by / TS | 0;
      let best = 1e9; this.hint = null;
      for (let ty = Math.max(0, ty0 - 8); ty <= Math.min(room.h - 1, ty0 + 8); ty++) for (let tx = Math.max(0, tx0 - 14); tx <= Math.min(room.w - 1, tx0 + 14); tx++) {
        const t = room.tiles[ty * room.w + tx];
        if (t !== T.HIDDEN && t !== T.FAKE && t !== T.CRACKED) continue;
        const d = Math.abs(tx - tx0) + Math.abs(ty - ty0);
        if (d < best) { best = d; this.hintX = tx * TS + 8; this.hintY = ty * TS + 8; this.hint = true; }
      }
    }
    tick() {
      const H = this.level._blkHost;
      let tx = this.p.cx, ty = this.p.cy;
      if (this.used && H && H.seer > 0) { const q = H.nearest(this.cx, this.cy); if (q) { tx = q.x + q.w / 2; ty = q.y + q.h / 2; } }
      else if (!this.used) { if (this.t % 60 === 1 && this.onScreen(0)) this.lookFor(); if (this.hint) { tx = this.hintX; ty = this.hintY; } }
      const dx = tx - this.cx, dy = ty - this.cy, d = Math.hypot(dx, dy) || 1;
      this.lx = J.approach(this.lx, Math.round(dx / d * 2), 0.25); this.ly = J.approach(this.ly, Math.round(dy / d * 1), 0.25);
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (this.spent) { this.paint(ctx, 'blk_seer_spent'); return; }
      const X0 = this.X - 8, Y0 = this.Y - 16;
      if (this.used) {
        A.drawGlow(ctx, this.X, this.Y - 8, 16, '#b07af0', 0.6 + 0.3 * Math.sin(this.t * 0.15));
        this.paint(ctx, 'blk_seer_open');
        const ix = X0 + 7 + Math.round(this.lx), iy = Y0 + 6 + Math.round(this.ly);
        ctx.fillStyle = '#55209a'; ctx.fillRect(ix - 1, iy, 3, 2);
        ctx.fillStyle = '#9a5ae0'; ctx.fillRect(ix - 1, iy + 2, 3, 1);
        ctx.fillStyle = '#1a0630'; ctx.fillRect(ix, iy + 1, 1, 1);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(ix + 1, iy, 1, 1);
        return;
      }
      // asleep, peeking every few seconds (towards the nearest secret when there is one)
      const pk = (this.t + this.phase) % 200, peek = pk < 34;
      this.paint(ctx, peek ? 'blk_seer_half' : 'blk_seer_closed');
      if (peek) { const ix = X0 + 7 + Math.round(this.lx); ctx.fillStyle = '#55209a'; ctx.fillRect(ix - 1, Y0 + 8, 3, 2); ctx.fillStyle = '#1a0630'; ctx.fillRect(ix, Y0 + 9, 1, 1); }
      else if ((this.t >> 5) % 3 === 0) { ctx.fillStyle = '#ecd8ff'; ctx.fillRect(X0 + 7, Y0 + 2, 1, 1); } // crown twinkle
      this.shine(ctx);
    }
  }

  // ======================= 11. PINATA =======================
  const PIN_COL = ['#ff5aa8', '#ffd84a', '#4ad8e0', '#ff8a3a', '#ffffff'];
  const WHACK = ['WHACK!', 'BONK!', 'POW!', 'THWACK!'];
  class PinataBlock extends Block {
    constructor(L, x, y, args, room) {
      super(L, x, y, args, 'pinatablock');
      this.hitsN = Math.max(1, Math.round(num(args[0], 5))); this.prize = args[1] || '1up'; this.taken = 0; this.sway = 0; this.swayD = 1;
      this.strTop = null;
      const tx = x / TS | 0, ty = y / TS | 0;
      for (let k = 1; k <= 10; k++) { const t = room.tileAt(tx, ty - k); if (SOLID.has(t)) { this.strTop = (ty - k + 1) * TS; break; } }
    }
    struck(how, src) {
      const L = this.level;
      this.taken++; this.sway = 1; this.swayD = src && src.cx !== undefined && src.cx > this.cx ? -1 : 1;
      S.whack(this.taken); L.hitstop(3);
      if (this.taken >= this.hitsN) { this.burst(); return; }
      const n = 1 + (this.taken & 1);
      for (let i = 0; i < n; i++) L.add(new J.ent.Coin(L, this.cx - 8, this.y - 6, { loose: true, life: 420, vx: J.rr(-1.6, 1.6), vy: J.rr(-5, -3) }));
      J.audio.play('coin');
      J.fx.confetti(L, this.cx, this.y, 8, { speed: 3 });
      L.popText(this.cx, this.y - 10, WHACK[this.taken % WHACK.length], PIN_COL[this.taken % 4]);
    }
    burst() {
      const L = this.level, x = this.cx, y = this.cy;
      this.dead = true; this.solid = false;
      S.confetti(); J.audio.play('cheer'); L.hitstop(6); L.cam.addTrauma(0.35); L.flash('#ffe0f0', 6, 0.3);
      J.fx.confetti(L, x, y, 50); J.fx.rays(L, x, y, 12, PIN_COL, 5);
      for (let k = 0; k < 10; k++) L.particles.add({ type: 'debris', x: x + J.rr(-6, 6), y: y + J.rr(-6, 6), vx: J.rr(-2.5, 2.5), vy: J.rr(-5, -1.5), g: 0.28, life: 50, color: PIN_COL[k % 4], color2: OUT });
      for (let i = 0; i < 6; i++) L.add(new J.ent.Coin(L, x - 8, y - 10, { loose: true, life: 480, vx: (i - 2.5) * 0.6, vy: J.rr(-6, -3.5) }));
      givePrize(L, this.prize, x, this.y);
      L.popText(x, this.y - 14, 'FIESTA!', '#ffd84a');
    }
    tick() { if (this.sway > 0.02) this.sway *= 0.94; else this.sway = 0; }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      // idle: a lazy swing on its string; hit: a big wobble
      const sw = this.sway > 0 ? Math.round(Math.sin(this.t * 0.55) * 3 * this.sway) * this.swayD : (this.t + this.phase) % 120 < 30 ? Math.round(Math.sin((this.t + this.phase) * 0.21)) : 0;
      this.X += sw;
      if (this.strTop !== null) {
        const top = Math.round(this.strTop - cy), bot = this.Y - 16;
        ctx.fillStyle = OUT; ctx.fillRect(this.X - 1, top, 3, bot - top + 1);
        ctx.fillStyle = '#e8dcc8'; ctx.fillRect(this.X, top, 1, bot - top + 1);
      }
      const stage = Math.min(4, Math.floor(this.taken * 5 / this.hitsN));
      this.paint(ctx, 'blk_pinata' + stage);
      if (!stage) this.shine(ctx);
    }
  }

  // ======================= 12. DOMINO =======================
  class Domino extends Block {
    constructor(L, x, y, args) {
      super(L, x, y, args, 'domino');
      this.group = args[0] || 'a'; this.prize = args[1] || ''; this.face = ((x / 16 | 0) * 5 + (y / 16 | 0) * 3) % 6;
      this.queue = 0; this.fallT = 0; this.order = 0; this.chain = null;
    }
    busy() { return this.queue > 0 || this.fallT > 0; }
    struck() {
      const L = this.level, list = L.room.entities.filter((e) => e instanceof Domino && e.group === this.group && !e.dead);
      list.sort((a, b) => a.x - b.x || a.y - b.y);
      const i = list.indexOf(this), chain = { left: 0, x: this.cx, y: this.y };
      for (let j = 0; j < list.length; j++) {
        const d = list[j];
        if (d.spent || d.queue > 0) continue;
        d.order = Math.abs(j - i); d.queue = d.order * 6 + 1; d.chain = chain; d.alwaysAwake = true; chain.left++;
      }
    }
    tick() {
      if (this.queue > 0 && --this.queue === 0) this.topple();
      if (this.fallT > 0 && ++this.fallT > 10) this.fallT = 0;
    }
    topple() {
      const L = this.level, c = this.chain;
      this.spent = true; this.fallT = 1; this.bumpT = 10; this.bumpDir = -1;
      S.domino(this.order);
      L.addCoin(this.cx, this.y); L.add(new J.CoinPop(L, this.cx, this.y));
      L.dust(this.cx, this.y + 16, 2);
      if (this.prize) givePrize(L, this.prize, this.cx, this.y);
      if (c && --c.left === 0) { // the last one down
        S.fanfare(); L.popText(this.cx, this.y - 22, 'ALL DOWN!', '#ffe27a'); L.popScore(this.cx, this.y - 30, 1000);
        J.fx.confetti(L, this.cx, this.y, 20); L.cam.addTrauma(0.15);
      }
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      const f = this.fallT;
      if (f > 0) { // turn over: face narrows, edge, back widens
        if (f <= 3) A.draw(ctx, 'blk_domino' + this.face, this.X, this.Y, { sx: 1 - f * 0.25 });
        else if (f <= 6) A.draw(ctx, 'blk_domino_edge', this.X, this.Y, NONE);
        else A.draw(ctx, 'blk_domino_back', this.X, this.Y, { sx: (f - 6) * 0.25 });
        return;
      }
      if (this.spent) { this.paint(ctx, 'blk_domino_back'); return; }
      if ((this.t + this.phase) % 180 < 10) this.X += ((this.t >> 2) & 1) ? 1 : 0; // teeters now and then
      this.paint(ctx, 'blk_domino' + this.face);
      this.shine(ctx);
    }
  }

  // ======================= 13. LIFT =======================
  class LiftBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'liftblock'); this.tiles = Math.max(1, Math.round(num(args[0], 4))); this.state = 0; this.st = 0; this.dx = 0; this.dy = 0; this.alwaysAwake = true; }
    busy() { return this.state !== 0; }
    struck() { this.state = 1; this.st = 0; this.vy = 0; S.jet(true); J.audio.play('jet'); this.level.dust(this.cx, this.y + 16, 4); }
    // move to ny, carrying Jamie, foes standing on it and coins / items resting on top
    move(ny) {
      const d = ny - this.y;
      this.dy = d;
      if (!d) return;
      const L = this.level, p = this.p, top = this.y;
      for (const e of L.entities) {
        if (e === this || e.dead) continue;
        if ((e.onGround && e.ground === this) || ((e.kind === 'coin' || e.kind === 'item') && !e.magnet && Math.abs(e.y + e.h - top) < 2 && e.x + e.w > this.x && e.x < this.x + this.w)) e.y += d;
      }
      const on = p.onGround && p.ground === this && playerAlive(p) && p.state !== 'cutscene';
      this.y = ny;
      if (on && !boxSolid(L.room, p.x + 0.5, this.y - p.h, p.w - 1, p.h - 2)) p.y = this.y - p.h;
    }
    blockedUp(ny) {
      const L = this.level, p = this.p;
      if (boxSolid(L.room, this.x + 0.5, ny, this.w - 1, 2)) return true;
      return p.onGround && p.ground === this && boxSolid(L.room, p.x + 0.5, ny - p.h, p.w - 1, 2);
    }
    tick() {
      const L = this.level, p = this.p, top = this.by - this.tiles * TS;
      this.dy = 0;
      if (this.state === 1) { // rise, easing in
        this.vy = Math.max(this.vy - 0.1, -1.8);
        const ny = Math.max(top, this.y + this.vy);
        if (this.blockedUp(ny)) { this.state = 2; this.st = 0; S.clunk(); L.shake(1, 4); }
        else { this.move(ny); if (ny <= top) { this.state = 2; this.st = 0; this.vy = 0; S.clunk(); } }
        if (this.t % 3 === 0) L.particles.add({ type: 'smoke', x: this.cx + J.rr(-5, 5), y: this.y + 19, vy: 0.8, life: 16, size: 2, color: '#e8dcc8' });
        if (this.t % 12 === 0) S.jet(true);
      } else if (this.state === 2) { // hover 3 s
        if (++this.st >= 180) { this.state = 3; this.vy = 0; S.jet(false); }
        if (this.st > 140 && this.st % 8 === 0) S.beep(false);
      } else if (this.state === 3) { // glide back down (waits if Jamie is underneath)
        this.vy = Math.min(this.vy + 0.04, 0.9);
        const ny = Math.min(this.by, this.y + this.vy);
        const under = playerAlive(p) && p.x + p.w > this.x + 1 && p.x < this.x + this.w - 1 && p.y < ny + this.h && p.y + p.h > this.y + this.h - 2;
        if (under) this.vy = 0; else this.move(ny);
        if (this.y >= this.by) { this.state = 0; this.vy = 0; this.cool = 20; S.clunk(); L.dust(this.cx, this.y + 16, 4); this.bumpT = 6; this.bumpDir = 1; }
      }
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      const s = this.state;
      if (s) { // thrusters
        const fl = 'blk_jet' + ((this.t >> 1) & 1), o = s === 1 ? { sy: 1.6 } : s === 3 ? { sy: 0.7 } : NONE;
        A.draw(ctx, fl, this.X - 5, this.Y, o); A.draw(ctx, fl, this.X + 5, this.Y, o);
        A.drawGlow(ctx, this.X, this.Y + 2, 9, '#ff8a2a', 0.5);
      }
      this.paint(ctx, 'blk_lift' + (s === 1 ? (this.t >> 2) % 3 : s ? (this.t >> 3) % 3 : (this.t >> 4) % 3));
      if (!s) this.shine(ctx);
      if (s === 2 && this.st > 140 && (this.st >> 3) & 1) { ctx.fillStyle = '#ff6a5a'; ctx.fillRect(this.X - 1, this.Y - 15, 2, 1); }
    }
  }

  // ======================= 14. DISCO =======================
  class DiscoBlock extends Block {
    constructor(L, x, y, args) { super(L, x, y, args, 'discoblock'); this.secs = Math.max(1, num(args[0], 5)); this.used = false; this.light = 16; this.lightColor = '#ff5aa8'; }
    busy() { return this.used; }
    struck() {
      const L = this.level, H = hostOf(L);
      this.used = true; this.light = 40;
      H.startDisco(this.secs * 60); H.emblem('blk_ico_disco', this.cx, this.y);
      S.stinger(); L.flash('#ff5aa8', 8, 0.3); L.hitstop(4);
      J.fx.confetti(L, this.cx, this.y, 16, { speed: 3.5 });
      L.popText(this.cx, this.y - 10, 'DISCO!', '#ff9ad8');
    }
    tick() {
      if (!this.used) return;
      const H = this.level._blkHost;
      if (!H || H.disco <= 0) { this.spent = true; this.light = 0; }
      else this.lightColor = BEAM[H.beatN & 3];
    }
    draw(ctx, cx, cy) {
      if (!this.at(cx, cy)) return;
      if (this.spent) { this.paint(ctx, 'blk_disco_spent'); return; }
      if (this.used) {
        const H = this.level._blkHost, b = H ? H.beatT : 0;
        A.drawGlow(ctx, this.X, this.Y - 8, 14 + (b < 6 ? 3 : 0), BEAM[H ? H.beatN & 3 : 0], 0.7);
        if (b < 4) this.Y -= 1;
        this.paint(ctx, 'blk_disco' + ((this.t >> 1) & 3));
        return;
      }
      this.paint(ctx, 'blk_disco' + ((this.t >> 3) & 3));
      this.shine(ctx);
    }
  }

  // moving hazards the clock slows as well (the swinging / track platforms carry Jamie themselves,
  // so a skipped frame moves platform and rider together)
  if (J.props2) for (const k of ['FireBar', 'SpikeBall', 'Pendulum', 'SwingPlat', 'TrackPlat', 'Laser', 'Crusher']) if (J.props2[k]) J.props2[k].prototype.slowable = true;

  // ======================= registry =======================
  const reg = (kind, C) => J.registerSpawn(kind, (level, x, y, args, room) => new C(level, x, y, args || [], room || level.room));
  reg('clockblock', ClockBlock); reg('slotblock', SlotBlock); reg('quakeblock', QuakeBlock); reg('frostblock', FrostBlock);
  reg('magnetblock', MagnetBlock); reg('heartblock', HeartBlock); reg('bridgeblock', BridgeBlock); reg('balloonblock', BalloonBlock);
  reg('bombblock', BombBlock); reg('seerblock', SeerBlock); reg('pinatablock', PinataBlock); reg('domino', Domino);
  reg('liftblock', LiftBlock); reg('discoblock', DiscoBlock);
  J.blocks = { Block, Host, hostOf, flipFoe, endSpell, ClockBlock, SlotBlock, QuakeBlock, FrostBlock, MagnetBlock, HeartBlock, BridgeBlock, BalloonBlock, BombBlock, SeerBlock, PinataBlock, Domino, LiftBlock, DiscoBlock };
})();
