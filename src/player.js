'use strict';
/* Jamie: movement, abilities, damage, rendering. Units: px and px/frame at 60 Hz. */
(() => {
  const TS = J.TILE;
  const { T } = J.tiles;
  // ---- feel constants (see docs/DESIGN.md §3) ----
  const K = {
    RUN: 2.35, ACC: 0.17, DEC: 0.22, TURN: 0.34, AIR_ACC: 0.13, AIR_DEC: 0.045,
    G_UP: 0.264, G_DOWN: 0.45, MAX_FALL: 7.0, JUMP: 6.0, RUN_JUMP_BONUS: 0.35,
    CUT: -2.1, APEX_V: 1.0, COYOTE: 6, BUFFER: 7, STOMP: 4.4, STOMP_HELD: 6.3,
    WALL_COYOTE: 6, LEDGE: 3, // gecko: frames a wall-jump still works after leaving the wall; ledge lip (px) Jamie is popped up over
  };
  J.PHYS = K;
  const ABILITIES = ['flame', 'frost', 'yoyo', 'rocket', 'gecko', 'hardhat', 'pogo', 'jetpack', 'dash', 'umbrella', 'lantern', 'tiny'];
  J.ABILITIES = ABILITIES;
  // palette variants per power-up (jacket / scarf / shoes)
  const V = J.art.variant;
  V('flame', { J: '#6e0e1c', j: '#c02a26', i: '#ff7a4a', k: '#460818', R: '#c07a10', r: '#ffc22a', q: '#fff27a' });
  V('frost', { J: '#4a6aa8', j: '#a6d0f4', i: '#ffffff', k: '#2a3e7a', R: '#2a6ab8', r: '#5ab0f0', q: '#c8f0ff', t: '#e8f4ff' });
  V('yoyo', { J: '#3e1a6e', j: '#7a40c0', i: '#c08af0', k: '#280e4a', R: '#c0307a', r: '#ff5aa8', q: '#ffb0d8' });
  V('rocket', { B: '#a04010', b: '#ff8a20', c: '#ffe070', w: '#fff6c0', R: '#4a4a6a', r: '#8a8ab0', q: '#d0d0f0' });
  V('gecko', { J: '#1e5222', j: '#3e9a36', i: '#9be05a', k: '#123a16', R: '#c09010', r: '#ffd02a', q: '#fff27a' });
  V('hardhat', { J: '#b85a0a', j: '#ff9a1a', i: '#ffd060', k: '#7a3a06', t: '#e8e8f0', R: '#3a3a50', r: '#6a6a8a', q: '#a0a0c0' });
  V('pogo', { J: '#9a2a6a', j: '#e04a9a', i: '#ff9ad0', k: '#6a1a4a', R: '#2a8ab0', r: '#4ac0f0', q: '#b0f0ff' });
  V('jetpack', { J: '#3a3a58', j: '#6a6a90', i: '#b0b0d8', k: '#24243a', R: '#d04a1a', r: '#ff8a2a', q: '#ffd060' });
  V('dash', { J: '#1a1a4a', j: '#2e2e7a', i: '#5a5ac0', k: '#0e0e2e', R: '#c0208a', r: '#ff4ac0', q: '#ffb0f0' });
  V('umbrella', { J: '#5a3a8a', j: '#9a70d0', i: '#d0b0ff', k: '#3a2460', R: '#e0a020', r: '#ffd040', q: '#fff4a0' });
  V('lantern', { J: '#5a4a1a', j: '#8a7a3a', i: '#c8b870', k: '#3a2e10', R: '#a0302a', r: '#e85a3a', q: '#ffa070', t: '#e8dcc0' });
  V('tiny', {});
  const RAINBOW = ['#ff4a4a', '#ffa030', '#ffe040', '#5ae05a', '#40c0ff', '#a070ff'];
  RAINBOW.forEach((c, i) => V('rainbow' + i, { J: J.mixHex(c, '#000000', 0.45), j: c, i: J.mixHex(c, '#ffffff', 0.5), k: J.mixHex(c, '#000000', 0.65), r: RAINBOW[(i + 2) % 6], R: J.mixHex(RAINBOW[(i + 2) % 6], '#000000', 0.3), q: '#ffffff', p: RAINBOW[(i + 4) % 6], P: J.mixHex(RAINBOW[(i + 4) % 6], '#000000', 0.4) }));
  // scarf colours come from the palette variant (R / r / q) of the ability that tints it
  const SCARF_DEF = ['#a8341c', '#ef6c27', '#ffb65c'];
  const scarfOf = (kind) => { const v = kind && J.art.variants[kind]; return v && v.r ? [v.R || v.r, v.r, v.q || v.r] : SCARF_DEF; };
  // jacket from slot 1 + scarf from slot 2, as one cached palette variant
  // (slot 2 also lends its boots / extras where slot 1 leaves them alone, e.g. Rocket Boots' glow)
  const JACKET = ['J', 'j', 'i', 'k'], SCARF = ['R', 'r', 'q'];
  const lookOf = (a, b) => {
    if (a === 'tiny') a = null; if (b === 'tiny') b = null;
    if (!a && !b) return '';
    if (!b || a === b) return a;
    const name = (a || '') + '+' + b;
    if (!J.art.variants[name]) {
      const va = (a && J.art.variants[a]) || {}, vb = J.art.variants[b] || {}, o = {};
      for (const k in vb) if (!JACKET.includes(k) && !SCARF.includes(k)) o[k] = vb[k];
      for (const k in va) if (!SCARF.includes(k)) o[k] = va[k];
      for (const k of SCARF) if (vb[k]) o[k] = vb[k];
      V(name, o);
    }
    return name;
  };
  J.powerLook = lookOf;

  // ---- ability registry ----
  // J.POWERS[kind] = { action: true (has a button action), press(p, slot), hold(p, held, slot),
  //   tick(p), cool(p) -> 0..1 (HUD sweep), back(p, ctx, x, y, lay, sc), front(p, ctx, x, y, lay, sc) }
  // The twelve original abilities are handled inline below; abilities.js registers the new ones.
  const POWERS = {
    flame: { action: true }, frost: { action: true }, yoyo: { action: true }, dash: { action: true, cool: (p) => (p.canDash ? 0 : 1) }, hardhat: { action: true },
    rocket: {}, gecko: {}, pogo: {}, jetpack: {}, umbrella: {}, tiny: {},
  };
  J.POWERS = POWERS;
  const isAction = (k) => !!(k && POWERS[k] && POWERS[k].action);
  const pose = (name, fallback) => (J.JAMIE_POSES[name] ? name : fallback);

  // ---------------- session (carried between levels) ----------------
  J.session = {
    lives: 5, coins: 0, score: 0, hearts: 3, power: null, power2: null, lantern: false,
    reset() { this.lives = 5; this.coins = 0; this.score = 0; this.hearts = 3; this.power = null; this.power2 = null; this.lantern = false; },
    applyTo(p) {
      p.hearts = 3; this.hearts = 3;
      if (this.power === 'lantern') { this.power = null; this.lantern = true; } // ?power=lantern debug
      if (this.power2 === 'lantern') { this.power2 = null; this.lantern = true; }
      p.lantern = this.lantern; p.setPowers(this.power, this.power2, true);
    },
  };

  class Player {
    constructor(level) {
      this.level = level;
      this.isPlayer = true;
      this.w = 10; this.h = 22;
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
      this.facing = 1;
      this.onGround = false; this.coyote = 0; this.buffer = 0;
      this.hearts = 3; this.powers = [null, null]; this.age = [0, 0]; this.ageN = 0; this.slotFx = [null, null];
      this.cd = {}; this.cdMax = {}; this.mode = null; this.ghostT = 0; this.castT = 0; this.swingT = 0; this.after = [];
      this.iframes = 0; this.invincible = 0; this.mega = 0; this.magnet = 0; this.shield = false;
      this.state = 'normal'; this.stateT = 0;
      this.anim = 'idle'; this.animDist = 0; this.blinkT = 120;
      this.sqx = 1; this.sqy = 1;
      this.throwT = 0; this.cool = 0;
      this.jumpHeld = false; this.airJumps = 0; this.fuel = 120; this.dashT = 0; this.canDash = true;
      this.poundT = 0; this.wallDir = 0; this.wallLock = 0; this.wallCoyote = 0; this.wallSide = 0;
      this.climbing = false;
      this.scarf = Array.from({ length: 5 }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
      this.scarfInit = false;
      this.stompChain = 0;
      this.dropThrough = 0;
    }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get bottom() { return this.y + this.h; }
    // slot 1 is also readable as `power` (older code); has() is true for either slot
    get power() { return this.powers[0]; }
    has(kind) { return this.powers[0] === kind || this.powers[1] === kind; }
    canBreakBricks() { return this.has('hardhat') || this.mega > 0; }
    // which button(s) fire a slot: with two button abilities slot 1 = ACTION, slot 2 = ACTION2;
    // with only one, both buttons trigger it (one-button play still works)
    slotButtons(slot) {
      const a1 = isAction(this.powers[0]), a2 = isAction(this.powers[1]);
      if (!isAction(this.powers[slot])) return null;
      if (a1 && a2) return slot === 0 ? ['action'] : ['action2'];
      return ['action', 'action2'];
    }
    slotPressed(slot) { const b = this.slotButtons(slot); return !!b && b.some((k) => J.input.pressed[k]); }
    slotHeld(slot) { const b = this.slotButtons(slot); return !!b && b.some((k) => J.input.held[k]); }
    slotOf(kind) { return this.powers[0] === kind ? 0 : this.powers[1] === kind ? 1 : -1; }
    kindHeld(kind) { const i = this.slotOf(kind); return i >= 0 && this.slotHeld(i); }
    cooldown(kind) { const d = POWERS[kind]; if (d && d.cool) return d.cool(this); return this.cd[kind] > 0 && this.cdMax[kind] ? this.cd[kind] / this.cdMax[kind] : 0; }
    setCool(kind, n) { this.cd[kind] = n; this.cdMax[kind] = n; }
    // ---------- power-ups ----------
    setPower(kind, silent) { this.setPowers(kind, this.powers[1], silent); } // legacy: slot 1
    setPowers(a, b, silent) {
      a = a || null; b = b || null;
      if (a === b) b = null;
      if (!a && b) { a = b; b = null; this.age[0] = this.age[1]; }
      const old = this.powers;
      for (const k of old) if (k && k !== a && k !== b && POWERS[k] && POWERS[k].off) POWERS[k].off(this);
      this.powers = [a, b];
      J.session.power = a; J.session.power2 = b;
      this.refreshSize();
      this.fuel = 120;
      const two = isAction(a) && isAction(b);
      if (this.twoActions !== two) { this.twoActions = two; document.body.classList.toggle('one-action', !two); }
      if (!silent) this.level.hitstop(4);
    }
    refreshSize() {
      const oldH = this.h, oldBottom = this.y + this.h, oldCx = this.x + this.w / 2;
      const tiny = this.has('tiny'), mega = this.mega > 0;
      this.w = mega ? 20 : tiny ? 6 : 10; this.h = mega ? 44 : tiny ? 11 : 22;
      if (oldH) { this.y = oldBottom - this.h; this.x = oldCx - this.w / 2; }
    }
    // pick up an ability: fill the empty slot, or swap out the OLDER one (it pops out behind Jamie)
    // (slotFx drives the HUD: 'gain' pops the new icon in, 'lose' tumbles `icon` out of the box,
    //  slide: the icon now in slot 1 moved over from slot 2)
    // [abilities pass] slot choice: with both slots full, holding ACTION (slot 1) or ACTION2 (slot 2)
    // while touching the pickup picks the slot it replaces; otherwise the older one goes.
    // The HUD (J.hudSlots) marks this slot as "next out" while an ability pickup is on screen.
    outSlot() {
      const h = J.input.held;
      if (h.action && !h.action2) return 0;
      if (h.action2 && !h.action) return 1;
      return this.age[0] <= this.age[1] ? 0 : 1;
    }
    give(kind) {
      const L = this.level, pw = this.powers.slice();
      let slot = pw[0] ? (pw[1] ? this.outSlot() : 1) : 0;
      const old = pw[slot];
      pw[slot] = kind; this.age[slot] = ++this.ageN;
      this.setPowers(pw[0], pw[1]);
      slot = this.slotOf(kind);
      this.slotFx[slot] = { t: L.t, kind: 'gain', icon: old };
      if (old && J.DroppedPower) L.add(new J.DroppedPower(L, old, this.cx, this.y + this.h - 6, -this.facing));
      return slot;
    }
    // a hit knocks off the most recently acquired ability
    losePower() {
      const pw = this.powers.slice(), t = this.level.t;
      const slot = pw[1] && this.age[1] >= this.age[0] ? 1 : 0;
      const old = pw[slot];
      pw[slot] = null;
      const slide = slot === 0 && !!pw[1];
      if (slide) { pw[0] = pw[1]; pw[1] = null; this.age[0] = this.age[1]; }
      this.setPowers(pw[0], pw[1], true);
      this.slotFx[slot] = { t, kind: 'lose', icon: old, slide };
      if (slide) this.slotFx[1] = { t, kind: 'lose', icon: null };
      return old;
    }
    collect(kind, x, y) {
      const L = this.level;
      L.popScore(x, y - 8, 1000);
      const sparkle = () => L.particles.burst(this.cx, this.y + this.h / 2, 18, { color: ['#ffffff', '#ffe27a', '#8ee0ff', '#ff9ad8'], speed: 2.5, life: 30, size: 2, fade: true, drag: 0.9 });
      switch (kind) {
        case 'heart': if (this.hearts < 3) { this.hearts++; J.audio.play('powerup'); L.popText(this.cx, this.y - 10, '+HEART', '#ff8a8a'); } else { L.popScore(x, y - 20, 500); J.audio.play('coin'); } break;
        case '1up': J.session.lives++; J.audio.play('oneup'); L.popText(this.cx, this.y - 10, '1UP', '#9be466'); break;
        case 'soda': this.invincible = 600; J.audio.play('powerup'); J.audio.setRate(1.25); L.popText(this.cx, this.y - 10, 'RAINBOW!', '#ffe27a'); sparkle(); break;
        case 'muffin': this.mega = 600; J.audio.play('giant'); this.refreshSize(); L.shake(4, 20); L.popText(this.cx, this.y - 24, 'MEGA JAMIE!', '#ffb26a'); sparkle(); break;
        case 'magnet': this.magnet = 1200; J.audio.play('magnet'); L.popText(this.cx, this.y - 10, 'COIN MAGNET', '#ff8a6a'); break;
        case 'watch': L.slowmo = 480; J.audio.play('slowmo'); L.popText(this.cx, this.y - 10, 'SLOW-MO', '#8ee0ff'); break;
        case 'shield': this.shield = true; J.audio.play('shield'); L.popText(this.cx, this.y - 10, 'SHIELD', '#8ee0ff'); break;
        // the Lantern is passive: it rides along with any ability and lasts until a lost life
        case 'lantern': this.lantern = J.session.lantern = true; J.audio.play('powerup'); L.popText(this.cx, this.y - 14, 'LANTERN', '#ffe27a'); sparkle(); L.flashMessage(J.POWER_HINTS.lantern); break;
        default:
          if (ABILITIES.includes(kind)) {
            if (this.has(kind)) { L.popScore(x, y - 20, 2000, '#ffe27a'); J.audio.play('coin'); L.popText(this.cx, this.y - 14, 'BONUS!', '#ffe27a'); sparkle(); break; }
            J.audio.play('powerup');
            const slot = this.give(kind);
            L.popText(this.cx, this.y - 14, J.POWER_NAMES[kind].toUpperCase(), '#ffe27a');
            sparkle();
            // hints are written for button B; name the button that really fires this slot
            const btn = this.slotButtons(slot);
            L.flashMessage((J.POWER_HINTS[kind] || '').replace(/\bB\b(?=[:+ ])/g, J.input.label(btn && btn.length === 1 ? btn[0] : 'action')));
          }
      }
    }
    // ---------- damage ----------
    hurt(src) {
      if (this.state === 'dead' || this.state === 'win') return;
      if (this.iframes > 0 || this.invincible > 0 || this.mega > 0) return;
      // [abilities pass] the statue now lasts at most 70 frames (abilities.js STONE_MAX); never trust a
      // stale stoneOn left behind by a mode that ended some other way
      if (this.stoneOn && !(this.mode && this.mode.name === 'stone')) this.stoneOn = false;
      if (this.ghostT > 0 || this.stoneOn || this.armorT > 0) return; // phasing / statue / drilling
      const L = this.level;
      if (this.mode) this.endMode();
      L.hitstop(5); L.shake(3, 10);
      const dir = src && src.x !== undefined ? J.sign(this.cx - (src.x + (src.w || 0) / 2)) || -this.facing : -this.facing;
      if (this.shield) {
        this.shield = false; this.iframes = 70; J.audio.play('pop');
        L.particles.burst(this.cx, this.y + this.h / 2, 16, { color: ['#8ee0ff', '#ffffff'], speed: 3, life: 24, size: 2, fade: true });
      } else if (this.powers[0]) {
        const old = this.losePower();
        this.iframes = 100; J.audio.play('powerdown');
        L.particles.burst(this.cx, this.y + this.h / 2, 14, { color: ['#ffffff', '#c8c0e0'], speed: 2.4, life: 26, size: 3, fade: true, shrink: true });
        L.popText(this.cx, this.y - 10, 'LOST ' + J.POWER_NAMES[old].toUpperCase(), '#c8c0e0');
      } else {
        this.hearts--; J.audio.play('hurt');
        if (this.hearts <= 0) { this.die(); return; }
        this.iframes = 100;
      }
      this.vx = dir * 2.2; this.vy = -3.4; this.state = 'hurt'; this.stateT = 0;
      J.session.hearts = this.hearts;
    }
    die(kind) {
      if (this.state === 'dead') return;
      this.state = 'dead'; this.stateT = 0; this.deathKind = kind || 'hit';
      this.hearts = 0; this.vx = 0; this.vy = kind === 'pit' ? 0 : -6.5;
      this.invincible = 0; this.mega = 0; this.shield = false;
      if (this.mode) this.endMode();
      this.setPowers(null, null, true); J.session.lantern = false; this.ghostT = 0; this.stoneOn = false;
      J.audio.stopSong(); J.audio.setRate(1); J.audio.play('die');
      this.level.hitstop(kind === 'pit' ? 0 : 8);
    }
    // ---------- update ----------
    update() {
      const L = this.level, room = L.room, inp = J.input;
      this.stateT++;
      if (!this.scarfInit) { this.scarf.forEach((s) => { s.x = s.px = this.cx; s.y = s.py = this.y + 8; }); this.scarfInit = true; }
      if (this.state === 'dead') { this.updateDead(); return; }
      if (this.state === 'win' || this.state === 'door' || this.state === 'cutscene') { this.updateScripted(); this.updateScarf(); return; }
      // timers
      if (this.iframes > 0) this.iframes--;
      if (this.invincible > 0) { this.invincible--; if (this.invincible === 0) J.audio.setRate(1); if (L.t % 3 === 0) L.particles.add({ x: this.cx + J.rr(-5, 5), y: this.y + J.rr(0, this.h), life: 24, color: J.pick(RAINBOW), size: 2, fade: true, vy: -0.3 }); }
      if (this.mega > 0) { this.mega--; if (this.mega === 0) { this.refreshSize(); J.audio.play('powerdown'); } }
      if (this.magnet > 0) this.magnet--;
      if (this.cool > 0) this.cool--;
      if (this.throwT > 0) this.throwT--;
      if (this.wallLock > 0) this.wallLock--;
      if (this.dropThrough > 0) this.dropThrough--;
      if (this.ghostT > 0) this.ghostT--;
      if (this.castT > 0) this.castT--;
      if (this.armorT > 0) this.armorT--;
      for (const k in this.cd) if (this.cd[k] > 0) this.cd[k]--;
      for (let i = 0; i < 2; i++) { const d = POWERS[this.powers[i]]; if (d && d.tick) d.tick(this, i); }
      if (this.after.length) { for (const a of this.after) a.t++; if (this.after[0].t > 16) this.after.shift(); }
      // room environment (set by level designers on room.def): gravity multiplier, wind, swimming
      const env = room.def, gm = env.gravity || 1, wind = env.wind || 0;
      const wasSwim = this.swimming;
      this.senseLiquid();
      if (wind && L.t % 7 === 0) { // leaves and grit carried across the screen
        const c = L.cam;
        L.particles.add({ x: c.x + (wind < 0 ? J.view.w + 4 : -4), y: c.y + Math.random() * J.view.h, vx: wind * J.rr(3.2, 4.8), vy: J.rr(-0.3, 0.3), life: Math.round(J.view.w / (Math.abs(wind) * 3.2)) + 10, color: J.pick(['#ffffff', '#e8dcc8', '#c8e8a0']), size: J.pick([1, 1, 2]), wob: true });
      }
      // special movement owned by an ability (grapple, drill, stone...): it drives the whole frame
      if (this.mode && this.state === 'normal') {
        if (this.mode.update(this) !== false) { if (this.state !== 'dead') this.updateScarf(); return; }
        this.endMode();
      }
      this.sqx = J.approach(this.sqx, 1, 0.04); this.sqy = J.approach(this.sqy, 1, 0.04);

      const left = inp.held.left, right = inp.held.right;
      let dirIn = (right ? 1 : 0) - (left ? 1 : 0);
      if (this.state === 'hurt') { dirIn = 0; if (this.stateT > 18 || (this.onGround && this.stateT > 6)) this.state = 'normal'; }
      if (this.wallLock > 0) dirIn = 0;

      // ----- climbing -----
      const onVine = this.overlapsTile([T.VINE, T.CHAIN]);
      if (this.climbing || this.onGround || this.swimming) this.airReset();
      if (!this.climbing && onVine && (inp.held.up || (inp.held.down && !this.onGround)) && this.state === 'normal' && !this.has('tiny') || (this.climbing && onVine)) {
        if (!this.climbing && (inp.held.up || inp.held.down)) { this.climbing = true; this.vx = 0; this.vy = 0; }
      }
      if (this.climbing) {
        this.wallCoyote = 0; // a vine is not a wall: no wall-jump off it after letting go
        if (!onVine) { this.climbing = false; }
        else {
          this.vx = dirIn * 1.1; this.vy = (inp.held.up ? -1.4 : 0) + (inp.held.down ? 1.6 : 0);
          if (dirIn) this.facing = dirIn;
          if (inp.pressed.jump) { this.climbing = false; this.vy = -K.JUMP * 0.85; this.vx = dirIn * 1.5; J.audio.play('jump'); }
          J.phys.moveX(this, room, L); J.phys.moveY(this, room, L);
          if (this.onGround && inp.held.down) this.climbing = false;
          if (this.vy || this.vx) this.animDist += 1;
          this.postMove(); this.updateScarf(); return;
        }
      }

      // ----- horizontal -----
      const tiny = this.has('tiny'), mega = this.mega > 0, swim = this.swimming;
      let maxRun = K.RUN * (tiny ? 0.9 : 1) * (mega ? 1.05 : 1) * (this.invincible > 0 ? 1.12 : 1);
      if (swim) maxRun *= 0.62;
      if (this.surfing) maxRun *= 1.12;
      if (this.swingT > 0 && this.onGround) maxRun *= 0.35;
      if (this.overlapsTile([T.SAND])) maxRun *= 0.55;
      const ice = this.onGround && (this.groundTile === T.ICE || room.theme === 'snow' && this.groundTile === T.GROUND);
      const crouching = !this.surfing && this.onGround && inp.held.down && !inp.held.left && !inp.held.right && !this.dashT && this.state === 'normal' && !tiny; // run+down never crouches by accident
      this.crouch = crouching;
      if (this.dashT > 0) {
        this.dashT--; this.vy = 0; this.vx = this.facing * 5.2;
        if (L.t % 2 === 0) L.particles.add({ type: 'ghost', x: this.x, y: this.y, life: 10, color: '#ff4ac0', size: 1 });
        if (this.dashT === 0) this.vx = this.facing * K.RUN;
      } else if (this.poundT > 0) {
        this.vx = 0;
      } else {
        const acc = this.onGround ? (ice ? 0.05 : K.ACC) : K.AIR_ACC;
        const dec = this.onGround ? (ice ? 0.015 : K.DEC) : K.AIR_DEC;
        if (crouching) this.vx = J.approach(this.vx, 0, ice ? 0.02 : K.DEC * 0.6);
        else if (dirIn) {
          const turning = J.sign(this.vx) === -dirIn && Math.abs(this.vx) > 0.3;
          this.vx = J.approach(this.vx, dirIn * maxRun, turning ? (this.onGround ? (ice ? 0.08 : K.TURN) : K.AIR_ACC * 1.4) : acc);
          if (turning && this.onGround && Math.abs(this.vx) > 1.4 && L.t % 3 === 0) L.dust(this.cx + this.facing * 4, this.bottom, 1, -dirIn);
          if (!this.wallSliding) this.facing = dirIn;
        } else this.vx = J.approach(this.vx, 0, dec);
      }
      // conveyor belts
      if (this.onGround && (this.groundTile === T.CONV_L || this.groundTile === T.CONV_R)) this.x += this.groundTile === T.CONV_R ? 1 : -1;
      // moving platform carry
      if (this.onGround && this.ground && this.ground.dx) this.x += this.ground.dx;

      // ----- jumping -----
      if (inp.pressed.jump) this.buffer = K.BUFFER; else if (this.buffer > 0) this.buffer--;
      if (this.onGround) { this.coyote = K.COYOTE; this.airJumps = 0; this.canDash = true; this.fuel = Math.min(120, this.fuel + 3); this.wallCoyote = 0; }
      else if (this.coyote > 0) this.coyote--;
      const inSand = this.overlapsTile([T.SAND]);
      // drop through one-way platforms with down + jump
      if (this.buffer > 0 && inp.held.down && this.onGround && this.groundTile === T.ONEWAY) { this.dropThrough = 10; this.buffer = 0; this.y += 2; }
      // stomp grace: JUMP pressed during the stomp freeze or just after still earns the high bounce
      if (this.stompGrace > 0) {
        this.stompGrace--;
        if (this.buffer > 0 && !this.jumpHeld && this.vy < 0 && !this.onGround) {
          const n = 10 - this.stompGrace; // frames since the bounce
          this.vy = Math.min(this.vy, -K.STOMP_HELD + n * K.G_UP); this.jumpHeld = true; this.buffer = 0; this.stompGrace = 0;
        }
      }
      const onSpring = this.onGround && this.ground && this.ground.kind === 'spring'; // the spring launches; a buffered press just makes it a big bounce
      if (swim) {
        // swimming: every JUMP press is an upward stroke
        this.coyote = 0;
        if (this.buffer > 0 && this.state !== 'hurt') {
          this.buffer = 0; this.vy = this.onGround ? -3.4 : -3.0; this.onGround = false; this.jumpHeld = false; this.swimKick = 14;
          this.sqx = 0.86; this.sqy = 1.14; J.audio.play('flap');
          for (let k = 0; k < 3; k++) L.particles.add({ x: this.cx + J.rr(-4, 4), y: this.bottom - 2, vx: J.rr(-0.3, 0.3), vy: J.rr(0.2, 0.8), g: -0.03, life: 26, color: J.pick(['#ffffff', '#c8f0ff']), size: J.pick([1, 2]), fade: true });
        }
      } else if (this.buffer > 0 && (this.coyote > 0 || inSand) && this.state !== 'hurt' && !onSpring) {
        this.doJump(inSand ? 0.65 : 1);
      } else if (this.buffer > 0 && this.wallCoyote > 0 && !this.onGround && this.has('gecko') && this.state !== 'hurt') {
        // gecko wall-jump: any time Jamie is airborne against a wall (rising or falling, held into it
        // or not), or up to WALL_COYOTE frames after leaving it; he kicks off the wall he last touched
        const side = this.wallSide;
        this.buffer = 0; this.wallCoyote = 0; this.vy = -5.8; this.vx = -side * 2.8; this.facing = -side; this.wallLock = 9; this.wallSliding = false;
        this.sqx = 0.8; this.sqy = 1.2; J.audio.play('jump'); L.dust(this.cx + side * 5, this.y + this.h - 4, 4, -side);
      } else if (this.buffer > 0 && this.has('rocket') && this.airJumps < 1 && !this.onGround && this.state === 'normal') {
        this.buffer = 0; this.airJumps++; this.vy = -5.7; this.jumpHeld = true;
        J.audio.play('jump2'); this.sqx = 0.75; this.sqy = 1.25;
        L.particles.burst(this.cx, this.bottom, 12, { color: ['#ffe070', '#ff8a20', '#ffffff'], speed: 2.2, angle: Math.PI / 2, spread: 1.6, life: 20, size: 2, fade: true, drag: 0.9 });
      }
      if (!inp.held.jump && this.jumpHeld && this.vy < K.CUT && !swim) { this.vy = K.CUT; }
      if (!inp.held.jump) this.jumpHeld = false;

      // ----- action button -----
      this.pollActions();
      if (this.mode) { this.updateScarf(); return; } // an ability just took over (grapple, drill...)
      // ground pound (hard hat): down pressed in air
      if (this.has('hardhat') && inp.pressed.down && !this.onGround && this.poundT === 0 && this.state === 'normal') { this.poundT = 1; this.vy = 0; J.audio.play('jump2'); }

      // ----- gravity -----
      let g = this.vy < 0 ? K.G_UP : K.G_DOWN;
      if (tiny) g *= 0.68;
      if (inp.held.jump && Math.abs(this.vy) < K.APEX_V && !this.onGround) g *= 0.5; // apex hang (Celeste)
      if (gm !== 1) g *= gm; // low-gravity rooms: floatier, higher jumps
      let maxFall = K.MAX_FALL;
      if (swim) {
        g = (this.vy < 0 ? K.G_UP : K.G_DOWN) * 0.25; maxFall = inp.held.down ? 2.2 : 1.2;
        if (this.vy < 0) this.vy *= 0.955; else if (this.vy > maxFall) this.vy = Math.max(maxFall, this.vy * 0.8); // water drag
        if (this.swimKick > 0) this.swimKick--;
        if (L.t % 22 === 0) L.particles.add({ x: this.cx + this.facing * 4, y: this.y + 5, vx: J.rr(-0.1, 0.1), vy: -0.5, g: -0.01, life: 40, color: '#e6fbff', size: 1, fade: true });
      } else if (wasSwim && this.vy < 0 && !this.inLiquid) {
        // breaking the surface upward: a held JUMP turns the stroke into a proper leap out of the water
        if (inp.held.jump) { this.vy = Math.min(this.vy, -5.4); this.jumpHeld = true; J.audio.play('jump'); }
        this.splash(8);
      }
      if (swim && !wasSwim) { if (this.vy > 2.5) { this.splash(14); J.audio.play('thaw'); } this.vy *= 0.45; this.poundT = 0; this.dashT = 0; }
      // umbrella float
      this.floating = false;
      if (this.has('umbrella') && inp.held.jump && this.vy > 0 && !this.onGround && !swim) { maxFall = 1.1; this.floating = true; g *= 0.5; }
      // jetpack
      this.jetting = false;
      if (this.has('jetpack') && inp.held.jump && !this.onGround && this.fuel > 0 && this.vy > -1.2 && !this.jumpHeld && !swim) {
        this.vy = Math.max(this.vy - 0.62, -3.0); this.fuel--; this.jetting = true; g = 0;
        if (L.t % 2 === 0) { L.particles.add({ x: this.cx - this.facing * 5 + J.rr(-1, 1), y: this.y + 16, vx: J.rr(-0.3, 0.3), vy: 2.2, life: 14, color: J.pick(['#ffe070', '#ff8a20', '#ff4a1a']), size: 2, fade: true, shrink: true }); }
        if (L.t % 8 === 0) J.audio.play('jet');
      }
      // wall slide (gecko)
      this.wallSliding = false;
      if (this.has('gecko') && !this.onGround && this.vy > 0 && this.wallDir && dirIn === this.wallDir && this.wallLock === 0) {
        this.wallSliding = true; maxFall = 1.3;
        if (L.t % 6 === 0) L.dust(this.cx + this.wallDir * 5, this.y + 6, 1, -this.wallDir);
      }
      // fans / updrafts
      const fan = this.inUpdraft;
      if (fan) { const lift = this.has('umbrella') && inp.held.jump ? -3.2 : -1.2; this.vy = J.approach(this.vy, lift, 0.5); g = 0; this.inUpdraft = null; }
      if (this.poundT > 0) {
        this.poundT++;
        if (this.poundT < 10) { this.vy = 0; g = 0; }
        else { this.vy = 8.5; g = 0; }
      }
      if (this.dashT > 0) g = 0;
      if (inSand) { maxFall = 0.25; }
      this.vy = Math.min(this.vy + g, maxFall);

      // ----- move -----
      const wasGround = this.onGround;
      const preVy = this.vy;
      if (wind && !this.climbing) { // constant push (half strength with feet planted)
        const keep = this.vx; this.vx = this.onGround ? wind * 0.5 : wind * (this.floating ? 1.4 : 1);
        J.phys.moveX(this, room, L); this.vx = keep;
      }
      this.ledgeHelp(room);
      J.phys.moveX(this, room, L);
      this.wallDir = this.hitWall || (this.has('gecko') && !this.onGround ? this.touchingWall() : 0);
      // wall-jump contact (gecko): wall-sliding, or any wall beside Jamie at head height (rising or
      // falling, held into or not; a knee-high step is not a wall). Remembered for WALL_COYOTE frames.
      const kick = this.has('gecko') && !this.onGround ? (this.wallSliding && this.wallDir) || this.kickWall() : 0;
      if (kick) { this.wallCoyote = K.WALL_COYOTE; this.wallSide = kick; }
      else if (this.wallCoyote > 0) this.wallCoyote--;
      // dash breaks cracked walls
      if ((this.dashT > 0 || this.mega > 0) && this.hitWall && this.wallTile) {
        const t = room.tileAt(this.wallTile.tx, this.wallTile.ty);
        if (t === T.CRACKED || (this.mega > 0 && (t === T.BRICK || t === T.COINBRICK))) { L.breakTile(this.wallTile.tx, this.wallTile.ty); if (this.dashT) this.dashT = 0; }
      }
      J.phys.moveY(this, room, L);
      this.surfCheck();
      // ceiling bump
      if (this.hitCeil) {
        L.bumpTile(this.hitCeil.tx, this.hitCeil.ty, this);
        if (this.mega > 0) { const tx2 = Math.floor((this.x + this.w - 1) / TS); if (tx2 !== this.hitCeil.tx) L.bumpTile(tx2, this.hitCeil.ty, this); const tx0 = Math.floor(this.x / TS); if (tx0 !== this.hitCeil.tx && tx0 !== tx2) L.bumpTile(tx0, this.hitCeil.ty, this); }
        if (room.tileAt(this.hitCeil.tx, this.hitCeil.ty) === T.SPIKES_DOWN) this.hurt({ x: this.cx, y: this.y });
        this.jumpHeld = false;
      }
      if (this.onGround) {
        if (!wasGround && !this.surfing && !swim) this.land(preVy);
        // crumble
        if (this.groundTile === T.CRUMBLE) { const i = room.idx(this.groundTX, this.groundTY); if (!room.crumbles.has(i)) room.crumbles.set(i, { t: 0, gone: false }); }
        // spikes
        if (this.groundTile === T.SPIKES) { if (this.has('pogo')) { this.vy = -6.5; this.onGround = false; J.audio.play('pogo'); } else this.hurt({ x: this.cx, y: this.bottom + 8 }); }
        this.stompChain = 0;
        if (this.dashT === 0) this.canDash = true;
      }
      if (this.hitWall && this.wallTile && room.tileAt(this.wallTile.tx, this.wallTile.ty) === T.SPIKES && !this.has('pogo')) this.hurt({ x: this.wallTile.tx * TS + 8 });
      // mega smash while walking through bricks under/over handled above; mega stomps ground shake
      this.postMove();
      this.updateScarf();
    }
    doJump(mult = 1) {
      const L = this.level;
      this.buffer = 0; this.coyote = 0;
      const tiny = this.has('tiny');
      let v = K.JUMP + (Math.abs(this.vx) > 2.0 ? K.RUN_JUMP_BONUS : 0);
      if (tiny) v = 5.0;
      if (this.mega > 0) v = 6.6;
      this.vy = -v * mult; this.onGround = false; this.jumpHeld = true;
      this.sqx = 0.78; this.sqy = 1.22;
      J.audio.play('jump');
      L.dust(this.cx, this.bottom, 3);
    }
    land(v) {
      const L = this.level;
      if (this.poundT > 0) { this.poundLand(); return; }
      if (this.has('pogo') && !J.input.held.down) {
        this.vy = J.input.held.jump ? -7.4 : -5.0; this.onGround = false; this.jumpHeld = J.input.held.jump;
        this.sqx = 1.3; this.sqy = 0.7; J.audio.play('pogo'); L.dust(this.cx, this.bottom, 3); return;
      }
      const hard = v > 4;
      this.sqx = hard ? 1.28 : 1.14; this.sqy = hard ? 0.72 : 0.86;
      if (hard) { L.dust(this.cx, this.bottom, 5); J.audio.play('land'); }
      else if (v > 1.5) J.fx.dustLand(L, this.cx, this.bottom, 8, true); // soft landing: a small puff off each foot
      if (this.mega > 0 && v > 2) { L.shake(3, 10); J.audio.play('step'); for (const e of L.entities) if (e.enemy && e.onGround && Math.abs(e.x - this.x) < 120 && e.stun) e.stun(60); }
    }
    poundLand() {
      const L = this.level, room = L.room;
      this.poundT = 0; this.sqx = 1.4; this.sqy = 0.6;
      J.audio.play('pound'); L.shake(5, 14); L.hitstop(3);
      L.dust(this.cx - 6, this.bottom, 6, -1); L.dust(this.cx + 6, this.bottom, 6, 1);
      const ty = Math.floor((this.bottom + 2) / TS);
      for (const tx of new Set([Math.floor(this.x / TS), Math.floor((this.x + this.w - 1) / TS)])) {
        const t = room.tileAt(tx, ty);
        if (t === T.BRICK || t === T.CRACKED || t === T.COINBRICK) L.breakTile(tx, ty);
        else if (t === T.LUCKY || t === T.LUCKYITEM) L.bumpTile(tx, ty, this);
      }
      for (const e of L.entities) if (e.enemy && !e.dead && Math.abs(e.x + e.w / 2 - this.cx) < 48 && Math.abs(e.y + e.h - this.bottom) < 20) e.hit && e.hit('pound', this);
    }
    // read the ability buttons for both slots
    pollActions() {
      if (this.state !== 'normal') return;
      for (let i = 0; i < 2; i++) {
        const kind = this.powers[i];
        if (!isAction(kind)) continue;
        const d = POWERS[kind];
        if (d.hold) d.hold(this, this.slotHeld(i), i);
        if (this.slotPressed(i)) this.action(kind, i);
        if (this.mode) return;
      }
    }
    action(pw, slot) {
      const L = this.level;
      if (this.state !== 'normal' || this.climbing) return;
      if (pw === 'flame' || pw === 'frost') {
        if (this.cool > 0) return;
        if (pw === 'flame' && this.swimming) { // fire fizzles under water
          this.cool = 16; this.throwT = 10; J.audio.play('thaw');
          L.particles.burst(this.cx + this.facing * 8, this.y + 8, 7, { color: ['#ffffff', '#c8f0ff', '#8a84a4'], speed: 1.2, angle: -Math.PI / 2, spread: 1.6, g: -0.04, life: 26, size: 2, fade: true });
          return;
        }
        const n = L.entities.filter((e) => e.projectile && e.owner === this && e.kind === pw).length;
        if (n >= 2) return;
        this.cool = 10; this.throwT = 12;
        L.add(pw === 'flame' ? new J.Fireball(L, this.cx + this.facing * 8, this.y + 8, this.facing) : new J.IceShard(L, this.cx + this.facing * 8, this.y + 8, this.facing));
        J.audio.play(pw === 'flame' ? 'fire' : 'ice');
      } else if (pw === 'yoyo') {
        if (L.entities.some((e) => e.kind === 'yoyo' && !e.dead)) return;
        this.throwT = 22; L.add(new J.Yoyo(L, this)); J.audio.play('yoyo');
      } else if (pw === 'dash') {
        if (!this.canDash || this.dashT > 0) return;
        this.canDash = false; this.dashT = 13; this.vy = 0; J.audio.play('dash'); L.shake(2, 6);
        L.particles.burst(this.cx, this.y + this.h / 2, 10, { color: ['#ff4ac0', '#ffb0f0', '#ffffff'], speed: 2, angle: this.facing > 0 ? Math.PI : 0, spread: 1, life: 18, size: 2, fade: true });
      } else if (pw === 'hardhat') {
        if (!this.onGround && this.poundT === 0 && !this.swimming) { this.poundT = 1; this.vy = 0; J.audio.play('jump2'); }
      } else if (POWERS[pw] && POWERS[pw].press) POWERS[pw].press(this, slot);
    }
    setMode(m) { if (this.mode) this.endMode(); this.mode = m; this.dashT = 0; this.poundT = 0; this.climbing = false; this.wallCoyote = 0; }
    endMode() { const m = this.mode; this.mode = null; if (m && m.end) m.end(this); }
    // per-airtime limits of abilities reset on the ground, on vines and in water
    airReset() { for (let i = 0; i < 2; i++) { const d = POWERS[this.powers[i]]; if (d && d.ground) d.ground(this); } }
    // ---------- liquids ----------
    // inLiquid: body centre is under a liquid surface; swimming: ...and this room lets Jamie swim in it
    senseLiquid() {
      const room = this.level.room;
      const tx = Math.floor(this.cx / TS), py = this.y + this.h * 0.5, ty = Math.floor(py / TS);
      const t = room.tileAt(tx, ty);
      const liq = room.def.liquid || (J.tiles.THEMES[room.theme] || {}).liquid || 'water';
      this.liquidKind = liq;
      this.liquidSafe = !!room.def.swim && liq !== 'lava' && liq !== 'acid';
      this.inLiquid = t === T.LIQUID || (t === T.LIQUIDTOP && py >= ty * TS + 4);
      this.swimming = this.inLiquid && this.liquidSafe && this.state !== 'dead';
    }
    liquidColors() { const k = this.liquidKind; return k === 'lava' ? ['#ffd860', '#ff7a1e', '#ffffff'] : k === 'swamp' ? ['#a0d070', '#4a8a3a', '#e8ffc0'] : k === 'acid' ? ['#e0ff8a', '#8ad83a', '#ffffff'] : k === 'chocolate' || k === 'choco' ? ['#c88a5a', '#8a4a22', '#f0d0a0'] : ['#ffffff', '#8ee0ff', '#c8f0ff']; }
    splash(n) { this.level.particles.burst(this.cx, this.surfaceY !== undefined && Math.abs(this.surfaceY - this.y) < 40 ? this.surfaceY : this.y + this.h / 2, n, { color: this.liquidColors(), speed: 3, angle: -Math.PI / 2, spread: 1.4, g: 0.2, life: 28, size: 2 }); }
    // top of the liquid column under Jamie's centre (px), or undefined
    findSurface() {
      const room = this.level.room, tx = Math.floor(this.cx / TS);
      let ty = Math.floor((this.y + this.h - 1) / TS);
      const liq = (t) => t === T.LIQUID || t === T.LIQUIDTOP;
      if (!liq(room.tileAt(tx, ty))) { if (liq(room.tileAt(tx, ty + 1))) ty++; else return undefined; }
      let n = 0; while (liq(room.tileAt(tx, ty - 1)) && n++ < 40) ty--;
      return ty * TS + 4;
    }
    // Surf Board: skim along the surface of any liquid
    surfCheck() {
      const was = this.surfing;
      this.surfing = false;
      this.surfaceY = this.findSurface();
      if (!this.has('surf') || this.surfaceY === undefined || this.vy < 0) return;
      if (this.liquidSafe && (J.input.held.down || this.bottom > this.surfaceY + 12)) return; // swim rooms: DOWN dives under
      if (this.bottom < this.surfaceY - 1) return;
      const L = this.level;
      const v = this.vy;
      this.y = this.surfaceY - this.h; this.vy = 0; this.onGround = true; this.ground = null; this.groundTile = T.LIQUIDTOP; this.surfing = true;
      this.inLiquid = false; this.swimming = false;
      if (!was) { this.splash(v > 3 ? 12 : 6); J.audio.play('land'); this.sqx = 1.2; this.sqy = 0.8; }
      // spray behind the board
      const sp = Math.abs(this.vx);
      if (sp > 0.6 && L.t % 2 === 0) L.particles.add({ x: this.cx - this.facing * 9, y: this.surfaceY + 1, vx: -this.facing * J.rr(0.4, 1.4) * sp * 0.5, vy: -J.rr(0.6, 1.6) - sp * 0.3, g: 0.14, life: 18, color: J.pick(this.liquidColors()), size: J.pick([1, 2, 2]) });
    }
    // Ledge help: feet that would catch a ledge lip by LEDGE px or less while moving into it pop
    // up onto it (never through a ceiling, never while ducking). Runs just before moveX.
    ledgeHelp(room) {
      const vx = this.vx;
      if (!vx || this.crouch || this.climbing || this.swimming) return;
      const feet = this.y + this.h, ty = Math.floor((feet - 0.01) / TS), clip = feet - ty * TS;
      if (clip > K.LEDGE) return;
      const P = J.phys, tx = Math.floor((vx > 0 ? this.x + this.w - 0.01 + vx : this.x + vx) / TS);
      if (!P.blocks(room, tx, ty, this, 'x')) return;
      // the whole body has to fit above the lip, in the columns it covers now and after the step
      const ny = ty * TS - this.h;
      const x0 = Math.floor(Math.min(this.x, this.x + vx) / TS), x1 = Math.floor((Math.max(this.x, this.x + vx) + this.w - 0.01) / TS);
      for (let yy = Math.floor(ny / TS); yy < ty; yy++) for (let xx = x0; xx <= x1; xx++) if (P.blocks(room, xx, yy, this, 'x')) return;
      this.y = ny;
    }
    // side (1 / -1) of a solid tile right beside Jamie's head, or 0
    kickWall() {
      const room = this.level.room, ty = Math.floor((this.y + 4) / TS);
      for (const d of [1, -1]) if (J.tiles.SOLID.has(room.tileAt(Math.floor((d > 0 ? this.x + this.w + 1 : this.x - 1) / TS), ty))) return d;
      return 0;
    }
    touchingWall() {
      const room = this.level.room;
      const ty0 = Math.floor((this.y + 4) / TS), ty1 = Math.floor((this.y + this.h - 4) / TS);
      for (const d of [1, -1]) {
        const tx = Math.floor((d > 0 ? this.x + this.w + 1 : this.x - 1) / TS);
        for (let ty = ty0; ty <= ty1; ty++) if (J.tiles.SOLID.has(room.tileAt(tx, ty))) return d;
      }
      return 0;
    }
    overlapsTile(types) {
      const room = this.level.room;
      const x0 = Math.floor((this.x + 1) / TS), x1 = Math.floor((this.x + this.w - 2) / TS);
      const y0 = Math.floor((this.y + 2) / TS), y1 = Math.floor((this.y + this.h - 2) / TS);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (types.includes(room.tileAt(tx, ty))) return true;
      return false;
    }
    postMove() {
      const L = this.level, room = L.room;
      // liquids & pits
      const midX = Math.floor(this.cx / TS), feetY = Math.floor((this.y + this.h - 4) / TS);
      const lt = room.tileAt(midX, feetY);
      if ((lt === T.LIQUIDTOP || lt === T.LIQUID) && !this.liquidSafe && !this.surfing) {
        if (this.has('surf') && this.surfaceY !== undefined) { // the board never sinks: pop back up to the surface
          this.y = Math.max(this.surfaceY - this.h, this.y - 4); this.vy = Math.min(this.vy, 0);
        } else {
          const liq = room.def.liquid || J.tiles.THEMES[room.theme].liquid;
          L.particles.burst(this.cx, feetY * TS + 4, 16, { color: liq === 'lava' ? ['#ffd860', '#ff7a1e'] : ['#ffffff', '#8ee0ff'], speed: 3, angle: -Math.PI / 2, spread: 1.4, g: 0.2, life: 30, size: 2 });
          this.die('pit'); return;
        }
      }
      if (this.y > room.pxH + 24) { this.die('pit'); return; }
      // sand: fully submerged = death
      if (this.overlapsTile([T.SAND])) {
        const top = room.tileAt(midX, Math.floor((this.y + 3) / TS));
        if (top === T.SAND) this.die('pit');
      }
      // keep inside horizontal bounds
      if (this.x < 0) { this.x = 0; this.vx = Math.max(0, this.vx); }
      if (this.x + this.w > room.pxW) { this.x = room.pxW - this.w; this.vx = Math.min(0, this.vx); }
      if (L.lockX !== undefined) { this.x = J.clamp(this.x, L.lockX, L.lockX + J.view.w - this.w); }
      // run animation distance
      if (this.onGround) this.animDist += Math.abs(this.vx);
      // magnet
      if (this.magnet > 0) for (const e of L.entities) if (e.kind === 'coin' && !e.dead && J.dist(e.x, e.y, this.cx, this.y + 10) < 90) { e.magnet = true; }
      // footstep dust
      if (this.onGround && Math.abs(this.vx) > 1.6 && Math.floor(this.animDist / 21) !== Math.floor((this.animDist - Math.abs(this.vx)) / 21)) L.particles.add({ x: this.cx - this.facing * 4, y: this.bottom - 1, vx: -this.facing * 0.3, vy: -0.3, life: 12, color: '#e8dcc8', size: 2, fade: true });
    }
    updateDead() {
      const L = this.level;
      if (this.deathKind !== 'pit' || this.stateT > 1) {
        if (this.stateT > 24 && this.deathKind !== 'pit') { this.vy = Math.min(this.vy + 0.32, 8); this.y += this.vy; }
      }
      if (this.stateT > 72) L.onPlayerDeath();
    }
    // Level clear: land, stroll past the bell, dance on the beat, face the camera, thumbs up.
    // (world.js ends the level 336 frames after the bell; the routine is timed to finish inside that.)
    updateScripted() {
      const L = this.level;
      if (this.state !== 'win') return;
      const W = this.win || (this.win = { land: -1, phase: 'fall' });
      if (this.mode) this.endMode();
      this.ghostT = 0; this.stoneOn = false; this.surfing = false; this.swimming = false;
      this.vy = Math.min(this.vy + K.G_DOWN, K.MAX_FALL);
      J.phys.moveY(this, L.room, L);
      this.sqx = J.approach(this.sqx, 1, 0.04); this.sqy = J.approach(this.sqy, 1, 0.04);
      if (this.onGround && W.land < 0) { W.land = this.stateT; this.sqx = 1.2; this.sqy = 0.8; L.dust(this.cx, this.bottom, 4); }
      this.vx = 0;
      if (W.land < 0) return;
      const t = this.stateT, since = t - W.land;
      // the clear jingle starts on frame 36 (world.js starts it on that frame): hops land on its beats
      // and the thumbs-up lands on the downbeat of bar 3 (BEAT = 24 frames at 150 bpm)
      const song = J.audio.SONGS && J.audio.SONGS.clear, BEAT = Math.round(3600 / ((song && song.bpm) || 150)), B0 = 36;
      const THUMB = B0 + BEAT * 8, DANCE_END = THUMB - (BEAT >> 1);
      if (t >= THUMB) {
        // world.js punches the view in to 2x over 10 frames from here; the thumb gleams as it lands
        const tt = t - THUMB;
        if (W.phase !== 'thumb') {
          W.phase = 'thumb'; this.sqx = 0.8; this.sqy = 1.2; J.audio.play('thumbs');
          const h = J.jamiePose(pose('thumbsup', 'win')).hand;
          W.hx = h ? h.x : 7; W.hy = h ? h.y : -14;
        }
        if (tt === 6 || (tt > 30 && tt % 44 === 6)) J.fx.glint(L, this.cx + this.facing * W.hx, this.bottom + W.hy - 2, tt === 6 ? 1 : 0.7);
        if (tt % 26 === 13) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.cx + J.rr(-12, 12), y: this.y + J.rr(-6, 10), life: 16, fade: true });
      } else if (t >= DANCE_END) { if (W.phase !== 'front') { W.phase = 'front'; this.facing = 1; } }
      else if (since >= 6 && since < 40 && t < DANCE_END - 40) {
        W.phase = 'walk'; this.vx = 1.4; this.facing = 1; J.phys.moveX(this, L.room, L); this.animDist += 1.4;
        if (this.hitWall) this.vx = 0;
      } else if (since >= 40 || t >= DANCE_END - 40) {
        if (W.phase !== 'dance') { W.phase = 'dance'; W.t0 = t; }
        const bt = Math.max(0, t - B0), beat = Math.floor(bt / BEAT);
        W.step = Math.floor(bt / (BEAT >> 1)) % 4; // four dance poses, one per half beat
        if (t >= B0 && bt % BEAT === 0 && this.onGround) { // a hop on every beat (lands on the off-beat), a turn every second one
          this.vy = -2.7; this.onGround = false; this.sqx = 0.82; this.sqy = 1.18;
          if (beat % 2 === 0 && t - W.t0 > BEAT) this.facing = -this.facing;
          L.dust(this.cx, this.bottom, 2);
          L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.cx + this.facing * 10, y: this.y - 2, life: 14, fade: true });
        }
        if (this.onGround && bt % BEAT === (BEAT >> 1) + 2) { this.sqx = 1.16; this.sqy = 0.84; }
      } else W.phase = 'land';
    }
    // ---------- scarf (verlet chain) ----------
    updateScarf() {
      const s = this.scarf;
      const lay = this.layout || J.jamiePose('idle');
      const sc = this.mega > 0 ? 2 : 1;
      const neckX = this.cx - this.facing * 3 * sc, neckY = this.bottom + (lay.neckY + 2 + (lay.squash || 0)) * sc;
      s[0].x = neckX; s[0].y = neckY;
      const wind = (this.level.room.theme === 'sky' ? -0.15 : 0) + (this.level.room.def.wind || 0) * 0.35;
      // the faster Jamie moves, the more the scarf streams out behind him
      const speed = Math.min(1, Math.hypot(this.vx, this.vy) / 2.4);
      const grav = 0.16 * (1 - speed * 0.75);
      for (let i = 1; i < s.length; i++) {
        const p = s[i];
        const vx = (p.x - p.px) * 0.84, vy = (p.y - p.py) * 0.84;
        p.px = p.x; p.py = p.y;
        p.x += vx - this.facing * (0.1 + speed * 0.25) + wind; p.y += vy + grav - speed * 0.06 + Math.sin(this.level.t * 0.25 + i * 1.3) * (0.04 + speed * 0.12);
      }
      const seg = 2.6 * sc;
      for (let it = 0; it < 3; it++) for (let i = 1; i < s.length; i++) {
        const a = s[i - 1], b = s[i];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const k = (d - seg) / d;
        b.x -= dx * k; b.y -= dy * k;
      }
    }
    drawScarf(ctx, cx, cy) {
      if (this.has('tiny') || (this.state === 'dead' && this.stateT > 20)) return;
      const col = this.scarfCol || SCARF_DEF;
      const s = this.scarf;
      const sc = this.mega > 0 ? 2 : 1, w = 2 * sc;
      const pts = [];
      for (let i = 0; i < s.length - 1; i++) {
        const a = s[i], b = s[i + 1];
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
        for (let k = 0; k < n; k++) pts.push([Math.round(a.x + (b.x - a.x) * (k / n) - cx), Math.round(a.y + (b.y - a.y) * (k / n) - cy), i]);
      }
      // a 2-px cloth band with a 1-px outline; the first segment tucks under the knot
      ctx.fillStyle = '#2a1631';
      for (const [x, y] of pts) ctx.fillRect(x - 1, y - 1, w + 2, w + 2);
      for (const [x, y, i] of pts) { ctx.fillStyle = i === 0 ? col[0] : col[1]; ctx.fillRect(x, y, w, w); ctx.fillStyle = (i + y) % 3 === 0 ? col[2] : col[1]; ctx.fillRect(x, y, w, sc); }
      // forked, frayed tip
      const tip = pts[pts.length - 1];
      if (tip) { const d = J.sign(tip[0] - (pts[0] ? pts[0][0] : tip[0])) || -this.facing; ctx.fillStyle = '#2a1631'; ctx.fillRect(tip[0] + d * w, tip[1] - 1, 2 * sc, 2 * sc); ctx.fillRect(tip[0] + d * w, tip[1] + w - 1, 2 * sc, 2 * sc); ctx.fillStyle = col[1]; ctx.fillRect(tip[0] + d * w, tip[1], sc, sc); ctx.fillRect(tip[0] + d * w, tip[1] + w, sc, sc); }
    }
    // the knot wraps the neck on the front layer, so the scarf clearly starts at the collar
    drawScarfKnot(ctx, x, y, lay) {
      if (this.has('tiny') || (this.state === 'dead' && this.stateT > 20)) return;
      const col = this.scarfCol || SCARF_DEF, sc = this.mega > 0 ? 2 : 1;
      const ny = y + (lay.neckY + 1 + (lay.squash || 0)) * sc;
      const x0 = x - 4 * sc;
      ctx.fillStyle = '#2a1631'; ctx.fillRect(x0 - sc, ny - sc, 10 * sc, 4 * sc);
      ctx.fillStyle = col[1]; ctx.fillRect(x0, ny, 8 * sc, 2 * sc);
      ctx.fillStyle = col[2]; ctx.fillRect(x0 + sc, ny, 4 * sc, sc);
      ctx.fillStyle = col[0]; ctx.fillRect(x0 + (this.facing > 0 ? 0 : 6 * sc), ny, 2 * sc, 2 * sc);
    }
    // ---------- rendering ----------
    pickPose() {
      const inp = J.input;
      if (this.state === 'dead') return 'hurt';
      if (this.state === 'win') {
        const W = this.win || {};
        if (W.phase === 'thumb') return pose('thumbsup', 'win');
        if (W.phase === 'front') return pose('front', 'idle');
        if (W.phase === 'dance') return pose('dance' + (1 + (W.step || 0)), ['win', this.onGround ? 'crouch' : 'jump', 'win', 'idle'][W.step || 0]);
        if (W.phase === 'walk') return 'run' + (1 + Math.floor(this.animDist / 7) % 6);
        return this.onGround ? 'idle' : 'peak';
      }
      if (this.state === 'door') return 'climb1';
      if (this.state === 'hurt') return 'hurt';
      if (this.mode && this.mode.pose) return this.mode.pose(this);
      if (this.climbing) return (Math.floor(this.animDist / 8) % 2) ? 'climb1' : 'climb2';
      if (this.dashT > 0) return 'dash';
      if (this.poundT > 0) return 'pound';
      if (this.wallSliding) return 'wall';
      if (this.swingT > 0) return this.swingT > 14 ? pose('swing1', 'jump') : pose('swing2', 'throw');
      if (this.swimming) return this.swimKick > 6 ? pose('swim2', 'jump') : (Math.floor(this.level.t / 16) % 2 ? pose('swim1', 'peak') : pose('swim2', 'peak'));
      if (this.floating) return 'holdfall';
      if (this.castT > 0) return pose('cast', 'throw');
      if (this.throwT > 0) return 'throw';
      if (this.surfing) return pose('surf', Math.abs(this.vx) > 0.6 ? 'skid' : 'idle');
      if (!this.onGround) { if (this.vy < -1.2) return 'jump'; if (this.vy < 1.4) return 'peak'; return 'fall'; }
      if (this.crouch) return 'crouch';
      const dirIn = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
      if (dirIn && J.sign(this.vx) === -dirIn && Math.abs(this.vx) > 1) return 'skid';
      if (Math.abs(this.vx) > 0.25) return 'run' + (1 + Math.floor(this.animDist / 7.5) % 6);
      if (inp.held.up) return 'lookup';
      this.blinkT--;
      if (this.blinkT < 0) this.blinkT = 150 + Math.random() * 120;
      if (this.blinkT < 7) return 'blink';
      return (Math.floor(this.level.t / 40) % 2) ? 'idle2' : 'idle';
    }
    draw(ctx, cx, cy) {
      const L = this.level;
      this.drawWind(ctx, cx, cy);
      if (this.iframes > 0 && Math.floor(this.iframes / 3) % 2 === 0 && this.state !== 'dead') return;
      const poseName = this.pickPose();
      const x = Math.round(this.cx - cx), y = Math.round(this.bottom - cy);
      const flip = this.facing < 0;
      const tinyNow = this.has('tiny') && !this.mega;
      const p1 = this.powers[0], p2 = this.powers[1];
      // look: jacket from slot 1, scarf from slot 2 (or slot 1 when alone)
      let variant = lookOf(p1, p2);
      this.scarfCol = scarfOf(p2 && p2 !== 'tiny' ? p2 : p1);
      if (this.invincible > 0) { variant = 'rainbow' + (Math.floor(L.t / 3) % 6); this.scarfCol = scarfOf(variant); }
      if (this.stoneOn) { variant = 'statue'; this.scarfCol = ['#54506a', '#7c7890', '#a6a2b6']; }
      const sc = this.mega > 0 ? 2 : 1;
      // blink afterimages
      for (const a of this.after) J.drawJamie(ctx, a.pose, Math.round(a.x - cx), Math.round(a.y - cy), { flip: a.flip, sil: a.color || '#e0a0ff', alpha: 0.6 * (1 - a.t / 17), scale: sc });
      const ghost = this.ghostT > 0 && !(this.ghostT < 24 && this.ghostT % 6 < 3); // flickers back in as the cloak runs out
      const lay0 = this.layout || J.jamiePose('idle');
      // accessories behind
      if (!tinyNow) {
        if (ghost) ctx.globalAlpha = 0.45;
        if (this.has('jetpack')) {
          J.art.draw(ctx, 'acc_jetpack', x - this.facing * 8, y - 21, { flip });
          if (this.jetting) { ctx.fillStyle = L.t % 4 < 2 ? '#ffe070' : '#ff8a20'; ctx.fillRect(x - this.facing * 8 - 4, y - 12, 2, 3 + (L.t % 3)); ctx.fillRect(x - this.facing * 8 + 2, y - 12, 2, 3 + ((L.t + 1) % 3)); }
        }
        for (let i = 0; i < 2; i++) { const d = POWERS[this.powers[i]]; if (d && d.back) d.back(this, ctx, x, y, lay0, sc, flip); }
        this.drawScarf(ctx, cx, cy);
        ctx.globalAlpha = 1;
      }
      if (tinyNow) {
        let f = 'j_tiny_idle';
        if (!this.onGround) f = 'j_tiny_jump'; else if (Math.abs(this.vx) > 0.25) f = Math.floor(this.animDist / 5) % 2 ? 'j_tiny_run1' : 'j_tiny_run2';
        J.art.draw(ctx, f, x, y + (this.sqy < 0.85 ? 1 : 0), { flip, alpha: ghost ? 0.45 : 1 });
      } else {
        const over = (this.throwT > 0 || this.castT > 0) && this.onGround && Math.abs(this.vx) > 0.25 && !this.surfing ? { l: J.JAMIE_POSES['run' + (1 + Math.floor(this.animDist / 7.5) % 6)].l } : undefined;
        const o = { flip, variant, sx: this.sqx, sy: this.sqy, scale: sc, over };
        if (ghost) { // phasing: an inky silhouette with a faint trace of colour
          this.layout = J.drawJamie(ctx, poseName, x, y, Object.assign({}, o, { sil: '#241446', alpha: 0.55 }));
          J.drawJamie(ctx, poseName, x, y, Object.assign({}, o, { alpha: 0.3 }));
          ctx.globalAlpha = 0.5;
        } else this.layout = J.drawJamie(ctx, poseName, x, y, o);
        if (!['climb1', 'climb2', 'hurt'].includes(poseName)) this.drawScarfKnot(ctx, x, y, this.layout);
      }
      // accessories in front
      const lay = this.layout || J.jamiePose('idle');
      if (!tinyNow) {
        if (this.has('hardhat')) J.art.draw(ctx, 'acc_hardhat', x + (flip ? -1 : 1) * sc, y + (lay.head.y + 2 + (lay.squash || 0)) * sc, { flip, scale: sc });
        if (this.has('pogo') && !this.onGround) J.art.draw(ctx, 'acc_pogo', x, y - 2, {});
        if (this.floating) J.art.draw(ctx, 'acc_umbrella', x + this.facing * 4, y + (lay.head.y - 4) * sc, { scale: sc });
        for (let i = 0; i < 2; i++) { const d = POWERS[this.powers[i]]; if (d && d.front) d.front(this, ctx, x, y, lay, sc, flip); }
      }
      ctx.globalAlpha = 1;
      if (this.lantern) { J.art.draw(ctx, 'acc_lantern', x + this.facing * 8 * sc, y - 12 * sc, { scale: sc }); }
      if (this.shield) {
        ctx.save(); ctx.globalAlpha = 0.35 + 0.1 * Math.sin(L.t * 0.2);
        const sr = Math.round(this.h * 0.7 + 1), scy = Math.round(y - this.h / 2);
        ctx.fillStyle = '#8ee0ff'; J.pxRing(ctx, x, scy, sr);
        ctx.globalAlpha = 0.15; J.pxDisc(ctx, x, scy, sr - 1);
        ctx.globalAlpha = 0.8; ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 6, y - this.h + 1, 2, 2);
        ctx.restore();
      }
      if (this.has('jetpack') && !this.onGround && this.fuel < 120) {
        ctx.fillStyle = '#2a1631'; ctx.fillRect(x - 8, y - this.h - 18, 16, 3);
        ctx.fillStyle = this.fuel > 30 ? '#ffd040' : '#ff4a4a'; ctx.fillRect(x - 7, y - this.h - 17, Math.round(14 * this.fuel / 120), 1);
      }
    }
    // wind streaks for rooms with room.def.wind (drawn in view space: a bright head and a fading tail)
    drawWind(ctx) {
      const L = this.level, wind = L.room.def.wind;
      if (!wind) return;
      const vw = J.view.w, vh = J.view.h, dir = wind > 0 ? 1 : -1, sp = wind * 6, n = Math.min(18, 8 + Math.round(Math.abs(wind) * 10));
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < n; k++) {
        const len = 12 + (k * 7) % 18, span = vw + 80;
        const xx = Math.round((((k * 97.3 + L.t * sp * (0.7 + (k % 4) * 0.2) - L.cam.x * 0.6) % span) + span) % span - 40);
        const yy = Math.round(((k * 53.7 - L.cam.y * 0.6) % vh + vh) % vh + Math.sin(L.t * 0.06 + k) * 3);
        const head = dir > 0 ? xx + len - 5 : xx, a = 0.5 + (k % 3) * 0.12;
        ctx.globalAlpha = a; ctx.fillRect(head, yy, 5, 1);
        ctx.globalAlpha = a * 0.5; ctx.fillRect(dir > 0 ? xx + 4 : xx + 5, yy, len - 9, 1);
        ctx.globalAlpha = a * 0.25; ctx.fillRect(dir > 0 ? xx : xx + len - 4, yy, 4, 1);
        if (k % 4 === 0) { ctx.globalAlpha = a * 0.7; ctx.fillRect(head + (dir > 0 ? 5 : -2), yy + (Math.floor(L.t / 8 + k) % 2 ? -1 : 1), 2, 1); } // flutter at the tip
      }
      ctx.globalAlpha = 1;
    }
  }
  J.Player = Player;
})();
