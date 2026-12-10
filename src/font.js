'use strict';
/* 5x7 bitmap font with outline / shadow rendering, colour-cached atlases. */
(() => {
  const G = {
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    0: ['.###.', '#..##', '#.#.#', '#.#.#', '#.#.#', '##..#', '.###.'],
    1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    7: ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
    8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
    ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
    ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
    "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
    '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
    '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
    '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
    ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
    x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
    '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
    '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
    '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
    '@': ['.....', '.#.#.', '#####', '#####', '.###.', '..#..', '.....'], // heart
    '*': ['..#..', '..#..', '#####', '.###.', '.###.', '##.##', '#...#'], // star
    '$': ['.###.', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '.###.'], // coin
    '^': ['..#..', '.###.', '#####', '..#..', '..#..', '..#..', '.....'], // up arrow
    '_': ['.....', '..#..', '..#..', '..#..', '#####', '.###.', '..#..'], // down arrow
    '{': ['...#.', '..##.', '.###.', '####.', '.###.', '..##.', '...#.'], // left tri
    '}': ['.#...', '.##..', '.###.', '.####', '.###.', '.##..', '.#...'], // right tri
    '#': ['.#.#.', '#####', '.#.#.', '.#.#.', '#####', '.#.#.', '.....'],
    '&': ['.##..', '#..#.', '.##..', '.#..#', '#.##.', '#..#.', '.##.#'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  };
  const GW = 5, GH = 7, ADV = 6;
  const chars = Object.keys(G);
  const index = {}; chars.forEach((c, i) => (index[c] = i));
  // white atlas
  const atlas = J.makeCanvas(chars.length * GW, GH);
  chars.forEach((c, i) => {
    G[c].forEach((row, y) => { for (let x = 0; x < GW; x++) if (row[x] === '#') atlas.ctx.fillRect(i * GW + x, y, 1, 1); });
  });
  const atlasWhite = J.makeCanvas(atlas.width, atlas.height);
  atlasWhite.ctx.fillStyle = '#fff'; atlasWhite.ctx.fillRect(0, 0, atlas.width, atlas.height);
  atlasWhite.ctx.globalCompositeOperation = 'destination-in'; atlasWhite.ctx.drawImage(atlas, 0, 0);
  const cache = {};
  function tinted(color) {
    if (cache[color]) return cache[color];
    const c = J.makeCanvas(atlas.width, atlas.height);
    c.ctx.fillStyle = color; c.ctx.fillRect(0, 0, c.width, c.height);
    c.ctx.globalCompositeOperation = 'destination-in'; c.ctx.drawImage(atlasWhite, 0, 0);
    cache[color] = c; return c;
  }
  const norm = (ch) => (index[ch] !== undefined ? ch : index[ch.toUpperCase()] !== undefined ? ch.toUpperCase() : ' ');
  const F = {};
  F.width = (str, scale = 1) => Math.max(0, str.length * ADV - 1) * scale;
  F.raw = (ctx, str, x, y, color, scale = 1) => {
    const a = tinted(color);
    let cx = Math.round(x); const cy = Math.round(y);
    for (const ch0 of str) {
      const ch = ch0 === 'x' ? 'x' : norm(ch0);
      const i = index[ch];
      if (ch !== ' ') ctx.drawImage(a, i * GW, 0, GW, GH, cx, cy, GW * scale, GH * scale);
      cx += ADV * scale;
    }
  };
  // style: {color, outline, shadow, scale, align}
  F.draw = (ctx, str, x, y, style = {}) => {
    str = String(str);
    const s = style.scale || 1;
    const w = F.width(str, s);
    if (style.align === 'center') x -= w / 2; else if (style.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    if (style.shadow) F.raw(ctx, str, x + (style.shadowX ?? s), y + (style.shadowY ?? s), style.shadow, s);
    if (style.outline) {
      const o = style.outline;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) F.raw(ctx, str, x + dx * (style.ow || 1), y + dy * (style.ow || 1), o, s);
      if (style.shadow2) F.raw(ctx, str, x, y + s + 1, style.shadow2, s);
    }
    F.raw(ctx, str, x, y, style.color || '#fff', s);
    return w;
  };
  // gradient text (for logos): draws glyph mask then fills rows with gradient colors.
  // Each distinct (text, scale, colours, outline, depth) is built once and cached, so it is
  // safe to call every frame (the HUD boss card and the menus do).
  const gradCache = new Map();
  F.gradient = (ctx, str, x, y, scale, colors, outline, depth) => {
    str = String(str);
    const key = str + '|' + scale + '|' + colors.join(',') + '|' + (outline || '') + '|' + (depth || 0);
    let c = gradCache.get(key);
    if (!c) {
      if (gradCache.size > 400) gradCache.clear();
      c = buildGradient(str, scale, colors, outline, depth);
      gradCache.set(key, c);
    }
    ctx.drawImage(c, Math.round(x - 4), Math.round(y - 4));
    return c;
  };
  function buildGradient(str, scale, colors, outline, depth) {
    const w = F.width(str, scale), h = GH * scale;
    const c = J.makeCanvas(w + 8, h + 8 + (depth || 0));
    const m = J.makeCanvas(w, h);
    F.raw(m.ctx, str, 0, 0, '#fff', scale);
    const g = J.makeCanvas(w, h);
    for (let yy = 0; yy < h; yy++) { g.ctx.fillStyle = colors[Math.min(colors.length - 1, Math.floor((yy / h) * colors.length))]; g.ctx.fillRect(0, yy, w, 1); }
    g.ctx.globalCompositeOperation = 'destination-in'; g.ctx.drawImage(m, 0, 0);
    // extrusion depth
    if (depth) { const d = J.makeCanvas(w, h); d.ctx.drawImage(m, 0, 0); d.ctx.globalCompositeOperation = 'source-in'; d.ctx.fillStyle = outline; d.ctx.fillRect(0, 0, w, h); for (let i = 1; i <= depth; i++) c.ctx.drawImage(d, 4, 4 + i); }
    if (outline) {
      const o = J.makeCanvas(w, h); o.ctx.drawImage(m, 0, 0); o.ctx.globalCompositeOperation = 'source-in'; o.ctx.fillStyle = outline; o.ctx.fillRect(0, 0, w, h);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 3) c.ctx.drawImage(o, 4 + dx, 4 + dy);
    }
    c.ctx.drawImage(g, 4, 4);
    return c;
  }
  // the 5x7 bitmap of a character: 7 strings of 5, '#' = ink (for bevelled logo letters)
  F.glyph = (ch) => G[norm(String(ch))];
  // longest prefix of str (cut at a space when possible) that fits maxW pixels
  F.fit = (str, maxW, scale = 1) => {
    str = String(str);
    if (F.width(str, scale) <= maxW) return str;
    const n = Math.max(1, Math.floor((maxW / scale + 1) / ADV) - 1);
    let s = str.slice(0, n);
    const sp = s.lastIndexOf(' ');
    if (sp > n * 0.6) s = s.slice(0, sp);
    return s.replace(/[\s\-.,:]+$/, '') + '.';
  };
  // word-wrap into lines no wider than maxW pixels
  F.wrap = (str, maxW, scale = 1) => {
    const words = String(str).split(' '), lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (F.width(t, scale) <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  };
  F.GH = GH; F.ADV = ADV;
  J.font = F;
})();
