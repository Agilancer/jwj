/* Drawing the world, Jamie, enemies, effects and the HUD. */
(function (L) {
'use strict';
const T = 16, TI = L.TI, G = L.G, W = L.W, H = L.H;
const art = L.art = { bgs: {} };
L.loadArt = function () {
  art.tiles = L.buildTiles(); art.pick = L.buildPickups(); art.en = L.buildEnemies();
  art.shroom = [0, 1].map(c => L.mk(14, 14, g => { const cols = c ? L.R.pink : L.R.teal; g.rect(6, 6, 3, 8, L.R.white[2]); g.rect(6, 6, 1, 8, L.R.white[3]); g.ell(7.5, 6, 6.5, 5, cols); g.set(4, 4, cols[4]); g.set(5, 3, cols[4]); g.set(10, 5, cols[3]); g.set(8, 2, cols[4]); }).canvas());
  art.heart = [0, 1, 2].map(i => L.mk(9, 8, g => { const c = i === 0 ? L.R.red : i === 1 ? L.R.gray : L.R.red; const pts = [[0, 2], [1, 1], [2, 0], [3, 0], [4, 1], [4, 1], [5, 0], [6, 0], [7, 1], [8, 2]]; g.ell(2.5, 2.6, 2.7, 2.6, i === 1 ? [L.C('#3a3350'), L.C('#4a4262'), L.C('#5a5276')] : c); g.ell(6.5, 2.6, 2.7, 2.6, i === 1 ? [L.C('#3a3350'), L.C('#4a4262'), L.C('#5a5276')] : c); L.polyFill(g, [[0, 3.5], [9, 3.5], [4.5, 8]], i === 1 ? [L.C('#3a3350'), L.C('#4a4262'), L.C('#5a5276')] : c); if (i !== 1) g.set(2, 1, L.R.white[3]); }).canvas());
  art.bubble = {};
  art.vig = (function () { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); const g = x.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, W * 0.62); g.addColorStop(0, 'rgba(10,5,25,0)'); g.addColorStop(1, 'rgba(10,5,25,0.38)'); x.fillStyle = g; x.fillRect(0, 0, W, H); return c; })();
  art.scratch = document.createElement('canvas'); art.scratch.width = 64; art.scratch.height = 64;
  art.dark = document.createElement('canvas'); art.dark.width = W; art.dark.height = H; art.lights = {};
};
L.bgFor = function (theme) { return art.bgs[theme] || (art.bgs[theme] = L.buildBG(theme)); };
function lightMask(r, tint) {
  const key = r + (tint || ''); if (art.lights[key]) return art.lights[key];
  const c = document.createElement('canvas'); c.width = c.height = r * 2; const x = c.getContext('2d'); const id = x.createImageData(r * 2, r * 2); const d = id.data;
  for (let j = 0; j < r * 2; j++) for (let i = 0; i < r * 2; i++) {
    const dd = Math.hypot(i + 0.5 - r, j + 0.5 - r) / r; if (dd >= 1) continue;
    let a = 1 - dd; a = a * a * (3 - 2 * a); const q = a * 5; let b = Math.floor(q), f = q - b; if (L.bayer(i, j) < f) b++; a = Math.min(1, b / 5);
    const o = (j * r * 2 + i) * 4; d[o] = 255; d[o + 1] = 255; d[o + 2] = 255; d[o + 3] = a * 255;
  }
  x.putImageData(id, 0, 0); return art.lights[key] = c;
}
const NB = (x, y) => { const t = G.tile(x, y); return t === 1 || t === 14 || t === 12 || (t >= 8 && t <= 11) || t === 3 || t === 4 || t === 5; };
const TER = (x, y) => { const t = G.tile(x, y); return t === 1 || t === 14; };
function drawTile(ctx, tx, ty, theme, cx, cy) {
  const t = G.w.g[ty * G.w.w + tx]; if (!t) return;
  const px = tx * T - cx, py = ty * T - cy, A = art.tiles, v = ((tx * 7 + ty * 13) % 3 + 3) % 3, lan = G.p.timers.lantern > 0;
  const bump = G.w.bump[tx + ',' + ty]; let oy = 0; if (bump) oy = -Math.sin(bump / 8 * Math.PI) * 5;
  switch (t) {
    case 1: case 14: {
      const mask = (TER(tx, ty - 1) ? 1 : 0) | (TER(tx + 1, ty) ? 2 : 0) | (TER(tx, ty + 1) ? 4 : 0) | (TER(tx - 1, ty) ? 8 : 0);
      const m = tx <= 0 ? mask | 8 : mask;
      if (t === 14 && lan) ctx.globalAlpha = 0.55 + Math.sin(G.t * 0.1) * 0.12;
      ctx.drawImage(A.solid[theme][m][v], px, py); ctx.globalAlpha = 1;
      if (t === 1 && !(mask & 4) && (theme === 'cave' || theme === 'citadel') && ty < 10 && ty > 0) {   // stalactite teeth under ceilings
        const hh = L.hash(tx, ty, 3); const col = theme === 'cave' ? A.solidCol || null : null;
        const b = L.THEMES[theme].body; for (let i = 0; i < 3; i++) { const sx = px + 2 + i * 5 + (hh * 3 | 0), len = 3 + ((L.hash(tx, i, 9) * 7) | 0); for (let j = 0; j < len; j++) { const w = Math.max(1, 3 - j * 0.6 | 0); ctx.fillStyle = L.css(j < len - 1 ? b[2] : b[3]); ctx.fillRect(sx + (3 - w >> 1), py + T + j, w, 1); } }
      }
      break; }
    case 2: ctx.drawImage(A.oneway[theme][v], px, py); break;
    case 3: ctx.drawImage(A.brick[theme], px, py + oy); break;
    case 4: ctx.drawImage(A.q[(G.t >> 3) & 3], px, py + oy); break;
    case 5: ctx.drawImage(A.used, px, py + oy); break;
    case 6: if (lan) { ctx.globalAlpha = 0.4 + Math.sin(G.t * 0.15) * 0.2; ctx.drawImage(A.q[0], px, py); ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.fillRect(px + 7, py + 7, 2, 2); } break;
    case 7: ctx.drawImage(A.spikes[theme], px, py); break;
    case 8: ctx.drawImage(A.pipe.tl, px, py); break; case 9: ctx.drawImage(A.pipe.tr, px, py); break; case 10: ctx.drawImage(A.pipe.bl, px, py); break; case 11: ctx.drawImage(A.pipe.br, px, py); break;
    case 12: { const k = G.w.crumble[tx + ',' + ty]; ctx.drawImage(A.crumble[theme], px + (k ? (G.t % 4 < 2 ? -1 : 1) : 0), py); break; }
    case 13: ctx.drawImage(A.bridge, px, py); break;
  }
}
function pickJamie(p) {
  const speed = Math.min(1, Math.abs(p.vx) / 2.4), o = { big: p.big, ph: p.ph, t: G.t, speed, form: p.form, iron: p.gear.ironboots, springs: p.gear.springboots, wings: p.gear.wings, gloves: p.gear.gloves, feather: p.gear.feather, tiny: p.timers.tonic > 0, face: p.face };
  let pose = 'idle', f = 0;
  if (p.dead) pose = 'dead';
  else if (G.state === 'ending') { pose = 'win'; f = (G.t >> 4) & 1; }
  else if (p.clear) { if (p.clear < 40 && p.poleX !== undefined) pose = 'wall'; else if (!p.ground) pose = 'fall'; else pose = 'run'; }
  else if (p.hurtT > 0) pose = 'hurt';
  else if (p.pound) pose = 'pound';
  else if (p.wall) { pose = 'wall'; o.face = p.wall; }
  else if (p.gliding) pose = 'glide';
  else if (p.throwT > 0) pose = 'throw';
  else if (p.crouch) pose = 'crouch';
  else if (!p.ground) pose = p.flap > 8 ? 'jump' : p.vy < 0 ? 'jump' : 'fall';
  else if (p.skid) pose = 'skid';
  else if (Math.abs(p.vx) > 0.12) pose = Math.abs(p.vx) > 1.85 ? 'run' : 'walk';
  else { const c = p.anim % 240; f = c > 220 ? 2 : (p.anim >> 5) & 1; if (c > 100 && c < 108) f = 2; if (c > 160 && c < 200) f = 3; }
  o.pose = pose; o.f = f; return o;
}
function drawPlayer(ctx, p, cx, cy) {
  if (p.dead && G.deathT > 95) return;
  const o = pickJamie(p), img = L.jamieImg(o), B = L.JAMIE_BUF;
  // gale trail
  if (p.timers.sneakers > 0) for (let i = 0; i < p.trail.length; i += 2) { const q = p.trail[i]; ctx.globalAlpha = q.t / 30; const oo = Object.assign({}, o, { pose: 'run', f: 0 }); ctx.drawImage(L.jamieImg(oo), Math.round(q.x + p.w / 2) - B.cx - cx, Math.round(q.y + p.h) - B.floor - cy); } ctx.globalAlpha = 1;
  if (p.inv > 0 && p.timers.star <= 0 && (G.t >> 2) & 1 && !p.dead) return;
  const x = Math.round(p.x + p.w / 2) - B.cx - cx, y = Math.round(p.y + p.h) - B.floor - cy + (p.landT > 3 ? 0 : 0);
  let src = img, glow = null;
  if (p.timers.star > 0 && (p.timers.star > 110 || (G.t >> 2) & 1)) glow = 'hsl(' + (G.t * 14 % 360) + ',100%,62%)';
  if (glow) { const s = art.scratch; s.width = img.width; s.height = img.height; const sx = s.getContext('2d'); sx.imageSmoothingEnabled = false; sx.drawImage(img, 0, 0); sx.globalCompositeOperation = 'source-atop'; sx.globalAlpha = 0.6; sx.fillStyle = glow; sx.fillRect(0, 0, s.width, s.height); sx.globalAlpha = 1; sx.globalCompositeOperation = 'source-over'; src = s; ctx.drawImage(src, x, y); }
  else ctx.drawImage(src, x, y);
  // shield bubble
  if (p.shield) {
    const r = Math.ceil(Math.max(p.w, p.h) / 2) + 6, key = r; let b = art.bubble[key];
    if (!b) { const s = new L.Spr(r * 2 + 4, r * 2 + 4); for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const d = Math.hypot(i + 0.5 - s.w / 2, j + 0.5 - s.h / 2); if (d <= r && d > r - 1.6) s.set(i, j, L.pack(170, 225, 255, 200)); else if (d <= r) s.set(i, j, L.pack(150, 210, 250, 40 + (i + j < s.w * 0.7 ? 18 : 0))); } for (let k = 0; k < 4; k++) s.set(Math.round(s.w / 2 - r * 0.55) + k, Math.round(s.h / 2 - r * 0.62) + (k ? 1 : 0), L.pack(255, 255, 255, 230)); b = art.bubble[key] = s.canvas(); }
    ctx.drawImage(b, Math.round(p.x + p.w / 2 - b.width / 2 - cx), Math.round(p.y + p.h / 2 - b.height / 2 - cy + Math.sin(G.t * 0.1) * 1));
  }
}
function drawEnt(ctx, e, cx, cy) {
  const E = art.en, P = art.pick, x = Math.round(e.x - cx), y = Math.round(e.y - cy), t = G.t, k = e.k;
  if (x < -60 || x > W + 60 || y < -90 || y > H + 80) return;
  const dir = e.dir > 0 ? 'r' : 'l';
  const dfr = (obj, f, ex = 0, ey = 0, fl) => { const fr = obj.f ? obj.f[f % obj.f.length] : obj; const cv = fr[dir] || fr.l; ctx.drawImage(cv, Math.round(x + e.w / 2 - fr.w / 2 + ex), Math.round(y + e.h - fr.h + 1 + ey)); };
  const flip = (fn) => { if (e.dead && e.how === 'fling') { ctx.save(); ctx.translate(0, y * 2 + e.h); ctx.scale(1, -1); fn(); ctx.restore(); } else fn(); };
  switch (k) {
    case 'coin': { const f = ((t >> 3) + (e.x | 0)) & 3; ctx.drawImage(P.coin[f], x - 1, y - 1); break; }
    case 'petal': { const bob = Math.sin(t * 0.06 + 1) * 2; const gotten = (G.save.petals[G.lv.id] || [])[e.n]; ctx.globalAlpha = gotten ? 0.55 : 1; ctx.drawImage(P.petal[(t >> 4) & 3], x - 2, Math.round(y - 2 + bob)); ctx.globalAlpha = 1; if (((t >> 3) & 7) === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 12, y + 1 + bob, 2, 2); } break; }
    case 'power': { const bob = e.walker && e.emerge === 0 ? 0 : 0; const ic = P.icons[e.id]; const yy = y - 2 + (e.emerge ? 0 : 0);
      if (!e.emerge) { ctx.globalAlpha = 0.28 + Math.sin(t * 0.12) * 0.1; ctx.fillStyle = '#fff6b0'; for (let r = 0; r < 3; r++) { ctx.beginPath(); } ctx.globalAlpha = 1; const gl = lightMask(14, 'p'); ctx.globalAlpha = 0.35 + Math.sin(t * 0.1) * 0.12; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(gl, x + 7 - 14, y + 7 - 14); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
      ctx.save(); if (e.emerge) ctx.beginPath(), ctx.rect(x - 4, y - 24, 30, 24 + Math.min(16, 24 - e.emerge) * 0 + (24 - e.emerge) * 0.0 + 16 - (e.emerge * 16 / 24) + 4 - 0), ctx.clip(); ctx.drawImage(ic, x - 2, yy); ctx.restore(); break; }
    case 'sign': { ctx.fillStyle = L.css(L.R.brown[0]); ctx.fillRect(x + 7, y + 8, 2, 8); ctx.fillStyle = L.css(L.R.brown[2]); ctx.fillRect(x + 1, y + 1, 14, 9); ctx.fillStyle = L.css(L.R.brown[4]); ctx.fillRect(x + 1, y + 1, 14, 1); ctx.fillStyle = L.css(L.R.brown[0]); ctx.fillRect(x + 1, y + 9, 14, 1); ctx.fillStyle = L.css(L.R.white[3]); ctx.fillRect(x + 4, y + 4, 8, 1); ctx.fillRect(x + 4, y + 6, 5, 1); break; }
    case 'checkpoint': ctx.drawImage(E.checkpoint[e.on ? 1 : 0], x, y); if (e.on && (t >> 3 & 1)) { ctx.fillStyle = '#ffd0dc'; ctx.fillRect(x + 12, y + 8, 1, 1); } break;
    case 'goal': { // pole with gold ball and a flag that slides down
      const top = y, h = 9 * T; ctx.fillStyle = L.css(L.R.gray[1]); ctx.fillRect(x + 7, top, 3, h); ctx.fillStyle = L.css(L.R.gray[4]); ctx.fillRect(x + 7, top, 1, h); ctx.fillStyle = L.css(L.R.gray[3]); ctx.fillRect(x + 8, top, 1, h);
      ctx.drawImage(P.icons.clover.width ? art.en.spark[1] : art.en.spark[1], x + 4, top - 8); ctx.fillStyle = L.css(L.R.gold[3]); ctx.fillRect(x + 5, top - 4, 7, 5); ctx.fillStyle = L.css(L.R.gold[4]); ctx.fillRect(x + 6, top - 4, 3, 2);
      ctx.drawImage(E.flag[(t >> 3) & 3], x + 10, top + 4 + e.flagY); ctx.fillStyle = L.css(L.R.brown[2]); ctx.fillRect(x - 3, top + h - 6, 16, 6); ctx.fillStyle = L.css(L.R.brown[4]); ctx.fillRect(x - 3, top + h - 6, 16, 1); break; }
    case 'mplat': { for (let i = 0; i < e.w / T; i++) ctx.drawImage(i === 0 || i === e.w / T - 1 || true ? art.tiles.oneway[G.zone && G.zone.theme || G.lv.theme][1] : null, x + i * T, y - 1); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + 2, y + 7, e.w - 4, 1); break; }
    case 'spring': ctx.drawImage(art.tiles.spring[e.comp > 6 ? 2 : e.comp > 0 ? 1 : 0], x - 1, y - 6); break;
    case 'warp': break;
    case 'cannon': { ctx.drawImage(E.cannon[e.dir > 0 ? 'r' : 'l'], x + (e.recoil ? -e.dir * Math.min(2, e.recoil / 3) : 0), y); break; }
    case 'shroom': ctx.drawImage(art.shroom[e.c], x - 1 + 0, y - 2 + Math.sin(t * 0.05 + e.x) * 0.0 | 0); if ((t >> 4) % 6 === 0 && (e.x | 0) % 3 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 4, y + 1, 1, 1); } break;
    case 'captive': { const cg = E.cage[e.free ? 1 : 0], jm = L.jamieImg({ who: 'jamie', pose: e.free ? 'win' : 'idle', f: e.free ? (t >> 4) & 1 : (t >> 5) & 1, t, face: -1, ph: 0, speed: 0, big: true }); ctx.drawImage(jm, x + 8 - 22, y + 26 - 52); ctx.drawImage(cg.l, x + 8 - cg.w / 2, y + 28 - cg.h + 1); break; }
    case 'bossgate': break;
    case 'chomplet': flip(() => { if (e.dead && e.how === 'flat') ctx.drawImage(E.chomplet.flat[dir], x + e.w / 2 - 9, y + e.h - 5); else dfr(E.chomplet, (t >> 4) & 1); }); break;
    case 'snail': flip(() => { if (e.shell) ctx.drawImage(E.snail.shell[e.shellMove ? (t >> 2) & 1 : 0][dir], x - 1, y - 1 + 1); else dfr(E.snail, (t >> 4) & 1); }); break;
    case 'bee': flip(() => dfr(E.bee, (t >> 2) & 1)); break;
    case 'snap': { ctx.drawImage(E.snap.f[e.open ? 1 : 0].l, x + e.w / 2 - 9, y - 6); break; }
    case 'frog': flip(() => dfr(E.frog, e.ground ? 0 : 1)); break;
    case 'bat': flip(() => { if (e.hang) ctx.drawImage(E.bat.hang.l, x - 4, y - 2); else dfr(E.bat, (t >> 2) & 1, 0, 2); }); break;
    case 'spiky': flip(() => dfr(E.spiky, (t >> 4) & 1)); break;
    case 'gloop': flip(() => dfr(E.gloop, e.ground ? (t >> 5) & 1 : 1)); break;
    case 'spider': { ctx.fillStyle = 'rgba(210,200,240,0.7)'; ctx.fillRect(x + 4, Math.round(e.anchor - cy), 1, Math.round(e.y - e.anchor) + 2); flip(() => dfr(E.spider, (t >> 3) & 1, 2, 2)); break; }
    case 'wisp': { const fr = (e.shy ? E.wisp.shy : E.wisp.mad)[(t >> 4) & 1]; ctx.globalAlpha = e.shy ? 0.78 : 0.95; ctx.drawImage(fr[dir === 'r' ? 'r' : 'l'], x + e.w / 2 - fr.w / 2, y + e.h - fr.h + 2); ctx.globalAlpha = 1; break; }
    case 'slammer': ctx.drawImage(E.slammer.f[e.st === 'warn' || e.st === 'fall' ? 1 : 0].l, x - 1, y - 1); break;
    case 'boss': { const fr = (e.inv > 0 && (t >> 2) & 1 ? E.moth.hurt : E.moth.f)[e.st === 'stun' ? 1 : [0, 1, 2, 1][(t >> 3) & 3]]; ctx.save(); if (e.st === 'tele' && (t >> 1) & 1) ctx.globalAlpha = 0.7; ctx.drawImage(fr.l, Math.round(x + e.w / 2 - fr.w / 2), Math.round(y + e.h - fr.h + 12)); ctx.restore(); break; }
  }
  if (e.frozen > 0) { ctx.globalAlpha = 0.72; ctx.fillStyle = '#a4dcff'; ctx.fillRect(x - 1, y - 1, e.w + 2, e.h + 2); ctx.globalAlpha = 0.5; ctx.fillStyle = '#eafaff'; ctx.fillRect(x - 1, y - 1, e.w + 2, 2); ctx.fillRect(x - 1, y - 1, 2, e.h + 2); ctx.globalAlpha = 1; ctx.fillStyle = '#2c63a6'; ctx.fillRect(x - 1, y + e.h, e.w + 2, 1); }
}
function drawShots(ctx, cx, cy) {
  const E = art.en;
  for (const s of G.shots) {
    const x = Math.round(s.x - cx), y = Math.round(s.y - cy);
    if (s.k === 'fire') { ctx.drawImage(E.fire[(G.t >> 1) & 3], x - 6, y - 6); }
    else if (s.k === 'ice') ctx.drawImage(E.ice[(G.t >> 1) & 3], x - 6, y - 6);
    else if (s.k === 'boom') ctx.drawImage(E.boom[(G.t >> 1) & 3], x - 8, y - 8);
    else if (s.k === 'bomb') { ctx.drawImage(E.bombS, x - 6, y - 7); if (s.t > 40 && (s.t >> 2) & 1) { ctx.fillStyle = '#fff'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.globalAlpha = 0.6; ctx.fillStyle = '#ff9a34'; ctx.fillRect(x - 5, y - 5, 10, 10); ctx.globalAlpha = 1; } }
    else if (s.k === 'ball') ctx.drawImage(E.ball.l, x - 5, y - 5);
    else if (s.k === 'spore') { ctx.drawImage(E.spark[(G.t >> 2) % 3], x - 5, y - 5); ctx.globalAlpha = 0.5; ctx.fillStyle = '#ff9ad0'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.globalAlpha = 1; }
    else if (s.k === 'wave') { ctx.fillStyle = '#ffd0ff'; ctx.fillRect(x - 3, y - 7, 6, 10); ctx.fillStyle = '#ff8fb0'; ctx.fillRect(x - 2, y - 5, 4, 8); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y - 7, 2, 4); }
  }
}
function drawFx(ctx, cx, cy) {
  for (const f of G.fx) {
    const x = Math.round(f.x - cx), y = Math.round(f.y - cy);
    if (f.k === 'coinpop') { ctx.drawImage(art.pick.coin[(G.t >> 1) & 3], x - 6, y - 6); continue; }
    if (f.k === 'ring') { ctx.fillStyle = '#fff6dc'; ctx.fillRect(x - 2, y - 6 + f.t / 3, 4, 6 - f.t / 4); continue; }
    ctx.globalAlpha = Math.min(1, (f.life - f.t) / 10); ctx.fillStyle = f.c; ctx.fillRect(x, y, f.s, f.s);
  }
  ctx.globalAlpha = 1;
}
function darkness(ctx, cx, cy) {
  const lv = G.lv, z = G.zone || {}; if (!lv.dark || z.bonus) return;
  const d = art.dark, x = d.getContext('2d'), p = G.p;
  x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(3,1,14,' + lv.dark + ')'; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'destination-out';
  const lamp = (px, py, r, a) => { const m = lightMask(r); x.globalAlpha = a === undefined ? 1 : a; x.drawImage(m, Math.round(px - cx - r), Math.round(py - cy - r)); };
  const fl = 1 + Math.sin(G.t * 0.13) * 0.03;
  lamp(p.x + p.w / 2, p.y + p.h / 2, Math.round((p.timers.lantern > 0 ? 150 : p.timers.star > 0 ? 110 : 70) * fl));
  if (p.timers.lantern > 0) lamp(p.x + p.w / 2, p.y + p.h / 2, 90); else lamp(p.x + p.w / 2, p.y + p.h / 2, 34);
  for (const e of G.ents) { if (e.x + 80 < cx || e.x - 80 > cx + W) continue; if (e.k === 'shroom') lamp(e.x + 6, e.y + 6, 40); else if (e.k === 'checkpoint') lamp(e.x + 8, e.y + 8, e.on ? 46 : 22); else if (e.k === 'petal') lamp(e.x + 7, e.y + 7, 30); else if (e.k === 'power') lamp(e.x + 7, e.y + 7, 30); else if (e.k === 'goal') lamp(e.x + 8, e.y + 20, 70); }
  for (const s of G.shots) if (s.k === 'fire' || s.k === 'bomb' || s.k === 'ice' || s.k === 'spore') lamp(s.x, s.y, 26);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  ctx.drawImage(d, 0, 0);
  // warm / cool glow where the lights are
  ctx.globalCompositeOperation = 'lighter';
  const glow = (px, py, r, a, c) => { const m = lightMask(r); ctx.globalAlpha = a; ctx.drawImage(m, Math.round(px - cx - r), Math.round(py - cy - r)); };
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function hud(ctx) {
  const p = G.p, T_ = L.text;
  // hearts
  for (let i = 0; i < p.maxHearts; i++) ctx.drawImage(art.heart[i < p.hearts ? 0 : 1], 6 + i * 11, 5);
  // form box
  const fx = 6 + p.maxHearts * 11 + 3;
  if (p.form) { ctx.fillStyle = 'rgba(21,13,34,0.6)'; ctx.fillRect(fx, 2, 18, 18); ctx.drawImage(art.pick.icons[p.form], fx, 2); } else if (p.big) { }
  // coins + petals
  ctx.drawImage(art.pick.coin[(G.t >> 3) & 3], 5, 22); T_(ctx, 'x' + String(G.coins).padStart(2, '0'), 17, 24, '#fff6dc');
  for (let i = 0; i < 3; i++) { ctx.globalAlpha = G.petals && G.petals[i] ? 1 : 0.35; ctx.drawImage(art.pick.petal[0], 46 + i * 15, 19, 14, 14); } ctx.globalAlpha = 1;
  T_(ctx, 'LILY x' + Math.max(0, G.lives), 6, 37, '#cfe6ff', {});
  T_(ctx, String(G.score).padStart(7, '0'), W / 2, 5, '#fff6dc', { align: 'center' });
  // active power icons (right)
  let rx = W - 20, ry = 48;
  const tm = p.timers; const list = Object.keys(tm).filter(k => tm[k] > 0);
  list.forEach((k, i) => { const y = ry + i * 19; ctx.fillStyle = 'rgba(21,13,34,0.6)'; ctx.fillRect(rx - 1, y - 1, 18, 18); ctx.globalAlpha = tm[k] < 120 && (G.t >> 2) & 1 ? 0.4 : 1; ctx.drawImage(art.pick.icons[k], rx - 1, y - 1); ctx.globalAlpha = 1; const f = tm[k] / (L.POWERS[k].time || 600); ctx.fillStyle = '#150d22'; ctx.fillRect(rx, y + 15, 16, 2); ctx.fillStyle = '#ffd452'; ctx.fillRect(rx, y + 15, Math.ceil(16 * f), 2); });
  // gear (left under lives)
  let gx = 6; for (const k of Object.keys(p.gear)) { ctx.fillStyle = 'rgba(21,13,34,0.55)'; ctx.fillRect(gx, 49, 14, 14); ctx.drawImage(art.pick.icons[k], gx - 2, 46, 16, 16); gx += 15; }
  if (p.shield) { ctx.fillStyle = 'rgba(21,13,34,0.55)'; ctx.fillRect(gx, 49, 14, 14); ctx.drawImage(art.pick.icons.bubble, gx - 2, 46); }
  // boss bar
  if (G.boss && G.bossFight && !G.bossDone) { const b = G.boss; const w = 120, x = W / 2 - w / 2, y = H - 14; ctx.fillStyle = '#150d22'; ctx.fillRect(x - 2, y - 2, w + 4, 9); ctx.fillStyle = '#44101c'; ctx.fillRect(x, y, w, 5); ctx.fillStyle = '#ef5e4c'; ctx.fillRect(x, y, Math.max(0, w * b.hp / b.max), 5); ctx.fillStyle = '#ff9a72'; ctx.fillRect(x, y, Math.max(0, w * b.hp / b.max), 1); T_(ctx, 'QUEEN NOCTUA', W / 2, y - 10, '#ffd0dc', { align: 'center' }); }
}
function signText(ctx, cx, cy) {
  for (const e of G.ents) if (e.k === 'sign' && e.show) {
    const s = e.text.toUpperCase(), w = L.textW(s) + 12, x = Math.round(e.x + 8 - cx - w / 2), y = Math.round(e.y - cy - 20);
    const xx = L.clamp(x, 4, W - w - 4); ctx.fillStyle = '#150d22'; ctx.fillRect(xx - 1, y - 1, w + 2, 15); ctx.fillStyle = '#f4e6c8'; ctx.fillRect(xx, y, w, 13); ctx.fillStyle = '#d4b98a'; ctx.fillRect(xx, y + 12, w, 1); L.text(ctx, s, xx + 6, y + 3, '#3b2418', { shadow: false });
    ctx.fillStyle = '#150d22'; ctx.fillRect(Math.round(e.x + 8 - cx) - 2, y + 14, 5, 1); ctx.fillRect(Math.round(e.x + 8 - cx) - 1, y + 15, 3, 1);
  }
}
L.drawWorld = function (ctx) {
  const lv = G.lv, p = G.p, cam = G.cam, z = G.zone || {}, theme = z.theme || lv.theme;
  let cx = Math.round(cam.x), cy = Math.round(cam.y);
  if (G.shake > 0) { cx += Math.round((Math.random() - 0.5) * G.shake); cy += Math.round((Math.random() - 0.5) * G.shake); }
  L.drawBG(ctx, L.bgFor(theme), cx, cy, G.t);
  // pits fade into the dark
  { const px0 = Math.max(0, Math.floor(cx / T)), px1 = Math.min(G.w.w - 1, Math.floor((cx + W) / T)); for (let tx = px0; tx <= px1; tx++) if (!G.w.g[(G.w.h - 1) * G.w.w + tx] && !G.w.g[(G.w.h - 2) * G.w.w + tx]) { const gy = (G.w.h - 4) * T - cy, gh = H - gy; if (gh > 0) { const g = ctx.createLinearGradient(0, gy, 0, gy + 4 * T + 40); g.addColorStop(0, 'rgba(12,6,32,0)'); g.addColorStop(0.55, 'rgba(12,6,32,0.78)'); g.addColorStop(1, 'rgba(8,3,22,0.96)'); ctx.fillStyle = g; ctx.fillRect(tx * T - cx, gy, T, gh + 4); } } }
  // behind tiles
  for (const e of G.ents) if (e.k === 'snap' || e.k === 'shroom') drawEnt(ctx, e, cx, cy);
  const tx0 = Math.max(0, Math.floor(cx / T)), tx1 = Math.min(G.w.w - 1, Math.floor((cx + W) / T)), ty0 = Math.max(0, Math.floor(cy / T)), ty1 = Math.min(G.w.h - 1, Math.floor((cy + H) / T));
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) drawTile(ctx, tx, ty, L.zoneTheme(tx), cx, cy);
  for (const e of G.ents) { if (e.k === 'snap' || e.k === 'shroom' || e.k === 'power' || e.k === 'coin' || e.k === 'petal') continue; drawEnt(ctx, e, cx, cy); }
  for (const e of G.ents) if (e.k === 'coin' || e.k === 'petal' || e.k === 'power') drawEnt(ctx, e, cx, cy);
  drawPlayer(ctx, p, cx, cy);
  drawShots(ctx, cx, cy); drawFx(ctx, cx, cy);
  darkness(ctx, cx, cy);
  for (const o of G.pops) { const x = Math.round(o.x - cx), y = Math.round(o.y - cy - o.t * 0.5); L.text(ctx, o.text, x, y, o.col, { outline: true }); }
  signText(ctx, cx, cy);
  // vignette + flash
  ctx.drawImage(art.vig, 0, 0);
  if (G.flash > 0) { ctx.globalAlpha = Math.min(0.5, G.flash / 12); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (G.warp) { const w = G.warp; const a = w.ph === 'fade' ? Math.min(1, w.t < 6 ? w.t / 6 : (12 - w.t) / 6) : 0; ctx.globalAlpha = a; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  hud(ctx);
};
L.zoneTheme = function (tx) { const z = G.lv.zones; for (let i = 0; i < z.length; i++) if (tx >= z[i].x0 && tx <= z[i].x1) return z[i].theme || G.lv.theme; return G.lv.theme; };
})(window.LILY = window.LILY || {});
