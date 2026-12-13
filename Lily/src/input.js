/* Input: keyboard, gamepad and the touch d-pad + buttons, merged into one state with edge detection. */
(function (L) {
'use strict';
const I = L.input = { left: 0, right: 0, up: 0, down: 0, jump: 0, run: 0, pause: 0, jumpP: 0, runP: 0, pauseP: 0, upP: 0, downP: 0, leftP: 0, rightP: 0, anyP: 0, touch: false, autorun: false };
const keys = {}, prev = {}, touchSt = { left: 0, right: 0, up: 0, down: 0, jump: 0, run: 0, pause: 0 };
const KMAP = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], jump: ['Space', 'KeyZ', 'KeyK', 'ArrowUp', 'KeyW'], run: ['KeyX', 'ShiftLeft', 'ShiftRight', 'KeyJ', 'KeyL'], pause: ['Escape', 'KeyP', 'Enter'] };
addEventListener('keydown', e => { if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); keys[e.code] = 1; L.audio && L.audio.init(); });
addEventListener('keyup', e => { keys[e.code] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
function pad() {
  const o = { left: 0, right: 0, up: 0, down: 0, jump: 0, run: 0, pause: 0 }, g = (navigator.getGamepads ? navigator.getGamepads() : []);
  for (const p of g) { if (!p) continue; const b = i => p.buttons[i] && p.buttons[i].pressed, ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (b(14) || ax < -0.35) o.left = 1; if (b(15) || ax > 0.35) o.right = 1; if (b(12) || ay < -0.5) o.up = 1; if (b(13) || ay > 0.5) o.down = 1;
    if (b(0) || b(1)) o.jump = 1; if (b(2) || b(3) || b(5) || b(7)) o.run = 1; if (b(9) || b(8)) o.pause = 1; }
  return o;
}
I.update = function () {
  const gp = pad(), cur = {};
  for (const k in KMAP) { let v = 0; for (const c of KMAP[k]) if (keys[c]) v = 1; cur[k] = v || touchSt[k] || gp[k]; }
  if (I.autorun && I.touch && !cur.run) cur.run = 0;
  for (const k of ['left', 'right', 'up', 'down', 'jump', 'run', 'pause']) { I[k + 'P'] = cur[k] && !prev[k] ? 1 : 0; I[k] = cur[k]; prev[k] = cur[k]; }
  I.anyP = I.jumpP || I.runP || I.pauseP || I.upP || I.downP || I.leftP || I.rightP;
  if (L.input.suppress) { I.jumpP = I.runP = 0; }
};
// ---- touch
function bindTouch() {
  const dp = document.getElementById('dpad'), pb = document.getElementById('btnPause');
  if (!dp) return;
  const setDir = (cx, cy, r, x, y) => {
    const dx = x - cx, dy = y - cy, rad = Math.hypot(dx, dy);
    touchSt.left = touchSt.right = touchSt.up = touchSt.down = 0;
    if (rad < r * 0.16) return;
    const a = Math.atan2(dy, dx);
    if (Math.abs(dx) > r * 0.2 && Math.abs(Math.cos(a)) > 0.38) { if (dx < 0) touchSt.left = 1; else touchSt.right = 1; }
    if (Math.abs(dy) > r * 0.28 && Math.abs(Math.sin(a)) > 0.62) { if (dy < 0) touchSt.up = 1; else touchSt.down = 1; }
  };
  let dpId = null;
  const dpEv = e => { const r = dp.getBoundingClientRect(); setDir(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, e.clientX, e.clientY); dp.classList.toggle('l', !!touchSt.left); dp.classList.toggle('r', !!touchSt.right); dp.classList.toggle('u', !!touchSt.up); dp.classList.toggle('d', !!touchSt.down); };
  dp.addEventListener('pointerdown', e => { I.touch = true; document.body.classList.add('touch'); dpId = e.pointerId; dp.setPointerCapture(e.pointerId); dpEv(e); L.audio.init(); e.preventDefault(); });
  dp.addEventListener('pointermove', e => { if (e.pointerId === dpId) dpEv(e); });
  const dpEnd = e => { if (e.pointerId !== dpId) return; dpId = null; touchSt.left = touchSt.right = touchSt.up = touchSt.down = 0; dp.classList.remove('l', 'r', 'u', 'd'); };
  dp.addEventListener('pointerup', dpEnd); dp.addEventListener('pointercancel', dpEnd);
  for (const [id, k] of [['btnA', 'jump'], ['btnB', 'run']]) {
    const el = document.getElementById(id); let pid = null;
    el.addEventListener('pointerdown', e => { I.touch = true; pid = e.pointerId; el.setPointerCapture(pid); touchSt[k] = 1; el.classList.add('on'); L.audio.init(); e.preventDefault(); });
    const up = e => { if (e.pointerId !== pid) return; pid = null; touchSt[k] = 0; el.classList.remove('on'); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  pb.addEventListener('pointerdown', e => { touchSt.pause = 1; setTimeout(() => touchSt.pause = 0, 90); e.preventDefault(); });
  // first touch anywhere anywhere switches the touch UI on; a menu tap = jump
  addEventListener('touchstart', () => { if (!I.touch) { I.touch = true; document.body.classList.add('touch'); } }, { passive: true });
}
I.tapZone = function (fn) { const c = document.getElementById('game'); c.addEventListener('pointerdown', e => { L.audio.init(); fn(e); }); };
addEventListener('DOMContentLoaded', bindTouch);
})(window.LILY = window.LILY || {});
