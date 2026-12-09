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
      this.sceneName = name;
      document.body.classList.toggle('menu', name !== 'play');
      this.scene = name === 'play' ? playScene : ui[name];
      if (this.scene.enter) this.scene.enter(arg);
      J.input.clear();
    },
    startLevel(i) {
      this.levelIndex = i; this.lastLevel = i;
      this.checkpoint = null; this.secrets = [];
      J.session.hearts = 3;
      this.go('intro', { index: i });
    },
    beginPlay() {
      this.level = new J.Level(this.levelIndex, { checkpoint: this.checkpoint, secrets: this.secrets });
      this.setScene('play');
      if (document.hidden) this.pause(); // backgrounded during the fade: come back paused
    },
    restartLevel() { this.checkpoint = null; this.secrets = []; J.session.power = null; this.go('intro', { index: this.levelIndex, retry: true }); },
    resume() { this.sceneName = 'play'; this.scene = playScene; document.body.classList.remove('menu'); J.audio.duck(false); J.input.clear(); },
    // fade straight back into play (retry after a miss: no title card, ~1.5 s total)
    retry() { if (this.fade) return; this.fade = { t: 0, dur: 14, then: () => this.beginPlay() }; },
    pause() { if (this.sceneName !== 'play') return; this.setScene('pause'); },
  };
  J.game = game;

  const playScene = {
    enter() { J.audio.duck(false); },
    update() {
      const L = game.level;
      if (J.input.pressed.pause && L.state !== 'win' && L.player.state !== 'dead') { game.pause(); return; }
      L.update();
      if (J.isTouch) { // fade the touch controls while Jamie is behind them
        const p = L.player, k = J.view.scale / (J.view.dpr || 1), dpr = J.view.dpr || 1;
        J.input.overlap((p.x - L.cam.ix) * k + J.view.letterbox / dpr, (p.y - L.cam.iy) * k + (J.view.letterboxY || 0) / dpr, p.w * k, p.h * k);
      }
      if (L.over === 'dead' && !game.fade) {
        J.session.lives--;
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
    ctx.save();
    ctx.fillStyle = '#140c1c';
    ctx.beginPath(); ctx.rect(0, 0, vw, vh); ctx.arc(cx, cy, Math.max(0, R), 0, Math.PI * 2, true); ctx.fill('evenodd');
    ctx.restore();
  }
  // in-level door transition (iris on Jamie)
  function drawDoorIris(ctx, L) {
    const tr = L.transition; if (!tr) return;
    const k = tr.t < 22 ? tr.t / 22 : 1 - (tr.t - 22) / 22;
    const p = L.player, cx = p.x + p.w / 2 - L.cam.ix, cy = p.y + p.h / 2 - L.cam.iy;
    const R = Math.hypot(J.view.w, J.view.h) * (1 - k) + 6 * (1 - k);
    ctx.fillStyle = '#140c1c'; ctx.beginPath(); ctx.rect(0, 0, J.view.w, J.view.h); ctx.arc(cx, cy, Math.max(0, R), 0, Math.PI * 2, true); ctx.fill('evenodd');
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
    while (acc >= STEP && steps < 4) { tick(); acc -= STEP; steps++; }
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
    if (q.get('level')) {
      const i = +q.get('level');
      game.levelIndex = i;
      if (q.get('x')) game.checkpoint = { room: q.get('room') || 'main', x: +q.get('x') * 16 + 8, y: (+q.get('y') + 1) * 16 };
      if (q.get('power')) J.session.power = q.get('power');
      game.beginPlay();
      if (q.get('room') && !q.get('x')) game.level.enterRoom(q.get('room'));
    } else if (q.get('scene')) game.setScene(q.get('scene'), { index: +(q.get('i') || 1), level: null });
    else game.setScene('title');
    requestAnimationFrame(frame);
  }
  J.game.boot = boot;
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();
})();
