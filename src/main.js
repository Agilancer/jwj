'use strict';
/* Main loop and scene flow. */
(() => {
  const ui = J.ui;
  const game = {
    scene: null, sceneName: '', level: null, levelIndex: 1, lastLevel: 1,
    fade: null, // {t, dur, then}
    go(name, arg) {
      if (this.fade) return;
      this.fade = { t: 0, dur: 18, then: () => this.setScene(name, arg) };
    },
    setScene(name, arg) {
      // remembered for the game over screen (CONTINUE replays a shooter stage or a level)
      this.prevScene = this.sceneName;
      if (name === 'shmup' && arg && arg.n) this.lastShmup = arg.n;
      if (this.sceneName === 'play' || this.sceneName === 'shmup' || this.sceneName === 'minigame') J.writeSave(); // keeps the play-time stat
      this.sceneName = name;
      this.scene = name === 'play' ? playScene : ui[name];
      // scenes that are played with the d-pad and buttons set `touch: true` to keep them on screen
      document.body.classList.toggle('menu', name !== 'play' && !this.scene.touch);
      if (this.scene.enter) this.scene.enter(arg);
      J.input.clear();
    },
    // start stage i of J.STAGES (a platform level or a shooter stage)
    startStage(i) {
      const st = J.STAGES[i - 1]; if (!st) return;
      this.lastStage = i;
      if (st.kind === 'level') this.startLevel(st.n);
      else { J.session.hearts = 3; this.go('shmup', { n: st.n }); }
    },
    startLevel(i) {
      if (!J.LEVELS[i - 1]) { console.warn('level ' + i + ' is not built yet'); this.go('map'); return; } // guard: unbuilt levels
      this.levelIndex = i; this.lastLevel = i;
      this.checkpoint = null; this.secrets = []; this.hurtThisRun = false;
      J.session.hearts = 3;
      this.go('intro', { index: i });
    },
    beginPlay() {
      this.level = new J.Level(this.levelIndex, { checkpoint: this.checkpoint, secrets: this.secrets });
      this.setScene('play');
      if (document.hidden) this.pause(); // backgrounded during the fade: come back paused
    },
    restartLevel() { this.checkpoint = null; this.secrets = []; this.hurtThisRun = false; J.session.power = null; J.session.power2 = null; this.go('intro', { index: this.levelIndex, retry: true }); },
    resume() { this.sceneName = 'play'; this.scene = playScene; document.body.classList.remove('menu'); J.audio.duck(false); J.input.clear(); },
    // fade straight back into play (retry after a miss: no title card, ~1.5 s total)
    retry() { if (this.fade) return; this.fade = { t: 0, dur: 14, then: () => this.beginPlay() }; },
    // the intro card hands over to play with a short fade
    playFromCard() { if (this.fade) return; this.fade = { t: 0, dur: 14, then: () => this.beginPlay() }; },
    pause() { if (this.sceneName !== 'play') return; this.setScene('pause'); },
  };
  J.game = game;

  const playScene = {
    enter() { J.audio.duck(false); },
    update() {
      const L = game.level;
      if (J.input.pressed.pause && L.state !== 'win' && L.player.state !== 'dead') { game.pause(); return; }
      L.update();
      // no-damage bonus on the results screen: any hit (or miss) this run loses it
      if (L.player.state === 'hurt' || L.player.state === 'dead') game.hurtThisRun = true;
      if (ui.syncTouchButtons) ui.syncTouchButtons(L.player);
      if (J.isTouch) { // fade the touch controls while Jamie is behind them
        const p = L.player, k = J.view.scale / (J.view.dpr || 1), dpr = J.view.dpr || 1;
        J.input.overlap((p.x - L.cam.ix) * k + J.view.letterbox / dpr, (p.y - L.cam.iy) * k + (J.view.letterboxY || 0) / dpr, p.w * k, p.h * k);
      }
      if (L.over === 'dead' && !game.fade) {
        J.session.lives--;
        J.save.misses = (J.save.misses || 0) + 1;
        game.checkpoint = L.checkpoint; game.secrets = Array.from(L.secretsFound);
        J.session.hearts = 3;
        if (J.session.lives <= 0) game.go('gameover');
        else game.retry();
        L.over = 'handled';
      } else if (L.over === 'win' && !game.fade) {
        L.over = 'handled';
        game.go('results', { level: L });
      }
    },
    draw(ctx) { const L = game.level; L.draw(ctx); ui.drawHUD(ctx, L); },
  };

  // iris / fade transition
  function drawFade(ctx) {
    const f = game.fade;
    if (!f) return;
    const half = f.dur;
    const k = f.t < half ? f.t / half : 1 - (f.t - half) / half;
    const vw = J.view.w, vh = J.view.h;
    let cx = vw / 2, cy = vh / 2;
    if (game.sceneName === 'play' && game.level) { const p = game.level.player; cx = p.x + p.w / 2 - game.level.cam.ix; cy = p.y + p.h / 2 - game.level.cam.iy; }
    const R = Math.hypot(vw, vh) * (1 - k);
    ctx.fillStyle = '#140c1c';
    J.pxIris(ctx, cx, cy, R);
  }
  // in-level door transition (iris on Jamie)
  function drawDoorIris(ctx, L) {
    const tr = L.transition; if (!tr) return;
    const k = tr.t < 22 ? tr.t / 22 : 1 - (tr.t - 22) / 22;
    const p = L.player, cx = p.x + p.w / 2 - L.cam.ix, cy = p.y + p.h / 2 - L.cam.iy;
    const R = Math.hypot(J.view.w, J.view.h) * (1 - k) + 6 * (1 - k);
    ctx.fillStyle = '#140c1c'; J.pxIris(ctx, cx, cy, R);
  }

  // ---------- loop ----------
  const STEP = 1000 / 60;
  let acc = 0, last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    let dt = ts - last; last = ts;
    if (dt > 250) dt = STEP;
    acc += dt;
    let steps = 0;
    // 1 ms of slack absorbs rAF jitter, so 60/120 Hz displays step evenly (1 tick per 1 or 2 refreshes)
    while (acc >= STEP - 1 && steps < 4) { tick(); acc -= STEP; steps++; }
    if (steps >= 4) acc = 0;
    render();
  }
  function tick() {
    J.input.update();
    if (J.portrait) { if (game.sceneName === 'play' && game.level && game.level.player.state !== 'dead') game.pause(); return; } // wait for landscape
    if (game.fade) {
      game.fade.t++;
      if (game.fade.t === game.fade.dur) game.fade.then();
      if (game.fade.t >= game.fade.dur * 2) game.fade = null;
      if (game.fade && game.fade.t < game.fade.dur) { if (game.sceneName === 'play' && game.level && game.level.player.state !== 'dead') { /* freeze during fade-out */ } return; }
    }
    // play time for the ending's stats (saved on the next scene change)
    if (game.sceneName === 'play' || game.sceneName === 'shmup' || game.sceneName === 'minigame') J.save.playFrames = (J.save.playFrames || 0) + 1;
    game.scene.update();
  }
  function render() {
    const ctx = J.sctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, J.view.w, J.view.h);
    game.scene.draw(ctx);
    if (game.sceneName === 'play' && game.level) drawDoorIris(ctx, game.level);
    drawFade(ctx);
    ui.drawToast(ctx);
    J.present();
  }

  // ---------- engine demos (debug query ?demo=...; see docs/roster/engine.md) ----------
  // a 26 x 50 shaft climbed ledge to ledge (shared by the rising-liquid and the upward autoscroll demos)
  const demoShaft = () => {
    const W = 26, H = 50, m = new J.RoomBuilder(W, H);
    m.fill(0, 0, 1, H - 1, '#'); m.fill(W - 2, 0, W - 1, H - 1, '#'); m.fill(0, H - 3, W - 1, H - 1, '#'); m.fill(0, 0, W - 1, 1, '#');
    m.set(5, H - 4, '@');
    const ledges = [[14, 44, 6, '#'], [6, 40, 6, '-'], [14, 36, 5, '-'], [7, 32, 5, '#'], [14, 28, 8, '#'], [7, 24, 5, '-'], [11, 20, 4, '-'], [17, 16, 5, '#'], [11, 12, 5, '-'], [14, 8, 7, '#']];
    for (const [x, y, w, ch] of ledges) { m.fill(x, y, x + w - 1, y, ch); m.coins(x + 1, y - 2, w - 2); }
    m.e(17, 27, 'cpflag'); m.set(17, 7, 'E');
    return m;
  };
  const demoLevel = {
    // ?demo=autoscroll: a factory run under a scrolling screen: a pit, a wall to climb before the edge
    // pins Jamie to it, a backward conveyor, a checkpoint, a low tunnel and the goal.
    // &dir=up: the shaft instead, with the screen rising (dropping out of the bottom is a fall)
    autoscroll(q) {
      const sp = +(q.get('speed') || 0) || undefined;
      if (q.get('dir') === 'up') {
        const m = demoShaft();
        return { name: 'DEMO: AUTOSCROLL UP', short: '40 DEMO', theme: q.get('theme') || 'castle', music: 'castle', rooms: { main: m.room({ autoscroll: { speed: sp || 0.4, dir: 'up', start: 49, stop: 2, hold: 90 } }) } };
      }
      const m = new J.RoomBuilder(60);
      m.ground(0, 59); m.pit(10, 13); m.pit(35, 39);
      m.set(3, 13, '@'); m.e(6, 13, 'signpost:THE_SCREEN_SCROLLS!|KEEP_UP');
      m.coins(10, 10, 4, -1);
      m.fill(23, 8, 24, 13, 'X'); m.str(20, 11, 'XX'); m.coins(22, 6, 4, -1); // climb it before the edge pins Jamie to it
      m.fill(27, 14, 33, 14, '<'); m.e(31, 13, 'cpflag');
      m.str(35, 11, '--'); m.str(38, 9, '--'); m.coins(35, 10, 2); m.coins(38, 8, 2);
      m.fill(41, 0, 46, 11, 'X'); m.coins(41, 13, 6); // a low tunnel
      m.stairs(49, 3); m.coins(49, 9, 3);
      m.set(57, 13, 'E');
      return { name: 'DEMO: AUTOSCROLL', short: '40 DEMO', theme: q.get('theme') || 'factory', music: 'factory', rooms: { main: m.room({ autoscroll: { speed: sp || 0.55, dir: 'right', start: 0, stop: 59, hold: 60 } }) } };
    },
    // ?demo=rise (&liquid=water): the shaft floods from the bottom; the flood holds below the checkpoint
    rise(q) {
      const m = demoShaft(), liq = q.get('liquid') || 'lava';
      return { name: 'DEMO: RISING ' + liq.toUpperCase(), short: '40 DEMO', theme: q.get('theme') || 'castle', music: 'castle', rooms: { main: m.room({ rise: { liquid: liq, speed: +(q.get('speed') || 0.32), from: 47, to: 9, delay: 150, pauses: [[29, 240]] } }) } };
    },
  };

  // ---------- boot ----------
  function boot() {
    J.resize();
    window.addEventListener('resize', J.resize);
    window.addEventListener('orientationchange', () => setTimeout(J.resize, 120));
    // backgrounded: pause the game and silence audio; it resumes on the next tap or key
    document.addEventListener('visibilitychange', () => { if (document.hidden) { game.pause(); J.audio.suspend(); } });
    if (J.isTouch || 'ontouchstart' in window) { J.isTouch = J.isTouch || navigator.maxTouchPoints > 0; if (J.isTouch) document.body.classList.add('touch'); }
    const bootEl = document.getElementById('boot'); if (bootEl) bootEl.remove();
    const q = new URLSearchParams(location.search);
    // debug / screenshot hooks: ?level=N&x=tx&y=ty&power=flame
    if (q.get('unlock')) { J.save.unlocked = Math.min(J.STAGES.length, +q.get('unlock') || J.STAGES.length); } // ?unlock=45 opens the whole map (not saved until a clear)
    // ?arena=<boss kind> fights that boss in its J.BOSS_ARENAS room (as level 40 unless &level= says otherwise)
    if (q.get('arena') && J.BOSS_ARENAS && J.BOSS_ARENAS[q.get('arena')]) {
      const n = +(q.get('level') || 40), room = J.BOSS_ARENAS[q.get('arena')]();
      J.addLevel(n, { name: 'ARENA: ' + q.get('arena').toUpperCase(), short: n + ' ARENA', theme: room.theme || 'castle', music: room.music || 'boss', boss: true, rooms: { main: room } });
      if (!q.get('level')) q.set('level', String(n));
    }
    // ?demo=autoscroll | ?demo=rise (&liquid=water) plays a small room that shows off that room flag
    if (q.get('demo') && demoLevel[q.get('demo')]) {
      const n = +(q.get('level') || 40);
      J.addLevel(n, demoLevel[q.get('demo')](q));
      if (!q.get('level')) q.set('level', String(n));
    }
    if (q.get('level') && !J.LEVELS[+q.get('level') - 1]) console.warn('?level=' + q.get('level') + ': that level is not built yet'), game.setScene('map');
    else if (q.get('level')) {
      const i = +q.get('level');
      game.levelIndex = i;
      if (q.get('x')) game.checkpoint = { room: q.get('room') || 'main', x: +q.get('x') * 16 + 8, y: (+q.get('y') + 1) * 16 };
      if (q.get('power')) J.session.power = q.get('power');
      if (q.get('power2')) J.session.power2 = q.get('power2');
      game.beginPlay();
      if (q.get('room') && !q.get('x')) game.level.enterRoom(q.get('room'));
      // ?spawn=kind,kind:args,... puts those entities 4+ tiles ahead of Jamie (an enemy zoo for reviews)
      if (q.get('spawn')) {
        const list = q.get('spawn').split(',').filter(Boolean), gap = +(q.get('gap') || 3);
        const put = () => {
          const L = game.level; if (!L || !L.player || L.t < 2) return setTimeout(put, 50);
          const r = L.room, tx = Math.floor(L.player.cx / 16), ty = Math.floor((L.player.y + L.player.h - 1) / 16);
          list.forEach((spec, i) => { const e = J.spawnEntity(L, r, { spec, x: tx + 4 + i * gap, y: ty + (+q.get('spawny') || 0) }); if (e) { e.room = r; r.entities.push(e); } });
          if (L.refreshSolids) L.refreshSolids();
        };
        put();
      }
    } else if (q.get('scene')) game.setScene(q.get('scene'), { index: +(q.get('i') || 1), n: +(q.get('i') || 1), id: q.get('i') !== null ? +q.get('i') : undefined, level: null });
    else game.setScene('title');
    requestAnimationFrame(frame);
  }
  J.game.boot = boot;
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();
})();
