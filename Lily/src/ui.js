/* Scenes: title, level select, power-up journal, intro card, pause, level complete, game over, ending. */
(function (L) {
'use strict';
const W = L.W, H = L.H, G = L.G, I = L.input, T = 16;
const ui = L.ui = { scene: 'boot', t: 0, hits: [], sel: 0, prev: null };
const col = { cream: '#fff6dc', gold: '#ffd452', pink: '#ff8fb0', blue: '#cfe6ff', dim: '#8a7fb0' };
function hit(x, y, w, h, fn) { ui.hits.push({ x, y, w, h, fn }); }
ui.tap = function (lx, ly) { for (let i = ui.hits.length - 1; i >= 0; i--) { const h = ui.hits[i]; if (lx >= h.x && lx <= h.x + h.w && ly >= h.y && ly <= h.y + h.h) { h.fn(); return true; } } return false; };
ui.go = function (s) { ui.scene = s; ui.t = 0; ui.sel = 0; if (s === 'title') { L.audio.music('title'); document.body.classList.add('menu'); } else if (s === 'play') document.body.classList.remove('menu'); else if (s === 'select' || s === 'journal') document.body.classList.add('menu'); L.audio.sfx('select'); };
function panel(ctx, x, y, w, h, a) { ctx.fillStyle = 'rgba(21,13,34,' + (a || 0.82) + ')'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#ffffff22'; ctx.fillRect(x, y, w, 1); ctx.fillStyle = '#6a5aa8'; ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillStyle = '#150d22'; ctx.fillRect(x - 1, y - 1, w + 2, 1); ctx.fillRect(x - 1, y + h, w + 2, 1); ctx.fillRect(x - 1, y, 1, h); ctx.fillRect(x + w, y, 1, h); }
function button(ctx, label, x, y, w, sel, fn) { ctx.fillStyle = sel ? '#ffd452' : '#3b2f66'; ctx.fillRect(x, y, w, 15); ctx.fillStyle = sel ? '#fff3a6' : '#5a4a98'; ctx.fillRect(x, y, w, 1); ctx.fillStyle = '#150d22'; ctx.fillRect(x, y + 15, w, 1); L.text(ctx, label, x + w / 2, y + 4, sel ? '#3b1c10' : '#fff6dc', { align: 'center', shadow: sel ? false : '#150d22' }); hit(x, y, w, 16, fn); }
function menuNav(n) { if (I.downP || I.rightP && false) ui.sel = (ui.sel + 1) % n; if (I.upP) ui.sel = (ui.sel + n - 1) % n; if (I.downP || I.upP) L.audio.sfx('tick'); }
// ---- backdrop scroller
function backdrop(ctx, theme, speed) { L.drawBG(ctx, L.bgFor(theme), ui.t * (speed || 0.6), 0, ui.t); }
function logo(ctx, y0, a) {
  const bob = Math.round(Math.sin(ui.t * 0.04) * 2);
  L.text(ctx, 'LEAP WORLD', W / 2, y0 + bob, '#ffe27a', { scale: 3, align: 'center', outline: true, shadow: '#3b1c4a', grad: '#ff9a34' });
  L.text(ctx, 'LILY', W / 2, y0 + 28 + bob, '#ffb0d0', { scale: 6, align: 'center', outline: true, shadow: '#3b1040', grad: '#e0568c' });
  // lily blossom dotting the i
  const P = L.art.pick.petal[(ui.t >> 4) & 3]; ctx.drawImage(P, W / 2 + 62, y0 + 18 + bob, 36, 36);
}
ui.titleDraw = function (ctx) {
  backdrop(ctx, 'meadow', 0.7);
  // ground strip
  const A = L.art.tiles, off = Math.floor(ui.t * 0.7) % T;
  for (let x = -1; x < W / T + 1; x++) { ctx.drawImage(A.solid.meadow[2][0], x * T - off, 168); for (let y = 1; y < 4; y++) ctx.drawImage(A.solid.meadow[15][1], x * T - off, 168 + y * T); }
  // Jamie runs, coins float
  const px = 70, ph = ui.t * 0.2;
  ctx.drawImage(L.jamieImg({ pose: 'run', ph, f: 0, t: ui.t, speed: 1, big: true, face: 1 }), px - 22, 168 - 52);
  for (let i = 0; i < 5; i++) { const x = ((px + 80 + i * 26 - ui.t * 0.7) % (W + 40) + W + 40) % (W + 40) - 10; ctx.drawImage(L.art.pick.coin[((ui.t >> 3) + i) & 3], x, 140 - Math.sin(ui.t * 0.06 + i) * 4); }
  const cx = ((W + 60) - (ui.t * 1.4 % (W + 160))); ctx.drawImage(L.art.en.chomplet.f[(ui.t >> 4) & 1].l, cx, 168 - 15);
  // drifting petals
  for (let i = 0; i < 14; i++) { const x = ((i * 53 - ui.t * (0.4 + (i % 3) * 0.2)) % (W + 20) + W + 20) % (W + 20), y = (i * 37 + ui.t * (0.3 + (i % 4) * 0.12) + Math.sin(ui.t * 0.03 + i) * 8) % 170; ctx.fillStyle = i % 2 ? '#ffd0dc' : '#fff'; ctx.fillRect(x, y, 2, 2); ctx.fillRect(x + 1, y + 1, 2, 1); }
  logo(ctx, 22);
  ui.hits = [];
  const items = ['PLAY', 'POWER-UP JOURNAL', L.audio.muted ? 'SOUND: OFF' : 'SOUND: ON'];
  if (!ui.menuShown) { L.text(ctx, I.touch ? 'TAP TO START' : 'PRESS JUMP TO START', W / 2, 108, col.cream, { align: 'center' }); }
  if (ui.sel === undefined) ui.sel = 0;
  // menu is shown below the logo
  const y0 = 104; items.forEach((s, i) => button(ctx, s, W / 2 - 62, y0 + i * 19, 124, ui.sel === i, () => { ui.sel = i; ui.pick(); }));
  L.text(ctx, 'AN ORIGINAL ADVENTURE  -  3 LEVEL DEMO', W / 2, H - 9, '#e8f6c8', { align: 'center', shadow: '#2a1a10' });
};
ui.pick = function () {
  if (ui.scene === 'title') { if (ui.sel === 0) ui.go('select'); else if (ui.sel === 1) { ui.prev = 'title'; ui.go('journal'); } else { L.audio.mute(!L.audio.muted); } }
};
// ---- level select
ui.selectDraw = function (ctx) {
  backdrop(ctx, 'meadow', 0.3); ctx.fillStyle = 'rgba(21,13,34,0.55)'; ctx.fillRect(0, 0, W, H);
  L.text(ctx, 'CHOOSE YOUR PATH', W / 2, 12, col.gold, { align: 'center', scale: 2, outline: true });
  ui.hits = [];
  const n = L.LEVELS.length, cw = 104, gap = 10, x0 = Math.round((W - (cw * n + gap * (n - 1))) / 2);
  L.LEVELS.forEach((lv, i) => {
    const x = x0 + i * (cw + gap), y = 38, sel = ui.sel === i, hgt = 128, lift = sel ? -3 : 0;
    panel(ctx, x, y + lift, cw, hgt, 0.9);
    if (sel) { ctx.strokeStyle = '#ffd452'; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y + lift - 0.5, cw + 1, hgt + 1); }
    // preview window
    ctx.save(); ctx.beginPath(); ctx.rect(x + 6, y + 6 + lift, cw - 12, 56); ctx.clip();
    L.drawBG(ctx, L.bgFor(lv.theme), 40 + ui.t * 0.2, 12, ui.t); ctx.restore();
    const tm = L.art.tiles; for (let k = 0; k < 6; k++) ctx.drawImage(tm.solid[lv.theme][2][k % 3], x + 6 + k * 16 - (k > 5 ? 0 : 0), y + 48 + lift, 16, 14 + 0, 0, 0, 0, 0);
    ctx.fillStyle = '#150d22'; ctx.fillRect(x + 6, y + 62 + lift, cw - 12, 1);
    L.text(ctx, lv.sub, x + cw / 2, y + 70 + lift, col.dim, { align: 'center', shadow: false });
    // name over two lines
    const words = lv.name.split(' '); L.text(ctx, words[0], x + cw / 2, y + 82 + lift, col.cream, { align: 'center' }); L.text(ctx, words.slice(1).join(' '), x + cw / 2, y + 92 + lift, col.cream, { align: 'center' });
    const sv = G.save.petals[lv.id] || [0, 0, 0]; for (let k = 0; k < 3; k++) { ctx.globalAlpha = sv[k] ? 1 : 0.3; ctx.drawImage(L.art.pick.petal[0], x + cw / 2 - 24 + k * 16, y + 104 + lift, 16, 16); } ctx.globalAlpha = 1;
    if (G.save.done[lv.id]) L.text(ctx, 'CLEARED', x + cw / 2, y + 120 + lift, '#9bff9b', { align: 'center' });
    hit(x, y, cw, hgt, () => { ui.sel = i; ui.startLevel(i, true); });
  });
  L.text(ctx, I.touch ? 'TAP A LEVEL' : 'ARROWS + JUMP', W / 2, H - 22, col.dim, { align: 'center' });
  button(ctx, 'BACK', 8, H - 24, 44, false, () => ui.go('title'));
  L.text(ctx, 'POWER-UPS ' + Object.keys(G.save.journal).length + '/' + L.POWER_ORDER.length, W - 8, H - 20, col.gold, { align: 'right' });
  hit(W - 130, H - 26, 128, 20, () => { ui.prev = 'select'; ui.go('journal'); });
};
// ---- journal
ui.journalDraw = function (ctx) {
  ctx.fillStyle = '#1a1030'; ctx.fillRect(0, 0, W, H); backdrop(ctx, 'cave', 0.2); ctx.fillStyle = 'rgba(21,13,34,0.78)'; ctx.fillRect(0, 0, W, H);
  ui.hits = [];
  L.text(ctx, 'POWER-UP JOURNAL', W / 2, 8, col.gold, { align: 'center', scale: 2, outline: true });
  const cols = 10, cw = 32, ch = 30, x0 = Math.round((W - cols * cw) / 2), y0 = 32, n = L.POWER_ORDER.length;
  if (I.leftP) ui.sel = (ui.sel + n - 1) % n; if (I.rightP) ui.sel = (ui.sel + 1) % n; if (I.upP) ui.sel = (ui.sel + n - cols) % n; if (I.downP) ui.sel = (ui.sel + cols) % n;
  L.POWER_ORDER.forEach((id, i) => {
    const cx = x0 + (i % cols) * cw, cy = y0 + Math.floor(i / cols) * (ch + 3), got = G.save.journal[id], sel = ui.sel === i;
    panel(ctx, cx + 1, cy, cw - 3, ch, sel ? 0.95 : 0.6); if (sel) { ctx.strokeStyle = '#ffd452'; ctx.strokeRect(cx + 0.5, cy - 0.5, cw - 2, ch + 1); }
    if (got) ctx.drawImage(L.art.pick.icons[id], cx + 7, cy + 5 + (sel ? Math.round(Math.sin(ui.t * 0.15) * 1) : 0)); else { L.text(ctx, '?', cx + cw / 2 - 1, cy + 11, '#4a3f78', { align: 'center', shadow: false }); }
    const k = L.POWERS[id].kind; ctx.fillStyle = { form: '#ff9a34', timed: '#58b4a8', gear: '#a98af0', instant: '#ff8fb0' }[k]; ctx.fillRect(cx + 3, cy + ch - 3, cw - 9, 1);
    hit(cx, cy, cw, ch, () => { ui.sel = i; });
  });
  const id = L.POWER_ORDER[ui.sel], d = L.POWERS[id], got = G.save.journal[id];
  panel(ctx, 20, 134, W - 40, 50, 0.9);
  L.text(ctx, got ? d.name : '???', 30, 142, col.gold);
  L.text(ctx, got ? ({ form: 'FORM', timed: 'TIMED', gear: 'GEAR', instant: 'INSTANT' }[d.kind]) : '', W - 30, 142, col.dim, { align: 'right' });
  const words = (got ? d.desc : 'NOT FOUND YET. KEEP LOOKING!').toUpperCase().split(' '); let line = '', ly = 156; for (const w of words) { if (L.textW(line + ' ' + w) > W - 70) { L.text(ctx, line, 30, ly, col.cream); ly += 10; line = w; } else line = line ? line + ' ' + w : w; } L.text(ctx, line, 30, ly, col.cream);
  L.text(ctx, 'FOUND ' + Object.keys(G.save.journal).length + ' OF ' + n, W / 2, H - 22 + 2, col.pink, { align: 'center' });
  button(ctx, 'BACK', W / 2 - 22, H - 18, 44, true, () => ui.back());
  if (I.pauseP || I.runP || I.jumpP) ui.back();
};
ui.back = function () { if (ui.prev === 'pause') { ui.scene = 'pause'; ui.t = 0; ui.sel = 0; } else ui.go(ui.prev || 'title'); };
// ---- intro card
ui.startLevel = function (i, fresh) { ui.lvIdx = i; ui.fresh = fresh; ui.scene = 'intro'; ui.t = 0; document.body.classList.add('menu'); L.audio.music(null); L.audio.sfx('select'); };
ui.introDraw = function (ctx) {
  const lv = L.LEVELS[ui.lvIdx]; ctx.fillStyle = '#0e0820'; ctx.fillRect(0, 0, W, H);
  const k = Math.min(1, ui.t / 20); ctx.save(); ctx.globalAlpha = k;
  L.drawBG(ctx, L.bgFor(lv.theme), 100 + ui.t * 0.3, 20, ui.t); ctx.fillStyle = 'rgba(14,8,32,0.55)'; ctx.fillRect(0, 0, W, H); ctx.restore();
  L.text(ctx, lv.sub, W / 2, 62, col.gold, { align: 'center', scale: 2, outline: true });
  L.text(ctx, lv.name.toUpperCase(), W / 2, 86, col.cream, { align: 'center', scale: 3, outline: true });
  L.text(ctx, lv.intro.toUpperCase(), W / 2, 124, col.blue, { align: 'center' });
  ctx.drawImage(L.jamieImg({ pose: 'walk', ph: ui.t * 0.2, f: 0, t: ui.t, speed: .5, big: false, face: 1 }), W / 2 - 22 + Math.round((ui.t % 120) * 0 ), 150 - 52 + 40);
  L.text(ctx, 'x' + Math.max(0, G.lives), W / 2 + 24, 150, col.cream);
  const fade = ui.t > 80 ? Math.min(1, (ui.t - 80) / 15) : 0; if (fade) { ctx.globalAlpha = fade; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (ui.t >= 95) { if (ui.fresh) G.startRun(ui.lvIdx); else G.loadLevel(ui.lvIdx, null); ui.go('play'); L.audio.sfx('tick'); document.body.classList.remove('menu'); }
  if (ui.t > 20 && (I.jumpP || I.pauseP) && ui.t < 78) ui.t = 78;
};
// ---- pause
ui.pauseDraw = function (ctx) {
  L.drawWorld(ctx); ctx.fillStyle = 'rgba(14,8,32,0.7)'; ctx.fillRect(0, 0, W, H); ui.hits = [];
  L.text(ctx, 'PAUSED', W / 2, 34, col.gold, { align: 'center', scale: 3, outline: true });
  const items = [['RESUME', () => ui.resume()], ['POWER-UP JOURNAL', () => { ui.prev = 'pause'; ui.scene = 'journal'; ui.t = 0; ui.sel = 0; }], ['AUTO-RUN: ' + (G.autorun ? 'ON' : 'OFF'), () => { G.autorun = !G.autorun; }], [L.audio.muted ? 'SOUND: OFF' : 'SOUND: ON', () => L.audio.mute(!L.audio.muted)], ['RESTART LEVEL', () => { ui.startLevel(G.lv.idx, true); }], ['QUIT TO MAP', () => { L.audio.music(null); ui.go('select'); }]];
  menuNav(items.length);
  items.forEach((it, i) => button(ctx, it[0], W / 2 - 66, 62 + i * 19, 132, ui.sel === i, () => { ui.sel = i; it[1](); }));
  if (I.jumpP) items[ui.sel][1](); if (I.pauseP) ui.resume();
};
ui.resume = function () { ui.scene = 'play'; document.body.classList.remove('menu'); L.audio.duck(1); L.audio.sfx('pause'); };
ui.pause = function () { ui.scene = 'pause'; ui.t = 0; ui.sel = 0; document.body.classList.add('menu'); L.audio.sfx('pause'); L.audio.duck(0.4); };
// ---- complete
ui.complete = function () { ui.scene = 'complete'; ui.t = 0; const lv = G.lv; G.save.done[lv.id] = 1; const best = G.save.best[lv.id]; const sec = Math.floor(G.frames / 60); if (!best || sec < best) G.save.best[lv.id] = sec; G.persist(); document.body.classList.add('menu'); L.audio.sfx('fanfare'); ui.tally = { coins: 0, petals: G.petals.filter(Boolean).length, secs: sec, bonus: Math.max(0, (lv.par - sec)) * 20, sd: 0 }; G.score += ui.tally.bonus; };
ui.completeDraw = function (ctx) {
  L.drawWorld(ctx); ctx.fillStyle = 'rgba(14,8,32,0.78)'; ctx.fillRect(0, 0, W, H); ui.hits = [];
  const lv = G.lv, tl = ui.tally, show = i => ui.t > 20 + i * 16;
  L.text(ctx, 'LEVEL CLEAR!', W / 2, 20, col.gold, { align: 'center', scale: 3, outline: true });
  L.text(ctx, lv.name.toUpperCase(), W / 2, 48, col.cream, { align: 'center' });
  const rows = [['COINS', 'x' + G.coins], ['LILY PETALS', tl.petals + '/3'], ['TIME', Math.floor(tl.secs / 60) + ':' + String(tl.secs % 60).padStart(2, '0') + (G.save.best[lv.id] === tl.secs ? '  BEST!' : '')], ['TIME BONUS', '+' + tl.bonus], ['SCORE', String(G.score).padStart(7, '0')]];
  panel(ctx, 80, 62, W - 160, 88, 0.85);
  rows.forEach((r, i) => { if (!show(i)) return; const y = 72 + i * 15; L.text(ctx, r[0], 94, y, col.blue); if (r[0] === 'LILY PETALS') { for (let k = 0; k < 3; k++) { ctx.globalAlpha = G.petals[k] ? 1 : 0.3; ctx.drawImage(L.art.pick.petal[0], W - 130 + k * 16 + 8, y - 5, 14, 14); } ctx.globalAlpha = 1; } else L.text(ctx, r[1], W - 94, y, col.cream, { align: 'right' }); });
  const last = lv.idx >= L.LEVELS.length - 1;
  if (ui.t > 110) { ui.sel = 0; button(ctx, last ? 'BACK TO MAP' : 'NEXT LEVEL', W / 2 - 50, 162, 100, true, () => ui.nextAfter()); if (I.jumpP || I.pauseP) ui.nextAfter(); }
};
ui.nextAfter = function () { const i = G.lv.idx; if (i >= L.LEVELS.length - 1) ui.go('select'); else ui.startLevel(i + 1, false); };
// ---- game over
ui.gameover = function () { ui.scene = 'gameover'; ui.t = 0; document.body.classList.add('menu'); };
ui.gameoverDraw = function (ctx) {
  L.drawWorld(ctx); ctx.fillStyle = 'rgba(40,6,20,' + Math.min(0.85, ui.t / 40) + ')'; ctx.fillRect(0, 0, W, H); ui.hits = [];
  L.text(ctx, 'GAME OVER', W / 2, 52, '#ff6a52', { align: 'center', scale: 4, outline: true });
  L.text(ctx, 'LILY IS STILL WAITING...', W / 2, 92, col.cream, { align: 'center' });
  if (ui.t > 30) { menuNav(2); button(ctx, 'TRY AGAIN', W / 2 - 50, 112, 100, ui.sel === 0, () => ui.startLevel(G.lv.idx, true)); button(ctx, 'QUIT TO MAP', W / 2 - 50, 133, 100, ui.sel === 1, () => ui.go('select')); if (I.jumpP) { ui.sel === 0 ? ui.startLevel(G.lv.idx, true) : ui.go('select'); } }
};
// ---- ending
ui.endingDraw = function (ctx) {
  const lily = G.ents.find(e => e.k === 'captive'), p = G.p;
  if (G.endT === undefined) G.endT = 0; G.endT++;
  if (lily && G.endT < 200) { lily.free = true; const tx = p.x + 18; if (lily.x < tx - 14 || lily.x > tx + 14) lily.x += Math.sign(tx - lily.x) * 0.9; }
  p.vx = 0; p.face = lily && lily.x < p.x ? -1 : 1;
  L.drawWorld(ctx);
  if (G.endT > 70 && G.endT % 14 === 0) G.fx.push({ x: p.x + 4 + Math.random() * 20, y: p.y - 6, vx: (Math.random() - 0.5) * 0.6, vy: -0.7, life: 70, t: 0, c: '#ff8fb0', s: 3, g: -0.002, k: 'spark' });
  if (G.endT > 150) { const a = Math.min(0.82, (G.endT - 150) / 60); ctx.fillStyle = 'rgba(14,8,32,' + a + ')'; ctx.fillRect(0, 0, W, H); }
  ui.hits = [];
  if (G.endT > 200) {
    L.text(ctx, 'YOU FOUND LILY!', W / 2, 26, col.pink, { align: 'center', scale: 3, outline: true });
    L.text(ctx, 'JAMIE AND LILY ARE TOGETHER AGAIN.', W / 2, 58, col.cream, { align: 'center' });
    const pet = [1, 2, 3].reduce((a, id) => a + (G.save.petals[id] || [0, 0, 0]).reduce((x, y) => x + y, 0), 0);
    L.text(ctx, 'LILY PETALS  ' + pet + '/9', W / 2, 86, col.gold, { align: 'center' }); L.text(ctx, 'POWER-UPS  ' + Object.keys(G.save.journal).length + '/' + L.POWER_ORDER.length, W / 2, 98, col.gold, { align: 'center' }); L.text(ctx, 'SCORE  ' + String(G.score).padStart(7, '0'), W / 2, 110, col.gold, { align: 'center' });
    L.text(ctx, 'THANKS FOR PLAYING THE DEMO!', W / 2, 134, col.blue, { align: 'center' });
    button(ctx, 'TITLE', W / 2 - 40, 156, 80, true, () => { ui.go('title'); }); if (I.jumpP || I.pauseP) ui.go('title');
  }
};
// ---- orchestrator
ui.update = function () {
  ui.t++;
  const s = ui.scene;
  if (s === 'title') { menuNav(3); if (I.jumpP) { ui.menuShown = true; ui.pick(); } }
  else if (s === 'select') { const n = L.LEVELS.length; if (I.rightP) ui.sel = (ui.sel + 1) % n; if (I.leftP) ui.sel = (ui.sel + n - 1) % n; if (I.jumpP) ui.startLevel(ui.sel, true); if (I.pauseP || I.runP) ui.go('title'); }
  else if (s === 'play') {
    if (I.pauseP) ui.pause();
    else {
      G.step();
      if (G.state === 'clear' && G.p.clear > 150) { G.clearT++; ui.complete(); }
    }
  }
};
ui.draw = function (ctx) {
  const s = ui.scene;
  if (s === 'title') ui.titleDraw(ctx); else if (s === 'select') ui.selectDraw(ctx); else if (s === 'journal') ui.journalDraw(ctx); else if (s === 'intro') ui.introDraw(ctx);
  else if (s === 'play') { if (G.state === 'ending') ui.endingDraw(ctx); else L.drawWorld(ctx); } else if (s === 'pause') ui.pauseDraw(ctx); else if (s === 'complete') ui.completeDraw(ctx); else if (s === 'gameover') ui.gameoverDraw(ctx);
};
})(window.LILY = window.LILY || {});
