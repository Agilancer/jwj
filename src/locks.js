'use strict';
/* Ability locks (docs/roster/locks.md): one prop per ability that ONLY that ability opens, plus a
   generic gate:<id> that the switch-like locks open. Every lock
   - shows the glyph of the ability it wants (on a badge, a sign, or in a hint bubble when Jamie is near),
   - says "nope" (a fizz, a shake, a grey puff and the hint bubble with a red cross) when it is hit
     with anything else: other abilities, fireballs, yo-yos, a dash, a ground pound, a head bonk,
   - plays an unlock animation and jingle when the right ability opens it.
   Abilities report their strikes through J.locks.hit(L, box, kind, src) (see abilities.js);
   the drill, grapple, seed, blink and buddy use the more specific helpers at the bottom.
   Rules: no per-frame allocation, particles stay bounded, everything is rebuilt on respawn. */
(() => {
  const TS = J.TILE;
  const { T, SOLID } = J.tiles;
  const A = J.art;
  const { Ent, playerAlive } = J.ent;
  const OUT = '#2a1631';
  const num = (v, d) => (v === undefined || v === '' || isNaN(+v) ? d : +v);
  // tall locks stand on the floor: the spec's tile is their BOTTOM cell, they rise h tiles from it
  const up = (y, h) => y - (h - 1) * TS;
  const vis = (x, y, w, h, cx, cy, m = 24) => x + w > cx - m && x < cx + J.view.w + m && y + h > cy - m && y < cy + J.view.h + m;

  // ======================= sound (own little synth, shared mix bus) =======================
  let sOut = null, sBuf = null, sCtx = null;
  const snd = (fn) => {
    const a = J.audio, c = a && a.ctx && a.ctx();
    if (!c || a.ready === false || !J.save.opts.sfx || c.state !== 'running') return;
    if (sCtx !== c) {
      sCtx = c; sOut = c.createGain(); const bus = a.sfxOut && a.sfxOut(); sOut.gain.value = bus ? 0.9 : 0.36; sOut.connect(bus || c.destination);
      sBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
      const d = sBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    fn(c, c.currentTime + 0.005);
  };
  const tone = (c, t, type, f0, f1, dur, vol) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sOut); o.start(t); o.stop(t + dur + 0.05);
  };
  const hiss = (c, t, dur, vol, f0, f1, type = 'bandpass') => {
    const s = c.createBufferSource(); s.buffer = sBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sOut); s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.02);
  };
  const S = {
    // wrong tool: a dull two-note "uh-uh" buzz
    nope: () => snd((c, t) => { tone(c, t, 'square', 220, 200, 0.07, 0.12); tone(c, t + 0.09, 'square', 165, 150, 0.11, 0.12); hiss(c, t, 0.06, 0.12, 900); }),
    tink: () => snd((c, t) => { tone(c, t, 'triangle', 2600, 2500, 0.12, 0.16); tone(c, t + 0.05, 'triangle', 3300, 3200, 0.1, 0.08); }),
    // the shared "it opened" jingle (rising arpeggio with a sparkle on top)
    unlock: () => snd((c, t) => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(c, t + i * 0.06, 'square', f, f, i === 4 ? 0.4 : 0.1, 0.1)); tone(c, t + 0.3, 'triangle', 2093, 2093, 0.5, 0.12); }),
    grind: () => snd((c, t) => { tone(c, t, 'sawtooth', 70, 55, 0.18, 0.2); hiss(c, t, 0.2, 0.3, 700, 300, 'lowpass'); }),
    crumble: () => snd((c, t) => { hiss(c, t, 0.6, 0.9, 1200, 90, 'lowpass'); tone(c, t, 'triangle', 120, 40, 0.45, 0.6); for (let i = 0; i < 5; i++) tone(c, t + 0.05 + i * 0.06, 'square', 200 - i * 20, 90, 0.05, 0.08); }),
    zap: () => snd((c, t) => { tone(c, t, 'sawtooth', 1800, 300, 0.2, 0.16); hiss(c, t, 0.16, 0.3, 5000); tone(c, t + 0.03, 'square', 60, 60, 0.12, 0.12); }),
    powerup: () => snd((c, t) => { tone(c, t, 'sawtooth', 110, 880, 0.35, 0.12); tone(c, t + 0.05, 'square', 220, 1760, 0.3, 0.05); hiss(c, t, 0.2, 0.2, 3000, 8000, 'highpass'); }),
    powerdown: () => snd((c, t) => { tone(c, t, 'sawtooth', 700, 80, 0.4, 0.1); }),
    tick: (hi) => snd((c, t) => tone(c, t, 'square', hi ? 1500 : 1000, 0, 0.04, 0.08)),
    clunk: () => snd((c, t) => { tone(c, t, 'triangle', 160, 70, 0.22, 0.6); hiss(c, t, 0.1, 0.4, 900, 200, 'lowpass'); tone(c, t + 0.08, 'square', 300, 300, 0.05, 0.1); }),
    tok: () => snd((c, t) => { tone(c, t, 'square', 520, 260, 0.06, 0.2); tone(c, t, 'triangle', 140, 60, 0.18, 0.5); hiss(c, t, 0.08, 0.3, 1500); }),
    ding: () => snd((c, t) => { tone(c, t, 'triangle', 1568, 1568, 0.6, 0.3); tone(c, t, 'sine', 3136, 3136, 0.4, 0.1); }),
    ring: () => snd((c, t) => { tone(c, t, 'triangle', 2093, 2000, 0.35, 0.18); tone(c, t + 0.02, 'triangle', 2637, 2600, 0.3, 0.1); }),
    sprout: () => snd((c, t) => { for (let i = 0; i < 9; i++) tone(c, t + i * 0.035, 'square', 300 + i * 110, 0, 0.05, 0.08); tone(c, t + 0.33, 'sine', 1046, 2093, 0.25, 0.2); }),
    whirr: () => snd((c, t) => { hiss(c, t, 0.4, 0.25, 600, 2400); tone(c, t, 'triangle', 300, 600, 0.3, 0.08); }),
    shimmer: () => snd((c, t) => { for (let i = 0; i < 5; i++) tone(c, t + i * 0.04, 'sine', 1800 + i * 300, 0, 0.12, 0.08); }),
    coin: () => snd((c, t) => { tone(c, t, 'square', 988, 988, 0.06, 0.12); tone(c, t + 0.06, 'square', 1318, 1318, 0.2, 0.12); }),
    slide: () => snd((c, t) => { tone(c, t, 'sawtooth', 90, 120, 0.3, 0.08); hiss(c, t, 0.3, 0.16, 400, 900, 'lowpass'); }),
    splash: () => snd((c, t) => hiss(c, t, 0.3, 0.3, 1200, 500)),
  };

  // ======================= gate state (per room) =======================
  // openers call open(L, room, id, frames); a gate is open while L.t < until (Infinity = for good)
  const gates = (room) => room._lockGates || (room._lockGates = {});
  function openGates(L, room, id, frames) {
    if (!id) return;
    const st = gates(room), g = st[id] || (st[id] = { until: 0 });
    g.until = frames === Infinity ? Infinity : Math.max(g.until, L.t + frames);
  }
  const gateOpen = (L, room, id) => { const g = gates(room)[id]; return !!g && L.t < g.until; };
  const gateLeft = (L, room, id) => { const g = gates(room)[id]; return g ? g.until - L.t : 0; };
  const setFlags = (e, solid, platform) => { if (e.solid === solid && e.platform === platform) return; e.solid = solid; e.platform = platform; e.level.refreshSolids(); };

  // shared "it opened" burst: rays, stars, a ring and the jingle
  function unlockFx(L, x, y, colors = ['#ffffff', '#ffe27a', '#8ee0ff']) {
    S.unlock();
    J.fx.shockwave(L, x, y, 30, '#ffffff', colors[1]);
    J.fx.rays(L, x, y, 10, colors, 4.4);
    L.particles.burst(x, y, 12, { type: 'star', color: colors, speed: 2.6, life: 34, size: 2, fade: true, drag: 0.92 });
    L.particles.add({ type: 'glow', x, y, size: 26, color: colors[1], life: 14, shrink: true });
  }
  // a little rock / stone chunk shower
  function chunks(L, x, y, n, c1, c2, up = 4) {
    for (let k = 0; k < n; k++) L.particles.add({ type: 'debris', x: x + J.rr(-6, 6), y: y + J.rr(-6, 6), vx: J.rr(-2.2, 2.2), vy: J.rr(-up, -1), g: 0.3, life: 46, color: c1, color2: c2 });
  }

  // a 7x7 red cross with its outline, top-left at (x, y)
  function cross(ctx, x, y) {
    ctx.fillStyle = OUT; ctx.fillRect(x, y, 7, 7);
    ctx.fillStyle = '#ff4a5a';
    for (let i = 0; i < 5; i++) { ctx.fillRect(x + 1 + i, y + 1 + i, 1, 1); ctx.fillRect(x + 5 - i, y + 1 + i, 1, 1); }
  }

  // ======================= base class =======================
  class Lock extends Ent {
    constructor(L, x, y, w, h, need, room) {
      super(L, x, y, w, h);
      this.isLock = true; this.need = need; this.rm = room; this.done = false;
      this.nopeCd = 0; this.shake = 0; this.hintT = 0; this.hintA = 0; this.bubble = true; this._pvy = 0; this._pound = false;
    }
    // an ability struck the lock: true when it was the right one (and the lock took it)
    onPower(kind, src) {
      if (this.done) return false;
      if (kind === this.need) return this.accept(src);
      this.nope(src && src.cx !== undefined ? J.clamp(src.cx, this.x, this.x + this.w) : this.cx, this.cy);
      return false;
    }
    accept() { return false; }
    nope(x = this.cx, y = this.cy, glass) {
      if (this.nopeCd > 0 || this.done) return;
      this.nopeCd = 26; this.shake = 10; this.hintT = 110;
      const L = this.level;
      if (glass) S.tink(); else S.nope();
      L.particles.burst(x, y, 4, { type: 'smoke', color: ['#e8e0f0', '#a8a0c0'], speed: 0.9, life: 18, size: 2, g: -0.02 });
      L.particles.add({ type: 'pow', x, y, size: 2, color: '#d8d0e8' });
    }
    // per-frame bookkeeping + the hint bubble fading in while Jamie is near
    tick() {
      this.t++;
      if (this.nopeCd > 0) this.nopeCd--;
      if (this.shake > 0) this.shake--;
      if (this.hintT > 0) this.hintT--;
      const p = this.p, near = !this.done && playerAlive(p) && Math.abs(p.cx - this.cx) < this.w / 2 + 56 && Math.abs(p.cy - this.cy) < this.h / 2 + 52;
      this.hintA = J.approach(this.hintA, !this.done && (near || this.hintT > 0) ? 1 : 0, 0.07); // an opened lock stops hinting
    }
    // player projectiles that are not the right tool bounce off (fireballs pop, yo-yos and boomerangs return)
    scanWrong(pad = 2) {
      for (const e of this.level.entities) {
        if (!e.projectile || e.enemyShot || e.dead || e._nope === this || e.kind === this.needProj || e.kind === 'bomb') continue;
        if (e.x + e.w < this.x - pad || e.x > this.x + this.w + pad || e.y + e.h < this.y - pad || e.y > this.y + this.h + pad) continue;
        e._nope = this; this.nope(e.cx, e.cy, this.glass);
        if (e.kind === 'boomerang' && e.turn) e.turn(true);
        else if (e.kind === 'yoyo') e.out = false;
        else if (e.pop) e.pop(); else e.dead = true;
      }
    }
    // Jamie's own blows on a solid lock: dash or Mega into its side, a ground pound on top, a head bonk
    scanBody() {
      const p = this.p;
      if (!playerAlive(p)) { this._pvy = 0; return; }
      const xo = p.x + p.w > this.x && p.x < this.x + this.w;
      const side = p.y + p.h > this.y + 2 && p.y < this.y + this.h - 2 && (Math.abs(p.x + p.w - this.x) < 1.5 || Math.abs(p.x - (this.x + this.w)) < 1.5);
      if ((p.dashT > 0 || p.mega > 0) && side) this.nope(p.cx + p.facing * 6, p.cy);
      else if (this._pound && p.onGround && xo && Math.abs(p.bottom - this.y) < 1) this.nope(p.cx, this.y);
      else if (this._pvy < -0.5 && p.vy >= 0 && xo && Math.abs(p.y - (this.y + this.h)) < 1) this.nope(p.cx, this.y + this.h);
      this._pvy = p.vy; this._pound = p.poundT > 0;
    }
    // the wanted ability's glyph on a round badge centred on (X, Y) (screen px)
    badge(ctx, X, Y, alpha = 1) {
      A.draw(ctx, 'lk_badge', X, Y + 7, { alpha });
      A.draw(ctx, 'gl_' + this.need, X, Y + 5, { alpha });
      if (this.hintT > 40 && !this.done) cross(ctx, X + 3, Y - 8); // just said nope: "not with that"
    }
    // the hint bubble: floats over (X, Y) (its tail tip), with a red cross after a "nope"
    drawHint(ctx, X, Y) {
      if (!this.bubble || this.hintA < 0.05 || !this.need || !A.defs['gl_' + this.need]) return;
      const bob = Math.round(Math.sin(this.t * 0.08) * 1.5), sh = this.hintT > 90 ? (this.t % 4 < 2 ? 1 : -1) : 0;
      const a = J.ease ? J.ease.outQuad(this.hintA) : this.hintA, y = Y - Math.round((1 - a) * 4) + bob;
      ctx.globalAlpha = a;
      A.draw(ctx, 'lk_bubble', X + sh, y, {});
      A.draw(ctx, 'gl_' + this.need, X + sh, y - 6, {});
      if (this.hintT > 40) cross(ctx, X + sh + 3, y - 19); // the red cross: "not with that"
      ctx.globalAlpha = 1;
    }
  }

  // ======================= tile-backed blocks (hard rock, bomb wall) =======================
  // The block writes USED tiles into the room (so physics, enemies, shots, blink and the bolt all
  // treat it as a real wall) and draws a generated material over them. Cleared cells go back to EMPTY.
  class TileBlock extends Lock {
    constructor(L, x, y, w, h, need, room, mat) {
      super(L, x, y, w * TS, h * TS, need, room);
      this.tx0 = Math.round(x / TS); this.ty0 = Math.round(y / TS); this.cw = w; this.ch = h; this.mat = mat;
      this.cells = new Uint8Array(w * h).fill(1);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) room.setTile(this.tx0 + i, this.ty0 + j, T.USED);
      this.alwaysAwake = false; this.layer = undefined; this.bubble = false;
    }
    has(i, j) { return i >= 0 && j >= 0 && i < this.cw && j < this.ch && this.cells[j * this.cw + i] === 1; }
    cellAt(tx, ty) { const i = tx - this.tx0, j = ty - this.ty0; return this.has(i, j) ? j * this.cw + i : -1; }
    clearCell(i, j) {
      if (!this.has(i, j)) return false;
      this.cells[j * this.cw + i] = 0;
      this.rm.setTile(this.tx0 + i, this.ty0 + j, T.EMPTY);
      return true;
    }
    left() { let n = 0; for (let k = 0; k < this.cells.length; k++) n += this.cells[k]; return n; }
    update() {
      this.tick();
      if (this.done && !this.left()) { this.dead = true; return; }
      if (!this.done) { this.scanWrong(); this.scanBlows(); }
    }
    // blows on tiles: a dash or Mega into the side, a pound on top, a bonk from below
    scanBlows() {
      const p = this.p;
      if (!playerAlive(p)) return;
      const r0 = Math.floor(p.y / TS), r1 = Math.floor((p.y + p.h - 0.01) / TS);
      const fx = p.facing > 0 ? Math.floor((p.x + p.w + 1) / TS) : Math.floor((p.x - 1) / TS);
      let side = false;
      for (let ty = r0; ty <= r1 && !side; ty++) if (this.cellAt(fx, ty) >= 0) side = true;
      if ((p.dashT > 0 || p.mega > 0) && side && p.hitWall) this.nope(p.cx + p.facing * 6, p.cy);
      if (p.hitCeil && this.cellAt(p.hitCeil.tx, p.hitCeil.ty) >= 0) this.nope(p.cx, p.y);
      if (this._pound && p.onGround && this.cellAt(p.groundTX, p.groundTY) >= 0) this.nope(p.cx, p.bottom);
      this._pound = p.poundT > 0;
    }
    drawCells(ctx, cx, cy, ox = 0) {
      for (let j = 0; j < this.ch; j++) for (let i = 0; i < this.cw; i++) {
        if (!this.has(i, j)) continue;
        const mask = (this.has(i, j - 1) ? 1 : 0) | (this.has(i + 1, j) ? 2 : 0) | (this.has(i, j + 1) ? 4 : 0) | (this.has(i - 1, j) ? 8 : 0);
        const tx = this.tx0 + i, ty = this.ty0 + j, v = (tx % 3) + (ty % 3) * 3;
        A.draw(ctx, this.mat + '_' + v + '_' + mask, Math.round(tx * TS - cx) + ox, Math.round(ty * TS - cy), {});
      }
    }
  }

  // ---- bigrock:<w=3>:<h=3> : 3-thick hard rock that only the Drill Mitts bore through
  class BigRock extends TileBlock {
    constructor(L, x, y, args, room) { const h = Math.max(1, num(args[1], 3)); super(L, x, up(y, h), Math.max(1, num(args[0], 3)), h, 'drill', room, 'lk_rock'); this.bored = 0; }
    // the drill reached cell (tx, ty): chew it out
    bore(tx, ty, dir) {
      const k = this.cellAt(tx, ty);
      if (k < 0) return false;
      const i = k % this.cw, j = (k / this.cw) | 0, L = this.level, x = tx * TS + 8, y = ty * TS + 8;
      this.clearCell(i, j); this.bored++;
      chunks(L, x, y, 5, '#7a6f98', '#3a3150');
      L.particles.burst(x, y, 6, { type: 'smoke', color: ['#aca2c8', '#7a6f98'], speed: 1.2, life: 26, size: 3, g: -0.02 });
      L.particles.burst(x - (dir || 0) * 6, y, 5, { type: 'spark', color: ['#ffffff', '#ffe27a', '#8ee0ff'], speed: 2.8, life: 12, len: 2, fade: true });
      S.grind();
      // a full row or column bored through: the way is open
      if (!this.done) {
        let open = false;
        for (let jj = 0; jj < this.ch && !open; jj++) { let all = true; for (let ii = 0; ii < this.cw; ii++) if (this.has(ii, jj)) { all = false; break; } if (all) open = true; }
        for (let ii = 0; ii < this.cw && !open; ii++) { let all = true; for (let jj = 0; jj < this.ch; jj++) if (this.has(ii, jj)) { all = false; break; } if (all) open = true; }
        if (open) { this.done = true; unlockFx(L, x, y, ['#ffffff', '#c0f0ff', '#aca2c8']); L.popScore(x, y - 8, 500, '#ffe27a'); }
      }
      return true;
    }
    accept() { return true; } // the drill's own boring is done through bore()
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.h, cx, cy)) return;
      const sh = this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0;
      this.drawCells(ctx, cx, cy, sh);
      // the drill emblem, set into the middle of the rock while that cell stands
      const mi = this.cw >> 1, mj = this.ch >> 1;
      if (this.has(mi, mj)) this.badge(ctx, Math.round((this.tx0 + mi) * TS + 8 - cx) + sh, Math.round((this.ty0 + mj) * TS + 8 - cy), this.done ? 0.5 : 1);
    }
  }

  // ---- bombwall:<h=3>:<w=1> : a heavy cracked wall that only a bomb blast opens (dash, hard hat, hammer: nope)
  class BombWall extends TileBlock {
    constructor(L, x, y, args, room) { const h = Math.max(1, num(args[0], 3)); super(L, x, up(y, h), Math.max(1, num(args[1], 1)), h, 'bomb', room, 'lk_wall'); this.burst = null; }
    accept(src) {
      if (this.burst) return true;
      // crumble outward from the blast, one cell every few frames
      const L = this.level, bx = src && src.cx !== undefined ? src.cx : this.cx, by = src && src.cy !== undefined ? src.cy : this.cy;
      this.burst = { x: bx, y: by, t: 0 }; this.done = true;
      S.crumble(); L.shake(5, 16); L.hitstop(3);
      J.fx.shockwave(L, this.cx, this.cy, 34, '#ffffff', '#ffb040');
      return true;
    }
    update() {
      super.update();
      if (!this.burst || this.dead) return;
      const b = this.burst, L = this.level; b.t++;
      const R = b.t * 4;
      for (let j = 0; j < this.ch; j++) for (let i = 0; i < this.cw; i++) {
        if (!this.has(i, j)) continue;
        const x = (this.tx0 + i) * TS + 8, y = (this.ty0 + j) * TS + 8;
        if (Math.hypot(x - b.x, y - b.y) > R) continue;
        this.clearCell(i, j);
        chunks(L, x, y, 6, '#a8907c', '#4e3c3a', 5);
        L.particles.burst(x, y, 5, { type: 'smoke', color: ['#d6c2a8', '#a8907c', '#7c6458'], speed: 1.4, life: 34, size: 4, g: -0.03, drag: 0.92 });
        if (!this.left()) { unlockFx(L, this.cx, this.cy, ['#ffffff', '#ffe27a', '#ffb040']); L.popScore(this.cx, this.y, 500, '#ffe27a'); }
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.h, cx, cy)) return;
      const sh = this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0;
      this.drawCells(ctx, cx, cy, sh);
      if (this.burst) return;
      // one big crack splits the wall top to bottom (a glowing seam: something is behind it)
      const X0 = Math.round(this.x - cx) + sh, Y0 = Math.round(this.y - cy);
      const glow = 0.35 + 0.25 * Math.sin(this.t * 0.08);
      let px = X0 + (this.w >> 1);
      for (let yy = 2; yy < this.h - 2; yy++) {
        const k = J.hash(this.tx0, yy >> 2, 17);
        if (yy % 4 === 0) px = J.clamp(px + (k < 0.33 ? -1 : k > 0.66 ? 1 : 0) * 2, X0 + 4, X0 + this.w - 5);
        ctx.fillStyle = OUT; ctx.fillRect(px - 1, Y0 + yy, 3, 1);
        ctx.fillStyle = '#4e3c3a'; ctx.fillRect(px + 2, Y0 + yy, 1, 1);
        ctx.globalAlpha = glow; ctx.fillStyle = '#ffb040'; ctx.fillRect(px, Y0 + yy, 1, 1); ctx.globalAlpha = 1;
        if (J.hash(yy, this.tx0, 3) < 0.12) { const s = J.hash(yy, 2, 9) < 0.5 ? -1 : 1; ctx.fillStyle = OUT; ctx.fillRect(px + s * 2, Y0 + yy, 1, 1); ctx.fillRect(px + s * 3, Y0 + yy + 1, 1, 1); }
      }
      this.badge(ctx, Math.round(this.cx - cx) + sh, Math.round(this.y - cy) + Math.min(this.h - 9, 12), 1);
    }
  }

  // ======================= peg: only the hammer drives it down =======================
  // A row of pegs blocks a path. One hammer blow drives a peg flush with the floor.
  class Peg extends Lock {
    constructor(L, x, y, args, room) { super(L, x + 2, y, 12, 16, 'hammer', room); this.solid = true; this.drop = 0; this.driving = 0; this.floorY = y + 16; }
    accept() {
      if (this.driving) return true;
      const L = this.level;
      this.driving = 1; this.done = true;
      S.tok(); J.audio.play('pound'); L.shake(3, 8); L.hitstop(3);
      L.dust(this.cx - 7, this.floorY, 4, -1); L.dust(this.cx + 7, this.floorY, 4, 1);
      J.fx.shockwave(L, this.cx, this.floorY - 2, 18, '#ffffff', '#e8c08a');
      L.particles.burst(this.cx, this.y, 6, { type: 'star', color: ['#ffffff', '#ffe27a'], speed: 2, life: 22, size: 1, fade: true });
      return true;
    }
    update() {
      this.tick();
      if (this.driving) {
        this.driving++;
        // slams most of the way at once, then settles with a little bounce
        this.drop = this.driving < 4 ? this.driving * 3.6 : this.driving < 7 ? 12 - (this.driving - 4) : 12 + Math.min(1, (this.driving - 7) / 3);
        if (this.driving === 3) setFlags(this, false, false);
        if (this.driving === 14) { S.unlock(); this.level.particles.burst(this.cx, this.floorY - 3, 8, { type: 'star', color: ['#ffffff', '#ffe27a', '#e8c08a'], speed: 2.2, life: 26, size: 2, fade: true, drag: 0.9 }); }
        return;
      }
      this.scanWrong(); this.scanBody();
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - 2, this.y - 20, 16, 40, cx, cy)) return;
      const X = Math.round(this.cx - cx) + (this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0), F = Math.round(this.floorY - cy);
      if (this.drop >= 12) { A.draw(ctx, 'lk_peg_down', X, F + 1, {}); return; }
      // the post sinks into the ground: draw it clipped at the floor line
      ctx.save(); ctx.beginPath(); ctx.rect(X - 8, F - 40, 16, 40); ctx.clip();
      A.draw(ctx, 'lk_peg', X, F + Math.round(this.drop), {});
      if (this.driving && this.driving < 4) A.draw(ctx, 'lk_peg', X, F + Math.round(this.drop), { sil: '#ffffff', alpha: 0.7 });
      ctx.restore();
      if (!this.driving) this.drawHint(ctx, X, F - 20);
    }
  }

  // ======================= conduit: a thunder bolt powers it =======================
  // conduit:<id>:<seconds=10> - a dead power node; a Thunder Rod bolt lights it and opens its gates.
  class Conduit extends Lock {
    constructor(L, x, y, args, room) {
      super(L, x, y, 16, 16, 'thunder', room); this.solid = true; this.catchesBolt = true;
      this.gateId = args[0] || 'a'; this.dur = num(args[1], 10) * 60; this.lit = 0; this.lightColor = '#ffe27a';
    }
    accept() {
      const L = this.level, first = this.lit <= 0;
      this.lit = this.dur; openGates(L, this.rm, this.gateId, this.dur);
      S.zap(); if (first) { S.powerup(); unlockFx(L, this.cx, this.y + 3, ['#ffffff', '#ffe27a', '#8ee0ff']); }
      L.particles.burst(this.cx, this.y + 3, 10, { type: 'spark', color: ['#ffffff', '#ffe27a'], speed: 3, life: 14, len: 2, fade: true });
      return true;
    }
    onPower(kind, src) { if (kind === 'thunder') return this.accept(src); this.nope(this.cx, this.cy); return false; } // re-zap refreshes the timer
    update() {
      this.tick();
      const L = this.level;
      if (this.lit > 0) {
        this.lit--;
        this.light = 34 + (this.t % 6 < 3 ? 4 : 0);
        if (this.lit < 150 && this.lit % 15 === 0) S.tick(this.lit < 60);
        if (this.lit === 0) { S.powerdown(); this.light = 0; L.particles.burst(this.cx, this.y + 3, 6, { type: 'smoke', color: ['#8a84a4', '#5a5272'], speed: 0.8, life: 24, size: 2, g: -0.03 }); }
        if (this.t % 5 === 0 && this.onScreen()) L.particles.add({ type: 'spark', x: this.cx + J.rr(-5, 5), y: this.y + 2 + J.rr(-2, 3), vx: J.rr(-1.6, 1.6), vy: J.rr(-1.6, 0.4), life: 8, color: J.pick(['#ffffff', '#ffe27a', '#8ee0ff']), len: 2, fade: true });
      }
      this.scanWrong(); this.scanBody();
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y - 24, 16, 40, cx, cy)) return;
      const X = Math.round(this.cx - cx) + (this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0), Y = Math.round(this.y + 16 - cy);
      const on = this.lit > 0 && !(this.lit < 120 && this.lit % 10 < 4);
      if (on) A.drawGlow(ctx, X, Y - 13, 16, '#ffe27a', 0.8);
      A.draw(ctx, 'lk_conduit', X, Y, { variant: on ? 'lk_lit' : '' });
      if (on) { // little arcs jumping between the bulb and the coil
        ctx.fillStyle = '#ffffff';
        const s = this.t >> 1;
        for (let k = 0; k < 2; k++) { const sx = X - 5 + k * 9 + (J.hash(s, k, 4) < 0.5 ? 0 : 1); for (let yy = 0; yy < 5; yy++) ctx.fillRect(sx + (J.hash(s, yy + k * 7, 2) < 0.5 ? -1 : 0), Y - 13 + yy, 1, 1); }
      }
      this.drawHint(ctx, X, Y - 18);
    }
  }

  // ======================= pinwheel: the gale spins it =======================
  // pinwheel:<id>:<seconds=6> - a gust spins it up and opens its gates while it whirls (re-gust to keep it going)
  class Pinwheel extends Lock {
    constructor(L, x, y, args, room) {
      super(L, x, y - 18, 16, 34, 'gale', room);
      this.gateId = args[0] || 'a'; this.dur = num(args[1], 6) * 60; this.spin = 0; this.ang = 0; this.left = 0; this.hub = { x: x + 8, y: y - 4 };
      this.disc = { x: x - 3, y: y - 15, w: 22, h: 22 }; this.lastGust = null; this.floorY = y + 16;
    }
    onPower(kind, src) {
      if (kind !== 'gale') { this.nope(this.hub.x, this.hub.y); return false; }
      if (src === this.lastGust) return true;
      this.lastGust = src;
      const L = this.level, first = this.left <= 0;
      this.left = this.dur; this.spin = 1; openGates(L, this.rm, this.gateId, this.dur);
      S.whirr(); if (first) unlockFx(L, this.hub.x, this.hub.y, ['#ffffff', '#b0ffe0', '#ffe27a']);
      return true;
    }
    update() {
      this.tick();
      if (this.left > 0) { this.left--; if (this.left < 120 && this.left % 20 === 0) S.tick(this.left < 50); }
      else this.spin *= 0.985;
      if (this.spin < 0.01) this.spin = 0;
      this.ang += this.spin * 0.55 + 0.004;
      if (this.spin > 0.5 && this.t % 4 === 0 && this.onScreen()) this.level.particles.add({ x: this.hub.x + J.rr(-10, 10), y: this.hub.y + J.rr(-10, 10), vx: J.rr(0.5, 1.5) * (J.hash(this.t, 1, 1) < 0.5 ? -1 : 1), life: 12, color: '#ffffff', size: 1, fade: true });
      // anything else thrown at the blades: nope (scan the blade disc, not the post)
      const box = this.disc;
      for (const e of this.level.entities) {
        if (!e.projectile || e.enemyShot || e.dead || e._nope === this || e.kind === 'bomb' || !J.overlap(box, e)) continue;
        e._nope = this; this.nope(e.cx, e.cy);
        if (e.kind === 'boomerang' && e.turn) e.turn(true); else if (e.kind === 'yoyo') e.out = false; else if (e.pop) e.pop(); else e.dead = true;
      }
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - 6, this.y - 20, 28, 56, cx, cy)) return;
      const X = Math.round(this.hub.x - cx), Y = Math.round(this.hub.y - cy), F = Math.round(this.floorY - cy);
      // post: a wooden stick down to the floor with a peg foot
      ctx.fillStyle = OUT; ctx.fillRect(X - 2, Y, 4, F - Y);
      ctx.fillStyle = '#c8955a'; ctx.fillRect(X - 1, Y, 2, F - Y - 1);
      ctx.fillStyle = '#9a6a44'; ctx.fillRect(X, Y, 1, F - Y - 1);
      ctx.fillStyle = OUT; ctx.fillRect(X - 4, F - 2, 8, 2); ctx.fillStyle = '#5e3a24'; ctx.fillRect(X - 3, F - 2, 6, 1);
      this.badge(ctx, X, Y + 13, 1);
      const sh = this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0;
      const f = ((Math.floor(this.ang / (Math.PI / 8)) % 4) + 4) % 4;
      if (this.spin > 0.45) A.draw(ctx, 'lk_pin' + ((f + 3) % 4), X + sh, Y, { alpha: 0.45 });
      A.draw(ctx, 'lk_pin' + f, X + sh, Y, {});
      this.drawHint(ctx, X, Y - 12);
    }
  }

  // ======================= plate: only the statue's weight presses it =======================
  // plate:<id> - Jamie alone is too light (it clacks and springs back); Stone Skin's statue presses it for good.
  class Plate extends Lock {
    constructor(L, x, y, args, room) { super(L, x, y + 11, 16, 5, 'stone', room); this.platform = true; this.gateId = args[0] || 'a'; this.dip = 0; this.floorY = y + 16; this.on = false; }
    accept() {
      if (this.done) return true;
      const L = this.level;
      this.done = true; this.y = this.floorY - 2; this.h = 2;
      openGates(L, this.rm, this.gateId, Infinity);
      S.clunk(); L.shake(4, 12); L.hitstop(3);
      L.dust(this.cx - 8, this.floorY, 5, -1); L.dust(this.cx + 8, this.floorY, 5, 1);
      unlockFx(L, this.cx, this.floorY - 4, ['#ffffff', '#ffe27a', '#cfcbd8']);
      return true;
    }
    update() {
      this.tick();
      const p = this.p, on = playerAlive(p) && p.onGround && p.ground === this;
      if (this.dip > 0) this.dip--;
      if (!this.done) {
        if (on && p.stoneOn) this.accept();
        else if (on && !this.on) { this.dip = 8; this.nope(this.cx, this.y); J.audio.play('bump'); } // too light
        this.scanWrong();
      }
      this.on = on;
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y - 30, 16, 36, cx, cy)) return;
      const X = Math.round(this.x + 8 - cx), F = Math.round(this.floorY - cy);
      // the slot in the floor the plate sits in
      ctx.fillStyle = OUT; ctx.fillRect(X - 9, F - 1, 18, 2); ctx.fillStyle = '#140c1e'; ctx.fillRect(X - 8, F - 1, 16, 1);
      if (this.done) A.draw(ctx, 'lk_plate_down', X, F + 1, {});
      else A.draw(ctx, 'lk_plate', X, F + (this.dip > 4 ? 1 : 0), {});
      if (this.done && this.t % 50 < 25) { ctx.fillStyle = '#ffe27a'; ctx.fillRect(X - 1, F - 2, 2, 1); }
      this.drawHint(ctx, X, F - 10);
    }
  }

  // ======================= bird slot: the buddy bird posts a coin =======================
  // birdslot:<id> - Buddy Bird takes a coin from Jamie (or a loose one) and drops it in; the gate opens for good.
  class BirdSlot extends Lock {
    constructor(L, x, y, args, room) { super(L, x, y - 2, 16, 18, 'buddy', room); this.gateId = args[0] || 'a'; this.fed = 0; this.serving = null; this.light = 0; this.lightColor = '#ffe27a'; }
    wants() { return !this.done; }
    feed() {
      if (this.done) return;
      const L = this.level;
      this.done = true; this.fed = 1; S.coin();
      L.particles.burst(this.cx, this.y + 10, 6, { type: 'star', color: ['#ffffff', '#ffe27a'], speed: 1.6, life: 20, size: 1, fade: true });
    }
    update() {
      this.tick();
      const L = this.level, p = this.p;
      if (this.fed) {
        this.fed++;
        if (this.fed === 14) { S.ding(); openGates(L, this.rm, this.gateId, Infinity); unlockFx(L, this.cx, this.y + 6, ['#ffffff', '#ffe27a', '#8ee0ff']); L.popScore(this.cx, this.y - 6, 500, '#ffe27a'); }
        this.light = this.fed > 14 ? 26 : 0;
      }
      if (this.done) return;
      this.scanWrong();
      if (playerAlive(p) && J.overlap(this, p)) this.nope(p.cx, p.cy); // Jamie can't post it himself
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y - 24, 16, 44, cx, cy)) return;
      const sh = this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0, X = Math.round(this.cx - cx) + sh, Y = Math.round(this.y + 18 - cy);
      // a short bracket into the wall behind
      ctx.fillStyle = OUT; ctx.fillRect(X - 2, Y - 3, 4, 4); ctx.fillStyle = '#5c5c80'; ctx.fillRect(X - 1, Y - 2, 2, 2);
      A.draw(ctx, 'lk_birdhouse', X, Y, {});
      if (this.fed > 0 && this.fed < 14) { // the coin drops into the slot
        const k = this.fed / 14;
        A.draw(ctx, 'coin_s', X, Y - 22 + Math.round(k * 12), {});
      }
      if (this.fed >= 14) { // lit window: the slot glows warm
        A.drawGlow(ctx, X, Y - 8, 10, '#ffe27a', 0.6);
        ctx.fillStyle = this.t % 30 < 15 ? '#ffe27a' : '#fff6c0'; ctx.fillRect(X - 3, Y - 9, 5, 2);
      }
      this.drawHint(ctx, X, Y - 20);
    }
  }

  // ======================= corner switch: only a boomerang's curve reaches it =======================
  // cornerswitch:<id> - a bullseye set around a corner; the boomerang's looping flight flips it and opens the gate for good.
  class CornerSwitch extends Lock {
    constructor(L, x, y, args, room) { super(L, x + 1, y + 1, 14, 15, 'boomerang', room); this.needProj = 'boomerang'; this.gateId = args[0] || 'a'; this.flip = 0; }
    accept() {
      if (this.done) return true;
      const L = this.level;
      this.done = true; this.flip = 1;
      S.ding(); openGates(L, this.rm, this.gateId, Infinity);
      unlockFx(L, this.cx, this.cy - 2, ['#ffffff', '#9be466', '#ffe27a']);
      L.popScore(this.cx, this.y - 6, 500, '#ffe27a');
      return true;
    }
    update() { this.tick(); if (this.flip && this.flip < 16) this.flip++; if (!this.done) this.scanWrong(); }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y - 24, 16, 40, cx, cy)) return;
      const sh = this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0, X = Math.round(this.cx - cx) + sh, Y = Math.round(this.y + 15 - cy);
      // flip: the paddle turns edge-on, then shows its green face
      const k = this.flip ? Math.abs(Math.cos(Math.min(1, this.flip / 12) * Math.PI)) : 1;
      const name = this.flip > 6 ? 'lk_target_on' : 'lk_target';
      A.draw(ctx, name, X, Y, { sx: Math.max(0.15, k) });
      if (!this.done && this.t % 80 < 4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 3, Y - 12, 2, 2); }
      this.drawHint(ctx, X, Y - 17);
    }
  }

  // ======================= hook ring: the grapple's own anchor =======================
  // hookring - hangs in open air; only the Grapple Hook latches on (it aims for a ring in reach) and swings from it.
  class HookRing extends Lock {
    constructor(L, x, y, args, room) { super(L, x, y, 16, 16, 'grapple', room); this.rx = x + 8; this.ry = y + 11; this.flash = 0; this.swing = 0; }
    // (done: once used it stops hinting; the ring stays grabbable)
    latch() { this.flash = 12; this.done = true; S.ring(); this.level.particles.burst(this.rx, this.ry, 6, { type: 'star', color: ['#ffffff', '#ffe27a'], speed: 1.8, life: 16, size: 1, fade: true }); }
    accept() { return true; }
    update() { this.tick(); if (this.flash > 0) this.flash--; this.scanWrong(); }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y - 20, 16, 40, cx, cy)) return;
      const X = Math.round(this.x + 8 - cx), Y = Math.round(this.y + 16 - cy), sw = this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0;
      A.draw(ctx, 'lk_ring', X + sw, Y, {});
      if (this.flash > 0) A.draw(ctx, 'lk_ring', X, Y, { sil: '#ffffff', alpha: this.flash / 12 });
      else if (this.t % 70 < 4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 3, Y - 7, 1, 2); }
      this.drawHint(ctx, X, Y - 18);
    }
  }

  // ======================= soil patch: seeds grow a TALL stalk here =======================
  // soil - a tilled patch; a seed landing on it grows a 10-tile beanstalk that never withers
  // (seeds still plant the usual 5-tile stalk anywhere else).
  class Soil extends Lock {
    constructor(L, x, y, args, room) { super(L, x, y + 10, 16, 6, 'seed', room); this.needProj = 'seed'; this.tx = Math.round(x / TS); this.ty = Math.round(y / TS); this.bubble = false; this.grown = 0; }
    grow() {
      if (this.done) return;
      const L = this.level;
      this.done = true; this.grown = 1; S.sprout();
      L.particles.burst(this.cx, this.y + 2, 10, { type: 'leaf', color: ['#b8f06a', '#4cb43a'], speed: 2.4, life: 40, size: 2 });
      J.fx.shockwave(L, this.cx, this.y + 4, 20, '#ffffff', '#b8f06a');
    }
    update() {
      this.tick();
      if (this.grown && this.grown < 40) { this.grown++; if (this.grown === 30) unlockFx(this.level, this.cx, this.y - 40, ['#ffffff', '#b8f06a', '#ffe27a']); }
      if (!this.done) this.scanWrong(4);
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - 10, this.y - 24, 36, 34, cx, cy)) return;
      const X = Math.round(this.cx - cx), F = Math.round(this.y + 6 - cy), sh = this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0;
      // the sign stake with the seed glyph, planted at the patch's left edge
      A.draw(ctx, 'lk_stake', X - 13 + sh, F + 1, {});
      A.draw(ctx, 'gl_seed', X - 13 + sh, F - 9, {});
      A.draw(ctx, 'lk_soil', X, F + 2, {});
      if (!this.done && this.t % 90 < 30) { ctx.fillStyle = '#b8f06a'; ctx.fillRect(X - 1 + ((this.t / 90 | 0) % 3) * 3 - 3, F - 4, 1, 1); }
    }
  }

  // ======================= glass wall: only blink passes =======================
  // glasswall:<h=3>:<w=1> - unbreakable crystal; Blink Charm crosses it however thick (up to its 4-tile reach).
  class GlassWall extends Lock {
    constructor(L, x, y, args, room) { const h = Math.max(1, num(args[0], 3)), w = Math.max(1, num(args[1], 1)); y = up(y, h); super(L, x, y, w * TS, h * TS, 'blink', room); this.solid = true; this.glass = true; this.rip = 0; this.ripY = 0; }
    // Jamie blinked through: ripples and a crystal chime
    crossed(y) {
      const L = this.level;
      this.rip = 1; this.ripY = y; S.shimmer();
      for (let k = 0; k < 2; k++) L.particles.add({ type: 'ring', x: this.cx, y, r0: 3 + k * 4, r1: 18 + k * 8, life: 14 + k * 4, color: k ? '#c0ffff' : '#ffffff' });
      L.particles.burst(this.cx, y, 10, { type: 'star', color: ['#ffffff', '#c0ffff', '#e0a0ff'], speed: 2, life: 24, size: 1, fade: true });
      if (!this.passed) { this.passed = true; S.unlock(); }
    }
    update() { this.tick(); if (this.rip > 0 && ++this.rip > 30) this.rip = 0; this.scanWrong(); this.scanBody(); }
    nope(x, y) { super.nope(x, y, true); }
    onPower(kind, src) { if (kind === 'blink') return true; super.onPower(kind, src); return false; }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.h, cx, cy)) return;
      const X = Math.round(this.x - cx) + (this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0), Y = Math.round(this.y - cy), W = this.w, H = this.h;
      // glass body: pale cyan, see-through
      ctx.globalAlpha = 0.34; ctx.fillStyle = '#9fe2f6'; ctx.fillRect(X + 2, Y + 2, W - 4, H - 4);
      ctx.globalAlpha = 0.5; ctx.fillStyle = '#5aa8d8'; ctx.fillRect(X + W - 4, Y + 2, 2, H - 4); ctx.fillRect(X + 2, Y + H - 4, W - 4, 2);
      ctx.globalAlpha = 1;
      // diagonal glints, and a slow shine band sweeping down
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < H; k += 22) for (let i = 0; i < 7; i++) { const yy = Y + 5 + k + i; if (yy < Y + H - 4) { ctx.globalAlpha = 0.75; ctx.fillRect(X + 4 + i, yy, 1, 1); if (i < 4) ctx.fillRect(X + 4 + i + 3, yy, 1, 1); } }
      const band = ((this.t * 0.6) % (H + 30)) - 15;
      ctx.globalAlpha = 0.28; for (let i = 0; i < 6; i++) { const yy = Y + Math.round(band) + i; if (yy > Y + 1 && yy < Y + H - 2) ctx.fillRect(X + 2, yy, W - 4, 1); }
      ctx.globalAlpha = 1;
      if (this.rip) { // ripple rings spreading through the pane from where Jamie crossed
        const r = this.rip * 1.4, yy = Math.round(this.ripY - cy);
        ctx.globalAlpha = Math.max(0, 1 - this.rip / 30); ctx.fillStyle = '#ffffff';
        for (let a = 0; a < 24; a++) { const px = Math.round(X + W / 2 + Math.cos(a / 24 * 6.283) * r), py = Math.round(yy + Math.sin(a / 24 * 6.283) * r * 1.6); if (px > X + 1 && px < X + W - 1 && py > Y + 1 && py < Y + H - 1) ctx.fillRect(px, py, 1, 1); }
        ctx.globalAlpha = 1;
      }
      // frame: steel caps top and bottom, thin rails at the sides
      ctx.fillStyle = OUT; ctx.fillRect(X, Y, W, 3); ctx.fillRect(X, Y + H - 3, W, 3); ctx.fillRect(X, Y, 1, H); ctx.fillRect(X + W - 1, Y, 1, H);
      ctx.fillStyle = '#a2a6c8'; ctx.fillRect(X + 1, Y + 1, W - 2, 1); ctx.fillRect(X + 1, Y + H - 2, W - 2, 1);
      ctx.fillStyle = '#eef0ff'; ctx.fillRect(X + 1, Y + 1, W - 2, 1);
      ctx.fillStyle = '#5c5c80'; ctx.fillRect(X + 1, Y + H - 2, W - 2, 1);
      ctx.fillStyle = '#c0ffff'; ctx.fillRect(X + 1, Y + 3, 1, H - 6);
      // the blink glyph etched into the middle pane
      const a = 0.55 + 0.2 * Math.sin(this.t * 0.06);
      A.draw(ctx, 'gl_blink', X + (W >> 1), Y + (H >> 1) + 5, { alpha: a });
      this.drawHint(ctx, X + (W >> 1), Y - 3);
    }
  }

  // ======================= laser grid: only the cloak passes unharmed =======================
  // lasergrid:<h=3> - three beams from a ceiling cap to a floor console; anyone else is zapped and thrown back.
  class LaserGrid extends Lock {
    constructor(L, x, y, args, room) {
      const h = Math.max(2, num(args[0], 3)); y = up(y, h);
      super(L, x + 2, y, 12, h * TS, 'cloak', room); this.H = h * TS; this.top = y; this.light = 30; this.lightColor = '#ff4a3a'; this.part = 0; this.flare = 0; this.zapT = 0; this.passing = false;
    }
    update() {
      this.tick();
      const L = this.level, p = this.p, beam = { x: this.x, y: this.top + 6, w: this.w, h: this.H - 14 };
      if (this.part > 0) this.part--; if (this.flare > 0) this.flare--; if (this.zapT > 0) this.zapT--;
      if (playerAlive(p) && J.overlap(beam, p)) {
        if (p.ghostT > 0) { // cloaked: the beams part around him
          this.part = 12;
          if (!this.passing) { this.passing = true; S.shimmer(); if (!this.done) { this.done = true; S.unlock(); } }
          if (this.t % 3 === 0) L.particles.add({ x: p.cx + J.rr(-5, 5), y: p.y + J.rr(0, p.h), vy: -0.5, life: 16, color: J.pick(['#9a7ae0', '#ff8a6a', '#ffffff']), size: 1, fade: true });
        } else if (this.zapT === 0) { // zapped: hurt and thrown back out the way he came
          const dir = p.cx < this.cx ? -1 : 1;
          this.zapT = 20; this.flare = 10; S.zap(); this.hintT = 110;
          p.hurt({ x: this.cx - 4, w: 8 });
          p.x = dir < 0 ? this.x - p.w - 1 : this.x + this.w + 1; p.vx = dir * 2.6; if (p.vy > -2) p.vy = -2.6;
          J.fx.hitSpark(L, p.cx - dir * 4, p.cy, '#ff8a6a', 1);
          L.particles.burst(this.cx, p.cy, 8, { type: 'spark', color: ['#ffffff', '#ff4a3a', '#ffe27a'], speed: 3, life: 12, len: 2, fade: true });
        } else { const dir = p.cx < this.cx ? -1 : 1; p.x = dir < 0 ? this.x - p.w - 1 : this.x + this.w + 1; p.vx = dir * 1.6; }
      } else this.passing = false;
      // foes walking in are zapped too
      if (this.t % 4 === 0) for (const e of L.entities) {
        if (!e.enemy || e.dead || e.dying || e.isBoss || !J.overlap(beam, e)) continue;
        if (e.hit && e.hit('thunder', this) !== 'pass') { this.flare = 8; S.zap(); }
      }
      this.scanWrong();
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x - 2, this.top, 16, this.H, cx, cy)) return;
      const X = Math.round(this.x - 2 - cx), Y = Math.round(this.top - cy), H = this.H, p = this.p;
      const y0 = Y + 5, y1 = Y + H - 7;
      for (let b = 0; b < 3; b++) {
        const bx = X + 4 + b * 4;
        for (let yy = y0; yy < y1; yy++) {
          // a gap opens where the cloaked Jamie walks through
          const wy = yy + cy;
          if (this.part > 0 && wy > p.y - 4 && wy < p.y + p.h + 4) { if ((yy + this.t) % 5 === 0) { ctx.fillStyle = '#9a7ae0'; ctx.fillRect(bx, yy, 1, 1); } continue; }
          const n = J.hash(b, yy, this.t >> 1);
          ctx.globalAlpha = this.flare > 0 ? 1 : 0.55 + (n < 0.2 ? 0.25 : 0);
          ctx.fillStyle = this.flare > 0 ? '#ff8a6a' : '#e8343c'; ctx.fillRect(bx - 1, yy, 3, 1);
          ctx.globalAlpha = 1;
          ctx.fillStyle = n < 0.12 ? '#ffffff' : '#ffb0a0'; ctx.fillRect(bx, yy, 1, 1);
        }
      }
      A.draw(ctx, 'lk_las_top', X, Y, { variant: this.flare > 0 && this.t % 4 < 2 ? 'lk_amber' : '' });
      A.draw(ctx, 'lk_las_bot', X, Y + H, { variant: this.flare > 0 && this.t % 4 < 2 ? 'lk_amber' : '' });
      this.drawHint(ctx, X + 8, Y - 2);
    }
  }

  // ======================= current: a fast river only surf can ride against =======================
  // current:<w=12>:<dir r|l=r>:<depth=2> - turns that strip into liquid flowing hard one way. Surfing
  // upstream makes slow headway; swimmers are swept away; outside swim rooms it is deadly as any liquid.
  class Current extends Lock {
    constructor(L, x, y, args, room) {
      const w = Math.max(2, num(args[0], 12)), d = Math.max(1, num(args[2], 2));
      super(L, x, y, w * TS, d * TS, 'surf', room);
      this.dir = args[1] === 'l' || args[1] === '-1' ? -1 : 1; this.flow = 1.7; this.layer = 'front'; this.surfed = false;
      const tx = Math.round(x / TS), ty = Math.round(y / TS);
      for (let i = 0; i < w; i++) { room.setTile(tx + i, ty, T.LIQUIDTOP); for (let j = 1; j < d; j++) room.setTile(tx + i, ty + j, T.LIQUID); }
      this.bubble = true;
    }
    update() {
      this.tick();
      const L = this.level, p = this.p;
      if (!playerAlive(p)) return;
      const over = p.x + p.w > this.x && p.x < this.x + this.w;
      if (over && (p.surfing || (p.swimming && p.y + p.h > this.y))) {
        const keep = p.vx;
        p.vx = this.dir * (p.surfing ? this.flow : 2.5);
        J.phys.moveX(p, L.room, L); p.vx = keep;
        if (p.surfing && !this.surfed) { this.surfed = true; this.done = true; S.splash(); } // ridden once: no more hint
        if (p.surfing && L.t % 3 === 0) L.particles.add({ x: p.cx - this.dir * 8, y: this.y - 1, vx: -this.dir * J.rr(0.5, 1.5), vy: J.rr(-1.6, -0.6), g: 0.15, life: 18, color: J.pick(['#ffffff', '#c8f0ff']), size: 1, fade: true });
      } else if (!over) this.surfed = false;
    }
    draw(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.h, cx, cy)) return;
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy), W = this.w, H = this.h, d = this.dir;
      const sp = this.t * this.flow * 1.6;
      // fast streaks under the surface, each lane at its own speed
      for (let lane = 0; lane < 5; lane++) {
        const yy = Y + 4 + lane * Math.max(2, Math.floor((H - 6) / 5)), v = 0.8 + (lane % 3) * 0.25;
        if (yy > Y + H - 2) break;
        for (let k = 0; k < W; k += 22) {
          const len = 6 + ((k * 7 + lane * 5) % 7), off = ((k + lane * 13 + sp * v * d) % W + W) % W;
          const x0 = X + Math.round(off), x1 = Math.min(X + W, x0 + len);
          if (x1 > x0) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#e6fbff'; ctx.fillRect(x0, yy, x1 - x0, 1); ctx.globalAlpha = 1; }
        }
      }
      // foam chevrons racing along the surface
      for (let k = 0; k < W; k += 12) {
        const off = ((k + sp * d * 1.1) % W + W) % W, fx = X + Math.round(off);
        if (fx < X + 1 || fx > X + W - 4) continue;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(fx, Y + 1, 3, 1); ctx.fillRect(fx + (d > 0 ? 2 : -1), Y, 2, 1);
        ctx.fillStyle = '#c8f0ff'; ctx.fillRect(fx - d * 2, Y + 2, 2, 1);
      }
      // churn at the upstream end
      const ux = d > 0 ? X : X + W - 6;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) { const yy = Y + ((this.t * 0.5 + i * 3) % Math.max(4, H - 2)); ctx.globalAlpha = 0.6; ctx.fillRect(ux + ((i * 3 + this.t) % 5), Math.round(yy), 2, 1); }
      ctx.globalAlpha = 1;
      // hint over whichever bank Jamie is nearer
      const p = this.p, hx = p.cx < this.cx ? X + 8 : X + W - 8;
      this.drawHint(ctx, hx, Y - 6);
    }
  }

  // ======================= gate: opened by plate / conduit / pinwheel / birdslot / cornerswitch =======================
  // gate:<id>:<h=3>:<mode u|d|lift>:<w=3> - u: a portcullis that slides up into its housing (default);
  // d: sinks into the floor; lift: a platform w tiles wide that rises h tiles while open.
  class Gate extends Lock {
    constructor(L, x, y, args, room) {
      const mode = args[2] === 'd' || args[2] === 'lift' ? args[2] : 'u', h = Math.max(1, num(args[1], 3));
      if (mode === 'lift') { const w = Math.max(1, num(args[3], 3)); super(L, x, y + 8, w * TS, 8, 'gate', room); this.platform = true; this.baseY = y + 8; this.rise = h * TS; this.dx = 0; this.dy = 0; }
      else { y = up(y, h); super(L, x, y, TS, h * TS, 'gate', room); this.solid = true; }
      this.id = args[0] || 'a'; this.mode = mode; this.H = h * TS; this.top = y; this.off = 0; this.shut = 0; this.openFx = 0; this.alwaysAwake = true; this.bubble = false; this.wasOpen = false; this.opener = null;
    }
    onPower(kind) { this.nope(this.cx, this.cy); void kind; return false; }
    update() {
      this.tick();
      const L = this.level, p = this.p;
      if (!this.opener) for (const e of this.rm.entities) if (e.isLock && e.gateId === this.id) { this.opener = e.need; break; }
      const open = gateOpen(L, this.rm, this.id), left = gateLeft(L, this.rm, this.id);
      if (open && !this.wasOpen) { this.openFx = 1; if (this.onScreen(64)) S.slide(); }
      this.wasOpen = open;
      if (this.openFx > 0 && this.openFx < 40) this.openFx++;
      const max = this.mode === 'lift' ? this.rise : this.H - 6;
      let want = this.off;
      if (open && this.openFx > 8) want = Math.min(max, this.off + 1.6);
      else if (!open) want = Math.max(0, this.off - 2);
      if (this.mode === 'lift') {
        const ny = this.baseY - want;
        const on = p.onGround && p.ground === this && playerAlive(p);
        this.dy = ny - this.y; this.y = ny; this.off = want;
        if (on) p.y = this.y - p.h;
        if (open && left !== Infinity && left < 120 && left % 20 === 0) S.tick(left < 50);
        return;
      }
      // never close on Jamie: hold while he stands in the way
      if (want < this.off && playerAlive(p)) {
        const box = this.mode === 'u' ? { x: this.x, y: this.top, w: this.w, h: this.H - want } : { x: this.x, y: this.top + want, w: this.w, h: this.H - want };
        if (J.overlap(box, p)) want = this.off;
      }
      if (want !== this.off) {
        if (this.onScreen(32) && L.t % 6 === 0) L.particles.add({ type: 'smoke', x: this.x + J.rr(2, 14), y: this.mode === 'u' ? this.top + 6 : this.top + this.H - 2, vy: -0.3, life: 18, size: 2, color: '#c8c0d8' });
      }
      this.off = want;
      if (this.mode === 'u') { this.y = this.top; this.h = Math.max(0.01, this.H - this.off); }
      else { this.y = this.top + this.off; this.h = Math.max(0.01, this.H - this.off); }
      const solid = this.H - this.off > 7;
      if (solid !== this.solid) setFlags(this, solid, false);
      if (open && left !== Infinity && left < 120 && left % 20 === 0) S.tick(left < 50);
      if (solid && !open) this.scanWrong();
    }
    draw(ctx, cx, cy) {
      const L = this.level;
      if (this.mode === 'lift') return this.drawLift(ctx, cx, cy);
      if (!vis(this.x, this.top, 16, this.H, cx, cy)) return;
      const X = Math.round(this.x - cx), T0 = Math.round(this.top - cy), H = this.H, off = Math.round(this.off);
      const sh = this.openFx > 0 && this.openFx <= 8 ? (this.openFx % 4 < 2 ? 1 : -1) : this.shake > 0 ? (this.shake % 4 < 2 ? 1 : -1) : 0;
      const open = gateOpen(L, this.rm, this.id), left = gateLeft(L, this.rm, this.id);
      const lamp = !open ? 'lk_red' : left !== Infinity && left < 120 && this.t % 10 < 5 ? 'lk_amber' : 'lk_green';
      ctx.save(); ctx.beginPath();
      if (this.mode === 'u') ctx.rect(X - 2, T0 + 6, 20, H - 6); else ctx.rect(X - 2, T0, 20, H - 6);
      ctx.clip();
      const n = Math.ceil(H / 16);
      for (let i = 0; i < n; i++) {
        const last = this.mode === 'u' ? i === n - 1 : i === 0;
        const yy = this.mode === 'u' ? T0 + i * 16 - off : T0 + i * 16 + off;
        A.draw(ctx, last ? 'lk_gate_end' : 'lk_gate', X + sh, yy, this.mode === 'd' && last ? { rot: 180 } : {});
      }
      // the opener's glyph on a badge, riding on the bars
      if (this.opener && A.defs['gl_' + this.opener] && off < H - 20) {
        const by = this.mode === 'u' ? T0 + Math.min(H - 12, 22) - off : T0 + Math.min(H - 12, 22) + off;
        this.badge2(ctx, X + 8 + sh, by);
      }
      ctx.restore();
      A.draw(ctx, 'lk_gate_cap', X, this.mode === 'u' ? T0 + 6 : T0 + H, { variant: lamp });
      if (open && this.openFx > 0 && this.openFx < 30) { A.drawGlow(ctx, X + 8, this.mode === 'u' ? T0 + 3 : T0 + H - 3, 12, '#9be466', 0.8); }
    }
    badge2(ctx, X, Y) { A.draw(ctx, 'lk_badge', X, Y + 7, {}); A.draw(ctx, 'gl_' + this.opener, X, Y + 5, {}); }
    drawLift(ctx, cx, cy) {
      if (!vis(this.x, this.y, this.w, this.rise + 24, cx, cy)) return;
      const X = Math.round(this.x - cx), Y = Math.round(this.y - cy), B = Math.round(this.baseY - cy), n = Math.round(this.w / TS);
      // a scissor column under the platform down to its floor mount
      const hgt = B - Y;
      if (hgt > 2) {
        const mx = X + (this.w >> 1);
        for (let yy = Y + 6; yy < B + 6; yy++) {
          const k = (yy - Y) % 12, w = 10;
          const a = Math.round((k / 12) * w) - (w >> 1);
          ctx.fillStyle = OUT; ctx.fillRect(mx + a - 1, yy, 3, 1); ctx.fillRect(mx - a - 1, yy, 3, 1);
          ctx.fillStyle = '#a2a6c8'; ctx.fillRect(mx + a, yy, 1, 1); ctx.fillStyle = '#5c5c80'; ctx.fillRect(mx - a, yy, 1, 1);
        }
      }
      for (let i = 0; i < n; i++) A.draw(ctx, n === 1 ? 'lk_lift_m' : i === 0 ? 'lk_lift_l' : i === n - 1 ? 'lk_lift_r' : 'lk_lift_m', X + i * TS, Y, {});
      if (this.opener && A.defs['gl_' + this.opener]) this.badge2(ctx, X + (this.w >> 1), Y + 13 > B ? Y + 13 : B + 2);
      const open = gateOpen(this.level, this.rm, this.id);
      ctx.fillStyle = OUT; ctx.fillRect(X + 2, Y - 1, 3, 3); ctx.fillStyle = open ? '#4cd84a' : '#ff4a3a'; ctx.fillRect(X + 3, Y, 1, 1);
    }
  }

  // ======================= registry + the helpers abilities use =======================
  const reg = (kind, C) => J.registerSpawn(kind, (level, x, y, args, room) => new C(level, x, y, args || [], room));
  reg('hookring', HookRing); reg('soil', Soil); reg('bigrock', BigRock); reg('peg', Peg); reg('bombwall', BombWall);
  reg('conduit', Conduit); reg('pinwheel', Pinwheel); reg('glasswall', GlassWall); reg('lasergrid', LaserGrid);
  reg('plate', Plate); reg('birdslot', BirdSlot); reg('current', Current); reg('cornerswitch', CornerSwitch); reg('gate', Gate);

  const lineClear = (room, x0, y0, x1, y1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
    for (let i = 1; i < n; i++) if (SOLID.has(room.tileAt(Math.floor((x0 + (x1 - x0) * i / n) / TS), Math.floor((y0 + (y1 - y0) * i / n) / TS)))) return false;
    return true;
  };
  J.locks = {
    S, open: openGates, isOpen: gateOpen,
    // an ability struck `box` (any {x,y,w,h}): every lock it overlaps answers; true if one took it
    hit(L, box, kind, src) {
      let any = false;
      for (const e of L.entities) if (e.isLock && !e.dead && J.overlap(box, e) && e.onPower(kind, src)) any = true;
      return any;
    },
    // the drill reached tile (tx, ty): bore it if it is hard rock
    bore(L, tx, ty, dir) {
      for (const e of L.entities) if (e instanceof BigRock && !e.dead && e.cellAt(tx, ty) >= 0) return e.bore(tx, ty, dir);
      return false;
    },
    // thunder: the first bolt-catching lock (conduit) along a bolt shortens it; returns the new length
    boltEnd(L, x, y, dx, dy, len) {
      let best = len;
      for (const e of L.entities) {
        if (!(e.catchesBolt || (e.isLock && e.solid)) || e.dead) continue; // conduits catch it; solid locks (glass, gates, pegs) block it
        const d = dx ? (dx > 0 ? e.x - x : x - (e.x + e.w)) : (y - (e.y + e.h));
        const across = dx ? y >= e.y - 4 && y <= e.y + e.h + 4 : x >= e.x - 4 && x <= e.x + e.w + 4;
        if (across && d >= -4 && d + 4 < best) best = Math.max(0, d + 4);
      }
      return best;
    },
    // grapple: the nearest hook ring in reach (in front of / above Jamie, in plain sight)
    ringFor(L, p, reach) {
      let best = null, bd = reach;
      const hx = p.cx + p.facing * 4, hy = p.y + 4;
      for (const e of L.entities) {
        if (!(e instanceof HookRing) || e.dead) continue;
        const dx = e.rx - hx, dy = e.ry - hy, d = Math.hypot(dx, dy);
        if (d > bd || dy > -6 || dx * p.facing < -24 || !lineClear(L.room, hx, hy, e.rx, e.ry)) continue;
        bd = d; best = e;
      }
      return best;
    },
    // seed: a soil patch under a seed that landed at (x, bottom row ty)
    soilAt(L, x, ty) {
      for (const e of L.entities) if (e instanceof Soil && !e.dead && e.ty === ty && Math.abs(e.cx - x) < 17) return e;
      return null;
    },
    // buddy: a coin slot within reach of Jamie that still wants a coin
    slotFor(L, p) {
      let best = null, bd = 170;
      for (const e of L.entities) { if (!(e instanceof BirdSlot) || e.done || e.dead) continue; const d = Math.hypot(e.cx - p.cx, e.cy - p.cy); if (d < bd) { bd = d; best = e; } }
      return best;
    },
    // blink: true when the strip x0..x1 at height y..y+h crosses a lock blink must not pass
    // (a standing cell of hard rock or a bomb wall, or a laser grid: each has its own ability)
    blinkBlocked(L, x0, x1, y, h) {
      const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      for (const e of L.entities) {
        if (e.dead || !(e instanceof TileBlock || e instanceof LaserGrid) || e.x >= hi || e.x + e.w <= lo || e.y >= y + h || e.y + e.h <= y) continue;
        if (e instanceof LaserGrid) return true;
        for (let j = 0; j < e.ch; j++) for (let i = 0; i < e.cw; i++) {
          const cx = (e.tx0 + i) * TS, cy = (e.ty0 + j) * TS;
          if (e.has(i, j) && cx < hi && cx + TS > lo && cy < y + h && cy + TS > y) return true;
        }
      }
      return false;
    },
    // blink: Jamie moved from x0 to x1 at height y..y+h; glass walls between him and there chime
    blinked(L, x0, x1, y, h) {
      const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      for (const e of L.entities) if (e.glass && !e.dead && e.x < hi && e.x + e.w > lo && e.y < y + h && e.y + e.h > y && e.crossed) e.crossed(y + h / 2);
    },
    classes: { HookRing, Soil, BigRock, Peg, BombWall, Conduit, Pinwheel, GlassWall, LaserGrid, Plate, BirdSlot, Current, CornerSwitch, Gate },
  };
})();
