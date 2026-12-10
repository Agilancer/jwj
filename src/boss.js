'use strict';
/* Bosses: the shared J.Boss base class (intro beat, damage flow incl. hitByPower, telegraph and
   impact helpers, phase-change beat, staged defeat), King Grumble (Level 5) and Baron Gloomhorn
   (Level 10). Sprites and their named marks (crown, horn, mouth...) live in src/art_bosses.js. */
(() => {
  const TS = J.TILE;
  const { SOLID, T } = J.tiles;
  const A = J.art;
  const alive = (p) => p.state !== 'dead' && p.state !== 'win' && p.state !== 'door';
  const mark = (frame, k) => { const m = J.bossMarks && J.bossMarks[frame]; return m ? m[k] : null; };
  J.BOSS_ARENAS = J.BOSS_ARENAS || {};

  // attack abilities -> damage dealt to a boss that is open to it (see hitByPower)
  const POWER_DMG = { fire: 1, ice: 1, yoyo: 1, thunder: 1, boomerang: 1, bomb: 1, hammer: 2, drill: 1, stone: 1, buddy: 1, dash: 1 };
  const NO_DMG = new Set(['gale', 'bubble']); // pushes and traps: a boss just shrugs them off

  // first solid (or one-way) surface at or below y in the column of x, in px (null if none)
  const groundAt = (room, x, y) => {
    const tx = Math.floor(x / TS);
    for (let ty = Math.max(0, Math.floor(y / TS)); ty < room.h; ty++) {
      const t = room.tileAt(tx, ty);
      if (SOLID.has(t) || t === T.ONEWAY) return ty * TS;
    }
    return null;
  };
  J.bossGroundAt = groundAt;

  // Screen-space overlay drawn above Jamie: cinematic bars (intro, defeat) and colour flashes.
  class BossFx extends J.Ent {
    constructor(level, boss) { super(level, 0, 0, 1, 1); this.boss = boss; this.layer = 'front'; this.alwaysAwake = true; this.bars = 0; this.fa = 0; this.fc = '#ffffff'; }
    flash(color, a) { if (!J.save.opts.shake) a *= 0.5; a *= J.flashK ? J.flashK() : 1; if (a >= this.fa) { this.fc = color; this.fa = a; } }
    update() {
      this.t++;
      const b = this.boss;
      this.bars = J.approach(this.bars, b.cinematic && !b.dead ? 1 : 0, 0.05);
      if ((b.dead || b.level.boss !== b) && this.bars <= 0 && this.fa <= 0) this.dead = true;
    }
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h;
      if (this.fa > 0) { // decays per drawn frame, so a flash never lingers through a long hit-stop
        ctx.globalAlpha = Math.min(0.75, this.fa); ctx.fillStyle = this.fc; ctx.fillRect(0, 0, vw, vh); ctx.globalAlpha = 1;
        this.fa = Math.max(0, this.fa - 0.06);
      }
      if (this.bars > 0) {
        const h = Math.round(J.ease.inOutSine(this.bars) * 18);
        ctx.fillStyle = '#0c0612'; ctx.fillRect(0, 0, vw, h); ctx.fillRect(0, vh - h, vw, h);
        ctx.fillStyle = '#3a1c40'; ctx.fillRect(0, h, vw, 1); ctx.fillRect(0, vh - h - 1, vw, 1);
      }
    }
  }

  class Boss extends J.Ent {
    constructor(level, x, y, w, h) {
      super(level, x + 8 - w / 2, y + 16 - h, w, h);
      this.enemy = true; this.isBoss = true; this.alwaysAwake = true; this.awake = true;
      this.mode = 'wait'; this.mt = 0; this.dir = -1; this.flash = 0; this.iframes = 0;
      this.dying = false;
      this.cardAt = 0;          // intro frame on which the name card appears (0 = at once)
      this.variant = '';        // palette variant (rage colours)
      this.cinematic = false;   // letterbox bars (intro and defeat)
      this.ghosts = [0, 1, 2, 3].map(() => ({ f: null, x: 0, y: 0, flip: false })); this.gi = 0;
      this.deathJit = 0; this.deathAlpha = 1; this.deflectT = 0;
      this.misses = {}; this.hinted = {}; this.winKey = null; this.winHp = 0; // punish-window hints
      this.popT = 0;            // white "pop" halo frames (defeat blasts)
      this.debris = ['bdeb_chunk1', 'bdeb_chunk2']; // sprites flung by blasts (subclasses: shell, armour, crown...)
      this.debrisVariant = '';
    }
    setMode(m) { this.mode = m; this.mt = 0; }
    facePlayer() { this.dir = this.p.cx < this.cx ? -1 : 1; }
    fall() { this.vy = Math.min(this.vy + 0.35, 7); J.phys.moveY(this, this.level.room, this.level); }
    // A retry (the 2nd and later attempts in one level visit) respawns Jamie by the arena door: the
    // level checkpoint the fight left in this room (fight: true) marks it. A retry gets no name
    // card and no roar, and the boss is active within 40 frames of the respawn: the wait ends at
    // once and every intro checks this.retry to cut itself short. Read before the first startIntro.
    get retry() {
      if (this._retry === undefined) { const c = this.level.checkpoint, r = this.room || this.level.room; this._retry = !!(c && c.fight && r && c.room === r.name); }
      return this._retry;
    }
    // the checkpoint a fight sets when it begins (and at each phase): by the arena door
    arenaCheckpoint(extra) {
      const L = this.level, room = this.room || L.room, d = room.doors && room.doors[0];
      const at = d ? { x: d.x * TS + 8 + 22, y: (d.y + 1) * TS } : { x: TS * 3 + 8, y: this.y + this.h };
      L.checkpoint = Object.assign({ room: room.name, x: at.x, y: at.y, fight: true }, extra || {});
      return L.checkpoint;
    }
    startIntro() {
      const L = this.level;
      L.boss = this; L.bossMode = true;
      if (!this.cardAt && !this.retry) L.bossCard = { name: this.name, sub: this.sub, t: 0 };
      // (bfx, not fx: Phantasmo and Velscour use fx for a position of their own; a number there
      // used to crash every hit and defeat with 'fx.flash is not a function')
      if (!this.bfx) { this.bfx = new BossFx(L, this); L.add(this.bfx); }
      J.audio.playSong('boss');
      this.setMode('intro');
    }
    // the name card slams in on the boss's roar (subclasses set cardAt)
    showCard() {
      const L = this.level;
      if (this.retry) return;
      L.bossCard = { name: this.name, sub: this.sub, t: 8 };
      if (this.bfx) this.bfx.flash('#ffffff', 0.35);
    }
    // generic per-frame flow; subclasses implement act() and contact()
    update() {
      this.t++; this.mt++;
      if (this.flash > 0) this.flash--;
      if (this.iframes > 0) this.iframes--;
      if (this.deflectT > 0) this.deflectT--;
      const L = this.level;
      if (L.bossCard) { L.bossCard.t++; if (L.bossCard.t > 150) L.bossCard = null; }
      this.cinematic = this.mode === 'intro' || this.mode === 'dead';
      if (this.mode === 'wait') {
        this.fall();
        if (this.retry && this.level.checkpoint.beaten) { this.dead = true; this.spawnGoal(); return; } // beaten already, Jamie died before the bell
        if (this.retry || this.p.cx > this.level.room.pxW * 0.12 || this.t > 40) this.startIntro();
        return;
      }
      if (this.mode === 'intro' && this.cardAt && this.mt === this.cardAt && L.boss === this) this.showCard();
      if (this.mode === 'dead') { this.updateDeath(); return; }
      this.act();
      this.contact();
    }
    // ---------------- damage ----------------
    isVulnerable() { return !!this.vulnerable; }
    // Attack abilities (Jamie's fireballs, yo-yo, thunder, bombs, hammer...) reach a boss here.
    // They deal their damage only while the boss is open to a stomp (its punish window), with the
    // same short invulnerability after each hit; otherwise they glance off. Returns true on damage.
    hitByPower(kind, dmg = POWER_DMG[kind] || 1, src = null) {
      this.powerSrc = src;
      if (this.dying || this.dead || this.mode === 'wait' || this.mode === 'intro' || this.mode === 'dead') return false;
      if (NO_DMG.has(kind) || dmg <= 0) { this.deflect(kind, false); return false; }
      if (this.immuneTo && this.immuneTo(kind)) { this.deflect(kind, true); return false; }
      if (this.iframes > 0 || !this.isVulnerable()) { this.deflect(kind, false); return false; }
      this.takeHit(Math.max(1, Math.round(dmg)), kind);
      return true;
    }
    deflect(kind, immune) {
      if (this.deflectT > 0) return;
      this.deflectT = 8;
      const L = this.level, o = this.powerSrc && this.powerSrc.w !== undefined ? this.powerSrc : this.p;
      const x = J.clamp(o.x + o.w / 2, this.x, this.x + this.w), y = J.clamp(o.y + o.h / 2, this.y, this.y + this.h);
      J.audio.play('bump');
      L.particles.burst(x, y, 6, { color: immune ? ['#ffd860', '#ff7a1e', '#ffffff'] : ['#ffffff', '#fff0a0'], speed: 2.2, life: 12, size: 1, fade: true });
      L.particles.add({ type: 'ring', x, y, r0: 1, r1: 7, life: 8, color: '#ffffff' });
      if (immune && !this.saidImmune) { this.saidImmune = true; L.popText(this.cx, this.y - 6, 'NO EFFECT!', '#ffd27a'); }
    }
    hit(kind, src) {
      // stomps reach bosses through stompCheck; attack abilities route to hitByPower
      if (POWER_DMG[kind] || NO_DMG.has(kind)) return this.hitByPower(kind, undefined, src) ? 'hit' : 'block';
      return 'block';
    }
    // stomp helper; returns true if the player bounced on us
    stompCheck(vulnerable) {
      const p = this.p, L = this.level;
      if (!alive(p) || !J.overlap(this, p)) return false;
      const above = (p.vy > 0 || p.poundT > 0) && p.prevBottom <= this.y + 10 + Math.max(0, p.vy - 3);
      if (!above) return false;
      const scoring = vulnerable && this.iframes === 0;
      if (!scoring) p.stompChain = 0; // bouncing on an armoured head scores, but never chains into 1UPs
      J.stompBounce(p, L, this.cx, this.y);
      p.vy = -7; p.x += J.sign(p.cx - this.cx) * 2;
      if (scoring) this.takeHit(1, 'stomp');
      else { J.audio.play('bump'); L.particles.burst(p.cx, p.bottom, 6, { color: ['#ffffff', '#ffe27a'], speed: 2, life: 14, size: 1 }); }
      return true;
    }
    takeHit(dmg = 1, kind = 'stomp') {
      const L = this.level;
      this.hp = Math.max(0, this.hp - dmg); this.flash = 40; this.iframes = 50; this.impactF = 4;
      J.audio.play('bosshit'); L.hitstop(10); L.shake(5, 16);
      const x = kind === 'stomp' ? this.p.cx : this.cx, y = kind === 'stomp' ? this.y + 4 : this.cy;
      L.particles.burst(x, y, 20, { color: ['#ffffff', '#ffe27a', this.hurtColor || '#d6a8ff'], speed: 3.5, life: 30, size: 2, fade: true });
      L.particles.add({ type: 'ring', x, y, r0: 4, r1: 34, life: 16, color: '#ffffff' });
      L.particles.add({ type: 'ring', x, y, r0: 2, r1: 20, life: 12, color: this.hurtColor || '#d6a8ff' });
      for (let i = 0; i < 5; i++) L.particles.add({ type: 'sprite', sprite: 'boss_star2', x: x + J.rr(-6, 6), y: y - 2, vx: J.rr(-2.2, 2.2), vy: J.rr(-3.5, -1.5), g: 0.18, life: 26, fade: true });
      if (this.bfx) this.bfx.flash('#ffffff', 0.2);
      if (this.hp <= 0) this.defeat(); else this.onHit(kind);
    }
    onHit() {}
    // ---------------- punish-window hints ----------------
    // Text is a last resort: a window's hint only shows (once) when it opens after the player has
    // let that same window pass twice without landing a hit. Call openWindow when the opening
    // starts and closeWindow when it ends without a hit (a hit moves the boss on before that).
    openWindow(key, msg) { this.winKey = key; this.winHp = this.hp; this.hint(key, msg); }
    closeWindow(key = this.winKey) {
      if (key && this.winKey === key && this.hp >= this.winHp) this.miss(key);
      this.winKey = null;
    }
    hint(key, msg) { if ((this.misses[key] || 0) >= 2 && !this.hinted[key] && msg) { this.hinted[key] = true; this.level.flashMessage(msg); } }
    miss(key) { this.misses[key] = (this.misses[key] || 0) + 1; }
    // default contact (subclasses usually override): bounce off, harmless while open to a stomp
    contact() {
      const p = this.p;
      if (!alive(p) || this.mode === 'intro') return;
      const v = this.isVulnerable();
      if (this.stompCheck(v)) return;
      if (!v) this.hurtPlayer();
    }
    hurtPlayer() { const p = this.p; if (alive(p) && J.overlap(this, p) && p.iframes === 0 && !(p.invincible > 0)) p.hurt(this); }
    // ---------------- phase change / defeat ----------------
    // transformation beat: roar, colour flash, shock rings (call at the peak of a roar pose)
    phaseBeat(msg, color = '#ff4a5a', x = this.cx, y = this.cy) {
      const L = this.level;
      J.audio.play('roar'); L.shake(6, 40); L.hitstop(6);
      if (this.bfx) this.bfx.flash(color, 0.45);
      for (let i = 0; i < 3; i++) L.particles.add({ type: 'ring', x, y, r0: 4 + i * 8, r1: 70 + i * 34, life: 22 + i * 8, color: i ? color : '#ffffff' });
      L.particles.burst(x, y, 24, { color: ['#ffffff', color, '#ffe27a'], speed: 4, life: 30, size: 2, fade: true, drag: 0.92 });
      if (msg) L.flashMessage(msg);
    }
    defeat() {
      const L = this.level;
      this.setMode('dead'); this.dying = true; this.cinematic = true;
      J.audio.stopSong(); J.audio.play('bosshit'); L.hitstop(30); L.shake(6, 40);
      L.popScore(this.cx, this.y, 10000, '#ffe27a');
      if (this.bfx) this.bfx.flash('#ffffff', 0.7);
      // the win counts from this hit: a death during the defeat scene respawns Jamie at the goal
      // (not into the fight again), and nothing the boss left behind hurts him any more
      const c = L.checkpoint, room = this.room || L.room;
      if (c && c.fight && c.room === room.name) { c.beaten = true; if (c.boss) c.boss.beaten = true; }
      L.bossBeaten = true;
      // the fight is over: every boss shot, wave, falling rock and hazard (e.bossHazard) goes poof
      for (const e of L.room.entities) {
        if (e.dead || !(e.enemyShot || e.bossHazard || e instanceof J.Shockwave || e instanceof RockDrop)) continue;
        e.dead = true;
        L.particles.burst(e.cx, e.cy, 6, { color: ['#ffffff', '#ffe27a'], speed: 1.5, life: 16, size: 2, fade: true });
      }
    }
    // one blast of a defeat at (x, y): a J.fx.explosion, the boss pops white (silhouette + halo),
    // and a piece of him (shell, armour, crown...: this.debris sprites) is flung out
    blast(x, y, big = false, cols) {
      const L = this.level, c = cols || ['#ffffff', '#ffe27a', '#ff8a2a', this.hurtColor || '#d6a8ff'];
      J.fx.explosion(L, x, y, big ? 1.15 : 0.7, { colors: [c[0], c[1], c[2], c[3] || c[2]], quiet: true });
      this.impactF = 2; this.popT = 7;
      this.fling(x, y, big ? 2 : 1, big ? 1.3 : 1);
      J.audio.play(big ? 'boom' : 'break'); L.shake(big ? 5 : 3, big ? 16 : 8); L.cam.addTrauma(big ? 0.25 : 0.12);
    }
    // throw n debris sprites out of (x, y)
    fling(x, y, n = 1, power = 1) {
      const L = this.level, list = this.debris;
      if (!list || !list.length) return;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + J.rr(-1.1, 1.1), s = J.rr(2.2, 4.2) * power;
        L.add(new BossDebris(L, J.pick(list), x, y, Math.cos(a) * s, Math.sin(a) * s - 1, this.debrisVariant));
      }
    }
    // default staged defeat: shudder, a chain of blasts that speeds up, flicker, then the finale
    updateDeath() {
      const L = this.level, mt = this.mt;
      const k = Math.min(1, mt / 130);
      this.deathJit = mt < 130 ? Math.round(J.rr(-1, 1) * (1 + k * 2)) : 0;
      const gap = mt < 60 ? 10 : mt < 100 ? 6 : 4;
      if (mt > 20 && mt < 130 && mt % gap === 0) this.blast(this.x + Math.random() * this.w, this.y + Math.random() * this.h, mt > 100);
      this.deathAlpha = mt > 100 && mt % 4 < 2 ? 0.5 : 1;
      if (mt === 128 && this.bfx) this.bfx.flash('#ffffff', 0.8);
      if (mt === 130) this.finishDeath();
    }
    // the end of every defeat: the final big burst (flash, slow motion, shockwave, a spray of
    // debris), coins, the goal, music (clears level.boss/bossMode)
    finishDeath() {
      const L = this.level, cx = this.cx, cy = this.cy;
      J.audio.play('secret'); J.audio.play('boom');
      if (this.bfx) this.bfx.flash('#ffffff', 0.9);
      J.fx.slowmo(L, 48); L.hitstop(6); L.cam.addTrauma(0.6);
      J.fx.explosion(L, cx, cy, 1.4, { colors: ['#ffffff', '#ffe27a', '#ff9a3c', this.hurtColor || '#ff7a1e'], quiet: true });
      J.fx.shockwave(L, cx, cy, 120, '#ffffff', '#ffe27a');
      J.fx.shockwave(L, cx, this.y + this.h, 70, '#ffe27a', '#ff9a3c');
      J.fx.rays(L, cx, cy, 14, ['#ffffff', '#ffe27a'], 6);
      this.fling(cx, cy, 8, 1.5);
      L.particles.burst(cx, cy, 50, { color: ['#ffffff', '#ffe27a', '#8ee0ff', '#ff9ad8'], speed: 5, life: 70, size: 2, fade: true, drag: 0.94 });
      for (let i = 0; i < 3; i++) L.particles.add({ type: 'ring', x: cx, y: cy, r0: 6 + i * 10, r1: 90 + i * 40, life: 26 + i * 8, color: i === 1 ? '#ffe27a' : '#ffffff' });
      for (let i = 0; i < 12; i++) { const c = new J.Coin(L, this.cx - 6, this.y, { loose: true, vx: J.rr(-2.5, 2.5), vy: J.rr(-6, -3), life: 400 }); L.add(c); }
      this.spawnGoal();
      this.dead = true;
      L.bossMode = false; L.boss = null;
      const c = L.checkpoint; if (c && c.fight && c.room === L.room.name) c.beaten = true;
      J.audio.playSong(this.level.def.music);
    }
    spawnGoal() {
      const L = this.level, room = L.room;
      const g = room.def.bossGoal || [room.w - 6, room.baseH - 3];
      const e = J.spawnEntity(L, room, { spec: 'goal', x: g[0], y: g[1] });
      e.room = room; room.entities.push(e);
      L.particles.burst(g[0] * TS + 8, g[1] * TS, 30, { color: ['#ffffff', '#ffe27a'], speed: 3, life: 40, size: 2, fade: true });
      L.flashMessage('RING THE BELL!');
    }
    // ---------------- presentation helpers ----------------
    // world position of a named mark of a frame, for the sprite drawn at the boss anchor + (ox, oy)
    markPos(frame, k, ox = 0, oy = 0) {
      const m = mark(frame, k);
      if (!m) return null;
      return { x: this.cx + ox + (this.dir < 0 ? -m[0] : m[0]), y: this.y + this.h + oy + m[1], a: this.dir < 0 ? -m[2] : m[2] };
    }
    glint(x, y) { this.level.particles.add({ type: 'sprite', sprite: 'boss_glint', x, y, life: 16, fade: true }); }
    roarRing(x, y, color = '#ffffff') { this.level.particles.add({ type: 'ring', x, y, r0: 6, r1: 46, life: 16, color }); }
    impact(x, y, o = {}) {
      const L = this.level;
      L.hitstop(o.stop ?? 6); L.shake(o.shake ?? 6, o.dur ?? 22);
      L.particles.add({ type: 'ring', x, y, r0: 3, r1: o.r ?? 26, life: 14, color: '#ffffff' });
      L.particles.burst(x, y, o.n ?? 12, { color: o.colors || ['#fff6e0', '#e8dcc8', '#c8b8a8'], speed: 3, life: 26, size: 2, fade: true, drag: 0.9, g: 0.12 });
      for (let i = 0; i < (o.debris || 0); i++) L.particles.add({ type: 'debris', x: x + J.rr(-6, 6), y: y + J.rr(-8, 8), vx: J.rr(-2.5, 2.5), vy: J.rr(-4, -1), g: 0.25, life: 44, color: o.dc || '#8a7a8a', color2: '#2a1631' });
    }
    // remember the current frame for an afterimage trail (call every few frames while dashing)
    pushGhost(frame, ox = 0, oy = 0) { const g = this.ghosts[this.gi++ % 4]; g.f = frame; g.x = this.cx + ox; g.y = this.y + this.h + oy; g.flip = this.dir < 0; }
    clearGhosts() { for (const g of this.ghosts) g.f = null; }
    drawGhosts(ctx, cx, cy, color) {
      for (let i = 1; i <= 4; i++) {
        const g = this.ghosts[(this.gi - i + 8) % 4];
        if (!g.f) continue;
        A.draw(ctx, g.f, Math.round(g.x - cx), Math.round(g.y - cy), { flip: g.flip, sil: color, alpha: 0.34 - i * 0.07 });
      }
    }
    // dizzy stars orbiting (x, y)
    drawStars(ctx, cx, cy, x, y, n = 3, rx = 13, ry = 4) {
      for (let i = 0; i < n; i++) {
        const a = this.t * 0.11 + i * Math.PI * 2 / n;
        A.draw(ctx, Math.sin(a) < 0 ? 'boss_star2' : 'boss_star', Math.round(x + Math.cos(a) * rx - cx), Math.round(y + Math.sin(a) * ry - cy), {});
      }
    }
    // contact shadow on the floor below (grows and darkens as the boss comes down)
    drawShadow(ctx, cx, cy, hw = this.w / 2) {
      const gy = groundAt(this.level.room, this.cx, this.y + this.h - 4);
      if (gy === null) return;
      const ht = gy - (this.y + this.h);
      if (ht < -4 || ht > 180) return;
      const k = J.clamp(1 - ht / 180, 0.35, 1), w = Math.round(hw * k), X = Math.round(this.cx - cx), Y = Math.round(gy - cy);
      ctx.globalAlpha = 0.2 + 0.25 * k; ctx.fillStyle = '#1a0a24';
      ctx.fillRect(X - w, Y - 2, w * 2, 2); ctx.fillRect(X - w + 3, Y - 3, w * 2 - 6, 1);
      ctx.globalAlpha = 1;
    }
    drawSprite(ctx, cx, cy, name, o = {}) {
      const flip = o.flip !== undefined ? o.flip : this.dir < 0;
      const X = Math.round(this.cx - cx + (o.ox || 0) + (this.mode === 'dead' ? this.deathJit : 0)), Y = Math.round(this.y + this.h - cy + (o.oy || 0));
      const alpha = o.alpha !== undefined ? o.alpha : this.mode === 'dead' ? this.deathAlpha : 1;
      // impact frame: a few drawn frames of solid white (counted in draw, so hitstop cannot stretch it), then the classic flicker
      const impact = this.impactF > 0; if (impact) this.impactF--;
      if (this.popT > 0) { // a blast pops the boss: a white halo that swells and fades around him
        const k = this.popT--, r = k > 4 ? 1 : 2, d = A.defs[name], sil = d && A.silhouette(name, '#ffffff', flip);
        if (sil) {
          ctx.globalAlpha = Math.min(0.85, 0.12 * k) * alpha;
          for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r], [0, r]]) ctx.drawImage(sil, X - (flip ? d.w - d.ax : d.ax) + dx, Y - d.ay + dy);
          ctx.globalAlpha = 1;
        }
      }
      if (impact || (this.flash > 0 && this.flash < 34 && this.flash % 6 < 3)) { A.draw(ctx, name, X, Y, { flip, sil: '#ffffff', alpha }); return; }
      A.draw(ctx, name, X, Y, { flip, alpha, variant: o.variant !== undefined ? o.variant : this.variant, sil: o.sil });
    }
  }

  // ---------------- shared boss projectiles / waves ----------------
  // ground shockwave: same hitbox and speed as J.Shockwave, drawn as a curling crest
  const WAVE = {
    fire: { o: '#4a0e0a', c: ['#b8280e', '#ff6a1e', '#ffb03a', '#ffe680', '#fff8d0'], p: ['#ffd060', '#ff7a1e', '#ff4a1a'] },
    dust: { o: '#3a2440', c: ['#6a5a6e', '#9c8c94', '#c8b8b0', '#e8dccc', '#ffffff'], p: ['#e8dcc8', '#c8b8a8', '#8a7a6a'] },
  };
  class BossWave extends J.Shockwave {
    constructor(level, x, y, dir, style = 'fire') { super(level, x, y, dir); this.style = style; this.light = style === 'fire' ? 30 : 0; }
    update() {
      this.t++; const L = this.level;
      this.x += this.vx;
      const tx = Math.floor((this.cx + this.dir * 8) / TS), ty = Math.floor((this.y + this.h + 2) / TS);
      if (SOLID.has(L.room.tileAt(tx, Math.floor(this.cy / TS))) || !SOLID.has(L.room.tileAt(tx, ty)) || this.t > 200) {
        this.dead = true;
        L.particles.burst(this.cx + this.dir * 6, this.y + this.h - 4, 8, { color: WAVE[this.style].p, speed: 2, angle: -Math.PI / 2, spread: 2, life: 18, size: 2, fade: true, g: 0.1 });
        return;
      }
      const p = this.p; if (alive(p) && J.overlap(this, p)) p.hurt(this);
      if (this.t % 2 === 0) L.particles.add({ x: this.cx + this.dir * J.rr(0, 6), y: this.y + J.rr(0, 4), vy: J.rr(-1.6, -0.6), vx: this.dir * J.rr(0.2, 1), g: 0.08, life: 16, color: J.pick(WAVE[this.style].p), size: J.pick([1, 2]), fade: true, glow: this.style === 'fire' });
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.x - cx), Y = Math.round(this.y + this.h - cy), s = WAVE[this.style];
      const grow = Math.min(1, this.t / 6), hs = this.hs || (this.hs = new Array(16).fill(0));
      for (let i = 0; i < 16; i++) {
        const u = this.dir > 0 ? i : 15 - i; // 0 = trailing edge, 15 = leading edge (the curl)
        let h = 3 + u * 0.8 + Math.sin(this.t * 0.7 + u * 1.1) * 1.3;
        if (u > 12) h -= (u - 12) * 3;
        hs[i] = Math.round(J.clamp(h * grow, 1, 12));
      }
      ctx.fillStyle = s.o;
      for (let i = 0; i < 16; i++) ctx.fillRect(X + i - 1, Y - hs[i] - 1, 3, hs[i] + 1);
      for (let i = 0; i < 16; i++) {
        const h = hs[i], x = X + i, u = this.dir > 0 ? i : 15 - i;
        ctx.fillStyle = s.c[0]; ctx.fillRect(x, Y - h, 1, h);
        if (h > 2) { ctx.fillStyle = s.c[1]; ctx.fillRect(x, Y - h, 1, h - 2); }
        if (h > 4) { ctx.fillStyle = s.c[2]; ctx.fillRect(x, Y - h, 1, h - 4); }
        if (h > 6) { ctx.fillStyle = s.c[3]; ctx.fillRect(x, Y - h, 1, 2); }
        if (h > 8 && (u + (this.t >> 2)) % 3) { ctx.fillStyle = s.c[4]; ctx.fillRect(x, Y - h, 1, 1); }
      }
    }
  }
  J.BossWave = BossWave;

  // slow, very visible fire comet (same hitbox as the old fireball sprite)
  class BossFireball extends J.EShot {
    draw(ctx, cx, cy) {
      const X = this.cx - cx, Y = this.cy - cy, sp = Math.hypot(this.vx, this.vy) || 1, ux = this.vx / sp, uy = this.vy / sp;
      const fl = (this.t >> 1) % 2;
      const tail = ['#ffe680', '#ffb03a', '#ff6a1e', '#c8300e'];
      for (let i = 4; i >= 1; i--) { ctx.fillStyle = tail[i - 1]; J.pxDisc(ctx, X - ux * i * 3.4 + (i === 2 ? fl : 0), Y - uy * i * 3.4 + (i === 3 ? fl : 0), Math.max(1, 4.4 - i * 0.8)); }
      ctx.fillStyle = '#4a0e0a'; J.pxDisc(ctx, X, Y, 5);
      ctx.fillStyle = '#ff6a1e'; J.pxDisc(ctx, X, Y, 4);
      ctx.fillStyle = '#ffd860'; J.pxDisc(ctx, X + ux, Y + uy - 0.5, 3 - fl);
      ctx.fillStyle = '#fff8d0'; J.pxDisc(ctx, X + ux * 1.5, Y + uy * 1.5 - 1, 1);
    }
  }
  J.BossFireball = BossFireball;

  // The Baron's fireball. Stomp it (or strike it: hammer, yo-yo, dash, a gale gust...) and it
  // turns white-hot and flies home: his own fire, struck back, scorches him whatever he is doing.
  const REFLECT = new Set(['stomp', 'pound', 'hammer', 'yoyo', 'boomerang', 'dash', 'drill', 'stone', 'buddy', 'shell', 'gale']);
  class BaronFireball extends BossFireball {
    constructor(level, boss, x, y, vx, vy, o) {
      super(level, x, y, vx, vy, o);
      this.boss = boss; this.enemy = true; this.back = false; this.frames = ['e_bfire1', 'e_bfire2']; // (frames: a gale gust copies them)
    }
    hit(kind) {
      if (this.back || this.dead) return 'pass';
      if (REFLECT.has(kind)) { this.sendBack(); return 'hit'; }
      this.pop(); return 'hit';
    }
    sendBack() {
      const L = this.level;
      this.back = true; this.t = 0; this.light = 44;
      J.audio.play('kick'); J.audio.play('fire'); L.hitstop(4); L.shake(2, 8);
      J.fx.hitSpark(L, this.cx, this.cy, '#fff6c0', 1);
      L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 3, r1: 18, life: 12, color: '#ffffff' });
    }
    update() {
      const L = this.level, p = this.p, b = this.boss;
      if (!this.back) {
        if (alive(p) && J.overlap(this, p) && !(p.invincible > 0) && !(p.mega > 0) && p.vy > 0 && p.prevBottom <= this.y + 6) {
          J.stompBounce(p, L, this.cx, this.y); p.vy = -6.6; this.sendBack(); return;
        }
        super.update(); return;
      }
      // flying home: it steers into him
      this.t++;
      if (b.dead || b.dying || b.mode === 'dead' || this.t > 150) { this.pop(); return; }
      const dx = b.cx - this.cx, dy = b.y + 20 - this.cy, d = Math.hypot(dx, dy) || 1, sp = Math.min(5.6, 3 + this.t * 0.12);
      this.vx += ((dx / d) * sp - this.vx) * 0.3; this.vy += ((dy / d) * sp - this.vy) * 0.3;
      this.x += this.vx; this.y += this.vy;
      if (this.t % 2 === 0) L.particles.add({ x: this.cx - this.vx, y: this.cy - this.vy, life: 14, color: J.pick(['#ffffff', '#fff6c0', '#8ee0ff']), size: 2, fade: true, shrink: true, glow: true });
      if (J.overlap(this, b)) { this.dead = true; b.burnBack(this); }
    }
    draw(ctx, cx, cy) {
      if (!this.back) { super.draw(ctx, cx, cy); return; }
      const X = this.cx - cx, Y = this.cy - cy, sp = Math.hypot(this.vx, this.vy) || 1, ux = this.vx / sp, uy = this.vy / sp, fl = (this.t >> 1) % 2;
      const tail = ['#ffffff', '#c8f0ff', '#8ee0ff', '#3a8ee8'];
      for (let i = 4; i >= 1; i--) { ctx.fillStyle = tail[i - 1]; J.pxDisc(ctx, X - ux * i * 3.4, Y - uy * i * 3.4, Math.max(1, 4.4 - i * 0.8)); }
      ctx.fillStyle = '#1a3a6a'; J.pxDisc(ctx, X, Y, 6);
      ctx.fillStyle = '#8ee0ff'; J.pxDisc(ctx, X, Y, 5);
      ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, X + ux, Y + uy, 3 + fl);
    }
  }

  // falling rock with a ground warning shadow and a trickle of dust from the ceiling above it
  class RockDrop extends J.Ent {
    constructor(level, x, delay) { super(level, x - 7, -24, 14, 14); this.delay = delay; this.alwaysAwake = true; this.groundY = this.findGround(x); this.warn = 50; this.ceil = this.findCeil(x); }
    findGround(x) {
      const room = this.level.room, tx = Math.floor(x / TS);
      let ty = 0; while (ty < room.h && SOLID.has(room.tileAt(tx, ty))) ty++; // skip the ceiling
      for (; ty < room.h; ty++) if (SOLID.has(room.tileAt(tx, ty))) return ty * TS;
      return room.pxH;
    }
    findCeil(x) { const room = this.level.room, tx = Math.floor(x / TS); let ty = 0; while (ty < room.h && SOLID.has(room.tileAt(tx, ty))) ty++; return ty * TS; }
    update() {
      this.t++;
      if (this.t < this.delay) return;
      const L = this.level;
      if (this.warn > 0) {
        this.warn--;
        if (this.warn % 5 === 0) L.particles.add({ x: this.cx + J.rr(-5, 5), y: this.ceil + 1, vy: J.rr(0.6, 1.4), g: 0.12, life: 40, color: J.pick(['#c8b8a8', '#8a7a6a', '#e8dcc8']), size: J.pick([1, 1, 2]), fade: true });
        if (this.warn === 25) J.audio.play('crumble');
        return;
      }
      this.vy = Math.min(this.vy + 0.35, 7); this.y += this.vy;
      const p = this.p;
      if (alive(p) && J.overlap(this, p)) p.hurt(this);
      if (this.y + this.h >= this.groundY) {
        this.dead = true;
        L.particles.burst(this.cx, this.groundY, 10, { color: ['#c8b8a8', '#8a7a6a', '#5a4a3a'], speed: 2.5, angle: -Math.PI / 2, spread: 2, g: 0.2, life: 26, size: 2 });
        for (let i = 0; i < 4; i++) L.particles.add({ type: 'debris', x: this.cx + J.rr(-5, 5), y: this.groundY - 4, vx: J.rr(-1.8, 1.8), vy: J.rr(-3.5, -1.5), g: 0.25, life: 36, color: '#8a7a6a', color2: '#2a1631' });
        J.audio.play('thud'); L.shake(2, 6);
      }
    }
    draw(ctx, cx, cy) {
      if (this.t < this.delay) return;
      const gx = Math.round(this.cx - cx), gy = Math.round(this.groundY - cy);
      const k = this.warn > 0 ? 1 - this.warn / 50 : 1;
      ctx.globalAlpha = 0.3 + 0.3 * k; ctx.fillStyle = '#1a0a24';
      const w = Math.round(3 + 7 * k); ctx.fillRect(gx - w, gy - 2, w * 2, 2); if (w > 3) ctx.fillRect(gx - w + 2, gy - 3, w * 2 - 4, 1);
      ctx.globalAlpha = 1;
      if (this.warn > 0) { if (this.warn < 20 && this.warn % 6 < 3) { ctx.fillStyle = '#ff5a4a'; ctx.fillRect(gx - 1, gy - 7, 2, 3); ctx.fillRect(gx - 1, gy - 12, 2, 4); } return; }
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.floor(this.t / 4) * Math.PI / 2); A.draw(ctx, 'rock', 0, 4, { scale: 2 }); ctx.restore();
    }
  }

  // a piece of a beaten boss (shell, armour, crown...): tumbles in quarter turns, bounces, blinks out
  class BossDebris extends J.Ent {
    constructor(level, sprite, x, y, vx, vy, variant = '') {
      super(level, x - 3, y - 3, 6, 6);
      this.sprite = sprite; this.variant = variant; this.vx = vx; this.vy = vy; this.alwaysAwake = true;
      this.spin = (Math.random() < 0.5 ? -1 : 1) * J.rr(0.12, 0.3); this.rot = Math.floor(Math.random() * 4); this.flip = Math.random() < 0.5;
      this.life = 110 + ((Math.random() * 40) | 0); this.bounces = 0; this.rest = false;
    }
    update() {
      this.t++;
      const L = this.level, W = L.room.pxW;
      if (this.t > this.life) { this.dead = true; return; }
      if (this.rest) return;
      this.vy = Math.min(this.vy + 0.26, 7); this.x += this.vx; this.y += this.vy; this.rot += this.spin;
      if (this.x < TS || this.x + this.w > W - TS) { this.vx = -this.vx * 0.6; this.x = J.clamp(this.x, TS, W - TS - this.w); }
      if (this.vy > 0) {
        const gy = groundAt(L.room, this.cx, this.y + this.h - 6);
        if (gy !== null && this.y + this.h >= gy) {
          this.y = gy - this.h;
          if (this.vy > 1.6 && this.bounces < 2) { this.vy *= -0.4; this.vx *= 0.6; this.spin *= 0.6; this.bounces++; if (this.bounces === 1) L.particles.add({ x: this.cx, y: gy - 1, vy: -0.3, life: 14, color: '#c8b8a8', size: 2, fade: true }); }
          else { this.vy = 0; this.vx = 0; this.rest = true; }
        }
      }
    }
    draw(ctx, cx, cy) {
      const left = this.life - this.t;
      if (left < 24 && left % 4 < 2) return;
      A.draw(ctx, this.sprite, Math.round(this.cx - cx), Math.round(this.y + this.h - cy), { rot: (((Math.floor(this.rot) % 4) + 4) % 4) * 90, flip: this.flip, variant: this.variant });
    }
  }
  J.BossDebris = BossDebris;

  // ---------------- the boss bar ----------------
  // Drawn by the HUD (ui.js calls J.drawBossBar(ctx, level) while level.boss is alive): a one-line
  // plate at the top centre, just under the HUD row, so it never covers the arena floor.
  // The pips fill up as the fight starts; a hit leaves a white chip that drains after a beat.
  J.drawBossBar = (ctx, L) => {
    const b = L.boss;
    if (!b || b.dead || !b.maxHp) return;
    const F = J.font, vw = J.view.w, OUT = '#2a1631';
    if (b.barShow === undefined) { b.barShow = 0; b.barHp = 0; b.barChip = 0; b.barT = 0; }
    b.barShow = Math.min(1, b.barShow + 0.08); b.barT++;
    if (b.barHp < b.hp) b.barHp = Math.min(b.hp, b.barHp + Math.max(0.12, b.maxHp / 70)); // filling up
    else if (b.barHp > b.hp) { b.barHp = b.hp; b.barChipT = 24; }
    if (b.barChip < b.barHp) b.barChip = b.barHp;
    if (b.barChipT > 0) b.barChipT--; else if (b.barChip > b.barHp) b.barChip = Math.max(b.barHp, b.barChip - b.maxHp / 60);
    const name = b.name || '', nw = F.width(name), barW = J.clamp(Math.round(b.maxHp * 6), 48, 112);
    const w = nw + 8 + barW, x = Math.round(vw / 2 - w / 2), y = 28 + (J.view.safeT || 0) - Math.round((1 - J.ease.outQuad(b.barShow)) * 14);
    // the plate fades back while the boss or Jamie is behind it, so it never hides the fight
    const cam = L.cam, under = (e, pad) => !!e && !!cam && e.x - cam.x < x + w + 5 + pad && e.x + e.w - cam.x > x - 5 - pad && e.y - cam.y - pad < y + 12 && e.y + e.h - cam.y > y - 3;
    b.barFade = J.clamp((b.barFade ?? 1) + (under(b, 18) || under(L.player, 2) ? -0.08 : 0.08), 0.3, 1);
    ctx.globalAlpha = b.barShow * b.barFade;
    // plate: dark glass with a gold rim and a darker notch under the name
    ctx.fillStyle = OUT; ctx.fillRect(x - 5, y - 2, w + 10, 13); ctx.fillRect(x - 4, y - 3, w + 8, 15);
    ctx.fillStyle = 'rgba(28,14,30,0.9)'; ctx.fillRect(x - 4, y - 2, w + 8, 13);
    ctx.fillStyle = '#d8962a'; ctx.fillRect(x - 4, y - 2, w + 8, 1); ctx.fillStyle = '#7a4a14'; ctx.fillRect(x - 4, y + 10, w + 8, 1);
    ctx.fillStyle = '#ffe27a'; ctx.fillRect(x - 4, y - 2, 2, 1); ctx.fillRect(x + w + 2, y - 2, 2, 1);
    F.draw(ctx, name, x, y + 1, { color: '#ffd27a', outline: OUT });
    // the bar: one pip per hit point
    const bx = x + nw + 8, by = y + 2, seg = barW / b.maxHp, hot = b.hp <= Math.ceil(b.maxHp / 4) && b.barT % 30 < 15;
    ctx.fillStyle = OUT; ctx.fillRect(bx - 1, by - 1, barW + 2, 7);
    for (let i = 0; i < b.maxHp; i++) {
      const px = Math.round(bx + i * seg), pw = Math.max(1, Math.round(bx + (i + 1) * seg) - px - 1);
      const full = i < Math.floor(b.barHp + 0.001), chip = !full && i < Math.ceil(b.barChip - 0.001);
      ctx.fillStyle = full ? (hot ? '#ff8a6a' : '#e8304a') : chip ? '#ffffff' : '#3a1a2a';
      ctx.fillRect(px, by, pw, 5);
      if (full) { ctx.fillStyle = hot ? '#ffd0b0' : '#ff7a7a'; ctx.fillRect(px, by, pw, 1); ctx.fillStyle = '#8a1028'; ctx.fillRect(px, by + 4, pw, 1); }
    }
    ctx.globalAlpha = 1;
  };

  // ======================= KING GRUMBLE =======================
  // His crown is a separate entity: it hangs on the 'crown' mark with a little spring wobble,
  // hops on roars and landings, flies off when he crashes and returns when he rights himself.
  class KingCrown extends J.Ent {
    constructor(level, king) { super(level, king.cx - 6, king.y - 8, 12, 8); this.king = king; this.state = 'on'; this.ang = 0; this.va = 0; this.lift = 0; this.vl = 0; this.alwaysAwake = true; this.pdx = 0; this.pdy = 0; this.px = null; this.py = 0; }
    head() { const k = this.king; return k.markPos(k.frame, 'crown', k.fo.ox, k.fo.oy); }
    hop(v) { if (this.state === 'on') { this.vl = Math.min(this.vl, -v); this.va += J.rr(-6, 6); } }
    knock(vx, vy) {
      if (this.state !== 'on' && this.state !== 'fly') return;
      this.state = 'air'; this.vx = vx; this.vy = vy; this.va = vx > 0 ? 16 : -16; this.lift = 0;
    }
    comeBack() { if (this.state === 'air' || this.state === 'rest') { this.state = 'fly'; this.ft = 0; this.fx0 = this.x; this.fy0 = this.y; } }
    update() {
      this.t++;
      const L = this.level, k = this.king;
      if (this.state === 'on') {
        const m = this.head(); if (!m) return;
        if (this.px !== null) {
          const dx = m.x - this.px, dy = m.y - this.py;
          this.va += -(dx - this.pdx) * 3.2 + (dy - this.pdy) * 1.6 * (k.dir < 0 ? -1 : 1);
          this.pdx = dx; this.pdy = dy;
        }
        this.px = m.x; this.py = m.y;
        this.va += (m.a - this.ang) * 0.2; this.va *= 0.72; this.ang = J.clamp(this.ang + this.va, -30, 30);
        if (this.lift < 0 || this.vl < 0) {
          this.vl += 0.45; this.lift += this.vl;
          if (this.lift >= 0) { if (this.vl > 2) { J.audio.play('coin'); L.particles.add({ type: 'sprite', sprite: 'spark1', x: m.x, y: m.y - 8, life: 12, fade: true }); } this.lift = 0; this.vl = 0; }
        }
        this.x = m.x - 6; this.y = m.y - 8 + this.lift;
      } else if (this.state === 'air') {
        this.vy = Math.min(this.vy + 0.3, 6); this.x += this.vx; this.y += this.vy; this.ang += this.va;
        if (this.x < TS + 2 || this.x > L.room.pxW - TS - this.w - 2) { this.vx = -this.vx * 0.6; this.x = J.clamp(this.x, TS + 2, L.room.pxW - TS - this.w - 2); }
        const gy = groundAt(L.room, this.cx, this.y + this.h - 6);
        if (gy !== null && this.y + this.h >= gy && this.vy > 0) {
          this.y = gy - this.h;
          if (this.vy > 1.6) { this.vy = -this.vy * 0.42; this.vx *= 0.55; this.va *= -0.5; J.audio.play('coin'); L.particles.burst(this.cx, gy, 4, { color: ['#ffd750', '#ffffff'], speed: 1.5, life: 12, size: 1, fade: true }); }
          else { this.vy = 0; this.vx = 0; this.state = 'rest'; this.ang = this.va > 0 ? 24 : -24; }
        }
      } else if (this.state === 'rest') {
        if (this.t % 90 === 0) L.particles.add({ type: 'sprite', sprite: 'boss_glint', x: this.cx + J.rr(-4, 4), y: this.y + 2, life: 16, fade: true });
      } else if (this.state === 'fly') {
        const m = this.head(); if (!m) return;
        this.ft++;
        const u = Math.min(1, this.ft / 22), e = J.ease.inOutSine(u);
        this.x = J.lerp(this.fx0, m.x - 6, e); this.y = J.lerp(this.fy0, m.y - 8, e) - Math.sin(u * Math.PI) * 34;
        this.ang = (1 - u) * 360 * (k.dir < 0 ? -1 : 1);
        if (this.ft % 3 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 14, color: J.pick(['#ffd750', '#fff6b0']), size: 1, fade: true });
        if (u >= 1) { this.state = 'on'; this.ang = 0; this.va = 0; this.px = null; this.vl = -3; this.lift = -1; J.audio.play('coin'); this.level.sparkle(m.x, m.y - 6, 8); }
      }
    }
    draw(ctx, cx, cy) {
      const k = this.king;
      if (this.state === 'on' && k.dead) return;
      let flip = k.dir < 0, ang = this.ang, X, Y;
      if (this.state === 'on') {
        const m = this.head(); if (!m) return;
        X = m.x; Y = m.y + this.lift;
      } else { X = this.cx; Y = this.y + this.h; if (this.state !== 'fly') flip = false; }
      if (this.state === 'air' || this.state === 'fly') { // tumbling: wrap the spin into the five tilted frames, mirrored every half turn
        const a = ((ang % 360) + 360) % 360, half = Math.floor(a / 180) % 2;
        ang = (a % 180) - 90; ang = J.clamp(ang * 0.27, -24, 24); flip = half === 1;
      }
      const sa = flip ? -ang : ang;
      const idx = J.clamp(Math.round((sa + 24) / 12), 0, 4);
      const white = k.flash > 0 && this.state === 'on' && (k.flash > 36 || k.flash % 6 < 3);
      A.draw(ctx, 'king_crown' + idx, Math.round(X - cx), Math.round(Y - cy), { flip, sil: white ? '#ffffff' : undefined });
    }
  }

  const KING_HOP = 32; // squat telegraph before the royal belly-hop (frames)

  class KingGrumble extends Boss {
    constructor(level, x, y) {
      super(level, x, y, 62, 44);
      this.name = 'KING GRUMBLE'; this.sub = 'TYRANT OF GRUMBLE KEEP';
      this.hp = this.maxHp = 3; this.hurtColor = '#b07ae0';
      this.charges = 0; this.cardAt = 62; this.frame = 'king_idle1'; this.fo = { ox: 0, oy: 0 };
      this.flipDur = 170; this.lastFi = -1;
      this.crown = new KingCrown(level, this); this.crown.owned = true;
      this.debris = ['bdeb_shell1', 'bdeb_shell2', 'bdeb_shell3', 'bdeb_leg', 'bdeb_gem'];
    }
    get rage() { return this.maxHp - this.hp; } // 0..2
    // the first attempt sets the arena checkpoint; a retry skips the roar and walks 30 frames later
    startIntro() { super.startIntro(); if (this.retry) this.mt = 100; else this.arenaCheckpoint(); }
    update() {
      super.update();
      if (this.mode === 'wait') this.pickFrame();
      if (this.crown.owned) this.crown.update();
    }
    finishDeath() {
      super.finishDeath();
      this.crown.owned = false; this.level.add(this.crown); // his crown stays behind, glinting
    }
    isVulnerable() { return this.mode === 'flipped'; }
    act() {
      const L = this.level, p = this.p;
      const rage = this.rage;
      // landing shockwaves leave a beat after the impact (readable, jumpable)
      if (this.waves > 0 && --this.waves === 0) {
        L.add(new BossWave(L, this.x - 4, this.y + this.h, -1, 'dust'));
        L.add(new BossWave(L, this.x + this.w + 4, this.y + this.h, 1, 'dust'));
      }
      switch (this.mode) {
        case 'intro':
          this.fall(); this.facePlayer();
          if (this.mt === 40) { J.audio.play('step'); this.crown.hop(2); }
          if (this.mt === 62) { J.audio.play('roar'); L.shake(4, 30); this.crown.hop(5); }
          if (this.mt >= 62 && this.mt < 100 && this.mt % 8 === 2) { const s = this.markPos(this.frame, 'snout'); if (s) this.roarRing(s.x, s.y); }
          if (this.mt > 130) this.setMode('walk');
          break;
        case 'walk': {
          this.facePlayer();
          this.vx = this.dir * (0.7 + rage * 0.25);
          J.phys.moveX(this, L.room, L); this.fall();
          const fi = Math.floor(this.t / 6) % 6;
          if (fi !== this.lastFi && (fi === 0 || fi === 3) && this.onGround) { J.audio.play('step'); L.dust(this.cx - this.dir * 26, this.y + this.h, 2); L.dust(this.cx + this.dir * 20, this.y + this.h, 1); }
          this.lastFi = fi;
          if (this.mt > 100 - rage * 25) {
            // final phase: every other attack is a royal belly-hop
            if (rage >= 2 && !this.hopNext) { this.hopNext = true; this.setMode('hop'); }
            else { this.hopNext = false; this.setMode('windup'); }
          }
          break;
        }
        case 'hop': {
          // squat (telegraph), hop toward Jamie, land: floor shockwaves + rocks shaken loose over the ledges
          if (this.mt < KING_HOP) {
            this.vx = 0; this.fall(); this.facePlayer();
            if (this.mt % 5 === 0) L.dust(this.cx + J.rr(-24, 24), this.y + this.h, 1);
            if (this.mt === 1) J.audio.play('roar');
            if (this.mt === 2) { const h = this.markPos(this.frame, 'horn'); if (h) this.glint(h.x, h.y); }
            break;
          }
          // he drops through the one-way ledges: a hop that ended on a ledge lost its floor waves and
          // turned the next charge into a fall onto Jamie's jump
          if (this.mt === KING_HOP) { this.vy = -7.2; this.vx = J.clamp((p.cx - this.cx) / 48, -2.8, 2.8); this.onGround = false; this.dropThrough = true; J.audio.play('jump2'); L.dust(this.x + 8, this.y + this.h, 4, -1); L.dust(this.x + this.w - 8, this.y + this.h, 4, 1); }
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.onGround && this.mt > KING_HOP + 6) {
            this.vx = 0; this.dropThrough = false; L.shake(7, 22); J.audio.play('pound'); L.hitstop(4);
            L.dust(this.x, this.y + this.h, 8, -1); L.dust(this.x + this.w, this.y + this.h, 8, 1);
            L.particles.add({ type: 'ring', x: this.cx, y: this.y + this.h, r0: 8, r1: 50, life: 14, color: '#fff6e0' });
            this.waves = 8; this.crown.hop(4);
            // the ledges are no refuge: one rock over each, warning shadows first
            const ledges = [];
            for (let ty = 2; ty < L.room.h - 2; ty++) for (let tx = 1; tx < L.room.w - 1; tx++) if (L.room.tileAt(tx, ty) === T.ONEWAY && L.room.tileAt(tx - 1, ty) !== T.ONEWAY && L.room.tileAt(tx + 1, ty) === T.ONEWAY) ledges.push(tx * TS + 24);
            ledges.forEach((x, i) => L.add(new RockDrop(L, x, 4 + i * 14)));
            this.setMode('hopland');
          }
          break;
        }
        case 'hopland':
          this.vx = 0; this.fall();
          if (this.mt > 34) this.setMode('windup');
          break;
        case 'windup': {
          // he tracks Jamie at first, then the aim locks for the last 24 frames before the charge
          const wl = Math.max(30, 45 - rage * 8);
          this.vx = 0; this.fall(); if (this.mt < wl - 24) this.facePlayer();
          const s = this.markPos(this.frame, 'snout');
          if (s && this.mt % 6 === 0) L.particles.add({ x: s.x + this.dir * 2, y: s.y - 2, vy: -0.8, vx: -this.dir * 0.6, life: 20, color: '#ffffff', size: 3, fade: true, shrink: true });
          if (this.mt === 1) { J.audio.play('roar'); const h = this.markPos(this.frame, 'horn'); if (h) this.glint(h.x, h.y); }
          if (this.mt % 18 === 12) { J.audio.play('step'); L.dust(this.cx + this.dir * 24, this.y + this.h, 3, -this.dir); }
          if (this.mt > wl) { this.setMode('charge'); this.chargeDir = this.dir; J.audio.play('dash'); this.clearGhosts(); }
          break;
        }
        case 'charge': {
          this.dir = this.chargeDir;
          this.vx = this.dir * (3.0 + rage * 0.5);
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.t % 3 === 0) { L.dust(this.cx - this.dir * 30, this.y + this.h, 1, -this.dir); this.pushGhost(this.frame, this.fo.ox, this.fo.oy); }
          if (this.t % 4 === 0) L.particles.add({ x: this.cx - this.dir * J.rr(30, 50), y: this.y + J.rr(6, 36), vx: -this.dir * 3, life: 8, color: '#fff6e0', size: 1, fade: true });
          if (this.hitWall) {
            J.audio.play('thud');
            this.impact(this.dir > 0 ? this.x + this.w + 4 : this.x - 4, this.y + 12, { stop: 6, shake: 6, dur: 22, debris: 6, r: 30 });
            this.vy = -4; this.vx = -this.dir * 1.5;
            this.setMode('crash'); this.clearGhosts();
            this.crown.knock(-this.dir * 2.2, -5.5);
            if (rage >= 1) this.dropRocks(2 + rage);
          }
          break;
        }
        case 'crash':
          this.x += this.vx; this.vx *= 0.96; this.fall();
          if (this.onGround && this.mt > 10) {
            this.setMode('flipped'); this.flipDur = 170 - rage * 30;
            J.audio.play('thud'); L.dust(this.cx, this.y + this.h, 8); L.shake(3, 10);
            this.openWindow('belly', 'STOMP HIS BELLY!');
          }
          break;
        case 'flipped':
          this.vx = 0; this.fall();
          if (this.mt % 20 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.cx + J.rr(-8, 8), y: this.y - 4, vy: -0.5, life: 20, fade: true });
          if (this.mt > this.flipDur - 40 && this.mt % 8 === 0) L.dust(this.cx + J.rr(-20, 20), this.y + this.h, 1);
          if (this.mt > this.flipDur) { this.closeWindow('belly'); this.setMode('recover'); this.vy = -5; J.audio.play('jump2'); }
          break;
        case 'hurt':
          this.fall();
          if (this.mt > 40) { this.setMode('recover'); this.vy = -6; this.vx = -J.sign(p.cx - this.cx) * 2; J.audio.play('roar'); }
          break;
        case 'recover':
          this.x += this.vx; this.vx *= 0.95; this.fall();
          if (this.onGround && this.mt > 8) {
            this.vx = 0; L.shake(3, 10); L.dust(this.x + 6, this.y + this.h, 4, -1); L.dust(this.x + this.w - 6, this.y + this.h, 4, 1);
            this.crown.comeBack();
            this.setMode(this.pendingPhase ? 'enrage' : 'walk');
          }
          break;
        case 'enrage': // phase change beat: a furious roar, the shell flushes red, the ceiling sheds dust
          this.vx = 0; this.fall(); this.facePlayer();
          if (this.mt === 20) {
            const s = this.markPos('king_roar2', 'snout');
            this.phaseBeat(rage >= 2 ? 'ROYAL RAGE!' : 'THE KING IS FURIOUS!', '#e0305a', s ? s.x : this.cx, s ? s.y : this.cy);
            this.variant = rage >= 2 ? 'king_r2' : 'king_r1'; this.crown.hop(6);
          }
          if (this.mt > 20 && this.mt < 58) {
            if (this.mt % 8 === 4) { const s = this.markPos(this.frame, 'snout'); if (s) this.roarRing(s.x, s.y, '#ff9ad8'); }
            if (this.mt % 2 === 0) L.particles.add({ x: TS * 2 + Math.random() * (L.room.pxW - TS * 4), y: TS * 2, vy: J.rr(0.5, 1.5), g: 0.1, life: 50, color: J.pick(['#c8b8a8', '#8a7a6a']), size: J.pick([1, 2]), fade: true });
          }
          if (this.mt > 70) { this.pendingPhase = false; this.setMode('walk'); }
          break;
        default: break;
      }
      // keep inside the room
      this.x = J.clamp(this.x, TS, L.room.pxW - TS - this.w);
      this.pickFrame();
    }
    pickFrame() {
      const m = this.mode, mt = this.mt, fo = this.fo;
      const jit = this.t % 4 < 2 ? 1 : -1;
      let f = 'king_idle1'; fo.ox = 0; fo.oy = 0;
      switch (m) {
        case 'walk': f = 'king_walk' + (1 + Math.floor(this.t / 6) % 6); break;
        case 'windup': f = 'king_windup' + (1 + Math.floor(mt / 6) % 3); fo.ox = jit; break;
        case 'charge': f = 'king_charge' + (1 + Math.floor(this.t / 3) % 4); break;
        case 'crash': f = mt < 6 ? 'king_crash' : mt < 12 ? 'king_tumble1' : mt < 18 ? 'king_tumble2' : 'king_tumble3'; break;
        case 'flipped': { const late = mt > this.flipDur - 40; f = 'king_back' + (1 + Math.floor(this.t / (late ? 3 : 6)) % 4); if (late) fo.ox = jit; break; }
        case 'hurt': f = mt < 10 ? 'king_hurt1' : 'king_hurt2'; if (mt < 10) fo.ox = jit; break;
        case 'recover': f = this.onGround && mt > 8 ? 'king_land' : mt < 7 ? 'king_tumble3' : mt < 14 ? 'king_tumble2' : mt < 21 ? 'king_tumble1' : 'king_fall'; break;
        case 'enrage': f = mt < 20 ? 'king_roar1' : mt < 60 ? (Math.floor(mt / 4) % 2 ? 'king_roar3' : 'king_roar2') : 'king_idle1'; if (mt < 20) fo.ox = jit; break;
        case 'hop': f = mt < KING_HOP ? (Math.floor(mt / 8) % 2 ? 'king_squat2' : 'king_squat1') : this.vy < 0 ? 'king_jump' : 'king_fall'; if (mt < KING_HOP) fo.ox = jit; break;
        case 'hopland': f = mt < 10 ? 'king_land' : mt < 18 ? 'king_squat1' : 'king_idle1'; break;
        case 'dead': f = mt < 24 ? 'king_hurt1' : mt < 70 ? (Math.floor(mt / 8) % 2 ? 'king_ko2' : 'king_ko1') : 'king_ko1'; break;
        default: // wait / intro: breathing idle with a slow blink, then the roar
          if (m === 'intro' && mt >= 50 && mt < 62) { f = 'king_roar1'; fo.ox = jit; }
          else if (m === 'intro' && mt >= 62 && mt < 104) f = Math.floor(mt / 4) % 2 ? 'king_roar3' : 'king_roar2';
          else f = this.t % 160 < 8 ? 'king_idle4' : 'king_idle' + [1, 2, 3, 3, 2, 1][Math.floor(this.t / 9) % 6];
      }
      this.frame = A.defs[f] ? f : 'king_idle1';
    }
    dropRocks(n) {
      const L = this.level;
      for (let i = 0; i < n; i++) {
        const x = J.clamp(this.p.cx + J.rr(-90, 90) + (i - n / 2) * 40, TS * 2, L.room.pxW - TS * 2);
        L.add(new RockDrop(L, x, 20 + i * 25));
      }
    }
    onHit() {
      this.setMode('hurt');
      if (this.rage !== this.shownRage) { this.shownRage = this.rage; this.pendingPhase = true; }
    }
    contact() {
      const p = this.p;
      if (!alive(p) || this.mode === 'intro' && this.mt < 60) return;
      const vulnerable = this.mode === 'flipped';
      if (this.stompCheck(vulnerable)) return; // takeHit -> onHit sets 'hurt'; the final hit must not undo defeat()
      if (this.mode === 'flipped' || this.mode === 'hurt') return; // harmless when on his back
      this.hurtPlayer();
    }
    // the defeat: stiff with shock, feeble kicks, then the royal shell bursts in a shower of sparkles
    updateDeath() {
      const L = this.level, mt = this.mt;
      this.vx = 0; this.fall();
      if (this.crown) this.crown.knock(-this.dir * 1.5, -6);
      if (mt === 2) J.audio.play('roar');
      if (mt % 16 === 0 && mt < 70) L.particles.add({ type: 'sprite', sprite: 'boss_star2', x: this.cx + J.rr(-20, 20), y: this.y - 2, vy: -0.6, life: 30, fade: true });
      const k = Math.min(1, mt / 140);
      this.deathJit = mt > 60 && mt < 140 ? Math.round(J.rr(-1, 1) * (1 + k * 2)) : 0;
      const gap = mt < 90 ? 9 : mt < 120 ? 6 : 4;
      if (mt > 60 && mt < 140 && mt % gap === 0) this.blast(this.x + 6 + Math.random() * (this.w - 12), this.y + 4 + Math.random() * (this.h - 8), mt > 118, ['#ffffff', '#ffe27a', '#c597f8', '#9763e0']);
      this.deathAlpha = mt > 120 && mt % 4 < 2 ? 0.4 : 1;
      if (mt === 138 && this.bfx) this.bfx.flash('#ffffff', 0.85);
      if (mt === 140) {
        for (let i = 0; i < 10; i++) L.particles.add({ type: 'debris', x: this.cx + J.rr(-24, 24), y: this.cy + J.rr(-12, 12), vx: J.rr(-4, 4), vy: J.rr(-6, -2), g: 0.25, life: 60, color: J.pick(['#9763e0', '#6a3cba', '#c597f8']), color2: '#27174f' });
        L.shake(8, 30);
        this.finishDeath();
      }
      this.pickFrame();
    }
    draw(ctx, cx, cy) {
      if (!this.onGround && this.mode !== 'wait') this.drawShadow(ctx, cx, cy, 28);
      if (this.mode === 'charge') this.drawGhosts(ctx, cx, cy, this.rage >= 2 ? '#ff6a8a' : '#c597f8');
      this.drawSprite(ctx, cx, cy, this.frame, this.fo);
      if (this.crown.owned) this.crown.draw(ctx, cx, cy);
      if (this.mode === 'flipped' || (this.mode === 'dead' && this.mt < 120)) {
        const s = this.markPos(this.frame, 'snout', this.fo.ox, this.fo.oy);
        if (s) this.drawStars(ctx, cx, cy, s.x - this.dir * 4, this.y - 6, 3, 14, 4);
      }
    }
  }

  // ======================= BARON GLOOMHORN =======================
  class BaronGloomhorn extends Boss {
    constructor(level, x, y) {
      // drawn ~78 px tall; the hitbox covers his hide, not horns or cape, and is 46 tall so that he
      // fits under the 3-tile-high refuge ledges (at 50 he snagged them and "stuck" his horns in thin air)
      super(level, x, y, 34, 46);
      this.name = 'BARON GLOOMHORN'; this.sub = 'LORD OF THE MOLTEN CITADEL';
      this.hp = this.maxHp = 5; this.hurtColor = '#ff8a2a';
      this.light = 70; this.seq = 0; this.cardAt = 70; this.frame = 'baron_idle1'; this.fo = { ox: 0, oy: 0 };
      this.lastFi = -1; this.cracks = null; this.wallX = 0; this.wallTop = 0; this.wallBot = 0; this.wallCy = 0;
      this.debris = ['bdeb_plate1', 'bdeb_plate2', 'bdeb_horn', 'bdeb_obs1', 'bdeb_obs2'];
    }
    get rage() { return this.hp <= 2; }
    // two punish windows: horns stuck in a wall, and the 1 s stagger after every leap
    isVulnerable() { return this.mode === 'stuck' || this.mode === 'stagger'; }
    // his own fireball, struck back at him (a stomp, an ability, or a gale gust's reflected shot)
    burnBack(src) {
      const L = this.level;
      if (this.dying || this.mode === 'dead' || this.mode === 'intro' || this.mode === 'wait' || this.iframes > 0) { if (src && src.pop) src.pop(); return false; }
      J.fx.hitSpark(L, src ? src.cx : this.cx, src ? src.cy : this.cy, '#8ee0ff', 2);
      J.fx.explosion(L, src ? src.cx : this.cx, src ? src.cy : this.cy, 0.6, { colors: ['#ffffff', '#c8f0ff', '#8ee0ff', '#3a8ee8'], quiet: true });
      this.takeHit(1, 'reflect');
      return true;
    }
    hitByPower(kind, dmg, src) {
      if (src && src.kind === 'reflected') return this.burnBack(src); // a gale gust threw one of his fireballs back
      return super.hitByPower(kind, dmg, src);
    }
    update() { super.update(); if (this.mode === 'wait') this.pickFrame(); }
    // the first attempt sets the arena checkpoint; a retry skips the roar and walks 28 frames later
    startIntro() { super.startIntro(); if (this.retry) this.mt = 112; else this.arenaCheckpoint(); }
    immuneTo(kind) { return kind === 'fire'; } // he is made of the stuff: fireballs only feed his glow
    deflect(kind, immune) {
      super.deflect(kind, immune);
      if (immune) this.heatT = 20;
    }
    act() {
      const L = this.level;
      const rage = this.rage;
      if (this.heatT > 0) this.heatT--;
      if (this.waves > 0 && --this.waves === 0) {
        L.add(new BossWave(L, this.x - 4, this.y + this.h, -1, 'fire'));
        L.add(new BossWave(L, this.x + this.w + 4, this.y + this.h, 1, 'fire'));
      }
      switch (this.mode) {
        case 'intro':
          this.fall(); this.facePlayer();
          if (this.mt === 46) J.audio.play('fire');
          if (this.mt === 70) { J.audio.play('roar'); L.shake(5, 40); this.breathFx(); }
          if (this.mt >= 70 && this.mt < 112) {
            const mo = this.markPos(this.frame, 'mouth');
            if (mo && this.mt % 8 === 0) this.roarRing(mo.x, mo.y, '#ffd860');
            if (mo && this.mt % 2 === 0) L.particles.add({ x: mo.x, y: mo.y, vx: J.rr(-0.6, 0.6) + this.dir * 0.4, vy: J.rr(-3.4, -2), life: 26, color: J.pick(['#ffd860', '#ff7a1e', '#ff4a1a']), size: J.pick([2, 3]), fade: true, shrink: true, glow: true });
          }
          if (this.mt > 140) this.setMode('walk');
          break;
        case 'walk': {
          this.facePlayer(); this.vx = this.dir * (rage ? 1.1 : 0.8);
          J.phys.moveX(this, L.room, L); this.fall();
          const fi = Math.floor(this.t / 5) % 6;
          if (fi !== this.lastFi && (fi === 0 || fi === 3) && this.onGround) { J.audio.play('step'); L.shake(1, 4); L.dust(this.cx + this.dir * (fi ? 6 : -4), this.y + this.h, 2); }
          this.lastFi = fi;
          if (this.mt > (rage ? 50 : 80)) this.nextAttack();
          break;
        }
        case 'breath': {
          this.vx = 0; this.fall();
          const mo = this.markPos(this.frame, 'mouth');
          if (this.mt < 30) {
            this.facePlayer();
            // embers are drawn into the maw while the chest fills
            if (mo && this.mt % 2 === 0) { const a = Math.random() * Math.PI * 2, r = J.rr(18, 28); L.particles.add({ x: mo.x + Math.cos(a) * r, y: mo.y + Math.sin(a) * r, vx: -Math.cos(a) * r / 12, vy: -Math.sin(a) * r / 12, life: 12, color: J.pick(['#ffd860', '#ff7a1e']), size: 2, fade: true, glow: true }); }
            if (this.mt === 2) J.audio.play('fire');
          }
          if (this.mt === 30) this.breathFx();
          if (this.mt === 32 || (rage && this.mt === 52)) this.fireSpread(rage ? 5 : 3);
          if (this.mt === 32) this.openWindow('reflect', 'STOMP A FIREBALL - IT FLIES BACK!');
          if (rage && this.mt === 50) this.breathFx();
          if (this.mt > (rage ? 80 : 60)) this.setMode('walk');
          break;
        }
        case 'crouch':
          this.vx = 0; this.fall(); this.facePlayer();
          if (this.mt % 6 === 0) L.dust(this.cx + J.rr(-12, 12), this.y + this.h, 1);
          if (this.mt === 1) { const h = this.markPos(this.frame, 'horn'); if (h) this.glint(h.x, h.y); }
          if (this.mt > 36) {
            const dx = J.clamp(this.p.cx - this.cx, -200, 200);
            this.vy = -7.6; this.vx = dx / 52; this.onGround = false; J.audio.play('jump2');
            L.dust(this.x, this.y + this.h, 5, -1); L.dust(this.x + this.w, this.y + this.h, 5, 1);
            this.setMode('leap');
          }
          break;
        case 'leap':
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.t % 2 === 0) L.particles.add({ x: this.cx + J.rr(-10, 10), y: this.y + this.h - J.rr(0, 10), vy: 0.5, life: 14, color: J.pick(['#ffd860', '#ff7a1e']), size: 2, fade: true, glow: true });
          if (this.onGround && this.mt > 5) {
            this.vx = 0; L.shake(7, 22); J.audio.play('pound'); L.hitstop(4);
            L.dust(this.x, this.y + this.h, 8, -1); L.dust(this.x + this.w, this.y + this.h, 8, 1);
            L.particles.add({ type: 'ring', x: this.cx, y: this.y + this.h, r0: 6, r1: 46, life: 14, color: '#ffd860' });
            L.particles.burst(this.cx, this.y + this.h - 2, 14, { color: ['#ffd860', '#ff7a1e', '#ff4a1a'], speed: 3, angle: -Math.PI / 2, spread: 2.4, g: 0.15, life: 26, size: 2, fade: true, glow: true });
            this.waves = 8; // shockwaves roll out a beat after the impact (no more pop on Jamie)
            const again = rage && !this.didDouble;
            this.didDouble = again;
            if (again) this.setMode('crouch');
            else { this.setMode('stagger'); this.openWindow('stagger', 'HE IS REELING - JUMP ON HIM!'); }
          }
          break;
        case 'land':
          this.fall(); if (this.mt > 30) this.setMode('walk');
          break;
        case 'stagger': // the landing jars him: 1 s of reeling, a second punish window
          this.vx = 0; this.fall();
          if (this.mt % 20 === 10) { const e = this.markPos(this.frame, 'eye'); if (e) L.particles.add({ type: 'sprite', sprite: 'boss_sweat', x: e.x - this.dir * 6, y: e.y - 6, vx: -this.dir * 0.7, vy: -1.5, g: 0.18, life: 28 }); }
          if (this.mt % 24 === 2) this.glint(this.cx - this.dir * 4, this.y - 2);
          if (this.mt > 60) { this.closeWindow('stagger'); this.setMode('walk'); J.audio.play('growl'); }
          break;
        case 'reel': // knocked back in the open (a stomp in the stagger window, or his own fireball)
          J.phys.moveX(this, L.room, L); this.vx *= 0.94; this.fall();
          if (this.onGround && this.mt > 8) { this.vx = 0; L.dust(this.cx, this.y + this.h, 4); if (this.mt > 30) { J.audio.play('roar'); this.setMode(this.pendingPhase ? 'enrage' : 'walk'); } }
          break;
        case 'aim': {
          this.vx = 0; this.fall();
          if (this.mt < 10) this.facePlayer();
          if (this.mt % 5 === 0) L.dust(this.cx - this.dir * 8, this.y + this.h, 1, -this.dir);
          if (this.mt === 1) { J.audio.play('roar'); const h = this.markPos(this.frame, 'horn'); if (h) this.glint(h.x, h.y); }
          const n = this.markPos(this.frame, 'nose');
          if (n && this.mt % 7 === 3) { J.audio.play('fire'); L.particles.burst(n.x, n.y, 4, { color: ['#ffd860', '#ff7a1e', '#8a7a8a'], speed: 1.2, angle: this.dir > 0 ? 0.3 : Math.PI - 0.3, spread: 0.8, life: 16, size: 2, fade: true, glow: true }); }
          if (this.mt % 12 === 6) { J.audio.play('step'); L.dust(this.cx - this.dir * 10, this.y + this.h, 3, -this.dir); }
          if (this.mt > 34) { this.chargeDir = this.dir; this.setMode('charge'); J.audio.play('dash'); this.clearGhosts(); }
          break;
        }
        case 'charge':
          this.dir = this.chargeDir; this.vx = this.dir * (rage ? 4.2 : 3.4);
          J.phys.moveX(this, L.room, L); this.fall();
          if (this.t % 3 === 0) { L.dust(this.cx - this.dir * 14, this.y + this.h, 2, -this.dir); this.pushGhost(this.frame, this.fo.ox, this.fo.oy); }
          if (this.t % 2 === 0) L.particles.add({ x: this.cx - this.dir * 10, y: this.y + this.h - 2, vy: -0.6, vx: -this.dir * 0.4, life: 18, color: J.pick(['#ffd860', '#ff7a1e', '#ff4a1a']), size: 2, fade: true, shrink: true, glow: true });
          if (this.hitWall) {
            J.audio.play('thud');
            this.wallX = this.dir > 0 ? Math.floor((this.x + this.w + 1) / TS) * TS : (Math.floor((this.x - 1) / TS) + 1) * TS;
            this.findWallSpan();
            this.impact(this.wallX, this.wallCy, { stop: 8, shake: 7, dur: 26, debris: 7, r: 32, colors: ['#fff6e0', '#ffd860', '#c8b8a8'] });
            this.makeCracks();
            this.setMode('stuck'); this.clearGhosts();
            this.openWindow('back', 'HIS HORNS ARE STUCK - STOMP HIS BACK!');
          }
          break;
        case 'stuck': {
          this.vx = 0; this.fall();
          const late = this.mt > (rage ? 120 : 160) - 36;
          if (this.mt % 10 === 0) L.particles.add({ x: this.wallX - this.dir * 2, y: this.wallCy + J.rr(-8, 8), vx: -this.dir * J.rr(0.3, 1.2), vy: -1.5, g: 0.15, life: 24, color: J.pick(['#c8b8a8', '#8a7a6a']), size: 2 });
          if (this.mt % 24 === 12) { const e = this.markPos(this.frame, 'eye'); if (e) L.particles.add({ type: 'sprite', sprite: 'boss_sweat', x: e.x - this.dir * 8, y: e.y - 6, vx: -this.dir * 0.8, vy: -1.6, g: 0.18, life: 30 }); }
          if (late && this.mt % 6 === 0) { J.audio.play('crumble'); L.shake(1, 4); }
          if (this.mt % 24 === 4) this.glint(this.cx - this.dir * 6, this.y - 2); // his exposed back: stomp here
          if (this.mt > (rage ? 120 : 160)) { this.closeWindow('back'); this.breakFree(-5, 2); J.audio.play('roar'); L.shake(3, 10); }
          break;
        }
        case 'hurt':
          this.fall();
          if (this.mt > 40) { this.breakFree(-6, 2.5); J.audio.play('roar'); this.breathFx(); }
          break;
        case 'free':
          this.x += this.vx; this.vx *= 0.95; this.fall();
          if (this.onGround && this.mt > 8) { this.vx = 0; L.dust(this.cx, this.y + this.h, 4); this.setMode(this.pendingPhase ? 'enrage' : 'walk'); }
          break;
        case 'enrage': // phase change beat: he rears up and bellows a column of fire; his hide runs red-hot
          this.vx = 0; this.fall(); this.facePlayer();
          if (this.mt === 16) {
            const mo = this.markPos('baron_roar2', 'mouth');
            this.phaseBeat('THE BARON IS ENRAGED!', '#ff4a1a', mo ? mo.x : this.cx, mo ? mo.y : this.y);
            this.variant = 'baron_r';
          }
          if (this.mt > 16 && this.mt < 62) {
            const mo = this.markPos(this.frame, 'mouth');
            if (mo) L.particles.add({ x: mo.x, y: mo.y, vx: J.rr(-0.8, 0.8), vy: J.rr(-4.5, -2.5), life: 28, color: J.pick(['#fff6c0', '#ffd860', '#ff7a1e', '#ff4a1a']), size: J.pick([2, 3]), fade: true, shrink: true, glow: true });
            if (this.mt % 3 === 0) L.particles.add({ x: TS * 2 + Math.random() * (L.room.pxW - TS * 4), y: TS * 2, vy: J.rr(0.6, 1.6), life: 60, color: J.pick(['#ff7a2a', '#ffb040', '#ff4a1a']), size: 1, fade: true, glow: true });
          }
          if (this.mt > 76) { this.pendingPhase = false; this.setMode('walk'); }
          break;
        default: break;
      }
      this.x = J.clamp(this.x, TS, L.room.pxW - TS - this.w);
      if (this.t % 4 === 0) L.particles.add({ x: this.cx + J.rr(-6, 6), y: this.y + J.rr(14, 26), vy: -0.4, life: 18, color: J.pick(['#ffd860', '#ff7a1e']), size: 1, fade: true, glow: true });
      this.pickFrame();
    }
    breakFree(vy, vx) {
      const L = this.level;
      this.setMode('free'); this.vy = vy; this.vx = -this.dir * vx;
      for (let i = 0; i < 6; i++) L.particles.add({ type: 'debris', x: this.wallX - this.dir * 2, y: this.wallCy + J.rr(-8, 8), vx: -this.dir * J.rr(0.5, 2.5), vy: J.rr(-3.5, -1), g: 0.25, life: 40, color: '#8a7a8a', color2: '#2a1631' });
      this.crackT = 60;
    }
    // the solid run of tiles his horns hit: a full wall, or just a ledge he rammed from below
    findWallSpan() {
      const room = this.level.room, tx = Math.floor(this.wallX / TS) - (this.dir > 0 ? 0 : 1);
      const t0 = Math.floor((this.y - 28) / TS), t1 = Math.floor((this.y + this.h - 1) / TS);
      let a = -1, b = -1;
      for (let ty = t0; ty <= t1; ty++) if (SOLID.has(room.tileAt(tx, ty))) { if (a < 0) a = ty; b = ty; }
      if (a < 0) { a = t0; b = t1; }
      this.wallTop = a * TS; this.wallBot = (b + 1) * TS;
      this.wallCy = J.clamp(this.y + 18, this.wallTop + 6, this.wallBot - 6);
    }
    makeCracks() { // a jagged star of cracks around where the horns went in
      const pts = [];
      for (let r = 0; r < 5; r++) {
        let x = 0, y = 0; const a = -1.1 + r * 0.55;
        for (let s = 0; s < 9; s++) { x += Math.cos(a) + J.rr(-0.4, 0.4); y += Math.sin(a) * 1.4 + J.rr(-0.6, 0.6); pts.push(Math.round(Math.abs(x)), Math.round(y)); }
      }
      this.cracks = pts; this.crackT = 1e9;
    }
    nextAttack() {
      if (this.winKey === 'reflect') this.closeWindow('reflect');
      const order = ['breath', 'crouch', 'aim', 'breath', 'aim', 'crouch'];
      const m = order[this.seq++ % order.length];
      this.setMode(m);
    }
    breathFx() {
      const mo = this.markPos(this.frame, 'mouth') || { x: this.cx + this.dir * 20, y: this.y + 16 };
      this.level.particles.burst(mo.x, mo.y, 14, { color: ['#ffd860', '#ff7a1e', '#ff4a1a'], speed: 2.5, angle: this.dir > 0 ? 0 : Math.PI, spread: 1.2, life: 24, size: 2, fade: true, glow: true });
      this.level.particles.add({ type: 'ring', x: mo.x, y: mo.y, r0: 2, r1: 14, life: 10, color: '#fff6c0' });
    }
    fireSpread(n) {
      const L = this.level, p = this.p;
      const mo = this.markPos('baron_breath1', 'mouth') || { x: this.cx + this.dir * 22, y: this.y + 16 };
      const ox = mo.x + this.dir * 4, oy = mo.y - 2;
      const base = Math.atan2(p.y + p.h / 2 - oy, p.cx - ox);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.22;
        L.add(new BaronFireball(L, this, ox, oy, Math.cos(a) * 2.6, Math.sin(a) * 2.6, { w: 12, h: 8, ghost: true, life: 260, light: 34, trail: ['#ffd860', '#ff7a1e'] }));
      }
      J.audio.play('fire'); L.shake(2, 8);
      L.particles.add({ type: 'ring', x: ox, y: oy, r0: 3, r1: 18, life: 10, color: '#ffd860' });
    }
    onHit() {
      if (this.mode === 'stuck' || this.mode === 'hurt') this.setMode('hurt'); // still buried in the wall
      else { this.setMode('reel'); this.vy = -3.6; this.vx = -J.sign(this.p.cx - this.cx || 1) * 1.8; this.onGround = false; }
      if (this.hp <= 2 && !this.enraged) { this.enraged = true; this.pendingPhase = true; }
    }
    contact() {
      const p = this.p;
      if (!alive(p) || (this.mode === 'intro' && this.mt < 70)) return;
      const vulnerable = this.isVulnerable();
      if (this.stompCheck(vulnerable)) return;
      if (vulnerable || this.mode === 'hurt' || this.mode === 'reel') return; // harmless while he is open or reeling
      this.hurtPlayer();
    }
    pickFrame() {
      const m = this.mode, mt = this.mt, fo = this.fo, rage = this.rage;
      const jit = this.t % 4 < 2 ? 1 : -1;
      let f = 'baron_idle1'; fo.ox = 0; fo.oy = 0;
      switch (m) {
        case 'walk': f = 'baron_walk' + (1 + Math.floor(this.t / 5) % 6); break;
        case 'breath':
          if (mt < 14) f = 'baron_inhale1';
          else if (mt < 30) { f = 'baron_inhale2'; fo.ox = mt % 4 < 2 ? 1 : 0; }
          else if (rage && mt >= 40 && mt < 52) f = mt < 46 ? 'baron_inhale1' : 'baron_inhale2';
          else if (mt < 44 || (rage && mt >= 52 && mt < 64)) f = 'baron_breath1';
          else if (mt < 52 || (rage && mt < 72)) f = 'baron_breath2';
          else f = 'baron_idle1';
          break;
        case 'crouch': f = mt < 12 ? 'baron_crouch1' : 'baron_crouch2'; if (mt >= 12) fo.ox = jit; break;
        case 'leap': f = this.vy < 0 ? 'baron_jump' : 'baron_slam'; break;
        case 'land': f = mt < 8 ? 'baron_land1' : mt < 20 ? 'baron_land2' : 'baron_idle1'; break;
        case 'aim': f = 'baron_aim' + (1 + Math.floor(mt / 4) % 3); fo.ox = jit; break;
        case 'charge': f = 'baron_charge' + (1 + Math.floor(this.t / 3) % 4); break;
        case 'stuck': { const late = mt > (rage ? 120 : 160) - 36; f = 'baron_stuck' + (1 + Math.floor(mt / (late ? 4 : 9)) % 3); fo.ox = this.dir * 6 + (late ? jit : 0); break; }
        case 'hurt': f = mt < 10 ? 'baron_hurt1' : 'baron_hurt2'; fo.ox = this.dir * 6 + Math.round(J.rr(-1, 1)); break;
        case 'free': f = this.onGround && mt > 8 ? 'baron_land2' : 'baron_roar1'; break;
        case 'stagger': f = mt < 8 ? 'baron_land1' : Math.floor(mt / 10) % 2 ? 'baron_stagger2' : 'baron_stagger1'; if (mt > 44) fo.ox = jit; break;
        case 'reel': f = this.onGround && mt > 8 ? (mt < 20 ? 'baron_land1' : 'baron_land2') : mt < 10 ? 'baron_hurt1' : 'baron_hurt2'; break;
        case 'enrage': f = mt < 16 ? 'baron_roar1' : mt < 66 ? (Math.floor(mt / 4) % 2 ? 'baron_roar3' : 'baron_roar2') : 'baron_idle1'; if (mt < 16) fo.ox = jit; break;
        case 'dead':
          if (mt < 22) { f = mt < 10 ? 'baron_hurt1' : 'baron_hurt2'; fo.ox = this.dir * 6; }
          else if (mt < 72) f = Math.floor(mt / 10) % 2 ? 'baron_stagger2' : 'baron_stagger1';
          else f = 'baron_kneel';
          break;
        default:
          if (m === 'intro' && mt >= 46 && mt < 70) { f = mt < 58 ? 'baron_inhale1' : 'baron_inhale2'; if (mt >= 58) fo.ox = jit; }
          else if (m === 'intro' && mt >= 70 && mt < 112) f = Math.floor(mt / 4) % 2 ? 'baron_roar3' : 'baron_roar2';
          else f = 'baron_idle' + [1, 2, 3, 4, 3, 2][Math.floor(this.t / 10) % 6];
      }
      this.frame = A.defs[f] ? f : 'baron_idle1';
    }
    // the defeat: he tears free, staggers, sinks to one knee, then burns away into embers
    updateDeath() {
      const L = this.level, mt = this.mt;
      this.fall();
      if (mt === 22) { this.vy = -3; this.vx = -this.dir * 1.6; J.audio.play('roar'); this.crackT = 60; }
      if (mt > 22 && mt < 72) { this.x += this.vx; this.vx *= 0.94; }
      this.x = J.clamp(this.x, TS, L.room.pxW - TS - this.w);
      if (mt === 72) { J.audio.play('thud'); L.shake(4, 16); L.dust(this.cx, this.y + this.h, 8); }
      if (mt > 72 && mt < 112 && mt % 8 === 0) this.blast(this.x + Math.random() * this.w, this.y + Math.random() * this.h, false, ['#fff6c0', '#ffd860', '#ff7a1e', '#ff4a1a']);
      this.burn = mt < 112 ? 0 : Math.min(1, (mt - 112) / 60);
      if (this.burn > 0 && this.burn < 1) {
        const d = A.defs[this.frame], top = this.y + this.h - d.ay, cy = top + d.h * this.burn;
        for (let i = 0; i < 3; i++) L.particles.add({ x: this.cx + J.rr(-d.w * 0.4, d.w * 0.4), y: cy, vx: J.rr(-0.4, 0.4), vy: J.rr(-1.6, -0.4), life: 34, color: J.pick(['#fff6c0', '#ffd860', '#ff7a1e', '#5a4a5a']), size: J.pick([1, 2]), fade: true, glow: true });
        if (mt % 10 === 0) { J.audio.play('crumble'); L.shake(2, 8); }
      }
      this.deathJit = mt > 72 && mt < 172 ? Math.round(J.rr(-1, 1)) : 0;
      if (mt === 170 && this.bfx) this.bfx.flash('#fff0c0', 0.8);
      if (mt === 172) this.finishDeath();
      this.pickFrame();
    }
    draw(ctx, cx, cy) {
      const L = this.level;
      if (!this.onGround && this.mode !== 'wait') this.drawShadow(ctx, cx, cy, 24);
      if (this.mode === 'charge') this.drawGhosts(ctx, cx, cy, this.rage ? '#ff4a1a' : '#ff9a3c');
      const buried = this.mode === 'stuck' || this.mode === 'hurt' || (this.mode === 'dead' && this.mt < 22);
      let o = this.fo;
      if (this.heatT > 0 && this.heatT % 4 < 2) o = { ox: this.fo.ox, oy: this.fo.oy, sil: '#ffd860' };
      if (buried) { // horns sunk into the wall: clip the sprite at the wall face
        ctx.save(); ctx.beginPath();
        const wx = Math.round(this.wallX - cx), wt = Math.round(this.wallTop - cy), wb = Math.round(this.wallBot - cy);
        ctx.rect(0, 0, J.view.w, J.view.h); // everything except the stone he is buried in
        if (this.dir > 0) ctx.rect(wx, wt, J.view.w - wx, wb - wt); else ctx.rect(0, wt, wx, wb - wt);
        ctx.clip('evenodd');
        this.drawSprite(ctx, cx, cy, this.frame, o);
        ctx.restore();
      } else if (this.burn > 0) { // crumbling into embers from the top down
        const d = A.defs[this.frame], top = Math.round(this.y + this.h - d.ay - cy), cut = Math.round(top + d.h * this.burn);
        ctx.save(); ctx.beginPath(); ctx.rect(0, cut, J.view.w, J.view.h - cut); ctx.clip();
        this.drawSprite(ctx, cx, cy, this.frame, o);
        ctx.restore();
        ctx.fillStyle = '#ffd860'; ctx.fillRect(Math.round(this.cx - cx - d.w * 0.35), cut, Math.round(d.w * 0.7), 1);
      } else this.drawSprite(ctx, cx, cy, this.frame, o);
      if (this.mode === 'stagger' && this.mt > 6) this.drawStars(ctx, cx, cy, this.cx + this.dir * 4, this.y - 8, 3, 12, 4);
      // cracks in the wall where his horns went in
      if (this.cracks && this.crackT > 0) {
        if (this.crackT < 1e8) this.crackT--;
        if (this.crackT > 30 || this.crackT % 4 < 2) {
          const wx = Math.round(this.wallX - cx), wy = Math.round(this.wallCy - 4 - cy), c = this.cracks;
          ctx.save(); ctx.beginPath(); ctx.rect(this.dir > 0 ? wx : wx - 16, Math.round(this.wallTop - cy), 16, this.wallBot - this.wallTop); ctx.clip();
          ctx.fillStyle = '#1a0c14';
          for (let i = 0; i < c.length; i += 2) ctx.fillRect(wx + (this.dir > 0 ? c[i] : -1 - c[i]), wy + c[i + 1], 1, 1);
          ctx.fillStyle = '#ffb040';
          if (this.mode === 'stuck' || this.mode === 'hurt') for (let i = 0; i < c.length; i += 6) ctx.fillRect(wx + (this.dir > 0 ? c[i] : -1 - c[i]), wy + c[i + 1] + 1, 1, 1);
          ctx.restore();
        }
        if (this.crackT <= 0) this.cracks = null;
      }
    }
  }

  // registry: other files add bosses with J.registerBoss('kind', Class) -> new Class(level, xPx, yPx)
  J.Boss = Boss;
  J.BossFx = BossFx;
  J.BossRockDrop = RockDrop;
  J.BOSSES = { king: KingGrumble, baron: BaronGloomhorn };
  J.registerBoss = (kind, cls) => { J.BOSSES[kind] = cls; };
  J.makeBoss = (level, kind, x, y) => new (J.BOSSES[kind] || KingGrumble)(level, x, y);
  // debug: ?arena=king / ?arena=baron fight them in their own rooms (of levels 5 and 10)
  J.BOSS_ARENAS.king = () => J.LEVELS[4] && J.LEVELS[4].rooms.throne;
  J.BOSS_ARENAS.baron = () => J.LEVELS[9] && J.LEVELS[9].rooms.citadel;
})();
