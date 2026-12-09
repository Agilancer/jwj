'use strict';
/* Input: keyboard, multi-touch d-pad + buttons, gamepad. */
(() => {
  const BTNS = ['left', 'right', 'up', 'down', 'jump', 'action', 'pause'];
  const input = {
    held: {}, pressed: {}, released: {}, prev: {},
    taps: [], // taps in game-screen coordinates (for menus)
    lastDevice: J.isTouch ? 'touch' : 'keys',
    anyPressed: false,
  };
  BTNS.forEach((b) => { input.held[b] = false; input.pressed[b] = false; input.released[b] = false; input.prev[b] = false; });
  const keyState = {}; const latch = {}; const touchState = {};
  BTNS.forEach((b) => { keyState[b] = false; latch[b] = false; touchState[b] = false; });

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    KeyZ: 'jump', Space: 'jump', KeyK: 'jump', KeyC: 'jump',
    KeyX: 'action', ShiftLeft: 'action', ShiftRight: 'action', KeyJ: 'action', KeyV: 'action',
    Escape: 'pause', KeyP: 'pause', Enter: 'pause',
  };
  window.addEventListener('keydown', (e) => {
    const b = KEYMAP[e.code];
    if (J.audio) J.audio.unlock();
    if (b) {
      if (!keyState[b]) latch[b] = true;
      keyState[b] = true; e.preventDefault();
      input.lastDevice = 'keys';
      if (J.isTouch) document.body.classList.add('hide-touch');
    }
    if (e.code === 'KeyM' && J.audio) J.audio.toggleMusic();
  });
  window.addEventListener('keyup', (e) => { const b = KEYMAP[e.code]; if (b) { keyState[b] = false; e.preventDefault(); } });
  window.addEventListener('blur', () => { BTNS.forEach((b) => { keyState[b] = false; touchState[b] = false; }); touches.clear(); refreshTouchVisuals(); });

  // ---------- touch ----------
  const touches = new Map(); // id -> {kind:'dpad'|'a'|'b'|'pause'|'none', x, y}
  const els = {};
  const getEls = () => {
    els.dpad = document.getElementById('dpad');
    els.a = document.getElementById('btnA');
    els.b = document.getElementById('btnB');
    els.pause = document.getElementById('btnPause');
    els.arrows = Array.from(document.querySelectorAll('.dpad [data-d]'));
  };
  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; };

  function classify(t) {
    // outside gameplay the controls are hidden and every touch is a plain menu tap
    if (!J.game || J.game.sceneName !== 'play') return 'none';
    const W = window.innerWidth, H = window.innerHeight;
    const p = center(els.pause);
    if (Math.hypot(t.clientX - p.x, t.clientY - p.y) < Math.max(34, p.r * 1.6)) return 'pause';
    if (t.clientX < W * 0.45) return 'dpad';
    if (t.clientY < H * 0.18) return 'none';
    return 'buttons';
  }
  function dirFromDpad(x, y) {
    const c = center(els.dpad);
    const dx = x - c.x, dy = y - c.y;
    const dead = c.r * 0.16;
    const out = { left: false, right: false, up: false, down: false };
    if (Math.hypot(dx, dy) < dead) return out;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    // horizontal wins within ~65deg of the axis; vertical needs a clearer push
    if (ax > dead * 0.7 && ax > ay * 0.47) { if (dx < 0) out.left = true; else out.right = true; }
    // up (doors, vines) is forgiving; down needs a near-vertical push so a thumb
    // drifting below the right arrow never brakes a run or triggers a pound
    if (ay > dead && dy < 0 && ay > ax * 0.75) out.up = true;
    if (ay > dead && dy > 0 && ay > ax * 1.4) out.down = true;
    return out;
  }
  function whichButton(x, y) {
    const a = center(els.a), b = center(els.b);
    const da = Math.hypot(x - a.x, y - a.y) / a.r;
    const db = Math.hypot(x - b.x, y - b.y) / b.r;
    // thumb rolling between both buttons presses both
    if (da < 1.25 && db < 1.25 && Math.abs(da - db) < 0.35) return 'ab';
    return da <= db ? 'a' : 'b';
  }
  function recompute() {
    const s = { left: false, right: false, up: false, down: false, jump: false, action: false, pause: false };
    touches.forEach((t) => {
      if (t.kind === 'dpad') { const d = dirFromDpad(t.x, t.y); s.left ||= d.left; s.right ||= d.right; s.up ||= d.up; s.down ||= d.down; }
      else if (t.kind === 'buttons') { const w = whichButton(t.x, t.y); if (w === 'a' || w === 'ab') s.jump = true; if (w === 'b' || w === 'ab') s.action = true; }
      else if (t.kind === 'pause') s.pause = true;
    });
    BTNS.forEach((b) => { if (s[b] && !touchState[b]) latch[b] = true; touchState[b] = s[b]; });
    refreshTouchVisuals();
  }
  function refreshTouchVisuals() {
    if (!els.dpad) return;
    els.arrows.forEach((el) => el.classList.toggle('on', !!touchState[el.dataset.d]));
    els.a.classList.toggle('on', !!touchState.jump);
    els.b.classList.toggle('on', !!touchState.action);
  }
  function toGame(cx, cy) {
    const dpr = J.view.dpr || window.devicePixelRatio || 1, s = J.view.scale / dpr;
    return { x: (cx - J.view.letterbox / dpr) / s, y: (cy - (J.view.letterboxY || 0) / dpr) / s };
  }
  function onStart(e) {
    if (J.audio) J.audio.unlock();
    document.body.classList.add('touch');
    document.body.classList.remove('hide-touch');
    J.isTouch = true;
    input.lastDevice = 'touch';
    for (const t of e.changedTouches) {
      const kind = classify(t);
      touches.set(t.identifier, { kind, x: t.clientX, y: t.clientY });
      input.taps.push(toGame(t.clientX, t.clientY));
    }
    recompute();
    e.preventDefault();
  }
  function onMove(e) {
    for (const t of e.changedTouches) {
      const s = touches.get(t.identifier);
      if (!s) continue;
      s.x = t.clientX; s.y = t.clientY;
      // a thumb that slides from the right side to the left d-pad zone (or vice versa) is re-classified
      if (s.kind === 'buttons' && t.clientX < window.innerWidth * 0.38) s.kind = 'dpad';
    }
    recompute();
    e.preventDefault();
  }
  function onEnd(e) {
    for (const t of e.changedTouches) touches.delete(t.identifier);
    recompute();
    // touchend counts as a user gesture (touchstart does not in Chromium):
    // unlock audio and ask for fullscreen + landscape lock here
    if (J.audio) J.audio.unlock();
    if (J.requestFullscreenOnce && e.type === 'touchend') J.requestFullscreenOnce();
    e.preventDefault();
  }
  window.addEventListener('DOMContentLoaded', getEls);
  if (document.readyState !== 'loading') getEls();
  window.addEventListener('touchstart', onStart, { passive: false });
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend', onEnd, { passive: false });
  window.addEventListener('touchcancel', onEnd, { passive: false });
  // mouse clicks act as taps for menus on desktop
  window.addEventListener('mousedown', (e) => {
    if (J.audio) J.audio.unlock();
    if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    input.taps.push(toGame(e.clientX, e.clientY));
  });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- gamepad ----------
  let padState = {}; BTNS.forEach((b) => (padState[b] = false));
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const s = { left: false, right: false, up: false, down: false, jump: false, action: false, pause: false };
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const B = (i) => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      s.left ||= B(14) || ax < -0.4; s.right ||= B(15) || ax > 0.4;
      s.up ||= B(12) || ay < -0.55; s.down ||= B(13) || ay > 0.55;
      s.jump ||= B(0) || B(1); s.action ||= B(2) || B(3) || B(7) || B(5);
      s.pause ||= B(9) || B(8);
    }
    BTNS.forEach((b) => { if (s[b] && !padState[b]) { latch[b] = true; input.lastDevice = 'pad'; } padState[b] = s[b]; });
  }

  input.update = () => {
    pollPad();
    input.anyPressed = false;
    BTNS.forEach((b) => {
      const h = keyState[b] || touchState[b] || padState[b];
      input.pressed[b] = (h && !input.prev[b]) || latch[b];
      input.released[b] = !h && input.prev[b];
      input.held[b] = h || latch[b];
      if (input.pressed[b]) input.anyPressed = true;
      input.prev[b] = h;
      latch[b] = false;
    });
  };
  input.consumeTaps = () => { const t = input.taps; input.taps = []; return t; };
  input.clear = () => { BTNS.forEach((b) => { input.pressed[b] = false; latch[b] = false; }); input.taps = []; };
  J.input = input;

  // fullscreen + landscape lock (Android/Chrome; iOS has no fullscreen for pages and
  // relies on the rotate overlay). Retried on later taps until it succeeds.
  let fsDone = false, fsPending = false;
  const lockLandscape = () => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); };
  J.requestFullscreenOnce = () => {
    if (fsDone || fsPending) return;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) { fsDone = true; return; }
    if (document.fullscreenElement) { fsDone = true; lockLandscape(); return; }
    try {
      fsPending = true;
      const p = req.call(el, { navigationUI: 'hide' });
      if (p && p.then) p.then(() => { fsDone = true; fsPending = false; lockLandscape(); }).catch(() => { fsPending = false; });
      else { fsPending = false; fsDone = true; lockLandscape(); }
    } catch (e) { fsPending = false; }
  };
  // short vibration for impacts (stomp, hurt, heavy landings) on phones
  J.haptic = (ms) => { if (J.isTouch && input.lastDevice === 'touch' && navigator.vibrate && J.save.opts.haptics) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } };
})();
