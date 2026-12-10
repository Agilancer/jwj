'use strict';
/* Enemy art set D (Sugarspire + Starfall Reach).
   Sprites are painted into character grids with a tiny raster kit (shaded ellipses, stamps of
   hand-drawn detail, auto outline) and then registered through the normal sprite DSL, so every
   frame of a cycle shares one construction and can squash, stretch and bob properly. */
(() => {
  const A = J.art;
  // ---------- palette: fixed chars + 4-tone hue-shifted ramps (light -> dark) ----------
  const PAL = { o: '#2a1631', W: '#ffffff', e: '#1c1028' };
  const POOL = 'abcdfghijklmnpqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVXYZ0123456789@#$%&*+=?<>{}[]|~^;:,'.split('');
  const ramp = (...cols) => cols.map((c) => { const ch = POOL.shift(); PAL[ch] = c; return ch; }).join('');
  const RED = ramp('#ffb09a', '#ff5a5a', '#c8243c', '#7a1238');
  const PNK = ramp('#ffd6ee', '#ff8ad0', '#d8489a', '#8a2070');
  const GRN = ramp('#dcff8e', '#7ae04a', '#2ea84a', '#176a4a');
  const YEL = ramp('#fff8b8', '#ffd23a', '#e8901e', '#a04a18');
  const BLU = ramp('#c8f4ff', '#5ac8ff', '#2a7ae0', '#2a3a9c');
  const PUR = ramp('#ecc8ff', '#b47aff', '#7440c8', '#3e2280');
  const STL = ramp('#f4f6ff', '#b0b6d8', '#6c7098', '#3c3c60');
  const BRN = ramp('#e8b07a', '#b06a3a', '#7a3e22', '#4a2018');
  const SKN = ramp('#fff6e0', '#f6cfa0', '#d89468', '#9a5a48');
  const TEA = ramp('#c8ffe8', '#4ae0b0', '#1a9a8a', '#145a6a');
  const ORG = ramp('#ffe0a0', '#ffa040', '#e0601e', '#8e2a1a');
  const CRM = ramp('#ffffff', '#f0e8f4', '#c8b8dc', '#8a7aa8');
  const NVY = ramp('#6a78c8', '#3c4690', '#283064', '#1a1c40');
  const RSK = ramp('#ffc8b0', '#f4987e', '#d0645a', '#8e3448'); // skin flushed with effort
  const PERI = ramp('#c8d0ff', '#8a96f0', '#5258c0', '#30307c'); // star-mage robe (reads on violet skies)
  const X = { // single accent colours
    blush: ramp('#ff9ab0'), glow: ramp('#fff6a0'), cyan: ramp('#8ef6ff'), lime: ramp('#b8ff5a'), hot: ramp('#ff3a6a'), dk: ramp('#3a2048'),
  };
  // palette-swap variants (map one ramp to another)
  const swap = (vname, from, to) => { const m = {}; for (let i = 0; i < from.length; i++) m[from[i]] = PAL[to[i]]; A.variant(vname, m); };

  // ---------- raster kit ----------
  class G {
    // oy: drawing offset, so a figure can be given headroom without renumbering it
    constructor(w, h) { this.w = w; this.h = h; this.oy = 0; this.c = Array.from({ length: h }, () => Array(w).fill('.')); }
    set(x, y, ch) { x = Math.round(x); y = Math.round(y + this.oy); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y][x] = ch === '_' ? '.' : ch; return this; }
    get(x, y) { return this.at(Math.round(x), Math.round(y + this.oy)); }
    at(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.c[y][x] : '.'; } // raw grid cell
    // shaded ellipse, lit from the top-left. r = ramp (4 chars) or a single char. o: {x0,x1,y0,y1} clip, k = light bias
    ell(cx, cy, rx, ry, r, o = {}) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (x < (o.x0 ?? -99) || x > (o.x1 ?? 999) || y < (o.y0 ?? -99) || y > (o.y1 ?? 999)) continue;
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny > 1) continue;
        const t = nx * 0.55 + ny * 0.75 + (o.k || 0);
        this.set(x, y, r.length < 4 ? r[0] : r[t < -0.52 ? 0 : t < 0.12 ? 1 : t < 0.62 ? 2 : 3]);
      }
      return this;
    }
    // bell / gumdrop: rounded top widening to a base; hem(x) lifts the bottom edge per column
    dome(cx, top, rx, h, r, o = {}) {
      for (let y = top; y < top + h; y++) {
        const f = (y + 0.5 - top) / h, k = Math.min(1, f / (o.round || 0.62)), hw = rx * Math.pow(Math.sin(k * Math.PI / 2), o.pow || 0.75) * ((o.neck ?? 0.86) + (1 - (o.neck ?? 0.86)) * Math.min(1, f / 0.8));
        for (let x = Math.floor(cx - hw); x < Math.ceil(cx + hw); x++) {
          if (o.hem && y >= top + h - o.hem(x)) continue;
          const nx = (x + 0.5 - cx) / rx, t = nx * 0.6 + (f * 2 - 1) * 0.7;
          this.set(x, y, r.length < 4 ? r[0] : r[t < -0.6 ? 0 : t < 0.05 ? 1 : t < 0.7 ? 2 : 3]);
        }
      }
      return this;
    }
    // polar blob: rf(angle) -> radius
    blob(cx, cy, rf, r) {
      for (let y = -this.oy; y < this.h - this.oy; y++) for (let x = 0; x < this.w; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy), R = rf(Math.atan2(dy, dx));
        if (d > R) continue;
        const t = (dx * 0.55 + dy * 0.75) / R;
        this.set(x, y, r.length < 4 ? r[0] : r[t < -0.45 ? 0 : t < 0.12 ? 1 : t < 0.6 ? 2 : 3]);
      }
      return this;
    }
    rect(x, y, w, h, ch) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch); return this; }
    // box shaded as a slab: light top/left edge, dark bottom/right edge
    slab(x, y, w, h, r) { this.rect(x, y, w, h, r[1]); this.rect(x, y, w, 1, r[0]); this.rect(x, y, 1, h, r[0]); this.rect(x, y + h - 1, w, 1, r[2]); this.rect(x + w - 1, y, 1, h, r[2]); if (r[3]) this.set(x + w - 1, y + h - 1, r[3]); return this; }
    line(x0, y0, x1, y1, ch) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, ch); return this; }
    // stamp a hand-drawn grid: o W e literal; 1-4 -> ramps[0], 5-8 -> ramps[1], a-d -> ramps[2]; '_' erases; X.<name> via {key}
    st(rows, x, y, ramps = [], flip = false, extra = {}) {
      if (typeof rows === 'string') rows = rows.trim().split('\n').map((s) => s.trim());
      const w = Math.max(...rows.map((s) => s.length));
      rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) {
        const ch = row[i]; if (ch === '.' || ch === ' ') continue;
        let out = ch;
        if (ch >= '1' && ch <= '4') out = ramps[0][+ch - 1]; else if (ch >= '5' && ch <= '8') out = ramps[1][+ch - 5];
        else if (ch >= 'a' && ch <= 'd') out = ramps[2][ch.charCodeAt(0) - 97]; else if (extra[ch]) out = extra[ch];
        this.set(x + (flip ? w - 1 - i : i), y + j, out);
      } });
      return this;
    }
    outline(ch = 'o', diag = false) {
      const add = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (this.c[y][x] !== '.') continue;
        let n = this.at(x - 1, y) !== '.' || this.at(x + 1, y) !== '.' || this.at(x, y - 1) !== '.' || this.at(x, y + 1) !== '.';
        if (!n && diag) n = this.at(x - 1, y - 1) !== '.' || this.at(x + 1, y - 1) !== '.' || this.at(x - 1, y + 1) !== '.' || this.at(x + 1, y + 1) !== '.';
        if (n) add.push([x, y]);
      }
      for (const [x, y] of add) this.c[y][x] = ch;
      return this;
    }
    over(g, dx = 0, dy = 0, flip = false) { for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const ch = g.c[y][flip ? g.w - 1 - x : x]; if (ch !== '.') this.set(x + dx, y + dy, ch); } return this; }
    // draw a part on its own layer, outline it, then lay it over (gives overlapping limbs their own outline)
    part(fn, dx = 0, dy = 0) { const g = new G(this.w, this.h); g.oy = this.oy; fn(g); g.outline(); return this.over(g, dx, dy); }
    // pale rim light: repaint the outermost filled ring (call inside part(), before its outline) so a dark
    // sprite still separates from a dark sky. skip: chars to leave alone (eyes etc.)
    rim(ch, skip = 'eW') {
      const add = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const c = this.c[y][x]; if (c === '.' || skip.includes(c)) continue;
        if (this.at(x - 1, y) === '.' || this.at(x + 1, y) === '.' || this.at(x, y - 1) === '.' || this.at(x, y + 1) === '.') add.push([x, y]);
      }
      for (const [x, y] of add) this.c[y][x] = ch;
      return this;
    }
    // nearest-neighbour resample (used for squashed defeat frames)
    scaled(w, h) { const g = new G(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g.c[y][x] = this.c[Math.min(this.h - 1, Math.floor((y + 0.5) * this.h / h))][Math.min(this.w - 1, Math.floor((x + 0.5) * this.w / w))]; return g; }
    trim() { // crop empty rows from the top and columns from both sides evenly (keeps the horizontal centre)
      let t = 0; while (t < this.h - 1 && this.c[t].every((c) => c === '.')) t++;
      const g = new G(this.w, this.h - t); g.over(this, 0, -t); return g;
    }
    def(name, ax, ay) { A.def(name, PAL, this.c.map((r) => r.join('')), { ax: ax ?? Math.floor(this.w / 2), ay: ay ?? this.h }); return this; }
  }
  const mk = (name, w, h, fn, ax, ay) => { const g = new G(w, h); fn(g); g.def(name, ax, ay); return g; };
  // squashed "pancake" frame from an existing grid, with dizzy X eyes stamped by the caller
  const flatOf = (name, g, w, h, fn) => {
    let x0 = g.w, x1 = 0, y0 = g.h, y1 = 0;
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.c[y][x] !== '.') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const src = new G(x1 - x0 - 1, y1 - y0 - 1); src.over(g, -x0 - 1, -y0 - 1); // crop, dropping the old outline
    const o = new G(w, h); o.over(src.scaled(w - 2, h - 2), 1, 1); o.outline(); if (fn) fn(o); o.def(name); return o;
  };

  const gridOf = (name) => { const d = A.defs[name], g = new G(d.w, d.h); d.rows.forEach((r, y) => { for (let x = 0; x < d.w; x++) g.c[y][x] = r[x]; }); return g; };

  // shared little stamps
  const EYE = ['WW', 'We', 'We'];           // small eye, pupil toward facing side
  const EYEB = ['.WW.', 'WWWe', 'WWee', '.We.']; // big round eye
  const EYEX = ['e.e', '.e.', 'e.e'];       // knocked out
  const EYEHAPPY = ['.e.', 'e.e'];          // ^ squint
  const EYEMAD = ['e..', 'We.', 'WWe', 'WeW'];

  // =====================================================================================
  //                                   WORLD 5 - SUGARSPIRE
  // =====================================================================================

  // ---------- Gummo: gumdrop jelly bear, a living spring (colour variants set the bounce) ----------
  function gummy(name, rx, h, lift, face) {
    const W = 26, Hh = 24, cx = W / 2, base = Hh - 1 - lift;
    mk(name, W, Hh, (g) => {
      const top = base - h;
      // ears
      const er = 3, ex = rx * 0.7;
      g.ell(cx - ex, top + er * 0.9, er, er, GRN).ell(cx + ex, top + er * 0.9, er, er, GRN, { k: 0.25 });
      // feet
      const fy = Hh - 2 - (lift > 2 ? lift - 2 : 0), fx = rx * 0.55;
      g.ell(cx - fx, fy, 3, 1.6, GRN[2]).ell(cx + fx, fy, 3, 1.6, GRN[3]);
      // gumdrop body: dome on a soft base
      for (let y = top; y < base; y++) {
        const f = (y + 0.5 - top) / h, k = Math.min(1, f / 0.62), hw = rx * Math.pow(Math.sin(k * Math.PI / 2), 0.75) * (0.86 + 0.14 * Math.min(1, f / 0.8)) - (y === base - 1 ? 1 : 0);
        for (let x = Math.floor(cx - hw); x < Math.ceil(cx + hw); x++) {
          const nx = (x + 0.5 - cx) / rx, t = nx * 0.6 + (f * 2 - 1) * 0.7;
          g.set(x, y, GRN[t < -0.6 ? 0 : t < 0.05 ? 1 : t < 0.7 ? 2 : 3]);
        }
      }
      // jelly glow along the bottom + sugar sparkle highlight
      for (let x = Math.floor(cx - rx * 0.5); x < cx + rx * 0.3; x++) g.set(x, base - 2, GRN[1]);
      g.set(cx - rx * 0.55, top + h * 0.28, 'W').set(cx - rx * 0.55 + 1, top + h * 0.28 - 1, 'W');
      g.set(cx - rx * 0.55 - 1, top + h * 0.28 + 1, 'W').set(cx - rx * 0.3 + 2, top + 2, GRN[0]);
      // face
      const ey = Math.round(top + h * 0.42), sx = Math.round(cx) + 1;
      if (face === 'x') { g.st(EYEX, sx - 6, ey).st(EYEX, sx + 2, ey); g.rect(sx - 2, ey + 5, 3, 1, 'e'); }
      else if (face === 'squint') { g.st(EYEHAPPY, sx - 6, ey + 1).st(EYEHAPPY, sx + 2, ey + 1); g.rect(sx - 2, ey + 4, 3, 2, 'e').set(sx - 1, ey + 5, PNK[1]); }
      else { g.st(['WWW', 'WWe', 'Wee', 'Wee'], sx - 6, ey).st(['WWW', 'WWe', 'Wee', 'Wee'], sx + 2, ey); if (face === 'o') g.rect(sx - 2, ey + 5, 2, 2, 'e'); else g.st(['e...e', '.eee.'], sx - 3, ey + 5); g.set(sx - 8, ey + 4, X.blush).set(sx + 6, ey + 4, X.blush); }
      g.outline();
    });
  }
  gummy('ed_gummy1', 9.5, 15, 0, '');        // rest
  gummy('ed_gummy2', 11, 12, 0, 'squint');   // squat (anticipation)
  gummy('ed_gummy3', 8.5, 18, 3, 'o');       // stretch / rise
  gummy('ed_gummy4', 9, 16, 4, '');          // airborne
  gummy('ed_gummy_flat', 12, 6, 0, 'x'); gummy('ed_gummy_hurt', 9.5, 15, 1, 'x');
  swap('gum_red', GRN, RED); swap('gum_yel', GRN, YEL); swap('gum_pur', GRN, PUR); swap('gum_blu', GRN, BLU); swap('gum_pnk', GRN, PNK);

  // ---------- Jack-in-the-box ----------
  function jackbox(name, lid, crank) {
    mk(name, 22, 22, (g) => {
      const bx = 2, by = 9;
      // crank on the side
      g.part((p) => { const a = crank * Math.PI / 2; const kx = 19 + Math.round(Math.cos(a) * 1.6), ky = 14 + Math.round(Math.sin(a) * 2.4); p.line(18, 14, kx, ky, STL[1]); p.rect(kx, ky - 1, 2, 2, RED[1]).set(kx, ky - 1, RED[0]); });
      g.part((p) => {
        p.slab(bx, by, 16, 12, BLU);
        p.rect(bx + 1, by + 1, 14, 1, BLU[0]); p.rect(bx + 11, by + 2, 4, 9, BLU[2]); p.rect(bx + 1, by + 10, 14, 1, BLU[3]);
        // gold trim + star badge
        p.rect(bx, by, 16, 2, YEL[1]).rect(bx, by, 16, 1, YEL[0]).rect(bx, by + 10, 16, 2, YEL[2]).rect(bx, by + 11, 16, 1, YEL[3]);
        p.rect(bx, by, 2, 12, YEL[1]).rect(bx, by, 1, 12, YEL[0]).rect(bx + 14, by, 2, 12, YEL[2]).rect(bx + 15, by, 1, 12, YEL[3]);
        p.st(['...1...', '..121..', '1122211', '.12223.', '.12.23.', '.2...3.'], bx + 4, by + 3, [YEL]);
      });
      if (lid === 0) g.part((p) => { p.slab(1, 6, 18, 4, RED); p.rect(2, 6, 16, 1, RED[0]); p.rect(8, 5, 4, 1, YEL[1]); });
      else if (lid === 1) { // ajar: dark gap with two eyes peeking
        g.rect(bx + 1, by - 2, 14, 2, 'e'); g.st(['W.W', 'e.e'], bx + 8, by - 2); g.set(bx + 8, by - 2, 'W').set(bx + 10, by - 2, 'W');
        g.part((p) => { p.slab(1, 3, 18, 4, RED); p.rect(2, 3, 16, 1, RED[0]); p.rect(8, 2, 4, 1, YEL[1]); });
      } else { // open: lid flung back
        g.rect(bx + 1, by - 1, 14, 1, 'e');
        g.part((p) => { p.slab(0, 0, 4, 10, RED); p.rect(0, 0, 1, 10, RED[0]); p.rect(3, 4, 1, 3, YEL[1]); });
      }
    });
  }
  jackbox('ed_jack_box1', 0, 0); jackbox('ed_jack_box2', 0, 1); jackbox('ed_jack_rattle1', 1, 2); jackbox('ed_jack_rattle2', 1, 3); jackbox('ed_jack_open', 2, 0);
  function jackhead(name, mood, sway) {
    mk(name, 24, 24, (g) => {
      const cx = 12, cy = 15;
      // jester hat: two curling horns with bells
      g.part((p) => {
        p.st(['...11........', '..1222.......', '.12233.......', '12233........', '1233.........', '.23..........'], 1 + sway, 2, [PUR]);
        p.st(['........11...', '.......1222..', '.......12233.', '........2233.', '.........233.', '..........3..'], 9 + sway, 2, [YEL]);
        p.ell(cx - 3, 8, 5, 4.5, PUR, { x1: cx - 1 }).ell(cx + 3, 8, 5, 4.5, YEL, { x0: cx });
        p.rect(cx - 7, 10, 14, 2, CRM[1]).rect(cx - 7, 11, 14, 1, CRM[2]);
      });
      g.part((p) => { p.ell(1.5 + sway, 8.5, 1.6, 1.6, YEL).ell(22.5 + sway, 8.5, 1.6, 1.6, YEL); });
      // face
      g.part((p) => {
        p.ell(cx, cy, 7.5, 6.5, CRM);
        p.ell(cx - 5.5, cy + 2, 1.6, 1.3, X.blush).ell(cx + 5.5, cy + 2, 1.6, 1.3, X.blush);
        if (mood === 'laugh') { p.st(EYEHAPPY, cx - 5, cy - 3).st(EYEHAPPY, cx + 2, cy - 3); p.st(['e.......e', 'eWWWWWWWe', '.e22222e.', '..e222e..', '...eee...'], cx - 4.5, cy + 1, [RED]); }
        else if (mood === 'x') { p.st(EYEX, cx - 5, cy - 3).st(EYEX, cx + 2, cy - 3); p.st(['.eeeee.', 'e.....e'], cx - 3.5, cy + 3); }
        else { p.st(['.e.', 'eWe', 'eee', '.e.'], cx - 5, cy - 4).st(['.e.', 'eWe', 'eee', '.e.'], cx + 2, cy - 4); p.st(['e.......e', '.eWWWWWe.', '..eeeee..'], cx - 4.5, cy + 2); }
        p.ell(cx, cy, 2, 2, RED).set(cx - 1, cy - 1, 'W');
      });
      // ruff collar
      g.part((p) => { for (let i = 0; i < 5; i++) p.ell(cx - 8 + i * 4, 22, 2.4, 1.8, i % 2 ? RED : CRM); });
    });
  }
  jackhead('ed_jack_head1', 'grin', 0); jackhead('ed_jack_head2', 'grin', 1); jackhead('ed_jack_laugh1', 'laugh', 0); jackhead('ed_jack_laugh2', 'laugh', -1); jackhead('ed_jack_hurt', 'x', 0);

  // ---------- Tin Trooper: wind-up toy soldier ----------
  // leg: phase 0..3, lean: 0 upright / 1 slumped, key: 0..3 rotation
  function trooper(name, leg, lean, key, face) {
    mk(name, 24, 33, (g) => {
      const bob = leg % 2 ? -1 : 0, bx = 8, by = 17 + bob + (lean ? 1 : 0);
      // wind-up key on the back
      g.part((p) => {
        const ky = by + 3, kx = bx - 5;
        p.rect(bx - 2, ky + 1, 3, 1, YEL[2]);
        if (key === 0) p.st(['.111.', '12.23', '1...3', '12.33', '.233.'], kx - 1, ky - 1, [YEL]);
        else if (key === 2) p.st(['1', '2', '2', '2', '3'], kx + 1, ky - 1, [YEL]);
        else p.st(['.11.', '1.23', '1..3', '2.33', '.33.'], kx, ky - 1, [YEL]);
      });
      // legs (stiff, swinging from the hip) with shiny boots
      const sw = [[-3, 3], [0, 0], [3, -3], [0, 0]][leg];
      const legAt = (hx, dx, back) => g.part((p) => { const hy = by + 8, fy = 32 - (dx > 1 ? 1 : 0); p.line(hx, hy, hx + dx * 0.6, fy - 3, CRM[back ? 2 : 0]); p.line(hx + 1, hy, hx + 1 + dx * 0.6, fy - 3, CRM[back ? 3 : 1]); p.rect(hx + dx - 1, fy - 2, 4, 2, 'e'); p.set(hx + dx, fy - 2, STL[1]); });
      legAt(bx + 1, sw[1], true); legAt(bx + 4, sw[0], false);
      const ox = lean ? 2 : 0, oy = lean ? 2 : 0;
      // coat
      g.part((p) => {
        p.slab(bx, by, 8, 9, RED); p.rect(bx + 5, by + 1, 2, 7, RED[2]);
        p.line(bx + 1, by + 1, bx + 6, by + 6, CRM[0]).line(bx + 6, by + 1, bx + 1, by + 6, CRM[1]);
        p.set(bx + 4, by + 3, YEL[1]).set(bx + 4, by + 7, YEL[1]); p.rect(bx, by + 8, 8, 1, NVY[1]);
        p.rect(bx - 1, by, 3, 2, YEL[1]).rect(bx + 6, by, 3, 2, YEL[2]); // epaulettes
      });
      // arm
      g.part((p) => { const ax = bx + 3, ay = by + 2; const d = lean ? 2 : sw[1] * 0.6; p.line(ax, ay, ax + d, ay + 5, RED[1]); p.line(ax + 1, ay, ax + 1 + d, ay + 5, RED[2]); p.rect(ax + d, ay + 5, 2, 2, CRM[0]); });
      // head + shako. Slumped (asleep / winding / hurt) the SAME tall shako tips forward over his eyes:
      // it is drawn upright and then sheared, so it stays on-model instead of turning into a cap
      g.part((p) => {
        const hx = bx + 1 + ox, hy = by - 6 + oy;
        p.ell(hx + 3.5, hy + 3.5, 4, 3.6, SKN);
        if (face === 'zz') { p.rect(hx + 4, hy + 3, 3, 1, 'e'); p.set(hx + 4, hy + 2, SKN[2]).set(hx + 6, hy + 2, SKN[2]); } else if (face === 'x') p.st(EYEX, hx + 4, hy + 2); else { p.rect(hx + 5, hy + 2, 1, 2, 'e'); if (face === 'mad') p.line(hx + 3, hy + 1, hx + 6, hy + 2, 'e'); }
        p.set(hx + 3, hy + 4, X.blush).set(hx + 4, hy + 4, X.blush);
        p.st(['.ee', 'e.e'], hx + 5, hy + 5); // moustache
        const shako = (q) => {
          q.slab(hx, hy - 6, 8, 6, NVY); q.rect(hx + 1, hy - 5, 2, 4, NVY[0]); q.rect(hx - 1, hy - 1, 10, 1, YEL[1]); q.rect(hx + 5, hy, 5, 1, NVY[3]);
          q.st(['.1.', '121', '.2.'], hx + 3, hy - 5, [YEL]);
          q.st(['.W.', '.1.', '121', '121'], hx + 2.5, hy - 10, [STL]); // helmet spike
        };
        if (!lean) shako(p);
        else { const q = new G(p.w, p.h); shako(q); for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const ch = q.c[y][x]; if (ch !== '.') p.set(x + Math.round(Math.max(0, hy - 1 - y) * 0.45), y + 1, ch); } }
      });
    });
  }
  for (let i = 0; i < 4; i++) trooper('ed_trooper' + (i + 1), i, 0, i, i % 2 ? '' : '');
  trooper('ed_trooper_slow1', 0, 0, 1, 'mad'); trooper('ed_trooper_slow2', 1, 0, 1, 'mad');
  trooper('ed_trooper_sleep1', 1, 1, 0, 'zz'); trooper('ed_trooper_sleep2', 1, 1, 0, 'zz');
  for (let i = 0; i < 4; i++) trooper('ed_trooper_wind' + (i + 1), 1, 1, i, 'zz');
  trooper('ed_trooper_hurt', 1, 1, 2, 'x');
  flatOf('ed_trooper_flat', gridOf('ed_trooper_hurt'), 26, 9);

  // ---------- Quackers: rubber duck raft (friendly ride) ----------
  function ducky(name, bob, tail, mood) {
    mk(name, 30, 27, (g) => {
      g.oy = 3;
      // tail feathers
      g.part((p) => p.st(tail ? ['11...', '122..', '.223.', '..33.'] : ['.1...', '112..', '1223.', '.233.'], 1, 9 - tail, [YEL]));
      // body
      g.part((p) => { p.ell(13, 16, 11, 7, YEL); p.ell(12, 16.5, 5.5, 3.2, YEL[2], { y0: 15 }); p.ell(11.5, 15.6, 5.5, 3, YEL[1]); p.st(['1.', '.1'], 5, 12, [YEL]); p.rect(3, 21, 20, 2, YEL[3]); });
      // head
      g.part((p) => {
        const hy = 7 + bob;
        p.ell(20, hy, 6, 5.6, YEL);
        p.set(17, hy - 3, 'W').set(18, hy - 4, 'W');
        if (mood === 'happy') p.st(EYEHAPPY, 20, hy - 2); else if (mood === 'blink') p.rect(20, hy - 1, 3, 1, 'e'); else p.st(['.ee', 'eWe', 'eee'], 20, hy - 2);
        p.ell(18, hy + 2, 1.5, 1.2, X.blush);
        // sailor cap
        p.st(['..1111..', '.112223.', '55555555'], 15, hy - 8, [CRM, BLU]); p.set(19, hy - 9, RED[1]).set(20, hy - 9, RED[2]);
      });
      // beak
      g.part((p) => { const hy = 7 + bob; if (mood === 'happy') p.st(['.111.', '1222.', '.ee..', '2333.', '.33..'], 24, hy - 1, [ORG]); else p.st(['.111.', '12223', '.333.'], 24, hy, [ORG]); });
    });
  }
  ducky('ed_ducky1', 0, 0, ''); ducky('ed_ducky2', 0, 1, ''); ducky('ed_ducky3', 1, 1, 'blink'); ducky('ed_ducky4', 1, 0, '');
  ducky('ed_ducky_ride1', 0, 1, 'happy'); ducky('ed_ducky_ride2', -1, 0, 'happy');

  // ---------- Jolly Juggler: clown on a unicycle ----------
  // pose: 'ride' | 'wind' | 'throw' | 'x'
  function juggler(name, ph, pose) {
    mk(name, 26, 36, (g) => {
      const cx = 12, wy = 29, sway = pose === 'wind' ? -2 : pose === 'throw' ? 2 : [0, 1, 0, -1][ph], bob = ph % 2 ? 0 : 1, ty = 16 + bob;
      // wheel
      g.part((p) => {
        p.ell(cx, wy, 6, 6, 'e'); p.ell(cx, wy, 4.6, 4.6, X.dk);
        const a = ph * Math.PI / 4;
        for (const k of [0, 1]) { const b = a + k * Math.PI / 2; p.line(cx - Math.cos(b) * 4, wy - Math.sin(b) * 4, cx + Math.cos(b) * 4 - 0.5, wy + Math.sin(b) * 4 - 0.5, STL[1]); }
        p.rect(cx - 1, wy - 1, 2, 2, YEL[1]);
        for (let i = 0; i < 16; i++) { const b = i * Math.PI / 8; if (Math.cos(b) * 0.55 + Math.sin(b) * 0.75 < -0.35) p.set(cx - 0.5 + Math.cos(b) * 5.4, wy - 0.5 + Math.sin(b) * 5.4, STL[2]); }
      });
      // seat post
      g.part((p) => { p.line(cx, wy - 6, cx + sway * 0.5, ty + 6, STL[1]); p.rect(cx - 2 + Math.round(sway * 0.5), ty + 5, 5, 1, RED[2]); });
      // legs down to the pedals
      const pa = ph * Math.PI / 2;
      for (const k of [1, 0]) g.part((p) => { const b = pa + k * Math.PI, px = cx + Math.cos(b) * 2.5, py = wy + Math.sin(b) * 2.5; const hx = cx - 2 + k * 3 + sway * 0.5; p.line(hx, ty + 5, px, py, (k ? BLU : PNK)[k ? 2 : 1]); p.line(hx + 1, ty + 5, px + 1, py, (k ? BLU : PNK)[k ? 3 : 2]); p.rect(px - 1, py, 4, 2, k ? RED[2] : RED[1]); });
      // arms
      const arm = (side, hx, hy) => g.part((p) => { const sx = cx + sway + side * 3, sy = ty; p.line(sx, sy, hx, hy, side < 0 ? PNK[1] : BLU[1]); p.line(sx, sy + 1, hx, hy + 1, side < 0 ? PNK[2] : BLU[2]); p.ell(hx + 0.5, hy + 0.5, 1.6, 1.6, CRM); });
      if (pose === 'wind') { arm(-1, cx - 8, ty - 9); }
      else if (pose === 'throw') arm(-1, cx - 4, ty + 3);
      else arm(-1, cx + sway - 7, ty - 1 - (ph % 2 ? 2 : 0));
      // harlequin torso
      g.part((p) => { const x = cx + sway; p.ell(x, ty + 2, 4.2, 4.4, PNK, { x1: x - 1 }).ell(x, ty + 2, 4.2, 4.4, BLU, { x0: x }); p.set(x - 2, ty + 2, YEL[1]).set(x + 1, ty + 1, YEL[1]).set(x + 1, ty + 4, YEL[0]); });
      if (pose === 'wind') arm(1, cx + 5, ty + 1); else if (pose === 'throw') arm(1, cx + 10, ty - 3); else arm(1, cx + sway + 7, ty - 1 - (ph % 2 ? 0 : 2));
      // ruff
      g.part((p) => { const x = cx + sway * 1.3; for (let i = 0; i < 5; i++) { const fx = x - 6 + i * 3; p.ell(fx, ty - 2.5, 1.9, 2, i % 2 ? PNK : CRM); p.set(fx, ty - 1, i % 2 ? PNK[3] : CRM[3]); } });
      // head with cone hat
      g.part((p) => {
        const x = cx + Math.round(sway * 1.5), y = ty - 8;
        p.st(['....1....', '...12....', '...123...', '..1223...', '..12233..', '.1122334.'], x - 4, y - 9, [PUR]); p.set(x - 1, y - 6, YEL[1]).set(x, y - 4, YEL[1]);
        p.ell(x + 0.5, y - 10, 1.7, 1.7, YEL);
        p.ell(x - 5, y, 2, 2.4, ORG).ell(x + 5, y, 2, 2.4, ORG, { k: 0.3 }); // tufts of hair
        p.ell(x, y, 4.6, 4.3, CRM);
        if (pose === 'x') { p.st(EYEX, x - 3, y - 2).st(EYEX, x + 1, y - 2); }
        else if (pose === 'wind') { p.rect(x - 2, y - 2, 2, 2, 'e').rect(x + 2, y - 2, 2, 2, 'e'); p.line(x - 3, y - 4, x - 1, y - 3, 'e').line(x + 4, y - 4, x + 2, y - 3, 'e'); p.rect(x - 1, y + 2, 4, 1, 'e'); }
        else { p.rect(x - 2, y - 2, 1, 2, 'e').rect(x + 3, y - 2, 1, 2, 'e'); p.st(pose === 'throw' ? ['e...e', 'e222e', '.eee.'] : ['e...e', '.eee.'], x - 1.5, y + 1, [RED]); }
        p.rect(x, y - 1, 2, 2, RED[1]).set(x, y - 1, RED[0]);
        p.set(x - 3, y + 1, X.blush).set(x + 4, y + 1, X.blush);
      });
    });
  }
  for (let i = 0; i < 4; i++) juggler('ed_juggler' + (i + 1), i, 'ride');
  juggler('ed_juggler_wind', 1, 'wind'); juggler('ed_juggler_throw', 2, 'throw'); juggler('ed_juggler_hurt', 0, 'x');
  flatOf('ed_juggler_flat', gridOf('ed_juggler_hurt'), 28, 10);
  for (const [i, rot] of [[1, 0], [2, 1]]) mk('ed_jball' + i, 10, 10, (g) => { g.ell(5, 5, 4, 4, RED); if (rot) { g.line(1, 5, 8, 5, CRM[0]); g.set(5, 2, YEL[1]).set(5, 7, YEL[2]); } else { g.line(5, 1, 5, 8, CRM[0]); g.set(2, 5, YEL[1]).set(7, 5, YEL[2]); } g.set(3, 3, 'W'); g.outline(); });
  swap('ball_blu', RED, BLU); swap('ball_yel', RED, YEL); swap('ball_grn', RED, GRN);

  // ---------- Big Barnaby: circus strongman ----------
  // thick limb: a chain of shaded ellipses from (x0,y0) radius r0 to (x1,y1) radius r1
  const limb = (p, x0, y0, x1, y1, r0, r1, rp, k = 0) => { const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) { const f = i / n, r = r0 + (r1 - r0) * f; p.ell(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, r, r, rp, { k }); } };
  // tapered torso rows: width w0 at y0 -> w1 at y1, lit from the top-left
  const taper = (p, cx, y0, y1, w0, w1, rp, k = 0) => { for (let y = y0; y <= y1; y++) { const f = (y - y0) / Math.max(1, y1 - y0), hw = (w0 + (w1 - w0) * Math.pow(f, 0.8)) / 2; for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) { const nx = (x + 0.5 - cx) / hw, t = nx * 0.75 + f * 0.55 - 0.15 + k - (y === y0 ? 0.4 : 0); p.set(x, y, rp[t < -0.45 ? 0 : t < 0.3 ? 1 : t < 0.75 ? 2 : 3]); } } };
  // repaint every second pair of rows of one ramp with another (candy-striped tights)
  const stripes = (p, from, to) => { for (let y = 0; y < p.h; y++) if (Math.floor(y / 2) % 2) for (let x = 0; x < p.w; x++) { const i = from.indexOf(p.c[y][x]); if (i >= 0) p.c[y][x] = to[i]; } };
  const leopard = (p, cx, y0, y1, hw0, dw) => { for (let y = y0; y <= y1; y++) { const hw = hw0 - (y - y0) * dw; for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) { const spot = (x * 5 + y * 3) % 11, edge = x >= Math.round(cx + hw) - 3; p.set(x, y, spot === 0 ? BRN[3] : spot === 1 && y % 2 ? BRN[2] : edge ? ORG[2] : x < cx - hw + 3 ? ORG[0] : ORG[1]); } } };
  // pose: 'up' (bar overhead, walking) | 'heave' (slam telegraph) | 'catch' (lift: knees bent, bar dipped 5 px)
  //       | 'press' (lift: arms locked out, bar 5 px higher, up on his toes) | 'proud' | 'slam' | 'pant' | 'x'
  // walk: frames 1/3 are contacts (wide stance, body low); 2/4 are passing frames: one boot lifted 3 px, the body
  // up 2 px and swayed over the planted leg, the bar tipping and that side's elbow pumping out
  const BARN = {
    up: [{ legs: [[-6, 0], [6, 0]], bob: 0, sway: 0, tilt: 0, flare: [0, 0] }, { legs: [[-3, 3], [4, 0]], bob: -2, sway: 1, tilt: -1, flare: [2, 0] },
      { legs: [[-6, 0], [6, 0]], bob: 0, sway: 0, tilt: 0, flare: [0, 0] }, { legs: [[-4, 0], [3, 3]], bob: -2, sway: -1, tilt: 1, flare: [0, 2] }],
    heave: { legs: [[-7, 0], [6, 0]], bob: 2, sway: 0, bar: -2, flare: [-1, -1] },
    catch: { legs: [[-8, 0], [8, 0]], bob: 4, sway: 0, bar: 5, flare: [3, 3], knees: 3 },
    press: { legs: [[-3, 0], [3, 0]], bob: -3, sway: 0, bar: -5, flare: [-3, -3], toes: 1 },
    proud: { legs: [[-6, 0], [6, 0]], bob: -1, sway: 0, bar: 0, flare: [1, 1] },
  };
  function barnaby(name, pose, ph) {
    mk(name, 40, 40, (g) => {
      const cx = 19, up = !!BARN[pose];
      const Q = pose === 'up' ? BARN.up[ph] : BARN[pose] || {};
      const bob = Q.bob || 0, tilt = pose === 'heave' ? (ph ? 1 : -1) : Q.tilt || 0; // the barbell see-saws as he lumbers
      const bell = (x0, y0, x1, y1) => {
        g.part((p) => { p.line(x0, y0, x1, y1, STL[0]); p.line(x0, y0 + 1, x1, y1 + 1, STL[2]); });
        for (const [x, y] of [[x0, y0], [x1, y1]]) g.part((p) => { p.ell(x, y + 0.5, 4.8, 5.2, NVY); p.ell(x - 1.6, y - 1.6, 1.4, 1.2, NVY[0]); p.set(x - 2, y - 3, 'W'); p.rect(x - 1, y + 4, 3, 1, NVY[3]); });
      };
      const boot = (p, x, fy, toes) => { if (toes) { p.rect(x - 2, fy - 3, 5, 3, 'e'); p.rect(x - 1, fy - 3, 2, 1, X.dk); } else { p.rect(x - 3, fy - 3, 7, 3, 'e'); p.rect(x - 2, fy - 3, 3, 1, X.dk); p.set(x + 3, fy - 1, X.dk); } };
      if (up) {
        const sw = Q.sway || 0, ty = 19 + bob, by = 7 + (Q.bar !== undefined ? Q.bar : bob), hip = ty + 13;
        // legs: candy-striped tights; bent knees splay out when he squats
        for (const k of [0, 1]) g.part((p) => {
          const [dx, lift] = Q.legs[k], s = k ? 1 : -1, hx = cx + sw + s * 3, fx = cx + dx, fy = 40 - lift - (Q.toes || 0);
          const rp = k ? [RED[2], RED[2], RED[3], RED[3]] : RED;
          if (Q.knees) { const kx = fx + s * Q.knees, ky = Math.round((hip + fy - 4) / 2); limb(p, hx, hip, kx, ky, 2.8, 2.6, rp); limb(p, kx, ky, fx, fy - 4, 2.6, 2.4, rp); }
          else limb(p, hx, hip, fx + (lift ? -s : 0), fy - 4, 2.8, 2.4, rp);
          stripes(p, RED, CRM); boot(p, fx, fy, Q.toes);
        });
        bell(cx - 15 + sw, by + tilt, cx + 15 + sw, by - tilt);
        // arms raised to the bar: round shoulders, bulging biceps; the elbows pump with the stride
        for (const k of [0, 1]) g.part((p) => {
          const s = k ? 1 : -1, fl = (Q.flare || [0, 0])[k], sx = cx + sw + s * 9, sy = ty + 2, hx = cx + sw + s * 12, hy = by + 2 - s * tilt;
          const ex = cx + sw + s * (15 + Math.max(-2, fl)), ey = Math.min(ty - 4 - Math.max(0, fl), Math.round((sy + hy) / 2) + 1);
          limb(p, sx, sy, ex, ey, 3.6, 3, SKN, k ? 0.3 : -0.1); limb(p, ex, ey, hx, hy + 1, 2.6, 2.2, SKN, k ? 0.3 : -0.1);
          p.ell(hx, hy + 1, 2.3, 2, SKN[1]); p.set(ex - 1, ey - 2, SKN[0]).set(ex - 2, ey - 1, SKN[0]);
        });
        // torso: barrel chest tapering to the waist, leopard leotard on one strap, champion's belt
        g.part((p) => {
          const x = cx + sw;
          taper(p, x, ty, ty + 12, 24, 14, SKN);
          p.line(x - 7, ty + 5, x - 2, ty + 6, SKN[2]).line(x + 1, ty + 6, x + 6, ty + 5, SKN[2]); p.set(x - 5, ty + 2, SKN[0]).set(x - 6, ty + 3, SKN[0]);
          leopard(p, x, ty + 7, ty + 12, 7.6, 0.3);
          p.line(x + 7, ty, x + 1, ty + 7, ORG[1]); p.line(x + 8, ty, x + 2, ty + 7, ORG[2]);
          p.rect(x - 7, ty + 12, 15, 2, YEL[1]).rect(x - 7, ty + 12, 15, 1, YEL[0]).rect(x - 7, ty + 13, 15, 1, YEL[2]); p.rect(x - 1, ty + 11, 4, 4, YEL[1]).set(x, ty + 12, 'W').set(x + 2, ty + 14, YEL[3]);
        });
        const face = pose === 'heave' ? 'strain' : pose === 'catch' ? 'effort' : pose === 'press' ? 'hup' : pose === 'proud' ? 'grin' : '';
        g.part((p) => head(p, cx + 1 + sw, ty - 4 + (pose === 'catch' ? 1 : 0), face));
        if (pose === 'heave' || pose === 'catch') for (const [x, y] of [[cx - 10, ty - 9 + ph], [cx + 10, ty - 8 - ph]]) g.st(['.W.', 'WWZ', '.Z.'], x, y, [], false, { Z: X.cyan });
        if (pose === 'proud') g.st(['..W..', '..W..', 'WWWWW', '..W..', '..W..'], cx + 10, ty - 14).st(['.W.', 'WWW', '.W.'], cx - 13, ty - 12);
      } else {
        // winded: crouched, hands on knees, back heaving. (slam: bar just smashed down in front)
        const breath = pose === 'pant' ? ph : 0, ty = 20 - breath, slam = pose === 'slam';
        if (!slam) bell(cx - 15, 35, cx + 15, 35);
        for (const k of [0, 1]) g.part((p) => { const s = k ? 1 : -1; limb(p, cx + s * 3, 31, cx + s * 12, 31, 2.8, 3.2, k ? [RED[2], RED[2], RED[3], RED[3]] : RED); limb(p, cx + s * 12, 31, cx + s * 11, 36, 2.8, 2.4, k ? [RED[2], RED[2], RED[3], RED[3]] : RED); stripes(p, RED, CRM); boot(p, cx + s * 11, 40); });
        g.part((p) => {
          taper(p, cx + 1, ty, ty + 9, 22, 13, SKN, 0.1);
          p.set(cx - 4, ty + 2, SKN[0]).set(cx - 5, ty + 3, SKN[0]);
          leopard(p, cx + 1, ty + 5, ty + 9, 7.6, 0.3);
          p.rect(cx - 5, ty + 9, 13, 2, YEL[1]).rect(cx - 5, ty + 9, 13, 1, YEL[0]); p.rect(cx, ty + 8, 4, 3, YEL[1]).set(cx + 1, ty + 9, 'W');
        });
        // arms: down to the knees (pant) or to the bar on the floor (slam)
        for (const k of [0, 1]) g.part((p) => { const s = k ? 1 : -1, hx = cx + s * (slam ? 13 : 11), hy = slam ? 33 : 28; limb(p, cx + s * 9, ty + 2, hx, hy, 3.2, 2.4, SKN, k ? 0.3 : -0.1); p.ell(hx, hy + 1, 2.4, 2, SKN[1]); });
        if (slam) bell(cx - 15, 35, cx + 15, 35);
        g.part((p) => head(p, cx + 3, ty - 2 + breath, pose === 'x' ? 'x' : slam ? 'shout' : 'tired'));
        if (pose === 'pant') g.st(['.W.', 'WWZ', '.Z.'], cx - 7, ty - 7 + ph * 2, [], false, { Z: X.cyan });
      }
    });
    // faces: '' / tired / x / strain (heave: squeezed-shut eyes, gritted teeth, flushed skin, a throbbing vein)
    //        effort (catching Jamie: one eye squeezed, gritted grin) / hup (pressing: eyes shut, mouth wide) / grin / shout
    function head(p, x, y, f) {
      const flushed = f === 'strain' || f === 'shout' || f === 'hup', sk = flushed ? RSK : SKN;
      p.ell(x - 5, y + 1, 1.6, 2, sk[2]); // ear
      p.ell(x, y, 5.5, 5.2, sk);
      p.set(x - 2, y - 4, 'W').set(x - 3, y - 3, 'W'); // bald shine
      p.st(['.e', 'e.', 'ee'], x - 1, y - 8); // the one proud curl
      if (f === 'x') p.st(EYEX, x, y - 3).st(EYEX, x + 4, y - 3);
      else if (f === 'tired') { p.rect(x + 1, y - 1, 2, 1, 'e').rect(x + 4, y - 1, 2, 1, 'e'); p.line(x, y - 3, x + 2, y - 3, 'e'); }
      else if (f === 'strain' || f === 'shout' || f === 'hup') { // > < squeezed shut under a knotted brow
        p.st(['e..', '.ee', 'e..'], x, y - 3).st(['..e', 'ee.', '..e'], x + 3, y - 3); p.line(x, y - 5, x + 2, y - 4, 'e').line(x + 6, y - 5, x + 4, y - 4, 'e');
        p.st(['3.3', '.3.'], x - 3, y - 5, [sk]); // vein
      } else if (f === 'effort') { p.st(['e..', '.ee', 'e..'], x, y - 3); p.rect(x + 4, y - 3, 1, 2, 'e'); p.line(x + 3, y - 5, x + 5, y - 4, 'e'); p.line(x, y - 5, x + 2, y - 4, 'e'); }
      else if (f === 'grin') { p.st(EYEHAPPY, x, y - 3).st(EYEHAPPY, x + 3, y - 3); }
      else { p.rect(x + 1, y - 2, 1, 2, 'e').rect(x + 4, y - 2, 1, 2, 'e'); p.line(x, y - 4, x + 2, y - 4, 'e'); p.line(x + 4, y - 4, x + 5, y - 4, 'e'); }
      p.rect(x + 2, y, 2, 1, sk[2]); // nose
      p.st(['ee......ee', '.eee..eee.', '..eeeeee..'], x - 2, y + 1); // handlebar moustache
      if (f === 'tired') p.rect(x + 2, y + 4, 2, 2, PNK[1]).set(x + 3, y + 5, PNK[2]);
      else if (f === 'strain' || f === 'effort') p.st(['eeeeee', 'eWeWWe', 'eeeeee'], x, y + 3); // gritted teeth
      else if (f === 'hup' || f === 'shout') p.st(['.eeee.', 'eW22We', 'e2222e', '.eeee.'], x, y + 3, [RED]);
      else if (f === 'grin') p.st(['eeeeee', 'eWWWWe', '.eeee.'], x, y + 3);
      if (flushed) p.set(x - 2, y + 1, RED[1]).set(x + 6, y + 1, RED[1]).set(x - 3, y + 1, RED[2]); else p.set(x - 2, y + 1, X.blush).set(x + 6, y + 1, X.blush);
      if (f === 'strain' || f === 'hup') p.set(x + 6, y - 6, X.cyan).set(x + 7, y - 5, X.cyan).set(x + 7, y - 4, 'W'); // a bead of sweat
    }
  }
  // floor ripple from the barbell slam: a curling crest of gold dust (faces right)
  [['........12..', '......1122..', '....11222...', '..1122233.5.', '.112223334..', '122233334445'],
    ['.........1..', '.......1122.', '.....11223..', '...112233...', '.11222333.5.', '122233334455'],
    ['............', '........11..', '.....11222..', '...1122233..', '.112223333..', '122233334444']]
    .forEach((rows, i) => mk('ed_quake' + (i + 1), 14, 8, (g) => { g.st(rows, 1, 1, [['W', YEL[0], YEL[1], YEL[2]], [BRN[1]]]); g.outline(); }));
  for (let i = 0; i < 4; i++) barnaby('ed_barnaby' + (i + 1), 'up', i);
  barnaby('ed_barnaby_wind1', 'heave', 0); barnaby('ed_barnaby_wind2', 'heave', 1);
  barnaby('ed_barnaby_catch', 'catch', 0); barnaby('ed_barnaby_press', 'press', 0); barnaby('ed_barnaby_proud', 'proud', 0);
  barnaby('ed_barnaby_slam', 'slam', 0);
  barnaby('ed_barnaby_pant1', 'pant', 0); barnaby('ed_barnaby_pant2', 'pant', 1);
  barnaby('ed_barnaby_hurt', 'x', 0);
  flatOf('ed_barnaby_flat', gridOf('ed_barnaby_hurt'), 40, 12);

  // ---------- Taffy Twist: a stretchy pulled-candy BRIDGE with two grabby hands ----------
  // strand: a seamless 32-px twist texture the enemy samples one column at a time along its sag curve
  mk('ed_taffy_strand', 32, 6, (g) => {
    for (let x = 0; x < 32; x++) {
      g.set(x, 0, 'o').set(x, 5, 'o');
      for (let k = 1; k < 5; k++) { const pink = (x + k * 2) % 8 < 3; g.set(x, k, pink ? PNK[k === 1 ? 0 : k < 4 ? 1 : 2] : CRM[k === 1 ? 0 : k < 4 ? 1 : 2]); }
      if ((x + 2) % 8 === 0) g.set(x, 2, 'W'); // glossy pull marks
    }
  }, 0, 0);
  // the knot of candy in the middle of the strand, with its face (bottom-centre anchor, sits on the strand)
  function taffyFace(name, face) {
    mk(name, 20, 9, (g) => {
      g.part((p) => {
        p.ell(10, 4.5, 8.6, 4, PNK);
        for (let x = 3; x < 18; x++) for (let y = 1; y < 9; y++) if ((x + y) % 7 === 0 && p.get(x, y) !== '.') p.set(x, y, y < 4 ? CRM[0] : CRM[1]);
        p.set(4, 2, 'W').set(5, 2, 'W');
        if (face === 'oof') { p.st(['e..', '.ee', 'e..'], 7, 2).st(['..e', 'ee.', '..e'], 11, 2); p.st(['.ee.', 'e22e', '.ee.'], 9, 5, [RED]); }
        else if (face === 'mad') { p.st(['e..', 'We.', 'WWe'], 7, 2).st(['..e', '.eW', 'eWW'], 12, 2); p.st(['eeeee', 'eWeWe'], 8, 6); }
        else if (face === 'dizzy') { p.st(EYEX, 6, 2).st(EYEX, 12, 2); p.st(['.e.e', 'e.e.'], 9, 6); }
        else if (face === 'blink') { p.line(7, 4, 9, 4, 'e').line(12, 4, 14, 4, 'e'); p.st(['e..e', '.ee.'], 9, 6); }
        else { p.st(['WW', 'We', 'We'], 7, 2).st(['WW', 'We', 'We'], 12, 2); p.st(['e..e', '.ee.'], 9, 6); p.set(6, 5, X.blush).set(15, 5, X.blush); }
      });
    }, 10, 9);
  }
  taffyFace('ed_taffy_face1', ''); taffyFace('ed_taffy_face2', 'blink'); taffyFace('ed_taffy_oof', 'oof'); taffyFace('ed_taffy_mad', 'mad'); taffyFace('ed_taffy_dizzy', 'dizzy');
  // hands (drawn for the RIGHT anchor; flipped for the left). Anchor = the ledge lip; the wrist joins the strand
  // just left of it and the palm rests on the ledge top. pose: grip | wind1 | wind2 | grab | stun
  function taffyHand(name, pose) {
    const H = pose === 'grab' ? 32 : pose === 'stun' ? 12 : 18, base = H - 4; // rows >= base hang below the lip
    mk(name, 20, H, (g) => {
      const cuff = (p, x, y) => p.st(['1...1', '12.12', '12312', '12.12', '2...2'], x, y, [YEL]); // the candy-wrapper twist at the wrist
      if (pose === 'grip') {
        g.part((p) => { p.rect(3, base - 1, 6, 5, PNK[1]); p.rect(3, base + 2, 6, 1, PNK[2]); });
        g.part((p) => {
          p.ell(11, base - 4, 4.6, 3.8, PNK); // palm
          for (let i = 0; i < 3; i++) p.rect(14, base - 6 + i * 2, 4 - (i === 0 ? 1 : 0), 2, i === 2 ? PNK[2] : PNK[1]).set(17 - (i === 0 ? 1 : 0), base - 6 + i * 2, PNK[2]); // fingers, flat on the ledge
          p.line(14, base - 5, 16, base - 5, PNK[3]).line(14, base - 3, 17, base - 3, PNK[3]); // finger creases
          p.ell(8, base - 7, 1.6, 1.6, PNK[0]); p.line(9, base - 6, 12, base - 7, CRM[0]).set(10, base - 5, 'W'); // thumb + candy gloss
        });
        g.part((p) => cuff(p, 2, base - 1));
      } else if (pose === 'wind1' || pose === 'wind2') { // rearing: palm up and open, fingers spread like a claw
        const up = pose === 'wind2' ? 2 : 0;
        g.part((p) => { p.line(5, base + 1, 8, base - 4 - up, PNK[1]); p.line(6, base + 1, 9, base - 4 - up, PNK[2]); p.line(4, base + 1, 7, base - 4 - up, PNK[1]); });
        g.part((p) => {
          p.ell(11, base - 7 - up, 4.6, 3.8, PNK);
          for (const [fx, fy] of [[8, -12], [12, -13], [16, -11]]) { p.line(11, base - 8 - up, fx, base + fy - up - (pose === 'wind2' ? 1 : 0), PNK[1]); p.set(fx, base + fy - up - (pose === 'wind2' ? 1 : 0), RED[1]); }
          p.line(10, base - 6 - up, 13, base - 8 - up, CRM[0]);
        });
        g.part((p) => cuff(p, 2, base - 1));
      } else if (pose === 'grab') { // the snatch: the wrist stretches straight up and the fist clamps shut
        g.part((p) => { for (let y = base + 2; y > 6; y--) { const f = (base + 2 - y) / (base - 4), w = Math.round(4 - f * 1.5), x = Math.round(5 + f * 5); p.rect(x, y, w, 1, (y + x) % 6 < 2 ? CRM[1] : PNK[1]); p.set(x, y, (y + x) % 6 < 2 ? CRM[0] : PNK[0]); } });
        g.part((p) => { p.ell(12, 5, 5, 4.2, PNK); p.st(['e.e.e', '.....'], 10, 6); p.line(10, 3, 13, 2, CRM[0]); });
        g.part((p) => cuff(p, 2, base - 1));
        g.st(['W', '.', 'W', '.', '.', 'W'], 18, 6).st(['W', '.', '.', 'W'], 2, 8); // speed lines
      } else { // stunned: flopped limp over the lip
        g.part((p) => { p.ell(11, base - 1.5, 6.5, 2.4, PNK); p.ell(17, base + 0.5, 1.6, 1.3, PNK[1]); p.line(8, base - 2, 12, base - 3, CRM[0]); });
        g.part((p) => cuff(p, 2, base - 1));
        g.set(9, 1, X.glow).set(13, 0, X.glow).set(16, 2, X.glow).set(12, 3, 'W');
      }
    }, 7, H - 4);
  }
  taffyHand('ed_taffy_hand', 'grip'); taffyHand('ed_taffy_hand_wind1', 'wind1'); taffyHand('ed_taffy_hand_wind2', 'wind2'); taffyHand('ed_taffy_hand_grab', 'grab'); taffyHand('ed_taffy_hand_stun', 'stun');

  // ---------- Bonbon Bear + party balloon ----------
  for (const [i, rx, ry] of [[1, 6.5, 7.5], [2, 7, 7]]) mk('ed_balloon' + i, 18, 22, (g) => {
    g.part((p) => { p.ell(9, 9, rx, ry, RED); p.st(['.W', 'WW', 'W.'], 5, 4); p.set(11, 14, RED[3]); p.st(['.2.', '233'], 8, 17, [RED]); });
    g.line(9, 19, 9 + (i === 1 ? 0 : 1), 21, CRM[1]);
  });
  mk('ed_balloon_pop', 18, 22, (g) => { g.st(['...1.....1...', '1...1...1...1', '.1.........1.', '...W.....W...', '....W...W....', '11.........11', '....W...W....', '...W.....W...', '.1.........1.', '1...1...1...1', '...1.....1...'], 2, 3, [RED]); });
  swap('bal_blu', RED, BLU); swap('bal_yel', RED, YEL); swap('bal_grn', RED, GRN); swap('bal_pur', RED, PUR);
  // pose: 'hang' | 'fall' | 'walk' | 'x'
  function bonbear(name, pose, ph) {
    mk(name, 18, 25, (g) => {
      g.oy = 3;
      const cx = 9, bob = pose === 'walk' && ph % 2 ? -1 : 0, hy = 9 + bob, by = 15 + bob;
      // feet
      const f = pose === 'walk' ? [[-1, 1], [0, 0], [1, -1], [0, 0]][ph] : pose === 'hang' ? (ph ? [-1, 1] : [1, -1]) : [-2, 2];
      for (const k of [0, 1]) g.part((p) => p.ell(cx - 2.5 + k * 5 + f[k] * (pose === 'hang' ? 0.5 : 1), (pose === 'hang' || pose === 'fall' ? 19 : 20.5) - (pose === 'walk' && f[k] > 0 ? 1 : 0), 2.2, 1.6, BRN[k ? 3 : 2]));
      // arms
      const arm = (k, tx, tyy) => g.part((p) => { const sx = cx - 4 + k * 8; p.line(sx, by - 2, tx, tyy, BRN[k ? 2 : 1]); p.line(sx, by - 1, tx, tyy + 1, BRN[k ? 3 : 2]); });
      if (pose === 'hang') { arm(0, cx - 5, by + 1 + ph); arm(1, cx + 1, 1); }
      else if (pose === 'fall') { arm(0, cx - 7, by - 6 + ph); arm(1, cx + 7, by - 6 + (1 - ph)); }
      else { const s = pose === 'walk' ? [1, 0, -1, 0][ph] : 0; arm(0, cx - 6, by + 1 + s); arm(1, cx + 6, by + 1 - s); }
      // body with a bow tie
      g.part((p) => { p.ell(cx, by, 4.6, 4.2, BRN); p.ell(cx + 0.5, by + 1, 2.6, 2.4, SKN[1]); p.st(['1.1', '121', '1.1'], cx - 1.5, by - 3, [RED]); });
      // head
      g.part((p) => {
        p.ell(cx - 4, hy - 4, 2.2, 2.2, BRN).ell(cx + 4, hy - 4, 2.2, 2.2, BRN, { k: 0.3 }); p.set(cx - 4.5, hy - 4, PNK[1]).set(cx + 3.5, hy - 4, PNK[2]);
        p.ell(cx, hy, 5.6, 4.8, BRN); p.ell(cx + 0.5, hy + 2, 2.6, 2, SKN[0]);
        if (pose === 'x') p.st(EYEX, cx - 4, hy - 2).st(EYEX, cx + 2, hy - 2);
        else if (pose === 'fall') { p.st(['WW', 'We', 'WW'], cx - 4, hy - 3).st(['WW', 'We', 'WW'], cx + 2, hy - 3); p.rect(cx, hy + 2, 2, 2, 'e'); }
        else { p.rect(cx - 3, hy - 2, 2, 2, 'e').rect(cx + 2, hy - 2, 2, 2, 'e').set(cx - 3, hy - 2, 'W').set(cx + 2, hy - 2, 'W'); p.set(cx - 5, hy + 1, X.blush).set(cx + 5, hy + 1, X.blush); }
        if (pose !== 'fall') p.rect(cx, hy + 1, 2, 1, 'e');
        // party hat
        p.st(['..1..', '..12.', '.5123', '.1263', '15127'], cx - 2, hy - 10, [BLU, YEL]); p.set(cx, hy - 11, YEL[1]);
      });
    });
  }
  bonbear('ed_bonbear_hang1', 'hang', 0); bonbear('ed_bonbear_hang2', 'hang', 1);
  bonbear('ed_bonbear_fall1', 'fall', 0); bonbear('ed_bonbear_fall2', 'fall', 1);
  for (let i = 0; i < 4; i++) bonbear('ed_bonbear' + (i + 1), 'walk', i);
  bonbear('ed_bonbear_hurt', 'x', 0);
  flatOf('ed_bonbear_flat', gridOf('ed_bonbear_hurt'), 18, 8);


  // =====================================================================================
  //                                 WORLD 6 - STARFALL REACH
  // =====================================================================================

  // ---------- Lunabun: moon rabbit in a bubble helmet (mirrors Jamie's jumps) ----------
  // sq: body squash (-1 crouch .. +1 stretch), ear: -1 swept back, 0 up, 1 flopped forward, feet: 'stand' | 'tuck' | 'reach'
  function lunabun(name, sq, ear, feet, face) {
    mk(name, 28, 32, (g) => {
      const cx = 13, base = 30, bh = 6 + sq, by = base - 2 - bh, hy = by - 5 - sq;
      // ears
      for (const k of [0, 1]) g.part((p) => {
        const x = cx - 3 + k * 5, a = ear < 0 ? -2.2 : ear > 0 ? (k ? 1.6 : 0.6) : (k ? 0.5 : -0.5), len = 9;
        for (let i = 0; i < len; i++) { const xx = x + a * i * i / 22 * (ear < 0 ? 1.7 : 1.5), yy = hy - 4 - i * (ear < 0 ? 0.7 : 1); p.rect(Math.round(xx), Math.round(yy), 3, 1, CRM[k ? 1 : 0]); p.set(Math.round(xx) + 1, Math.round(yy), i > 1 && i < len - 1 ? PNK[1] : CRM[1]); }
      });
      // tail
      g.part((p) => p.ell(cx - 7, by + 3, 2.4, 2.4, CRM));
      // back foot / front foot
      const fy = feet === 'tuck' ? base - 3 : base, fx = feet === 'reach' ? 3 : 0;
      g.part((p) => p.ell(cx - 3 + (feet === 'tuck' ? -2 : 0), fy - 1, 3.4, 1.8, CRM[2]));
      // body (space suit)
      g.part((p) => { p.ell(cx, by + bh / 2 + 1, 6.4 - sq * 0.6, bh / 2 + 2.2, BLU); p.rect(cx - 1, by + 2, 4, 3, STL[1]); p.set(cx, by + 3, RED[1]).set(cx + 1, by + 3, X.lime).set(cx + 2, by + 3, YEL[1]); p.rect(cx - 5, by + bh, 11, 1, BLU[3]); });
      g.part((p) => p.ell(cx + 3 + fx, fy - 1, 3.6, 1.8, CRM[1]).set(cx + 2 + fx, fy - 2, CRM[0]));
      // arm
      g.part((p) => p.ell(cx + 4, by + 3 + (feet === 'tuck' ? -2 : 0), 1.8, 2.4, BLU, { k: -0.2 }));
      // head
      g.part((p) => {
        p.ell(cx + 1, hy, 6.4, 5.6, CRM);
        if (face === 'x') p.st(EYEX, cx - 2, hy - 2).st(EYEX, cx + 3, hy - 2);
        else if (face === 'shut') { p.st(EYEHAPPY, cx - 2, hy - 1).st(EYEHAPPY, cx + 3, hy - 1); }
        else { p.st(['ee', 'eW', 'ee'], cx - 1, hy - 2).st(['ee', 'eW', 'ee'], cx + 4, hy - 2); }
        p.set(cx + 2, hy + 1, PNK[2]).set(cx + 3, hy + 1, PNK[2]);
        if (face === 'o') p.rect(cx + 2, hy + 2, 2, 2, 'e'); else { p.rect(cx + 2, hy + 2, 2, 1, 'e'); p.rect(cx + 2, hy + 3, 2, 1, 'W'); }
        p.ell(cx - 2.5, hy + 2, 1.4, 1, X.blush).ell(cx + 6, hy + 2, 1, 1, X.blush);
      });
      // bubble helmet: a solid dark rim (no dotted halo), a glass glint arc inside it, and the collar ring
      g.rect(cx - 4, hy + 6, 10, 1, STL[1]).rect(cx - 4, hy + 6, 3, 1, STL[0]);
      for (let i = 0; i < 96; i++) {
        const a = i / 96 * Math.PI * 2, x = Math.round(cx + 0.5 + Math.cos(a) * 8.2), y = Math.round(hy - 0.5 + Math.sin(a) * 7.4), k = g.get(x, y);
        if (k === '.' || k === 'o') g.set(x, y, 'o'); // the ears stand in front of the rim
        const c = Math.cos(a) * 0.6 + Math.sin(a) * 0.8, gx = Math.round(cx + 0.5 + Math.cos(a) * 7.1), gy = Math.round(hy - 0.5 + Math.sin(a) * 6.3);
        if (c < -0.7 && g.get(gx, gy) === '.') g.set(gx, gy, 'W'); else if (c > -0.7 && c < -0.45 && i % 3 === 0 && g.get(gx, gy) === '.') g.set(gx, gy, X.cyan);
      }
    });
  }
  lunabun('ed_lunabun1', 0, 0, 'stand', ''); lunabun('ed_lunabun2', 0, 1, 'stand', ''); lunabun('ed_lunabun3', -1, 1, 'stand', 'shut'); lunabun('ed_lunabun4', 0, 0, 'stand', '');
  lunabun('ed_lunabun_crouch', -2, 1, 'stand', ''); lunabun('ed_lunabun_up', 2, -1, 'tuck', 'o'); lunabun('ed_lunabun_down', 1, 0, 'reach', 'o');
  lunabun('ed_lunabun_hurt', -1, 1, 'stand', 'x');
  flatOf('ed_lunabun_flat', gridOf('ed_lunabun_hurt'), 24, 9);

  // ---------- Snatcher saucer ----------
  // the hover cycle has weight: the saucer bobs and rocks, the antenna lags behind the rock, the rim
  // lights chase and the pilot glances about. Drawn level, then rocked column by column.
  function ufo(name, ph, mode) {
    const walk = mode === '', bob = walk ? [0, -1, 0, 1][ph] : 0, rock = walk ? [0, 0.07, 0, -0.07][ph] : 0, sway = walk ? [0, -1, 0, 1][ph] : 0, look = walk ? [0, 1, 0, -1][ph] : 0;
    mk(name, 36, 26, (g0) => {
      const g = new G(36, 24), cx = 18;
      // antenna (sways against the rock)
      g.part((p) => { p.line(cx, 3, cx + sway, 1, STL[1]); p.ell(cx + sway + 0.5, 1.2, 1.5, 1.5, mode === 'charge' ? X.glow : walk && ph % 2 ? RED : [RED[0], RED[1], RED[1], RED[2]]); });
      // underside emitter
      g.part((p) => { p.ell(cx, 18.5, 8, 3, STL[3]); p.ell(cx, 19.5, 4.5, 1.8, mode === 'charge' ? (ph % 2 ? 'W' : X.cyan) : ph % 2 ? TEA[1] : TEA[2]); });
      // glass dome with the pilot
      g.part((p) => {
        p.ell(cx, 10, 8, 7.5, BLU, { y1: 11 });
        p.ell(cx + 1 + look * 0.5, 10, 4, 3.6, TEA, { y1: 11 });
        if (mode === 'x') p.st(EYEX, cx - 1, 8); else if (mode === 'charge') { p.st(['e.e', 'e.e'], cx, 8); p.rect(cx, 11, 3, 1, 'e'); }
        else { p.rect(cx + look, 8, 1, 2, 'e').rect(cx + 2 + look, 8, 1, 2, 'e'); if (ph === 3) p.rect(cx - 1, 7, 5, 1, TEA[2]); }
        p.set(cx + 1 + look, 5, TEA[1]).set(cx + 1 + look + (walk ? -sway : 0), 4, X.lime);
        p.st(['.WW', 'W..', 'W..'], cx - 6, 5);
      });
      // hull
      g.part((p) => {
        p.ell(cx, 15, 17, 4.6, STL); p.rect(cx - 12, 12, 24, 1, STL[0]); p.rect(cx - 14, 17, 28, 1, STL[3]);
        for (let i = 0; i < 5; i++) { const on = mode === 'charge' ? true : (i + ph) % 4 === 0, half = !on && (i + ph + 1) % 4 === 0; const x = cx - 13 + i * 6; p.rect(x, 14, 3, 2, on ? X.glow : half ? RED[1] : RED[2]); p.set(x, 14, on ? 'W' : half ? RED[0] : RED[1]); }
      });
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const ch = g.c[y][x]; if (ch !== '.') g0.set(x, y + 1 + bob + Math.round((x - cx) * rock), ch); }
    }, 18, 25);
  }
  for (let i = 0; i < 4; i++) ufo('ed_ufo' + (i + 1), i, '');
  ufo('ed_ufo_charge1', 0, 'charge'); ufo('ed_ufo_charge2', 1, 'charge'); ufo('ed_ufo_hurt', 0, 'x');

  // ---------- Peeper: one-eyed floater that creeps up while Jamie LOOKS at it, and freezes when he turns away ----------
  // teal body with lime accents and a pale rim so it never melts into the violet nebula sky.
  // mode: '' creeping (eye wide, drawn to his gaze) | 'shy' frozen, eye squeezed shut | 'peek' eye cracking open | 'x'
  function peeper(name, ph, mode) {
    mk(name, 24, 26, (g) => {
      const cx = 12, cy = 11;
      // tentacles
      for (let k = 0; k < 4; k++) g.part((p) => { const x = cx - 6 + k * 4; for (let i = 0; i < 7; i++) { const w = mode === 'shy' || mode === 'peek' ? Math.sin(i * 0.9) * (k < 2 ? 1.5 : -1.5) : Math.sin(i * 0.9 + ph * Math.PI / 2 + k) * 1.6; p.rect(Math.round(x + w), 16 + i, i < 5 ? 2 : 1, 1, i < 2 ? TEA[2] : i < 5 ? TEA[1] : X.lime); } });
      // horns
      g.part((p) => { p.st(['1.', '12', '.2'], cx - 6, 1, [GRN]); p.st(['.1', '12', '2.'], cx + 4, 1, [GRN]); });
      g.part((p) => {
        p.dome(cx, 3, 8.5, 15, TEA, { round: 0.55, neck: 0.95 });
        p.rim(TEA[0]);
        p.set(cx - 5, 6, 'W').set(cx - 4, 5, 'W');
        for (const [x, y] of [[-6, 13], [5, 6], [6, 12], [-3, 16], [-5, 9]]) p.set(cx + x, cy + y - 10, X.lime); // lime freckles
        if (mode === 'shy') {
          p.ell(cx + 1, cy, 4.6, 4.2, TEA[2]); p.st(['e.......e', '.e.....e.', '..eeeee..'], cx - 3.5, cy, []);
          p.ell(cx - 5, cy + 4, 1.8, 1.3, X.blush).ell(cx + 6, cy + 4, 1.6, 1.3, X.blush);
          if (ph) { p.rect(cx - 1, cy - 2, 4, 2, 'W'); p.rect(cx + 1, cy - 2, 2, 2, 'e'); }
        } else if (mode === 'peek') { // half open, glaring sideways at Jamie
          p.ell(cx + 1, cy, 4.6, 4.2, TEA[2]); p.ell(cx + 1, cy + 1, 4.4, 2.2, CRM); p.ell(cx + 3, cy + 1, 1.8, 1.6, PNK); p.set(cx + 3, cy + 1, 'e').set(cx + 4, cy + 1, 'e');
          p.line(cx - 4, cy - 1, cx + 6, cy - 1, 'e'); p.st(['eeeee'], cx - 1, cy + 6);
        } else if (mode === 'x') { p.ell(cx + 1, cy, 4.6, 4.2, CRM); p.st(['e...e', '.e.e.', '..e..', '.e.e.', 'e...e'], cx - 1.5, cy - 2); }
        else {
          p.ell(cx + 1, cy, 4.8, 4.6, CRM); p.ell(cx + 2, cy + 0.5, 3, 3, PNK); p.ell(cx + 2.5, cy + 0.5, 1.6, 1.8, 'e'); p.set(cx + 1, cy - 1, 'W');
          p.line(cx - 3, cy - 5, cx + 5, cy - 4, 'e'); // menacing brow
          p.st(['e.e.e.e', '.eWeWe.'], cx - 2.5, cy + 6); // fangy grin
        }
      });
    });
  }
  for (let i = 0; i < 4; i++) peeper('ed_peeper' + (i + 1), i, '');
  peeper('ed_peeper_shy1', 0, 'shy'); peeper('ed_peeper_shy2', 1, 'shy'); peeper('ed_peeper_peek', 0, 'peek'); peeper('ed_peeper_hurt', 0, 'x');

  // ---------- Grumblerock: living meteor ----------
  // a cool space-stone with magma seams (not brown: it should read as a rock from the sky, not a critter)
  const MSTONE = ramp('#b8b4d0', '#7c7898', '#4e4a6a', '#2c2840');
  function meteor(name, ph, mode) {
    mk(name, 24, 24, (g) => {
      const cx = 12, bob = mode === 'walk' && ph % 2 ? -1 : 0, cy = 11 + bob + (mode === 'walk' ? 0 : 1);
      // ember flecks trailing off the top (it is still hot from the fall)
      if (mode !== 'x') g.part((p) => { const e = [[cx - 6, 1], [cx + 3, 0], [cx + 7, 2], [cx - 2, 0]][ph]; p.set(e[0], e[1] + 1, ORG[1]).set(cx + 6 - ph * 3, 3, ORG[0]); });
      // two chunky rock legs (angular, not round feet)
      if (mode === 'walk' || mode === 'x') { const f = [[1, 0], [0, 0], [0, 1], [0, 0]][ph]; for (const k of [0, 1]) g.part((p) => p.rect(cx - 6 + k * 8, 19 - f[k], 4, 3, MSTONE[k ? 3 : 2]).rect(cx - 6 + k * 8, 19 - f[k], 4, 1, MSTONE[1])); }
      g.part((p) => {
        p.blob(cx, cy, (a) => 8.6 + Math.sin(a * 4 + 1) * 1.1 + Math.sin(a * 7) * 0.5, MSTONE);
        // craters
        p.ell(cx - 4, cy - 4, 2, 1.6, MSTONE[2]).set(cx - 5, cy - 5, MSTONE[3]).set(cx - 4, cy - 5, MSTONE[3]);
        p.ell(cx + 5, cy + 4, 1.6, 1.4, MSTONE[3]); p.set(cx - 6, cy + 3, MSTONE[2]).set(cx + 2, cy - 6, MSTONE[0]);
        // glowing magma seams across the body
        p.line(cx - 8, cy + 1, cx - 5, cy + 3, ORG[1]); p.line(cx - 5, cy + 3, cx - 3, cy + 6, ORG[2]);
        p.line(cx + 4, cy - 7, cx + 7, cy - 3, ORG[1]); p.set(cx + 5, cy - 6, ORG[0]);
        p.line(cx + 6, cy + 1, cx + 8, cy + 2, ORG[2]);
        if (mode === 'x') { p.st(EYEX, cx - 3, cy - 2).st(EYEX, cx + 2, cy - 2); p.rect(cx - 1, cy + 3, 4, 1, 'e'); }
        else if (mode === 'dizzy') { p.st(['eee', 'e.e', 'eee'], cx - 3, cy - 2).st(['eee', 'e.e', 'eee'], cx + 2, cy - 2); p.st(['e.e.e', '.e.e.'], cx - 1, cy + 3); }
        else {
          // glowing magma eyes in deep sockets, a jagged lava grin (no fangs)
          p.rect(cx - 4, cy - 2, 3, 3, 'e').rect(cx + 2, cy - 2, 3, 3, 'e');
          p.set(cx - 3, cy - 1, ORG[0]).set(cx - 3, cy, ORG[1]).set(cx + 3, cy - 1, ORG[0]).set(cx + 3, cy, ORG[1]);
          p.line(cx - 4, cy - 4, cx - 1, cy - 3, MSTONE[3]); p.line(cx + 4, cy - 4, cx + 1, cy - 3, MSTONE[3]);
          p.st(['e.e.e.', 'eeeeee'], cx - 2, cy + 3); p.set(cx - 1, cy + 3, ORG[1]).set(cx + 1, cy + 3, ORG[1]);
        }
      });
    });
  }
  for (let i = 0; i < 4; i++) meteor('ed_meteor' + (i + 1), i, 'walk');
  meteor('ed_meteor_fall', 0, 'fall'); meteor('ed_meteor_dizzy', 1, 'dizzy'); meteor('ed_meteor_hurt', 0, 'x');
  flatOf('ed_meteor_flat', gridOf('ed_meteor_hurt'), 24, 9);
  { const m = {}; const hot = ['#fff6a0', '#ffb040', '#ff5a1e', '#b8241e']; for (let i = 0; i < 4; i++) m[BRN[i]] = hot[i]; m[ORG[1]] = '#ffffff'; A.variant('met_hot', m); }
  // lingering flame patch
  [['...1....', '..11....', '..121.1.', '.1221.1.', '.12321..', '1233321.', '1234321.', '.12221..'], ['....1...', '.1..11..', '.1.121..', '..1221..', '.123221.', '.1233321', '.1234321', '..12221.'], ['..1.....', '..1...1.', '.121.11.', '.1221.1.', '1232211.', '1233321.', '.123421.', '..1221..']]
    .forEach((rows, i) => mk('ed_flame' + (i + 1), 10, 10, (g) => { g.st(rows, 1, 1, [[ORG[2], ORG[1], YEL[1], 'W']]); g.outline(ORG[3]); }));
  mk('ed_warn', 9, 11, (g) => { g.st(['...1...', '..121..', '..1e1..', '.12e21.', '.12e21.', '1222221', '122e221', '1111111'], 1, 1, [[YEL[1], YEL[0], YEL[2], YEL[3]]]); g.outline(); });

  // ---------- Bolt-O: laser sentry robot ----------
  function bolto(name, ph, mode) {
    mk(name, 28, 28, (g) => {
      const cx = 12 + (mode === 'fire' ? -1 : 0), bob = (mode === 'walk' && ph % 2 ? -1 : 0) + (mode === 'charge' ? 1 : 0), by = 6 + bob;
      // legs
      const f = mode === 'walk' ? [[1, 0], [0, 0], [0, 1], [0, 0]][ph] : [0, 0];
      for (const k of [0, 1]) g.part((p) => { const x = cx - 5 + k * 7; p.rect(x + 1, by + 14, 2, 26 - by - 14 - f[k], STL[k ? 2 : 1]); p.slab(x - 1 + k, 24 - f[k], 5, 3, k ? [STL[1], STL[2], STL[3]] : STL); });
      // antenna
      g.part((p) => { p.line(cx - 3, by, cx - 4, by - 4, STL[1]); p.ell(cx - 3.5, by - 4.5, 1.5, 1.5, mode === 'charge' ? X.glow : RED); if (mode === 'charge' && ph) p.st(['W.W', '...', 'W.W'], cx - 5, by - 6); });
      // cannon arm
      g.part((p) => { p.slab(cx + 6, by + 8, 8, 4, STL); p.rect(cx + 13, by + 7, 2, 6, STL[2]); p.rect(cx + 13, by + 7, 1, 6, STL[1]); if (mode === 'charge') p.rect(cx + 14, by + 9, 1, 2, ph ? 'W' : X.hot); if (mode === 'fire') p.st(['.W', 'WW', 'WW', '.W'], cx + 14, by + 8); });
      // body
      g.part((p) => {
        p.ell(cx, by + 7, 8.5, 7.5, YEL, { y1: by + 7 }); p.slab(cx - 8, by + 8, 17, 7, [YEL[1], YEL[1], YEL[2], YEL[3]]);
        p.rect(cx - 8, by + 8, 1, 6, YEL[0]);
        for (let i = 0; i < 6; i++) { p.set(cx - 7 + i * 3, by + 13, 'e').set(cx - 6 + i * 3, by + 13, 'e').set(cx - 6 + i * 3, by + 12, 'e').set(cx - 5 + i * 3, by + 12, 'e'); }
        p.rect(cx - 8, by + 14, 17, 1, YEL[3]);
        p.set(cx - 5, by + 2, 'W').set(cx - 4, by + 1, 'W').set(cx - 6, by + 3, YEL[0]);
        // visor
        p.rect(cx - 3, by + 4, 11, 5, 'e'); p.rect(cx - 2, by + 5, 9, 3, NVY[2]);
        if (mode === 'x') p.st(EYEX, cx + 2, by + 5, []).set(cx + 2, by + 5, RED[1]).set(cx + 4, by + 7, RED[1]).set(cx + 4, by + 5, RED[1]).set(cx + 2, by + 7, RED[1]).set(cx + 3, by + 6, RED[1]);
        else if (mode === 'charge') { p.rect(cx + 2, by + 5, 4, 3, ph ? 'W' : X.hot); p.rect(cx - 2, by + 6, 3, 1, X.hot); }
        else if (mode === 'fire') p.rect(cx - 1, by + 5, 7, 3, 'W');
        else { p.rect(cx + 3, by + 5, 3, 3, RED[1]); p.set(cx + 3, by + 5, 'W'); if (ph === 3) p.rect(cx + 3, by + 5, 3, 1, NVY[2]); }
        p.rect(cx - 7, by + 9, 3, 1, STL[2]).rect(cx - 7, by + 10, 3, 1, STL[2]); // vent
      });
    });
  }
  for (let i = 0; i < 4; i++) bolto('ed_bolto' + (i + 1), i, 'walk');
  bolto('ed_bolto_charge1', 0, 'charge'); bolto('ed_bolto_charge2', 1, 'charge'); bolto('ed_bolto_fire', 0, 'fire'); bolto('ed_bolto_hurt', 0, 'x');
  flatOf('ed_bolto_flat', gridOf('ed_bolto_hurt'), 28, 10);

  // ---------- Blinx: teleporting star-mage ----------
  // periwinkle robe with gold trim and a pale rim, and bright eyes in the dark hood, so it reads on violet skies.
  // mode: '' hover | 'cast' (the swap tell) | 'giggle' (after a swap) | 'x'
  function blinx(name, ph, mode) {
    mk(name, 26, 32, (g) => {
      g.oy = 2;
      const cx = 11, top = 9 + (mode === 'giggle' ? ph % 2 : 0);
      // wand arm
      const wy = mode === 'cast' ? 2 : mode === 'giggle' ? 12 : 10 + (ph % 2);
      g.part((p) => { const wx = cx + 9; p.line(wx, wy + 3, wx, wy + 12, BRN[1]); p.st(mode === 'cast' ? ['..W..', '.W1W.', 'W111W', '.W1W.', '..W..'] : ['..1..', '.121.', '11211', '.121.', '..1..'], wx - 2, wy - 2, [YEL]); p.ell(wx - 0.5, wy + 9, 1.6, 1.6, PERI); });
      // cloak with a wavy, gold-trimmed hem
      g.part((p) => {
        p.dome(cx, top, 8, 19, PERI, { round: 0.9, pow: 1.1, neck: 1, hem: (x) => 1 + Math.round(Math.sin(x * 1.1 + ph * Math.PI / 2) * 1.2 + 1) });
        p.rim(PERI[0]);
        for (let x = 0; x < p.w; x++) { let y = p.h - 1; while (y >= 0 && p.at(x, y) === '.') y--; if (y > 0) { p.c[y][x] = YEL[1]; if (x % 3 === 0) p.c[y][x] = YEL[0]; } }
        for (const [x, y, c] of [[-4, 9, YEL[1]], [2, 13, 'W'], [-1, 15, YEL[0]], [4, 8, YEL[1]], [-5, 14, 'W']]) p.set(cx + x, top + y, c);
        p.line(cx - 6, top + 5, cx + 6, top + 5, YEL[2]); p.set(cx, top + 5, YEL[0]).set(cx, top + 6, YEL[1]);
      });
      // hood, its opening ringed in gold
      g.part((p) => {
        p.ell(cx, top, 7, 6.6, PERI);
        p.rim(PERI[0]);
        p.st(['11...', '.122.', '..233', '...34'], cx - 11 + (ph % 2), top - 8 + (ph > 1 ? 1 : 0), [PERI]); p.st(['.1.', '121', '.1.'], cx - 12 + (ph % 2), top - 10 + (ph > 1 ? 1 : 0), [YEL]);
        p.ell(cx + 1.5, top + 1, 5.8, 5, YEL[1]); p.ell(cx + 1.5, top + 1, 5, 4.2, X.dk);
        if (mode === 'x') p.st(EYEX, cx - 2, top - 1, []).st(EYEX, cx + 3, top - 1, []);
        else if (mode === 'cast') { p.rect(cx - 1, top - 1, 2, 3, 'W').rect(cx + 3, top - 1, 2, 3, 'W'); }
        else if (mode === 'giggle') { p.st(['.W.', 'W.W'], cx - 2, top, []).st(['.W.', 'W.W'], cx + 3, top, []); p.rect(cx + 1, top + 3, 2, 1 + (ph % 2), X.cyan); }
        else { p.rect(cx - 1, top, 2, 2, 'W').rect(cx + 3, top, 2, 2, 'W'); p.set(cx, top + 1, X.cyan).set(cx + 4, top + 1, X.cyan); if (ph === 3) { p.rect(cx - 1, top, 2, 1, X.dk).rect(cx + 3, top, 2, 1, X.dk); } }
      });
    });
  }
  for (let i = 0; i < 4; i++) blinx('ed_blinx' + (i + 1), i, '');
  blinx('ed_blinx_cast', 0, 'cast'); blinx('ed_blinx_giggle1', 0, 'giggle'); blinx('ed_blinx_giggle2', 1, 'giggle'); blinx('ed_blinx_hurt', 0, 'x');

  // ---------- Twinkles: tethered twin stars ----------
  function twinkle(name, rot, mode) {
    mk(name, 18, 18, (g) => {
      const cx = 9, cy = 9;
      g.blob(cx, cy, (a) => 5.4 + 2.6 * Math.cos(5 * (a + Math.PI / 2 + rot * Math.PI / 10)), YEL);
      g.ell(cx, cy, 5, 5, YEL, { k: -0.1 });
      g.set(cx - 3, cy - 3, 'W').set(cx - 2, cy - 4, 'W');
      if (mode === 'mad') { g.line(cx - 4, cy - 3, cx - 2, cy - 2, 'e').line(cx + 3, cy - 3, cx + 1, cy - 2, 'e'); g.rect(cx - 3, cy - 1, 2, 2, 'e').rect(cx + 1, cy - 1, 2, 2, 'e'); g.st(['.eee.', 'e...e'], cx - 2.5, cy + 2); }
      else if (mode === 'x') { g.st(EYEX, cx - 4, cy - 2).st(EYEX, cx + 1, cy - 2); }
      else if (mode === 'pull') { g.st(['e..', '.ee', 'e..'], cx - 4, cy - 2).st(['..e', 'ee.', '..e'], cx + 1, cy - 2); g.st(['eeeee', 'eWWWe', 'eeeee'], cx - 2.5, cy + 2); g.set(cx + 5, cy - 4, X.cyan).set(cx + 5, cy - 3, 'W'); }
      else { g.rect(cx - 3, cy - 2, 2, 3, 'e').rect(cx + 1, cy - 2, 2, 3, 'e').set(cx - 3, cy - 2, 'W').set(cx + 1, cy - 2, 'W'); g.st(['e...e', '.eee.'], cx - 2.5, cy + 2); g.set(cx - 5, cy + 1, X.blush).set(cx + 4, cy + 1, X.blush); }
      g.outline(YEL[3]);
    });
  }
  for (let i = 0; i < 4; i++) twinkle('ed_twinkle' + (i + 1), i, '');
  for (let i = 0; i < 4; i++) twinkle('ed_twinkle_mad' + (i + 1), i, 'mad');
  twinkle('ed_twinkle_hurt', 0, 'x'); twinkle('ed_twinkle_pull', 1, 'pull');
  swap('twin_blu', YEL, BLU); swap('twin_pnk', YEL, PNK);

  J.artD = { G, mk, flatOf, PAL, R: { RED, PNK, GRN, YEL, BLU, PUR, STL, BRN, SKN, TEA, ORG, CRM, NVY }, X, swap, EYE, EYEB, EYEX, EYEHAPPY, EYEMAD };
})();
