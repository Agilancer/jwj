'use strict';
/* UI: HUD, title, world map, intro cards, pause, results, game over, ending. */
(() => {
  const F = J.font;
  const A = J.art;
  const OUT = '#2a1631';
  const ui = {};
  J.ui = ui;

  const text = (ctx, s, x, y, o = {}) => F.draw(ctx, s, Math.round(x), Math.round(y), Object.assign({ color: '#fff6d8', outline: OUT }, o));
  ui.text = text;
  const panel = (ctx, x, y, w, h, fill = 'rgba(28,16,44,0.86)', edge = '#fff6d8') => {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = OUT; ctx.fillRect(x - 2, y - 1, w + 4, h + 2); ctx.fillRect(x - 1, y - 2, w + 2, h + 4);
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = edge; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 1, y + 1, w - 2, Math.floor(h / 3));
  };
  ui.panel = panel;
  // a logo with chunky depth
  ui.logo = (ctx, cx, y, t, scale = 3) => {
    const l1 = 'JUMP WORLD', l2 = 'JAMIE';
    const w1 = F.width(l1, scale), w2 = F.width(l2, scale + 1);
    const bob = (i) => Math.round(Math.sin(t * 0.08 + i * 0.6) * 1.5);
    for (let i = 0; i < l1.length; i++) F.gradient(ctx, l1[i], Math.round(cx - w1 / 2 + i * F.ADV * scale), y + bob(i), scale, ['#fff6c0', '#ffd34a', '#ff9a2a'], OUT, 3);
    for (let i = 0; i < l2.length; i++) F.gradient(ctx, l2[i], Math.round(cx - w2 / 2 + i * F.ADV * (scale + 1)), y + 9 * scale + 4 + bob(i + 3), scale + 1, ['#ffffff', '#8ee0ff', '#3a8ee8'], OUT, 4);
  };

  // ======================= HUD =======================
  ui.drawHUD = (ctx, L) => {
    const p = L.player, S = J.session;
    const vw = J.view.w;
    // hearts
    for (let i = 0; i < 3; i++) {
      const full = i < p.hearts;
      text(ctx, '@', 6 + i * 9, 5, { color: full ? '#ff4a5a' : '#5a3a5a', outline: OUT });
      if (full && p.hearts === 1 && L.t % 30 < 15) text(ctx, '@', 6 + i * 9, 5, { color: '#ffb0b0', outline: OUT });
    }
    // lives
    A.draw(ctx, 'j_head', 4, 13, {});
    text(ctx, 'x' + S.lives, 19, 18);
    // coins
    A.draw(ctx, 'coin_s', 37, 11, {});
    text(ctx, 'x' + String(S.coins).padStart(2, '0'), 42, 5);
    // gems
    for (let i = 0; i < 3; i++) A.draw(ctx, L.gems[i] ? 'gem_s' : 'gem_empty', 72 + i * 10, 12, {});
    // power
    if (p.power || p.invincible > 0 || p.mega > 0 || p.magnet > 0 || p.shield || L.slowmo > 0) {
      let x = 108;
      const icon = (k, frac) => { A.draw(ctx, J.POWER_ICON[k], x + 8, 18, {}); if (frac !== undefined) { ctx.fillStyle = OUT; ctx.fillRect(x + 1, 19, 14, 3); ctx.fillStyle = frac > 0.25 ? '#9be466' : '#ff6a5a'; ctx.fillRect(x + 2, 20, Math.round(12 * frac), 1); } x += 18; };
      if (p.power) icon(p.power);
      if (p.shield) icon('shield');
      if (p.invincible > 0) icon('soda', p.invincible / 600);
      if (p.mega > 0) icon('muffin', p.mega / 600);
      if (p.magnet > 0) icon('magnet', p.magnet / 1200);
      if (L.slowmo > 0) icon('watch', L.slowmo / 480);
    }
    // score + level
    const sc = String(S.score).padStart(7, '0');
    text(ctx, sc, vw - 54 - F.width(sc), 5, { align: 'left' });
    text(ctx, (L.def.short || ('L' + L.index)), vw - 54 - F.width(L.def.short || ('L' + L.index)), 15, { color: '#c8c0e0' });
    // boss bar
    if (L.boss && !L.boss.dead) {
      const b = L.boss, w = Math.min(160, vw - 120), x = Math.round(vw / 2 - w / 2), y = J.view.h - 16;
      panel(ctx, x - 4, y - 10, w + 8, 18, 'rgba(28,16,44,0.8)', '#ffb26a');
      text(ctx, b.name, vw / 2, y - 7, { align: 'center', color: '#ffd27a' });
      ctx.fillStyle = OUT; ctx.fillRect(x, y + 2, w, 4);
      const seg = w / b.maxHp;
      for (let i = 0; i < b.maxHp; i++) { ctx.fillStyle = i < b.hp ? '#ff4a5a' : '#4a2a3a'; ctx.fillRect(Math.round(x + i * seg + 1), y + 3, Math.round(seg - 2), 2); }
    }
    // boss title card
    if (L.bossCard) {
      const t = L.bossCard.t, a = Math.min(1, t / 15, (150 - t) / 20);
      ctx.globalAlpha = Math.max(0, a);
      const y = Math.round(J.view.h * 0.3);
      ctx.fillStyle = 'rgba(20,8,24,0.75)'; ctx.fillRect(0, y - 6, vw, 34);
      ctx.fillStyle = '#ffb26a'; ctx.fillRect(0, y - 6, vw, 1); ctx.fillRect(0, y + 27, vw, 1);
      F.gradient(ctx, L.bossCard.name, Math.round(vw / 2 - F.width(L.bossCard.name, 2) / 2), y, 2, ['#ffffff', '#ffd27a', '#ff7a2a'], OUT, 2);
      text(ctx, L.bossCard.sub, vw / 2, y + 18, { align: 'center', color: '#e8c0ff' });
      ctx.globalAlpha = 1;
    }
    // flash messages
    let my = Math.round(J.view.h * 0.22);
    for (const m of L.messages) {
      const a = Math.min(1, m.t / 8, (120 - m.t) / 20);
      ctx.globalAlpha = Math.max(0, a);
      text(ctx, m.text, vw / 2, my - Math.min(6, m.t / 2), { align: 'center', color: '#ffe27a' });
      ctx.globalAlpha = 1; my += 11;
    }
    // first-level control hints (only while relevant)
    if (L.def.hints && L.hintsOn !== false) {
      for (const h of L.def.hints) {
        const x = h.x * 16 - L.cam.ix, y = h.y * 16 - L.cam.iy;
        if (x < -80 || x > vw + 80) continue;
        const s = J.input.lastDevice === 'keys' ? h.k : h.t;
        if (!s) continue;
        panel(ctx, x - F.width(s) / 2 - 4, y - 4, F.width(s) + 8, 13, 'rgba(28,16,44,0.7)', '#ffe27a');
        text(ctx, s, x, y - 1, { align: 'center' });
      }
    }
  };

  // ======================= MENUS =======================
  // vertical menu: items [{label, act}] ; returns chosen index on confirm
  class Menu {
    constructor(items) { this.items = items; this.sel = 0; this.rects = []; }
    update() {
      const inp = J.input;
      if (inp.pressed.down) { this.sel = (this.sel + 1) % this.items.length; J.audio.play('move'); }
      if (inp.pressed.up) { this.sel = (this.sel + this.items.length - 1) % this.items.length; J.audio.play('move'); }
      for (const t of inp.consumeTaps()) for (let i = 0; i < this.rects.length; i++) { const r = this.rects[i]; if (t.x >= r.x && t.x <= r.x + r.w && t.y >= r.y && t.y <= r.y + r.h) { this.sel = i; J.audio.play('select'); return this.items[i]; } }
      if (inp.pressed.jump || inp.pressed.action) { J.audio.play('select'); return this.items[this.sel]; }
      return null;
    }
    draw(ctx, cx, y, t) {
      this.rects = [];
      const w = Math.max(...this.items.map((it) => F.width(typeof it.label === 'function' ? it.label() : it.label))) + 28;
      this.items.forEach((it, i) => {
        const s = typeof it.label === 'function' ? it.label() : it.label;
        const yy = y + i * 18;
        const on = i === this.sel;
        panel(ctx, cx - w / 2, yy, w, 14, on ? 'rgba(255,170,60,0.9)' : 'rgba(28,16,44,0.85)', on ? '#fff6c0' : '#8a7aa8');
        text(ctx, s, cx, yy + 4, { align: 'center', color: on ? '#2a1631' : '#fff6d8', outline: on ? '#fff6c0' : OUT });
        if (on) text(ctx, '}', cx - w / 2 - 8 + Math.round(Math.sin(t * 0.2) * 1.5), yy + 4, { color: '#ffe27a' });
        this.rects.push({ x: cx - w / 2 - 6, y: yy - 2, w: w + 12, h: 18 });
      });
    }
  }
  ui.Menu = Menu;

  // ======================= TITLE =======================
  ui.title = {
    enter() { this.t = 0; J.audio.playSong('title'); this.scroll = 0; J.input.clear(); },
    update() {
      this.t++; this.scroll += 0.6;
      const taps = J.input.consumeTaps();
      if (this.t > 20 && (J.input.pressed.jump || J.input.pressed.action || J.input.pressed.pause || taps.length)) { J.audio.play('select'); J.game.go('map'); }
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h;
      J.bg.draw(ctx, 'meadow', this.scroll, 0, 0, this.t / 60);
      // ground strip
      const gy = vh - 34;
      ctx.fillStyle = '#2a1631'; ctx.fillRect(0, gy - 1, vw, 1);
      ctx.fillStyle = '#5cbc48'; ctx.fillRect(0, gy, vw, 4); ctx.fillStyle = '#9be466'; ctx.fillRect(0, gy, vw, 1);
      ctx.fillStyle = '#8a5a3a'; ctx.fillRect(0, gy + 4, vw, vh - gy);
      for (let x = -((this.scroll * 1.0) % 16); x < vw; x += 16) { ctx.fillStyle = '#6e4430'; ctx.fillRect(Math.round(x), gy + 10, 6, 3); ctx.fillRect(Math.round(x) + 9, gy + 20, 4, 2); }
      // Jamie running
      const f = 'run' + (1 + Math.floor(this.t / 5) % 6);
      J.drawJamie(ctx, f, Math.round(vw * 0.5), gy, {});
      // coin bobbing overhead
      ui.logo(ctx, vw / 2, Math.round(vh * 0.12), this.t, vh > 260 ? 4 : 3);
      if (Math.floor(this.t / 30) % 2 === 0) text(ctx, J.isTouch ? 'TAP TO PLAY' : 'PRESS JUMP TO PLAY', vw / 2, Math.round(vh * 0.62), { align: 'center', color: '#fff6d8' });
      text(ctx, J.isTouch ? 'LEFT: MOVE   RIGHT: JUMP / ACTION' : 'ARROWS MOVE  Z/SPACE JUMP  X ACTION  ESC PAUSE', vw / 2, vh - 12, { align: 'center', color: '#e8dcc8' });
    },
  };

  // ======================= WORLD MAP =======================
  const NODES = [[0.07, 0.68], [0.165, 0.36], [0.26, 0.64], [0.355, 0.3], [0.45, 0.62], [0.545, 0.34], [0.64, 0.68], [0.735, 0.36], [0.83, 0.64], [0.925, 0.32]];
  const REGION_COL = { meadow: '#7ed05a', forest: '#3e9a46', cave: '#7a6aa8', desert: '#e8c070', castle: '#8a8aa8', snow: '#e8f0ff', beach: '#f0d898', sky: '#b8e0ff', factory: '#a07a6a', lava: '#c04a2a' };
  ui.map = {
    enter() {
      this.t = 0; J.audio.playSong('map'); J.input.clear();
      const unlocked = J.save.unlocked || 1;
      this.sel = Math.min(J.game.lastLevel || unlocked, unlocked);
      this.tok = { x: 0, y: 0, hop: 0 }; this.place(true);
      this.menu = null;
    },
    place(snap) { const n = NODES[this.sel - 1]; this.target = { x: n[0], y: n[1] }; if (snap) { this.tok.x = n[0]; this.tok.y = n[1]; } },
    update() {
      this.t++;
      const inp = J.input, unlocked = J.save.unlocked || 1;
      if (inp.pressed.right || inp.pressed.up) { if (this.sel < unlocked) { this.sel++; this.place(); J.audio.play('move'); } else J.audio.play('bump'); }
      if (inp.pressed.left || inp.pressed.down) { if (this.sel > 1) { this.sel--; this.place(); J.audio.play('move'); } }
      this.tok.x += (this.target.x - this.tok.x) * 0.2; this.tok.y += (this.target.y - this.tok.y) * 0.2;
      const taps = inp.consumeTaps();
      for (const t of taps) {
        const vw = J.view.w, vh = J.view.h;
        for (let i = 0; i < NODES.length; i++) { const nx = NODES[i][0] * vw, ny = NODES[i][1] * vh * 0.82 + 8; if (Math.hypot(t.x - nx, t.y - ny) < 14) { if (i + 1 <= unlocked) { if (this.sel === i + 1) return this.play(); this.sel = i + 1; this.place(); J.audio.play('move'); } else J.audio.play('bump'); } }
        if (this.playRect && t.x >= this.playRect.x && t.x <= this.playRect.x + this.playRect.w && t.y >= this.playRect.y && t.y <= this.playRect.y + this.playRect.h) return this.play();
        if (this.backRect && t.x >= this.backRect.x && t.x <= this.backRect.x + this.backRect.w && t.y >= this.backRect.y && t.y <= this.backRect.y + this.backRect.h) { J.game.go('title'); return; }
      }
      if (inp.pressed.jump || inp.pressed.action) this.play();
      if (inp.pressed.pause) J.game.go('title');
    },
    play() { J.audio.play('select'); J.game.startLevel(this.sel); },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t;
      // sea
      ctx.fillStyle = '#2a5aa8'; ctx.fillRect(0, 0, vw, vh);
      for (let y = 0; y < vh; y += 6) for (let x = (y / 6 % 2) * 12; x < vw; x += 24) { ctx.fillStyle = '#3a74c8'; ctx.fillRect(Math.round(x + Math.sin(t * 0.03 + y) * 3), y, 6, 1); }
      const my = (y) => y * vh * 0.82 + 8;
      // land mass blobs per region
      const unlocked = J.save.unlocked || 1;
      NODES.forEach((n, i) => {
        const th = J.LEVELS[i].theme;
        const x = n[0] * vw, y = my(n[1]);
        const r = Math.min(vw * 0.064, vh * 0.15) * (J.LEVELS[i].boss ? 1.12 : 1);
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(x, y + 3, r + 2, r * 0.62 + 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c8a870'; ctx.beginPath(); ctx.ellipse(x, y + 3, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = REGION_COL[th] || '#7ed05a'; ctx.beginPath(); ctx.ellipse(x, y, r - 2, r * 0.6 - 2, 0, 0, Math.PI * 2); ctx.fill();
      });
      NODES.forEach((n, i) => { // region props
        const th = J.LEVELS[i].theme; const x = Math.round(n[0] * vw), y = Math.round(my(n[1]));
        ui.mapProp(ctx, th, x, y, t);
      });
      // path
      for (let i = 0; i < NODES.length - 1; i++) {
        const a = NODES[i], b = NODES[i + 1];
        const open = i + 2 <= unlocked;
        for (let k = 0; k <= 12; k++) { const f = k / 12; const x = (a[0] + (b[0] - a[0]) * f) * vw, y = my(a[1] + (b[1] - a[1]) * f) - Math.sin(f * Math.PI) * 10; ctx.fillStyle = OUT; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4); ctx.fillStyle = open ? '#fff6d8' : '#8a7a8a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); }
      }
      // nodes
      NODES.forEach((n, i) => {
        const x = Math.round(n[0] * vw), y = Math.round(my(n[1]));
        const lvl = i + 1, open = lvl <= unlocked, cleared = (J.save.cleared || {})[lvl];
        const boss = J.LEVELS[i].boss;
        ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = !open ? '#6a5a6a' : cleared ? '#ffc93a' : boss ? '#ff5a4a' : '#fff6d8'; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - 3, y - 4, 3, 2);
        text(ctx, open ? String(lvl) : '#', x + (lvl >= 10 ? 0 : 0), y - 3, { align: 'center', color: OUT, outline: null });
        const g = J.save.gems[lvl] || [0, 0, 0];
        if (open) for (let k = 0; k < 3; k++) { ctx.fillStyle = OUT; ctx.fillRect(x - 6 + k * 5, y + 9, 4, 4); ctx.fillStyle = g[k] ? '#8ee0ff' : '#4a3a5a'; ctx.fillRect(x - 5 + k * 5, y + 10, 2, 2); }
      });
      // token
      const tx = Math.round(this.tok.x * vw), ty = Math.round(my(this.tok.y));
      const hop = Math.abs(Math.sin(t * 0.12)) * 3;
      A.draw(ctx, 'j_tiny_idle', tx, ty - 6 - Math.round(hop), {});
      // info panel
      const d = J.LEVELS[this.sel - 1];
      const pw = Math.min(vw - 16, 300), px = Math.round(vw / 2 - pw / 2), py = vh - 40;
      panel(ctx, px, py, pw, 34);
      text(ctx, 'LEVEL ' + this.sel + '  ' + d.name.toUpperCase(), px + 8, py + 6, { color: '#ffe27a' });
      const sec = (J.save.secrets[this.sel] || []).length;
      text(ctx, 'SECRETS ' + Math.min(sec, d.secrets || 3) + '/' + (d.secrets || 3), px + 8, py + 19, { color: '#c8c0e0' });
      const g = J.save.gems[this.sel] || [0, 0, 0];
      for (let k = 0; k < 3; k++) A.draw(ctx, g[k] ? 'gem_s' : 'gem_empty', px + 100 + k * 10, py + 26, {});
      this.playRect = { x: px + pw - 64, y: py + 8, w: 56, h: 20 };
      panel(ctx, px + pw - 62, py + 10, 52, 15, 'rgba(255,170,60,0.95)', '#fff6c0');
      text(ctx, 'PLAY', px + pw - 36, py + 14, { align: 'center', color: OUT, outline: '#fff6c0' });
      this.backRect = { x: 2, y: 2, w: 40, h: 16 };
      text(ctx, '{ TITLE', 6, 6, { color: '#fff6d8' });
      text(ctx, 'WORLD OF JAMIE', vw / 2, 6, { align: 'center', color: '#ffe27a' });
    },
  };
  ui.mapProp = (ctx, th, x, y, t) => {
    const R = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
    switch (th) {
      case 'meadow': R(OUT, -16, -10, 6, 7); R('#4cb43a', -15, -9, 4, 5); R(OUT, 12, -6, 5, 6); R('#ff8a6a', 13, -5, 3, 2); break;
      case 'forest': for (const k of [-16, -9, 11]) { R(OUT, k, -16, 7, 12); R('#1d6a3a', k + 1, -15, 5, 9); R('#5e3a24', k + 3, -6, 1, 3); } break;
      case 'cave': R(OUT, -17, -12, 8, 10); R('#5a4a7a', -16, -11, 6, 8); R('#8ee0ff', 10, -10, 3, 6); R('#d6a8ff', 14, -8, 2, 4); break;
      case 'desert': R(OUT, -18, -14, 13, 11); R('#e8a458', -17, -13, 11, 9); R('#ffd283', -17, -13, 5, 2); R('#4cb43a', 12, -10, 3, 8); break;
      case 'castle': R(OUT, -18, -18, 12, 15); R('#8a8aa8', -17, -17, 10, 13); R(OUT, -15, -10, 4, 6); R('#ff5a4a', -13, -22, 4, 3); break;
      case 'snow': R(OUT, -18, -14, 12, 11); R('#ffffff', -17, -13, 10, 9); R('#a6c8f0', -12, -13, 5, 9); break;
      case 'beach': R(OUT, 12, -16, 3, 14); R('#9a6a44', 13, -15, 1, 12); R('#4cb43a', 9, -18, 9, 3); break;
      case 'sky': R('#ffffff', -18, -14, 12, 5); R('#ffffff', -15, -16, 7, 3); R('#ffffff', 10, -12, 9, 4); break;
      case 'factory': R(OUT, -17, -18, 7, 15); R('#7a6a7a', -16, -17, 5, 13); R('#c8c8e0', -16, -21 - (t % 40) / 10, 3, 3); break;
      case 'lava': R(OUT, -18, -16, 14, 13); R('#5a2a2a', -17, -15, 12, 11); R('#ff7a1e', -13, -17, 4, 3); R('#ffd860', -12, -18, 2, 1); break;
      default: break;
    }
  };

  // ======================= INTRO CARD =======================
  ui.intro = {
    enter(arg) { this.t = 0; this.idx = arg.index; this.retry = arg.retry; J.audio.stopSong(); },
    update() { this.t++; if (this.t > (this.retry ? 70 : 130) || (this.t > 30 && (J.input.pressed.jump || J.input.consumeTaps().length))) J.game.beginPlay(); },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, d = J.LEVELS[this.idx - 1];
      const th = J.tiles.THEMES[d.theme];
      ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, vw, vh);
      const k = Math.min(1, this.t / 14);
      const bandH = 70;
      const y = Math.round(vh / 2 - bandH / 2);
      ctx.fillStyle = th.capPal ? th.capPal[2] : '#5cbc48'; ctx.fillRect(Math.round(vw * (1 - k)), y, vw, bandH);
      ctx.fillStyle = OUT; ctx.fillRect(0, y - 2, vw, 2); ctx.fillRect(0, y + bandH, vw, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, y + bandH - 10, vw, 10);
      text(ctx, d.boss ? 'BOSS LEVEL ' + this.idx : 'LEVEL ' + this.idx, vw / 2, y + 10, { align: 'center', color: '#fff6d8' });
      F.gradient(ctx, d.name.toUpperCase(), Math.round(vw / 2 - F.width(d.name.toUpperCase(), 2) / 2), y + 24, 2, ['#ffffff', '#ffe27a', '#ffa030'], OUT, 2);
      text(ctx, d.tagline || '', vw / 2, y + 48, { align: 'center', color: '#fff6d8' });
      A.draw(ctx, 'j_head', vw / 2 - 26, y + bandH + 14, {});
      text(ctx, 'x ' + J.session.lives, vw / 2 - 6, y + bandH + 18, { color: '#fff6d8' });
    },
  };

  // ======================= PAUSE =======================
  ui.pause = {
    enter() {
      this.t = 0;
      const o = J.save.opts;
      this.menu = new Menu([
        { label: 'RESUME', act: () => J.game.resume() },
        { label: 'RESTART LEVEL', act: () => J.game.restartLevel() },
        { label: 'WORLD MAP', act: () => J.game.go('map') },
        { label: () => 'MUSIC: ' + (o.music ? 'ON' : 'OFF'), act: () => { J.audio.toggleMusic(); } },
        { label: () => 'SOUND FX: ' + (o.sfx ? 'ON' : 'OFF'), act: () => { J.audio.toggleSfx(); } },
        { label: () => 'SCREEN SHAKE: ' + (o.shake ? 'ON' : 'OFF'), act: () => { o.shake = !o.shake; J.writeSave(); } },
      ]);
      J.audio.duck(true); J.audio.play('pause');
    },
    update() {
      this.t++;
      if (J.input.pressed.pause && this.t > 2) { J.game.resume(); return; }
      const it = this.menu.update();
      if (it) it.act();
    },
    draw(ctx) {
      J.game.level.draw(ctx);
      ctx.fillStyle = 'rgba(16,8,28,0.7)'; ctx.fillRect(0, 0, J.view.w, J.view.h);
      const vw = J.view.w, vh = J.view.h;
      text(ctx, 'PAUSED', vw / 2, Math.round(vh * 0.1), { align: 'center', color: '#ffe27a', scale: 2 });
      const L = J.game.level;
      text(ctx, 'LEVEL ' + L.index + ' - ' + L.def.name.toUpperCase(), vw / 2, Math.round(vh * 0.1) + 20, { align: 'center', color: '#c8c0e0' });
      this.menu.draw(ctx, vw / 2, Math.round(vh * 0.1) + 36, this.t);
    },
  };

  // ======================= RESULTS =======================
  ui.results = {
    enter(arg) {
      this.t = 0; this.L = arg.level; this.rows = [];
      const L = this.L;
      const secs = Math.floor(L.time / 60);
      const timeBonus = Math.max(0, (L.def.par || 240) - secs) * 20;
      const gemN = L.gemsThisRun.reduce((a, b) => a + b, 0);
      const secretsFound = Math.min(L.secretsFound.size, L.def.secrets || 3);
      this.rows = [
        ['COINS', L.coins, L.coins * 10],
        ['STAR GEMS', gemN + '/3', gemN * 1000],
        ['SECRETS', secretsFound + '/' + (L.def.secrets || 3), secretsFound * 500],
        ['TIME ' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), '', timeBonus],
      ];
      this.bonus = this.rows.reduce((a, r) => a + r[2], 0) - L.coins * 10;
      J.session.score += this.bonus;
      this.shown = 0;
      const S = J.save;
      S.cleared = S.cleared || {}; S.cleared[L.index] = 1;
      S.unlocked = Math.max(S.unlocked || 1, Math.min(10, L.index + 1));
      S.best = S.best || {}; S.best[L.index] = Math.max(S.best[L.index] || 0, J.session.score);
      J.writeSave();
      J.game.lastLevel = Math.min(10, L.index + 1);
    },
    update() {
      this.t++;
      if (this.t % 24 === 0 && this.shown < this.rows.length) { this.shown++; J.audio.play('score'); }
      if (this.t > 40 && (J.input.pressed.jump || J.input.pressed.action || J.input.consumeTaps().length)) {
        if (this.shown < this.rows.length) { this.shown = this.rows.length; return; }
        J.audio.play('select');
        if (this.L.index === 10) J.game.go('ending'); else J.game.go('map');
      }
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h;
      this.L.draw(ctx);
      ctx.fillStyle = 'rgba(16,8,28,0.72)'; ctx.fillRect(0, 0, vw, vh);
      F.gradient(ctx, 'LEVEL CLEAR!', Math.round(vw / 2 - F.width('LEVEL CLEAR!', 3) / 2), 16, 3, ['#ffffff', '#ffe27a', '#ff9a2a'], OUT, 3);
      const pw = Math.min(260, vw - 20), px = Math.round(vw / 2 - pw / 2);
      panel(ctx, px, 50, pw, 22 + this.rows.length * 16);
      for (let i = 0; i < this.shown; i++) {
        const r = this.rows[i], y = 60 + i * 16;
        text(ctx, r[0], px + 10, y, { color: '#fff6d8' });
        text(ctx, String(r[1]), px + pw / 2 + 10, y, { color: '#8ee0ff' });
        const s = '+' + r[2]; text(ctx, s, px + pw - 10 - F.width(s), y, { color: '#ffe27a' });
      }
      if (this.shown >= this.rows.length) {
        const s = 'SCORE ' + J.session.score; text(ctx, s, vw / 2, 66 + this.rows.length * 16 + 10, { align: 'center', color: '#ffffff' });
        if (Math.floor(this.t / 30) % 2) text(ctx, J.isTouch ? 'TAP TO CONTINUE' : 'PRESS JUMP', vw / 2, vh - 20, { align: 'center' });
      }
    },
  };

  // ======================= GAME OVER =======================
  ui.gameover = {
    enter() { this.t = 0; J.audio.playSong('gameover'); J.input.clear(); },
    update() {
      this.t++;
      if (this.t > 60 && (J.input.pressed.jump || J.input.pressed.action || J.input.consumeTaps().length)) { J.session.reset(); J.audio.play('select'); J.game.go('map'); }
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h;
      ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, vw, vh);
      F.gradient(ctx, 'GAME OVER', Math.round(vw / 2 - F.width('GAME OVER', 4) / 2), Math.round(vh * 0.3), 4, ['#ffffff', '#ff8a8a', '#c02a3a'], OUT, 3);
      J.drawJamie(ctx, 'hurt', Math.round(vw / 2), Math.round(vh * 0.68), {});
      if (this.t > 60 && Math.floor(this.t / 30) % 2) text(ctx, J.isTouch ? 'TAP TO CONTINUE' : 'PRESS JUMP TO CONTINUE', vw / 2, vh - 24, { align: 'center' });
    },
  };

  // ======================= ENDING =======================
  ui.ending = {
    enter() { this.t = 0; J.audio.playSong('ending'); this.conf = []; },
    update() {
      this.t++;
      if (this.t % 3 === 0) this.conf.push({ x: Math.random() * J.view.w, y: -4, vx: J.rr(-0.5, 0.5), vy: J.rr(0.6, 1.4), c: J.pick(['#ffe27a', '#ff9ad8', '#8ee0ff', '#9be466', '#ffffff']) });
      for (const c of this.conf) { c.x += c.vx + Math.sin(c.y * 0.05) * 0.3; c.y += c.vy; }
      this.conf = this.conf.filter((c) => c.y < J.view.h + 4);
      if (this.t > 300 && (J.input.pressed.jump || J.input.consumeTaps().length)) J.game.go('title');
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h;
      J.bg.draw(ctx, 'sky', this.t * 0.3, 0, 0, this.t / 60);
      for (const c of this.conf) { ctx.fillStyle = c.c; ctx.fillRect(Math.round(c.x), Math.round(c.y), 2, 2); }
      const lines = ['THE MOLTEN CITADEL HAS FALLEN!', 'BARON GLOOMHORN IS NO MORE,', 'AND THE WORLD OF JAMIE IS FREE.', '', 'THANKS FOR PLAYING', 'JUMP WORLD JAMIE', '', 'STAR GEMS: ' + Object.values(J.save.gems).reduce((a, g) => a + g.reduce((x, y) => x + y, 0), 0) + '/30', 'SCORE: ' + J.session.score];
      const y0 = Math.round(vh + 10 - this.t * 0.5);
      lines.forEach((l, i) => text(ctx, l, vw / 2, Math.max(20 + i * 12, y0 + i * 14), { align: 'center', color: i === 5 ? '#ffe27a' : '#fff6d8' }));
      const gy = vh - 20;
      J.drawJamie(ctx, Math.floor(this.t / 20) % 2 ? 'win' : 'jump', Math.round(vw / 2), gy - (Math.floor(this.t / 20) % 2 ? 0 : 6), {});
      if (this.t > 300 && Math.floor(this.t / 30) % 2) text(ctx, 'THE END', vw / 2, vh - 10, { align: 'center', color: '#ffe27a' });
    },
  };
})();
