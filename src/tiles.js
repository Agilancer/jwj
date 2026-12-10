'use strict';
/* Tiles: types, 10 visual themes, procedural pixel autotiling (prerendered), dynamic tile sprites. */
(() => {
  const TS = J.TILE;
  // ---------------- tile types ----------------
  const T = {
    EMPTY: 0, GROUND: 1, HARD: 2, BRICK: 3, COINBRICK: 4, LUCKY: 5, LUCKYITEM: 6, USED: 7, HIDDEN: 8,
    ONEWAY: 9, SPIKES: 10, LIQUIDTOP: 11, LIQUID: 12, VINE: 13, CRUMBLE: 14, CRACKED: 15, FAKE: 16,
    PILLAR_L: 17, PILLAR_R: 18, BGWALL: 19, ICE: 20, CONV_L: 21, CONV_R: 22, SAND: 23, SPIKES_DOWN: 24, CHAIN: 25,
  };
  const SOLID = new Set([T.GROUND, T.HARD, T.BRICK, T.COINBRICK, T.LUCKY, T.LUCKYITEM, T.USED, T.CRUMBLE, T.CRACKED, T.PILLAR_L, T.PILLAR_R, T.ICE, T.CONV_L, T.CONV_R, T.SPIKES, T.SPIKES_DOWN]);
  const GROUNDLIKE = new Set([T.GROUND, T.CRACKED, T.FAKE, T.SAND]);
  const DYNAMIC = new Set([T.BRICK, T.COINBRICK, T.LUCKY, T.LUCKYITEM, T.USED, T.CRUMBLE, T.CRACKED, T.FAKE, T.CONV_L, T.CONV_R, T.SAND, T.LIQUIDTOP, T.LIQUID, T.HIDDEN]);
  const CHARMAP = {
    '#': T.GROUND, X: T.HARD, b: T.BRICK, c: T.COINBRICK, '?': T.LUCKY, '!': T.LUCKYITEM, h: T.HIDDEN, U: T.USED,
    '-': T.ONEWAY, '^': T.SPIKES, '~': T.LIQUIDTOP, w: T.LIQUID, '|': T.VINE, '=': T.CRUMBLE, x: T.CRACKED, f: T.FAKE,
    '[': T.PILLAR_L, ']': T.PILLAR_R, ',': T.BGWALL, I: T.ICE, '<': T.CONV_L, '>': T.CONV_R, s: T.SAND, v: T.SPIKES_DOWN, ':': T.CHAIN,
  };

  // ---------------- themes ----------------
  // capPal: outline, dark, mid, light, tip ; bodyPal: outline, dark, mid, light, speck, accent
  const THEMES = {
    meadow: {
      cap: 'grass', capPal: ['#173f22', '#2a7a32', '#46b23e', '#86dc52', '#c8f58a'],
      body: 'dirt', bodyPal: ['#2b1420', '#5a2c20', '#7e4a2c', '#a2683a', '#c48a58', '#8e7c8c'],
      brick: ['#3a1424', '#9a3826', '#c75a32', '#f28c52'], hard: ['#2a1631', '#66587c', '#8a7ea4', '#c0b6d6'],
      platform: 'log', pillar: 'stump', decor: 'meadow', bg: 'meadow', liquid: 'water', bgwall: ['#24141e', '#3a2228', '#4a2e30'],
      vine: ['#173f22', '#2a7a32', '#5cc046', '#9be466'], spike: 'metal',
    },
    forest: {
      cap: 'grass', capPal: ['#10301e', '#1f5f30', '#348c3c', '#5cbc48', '#a0e070'],
      body: 'loam', bodyPal: ['#1c0e18', '#3a1e1e', '#553024', '#704230', '#9a6644', '#8a5a2a'],
      brick: ['#2a1420', '#6e3a2a', '#8e5236', '#b87448'], hard: ['#1f1428', '#4e4060', '#6a5c80', '#968ab0'],
      platform: 'log', pillar: 'trunk', decor: 'forest', bg: 'forest', liquid: 'swamp', bgwall: ['#140c14', '#22161c', '#2e1e22'],
      vine: ['#10301e', '#1f5f30', '#48a83c', '#8ad85a'], spike: 'thorn',
    },
    cave: {
      cap: 'moss', capPal: ['#0c1a2a', '#164a52', '#24806e', '#46c4a0', '#9af0d0'],
      body: 'rock', bodyPal: ['#0e0a1c', '#241a40', '#34285a', '#4a3a7a', '#7ae0ff', '#e070ff'],
      brick: ['#120c22', '#3a2a5e', '#4e3a7a', '#6e5aa0'], hard: ['#120c22', '#3a3060', '#544a82', '#7a6eaa'],
      platform: 'scaffold', pillar: 'crystal', decor: 'cave', bg: 'cave', liquid: 'water', dark: true, bgwall: ['#0a0614', '#150e26', '#1e1634'],
      vine: ['#0c1a2a', '#164a52', '#2aa08a', '#6ae0c0'], spike: 'crystal',
    },
    desert: {
      cap: 'sand', capPal: ['#5a2a1a', '#c87a3a', '#eaa856', '#ffd283', '#fff0c0'],
      body: 'sand', bodyPal: ['#3e1a1a', '#9a4e2a', '#c06e36', '#da8e4a', '#f0b070', '#7a3a24'],
      brick: ['#4a1e1a', '#a8582e', '#d07a3e', '#f4a45c'], hard: ['#3e1a1a', '#9a6a4a', '#c0906a', '#e8c08e'],
      platform: 'stone', pillar: 'sandcol', decor: 'desert', bg: 'desert', liquid: 'water', bgwall: ['#3a1c1a', '#5a2e24', '#6e3a2c'],
      vine: ['#3a3a1a', '#5a6a2a', '#8aa040', '#c0d060'], spike: 'metal',
    },
    castle: {
      cap: 'stone', capPal: ['#140c1e', '#3a3452', '#58506e', '#8a82a6', '#b4acd0'],
      body: 'masonry', bodyPal: ['#120a1a', '#2c2440', '#3e3656', '#544a72', '#6c6290', '#2a2036'],
      brick: ['#140c1e', '#4a3a5e', '#62527a', '#8676a0'], hard: ['#140c1e', '#3e3458', '#5a5078', '#857ba6'],
      platform: 'stone', pillar: 'column', decor: 'castle', bg: 'castle', liquid: 'lava', bgwall: ['#0c0812', '#1a1424', '#241c30'],
      vine: ['#140c1e', '#3a3452', '#6a6286', '#9a92b6'], spike: 'metal', chainVine: true,
    },
    snow: {
      cap: 'snow', capPal: ['#2a3a6a', '#9ab4e8', '#d6e6ff', '#ffffff', '#ffffff'],
      body: 'ice', bodyPal: ['#141a3a', '#2a3a7a', '#3e5aa8', '#5a86d0', '#a8d8ff', '#ffffff'],
      brick: ['#141a3a', '#4a6aa8', '#6a90cc', '#a0c8f0'], hard: ['#141a3a', '#4e5a88', '#7080b0', '#a8b8e0'],
      platform: 'iceledge', pillar: 'icecol', decor: 'snow', bg: 'snow', liquid: 'water', bgwall: ['#0e1430', '#182248', '#203058'],
      vine: ['#1a3a3a', '#2a6a5a', '#4a9a7a', '#8ad0a8'], spike: 'ice',
    },
    beach: {
      cap: 'sand', capPal: ['#6a3a2a', '#d8a868', '#f4d08e', '#fff0c0', '#ffffff'],
      body: 'wetsand', bodyPal: ['#2a1a2a', '#6a4a4a', '#8a6458', '#a8806a', '#e8d0b0', '#ff9a8a'],
      brick: ['#2a1a2a', '#8a5a4a', '#b07a5e', '#d8a07a'], hard: ['#1c1a2e', '#5a6278', '#7a849c', '#aab4c8'],
      platform: 'pier', pillar: 'palm', decor: 'beach', bg: 'beach', liquid: 'sea', bgwall: ['#1a1424', '#2a2030', '#36283a'],
      vine: ['#173f22', '#2a7a32', '#5cc046', '#9be466'], spike: 'urchin',
    },
    sky: {
      cap: 'grass', capPal: ['#1a3a3a', '#2e7a52', '#4cb05a', '#94e06a', '#e0ffa0'],
      body: 'island', bodyPal: ['#2a1630', '#5a3060', '#7a4678', '#a06494', '#d090c0', '#f0c0ff'],
      brick: ['#2a1630', '#9a5a8a', '#c07aa8', '#eaa6d0'], hard: ['#2a1630', '#8a7ea4', '#b2a8c8', '#e4dcf4'],
      platform: 'cloud', pillar: 'column', decor: 'sky', bg: 'sky', liquid: 'water', bgwall: ['#2a1a40', '#3a2a58', '#4a3a6a'],
      vine: ['#1a3a3a', '#2e7a52', '#5cc06a', '#a0e890'], spike: 'metal',
    },
    factory: {
      cap: 'metal', capPal: ['#0e1018', '#2a2a36', '#ffc020', '#ffe070', '#ffffff'],
      body: 'metal', bodyPal: ['#0c0e18', '#2a3444', '#3c4a5e', '#56687e', '#8aa0b8', '#ff6a3a'],
      brick: ['#0c0e18', '#5a3a2a', '#7a5038', '#a07050'], hard: ['#0c0e18', '#3a4658', '#566478', '#8494aa'],
      platform: 'girder', pillar: 'pipe', decor: 'factory', bg: 'factory', liquid: 'acid', bgwall: ['#0a0c12', '#141820', '#1c222c'],
      vine: ['#0c0e18', '#3a4658', '#6a7890', '#a0aec4'], spike: 'metal', chainVine: true,
    },
    lava: {
      cap: 'crust', capPal: ['#12060a', '#5a1414', '#c03a1a', '#ff8a2a', '#ffd060'],
      body: 'basalt', bodyPal: ['#0a0408', '#1e1018', '#2c1820', '#3e2430', '#ff6a1a', '#ffb040'],
      brick: ['#0a0408', '#3a1e24', '#522a30', '#743a40'], hard: ['#0a0408', '#3a2a36', '#544050', '#7a6274'],
      platform: 'stone', pillar: 'column', decor: 'lava', bg: 'lava', liquid: 'lava', bgwall: ['#0a0406', '#180a10', '#220e16'],
      vine: ['#0a0408', '#3a2a36', '#6a5262', '#9a8294'], spike: 'metal', chainVine: true,
    },
    underground: {
      cap: 'stone', capPal: ['#1a0e14', '#4a2a2a', '#6a4034', '#8e5a44', '#b07a5a'],
      body: 'dirt', bodyPal: ['#1a0c14', '#3e2020', '#56302a', '#704234', '#8e5a44', '#5a4a5a'],
      brick: ['#1a0c14', '#6a3426', '#8e4a30', '#b46a44'], hard: ['#1a0c14', '#4a3a4e', '#64546a', '#8e7e96'],
      platform: 'log', pillar: 'stump', decor: 'none', bg: 'underground', liquid: 'water', bgwall: ['#140a10', '#24141a', '#2e1a20'],
      vine: ['#173f22', '#2a7a32', '#5cc046', '#9be466'], spike: 'metal',
    },
  };

  // ---------------- pixel buffer helpers ----------------
  const c32cache = {};
  const C = (hex) => {
    let v = c32cache[hex];
    if (v !== undefined) return v;
    const [r, g, b] = J.hex(hex);
    v = (255 << 24 | b << 16 | g << 8 | r) >>> 0;
    c32cache[hex] = v; return v;
  };
  const makeBuf = (w, h) => ({ w, h, d: new Uint32Array(w * h) });
  const put = (B, x, y, hex) => { if (x >= 0 && y >= 0 && x < B.w && y < B.h) B.d[y * B.w + x] = hex === null ? 0 : C(hex); };
  const get = (B, x, y) => (x >= 0 && y >= 0 && x < B.w && y < B.h ? B.d[y * B.w + x] : 0);
  const bufToCanvas = (B) => {
    const c = J.makeCanvas(B.w, B.h);
    const img = c.ctx.createImageData(B.w, B.h);
    new Uint32Array(img.data.buffer).set(B.d);
    c.ctx.putImageData(img, 0, 0);
    return c;
  };
  const H = J.hash;

  // ---------------- body textures ----------------
  // rounded 4x3 stone per cw x ch cell (sometimes): 1 body, 2 top-left highlight, 3 bottom shade
  function stone(wx, wy, cw, ch, seed, density) {
    const cx = Math.floor(wx / cw), cy = Math.floor(wy / ch);
    if (H(cx, cy, seed) >= density) return 0;
    const lx = wx - (cx * cw + 1 + Math.floor(H(cx, cy, seed + 1) * (cw - 5))), ly = wy - (cy * ch + 1 + Math.floor(H(cx, cy, seed + 2) * (ch - 4)));
    if (lx < 0 || lx > 3 || ly < 0 || ly > 2) return 0;
    if (ly === 0) return lx === 0 || lx === 3 ? 0 : 2;
    if (ly === 2) return lx === 0 || lx === 3 ? 0 : 3;
    return lx === 0 ? 2 : lx === 3 ? 3 : 1;
  }
  // Authored clusters instead of per-pixel noise: each cw x ch cell may hold one small
  // pebble (2-3 px dark body, 1 px highlight on its upper left). Returns 0 none, 1 body, 2 light.
  function clump(wx, wy, cw, ch, seed, density) {
    const cx = Math.floor(wx / cw), cy = Math.floor(wy / ch);
    if (H(cx, cy, seed) >= density) return 0;
    const ox = cx * cw + 1 + Math.floor(H(cx, cy, seed + 1) * (cw - 3)), oy = cy * ch + 1 + Math.floor(H(cx, cy, seed + 2) * (ch - 2));
    const wide = H(cx, cy, seed + 3) < 0.5;
    const lx = wx - ox, ly = wy - oy;
    if (ly === 0 && lx >= 0 && lx < (wide ? 3 : 2)) return lx === 0 ? 2 : 1;
    if (ly === 1 && lx >= 0 && lx < (wide ? 3 : 2) && !(wide && lx === 2)) return 1;
    return 0;
  }
  function bodyColor(th, wx, wy, tx, ty) {
    const P = th.bodyPal;
    const n = H(wx >> 1, wy >> 1, 1);
    switch (th.body) {
      case 'dirt': {
        const band = ((wy + Math.floor(H(wx >> 3, 0, 2) * 3)) >> 3) % 3;
        let c = P[2];
        if (band === 2 && ((wx + wy) & 1) && n < 0.5) c = P[1]; // darker dithered stratum
        const k = clump(wx, wy, 6, 5, 50, 0.42);
        if (k) c = k === 2 ? P[3] : P[1];
        if (H(wx, wy, 3) < 0.006) c = P[4];
        return c;
      }
      case 'loam': {
        let c = P[2];
        if (n < 0.2) c = P[1]; else if (n > 0.88) c = P[3];
        // roots: wavy thin lines
        const r = Math.sin(wx * 0.35 + H(tx, 0, 9) * 6) * 3 + ((ty * 16 + 7) % 16);
        if (Math.abs((wy % 16) - r) < 0.6 && H(tx, ty, 4) < 0.5) c = P[5];
        if (H(wx, wy, 3) < 0.01) c = P[4];
        return c;
      }
      case 'rock': { // cave rock: wavy strata ledges, rounded stones, the odd crystal shard
        let c = P[2];
        const sy = (((wy + Math.round(Math.sin(wx * 0.11 + Math.floor(wy / 10) * 1.7) * 2)) % 10) + 10) % 10;
        if (sy === 0) c = P[1]; else if (sy === 1 && ((wx + wy) & 1)) c = P[3];
        const st = stone(wx, wy, 9, 8, 80, 0.5);
        if (st) c = st === 2 ? '#6a5a9a' : st === 3 ? P[1] : P[3];
        const cx = Math.floor(wx / 13), cy = Math.floor(wy / 11);
        if (H(cx, cy, 84) < 0.09) { // crystal shard: 1x3 glint with a dark edge
          const lx = wx - (cx * 13 + 3 + Math.floor(H(cx, cy, 85) * 7)), ly = wy - (cy * 11 + 2 + Math.floor(H(cx, cy, 86) * 6));
          if (lx === 0 && ly >= 0 && ly < 3) c = ly === 0 ? '#ffffff' : H(cx, cy, 87) < 0.5 ? P[4] : P[5];
          else if (lx === 1 && ly >= 0 && ly < 3) c = P[0];
        }
        return c;
      }
      case 'sand': {
        const w = Math.sin(wx * 0.18 + wy * 0.05) * 1.5;
        const band = Math.floor((wy + w) / 5) % 4;
        let c = [P[2], P[3], P[2], P[1]][((band % 4) + 4) % 4]; // band is negative on the map's top row
        const k = clump(wx, wy, 7, 6, 60, 0.22);
        if (k) c = k === 2 ? P[4] : P[1];
        return c;
      }
      case 'wetsand': {
        // packed wet sand: soft ripple lines, pebbles, and the odd pink shell
        let c = P[2];
        const w = Math.sin(wx * 0.22 + wy * 0.07) * 1.3;
        const rp = (((wy + w) % 7) + 7) % 7;
        if (rp < 1) c = P[1]; else if (rp < 2 && ((wx + wy) & 1)) c = P[3];
        const k = clump(wx, wy, 6, 6, 70, 0.3);
        if (k) c = k === 2 ? P[3] : P[1];
        // shells: a little ribbed scallop (fan above a hinge) per 13x11 cell, sometimes
        const cx = Math.floor(wx / 13), cy = Math.floor(wy / 11);
        if (H(cx, cy, 71) < 0.12) {
          const sx = wx - (cx * 13 + 3 + Math.floor(H(cx, cy, 72) * 5)), sy = wy - (cy * 11 + 2 + Math.floor(H(cx, cy, 73) * 5));
          const SH = ['.bab.', 'babab', '.aba.', '..o..'];
          const ch = sy >= 0 && sy < 4 && sx >= 0 && sx < 5 ? SH[sy][sx] : '.';
          if (ch === 'b') c = P[5]; else if (ch === 'a') c = P[4]; else if (ch === 'o') c = P[1];
        }
        return c;
      }
      case 'ice': {
        let c = P[2];
        const d = ((wx - wy) % 14 + 14) % 14;
        if (d < 2) c = P[3]; else if (d === 2) c = P[4];
        if (n < 0.12) c = P[1];
        if (H(wx, wy, 3) < 0.006) c = P[5];
        return c;
      }
      case 'masonry': {
        const row = Math.floor(wy / 8);
        const off = row % 2 ? 8 : 0;
        const bx = Math.floor((wx + off) / 16);
        const lx = (wx + off) % 16, ly = wy % 8;
        if (lx === 0 || ly === 0) return P[0];
        if (lx === 1 || ly === 1) return P[3];
        if (lx === 15 || ly === 7) return P[1];
        const v = H(bx, row, 11);
        let c = v < 0.3 ? P[1] : v > 0.85 ? P[3] : P[2];
        if (H(wx, wy, 3) < 0.015) c = P[1];
        if (v > 0.93 && n < 0.3) c = P[5];
        return c;
      }
      case 'metal': {
        const lx = ((wx % 16) + 16) % 16, ly = ((wy % 16) + 16) % 16;
        if (lx === 0 || ly === 0) return P[0];
        if (lx === 1 || ly === 1) return P[3];
        if (lx === 15 || ly === 15) return P[1];
        if ((lx === 3 || lx === 12) && (ly === 3 || ly === 12)) return P[4];
        if ((lx === 4 || lx === 13) && (ly === 4 || ly === 13)) return P[1];
        let c = P[2];
        if (((wx + wy * 3) % 19) === 0 && H(wx >> 4, wy >> 4, 12) < 0.4) c = P[1];
        return c;
      }
      case 'basalt': { // columnar basalt: jointed columns, lit left faces, continuous glowing fissures
        const colW = 7, ci = Math.floor(wx / colW), lx = wx - ci * colW;
        const jy = (((wy + Math.floor(H(ci, 0, 15) * 23)) % 12) + 12) % 12;
        let c = lx >= colW - 2 ? P[1] : P[2];
        if (lx === 1) c = P[3];
        if (jy === 0) c = P[0]; else if (jy === 1 && lx > 0) c = P[3];
        if (lx === 0) c = P[0];
        // fissures: lava glowing in the joints, a stepped crack that runs along one horizontal
        // joint per column and drops/climbs at the column seams; only some runs of columns
        const band = Math.floor(wy / 26);
        if (H(Math.floor(ci / 6), band, 16) < 0.45) {
          const fyOf = (k) => band * 26 + 13 + Math.round((H(k, band, 17) - 0.5) * 10);
          const fy = fyOf(ci);
          const seam = (k, a, b) => wy >= Math.min(a, b) && wy <= Math.max(a, b); // vertical run at a seam
          let core = wy === fy && lx > 0, glow = Math.abs(wy - fy) === 1 && lx > 0;
          if (lx === 0 && seam(ci, fyOf(ci - 1), fy)) core = true;
          if (lx === 1 && seam(ci, fyOf(ci - 1), fy)) glow = true;
          if (lx === colW - 1 && seam(ci + 1, fy, fyOf(ci + 1))) glow = true;
          if (core) c = P[5]; else if (glow) c = P[4];
        }
        return c;
      }
      case 'island': {
        const band = Math.floor((wy + Math.sin(wx * 0.15) * 2) / 4) % 4;
        let c = [P[2], P[3], P[2], P[1]][((band % 4) + 4) % 4]; // band is negative on the map's top row
        if (n < 0.1) c = P[1]; else if (n > 0.93) c = P[4];
        return c;
      }
      default: return P[2];
    }
  }

  function capInfo(th, wx, ty) {
    switch (th.cap) {
      case 'grass': return 3 + Math.floor(H(wx, ty, 21) * 2.6);
      case 'snow': { // fat, pillowy: 6-8 px with soft lumps every few pixels
        const lump = Math.round(Math.sin(wx * 0.7 + H(wx >> 3, ty, 22) * 6) * 1.2);
        return 6 + lump + (H(wx >> 2, ty, 22) < 0.2 ? 2 : 0);
      }
      case 'sand': return 3 + Math.floor(H(wx >> 1, ty, 21) * 2);
      case 'moss': return 2 + Math.floor(H(wx, ty, 21) * 2);
      case 'stone': return 3;
      case 'metal': return 4;
      case 'crust': return 3 + Math.floor(H(wx, ty, 21) * 2);
      default: return 0;
    }
  }
  function capColor(th, wx, wy, py, d) {
    const P = th.capPal;
    if (py === 0) return P[0];
    switch (th.cap) {
      case 'grass':
        if (py === 1) return H(wx, wy, 23) < 0.25 ? P[4] : P[3];
        if (py === d - 1) return P[1];
        return H(wx, wy, 24) < 0.15 ? P[3] : P[2];
      case 'snow':
        if (py === 1 || py === 2) return P[3];
        if (py === d - 1) return P[1];
        if (py === d - 2) return ((wx + py) & 1) ? P[1] : P[2]; // dithered underside shade
        return py < 4 ? P[3] : P[2];
      case 'sand':
        if (py === 1) return P[3];
        if (py === d - 1) return P[1];
        return H(wx, wy, 24) < 0.1 ? P[4] : P[2];
      case 'moss':
        if (py === 1) return H(wx, wy, 23) < 0.2 ? P[4] : P[3];
        return P[1];
      case 'stone':
        return py === 1 ? P[4] : P[3];
      case 'metal':
        if (py === 1) return P[4];
        return ((wx + py) >> 2) & 1 ? P[2] : P[1];
      case 'crust':
        if (py === 1) return H(wx, wy, 23) < 0.3 ? P[4] : P[3];
        return P[2];
      default: return null;
    }
  }

  // ---------------- ground autotile ----------------
  function paintGround(B, room, tx, ty, th, isFake) {
    const g = (x, y) => GROUNDLIKE.has(room.tileAt(x, y)) || (y >= room.h) || (room.tileAt(x, y) === T.CRACKED);
    const nb = { u: g(tx, ty - 1), d: g(tx, ty + 1), l: g(tx - 1, ty), r: g(tx + 1, ty) };
    const solidAbove = SOLID.has(room.tileAt(tx, ty - 1)) || room.tileAt(tx, ty - 1) === T.FAKE;
    if (isFake) { nb.u = nb.u || solidAbove; }
    const capped = !nb.u && !solidAbove && th.cap !== 'none';
    const P = th.bodyPal;
    for (let py = 0; py < TS; py++) {
      for (let px = 0; px < TS; px++) {
        const wx = tx * TS + px, wy = ty * TS + py;
        let col = bodyColor(th, wx, wy, tx, ty);
        if (!nb.l && px === 0) col = P[0]; else if (!nb.l && px === 1) col = P[1];
        if (!nb.r && px === 15) col = P[0]; else if (!nb.r && px === 14) col = P[1];
        if (!nb.d && py === 15) col = P[0]; else if (!nb.d && py === 14) col = P[1];
        if (capped) {
          const d = capInfo(th, wx, ty);
          if (py < d) col = capColor(th, wx, wy, py, d);
          else if (py === d) col = th.cap === 'metal' ? P[0] : P[1];
          if (!nb.l && px === 0 && py > 0) col = th.capPal[0];
          if (!nb.r && px === 15 && py > 0) col = th.capPal[0];
        }
        // rounded outer corners
        if (!nb.u && !nb.l && (px + py < 2)) col = null; else if (!nb.u && !nb.l && px + py === 2) col = capped ? th.capPal[0] : P[0];
        if (!nb.u && !nb.r && ((15 - px) + py < 2)) col = null; else if (!nb.u && !nb.r && (15 - px) + py === 2) col = capped ? th.capPal[0] : P[0];
        if (!nb.d && !nb.l && (px + (15 - py) < 2)) col = null; else if (!nb.d && !nb.l && px + (15 - py) === 2) col = P[0];
        if (!nb.d && !nb.r && ((15 - px) + (15 - py) < 2)) col = null; else if (!nb.d && !nb.r && (15 - px) + (15 - py) === 2) col = P[0];
        put(B, wx, wy, col);
      }
    }
    // pebbles / embedded stones (not in masonry/metal)
    if (!isFake && (th.body === 'dirt' || th.body === 'loam' || th.body === 'wetsand' || th.body === 'island' || th.body === 'sand') && H(tx, ty, 31) < 0.45) {
      const sx = tx * TS + 3 + Math.floor(H(tx, ty, 32) * 9), sy = ty * TS + (capped ? 8 : 3) + Math.floor(H(tx, ty, 33) * 5);
      const sw = 2 + Math.floor(H(tx, ty, 34) * 3), sh = 2;
      for (let y = -1; y <= sh; y++) for (let x = -1; x <= sw; x++) {
        const edge = x === -1 || y === -1 || x === sw || y === sh;
        if ((x === -1 || x === sw) && (y === -1 || y === sh)) continue;
        put(B, sx + x, sy + y, edge ? P[1] : (y === 0 && x < sw - 1 ? '#d8c8c0' : P[5]));
      }
    }
    return { capped, nb };
  }

  // decorations painted on top of surfaces
  function paintDecor(B, room, tx, ty, th) {
    const X0 = tx * TS, Y0 = ty * TS; // tile is the empty tile above a capped surface
    const r = H(tx, ty, 41), r2 = H(tx, ty, 42);
    const C1 = th.capPal;
    // grass blades over the edge
    if (th.cap === 'grass') {
      for (let px = 0; px < 16; px++) {
        const hh = H(X0 + px, ty, 43);
        if (hh < 0.42) {
          const len = 1 + Math.floor(H(X0 + px, ty, 44) * 3);
          for (let k = 1; k <= len; k++) put(B, X0 + px, Y0 + 16 - k, k === len ? C1[3] : C1[2]);
          put(B, X0 + px, Y0 + 16 - len - 1, C1[0]);
        }
      }
    } else if (th.cap === 'snow') {
      // pillows of snow mounded on top: 2-4 px domes with an outline
      for (let px = 0; px < 16; px++) {
        const hh = Math.max(0, Math.round(1.4 + Math.sin((X0 + px) * 0.45 + H(tx, ty, 44) * 6) * 1.6));
        for (let k = 1; k <= hh; k++) put(B, X0 + px, Y0 + 16 - k, k === hh ? C1[3] : C1[3]);
        if (hh > 0) put(B, X0 + px, Y0 + 16 - hh - 1, C1[0]); else put(B, X0 + px, Y0 + 15, C1[0]);
      }
    } else if (th.cap === 'moss') {
      for (let px = 0; px < 16; px++) if (H(X0 + px, ty, 43) < 0.18) { put(B, X0 + px, Y0 + 15, C1[3]); put(B, X0 + px, Y0 + 14, C1[4]); }
    }
    const deco = th.decor;
    if (r < 0.34) {
      const x = X0 + 2 + Math.floor(r2 * 11), y = Y0 + 15;
      if (deco === 'meadow' || deco === 'sky') {
        const fc = deco === 'sky' ? ['#ffd0f0', '#fff6a0', '#a8e8ff'][Math.floor(r2 * 3)] : ['#ff5a6a', '#ffe060', '#ffffff', '#c890ff'][Math.floor(r2 * 4)];
        // flower: stem + 4 petals + center
        put(B, x, y, C1[1]); put(B, x, y - 1, C1[1]); put(B, x + 1, y - 1, C1[2]);
        put(B, x, y - 3, fc); put(B, x - 1, y - 2, fc); put(B, x + 1, y - 2, fc); put(B, x, y - 2, '#fff2a0');
        put(B, x, y - 4, C1[0]); put(B, x - 1, y - 3, C1[0]); put(B, x + 1, y - 3, C1[0]); put(B, x - 2, y - 2, C1[0]); put(B, x + 2, y - 2, C1[0]);
      } else if (deco === 'forest') {
        // red toadstool
        const cc = r2 < 0.5 ? '#e8343c' : '#c870ff';
        put(B, x, y, '#f0e6d0'); put(B, x, y - 1, '#f0e6d0');
        for (let k = -2; k <= 2; k++) { put(B, x + k, y - 2, cc); put(B, x + k, y - 3, Math.abs(k) < 2 ? cc : '#2a1631'); }
        put(B, x - 1, y - 4, '#2a1631'); put(B, x, y - 4, '#2a1631'); put(B, x + 1, y - 4, '#2a1631');
        put(B, x - 1, y - 3, '#ffffff'); put(B, x + 1, y - 2, '#ffffff');
        put(B, x - 3, y - 2, '#2a1631'); put(B, x + 3, y - 2, '#2a1631');
      } else if (deco === 'cave') {
        const cc = r2 < 0.5 ? '#7ae0ff' : '#ff8af0';
        for (let k = 0; k < 4; k++) { put(B, x, y - k, cc); if (k < 3) put(B, x + 1, y - k, '#ffffff'); }
        put(B, x - 1, y, cc); put(B, x + 2, y, cc); put(B, x + 2, y - 1, cc);
        put(B, x, y - 4, '#2a1631'); put(B, x + 1, y - 3, '#2a1631');
      } else if (deco === 'desert') {
        // small cactus
        const g1 = '#3a8a3a', g2 = '#6ac050', o = '#1c3a1c';
        for (let k = 0; k < 5; k++) { put(B, x, y - k, g1); put(B, x + 1, y - k, g2); }
        put(B, x - 1, y - 2, g1); put(B, x - 2, y - 2, g1); put(B, x - 2, y - 3, g2);
        put(B, x + 2, y - 3, g2); put(B, x + 3, y - 3, g1); put(B, x + 3, y - 4, g2);
        put(B, x, y - 5, o); put(B, x + 1, y - 5, o);
      } else if (deco === 'snow') {
        // tiny pine
        const g1 = '#1e5a4a', g2 = '#3a8a6a';
        for (let k = 0; k < 6; k++) { const wdt = Math.floor(k / 2); for (let j = -wdt; j <= wdt; j++) put(B, x + j, y - 5 + k, j < 0 ? g2 : g1); }
        put(B, x, y - 6, '#ffffff'); put(B, x - 1, y - 3, '#ffffff'); put(B, x + 1, y - 2, '#ffffff');
      } else if (deco === 'beach') {
        const cc = r2 < 0.5 ? '#ff9a8a' : '#ffd0a0';
        put(B, x, y, cc); put(B, x + 1, y, cc); put(B, x - 1, y, cc); put(B, x, y - 1, cc); put(B, x + 1, y - 1, '#ffffff'); put(B, x, y - 2, cc);
      } else if (deco === 'lava') {
        put(B, x, y, '#d8d0c0'); put(B, x + 1, y, '#d8d0c0'); put(B, x + 2, y, '#a89a90'); put(B, x + 1, y - 1, '#e8e0d0');
      } else if (deco === 'factory') {
        put(B, x, y, '#8aa0b8'); put(B, x + 1, y, '#56687e'); put(B, x, y - 1, '#56687e');
      }
    }
  }

  // hanging decoration under overhangs (roots, icicles, stalactites)
  function paintUnder(B, tx, ty, th) {
    const X0 = tx * TS, Y0 = ty * TS; // ty = empty tile below a solid bottom edge
    for (let px = 2; px < 14; px++) {
      const h = H(X0 + px, ty, 51);
      if (th.body === 'ice' || th.decor === 'snow') {
        if (h < 0.18) { const len = 2 + Math.floor(H(X0 + px, ty, 52) * 5); for (let k = 0; k < len; k++) put(B, X0 + px, Y0 + k, k < len - 1 ? '#cfe8ff' : '#ffffff'); put(B, X0 + px + 1, Y0, '#8ab0e8'); }
      } else if (th.decor === 'cave') {
        if (h < 0.12) { const len = 2 + Math.floor(H(X0 + px, ty, 52) * 5); for (let k = 0; k < len; k++) { put(B, X0 + px, Y0 + k, th.bodyPal[2]); if (k < len - 2) put(B, X0 + px + 1, Y0 + k, th.bodyPal[1]); } }
      } else if (th.body === 'island' || th.body === 'loam' || th.body === 'dirt') {
        if (h < 0.1) { const len = 2 + Math.floor(H(X0 + px, ty, 52) * 6); for (let k = 0; k < len; k++) put(B, X0 + px + (k > 3 ? 1 : 0), Y0 + k, th.body === 'island' ? '#3a7a4a' : th.bodyPal[1]); }
      }
    }
  }

  // ---------------- other static tiles ----------------
  function paintHard(B, X0, Y0, P, style) {
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      let c = P[2];
      if (px === 0 || py === 0 || px === 15 || py === 15) c = P[0];
      else if (px === 1 || py === 1) c = P[3];
      else if (px >= 13 || py >= 13) c = P[1];
      else if ((px === 3 || px === 12) && (py === 3 || py === 12)) c = P[1];
      else if (H(X0 + px, Y0 + py, 61) < 0.06) c = P[1];
      if (style === 'stud' && px > 4 && px < 11 && py > 4 && py < 11) c = (px + py) % 4 === 0 ? P[3] : P[2];
      put(B, X0 + px, Y0 + py, c);
    }
  }
  function paintOneway(B, room, tx, ty, th) {
    const X0 = tx * TS, Y0 = ty * TS;
    const lE = room.tileAt(tx - 1, ty) !== T.ONEWAY, rE = room.tileAt(tx + 1, ty) !== T.ONEWAY;
    const st = th.platform;
    const o = '#2a1631';
    if (st === 'cloud') {
      for (let px = 0; px < 16; px++) {
        const bump = Math.round(Math.sin((X0 + px) * 0.55) * 1.2 + 1.2);
        const top = Y0 + 1 - bump + 1, bot = Y0 + 7 + Math.round(Math.sin((X0 + px) * 0.8) * 1);
        let x0 = px;
        if (lE && px < 2) continue; if (rE && px > 13) continue;
        for (let y = top; y <= bot; y++) {
          let c = y === top ? '#8a7ab8' : y === top + 1 ? '#ffffff' : y > bot - 2 ? '#c8b8f0' : '#f4f0ff';
          if (y === bot) c = '#8a7ab8';
          put(B, X0 + x0, y, c);
        }
      }
      return;
    }
    const pal = {
      log: ['#3a1a14', '#7a4422', '#a8642e', '#d08e48'], scaffold: ['#140c14', '#5a3a2a', '#7a5238', '#a07050'],
      stone: ['#140c1e', '#4a4262', '#6a6286', '#9a92b6'], pier: ['#2a1a1a', '#7a5040', '#a07058', '#c8987a'],
      girder: ['#0c0e18', '#8a2a1a', '#c84a2a', '#f07a4a'], iceledge: ['#141a3a', '#5a86d0', '#a8d8ff', '#ffffff'],
    }[st] || ['#3a1a14', '#7a4422', '#a8642e', '#d08e48'];
    for (let px = 0; px < 16; px++) for (let py = 0; py < 6; py++) {
      let c = pal[2];
      if (py === 0 || py === 5) c = pal[0]; else if (py === 1) c = pal[3]; else if (py === 4) c = pal[1];
      if (st === 'log' || st === 'pier' || st === 'scaffold') { if ((X0 + px) % 8 === 0 && py > 0 && py < 5) c = pal[0]; if (((X0 + px) % 8 === 2) && py === 2) c = pal[0]; }
      if (st === 'girder' && py > 1 && py < 4 && (X0 + px) % 6 < 3) c = pal[0];
      if ((lE && px === 0) || (rE && px === 15)) c = pal[0];
      put(B, X0 + px, Y0 + py, c);
    }
    if (st === 'iceledge') for (let px = 2; px < 14; px += 3) if (H(X0 + px, Y0, 71) < 0.6) for (let k = 0; k < 3; k++) put(B, X0 + px, Y0 + 6 + k, k === 2 ? '#ffffff' : '#a8d8ff');
    if ((st === 'log' || st === 'pier') && (lE || rE)) { // support posts at ends
      const px = lE ? 2 : 12;
      for (let py = 6; py < 12; py++) { put(B, X0 + px, Y0 + py, pal[0]); put(B, X0 + px + 1, Y0 + py, pal[1]); put(B, X0 + px + 2, Y0 + py, pal[0]); }
    }
  }
  function paintPillar(B, room, tx, ty, th, right) {
    const X0 = tx * TS, Y0 = ty * TS;
    const st = th.pillar;
    const top = room.tileAt(tx, ty - 1) !== (right ? T.PILLAR_R : T.PILLAR_L);
    const pals = {
      stump: ['#2a1420', '#5a2e1e', '#7e4626', '#a8683a', '#e8c890', '#c09060'],
      trunk: ['#1c0e14', '#3e2418', '#5a3622', '#7a4e30', '#c0a070', '#9a7a50'],
      crystal: ['#0e0a24', '#2a5a9a', '#3e8ad0', '#7ad0ff', '#e0faff', '#b0e8ff'],
      sandcol: ['#3e1a1a', '#9a5a32', '#c47e44', '#e8a862', '#ffe0a0', '#f0c080'],
      column: ['#1a1226', '#6a6286', '#8e86aa', '#c8c0e0', '#ffffff', '#e0d8f4'],
      icecol: ['#141a3a', '#3e6ab0', '#6aa0e0', '#b0dcff', '#ffffff', '#d8f0ff'],
      palm: ['#2a1414', '#6a3a22', '#8e5430', '#b07440', '#e0b070', '#c89058'],
      pipe: ['#0c0e18', '#2e5a3a', '#3e7a4a', '#6ab06a', '#c0f0b0', '#90d890'],
    };
    const P = pals[st] || pals.stump;
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      const gx = (right ? 16 : 0) + px; // 0..31 across the pillar
      let c;
      if (gx === 0 || gx === 31) c = P[0];
      else if (gx < 4) c = P[1];
      else if (gx < 10) c = P[3];
      else if (gx < 12) c = P[5];
      else if (gx < 24) c = P[2];
      else c = P[1];
      if (st === 'stump' || st === 'trunk' || st === 'palm') {
        if ((Y0 + py + Math.floor(H(X0 + px, 0, 81) * 6)) % 7 === 0 && gx > 1 && gx < 30) c = P[1];
      } else if (st === 'crystal' || st === 'icecol') {
        if (((gx - (Y0 + py)) % 11 + 11) % 11 === 0) c = P[4];
      } else if (st === 'column') {
        if (gx % 6 === 0 && gx > 0 && gx < 31) c = P[1];
      } else if (st === 'pipe') {
        if ((Y0 + py) % 32 === 0 || (Y0 + py) % 32 === 1) c = (Y0 + py) % 32 === 0 ? P[0] : P[4];
      }
      if (top) {
        if (py === 0) c = (gx === 0 || gx === 31) ? null : P[0];
        else if (py < 5 && (st === 'stump' || st === 'trunk' || st === 'palm' || st === 'sandcol' || st === 'column')) {
          // top cap (rings / capital)
          const cx = 15.5, rx = Math.abs(gx - cx);
          c = py === 4 ? P[0] : (st === 'stump' || st === 'trunk' || st === 'palm') ? ((Math.floor(rx / 3) + py) % 2 ? P[4] : P[5]) : (py === 1 ? P[4] : P[3]);
          if (gx === 0 || gx === 31) c = P[0];
        } else if (py < 3 && (st === 'crystal' || st === 'icecol' || st === 'pipe')) { c = py === 1 ? P[4] : P[3]; if (gx === 0 || gx === 31) c = P[0]; }
      }
      put(B, X0 + px, Y0 + py, c);
    }
  }
  function paintSpikes(B, X0, Y0, style, down) {
    const pals = { metal: ['#2a1631', '#7a7a9a', '#c0c0dc', '#ffffff'], thorn: ['#1a1020', '#3a5a2a', '#6a8a3a', '#b0d070'], crystal: ['#0e0a24', '#3e8ad0', '#7ad0ff', '#ffffff'], ice: ['#141a3a', '#6aa0e0', '#b0dcff', '#ffffff'], urchin: ['#1a0a20', '#5a2a6a', '#8a4aa0', '#d090ff'] };
    const P = pals[style] || pals.metal;
    for (let s = 0; s < 4; s++) {
      for (let k = 0; k < 8; k++) { // spike height 8, width tapering
        const half = Math.floor((8 - k) / 2.2);
        for (let x = -half - 1; x <= half; x++) {
          const px = s * 4 + 2 + x;
          const py = down ? k : 15 - k;
          let c = x === -half - 1 || x === half ? P[0] : x < 0 ? P[3] : P[1];
          if (k === 7) c = P[0];
          if (px >= 0 && px < 16) put(B, X0 + px, Y0 + py, c);
        }
      }
    }
    if (!down) for (let px = 0; px < 16; px++) { put(B, X0 + px, Y0 + 15, P[0]); put(B, X0 + px, Y0 + 14, P[1]); }
  }
  function paintVine(B, X0, Y0, th) {
    const P = th.vine;
    if (th.chainVine) {
      for (let py = 0; py < 16; py++) { const link = py % 6; const c = link === 0 ? P[0] : link < 3 ? P[3] : P[2]; put(B, X0 + 7, Y0 + py, c); put(B, X0 + 8, Y0 + py, link === 0 ? P[0] : P[1]); if (link === 1 || link === 4) { put(B, X0 + 6, Y0 + py, P[0]); put(B, X0 + 9, Y0 + py, P[0]); } }
      return;
    }
    for (let py = 0; py < 16; py++) {
      const x = 7 + Math.round(Math.sin((Y0 + py) * 0.4));
      put(B, X0 + x - 1, Y0 + py, P[0]); put(B, X0 + x, Y0 + py, P[2]); put(B, X0 + x + 1, Y0 + py, P[1]); put(B, X0 + x + 2, Y0 + py, P[0]);
      if ((Y0 + py) % 8 === 2) { // leaf
        const dir = ((Y0 + py) >> 3) % 2 ? 1 : -1;
        for (let k = 1; k <= 4; k++) { put(B, X0 + x + dir * (k + 1), Y0 + py - (k > 2 ? 1 : 0), k === 4 ? P[0] : P[3]); put(B, X0 + x + dir * (k + 1), Y0 + py + 1 - (k > 2 ? 1 : 0), P[1]); }
      }
    }
  }
  function paintBgWall(B, X0, Y0, th) {
    const P = th.bgwall;
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      const wx = X0 + px, wy = Y0 + py;
      let c = P[1];
      if (th.body === 'masonry' || th.body === 'metal' || th.decor === 'castle' || th.decor === 'lava') {
        const row = Math.floor(wy / 8), off = row % 2 ? 8 : 0;
        const lx = (wx + off) % 16, ly = wy % 8;
        c = lx === 0 || ly === 0 ? P[0] : ly === 1 ? P[2] : P[1];
      } else { // rubble wall: staggered boulders, dark gaps, a rim on each boulder's upper left
        const row = Math.floor(wy / 10), cx = Math.floor((wx + (row & 1) * 6) / 12);
        const ox = cx * 12 - (row & 1) * 6 + 6 + Math.round((H(cx, row, 92) - 0.5) * 2), oy = row * 10 + 5;
        const rx = 5 + (H(cx, row, 93) < 0.5 ? 0 : 1), ry = 4;
        const dx = (wx - ox) / rx, dy = (wy - oy) / ry, d = dx * dx + dy * dy;
        if (d > 1) c = P[0];
        else if (d > 0.62 && dx + dy < -0.3) c = P[2];
        else if (d > 0.7 && dx + dy > 0.4) c = P[0];
        else c = P[1];
      }
      put(B, wx, wy, c);
    }
  }

  // lit frame where a background wall meets an opening (windows)
  function paintBgEdge(B, room, tx, ty, th) {
    const P = th.bgwall, X0 = tx * TS, Y0 = ty * TS;
    const open = (x, y) => x >= 0 && y >= 0 && x < room.w && y < room.h && !room.bgAt(x, y);
    const rim = th.rim || '#5a4a6a';
    if (open(tx, ty + 1)) for (let px = 0; px < 16; px++) { put(B, X0 + px, Y0 + 13, rim); put(B, X0 + px, Y0 + 14, P[2]); put(B, X0 + px, Y0 + 15, P[0]); }
    if (open(tx, ty - 1)) for (let px = 0; px < 16; px++) { put(B, X0 + px, Y0, P[0]); put(B, X0 + px, Y0 + 1, P[2]); }
    if (open(tx + 1, ty)) for (let py = 0; py < 16; py++) { put(B, X0 + 14, Y0 + py, P[2]); put(B, X0 + 15, Y0 + py, P[0]); }
    if (open(tx - 1, ty)) for (let py = 0; py < 16; py++) { put(B, X0, Y0 + py, P[0]); put(B, X0 + 1, Y0 + py, P[2]); }
  }

  // ---------------- prerender a room ----------------
  J.tiles = {
    T, SOLID, GROUNDLIKE, DYNAMIC, CHARMAP, THEMES,
    prerender(room) {
      const th = THEMES[room.theme] || THEMES.meadow;
      const B = makeBuf(room.w * TS, room.h * TS);
      const back = makeBuf(room.w * TS, room.h * TS);
      for (let ty = 0; ty < room.h; ty++) for (let tx = 0; tx < room.w; tx++) {
        const t = room.tileAt(tx, ty);
        const X0 = tx * TS, Y0 = ty * TS;
        if (room.bgAt(tx, ty)) { paintBgWall(back, X0, Y0, th); paintBgEdge(back, room, tx, ty, th); }
        switch (t) {
          case T.GROUND: case T.SAND: {
            const r = paintGround(B, room, tx, ty, th, false);
            if (r.capped && room.tileAt(tx, ty - 1) === T.EMPTY) paintDecor(B, room, tx, ty - 1, th);
            if (!r.nb.d && room.tileAt(tx, ty + 1) === T.EMPTY && ty + 1 < room.h) paintUnder(B, tx, ty + 1, th);
            break;
          }
          case T.HARD: paintHard(B, X0, Y0, th.hard, room.theme === 'factory' ? 'stud' : ''); break;
          case T.ONEWAY: paintOneway(B, room, tx, ty, th); break;
          case T.PILLAR_L: paintPillar(B, room, tx, ty, th, false); break;
          case T.PILLAR_R: paintPillar(B, room, tx, ty, th, true); break;
          case T.SPIKES: paintSpikes(B, X0, Y0, th.spike, false); break;
          case T.SPIKES_DOWN: paintSpikes(B, X0, Y0, th.spike, true); break;
          case T.VINE: case T.CHAIN: paintVine(B, X0, Y0, t === T.CHAIN ? Object.assign({}, th, { chainVine: true }) : th); break;
          case T.ICE: paintHard(B, X0, Y0, ['#141a3a', '#6aa0e0', '#a8d8ff', '#ffffff'], ''); break;
          default: break;
        }
      }
      room.backCanvas = bufToCanvas(back);
      room.terrainCanvas = bufToCanvas(B);
    },
    // sprites for dynamic tiles, per theme
    sprites: {},
    getSprites(themeName) {
      if (this.sprites[themeName]) return this.sprites[themeName];
      const th = THEMES[themeName] || THEMES.meadow;
      const S = {};
      const mk = (fn) => { const b = makeBuf(16, 16); fn(b); return bufToCanvas(b); };
      // brick
      S.brick = mk((b) => {
        const P = th.brick;
        for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
          const row = py >> 3, ly = py & 7;
          const split = row === 0 ? [0, 8] : [4, 12];
          const lx = (px - split[0] + 16) % 8;
          let c = P[2];
          if (ly === 0 || split.includes(px)) c = P[0];
          else if (ly === 1 || lx === 1) c = P[3];
          else if (ly === 7) c = P[1];
          if (px === 0 || py === 0 || px === 15 || py === 15) c = P[0];
          put(b, px, py, c);
        }
      });
      // lucky block frames (gold block with star emblem and travelling shine)
      const luckyFrame = (f, used) => mk((b) => {
        const G = used ? ['#2a1631', '#5a3a2a', '#7a4e34', '#9a6a46'] : ['#2a1631', '#c47614', '#f4b42a', '#ffe680'];
        for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
          let c = G[2];
          if (px === 0 || py === 0 || px === 15 || py === 15) c = G[0];
          else if (px === 1 || py === 1) c = G[3];
          else if (px === 14 || py === 14) c = G[1];
          if ((px === 0 || px === 15) && (py === 0 || py === 15)) c = null;
          if ((px === 3 || px === 12) && (py === 3 || py === 12)) c = G[1];
          if (!used && f >= 0) { const d = px + py - f * 8; if (d >= 0 && d < 2 && px > 1 && py > 1 && px < 14 && py < 14) c = '#fff8d0'; }
          put(b, px, py, c);
        }
        if (!used) {
          // star emblem
          const star = ['...#...', '...#...', '.#####.', '..###..', '..#.#..', '.#...#.'];
          star.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') put(b, 5 + x, 6 + y, '#b86a10'); });
          star.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') put(b, 4 + x, 5 + y, '#fffdf0'); });
        }
      });
      S.lucky = [0, 1, 2, 3].map((f) => luckyFrame(f === 3 ? -1 : f, false));
      S.used = luckyFrame(-1, true);
      // hard
      S.hard = mk((b) => paintHard(b, 0, 0, th.hard, ''));
      // crumble platform (3 stages)
      S.crumble = [0, 1, 2].map((stg) => mk((b) => {
        const P = themeName === 'cave' ? ['#0e0a24', '#2a6aa0', '#4aa0e0', '#a0e4ff'] : themeName === 'snow' ? ['#141a3a', '#6aa0e0', '#b0dcff', '#ffffff'] : themeName === 'desert' ? ['#3e1a1a', '#a86a3a', '#d49458', '#f8c888'] : ['#2a1631', '#8a6a5a', '#b08a74', '#d8b49a'];
        for (let py = 0; py < 10; py++) for (let px = 0; px < 16; px++) {
          let c = P[2];
          if (py === 0 || py === 9 || px === 0 || px === 15) c = P[0]; else if (py === 1) c = P[3]; else if (py === 8) c = P[1];
          if (px === 5 && py > 0 && py < 9 && stg >= 0) c = P[1];
          if (stg >= 1 && ((px === 10 && py > 2) || (py === 4 && px > 5 && px < 10))) c = P[0];
          if (stg >= 2 && ((px === 3 && py > 1 && py < 7) || (py === 6 && px > 10) || (px + py) % 9 === 0)) c = P[0];
          put(b, px, py, c);
        }
      }));
      // cracked block: themed body + visible cracks (signposting)
      S.cracked = mk((b) => {
        const P = th.bodyPal;
        for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
          let c = bodyColor(th, px + 512, py + 512, 32, 32);
          if (px === 0 || py === 0 || px === 15 || py === 15) c = P[0]; else if (px === 1 || py === 1) c = P[3];
          put(b, px, py, c);
        }
        const cr = [[7, 1], [7, 2], [6, 3], [6, 4], [7, 5], [8, 6], [8, 7], [7, 8], [6, 9], [5, 10], [4, 11], [9, 7], [10, 8], [11, 8], [12, 9], [8, 9], [9, 10], [9, 11], [10, 12], [10, 13], [5, 6], [4, 6], [3, 7]];
        cr.forEach(([x, y]) => put(b, x, y, P[0]));
        cr.forEach(([x, y]) => { if ((x + y) % 3 === 0) put(b, x + 1, y, P[3]); });
      });
      // fake wall: looks like ground interior
      S.fake = mk((b) => { for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) put(b, px, py, bodyColor(th, px + 777, py + 333, 44, 44)); });
      // conveyor frames
      S.conv = [0, 1, 2, 3].map((f) => mk((b) => {
        for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
          let c = '#3c4a5e';
          if (py === 0 || py === 15 || px === 0 || px === 15) c = '#0c0e18';
          else if (py < 4) c = ((px + f * 2) % 8 < 4) ? '#ffc020' : '#2a2a36';
          else if (py === 4) c = '#0c0e18';
          else if (py === 5) c = '#8aa0b8';
          else if (py > 7 && py < 13 && (px === 4 || px === 11)) c = '#8aa0b8';
          put(b, px, py, c);
        }
      }));
      this.sprites[themeName] = S;
      return S;
    },
  };
  J.tiles.bodyColor = bodyColor;
  J.tiles.C = C;
})();
