'use strict';
/* Sprite DSL: character grids + palettes -> cached canvases (with flips and palette variants). */
(() => {
  const art = { defs: {}, cache: {}, variants: {} };

  // parse a grid given as template string or array of rows
  const rowsOf = (g) => (Array.isArray(g) ? g : g.split('\n').map((r) => r.trim()).filter((r) => r.length));

  // def(name, palette, grid, opts) ; palette maps char -> '#rrggbb' ('.' and ' ' are transparent)
  art.def = (name, pal, grid, opts = {}) => {
    let rows = rowsOf(grid);
    const w = Math.max(...rows.map((r) => r.length));
    rows = rows.map((r) => r.padEnd(w, '.'));
    art.defs[name] = { name, pal, rows, w, h: rows.length, ax: opts.ax ?? 0, ay: opts.ay ?? 0, selout: opts.selout };
    return art.defs[name];
  };
  // patch a copy of an existing def with pixel overrides [[x,y,char],...]
  art.patch = (name, base, patches, opts = {}) => {
    const b = art.defs[base];
    const rows = b.rows.map((r) => r.padEnd(b.w, '.').split(''));
    for (const [x, y, c] of patches) if (rows[y] && x >= 0 && x < b.w) rows[y][x] = c;
    return art.def(name, opts.pal || b.pal, rows.map((r) => r.join('')), { ax: b.ax, ay: b.ay });
  };
  art.mirrorDef = (name, base) => {
    const b = art.defs[base];
    return art.def(name, b.pal, b.rows.map((r) => r.padEnd(b.w, '.').split('').reverse().join('')));
  };
  // variant = palette override map: {char: color}
  art.variant = (vname, overrides) => { art.variants[vname] = overrides; };

  function render(def, variant) {
    const c = J.makeCanvas(def.w, def.h);
    const x = c.ctx;
    const ov = variant ? art.variants[variant] || {} : {};
    const img = x.createImageData(def.w, def.h);
    const d = img.data;
    const colCache = {};
    for (let yy = 0; yy < def.h; yy++) {
      const row = def.rows[yy];
      for (let xx = 0; xx < def.w; xx++) {
        const ch = row[xx];
        if (!ch || ch === '.' || ch === ' ') continue;
        let col = ov[ch] !== undefined ? ov[ch] : def.pal[ch];
        if (!col) continue;
        let rgb = colCache[col];
        if (!rgb) { rgb = colCache[col] = J.hex(col); }
        const i = (yy * def.w + xx) * 4;
        d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
      }
    }
    if (def.selout !== undefined ? def.selout : art.SELOUT) selout(d, def.w, def.h);
    x.putImageData(img, 0, 0);
    return c;
  }
  // Optional 'sel-out' post-process (def(..., { selout: true }) or art.SELOUT = true for all):
  // dark outline pixels on the lit (top / upper-left) silhouette edge take a deep shade of the
  // fill colour they border instead of the flat outline colour. Off by default.
  art.SELOUT = false;
  function selout(d, w, h) {
    const src = new Uint8ClampedArray(d);
    const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + 3]);
    const dark = (i) => src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11 < 62;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!src[i + 3] || !dark(i)) continue;
      if (A(x, y - 1) && A(x - 1, y)) continue; // only the edge that faces the light
      let j = -1;
      for (const [dx, dy] of [[0, 1], [1, 0], [1, 1], [-1, 1], [1, -1]]) { if (!A(x + dx, y + dy)) continue; const k = ((y + dy) * w + x + dx) * 4; if (!dark(k)) { j = k; break; } }
      if (j < 0) continue;
      d[i] = (src[j] * 0.42 + src[i] * 0.3) | 0; d[i + 1] = (src[j + 1] * 0.36 + src[i + 1] * 0.3) | 0; d[i + 2] = (src[j + 2] * 0.42 + src[i + 2] * 0.3) | 0;
    }
  }
  art.flipCanvas = (src) => {
    const c = J.makeCanvas(src.width, src.height);
    c.ctx.translate(src.width, 0); c.ctx.scale(-1, 1); c.ctx.drawImage(src, 0, 0);
    return c;
  };
  art.get = (name, variant = '', flip = false) => {
    const key = name + '|' + variant + '|' + (flip ? 1 : 0);
    let c = art.cache[key];
    if (c) return c;
    const def = art.defs[name];
    if (!def) { if (!art.missing) art.missing = {}; if (!art.missing[name]) { art.missing[name] = 1; console.warn('missing sprite', name); } return null; }
    if (flip) c = art.flipCanvas(art.get(name, variant, false));
    else c = render(def, variant);
    art.cache[key] = c;
    return c;
  };
  // silhouette (single colour) version for flashes / shadows
  art.silhouette = (name, color, flip = false) => {
    const key = name + '|sil' + color + '|' + (flip ? 1 : 0);
    if (art.cache[key]) return art.cache[key];
    const src = art.get(name, '', flip);
    const c = J.makeCanvas(src.width, src.height);
    c.ctx.drawImage(src, 0, 0);
    c.ctx.globalCompositeOperation = 'source-in';
    c.ctx.fillStyle = color; c.ctx.fillRect(0, 0, c.width, c.height);
    art.cache[key] = c;
    return c;
  };
  // ---- derived sprites (all cached; nothing is allocated per frame) ----
  // rot: quarter turns clockwise (0..3); tint: colour laid over the sprite at tintA (0..1);
  // outline: colour of a 1-px outline grown around the silhouette (the canvas grows by 1 px a side)
  art.fxGet = (name, variant, flip, rot, tint, tintA, outline) => {
    const key = name + '|' + variant + '|' + (flip ? 1 : 0) + '|fx' + rot + '|' + (tint || '') + '|' + (tint ? tintA : '') + '|' + (outline || '');
    let c = art.cache[key];
    if (c) return c;
    c = art.get(name, variant, flip);
    if (!c) return null;
    if (tint) {
      const n = J.makeCanvas(c.width, c.height);
      n.ctx.drawImage(c, 0, 0); n.ctx.globalCompositeOperation = 'source-atop'; n.ctx.globalAlpha = tintA; n.ctx.fillStyle = tint; n.ctx.fillRect(0, 0, n.width, n.height);
      c = n;
    }
    if (rot) {
      const odd = rot & 1, n = J.makeCanvas(odd ? c.height : c.width, odd ? c.width : c.height);
      n.ctx.translate(n.width / 2, n.height / 2); n.ctx.rotate(rot * Math.PI / 2); n.ctx.drawImage(c, -c.width / 2, -c.height / 2);
      c = n;
    }
    if (outline) {
      const n = J.makeCanvas(c.width + 2, c.height + 2);
      for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) n.ctx.drawImage(c, dx, dy);
      n.ctx.globalCompositeOperation = 'source-in'; n.ctx.fillStyle = outline; n.ctx.fillRect(0, 0, n.width, n.height);
      n.ctx.globalCompositeOperation = 'source-over'; n.ctx.drawImage(c, 1, 1);
      c = n;
    }
    art.cache[key] = c;
    return c;
  };
  // Pre-rendered additive glow disc (draw it with globalCompositeOperation 'lighter'):
  // stepped brightness bands with an ordered dither between them, never a blurry gradient.
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  art.glow = (r, color = '#ffd27a', strength = 1) => {
    r = Math.max(2, Math.min(96, Math.round(r)));
    const key = 'glow|' + r + '|' + color + '|' + strength;
    let c = art.cache[key];
    if (c) return c;
    const s = r * 2 + 1, rgb = J.hex(color);
    c = J.makeCanvas(s, s);
    const img = c.ctx.createImageData(s, s), d = img.data;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const dd = Math.hypot(x - r, y - r) / (r + 0.5);
      if (dd >= 1) continue;
      const q = Math.pow(1 - dd, 1.6) * 4;
      let k = q | 0;
      if (q - k > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) k++;
      if (!k) continue;
      const i = (y * s + x) * 4;
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = Math.min(255, Math.round(k * 26 * strength));
    }
    c.ctx.putImageData(img, 0, 0);
    art.cache[key] = c;
    return c;
  };
  // additive glow centred on (x, y) in screen pixels
  art.drawGlow = (ctx, x, y, r, color, strength) => {
    const g = art.glow(r, color, strength);
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(g, Math.round(x) - (g.width >> 1), Math.round(y) - (g.height >> 1));
    ctx.globalCompositeOperation = op;
  };
  // frame picker: art.anim(['a1','a2','a3'], t, 6) -> the name to draw at tick t (6 ticks a frame)
  art.anim = (names, t, rate = 8) => names[Math.floor(Math.max(0, t) / rate) % names.length];

  // draw sprite with its anchor at (x,y)
  // o: flip, variant, sil, alpha, scale, sx, sy  +  rot (0/90/180/270, clockwise, about the sprite
  // centre), tint (colour) with tintA (default 0.5), outline (colour: 1-px outline behind),
  // glow (colour, or true for warm white: additive halo behind) with glowR (radius)
  art.draw = (ctx, name, x, y, o = {}) => {
    const def = art.defs[name];
    if (!def) return;
    const rot = o.rot ? (((Math.round(o.rot / 90) % 4) + 4) % 4) : 0;
    const fx = rot || o.tint || o.outline;
    let c;
    if (o.sil) { c = art.silhouette(name, o.sil, o.flip); if (rot && c) c = art.fxGet(name, 'sil' + o.sil, !!o.flip, rot, o.sil, 1, null); }
    else c = fx ? art.fxGet(name, o.variant || '', !!o.flip, rot, o.tint || null, o.tint ? (o.tintA ?? 0.5) : 0, o.outline || null) : art.get(name, o.variant || '', !!o.flip);
    if (!c) return;
    const ax = o.flip ? def.w - def.ax : def.ax;
    const sc = o.scale || 1;
    const kx = sc * (o.sx || 1), ky = sc * (o.sy || 1);
    let L = x - ax * kx, T = y - def.ay * ky, w = def.w * kx, h = def.h * ky;
    if (o.glow) art.drawGlow(ctx, L + w / 2, T + h / 2, o.glowR || Math.max(def.w, def.h) * sc * 0.9, o.glow === true ? '#fff2c0' : o.glow, o.glowA || 1);
    if (rot & 1) { const mx = L + w / 2, my = T + h / 2; L = mx - h / 2; T = my - w / 2; const q = w; w = h; h = q; }
    if (o.outline && !o.sil) { L -= kx; T -= ky; w += 2 * kx; h += 2 * ky; }
    if (o.alpha !== undefined && o.alpha < 1) { ctx.globalAlpha = o.alpha; }
    ctx.drawImage(c, Math.round(L), Math.round(T), Math.round(w), Math.round(h));
    if (o.alpha !== undefined && o.alpha < 1) ctx.globalAlpha = 1;
  };

  // compose multiple parts into a new def, at offsets; parts: [{name, x, y}]
  art.compose = (name, w, h, parts, opts = {}) => {
    const grid = Array.from({ length: h }, () => Array(w).fill('.'));
    const pal = {};
    for (const p of parts) {
      const d = art.defs[p.name];
      if (!d) { console.warn('compose missing', p.name); continue; }
      // re-key palette chars to avoid collisions between parts with different palettes
      for (let yy = 0; yy < d.h; yy++) for (let xx = 0; xx < d.w; xx++) {
        const ch = d.rows[yy][xx];
        if (!ch || ch === '.' || ch === ' ') continue;
        const gx = p.x + (p.flip ? d.w - 1 - xx : xx), gy = p.y + yy;
        if (gx < 0 || gy < 0 || gx >= w || gy >= h) continue;
        grid[gy][gx] = ch;
        pal[ch] = d.pal[ch];
      }
    }
    return art.def(name, pal, grid.map((r) => r.join('')), opts);
  };

  J.art = art;
})();
