(() => {
  'use strict';
  /* Enemy set B: castle/lava, snow, beach/sea, sky/factory, desert. Hand-authored pixel grids.
     Every sprite faces RIGHT and is anchored bottom-centre on the enemy hitbox (icicles: top-centre).
     Light comes from the top-left; ramps are hue-shifted; outlines are coloured where the form is lit.
     Numbered frames (e_x1, e_x2, ...) are picked up automatically as the animation cycle. */
  const A = J.art;
  const P = Object.assign({}, J.ITEM_PAL, {
    // magma crust
    '1': '#3d1424', '2': '#6e2430',
    // shade (indigo cloak)
    '3': '#b9b0ff', '4': '#7f6ae6', '5': '#4c3aa8', '6': '#2b1f6b',
    // penguin
    '7': '#283258', '8': '#45588f',
    // storm cloud
    '9': '#3a3a5e', '0': '#8d92b8',
    // sand
    x: '#f6e2aa', z: '#dcb672', u: '#b08650', j: '#77553a',
    // jelly
    f: '#ffd8f2', i: '#c86ad8',
    // deep ember outline
    Q: '#5a1020',
  });
  const D = (name, grid, ax, ay, pal) => {
    A.def(name, pal || P, grid);
    const d = A.defs[name];
    d.ax = ax ?? Math.floor(d.w / 2);
    d.ay = ay ?? d.h;
  };
  const R = (s) => s.trim().split('\n').map((r) => r.trim());

  // ================= CASTLE / LAVA =================
  // Grumble Guard: upright beetle soldier under a kettle helmet, eyes glaring from the brim's shadow
  const guardTop = R(`
    ...............o..
    ..............oWo.
    .............oWSso
    .............oSsZo
    .....oooooo...oZo.
    ...ooSSSSssoo.oto.
    ..oSWWSSsssZZooto.
    .oSWSSSsssssZZoto.
    oSSsssssssZZZZoto.
    .oooZZZZZZZooooto.
    ...oAAAAAAAAo.oto.
    ...oAYAAAAAYo.oto.
    ...oAYYYAYYYo.oto.
    ....oETEETEo..oto.
    ...oooooooooo.oto.
    ..oJJIEoTHHoEEIIIo
    .oIJIIEoHHhoAEEEEo
    .oIIIEEoTHhooooto.
    .oIIEEAoHHho..oto.
    .oIEEAAoTHho..oto.
    ..oEAAAoHhao..oto.
    ...ooooooooo..oto.
  `);
  D('e_guard1', [...guardTop,
    '....oAo.oEo...oto.',
    '...oAo...oEo..oto.',
    '..oAAo...oEEo..o..',
    '..oooo...oooo.....',
  ]);
  D('e_guard2', [...guardTop,
    '.....oAoEo....oto.',
    '....oAooEo....oto.',
    '....oAAoEo....oto.',
    '....ooooEEo....o..',
    '.......oooo.......',
  ]);
  D('e_guard3', [...guardTop,
    '....oEo.oAo...oto.',
    '...oEo...oAo..oto.',
    '..oEEo...oAAo..o..',
    '..oooo...oooo.....',
  ]);
  D('e_guard4', [...guardTop,
    '.....oAoEo....oto.',
    '.....oAooEo...oto.',
    '.....oAooEEo..oto.',
    '....oAAoooo....o..',
    '....oooo..........',
  ]);
  // helmetless set: the guard's kettle hat is knocked off by the first stomp
  const guardBare = [...R(`
    ...............o..
    ..............oWo.
    .............oWSso
    .............oSsZo
    ..oo....oo....oZo.
    ...oo...o.....oto.
    ....o..o......oto.
    ....ooooooo...oto.
    ...oEJJIIIEo..oto.
    ...oEIIIIEEAo.oto.
  `), ...guardTop.slice(10)];
  [1, 2, 3, 4].forEach((k) => { const full = A.defs['e_guard' + k].rows; D('e_guard_bare' + k, [...guardBare, ...full.slice(guardTop.length)]); });
  D('e_guard_flat', `
    ......oooooo......
    ....ooSWSSssoo....
    ..ooSWSSsssssZoo..
    .oSSSssssssZZZZZo.
    oZZZZZZZZZZZZZZZZo
    .oooEAYAAYAEoooo..
    oEAoooooooooooAEo.
    oooo..........ooo.
  `);

  // Flame Wisp: a mischievous teardrop of fire; the tongue licks left to right over six frames
  const wispBody = R(`
    ..QOyYYYyOrQ..
    .QOyYYYYYyOrQ.
    QOyYYYYYYYyOrQ
    QOyYYeYYYYeyOQ
    QOyYYeeYYeeyOQ
    QOyYWWWDDWWyOQ
    QryYWWWWWWWyOQ
    .QryYWWWWYyOQ.
    ..QQryyyyOQQ..
    ....QQQQQQ....
  `);
  const wispTips = [R(`
    ..............
    ....Q.........
    ...QOQ....Q...
    ...QyOQ..QOQ..
    ...QyYOQ..Q...
    ..QOyYyOrQ....
  `), R(`
    .....Q........
    ....QOQ.......
    ....QyOQ......
    ...QOyYOQ.....
    ...QyYYOQ.....
    ..QOyYYyOrQ...
  `), R(`
    ......Q.......
    .....QOQ......
    .....QyOQ.....
    ....QOyYOQ....
    ...QOyYYOQ....
    ..QOyYYYyOQ...
  `), R(`
    ........Q.....
    .......QOQ....
    ......QyOQ....
    .....QyYOQ....
    ...QQOyYyOQ...
    ..QOyYYYyOrQ..
  `), R(`
    ..............
    ..Q......Q....
    .QOQ....QOQ...
    ..Q....QyOQ...
    ...QQ.QyYOQ...
    ..QOyQOyYyOrQ.
  `), R(`
    ..............
    .........Q....
    ....Q...QOQ...
    ...QOQ.QyOQ...
    ...QyOQOyYQ...
    ..QOyYOyYyOQ..
  `)];
  wispTips.forEach((t, i) => D('e_wisp' + (i + 1), [...t, ...wispBody]));

  // Fire Imp: horned little devil with slit eyes, a fanged grin and an arrow tail
  const impHead = R(`
    ..o.......o...
    .oTo.....oTo..
    .oUGo...oUGo..
    ..oGUoooUGo...
    ..oRRRRrrrro..
    .oRorrrrrroDo.
    .oRroorroorDo.
    .oRrYerrYerDo.
    .orrYerrYerDo.
    .orrrrrrrrrDo.
    ..orWeeeeWDo..
    ...oorrrDoo...
  `);
  D('e_imp1', [...impHead,
    '.o..oRnnrDo.o.',
    'oDo.oRnnrDooro',
    '.oD.orrnrDDo..',
    '..oDoorDoDo...',
    '...oooDo.oDo..',
    '.....ooo.ooo..',
  ]);
  D('e_imp2', ['..............', ...impHead,
    'oo..oRnnrDo.o.',
    'oDo.oRnnrDooro',
    '.oDDorrnrDDo..',
    '..ooooDoDo....',
    '....oDooDo....',
  ].slice(0));
  D('e_imp3', [...impHead,
    '....oRnnrDo.o.',
    'oo..oRnnrDooro',
    'oDooorrnrDDo..',
    '.oDDooDorDo...',
    '..oooDo.oDo...',
    '....ooo.ooo...',
  ]);
  D('e_imp4', ['..............', ...impHead,
    '....oRnnrDo.o.',
    '.oo.oRnnrDooro',
    'oDDoorrnrDDo..',
    '.oooooDoDo....',
    '....oDooDo....',
  ]);
  D('e_imp_throw', [
    '..o.......oQo.',
    '.oTo.....oQOQ.',
    '.oUGo...oQOYOQ',
    '..oGUoooUQOYOQ',
    '..oRRRRrrroQo.',
    '.oRorrrrrrooo.',
    '.oRroorroorro.',
    '.oRrYerrYeoro.',
    '.orrYerrYeoDo.',
    '.orrrrrrrroDo.',
    '..orWeeeWWDo..',
    '...ooWeeWooo..',
    '.o..oRnnrDDo..',
    'oDo.oRnnrDo...',
    '.oD.orrnrDo...',
    '..oDoorDoDo...',
    '...oooDo.oDo..',
    '.....ooo.ooo..',
  ]);

  // Magma Blob: molten drop that leaps out of the lava, crust cracking as it stretches
  D('e_magma1', `
    .....oooo.....
    ...ooYYyyoo...
    ..oYWWYyy22o..
    .oYWDYyyD221o.
    .oYWYDyDOOOro.
    oYYyeWyyeWOrro
    oYyyeeyyeeOrDo
    oyyyyyDDyOOrDo
    oyyOOyyyOOrr2o
    oyOO2OOOOr2r2o
    .oOr22rrr2212o
    .or2r212r221o.
    ..o12o21o21o..
    ...oo.oo.oo...
  `);
  D('e_magma2', `
    .....oooo.....
    ....oYYyyo....
    ...oYWWYy2o...
    ..oYDYyyD21o..
    ..oYWDyDyOOo..
    .oYYeWyyeWOro.
    .oYyeeyyeeOro.
    .oyyyyDDyOOro.
    .oyyOyyyOOrDo.
    .oyOO2OOOr2Do.
    .oyOr22rr222o.
    ..oOr2r2r21o..
    ..o2o12o22o...
    ..oo.oo.o1o...
    .........o....
  `);
  D('e_magma3', `
    .....oooo.....
    ...ooYYyyoo...
    ..oYWWYyy22o..
    .oYWDYyyD221o.
    .oYWYDyDOOOro.
    oYYyeWyyeWOrro
    oYyyeeyyeeOrDo
    oyyyyyDDyOOrDo
    oyyOOyyyOOrr2o
    oyO2OOOOOrr22o
    .oO22rOrr2r12o
    .oo2r2o2r21oo.
    ..o1o.o12oo...
    ..oo...oo.....
  `);
  D('e_magma4', `
    ....oooooo....
    ..ooYYYyyyoo..
    .oYWWWYyy222o.
    oYWDYYyDyO21ro
    oYYyDWyDeWOrro
    oYyyeeyyeeOrDo
    oyyyyyDDyOOrDo
    oyyOOyyyOOrr2o
    oyO2OOOOOr2r2o
    .oOr22rrr2212o
    .o2r2112r221o.
    ..o1oo21oo1o..
    ...o..oo..o...
  `);

  // Shade: hooded indigo ghost; lantern eyes, a reaching claw and a tattered hem that curls as it drifts
  const shadeTop = R(`
    .....ooo........
    ....o334oooo....
    ...o334444455o..
    .o334444444555o.
    .o344oooooo4555o
    o3444o666666o55o
    o3444o6YW6YWo55o
    o3444o6Yy6Yyo55o
    o34444o6666o555o
    o344444oooo5555o
  `);
  D('e_shade1', [...shadeTop,
    '.o4444445555o33o',
    '.o444445555ooo..',
    '..o44455556o....',
    '..o4455566o.....',
    '.o45o5566o......',
    '.oo.o566o.......',
    '....ooo.........',
  ]);
  D('e_shade2', [...shadeTop,
    '.o444444555o33o.',
    '.o444445555oo...',
    '..o44455556o....',
    '...o4455566o....',
    '..o4o555566o....',
    '..oo.o5566o.....',
    '......oooo......',
  ]);
  D('e_shade3', [...shadeTop,
    '.o4444445555o33o',
    '.o444445555ooo..',
    '..o44455556o....',
    '...o4455566o....',
    '....o455566o....',
    '...o4o5556o.....',
    '...oo.oooo......',
  ]);
  D('e_shade4', [...shadeTop,
    '.o44444455555o33',
    '.o444445555oooo.',
    '..o44455556o....',
    '..o44555566o....',
    '..o4o555566o....',
    '..oo.o5566o.....',
    '......oooo......',
  ]);

  // ================= SNOW =================
  // Penguin: waddles with a red scarf trailing behind, then belly-slides at Jamie
  const sh = (r, k) => (k > 0 ? '.'.repeat(k) + r.slice(0, r.length - k) : k < 0 ? r.slice(-k) + '.'.repeat(-k) : r);
  const pengHead = R(`
    ....oooooo....
    ...o887777o...
    ..o88777777o..
    .o8777WW7WWo..
    .o8777We7Weo..
    .o77777WWyyyo.
    ..orRrrrroGGo.
  `);
  const pengBody = (scarf) => [
    scarf ? 'oo.rRrDDrrDoo.'.replace('oo.r', '.orr') : '.orRrDDrrDoo..',
    scarf ? 'orRDo7WWWWwo..' : 'orRDo7WWWWwo..',
    scarf ? 'oDDo87WWWWWwo.' : '.oDo87WWWWWwo.',
    scarf ? '.oo877WWWWWwo.' : '.oDo877WWWWwo.',
    scarf ? '..o877WWWWwwo.' : '..oo877WWWwwo.',
    '..o7777WWwwso.',
    '...o777wwsso..',
  ];
  const pengFeet = [['...oyGo.oyGo..', '...oooo.oooo..'], ['...ooo..oyGo..', '........oooo..'], ['...oyGo.ooo...', '...oooo.......']];
  const peng = (tilt, scarf, feet) => [...pengHead.map((r) => sh(r, tilt)), ...pengBody(scarf), ...pengFeet[feet]];
  D('e_penguin1', peng(0, 1, 0));
  D('e_penguin2', peng(1, 0, 1));
  D('e_penguin3', peng(0, 0, 0));
  D('e_penguin4', peng(-1, 1, 2));
  D('e_penguin_slide', `
    ....................
    ..........oooooo....
    .oo...oooo887777oo..
    orRoooo8877777WW7Wo.
    .orRrr8777777WWeWeo.
    ..oDrr77777WWWWWyyyo
    ooo7777WWWWWWWWWoGGo
    oyGo77WWWWWWWWwwooo.
    .oooooowwwwwwsso....
    .......oooooooo.....
  `);

  // Yetling: shaggy little snow yeti with a heavy brow and an underbite; lobs snowballs overhand
  const yetiHead = R(`
    ......oo..oo......
    .....oWWooWWo.....
    ...ooWWWWWWWWoo...
    ..oWWWWWWWWWWCCo..
    ..oWWCooooooCCCo..
    .oWWCodccccccoCco.
    .oWCodooccoocdoco.
    .oWCodWeccWecdoco.
    .oWCodccccccddoco.
    .oWCCodWdWdWdoCco.
    oWWCCCooooooCCCcco
    oWWWCccccccccCCcco
    oWWCWCCCWCCcCCccco
  `);
  D('e_yeti1', [...yetiHead,
    'oWCCoWCCcCCWCcoCco',
    'oWCcoCWCCCcCccoCco',
    'oddcoCCcCCCcccoddo',
    '.ooooCCCcccccoooo.',
    '...ocCCco.occcdo..',
    '..oCWWCdo.oCWWCdo.',
    '..ooooooo.ooooooo.',
  ]);
  D('e_yeti2', ['..................', ...yetiHead,
    'oWCCoWCCcCCWCcoCco',
    'oWCcoCWCCCCCCcoddo',
    'oWCcoCCCCCCCccoooo',
    'oddoocCCcccccco...',
    '.oooCWWCdoCWWCdo..',
    '...oooooooooooo...',
  ]);
  D('e_yeti3', [...yetiHead,
    'oWCCoWCCcCCWCcoCco',
    'oWCcoCWCCCcCccoCco',
    'oddcoCCcCCCcccoddo',
    '.ooooCCCcccccoooo.',
    '...ocCCco.occcdo..',
    '..oCWWCdo.oCWWCdo.',
    '..ooooooo.ooooooo.',
  ]);
  D('e_yeti4', ['..................', ...yetiHead,
    'oWCCoWCCcCCWCcoCco',
    'oddcoCWCCCCCCcoCco',
    'ooooCCCCCCCCccoCco',
    '...ocCCCccccccoddo',
    '..oCWWCdoCWWCdooo.',
    '..oooooooooooo....',
  ]);
  D('e_yeti_throw', `
    ......oooooo......
    .oo.oWWWWCCco.oo..
    oWCooWWWCCCcooCco.
    oWCcoWCCCCccdoCCco
    oWWCooCCccddooCCco
    oWWCWWooooooWCCcco
    .oWWWWWWWWWWWCCco.
    .oWWCooooooooCCco.
    .oWCodccccccdoCco.
    .oWCodooccoocdoco.
    .oWCodWeccWecdoco.
    .oWCodccccccddoco.
    .oWCCodWdWdWdoCco.
    .oWCCCooooooCCCco.
    .oWCWCCCWCCCCccco.
    ..oCCWCCCCCCCcco..
    ..ocCCCCCccccddo..
    ...ocCCco.occcdo..
    ..oCWWCdo.oCWWCdo.
    ..ooooooo.ooooooo.
  `);
  D('e_snowball', `
    ..oooo..
    .oWWWCo.
    oWWWCCco
    oWWCCCco
    oWCCCcdo
    oCCccddo
    .occddo.
    ..oooo..
  `);

  // Icicle: hangs from the ceiling (anchor top-centre); wakes up, cracks and glares before it drops
  D('e_icicle', `
    oooooooooo
    oCWWCCccdo
    .oCWCccdo.
    .oCWCccdo.
    .oCWCccdo.
    .oCWCccdo.
    ..oWCcdo..
    ..oWCcdo..
    ..oCCcdo..
    ...oCdo...
    ...oWdo...
    ...oCdo...
    ....oo....
    ....oo....
  `, 5, 0);
  D('e_icicle_shake', `
    oooooooooo
    oCWoCCcodo
    .oCWoccdo.
    .ooCCcooo.
    .oeWCceWo.
    .oCWCccdo.
    ..oWeedo..
    ..oWCcdo..
    ..oCCcdo..
    ...oCdo...
    ...oWdo...
    ...oCdo...
    ....oo....
    ....oo....
  `, 5, 0);

  // overlay a block onto a copy of rows at (x, y); '_' in the block is transparent
  const ov = (rows, x, y, block) => {
    const g = rows.map((r) => r.split(''));
    block.forEach((br, j) => { for (let k = 0; k < br.length; k++) if (br[k] !== '_' && g[y + j] && x + k >= 0 && x + k < g[y + j].length) g[y + j][x + k] = br[k]; });
    return g.map((r) => r.join(''));
  };

  // ================= BEACH / SEA =================
  // Snapjaw Crab: scuttles sideways on tiptoe; frames 3-4 are the claws-up snap it does when it stops
  D('e_crab1', `
    .oo.o............o.oo.
    oRRoRo.ooo.ooo..oRoRro
    oRrrrooWWeoWWeo.orrrDo
    oRrrDooWWeoWWeo.orrDDo
    .orDo...o...o....oDDo.
    ..oro.oooRooRoooo.oDo.
    ..oDooRRRRRRrrrrDooDo.
    ...oRRWRrrrrrrrrrDo...
    ...oRrrrroorrrrrDDo...
    ..ooDrrrrrrrrrDDDDoo..
    .oDo.oooooooooooo.oDo.
    oDo.oDo........oDo.oDo
    oo..oo..........oo..oo
  `);
  D('e_crab2', `
    .ooo..............ooo.
    oRRRo..ooo.ooo...oRrro
    oRrrrooWWeoWWeo.orrrDo
    oRrrDooWWeoWWeo.orrDDo
    .orDo...o...o....oDDo.
    ..oro.oooRooRoooo.oDo.
    ..oDooRRRRRRrrrrDooDo.
    ...oRRWRrrrrrrrrrDo...
    ...oRrrrroorrrrrDDo...
    ..ooDrrrrrrrrrDDDDoo..
    ..oDooooooooooooooDo..
    ..oDooDo......oDooDo..
    ..oo..oo......oo..oo..
  `);
  D('e_crab3', `
    .oo.o............o.oo.
    oRRoRo..........oRoRro
    oRrrro.ooo.ooo..orrrDo
    oRrrDooWWeoWWeo.orrDDo
    .orDo.oWWeoWWeo..oDDo.
    .oro....o...o.....oDo.
    .oro..oooRooRoooo.oDo.
    .oDoooRRRRRRrrrrDooDo.
    ..ooRRWRrrrrrrrrrDoo..
    ...oRrrrreeerrrrDDo...
    ..ooDrrrrrrrrrDDDDoo..
    .oDo.oooooooooooo.oDo.
    oDo.oDo........oDo.oDo
    oo..oo..........oo..oo
  `);
  D('e_crab4', `
    .ooo..............ooo.
    oRRRo............oRrro
    oRrrro.ooo.ooo..orrrDo
    oRrrDooWWeoWWeo.orrDDo
    .orDo.oWWeoWWeo..oDDo.
    .oro....o...o.....oDo.
    .oro..oooRooRoooo.oDo.
    .oDoooRRRRRRrrrrDooDo.
    ..ooRRWRrrrrrrrrrDoo..
    ...oRrrrreeerrrrDDo...
    ..ooDrrrrrrrrrDDDDoo..
    .oDo.oooooooooooo.oDo.
    oDo.oDo........oDo.oDo
    oo..oo..........oo..oo
  `);

  // Puffer fish: chubby and smug while it leaps; tail and fin flutter, then it balloons into a spike ball
  const pufferBase = R(`
    ......oooooo....
    ....ooyYYyyyoo..
    .oo.oyYYyyGyyyo.
    oGGooyYyyyyWWWyo
    oGyGoyyyGyyWWeyo
    .oGyyyyyyyyWWeyo
    oGyGoyyGGyyyyyRo
    oGGooTyyGyyyTTo.
    .oo.oTTTTTTTTo..
    ....ooTTTTToo...
    ......ooooo.....
  `);
  const tailB = ['....', '.oo.', 'oGGo', '.oGy', 'oGGo', '.oo.', '....'];
  const tailC = ['....', '....', '.oo.', 'oGGy', '.oo.', '....', '....'];
  const finUp = ['GG', 'yy'], finDown = ['yy', 'GG'];
  D('e_puffer1', pufferBase);
  D('e_puffer2', ov(ov(pufferBase, 0, 2, tailB), 7, 6, finDown));
  D('e_puffer3', ov(pufferBase, 0, 2, tailC));
  D('e_puffer4', ov(ov(pufferBase, 0, 2, tailB), 7, 5, finUp));
  {
    // the inflated ball is lathed in code so the sphere shading stays clean, then given a face by hand
    const N = 22, c = 10.5, g = Array.from({ length: N }, () => Array(N).fill('.'));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - c, dy = y - c, r = Math.hypot(dx, dy);
      if (r > 8.2) continue;
      if (r > 7.2) { g[y][x] = 'o'; continue; }
      const l = (-dx * 0.6 - dy * 0.8) / 7.2; // light from the top-left
      let ch = l > 0.62 ? 'Y' : l > -0.25 ? 'y' : 'G';
      if (dy > 1.5 + Math.abs(dx) * 0.12) ch = l > -0.55 ? 'T' : 'U';
      g[y][x] = ch;
    }
    for (let k = 0; k < 12; k++) { // spikes: cream thorn with a dark tip
      const a = (k / 12) * Math.PI * 2 + 0.26;
      const at = (r) => [Math.round(c + Math.cos(a) * r), Math.round(c + Math.sin(a) * r)];
      const [tx, ty] = at(10), [mx, my] = at(9), [bx, by] = at(8);
      if (g[ty] && tx >= 0 && tx < N) g[ty][tx] = 'o';
      g[my][mx] = 'T'; g[by][bx] = 'T';
    }
    const face = R(`
      _ooo_ooo_
      oWWWoWWWo
      oWWeoWWeo
      oWWWoWWWo
      _ooo_ooo_
      _________
      O__ooo___
      ___oRo___
      ____o____
    `);
    D('e_puffer_big', ov(g.map((r) => r.join('')), 8, 5, face));
  }

  // Seagull: grumpy brow, black wing tips; a four-beat flap (up, level, down, level)
  const gullBody = R(`
    ......................
    ......................
    ......................
    ......................
    ......................
    ..............ooooo...
    ......oooooooowWWWWo..
    .oooooswWWWWWWWWooWoo.
    oZsssswWWWWWWWWWWeWyyo
    .ooooswwWWWWWWWWWWoGGo
    .....ooswwwwwwwWWo.oo.
    .......oooooooooo.....
    ......................
    ......................
    ......................
  `);
  D('e_gull1', ov(gullBody, 0, 0, R(`
    ____ooo
    ___oeeso
    ___oesSso
    ____osSSso
    _____osSSsoo
    ______osSSSso
    ______oosSSSso
    _______wosssoW
  `)));
  D('e_gull2', ov(gullBody, 0, 4, R(`
    ___oooooo
    __oeessSSoooo
    ___ooosSSSSsso
    ______oossssoW
  `)));
  D('e_gull3', ov(gullBody, 0, 8, R(`
    ________osssoW
    ________osSSso
    _______osSSSso
    ______osSSsoo
    _____oeSsoo
    _____oeeo
    ______oo
  `)));
  D('e_gull4', ov(gullBody, 0, 6, R(`
    ________ooooo_
    ____ooooSSSsso
    __ooessSSSssoW
    ___oooooooooW_
  `)));

  // Jellyfish: drowsy glassy bell; frame 2 is the squeezed push, frame 3 the in-between
  D('e_jelly1', `
    ....oooooo....
    ..ooPPPPPPoo..
    .oPffPPPPPPpo.
    .oPfPPPPPPPpo.
    oPfPPPPPPPPppo
    oPPPeePPPeePpo
    oPPPPPPqPPPppo
    oppPPPPPPPpppo
    .oqpqpqpqpqqo.
    ..oio.oio.oio.
    ..oio.oio.oio.
    ...oio.oiooio.
    ...oio..oioio.
    ..oio..oio.oio
    ..oio..oio.oio
    ...oio..oio.o.
    ...oio..oio...
    ....o....o....
  `);
  D('e_jelly2', `
    ..............
    ..............
    ..oooooooooo..
    .oPffPPPPPPpo.
    oPfPPPPPPPPppo
    oPPeeePPeeePpo
    oPPPPPqqPPPppo
    .oqpqpqpqpqqo.
    ...oio.oioio..
    ...oio.oioio..
    ....oiooiio...
    ....oiooioio..
    ....oiooio.o..
    ....oiooio....
    ....oiooio....
    .....oioio....
    .....oioio....
    ......o.o.....
  `);
  D('e_jelly3', `
    ..............
    ...oooooooo...
    ..oPPPPPPPPo..
    .oPffPPPPPPpo.
    oPfPPPPPPPPppo
    oPPPeePPPeePpo
    oPPPPPPqPPPppo
    oppPPPPPPPpppo
    .oqpqpqpqpqqo.
    ..oio.oio.oio.
    ...oio.oiooio.
    ...oio.oioio..
    ....oio.oioio.
    ....oio.oio.o.
    ...oio..oio...
    ...oio.oio....
    ....o..oio....
    ........o.....
  `);

  // ================= SKY / FACTORY =================
  // Nimbo: grumpy storm cloud glowering down at Jamie; frame 2 is the lit-from-within flash before a bolt
  const nimbo = R(`
    ............oooooo............
    ..........ooSSSSS0oo..........
    ....oooo.oSSSS000000o.oooo....
    ...oSSS0ooSS000000000oS000o...
    ..oSS0000000000000000000000o..
    .oSS000000000000000000000009o.
    oS000oooo00000000oooo0000099o.
    oS0000WWeoo0000ooWWe000000999o
    o00000WWe00000000WWe000009999o
    o9000000000ooooo000000009999o.
    .o99000000o00000o00000999999o.
    .o9999000000000000009999999o..
    ..oo99999999999999999999ooo...
    ....oo999oo99999oo9999oo......
    ......ooo..ooooo..oooo........
  `);
  D('e_nimbo1', nimbo);
  D('e_nimbo3', ov(ov(nimbo, 6, 7, ['WeW', 'WeW']), 17, 7, ['WeW', 'WeW']));
  D('e_nimbo2', ov(nimbo.map((r) => r.replace(/S/g, 'W').replace(/0/g, 'Y').replace(/9/g, 'y')), 10, 9, ['_ooooo_', 'oeeeeeo', '_ooooo_']));

  // Gearbot: wind-up tin robot; the key turns on its back and the antenna bobbles as it marches
  const gearBase = R(`
    .........oo.....
    ........oRro....
    .........oo.....
    .....ooooZooo...
    ....oSSSSSSSso..
    ....oSsoooooZo..
    ....oSoRWrreoo..
    ....oSorrrDeoo..
    ....oSsoooooZo..
    ....osssssZZZo..
    .oo..oooooooo...
    oyYo.oSSSSSsZo..
    oy.yooSyyGssZoo.
    oyyo.oSsssssZoZo
    .oo..oZZZZZZZoo.
    ....oZo...oZo...
    ...oSZo...oSSZo.
    ...oooo...ooooo.
  `);
  const keyEdge = ['.o..', 'oYo.', 'oyoo', 'oyo.', '.o..'];
  D('e_gearbot1', gearBase);
  D('e_gearbot2', ov(ov(ov(gearBase, 0, 10, keyEdge), 0, 15, ['.....oZo.oZo....', '.....oZo.oSZo...', '....oSZo.oooo...']), 8, 0, ['.oo.', 'oRro', '.oo.']));
  D('e_gearbot3', ov(gearBase, 0, 15, ['....oZo...oZo...', '..oSSZo...oSZo..', '..ooooo...oooo..']));
  D('e_gearbot4', ov(ov(ov(gearBase, 0, 10, keyEdge), 0, 15, ['.....oZo.oZo....', '....oSZo.oZo....', '....oooooSSZo...']), 8, 0, ['..oo', '.oRr', '..oo']));
  D('e_gearbot_flat', `
    .o............o.
    oyo..oo......oZo
    .oyooRroooo...o.
    ..ooSSSSSSSsoo..
    .oSSoeoeossssZo.
    oSSSeoeossyGsZZo
    oZZZZZZZZZZZZZZo
    .oooooooooooooo.
  `);

  // Zap: a crackling spark with a mean little face; the bolts jump between four shapes
  D('e_zap1', `
    .....oo.....
    .o..oBWo..o.
    oBo.oWWo.oBo
    .oWooYYooWo.
    ..oYYWWYYo..
    .oYWeWWeWYo.
    .oYWWWWWWYo.
    ..oYYWWYYo..
    .oWooYYooWo.
    oBo.oWWo.oBo
    .o..oWBo..o.
    .....oo.....
  `);
  D('e_zap2', `
    ............
    ....o..o....
    .oo.oBBo.oo.
    .oBWoYYoWBo.
    ..oWYWWYWo..
    .ooYeWWeYoo.
    oBWYWWWWYWBo
    .ooYYWWYYoo.
    ..oWoYYoWo..
    .oBo.oo.oBo.
    .oo......oo.
    ............
  `);
  D('e_zap3', `
    ....oo......
    ....oBo..oo.
    .oo.oWWooBo.
    oBWooYYoWo..
    .ooYYWWYYo..
    ..oYeWWeWYoo
    ooYWWWWWWWBo
    oBWYYWWYYoo.
    .oo.oYYo....
    ...oWWo.oo..
    ...oBo......
    ....oo......
  `);
  D('e_zap4', `
    ............
    .oo......oo.
    .oBo.oo.oBo.
    ..oWoYYoWo..
    .ooYYWWYYoo.
    oBWYeWWeYWBo
    .ooYWWWWYoo.
    ..oWYWWYWo..
    .oBWoYYoWBo.
    .oo.oBBo.oo.
    ....o..o....
    ............
  `);

  // ================= DESERT HAZARD =================
  // Dust Devil: a squinting funnel of sand. Lathed in code so its bands spin smoothly over six frames.
  for (let f = 0; f < 6; f++) {
    const W = 18, H = 24, g = Array.from({ length: H }, () => Array(W).fill('.'));
    for (let y = 0; y < H; y++) {
      const t = y / (H - 1);
      const hw = 8.4 - 6.6 * Math.pow(t, 0.75);
      const cx = 8.5 + Math.sin(y * 0.5 - f * Math.PI / 3) * 1.3 * Math.min(1, t * 2.5);
      const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
        if (x === x0 || x === x1 || y === 0) { g[y][x] = x === x0 && y > 0 && y < H - 2 ? 'j' : 'o'; continue; }
        const u = J.clamp((x - cx) / hw, -1, 1);
        const sAng = Math.asin(u) / Math.PI * 5 + y * 0.42 + f * 0.5;
        let b = ((Math.floor(sAng) % 3) + 3) % 3; // 0 light, 1 mid, 2 dark
        if (u > 0.5) b = Math.min(3, b + 1); else if (u < -0.55) b = Math.max(0, b - 1);
        g[y][x] = 'xzuj'[b];
      }
    }
    g[H - 1] = g[H - 1].map((c) => (c === '.' ? '.' : 'o'));
    D('e_devil' + (f + 1), ov(g.map((r) => r.join('')), 4, 6, ['oo______oo', '_ooo__ooo_', '_jWWe_jWWe', '_jWWe_jWWe']));
  }
})();
