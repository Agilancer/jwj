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
    thunder: 'B: LIGHTNING PIERCES A ROW OF FOES', boomerang: 'B: BOOMERANG - AIM UP OR DOWN', bomb: 'B: LOB A BOMB - BLASTS BRICKS & WALLS',
    grapple: 'B: HOOK A LEDGE - JUMP TO LET GO', drill: 'B: DRILL THROUGH BRICKS - DOWN+B IN AIR TO DIVE', cloud: 'B IN MID-AIR: STAND ON A CLOUD',
    cloak: 'B: PHASE THROUGH FOES FOR A MOMENT', bubble: 'B: BUBBLE UP A FOE - BOUNCE ON BUBBLES', stone: 'DOWN+B OR HOLD B IN AIR: TURN TO STONE',
    gale: 'B: BLOW FOES BACK - BAT SHOTS AWAY', seed: 'B: PLANT A BEANSTALK TO CLIMB', blink: 'B: BLINK AHEAD - EVEN THROUGH THIN WALLS',
    hammer: 'B: SMASH ARMOUR, BRICKS & WALLS', buddy: 'BUDDY FETCHES COINS & PECKS FOES', surf: 'SKIM ACROSS WATER, LAVA & GOO',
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
    }
  }
  J.DroppedPower = DroppedPower;

  // ======================= 1. THUNDER ROD =======================
  class ThunderBolt extends E.Ent {
    constructor(level, x, y, dx, dy, len) {
      super(level, dx ? (dx > 0 ? x : x - len) : x - 6, dy ? y - len : y - 6, dx ? len : 12, dy ? len : 12);
      this.ox = x; this.oy = y; this.dx = dx; this.dy = dy; this.len = len; this.alwaysAwake = true; this.light = Math.min(150, 70 + len * 0.5); this.lightA = 1; this.layer = 'front';
      for (let d = 8; d < len; d += 20) level.particles.add({ x: x + dx * d, y: y + dy * d, life: 12, color: '#fff7c8', size: 1, glow: true, fade: true });
    }
    // the bolt itself lasts 12 frames; its light lingers and fades, so a dark cave stays lit for a moment
    update() { this.t++; this.lightA = this.t < 12 ? 1 : Math.max(0, 1 - (this.t - 12) / 48); if (this.t > 60) this.dead = true; }
    draw(ctx, cx, cy) {
      if (this.t > 11) return;
      const X = Math.round(this.ox - cx), Y = Math.round(this.oy - cy), k = this.t / 12;
      if (this.t < 3) { ctx.fillStyle = 'rgba(255,255,220,0.16)'; ctx.fillRect(0, 0, J.view.w, J.view.h); }
      const seed = this.t >> 1, pass = this.t < 8 ? [['#4a6af0', 2], ['#fff27a', 1], ['#ffffff', 0]] : [['#4a6af0', 1], ['#a8c8ff', 0]];
      if (this.t > 9 && this.t % 2) return;
      for (const [col, fat] of pass) {
        ctx.fillStyle = col;
        let px = 0, po = 0;
        for (let d = 0; d <= this.len; d += 6) {
          const o = d === 0 || d + 6 > this.len ? 0 : Math.round((J.hash(d, seed, 5) - 0.5) * 10 * (1 - k * 0.5));
          // segment from (px, po) to (d, o) in bolt space
          const n = 6;
          for (let i = 0; i <= n; i++) {
            const a = px + (d - px) * i / n, b = po + (o - po) * i / n;
            const sx = X + this.dx * a + (this.dy ? b : 0), sy = Y + this.dy * a + (this.dx ? b : 0);
            ctx.fillRect(Math.round(sx) - fat, Math.round(sy) - fat, 1 + fat * 2, 1 + fat * 2);
          }
          // little forks
          if (fat === 1 && d > 0 && J.hash(d, seed, 9) < 0.3) { const f = J.hash(d, seed, 2) < 0.5 ? -1 : 1; for (let i = 1; i < 6; i++) ctx.fillRect(Math.round(X + this.dx * (d + i) + (this.dy ? (o + f * i) : 0)), Math.round(Y + this.dy * (d + i) + (this.dx ? (o + f * i) : 0)), 1, 1); }
          px = d; po = o;
        }
      }
      // impact star at the far end
      const ex = X + this.dx * this.len, ey = Y + this.dy * this.len, r = this.t < 6 ? 5 - (this.t >> 1) : 1;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(ex - r, ey, r * 2 + 1, 1); ctx.fillRect(ex, ey - r, 1, r * 2 + 1);
    }
  }
  POWERS.thunder = {
    action: true,
    press(p) {
      if (p.cd.thunder > 0) return;
      const L = p.level, room = L.room, up = J.input.held.up && !J.input.held.left && !J.input.held.right;
      p.setCool('thunder', 36); p.castT = 14;
      const dx = up ? 0 : p.facing, dy = up ? -1 : 0;
      const ox = p.cx + (up ? p.facing * 3 : p.facing * 10), oy = p.y + (up ? -4 : 9);
      let len = 0;
      while (len < 176 && !solidAt(room, ox + dx * (len + 4), oy + dy * (len + 4))) len += 4;
      const bolt = L.add(new ThunderBolt(L, ox, oy, dx, dy, len));
      const box = up ? { x: ox - 8, y: oy - len, w: 16, h: len } : { x: dx > 0 ? ox : ox - len, y: oy - 8, w: len, h: 16 };
      const n = strike(L, box, 'thunder', bolt, 1);
      // lightning also sets off whatever block it ends on
      if (len < 176) { const tx = Math.floor((ox + dx * (len + 5)) / TS), ty = Math.floor((oy + dy * (len + 5)) / TS), t = room.tileAt(tx, ty); if (t === T.LUCKY || t === T.LUCKYITEM || t === T.COINBRICK) L.bumpTile(tx, ty, null); }
      for (const e of L.entities) if (e.kind === 'icecube' && !e.dead && J.overlap(box, e)) e.melt();
      L.hitstop(n ? 5 : 2); L.shake(n ? 4 : 2, 8); sfx('thunder');
      L.particles.burst(ox + dx * len, oy + dy * len, 8, { color: ['#ffffff', '#fff27a', '#a8c8ff'], speed: 2.6, life: 16, size: 1, fade: true });
      if (!p.onGround) p.vx -= dx * 0.6;
    },
    front(p, ctx, x, y, lay, sc, flip) { if (p.castT > 0) { const [hx, hy] = hand(p, x, y, sc); A.draw(ctx, 'acc_rod', hx - p.facing * 2, hy + 3, { flip, scale: sc }); if (p.castT > 8) { ctx.fillStyle = '#ffffff'; ctx.fillRect(hx + p.facing * 4 - 1, hy - 5, 3, 3); } } },
  };

  // ======================= 2. BOOMERANG =======================
  class Boomerang extends E.Proj {
    constructor(level, p, ax, ay) { super(level, p.cx + p.facing * 6, p.y + 9, 10, 10); this.kind = 'boomerang'; this.owner = p; this.vx = ax * 6.4; this.vy = ay * 6.4; this.back = false; this.hitSet = new Set(); this.spd = 2; this.alwaysAwake = true; }
    turn() { if (!this.back) { this.back = true; this.hitSet.clear(); this.spd = 1.5; } }
    update() {
      this.t++;
      const L = this.level, p = this.owner;
      if (!alive(p) || this.t > 260) { this.dead = true; return; }
      if (!this.back) {
        this.vx *= 0.945; this.vy *= 0.945;
        if (Math.hypot(this.vx, this.vy) < 1.3) this.turn();
        const tx = Math.floor((this.cx + this.vx) / TS), ty = Math.floor((this.cy + this.vy) / TS), t = L.room.tileAt(tx, ty);
        if (SOLID.has(t)) { if (t === T.LUCKY || t === T.LUCKYITEM || t === T.COINBRICK) L.bumpTile(tx, ty, p); J.audio.play('bump'); L.particles.burst(this.cx, this.cy, 4, { color: ['#ffffff', '#f0b060'], speed: 1.5, life: 10, size: 1 }); this.turn(); this.vx = 0; this.vy = 0; }
      } else {
        const dx = p.cx - this.cx, dy = p.y + p.h * 0.45 - this.cy, d = Math.hypot(dx, dy) || 1;
        this.spd = Math.min(7.2, this.spd + 0.35);
        this.vx = J.lerp(this.vx, dx / d * this.spd, 0.3); this.vy = J.lerp(this.vy, dy / d * this.spd, 0.3);
        if (d < 11) { this.dead = true; sfx('catch'); p.throwT = Math.max(p.throwT, 5); return; }
      }
      this.x += this.vx; this.y += this.vy;
      for (const e of L.entities) {
        if (e.dead || e === this || !J.overlap(this, e)) continue;
        if (e.kind === 'coin') { e.collect(); continue; }
        if (e.kind === 'item' && !e.emerge) { e.pulled = true; continue; }
        if (e.enemy && !e.dying && !this.hitSet.has(e)) { this.hitSet.add(e); if (hitEnemy(e, 'boomerang', this, 1) !== 'pass') { L.hitstop(2); L.particles.burst(this.cx, this.cy, 5, { color: ['#ffffff', '#ffe27a'], speed: 2, life: 12, size: 1, fade: true }); } }
      }
      if (this.t % 2 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 9, color: this.t % 4 ? '#f0b060' : '#ffffff', size: 1, fade: true });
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
      const ay = inp.held.up ? -1 : inp.held.down ? 1 : 0;
      const ax = ay ? p.facing * 0.5 : p.facing, n = Math.hypot(ax, ay);
      p.throwT = 14; L.add(new Boomerang(L, p, ax / n, ay / n)); sfx('boomerang');
    },
    back(p, ctx, x, y, lay, sc, flip) { if (!p.level.entities.some((e) => e.kind === 'boomerang' && !e.dead)) A.draw(ctx, 'boom0', x - p.facing * 7 * sc, y - 8 * sc, { flip: !flip, scale: sc }); },
  };

  // ======================= 3. BOMB BAG =======================
  class Blast extends E.Ent {
    constructor(level, x, y, R) {
      super(level, x - R, y - R, R * 2, R * 2); this.R = R; this.alwaysAwake = true; this.light = R * 3; this.lightA = 1; this.layer = 'front';
      const L = level, room = L.room;
      for (const e of L.entities) {
        if (e.dead) continue;
        const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y) - Math.max(e.w, e.h) / 2;
        if (d > R) continue;
        if (e.enemy && !e.dying) hitEnemy(e, 'bomb', this, e.isBoss ? 1 : 2);
        else if (e.kind === 'icecube') e.melt();
        else if (e.enemyShot) e.dead = true;
      }
      const tx0 = Math.floor(x / TS), ty0 = Math.floor(y / TS);
      for (let ty = ty0 - 2; ty <= ty0 + 2; ty++) for (let tx = tx0 - 2; tx <= tx0 + 2; tx++) if (Math.hypot(tx * TS + 8 - x, ty * TS + 8 - y) <= R + 2) smash(L, tx, ty);
      L.shake(6, 16); L.hitstop(4); sfx('explode'); if (J.haptic) J.haptic(30);
      L.particles.burst(x, y, 18, { color: ['#ffffff', '#ffd060', '#ff7a1e', '#ff4a1a'], speed: 4.2, life: 26, size: 2, fade: true, drag: 0.9, glow: true });
      L.particles.burst(x, y, 10, { color: ['#5a5272', '#8a84a4', '#3a3350'], speed: 1.6, life: 44, size: 3, fade: true, shrink: true, g: -0.03, drag: 0.94 });
      L.particles.add({ type: 'ring', x, y, r0: 6, r1: R + 10, life: 14, color: '#ffffff' });
    }
    update() { this.t++; this.lightA = Math.max(0, 1 - this.t / 30); if (this.t > 30) this.dead = true; }
    // a cluster of shaded fire puffs: white flash -> yellow -> orange -> red rims -> grey smoke that drifts up
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy), t = this.t, R = this.R;
      if (t < 2) { ctx.fillStyle = 'rgba(255,240,200,0.22)'; ctx.fillRect(0, 0, J.view.w, J.view.h); }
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
      J.phys.moveX(this, L.room, L); if (this.hitWall) { this.vx = -pvx * 0.5; J.audio.play('bump'); }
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
  const grappleMode = (p, up) => ({
    name: 'grapple', st: 'fly', t: 0, len: 0, hx: p.cx + p.facing * 4, hy: p.y + 4,
    dx: up ? 0 : p.facing * 0.7071, dy: up ? -1 : -0.7071, spd: 2, stuck: 0, ent: null,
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
          const tx = Math.floor(m.hx / TS), ty = Math.floor(m.hy / TS), t = room.tileAt(tx, ty);
          let hit = SOLID.has(t) || t === T.ONEWAY;
          if (!hit) for (const s of L.solids) if (!s.dead && (s.solid || s.platform) && m.hx >= s.x && m.hx <= s.x + s.w && m.hy >= s.y && m.hy <= s.y + s.h) { hit = true; m.ent = s; m.ex = m.hx - s.x; m.ey = m.hy - s.y; break; }
          if (hit) {
            m.st = 'reel'; m.t = 0; sfx('latch'); L.hitstop(2);
            L.particles.burst(m.hx, m.hy, 6, { color: ['#ffffff', '#e8e8f8', '#ffe27a'], speed: 1.8, life: 12, size: 1 });
            if (t === T.LUCKY || t === T.LUCKYITEM) L.bumpTile(tx, ty, pl);
          } else if (m.len >= 124 || m.hy < -8) { m.st = 'miss'; m.t = 0; }
        }
      } else if (m.st === 'miss') {
        m.len -= 12; const ox = pl.cx + pl.facing * 4, oy = pl.y + 4; m.hx = ox + m.dx * m.len; m.hy = oy + m.dy * m.len;
        pl.vy = Math.min(pl.vy + K.G_DOWN, K.MAX_FALL); J.phys.moveX(pl, room, L); J.phys.moveY(pl, room, L);
        if (m.len <= 4) return false;
      } else {
        if (m.ent) { if (m.ent.dead) return false; m.hx = m.ent.x + m.ex; m.hy = m.ent.y + m.ey; }
        const ax = pl.cx, ay = pl.y + 4, dx = m.hx - ax, dy = m.hy - ay, d = Math.hypot(dx, dy) || 1;
        if (J.input.pressed.jump) { // let go, keeping the swing's momentum
          if (m.st === 'hang') { pl.vy = -5.2; pl.vx = pl.facing * 1.2; } else { pl.vy = Math.min(pl.vy * 0.85, -3.4); pl.vx *= 0.85; }
          pl.jumpHeld = true; J.audio.play('jump'); pl.sqx = 0.8; pl.sqy = 1.2; return false;
        }
        if (m.st === 'reel') {
          m.spd = Math.min(7.2, m.spd + 0.8);
          pl.vx = dx / d * m.spd; pl.vy = dy / d * m.spd;
          const bx = pl.x, by = pl.y;
          J.phys.moveX(pl, room, L); const wall = pl.hitWall;
          pl.vy = dy / d * m.spd; J.phys.moveY(pl, room, L);
          if (Math.hypot(pl.x - bx, pl.y - by) < 0.8) m.stuck++; else m.stuck = 0;
          if (d < 13 || m.stuck > 3 || m.t > 70) {
            // arrive: fling on past the hook when there is room, otherwise hang from it
            if (!pl.hitCeil && !wall && m.stuck <= 3 && dy < -4) { pl.vx = dx / d * m.spd * 0.8; pl.vy = Math.min(dy / d * m.spd * 0.85, -3.2); pl.jumpHeld = false; return false; }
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
      if (pl.onGround && m.st !== 'fly') return m.st === 'reel' && m.t < 4;
      return true;
    },
    pose(pl) { return this.st === 'fly' || this.st === 'miss' ? poseOr('cast', 'throw') : poseOr('hang', 'jump'); },
    end(pl) { pl.setCool('grapple', 14); },
  });
  POWERS.grapple = {
    action: true,
    cool: (p) => ((p.grapN || 0) >= 2 ? 1 : p.cd.grapple > 0 ? p.cd.grapple / p.cdMax.grapple : 0),
    ground(p) { p.grapN = 0; },
    press(p) {
      if (p.cd.grapple > 0 || (p.grapN || 0) >= 2 || p.mode) return;
      p.grapN = (p.grapN || 0) + 1;
      p.setMode(grappleMode(p, J.input.held.up));
      sfx('hook');
    },
    front(p, ctx, x, y, lay, sc) {
      const m = p.mode; if (!m || m.name !== 'grapple') return;
      const L = p.level, hx = Math.round(m.hx - L.cam.ix), hy = Math.round(m.hy - L.cam.iy), ax = x + p.facing * 4, ay = y - (p.h - 4);
      ctx.fillStyle = '#2a1631'; pxLine(ctx, ax, ay + 1, hx, hy + 1);
      ctx.fillStyle = '#e8c08a'; pxLine(ctx, ax, ay, hx, hy);
      ctx.fillStyle = '#9a6a44'; pxLine(ctx, ax, ay, hx, hy, 4);
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.round(Math.atan2(m.dy, m.dx) / (Math.PI / 4)) * Math.PI / 4);
      const d = A.defs.hook; ctx.drawImage(A.get('hook', '', false), -d.ax, -d.ay); ctx.restore();
      void sc;
    },
  };

  // ======================= 5. DRILL MITTS =======================
  const drillSparks = (L, x, y, dir) => L.particles.burst(x, y, 3, { color: ['#ffffff', '#ffe27a', '#ffc060'], speed: 2.6, angle: dir > 0 ? Math.PI : 0, spread: 1.4, life: 10, size: 1, glow: true });
  const drillMode = (p, air) => ({
    name: 'drill', t: air ? 13 : 20, dir: p.facing, seen: new Set(), air,
    update(pl) {
      const L = pl.level, room = L.room, m = this;
      if (m.t-- <= 0) return false;
      pl.armorT = 3; pl.facing = m.dir;
      pl.vx = m.dir * 4.9; pl.vy = m.air ? 0 : Math.min(pl.vy + K.G_DOWN, K.MAX_FALL);
      J.phys.moveX(pl, room, L);
      if (pl.hitWall && pl.wallTile) {
        // chew through every breakable tile of the wall face; anything else stops the drill
        const tx = pl.wallTile.tx; let open = true, any = false;
        for (let ty = Math.floor(pl.y / TS); ty <= Math.floor((pl.y + pl.h - 0.01) / TS); ty++) { if (!SOLID.has(room.tileAt(tx, ty))) continue; if (smash(L, tx, ty)) any = true; else open = false; }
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
        else { const ty = Math.floor((pl.bottom + 2) / TS); for (let tx = Math.floor(pl.x / TS); tx <= Math.floor((pl.x + pl.w - 0.01) / TS); tx++) { const t = room.tileAt(tx, ty); if (!SOLID.has(t) && t !== T.ONEWAY) continue; if (smash(L, tx, ty)) any = true; else open = false; } }
        if (any && open) { pl.onGround = false; L.hitstop(2); return true; }
        // touchdown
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
      p.setMode(drillMode(p, !p.onGround)); sfx('drill'); p.level.shake(2, 6);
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
    constructor(level, x, y) { super(level, x - 14, y, 28, 8); this.kind = 'cloudplat'; this.platform = true; this.alwaysAwake = true; this.life = 190; this.dx = 0; this.dy = 0; }
    update() {
      this.t++;
      const p = this.p;
      this.stood = p.onGround && p.ground === this;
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
      L.add(new CloudPlat(L, p.cx, p.bottom + 2));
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
      p.ghostT = 90; p.setCool('cloak', 90 + 240); sfx('cloak'); L.hitstop(2);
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
  const stoneMode = () => ({
    name: 'stone', t: 0,
    update(pl) {
      const L = pl.level, room = L.room, m = this;
      m.t++;
      if (!pl.kindHeld('stone') && m.t > 10) return false;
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
      pl.stoneOn = false; pl.iframes = Math.max(pl.iframes, 16); pl.setCool('stone', 10); sfx('unstone');
      for (let k = 0; k < 6; k++) L.particles.add({ type: 'debris', x: pl.cx + J.rr(-5, 5), y: pl.y + J.rr(2, pl.h - 2), vx: J.rr(-1.6, 1.6), vy: J.rr(-3, -1), g: 0.3, life: 30, color: '#a6a2b6', color2: '#54506a' });
    },
  });
  POWERS.stone = {
    action: true,
    press(p) {
      if (p.mode || p.cd.stone > 0) return;
      if (p.onGround && !J.input.held.down) return; // on the ground it needs DOWN, so B alone never roots Jamie by accident
      p.setMode(stoneMode()); p.stoneOn = true; sfx('stone'); p.level.hitstop(2);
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
      for (const e of L.entities) {
        if (e.dead || e === this || !J.overlap(this, e)) continue;
        if (e.enemyShot) { e.dead = true; L.add(new Reflected(L, e, this.dir)); sfx('reflect'); L.particles.add({ type: 'ring', x: e.cx, y: e.cy, r0: 2, r1: 10, life: 8, color: '#ffffff' }); continue; }
        if (e.kind === 'coin' && e.loose) { e.vx = this.dir * 2; continue; }
        if (!e.enemy || e.dying || e.isBoss) continue;
        if (!this.first.has(e)) {
          this.first.add(e);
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
      L.add(new Gust(L, p)); sfx('gale'); L.shake(2, 8);
      L.particles.burst(p.cx + p.facing * 10, p.y + 9, 14, { color: ['#ffffff', '#b0ffe0', '#d8d8e8'], speed: 5, speedMin: 2, angle: p.facing > 0 ? 0 : Math.PI, spread: 0.7, life: 16, size: 1, fade: true, drag: 0.94 });
      if (!p.onGround && !p.galeHop && !p.swimming) { p.galeHop = true; p.vy = Math.min(p.vy, -3.7); p.vx -= p.facing * 1.7; p.jumpHeld = false; }
      else p.vx -= p.facing * 0.7;
    },
    front(p, ctx, x, y, lay, sc, flip) { if (p.castT > 0) { const [hx, hy] = hand(p, x, y, sc); A.draw(ctx, 'acc_horn', hx - p.facing * 3, hy + 1, { flip, scale: sc }); } },
  };

  // ======================= 11. SEED POUCH =======================
  class Beanstalk extends E.Ent {
    constructor(level, tx, ty) { super(level, tx * TS, ty * TS, 16, 16); this.kind = 'beanstalk'; this.tx = tx; this.ty0 = ty; this.len = 0; this.tiles = []; this.layer = 'back'; this.alwaysAwake = true; this.max = 5; this.wither = 0; }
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
      if (this.len < this.max && this.t % 5 === 0) {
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
      if (this.ground || !(SOLID.has(under) || under === T.ONEWAY) || under === T.SPIKES || here !== T.EMPTY) { L.particles.burst(this.cx, this.cy, 5, { color: ['#c8955a', '#9a6a44'], speed: 1.4, life: 14, size: 1 }); sfx('fizzle'); return; }
      // at most two stalks stand in a room: the oldest withers
      const stalks = L.entities.filter((e) => e.kind === 'beanstalk' && !e.dead && !e.wither);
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
        // solid entities (ice cubes, gates) are never crossed
        if (ok) for (const s of L.solids) if (s.solid && !s.dead && s.y < p.y + p.h && s.y + s.h > p.y && s.x + s.w > Math.min(p.x, nx) && s.x < Math.max(p.x, nx) + p.w) { ok = false; break; }
        if (ok) { best = d; break; }
      }
      if (best < 8) { sfx('fizzle'); p.setCool('blink', 10); L.particles.burst(p.cx + dir * 6, p.y + 10, 4, { color: ['#e0a0ff', '#ffffff'], speed: 1, life: 10, size: 1 }); return; }
      const poseName = p.pickPose(), ox = p.cx, oy = p.bottom;
      p.after.length = 0;
      for (const f of [0, 0.34, 0.67]) p.after.push({ x: ox + dir * best * f, y: oy, pose: poseName, flip: dir < 0, t: Math.round((1 - f) * 5), color: f ? '#c0ffff' : '#e0a0ff' });
      L.particles.burst(ox, p.y + p.h / 2, 10, { color: ['#e0a0ff', '#a040e0', '#ffffff'], speed: 2, life: 18, size: 2, fade: true, drag: 0.9 });
      p.x += dir * best;
      if (!p.onGround) { p.blinkUsed = true; p.vy = Math.min(p.vy, 0) * 0.5 - 0.6; }
      p.vx = dir * Math.max(Math.abs(p.vx), 1.6);
      p.armorT = 10; p.setCool('blink', 22); p.sqx = 0.7; p.sqy = 1.3;
      sfx('blink'); L.hitstop(2);
      for (let k = 0; k < 8; k++) L.particles.add({ x: ox + dir * best * (k / 8) + J.rr(-2, 2), y: p.y + J.rr(2, p.h - 2), vx: dir * 0.8, life: 14 + k, color: J.pick(['#c0ffff', '#e0a0ff', '#ffffff']), size: 1, fade: true, glow: true });
      L.particles.add({ type: 'ring', x: p.cx, y: p.y + p.h / 2, r0: 14, r1: 3, life: 8, color: '#c0ffff' });
    },
    front(p, ctx, x, y, lay, sc) { ctx.fillStyle = p.level.t % 40 < 20 ? '#e0a0ff' : '#c0ffff'; ctx.fillRect(x + p.facing * 1 * sc - 1, y + (lay.neckY + 4) * sc, 2 * sc, 2 * sc); ctx.fillStyle = '#ffffff'; ctx.fillRect(x + p.facing * 1 * sc - 1, y + (lay.neckY + 4) * sc, sc, sc); },
  };

  // ======================= 13. MIGHTY HAMMER =======================
  class HammerWave extends E.Ent {
    constructor(level, x, y, dir) { super(level, x - 8, y - 12, 16, 12); this.dir = dir; this.vx = dir * 3.4; this.alwaysAwake = true; this.seen = new Set(); this.life = 24; }
    update() {
      this.t++; const L = this.level, room = L.room;
      this.x += this.vx;
      const tx = Math.floor((this.cx + this.dir * 7) / TS);
      if (this.t > this.life || SOLID.has(room.tileAt(tx, Math.floor(this.cy / TS))) || !J.phys.groundAhead(room, this.cx, this.y + this.h + 2)) { this.dead = true; return; }
      strike(L, this, 'hammer', this, 1, this.seen);
      if (this.t % 2 === 0) { L.particles.add({ type: 'debris', x: this.cx, y: this.y + this.h - 2, vx: -this.dir * J.rr(0.2, 1), vy: J.rr(-3.2, -1.6), g: 0.3, life: 22, color: '#c8b8a8', color2: '#5e3a24' }); L.dust(this.cx, this.y + this.h, 1); }
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy), k = 1 - this.t / this.life, h = Math.round(4 + k * 8);
      ctx.fillStyle = '#2a1631'; ctx.fillRect(X - 5, Y - h - 1, 10, h + 1);
      ctx.fillStyle = '#fff6e0'; ctx.fillRect(X - 4, Y - h, 8, h);
      ctx.fillStyle = '#e8dcc8'; ctx.fillRect(X - 4 + (this.dir > 0 ? 0 : 5), Y - h, 3, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 2, Y - h - 3 - (this.t % 3), 2, 2);
    }
  }
  function hammerStrike(p) {
    const L = p.level, room = L.room, dir = p.facing;
    const box = { x: dir > 0 ? p.cx - 2 : p.cx - 30, y: p.y - 12, w: 32, h: p.h + 16 };
    let n = 0;
    for (const e of L.entities) { if (!e.enemy || e.dead || e.dying || e.flatT > 0 || !J.overlap(box, e)) continue; if (hitEnemy(e, 'hammer', p, e.isBoss ? 2 : 3) !== 'pass') n++; }
    for (const e of L.entities) if (e.kind === 'icecube' && !e.dead && J.overlap(box, e)) e.melt();
    // bricks and cracked walls ahead: up to two tiles deep, the height of the swing
    let broke = 0;
    const c0 = Math.floor((p.cx + dir * (p.w / 2 + 2)) / TS);
    for (let i = 0; i < 2; i++) {
      const tx = c0 + dir * i; let blocked = false;
      for (let ty = Math.floor((p.y - 8) / TS); ty <= Math.floor((p.y + p.h - 0.01) / TS); ty++) { const t = room.tileAt(tx, ty); if (!SOLID.has(t)) continue; if (smash(L, tx, ty)) broke++; else blocked = true; }
      if (blocked) break;
    }
    const hx = p.cx + dir * 20, hy = p.onGround ? p.bottom : p.y + p.h * 0.7;
    J.audio.play('pound'); L.shake(n || broke ? 6 : 4, 14); L.hitstop(n ? 6 : broke ? 4 : 2);
    L.particles.add({ type: 'ring', x: hx, y: hy - 2, r0: 3, r1: 18, life: 10, color: '#ffffff' });
    L.particles.burst(hx, hy - 2, 10, { color: ['#ffffff', '#ffe27a', '#e0e0f0'], speed: 3.2, angle: -Math.PI / 2, spread: 2.4, life: 18, size: 1, fade: true });
    if (p.onGround) { L.add(new HammerWave(L, hx, p.bottom, dir)); L.dust(hx - 6, p.bottom, 4, -1); L.dust(hx + 6, p.bottom, 4, 1); }
    else p.vy = Math.min(p.vy, -1.5);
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
      if (s > 17) A.draw(ctx, 'hm_up', x - f * 3 * sc, y - 17 * sc, { flip, scale: sc });
      else if (s > 14) A.draw(ctx, 'hm_diag', x + f * 3 * sc, y - 14 * sc, { flip, scale: sc });
      else {
        A.draw(ctx, 'hm_down', x + f * 5 * sc, y - (s > 10 ? 4 : 5) * sc, { flip, scale: sc });
        if (s > 9) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = (s - 9) / 6; for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + f * (i / 8) * 1.7; ctx.fillRect(Math.round(x + f * 4 + Math.cos(a) * 20 * f * f), Math.round(y - 12 + Math.sin(a) * 20), 2, 2); } ctx.globalAlpha = 1; }
      }
    },
  };

  // ======================= 14. BUDDY BIRD =======================
  class Buddy extends E.Ent {
    constructor(level, p) { super(level, p.cx - p.facing * 14 - 5, p.y - 12, 10, 8); this.kind = 'buddy'; this.owner = p; this.alwaysAwake = true; this.st = 'follow'; this.dirF = p.facing; this.peckT = 120; this.target = null; this.stT = 0; this.layer = 'front'; }
    update() {
      this.t++; this.stT++;
      const L = this.level, p = this.owner;
      if (!p.has('buddy') || p.buddy !== this) { this.dead = true; L.particles.burst(this.cx, this.cy, 8, { color: ['#3a8ee8', '#8ee0ff', '#ffffff'], speed: 1.6, life: 20, size: 2, fade: true, g: 0.05 }); return; }
      if (p.state === 'win') { // circles over Jamie's head while he celebrates
        const a = this.t * 0.09, tx = p.cx + Math.cos(a) * 16, ty = p.y - 14 + Math.sin(a * 2) * 4;
        this.vx = J.clamp((tx - this.cx) * 0.2, -4, 4); this.vy = J.clamp((ty - this.cy) * 0.2, -4, 4); this.x += this.vx; this.y += this.vy;
        if (Math.abs(this.vx) > 0.2) this.dirF = J.sign(this.vx);
        if (this.t % 50 === 0) sfx('chirp');
        return;
      }
      if (!alive(p)) { this.y += Math.sin(this.t * 0.2) * 0.3; return; }
      if (this.peckT > 0) this.peckT--;
      let tx = p.cx - p.facing * 15, ty = p.y - 9 + Math.sin(this.t * 0.11) * 3, spd = 0.14, maxV = 5;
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
      if (this.st === 'fetch' || this.st === 'peck') {
        const e = this.target;
        if (!e || e.dead || e.dying || this.stT > 70 || Math.hypot(e.x + e.w / 2 - p.cx, e.y + e.h / 2 - p.y) > 150) { this.st = 'follow'; if (this.target && this.st === 'peck') this.peckT = 60; this.target = null; }
        else {
          tx = e.x + e.w / 2; ty = e.y + e.h / 2;
          const dx = tx - this.cx, dy = ty - this.cy, d = Math.hypot(dx, dy) || 1, v = this.st === 'peck' ? Math.min(5.2, 1.5 + this.stT * 0.35) : 3.4;
          this.vx = dx / d * v; this.vy = dy / d * v; this.x += this.vx; this.y += this.vy;
          if (Math.abs(this.vx) > 0.3) this.dirF = J.sign(this.vx);
          if (d < 8 + (this.st === 'peck' ? Math.max(e.w, e.h) / 2 : 0)) {
            if (this.st === 'fetch') { if (e.kind === 'coin') e.collect(); else e.pulled = true; sfx('chirp'); }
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
  J.hudSlots = {
    width: 2 * SW + 6,
    draw(ctx, L, x0, y0) {
      const p = L.player, ui = J.ui, t = L.t;
      if (!p.hudCool) { p.hudCool = [0, 0]; p.hudReady = [-99, -99]; }
      for (let i = 0; i < 2; i++) {
        const kind = p.powers[i], fx = p.slotFx[i], dt = fx ? t - fx.t : 999;
        let x = x0 + i * (SW + 6);
        const y = y0;
        let edge = kind ? '#c8b8e8' : '#5e4e78', fill = kind ? 'rgba(28,16,44,0.74)' : 'rgba(28,16,44,0.38)';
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
          A.draw(ctx, J.POWER_ICON[kind], ix + IC / 2 + ox, iy + IC + oy, dt < 4 && fx.kind === 'gain' ? { sil: '#ffffff' } : {});
          if (frac > 0) sweep(ctx, ix, iy, frac);
          if (t - p.hudReady[i] < 8) { ctx.fillStyle = '#ffffff'; const k = t - p.hudReady[i]; ctx.fillRect(ix - 1 + k, iy - 1, 2, 1); ctx.fillRect(ix + IC - 1 - k, iy + IC, 2, 1); }
        }
        // pickup sparkles / the old icon tumbling out
        if (fx && fx.kind === 'gain' && dt < 14) {
          ctx.fillStyle = dt % 4 < 2 ? '#ffffff' : '#ffe27a';
          const r = 8 + dt;
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; ctx.fillRect(Math.round(x + SW / 2 + Math.cos(a) * r), Math.round(y + SW / 2 + Math.sin(a) * r), 2, 2); }
        }
        if (fx && fx.icon && dt < 34) {
          const k = dt;
          if (k % 4 < 3) A.draw(ctx, J.POWER_ICON[fx.icon], Math.round(ix + IC / 2 + k * 0.8), Math.round(iy + IC - k * 2.4 + k * k * 0.11), { alpha: Math.max(0.2, 1 - k / 34) });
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
