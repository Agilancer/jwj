'use strict';
/* Enemy art set E (Abyssal Coast + Velscour's Dominion).
   Sprites are authored WITHOUT outlines as small parts, composed per frame (so a body can bob
   while its legs / tail / cloth move), then outlined automatically. Everything faces RIGHT. */
(() => {
  const A = J.art;
  const rowsOf = (g) => (Array.isArray(g) ? g : g.split('\n').map((r) => r.trim()).filter((r) => r.length));

  // S(name, pal, w, h, parts, opts): parts = [[grid, dx, dy], ...] drawn in order on a w x h
  // field ('_' erases); a 1 px outline ('o') is then grown around everything except the
  // "soft" glow characters. Anchor = bottom centre.
  function S(name, pal, w, h, parts, o = {}) {
    const W = w + 2, H = h + 2;
    const g = Array.from({ length: H }, () => Array(W).fill('.'));
    for (const [src, dx = 0, dy = 0] of parts) {
      rowsOf(src).forEach((r, y) => {
        for (let x = 0; x < r.length; x++) {
          const ch = r[x];
          if (ch === '.' || ch === ' ') continue;
          const gx = x + dx + 1, gy = y + dy + 1;
          if (gx < 0 || gy < 0 || gx >= W || gy >= H) continue;
          g[gy][gx] = ch === '_' ? '.' : ch;
        }
      });
    }
    const soft = o.soft || '';
    const hard = (x, y) => { const c = g[y] && g[y][x]; return c && c !== '.' && !soft.includes(c); };
    const out = g.map((r) => r.slice());
    if (!o.bare) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (g[y][x] !== '.') continue;
      if (hard(x - 1, y) || hard(x + 1, y) || hard(x, y - 1) || hard(x, y + 1)) out[y][x] = 'o';
    }
    A.def(name, pal, out.map((r) => r.join('')), { ax: o.ax ?? Math.floor(W / 2), ay: o.ay ?? H });
  }
  // squashed "flat" frame: keep the listed rows of a finished sprite, widen a little
  function flat(name, src, keep, grow = 2) {
    const d = A.defs[src];
    const rows = keep.map((y) => { const r = d.rows[y]; const mid = Math.floor(r.length / 2); return r.slice(0, mid) + r[mid].repeat(grow) + r.slice(mid); });
    const w = rows[0].length;
    const top = rows[0].replace(/[^.]/g, 'o'), bot = rows[rows.length - 1].replace(/[^.]/g, 'o');
    A.def(name, d.pal, [top, ...rows, bot].map((r) => r.padEnd(w, '.')), { ax: Math.floor(w / 2), ay: rows.length + 2 });
  }
  const OL = '#2a1631';

  // =====================================================================================
  // WORLD 7  ·  ABYSSAL COAST
  // =====================================================================================

  // ---------- Gloomgill (angler): grumpy deep-sea lantern fish ----------
  {
    const P = { o: '#1c1638', a: '#8fe3d6', b: '#4aa6b8', c: '#2f6c9a', d: '#27407a', e: '#7fc0c8', f: '#ff8fb0', F: '#c8487e', m: '#4a0f30', M: '#a02a58', W: '#ffffff', K: '#1c1028', y: '#fff6a0', Y: '#ffc93a', g: '#ffe27a', G: '#fff6c8' };
    const closed = `
      ........................
      ........................
      ........................
      .........aaaa...........
      .......aabbbbbb.........
      ......abbbbddbbbb.......
      .....abbbbbbWWddbc......
      ...ccbbbbbbWWKKWbcc.....
      ...ccbbbbbbWWKKWbbcc....
      ...ccbbcbbbbWWWbbbccc...
      ...ccbcccbbbbbbbcWmWmWd.
      .....cbcccfFcccdWmWmWdd.
      .....ccccffFcdddddddddd.
      ......cccdFFdddeeeeedd..
      .......dddddddeeeeed....
      .........dddddddddd.....`;
    const open = `
      ........................
      ........................
      .........aaaa...........
      .......aabbbbbb.........
      ......abbbbddbbbb.......
      .....abbbbbbWWddbc......
      .....bbbbbbWWKKWbcc.....
      ...ccbbbbbbWWKKWbbcc....
      ...ccbbcbbbbWWWbbccc....
      ...ccbcccbbbbbbcWcWcW...
      ...cccbcccfFccmmWmWmWm..
      .....ccccffFcmMMMMMmmm..
      .....ccccdFFcmMMMMmWmW..
      ......cccdddddmWmWmWdd..
      .......ddddeeedddddddd..
      .........ddddeeeeedd....`;
    const fin = `
      f..
      ff.
      fff
      fFf
      fFf
      FFf
      Ff.
      F..`;
    const finS = `
      .f.
      .ff
      fFf
      fFf
      FFf
      .Ff
      .F.`;
    const lure = `
      ...cccc....
      ..c....c...
      .c.....Wyy.
      c......yyY.
      .......yYY.`;
    const lure2 = `
      ...........
      ...ccccc...
      .cc.....Wyy
      c.......yyY
      ........yYY`;
    const lureLit = `
      ...cccc.ggg.
      ..c....gGGGg
      .c.....gGWGg
      c......gGGGg
      ........ggg.`;
    const fr = (n, body, tail, tdy, lu, ldy = 0) => S(n, P, 24, 16, [[tail, 0, tdy], [body, 0, 0], [lu, 11, ldy]], { soft: 'g' });
    fr('e_angler1', closed, fin, 5, lure);
    fr('e_angler2', closed, finS, 6, lure2);
    fr('e_angler3', closed, fin, 6, lure2);
    fr('e_angler4', closed, finS, 5, lure);
    fr('e_angler_tele', open, fin, 5, lureLit, -1);
    fr('e_angler_tele2', open, finS, 6, lure, -1);
    fr('e_angler_bite', open, finS, 6, lure2, -1);
    S('e_angler_hurt', P, 24, 16, [[fin, 0, 6], [open, 0, 0], [lure2, 11, -1], [['K.K', '.K.', 'K.K'], 12, 6]], { soft: 'g' });
  }

  // ---------- Inkling (squid): jet-pulsing squid that leaves ink behind ----------
  {
    const P = { o: '#2a1650', a: '#f0d8ff', b: '#c49af4', c: '#9263d8', d: '#5f3fa6', p: '#ffd0f0', W: '#ffffff', K: '#1c1028', k: '#2a1a4a', r: '#ff8fb0' };
    const mantle = `
      ......aa......
      .....abbb.....
      ....abbbbc....
      ...aabbbbbc...
      ..dabpbbbbcd..
      .ddabbbbbbccd.
      .d.abbbbpbc.d.
      ..abbbbbbbbc..
      ..abbbbbbbbc..
      ..bWWWbbWWWc..
      ..bWKKbbWKKc..
      ..bWKKbbWKKc..
      ..crbbbbbbrc..
      ...cccccccc...`;
    const mantleSq = `
      ..............
      ..............
      .....aaaa.....
      ...aabbbbbc...
      .ddabpbbbbcdd.
      dd.abbbbbbc.dd
      ..abbbbbbpbc..
      .abbbbbbbbbbc.
      .abbbbbbbbbbc.
      .bbWWWbbWWWbc.
      .bbWKKbbWKKbc.
      .bbWKKbbWKKbc.
      .ccrbbbbbbrcc.
      ..cccccccccc..`;
    const t1 = `
      ..b.c.bc.c.c..
      .b..c.bc.c..c.
      .b.c..b.c...c.
      b..c..b.c...d.
      ...d..d..d....`;
    const t2 = `
      ...bcbccbcc...
      ...bcbccbcc...
      ....bcbcbc....
      ....dcbcbd....
      .....d.d......`;
    const t3 = `
      ...b.cbc.c....
      ...b.cbc.c....
      ...b.cbc.c....
      ...b.cb.cc....
      ....bc.b.c....
      ....d..b.d....
      .......d......`;
    const t4 = `
      ..b.c.bc.c.c..
      ..b.c.bc.c.c..
      ..b..cb.c..c..
      ...b.c.b.c.d..
      ...d...d......`;
    S('e_inkling1', P, 14, 21, [[t1, 0, 16], [mantle, 0, 2]]);
    S('e_inkling2', P, 14, 21, [[t2, 0, 16], [mantleSq, 0, 2]]);
    S('e_inkling3', P, 14, 21, [[t3, 0, 14], [mantle, 0, 0]]);
    S('e_inkling4', P, 14, 21, [[t4, 0, 15], [mantle, 0, 1]]);
    S('e_inkling_tele', P, 14, 21, [[t2, 0, 16], [mantleSq, 0, 2], [['WWWW..WWWW', 'WKKW..WKKW', 'WKKW..WKKW', 'WWWW..WWWW'], 2, 10], [['kk'], 6, 15]]);
    S('e_inkling_hurt', P, 14, 21, [[t1, 0, 16], [mantle, 0, 2], [['K.K..K.K', '.K....K.', 'K.K..K.K'], 3, 11]]);
    const PI = { o: '#120a26', k: '#2a1a4a', K: '#1c1034', l: '#4a3478' };
    S('e_ink1', PI, 8, 8, [[['..kkkk..', '.klkkkk.', 'klkkkkkk', 'kkkkkkKk', 'kkkkkkKk', 'kkkkkKKk', '.kkKKKk.', '..kkkk..'], 0, 0]]);
    S('e_ink2', PI, 6, 6, [[['.kkkk.', 'klkkkk', 'kkkkKk', 'kkkkKk', 'kkKKKk', '.kkkk.'], 0, 0]]);
    S('e_ink3', PI, 4, 4, [[['.kk.', 'klkk', 'kkKk', '.kk.'], 0, 0]]);
  }

  // ---------- Zapeel: a long eel that swims in waves and charges itself up ----------
  {
    const P = { o: '#14324a', a: '#e0f59a', b: '#96d552', c: '#45a04e', d: '#1f6e58', e: '#fff3b0', E: '#e8d07a', f: '#ff9a5a', F: '#d8582a', m: '#4a0f30', W: '#ffffff', K: '#1c1028' };
    const head = `
      ....fff......
      ..aaafFaa....
      .abbbbbbbba..
      abbbbbWWbbbb.
      bbbbbbWKbbbbb
      bbbcbbbbbbbbe
      ccccbbbmmmmmm
      .cccceeeeeee.
      ..ddeeeeEEE..
      ....dddd.....`;
    const headOpen = `
      ....fff......
      ..aaafFaa....
      .abbbbbbbba..
      abbbbbWWbbbbb
      bbbbbbWKbbbWb
      bbbcbbbbmmmmW
      ccccbbbmmmmm.
      .cccceemmWmWe
      ..ddeeeeeeee.
      ....ddddEE...`;
    const seg = `
      ..fFFf..
      .abbbba.
      abbbbbbb
      bbbbbbbb
      bcbbbcbb
      cceeeecc
      .dEEEEd.
      ..dddd..`;
    const tail = `
      ........
      f....ab.
      ff..abbb
      fFfabbbb
      fFFbbbbb
      fFfcceeb
      ff..dEE.
      f....d..`;
    S('e_eel_head1', P, 13, 10, [[head, 0, 0]]);
    S('e_eel_head2', P, 13, 10, [[headOpen, 0, 0]]);
    S('e_eel_hurt', P, 13, 10, [[headOpen, 0, 0], [['K.K', '.K.', 'K.K'], 5, 2]]);
    S('e_eel_seg', P, 8, 8, [[seg, 0, 0]]);
    S('e_eel_tail', P, 8, 8, [[tail, 0, 0]]);
    A.variant('eel_zap', { a: '#ffffff', b: '#fff6a0', c: '#ffd23a', d: '#e89a1e', e: '#ffffff', E: '#fff6a0', f: '#8ee0ff', F: '#3a8ee8', o: '#7a4a0a' });
    A.variant('eel_warn', { a: '#ffffff', b: '#e0f59a', c: '#96d552', d: '#45a04e' });
  }

  // ---------- Ferryback (turtle): a friendly sea turtle you can ride across open water ----------
  {
    const P = { o: OL, a: '#d6f59a', b: '#7fcf6a', c: '#3f9f6c', d: '#226a5a', r: '#ffe9a0', R: '#e8a83a', s: '#ffe0aa', S: '#f0b070', t: '#b8704c', W: '#ffffff', K: '#1c1028', p: '#ff9ab0', B: '#8ee0ff' };
    const shell = `
      .......aaaaaaaaaaa.....
      .....aabbbbbbbbbbbbb...
      ....abbbbcbbbbcbbbbbc..
      ...abbbbcbbbbbbcbbbbcc.
      ..abbbbbcbbbbbbcbbbbbcc
      ..bbccccdccccccdccccbcc
      .rrrrrrrrrrrrrrrrrrrrrr
      .RRRRRRRRRRRRRRRRRRRRRR
      ..tSSSSSSSSSSSSSSSSSSt.`;
    const headA = `
      ..sss..
      .sssss.
      ssWKsss
      ssKKsss
      Sssspss
      .SSsss.`;
    const headWorry = `
      ..sss..
      .sssss.
      sWWWKss
      sWWKKss
      Ssspmss
      .SSsss.`;
    const headDip = `
      .......
      ..sss..
      .sssss.
      sKKsKKs
      Ssspsss
      .SSsss.`;
    const tailP = ['ss.', '.SS'];
    // flippers: front (4 poses) and back (same poses, shifted)
    const f1 = ['sss...', 'Ssss..', '.SSss.', '..SSS.'];          // reaching forward-down
    const f2 = ['.ss...', '.sss..', '.Sss..', '.SSs..', '..SS..']; // straight down
    const f3 = ['..sss.', '.sss..', 'sSs...', 'SS....'];          // swept back
    const f4 = ['.ssss.', 'sSSSSs'];                              // tucked, gliding
    const fr = (n, hd, hdy, ff, fb, dy = 0) => S(n, P, 32, 15, [[tailP, 0, 7 + dy], [ff, 18, 9 + dy], [fb, 4, 9 + dy], [shell, 1, dy], [hd, 24, 3 + hdy + dy]]);
    fr('e_turtle1', headA, 0, f1, f3);
    fr('e_turtle2', headA, 0, f2, f4, 1);
    fr('e_turtle3', headA, 1, f3, f1);
    fr('e_turtle4', headA, 0, f4, f2, 1);
    fr('e_turtle_tele', headWorry, -1, f2, f2);
    fr('e_turtle_tele2', headWorry, -1, f4, f4, 1);
    fr('e_turtle_dip', headDip, 1, f2, f2, 1);
  }

  // ---------- Polly Roger (parrot): pirate parrot that carries lit bombs overhead ----------
  {
    const P = { o: OL, a: '#ffb09a', b: '#f0484a', c: '#b82444', d: '#7a1640', y: '#fff0a0', Y: '#ffc93a', G: '#d88a18', n: '#8ee0ff', N: '#3a8ee8', M: '#24479c', k: '#2e2e52', j: '#4a4a7a', W: '#ffffff', K: '#1c1028', g: '#e8a83a', m: '#4a0f30', L: '#b8f06a' };
    const body = `
      .........jjjjj......
      ........jkkWkkk.....
      .......jkkkkkkkk....
      ....kkjabbbbbbbb....
      ...k.k.abWWWbbbyy...
      .......bbWKKbbyyyY..
      .......bbWKKbbyyYY..
      ......abbbbbbbbYYG..
      .....abbbbbbbbc.YG..
      ....abbbbbbbbcc..G..
      ...abbbbbbbbbcc.....
      ..Lbbbbbbbbbccd.....
      .LNcbbbbbbcccd......
      LNNdcccccccdd.......
      NNM..ddddd..........
      NM..................
      M...................`;
    const squawk = [[['yyyy.', 'yyyYY', 'mmmm.', 'YYYY.', '.YYG.'], 14, 4]];
    const feet = ['g..g.', 'gg.gg'];
    const feetGrip = ['g.g', 'g.g', '.g.'];
    const wUp = `
      ..nn....
      .nnNn...
      nnNNNn..
      nNNNNNn.
      .NNMNNN.
      ..MMNNN.
      ...MMNN.`;
    const wMid = `
      nnnnnn..
      nNNNNNn.
      .NNMNNNn
      ..MMMNN.`;
    const wDown = `
      .NNNNN..
      nNNMNNN.
      nNNMMNN.
      nnNNMM..
      .nnNM...
      ..nn....`;
    const fr = (n, dy, wing, wx, wy, extra = [], ft = feet) => S(n, P, 20, 22, [[ft, 6, 18 + dy], [body, 0, 3 + dy], ...extra.map(([g, x, y]) => [g, x, y + 3 + dy]), [wing, wx, wy + dy]]);
    fr('e_parrot1', 1, wUp, 2, 3);
    fr('e_parrot2', 0, wMid, 3, 11);
    fr('e_parrot3', -1, wDown, 4, 12);
    fr('e_parrot4', 0, wMid, 3, 11);
    fr('e_parrot_tele', 0, wUp, 2, 2, squawk);
    fr('e_parrot_tele2', -1, wDown, 4, 12, squawk);
    fr('e_parrot_hurt', 0, wUp, 2, 2, [...squawk, [['K.K', '.K.', 'K.K'], 9, 3]]);
    void feetGrip;
    const PB = { o: OL, k: '#2e2e52', j: '#5c5c8a', K: '#1a1630', W: '#ffffff', t: '#c8955a', y: '#fff0a0', Y: '#ff9a3c', r: '#e8343c', s: '#eef0ff' };
    const bomb = `
      ..jjjj..
      .jWjkkk.
      jWjkkkkk
      jjkkkkkK
      jkkkkkkK
      jkkkkkKK
      .kkkkKK.
      ..kKKK..`;
    S('e_bomb1', PB, 10, 12, [[bomb, 1, 4], [['.t', 't.', 't.'], 4, 1], [['y.y', '.W.', 'y.y'], 4, 0]], { soft: 'y' });
    S('e_bomb2', PB, 10, 12, [[bomb, 1, 4], [['.t', 't.', 't.'], 4, 1], [['.Y.', 'YWY', '.Y.'], 4, 0]], { soft: 'Y' });
    A.variant('bomb_hot', { k: '#e8343c', j: '#ff8a6a', K: '#8e1230' });
  }

  // ---------- Gusty: a puff-cheeked wind spirit that blows Jamie around ----------
  {
    const P = { o: '#27407a', a: '#ffffff', b: '#d6f4ff', c: '#9fd8f0', d: '#5aa8d8', e: '#3a78b8', p: '#ff9ab0', K: '#1c1028', m: '#3a4a8a', W: '#ffffff' };
    const body = `
      ......ccc.....
      .....c...c....
      .....c.aa.....
      ...aaaaabbb...
      ..aaaabbbbbb..
      .aaabbbbbbbbc.
      .aabbbbKbbKbc.
      abbbbbbKbbKbcc
      abbbppbbbbbppc
      bbbbppbbmmbppc
      .bbbbbbbbbbcc.
      .cbbbbbbbbccd.
      ..ccbbbbcccd..
      ...cccccddd...`;
    const inhale = `
      ......ccc.....
      .....c...c....
      .....c.aa.....
      ...aaaaabbb...
      ..aaaabbbbbb..
      .aaabbbKbbKbc.
      .aabbbKbbbbKc.
      abbbbbbbbbbbcc
      abbbbbbbmmmbbc
      bbbbbbbmmmmmbc
      .bbbbbbmmmmmc.
      .cbbbbbbmmmcd.
      ..ccbbbbcccd..
      ...cccccddd...`;
    const blow = `
      ......ccc.....
      .....c...c....
      .....c.aa.....
      ...aaaaabbb...
      ..aaaabbbbbb..
      .aaabbbbbbbbc.
      .aabbbKKbKKbc.
      abbbbbbbbbbbbc
      abbbpppbbbppmm
      bbbbpppbbbppmm
      .bbbbbbbbbbbc.
      .cbbbbbbbbccd.
      ..ccbbbbcccd..
      ...cccccddd...`;
    const tl = [
      ['...cccccd...', '....cccd....', '.....cdd....', '......cd....', '.....cd.....', '....d.......'],
      ['...cccccd...', '...cccd.....', '....ccd.....', '.....cdd....', '......cd....', '.......d....'],
      ['...cccccd...', '....cccd....', '....cdd.....', '....cd......', '.....cd.....', '......d.....'],
      ['...cccccd...', '.....cccd...', '.....ccd....', '....cdd.....', '...cd.......', '...d........'],
    ];
    const fr = (n, b, k, dy = 0) => S(n, P, 14, 20, [[tl[k], 1, 13 + dy], [b, 0, dy]]);
    fr('e_gusty1', body, 0, 0); fr('e_gusty2', body, 1, 1); fr('e_gusty3', body, 2, 0); fr('e_gusty4', body, 3, -0 + 1);
    fr('e_gusty_inhale', inhale, 0, 0);
    fr('e_gusty_blow', blow, 2, 0);
    S('e_gusty_hurt', P, 14, 20, [[tl[1], 1, 13], [body, 0, 0], [['bbbbbb', 'K.KbK.K'.slice(0, 6), 'bbbbbb'], 6, 5], [['KbKbKbK', 'bKbbbKb', 'KbKbKbK'], 5, 5]]);
  }

  // ---------- Ruin Sentinel: floating idol mask; turns to stone while you look at it ----------
  {
    const P = { o: OL, a: '#f0ead0', b: '#c0b49c', c: '#8a7d7c', d: '#574a5e', g: '#8fdc6a', G: '#3f9f6c', Y: '#5ad8f0', y: '#e6fbff', r: '#ffe9a0', R: '#e8a83a', Q: '#a86a1e', W: '#f0ead0', u: '#8ee0ff' };
    const mask = `
      ....rrrrrrrrrr....
      ...rRRRrYYrRRRQ...
      ..aaaaaaaabbbbbc..
      .aagabbbbbbbbbbcc.
      .aggbbbbbbbbbbbbcc
      abbdddbbbbbbdddbcc
      abbdYYYdbbdYYYdbcc
      abbdYyYdbbdYyYdbcc
      abbbdddbccbdddbbcd
      abbbbbbbccbbbbbccd
      .bbbbbbccccbbbbccd
      .bbbbbbbbbbbbbbccd
      .bbcddddddddddcccd
      .bbcdWdWdWdWdWdcd.
      ..bcdddddddddddcd.
      ..bbgcccccccccccd.
      ...Ggcc.ccc.cccd..
      ....Gc...c...cd...`;
    const shards = [
      [['.b..', 'bcc.', '.cd.'], 1, 19], [['bb.', 'bcd', '.d.'], 8, 20], [['.bb', 'bcd', 'cd.'], 14, 19],
    ];
    const fr = (n, k) => S(n, P, 18, 24, [[mask, 0, k === 1 || k === 2 ? 1 : 0], ...shards.map(([g, x, y], i) => [g, x, y + ((k + i) % 4 === 0 ? 0 : (k + i) % 4 === 2 ? 1 : (k + i) % 4 === 1 ? 1 : 0)])]);
    fr('e_sentinel1', 0); fr('e_sentinel2', 1); fr('e_sentinel3', 2); fr('e_sentinel4', 3);
    S('e_sentinel_stone', P, 18, 24, [[mask, 0, 3], ...shards.map(([g, x, y]) => [g, x, y + 2]), [['ddddd..ddddd', 'dcccd..dcccd', 'ddddd..ddddd'].map((r) => r.replace(/\./g, ' ')), 3, 9]]);
    S('e_sentinel_hurt', P, 18, 24, [[mask, 0, 0], ...shards.map(([g, x, y]) => [g, x, y]), [['YdY', 'dYd', 'YdY'], 4, 6], [['YdY', 'dYd', 'YdY'], 11, 6], [['dddddddddd', 'dddWddWddd', 'dddddddddd'].slice(1, 3), 4, 13]]);
    A.variant('sentinel_stone', { r: '#c0b49c', R: '#8a7d7c', Q: '#574a5e', Y: '#574a5e', a: '#d8d4cc', b: '#aaa6a8', c: '#7c7888', d: '#504a62' });
  }

  // ---------- Slingstar (starfish): clings to walls, then flings itself across the gap ----------
  {
    const P = { o: '#5a1a3a', a: '#fff0b0', b: '#ffbe5a', c: '#f07f3a', d: '#b8432e', p: '#fff6d8', K: '#1c1028', W: '#ffffff', m: '#7a1e2e', q: '#ff9ab0' };
    const star = `
      ........a........
      .......abb.......
      .......abb.......
      ......abbbc......
      ......abpbc......
      aaaaaabbbbbbbbbbc
      .abbbbbbbbbbbbbc.
      ..abpbbbbbbbbpc..
      ...abbbbbbbbbc...
      ....abbbbbbbc....
      ....abbbbbbbc....
      ...abbbbcbbbbc...
      ...abpbc.cbpbc...
      ..abbcc...ccbbc..
      ..abc.......cbc..
      .acc.........ccd.`;
    const eyes = [['K..K', 'K..K'], 6, 6], blink = [['KK.KK'], 6, 7], mouth = [['mm'], 7, 9], cheeks = [['q......q'], 4, 8];
    const mad = [['K...K', '.K.K.', '.K.K.'], 6, 5], yell = [['mmm', 'mqm'], 7, 9];
    S('e_star1', P, 17, 16, [[star], eyes, mouth, cheeks]);
    S('e_star2', P, 17, 16, [[star], blink, mouth, cheeks]);
    S('e_star_tele', P, 17, 16, [[star], mad, yell]);
    S('e_star_spin', P, 17, 16, [[star], [['KK.KK'], 6, 6], yell]);
    S('e_star_hurt', P, 17, 16, [[star], [['K.K.K.K', '.K...K.', 'K.K.K.K'], 5, 5], mouth]);
  }

  // =====================================================================================
  // WORLD 8  ·  VELSCOUR'S DOMINION
  // =====================================================================================

  // ---------- Dread Knight: horned heavy with a tower shield and a greatsword ----------
  {
    const P = { o: '#1a1030', a: '#c0b0ec', b: '#8270c4', c: '#51409a', d: '#2f2460', r: '#ffe9a0', R: '#e09a2e', Q: '#9a5a1a', v: '#ff5a4a', V: '#ffd0b0', s: '#ffffff', S: '#b8c0e0', Z: '#6a6e98', m: '#d8487e', M: '#8e1f5a', N: '#5a1244', h: '#f0ead0', H: '#b8ae98', K: '#1c1028', y: '#fff6a0', k: '#7a4a2a', u: '#ff9a8a' };
    const torso = `
      .h..........h...
      .hh........hh...
      .Hhaaaaaaaahh...
      ..abbbbbbbbbc...
      ..abbbbbbbbbcc..
      ..bbbKKKKKKKcc..
      ..bbbKvVKvVKdc..
      ..bbbbbbKbbbcc..
      ..cbbbKbKbKccc..
      .aaacccccccdd...
      aabbbaRRRRRccbb.
      abbbbbbbbbbccbbc
      bbbbcbbbrbbbccbc
      .ccc.bbrRrbbc.cc
      .....bbbrbbcc...
      .....cbbbbbcc...
      .....RRRRRRRQ...
      .....ccccdddd...`;
    const bowed = `
      ................
      ................
      ..........h..h..
      ......aaaaahhhh.
      ....aabbbbbbbHh.
      ...abbbbbbbbbc..
      ..abbbbbKKKKKKc.
      .aabbbbbKvVvVKc.
      aabbbaRRbbKbbcc.
      abbbbbbbRcKbKcc.
      bbbbcbbbbcccdd..
      .ccc.bbrbbbcc...
      .....bbRrbbcc...
      .....bbbrbbcc...
      .....cbbbbbcc...
      .....RRRRRRRQ...
      .....ccccdddd...`;
    const cape = [
      ['MM....', 'mMM...', 'mmMM..', 'mmMMN.', 'mmMMN.', 'mMMNN.', 'mMMN..', '.MNN..', '.MN...'],
      ['MM....', 'mMM...', 'mmMM..', 'mmMMN.', 'mmMMN.', '.mMMN.', '.mMMNN', '..MMNN', '...MN.'],
      ['MM....', 'mMM...', 'mMMM..', 'mmMMN.', 'mmMN..', 'mMMN..', 'mMNN..', 'MMN...', 'MN....'],
    ];
    const legs = [
      ['.bbc.....bbc.', 'bbc.......bbc', 'bcc.......bcc', 'dddd.....dddd'],
      ['...bbc.bbc...', '...bbc.bcc...', '...bcc.dddd..', '..dddd.......'],
      ['..bbc...bbc..', '.bbc.....bbc.', '.bcc.....bcc.', '.dddd...dddd.'],
      ['...bbc.bbc...', '...bcc.bbc...', '..dddd.bcc...', '.......dddd..'],
    ];
    const stand = ['..bbc...bbc..', '..bbc...bbc..', '..bcc...bcc..', '.dddd..dddd..'];
    const shield = `
      .RRRRRR.
      RmmmmmmQ
      RmMMMMmQ
      RmMyyMmQ
      RmyKKyMQ
      RmMyyMmQ
      RmMMMMNQ
      RmmMMNNQ
      .RmMNNQ.
      ..RNNQ..
      ...QQ...`;
    const swUp = ['s..........', 'sS.........', '.sS........', '..sS.......', '...sS......', '....sS.....', '.....sS....', '......sSR..', '.......RRR.', '........Rk.', '.........k.'];
    const swHigh = ['..s..', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', 'RRRRR', '..k..', '..k..'];
    const swFlat = ['k.R.............', 'kkRsssssssssssss', 'k.RSSSSSSSSSSSSZ', '..R.............'];
    const swStuck = ['..k..', '..k..', 'RRRRR', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.', '.sSZ.'];
    const W = 34, H = 34, BX = 8, BY = 12;
    const walk = (n, k, dy) => S(n, P, W, H, [[swUp, BX - 8, BY - 2 + dy], [cape[k % 3], BX - 3, BY + 10 + dy], [k < 0 ? stand : legs[k], BX + 2, BY + 18], [torso, BX, BY + dy], [shield, BX + 12, BY + 8 + dy]]);
    walk('e_dknight1', 0, 0); walk('e_dknight2', 1, -1); walk('e_dknight3', 2, 0); walk('e_dknight4', 3, -1);
    // wind-up: sword held high, shield swung aside
    S('e_dknight_tele', P, W, H, [[cape[1], BX - 3, BY + 9], [stand, BX + 2, BY + 18], [shield, BX - 6, BY + 9], [torso, BX, BY - 1], [swHigh, BX + 12, BY - 12], [['bb', 'bc', 'bc'], BX + 14, BY + 2]]);
    // slam: bowed forward, blade flat on the ground
    S('e_dknight_slam', P, W, H, [[cape[2], BX - 2, BY + 10], [stand, BX + 3, BY + 18], [bowed, BX + 3, BY + 1], [swFlat, BX + 16, BY + 18], [['bbb', 'bcc'], BX + 15, BY + 15]]);
    // stuck: tugging at the buried sword, head lowered (stomp him now!)
    S('e_dknight_stuck1', P, W, H, [[cape[0], BX - 3, BY + 10], [stand, BX + 2, BY + 18], [bowed, BX + 2, BY + 1], [swStuck, BX + 19, BY + 11], [['bbbb', 'bccc'], BX + 16, BY + 12]]);
    S('e_dknight_stuck2', P, W, H, [[cape[1], BX - 4, BY + 9], [stand, BX + 1, BY + 18], [bowed, BX + 1, BY], [swStuck, BX + 19, BY + 10], [['bbbbb', 'bcccc'], BX + 15, BY + 11]]);
    S('e_dknight_hurt', P, W, H, [[swUp, BX - 9, BY - 3], [cape[2], BX - 3, BY + 9], [legs[0], BX + 2, BY + 18], [torso, BX, BY - 1], [shield, BX + 13, BY + 6], [['KKKKKKK', 'VKVKVKV', 'KVKKKVK'].slice(1), BX + 5, BY + 5]]);
    flat('e_dknight_flat', 'e_dknight1', [13, 14, 16, 18, 19, 23, 29, 34], 0);
  }

  // ---------- Rattlebones: skeleton soldier that falls apart and pulls itself together ----------
  {
    const P = { o: OL, a: '#ffffff', b: '#f0ead0', c: '#c0b49c', d: '#857a78', K: '#1c1028', v: '#ff5a4a', S: '#c8d0e8', s: '#eef0ff', Z: '#6a6e98', m: '#8e1f5a', M: '#5a1244', R: '#e09a2e', t: '#9a6a44' };
    const skull = `
      ...sSSSSS...
      ..sSSSSSSZ..
      .ZZZZZZZZZZZ
      ..abbbbbbc..
      ..abKKbKKc..
      ..abKvbKvc..
      ..abbbKbbc..
      ...bcbcbc...
      ...cbcbcb...`;
    const ribs = `
      ....bc....
      .abbbbbbc.
      ...bccb...
      ..abbbbc..
      ...bccb...
      ....bc....
      ...cbbc...`;
    const armF = [['bb.', '.bb', '..b', '..a'], ['b..', 'b..', 'b..', 'a..'], ['.bb', 'bb.', 'b..', 'a..'], ['b..', 'b..', 'b..', 'a..']];
    const sword = ['......S', '.....Ss', '....Ss.', '.R.Ss..', '..Rs...', '.t.R...'];
    const legs = [
      ['.b....b..', 'b......b.', 'b.......b', 'cc......cc'],
      ['..b..b...', '..b..b...', '..b.cc...', '.cc......'],
      ['..b...b..', '.b.....b.', '.b.....b.', '.cc....cc'],
      ['..b..b...', '..b..b...', '.cc..b...', '.....cc..'],
    ];
    const fr = (n, k, dy) => S(n, P, 20, 22, [[armF[(k + 2) % 4], 3, 11 + dy], [legs[k], 5, 18], [ribs, 4, 10 + dy], [skull, 3, 1 + dy], [sword, 12, 9 + dy + (k % 2)], [armF[k].map((r) => r.split('').reverse().join('')), 11, 11 + dy]]);
    fr('e_rattle1', 0, 0); fr('e_rattle2', 1, -1); fr('e_rattle3', 2, 0); fr('e_rattle4', 3, -1);
    S('e_rattle_hurt', P, 20, 22, [[legs[0], 5, 18], [ribs, 4, 10], [skull, 2, 0], [sword, 13, 6], [['K.KbK.K', '.K.b.K.', 'K.KbK.K'], 6, 3]]);
    const heap = ['..b....cc..b..', '.bbcb.bccb.cb.', 'bccbbcbbcbbccb'];
    S('e_rattle_pile1', P, 20, 13, [[heap, 3, 10], [sword.slice(3), 13, 8], [skull, 4, 1]]);
    S('e_rattle_pile2', P, 20, 13, [[heap, 3, 10], [sword.slice(3), 14, 7], [skull, 5, 0]]);
    S('e_rattle_pile3', P, 20, 13, [[heap, 3, 10], [sword.slice(3), 12, 8], [skull, 3, 0]]);
    S('e_bone', P, 6, 3, [[['b....b', 'abbbbc', 'b....c'], 0, 0]]);
    S('e_skull', P, 12, 9, [[skull, 0, 0]]);
  }

  // ---------- Gloomhound: shadow hound that sinks into the floor and erupts under you ----------
  {
    const P = { o: '#120a26', a: '#9a8ae8', b: '#574aa6', c: '#352a6e', d: '#1e1642', y: '#fff6a0', Y: '#ffc93a', W: '#ffffff', r: '#ff5a7a', u: '#6a5ab8', U: '#8a7ad8', K: '#120a26' };
    const body = `
      ..................a..a..
      .................ab.ab..
      .....a...a...a..abbbbb..
      ....abaaabaaabaabbbbbbb.
      ...abbbbbbbbbbbbbbyYbbbb
      ..abbbbbbbbbbbbbbbbYbbbbbK
      ..bbbbbbbbbbbbbbbccWcWcWc.
      ..bbbcccbbbbbbbbbccrr.....
      ..bccccccccccbbbccWcWcc...
      ..ccc....cccccccccc.......`;
    const bodyOpen = `
      ..................a..a..
      .................ab.ab..
      .....a...a...a..abbbbbb.
      ....abaaabaaabaabbyYbbbb
      ...abbbbbbbbbbbbbbbYbbbbbK
      ..abbbbbbbbbbbbbbccWcWcWc.
      ..bbbbbbbbbbbbbbbcKKKKKK..
      ..bbbcccbbbbbbbbbcKrrrr...
      ..bccccccccccbbbccWcWcWc..
      ..ccc....ccccccccccccc....`;
    const tails = [['u.....', '.uu...', '..Ubb.', '...bb.'], ['......', 'u.....', '.uUbb.', '...bb.'], ['......', '......', 'uuUbb.', 'u..bb.'], ['......', 'u.....', '.uUbb.', '...bb.']];
    const legs = [
      ['bb..........bb...', '.cc..........cc..', '..cc..........cc.', '...dd..........dd'],
      ['..bb.......bb....', '..cc.......cc....', '..cc.......cc....', '..dd.......dd....'],
      ['....bb...bb......', '...cc.....cc.....', '..cc.......cc....', '.dd.........dd...'],
      ['...bb......bb....', '...cc.....cc.....', '....cc...cc......', '.....dd.dd.......'],
    ];
    const fr = (n, k, dy, bd = body) => S(n, P, 28, 16, [[tails[k], 0, 2 + dy], [legs[k], 3, 11], [bd, 2, 1 + dy]], { soft: 'u' });
    fr('e_hound1', 0, 0); fr('e_hound2', 1, 1); fr('e_hound3', 2, 0); fr('e_hound4', 3, -1);
    fr('e_hound_leap', 0, 0, bodyOpen);
    S('e_hound_hurt', P, 28, 16, [[tails[0], 0, 2], [legs[1], 3, 11], [bodyOpen, 2, 1], [['K.K', '.K.', 'K.K'], 19, 3]], { soft: 'u' });
    flat('e_hound_flat', 'e_hound2', [4, 6, 7, 9, 10, 15], 2);
    const pud = [
      ['......cccccccccc......', '..cccccyYccccyYccccc..', '.ccdddddddddddddddccc.', '..cdddddddddddddddc...'],
      ['....cccccccccccccc....', '.ccccccyYccccyYcccccc.', 'cccdddddddddddddddddcc', '.ccdddddddddddddddcc..'],
      ['...c..cccccccccc.c....', '..cccccYYccccYYccccc..', '.ccdddddddddddddddccc.', '...ddddddddddddddd....'],
    ];
    pud.forEach((g, i) => S('e_hound_pud' + (i + 1), P, 22, 4, [[g, 0, 0]]));
  }

  // ---------- Hexmage: hooded demon mage that blinks around and casts slow seeking hexes ----------
  {
    const P = { o: '#2a0f3a', a: '#ff9ab8', b: '#dc4c84', c: '#9c2a6e', d: '#5c1a54', K: '#1c1028', y: '#d8ff8a', r: '#ffe9a0', R: '#e09a2e', h: '#f0ead0', H: '#b8ae98', t: '#c8955a', T: '#7a4a2a', g: '#eaffb0', G: '#8fe04a', E: '#3fae3a', u: '#b8f06a', W: '#ffffff' };
    const body = `
      ..h.......h....
      ..hh.aaa.hh....
      ...Haabbbbh....
      ...abbbbbbbc...
      ..abbKKKKKbbc..
      ..abKKKKKKKbc..
      ..abKyKKKyKbc..
      ..bbKKKKKKKbc..
      ..cbbKKKKKbcc..
      ..rRRRRRRRRRR..
      .abbbbbbbbbbcc.
      abbbbbbbbbbbbcc
      abb.bbbbbbb.bcc
      .HH.bbbbbbc.hH.
      ....bbbbbbcc...
      ...abbbbbbbcc..
      ...abbbbbbbbcc.
      ..abbbbbbbbbbcc`;
    const bodyCast = `
      ..h.......h....
      ..hh.aaa.hh..hH
      ...Haabbbbh.bcc
      ...abbbbbbbcbcc
      ..abbKKKKKbbcc.
      ..abKyKKKyKbc..
      ..abKyKKKyKbc..
      ..bbKKKKKKKbc..
      ..cbbKKyKKbcc..
      ..rRRRRRRRRRR..
      .abbbbbbbbbbcc.
      abbbbbbbbbbbcc.
      abb.bbbbbbb.c..
      .HH.bbbbbbc....
      ....bbbbbbcc...
      ...abbbbbbbcc..
      ...abbbbbbbbcc.
      ..abbbbbbbbbbcc`;
    const hems = [
      ['..bbcbbbcbbbcbc', '..c..bc..bc..c.', '.....c...c.....'],
      ['.abbbcbbbcbbcc.', '.c..bc..bc..c..', '....c...c......'],
      ['..bbcbbbcbbbcbc', '...c.bc...bc.c.', '.....c....c....'],
      ['..abbbcbbbcbbcc', '..c...bc..bc..c', '......c...c....'],
    ];
    const staff = ['.g.', 'gGE', '.E.', '.t.', '.t.', '.t.', '.t.', '.t.', '.T.', '.T.', '.T.', '.T.', '.T.', '.T.'];
    const staffLit = ['.uuu.', 'uugGu', 'ugWGE', 'uuGEu', '.uEu.', '..t..', '..t..', '..t..', '..t..', '..T..', '..T..', '..T..', '..T..', '..T..', '..T..'];
    const fr = (n, k, dy) => S(n, P, 19, 25, [[hems[k], 1, 21 + dy], [body, 1, 3 + dy], [staff, 13, 6 + dy + (k % 2)]]);
    fr('e_mage1', 0, 0); fr('e_mage2', 1, 1); fr('e_mage3', 2, 1); fr('e_mage4', 3, 0);
    S('e_mage_cast1', P, 19, 25, [[hems[1], 1, 21], [bodyCast, 1, 3], [staff, 14, 0]], { soft: 'u' });
    S('e_mage_cast2', P, 19, 25, [[hems[3], 1, 21], [bodyCast, 1, 3], [staffLit, 13, -1]], { soft: 'u' });
    S('e_mage_hurt', P, 19, 25, [[hems[2], 1, 21], [body, 1, 3], [staff, 14, 8], [['y.yKy.y', 'KyKKKyK', 'y.yKy.y'], 5, 8]]);
    flat('e_mage_flat', 'e_mage1', [5, 9, 10, 13, 14, 24], 3);
    const orb = ['..uuuu..', '.uGGGGu.', 'uGgggGEu', 'uGgKgKEu', 'uGgggGEu', 'uGEgKEEu', '.uEEEEu.', '..uuuu..'];
    const orb2 = ['...uu...', '.uuGGuu.', '.uGggGEu', 'uGgKgKEu', 'uGgggGEu', '.uGKgEu.', '.uuEEuu.', '...uu...'];
    S('e_hexorb1', P, 8, 8, [[orb, 0, 0]], { soft: 'uGE' });
    S('e_hexorb2', P, 8, 8, [[orb2, 0, 0]], { soft: 'uGE' });
  }

  // ---------- Hauntmail: an empty suit of armour; knock it down and the helmet flies off ----------
  {
    const P = { o: '#1a1436', a: '#ffffff', b: '#b4c4e6', c: '#6676a8', d: '#3a4274', K: '#1c1028', f: '#e6fbff', F: '#5ad8f0', E: '#3a8ee8', R: '#ffd27a', Q: '#c07a22', m: '#4c3d8a' };
    const helm = `
      ...aaaaabb..
      ..aabbbbbbc.
      .aabbbbbbbc.
      .abKKKKKKKc.
      .abKfKKKfKc.
      .abbbbKbbbc.
      .cbbbKbKbcc.
      ..cbbKbKbc..
      ...cccccc...`;
    const plume = [
      ['....F.......', '...FfF..F...', '...FffFFf...'],
      ['...F........', '..FfF.F.....', '..FfffFF....'],
      ['.....F......', '...FFfF.....', '...FfffF.F..'],
      ['......F.....', '....FfF.....', '...FFffFF...'],
    ];
    const trunk = `
      .RRRRRRRRRR.
      aabbbbbbbbcc
      abbbabbbbcbc
      bb.abbbbbc.b
      bc.abbRbbc.b
      cc.abbbbbc.c
      ...cbbbbcc..
      ...QRRRRRQ..`;
    const armsUp = `
      .RRRRRRRRRR.
      aabbbbbbbbcc
      abbbabbbbcbcbb
      ...abbbbbc..bc
      ...abbRbbc..cc
      ...abbbbbc....
      ...cbbbbcc....
      ...QRRRRRQ....`;
    const legs = [
      ['.bbc...bbc.', 'bbc.....bbc', 'bcc.....bcc', 'ddd.....ddd'],
      ['..bbc.bbc..', '..bbc.bcc..', '..bcc.ddd..', '..ddd......'],
      ['..bbc..bbc.', '.bbc....bbc', '.bcc....bcc', '.ddd....ddd'],
      ['..bbc.bbc..', '..bcc.bbc..', '..ddd.bcc..', '......ddd..'],
    ];
    const fr = (n, k, dy) => S(n, P, 16, 26, [[legs[k], 2, 22], [trunk, 2, 14 + dy], [plume[k], 2, 2 + dy], [helm, 2, 5 + dy]], { soft: 'F' });
    fr('e_mail1', 0, 0); fr('e_mail2', 1, -1); fr('e_mail3', 2, 0); fr('e_mail4', 3, -1);
    S('e_mail_tele', P, 16, 26, [[legs[2], 2, 22], [armsUp, 2, 14], [plume[1], 2, 1], [helm, 2, 4]], { soft: 'F' });
    S('e_mail_hurt', P, 16, 26, [[legs[0], 2, 22], [trunk, 2, 14], [plume[2], 3, 0], [helm, 3, 3], [['fKf', 'KfK', 'fKf'], 6, 6], [['fKf', 'KfK', 'fKf'], 10, 6]], { soft: 'F' });
    // headless heap left behind once the helmet has flown
    S('e_mail_heap', P, 18, 9, [[['...aabbbbbbcc.....', '..abbbabbbbcbcc...', '.RRabbbRbbbcQQdd..', 'bbcabbbbbbcccbbcdd', 'bccddd.cccc.dddbcc'], 0, 4], [['KKKK', 'KKKK'], 6, 3]]);
    for (let k = 0; k < 4; k++) S('e_helm' + (k + 1), P, 12, 12, [[plume[k], 0, 0], [helm, 0, 3]], { soft: 'F' });
    S('e_helm_hurt', P, 12, 12, [[plume[0], 0, 0], [helm, 0, 3], [['fKf', 'KfK', 'fKf'], 3, 6], [['fKf', 'KfK', 'fKf'], 7, 6]], { soft: 'F' });
  }

  // ---------- Cinderdrip: molten blob that crawls along ceilings and drips fire ----------
  {
    // drawn hanging: the top row sticks to the ceiling (anchor = top centre)
    const P = { o: '#3a1020', a: '#fff6a0', b: '#ffc93a', c: '#ff7a1e', d: '#c8341e', k: '#5a3044', j: '#7a4a5a', K: '#341a2c', W: '#ffffff', E: '#1c1028', m: '#8e1230', u: '#ffb040' };
    const g1 = `
      .jkkkkkkkkkkkkk.
      jkKkkkjkkkkKkkkk
      .ccbbbbbbbbbbcc.
      .cbbabbbbbbbbbcd
      .cbaWWbbbWWbbbcd
      ..bbWEbbbWEbbcd.
      ..cbbbbmmbbbcd..
      ...ccbbbbbccd...
      .....cccddd.....`;
    const g2 = `
      jkkkkkkkkkkkkkkk
      kKkkkjkkkkkkKkkk
      ccbbbbbbbbbbbbcc
      cbbabbbbbbbbbbcd
      .baWWbbbbWWbbcd.
      .bbWEbbbbWEbbcd.
      ..ccbbmmbbbccd..
      ....ccccddd.....`;
    const g3 = `
      ..jkkkkkkkkkkk..
      .jkKkkjkkkKkkkk.
      ..cbbbbbbbbbbc..
      ..cbabbbbbbbbcd.
      ..cbaWWbbWWbbcd.
      ..cbbWEbbWEbbcd.
      ..cbbbbbbbbbbcd.
      ...cbbbmmbbbcd..
      ....ccbbbbccd...
      ......ccddd.....`;
    const swell = `
      .jkkkkkkkkkkkkk.
      jkKkkkjkkkkKkkkk
      .ccbbbbbbbbbbcc.
      .cbbabbbbbbbbbcd
      .cbaEEbbbEEbbbcd
      ..bbbbbbbbbbbcd.
      ..cbbbmmmmbbbcd.
      ...cbbbaabbbcd..
      ....cbaaaabcd...
      ....cbaaaabcd...
      .....cbaabcd....
      ......cbbd......`;
    const spent = `
      .jkkkkkkkkkkkkk.
      jkKkkkjkkkkKkkkk
      .ccbbbbbbbbbbcc.
      ..cbWWbbbWWbcd..
      ..cbWEbbbWEbcd..
      ...ccbbmbbccd...
      .....ccccdd.....`;
    const D = (n, g) => S(n, P, 16, 12, [[g, 0, 0]], { ay: 1 });
    D('e_drip1', g1); D('e_drip2', g2); D('e_drip3', g1); D('e_drip4', g3);
    D('e_drip_swell', swell); D('e_drip_spent', spent);
    S('e_drip_hurt', P, 16, 12, [[g1, 0, 0], [['E.EbbE.E', '.Ebbb.E.', 'E.EbbE.E'], 4, 3]], { ay: 1 });
    S('e_dripblob', P, 6, 9, [[['..a...', '..ba..', '.abb..', '.abbc.', 'abbbcd', 'abbbcd', 'bbbccd', '.cccd.'], 0, 0]]);
    const fl = [
      ['....c...', '...cc...', '..cbc.c.', '.ccbbcc.', '.cbabbc.', 'ccbaabcc', 'cbbaabbc', '.cbbbbc.'],
      ['..c.....', '..cc..c.', '.cbc.cc.', '.cbbcbc.', 'ccbabbc.', 'cbbaabcc', 'cbaaabbc', '.cbbbbc.'],
      ['.....c..', '.c..cc..', '.cc.cbc.', '.cbcbbc.', '.cbbabcc', 'ccbaabbc', 'cbbaaabc', '.cbbbbc.'],
    ];
    fl.forEach((g, i) => S('e_dripfire' + (i + 1), P, 8, 8, [[g, 0, 0]], { soft: 'c' }));
  }

  // ---------- Soulbound twins: two flaming skulls joined by a searing tether ----------
  {
    const P = { o: '#3a1040', a: '#ffffff', b: '#f0ead0', c: '#c0b49c', d: '#857a78', K: '#1c1028', y: '#fff6a0', f: '#ffd0f0', F: '#ff7ac8', E: '#c8409a' };
    const skull = `
      ..aaaaaaa...
      .aabbbbbbc..
      .abbbbbbbc..
      .abKKbbKKc..
      .abKybbKyc..
      .abbbKKbbc..
      ..bbbbbbbc..
      ..bcbcbcbc..
      ...c.c.c.c..`;
    const wail = `
      ..aaaaaaa...
      .aabbbbbbc..
      .aKKbbbKKc..
      .aKKbbbKKc..
      .abbbKKbbc..
      .abbKKKKbc..
      ..bbKKKKbc..
      ..bcbKKbcc..
      ...c.c.c.c..`;
    const fl = [
      ['...F....F...', '..FfF..FfE..', '.EFffFFffFE.', '.FfffffffFE.', 'EF........FE', 'E..........E'],
      ['..F....F....', '..FfF.FfF...', '.EFfffFffFE.', '.FfffffffFE.', 'EF........FE', '...........E'],
      ['....F...F...', '...FfF.FfF..', '.EFFffFfffE.', '.FfffffffFE.', 'EF........FE', 'E...........'],
      ['...F...F....', '..FfFF.FfE..', '.EFffFFffFE.', '.FfffffffFE.', '.F........FE', 'E..........E'],
    ];
    for (let k = 0; k < 4; k++) S('e_soul' + (k + 1), P, 12, 12, [[fl[k], 0, 0], [skull, 0, 3]], { soft: 'FE' });
    S('e_soul_free', P, 12, 12, [[fl[1], 0, 0], [wail, 0, 3]], { soft: 'FE' });
    S('e_soul_hurt', P, 12, 12, [[fl[2], 0, 0], [skull, 0, 3], [['K.KbK.K', '.KbbbK.', 'K.KbK.K'], 2, 5]], { soft: 'FE' });
    A.variant('soul_blue', { f: '#e6fbff', F: '#5ad8f0', E: '#3a8ee8', y: '#8ee0ff' });
  }
})();
