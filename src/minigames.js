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

  // ---------- music: a bouncy fairground loop (used unless the songbook has its own 'minigame' / 'bonus') ----------
  (() => {
    const SG = J.audio.SONGS; if (!SG || SG.minigame || SG.bonus || SG.mgfair) return;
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
  const songName = () => { const SG = J.audio.SONGS || {}; return SG.minigame ? 'minigame' : SG.bonus ? 'bonus' : SG.mgfair ? 'mgfair' : 'map'; };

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
  // striped canopy with a scalloped edge (booths)
  function awning(ctx, x, y, w, c1, c2, t) {
    const sw = 12, n = Math.ceil(w / sw);
    ctx.fillStyle = OUT; ctx.fillRect(x - 1, y - 1, w + 2, 11);
    for (let i = 0; i < n; i++) {
      const sx = x + i * sw, ww = Math.min(sw, x + w - sx), col = i % 2 ? c2 : c1;
      ctx.fillStyle = col; ctx.fillRect(sx, y, ww, 9);
      ctx.fillStyle = OUT; J.pxDisc(ctx, sx + ww / 2, y + 8, ww / 2 + 0.5); ctx.fillStyle = col; J.pxDisc(ctx, sx + ww / 2, y + 8, ww / 2 - 0.6);
      ctx.fillRect(sx, y, ww, 9); ctx.fillStyle = 'rgba(42,22,49,0.22)'; ctx.fillRect(sx, y + 6, ww, 3);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x, y, w, 1);
    ctx.fillStyle = OUT; ctx.fillRect(x - 2, y - 4, w + 4, 5); ctx.fillStyle = '#ffc93a'; ctx.fillRect(x - 1, y - 3, w + 2, 3); ctx.fillStyle = '#fff0a0'; ctx.fillRect(x - 1, y - 3, w + 2, 1);
  }
  // speech bubble whose tail points down at (x, y)
  function bubble(ctx, x, y, lines, col = '#2a1631') {
    const w = Math.max(...lines.map((l) => F.width(l))) + 10, h = lines.length * 10 + 5, bx = Math.round(clamp(x - w / 2, 2, V.vw - w - 2)), by = Math.round(y - h - 5);
    ctx.fillStyle = OUT; ctx.fillRect(bx, by - 1, w, h + 2); ctx.fillRect(bx - 1, by, w + 2, h);
    ctx.fillStyle = '#fff6d8'; ctx.fillRect(bx, by, w, h); ctx.fillStyle = '#e8c890'; ctx.fillRect(bx, by + h - 2, w, 2);
    for (let k = 0; k < 4; k++) { ctx.fillStyle = OUT; ctx.fillRect(Math.round(x) - 3 + k - 1, by + h + k, 6 - k * 2 + 2, 1); ctx.fillStyle = '#e8c890'; ctx.fillRect(Math.round(x) - 3 + k, by + h + k - 1, Math.max(1, 6 - k * 2), 1); }
    lines.forEach((l, i) => text(ctx, l, bx + w / 2, by + 3 + i * 10, { align: 'center', color: col, outline: null }));
  }
  function jam(ctx, pose, x, y, flip, o) { return J.drawJamie(ctx, pose, Math.round(x), Math.round(y), Object.assign({ flip: !!flip, scarf: true, t: S.t }, o)); }
  const runPose = (t) => 'run' + (1 + Math.floor(t / 4) % 6);
  const coinFrame = (t) => 'coin' + [0, 0, 0, 1, 2, 3, 2, 1][Math.floor(t / 5) % 8];
  // cross layout shared by the four-direction games: up, right, down, left
  function cross(i) { const dx = Math.min(62, V.cx - 40), dy = Math.min(40, Math.round((V.gy - 40) / 2) - 12), cy = V.cy + 8; return [[V.cx, cy - dy], [V.cx + dx, cy], [V.cx, cy + dy], [V.cx - dx, cy]][i]; }
  function dirPressed(at = cross) { // d-pad press, or a tap on one of the four targets
    const p = J.input.pressed;
    for (let i = 0; i < 4; i++) if (p[DIRS[i]]) return i;
    for (const t of I.taps) { let best = -1, bd = 34; for (let i = 0; i < 4; i++) { const c = at(i), d = Math.hypot(t.x - c[0], t.y - (c[1] - 8)); if (d < bd) { bd = d; best = i; } } if (best >= 0) return best; }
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
  const RINGZ = [0.84, 0.89, 0.93], SWEEP = [80, 62, 48];
  GAMES[0] = {
    name: 'BELL RINGER', how: () => [VERB() + ' ' + BTN() + ' AS THE ARROW HITS THE TOP', 'TO RING THE BELL. THREE SWINGS!'],
    init(g) { g.swing = 0; g.lives = 0; g.coins = 0; g.state = 'aim'; g.st = 0; g.ph = 0; g.pos = 0; g.power = 0; g.h = 0; g.vh = 0; g.bell = 0; g.peak = 0; g.cheer = 0; g.boo = 0; g.hang = 0; },
    status: (g) => 'SWING ' + Math.min(3, g.swing + 1) + '/3',
    ring: (g) => RINGZ[Math.min(2, g.swing)],
    update(g) {
      g.st++; if (g.bell > 0) g.bell--; if (g.cheer > 0) g.cheer--; if (g.boo > 0) g.boo--;
      const T = this.geo();
      if (g.state === 'aim') {
        const per = SWEEP[g.swing], prev = g.ph;
        g.ph += 1 / per;
        const tri = 1 - Math.abs((g.ph % 1) * 2 - 1);
        g.pos = Math.pow(tri, 1.25);
        if ((prev % 1) < 0.5 && (g.ph % 1) >= 0.5) tone(1400, 0.04, 'square', 0.06);
        if (I.btn && g.st > 8) { g.power = g.pos; g.state = 'swing'; g.st = 0; sfx('dash'); }
      } else if (g.state === 'swing') {
        if (g.st === 6) { g.state = 'rise'; g.st = 0; sfx('thud'); shake(3 + g.power * 5); burst(T.px, V.gy - 6, 10, ['#e8dcc8', '#b8a898', '#ffffff'], 1.8, 18); }
      } else if (g.state === 'rise') {
        const dur = Math.round(14 + g.power * 24), u = Math.min(1, g.st / dur);
        g.h = g.power * ease.outQuad(u); g.peak = Math.max(g.peak, g.h);
        if (g.st % 3 === 0 && u < 1) tone(260 + g.h * 900, 0.05, 'square', 0.06);
        if (u >= 1) {
          const py = T.base - g.h * T.H, R = this.ring(g);
          if (g.power >= R) {
            g.lives++; g.coins += g.power > 0.985 ? 12 : 8; g.bell = 80; g.cheer = 70; sfx('bell'); sfx('oneup'); shake(5);
            burst(T.tx, T.bellY + 10, 28, GOLD, 2.8, 36); pop(T.tx - 50, T.bellY + 8, g.power > 0.985 ? 'MAX POWER!' : 'DING!', '#ffe27a', 2); g.hang = 26;
          } else if (g.power >= R - 0.16) { g.coins += 3; pop(T.tx + 46, py, 'SO CLOSE!', '#ffd27a'); sfx('bump'); g.hang = 8; g.boo = 40; } else { g.coins += 1; pop(T.tx + 46, py, g.power < 0.35 ? 'WEAK...' : 'NOT BAD', '#c8c0e0'); sfx('bump'); g.hang = 5; g.boo = 40; }
          g.state = 'fall'; g.st = 0; g.vh = 0;
        }
      } else if (g.state === 'fall') {
        if (g.st > g.hang) { g.vh += 0.0036; g.h -= g.vh; }
        if (g.h <= 0) { g.h = 0; g.peak = 0; g.swing++; g.st = 0; sfx('land'); if (g.swing >= 3) { g.over = true; g.msg = g.lives === 3 ? 'PERFECT!' : g.lives ? 'DING DING!' : 'FINISH!'; } else { g.state = 'aim'; g.ph = 0; } }
      }
    },
    geo() { const H = clamp(V.gy - 78, 88, 168), tx = V.cx + 14, base = V.gy - 12; return { H, tx, px: tx - 30, jx: tx - 54, base, top: base - H, bellY: base - H - 27 }; },
    draw(ctx, g) {
      backdrop(ctx, 'meadow', 'grass');
      const T = this.geo(), gy = V.gy, t = S.t, R = this.ring(g), lit = g.bell > 0;
      // crowd on the right
      for (let i = 0; i < 3; i++) {
        const cx = T.tx + 40 + i * 20; if (cx > V.vw - 10) break;
        const hop = g.cheer > 0 ? Math.abs(Math.round(Math.sin((g.cheer + i * 9) * 0.3) * 6)) : Math.round(Math.sin(t * 0.08 + i) * 0.6 + 0.4);
        shadow(ctx, cx, gy, 14);
        A.draw(ctx, i === 1 ? (g.boo > 0 ? 'mg_frog_sad' : g.cheer > 0 ? 'mg_frog_up' : 'mg_frog') : g.cheer > 0 ? 'mg_grum_up' : 'mg_grum', cx, gy - hop, { flip: i === 2, variant: i === 2 ? 'mg_gold' : '' });
        if (g.cheer > 0 && (g.cheer + i * 7) % 20 < 10) A.draw(ctx, 'mg_note', cx + 8, gy - 16 - hop, {});
      }
      // the tower: painted board, centre groove, side bulbs
      const x = T.tx - 9, y0 = T.top - 4;
      ctx.fillStyle = OUT; ctx.fillRect(x - 1, y0 - 1, 20, gy - y0 + 1);
      const zone = (a, b, c0, c1, c2) => { const ya = Math.round(T.base - b * T.H), yb = Math.round(T.base - a * T.H); ctx.fillStyle = c1; ctx.fillRect(x, ya, 18, yb - ya); ctx.fillStyle = c0; ctx.fillRect(x, ya, 3, yb - ya); ctx.fillStyle = c2; ctx.fillRect(x + 14, ya, 4, yb - ya); };
      zone(-0.2, 0.36, '#ffb0a0', '#ff6a5a', '#c8283c'); zone(0.36, 0.66, '#ffd8a0', '#ffa04a', '#d87018'); zone(0.66, R, '#fff6c0', '#ffe060', '#e0a820'); zone(R, 1.06, lit && t % 8 < 4 ? '#ffffff' : '#e0ffc0', '#8ee060', '#3a9a3a');
      for (let k = 1; k < 10; k++) { const ty = Math.round(T.base - k / 10 * T.H); ctx.fillStyle = 'rgba(42,22,49,0.4)'; ctx.fillRect(x + 3, ty, k % 5 === 0 ? 4 : 2, 1); ctx.fillRect(x + 15 - (k % 5 === 0 ? 4 : 2), ty, k % 5 === 0 ? 4 : 2, 1); }
      ctx.fillStyle = OUT; ctx.fillRect(T.tx - 2, y0, 4, T.base - y0 + 2); ctx.fillStyle = '#5a4a6e'; ctx.fillRect(T.tx - 1, y0, 1, T.base - y0 + 2);
      const lvl = Math.max(g.h, g.state === 'fall' ? g.peak : 0);
      for (let yy = T.base - 4, k = 0; yy > T.top + 2; yy -= 10, k++) {
        const on = lit ? (k + (t >> 2)) % 2 === 0 : (T.base - yy) / T.H <= lvl + 0.02;
        for (const bx of [x - 4, x + 21]) { ctx.fillStyle = OUT; ctx.fillRect(bx - 1, yy - 1, 4, 4); ctx.fillStyle = on ? '#fff6c0' : '#6a5a80'; ctx.fillRect(bx, yy, 2, 2); if (on) { ctx.fillStyle = 'rgba(255,240,160,0.35)'; ctx.fillRect(bx - 2, yy - 2, 6, 6); } }
      }
      // pedestal
      ctx.fillStyle = OUT; ctx.fillRect(x - 6, gy - 12, 30, 12); ctx.fillStyle = '#e8343c'; ctx.fillRect(x - 5, gy - 11, 28, 11); ctx.fillStyle = '#ff8a6a'; ctx.fillRect(x - 5, gy - 11, 28, 1); ctx.fillStyle = '#ffc93a'; ctx.fillRect(x - 5, gy - 7, 28, 2); ctx.fillStyle = '#8e1230'; ctx.fillRect(x + 19, gy - 11, 4, 11);
      // cap + bell + ring waves
      ctx.fillStyle = OUT; ctx.fillRect(x - 6, y0 - 6, 30, 7); ctx.fillStyle = '#ffc93a'; ctx.fillRect(x - 5, y0 - 5, 28, 5); ctx.fillStyle = '#fff0a0'; ctx.fillRect(x - 5, y0 - 5, 28, 1); ctx.fillStyle = '#d88a18'; ctx.fillRect(x - 5, y0 - 2, 28, 2);
      const wob = g.bell > 0 ? Math.round(Math.sin(g.bell * 0.9) * Math.min(3, g.bell / 12)) : 0;
      ctx.fillStyle = OUT; ctx.fillRect(T.tx - 1, y0 - 9, 2, 4);
      A.draw(ctx, 'mg_bell', T.tx + wob, T.bellY, {});
      if (g.bell > 0) for (let w = 0; w < 3; w++) {
        const u = ((80 - g.bell) / 24 + w / 3) % 1, r = 14 + u * 22; ctx.fillStyle = `rgba(255,246,192,${(1 - u) * 0.9})`;
        for (let a = -0.7; a <= 0.7; a += 0.12) for (const sgn of [-1, 1]) ctx.fillRect(Math.round(T.tx + sgn * Math.cos(a) * r), Math.round(T.bellY + 10 + Math.sin(a) * r), 2, 2);
      }
      // puck with a speed trail
      const py = Math.round(T.base - g.h * T.H) + 3;
      if (g.state === 'rise' && g.st > 1) for (let k = 3; k >= 1; k--) A.draw(ctx, 'mg_puck', T.tx, py + k * 5, { alpha: 0.18 * (4 - k) });
      A.draw(ctx, 'mg_puck', T.tx, py, {});
      // the sweeping arrow + zone label
      if (g.state === 'aim' || g.state === 'swing') {
        const p = g.state === 'aim' ? g.pos : g.power, ay = Math.round(T.base - p * T.H), good = p >= R;
        ctx.fillStyle = good ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.45)'; ctx.fillRect(x, ay, 18, 1);
        text(ctx, '{', x + 26 + (g.state === 'aim' ? Math.round(Math.sin(t * 0.4)) : 0), ay - 3, { color: good ? '#9be466' : '#fff6d8' });
      }
      text(ctx, 'RING!', x - 9 - F.width('RING!'), Math.round(T.base - (R + 1) / 2 * T.H) - 3, { color: lit && t % 8 < 4 ? '#ffffff' : '#9be466' });
      // lever pad + Jamie with the mallet
      const hitT = g.state === 'rise' && g.st < 8;
      A.draw(ctx, 'mg_pad', T.px, gy + (hitT && g.st < 4 ? 2 : 0), {});
      if (hitT) A.draw(ctx, 'mg_bonk', T.px, gy - 12 - g.st, {});
      shadow(ctx, T.jx, gy, 14);
      const over = S.phase === 'finish' || S.phase === 'result';
      if (g.state === 'swing' && g.st < 3) { jam(ctx, 'hold', T.jx, gy, false, { sy: 0.85 }); A.draw(ctx, 'mg_mallet_up', T.jx - 2, gy - 27, {}); }
      else if (g.state === 'swing' || (g.state === 'rise' && g.st < 16)) { jam(ctx, 'throw', T.jx, gy, false); A.draw(ctx, 'mg_mallet_dn', T.jx + 9, gy - 9, {}); }
      else if (over || g.cheer > 0) jam(ctx, g.lives ? 'win' : 'sad', T.jx, gy - (g.cheer > 0 ? Math.abs(Math.round(Math.sin(t * 0.3) * 4)) : 0), false);
      else if (g.boo > 0) { jam(ctx, 'sad', T.jx, gy, false); A.draw(ctx, 'mg_mallet_up', T.jx + 8, gy - 14, { flip: true }); }
      else { const bob = Math.round(Math.sin(t * 0.25) * 1.2); jam(ctx, 'hold', T.jx, gy, false); A.draw(ctx, 'mg_mallet_up', T.jx + 1, gy - 24 + bob, {}); }
    },
  };

  // ---------------------------------------------------------------- 1
  const MEM_MISSES = 8, MEM_PAIRS = 8;
  GAMES[1] = {
    name: 'MEMORY MATCH', how: () => [PAD() + ' TO MOVE, ' + BTN() + ' TO FLIP A CARD.', 'FIND ALL 8 PAIRS IN UNDER ' + MEM_MISSES + ' MISSES!'],
    init(g) {
      const icons = shuffle(Object.values(J.POWER_ICON).filter((n, i, a) => A.defs[n] && a.indexOf(n) === i)).slice(0, MEM_PAIRS);
      g.cards = shuffle(icons.concat(icons)).map((ic) => ({ ic, face: 1, f: 1, done: 0, bump: 0 }));
      g.state = 'peek'; g.st = 0; g.cur = 5; g.open = []; g.misses = 0; g.pairs = 0; g.lives = 0; g.coins = 0; g.react = 0; g.good = 0;
    },
    status: (g) => 'PAIRS ' + g.pairs + '/' + MEM_PAIRS + ' MISS ' + g.misses,
    reach: (g) => (g.misses <= 2 ? 3 : g.misses <= 4 ? 2 : 1),
    grid() { const sx = 26, sy = clamp(Math.floor((V.gy - 40) / 4), 28, 31), w = sx * 4, h = sy * 4; return { sx, sy, x0: V.cx - w / 2, y0: Math.max(32, Math.round((V.gy + 30) / 2 - h / 2)), w, h }; },
    pos(i) { const G = this.grid(), c = i % 4, r = (i / 4) | 0; return [G.x0 + G.sx / 2 + c * G.sx, G.y0 + r * G.sy + G.sy - 2]; },
    update(g) {
      g.st++; if (g.react > 0) g.react--;
      for (const c of g.cards) { c.f = J.approach(c.f, c.face, 0.16); if (c.bump > 0) c.bump--; if (c.done && c.done < 40) c.done++; }
      if (g.state === 'peek') { if (g.st === 80) { for (const c of g.cards) c.face = 0; sfx('flap'); g.state = 'pick'; } return; }
      const p = J.input.pressed;
      let pick = -1;
      if (g.state === 'pick') {
        let c = g.cur % 4, r = (g.cur / 4) | 0;
        if (p.left) c = (c + 3) % 4; if (p.right) c = (c + 1) % 4; if (p.up) r = (r + 3) % 4; if (p.down) r = (r + 1) % 4;
        if (c + r * 4 !== g.cur) { g.cur = c + r * 4; sfx('move'); }
        if (p.jump || p.action) pick = g.cur;
        for (const t of I.taps) for (let i = 0; i < 16; i++) { const q = this.pos(i); if (Math.abs(t.x - q[0]) < 13 && t.y > q[1] - 27 && t.y < q[1] + 2) { g.cur = i; pick = i; } }
        if (pick >= 0) {
          const cd = g.cards[pick];
          if (cd.face || cd.done) { sfx('bump'); cd.bump = 6; } else { cd.face = 1; g.open.push(pick); sfx('select'); if (g.open.length === 2) { g.state = 'check'; g.st = 0; } }
        }
      } else if (g.state === 'check' && g.st >= 22) {
        const a = g.cards[g.open[0]], b = g.cards[g.open[1]];
        if (a.ic === b.ic) {
          a.done = b.done = 1; g.pairs++; g.coins += 2; g.good = 1; g.react = 30; sfx('coin'); tone(NOTE('C6') * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][g.pairs - 1] / 12), 0.2, 'triangle', 0.2);
          for (const i of g.open) { const q = this.pos(i); burst(q[0], q[1] - 13, 10, GOLD, 2, 22); }
          if (g.pairs === MEM_PAIRS) { g.over = true; g.lives = this.reach(g); g.coins += 6; g.msg = g.misses === 0 ? 'FLAWLESS!' : 'ALL PAIRS!'; sfx('powerup'); }
        } else {
          a.face = b.face = 0; a.bump = b.bump = 12; g.misses++; g.good = 0; g.react = 30; sfx('bump'); tone(150, 0.2, 'sawtooth', 0.12, 90); shake(2);
          if (g.misses >= MEM_MISSES) { g.over = true; g.lives = 0; g.msg = 'OUT OF TRIES!'; for (const c of g.cards) c.face = 1; }
        }
        g.open = []; g.state = 'pick';
      }
    },
    draw(ctx, g) {
      backdrop(ctx, 'forest', 'grass');
      const G = this.grid(), x0 = G.x0 - 7, y0 = G.y0 - 5, w = G.w + 14, h = G.h + 9, t = S.t;
      // a card table with green felt and a gold rim
      ctx.fillStyle = 'rgba(20,10,30,0.35)'; ctx.fillRect(x0 + 4, y0 + 5, w, h);
      panel(ctx, x0, y0, w, h, '#2e7a5a', '#ffc93a');
      ctx.fillStyle = '#29704f'; for (let yy = 2; yy < h - 3; yy += 6) for (let xx = 2 + ((yy / 6) % 2) * 6; xx < w - 3; xx += 12) ctx.fillRect(x0 + xx, y0 + yy, Math.min(6, w - 3 - xx), Math.min(6, h - 3 - yy));
      ctx.fillStyle = OUT; ctx.fillRect(x0 + 8, y0 + h, 4, V.gy - y0 - h); ctx.fillRect(x0 + w - 12, y0 + h, 4, V.gy - y0 - h);
      g.cards.forEach((c, i) => {
        const q = this.pos(i), k = Math.abs(c.f * 2 - 1), sx = Math.max(0.1, k), face = c.f > 0.5;
        const lift = c.done ? Math.round(Math.sin(Math.min(1, c.done / 16) * Math.PI) * 6) : 0, bx = c.bump ? Math.round(Math.sin(c.bump * 1.6) * 2) : 0;
        const y = q[1] - lift - (g.state === 'pick' && i === g.cur && !c.face && !c.done ? 1 : 0);
        A.draw(ctx, face ? 'mg_cardF' : 'mg_cardB', q[0] + bx, y, { sx, sy: 1 });
        if (!face && k > 0.5) A.draw(ctx, 'mg_star', q[0] + bx, y - 10, { sx: k, sy: 1 });
        if (face && k > 0.4) A.draw(ctx, c.ic, q[0] + bx, y - 4, { sx: k, sy: 1 });
        if (c.done && c.done < 10) { ctx.globalAlpha = 1 - c.done / 10; A.draw(ctx, 'mg_cardF', q[0], y, { sil: '#ffffff' }); ctx.globalAlpha = 1; }
        if (c.done >= 40 && (t + i * 13) % 70 < 6) A.draw(ctx, 'mg_spark2', q[0] + 7, y - 21, {});
      });
      if (g.state !== 'peek' && !g.over) { // bouncing corner brackets around the cursor card
        const q = this.pos(g.cur), b = Math.round(Math.sin(t * 0.25) * 1.2), l = q[0] - 14 - b, r = q[0] + 13 + b, tp = q[1] - 30 - b, bt = q[1] + 3 + b;
        for (const [cx, cy, dx, dy] of [[l, tp, 1, 1], [r, tp, -1, 1], [l, bt, 1, -1], [r, bt, -1, -1]]) {
          ctx.fillStyle = OUT; ctx.fillRect(Math.min(cx, cx + dx * 5) - 1, cy - (dy < 0 ? 1 : 1), 7, 3); ctx.fillRect(cx - 1, Math.min(cy, cy + dy * 5) - 1, 3, 7);
          ctx.fillStyle = '#ffe27a'; ctx.fillRect(Math.min(cx, cx + dx * 4), cy, 5, 1); ctx.fillRect(cx, Math.min(cy, cy + dy * 4), 1, 5);
        }
      }
      // Jamie watches from the side and reacts
      const jx = x0 - 22; if (jx > 12) {
        if (g.state === 'peek' && S.phase === 'play' && g.st < 76) bubble(ctx, jx + 2, V.gy - 28, ['REMEMBER', 'THEM!']);
        else if (g.react > 12 && !g.over) bubble(ctx, jx + 2, V.gy - 28, [g.good ? J.pick(['YES!']) : 'OOPS!'], g.good ? '#1d6a3a' : '#8e1230');
        const over = S.phase === 'finish' || S.phase === 'result';
        const pose = over ? (g.lives ? 'win' : 'sad') : g.react > 0 ? (g.good ? 'win' : 'sad') : g.state === 'check' ? 'lookup' : Math.floor(t / 90) % 4 === 3 ? 'blink' : 'idle';
        shadow(ctx, jx, V.gy, 14); jam(ctx, pose, jx, V.gy - (pose === 'win' ? Math.abs(Math.round(Math.sin(t * 0.3) * 3)) : 0), false);
      }
    },
  };

  // ---------------------------------------------------------------- 2
  GAMES[2] = {
    name: 'COIN RAIN', how: () => [PAD() + ' TO RUN, ' + BTN() + ' TO JUMP. CATCH COINS!', 'GEMS ARE WORTH 5. DODGE THE SPIKE BALLS.'],
    init(g) { g.x = 0; g.y = 0; g.vx = 0; g.vy = 0; g.face = 1; g.on = -1; g.items = []; g.time = g.timeMax = 25 * 60; g.spawn = 20; g.got = 0; g.stun = 0; g.inv = 0; g.lives = 0; g.coins = 0; g.land = 0; g.target = null; g.run = 0; g.coy = 0; g.buf = 0; g.streak = 0; },
    status: (g) => '$ ' + g.got,
    hw: () => Math.min(132, V.cx - 14),
    // two little floating ledges, jump-through from below
    plats() { const hw = this.hw(), w = Math.round(hw * 0.3); return [{ x: -Math.round(hw * 0.58), w, h: 44 }, { x: Math.round(hw * 0.58), w, h: 44 }]; },
    platAt(x) { const P = this.plats(); for (let i = 0; i < 2; i++) if (Math.abs(x - P[i].x) <= P[i].w) return i; return -1; },
    update(g) {
      const hw = this.hw(), h = J.input.held, p = J.input.pressed, gy = V.gy, prog = 1 - g.time / g.timeMax, PL = this.plats();
      g.time--; if (g.stun > 0) g.stun--; if (g.inv > 0) g.inv--; if (g.land > 0) g.land--; if (g.coy > 0) g.coy--; if (g.buf > 0) g.buf--;
      // taps (when there is no d-pad): run to the tapped spot, tap again on Jamie to hop
      for (const t of I.taps) { if (Math.abs(t.x - V.cx - g.x) < 18) I.btn = true; else g.target = clamp(t.x - V.cx, -hw, hw); }
      let dir = (h.right ? 1 : 0) - (h.left ? 1 : 0);
      if (dir) g.target = null; else if (g.target !== null) { if (Math.abs(g.target - g.x) > 3) dir = Math.sign(g.target - g.x); else g.target = null; }
      if (g.stun > 0) dir = 0;
      const air = g.y > 0 && g.on < 0;
      g.vx = J.approach(g.vx, dir * 2.6, dir ? (air ? 0.3 : 0.45) : (air ? 0.12 : 0.35)); if (dir) g.face = dir;
      g.x = clamp(g.x + g.vx, -hw, hw); if (Math.abs(g.x) === hw) g.vx = 0;
      if (I.btn) g.buf = 6;
      const grounded = g.y === 0 || g.on >= 0;
      if (grounded) g.coy = 5;
      if (g.buf && g.coy && g.stun === 0) {
        if (g.on >= 0 && h.down) { g.on = -1; g.vy = 0; g.y -= 1; } else { g.vy = 5.6; g.on = -1; sfx('jump'); }
        g.buf = 0; g.coy = 0;
      }
      if (g.on >= 0 && Math.abs(g.x - PL[g.on].x) > PL[g.on].w + 3) { g.on = -1; g.vy = 0; }
      if (g.on < 0 && (g.y > 0 || g.vy > 0)) {
        if (!I.hold && g.vy > 2.2) g.vy = 2.2;
        const prevY = g.y; g.y += g.vy; g.vy = Math.max(-6, g.vy - 0.34);
        const pi = this.platAt(g.x);
        if (g.vy < 0 && pi >= 0 && prevY >= PL[pi].h && g.y <= PL[pi].h) { g.y = PL[pi].h; g.vy = 0; g.on = pi; g.land = 6; sfx('land'); }
        else if (g.y <= 0) { g.y = 0; g.vy = 0; g.land = 6; }
      }
      if (dir && grounded) g.run++;
      // spawn: coins in little runs, gems now and then, spike balls more often later
      if (--g.spawn <= 0 && g.time > 50) {
        const r = Math.random(), kind = r < 0.16 + prog * 0.14 ? 'spike' : r < 0.24 + prog * 0.14 ? 'gem' : 'coin';
        g.items.push({ kind, x: rnd(-hw + 6, hw - 6), y: -14, vy: rnd(1.1, 1.6) + prog * 0.9 + (kind === 'gem' ? 0.8 : 0), vx: 0, t: (Math.random() * 40) | 0, roll: 0, pl: -1 });
        g.spawn = 24 - prog * 9 + Math.random() * 7;
      }
      const jx = V.cx + g.x, feet = gy - g.y;
      for (let i = g.items.length - 1; i >= 0; i--) {
        const it = g.items[i]; it.t++;
        const sx = V.cx + it.x;
        if (it.kind === 'spike') {
          if (it.roll) {
            it.x += it.vx;
            if (it.pl >= 0 && Math.abs(it.x - PL[it.pl].x) > PL[it.pl].w + 2) { it.pl = -1; it.roll = 0; it.vy = 0.5; it.drift = it.vx * 0.6; }
            if (Math.abs(it.x) > hw + 14) { it.y += 3; if (it.y > V.vh + 20) { g.items.splice(i, 1); continue; } }
          } else {
            const prev = it.y; it.y += it.vy; if (it.drift) it.x += it.drift; if (it.vy < 3) it.vy += 0.15;
            const pi = this.platAt(it.x);
            if (pi >= 0 && prev <= gy - PL[pi].h - 7 && it.y >= gy - PL[pi].h - 7 && !it.drift) { it.y = gy - PL[pi].h - 7; it.roll = 1; it.pl = pi; it.vx = (it.x < PL[pi].x ? -1 : 1) * (1.2 + prog * 0.6); sfx('land'); }
            else if (it.y >= gy - 7) { it.y = gy - 7; it.roll = 1; it.pl = -1; it.drift = 0; it.vx = it.vx || (it.x < g.x ? 1 : -1) * (1.3 + prog * 0.8); it.vx = Math.sign(it.vx) * (1.3 + prog * 0.8); sfx('land'); burst(sx, gy - 2, 4, ['#e8dcc8', '#b8a898'], 1.2, 12); }
          }
          if (Math.abs(V.cx + it.x - jx) < 10 && it.y - 7 > feet - 26 && it.y - 7 < feet && g.inv === 0) {
            const lose = Math.min(g.got, 4); g.got -= lose; g.streak = 0; g.stun = 26; g.inv = 80; g.vx = (jx < V.cx + it.x ? -1 : 1) * 2.4; g.on = -1; g.vy = 3; g.y = Math.max(g.y, 0.1); sfx('hurt'); shake(5);
            for (let k = 0; k < lose; k++) part(jx, feet - 14, rnd(-2.2, 2.2), rnd(-3.6, -1.6), 34, '#ffc93a', 2, 0.16);
            if (lose) pop(jx, feet - 32, '-' + lose, '#ff6a5a');
          }
        } else {
          it.y += it.vy;
          const touching = Math.abs(sx - jx) < 11 && it.y > feet - 30 && it.y < feet + 5;
          if (touching && g.stun === 0) {
            const v = it.kind === 'gem' ? 5 : 1; g.got += v; g.streak++; sfx(it.kind === 'gem' ? 'gem' : 'coin'); burst(sx, it.y - 6, it.kind === 'gem' ? 12 : 5, it.kind === 'gem' ? ['#e6fbff', '#8ee0ff', '#3a8ee8'] : GOLD, 1.5, 16);
            if (v > 1) pop(sx, it.y - 14, '+5', '#8ee0ff'); else if (g.streak % 10 === 0) pop(jx, feet - 34, g.streak + ' STREAK!', '#ffe27a');
            g.items.splice(i, 1);
          } else if (it.y >= gy) { g.streak = 0; part(sx, gy - 2, -0.6, -1, 10, '#fff0a0', 1); part(sx, gy - 2, 0.6, -1, 10, '#fff0a0', 1); g.items.splice(i, 1); }
        }
      }
      g.lives = g.got >= 46 ? 3 : g.got >= 33 ? 2 : g.got >= 20 ? 1 : 0;
      if (g.time <= 0) { g.over = true; g.coins = Math.round(g.got / 2); g.msg = 'TIME UP!'; }
    },
    plank(ctx, x0, y, w) {
      const cv = A.get('mg_plank');
      for (let x = 0; x < w; x += 16) ctx.drawImage(cv, 0, 0, Math.min(16, w - x), 6, x0 + x, y, Math.min(16, w - x), 6);
      ctx.fillStyle = OUT; ctx.fillRect(x0 - 1, y, 1, 6); ctx.fillRect(x0 + w, y, 1, 6);
      ctx.fillStyle = '#7a4a2a'; ctx.fillRect(x0 + 3, y + 6, w - 6, 2); ctx.fillStyle = OUT; ctx.fillRect(x0 + 3, y + 8, w - 6, 1);
    },
    draw(ctx, g) {
      backdrop(ctx, 'sky', null, 0.3);
      const hw = this.hw(), gy = V.gy, t = S.t, PL = this.plats();
      // the main plank stage, held up by balloons at both ends
      const x0 = V.cx - hw - 12, w = hw * 2 + 24;
      ctx.fillStyle = 'rgba(20,10,30,0.18)'; ctx.fillRect(x0 + 6, gy + 14, w - 12, 3);
      this.plank(ctx, x0, gy, w);
      for (let s = 0; s < 2; s++) { const bx = s ? x0 + w - 3 : x0 + 3, sway = Math.round(Math.sin(t * 0.04 + s * 2) * 2); ctx.fillStyle = OUT; for (let k = 0; k < 20; k += 2) ctx.fillRect(bx + Math.round(sway * k / 20), gy - k, 1, 2); A.draw(ctx, 'mg_balloon', bx + sway, gy - 27, { variant: s ? 'mg_b_blue' : '' }); }
      // ledges, each hanging from its own balloon
      for (let i = 0; i < 2; i++) {
        const P = PL[i], px = V.cx + P.x, py = gy - P.h, sway = Math.round(Math.sin(t * 0.05 + i * 3) * 1.5);
        ctx.fillStyle = OUT; for (let k = 2; k < 18; k += 2) ctx.fillRect(px + Math.round(sway * k / 18), py - k, 1, 2);
        A.draw(ctx, 'mg_balloon', px + sway, py - 25, { variant: i ? 'mg_b_green' : 'mg_b_purple' });
        this.plank(ctx, px - P.w - 4, py, P.w * 2 + 8);
      }
      for (const it of g.items) {
        const sx = Math.round(V.cx + it.x), y = Math.round(it.y);
        if (it.kind === 'coin') A.draw(ctx, coinFrame(it.t), sx, y, {});
        else if (it.kind === 'gem') { A.draw(ctx, 'gem' + (it.t % 20 < 10 ? 0 : 1), sx, y, {}); if (it.t % 8 < 4) A.draw(ctx, 'mg_spark2', sx + 7, y - 13, {}); }
        else {
          A.draw(ctx, (it.roll ? Math.floor(it.t / 5) % 2 : Math.floor(it.t / 9) % 2) ? 'mg_spikeball2' : 'mg_spikeball', sx, y + 1, {});
          if (!it.roll) { const pi = this.platAt(it.x), fy = pi >= 0 && y < gy - PL[pi].h - 7 ? gy - PL[pi].h : gy; if (y < fy - 26) { ctx.fillStyle = 'rgba(232,52,60,0.45)'; ctx.fillRect(sx - 5, fy - 1, 10, 1); } }
        }
      }
      const jx = Math.round(V.cx + g.x), feet = Math.round(gy - g.y);
      const sy = g.on >= 0 ? gy - PL[g.on].h : this.platAt(g.x) >= 0 && g.y >= PL[this.platAt(g.x)].h ? gy - PL[this.platAt(g.x)].h : gy;
      shadow(ctx, jx, sy, g.y > 0 && g.on < 0 ? 8 : 14);
      if (!(g.inv > 0 && g.stun === 0 && t % 4 < 2)) {
        const over = S.phase === 'finish' || S.phase === 'result', inAir = g.y > 0 && g.on < 0;
        const pose = g.stun > 0 ? 'hurt' : inAir ? (g.vy > 0.6 ? 'jump' : g.vy < -0.6 ? 'fall' : 'peak') : Math.abs(g.vx) > 0.5 ? runPose(g.run) : over ? (g.lives ? 'win' : 'sad') : 'idle';
        jam(ctx, pose, jx, feet, g.face < 0, { scarf: Math.abs(g.vx) > 0.5 || inAir ? 'blow' : true, sy: g.land > 0 ? 0.8 : 1 });
      }
    },
  };

  // ---------------------------------------------------------------- 3
  const SYM = ['mg_sym_star', 'coin0', 'pu_heart', 'gem0', 'pu_1up'], SYMNAME = ['STARS', 'COINS', 'HEARTS', 'GEMS', '1UPS'], SYMCOIN = [10, 12, 10, 15, 10];
  const STRIP = [[0, 1, 2, 3, 4], [2, 0, 4, 1, 3], [4, 3, 1, 0, 2]], CELL = 24, REELV = [3.6, 4.5, 5.4];
  GAMES[3] = {
    name: 'LUCKY REELS', how: () => [VERB() + ' ' + BTN() + ' TO STOP EACH REEL. THEY SLIP', 'ONE NOTCH, SO STOP EARLY! THREE ALIKE = 1UP'],
    init(g) { g.spin = 0; g.lives = 0; g.coins = 0; g.st = 0; g.flash = 0; g.pull = 0; this.start(g); },
    start(g) { g.box = null; g.reels = [0, 1, 2].map((r) => ({ off: Math.floor(Math.random() * 5) * CELL, v: 0, vmax: REELV[g.spin] + r * 0.4, state: 0, target: 0, bounce: 0 })); g.cur = 0; g.state = 'pull'; g.st = 0; g.res = null; g.reach = 0; },
    status: (g) => 'SPIN ' + Math.min(3, g.spin + 1) + '/3',
    symAt: (r, reel) => STRIP[r][((Math.round(reel.off / CELL) % 5) + 5) % 5],
    update(g) {
      g.st++; if (g.flash > 0) g.flash--; if (g.pull > 0) g.pull--;
      if (g.state === 'pull') { if (g.st === 10) { g.pull = 22; sfx('spring'); } if (g.st === 22) { g.state = 'spin'; g.st = 0; sfx('select'); } return; }
      g.reels.forEach((rl, r) => {
        if (rl.bounce > 0) rl.bounce--;
        if (rl.state === 0) { rl.v = Math.min(rl.vmax, rl.v + 0.25); rl.off += rl.v; }
        else if (rl.state === 1) {
          rl.off += Math.max(0.9, Math.min(rl.v, (rl.target - rl.off) * 0.35));
          if (rl.off >= rl.target - 0.5) {
            rl.off = rl.target; rl.state = 2; rl.bounce = 9; sfx('bump'); tone(NOTE(['C5', 'E5', 'G5'][r]), 0.2, 'square', 0.12); shake(1.5);
            if (r === 1 && this.symAt(0, g.reels[0]) === this.symAt(1, rl)) { g.reach = 1; g.box = ['REACH!', '#ff9ad8']; tone(NOTE('G5'), 0.25, 'triangle', 0.14); }
          }
        }
        if (rl.state < 2 && Math.floor(rl.off / CELL) !== Math.floor((rl.off - rl.v) / CELL) && r === g.cur) tone(900, 0.02, 'square', 0.035);
      });
      if (g.state === 'spin') {
        if (I.btn && g.cur < 3 && g.st > 24) { const rl = g.reels[g.cur]; rl.target = Math.ceil(rl.off / CELL + 0.5) * CELL; rl.state = 1; g.cur++; sfx('move'); }
        if (g.reels.every((r) => r.state === 2)) { g.state = 'pay'; g.st = 0; }
      } else if (g.state === 'pay') {
        if (g.st === 14) {
          const s = g.reels.map((rl, r) => this.symAt(r, rl)), M = this.geo();
          const trip = s[0] === s[1] && s[1] === s[2], pair = !trip && (s[0] === s[1] || s[1] === s[2] || s[0] === s[2]);
          g.res = { s, trip, pair };
          if (trip) { const n = 1; g.lives = Math.min(3, g.lives + n); g.coins += SYMCOIN[s[0]] + (s[0] === 4 ? 5 : 0); g.flash = 90; sfx('powerup'); sfx('oneup'); shake(4); burst(M.cx, M.wy + 36, 30, GOLD, 3, 40); g.box = ['THREE ' + SYMNAME[s[0]] + '!', '#ffe27a']; }
          else if (pair) { g.coins += 4; sfx('coin'); g.box = ['PAIR: +4 COINS', '#fff6d8']; } else { g.coins += 1; sfx('bump'); g.box = ['NO MATCH', '#c8c0e0']; }
        }
        if (g.st === (g.res && g.res.trip ? 110 : 70)) { g.spin++; if (g.spin >= 3 || g.lives >= 3) { g.over = true; g.msg = g.lives >= 3 ? 'JACKPOT!' : g.lives ? 'LUCKY!' : 'FINISH!'; } else this.start(g); }
      }
    },
    geo() { const cw = 124, top = Math.max(30, V.gy - 128), x0 = Math.round(V.cx - cw / 2 - 12); return { cw, top, x0, cx: x0 + cw / 2, wy: top + 26, wh: 72 }; },
    bulbs(ctx, x, y, w, h, t, fast) { // chasing bulbs around a rectangle
      const n = Math.floor((w + h) * 2 / 8); let k = 0;
      const put = (bx, by) => { const on = (k + Math.floor(t / (fast ? 3 : 9))) % 3 === 0; ctx.fillStyle = OUT; ctx.fillRect(bx - 1, by - 1, 4, 4); ctx.fillStyle = on ? '#ffffff' : fast ? '#ff9ad8' : '#ffc93a'; ctx.fillRect(bx, by, 2, 2); k++; };
      for (let i = 0; i < w; i += 8) put(x + i, y); for (let i = 0; i < h; i += 8) put(x + w, y + i); for (let i = w; i > 0; i -= 8) put(x + i, y + h); for (let i = h; i > 0; i -= 8) put(x, y + i);
      return n;
    },
    draw(ctx, g) {
      backdrop(ctx, 'castle', 'stone');
      const M = this.geo(), t = S.t, x0 = M.x0, top = M.top, gy = V.gy, cw = M.cw, wy = M.wy, wh = M.wh, win = g.flash > 0;
      // cabinet body
      ctx.fillStyle = 'rgba(20,10,30,0.35)'; ctx.fillRect(x0 + 2, gy, cw, 3);
      ctx.fillStyle = OUT; ctx.fillRect(x0 - 1, top + 12, cw + 2, gy - top - 12);
      ctx.fillStyle = '#c0307a'; ctx.fillRect(x0, top + 13, cw, gy - top - 13); ctx.fillStyle = '#ff5aa8'; ctx.fillRect(x0, top + 13, 3, gy - top - 13); ctx.fillRect(x0, top + 13, cw, 2);
      ctx.fillStyle = '#8a2070'; ctx.fillRect(x0 + cw - 5, top + 15, 5, gy - top - 15); ctx.fillRect(x0, gy - 10, cw, 10); ctx.fillStyle = '#ffc93a'; ctx.fillRect(x0, gy - 11, cw, 2);
      // marquee
      const mx = x0 + 10, mw = cw - 20;
      ctx.fillStyle = OUT; ctx.fillRect(mx - 1, top - 1, mw + 2, 19); ctx.fillStyle = win && t % 8 < 4 ? '#ff5aa8' : '#5a1048'; ctx.fillRect(mx, top, mw, 17);
      this.bulbs(ctx, mx + 2, top + 1, mw - 6, 13, t, win);
      gtext(ctx, 'JACKPOT', M.cx, top + 5, 1, win ? ['#ffffff', '#fff0a0', '#ffc93a'] : ['#ffffff', '#ffe27a', '#ff9a2a']);
      // reel windows
      ctx.fillStyle = OUT; ctx.fillRect(x0 + 6, wy - 3, cw - 12, wh + 6); ctx.fillStyle = '#ffc93a'; ctx.fillRect(x0 + 7, wy - 2, cw - 14, 1);
      for (let r = 0; r < 3; r++) {
        const rl = g.reels[r], wx = x0 + 9 + r * 36, yc = wy + wh / 2;
        ctx.fillStyle = '#fff6d8'; ctx.fillRect(wx, wy, 34, wh);
        ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, 34, wh); ctx.clip();
        const off = rl.off + (rl.bounce > 0 ? Math.sin(rl.bounce / 9 * Math.PI) * 3 : 0), j0 = Math.round(off / CELL), blur = rl.state === 0 && rl.v > 3.2;
        for (let j = j0 - 2; j <= j0 + 2; j++) {
          const y = Math.round(yc + (off - j * CELL)) + 8, s = STRIP[r][((j % 5) + 5) % 5];
          if (blur) A.draw(ctx, SYM[s], wx + 17, y - 5, { alpha: 0.35 });
          A.draw(ctx, SYM[s], wx + 17, y, {});
        }
        ctx.restore();
        // curved-glass shading
        ctx.fillStyle = 'rgba(42,22,49,0.32)'; ctx.fillRect(wx, wy, 34, 7); ctx.fillRect(wx, wy + wh - 7, 34, 7); ctx.fillStyle = 'rgba(42,22,49,0.15)'; ctx.fillRect(wx, wy + 7, 34, 7); ctx.fillRect(wx, wy + wh - 14, 34, 7); ctx.fillRect(wx + 31, wy, 3, wh); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(wx + 2, wy + 2, 2, wh - 4);
        if (g.state === 'spin' && r === g.cur) { ctx.fillStyle = t % 12 < 6 ? '#ffe27a' : '#ff9a2a'; ctx.fillRect(wx, wy, 34, 2); ctx.fillRect(wx, wy + wh - 2, 34, 2); ctx.fillRect(wx, wy, 2, wh); ctx.fillRect(wx + 32, wy, 2, wh); }
        if (g.reach && r === 2 && rl.state < 2 && t % 6 < 3) { ctx.strokeStyle = '#ff9ad8'; ctx.lineWidth = 1; ctx.strokeRect(wx + 0.5, wy + 0.5, 33, wh - 1); }
        if (g.res && g.res.trip && g.flash % 8 < 4) { ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(wx, yc - 12, 34, 24); }
        if (r < 2) { ctx.fillStyle = OUT; ctx.fillRect(wx + 34, wy, 2, wh); }
      }
      // payline
      const py = wy + wh / 2;
      ctx.fillStyle = 'rgba(232,52,60,0.55)'; ctx.fillRect(x0 + 9, py, cw - 18, 1);
      text(ctx, '}', x0 + 1, py - 3, { color: '#ffe27a' }); text(ctx, '{', x0 + cw - 6, py - 3, { color: '#ffe27a' });
      // pay table
      const ty = wy + wh + 6;
      ctx.fillStyle = OUT; ctx.fillRect(x0 + 8, ty - 1, cw - 16, 13); ctx.fillStyle = '#5a1048'; ctx.fillRect(x0 + 9, ty, cw - 18, 11);
      const bx = g.box, blink = bx && g.state === 'pay' && g.res && g.res.trip && t % 10 < 5;
      text(ctx, bx ? bx[0] : '3 ALIKE = 1UP', M.cx, ty + 2, { align: 'center', color: blink ? '#ffffff' : bx ? bx[1] : '#ffb0d8', outline: null });
      // lever: a chrome stick with a red ball, swung down by Jamie at the start of each spin
      const lx = x0 + cw + 3, ly = gy - 34, u = g.pull > 0 ? Math.sin((1 - g.pull / 22) * Math.PI) : 0, ang = -1.45 + u * 2.1;
      ctx.fillStyle = OUT; ctx.fillRect(lx - 3, ly - 5, 7, 11); ctx.fillStyle = '#a2a6c8'; ctx.fillRect(lx - 2, ly - 4, 5, 9);
      const ex = lx + Math.cos(ang) * 24, ey = ly + Math.sin(ang) * 24;
      for (let k = 0; k <= 24; k++) { const qx = Math.round(lerp(lx, ex, k / 24)), qy = Math.round(lerp(ly, ey, k / 24)); ctx.fillStyle = OUT; ctx.fillRect(qx - 1, qy - 1, 3, 3); }
      for (let k = 0; k <= 24; k++) { const qx = Math.round(lerp(lx, ex, k / 24)), qy = Math.round(lerp(ly, ey, k / 24)); ctx.fillStyle = '#eef0ff'; ctx.fillRect(qx, qy, 1, 1); }
      ctx.fillStyle = OUT; J.pxDisc(ctx, Math.round(ex), Math.round(ey), 4); ctx.fillStyle = '#e8343c'; J.pxDisc(ctx, Math.round(ex), Math.round(ey), 3); ctx.fillStyle = '#ff8a6a'; ctx.fillRect(Math.round(ex) - 2, Math.round(ey) - 2, 2, 1);
      // Jamie beside the lever
      const jx = lx + 18; if (jx < V.vw - 8) {
        shadow(ctx, jx, gy, 14);
        const pose = win ? 'win' : g.pull > 11 ? 'win' : g.pull > 0 ? 'crouch' : (g.state === 'pay' && g.res && !g.res.trip && g.st < 60) ? 'sad' : g.state === 'spin' ? 'lookup' : 'idle';
        jam(ctx, pose, jx, gy - (win ? Math.abs(Math.round(Math.sin(t * 0.3) * 4)) : 0), true);
      }
    },
  };

  // ---------------------------------------------------------------- 4
  const BAL = [{ v: '', pts: 1, col: ['#ff8a6a', '#e8343c'] }, { v: 'mg_b_blue', pts: 1, col: ['#8ee0ff', '#3a8ee8'] }, { v: 'mg_b_green', pts: 2, col: ['#b8f06a', '#4cb43a'] }, { v: 'mg_b_gold', pts: 3, col: ['#fff0a0', '#ffc93a'] }];
  GAMES[4] = {
    name: 'BALLOON POP', how: () => ['UP/DOWN TO AIM, ' + BTN() + ' TO FIRE A DART.', 'GOLD BALLOONS: 3 POINTS AND A FREE DART!'],
    init(g) { g.ang = 0.55; g.darts = 10; g.shots = []; g.bal = []; g.pops = []; g.score = 0; g.spawn = 0; g.cool = 0; g.time = g.timeMax = 32 * 60; g.lives = 0; g.coins = 0; g.kick = 0; for (let i = 0; i < 4; i++) this.spawn(g, rnd(40, V.vh - 30)); },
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
      if (--g.spawn <= 0) { this.spawn(g); g.spawn = rnd(38, 56); }
      for (let i = g.bal.length - 1; i >= 0; i--) { const b = g.bal[i]; b.t++; b.y += b.vy; if (b.y < -24) g.bal.splice(i, 1); }
      for (let i = g.shots.length - 1; i >= 0; i--) {
        const s = g.shots[i]; s.x += s.vx; s.y += s.vy; s.vy += 0.1;
        for (let k = g.bal.length - 1; k >= 0; k--) {
          const b = g.bal[k], bx = b.x + Math.sin(b.t * 0.04 + b.ph) * 5;
          if (Math.abs(bx - s.x) < 7 && Math.abs(b.y - s.y) < 9) {
            const T = BAL[b.k], pts = T.pts + (s.hits ? 1 : 0); s.hits++; g.score += pts; g.bal.splice(k, 1);
            if (b.k === 3) { g.darts++; g.dartPop = 40; pop(O.jx, V.gy - 34, '+1 DART', '#9be466'); }
            sfx('pop'); tone(520 + g.score * 30, 0.1, 'triangle', 0.14); burst(bx, b.y, 10, [T.col[0], T.col[1], '#ffffff'], 2.4, 20); g.pops.push({ x: bx, y: b.y, t: 0 });
            pop(bx, b.y - 8, '+' + pts + (s.hits > 1 ? ' COMBO' : ''), b.k === 3 ? '#ffe27a' : '#fff6d8'); if (b.k === 3) { shake(3); sfx('coin'); }
          }
        }
        if (s.x > V.vw + 20 || s.y > V.vh + 20 || s.y < -200) g.shots.splice(i, 1);
      }
      for (let i = g.pops.length - 1; i >= 0; i--) if (++g.pops[i].t > 8) g.pops.splice(i, 1);
      g.lives = g.score >= 20 ? 3 : g.score >= 14 ? 2 : g.score >= 9 ? 1 : 0;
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
        for (let k = 0; k < 24; k++) { x += vx; y += vy; vy += 0.1; if (k % 3 === 2) { ctx.globalAlpha = k < 14 ? 1 : 0.55; ctx.fillStyle = OUT; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 4, 4); ctx.fillStyle = (k + (t >> 2)) % 6 < 3 ? '#ffe27a' : '#ff9a2a'; ctx.fillRect(Math.round(x), Math.round(y), 2, 2); ctx.globalAlpha = 1; } }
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
    name: 'WHACK-A-GRUMBLE', how: () => [VERB() + ' THE ' + PAD() + ' TOWARD A GRUMBLE TO BONK IT.', 'GOLD ONES ARE WORTH 3. NEVER BONK THE FROG!'],
    init(g) { g.holes = [0, 1, 2, 3].map(() => ({ k: 0, t: 0, dur: 0, hit: 0, up: 0 })); g.score = 0; g.time = g.timeMax = 26 * 60; g.spawn = 30; g.cool = 0; g.last = -1; g.lives = 0; g.coins = 0; g.combo = 0; g.j = { x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, mt: 99, d: -1, st: 99, face: 1, miss: 0 }; },
    status: (g) => 'BONKS ' + g.score,
    // burrow centres: a wide cross around Jamie
    pos(i) { const dx = Math.min(104, V.cx - 56), dy = clamp(Math.round((V.gy - 44) / 2) - 6, 30, 46), cy = V.cy + 10; return [[V.cx, cy - dy], [V.cx + dx, cy], [V.cx, cy + dy], [V.cx - dx, cy]][i]; },
    home() { const c = this.pos(1); return [V.cx, c[1] + 6]; },
    spot(i) { const c = this.pos(i), f = i === 3 ? -1 : 1; return [c[0] - f * 20, c[1] + 4, f]; },
    update(g) {
      const prog = 1 - g.time / g.timeMax, J0 = g.j;
      g.time--; if (g.cool > 0) g.cool--; J0.mt++; J0.st++; if (J0.miss > 0) J0.miss--;
      if (--g.spawn <= 0 && g.time > 40) {
        const free = [0, 1, 2, 3].filter((i) => !g.holes[i].k && i !== g.last);
        if (free.length && g.holes.filter((h) => h.k).length < (prog > 0.4 ? 2 : 1)) {
          const i = J.pick(free), h = g.holes[i], r = Math.random();
          h.k = r < 0.2 ? 2 : r < 0.29 && prog > 0.15 ? 3 : 1; h.t = 0; h.hit = 0; h.dur = (64 - prog * 26) * (h.k === 3 ? 0.68 : 1); g.last = i; sfx('sprout');
        }
        g.spawn = 32 - prog * 14 + Math.random() * 14;
      }
      for (const h of g.holes) { if (!h.k) continue; h.t++; const want = h.hit ? (h.hit++ > 18 ? 0 : 1) : h.t > h.dur ? 0 : 1; h.up = J.approach(h.up, want, want ? 0.22 : 0.14); if (!want && h.up === 0) { if (!h.hit && h.k !== 2) g.combo = 0; h.k = 0; } }
      const d = dirPressed((i) => this.pos(i));
      if (d >= 0 && g.cool === 0) {
        const h = g.holes[d], c = this.pos(d), sp = this.spot(d);
        J0.fx = J0.x; J0.fy = J0.y; J0.tx = sp[0]; J0.ty = sp[1]; J0.face = sp[2]; J0.mt = 0; J0.st = 0; J0.d = d;
        if (h.k && h.up > 0.4 && !h.hit) {
          h.hit = 1; g.cool = 7;
          if (h.k !== 2) {
            const v = h.k === 3 ? 3 : 1; g.score += v; g.combo++;
            sfx('stomp'); shake(h.k === 3 ? 4 : 2.5); burst(c[0], c[1] - 12, h.k === 3 ? 16 : 8, h.k === 3 ? GOLD : ['#eec0ff', '#b07ae0', '#ffffff'], 2.2, 20);
            pop(c[0], c[1] - 30, '+' + v, h.k === 3 ? '#ffe27a' : '#fff6d8', h.k === 3 ? 2 : 1); tone(500 + Math.min(20, g.score) * 25, 0.08, 'square', 0.08);
            if (h.k === 3) sfx('coin');
            if (g.combo > 0 && g.combo % 5 === 0) { pop(V.cx, c[1] - 44, g.combo + ' IN A ROW!', '#9be466'); tone(NOTE('C6'), 0.16, 'triangle', 0.16); }
          } else { const l = Math.min(3, g.score); g.score -= l; g.combo = 0; sfx('hurt'); sfx('powerdown'); shake(5); pop(c[0], c[1] - 30, 'OUCH! -' + l, '#ff6a5a'); }
        } else { g.cool = 15; J0.miss = 15; sfx('flap'); burst(c[0], c[1] + 2, 5, ['#c89850', '#e8c890'], 1.2, 12); }
      }
      // Jamie: leaps to the burrow, swings, then drifts home
      const H = this.home();
      if (J0.mt > 26 && J0.st > 22) { if (J0.mt === 27) { J0.fx = J0.x; J0.fy = J0.y; } const u = Math.min(1, (J0.mt - 27) / 8); J0.x = lerp(J0.fx, H[0], ease.inOutSine(u)); J0.y = lerp(J0.fy, H[1], ease.inOutSine(u)); if (u >= 1) J0.d = -1; }
      else { const u = Math.min(1, J0.mt / 4); J0.x = lerp(J0.fx, J0.tx, ease.outQuad(u)); J0.y = lerp(J0.fy, J0.ty, ease.outQuad(u)); }
      if (J0.mt === 0 && J0.x === 0) { J0.x = H[0]; J0.y = H[1]; }
      g.lives = g.score >= 30 ? 3 : g.score >= 21 ? 2 : g.score >= 12 ? 1 : 0;
      if (g.time <= 0) { g.over = true; g.coins = g.score; g.msg = 'TIME UP!'; }
    },
    critter(ctx, g, i) {
      const h = g.holes[i], c = this.pos(i), x = c[0], y = c[1];
      A.draw(ctx, 'mg_mb', x, y, {});
      if (h.k && h.up > 0) {
        const rise = Math.round(h.up * 16), blink = h.t % 50 > 44;
        const nm = h.k === 2 ? (h.hit ? 'mg_fb_sad' : blink ? 'mg_fb_blink' : 'mg_fb') : h.hit ? 'mg_gb_hit' : blink ? 'mg_gb_blink' : 'mg_gb';
        const cv = A.get(nm, h.k === 3 ? 'mg_gold' : ''), sh = h.hit && h.hit < 8 ? Math.round(Math.sin(h.hit * 2) * 1.5) : 0;
        ctx.drawImage(cv, 0, 0, 22, rise, x - 11 + sh, y + 2 - rise, 22, rise);
        if (h.k === 3 && !h.hit && S.t % 12 < 4) A.draw(ctx, 'mg_spark2', x + 9, y - rise + 2, {});
        if (h.hit && h.hit < 16) A.draw(ctx, 'mg_bonk', x + (h.hit % 4 < 2 ? -1 : 1), y - rise - 4 - (h.hit >> 1), {});
      }
      A.draw(ctx, 'mg_mf', x, y, {});
      // arrow sign
      const px = x + (i === 3 ? -25 : 25), py = y + 10, on = g.j.d === i && g.j.st < 8;
      A.draw(ctx, 'mg_post', px, py, {});
      text(ctx, arrowGlyph[i], px - 2, py - 13, { color: on ? '#e8343c' : OUT, outline: null });
    },
    lawn(ctx) {
      const top = Math.max(30, this.pos(0)[1] - 27), vw = V.vw, vh = V.vh;
      // mown stripes
      for (let x = 0, k = 0; x < vw; x += 24, k++) { ctx.fillStyle = k % 2 ? '#5cbc48' : '#66c652'; ctx.fillRect(x, top, 24, vh - top); }
      ctx.fillStyle = '#4ca83c'; ctx.fillRect(0, top, vw, 3);
      ctx.fillStyle = 'rgba(42,22,49,0.18)'; ctx.fillRect(0, top + 3, vw, 2);
      for (let x = -((vw >> 1) % 16) - 16; x < vw; x += 16) A.draw(ctx, 'mg_fence', x, top + 2, {});
      for (let i = 0; i < 9; i++) { // bushes in front of the fence
        const bx = Math.round((i + 0.5) * vw / 9 + ((i * 29) % 17) - 8); if (Math.abs(bx - V.cx) < 30) continue;
        const by = top + 4, r = 7 + (i % 3);
        ctx.fillStyle = OUT; J.pxDisc(ctx, bx - r + 2, by, r - 1); J.pxDisc(ctx, bx + r - 3, by + 1, r - 2); J.pxDisc(ctx, bx, by - 3, r);
        ctx.fillStyle = '#2e8a3e'; J.pxDisc(ctx, bx - r + 2, by, r - 2); J.pxDisc(ctx, bx + r - 3, by + 1, r - 3); J.pxDisc(ctx, bx, by - 3, r - 1);
        ctx.fillStyle = '#4cb43a'; J.pxDisc(ctx, bx - 2, by - 5, r - 4); ctx.fillStyle = '#8ee060'; ctx.fillRect(bx - 4, by - 8 - (r - 7), 3, 1);
      }
      ctx.fillStyle = 'rgba(30,80,40,0.25)'; ctx.fillRect(0, vh - 8, vw, 8); ctx.fillRect(0, vh - 3, vw, 3);
      // tufts and flowers (fixed spots)
      for (let i = 0; i < 26; i++) {
        const x = (i * 71 + 23) % vw, y = top + 12 + ((i * 37) % Math.max(10, vh - top - 16));
        if (Math.abs(x - V.cx) < 130 && Math.abs(y - (V.cy + 10)) < 64) continue;
        A.draw(ctx, i % 3 ? 'mg_tuft' : 'mg_flower', x, y, { variant: i % 4 === 0 ? 'mg_fl2' : '' });
      }
    },
    draw(ctx, g) {
      J.bg.draw(ctx, 'meadow', S.t * 0.15, 0, 0, S.t / 60);
      this.lawn(ctx); bunting(ctx);
      const J0 = g.j, H = this.home(); if (!J0.x) { J0.x = H[0]; J0.y = H[1]; }
      const over = S.phase === 'finish' || S.phase === 'result', swing = J0.d >= 0 && J0.mt < 20, moving = J0.mt < 4;
      // draw in depth order: things higher on screen first
      const order = [0, 3, 1, 2];
      let jDrawn = false;
      const drawJ = () => {
        jDrawn = true;
        shadow(ctx, J0.x, Math.round(J0.y), 14);
        if (moving) for (let k = 1; k <= 2; k++) { const u = Math.max(0, Math.min(1, (J0.mt - k) / 4)); J.drawJamie(ctx, 'dash', Math.round(lerp(J0.fx, J0.tx, ease.outQuad(u))), Math.round(lerp(J0.fy, J0.ty, ease.outQuad(u))), { flip: J0.face < 0, sil: '#fff6d8', alpha: 0.25 * (3 - k) }); }
        const jx = Math.round(J0.x), jy = Math.round(J0.y);
        if (over) { jam(ctx, g.lives ? 'win' : 'sad', jx, jy - (g.lives ? Math.abs(Math.round(Math.sin(S.t * 0.25) * 4)) : 0), false); return; }
        if (swing && !moving) {
          const down = J0.mt < 12;
          jam(ctx, J0.miss ? 'skid' : down ? 'throw' : 'hold', jx, jy, J0.face < 0, { sy: J0.mt < 7 ? 0.85 : 1 });
          if (down) A.draw(ctx, 'mg_mallet_dn', jx + J0.face * 5, jy - 13, { flip: J0.face < 0 });
          else A.draw(ctx, 'mg_mallet_up', jx + J0.face, jy - 24, { flip: J0.face < 0 });
        } else if (moving) { jam(ctx, 'jump', jx, jy - Math.round(Math.sin(Math.min(1, J0.mt / 4) * Math.PI) * 6), J0.face < 0); A.draw(ctx, 'mg_mallet_up', jx + J0.face, jy - 24, { flip: J0.face < 0 }); }
        else { const bob = Math.round(Math.sin(S.t * 0.2)); jam(ctx, 'hold', jx, jy, J0.face < 0); A.draw(ctx, 'mg_mallet_up', jx + J0.face, jy - 24 + bob, { flip: J0.face < 0 }); }
      };
      for (const i of order) { if (!jDrawn && J0.y < this.pos(i)[1] + 2) drawJ(); this.critter(ctx, g, i); }
      if (!jDrawn) drawJ();
    },
  };

  // ---------------------------------------------------------------- 6
  const DRUMV = ['', 'mg_d_blue', 'mg_d_green', 'mg_d_purple'], DRUMN = ['C5', 'E5', 'G5', 'C6'], DRUMC = ['#ff8a6a', '#8ee0ff', '#b8f06a', '#d6a8ff'];
  const D_START = 4, D_END = 10;
  GAMES[6] = {
    name: 'ECHO DRUMS', how: () => ['LISTEN TO THE BEAT, THEN PLAY IT BACK', 'WITH THE ' + PAD() + '. IT GROWS EACH ROUND!'],
    init(g) { g.seq = []; for (let i = 0; i < D_END; i++) { let d; do d = (Math.random() * 4) | 0; while (i > 1 && d === g.seq[i - 1] && d === g.seq[i - 2]); g.seq.push(d); } g.len = D_START; g.best = 0; g.state = 'show'; g.st = -10; g.idx = 0; g.strikes = 0; g.hit = [0, 0, 0, 0]; g.lives = 0; g.coins = 0; g.jd = -1; g.jt = 99; g.cheer = 0; },
    status: (g) => (g.state === 'input' ? 'YOUR TURN ' + g.idx + '/' + g.len : 'LISTEN: ' + g.len + ' BEATS'),
    pos(i) { const dx = Math.min(78, V.cx - 54), dy = clamp(Math.round((V.gy - 44) / 2) - 8, 30, 44), cy = V.cy + 20; return [[V.cx, cy - dy], [V.cx + dx, cy], [V.cx, cy + dy], [V.cx - dx, cy]][i]; },
    beat(g, d, vol = 0.3) { g.hit[d] = 14; tone(NOTE(DRUMN[d]), 0.3, 'triangle', vol); tone(NOTE(DRUMN[d]) / 2, 0.12, 'sine', vol, 60); const c = this.pos(d); burst(c[0], c[1] - 20, 5, [DRUMC[d], '#ffffff'], 1.6, 14); },
    grade(g) { g.lives = g.best >= D_END ? 3 : g.best >= 8 ? 2 : g.best >= 6 ? 1 : 0; g.coins = g.best * 2; },
    update(g) {
      g.st++; g.jt++; if (g.cheer > 0) g.cheer--;
      for (let i = 0; i < 4; i++) if (g.hit[i] > 0) g.hit[i]--;
      if (g.state === 'show') {
        const N = Math.max(15, 25 - (g.len - D_START) * 2), k = (g.st - 20) / N;
        if (g.st >= 20 && Number.isInteger(k) && k < g.len) this.beat(g, g.seq[k]);
        if (g.st > 20 + (g.len - 1) * N + 18) { g.state = 'input'; g.idx = 0; g.st = 0; I.taps.length = 0; }
      } else if (g.state === 'input') {
        const d = dirPressed((i) => this.pos(i));
        if (d >= 0) {
          g.jd = d; g.jt = 0; g.st = 0;
          if (d === g.seq[g.idx]) {
            this.beat(g, d, 0.36); g.idx++;
            if (g.idx === g.len) {
              g.best = g.len; this.grade(g); g.len++; g.cheer = 40; sfx('coin');
              pop(V.cx, this.pos(0)[1] - 30, g.best >= D_END ? 'MAESTRO!' : J.pick(['GREAT!', 'NICE!', 'GROOVY!', 'ROCKIN!']), '#ffe27a');
              burst(V.cx, this.pos(0)[1] + 20, 14, GOLD, 2.4, 26);
              if (g.best >= D_END) { g.over = true; g.msg = 'MAESTRO!'; } else { g.state = 'gap'; g.st = 0; }
            }
          } else this.wrong(g, d);
        } else if (g.st > 240) this.wrong(g, -1);
      } else if (g.state === 'gap') { if (g.st > 36) { g.state = 'show'; g.st = 0; } }
    },
    stage(rx, ry) {
      const k = rx + '|' + ry; if (this.sc && this.sc.k === k) return this.sc.c;
      const c = J.makeCanvas(rx * 2 + 2, ry * 2 + 10), x = c.ctx, cx = rx + 1, cy = ry + 1;
      const inE = (px, py, oy = 0) => ((px + 0.5 - cx) / rx) ** 2 + ((py + 0.5 - cy - oy) / ry) ** 2 <= 1;
      for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) {
        const top = inE(px, py), side = !top && inE(px, py, 7) && py > cy;
        if (!top && !side) { if (inE(px, py - 1, 7) || inE(px, py - 1) || inE(px - 1, py) || inE(px + 1, py)) { x.fillStyle = OUT; x.fillRect(px, py, 1, 1); } continue; }
        let col;
        if (side) col = py - cy - Math.sqrt(Math.max(0, 1 - ((px + 0.5 - cx) / rx) ** 2)) * ry > 5 ? '#6e4430' : (px < cx - rx * 0.6 ? '#c0702c' : '#9a5a34');
        else { const row = Math.floor(py / 6); col = py % 6 === 5 ? '#6e4430' : (px + row * 23) % 47 === 0 ? '#6e4430' : row % 2 ? '#a86a3a' : '#b87a44'; if (!inE(px, py + 2) || !inE(px - 2, py) || !inE(px + 2, py)) col = '#ffb26a'; }
        x.fillStyle = col; x.fillRect(px, py, 1, 1);
      }
      for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) { if (inE(px, py) && !inE(px, py + 1) && !inE(px, py + 1, 7)) { x.fillStyle = OUT; x.fillRect(px, py, 1, 1); } }
      this.sc = { k, c }; return c;
    },
    wrong(g, d) { if (d >= 0) g.hit[d] = 14; tone(110, 0.4, 'sawtooth', 0.2, 70); sfx('bump'); shake(4); g.strikes++; if (g.strikes >= 2) { this.grade(g); g.over = true; g.msg = 'OFF BEAT!'; } else { pop(V.cx, this.pos(0)[1] - 30, 'OOPS! LISTEN AGAIN', '#ff8a6a'); g.state = 'gap'; g.st = -20; } },
    draw(ctx, g) {
      J.bg.draw(ctx, 'cave', S.t * 0.1, 0, 0, S.t / 60);
      const t = S.t, vw = V.vw, gy = V.gy, listen = g.state !== 'input', over = S.phase === 'finish' || S.phase === 'result';
      // a round plank stage (prerendered once per size)
      const P0 = this.pos(0), P1 = this.pos(1), rx = P1[0] - V.cx + 30, ry = Math.round((this.pos(2)[1] - P0[1]) / 2) + 14, scy = Math.round((P0[1] + this.pos(2)[1]) / 2) - 4;
      ctx.drawImage(this.stage(rx, ry), V.cx - rx - 1, scy - ry - 1);
      // spotlights: pixel-stepped cones from the top corners onto the stage
      const lit = g.hit.indexOf(Math.max(...g.hit)), aim = g.hit[lit] > 0 ? this.pos(lit) : [V.cx, V.cy + 20];
      for (const sx of [14, vw - 14]) {
        const ty = aim[1] + 4, n = Math.max(1, ty - 8);
        ctx.fillStyle = g.hit[lit] > 0 ? 'rgba(255,240,180,0.10)' : 'rgba(200,220,255,0.06)';
        for (let y = 8; y < ty; y += 2) { const u = (y - 8) / n, cx = lerp(sx, aim[0], u), w = 3 + u * 26; ctx.fillRect(Math.round(cx - w / 2), y, Math.round(w), 2); }
        ctx.fillStyle = OUT; ctx.fillRect(sx - 5, 4, 10, 7); ctx.fillStyle = '#5c5c80'; ctx.fillRect(sx - 4, 5, 8, 5); ctx.fillStyle = '#fff6c0'; ctx.fillRect(sx - 3, 9, 6, 1);
      }
      const drum = (i) => {
        const c = this.pos(i), h = g.hit[i], on = h > 0, sq = on && h > 9 ? 0.86 : 1;
        if (on) { ctx.globalAlpha = 0.35 * (h / 14); ctx.fillStyle = DRUMC[i]; J.pxDisc(ctx, c[0], c[1] - 10, 22); ctx.globalAlpha = 1; }
        shadow(ctx, c[0], c[1], 26);
        A.draw(ctx, on && h > 5 ? 'mg_drumB_hit' : 'mg_drumB', c[0], c[1], { variant: DRUMV[i], sy: sq, sx: 2 - sq });
        text(ctx, arrowGlyph[i], c[0] - 2, c[1] - 1, { color: on ? '#ffffff' : DRUMC[i] });
        if (on) A.draw(ctx, 'mg_note', c[0] + 14, c[1] - 24 - (14 - h), { alpha: Math.min(1, h / 6) });
      };
      drum(0); drum(3); drum(1);
      // Jamie in the middle of the kit
      const c0 = this.pos(1), jy = c0[1] + 4, act = g.jt < 10;
      shadow(ctx, V.cx, jy, 14);
      const pose = over ? (g.lives ? 'win' : 'sad') : g.cheer > 0 ? 'win' : act ? (g.jd === 0 ? 'lookup' : g.jd === 2 ? 'crouch' : 'throw') : listen ? (Math.floor(t / 15) % 2 ? 'idle' : 'idle2') : 'hold';
      jam(ctx, pose, V.cx, jy - (g.cheer > 0 || (over && g.lives) ? Math.abs(Math.round(Math.sin(t * 0.3) * 3)) : 0), act && g.jd === 3);
      drum(2);
      // the frog bandleader conducts from a crate while the pattern plays
      const fx = this.pos(3)[0] - 6, fy = this.pos(0)[1] + 2;
      if (fx > 16) {
        ctx.fillStyle = OUT; ctx.fillRect(fx - 11, fy - 1, 22, 9); ctx.fillStyle = '#c0702c'; ctx.fillRect(fx - 10, fy, 20, 7); ctx.fillStyle = '#ffb26a'; ctx.fillRect(fx - 10, fy, 20, 1);
        const wave = listen && g.state === 'show' && g.st > 14, hop = wave && g.hit.some((h) => h > 9) ? 2 : 0;
        A.draw(ctx, g.state === 'input' ? 'mg_frog' : hop ? 'mg_frog_up' : 'mg_frog', fx, fy - hop, {});
        const ba = wave ? Math.sin(t * 0.35) * 0.9 : -0.6, bx = fx + 7, by = fy - 7 - hop;
        ctx.fillStyle = OUT; for (let k = 0; k < 9; k++) ctx.fillRect(Math.round(bx + Math.cos(ba - 1.2) * k) - 1, Math.round(by + Math.sin(ba - 1.2) * k) - 1, 3, 3);
        ctx.fillStyle = '#ffffff'; for (let k = 0; k < 9; k++) ctx.fillRect(Math.round(bx + Math.cos(ba - 1.2) * k), Math.round(by + Math.sin(ba - 1.2) * k), 1, 1);
        if (g.state === 'input' && t % 40 < 30) { const s = 'GO!'; text(ctx, s, fx, fy - 26, { align: 'center', color: '#9be466' }); }
      }
    },
  };

  // ---------------------------------------------------------------- 7
  const CUPR = [[6, 18], [10, 13], [14, 9]];
  GAMES[7] = {
    name: 'SHELL SHUFFLE', how: () => ['KEEP YOUR EYE ON THE GEM! THEN ' + PAD(), 'LEFT/RIGHT AND ' + BTN() + ' TO PICK A CUP.'],
    init(g) { g.round = 0; g.lives = 0; g.coins = 0; g.cups = [0, 1, 2].map((i) => ({ slot: i, x: i, z: 0, lift: 0 })); g.gem = 1; g.cur = 1; this.begin(g); },
    begin(g) { g.gem = (Math.random() * 3) | 0; g.state = 'show'; g.st = 0; g.n = 0; g.sw = null; g.pick = -1; for (const c of g.cups) { c.x = c.slot; c.lift = 0; c.z = 0; } },
    status: (g) => 'ROUND ' + Math.min(3, g.round + 1) + '/3',
    sx: (x) => V.cx + (x - 1) * Math.min(58, (V.vw - 90) / 3),
    ty: () => V.gy - 20,
    update(g) {
      g.st++;
      const R = CUPR[g.round], gemCup = g.cups[g.gem];
      if (g.state === 'show') {
        gemCup.lift = g.st < 14 ? ease.outQuad(g.st / 14) : g.st < 54 ? 1 : Math.max(0, 1 - (g.st - 54) / 10);
        if (g.st === 1) sfx('select'); if (g.st === 64) sfx('land');
        if (g.st > 74) { g.state = 'mix'; g.st = 0; }
      } else if (g.state === 'mix') {
        if (!g.sw) { let a = (Math.random() * 3) | 0, b = (a + 1 + ((Math.random() * 2) | 0)) % 3; if (g.last && g.last[0] === a && g.last[1] === b) b = 3 - a - b; g.last = [a, b]; const ca = g.cups.find((c) => c.slot === a), cb = g.cups.find((c) => c.slot === b); g.sw = { ca, cb, a, b, t: 0, dur: Math.max(7, Math.round(R[1] * (1.15 - 0.3 * g.n / R[0]))) }; tone(320 + g.n * 20, 0.05, 'triangle', 0.08); }
        const s = g.sw; s.t++;
        const u = Math.min(1, s.t / s.dur), e = ease.inOutSine(u), arc = Math.sin(u * Math.PI);
        s.ca.x = lerp(s.a, s.b, e); s.cb.x = lerp(s.b, s.a, e); s.ca.z = arc; s.cb.z = -arc;
        if (u >= 1) { s.ca.slot = s.b; s.cb.slot = s.a; s.ca.z = s.cb.z = 0; g.sw = null; g.n++; if (g.n >= R[0]) { g.state = 'pick'; g.st = 0; g.cur = 1; I.taps.length = 0; } }
      } else if (g.state === 'pick') {
        const p = J.input.pressed; let pick = -1;
        if (p.left && g.cur > 0) { g.cur--; sfx('move'); } if (p.right && g.cur < 2) { g.cur++; sfx('move'); }
        if ((p.jump || p.action) && g.st > 6) pick = g.cur;
        for (const t of I.taps) for (let i = 0; i < 3; i++) if (Math.abs(t.x - this.sx(i)) < 24 && Math.abs(t.y - (this.ty() - 10)) < 30) { g.cur = i; pick = i; }
        if (pick >= 0) { g.pick = pick; g.state = 'reveal'; g.st = 0; sfx('select'); }
      } else if (g.state === 'reveal') {
        const chosen = g.cups.find((c) => c.slot === g.pick), right = chosen === gemCup;
        chosen.lift = Math.min(1, g.st / 12);
        if (!right && g.st > 30) gemCup.lift = Math.min(1, (g.st - 30) / 12);
        if (g.st === 13) { const x = this.sx(chosen.x); if (right) { g.lives++; g.coins += 5; sfx('gem'); sfx('oneup'); burst(x, this.ty() - 10, 24, ['#e6fbff', '#8ee0ff', '#3a8ee8', '#ffffff'], 2.6, 32); pop(x, this.ty() - 50, 'FOUND IT!', '#8ee0ff'); shake(3); } else { sfx('bump'); tone(110, 0.3, 'sawtooth', 0.16, 70); pop(x, this.ty() - 50, 'EMPTY...', '#c8c0e0'); } }
        if (g.st > (right ? 80 : 96)) { g.round++; if (g.round >= 3) { g.over = true; g.msg = g.lives === 3 ? 'EAGLE EYE!' : 'FINISH!'; } else this.begin(g); }
      }
    },
    draw(ctx, g) {
      backdrop(ctx, 'beach', 'sand');
      const gy = V.gy, t = S.t, ty = this.ty(), tw = Math.round(this.sx(2) - this.sx(0) + 64), x0 = Math.round(V.cx - tw / 2);
      // booth: posts and a scalloped striped awning
      const ay = Math.max(32, ty - 74);
      for (const px of [x0 + 2, x0 + tw - 6]) { ctx.fillStyle = OUT; ctx.fillRect(px - 1, ay, 6, ty - ay); ctx.fillStyle = '#fff6d8'; ctx.fillRect(px, ay, 4, ty - ay); ctx.fillStyle = '#e8c890'; ctx.fillRect(px + 3, ay, 1, ty - ay); }
      awning(ctx, x0 - 6, ay - 4, tw + 12, '#e8343c', '#fff6d8', t);
      // the frog dealer behind the right end of the counter
      const fx = x0 + tw + 20, mixing = g.state === 'mix';
      if (fx < V.vw - 8) { shadow(ctx, fx, gy, 20); A.draw(ctx, g.state === 'reveal' && g.st > 13 && g.cups.find((c) => c.slot === g.pick) !== g.cups[g.gem] ? 'mg_frog_up' : mixing && t % 10 < 5 ? 'mg_fb_blink' : 'mg_fb', fx, gy - (mixing ? (t >> 2) % 2 : 0), { flip: true }); }
      // the counter
      ctx.fillStyle = OUT; ctx.fillRect(x0 - 1, ty - 1, tw + 2, 18); ctx.fillStyle = '#fff6d8'; ctx.fillRect(x0, ty, tw, 5); ctx.fillStyle = '#ffffff'; ctx.fillRect(x0, ty, tw, 1);
      for (let x = 0; x < tw; x += 12) { ctx.fillStyle = (x / 12) % 2 ? '#3a8ee8' : '#fff6d8'; ctx.fillRect(x0 + x, ty + 5, Math.min(12, tw - x), 11); }
      ctx.fillStyle = 'rgba(42,22,49,0.22)'; ctx.fillRect(x0, ty + 5, tw, 2); ctx.fillRect(x0, ty + 13, tw, 3);
      ctx.fillStyle = OUT; ctx.fillRect(x0 + 6, ty + 17, 5, gy - ty - 17); ctx.fillRect(x0 + tw - 11, ty + 17, 5, gy - ty - 17);
      const gemCup = g.cups[g.gem];
      const order = g.cups.slice().sort((a, b) => a.z - b.z);
      for (const c of order) {
        const x = Math.round(this.sx(c.x)), y = ty + 3 + Math.round(c.z * 4);
        if (c === gemCup && c.lift > 0) { A.draw(ctx, 'gem' + (t % 20 < 10 ? 0 : 1), x, ty + 2, {}); if (t % 10 < 5) A.draw(ctx, 'mg_spark2', x + 7, ty - 12, {}); }
        ctx.fillStyle = 'rgba(42,22,49,0.3)'; ctx.fillRect(x - 10, ty + 2, 20, 2);
        A.draw(ctx, 'mg_cup', x, y - Math.round(c.lift * 18), { sy: g.sw && (c === g.sw.ca || c === g.sw.cb) ? 1 + Math.abs(c.z) * 0.06 : 1 });
      }
      if (g.state === 'pick') { const x = this.sx(g.cur); text(ctx, '_', x - 2, ty - 32 + Math.round(Math.sin(t * 0.25) * 2), { color: '#ffe27a' }); }
      const msg = g.state === 'pick' ? 'WHICH CUP?' : g.state === 'mix' ? 'WATCH...' : '';
      if (msg) text(ctx, msg, V.cx, ay + 14, { align: 'center', color: '#fff6d8' });
      // Jamie at the side
      const jx = x0 - 18; if (jx > 12) { shadow(ctx, jx, gy, 14); const res = g.state === 'reveal' && g.st > 13; jam(ctx, res ? (g.cups.find((c) => c.slot === g.pick) === gemCup ? 'win' : 'sad') : g.state === 'pick' ? 'lookup' : 'idle', jx, gy - (res && g.cups.find((c) => c.slot === g.pick) === gemCup ? Math.abs(Math.round(Math.sin(t * 0.3) * 3)) : 0), false); }
    },
  };

  // ---------------------------------------------------------------- 8
  GAMES[8] = {
    name: 'JUMP ROPE', how: () => [VERB() + ' ' + BTN() + ' TO HOP AS THE ROPE SWINGS UNDER.', 'IT SPEEDS UP AND SLOWS DOWN. REACH 20!'],
    init(g) { g.th = Math.PI; g.per = 100; g.tgt = 74; g.count = 0; g.hearts = 3; g.y = 0; g.vy = 0; g.since = 0; g.change = 3; g.state = 'spin'; g.st = 0; g.lives = 0; g.coins = 0; g.land = 0; g.safe = true; g.trail = []; },
    status: (g) => '@'.repeat(g.hearts) + ' HOPS ' + g.count + '/20',
    geo() { const half = Math.min(64, V.cx - 40); return { half, hy: V.gy - 12, ax: V.cx - half + 12, bx: V.cx + half - 12 }; },
    update(g) {
      g.st++; if (g.land > 0) g.land--;
      if (I.btn && g.y === 0 && g.state === 'spin') { g.vy = 3.1; sfx('jump'); }
      if (g.y > 0 || g.vy > 0) { g.y += g.vy; g.vy -= 0.34; if (g.y <= 0) { g.y = 0; g.vy = 0; g.land = 5; } }
      g.trail.unshift(g.th); if (g.trail.length > 4) g.trail.pop();
      if (g.state === 'trip') { if (g.st > 54) { if (g.hearts <= 0) { g.over = true; g.msg = 'TANGLED!'; g.coins = g.count; } else { g.state = 'spin'; g.th = Math.PI * 0.4; g.per = g.tgt = Math.max(g.per, 62); g.since = 0; g.safe = true; } } return; }
      g.per = J.approach(g.per, g.tgt, 0.35);
      const prev = g.th; g.th += TAU / g.per;
      if (prev < Math.PI && g.th >= Math.PI) tone(220 + (80 - g.per) * 6, 0.05, 'triangle', 0.06);
      // the rope sweeps the ground around th = 0 (mod TAU): be in the air for the whole pass
      // contact zone: the rope is under Jamie for 4.5 frames either side of the bottom at any tempo
      const hw = 4.5 * TAU / g.per, near = g.th > TAU - hw || g.th < hw || g.th >= TAU;
      if (near && g.y < 3) g.safe = false;
      if (near && g.th >= TAU - hw && prev < TAU - hw) sfx('flap');
      if (g.th >= TAU) g.th -= TAU;
      if (prev < 0.4 && g.th >= 0.4 && g.th < 1) {
        if (g.safe) {
          g.count++; g.since++; tone(NOTE('C5') * Math.pow(2, Math.min(24, g.count) / 12), 0.12, 'triangle', 0.2); pop(V.cx, V.gy - 54, g.count, g.count >= 13 ? '#ffe27a' : '#fff6d8', g.count % 5 === 0 ? 2 : 1);
          if (g.count % 5 === 0) { sfx('coin'); burst(V.cx, V.gy - 40, 10, GOLD, 2, 22); }
          if (g.since >= g.change) { const pool = g.count < 5 ? [74, 60] : g.count < 10 ? [62, 50, 80] : g.count < 15 ? [52, 44, 74] : [44, 38, 68]; let n; do n = J.pick(pool); while (n === g.tgt); g.tgt = n; g.since = 0; g.change = 2 + ((Math.random() * 3) | 0); }
          if (g.count >= 20) { g.over = true; g.msg = 'TWENTY!'; g.coins = 25; sfx('powerup'); burst(V.cx, V.gy - 30, 30, GOLD, 3, 40); }
        } else { g.hearts--; g.state = 'trip'; g.st = 0; sfx('hurt'); shake(5); pop(V.cx, V.gy - 54, 'TRIPPED!', '#ff6a5a'); }
        g.safe = true;
      }
      g.lives = g.count >= 20 ? 3 : g.count >= 13 ? 2 : g.count >= 7 ? 1 : 0;
      if (g.over && !g.coins) g.coins = g.count;
    },
    // rope point u (0..1 along the rope) for angle th: a bowed loop seen from the side
    ropeY(G, th, u, trip, t, st) {
      const bow = Math.sin(u * Math.PI), c = Math.cos(th);
      return trip ? G.hy + bow * 10 + Math.sin(u * 9 + t * 0.3) * (st < 20 ? 2 : 0) : G.hy - 2 + Math.sin(th) * 0 + bow * (c > 0 ? c * 12 : c * 46);
    },
    rope(ctx, g, G, th, front, alpha) {
      const trip = g.state === 'trip', s = Math.sin(th);
      if (!trip && (s >= 0) !== front) return; if (trip && !front) return;
      const ex = Math.round(Math.cos(th + Math.PI / 2) * 3), ey = Math.round(Math.sin(th + Math.PI / 2) * 3);
      ctx.globalAlpha = alpha;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= 30; i++) {
        const u = i / 30, x = lerp(G.ax + ex, G.bx - ex, u), y = this.ropeY(G, th, u, trip, S.t, g.st) + (i === 0 || i === 30 ? ey : 0);
        if (pass === 0) { ctx.fillStyle = OUT; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 4, 4); } else { ctx.fillStyle = i % 4 < 2 ? '#fff6d8' : '#ff8a6a'; ctx.fillRect(Math.round(x), Math.round(y), 2, 2); }
      }
      ctx.globalAlpha = 1;
    },
    draw(ctx, g) {
      backdrop(ctx, 'snow', 'snow');
      const G = this.geo(), gy = V.gy, t = S.t, trip = g.state === 'trip', c = Math.cos(g.th), fast = g.per < 52;
      if (fast && !trip) for (let k = 2; k < g.trail.length; k += 1) this.rope(ctx, g, G, g.trail[k], false, 0.25);
      this.rope(ctx, g, G, g.th, false, 1);
      // turners: a Grumble and a frog crank the rope ends
      const bob = Math.round(-c * 1.5);
      shadow(ctx, G.ax - 12, gy, 22); shadow(ctx, G.bx + 12, gy, 22);
      A.draw(ctx, trip ? 'mg_gb_hit' : fast && t % 20 < 10 ? 'mg_gb_blink' : 'mg_gb', G.ax - 12, gy + bob, {});
      A.draw(ctx, trip ? 'mg_fb_sad' : 'mg_fb', G.bx + 12, gy + bob, { flip: true });
      for (const [hx, f] of [[G.ax, 1], [G.bx, -1]]) { // crank handles
        const ex = hx + f * Math.round(Math.cos(g.th + Math.PI / 2) * 3), ey = G.hy - 2 + Math.round(Math.sin(g.th + Math.PI / 2) * 3);
        ctx.fillStyle = OUT; ctx.fillRect(Math.min(hx - f * 6, ex) - 1, ey - 1, Math.abs(ex - (hx - f * 6)) + 3, 4); ctx.fillStyle = '#c8955a'; ctx.fillRect(Math.min(hx - f * 6, ex), ey, Math.abs(ex - (hx - f * 6)) + 1, 2);
      }
      // tempo gauge
      const hot = clamp((80 - g.per) / 42, 0, 1), gx = V.cx - 33, gyy = 32;
      if (S.phase !== 'title') {
      panel(ctx, gx - 5, gyy - 2, 76, 12, 'rgba(28,16,44,0.75)', '#8a7aa8');
      for (let i = 0; i < 6; i++) { const on = hot * 6 > i - 0.2; ctx.fillStyle = OUT; ctx.fillRect(gx + 30 + i * 6, gyy + 1, 5, 7); ctx.fillStyle = on ? ['#8ee0ff', '#8ee0ff', '#b8f06a', '#ffe27a', '#ffa04a', '#ff6a5a'][i] : '#3a2a4e'; ctx.fillRect(gx + 31 + i * 6, gyy + 2, 3, 5); }
      text(ctx, hot > 0.66 ? 'FAST' : hot < 0.3 ? 'SLOW' : 'MED', gx, gyy + 1, { color: hot > 0.66 ? '#ff8a6a' : hot < 0.3 ? '#8ee0ff' : '#ffe27a', outline: null });
      }
      // penguin fans on the snowbank
      for (let i = 0; i < 4; i++) {
        const side = i < 2 ? -1 : 1, px = Math.round(V.cx + side * (G.half + 44 + (i % 2) * 18)); if (px < 8 || px > V.vw - 8) continue;
        const cheer = g.count > 0 && g.count % 5 === 0 && g.state === 'spin' && g.th < 2.5, hop = cheer ? Math.abs(Math.round(Math.sin(t * 0.3 + i) * 4)) : 0;
        shadow(ctx, px, gy, 12); A.draw(ctx, (t >> 4) % 2 && !trip ? 'e_penguin2' : 'e_penguin1', px, gy - hop, { flip: side > 0 });
      }
      shadow(ctx, V.cx, gy, g.y > 0 ? 8 : 14);
      const over = S.phase === 'finish' || S.phase === 'result';
      jam(ctx, trip ? 'hurt' : g.y > 0 ? (g.vy > 0 ? 'jump' : 'fall') : over ? (g.lives ? 'win' : 'sad') : 'idle', V.cx, gy - Math.round(g.y), false, { scarf: g.y > 0 ? 'blow' : true, sy: g.land > 0 ? 0.8 : 1 });
      if (fast && !trip) for (let k = 2; k < g.trail.length; k += 1) this.rope(ctx, g, G, g.trail[k], true, 0.25);
      this.rope(ctx, g, G, g.th, true, 1);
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
    geo() { const top = 62, maxD = V.vh - 22 - top, jx = Math.max(26, V.cx - 98); return { jx, cy: 48, hx: jx + 34, top, maxD }; },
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
        if (g.stun > 0 || Math.abs(f.x - G.hx) > 8 || Math.abs(f.y - hy - 3) > 6) continue;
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
      g.lives = g.score >= 30 ? 3 : g.score >= 21 ? 2 : g.score >= 13 ? 1 : 0;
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
      const G = this.geo(), t = S.t, hy = Math.round(G.top + g.d);
      // depth bands: deeper sky, richer catch
      for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(40,30,110,${0.07 + i * 0.07})`; const y = Math.round(G.top + G.maxD * (0.45 + i * 0.25)); ctx.fillRect(0, y, V.vw, V.vh - y); }
      for (let i = 0; i < 5; i++) { const x = ((i * 97 - t * (0.2 + i * 0.05)) % (V.vw + 60) + V.vw + 60) % (V.vw + 60) - 30; A.draw(ctx, 'mg_cloud', Math.round(x), G.top + 24 + i * Math.round(G.maxD / 5.5), { alpha: 0.35 }); }
      bunting(ctx);
      for (const f of g.fish) { this.critter(ctx, f.k, Math.round(f.x), Math.round(f.y), f.dir, f.t); if ((f.k === 'gold' || f.k === 'chest') && f.t % 14 < 4) A.draw(ctx, 'mg_spark2', Math.round(f.x) + 5, Math.round(f.y) - 6, {}); if (f.k === 'chest') A.draw(ctx, 'mg_balloon', Math.round(f.x), Math.round(f.y) - 12, { variant: 'mg_b_gold' }); }
      // Jamie on his cloud with the rod (left of the HUD)
      const bob = Math.round(Math.sin(t * 0.04) * 1.5), jx = G.jx, jy = G.cy + 3 + bob;
      A.draw(ctx, 'mg_cloud', jx + 4, G.cy + 5 + bob, {});
      jam(ctx, g.stun > 0 ? 'hurt' : g.cast > 0 ? 'win' : g.carry ? 'throw' : 'hold', jx, jy, false, { scarf: 'blow' });
      const tipx = G.hx, tipy = jy - 26 + (g.carry ? 3 : 0);
      ctx.fillStyle = OUT; for (let k = 0; k <= 16; k++) { const u = k / 16; ctx.fillRect(Math.round(lerp(jx + 5, tipx, u)) - 1, Math.round(lerp(jy - 12, tipy, u * u * 0.3 + u * 0.7)) - 1, 3, 3); }
      ctx.fillStyle = '#c8955a'; for (let k = 0; k <= 16; k++) { const u = k / 16; ctx.fillRect(Math.round(lerp(jx + 5, tipx, u)), Math.round(lerp(jy - 12, tipy, u * u * 0.3 + u * 0.7)), 1, 1); }
      ctx.fillStyle = '#ff6a5a'; ctx.fillRect(tipx - 1, tipy - 1, 2, 2);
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
        const rw2 = 36 + F.width('WIN UP TO 3 LIVES'), rx = Math.round(V.cx - rw2 / 2);
        for (let i = 0; i < 3; i++) A.draw(ctx, 'mg_star', rx + 4 + i * 11, y + 72 + (Math.floor(t / 8) % 3 === i ? -1 : 0), {});
        text(ctx, 'WIN UP TO 3 LIVES', rx + 36, y + 64, { color: '#9be466' });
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
      for (const ch of st) { if (ch === '$') A.draw(ctx, 'coin_s', tx + 2, y + 13, {}); else text(ctx, ch, tx, y + 5, { color: ch === '@' ? '#ff4a5a' : '#fff6d8' }); tx += F.ADV; }
      const stars = clamp(g.lives | 0, 0, 3);
      const reach = def.reach && !g.over && S.phase === 'play' ? def.reach(g) : 0;
      for (let i = 0; i < 3; i++) A.draw(ctx, 'mg_star', x + w - 34 + i * 11, y + 9, { variant: i < stars ? '' : i < reach ? 'mg_dim' : 'mg_off' });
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
      const head = S.lives === 3 ? 'PERFECT!' : S.lives === 2 ? 'GREAT!' : S.lives === 1 ? 'NICE!' : 'NICE TRY!';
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
      // Jamie reacts in the corner of the card
      ctx.fillStyle = 'rgba(20,10,30,0.35)'; ctx.fillRect(x + 12, y + h - 7, 18, 2);
      jam(ctx, S.lives ? 'win' : 'sad', x + 21, y + h - 7 - (S.lives ? Math.abs(Math.round(Math.sin(t * 0.25) * 4)) : 0), false);
      if (S.shown >= S.lives && S.pt > 50 && Math.floor(t / 24) % 2 === 0) text(ctx, ui.prompt('CONTINUE'), V.cx, Math.min(vh - 9, y + h + 7), { align: 'center', color: '#fff6d8' });
    },
  };
  ui.minigame = mg;
})();
