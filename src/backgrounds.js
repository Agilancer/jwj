'use strict';
/* Procedural parallax backgrounds for each theme (pixel buffers, dithered gradients, silhouettes). */
(() => {
  const BW = 640, BH = 320;
  const C = (h) => J.tiles.C(h);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const mk = (w = BW, h = BH) => ({ w, h, d: new Uint32Array(w * h) });
  const put = (B, x, y, hex) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < B.w && y < B.h) B.d[y * B.w + x] = C(hex); };
  const putWrap = (B, x, y, hex) => { x = ((x | 0) % B.w + B.w) % B.w; y |= 0; if (y >= 0 && y < B.h) B.d[y * B.w + x] = C(hex); };
  const toCanvas = (B) => { const c = J.makeCanvas(B.w, B.h); const img = c.ctx.createImageData(B.w, B.h); new Uint32Array(img.data.buffer).set(B.d); c.ctx.putImageData(img, 0, 0); return c; };

  // vertical dithered gradient across stops (array of hex), rows h
  function gradient(stops, w, h) {
    const B = mk(w, h);
    const n = stops.length - 1;
    for (let y = 0; y < h; y++) {
      const t = (y / (h - 1)) * n;
      const i = Math.min(n - 1, Math.floor(t));
      const f = t - i;
      // quantise into 4 steps between stops, dithered
      for (let x = 0; x < w; x++) {
        const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const q = Math.floor(f * 4 + th) / 4;
        const col = J.mixHex(stops[i], stops[i + 1], Math.min(1, q));
        B.d[y * w + x] = C(col);
      }
    }
    return B;
  }
  // periodic noise: sum of sines with integer frequencies so it tiles every BW px
  function ridge(seed, amp, freqs) {
    const r = J.rng(seed);
    const comps = freqs.map((f) => ({ f, ph: r() * Math.PI * 2, a: (0.5 + r() * 0.5) / f }));
    const tot = comps.reduce((s, c) => s + c.a, 0);
    return (x) => comps.reduce((s, c) => s + Math.sin((x / BW) * Math.PI * 2 * c.f + c.ph) * c.a, 0) / tot * amp;
  }
  // fill silhouette below a height function, with lit edge + optional caps
  function mountains(B, base, hf, cols, opts = {}) {
    for (let x = 0; x < B.w; x++) {
      const top = Math.round(base - hf(x));
      const slope = hf(x + 1) - hf(x - 1);
      for (let y = Math.max(0, top); y < B.h; y++) {
        let c = cols.mid;
        if (y === top) c = cols.edge || cols.light;
        else if (slope > 0.25 && y < top + 14 + (x % 3)) c = cols.light;
        else if (slope < -0.35 && y < top + 20) c = cols.dark || cols.mid;
        if (opts.snow && y < top + opts.snow - (x * 7 % 5) && base - hf(x) < opts.snowLine) c = slope > 0 ? '#ffffff' : '#d6e2f8';
        if (opts.strata && (y + Math.round(hf(x) * 0.3)) % opts.strata === 0 && y > top + 2) c = cols.dark || cols.mid;
        if (opts.fade && y > top + opts.fade) c = cols.low || c;
        B.d[y * B.w + x] = C(c);
      }
    }
  }
  function circle(B, cx, cy, r, col, edge, light) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = x * x + y * y;
      if (d <= r * r) {
        let c = col;
        if (edge && d > (r - 1) * (r - 1)) c = edge;
        else if (light && x + y < -r * 0.6 && d < (r - 1) * (r - 1)) c = light;
        putWrap(B, cx + x, cy + y, c);
      }
    }
  }
  function cloud(B, cx, cy, w, cols) { // cols: [shadow, mid, light, edge]
    const r = J.rng(cx * 13 + cy);
    const puffs = [];
    const n = Math.max(3, Math.floor(w / 9));
    for (let i = 0; i < n; i++) puffs.push([cx - w / 2 + (i + 0.5) * (w / n), cy - Math.sin((i / (n - 1)) * Math.PI) * w * 0.12, 5 + r() * w * 0.13]);
    for (const [x, y, rr] of puffs) circle(B, Math.round(x), Math.round(y), Math.round(rr), cols[1]);
    for (const [x, y, rr] of puffs) circle(B, Math.round(x - 1), Math.round(y - 1), Math.round(rr - 2), cols[2]);
    for (let x = Math.round(cx - w / 2 - 6); x < cx + w / 2 + 6; x++) for (let y = Math.round(cy + 2); y < cy + 8; y++) {
      const xi = ((x % B.w) + B.w) % B.w;
      if (y >= 0 && y < B.h && B.d[y * B.w + xi] !== 0) putWrap(B, x, y, cols[0]);
    }
  }
  function tree(B, x, base, h, cols, kind) {
    if (kind === 'pine') {
      for (let y = 0; y < h; y++) { const wdt = Math.floor((y / h) * h * 0.38) + 1; for (let k = -wdt; k <= wdt; k++) putWrap(B, x + k, base - h + y, k < -wdt / 3 ? cols[2] : k > wdt / 2 ? cols[0] : cols[1]); }
      for (let y = 0; y < 4; y++) putWrap(B, x, base + y, cols[0]);
      if (cols[3]) for (let y = 0; y < h; y += 5) { const wdt = Math.floor((y / h) * h * 0.38); for (let k = -wdt; k <= -wdt + 2; k++) putWrap(B, x + k, base - h + y, cols[3]); }
    } else if (kind === 'palm') {
      for (let y = 0; y < h; y++) { putWrap(B, x + Math.round(Math.sin(y * 0.08) * 3), base - y, cols[0]); putWrap(B, x + 1 + Math.round(Math.sin(y * 0.08) * 3), base - y, cols[0]); }
      const tx = x + Math.round(Math.sin(h * 0.08) * 3), ty = base - h;
      for (let a = 0; a < 6; a++) { const ang = -Math.PI + a * (Math.PI / 5) + 0.1; for (let t = 0; t < 14; t++) putWrap(B, tx + Math.cos(ang) * t, ty + Math.sin(ang) * t * 0.6 + t * t * 0.03, cols[1]); }
    } else if (kind === 'cactus') {
      for (let y = 0; y < h; y++) for (let k = -2; k <= 2; k++) putWrap(B, x + k, base - y, cols[0]);
      for (let y = 0; y < 8; y++) { for (let k = -1; k <= 1; k++) { putWrap(B, x - 6 + k, base - h * 0.5 - y, cols[0]); putWrap(B, x + 6 + k, base - h * 0.65 - y, cols[0]); } }
      for (let k = -6; k <= 6; k++) { putWrap(B, x + k, base - h * 0.5, cols[0]); putWrap(B, x + k, base - h * 0.5 + 1, cols[0]); }
    } else {
      // round deciduous tree
      for (let y = 0; y < h * 0.4; y++) { putWrap(B, x, base - y, cols[0]); putWrap(B, x + 1, base - y, cols[0]); }
      const r = Math.round(h * 0.35);
      circle(B, x, base - h + r, r, cols[1], null, cols[2]);
      circle(B, x - r * 0.6, base - h + r * 1.5, Math.round(r * 0.7), cols[1], null, cols[2]);
      circle(B, x + r * 0.6, base - h + r * 1.4, Math.round(r * 0.75), cols[1]);
    }
  }
  function castleSil(B, x, base, w, h, col, win) {
    for (let yy = 0; yy < h; yy++) for (let k = 0; k < w; k++) putWrap(B, x + k, base - yy, col);
    for (let k = 0; k < w; k += 4) for (let yy = 0; yy < 3; yy++) if ((k / 4) % 2 === 0) { putWrap(B, x + k, base - h - yy, col); putWrap(B, x + k + 1, base - h - yy, col); }
    // roof
    if (w < 20) for (let yy = 0; yy < w; yy++) for (let k = Math.floor(yy / 2); k < w - Math.floor(yy / 2); k++) putWrap(B, x + k, base - h - yy, col);
    if (win) for (let yy = 8; yy < h - 6; yy += 10) for (let k = 3; k < w - 3; k += 7) { putWrap(B, x + k, base - h + yy, win); putWrap(B, x + k, base - h + yy + 1, win); putWrap(B, x + k + 1, base - h + yy, win); putWrap(B, x + k + 1, base - h + yy + 1, win); }
  }
  function gear(B, cx, cy, r, col, hole) {
    for (let y = -r - 3; y <= r + 3; y++) for (let x = -r - 3; x <= r + 3; x++) {
      const d = Math.hypot(x, y), a = Math.atan2(y, x);
      const tooth = (Math.floor(((a + Math.PI) / (Math.PI * 2)) * 16) % 2) === 0;
      if ((d <= r || (tooth && d <= r + 3)) && d > r * 0.35) putWrap(B, cx + x, cy + y, col);
      if (hole && d <= r * 0.35 && d > r * 0.2) putWrap(B, cx + x, cy + y, col);
    }
  }
  function stalactites(B, y0, down, col, light, seed, maxLen) {
    const r = J.rng(seed);
    for (let x = 0; x < B.w; x += 3 + Math.floor(r() * 9)) {
      const len = 6 + Math.floor(r() * maxLen), wdt = 2 + Math.floor(r() * 6);
      for (let k = 0; k < len; k++) {
        const ww = Math.max(0, Math.round(wdt * (1 - k / len)));
        for (let j = -ww; j <= ww; j++) putWrap(B, x + j, down ? y0 + k : y0 - k, j < 0 && light ? light : col);
      }
    }
  }
  function stars(B, n, seed, maxY) {
    const r = J.rng(seed);
    for (let i = 0; i < n; i++) { const x = r() * B.w, y = r() * maxY; put(B, x, y, r() < 0.2 ? '#ffffff' : '#b8b0e0'); if (r() < 0.1) { put(B, x + 1, y, '#8880c0'); put(B, x - 1, y, '#8880c0'); put(B, x, y + 1, '#8880c0'); put(B, x, y - 1, '#8880c0'); } }
  }
  function sun(B, cx, cy, r, core, glow) {
    for (let y = -r * 2; y <= r * 2; y++) for (let x = -r * 2; x <= r * 2; x++) {
      const d = Math.hypot(x, y);
      if (d <= r) put(B, cx + x, cy + y, d > r - 2 ? glow[0] : core);
      else if (d <= r * 1.5 && ((x + y) & 1) === 0 && BAYER[((cy + y) & 3) * 4 + ((cx + x) & 3)] < 8) put(B, cx + x, cy + y, glow[1]);
    }
  }

  // ---------- per-theme definitions ----------
  // each returns { sky: Buf(1 x BH or full), layers: [{c:canvas, f:parallaxX, yf:parallaxY, drift, off}], particles }
  const STYLES = {
    meadow() {
      const sky = gradient(['#3e9ae8', '#6cc0f4', '#a6e0ff', '#e0f6ff'], BW, BH);
      sun(sky, 470, 60, 16, '#fff8d0', ['#fff0a0', '#d8f2ff']);
      const clouds = mk();
      const r = J.rng(7);
      for (let i = 0; i < 7; i++) cloud(clouds, 40 + i * 92 + r() * 30, 40 + r() * 70, 40 + r() * 40, ['#b8d4f4', '#e4f0ff', '#ffffff']);
      const mtn = mk(); mountains(mtn, 215, ridge(3, 90, [1, 2, 3, 5, 8]), { mid: '#86a2dc', light: '#a6c0ec', dark: '#7290cc', edge: '#b8d0f4' }, { snow: 14, snowLine: 160 });
      const hills = mk(); mountains(hills, 255, (x) => ridge(11, 40, [2, 3, 6])(x) + 12, { mid: '#5aa89a', light: '#78c0a8', dark: '#4a9488', edge: '#8ad0b0' });
      for (let i = 0; i < 40; i++) { const x = (i * 53 + 17) % BW; tree(hills, x, Math.round(255 - ridge(11, 40, [2, 3, 6])(x) - 12) + 4, 16 + (i * 7 % 10), ['#3e7e72', '#4a9488', '#62ac98'], 'round'); }
      const near = mk(); const nf = (x) => ridge(19, 26, [3, 4, 7])(x) + 6;
      mountains(near, 300, nf, { mid: '#46a050', light: '#62bc5c', dark: '#3a8c48', edge: '#80d068' });
      for (let i = 0; i < 22; i++) { const x = (i * 97 + 31) % BW; tree(near, x, Math.round(300 - nf(x)) + 6, 30 + (i * 13 % 16), ['#2c6a3a', '#3a8a44', '#5cb050'], 'round'); }
      return { sky, layers: [{ B: clouds, f: 0.06, yf: 0.05, drift: 4 }, { B: mtn, f: 0.12, yf: 0.12 }, { B: hills, f: 0.25, yf: 0.22 }, { B: near, f: 0.45, yf: 0.35, off: 40 }], particles: 'pollen' };
    },
    forest() {
      const sky = gradient(['#1c4a52', '#3e8a7a', '#8acca0', '#d4f0b8'], BW, BH);
      const far = mk(); for (let i = 0; i < 26; i++) { const x = i * 25 + (i * 7 % 11); for (let y = 0; y < BH; y++) for (let k = 0; k < 5 + (i % 3) * 2; k++) putWrap(far, x + k, y, k === 0 ? '#3e7a6a' : '#2e6458'); }
      mountains(far, 320, ridge(5, 20, [3, 5]), { mid: '#2a5a4e', light: '#386c5c' });
      const mid = mk(); for (let i = 0; i < 12; i++) { const x = i * 55 + (i * 13 % 20); const w = 9 + (i % 4) * 3; for (let y = 0; y < BH; y++) for (let k = 0; k < w; k++) putWrap(mid, x + k, y, k < 2 ? '#2a5a44' : k > w - 3 ? '#14332a' : '#1e4636'); }
      for (let i = 0; i < 18; i++) circle(mid, i * 37, 10 + (i * 17 % 30), 22 + (i % 3) * 6, '#1a4030', null, '#2a5a40');
      const near = mk(); for (let i = 0; i < 16; i++) circle(near, i * 42 + 10, -4 + (i * 11 % 14), 20 + (i * 7 % 10), '#0f2a1e', null, '#1a3e2a');
      mountains(near, 330, ridge(23, 30, [4, 6, 9]), { mid: '#173a28', light: '#22503a' });
      return { sky, layers: [{ B: far, f: 0.15, yf: 0.1 }, { B: mid, f: 0.3, yf: 0.2 }, { B: near, f: 0.55, yf: 0.3, top: true }], particles: 'leaves', shafts: true };
    },
    cave() {
      const sky = gradient(['#07040f', '#120a24', '#1e1238', '#2a1a48'], BW, BH);
      const far = mk(); stalactites(far, 0, true, '#1a1236', '#221a46', 5, 60); stalactites(far, BH - 1, false, '#1a1236', '#221a46', 6, 70);
      const mid = mk(); const r = J.rng(9);
      for (let i = 0; i < 14; i++) {
        const x = Math.floor(r() * BW), base = 220 + Math.floor(r() * 90), h = 20 + Math.floor(r() * 40), col = r() < 0.5 ? ['#2a4a9a', '#4a7ad8', '#9ac8ff'] : ['#6a2a9a', '#a84ad8', '#f0a0ff'];
        for (let y = 0; y < h; y++) { const wdt = Math.max(1, Math.round((1 - y / h) * 5)); for (let k = -wdt; k <= wdt; k++) putWrap(mid, x + k, base - y, k < 0 ? col[2] : k === 0 ? col[1] : col[0]); }
        for (let y = -h * 0.6; y < 0; y++) { const wdt = Math.max(1, Math.round((1 + y / (h * 0.6)) * 3)); for (let k = -wdt; k <= wdt; k++) putWrap(mid, x + 7 + k, base + y, k < 0 ? col[2] : col[0]); }
      }
      stalactites(mid, 0, true, '#120a26', '#1a1236', 15, 40);
      const near = mk(); stalactites(near, 0, true, '#0a0614', '#120a22', 25, 50);
      return { sky, layers: [{ B: far, f: 0.12, yf: 0.1 }, { B: mid, f: 0.3, yf: 0.25 }, { B: near, f: 0.6, yf: 0.4, top: true }], particles: 'dust', glow: true };
    },
    desert() {
      const sky = gradient(['#ff8a4a', '#ffb468', '#ffd890', '#fff0c8'], BW, BH);
      sun(sky, 160, 80, 24, '#fffbe0', ['#fff0b0', '#ffe0a0']);
      const mesa = mk(); const mf = (x) => { const v = ridge(31, 60, [2, 3, 5])(x); return v > 10 ? 60 + (v - 10) * 0.2 : v * 0.8 + 20; };
      mountains(mesa, 230, mf, { mid: '#d07a5e', light: '#e69a74', dark: '#b8664e', edge: '#f4b088' }, { strata: 6 });
      const dunes = mk(); const df = ridge(37, 30, [2, 3, 4]); mountains(dunes, 270, (x) => df(x) + 10, { mid: '#e8a464', light: '#f6c27e', dark: '#d08c50', edge: '#ffd898' });
      castleSil(dunes, 330, 262 - Math.round(df(330)), 16, 40, '#c8844e', null); castleSil(dunes, 352, 262 - Math.round(df(352)), 30, 26, '#c8844e', null);
      const near = mk(); const nf = ridge(41, 22, [3, 5]); mountains(near, 310, (x) => nf(x) + 6, { mid: '#c8783e', light: '#e09452', dark: '#ae6634', edge: '#f2ac62' });
      for (let i = 0; i < 8; i++) { const x = i * 83 + 20; tree(near, x, Math.round(310 - nf(x) - 6) + 4, 26 + (i % 3) * 6, ['#7a8a3a'], 'cactus'); }
      return { sky, layers: [{ B: mesa, f: 0.12, yf: 0.1 }, { B: dunes, f: 0.25, yf: 0.2 }, { B: near, f: 0.45, yf: 0.35, off: 30 }], particles: 'sand', heat: true };
    },
    castle() {
      const sky = gradient(['#0a0618', '#1a1030', '#30204a', '#4a2a5a'], BW, BH);
      stars(sky, 160, 3, 200);
      sun(sky, 520, 60, 14, '#f4f0ff', ['#d8d0f0', '#4a3a70']);
      const mtn = mk(); mountains(mtn, 240, ridge(43, 80, [1, 2, 4, 7]), { mid: '#251a3c', light: '#30244c', edge: '#3c3060' });
      const tw = mk(); const r = J.rng(4);
      for (let i = 0; i < 9; i++) { const x = i * 72 + Math.floor(r() * 20); castleSil(tw, x, 320, 14 + Math.floor(r() * 12), 80 + Math.floor(r() * 90), '#1a1228', '#ffc85a'); }
      for (let x = 0; x < BW; x++) for (let y = 260; y < 320; y++) putWrap(tw, x, y, '#1a1228');
      const near = mk(); for (let x = 0; x < BW; x++) for (let y = 290; y < 320; y++) putWrap(near, x, y, '#0e0a16');
      for (let x = 0; x < BW; x += 12) for (let y = 282; y < 290; y++) for (let k = 0; k < 6; k++) putWrap(near, x + k, y, '#0e0a16');
      return { sky, layers: [{ B: mtn, f: 0.08, yf: 0.06 }, { B: tw, f: 0.2, yf: 0.15 }, { B: near, f: 0.5, yf: 0.3, off: 50 }], particles: 'embers' };
    },
    snow() {
      const sky = gradient(['#4a6ac8', '#7a9ae0', '#b4ccf2', '#eaf4ff'], BW, BH);
      const peaks = mk(); mountains(peaks, 240, ridge(47, 120, [1, 2, 3, 5, 9]), { mid: '#9ab2e4', light: '#c4d6f6', dark: '#8098d0', edge: '#e4eeff' }, { snow: 30, snowLine: 200 });
      const pines = mk(); const pf = ridge(53, 30, [2, 3, 5]);
      mountains(pines, 280, (x) => pf(x) + 10, { mid: '#d4e2fa', light: '#ffffff', dark: '#b8cbee' });
      for (let i = 0; i < 50; i++) { const x = (i * 41 + 7) % BW; tree(pines, x, Math.round(280 - pf(x) - 10) + 3, 18 + (i * 5 % 14), ['#2a4a6a', '#3a5e82', '#5a80a4', '#ffffff'], 'pine'); }
      const near = mk(); const nf = ridge(59, 18, [3, 5]); mountains(near, 312, (x) => nf(x) + 4, { mid: '#e8f0ff', light: '#ffffff', dark: '#c8d8f4', edge: '#ffffff' });
      return { sky, layers: [{ B: peaks, f: 0.1, yf: 0.08 }, { B: pines, f: 0.25, yf: 0.2 }, { B: near, f: 0.45, yf: 0.32, off: 30 }], particles: 'snow' };
    },
    beach() {
      const sky = gradient(['#2a7ae0', '#5ab0f4', '#9ad8ff', '#e0f6ff'], BW, BH);
      sun(sky, 120, 50, 15, '#fffbe0', ['#fff0b0', '#c8ecff']);
      const sea = mk(); const r = J.rng(8);
      for (let i = 0; i < 5; i++) cloud(sea, 60 + i * 130 + r() * 40, 60 + r() * 50, 50 + r() * 30, ['#b8d8f4', '#e8f4ff', '#ffffff']);
      for (let y = 200; y < BH; y++) for (let x = 0; x < BW; x++) { let c = y < 202 ? '#bfe8ff' : y < 230 ? '#3aa0e0' : '#2a8ad0'; if ((x * 7 + y * 13) % 41 === 0 && y > 203) c = '#a8e4ff'; putWrap(sea, x, y, c); }
      mountains(sea, 201, (x) => { const v = ridge(61, 30, [2, 5])(x); return v > 12 ? v : -50; }, { mid: '#4a9a8a', light: '#6ab89a' });
      const palms = mk(); for (let i = 0; i < 7; i++) { const x = i * 95 + 30; tree(palms, x, 300, 60 + (i % 3) * 14, ['#3a2a2a', '#2a8a5a'], 'palm'); }
      mountains(palms, 320, ridge(67, 12, [3, 4]), { mid: '#f0d08a', light: '#fff0b8', edge: '#fff4c8' });
      return { sky, layers: [{ B: sea, f: 0.08, yf: 0.08 }, { B: palms, f: 0.3, yf: 0.25, off: 30 }], particles: 'sparkle' };
    },
    sky() {
      const sky = gradient(['#2a2070', '#6a3a90', '#c45a92', '#f6906a', '#ffd48a'], BW, BH);
      sun(sky, 420, 230, 30, '#fff0c0', ['#ffd080', '#ffb070']);
      const bank = mk(); const r = J.rng(12);
      for (let i = 0; i < 10; i++) cloud(bank, i * 70 + r() * 20, 230 + r() * 40, 70 + r() * 40, ['#b05a8a', '#d47aa0', '#f4a8b8']);
      for (let x = 0; x < BW; x++) for (let y = 262; y < BH; y++) putWrap(bank, x, y, '#b05a8a');
      const isl = mk();
      for (let i = 0; i < 5; i++) {
        const cx = i * 130 + 40 + r() * 40, cy = 120 + r() * 90, w = 30 + r() * 40;
        for (let y = 0; y < w * 0.6; y++) { const ww = Math.round(w / 2 * (1 - y / (w * 0.6))); for (let k = -ww; k <= ww; k++) putWrap(isl, cx + k, cy + y, k < 0 ? '#8a4a8a' : '#6a3a76'); }
        for (let k = -w / 2; k <= w / 2; k++) { putWrap(isl, cx + k, cy - 1, '#5a9a6a'); putWrap(isl, cx + k, cy - 2, '#7ac078'); }
        if (i % 2 === 0) castleSil(isl, cx - 8, cy - 2, 14, 24 + r() * 20, '#6a3a76', '#ffd890');
      }
      const near = mk(); for (let i = 0; i < 7; i++) cloud(near, i * 95 + r() * 30, 300 + r() * 10, 80 + r() * 30, ['#e8a0c0', '#ffd0e0', '#fff4f8']);
      return { sky, layers: [{ B: bank, f: 0.06, yf: 0.05, drift: 2 }, { B: isl, f: 0.18, yf: 0.15 }, { B: near, f: 0.4, yf: 0.3, drift: 6, off: 40 }], particles: 'sparkle' };
    },
    factory() {
      const sky = gradient(['#140e1c', '#2a2032', '#4a3438', '#7a4a3a'], BW, BH);
      const far = mk(); const r = J.rng(14);
      for (let i = 0; i < 10; i++) { const x = i * 64 + r() * 20, h = 80 + r() * 100, w = 10 + r() * 8; for (let y = 0; y < h; y++) for (let k = 0; k < w; k++) putWrap(far, x + k, 320 - y, '#2a2434'); for (let k = -2; k < w + 2; k++) putWrap(far, x + k, 320 - h, '#3a3244'); }
      for (let x = 0; x < BW; x++) for (let y = 270; y < BH; y++) putWrap(far, x, y, '#2a2434');
      const mid = mk(); for (let i = 0; i < 8; i++) gear(mid, i * 84 + 30, 120 + (i * 37 % 120), 14 + (i % 3) * 8, '#3a3a50', true);
      for (let x = 0; x < BW; x++) { for (let k = 0; k < 6; k++) putWrap(mid, x, 90 + k, k === 0 ? '#4a4a64' : '#34344a'); }
      const near = mk(); for (let x = 0; x < BW; x += 48) for (let y = 0; y < BH; y++) for (let k = 0; k < 6; k++) putWrap(near, x + k, y, k === 0 ? '#2a2a3a' : '#1a1a26');
      for (let x = 0; x < BW; x++) for (let k = 0; k < 8; k++) putWrap(near, x, 20 + k, (x + k) % 12 < 2 ? '#2a2a3a' : '#1a1a26');
      return { sky, layers: [{ B: far, f: 0.1, yf: 0.08 }, { B: mid, f: 0.25, yf: 0.2, spin: true }, { B: near, f: 0.6, yf: 0.4, top: true }], particles: 'sparks' };
    },
    lava() {
      const sky = gradient(['#12020a', '#3a0812', '#7a1a14', '#c8461a'], BW, BH);
      const vol = mk(); const vf = (x) => { const d = Math.abs(((x - 320) / BW) * 2); return Math.max(0, 150 - d * 260) + ridge(71, 20, [3, 6])(x); };
      mountains(vol, 300, vf, { mid: '#2a0a10', light: '#3a1018', edge: '#5a1a1a' });
      for (let y = 0; y < 140; y++) { const x = 320 + Math.round(Math.sin(y * 0.15) * 4); putWrap(vol, x, 152 + y, '#ff7a2a'); putWrap(vol, x + 1, 152 + y, '#ffb040'); }
      for (let k = -12; k < 12; k++) putWrap(vol, 320 + k, 150, '#ffb040');
      const spires = mk(); const r = J.rng(17);
      for (let i = 0; i < 12; i++) { const x = i * 55 + r() * 20, h = 60 + r() * 120, w = 8 + r() * 10; for (let y = 0; y < h; y++) { const ww = Math.round(w * (1 - y / h * 0.7)); for (let k = -ww; k <= ww; k++) putWrap(spires, x + k, 320 - y, k < -ww / 2 ? '#2e1018' : '#1e0a0e'); } }
      return { sky, layers: [{ B: vol, f: 0.08, yf: 0.06 }, { B: spires, f: 0.25, yf: 0.2, off: 20 }], particles: 'embers', glowFloor: true };
    },
    underground() {
      const sky = gradient(['#0c0608', '#1a0e10', '#24141a'], BW, BH);
      const far = mk(); stalactites(far, 0, true, '#2a1618', '#341e20', 33, 40);
      return { sky, layers: [{ B: far, f: 0.2, yf: 0.15, top: true }], particles: 'dust' };
    },
  };

  const cache = {};
  J.bg = {
    get(style) {
      if (cache[style]) return cache[style];
      const def = (STYLES[style] || STYLES.meadow)();
      const out = { sky: toCanvas(def.sky), layers: def.layers.map((l) => Object.assign({}, l, { c: toCanvas(l.B), B: null })), particles: def.particles, shafts: def.shafts, glow: def.glow, heat: def.heat, glowFloor: def.glowFloor };
      cache[style] = out;
      return out;
    },
    // draw backgrounds for camera (cx, cy); camMaxY = bottom-most camera y in this room
    draw(ctx, style, cx, cy, camMaxY, t) {
      const bg = J.bg.get(style);
      const vw = J.view.w, vh = J.view.h;
      // sky: anchored so its bottom meets the view bottom, slight vertical parallax
      const skyY = Math.round(Math.min(0, vh - BH + (camMaxY - cy) * 0.03));
      ctx.drawImage(bg.sky, 0, 0, BW, BH, 0, skyY, Math.max(vw, BW), BH);
      if (vw > BW) ctx.drawImage(bg.sky, 0, BH - 1, BW, 1, 0, skyY + BH, vw, vh);
      if (skyY + BH < vh) { ctx.drawImage(bg.sky, 0, BH - 1, BW, 1, 0, skyY + BH, vw, vh - (skyY + BH)); }
      for (const L of bg.layers) {
        const ox = Math.round(((cx * L.f + (L.drift ? t * L.drift : 0)) % BW + BW) % BW);
        let y;
        if (L.top) y = Math.round(-(cy * L.yf) % 40) - 20 + Math.round((camMaxY - cy) * 0);
        else y = Math.round(vh - BH + (L.off || 0) + (camMaxY - cy) * L.yf);
        if (L.top) y = Math.round(Math.min(0, -10 - (camMaxY - cy) * 0.0));
        for (let x = -ox; x < vw; x += BW) ctx.drawImage(L.c, x, y);
        if (!L.top && y + BH < vh) { // extend the bottom colour of near layers
          ctx.drawImage(L.c, 0, BH - 1, BW, 1, 0, y + BH, vw, vh - y - BH);
        }
      }
    },
  };
})();
