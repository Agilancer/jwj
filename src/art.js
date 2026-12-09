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
    art.defs[name] = { name, pal, rows, w, h: rows.length, ax: opts.ax ?? 0, ay: opts.ay ?? 0 };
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
    x.putImageData(img, 0, 0);
    return c;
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
  // draw sprite with its anchor at (x,y)
  art.draw = (ctx, name, x, y, o = {}) => {
    const def = art.defs[name];
    if (!def) return;
    const c = o.sil ? art.silhouette(name, o.sil, o.flip) : art.get(name, o.variant || '', !!o.flip);
    if (!c) return;
    const ax = o.flip ? def.w - def.ax : def.ax;
    const sc = o.scale || 1;
    if (o.alpha !== undefined && o.alpha < 1) { ctx.globalAlpha = o.alpha; }
    if (o.sx || o.sy) {
      // squash & stretch about the bottom-centre anchor
      const sx = o.sx || 1, sy = o.sy || 1;
      const w = Math.round(def.w * sc * sx), h = Math.round(def.h * sc * sy);
      ctx.drawImage(c, Math.round(x - ax * sc * sx), Math.round(y - def.ay * sc * sy), w, h);
    } else {
      ctx.drawImage(c, Math.round(x - ax * sc), Math.round(y - def.ay * sc), def.w * sc, def.h * sc);
    }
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
