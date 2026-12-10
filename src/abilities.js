'use strict';
/* The 15 new abilities: registry entries (J.POWERS), their entities, effects and sounds.
   player.js owns the two slots and calls the hooks: press / hold / tick / ground / off / cool / back / front. */
(() => {
  const TS = J.TILE;
  const { T, SOLID } = J.tiles;
  const A = J.art;
  const E = J.ent;
  const POWERS = J.POWERS;
  const K = J.PHYS;
  const alive = E.playerAlive;

  Object.assign(J.POWER_NAMES, {
    thunder: 'Thunder Rod', boomerang: 'Boomerang', bomb: 'Bomb Bag', grapple: 'Grapple Hook', drill: 'Drill Mitts', cloud: 'Cloud Shoes',
    cloak: 'Shadow Cloak', bubble: 'Bubble Wand', stone: 'Stone Skin', gale: 'Gale Horn', seed: 'Seed Pouch', blink: 'Blink Charm',
    hammer: 'Mighty Hammer', buddy: 'Buddy Bird', surf: 'Surf Board',
  });
  Object.assign(J.POWER_HINTS, {
    thunder: 'B: A SHORT BOLT ZAPS THE 2 NEAREST FOES', boomerang: 'B: A LOOPING THROW - CURLS ROUND CORNERS', bomb: 'B: LOB A BOMB - BLASTS BRICKS & WALLS',
    grapple: 'B: HOOK A LEDGE OR SWING ON A RING', drill: 'B: DRILL THROUGH BRICKS - DOWN+B IN AIR TO DIVE', cloud: 'B IN MID-AIR: RIDE A DRIFTING CLOUD',
    cloak: 'B: PHASE THROUGH FOES FOR A MOMENT', bubble: 'B: BUBBLE UP A FOE - BOUNCE ON BUBBLES', stone: 'DOWN+B OR B IN AIR: STONE FOR A MOMENT',
    gale: 'B: BLOW FOES BACK - BAT SHOTS AWAY', seed: 'B: PLANT A BEANSTALK TO CLIMB', blink: 'B: BLINK AHEAD - EVEN THROUGH THIN WALLS',
    hammer: 'B: SMASH ARMOUR, BRICKS & WALLS', buddy: 'BUDDY CARRIES COINS HOME & PECKS FOES', surf: 'SKIM ACROSS WATER, LAVA & GOO',
  });
  Object.assign(J.POWER_ICON, J.NEW_POWER_ICONS);
  for (const k of Object.keys(J.NEW_POWER_ICONS)) if (!J.ABILITIES.includes(k)) J.ABILITIES.push(k);

  // ======================= SOUND (small synth on the game's audio context) =======================
  let nbuf = null, nctx = null, out = null;
  const lastAt = {};
  function sfx(name) {
    const ac = J.audio.ctx && J.audio.ctx();
    if (!ac || ac.state !== 'running' || !J.save.opts.sfx || !SND[name]) return;
    if (nctx !== ac) {
      nctx = ac; nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      out = ac.createGain(); out.gain.value = 0.34; out.connect(ac.destination);
    }
    const now = ac.currentTime;
    if (lastAt[name] && now - lastAt[name] < 0.04) return;
    lastAt[name] = now;
    SND[name](now + 0.005);
  }
  function tone(type, t, dur, f0, f1, vol) {
    const o = nctx.createOscillator(), g = nctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(t, dur, vol, f0, f1, type = 'bandpass') {
    const s = nctx.createBufferSource(), f = nctx.createBiquadFilter(), g = nctx.createGain();
    s.buffer = nbuf; f.type = type; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const SND = {
    thunder: (t) => { hiss(t, 0.05, 0.9, 6000, 0, 'highpass'); hiss(t + 0.02, 0.35, 0.6, 2400, 200); tone('sawtooth', t, 0.22, 1400, 90, 0.3); tone('square', t, 0.06, 2600, 800, 0.2); },
    boomerang: (t) => { for (let i = 0; i < 4; i++) tone('triangle', t + i * 0.07, 0.07, 520 + (i % 2) * 180, 420 + (i % 2) * 180, 0.22); hiss(t, 0.28, 0.12, 1800, 900); },
    catch: (t) => { tone('square', t, 0.05, 700, 1100, 0.16); },
    lob: (t) => { tone('triangle', t, 0.14, 260, 520, 0.3); },
    explode: (t) => { tone('triangle', t, 0.45, 150, 28, 0.9); hiss(t, 0.5, 0.9, 900, 70, 'lowpass'); hiss(t, 0.12, 0.5, 4000, 1200); },
    hook: (t) => { tone('square', t, 0.12, 500, 1500, 0.16); hiss(t, 0.1, 0.16, 5000, 0, 'highpass'); },
    latch: (t) => { tone('square', t, 0.04, 2100, 1700, 0.2); tone('triangle', t + 0.03, 0.08, 900, 600, 0.3); },
    drill: (t) => { tone('sawtooth', t, 0.11, 150, 190, 0.26); tone('square', t, 0.11, 77, 96, 0.2); hiss(t, 0.1, 0.16, 3200, 0); },
    puff: (t) => { hiss(t, 0.22, 0.34, 700, 1800, 'lowpass'); tone('sine', t, 0.18, 380, 760, 0.2); },
    cloak: (t) => { tone('sine', t, 0.38, 900, 140, 0.3); hiss(t, 0.3, 0.14, 2600, 400); tone('triangle', t + 0.05, 0.3, 450, 70, 0.2); },
    uncloak: (t) => { tone('sine', t, 0.22, 200, 900, 0.24); },
    bubble: (t) => { tone('sine', t, 0.12, 380, 980, 0.34); tone('sine', t + 0.08, 0.1, 700, 1500, 0.2); },
    bubblepop: (t) => { tone('sine', t, 0.05, 1500, 420, 0.4); hiss(t, 0.05, 0.3, 5000, 0, 'highpass'); },
    trap: (t) => { tone('sine', t, 0.2, 500, 1100, 0.3); tone('sine', t + 0.1, 0.2, 760, 1400, 0.2); },
    stone: (t) => { tone('triangle', t, 0.16, 210, 60, 0.7); hiss(t, 0.14, 0.4, 600, 150, 'lowpass'); },
    unstone: (t) => { hiss(t, 0.16, 0.3, 1800, 500); tone('triangle', t, 0.1, 140, 300, 0.3); },
    gale: (t) => { hiss(t, 0.42, 0.7, 500, 3200); hiss(t + 0.05, 0.3, 0.3, 2500, 6000, 'highpass'); tone('sine', t, 0.3, 240, 420, 0.14); },
    reflect: (t) => { tone('square', t, 0.07, 900, 1800, 0.2); },
    seed: (t) => { tone('sine', t, 0.08, 900, 500, 0.26); },
    blink: (t) => { tone('square', t, 0.07, 1900, 500, 0.18); tone('sine', t + 0.06, 0.14, 500, 2200, 0.26); hiss(t, 0.1, 0.14, 6000, 0, 'highpass'); },
    fizzle: (t) => { tone('square', t, 0.08, 300, 180, 0.14); },
    swing: (t) => { hiss(t, 0.2, 0.44, 500, 2600); },
    chirp: (t) => { tone('sine', t, 0.06, 2300, 3300, 0.22); tone('sine', t + 0.08, 0.07, 2700, 3600, 0.2); },
    peck: (t) => { tone('square', t, 0.04, 1800, 900, 0.2); },
  };
  J.sfx2 = sfx;

  // ======================= SHARED HELPERS =======================
  const HEAVY = new Set(['hammer', 'stone', 'bomb']); // armour-breaking hits
  // one hit of an ability on an enemy or boss (bosses that implement hitByPower take real damage)
  function hitEnemy(e, kind, src, dmg = 1) {
    if (e.isBoss) return e.hitByPower ? e.hitByPower(kind, dmg, src) : e.hit(kind, src);
    let r = 'pass';
    for (let i = 0; i < dmg; i++) { r = e.hit(kind, src); if (e.dying || e.dead || e.flatT > 0) break; }
    if (r === 'block' && HEAVY.has(kind) && !e.dying && !e.dead) r = e.hit('pound', src); // shells and armour give way
    return r;
  }
  function strike(L, box, kind, src, dmg = 1, seen) {
    let n = 0;
    for (const e of L.entities) {
      if (!e.enemy || e.dead || e.dying || e.flatT > 0 || (seen && seen.has(e)) || !J.overlap(box, e)) continue;
      if (seen) seen.add(e);
      if (hitEnemy(e, kind, src, dmg) !== 'pass') n++;
    }
    return n;
  }
  J.powerStrike = strike;
  // break a brick / cracked tile; lucky and coin blocks pay out instead. true if the way is now open
  function smash(L, tx, ty) {
    const t = L.room.tileAt(tx, ty);
    if (t === T.BRICK || t === T.CRACKED) { L.breakTile(tx, ty); return true; }
    if (t === T.COINBRICK || t === T.LUCKY || t === T.LUCKYITEM) { L.bumpTile(tx, ty, null); return false; }
    return false;
  }
  const solidAt = (room, px, py) => SOLID.has(room.tileAt(Math.floor(px / TS), Math.floor(py / TS)));
  const boxFree = (L, x, y, w, h) => {
    const room = L.room;
    for (let ty = Math.floor(y / TS); ty <= Math.floor((y + h - 0.01) / TS); ty++) for (let tx = Math.floor(x / TS); tx <= Math.floor((x + w - 0.01) / TS); tx++) {
      const t = room.tileAt(tx, ty);
      if (SOLID.has(t)) { if (t === T.CRUMBLE) { const c = room.crumbles.get(room.idx(tx, ty)); if (c && c.gone) continue; } return false; }
    }
    for (const s of L.solids) if (s.solid && !s.dead && x < s.x + s.w && x + w > s.x && y < s.y + s.h && y + h > s.y) return false;
    return true;
  };
  const hand = (p, x, y, sc) => [x + p.facing * 8 * sc, y - 11 * sc];
  const pxLine = (ctx, x0, y0, x1, y1, step = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / step)); for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); };
  const poseOr = (name, fb) => (J.JAMIE_POSES[name] ? name : fb);

  // an ability knocked out of its slot by a new pickup: hops out behind Jamie and waits a moment
  class DroppedPower extends E.Ent {
    constructor(level, kind, x, y, dir) { super(level, x - 7, y - 14, 14, 14); this.kind = 'dropped'; this.item = kind; this.vx = dir * 1.5; this.vy = -4.2; this.life = 200; this.alwaysAwake = true; }
    update() {
      this.t++;
      const L = this.level, p = this.p;
      this.vy = Math.min(this.vy + 0.3, 5);
      J.phys.moveX(this, L.room, L); if (this.hitWall) this.vx = 0;
      J.phys.moveY(this, L.room, L);
      if (this.onGround) { if (this.vx) this.vy = -2; this.vx = 0; }
      if (this.t > this.life || this.y > L.room.pxH + 20) { this.dead = true; if (this.t > this.life) L.particles.burst(this.cx, this.cy, 8, { color: ['#ffffff', '#c8c0e0'], speed: 1.6, life: 18, size: 2, fade: true }); return; }
      if (this.t > 30 && alive(p) && J.overlap(this, p)) { this.dead = true; p.collect(this.item, this.cx, this.y); }
    }
    draw(ctx, cx, cy) {
      if (this.life - this.t < 70 && this.t % 6 < 3) return;
      const k = 1 - this.t / this.life, X = Math.round(this.cx - cx), Y = Math.round(this.y - cy);
      this.spr(ctx, J.POWER_ICON[this.item], cx, cy, { oy: 1, alpha: this.t < 30 ? 0.7 : 1 });
      // countdown pips: how long the old ability waits
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X - 7, Y - 5, 14, 3);
      ctx.fillStyle = k > 0.35 ? '#ffe27a' : '#ff6a5a'; ctx.fillRect(X - 6, Y - 4, Math.max(0, Math.round(12 * k)), 1);
      if (J.hudSlots) J.hudSlots.pickHint(ctx, this, cx, cy);
    }
  }
  J.DroppedPower = DroppedPower;

  // ======================= 1. THUNDER ROD =======================
  // A short, thick bolt: it reaches 7 tiles, strikes the two nearest foes in its path (and ends at the
  // second), bumps a ? block it ends on and powers conduits (locks.js). It does NOT light dark rooms:
  // that is the Lantern's job. Its flare is drawn additively, so darkness still covers it.
  const BOLT_RANGE = 112, BOLT_LIFE = 12, BOLT_COOL = 50;
  // bolt draw passes [colour, width, alpha]: fresh (glow band, blue rim, pale 4 px core, white centre) / dying
  const BOLT_FAT = [['#6a8aff', 9, 0.28], ['#4a6af0', 6, 0.9], ['#bcd6ff', 4, 1], ['#ffffff', 2, 1]], BOLT_THIN = [['#4a6af0', 3, 0.5], ['#fffbe0', 1, 1]];
  const DIAG4 = [[1, 1], [-1, 1], [1, -1], [-1, -1]], CROSS4 = [[-1, 0], [1, 0], [0, -1], [0, 1]], FLARE_PASS = ['#3a4ad0', '#ffffff'];
  const boltBox = (ox, oy, dx, dy, len) => (dy ? { x: ox - 8, y: oy - len, w: 16, h: len } : { x: dx > 0 ? ox : ox - len, y: oy - 8, w: len, h: 16 });
  class ThunderBolt extends E.Ent {
    constructor(level, x, y, dx, dy, len, hits) {
      super(level, dx ? (dx > 0 ? x : x - len) : x - 6, dy ? y - len : y - 6, dx ? len : 12, dy ? len : 12);
      this.ox = x; this.oy = y; this.dx = dx; this.dy = dy; this.len = len; this.hits = hits; this.alwaysAwake = true; this.layer = 'front';
      this.seed = (Math.random() * 1e5) | 0; this.pts = new Float32Array(48); this.np = 0;
    }
    update() { if (++this.t > BOLT_LIFE) this.dead = true; }
    // the trunk: a jagged line re-rolled every 2 frames (the flicker), pinned at both ends
    trunk(seed) {
      const n = Math.max(2, Math.min(23, Math.round(this.len / 8)));
      for (let i = 0; i <= n; i++) {
        const u = i / n, j = i === 0 || i === n ? 0 : (J.hash(seed, i, 5) - 0.5) * 9;
        this.pts[i * 2] = u * this.len; this.pts[i * 2 + 1] = j;
      }
      this.np = n + 1;
    }
    // stamp a w x w square along a line in bolt space (a = along, b = across)
    seg(ctx, X, Y, a0, b0, a1, b1, w) {
      const m = Math.max(1, Math.round(Math.max(Math.abs(a1 - a0), Math.abs(b1 - b0)))), h = w >> 1;
      for (let k = 0; k <= m; k++) {
        const a = a0 + (a1 - a0) * k / m, b = b0 + (b1 - b0) * k / m;
        const sx = X + this.dx * a + (this.dy ? b : 0), sy = Y + this.dy * a + (this.dx ? b : 0);
        ctx.fillRect(Math.round(sx) - h, Math.round(sy) - h, w, w);
      }
    }
    draw(ctx, cx, cy) {
      const t = this.t, X = Math.round(this.ox - cx), Y = Math.round(this.oy - cy);
      if (t > 7 && t % 4 >= 2) return; // dying flicker: 2 frames on, 2 off
      const thin = t > 5, seed = this.seed + (t >> 1) * 17;
      this.trunk(seed);
      if (t < 2 && this.hits.length) { ctx.fillStyle = 'rgba(230,240,255,' + (0.12 * J.flashK()) + ')'; ctx.fillRect(0, 0, J.view.w, J.view.h); }
      // passes: soft glow band, blue rim, pale core (3-4 px wide while fresh), white centre line
      const passes = thin ? BOLT_THIN : BOLT_FAT;
      for (const [col, w, a] of passes) {
        ctx.fillStyle = col; ctx.globalAlpha = a;
        for (let i = 1; i < this.np; i++) this.seg(ctx, X, Y, this.pts[i * 2 - 2], this.pts[i * 2 - 1], this.pts[i * 2], this.pts[i * 2 + 1], w);
        // two or three branches peel off the trunk and fork once
        if (w <= 4) {
          const nb = 2 + (J.hash(seed, 1, 3) < 0.5 ? 1 : 0);
          for (let b = 0; b < nb; b++) {
            const i = 1 + Math.floor(J.hash(seed, b, 7) * (this.np - 2)), a0 = this.pts[i * 2], b0 = this.pts[i * 2 + 1];
            const s = J.hash(seed, b, 9) < 0.5 ? -1 : 1, l = 9 + J.hash(b, seed, 2) * 9;
            const a1 = a0 + l * 0.7, b1 = b0 + s * l * 0.7, a2 = a1 + l * 0.5, b2 = b1 + s * l * (0.2 + J.hash(seed, b, 4) * 0.4);
            const bw = Math.max(1, w - 2);
            this.seg(ctx, X, Y, a0, b0, a1, b1, bw); this.seg(ctx, X, Y, a1, b1, a2, b2, Math.max(1, bw - 1));
          }
        }
      }
      ctx.globalAlpha = 1;
      // the tip (a miss or a wall): an additive light pop, a small cross and a hot core
      const tip = (d) => {
        const fx = X + this.dx * d, fy = Y + this.dy * d, r = Math.max(1, 4 - (t >> 1));
        if (t < 6) A.drawGlow(ctx, fx, fy, 12, '#a8c8ff', 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fx - r, fy, r * 2 + 1, 1); ctx.fillRect(fx, fy - r, 1, r * 2 + 1);
        if (t < 4) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(fx - 1, fy - 1, 3, 3); }
      };
      this.hits.forEach((d, i) => this.strikeFlare(ctx, X + this.dx * d, Y + this.dy * d, t, seed + i * 31));
      if (!this.hits.length || this.hits[this.hits.length - 1] < this.len - 6) tip(this.len);
      if (t < 4) { A.drawGlow(ctx, X, Y, 9, '#fff27a', 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, Y - 1, 3, 3); }
    }
    // Where the bolt strikes a foe. Everything has a blue/indigo rim, so it reads on a pale sky as
    // well as in a cave. Frames 0-1 (held through the hit-stop): a white-hot impact star. Then eight
    // rays burst out and come away from the centre, three short arcs crackle off it (re-rolled with
    // the trunk) and a ring spreads; it flickers out with the bolt.
    strikeFlare(ctx, x, y, t, seed) {
      const [RIM, HOT] = FLARE_PASS, MID = '#8ab0ff';
      if (t < 6) A.drawGlow(ctx, x, y, 26 - t * 2, '#a8c8ff', 1);
      const disc = (r, c) => { ctx.fillStyle = c; for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8)); ctx.fillRect(x - w, y + dy, w * 2 + 1, 1); } };
      // rays from r0 to l: a rimmed white spine, the diagonals 0.62 as long (cardinals only: diag = false)
      const rays = (r0, l, diag) => {
        const ld = Math.round(l * 0.62), rd = Math.round(r0 * 0.62);
        for (const pass of FLARE_PASS) {
          ctx.fillStyle = pass;
          const o = pass === RIM ? 1 : 0, n = l - r0 + 1;
          if (n > 0) {
            ctx.fillRect(x + r0, y - o, n, 1 + o * 2); ctx.fillRect(x - l, y - o, n, 1 + o * 2);
            ctx.fillRect(x - o, y + r0, 1 + o * 2, n); ctx.fillRect(x - o, y - l, 1 + o * 2, n);
          }
          if (diag) for (let j = rd; j <= ld; j++) for (const [sx, sy] of DIAG4) {
            const px = x + j * sx, py = y + j * sy;
            if (o) { ctx.fillRect(px - 1, py, 3, 1); ctx.fillRect(px, py - 1, 1, 3); } else ctx.fillRect(px, py, 1, 1);
          }
        }
      };
      if (t < 2) { rays(8, 15, false); disc(9, RIM); disc(8, MID); disc(6, HOT); disc(2, '#fff6c0'); return; }
      if (t < 10) { const r = 7 + (t - 2) * 2; if (t < 7) { ctx.fillStyle = RIM; J.pxRing(ctx, x, y, r + 1); } ctx.fillStyle = t < 6 ? HOT : MID; J.pxRing(ctx, x, y, r); }
      // the burst: they shoot out and come away from the centre
      rays(Math.max(2, t - 1), [0, 0, 13, 15, 14, 12, 10, 8, 7, 6, 5, 4, 3][Math.min(12, t)], true);
      // crackle: three jagged little arcs off the strike
      if (t < 8) {
        for (let i = 0; i < 3; i++) {
          const a = J.hash(seed, i, 11) * 6.283, len = 10 + J.hash(seed, i, 13) * 7, ca = Math.cos(a), sa = Math.sin(a);
          let px = x + ca * 4, py = y + sa * 4;
          const segs = [];
          for (let k = 1; k <= 3; k++) {
            const u = 4 + (len - 4) * k / 3, j = k === 3 ? 0 : (J.hash(seed, i * 5 + k, 17) - 0.5) * 6;
            const qx = Math.round(x + ca * u - sa * j), qy = Math.round(y + sa * u + ca * j);
            segs.push([Math.round(px), Math.round(py), qx, qy]); px = qx; py = qy;
          }
          ctx.fillStyle = RIM;
          for (const [a0, b0, a1, b1] of segs) for (const [ox, oy] of CROSS4) pxLine(ctx, a0 + ox, b0 + oy, a1 + ox, b1 + oy);
          ctx.fillStyle = HOT;
          for (const [a0, b0, a1, b1] of segs) pxLine(ctx, a0, b0, a1, b1);
        }
      }
      if (t < 5) { disc(2, HOT); ctx.fillStyle = '#fff6c0'; ctx.fillRect(x - 1, y - 1, 3, 3); }
    }
  }
  POWERS.thunder = {
    action: true,
    press(p) {
      if (p.cd.thunder > 0) return;
      const L = p.level, room = L.room, up = J.input.held.up && !J.input.held.left && !J.input.held.right;
      p.setCool('thunder', BOLT_COOL); p.castT = 14;
      const dx = up ? 0 : p.facing, dy = up ? -1 : 0;
      const ox = p.cx + (up ? p.facing * 3 : p.facing * 10), oy = p.y + (up ? -4 : 9);
      let len = 0;
      while (len < BOLT_RANGE && !solidAt(room, ox + dx * (len + 4), oy + dy * (len + 4))) len += 4;
      let wall = len < BOLT_RANGE;
      if (J.locks) { const l2 = J.locks.boltEnd(L, ox, oy, dx, dy, len); if (l2 < len) { len = l2; wall = false; } } // conduits catch the bolt
      const hits = [], bolt = L.add(new ThunderBolt(L, ox, oy, dx, dy, len, hits));
      // foes along the bolt, nearest first: two at most, and the bolt ends at the second
      const box = boltBox(ox, oy, dx, dy, len), along = (e) => (dx ? (e.cx - ox) * dx : oy - e.cy), foes = [];
      for (const e of L.entities) if (e.enemy && !e.dead && !e.dying && !(e.flatT > 0) && J.overlap(box, e)) foes.push(e);
      foes.sort((a, b) => along(a) - along(b));
      for (const e of foes) {
        if (hits.length >= 2) break;
        if (hitEnemy(e, 'thunder', bolt, 1) === 'pass') continue;
        hits.push(J.clamp(along(e), 6, len));
        J.fx.hitSpark(L, e.cx, e.cy, '#a8c8ff', 1);
      }
      if (hits.length >= 2) { bolt.len = Math.min(len, hits[1] + 4); wall = false; }
      const end = bolt.len, endBox = boltBox(ox, oy, dx, dy, end + 4);
      // it sets off the block it ends on, melts ice in its path and powers (or bounces off) locks
      if (wall) { const tx = Math.floor((ox + dx * (end + 5)) / TS), ty = Math.floor((oy + dy * (end + 5)) / TS), t = room.tileAt(tx, ty); if (t === T.LUCKY || t === T.LUCKYITEM || t === T.COINBRICK) L.bumpTile(tx, ty, null); }
      for (const e of L.entities) if (e.kind === 'icecube' && !e.dead && J.overlap(endBox, e)) e.melt();
      const lock = J.locks ? J.locks.hit(L, endBox, 'thunder', bolt) : false;
      sfx('thunder');
      L.particles.burst(ox + dx * end, oy + dy * end, 8, { type: 'spark', color: ['#ffffff', '#fff27a', '#a8c8ff'], speed: 3, speedMin: 1.2, life: 14, len: 2, fade: true, drag: 0.9 });
      // juice on contact only: a whiff gets a 1 px kick
      if (hits.length || lock) { L.hitstop(hits.length ? 4 : 2); L.shake(hits.length > 1 ? 4 : 3, 8); } else J.fx.punch(L, -dx, -dy);
      if (!p.onGround) p.vx -= dx * 0.6;
    },
    front(p, ctx, x, y, lay, sc, flip) { if (p.castT > 0) { const [hx, hy] = hand(p, x, y, sc); A.draw(ctx, 'acc_rod', hx - p.facing * 2, hy + 3, { flip, scale: sc }); if (p.castT > 8) { ctx.fillStyle = '#ffffff'; ctx.fillRect(hx + p.facing * 4 - 1, hy - 5, 3, 3); } } },
  };

  // ======================= 2. BOOMERANG =======================
  // A long looping flight: out along the aim, curving up (relative to the throw) and back over its own
  // path, then home to Jamie's hand. It slices through every foe it passes, both ways, and its curve
  // reaches round a corner (corner switches, locks.js). It no longer grabs coins or items: that is the yo-yo's job.
  const BOOM_A = 92, BOOM_B = 22, BOOM_T = 50; // reach, half the loop's width, frames for the outward half
  class Boomerang extends E.Proj {
    constructor(level, p, aim) {
      super(level, p.cx + p.facing * 6, p.y + 9, 10, 10);
      this.kind = 'boomerang'; this.owner = p; this.back = false; this.hitSet = new Set(); this.spd = 2; this.alwaysAwake = true;
      const a = aim * Math.PI / 4; // aim -1 up, 0 level, 1 down
      this.ox = this.cx; this.oy = this.cy; this.ph = 0;
      this.fx = p.facing * Math.cos(a); this.fy = Math.sin(a);   // forward
      this.lx = p.facing * Math.sin(a); this.ly = -Math.cos(a);  // the side it curves to
    }
    turn(quiet) {
      if (this.back) return;
      this.back = true; this.hitSet.clear(); this.spd = Math.max(2.5, Math.hypot(this.vx, this.vy));
      if (!quiet) this.level.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 2, r1: 8, life: 8, color: '#ffffff' });
    }
    update() {
      this.t++;
      const L = this.level, p = this.owner;
      if (!alive(p) || this.t > 260) { this.dead = true; return; }
      if (!this.back) {
        this.ph = Math.min(Math.PI, this.ph + Math.PI / BOOM_T);
        const s = Math.sin(this.ph), c = 1 - Math.cos(this.ph);
        const nx = this.ox + this.fx * BOOM_A * s + this.lx * BOOM_B * c, ny = this.oy + this.fy * BOOM_A * s + this.ly * BOOM_B * c;
        this.vx = nx - this.cx; this.vy = ny - this.cy;
        const tx = Math.floor((nx + J.sign(this.vx) * 4) / TS), ty = Math.floor((ny + J.sign(this.vy) * 4) / TS), t = L.room.tileAt(tx, ty);
        if (SOLID.has(t)) {
          if (t === T.LUCKY || t === T.LUCKYITEM || t === T.COINBRICK) L.bumpTile(tx, ty, p);
          J.audio.play('bump'); L.particles.burst(this.cx, this.cy, 4, { color: ['#ffffff', '#f0b060'], speed: 1.5, life: 10, size: 1 });
          this.turn(); this.vx *= 0.3; this.vy *= 0.3;
        } else if (this.ph >= Math.PI) this.turn(true);
      } else {
        const dx = p.cx - this.cx, dy = p.y + p.h * 0.45 - this.cy, d = Math.hypot(dx, dy) || 1;
        this.spd = Math.min(7.2, this.spd + 0.35);
        this.vx = J.lerp(this.vx, dx / d * this.spd, 0.3); this.vy = J.lerp(this.vy, dy / d * this.spd, 0.3);
        if (d < 11) { this.dead = true; sfx('catch'); p.throwT = Math.max(p.throwT, 5); return; }
      }
      this.x += this.vx; this.y += this.vy;
      for (const e of L.entities) {
        if (e.dead || e === this || !e.enemy || e.dying || this.hitSet.has(e) || !J.overlap(this, e)) continue;
        this.hitSet.add(e);
        if (hitEnemy(e, 'boomerang', this, 1) !== 'pass') { L.hitstop(2); J.fx.hitSpark(L, this.cx, this.cy, '#ffe27a', 0.5); }
      }
      if (J.locks) J.locks.hit(L, this, 'boomerang', this);
      if (this.t % 2 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 10, color: this.t % 4 ? '#f0b060' : '#ffffff', size: 1, fade: true });
    }
    draw(ctx, cx, cy) {
      const f = Math.floor(this.t / 2) % 8, X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      ctx.save(); ctx.translate(X, Y); ctx.rotate((f >> 1) * Math.PI / 2);
      const n = f % 2 ? 'boom1' : 'boom0', d = A.defs[n];
      ctx.drawImage(A.get(n, '', false), -Math.floor(d.w / 2), -Math.floor(d.h / 2));
      ctx.restore();
    }
  }
  POWERS.boomerang = {
    action: true,
    cool: (p) => (p.level.entities.some((e) => e.kind === 'boomerang' && !e.dead) ? 1 : 0),
    press(p) {
      const L = p.level, inp = J.input;
      if (L.entities.some((e) => e.kind === 'boomerang' && !e.dead)) return;
      p.throwT = 14; L.add(new Boomerang(L, p, inp.held.up ? -1 : inp.held.down ? 1 : 0)); sfx('boomerang');
    },
    back(p, ctx, x, y, lay, sc, flip) { if (!p.level.entities.some((e) => e.kind === 'boomerang' && !e.dead)) A.draw(ctx, 'boom0', x - p.facing * 7 * sc, y - 8 * sc, { flip: !flip, scale: sc }); },
  };

  // ======================= 3. BOMB BAG =======================
  class Blast extends E.Ent {
    constructor(level, x, y, R) {
      super(level, x - R, y - R, R * 2, R * 2); this.R = R; this.alwaysAwake = true; this.light = R * 3; this.lightA = 1; this.layer = 'front';
      const L = level;
      let n = 0;
      for (const e of L.entities) {
        if (e.dead) continue;
        const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) - Math.max(e.w, e.h) / 2;
        if (d > R) continue;
        if (e.enemy && !e.dying) { if (hitEnemy(e, 'bomb', this, e.isBoss ? 1 : 2) !== 'pass') n++; }
        else if (e.kind === 'icecube') e.melt();
        else if (e.enemyShot) e.dead = true;
      }
      const tx0 = Math.floor(x / TS), ty0 = Math.floor(y / TS);
      for (let ty = ty0 - 2; ty <= ty0 + 2; ty++) for (let tx = tx0 - 2; tx <= tx0 + 2; tx++) if (Math.hypot(tx * TS + 8 - x, ty * TS + 8 - y) <= R + 2 && smash(L, tx, ty)) n++;
      if (J.locks && J.locks.hit(L, { x: x - R, y: y - R, w: R * 2, h: R * 2 }, 'bomb', this)) n++; // bomb walls (locks.js)
      // an explosion always shakes; the freeze-frame is only for a blast that caught something
      L.shake(n ? 6 : 4, n ? 16 : 10); if (n) L.hitstop(4); sfx('explode'); if (J.haptic) J.haptic(30);
      L.particles.burst(x, y, 18, { color: ['#ffffff', '#ffd060', '#ff7a1e', '#ff4a1a'], speed: 4.2, life: 26, size: 2, fade: true, drag: 0.9, glow: true });
      L.particles.burst(x, y, 10, { color: ['#5a5272', '#8a84a4', '#3a3350'], speed: 1.6, life: 44, size: 3, fade: true, shrink: true, g: -0.03, drag: 0.94 });
      L.particles.add({ type: 'ring', x, y, r0: 6, r1: R + 10, life: 14, color: '#ffffff' });
    }
    update() { this.t++; this.lightA = Math.max(0, 1 - this.t / 30); if (this.t > 30) this.dead = true; }
    // a cluster of shaded fire puffs: white flash -> yellow -> orange -> red rims -> grey smoke that drifts up
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy), t = this.t, R = this.R;
      if (t < 2) { ctx.fillStyle = 'rgba(255,240,200,' + (0.22 * J.flashK()) + ')'; ctx.fillRect(0, 0, J.view.w, J.view.h); }
      if (t < 3) { ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, X, Y, R * (0.35 + t * 0.2)); return; }
      const grow = J.ease.outQuad(Math.min(1, t / 8));
      for (let i = 0; i < BLAST_PUFFS.length; i++) {
        const [a, d, s] = BLAST_PUFFS[i], age = t - i * 0.6, smoke = age > 14;
        if (smoke && i % 2) continue; // half the puffs burn out, the rest turn to smoke
        const rise = Math.max(0, t - 12) * (0.7 + d * 0.6);
        const px = X + Math.round(Math.cos(a) * d * R * grow * (smoke ? 0.8 : 1)), py = Y + Math.round(Math.sin(a) * d * R * grow - rise);
        const r = s * R * (0.5 + grow * 0.5) * (smoke ? Math.max(0, 0.8 - (age - 14) / 18) : 1);
        if (r < 1) continue;
        const rim = smoke ? '#5a5272' : age < 6 ? '#ffb040' : age < 10 ? '#e8501a' : '#a02a1a';
        const body = smoke ? '#8a84a4' : age < 6 ? '#ffe27a' : age < 10 ? '#ff8a2a' : '#d0481a';
        const core = smoke ? '#c4c0d8' : age < 6 ? '#ffffff' : age < 10 ? '#ffd060' : '#ff8a2a';
        if (smoke) ctx.globalAlpha = Math.max(0.25, 0.85 - (age - 14) / 24);
        ctx.fillStyle = rim; J.pxDisc(ctx, px, py, r);
        ctx.fillStyle = body; J.pxDisc(ctx, px - 1, py - 1, r - 1.5);
        if (r > 4) { ctx.fillStyle = core; J.pxDisc(ctx, px - Math.round(r * 0.3), py - Math.round(r * 0.3), r * 0.45); }
        ctx.globalAlpha = 1;
      }
    }
  }
  // puff layout: [angle, distance (x R), radius (x R)]
  const BLAST_PUFFS = [[0, 0, 0.5], [-0.4, 0.55, 0.34], [1.2, 0.5, 0.3], [2.3, 0.58, 0.33], [3.3, 0.5, 0.3], [4.3, 0.6, 0.32], [5.3, 0.5, 0.3], [-1.57, 0.78, 0.26]];
  J.Blast = Blast; // new J.Blast(level, x, y, radius): area blast (hits foes, breaks bricks / cracked walls)
  class Bomb extends E.Proj {
    constructor(level, p, vx, vy) { super(level, p.cx + p.facing * 4, p.y + 8, 10, 10); this.kind = 'bomb'; this.owner = p; this.vx = vx; this.vy = vy; this.fuse = 100; this.alwaysAwake = true; this.light = 22; }
    update() {
      this.t++; this.fuse--;
      const L = this.level;
      this.vy = Math.min(this.vy + 0.3, 6);
      const pvx = this.vx, pvy = this.vy;
      J.phys.moveX(this, L.room, L); if (this.hitWall) { this.vx = -pvx * 0.15; J.audio.play('bump'); } // thuds and drops at the wall (bomb walls want it close)
      J.phys.moveY(this, L.room, L);
      if (this.onGround) { if (pvy > 1.6) { this.vy = -pvy * 0.48; J.audio.play('bump'); } this.vx *= 0.86; }
      else if (this.hitCeil) this.vy = 1;
      const t = L.room.tileAt(Math.floor(this.cx / TS), Math.floor(this.cy / TS));
      if (this.y > L.room.pxH + 16) { this.dead = true; return; }
      let boom = this.fuse <= 0 || t === T.LIQUID;
      if (this.t > 5) for (const e of L.entities) if (e.enemy && !e.dead && !e.dying && J.overlap(this, e)) { boom = true; break; }
      if (boom) { this.dead = true; L.add(new Blast(L, this.cx, this.cy, 36)); return; }
      if (this.t % 3 === 0) L.particles.add({ x: this.cx + 2, y: this.y - 2, vx: J.rr(-0.4, 0.4), vy: -0.6, life: 10, color: J.pick(['#ffe24a', '#ffffff', '#ff8a2a']), size: 1, glow: true });
    }
    draw(ctx, cx, cy) { const rate = this.fuse < 30 ? 4 : this.fuse < 60 ? 8 : 16; this.spr(ctx, this.fuse % rate < rate / 2 && this.fuse < 80 ? 'bomb1' : 'bomb0', cx, cy, { oy: 1 }); }
  }
  POWERS.bomb = {
    action: true,
    cool: (p) => (p.cd.bomb > 0 ? p.cd.bomb / p.cdMax.bomb : 0),
    press(p) {
      const L = p.level, inp = J.input;
      if (p.cd.bomb > 0 || L.entities.filter((e) => e.kind === 'bomb' && !e.dead).length >= 2) return;
      p.setCool('bomb', 26); p.throwT = 12; sfx('lob');
      if (inp.held.down) L.add(new Bomb(L, p, 0, 0)); // set it down at Jamie's feet
      else if (inp.held.up) L.add(new Bomb(L, p, p.facing * 1.3 + p.vx * 0.4, -6.2));
      else L.add(new Bomb(L, p, p.facing * 2.5 + p.vx * 0.5, -4.1));
    },
  };

  // ======================= 4. GRAPPLE HOOK =======================
  // The hook flies up and forward (UP = straight up) and latches on any solid edge. A hook ring
  // (locks.js) in reach is aimed for automatically: it is the one anchor in open air, and from it Jamie
  // SWINGS like a pendulum (left / right pump, JUMP lets go with the swing's speed).
  const SWING_LEN = 40, SWING_G = 0.32;
  const grappleMode = (p, up, ring) => {
    let dx = up ? 0 : p.facing * 0.7071, dy = up ? -1 : -0.7071;
    if (ring) { const ax = ring.rx - (p.cx + p.facing * 4), ay = ring.ry - (p.y + 4), d = Math.hypot(ax, ay) || 1; dx = ax / d; dy = ay / d; }
    return {
      name: 'grapple', st: 'fly', t: 0, len: 0, hx: p.cx + p.facing * 4, hy: p.y + 4, dx, dy, spd: 2, stuck: 0, ent: null, ring, a: 0, w: 0, rl: 0,
      update(pl) {
        const L = pl.level, room = L.room, m = this;
        m.t++;
        if (m.st === 'fly') {
          // Jamie keeps drifting while the hook flies
          pl.vx *= 0.92; pl.vy = Math.min(pl.vy + (pl.onGround ? K.G_DOWN : 0.22), 5);
          J.phys.moveX(pl, room, L); J.phys.moveY(pl, room, L);
          const ox = pl.cx + pl.facing * 4, oy = pl.y + 4;
          for (let i = 0; i < 6 && m.st === 'fly'; i++) {
            m.len += 2;
            m.hx = ox + m.dx * m.len; m.hy = oy + m.dy * m.len;
            if (m.ring && !m.ring.dead && Math.hypot(m.hx - m.ring.rx, m.hy - m.ring.ry) < 7) { // caught the ring: swing from it
              const r = m.ring, ax = pl.cx - r.rx, ay = pl.y + 4 - r.ry;
              m.st = 'swing'; m.t = 0; m.hx = r.rx; m.hy = r.ry; m.rl = Math.max(SWING_LEN, Math.hypot(ax, ay)); m.a = Math.atan2(ax, ay);
              m.w = (pl.vx * Math.cos(m.a) - pl.vy * Math.sin(m.a)) / m.rl + pl.facing * 0.02;
              r.latch(); sfx('latch');
              break;
            }
            const tx = Math.floor(m.hx / TS), ty = Math.floor(m.hy / TS), t = room.tileAt(tx, ty);
            let hit = SOLID.has(t) || t === T.ONEWAY;
            if (!hit) for (const s of L.solids) if (!s.dead && (s.solid || s.platform) && m.hx >= s.x && m.hx <= s.x + s.w && m.hy >= s.y && m.hy <= s.y + s.h) { hit = true; m.ent = s; m.ex = m.hx - s.x; m.ey = m.hy - s.y; break; }
            if (hit) {
              m.st = 'reel'; m.t = 0; sfx('latch');
              L.particles.burst(m.hx, m.hy, 6, { color: ['#ffffff', '#e8e8f8', '#ffe27a'], speed: 1.8, life: 12, size: 1 });
              if (t === T.LUCKY || t === T.LUCKYITEM) L.bumpTile(tx, ty, pl);
            } else if (m.len >= 124 || m.hy < -8) { m.st = 'miss'; m.t = 0; }
          }
        } else if (m.st === 'miss') {
          m.len -= 12; const ox = pl.cx + pl.facing * 4, oy = pl.y + 4; m.hx = ox + m.dx * m.len; m.hy = oy + m.dy * m.len;
          pl.vy = Math.min(pl.vy + K.G_DOWN, K.MAX_FALL); J.phys.moveX(pl, room, L); J.phys.moveY(pl, room, L);
          if (m.len <= 4) return false;
        } else if (m.st === 'swing') {
          const r = m.ring, inp = J.input;
          if (!r || r.dead) return false;
          if (inp.pressed.jump) { // let go, flying off along the swing
            const v = m.w * m.rl;
            pl.vx = J.clamp(Math.cos(m.a) * v * 1.1, -5, 5); pl.vy = Math.min(-Math.sin(m.a) * v * 1.05 - 2.2, -2.4);
            pl.jumpHeld = true; J.audio.play('jump'); pl.sqx = 0.8; pl.sqy = 1.2; return false;
          }
          if (inp.pressed.down || pl.slotPressed(pl.slotOf('grapple')) || m.t > 600) return false;
          // pendulum: gravity pulls the angle home, left / right pump it, the rope reels in to SWING_LEN
          m.rl = J.approach(m.rl, SWING_LEN, 2.4);
          const pump = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
          m.w += -SWING_G / m.rl * Math.sin(m.a) + pump * 0.0016 * Math.cos(m.a);
          m.w *= 0.996;
          m.a += m.w;
          if (Math.abs(m.a) > 1.45) { m.a = J.sign(m.a) * 1.45; m.w *= -0.2; }
          const tx = r.rx + Math.sin(m.a) * m.rl - pl.w / 2, ty = r.ry + Math.cos(m.a) * m.rl - 4;
          pl.vx = tx - pl.x; pl.vy = ty - pl.y;
          J.phys.moveX(pl, room, L); if (pl.hitWall) m.w *= -0.3;
          pl.vy = ty - pl.y; J.phys.moveY(pl, room, L); if (pl.hitCeil) m.w *= -0.3;
          if (Math.abs(pl.x - tx) > 2 || Math.abs(pl.y - ty) > 2) { const ax = pl.cx - r.rx, ay = pl.y + 4 - r.ry; m.a = Math.atan2(ax, ay); m.rl = Math.max(16, Math.hypot(ax, ay)); }
          if (Math.abs(m.w) > 0.004) pl.facing = m.w * Math.cos(m.a) > 0 ? 1 : -1;
          pl.vx = Math.cos(m.a) * m.w * m.rl; pl.vy = -Math.sin(m.a) * m.w * m.rl;
          if (L.t % 4 === 0 && Math.abs(m.w) > 0.03) L.particles.add({ x: pl.cx, y: pl.y + pl.h, life: 10, color: '#ffffff', size: 1, fade: true });
          if (pl.onGround && m.t > 12) return false;
        } else {
          if (m.ent) { if (m.ent.dead) return false; m.hx = m.ent.x + m.ex; m.hy = m.ent.y + m.ey; }
          const ax = pl.cx, ay = pl.y + 4, dx2 = m.hx - ax, dy2 = m.hy - ay, d = Math.hypot(dx2, dy2) || 1;
          if (J.input.pressed.jump) { // let go, keeping the swing's momentum
            if (m.st === 'hang') { pl.vy = -5.2; pl.vx = pl.facing * 1.2; } else { pl.vy = Math.min(pl.vy * 0.85, -3.4); pl.vx *= 0.85; }
            pl.jumpHeld = true; J.audio.play('jump'); pl.sqx = 0.8; pl.sqy = 1.2; return false;
          }
          if (m.st === 'reel') {
            m.spd = Math.min(7.2, m.spd + 0.8);
            pl.vx = dx2 / d * m.spd; pl.vy = dy2 / d * m.spd;
            const bx = pl.x, by = pl.y;
            J.phys.moveX(pl, room, L); const wall = pl.hitWall;
            pl.vy = dy2 / d * m.spd; J.phys.moveY(pl, room, L);
            if (Math.hypot(pl.x - bx, pl.y - by) < 0.8) m.stuck++; else m.stuck = 0;
            if (d < 13 || m.stuck > 3 || m.t > 70) {
              // arrive: fling on past the hook when there is room, otherwise hang from it
              if (!pl.hitCeil && !wall && m.stuck <= 3 && dy2 < -4) { pl.vx = dx2 / d * m.spd * 0.8; pl.vy = Math.min(dy2 / d * m.spd * 0.85, -3.2); pl.jumpHeld = false; return false; }
              m.st = 'hang'; m.t = 0; pl.vx = 0; pl.vy = 0;
            }
            if (L.t % 3 === 0) L.particles.add({ x: pl.cx, y: pl.y + pl.h, life: 10, color: '#ffffff', size: 1, fade: true });
          } else { // hang
            pl.vx = 0; pl.vy = 0;
            if (m.ent) { pl.x += m.ent.dx || 0; pl.y += m.ent.dy || 0; }
            if (J.input.pressed.down || m.t > 150 || pl.slotPressed(pl.slotOf('grapple'))) return false;
          }
        }
        pl.postMove();
        if (pl.onGround && m.st !== 'fly' && m.st !== 'swing') return m.st === 'reel' && m.t < 4;
        return true;
      },
      pose(pl) {
        if (this.st === 'fly' || this.st === 'miss') return poseOr('cast', 'throw');
        if (this.st === 'swing') return Math.abs(this.a) < 0.35 ? poseOr('hang', 'jump') : poseOr(this.a * pl.facing < 0 ? 'swing1' : 'swing2', 'jump');
        return poseOr('hang', 'jump');
      },
      end(pl) { pl.setCool('grapple', 14); },
    };
  };
  POWERS.grapple = {
    action: true,
    cool: (p) => ((p.grapN || 0) >= 2 ? 1 : p.cd.grapple > 0 ? p.cd.grapple / p.cdMax.grapple : 0),
    ground(p) { p.grapN = 0; },
    press(p) {
      if (p.cd.grapple > 0 || (p.grapN || 0) >= 2 || p.mode) return;
      p.grapN = (p.grapN || 0) + 1;
      p.setMode(grappleMode(p, J.input.held.up, J.locks ? J.locks.ringFor(p.level, p, 124) : null));
      sfx('hook');
    },
    front(p, ctx, x, y, lay, sc) {
      const m = p.mode; if (!m || m.name !== 'grapple') return;
      const L = p.level, hx = Math.round(m.hx - L.cam.ix), hy = Math.round(m.hy - L.cam.iy), ax = x + p.facing * 4, ay = y - (p.h - 4);
      ctx.fillStyle = '#2a1631'; pxLine(ctx, ax, ay + 1, hx, hy + 1);
      ctx.fillStyle = '#e8c08a'; pxLine(ctx, ax, ay, hx, hy);
      ctx.fillStyle = '#9a6a44'; pxLine(ctx, ax, ay, hx, hy, 4);
      const ang = m.st === 'swing' ? Math.atan2(hy - ay, hx - ax) : Math.atan2(m.dy, m.dx);
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.round(ang / (Math.PI / 4)) * Math.PI / 4);
      const d = A.defs.hook; ctx.drawImage(A.get('hook', '', false), -d.ax, -d.ay); ctx.restore();
      void sc;
    },
  };

  // ======================= 5. DRILL MITTS =======================
  const bore = (L, tx, ty, dir) => !!(J.locks && J.locks.bore(L, tx, ty, dir)); // hard rock (bigrock): only the drill
  const drillSparks = (L, x, y, dir) => L.particles.burst(x, y, 3, { color: ['#ffffff', '#ffe27a', '#ffc060'], speed: 2.6, angle: dir > 0 ? Math.PI : 0, spread: 1.4, life: 10, size: 1, glow: true });
  const drillMode = (p, air) => ({
    name: 'drill', t: air ? 13 : 20, dir: p.facing, seen: new Set(), air,
    update(pl) {
      const L = pl.level, room = L.room, m = this;
      if (m.t-- <= 0) return false;
      pl.armorT = 3; pl.facing = m.dir;
      pl.vx = m.dir * 4.9; pl.vy = m.air ? 0 : Math.min(pl.vy + K.G_DOWN, K.MAX_FALL);
      J.phys.moveX(pl, room, L);
      if (pl.hitWall) {
        // the face ahead: lock props answer first (hard rock is bored tile by tile below, others say nope)
        if (J.locks) J.locks.hit(L, { x: m.dir > 0 ? pl.x + pl.w : pl.x - 4, y: pl.y + 2, w: 4, h: pl.h - 4 }, 'drill', pl);
        // chew through every breakable tile of the wall face (and hard rock); anything else stops the drill
        const tx = Math.floor((m.dir > 0 ? pl.x + pl.w + 1 : pl.x - 1) / TS); let open = true, any = false;
        for (let ty = Math.floor(pl.y / TS); ty <= Math.floor((pl.y + pl.h - 0.01) / TS); ty++) { if (!SOLID.has(room.tileAt(tx, ty))) continue; if (bore(L, tx, ty, m.dir) || smash(L, tx, ty)) any = true; else open = false; }
        if (any) { L.hitstop(2); m.t = Math.max(m.t, 6); }
        if (!open) { pl.vx = -m.dir * 1.6; J.audio.play('bump'); drillSparks(L, pl.cx + m.dir * 8, pl.y + 10, m.dir); L.shake(2, 6); return false; }
      }
      J.phys.moveY(pl, room, L);
      if (strike(L, { x: pl.cx + (m.dir > 0 ? 0 : -18), y: pl.y - 1, w: 18, h: pl.h + 2 }, 'drill', pl, 2, m.seen)) { L.hitstop(3); L.shake(2, 6); }
      if (L.t % 2 === 0) drillSparks(L, pl.cx + m.dir * 12, pl.y + 11, m.dir);
      if (L.t % 5 === 0) sfx('drill');
      pl.animDist += 4; pl.postMove();
      return pl.state === 'normal';
    },
    pose() { return 'dash'; },
    end(pl) { pl.vx = J.clamp(pl.vx, -K.RUN, K.RUN); pl.setCool('drill', 12); },
  });
  const diveMode = () => ({
    name: 'dive', t: 0, seen: new Set(),
    update(pl) {
      const L = pl.level, room = L.room, m = this;
      m.t++;
      pl.armorT = 3; pl.vx = 0;
      if (m.t < 7) { pl.vy = -0.6; return true; } // wind-up hang
      pl.vy = 8.2; const pv = pl.vy;
      J.phys.moveY(pl, room, L);
      strike(L, { x: pl.x - 3, y: pl.y + pl.h - 6, w: pl.w + 6, h: 14 }, 'drill', pl, 2, m.seen);
      if (L.t % 2 === 0) L.particles.add({ x: pl.cx + J.rr(-5, 5), y: pl.y, vy: -1.5, life: 10, color: J.pick(['#ffffff', '#ffc060']), size: 1, fade: true });
      if (L.t % 5 === 0) sfx('drill');
      pl.postMove();
      if (pl.state !== 'normal') return false;
      if (pl.inLiquid && pl.liquidSafe) return false;
      if (pl.onGround) {
        let any = false, open = true;
        if (pl.ground) open = false;
        else { const ty = Math.floor((pl.bottom + 2) / TS); for (let tx = Math.floor(pl.x / TS); tx <= Math.floor((pl.x + pl.w - 0.01) / TS); tx++) { const t = room.tileAt(tx, ty); if (!SOLID.has(t) && t !== T.ONEWAY) continue; if (bore(L, tx, ty, 0) || smash(L, tx, ty)) any = true; else open = false; } }
        if (any && open) { pl.onGround = false; L.hitstop(2); return true; }
        // touchdown (a lock prop underneath answers: nope unless it is hard rock)
        if (J.locks) J.locks.hit(L, { x: pl.x, y: pl.bottom - 1, w: pl.w, h: 4 }, 'drill', pl);
        pl.sqx = 1.35; pl.sqy = 0.65; J.audio.play('pound'); L.shake(4, 10); L.hitstop(2);
        L.dust(pl.cx - 6, pl.bottom, 5, -1); L.dust(pl.cx + 6, pl.bottom, 5, 1);
        strike(L, { x: pl.cx - 22, y: pl.bottom - 12, w: 44, h: 16 }, 'drill', pl, 1, m.seen);
        void pv; return false;
      }
      return true;
    },
    pose() { return 'pound'; },
    end(pl) { pl.setCool('drill', 14); },
  });
  POWERS.drill = {
    action: true,
    cool: (p) => (p.drillAir && !p.onGround ? 1 : p.cd.drill > 0 ? p.cd.drill / p.cdMax.drill : 0),
    ground(p) { p.drillAir = false; },
    press(p) {
      if (p.cd.drill > 0 || p.mode || p.swimming) return;
      if (!p.onGround && J.input.held.down) { p.setMode(diveMode()); J.audio.play('jump2'); return; }
      if (!p.onGround) { if (p.drillAir) return; p.drillAir = true; }
      p.setMode(drillMode(p, !p.onGround)); sfx('drill'); J.fx.punch(p.level, -p.facing, 0); // contact brings the shake
      p.level.dust(p.cx - p.facing * 6, p.bottom, 4, -p.facing);
    },
    front(p, ctx, x, y, lay, sc, flip) {
      const m = p.mode, f = Math.floor(p.level.t / 2) % 2 ? 'acc_drill0' : 'acc_drill1';
      if (m && m.name === 'drill') A.draw(ctx, f, x + p.facing * 6 * sc, y - 7 * sc, { flip, scale: sc });
      else if (m && m.name === 'dive') { ctx.save(); ctx.translate(x, y - 2); ctx.rotate(Math.PI / 2); const d = A.defs[f]; ctx.drawImage(A.get(f, '', false), -d.ax, -d.ay); ctx.restore(); }
    },
  };

  // ======================= 6. CLOUD SHOES =======================
  class CloudPlat extends E.Ent {
    // the cloud is a slow FERRY: it drifts the way Jamie faced, carrying her across gaps
    // (the rocket goes up; the cloud goes sideways), and parks against walls
    constructor(level, x, y, dir) { super(level, x - 14, y, 28, 8); this.kind = 'cloudplat'; this.platform = true; this.alwaysAwake = true; this.life = 190; this.dx = 0; this.dy = 0; this.dir = dir || 1; }
    update() {
      this.t++;
      const p = this.p, room = this.level.room;
      this.stood = p.onGround && p.ground === this;
      // drift (eases in), stopping short of any wall at cloud or rider height
      const fx = this.dir > 0 ? this.x + this.w + 2 : this.x - 2;
      const blocked = solidAt(room, fx, this.y + 4) || (this.stood && (solidAt(room, fx, p.y + 2) || solidAt(room, fx, p.y + p.h - 4)));
      this.dx = blocked ? 0 : J.approach(this.dx, this.t > 8 ? 0.6 * this.dir : 0, 0.04);
      this.x += this.dx;
      if (this.dx && this.level.t % 6 === 0) this.level.particles.add({ x: this.dir > 0 ? this.x + 2 : this.x + this.w - 2, y: this.y + J.rr(1, 6), vx: -this.dir * 0.4, life: 16, color: '#ffffff', size: 2, fade: true, shrink: true });
      if (this.t > this.life) { this.dead = true; this.level.particles.burst(this.cx, this.cy, 10, { color: ['#ffffff', '#d6e6ff'], speed: 1.4, life: 22, size: 3, fade: true, shrink: true }); sfx('puff'); }
    }
    draw(ctx, cx, cy) {
      const left = this.life - this.t;
      if (left < 50 && this.t % (left < 20 ? 4 : 8) < 2) return;
      const grow = Math.min(1, this.t / 6);
      A.draw(ctx, 'cloudplat', Math.round(this.cx - cx), Math.round(this.y - cy) - 2 + (this.stood ? 1 : 0), { sx: 0.4 + grow * 0.6, sy: 1, alpha: left < 50 ? 0.75 : 1 });
    }
  }
  POWERS.cloud = {
    action: true,
    cool: (p) => (p.cloudUsed ? 1 : 0),
    ground(p) { if (p.swimming || p.climbing || (p.onGround && !(p.ground && p.ground.kind === 'cloudplat'))) p.cloudUsed = false; },
    press(p) {
      const L = p.level;
      if (p.onGround || p.swimming || p.cloudUsed) return;
      p.cloudUsed = true;
      for (const e of L.entities) if (e.kind === 'cloudplat' && !e.dead) e.t = Math.max(e.t, e.life - 12);
      L.add(new CloudPlat(L, p.cx, p.bottom + 2, p.facing));
      p.vy = 1.2; p.vx *= 0.6; p.jumpHeld = false;
      sfx('puff');
      L.particles.burst(p.cx, p.bottom + 4, 12, { color: ['#ffffff', '#d6e6ff', '#9cc8f4'], speed: 2, angle: 0, spread: Math.PI * 2, life: 20, size: 2, fade: true, drag: 0.88 });
    },
    front(p, ctx, x, y) { if (!p.onGround && !p.cloudUsed && p.level.t % 12 < 6) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 6, y, 2, 1); ctx.fillRect(x + 4, y, 2, 1); } },
  };

  // ======================= 7. SHADOW CLOAK =======================
  POWERS.cloak = {
    action: true,
    press(p) {
      const L = p.level;
      if (p.cd.cloak > 0) { sfx('fizzle'); return; }
      p.ghostT = 90; p.setCool('cloak', 90 + 240); sfx('cloak'); // no freeze on use: juice only on contact
      L.particles.burst(p.cx, p.y + p.h / 2, 16, { color: ['#241446', '#5a3a9a', '#9a7ae0'], speed: 2.4, life: 24, size: 2, fade: true, drag: 0.9 });
      L.particles.add({ type: 'ring', x: p.cx, y: p.y + p.h / 2, r0: 16, r1: 3, life: 10, color: '#9a7ae0' });
    },
    tick(p) {
      const L = p.level;
      if (p.ghostT > 0 && L.t % 3 === 0) L.particles.add({ x: p.cx + J.rr(-6, 6), y: p.y + J.rr(0, p.h), vy: -0.4, life: 18, color: J.pick(['#241446', '#5a3a9a', '#9a7ae0']), size: J.pick([1, 2]), fade: true });
      if (p.ghostT === 1) { sfx('uncloak'); L.particles.add({ type: 'ring', x: p.cx, y: p.y + p.h / 2, r0: 3, r1: 16, life: 10, color: '#b88af0' }); p.iframes = Math.max(p.iframes, 12); }
      if (p.cd.cloak === 1) { L.particles.burst(p.cx, p.y + 4, 5, { color: ['#b88af0', '#ffffff'], speed: 1.2, life: 14, size: 1, fade: true }); J.audio.play('tick'); }
    },
    off(p) { p.ghostT = 0; },
    back(p, ctx, x, y, lay, sc, flip) { if (!(p.ghostT > 0) && !p.stoneOn) A.draw(ctx, 'acc_cape', x - p.facing * (1 + Math.min(3, Math.abs(p.vx))) * sc, y + (lay.neckY + 2) * sc, { flip, scale: sc }); },
  };

  // ======================= 8. BUBBLE WAND =======================
  function drawBubble(ctx, X, Y, r, wob) {
    const rx = r + wob, ry = r - wob;
    ctx.globalAlpha = 0.2; ctx.fillStyle = '#c8f0ff'; J.pxDisc(ctx, X, Y, r - 1); ctx.globalAlpha = 1;
    // squashed ring: plot an ellipse outline, dark outside, bright inside
    const n = Math.max(24, Math.round(r * 5));
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? '#8ee0ff' : '#2a4a7a';
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = pass ? 1 : 0; ctx.fillRect(Math.round(X + Math.cos(a) * (rx - k)), Math.round(Y + Math.sin(a) * (ry - k)), 1, 1); }
    }
    ctx.fillStyle = '#ffffff';
    const h = Math.max(2, Math.round(r * 0.3));
    ctx.fillRect(X - Math.round(r * 0.55), Y - Math.round(r * 0.6), h, 1); ctx.fillRect(X - Math.round(r * 0.68), Y - Math.round(r * 0.5), 1, h);
    ctx.fillStyle = '#c8f0ff'; ctx.fillRect(X + Math.round(r * 0.4), Y + Math.round(r * 0.5), 2, 1);
  }
  class Bubble extends E.Proj {
    constructor(level, p) { super(level, p.cx + p.facing * 10, p.y + 9, 12, 12); this.kind = 'bubble'; this.owner = p; this.dir = p.facing; this.vx = p.facing * 2.6 + p.vx * 0.3; this.vy = -0.2; this.life = 300; this.r = 2; this.R = 7; this.trap = null; this.alwaysAwake = true; }
    update() {
      this.t++;
      const L = this.level, p = this.p, room = L.room;
      this.r = Math.min(this.R, this.r + 0.8);
      if (this.trap) { this.vx *= 0.9; this.vy = J.approach(this.vy, -0.75, 0.05); this.vx += Math.sin(this.t * 0.07) * 0.02; }
      else { this.vx = J.approach(this.vx, this.dir * 0.4, 0.07); this.vy = J.approach(this.vy, -0.12 + Math.sin(this.t * 0.09) * 0.25, 0.03); }
      // drift, bumping softly off walls and ceilings
      if (solidAt(room, this.cx + this.vx + J.sign(this.vx) * this.r, this.cy)) { this.vx = -this.vx * 0.5; this.dir = -this.dir; } else this.x += this.vx;
      if (solidAt(room, this.cx, this.cy + this.vy + J.sign(this.vy) * this.r)) { this.vy = 0; if (this.trap) this.life = Math.min(this.life, this.t + 40); } else this.y += this.vy;
      if (this.t > this.life || this.y < -40) { this.pop(); return; }
      if (!this.trap) for (const e of L.entities) {
        if (e.dead || !J.overlap(this, e)) continue;
        if (e.enemyShot) { e.dead = true; this.pop(); return; } // a bubble soaks up one shot
        if (!e.enemy || e.dying || e.flatT > 0) continue;
        if (e.isBoss || e.bubbleproof || Math.max(e.w, e.h) > 40) { hitEnemy(e, 'bubble', this, 1); this.pop(); return; }
        // trap it: the foe leaves the room's entity list and rides inside the bubble
        this.trap = e; e.dead = true; e.bubbled = true;
        this.fname = e.frameName ? e.frameName() : null; this.fflip = e.dir < 0;
        this.R = Math.max(10, Math.ceil(Math.max(e.w, e.h) * 0.6) + 5);
        const c = [this.cx, this.cy]; this.w = this.h = Math.round(this.R * 1.7); this.x = c[0] - this.w / 2; this.y = c[1] - this.h / 2;
        this.life = this.t + 210; sfx('trap'); L.hitstop(2);
        L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 3, r1: this.R + 5, life: 10, color: '#c8f0ff' });
        break;
      }
      // Jamie bounces off the top
      if (alive(p) && p.vy > 0 && this.t > 4 && p.prevBottom <= this.cy - this.r * 0.2 + p.vy && p.x + p.w > this.cx - this.r - 2 && p.x < this.cx + this.r + 2 && p.bottom >= this.cy - this.r - 1 && p.bottom <= this.cy + this.r * 0.5 + p.vy) {
        const held = J.input.held.jump;
        p.vy = held ? -6.6 : -4.6; p.jumpHeld = held; p.onGround = false; p.airJumps = 0; p.canDash = true; p.sqx = 0.8; p.sqy = 1.2;
        this.pop(); return;
      }
    }
    pop() {
      if (this.dead) return;
      this.dead = true;
      const L = this.level;
      sfx('bubblepop');
      L.particles.burst(this.cx, this.cy, 10, { color: ['#ffffff', '#8ee0ff', '#c8f0ff'], speed: 2.4, life: 16, size: 1, fade: true });
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: this.r, r1: this.r + 7, life: 8, color: '#ffffff' });
      const e = this.trap;
      if (e) {
        e.dead = false; e.bubbled = false; e.x = this.cx - e.w / 2; e.y = this.cy - e.h / 2; e.awake = true;
        L.add(e);
        hitEnemy(e, 'bubble', this, 3);
        if (!e.dying && !e.dead && !(e.flatT > 0) && e.kill) e.kill('bubble');
      }
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy), left = this.life - this.t;
      const wob = Math.round(Math.sin(this.t * 0.25) * (this.trap ? 1.2 : 0.8));
      if (this.trap && this.fname) {
        const d = A.defs[this.fname], sh = left < 60 ? (this.t % 4 < 2 ? 1 : -1) : Math.round(Math.sin(this.t * 0.3));
        if (d) A.draw(ctx, this.fname, X + sh, Y + Math.round(d.h / 2) - (d.h - d.ay), { flip: this.fflip, alpha: 0.9 });
      }
      if (left < 40 && this.t % 6 < 2) return;
      drawBubble(ctx, X, Y, Math.round(this.r), wob);
    }
  }
  POWERS.bubble = {
    action: true,
    cool: (p) => (p.cd.bubble > 0 ? p.cd.bubble / p.cdMax.bubble : 0),
    press(p) {
      const L = p.level;
      if (p.cd.bubble > 0) return;
      const mine = L.entities.filter((e) => e.kind === 'bubble' && !e.dead);
      if (mine.length >= 3) mine[0].pop();
      p.setCool('bubble', 28); p.castT = 14;
      L.add(new Bubble(L, p)); sfx('bubble');
    },
    front(p, ctx, x, y, lay, sc, flip) { if (p.castT > 0) { const [hx, hy] = hand(p, x, y, sc); A.draw(ctx, 'acc_wand', hx - p.facing * 2, hy + 3, { flip, scale: sc }); } },
  };

  // ======================= 9. STONE SKIN =======================
  // the statue is a short trick, not a shield: it holds at most STONE_MAX frames (it starts to
  // crack near the end), then the power rests for STONE_COOL frames whatever ended it
  const STONE_MAX = 70, STONE_COOL = 90;
  const stoneMode = () => ({
    name: 'stone', t: 0,
    update(pl) {
      const L = pl.level, room = L.room, m = this;
      m.t++;
      if (!pl.kindHeld('stone') && m.t > 10) return false;
      if (m.t > STONE_MAX) return false;
      if (m.t > STONE_MAX - 18 && m.t % 6 === 0) { // cracking: grit falls, a tick warns
        L.particles.add({ type: 'debris', x: pl.cx + J.rr(-5, 5), y: pl.y + J.rr(2, pl.h - 4), vx: J.rr(-0.6, 0.6), vy: J.rr(-1, 0), g: 0.25, life: 18, color: '#a6a2b6', color2: '#54506a' });
        J.audio.play('tick');
      }
      pl.stoneOn = true;
      if (pl.vy < 0 && m.t > 1) pl.vy = 2; // nothing bounces a statue
      pl.vx = J.approach(pl.vx, 0, 0.5);
      const wasGround = pl.onGround;
      pl.vy = Math.min(pl.vy + (pl.swimming ? 0.3 : 0.95), pl.swimming ? 4 : 9.5);
      const pv = pl.vy;
      J.phys.moveX(pl, room, L); J.phys.moveY(pl, room, L);
      // crush whatever is under the statue
      if (pv > 1.5 && strike(L, { x: pl.x - 2, y: pl.bottom - 6, w: pl.w + 4, h: 10 + pv }, 'stone', pl, 3)) { L.hitstop(3); L.shake(3, 8); }
      if (pl.onGround && !wasGround && pv > 3) {
        let any = false, open = true;
        if (pl.ground) open = false;
        else { const ty = Math.floor((pl.bottom + 2) / TS); for (let tx = Math.floor(pl.x / TS); tx <= Math.floor((pl.x + pl.w - 0.01) / TS); tx++) { const t = room.tileAt(tx, ty); if (!SOLID.has(t)) continue; if (pv > 5 && smash(L, tx, ty)) any = true; else open = false; } }
        // a weighted lock (pressure plate) under the statue answers; other locks say nope
        if (J.locks) J.locks.hit(L, { x: pl.x - 2, y: pl.bottom - 2, w: pl.w + 4, h: 6 }, 'stone', pl);
        sfx('stone'); L.shake(pv > 6 ? 5 : 3, 12); if (J.haptic) J.haptic(20);
        L.dust(pl.cx - 6, pl.bottom, 5, -1); L.dust(pl.cx + 6, pl.bottom, 5, 1);
        if (any && open) { pl.onGround = false; pl.vy = pv * 0.7; }
        else { pl.sqx = 1.2; pl.sqy = 0.8; for (const e of L.entities) if (e.enemy && e.onGround && !e.isBoss && Math.abs(e.cx - pl.cx) < 56 && Math.abs(e.y + e.h - pl.bottom) < 12 && e.stun) e.stun(50); }
      }
      if (pl.onGround && pl.ground && pl.ground.dx) pl.x += pl.ground.dx;
      pl.postMove();
      return pl.state === 'normal';
    },
    pose() { return poseOr('stone', 'crouch'); },
    end(pl) {
      const L = pl.level;
      pl.stoneOn = false; pl.iframes = Math.max(pl.iframes, 16); pl.setCool('stone', STONE_COOL); sfx('unstone');
      for (let k = 0; k < 6; k++) L.particles.add({ type: 'debris', x: pl.cx + J.rr(-5, 5), y: pl.y + J.rr(2, pl.h - 2), vx: J.rr(-1.6, 1.6), vy: J.rr(-3, -1), g: 0.3, life: 30, color: '#a6a2b6', color2: '#54506a' });
    },
  });
  POWERS.stone = {
    action: true,
    // HUD sweep: while a statue, how much of its 70 frames is spent; afterwards the rest
    cool: (p) => (p.mode && p.mode.name === 'stone' ? p.mode.t / STONE_MAX : p.cd.stone > 0 && p.cdMax.stone ? p.cd.stone / p.cdMax.stone : 0),
    press(p) {
      if (p.mode) return;
      if (p.cd.stone > 0) { if (p.onGround ? J.input.held.down : true) sfx('fizzle'); return; }
      if (p.onGround && !J.input.held.down) return; // on the ground it needs DOWN, so B alone never roots Jamie by accident
      p.setMode(stoneMode()); p.stoneOn = true; sfx('stone'); // no freeze on use: juice only on contact
      p.level.particles.add({ type: 'ring', x: p.cx, y: p.y + p.h / 2, r0: 14, r1: 4, life: 8, color: '#cfcbd8' });
    },
    off(p) { if (p.mode && p.mode.name === 'stone') p.endMode(); p.stoneOn = false; },
  };

  // ======================= 10. GALE HORN =======================
  class Reflected extends E.Proj {
    constructor(level, s, dir) {
      super(level, s.cx, s.cy, s.w, s.h); this.kind = 'reflected'; this.owner = level.player;
      this.sprite = s.sprite; this.frames = s.frames; this.spin = s.spin; this.vx = dir * Math.max(4, Math.abs(s.vx) * 1.4); this.vy = Math.min(0, s.vy * 0.3) - 0.4; this.light = s.light; this.alwaysAwake = true;
    }
    update() {
      this.t++;
      const L = this.level;
      this.x += this.vx; this.y += this.vy;
      if (this.t > 90 || solidAt(L.room, this.cx, this.cy)) { this.pop(); return; }
      for (const e of L.entities) if (e.enemy && !e.dead && !e.dying && J.overlap(this, e)) { if (hitEnemy(e, 'gale', this, 1) !== 'pass') { this.pop(); L.hitstop(2); return; } }
      if (this.t % 2 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 10, color: J.pick(['#ffffff', '#b0ffe0']), size: 1, fade: true });
    }
    pop() { this.dead = true; this.level.particles.burst(this.cx, this.cy, 6, { color: ['#ffffff', '#b0ffe0'], speed: 1.8, life: 12, size: 1, fade: true }); }
    draw(ctx, cx, cy) {
      const name = this.frames ? this.frames[Math.floor(this.t / 4) % this.frames.length] : this.sprite;
      if (!A.defs[name]) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(this.x - cx), Math.round(this.y - cy), this.w, this.h); return; }
      if (this.spin) { ctx.save(); ctx.translate(Math.round(this.cx - cx), Math.round(this.cy - cy)); ctx.rotate(-Math.floor(this.t / 3) * Math.PI / 2); const d = A.defs[name]; A.draw(ctx, name, 0, Math.round(d.h / 2), {}); ctx.restore(); return; }
      this.spr(ctx, name, cx, cy, { flip: this.vx < 0 });
    }
  }
  class Gust extends E.Ent {
    constructor(level, p) { const w = 96, h = 46; super(level, p.facing > 0 ? p.cx + 2 : p.cx - 2 - w, p.y + p.h / 2 - h / 2 - 4, w, h); this.dir = p.facing; this.alwaysAwake = true; this.layer = 'front'; this.first = new Set(); }
    update() {
      this.t++;
      const L = this.level, k = 1 - this.t / GUST_LIFE;
      if (this.t > GUST_LIFE) { this.dead = true; return; }
      // lock props in the wind: a pinwheel spins (once per gust), the others say nope
      if (J.locks && this.t % 3 === 1) J.locks.hit(L, this, 'gale', this);
      for (const e of L.entities) {
        if (e.dead || e === this || !J.overlap(this, e)) continue;
        if (e.enemyShot) { e.dead = true; L.add(new Reflected(L, e, this.dir)); sfx('reflect'); L.particles.add({ type: 'ring', x: e.cx, y: e.cy, r0: 2, r1: 10, life: 8, color: '#ffffff' }); if (!this.jolt) { this.jolt = true; L.shake(2, 6); } continue; }
        if (e.kind === 'coin' && e.loose) { e.vx = this.dir * 2; continue; }
        if (!e.enemy || e.dying || e.isBoss) continue;
        if (!this.first.has(e)) {
          this.first.add(e);
          if (!this.jolt) { this.jolt = true; L.shake(2, 6); } // shake only when the wind lands on something
          if (e.onGale) { e.onGale(this.dir, this); continue; }
          if (e.gravity !== false && e.onGround) e.vy = -2.4;
          if (e.stunT !== undefined) e.stunT = Math.max(e.stunT, 26);
          e.flash = 6;
        }
        if (e.onGale) continue;
        // shove it along (walls still stop it); it lands facing away
        const keep = e.vx; e.vx = this.dir * 3.6 * (0.4 + k * 0.6);
        J.phys.moveX(e, L.room, L); e.vx = keep; e.dir = this.dir;
      }
    }
    // crescent wind fronts rolling out of the horn plus curling streaks; each pixel gets a teal
    // shadow under it so the gust reads on bright skies as well as in caves
    draw(ctx, cx, cy) {
      const t = this.t, d = this.dir, k = t / GUST_LIFE;
      const ox = Math.round((d > 0 ? this.x : this.x + this.w) - cx), oy = Math.round(this.cy - cy);
      const dot = (x, y, w, h, c) => { ctx.fillStyle = '#167a78'; ctx.fillRect(x, y + 1, w, h); ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
      for (let f = 0; f < 3; f++) {
        const age = t - f * 4, kk = age / GUST_LIFE;
        if (age < 0 || kk >= 1) continue;
        const r = 5 + age * 4.4, span = Math.min(0.42 + kk * 0.4, Math.asin(Math.min(1, 24 / r))), n = Math.max(6, Math.round(r * span * 2.4)); // a cone as tall as the gust's reach
        ctx.globalAlpha = Math.min(1, (1 - kk) * 1.4);
        for (let i = 0; i <= n; i++) {
          const a = -span + (i / n) * span * 2, edge = Math.abs(a) / span;
          dot(ox + d * Math.round(Math.cos(a) * r), oy + Math.round(Math.sin(a) * r * 0.95), 1, edge > 0.75 ? 1 : 2, edge > 0.6 ? '#b0ffe0' : '#ffffff');
        }
      }
      for (let i = 0; i < 6; i++) {
        const yy = oy - 15 + i * 6 + Math.round(Math.sin(t * 0.6 + i * 1.7) * 2) + Math.round((i - 2.5) * k * 4);
        const d0 = 6 + ((k * 80 + i * 17) % 80), len = 8 + (i * 5) % 10;
        ctx.globalAlpha = Math.max(0, (1 - k) * (0.6 + (i % 3) * 0.15));
        const x0 = Math.round(ox + d * d0 - (d < 0 ? len : 0));
        dot(x0, yy, len, 1, '#ffffff');
        const tx = Math.round(ox + d * (d0 + len)); // curled tip
        dot(tx, yy - 1, 2, 1, '#ffffff'); dot(tx + d * 2, yy - 3, 1, 2, '#ffffff'); dot(tx + d, yy - 4, 1, 1, '#b0ffe0');
      }
      ctx.globalAlpha = 1;
    }
  }
  const GUST_LIFE = 22;
  POWERS.gale = {
    action: true,
    ground(p) { p.galeHop = false; },
    press(p) {
      const L = p.level;
      if (p.cd.gale > 0) return;
      p.setCool('gale', 38); p.castT = 18;
      L.add(new Gust(L, p)); sfx('gale'); J.fx.punch(L, -p.facing, 0); // whiff: 1 px recoil only
      L.particles.burst(p.cx + p.facing * 10, p.y + 9, 14, { color: ['#ffffff', '#b0ffe0', '#d8d8e8'], speed: 5, speedMin: 2, angle: p.facing > 0 ? 0 : Math.PI, spread: 0.7, life: 16, size: 1, fade: true, drag: 0.94 });
      if (!p.onGround && !p.galeHop && !p.swimming) { p.galeHop = true; p.vy = Math.min(p.vy, -3.7); p.vx -= p.facing * 1.7; p.jumpHeld = false; }
      else p.vx -= p.facing * 0.7;
    },
    front(p, ctx, x, y, lay, sc, flip) { if (p.castT > 0) { const [hx, hy] = hand(p, x, y, sc); A.draw(ctx, 'acc_horn', hx - p.facing * 3, hy + 1, { flip, scale: sc }); } },
  };

  // ======================= 11. SEED POUCH =======================
  class Beanstalk extends E.Ent {
    // max: 5 tiles from a plain seed; a soil lock grows a TALL 10-tile stalk that never withers
    constructor(level, tx, ty, max = 5) { super(level, tx * TS, ty * TS, 16, 16); this.kind = 'beanstalk'; this.tx = tx; this.ty0 = ty; this.len = 0; this.tiles = []; this.layer = 'back'; this.alwaysAwake = true; this.max = max; this.tall = max > 5; this.wither = 0; }
    update() {
      this.t++;
      const room = this.room || this.level.room;
      if (this.wither) {
        if (this.t % 3 === 0) {
          if (this.len > 0) { this.len--; const ty = this.ty0 - this.len; if (this.tiles.includes(ty) && room.tileAt(this.tx, ty) === T.VINE) room.setTile(this.tx, ty, T.EMPTY); this.level.particles.add({ x: this.tx * TS + 8 + J.rr(-4, 4), y: ty * TS + 8, vy: 0.6, vx: J.rr(-0.5, 0.5), life: 26, color: J.pick(['#b8f06a', '#8a7a3a', '#4cb43a']), size: 2, fade: true }); }
          else this.dead = true;
        }
        return;
      }
      if (this.len < this.max && this.t % (this.tall ? 4 : 5) === 0) {
        const ty = this.ty0 - this.len, t = room.tileAt(this.tx, ty);
        if (ty >= 0 && (t === T.EMPTY || t === T.VINE)) {
          if (t === T.EMPTY) { room.setTile(this.tx, ty, T.VINE); this.tiles.push(ty); }
          this.len++;
          this.level.particles.burst(this.tx * TS + 8, ty * TS + 4, 3, { color: ['#b8f06a', '#ffffff', '#4cb43a'], speed: 1.4, life: 14, size: 1, fade: true });
        } else this.max = this.len;
      }
    }
    draw(ctx, cx, cy) {
      const X = this.tx * TS - cx + 8, sway = (i) => Math.round(Math.sin(this.level.t * 0.04 + i * 0.9) * Math.min(2, i * 0.5));
      for (let i = 0; i < this.len; i++) {
        const Y = (this.ty0 - i) * TS - cy, s0 = sway(i), s1 = sway(i + 1);
        for (let yy = 0; yy < 16; yy++) { // the stalk leans between its sway points
          const sx = X + Math.round(s0 + (s1 - s0) * (yy / 16)) + Math.round(Math.sin((i * 16 + yy) * 0.4) * 1);
          const y = Y + 15 - yy;
          ctx.fillStyle = '#2a1631'; ctx.fillRect(sx - 2, y, 5, 1);
          ctx.fillStyle = '#1d6a3a'; ctx.fillRect(sx - 1, y, 3, 1);
          ctx.fillStyle = '#4cb43a'; ctx.fillRect(sx - 1, y, 2, 1);
          if ((i * 16 + yy) % 5 === 0) { ctx.fillStyle = '#b8f06a'; ctx.fillRect(sx - 1, y, 1, 1); }
        }
        const side = i % 2 ? 1 : -1;
        A.draw(ctx, 'bean_leaf', X + s0 + (side > 0 ? 1 : -1), Y + 8, { flip: side < 0 });
      }
      if (this.len) A.draw(ctx, 'bean_bud', X + sway(this.len), (this.ty0 - this.len + 1) * TS - cy + 3, {});
      else if (!this.wither) { ctx.fillStyle = '#4cb43a'; ctx.fillRect(X - 1, (this.ty0 + 1) * TS - cy - 2, 2, 2); }
    }
  }
  class Seed extends E.Proj {
    constructor(level, p, vx, vy) { super(level, p.cx + p.facing * 6, p.y + 8, 5, 5); this.kind = 'seed'; this.owner = p; this.vx = vx; this.vy = vy; }
    update() {
      this.t++;
      const L = this.level, room = L.room;
      this.vy = Math.min(this.vy + 0.3, 6);
      J.phys.moveX(this, room, L); if (this.hitWall) this.vx = 0;
      J.phys.moveY(this, room, L);
      const t = room.tileAt(Math.floor(this.cx / TS), Math.floor(this.cy / TS));
      if (t === T.LIQUID || t === T.LIQUIDTOP || this.y > room.pxH || this.t > 240) { this.dead = true; L.particles.burst(this.cx, this.cy, 4, { color: ['#ffffff', '#c8f0ff'], speed: 1.4, life: 12, size: 1 }); return; }
      if (!this.onGround) return;
      this.dead = true;
      const tx = Math.floor(this.cx / TS), ty = Math.floor((this.y + this.h - 1) / TS);
      const under = room.tileAt(tx, ty + 1), here = room.tileAt(tx, ty);
      // a soil lock takes the seed: the tall stalk (exempt from the two-stalk rule)
      const soil = J.locks && J.locks.soilAt(L, this.cx, ty);
      if (soil && !soil.done) { soil.grow(); L.add(new Beanstalk(L, soil.tx, soil.ty, 10)); J.audio.play('vine'); L.dust(this.cx, this.y + this.h, 4); return; }
      if (this.ground || !(SOLID.has(under) || under === T.ONEWAY) || under === T.SPIKES || here !== T.EMPTY) { L.particles.burst(this.cx, this.cy, 5, { color: ['#c8955a', '#9a6a44'], speed: 1.4, life: 14, size: 1 }); sfx('fizzle'); return; }
      // at most two stalks stand in a room: the oldest withers
      const stalks = L.entities.filter((e) => e.kind === 'beanstalk' && !e.dead && !e.wither && !e.tall);
      if (stalks.some((s) => s.tx === tx && s.ty0 === ty)) return;
      if (stalks.length >= 2) stalks[0].wither = 1;
      L.add(new Beanstalk(L, tx, ty)); J.audio.play('vine');
      L.dust(this.cx, this.y + this.h, 4);
    }
    draw(ctx, cx, cy) { this.spr(ctx, 'seed', cx, cy, { oy: 1 }); }
  }
  POWERS.seed = {
    action: true,
    cool: (p) => (p.cd.seed > 0 ? p.cd.seed / p.cdMax.seed : 0),
    press(p) {
      const L = p.level;
      if (p.cd.seed > 0 || L.entities.some((e) => e.kind === 'seed' && !e.dead)) return;
      p.setCool('seed', 30); p.throwT = 12; sfx('seed');
      const down = J.input.held.down;
      L.add(new Seed(L, p, down ? p.facing * 0.5 : p.facing * 1.9 + p.vx * 0.4, down ? 0 : -3.4));
    },
    back(p, ctx, x, y, lay, sc) { A.draw(ctx, 'acc_seedbag', x - p.facing * 6 * sc, y - 6 * sc, { scale: sc }); },
  };

  // ======================= 12. BLINK CHARM =======================
  POWERS.blink = {
    action: true,
    cool: (p) => (p.blinkUsed && !p.onGround ? 1 : p.cd.blink > 0 ? p.cd.blink / p.cdMax.blink : 0),
    ground(p) { p.blinkUsed = false; },
    press(p) {
      const L = p.level, room = L.room, dir = p.facing;
      if (p.cd.blink > 0 || (p.blinkUsed && !p.onGround)) return;
      // farthest free spot within 4 tiles; a wall in between may be at most 2 tiles thick
      const r0 = Math.floor(p.y / TS), r1 = Math.floor((p.y + p.h - 0.01) / TS);
      const lo = L.lockX !== undefined ? L.lockX : 0, hi = (L.lockX !== undefined ? L.lockX + J.view.w : room.pxW) - p.w;
      let best = 0;
      for (let d = 64; d >= 4; d -= 2) {
        const nx = p.x + dir * d;
        if (nx < lo || nx > hi || !boxFree(L, nx, p.y, p.w, p.h)) continue;
        const c0 = Math.floor((dir > 0 ? p.x + p.w : nx + p.w) / TS), c1 = Math.floor((dir > 0 ? nx : p.x) / TS);
        let ok = true;
        for (let ty = r0; ty <= r1 && ok; ty++) { let run = 0; for (let tx = c0; tx <= c1; tx++) { if (SOLID.has(room.tileAt(tx, ty))) { if (++run > 2) { ok = false; break; } } else run = 0; } }
        // solid entities (ice cubes, gates) are never crossed; a glass-wall lock is made for blinking through
        // nor a lock that belongs to another ability (hard rock, bomb wall, laser grid)
        if (ok && J.locks && J.locks.blinkBlocked(L, Math.min(p.x, nx), Math.max(p.x, nx) + p.w, p.y, p.h)) ok = false;
        if (ok) for (const s of L.solids) if (s.solid && !s.glass && !s.dead && s.y < p.y + p.h && s.y + s.h > p.y && s.x + s.w > Math.min(p.x, nx) && s.x < Math.max(p.x, nx) + p.w) { ok = false; break; }
        if (ok) { best = d; break; }
      }
      if (best < 8) {
        sfx('fizzle'); p.setCool('blink', 10); L.particles.burst(p.cx + dir * 6, p.y + 10, 4, { color: ['#e0a0ff', '#ffffff'], speed: 1, life: 10, size: 1 });
        if (J.locks) J.locks.hit(L, { x: dir > 0 ? p.x + p.w : p.x - 64, y: p.y, w: 64, h: p.h }, 'blink', p); // a lock in the way says nope
        return;
      }
      const poseName = p.pickPose(), ox = p.cx, oy = p.bottom;
      p.after.length = 0;
      for (const f of [0, 0.34, 0.67]) p.after.push({ x: ox + dir * best * f, y: oy, pose: poseName, flip: dir < 0, t: Math.round((1 - f) * 5), color: f ? '#c0ffff' : '#e0a0ff' });
      L.particles.burst(ox, p.y + p.h / 2, 10, { color: ['#e0a0ff', '#a040e0', '#ffffff'], speed: 2, life: 18, size: 2, fade: true, drag: 0.9 });
      p.x += dir * best;
      if (!p.onGround) { p.blinkUsed = true; p.vy = Math.min(p.vy, 0) * 0.5 - 0.6; }
      p.vx = dir * Math.max(Math.abs(p.vx), 1.6);
      p.armorT = 10; p.setCool('blink', 22); p.sqx = 0.7; p.sqy = 1.3;
      sfx('blink'); // no freeze on use: juice only on contact
      if (J.locks) J.locks.blinked(L, ox, p.cx, p.y, p.h); // glass walls crossed on the way chime
      for (let k = 0; k < 8; k++) L.particles.add({ x: ox + dir * best * (k / 8) + J.rr(-2, 2), y: p.y + J.rr(2, p.h - 2), vx: dir * 0.8, life: 14 + k, color: J.pick(['#c0ffff', '#e0a0ff', '#ffffff']), size: 1, fade: true, glow: true });
      L.particles.add({ type: 'ring', x: p.cx, y: p.y + p.h / 2, r0: 14, r1: 3, life: 8, color: '#c0ffff' });
    },
    front(p, ctx, x, y, lay, sc) { ctx.fillStyle = p.level.t % 40 < 20 ? '#e0a0ff' : '#c0ffff'; ctx.fillRect(x + p.facing * 1 * sc - 1, y + (lay.neckY + 4) * sc, 2 * sc, 2 * sc); ctx.fillStyle = '#ffffff'; ctx.fillRect(x + p.facing * 1 * sc - 1, y + (lay.neckY + 4) * sc, sc, sc); },
  };

  // ======================= 13. MIGHTY HAMMER =======================
  // the ground wave: a run of rock shards punching up out of the floor (no flat white block)
  class HammerWave extends E.Ent {
    constructor(level, x, y, dir) { super(level, x - 8, y - 12, 16, 12); this.dir = dir; this.vx = dir * 3.4; this.alwaysAwake = true; this.seen = new Set(); this.life = 24; }
    update() {
      this.t++; const L = this.level, room = L.room;
      this.x += this.vx;
      const tx = Math.floor((this.cx + this.dir * 7) / TS);
      if (this.t > this.life || SOLID.has(room.tileAt(tx, Math.floor(this.cy / TS))) || !J.phys.groundAhead(room, this.cx, this.y + this.h + 2)) { this.dead = true; return; }
      strike(L, this, 'hammer', this, 1, this.seen);
      if (J.locks && this.t % 3 === 0) J.locks.hit(L, this, 'hammer', this);
      if (this.t % 2 === 0) { L.particles.add({ type: 'debris', x: this.cx, y: this.y + this.h - 2, vx: -this.dir * J.rr(0.2, 1), vy: J.rr(-3.2, -1.6), g: 0.3, life: 22, color: '#c8b8a8', color2: '#5e3a24' }); L.dust(this.cx, this.y + this.h, 1); }
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy), k = 1 - this.t / this.life, d = this.dir;
      // three shards: the lead one tallest, the ones behind already sinking back
      for (let i = 0; i < 3; i++) {
        const h = Math.round((10 - i * 3.5) * k + (i === 0 ? 2 : 0) - ((this.t + i) % 2)), sx = X - d * i * 4;
        if (h < 2) continue;
        for (let r = 0; r < h; r++) {
          const half = Math.max(0, Math.round((r / h) * 2.4)); // narrow tip, wide foot
          const x0 = sx - half - 1, w = half * 2 + 3, y = Y - h + r;
          ctx.fillStyle = '#2a1631'; ctx.fillRect(x0 - 1, y, w + 2, 1);
          ctx.fillStyle = '#7e7898'; ctx.fillRect(x0, y, w, 1);
          ctx.fillStyle = '#b4aecb'; ctx.fillRect(d > 0 ? x0 : x0 + Math.ceil(w / 2), y, Math.floor(w / 2), 1);
          if (r === 0) { ctx.fillStyle = '#2a1631'; ctx.fillRect(x0, y - 1, w, 1); ctx.fillStyle = '#e8e4f4'; ctx.fillRect(sx - 1 + (d > 0 ? 0 : 1), y, 1, 1); }
        }
      }
    }
  }
  // the cracked-ground decal under the impact: a few jagged dark fissures that fade out
  class GroundCrack extends E.Ent {
    constructor(level, x, y) {
      super(level, x - 14, y + 1, 28, 6); this.kind = 'crack'; this.life = 150; // default layer: over the terrain, under Jamie
      // pixel offsets (dx, dy) of the fissures, built once: a main line with two forks
      const pts = []; let px = 0, py = 0;
      for (let s = 0; s < 2; s++) { px = 0; py = 1; for (let i = 0; i < 12; i++) { px += s ? -1 : 1; if (J.rand() < 0.45) py = J.clamp(py + (J.rand() < 0.5 ? -1 : 1), 0, 3); pts.push(px, py); if (i === 5 || i === 9) { let fx = px, fy = py; for (let j = 0; j < 3; j++) { fx += s ? -1 : 1; fy = Math.min(4, fy + 1); pts.push(fx, fy); } } } }
      this.pts = new Int8Array(pts);
    }
    update() { if (++this.t > this.life) this.dead = true; }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.y - cy), a = Math.min(1, (this.life - this.t) / 40);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#1a0e22'; ctx.fillRect(X - 1, Y, 3, 2);
      for (let i = 0; i < this.pts.length; i += 2) ctx.fillRect(X + this.pts[i], Y + this.pts[i + 1], 1, 1);
      ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#fff6e0'; // lit lip above each fissure
      for (let i = 0; i < this.pts.length; i += 6) ctx.fillRect(X + this.pts[i], Y + this.pts[i + 1] - 1, 1, 1);
      ctx.globalAlpha = 1;
    }
  }
  function hammerStrike(p) {
    const L = p.level, room = L.room, dir = p.facing;
    const box = { x: dir > 0 ? p.cx - 2 : p.cx - 30, y: p.y - 12, w: 32, h: p.h + 16 };
    let n = 0;
    for (const e of L.entities) { if (!e.enemy || e.dead || e.dying || e.flatT > 0 || !J.overlap(box, e)) continue; if (hitEnemy(e, 'hammer', p, e.isBoss ? 2 : 3) !== 'pass') n++; }
    for (const e of L.entities) if (e.kind === 'icecube' && !e.dead && J.overlap(box, e)) e.melt();
    const lock = !!(J.locks && J.locks.hit(L, box, 'hammer', p)); // a peg takes the blow; other locks say nope
    // bricks and cracked walls ahead: up to two tiles deep, the height of the swing
    let broke = 0;
    const c0 = Math.floor((p.cx + dir * (p.w / 2 + 2)) / TS);
    for (let i = 0; i < 2; i++) {
      const tx = c0 + dir * i; let blocked = false;
      for (let ty = Math.floor((p.y - 8) / TS); ty <= Math.floor((p.y + p.h - 0.01) / TS); ty++) { const t = room.tileAt(tx, ty); if (!SOLID.has(t)) continue; if (smash(L, tx, ty)) broke++; else blocked = true; }
      if (blocked) break;
    }
    const hx = p.cx + dir * 18, hy = p.onGround ? p.bottom : p.y + p.h * 0.7;
    J.audio.play('pound');
    // juice only on contact: a foe, a block or a lock; a whiff (even onto bare ground) is a 1 px nudge
    if (n || broke || lock) { L.shake(n || broke ? 5 : 3, 12); L.hitstop(n ? 5 : 3); J.fx.hitSpark(L, hx, hy - 6, '#ffe27a', n ? 1 : 0.6); }
    else J.fx.punch(L, 0, 1);
    if (p.onGround) {
      // impact on the floor: shockwave ring, a dust burst both ways, flying grit and the crack decal
      J.fx.shockwave(L, hx, hy - 1, 22, '#ffffff', '#ffe27a');
      L.dust(hx - 6, p.bottom, 5, -1); L.dust(hx + 6, p.bottom, 5, 1);
      L.particles.burst(hx, hy - 2, 7, { type: 'smoke', color: ['#e8dcc8', '#c8b8a8', '#ffffff'], speed: 1.6, angle: -Math.PI / 2, spread: 2.6, life: 26, size: 3, fade: true, drag: 0.9, g: -0.01 });
      for (let k = 0; k < 5; k++) L.particles.add({ type: 'debris', x: hx + J.rr(-6, 6), y: hy - 2, vx: J.rr(-1.8, 1.8), vy: J.rr(-3.4, -1.4), g: 0.32, life: 30, color: '#c8b8a8', color2: '#5e3a24' });
      const ty = Math.floor((p.bottom + 1) / TS);
      if (SOLID.has(room.tileAt(Math.floor(hx / TS), ty))) L.add(new GroundCrack(L, hx, ty * TS));
      L.add(new HammerWave(L, hx, p.bottom, dir));
    } else {
      L.particles.burst(hx, hy - 2, 8, { color: ['#ffffff', '#ffe27a', '#e0e0f0'], speed: 2.6, angle: -Math.PI / 2, spread: 2.4, life: 16, size: 1, fade: true });
      p.vy = Math.min(p.vy, -1.5);
    }
  }
  // the smear: a crescent swept by the hammer head from over Jamie's shoulder down to the floor.
  // per swing frame (swingT): [lead angle, tail angle, alpha]; angles in degrees from straight up
  const SMEAR = { 17: [44, -14, 1], 16: [74, 4, 1], 15: [102, 34, 1], 14: [114, 66, 1], 13: [114, 92, 0.65], 12: [114, 106, 0.35] };
  const SMEAR_R = 21;
  function drawSmear(ctx, X, Y, f, sc, s) {
    const fr = SMEAR[s];
    if (!fr) return;
    const lead = fr[0] * Math.PI / 180, tail = fr[1] * Math.PI / 180, n = Math.max(8, Math.round((lead - tail) * SMEAR_R * 1.6));
    ctx.globalAlpha = fr[2];
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = tail + (lead - tail) * u, sa = Math.sin(a), ca = Math.cos(a);
      const thick = Math.max(1, Math.round(1 + 8 * Math.pow(u, 1.4) * (s <= 13 ? 0.6 : 1))); // thin tail, fat lead
      for (let r = 0; r < thick; r++) {
        const rr = SMEAR_R - r;
        ctx.fillStyle = r === 0 ? '#ffe9a8' : r === thick - 1 && thick > 2 ? '#fff6e0' : '#ffffff';
        ctx.fillRect(Math.round(X + f * sa * rr * sc), Math.round(Y - ca * rr * sc), sc, sc);
      }
    }
    ctx.globalAlpha = 1;
  }
  POWERS.hammer = {
    action: true,
    cool: (p) => (p.swingT > 0 ? p.swingT / 24 : 0),
    press(p) { if (p.swingT > 0 || p.swimming) return; p.swingT = 24; sfx('swing'); p.sqx = 0.9; p.sqy = 1.1; },
    tick(p) { if (p.swingT > 0) { p.swingT--; if (p.swingT === 14 && p.state === 'normal') hammerStrike(p); if (p.state !== 'normal') p.swingT = 0; } },
    off(p) { p.swingT = 0; },
    back(p, ctx, x, y, lay, sc, flip) { if (!(p.swingT > 0)) A.draw(ctx, 'hm_back', x - p.facing * 7 * sc, y - 9 * sc, { flip, scale: sc }); },
    front(p, ctx, x, y, lay, sc, flip) {
      if (!(p.swingT > 0)) return;
      const s = p.swingT, f = p.facing;
      drawSmear(ctx, x + f * sc, y - 11 * sc, f, sc, s); // behind the hammer head
      if (s > 17) A.draw(ctx, 'hm_up', x - f * 3 * sc, y - 17 * sc, { flip, scale: sc });
      else if (s > 14) A.draw(ctx, 'hm_diag', x + f * 3 * sc, y - 14 * sc, { flip, scale: sc });
      else A.draw(ctx, 'hm_down', x + f * 5 * sc, y - (s > 10 ? 4 : 5) * sc, { flip, scale: sc });
    },
  };

  // ======================= 14. BUDDY BIRD =======================
  // Not a magnet: the bird CARRIES one coin at a time back to Jamie (in its beak), and it is the only
  // thing that can post a coin into a bird-slot lock (it takes one from the purse if it has none).
  class Buddy extends E.Ent {
    constructor(level, p) { super(level, p.cx - p.facing * 14 - 5, p.y - 12, 10, 8); this.kind = 'buddy'; this.owner = p; this.alwaysAwake = true; this.st = 'follow'; this.dirF = p.facing; this.peckT = 120; this.target = null; this.stT = 0; this.layer = 'front'; this.carry = false; this.slotCd = 0; }
    update() {
      this.t++; this.stT++;
      const L = this.level, p = this.owner;
      if (!p.has('buddy') || p.buddy !== this) {
        this.dead = true; L.particles.burst(this.cx, this.cy, 8, { color: ['#3a8ee8', '#8ee0ff', '#ffffff'], speed: 1.6, life: 20, size: 2, fade: true, g: 0.05 });
        if (this.carry && J.Coin) L.add(new J.Coin(L, this.cx - 8, this.cy - 8, { loose: true, life: 300, vy: -1.5 })); // drops what it carried
        return;
      }
      if (this.slotCd > 0) this.slotCd--;
      if (p.state === 'win') { // circles over Jamie's head while he celebrates
        if (this.carry) { this.carry = false; L.addCoin(this.cx, this.cy); }
        const a = this.t * 0.09, tx = p.cx + Math.cos(a) * 16, ty = p.y - 14 + Math.sin(a * 2) * 4;
        this.vx = J.clamp((tx - this.cx) * 0.2, -4, 4); this.vy = J.clamp((ty - this.cy) * 0.2, -4, 4); this.x += this.vx; this.y += this.vy;
        if (Math.abs(this.vx) > 0.2) this.dirF = J.sign(this.vx);
        if (this.t % 50 === 0) sfx('chirp');
        return;
      }
      if (!alive(p)) { this.y += Math.sin(this.t * 0.2) * 0.3; return; }
      if (this.peckT > 0) this.peckT--;
      let tx = p.cx - p.facing * 15, ty = p.y - 9 + Math.sin(this.t * 0.11) * 3, spd = 0.14, maxV = 5;
      // a coin slot nearby (locks.js birdslot): post a coin in it, the carried one or one from the purse
      const slot = (this.st === 'follow' || this.st === 'bring') && this.t % 8 === 4 && this.slotCd === 0 && J.locks ? J.locks.slotFor(L, p) : null;
      if (slot && slot.wants() && slot.onScreen(0)) {
        if (this.carry || J.session.coins > 0) {
          if (!this.carry) { J.session.coins--; if (L.coins > 0) L.coins--; this.carry = true; J.audio.play('coin'); }
          this.st = 'post'; this.target = slot; this.stT = 0; sfx('chirp');
        } else { slot.nope(slot.cx, slot.cy); this.slotCd = 150; } // an empty purse: the slot shakes its head
      }
      if (this.st === 'follow' && this.carry) { this.st = 'bring'; this.stT = 0; }
      if (this.st === 'follow' && this.t % 8 === 0) {
        // something to fetch?
        let best = null, bd = 84;
        for (const e of L.entities) { if (e.dead || !((e.kind === 'coin' && !e.magnet) || (e.kind === 'item' && !e.emerge && !e.pulled))) continue; const d = Math.hypot(e.x + e.w / 2 - p.cx, e.y + e.h / 2 - (p.y + 8)); if (d < bd && d > 14) { bd = d; best = e; } }
        if (best) { this.st = 'fetch'; this.target = best; this.stT = 0; }
        else if (this.peckT === 0) {
          let foe = null, fd = 118;
          for (const e of L.entities) { if (!e.enemy || e.dead || e.dying || e.isBoss || e.flatT > 0 || !e.onScreen(0)) continue; const d = Math.hypot(e.cx - p.cx, e.cy - (p.y + 8)); if (d < fd) { fd = d; foe = e; } }
          if (foe) { this.st = 'peck'; this.target = foe; this.stT = 0; sfx('chirp'); }
        }
      }
      if (this.st === 'bring' || this.st === 'post') { // beak full: to Jamie's hands, or to the slot
        const post = this.st === 'post', s = this.target;
        if (post && (!s || s.dead || !s.wants())) { this.st = 'bring'; this.target = null; return; }
        const gx = post ? s.cx : p.cx, gy = post ? s.y - 3 : p.y + 6;
        const dx = gx - this.cx, dy = gy - this.cy, d = Math.hypot(dx, dy) || 1, v = Math.min(4, 1.4 + this.stT * 0.2);
        this.vx = dx / d * Math.min(v, d); this.vy = dy / d * Math.min(v, d); this.x += this.vx; this.y += this.vy;
        if (Math.abs(this.vx) > 0.3) this.dirF = J.sign(this.vx);
        if (d < 6 || this.stT > 150) {
          this.carry = false; this.st = 'follow'; this.target = null;
          if (post) { s.feed(); sfx('chirp'); this.slotCd = 60; this.vy = -2; } else L.addCoin(this.cx, this.cy);
        }
        return;
      }
      if (this.st === 'fetch' || this.st === 'peck') {
        const e = this.target;
        if (!e || e.dead || e.dying || this.stT > 70 || Math.hypot(e.x + e.w / 2 - p.cx, e.y + e.h / 2 - p.y) > 150) { this.st = 'follow'; if (this.target && this.st === 'peck') this.peckT = 60; this.target = null; }
        else {
          tx = e.x + e.w / 2; ty = e.y + e.h / 2;
          const dx = tx - this.cx, dy = ty - this.cy, d = Math.hypot(dx, dy) || 1, v = this.st === 'peck' ? Math.min(5.2, 1.5 + this.stT * 0.35) : 3.4;
          this.vx = dx / d * v; this.vy = dy / d * v; this.x += this.vx; this.y += this.vy;
          if (Math.abs(this.vx) > 0.3) this.dirF = J.sign(this.vx);
          if (d < 8 + (this.st === 'peck' ? Math.max(e.w, e.h) / 2 : 0)) {
            if (this.st === 'fetch' && e.kind === 'coin') { // into the beak: it flies the coin home
              e.dead = true; this.carry = true; this.st = 'bring'; this.stT = 0; this.target = null; sfx('chirp');
              L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 2, r1: 8, life: 8, color: '#fff0a0' });
              return;
            }
            if (this.st === 'fetch') { e.pulled = true; sfx('chirp'); }
            else { hitEnemy(e, 'buddy', this, 1); sfx('peck'); L.hitstop(2); L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 2, r1: 9, life: 8, color: '#ffffff' }); L.particles.burst(this.cx, this.cy, 4, { color: ['#8ee0ff', '#ffffff'], speed: 1.6, life: 14, size: 1, g: 0.08 }); this.peckT = 200; this.vy = -3; }
            this.st = 'follow'; this.target = null;
          }
          return;
        }
      }
      // follow: ease to a spot behind Jamie's shoulder
      const dx = tx - this.cx, dy = ty - this.cy;
      this.vx = J.clamp(dx * spd, -maxV, maxV); this.vy = J.clamp(dy * spd, -maxV, maxV);
      this.x += this.vx; this.y += this.vy;
      if (Math.abs(dx) > 6) this.dirF = J.sign(dx); else this.dirF = p.facing;
      if (Math.hypot(dx, dy) > 400) { this.x = tx - 5; this.y = ty - 4; }
    }
    draw(ctx, cx, cy) {
      const fast = Math.hypot(this.vx, this.vy) > 1.2 || this.st !== 'follow';
      const f = this.st === 'peck' ? 'bird0' : ['bird1', 'bird0', 'bird2', 'bird0'][Math.floor(this.t / (fast ? 3 : 6)) % 4];
      this.spr(ctx, f, cx, cy, { flip: this.dirF < 0 });
      if (this.carry) A.draw(ctx, 'coin_s', Math.round(this.cx - cx + this.dirF * 5), Math.round(this.y + this.h + 4 - cy), {}); // the coin in its beak
    }
  }
  POWERS.buddy = {
    tick(p) {
      const L = p.level;
      if (p.state === 'dead') return;
      if (!p.buddy || p.buddy.dead || p.buddy.room !== L.room) { p.buddy = L.add(new Buddy(L, p)); if (L.t > 10) sfx('chirp'); }
    },
    off(p) { if (p.buddy) { p.buddy.owner = p; p.buddy = null; } },
  };

  // ======================= HUD: THE TWO ABILITY SLOTS =======================
  // ui.drawHUD calls J.hudSlots.draw(ctx, L, x, y): two boxes, each tagged with the button that
  // fires it (B / C on touch, X / C on keys, the pad's own face buttons), with pop / tumble
  // animations on pickup and loss and a clockwise cooldown sweep.
  const GL = { // 5x5 glyphs for the button chips
    A: ['.###.', '#...#', '#####', '#...#', '#...#'], B: ['####.', '#...#', '####.', '#...#', '####.'], C: ['.####', '#....', '#....', '#....', '.####'],
    X: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..'],
  };
  const glyph = (ctx, ch, x, y) => { const g = GL[ch]; if (g) for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '#') ctx.fillRect(x + c, y + r, 1, 1); };
  function chipStyle(btn) {
    const d = J.input.lastDevice, two = btn === 'action2';
    if (d === 'pad') {
      const fam = J.input.padLabel('action');
      if (fam === 'SQUARE') return { round: true, fill: '#3a2e52', ink: two ? '#52e0b0' : '#ff8ad8', shape: two ? 'tri' : 'sq' };
      if (fam === 'Y') return { round: true, fill: '#4a4462', ink: '#ffffff', ch: two ? 'X' : 'Y' }; // Switch: Y left, X top
      return two ? { round: true, fill: '#e8b018', ink: '#2a1631', ch: 'Y' } : { round: true, fill: '#2e6ad8', ink: '#ffffff', ch: 'X' };
    }
    if (d === 'keys') return { key: true, fill: '#ece4f4', ink: '#2a1631', ch: two ? 'C' : 'X' };
    return two ? { round: true, fill: '#4cb848', ink: '#ffffff', ch: 'C' } : { round: true, fill: '#2e96e8', ink: '#ffffff', ch: 'B' };
  }
  function chip(ctx, x, y, btn) { // 9x9, top-left at (x, y)
    const s = chipStyle(btn), O = '#2a1631';
    ctx.fillStyle = O;
    if (s.key) {
      ctx.fillRect(x, y, 9, 9);
      ctx.fillStyle = '#9a90b0'; ctx.fillRect(x + 1, y + 1, 7, 7);
      ctx.fillStyle = s.fill; ctx.fillRect(x + 1, y + 1, 7, 6);
      ctx.fillStyle = s.ink; glyph(ctx, s.ch, x + 2, y + 2);
      return;
    }
    ctx.fillRect(x + 2, y, 5, 1); ctx.fillRect(x + 1, y + 1, 7, 1); ctx.fillRect(x, y + 2, 9, 5); ctx.fillRect(x + 1, y + 7, 7, 1); ctx.fillRect(x + 2, y + 8, 5, 1);
    ctx.fillStyle = s.fill; ctx.fillRect(x + 2, y + 1, 5, 7); ctx.fillRect(x + 1, y + 2, 7, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x + 2, y + 1, 5, 1);
    ctx.fillStyle = s.ink;
    if (s.shape === 'sq') { ctx.fillRect(x + 2, y + 2, 5, 1); ctx.fillRect(x + 2, y + 6, 5, 1); ctx.fillRect(x + 2, y + 2, 1, 5); ctx.fillRect(x + 6, y + 2, 1, 5); }
    else if (s.shape === 'tri') { ctx.fillRect(x + 4, y + 2, 1, 1); ctx.fillRect(x + 3, y + 3, 1, 2); ctx.fillRect(x + 5, y + 3, 1, 2); ctx.fillRect(x + 2, y + 5, 1, 1); ctx.fillRect(x + 6, y + 5, 1, 1); ctx.fillRect(x + 2, y + 6, 5, 1); }
    else glyph(ctx, s.ch, x + 2, y + 2);
  }
  // clockwise sweep: the part of the icon still cooling down is shaded (angle per pixel cached once)
  const SW = 20, IC = 16;
  let ANG = null;
  function sweep(ctx, x, y, frac) {
    if (!ANG) { ANG = new Float32Array(IC * IC); for (let j = 0; j < IC; j++) for (let i = 0; i < IC; i++) { const a = Math.atan2(i + 0.5 - IC / 2, -(j + 0.5 - IC / 2)) / (Math.PI * 2); ANG[j * IC + i] = a < 0 ? a + 1 : a; } }
    const lit = 1 - frac;
    ctx.fillStyle = 'rgba(14,6,26,0.68)';
    for (let j = 0; j < IC; j++) {
      let run = -1;
      for (let i = 0; i <= IC; i++) {
        const dark = i < IC && ANG[j * IC + i] >= lit;
        if (dark && run < 0) run = i;
        else if (!dark && run >= 0) { ctx.fillRect(x + run, y + j, i - run, 1); run = -1; }
      }
    }
    // the sweep's leading edge
    const a = lit * Math.PI * 2;
    ctx.fillStyle = '#fff6d8';
    for (let r = 2; r < 8; r += 1.5) ctx.fillRect(Math.round(x + IC / 2 - 0.5 + Math.sin(a) * r), Math.round(y + IC / 2 - 0.5 - Math.cos(a) * r), 1, 1);
  }
  // an ability pickup (item, or a dropped ability back in reach) Jamie does not already have
  const isPickup = (e, p) => !e.dead && ((e.kind === 'item' && !e.emerge) || (e.kind === 'dropped' && e.t > 30)) && J.ABILITIES.includes(e.item) && !p.has(e.item);
  const outSlotOf = (p) => (p.outSlot ? p.outSlot() : p.age[0] <= p.age[1] ? 0 : 1);
  J.hudSlots = {
    width: 2 * SW + 6,
    draw(ctx, L, x0, y0) {
      const p = L.player, ui = J.ui, t = L.t;
      if (!p.hudCool) { p.hudCool = [0, 0]; p.hudReady = [-99, -99]; }
      // "next out": both slots full and an ability pickup in view -> mark the slot it would replace
      let out = -1;
      if (p.powers[0] && p.powers[1]) for (const e of L.entities) if (isPickup(e, p) && e.onScreen(0)) { out = outSlotOf(p); break; }
      for (let i = 0; i < 2; i++) {
        const kind = p.powers[i], fx = p.slotFx[i], dt = fx ? t - fx.t : 999;
        let x = x0 + i * (SW + 6);
        const y = y0;
        let edge = kind ? (i === out ? '#7a6a98' : '#c8b8e8') : '#5e4e78', fill = kind ? 'rgba(28,16,44,0.74)' : 'rgba(28,16,44,0.38)';
        if (fx && fx.kind === 'gain' && dt < 22) edge = dt % 6 < 3 ? '#ffffff' : '#ffe27a';
        if (fx && fx.kind === 'lose' && dt < 26) { edge = dt % 6 < 3 ? '#ff5a4a' : '#ffb0a0'; if (dt < 10) x += dt % 4 < 2 ? 1 : -1; }
        // cooldown bookkeeping (ready blink when it runs out)
        const frac = kind ? J.clamp(p.cooldown(kind) || 0, 0, 1) : 0;
        if (p.hudCool[i] > 0 && frac === 0 && kind) p.hudReady[i] = t;
        p.hudCool[i] = frac;
        if (t - p.hudReady[i] < 8) edge = '#ffffff';
        ui.panel(ctx, x, y, SW, SW, fill, edge);
        const ix = x + (SW - IC) / 2, iy = y + (SW - IC) / 2;
        if (!kind) { // empty socket
          ctx.fillStyle = '#4a3c62'; ctx.fillRect(ix + 7, iy + 5, 2, 6); ctx.fillRect(ix + 5, iy + 7, 6, 2);
        } else {
          let ox = 0, oy = 0;
          if (fx && fx.kind === 'gain' && dt < 16) oy = -Math.round(Math.sin(Math.min(1, dt / 10) * Math.PI) * 5);
          if (fx && fx.slide && dt < 10) ox = Math.round((SW + 6) * (1 - dt / 10));
          A.draw(ctx, J.POWER_ICON[kind], ix + IC / 2 + ox, iy + IC + oy, dt < 4 && fx.kind === 'gain' ? { sil: '#ffffff' } : i === out ? { alpha: 0.55 } : {});
          if (frac > 0) sweep(ctx, ix, iy, frac);
          if (i === out) { // a small bobbing arrow under the box: "this one drops out"
            const ax = Math.round(x + SW / 2), ay = y + SW + 3 + (t % 30 < 15 ? 0 : 1);
            ctx.fillStyle = '#2a1631'; ctx.fillRect(ax - 4, ay - 1, 8, 3); ctx.fillRect(ax - 3, ay + 2, 6, 1); ctx.fillRect(ax - 2, ay + 3, 4, 1); ctx.fillRect(ax - 1, ay + 4, 2, 1);
            ctx.fillStyle = '#ff8a6a'; ctx.fillRect(ax - 3, ay, 6, 1); ctx.fillRect(ax - 2, ay + 1, 4, 1); ctx.fillRect(ax - 1, ay + 2, 2, 1);
          }
          if (t - p.hudReady[i] < 8) { ctx.fillStyle = '#ffffff'; const k = t - p.hudReady[i]; ctx.fillRect(ix - 1 + k, iy - 1, 2, 1); ctx.fillRect(ix + IC - 1 - k, iy + IC, 2, 1); }
        }
        // pickup sparkles / the old icon tumbling out
        if (fx && fx.kind === 'gain' && dt < 14) {
          ctx.fillStyle = dt % 4 < 2 ? '#ffffff' : '#ffe27a';
          const r = 8 + dt;
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; ctx.fillRect(Math.round(x + SW / 2 + Math.cos(a) * r), Math.round(y + SW / 2 + Math.sin(a) * r), 2, 2); }
        }
        if (fx && fx.icon && dt < 40) { // the replaced / lost icon: a tiny hop, then it tumbles DOWN out of the box
          const k = dt;
          if (k % 5 < 4) A.draw(ctx, J.POWER_ICON[fx.icon], Math.round(ix + IC / 2 + k * 0.7), Math.round(iy + IC - k * 1.2 + k * k * 0.12), { alpha: Math.max(0.25, 1 - k / 40), rot: 90 * (Math.floor(k / 5) % 4) });
        }
        // button chips: the slot's own button, or both when this is the only ability with an action
        const btns = kind ? p.slotButtons(i) : [i ? 'action2' : 'action'];
        if (btns) {
          if (!kind) ctx.globalAlpha = 0.55;
          const n = btns.length;
          for (let b = 0; b < n; b++) chip(ctx, x + SW - 6 - (n - 1 - b) * 8, y + SW - 5, btns[b]);
          ctx.globalAlpha = 1;
        }
      }
      return x0 + 2 * (SW + 6) - 6;
    },
    // over an ability pickup, with both slots full and Jamie close: tiny slot-1 / slot-2 chips pop up
    // (hold one of those buttons while touching the pickup to choose the slot it replaces; the
    // underlined chip is the slot that goes if he touches it now). cx, cy: the camera.
    pickHint(ctx, e, cx, cy) {
      const L = e.level, p = L && L.player;
      if (!p || !p.powers || !p.powers[0] || !p.powers[1] || !isPickup(e, p)) { e._pick = 0; return; }
      const near = Math.abs(p.cx - e.cx) < 48 && Math.abs(p.cy - e.cy) < 40;
      e._pick = J.approach(e._pick || 0, near ? 1 : 0, 0.14);
      if (e._pick < 0.05) return;
      const a = e._pick, X = Math.round(e.cx - cx), y = Math.round(e.y - cy) - 16 + Math.round((1 - a) * 5) + (L.t % 40 < 20 ? 0 : -1);
      ctx.globalAlpha = a;
      chip(ctx, X - 11, y, 'action'); chip(ctx, X + 2, y, 'action2');
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X - 1, y + 1, 3, 7); // the slash between them
      ctx.fillStyle = '#fff6d8'; for (let i = 0; i < 5; i++) ctx.fillRect(X + 1 - (i >> 1), y + 2 + i, 1, 1);
      const sel = outSlotOf(p), ux = sel ? X + 2 : X - 11;
      ctx.fillStyle = '#2a1631'; ctx.fillRect(ux, y + 9, 9, 3);
      ctx.fillStyle = L.t % 16 < 8 ? '#ffffff' : '#ff8a6a'; ctx.fillRect(ux + 1, y + 10, 7, 1);
      ctx.globalAlpha = 1;
    },
  };

  // ======================= 15. SURF BOARD =======================
  POWERS.surf = {
    back(p, ctx, x, y, lay, sc, flip) { if (!p.surfing) A.draw(ctx, 'acc_board_back', x - p.facing * 6 * sc, y - 4 * sc, { flip, scale: sc }); },
    front(p, ctx, x, y, lay, sc, flip) {
      if (!p.surfing) return;
      const bob = Math.round(Math.sin(p.level.t * 0.2) * 1);
      A.draw(ctx, 'acc_board', x + p.facing * 1, y - 1 + bob, { flip, scale: sc });
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + p.facing * 13 - 1, y + 2 + bob, 3, 1); ctx.fillRect(x - p.facing * 14 - 1, y + 2, 2, 1);
    },
  };
})();
