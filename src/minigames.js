'use strict';
/* Bonus games between levels: ten quick fairground challenges that pay out extra lives.
   One scene (J.ui.minigame) runs them all: title card -> 3-2-1 -> play -> result card.
   Every game plays with the d-pad and JUMP (ACTION does the same); taps work as a fallback. */
(() => {
  const A = J.art, F = J.font, ui = J.ui, OUT = '#2a1631';
  const text = ui.text, panel = ui.panel;
  const TAU = Math.PI * 2;
  const clamp = J.clamp, lerp = J.lerp, ease = J.ease;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sfx = (n, o) => J.audio.play(n, o);

  let S = null;          // scene state
  const I = { taps: [] }; // input snapshot for this tick
  const DIRS = ['up', 'right', 'down', 'left'];

  // ---------- device wording ----------
  const dev = () => J.input.lastDevice;
  const BTN = () => (dev() === 'pad' ? J.input.padLabel('jump') : dev() === 'touch' ? 'JUMP' : 'Z');
  const PAD = () => (dev() === 'keys' ? 'ARROWS' : 'D-PAD');
  const VERB = () => ui.verb();
  const HOLD = () => 'HOLD ' + BTN();

  // ---------- little synth for pitched notes (drums, puck, counters) ----------
  function tone(f, dur = 0.22, type = 'triangle', vol = 0.22, f1 = 0) {
    const ac = J.audio.ctx && J.audio.ctx();
    if (!ac || !J.audio.ready || !J.save.opts.sfx || ac.state !== 'running') return;
    const t = ac.currentTime + 0.005, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * 0.4, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  const NOTE = (n) => J.audio.freq(n);

  // ---------- music: a bouncy fairground loop (used unless the songbook has its own 'bonus') ----------
  (() => {
    const SG = J.audio.SONGS; if (!SG || SG.bonus || SG.mgfair) return;
    const b = (...x) => x.join(' ');
    const stab = (c) => `. . ${c} . . . ${c} . . . ${c} . . . ${c} .`;
    const walk = (a, c) => `${a} . ${c} . ${a} . ${c} . ${a} . ${c} . ${a} . ${c} .`;
    SG.mgfair = {
      bpm: 152, order: 'AABA',
      ch: [
        { inst: 'lead', p: {
          A: b('C5 . E5 . G5 . E5 . C6 - . . G5 . . .', 'A5 . G5 . F5 . E5 . D5 - . . G4 . . .', 'C5 . E5 . G5 . E5 . C6 - . . E6 . . .', 'D6 . B5 . G5 . B5 . C6 - - - . . . .'),
          B: b('F5 . A5 . C6 . A5 . F5 - . . A5 . . .', 'E5 . G5 . C6 . G5 . E5 - . . G5 . . .', 'D5 . F5 . A5 . F5 . D5 . F5 . A5 . B5 .', 'G5 . B5 . D6 . B5 . G5 - - - G5 . A5 B5') } },
        { inst: 'pluck', p: {
          A: b(stab('E4+G4'), `. . F4+A4 . . . F4+A4 . . . D4+G4 . . . D4+G4 .`, stab('E4+G4'), `. . D4+G4 . . . D4+G4 . . . E4+G4 . . . . .`),
          B: b(stab('F4+A4'), stab('E4+G4'), stab('D4+F4'), stab('D4+G4')) } },
        { inst: 'bass', p: {
          A: b(walk('C3', 'G3'), 'F2 . C3 . F2 . C3 . G2 . D3 . G2 . D3 .', walk('C3', 'G3'), 'G2 . D3 . G2 . D3 . C3 . G3 . C3 . . .'),
          B: b(walk('F2', 'C3'), walk('C3', 'G3'), walk('D3', 'A3'), 'G2 . D3 . G2 . D3 . G2 . D3 . G2 . B2 .') } },
        { inst: 'drums', vol: 0.5, p: { A: 'k . h . s . h . k k h . s . h . '.repeat(4), B: 'k . h . s . h . k k h . s . h . '.repeat(3) + 'k . h . s . h . k . s . s s s .' } },
      ],
    };
  })();
  const songName = () => { const SG = J.audio.SONGS || {}; return SG.bonus ? 'bonus' : SG.mgfair ? 'mgfair' : 'map'; };

  // ---------- particles, pop texts, shake (bounded pools) ----------
  const P = [], POPS = [];
  function part(x, y, vx, vy, life, col, size = 2, grav = 0.12) { if (P.length >= 150) P.shift(); P.push({ x, y, vx, vy, life, t: 0, col, size, grav }); }
  function burst(x, y, n, cols, spd = 2, life = 26, grav = 0.12) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = spd * (0.4 + Math.random() * 0.8); part(x, y, Math.cos(a) * s, Math.sin(a) * s - 0.6, life * (0.6 + Math.random() * 0.6), cols[i % cols.length], Math.random() < 0.4 ? 1 : 2, grav); }
  }
  function pop(x, y, s, col = '#fff6d8', scale = 1) { if (POPS.length >= 12) POPS.shift(); POPS.push({ x, y, s: String(s), col, scale, t: 0 }); }
  function shake(n) { if (J.save.opts.shake !== false) S.shake = Math.max(S.shake, n); }
  function fxUpdate() {
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.vx *= 0.98; if (p.t >= p.life) P.splice(i, 1); }
    for (let i = POPS.length - 1; i >= 0; i--) { if (++POPS[i].t > 50) POPS.splice(i, 1); }
    if (S.shake > 0) S.shake *= 0.82; if (S.shake < 0.4) S.shake = 0;
  }
  function fxDraw(ctx) {
    for (const p of P) { const s = p.t > p.life * 0.7 ? 1 : p.size; ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s); }
    for (const p of POPS) {
      const k = Math.min(1, p.t / 6), y = p.y - ease.outQuad(Math.min(1, p.t / 30)) * 14 + (1 - k) * 4;
      ctx.globalAlpha = Math.min(1, (50 - p.t) / 10);
      text(ctx, p.s, p.x, y, { align: 'center', color: p.col, scale: p.scale });
      ctx.globalAlpha = 1;
    }
  }
  const GOLD = ['#fff6c0', '#ffd34a', '#ff9a2a'], WHITE = ['#ffffff', '#fff6d8', '#c8f0ff'];

  // gradient headline text, rendered once per string
  const gcache = {}, scratch = J.makeCanvas(1, 1);
  function gtext(ctx, s, cx, y, scale, cols = ['#ffffff', '#ffe27a', '#ff9a2a']) {
    const k = s + '|' + scale + '|' + cols.join();
    const c = gcache[k] || (gcache[k] = F.gradient(scratch.ctx, s, 0, 0, scale, cols, OUT, scale));
    ctx.drawImage(c, Math.round(cx - F.width(s, scale) / 2) - 4, Math.round(y) - 4);
  }

  // ---------- layout + shared scenery ----------
  const V = { vw: 0, vh: 0, cx: 0, gy: 0, cy: 0 };
  function layout() { V.vw = J.view.w; V.vh = J.view.h; V.cx = V.vw >> 1; V.gy = V.vh - 30; V.cy = Math.round((26 + V.gy) / 2); }
  const GROUND = {
    grass: ['#9be466', '#5cbc48', '#8a5a3a', '#6e4430'], sand: ['#fff4c8', '#f0d898', '#d8a860', '#b88848'], stone: ['#b8b8d0', '#8a8aa8', '#5a5a78', '#444460'],
    boards: ['#ffd9a0', '#d89a5a', '#a86a3a', '#7a4a2a'], snow: ['#ffffff', '#d8e8ff', '#8aa8d8', '#6a88c0'], cave: ['#a898d0', '#7a6aa8', '#4a3a78', '#382a60'],
  };
  function ground(ctx, kind, scroll = 0) {
    const c = GROUND[kind] || GROUND.grass, gy = V.gy, vw = V.vw;
    ctx.fillStyle = OUT; ctx.fillRect(0, gy - 1, vw, 1);
    ctx.fillStyle = c[2]; ctx.fillRect(0, gy, vw, V.vh - gy);
    ctx.fillStyle = c[1]; ctx.fillRect(0, gy, vw, 4); ctx.fillStyle = c[0]; ctx.fillRect(0, gy, vw, 1);
    ctx.fillStyle = c[3];
    for (let x = -(scroll % 16); x < vw; x += 16) { ctx.fillRect(Math.round(x) + 2, gy + 10, 6, 2); ctx.fillRect(Math.round(x) + 10, gy + 19, 4, 2); if (kind === 'boards') ctx.fillRect(Math.round(x), gy + 4, 1, 26); }
  }
  const FLAGV = ['', 'mg_f1', 'mg_f2', 'mg_f3', 'mg_f4'];
  function bunting(ctx) {
    const vw = V.vw, t = S.t, half = Math.max(40, V.cx - 84);
    for (let side = 0; side < 2; side++) {
      const x0 = side ? vw - half : 0;
      for (let x = 0; x <= half; x += 2) { const u = x / half, y = 3 + Math.sin(u * Math.PI) * 9; ctx.fillStyle = OUT; ctx.fillRect(x0 + x, Math.round(y), 2, 1); }
      const n = Math.floor(half / 16);
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, y = 4 + Math.sin(u * Math.PI) * 9; A.draw(ctx, 'mg_flag', Math.round(x0 + u * half) + (Math.sin(t * 0.06 + i) > 0.6 ? 1 : 0), Math.round(y), { variant: FLAGV[(i + side * 2) % 5] }); }
    }
  }
  function backdrop(ctx, style, kind, speed = 0.15) { J.bg.draw(ctx, style, S.t * speed, 0, 0, S.t / 60); if (kind) ground(ctx, kind); bunting(ctx); }
  function shadow(ctx, x, y, w) { ctx.fillStyle = 'rgba(20,10,30,0.3)'; ctx.fillRect(Math.round(x - w / 2), y, w, 2); ctx.fillRect(Math.round(x - w / 2) + 2, y + 2, w - 4, 1); }
  function jam(ctx, pose, x, y, flip, o) { return J.drawJamie(ctx, pose, Math.round(x), Math.round(y), Object.assign({ flip: !!flip, scarf: true, t: S.t }, o)); }
  const runPose = (t) => 'run' + (1 + Math.floor(t / 4) % 6);
  const coinFrame = (t) => 'coin' + [0, 0, 0, 1, 2, 3, 2, 1][Math.floor(t / 5) % 8];
  // cross layout shared by the four-direction games: up, right, down, left
  function cross(i) { const dx = Math.min(62, V.cx - 40), dy = Math.min(40, Math.round((V.gy - 40) / 2) - 12), cy = V.cy + 8; return [[V.cx, cy - dy], [V.cx + dx, cy], [V.cx, cy + dy], [V.cx - dx, cy]][i]; }
  function dirPressed() { // d-pad press, or a tap on one of the four cross targets
    const p = J.input.pressed;
    for (let i = 0; i < 4; i++) if (p[DIRS[i]]) return i;
    for (const t of I.taps) { let best = -1, bd = 34; for (let i = 0; i < 4; i++) { const c = cross(i), d = Math.hypot(t.x - c[0], t.y - (c[1] - 8)); if (d < bd) { bd = d; best = i; } } if (best >= 0) return best; }
    return -1;
  }
  const arrowGlyph = ['^', '}', '_', '{'];

  // =====================================================================
  //                               THE GAMES
  // Each: name, how() -> instruction lines, init(g), update(g), draw(ctx, g).
  // A game ends by setting g.over = true with g.lives (0-3) and g.coins.
  // =====================================================================
  const GAMES = [];

  // ---------------------------------------------------------------- 0
  const RING = 0.86;
  GAMES[0] = {
    name: 'BELL RINGER', how: () => [VERB() + ' ' + BTN() + ' WHEN THE ARROW', 'REACHES THE TOP!'],
    init(g) { g.swing = 0; g.lives = 0; g.coins = 0; g.state = 'aim'; g.st = 0; g.ph = 0; g.pos = 0; g.power = 0; g.h = 0; g.vh = 0; g.bell = 0; g.best = 0; },
    status: (g) => 'SWING ' + Math.min(3, g.swing + 1) + '/3',
    update(g) {
      g.st++; if (g.bell > 0) g.bell--;
      if (g.state === 'aim') {
        const per = [84, 62, 46][g.swing], prev = g.ph;
        g.ph += 1 / per;
        const tri = 1 - Math.abs((g.ph % 1) * 2 - 1);
        g.pos = Math.pow(tri, 1.3);
        if ((prev % 1) < 0.5 && (g.ph % 1) >= 0.5) tone(1400, 0.04, 'square', 0.08);
        if (I.btn && g.st > 8) { g.power = g.pos; g.state = 'swing'; g.st = 0; sfx('dash'); }
      } else if (g.state === 'swing') {
        if (g.st === 7) { g.state = 'rise'; g.st = 0; sfx('thud'); shake(3 + g.power * 4); const T = this.geo(); burst(T.px, V.gy - 4, 8, ['#e8dcc8', '#b8a898'], 1.6, 18); }
      } else if (g.state === 'rise') {
        const dur = Math.round(16 + g.power * 26), u = Math.min(1, g.st / dur);
        g.h = g.power * ease.outQuad(u);
        if (g.st % 3 === 0 && u < 1) tone(260 + g.h * 900, 0.05, 'square', 0.07);
        if (u >= 1) {
          const T = this.geo(), py = T.base - g.h * T.H;
          g.best = Math.max(g.best, g.power);
          if (g.power >= RING) { g.lives++; g.coins += 8; g.bell = 70; sfx('bell'); sfx('oneup'); shake(4); burst(T.tx, T.top - 6, 26, GOLD, 2.6, 34); pop(T.tx, T.top - 26, 'DING!', '#ffe27a', 2); g.hang = 26; } else if (g.power >= 0.66) { g.coins += 3; pop(T.tx + 30, py, 'SO CLOSE!', '#ffd27a'); sfx('bump'); g.hang = 6; } else { g.coins += 1; pop(T.tx + 30, py, g.power < 0.3 ? 'WEAK...' : 'NOT BAD', '#c8c0e0'); sfx('bump'); g.hang = 4; }
          g.state = 'fall'; g.st = 0; g.vh = 0;
        }
      } else if (g.state === 'fall') {
        if (g.st > g.hang) { g.vh += 0.004; g.h -= g.vh; }
        if (g.h <= 0) { g.h = 0; g.swing++; g.st = 0; if (g.swing >= 3) { g.over = true; g.msg = g.lives === 3 ? 'PERFECT!' : 'FINISH!'; } else { g.state = 'aim'; g.ph = 0; } }
      }
    },
    geo() { const H = clamp(V.gy - 80, 80, 150), tx = V.cx + 16; return { H, tx, px: tx - 26, jx: tx - 52, base: V.gy - 10, top: V.gy - 10 - H }; },
    draw(ctx, g) {
      backdrop(ctx, 'meadow', 'grass');
      const T = this.geo(), gy = V.gy, t = S.t;
      // the tower: a striped board with a groove, capped by the bell
      const x = T.tx - 8, y0 = T.top - 8;
      ctx.fillStyle = OUT; ctx.fillRect(x - 1, y0 - 1, 18, gy - y0 + 1);
      ctx.fillStyle = '#fff6d8'; ctx.fillRect(x, y0, 16, gy - y0);
      const zone = (a, b, c1, c2) => { const ya = Math.round(T.base - b * T.H), yb = Math.round(T.base - a * T.H); ctx.fillStyle = c1; ctx.fillRect(x, ya, 16, yb - ya); ctx.fillStyle = c2; ctx.fillRect(x + 12, ya, 4, yb - ya); };
      zone(0, 0.36, '#ff8a6a', '#e8343c'); zone(0.36, 0.66, '#ffb26a', '#ff9a3c'); zone(0.66, RING, '#fff0a0', '#ffc93a'); zone(RING, 1.04, '#b8f06a', '#4cb43a');
      ctx.fillStyle = '#e8343c'; ctx.fillRect(x, gy - 10, 16, 10); ctx.fillStyle = '#8e1230'; ctx.fillRect(x, gy - 3, 16, 3);
      for (let k = 1; k < 10; k++) { ctx.fillStyle = 'rgba(42,22,49,0.35)'; ctx.fillRect(x, Math.round(T.base - k / 10 * T.H), k % 5 === 0 ? 6 : 3, 1); }
      ctx.fillStyle = OUT; ctx.fillRect(T.tx - 2, T.top - 2, 4, T.H + 4); ctx.fillStyle = '#5a4a6e'; ctx.fillRect(T.tx - 1, T.top - 2, 1, T.H + 4);
      // cap + bell
      ctx.fillStyle = OUT; ctx.fillRect(x - 5, y0 - 5, 26, 6); ctx.fillStyle = '#e8343c'; ctx.fillRect(x - 4, y0 - 4, 24, 4); ctx.fillStyle = '#ff8a6a'; ctx.fillRect(x - 4, y0 - 4, 24, 1);
      const wob = g.bell > 0 ? Math.round(Math.sin(g.bell * 0.9) * Math.min(3, g.bell / 12)) : 0;
      ctx.fillStyle = OUT; ctx.fillRect(T.tx - 1, y0 - 27, 2, 4);
      A.draw(ctx, 'mg_bell', T.tx + wob, y0 - 25, {});
      if (g.bell > 40 && t % 6 < 3) { A.draw(ctx, 'mg_spark', T.tx - 16, y0 - 22, {}); A.draw(ctx, 'mg_spark', T.tx + 17, y0 - 12, {}); }
      // puck
      A.draw(ctx, 'mg_puck', T.tx, Math.round(T.base - g.h * T.H) + 3, {});
      // the sweeping arrow (right side) + RING label
      if (g.state === 'aim' || g.state === 'swing') {
        const p = g.state === 'aim' ? g.pos : g.power, ay = Math.round(T.base - p * T.H) - 3;
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x, ay + 3, 16, 1);
        text(ctx, '{', x + 19 + (g.state === 'aim' ? Math.round(Math.sin(t * 0.4)) : 0), ay, { color: p >= RING ? '#9be466' : '#fff6d8' });
      }
      text(ctx, 'RING!', x + 30, Math.round(T.base - (RING + 1.04) / 2 * T.H) - 3, { color: '#9be466' });
      // lever pad + Jamie with the mallet
      A.draw(ctx, 'mg_pad', T.px, gy + (g.state === 'rise' && g.st < 6 ? 2 : 0), {});
      shadow(ctx, T.jx, gy, 14);
      if (g.state === 'swing' || (g.state === 'rise' && g.st < 14)) { jam(ctx, 'throw', T.jx, gy, false); A.draw(ctx, 'mg_mallet_dn', T.jx + 6, gy - (g.state === 'swing' && g.st < 4 ? 16 : 6), {}); } else { const bob = Math.round(Math.sin(t * 0.25) * 1.2); jam(ctx, 'hold', T.jx, gy, false); A.draw(ctx, 'mg_mallet_up', T.jx + 1, gy - 24 + bob, {}); }
    },
  };

  // ---------------------------------------------------------------- 1
  const MEM_MISSES = 6;
  GAMES[1] = {
    name: 'MEMORY MATCH', how: () => [PAD() + ' MOVE, ' + BTN() + ' FLIPS A CARD.', 'FIND EVERY PAIR!'],
    init(g) {
      const icons = shuffle(Object.values(J.POWER_ICON).filter((n) => A.defs[n])).slice(0, 6);
      g.cards = shuffle(icons.concat(icons)).map((ic) => ({ ic, face: 1, f: 1, done: 0, bump: 0 }));
      g.state = 'peek'; g.st = 0; g.cur = 5; g.open = []; g.misses = 0; g.pairs = 0; g.lives = 0; g.coins = 0;
    },
    status: (g) => 'MISSES ' + g.misses + '/' + MEM_MISSES,
    pos(i) { const c = i % 4, r = (i / 4) | 0; return [V.cx - 39 + c * 26, V.cy - 14 + r * 27 + 10]; },
    update(g) {
      g.st++;
      for (const c of g.cards) { c.f = J.approach(c.f, c.face, 0.14); if (c.bump > 0) c.bump--; if (c.done && c.done < 30) c.done++; }
      if (g.state === 'peek') { if (g.st === 85) { for (const c of g.cards) c.face = 0; sfx('flap'); g.state = 'pick'; } return; }
      const p = J.input.pressed;
      let pick = -1;
      if (g.state === 'pick') {
        let c = g.cur % 4, r = (g.cur / 4) | 0;
        if (p.left) c = (c + 3) % 4; if (p.right) c = (c + 1) % 4; if (p.up) r = (r + 2) % 3; if (p.down) r = (r + 1) % 3;
        if (c + r * 4 !== g.cur) { g.cur = c + r * 4; sfx('move'); }
        if (J.input.pressed.jump || J.input.pressed.action) pick = g.cur;
        for (const t of I.taps) for (let i = 0; i < 12; i++) { const q = this.pos(i); if (Math.abs(t.x - q[0]) < 13 && t.y > q[1] - 24 && t.y < q[1] + 3) { g.cur = i; pick = i; } }
        if (pick >= 0) {
          const cd = g.cards[pick];
          if (cd.face || cd.done) sfx('bump');
          else { cd.face = 1; g.open.push(pick); sfx('select'); if (g.open.length === 2) { g.state = 'check'; g.st = 0; } }
        }
      } else if (g.state === 'check' && g.st >= 24) {
        const a = g.cards[g.open[0]], b = g.cards[g.open[1]];
        if (a.ic === b.ic) {
          a.done = b.done = 1; g.pairs++; g.coins += 3; sfx('coin'); tone(NOTE('E6') * Math.pow(2, g.pairs / 12), 0.18, 'triangle', 0.2);
          for (const i of g.open) { const q = this.pos(i); burst(q[0], q[1] - 10, 8, GOLD, 1.8, 22); }
          if (g.pairs === 6) { g.over = true; g.lives = g.misses <= 1 ? 3 : g.misses <= 3 ? 2 : 1; g.coins += 5; g.msg = g.misses === 0 ? 'PERFECT!' : 'ALL PAIRS!'; }
        } else {
          a.face = b.face = 0; a.bump = b.bump = 10; g.misses++; sfx('bump'); shake(2);
          if (g.misses >= MEM_MISSES) { g.over = true; g.lives = 0; g.msg = 'OUT OF TRIES!'; for (const c of g.cards) c.face = 1; }
        }
        g.open = []; g.state = 'pick';
      }
    },
    draw(ctx, g) {
      backdrop(ctx, 'forest', 'grass');
      // a picnic-cloth table for the cards
      const x0 = V.cx - 62, y0 = V.cy - 34, w = 124, h = 98;
      ctx.fillStyle = 'rgba(20,10,30,0.3)'; ctx.fillRect(x0 + 3, y0 + 4, w, h);
      panel(ctx, x0, y0, w, h, '#2e7a5a', '#fff6d8');
      ctx.fillStyle = '#266a4e'; for (let yy = 0; yy < h - 2; yy += 8) for (let xx = (yy / 8 % 2) * 8; xx < w - 2; xx += 16) ctx.fillRect(x0 + 1 + xx, y0 + 1 + yy, Math.min(8, w - 2 - xx), Math.min(8, h - 2 - yy));
      g.cards.forEach((c, i) => {
        const q = this.pos(i), k = Math.abs(c.f * 2 - 1), sx = Math.max(0.12, k), face = c.f > 0.5;
        const lift = c.done ? Math.round(Math.sin(Math.min(1, c.done / 14) * Math.PI) * 5) : 0, bx = c.bump ? Math.round(Math.sin(c.bump * 1.6) * 2) : 0;
        A.draw(ctx, face ? 'mg_card_face' : 'mg_card_back', q[0] + bx, q[1] - lift, { sx, sy: 1 });
        if (face && k > 0.4) A.draw(ctx, c.ic, q[0] + bx, q[1] - 3 - lift, { sx: k, sy: 1 });
        if (c.done >= 30 && (S.t + i * 7) % 50 < 6) A.draw(ctx, 'mg_spark2', q[0] + 6, q[1] - 17, {});
      });
      if (g.state !== 'peek' && !g.over) { const q = this.pos(g.cur), b = Math.round(Math.sin(S.t * 0.25) * 1); A.draw(ctx, 'mg_cursor', q[0], q[1] - 23 - b, {}); const cv = A.get('mg_cursor'); ctx.save(); ctx.translate(q[0], q[1] + 2 + b); ctx.scale(1, -1); ctx.drawImage(cv, -12, 0); ctx.restore(); }
      if (g.state === 'peek' && S.phase === 'play') text(ctx, 'REMEMBER!', V.cx, y0 - 11, { align: 'center', color: '#ffe27a' });
      // Jamie watches from the side
      const jx = V.cx - 86; if (jx > 14) { shadow(ctx, jx, V.gy, 14); jam(ctx, g.over ? (g.lives ? 'win' : 'sad') : g.state === 'check' ? 'lookup' : 'idle', jx, V.gy, false); }
    },
  };

  // ---------------------------------------------------------------- 2
  GAMES[2] = {
    name: 'COIN RAIN', how: () => [PAD() + ' RUN, ' + BTN() + ' JUMP: CATCH COINS,', 'DODGE THE SPIKE BALLS!'],
    init(g) { g.x = 0; g.y = 0; g.vx = 0; g.vy = 0; g.face = 1; g.items = []; g.time = g.timeMax = 25 * 60; g.spawn = 20; g.got = 0; g.stun = 0; g.inv = 0; g.lives = 0; g.coins = 0; g.land = 0; g.target = null; g.run = 0; },
    status: (g) => '$ ' + g.got,
    hw: () => Math.min(124, V.cx - 14),
    update(g) {
      const hw = this.hw(), h = J.input.held, gy = V.gy, prog = 1 - g.time / g.timeMax;
      g.time--; if (g.stun > 0) g.stun--; if (g.inv > 0) g.inv--; if (g.land > 0) g.land--;
      // taps (when there is no d-pad): run to the tapped spot, tap again to hop
      for (const t of I.taps) { if (g.target !== null && Math.abs(t.x - V.cx - g.target) < 20) I.btn = true; g.target = clamp(t.x - V.cx, -hw, hw); }
      let dir = (h.right ? 1 : 0) - (h.left ? 1 : 0);
      if (dir) g.target = null; else if (g.target !== null) { if (Math.abs(g.target - g.x) > 3) dir = Math.sign(g.target - g.x); }
      if (g.stun > 0) dir = 0;
      g.vx = J.approach(g.vx, dir * 2.5, dir ? 0.4 : 0.3); if (dir) g.face = dir;
      g.x = clamp(g.x + g.vx, -hw, hw); if (Math.abs(g.x) === hw) g.vx = 0;
      if (I.btn && g.y === 0 && g.stun === 0) { g.vy = 5.4; sfx('jump'); }
      if (g.y > 0 || g.vy > 0) { if (!I.hold && g.vy > 2) g.vy = 2; g.y += g.vy; g.vy -= 0.34; if (g.y <= 0) { g.y = 0; g.vy = 0; g.land = 6; } }
      if (dir && g.y === 0) g.run++;
      // spawn
      if (--g.spawn <= 0 && g.time > 50) {
        const r = Math.random(), kind = r < 0.17 + prog * 0.13 ? 'spike' : r < 0.25 + prog * 0.13 ? 'gem' : 'coin';
        g.items.push({ kind, x: rnd(-hw + 6, hw - 6), y: -14, vy: rnd(1.1, 1.7) + prog * 0.9 + (kind === 'gem' ? 0.8 : 0), vx: 0, t: (Math.random() * 40) | 0, roll: 0 });
        g.spawn = 25 - prog * 9 + Math.random() * 7;
      }
      const jx = V.cx + g.x, feet = gy - g.y;
      for (let i = g.items.length - 1; i >= 0; i--) {
        const it = g.items[i]; it.t++;
        const sx = V.cx + it.x;
        if (it.roll) { it.x += it.vx; if (Math.abs(it.x) > hw + 14) { it.y += 3; if (it.y > V.vh + 20) g.items.splice(i, 1); } } else it.y += it.vy;
        const touching = Math.abs(sx - jx) < (it.kind === 'spike' ? 10 : 11) && it.y > feet - 30 && it.y < feet + 5;
        if (it.kind === 'spike') {
          if (!it.roll && it.y >= gy - 7) { it.y = gy - 7; it.roll = 1; it.vx = (it.x < g.x ? 1 : -1) * (1.3 + prog * 0.8); sfx('land'); burst(sx, gy - 2, 4, ['#e8dcc8', '#b8a898'], 1.2, 12); }
          if (Math.abs(sx - jx) < 10 && it.y - 7 > feet - 26 && it.y - 7 < feet && g.inv === 0) {
            const lose = Math.min(g.got, 4); g.got -= lose; g.stun = 26; g.inv = 80; g.vx = (jx < sx ? -1 : 1) * 2.4; g.vy = 3; g.y = Math.max(g.y, 0.1); sfx('hurt'); shake(5);
            for (let k = 0; k < lose; k++) part(jx, feet - 14, rnd(-2.2, 2.2), rnd(-3.6, -1.6), 34, '#ffc93a', 2, 0.16);
            if (lose) pop(jx, feet - 30, '-' + lose, '#ff6a5a');
          }
        } else if (touching && g.stun === 0) {
          const v = it.kind === 'gem' ? 5 : 1; g.got += v; sfx(it.kind === 'gem' ? 'gem' : 'coin'); burst(sx, it.y - 6, it.kind === 'gem' ? 12 : 5, it.kind === 'gem' ? ['#e6fbff', '#8ee0ff', '#3a8ee8'] : GOLD, 1.5, 16);
          if (v > 1) pop(sx, it.y - 14, '+5', '#8ee0ff'); g.items.splice(i, 1);
        } else if (it.y >= gy) { part(sx, gy - 2, -0.6, -1, 10, '#fff0a0', 1); part(sx, gy - 2, 0.6, -1, 10, '#fff0a0', 1); g.items.splice(i, 1); }
      }
      g.lives = g.got >= 44 ? 3 : g.got >= 31 ? 2 : g.got >= 19 ? 1 : 0;
      if (g.time <= 0) { g.over = true; g.coins = Math.round(g.got / 2); g.msg = 'TIME UP!'; }
    },
    draw(ctx, g) {
      backdrop(ctx, 'sky', null, 0.3);
      const hw = this.hw(), gy = V.gy, t = S.t;
      // a floating plank stage held by balloons at both ends
      const x0 = V.cx - hw - 12, w = hw * 2 + 24;
      ctx.fillStyle = 'rgba(20,10,30,0.18)'; ctx.fillRect(x0 + 6, gy + 14, w - 12, 3);
      for (let x = 0; x < w; x += 16) { const cv = A.get('mg_plank'); ctx.drawImage(cv, 0, 0, Math.min(16, w - x), 6, x0 + x, gy, Math.min(16, w - x), 6); }
      ctx.fillStyle = OUT; ctx.fillRect(x0 - 1, gy, 1, 6); ctx.fillRect(x0 + w, gy, 1, 6);
      ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x0 + 4, gy + 6, w - 8, 3); ctx.fillStyle = OUT; ctx.fillRect(x0 + 4, gy + 9, w - 8, 1);
      for (let s = 0; s < 2; s++) { const bx = s ? x0 + w - 3 : x0 + 3, sway = Math.round(Math.sin(t * 0.04 + s * 2) * 2); ctx.fillStyle = OUT; for (let k = 0; k < 20; k += 2) ctx.fillRect(bx + Math.round(sway * k / 20), gy - k, 1, 2); A.draw(ctx, 'mg_balloon', bx + sway, gy - 27, { variant: s ? 'mg_b_blue' : '' }); }
      for (const it of g.items) {
        const sx = Math.round(V.cx + it.x), y = Math.round(it.y);
        if (it.kind === 'coin') A.draw(ctx, coinFrame(it.t), sx, y, {});
        else if (it.kind === 'gem') { A.draw(ctx, 'gem' + (it.t % 20 < 10 ? 0 : 1), sx, y, {}); if (it.t % 8 < 4) A.draw(ctx, 'mg_spark2', sx + 7, y - 13, {}); } else { A.draw(ctx, (it.roll ? Math.floor(it.t / 5) % 2 : Math.floor(it.t / 9) % 2) ? 'mg_spikeball2' : 'mg_spikeball', sx, y + 1, {}); if (!it.roll && y < gy - 30) { ctx.fillStyle = 'rgba(232,52,60,0.35)'; ctx.fillRect(sx - 5, gy - 1, 10, 1); } }
      }
      const jx = V.cx + g.x, feet = gy - g.y;
      shadow(ctx, jx, gy, g.y > 0 ? 8 : 14);
      if (!(g.inv > 0 && g.stun === 0 && t % 4 < 2)) {
        const pose = g.stun > 0 ? 'hurt' : g.y > 0 ? (g.vy > 0.6 ? 'jump' : g.vy < -0.6 ? 'fall' : 'peak') : Math.abs(g.vx) > 0.5 ? runPose(g.run) : (S.phase === 'finish' || S.phase === 'result') ? (g.lives ? 'win' : 'idle') : 'idle';
        jam(ctx, pose, jx, feet, g.face < 0, { scarf: Math.abs(g.vx) > 0.5 || g.y > 0 ? 'blow' : true, sy: g.land > 0 ? 0.8 : 1 });
      }
    },
  };

  // ---------------------------------------------------------------- 3
  const SYM = ['mg_sym_star', 'coin0', 'pu_heart', 'gem0', 'pu_1up'], SYMNAME = ['STARS', 'COINS', 'HEARTS', 'GEMS', '1UP'], SYMCOIN = [30, 20, 15, 25, 10];
  const STRIP = [[0, 1, 2, 3, 4], [2, 0, 4, 1, 3], [4, 3, 1, 0, 2]], CELL = 22;
  GAMES[3] = {
    name: 'LUCKY REELS', how: () => [VERB() + ' ' + BTN() + ' TO STOP EACH REEL.', 'LINE UP THREE OF A KIND!'],
    init(g) { g.spin = 0; g.lives = 0; g.coins = 0; g.st = 0; g.lever = 0; g.flash = 0; this.start(g); },
    start(g) { g.reels = [0, 1, 2].map((r) => ({ off: Math.floor(Math.random() * 5) * CELL + rnd(0, CELL), v: 2.0 + r * 0.45 + g.spin * 0.35, state: 0, target: 0, bounce: 0 })); g.cur = 0; g.state = 'spin'; g.st = 0; g.res = null; },
    status: (g) => 'SPIN ' + Math.min(3, g.spin + 1) + '/3',
    symAt: (r, reel) => STRIP[r][((Math.round(reel.off / CELL) % 5) + 5) % 5],
    update(g) {
      g.st++; if (g.lever > 0) g.lever--; if (g.flash > 0) g.flash--;
      g.reels.forEach((rl, r) => {
        if (rl.bounce > 0) rl.bounce--;
        if (rl.state === 0) rl.off += rl.v;
        else if (rl.state === 1) { rl.off += rl.v; if (rl.off >= rl.target) { rl.off = rl.target; rl.state = 2; rl.bounce = 8; sfx('bump'); tone(NOTE(['C5', 'E5', 'G5'][r]), 0.2, 'square', 0.12); shake(1.5); } }
        if (rl.state < 2 && Math.floor(rl.off / CELL) !== Math.floor((rl.off - rl.v) / CELL) && r === g.cur) tone(900, 0.02, 'square', 0.04);
      });
      if (g.state === 'spin') {
        if (I.btn && g.cur < 3 && g.st > 12) { const rl = g.reels[g.cur]; rl.target = Math.ceil(rl.off / CELL + 0.25) * CELL; rl.state = 1; g.cur++; g.lever = 10; sfx('move'); }
        if (g.reels.every((r) => r.state === 2)) { g.state = 'pay'; g.st = 0; }
      } else if (g.state === 'pay') {
        if (g.st === 16) {
          const s = g.reels.map((rl, r) => this.symAt(r, rl)), M = this.geo();
          const trip = s[0] === s[1] && s[1] === s[2], pair = !trip && (s[0] === s[1] || s[1] === s[2] || s[0] === s[2]);
          g.res = { s, trip, pair };
          if (trip) { const n = s[0] === 4 ? 2 : 1; g.lives = Math.min(3, g.lives + n); g.coins += SYMCOIN[s[0]]; g.flash = 80; sfx('powerup'); sfx('oneup'); shake(4); burst(V.cx, M.yc, 30, GOLD, 3, 40); pop(V.cx, M.top - 4, 'THREE ' + SYMNAME[s[0]] + '!', '#ffe27a'); } else if (pair) { g.coins += 5; sfx('coin'); pop(V.cx, M.top - 4, 'A PAIR: +5', '#fff6d8'); } else { g.coins += 1; sfx('bump'); pop(V.cx, M.top - 4, 'NO MATCH', '#c8c0e0'); }
        }
        if (g.st === (g.res && g.res.trip ? 100 : 62)) { g.spin++; if (g.spin >= 3 || g.lives >= 3) { g.over = true; g.msg = g.lives ? 'JACKPOT!' : 'FINISH!'; } else this.start(g); }
      }
    },
    geo() { const h = 92, top = Math.max(28, V.gy - h - 4); return { top, h, yc: top + 46, x0: V.cx - 54 }; },
    draw(ctx, g) {
      backdrop(ctx, 'castle', 'stone');
      const M = this.geo(), t = S.t, x0 = M.x0, top = M.top, gy = V.gy;
      // cabinet
      ctx.fillStyle = 'rgba(20,10,30,0.3)'; ctx.fillRect(x0 - 4, gy, 116, 3);
      ctx.fillStyle = OUT; ctx.fillRect(x0 - 5, top + 9, 118, gy - top - 9); ctx.fillRect(x0 - 1, top - 1, 110, 12);
      ctx.fillStyle = '#c0307a'; ctx.fillRect(x0 - 4, top + 10, 116, gy - top - 10); ctx.fillStyle = '#ff5aa8'; ctx.fillRect(x0 - 4, top + 10, 116, 2); ctx.fillStyle = '#8a2070'; ctx.fillRect(x0 + 104, top + 12, 8, gy - top - 12); ctx.fillRect(x0 - 4, gy - 8, 116, 8);
      ctx.fillStyle = '#ffc93a'; ctx.fillRect(x0, top, 108, 10); ctx.fillStyle = '#fff0a0'; ctx.fillRect(x0, top, 108, 2); ctx.fillStyle = '#d88a18'; ctx.fillRect(x0, top + 8, 108, 2);
      for (let i = 0; i < 9; i++) { const on = (i + Math.floor(t / (g.flash ? 4 : 14))) % 3 === 0; ctx.fillStyle = OUT; ctx.fillRect(x0 + 5 + i * 12, top + 3, 4, 4); ctx.fillStyle = on ? '#ffffff' : '#e8343c'; ctx.fillRect(x0 + 6 + i * 12, top + 4, 2, 2); }
      // reel windows
      const wy = top + 18, wh = 56;
      ctx.fillStyle = OUT; ctx.fillRect(x0 + 4, wy - 2, 100, wh + 4);
      for (let r = 0; r < 3; r++) {
        const rl = g.reels[r], wx = x0 + 7 + r * 32, yc = wy + wh / 2;
        ctx.fillStyle = '#fff6d8'; ctx.fillRect(wx, wy, 30, wh);
        ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, 30, wh); ctx.clip();
        const off = rl.off + (rl.bounce > 0 ? Math.sin(rl.bounce / 8 * Math.PI) * 3 : 0), j0 = Math.round(off / CELL);
        for (let j = j0 - 2; j <= j0 + 2; j++) { const y = yc + (off - j * CELL), s = STRIP[r][((j % 5) + 5) % 5]; A.draw(ctx, SYM[s], wx + 15, Math.round(y) + 8, {}); }
        ctx.restore();
        ctx.fillStyle = 'rgba(42,22,49,0.28)'; ctx.fillRect(wx, wy, 30, 6); ctx.fillRect(wx, wy + wh - 6, 30, 6); ctx.fillStyle = 'rgba(42,22,49,0.14)'; ctx.fillRect(wx, wy + 6, 30, 6); ctx.fillRect(wx, wy + wh - 12, 30, 6); ctx.fillRect(wx + 27, wy, 3, wh);
        if (g.state === 'spin' && r === g.cur && t % 16 < 10) text(ctx, '_', wx + 12, wy - 12, { color: '#ffe27a' });
        if (g.res && g.res.trip && g.flash % 8 < 4) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(wx, yc - 11, 30, 22); }
      }
      // payline pointers
      const py = wy + wh / 2 - 3;
      text(ctx, '}', x0 - 3, py, { color: '#ffe27a' }); text(ctx, '{', x0 + 105, py, { color: '#ffe27a' });
      ctx.fillStyle = '#5a1048'; ctx.fillRect(x0 + 8, wy + wh + 6, 92, 9); text(ctx, 'x3 = 1UP', V.cx, wy + wh + 7, { align: 'center', color: '#ffb0d8', outline: null });
      // lever
      const lv = g.lever > 0 ? 6 : 0;
      ctx.fillStyle = OUT; ctx.fillRect(x0 + 112, wy + 20, 6, 8); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(x0 + 112, wy + 21, 5, 6);
      A.draw(ctx, 'mg_lever', x0 + 119, wy + 24 + lv, { sy: lv ? 0.6 : 1 });
      const jx = x0 - 28; if (jx > 12) { shadow(ctx, jx, gy, 14); jam(ctx, g.flash > 0 ? 'win' : g.lever > 0 ? 'throw' : (g.state === 'pay' && g.res && !g.res.trip && g.st < 50) ? 'sad' : 'idle', jx, gy - (g.flash > 0 ? Math.abs(Math.round(Math.sin(t * 0.3) * 4)) : 0), false); }
    },
  };

  // ---------------------------------------------------------------- 4
  const BAL = [{ v: '', pts: 1, col: ['#ff8a6a', '#e8343c'] }, { v: 'mg_b_blue', pts: 1, col: ['#8ee0ff', '#3a8ee8'] }, { v: 'mg_b_green', pts: 2, col: ['#b8f06a', '#4cb43a'] }, { v: 'mg_b_gold', pts: 3, col: ['#fff0a0', '#ffc93a'] }];
  GAMES[4] = {
    name: 'BALLOON POP', how: () => [PAD() + ' UP/DOWN AIM, ' + BTN() + ' FIRES A DART.', 'GOLD BALLOONS ARE WORTH 3!'],
    init(g) { g.ang = 0.55; g.darts = 10; g.shots = []; g.bal = []; g.pops = []; g.score = 0; g.spawn = 0; g.cool = 0; g.time = g.timeMax = 32 * 60; g.lives = 0; g.coins = 0; g.kick = 0; for (let i = 0; i < 5; i++) this.spawn(g, rnd(40, V.vh - 30)); },
    status: (g) => 'DARTS ' + g.darts,
    hw: () => Math.min(150, V.cx - 6),
    org() { const jx = V.cx - this.hw() + 16; return { jx, x: jx + 13, y: V.gy - 21 }; },
    spawn(g, y) { const hw = this.hw(), r = Math.random(), k = r < 0.13 ? 3 : r < 0.33 ? 2 : r < 0.62 ? 1 : 0; g.bal.push({ k, x: rnd(V.cx - hw + 86, V.cx + hw - 10), y: y === undefined ? V.vh + 14 : y, vy: -(k === 3 ? rnd(0.85, 1.1) : k === 1 ? rnd(0.6, 0.8) : rnd(0.38, 0.6)), ph: Math.random() * TAU, t: 0 }); },
    update(g) {
      const h = J.input.held, O = this.org();
      g.time--; if (g.cool > 0) g.cool--; if (g.kick > 0) g.kick--;
      if (h.up) g.ang += 0.02; if (h.down) g.ang -= 0.02;
      for (const t of I.taps) { if (t.x > O.x + 20) { g.ang = Math.atan2(O.y - t.y, t.x - O.x) + 0.12; I.btn = true; } }
      g.ang = clamp(g.ang, 0.02, 1.3);
      if (I.btn && g.cool === 0 && g.darts > 0) { g.shots.push({ x: O.x, y: O.y, vx: Math.cos(g.ang) * 6.4, vy: -Math.sin(g.ang) * 6.4, hits: 0 }); g.darts--; g.cool = 20; g.kick = 8; sfx('yoyo'); }
      if (--g.spawn <= 0) { this.spawn(g); g.spawn = rnd(26, 40); }
      for (let i = g.bal.length - 1; i >= 0; i--) { const b = g.bal[i]; b.t++; b.y += b.vy; if (b.y < -24) g.bal.splice(i, 1); }
      for (let i = g.shots.length - 1; i >= 0; i--) {
        const s = g.shots[i]; s.x += s.vx; s.y += s.vy; s.vy += 0.1;
        for (let k = g.bal.length - 1; k >= 0; k--) {
          const b = g.bal[k], bx = b.x + Math.sin(b.t * 0.04 + b.ph) * 5;
          if (Math.abs(bx - s.x) < 9 && Math.abs(b.y - s.y) < 10) {
            const T = BAL[b.k], pts = T.pts + (s.hits ? 1 : 0); s.hits++; g.score += pts; g.bal.splice(k, 1);
            sfx('pop'); tone(520 + g.score * 30, 0.1, 'triangle', 0.14); burst(bx, b.y, 10, [T.col[0], T.col[1], '#ffffff'], 2.4, 20); g.pops.push({ x: bx, y: b.y, t: 0 });
            pop(bx, b.y - 8, '+' + pts + (s.hits > 1 ? ' COMBO' : ''), b.k === 3 ? '#ffe27a' : '#fff6d8'); if (b.k === 3) { shake(3); sfx('coin'); }
          }
        }
        if (s.x > V.vw + 20 || s.y > V.vh + 20 || s.y < -200) g.shots.splice(i, 1);
      }
      for (let i = g.pops.length - 1; i >= 0; i--) if (++g.pops[i].t > 8) g.pops.splice(i, 1);
      g.lives = g.score >= 15 ? 3 : g.score >= 10 ? 2 : g.score >= 5 ? 1 : 0;
      if (g.time <= 0 || (g.darts === 0 && g.shots.length === 0 && g.cool === 0)) { g.over = true; g.coins = g.score * 2; g.msg = g.darts === 0 ? 'OUT OF DARTS!' : 'TIME UP!'; }
    },
    draw(ctx, g) {
      backdrop(ctx, 'beach', 'sand');
      const O = this.org(), t = S.t, gy = V.gy;
      for (const b of g.bal) {
        const bx = Math.round(b.x + Math.sin(b.t * 0.04 + b.ph) * 5), by = Math.round(b.y);
        ctx.fillStyle = 'rgba(42,22,49,0.6)'; for (let k = 0; k < 12; k += 2) ctx.fillRect(bx + Math.round(Math.sin((b.t + k * 3) * 0.08) * 1.5), by + 8 + k, 1, 2);
        A.draw(ctx, 'mg_balloon', bx, by, { variant: BAL[b.k].v });
        if (b.k === 3 && (b.t % 16) < 5) A.draw(ctx, 'mg_spark2', bx - 5, by - 7, {});
      }
      for (const p of g.pops) A.draw(ctx, p.t < 4 ? 'mg_pop1' : 'mg_pop2', Math.round(p.x), Math.round(p.y), {});
      // crate, Jamie and the slingshot
      ctx.fillStyle = OUT; ctx.fillRect(O.jx - 13, gy - 9, 26, 9); ctx.fillStyle = '#c0702c'; ctx.fillRect(O.jx - 12, gy - 8, 24, 8); ctx.fillStyle = '#ffb26a'; ctx.fillRect(O.jx - 12, gy - 8, 24, 1); ctx.fillStyle = '#7a3a1a'; ctx.fillRect(O.jx - 12, gy - 4, 24, 1); ctx.fillRect(O.jx - 1, gy - 8, 2, 8);
      jam(ctx, g.kick > 0 ? 'throw' : 'hold', O.jx, gy - 9, false);
      const ca = Math.cos(g.ang), sa = Math.sin(g.ang);
      A.draw(ctx, 'mg_sling', O.x, O.y + 9, {});
      if (g.darts > 0 && g.cool < 8) {
        const pull = g.cool > 0 ? 0 : 5; ctx.fillStyle = '#e8343c';
        for (let k = 0; k <= 6; k++) { const u = k / 6; ctx.fillRect(Math.round(lerp(O.x - 4, O.x - ca * pull, u)), Math.round(lerp(O.y - 2, O.y + sa * pull, u)), 1, 1); ctx.fillRect(Math.round(lerp(O.x + 4, O.x - ca * pull, u)), Math.round(lerp(O.y - 2, O.y + sa * pull, u)), 1, 1); }
        this.dart(ctx, O.x - ca * pull + ca * 6, O.y + sa * pull - sa * 6, ca, -sa);
        // aim guide: the first stretch of the arc
        let x = O.x, y = O.y, vx = ca * 6.4, vy = -sa * 6.4;
        for (let k = 0; k < 22; k++) { x += vx; y += vy; vy += 0.1; if (k % 3 === 2) { ctx.fillStyle = k < 12 ? '#ffffff' : 'rgba(255,255,255,0.5)'; ctx.fillRect(Math.round(x), Math.round(y), 2, 2); } }
      }
      for (const s of g.shots) { const m = Math.hypot(s.vx, s.vy) || 1; this.dart(ctx, s.x, s.y, s.vx / m, s.vy / m); }
      // darts left
      for (let i = 0; i < g.darts; i++) A.draw(ctx, 'mg_dart', O.jx - 8 + (i % 5) * 6 + 9, gy + 9 + ((i / 5) | 0) * 6, {});
    },
    dart(ctx, x, y, dx, dy) { // a little arrow drawn along its heading
      for (let k = -7; k <= 0; k++) { ctx.fillStyle = OUT; ctx.fillRect(Math.round(x + dx * k) - 1, Math.round(y + dy * k) - 1, 3, 3); }
      for (let k = -7; k <= 0; k++) { ctx.fillStyle = k < -5 ? '#e8343c' : k > -2 ? '#eef0ff' : '#c8955a'; ctx.fillRect(Math.round(x + dx * k), Math.round(y + dy * k), 1, 1); }
    },
  };

  // ---------------------------------------------------------------- 5
  GAMES[5] = {
    name: 'WHACK-A-GRUMBLE', how: () => [VERB() + ' THE ' + PAD() + ' WAY A GRUMBLE POPS UP.', 'NEVER BONK THE FROG!'],
    init(g) { g.holes = [0, 1, 2, 3].map(() => ({ k: 0, t: 0, dur: 0, hit: 0, up: 0 })); g.score = 0; g.time = g.timeMax = 26 * 60; g.spawn = 30; g.sw = { d: -1, t: 99 }; g.cool = 0; g.last = -1; g.lives = 0; g.coins = 0; },
    status: (g) => 'BONKS ' + g.score,
    update(g) {
      const prog = 1 - g.time / g.timeMax;
      g.time--; if (g.cool > 0) g.cool--; g.sw.t++;
      if (--g.spawn <= 0 && g.time > 40) {
        const free = [0, 1, 2, 3].filter((i) => !g.holes[i].k && i !== g.last);
        if (free.length && g.holes.filter((h) => h.k).length < (prog > 0.45 ? 2 : 1)) { const i = J.pick(free), h = g.holes[i]; h.k = Math.random() < 0.2 ? 2 : 1; h.t = 0; h.hit = 0; h.dur = 64 - prog * 26; g.last = i; sfx('sprout'); }
        g.spawn = 34 - prog * 14 + Math.random() * 14;
      }
      for (const h of g.holes) { if (!h.k) continue; h.t++; const want = h.hit ? (h.hit++ > 16 ? 0 : 1) : h.t > h.dur ? 0 : 1; h.up = J.approach(h.up, want, want ? 0.2 : 0.14); if (!want && h.up === 0) h.k = 0; }
      const d = dirPressed();
      if (d >= 0 && g.cool === 0) {
        g.sw = { d, t: 0 }; g.cool = 9;
        const h = g.holes[d], c = cross(d);
        if (h.k && h.up > 0.45 && !h.hit) {
          h.hit = 1;
          if (h.k === 1) { g.score++; sfx('stomp'); shake(3); burst(c[0], c[1] - 14, 8, GOLD, 2, 18); pop(c[0], c[1] - 26, '+1', '#ffe27a'); tone(500 + Math.min(20, g.score) * 25, 0.08, 'square', 0.08); } else { const l = Math.min(3, g.score); g.score -= l; sfx('hurt'); sfx('powerdown'); shake(5); pop(c[0], c[1] - 26, 'OOPS! -' + l, '#ff6a5a'); }
        } else sfx('flap');
      }
      g.lives = g.score >= 27 ? 3 : g.score >= 20 ? 2 : g.score >= 12 ? 1 : 0;
      if (g.time <= 0) { g.over = true; g.coins = g.score; g.msg = 'TIME UP!'; }
    },
    hole(ctx, g, i) {
      const h = g.holes[i], c = cross(i), x = c[0], y = c[1];
      A.draw(ctx, 'mg_hole_back', x, y, {});
      if (h.k && h.up > 0) {
        const rise = Math.round(h.up * 12), nm = h.k === 1 ? (h.hit ? 'mg_grum_hit' : h.t % 24 < 12 ? 'mg_grum' : 'mg_grum_up') : (h.hit ? 'mg_frog_sad' : h.t % 30 < 22 ? 'mg_frog' : 'mg_frog_up');
        const d = A.defs[nm], cv = A.get(nm), sh = h.hit && h.hit < 8 ? Math.round(Math.sin(h.hit * 2) * 1.5) : 0;
        ctx.drawImage(cv, 0, 0, d.w, rise, x - 8 + sh, y + 2 - rise, d.w, rise);
        if (h.hit && h.hit < 14) A.draw(ctx, 'mg_bonk', x, y - rise - 4 - (h.hit >> 1), {});
      }
      A.draw(ctx, 'mg_hole_front', x, y, {});
      const on = g.sw.d === i && g.sw.t < 8;
      text(ctx, arrowGlyph[i], x - 2, y + 9, { color: on ? '#ffffff' : '#ffe27a' });
      if (on) A.draw(ctx, 'mg_mallet_up', x + 5, y - (h.k ? 8 : 2) + (g.sw.t < 3 ? -6 : 0), { sy: g.sw.t < 3 ? 1 : 0.85 });
    },
    draw(ctx, g) {
      backdrop(ctx, 'desert', null);
      // one big dirt patch instead of a ground strip
      const top = Math.max(22, cross(0)[1] - 30);
      ctx.fillStyle = OUT; ctx.fillRect(0, top - 1, V.vw, 1); ctx.fillStyle = '#d8a860'; ctx.fillRect(0, top, V.vw, V.vh - top); ctx.fillStyle = '#f0d898'; ctx.fillRect(0, top, V.vw, 3); ctx.fillStyle = '#fff4c8'; ctx.fillRect(0, top, V.vw, 1);
      ctx.fillStyle = '#c89850'; for (let y = top + 8; y < V.vh; y += 11) for (let x = ((y * 7) % 23); x < V.vw; x += 23) ctx.fillRect(x, y, 4, 1);
      const sw = g.sw, c = cross(0), jy = V.cy + 8 + 6, active = sw.t < 10 && sw.d >= 0;
      this.hole(ctx, g, 0); this.hole(ctx, g, 3); this.hole(ctx, g, 1);
      shadow(ctx, c[0], jy, 14);
      const over = S.phase === 'finish' || S.phase === 'result';
      const pose = over ? (g.lives ? 'win' : 'idle') : !active ? 'hold' : sw.d === 0 ? 'lookup' : sw.d === 2 ? 'crouch' : 'throw';
      jam(ctx, pose, c[0], jy, active && sw.d === 3);
      if (!active && !over) A.draw(ctx, 'mg_mallet_up', c[0] + 1, jy - 24 + Math.round(Math.sin(S.t * 0.2)), {});
      this.hole(ctx, g, 2);
    },
  };

  // ---------------------------------------------------------------- 6
  const DRUMV = ['', 'mg_d_blue', 'mg_d_green', 'mg_d_purple'], DRUMN = ['C5', 'E5', 'G5', 'C6'], DRUMC = ['#ff8a6a', '#8ee0ff', '#b8f06a', '#d6a8ff'];
  const D_START = 4, D_END = 9;
  GAMES[6] = {
    name: 'ECHO DRUMS', how: () => ['LISTEN, THEN REPEAT THE BEAT', 'WITH THE ' + PAD() + '!'],
    init(g) { g.seq = []; for (let i = 0; i < D_END; i++) { let d; do d = (Math.random() * 4) | 0; while (i > 1 && d === g.seq[i - 1] && d === g.seq[i - 2]); g.seq.push(d); } g.len = D_START; g.best = 0; g.state = 'show'; g.st = -10; g.idx = 0; g.strikes = 0; g.hit = [0, 0, 0, 0]; g.lives = 0; g.coins = 0; g.jd = -1; g.jt = 99; },
    status: (g) => (g.state === 'show' || g.state === 'gap' ? 'LISTEN...' : 'YOUR TURN!'),
    beat(g, d, vol = 0.3) { g.hit[d] = 12; tone(NOTE(DRUMN[d]), 0.3, 'triangle', vol); tone(NOTE(DRUMN[d]) / 2, 0.12, 'sine', vol, 60); const c = cross(d); burst(c[0], c[1] - 16, 4, [DRUMC[d], '#ffffff'], 1.6, 14); },
    grade(g) { g.lives = g.best >= D_END ? 3 : g.best >= 7 ? 2 : g.best >= 5 ? 1 : 0; g.coins = g.best * 2; },
    update(g) {
      g.st++; g.jt++;
      for (let i = 0; i < 4; i++) if (g.hit[i] > 0) g.hit[i]--;
      if (g.state === 'show') {
        const N = Math.max(15, 25 - (g.len - D_START) * 2), k = (g.st - 20) / N;
        if (g.st >= 20 && Number.isInteger(k) && k < g.len) this.beat(g, g.seq[k]);
        if (g.st > 20 + (g.len - 1) * N + 18) { g.state = 'input'; g.idx = 0; g.st = 0; I.taps.length = 0; }
      } else if (g.state === 'input') {
        const d = dirPressed();
        if (d >= 0) {
          g.jd = d; g.jt = 0; g.st = 0;
          if (d === g.seq[g.idx]) {
            this.beat(g, d, 0.36); g.idx++;
            if (g.idx === g.len) { g.best = g.len; this.grade(g); g.len++; sfx('coin'); pop(V.cx, V.cy - 40, g.best >= D_END ? 'MAESTRO!' : J.pick(['GREAT!', 'NICE!', 'GROOVY!']), '#ffe27a'); burst(V.cx, V.cy, 14, GOLD, 2.4, 26); if (g.best >= D_END) { g.over = true; g.msg = 'PERFECT!'; } else { g.state = 'gap'; g.st = 0; } }
          } else this.wrong(g, d);
        } else if (g.st > 240) this.wrong(g, -1);
      } else if (g.state === 'gap') { if (g.st > 36) { g.state = 'show'; g.st = 0; } }
    },
    wrong(g, d) { if (d >= 0) g.hit[d] = 12; tone(110, 0.4, 'sawtooth', 0.2, 70); sfx('bump'); shake(4); g.strikes++; if (g.strikes >= 2) { this.grade(g); g.over = true; g.msg = 'OFF BEAT!'; } else { pop(V.cx, V.cy - 40, 'OOPS! ONE MORE TRY', '#ff8a6a'); g.state = 'gap'; g.st = -20; } },
    draw(ctx, g) {
      backdrop(ctx, 'cave', 'cave');
      const t = S.t, c0 = cross(0), jy = V.cy + 8 + 8, listen = g.state !== 'input';
      // glow pads under the drums
      const drum = (i) => {
        const c = cross(i), on = g.hit[i] > 0;
        if (on) { ctx.fillStyle = DRUMC[i]; ctx.globalAlpha = 0.35 * (g.hit[i] / 12); J.pxDisc(ctx, c[0], c[1] - 8, 20); ctx.globalAlpha = 1; }
        shadow(ctx, c[0], c[1], 22);
        A.draw(ctx, on && g.hit[i] > 6 ? 'mg_drum_hit' : 'mg_drum', c[0], c[1], { variant: DRUMV[i] });
        text(ctx, arrowGlyph[i], c[0] - 2, c[1] + 4, { color: on ? '#ffffff' : DRUMC[i] });
        if (on) A.draw(ctx, 'mg_note', c[0] + 12, c[1] - 18 - (12 - g.hit[i]), {});
      };
      drum(0); drum(3); drum(1);
      shadow(ctx, c0[0], jy, 14);
      const act = g.jt < 9, over = S.phase === 'finish' || S.phase === 'result';
      jam(ctx, over ? (g.lives ? 'win' : 'sad') : act ? (g.jd === 0 ? 'lookup' : g.jd === 2 ? 'crouch' : 'throw') : listen ? (Math.floor(t / 20) % 2 ? 'idle' : 'idle2') : 'hold', c0[0], jy, act && g.jd === 3);
      drum(2);
      // the frog bandleader conducts from the side while the pattern plays
      const fx = V.cx - Math.min(62, V.cx - 40) - 4, fy = cross(0)[1] + 2;
      if (fx > 12) { const hop = listen && g.hit.some((h) => h > 6) ? 3 : 0; shadow(ctx, fx, fy, 14); A.draw(ctx, hop ? 'mg_frog_up' : 'mg_frog', fx, fy - hop, {}); }
      // progress beads
      const n = g.len, bx = V.cx - (n * 7) / 2;
      for (let i = 0; i < n; i++) { ctx.fillStyle = OUT; ctx.fillRect(bx + i * 7, 31, 6, 6); ctx.fillStyle = g.state === 'input' && i < g.idx ? '#9be466' : '#5a4a6e'; ctx.fillRect(bx + i * 7 + 1, 32, 4, 4); }
    },
  };

  // ---------------------------------------------------------------- 7
  const CUPR = [[5, 18], [7, 13], [10, 9]];
  GAMES[7] = {
    name: 'SHELL SHUFFLE', how: () => ['WATCH THE GEM! THEN ' + PAD() + ' LEFT/RIGHT', 'AND ' + BTN() + ' TO PICK A CUP.'],
    init(g) { g.round = 0; g.lives = 0; g.coins = 0; g.cups = [0, 1, 2].map((i) => ({ slot: i, x: i, z: 0, lift: 0 })); g.gem = 1; g.cur = 1; this.begin(g); },
    begin(g) { g.gem = (Math.random() * 3) | 0; g.state = 'show'; g.st = 0; g.n = 0; g.sw = null; g.pick = -1; for (const c of g.cups) { c.x = c.slot; c.lift = 0; c.z = 0; } },
    status: (g) => 'ROUND ' + Math.min(3, g.round + 1) + '/3',
    sx: (x) => V.cx + (x - 1) * Math.min(56, (V.vw - 60) / 3),
    update(g) {
      g.st++;
      const R = CUPR[g.round], gemCup = g.cups[g.gem];
      if (g.state === 'show') {
        gemCup.lift = g.st < 14 ? ease.outQuad(g.st / 14) : g.st < 50 ? 1 : Math.max(0, 1 - (g.st - 50) / 10);
        if (g.st === 1) sfx('select'); if (g.st === 60) sfx('land');
        if (g.st > 70) { g.state = 'mix'; g.st = 0; }
      } else if (g.state === 'mix') {
        if (!g.sw) { let a = (Math.random() * 3) | 0, b = (a + 1 + ((Math.random() * 2) | 0)) % 3; if (g.last && g.last[0] === a && g.last[1] === b) b = 3 - a - b; g.last = [a, b]; const ca = g.cups.find((c) => c.slot === a), cb = g.cups.find((c) => c.slot === b); g.sw = { ca, cb, a, b, t: 0 }; sfx('flap'); }
        const s = g.sw; s.t++;
        const u = Math.min(1, s.t / R[1]), e = ease.inOutSine(u), arc = Math.sin(u * Math.PI);
        s.ca.x = lerp(s.a, s.b, e); s.cb.x = lerp(s.b, s.a, e); s.ca.z = arc; s.cb.z = -arc;
        if (u >= 1) { s.ca.slot = s.b; s.cb.slot = s.a; s.ca.z = s.cb.z = 0; g.sw = null; g.n++; if (g.n >= R[0]) { g.state = 'pick'; g.st = 0; g.cur = 1; I.taps.length = 0; } }
      } else if (g.state === 'pick') {
        const p = J.input.pressed; let pick = -1;
        if (p.left && g.cur > 0) { g.cur--; sfx('move'); } if (p.right && g.cur < 2) { g.cur++; sfx('move'); }
        if ((p.jump || p.action) && g.st > 6) pick = g.cur;
        for (const t of I.taps) for (let i = 0; i < 3; i++) if (Math.abs(t.x - this.sx(i)) < 24 && Math.abs(t.y - (V.gy - 30)) < 40) { g.cur = i; pick = i; }
        if (pick >= 0) { g.pick = pick; g.state = 'reveal'; g.st = 0; sfx('select'); }
      } else if (g.state === 'reveal') {
        const chosen = g.cups.find((c) => c.slot === g.pick), right = chosen === gemCup;
        chosen.lift = Math.min(1, g.st / 12);
        if (!right && g.st > 30) gemCup.lift = Math.min(1, (g.st - 30) / 12);
        if (g.st === 13) { const x = this.sx(chosen.x); if (right) { g.lives++; g.coins += 5; sfx('gem'); sfx('oneup'); burst(x, V.gy - 20, 24, ['#e6fbff', '#8ee0ff', '#3a8ee8', '#ffffff'], 2.6, 32); pop(x, V.gy - 54, 'FOUND IT!', '#8ee0ff'); shake(3); } else { sfx('bump'); tone(110, 0.3, 'sawtooth', 0.16, 70); pop(x, V.gy - 54, 'EMPTY...', '#c8c0e0'); } }
        if (g.st > (right ? 80 : 96)) { g.round++; if (g.round >= 3) { g.over = true; g.msg = g.lives === 3 ? 'PERFECT!' : 'FINISH!'; } else this.begin(g); }
      }
    },
    draw(ctx, g) {
      backdrop(ctx, 'beach', 'sand');
      const gy = V.gy, t = S.t, ty = gy - 14;
      // a striped market table
      const tw = Math.min(200, V.vw - 30), x0 = V.cx - tw / 2;
      ctx.fillStyle = OUT; ctx.fillRect(x0 - 1, ty - 1, tw + 2, 16); ctx.fillStyle = '#fff6d8'; ctx.fillRect(x0, ty, tw, 5);
      for (let x = 0; x < tw; x += 12) { ctx.fillStyle = (x / 12) % 2 ? '#3a8ee8' : '#fff6d8'; ctx.fillRect(x0 + x, ty + 5, Math.min(12, tw - x), 9); }
      ctx.fillStyle = 'rgba(42,22,49,0.2)'; ctx.fillRect(x0, ty + 11, tw, 3);
      ctx.fillStyle = OUT; ctx.fillRect(x0 + 6, ty + 15, 5, gy - ty - 15); ctx.fillRect(x0 + tw - 11, ty + 15, 5, gy - ty - 15);
      const gemCup = g.cups[g.gem];
      const order = g.cups.slice().sort((a, b) => a.z - b.z);
      for (const c of order) {
        const x = Math.round(this.sx(c.x)), y = ty + 2 + Math.round(c.z * 5);
        if (c === gemCup && c.lift > 0) { A.draw(ctx, 'gem' + (t % 20 < 10 ? 0 : 1), x, ty + 1, {}); if (t % 10 < 5) A.draw(ctx, 'mg_spark2', x + 7, ty - 12, {}); }
        shadow(ctx, x, ty + 2, 20);
        A.draw(ctx, 'mg_cup', x, y - Math.round(c.lift * 18), {});
      }
      if (g.state === 'pick') { const x = this.sx(g.cur); text(ctx, '_', x - 2, ty - 30 + Math.round(Math.sin(t * 0.25) * 2), { color: '#ffe27a' }); text(ctx, 'WHICH CUP?', V.cx, ty - 46, { align: 'center', color: '#fff6d8' }); }
      if (g.state === 'mix') text(ctx, 'WATCH...', V.cx, ty - 46, { align: 'center', color: '#fff6d8' });
      // the frog dealer behind the table, Jamie at the side
      const jx = x0 - 16; if (jx > 12) { shadow(ctx, jx, gy, 14); jam(ctx, g.state === 'reveal' && g.st > 13 ? (g.cups.find((c) => c.slot === g.pick) === gemCup ? 'win' : 'sad') : g.state === 'pick' ? 'lookup' : 'idle', jx, gy, false); }
    },
  };

  // ---------------------------------------------------------------- 8
  GAMES[8] = {
    name: 'JUMP ROPE', how: () => [VERB() + ' ' + BTN() + ' TO HOP THE ROPE.', 'WATCH THE TEMPO: REACH 20!'],
    init(g) { g.th = Math.PI * 0.5; g.per = 74; g.tgt = 74; g.count = 0; g.hearts = 3; g.y = 0; g.vy = 0; g.since = 0; g.change = 3; g.state = 'spin'; g.st = 0; g.lives = 0; g.coins = 0; g.land = 0; g.safe = true; },
    status: (g) => '@'.repeat(g.hearts) + ' ' + g.count + '/20',
    update(g) {
      g.st++; if (g.land > 0) g.land--;
      if (I.btn && g.y === 0 && g.state === 'spin') { g.vy = 3.7; sfx('jump'); }
      if (g.y > 0 || g.vy > 0) { g.y += g.vy; g.vy -= 0.3; if (g.y <= 0) { g.y = 0; g.vy = 0; g.land = 5; } }
      if (g.state === 'trip') { if (g.st > 54) { if (g.hearts <= 0) { g.over = true; g.msg = 'TANGLED!'; g.coins = g.count; } else { g.state = 'spin'; g.th = Math.PI * 0.4; g.per = g.tgt = Math.max(g.per, 62); g.since = 0; g.safe = true; } } return; }
      g.per = J.approach(g.per, g.tgt, 0.3);
      const prev = g.th; g.th += TAU / g.per;
      if (prev < Math.PI && g.th >= Math.PI) sfx('flap');
      // the rope sweeps the ground around th = 0 (mod TAU): be in the air for the whole pass
      const near = g.th > TAU - 0.2 || g.th < 0.2 || g.th >= TAU;
      if (near && g.y < 3) g.safe = false;
      if (g.th >= TAU) g.th -= TAU;
      if (prev < 0.2 && g.th >= 0.2 && g.th < 1) {
        if (g.safe) {
          g.count++; g.since++; tone(NOTE('C5') * Math.pow(2, g.count / 12), 0.12, 'triangle', 0.2); pop(V.cx, V.gy - 50, g.count, g.count >= 14 ? '#ffe27a' : '#fff6d8', g.count % 5 === 0 ? 2 : 1);
          if (g.count % 5 === 0) { sfx('coin'); burst(V.cx, V.gy - 40, 10, GOLD, 2, 22); }
          if (g.since >= g.change) { const pool = g.count < 5 ? [74, 62] : g.count < 10 ? [62, 52, 80] : g.count < 15 ? [52, 45, 72] : [45, 39, 66]; let n; do n = J.pick(pool); while (n === g.tgt); g.tgt = n; g.since = 0; g.change = 2 + ((Math.random() * 2) | 0); }
          if (g.count >= 20) { g.over = true; g.msg = 'TWENTY!'; g.coins = 25; sfx('powerup'); burst(V.cx, V.gy - 30, 30, GOLD, 3, 40); }
        } else { g.hearts--; g.state = 'trip'; g.st = 0; sfx('hurt'); shake(5); pop(V.cx, V.gy - 50, 'TRIPPED!', '#ff6a5a'); }
        g.safe = true;
      }
      g.lives = g.count >= 20 ? 3 : g.count >= 14 ? 2 : g.count >= 8 ? 1 : 0;
      if (g.over && !g.coins) g.coins = g.count;
    },
    draw(ctx, g) {
      backdrop(ctx, 'snow', 'snow');
      const gy = V.gy, t = S.t, half = Math.min(52, V.cx - 30), hy = gy - 15;
      const c = Math.cos(g.th), s = Math.sin(g.th), trip = g.state === 'trip';
      const rope = (front) => {
        if (!trip && (s >= 0) !== front) return; if (trip && !front) return;
        for (let i = 0; i <= 26; i++) {
          const u = i / 26, x = V.cx - half + 6 + u * (half * 2 - 12), bow = Math.sin(u * Math.PI);
          const y = trip ? hy + bow * 15 + Math.sin(u * 9 + t * 0.3) * (g.st < 20 ? 2 : 0) : hy + bow * (c > 0 ? c * 15 : c * 44);
          ctx.fillStyle = OUT; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 4, 4);
        }
        for (let i = 0; i <= 26; i++) {
          const u = i / 26, x = V.cx - half + 6 + u * (half * 2 - 12), bow = Math.sin(u * Math.PI);
          const y = trip ? hy + bow * 15 + Math.sin(u * 9 + t * 0.3) * (g.st < 20 ? 2 : 0) : hy + bow * (c > 0 ? c * 15 : c * 44);
          ctx.fillStyle = i % 4 < 2 ? '#fff6d8' : '#ff8a6a'; ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
        }
      };
      rope(false);
      // turners: a Grumble and a frog bob with the swing
      const bob = Math.round(-c * 1.5);
      shadow(ctx, V.cx - half, gy, 16); shadow(ctx, V.cx + half, gy, 16);
      A.draw(ctx, trip ? 'mg_grum_up' : s > 0 ? 'mg_grum' : 'mg_grum_up', V.cx - half, gy + bob, { sy: 1 + c * 0.06 });
      A.draw(ctx, trip ? 'mg_frog_sad' : s > 0 ? 'mg_frog' : 'mg_frog_up', V.cx + half, gy + bob, { sy: 1 + c * 0.06 });
      // tempo lamp: the faster the rope, the hotter
      const hot = clamp((80 - g.per) / 42, 0, 1); text(ctx, hot > 0.7 ? 'FAST!' : hot < 0.25 ? 'SLOW' : '', V.cx, 30, { align: 'center', color: hot > 0.7 ? '#ff8a6a' : '#8ee0ff' });
      shadow(ctx, V.cx, gy, g.y > 0 ? 8 : 14);
      const over = S.phase === 'finish' || S.phase === 'result';
      jam(ctx, trip ? 'hurt' : g.y > 0 ? (g.vy > 0 ? 'jump' : 'fall') : over && g.lives ? 'win' : 'idle', V.cx, gy - g.y, false, { scarf: g.y > 0 ? 'blow' : true, sy: g.land > 0 ? 0.8 : 1 });
      rope(true);
    },
  };

  // ---------------------------------------------------------------- 9
  const FISH = {
    blue: { spr: 'mg_fish', v: '', pts: 1, band: [0.22, 0.42], sp: [1.0, 1.5] }, orange: { spr: 'mg_fish', v: 'mg_f_orange', pts: 2, band: [0.48, 0.68], sp: [1.3, 1.9] },
    gold: { spr: 'mg_fish', v: 'mg_f_gold', pts: 4, band: [0.76, 0.96], sp: [1.8, 2.4] }, chest: { spr: 'mg_chest', v: '', pts: 6, band: [0.94, 1], sp: [0.5, 0.7] },
    boot: { spr: 'mg_boot', v: '', pts: 0, band: [0.2, 0.9], sp: [0.7, 1.1] }, jelly: { spr: 'e_jelly1', v: '', pts: 0, band: [0.4, 0.9], sp: [0.5, 0.8] },
  };
  GAMES[9] = {
    name: 'SKY FISHING', how: () => [HOLD() + ' TO LOWER THE HOOK, LET GO TO', 'REEL IN. DEEPER FISH PAY MORE!'],
    init(g) { g.d = 0; g.fish = []; g.carry = null; g.score = 0; g.time = g.timeMax = 30 * 60; g.stun = 0; g.spawn = 0; g.lives = 0; g.coins = 0; g.down = false; g.cast = 0; for (let i = 0; i < 6; i++) this.spawn(g, rnd(20, V.vw - 20)); },
    status: (g) => 'CATCH ' + g.score,
    geo() { const top = 56, maxD = V.vh - 22 - top; return { hx: V.cx + 20, top, maxD }; },
    spawn(g, x) {
      const r = Math.random(), k = r < 0.3 ? 'blue' : r < 0.52 ? 'orange' : r < 0.68 ? 'gold' : r < 0.74 ? 'chest' : r < 0.86 ? 'boot' : 'jelly', T = FISH[k];
      if (k === 'chest' && g.fish.some((f) => f.k === 'chest')) return;
      const dir = Math.random() < 0.5 ? 1 : -1;
      g.fish.push({ k, dir, x: x === undefined ? (dir > 0 ? -16 : V.vw + 16) : x, f: rnd(T.band[0], T.band[1]), sp: rnd(T.sp[0], T.sp[1]), t: (Math.random() * 60) | 0 });
    },
    update(g) {
      const G = this.geo();
      g.time--; if (g.stun > 0) g.stun--; if (g.cast > 0) g.cast--;
      for (const t of I.taps) { void t; g.down = !g.down; } // tap fallback: toggle the line
      const lower = (I.hold || g.down) && g.stun === 0 && !g.carry;
      if (I.hold) g.down = false;
      if (lower) g.d = Math.min(G.maxD, g.d + 1.7); else { g.d = Math.max(0, g.d - (g.carry ? 1.9 : 2.6)); if (g.d === 0) g.down = false; }
      if (g.carry && g.down) g.down = false;
      if (--g.spawn <= 0) { this.spawn(g); g.spawn = rnd(30, 48); }
      const hy = G.top + g.d;
      for (let i = g.fish.length - 1; i >= 0; i--) {
        const f = g.fish[i], T = FISH[f.k]; f.t++; f.x += f.dir * f.sp;
        f.y = G.top + f.f * G.maxD + (f.k === 'jelly' ? Math.sin(f.t * 0.05) * 12 : Math.sin(f.t * 0.08) * 2);
        if (f.x < -30 || f.x > V.vw + 30) { g.fish.splice(i, 1); continue; }
        if (g.stun > 0 || Math.abs(f.x - G.hx) > 9 || Math.abs(f.y - hy - 3) > 7) continue;
        if (f.k === 'jelly') {
          g.stun = 50; sfx('hurt'); shake(4); burst(G.hx, hy, 10, ['#fff0a0', '#ffffff', '#ff9ad8'], 2.4, 16, 0);
          if (g.carry) { pop(G.hx, hy - 10, 'ZAP! IT GOT AWAY', '#ff9ad8'); g.fish.push({ k: g.carry.k, dir: f.dir, x: G.hx, f: g.d / G.maxD, sp: 3, t: 0 }); g.carry = null; } else pop(G.hx, hy - 10, 'ZAP!', '#ff9ad8');
        } else if (!g.carry && g.d > 6) { g.carry = { k: f.k }; g.fish.splice(i, 1); sfx(T.pts ? 'select' : 'bump'); burst(G.hx, hy + 4, 5, WHITE, 1.4, 12); }
      }
      if (g.carry && g.d <= 0) {
        const T = FISH[g.carry.k];
        if (T.pts) { g.score += T.pts; sfx(T.pts >= 4 ? 'gem' : 'coin'); pop(G.hx, G.top - 6, '+' + T.pts, T.pts >= 4 ? '#ffe27a' : '#fff6d8', T.pts >= 4 ? 2 : 1); burst(G.hx, G.top, 6 + T.pts * 3, GOLD, 2, 22); g.cast = 16; } else { sfx('bump'); pop(G.hx, G.top - 6, 'AN OLD BOOT...', '#c8c0e0'); }
        g.carry = null;
      }
      g.lives = g.score >= 24 ? 3 : g.score >= 16 ? 2 : g.score >= 8 ? 1 : 0;
      if (g.time <= 0) { g.over = true; g.coins = g.score; g.msg = 'TIME UP!'; }
    },
    critter(ctx, k, x, y, dir, t) {
      const T = FISH[k];
      if (k === 'jelly') A.draw(ctx, t % 40 < 20 ? 'e_jelly1' : 'e_jelly2', x, y + 9, {});
      else if (T.spr === 'mg_fish') A.draw(ctx, t % 16 < 8 ? 'mg_fish' : 'mg_fish2', x, y + 5, { flip: dir < 0, variant: T.v });
      else A.draw(ctx, T.spr, x, y + 5, { flip: dir < 0 });
    },
    draw(ctx, g) {
      J.bg.draw(ctx, 'sky', S.t * 0.25, 0, 0, S.t / 60);
      const G = this.geo(), t = S.t, hy = Math.round(G.top + g.d), cy = G.top - 22;
      // depth bands: deeper sky, richer catch
      for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(40,30,110,${0.07 + i * 0.07})`; const y = Math.round(G.top + G.maxD * (0.45 + i * 0.25)); ctx.fillRect(0, y, V.vw, V.vh - y); }
      for (let i = 0; i < 5; i++) { const x = ((i * 97 - t * (0.2 + i * 0.05)) % (V.vw + 60) + V.vw + 60) % (V.vw + 60) - 30; A.draw(ctx, 'mg_cloud', Math.round(x), G.top + 24 + i * Math.round(G.maxD / 5.5), { alpha: 0.35 }); }
      bunting(ctx);
      for (const f of g.fish) { this.critter(ctx, f.k, Math.round(f.x), Math.round(f.y), f.dir, f.t); if ((f.k === 'gold' || f.k === 'chest') && f.t % 14 < 4) A.draw(ctx, 'mg_spark2', Math.round(f.x) + 5, Math.round(f.y) - 6, {}); if (f.k === 'chest') A.draw(ctx, 'mg_balloon', Math.round(f.x), Math.round(f.y) - 12, { variant: 'mg_b_gold' }); }
      // Jamie on his cloud with the rod
      const bob = Math.round(Math.sin(t * 0.04) * 1.5), jx = V.cx - 2, jy = cy + 4 + bob;
      jam(ctx, g.stun > 0 ? 'hurt' : g.cast > 0 ? 'win' : 'hold', jx, jy, false);
      A.draw(ctx, 'mg_cloud', V.cx - 2, cy + bob, {});
      const tipx = G.hx, tipy = cy - 22 + bob;
      ctx.fillStyle = OUT; for (let k = 0; k <= 14; k++) { const u = k / 14; ctx.fillRect(Math.round(lerp(jx + 5, tipx, u)) - 1, Math.round(lerp(jy - 14, tipy, u * u * 0.4 + u * 0.6)) - 1, 3, 3); }
      ctx.fillStyle = '#c8955a'; for (let k = 0; k <= 14; k++) { const u = k / 14; ctx.fillRect(Math.round(lerp(jx + 5, tipx, u)), Math.round(lerp(jy - 14, tipy, u * u * 0.4 + u * 0.6)), 1, 1); }
      ctx.fillStyle = g.stun > 0 && t % 4 < 2 ? '#fff0a0' : '#fff6d8'; ctx.fillRect(tipx, tipy, 1, Math.max(1, hy - tipy));
      ctx.fillStyle = 'rgba(42,22,49,0.5)'; ctx.fillRect(tipx + 1, tipy, 1, Math.max(1, hy - tipy));
      A.draw(ctx, 'mg_hook', tipx, hy, {});
      if (g.carry) this.critter(ctx, g.carry.k, tipx + 1, hy + 7 + (t % 8 < 4 ? 0 : 1), t % 16 < 8 ? 1 : -1, t * 3);
      // value legend down the right edge
      if (V.vw > 330) { const lx = V.vw - 14; [['blue', 1], ['orange', 2], ['gold', 4]].forEach(([k, n]) => { const y = Math.round(G.top + (FISH[k].band[0] + FISH[k].band[1]) / 2 * G.maxD); text(ctx, '+' + n, lx, y - 3, { align: 'right', color: 'rgba(255,246,216,0.75)', outline: null }); }); }
    },
  };

  // =====================================================================
  //                              THE SCENE
  // =====================================================================
  function nextFromBag() {
    const sv = J.save; let bag = Array.isArray(sv.mgBag) ? sv.mgBag.filter((n) => Number.isInteger(n) && n >= 0 && n < GAMES.length) : [];
    if (!bag.length) { bag = shuffle(GAMES.map((_, i) => i)); if (bag.length > 1 && bag[bag.length - 1] === sv.mgLast) bag.unshift(bag.pop()); }
    const id = bag.pop(); sv.mgBag = bag; sv.mgLast = id; J.writeSave();
    return id;
  }
  function setPhase(p) { S.phase = p; S.pt = 0; }
  function readInput() {
    const inp = J.input, p = inp.pressed, taps = inp.consumeTaps();
    const any = p.jump || p.action || p.left || p.right || p.up || p.down;
    I.taps = any ? [] : taps; // a tap that also pressed an on-screen control is not a free tap
    I.btn = !!(p.jump || p.action); I.hold = !!(inp.held.jump || inp.held.action);
    I.go = I.btn || I.taps.length > 0;
  }
  // games where a free tap anywhere is the button
  const TAP_IS_BTN = { 0: 1, 3: 1, 8: 1 };

  const mg = {
    touch: true, GAMES,
    enter(arg) {
      arg = arg || {};
      let id = arg.id; if (!(Number.isInteger(id) && id >= 0 && id < GAMES.length)) id = nextFromBag();
      layout();
      S = this.state = { id, def: GAMES[id], next: arg.next || 'map', phase: 'title', pt: 0, t: 0, shake: 0, g: {}, lives: 0, coins: 0, shown: 0, coinShown: 0 };
      P.length = 0; POPS.length = 0;
      S.def.init(S.g);
      J.audio.playSong(songName());
      J.input.clear();
    },
    update() {
      if (!S) return;
      layout(); readInput(); S.t++; S.pt++;
      const g = S.g, def = S.def;
      if (S.phase === 'title') {
        if ((S.pt > 25 && I.go) || S.pt > 210) { setPhase('count'); sfx('select'); }
      } else if (S.phase === 'count') {
        if (S.pt % 30 === 1 && S.pt < 91) { tone(660, 0.12, 'square', 0.12); }
        if (S.pt === 91) { tone(1320, 0.3, 'square', 0.14); }
        if (S.pt >= 100) setPhase('play');
      } else if (S.phase === 'play') {
        if (TAP_IS_BTN[S.id] && I.taps.length) I.btn = true;
        def.update(g);
        if (g.time !== undefined && g.time > 0 && g.time <= 180 && g.time % 60 === 0) tone(880, 0.08, 'square', 0.1);
        if (g.over) { S.lives = clamp(g.lives | 0, 0, 3); S.coins = Math.max(0, g.coins | 0); setPhase('finish'); sfx(S.lives ? 'checkpoint' : 'door'); }
      } else if (S.phase === 'finish') {
        if (S.pt > 70) {
          setPhase('result');
          const ss = J.session; ss.lives += S.lives; ss.coins += S.coins;
          while (ss.coins >= 100) { ss.coins -= 100; ss.lives++; S.extra = (S.extra || 0) + 1; }
        }
      } else if (S.phase === 'result') {
        const due = Math.floor((S.pt - 26) / 26) + 1;
        if (S.shown < S.lives && due > S.shown) { S.shown++; sfx('oneup', { force: true }); shake(3); const r = this.card(); burst(r.x + r.w / 2 - (S.lives - 1) * 17 + (S.shown - 1) * 34, r.y + 46, 18, GOLD, 2.6, 30); }
        if (S.pt > 20 && S.coinShown < S.coins && S.pt % 2 === 0) { S.coinShown++; if (S.coinShown % 3 === 0) sfx('score'); }
        const ready = S.shown >= S.lives && S.pt > 50;
        if (I.go && S.pt > 20) { if (!ready || S.coinShown < S.coins) { S.coinShown = S.coins; } if (ready && !S.leaving) { S.leaving = true; sfx('select'); J.game.go(S.next); } }
      }
      fxUpdate();
    },
    card() { const w = Math.min(210, V.vw - 24), h = 112; return { x: Math.round(V.cx - w / 2), y: Math.round(Math.max(8, V.vh / 2 - h / 2 - 6)), w, h }; },
    draw(ctx) {
      if (!S) return;
      layout();
      const g = S.g, def = S.def, vw = V.vw, vh = V.vh, t = S.t;
      const sx = S.shake ? Math.round((Math.random() - 0.5) * S.shake) : 0, sy = S.shake ? Math.round((Math.random() - 0.5) * S.shake) : 0;
      ctx.save(); ctx.translate(sx, sy);
      def.draw(ctx, g);
      fxDraw(ctx);
      ctx.restore();
      if (S.phase === 'play' || S.phase === 'finish' || S.phase === 'count') this.hud(ctx);
      if (S.phase === 'title') {
        ctx.fillStyle = 'rgba(16,8,28,0.62)'; ctx.fillRect(0, 0, vw, vh);
        const k = ease.outBack(Math.min(1, S.pt / 14)), lines = def.how();
        const w = Math.min(vw - 16, Math.max(F.width(def.name, 2) + 40, ...lines.map((l) => F.width(l) + 24))), h = 84;
        const x = Math.round(V.cx - w / 2), y = Math.round(vh / 2 - h / 2 - 8 + (1 - k) * -40);
        panel(ctx, x, y, w, h, 'rgba(40,20,64,0.96)', '#ffe27a');
        // ribbon
        const rw = F.width('BONUS GAME') + 18; ctx.fillStyle = OUT; ctx.fillRect(V.cx - rw / 2 - 1, y - 8, rw + 2, 15); ctx.fillStyle = '#e8343c'; ctx.fillRect(V.cx - rw / 2, y - 7, rw, 13); ctx.fillStyle = '#ff8a6a'; ctx.fillRect(V.cx - rw / 2, y - 7, rw, 1); ctx.fillStyle = '#8e1230'; ctx.fillRect(V.cx - rw / 2, y + 4, rw, 2);
        text(ctx, 'BONUS GAME', V.cx, y - 4, { align: 'center', color: '#fff6d8' });
        const sc = F.width(def.name, 2) + 16 <= w ? 2 : 1;
        gtext(ctx, def.name, V.cx, y + 16, sc);
        lines.forEach((l, i) => text(ctx, l, V.cx, y + 40 + i * 11, { align: 'center', color: '#fff6d8' }));
        for (let i = 0; i < 3; i++) A.draw(ctx, 'mg_star', V.cx - 12 + i * 12, y + 70 + (Math.floor(t / 8) % 3 === i ? -1 : 0), {});
        if (S.pt > 25 && Math.floor(t / 24) % 2 === 0) text(ctx, ui.prompt('START'), V.cx, Math.min(vh - 10, y + h + 8), { align: 'center', color: '#ffe27a' });
      } else if (S.phase === 'count') {
        const n = Math.floor((S.pt - 1) / 30), u = ((S.pt - 1) % 30) / 30, s = n < 3 ? String(3 - n) : 'GO!';
        const scale = n < 3 ? (u < 0.15 ? 5 : 4) : 4;
        gtext(ctx, s, V.cx, Math.round(vh * 0.38) - scale * 3, scale, n < 3 ? ['#ffffff', '#ffe27a', '#ff9a2a'] : ['#ffffff', '#b8f06a', '#4cb43a']);
      } else if (S.phase === 'finish') {
        const k = ease.outBack(Math.min(1, S.pt / 12)), msg = g.msg || 'FINISH!';
        const sc = F.width(msg, 3) < vw - 20 ? 3 : 2;
        gtext(ctx, msg, V.cx, Math.round(vh * 0.36 - (1 - k) * 30), sc);
      } else if (S.phase === 'result') this.result(ctx);
    },
    hud(ctx) {
      const g = S.g, def = S.def, st = def.status ? def.status(g) : '', w = 150, x = V.cx - w / 2, y = 3 + (J.view.safeT || 0);
      panel(ctx, x, y, w, 17, 'rgba(28,16,44,0.82)', '#8a7aa8');
      // hearts in the status string are drawn red
      let tx = x + 6;
      for (const ch of st) { text(ctx, ch, tx, y + 5, { color: ch === '@' ? '#ff4a5a' : '#fff6d8' }); tx += F.ADV; }
      const stars = clamp(g.lives | 0, 0, 3);
      for (let i = 0; i < 3; i++) A.draw(ctx, 'mg_star', x + w - 34 + i * 11, y + 9, { variant: i < stars ? '' : 'mg_off' });
      if (g.timeMax) {
        const f = clamp(g.time / g.timeMax, 0, 1), bw = w - 8;
        ctx.fillStyle = OUT; ctx.fillRect(x + 3, y + 19, bw + 2, 5);
        ctx.fillStyle = f > 0.25 ? '#9be466' : (S.t % 10 < 5 ? '#ff6a5a' : '#ffb0a0'); ctx.fillRect(x + 4, y + 20, Math.round(bw * f), 3);
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x + 4, y + 20, Math.round(bw * f), 1);
      }
    },
    result(ctx) {
      const vw = V.vw, vh = V.vh, t = S.t, k = ease.outBack(Math.min(1, S.pt / 14));
      ctx.fillStyle = `rgba(16,8,28,${0.6 * Math.min(1, S.pt / 10)})`; ctx.fillRect(0, 0, vw, vh);
      const r = this.card(), x = r.x, y = Math.round(r.y - (1 - k) * 50), w = r.w, h = r.h;
      panel(ctx, x, y, w, h, 'rgba(40,20,64,0.97)', '#ffe27a');
      const head = S.lives === 3 ? 'PERFECT!' : S.lives === 2 ? 'GREAT!' : S.lives === 1 ? 'NICE!' : 'SO CLOSE!';
      gtext(ctx, head, V.cx, y + 9, 2, S.lives ? ['#ffffff', '#ffe27a', '#ff9a2a'] : ['#ffffff', '#c8c0e0', '#8a7aa8']);
      // three token slots: won lives pop in one at a time
      for (let i = 0; i < 3; i++) {
        const cx = V.cx - 34 + i * 34, cy = y + 50, won = i < S.shown;
        ctx.fillStyle = OUT; J.pxDisc(ctx, cx, cy, 13); ctx.fillStyle = won ? '#ffc93a' : '#3a2a4e'; J.pxDisc(ctx, cx, cy, 12); ctx.fillStyle = won ? '#fff0a0' : '#4a3a62'; J.pxDisc(ctx, cx, cy - 1, 10);
        if (won) { A.draw(ctx, 'j_head', cx - 8, cy - 9, {}); const pt = S.pt - 26 - i * 26; text(ctx, '+1UP', cx, cy + 15 - (pt < 8 ? 8 - pt : 0), { align: 'center', color: '#9be466' }); } else if (i < S.lives) text(ctx, '?', cx - 2, cy - 3, { color: '#8a7aa8' }); else text(ctx, '-', cx - 2, cy - 3, { color: '#6a5a80' });
      }
      A.draw(ctx, coinFrame(t), V.cx - 30, y + 91, {});
      text(ctx, 'x ' + S.coinShown + ' BONUS COINS', V.cx - 20, y + 81, { color: '#ffe27a' });
      if (S.extra && S.coinShown >= S.coins) text(ctx, '100 COINS: +1UP!', V.cx, y + 94, { align: 'center', color: '#9be466' });
      else text(ctx, 'LIVES x ' + J.session.lives, V.cx, y + 96, { align: 'center', color: '#c8c0e0' });
      // Jamie reacts beside the card
      const jx = x - 14, jy = Math.min(V.gy, y + h);
      if (jx > 12) jam(ctx, S.lives ? 'win' : 'sad', jx, jy - (S.lives ? Math.abs(Math.round(Math.sin(t * 0.25) * 5)) : 0), false);
      if (S.shown >= S.lives && S.pt > 50 && Math.floor(t / 24) % 2 === 0) text(ctx, ui.prompt('CONTINUE'), V.cx, Math.min(vh - 9, y + h + 7), { align: 'center', color: '#fff6d8' });
    },
  };
  ui.minigame = mg;
})();
