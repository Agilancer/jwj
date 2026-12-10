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
    // keep clear of notches and (on touch) the pause button in the top-right corner
    const sl = J.view.safeL || 0, sr = J.view.safeR || 0, st = J.view.safeT || 0;
    const touchUI = document.body.classList.contains('touch') && !document.body.classList.contains('hide-touch');
    const rightPad = touchUI ? Math.ceil(54 * (J.view.dpr || 1) / J.view.scale) + 4 : 6;
    ctx.save(); ctx.translate(sl, st);
    let vw = J.view.w - sl - sr;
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
    A.draw(ctx, 'coin_s', 38, 13, {});
    text(ctx, 'x' + String(S.coins).padStart(2, '0'), 43, 5);
    // gems
    for (let i = 0; i < 3; i++) A.draw(ctx, L.gems[i] ? 'gem_s' : 'gem_empty', 72 + i * 10, 12, {});
    // the two ability slots (boxes tagged with their buttons; see J.hudSlots in abilities.js)
    // (y 5: the boxes sit clear of the screen top, centred on the hearts / lives block at the left)
    const px = J.hudSlots ? J.hudSlots.draw(ctx, L, 108, 5) + 6 : 108;
    // passive and timed power-ups follow, in smaller frames (centred on the same line)
    if (p.lantern || p.invincible > 0 || p.mega > 0 || p.magnet > 0 || p.shield || L.slowmo > 0) {
      let x = px + 1;
      const icon = (k, frac) => { panel(ctx, x - 1, 6, 18, 18, 'rgba(28,16,44,0.6)', '#8a7aa8'); A.draw(ctx, J.POWER_ICON[k], x + 8, 23, {}); if (frac !== undefined) { ctx.fillStyle = OUT; ctx.fillRect(x + 1, 23, 14, 3); ctx.fillStyle = frac > 0.25 ? '#9be466' : '#ff6a5a'; ctx.fillRect(x + 2, 24, Math.round(12 * frac), 1); } x += 20; };
      if (!J.hudSlots && p.power) icon(p.power);
      if (p.lantern) icon('lantern');
      if (p.shield) icon('shield');
      if (p.invincible > 0) icon('soda', p.invincible / 600);
      if (p.mega > 0) icon('muffin', p.mega / 600);
      if (p.magnet > 0) icon('magnet', p.magnet / 1200);
      if (L.slowmo > 0) icon('watch', L.slowmo / 480);
    }
    // score + level
    const sc = String(S.score).padStart(7, '0');
    text(ctx, sc, vw - rightPad - F.width(sc), 5, { align: 'left' });
    // level name: only for the first few seconds, on a dark strip so it reads on any sky
    if (L.t < 300) {
      const nm = L.def.short || ('L' + L.index), nw = F.width(nm), a = Math.min(1, (300 - L.t) / 40);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(20,10,30,0.6)'; ctx.fillRect(vw - rightPad - nw - 3, 14, nw + 6, 10);
      text(ctx, nm, vw - rightPad - nw, 15, { color: '#fff6d8' });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    vw = J.view.w; // centred elements below use the full view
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

  // ======================= PROMPTS / TOASTS =======================
  // wording follows the device in use: TAP on touch, the pad's own button names on a controller
  ui.verb = () => (J.input.lastDevice === 'touch' ? 'TAP' : 'PRESS');
  ui.prompt = (what) => {
    const d = J.input.lastDevice;
    if (d === 'touch') return 'TAP TO ' + what;
    return 'PRESS ' + (d === 'pad' ? J.input.padLabel('jump') : 'JUMP') + ' TO ' + what;
  };
  // two ability buttons: ITEM 1 (slot 1) and ITEM 2 (slot 2); the longest wording that fits the view
  ui.controlsLine = () => {
    const d = J.input.lastDevice, fit = (...opts) => opts.find((s) => F.width(s) <= J.view.w - 8) || opts[opts.length - 1];
    if (d === 'pad') {
      const P = J.input.padLabel, j = P('jump'), a = P('action'), b = P('action2'), s = P('pause');
      return fit('D-PAD MOVE   ' + j + ' JUMP   ' + a + ' ITEM 1   ' + b + ' ITEM 2   ' + s + ' PAUSE', j + ' JUMP   ' + a + ' ITEM 1   ' + b + ' ITEM 2   ' + s + ' PAUSE', j + ' JUMP  ' + a + '/' + b + ' ITEMS  ' + s + ' PAUSE');
    }
    if (d === 'keys') return fit('ARROWS MOVE   Z/SPACE JUMP   X ITEM 1   C ITEM 2   ESC PAUSE', 'ARROWS MOVE  Z JUMP  X ITEM 1  C ITEM 2  ESC PAUSE', 'Z JUMP  X ITEM 1  C ITEM 2  ESC PAUSE');
    return '';
  };
  let toastMsg = null;
  ui.toast = (msg) => { toastMsg = { text: msg, at: performance.now() }; };
  ui.drawToast = (ctx) => {
    if (!toastMsg) return;
    const age = performance.now() - toastMsg.at;
    if (age > 2600) { toastMsg = null; return; }
    const a = Math.min(1, age / 150, (2600 - age) / 400);
    const s = toastMsg.text, w = F.width(s) + 30, vw = J.view.w;
    const x = Math.round(vw / 2 - w / 2), y = Math.round(20 + (J.view.safeT || 0) - (1 - Math.min(1, age / 150)) * 8); // top centre, clear of HUD corners and map panel
    ctx.globalAlpha = a;
    panel(ctx, x, y, w, 15, 'rgba(28,16,44,0.95)', '#ffe27a');
    // tiny controller glyph
    ctx.fillStyle = '#ffe27a'; ctx.fillRect(x + 5, y + 5, 11, 6); ctx.fillRect(x + 4, y + 7, 13, 4);
    ctx.fillStyle = '#2a1631'; ctx.fillRect(x + 6, y + 7, 3, 1); ctx.fillRect(x + 7, y + 6, 1, 3); ctx.fillRect(x + 13, y + 6, 1, 1); ctx.fillRect(x + 14, y + 8, 1, 1);
    text(ctx, s, x + 20, y + 4, { color: '#fff6d8' });
    ctx.globalAlpha = 1;
  };

  // ======================= MENUS =======================
  // vertical menu: items [{label, act}] ; returns chosen index on confirm
  // Row pitch: 18 game px with a mouse/keys; on touch at least ~44 CSS px per row
  // (finger-sized), capped so a six-item menu still fits on a phone.
  const rowPitch = () => {
    if (!J.isTouch || J.input.lastDevice !== 'touch') return 18;
    const cssPerPx = J.view.scale / (J.view.dpr || 1);
    return Math.max(18, Math.min(Math.floor((J.view.h - 52) / 6), Math.ceil(44 / cssPerPx)));
  };
  ui.rowPitch = rowPitch;
  class Menu {
    // items: { label, act, confirm? } — confirm items need a second press ("SURE?")
    constructor(items) { this.items = items; this.sel = 0; this.rects = []; this.armed = -1; }
    pick(i) {
      const it = this.items[i];
      if (it.confirm && this.armed !== i) { this.armed = i; J.audio.play('move'); return null; }
      this.armed = -1; J.audio.play('select'); return it;
    }
    update() {
      const inp = J.input;
      if (inp.pressed.down) { this.sel = (this.sel + 1) % this.items.length; this.armed = -1; J.audio.play('move'); }
      if (inp.pressed.up) { this.sel = (this.sel + this.items.length - 1) % this.items.length; this.armed = -1; J.audio.play('move'); }
      for (const t of inp.consumeTaps()) for (let i = 0; i < this.rects.length; i++) {
        const r = this.rects[i];
        if (t.x >= r.x && t.x <= r.x + r.w && t.y >= r.y && t.y <= r.y + r.h) { if (this.sel !== i) this.armed = -1; this.sel = i; return this.pick(i); }
      }
      if (inp.pressed.jump || inp.pressed.action) return this.pick(this.sel);
      return null;
    }
    height() { return this.items.length * rowPitch(); }
    draw(ctx, cx, y, t) {
      this.rects = [];
      const pitch = rowPitch(), ph = pitch - 4, ty = Math.round((ph - 6) / 2);
      const name = (it) => (typeof it.label === 'function' ? it.label() : it.label);
      const label = (it, i) => (this.armed === i ? (it.ask || name(it)) + '? ' + ui.verb() + ' AGAIN' : name(it));
      const w = Math.max(...this.items.map((it, i) => Math.max(F.width(label(it, i)), F.width(name(it))))) + 28;
      this.items.forEach((it, i) => {
        const s = label(it, i);
        const yy = y + i * pitch;
        const on = i === this.sel, warn = this.armed === i;
        panel(ctx, cx - w / 2, yy, w, ph, warn ? 'rgba(220,70,60,0.95)' : on ? 'rgba(255,170,60,0.9)' : 'rgba(28,16,44,0.85)', on ? '#fff6c0' : '#8a7aa8');
        text(ctx, s, cx, yy + ty, { align: 'center', color: warn ? '#fff6d8' : on ? '#2a1631' : '#fff6d8', outline: warn ? OUT : on ? '#fff6c0' : OUT });
        if (on) text(ctx, '}', cx - w / 2 - 8 + Math.round(Math.sin(t * 0.2) * 1.5), yy + ty, { color: '#ffe27a' });
        this.rects.push({ x: cx - w / 2 - 6, y: yy - 2, w: w + 12, h: pitch });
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
      // key art: King Grumble lumbers after Jamie, who sprints for the coins ahead
      const kx = Math.round(vw * 0.2 + Math.sin(this.t * 0.02) * vw * 0.04);
      A.draw(ctx, 'king' + (1 + Math.floor(this.t / 8) % 4), kx, gy, {});
      if (this.t % 10 === 0) this.dust = (this.dust || []).concat([{ x: kx - 28, y: gy - 2, t: 0 }]);
      this.dust = (this.dust || []).filter((d) => ++d.t < 24);
      for (const d of this.dust) { ctx.fillStyle = d.t < 12 ? '#e8dcc8' : '#b8a898'; const s = d.t < 12 ? 3 : 2; ctx.fillRect(Math.round(d.x - d.t * 0.6), Math.round(d.y - d.t * 0.3), s, s); }
      const jx = Math.round(vw * 0.56 + Math.sin(this.t * 0.02 + 0.6) * vw * 0.02);
      const f = 'run' + (1 + Math.floor(this.t / 4) % 6);
      J.drawJamie(ctx, f, jx, gy, { scarf: 'blow', t: this.t });
      for (let i = 0; i < 5; i++) { // coin arc ahead of him
        const cx = jx + 26 + i * 14, cy = gy - 26 - Math.round(Math.sin((i / 4) * Math.PI) * 14);
        A.draw(ctx, 'coin' + [0, 0, 0, 1, 2, 3, 2, 1][Math.floor(this.t / 7) % 8], cx, cy, {});
      }
      // coin bobbing overhead
      ui.logo(ctx, vw / 2, Math.round(vh * 0.12), this.t, vh > 260 ? 4 : 3);
      if (Math.floor(this.t / 30) % 2 === 0) text(ctx, ui.prompt('PLAY'), vw / 2, Math.round(vh * 0.62), { align: 'center', color: '#fff6d8' });
      text(ctx, J.input.lastDevice === 'touch' ? 'LEFT: MOVE   RIGHT: JUMP / ACTION' : ui.controlsLine(), vw / 2, vh - 12, { align: 'center', color: '#e8dcc8' });
    },
  };

  // ======================= WORLD MAP =======================
  const NODES = [[0.07, 0.68], [0.165, 0.36], [0.26, 0.64], [0.355, 0.3], [0.45, 0.62], [0.545, 0.34], [0.64, 0.68], [0.735, 0.36], [0.83, 0.64], [0.925, 0.32]];
  // dark / mid / light top colours for each world's island
  const REGION3 = {
    meadow: ['#3e9a3a', '#7ed05a', '#b8f07a'], forest: ['#24603a', '#3e9a46', '#6ac060'], cave: ['#4a3a78', '#7a6aa8', '#a898d0'],
    desert: ['#c89040', '#e8c070', '#fff0a8'], castle: ['#5a5a78', '#8a8aa8', '#b8b8d0'], snow: ['#a8c0e8', '#e8f0ff', '#ffffff'],
    beach: ['#c8a868', '#f0d898', '#fff4c8'], sky: ['#78a8e0', '#b8e0ff', '#e8f8ff'], factory: ['#6a4a42', '#a07a6a', '#c8a090'], lava: ['#7a2a1a', '#c04a2a', '#f07a3a'],
  };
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
        // nearest island within reach: first tap selects, tapping the selected island plays
        let hit = -1, bd = Math.max(16, Math.min(vw * 0.064, vh * 0.15));
        for (let i = 0; i < NODES.length; i++) { const d = Math.hypot(t.x - NODES[i][0] * vw, t.y - (NODES[i][1] * vh * 0.82 + 8)); if (d < bd) { bd = d; hit = i; } }
        if (hit >= 0) { if (hit + 1 > unlocked) J.audio.play('bump'); else if (this.sel === hit + 1) return this.play(); else { this.sel = hit + 1; this.place(); J.audio.play('move'); } continue; }
        if (this.playRect && t.x >= this.playRect.x && t.x <= this.playRect.x + this.playRect.w && t.y >= this.playRect.y && t.y <= this.playRect.y + this.playRect.h) return this.play();
        if (this.backRect && t.x >= this.backRect.x && t.x <= this.backRect.x + this.backRect.w && t.y >= this.backRect.y && t.y <= this.backRect.y + this.backRect.h) { J.game.go('title'); return; }
      }
      if (inp.pressed.jump || inp.pressed.action) this.play();
      if (inp.pressed.pause) J.game.go('title');
    },
    play() { J.audio.play('select'); J.game.startLevel(this.sel); },
    // islands are pixel-exact span ellipses, rendered once per view size into a cache
    buildIslands(vw, vh) {
      const c = J.makeCanvas(vw, vh), g = c.ctx;
      const my = (y) => y * vh * 0.82 + 8;
      const span = (cx, cy, rx, ry, col, test) => {
        for (let dy = -ry; dy <= ry; dy++) {
          const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))) + 0.0001);
          if (!test) { g.fillStyle = col; g.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1); continue; }
          for (let dx = -hw; dx <= hw; dx++) { const cc = test(dx, dy, hw); if (cc) { g.fillStyle = cc; g.fillRect(cx + dx, cy + dy, 1, 1); } }
        }
      };
      const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const dz = (x, y, v) => v * 16 > B4[(y & 3) * 4 + (x & 3)];
      NODES.forEach((n, i) => {
        const th = J.LEVELS[i].theme, cols = REGION3[th] || REGION3.meadow;
        const x = Math.round(n[0] * vw), y = Math.round(my(n[1]));
        const r = Math.min(vw * 0.064, vh * 0.15) * (J.LEVELS[i].boss ? 1.12 : 1);
        const rx = Math.round(r), ry = Math.round(r * 0.6);
        span(x, y + 4, rx + 4, ry + 3, null, (dx, dy) => (dz(x + dx, y + dy, 0.55) ? '#3e78c8' : null)); // shallows
        span(x, y + 4, rx + 1, ry + 1, OUT);                         // outline (cliff base)
        span(x, y + 4, rx, ry, null, (dx, dy) => (dy > ry * 0.2 ? '#8a6040' : '#a87a50')); // cliff face
        span(x, y, rx + 1, ry + 1, OUT);
        span(x, y, rx, ry, '#e8c890');                                // beach rim
        span(x, y, rx - 1, ry - 1, null, (dx, dy) => (dy < -ry * 0.4 && dx < 0 ? '#fff0c0' : null));
        span(x, y - 1, rx - 3, ry - 3, null, (dx, dy, hw) => {       // region top, lit from the upper left
          const u = dx / Math.max(1, rx - 3) + dy / Math.max(1, ry - 3);
          if (u < -0.75 && (u < -0.95 || dz(x + dx, y + dy, 0.5))) return cols[2];
          if (u > 0.6 && (u > 0.85 || dz(x + dx, y + dy, 0.5))) return cols[0];
          if (Math.abs(dx) === hw) return cols[0];
          return cols[1];
        });
      });
      return c;
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t;
      // sea: deep blue with drifting wave dashes
      ctx.fillStyle = '#2a5aa8'; ctx.fillRect(0, 0, vw, vh);
      for (let y = 0; y < vh; y += 6) for (let x = (y / 6 % 2) * 12; x < vw; x += 24) { ctx.fillStyle = '#3a74c8'; ctx.fillRect(Math.round(x + Math.sin(t * 0.03 + y) * 3), y, 6, 1); }
      const my = (y) => y * vh * 0.82 + 8;
      const unlocked = J.save.unlocked || 1;
      if (!this.isles || this.isles.width !== vw || this.isles.height !== vh) this.isles = this.buildIslands(vw, vh);
      ctx.drawImage(this.isles, 0, 0);
      // path
      for (let i = 0; i < NODES.length - 1; i++) {
        const a = NODES[i], b = NODES[i + 1];
        const open = i + 2 <= unlocked;
        for (let k = 0; k <= 12; k++) { const f = k / 12; const x = (a[0] + (b[0] - a[0]) * f) * vw, y = my(a[1] + (b[1] - a[1]) * f) - Math.sin(f * Math.PI) * 10; ctx.fillStyle = OUT; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4); ctx.fillStyle = open ? '#fff6d8' : '#8a7a8a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); }
      }
      // landmarks stand over the path dots
      NODES.forEach((n, i) => { ui.mapProp(ctx, J.LEVELS[i].theme, Math.round(n[0] * vw), Math.round(my(n[1])), t); });
      // nodes: pixel discs, padlock when locked, flag when cleared, gem pips
      const disc = (x, y, r, col) => { ctx.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.3); ctx.fillRect(x - hw, y + dy, hw * 2 + 1, 1); } };
      NODES.forEach((n, i) => {
        const x = Math.round(n[0] * vw), y = Math.round(my(n[1]));
        const lvl = i + 1, open = lvl <= unlocked, cleared = (J.save.cleared || {})[lvl];
        const boss = J.LEVELS[i].boss;
        disc(x, y + 1, 8, OUT);
        disc(x, y + 1, 7, !open ? '#4a3a52' : cleared ? '#c8901a' : boss ? '#a8302a' : '#c8b898');
        disc(x, y, 7, OUT);
        disc(x, y, 6, !open ? '#6a5a6a' : cleared ? '#ffc93a' : boss ? '#ff5a4a' : '#fff6d8');
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x - 3, y - 4, 3, 1); ctx.fillRect(x - 4, y - 3, 1, 2);
        if (open) text(ctx, String(lvl), x, y - 3, { align: 'center', color: OUT, outline: null });
        else { // padlock: steel shackle over a brass body with a keyhole
          ctx.fillStyle = OUT; ctx.fillRect(x - 3, y - 6, 7, 6);
          ctx.fillStyle = '#6a5a6a'; ctx.fillRect(x - 1, y - 4, 3, 3);
          ctx.fillStyle = '#d8d0e8'; ctx.fillRect(x - 2, y - 5, 1, 5); ctx.fillRect(x + 2, y - 5, 1, 5); ctx.fillRect(x - 1, y - 5, 3, 1);
          ctx.fillStyle = OUT; ctx.fillRect(x - 4, y - 1, 9, 7);
          ctx.fillStyle = '#e8b030'; ctx.fillRect(x - 3, y, 7, 5);
          ctx.fillStyle = '#ffe27a'; ctx.fillRect(x - 3, y, 7, 1); ctx.fillStyle = '#a8741a'; ctx.fillRect(x - 3, y + 4, 7, 1);
          ctx.fillStyle = OUT; ctx.fillRect(x, y + 1, 1, 3);
        }
        if (cleared) { // little pennant on a pole, flapping
          const fx = x + 7, fy = y - 14, w = Math.floor(t / 12) % 2;
          ctx.fillStyle = OUT; ctx.fillRect(fx - 1, fy - 1, 3, 15); ctx.fillStyle = '#e8e0f0'; ctx.fillRect(fx, fy, 1, 13);
          ctx.fillStyle = OUT; ctx.fillRect(fx + 1, fy - 1, 7, 6);
          ctx.fillStyle = '#ff5a4a'; ctx.fillRect(fx + 1, fy, 6 - w, 2); ctx.fillRect(fx + 1, fy + 2, 4 + w, 2); ctx.fillStyle = '#ffb0a0'; ctx.fillRect(fx + 1, fy, 3, 1);
        }
        const g = J.save.gems[lvl] || [0, 0, 0];
        if (open) for (let k = 0; k < 3; k++) { ctx.fillStyle = OUT; ctx.fillRect(x - 6 + k * 5, y + 9, 4, 4); ctx.fillStyle = g[k] ? '#8ee0ff' : '#4a3a5a'; ctx.fillRect(x - 5 + k * 5, y + 10, 2, 2); }
      });
      // token: full-size Jamie hopping between islands, with a shadow
      const tx = Math.round(this.tok.x * vw) - 13, ty = Math.round(my(this.tok.y)) + 2; // beside the disc, so its number shows
      const moving = Math.abs(this.tok.x - this.target.x) + Math.abs(this.tok.y - this.target.y) > 0.004;
      const hop = moving ? Math.round(Math.abs(Math.sin(t * 0.3)) * 6) : Math.round(Math.abs(Math.sin(t * 0.08)) * 2);
      ctx.fillStyle = 'rgba(20,10,30,0.45)'; ctx.fillRect(tx - 5, ty - 1, 11, 2); ctx.fillRect(tx - 3, ty - 2, 7, 4);
      J.drawJamie(ctx, moving ? (Math.floor(t / 6) % 2 ? 'run1' : 'run2') : (Math.floor(t / 90) % 6 === 5 ? 'blink' : 'idle'), tx, ty - 1 - hop, { flip: this.target.x < this.tok.x, scarf: moving ? 'blow' : 'hang', t });
      // info panel
      const d = J.LEVELS[this.sel - 1];
      const pw = Math.min(vw - 16, 300), px = Math.round(vw / 2 - pw / 2), py = vh - 40;
      panel(ctx, px, py, pw, 34);
      text(ctx, 'LEVEL ' + this.sel + '  ' + d.name.toUpperCase(), px + 8, py + 6, { color: '#ffe27a' });
      const sec = (J.save.secrets[this.sel] || []).length;
      text(ctx, 'SECRETS ' + Math.min(sec, d.secrets || 3) + '/' + (d.secrets || 3), px + 8, py + 19, { color: '#c8c0e0' });
      const g = J.save.gems[this.sel] || [0, 0, 0];
      for (let k = 0; k < 3; k++) A.draw(ctx, g[k] ? 'gem_s' : 'gem_empty', px + 100 + k * 10, py + 26, {});
      // tap targets at least ~44 CSS px tall on touch (larger than the drawn buttons)
      const mh = J.isTouch ? Math.ceil(44 / (J.view.scale / (J.view.dpr || 1))) : 16;
      this.playRect = { x: px + pw - 70, y: Math.round(py + 17 - Math.max(22, mh) / 2), w: 68, h: Math.max(22, mh) };
      panel(ctx, px + pw - 62, py + 10, 52, 15, 'rgba(255,170,60,0.95)', '#fff6c0');
      text(ctx, 'PLAY', px + pw - 36, py + 14, { align: 'center', color: OUT, outline: '#fff6c0' });
      const sl = J.view.safeL || 0;
      this.backRect = { x: 0, y: 0, w: sl + 54, h: Math.max(18, mh) };
      panel(ctx, sl + 3, 3, 46, 13, 'rgba(28,16,44,0.85)', '#8a7aa8');
      text(ctx, '{ TITLE', sl + 8, 6, { color: '#fff6d8' });
      text(ctx, 'WORLD OF JAMIE', vw / 2, 6, { align: 'center', color: '#ffe27a' });
    },
  };
  // world-map landmarks: small pixel set-pieces standing on the back-left of each island
  ui.mapProp = (ctx, th, x0, y0, t) => {
    const r = Math.min(J.view.w * 0.064, J.view.h * 0.15);
    const x = Math.round(x0 - r * 0.55), y = Math.round(y0 - 3);
    const R = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
    // outlined triangle (peak / pine / pyramid): base width w at y+b, height h, lit left half
    const tri = (a, b, w, h, lit, shade, step = 1) => {
      for (let k = 0; k < h; k++) { const hw = Math.max(0, Math.round(((k + 1) / h) * w / 2)); R(OUT, a - hw - 1, b - h + k, hw * 2 + 3, 1); }
      for (let k = 0; k < h; k++) { const hw = Math.round(((k + 1) / h) * w / 2) - 1; if (hw < 0) continue; R(lit, a - hw, b - h + k + 1, hw + 1, 1); R(shade, a + 1, b - h + k + 1, hw, 1); if (step > 1 && k % step === step - 1) R(shade, a - hw, b - h + k + 1, hw * 2 + 1, 1); }
    };
    switch (th) {
      case 'meadow': // oak + cottage
        R(OUT, -1, -6, 4, 7); R('#7a4a2a', 0, -6, 2, 6);
        [5, 9, 11, 11, 11, 9, 5].forEach((w, k) => { R(OUT, -Math.floor(w / 2) - 1, -18 + k, w + 2, 1); });
        R(OUT, -3, -19, 7, 1); R(OUT, -3, -11, 7, 1);
        [3, 7, 9, 9, 9, 7, 3].forEach((w, k) => { const a = -Math.floor(w / 2); R('#3e9a3a', a, -18 + k, w, 1); if (k < 4) R('#7ed05a', a, -18 + k, Math.ceil(w * 0.55), 1); });
        R('#b8f07a', -3, -16, 2, 1); R('#b8f07a', -4, -15, 1, 1);
        R(OUT, 6, -8, 10, 9); R('#f4e8d0', 7, -6, 8, 6); R('#c84a3a', 6, -11, 10, 4); R(OUT, 7, -12, 8, 1); R('#ff8a6a', 7, -10, 4, 1); R('#5a3a24', 10, -4, 2, 4); R('#8ee0ff', 13, -5, 1, 1);
        break;
      case 'forest':
        tri(-6, 0, 9, 13, '#3e9a46', '#24603a', 3); tri(2, -2, 11, 17, '#4cb43a', '#2a7a3a', 3); tri(10, 0, 9, 12, '#3e9a46', '#24603a', 3);
        R('#5e3a24', 1, -2, 2, 2);
        break;
      case 'cave': // rock hill with a glowing crystal cave mouth
        tri(2, 0, 22, 14, '#8a7ab0', '#5a4a7a');
        R(OUT, -1, -7, 7, 7); R('#140c1c', 0, -6, 5, 6); R('#8ee0ff', 1, -3, 1, 3); R('#d6a8ff', 3, -2, 1, 2);
        if (t % 40 < 20) R('#ffffff', 1, -4, 1, 1);
        R(OUT, 12, -7, 3, 7); R('#8ee0ff', 13, -6, 1, 6); R(OUT, 15, -5, 3, 5); R('#d6a8ff', 16, -4, 1, 4);
        break;
      case 'desert': // stepped pyramid + cactus
        tri(2, 0, 22, 12, '#ffd283', '#d09a50', 3);
        R(OUT, 1, -4, 3, 4); R('#5a2a1a', 2, -3, 1, 3);
        R(OUT, 14, -10, 5, 10); R('#4cb43a', 15, -9, 3, 9); R(OUT, 12, -7, 3, 4); R('#4cb43a', 13, -6, 1, 3); R('#8ad060', 15, -9, 1, 6);
        break;
      case 'castle': { // boss keep with towers and pennants
        const towers = [[-6, 18], [10, 18]];
        R(OUT, -5, -14, 16, 14); R('#8a8aa8', -4, -13, 14, 13); R('#b8b8d0', -4, -13, 3, 13);
        for (const [a, h] of towers) { R(OUT, a - 1, -h - 1, 7, h + 1); R('#9a9ab8', a, -h, 5, h); R('#c8c8e0', a, -h, 1, h); R(OUT, a - 1, -h - 3, 2, 2); R(OUT, a + 2, -h - 3, 2, 2); R(OUT, a + 5, -h - 3, 1, 2); R('#ffc85a', a + 2, -h + 6, 1, 2); }
        const w = Math.floor(t / 10) % 2;
        R(OUT, -4, -26, 1, 7); R('#ff5a4a', -3, -26, 4 - w, 2); R(OUT, 12, -26, 1, 7); R('#ff5a4a', 13, -26, 4 - w, 2);
        R(OUT, 1, -7, 6, 7); R('#2a1631', 2, -6, 4, 6); R('#5a4a6a', 2, -6, 4, 1);
        break;
      }
      case 'snow': // snow-capped peak + pine
        tri(2, 0, 24, 18, '#a6c0ec', '#7290cc');
        for (let k = 0; k < 7; k++) { const hw = Math.round(((k + 1) / 18) * 12) - 1; if (hw >= 0) { R('#ffffff', 2 - hw, -18 + k + 1, hw + 1, 1); R('#d6e2f8', 3, -18 + k + 1, hw, 1); } }
        tri(15, 0, 7, 10, '#3a5e82', '#2a4a6a', 3);
        break;
      case 'beach': { // palm + striped lighthouse
        R(OUT, 13, -14, 3, 14); R('#9a6a44', 14, -13, 1, 13); R(OUT, 8, -17, 13, 4); R('#4cb43a', 9, -16, 11, 2); R('#2a8a3a', 10, -15, 2, 2); R('#2a8a3a', 17, -15, 2, 2);
        R(OUT, -3, -20, 8, 20); R('#fff6d8', -2, -19, 6, 19); R('#e8343c', -2, -15, 6, 3); R('#e8343c', -2, -9, 6, 3); R('#e8343c', -2, -3, 6, 3);
        R(OUT, -2, -23, 6, 4); R(t % 60 < 30 ? '#fff27a' : '#ffc93a', -1, -22, 4, 2); R(OUT, -1, -25, 4, 2);
        break;
      }
      case 'sky': { // cloud with a little sky temple
        R('#ffffff', -6, -6, 20, 5); R('#ffffff', -3, -9, 9, 4); R('#ffffff', 6, -8, 6, 3); R('#d6e8ff', -6, -2, 20, 1);
        R(OUT, -2, -19, 12, 1); R('#fff6d8', -1, -18, 10, 2); R(OUT, -2, -16, 12, 1);
        for (const a of [-1, 3, 7]) { R(OUT, a, -15, 3, 8); R('#fff6d8', a + 1, -15, 1, 8); }
        R(OUT, 1, -22, 6, 3); R('#ffc93a', 2, -21, 4, 1);
        break;
      }
      case 'factory': { // works with chimney, puffing smoke and a gear
        R(OUT, -6, -12, 16, 12); R('#7a6a7a', -5, -11, 14, 11); R('#a07a6a', -5, -11, 14, 2);
        for (const a of [-3, 2, 7]) { R('#ffc85a', a, -7, 2, 2); }
        R(OUT, 6, -22, 5, 10); R('#5a4a5a', 7, -21, 3, 9); R('#c84a3a', 7, -19, 3, 1);
        for (let k = 0; k < 3; k++) { const ph = (t / 30 + k / 3) % 1, sx = 8 + Math.round(ph * 6), sy = -24 - Math.round(ph * 10); R(ph < 0.7 ? '#c8c8e0' : '#8a8aa8', sx, sy, 3 - Math.floor(ph * 2), 3 - Math.floor(ph * 2)); }
        R(OUT, 11, -7, 7, 7); R('#c8c8e0', 12, -6, 5, 5); R(OUT, 14, -4, 1, 1); R(OUT, 13, -8, 1, 1); R(OUT, 15, -8, 1, 1); R(OUT, 18, -5, 1, 1);
        break;
      }
      case 'lava': { // boss volcano, lava crown and glow
        tri(3, 0, 26, 18, '#5a2a2a', '#3a1818');
        R('#ff7a1e', 0, -17, 7, 2); R('#ffd860', 2, -17, 3, 1);
        const f = Math.floor(t / 8) % 3;
        R('#ff5a1e', 1 + f, -16, 2, 5 + f); R('#ffb040', 2 + f, -15, 1, 3);
        for (let k = 0; k < 2; k++) { const ph = (t / 40 + k / 2) % 1; R('#6a5a6a', 2 + Math.round(Math.sin(ph * 6) * 2), -20 - Math.round(ph * 12), 3, 3); }
        break;
      }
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
        { label: 'RESTART LEVEL', ask: 'RESTART', confirm: true, act: () => J.game.restartLevel() },
        { label: 'WORLD MAP', ask: 'QUIT TO MAP', confirm: true, act: () => J.game.go('map') },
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
      const top = Math.max(6, Math.round(Math.min(vh * 0.1, (vh - this.menu.height() - 36) / 2)));
      text(ctx, 'PAUSED', vw / 2, top, { align: 'center', color: '#ffe27a', scale: 2 });
      const L = J.game.level;
      text(ctx, 'LEVEL ' + L.index + ' - ' + L.def.name.toUpperCase(), vw / 2, top + 20, { align: 'center', color: '#c8c0e0' });
      this.menu.draw(ctx, vw / 2, top + 34, this.t);
      const cl = ui.controlsLine();
      if (cl && top + 34 + this.menu.height() + 14 < vh) text(ctx, cl, vw / 2, vh - 11, { align: 'center', color: '#c8c0e0' });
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
      S.best = S.best || {}; S.best[L.index] = Math.max(S.best[L.index] || 0, J.session.score);
      J.stageCleared('level', L.index); // marks it cleared, unlocks the next stage, saves
    },
    update() {
      this.t++;
      if (this.t % 24 === 0 && this.shown < this.rows.length) { this.shown++; J.audio.play('score'); }
      if (this.t > 40 && (J.input.pressed.jump || J.input.pressed.action || J.input.consumeTaps().length)) {
        if (this.shown < this.rows.length) { this.shown = this.rows.length; return; }
        J.audio.play('select');
        // after the last level: the ending. After a boss: straight to the map. Otherwise a bonus game for extra lives.
        if (this.L.index === J.FINAL_LEVEL) J.game.go('ending');
        else if (this.L.def.boss || !J.ui.minigame) J.game.go('map');
        else J.game.go('minigame', { next: 'map' });
      }
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h;
      this.L.draw(ctx);
      ctx.fillStyle = 'rgba(16,8,28,0.72)'; ctx.fillRect(0, 0, vw, vh);
      F.gradient(ctx, 'LEVEL CLEAR!', Math.round(vw / 2 - F.width('LEVEL CLEAR!', 3) / 2), 16, 3, ['#ffffff', '#ffe27a', '#ff9a2a'], OUT, 3);
      const pw = Math.min(260, vw - 20), px = Math.round(vw / 2 - pw / 2);
      panel(ctx, px, 50, pw, 22 + this.rows.length * 16, '#1c102c');
      for (let i = 0; i < this.shown; i++) {
        const r = this.rows[i], y = 60 + i * 16;
        text(ctx, r[0], px + 10, y, { color: '#fff6d8' });
        text(ctx, String(r[1]), px + pw / 2 + 10, y, { color: '#8ee0ff' });
        const s = '+' + r[2]; text(ctx, s, px + pw - 10 - F.width(s), y, { color: '#ffe27a' });
      }
      if (this.shown >= this.rows.length) {
        const s = 'SCORE ' + J.session.score; text(ctx, s, vw / 2, 66 + this.rows.length * 16 + 10, { align: 'center', color: '#ffffff' });
        if (Math.floor(this.t / 30) % 2) text(ctx, ui.prompt('CONTINUE'), vw / 2, vh - 20, { align: 'center' });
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
      const gx = Math.round(vw / 2), gy = Math.round(vh * 0.68);
      ctx.fillStyle = '#2a1e3a'; ctx.fillRect(gx - 14, gy, 28, 2);
      J.drawJamie(ctx, 'sad', gx, gy, { scarf: 'hang', t: this.t });
      const cy = gy - 36; // rain cloud
      ctx.fillStyle = OUT; ctx.fillRect(gx - 11, cy - 4, 22, 9); ctx.fillRect(gx - 7, cy - 7, 10, 4); ctx.fillRect(gx + 1, cy - 6, 8, 3);
      ctx.fillStyle = '#6a6a8a'; ctx.fillRect(gx - 10, cy - 3, 20, 7); ctx.fillRect(gx - 6, cy - 6, 8, 4); ctx.fillRect(gx + 2, cy - 5, 6, 3);
      ctx.fillStyle = '#8a8aa8'; ctx.fillRect(gx - 9, cy - 3, 8, 2); ctx.fillRect(gx - 5, cy - 5, 5, 2);
      ctx.fillStyle = '#4a4a6a'; ctx.fillRect(gx - 10, cy + 3, 20, 1);
      for (let i = 0; i < 4; i++) { const ry = (this.t * 1.5 + i * 7) % 26; ctx.fillStyle = '#8ee0ff'; ctx.fillRect(gx - 8 + i * 5, cy + 6 + Math.round(ry), 1, 3); }
      if (this.t > 60 && Math.floor(this.t / 30) % 2) text(ctx, ui.prompt('CONTINUE'), vw / 2, vh - 24, { align: 'center' });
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
      const gy = vh - 20;
      lines.forEach((l, i) => { const ly = Math.max(16 + i * 11, y0 + i * 14); if (ly < gy - 70) text(ctx, l, vw / 2, ly, { align: 'center', color: i === 5 ? '#ffe27a' : '#fff6d8' }); });
      // the vanquished: King Grumble on his back, Baron Gloomhorn sulking
      ctx.fillStyle = '#7a4a6a'; ctx.fillRect(0, gy, vw, vh - gy); ctx.fillStyle = '#c46a96'; ctx.fillRect(0, gy, vw, 1);
      A.draw(ctx, Math.floor(this.t / 12) % 2 ? 'king_flip' : 'king_flip2', Math.round(vw * 0.22), gy, {});
      A.draw(ctx, 'baron_kneel', Math.round(vw * 0.8), gy, { flip: true });
      J.drawJamie(ctx, Math.floor(this.t / 20) % 2 ? 'win' : 'jump', Math.round(vw / 2), gy - (Math.floor(this.t / 20) % 2 ? 0 : 6), { scarf: 'blow', t: this.t });
      if (this.t > 300 && Math.floor(this.t / 30) % 2) text(ctx, 'THE END', vw / 2, vh - 10, { align: 'center', color: '#ffe27a' });
    },
  };
})();
