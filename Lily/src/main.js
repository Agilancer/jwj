/* Boot, fixed-step loop, scaling, orientation guard. */
(function (L) {
'use strict';
const W = L.W, H = L.H, canvas = document.getElementById('game'), ctx = canvas.getContext('2d', { alpha: false });
canvas.width = W; canvas.height = H; ctx.imageSmoothingEnabled = false;
let last = 0, acc = 0, running = false;
function fit() {
  const vw = innerWidth, vh = innerHeight, portrait = vh > vw && vw < 900;
  document.body.classList.toggle('portrait', portrait);
  let s = Math.min(vw / W, vh / H), sc = s >= 2 ? Math.floor(s * 2) / 2 : s;      // favour clean multiples when there is room
  if (s >= 3) sc = Math.floor(s); const cw = Math.floor(W * sc), ch = Math.floor(H * sc);
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; canvas.style.left = Math.floor((vw - cw) / 2) + 'px'; canvas.style.top = Math.floor((vh - ch) / 2) + 'px';
  // size touch controls from the shorter side
  const u = Math.min(vh, 430) / 390; document.documentElement.style.setProperty('--u', u.toFixed(3));
  L.portrait = portrait;
}
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 120)); fit();
function frame(ts) {
  requestAnimationFrame(frame);
  if (!running) return;
  const dt = Math.min(100, ts - last); last = ts;
  if (L.portrait || document.hidden) { if (L.ui.scene === 'play') L.ui.pause(); return; }
  acc += dt;
  let n = 0;
  while (acc >= 1000 / 60 && n < 5) { L.input.update(); L.ui.update(); acc -= 1000 / 60; n++; }
  if (n === 5) acc = 0;
  L.ui.draw(ctx);
}
// tap handling (menus)
canvas.addEventListener('pointerdown', e => {
  L.audio.init(); const r = canvas.getBoundingClientRect(); const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
  if (L.ui.scene === 'title' && !L.ui.tap(x, y)) { L.ui.menuShown = true; }
  else if (L.ui.scene !== 'title') L.ui.tap(x, y);
  if (L.ui.scene === 'complete' || L.ui.scene === 'intro') { if (L.ui.scene === 'intro' && L.ui.t > 20) L.ui.t = Math.max(L.ui.t, 78); }
  if (L.G.state === 'ending' && L.G.endT > 220) L.ui.go('title');
});
document.getElementById('btnFull').addEventListener('click', () => { const el = document.documentElement; try { (el.requestFullscreen || el.webkitRequestFullscreen).call(el); if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} });
L.boot = function () {
  L.loadArt(); L.bgFor('meadow');
  document.getElementById('boot').style.display = 'none'; running = true; last = performance.now(); L.ui.go('title');
  // URL debug: ?level=2&x=100  (skip the menus)
  const q = new URLSearchParams(location.search);
  if (q.has('level')) { const i = (+q.get('level') || 1) - 1; L.audio.music(null); L.G.startRun(i); L.ui.scene = 'play'; document.body.classList.remove('menu'); if (q.has('x')) { const p = L.G.p; p.x = +q.get('x') * 16; p.y = (+q.get('y') || 8) * 16; L.G.snapCam = true; L.G.updateCamera(true); } if (q.has('power')) q.get('power').split(',').forEach(id => L.G.givePower(id)); }
  requestAnimationFrame(frame);
};
window.addEventListener('load', () => setTimeout(L.boot, 30));
})(window.LILY = window.LILY || {});
