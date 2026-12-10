'use strict';
/* Title logo: draws the owner's logo art (J.LOGO_ART, src/logo_data.js) in place of the old
   font logo. It drops in with a springy bounce, bobs, catches a glint now and then and twinkles.
   Falls back to the font logo (ui.logo) until the image has decoded. */
(() => {
  const ui = J.ui, fontLogo = ui.logo;
  const arts = (J.LOGO_ART || []).map((a) => {
    const img = new Image(), o = { w: a.w, h: a.h, img, ready: false, mask: null, shadow: null };
    img.onload = () => {
      // a white silhouette of the logo for the glint, made once
      const m = J.makeCanvas(a.w, a.h);
      m.ctx.drawImage(img, 0, 0); m.ctx.globalCompositeOperation = 'source-in';
      m.ctx.fillStyle = '#ffffff'; m.ctx.fillRect(0, 0, a.w, a.h);
      const sh = J.makeCanvas(a.w, a.h); // dark silhouette for the drop shadow
      sh.ctx.drawImage(img, 0, 0); sh.ctx.globalCompositeOperation = 'source-in';
      sh.ctx.fillStyle = '#1a0c24'; sh.ctx.fillRect(0, 0, a.w, a.h);
      // top surface: for each column the first opaque row (or -1), so actors can stand on the logo
      const d = m.ctx.getImageData(0, 0, a.w, a.h).data, top = new Int16Array(a.w).fill(-1);
      for (let cx = 0; cx < a.w; cx++) for (let cy = 0; cy < a.h; cy++) if (d[(cy * a.w + cx) * 4 + 3] > 0) { top[cx] = cy; break; }
      o.mask = m; o.shadow = sh; o.top = top; o.ready = true;
    };
    img.src = a.src;
    return o;
  });
  let fxc = null; // reusable scratch canvas for the glint band
  // the largest size that fits the view (at most 86% of its width and 47% of its height)
  const pick = () => {
    const vw = J.view.w, vh = J.view.h;
    let best = null;
    for (const a of arts) if (a.ready && a.w <= vw * 0.86 && a.h <= vh * 0.47 && (!best || a.w > best.w)) best = a;
    return best || arts.find((a) => a.ready) || null;
  };
  // where the logo sits once it lands (top edge), for layouts that want to place things under it
  ui.logoBox = () => {
    const a = pick();
    if (!a) return null;
    const top = Math.max(4, Math.round(J.view.h * 0.035));
    return { x: Math.round((J.view.w - a.w) / 2), y: top, w: a.w, h: a.h };
  };
  // drop-in: falls from above, lands at frame 22, two springy bounces, settled by frame 48
  const dropY = (t) => {
    if (t >= 48) return 0;
    if (t < 22) { const k = t / 22; return -Math.round((1 - k * k) * 150); }
    if (t < 36) { const k = (t - 22) / 14; return -Math.round(Math.sin(k * Math.PI) * 10); }
    const k = (t - 36) / 12; return -Math.round(Math.sin(k * Math.PI) * 3);
  };
  const sparks = [];
  // a damped spring the title show can kick (e.g. Jamie landing on the logo): ui.logoNudge(px)
  const spring = { y: 0, v: 0, t: -1 };
  ui.logoNudge = (px) => { spring.v += px * 0.35; };
  /* Where the logo is right now (after drop-in, bob and spring), in view pixels:
     { x, y, w, h, surfaceY(viewX) -> view y of the logo's top edge at that column (null off the art),
       settled: true once the drop-in has finished }. Null until the art has decoded. */
  ui.logoPos = null;
  ui.logo = (ctx, cx, y, t, scale) => {
    const a = pick();
    if (!a) { fontLogo(ctx, cx, y, t, scale); return; }
    t = t || 0;
    const x = Math.round(cx - a.w / 2);
    const top = Math.max(4, Math.round(J.view.h * 0.035));
    const bob = t >= 48 ? Math.round(Math.sin((t - 48) * 0.05) * 1.5) : 0;
    if (spring.t !== t) { // integrate once per title frame
      spring.t = t; spring.v += -spring.y * 0.18; spring.v *= 0.82; spring.y += spring.v;
      if (Math.abs(spring.y) < 0.05 && Math.abs(spring.v) < 0.05) { spring.y = 0; spring.v = 0; }
    }
    const ly = top + dropY(t) + bob + Math.round(spring.y);
    ui.logoPos = { x, y: ly, w: a.w, h: a.h, settled: t >= 48,
      surfaceY: (vx) => { const c = Math.round(vx) - x; return c < 0 || c >= a.w || a.top[c] < 0 ? null : ly + a.top[c]; } };
    // soft drop shadow on the scenery
    ctx.save(); ctx.globalAlpha = 0.3; ctx.drawImage(a.shadow, x + 3, ly + 4); ctx.restore();
    ctx.drawImage(a.img, x, ly);
    // landing: a white flash on the logo and a burst of sparks under it
    if (t === 22 || t === 36) {
      for (let i = 0; i < (t === 22 ? 18 : 8); i++) sparks.push({ x: x + 20 + Math.random() * (a.w - 40), y: ly + a.h - 6, vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 2.2 - 0.4, l: 22 + Math.random() * 14 });
      if (t === 22 && J.audio && J.audio.play) J.audio.play('land');
    }
    if (t >= 22 && t < 28) { ctx.save(); ctx.globalAlpha = (28 - t) / 6 * 0.7 * (J.flashK ? J.flashK() : 1); ctx.drawImage(a.mask, x, ly); ctx.restore(); }
    // glint: a slanted white band sweeps across the letters every 4 s
    const gt = (t - 60) % 240;
    if (t >= 60 && gt < 40) {
      if (!fxc || fxc.width !== a.w || fxc.height !== a.h) fxc = J.makeCanvas(a.w, a.h);
      const g = fxc.ctx; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, a.w, a.h);
      const bx = Math.round(-a.h + (a.w + a.h * 2) * (gt / 40));
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.moveTo(bx, 0); g.lineTo(bx + 14, 0); g.lineTo(bx + 14 - a.h * 0.5, a.h); g.lineTo(bx - a.h * 0.5, a.h); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.3)';
      g.beginPath(); g.moveTo(bx + 20, 0); g.lineTo(bx + 25, 0); g.lineTo(bx + 25 - a.h * 0.5, a.h); g.lineTo(bx + 20 - a.h * 0.5, a.h); g.closePath(); g.fill();
      g.globalCompositeOperation = 'destination-in'; g.drawImage(a.img, 0, 0);
      ctx.drawImage(fxc, x, ly);
    }
    // twinkles on the letters
    if (t >= 48 && t % 37 === 0) sparks.push({ x: x + 40 + Math.random() * (a.w - 80), y: ly + 8 + Math.random() * (a.h - 24), vx: 0, vy: 0, l: 18, tw: true });
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx; s.y += s.vy; if (!s.tw) s.vy += 0.12;
      if (--s.l <= 0) { sparks.splice(i, 1); continue; }
      const px = Math.round(s.x), py = Math.round(s.y);
      if (s.tw) { // 4-point star that grows and shrinks
        const r = s.l > 9 ? Math.round((18 - s.l) / 3) : Math.round(s.l / 3);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(px - r, py, r * 2 + 1, 1); ctx.fillRect(px, py - r, 1, r * 2 + 1);
        ctx.fillStyle = '#fff6c0'; ctx.fillRect(px, py, 1, 1);
      } else { ctx.fillStyle = s.l > 12 ? '#fff6c0' : '#ffb040'; ctx.fillRect(px, py, s.l > 12 ? 2 : 1, s.l > 12 ? 2 : 1); }
    }
    if (sparks.length > 60) sparks.splice(0, sparks.length - 60);
  };
})();
