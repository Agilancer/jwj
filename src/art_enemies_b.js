(() => {
  'use strict';
  /* Enemy set B — castle/lava, snow, beach/sea, sky/factory, desert. Hand-authored pixel grids. */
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
  });
  const D = (name, grid, ax, ay) => {
    A.def(name, P, grid);
    const d = A.defs[name];
    d.ax = ax ?? Math.floor(d.w / 2);
    d.ay = ay ?? d.h;
  };

  // ================= CASTLE / LAVA =================
  // Grumble Guard — upright purple beetle soldier, kettle helmet + spear
  const guardTop = [
    '...............o..',
    '..............oSo.',
    '.............oSWZo',
    '.............oSsZo',
    '..............oZo.',
    '.....oooooo...oro.',
    '...ooSSsssZoo.oto.',
    '..oSWSsssssZZooto.',
    'oSSsssssssZZZooto.',
    '.oooooooooooo.oto.',
    '...oAEEEoWWeo.oto.',
    '...oAAEEoWWeo.oto.',
    '...oAAAAAoHo..oto.',
    '..oooooooooooooto.',
    '.oIJJIEoHHhoEEIIIo',
    '.oIJIIEohhaoAAEEEo',
    '.oIIIEEoHHhooooto.',
    '.oIIEEEohhao..oto.',
    '.oEEEEAoHHho..oto.',
    '..oEAAAohhao..oto.',
    '...ooooooooo..oto.',
  ];
  D('e_guard1', ['..................', ...guardTop,
    '....oAo.oAo...oto.',
    '...oAo...oAo..oto.',
    '..oAo.....oAo.oto.',
    '.oEAAo...oEEAo.o..',
    '.ooooo...ooooo....',
  ]);
  D('e_guard2', [...guardTop,
    '.....oAooAo...oto.',
    '.....oAooAo...oto.',
    '.....oAooAo...oto.',
    '....oAo..oAo...o..',
    '...oEAAooEEAo.....',
    '...oooooooooo.....',
  ]);
  D('e_guard_flat', `
    ......oooo......
    ....ooSSsZoo....
    ...oSWssssZZo...
    ..oSsssssssZZo..
    ...oooooooooo...
    ................
    ...ooooooooooo..
    .ooIJIIEEEEEAoo.
    oAAAAAAAAAAAoeWo
    .oooooooooooooo.
  `);

  // Flame Wisp — floating teardrop of fire
  D('e_wisp1', `
    ....o.........
    ....oYo.......
    ....oyOo..o...
    ....oyYOo.oo..
    ....oyYOroOo..
    ...oyYyOOro...
    ..oyYYyOOro...
    .oyYYYyyOrro..
    .oyYYYYYyyOro.
    oyYYYWeYWeyOro
    oyYYYeeYeeyOro
    oyYWWeeWeeYOro
    oyYWWWWWWWYOro
    .oyYWWWWWYyOo.
    ..ooyYYYyOoo..
    ....oooooo....
  `);
  D('e_wisp2', `
    ......o.......
    .....oYo......
    .....oYOo.....
    ....oyYOo.....
    ....oyYOro....
    ...oyYyOro....
    ..oyYYyOOro...
    .oyYYYyyOrro..
    .oyYYYYYyyOro.
    oyYYYWeYWeyOro
    oyYYYeeYeeyOro
    oyYWWeeWeeYOro
    oyYWWWWWWWYOro
    .oyYWWWWWYyOo.
    ..ooyYYYyOoo..
    ....oooooo....
  `);
  D('e_wisp3', `
    ........o.....
    .o.....oYo....
    .oo...oYOo....
    .oOo..oyOo....
    ..oo.oyYOo....
    ...ooyYyOo....
    ..oyYYyOOro...
    .oyYYYyyOrro..
    .oyYYYYYyyOro.
    oyYYYWeYWeyOro
    oyYYYeeYeeyOro
    oyYWWeeWeeYOro
    oyYWWWWWWWYOro
    .oyYWWWWWYyOo.
    ..ooyYYYyOoo..
    ....oooooo....
  `);

  // Fire Imp — small horned imp with a pointy tail
  D('e_imp1', `
    ..o.......o...
    .oTo.....oTo..
    .oUGo...oUGo..
    ..oUGoooUGoo..
    ..oRRRRrrrrro.
    ..oRRrrrrrrDo.
    ..oRroooroooo.
    ..oRrWWerWWeo.
    ..orrWWerWWeo.
    ..orrrrrrrrDo.
    .o.orrooooooo.
    oro.oDroWooWo.
    .D..ooRrrrooo.
    .D.oRnnrrDoro.
    ..DDRnnrrDDo..
    ...oorrDDDo...
    ....oDo.oDo...
    ....ooo.ooo...
  `);
  // Magma Blob — leaps out of lava
  D('e_magma1', `
    ....oooooo....
    ..ooYYyyOOoo..
    .oYYWYyyyOOro.
    .oYWYyyOOOrro.
    oYYyyyOOOrrrDo
    oYyWeyyWeOrrDo
    oyyeeyOeeOrrDo
    oyyeeyOeeOrr2o
    oyOOOOOrrrr22o
    oOO2OOrrr2r21o
    .orr22rrr2211o
    .o2r2112r2211o
    ..o12211o211o.
    ...oooo.oooo..
  `);
  D('e_magma2', `
    .....oooo.....
    ...ooYYyOoo...
    ..oYYWYyyOro..
    ..oYWYyyOOro..
    .oYYyyyOOOrro.
    .oYWeyyWeOrro.
    .oyeeyOeeOrDo.
    .oyeeyOeeOrDo.
    .oyOOOOrrrr2o.
    .oOO2Orrr2r2o.
    ..or22rr221o..
    ..o2o12o221o..
    ..oo.oo.o2o...
    .........oo...
  `);

  // Shade — hooded indigo ghost with a wavy tail
  D('e_shade1', `
    .....oooooo.....
    ...oo3344445o...
    ..o334444455oo..
    .o3344oooooo5o..
    .o344o66666665o.
    o3444o6YY66YY6o.
    o3444o6YW66YW6o.
    o3444o6666666o..
    o34444oo666oo5o.
    .o4444455oo5555o
    .o44444455555o..
    ..o4444555555o..
    ..o445555556o...
    ...o5555566o....
    ...o555566o.....
    ..o5566oo.......
    .o566o..........
    .ooo............
  `);
  D('e_shade2', `
    .....oooooo.....
    ...oo3344445o...
    ..o334444455oo..
    .o3344oooooo5o..
    .o344o66666665o.
    o3444o6YY66YY6o.
    o3444o6YW66YW6o.
    o3444o6666666o..
    o34444oo666oo5o.
    .o4444455oo5555o
    .o44444455555o..
    ..o4444555555o..
    ...o44555556o...
    ....o5555566o...
    .....o55556o....
    ......oo556o....
    ........o56o....
    .........ooo....
  `);

  // ================= SNOW =================
  // Penguin with a tiny red scarf
  D('e_penguin1', `
    ....oooooo....
    ...o887777o...
    ..o8877777oo..
    ..o877WW7WWo..
    ..o877We7eWo..
    ..o7777WWyyyo.
    ..orrrrrroooo.
    .orRrrrrDDo...
    .oroo7WWWwo...
    .oro87WWWwwo..
    ..o87WWWWwwo..
    ..o77WWWwwso..
    ..o777WwwsZo..
    ...o77ssZZo...
    ...oyGo.oyGo..
    ...oooo.oooo..
  `);
  D('e_penguin2', `
    ..............
    ....oooooo....
    ...o887777o...
    ..o8877777oo..
    ..o877WW7WWo..
    ..o877We7eWo..
    ..o7777WWyyyo.
    ..orrrrrroooo.
    .orRrrrrDDo...
    .oroo7WWWwo...
    ..o87WWWWwwo..
    ..o77WWWwwso..
    ..o777WwwsZo..
    ...o77ssZZo...
    ..oyGooyGo....
    ..oooooooo....
  `);
  D('e_penguin_slide', `
    ....................
    .........ooooo......
    ..oooooo8877777oo...
    .orrRrrr877777WWWo..
    ..orDDrrr7777We7Wo..
    .ooo7777WWWWWWWyyyyo
    oG7777WWWWWWWWWwooo.
    .ooo777wwwwwwwwso...
    ....oooossssZZZo....
    ...........ooooo....
  `);

  // Fire Imp extra frames
  A.patch('e_imp2', 'e_imp1', [[4,16,'.'],[5,16,'.'],[6,16,'.'],[4,17,'.'],[5,17,'.'],[6,17,'.'],[3,16,'o'],[4,16,'D'],[5,16,'o'],[3,17,'o'],[4,17,'o'],[5,17,'o'],[8,16,'.'],[9,16,'.'],[10,16,'.'],[8,17,'.'],[9,17,'.'],[10,17,'.'],[9,16,'o'],[10,16,'D'],[11,16,'o'],[9,17,'o'],[10,17,'o'],[11,17,'o']]);
  D('e_imp_throw', `
    ..o.......o...
    .oTo.....oTo..
    .oUGo...oUGo..
    ..oUGoooUGoo..
    ..oRRRRrrrrro.
    ..oRRrrrrrrDo.
    ..oRroooroooo.
    ..oRrWWerWWeo.
    ..orrWWerWWeo.
    ..orrrrrrrrDo.
    .o.orrooooooo.
    oro.oDroWooWo.
    .D..ooRrrrooo.
    .D.oRnnrrDoro.
    ..DDRnnrrDDo..
    ...oorrDDDo...
    ....oDo.oDo...
    ....ooo.ooo...
  `);
  // (throw pose: arm raised holding a flame)
  A.patch('e_imp_throw', 'e_imp_throw', [[11,9,'o'],[12,9,'r'],[13,9,'o'],[12,8,'o'],[12,7,'U'],[11,7,'o'],[13,7,'o'],[11,6,'O'],[12,6,'Y'],[13,6,'O'],[12,5,'O'],[11,5,'o'],[13,5,'o'],[12,4,'o']]);

  // Yetling — small shaggy snow yeti (white fur, icy-blue face)
  D('e_yeti1', `
    ......oo..oo......
    .....oWWooWWo.....
    ...ooWWWWWWWWoo...
    ..oWWWWWWWWCWWCo..
    ..oWWCooooooCCCo..
    .oWWCodddddddoCco.
    .oWCodWWdddWWdoco.
    .oWCodWedddWedoco.
    .oWCoddddddddcoco.
    .oWCCoddWWWWdoCco.
    oWWCCCooWWWWoCCcco
    oWWWCCCCooooCCCcco
    oWWCWCCCCCCCCCccco
    .oWCCWCCCCCCCcccdo
    .oCCWCCCCCCCCccco.
    ..oCCCCCCCCCcccdo.
    ..ocCCCcccccccddo.
    ...ocCCco.occcdo..
    ...oCWWCo.oCWWCo..
    ...oooooo.oooooo..
  `);
  D('e_yeti2', `
    ..................
    ......oo..oo......
    .....oWWooWWo.....
    ...ooWWWWWWWWoo...
    ..oWWWWWWWWCWWCo..
    ..oWWCooooooCCCo..
    .oWWCodddddddoCco.
    .oWCodWWdddWWdoco.
    .oWCodWedddWedoco.
    .oWCoddddddddcoco.
    .oWCCoddWWWWdoCco.
    oWWCCCooWWWWoCCcco
    oWWWCCCCooooCCCcco
    oWWCWCCCCCCCCCccco
    .oWCCWCCCCCCCcccdo
    .oCCWCCCCCCCCccco.
    ..oCCCCCCCCCcccdo.
    ..ocCCCcccccccddo.
    ..oCWWCo..ocCCco..
    ..oooooo..oooooo..
  `);
  D('e_yeti_throw', `
    ......oooo........
    .....oWWCCo.......
    ..oo.oWCCcoo.oo...
    .oWWooWCcco.oWWo..
    .oWCWWoooooWWCco..
    ..oWCWWWWWWWWcco..
    ..oWCodddddddoco..
    ..oWodWWdddWWdo...
    .oWCodWedddWedoo..
    .oWCoddddddddcoco.
    .oWCCoddooooddoco.
    oWWCCCoddWWddoCcco
    oWWWCCCooooooCCcco
    oWWCWCCCCCCCCCccco
    .oWCCWCCCCCCCcccdo
    .oCCWCCCCCCCCccco.
    ..oCCCCCCCCCcccdo.
    ..ocCCCcccccccddo.
    ...oCWWCo.oCWWCo..
    ...oooooo.oooooo..
  `);
  D('e_snowball', `
    ..oooo..
    .oWWCCo.
    oWWWCCco
    oWWCCcco
    oCCCccdo
    occccddo
    .occddo.
    ..oooo..
  `);

  // Icicle — hangs from the ceiling (anchor top-centre)
  D('e_icicle', `
    oooooooooo
    oCWWCCccdo
    .oCWCccdo.
    .oCWCccdo.
    .oWeCced o.
    .oWWCccdo.
    ..oWCcdo..
    ..oCCcdo..
    ..oWCcdo..
    ...oCdo...
    ...oCdo...
    ...oCdo...
    ....oo....
    ....oo....
  `.replace(/ /g, ''), 5, 0);
  D('e_icicle_shake', `
    oooooooooo
    oCWWCCccdo
    .oCWCccdo.
    .oWWCcWdo.
    .oeWCceWo.
    .oCWCccdo.
    ..oWeedo..
    ..oCCcdo..
    ..oWCcdo..
    ...oCdo...
    ...oCdo...
    ...oCdo...
    ....oo....
    ....oo....
  `, 5, 0);

  // ================= BEACH / SEA =================
  // Snapjaw Crab — big claws, eye stalks
  D('e_crab1', `
    ..oo..............oo
    .oRRo....o..o....oRro
    oRroRo..oWooWo..oRorRo
    oRrrro..oeo.oeo.orrrRo
    .orrDo...o...o...oDrro
    ..oDo..oooooooo...oDo.
    ...oo.oRRRrrrrro..oo..
    ....ooRrrrrrrrrDo.o...
    ....oRrrrrrrrrrrDoo...
    ...oorDDrrrrrrDDDoo...
    ..oDo.oDDDDDDDDDo.oDo.
    .oDo.oDo.oDo.oDo..oDo.
    .oo..oo..oo..oo....oo.
  `);
  D('e_crab2', `
    oo..................oo
    oRo......o..o......oRo
    oRro....oWooWo....orRo
    oRrRo...oeo.oeo..oRrRo
    .orrDo...o...o..oDrro.
    ..oDDo.oooooooo.oDDo..
    ...ooooRRRrrrrrooo....
    ......oRrrrrrrrrDo....
    .....oRrrrrrrrrrrDo...
    ....oorDDrrrrrrDDDoo..
    ...oDo.oDDDDDDDDDo.oDo
    ...oDo..oDo.oDo.oDo.o.
    ....oo..oo..oo..oo....
  `);

  // Puffer fish — swims / leaps, inflates near the player
  D('e_puffer1', `
    .....oooo.....
    ...ooyyyyoo.o.
    ..oyYyyyyyGooGo
    .oyYWWyyyyGGoGo
    .oyWeWyyyyyGGGo
    oyyWWyyyyyyGGo.
    oUoyyyyyyyGGGGo
    .ooTTTTTTGGoGGo
    ..oTTTTTGGooooo
    ...ooTTGoo.....
    .....ooo.......
  `);
  D('e_puffer2', `
    .....oooo......
    ...ooyyyyoo....
    ..oyYyyyyyGo...
    .oyYWWyyyyGGo.o
    .oyWeWyyyyyGGoGo
    oyyWWyyyyyyGGGGo
    oUoyyyyyyyGGGo.o
    .ooTTTTTTGGoo...
    ..oTTTTTGGo.....
    ...ooTTGoo......
    .....ooo........
  `);
  D('e_puffer_big', `
    ......o..o..o.......
    ....o.oYoYoGo.o.....
    ...oYooyyyyyyooGo...
    ..o.oyYyyyyyyyGo.o..
    .oYoyYyyyyyyyyyGoGo.
    ..oyYWWWyyyyyyyyGo..
    .oyYWWeWWyyyyyyyGGo.
    oYoyWWeeWyyyyyyyGoGo
    .oyyWWWWyyyyyyyyGGo.
    oUoyyyyyyyyyyyyGGGo.
    .ooyoooyyyyyyyyGGoGo
    .oyoWWoyyyyyyyGGGGo.
    oYoyyyyTTTTTTTGGoGo.
    .oyyTTTTTTTTTTTGGo..
    ..oTTTTTTTTTTTGGoGo.
    .oYoTTTTTTTTTGGo....
    ...ooTTTTTTTGooGo...
    ....o.ooGoGoo.o.....
    ......o..o..o.......
    ....................
  `);

  // Seagull — grumpy, wings up / down
  D('e_gull1', `
    .oo...............
    oWWo.............
    .oWWo.......oo...
    ..oWWo.....oWWo..
    ...oWWo...oWWWo..
    ....oWWoooWWsWoo.
    .....oWWWWWWWWeWWoo
    ..oooWWWWWWWWWWWoyy
    .oSsWWWWWWWWWWWWoyGo
    ..ooossWWWWWWWWoooo
    .....ooossssssoo....
    ........ooyoyoo.....
  `);
  D('e_gull2', `
    ......................
    ......................
    ...............oo.....
    ..............oWWo....
    ......oooooooWWWWoo...
    ..ooooWWWWWWWWWWeWWoo.
    .oSsWWWWWWWWWWWWWWoyyo
    ..oosssWWWWWWWWWWoyGGo
    ....ooWWWWssssWWoooo..
    ...oWWWWWsooooss......
    ..oWWWWWso............
    .oWWsoooo.............
  `);

  // Jellyfish — bell pulses, tentacles trail
  D('e_jelly1', `
    ....oooooo....
    ..ooPPPPPPoo..
    .oPPfffPPPppo.
    .oPffPPPPPppo.
    oPPfPPeoPeoppo
    oPPPPPPPPPpppo
    opppppppppppqo
    .oqoqoqoqoqoo.
    ..oPo.oPo.oPo.
    ..oPo.oPo.oPo.
    ...oPo.oPooPo.
    ...oPo..oPoPo.
    ..oPo..oPo.oPo
    ..oPo..oPo.oPo
    ...oPo..oPo.o.
    ...oPo..oPo...
    ....o....o....
    ..............
  `);
  D('e_jelly2', `
    ..............
    ..............
    ..oooooooooo..
    .oPPPPPPPPPPo.
    oPPffffPPPPppo
    oPffPPeoPeoppo
    opPPPPPPPPpppo
    .oqoqoqoqoqqo.
    ..oPo.oPo.oPo.
    ..oPo..oPo.oPo
    .oPo...oPo.oPo
    .oPo..oPo..oPo
    ..oPo.oPo.oPo.
    ..oPo.oPo.oPo.
    ...oPo.oPooPo.
    ...oPo..oPoPo.
    ....o....o.o..
    ..............
  `);

  // puffers were drawn facing left: mirror so every enemy faces right by default
  for (const n of ['e_puffer1', 'e_puffer2', 'e_puffer_big']) { const d = A.defs[n]; d.rows = d.rows.map((r) => r.padEnd(d.w, '.').split('').reverse().join('')); }

  // ================= SKY / FACTORY =================
  // Nimbo — grumpy storm cloud
  D('e_nimbo1', `
    ..........oooooo............
    ........oo000000oo..........
    ...oooo.o00SSS0000o.ooo.....
    ..o0SS0o00SSS000000o0S0o....
    .o0SSS0000SS00000000000ooo..
    .o0SS000000000000000000000o.
    o00S00000ooooo0000ooooo0000o
    o0S00000oWWWWWo00oWWWWWo000o
    o00000000oeeWo0000oWeeo00099o
    o9000000000oo00000ooo00000999o
    .o99000000000ooooo0000000999o.
    .o99900000000000000000009999o.
    ..o999999999999999999999999o..
    ...oo999oo999999oo999oo99oo...
    .....ooo..oooooo..ooo..oo.....
    ..............................
  `.replace(/^\s+/gm, ''));
  D('e_nimbo2', `
    ..........oooooo............
    ........ooYYYYYYoo..........
    ...oooo.oYYWWWYYYYo.ooo.....
    ..oYWWYoYYWWWYYYYYYoYWYo....
    .oYWWWYYYYWWYYYYYYYYYYYooo..
    .oYWWYYYYYYYYYYYYYYYYYYYYYo.
    oYYWYYYYoooooYYYYoooooYYYYo.
    oYWYYYYYooWWWoYYooWWWooYYYo.
    oYYYYYYYYoeWWoYYYoWWeoYYyyo.
    oyYYYYYYYYYoooYYYYoooYYYYyyyo
    .oyyYYYYYYYYoeeeeoYYYYYYyyyo.
    .oyyyYYYYYYYYYYYYYYYYYYyyyyo.
    ..oyyyyyyyyyyyyyyyyyyyyyyyo..
    ...oo.yyoo.yyyyyoo.yyoo.yo...
    .....ooo..oooooo..ooo..oo....
    .............................
  `);

  // Gearbot — wind-up tin robot, single red eye, key on its back
  D('e_gearbot1', `
    .....oooooo.....
    ....oSSSSsso....
    ..oooSSSSssooo..
    .ooZoSrrRssoZo..
    oZZooSrWrssoZo..
    .ooZoSrrrssoZoo.
    ..oooSssssZooZZo
    ....oooooooo.oo.
    ...oSSSSSssZo...
    ..oSSyyyysssZo..
    ..oSsGGGGssZZo..
    ..oSsssssssZZo..
    ...oZZZZZZZZo...
    ....oo....oo....
    ...oZo....oZo...
    ...oZo....oZo...
    ..oSZo....oSZo..
    ..oooo....oooo..
  `);
  D('e_gearbot2', `
    ................
    .....oooooo.....
    ....oSSSSsso....
    .oooSSSSSssooo..
    ooZooSrrRssoZo..
    .oZZoSrWrssoZoo.
    ..ooZSrrrssoZZZo
    ...ooSssssZoooo.
    ....oooooooo....
    ...oSSSSSssZo...
    ..oSSyyyysssZo..
    ..oSsGGGGssZZo..
    ..oSsssssssZZo..
    ...oZZZZZZZZo...
    ...oo......oo...
    ..oZo......oZo..
    .oSZo......oSZo.
    .oooo......oooo.
  `);
  D('e_gearbot_flat', `
    ....o.....o.....
    ...oZo...oZo....
    ....o.....o.....
    ..oooooooooooo..
    .oSSrrRssssssZo.
    oSSSrWrsssssZZZo
    oSsssyyyyssssZZo
    oZZZZZZZZZZZZZZo
    .oooooooooooooo.
  `);

  // Zap — crackling spark that crawls along walls
  D('e_zap1', `
    ....o..o....
    ...oYooYo...
    .o.oYYYYo.o.
    oYooYWWYooYo
    .oYWWWWWWYo.
    .oYWeWWeWYo.
    .oYWWWWWWYo.
    oYooWWWWooYo
    .o.oYYYYo.o.
    ...oYooYo...
    ....o..o....
    ............
  `);
  D('e_zap2', `
    ............
    .o...oo...o.
    oYo.oYYo.oYo
    .oYoYWWYoYo.
    ..oYWWWWYo..
    ooYWeWWeWYoo
    oYYWWWWWWYYo
    .ooYWWWWYoo.
    ..oYoYYoYo..
    .oYo.oo.oYo.
    .oo......oo.
    ............
  `);

  // ================= DESERT HAZARD =================
  // Dust Devil — sandy tornado with angry eyes
  const devil = (shift) => {
    const rows = [
      'ooooooooooooooo.',
      'oxxzzzxxzzzzuuo.',
      '.oxzzuuzzzzuuuo.',
      '.ozzxxzzzuuzzuo.',
      '..ozzzzzzzzzuo..',
      '..oxzoWWozoWWo..',
      '..ozzoWeozoeWo..',
      '...ozzoozzooo...',
      '...oxxzzuuzzo...',
      '....ozzzzuuo....',
      '....oxzzzuzo....',
      '.....ozzuuo.....',
      '.....oxzzuo.....',
      '......ozuo......',
      '......oxzo......',
      '.......oo.......',
    ];
    return rows.map((r, y) => { if (y === 5 || y === 6 || y === 7) return r; const k = ((y + shift) % 3) - 1; return k > 0 ? '.' + r.slice(0, -1) : k < 0 ? r.slice(1) + '.' : r; });
  };
  D('e_devil1', devil(0));
  D('e_devil2', devil(1));
  D('e_devil3', devil(2));
})();
