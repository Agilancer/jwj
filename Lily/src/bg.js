/* Parallax backgrounds, baked per world at load. Pure pixel work: banded gradients with ordered dither, periodic hills, trees, crystals. */
(function (L) {
'use strict';
const S = L.Spr, C = L.C, R = L.R, BH = 264, PW = 512;
function hexMix(a, b, t) { return L.mix(a, b, t); }
function grad(s, stops, y0, y1, bands) {      // vertical gradient with dither between N bands
  const cols = stops.map(L.C);
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / (y1 - y0), seg = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(seg)), f = seg - i;
    for (let x = 0; x < s.w; x++) {
      const q = f * (bands || 6), b = Math.floor(q), fr = q - b, up = L.bayer(x, y) < fr ? 1 : 0;
      const m = (b + up) / (bands || 6);
      s.set(x, y, hexMix(stops[i], stops[i + 1], Math.min(1, m)));
    }
  }
}
function prof(w, comps) { const f = new Float32Array(w); for (let x = 0; x < w; x++) { let v = 0; for (const [a, n, ph] of comps) v += a * Math.sin(2 * Math.PI * n * x / w + ph); f[x] = v; } return f; }
function hills(s, o) {
  const h = prof(s.w, o.comps);
  for (let x = 0; x < s.w; x++) {
    const top = Math.round(o.base + h[x]);
    for (let y = Math.max(0, top); y < s.h; y++) {
      const d = y - top; let c;
      if (d === 0) c = o.edge; else {
        const t = Math.min(1, d / (o.fade || 60)), th = L.bayer(x, y) < ((t * 4) % 1) ? 1 : 0, band = Math.min(3, Math.floor(t * 4) + th);
        c = o.cols[Math.min(o.cols.length - 1, band)];
      }
      s.set(x, y, C(c));
    }
  }
  return h;
}
function surf(s, h, base, x) { x = ((x % s.w) + s.w) % s.w; return Math.round(base + h[x]); }
function pine(s, x, y, hgt, cols) {        // tapered pine on surface y
  const w = Math.max(3, Math.round(hgt * 0.42));
  for (let j = 0; j < hgt; j++) { const half = Math.round((j / hgt) * w) + (j % 3 === 0 ? 1 : 0), yy = y - hgt + j + 1; for (let i = -half; i <= half; i++) s.set(((x + i) % s.w + s.w) % s.w, yy, C(i < -half / 3 ? cols[2] : i > half / 2 ? cols[0] : cols[1])); }
  s.rect(x, y - 1, 1, 2, C('#2a1a1a'));
}
function roundTree(s, x, y, r, cols, trunk) {
  s.rect(((x) % s.w + s.w) % s.w, y - r, 1, r + 1, C(trunk || '#3a2a22')); s.rect(x + 1, y - r, 1, r + 1, C(trunk || '#3a2a22'));
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j * 1.0); if (d <= r + 0.3) { const l = (-(i + j) / (r * 2) + 0.5); s.set(((x + i) % s.w + s.w) % s.w, y - r * 2 + 1 + j + 2, C(l > 0.62 ? cols[2] : l > 0.32 ? cols[1] : cols[0])); } }
}
function cloudSpr(w, h, seed) {
  const rnd = L.rng(seed), s = new S(w, h), sh = ['#a9b9e6', '#d6e2ff', '#ffffff'].map(L.C);
  const n = 5 + (rnd() * 3 | 0);
  for (let k = 0; k < n; k++) { const cx = 10 + (w - 20) * (k / (n - 1)), r = 6 + rnd() * 7 + (k > 0 && k < n - 1 ? 4 : 0); s.ell(cx, h - r - 2 - (k % 2) * 3, r * 1.2, r, sh, { ly: -0.9 }); }
  for (let y = h - 6; y < h; y++) for (let x = 0; x < w; x++) if (s.get(x, y) >>> 24) s.set(x, y, sh[y > h - 3 ? 0 : 1]);
  for (let x = 0; x < w; x++) for (let y = h - 3; y < h; y++) s.set(x, y, 0);
  return s;
}
function layerCanvas(s) { return s.canvas(); }

L.buildBG = function (theme) {
  const layers = [];
  if (theme === 'meadow') {
    const sky = new S(PW, BH); grad(sky, ['#3a8fe8', '#62b4f4', '#9ad8fa', '#d6f2ff', '#fff2d0'], 0, 190, 8); for (let y = 190; y < BH; y++) for (let x = 0; x < PW; x++) sky.set(x, y, C('#fff2d0'));
    // sun + glow
    for (let y = 0; y < 120; y++) for (let x = 0; x < 200; x++) { const d = Math.hypot(x - 150, y - 46); if (d < 14) sky.set(x + 150, y, C(d < 11 ? '#fffbd8' : '#ffe898')); else if (d < 34 && L.bayer(x, y) > (d - 14) / 20) sky.set(x + 150, y, L.mix(sky.get(x + 150, y) ? '#9ad8fa' : '#9ad8fa', '#fff0b0', 0.45)); }
    layers.push({ c: layerCanvas(sky), f: 0, fy: 0.2, y: 0, repeat: false });
    const cl = [cloudSpr(86, 34, 3), cloudSpr(64, 28, 9), cloudSpr(110, 38, 21)];
    layers.push({ clouds: cl.map(c => c.canvas()), f: 0.06, drift: 0.05, y: 8, pos: [[10, 20], [170, 52], [300, 14], [440, 44], [90, 80]] });
    const far = new S(PW, BH); hills(far, { base: 138, comps: [[22, 2, 0.6], [9, 5, 2], [4, 11, 1]], edge: '#e8f0ff', cols: ['#9db5e6', '#8aa4de', '#7a94d2', '#6c86c6'], fade: 80 });
    // snow caps: lighter near peaks
    for (let x = 0; x < PW; x++) { let y = 0; while (y < BH && !(far.get(x, y) >>> 24)) y++; if (y < 118) for (let k = 0; k < 8 && y + k < BH; k++) if (L.bayer(x, y + k) > k / 8) far.set(x, y + k, C('#eef4ff')); }
    layers.push({ c: layerCanvas(far), f: 0.12, fy: 0.3, y: 0 });
    const mid = new S(PW, BH), hm = hills(mid, { base: 160, comps: [[10, 3, 1.2], [5, 7, 0.4], [2, 17, 2]], edge: '#9ee0b0', cols: ['#62b88a', '#52a87c', '#449870', '#388a68'], fade: 60 });
    const r1 = L.rng(5); for (let k = 0; k < 40; k++) { const x = Math.floor(r1() * PW); pine(mid, x, surf(mid, hm, 160, x) + 2, 9 + (r1() * 8 | 0), ['#2c7a5c', '#3a9a70', '#52b88a']); }
    layers.push({ c: layerCanvas(mid), f: 0.25, fy: 0.5, y: 0 });
    const near = new S(PW, BH), hn = hills(near, { base: 186, comps: [[9, 4, 2], [4, 9, 0.2], [2, 15, 1]], edge: '#b8ee6a', cols: ['#58b83e', '#4aa636', '#3c942f', '#2f8228'], fade: 70 });
    const r2 = L.rng(11); for (let k = 0; k < 26; k++) { const x = Math.floor(r2() * PW); const y = surf(near, hn, 186, x) + 3; if (r2() < 0.55) roundTree(near, x, y, 6 + (r2() * 4 | 0), ['#2a7a2c', '#3c9a38', '#66c24a'], '#4a2e22'); else pine(near, x, y, 16 + (r2() * 8 | 0), ['#1f6a34', '#2f8a3c', '#4aae4a']); }
    for (let k = 0; k < 60; k++) { const x = Math.floor(r2() * PW), y = surf(near, hn, 186, x) + 5; const col = ['#ff6a8a', '#ffe85a', '#ffffff', '#ff9ad0'][k % 4]; near.set(x, y + 2, C(col)); near.set(x, y + 3, C('#2f8228')); }
    layers.push({ c: layerCanvas(near), f: 0.45, fy: 0.7, y: 0 });
  } else if (theme === 'cave') {
    const sky = new S(PW, BH); grad(sky, ['#07041a', '#120a34', '#1c1248', '#241858'], 0, BH, 8);
    // stars of glow-spores
    const r = L.rng(2); for (let k = 0; k < 70; k++) { const x = r() * PW | 0, y = r() * 200 | 0; sky.set(x, y, C(['#5a4a9a', '#3a8a9a', '#8a5ab0'][k % 3])); }
    layers.push({ c: layerCanvas(sky), f: 0, fy: 0.1, y: 0 });
    const ceil = (cols, base, comps, f, fy, edge) => { const s = new S(PW, BH), h = prof(PW, comps); for (let x = 0; x < PW; x++) { const bot = Math.round(base + h[x] + Math.abs(Math.sin(x * 0.7)) * 0 + ((x * 7 + (x >> 2) * 13) % 11 > 8 ? 6 : 0)); for (let y = 0; y < bot; y++) { const d = bot - y; s.set(x, y, C(d < 2 ? edge : d < 9 ? cols[0] : L.bayer(x, y) < 0.5 ? cols[1] : cols[2])); } } layers.push({ c: layerCanvas(s), f, fy, y: 0 }); return s; };
    // far stalactites (jagged via tall thin spikes)
    const st = (seed, hmin, hmax, cols, f, fy, edge, n) => { const s = new S(PW, BH), rr = L.rng(seed); for (let k = 0; k < n; k++) { const x = (rr() * PW) | 0, hh = hmin + rr() * (hmax - hmin), w = 6 + rr() * 8; for (let y = 0; y < hh; y++) { const half = w * (1 - y / hh) / 2; for (let i = -Math.ceil(half); i <= half; i++) s.set((x + i + PW) % PW, y, C(i < -half / 3 ? cols[2] : i > half / 3 ? cols[0] : cols[1])); } } for (let x = 0; x < PW; x++) for (let y = 0; y < 14; y++) if (!(s.get(x, y) >>> 24)) s.set(x, y, C(cols[0])); layers.push({ c: layerCanvas(s), f, fy, y: 0 }); };
    st(4, 30, 70, ['#1a1240', '#261a58', '#34246e'], 0.15, 0.3, '#34246e', 26);
    // glowing crystals far
    const cr = new S(PW, BH), rc = L.rng(7); const hm = hills(cr, { base: 214, comps: [[10, 3, 0.3], [4, 8, 1]], edge: '#2a2058', cols: ['#1c1444', '#160e38', '#120a2c', '#0e0824'], fade: 50 });
    for (let k = 0; k < 20; k++) { const x = rc() * PW | 0, y = surf(cr, hm, 214, x); const cols = k % 2 ? ['#1a6a7a', '#38b8b0', '#a8f8e0'] : ['#6a2a8a', '#a860d8', '#e8c4ff']; for (let q = 0; q < 3; q++) { const hh = 10 + rc() * 22, xx = x + q * 4 - 4, lean = (q - 1) * 0.6; for (let j = 0; j < hh; j++) { const half = Math.max(0.5, 2.4 * (1 - j / hh)); for (let i = -Math.ceil(half); i <= half; i++) cr.set(((xx + i + Math.round(j * lean)) % PW + PW) % PW, y - j, C(i < 0 ? cols[2] : i < half / 2 ? cols[1] : cols[0])); } } }
    layers.push({ c: layerCanvas(cr), f: 0.3, fy: 0.5, y: 0, glow: true });
    // near mushrooms + ground rock
    const nr = new S(PW, BH), hn = hills(nr, { base: 232, comps: [[6, 4, 1], [3, 9, 2]], edge: '#3a2f70', cols: ['#241a4c', '#1c1440', '#160f34', '#110a2a'], fade: 40 });
    for (let k = 0; k < 14; k++) { const x = rc() * PW | 0, y = surf(nr, hn, 232, x) + 1, hh = 10 + (rc() * 14 | 0), rr = 5 + (rc() * 4 | 0); const cols = k % 2 ? ['#2a8a8a', '#58d0b8', '#c0fff0'] : ['#8a3a9a', '#d070d8', '#ffd0ff']; nr.rect(x - 1, y - hh, 3, hh, C('#c8b0d8')); nr.rect(x - 1, y - hh, 1, hh, C('#f0e0ff')); for (let j = -rr; j <= 0; j++) for (let i = -rr; i <= rr; i++) { if ((i * i) / (rr * rr) + (j * j) / (rr * rr * 0.55) <= 1) { const l = -(i + j * 1.4) / (rr * 2) + 0.5; nr.set(((x + i) % PW + PW) % PW, y - hh + j, C(l > 0.55 ? cols[2] : l > 0.25 ? cols[1] : cols[0])); } } }
    layers.push({ c: layerCanvas(nr), f: 0.5, fy: 0.7, y: 0, glow: true });
  } else {                                           // citadel at sunset
    const sky = new S(PW, BH); grad(sky, ['#1c1450', '#4a2a7e', '#a2427e', '#ee7a6a', '#ffc27a', '#ffe8a8'], 0, 210, 8); for (let y = 210; y < BH; y++) for (let x = 0; x < PW; x++) sky.set(x, y, C('#ffe8a8'));
    for (let y = 0; y < 200; y++) for (let x = 0; x < PW; x++) { const d = Math.hypot(x - 330, y - 150); if (d < 34) sky.set(x, y, C(d < 30 ? '#fffbe0' : '#ffe8a0')); else if (d < 70 && L.bayer(x, y) > (d - 34) / 36) sky.set(x, y, L.mix('#ee7a6a', '#ffd890', 0.5)); }
    const rs = L.rng(3); for (let k = 0; k < 40; k++) { const x = rs() * PW | 0, y = rs() * 80 | 0; sky.set(x, y, C(k % 4 ? '#8a7ac8' : '#e8e0ff')); }
    layers.push({ c: layerCanvas(sky), f: 0, fy: 0.2, y: 0 });
    const cl = [0, 1, 2].map(i => { const s = cloudSpr(100 + i * 20, 32, 40 + i); s.tint(c => { const r = L.rgb(c); return L.pack(Math.min(255, r[0] * 0.8 + 70), r[1] * 0.62 + 40, r[2] * 0.6 + 40); }); return s.canvas(); });
    layers.push({ clouds: cl, f: 0.07, drift: 0.08, y: 90, pos: [[0, 40], [140, 70], [260, 30], [380, 66]] });
    // floating isles
    const isl = new S(PW, BH), ri = L.rng(8);
    for (let k = 0; k < 6; k++) { const cx = 40 + k * 84 + (ri() * 30 | 0), cy = 70 + (ri() * 60 | 0), w = 26 + (ri() * 18 | 0); for (let i = -w; i <= w; i++) { const dep = Math.round((1 - Math.abs(i) / w) * (w * 0.5)); for (let j = 0; j < dep; j++) isl.set((cx + i + PW) % PW, cy + j, C(j < 2 ? '#a65a86' : L.bayer(i, j) < .5 ? '#6a3a74' : '#7a4880')); for (let j = -2; j < 0; j++) isl.set((cx + i + PW) % PW, cy + j, C('#c27a92')); } // tower
      const tw = 5 + (ri() * 3 | 0), th = 20 + (ri() * 22 | 0); isl.rect(cx - tw, cy - th, tw * 2, th, C('#5a3270')); isl.rect(cx - tw, cy - th, 2, th, C('#8a5090')); for (let m = 0; m < tw; m++) if (m % 2 == 0) isl.rect(cx - tw + m * 2, cy - th - 3, 2, 3, C('#5a3270')); isl.rect(cx - 1, cy - th + 6, 2, 4, C('#ffd890')); }
    layers.push({ c: layerCanvas(isl), f: 0.14, fy: 0.3, y: 0 });
    const mid = new S(PW, BH); const hm = hills(mid, { base: 196, comps: [[16, 2, 0.4], [6, 6, 1.3], [3, 14, 2]], edge: '#c8688a', cols: ['#8a3e76', '#6c2e68', '#552458', '#431c4a'], fade: 50 });
    // ruined arches silhouettes
    const rm = L.rng(31); for (let k = 0; k < 8; k++) { const x = 20 + k * 62 + (rm() * 20 | 0), y = surf(mid, hm, 196, x) + 4, hh = 40 + (rm() * 30 | 0); mid.rect(x - 4, y - hh, 7, hh, C('#4a2058')); mid.rect(x - 4, y - hh, 2, hh, C('#7a3a78')); mid.rect(x - 6, y - hh - 3, 11, 3, C('#6a3070')); if (k % 2) { for (let a = 0; a < 20; a++) { const yy = y - hh + 4 + Math.round(Math.sqrt(Math.max(0, 100 - (a - 10) * (a - 10)))) * -1 + 10; mid.set((x + 4 + a) % PW, y - hh + 2 + Math.round(Math.abs(a - 10) * 0.35), C('#4a2058')); } } }
    layers.push({ c: layerCanvas(mid), f: 0.3, fy: 0.5, y: 0 });
    const near = new S(PW, BH), hn = hills(near, { base: 232, comps: [[8, 3, 0.2], [3, 8, 1]], edge: '#5a2a66', cols: ['#341a48', '#2a1440', '#210f36', '#190b2c'], fade: 40 });
    for (let k = 0; k < 10; k++) { const x = 16 + k * 50 + (rm() * 20 | 0), y = surf(near, hn, 232, x) + 3, hh = 30 + (rm() * 40 | 0); near.rect(x - 3, y - hh, 6, hh, C('#2a1440')); near.rect(x - 3, y - hh, 1, hh, C('#5a2a66')); near.rect(x - 4, y - hh - 2, 8, 2, C('#3a1c52')); if (k % 3 === 0) { near.set(x, y - hh - 4, C('#ffd890')); } }
    layers.push({ c: layerCanvas(near), f: 0.5, fy: 0.7, y: 0 });
  }
  return layers;
};
L.drawBG = function (ctx, layers, camX, camY, t) {
  for (const l of layers) {
    const fy = l.fy === undefined ? 0.3 : l.fy, oy = Math.round(-camY * fy + (l.y || 0)) - (l.clouds ? 0 : 0);
    if (l.clouds) {
      for (let i = 0; i < l.pos.length; i++) { const cv = l.clouds[i % l.clouds.length]; const span = PW + 120; let x = ((l.pos[i][0] - camX * l.f - t * l.drift * 0.3 * (1 + (i % 3) * 0.4)) % span + span) % span - 60; ctx.drawImage(cv, Math.round(x), Math.round(l.pos[i][1] + oy)); if (x > PW - 100) ctx.drawImage(cv, Math.round(x - span), Math.round(l.pos[i][1] + oy)); }
      continue;
    }
    if (l.f === 0) { ctx.drawImage(l.c, 0, oy); continue; }
    const off = Math.floor(camX * l.f) % PW, x0 = -off;
    ctx.drawImage(l.c, x0, oy); ctx.drawImage(l.c, x0 + PW, oy);
    if (L.W > x0 + PW * 2) ctx.drawImage(l.c, x0 + PW * 2, oy);
  }
};
})(window.LILY = window.LILY || {});
