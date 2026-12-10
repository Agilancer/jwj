'use strict';
/* Final boss: The Demon Lord Velscour (level 40, the Obsidian Throne).
   Three stages in one room, 18 hit points in all (a stomp deals 2, an ability hit 1, a returned light orb 2):
     1  THE LORD        18..13  teleport slashes, hellfire pillars, shadow-orb fans, imps; punish: blade stuck
     2  THE WINGS       12..7   the floor falls into lava; dives, meteors, a sweeping beam; punish: light-orb tennis
     3  THE TRUE DEMON   6..0   a colossus: two hands (slam, sweep), mouth laser, doom rain; punish: the crown gem
   Every stage change is a checkpoint (level.checkpoint.velStage): a retry skips the intro and resumes there.
   The body is a puppet: sprites from art_bosses4.js for head/torso/sword, while the cape,
   wings and arms are drawn live (verlet chain + scanline polygons) so they move smoothly. */
(() => {
  const TS = J.TILE, A = J.art, { T } = J.tiles;
  const alive = (p) => p.state !== 'dead' && p.state !== 'win' && p.state !== 'door';
  const snd = (n) => J.audio.play(n);
  const TAU = Math.PI * 2;
  // black / crimson / gold: blackened steel, crimson cape and hellfire, gold trim (matches J.VEL_PAL)
  const C = { o: '#140a0e', capeD: '#4e0c22', cape: '#981832', capeL: '#de3048', armD: '#121012', arm: '#2a2427', armL: '#463e42', armH: '#7a6e70', gold: '#d8962a',
    wing: '#3e0c18', wingL: '#701a28', wingD: '#22080e', bone: '#e0cdb4', dark: '#0e0508', sh1: '#2a060c', sh2: '#8a1222', sh3: '#e8382a', sh4: '#ffc890', acc: '#ffb040' };
  const HP = 18, FLOOR = { 1: 12, 2: 6, 3: 0 }; // hit points; each stage ends at its floor

  // ---------------- pixel-clean drawing helpers ----------------
  const XS = new Float32Array(32);
  function fillPoly(ctx, pts) {
    let y0 = 1e9, y1 = -1e9;
    for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    y0 = Math.floor(y0); y1 = Math.ceil(y1);
    for (let y = y0; y < y1; y++) {
      const sy = y + 0.5; let n = 0;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const a = pts[i], b = pts[j];
        if ((a[1] > sy) !== (b[1] > sy) && n < 32) XS[n++] = a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
      }
      for (let i = 1; i < n; i++) { const v = XS[i]; let k = i - 1; while (k >= 0 && XS[k] > v) { XS[k + 1] = XS[k]; k--; } XS[k + 1] = v; }
      for (let i = 0; i + 1 < n; i += 2) { const a = Math.round(XS[i]), b = Math.round(XS[i + 1]); if (b > a) ctx.fillRect(a, y, b - a, 1); }
    }
  }
  function pxLine(ctx, x0, y0, x1, y1, w = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), o = w >> 1;
    if (n === 0) { ctx.fillRect(x0 - o, y0 - o, w, w); return; }
    for (let k = 0; k <= n; k++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * k) / n) - o, Math.round(y0 + ((y1 - y0) * k) / n) - o, w, w);
  }
  function polyLine(ctx, pts, close, w = 1) { for (let i = 0; i + 1 < pts.length; i++) pxLine(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w); if (close) pxLine(ctx, pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], w); }
  // a soft-looking orb built from hard discs
  function orb(ctx, x, y, r, cols) { for (let i = 0; i < cols.length; i++) { const rr = Math.round(r * (1 - i / cols.length)); if (rr < 1 && i) break; ctx.fillStyle = cols[i]; J.pxDisc(ctx, x, y, Math.max(1, rr)); } }
  // flat pixel ellipse outline (floor rings under telegraphs); runs are filled so the rim never breaks
  function pxEllipse(ctx, x, y, rx, ry) {
    x = Math.round(x); y = Math.round(y); rx = Math.max(1, Math.round(rx));
    let prev = -1;
    for (let dy = -ry; dy <= 0; dy++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / ((ry + 0.5) * (ry + 0.5)))));
      for (const yy of dy === 0 ? [y] : [y + dy, y - dy]) {
        if (prev < 0) ctx.fillRect(x - w, yy, 2 * w + 1, 1);
        else if (w > prev) { ctx.fillRect(x - w, yy, w - prev, 1); ctx.fillRect(x + prev + 1, yy, w - prev, 1); }
        else { ctx.fillRect(x - w, yy, 1, 1); ctx.fillRect(x + w, yy, 1, 1); }
      }
      prev = w;
    }
  }
  // additive translucent column (telegraph light), drawn in whole-pixel rects
  function glowCol(ctx, x, y0, y1, w, color, a) {
    if (a <= 0 || y1 <= y0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = color;
    ctx.fillRect(Math.round(x - w / 2), Math.round(y0), Math.round(w), Math.round(y1 - y0)); ctx.restore();
  }
  // tongue of dark flame: stacked jittering rects (pixel fire)
  function flame(ctx, x, y, w, h, t, seed, cols) {
    for (let i = 0; i < cols.length; i++) {
      const ww = w * (1 - i * 0.28), hh = h * (1 - i * 0.22);
      ctx.fillStyle = cols[i];
      for (let yy = 0; yy < hh; yy += 2) {
        const k = yy / hh, wob = Math.sin(t * 0.35 + yy * 0.3 + seed) * 2 * k + Math.sin(t * 0.21 + yy * 0.17 + seed * 2) * 1.5 * k;
        const lw = Math.max(1, Math.round(ww * (1 - k * k) * (0.8 + 0.2 * Math.sin(t * 0.5 + yy + seed))));
        ctx.fillRect(Math.round(x - lw / 2 + wob), Math.round(y - yy - 2), lw, 2);
      }
    }
  }
  const SHADOW = [C.sh1, C.sh2, C.sh3, C.sh4];

  // =====================================================================================
  //  THE PUPPET
  // =====================================================================================
  // h = sword hand, sw = sword angle (0 = forward, PI/2 = down), o = casting hand, hd = head offset, f = face; all facing right, relative to the hem
  const POSES = {
    idle: { h: [-13, -22], sw: 0.5, o: [20, -28], hd: [0, 0], f: 'smirk', palm: 1 },
    sit: { h: [-14, -24], sw: 1.45, o: [14, -34], hd: [1, 2], f: 'smirk' },
    rise: { h: [-20, -30], sw: 2.3, o: [22, -34], hd: [0, -1], f: 'laugh', palm: 1 },
    cast: { h: [-14, -20], sw: 2.5, o: [20, -50], hd: [1, -1], f: 'fury', palm: 1 },
    raise: { h: [-6, -58], sw: -1.45, o: [18, -32], hd: [0, -1], f: 'laugh', palm: 1 },
    windup: { h: [-20, -50], sw: -2.5, o: [16, -30], hd: [2, 0], f: 'fury', k: 0.4 },
    slash: { h: [10, -22], sw: 0.55, o: [-4, -34], hd: [4, 2], f: 'fury', k: 0.6 },
    overhead: { h: [-2, -60], sw: -1.57, o: [2, -58], hd: [0, 1], f: 'fury', k: 0.4 },
    stab: { h: [6, -34], sw: 1.5, o: [8, -32], hd: [3, 3], f: 'fury', k: 0.7 },
    stuck: { h: [8, -30], sw: 1.5, o: [10, -27], hd: [4, 4], f: 'dizzy', k: 0.5 },
    laugh: { h: [-18, -26], sw: 2.2, o: [20, -34], hd: [0, -2], f: 'laugh' },
    hurt: { h: [-20, -40], sw: -2.6, o: [20, -44], hd: [-2, -1], f: 'hurt', k: 0.5 },
    kneel: { h: [-10, -18], sw: 0.2, o: [10, -30], hd: [3, 5], f: 'fury' },
    spread: { h: [-22, -44], sw: -2.2, o: [22, -46], hd: [0, -2], f: 'laugh', k: 0.4 },
    aim: { h: [12, -30], sw: 0.62, o: [18, -34], hd: [3, 1], f: 'fury' },
    dive: { h: [14, -26], sw: 0.75, o: [-10, -36], hd: [4, 3], f: 'fury', k: 0.5 },
    downed: { h: [-12, -16], sw: 0.05, o: [14, -18], hd: [3, 7], f: 'dizzy', k: 0.4 },
  };
  const CAPE_N = 8, CAPE_SEG = 7, CAPE_W = [16, 24, 30, 36, 40, 44, 46, 46];
  class Rig {
    constructor() { this.pose = 'idle'; this.hx = -13; this.hy = -22; this.sw = 0.5; this.ox = 20; this.oy = -28; this.hdx = 0; this.hdy = 0; this.face = 'smirk'; this.palm = 1; this.wing = 0; this.wingT = 0; this.t = 0; this.cape = null; this.faceOv = null; this.flapSpeed = 0.16; }
    set(name, snap) { if (!POSES[name]) return; this.pose = name; if (snap) this.apply(1); }
    apply(k) {
      const P = POSES[this.pose];
      this.hx += (P.h[0] - this.hx) * k; this.hy += (P.h[1] - this.hy) * k; this.ox += (P.o[0] - this.ox) * k; this.oy += (P.o[1] - this.oy) * k;
      this.hdx += (P.hd[0] - this.hdx) * k; this.hdy += (P.hd[1] - this.hdy) * k;
      let d = P.sw - this.sw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; this.sw += d * k;
      this.face = P.f; this.palm = P.palm ? 1 : 0;
    }
    // wx, wy: world position of the hem centre; d: facing
    step(wx, wy, d, wind = 0) {
      this.t++;
      this.apply(POSES[this.pose].k || 0.2);
      this.wing += (this.wingT - this.wing) * 0.12;
      const ax = wx - d * 3, ay = wy - 42;
      if (!this.cape || Math.hypot(this.cape[0].x - ax, this.cape[0].y - ay) > 46) { this.cape = []; for (let i = 0; i < CAPE_N; i++) this.cape.push({ x: ax - d * i * 1.5, y: ay + i * CAPE_SEG, px: ax - d * i * 1.5, py: ay + i * CAPE_SEG }); }
      const c = this.cape; c[0].x = ax; c[0].y = ay;
      for (let i = 1; i < CAPE_N; i++) {
        const p = c[i], vx = (p.x - p.px) * 0.88, vy = (p.y - p.py) * 0.88;
        p.px = p.x; p.py = p.y;
        p.x += vx - d * 0.13 + wind + Math.sin(this.t * 0.09 - i * 0.7) * 0.16 * (i / CAPE_N); p.y += vy + 0.3;
      }
      for (let it = 0; it < 3; it++) for (let i = 1; i < CAPE_N; i++) {
        const a = c[i - 1], b = c[i], dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy) || 1, k = (dd - CAPE_SEG) / dd;
        if (i === 1) { b.x -= dx * k; b.y -= dy * k; } else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; }
      }
    }
    swordTip(X, Y, d, len = 48) { return [X + d * (this.hx + Math.cos(this.sw) * len), Y + this.hy + Math.sin(this.sw) * len]; }
    palmPos(X, Y, d) { return [X + d * this.ox, Y + this.oy]; }
    // X, Y: screen position of the hem centre; ox, oy: world -> screen offset for the cape chain
    draw(ctx, X, Y, d, o = {}) {
      const sil = o.sil, col = (c) => sil || c, flip = d < 0, t = this.t;
      const spr = (n, x, y) => A.draw(ctx, n, Math.round(x), Math.round(y), sil ? { flip, sil } : { flip });
      X = Math.round(X); Y = Math.round(Y);
      // ---- wings ----
      if (this.wing > 0.03) {
        const f = Math.sin(t * this.flapSpeed), s = this.wing;
        for (const sg of [d, -d]) this.drawWing(ctx, X - d * 2 + sg * 5, Y - 40, sg, s, f, col, sg === d);
      }
      // ---- cape ----
      if (this.cape && !o.noCape) {
        const c = this.cape, cx = o.cx || 0, cy = o.cy || 0, Lp = [], Rp = [];
        for (let i = 0; i < CAPE_N; i++) {
          const a = c[Math.max(0, i - 1)], b = c[Math.min(CAPE_N - 1, i + 1)];
          let dx = b.x - a.x, dy = b.y - a.y; const dd = Math.hypot(dx, dy) || 1; dx /= dd; dy /= dd;
          const hw = (CAPE_W[i] / 2) * (0.5 + 0.5 * Math.abs(dy)), px = c[i].x - cx, py = c[i].y - cy; // seen edge-on when it streams sideways
          Lp.push([px - dy * hw, py + dx * hw]); Rp.push([px + dy * hw, py - dx * hw]);
        }
        const l = Lp[CAPE_N - 1], r = Rp[CAPE_N - 1], a = c[CAPE_N - 2], b = c[CAPE_N - 1];
        let tx = b.x - a.x, ty = b.y - a.y; const td = Math.hypot(tx, ty) || 1; tx /= td; ty /= td;
        const hem = [];
        for (let i = 1; i < 8; i++) { const k = i / 8, e = i % 2 ? 6 : 0; hem.push([l[0] + (r[0] - l[0]) * k + tx * e, l[1] + (r[1] - l[1]) * k + ty * e]); }
        const outline = Lp.concat(hem, Rp.slice().reverse());
        ctx.fillStyle = col(C.cape); fillPoly(ctx, outline);
        if (!sil) {
          const strip = (k0, k1, c2) => { const P = []; for (let i = 0; i < CAPE_N; i++) P.push([Lp[i][0] + (Rp[i][0] - Lp[i][0]) * k0, Lp[i][1] + (Rp[i][1] - Lp[i][1]) * k0]); for (let i = CAPE_N - 1; i >= 0; i--) P.push([Lp[i][0] + (Rp[i][0] - Lp[i][0]) * k1, Lp[i][1] + (Rp[i][1] - Lp[i][1]) * k1]); ctx.fillStyle = c2; fillPoly(ctx, P); };
          const w = Math.sin(t * 0.05) * 0.04;
          strip(0, 0.16 + w, C.capeD); strip(0.36 + w, 0.44 + w, C.capeD); strip(0.44 + w, 0.56 + w, C.capeL); strip(0.84 - w, 1, C.capeD); strip(0.7 - w, 0.76 - w, C.capeL);
          ctx.fillStyle = C.gold; polyLine(ctx, [l].concat(hem, [r]), false, 1);
        }
        ctx.fillStyle = col(C.o); polyLine(ctx, outline, true, 1);
      }
      // ---- joints ----
      const sn = [X - d * 11, Y - 40], sf = [X + d * 11, Y - 40];
      const hn = [X + d * this.hx, Y + this.hy], hf = [X + d * this.ox, Y + this.oy];
      const elbow = (s, h, bend) => {
        let dx = h[0] - s[0], dy = h[1] - s[1], dd = Math.hypot(dx, dy) || 1; const L = 11;
        if (dd > L * 2 - 0.5) { h[0] = s[0] + (dx / dd) * (L * 2 - 0.5); h[1] = s[1] + (dy / dd) * (L * 2 - 0.5); dx = h[0] - s[0]; dy = h[1] - s[1]; dd = L * 2 - 0.5; }
        const m = Math.sqrt(Math.max(0, L * L - (dd / 2) * (dd / 2)));
        return [s[0] + dx / 2 - (dy / dd) * m * bend, s[1] + dy / 2 + (dx / dd) * m * bend];
      };
      const arm = (s, h, bend, dark) => {
        const e = elbow(s, h, bend);
        ctx.fillStyle = col(C.o); pxLine(ctx, s[0], s[1], e[0], e[1], 7); pxLine(ctx, e[0], e[1], h[0], h[1], 6);
        ctx.fillStyle = col(dark ? C.armD : C.arm); pxLine(ctx, s[0], s[1], e[0], e[1], 5); pxLine(ctx, e[0], e[1], h[0], h[1], 4);
        if (!sil) { ctx.fillStyle = dark ? C.arm : C.armL; pxLine(ctx, s[0], s[1] - 1, e[0], e[1] - 1, 2); pxLine(ctx, e[0], e[1] - 1, h[0], h[1] - 1, 2); ctx.fillStyle = C.gold; ctx.fillRect(Math.round(e[0]) - 1, Math.round(e[1]) - 1, 2, 2); }
      };
      // far arm + casting hand (behind the torso)
      arm(sf, hf, d, true);
      spr(this.palm ? 'vel_palm' : 'vel_fist', hf[0], hf[1]);
      // torso and head
      spr('vel_body', X, Y + (o.bodyDy || 0));
      const bob = Math.round(Math.sin(t * 0.07) * 0.8);
      spr('vel_head_' + (this.faceOv || this.face), X + d * (2 + this.hdx), Y - 43 + this.hdy + bob);
      // sword, then the sword arm over it
      if (!o.noSword) {
        const k = ((Math.round((this.sw / TAU) * 24) % 24) + 24) % 24;
        if (o.swordClipY !== undefined) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, o.swordClipY); ctx.clip(); spr('vel_sword' + k, hn[0], hn[1]); ctx.restore(); } else spr('vel_sword' + k, hn[0], hn[1]);
      }
      arm(sn, hn, -d, false);
      spr('vel_pauldron', sn[0] - d, sn[1] - 1);
      spr('vel_fist', hn[0], hn[1]);
      // a tongue of shadow flame in the open palm
      if (this.palm && !sil && !o.noFlame) flame(ctx, hf[0], hf[1] - 3, 7, 9 + Math.sin(t * 0.2) * 2, t, 1, [C.sh2, C.sh3, C.sh4]);
    }
    drawWing(ctx, ax, ay, sg, s, f, col, far) {
      const e = [ax + sg * 13 * s, ay - 15 * s - 4 * f * s];
      const w = [e[0] + sg * 22 * s, e[1] - 9 * s + 13 * f * s];
      const t1 = [w[0] + sg * 24 * s, w[1] + 14 * s + 16 * f * s];
      const t2 = [w[0] + sg * 6 * s, w[1] + 38 * s + 6 * f * s];
      const t3 = [e[0] - sg * 2 * s, e[1] + 40 * s];
      const mid = (a, b, c, k) => [(a[0] + b[0]) / 2 + (c[0] - (a[0] + b[0]) / 2) * k, (a[1] + b[1]) / 2 + (c[1] - (a[1] + b[1]) / 2) * k];
      const P = [[ax, ay], e, w, t1, mid(t1, t2, w, 0.42), t2, mid(t2, t3, e, 0.4), t3, mid(t3, [ax, ay + 14], e, 0.3), [ax, ay + 14]];
      ctx.fillStyle = col(far ? C.wingD : C.wing); fillPoly(ctx, P);
      if (col(1) === 1) { // not a silhouette: membrane sheen
        ctx.fillStyle = far ? C.wing : C.wingL;
        fillPoly(ctx, [w, t1, mid(t1, t2, w, 0.42), mid(w, mid(t1, t2, w, 0.42), w, 0)]);
        fillPoly(ctx, [e, mid(t2, t3, e, 0.4), t3, mid(e, t3, e, 0)]);
      }
      ctx.fillStyle = col(C.o); polyLine(ctx, P, true, 1);
      pxLine(ctx, w[0], w[1], t1[0], t1[1], 3); pxLine(ctx, w[0], w[1], t2[0], t2[1], 3); pxLine(ctx, e[0], e[1], t3[0], t3[1], 3);
      pxLine(ctx, ax, ay, e[0], e[1], 5); pxLine(ctx, e[0], e[1], w[0], w[1], 5);
      ctx.fillStyle = col(far ? C.armL : C.bone);
      pxLine(ctx, w[0], w[1], t1[0], t1[1], 1); pxLine(ctx, w[0], w[1], t2[0], t2[1], 1); pxLine(ctx, e[0], e[1], t3[0], t3[1], 1);
      pxLine(ctx, ax, ay, e[0], e[1], 3); pxLine(ctx, e[0], e[1], w[0], w[1], 3);
      ctx.fillStyle = col('#f0e0cc'); pxLine(ctx, w[0], w[1], w[0] + sg * 2, w[1] - 6 * s, 2); // thumb claw
    }
  }
  J.VelRig = Rig;

  // Animated Velscour for the title screen, the world map and the ending.
  // (x, y) = the hem (his feet), t = a frame counter, scale = whole-number zoom is best.
  // Optional o: { flip: true } faces him left, { wings: true } shows his wings, { pose: 'laugh' | 'cast' | 'raise' | 'kneel' | ... }.
  const cameos = {};
  J.velscourCameo = (ctx, x, y, t, scale = 1, o = {}) => {
    if (!A.defs.vel_body) return;
    const d = o.flip ? -1 : 1, key = d + (o.wings ? 'w' : '');
    let c = cameos[key];
    if (!c) { c = cameos[key] = { rig: new Rig(), t: -1 }; }
    const R = c.rig;
    R.set(POSES[o.pose] ? o.pose : 'idle'); R.wingT = o.wings ? 1 : 0; R.flapSpeed = 0.1;
    const steps = c.t < 0 || t < c.t ? 60 : Math.min(4, Math.round(t - c.t));
    for (let i = 0; i < steps; i++) R.step(0, 0, d);
    c.t = t;
    const bob = Math.round(Math.sin(t * 0.045) * 3);
    ctx.save(); ctx.translate(Math.round(x), Math.round(y) + bob * scale); if (scale !== 1) ctx.scale(scale, scale);
    R.draw(ctx, 0, 0, d, {});
    ctx.restore();
  };

  // =====================================================================================
  //  HAZARDS
  // =====================================================================================
  const hurtIf = (e, box) => { const p = e.p; if (alive(p) && J.overlap(box || e, p) && p.iframes === 0 && !(p.invincible > 0) && !(p.mega > 0)) p.hurt(box || e); };

  // slow shadow orb
  class ShadowOrb extends J.Ent {
    constructor(L, x, y, vx, vy, o = {}) { super(L, x - 5, y - 5, 10, 10); this.vx = vx; this.vy = vy; this.alwaysAwake = true; this.velFx = true; this.life = o.life || 420; this.light = 26; this.projectile = true; this.enemyShot = true; this.grow = 0; }
    update() {
      this.t++; this.x += this.vx; this.y += this.vy;
      const L = this.level, r = L.room;
      if (this.t > this.life || this.x < -20 || this.x > r.pxW + 20 || this.y < -30 || this.y > r.pxH + 20) { this.dead = true; return; }
      if (this.t > 6) hurtIf(this);
      if (this.t % 4 === 0) L.particles.add({ x: this.cx + J.rr(-2, 2), y: this.cy + J.rr(-2, 2), life: 16, color: J.pick([C.sh2, C.sh3]), size: 2, fade: true, shrink: true, glow: true });
    }
    pop() { this.dead = true; this.level.particles.burst(this.cx, this.cy, 8, { color: SHADOW, speed: 1.6, life: 18, size: 2, fade: true }); }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy), pu = this.t % 12 < 6 ? 1 : 0;
      ctx.fillStyle = C.o; J.pxDisc(ctx, X, Y, 7 + pu);
      orb(ctx, X, Y, 6 + pu, [C.sh2, C.sh3, C.sh4]);
      ctx.fillStyle = C.dark; J.pxDisc(ctx, X + (this.vx > 0 ? -1 : 1), Y, 2);
    }
  }

  // the light orb (stage 2's punish): bounce on it (or strike it with an ability) to send it back
  // at him; it hits him for 2. Enraged, he bats the first return back once (a rally): send it again.
  class LightOrb extends J.Ent {
    constructor(L, boss, x, y, dir, floorY) { super(L, x - 8, y - 8, 16, 16); this.boss = boss; this.dir = dir; this.floorY = floorY; this.alwaysAwake = true; this.velFx = true; this.enemy = true; this.light = 46; this.back = false; this.projectile = true; this.rallied = false; this.cruise = 1.15; }
    reflect() {
      if (this.back) return;
      this.back = true; this.t = 0; snd('kick'); snd('magic');
      this.level.hitstop(5); this.level.shake(3, 10);
      this.level.particles.burst(this.cx, this.cy, 18, { color: ['#ffffff', '#ffe27a', '#8ee0ff'], speed: 3, life: 26, size: 2, fade: true });
      this.level.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 4, r1: 26, life: 14, color: '#ffffff' });
    }
    hit() { if (this.back) return 'pass'; this.reflect(); return 'hit'; }
    hitByPower() { if (this.back) return false; this.reflect(); return true; }
    update() {
      this.t++;
      const L = this.level, p = this.p, b = this.boss;
      if (this.back) {
        if (b.dead || b.stage !== 2) { this.dead = true; return; }
        const dx = b.cx - this.cx, dy = b.cy - this.cy, d = Math.hypot(dx, dy) || 1, sp = Math.min(6.5, 2 + this.t * 0.3);
        this.x += (dx / d) * sp; this.y += (dy / d) * sp;
        if (this.t % 2 === 0) L.particles.add({ x: this.cx, y: this.cy, life: 18, color: J.pick(['#ffffff', '#ffe27a']), size: 3, fade: true, shrink: true, glow: true });
        if (d < 16) {
          if (b.rally(this)) { this.back = false; this.rallied = true; this.t = 0; this.dir = p.cx < this.cx ? -1 : 1; this.cruise = 1.6; return; }
          this.dead = true; b.orbHit(this);
        }
        return;
      }
      // sink to stomping height, then cruise along the floor
      const ty = this.floorY - 26 + Math.sin(this.t * 0.07) * 3;
      this.y += J.clamp(ty - this.cy, -1.3, 1.3);
      this.x += this.dir * (this.cy > this.floorY - 60 ? this.cruise : 0.5);
      if (this.x < -30 || this.x > L.room.pxW + 30) { this.dead = true; b.closeWindow('orb'); return; }
      if (alive(p) && J.overlap(this, p)) {
        if (p.vy > 0 && p.y + p.h - p.vy <= this.y + 9) { J.stompBounce(p, L, this.cx, this.y); this.reflect(); return; }
        hurtIf(this);
      }
      if (this.t % 5 === 0) L.particles.add({ x: this.cx + J.rr(-6, 6), y: this.cy + J.rr(-6, 6), vy: -0.3, life: 20, color: J.pick(['#ffffff', '#ffe27a']), size: 1, fade: true, glow: true });
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy), pu = Math.round(Math.sin(this.t * 0.25) * 1.2);
      ctx.fillStyle = C.o; J.pxDisc(ctx, X, Y, 10 + pu);
      orb(ctx, X, Y, 9 + pu, ['#ffb020', '#ffe27a', '#fff6c8', '#ffffff']);
      ctx.fillStyle = '#ffffff'; const a = this.t * 0.12;
      for (let i = 0; i < 4; i++) { const ax = Math.cos(a + i * Math.PI / 2), ay = Math.sin(a + i * Math.PI / 2); pxLine(ctx, X + ax * 11, Y + ay * 11, X + ax * 15, Y + ay * 15, 1); }
      if (!this.back && this.t % 40 < 26) { ctx.fillStyle = '#ffffff'; const by = Y - 18 - (this.t % 40 < 13 ? 1 : 0); ctx.fillRect(X - 3, by, 7, 2); ctx.fillRect(X - 2, by + 2, 5, 1); ctx.fillRect(X - 1, by + 3, 3, 1); ctx.fillRect(X, by + 4, 1, 1); } // "land here" arrow
    }
  }

  // sigil on the floor, then a pillar of dark flame
  class FlamePillar extends J.Ent {
    constructor(L, x, floorY, o = {}) {
      const w = o.w || 22, h = o.h || 150;
      super(L, x - w / 2, floorY - h, w, h);
      this.fy = floorY; this.warn = o.warn || 54; this.live = o.live || 30; this.alwaysAwake = true; this.velFx = true; this.seed = (x * 7) % 13; this.light = 0;
    }
    update() {
      this.t++;
      const L = this.level;
      if (this.t === 1 && !this.quiet) snd('tick');
      if (this.t < this.warn) { if (this.t % 6 === 0) L.particles.add({ x: this.cx + J.rr(-this.w / 2, this.w / 2), y: this.fy - 1, vy: -J.rr(0.4, 1.2), life: 20, color: J.pick([C.sh3, C.sh4, C.acc]), size: 1, fade: true, glow: true }); return; }
      if (this.t === this.warn) { if (!this.quiet) { snd('fire'); snd('whoosh'); L.shake(3, 10); } this.light = 60; }
      const k = this.t - this.warn;
      if (k > 2 && k < this.live - 6) hurtIf(this, { x: this.x + 3, y: this.y, w: this.w - 6, h: this.h });
      if (k % 3 === 0) L.particles.add({ x: this.cx + J.rr(-this.w / 2, this.w / 2), y: this.fy - J.rr(0, this.h * 0.8), vy: -J.rr(1, 2.5), life: 16, color: J.pick(SHADOW), size: 2, fade: true, glow: true });
      if (k > this.live) this.dead = true;
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.fy - cy), hw = this.w >> 1;
      if (this.t < this.warn) {
        const k = this.t / this.warn, fast = k > 0.7, on = this.t % (fast ? 4 : 8) < (fast ? 2 : 5);
        // a faint column of violet light shows the whole volume that will burn
        const gh = Math.round(this.h * Math.min(1, 0.25 + k));
        glowCol(ctx, X, Y - gh, Y, this.w - 2, '#c8301e', (0.1 + 0.16 * k) * (on ? 1 : 0.65));
        glowCol(ctx, X, Y - gh, Y, 2, C.acc, 0.22 * k);
        ctx.fillStyle = fast && on ? C.acc : C.sh3;
        for (let y = 10 - (this.t % 10); y < gh; y += 10) { ctx.fillRect(X - hw, Y - y - 2, 1, 3); ctx.fillRect(X + hw - 1, Y - y - 2, 1, 3); }
        // the sigil: a ring on the floor with a horned rune rising out of it
        const rx = hw + 3 + (fast ? 0 : Math.round((1 - k) * 4));
        ctx.fillStyle = C.o; pxEllipse(ctx, X, Y - 3, rx + 1, 3);
        ctx.fillStyle = on ? C.acc : C.sh2; pxEllipse(ctx, X, Y - 3, rx, 2);
        ctx.fillStyle = on ? '#ffffff' : C.sh3; ctx.fillRect(X - rx + 2, Y - 3, 2, 1); ctx.fillRect(X + rx - 3, Y - 3, 2, 1);
        const ry = Y - 10 - Math.round(k * 5);
        ctx.fillStyle = C.o; ctx.fillRect(X - 4, ry - 1, 9, 6);
        ctx.fillStyle = on ? '#ffffff' : C.sh4; // the horned crown of the Dominion
        ctx.fillRect(X - 3, ry, 1, 2); ctx.fillRect(X + 3, ry, 1, 2); ctx.fillRect(X, ry, 1, 1); ctx.fillRect(X - 3, ry + 2, 7, 1); ctx.fillRect(X - 2, ry + 3, 5, 1); ctx.fillRect(X, ry + 4, 1, 1);
        return;
      }
      const k = this.t - this.warn, grow = Math.min(1, k / 5), fade = Math.max(0, Math.min(1, (this.live - k) / 6));
      const h = this.h * grow, w = this.w * fade;
      ctx.fillStyle = C.sh1; ctx.fillRect(Math.round(X - w / 2 - 1), Math.round(Y - h), Math.round(w + 2), Math.round(h));
      flame(ctx, X, Y, w, h + 10, this.t * 2, this.seed, [C.sh2, C.sh3, C.sh4]);
      ctx.fillStyle = C.sh2; ctx.fillRect(Math.round(X - w / 2), Math.round(Y - h), Math.max(0, Math.round(w)), Math.round(h * 0.7));
      ctx.fillStyle = C.sh3; ctx.fillRect(Math.round(X - w / 4), Math.round(Y - h), Math.max(0, Math.round(w / 2)), Math.round(h * 0.85));
      ctx.fillStyle = C.sh4; ctx.fillRect(Math.round(X - w / 8), Math.round(Y - h), Math.max(0, Math.round(w / 4)), Math.round(h));
      flame(ctx, X, Y, w + 8, 16, this.t * 3, this.seed + 3, [C.sh3, C.sh4, '#ffffff']);
    }
  }

  // meteor with a ground marker
  class Meteor extends J.Ent {
    constructor(L, x, gy, warn = 56) { super(L, x - 8, -40, 16, 16); this.gx = x; this.gy = gy; this.warn = warn; this.alwaysAwake = true; this.velFx = true; this.light = 40; this.y = gy - 300; }
    update() {
      this.t++;
      const L = this.level;
      if (this.t === 1) snd('tick');
      if (this.t < this.warn - 44) return;
      this.y += 6.6; this.x = this.gx - 8 + (this.gy - this.cy) * 0.18; // slanted fall
      if (this.t % 2 === 0) L.particles.add({ x: this.cx + J.rr(-4, 4), y: this.cy - 6, vy: -0.5, life: 16, color: J.pick(['#ffd860', '#ff7a1e', C.sh3]), size: 3, fade: true, shrink: true, glow: true });
      hurtIf(this);
      if (this.cy >= this.gy - 6) {
        this.dead = true; snd('boom'); snd('thud'); L.shake(3, 10);
        hurtIf(this, { x: this.gx - 13, y: this.gy - 20, w: 26, h: 22 });
        L.particles.burst(this.gx, this.gy - 4, 16, { color: ['#ffffff', '#ffd860', '#ff7a1e', C.sh3], speed: 3.4, angle: -Math.PI / 2, spread: 2.6, g: 0.15, life: 28, size: 2, fade: true, glow: true });
        L.particles.add({ type: 'ring', x: this.gx, y: this.gy - 4, r0: 4, r1: 22, life: 12, color: '#ffd860' });
      }
    }
    draw(ctx, cx, cy) {
      const gx = Math.round(this.gx - cx), gy = Math.round(this.gy - cy);
      const k = Math.min(1, this.t / this.warn), on = this.t % (k > 0.6 ? 4 : 8) < (k > 0.6 ? 2 : 5);
      // target ring closing in on the impact point, and the slanted path the rock will take
      const r = Math.round(18 - 8 * k);
      if (this.t < this.warn - 44 || this.cy < this.gy - 70) for (let i = 1; i < 9; i++) { const yy = gy - 8 - i * 12; ctx.fillStyle = on ? '#ffd860' : '#ff7a1e'; if (i * 12 < 30 + 90 * k) ctx.fillRect(Math.round(gx + (i * 12 + 8) * 0.18) - 1, yy, 2, 4); }
      glowCol(ctx, gx, gy - 24, gy, 2 * r, '#ff7a1e', 0.08 + 0.14 * k);
      ctx.fillStyle = C.o; pxEllipse(ctx, gx, gy - 2, r + 1, 3);
      ctx.fillStyle = on ? '#ffd860' : '#ff5a2a'; pxEllipse(ctx, gx, gy - 2, r, 2);
      ctx.fillStyle = on ? '#ffffff' : '#ffd860'; ctx.fillRect(gx - 3, gy - 2, 7, 1); ctx.fillRect(gx, gy - 5, 1, 5);
      if (this.t < this.warn - 44) return;
      const X = Math.round(this.cx - cx), Y = Math.round(this.cy - cy);
      flame(ctx, X + 3, Y + 2, 14, 30, this.t * 2, 2, ['#ff5a2a', '#ffb040', '#ffe27a']);
      ctx.fillStyle = C.o; J.pxDisc(ctx, X, Y, 8);
      orb(ctx, X, Y, 7, ['#3c1226', '#6a1c30', '#a2303a']);
      ctx.fillStyle = '#ff7a1e'; ctx.fillRect(X - 3, Y - 1, 2, 2); ctx.fillRect(X + 1, Y + 2, 3, 1); ctx.fillStyle = '#ffd860'; ctx.fillRect(X - 1, Y + 3, 2, 2);
    }
  }

  // floor-hugging wave of shadow fire (jump it)
  class DarkWave extends J.Ent {
    constructor(L, x, fy, dir, sp = 2.3) { super(L, x - 7, fy - 18, 14, 18); this.dir = dir; this.sp = sp; this.alwaysAwake = true; this.velFx = true; this.light = 30; }
    update() {
      this.t++; this.x += this.dir * this.sp;
      const L = this.level;
      if (this.x < TS - 4 || this.x + this.w > L.room.pxW - TS + 4 || this.t > 300) { this.dead = true; L.particles.burst(this.cx, this.cy, 8, { color: SHADOW, speed: 2, life: 16, size: 2, fade: true }); return; }
      hurtIf(this, { x: this.x + 2, y: this.y + 4, w: this.w - 4, h: this.h - 4 });
      if (this.t % 3 === 0) L.particles.add({ x: this.cx - this.dir * 6, y: this.y + this.h - J.rr(0, 10), vy: -0.8, life: 14, color: J.pick(SHADOW), size: 2, fade: true, glow: true });
    }
    draw(ctx, cx, cy) {
      const X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy);
      flame(ctx, X - this.dir * 5, Y, 12, 14, this.t * 2, 5, [C.sh1, C.sh2]);
      flame(ctx, X, Y, 16, 24, this.t * 2, 1, [C.sh2, C.sh3, C.sh4]);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 3, Y - 3, 6, 2);
    }
  }

  // lava that fills the collapsed floor in stage 2: a touch costs a heart and throws Jamie back up
  // the heat over a pit: an ordered-dither falloff, rendered once per pit width (drawn additively)
  const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const heatCache = {};
  function heatGlow(w) {
    if (heatCache[w]) return heatCache[w];
    const H = 30, c = J.makeCanvas(w + 16, H), x = c.ctx, cols = ['#ff7a1e', '#e04a14', '#a02a10'];
    for (let y = 0; y < H; y++) for (let px = 0; px < w + 16; px++) {
      const edge = Math.min(1, Math.min(px, w + 15 - px) / 8), k = Math.pow(1 - y / H, 1.7) * (0.35 + 0.65 * edge);
      if (k * 16 <= BAYER4[(y & 3) * 4 + (px & 3)] + 0.5) continue;
      x.fillStyle = cols[y < 6 ? 0 : y < 16 ? 1 : 2]; x.fillRect(px, H - 1 - y, 1, 1);
    }
    return (heatCache[w] = c);
  }
  class LavaPits extends J.Ent {
    constructor(L, pits, floorY) { super(L, 0, floorY, L.room.pxW, 16); this.pits = pits; this.alwaysAwake = true; this.light = 0; this.layer = 'front'; }
    update() {
      this.t++;
      const p = this.p, L = this.level;
      for (const [a, b] of this.pits) {
        const x0 = a * TS, x1 = (b + 1) * TS;
        if (this.t % 14 === 0) L.particles.add({ x: J.rr(x0 + 3, x1 - 3), y: this.y + 8, vy: -J.rr(0.6, 1.6), life: 34, color: J.pick(['#ffd860', '#ff7a1e', '#ff4a1a']), size: 2, fade: true, glow: true });
        if (alive(p) && p.cx > x0 - 2 && p.cx < x1 + 2 && p.y + p.h > this.y + 7) {
          if (p.iframes === 0 && !(p.invincible > 0)) p.hurt({ x: p.cx - p.facing, w: 0 });
          if (alive(p)) { p.vy = -7.4; p.onGround = false; p.y = Math.min(p.y, this.y + 7 - p.h); snd('splash'); snd('fire'); }
          L.particles.burst(p.cx, this.y + 6, 12, { color: ['#ffd860', '#ff7a1e', '#ffffff'], speed: 3, angle: -Math.PI / 2, spread: 1.6, g: 0.2, life: 26, size: 2, glow: true });
        }
      }
    }
    draw(ctx, cx, cy) {
      const Y = Math.round(this.y - cy), t = this.level.t, rise = Math.min(1, this.t / 40);
      for (const [a, b] of this.pits) {
        const x0 = a * TS - cx, w = (b - a + 1) * TS, top = Y + 16 - Math.round(12 * rise);
        ctx.fillStyle = '#d0380e'; ctx.fillRect(x0, top + 2, w, Y + 16 - top - 2);
        ctx.fillStyle = '#8a1408'; ctx.fillRect(x0, Y + 12, w, 4);
        for (let px = 0; px < w; px++) {
          const wx = a * TS + px, h = Math.round(Math.sin(wx * 0.35 + t * 0.08) * 1.5 + Math.sin(wx * 0.13 - t * 0.05));
          ctx.fillStyle = '#ff7a1e'; ctx.fillRect(x0 + px, top + 1 + h, 1, 2);
          ctx.fillStyle = '#ffd860'; ctx.fillRect(x0 + px, top + h, 1, 1);
        }
        const g = heatGlow(w);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.34 + 0.06 * Math.sin(t * 0.09 + a) * rise;
        ctx.drawImage(g, x0 - 8, top + 1 - g.height); ctx.restore();
      }
    }
  }

  // the colossus' arms: shoulder -> elbow -> wrist, two tapered segments kept dark so the hands stay the hazard
  const ARM_Q = [[0, 0], [0, 0], [0, 0], [0, 0]], EMB = ['#ffd860', '#ff7a1e', '#8a2410'];
  function armQuad(ax, ay, bx, by, wa, wb, oa, ob, ext) { // quad around a->b, widths wa/wb, shifted oa/ob along the up-normal
    let dx = bx - ax, dy = by - ay; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    let nx = -dy, ny = dx; if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
    const a0 = ax - dx * ext, a1 = ay - dy * ext, b0 = bx + dx * ext, b1 = by + dy * ext, Q = ARM_Q;
    Q[0][0] = a0 + nx * (oa + wa / 2); Q[0][1] = a1 + ny * (oa + wa / 2); Q[1][0] = b0 + nx * (ob + wb / 2); Q[1][1] = b1 + ny * (ob + wb / 2);
    Q[2][0] = b0 + nx * (ob - wb / 2); Q[2][1] = b1 + ny * (ob - wb / 2); Q[3][0] = a0 + nx * (oa - wa / 2); Q[3][1] = a1 + ny * (oa - wa / 2);
    return Q;
  }
  function armSeg(ctx, ax, ay, bx, by, wa, wb, sil) {
    ctx.fillStyle = sil || '#2a1631'; fillPoly(ctx, armQuad(ax, ay, bx, by, wa + 2, wb + 2, 0, 0, 1));
    ctx.fillStyle = sil || '#44121a'; fillPoly(ctx, armQuad(ax, ay, bx, by, wa, wb, 0, 0, 0));
    if (sil) return;
    ctx.fillStyle = '#26090f'; fillPoly(ctx, armQuad(ax, ay, bx, by, wa * 0.45, wb * 0.45, -wa * 0.28, -wb * 0.28, 0)); // underside
    ctx.fillStyle = '#6e2024'; fillPoly(ctx, armQuad(ax, ay, bx, by, wa * 0.3, wb * 0.3, wa * 0.22, wb * 0.22, 0)); // lit top
    ctx.fillStyle = '#a84432'; fillPoly(ctx, armQuad(ax, ay, bx, by, 1.2, 1.2, wa / 2 - 1, wb / 2 - 1, 0));
    ctx.fillStyle = '#8a2410'; fillPoly(ctx, armQuad(ax, ay, bx, by, 1.2, 1.2, 1 - wa / 2, 1 - wb / 2, 0)); // ember backlight
  }
  function demonArm(ctx, sx, sy, wx, wy, side, sil, t) {
    const dx = wx - sx, dy = wy - sy, d = Math.hypot(dx, dy) || 1, L = Math.max(62, d / 2 + 12), m = Math.sqrt(Math.max(0, L * L - (d * d) / 4));
    let px = -dy / d, py = dx / d;
    const lowHand = wy > sy - 30, pref = (x, y) => x * side + y * (lowHand ? -1.6 : 0.5); // elbow out and down, or up and over when the hand is low
    if (pref(px, py) < pref(-px, -py)) { px = -px; py = -py; }
    const ex = sx + dx / 2 + px * m, ey = sy + dy / 2 + py * m;
    armSeg(ctx, sx, sy, ex, ey, 30, 23, sil);
    ctx.fillStyle = sil || '#2a1631'; J.pxDisc(ctx, ex, ey, 13);
    ctx.fillStyle = sil || '#44121a'; J.pxDisc(ctx, ex, ey, 12);
    armSeg(ctx, ex, ey, wx, wy, 23, 17, sil);
    if (sil) return;
    ctx.fillStyle = '#6e2024'; J.pxDisc(ctx, ex - 1, ey - 5, 5);
    for (let k = 1; k < 4; k++) { // ember cracks pulsing down the forearm
      ctx.fillStyle = EMB[(k + 3 - ((t >> 3) % 3)) % 3];
      const qx = Math.round(ex + ((wx - ex) * k) / 4.5), qy = Math.round(ey + ((wy - ey) * k) / 4.5);
      ctx.fillRect(qx - 1, qy, 3, 1); ctx.fillRect(qx + (k & 1 ? 1 : -2), qy + 1, 2, 1);
    }
  }

  // throne (stage 1) and the demon's looming torso (stage 3); drawn behind the terrain
  class Backdrop extends J.Ent {
    constructor(L, boss) { super(L, boss.homeX - 32, boss.floorY - 104, 64, 104); this.boss = boss; this.layer = 'back'; this.alwaysAwake = true; this.sink = 0; this.light = 50; }
    update() { this.t++; if (this.boss.dead) this.dead = true; }
    draw(ctx, cx, cy) {
      const b = this.boss, fy = Math.round(b.floorY - cy);
      if (b.throneSink < 110) {
        const s = Math.round(b.throneSink), jx = s > 0 && s < 110 ? Math.round(Math.sin(this.t * 1.9) * 1.5) : 0;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, fy + (s > 30 ? 16 : 0)); ctx.clip();
        A.draw(ctx, 'vel_throne', Math.round(b.homeX - cx) + jx, fy + s);
        ctx.restore();
      }
      if (b.stage === 3 || b.demonRise < 1) {
        const r = b.demonUp(), mx = Math.round(b.headX - cx + (b.headX - b.mid) * -0.5);
        if (r < 150) {
          ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, fy); ctx.clip();
          const breathe = Math.round(Math.sin(b.t * 0.04) * 2), by = Math.round(fy + 26 + r + breathe + (b.drop || 0) * 0.5);
          const white = b.impactF > 0 || (b.flash > 0 && b.flash % 6 < 3), emb = (this.t >> 3) % 3;
          // arms first, so the deltoids cover their roots; each runs from a shoulder to its hand's wrist cuff
          if (b.hands) for (const h of b.hands) if (!h.dead) {
            const w = h.wrist(cx, cy), sh = J.DEM_SHOULDER;
            demonArm(ctx, mx + h.side * sh.x, by - 96 + sh.y, w[0], w[1], h.side, white ? '#ffffff' : null, this.t + h.side * 7);
          }
          A.draw(ctx, 'dem_torso', mx, by, white ? { sil: '#ffffff' } : { variant: 'velEmb' + emb });
          ctx.restore();
        }
      }
    }
  }
  // warm light that keeps falling through the broken roof after the fight
  class AfterGlow extends J.Ent {
    constructor(L, xs) { super(L, 0, 0, 1, 1); this.xs = xs; this.layer = 'back'; this.alwaysAwake = true; }
    update() { this.t++; if (this.t % 9 === 0) this.level.particles.add({ x: J.pick(this.xs) + J.rr(-10, 30), y: this.level.cam.y + J.rr(0, J.view.h * 0.7), vy: 0.25, vx: 0.1, life: 90, color: '#fff6c0', size: 1, fade: true }); }
    draw(ctx, cx) { shafts(ctx, this.xs, cx, 0.1 + 0.02 * Math.sin(this.t * 0.03), this.t); }
  }
  // stage title, shown high on the screen so it never hides the transformation itself
  class Caption extends J.Ent {
    constructor(L, name, sub, life = 180) { super(L, 0, 0, 1, 1); this.layer = 'front'; this.alwaysAwake = true; this.name = name; this.sub = sub; this.img = null; this.life = life; }
    update() { this.t++; if (this.t > this.life) this.dead = true; }
    draw(ctx) {
      const F = J.font, t = this.t, vw = J.view.w, y = 50, life = this.life; // under the boss bar
      if (!this.img) { const w = F.width(this.name, 2); this.img = J.makeCanvas(w + 8, 2 * F.GH + 10); F.gradient(this.img.ctx, this.name, 4, 4, 2, ['#ffffff', '#ffe27a', '#e8382a'], '#2a1631', 2); }
      const a = Math.max(0, Math.min(1, t / 10, (life - t) / 24)); if (!a) return;
      const bw = Math.round(vw * Math.min(1, t / 16)), bx = Math.round((vw - bw) / 2);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(20,6,10,0.8)'; ctx.fillRect(bx, y - 5, bw, 33);
      ctx.fillStyle = '#d8962a'; ctx.fillRect(bx, y - 5, bw, 1); ctx.fillRect(bx, y + 27, bw, 1);
      if (t > 8) { ctx.drawImage(this.img, Math.round(vw / 2 - this.img.width / 2), y - 4); F.draw(ctx, this.sub, vw / 2, y + 18, { align: 'center', color: '#ffd27a', outline: '#2a1631' }); }
      ctx.globalAlpha = 1;
    }
  }
  function shafts(ctx, xs, cx, alpha, t) {
    const vh = J.view.h;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff2b0';
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i] - cx, w = 18 + (i % 3) * 8;
      ctx.globalAlpha = Math.max(0, alpha * (0.8 + 0.2 * Math.sin(t * 0.05 + i * 2)));
      for (let y = 0; y < vh; y += 2) { const f = y / vh; ctx.fillRect(Math.round(x + 46 * f), y, Math.round(w + 22 * f), 2); }
    }
    ctx.restore();
  }

  // =====================================================================================
  //  STAGE 3 HANDS
  // =====================================================================================
  class DemonHand extends J.Ent {
    constructor(L, boss, side) {
      super(L, boss.mid + side * 126 - 22, boss.floorY + 40, 44, 40);
      this.boss = boss; this.side = side; this.alwaysAwake = true; this.enemy = true; this.isBossPart = true; this.state = 'enter'; this.st = 0; this.hp = 2; this.flash = 0; this.iframes = 0; this.spr = 'dem_claw'; this.light = 40; this.prevP = false;
      this.homeX = boss.mid + side * 126; this.homeY = boss.floorY - 62;
    }
    set(s) { this.state = s; this.st = 0; }
    get busy() { return this.state !== 'hover' && this.state !== 'dazed'; }
    box(w, h) { const cx = this.cx, b = this.y + this.h; this.w = w; this.h = h; this.x = cx - w / 2; this.y = b - h; }
    setPlat(on) { if (!!this.platform !== on) { this.platform = on; this.level.refreshSolids(); } }
    glide(tx, tb, k) { this.x += (tx - this.cx) * k; this.y += (tb - (this.y + this.h)) * k; }
    start(kind) { if (this.state !== 'hover') return false; this.set(kind === 'slam' ? 'track' : 'sweepGo'); return true; }
    // screen point where the arm meets the gold cuff, for the sprite currently shown (one array, reused)
    wrist(cx, cy) {
      const X = this.cx - cx, Y = this.y + this.h - cy, W = this.wr || (this.wr = [0, 0]);
      if (this.spr === 'dem_claw') { W[0] = X; W[1] = Y - 42; }
      else if (this.spr === 'dem_flat') { W[0] = X - this.side * 19; W[1] = Y - 16; }
      else if (this.state === 'track' || this.state === 'slam') { W[0] = X; W[1] = Y - 36; }
      else { W[0] = X + this.side * 17; W[1] = Y - 20; }
      return W;
    }
    damage(n) {
      if (this.iframes > 0 || this.state === 'dazed' || this.state === 'enter' || this.state === 'dying') return false;
      const L = this.level;
      this.hp -= n; this.flash = 30; this.iframes = 34;
      snd('bosshit'); L.hitstop(6); L.shake(4, 12);
      L.particles.burst(this.cx, this.y + 6, 16, { color: ['#ffffff', '#ffe27a', '#ff7a1e'], speed: 3, life: 26, size: 2, fade: true });
      if (this.hp <= 0) { this.set('daze'); snd('roar'); L.popScore(this.cx, this.y - 6, 2000, '#ffe27a'); this.boss.handDazed(); }
      return true;
    }
    // abilities bite only while the hand lies stunned on the floor, the same window as the stomp
    hitByPower() { if (this.state !== 'rest' && this.state !== 'tired') return false; return this.damage(1); }
    hit(kind) { if (kind === 'stomp') return 'block'; if (this.hitByPower(kind, 1)) return 'hit'; snd('bump'); return 'block'; }
    update() {
      this.t++; this.st++;
      if (this.flash > 0) this.flash--; if (this.iframes > 0) this.iframes--;
      const L = this.level, p = this.p, b = this.boss, fy = b.floorY, ox = this.x, oy = this.y;
      const rage = b.round;
      let harm = false, vul = false, plat = false;
      switch (this.state) {
        case 'enter': this.spr = 'dem_claw'; this.box(44, 40); this.glide(this.homeX, this.homeY, 0.05); if (this.st > 70) this.set('hover'); break;
        case 'hover': this.spr = 'dem_claw'; this.box(44, 40); this.glide(this.homeX + Math.sin(this.t * 0.03 + this.side) * 8, this.homeY + Math.sin(this.t * 0.05 + this.side * 2) * 5, 0.08); break;
        case 'track': { // rise above Jamie, follow, lock, drop
          const T1 = 52 - rage * 8, T2 = T1 + 24; // aim locks 24 frames before the drop
          this.spr = 'dem_fist'; this.box(40, 38);
          if (this.st === 1) { snd('growl'); this.tx = p.cx; }
          if (this.st < T1) this.tx += J.clamp(p.cx - this.tx, -3.2, 3.2);
          this.tx = J.clamp(this.tx, TS + 24, L.room.pxW - TS - 24);
          this.glide(this.tx, fy - 112, this.st < T1 ? 0.14 : 0.3);
          if (this.st === T1) snd('tick');
          if (this.st >= T2) { this.set('slam'); this.vy = 3; snd('whoosh'); }
          break;
        }
        case 'slam':
          harm = true; this.vy = Math.min(this.vy + 1.4, 11); this.y += this.vy;
          if (this.y + this.h >= fy) {
            this.y = fy - this.h; this.set('rest'); snd('pound'); snd('boom'); L.shake(8, 24); L.hitstop(4);
            L.dust(this.x, fy, 8, -1); L.dust(this.x + this.w, fy, 8, 1);
            for (let k = 0; k < 6; k++) L.particles.add({ type: 'debris', x: this.cx + J.rr(-24, 24), y: fy - 2, vx: J.rr(-2, 2), vy: J.rr(-5, -2), g: 0.3, life: 50, color: '#4a3c3e', color2: '#140a0c' });
            this.restHp = this.hp; b.hint('hand', 'STOMP THE HAND!');
          }
          break;
        case 'rest': case 'tired': // stunned on the floor: stand on it, stomp it
          this.spr = 'dem_flat'; this.box(54, 22); vul = true; plat = true;
          if (this.st % 24 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.cx + J.rr(-18, 18), y: this.y - 6, vy: -0.4, life: 22, fade: true });
          if (this.st > (this.state === 'rest' ? 120 : 96) - rage * 14) { if (this.hp >= (this.restHp ?? this.hp)) b.miss('hand'); this.set('lift'); }
          break;
        case 'lift': this.spr = 'dem_claw'; this.box(44, 40); this.glide(this.homeX, this.homeY, 0.07); if (this.st > 44) this.set('hover'); break;
        case 'sweepGo': { // settle at the wall, shudder, then rake the whole floor
          this.spr = 'dem_fist'; this.box(40, 38);
          const wx = this.side < 0 ? TS + 26 : L.room.pxW - TS - 26;
          this.glide(wx, fy, 0.12);
          if (this.st === 30) snd('growl');
          if (this.st > 30 && this.st % 4 === 0) L.dust(this.cx - this.side * 16, fy, 2, -this.side);
          if (this.st > 76 - rage * 10) { this.set('sweep'); snd('whoosh'); this.y = fy - this.h; }
          break;
        }
        case 'sweep': {
          harm = true; this.spr = 'dem_fist';
          const sp = 3 + rage * 0.4; this.x -= this.side * sp;
          if (this.t % 2 === 0) L.dust(this.cx + this.side * 20, fy, 2, this.side);
          if (this.st % 6 === 0) L.shake(2, 6);
          const end = this.side < 0 ? L.room.pxW * 0.76 : L.room.pxW * 0.24;
          if ((this.side < 0 && this.cx >= end) || (this.side > 0 && this.cx <= end)) { this.set('tired'); snd('thud'); this.restHp = this.hp; b.hint('hand', 'STOMP THE HAND!'); }
          break;
        }
        case 'daze': { // knocked out: flop beside the head and stay there as a step
          this.spr = 'dem_flat'; this.box(54, 22);
          const tx = b.mid + this.side * 82; this.x += (tx - this.cx) * 0.12;
          this.vy = Math.min((this.vy || 0) + 0.5, 8); this.y += this.vy;
          if (this.y + this.h >= fy) { this.y = fy - this.h; if (Math.abs(tx - this.cx) < 3) { this.set('dazed'); snd('thud'); L.shake(4, 12); L.dust(this.cx, fy, 8); } }
          break;
        }
        case 'dazed': this.spr = 'dem_flat'; this.box(54, 22); plat = true; this.x = b.mid + this.side * 82 - this.w / 2; this.y = fy - this.h;
          if (this.st % 30 === 0) L.particles.add({ type: 'sprite', sprite: 'spark1', x: this.cx + J.rr(-18, 18), y: this.y - 6, vy: -0.4, life: 22, fade: true });
          break;
        case 'dying':
          this.x += Math.round(J.rr(-1, 1));
          if (this.st % 9 === 0) { J.fx.explosion(L, this.cx + J.rr(-20, 20), this.cy + J.rr(-12, 12), 0.6, { colors: ['#ffffff', '#ffe27a', '#ff7a1e', '#c8301e'], quiet: true }); this.flash = 3; snd('break'); }
          if (this.st > this.dieAt) { this.dead = true; snd('boom'); L.shake(5, 14); for (let k = 0; k < 14; k++) L.particles.add({ type: 'debris', x: this.cx + J.rr(-22, 22), y: this.cy + J.rr(-10, 10), vx: J.rr(-3, 3), vy: J.rr(-6, -1), g: 0.3, life: 70, color: '#a2303a', color2: '#3c1226' }); L.particles.add({ type: 'ring', x: this.cx, y: this.cy, r0: 6, r1: 40, life: 18, color: '#ffffff' }); }
          break;
        default: break;
      }
      this.dx = this.x - ox; this.dy = this.y - oy;
      this.setPlat(plat);
      if (!alive(p)) return;
      if (plat) {
        const on = p.onGround && p.ground === this;
        if (on && !this.prevP && vul && this.iframes === 0) { if (this.damage(1)) { p.vy = -6.2; p.onGround = false; J.stompBounce(p, L, p.cx, this.y); p.vy = -6.2; } }
        this.prevP = on;
      } else this.prevP = false;
      if (harm) hurtIf(this, { x: this.x + 4, y: this.y + 4, w: this.w - 8, h: this.h - 4 });
    }
    draw(ctx, cx, cy) {
      const b = this.boss, X = Math.round(this.cx - cx), Y = Math.round(this.y + this.h - cy), fyS = Math.round(b.floorY - cy);
      const o = { flip: this.side > 0, variant: 'velEmb' + ((this.t >> 3) % 3) };
      if (this.flash > 0 && this.flash % 6 < 3) o.sil = '#ffffff';
      let jx = 0;
      if (this.state === 'track') {
        const T1 = 52 - b.round * 8, lock = this.st >= T1;
        // shadow on the floor: grows, then turns red when locked
        const w = Math.round(10 + Math.min(1, this.st / T1) * 14);
        ctx.fillStyle = lock ? (this.st % 4 < 2 ? '#ff5a2a' : '#ffd860') : 'rgba(20,8,30,0.6)';
        ctx.fillRect(X - w, fyS - 2, w * 2, 2); ctx.fillRect(X - w + 3, fyS - 3, w * 2 - 6, 1);
        if (lock) jx = this.st % 4 < 2 ? 1 : -1;
      }
      if (this.state === 'sweepGo' && this.st > 20) {
        if (this.st > 30) jx = this.st % 4 < 2 ? 1 : -1;
        // marching chevrons along the whole rake path, from the fist to where it stops
        const dv = -this.side, end = Math.round((this.side < 0 ? this.level.room.pxW * 0.76 : this.level.room.pxW * 0.24) - cx), len = Math.abs(end - X), on = this.st % 8 < 4;
        ctx.fillStyle = on ? '#ff5a2a' : '#ffd860'; ctx.fillRect(Math.min(X, end), fyS - 1, len, 1);
        for (let d = 28 + ((this.st * 2) % 18); d < len; d += 18) {
          const ax = X + dv * d, ay = fyS - 10;
          ctx.fillStyle = C.o; for (let k = 0; k < 4; k++) { ctx.fillRect(ax + dv * k - 1, ay + k - 1, 4, 3); ctx.fillRect(ax + dv * k - 1, ay + 6 - k - 1, 4, 3); }
          ctx.fillStyle = on ? '#ffd860' : '#ff7a1e'; for (let k = 0; k < 4; k++) { ctx.fillRect(ax + dv * k, ay + k, 2, 1); ctx.fillRect(ax + dv * k, ay + 6 - k, 2, 1); }
        }
      }
      if (this.spr === 'dem_fist') { // knuckles lead: down for the slam, forward for the rake
        if (this.state === 'track' || this.state === 'slam') { ctx.save(); ctx.translate(X + jx, Y - 19); ctx.rotate(Math.PI / 2); A.draw(ctx, 'dem_fist', 0, 21, o.sil ? { sil: o.sil } : { variant: o.variant }); ctx.restore(); }
        else A.draw(ctx, 'dem_fist', X + jx, Y, Object.assign({}, o, { flip: this.side > 0 }));
      } else A.draw(ctx, this.spr, X + jx, Y + (this.spr === 'dem_flat' ? 2 : 0), o);
      if (this.state === 'dazed' || this.state === 'rest' || this.state === 'tired') stars(ctx, X, Y - 26, this.t, 12);
    }
  }
  function stars(ctx, X, Y, t, r) {
    for (let i = 0; i < 3; i++) {
      const a = t * 0.1 + (i * TAU) / 3, sx = Math.round(X + Math.cos(a) * r), sy = Math.round(Y + Math.sin(a) * 3);
      ctx.fillStyle = C.o; ctx.fillRect(sx - 2, sy - 1, 5, 3); ctx.fillRect(sx - 1, sy - 2, 3, 5);
      ctx.fillStyle = Math.sin(a) > 0 ? '#ffe27a' : '#fff6d0'; ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
    }
  }

  // =====================================================================================
  //  THE BOSS
  // =====================================================================================
  const PITS = [[6, 8], [13, 16], [21, 23]];
  const SEQ = {
    1: ['fan', 'vanish', 'pillars', 'vanish', 'summon', 'fan', 'vanish', 'pillars', 'vanish'],
    2: ['diveAim', 'volley', 'meteor', 'volley', 'beam', 'volley'],
    3: ['slam:-1', 'slam:1', 'laser', 'sweep:-1', 'rain', 'slam:1', 'slam:-1', 'sweep:1', 'laser', 'rain'],
  };
  class Velscour extends J.Boss {
    constructor(level, x, y) {
      super(level, x, y, 22, 54);
      this.name = 'THE DEMON LORD VELSCOUR'; this.sub = 'RULER OF THE DOMINION';
      this.hp = this.maxHp = HP; this.hurtColor = '#ff4a3a';
      this.debris = ['bdeb_chunk1', 'bdeb_chunk2', 'bdeb_crown'];
      this.stage = 1; this.seq = 0; this.round = 0;
      this.floorY = this.y + this.h; this.homeX = this.cx;
      this.rig = new Rig(); this.rig.set('sit', true);
      this.alpha = 1; this.ghost = false; this.harm = false; this.intangible = true;
      this.throneSink = 0; this.demonRise = 1; this.screenFlash = 0; this.light = 70;
      this.trail = []; this.winHits = 0; this.drop = 0; this.jaw = 0; this.jawT = 0; this.eye = 'normal'; this.gemHits = 0;
      this.headX = 0; this.headY = 0; this.slashT = 0; this.beam = null; this.crackK = 0;
    }
    get mid() { return this.level.room.pxW / 2; }
    get rage() { return this.stage === 1 ? this.hp <= 14 : this.stage === 2 ? this.hp <= 10 : this.round > 0; }
    get hem() { return this.y + this.h; }
    // eased flight, capped so long swoops stay readable (and the cape does not turn into a flag)
    glide(tx, th, k = 0.08) { this.x += J.clamp((tx - this.cx) * k, -6.5, 6.5); this.y += J.clamp((th - this.hem) * k, -6.5, 6.5); }
    setMode(m) { super.setMode(m); if (m !== 'diveGo' && this.trail) this.trail.length = 0; }
    // camera: when the arena is wider than the view, frame Jamie and the boss together
    // (Jamie always keeps a margin from the screen edge, so the lockX clamp in player.js never bites)
    frame() {
      const L = this.level, p = this.p, vw = J.view.w, W = L.room.pxW;
      if (this.mode === 'wait' || W <= vw + 2) { L.lockX = undefined; return; }
      let fx = this.stage === 3 || this.mode === 'dead' ? this.mid : this.cx;
      const raker = this.stage === 3 && this.hands && this.mode !== 'dead' && this.hands.find((h) => h.state === 'sweepGo' || h.state === 'sweep');
      if (raker) fx = raker.cx; // a rake starts at the wall: keep that wall in view
      const m = Math.min(64, vw * 0.2);
      L.lockX = J.clamp(J.clamp((p.cx + fx) / 2 - vw / 2, p.cx - vw + m, p.cx - m), 0, W - vw);
    }
    place(tx, th) { this.x = tx - this.w / 2; this.y = th - this.h; }
    demonUp() { return (1 - J.ease.outQuad(J.clamp(1 - this.demonRise, 0, 1))) * 170; }
    startIntro() {
      const L = this.level, cp = this.resumeAt();
      L.boss = this; L.bossMode = true;
      J.audio.playSong(J.audio.SONGS && J.audio.SONGS.velscour ? 'velscour' : 'boss');
      if (cp) { this.resume(cp); return; }
      this.checkpoint(1);
      this.setMode('intro');
    }
    // ---------------- checkpoints ----------------
    // Each stage is a checkpoint: it is stored on the level checkpoint (respawn at the arena door),
    // which a retry hands to the new Level. Reaching the arena counts as stage 1.
    resumeAt() { const cp = this.level.checkpoint; return cp && cp.velStage && cp.room === this.level.room.name ? cp.velStage : 0; }
    checkpoint(stage) {
      const L = this.level, room = L.room, d = room.doors && room.doors[0];
      L.checkpoint = { room: room.name, x: d ? d.x * TS + 8 : TS * 2.5, y: d ? (d.y + 1) * TS : this.floorY, velStage: stage };
    }
    // a retry: no long intro, a 1 s "he rises again" sting, and the fight picks up at the stage reached
    resume(stage) {
      this.resumed = stage;
      if (stage === 2) { this.hp = FLOOR[1]; this.stage = 2; this.rig.wingT = 1; this.rig.wing = 1; this.throneSink = 120; this.collapseFloor(true); this.place(this.mid, this.floorY - 74); }
      else if (stage === 3) { this.hp = FLOOR[2]; this.throneSink = 120; this.becomeDemon(true); }
      else this.place(this.homeX - 34, this.floorY - 14);
      this.setMode('rerise');
    }
    // ---------------- per-frame ----------------
    update() {
      const L = this.level;
      if (!this.back) { this.back = L.add(new Backdrop(L, this)); this.pits = PITS.filter(([a, b]) => b < L.room.w - 1); }
      if (this.screenFlash > 0) this.screenFlash--;
      if (this.slashT > 0) this.slashT--;
      this.harm = false; this.intangible = false;
      if (this.mode === 'wait') {
        this.t++; this.mt++; this.intangible = true;
        if (this.p.cx > L.room.pxW * 0.12 || this.t > 40 || this.resumeAt()) this.startIntro();
      } else super.update();
      if (this.dead) L.lockX = undefined; else this.frame();
      if (this.stage < 3 && this.mode !== 'dead') {
        const wind = J.clamp(-(this.x - (this.lastX ?? this.x)) * 0.04, -0.35, 0.35);
        this.rig.step(this.cx, this.hem + this.bobY(), this.dir, wind);
      }
      this.lastX = this.x;
    }
    bobY() { return this.grounded ? 0 : Math.round(Math.sin(this.t * 0.06) * 2.5); }
    minions() { return this.level.entities.filter((e) => e.velMinion && !e.dead && !e.dying); }
    clearHazards(andMinions) {
      for (const e of this.level.entities) {
        if (e.velFx && !e.dead) { e.dead = true; this.level.particles.burst(e.cx, Math.min(e.cy, this.floorY - 8), 6, { color: SHADOW, speed: 2, life: 18, size: 2, fade: true }); }
        if (andMinions && e.velMinion && !e.dead && !e.dying) { e.kill ? e.kill('star') : (e.dead = true); }
      }
      this.beam = null;
    }
    next() {
      const seq = SEQ[this.stage];
      for (let n = 0; n < seq.length; n++) {
        const m = seq[this.seq++ % seq.length], [name, arg] = m.split(':');
        if (name === 'summon' && this.minions().length) continue;
        if (this.stage === 3) {
          if (name === 'slam' || name === 'sweep') { const h = this.hands[arg < 0 ? 0 : 1]; if (h.state !== 'hover') continue; this.actHand = h; h.start(name); this.setMode('handWait'); return; }
        }
        this.setMode(name); return;
      }
      this.setMode(this.stage === 1 ? 'idle1' : this.stage === 2 ? 'hover2' : 'idle3');
    }
    heart(side) {
      const L = this.level, x = (side || (this.p.cx < this.mid ? -1 : 1)) < 0 ? TS * 3.5 : L.room.pxW - TS * 3.5;
      const it = J.makeItem(L, 'heart', x, this.floorY - 26, { emerge: false }); it.mover = false; L.add(it);
      L.particles.burst(x, this.floorY - 32, 16, { color: ['#ffffff', '#ffb48a', '#ff5a7a'], speed: 2.4, life: 30, size: 2, fade: true });
      return it;
      snd('sprout');
    }
    // ---------------- damage ----------------
    // stomp / ability windows: the stuck blade (stage 1) and the open crown gem (stage 3).
    // Stage 2 is hurt only by his own light orb, struck back at him (orbHit).
    get vulnerable() { return this.mode === 'stuck' || this.mode === 'exposed'; }
    takeHit() { this.damage(2, true); }
    hit(kind) { if (this.hitByPower(kind, 1)) return 'hit'; snd('bump'); return 'block'; }
    // abilities only bite during a punish window (sword stuck / knocked down / crown gem exposed); 1 point each, two per window
    hitByPower(kind, dmg) {
      if (!this.vulnerable || this.iframes > 0 || this.mode === 'dead') return false;
      this.damage(1, false); return true;
    }
    // returns true when the hit ended the stage (transformation) or the fight
    damage(n, stomp) {
      const L = this.level, floor = FLOOR[this.stage];
      this.hp = Math.max(floor, this.hp - n); this.flash = 40; this.iframes = stomp ? 50 : 36; this.winHits += n;
      snd('bosshit'); L.hitstop(stomp ? 10 : 6); L.shake(5, 16);
      L.particles.burst(this.cx, this.y + 6, 20, { color: ['#ffffff', '#ffe27a', this.hurtColor], speed: 3.5, life: 30, size: 2, fade: true });
      J.fx.hitSpark(L, this.cx, this.y + 6, '#ffe27a', 2);
      if (this.hp <= 0) { this.defeat(); return true; }
      if (this.stage === 3) { this.eye = 'hurt'; this.gemHits += n; if (this.gemHits >= 4) this.setMode('revive'); return false; }
      if (this.hp <= floor) { this.clearHazards(true); this.checkpoint(this.stage + 1); this.setMode(this.stage === 1 ? 'trans12' : 'trans23'); return true; }
      if (this.stage === 1 && (stomp || this.winHits >= 2)) this.setMode('hurt1');
      return false;
    }
    onHit() {}
    // enraged, he bats the first return of each orb back once (it comes in low again: send it back)
    rally(orb) {
      if (this.stage !== 2 || !this.rage || orb.rallied || this.mode === 'dead' || this.mode === 'downed') return false;
      const L = this.level;
      this.rig.set('slash'); this.slashT = 14; snd('swish'); snd('laugh'); snd('kick');
      L.hitstop(4); L.shake(3, 10);
      J.fx.hitSpark(L, orb.cx, orb.cy, '#ffe27a', 2);
      L.particles.add({ type: 'ring', x: orb.cx, y: orb.cy, r0: 4, r1: 26, life: 14, color: '#ffffff' });
      this.setMode('volleyWait');
      return true;
    }
    // his own light, struck back: 2 damage and he falls out of the sky
    orbHit() {
      if (this.stage !== 2 || this.mode === 'dead' || this.dying) return;
      const L = this.level;
      J.fx.explosion(L, this.cx, this.cy, 0.9, { colors: ['#ffffff', '#fff6c0', '#ffe27a', '#8ee0ff'], quiet: true });
      L.particles.burst(this.cx, this.cy, 26, { color: ['#ffffff', '#ffe27a', '#8ee0ff'], speed: 4, life: 30, size: 2, fade: true });
      snd('boom');
      if (this.damage(2, true)) return;
      this.knockDown();
    }
    knockDown() {
      if (this.stage !== 2 || this.mode === 'dead') return;
      const L = this.level;
      L.shake(6, 20); this.flash = 30;
      this.clearHazards(false);
      // fall onto the nearest piece of floor that still exists
      // ...one with solid floor either side and no ledge overhead, so a plain jump reaches his head
      const R = L.room, fty = Math.floor(this.floorY / TS);
      const clear = (tx) => { for (let x = tx - 1; x <= tx + 1; x++) { if (!R.isSolid(x, fty)) return false; for (let y = fty - 6; y < fty; y++) if (R.tileAt(x, y) !== T.EMPTY) return false; } return true; };
      let best = this.mid, bd = 1e9;
      for (let tx = 3; tx < R.w - 3; tx++) { if (!clear(tx)) continue; const x = tx * TS + 8, d = Math.abs(x - this.cx); if (d < bd) { bd = d; best = x; } }
      this.fallX = best; this.vy = -3.5; this.setMode('fall2');
    }
    handDazed() { if (this.hands.every((h) => h.state === 'daze' || h.state === 'dazed') && this.mode !== 'dead') { this.clearHazards(false); this.setMode('collapse'); } }
    contact() {
      const p = this.p;
      if (!alive(p) || this.intangible) return;
      if (this.stage === 3) { if (this.mode === 'exposed' || this.mode === 'collapse') this.stompCheck(this.mode === 'exposed'); return; }
      const vul = this.vulnerable;
      if (this.stompCheck(vul)) return;
      if (vul || !this.harm) return;
      this.hurtPlayer();
    }
    // ---------------- the fight ----------------
    act() {
      const L = this.level, p = this.p, R = this.rig, W = L.room.pxW, fy = this.floorY, mt = this.mt, rage = this.rage;
      this.grounded = false; this.alpha = 1; this.ghost = false;
      switch (this.mode) {
        // ============ intro ============
        case 'intro': {
          this.intangible = true; this.facePlayer();
          if (mt < 50) { this.grounded = true; R.set('sit'); if (mt === 20) snd('growl'); }
          else if (mt < 110) { R.set('rise'); this.glide(this.homeX - 30, fy - 22, 0.05); if (mt === 50) { snd('whoosh'); L.shake(3, 20); } }
          else { R.set('laugh'); this.glide(this.homeX - 34, fy - 14, 0.05); if (mt === 110) { snd('laugh'); snd('roar'); L.shake(5, 40); L.bossCard = { name: this.name, sub: this.sub, t: 0 }; } R.hdy += Math.sin(mt * 0.6) * 1.2; }
          if (mt > 200) this.setMode('idle1');
          break;
        }
        // ============ a retry: he rises again (1 s), at the stage the player reached ============
        case 'rerise': {
          this.intangible = true; this.facePlayer();
          const st = this.stage;
          if (mt === 1) {
            snd('warp'); snd('laugh'); L.shake(4, 24); this.screenFlash = 8;
            L.add(new Caption(L, 'HE RISES AGAIN', st === 3 ? 'THE TRUE DEMON' : st === 2 ? 'THE WINGS OF RUIN' : 'THE DEMON LORD', 72));
            if (st < 3) { J.fx.explosion(L, this.cx, this.cy, 0.8, { colors: ['#ffffff', C.sh4, C.sh3, C.sh2], quiet: true }); L.particles.burst(this.cx, this.cy, 24, { color: SHADOW, speed: 3, life: 26, size: 2, fade: true, glow: true }); }
          }
          if (st < 3) {
            R.set(mt < 30 ? 'spread' : 'laugh'); this.alpha = Math.min(1, mt / 14);
            if (mt < 30 && mt % 2 === 0) { const a = J.rr(0, TAU), r = J.rr(30, 60); L.particles.add({ x: this.cx + Math.cos(a) * r, y: this.cy + Math.sin(a) * r, vx: -Math.cos(a) * r / 16, vy: -Math.sin(a) * r / 16, life: 16, color: J.pick(SHADOW), size: 2, fade: true, glow: true }); }
            if (mt > 30) R.hdy += Math.sin(mt * 0.6) * 1.2;
          } else {
            this.demonRise = Math.max(0, 1 - mt / 44); this.jawT = mt > 28 ? 16 : 0;
            if (mt % 8 === 0 && mt < 44) { L.shake(3, 10); snd('crumble'); }
            if (mt === 36) { snd('roar'); snd('roar2'); L.shake(6, 30); }
          }
          if (mt > 60) { this.seq = 0; this.jawT = 0; this.setMode(st === 1 ? 'idle1' : st === 2 ? 'hover2' : 'idle3'); }
          break;
        }
        // ============ stage 1: the lord ============
        case 'idle1': {
          this.harm = true; this.facePlayer(); R.set('idle');
          const side = J.sign(this.cx - p.cx) || 1;
          this.glide(J.clamp(p.cx + side * 112, 40, W - 40), fy - 12, 0.04);
          if (mt > (rage ? 34 : 50)) this.next();
          break;
        }
        case 'fan': {
          this.harm = true; this.facePlayer(); R.set('cast');
          if (mt === 1) { this.fx = p.cx < this.mid ? W - 60 : 60; snd('charge'); }
          this.glide(this.fx, fy - 70, 0.07);
          const [px, py] = R.palmPos(this.cx, this.hem, this.dir);
          if (mt > 14 && mt % 3 === 0) { const a = J.rr(0, TAU); L.particles.add({ x: px + Math.cos(a) * 20, y: py - 6 + Math.sin(a) * 20, vx: -Math.cos(a) * 1.4, vy: -Math.sin(a) * 1.4, life: 14, color: J.pick(SHADOW), size: 2, fade: true, glow: true }); }
          if (mt === 64) this.fireFan(5, 0);
          if (mt === 108) this.fireFan(4, 0);
          if (rage && mt === 152) this.fireFan(5, 0);
          if (mt > (rage ? 190 : 146)) this.setMode('idle1');
          break;
        }
        case 'pillars': {
          this.harm = true; this.facePlayer(); R.set('raise');
          this.glide(this.mid, fy - 78, 0.07);
          const I = rage ? 62 : 76, n = rage ? 4 : 3;
          if (mt === 1) snd('charge');
          for (let k = 0; k < n; k++) if (mt === 40 + k * I) { this.pOff = ((this.pOff || 0) + 1) % 2; for (let x = 30 + this.pOff * 38; x < W - 18; x += 76) L.add(new FlamePillar(L, x, fy, { warn: 54, live: 30, w: 24 })); }
          if (mt > 40 + n * I + 30) this.setMode('idle1');
          break;
        }
        case 'summon': {
          this.harm = true; this.facePlayer(); R.set('raise');
          this.glide(this.mid, fy - 60, 0.07);
          if (mt === 1) { snd('magic'); snd('laugh'); this.sumX = [this.mid - 104, this.mid + 104]; }
          if (mt < 56 && mt % 4 === 0) for (const x of this.sumX) L.particles.add({ x: x + J.rr(-10, 10), y: fy - 2, vy: -J.rr(1, 2.4), life: 22, color: J.pick([C.acc, C.sh3, C.sh4]), size: 2, fade: true, glow: true });
          if (mt === 56) for (const x of this.sumX) {
            const e = J.spawnEntity(L, L.room, { spec: 'imp', x: Math.floor(x / TS), y: Math.floor(fy / TS) - 1 });
            if (e) { e.velMinion = true; e.alwaysAwake = true; L.add(e); }
            L.particles.burst(x, fy - 10, 16, { color: SHADOW, speed: 2.6, life: 24, size: 2, fade: true }); L.particles.add({ type: 'ring', x, y: fy - 8, r0: 2, r1: 20, life: 14, color: C.acc }); snd('warp');
          }
          if (mt > 96) this.setMode('idle1');
          break;
        }
        // teleport slash combo: vanish -> afterimage (telegraph) -> strike, three times, then the plunge
        case 'vanish': {
          this.intangible = true; this.alpha = Math.max(0, 1 - mt / 12); R.set('windup');
          if (mt === 1) { snd('warp'); if (this.prevMode !== 'strike') this.slashN = 0; L.particles.burst(this.cx, this.cy, 14, { color: SHADOW, speed: 2.4, life: 20, size: 2, fade: true }); }
          if (mt >= 13) {
            const N = rage ? 4 : 3;
            if (this.slashN >= N) { this.place(J.clamp(p.cx, 40, W - 40), fy - 92); this.setMode('plungeGhost'); break; }
            let s = this.slashN % 2 ? -1 : 1; if (p.cx + s * 54 < 34 || p.cx + s * 54 > W - 34) s = -s;
            this.place(p.cx + s * 54, fy - 5); this.dir = -s; this.setMode('ghost');
          }
          break;
        }
        case 'ghost': {
          this.intangible = true; this.ghost = true; R.set('windup');
          if (mt === 1) snd('tick');
          if (mt > (rage ? 27 : 36)) { this.setMode('strike'); R.set('slash'); snd('swish'); this.slashT = 14; L.shake(2, 6); }
          break;
        }
        case 'strike': {
          R.set('slash'); this.harm = mt < 18;
          if (mt >= 2 && mt <= 9) hurtIf(this, this.slashBox());
          if (mt > 24) { this.slashN++; this.prevMode = 'strike'; this.setMode('vanish'); }
          break;
        }
        case 'plungeGhost': {
          this.intangible = true; this.ghost = true; R.set('overhead');
          if (mt === 1) snd('charge');
          if (mt > (rage ? 34 : 42)) { this.setMode('plunge'); this.vy = 4; snd('whoosh'); R.set('stab', true); }
          break;
        }
        case 'plunge': {
          this.harm = true; R.set('stab');
          this.vy = Math.min(this.vy + 1.2, 11); this.y += this.vy;
          hurtIf(this, { x: this.cx + this.dir * 6 - 5, y: this.hem - 30, w: 10, h: 44 });
          if (this.hem >= fy + 12) {
            this.place(this.cx, fy + 12); snd('pound'); snd('clank'); L.shake(7, 22); L.hitstop(4);
            L.dust(this.cx - 14, fy, 8, -1); L.dust(this.cx + 14, fy, 8, 1);
            for (let k = 0; k < 5; k++) L.particles.add({ type: 'debris', x: this.cx + this.dir * 8 + J.rr(-8, 8), y: fy - 2, vx: J.rr(-2, 2), vy: J.rr(-5, -2), g: 0.3, life: 50, color: '#4a3c3e', color2: '#140a0c' });
            if (rage) { L.add(new DarkWave(L, this.cx - 16, fy, -1)); L.add(new DarkWave(L, this.cx + 16, fy, 1)); }
            this.winHits = 0; this.setMode('stuck');
            this.openWindow('blade', 'HIS BLADE IS STUCK - STOMP!');
          }
          break;
        }
        case 'stuck': {
          this.grounded = true; R.set('stuck'); this.place(this.cx, fy + 12);
          if (mt % 26 < 6) { R.hdy -= 1.5; R.hy -= 1; } // tugging at the hilt
          if (mt % 26 === 0) { snd('clank'); L.particles.add({ x: this.cx + this.dir * 10, y: fy - 2, vx: J.rr(-1, 1), vy: -1.5, g: 0.15, life: 24, color: J.pick(['#c8b8a8', '#8a7a6a']), size: 2 }); }
          if (mt % 18 === 0) L.particles.add({ x: this.cx - this.dir * 4, y: this.y - 2, vx: -this.dir * 0.8, vy: -1, g: 0.08, life: 22, color: '#8ee0ff', size: 2, fade: true });
          if (mt > (rage ? 126 : 156)) { this.closeWindow('blade'); this.setMode('unstick'); }
          break;
        }
        case 'unstick': {
          this.grounded = mt < 10; R.set(mt < 10 ? 'stuck' : 'laugh');
          if (mt === 10) { snd('swish'); snd('laugh'); }
          if (mt >= 10) this.glide(this.cx, fy - 14, 0.15);
          if (mt > 40) this.setMode('idle1');
          break;
        }
        case 'hurt1': case 'hurt2': {
          R.set('hurt');
          if (mt === 1) { this.vx = -J.sign(p.cx - this.cx || 1) * 2.4; }
          this.x += this.vx; this.vx *= 0.93; this.x = J.clamp(this.x, 30, W - 30 - this.w);
          this.glide(this.cx, fy - (this.stage === 1 ? 30 : 70), 0.08);
          if (mt > 42) { snd('growl'); this.setMode(this.stage === 1 ? 'idle1' : 'hover2'); }
          break;
        }
        // ============ transformation 1 -> 2: wings, and the floor gives way ============
        case 'trans12': {
          this.intangible = true;
          if (mt < 44) { R.set('hurt'); this.glide(this.mid, fy - 24, 0.06); }
          else if (mt < 124) {
            R.set('kneel'); this.glide(this.mid, fy - 16, 0.08);
            if (mt === 44) { snd('growl'); snd('charge'); }
            if (mt % 2 === 0) { const a = J.rr(0, TAU), r = J.rr(50, 90); L.particles.add({ x: this.cx + Math.cos(a) * r, y: this.cy + Math.sin(a) * r, vx: -Math.cos(a) * r / 18, vy: -Math.sin(a) * r / 18, life: 18, color: J.pick(SHADOW), size: 2, fade: true, glow: true }); }
            if (mt % 10 === 0) L.shake(2 + mt / 40, 10);
          } else {
            R.set('spread'); this.glide(this.mid, fy - 74, 0.035);
            if (mt === 124) { this.screenFlash = 24; snd('thunder'); snd('roar'); snd('roar2'); L.shake(8, 50); L.hitstop(8); R.wingT = 1; R.wing = 0.25; L.particles.burst(this.cx, this.cy - 10, 40, { color: SHADOW.concat(['#ffffff']), speed: 5, life: 40, size: 3, fade: true, shrink: true }); this.stage = 2; this.heart(); L.add(new Caption(L, 'THE WINGS OF RUIN', 'THE FLOOR WILL NOT SAVE YOU')); }
            // the floor cracks, then falls
            if (mt > 140 && mt < 216 && mt % 4 === 0) for (const [a, b] of this.pits) { L.particles.add({ type: 'debris', x: J.rr(a * TS, (b + 1) * TS), y: fy, vx: J.rr(-1, 1), vy: J.rr(-3, -1), g: 0.3, life: 30, color: '#4a3c3e', color2: '#140a0c' }); if (mt % 16 === 0) { snd('crumble'); L.shake(3, 10); } }
            this.crackK = mt > 132 && mt < 216 ? (mt - 132) / 84 : 0; // the doomed panels crack and glow first
            this.throneSink = mt > 150 ? Math.min(120, (mt - 150) * 1.4) : 0;
            if (mt === 216) this.collapseFloor();
            if (mt === 236) snd('laugh');
            if (mt > 280) { this.seq = 0; this.setMode('hover2'); }
          }
          break;
        }
        // ============ stage 2: the wings ============
        case 'hover2': {
          this.harm = true; this.facePlayer(); R.set('idle'); R.flapSpeed = 0.16;
          const side = J.sign(this.cx - p.cx) || 1;
          this.glide(J.clamp(p.cx + side * 120, 50, W - 50), fy - 74, 0.04);
          if (mt > (rage ? 30 : 48)) this.next();
          break;
        }
        case 'diveAim': {
          this.harm = true; R.set('windup'); R.flapSpeed = 0.3;
          const T1 = rage ? 26 : 34, T2 = T1 + 26; // the marker locks 26 frames before the dive even starts
          if (mt === 1) { if (this.prevMode !== 'diveUp') this.diveN = 0; this.tx = p.cx; snd('growl'); }
          this.prevMode = null;
          if (mt < T1) this.tx += J.clamp(p.cx - this.tx, -3.4, 3.4);
          this.tx = J.clamp(this.tx, 30, W - 30);
          this.dir = this.tx < this.cx ? -1 : 1;
          this.glide(this.cx + (Math.abs(this.cx - this.tx) < 70 ? -this.dir * 2 : 0), fy - 104, 0.1);
          this.x = J.clamp(this.x, 24, W - 24 - this.w);
          if (mt === T1) snd('tick');
          this.diveLock = mt >= T1;
          if (mt >= T2) { const dx = this.tx - this.cx, dy = fy - 4 - this.hem, d = Math.hypot(dx, dy) || 1; this.vx = (dx / d) * 7.6; this.vy = (dy / d) * 7.6; this.setMode('diveGo'); snd('whoosh'); snd('swish'); R.set('dive', true); }
          break;
        }
        case 'diveGo': {
          this.harm = true; R.set('dive');
          this.trail.push(this.cx, this.hem); if (this.trail.length > 10) this.trail.splice(0, 2);
          this.x += this.vx; this.y += this.vy;
          if (this.hem >= fy - 4) {
            this.place(this.cx, fy - 4); snd('pound'); L.shake(5, 14); this.slashT = 12;
            L.dust(this.cx - 10, fy, 6, -1); L.dust(this.cx + 10, fy, 6, 1);
            L.particles.burst(this.cx, fy - 6, 12, { color: SHADOW, speed: 3, angle: -Math.PI / 2, spread: 2.4, life: 20, size: 2, fade: true });
            this.setMode('diveLand');
          }
          break;
        }
        case 'diveLand': {
          this.harm = mt < 10; R.set('slash'); this.trail.length = 0;
          if (mt >= 2 && mt <= 8) hurtIf(this, this.slashBox());
          if (mt > 18) this.setMode('diveUp');
          break;
        }
        case 'diveUp': {
          this.harm = true; R.set('idle');
          if (mt === 1) this.ux = J.clamp(this.cx + this.dir * 100, 50, W - 50);
          this.glide(this.ux, fy - 96, 0.08);
          if (mt > 30) { this.diveN++; if (this.diveN < (rage ? 3 : 2)) { this.prevMode = 'diveUp'; this.setMode('diveAim'); } else this.setMode('hover2'); }
          break;
        }
        case 'volley': {
          this.harm = true; this.facePlayer(); R.set('cast'); R.flapSpeed = 0.16;
          if (mt === 1) { this.fx = p.cx < this.mid ? W - 54 : 54; snd('charge'); }
          this.glide(this.fx, fy - 72, 0.07);
          const shots = rage ? [46, 70, 94] : [46, 74], last = shots[shots.length - 1] + 34;
          if (shots.includes(mt)) this.fireFan(rage ? 3 : 2, 0, 1.45);
          if (mt === last) {
            const [px, py] = R.palmPos(this.cx, this.hem, this.dir);
            this.lightOrb = L.add(new LightOrb(L, this, px, py - 8, this.dir, fy)); snd('magic'); snd('sparkle');
            this.openWindow('orb', 'BOUNCE ON THE LIGHT ORB - IT FLIES BACK AT HIM!');
            this.setMode('volleyWait');
          }
          break;
        }
        case 'volleyWait': {
          this.harm = true; this.facePlayer(); R.set(this.slashT > 0 ? 'slash' : 'laugh');
          if (mt === 20) snd('laugh');
          R.hdy += Math.sin(mt * 0.6) * 1.2;
          this.glide(this.fx, fy - 72, 0.07);
          if (!this.lightOrb || this.lightOrb.dead || mt > 420) this.setMode('hover2');
          break;
        }
        case 'fall2': {
          R.set('hurt'); R.wingT = 0.45;
          this.x += (this.fallX - this.cx) * 0.08; this.vy = Math.min(this.vy + 0.4, 8); this.y += this.vy;
          if (this.hem >= fy + 12) { this.place(this.cx, fy + 12); snd('thud'); snd('pound'); L.shake(6, 18); L.dust(this.cx - 12, fy, 8, -1); L.dust(this.cx + 12, fy, 8, 1); this.setMode('downed'); }
          break;
        }
        case 'downed': {
          this.grounded = true; R.set('downed'); R.wingT = 0.35; R.flapSpeed = 0.05; this.place(this.cx, fy + 12);
          if (mt > (rage ? 60 : 72)) this.setMode('rise2'); // a short daze: the orb already did the damage
          break;
        }
        case 'rise2': {
          R.set('laugh'); R.wingT = 1; R.flapSpeed = 0.3;
          if (mt === 1) { snd('growl'); snd('gust'); }
          this.glide(this.cx, fy - 74, 0.07);
          if (mt > 36) this.setMode('hover2');
          break;
        }
        case 'meteor': {
          this.harm = true; this.facePlayer(); R.set('raise'); R.flapSpeed = 0.22;
          this.glide(this.mid, fy - 86, 0.07);
          const n = rage ? 8 : 6;
          if (mt === 1) { snd('charge'); this.mOff = ((this.mOff || 0) + 1) % 2; }
          if (mt === 30) { snd('roar2'); snd('roar'); L.shake(3, 20); }
          for (let i = 0; i < n; i++) if (mt === 40 + i * 16) {
            const order = [0, 5, 1, 4, 2, 3, 0.5, 4.5];
            const x = i === n - 1 ? p.cx : this.mid - 190 + order[i] * 76 + this.mOff * 38;
            L.add(new Meteor(L, J.clamp(x, 28, W - 28), fy, 58));
          }
          if (mt > 40 + n * 16 + 70) this.setMode('hover2');
          break;
        }
        case 'beam': {
          this.harm = true; R.set('aim'); R.flapSpeed = 0.22;
          const CH = rage ? 76 : 92;
          if (mt === 1) { const s = p.cx < this.mid ? -1 : 1; this.fx = s < 0 ? 46 : W - 46; this.dir = -s; snd('charge'); this.beam = { on: false, ex: 0, x0: 0, x1: 0 }; }
          this.glide(this.fx, fy - 66, 0.09);
          const bm = this.beam, reach = W * 0.66;
          bm.x0 = this.fx + this.dir * 30; bm.x1 = this.fx + this.dir * reach;
          const [tx, ty] = R.swordTip(this.cx, this.hem + this.bobY(), this.dir);
          bm.tx = tx; bm.ty = ty; bm.k = Math.min(1, mt / CH);
          if (mt < CH && mt % 2 === 0) { const a = J.rr(0, TAU); L.particles.add({ x: tx + Math.cos(a) * 18, y: ty + Math.sin(a) * 18, vx: -Math.cos(a) * 1.3, vy: -Math.sin(a) * 1.3, life: 13, color: J.pick(['#ffffff', C.acc, C.sh3]), size: 2, fade: true, glow: true }); }
          if (mt === CH - 30) snd('charge');
          if (mt === CH) { snd('laser'); snd('zap'); L.shake(4, 20); bm.on = true; }
          if (mt >= CH) {
            bm.ex = bm.x0 + this.dir * (mt - CH) * 2.3;
            if (mt % 6 === 0) L.shake(2, 6);
            // hit test: distance from Jamie to the beam segment
            const ax = tx, ay = ty, bx = bm.ex, by = fy, vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
            const k = J.clamp(((p.cx - ax) * vx + (p.y + p.h / 2 - ay) * vy) / l2, 0, 1), dd = Math.hypot(p.cx - (ax + vx * k), p.y + p.h / 2 - (ay + vy * k));
            if (dd < 9 && alive(p) && p.iframes === 0 && !(p.invincible > 0)) p.hurt({ x: bm.ex - this.dir * 8, w: 0 });
            L.particles.burst(bm.ex, fy - 2, 2, { color: ['#ffffff', C.acc, C.sh3], speed: 3, angle: -Math.PI / 2, spread: 2, g: 0.1, life: 18, size: 2, fade: true, glow: true });
            if ((bm.ex - bm.x1) * this.dir >= 0) { this.beam = null; this.setMode('hover2'); }
          }
          break;
        }
        // ============ transformation 2 -> 3: the true demon ============
        case 'trans23': {
          this.intangible = true;
          if (mt < 130) {
            R.set(mt < 40 ? 'hurt' : 'spread'); R.faceOv = 'fury'; R.flapSpeed = 0.4;
            this.glide(this.mid, fy - 70, 0.06);
            if (mt === 40) { snd('roar2'); snd('roar'); snd('charge'); }
            if (mt > 40 && mt % 2 === 0) { const a = J.rr(0, TAU), r = J.rr(60, 120); L.particles.add({ x: this.cx + Math.cos(a) * r, y: this.cy + Math.sin(a) * r, vx: -Math.cos(a) * r / 20, vy: -Math.sin(a) * r / 20, life: 20, color: J.pick(SHADOW.concat(['#ff7a1e'])), size: 3, fade: true, shrink: true, glow: true }); }
            if (mt % 8 === 0) L.shake(2 + mt / 26, 10);
            if (mt > 90) this.flash = 2 + (mt % 6 < 3 ? 3 : 0);
          }
          if (mt === 130) this.becomeDemon();
          if (mt > 130) {
            this.demonRise = Math.max(0, 1 - (mt - 150) / 110);
            if (mt % 10 === 0 && mt < 270) { L.shake(4, 12); snd('crumble'); }
            if (mt === 150) snd('growl');
            if (mt === 236) { snd('roar'); snd('roar2'); L.shake(8, 60); this.jawT = 16; L.add(new Caption(L, 'THE TRUE DEMON', 'VELSCOUR UNBOUND')); }
            if (mt === 300) this.jawT = 0;
            if (mt > 330) { this.seq = 0; this.setMode('idle3'); }
          }
          break;
        }
        // ============ stage 3: the true demon ============
        case 'idle3': { this.eye = 'normal'; this.jawT = 0; if (mt > (rage ? 30 : 50)) this.next(); break; }
        case 'handWait': { this.eye = 'angry'; if (mt > 30 && !this.actHand.busy) this.setMode('idle3'); if (mt > 30 && (this.actHand.state === 'rest' || this.actHand.state === 'tired') && this.actHand.st > 50) this.setMode('idle3'); break; }
        case 'laser': {
          this.eye = 'angry';
          const CH = rage ? 60 : 74, mx = this.headX, my = this.headY + 16;
          if (mt === 1) { snd('charge'); snd('growl'); }
          this.jawT = 18;
          if (mt < CH && mt % 2 === 0) { const a = J.rr(0, TAU); L.particles.add({ x: mx + Math.cos(a) * 34, y: my + Math.sin(a) * 26, vx: -Math.cos(a) * 2, vy: -Math.sin(a) * 1.6, life: 15, color: J.pick(['#ffffff', C.acc, C.sh3, '#ffd860']), size: 2, fade: true, glow: true }); }
          this.laser = mt < CH ? -(mt / CH) : mt < CH + 40 ? 1 : 0;
          if (mt === CH) { snd('laser'); snd('roar2'); L.shake(7, 40); L.hitstop(3); }
          if (mt >= CH && mt < CH + 40) {
            hurtIf(this, { x: mx - 13, y: my, w: 26, h: fy - my });
            L.particles.burst(mx + J.rr(-12, 12), fy - 2, 2, { color: ['#ffffff', C.acc, C.sh3], speed: 3.4, angle: -Math.PI / 2, spread: 2.6, g: 0.1, life: 18, size: 2, fade: true, glow: true });
            if (mt === CH + 4 || (rage && mt === CH + 36)) { L.add(new DarkWave(L, mx - 18, fy, -1, 2.2 + this.round * 0.2)); L.add(new DarkWave(L, mx + 18, fy, 1, 2.2 + this.round * 0.2)); snd('fire'); }
          }
          if (mt > CH + 70) { this.laser = 0; this.setMode('idle3'); }
          break;
        }
        case 'rain': { // doom rain: the whole room burns except two lanes
          this.eye = 'angry'; this.jawT = mt < 60 ? 12 : 4;
          if (mt === 1) { snd('roar2'); snd('roar'); L.shake(5, 30); this.rainN = (this.rainN || 0) + 1; }
          const slotW = 40, n = Math.floor((W - 2 * TS) / slotW), x0 = (W - n * slotW) / 2;
          const SAFE = this.rainN % 2 ? [[2, 8], [4, 6]] : [[1, 9], [3, 7]], I = rage ? 96 : 112;
          for (let k = 0; k < 2; k++) if (mt === 30 + k * I) {
            let first = true;
            for (let s = 0; s < n; s++) { if (SAFE[k].includes(s)) continue; const f = L.add(new FlamePillar(L, x0 + s * slotW + slotW / 2, fy, { warn: rage ? 62 : 72, live: 34, w: 34, h: 200 })); f.quiet = !first; first = false; }
            this.safe = SAFE[k].map((s) => x0 + s * slotW + slotW / 2); this.safeT = (rage ? 62 : 72) + 30;
          }
          if (this.safeT > 0) this.safeT--;
          if (mt > 30 + I + 120) this.setMode('idle3');
          break;
        }
        case 'collapse': { // both hands down: the head slumps and the crown gem lies open
          this.eye = 'dizzy'; this.jawT = 10; this.laser = 0; this.safeT = 0;
          if (mt === 1) { snd('roar'); L.shake(6, 30); }
          this.drop = Math.min(72, this.drop + 3);
          if (this.drop >= 72) { this.gemHits = 0; this.setMode('exposed'); snd('thud'); L.shake(6, 16); L.dust(this.mid - 30, fy, 8, -1); L.dust(this.mid + 30, fy, 8, 1); this.openWindow('gem', 'CLIMB A HAND - STOMP THE CROWN GEM!'); }
          break;
        }
        case 'exposed': {
          this.eye = this.flash > 0 ? 'hurt' : 'dizzy'; this.jawT = 10;
          if (mt % 5 === 0) L.particles.add({ x: this.headX + J.rr(-8, 8), y: this.headY - 60, vy: -J.rr(0.6, 1.6), life: 26, color: J.pick(['#ffffff', '#ff8a70', '#ffe27a']), size: 2, fade: true, glow: true });
          if (mt > 330) { this.closeWindow('gem'); this.setMode('revive'); }
          break;
        }
        case 'revive': {
          this.eye = 'angry'; this.jawT = mt > 30 ? 16 : 0;
          this.drop = Math.max(0, this.drop - 2.4);
          if (mt === 1) { this.round++; snd('growl'); }
          if (mt === 34) { snd('roar'); snd('roar2'); L.shake(7, 40); for (const h of this.hands) { h.hp = 2; if (h.state === 'dazed' || h.state === 'daze') h.set('lift'); } }
          if (mt > 90) this.setMode('idle3');
          break;
        }
        default: break;
      }
      if (this.stage === 3) this.headUpdate();
      else if (this.stage === 2 || this.mode === 'idle1' || this.mode === 'fan') { if (this.t % 5 === 0) L.particles.add({ x: this.cx + J.rr(-10, 10), y: this.hem + J.rr(-4, 2), vy: 0.5, life: 16, color: J.pick([C.sh2, C.sh3]), size: 1, fade: true, glow: true }); }
    }
    slashBox() { const w = 58; return { x: this.dir > 0 ? this.cx - 4 : this.cx - w + 4, y: this.floorY - 24, w, h: 24 }; }
    fireFan(n, off, sp = 1.5) {
      const L = this.level, p = this.p, [px, py] = this.rig.palmPos(this.cx, this.hem, this.dir);
      const base = Math.atan2(p.y + 8 - (py - 6), p.cx - px);
      for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2 + off) * 0.36; L.add(new ShadowOrb(L, px, py - 6, Math.cos(a) * sp, Math.sin(a) * sp)); }
      snd('magic'); snd('fire'); L.shake(2, 8);
      L.particles.burst(px, py - 6, 10, { color: SHADOW, speed: 2.4, life: 16, size: 2, fade: true });
    }
    // t: a tile for the doomed panels, or undefined to seal them with the arena's own floor again
    setFloor(t) {
      const room = this.level.room, ty = Math.floor(this.floorY / TS);
      if (!this.floorOrig) { this.floorOrig = {}; for (const [a, b] of this.pits) for (let x = a; x <= b; x++) this.floorOrig[x] = room.tileAt(x, ty); }
      for (const [a, b] of this.pits) for (let x = a; x <= b; x++) room.setTile(x, ty, t === undefined ? this.floorOrig[x] : t);
      J.tiles.prerender(room);
    }
    collapseFloor(quiet) {
      const L = this.level, fy = this.floorY;
      this.crackK = 0;
      this.setFloor(T.EMPTY);
      this.lava = L.add(new LavaPits(L, this.pits, fy));
      if (quiet) { this.lava.t = 40; return; }
      snd('boom'); snd('break'); snd('thunder'); L.shake(9, 40); L.hitstop(6);
      for (const [a, b] of this.pits) for (let x = a; x <= b; x++) for (let k = 0; k < 4; k++) L.particles.add({ type: 'debris', x: x * TS + 2 + k * 4, y: fy + 4, vx: J.rr(-1.6, 1.6), vy: J.rr(-5, -1), g: 0.3, life: 60, color: '#4a3c3e', color2: '#140a0c' });
      for (const e of L.entities) if (e.kind === 'item' && !e.dead) e.mover = false; // a rolling heart must not drown
    }
    becomeDemon(quiet) {
      const L = this.level, p = this.p, fy = this.floorY;
      if (!quiet) { this.screenFlash = 40; snd('thunder'); snd('boom'); snd('shatter'); L.shake(10, 60); L.hitstop(10); }
      this.clearHazards(true);
      if (this.lava) { this.lava.dead = true; this.lava = null; }
      this.setFloor(); // sealed again
      if (alive(p) && p.y + p.h > fy) { p.y = fy - p.h; p.vy = 0; }
      L.particles.burst(this.cx, this.cy, 50, { color: SHADOW.concat(['#ffffff', '#ff7a1e']), speed: 6, life: 50, size: 3, fade: true, shrink: true });
      this.stage = 3; this.round = 0; this.flash = 0; this.rig.faceOv = null;
      this.demonRise = 1; this.drop = 0; this.headX = this.mid; this.headY = fy - 80;
      this.hands = [L.add(new DemonHand(L, this, -1)), L.add(new DemonHand(L, this, 1))];
      if (!quiet) { this.heart(-1); this.heart(1); }
      this.headUpdate();
    }
    headUpdate() {
      const fy = this.floorY;
      this.jaw += (this.jawT - this.jaw) * 0.15;
      const sway = this.drop > 0 ? 0 : 1;
      this.headX = this.mid + Math.sin(this.t * 0.021) * 8 * sway;
      this.headY = fy - 80 + Math.sin(this.t * 0.045) * 3 * sway + this.drop + this.demonUp();
      // the boss entity itself is the crown gem
      this.w = 26; this.h = 16; this.x = this.headX - 13; this.y = this.headY - 66;
    }
    // ---------------- the end ----------------
    defeat() {
      const L = this.level;
      this.setMode('dead'); this.dying = true; this.hp = 0;
      J.audio.stopSong(); snd('bosshit'); snd('shatter'); L.hitstop(40); L.shake(10, 70);
      L.popScore(this.cx, this.y, 50000, '#ffe27a');
      this.clearHazards(true);
      this.laser = 0; this.safeT = 0; this.eye = 'hurt'; this.jawT = 20; this.screenFlash = 20;
      if (this.hands) this.hands.forEach((h, i) => { h.setPlat(false); h.set('dying'); h.dieAt = 60 + i * 46; });
      this.shaftX = [];
    }
    updateDeath() {
      const L = this.level, mt = this.mt, fy = this.floorY, W = L.room.pxW;
      if (this.stage !== 3) { super.updateDeath(); return; } // (only reachable through debug shortcuts)
      this.jaw += (20 - this.jaw) * 0.1;
      // 0-190: the colossus convulses, light begins to break through the roof
      if (mt < 190) {
        this.headX = this.mid + Math.round(J.rr(-2, 2)); this.headY = fy - 80 + this.drop + Math.round(J.rr(-2, 2));
        if (mt % 9 === 0) { this.blast(this.headX + J.rr(-48, 48), this.headY + J.rr(-70, 24), mt > 120, ['#ffffff', '#ffe27a', '#ff8a2a', this.hurtColor]); L.shake(3 + mt / 40, 10); }
        if (mt % 34 === 10) { this.shaftX.push(W * (0.12 + 0.76 * J.hash(this.shaftX.length, 7, 3))); snd('thunder'); this.screenFlash = 6; for (let k = 0; k < 8; k++) L.particles.add({ type: 'debris', x: this.shaftX[this.shaftX.length - 1] + J.rr(-10, 30), y: L.cam.y - 4, vx: J.rr(-0.6, 0.6), vy: J.rr(0, 2), g: 0.25, life: 90, color: '#4a3c3e', color2: '#140a0c' }); }
        if (mt === 100) { snd('roar'); snd('roar2'); }
      }
      // 190: white-out
      if (mt === 190) {
        this.screenFlash = 70; snd('boom'); snd('shatter'); snd('thunder'); L.shake(12, 80); L.hitstop(12); J.fx.slowmo(L, 60);
        J.fx.shockwave(L, this.headX, this.headY - 30, 150, '#ffffff', '#ffe27a'); J.fx.rays(L, this.headX, this.headY - 30, 16, ['#ffffff', '#ffe27a'], 7);
        this.fling(this.headX, this.headY - 20, 10, 1.6);
        L.particles.burst(this.headX, this.headY - 30, 60, { color: ['#ffffff', '#ffe27a', '#ffb48a', '#8ee0ff'], speed: 7, life: 70, size: 3, fade: true, shrink: true, drag: 0.95 });
      }
      // 190-330: the skull breaks apart in slabs and sinks
      if (mt > 190 && mt < 330) {
        if (mt % 5 === 0) L.particles.add({ type: 'debris', x: this.headX + J.rr(-50, 50), y: this.headY + J.rr(-60, 20), vx: J.rr(-2, 2), vy: J.rr(-3, 0), g: 0.3, life: 70, color: J.pick(['#a2303a', '#6a1c30', '#b89a94']), color2: '#3c1226' });
        if (mt % 20 === 0) { snd('crumble'); L.shake(4, 14); }
        if (mt % 3 === 0) L.particles.add({ x: this.headX + J.rr(-60, 60), y: this.headY + J.rr(-70, 20), vy: -J.rr(0.5, 2), life: 40, color: J.pick(['#ffffff', '#ffe27a', '#fff6c0']), size: 2, fade: true, glow: true });
      }
      if (mt === 330) {
        this.screenFlash = 30; snd('secret'); J.fx.shockwave(L, this.mid, fy - 60, 130, '#ffffff', '#ffe27a');
        L.particles.burst(this.mid, fy - 60, 60, { color: ['#ffffff', '#ffe27a', '#8ee0ff', '#ffb48a'], speed: 6, life: 80, size: 2, fade: true, drag: 0.95 });
        for (let i = 0; i < 20; i++) L.add(new J.Coin(L, this.mid - 6 + J.rr(-40, 40), fy - 70, { loose: true, vx: J.rr(-3, 3), vy: J.rr(-7, -3), life: 460 }));
        L.add(new AfterGlow(L, this.shaftX.slice()));
        L.flashMessage('THE DOMINION IS FREE!');
      }
      if (mt >= 380) {
        this.spawnGoal();
        this.dead = true; L.bossMode = false; L.boss = null; L.lockX = undefined;
        J.audio.playSong(L.def.music);
      }
    }
    // ---------------- drawing ----------------
    draw(ctx, cx, cy) {
      if (this.stage === 3) this.drawDemon(ctx, cx, cy); else this.drawLord(ctx, cx, cy);
      if (this.screenFlash > 0) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.min(1, this.screenFlash / 14) * J.flashK(); ctx.fillRect(0, 0, J.view.w, J.view.h); ctx.globalAlpha = 1; }
    }
    drawLord(ctx, cx, cy) {
      const R = this.rig, X = Math.round(this.cx - cx), bob = this.bobY(), Y = Math.round(this.hem - cy) + bob, fyS = Math.round(this.floorY - cy), d = this.dir, m = this.mode, mt = this.mt;
      const o = { cx, cy };
      if (this.crackK > 0) this.drawCracks(ctx, cx, fyS);
      // --- telegraphs under him ---
      if (m === 'ghost' || m === 'plungeGhost') {
        const on = mt % 6 < 3;
        ctx.fillStyle = on ? C.acc : C.sh3;
        if (m === 'ghost') { // where the blade will sweep
          const b = this.slashBox(), bx = Math.round(b.x - cx);
          for (let x = 0; x < b.w; x += 4) ctx.fillRect(bx + x, fyS - 2, 2, 2);
          const ax = d > 0 ? bx + b.w : bx; for (let k = 0; k < 14; k += 2) ctx.fillRect(ax - d * Math.round(k * k * 0.06), fyS - 4 - k, 2, 2);
        } else { ctx.fillRect(X + d * 6 - 8, fyS - 2, 16, 2); ctx.fillRect(X + d * 6 - 1, fyS - 6, 2, 4); for (let y = fyS - 14; y > Y; y -= 8) ctx.fillRect(X + d * 6 - 1, y, 2, 3); }
      }
      if (m === 'diveAim') {
        const tx = Math.round(this.tx - cx), lock = this.diveLock, on = mt % 4 < 2;
        ctx.fillStyle = lock ? (on ? '#ffffff' : '#ff5a2a') : C.sh3;
        ctx.fillRect(tx - 12, fyS - 2, 24, 2); ctx.fillRect(tx - 16, fyS - 6, 2, 6); ctx.fillRect(tx + 14, fyS - 6, 2, 6); ctx.fillRect(tx - 1, fyS - 8, 2, 6);
        if (lock) for (let k = 1; k < 8; k++) { const px = X + (tx - X) * k / 8, py = Y - 20 + (fyS - Y + 20) * k / 8; ctx.fillRect(Math.round(px), Math.round(py), 2, 2); }
      }
      // --- the beam ---
      const bm = this.beam;
      if (bm && m === 'beam') {
        const x0 = Math.round(Math.min(bm.x0, bm.x1) - cx), x1 = Math.round(Math.max(bm.x0, bm.x1) - cx);
        const on = mt % (bm.on ? 4 : 8) < (bm.on ? 2 : 4);
        ctx.fillStyle = on ? C.acc : C.sh2; ctx.fillRect(x0, fyS - 2, x1 - x0, 2); // the lit floor is the danger zone
        ctx.fillStyle = on ? '#ffffff' : C.sh3; for (let x = x0; x < x1; x += 12) ctx.fillRect(x, fyS - 4, 4, 2);
      }
      // --- dive afterimages ---
      for (let i = 0; i < this.trail.length; i += 2) { ctx.globalAlpha = 0.12 + i * 0.03; R.draw(ctx, this.trail[i] - cx, this.trail[i + 1] - cy, d, { sil: C.sh3, noCape: true }); ctx.globalAlpha = 1; }
      // --- the figure ---
      const kneel = this.grounded && (m === 'stuck' || m === 'downed' || (m === 'unstick' && mt < 10));
      if (m === 'wait' || (m === 'intro' && mt < 50)) { // a shadow on the throne; only the eyes burn
        const sx = Math.round(this.homeX - cx);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, fyS - 16); ctx.clip();
        R.draw(ctx, sx, fyS - 4, d, { sil: '#0a0406', noCape: true, noFlame: true });
        ctx.restore();
        const blink = m === 'intro' ? 1 : this.t % 90 < 84 ? 1 : 0, flare = m === 'intro' ? mt / 50 : 0;
        if (blink) { ctx.fillStyle = flare > 0.5 && mt % 4 < 2 ? '#ffffff' : '#ffe27a'; ctx.fillRect(sx + d * 5 + (d < 0 ? -3 : 0), fyS - 4 - 55, 3, 1); ctx.fillRect(sx + d * 9 + (d < 0 ? -1 : 0), fyS - 4 - 55, 1, 1); if (flare > 0) orbGlow(ctx, sx + d * 6, fyS - 59, Math.round(flare * 6)); }
        return;
      }
      if (this.alpha <= 0.02) return;
      const whiteFlash = this.flash > 0 && this.flash % 6 < 3;
      if (this.ghost) { // afterimage telegraph: a flickering violet silhouette
        ctx.globalAlpha = 0.32 + (mt % 6 < 3 ? 0.26 : 0) + Math.min(0.3, mt / 80);
        R.draw(ctx, X, Y, d, { sil: mt % 6 < 3 ? C.acc : C.sh3, noCape: true });
        ctx.globalAlpha = 1; return;
      }
      if (this.alpha < 1) ctx.globalAlpha = this.alpha;
      const sunk = kneel || this.hem > this.floorY + 1; // knelt, or still climbing out of a kneel: nothing shows through the floor
      if (sunk) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, fyS); ctx.clip(); }
      if (whiteFlash) o.sil = '#ffffff';
      if (m === 'stuck' || m === 'plunge' || (m === 'unstick' && mt < 10)) o.swordClipY = fyS + 1;
      R.draw(ctx, X + (m === 'stuck' && mt % 26 < 6 ? d : 0), Y, d, o);
      if (sunk) ctx.restore();
      if (m === 'stuck' && mt % 30 < 4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X + d * 9, fyS - 9, 1, 5); ctx.fillRect(X + d * 9 - 2, fyS - 7, 5, 1); } // the buried blade glints
      ctx.globalAlpha = 1;
      if (this.vulnerable || m === 'downed') stars(ctx, X + d * 4, Math.round(this.y - cy) - 12, this.t, 13);
      // --- slash crescent ---
      if (this.slashT > 0) {
        const k = 1 - this.slashT / 14, b = this.slashBox(), ox = d > 0 ? Math.round(b.x - cx) : Math.round(b.x + b.w - cx);
        const P = [], Q = [];
        for (let i = 0; i <= 8; i++) { const a = -1.5 + (i / 8) * 2.1, r1 = 56, r2 = 56 - Math.sin((i / 8) * Math.PI) * 15 * (1 - k * 0.6); P.push([ox + d * Math.cos(a) * r1, fyS - 22 + Math.sin(a) * 26 + 18]); Q.push([ox + d * Math.cos(a) * r2, fyS - 22 + Math.sin(a) * (26 - 8) + 16]); }
        ctx.globalAlpha = Math.max(0, 1 - k * k);
        ctx.fillStyle = C.sh2; fillPoly(ctx, P.concat(Q.reverse()));
        ctx.fillStyle = '#ffffff'; polyLine(ctx, P, false, 2);
        ctx.fillStyle = C.acc; polyLine(ctx, P.map(([x, y]) => [x - d * 2, y + 1]), false, 1);
        ctx.globalAlpha = 1;
      }
      // --- charging orbs / beam drawn over the figure ---
      if (bm && m === 'beam') {
        const tx = Math.round(bm.tx - cx), ty = Math.round(bm.ty - cy);
        if (!bm.on) { orb(ctx, tx, ty, 3 + bm.k * 7 + (mt % 4 < 2 ? 1 : 0), [C.sh2, C.acc, '#ffffff']); if (bm.k > 0.4 && mt % 6 < 3) { ctx.fillStyle = C.acc; pxLine(ctx, tx, ty, Math.round(bm.x0 - cx), fyS, 1); } }
        else {
          const ex = Math.round(bm.ex - cx), w = mt % 4 < 2 ? 9 : 7;
          ctx.fillStyle = C.sh2; pxLine(ctx, tx, ty, ex, fyS, w + 4);
          ctx.fillStyle = C.acc; pxLine(ctx, tx, ty, ex, fyS, w);
          ctx.fillStyle = '#ffffff'; pxLine(ctx, tx, ty, ex, fyS, w - 4);
          orb(ctx, tx, ty, 10, [C.sh2, C.acc, '#ffffff']);
          orb(ctx, ex, fyS - 3, 9 + (mt % 4 < 2 ? 2 : 0), [C.acc, '#ffffff']);
        }
      }
      if (m === 'fan' || m === 'volley') { const [px, py] = R.palmPos(X, Y, d); orb(ctx, Math.round(px), Math.round(py) - 8, 3 + Math.min(5, mt / 12) + (mt % 6 < 3 ? 1 : 0), [C.sh2, C.sh3, C.sh4]); }
      if (m === 'trans12' && mt > 44 && mt < 124) orbGlow(ctx, X, Y - 30, Math.round((mt - 44) / 5));
      if (m === 'trans23' && mt > 40) orbGlow(ctx, X, Y - 30, Math.round((mt - 40) / 3));
    }
    // glowing seams and spreading cracks on the floor panels that are about to fall into the lava
    drawCracks(ctx, cx, fyS) {
      const k = this.crackK, on = this.t % (k > 0.6 ? 4 : 8) < (k > 0.6 ? 2 : 4);
      for (const [a, b] of this.pits) {
        const x0 = a * TS - cx, x1 = (b + 1) * TS - cx, sh = Math.round(3 + 13 * k);
        ctx.fillStyle = on ? '#ffd860' : '#ff7a1e';
        ctx.fillRect(x0, fyS, 1, sh); ctx.fillRect(x1 - 1, fyS, 1, sh);
        if (k > 0.5) ctx.fillRect(x0, fyS, x1 - x0, 1);
        for (let tx = a; tx <= b; tx++) for (let c = 0; c < 1 + Math.floor(k * 3); c++) {
          let x = tx * TS - cx + 2 + Math.floor(J.hash(tx, c, 5) * 12);
          const len = Math.round((5 + J.hash(tx, c, 9) * 11) * Math.min(1, k * 1.6));
          ctx.fillStyle = c % 2 ? '#ff7a1e' : on ? '#ffd860' : '#ff5a2a';
          for (let i = 0; i < len; i++) { ctx.fillRect(x, fyS + i, 1, 1); if (J.hash(tx * 7 + c, i, 2) > 0.55) x += J.hash(tx, i, c + 3) > 0.5 ? 1 : -1; }
        }
      }
    }
    drawDemon(ctx, cx, cy) {
      const m = this.mode, mt = this.mt, fyS = Math.round(this.floorY - cy);
      const X = Math.round(this.headX - cx), Y = Math.round(this.headY - cy), p = this.p;
      const pop = this.impactF > 0; if (pop) this.impactF--;
      const sil = pop || (this.flash > 0 && this.flash % 6 < 3 && m !== 'dead') ? { sil: '#ffffff' } : {};
      const dead = m === 'dead', crumble = dead && mt > 190;
      // doom rain: safe lanes get a column of light
      if (this.safeT > 0 && this.safe) for (const sx of this.safe) { const x = Math.round(sx - cx); ctx.fillStyle = this.safeT % 10 < 5 ? '#fff6c0' : '#8ee0ff'; ctx.fillRect(x - 14, fyS - 2, 28, 2); for (let k = 0; k < 3; k++) { const y = fyS - 12 - k * 7 + (this.t % 14 < 7 ? 0 : -1); ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x - 2, y + 1, 5, 1); ctx.fillRect(x - 1, y + 2, 3, 1); ctx.fillRect(x, y + 3, 1, 1); } }
      if (dead && this.shaftX.length) shafts(ctx, this.shaftX, cx, Math.min(0.2, mt / 600 + 0.06), mt);
      if (crumble) { this.drawCrumble(ctx, X, Y, fyS); return; }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, fyS); ctx.clip();
      // horns
      A.draw(ctx, 'dem_horn', X + 36, Y - 46, sil); A.draw(ctx, 'dem_horn', X - 36, Y - 46, Object.assign({ flip: true }, sil));
      // maw
      const jo = Math.round(this.jaw);
      ctx.fillStyle = '#12060e'; ctx.fillRect(X - 31, Y - 4, 62, jo + 12);
      if (jo > 4) { const hot = this.laser ? 1 : 0.4; ctx.fillStyle = hot === 1 ? C.acc : '#6a1c30'; ctx.fillRect(X - 20, Y + 4, 40, jo); ctx.fillStyle = hot === 1 ? '#ffffff' : '#a2303a'; ctx.fillRect(X - 10, Y + 6, 20, Math.max(1, jo - 4)); }
      A.draw(ctx, 'dem_jaw', X, Y + jo + 1, sil);
      A.draw(ctx, 'dem_skull', X, Y, sil);
      // eyes: track Jamie
      if (!sil.sil) for (const s of [-1, 1]) {
        const ex = X + s * 22, ey = Y - 25;
        if (this.eye === 'dizzy') { ctx.fillStyle = '#ffe27a'; const a = this.t * 0.2 * s; for (let k = 0; k < 4; k++) { const r = 1 + k * 1.3; ctx.fillRect(Math.round(ex + Math.cos(a + k * 1.6) * r), Math.round(ey + Math.sin(a + k * 1.6) * r * 0.7), 2, 2); } continue; }
        const dx = J.clamp((p.cx - cx - ex) / 40, -3, 3), dy = J.clamp((p.y - cy - ey) / 40, -1, 2);
        const blink = this.t % 170 > 164;
        if (blink && this.eye === 'normal') { ctx.fillStyle = '#6a1c30'; ctx.fillRect(ex - 6, ey + 1, 12, 2); continue; }
        ctx.fillStyle = this.eye === 'angry' ? '#ff5a2a' : '#ffb020'; J.pxDisc(ctx, ex, ey, 5);
        ctx.fillStyle = this.eye === 'angry' ? '#ffd860' : '#ffe27a'; J.pxDisc(ctx, ex + Math.round(dx * 0.4), ey + Math.round(dy * 0.4), 3);
        ctx.fillStyle = '#12060e';
        if (this.eye === 'hurt') ctx.fillRect(ex - 1 + Math.round(dx), ey - 1 + Math.round(dy), 2, 2);
        else ctx.fillRect(ex - 1 + Math.round(dx), ey - 4 + Math.round(dy), 2, 8);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(ex - 2 + Math.round(dx), ey - 3 + Math.round(dy), 1, 2);
        // scowling lid
        ctx.fillStyle = '#1c0a16'; for (let k = 0; k < 14; k++) { const lx = ex + s * (k - 7), ly = ey - 7 + Math.round((this.eye === 'angry' ? 0.5 : 0.25) * (14 - k)); ctx.fillRect(lx, ly - 4, 1, 4); }
      }
      // the crown gem
      const gx = X, gy = Y - 55, ex = m === 'exposed', pulse = Math.sin(this.t * (ex ? 0.3 : 0.08));
      if (ex) { ctx.fillStyle = '#ffffff'; const a = this.t * 0.06; for (let i = 0; i < 6; i++) { const ax = Math.cos(a + i * TAU / 6), ay = Math.sin(a + i * TAU / 6); pxLine(ctx, gx + ax * 11, gy + ay * 11, gx + ax * (17 + pulse * 3), gy + ay * (17 + pulse * 3), 1); } }
      orb(ctx, gx, gy, 7, ex ? ['#ff8a70', '#ffd0c0', '#ffffff'] : ['#981832', '#de3048', '#ff8a70']);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(gx - 3, gy - 4, 2, 2);
      if (!sil.sil) { ctx.fillStyle = '#4e0c22'; const cr = Math.min(3, Math.floor((8 - this.hp) / 2)); if (cr > 0) { ctx.fillRect(gx + 1, gy - 5, 1, 4); ctx.fillRect(gx + 2, gy - 2, 1, 2); } if (cr > 1) { ctx.fillRect(gx - 4, gy + 1, 3, 1); ctx.fillRect(gx - 2, gy + 2, 1, 3); } if (cr > 2) { ctx.fillRect(gx + 2, gy + 2, 3, 1); ctx.fillRect(gx - 1, gy - 1, 2, 1); } }
      ctx.restore();
      if (ex && this.t % 30 < 20) { ctx.fillStyle = '#ffffff'; const by = gy - 22 - (this.t % 30 < 10 ? 2 : 0); ctx.fillRect(gx - 4, by, 9, 3); ctx.fillRect(gx - 3, by + 3, 7, 1); ctx.fillRect(gx - 2, by + 4, 5, 1); ctx.fillRect(gx - 1, by + 5, 3, 1); ctx.fillRect(gx, by + 6, 1, 1); }
      if (ex || m === 'collapse') { stars(ctx, X - 30, Y - 74, this.t, 14); stars(ctx, X + 30, Y - 74, this.t + 20, 14); }
      // mouth laser
      if (this.laser) {
        const my = Y + 12;
        if (this.laser < 0) { const k = -this.laser; orb(ctx, X, my + 2, 3 + k * 9 + (mt % 4 < 2 ? 1 : 0), [C.sh2, C.acc, '#ffffff']); if (mt % 6 < 3) { ctx.fillStyle = C.acc; for (let y = my + 16; y < fyS; y += 6) ctx.fillRect(X - 1, y, 2, 3); ctx.fillRect(X - 14, fyS - 2, 28, 2); } }
        else {
          const w = mt % 4 < 2 ? 30 : 26;
          ctx.fillStyle = C.sh2; ctx.fillRect(X - w / 2 - 3, my, w + 6, fyS - my);
          ctx.fillStyle = C.acc; ctx.fillRect(X - w / 2, my, w, fyS - my);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(X - w / 4, my, w / 2, fyS - my);
          for (let y = my; y < fyS; y += 7) { ctx.fillStyle = '#ffd0a0'; ctx.fillRect(X - w / 2 + ((y * 3 + mt * 5) % w), y, 2, 4); }
          orb(ctx, X, fyS - 4, 16 + (mt % 4 < 2 ? 3 : 0), [C.acc, '#ffffff']);
        }
      }
    }
    // the skull shears into slabs that slide apart, sink and fade into the light
    drawCrumble(ctx, X, Y, fyS) {
      const k = (this.mt - 190) / 140, sk = A.get('dem_skull'), jw = A.get('dem_jaw'), dS = A.defs.dem_skull, dJ = A.defs.dem_jaw;
      if (!sk || k >= 1) return;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, J.view.w, fyS); ctx.clip();
      const SL = 8;
      for (let sy = 0, i = 0; sy < dS.h; sy += SL, i++) {
        const delay = (dS.h - sy) / dS.h * 0.45, kk = J.clamp((k - delay) / 0.5, 0, 1);
        if (kk >= 1) continue;
        ctx.globalAlpha = 1 - kk;
        const ox = Math.round((i % 2 ? 1 : -1) * kk * (10 + i * 2)), oy = Math.round(kk * kk * 70);
        ctx.drawImage(sk, 0, sy, dS.w, SL, X - dS.ax + ox, Y - dS.ay + sy + oy, dS.w, SL);
      }
      const kj = J.clamp(k / 0.6, 0, 1);
      if (kj < 1) { ctx.globalAlpha = 1 - kj; ctx.drawImage(jw, X - dJ.ax, Y + 20 + Math.round(kj * 60)); }
      for (const s of [-1, 1]) { const kh = J.clamp(k / 0.8, 0, 1); ctx.globalAlpha = 1 - kh; ctx.save(); ctx.translate(X + s * 36, Y - 46 + Math.round(kh * kh * 90)); ctx.rotate(s * Math.floor(kh * 4) * 0.2); A.draw(ctx, 'dem_horn', 0, 0, { flip: s < 0 }); ctx.restore(); }
      ctx.globalAlpha = 1; ctx.restore();
    }
  }
  function orbGlow(ctx, x, y, r) { if (r < 1) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; ctx.fillStyle = '#ff4a3a'; J.pxDisc(ctx, x, y, r + 3); ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, x, y, Math.max(1, r - 2)); ctx.restore(); }

  J.registerBoss('velscour', Velscour);

  // The Obsidian Throne Room: 30 x 16, door at the left, two one-way galleries, the throne at the right.
  // In stage 2 the three floor panels at tiles 6-8, 13-16 and 21-23 fall into lava; stage 3 seals them with obsidian.
  J.BOSS_ARENAS = J.BOSS_ARENAS || {};
  J.BOSS_ARENAS.velscour = () => {
    const t = new J.RoomBuilder(30, 16, { theme: 'throne', music: 'boss', bossGoal: [26, 13] });
    t.fill(0, 0, 29, 1, '#'); t.ground(0, 29, 14); t.fill(0, 0, 0, 15, '#'); t.fill(29, 0, 29, 15, '#');
    t.door(2, 13, {});
    t.str(3, 10, '----'); t.str(23, 10, '----');
    t.set(8, 8, 'T'); t.set(12, 6, 'T'); t.set(17, 6, 'T'); t.set(21, 8, 'T');
    t.e(22, 13, 'boss:velscour');
    return t.room();
  };
})();
