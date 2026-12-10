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
  const SCARF_COL = { '': ['#a8341c', '#ef6c27', '#ffb65c'], flame: ['#c07a10', '#ffc22a', '#fff27a'], frost: ['#2a6ab8', '#5ab0f0', '#c8f0ff'], yoyo: ['#c0307a', '#ff5aa8', '#ffb0d8'], rocket: ['#4a4a6a', '#8a8ab0', '#d0d0f0'], gecko: ['#c09010', '#ffd02a', '#fff27a'], hardhat: ['#3a3a50', '#6a6a8a', '#a0a0c0'], pogo: ['#2a8ab0', '#4ac0f0', '#b0f0ff'], jetpack: ['#d04a1a', '#ff8a2a', '#ffd060'], dash: ['#c0208a', '#ff4ac0', '#ffb0f0'], umbrella: ['#e0a020', '#ffd040', '#fff4a0'], lantern: ['#a0302a', '#e85a3a', '#ffa070'] };

  // ---------------- session (carried between levels) ----------------
  J.session = {
    lives: 5, coins: 0, score: 0, hearts: 3, power: null, lantern: false,
    reset() { this.lives = 5; this.coins = 0; this.score = 0; this.hearts = 3; this.power = null; this.lantern = false; },
    applyTo(p) {
      p.hearts = 3; this.hearts = 3;
      if (this.power === 'lantern') { this.power = null; this.lantern = true; } // ?power=lantern debug
      p.lantern = this.lantern; p.setPower(this.power, true);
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
      this.hearts = 3; this.power = null;
      this.iframes = 0; this.invincible = 0; this.mega = 0; this.magnet = 0; this.shield = false;
      this.state = 'normal'; this.stateT = 0;
      this.anim = 'idle'; this.animDist = 0; this.blinkT = 120;
      this.sqx = 1; this.sqy = 1;
      this.throwT = 0; this.cool = 0;
      this.jumpHeld = false; this.airJumps = 0; this.fuel = 120; this.dashT = 0; this.canDash = true;
      this.poundT = 0; this.wallDir = 0; this.wallLock = 0;
      this.climbing = false;
      this.scarf = Array.from({ length: 5 }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
      this.scarfInit = false;
      this.stompChain = 0;
      this.dropThrough = 0;
    }
    get cx() { return this.x + this.w / 2; }
    get bottom() { return this.y + this.h; }
    has(kind) { return this.power === kind; }
    canBreakBricks() { return this.power === 'hardhat' || this.mega > 0; }
    // ---------- power-ups ----------
    setPower(kind, silent) {
      const oldH = this.h, oldBottom = this.y + this.h, oldCx = this.x + this.w / 2;
      this.power = kind || null;
      J.session.power = this.power;
      const tiny = this.power === 'tiny';
      const mega = this.mega > 0;
      this.w = mega ? 20 : tiny ? 6 : 10; this.h = mega ? 44 : tiny ? 11 : 22;
      if (oldH) { this.y = oldBottom - this.h; this.x = oldCx - this.w / 2; }
      this.fuel = 120;
      if (!silent) this.level.hitstop(4);
    }
    collect(kind, x, y) {
      const L = this.level;
      L.popScore(x, y - 8, 1000);
      const sparkle = () => L.particles.burst(this.cx, this.y + this.h / 2, 18, { color: ['#ffffff', '#ffe27a', '#8ee0ff', '#ff9ad8'], speed: 2.5, life: 30, size: 2, fade: true, drag: 0.9 });
      switch (kind) {
        case 'heart': if (this.hearts < 3) { this.hearts++; J.audio.play('powerup'); L.popText(this.cx, this.y - 10, '+HEART', '#ff8a8a'); } else { L.popScore(x, y - 20, 500); J.audio.play('coin'); } break;
        case '1up': J.session.lives++; J.audio.play('oneup'); L.popText(this.cx, this.y - 10, '1UP', '#9be466'); break;
        case 'soda': this.invincible = 600; J.audio.play('powerup'); J.audio.setRate(1.25); L.popText(this.cx, this.y - 10, 'RAINBOW!', '#ffe27a'); sparkle(); break;
        case 'muffin': this.mega = 600; J.audio.play('giant'); this.setPower(this.power, true); L.shake(4, 20); L.popText(this.cx, this.y - 24, 'MEGA JAMIE!', '#ffb26a'); sparkle(); break;
        case 'magnet': this.magnet = 1200; J.audio.play('magnet'); L.popText(this.cx, this.y - 10, 'COIN MAGNET', '#ff8a6a'); break;
        case 'watch': L.slowmo = 480; J.audio.play('slowmo'); L.popText(this.cx, this.y - 10, 'SLOW-MO', '#8ee0ff'); break;
        case 'shield': this.shield = true; J.audio.play('shield'); L.popText(this.cx, this.y - 10, 'SHIELD', '#8ee0ff'); break;
        // the Lantern is passive: it rides along with any ability and lasts until a lost life
        case 'lantern': this.lantern = J.session.lantern = true; J.audio.play('powerup'); L.popText(this.cx, this.y - 14, 'LANTERN', '#ffe27a'); sparkle(); L.flashMessage(J.POWER_HINTS.lantern); break;
        default:
          if (ABILITIES.includes(kind)) {
            J.audio.play('powerup');
            this.setPower(kind);
            L.popText(this.cx, this.y - 14, J.POWER_NAMES[kind].toUpperCase(), '#ffe27a');
            sparkle();
            L.flashMessage(J.POWER_HINTS[kind]);
          }
      }
    }
    // ---------- damage ----------
    hurt(src) {
      if (this.state === 'dead' || this.state === 'win') return;
      if (this.iframes > 0 || this.invincible > 0 || this.mega > 0) return;
      const L = this.level;
      L.hitstop(5); L.shake(3, 10);
      const dir = src && src.x !== undefined ? J.sign(this.cx - (src.x + (src.w || 0) / 2)) || -this.facing : -this.facing;
      if (this.shield) {
        this.shield = false; this.iframes = 70; J.audio.play('pop');
        L.particles.burst(this.cx, this.y + this.h / 2, 16, { color: ['#8ee0ff', '#ffffff'], speed: 3, life: 24, size: 2, fade: true });
      } else if (this.power) {
        const old = this.power;
        this.setPower(null, true);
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
      J.session.power = null; this.power = null; J.session.lantern = false;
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
      if (this.mega > 0) { this.mega--; if (this.mega === 0) { this.setPower(this.power, true); J.audio.play('powerdown'); } }
      if (this.magnet > 0) this.magnet--;
      if (this.cool > 0) this.cool--;
      if (this.throwT > 0) this.throwT--;
      if (this.wallLock > 0) this.wallLock--;
      if (this.dropThrough > 0) this.dropThrough--;
      this.sqx = J.approach(this.sqx, 1, 0.04); this.sqy = J.approach(this.sqy, 1, 0.04);

      const left = inp.held.left, right = inp.held.right;
      let dirIn = (right ? 1 : 0) - (left ? 1 : 0);
      if (this.state === 'hurt') { dirIn = 0; if (this.stateT > 18 || (this.onGround && this.stateT > 6)) this.state = 'normal'; }
      if (this.wallLock > 0) dirIn = 0;

      // ----- climbing -----
      const onVine = this.overlapsTile([T.VINE, T.CHAIN]);
      if (!this.climbing && onVine && (inp.held.up || (inp.held.down && !this.onGround)) && this.state === 'normal' && this.power !== 'tiny' || (this.climbing && onVine)) {
        if (!this.climbing && (inp.held.up || inp.held.down)) { this.climbing = true; this.vx = 0; this.vy = 0; }
      }
      if (this.climbing) {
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
      const tiny = this.power === 'tiny', mega = this.mega > 0;
      let maxRun = K.RUN * (tiny ? 0.9 : 1) * (mega ? 1.05 : 1) * (this.invincible > 0 ? 1.12 : 1);
      if (this.overlapsTile([T.SAND])) maxRun *= 0.55;
      const ice = this.onGround && (this.groundTile === T.ICE || room.theme === 'snow' && this.groundTile === T.GROUND);
      const crouching = this.onGround && inp.held.down && !inp.held.left && !inp.held.right && !this.dashT && this.state === 'normal' && !tiny; // run+down never crouches by accident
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
      if (this.onGround) { this.coyote = K.COYOTE; this.airJumps = 0; this.canDash = true; if (this.power !== 'jetpack' || L.t % 1 === 0) this.fuel = Math.min(120, this.fuel + 3); }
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
      if (this.buffer > 0 && (this.coyote > 0 || inSand) && this.state !== 'hurt' && !onSpring) {
        this.doJump(inSand ? 0.65 : 1);
      } else if (this.buffer > 0 && this.wallSliding && this.power === 'gecko') {
        this.buffer = 0; this.vy = -5.8; this.vx = -this.wallDir * 2.8; this.facing = -this.wallDir; this.wallLock = 9; this.wallSliding = false;
        this.sqx = 0.8; this.sqy = 1.2; J.audio.play('jump'); L.dust(this.cx + this.wallDir * 5, this.y + this.h - 4, 4, -this.wallDir);
      } else if (this.buffer > 0 && this.power === 'rocket' && this.airJumps < 1 && !this.onGround && this.state === 'normal') {
        this.buffer = 0; this.airJumps++; this.vy = -5.7; this.jumpHeld = true;
        J.audio.play('jump2'); this.sqx = 0.75; this.sqy = 1.25;
        L.particles.burst(this.cx, this.bottom, 12, { color: ['#ffe070', '#ff8a20', '#ffffff'], speed: 2.2, angle: Math.PI / 2, spread: 1.6, life: 20, size: 2, fade: true, drag: 0.9 });
      }
      if (!inp.held.jump && this.jumpHeld && this.vy < K.CUT) { this.vy = K.CUT; }
      if (!inp.held.jump) this.jumpHeld = false;

      // ----- action button -----
      if (inp.pressed.action) this.action();
      // ground pound (hard hat): down pressed in air
      if (this.power === 'hardhat' && inp.pressed.down && !this.onGround && this.poundT === 0 && this.state === 'normal') { this.poundT = 1; this.vy = 0; J.audio.play('jump2'); }

      // ----- gravity -----
      let g = this.vy < 0 ? K.G_UP : K.G_DOWN;
      if (tiny) g *= 0.68;
      if (inp.held.jump && Math.abs(this.vy) < K.APEX_V && !this.onGround) g *= 0.5; // apex hang (Celeste)
      let maxFall = K.MAX_FALL;
      // umbrella float
      this.floating = false;
      if (this.power === 'umbrella' && inp.held.jump && this.vy > 0 && !this.onGround) { maxFall = 1.1; this.floating = true; g *= 0.5; }
      // jetpack
      this.jetting = false;
      if (this.power === 'jetpack' && inp.held.jump && !this.onGround && this.fuel > 0 && this.vy > -1.2 && !this.jumpHeld) {
        this.vy = Math.max(this.vy - 0.62, -3.0); this.fuel--; this.jetting = true; g = 0;
        if (L.t % 2 === 0) { L.particles.add({ x: this.cx - this.facing * 5 + J.rr(-1, 1), y: this.y + 16, vx: J.rr(-0.3, 0.3), vy: 2.2, life: 14, color: J.pick(['#ffe070', '#ff8a20', '#ff4a1a']), size: 2, fade: true, shrink: true }); }
        if (L.t % 8 === 0) J.audio.play('jet');
      }
      // wall slide (gecko)
      this.wallSliding = false;
      if (this.power === 'gecko' && !this.onGround && this.vy > 0 && this.wallDir && dirIn === this.wallDir && this.wallLock === 0) {
        this.wallSliding = true; maxFall = 1.3;
        if (L.t % 6 === 0) L.dust(this.cx + this.wallDir * 5, this.y + 6, 1, -this.wallDir);
      }
      // fans / updrafts
      const fan = this.inUpdraft;
      if (fan) { const lift = this.power === 'umbrella' && inp.held.jump ? -3.2 : -1.2; this.vy = J.approach(this.vy, lift, 0.5); g = 0; this.inUpdraft = null; }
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
      J.phys.moveX(this, room, L);
      this.wallDir = this.hitWall || (this.power === 'gecko' && !this.onGround ? this.touchingWall() : 0);
      // dash breaks cracked walls
      if ((this.dashT > 0 || this.mega > 0) && this.hitWall && this.wallTile) {
        const t = room.tileAt(this.wallTile.tx, this.wallTile.ty);
        if (t === T.CRACKED || (this.mega > 0 && (t === T.BRICK || t === T.COINBRICK))) { L.breakTile(this.wallTile.tx, this.wallTile.ty); if (this.dashT) this.dashT = 0; }
      }
      J.phys.moveY(this, room, L);
      // ceiling bump
      if (this.hitCeil) {
        L.bumpTile(this.hitCeil.tx, this.hitCeil.ty, this);
        if (this.mega > 0) { const tx2 = Math.floor((this.x + this.w - 1) / TS); if (tx2 !== this.hitCeil.tx) L.bumpTile(tx2, this.hitCeil.ty, this); const tx0 = Math.floor(this.x / TS); if (tx0 !== this.hitCeil.tx && tx0 !== tx2) L.bumpTile(tx0, this.hitCeil.ty, this); }
        if (room.tileAt(this.hitCeil.tx, this.hitCeil.ty) === T.SPIKES_DOWN) this.hurt({ x: this.cx, y: this.y });
        this.jumpHeld = false;
      }
      if (this.onGround) {
        if (!wasGround) this.land(preVy);
        // crumble
        if (this.groundTile === T.CRUMBLE) { const i = room.idx(this.groundTX, this.groundTY); if (!room.crumbles.has(i)) room.crumbles.set(i, { t: 0, gone: false }); }
        // spikes
        if (this.groundTile === T.SPIKES) { if (this.power === 'pogo') { this.vy = -6.5; this.onGround = false; J.audio.play('pogo'); } else this.hurt({ x: this.cx, y: this.bottom + 8 }); }
        this.stompChain = 0;
        if (this.dashT === 0) this.canDash = true;
      }
      if (this.hitWall && this.wallTile && room.tileAt(this.wallTile.tx, this.wallTile.ty) === T.SPIKES && this.power !== 'pogo') this.hurt({ x: this.wallTile.tx * TS + 8 });
      // mega smash while walking through bricks under/over handled above; mega stomps ground shake
      this.postMove();
      this.updateScarf();
    }
    doJump(mult = 1) {
      const L = this.level;
      this.buffer = 0; this.coyote = 0;
      const tiny = this.power === 'tiny';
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
      if (this.power === 'pogo' && !J.input.held.down) {
        this.vy = J.input.held.jump ? -7.4 : -5.0; this.onGround = false; this.jumpHeld = J.input.held.jump;
        this.sqx = 1.3; this.sqy = 0.7; J.audio.play('pogo'); L.dust(this.cx, this.bottom, 3); return;
      }
      const hard = v > 4;
      this.sqx = hard ? 1.28 : 1.14; this.sqy = hard ? 0.72 : 0.86;
      if (hard) { L.dust(this.cx, this.bottom, 5); J.audio.play('land'); }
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
    action() {
      const L = this.level;
      const pw = this.power;
      if (this.state !== 'normal' || this.climbing) return;
      if (pw === 'flame' || pw === 'frost') {
        if (this.cool > 0) return;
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
        if (!this.onGround && this.poundT === 0) { this.poundT = 1; this.vy = 0; J.audio.play('jump2'); }
      }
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
      if (lt === T.LIQUIDTOP || lt === T.LIQUID) {
        const liq = room.def.liquid || J.tiles.THEMES[room.theme].liquid;
        L.particles.burst(this.cx, feetY * TS + 4, 16, { color: liq === 'lava' ? ['#ffd860', '#ff7a1e'] : ['#ffffff', '#8ee0ff'], speed: 3, angle: -Math.PI / 2, spread: 1.4, g: 0.2, life: 30, size: 2 });
        this.die('pit'); return;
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
    updateScripted() {
      const L = this.level;
      if (this.state === 'win') {
        this.vy = Math.min(this.vy + K.G_DOWN, K.MAX_FALL);
        J.phys.moveY(this, L.room, L);
        if (this.onGround && this.stateT > 40 && this.stateT < 200) { this.vx = 1.2; this.facing = 1; J.phys.moveX(this, L.room, L); this.animDist += 1.2; } else this.vx = 0;
      }
    }
    // ---------- scarf (verlet chain) ----------
    updateScarf() {
      const s = this.scarf;
      const lay = this.layout || J.jamiePose('idle');
      const sc = this.mega > 0 ? 2 : 1;
      const neckX = this.cx - this.facing * 3 * sc, neckY = this.bottom + (lay.neckY + 2 + (lay.squash || 0)) * sc;
      s[0].x = neckX; s[0].y = neckY;
      const wind = this.level.room.theme === 'sky' ? -0.15 : 0;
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
      if (this.power === 'tiny' || (this.state === 'dead' && this.stateT > 20)) return;
      const col = SCARF_COL[''];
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
      if (this.power === 'tiny' || (this.state === 'dead' && this.stateT > 20)) return;
      const col = SCARF_COL[''], sc = this.mega > 0 ? 2 : 1;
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
      if (this.state === 'dead') return this.stateT < 24 ? 'hurt' : 'hurt';
      if (this.state === 'win') return this.onGround && this.stateT > 200 ? 'win' : this.onGround && this.vx ? 'run' + (1 + Math.floor(this.animDist / 7) % 6) : this.onGround ? 'win' : 'peak';
      if (this.state === 'door') return 'climb1';
      if (this.state === 'hurt') return 'hurt';
      if (this.climbing) return (Math.floor(this.animDist / 8) % 2) ? 'climb1' : 'climb2';
      if (this.dashT > 0) return 'dash';
      if (this.poundT > 0) return 'pound';
      if (this.wallSliding) return 'wall';
      if (this.floating) return 'holdfall';
      if (this.throwT > 0) return 'throw';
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
      if (this.iframes > 0 && Math.floor(this.iframes / 3) % 2 === 0 && this.state !== 'dead') return;
      const pose = this.pickPose();
      const x = Math.round(this.cx - cx), y = Math.round(this.bottom - cy);
      const flip = this.facing < 0;
      let variant = this.power && this.power !== 'tiny' ? this.power : '';
      if (this.invincible > 0) variant = 'rainbow' + (Math.floor(L.t / 3) % 6);
      const scarfVar = this.invincible > 0 ? '' : variant;
      // accessories behind
      if (this.power === 'jetpack' && this.power !== 'tiny') {
        const ax = x - this.facing * 9 - 5 + (flip ? 0 : 0), ay = y - 21 + (this.mega ? -20 : 0);
        J.art.draw(ctx, 'acc_jetpack', x - this.facing * 8, y - 21, { flip });
        if (this.jetting) { ctx.fillStyle = L.t % 4 < 2 ? '#ffe070' : '#ff8a20'; ctx.fillRect(x - this.facing * 8 - 4, y - 12, 2, 3 + (L.t % 3)); ctx.fillRect(x - this.facing * 8 + 2, y - 12, 2, 3 + ((L.t + 1) % 3)); }
        void ax; void ay;
      }
      this.drawScarf(ctx, cx, cy);
      void scarfVar;
      if (this.power === 'tiny' && !this.mega) {
        let f = 'j_tiny_idle';
        if (!this.onGround) f = 'j_tiny_jump'; else if (Math.abs(this.vx) > 0.25) f = Math.floor(this.animDist / 5) % 2 ? 'j_tiny_run1' : 'j_tiny_run2';
        const d = J.art.defs[f];
        J.art.draw(ctx, f, x, y + (this.sqy < 0.85 ? 1 : 0), { flip });
        void d;
      } else {
        const over = this.throwT > 0 && this.onGround && Math.abs(this.vx) > 0.25 ? { l: J.JAMIE_POSES['run' + (1 + Math.floor(this.animDist / 7.5) % 6)].l } : undefined;
        this.layout = J.drawJamie(ctx, pose, x, y, { flip, variant, sx: this.sqx, sy: this.sqy, scale: this.mega > 0 ? 2 : 1, over });
        if (!['climb1', 'climb2', 'hurt'].includes(pose)) this.drawScarfKnot(ctx, x, y, this.layout);
      }
      // accessories in front
      const lay = this.layout || J.jamiePose('idle');
      const sc = this.mega > 0 ? 2 : 1;
      if (this.power === 'hardhat') J.art.draw(ctx, 'acc_hardhat', x + (flip ? -1 : 1) * sc, y + (lay.head.y + 2 + (lay.squash || 0)) * sc, { flip, scale: sc });
      if (this.lantern) { J.art.draw(ctx, 'acc_lantern', x + this.facing * 8 * sc, y - 12 * sc, { scale: sc }); }
      if (this.power === 'pogo' && !this.onGround) J.art.draw(ctx, 'acc_pogo', x, y - 2, {});
      if (this.floating) J.art.draw(ctx, 'acc_umbrella', x + this.facing * 4, y + (lay.head.y - 4) * sc, { scale: sc });
      if (this.power === 'gecko') { ctx.fillStyle = '#9be05a'; }
      if (this.shield) {
        ctx.save(); ctx.globalAlpha = 0.35 + 0.1 * Math.sin(L.t * 0.2);
        const sr = Math.round(this.h * 0.7 + 1), scy = Math.round(y - this.h / 2);
        ctx.fillStyle = '#8ee0ff'; J.pxRing(ctx, x, scy, sr);
        ctx.globalAlpha = 0.15; J.pxDisc(ctx, x, scy, sr - 1);
        ctx.globalAlpha = 0.8; ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 6, y - this.h + 1, 2, 2);
        ctx.restore();
      }
      if (this.power === 'jetpack' && !this.onGround && this.fuel < 120) {
        ctx.fillStyle = '#2a1631'; ctx.fillRect(x - 8, y - this.h - 18, 16, 3);
        ctx.fillStyle = this.fuel > 30 ? '#ffd040' : '#ff4a4a'; ctx.fillRect(x - 7, y - this.h - 17, Math.round(14 * this.fuel / 120), 1);
      }
    }
  }
  J.Player = Player;
})();
