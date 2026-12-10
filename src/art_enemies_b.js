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
  // overlay a block onto a copy of rows at (x, y); '_' in the block is transparent
  const ov = (rows, x, y, block) => {
    const g = rows.map((r) => r.split(''));
    block.forEach((br, j) => { for (let k = 0; k < br.length; k++) if (br[k] !== '_' && g[y + j] && x + k >= 0 && x + k < g[y + j].length) g[y + j][x + k] = br[k]; });
    return g.map((r) => r.join(''));
  };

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
  // walk: contact (both feet down, body low) / passing (body 1 px up, the swinging foot lifted 2 px),
  // with the hand and the arrow tail swinging against each other
  const impLegs = [
    ['...oDo..orDo..', '..oDDo..orrDo.', '..oooo..ooooo.'],                    // contact: far leg back
    ['....oDDoorDo..', '....ooooorDo..', '........orrDo.', '........ooooo.'],  // passing: far foot lifted
    ['...orDo.oDo...', '..orrDo.oDDo..', '..ooooo.oooo..'],                    // contact: near leg back
    ['....orrooDDo..', '....oooooDDo..', '........oDDDo.', '........ooooo.'],  // passing: near foot lifted
  ];
  for (let i = 0; i < 4; i++) {
    const pass = i % 2, hy = pass ? 1 : 2, ty = hy + 12; // head row, torso row
    let g = Array.from({ length: 19 }, () => '..............');
    g = ov(g, 0, hy, impHead);
    g = ov(g, 4, ty, ['oRnnrDo', 'orrnrDo']);
    g = ov(g, 0, ty + 2, impLegs[i]);
    const sw = [0, 1, 0, -1][i];
    g = ov(g, 0, ty - 1 + sw, ['_o__', 'oDo_', '_oD_', '__oD']); // arrow tail (dips as the hand rises)
    g = ov(g, 11, ty - 1 - sw, ['_o_', 'oro', '_o_']);          // hand
    D('e_imp' + (i + 1), g);
  }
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

  // Magma Blob: a furious molten ball that leaps out of the lava; it stretches as it rises, squashes at the top,
  // and cooling crust drips off its underside (the game flips it upside down on the way back down)
  const mBody = R(`
    .....oooo.....
    ...ooYYYyyoo..
    ..oYWWYYyyyOo.
    .oYWWYYyyyyOOo
    .oYWYyyyyyyOro
    oYYYyyyyyyOOro
    oYYyyyyyyyOrro
    oYyyyyyyyOOrDo
    oyyyyyyyOOrrDo
    oyyyOOOOOrrDDo
    .oOOrrOrrrDD2o
    .o2rr22rrD22o.
    ..o1o2r2o12o..
    ...o.o1o.oo...
  `);
  const mFace = ['o_____o__', 'ooo__ooo_', 'oWeo_oWeo', '_oo___oo_', '_________', '_ooooooo_', '_oDTDTDo_', '__ooooo__'];
  D('e_magma1', ov(mBody, 3, 3, mFace));
  D('e_magma2', ov(R(`
    .....oooo.....
    ....oYYYyo....
    ...oYWWYyyo...
    ..oYWWYyyyOo..
    ..oYWYyyyyOo..
    .oYYYyyyyyOro.
    .oYYyyyyyyOro.
    .oYyyyyyyOOro.
    .oyyyyyyOOrDo.
    .oyyyyyOOrrDo.
    .oyyOOOOrrDDo.
    ..oOrrOrrD2o..
    ..o2r22rD22o..
    ...o1o2r21o...
    ...o..o1o.o...
    ......oo......
  `), 2, 3, mFace));
  D('e_magma3', ov(R(`
    .....oooo.....
    ...ooYYYyyoo..
    ..oYWWYYyyyOo.
    .oYWWYYyyyyOOo
    .oYWYyyyyyyOro
    oYYYyyyyyyOOro
    oYYyyyyyyyOrro
    oYyyyyyyyOOrDo
    oyyyyyyyOOrrDo
    oyyyOOOOOrrDDo
    .oOOrr2rrrDD2o
    .o2r2r2rrD21o.
    ..o2oo1r2o2o..
    ..o1o.oo.o1o..
    ...o.......o..
  `), 3, 3, mFace));
  D('e_magma4', ov(R(`
    ....oooooo....
    ..ooYYYYyyoo..
    .oYWWWYYyyyOo.
    oYWWYYyyyyyOOo
    oYWYyyyyyyyOro
    oYYyyyyyyyOOro
    oYyyyyyyyOOrDo
    oyyyyyyOOOrrDo
    oyyOOOOOrrrD2o
    .oOrr2rrrD222o
    ..o12o2r2o1o..
    ...oo.oo..o...
  `), 3, 2, mFace));

  // falling frames: upright, glaring down at the lava, flames streaming off the top. Used instead of the
  // upside-down rising frames once Magma.draw picks them (see docs/roster/enemyart_b.md)
  const magmaFallBall = R(`
    ..oYYYYyyyOo..
    .oYWWYYyyyyOo.
    .oYWYYyyyyyOOo
    oYWYyyyyyyyOro
    oYYYyyyyyyOOro
    oYYyyyyyyyOrro
    oYyyyyyyyOOrDo
    oyyyyyyyOOrrDo
    .oyyyOOOOrrDo.
    ..ooOrrrrDoo..
    ....oooooo....
  `);
  const mFaceDown = ['o_____o__', 'ooo__ooo_', 'oWWo_oWWo', 'oeWo_oeWo', '_oo___oo_', '__ooooo__', '__oDTDo__', '___ooo___'];
  D('e_magma_fall1', ov([...R(`
    ...Q.....Q....
    ..QOQ...QyQ...
    ..QyOQ.QOyQ.Q.
    .QOyOQQOYyOQOQ
    .QyYOOyYYyOOyQ
  `), ...magmaFallBall], 3, 4, mFaceDown));
  D('e_magma_fall2', ov([...R(`
    ....Q....Q....
    ...QOQ..QOQ...
    .Q.QyQ.QyOQ...
    QOQOyOQOYyOQQ.
    QyOOyYOyYyOOyQ
  `), ...magmaFallBall], 3, 4, mFaceDown));

  // Shade: a hooded wraith. The hood's peak flops back as it drifts, lantern eyes burn in the hollow,
  // a bony claw reaches for Jamie and the tattered hem ripples below its hitbox (frames 2-3 bob the hood up a pixel)
  const shadeHood = R(`
    .oo.............
    o33o............
    o344o.oooo......
    .o34oo33344oo...
    .o3444444444o...
    o3444ooooo445o..
    o344o666666o45o.
    o34o66666666o5o.
    o34o6YW66YW6o5o.
    o34o6yY66yY6o5o.
    o344o666666o55o.
    o3444oooooo555oo
  `);
  const shadeClaw = ['.o44444455555oSo', '..o444455555oSSo', '...o44455556oSoS'];
  D('e_shade1', [...shadeHood, ...shadeClaw,
    '...o4455566o.o.o',
    '..o44o55566o....',
    '.o44o.o566o.....',
    '.ooo...ooo......',
  ], 8, 16);
  D('e_shade2', [...shadeHood, ...shadeClaw,
    '....o455566o.o.o',
    '...o4o55566o....',
    '..o4o.o566o.....',
    '..oo..o56o......',
    '.......oo.......',
  ], 8, 17);
  D('e_shade3', [...shadeHood, ...shadeClaw,
    '...o4455566o.o.o',
    '...o4o5556o.....',
    '..o44o566o......',
    '..o4o.o56o......',
    '..oo...oo.......',
  ], 8, 17);
  D('e_shade4', [...shadeHood, ...shadeClaw,
    '...o4455566o.o.o',
    '..o4o555566o....',
    '.o4o.o5566o.....',
    '.oo...ooo.......',
  ], 8, 16);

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

  // Yetling: shaggy little snow yeti with a periwinkle face, a heavy brow and tusks in an underbite.
  // Long arms swing as it lumbers (frames 2/4 are the raised passing pose, hands lagging a pixel behind);
  // it lobs snowballs two-handed over its head.
  const YP = Object.assign({}, P, { '+': '#a8c4f4', '=': '#6f8ad8', '-': '#43509e' });
  const yetiHead = R(`
    ......oo..oo......
    ....ooWWooWWoo....
    ...oWWWWWWWWWCo...
    ..oWWWWWWWWWCCCo..
    ..oWWWWWCCCCCCCco.
    .oWWWWCoooCCoooCco
    .oWWWCo+WWo+WW=oco
    .oWWCCo+We++We=oco
    oWWWCCo++++==--oco
    oWWWCCo+=eeeee=-oo
    oWWCCCo=eTeeeTe-oo
    oWWCCCCo==---=-oo.
    oWCcoCCCoooooooWCo
    oWCcoCCCCCCCCCoCco
    oCcdoCCCCCCCccoCco
  `);
  D('e_yeti1', [...yetiHead,
    'o+=-oCCCCCCcccocdo',
    '.ooo.oCCCCcccdo+-o',
    '....ocddo.oCCCdooo',
    '...ocddo...oWWCdo.',
    '...ooooo...oooooo.',
  ], 9, undefined, YP);
  const yetiPass = [
    'oCcdoCCCCCCcccocdo',
    'o+=-oCCCCCccccocdo',
    '.ooo.ocCCcocddo+-o',
    '......oCCoocddooo.',
    '.....oWWCdocddo...',
    '.....oooooooooo...',
  ];
  D('e_yeti2', [...yetiHead, ...yetiPass], 9, undefined, YP);
  D('e_yeti3', [...yetiHead,
    'o+=-oCCCCCCcccocdo',
    '.ooo.oCCCCcccdo+-o',
    '....oCCCo.occdoooo',
    '...oWWCdo..occddo.',
    '...ooooo...oooooo.',
  ], 9, undefined, YP);
  D('e_yeti4', [...yetiHead, ...yetiPass.slice(0, 3),
    '.....ocCCoocddoo..',
    '.....oCCdoWWCdo...',
    '.....oooooooooo...',
  ], 9, undefined, YP);
  // wind-up: both fists hoist a snowball overhead, mouth wide in a roar
  D('e_yeti_throw', `
    ........oooooo........
    .......oWWWWCCo.......
    ......oWWWWCCCco......
    ..oooooWWCCCCcdooooo..
    .o+==+oCCCCcccdo+==-o.
    .o=+==ooCccdddoo-==-o.
    .oo=-o..oooooo..o--oo.
    .oWCo...oo..oo...oCco.
    .oWCo.ooWWooWWoo.oCco.
    .oWCooWWWWWWWWWCooCco.
    .oWCoWWWWWWWWWCCCoCco.
    .oWCoWWWWWCCCCCCCoCco.
    .oWCoWWWCoooCCooooCco.
    .oWCoWWCo+WWo+WW=oCco.
    .oWCoWCCo+We++We=oCco.
    .oWCoWCCo++++==--oCco.
    .oWCoWCCo+eeeeee-oCco.
    .oWCoCCCo=eTDDDTeoCco.
    ..oWoCCCCo==---=-oco..
    ..oWCCCCCCoooooooCco..
    ..oWCCCCCCCCCCCCcCco..
    ...oWCCCCCCCCCCcccco..
    ....oCCCCCCCCccccdo...
    .....oCCCCCCCcccdo....
    ......ocCCcoccddoo....
    ......oWWCdoWWCdo.....
    ......ooooooooooo.....
  `, 11, undefined, YP);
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
    // the inflated ball is lathed in code so the sphere shading stays clean, then given a scowl, pursed lips and a tail by hand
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
      oo_____oo_
      _ooo__ooo_
      _oWWo_oWWo
      _oWeo_oWeo
      __oo___oo_
      __________
      _____ooo__
      ____oDDDo_
      _____ooo__
    `);
    D('e_puffer_big', ov(ov(g.map((r) => r.join('')), 8, 5, face), 0, 8, ['oo__', 'oGo_', 'oyGo', 'oGo_', 'oo__']));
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
  const G = (name, rows) => D(name, rows, 11, 13); // hitbox (9 tall) centred on the body; the down-stroke wing hangs below it
  G('e_gull1', ov(gullBody, 0, 0, R(`
    ____ooo
    ___oeeso
    ___oesSso
    ____osSSso
    _____osSSsoo
    ______osSSSso
    ______oosSSSso
    _______wosssoW
  `)));
  G('e_gull2', ov(gullBody, 0, 4, R(`
    ___oooooo
    __oeessSSoooo
    ___ooosSSSSsso
    ______oossssoW
  `)));
  G('e_gull3', ov(gullBody, 0, 8, R(`
    ________osssoW
    ________osSSso
    _______osSSSso
    ______osSSsoo
    _____oeSsoo
    _____oeeo
    ______oo
  `)));
  G('e_gull4', ov(gullBody, 0, 6, R(`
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
  // Nimbo: grumpy storm cloud glowering down at Jamie; frame 2 is the lit-from-within flash before a bolt, frame 3 a blink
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
  D('e_nimbo3', ov(ov(nimbo, 6, 7, ['000', 'ooo']), 17, 7, ['000', 'ooo'])); // slow, sullen blink (needs a frameName change to show)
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
  // Dust Devil: a scowling funnel of sand. Lathed in code so its bands spin smoothly over six frames;
  // the face holds still while the sand streams round beneath it.
  for (let f = 0; f < 6; f++) {
    const W = 18, H = 24, g = Array.from({ length: H }, () => Array(W).fill('.'));
    for (let y = 1; y < H; y++) {
      const t = (y - 1) / (H - 2);
      const hw = 8.2 - 6.4 * Math.pow(t, 0.75);
      const cx = 8.5 + Math.sin(y * 0.5 - f * Math.PI / 3) * 1.3 * Math.min(1, t * 2.5);
      const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
        if (x === x0 || x === x1 || y === 1) { g[y][x] = 'o'; continue; }
        const u = J.clamp((x - cx) / hw, -1, 1);
        const sAng = Math.asin(u) / Math.PI * 5 + y * 0.42 + f * 0.5;
        let b = ((Math.floor(sAng) % 3) + 3) % 3; // 0 light, 1 mid, 2 dark
        if (u > 0.45) b = Math.min(3, b + 1); else if (u < -0.6) b = Math.max(0, b - 1);
        if (y === 2) b = Math.max(0, b - 1); // the lip catches the light
        g[y][x] = 'xzuj'[b];
      }
    }
    { // round off the rim so it reads as a swirling lip rather than a lid
      const r1 = g[1].join(''), a = r1.indexOf('o'), b = r1.lastIndexOf('o');
      g[0] = g[0].map((c, x) => (x > a + 1 && x < b - 1 ? 'o' : c));
      g[1] = g[1].map((c, x) => (x === a || x === b ? '.' : x === a + 1 || x === b - 1 ? 'o' : x > a + 1 && x < b - 1 ? (x < a + 6 ? 'x' : x < b - 4 ? 'z' : 'u') : c));
      g[2][a] = '.'; g[2][a + 1] = 'o';
    }
    g[H - 1] = g[H - 1].map((c) => (c === '.' ? '.' : 'o'));
    D('e_devil' + (f + 1), ov(g.map((r) => r.join('')), 4, 6, ['_o______o_', 'oooo__oooo', '_oWWo_oWWo', '_oWeo_oWeo', '__oo___oo_']));
  }
})();
