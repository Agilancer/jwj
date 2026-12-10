'use strict';
/* Input: keyboard, multi-touch d-pad + buttons, gamepad. */
(() => {
  const BTNS = ['left', 'right', 'up', 'down', 'jump', 'action', 'action2', 'pause'];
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
    KeyZ: 'jump', Space: 'jump', KeyK: 'jump',
    KeyX: 'action', ShiftLeft: 'action', ShiftRight: 'action', KeyJ: 'action',
    KeyC: 'action2', KeyL: 'action2', KeyV: 'action2',
    Escape: 'pause', KeyP: 'pause', Enter: 'pause',
  };
  window.addEventListener('keydown', (e) => {
    const b = KEYMAP[e.code];
    if (J.audio) J.audio.unlock();
    if (b) {
      if (!keyState[b]) latch[b] = true;
      keyState[b] = true; e.preventDefault();
      input.lastDevice = 'keys';
      document.body.classList.remove('pad');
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
    els.c = document.getElementById('btnC');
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
  // which of the three buttons a thumb is on: the nearest one, plus its neighbour when the
  // thumb is rolling between two (returns a string of the letters pressed, e.g. 'a', 'ab', 'bc')
  function whichButton(x, y) {
    const ds = [['a', els.a], ['b', els.b], ['c', els.c]].filter((p) => p[1] && p[1].offsetWidth).map(([k, el]) => { const c = center(el); return [k, Math.hypot(x - c.x, y - c.y) / c.r]; });
    ds.sort((p, q) => p[1] - q[1]);
    if (!ds.length) return 'a';
    if (ds.length > 1 && ds[0][1] < 1.25 && ds[1][1] < 1.25 && ds[1][1] - ds[0][1] < 0.35) return ds[0][0] + ds[1][0];
    return ds[0][0];
  }
  function recompute() {
    const s = { left: false, right: false, up: false, down: false, jump: false, action: false, action2: false, pause: false };
    touches.forEach((t) => {
      if (t.kind === 'dpad') { const d = dirFromDpad(t.x, t.y); s.left ||= d.left; s.right ||= d.right; s.up ||= d.up; s.down ||= d.down; }
      else if (t.kind === 'buttons') { const w = whichButton(t.x, t.y); if (w.includes('a')) s.jump = true; if (w.includes('b')) s.action = true; if (w.includes('c')) s.action2 = true; }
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
    if (els.c) els.c.classList.toggle('on', !!touchState.action2);
  }
  function toGame(cx, cy) {
    const dpr = J.view.dpr || window.devicePixelRatio || 1, s = J.view.scale / dpr;
    return { x: (cx - J.view.letterbox / dpr) / s, y: (cy - (J.view.letterboxY || 0) / dpr) / s };
  }
  function onStart(e) {
    if (J.audio) J.audio.unlock();
    document.body.classList.add('touch');
    document.body.classList.remove('hide-touch', 'pad');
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
  // Works the same on desktop and phone browsers (Chrome/Edge/Firefox/Safari, including
  // Xbox, PlayStation, Switch Pro, 8BitDo and MFi pads on iOS/Android). Standard mapping:
  // face buttons 0-3 (0 bottom, 1 right, 2 left, 3 top), bumpers 4/5, triggers 6/7,
  // Select 8, Start 9, d-pad 12-15, left stick axes 0/1. Pads without the standard
  // mapping get a best guess (d-pad on resting-at-zero axes 6/7 or a hat-switch axis).
  const padState = {}; BTNS.forEach((b) => (padState[b] = false));
  const known = new Map(); // gamepad index -> { id, family, rest, hat, stick }
  let activePad = -1;
  const family = (id) => {
    const s = (id || '').toLowerCase();
    if (/dualsense|dualshock|playstation|sony|054c/.test(s)) return 'ps';
    if (/pro controller|joy-con|nintendo|057e/.test(s)) return 'switch';
    if (/xbox|xinput|microsoft|045e/.test(s)) return 'xbox';
    return 'generic';
  };
  // radial dead zone with hysteresis; the angle rules match the touch d-pad
  // (horizontal wins easily, down needs a near-vertical push so running never crouches)
  function stickDirs(ax, ay, prev) {
    const out = { left: false, right: false, up: false, down: false };
    if (Math.hypot(ax, ay) < 0.24) return out;
    const AX = Math.abs(ax), AY = Math.abs(ay);
    const hd = ax < 0 ? 'left' : 'right';
    if (AX > (prev[hd] ? 0.3 : 0.45) && AX > AY * 0.47) out[hd] = true;
    if (ay < 0 && AY > (prev.up ? 0.35 : 0.5) && AY > AX * 0.75) out.up = true;
    if (ay > 0 && AY > (prev.down ? 0.4 : 0.55) && AY > AX * 1.2) out.down = true;
    return out;
  }
  // 8-way hat switch reported on one axis: -1 = up, then clockwise in steps of 2/7;
  // it idles outside [-1, 1] (only trusted once that idle value has been seen)
  function hatDirs(v) {
    const out = { left: false, right: false, up: false, down: false };
    if (v === undefined || v < -1.05 || v > 1.05) return out;
    const i = Math.round((v + 1) * 3.5) % 8;
    out.up = i === 7 || i <= 1; out.right = i >= 1 && i <= 3; out.down = i >= 3 && i <= 5; out.left = i >= 5;
    return out;
  }
  // raw controller readout for troubleshooting: open the game with ?paddebug in the URL
  const padDebug = /paddebug/.test(location.search) ? Object.assign(document.createElement('div'), { style: 'position:fixed;left:0;top:0;right:0;z-index:99;background:#000c;color:#7f7;font:12px monospace;padding:4px;pointer-events:none;white-space:pre-wrap' }) : null;
  if (padDebug) document.addEventListener('DOMContentLoaded', () => document.body.appendChild(padDebug));
  const listPads = () => { try { return navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch (e) { return []; } };
  function padConnected(p) {
    known.set(p.index, { id: p.id, family: family(p.id), rest: Array.from(p.axes), hat: -1, stick: { left: false, right: false, up: false, down: false } });
    if (J.ui && J.ui.toast) J.ui.toast('CONTROLLER CONNECTED');
  }
  function padGone(index) {
    known.delete(index);
    if (index === activePad) activePad = -1;
    BTNS.forEach((b) => (padState[b] = false));
    if (known.size === 0 && input.lastDevice === 'pad') {
      input.lastDevice = J.isTouch ? 'touch' : 'keys';
      document.body.classList.remove('pad');
      if (J.isTouch) document.body.classList.remove('hide-touch');
      // like a console: losing the controller mid-level pauses the game
      if (J.game && J.game.sceneName === 'play') J.game.pause();
    }
    if (J.ui && J.ui.toast) J.ui.toast('CONTROLLER DISCONNECTED');
  }
  // the events are only hints (some browsers fire them late or not at all); polling decides
  window.addEventListener('gamepadconnected', () => {});
  window.addEventListener('gamepaddisconnected', (e) => { if (e.gamepad && known.has(e.gamepad.index)) padGone(e.gamepad.index); });
  function pollPad() {
    const list = listPads();
    const seen = new Set();
    const s = { left: false, right: false, up: false, down: false, jump: false, action: false, action2: false, pause: false };
    let active = false;
    for (const p of list) {
      if (!p || p.connected === false) continue;
      seen.add(p.index);
      if (!known.has(p.index) || known.get(p.index).id !== p.id) padConnected(p);
      const k = known.get(p.index);
      const btn = (i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
      const d = { left: false, right: false, up: false, down: false };
      const st = stickDirs(p.axes[0] || 0, p.axes[1] || 0, k.stick); k.stick = st;
      // Hat-switch axis: 8 steps from -1 to 1, neutral above 1 (1.29 on macOS, 3.29 on Windows).
      // Found the first time any axis past the left stick reads that neutral value.
      if (k.hat < 0) for (let i = 2; i < p.axes.length; i++) if (p.axes[i] > 1.05 && p.axes[i] < 4) { k.hat = i; break; }
      if (k.hat >= 0) { const h = hatDirs(p.axes[k.hat]); d.left ||= h.left; d.right ||= h.right; d.up ||= h.up; d.down ||= h.down; }
      // Buttons 12-15. Standard layout puts the d-pad there, and so does iOS/macOS Safari for
      // pads it doesn't class as "extended" (mapping is '' then, but the button order is still
      // standard: 8BitDo pads on iPhone land here). Skipped only for pads whose d-pad turned out
      // to be a hat, where 12-15 can be Home / stick clicks.
      if (p.mapping === 'standard' || k.hat < 0) { d.up ||= btn(12); d.down ||= btn(13); d.left ||= btn(14); d.right ||= btn(15); }
      // Two axes that rest at zero (Firefox/Linux style, axes 6/7)
      if (p.axes.length >= 8 && Math.abs(k.rest[6] || 0) < 0.1 && Math.abs(k.rest[7] || 0) < 0.1) {
        d.left ||= p.axes[6] < -0.5; d.right ||= p.axes[6] > 0.5; d.up ||= p.axes[7] < -0.5; d.down ||= p.axes[7] > 0.5;
      }
      if (padDebug) padDebug.textContent = `${p.id} | map:'${p.mapping}' | btn:[${p.buttons.map((b, i) => (b.pressed || b.value > 0.5 ? i : -1)).filter((i) => i >= 0)}] | axes:[${Array.from(p.axes).map((a) => a.toFixed(2))}] | hat:${k.hat}`;
      const ps = {
        left: d.left || st.left, right: d.right || st.right, up: d.up || st.up, down: d.down || st.down,
        jump: btn(0) || btn(1),
        // West face button / left bumper + trigger = ability 1; North / right bumper + trigger = ability 2
        action: btn(2) || btn(4) || btn(6),
        action2: btn(3) || btn(5) || btn(7),
        pause: btn(9) || btn(8),
      };
      let any = false;
      BTNS.forEach((b) => { if (ps[b]) { s[b] = true; any = true; } });
      if (any) { activePad = p.index; active = true; }
    }
    known.forEach((v, i) => { if (!seen.has(i)) padGone(i); });
    BTNS.forEach((b) => { if (s[b] && !padState[b]) latch[b] = true; padState[b] = s[b]; });
    if (active && input.lastDevice !== 'pad') {
      input.lastDevice = 'pad';
      document.body.classList.add('pad');
      // phone + controller: hide the on-screen controls (a tap brings them back)
      if (J.isTouch) document.body.classList.add('hide-touch');
    }
  }
  // short rumble on the pad that was used last (Chrome/Edge/Safari support dual-rumble)
  function rumble(ms) {
    const p = activePad >= 0 ? listPads()[activePad] : null;
    if (!p) return;
    const mag = Math.min(1, 0.2 + ms / 60), dur = Math.max(60, ms * 2.5);
    try {
      const act = p.vibrationActuator;
      if (act && act.playEffect) { const r = act.playEffect('dual-rumble', { startDelay: 0, duration: dur, weakMagnitude: mag, strongMagnitude: mag * 0.75 }); if (r && r.catch) r.catch(() => {}); }
      else if (p.hapticActuators && p.hapticActuators[0] && p.hapticActuators[0].pulse) p.hapticActuators[0].pulse(mag, dur);
    } catch (e) { /* ignore */ }
  }
  // what the jump / action / pause buttons are called on the pad in use (for prompts)
  input.padLabel = (what, short) => {
    const f = known.has(activePad) ? known.get(activePad).family : 'generic';
    const L = {
      xbox: { jump: 'A', action: 'X', action2: 'Y', pause: 'START' },
      ps: { jump: 'CROSS', action: 'SQUARE', action2: 'TRIANGLE', pause: 'OPTIONS' },
      switch: { jump: 'B', action: 'Y', action2: 'X', pause: '+' },
      generic: { jump: 'A', action: 'X', action2: 'Y', pause: 'START' },
    }[f];
    if (short && f === 'ps') return { jump: 'X', action: 'SQ', action2: 'TR', pause: 'OPT' }[what];
    return L[what];
  };
  // short name of a button on the device in use (HUD slot tags, ability hints)
  input.label = (what) => {
    const d = input.lastDevice;
    if (d === 'pad') return input.padLabel(what, true);
    if (d === 'keys') return { jump: 'Z', action: 'X', action2: 'C', pause: 'ESC' }[what];
    return { jump: 'A', action: 'B', action2: 'C', pause: 'II' }[what];
  };
  input.padCount = () => known.size;

  // menus: holding a direction repeats it (after a short delay), outside gameplay only
  const DIRS = ['left', 'right', 'up', 'down'];
  const repT = { left: 0, right: 0, up: 0, down: 0 };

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
    const menus = !J.game || J.game.sceneName !== 'play';
    DIRS.forEach((d) => {
      if (!menus || !input.held[d]) { repT[d] = 0; return; }
      repT[d]++;
      if (repT[d] > 22 && (repT[d] - 22) % 7 === 0) input.pressed[d] = true;
    });
    // a thumb already resting on the d-pad when a level starts counts at once
    if (!menus) touches.forEach((t) => { if (t.kind === 'none' && !t.rechecked) { t.rechecked = true; t.kind = classify({ clientX: t.x, clientY: t.y }); recompute(); } });
  };
  // Jamie stands low in the frame, so the on-screen controls fade back whenever he
  // (in CSS px) is behind them, e.g. at the left edge of a room under the d-pad
  let rectsAt = -1e9, rDpad = null, rBtns = null, dimD = false, dimB = false;
  input.overlap = (x, y, w, h) => {
    if (!els.dpad || !J.isTouch) return;
    const now = performance.now();
    if (now - rectsAt > 1000) {
      rectsAt = now; rDpad = els.dpad.getBoundingClientRect();
      const a = els.a.getBoundingClientRect(), b = els.b.getBoundingClientRect(), c = els.c && els.c.offsetWidth ? els.c.getBoundingClientRect() : b;
      rBtns = { left: Math.min(a.left, b.left, c.left), right: Math.max(a.right, b.right, c.right), top: Math.min(a.top, b.top, c.top), bottom: Math.max(a.bottom, b.bottom, c.bottom) };
      rBtns.width = rBtns.right - rBtns.left;
    }
    const hit = (r) => !!r && r.width !== 0 && x < r.right && x + w > r.left && y < r.bottom && y + h > r.top;
    const d = hit(rDpad), bb = hit(rBtns);
    if (d !== dimD) { dimD = d; els.dpad.classList.toggle('dim', d); }
    if (bb !== dimB) { dimB = bb; els.a.classList.toggle('dim', bb); els.b.classList.toggle('dim', bb); if (els.c) els.c.classList.toggle('dim', bb); }
  };
  window.addEventListener('resize', () => { rectsAt = -1e9; });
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
  J.haptic = (ms) => {
    if (!J.save.opts.haptics) return;
    if (input.lastDevice === 'pad') { rumble(ms); return; }
    if (J.isTouch && input.lastDevice === 'touch' && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } }
  };
})();
