/* Input: keyboard, gamepad and the touch d-pad + buttons, merged into one state with edge detection. */
(function (L) {
'use strict';
const I = L.input = { left: 0, right: 0, up: 0, down: 0, jump: 0, run: 0, pause: 0, jumpP: 0, runP: 0, pauseP: 0, upP: 0, downP: 0, leftP: 0, rightP: 0, anyP: 0, touch: false, autorun: false };
const keys = {}, prev = {}, touchSt = { left: 0, right: 0, up: 0, down: 0, jump: 0, run: 0, pause: 0 };
const KMAP = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], jump: ['Space', 'KeyZ', 'KeyK', 'ArrowUp', 'KeyW'], run: ['KeyX', 'ShiftLeft', 'ShiftRight', 'KeyJ', 'KeyL'], pause: ['Escape', 'KeyP', 'Enter'] };
addEventListener('keydown', e => { if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); keys[e.code] = 1; L.audio && L.audio.init(); });
addEventListener('keyup', e => { keys[e.code] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
// ---- gamepads: Xbox / PlayStation / Switch / 8BitDo / generic Bluetooth pads, desktop and mobile.
// Standard-mapping pads use the W3C layout. Unknown ("non-standard") pads - e.g. an 8BitDo Micro in D-input mode -
// are read heuristically: d-pad from hat axis or axes 0/1, face buttons 0-3 and shoulders 4-7.
const padInfo = { name: '', n: 0 };
function hatDir(v) {                       // hat-switch axis (Chrome reports -1,-0.71,-0.43,-0.14,0.14,0.43,0.71,1,[1.29 = neutral])
  if (v === undefined || v > 1.1 || v < -1.1) return null;
  const steps = [-1, -0.7143, -0.4286, -0.1429, 0.1429, 0.4286, 0.7143, 1];   // up, up-right, right, down-right, down, down-left, left, up-left
  let best = 0, bd = 9; steps.forEach((s, i) => { const d = Math.abs(s - v); if (d < bd) { bd = d; best = i; } });
  if (bd > 0.12) return null;
  return [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]][best];
}
function pad() {
  const o = { left: 0, right: 0, up: 0, down: 0, jump: 0, run: 0, pause: 0 }, g = (navigator.getGamepads ? navigator.getGamepads() : []);
  let n = 0;
  for (const p of g) {
    if (!p || !p.connected) continue; n++; padInfo.name = p.id;
    const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    const std = p.mapping === 'standard';
    let ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (Math.abs(ax) > 0.4) { if (ax < 0) o.left = 1; else o.right = 1; }
    if (Math.abs(ay) > 0.55) { if (ay < 0) o.up = 1; else o.down = 1; }
    if (std || p.buttons.length >= 16) { if (b(14)) o.left = 1; if (b(15)) o.right = 1; if (b(12)) o.up = 1; if (b(13)) o.down = 1; }
    if (!std) {                                           // generic pads: hat axis and the second axis pair some pads use for the d-pad
      for (let i = 0; i < p.axes.length; i++) { if (i === 0 || i === 1) continue; const h = hatDir(p.axes[i]); if (h && p.axes.length >= 8 && i >= 6) { if (h[0] < 0) o.left = 1; if (h[0] > 0) o.right = 1; if (h[1] < 0) o.up = 1; if (h[1] > 0) o.down = 1; } }
    }
    // face buttons: bottom/right jump, left/top run & shoot (works for Xbox, PlayStation, Nintendo layouts and 8BitDo)
    if (b(0) || b(1)) o.jump = 1;
    if (b(2) || b(3) || b(4) || b(5) || (std && (b(6) || b(7)))) o.run = 1;
    if (!std && (b(6) || b(7))) o.run = 1;
    if (b(9) || (!std && b(11)) || b(8)) o.pause = 1;
  }
  padInfo.n = n; return o;
}
I.padCount = () => padInfo.n; I.padName = () => padInfo.name;
I.rumble = function (strong, weak, ms) {
  try { const g = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of g) { if (!p) continue; const v = p.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { startDelay: 0, duration: ms || 120, weakMagnitude: weak || 0.3, strongMagnitude: strong || 0.5 }).catch(() => {}); } } catch (e) {}
};
function toast(msg) { let el = document.getElementById('toast'); if (!el) return; el.textContent = msg; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2600); }
addEventListener('gamepadconnected', e => { document.body.classList.add('pad'); toast('CONTROLLER CONNECTED'); L.audio && L.audio.init(); });
addEventListener('gamepaddisconnected', () => { toast('CONTROLLER DISCONNECTED'); if (!padInfo.n || navigator.getGamepads && ![...navigator.getGamepads()].some(p => p && p.connected)) { document.body.classList.remove('pad'); if (L.ui && L.ui.scene === 'play') L.ui.pause(); } });
I.update = function () {
  const gp = pad(), cur = {};
  if (gp.left || gp.right || gp.up || gp.down || gp.jump || gp.run || gp.pause) { L.audio && L.audio.init(); if (!document.body.classList.contains('pad')) document.body.classList.add('pad'); }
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
  addEventListener('touchstart', () => { document.body.classList.remove('pad'); if (!I.touch) { I.touch = true; document.body.classList.add('touch'); } }, { passive: true });
}
I.tapZone = function (fn) { const c = document.getElementById('game'); c.addEventListener('pointerdown', e => { L.audio.init(); fn(e); }); };
addEventListener('DOMContentLoaded', bindTouch);
})(window.LILY = window.LILY || {});
