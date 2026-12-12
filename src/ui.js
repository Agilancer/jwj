'use strict';
/* UI: HUD, prompts, menus and every non-gameplay scene: title (options, new-game confirm,
   credits), intro cards, pause, results, game over, the ending and the credits roll.
   All drawing is whole-pixel rects and cached sprites, and every scene lays itself out from
   J.view.w x J.view.h (from about 300 x 190 up). The world map is src/map.js (J.ui.map); the
   simple map kept here is only a fallback for when that file is missing. */
(() => {
  const F = J.font;
  const A = J.art;
  const OUT = '#2a1631';
  const ui = {};
  J.ui = ui;
  const clamp = J.clamp;
  const flashK = () => (J.flashK ? J.flashK() : 1);
  const shakeOn = () => J.save.opts.shake !== false;

  const text = (ctx, s, x, y, o = {}) => F.draw(ctx, s, Math.round(x), Math.round(y), Object.assign({ color: '#fff6d8', outline: OUT }, o));
  ui.text = text;
  const panel = (ctx, x, y, w, h, fill = 'rgba(28,16,44,0.86)', edge = '#fff6d8') => {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = OUT; ctx.fillRect(x - 2, y - 1, w + 4, h + 2); ctx.fillRect(x - 1, y - 2, w + 2, h + 4);
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = edge; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 1, y + 1, w - 2, Math.floor(h / 3));
  };
  ui.panel = panel;

  // ======================= HUD =======================
  ui.drawHUD = (ctx, L) => {
    const p = L.player, S = J.session;
    // keep clear of notches and (on touch) the pause button in the top-right corner
    const sl = J.view.safeL || 0, sr = J.view.safeR || 0, st = J.view.safeT || 0;
    const touchUI = document.body.classList.contains('touch') && !document.body.classList.contains('hide-touch');
    const rightPad = touchUI ? Math.ceil(54 * (J.view.dpr || 1) / J.view.scale) + 4 : 6;
    ctx.save(); ctx.translate(sl, st);
    let vw = J.view.w - sl - sr;
    // hearts
    for (let i = 0; i < 3; i++) {
      const full = i < p.hearts;
      text(ctx, '@', 6 + i * 9, 5, { color: full ? '#ff4a5a' : '#5a3a5a', outline: OUT });
      if (full && p.hearts === 1 && L.t % 30 < 15) text(ctx, '@', 6 + i * 9, 5, { color: '#ffb0b0', outline: OUT });
    }
    // lives
    A.draw(ctx, 'j_head', 4, 13, {});
    text(ctx, 'x' + S.lives, 19, 18);
    // coins
    A.draw(ctx, 'coin_s', 38, 13, {});
    text(ctx, 'x' + String(S.coins).padStart(2, '0'), 43, 5);
    // gems
    for (let i = 0; i < 3; i++) A.draw(ctx, L.gems[i] ? 'gem_s' : 'gem_empty', 72 + i * 10, 12, {});
    // the two ability slots (boxes tagged with their buttons; see J.hudSlots in abilities.js)
    // (y 5: the boxes sit clear of the screen top, centred on the hearts / lives block at the left)
    const px = J.hudSlots ? J.hudSlots.draw(ctx, L, 108, 5) + 6 : 108;
    // passive and timed power-ups follow, in smaller frames (centred on the same line)
    if (p.lantern || p.invincible > 0 || p.mega > 0 || p.magnet > 0 || p.shield || L.slowmo > 0) {
      let x = px + 1;
      const icon = (k, frac) => { panel(ctx, x - 1, 6, 18, 18, 'rgba(28,16,44,0.6)', '#8a7aa8'); A.draw(ctx, J.POWER_ICON[k], x + 8, 23, {}); if (frac !== undefined) { ctx.fillStyle = OUT; ctx.fillRect(x + 1, 23, 14, 3); ctx.fillStyle = frac > 0.25 ? '#9be466' : '#ff6a5a'; ctx.fillRect(x + 2, 24, Math.round(12 * frac), 1); } x += 20; };
      if (!J.hudSlots && p.power) icon(p.power);
      if (p.lantern) icon('lantern');
      if (p.shield) icon('shield');
      if (p.invincible > 0) icon('soda', p.invincible / 600);
      if (p.mega > 0) icon('muffin', p.mega / 600);
      if (p.magnet > 0) icon('magnet', p.magnet / 1200);
      if (L.slowmo > 0) icon('watch', L.slowmo / 480);
    }
    // score + level
    const sc = String(S.score).padStart(7, '0');
    text(ctx, sc, vw - rightPad - F.width(sc), 5, { align: 'left' });
    // level name: only for the first few seconds, on a dark strip so it reads on any sky
    if (L.t < 300) {
      const nm = L.def.short || ('L' + L.index), nw = F.width(nm), a = Math.min(1, (300 - L.t) / 40);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(20,10,30,0.6)'; ctx.fillRect(vw - rightPad - nw - 3, 14, nw + 6, 10);
      text(ctx, nm, vw - rightPad - nw, 15, { color: '#fff6d8' });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    vw = J.view.w; // centred elements below use the full view
    // boss bar: drawn at the top under the HUD row by boss.js (J.drawBossBar); old bottom bar as a fallback
    if (L.boss && !L.boss.dead && J.drawBossBar) J.drawBossBar(ctx, L);
    else if (L.boss && !L.boss.dead) {
      const b = L.boss, w = Math.min(160, vw - 120), x = Math.round(vw / 2 - w / 2), y = J.view.h - 16;
      panel(ctx, x - 4, y - 10, w + 8, 18, 'rgba(28,16,44,0.8)', '#ffb26a');
      text(ctx, b.name, vw / 2, y - 7, { align: 'center', color: '#ffd27a' });
      ctx.fillStyle = OUT; ctx.fillRect(x, y + 2, w, 4);
      const seg = w / b.maxHp;
      for (let i = 0; i < b.maxHp; i++) { ctx.fillStyle = i < b.hp ? '#ff4a5a' : '#4a2a3a'; ctx.fillRect(Math.round(x + i * seg + 1), y + 3, Math.round(seg - 2), 2); }
    }
    // boss title card
    if (L.bossCard) {
      const t = L.bossCard.t, a = Math.min(1, t / 15, (150 - t) / 20);
      ctx.globalAlpha = Math.max(0, a);
      const y = Math.round(J.view.h * 0.3);
      ctx.fillStyle = 'rgba(20,8,24,0.75)'; ctx.fillRect(0, y - 6, vw, 34);
      ctx.fillStyle = '#ffb26a'; ctx.fillRect(0, y - 6, vw, 1); ctx.fillRect(0, y + 27, vw, 1);
      F.gradient(ctx, L.bossCard.name, Math.round(vw / 2 - F.width(L.bossCard.name, 2) / 2), y, 2, ['#ffffff', '#ffd27a', '#ff7a2a'], OUT, 2);
      text(ctx, L.bossCard.sub, vw / 2, y + 18, { align: 'center', color: '#e8c0ff' });
      ctx.globalAlpha = 1;
    }
    // flash messages
    let my = Math.round(J.view.h * 0.22);
    for (const m of L.messages) {
      const a = Math.min(1, m.t / 8, (120 - m.t) / 20);
      ctx.globalAlpha = Math.max(0, a);
      text(ctx, m.text, vw / 2, my - Math.min(6, m.t / 2), { align: 'center', color: '#ffe27a' });
      ctx.globalAlpha = 1; my += 11;
    }
    // first-level control hints (only while relevant)
    if (L.def.hints && L.hintsOn !== false) {
      for (const h of L.def.hints) {
        const x = h.x * 16 - L.cam.ix, y = h.y * 16 - L.cam.iy;
        if (x < -80 || x > vw + 80) continue;
        const s = J.input.lastDevice === 'keys' ? h.k : h.t;
        if (!s) continue;
        panel(ctx, x - F.width(s) / 2 - 4, y - 4, F.width(s) + 8, 13, 'rgba(28,16,44,0.7)', '#ffe27a');
        text(ctx, s, x, y - 1, { align: 'center' });
      }
    }
  };

  // ======================= WORLD / LEVEL FACTS =======================
  // names and themes of every level, so cards and credits work before a level file is loaded
  const FALLBACK = {
    1: ['Sunny Meadows', 'meadow'], 2: ['Mushroom Woods', 'forest'], 3: ['Crystal Caverns', 'cave'], 4: ['Sunset Sands', 'desert'], 5: ['Grumble Keep', 'castle'],
    6: ['Frosty Peaks', 'snow'], 7: ['Tidepool Bay', 'beach'], 8: ['Cloud Kingdom', 'sky'], 9: ['Gear Works', 'factory'], 10: ['Molten Citadel', 'lava'],
    11: ['Tanglevine Jungle', 'jungle'], 12: ['Murkmire Swamp', 'swamp'], 13: ['Sunken Temple', 'temple'], 14: ['Thunder Falls', 'falls'], 15: ['Canopy Crown', 'canopy'],
    16: ['Pumpkin Hollow', 'pumpkin'], 17: ['Gravestone Grove', 'graveyard'], 18: ['Haunted Manor', 'manor'], 19: ['Clocktower Climb', 'clocktower'], 20: ['Phantom Opera', 'opera'],
    21: ['Gumdrop Hills', 'gumdrop'], 22: ['Chocolate River', 'choco'], 23: ['Toybox Town', 'toybox'], 24: ['Carnival Coaster', 'carnival'], 25: ['Big Top', 'bigtop'],
    26: ['Moonlit Dunes', 'moon'], 27: ['Comet Canyon', 'comet'], 28: ['Orbital Station', 'station'], 29: ['Nebula Gardens', 'nebula'], 30: ['Mothership Core', 'mothership'],
    31: ['Coral Catacombs', 'coral'], 32: ['Shipwreck Shoals', 'wreck'], 33: ['Stormbreak Cliffs', 'storm'], 34: ["Titan's Spine", 'ruins'], 35: ["Leviathan's Lair", 'lair'],
    36: ['Ashen Wastes', 'ashen'], 37: ['Bonefield Bridge', 'bone'], 38: ['Obsidian Labyrinth', 'obsidian'], 39: ['Gauntlet of Echoes', 'echo'], 40: ['Throne of Velscour', 'throne'],
  };
  const defCache = {};
  ui.levelDef = (n) => J.LEVELS[n - 1] || defCache[n] || (defCache[n] = { name: (FALLBACK[n] || ['Level ' + n])[0], theme: (FALLBACK[n] || [0, 'meadow'])[1], tagline: '', boss: n % 5 === 0, secrets: 3, par: 240, missing: true });
  ui.worldOf = (n) => clamp(Math.ceil(n / 5), 1, 8);
  const worldName = (w) => ((J.WORLDS && J.WORLDS[w - 1]) ? J.WORLDS[w - 1].name : 'World ' + w).toUpperCase();
  const bgOf = (theme) => { const th = J.tiles.THEMES[theme]; return th && th.bg ? th.bg : theme; };
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s) % 60).padStart(2, '0');
  // per world: boss, accent, letter style, the credits vignette background and the cast
  // (cast entries: [name, sprite prefix (frames prefix1..prefixN), flies?])
  const WORLD = [
    { boss: 'KING GRUMBLE', kind: 'king', sty: 'gold', acc: '#9be466', bg: 'meadow', walk: 'king_walk', sil: 'king_idle1', rim: '#ffe27a', sub: 'SUNSHINE AND SEA BREEZE',
      cast: [['GRUMBLEBUG', 'bug'], ['TOADSTOOL TOT', 'e_tot'], ['BUSY BEE', 'bee', 1], ['ACORN KNIGHT', 'e_acorn'], ['HOOT OWL', 'e_owl', 1], ['GEODE GOLEM', 'e_golem'], ['CACTUS KID', 'e_cactus'], ['CASTLE GUARD', 'e_guard']] },
    { boss: 'BARON GLOOMHORN', kind: 'baron', sty: 'ice', acc: '#a8d8ff', bg: 'snow', walk: 'baron_walk', sil: 'baron_idle1', rim: '#ff8a4a', sub: 'SNOW, STEAM AND FIRE',
      cast: [['PENGUIN', 'e_penguin'], ['YETI', 'e_yeti'], ['SNAP CRAB', 'e_crab'], ['GULL', 'e_gull', 1], ['NIMBO', 'e_nimbo', 1], ['GEARBOT', 'e_gearbot'], ['IMP', 'e_imp'], ['SHADE', 'e_shade', 1]] },
    { boss: 'QUEEN THORNELIA', kind: 'thornelia', sty: 'mint', acc: '#52e0a0', bg: 'jungle', rim: '#c8ff7a', sub: 'DEEP GREEN AND DRIPPING',
      cast: [['SNAPJAW', 'ec_chomp', 1], ['COCOMONK', 'ec_monk'], ['BOGGLOB', 'ec_glob'], ['FUZZPEDE', 'ec_fuzz'], ['PUFFSEED', 'ec_puff'], ['SHELLBACK', 'ec_shell'], ['TIKI STOMPER', 'ec_tiki']] },
    { boss: 'MAESTRO PHANTASMO', kind: 'phantasmo', sty: 'grape', acc: '#c8a8f0', bg: 'pumpkin', rim: '#9ef0c8', sub: 'WHERE IT IS ALWAYS MIDNIGHT',
      cast: [['SHYGEIST', 'ec_shy', 1], ["JACK-O'-TROT", 'ec_jack'], ['GRAVE GRABBER', 'ec_grab'], ['MR. VANISH', 'ec_van'], ['BONESTACK', 'ec_skull_walk'], ['OPERA MASKS', 'ec_mask_joy', 1]] },
    { boss: 'JESTER JANGLES', kind: 'jangles', sty: 'rose', acc: '#ffa8d0', bg: 'gumdrop', rim: '#ffd23e', sub: 'SWEET TOOTH PARADISE',
      cast: [['GUMMY', 'ed_gummy'], ['TIN TROOPER', 'ed_trooper'], ['JUGGLER', 'ed_juggler'], ['BIG BARNABY', 'ed_barnaby'], ['TAFFY', 'ed_taffy'], ['BONBON BEAR', 'ed_bonbear'], ['RUBBER DUCKY', 'ed_ducky']] },
    { boss: 'OVERSEER ZORB-9', kind: 'zorb', sty: 'sky', acc: '#a8b8ff', bg: 'nebula', rim: '#7affb4', sub: 'ABOVE THE CLOUDS, AMONG THE STARS',
      cast: [['LUNABUN', 'ed_lunabun'], ['SNATCHER', 'ed_ufo', 1], ['PEEPER', 'ed_peeper', 1], ['GRUMBLEROCK', 'ed_meteor'], ['BOLT-O', 'ed_bolto'], ['BLINX', 'ed_blinx'], ['TWINKLES', 'ed_twinkle', 1]] },
    { boss: 'CAPTAIN KRAKENBEARD', kind: 'kraken', sty: 'sea', acc: '#5ad8d8', bg: 'coral', rim: '#8ef0ff', sub: 'WRECKS, REEFS AND RAIN',
      cast: [['GLOOMGILL', 'e_angler', 1], ['INKLING', 'e_inkling', 1], ['FERRYBACK', 'e_turtle'], ['POLLY ROGER', 'e_parrot', 1], ['GUSTY', 'e_gusty', 1], ['RUIN SENTINEL', 'e_sentinel', 1], ['SLINGSTAR', 'e_star']] },
    { boss: 'THE DEMON LORD VELSCOUR', kind: 'velscour', sty: 'ruby', acc: '#ff6a5a', bg: 'ashen', rim: '#ff6a3a', sub: 'THE DEMON LORD IS WAITING',
      cast: [['DREAD KNIGHT', 'e_dknight'], ['RATTLEBONES', 'e_rattle'], ['GLOOMHOUND', 'e_hound'], ['HEXMAGE', 'e_mage'], ['HAUNTMAIL', 'e_mail'], ['CINDERDRIP', 'e_drip'], ['SOULBOUND', 'e_soul', 1]] },
  ];
  ui.WORLD = WORLD;
  // Boss authors can register a cameo for the title, cards and credits:
  // J.BOSS_CAMEO[kind] = (ctx, x, feetY, t, { flip }) draws the boss with its feet at (x, feetY).
  J.BOSS_CAMEO = J.BOSS_CAMEO || {};

  // sprite frames: prefix1..prefixN that exist (or the bare name)
  const frameCache = {};
  const framesOf = (p) => {
    if (frameCache[p]) return frameCache[p];
    const f = [];
    for (let i = 1; i <= 8; i++) { if (A.defs[p + i]) f.push(p + i); else if (i > 1) break; }
    if (!f.length && A.defs[p]) f.push(p);
    return (frameCache[p] = f);
  };
  // y to pass to A.draw so the sprite's lowest inked row sits on gy
  const footCache = {};
  const footY = (name, gy) => {
    let r = footCache[name];
    if (r === undefined) { const d = A.defs[name]; r = 0; if (d) { r = d.h - 1; while (r > 0 && !/[^. ]/.test(d.rows[r])) r--; r = d.ay - r - 1; } footCache[name] = r; }
    return gy + r;
  };

  // ======================= FRAMES =======================
  // A window: outline with cut corners, bevelled rim (light top-left, dark bottom-right),
  // two-tone fill and an inner highlight line.
  const FRAME = {
    dark: { f1: '#35224f', f2: '#2a1a42', hi: '#fff6d8', lo: '#8a7aa8', in: '#4a3466' },
    gold: { f1: '#ffd65a', f2: '#ffb83a', hi: '#fffbe0', lo: '#c8701a', in: '#ffeaa0' },
    red: { f1: '#ee5a4c', f2: '#cc3c3c', hi: '#ffd8c8', lo: '#7a1a2a', in: '#ff9a88' },
    glass: { f1: 'rgba(38,24,60,0.92)', f2: 'rgba(34,21,54,0.92)', hi: '#c8b8e8', lo: '#5a4a7a', in: null },
    night: { f1: '#1e1430', f2: '#180f28', hi: '#8a7aa8', lo: '#3a2a52', in: '#2a1e40' },
  };
  const frame = (ctx, x, y, w, h, style = 'dark') => {
    const s = typeof style === 'string' ? FRAME[style] || FRAME.dark : style;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = OUT;
    ctx.fillRect(x + 1, y - 1, w - 2, h + 2); ctx.fillRect(x - 1, y + 1, w + 2, h - 2); ctx.fillRect(x, y, w, h);
    const hh = h - 2, top = Math.ceil(hh / 2);
    ctx.fillStyle = s.f1; ctx.fillRect(x + 1, y + 1, w - 2, top);
    ctx.fillStyle = s.f2; ctx.fillRect(x + 1, y + 1 + top, w - 2, hh - top);
    ctx.fillStyle = s.hi; ctx.fillRect(x + 1, y, w - 2, 1); ctx.fillRect(x, y + 1, 1, h - 2);
    ctx.fillStyle = s.lo; ctx.fillRect(x + 1, y + h - 1, w - 2, 1); ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
    if (s.in && h > 6) { ctx.fillStyle = s.in; ctx.fillRect(x + 2, y + 1, w - 4, 1); }
  };
  ui.frame = frame;
  // a big window: frame plus an inner rule and gold corner studs
  const bigFrame = (ctx, x, y, w, h, style = 'dark') => {
    frame(ctx, x, y, w, h, style);
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = 'rgba(10,4,20,0.35)'; ctx.fillRect(x + 2, y + 3, w - 4, 1); ctx.fillRect(x + 2, y + h - 4, w - 4, 1);
    for (const [cx, cy] of [[x + 2, y + 2], [x + w - 5, y + 2], [x + 2, y + h - 5], [x + w - 5, y + h - 5]]) { ctx.fillStyle = OUT; ctx.fillRect(cx, cy, 3, 3); ctx.fillStyle = '#ffd65a'; ctx.fillRect(cx, cy, 2, 2); ctx.fillStyle = '#fffbe0'; ctx.fillRect(cx, cy, 1, 1); }
  };
  ui.bigFrame = bigFrame;
  // a key-cap with a button name in it; returns its width
  const keycap = (ctx, s, x, y, o = {}) => {
    const w = F.width(s) + 6;
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = OUT; ctx.fillRect(x, y, w, 11);
    ctx.fillStyle = o.dim ? '#8a7aa8' : '#fff6d8'; ctx.fillRect(x + 1, y, w - 2, 9);
    ctx.fillStyle = o.dim ? '#5a4a72' : '#c8b898'; ctx.fillRect(x + 1, y + 9, w - 2, 1);
    F.draw(ctx, s, x + 3, y + 1, { color: OUT });
    return w;
  };
  ui.keycap = keycap;

  // ======================= BEVELLED LETTERS =======================
  // 5x7 glyphs blown up to s x s blocks with a bevel (bright top edge, light left, shaded
  // bottom/right), a 4-band dithered gradient, an s-deep extrusion and a dark outline.
  // [top edge, band1..band4, bottom edge, extrusion, extrusion bottom]
  const STY = {
    gold: ['#fffbe0', '#ffe680', '#ffc83a', '#ffa22a', '#f07a1e', '#b8461a', '#a83c1a', '#6e2014'],
    sky: ['#ffffff', '#d8f6ff', '#8ee0ff', '#4aaef0', '#2e80e0', '#1e4cb0', '#1e3c96', '#14245e'],
    ruby: ['#fff0e8', '#ffb0a0', '#ff6a5e', '#e83a44', '#c02236', '#7a1028', '#6a1026', '#3e0a1c'],
    mint: ['#f4ffe0', '#c8f58a', '#86dc52', '#46b23e', '#2a8a32', '#1a5a2a', '#1e5a2a', '#0e3018'],
    grape: ['#fff0ff', '#e8b0ff', '#c070f0', '#9040d0', '#6a28a8', '#401870', '#3a1866', '#200c3c'],
    rose: ['#fff4fa', '#ffc0e0', '#ff8ac0', '#f0509a', '#c8307a', '#801a50', '#7a1a4a', '#40102a'],
    sea: ['#f0fffc', '#b0fff0', '#4ae0c8', '#20b0a8', '#14808a', '#0a4a5a', '#0e4a5a', '#06283a'],
    ice: ['#ffffff', '#e8f8ff', '#b8e8ff', '#88c8f0', '#5a9ad8', '#2e5aa0', '#2a4a8a', '#162a56'],
    silver: ['#ffffff', '#f0f0ff', '#c8c8e0', '#9a9ab8', '#70708e', '#40405a', '#3a3a52', '#20202e'],
  };
  ui.STY = STY;
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const rgbCache = new Map();
  const rgbOf = (c) => { let v = rgbCache.get(c); if (!v) { v = J.hex(c); rgbCache.set(c, v); } return v; };
  const gOut = (s) => (s >= 3 ? 2 : 1);
  const gDep = (s) => Math.max(2, Math.round(s * 0.8));
  const glyphs = new Map();
  const bigGlyph = (ch, s, sty) => {
    const key = ch + '|' + s + '|' + sty;
    let c = glyphs.get(key);
    if (c) return c;
    const P = STY[sty] || STY.gold, rows = F.glyph(ch) || F.glyph(' ');
    const gw = 5 * s, gh = 7 * s, o = gOut(s), dep = gDep(s), W = gw + 2 * o, H = gh + 2 * o + dep;
    const M = (x, y) => x >= 0 && y >= 0 && x < gw && y < gh && rows[(y / s) | 0][(x / s) | 0] === '#';
    const E = (x, y) => { if (M(x, y)) return 0; for (let d = 1; d <= dep; d++) if (M(x, y - d)) return d; return 0; };
    c = J.makeCanvas(W, H);
    const img = c.ctx.createImageData(W, H), D = img.data;
    const put = (px, py, col) => { const v = rgbOf(col), i = (py * W + px) * 4; D[i] = v[0]; D[i + 1] = v[1]; D[i + 2] = v[2]; D[i + 3] = 255; };
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const x = px - o, y = py - o;
      if (M(x, y)) {
        let col;
        if (!M(x, y - 1)) col = P[0];
        else if (!M(x, y + 1)) col = P[5];
        else if (s >= 3 && !M(x - 1, y)) col = P[1];
        else if (s >= 3 && !M(x + 1, y)) col = P[4];
        else {
          const v = (y / gh) * 3.99, b = v | 0, fr = v - b, th = (B4[(py & 3) * 4 + (px & 3)] + 0.5) / 16;
          col = P[1 + Math.min(3, b + (fr > 0.6 && (fr - 0.6) / 0.4 > th ? 1 : 0))];
        }
        put(px, py, col);
        continue;
      }
      const d = E(x, y);
      if (d) { put(px, py, !E(x, y + 1) ? P[7] : P[6]); continue; }
      let near = false;
      for (let dy = -o; dy <= o && !near; dy++) for (let dx = -o; dx <= o; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > o + 1) continue;
        if (M(x + dx, y + dy) || E(x + dx, y + dy)) { near = true; break; }
      }
      if (near) put(px, py, OUT);
    }
    c.ctx.putImageData(img, 0, 0);
    glyphs.set(key, c);
    return c;
  };
  ui.bigWidth = (str, s, sp = 0) => Math.max(0, String(str).length * (F.ADV + sp) * s - (1 + sp) * s);
  ui.bigHeight = (s) => 7 * s + gDep(s);
  // o: align ('center' | 'right'), sp (extra font px between letters), off(i) -> [dx, dy] or
  // null to hide letter i, styOf(i) -> style per letter
  const bigText = (ctx, str, x, y, s, sty, o = {}) => {
    str = String(str).toUpperCase();
    const sp = o.sp || 0, adv = (F.ADV + sp) * s, w = ui.bigWidth(str, s, sp), og = gOut(s);
    if (o.align === 'center') x -= w / 2; else if (o.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    for (let i = 0; i < str.length; i++) {
      if (str[i] === ' ') continue;
      let dx = 0, dy = 0;
      if (o.off) { const r = o.off(i); if (!r) continue; dx = r[0]; dy = r[1]; }
      ctx.drawImage(bigGlyph(str[i], s, o.styOf ? o.styOf(i) : sty), x + i * adv - og + dx, y - og + dy);
    }
    return w;
  };
  ui.bigText = bigText;
  // a diagonal glint over the ink of bevelled letters; the band's left edge is at screen x = p
  // on row y = 0 and leans right going up
  const shine = (ctx, str, x, y, s, p, o = {}) => {
    str = String(str).toUpperCase();
    const sp = o.sp || 0, adv = (F.ADV + sp) * s;
    if (o.align === 'center') x -= ui.bigWidth(str, s, sp) / 2;
    x = Math.round(x); y = Math.round(y);
    const seg = (bx, yy, a, b, col) => { const xa = Math.max(bx, a), xb = Math.min(bx + s, b); if (xb > xa) { ctx.fillStyle = col; ctx.fillRect(xa, yy, xb - xa, 1); } };
    for (let i = 0; i < str.length; i++) {
      const rows = F.glyph(str[i]);
      if (!rows || str[i] === ' ') continue;
      let dx = 0, dy = 0;
      if (o.off) { const r = o.off(i); if (!r) continue; dx = r[0]; dy = r[1]; }
      const gx = x + i * adv + dx, gy = y + dy;
      if (gx + 5 * s < p - (gy + 7 * s) * 0.5 - 8 || gx > p - gy * 0.5 + 8) continue;
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
        if (rows[r][c] !== '#') continue;
        const bx = gx + c * s;
        for (let k = 0; k < s; k++) {
          const yy = gy + r * s + k, x0 = p - Math.round(yy * 0.5);
          seg(bx, yy, x0 - 2, x0 + 5, '#fff6c8'); seg(bx, yy, x0, x0 + 3, '#ffffff');
        }
      }
    }
  };
  ui.shine = shine;
  // four-point twinkle; k = 0..1 through its life
  const twinkle = (ctx, x, y, k, col = '#ffffff') => {
    x = Math.round(x); y = Math.round(y);
    const r = Math.round((k < 0.5 ? k : 1 - k) * 2 * 3);
    if (r <= 0) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); return; }
    ctx.fillStyle = '#fff2a8'; ctx.fillRect(x - r, y, r * 2 + 1, 1); ctx.fillRect(x, y - r, 1, r * 2 + 1);
    ctx.fillStyle = col; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3);
  };
  ui.twinkle = twinkle;
  const outBounce = (k) => {
    const n = 7.5625, d = 2.75;
    if (k < 1 / d) return n * k * k;
    if (k < 2 / d) { k -= 1.5 / d; return n * k * k + 0.75; }
    if (k < 2.5 / d) { k -= 2.25 / d; return n * k * k + 0.9375; }
    k -= 2.625 / d; return n * k * k + 0.984375;
  };
  // letters that drop in one by one (start at frame t0, `gap` frames apart), bounce, then
  // ripple gently; returns an off(i) for bigText / shine
  const dropIn = (t, t0, gap, dist, ripple = true) => (i) => {
    const k = (t - t0 - i * gap) / 22;
    if (k < 0) return null;
    if (k < 1) return [0, -Math.round((1 - outBounce(k)) * dist)];
    const since = t - t0 - i * gap - 22;
    if (since < 3) return [0, 1];
    return [0, ripple ? Math.round(Math.sin(t * 0.07 - i * 0.6) * 1.2) : 0];
  };
  ui.dropIn = dropIn;

  // ======================= LOGO =======================
  ui.logoHeight = (s) => 7 * s + gDep(s) + 3 + 7 * (s + 1) + gDep(s + 1) + 2;
  ui.logo = (ctx, cx, y, t, s = 3) => {
    const L1 = 'JUMP WORLD', L2 = 'JAMIE', s2 = s + 1, sp2 = 1;
    const y2 = y + 7 * s + gDep(s) + 3;
    const o1 = dropIn(t, 0, 3, y + 40), o2 = dropIn(t, 36, 5, y2 + 50);
    bigText(ctx, L1, cx, y, s, 'gold', { align: 'center', off: o1 });
    bigText(ctx, L2, cx, y2, s2, 'sky', { align: 'center', off: o2, sp: sp2 });
    // a glint sweeps across every few seconds
    const ph = (t - 110) % 280, wmax = Math.max(ui.bigWidth(L1, s), ui.bigWidth(L2, s2, sp2));
    if (t > 110 && ph < 44) {
      const p = Math.round(cx - wmax / 2 - 24 + (ph / 44) * (wmax + 80) + y * 0.5);
      shine(ctx, L1, cx, y, s, p, { align: 'center', off: o1 });
      shine(ctx, L2, cx, y2, s2, p + 6, { align: 'center', off: o2, sp: sp2 });
    }
    // stars twinkle on the corners of JAMIE
    if (t > 100) {
      const w2 = ui.bigWidth(L2, s2, sp2);
      for (let k = 0; k < 2; k++) {
        const tt = t + k * 31, q = Math.floor(tt / 46), i = (q * 3 + k * 2) % 5;
        const gx = cx - w2 / 2 + i * (F.ADV + sp2) * s2 + ((q + k) % 2 ? 5 * s2 - 1 : 0), gy = y2 + ((q >> 1) % 2 ? 7 * s2 - 2 : 0);
        twinkle(ctx, gx, gy, (tt % 46) / 46);
      }
    }
    return ui.logoHeight(s);
  };

  // ======================= PROMPTS / TOASTS =======================
  // wording follows the device in use: TAP on touch, the pad's own button names on a controller
  ui.verb = () => (J.input.lastDevice === 'touch' ? 'TAP' : 'PRESS');
  ui.prompt = (what) => {
    const d = J.input.lastDevice;
    if (d === 'touch') return 'TAP TO ' + what;
    return 'PRESS ' + (d === 'pad' ? J.input.padLabel('jump') : 'Z') + ' TO ' + what;
  };
  // the button an ability slot uses on this device (keys X / C, pad X / Y etc., touch B / C)
  ui.slotButton = (i) => (J.input.label ? J.input.label(i ? 'action2' : 'action') : i ? 'C' : 'X');
  // two ability buttons: ITEM 1 (slot 1) and ITEM 2 (slot 2); the longest wording that fits the view
  ui.controlsLine = () => {
    const d = J.input.lastDevice, fit = (...opts) => opts.find((s) => F.width(s) <= J.view.w - 8) || opts[opts.length - 1];
    if (d === 'pad') {
      const P = J.input.padLabel, j = P('jump'), a = P('action'), b = P('action2'), s = P('pause');
      return fit('D-PAD MOVE   ' + j + ' JUMP   ' + a + ' ITEM 1   ' + b + ' ITEM 2   ' + s + ' PAUSE', j + ' JUMP   ' + a + ' ITEM 1   ' + b + ' ITEM 2   ' + s + ' PAUSE', j + ' JUMP  ' + a + '/' + b + ' ITEMS  ' + s + ' PAUSE');
    }
    if (d === 'keys') return fit('ARROWS MOVE   Z/SPACE JUMP   X ITEM 1   C ITEM 2   ESC PAUSE', 'ARROWS MOVE  Z JUMP  X ITEM 1  C ITEM 2  ESC PAUSE', 'Z JUMP  X ITEM 1  C ITEM 2  ESC PAUSE');
    return fit('D-PAD MOVE   A JUMP   B ITEM 1   C ITEM 2   II PAUSE', 'D-PAD MOVE  A JUMP  B ITEM 1  C ITEM 2', 'A JUMP  B ITEM 1  C ITEM 2');
  };
  let toastMsg = null;
  ui.toast = (msg, sub) => { toastMsg = { text: msg, sub, at: performance.now() }; };
  ui.drawToast = (ctx) => {
    if (!toastMsg) return;
    const age = performance.now() - toastMsg.at, life = toastMsg.text === 'CONTROLLER CONNECTED' ? 3600 : 2600;
    if (age > life) { toastMsg = null; return; }
    const a = Math.min(1, age / 150, (life - age) / 400);
    const s = toastMsg.text, vw = J.view.w;
    // a newly connected pad also shows its jump and two ability buttons
    let sub = toastMsg.sub;
    if (!sub && s === 'CONTROLLER CONNECTED' && J.input.padLabel) { const P = J.input.padLabel; sub = P('jump') + ' JUMP   ' + P('action') + ' ITEM 1   ' + P('action2') + ' ITEM 2'; }
    const w = Math.max(F.width(s) + 30, sub ? F.width(sub) + 14 : 0), h = sub ? 25 : 15;
    const x = Math.round(vw / 2 - w / 2), y = Math.round(20 + (J.view.safeT || 0) - (1 - Math.min(1, age / 150)) * 8); // top centre, clear of HUD corners and map panel
    ctx.globalAlpha = a;
    panel(ctx, x, y, w, h, 'rgba(28,16,44,0.95)', '#ffe27a');
    // tiny controller glyph
    ctx.fillStyle = '#ffe27a'; ctx.fillRect(x + 5, y + 5, 11, 6); ctx.fillRect(x + 4, y + 7, 13, 4);
    ctx.fillStyle = '#2a1631'; ctx.fillRect(x + 6, y + 7, 3, 1); ctx.fillRect(x + 7, y + 6, 1, 3); ctx.fillRect(x + 13, y + 6, 1, 1); ctx.fillRect(x + 14, y + 8, 1, 1);
    text(ctx, s, x + 20, y + 4, { color: '#fff6d8' });
    if (sub) text(ctx, sub, vw / 2, y + 15, { align: 'center', color: '#c8c0e0' });
    ctx.globalAlpha = 1;
  };

  // ======================= TOUCH BUTTON ICONS =======================
  // The on-screen B and C buttons (index.html) show the equipped ability's icon; an empty slot
  // shows a dimmed letter. Called every frame by the play scene; the DOM is only touched when
  // the loadout changes.
  const iconUrls = {};
  let touchKey = null;
  const iconUrl = (kind) => {
    if (iconUrls[kind]) return iconUrls[kind];
    const name = J.POWER_ICON && J.POWER_ICON[kind], src = name && A.get(name);
    if (!src) return (iconUrls[kind] = '');
    const c = J.makeCanvas(src.width * 4, src.height * 4);
    c.ctx.drawImage(src, 0, 0, c.width, c.height);
    try { iconUrls[kind] = c.toDataURL(); } catch (e) { iconUrls[kind] = ''; }
    return iconUrls[kind];
  };
  ui.syncTouchButtons = (p) => {
    if (!J.isTouch || !p) return;
    const pw = p.powers || [p.power, null], key = (pw[0] || '') + '|' + (pw[1] || '');
    if (key === touchKey) return;
    touchKey = key;
    [['btnB', 'B', 'ITEM 1'], ['btnC', 'C', 'ITEM 2']].forEach(([id, letter, cap], i) => {
      const el = document.getElementById(id); if (!el) return;
      const b = el.querySelector('b'), span = el.querySelector('span'), kind = pw[i], url = kind ? iconUrl(kind) : '';
      if (!b) return;
      if (url) {
        b.textContent = ''; b.style.cssText = 'display:block;width:58%;height:58%;margin-top:-10%;background:url(' + url + ') center / contain no-repeat;image-rendering:pixelated;opacity:1';
        if (span) span.textContent = letter;
      } else {
        b.textContent = letter; b.style.cssText = 'opacity:.45';
        if (span) span.textContent = cap;
      }
    });
  };

  // ======================= MENUS =======================
  // vertical menu: items [{label, act}] ; returns chosen index on confirm
  // Row pitch: 18 game px with a mouse/keys; on touch at least ~44 CSS px per row
  // (finger-sized), capped so a six-item menu still fits on a phone.
  const rowPitch = () => {
    if (!J.isTouch || J.input.lastDevice !== 'touch') return J.view.h >= 230 ? 18 : 17;
    const cssPerPx = J.view.scale / (J.view.dpr || 1);
    return Math.max(18, Math.min(Math.floor((J.view.h - 52) / 6), Math.ceil(44 / cssPerPx)));
  };
  ui.rowPitch = rowPitch;
  class Menu {
    // items: { label, act, confirm?, ask?, value?() -> 'ON' | 'OFF' | text, toggle? (left/right act too) }
    // confirm items need a second press ("SURE?")
    constructor(items, o = {}) { this.items = items; this.sel = o.sel || 0; this.rects = []; this.armed = -1; this.o = o; }
    pick(i) {
      const it = this.items[i];
      if (it.confirm && this.armed !== i) { this.armed = i; J.audio.play('move'); return null; }
      this.armed = -1; J.audio.play('select'); return it;
    }
    update() {
      const inp = J.input, n = this.items.length, C = this.cols || 1;
      if (C > 1) { // grid: up/down by rows, left/right along a row
        const mv = (s) => { if (s !== this.sel) { this.sel = s; this.armed = -1; J.audio.play('move'); } };
        if (inp.pressed.down) mv(this.sel + C < n ? this.sel + C : this.sel % C);
        if (inp.pressed.up) mv(this.sel - C >= 0 ? this.sel - C : Math.min(n - 1, this.sel % C + C * Math.floor((n - 1) / C)));
        if (inp.pressed.right && !(this.items[this.sel].toggle)) mv(this.sel % C < C - 1 && this.sel + 1 < n ? this.sel + 1 : this.sel - (this.sel % C));
        if (inp.pressed.left && !(this.items[this.sel].toggle)) mv(this.sel % C > 0 ? this.sel - 1 : Math.min(n - 1, this.sel + C - 1));
      } else {
        if (inp.pressed.down) { this.sel = (this.sel + 1) % n; this.armed = -1; J.audio.play('move'); }
        if (inp.pressed.up) { this.sel = (this.sel + n - 1) % n; this.armed = -1; J.audio.play('move'); }
      }
      const cur = this.items[this.sel];
      if (cur && cur.toggle && (inp.pressed.left || inp.pressed.right)) { J.audio.play('select'); return cur; }
      for (const t of inp.consumeTaps()) for (let i = 0; i < this.rects.length; i++) {
        const r = this.rects[i];
        if (t.x >= r.x && t.x <= r.x + r.w && t.y >= r.y && t.y <= r.y + r.h) { if (this.sel !== i) this.armed = -1; this.sel = i; return this.pick(i); }
      }
      if (inp.pressed.jump || inp.pressed.action) return this.pick(this.sel);
      return null;
    }
    height() { return Math.ceil(this.items.length / (this.cols || 1)) * rowPitch(); }
    fullWidth() { const C = this.cols || 1; return C * this.width() + (C - 1) * 22; }
    name(it) { return typeof it.label === 'function' ? it.label() : it.label; }
    label(it, i) { return this.armed === i ? (it.ask || this.name(it)) + '? ' + ui.verb() + ' AGAIN' : this.name(it); }
    // a stable width: wide enough for every label, value and "SURE?" wording
    width() {
      let w = 0;
      for (const it of this.items) {
        w = Math.max(w, F.width(this.name(it)) + (it.value ? F.width('REDUCED') + 14 : 0));
        if (it.confirm) w = Math.max(w, F.width((it.ask || this.name(it)) + '? ' + ui.verb() + ' AGAIN'));
      }
      return Math.max(this.o.minW || 0, w + 28);
    }
    draw(ctx, cx, y, t) {
      this.rects = [];
      const pitch = rowPitch(), ph = pitch - 4, ty = Math.round((ph - 7) / 2), w = this.width(), C = this.cols || 1, x0 = Math.round(cx - this.fullWidth() / 2);
      this.items.forEach((it, i) => {
        const x = x0 + (i % C) * (w + 22), cx = x + w / 2;
        const yy = Math.round(y + Math.floor(i / C) * pitch), on = i === this.sel, warn = this.armed === i;
        frame(ctx, x, yy, w, ph, warn ? 'red' : on ? 'gold' : 'dark');
        const col = warn ? '#fff6d8' : on ? OUT : '#fff6d8', ol = warn ? OUT : on ? '#fff6c0' : OUT;
        if (it.value && !warn) {
          text(ctx, this.label(it, i), x + 10, yy + ty, { color: col, outline: ol });
          const v = it.value(), good = v === 'ON' || v === 'FULL';
          text(ctx, v, x + w - 10, yy + ty, { align: 'right', color: on ? (good ? '#1e6a1a' : '#9a1a1a') : good ? '#9be466' : '#ff8a7a', outline: ol });
        } else text(ctx, this.label(it, i), cx, yy + ty, { align: 'center', color: col, outline: ol });
        if (on) A.draw(ctx, 'j_head', x - 17 + Math.round(Math.sin(t * 0.2) * 1.5), yy + Math.round(ph / 2) - 6, {});
        this.rects.push({ x: x - 6, y: yy - 2, w: w + 12, h: pitch });
      });
    }
  }
  ui.Menu = Menu;
  // the shared options menu (title and pause); onBack runs on BACK
  const optionsMenu = (onBack) => {
    const o = J.save.opts, on = (v) => (v ? 'ON' : 'OFF');
    return new Menu([
      { label: 'MUSIC', value: () => on(o.music), toggle: true, act: () => J.audio.toggleMusic() },
      { label: 'SOUND FX', value: () => on(o.sfx), toggle: true, act: () => { J.audio.toggleSfx(); if (o.sfx) J.audio.play('coin'); } },
      { label: 'SCREEN SHAKE', value: () => on(o.shake), toggle: true, act: () => { o.shake = !o.shake; J.writeSave(); } },
      { label: 'FLASHES', value: () => (o.flash === false ? 'REDUCED' : 'FULL'), toggle: true, act: () => { o.flash = o.flash === false; J.writeSave(); } },
      { label: 'VIBRATION', value: () => on(o.haptics), toggle: true, act: () => { o.haptics = !o.haptics; J.writeSave(); if (o.haptics && J.haptic) J.haptic(40); } },
      { label: 'BACK', act: onBack },
    ]);
  };
  ui.optionsMenu = optionsMenu;

  // ======================= SCENERY HELPERS =======================
  // a strip of real level ground (tiles.js) for a theme: 640 x 80, decor in the top 16 rows,
  // the surface at y = 16
  const groundCache = {};
  const groundStrip = (theme) => {
    if (groundCache[theme] !== undefined) return groundCache[theme];
    const T = J.tiles.T, th = J.tiles.THEMES[theme] ? theme : 'meadow';
    const room = { theme: th, w: 40, h: 5, tileAt: (x, y) => (y >= 1 ? T.GROUND : T.EMPTY), bgAt: () => false };
    try { J.tiles.prerender(room); groundCache[theme] = room.terrainCanvas; } catch (e) { groundCache[theme] = null; }
    return groundCache[theme];
  };
  // draw a ground strip with its surface on gy, scrolled by sx
  const drawGround = (ctx, theme, gy, sx) => {
    const g = groundStrip(theme), vw = J.view.w, vh = J.view.h;
    if (!g) { ctx.fillStyle = '#5a3a2a'; ctx.fillRect(0, gy, vw, vh - gy); return; }
    const ox = Math.round(((sx % g.width) + g.width) % g.width);
    for (let x = -ox; x < vw; x += g.width) ctx.drawImage(g, x, gy - 16);
    if (gy + 64 < vh) for (let x = -ox; x < vw; x += g.width) ctx.drawImage(g, 0, 79, g.width, 1, x, gy + 64, g.width, vh - gy - 64);
  };
  ui.drawGround = drawGround;
  // J.bg.draw with the camera at its lowest and a hook to paint between two layers
  const drawBg = (ctx, style, cx, t, insertAt = -1, fn = null) => {
    const bg = J.bg.get(style), vw = J.view.w, vh = J.view.h, BW = J.bg.kit.BW, BH = J.bg.kit.BH;
    const skyY = Math.min(0, vh - BH);
    ctx.drawImage(bg.sky, 0, 0, BW, BH, 0, skyY, Math.max(vw, BW), BH);
    if (skyY + BH < vh) ctx.drawImage(bg.sky, 0, BH - 1, BW, 1, 0, skyY + BH, vw, vh - (skyY + BH));
    bg.layers.forEach((L, i) => {
      if (i === insertAt && fn) fn();
      const ox = Math.round(((cx * L.f + (L.drift ? t * L.drift : 0)) % BW + BW) % BW);
      const y = L.top ? Math.min(0, -10) : Math.round(vh - BH + (L.off || 0));
      for (let x = -ox; x < vw; x += BW) ctx.drawImage(L.c, x, y);
      if (!L.top && y + BH < vh) ctx.drawImage(L.c, 0, BH - 1, BW, 1, 0, y + BH, vw, vh - y - BH);
    });
    if (insertAt >= bg.layers.length && fn) fn();
  };
  ui.drawBg = drawBg;
  // clip to a rectangle (whole pixels) while fn draws
  const clipped = (ctx, x, y, w, h, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); ctx.clip(); fn(); ctx.restore(); };
  // stepped (4-level) alpha, so overlays fade in clear steps rather than smooth ramps
  const step4 = (a) => Math.round(clamp(a, 0, 1) * 4) / 4;
  const dim = (ctx, a, col = '16,8,28') => { a = step4(a); if (a <= 0) return; ctx.fillStyle = 'rgba(' + col + ',' + a + ')'; ctx.fillRect(0, 0, J.view.w, J.view.h); };
  // a small bounded particle pool for menu scenes: sparkles, dust, debris, confetti
  class Pool {
    constructor(max = 120) { this.max = max; this.a = []; }
    add(p) { if (this.a.length >= this.max) this.a.shift(); p.t = 0; this.a.push(p); return p; }
    update() {
      let n = 0;
      for (const p of this.a) { p.t++; p.x += p.vx || 0; p.y += p.vy || 0; if (p.g) p.vy += p.g; if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; } if (p.t < p.life) this.a[n++] = p; }
      this.a.length = n;
    }
    draw(ctx, ox = 0, oy = 0) {
      for (const p of this.a) {
        const k = p.t / p.life, x = Math.round(p.x + ox), y = Math.round(p.y + oy);
        if (p.type === 'star') twinkle(ctx, x, y, k, p.col);
        else if (p.type === 'dust') { const r = Math.max(1, Math.round((p.r || 3) * (0.6 + k * 0.6))); ctx.fillStyle = k < 0.5 ? p.col : p.col2 || p.col; J.pxDisc(ctx, x, y, k > 0.8 ? r - 1 : r); }
        else { ctx.fillStyle = p.col; const s = p.s || 2; ctx.fillRect(x, y, s, s); if (p.col2 && s > 2) { ctx.fillStyle = p.col2; ctx.fillRect(x + 1, y + s - 1, s - 1, 1); } }
      }
    }
  }
  // star burst around (x, y)
  const burst = (pool, x, y, n, cols, sp = 2) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, v = sp * (0.5 + Math.random() * 0.7); pool.add({ type: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.9, life: 22 + Math.random() * 14, col: cols[i % cols.length] }); } };

  // ======================= BOSS SILHOUETTES =======================
  // Teaser shadows for the bosses whose art is built at runtime: drawn as masks from simple
  // shapes, with glowing eye pixels ('e'). (King, Baron and Velscour use their real art.)
  const silDef = (name, w, h, paint) => {
    const g = []; for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
    const set = (x, y, c = '#') => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h && (c !== '#' || g[y][x] !== 'e')) g[y][x] = c; };
    const P = {
      px: set,
      ell(cx, cy, rx, ry, c = '#') { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy <= 1.0001) set(x, y, c); } },
      line(x0, y0, x1, y1, r0, r1 = r0, c = '#') { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1; for (let i = 0; i <= n; i++) { const k = i / n, r = Math.max(0.5, r0 + (r1 - r0) * k); this.ell(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r, r, c); } },
      curve(pts, r0, r1 = r0, c = '#') {
        const L = []; let tot = 0;
        for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(l); tot += l; }
        let acc = 0;
        for (let i = 0; i < L.length; i++) { this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r0 + (r1 - r0) * (acc / tot), r0 + (r1 - r0) * ((acc + L[i]) / tot), c); acc += L[i]; }
      },
      poly(pts, c = '#') {
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; }
          if (inside) set(x, y, c);
        }
      },
    };
    paint(P);
    const rows = g.map((r) => r.join(''));
    A.def(name, { '#': '#000000', e: '#000000' }, rows, { ax: w >> 1, ay: h });
    A.def(name + '_eyes', { e: '#ffe8a0' }, rows.map((r) => r.replace(/[^e]/g, '.')), { ax: w >> 1, ay: h });
  };
  silDef('ui_sil_thornelia', 64, 64, (P) => {
    P.ell(19, 59, 15, 4); P.ell(45, 59, 15, 4); P.ell(32, 57, 9, 6);
    P.curve([[12, 61], [6, 57], [3, 50]], 2, 0.6); P.curve([[52, 61], [58, 57], [61, 50]], 2, 0.6);
    P.curve([[32, 56], [30, 46], [33, 37], [31, 28]], 3.4, 2.6);
    P.line(30, 47, 24, 45, 1.2, 0.5); P.line(33, 41, 39, 38, 1.2, 0.5); P.line(31, 52, 37, 51, 1, 0.5);
    P.poly([[30, 42], [18, 36], [7, 25], [12, 35], [22, 42]]); P.poly([[33, 37], [46, 31], [58, 21], [52, 33], [42, 39]]);
    for (let k = 0; k < 7; k++) { const a = -Math.PI * (0.08 + k * 0.14); P.line(32, 19, 32 + Math.cos(a) * 22, 19 + Math.sin(a) * 17, 4.5, 1); }
    P.ell(32, 21, 13, 11);
    P.line(24, 11, 21, 3, 1.6, 0.5); P.line(32, 9, 32, 0, 1.7, 0.5); P.line(40, 11, 43, 3, 1.6, 0.5);
    P.line(25, 15, 29, 17, 1, 1, 'e'); P.line(39, 15, 35, 17, 1, 1, 'e');
    for (let x = 23; x <= 41; x++) P.px(x, 24 + ((x & 1) ? 0 : 1) + (Math.abs(x - 32) < 6 ? 1 : 0), 'e');
  });
  silDef('ui_sil_phantasmo', 64, 64, (P) => {
    P.curve([[32, 44], [29, 52], [34, 58], [43, 60], [52, 56], [55, 51]], 7, 1);
    P.poly([[22, 25], [42, 25], [46, 47], [18, 47]]);
    P.poly([[19, 40], [9, 56], [26, 47]]); P.poly([[45, 40], [55, 56], [38, 47]]);
    P.ell(20, 26, 5.5, 2.5); P.ell(44, 26, 5.5, 2.5);
    P.curve([[44, 28], [51, 22], [55, 14]], 2.6, 2.1); P.ell(55, 13, 2.6, 2.6); P.line(56, 12, 62, 1, 0.6, 0.5);
    P.curve([[20, 28], [13, 34], [7, 39]], 2.6, 2.1); P.ell(6, 40, 2.6, 2.6);
    P.poly([[23, 24], [32, 28], [41, 24], [39, 17], [25, 17]]);
    P.ell(32, 13, 7, 8.5);
    P.curve([[27, 7], [22, 2], [16, 1]], 2.4, 0.6); P.curve([[37, 7], [42, 2], [48, 1]], 2.4, 0.6);
    P.px(28, 12, 'e'); P.px(29, 12, 'e'); P.px(29, 13, 'e'); P.px(35, 12, 'e'); P.px(36, 12, 'e'); P.px(35, 13, 'e');
    P.px(30, 18, 'e'); P.px(31, 18, 'e'); P.px(32, 18, 'e'); P.px(33, 18, 'e'); P.px(34, 18, 'e');
  });
  silDef('ui_sil_jangles', 64, 64, (P) => {
    P.curve([[28, 13], [20, 6], [12, 6], [8, 10]], 3.2, 1.3); P.ell(8, 12, 2.8, 2.8);
    P.curve([[32, 11], [33, 4], [38, 1], [43, 3]], 3.2, 1.3); P.ell(44, 5, 2.8, 2.8);
    P.curve([[36, 13], [44, 8], [52, 9], [56, 13]], 3.2, 1.3); P.ell(56, 15, 2.8, 2.8);
    P.ell(32, 19, 8, 8);
    for (let k = 0; k < 7; k++) P.ell(21 + k * 3.7, 29, 2.9, 2.9);
    P.poly([[24, 29], [40, 29], [43, 45], [21, 45]]);
    P.curve([[40, 32], [47, 37], [50, 31]], 2.2, 2); P.line(50, 31, 50, 18, 0.8); P.ell(50, 16, 2.6, 2.6);
    P.curve([[24, 32], [17, 38], [14, 43]], 2.2, 2);
    P.line(27, 45, 25, 58, 2.4, 2); P.line(37, 45, 39, 58, 2.4, 2);
    P.curve([[25, 60], [19, 61], [15, 58], [16, 55]], 2.2, 0.8); P.curve([[39, 60], [45, 61], [49, 58], [48, 55]], 2.2, 0.8);
    P.line(27, 17, 29, 18, 0.6, 0.6, 'e'); P.line(37, 17, 35, 18, 0.6, 0.6, 'e');
    for (let x = 26; x <= 38; x++) P.px(x, 22 + Math.round(Math.cos(((x - 32) / 7) * 1.2) * 1.6), 'e');
  });
  silDef('ui_sil_zorb', 64, 64, (P) => {
    for (const [x, d] of [[16, -1], [25, -0.5], [39, 0.5], [48, 1]]) P.curve([[x, 44], [x + d * 4, 51], [x + d * 2, 57], [x + d * 7, 62]], 2.6, 0.8);
    P.ell(32, 41, 29, 6); P.ell(32, 45, 16, 5);
    for (let a = Math.PI; a <= Math.PI * 2 + 0.01; a += 0.05) P.ell(32 + Math.cos(a) * 17, 38 + Math.sin(a) * 18, 1, 1);
    P.ell(32, 29, 12, 9);
    P.line(27, 21, 21, 7, 0.8); P.line(37, 21, 43, 7, 0.8); P.ell(21, 6, 2.2, 2.2, 'e'); P.ell(43, 6, 2.2, 2.2, 'e');
    P.ell(32, 30, 3.4, 2.4, 'e');
    for (const x of [8, 19, 32, 45, 56]) P.px(x, 41, 'e');
  });
  silDef('ui_sil_kraken', 64, 64, (P) => {
    P.poly([[10, 12], [32, 3], [54, 12], [47, 17], [17, 17]]); P.ell(32, 10, 11, 6);
    P.ell(32, 22, 9, 8);
    for (let k = 0; k < 5; k++) { const x = 24 + k * 4, d = k - 2; P.curve([[x, 26], [x + d * 1.5, 34], [x + d * 3, 40], [x + d * 4 + 2, 44]], 2.3, 0.7); }
    P.poly([[19, 29], [45, 29], [51, 56], [13, 56]]);
    P.curve([[44, 32], [52, 39], [56, 45]], 3, 2.4); P.curve([[56, 46], [59, 51], [56, 55], [52, 52]], 1.1, 0.8);
    P.curve([[20, 32], [12, 39], [8, 43]], 3, 2.4); P.ell(8, 44, 3, 3); P.line(7, 42, 2, 27, 1.3, 0.6);
    P.line(26, 56, 26, 63, 3, 3); P.line(38, 56, 39, 63, 1.3, 1);
    P.line(27, 20, 29, 21, 0.7, 0.7, 'e'); P.line(37, 20, 35, 21, 0.7, 0.7, 'e');
  });
  // a boss as a back-lit shadow (rim light, dark body, glowing eyes), feet at (x, y)
  let silBuf = null;
  const bufFor = () => silBuf || (silBuf = J.makeCanvas(176, 144)); // feet at (88, 140)
  ui.bossSil = (ctx, w, x, y, t, o = {}) => {
    const W = WORLD[w - 1]; if (!W) return;
    const rim = o.rim || W.rim, body = o.body || '#120818', sc = o.scale || 1, cam = J.BOSS_CAMEO[W.kind];
    x = Math.round(x); y = Math.round(y);
    if (cam || (W.kind === 'velscour' && J.velscourCameo)) {
      const B = bufFor(), g = B.ctx;
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, B.width, B.height);
      if (cam) cam(g, 88, 140, t, { flip: o.flip }); else J.velscourCameo(g, 88, 140, t, 1, { flip: o.flip, pose: o.pose });
      g.globalCompositeOperation = 'source-in'; g.fillStyle = rim; g.fillRect(0, 0, B.width, B.height);
      const X = x - 88 * sc, Y = y - 140 * sc;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]]) ctx.drawImage(B, X + dx, Y + dy, B.width * sc, B.height * sc);
      g.fillStyle = body; g.fillRect(0, 0, B.width, B.height); g.globalCompositeOperation = 'source-over';
      ctx.drawImage(B, X, Y, B.width * sc, B.height * sc);
      if (!cam) { // Velscour's burning eye
        const ex = Math.round(x + (o.flip ? -7 : 7) * sc), ey = Math.round(y + (-51 + Math.round(Math.sin(t * 0.045) * 3)) * sc);
        const ew = Math.max(2, Math.round(2 * sc)), eh = Math.max(1, Math.round(sc));
        A.drawGlow(ctx, ex, ey, Math.max(5, 6 * sc), '#ff4a2a', 0.9);
        ctx.fillStyle = '#ff6a3a'; ctx.fillRect(ex - (o.flip ? ew : 0) - 1, ey, ew + 2, eh);
        ctx.fillStyle = '#ffe8a0'; ctx.fillRect(ex - (o.flip ? ew : 0), ey, ew, eh);
      }
      return;
    }
    const name = W.sil && A.defs[W.sil] ? W.sil : 'ui_sil_' + W.kind;
    if (!A.defs[name]) return;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]]) A.draw(ctx, name, x + dx, y + dy, { sil: rim, flip: o.flip, scale: sc });
    A.draw(ctx, name, x, y, { sil: body, flip: o.flip, scale: sc });
    if (A.defs[name + '_eyes']) {
      A.draw(ctx, name + '_eyes', x, y, { flip: o.flip, scale: sc });
      if (o.glow !== false && t % 90 < 60) A.drawGlow(ctx, x, y - A.defs[name].h * sc * 0.62, 10 * sc, '#ff6a2a', 0.5);
    }
  };
  // a boss in full colour for the credits parade: registered cameo, real art, else its shadow
  const drawBossFull = (ctx, w, x, y, t) => {
    const W = WORLD[w - 1], cam = J.BOSS_CAMEO[W.kind];
    if (cam) { cam(ctx, x, y, t, {}); return; }
    if (W.kind === 'velscour' && J.velscourCameo) { J.velscourCameo(ctx, x, y, t, 1, {}); return; }
    const fr = W.walk ? framesOf(W.walk) : [];
    if (fr.length) { A.draw(ctx, fr[Math.floor(t / 8) % fr.length], x, footY(fr[0], y), {}); return; }
    ui.bossSil(ctx, w, x, y, t, { glow: false });
  };

  // ======================= VELSCOUR'S CASTLE =======================
  // a dark citadel with horned keep, painted once; drawn in five column pieces so it can sink
  const CAS = { o: '#12081a', d: '#1e1028', m: '#2e1a3c', l: '#46284e', r: '#6a3452', h: '#8a5a6a', w: '#ff5a2a', w2: '#ffd07a' };
  const CW = 96, CH = 84;
  const castle = { pieces: [[0, 17], [17, 35], [35, 62], [62, 80], [80, 96]], wins: [] };
  const RUBBLE = [9, 15, 22, 12, 6]; // px of each piece left standing once the citadel has fallen
  castle.art = () => {
    if (castle.c) return castle.c;
    const c = J.makeCanvas(CW, CH), g = c.ctx, wins = castle.wins;
    const R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const body = (x, w, top) => { R(CAS.o, x - 1, top - 1, w + 2, CH - top + 1); R(CAS.m, x, top, w, CH - top); R(CAS.l, x, top, 1, CH - top); R(CAS.d, x + w - 1, top, 1, CH - top); R(CAS.d, x, top + 3, w, 1); };
    const roof = (x, w, top, rh) => {
      const mx = x + Math.floor(w / 2);
      for (let k = 0; k < rh; k++) { const hw = Math.round(((k + 1) / rh) * (w / 2 + 1)), yy = top - rh + k; R(CAS.o, mx - hw - 1, yy, hw * 2 + 3, 1); R(CAS.d, mx - hw, yy, hw * 2 + 1, 1); R(CAS.r, mx - hw, yy, Math.max(1, hw), 1); }
      R(CAS.o, mx - 1, top - rh - 5, 3, 6); R(CAS.h, mx, top - rh - 5, 1, 5);
    };
    const win = (x, y, w = 2, h = 3) => { R(CAS.o, x - 1, y - 1, w + 2, h + 1); R(CAS.w, x, y, w, h); wins.push([x, y, w, h]); };
    // curtain wall with merlons
    R(CAS.o, 7, 59, 82, 25); R(CAS.m, 8, 60, 80, 24); R(CAS.l, 8, 60, 80, 1); R(CAS.d, 8, 66, 80, 1);
    for (let x = 8; x < 88; x += 4) { R(CAS.o, x - 1, 55, 4, 5); R(CAS.m, x, 56, 2, 4); R(CAS.l, x, 56, 1, 4); }
    // towers, outer to inner
    body(6, 8, 46); roof(6, 8, 46, 10); win(9, 52, 2, 3);
    body(82, 8, 44); roof(82, 8, 44, 10); win(85, 50, 2, 3);
    body(20, 11, 34); roof(20, 11, 34, 14); win(24, 41); win(24, 51, 2, 2);
    body(66, 11, 30); roof(66, 11, 30, 16); win(70, 38); win(70, 49, 2, 2);
    // the keep, with a steep roof and two great horns
    body(36, 25, 24); roof(36, 25, 24, 16);
    for (const s of [-1, 1]) {
      const base = s < 0 ? 37 : 59;
      const pts = [[0, 0], [-1, -2], [-2, -4], [-4, -6], [-5, -8], [-6, -10], [-6, -12], [-6, -14], [-5, -16], [-4, -17]];
      for (const [px, py] of pts) R(CAS.o, base + px * -s * -1 * (s < 0 ? 1 : -1) - 1, 24 + py - 1, 4, 4);
      for (const [px, py] of pts) { const X = base + (s < 0 ? px : -px); R(CAS.h, X, 24 + py, 2, 2); R('#b88a8a', X, 24 + py, 1, 1); }
    }
    win(40, 30); win(55, 30); win(40, 40); win(55, 40); win(47, 33, 3, 5);
    // gate
    R(CAS.o, 43, 67, 11, 17); R('#0a0410', 44, 68, 9, 16); R('#0a0410', 45, 67, 7, 1); R('#5a1a1a', 44, 83, 9, 1); R('#8a2a1a', 46, 83, 5, 1);
    return (castle.c = c);
  };
  // jagged dark crag the castle stands on: 150 x 60, plateau at y 6 between x 27 and 123
  castle.crag = () => {
    if (castle.cg) return castle.cg;
    const W = 150, H = 60, c = J.makeCanvas(W, H), g = c.ctx;
    for (let x = 0; x < W; x++) {
      const u = (x - W / 2) / (W / 2), edge = Math.abs(u) < 0.62 ? 6 + Math.round(J.hash(x, 3) * 2) : 6 + Math.round((Math.abs(u) - 0.62) * 140 + J.hash(x >> 1, 7) * 5);
      if (edge >= H) continue;
      g.fillStyle = CAS.o; g.fillRect(x, edge - 1, 1, H - edge + 1);
      g.fillStyle = u < 0 ? '#2a1836' : '#1e1028'; g.fillRect(x, edge, 1, H - edge);
      g.fillStyle = u < -0.2 ? '#3e2448' : '#2a1836'; g.fillRect(x, edge, 1, 2);
      if ((x * 7) % 13 === 0) { g.fillStyle = '#140a1e'; g.fillRect(x, edge + 4 + (x % 9), 1, 6 + (x % 7)); }
    }
    return (castle.cg = c);
  };
  // draw crag + castle with the crag's plateau centred at (cx, plateauY); sink(i) -> px per piece
  castle.draw = (ctx, cx, py, t, o = {}) => {
    const c = castle.art(), cg = castle.crag(), X = Math.round(cx - CW / 2), Y = Math.round(py - CH + 2);
    castle.pieces.forEach(([a, b], i) => {
      const s = o.sink ? Math.round(o.sink(i)) : 0; if (s >= CH) return;
      const jx = !o.still && s > 0 && s < CH - 2 && shakeOn() ? ((t + i) % 4 < 2 ? 1 : 0) : 0;
      ctx.drawImage(c, a, 0, b - a, CH - s, X + a + jx, Y + s, b - a, CH - s);
      if (o.lit !== false) for (const [wx, wy, ww, wh] of castle.wins) {
        if (wx < a || wx >= b || wy + s >= CH - 1) continue;
        const f = J.hash(wx, Math.floor(t / 9) + wy);
        ctx.fillStyle = o.flashWin ? (t % 6 < 3 ? '#ffffff' : '#ffd07a') : f > 0.82 ? CAS.w2 : CAS.w;
        ctx.fillRect(X + wx + jx, Y + wy + s, ww, Math.min(wh, CH - 1 - wy - s));
      }
    });
    ctx.drawImage(cg, Math.round(cx - cg.width / 2), Math.round(py - 6));
  };
  // a dark storm-cloud bank, 150 x 40 (small: 100 x 28), and a lightning-lit twin
  const stormCloud = (lit, small) => {
    const key = (lit ? 'cl1' : 'cl0') + (small ? 's' : '');
    if (castle[key]) return castle[key];
    const W = small ? 100 : 150, H = small ? 28 : 40, c = J.makeCanvas(W, H), g = c.ctx, rnd = J.rng(7);
    const blobs = [];
    for (let i = 0; i < (small ? 11 : 14); i++) blobs.push(small ? [9 + rnd() * 82, 10 + rnd() * 8, 5 + rnd() * 6] : [10 + rnd() * 130, 14 + rnd() * 14, 7 + rnd() * 9]);
    g.fillStyle = CAS.o; for (const [x, y, r] of blobs) J.pxDisc(g, x, y, r + 1);
    g.fillStyle = lit ? '#6a4a8a' : '#2a1838'; for (const [x, y, r] of blobs) J.pxDisc(g, x, y, r);
    g.fillStyle = lit ? '#a888d0' : '#3e2650'; for (const [x, y, r] of blobs) J.pxDisc(g, x - 2, y - 3, r - 3);
    g.fillStyle = lit ? '#ffffff' : '#5a3a68'; for (const [x, y, r] of blobs) if (r > (small ? 7 : 9)) J.pxDisc(g, x - 3, y - 5, r - (small ? 6 : 8));
    g.fillStyle = lit ? '#ffb0a0' : '#6a2a3a'; for (const [x, y, r] of blobs) g.fillRect(Math.round(x - r / 2), Math.round(y + r - 1), Math.round(r), 1);
    return (castle[key] = c);
  };
  // jagged lightning bolt from (x, y0) down to y1
  const bolt = (ctx, x, y0, y1, seed, col = '#ffffff') => {
    let px = x;
    for (let y = y0; y < y1; y += 3) { const nx = x + Math.round((J.hash(y, seed) - 0.5) * 10); ctx.fillStyle = '#c8a8ff'; ctx.fillRect(Math.min(px, nx) - 1, y, Math.abs(nx - px) + 3, 3); ctx.fillStyle = col; ctx.fillRect(Math.min(px, nx), y, Math.abs(nx - px) + 1, 3); px = nx; }
  };
  // the far castle of the title screen: 64 x 56, hazed into the distance, on a crag whose foot
  // dithers away into the hills; lit = the lightning-flash version. Windows are drawn live.
  const FAR = { W: 64, H: 56, PAD: 20, FOOT: 16, wins: [[5, 36], [58, 34], [16, 28], [47, 25], [27, 22], [36, 22], [27, 30], [36, 30]] };
  const farCastle = (lit) => {
    const key = lit ? 'f1' : 'f0';
    if (castle[key]) return castle[key];
    const PAD = FAR.PAD, CH2 = FAR.H + FAR.FOOT, c = J.makeCanvas(FAR.W + PAD * 2, CH2), g = c.ctx;
    const P = lit ? { o: '#8a7ab8', b: '#c8b8f0', d: '#a898d8', l: '#ffffff', r: '#e0d0ff', k: '#b8a8e0' } : { o: '#3a2c5a', b: '#54467a', d: '#4a3c6e', l: '#7a6a9a', r: '#665488', k: '#42355f' };
    const R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(PAD + x, y, w, h); };
    // the crag: a flat top under the castle, ragged flanks, dithered away at the foot
    for (let x = -PAD; x < FAR.W + PAD; x++) {
      const u = Math.abs(x + 0.5 - FAR.W / 2) / (FAR.W / 2 + PAD);
      const top = FAR.H - 3 + Math.round(Math.max(0, u - 0.6) * 34 + (u > 0.6 ? J.hash(x >> 1, 9) * 3 : 0));
      for (let y = top; y < CH2; y++) {
        const fade = (y - (CH2 - 9)) / 9, th = (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        if (fade > 0 && fade > th) continue;
        R(y === top ? P.o : y === top + 1 && x < FAR.W / 2 ? P.l : (x * 3 + y * 5) % 23 === 0 ? P.o : x < FAR.W * 0.35 ? P.d : P.k, x, y, 1, 1);
      }
    }
    const tower = (x, w, top, rh) => {
      R(P.o, x - 1, top - 1, w + 2, FAR.H - top + 1); R(P.b, x, top, w, FAR.H - top); R(P.l, x, top, 1, FAR.H - top); R(P.d, x + w - 1, top, 1, FAR.H - top);
      const mx = x + (w >> 1);
      for (let k = 0; k < rh; k++) { const hw = Math.round(((k + 1) / rh) * (w / 2 + 0.5)); R(P.o, mx - hw - 1, top - rh + k, hw * 2 + 3, 1); R(P.r, mx - hw, top - rh + k, hw * 2 + 1, 1); R(P.l, mx - hw, top - rh + k, 1, 1); }
      R(P.o, mx, top - rh - 3, 1, 3);
    };
    tower(2, 7, 32, 7); tower(55, 7, 30, 8); tower(13, 7, 24, 9); tower(44, 7, 21, 10);
    tower(24, 16, 17, 10);
    // the keep's horns
    for (const [hx, s] of [[24, -1], [39, 1]]) for (const [dx, dy] of [[0, 0], [1, -2], [2, -4], [2, -6], [1, -8], [0, -9]]) { R(P.o, hx + s * dx - 1, 17 + dy - 1, 3, 3); R(P.l, hx + s * dx, 17 + dy, 1, 2); }
    // curtain wall with merlons (in front: drawn again over anything that rises behind it)
    R(P.o, 3, 39, 58, FAR.H - 39); R(P.b, 4, 40, 56, FAR.H - 40); R(P.l, 4, 40, 56, 1); R(P.d, 4, 44, 56, 1);
    for (let x = 4; x < 60; x += 3) { R(P.o, x - 1, 37, 3, 3); R(P.b, x, 38, 1, 2); }
    // gate
    R(P.o, 29, 47, 6, FAR.H - 47); R(lit ? '#6a5a9a' : '#1e1430', 30, 48, 4, FAR.H - 48);
    return (castle[key] = c);
  };
  // draw it with the castle's ground line at (cx, gy). vel: { k: 0..1 risen, pose, lit } puts the
  // Demon Lord (a half-size back-lit shadow) behind the battlements, rising up over them.
  const drawFarCastle = (ctx, cx, gy, t, lit, vel) => {
    const c = farCastle(lit), X = Math.round(cx - FAR.W / 2), Y = Math.round(gy - FAR.H);
    ctx.drawImage(c, X - FAR.PAD, Y);
    if (vel && vel.k > 0) {
      const fy = Y + 37 + 40 - Math.round(J.ease.outQuad(vel.k) * 27);
      ui.bossSil(ctx, 8, X + 34, fy, t, { scale: 0.5, flip: true, pose: vel.pose, rim: lit ? '#ffffff' : '#ff6a3a', body: lit ? '#3a2a5a' : '#140a1e' });
      ctx.drawImage(c, 0, 37, c.width, FAR.H - 37 + FAR.FOOT, X - FAR.PAD, Y + 37, c.width, FAR.H - 37 + FAR.FOOT);
    }
    if (lit) return;
    for (const [wx, wy] of FAR.wins) {
      if (vel && vel.k > 0 && wy < 37 && wx > 20 && wx < 44) continue; // he stands in front of the keep
      ctx.fillStyle = J.hash(wx, Math.floor(t / 11) + wy) > 0.85 ? '#ffd07a' : '#ff6a3a'; ctx.fillRect(X + wx, Y + wy, 1, 2);
    }
  };

  // ======================= TITLE =======================
  // attract scene: Jamie runs through Sunny Isles, hopping foes from every world; every 16 s he
  // stops, the storm over Velscour's castle flashes and the Demon Lord's ghost laughs at him.
  const TITLE_FOES = [
    { f: 'bug', v: 0.45 }, { f: 'e_penguin', v: 0.55 }, { f: 'ec_jack', v: 0.5 }, { f: 'ed_gummy', v: 0.6 },
    { f: 'e_rattle', v: 0.45 }, { f: 'ed_lunabun', v: 0.55 }, { f: 'e_tot', v: 0.5 }, { f: 'ec_tiki', v: 0.4 },
    { f: 'e_parrot', v: 0.9, fly: 1 }, { f: 'bee', v: 0.8, fly: 1 }, { f: 'ec_shy', v: 0.6, fly: 1 }, { f: 'e_gusty', v: 0.7, fly: 1 },
  ];
  const resetSave = () => {
    const keep = { opts: J.save.opts, seenEnding: J.save.seenEnding };
    try { localStorage.removeItem(J.SAVE_KEY); } catch (e) { /* private mode */ }
    const fresh = J.loadSave();
    for (const k of Object.keys(J.save)) delete J.save[k];
    Object.assign(J.save, fresh, keep);
    J.writeSave();
    J.session.reset();
    if (J.game) { J.game.lastLevel = 1; J.game.lastStage = 1; }
  };
  const hasSave = () => { const s = J.save; return (s.unlocked || 1) > 1 || Object.keys(s.cleared || {}).length > 0 || Object.values(s.gems || {}).some((g) => g && g.some(Boolean)); };
  ui.title = {
    enter() {
      this.t = 0; this.scroll = 0; this.speed = 1; this.sub = null;
      J.audio.playSong('title'); J.input.clear();
      this.mode = ui.title.opened ? 'menu' : 'press'; this.mt = 0;
      this.buildMenu();
      this.jy = 0; this.jvy = 0; this.foes = []; this.nextFoe = 70; this.fx = new Pool(60);
      this.beat = -1; this.castleX = undefined;
      // the scripted title show (src/title_show.js) replaces the attract scene when present
      this.mb = { x: 0, y: 0, w: 0, h: 0 };
      this.env = { t: 0, vw: J.view.w, vh: J.view.h, menuOpen: false, menuBox: null, promptY: 0 };
      if (J.titleShow) { J.titleShow.hosted = true; this.syncEnv(); J.titleShow.enter(this.env); }
    },
    // what the title show needs to know: time, view, and where the menu panel is (to stay clear of it)
    syncEnv() {
      const e = this.env, Lo = this.layout(), vw = J.view.w;
      e.t = this.t; e.vw = vw; e.vh = J.view.h; e.promptY = Lo.promptY;
      let box = null;
      if (this.sub) box = this.subBox(Lo);
      else if (this.mode === 'menu') { const w = this.menu.fullWidth() + 40; box = [Math.round(vw / 2 - w / 2), Lo.mtop, w, this.menu.height()]; }
      if (box) { this.mb.x = box[0]; this.mb.y = box[1]; this.mb.w = box[2]; this.mb.h = box[3]; }
      e.menuOpen = !!box; e.menuBox = box ? this.mb : null;
      return Lo;
    },
    // the options / new-game panel: [x, y, w, h, under the logo?, header height]
    subBox(Lo) {
      const vw = J.view.w, m = this.sub === 'options' ? this.opt : this.conf, conf = this.sub === 'confirm';
      const head = conf ? 26 : 16, h = m.height() + head + 4, pw = Math.max(m.width() + 44, conf ? F.width('YOUR SAVED PROGRESS WILL BE ERASED.') + 20 : 0);
      const under = Lo.logoBot + 4 + h + 6 <= Lo.gy - 2, top = under ? Lo.logoBot + 4 : Math.max(4, Math.round((Lo.gy - h - 6) / 2));
      return [Math.round(vw / 2 - pw / 2), top, pw, h + 6, under, head];
    },
    buildMenu() {
      const save = hasSave(), items = [];
      if (save) items.push({ label: 'CONTINUE', act: () => { J.audio.play('select'); J.game.go('map'); } });
      items.push({ label: 'NEW GAME', act: () => { if (save) this.openConfirm(); else { resetSave(); J.game.go('map'); } } });
      items.push({ label: 'OPTIONS', act: () => { this.sub = 'options'; this.opt = optionsMenu(() => { this.sub = null; }); } });
      items.push({ label: 'CREDITS', act: () => J.game.go('credits') });
      this.menu = new Menu(items, { minW: 112 });
    },
    openConfirm() {
      this.sub = 'confirm';
      this.conf = new Menu([
        { label: 'NO, KEEP MY GAME', act: () => { this.sub = null; } },
        { label: 'YES, START OVER', act: () => { resetSave(); this.buildMenu(); J.game.go('map'); } },
      ]);
    },
    update() {
      this.t++;
      if (J.titleShow) { this.syncEnv(); J.titleShow.update(this.env); } else this.step();
      const inp = J.input;
      if (this.mode === 'press') {
        const taps = inp.consumeTaps();
        if (this.t > 24 && (inp.pressed.jump || inp.pressed.action || inp.pressed.action2 || inp.pressed.pause || taps.length)) { J.audio.play('select'); this.mode = 'menu'; this.mt = 0; ui.title.opened = true; }
        return;
      }
      this.mt++;
      if (this.sub) {
        if (inp.pressed.pause) { this.sub = null; J.audio.play('move'); return; }
        const it = (this.sub === 'options' ? this.opt : this.conf).update();
        if (it) it.act();
        return;
      }
      const it = this.menu.update();
      if (it) it.act();
    },
    // the attract choreography: Jamie runs and hops foes; when the far castle drifts to its
    // mark he stops, lightning strikes it and the Demon Lord's ghost laughs (the "beat")
    step() {
      const vw = J.view.w, jx = Math.round(vw * 0.22), trig = Math.round(vw * 0.7);
      if (this.castleX === undefined) this.castleX = trig + 72;
      if (this.beat >= 0) { this.beat++; if (this.beat > 330) this.beat = -1; }
      const run = this.beat < 0 || this.beat >= 300;
      this.speed += ((run ? 1 : 0) - this.speed) * (run ? 0.04 : 0.06);
      if (!run && this.speed < 0.03) this.speed = 0;
      this.scroll += this.speed * 1.2;
      const prev = this.castleX;
      this.castleX -= this.speed * 1.2 * 0.16;
      if (this.castleX < -70) this.castleX += vw + 140;
      if (this.beat < 0 && prev > trig && this.castleX <= trig) this.beat = 0;
      if (this.beat === 56) J.audio.play('thunder');
      if (this.beat === 104) J.audio.play('laugh');
      // no new foes while the beat is due (the road is clear when Jamie stops)
      const due = this.beat >= 0 || (this.castleX > trig && (this.castleX - trig) / 0.192 < 240);
      if (--this.nextFoe <= 0 && !due) {
        const k = TITLE_FOES[Math.floor(Math.random() * TITLE_FOES.length)], fr = framesOf(k.f);
        if (fr.length) this.foes.push({ fr, x: vw + 24, v: k.v, fly: !!k.fly, h: 40 + Math.random() * 26, t: 0, ph: Math.random() * 6 });
        this.nextFoe = 80 + Math.floor(Math.random() * 70);
      }
      for (const f of this.foes) { f.t++; f.x -= f.v + this.speed * 1.2; }
      this.foes = this.foes.filter((f) => f.x > -40);
      // Jamie hops any walker about to reach him
      const onGround = this.jy === 0 && this.jvy === 0;
      if (onGround && this.foes.some((f) => !f.fly && f.x - jx > 10 && f.x - jx < 30 + (f.v + this.speed * 1.2) * 6)) this.jvy = -3.7;
      if (this.jvy || this.jy) { this.jvy += 0.19; this.jy = Math.min(0, this.jy + this.jvy); if (this.jy === 0) { this.jvy = 0; for (let i = 0; i < 4; i++) this.fx.add({ type: 'dust', x: jx + (i < 2 ? -4 : 4), y: 0, vx: (i < 2 ? -0.6 : 0.6) * (1 + i % 2), vy: -0.3, life: 16, r: 2, col: '#fff6e0', col2: '#d8c8b0' }); } }
      if (onGround && this.speed > 0.5 && this.t % 14 === 0) this.fx.add({ type: 'dust', x: jx - 6, y: 0, vx: -0.8, vy: -0.25, life: 14, r: 2, col: '#f0e6d0', col2: '#c8b8a0' });
      this.fx.update();
    },
    // the logo (src/logo.js) sits at the top; menus and prompts go under it
    layout() {
      const vh = J.view.h, gy = vh - 26, box = ui.logoBox ? ui.logoBox() : null;
      const logoBot = box ? box.y + box.h : 8 + ui.logoHeight(3);
      const mtop = Math.max(logoBot + 6, Math.round(vh * 0.5));
      this.menu.cols = mtop + this.menu.items.length * rowPitch() > gy - 4 ? 2 : 1;
      return { gy, logoBot, mtop, promptY: Math.max(Math.round(vh * 0.58), logoBot + 12) };
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t, show = J.titleShow;
      const Lo = show ? this.syncEnv() : this.layout(), gy = Lo.gy;
      // scene (the title show's back layer, or the built-in attract scene), logo, show's front layer
      if (show) show.draw(ctx, 'back', this.env); else this.drawScene(ctx, Lo);
      const sb = this.sub ? this.subBox(Lo) : null;
      if (!sb || sb[4] || show) ui.logo(ctx, vw / 2, 8, t);
      if (show) show.draw(ctx, 'front', this.env);
      // menus and prompts
      if (sb) {
        const m = this.sub === 'options' ? this.opt : this.conf, [px, top, pw, ph, , head] = sb;
        bigFrame(ctx, px, top, pw, ph, 'glass');
        if (this.sub === 'confirm') {
          text(ctx, 'START A NEW GAME?', vw / 2, top + 6, { align: 'center', color: '#ffe27a' });
          text(ctx, 'YOUR SAVED PROGRESS WILL BE ERASED.', vw / 2, top + 16, { align: 'center', color: '#ff9a8a' });
        } else text(ctx, 'OPTIONS', vw / 2, top + 6, { align: 'center', color: '#ffe27a' });
        m.draw(ctx, vw / 2, top + head + 4, t);
      } else if (this.mode === 'press') {
        if (t > 60 && Math.floor(t / 28) % 2 === 0) text(ctx, ui.prompt('START'), vw / 2, Lo.promptY, { align: 'center', color: '#fff6d8' });
      } else {
        const slide = Math.max(0, 12 - this.mt * 2);
        ctx.save(); if (slide) ctx.globalAlpha = step4(this.mt / 6);
        this.menu.draw(ctx, vw / 2, Lo.mtop + slide, t);
        ctx.restore();
        const it = this.menu.items[this.menu.sel], iy = Lo.mtop + this.menu.height() + 1;
        if (it && it.label === 'CONTINUE' && iy + 8 < gy - 18) {
          const gems = Object.values(J.save.gems).reduce((a, g) => a + g.reduce((x, y) => x + y, 0), 0);
          const st = J.STAGES[(J.save.unlocked || 1) - 1], nm = st ? J.stageName(st).toUpperCase() : '';
          text(ctx, F.fit('NEXT: ' + nm + '   GEMS ' + gems + '/120', vw - 16), vw / 2, iy, { align: 'center', color: '#c8f0ff' });
        }
      }
      // the controls line sits on a soft dark band so it stays readable over any ground strip
      const cl = ui.controlsLine(), cw = F.width(cl) + 16;
      ctx.fillStyle = 'rgba(14,8,28,0.55)'; ctx.fillRect(Math.round(vw / 2 - cw / 2), vh - 14, cw, 11);
      ctx.fillRect(Math.round(vw / 2 - cw / 2) + 1, vh - 15, cw - 2, 13);
      text(ctx, cl, vw / 2, vh - 11, { align: 'center', color: '#e8dcc8' });
    },
    // the built-in attract scene (used when src/title_show.js is not loaded)
    drawScene(ctx, Lo) {
      const vw = J.view.w, vh = J.view.h, t = this.t, b = this.beat, gy = Lo.gy;
      // the castle beat: lightning strikes, the Demon Lord rises over his battlements and laughs
      const flash = (b >= 56 && b < 66 && b % 4 < 2) || (b >= 150 && b < 154);
      const vk = b < 58 || b > 290 ? 0 : b < 88 ? (b - 58) / 30 : b > 250 ? (290 - b) / 40 : 1;
      drawBg(ctx, 'meadow', this.scroll, t / 60, 3, () => {
        const cx = Math.round(this.castleX), cgy = gy - 34;
        if (flash) bolt(ctx, cx + 3, cgy - 62, cgy - 44, Math.floor(t / 7));
        drawFarCastle(ctx, cx, cgy, t, flash, { k: vk, pose: b > 100 && b < 220 ? 'laugh' : 'raise' });
        ctx.drawImage(stormCloud(flash, true), cx - 50, cgy - FAR.H - 30);
        if (flash) { ctx.globalAlpha = 0.25 * flashK(); ctx.fillStyle = '#e8d8ff'; ctx.fillRect(0, 0, vw, vh); ctx.globalAlpha = 1; }
      });
      drawGround(ctx, 'meadow', gy, this.scroll);
      // foes and Jamie
      for (const f of this.foes) {
        const n = f.fr[Math.floor(f.t / (f.fly ? 6 : 9)) % f.fr.length];
        if (f.fly) A.draw(ctx, n, Math.round(f.x), Math.round(gy - f.h + Math.sin(f.t * 0.08 + f.ph) * 4), { flip: true });
        else A.draw(ctx, n, Math.round(f.x), footY(n, gy), { flip: true });
      }
      const jx = Math.round(vw * 0.22);
      let pose;
      if (this.jy < 0) pose = this.jvy < -1 ? 'jump' : this.jvy < 1 ? 'peak' : 'fall';
      else if (this.speed > 0.15) pose = 'run' + (1 + Math.floor(this.scroll / 7) % 6);
      else if (b >= 0 && b < 60) pose = 'skid';
      else if (b >= 70 && b < 170) pose = 'lookup';
      else if (b >= 170 && b < 200) pose = 'front';
      else if (b >= 200 && b < 270) pose = 'thumbsup';
      else pose = Math.floor(t / 70) % 5 === 4 ? 'blink' : Math.floor(t / 40) % 2 ? 'idle2' : 'idle';
      ctx.fillStyle = 'rgba(20,10,30,0.35)'; ctx.fillRect(jx - 5 - Math.round(this.jy / 8), gy - 1, 11 + Math.round(this.jy / 4), 2);
      J.drawJamie(ctx, pose, jx, Math.round(gy + this.jy), { scarf: this.speed > 0.2 || this.jy < 0 ? 'blow' : 'hang', t });
      this.fx.draw(ctx, 0, gy - 2);
    },
  };

  // ======================= WORLD MAP =======================
  const NODES = [[0.07, 0.68], [0.165, 0.36], [0.26, 0.64], [0.355, 0.3], [0.45, 0.62], [0.545, 0.34], [0.64, 0.68], [0.735, 0.36], [0.83, 0.64], [0.925, 0.32]];
  // dark / mid / light top colours for each world's island
  const REGION3 = {
    meadow: ['#3e9a3a', '#7ed05a', '#b8f07a'], forest: ['#24603a', '#3e9a46', '#6ac060'], cave: ['#4a3a78', '#7a6aa8', '#a898d0'],
    desert: ['#c89040', '#e8c070', '#fff0a8'], castle: ['#5a5a78', '#8a8aa8', '#b8b8d0'], snow: ['#a8c0e8', '#e8f0ff', '#ffffff'],
    beach: ['#c8a868', '#f0d898', '#fff4c8'], sky: ['#78a8e0', '#b8e0ff', '#e8f8ff'], factory: ['#6a4a42', '#a07a6a', '#c8a090'], lava: ['#7a2a1a', '#c04a2a', '#f07a3a'],
  };
  ui.map = {
    enter() {
      this.t = 0; J.audio.playSong('map'); J.input.clear();
      const unlocked = J.save.unlocked || 1;
      this.sel = Math.min(J.game.lastLevel || unlocked, unlocked);
      this.tok = { x: 0, y: 0, hop: 0 }; this.place(true);
      this.menu = null;
    },
    place(snap) { const n = NODES[this.sel - 1]; this.target = { x: n[0], y: n[1] }; if (snap) { this.tok.x = n[0]; this.tok.y = n[1]; } },
    update() {
      this.t++;
      const inp = J.input, unlocked = J.save.unlocked || 1;
      if (inp.pressed.right || inp.pressed.up) { if (this.sel < unlocked) { this.sel++; this.place(); J.audio.play('move'); } else J.audio.play('bump'); }
      if (inp.pressed.left || inp.pressed.down) { if (this.sel > 1) { this.sel--; this.place(); J.audio.play('move'); } }
      this.tok.x += (this.target.x - this.tok.x) * 0.2; this.tok.y += (this.target.y - this.tok.y) * 0.2;
      const taps = inp.consumeTaps();
      for (const t of taps) {
        const vw = J.view.w, vh = J.view.h;
        // nearest island within reach: first tap selects, tapping the selected island plays
        let hit = -1, bd = Math.max(16, Math.min(vw * 0.064, vh * 0.15));
        for (let i = 0; i < NODES.length; i++) { const d = Math.hypot(t.x - NODES[i][0] * vw, t.y - (NODES[i][1] * vh * 0.82 + 8)); if (d < bd) { bd = d; hit = i; } }
        if (hit >= 0) { if (hit + 1 > unlocked) J.audio.play('bump'); else if (this.sel === hit + 1) return this.play(); else { this.sel = hit + 1; this.place(); J.audio.play('move'); } continue; }
        if (this.playRect && t.x >= this.playRect.x && t.x <= this.playRect.x + this.playRect.w && t.y >= this.playRect.y && t.y <= this.playRect.y + this.playRect.h) return this.play();
        if (this.backRect && t.x >= this.backRect.x && t.x <= this.backRect.x + this.backRect.w && t.y >= this.backRect.y && t.y <= this.backRect.y + this.backRect.h) { J.game.go('title'); return; }
      }
      if (inp.pressed.jump || inp.pressed.action) this.play();
      if (inp.pressed.pause) J.game.go('title');
    },
    play() { J.audio.play('select'); J.game.startLevel(this.sel); },
    // islands are pixel-exact span ellipses, rendered once per view size into a cache
    buildIslands(vw, vh) {
      const c = J.makeCanvas(vw, vh), g = c.ctx;
      const my = (y) => y * vh * 0.82 + 8;
      const span = (cx, cy, rx, ry, col, test) => {
        for (let dy = -ry; dy <= ry; dy++) {
          const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))) + 0.0001);
          if (!test) { g.fillStyle = col; g.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1); continue; }
          for (let dx = -hw; dx <= hw; dx++) { const cc = test(dx, dy, hw); if (cc) { g.fillStyle = cc; g.fillRect(cx + dx, cy + dy, 1, 1); } }
        }
      };
      const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const dz = (x, y, v) => v * 16 > B4[(y & 3) * 4 + (x & 3)];
      NODES.forEach((n, i) => {
        const th = J.LEVELS[i].theme, cols = REGION3[th] || REGION3.meadow;
        const x = Math.round(n[0] * vw), y = Math.round(my(n[1]));
        const r = Math.min(vw * 0.064, vh * 0.15) * (J.LEVELS[i].boss ? 1.12 : 1);
        const rx = Math.round(r), ry = Math.round(r * 0.6);
        span(x, y + 4, rx + 4, ry + 3, null, (dx, dy) => (dz(x + dx, y + dy, 0.55) ? '#3e78c8' : null)); // shallows
        span(x, y + 4, rx + 1, ry + 1, OUT);                         // outline (cliff base)
        span(x, y + 4, rx, ry, null, (dx, dy) => (dy > ry * 0.2 ? '#8a6040' : '#a87a50')); // cliff face
        span(x, y, rx + 1, ry + 1, OUT);
        span(x, y, rx, ry, '#e8c890');                                // beach rim
        span(x, y, rx - 1, ry - 1, null, (dx, dy) => (dy < -ry * 0.4 && dx < 0 ? '#fff0c0' : null));
        span(x, y - 1, rx - 3, ry - 3, null, (dx, dy, hw) => {       // region top, lit from the upper left
          const u = dx / Math.max(1, rx - 3) + dy / Math.max(1, ry - 3);
          if (u < -0.75 && (u < -0.95 || dz(x + dx, y + dy, 0.5))) return cols[2];
          if (u > 0.6 && (u > 0.85 || dz(x + dx, y + dy, 0.5))) return cols[0];
          if (Math.abs(dx) === hw) return cols[0];
          return cols[1];
        });
      });
      return c;
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t;
      // sea: deep blue with drifting wave dashes
      ctx.fillStyle = '#2a5aa8'; ctx.fillRect(0, 0, vw, vh);
      for (let y = 0; y < vh; y += 6) for (let x = (y / 6 % 2) * 12; x < vw; x += 24) { ctx.fillStyle = '#3a74c8'; ctx.fillRect(Math.round(x + Math.sin(t * 0.03 + y) * 3), y, 6, 1); }
      const my = (y) => y * vh * 0.82 + 8;
      const unlocked = J.save.unlocked || 1;
      if (!this.isles || this.isles.width !== vw || this.isles.height !== vh) this.isles = this.buildIslands(vw, vh);
      ctx.drawImage(this.isles, 0, 0);
      // path
      for (let i = 0; i < NODES.length - 1; i++) {
        const a = NODES[i], b = NODES[i + 1];
        const open = i + 2 <= unlocked;
        for (let k = 0; k <= 12; k++) { const f = k / 12; const x = (a[0] + (b[0] - a[0]) * f) * vw, y = my(a[1] + (b[1] - a[1]) * f) - Math.sin(f * Math.PI) * 10; ctx.fillStyle = OUT; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4); ctx.fillStyle = open ? '#fff6d8' : '#8a7a8a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); }
      }
      // landmarks stand over the path dots
      NODES.forEach((n, i) => { ui.mapProp(ctx, J.LEVELS[i].theme, Math.round(n[0] * vw), Math.round(my(n[1])), t); });
      // nodes: pixel discs, padlock when locked, flag when cleared, gem pips
      const disc = (x, y, r, col) => { ctx.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.3); ctx.fillRect(x - hw, y + dy, hw * 2 + 1, 1); } };
      NODES.forEach((n, i) => {
        const x = Math.round(n[0] * vw), y = Math.round(my(n[1]));
        const lvl = i + 1, open = lvl <= unlocked, cleared = (J.save.cleared || {})[lvl];
        const boss = J.LEVELS[i].boss;
        disc(x, y + 1, 8, OUT);
        disc(x, y + 1, 7, !open ? '#4a3a52' : cleared ? '#c8901a' : boss ? '#a8302a' : '#c8b898');
        disc(x, y, 7, OUT);
        disc(x, y, 6, !open ? '#6a5a6a' : cleared ? '#ffc93a' : boss ? '#ff5a4a' : '#fff6d8');
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x - 3, y - 4, 3, 1); ctx.fillRect(x - 4, y - 3, 1, 2);
        if (open) text(ctx, String(lvl), x, y - 3, { align: 'center', color: OUT, outline: null });
        else { // padlock: steel shackle over a brass body with a keyhole
          ctx.fillStyle = OUT; ctx.fillRect(x - 3, y - 6, 7, 6);
          ctx.fillStyle = '#6a5a6a'; ctx.fillRect(x - 1, y - 4, 3, 3);
          ctx.fillStyle = '#d8d0e8'; ctx.fillRect(x - 2, y - 5, 1, 5); ctx.fillRect(x + 2, y - 5, 1, 5); ctx.fillRect(x - 1, y - 5, 3, 1);
          ctx.fillStyle = OUT; ctx.fillRect(x - 4, y - 1, 9, 7);
          ctx.fillStyle = '#e8b030'; ctx.fillRect(x - 3, y, 7, 5);
          ctx.fillStyle = '#ffe27a'; ctx.fillRect(x - 3, y, 7, 1); ctx.fillStyle = '#a8741a'; ctx.fillRect(x - 3, y + 4, 7, 1);
          ctx.fillStyle = OUT; ctx.fillRect(x, y + 1, 1, 3);
        }
        if (cleared) { // little pennant on a pole, flapping
          const fx = x + 7, fy = y - 14, w = Math.floor(t / 12) % 2;
          ctx.fillStyle = OUT; ctx.fillRect(fx - 1, fy - 1, 3, 15); ctx.fillStyle = '#e8e0f0'; ctx.fillRect(fx, fy, 1, 13);
          ctx.fillStyle = OUT; ctx.fillRect(fx + 1, fy - 1, 7, 6);
          ctx.fillStyle = '#ff5a4a'; ctx.fillRect(fx + 1, fy, 6 - w, 2); ctx.fillRect(fx + 1, fy + 2, 4 + w, 2); ctx.fillStyle = '#ffb0a0'; ctx.fillRect(fx + 1, fy, 3, 1);
        }
        const g = J.save.gems[lvl] || [0, 0, 0];
        if (open) for (let k = 0; k < 3; k++) { ctx.fillStyle = OUT; ctx.fillRect(x - 6 + k * 5, y + 9, 4, 4); ctx.fillStyle = g[k] ? '#8ee0ff' : '#4a3a5a'; ctx.fillRect(x - 5 + k * 5, y + 10, 2, 2); }
      });
      // token: full-size Jamie hopping between islands, with a shadow
      const tx = Math.round(this.tok.x * vw) - 13, ty = Math.round(my(this.tok.y)) + 2; // beside the disc, so its number shows
      const moving = Math.abs(this.tok.x - this.target.x) + Math.abs(this.tok.y - this.target.y) > 0.004;
      const hop = moving ? Math.round(Math.abs(Math.sin(t * 0.3)) * 6) : Math.round(Math.abs(Math.sin(t * 0.08)) * 2);
      ctx.fillStyle = 'rgba(20,10,30,0.45)'; ctx.fillRect(tx - 5, ty - 1, 11, 2); ctx.fillRect(tx - 3, ty - 2, 7, 4);
      J.drawJamie(ctx, moving ? (Math.floor(t / 6) % 2 ? 'run1' : 'run2') : (Math.floor(t / 90) % 6 === 5 ? 'blink' : 'idle'), tx, ty - 1 - hop, { flip: this.target.x < this.tok.x, scarf: moving ? 'blow' : 'hang', t });
      // info panel
      const d = J.LEVELS[this.sel - 1];
      const pw = Math.min(vw - 16, 300), px = Math.round(vw / 2 - pw / 2), py = vh - 40;
      panel(ctx, px, py, pw, 34);
      text(ctx, 'LEVEL ' + this.sel + '  ' + d.name.toUpperCase(), px + 8, py + 6, { color: '#ffe27a' });
      const sec = (J.save.secrets[this.sel] || []).length;
      text(ctx, 'SECRETS ' + Math.min(sec, d.secrets || 3) + '/' + (d.secrets || 3), px + 8, py + 19, { color: '#c8c0e0' });
      const g = J.save.gems[this.sel] || [0, 0, 0];
      for (let k = 0; k < 3; k++) A.draw(ctx, g[k] ? 'gem_s' : 'gem_empty', px + 100 + k * 10, py + 26, {});
      // tap targets at least ~44 CSS px tall on touch (larger than the drawn buttons)
      const mh = J.isTouch ? Math.ceil(44 / (J.view.scale / (J.view.dpr || 1))) : 16;
      this.playRect = { x: px + pw - 70, y: Math.round(py + 17 - Math.max(22, mh) / 2), w: 68, h: Math.max(22, mh) };
      panel(ctx, px + pw - 62, py + 10, 52, 15, 'rgba(255,170,60,0.95)', '#fff6c0');
      text(ctx, 'PLAY', px + pw - 36, py + 14, { align: 'center', color: OUT, outline: '#fff6c0' });
      const sl = J.view.safeL || 0;
      this.backRect = { x: 0, y: 0, w: sl + 54, h: Math.max(18, mh) };
      panel(ctx, sl + 3, 3, 46, 13, 'rgba(28,16,44,0.85)', '#8a7aa8');
      text(ctx, '{ TITLE', sl + 8, 6, { color: '#fff6d8' });
      text(ctx, 'WORLD OF JAMIE', vw / 2, 6, { align: 'center', color: '#ffe27a' });
    },
  };
  // world-map landmarks: small pixel set-pieces standing on the back-left of each island
  ui.mapProp = (ctx, th, x0, y0, t) => {
    const r = Math.min(J.view.w * 0.064, J.view.h * 0.15);
    const x = Math.round(x0 - r * 0.55), y = Math.round(y0 - 3);
    const R = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
    // outlined triangle (peak / pine / pyramid): base width w at y+b, height h, lit left half
    const tri = (a, b, w, h, lit, shade, step = 1) => {
      for (let k = 0; k < h; k++) { const hw = Math.max(0, Math.round(((k + 1) / h) * w / 2)); R(OUT, a - hw - 1, b - h + k, hw * 2 + 3, 1); }
      for (let k = 0; k < h; k++) { const hw = Math.round(((k + 1) / h) * w / 2) - 1; if (hw < 0) continue; R(lit, a - hw, b - h + k + 1, hw + 1, 1); R(shade, a + 1, b - h + k + 1, hw, 1); if (step > 1 && k % step === step - 1) R(shade, a - hw, b - h + k + 1, hw * 2 + 1, 1); }
    };
    switch (th) {
      case 'meadow': // oak + cottage
        R(OUT, -1, -6, 4, 7); R('#7a4a2a', 0, -6, 2, 6);
        [5, 9, 11, 11, 11, 9, 5].forEach((w, k) => { R(OUT, -Math.floor(w / 2) - 1, -18 + k, w + 2, 1); });
        R(OUT, -3, -19, 7, 1); R(OUT, -3, -11, 7, 1);
        [3, 7, 9, 9, 9, 7, 3].forEach((w, k) => { const a = -Math.floor(w / 2); R('#3e9a3a', a, -18 + k, w, 1); if (k < 4) R('#7ed05a', a, -18 + k, Math.ceil(w * 0.55), 1); });
        R('#b8f07a', -3, -16, 2, 1); R('#b8f07a', -4, -15, 1, 1);
        R(OUT, 6, -8, 10, 9); R('#f4e8d0', 7, -6, 8, 6); R('#c84a3a', 6, -11, 10, 4); R(OUT, 7, -12, 8, 1); R('#ff8a6a', 7, -10, 4, 1); R('#5a3a24', 10, -4, 2, 4); R('#8ee0ff', 13, -5, 1, 1);
        break;
      case 'forest':
        tri(-6, 0, 9, 13, '#3e9a46', '#24603a', 3); tri(2, -2, 11, 17, '#4cb43a', '#2a7a3a', 3); tri(10, 0, 9, 12, '#3e9a46', '#24603a', 3);
        R('#5e3a24', 1, -2, 2, 2);
        break;
      case 'cave': // rock hill with a glowing crystal cave mouth
        tri(2, 0, 22, 14, '#8a7ab0', '#5a4a7a');
        R(OUT, -1, -7, 7, 7); R('#140c1c', 0, -6, 5, 6); R('#8ee0ff', 1, -3, 1, 3); R('#d6a8ff', 3, -2, 1, 2);
        if (t % 40 < 20) R('#ffffff', 1, -4, 1, 1);
        R(OUT, 12, -7, 3, 7); R('#8ee0ff', 13, -6, 1, 6); R(OUT, 15, -5, 3, 5); R('#d6a8ff', 16, -4, 1, 4);
        break;
      case 'desert': // stepped pyramid + cactus
        tri(2, 0, 22, 12, '#ffd283', '#d09a50', 3);
        R(OUT, 1, -4, 3, 4); R('#5a2a1a', 2, -3, 1, 3);
        R(OUT, 14, -10, 5, 10); R('#4cb43a', 15, -9, 3, 9); R(OUT, 12, -7, 3, 4); R('#4cb43a', 13, -6, 1, 3); R('#8ad060', 15, -9, 1, 6);
        break;
      case 'castle': { // boss keep with towers and pennants
        const towers = [[-6, 18], [10, 18]];
        R(OUT, -5, -14, 16, 14); R('#8a8aa8', -4, -13, 14, 13); R('#b8b8d0', -4, -13, 3, 13);
        for (const [a, h] of towers) { R(OUT, a - 1, -h - 1, 7, h + 1); R('#9a9ab8', a, -h, 5, h); R('#c8c8e0', a, -h, 1, h); R(OUT, a - 1, -h - 3, 2, 2); R(OUT, a + 2, -h - 3, 2, 2); R(OUT, a + 5, -h - 3, 1, 2); R('#ffc85a', a + 2, -h + 6, 1, 2); }
        const w = Math.floor(t / 10) % 2;
        R(OUT, -4, -26, 1, 7); R('#ff5a4a', -3, -26, 4 - w, 2); R(OUT, 12, -26, 1, 7); R('#ff5a4a', 13, -26, 4 - w, 2);
        R(OUT, 1, -7, 6, 7); R('#2a1631', 2, -6, 4, 6); R('#5a4a6a', 2, -6, 4, 1);
        break;
      }
      case 'snow': // snow-capped peak + pine
        tri(2, 0, 24, 18, '#a6c0ec', '#7290cc');
        for (let k = 0; k < 7; k++) { const hw = Math.round(((k + 1) / 18) * 12) - 1; if (hw >= 0) { R('#ffffff', 2 - hw, -18 + k + 1, hw + 1, 1); R('#d6e2f8', 3, -18 + k + 1, hw, 1); } }
        tri(15, 0, 7, 10, '#3a5e82', '#2a4a6a', 3);
        break;
      case 'beach': { // palm + striped lighthouse
        R(OUT, 13, -14, 3, 14); R('#9a6a44', 14, -13, 1, 13); R(OUT, 8, -17, 13, 4); R('#4cb43a', 9, -16, 11, 2); R('#2a8a3a', 10, -15, 2, 2); R('#2a8a3a', 17, -15, 2, 2);
        R(OUT, -3, -20, 8, 20); R('#fff6d8', -2, -19, 6, 19); R('#e8343c', -2, -15, 6, 3); R('#e8343c', -2, -9, 6, 3); R('#e8343c', -2, -3, 6, 3);
        R(OUT, -2, -23, 6, 4); R(t % 60 < 30 ? '#fff27a' : '#ffc93a', -1, -22, 4, 2); R(OUT, -1, -25, 4, 2);
        break;
      }
      case 'sky': { // cloud with a little sky temple
        R('#ffffff', -6, -6, 20, 5); R('#ffffff', -3, -9, 9, 4); R('#ffffff', 6, -8, 6, 3); R('#d6e8ff', -6, -2, 20, 1);
        R(OUT, -2, -19, 12, 1); R('#fff6d8', -1, -18, 10, 2); R(OUT, -2, -16, 12, 1);
        for (const a of [-1, 3, 7]) { R(OUT, a, -15, 3, 8); R('#fff6d8', a + 1, -15, 1, 8); }
        R(OUT, 1, -22, 6, 3); R('#ffc93a', 2, -21, 4, 1);
        break;
      }
      case 'factory': { // works with chimney, puffing smoke and a gear
        R(OUT, -6, -12, 16, 12); R('#7a6a7a', -5, -11, 14, 11); R('#a07a6a', -5, -11, 14, 2);
        for (const a of [-3, 2, 7]) { R('#ffc85a', a, -7, 2, 2); }
        R(OUT, 6, -22, 5, 10); R('#5a4a5a', 7, -21, 3, 9); R('#c84a3a', 7, -19, 3, 1);
        for (let k = 0; k < 3; k++) { const ph = (t / 30 + k / 3) % 1, sx = 8 + Math.round(ph * 6), sy = -24 - Math.round(ph * 10); R(ph < 0.7 ? '#c8c8e0' : '#8a8aa8', sx, sy, 3 - Math.floor(ph * 2), 3 - Math.floor(ph * 2)); }
        R(OUT, 11, -7, 7, 7); R('#c8c8e0', 12, -6, 5, 5); R(OUT, 14, -4, 1, 1); R(OUT, 13, -8, 1, 1); R(OUT, 15, -8, 1, 1); R(OUT, 18, -5, 1, 1);
        break;
      }
      case 'lava': { // boss volcano, lava crown and glow
        tri(3, 0, 26, 18, '#5a2a2a', '#3a1818');
        R('#ff7a1e', 0, -17, 7, 2); R('#ffd860', 2, -17, 3, 1);
        const f = Math.floor(t / 8) % 3;
        R('#ff5a1e', 1 + f, -16, 2, 5 + f); R('#ffb040', 2 + f, -15, 1, 3);
        for (let k = 0; k < 2; k++) { const ph = (t / 40 + k / 2) % 1; R('#6a5a6a', 2 + Math.round(Math.sin(ph * 6) * 2), -20 - Math.round(ph * 12), 3, 3); }
        break;
      }
      default: break;
    }
  };

  // ======================= INTRO CARD =======================
  // First level of a world: a world card (number, name, the world's art in a band, its boss
  // as a looming shadow). Other levels: a level card (number, name, tagline, gems, lives).
  ui.intro = {
    enter(arg) {
      this.t = 0; this.idx = (arg && arg.index) || 1; this.retry = !!(arg && arg.retry);
      this.d = ui.levelDef(this.idx); this.w = ui.worldOf(this.idx);
      this.world = !this.retry && (this.idx - 1) % 5 === 0;
      this.dur = this.retry ? 70 : this.world ? 230 : 150;
      this.bgKey = bgOf(this.d.theme);
      this.done = false;
      J.audio.stopSong();
    },
    update() {
      this.t++;
      if (this.done) return;
      const inp = J.input, skip = this.t > 30 && (inp.pressed.jump || inp.pressed.action || inp.pressed.pause || inp.consumeTaps().length);
      if (this.t === 52 && this.world) J.audio.play('thunder');
      if (this.t > this.dur || skip) { this.done = true; if (J.game.playFromCard) J.game.playFromCard(); else J.game.beginPlay(); }
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t, d = this.d, W = WORLD[this.w - 1], big = vh >= 220;
      ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, vw, vh);
      // diagonal stripes in the dark margins
      ctx.fillStyle = '#1a1026';
      for (let y = 0; y < vh; y += 2) { const o = ((y - Math.floor(t / 2)) % 16 + 16) % 16; for (let x = -o; x < vw; x += 16) ctx.fillRect(x, y, 6, 1); }
      const name = d.name.toUpperCase(), lvlTag = 'WORLD ' + this.w + '-' + (((this.idx - 1) % 5) + 1);
      // --- layout: top text block, the art band, the info row
      let ns = big ? 3 : 2;
      if (ui.bigWidth(name, ns) > vw - 20) ns = 2;
      if (ui.bigWidth(name, ns) > vw - 20) ns = 1;
      const wname = worldName(this.w);
      let ws = big ? 3 : 2;
      if (ui.bigWidth(wname, ws) > vw - 20) ws = 2;
      const topH = this.world ? 7 * 2 + gDep(2) + 6 + ui.bigHeight(ws) + 4 + 8 : 8 + 5 + ui.bigHeight(ns) + 5 + 8;
      const infoH = this.world ? 30 : 20, y0 = big ? 12 : 7;
      const by = y0 + topH + 6, bh = Math.max(56, vh - by - infoH - (big ? 12 : 6));
      // --- band
      const k = J.ease.outQuad(clamp(t / 16, 0, 1)), bw = Math.round(vw * k);
      if (bw > 0) clipped(ctx, 0, by, bw, bh, () => {
        ctx.save(); ctx.translate(0, by + bh - vh + 14);
        drawBg(ctx, this.bgKey, t * (this.world ? 0.8 : 1.6), t / 60);
        ctx.restore();
        const gy = by + bh - 14;
        drawGround(ctx, d.theme, gy, t * (this.world ? 0.8 : 1.6));
        // Jamie runs in from the left; on world cards he stops to face the boss
        const jx = Math.round(Math.min(vw * 0.28, -20 + t * 3)), stop = this.world && t > 60;
        const pose = stop ? (t > 150 && t < 186 ? 'lookup' : Math.floor(t / 70) % 4 === 3 ? 'blink' : 'idle') : 'run' + (1 + Math.floor(t / 4) % 6);
        if (this.world || d.boss) {
          const rise = clamp((t - 46) / 30, 0, 1), feet = gy + Math.round((1 - J.ease.outQuad(rise)) * (bh * 0.9));
          const sc = W.sil || W.kind === 'velscour' || J.BOSS_CAMEO[W.kind] || bh < 64 * 2 + 10 ? 1 : 2;
          if (rise > 0) ui.bossSil(ctx, this.w, Math.round(vw * 0.74), feet + 1, t, { scale: sc, flip: true });
          if (this.world && (t === 52 || t === 53 || t === 58)) { ctx.fillStyle = 'rgba(255,255,255,' + (0.7 * flashK()) + ')'; ctx.fillRect(0, by, vw, bh); }
        }
        ctx.fillStyle = 'rgba(20,10,30,0.35)'; ctx.fillRect(jx - 5, gy - 1, 11, 2);
        J.drawJamie(ctx, pose, jx, gy, { scarf: stop ? 'hang' : 'blow', t });
        // the band's lit edges
        ctx.fillStyle = OUT; ctx.fillRect(0, by, vw, 2); ctx.fillRect(0, by + bh - 2, vw, 2);
        ctx.fillStyle = W.acc; ctx.fillRect(0, by + 2, vw, 1);
      });
      if (k < 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bw - 2, by, 2, bh); ctx.fillStyle = W.acc; ctx.fillRect(bw - 4, by, 2, bh); }
      // --- top text
      if (this.world) {
        bigText(ctx, 'WORLD ' + this.w, vw / 2, y0, 2, 'gold', { align: 'center', off: dropIn(t, 4, 3, 30, false) });
        const ny = y0 + 7 * 2 + gDep(2) + 6;
        bigText(ctx, wname, vw / 2, ny, ws, W.sty, { align: 'center', off: dropIn(t, 14, 2, ny + 20, false) });
        if (t > 40 && t % 200 < 44) shine(ctx, wname, vw / 2, ny, ws, Math.round(vw / 2 - ui.bigWidth(wname, ws) / 2 - 20 + ((t % 200) / 44) * (ui.bigWidth(wname, ws) + 60) + ny * 0.5), { align: 'center' });
        const sub = W.sub.slice(0, clamp(Math.floor((t - 30) / 1.5), 0, W.sub.length));
        text(ctx, sub, vw / 2, ny + ui.bigHeight(ws) + 4, { align: 'center', color: W.acc });
      } else {
        text(ctx, d.boss ? lvlTag + '   BOSS STAGE' : lvlTag, vw / 2, y0, { align: 'center', color: d.boss ? '#ff8a6a' : W.acc });
        bigText(ctx, name, vw / 2, y0 + 13, ns, d.boss ? 'ruby' : 'gold', { align: 'center', off: dropIn(t, 6, 2, y0 + 40, false) });
        const tag = (d.tagline || '').toUpperCase(), ty = y0 + 13 + ui.bigHeight(ns) + 5;
        text(ctx, F.fit(tag.slice(0, clamp(Math.floor((t - 24) / 1.2), 0, tag.length)), vw - 12), vw / 2, ty, { align: 'center', color: '#fff6d8' });
      }
      // --- info row: (level line on world cards) gems and lives
      let iy = by + bh + (big ? 8 : 5);
      if (this.world) { text(ctx, F.fit('LEVEL ' + this.idx + '   ' + name, vw - 16), vw / 2, iy, { align: 'center', color: '#fff6d8' }); iy += 13; }
      const g = J.save.gems[this.idx] || [0, 0, 0], gw = 3 * 18 + 8, lw = 14 + 4 + F.width('x ' + J.session.lives), tot = gw + 24 + lw, x0 = Math.round(vw / 2 - tot / 2);
      if (t > 10) {
        for (let i = 0; i < 3; i++) {
          const sx = x0 + i * 18; ctx.fillStyle = OUT; ctx.fillRect(sx, iy - 1, 16, 13); ctx.fillStyle = '#241838'; ctx.fillRect(sx + 1, iy, 14, 11);
          if (g[i]) A.draw(ctx, 'gem' + [0, 0, 0, 0, 1, 2, 3, 4, 5, 0][Math.floor((t + i * 9) / 6) % 10], sx + 8, iy + 12, {}); else A.draw(ctx, 'gem_empty', sx + 8, iy + 9, {});
        }
        A.draw(ctx, 'j_head', x0 + gw + 24, iy - 1, {});
        text(ctx, 'x ' + J.session.lives, x0 + gw + 24 + 18, iy + 3, { color: '#fff6d8' });
      }
      // closing wipe
      const out = this.dur - t;
      if (out < 10) dim(ctx, 1 - out / 10, '20,12,28');
    },
  };

  // ======================= PAUSE =======================
  ui.pause = {
    enter() {
      this.t = 0; this.sub = null;
      this.menu = new Menu([
        { label: 'RESUME', act: () => J.game.resume() },
        { label: 'RESTART', ask: 'RESTART', confirm: true, act: () => { J.audio.duck(false); J.game.restartLevel(); } },
        { label: 'OPTIONS', act: () => { this.sub = 'options'; this.opt = optionsMenu(() => { this.sub = null; }); } },
        { label: 'EXIT TO MAP', ask: 'EXIT', confirm: true, act: () => { J.audio.duck(false); J.game.go('map'); } },
      ]);
      J.audio.duck(true); J.audio.play('pause');
    },
    update() {
      this.t++;
      if (this.sub) {
        if (J.input.pressed.pause) { this.sub = null; J.audio.play('move'); return; }
        const it = this.opt.update(); if (it) it.act();
        return;
      }
      if (J.input.pressed.pause && this.t > 2) { J.game.resume(); return; }
      const it = this.menu.update();
      if (it) it.act();
    },
    draw(ctx) {
      const L = J.game.level, vw = J.view.w, vh = J.view.h, t = this.t, p = L.player, d = L.def;
      L.draw(ctx);
      dim(ctx, 0.75);
      // header
      const big = vh >= 220, y0 = big ? 10 : 6;
      bigText(ctx, 'PAUSED', vw / 2, y0, 2, 'gold', { align: 'center', off: (i) => [0, Math.round(Math.sin(t * 0.08 - i * 0.7) * 1)] });
      const w = ui.worldOf(L.index), sub = this.sub ? 'OPTIONS' : F.fit('WORLD ' + w + '-' + (((L.index - 1) % 5) + 1) + '   ' + d.name.toUpperCase(), vw - 16);
      text(ctx, sub, vw / 2, y0 + 20, { align: 'center', color: this.sub ? '#ffe27a' : '#c8c0e0' });
      // menu (left) and loadout + level progress (right)
      const m = this.sub ? this.opt : this.menu, mw = m.width(), top = y0 + (big ? 36 : 32);
      const pw = clamp(vw - mw - 60, 150, 250), totW = mw + 18 + pw, x0 = Math.round(vw / 2 - totW / 2) + 8;
      m.draw(ctx, x0 + mw / 2, top, t);
      const px = x0 + mw + 18, ph = 110;
      bigFrame(ctx, px, top - 2, pw, ph, 'glass');
      text(ctx, 'ABILITIES', px + 8, top + 4, { color: '#ffe27a' });
      const pwr = p.powers || [p.power, null];
      for (let i = 0; i < 2; i++) {
        // icon, the slot's button on this device (ITEM 1 / ITEM 2 on touch), name and how to use it
        const cy = top + 16 + i * 32, kind = pwr[i], btn = J.input.lastDevice === 'touch' ? 'ITEM ' + (i + 1) : ui.slotButton(i);
        ctx.fillStyle = OUT; ctx.fillRect(px + 7, cy, 20, 20); ctx.fillStyle = kind ? '#4a3466' : '#2a1e3c'; ctx.fillRect(px + 8, cy + 1, 18, 18); ctx.fillStyle = kind ? '#6a5088' : '#33264a'; ctx.fillRect(px + 8, cy + 1, 18, 1);
        if (kind && J.POWER_ICON[kind]) A.draw(ctx, J.POWER_ICON[kind], px + 17, cy + 19, {});
        const kw = keycap(ctx, btn, px + 31, cy, { dim: !kind });
        const nm = kind ? (J.POWER_NAMES[kind] || kind).toUpperCase() : 'EMPTY SLOT';
        text(ctx, F.fit(nm, pw - 44 - kw), px + 35 + kw, cy + 2, { color: kind ? '#fff6d8' : '#8a7aa8' });
        const raw = kind ? J.POWER_HINTS[kind] || '' : 'FIND AN ABILITY IN A ? BLOCK';
        const lines = F.wrap(raw.replace(/^B:\s*/, '').replace(/\bB\b/g, ui.slotButton(i)), pw - 40);
        lines.slice(0, 2).forEach((ln, k) => text(ctx, k === 1 && lines.length > 2 ? F.fit(ln + ' ' + lines[2], pw - 40) : ln, px + 31, cy + 12 + k * 9, { color: '#b8a8d8', outline: null }));
      }
      const sy = top + 84;
      ctx.fillStyle = '#5a4a7a'; ctx.fillRect(px + 6, sy - 4, pw - 12, 1);
      text(ctx, 'GEMS', px + 8, sy, { color: '#c8c0e0' });
      for (let i = 0; i < 3; i++) {
        const got = L.gems[i], now = L.gemsThisRun[i];
        A.draw(ctx, got ? 'gem_s' : 'gem_empty', px + 42 + i * 10, sy + 7, {});
        if (now && (t + i * 13) % 50 < 16) twinkle(ctx, px + 44 + i * 10, sy, ((t + i * 13) % 50) / 16);
      }
      const ms = d.secrets || 3, sc = Math.min(L.secretsFound.size, ms);
      text(ctx, 'SECRETS ' + sc + '/' + ms, px + pw - 8, sy, { align: 'right', color: sc >= ms ? '#ffe27a' : '#c8c0e0' });
      A.draw(ctx, 'coin_s', px + 12, sy + 19, {});
      text(ctx, 'x ' + L.coins, px + 19, sy + 11, { color: '#ffe27a' });
      text(ctx, 'TIME ' + mmss(L.time / 60), px + pw - 8, sy + 11, { align: 'right', color: '#c8c0e0' });
      const cl = ui.controlsLine();
      if (cl && top + Math.max(m.height(), ph) + 12 < vh - 11) text(ctx, cl, vw / 2, vh - 11, { align: 'center', color: '#c8c0e0' });
    },
  };

  // ======================= RESULTS =======================
  // Fades in over the finished level (after Jamie's bell, dance and thumbs-up): each bonus row
  // counts up with ticks, gem slots fill with sparkles, the score totals, a rank stamp (S/A/B/C)
  // slams down and a NEW BEST ribbon flies in when the level score beats the saved best.
  const RANK_COL = { S: ['#ffe27a', 'gold'], A: ['#ff8a5a', 'ruby'], B: ['#8ee0ff', 'sky'], C: ['#9be466', 'mint'] };
  ui.results = {
    enter(arg) {
      this.t = 0; this.L = arg.level; this.fx = new Pool(90); this.shake = 0; this.leaving = false;
      const L = this.L, d = L.def, secs = Math.floor(L.time / 60), par = d.par || 240;
      const gemN = L.gemsThisRun.reduce((a, b) => a + b, 0), ms = d.secrets || 3, sec = Math.min(L.secretsFound.size, ms);
      const hurt = L.tookDamage !== undefined ? !!L.tookDamage : !!(J.game && J.game.hurtThisRun);
      const timeBonus = Math.max(0, par - secs) * 20;
      this.rows = [
        { label: 'COINS', icon: 'coin_s', show: String(L.coins), pts: L.coins * 10 },
        { label: 'STAR GEMS', icon: 'gem_s', gems: L.gemsThisRun.slice(), had: L.gems.slice(), pts: gemN * 1000 },
        { label: 'SECRETS', icon: 'secret', show: sec + '/' + ms, pts: sec * 500 },
        { label: 'TIME', icon: 'clock', show: mmss(secs), pts: timeBonus },
        { label: 'NO DAMAGE', icon: 'heart_s', show: hurt ? 'OUCH!' : 'YES!', pts: hurt ? 0 : (d.boss ? 3000 : 2000) },
      ];
      this.bonus = this.rows.reduce((a, r) => a + r.pts, 0);
      this.base = L.score; this.total = L.score + this.bonus;
      J.session.score += this.bonus;
      const r = 40 * gemN / 3 + 25 * sec / ms + 20 * clamp((par - secs) / (par * 0.4), 0, 1) + 15 * (hurt ? 0 : 1);
      this.rank = r >= 88 ? 'S' : r >= 66 ? 'A' : r >= 40 ? 'B' : 'C';
      const S = J.save; S.best = S.best || {}; S.rank = S.rank || {};
      const prev = S.best[L.index] || 0;
      this.newBest = this.total > prev && this.total > 0; S.best[L.index] = Math.max(prev, this.total);
      if (!S.rank[L.index] || 'SABC'.indexOf(this.rank) < 'SABC'.indexOf(S.rank[L.index])) S.rank[L.index] = this.rank;
      J.stageCleared('level', L.index); // marks it cleared, unlocks the next stage, saves
      // timeline
      this.rs = this.rows.map((_, i) => 24 + i * 30);
      this.tStamp = this.rs[this.rows.length - 1] + 46; this.tBest = this.tStamp + 26; this.tReady = this.tBest + (this.newBest ? 20 : 0);
    },
    rowShown(i) { const k = clamp((this.t - this.rs[i] - 6) / 20, 0, 1); return Math.round(this.rows[i].pts * k); },
    update() {
      this.t++;
      const t = this.t, vw = J.view.w;
      this.fx.update(); if (this.shake > 0) this.shake--;
      this.rows.forEach((r, i) => {
        const dt = t - this.rs[i];
        if (dt >= 6 && dt < 26 && r.pts > 0 && dt % 3 === 0) J.audio.play('tick');
        if (dt === 26 && r.pts > 0) J.audio.play('score');
        if (r.gems) r.gems.forEach((g, k) => { if (g && dt === 6 + k * 7) { J.audio.play('gem'); const p = this.gemPos && this.gemPos[k]; if (p) burst(this.fx, p[0], p[1], 8, ['#ffffff', '#8ee0ff', '#ffe27a'], 1.8); } });
      });
      if (t === this.tStamp + 4) this.slam();
      if (this.newBest && t === this.tBest) J.audio.play('oneup');
      if (t > 40 && (J.input.pressed.jump || J.input.pressed.action || J.input.pressed.pause || J.input.consumeTaps().length)) {
        if (t < this.tReady) { this.t = this.tReady; if (t < this.tStamp + 4) this.slam(); return; }
        if (this.leaving) return;
        this.leaving = true;
        J.audio.play('select');
        // after the last level: the ending. After a boss: straight to the map. Otherwise a bonus game for extra lives.
        if (this.L.index === J.FINAL_LEVEL) J.game.go('ending');
        else if (this.L.def.boss || !J.ui.minigame) J.game.go('map');
        else J.game.go('minigame', { next: 'map' });
      }
      void vw;
    },
    slam() {
      J.audio.play('pound'); this.shake = 8;
      const p = this.stampPos; if (!p) return;
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; this.fx.add({ type: 'dust', x: p[0] + Math.cos(a) * 20, y: p[1] + Math.sin(a) * 18, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.0, drag: 0.9, life: 18, r: 3, col: '#fff6e0', col2: '#c8b8d8' }); }
      if (this.rank === 'S') { burst(this.fx, p[0], p[1], 16, ['#ffffff', '#ffe27a', '#ff9ad8', '#8ee0ff'], 3); J.audio.play('secret'); }
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t, L = this.L, d = L.def, big = vh >= 220;
      L.draw(ctx);
      dim(ctx, Math.min(0.75, t / 16));
      const sx = this.shake > 0 && shakeOn() ? (this.shake % 2 ? 1 : -1) : 0;
      ctx.save(); ctx.translate(sx, 0);
      // header
      const ts = big ? 3 : 2, head = d.boss ? 'BOSS DEFEATED!' : 'LEVEL CLEAR!', y0 = big ? 8 : 5;
      bigText(ctx, head, vw / 2, y0, ts, d.boss ? 'ruby' : 'gold', { align: 'center', off: dropIn(t, 0, 2, 40) });
      if (t > 30 && (t - 30) % 220 < 44) shine(ctx, head, vw / 2, y0, ts, Math.round(vw / 2 - ui.bigWidth(head, ts) / 2 - 20 + (((t - 30) % 220) / 44) * (ui.bigWidth(head, ts) + 60) + y0 * 0.5), { align: 'center', off: dropIn(t, 0, 2, 40) });
      const w = ui.worldOf(L.index), sub = F.fit('WORLD ' + w + '-' + (((L.index - 1) % 5) + 1) + '   ' + d.name.toUpperCase(), vw - 16);
      const subY = y0 + ui.bigHeight(ts) + 4;
      if (t > 8) text(ctx, sub, vw / 2, subY, { align: 'center', color: '#c8c0e0' });
      // the tally
      const rh = big ? 16 : 15, pw = Math.min(232, vw - 100), px = Math.round(vw / 2 - pw / 2 - 34), py = subY + 13;
      const ph = this.rows.length * rh + 32, slide = Math.round((1 - J.ease.outBack(clamp((t - 8) / 16, 0, 1))) * -vw * 0.6);
      if (t > 8) {
        bigFrame(ctx, px + slide, py, pw, ph, 'glass');
        this.gemPos = [];
        this.rows.forEach((r, i) => {
          const dt = t - this.rs[i], y = py + 7 + i * rh, rx = px + slide + Math.round((1 - J.ease.outQuad(clamp(dt / 10, 0, 1))) * -30);
          if (dt < 0) return;
          ctx.globalAlpha = step4(dt / 8);
          if (r.icon === 'secret') { ctx.fillStyle = OUT; ctx.fillRect(rx + 6, y - 1, 9, 9); ctx.fillStyle = '#c890ff'; ctx.fillRect(rx + 7, y, 7, 7); text(ctx, '?', rx + 8, y, { color: '#ffffff', outline: null }); }
          else if (r.icon === 'clock') { ctx.fillStyle = OUT; J.pxDisc(ctx, rx + 10, y + 3, 5); ctx.fillStyle = '#fff6d8'; J.pxDisc(ctx, rx + 10, y + 3, 4); ctx.fillStyle = OUT; ctx.fillRect(rx + 10, y, 1, 4); ctx.fillRect(rx + 10, y + 3, 3, 1); }
          else A.draw(ctx, r.icon, rx + 10, y + 7, {});
          text(ctx, r.label, rx + 20, y, { color: '#fff6d8' });
          const vx = px + slide + Math.round(pw * 0.62);
          if (r.gems) {
            for (let k = 0; k < 3; k++) {
              const gx = vx - 46 + k * 16, on = r.gems[k] && dt >= 6 + k * 7;
              ctx.fillStyle = OUT; ctx.fillRect(gx - 7, y - 3, 14, 13); ctx.fillStyle = '#1c1230'; ctx.fillRect(gx - 6, y - 2, 12, 11);
              this.gemPos[k] = [gx, y + 3];
              if (on) A.draw(ctx, 'gem' + [0, 0, 0, 0, 1, 2, 3, 4, 5, 0][Math.floor((t + k * 7) / 5) % 10], gx, y + 10, { scale: 1 });
              else if (r.had[k]) A.draw(ctx, 'gem_s', gx, y + 7, { alpha: 0.35 });
              else A.draw(ctx, 'gem_empty', gx, y + 7, {});
            }
          } else text(ctx, r.show, vx, y, { align: 'right', color: r.label === 'NO DAMAGE' && r.pts === 0 ? '#ff8a7a' : '#8ee0ff' });
          const s = '+' + this.rowShown(i), done = dt >= 26;
          text(ctx, s, px + slide + pw - 9, y - (done && dt < 30 ? 1 : 0), { align: 'right', color: r.pts === 0 ? '#8a7aa8' : done ? '#ffe27a' : '#fff6d8' });
          ctx.globalAlpha = 1;
        });
        // running level score
        const ly = py + 9 + this.rows.length * rh;
        ctx.fillStyle = '#8a7aa8'; ctx.fillRect(px + slide + 6, ly - 4, pw - 12, 1);
        const shown = this.base + this.rows.reduce((a, r, i) => a + this.rowShown(i), 0);
        text(ctx, 'LEVEL SCORE', px + slide + 20, ly + 2, { color: '#ffe27a' });
        text(ctx, String(shown), px + slide + pw - 9, ly + 2, { align: 'right', color: '#ffffff' });
      }
      // rank stamp
      const scx = Math.min(vw - 30, px + pw + 46), scy = py + 30;
      this.stampPos = [scx, scy];
      const st = t - this.tStamp;
      if (st >= 0) {
        const sc = st < 4 ? 8 - st : 4, rc = RANK_COL[this.rank], R = Math.round(sc * 5.5);
        text(ctx, 'RANK', scx, scy - 36, { align: 'center', color: '#c8c0e0' });
        ctx.fillStyle = OUT; J.pxDisc(ctx, scx, scy, R + 2);
        ctx.fillStyle = rc[0]; J.pxDisc(ctx, scx, scy, R + 1);
        ctx.fillStyle = '#2a1a42'; J.pxDisc(ctx, scx, scy, R - 1);
        ctx.fillStyle = rc[0]; J.pxRing(ctx, scx, scy, R - 3);
        if (this.rank === 'S') for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + t * 0.02; if ((t >> 3) % 2 === k % 2) twinkle(ctx, scx + Math.cos(a) * (R + 6), scy + Math.sin(a) * (R + 6), ((t + k * 5) % 20) / 20, '#fff6c8'); }
        bigText(ctx, this.rank, scx - (5 * sc) / 2, scy - (7 * sc) / 2 - 1, sc, rc[1]);
        if (st > 6 && (st - 6) % 160 < 30) shine(ctx, this.rank, scx - (5 * sc) / 2, scy - (7 * sc) / 2 - 1, sc, Math.round(scx - 20 + (((st - 6) % 160) / 30) * 40 + (scy - 14) * 0.5));
      }
      // NEW BEST ribbon
      const bt = t - this.tBest;
      if (this.newBest && bt >= 0) {
        const rw = F.width('NEW BEST!') + 16, rx = Math.round(scx - rw / 2 + (1 - J.ease.outBack(clamp(bt / 12, 0, 1))) * vw * 0.4), ry = scy + 30;
        ctx.fillStyle = OUT; ctx.fillRect(rx - 6, ry - 1, rw + 12, 13);
        ctx.fillStyle = '#a81e3a'; ctx.fillRect(rx - 5, ry + 2, 6, 9); ctx.fillRect(rx + rw - 1, ry + 2, 6, 9);
        ctx.fillStyle = OUT; ctx.fillRect(rx - 5, ry + 5, 2, 3); ctx.fillRect(rx + rw + 3, ry + 5, 2, 3);
        ctx.fillStyle = '#e83a4a'; ctx.fillRect(rx, ry, rw, 11); ctx.fillStyle = '#ff8a8a'; ctx.fillRect(rx, ry, rw, 1); ctx.fillStyle = '#a81e3a'; ctx.fillRect(rx, ry + 10, rw, 1);
        text(ctx, 'NEW BEST!', rx + 8, ry + 2, { color: (t >> 3) % 2 ? '#ffffff' : '#ffe27a' });
      }
      this.fx.draw(ctx);
      ctx.restore();
      // totals + prompt
      if (t >= this.tStamp) text(ctx, 'TOTAL SCORE ' + String(J.session.score).padStart(7, '0'), vw / 2, Math.min(vh - 24, py + ph + 8), { align: 'center', color: '#c8c0e0' });
      if (t >= this.tReady && Math.floor(t / 28) % 2 === 0) text(ctx, ui.prompt('CONTINUE'), vw / 2, vh - 12, { align: 'center', color: '#fff6d8' });
    },
  };

  // ======================= GAME OVER =======================
  // Dramatic but friendly: the letters slam down one by one in a spotlight, Jamie slumps under
  // a rain cloud, then CONTINUE (the level again with 5 lives, score reset) or WORLD MAP.
  const CHEER = ["DON'T GIVE UP, JAMIE!", 'DUST OFF THAT SCARF!', 'ONE MORE TRY?', 'EVERY HERO TRIPS SOMETIMES!', 'DEEP BREATH... AGAIN!'];
  ui.gameover = {
    enter() {
      this.t = 0; this.leaving = 0; this.fx = new Pool(60); this.shake = 0;
      J.audio.playSong('gameover'); J.input.clear();
      this.from = J.game.prevScene === 'shmup' ? 'shmup' : 'play';
      this.line = CHEER[Math.floor(Math.random() * CHEER.length)];
      this.score = J.session.score;
      this.menu = new Menu([{ label: 'CONTINUE', act: () => this.leave('cont') }, { label: 'WORLD MAP', act: () => this.leave('map') }], { minW: 104 });
    },
    leave(k) {
      if (this.leaving) return;
      this.leaving = this.t; this.choice = k;
      if (k === 'cont') { J.audio.play('oneup'); const vw = J.view.w; burst(this.fx, vw / 2, this.jy - 20, 14, ['#ffe27a', '#ffffff', '#ff9ad8', '#8ee0ff'], 2.6); }
    },
    update() {
      this.t++; this.fx.update(); if (this.shake > 0) this.shake--;
      const t = this.t;
      if (t >= 8 && t < 8 + 9 * 5 && (t - 8) % 5 === 0 && 'GAME OVER'[(t - 8) / 5] !== ' ') { J.audio.play('thud'); this.shake = 4; }
      if (this.leaving) {
        if (t - this.leaving === 26) {
          J.session.reset();
          if (this.choice === 'map') J.game.go('map');
          else if (this.from === 'shmup') { const st = J.STAGES[(J.game.lastStage || 1) - 1]; if (st && st.kind === 'shmup') J.game.startStage(st.index); else J.game.go('shmup', { n: J.game.lastShmup || 1 }); }
          else J.game.restartLevel();
        }
        return;
      }
      if (t > 110) { const it = this.menu.update(); if (it) it.act(); }
    },
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t, big = vh >= 220, cont = this.leaving && this.choice === 'cont';
      ctx.fillStyle = '#100a18'; ctx.fillRect(0, 0, vw, vh);
      const sx = this.shake > 0 && shakeOn() ? (this.shake % 2 ? 2 : -2) : 0;
      ctx.save(); ctx.translate(sx, 0);
      const s = big ? 4 : 3, y0 = Math.round(vh * (big ? 0.1 : 0.08));
      const gx = Math.round(vw / 2), gy = Math.round(y0 + ui.bigHeight(s) + (big ? 70 : 52));
      this.jy = gy;
      // spotlight cone and pool
      const on = clamp((t - 20) / 20, 0, 1);
      if (on > 0) {
        const rows = gy + 6;
        for (let y = 0; y < rows; y++) { const hw = Math.round(8 + (y / rows) * 40 * on); ctx.fillStyle = cont ? '#3a2a40' : y % 2 ? '#1c1428' : '#1a1226'; ctx.fillRect(gx - hw, y, hw * 2, 1); }
        ctx.fillStyle = cont ? '#5a4a3a' : '#2a2038'; for (let k = 0; k < 3; k++) { const rw = Math.round((46 - k * 12) * on); ctx.fillRect(gx - rw, gy - 2 + k, rw * 2, 3 - k); }
      }
      // letters
      bigText(ctx, 'GAME OVER', vw / 2, y0, s, 'ruby', { align: 'center', off: dropIn(t, 8, 5, y0 + 50, false) });
      if (t > 60 && (t - 60) % 240 < 40) shine(ctx, 'GAME OVER', vw / 2, y0, s, Math.round(vw / 2 - ui.bigWidth('GAME OVER', s) / 2 - 20 + (((t - 60) % 240) / 40) * (ui.bigWidth('GAME OVER', s) + 60) + y0 * 0.5), { align: 'center' });
      // Jamie: stands dazed, then slumps; on CONTINUE he jumps back up
      const lt = this.leaving ? t - this.leaving : -1;
      let pose = t < 66 ? (t % 40 < 6 ? 'blink' : 'idle') : 'sad', jy = gy;
      if (cont) { pose = lt < 8 ? 'jump' : lt < 22 ? 'win' : 'front'; jy = gy - Math.round(Math.max(0, Math.sin(Math.min(1, lt / 20) * Math.PI)) * 14); }
      else if (this.leaving) pose = 'front';
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(gx - 6, gy - 1, 13, 2);
      J.drawJamie(ctx, pose, gx, jy, { scarf: cont ? 'blow' : 'hang', t });
      if (t >= 66 && t < 100 && !this.leaving) { const k = (t - 66) / 34; ctx.fillStyle = k < 0.5 ? '#c8c0e0' : '#8a7aa8'; J.pxDisc(ctx, gx + 6 + Math.round(k * 6), gy - 34 - Math.round(k * 10), 2 + Math.round(k * 2)); }
      // the rain cloud
      const cy = gy - 46, cin = clamp((t - 80) / 20, 0, 1);
      if (cin > 0 && !cont) {
        const cx = gx + Math.round((1 - J.ease.outQuad(cin)) * vw * 0.5);
        ctx.fillStyle = OUT; ctx.fillRect(cx - 11, cy - 4, 22, 9); ctx.fillRect(cx - 7, cy - 7, 10, 4); ctx.fillRect(cx + 1, cy - 6, 8, 3);
        ctx.fillStyle = '#6a6a8a'; ctx.fillRect(cx - 10, cy - 3, 20, 7); ctx.fillRect(cx - 6, cy - 6, 8, 4); ctx.fillRect(cx + 2, cy - 5, 6, 3);
        ctx.fillStyle = '#8a8aa8'; ctx.fillRect(cx - 9, cy - 3, 8, 2); ctx.fillRect(cx - 5, cy - 5, 5, 2);
        ctx.fillStyle = '#4a4a6a'; ctx.fillRect(cx - 10, cy + 3, 20, 1);
        if (cin >= 1) for (let i = 0; i < 4; i++) { const ry = (t * 1.5 + i * 7) % 30; ctx.fillStyle = '#8ee0ff'; ctx.fillRect(cx - 8 + i * 5, cy + 6 + Math.round(ry), 1, 3); }
      }
      if (cont) { A.drawGlow(ctx, gx, gy - 30, 30, '#ffe27a', step4(1 - lt / 30)); }
      this.fx.draw(ctx);
      ctx.restore();
      if (t > 96) text(ctx, this.line, vw / 2, gy + 8, { align: 'center', color: '#ffb0a0' });
      if (t > 110) {
        this.menu.draw(ctx, vw / 2, gy + 22, t);
        const hint = this.menu.sel === 0 ? (this.from === 'shmup' ? 'FLY THIS STAGE AGAIN WITH 5 LIVES' : 'TRY THIS LEVEL AGAIN WITH 5 LIVES') : 'BACK TO THE MAP WITH 5 LIVES';
        const hy = gy + 22 + this.menu.height() + 2;
        if (hy + 8 < vh - 12) text(ctx, F.fit(hint, vw - 12), vw / 2, hy, { align: 'center', color: '#8a7aa8' });
        text(ctx, 'SCORE ' + String(this.score).padStart(7, '0') + '   (THE SCORE STARTS OVER)', vw / 2, vh - 10, { align: 'center', color: '#5a4a72' });
      }
      if (this.leaving) dim(ctx, (t - this.leaving - 12) / 12, '16,10,24');
    },
  };

  // ======================= ENDING AND CREDITS =======================
  // finale: Velscour's castle crumbles at night, the storm breaks, dawn rises over Jamie's hill.
  // roll: the credits scroll over a vignette of each world with its cast and boss parading by.
  // end: THE END with the save's totals. ui.credits is the roll alone (from the title menu).
  const NIGHT = ['#0a0618', '#140c2c', '#24143e', '#3a1a4a', '#4e1e48'];
  const DAWN = ['#2e4096', '#6a5cb8', '#d47aa8', '#ff9e78', '#ffdc94'];
  let skyBuf = null, skyKey = '';
  const ridge = (x, a, b, c) => Math.sin(x * 0.013 + a) * 14 + Math.sin(x * 0.041 + b) * 6 + Math.sin(x * 0.11 + c) * 2;
  // sky, sun and two mountain ridges for dawn level k (0 night .. 1 day), cached per 1/24 step
  const dawnBackdrop = (k) => {
    const vw = J.view.w, vh = J.view.h, q = Math.round(clamp(k, 0, 1) * 24), key = vw + 'x' + vh + ':' + q;
    if (skyBuf && skyKey === key) return skyBuf;
    if (!skyBuf || skyBuf.width !== vw || skyBuf.height !== vh) skyBuf = J.makeCanvas(vw, vh);
    skyKey = key;
    const kk = q / 24, cols = NIGHT.map((c, i) => rgbOf(J.mixHex(c, DAWN[i], kk)));
    const img = skyBuf.ctx.createImageData(vw, vh), D = img.data, hor = Math.round(vh * 0.64);
    const sunX = Math.round(vw * 0.64), sunY = Math.round(hor + 16 - kk * 52), sunR = 13;
    const far = rgbOf(J.mixHex('#24183a', '#8a6a9a', kk)), farL = rgbOf(J.mixHex('#2e1e46', '#b88aa0', kk));
    const near = rgbOf(J.mixHex('#160e22', '#4a3060', kk)), nearL = rgbOf(J.mixHex('#1e1430', '#6a4a78', kk));
    for (let y = 0; y < vh; y++) {
      const f = clamp(y / hor, 0, 1) * (cols.length - 1), i0 = Math.min(cols.length - 2, f | 0), fr = f - i0;
      for (let x = 0; x < vw; x++) {
        const th = (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        let c = fr > th ? cols[i0 + 1] : cols[i0];
        const ds = Math.hypot(x - sunX, (y - sunY) * 1.05);
        if (kk > 0 && ds < sunR) c = ds < sunR - 3 ? [255, 250, 220] : [255, 224, 150];
        else if (kk > 0 && ds < sunR + 7 && (ds - sunR) / 7 < th * kk) c = [255, 210, 150];
        const fy = hor - 26 + ridge(x, 0, 1, 2), ny = hor - 6 + ridge(x * 1.3, 3, 2, 5) * 0.7;
        if (y >= ny) c = y < ny + 1 ? nearL : near;
        else if (y >= fy) c = y < fy + 2 || (y < fy + 5 && ridge(x, 0, 1, 2) > ridge(x + 2, 0, 1, 2)) ? farL : far;
        const p = (y * vw + x) * 4; D[p] = c[0]; D[p + 1] = c[1]; D[p + 2] = c[2]; D[p + 3] = 255;
      }
    }
    skyBuf.ctx.putImageData(img, 0, 0);
    return skyBuf;
  };
  // Jamie's hill (night and dawn versions), cached per view size
  const hillCache = {};
  const hillY = (x) => { const vw = J.view.w, vh = J.view.h, u = (x - vw * 0.2) / (vw * 0.3); return Math.round(vh * 0.84 - Math.max(0, 1 - u * u) * vh * 0.1); };
  const hill = (dawn) => {
    const vw = J.view.w, vh = J.view.h, key = vw + 'x' + vh + (dawn ? 'd' : 'n');
    if (hillCache[key]) return hillCache[key];
    const c = J.makeCanvas(vw, vh), g = c.ctx;
    const P = dawn ? ['#2a6a3a', '#4aa04a', '#8ed860', '#ffe8a0', '#3a2a2a', '#5a3a2a'] : ['#141a2e', '#1e2a40', '#2e3e58', '#4a5a7a', '#120e1a', '#1a1424'];
    for (let x = 0; x < vw; x++) {
      const top = hillY(x);
      g.fillStyle = OUT; g.fillRect(x, top - 1, 1, 1);
      g.fillStyle = P[2]; g.fillRect(x, top, 1, 2);
      g.fillStyle = P[1]; g.fillRect(x, top + 2, 1, 4);
      g.fillStyle = P[0]; g.fillRect(x, top + 6, 1, vh - top - 6);
      if (x % 3 === 0) { g.fillStyle = P[1]; g.fillRect(x, top + 6 + (x % 5), 1, 2); }
      if (J.hash(x, 1) > 0.86) { g.fillStyle = P[1]; g.fillRect(x, top - 2 - Math.round(J.hash(x, 2) * 2), 1, 2); }
      if (dawn && x > 1 && hillY(x - 1) > top) { g.fillStyle = P[3]; g.fillRect(x, top, 1, 1); }
      if (J.hash(x, 5) > 0.95) { g.fillStyle = dawn ? ['#ff6a8a', '#ffe27a', '#ffffff'][x % 3] : '#5a6a8a'; g.fillRect(x, top + 1, 1, 1); }
    }
    return (hillCache[key] = c);
  };
  const bird = (ctx, x, y, f, col) => {
    x = Math.round(x); y = Math.round(y); ctx.fillStyle = col;
    if (f) { ctx.fillRect(x - 3, y - 2, 1, 1); ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x + 2, y - 1, 1, 1); ctx.fillRect(x + 3, y - 2, 1, 1); }
    else { ctx.fillRect(x - 3, y + 1, 1, 1); ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x + 2, y, 1, 1); ctx.fillRect(x + 3, y + 1, 1, 1); }
  };
  // the credits text
  // the owner's title logo (J.LOGO_ART, src/logo_data.js) heads the credits, at its smallest size
  let rollLogoO;
  const rollLogo = () => {
    if (rollLogoO !== undefined) return rollLogoO;
    const a = (J.LOGO_ART || []).reduce((m, x) => (!m || x.w < m.w ? x : m), null);
    if (!a) return (rollLogoO = null);
    const img = new Image(); img.src = a.src;
    return (rollLogoO = { img, w: a.w, h: a.h });
  };
  const buildRoll = () => {
    const R = [];
    const add = (s, o = {}) => R.push(Object.assign({ s, h: 11 }, o));
    const gap = (h) => R.push({ s: '', h });
    const lg = rollLogo();
    add('JUMP WORLD JAMIE', { big: 2, sty: 'gold', h: lg ? lg.h + 6 : 26, logo: !!lg });
    gap(10);
    add('STARRING', { col: '#c8c0e0' }); add('JAMIE', { big: 2, sty: 'sky', h: 22 });
    gap(40);
    for (let w = 1; w <= 8; w++) {
      const W = WORLD[w - 1];
      add('WORLD ' + w, { col: W.acc, world: w });
      add(worldName(w), { big: 2, sty: W.sty, h: 22 });
      gap(4);
      for (let n = w * 5 - 4; n <= w * 5; n++) {
        add(n + '   ' + ui.levelDef(n).name.toUpperCase(), { col: '#fff6d8', h: 10 });
        const sh = J.SHMUP_AFTER && J.SHMUP_AFTER[n];
        if (sh) add('SHOOTER   ' + (J.SHMUP_NAMES[sh - 1] || '').toUpperCase(), { col: '#8ee0ff', h: 10 });
      }
      gap(8);
      add('BOSS', { col: '#c8c0e0' }); add(W.boss, { col: '#ffb07a' });
      gap(8);
      add('THE CAST', { col: '#c8c0e0' });
      const names = W.cast.map((c) => c[0]);
      for (let i = 0; i < names.length; i += 2) add(names[i] + (names[i + 1] ? '   ' + names[i + 1] : ''), { col: '#fff6d8', h: 10 });
      gap(56);
    }
    add('THANK YOU', { col: '#c8c0e0', world: 9 });
    add('MADE BY', { col: '#c8c0e0' }); add('THE JUMP WORLD JAMIE TEAM', { col: '#ffe27a' });
    gap(14);
    add('40 LEVELS IN 8 WORLDS', { col: '#fff6d8' });
    add('5 SHOOTER STAGES   10 BONUS GAMES', { col: '#fff6d8' });
    add('81 ENEMIES   8 BOSSES   27 ABILITIES', { col: '#fff6d8' });
    gap(14);
    add('EVERY PIXEL AND EVERY NOTE', { col: '#c8f0ff' }); add('WAS MADE IN CODE', { col: '#c8f0ff' });
    gap(14);
    add('SPECIAL THANKS', { col: '#c8c0e0' }); add('EVERYONE WHO NEVER GAVE UP', { col: '#ffe27a' });
    gap(20);
    add('AND YOU!', { big: 3, sty: 'gold', h: 30 });
    let y = 0;
    for (const r of R) { r.y = y; y += r.h; }
    R.total = y;
    return R;
  };
  const totals = () => {
    const S = J.save;
    let gems = 0, sec = 0, secMax = 0, lv = 0, sh = 0, ranks = 0;
    for (let n = 1; n <= 40; n++) { const g = S.gems[n] || [0, 0, 0]; gems += g[0] + g[1] + g[2]; const m = ui.levelDef(n).secrets || 3; secMax += m; sec += Math.min((S.secrets[n] || []).length, m); if ((S.cleared || {})[n]) lv++; if ((S.rank || {})[n] === 'S') ranks++; }
    for (let n = 1; n <= 5; n++) if ((S.cleared || {})['s' + n]) sh++;
    const f = Math.floor((S.playFrames || 0) / 60), hh = Math.floor(f / 3600), mm = Math.floor(f / 60) % 60, ss = f % 60;
    return { gems, sec, secMax, lv, sh, ranks, time: hh + ':' + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'), misses: S.misses || 0 };
  };
  ui.ending = {
    enter(arg) {
      this.creditsOnly = !!(arg && arg.creditsOnly);
      this.t = 0; this.pt = 0; this.phase = this.creditsOnly ? 'roll' : 'finale';
      this.skippable = this.creditsOnly || !!J.save.seenEnding;
      J.audio.playSong(J.audio.SONGS && J.audio.SONGS.ending2 ? 'ending2' : 'ending');
      this.roll = buildRoll(); this.vig = 0; this.vigNext = 0; this.vigT = 0; this.swap = -1; this.parade = [];
      this.fx = new Pool(160); this.birds = [];
      this.warm = ['meadow', 'snow', 'jungle', 'pumpkin', 'gumdrop', 'nebula', 'coral', 'ashen'];
      J.input.clear();
    },
    setPhase(p) { this.phase = p; this.pt = 0; if (p === 'end' && !this.creditsOnly) { J.save.seenEnding = true; J.writeSave(); ui.title.opened = true; } },
    update() {
      this.t++; this.pt++;
      const inp = J.input, press = inp.pressed.jump || inp.pressed.action || inp.pressed.pause || inp.consumeTaps().length;
      this.fx.update();
      // build the vignette backgrounds a little at a time during the finale
      if (this.warm.length && this.t % 40 === 20) { const s = this.warm.shift(); J.bg.get(s); groundStrip(s); }
      if (this.phase === 'finale') {
        this.finaleStep();
        if (this.pt >= 800) this.setPhase('roll');
        if (press && this.skippable) this.setPhase(this.creditsOnly ? 'roll' : 'end');
      } else if (this.phase === 'roll') {
        this.rollStep();
        if (press && this.skippable) { if (this.creditsOnly) J.game.go('title'); else this.setPhase('end'); }
      } else if (this.phase === 'end') {
        if (this.pt > 90 && press) { J.audio.play('select'); J.game.go('title'); }
      }
    },
    // ---------- finale ----------
    // the citadel falls tower by tower, outside in; the keep goes last and slowest
    sinkAt(i) {
      const start = [150, 210, 290, 240, 170][i], dur = i === 2 ? 130 : 70;
      const k = clamp((this.pt - start) / dur, 0, 1);
      return k * k * (CH - RUBBLE[i]);
    },
    finaleStep() {
      const pt = this.pt, vw = J.view.w, vh = J.view.h, cx = Math.round(vw * 0.64), py = Math.round(vh * 0.64) - 2;
      // dust and debris while the towers sink
      if (pt > 150 && pt < 440 && pt % 3 === 0) {
        const X = cx - CW / 2 + Math.random() * CW;
        this.fx.add({ type: 'dust', x: X, y: py - 2, vx: (Math.random() - 0.5) * 0.8, vy: -0.25 - Math.random() * 0.4, life: 40 + Math.random() * 20, r: 3 + Math.random() * 3, col: '#5a4868', col2: '#3a2c48' });
        if (pt % 6 === 0) this.fx.add({ x: X, y: py - 20 - Math.random() * 30, vx: (Math.random() - 0.5) * 2, vy: -1.5 - Math.random(), g: 0.12, life: 50, s: 2 + (Math.random() * 2 | 0), col: '#2e1a3c', col2: '#12081a' });
      }
      if (pt === 150 || pt === 170 || pt === 210 || pt === 240 || pt === 290) J.audio.play('crumble');
      if (pt === 330) J.audio.play('roar2');
      if (pt === 430) J.audio.play('boom');
      if (pt === 520) for (let i = 0; i < 5; i++) this.birds.push({ x: -10 - i * 12, y: vh * 0.3 + (i % 2) * 6 + i * 3, v: 0.7 + i * 0.03, ph: i });
      for (const b of this.birds) b.x += b.v;
    },
    drawFinale(ctx, pt, opts = {}) {
      const vw = J.view.w, vh = J.view.h, t = this.t;
      const k = opts.day ? 1 : clamp((pt - 430) / 260, 0, 1);
      ctx.drawImage(dawnBackdrop(k), 0, 0);
      // stars fade with the night
      if (k < 1) for (let i = 0; i < 40; i++) {
        const x = Math.round(J.hash(i, 11) * vw), y = Math.round(J.hash(i, 12) * vh * 0.5);
        if ((J.hash(i, Math.floor((t + i * 7) / 20)) > 0.3) && J.hash(i, 13) > k) { ctx.fillStyle = i % 5 ? '#c8c0e0' : '#ffffff'; ctx.fillRect(x, y, 1, 1); }
      }
      const cx = Math.round(vw * 0.64), py = Math.round(vh * 0.64) - 2;
      if (k > 0) A.drawGlow(ctx, cx, Math.round(vh * 0.64 + 16 - k * 52), 46, '#ffc878', 0.6 * k);
      if (!opts.day) {
        castle.draw(ctx, cx, py, t, { sink: (i) => this.sinkAt(i), flashWin: pt > 110 && pt < 160, lit: pt < 420 });
        // the storm clears: the cloud bank splits and drifts away
        const ca = pt < 430 ? 1 : 1 - (pt - 430) / 90;
        if (ca > 0) {
          const sp = pt < 430 ? 0 : (pt - 430) * 0.8, cl = stormCloud(pt % 97 < 4 && pt < 400), cy = Math.max(py - 116, 20);
          ctx.globalAlpha = step4(ca);
          ctx.drawImage(cl, 0, 0, 75, 40, Math.round(cx - 75 - sp), cy, 75, 40);
          ctx.drawImage(cl, 75, 0, 75, 40, Math.round(cx - sp * -1), cy, 75, 40);
          ctx.globalAlpha = 1;
          if (pt % 97 < 3 && pt < 400) bolt(ctx, cx + 14, cy + 30, py - 40, pt);
        }
        // dawn's rays when the citadel falls
        if (pt > 420 && pt < 640) {
          const a = step4(Math.min(1, (pt - 420) / 30, (640 - pt) / 60)) * 0.35;
          ctx.fillStyle = 'rgba(255,240,200,' + a + ')';
          for (let r = 0; r < 7; r++) { const ang = -Math.PI * (0.12 + r * 0.13); for (let d = 18; d < 160; d += 2) { const x = Math.round(cx + Math.cos(ang) * d), y = Math.round(py - 10 + Math.sin(ang) * d); ctx.fillRect(x, y, 2 + (d >> 5), 2); } }
        }
      } else castle.draw(ctx, cx, py, t, { sink: (i) => CH - RUBBLE[i], lit: false, still: true }); // only rubble is left
      this.fx.draw(ctx);
      for (const b of this.birds) bird(ctx, b.x, b.y + Math.sin(t * 0.05 + b.ph) * 2, Math.floor((t + b.ph * 5) / 8) % 2, '#3a2a4a');
      // hill and Jamie
      const hq = step4(k);
      ctx.drawImage(hill(false), 0, 0);
      if (hq > 0) { ctx.globalAlpha = hq; ctx.drawImage(hill(true), 0, 0); ctx.globalAlpha = 1; }
      const jx = Math.round(vw * 0.2), jy = hillY(jx);
      let pose = Math.floor(t / 80) % 6 === 5 ? 'blink' : 'idle';
      if (opts.day) pose = Math.floor(t / 90) % 5 === 4 ? 'front' : Math.floor(t / 40) % 2 ? 'idle2' : 'idle';
      else if (pt > 470 && pt < 520) pose = 'front';
      else if (pt >= 520 && pt < 610) pose = 'thumbsup';
      else if (pt >= 610) pose = (pt - 610) % 50 < 18 ? 'win' : 'front';
      const hop = !opts.day && pt >= 610 && (pt - 610) % 50 < 18 ? Math.round(Math.sin(((pt - 610) % 50) / 18 * Math.PI) * 8) : 0;
      J.drawJamie(ctx, pose, jx, jy - hop, { scarf: 'blow', t });
      // white-out as the citadel falls
      if (!opts.day && pt >= 428 && pt < 446) dim(ctx, (1 - (pt - 428) / 18) * 0.85 * flashK(), '255,250,235');
    },
    // ---------- roll ----------
    // Each world's part of the roll scrolls over a dark sky while that world's scenery fills a band
    // along the bottom with its cast (and then its boss) parading through. The opening and closing
    // lines roll over the dawn scene instead.
    rollSpeed() { return J.view.h >= 220 ? 0.42 : 0.36; },
    bandTop() { const vh = J.view.h; return vh - Math.max(84, Math.round(vh * 0.42)); },
    rollStep() {
      const y0 = J.view.h + 4 - this.pt * this.rollSpeed(), bt = this.bandTop();
      // a world's scenery comes in as its header clears the band
      let v = 0;
      for (const r of this.roll) if (r.world && y0 + r.y < bt - 12) v = r.world;
      if (v !== this.vigNext) { this.vigNext = v; this.swap = 0; }
      if (this.swap >= 0) { this.swap++; if (this.swap === 14) { this.vig = this.vigNext; this.vigT = 0; this.startParade(); } if (this.swap >= 28) this.swap = -1; }
      this.vigT++;
      if (y0 + this.roll.total < -20) { if (this.creditsOnly) J.game.go('title'); else this.setPhase('end'); }
    },
    startParade() {
      this.parade = [];
      const W = WORLD[this.vig - 1]; if (!W) return;
      let i = 0;
      for (const c of W.cast) { const fr = framesOf(c[1]); if (!fr.length) continue; this.parade.push({ name: c[0], fr, fly: !!c[2], at: 10 + i * 72, v: 1.1 }); if (++i >= 5) break; }
      this.parade.push({ name: W.boss, boss: this.vig, at: 10 + (i - 1) * 72 + 90, v: 1 }); // the boss closes the parade as the next world comes in
    },
    drawVignette(ctx, v, vt, bt) {
      const vw = J.view.w, vh = J.view.h, W = WORLD[v - 1], gy = vh - 16;
      clipped(ctx, 0, bt, vw, vh - bt, () => {
        drawBg(ctx, W.bg, vt * 0.35, vt / 60);
        drawGround(ctx, W.bg, gy, vt * 0.35);
        this.parade.forEach((p, i) => {
          const x = Math.round(-40 + (vt - p.at) * p.v), lt = vt - p.at;
          if (x < -90 || x > vw + 90) return;
          if (p.boss) drawBossFull(ctx, p.boss, x, gy, lt);
          else {
            const n = p.fr[Math.floor(lt / (p.fly ? 6 : 9)) % p.fr.length];
            if (p.fly) A.draw(ctx, n, x, Math.round(gy - 30 + Math.sin(lt * 0.08 + i) * 4), {}); else A.draw(ctx, n, x, footY(n, gy), {});
          }
          text(ctx, p.name, x, gy + 5, { align: 'center', color: p.boss ? '#ffe27a' : '#fff6d8' });
        });
      });
      // the band's lit top edge in the world's colour
      ctx.fillStyle = OUT; ctx.fillRect(0, bt - 1, vw, 2);
      ctx.fillStyle = W.acc; ctx.fillRect(0, bt + 1, vw, 1);
    },
    drawRoll(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t, y0 = Math.round(vh + 4 - this.pt * this.rollSpeed());
      const band = this.vig >= 1 && this.vig <= 8, bt = band ? this.bandTop() : vh;
      if (band) {
        ctx.fillStyle = '#120a1c'; ctx.fillRect(0, 0, vw, bt);
        const acc = WORLD[this.vig - 1].acc;
        for (let i = 0; i < 28; i++) if ((Math.floor(t / 9) + i) % 7) { ctx.fillStyle = i % 4 ? '#3a2a52' : acc; ctx.fillRect(Math.round(J.hash(i, 21) * vw), Math.round(J.hash(i, 22) * (bt - 6)), 1, 1); }
        this.drawVignette(ctx, this.vig, this.vigT, bt);
      } else {
        this.drawFinale(ctx, 999, { day: true });
        dim(ctx, 0.25, '14,8,24');
      }
      clipped(ctx, 0, 0, vw, bt - 2, () => {
        for (const r of this.roll) {
          const y = y0 + r.y;
          if (y < -r.h - 10 || y > bt || !r.s) continue;
          const lg = r.logo && rollLogo();
          if (lg && lg.img.complete && lg.img.naturalWidth) ctx.drawImage(lg.img, Math.round(vw / 2 - lg.w / 2), y);
          else if (r.big) bigText(ctx, r.s, vw / 2, y, ui.bigWidth(r.s, r.big) > vw - 16 ? 1 : r.big, r.sty, { align: 'center' });
          else text(ctx, r.s, vw / 2, y, { align: 'center', color: r.col || '#fff6d8' });
        }
      });
      if (this.swap >= 0) dim(ctx, 1 - Math.abs(this.swap - 14) / 14, '10,6,18');
    },
    // ---------- the end ----------
    drawEnd(ctx) {
      const vw = J.view.w, vh = J.view.h, pt = this.pt, t = this.t, big = vh >= 220;
      this.drawFinale(ctx, 999, { day: true });
      dim(ctx, 0.25, '20,10,40');
      const s = big ? 4 : 3, y0 = big ? 12 : 8;
      bigText(ctx, 'THE END', vw / 2, y0, s, 'gold', { align: 'center', off: dropIn(pt, 6, 5, y0 + 50) });
      if (pt > 70 && (pt - 70) % 240 < 44) shine(ctx, 'THE END', vw / 2, y0, s, Math.round(vw / 2 - ui.bigWidth('THE END', s) / 2 - 20 + (((pt - 70) % 240) / 44) * (ui.bigWidth('THE END', s) + 60) + y0 * 0.5), { align: 'center', off: dropIn(pt, 6, 5, y0 + 50) });
      if (pt > 40) {
        const T = totals(), rows = [
          ['STAR GEMS', T.gems + '/120'], ['SECRETS', T.sec + '/' + T.secMax], ['LEVELS CLEARED', T.lv + '/40'],
          ['SHOOTER STAGES', T.sh + '/5'], ['S RANKS', String(T.ranks)], ['TIME PLAYED', T.time], ['FINAL SCORE', String(J.session.score)],
        ];
        const lh = big ? 11 : 10, pw = 196, ph = rows.length * lh + 12, px = Math.round(Math.max(vw * 0.2 + 26, vw / 2 - pw / 2)), py = y0 + ui.bigHeight(s) + (big ? 12 : 8);
        bigFrame(ctx, Math.min(px, vw - pw - 6), py, pw, ph, 'glass');
        const X = Math.min(px, vw - pw - 6);
        rows.forEach((r, i) => {
          if (pt < 46 + i * 8) return;
          text(ctx, r[0], X + 10, py + 7 + i * lh, { color: '#c8c0e0' });
          text(ctx, r[1], X + pw - 10, py + 7 + i * lh, { align: 'right', color: i === rows.length - 1 ? '#ffe27a' : '#fff6d8' });
        });
      }
      if (pt % 37 === 0) this.fx.add({ type: 'star', x: Math.random() * vw, y: Math.random() * vh * 0.5, life: 26, col: '#fff6c8' });
      this.fx.draw(ctx);
      if (pt > 90 && Math.floor(t / 28) % 2 === 0) text(ctx, ui.prompt('RETURN TO THE TITLE'), vw / 2, vh - 11, { align: 'center', color: '#fff6d8' });
    },
    draw(ctx) {
      const vh = J.view.h, vw = J.view.w;
      if (this.phase === 'finale') {
        this.drawFinale(ctx, this.pt);
        const caps = [[50, 200, 'THE DEMON LORD VELSCOUR IS DEFEATED!'], [250, 420, 'HIS DOMINION CRUMBLES INTO DUST...'], [470, 680, 'AND A NEW DAWN BREAKS OVER ALL EIGHT WORLDS!']];
        for (const [a, b, s] of caps) {
          if (this.pt < a || this.pt > b) continue;
          const al = step4(Math.min(1, (this.pt - a) / 20, (b - this.pt) / 20));
          ctx.globalAlpha = al; text(ctx, F.fit(s, vw - 8), vw / 2, vh >= 220 ? 14 : 8, { align: 'center', color: '#fff6d8' }); ctx.globalAlpha = 1;
        }
        if (this.pt < 30) dim(ctx, 1 - this.pt / 30, '0,0,0');
        if (this.pt > 770) dim(ctx, (this.pt - 770) / 30, '10,6,18');
      } else if (this.phase === 'roll') {
        this.drawRoll(ctx);
        if (this.pt < 20) dim(ctx, 1 - this.pt / 20, '10,6,18');
      } else this.drawEnd(ctx);
      if (this.skippable && this.phase !== 'end' && this.t > 60) text(ctx, this.creditsOnly ? ui.prompt('EXIT') : ui.prompt('SKIP'), vw - 6, this.phase === 'roll' ? 4 : vh - 10, { align: 'right', color: '#8a7aa8' });
    },
  };
  ui.credits = Object.assign(Object.create(ui.ending), { enter() { ui.ending.enter.call(this, { creditsOnly: true }); } });
})();
