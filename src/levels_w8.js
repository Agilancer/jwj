'use strict';
/* World 8 - Velscour's Dominion (levels 36-40). Design notes: docs/levels/world8.md.
   Rows: 0 = top. Standard rooms are 17 tall with the ground surface on row 14 (Jamie stands on 13).
   Jump envelope (docs/DESIGN.md §3): about 4 tiles up, 4 across required (7 at full run).
   reachHints mark only what tools/reach.js cannot simulate (wind zones, climbing out of a swim
   room) or models too cautiously (a hidden step, long boost-pad flings, a balloon ride that rises
   before it steers, a bridge block); every hint has a replay script in tools/replays/L<n>_*.txt,
   and so do the lock secrets. */
(() => {
  const R = J.RoomBuilder;

  // ============================================================
  // Two small hazards this world needs that no prop module has yet. They are registered here only
  // when the game runtime is present (tools/reach.js loads this file without it).
  //   lavajet:<h=4>:<period=150>:<phase=0>:<on=50>  a vent that bubbles for ~0.8 s, then throws up a
  //       column of lava h tiles tall for `on` frames; the column hurts. Base = bottom of the spawn tile.
  //   fallbone:<delay=28>  a rib shard hanging from bone above: it rattles when Jamie runs under it and
  //       drops (an icicle in bone). Keep moving and it lands behind you.
  // ============================================================
  if (J.registerSpawn && J.ent && J.art && J.art.def) {
    const TS = J.TILE, E = J.ent;
    const alive = (p) => p.state !== 'dead' && p.state !== 'win' && p.state !== 'door';
    const LAVA = ['#5a0c06', '#8a1408', '#d0380e', '#ff7a1e', '#ffd860', '#fff6c0'];
    class LavaJet extends E.Ent {
      constructor(L, x, y, a) {
        super(L, x + 2, y + 16, 12, 1);
        this.kind = 'lavajet'; this.hT = +a[0] || 4; this.period = +a[1] || 150; this.t = +a[2] || 0; this.on = +a[3] || 50;
        this.base = y + 16; this.top = this.base; this.alwaysAwake = true; this.light = 0; this.lightColor = '#ff7a1e';
        this.warnT = 48; this.layer = 'front';
      }
      phase() { return this.t % this.period; }
      update() {
        this.t++;
        const L = this.level, p = this.p, ph = this.phase(), on0 = this.period - this.on, w0 = on0 - this.warnT;
        const vis = this.onScreen(this.hT * TS);
        this.active = ph >= on0; this.warn = ph >= w0 && !this.active ? (ph - w0) / this.warnT : 0;
        const k = this.active ? Math.min(1, (ph - on0) / 7) * Math.min(1, (this.period - ph) / 9) : 0;
        this.top = this.base - k * this.hT * TS;
        this.light = this.active ? 40 + k * 30 : this.warn ? 14 + this.warn * 16 : 8;
        this.y = this.top; this.h = this.base - this.top;
        if (vis) {
          if (this.warn && L.t % 4 === 0) L.particles.add({ type: 'ember', x: this.x + J.rr(1, 11), y: this.base - 1, vx: J.rr(-0.3, 0.3), vy: J.rr(-1.6, -0.6) * (0.5 + this.warn), g: 0.05, life: 18 + Math.random() * 14, size: Math.random() < 0.3 ? 2 : 1 });
          if (this.warn && L.t % 9 === 0) L.particles.add({ type: 'smoke', x: this.x + 6, y: this.base - 2, vy: -0.4, life: 30, size: 2 + this.warn * 2, color: '#3a2a2e', g: -0.01 });
          if (ph === w0 && this.near()) J.audio.play('charge');
          if (ph === on0) { if (this.near()) { J.audio.play('fire'); L.shake(1, 6); } }
          if (this.active && L.t % 2 === 0) L.particles.add({ type: 'ember', x: this.x + J.rr(-2, 14), y: this.top + J.rr(0, 6), vx: J.rr(-1.2, 1.2), vy: J.rr(-2.4, -0.6), g: 0.16, life: 20 + Math.random() * 16, size: Math.random() < 0.4 ? 2 : 1 });
          if (this.active && L.t % 7 === 0) L.particles.add({ type: 'smoke', x: this.x + 6 + J.rr(-4, 4), y: this.top - 2, vy: -0.6, life: 34, size: 3, color: '#4a2a30', g: -0.01 });
        }
        if (k > 0.3 && alive(p) && p.x + p.w > this.x + 1 && p.x < this.x + this.w - 1 && p.y + p.h > this.top + 2 && p.y < this.base) p.hurt({ x: this.cx - 4, w: 8 });
      }
      near() { const p = this.p; return Math.abs(p.cx - this.cx) < 14 * TS; }
      draw(ctx, cx, cy) {
        const X = Math.round(this.x - cx), B = Math.round(this.base - cy), L = this.level;
        if (X < -40 || X > J.view.w + 40) return;
        // the vent: a scorched lip with a glowing throat that brightens before an eruption
        const glow = this.active ? 5 : this.warn ? 2 + Math.floor(this.warn * 3) : (L.t >> 4) % 2;
        ctx.fillStyle = '#0c080a'; ctx.fillRect(X - 1, B - 3, 14, 3);
        ctx.fillStyle = '#3a2c2c'; ctx.fillRect(X, B - 3, 12, 1);
        ctx.fillStyle = LAVA[Math.min(5, 1 + glow)]; ctx.fillRect(X + 3, B - 2, 6, 2);
        if (this.warn) { // bubbles in the throat, the lip shakes
          const j = L.t % 6 < 3 ? 1 : 0;
          ctx.fillStyle = LAVA[4]; ctx.fillRect(X + 2 + ((L.t >> 2) % 7), B - 4 - j, 2, 2);
          if (this.warn > 0.5) { ctx.fillStyle = LAVA[5]; ctx.fillRect(X + 8 - ((L.t >> 1) % 5), B - 5 - j, 2, 2); }
        }
        if (!this.active || this.base - this.top < 2) return;
        const T = Math.round(this.top - cy), h = B - T, t = L.t;
        // column: dark rim, hot body, a bright core that wobbles, rising blobs
        for (let y = 0; y < h; y++) {
          const yy = T + y, wob = Math.round(Math.sin((y + t * 2) * 0.35) * 1.2);
          ctx.fillStyle = LAVA[1]; ctx.fillRect(X - 1 + wob, yy, 14, 1);
          ctx.fillStyle = LAVA[2]; ctx.fillRect(X + wob, yy, 12, 1);
          ctx.fillStyle = LAVA[3]; ctx.fillRect(X + 2 + wob, yy, 8, 1);
          ctx.fillStyle = LAVA[4]; ctx.fillRect(X + 4 + wob + ((y + t) % 8 < 4 ? 0 : 1), yy, 3, 1);
        }
        for (let k = 0; k < h; k += 7) { const yy = B - ((k + t * 3) % h); ctx.fillStyle = LAVA[5]; ctx.fillRect(X + 3 + ((k * 5) % 6), yy, 2, 2); }
        // the crown: a rolling bulb of lava with spatter
        ctx.fillStyle = LAVA[1]; J.pxDisc(ctx, X + 6, T + 1, 9);
        ctx.fillStyle = LAVA[2]; J.pxDisc(ctx, X + 6, T + 1, 8);
        ctx.fillStyle = LAVA[3]; J.pxDisc(ctx, X + 5 + (t % 8 < 4 ? 0 : 1), T, 5);
        ctx.fillStyle = LAVA[4]; J.pxDisc(ctx, X + 4, T - 1, 3);
        ctx.fillStyle = LAVA[5]; ctx.fillRect(X + 3, T - 3, 2, 1);
        ctx.fillStyle = LAVA[3]; ctx.fillRect(X - 4 + (t % 5), T - 6 - (t % 3), 2, 2); ctx.fillRect(X + 14 - (t % 4), T - 5 - ((t >> 1) % 3), 2, 2);
      }
    }
    J.registerSpawn('lavajet', (L, x, y, a) => new LavaJet(L, x, y, a || []));

    // ---- falling rib shard (bone theme): uses the icicle's fall logic with its own sprite ----
    const BP = { o: '#2a1e2a', d: '#8a7c6c', s: '#a89a84', b: '#d8ccb0', l: '#f4ecd8', w: '#ffffff', r: '#5a2a3a' };
    J.art.def('w8_fang', BP, [
      '.oooooooo.',
      'oddbllbddo',
      'osbllllbso',
      '.osbllbso.',
      '..osbbso..',
      '..odbbso..',
      '..odbwso..',
      '..odblso..',
      '..odblso..',
      '...obls...',
      '...odbo...',
      '...odlo...',
      '....oo....',
      '....o.....',
    ], { ax: 5, ay: 0 });
    J.art.def('w8_fang_shake', BP, [
      '.oooooooo.',
      'oddbllbddo',
      'osbllorbso',
      '.osborbso.',
      '..osbrso..',
      '..odbbso..',
      '..odbwso..',
      '..odolso..',
      '..odblso..',
      '...obls...',
      '...odbo...',
      '...odlo...',
      '....oo....',
      '....o.....',
    ], { ax: 5, ay: 0 });
    const Icicle = J.ENEMIES.icicle;
    if (Icicle) {
      class FallBone extends Icicle {
        constructor(L, x, y, o) { super(L, x, y, o); this.kind = 'fallbone'; this.frames = ['w8_fang']; this.delay = +(o.args[0]) || 28; }
        think() {
          if (this.mode === 1 && this.mt === 1) J.audio.play('tick');
          if (this.mode === 1 && this.mt < 28 - this.delay) this.mt = 28 - this.delay;
          if (this.mode !== 2) return super.think();
          // falling: as the icicle, but it shatters into bone chips
          const L = this.level;
          this.vy = Math.min(this.vy + 0.4, 7); this.y += this.vy;
          for (const e of L.entities) if (e !== this && e.enemy && !e.dying && !e.dead && J.overlap(this, e)) e.hit('shell', this);
          const t = L.room.tileAt(Math.floor(this.cx / TS), Math.floor((this.y + this.h) / TS));
          if (J.tiles.SOLID.has(t) || t === J.tiles.T.ONEWAY || this.y > L.room.pxH) {
            this.dead = true; J.audio.play('break');
            L.particles.burst(this.cx, this.y + this.h, 10, { color: ['#f4ecd8', '#d8ccb0', '#a89a84'], speed: 2.5, angle: -Math.PI / 2, spread: 2, g: 0.2, life: 24, size: 2 });
          }
        }
        draw(ctx, cx, cy) {
          if (this.dying) return super.draw(ctx, cx, cy);
          const shake = this.mode === 1 ? (this.t % 4 < 2 ? 1 : -1) : 0;
          J.art.draw(ctx, this.mode === 1 ? 'w8_fang_shake' : 'w8_fang', Math.round(this.cx - cx) + shake, Math.round(this.y - cy), {});
        }
      }
      J.registerSpawn('fallbone', (L, x, y, a) => new FallBone(L, x, y, { args: a || [], edge: false }));
    }

    // ---- ashwind: a props2 `windzone` (same args) that also carries ash and embers, so a storm front
    //      reads from a distance in the grey ashen palette (the plain white streaks get lost there) ----
    const Wind = J.SPAWNERS.windzone;
    if (Wind) J.registerSpawn('ashwind', (L, x, y, a, room) => {
      const e = Wind(L, x, y, a, room), up = e.update.bind(e);
      e.update = () => {
        up();
        if (L.t % 2 || !e.onScreen(16)) return;
        const sp = Math.hypot(e.fx, e.fy) || 1, n = Math.max(1, Math.round((e.w * e.h) / 9000));
        for (let i = 0; i < n; i++) {
          const ember = Math.random() < 0.12, life = Math.min(70, Math.round((Math.abs(e.fx) ? e.w : e.h) / (sp * 3.4)) + 8);
          const x0 = e.fx > 0 ? e.x + J.rr(0, e.w * 0.5) : e.fx < 0 ? e.x + J.rr(e.w * 0.5, e.w) : e.x + J.rr(0, e.w);
          const y0 = e.fy < 0 ? e.y + J.rr(e.h * 0.5, e.h) : e.y + J.rr(0, e.h);
          L.particles.add(ember
            ? { type: 'ember', x: x0, y: y0, vx: e.fx * 3.2, vy: e.fy * 3.2 + J.rr(-0.2, 0.2), g: 0, life, size: 1 }
            : { x: x0, y: y0, vx: e.fx * J.rr(2.6, 3.8), vy: e.fy * J.rr(2.6, 3.8) + J.rr(-0.25, 0.25), g: 0, life, color: J.pick(['#e8e2e4', '#c4bcc0', '#9a9098', '#9a9098']), size: J.pick([1, 1, 2]), fade: true, wob: true });
        }
      };
      return e;
    });
  }

  // ---------------- helpers ----------------
  // windzone: a storm front w x h tiles from (x, y); dx/dy in tenths of a px per frame (+dx blows right)
  const wind = (m, x, y, w, h, dx, dy = 0, kind = 'ashwind') => m.e(x, y, `${kind}:${w}:${h}:${dx}:${dy}`);
  // a coin arc from (x, y) with n coins, peaking `lift` rows higher in the middle
  const arc = (m, x, y, n, lift) => m.coins(x, y, n, -lift);
  // a lava pool between columns (the theme's liquid is lava): clears the ground below the surface
  // only, so ceilings and spans built over it stay
  const lava = (m, x0, x1, top = 15) => { m.fill(x0, Math.min(top, 14), x1, m.h - 1, '.'); m.liquid(x0, x1, top); };

  // ============================================================
  // LEVEL 36 - ASHEN WASTES
  // Idea: the ash storm blows in fronts: lean into headwinds, ride tailwinds and thermals.
  // ============================================================
  (() => {
    const m = new R(276);
    m.ground(0, 275);
    // -- the hollow LEFT of the start (the world's "look behind you" secret): an ash ridge hides a
    //    burnt shrine with gem 1. Tell: two coins on the ridge lead left, off the edge of the screen.
    m.ground(4, 9, 12); m.ground(6, 7, 11);
    m.set(6, 9, '1'); m.coins(4, 10, 2); m.coins(8, 10, 2);
    m.set(12, 13, '+');
    arc(m, 13, 10, 5, 2);
    m.ground(21, 25, 11); m.ground(20, 20, 12);
    m.set(24, 9, 'o'); m.set(22, 9, 'o');
    m.set(31, 13, '@');
    // -- calm: the plain, a burnt stump, a block row with a hidden 1UP (the coin row skips a coin)
    m.str(36, 10, 'b?b');
    m.coins(40, 7, 2); m.hidden(42, 7, '1up'); m.coins(43, 7, 2);
    m.ground(46, 48, 13); m.ground(47, 47, 12);
    m.e(51, 13, 'rattle');
    // -- INTRO, storm front 1: a TAILWIND. First over a shallow trench (a miss costs nothing), then
    //    a lava gap it carries Jamie across. The coin arcs are drawn long, in the wind's shape.
    wind(m, 55, 6, 26, 8, 6);
    m.e(53, 10, 'magnetblock:10');
    m.fill(61, 14, 65, 15, '.');
    arc(m, 60, 10, 7, 2);
    lava(m, 71, 75);
    arc(m, 69, 9, 8, 3);
    m.e(79, 13, 'imp');
    // -- storm front 2: a HEADWIND. Spikes first (a heart), then lava; shorter jumps, so the gaps shrink
    wind(m, 84, 5, 22, 9, -6);
    m.fill(88, 13, 90, 13, '^');
    arc(m, 87, 10, 5, 1);
    lava(m, 96, 98);
    arc(m, 95, 10, 5, 1);
    m.ground(101, 106, 13);
    // -- rest + bell 1, the Mighty Hammer
    m.set(109, 13, 'k');
    m.str(112, 10, 'b!b'); m.items.push({ x: 113, y: 10, item: 'hammer' });
    m.e(117, 13, 'rattle:edge');
    // -- DEVELOP: a THERMAL. An updraft over a lava crack lifts Jamie onto the mesa; coins mark it.
    lava(m, 122, 123);
    wind(m, 121, 3, 4, 12, 0, -20);
    m.coinCol(122, 5, 4);
    m.ground(125, 145, 5);
    m.coins(126, 3, 3);
    // the Dread Knight's debut: alone, on 13 flat tiles
    m.e(137, 4, 'dknight');
    // down the far side: a coin line marks the drop. The mesa's foot hides a cracked-wall pocket
    // with gem 2, and the world's first BOMB BLOCK hangs right beside it: bonk it, RUN, and the
    // blast opens the wall (the Hammer smashes it too).
    m.coinCol(148, 6, 5);
    m.col(145, 10, 'xx'); m.fill(141, 10, 144, 11, '.');
    m.set(142, 11, '2'); m.coins(143, 11, 1); m.set(141, 11, 'o');
    m.e(146, 10, 'bombblock');
    m.coins(148, 13, 2);
    // -- lava jets, taught on solid ground (a burn costs a heart)
    m.e(154, 13, 'lavajet:4:150:0:50');
    m.e(158, 13, 'lavajet:4:150:50:50');
    m.e(162, 13, 'lavajet:4:150:100:50');
    m.coins(156, 11, 1); m.coins(160, 11, 1);
    // -- TWIST: crosswinds over the lava lake. Every gap blows its own way: the long gaps are only
    //    crossable with the tailwind behind Jamie, the short ones fight him; a jet and a blob below
    lava(m, 166, 196, 14);
    for (const [x0, x1] of [[167, 169], [176, 178], [182, 184], [191, 193]]) m.fill(x0, 12, x1, 16, '#');
    wind(m, 170, 6, 6, 8, 7); wind(m, 179, 6, 3, 8, -4); wind(m, 185, 6, 6, 8, 7); wind(m, 194, 6, 3, 8, -4);
    m.e(180, 13, 'lavajet:6:150:0:50');
    m.e(195, 13, 'magma:1:6');
    arc(m, 170, 9, 6, 3); arc(m, 179, 10, 3, 1); arc(m, 185, 9, 6, 3); arc(m, 194, 10, 3, 1);
    // -- rest + bell 2 before the set piece, the Gale Horn; a thermal by the bell lifts Jamie to a
    //    ledge where the bonus door shimmers into view
    m.set(199, 13, 'k');
    m.lucky(202, 10, 'gale');
    wind(m, 205, 4, 2, 10, 0, -18);
    m.coinCol(205, 6, 5);
    m.fill(204, 2, 212, 3, '#'); m.fill(208, 6, 212, 6, '#');
    m.door(210, 5, { to: 'shaft', door: 0, secret: true, hidden: true });
    m.coins(208, 5, 1);
    m.ground(212, 216, 12); m.door(214, 11, { hidden: true });
    // -- SET PIECE, the firestorm: the strongest tailwind carries Jamie in 6-tile leaps (impossible in
    //    still air) over the lake while lava jets erupt in a wave that rolls ahead of him: arrive at
    //    speed and each jet has just sunk. The wind never stops pushing, so waiting means bracing.
    lava(m, 217, 252, 14);
    wind(m, 216, 3, 37, 11, 7);
    for (const x of [223, 233, 243]) m.str(x, 12, '----');
    for (const x of [216, 226, 236, 246]) arc(m, x + 1, 9, 7, 3);
    m.e(219, 13, 'lavajet:7:180:150:56');
    m.e(229, 13, 'lavajet:7:180:100:56');
    m.e(239, 13, 'lavajet:7:180:50:56');
    m.e(249, 13, 'lavajet:7:180:0:56');
    // -- CONCLUDE: a storm spirit gusts Jamie toward the last knight; then a thermal by the bell
    m.e(256, 9, 'gusty:7:r');
    m.e(263, 13, 'dknight');
    wind(m, 267, 3, 2, 11, 0, -14);
    m.coinCol(267, 4, 3);
    m.set(270, 13, 'E');
    const main = m.room({ reachHints: [[120, 13, 126, 4], [205, 13, 209, 5]] });

    // bonus: a thermal shaft (vertical coin shaft): the updraft carries Jamie past ember ledges to gem 3
    const b = new R(28, 34, { theme: 'ashen', indoor: true, bgwall: 'all', ambient: 'embers', music: 'dominion' });
    b.fill(0, 0, 27, 1, '#'); b.fill(0, 0, 5, 33, '#'); b.fill(22, 0, 27, 33, '#'); b.ground(0, 27, 31);
    b.door(7, 30, { to: 'main', door: 1 });
    wind(b, 12, 4, 4, 27, 0, -20);
    b.coinCol(13, 6, 22); b.coinCol(14, 6, 22);
    for (const [x0, x1, y] of [[6, 10, 26], [17, 21, 21], [6, 10, 16], [17, 21, 11]]) { b.fill(x0, y, x1, y, '-'); b.coins(x0 + 1, y - 1, 4); }
    b.fill(6, 6, 10, 6, '#'); b.set(7, 5, '3'); b.coins(8, 5, 3);
    b.fill(17, 6, 21, 6, '#'); b.coins(17, 5, 5);
    b.e(19, 30, 'lavajet:3:140:0:40'); b.coins(18, 29, 1); b.coins(20, 29, 1);
    J.addLevel(36, {
      name: 'Ashen Wastes', short: '36 ASHEN WASTES', theme: 'ashen', music: 'dominion', tagline: 'LEAN INTO THE STORM!', secrets: 4, par: 240,
      rooms: { main, shaft: b.room({ reachHints: [[13, 30, 8, 5]] }) },
    });
  })();

  // ============================================================
  // LEVEL 37 - BONEFIELD BRIDGE
  // Idea: the bridge of bones gives way under Jamie, so speed is safety: crumbling ribs, sinking
  // donut rafts and boost pads that fling him over the broken spans. Two routes between the bells:
  // the giant's spine (Cloud Shoes) above, the lava river under its ribs (Surf Board) below.
  // ============================================================
  (() => {
    const m = new R(284);
    m.ground(0, 283);
    m.set(3, 13, '@');
    arc(m, 7, 11, 4, 1);
    m.str(13, 10, 'b?b?');
    m.e(23, 13, 'rattle');
    // -- INTRO: a rib bridge over a dry ditch. It crumbles behind Jamie; stop and he only drops into
    //    the ditch (the coins down there say so), from where he hops out.
    m.pit(31, 37); m.fill(31, 14, 37, 14, '='); m.fill(31, 16, 37, 16, '#');
    m.coins(31, 12, 7); m.coins(32, 15, 5);
    // a fallen rib hangs over the path with two shards loose under it: they rattle as Jamie passes
    // and drop behind him. A lone coin floats where a hidden block waits: the step up onto the rib,
    // where gem 1 lies.
    m.fill(43, 8, 54, 8, 'X');
    m.e(46, 9, 'fallbone'); m.e(51, 9, 'fallbone');
    m.coins(45, 12, 3); m.coins(50, 12, 3);
    m.set(40, 10, 'o'); m.hidden(40, 11, 'coin');
    m.set(49, 7, '1'); m.coins(45, 7, 3); m.coins(51, 7, 3);
    // the first real crossing: a crumbling rib bridge over lava (just keep running)
    lava(m, 59, 68); m.fill(59, 14, 68, 14, '=');
    m.coins(59, 12, 10);
    // -- DEVELOP: boost pads. The first flings Jamie over another dry ditch (a miss is a hop out),
    //    the second over lava. The coin arcs draw the flight.
    m.e(74, 13, 'boostpad:r');
    m.pit(81, 89); m.fill(81, 16, 89, 16, '#');
    arc(m, 78, 11, 14, 3);
    m.coins(83, 15, 5);
    m.e(95, 13, 'boostpad:r');
    lava(m, 100, 108);
    arc(m, 98, 11, 13, 3);
    // -- Cinderdrip debut, alone, under a low slab of ribs (bonk the slab beside it to drop it)
    m.fill(110, 9, 117, 9, 'X');
    m.e(113, 10, 'drip');
    m.coins(110, 13, 2); m.coins(116, 13, 2);
    m.set(119, 13, 'k');
    // the Cloud Shoes perch (secret): a rib shelf far out from the spine's tip, too far without them
    m.fill(119, 6, 121, 7, 'X'); m.set(119, 5, '+'); m.e(120, 5, 'chest:coins25');
    // Soulbound debut, alone, on flat ground: walk under the skulls while they are shut
    m.e(124, 10, 'soul');
    // -- THE FORK. Up the bone steps to the spine (Cloud Shoes in reach up there) or down under it
    //    to the river (Surf Board in the first rib's shade).
    m.ground(127, 128, 12); m.ground(129, 131, 10);
    m.coins(127, 11, 2); m.coins(129, 9, 3);
    m.fill(133, 6, 197, 7, 'X');
    for (const [x0, x1] of [[146, 152], [161, 168], [179, 189]]) m.fill(x0, 6, x1, 7, '.');
    m.lucky(136, 3, 'cloud');
    m.lucky(135, 10, 'surf');
    lava(m, 139, 197);
    // UPPER: the spine. A soul gate, a donut over the first break, a boost leap, a donut chain,
    // and at its tail a doorway hidden in the bone (the bonus room).
    m.e(141, 3, 'soul:2');
    m.e(148, 6, 'donut:2'); m.coins(148, 5, 2);
    m.e(159, 5, 'boostpad:r');
    arc(m, 161, 4, 8, 1);
    m.coins(170, 5, 6);
    m.e(181, 6, 'donut:2'); m.e(185, 6, 'donut:2'); m.coins(181, 5, 2); m.coins(185, 5, 2);
    m.door(194, 5, { to: 'ossuary', door: 0, secret: true, hidden: true });
    m.coins(191, 5, 2);
    // LOWER: the river under the ribs. Islands, a crumbling raft, sinking donuts, a boost leap
    // with gem 2 at the top of its arc, and at the end a lava tunnel only a surfer can enter.
    m.fill(142, 14, 146, 16, 'X');
    m.e(144, 8, 'fallbone');
    m.fill(147, 14, 152, 14, '=');
    m.fill(153, 14, 156, 16, 'X');
    m.e(155, 8, 'drip');
    m.e(159, 14, 'donut:2'); m.e(163, 14, 'donut:2');
    m.coins(159, 13, 2); m.coins(163, 13, 2);
    m.fill(168, 14, 173, 16, 'X');
    m.e(171, 13, 'boostpad:r');
    arc(m, 174, 11, 4, 2); m.set(180, 8, '2'); m.coins(182, 10, 1);
    m.fill(183, 14, 187, 16, 'X');
    m.fill(188, 14, 191, 14, '=');
    m.fill(192, 14, 195, 16, 'X');
    // -- the routes meet on a bone plateau; bell 2. Under it, the surfer's tunnel to a treasure nook.
    m.fill(198, 11, 215, 12, 'X'); m.fill(214, 13, 215, 16, 'X');
    lava(m, 196, 209); m.fill(198, 13, 213, 14, '.'); m.fill(210, 15, 213, 16, 'X');
    m.set(211, 14, '+'); m.e(212, 14, 'chest:coins30'); m.coins(201, 13, 6);
    m.coins(196, 11, 2);
    m.set(203, 10, 'k');
    m.e(209, 7, 'slotblock');
    m.door(207, 10, { hidden: true });
    // -- SET PIECE, the collapse: one long crumbling deck under a roof of ribs. Shards drop as Jamie
    //    passes, the deck falls away behind him (hop the hole in the second deck), and two broken spans need
    //    the boost pads' full fling. Gem 3 hangs at the top of the second fling.
    m.e(218, 13, 'boostpad:r');
    lava(m, 220, 262);
    m.fill(221, 5, 261, 6, 'X');
    m.fill(220, 14, 227, 14, '='); m.fill(228, 14, 229, 16, 'X'); m.e(229, 13, 'boostpad:r');
    for (const x of [222, 225]) m.e(x, 7, 'fallbone:20');
    m.coins(220, 12, 8);
    arc(m, 230, 11, 9, 3);
    m.fill(239, 14, 243, 16, 'X');
    m.coins(240, 12, 3);
    m.fill(244, 14, 246, 14, '='); m.fill(249, 14, 251, 14, '='); m.fill(252, 14, 253, 16, 'X'); m.e(253, 13, 'boostpad:r');
    for (const x of [245, 248, 251]) m.e(x, 7, 'fallbone:20');
    m.coins(244, 12, 3); arc(m, 246, 11, 4, 1); m.coins(249, 12, 3);
    arc(m, 254, 11, 4, 2); m.set(259, 9, '3'); arc(m, 261, 10, 3, 1);
    // -- CONCLUDE: the far bank and the last of the bone guard: a soul gate, then a skeleton
    m.e(273, 10, 'soul');
    m.e(278, 13, 'rattle');
    for (let x = 264; x <= 270; x++) m.e(x, 10, x === 270 ? 'domino:a:heart' : 'domino:a');
    m.coins(265, 12, 3);
    m.set(281, 13, 'E');
    const main = m.room({
      // reach.js models the boost pads cautiously and not the hidden step: the gem-1 step and the
      // two boosted gem jumps are proven by L37_gem1, L37_river and L37_collapse
      reachHints: [[40, 13, 43, 7], [171, 13, 180, 8], [253, 13, 259, 9]],
    });

    // bonus: the ossuary, a red-coin ring. Through the ring, eight red coins on the rib ledges and the
    // floor; a boost pad starts the run. Fifteen seconds.
    const b = new R(34, 17, { theme: 'bone', indoor: true, bgwall: 'all', ambient: 'dust', music: 'dominion' });
    b.ground(0, 33); b.fill(0, 0, 33, 1, 'X'); b.fill(0, 0, 1, 16, 'X'); b.fill(32, 0, 33, 16, 'X');
    b.door(3, 13, { to: 'main', door: 1 });
    b.e(6, 12, 'redring:1up:15');
    for (const x of [4, 15, 24, 29]) b.set(x, 11, 'T');
    b.e(9, 13, 'boostpad:r');
    for (const [x0, x1, y] of [[12, 15, 10], [20, 23, 10], [8, 11, 6], [16, 19, 7], [24, 27, 6]]) b.fill(x0, y, x1, y, '-');
    for (const [x, y] of [[13, 9], [22, 9], [9, 5], [18, 6], [26, 5], [29, 13], [17, 13], [30, 9]]) b.e(x, y, 'redcoin');
    b.fill(29, 11, 31, 11, '-');
    b.coins(12, 13, 4); b.coins(21, 13, 4);
    J.addLevel(37, {
      name: 'Bonefield Bridge', short: '37 BONEFIELD BRIDGE', theme: 'bone', music: 'dominion', tagline: 'KEEP RUNNING - IT WON\'T HOLD!', secrets: 4, par: 260,
      rooms: { main, ossuary: b.room() },
    });
  })();

  // ============================================================
  // LEVEL 38 - OBSIDIAN LABYRINTH
  // Idea: keys open the way. Three gates, three keys, each found a different way: up a teleporter
  // into a sealed gallery, at the top of a switch-block stair, at the end of a teleporter climb.
  // The rooms are dark: lamps stay lit once touched, and they mark the way back.
  // ============================================================
  (() => {
    const m = new R(232);
    m.ground(0, 231);
    // the far west: the Reliquary pocket behind a pane of glass (the world's pair super-secret:
    // Blink through the glass wall, then Thunder the conduit inside). A torch marks the glass.
    m.fill(0, 0, 1, 16, 'X'); m.fill(2, 0, 4, 9, 'X'); m.fill(5, 3, 6, 9, 'X');
    m.e(5, 13, 'glasswall:4:2');
    m.door(3, 13, { to: 'reliquary', door: 0, secret: true });
    m.set(7, 10, 'T');
    m.set(9, 13, '@');
    m.e(11, 13, 'lamp:120:on');
    // -- INTRO: the ability fork, three item blocks for two slots: Thunder Rod, Blink Charm,
    //    Shadow Cloak. Thunder downs hound pairs, Cloak opens the laser cache in the gallery, and
    //    only Blink + Thunder together open the Reliquary behind Jamie. Lamps, the Gloomhound's debut.
    m.lucky(13, 10, 'thunder'); m.set(14, 10, 'b'); m.lucky(15, 10, 'blink'); m.set(16, 10, 'b'); m.lucky(17, 10, 'cloak');
    m.e(19, 13, 'lamp');
    m.coins(21, 12, 3);
    m.e(28, 13, 'hound');
    m.e(24, 10, 'seerblock:14');
    m.e(36, 13, 'lamp');
    m.coins(31, 12, 3);
    // -- GATE 1: a corridor under a mass of obsidian, shut by a lock. A teleporter pad by the door
    //    leads up into the sealed gallery inside the rock: key 1, the Hexmage's debut, gem 1.
    m.fill(40, 0, 79, 8, 'X'); m.fill(44, 3, 66, 6, '.');
    m.e(52, 13, 'tele:1'); m.e(46, 6, 'tele:1');
    m.coins(50, 12, 2); m.coins(53, 12, 2);
    m.e(48, 6, 'lamp');
    m.e(57, 6, 'mage');
    m.set(55, 4, '1'); m.coins(60, 5, 3);
    m.e(64, 6, 'key');
    // the gallery's far end: a laser grid (Shadow Cloak only) seals a little relic cache
    m.fill(67, 3, 72, 6, '.'); m.e(67, 6, 'lasergrid:4');
    m.set(70, 6, '+'); m.e(71, 6, 'chest:1up'); m.coins(68, 4, 3);
    m.e(62, 6, 'lamp');
    m.e(72, 9, 'lock:5');
    m.e(69, 13, 'lamp');
    m.set(76, 13, 'k');
    // -- GATE 2: the switch-block stair. Bump the red switch: the stair to key 2 appears, but the
    //    red bridge over the lava goes. Climb, take the key, flip it back, cross.
    m.set(81, 10, '?');
    m.e(84, 13, 'lamp');
    m.e(88, 10, 'switch:red');
    for (const [x, y] of [[91, 11], [92, 11], [94, 9], [95, 9], [97, 7], [98, 7]]) m.e(x, y, 'sblock:red:off');
    m.fill(99, 6, 104, 6, 'X');
    m.e(101, 5, 'key'); m.set(103, 5, '2');
    m.door(100, 5, { to: 'vault', door: 0, secret: true, hidden: true });
    lava(m, 106, 113);
    for (let x = 106; x <= 113; x++) m.e(x, 14, 'sblock:red:on');
    m.coins(107, 12, 6);
    m.door(116, 13, { hidden: true });
    m.e(119, 13, 'lamp');
    m.fill(118, 0, 129, 8, 'X');
    m.e(124, 9, 'lock:5');
    // -- TWIST, gate 3: a wall of obsidian with a slot near the top. A teleporter lifts Jamie to a
    //    ledge; he climbs to the slot, takes key 3 there and drops down the far side to the gate.
    m.e(131, 13, 'lamp');
    m.e(134, 13, 'tele:2');
    m.fill(137, 8, 143, 8, 'X'); m.e(138, 7, 'tele:2');
    m.e(142, 7, 'lamp');
    m.fill(145, 6, 149, 6, 'X');
    m.fill(150, 0, 152, 13, 'X'); m.fill(150, 4, 152, 5, '.');
    m.e(151, 5, 'key');
    m.coins(146, 5, 3);
    m.fill(153, 6, 155, 6, 'X'); m.coinCol(157, 7, 5);
    m.e(162, 13, 'hound');
    m.e(166, 13, 'lamp');
    m.fill(168, 0, 179, 8, 'X');
    m.e(172, 9, 'lock:5');
    m.set(176, 13, 'k');
    m.e(179, 10, 'frostblock');
    // -- SET PIECE, the hall of hexes: obsidian stepping stones over a lava hall, two Hexmages
    //    blinking between them, lamps to light on the way, a soul gate at the end
    lava(m, 181, 214);
    for (const [x0, x1, y] of [[183, 185, 12], [189, 191, 10], [195, 197, 12], [201, 203, 9], [207, 209, 11], [212, 214, 12]]) m.fill(x0, y, x1, 16, 'X');
    m.e(184, 11, 'lamp'); m.e(196, 11, 'lamp'); m.e(208, 10, 'lamp');
    m.e(190, 9, 'mage'); m.e(202, 8, 'mage');
    for (const [x, y] of [[187, 9], [193, 9], [199, 8], [205, 8], [210, 9]]) m.coins(x, y, 1);
    m.e(219, 10, 'soul');
    m.e(223, 13, 'lamp');
    m.set(227, 13, 'E');
    const main = m.room(); // reach.js models teleporters, keys, locks and switch blocks

    // the Reliquary (pair super-secret, lock 2 of 2): a dead conduit on the floor of the
    // antechamber. Only a Thunder bolt lights it, and while it is lit the portcullis to the relic
    // hall stays up (10 s). Jamie can only be in here with Blink, so the pair is Blink + Thunder.
    const r = new R(32, 17, { theme: 'obsidian', indoor: true, bgwall: 'all', ambient: 'motes', music: 'dominion' });
    r.ground(0, 31); r.fill(0, 0, 31, 3, 'X'); r.fill(0, 0, 1, 16, 'X'); r.fill(30, 0, 31, 16, 'X');
    r.fill(2, 4, 12, 8, 'X'); r.fill(13, 4, 17, 10, 'X');
    r.door(4, 13, { to: 'main', door: 0 });
    r.e(6, 13, 'lamp:120:on');
    r.e(10, 13, 'conduit:a:10');
    r.e(15, 13, 'gate:a:3');
    r.e(19, 13, 'lamp:120:on'); r.e(28, 13, 'lamp:120:on');
    r.fill(21, 10, 26, 10, 'X'); r.set(22, 9, '+'); r.e(25, 9, 'chest:1up');
    r.coins(21, 12, 6); r.coins(22, 7, 4);
    r.e(27, 13, 'chest:coins30');

    // bonus: the switch vault (mini-puzzle): the red stair takes Jamie up, but the red wall stays
    // shut while the stair stands; flip it again from the landing to open the way to gem 3
    const v = new R(30, 17, { theme: 'obsidian', indoor: true, bgwall: 'all', ambient: 'motes', music: 'dominion' });
    v.ground(0, 29); v.fill(0, 0, 29, 2, 'X'); v.fill(0, 0, 1, 16, 'X'); v.fill(28, 0, 29, 16, 'X');
    v.door(3, 13, { to: 'main', door: 2 });
    v.e(5, 13, 'lamp:130:on');
    v.e(7, 10, 'switch:red');
    for (const [x, y] of [[10, 11], [13, 9], [16, 7]]) v.e(x, y, 'sblock:red:off');
    v.fill(18, 6, 20, 6, 'X'); v.e(19, 3, 'switch:red');
    for (let y = 3; y <= 6; y++) v.e(21, y, 'sblock:red:off');
    v.fill(22, 6, 26, 6, 'X'); v.set(25, 5, '3'); v.coins(22, 5, 3);
    v.coins(10, 13, 6); v.e(24, 13, 'lamp:110:on');
    J.addLevel(38, {
      name: 'Obsidian Labyrinth', short: '38 OBSIDIAN LABYRINTH', theme: 'obsidian', music: 'dominion', tagline: 'THREE GATES, THREE KEYS', secrets: 4, par: 300,
      rooms: { main, reliquary: r.room(), vault: v.room() },
    });
  })();

  // ============================================================
  // LEVEL 39 - GAUNTLET OF ECHOES
  // Idea: a tower of short chambers, each an echo of an earlier world's trick at full difficulty:
  // jungle ropes, cannon barrels, the moon's low gravity, a flooded vault, then the storm spire
  // where they all come back at once. A bell every two chambers. Climb from the bottom to the top.
  // ============================================================
  (() => {
    const W = 34, H = 122, m = new R(W, H, { music: 'dominion' });
    m.ground(0, W - 1, 119);
    m.fill(0, 0, 1, H - 1, 'X'); m.fill(W - 2, 0, W - 1, H - 1, 'X');
    // -- CHAMBER 1, the rope garden (World 2's jungle): two ropes over floors of crystal spikes,
    //    a little island between them
    m.set(4, 118, '@'); m.lucky(5, 115, 'grapple'); // a Grapple Hook for the spire's hook ring
    m.fill(8, 118, 14, 118, '^'); m.fill(19, 118, 23, 118, '^');
    m.e(11, 110, 'rope:6:50:0'); m.e(21, 110, 'rope:6:50:180');
    m.coins(15, 117, 4); arc(m, 9, 115, 6, 1); arc(m, 19, 115, 6, 1);
    // the climb on mirror ledges stacked by the far wall, a Shygeist hiding behind Jamie's back
    for (const y of [115, 112, 109, 106]) m.fill(26, y, 31, y, '-');
    m.e(16, 105, 'shygeist');
    m.coins(27, 111, 4); m.coins(27, 105, 4);
    // -- CHAMBER 2, the cannon shaft (World 3's barrels): a chain of barrels over a spiked floor
    m.fill(2, 102, 23, 103, '#');
    m.fill(3, 101, 18, 101, '^');
    m.e(21, 100, 'barrel:u:hold:6'); m.e(21, 94, 'barrel:l:hold:7'); m.e(14, 94, 'barrel:u:hold:6');
    m.e(14, 88, 'barrel:r:hold:7'); m.e(21, 88, 'barrel:u:auto:5');
    m.coins(15, 94, 5); m.coins(15, 88, 5);
    m.fill(18, 84, 24, 84, '-'); m.set(22, 83, 'k');
    // the bonus door, hidden at the end of a far ledge
    m.fill(5, 84, 11, 84, '-'); m.door(6, 83, { to: 'rush', door: 0, secret: true, hidden: true });
    m.coins(8, 83, 3);
    // -- CHAMBER 3 and 4 are rooms of their own: up to the moon door
    m.fill(26, 80, 31, 80, '#'); m.door(28, 79, { to: 'moon', door: 0 });
    m.coins(25, 82, 1);
    // back from the moon: the flood door on the same ledge
    m.fill(22, 70, 30, 70, '#'); m.door(24, 69, { to: 'moon', door: 1 }); m.door(29, 69, { to: 'flood', door: 0 });
    m.e(27, 66, 'heartblock'); m.lucky(23, 66, 'stone'); // Stone Skin sinks in the flooded vault
    // back from the flood: bell 2
    m.fill(2, 60, 9, 60, '#'); m.door(3, 59, { to: 'flood', door: 1 }); m.set(7, 59, 'k');
    // -- SET PIECE, the storm spire: everything at once. An updraft pins Jamie under a slab and he
    //    steps onto a ledge; a barrel cannon fires him up; a rope swings him across under a storm
    //    spirit's gusts; a balloon block lifts him past gem 3; two last jumps to the goal.
    wind(m, 11, 44, 3, 16, 0, -20, 'windzone');
    m.fill(10, 42, 22, 43, '#'); m.fill(15, 46, 21, 46, '#');
    m.coinCol(12, 48, 8);
    m.e(23, 45, 'barrel:u:hold:8');
    m.fill(20, 38, 30, 38, '-'); m.coinCol(23, 39, 4);
    m.e(29, 35, 'gusty:6:l');
    m.e(16, 30, 'rope:5:50:0');
    m.fill(2, 35, 12, 35, '-'); m.coins(13, 34, 3);
    m.e(8, 31, 'balloonblock');
    m.fill(2, 26, 4, 26, '-'); m.set(3, 25, '3');
    m.coinCol(8, 23, 5);
    m.fill(15, 26, 22, 26, '#');
    m.fill(24, 22, 30, 22, '#');
    m.fill(12, 18, 21, 18, '#'); m.set(14, 17, 'E'); m.e(17, 17, 'juggler:1'); // the last guard, between the landing and the goal
    m.coins(22, 20, 2);
    // secret (Grapple Hook lock): a hook ring over the drop beside the goal ledge swings Jamie up to a
    // roofed shelf on the east wall
    m.e(24, 11, 'hookring');
    m.fill(28, 14, 31, 14, '#'); m.fill(27, 10, 31, 10, '#');
    m.set(29, 13, '+'); m.e(31, 13, 'chest:coins30'); m.coins(28, 12, 3);
    const main = m.room({
      reachHints: [[10, 59, 16, 45], [9, 34, 16, 25]], // the updraft (wind is not simulated) and the balloon ride that rises before it steers east (L39_balloon)
    });
    // the moon (World 5's low gravity): long floaty leaps over a void, copycat moon rabbits, a quake
    // block to flip them, gem 1 floating high over the second gap
    const mo = new R(64, 17, { theme: 'echo', gravity: 0.55, ambient: 'stars', music: 'dominion' });
    mo.ground(0, 63); mo.fill(0, 0, 1, 16, 'X'); mo.fill(62, 0, 63, 16, 'X');
    mo.door(3, 13, { to: 'main', door: 3 });
    mo.e(7, 10, 'quakeblock:2');
    mo.pit(12, 20); mo.fill(21, 10, 27, 16, '#'); mo.pit(28, 35); mo.fill(36, 8, 41, 16, '#'); mo.pit(42, 49); mo.fill(50, 11, 55, 16, '#');
    mo.e(10, 13, 'lunabun'); mo.e(41, 7, 'lunabun');
    arc(mo, 12, 9, 10, 4); arc(mo, 42, 7, 8, 3);
    mo.set(38, 5, '1'); mo.coins(37, 4, 1); mo.coins(39, 4, 1); mo.coins(30, 6, 3);
    mo.door(60, 13, { to: 'main', door: 2 });
    // the flooded vault (World 4's water): dive under the dividing wall past the snapjaws
    const fl = new R(40, 24, { theme: 'echo', swim: true, indoor: true, bgwall: 'all', ambient: 'bubbles', music: 'dominion' });
    fl.liquid(2, 37, 6); fl.ground(0, 39, 21);
    fl.fill(0, 0, 39, 1, 'X'); fl.fill(0, 0, 1, 23, 'X'); fl.fill(38, 0, 39, 23, 'X');
    fl.fill(2, 6, 7, 6, '#'); fl.door(4, 5, { to: 'main', door: 4 });
    fl.fill(18, 2, 21, 15, 'X');
    fl.e(12, 13, 'chomper'); fl.e(26, 17, 'chomper'); fl.e(31, 10, 'chomper');
    fl.coinCol(10, 8, 8); fl.coins(17, 18, 6); fl.coinCol(30, 8, 6);
    fl.set(28, 20, '2');
    // secret (Stone Skin lock): a pressure plate on the floor under the entry ledge. Swimming Jamie is
    // too light; a statue sinks onto it and the grotto under the exit ledge opens for good.
    fl.e(6, 20, 'plate:s');
    fl.fill(33, 15, 37, 17, 'X'); fl.e(33, 20, 'gate:s:3');
    fl.set(35, 20, '+'); fl.e(36, 20, 'chest:1up'); fl.coins(34, 18, 3);
    fl.fill(32, 6, 37, 6, '#'); fl.door(35, 5, { to: 'main', door: 0 });
    // bonus: the coin rush (p-switch): the brick wall turns to coins for ten seconds; behind it a
    // pinata block and a coin cellar
    const ru = new R(30, 17, { theme: 'echo', indoor: true, bgwall: 'all', ambient: 'sparkle', music: 'dominion' });
    ru.ground(0, 29); ru.fill(0, 0, 29, 1, 'X'); ru.fill(0, 0, 1, 16, 'X'); ru.fill(28, 0, 29, 16, 'X');
    ru.door(3, 13, { to: 'main', door: 1 });
    ru.e(7, 13, 'pswitch:10');
    ru.fill(14, 2, 15, 13, 'b');
    ru.e(21, 10, 'pinatablock:6:1up');
    ru.coins(17, 13, 10); ru.coins(17, 8, 10); ru.fill(9, 9, 12, 9, 'b'); ru.coins(9, 6, 4);
    J.addLevel(39, {
      name: 'Gauntlet of Echoes', short: '39 GAUNTLET OF ECHOES', theme: 'echo', music: 'dominion', tagline: 'EVERY WORLD ANSWERS BACK', secrets: 3, par: 300,
      rooms: { main, moon: mo.room(), flood: fl.room({ reachHints: [[31, 7, 33, 5]] }), rush: ru.room() },
    });
  })();

  // ============================================================
  // LEVEL 40 - THRONE OF VELSCOUR (final level)
  // Idea: the final exam. Storm the Demon Lord's keep through four halls, each one of the world's
  // hazards turned up (fire bars, pendulum axes over lava, a laser corridor, then all of them at
  // once), with his elite guard between them. Then the long red-carpet hall: a rest, hearts and a
  // choice of weapons, a last bell, and the throne room door.
  // ============================================================
  (() => {
    const m = new R(212, 17, { indoor: true, bgwall: 'windows', ambient: 'embers', music: 'dominion' });
    m.ground(0, 211);
    m.fill(0, 0, 211, 1, 'X'); m.fill(0, 0, 0, 16, 'X'); m.fill(211, 0, 211, 16, 'X');
    // -- GATEHOUSE. A Shadow Cloak in a lucky block. Behind Jamie, through a pane of glass, a little
    //    reliquary: only Blink (World 8's own trick) crosses it.
    m.fill(1, 2, 4, 10, 'X');
    m.e(4, 13, 'glasswall:3:1');
    m.set(2, 13, '+'); m.e(3, 13, 'chest:1up');
    m.set(6, 13, '@');
    m.set(5, 10, 'T');
    m.set(8, 10, 'b'); m.lucky(9, 10, 'cloak'); m.set(10, 10, 'b');
    m.coins(11, 12, 3);
    // a guard cell with a laser grid for a door (Shadow Cloak only): the cloak's first use, right
    // after the block. Its roof is the step on.
    m.fill(15, 10, 22, 13, 'X'); m.fill(15, 11, 21, 13, '.'); m.e(15, 13, 'lasergrid:3');
    m.set(18, 13, '+'); m.e(20, 13, 'chest:coins30'); m.coins(16, 12, 2);
    m.coins(16, 9, 6);
    // the Hauntmail's debut, alone on open floor
    m.e(29, 13, 'mail');
    m.set(25, 10, 'T'); m.set(33, 10, 'T');
    // -- HALL OF FIRE BARS: a bar on the floor to hop, one hanging to run under, one more on the floor
    m.e(40, 13, 'firebar:5:1.8:0');
    m.e(47, 9, 'firebar:6:-1.6:90');
    m.e(54, 13, 'firebar:5:2.0:180');
    m.coins(43, 12, 2); m.coins(50, 12, 2);
    m.e(58, 13, 'rattle');
    // -- THE AXE BRIDGE: stone piers over lava, pendulum axes sweeping the piers. Gem 1 hangs over
    //    the last gap: a bridge block on the fourth pier unrolls planks out to it.
    lava(m, 63, 95);
    for (const [x0, x1] of [[66, 68], [72, 74], [78, 80], [84, 86], [91, 93]]) m.fill(x0, 14, x1, 16, 'X');
    m.e(70, 2, 'pendulum:10:45:1:0'); m.e(82, 2, 'pendulum:10:45:1:120');
    m.e(85, 10, 'bridgeblock:r:7');
    m.fill(89, 7, 91, 7, '-'); m.set(90, 6, '1'); m.coins(87, 7, 2);
    m.coins(64, 11, 2); m.coins(70, 11, 2); m.coins(76, 11, 2); m.coins(82, 11, 2);
    m.set(99, 13, 'k');
    // -- THE GUARD HALL: the elite at once. A disco block makes them dance for five seconds.
    m.e(102, 10, 'discoblock:5');
    m.e(108, 13, 'dknight'); m.e(115, 13, 'mail');
    m.fill(110, 9, 116, 9, '-'); m.e(114, 8, 'mage');
    m.set(105, 10, 'T'); m.set(119, 10, 'T');
    // the treasury: a coin trail runs into the foot of the dais; its face is false
    m.coins(119, 13, 4);
    // -- THE LASER GALLERY (twist): a low corridor on the dais, beams dropping from the ceiling in
    //    turn. A clock block before it slows them down.
    m.e(121, 10, 'clockblock:8');
    m.fill(124, 10, 150, 13, 'X'); m.fill(124, 11, 124, 13, 'f'); m.fill(125, 11, 126, 13, '.');
    m.door(126, 13, { to: 'treasury', door: 0, secret: true, hidden: true });
    m.fill(127, 2, 148, 6, 'X');
    for (const [x, ph] of [[130, 0], [134, 50], [138, 100], [142, 0], [146, 50]]) m.e(x, 7, `laser:d:3:60:90:${ph}`);
    m.coins(131, 9, 15);
    m.set(152, 13, 'k');
    // -- SET PIECE, the Dominion's gauntlet: everything at once. Fire bars spin over the gaps of a
    //    lava hall, an axe swings over the first pier, gem 2 waits inside the bars' reach, a soul
    //    gate at the far end.
    lava(m, 155, 176);
    for (const [x0, x1, y] of [[158, 160, 14], [165, 167, 12], [172, 173, 14]]) m.fill(x0, y, x1, 16, 'X');
    m.e(159, 2, 'pendulum:10:45:1:60');
    m.e(164, 6, 'firebar:7:1.8:0'); m.e(168, 6, 'firebar:7:-1.8:90');
    m.set(166, 9, '2');
    m.e(180, 10, 'soul');
    // -- THE RED-CARPET HALL (rest beat): a heart block, three weapons for two hands (all of them
    //    hurt Velscour), the last bell and the throne room door.
    m.e(185, 10, 'heartblock');
    m.lucky(189, 10, 'hammer'); m.set(190, 10, 'b'); m.lucky(191, 10, 'boomerang'); m.set(192, 10, 'b'); m.lucky(193, 10, 'bomb');
    for (const x of [183, 188, 196, 201]) m.set(x, 10, 'T');
    m.set(197, 13, 'k');
    m.door(200, 13, { to: 'throne', door: 0 });
    // gem 3: the carpet runs on past the door into a wall; its foot is false
    m.coins(202, 13, 2);
    m.fill(204, 2, 210, 13, 'X'); m.fill(204, 11, 204, 13, 'f'); m.fill(205, 11, 209, 13, '.');
    m.set(206, 13, '+'); m.set(208, 13, '3'); m.coins(205, 12, 4);
    // the bridge block is the one thing here reach.js does not ride: L40_bridge_gem proves the hint
    const main = m.room({ reachHints: [[85, 13, 90, 6]] });
    // bonus: the Demon's treasury, a gilded vault of coin bricks: bonk your way up the shelves
    const t = new R(30, 17, { theme: 'throne', indoor: true, bgwall: 'all', ambient: 'sparkle', music: 'dominion' });
    t.ground(0, 29); t.fill(0, 0, 29, 1, 'X'); t.fill(0, 0, 0, 16, 'X'); t.fill(29, 0, 29, 16, 'X');
    t.door(3, 13, { to: 'main', door: 0 });
    t.fill(7, 10, 12, 10, 'c'); t.fill(14, 7, 19, 7, 'c'); t.fill(21, 4, 26, 4, 'c');
    t.coins(7, 13, 6); t.coins(14, 9, 6); t.coins(21, 6, 6);
    t.fill(22, 10, 27, 10, '-'); t.e(24, 9, 'chest:1up'); t.e(26, 13, 'chest:coins30');
    t.set(9, 6, 'T'); t.set(17, 3, 'T');
    const tempArena = () => {
      const a = new R(30, 16, { theme: 'throne', music: 'boss', bossGoal: [26, 13] });
      a.fill(0, 0, 29, 1, 'X'); a.ground(0, 29, 14); a.fill(0, 0, 0, 15, 'X'); a.fill(29, 0, 29, 15, 'X');
      a.door(2, 13, {}); a.e(22, 13, 'boss:velscour');
      return a.room();
    };
    J.addLevel(40, {
      name: 'Throne of Velscour', short: '40 THRONE OF VELSCOUR', theme: 'throne', music: 'dominion', tagline: 'THE DEMON LORD AWAITS', secrets: 4, par: 320, boss: true,
      rooms: { main, treasury: t.room(), throne: J.BOSS_ARENAS.velscour ? J.BOSS_ARENAS.velscour() : tempArena() },
    });
  })();
})();
