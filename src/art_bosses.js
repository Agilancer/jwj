'use strict';
/* Bosses (King Grumble, Baron Gloomhorn), boss projectiles, and re-drawn item icons.
   Loads after art_things.js: a def with an existing name replaces the old sprite. */
(() => {
  'use strict';
  const A = J.art;

  // ---------- tiny part-composition kit (char grids, one palette per sprite) ----------
  const rowsOf = (g) => (Array.isArray(g) ? g : g.split('\n').map((r) => r.trim()).filter((r) => r.length));
  const part = (g) => { const r = rowsOf(g); const w = Math.max(...r.map((s) => s.length)); return { w, h: r.length, px: r.map((s) => s.padEnd(w, '.')) }; };
  const flipX = (p) => ({ w: p.w, h: p.h, px: p.px.map((r) => r.split('').reverse().join('')) });
  const flipY = (p) => ({ w: p.w, h: p.h, px: p.px.slice().reverse() });
  const recolor = (p, map) => ({ w: p.w, h: p.h, px: p.px.map((r) => r.replace(/./g, (c) => map[c] ?? c)) });
  const canvas = (w, h) => ({ w, h, c: Array.from({ length: h }, () => Array(w).fill('.')) });
  const set = (cv, x, y, ch) => { if (x >= 0 && y >= 0 && x < cv.w && y < cv.h) cv.c[y][x] = ch; };
  const get = (cv, x, y) => (x >= 0 && y >= 0 && x < cv.w && y < cv.h ? cv.c[y][x] : '.');
  // stamp a part; ol = outline char drawn as a 1px ring (4-neighbour) around the part's fill first
  const put = (cv, p, x, y, ol = 'o') => {
    const filled = (xx, yy) => xx >= 0 && yy >= 0 && xx < p.w && yy < p.h && p.px[yy][xx] !== '.';
    if (ol) {
      for (let yy = 0; yy < p.h; yy++) for (let xx = 0; xx < p.w; xx++) {
        if (!filled(xx, yy) || p.px[yy][xx] === 'o') continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!filled(xx + dx, yy + dy)) set(cv, x + xx + dx, y + yy + dy, ol);
      }
    }
    for (let yy = 0; yy < p.h; yy++) for (let xx = 0; xx < p.w; xx++) if (filled(xx, yy)) set(cv, x + xx, y + yy, p.px[yy][xx]);
    return cv;
  };
  // outer outline around everything that is not yet outlined
  const finish = (cv, ol = 'o') => {
    const add = [];
    for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) {
      if (cv.c[y][x] !== '.') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = get(cv, x + dx, y + dy); if (n !== '.' && n !== ol) { add.push([x, y]); break; } }
    }
    for (const [x, y] of add) cv.c[y][x] = ol;
    return cv;
  };
  const rowsOfCv = (cv) => cv.c.map((r) => r.join(''));
  const defCv = (name, pal, cv, ax, ay) => A.def(name, pal, rowsOfCv(cv), { ax: ax ?? Math.floor(cv.w / 2), ay: ay ?? cv.h });
  const D = (name, pal, grid, ax, ay) => { const d = A.def(name, pal, grid); d.ax = ax ?? Math.floor(d.w / 2); d.ay = ay ?? d.h; return d; };

  const Q = J.ITEM_PAL;

  // =====================================================================
  // KING GRUMBLE — giant crowned purple beetle (40x28, anchor 20,28)
  // =====================================================================
  const KP = Object.assign({}, Q, {
    '1': '#fff3b0', // crown glint
    '2': '#ff5a4a', // angry eye glow
    '3': '#ffd0c0', // steam light
    '4': '#c9b8d8', // steam shade
    '5': '#36204f', // deepest shell
  });
  const kShell = part(`
    ...........IIJJJIIIEE..........
    ........IIJJJJJJIIIEEEEA.......
    ......IIJJJWWJJJIIIEEEEAEE.....
    ....IIJJJJWWJJJIIIEEEEEAEEEA...
    ...IIJJJJJJJJIIIEEEEEEEAEEEAA..
    ..IIIJJJJJJIIIEEEEEEEEEAEEEAAA.
    ..IIIIJJJIIIIEEEEEEEEEEAEEEAAAA
    .IIIIIIIIIIEEEEEEEEEEEAEEEEAAAA
    .IIIIIIIIIEEEEEEEEEEEEAEEEAAAAA
    .IIIIIIIEEEEEEEEEEEEEEAEEEAAAAA
    IIIIIIEEEEEEEEEEEEEEEAEEEAAAAAA
    EIIIEEEEEEEEEEEEEEEEEAEEEAAAAAA
    EEEEEEEEEEEEEEEEEEEEAEEEAAAAAAA
    AEEEEEEEEEEEEEEEEEEEAEEAAAAAAAA
    AAEEEEEEEEEEEEEEEEEAAAAAAAAAAA5
    .AAAAAAAAAAAAAAAAAAAAAAAAAAA555
    ..AAAAAAAAAAAAAAAAAAAAAAAA5555.
  `);
  // the same shell lying upside-down (light still from the top-left)
  const kShellUp = part(`
    ..EEEEEEEEEEEEEEEEEEEEEEEEAAAA.
    .IIIIEEEEEEEEEEEEEEEEEEEEAAAAAA
    IIJJJIIIEEEEEEEEEEEEEEEEEEAAAAA
    IJJWWJJIIIEEEEEEEEEEEEEEEEAAAAA
    IIJJJJIIIEEEEEEEEEEEEEEEEEAAAAA
    EIIIIIIEEEEEEEEEEEEEEEEEEAAAAAA
    EEEIIEEEEEEEEEEEEEEEEEEEAAAAAAA
    .EEEEEEEEEEEEEEEEEEEEEEEAAAAAAA
    .EEEEEEEEEEEEEEEEEEEEEEAAAAAAAA
    .AEEEEEEEEEEEEEEEEEEEEAAAAAAAAA
    ..AEEEEEEEEEEEEEEEEEEAAAAAAAAA5
    ..AAEEEEEEEEEEEEEEEAAAAAAAAA55.
    ...AAAEEEEEEEEEEEAAAAAAAAA55...
    ....AAAAEEEEEAAAAAAAAAAA555....
    ......AAAAAAAAAAAAAAA55555.....
    ........AAAAAAAAAAA55555.......
    ...........5555555555..........
  `);
  const kBelly = part(`
    HHHhhhhhhhhhhhhhhhhhhhhhhhhhh
    .Hhhhhhhhhhhhhhhhhhhhhhhhhhha
  `);
  // head = top rows + face rows (per frame) + chin rows
  const kHeadTop = [
    '..EEEEEEE..',
    '.EIIIEEEEA.',
    'EIIEEEEEEAA',
    'EIEEEEEEEEA',
  ];
  const kHeadBot = [
    'EEEEEEEEEEA',
    '.AEEEEEEEA.',
    '..AAAAAAA..',
  ];
  const kFaces = {
    normal: [
      'EEooEEEEooE',
      'EEWWooEoWWA',
      'EEWWWWEWWWA',
      'EEWWeeEWWeA',
      'EEWWeeEWWeA',
      'EEEWWWEEWWA',
    ],
    charge: [
      'EoEEEEEEEoA',
      'EEooEEEEooA',
      'EEWWooEooWA',
      'EEWW2rEW2rA',
      'EEWW2rEW2rA',
      'EEEWWWEEWWA',
    ],
    hurt: [
      'EEEEEEEEEEA',
      'EEoEEEEEoEA',
      'EEEooEEoEEA',
      'EEoEEEEEoEA',
      'EEEEEEEEEEA',
      'EEEEoooEEEA',
    ],
    dizzy: [
      'EEEEEEEEEEA',
      'EEWWWWEWWWA',
      'EEWWWWEWWWA',
      'EEWeeWEWeWA',
      'EEWeeWEeWWA',
      'EEEWWWEEWWA',
    ],
  };
  const kHead = (face) => part([...kHeadTop, ...kFaces[face], ...kHeadBot]);
  const kJaw = part(`
    .....W
    ....Tt
    TTTTt.
    .ttt..
  `);
  const kCrown = part(`
    Y...Y...Y
    Yy.YyG.yG
    YyyYyyyyG
    yryyByyrG
    GGGGGGGGg
  `);
  const kCrownTilt = part(`
    .......Y.
    ...Y..yGG
    ...YyGyyG
    Y..YyyyrG
    YyyyByGGG
    YyryGGg..
    GGGg.....
  `);
  // legs: 3 near legs (lit) + 2 far legs (shade); A = stride, B = passing
  const kLegsA = part(`
    .......kK........kK........kK...........
    .......kK........kK.........kK..........
    ......kK.........kK.........kK..........
    ......kK.........kK..........kK.........
    .....kK..........kK..........kK.........
    ....kkK..........kkK.........kkK........
  `);
  const kLegsFarA = part(`
    .............K.........K................
    .............K.........K................
    ..............K.........K...............
    ..............K.........K...............
    ...............K.........K..............
    ...............KK........KK.............
  `);
  const kLegsB = part(`
    ........kK........kK.......kK...........
    ........kK.......kK........kK...........
    ........kK.......kK.......kK............
    .........kK.....kK........kK............
    .........kK.....kK.......kK.............
    .........kkK...kkK.......kkK............
  `);
  const kLegsFarB = part(`
    ............K.........K.................
    ............K.........K.................
    ...........K.........K..................
    ...........K.........K..................
    ..........K.........K...................
    ..........KK........KK..................
  `);
  const kSteam = part(`
    .SS..
    SSSs.
    SsWss
    .sss.
  `);
  const king = (o = {}) => {
    const cv = canvas(40, 28);
    const by = o.bob || 0;
    put(cv, o.legsFar || kLegsFarA, 0, 21);
    put(cv, o.legs || kLegsA, 0, 21);
    put(cv, kBelly, 2, 20 + by);
    put(cv, kShell, 1, 2 + by);
    const hy = 8 + by + (o.headDrop || 0);
    put(cv, kJaw, 32, hy + 9);
    put(cv, kHead(o.face || 'normal'), 25, hy);
    if (o.crownTilt) put(cv, kCrownTilt, 24, hy - 7);
    else put(cv, kCrown, 26, hy - 5);
    if (o.steam) for (const [x, y] of o.steam) put(cv, kSteam, x, y);
    finish(cv);
    return cv;
  };
  defCv('king1', KP, king(), 20, 28);
  defCv('king2', KP, king({ legs: kLegsB, legsFar: kLegsFarB, bob: 1 }), 20, 28);
  defCv('king_charge', KP, king({ legs: kLegsB, legsFar: kLegsFarA, face: 'charge', headDrop: 3, steam: [[19, 0], [35, 4]] }), 20, 28);
  defCv('king_hurt', KP, king({ face: 'hurt', crownTilt: true, headDrop: -1 }), 20, 28);
  // on his back: legs kicking in the air, shell below, head upside-down
  const kingFlip = (legs, legsFar) => {
    const cv = canvas(40, 28);
    put(cv, flipY(legsFar), 0, 1);
    put(cv, flipY(legs), 0, 1);
    put(cv, flipY(kBelly), 2, 7);
    put(cv, kShellUp, 1, 10);
    put(cv, flipY(kJaw), 32, 6);
    put(cv, flipY(kHead('dizzy')), 25, 8);
    put(cv, flipY(kCrown), 26, 21);
    finish(cv);
    return cv;
  };
  defCv('king_flip', KP, kingFlip(kLegsA, kLegsFarA), 20, 28);
  defCv('king_flip2', KP, kingFlip(flipX(kLegsB), flipX(kLegsFarB)), 20, 28);
  return;
})();

/* ---- Baron Gloomhorn: pose grids generated by tools/gen_baron.py (re-run to regenerate) ---- */
(() => {
  const A = J.art;
  const BP = Object.assign({}, J.ITEM_PAL, {
    '0': '#1a1428', '1': '#24203a', '2': '#38345a', '3': '#524e80', '4': '#7472a8',
    A: '#3a1e5a', E: '#6a3aa0', I: '#a070d8', D: '#a01a3a', x: '#ffd860', '7': '#ff5a1e', O: '#ff9a3c', U: '#ffe27a',
  });
  const BD = (name, rows) => { A.def(name, BP, rows); const d = A.defs[name]; d.ax = 26; d.ay = d.h; };
  // ---- Baron Gloomhorn (generated by tools/gen_baron.py) ----
  BD('baron_idle1', [
    '...................................oo...........',
    '..................................oYyo..........',
    '...........................ooooooooyGo..........',
    '..........................oyyGyyyyooYyo.........',
    '.........................oYyygGGGGgoyGo.........',
    '........................oYyyGgGggGgooo..........',
    '.......................oyGGGGggggggYyo..........',
    '......................oYYyggoo44444gg4oo........',
    '......................oYYyGo444444444333o.......',
    '......................oYYyo4444444o433333o......',
    '......................oyGg444444443oooooo3o.....',
    '......................oYYg4444444333WUUOooo.....',
    '......................oyYYg444443333UUeeo2o.....',
    '.......................oYyYg44333333OOOo443o....',
    '...................ooooooYYYgg33333344443333o...',
    '............oooooooIIIIEEogggg33333444433331oo..',
    '...........oIIIIIIIIIIEYyo333333332443333o222o..',
    '..........oIIIIIIIIII00yy433333332243333oTo22o..',
    '.........oIIIIIIIII004443443333222234433oTw22o..',
    '........oDIIIIIIII0444333343332224ooooooooooo...',
    '.......oIDIIIIIII044433322333322333333222222o...',
    '......oIDIIIIIII0444333222333333333222222211o...',
    '......oIDIIIIII0444433324443333330222221111o....',
    '......oIDIIIIII0444442244333000000221111ooo.....',
    '.....oIDIIIIII044444333433320x22220022oo........',
    '.....oIDIIIIII0444333333332240x0211022o.........',
    '....oIIDIIIIIE0443333333322444x30x1102o.........',
    '....oIDIIIIIEE043333333320044x3440x000oo........',
    '....oIDIIIIEEE0333333333302033x40xSSSssso.......',
    '...oIIDIIIEEEE0333333333202x32470S7sSssZo.......',
    '...oIIIIIEEEEEE0333333322021x04x0SssssZZo.......',
    '...oIIIIIEEEEEE033333222201111x30ssssZZZo.......',
    '...oIIIIEEEEEEEE03333222220100470sssZZZZo.......',
    '..oIIIIEEEEEEEEEE03222322200443300ZZZZZ0o.......',
    '..oIIIEEEEEEEEEE0302222232444333330000oo........',
    '..oIIEEEEEEEEEEE022002222444333332222o..........',
    '..oIEEEEEEEEEEEA022210000433333322222o..........',
    '..oEEEEEEEEEEEAA022111110033333222222o..........',
    '..oEEEEEEEEEEAAAA03333222033322222211o..........',
    '..oEEEEEEEEEAAAAA03332222o3444444331o...........',
    '.oEEEEEEEEEAAAAAA03322211o3444433331o...........',
    '.oEEEEEEEEAAAAAAA02222111oo44433322o............',
    '.oEEEEEEEEAAAAAAA02221111oo43333222o............',
    '..oEEEEEoAAAAAoAA02111100oo33322221ooo..........',
    '...oEEEo.oAAAoo0000000000sS00000000SSSo.........',
    '....oEo...oAo.oSSSSSssssssSSSSSSsssssso.........',
    '.....o.....o.osssssssZZZZSsssssssZZZZZZo........',
    '..............ooooooooooooooooooooooooo.........',
  ]);
  BD('baron_idle2', [
    '................................................',
    '...................................oo...........',
    '..................................oYyo..........',
    '...........................ooooooooyGo..........',
    '..........................oyyGyyyyooYyo.........',
    '.........................oYyygGGGGgoyGo.........',
    '........................oYyyGgGggGgooo..........',
    '.......................oyGGGGggggggYyo..........',
    '......................oYYyggoo44444gg4oo........',
    '......................oYYyGo444444444333o.......',
    '......................oYYyo4444444o433333o......',
    '......................oyGg444444443oooooo3o.....',
    '......................oYYg4444444333WUUOooo.....',
    '......................oyYYg444443333UUeeo2o.....',
    '.......................oYyYg44333333OOOo443o....',
    '...................ooooooYYYgg33333344443333o...',
    '............oooooooIIIIEEogggg33333444433331oo..',
    '...........oIIIIIIIIIIEYyo333333332443333o222o..',
    '..........oIIIIIIIIII00yy433333332243333oTo22o..',
    '.........oIIIIIIIII004443443333222234433oTw22o..',
    '........oDIIIIIIII0444333343332224ooooooooooo...',
    '.......oIDIIIIIII044433322333322333333222222o...',
    '......oIDIIIIIII0444333222333333333222222211o...',
    '......oIDIIIIII0444433324443333330222221111o....',
    '......oIDIIIIII0444442244333000000221111ooo.....',
    '.....oIDIIIIII044444333433320x22220022oo........',
    '.....oIDIIIIII0444333333332240x0211022o.........',
    '....oIIDIIIIIE0443333333322444x30x1102o.........',
    '....oIDIIIIIEE043333333320044x3440x000oo........',
    '....oIDIIIIEEE0333333333302033x40xSSSssso.......',
    '...oIIDIIIEEEE0333333333202x32470S7sSssZo.......',
    '...oIIIIIEEEEEE0333333322021x04x0SssssZZo.......',
    '...oIIIIEEEEEEE033333222201111x30ssssZZZo.......',
    '...oIIIEEEEEEEEE03333222220100470sssZZZZo.......',
    '..oIIIEEEEEEEEEEE03222322200443300ZZZZZ0o.......',
    '..oIIEEEEEEEEEEE0302222232444333330000oo........',
    '..oIEEEEEEEEEEEA022002222444333332222o..........',
    '..oIEEEEEEEEEEAA022210000433333322222o..........',
    '..oEEEEEEEEEEAAA033333222033333222222o..........',
    '..oEEEEEEEEEAAAAA03332222034444443311o..........',
    '.oEEEEEEEEEEAAAAA03322211o3444433331o...........',
    '.oEEEEEEEEEAAAAAA02222111o3444333221o...........',
    '.oEEEEEEEEAAAAAAA02221111oo43333222o............',
    '..oEEEEEoAAAAAoAA02111100oo33322221ooo..........',
    '...oEEEo.oAAAoo0000000000sS00000000SSSo.........',
    '....oEo...oAo.oSSSSSssssssSSSSSSsssssso.........',
    '.....o.....o.osssssssZZZZSsssssssZZZZZZo........',
    '..............ooooooooooooooooooooooooo.........',
  ]);
  BD('baron_walk1', [
    '...................................oo...........',
    '..................................oYyo..........',
    '...........................ooooooooyGo..........',
    '..........................oyyGyyyyooYyo.........',
    '.........................oYyygGGGGgoyGo.........',
    '........................oYyyGgGggGgooo..........',
    '.......................oyGGGGggggggYyo..........',
    '......................oYYyggoo44444gg4oo........',
    '......................oYYyGo444444444333o.......',
    '......................oYYyo4444444o433333o......',
    '......................oyGg444444443oooooo3o.....',
    '......................oYYg4444444333WUUOooo.....',
    '......................oyYYg444443333UUeeo2o.....',
    '.......................oYyYg44333333OOOo443o....',
    '...................ooooooYYYgg33333344443333o...',
    '............oooooooIIIIEEogggg33333444433331oo..',
    '...........oIIIIIIIIIIEYyo333333332443333o222o..',
    '..........oIIIIIIIIII00yy433333332243333oTo22o..',
    '.........oIIIIIIIII004443443333222234433oTw22o..',
    '........oDIIIIIIII0444333343332224ooooooooooo...',
    '.......oIDIIIIIII044433322333322333333222222o...',
    '......oIDIIIIIII0444333222333333333222222211o...',
    '......oIDIIIIII0444433324443333330222221111o....',
    '......oIDIIIIII0444442244333000000221111ooo.....',
    '.....oIDIIIIII044444333433322x00020022oo........',
    '.....oIDIIIIII0444333333332244x3301022o.........',
    '....oIIDIIIIIE0443333333322244x34x0000Soo.......',
    '....oIDIIIIIEE043333333320004x3440xSSSssso......',
    '....oIDIIIIEEE0333333333302203x44xSSsSssZo......',
    '...oIIDIIIEEEE0333333333202x1007307ssssZZo......',
    '...oIIIIIEEEEEE0333333322021x11x30ssssZZZo......',
    '...oIIIIIEEEEEE033333222201111x100sssZZZZo......',
    '...oIIIIEEEEEEE00333322222011107400ZZZZZ0o......',
    '..oIIIIEEEEEEEE030322232220000443330000oo.......',
    '..oIIIEEEEEEEE032202222232224443333332o.........',
    '..oIIEEEEEEEEE0222200222223444333332222o........',
    '..oIEEEEEEEEEE0222111000222433333322222o........',
    '..oEEEEEEEEEEE0221111100ooo333333222222o........',
    '..oEEEEEEEEEEAA03333222o..o333322222211o........',
    '..oEEEEEEEEEAAA03322222o...o3444444331o.........',
    '.oEEEEEEEEEAAAA03222211o...o3444443331o.........',
    '.oEEEEEEEEAAAAA02221111o....o44433332o..........',
    '.oEEEEEEEEAAAA02221111o......o33332222o.........',
    '..oEEEEEoAAAAA02111110o......o33322221ooo.......',
    '...oEEEo.oAA0000000000so....oS00000000SSSo......',
    '....oEo...oA0SSSSsssssso....oSSSSSSsssssso......',
    '.....o....o0ssssssZZZZZZo..oSsssssssZZZZZZo.....',
    '...........ooooooooooooo....oooooooooooooo......',
  ]);
  BD('baron_walk2', [
    '................................................',
    '...................................oo...........',
    '..................................oYyo..........',
    '...........................ooooooooyGo..........',
    '..........................oyyGyyyyooYyo.........',
    '.........................oYyygGGGGgoyGo.........',
    '........................oYyyGgGggGgooo..........',
    '.......................oyGGGGggggggYyo..........',
    '......................oYYyggoo44444gg4oo........',
    '......................oYYyGo444444444333o.......',
    '......................oYYyo4444444o433333o......',
    '......................oyGg444444443oooooo3o.....',
    '......................oYYg4444444333WUUOooo.....',
    '......................oyYYg444443333UUeeo2o.....',
    '.......................oYyYg44333333OOOo443o....',
    '...................ooooooYYYgg33333344443333o...',
    '............oooooooIIIIEEogggg33333444433331oo..',
    '...........oIIIIIIIIIIEYyo333333332443333o222o..',
    '..........oIIIIIIIIII00yy433333332243333oTo22o..',
    '.........oIIIIIIIII004443443333222234433oTw22o..',
    '........oDIIIIIIII0444333343332224ooooooooooo...',
    '.......oIDIIIIIII044433322333322333333222222o...',
    '......oIDIIIIIII0444333222333333333222222211o...',
    '......oIDIIIIII0444433324443333330222221111o....',
    '......oIDIIIIII0444442244333000000221111ooo.....',
    '.....oIDIIIIII044444333433320x22220022oo........',
    '.....oIDIIIIII0444333333332202x2211022o.........',
    '....oIIDIIIIIE0443333333322440x21x1102o.........',
    '....oIDIIIIIEE043333333320444x3011x102o.........',
    '....oIDIIIIEEE0333333333300433x40x0002o.........',
    '...oIIDIIIEEEE0333333333200x34470S7Ss0so........',
    '...oIIIIIEEEEEE0333333322003x44xSSsSssZo........',
    '...oIIIIEEEEEEE033333222201024x0SssssZZo........',
    '...oIIIEEEEEEEEE0333322222044337ssssZZZo........',
    '..oIIIEEEEEEEEEEE032223244443320sssZZZZo........',
    '..oIIEEEEEEEEEEEAA022222444333300ZZZZZ0o........',
    '..oIEEEEEEEEEEEAAA00022444333332200Z0oo.........',
    '..oIEEEEEEEEEEAAAA02200433333322222oo...........',
    '..oEEEEEEEEEEAAAAA03333033333222222o............',
    '..oEEEEEEEEEAAAAAAA0333034444433311o............',
    '.oEEEEEEEEEEAAAAAAA033220444433331o.............',
    '.oEEEEEEEEEAAAAAAAA022220443333221o.............',
    '.oEEEEEEEEAAAAAAAAAA022103333222oo..............',
    '..oEEEEEoAAAAAoAAAAA011103332222ooo.............',
    '...oEEEo.oAAAo.oAA00000000000000SSSo............',
    '....oEo...oAo...oA0SSSSSSSSSSsssssso............',
    '.....o.....o....o0ssssSsssssssZZZZZZo...........',
    '.................ooooooooooooooooooo............',
  ]);
  BD('baron_breath', [
    '................................................',
    '.....................................oo.........',
    '....................................oYyo........',
    '.............................ooooooooyGo........',
    '............................oyyGyyyyooYyo.......',
    '...........................oYyygGGGGgoyGo.......',
    '..........................oYyyGgGggGgooo........',
    '.........................oyGGGGggggggYyo........',
    '........................oYYyggoo44444gg4oo......',
    '........................oYYyGo444444444333o.....',
    '........................oYYyo4444444o433333o....',
    '........................oyGg444444443oooooo3o...',
    '........................oYYg4444444333WUUOooo...',
    '........................oyYYg444443333UUeeo2o...',
    '...................oooooooYyYg44333333OOOo443o..',
    '............oooooooIIIIEEooYYYgg33333344443333o.',
    '...........oIIIIIIIIIIEYyooogggg33333444433331oo',
    '..........oIIIIIIIIII00yy4443333333324433333222o',
    '.........oIIIIIIIII0044434443333333224333332222o',
    '........oDIIIIIIII04443333433333322223333222222o',
    '.......oIDIIIIIII0444333223333332222ooooooooooo.',
    '......oIDIIIIIII04443332223333332222DDDDDDDTDD..',
    '......oIDIIIIII044443332444333333322DxOxOxOxO...',
    '......oIDIIIIII044444224433300000024DDDDDDDTwD..',
    '.....oIDIIIIII044444333433320x2222033333222222o.',
    '.....oIDIIIIII0444333333332202x221033222222211o.',
    '....oIIDIIIIIE0443333333324440x21x10022221111o..',
    '....oIDIIIIIEE043333333324443x0111x1021111ooo...',
    '....oIDIIIIEEE0333333333344334x00x0002oooo......',
    '...oIIDIIIEEEE0333333333243x4407SS7s00o.........',
    '...oIIIIIEEEEEE0333333322033x40xSsSssZo.........',
    '...oIIIIIEEEEEE033333222200043xSssssZZo.........',
    '...oIIIIEEEEEEEE0333322222010307sssZZZo.........',
    '..oIIIIEEEEEEEEEE03222322200420sssZZZZo.........',
    '..oIIIEEEEEEEEEE0302222232444300ZZZZ00o.........',
    '..oIIEEEEEEEEEEE022002222444333300002o..........',
    '..oIEEEEEEEEEEEA022210000433333322222o..........',
    '..oEEEEEEEEEEEAA022111110033333222222o..........',
    '..oEEEEEEEEEEAAAA03333222033322222211o..........',
    '..oEEEEEEEEEAAAAA03332222o3444444331o...........',
    '.oEEEEEEEEEAAAAAA03322211o3444433331o...........',
    '.oEEEEEEEEAAAAAAA02222111oo44433322o............',
    '.oEEEEEEEEAAAAAAA02221111oo43333222o............',
    '..oEEEEEoAAAAAoAA02111100oo33322221ooo..........',
    '...oEEEo.oAAAoo0000000000sS00000000SSSo.........',
    '....oEo...oAo.oSSSSSssssssSSSSSSsssssso.........',
    '.....o.....o.osssssssZZZZSsssssssZZZZZZo........',
    '..............ooooooooooooooooooooooooo.........',
  ]);
  BD('baron_crouch', [
    '................................................',
    '................................................',
    '................................................',
    '................................................',
    '................................................',
    '...................................oo...........',
    '..................................oYyo..........',
    '...........................ooooooooyGo..........',
    '..........................oyyGyyyyooYyo.........',
    '.........................oYyygGGGGgoyGo.........',
    '........................oYyyGgGggGgooo..........',
    '.......................oyGGGGggggggYyo..........',
    '......................oYYyggoo44444gg4oo........',
    '......................oYYyGo444444444333o.......',
    '......................oYYyo4444444o433333o......',
    '......................oyGg444444443oooooo3o.....',
    '......................oYYg4444444333WUUOooo.....',
    '......................oyYYg444443333UUeeo2o.....',
    '...................ooooogyYg44333333OOOo443o....',
    '............oooooooIIIIEEgYYgg33333344443333o...',
    '...........oIIIIIIIIIIEYyogggg33333444433331oo..',
    '..........oIIIIIIIIIIEEyyo333333332443333o222o..',
    '.........oIIIIIIIIIIE0000o33333332243333oTo22o..',
    '........oDIIIIIIIIIE043333o3333222234433oTw22o..',
    '.......oIDIIIIIIIIEE03332244332224ooooooooooo...',
    '......oIDIIIIIIIIEE0333222443323333333222222o...',
    '......oIDIIIIIIIE004333244433333333222222211o...',
    '......oIDIIIIIIE044442244333333332222221111o....',
    '.....oIDIIIIIIEE044444443332233333321111ooo.....',
    '.....oIDIIIIIEE0444444333322000000222ooo........',
    '....oIIDIIIIEEE04444433332224x0022022o..........',
    '....oIDIIIIEEE0444433333200444x3021022o.........',
    '....oIDIIIEEEE0444333333302043x44x0000oo........',
    '...oIIDIIEEEEE043333333330203x4400xSSssso.......',
    '...oIIIIEEEEEE0333333333302032x40xSsSssZo.......',
    '...oIIIEEEEEEE0333333333302x00470S7sssZZo.......',
    '..oIIIEEEEEEEEE0333333322022x10x0ssssZZZo.......',
    '..oIIEEEEEEEEEE033333332201111x00sssZZZZo.......',
    '..oIEEEEEEEEEEAA033322223011111700ZZZZZ0o.......',
    '..oEEEEEEEEEEAAAA0322222220000003300Z0oo........',
    '..oEEEEEEEEEAAAA03022222220444333332oo..........',
    '.oEEEEEEEEEAAAAA022002222444333333222o..........',
    '.oEEEEEEEEAAAAAA033330000443333322222o..........',
    '..oEEEEEoAAAAAoA033222211034444443322o..........',
    '...oEEEo.oAAAoo0000000000000000000000So.........',
    '....oEo...oAo.oSSSSSssssssSSSSSSsssssso.........',
    '.....o.....o.osssssssZZZZSsssssssZZZZZZo........',
    '..............ooooooooooooooooooooooooo.........',
  ]);
  BD('baron_jump', [
    '..................................oYyo..........',
    '...........................ooooooooyGo..........',
    '..........................oyyGyyyyooYyo.........',
    '.........................oYyygGGGGgoyGo.........',
    '........................oYyyGgGggGgooo..........',
    '.......................oyGGGGggggggYyo..........',
    '......................oYYyggoo44444gg4oo........',
    '......................oYYyGo444444444333o.......',
    '......................oYYyo4444444o433333o......',
    '......................oyGg444444443oooooo3o.....',
    '......................oYYg4444444333WUUOooo.....',
    '......................oyYYg444443333UUeeo2o.....',
    '.......................oYyYg44333333OOOo443o....',
    '...................ooooooYYYgg33333344443333o...',
    '............oooooooIIEEEEogggg33333444433331oo..',
    '...........oIIIIIIIEEEEYyo333333332443333o222o..',
    '..........oIIIIIIIEEE00yy433333332243333oTo22o..',
    '.........oIIIIIIIEE004443443333222234433oTw22o..',
    '.......ooIIIIIIIEE0444333343332224ooooooooooo...',
    '......oDIIIIIIIEE044433322333322333333222222o...',
    '....ooDIIIIIIIEE0444333222333333333222222211o...',
    '...oIIDIIIIIIEE0444433324443344433222221111o....',
    '..oIIIDIIIIIEEE0444442244333444332220001ooo.....',
    'ooIIIDIIIIEEEE044444333433324x334440SSSoo.......',
    'IIIIIDIIIEEEEE0444333333332243x4400SSSssso......',
    'IIIIIDIIEEEEEE0443333333322203x44xSSsSssZo......',
    'IIIIDIIEEEEEEE043333333320002x0430xssssZZo......',
    'IIIIDIEEEEEEEE0333333333302221x03xssssZZZo......',
    'IIIIDEEEEEEEEE0333333333202x1117007ssZZZZo......',
    'IIIIEEEEEEEEEEE0333333322021x10x300ZZZZZ0o......',
    'IIIEEEEEEEEEEEE033333222201100x333300Z0oo.......',
    'IEEEEEEEEEEEEE03033332222200443733322oo.........',
    'EEEEEEEEEEEEEE02203222322200333333222o..........',
    'EEEEEEEEEEEEEA02220222223223333322222o..........',
    'EEEEEEEEEEEEAA02211002222233333222221o..........',
    'EEEEEEEEEEEAA000000sZ0222223332222211oo.........',
    'EEEEEEEEEAAA0sssssZZZZooooo3222000000sso........',
    'EEEEEEEEAAAA0ssZZZZZ00o....o220SSsssssZZo.......',
    'EEEEEEEAAAAAA00000000o......ooSssssZZZZZo.......',
    'EEooEEAAAAAAAAAAAAAoo.........ossZZZZZ0o........',
    'Eo..oAAAAAAAAAAAAAAo...........oooooooo.........',
    'o....oAAAAoAAAAAAAo.............................',
    '......oAoo.oAAAAAo..............................',
    '.......o....oAAAo...............................',
    '.............oAo................................',
    '..............o.................................',
    '................................................',
    '................................................',
  ]);
  BD('baron_hurt', [
    '................................................',
    '..................................oo............',
    '.................................oYyo...........',
    '..........................ooooooooyGo...........',
    '.........................oyyGyyyyooYyo..........',
    '........................oYyygGGGGgoyGo..........',
    '.......................oYyyGgGggGgooo...........',
    '......................oyGGGGggggggYyo...........',
    '.....................oYYyggoo44444gg4oo.........',
    '.....................oYYyGo444444444333o........',
    '.....................oYYyo44444444433333o.......',
    '.....................oyGg4444444433333333o......',
    '.....................oYYg4444444333333332o......',
    '.....................oyYYg44444333o3332o2o......',
    '......................oYyYg44333333oooo443o.....',
    '...................ooooogYYgg33333344443333o....',
    '............oooooooIIIIEEgggg33333444433331oo...',
    '...........oIIIIIIIIIIEYy0333333324433333222o...',
    '..........oIIIIIIIIII00yy3333333224333332222o...',
    '.........oIIIIIIIII004443433332222333322T222o...',
    '........oDIIIIIIII044433334332222ooooooooooo....',
    '.......oIDIIIIIII0444333223333224DOxOxOxTwO.....',
    '......oIDIIIIIII044433322233333333333222222o....',
    '......oIDIIIIII0444433324443333033222222211o....',
    '......oIDIIIIII044444224433300020002221111o.....',
    '.....oIDIIIIII044444333433320x222210111ooo......',
    '.....oIDIIIIII0444333333332240x0211022o.........',
    '....oIIDIIIIIE0443333333322444x30x1102o.........',
    '....oIDIIIIIEE043333333320044x3440x000oo........',
    '....oIDIIIIEEE0333333333302033x40xSSSssso.......',
    '...oIIDIIIEEEE0333333333202x32470S7sSssZo.......',
    '...oIIIIIEEEEEE0333333322021x04x0SssssZZo.......',
    '...oIIIIEEEEEEE033333222201111x30ssssZZZo.......',
    '...oIIIEEEEEEEEE03333222220100470sssZZZZo.......',
    '..oIIIEEEEEEEEEEE03222322200443300ZZZZZ0o.......',
    '..oIIEEEEEEEEEEE0302222232444333330000oo........',
    '..oIEEEEEEEEEEEA022002222444333332222o..........',
    '..oIEEEEEEEEEEAA022210000433333322222o..........',
    '..oEEEEEEEEEEAAA033333222033333222222o..........',
    '..oEEEEEEEEEAAAAA03332222034444443311o..........',
    '.oEEEEEEEEEEAAAAA03322211o3444433331o...........',
    '.oEEEEEEEEEAAAAAA02222111o3444333221o...........',
    '.oEEEEEEEEAAAAAAA02221111oo43333222o............',
    '..oEEEEEoAAAAAoAA02111100oo33322221ooo..........',
    '...oEEEo.oAAAoo0000000000sS00000000SSSo.........',
    '....oEo...oAo.oSSSSSssssssSSSSSSsssssso.........',
    '.....o.....o.osssssssZZZZSsssssssZZZZZZo........',
    '..............ooooooooooooooooooooooooo.........',
  ]);
  BD('baron_stuck', [
    '................................................',
    '.....ooo........................................',
    '....oEEEooooooo.................................',
    '...oEEEEEEEIIIIoooo.............................',
    '..oEEEEEEEEEIIIIIIIooo..........................',
    '.oEEEEEEEEEEEIIIIIIIIIoo........................',
    '..oEEEEEEEEEEEIIIIDDDIIIooo.....................',
    '...oEEEEEEEEEEEIIIIIIDDDIIIo....................',
    '.o..oEEEEEEEEEEEIIIIIIIIDDDIo...................',
    'osooAEEEEEEEEEEEEEIIIIIIIIIDDo..................',
    'osS0AAAEEEEEEEEEEEEIIIIIIIIIIIo.................',
    'osS0AAAAEEEEEEEEEEEEIIIIIIIIIIIo................',
    'osS0AAAAAEEEEEEEEEEEEIIIIIIIIIIIo...............',
    'osS000AAAAEEEEEEEEEEEEIIIIIIIIIIo...............',
    'osS022000A0000EEEE000000IIIIIIIIo...............',
    'oss01222302223000033444400IIIIIIo...............',
    'oZs012223322223033333444440IIIIIo...............',
    'oZs0112223122203333333444440IIIIo...............',
    'oZs01122231120333333333444440IIIo...............',
    'oZs011122211022333333334444440IIIo..............',
    'oZs001112211022333333333433440IIIo..............',
    'oZoooo1122102222233333332333440IIo..............',
    '.o....oo02002232233333332333340EIo.oooooo.......',
    '........oo00222222333334422334yYEooyYyYYYo......',
    '.o........o2232222232333442233yyEoYYYGYYYyo.....',
    'oSoo......o22222000002333422344ooYyYggyyyGYo....',
    'osSSo....oo232001222022334334433gYYg44oGgGyYo...',
    'osSSooooo334420111x0442233333333gYg4444ogGyyyo..',
    'osS03343333344011x33444003333333gg444444oGGyyo..',
    'osS03344433344011023x40x03333333gg444444ogggGo..',
    'osS0333443333440x44x3xx203322333333444444gGGyo..',
    'osS02334423333473x74430203322233333444444ggGyo..',
    'oss02333423333000000402203322233333344444ggGyo..',
    'oZs022334223330ssSSx0x1033422223333334444gGGyo..',
    'oZs02233322230Zsss7Sx11033DDo222333333o44gggooo.',
    'oZs02223322220ZssssS011023xDo34443333o44gYoooyYo',
    'oZsSooo3322220ZZssSS000223ODo33444OUWo34gyoyYGyo',
    'oZsSo.o1112220ZZZsss021223xDo33344OUUo334ooGyoo.',
    'oZoo...oo1222oZZZZssoo1222ODo33344OeUo33o..oo...',
    '.o.......ooooo0ZZZZsoo1122xDo23334oeOo33o.......',
    '..............oooooo..o122ODo233334ooo3o........',
    '......................o122TDT2233342o3o.........',
    '......................o112wDo222333ooo..........',
    '.......................o12xDo22213o.............',
    '........................oo..o222oo..............',
    '.............................oooo...............',
    '................................................',
    '................................................',
  ]);

})();

/* ---- boss projectiles + re-drawn icons (replace weak originals) ---- */
(() => {
  const A = J.art;
  const P = Object.assign({}, J.ITEM_PAL, { '7': '#ff5a1e', '8': '#4a4a64', '9': '#c8c8e0', '0': '#2e2e44', x: '#ffd860', z: '#8a8aa8' });
  const D = (name, grid, ax, ay) => { A.def(name, P, grid); const d = A.defs[name]; d.ax = ax ?? Math.floor(d.w / 2); d.ay = ay ?? d.h; };
  D('e_bfire1', `
    ......oooooo....
    ...ooo7OOOUUoo..
    .oo77OOUUUYYYUo.
    o77OOUUYYWWWYYUo
    .o7OOUUYYWWWYYUo
    ..oo7OOUUUYYYUo.
    .....oo7OOUUoo..
    ........oooo....
  `);
  D('e_bfire2', `
    ................
    ....oooooooo....
    .oo777OOUUUUoo..
    o777OOUUYYYYYUo.
    .o77OUUYYWWWYYUo
    o777OOUUYYYYYUo.
    .oo777OOUUUUoo..
    ....oooooooo....
  `);
  D('e_shock1', `
    ......o..o......
    .....oxooxo.....
    ..o.oxUxxUxo.o..
    .oxoxUYWWYUxoxo.
    oxUxUYWWWWYUxUxo
    o7OOOOOOOOOOOO7o
    oooooooooooooooo
  `);
  D('e_shock2', `
    ................
    ..o..o....o..o..
    .oxooxo..oxooxo.
    oxUxxUxooxUxxUxo
    o7UYWYUxxUYWYU7o
    o7OOOOOOOOOOOO7o
    oooooooooooooooo
  `);
  // Flame Pepper — curved red chili with green stem and a little flame
  D('pu_flame', `
    ................
    ..oo.......oo...
    .oLlo.....oUo...
    .oFlLo...oUYUo..
    ..oolloo.oOUo...
    ...oRRRroo.o....
    ..oRWRrrrroo....
    ..oRWRrrrrrDoo..
    ...oRrrrrrrrDDo.
    ....oorrrrrrrDo.
    ......oorrrrDDo.
    ........oorrDo..
    ..........oDDo..
    ...........oDo..
    ............oo..
    ................
  `);
  // Rocket Boots — sneaker-boot with a nozzle and flame at the heel
  D('pu_rocket', `
    ....oooooo......
    ...oSSSSsso.....
    ...oSrrrsso.....
    ...oSrWrsso.....
    ...oSrrrssooo...
    ..ooSSSSsssUUoo.
    .ozoSSSSsssUUUUo
    oZzoSSSSSSsssssO
    oZzoooooooooooo.
    .ooxUo..........
    ..oxUxo.........
    ...oUo..........
    ...o7o..........
    ....o...........
    ................
    ................
  `);
  // Dash Scarf — flowing magenta scarf with speed lines
  D('pu_dash', `
    ................
    ......oooooo....
    ....ooPPPPPPoo..
    ...oPPppppppPPo.
    ..oPpoooooooppo.
    .oPpo......opPo.
    .oPo.oo....oPo..
    .ooo.oPoo..oPo..
    .....oPPPoopPo..
    W....opppPPPo...
    WW...oqoppPpo...
    .....oqqopppo...
    W....oo.oqqqo...
    WW.......oqo....
    ..........o.....
    ................
  `);
  // Puffcannon — iron barrel (pointing right) with angry eyes, on a wheeled wooden cart
  D('cannon', `
    ................
    ...........oooo.
    ..ooooooooo9zz8o
    .o99999zzzo9z00o
    .o9SSzzzzzo9z00o
    .o9WWozWWoo9z00o
    .o9Weo9eWzo9z00o
    .o8zzzzzzzo9zz8o
    ..ooooooooooooo.
    ...okkkkkkkko...
    ..oktkkkkkkkKo..
    ..ooooKKKKoooo..
    .o9zzo.oo.o9zzo.
    .oz00o....oz00o.
    ..ooo......ooo..
    ................
  `);
})();
