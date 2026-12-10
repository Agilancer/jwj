'use strict';
/* Art for the bonus games: fairground props, cards, balloons, drums, cups, fish. */
(() => {
  const A = J.art;
  const Q = Object.assign({}, J.ITEM_PAL, { '1': '#ffe27a', '2': '#ff6a5a', '3': '#3ad0c0', '4': '#1a8a8a', '5': '#0e5560', '6': '#fff6d8', '7': '#e8c890', '8': '#b08858', '9': '#6e4430' });
  const D = (name, grid, ax, ay) => { A.def(name, Q, grid); const d = A.defs[name]; d.ax = ax ?? Math.floor(d.w / 2); d.ay = ay ?? d.h; return d; };

  // ================= shared =================
  D('mg_star', `
    ....o....
    ...oYo...
    ...oYo...
    ooooYyooo
    oYYYyyyGo
    .oYyyyGo.
    ..oyyGo..
    .oyyoyGo.
    .oGo.oGo.
    .oo...oo.
  `, 4, 5);
  A.variant('mg_off', { Y: '#6a5a80', y: '#4a3a5e', G: '#3a2a4a' });
  A.variant('mg_dim', { Y: '#c8b878', y: '#9a8a50', G: '#6a5a3a' });
  D('mg_spark', `
    ..W..
    ..W..
    WWWWW
    ..W..
    ..W..
  `, 2, 2);
  D('mg_spark2', `
    .....
    ..W..
    .WWW.
    ..W..
    .....
  `, 2, 2);
  D('mg_bonk', `
    ...o...o...
    ..oYo.oYo..
    ooyYoooYyoo
    oYYYYYYYYYo
    .oyYYYYYyo.
    ..oYYYYYo..
    .oyYYoYYyo.
    oYYyo.oyYYo
    oooo...oooo
  `, 5, 4);
  // bunting flag (palette variants recolour it)
  D('mg_flag', `
    ooooooooo
    oRrrrrrDo
    .oRrrrDo.
    .oRrrrDo.
    ..oRrDo..
    ..oRrDo..
    ...oro...
    ...oo....
  `, 4, 0);
  A.variant('mg_f1', { R: '#fff0a0', r: '#ffc93a', D: '#d88a18' });
  A.variant('mg_f2', { R: '#8ee0ff', r: '#3a8ee8', D: '#24479c' });
  A.variant('mg_f3', { R: '#b8f06a', r: '#4cb43a', D: '#1d6a3a' });
  A.variant('mg_f4', { R: '#ff9ad8', r: '#d84a9a', D: '#8a2070' });

  // ================= front-facing Grumble and frog (burrows, drums, rope) =================
  D('mg_grum', `
    .....oooooo.....
    ...ooIJJIIEoo...
    ..oIJJIIIEEEEo..
    .oIJIIIEEEEEEAo.
    .oIIoooEEoooEAo.
    oIIEEWWoEWWoEEAo
    oEEEEWeoEWeoEEAo
    oEEEEEEEEEEEEAAo
    oAEEEoooooooEAAo
    oAAEoHhhhhhhoAAo
    .oAAAooooooAAAo.
    ..oooo....oooo..
  `, 8, 12);
  D('mg_grum_hit', `
    .....oooooo.....
    ...ooIJJIIEoo...
    ..oIJJIIIEEEEo..
    .oIJIIIEEEEEEAo.
    .oIIEEEEEEEEEAo.
    oIIEoEEoEoEEoEAo
    oEEEEooEEEooEEAo
    oEEEoEEoEoEEoAAo
    oAEEEEEooEEEEAAo
    oAAEEEoHhoEEAAAo
    .oAAAAAooAAAAAo.
    ..oooo....oooo..
  `, 8, 12);
  D('mg_grum_up', `
    .....oooooo.....
    ...ooIJJIIEoo...
    ..oIJJIIIEEEEo..
    .oIJIIIEEEEEEAo.
    .oIIWWoEEWWoEAo.
    oIIEEWeoEWeoEEAo
    oEEEEEEEEEEEEEAo
    oEEEEooooooEEAAo
    oAEEoHHHHHHoEAAo
    oAAEEoooooooAAAo
    .oAAAAAAAAAAAAo.
    ..oooo....oooo..
  `, 8, 12);
  D('mg_frog', `
    ..ooo......ooo..
    .oWWWo....oWWWo.
    .oWeWooooooWeWo.
    .oWWWLLllLLWWWo.
    oLLLLllllllllllo
    oLlllllllllllllo
    oLlloooooooolllo
    oLlllrrrrrrllllo
    oFlllllllllllllo
    .oFlTTTTTTTTlFo.
    .oFFllllllllFFo.
    ..oooo....oooo..
  `, 8, 12);
  D('mg_frog_sad', `
    ..ooo......ooo..
    .oWWWo....oWWWo.
    .oWWWooooooWWWo.
    .oeeeLLllLLeeeo.
    oLLLLllllllllllo
    oLlllllllllllllo
    oLllllooooollllo
    oLllloFFFFFolllo
    oFlllllllllllllo
    .oFlTTTTTTTTlFo.
    .oFFllllllllFFo.
    ..oooo....oooo..
  `, 8, 12);
  D('mg_frog_up', `
    ..ooo......ooo..
    .oWWWo....oWWWo.
    .oWeWooooooWeWo.
    .oWWWLLllLLWWWo.
    oLLLLllllllllllo
    oLllooooooooollo
    oLlloRRRRRRRollo
    oLllloRrrrrolllo
    oFllllooooolllFo
    .oFlTTTTTTTTlFo.
    .oFFllllllllFFo.
    ..oooo....oooo..
  `, 8, 12);

  // ================= 0 BELL RINGER =================
  D('mg_bell', `
    .........oo.........
    ........oyyo........
    .......oooooo.......
    ......oYYyyyGo......
    .....oYYWyyyyGo.....
    ....oYYWyyyyyyGo....
    ....oYWyyyyyyyGo....
    ...oYYWyyyyyyyGGo...
    ...oYYyyyyyyyyGGo...
    ...oYYyyyyyyyyGGo...
    ..oYYyyyyyyyyyyGGo..
    ..oYyyyyyyyyyyyGGo..
    .oYYyyyyyyyyyyyyGGo.
    oYYYyyyyyyyyyyyyGGGo
    oGGGGGGGGGGGGGGGgggo
    .oooooooooooooooooo.
    ........oGGo........
    ........oggo........
    .........oo.........
  `, 10, 0);
  D('mg_mallet_up', `
    ...oooooooooo.
    ..oMmmnnnnmmMo
    ..oMmnnTTnnmMo
    ..oMmmnnnnmmMo
    ..oMMmmmmmmMMo
    ...oooottoooo.
    ......otKo....
    ......otKo....
    ......otKo....
    ......otKo....
    ......otKo....
    ......otKo....
    ......otKo....
    ......otKo....
    ......oooo....
  `, 8, 15);
  D('mg_mallet_dn', `
    .............ooooooo
    .............oMmmmMo
    oooooooooooooomnnnMo
    ottttttttttttomnTnMo
    oKKKKKKKKKKKKomnTnMo
    oooooooooooooomnnnMo
    .............oMmmmMo
    .............oMMMMMo
    .............ooooooo
  `, 1, 5);
  D('mg_puck', `
    .oooooooo.
    oRRRrrrrDo
    oRrrrrrrDo
    oDDDDDDDDo
    .oooooooo.
  `, 5, 5);
  D('mg_pad', `
    ..oooooooooooooooo..
    .oRRRRRRrrrrrrrrDDo.
    oRRrrrrrrrrrrrrrrDDo
    oDDDDDDDDDDDDDDDDDDo
    oZsssssssssssssssZZo
    oooooooooooooooooooo
  `, 10, 6);

  // ================= 1 MEMORY MATCH =================
  D('mg_card_back', `
    .oooooooooooooooooo.
    oWWWWWWWWWWWWWWWWWWo
    oWbbbbbbbbbbbbbbbbSo
    oWbNbbbNbbbbNbbbNbSo
    oWbbbbbbbbbbbbbbbbSo
    oWbbNbbbbYYbbbbNbbSo
    oWbbbbbbYyyYbbbbbbSo
    oWbNbbbYyyyyYbbbNbSo
    oWbbbbYyyWWyyYbbbbSo
    oWbbbYyyWWWWyyYbbbSo
    oWbbbYyyWWWWyyYbbbSo
    oWbbbbYyyWWyyYbbbbSo
    oWbNbbbYyyyyYbbbNbSo
    oWbbbbbbYyyYbbbbbbSo
    oWbbNbbbbYYbbbbNbbSo
    oWbbbbbbbbbbbbbbbbSo
    oWbNbbbNbbbbNbbbNbSo
    oWbbbbbbbbbbbbbbbbSo
    oWSSSSSSSSSSSSSSSSSo
    oSssssssssssssssssso
    .oooooooooooooooooo.
  `, 10, 21);
  D('mg_card_face', `
    .oooooooooooooooooo.
    oWWWWWWWWWWWWWWWWWWo
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6666666666666667So
    oW6777777777777777So
    oWSSSSSSSSSSSSSSSSSo
    oSssssssssssssssssso
    .oooooooooooooooooo.
  `, 10, 21);
  // 22x26 playing cards, built row by row: a lattice back and a cream face
  {
    const W = 22, H = 26, back = [], face = [];
    for (let y = 0; y < H; y++) {
      let rb = '', rf = '';
      for (let x = 0; x < W; x++) {
        const edge = (y === 0 || y === H - 1) ? (x === 0 || x === W - 1 ? '.' : 'o') : (x === 0 || x === W - 1) ? 'o' : null;
        if (edge) { rb += edge; rf += edge; continue; }
        if (y === 1 || x === 1) { rb += 'W'; rf += 'W'; continue; }
        if (y === H - 2) { rb += 's'; rf += 's'; continue; }
        if (y === H - 3 || x === W - 2) { rb += 'S'; rf += 'S'; continue; }
        const lx = x - 2, ly = y - 2;
        rb += (lx + ly) % 6 === 0 || (lx - ly + 60) % 6 === 0 ? 'N' : (lx === 0 || ly === 0) ? 'B' : 'b';
        rf += x === W - 3 || y === H - 4 ? '7' : '6';
      }
      back.push(rb); face.push(rf);
    }
    A.def('mg_cardB', Q, back, { ax: 11, ay: 26 }); A.def('mg_cardF', Q, face, { ax: 11, ay: 26 });
  }
  D('mg_cursor', `
    ooooo..............ooooo
    oYYYo..............oYYYo
    oYooo..............oooYo
    oYo..................oYo
    ooo..................ooo
  `, 12, 0);

  // ================= 2 COIN RAIN =================
  D('mg_spikeball', `
    ......oo......
    .....oSSo.....
    .o..oosSoo..o.
    oSoooZssZoooSo
    .oSoZsssssoSo.
    ..oZsSSsssZo..
    ooZsSWSsssZZoo
    oSssSSsssssZSo
    ooZsssssssZZoo
    ..oZsssssZZo..
    .oSoZsssZZoSo.
    oSoooZZZZoooSo
    .o..ooSsoo..o.
    .....oSSo.....
    ......oo......
  `, 7, 8);
  D('mg_spikeball2', `
    ...o......o...
    ..oSo....oSo..
    ..oSsooooSso..
    ...oZssssZo...
    .ooZsssssssoo.
    oSsZsSSsssZsSo
    .ooZSWSsssZoo.
    ..oZsSsssssZ..
    .ooZsssssssoo.
    oSsZsssssZZsSo
    .ooZZsssZZZoo.
    ...oZZZZZZo...
    ..oSsooooSso..
    ..oSo....oSo..
    ...o......o...
  `, 7, 8);
  D('mg_plank', `
    oooooooooooooooo
    oTTTTTTToTTTTTTo
    ottttttkottttttk
    okkkkkkkokkkkkkk
    oKKKKKKKoKKKKKKK
    oooooooooooooooo
  `, 0, 0);

  // ================= 3 LUCKY REELS =================
  D('mg_sym_star', `
    .......oo.......
    ......oYYo......
    ......oYYo......
    .....oYYyyo.....
    oooooYYyyyyooooo
    oYYYYYYyyyyyyyGo
    .oYYYyyyyyyyyGo.
    ..oYyyeyyeyyGo..
    ...oyyeyyeyGo...
    ...oyyyyyyyGo...
    ..oYyyyyyyyyGo..
    ..oyyyyGGyyyGo..
    .oyyyGGooGGyyGo.
    .oyGGoo..ooGGGo.
    .ooo........ooo.
    ................
  `, 8, 16);
  D('mg_lever', `
    .oooo.
    oRRrDo
    oRrrDo
    oDDDDo
    .oooo.
    ..oSo.
    ..oSo.
    ..oSo.
    ..oSo.
    ..oSo.
    ..oSo.
    ..oSo.
    .oZZZo
    .ooooo
  `, 3, 14);

  // ================= 4 BALLOON POP =================
  D('mg_balloon', `
    ....oooooo....
    ..ooRRRrrroo..
    .oRRWWrrrrrDo.
    .oRWWrrrrrrDo.
    oRRWrrrrrrrrDo
    oRRrrrrrrrrrDo
    oRrrrrrrrrrrDo
    oRrrrrrrrrrrDo
    oRrrrrrrrrrDDo
    oRrrrrrrrrrDDo
    .oRrrrrrrrDDo.
    .oRrrrrrrDDDo.
    ..oRrrrrDDDo..
    ...oorrDDoo...
    .....oDDo.....
    ....oDrrDo....
    .....oooo.....
  `, 7, 9);
  A.variant('mg_b_blue', { R: '#8ee0ff', r: '#3a8ee8', D: '#24479c' });
  A.variant('mg_b_green', { R: '#b8f06a', r: '#4cb43a', D: '#1d6a3a' });
  A.variant('mg_b_gold', { R: '#fff0a0', r: '#ffc93a', D: '#d88a18' });
  A.variant('mg_b_purple', { R: '#d6a8ff', r: '#9550dc', D: '#53288e' });
  D('mg_pop1', `
    ..W....W....W..
    ...W...W...W...
    ....W.....W....
    ...............
    WWW.........WWW
    ...............
    ....W.....W....
    ...W...W...W...
    ..W....W....W..
  `, 7, 5);
  D('mg_pop2', `
    W......W......W
    ...............
    ...............
    ...............
    W.............W
    ...............
    ...............
    ...............
    W......W......W
  `, 7, 5);
  D('mg_dart', `
    oo.....o...
    oRoooooSo..
    oDtttttSSWo
    oRoooooSo..
    oo.....o...
  `, 9, 3);
  D('mg_sling', `
    oo......oo
    oko....oto
    oKo....oko
    oKko..otko
    .oKkootko.
    ..oKkkko..
    ...oKko...
    ...oKko...
    ...oKko...
    ...oKko...
    ...oKko...
    ...oooo...
  `, 5, 12);

  // ================= 5 WHACK-A-GRUMBLE =================
  D('mg_hole_back', `
    ....oooooooooooooooooo....
    ..ooeeeeeeeeeeeeeeeeeeoo..
    .oeeeeeeeeeeeeeeeeeeeeeeo.
    oKeeeeeeeeeeeeeeeeeeeeeeKo
    oKKeeeeeeeeeeeeeeeeeeeeKKo
  `, 13, 3);
  D('mg_hole_front', `
    oKKeeeeeeeeeeeeeeeeeeeeKKo
    okKKKeeeeeeeeeeeeeeeeKKKko
    otkkKKKKKKKKKKKKKKKKKKkkto
    .ottkkkkkkkkkkkkkkkkkktto.
    ..oootttttttttttttttooo...
    .....oooooooooooooooo.....
  `, 13, 2);

  // ================= 5 WHACK-A-GRUMBLE (big front-facing pop-ups, mounds, fence) =================
  D('mg_gb', `
    ......oooooooooo......
    ....ooJJJIIIIEEEoo....
    ...oJJJIIIIIEEEEEEo...
    ..oJJIIIIIEEEEEEEEAo..
    .oIJIoooIEEEEoooEEAAo.
    .oIIEEEooEEEEooEEEEAo.
    oIIEWWWWWoEEoWWWWWEAAo
    oIEEWWWeeoEEoeeWWWEAAo
    oEEEWWWeeoEEoeeWWWEAAo
    oEEEoWWWWoEEoWWWWoEAAo
    oEEEEoooooEEoooooEEAAo
    oAEEEEEEEEEEEEEEEEEAAo
    oAEEEoooooooooooEEEAAo
    oAAEoWWoWWoWWoWWoEAAAo
    oAAEEoerrrrrreoEEAAAAo
    .oAAEEooooooooEEEAAAo.
    ..ooAAAAAAAAAAAAAAoo..
    ....oooooooooooooo....
  `, 11, 18);
  D('mg_gb_blink', `
    ......oooooooooo......
    ....ooJJJIIIIEEEoo....
    ...oJJJIIIIIEEEEEEo...
    ..oJJIIIIIEEEEEEEEAo..
    .oIJIoooIEEEEoooEEAAo.
    .oIIEEEooEEEEooEEEEAo.
    oIIEEEEEEEEEEEEEEEEAAo
    oIEEEEEEEEEEEEEEEEEAAo
    oEEEoooooEEEEoooooEAAo
    oEEEEEEEEEEEEEEEEEEAAo
    oEEEEEEEEEEEEEEEEEEAAo
    oAEEEEEEEEEEEEEEEEEAAo
    oAEEEoooooooooooEEEAAo
    oAAEoWWoWWoWWoWWoEAAAo
    oAAEEoerrrrrreoEEAAAAo
    .oAAEEooooooooEEEAAAo.
    ..ooAAAAAAAAAAAAAAoo..
    ....oooooooooooooo....
  `, 11, 18);
  D('mg_gb_hit', `
    ......................
    ......oooooooooo......
    ....ooJJJIIIIEEEoo....
    ..ooJJIIIIIEEEEEEEoo..
    .oIJIIIIIEEEEEEEEEAAo.
    oIIEEEEEEEEEEEEEEEEAAo
    oIIEoEEoEEEEEEoEEoEAAo
    oIEEEooEEEEEEEEooEEAAo
    oEEEoEEoEEEEEEoEEoEAAo
    oEEEEEEEEEEEEEEEEEEAAo
    oAEEEEEEEooooEEEEEEAAo
    oAAEEEEEoeeeeoEEEEAAAo
    oAAEEEEEoerreoEEEEAAAo
    .oAAEEEEEooooEEEEAAAo.
    ..ooAAAAAAAAAAAAAAoo..
    ....oooooooooooooo....
    ......................
    ......................
  `, 11, 18);
  A.variant('mg_gold', { J: '#ffffff', I: '#fff0a0', E: '#ffc93a', A: '#c0701c' });
  D('mg_fb', `
    ..ooooo........ooooo..
    .oWWWWWo......oWWWWWo.
    .oWWeeWo......oWeeWWo.
    .oWWeeWooooooooWeeWWo.
    oLoWWWoLLLLLLLLoWWWolo
    oLLoooLLLLLLLLLLooollo
    oLLLLLLLLLLLLLLLLLLllo
    oLlPPlllllllllllllPPlo
    oLllollllllllllllollFo
    oLlllooollllllooolllFo
    oLlllllooooooolllllFFo
    oFlllllllllllllllllFFo
    .oFllTTTTTTTTTTTTllFo.
    .oFFlTTTTTTTTTTTTlFFo.
    ..oFFllllllllllllFFo..
    .ooFFFooooooooooFFFoo.
    oLLLLlo........olLLLLo
    oooooo..........oooooo
  `, 11, 18);
  D('mg_fb_blink', `
    ......................
    ..ooooo........ooooo..
    .oLLLLLo......oLLLLLo.
    .oooooooooooooooooooo.
    oLLLLLLLLLLLLLLLLLLllo
    oLLLLLLLLLLLLLLLLLLllo
    oLLLLLLLLLLLLLLLLLLllo
    oLlPPlllllllllllllPPlo
    oLllollllllllllllollFo
    oLlllooollllllooolllFo
    oLlllllooooooolllllFFo
    oFlllllllllllllllllFFo
    .oFllTTTTTTTTTTTTllFo.
    .oFFlTTTTTTTTTTTTlFFo.
    ..oFFllllllllllllFFo..
    .ooFFFooooooooooFFFoo.
    oLLLLlo........olLLLLo
    oooooo..........oooooo
  `, 11, 18);
  D('mg_fb_sad', `
    ..ooooo........ooooo..
    .oWWWWWo......oWWWWWo.
    .oWWWWWo......oWWWWWo.
    .oeeeeeooooooooeeeeeo.
    oLoWWWoLLLLLLLLoWWWolo
    oLLoBoLLLLLLLLLLoBollo
    oLLLBLLLLLLLLLLLLBLllo
    oLlPPlllllllllllllPPlo
    oLllllllllllllllllllFo
    oLllllllooooooolllllFo
    oLllllloerrrrreolllFFo
    oFlllllolllllllollllFo
    .oFllTTTTTTTTTTTTllFo.
    .oFFlTTTTTTTTTTTTlFFo.
    ..oFFllllllllllllFFo..
    .ooFFFooooooooooFFFoo.
    oLLLLlo........olLLLLo
    oooooo..........oooooo
  `, 11, 18);
  // burrow: the dark mouth + back rim (drawn behind the critter) and the front lip of dirt (in front)
  D('mg_mb', `
    ........oooooooooooooooooooo........
    .....oooKKkkkkkkkkkkkkkkkkkkKKooo...
    ...ooKKkkeeeeeeeeeeeeeeeeeeeekkKKoo.
    ..oKKkeeeeeeeeeeeeeeeeeeeeeeeeekKKo.
    .oKkkeeeeeeeeeeeeeeeeeeeeeeeeeeekKo.
    .oKkeeeeeeeeeeeeeeeeeeeeeeeeeeeekKo.
  `, 18, 5);
  D('mg_mf', `
    .oKkeeeeeeeeeeeeeeeeeeeeeeeeeeeekKo.
    oKKkkeeeeeeeeeeeeeeeeeeeeeeeeeekkKKo
    oKkkkkkeeeeeeeeeeeeeeeeeeeeeekkkkkKo
    oLKtkkkkkkkkkkkkkkkkkkkkkkkkkkkktKlo
    olLLttttkkkkkkkkkkkkkkkkkkkkkttttlLl
    .olLlLttttttttttttttttttttttttLlLlo.
    ..oollLlLLlLLllLLlLLllLlLLlLllLLoo..
    ....oooooooooooooooooooooooooooo....
  `, 18, 1);
  D('mg_fence', `
    ..oo............
    .oTTo...........
    oTTT7o..........
    oTTT7o..........
    oTTT7oooooooooo.
    oTTT7o666666667o
    oTTT7o77777777oo
    oTTT7oooooooooo.
    oTTT7o..........
    oTTT7o..........
    oTTT7oooooooooo.
    oTTT7o666666667o
    oTTT7o77777777oo
    oTTT7oooooooooo.
    o7778o..........
    oooooo..........
  `, 0, 16);
  D('mg_post', `
    ..oooooooo..
    .o66666667o.
    o6666666677o
    o6666666677o
    o6666666677o
    o6666666677o
    o6666666677o
    o7777777788o
    .o88888888o.
    ..ooo99ooo..
    ....o98o....
    ....o98o....
    ....o98o....
    ....oooo....
  `, 6, 14);
  D('mg_tuft', `
    .o..o..o.
    oLooLooLo
    oLLoLLoLo
  `, 4, 3);
  D('mg_flower', `
    ..ooo..
    .oPPPo.
    oPPYPPo
    oPYyYpo
    oPPYppo
    .opppo.
    ..olo..
    .oLlo..
    ..olo..
  `, 3, 9);
  A.variant('mg_fl2', { P: '#ffffff', p: '#c8c0e0' });
  // ================= 6 ECHO DRUMS =================
  D('mg_drum', `
    ....oooooooooooooo....
    ..ooTTTTTTTTTTTTTToo..
    .oTTTTTTTTTTTTTTTTTTo.
    oTTTTTTTTTTTTTTTTTT77o
    oYTTTTTTTTTTTTTTTT77Go
    oRYYYYYyyyyyyyyyGGGGDo
    oRRWrrrWrrrrWrrrrWrDDo
    oRRrWrWrWrrWrWrrWrWDDo
    oRRrrWrrrWWrrrWWrrrDDo
    oRRrrrrrrrrrrrrrrrrDDo
    oYYYYYYyyyyyyyyyGGGGGo
    .oyyyyyyyyyyyyyyGGGGo.
    ..oooooooooooooooooo..
    ...oKo..........oKo...
    ...ooo..........ooo...
  `, 11, 15);
  D('mg_drum_hit', `
    ......................
    ....oooooooooooooo....
    .ooo77777777777777ooo.
    o777TTTTTTTTTTTTTT777o
    oYTTTTTTTTTTTTTTTT77Go
    oRYYYYYyyyyyyyyyGGGGDo
    oRRWrrrWrrrrWrrrrWrDDo
    oRRrWrWrWrrWrWrrWrWDDo
    oRRrrWrrrWWrrrWWrrrDDo
    oRRrrrrrrrrrrrrrrrrDDo
    oYYYYYYyyyyyyyyyGGGGGo
    .oyyyyyyyyyyyyyyGGGGo.
    ..oooooooooooooooooo..
    ...oKo..........oKo...
    ...ooo..........ooo...
  `, 11, 15);
  // 30x24 stage drum, built from ellipses: gold rim, cream skin, coloured shell with zig-zag cords
  {
    const W = 30, H = 24, mk = (hit) => {
      const fill = (x, y) => {
        const fx = x + 0.5, fy = y + 0.5, dx = (fx - 15) / 15;
        const top = dx * dx + ((fy - 6) / 6) ** 2 <= 1, bot = dx * dx + ((fy - 18) / 5) ** 2 <= 1;
        return top || bot || (fy >= 6 && fy <= 18 && Math.abs(fx - 15) <= 15);
      };
      const rows = [];
      for (let y = 0; y < H; y++) {
        let r = '';
        for (let x = 0; x < W; x++) {
          const leg = (y >= 21) && (x === 5 || x === 6 || x === 23 || x === 24);
          if (!fill(x, y)) { r += leg ? (y === 23 ? 'o' : x === 5 || x === 23 ? 'o' : 'K') : '.'; continue; }
          if (!fill(x - 1, y) || !fill(x + 1, y) || !fill(x, y - 1) || !fill(x, y + 1)) { r += 'o'; continue; }
          const fx = x + 0.5, fy = y + 0.5, dx = (fx - 15) / 12.6, mem = dx * dx + ((fy - 6 - (hit ? 0.6 : 0)) / 4.3) ** 2;
          const rimOut = ((fx - 15) / 15) ** 2 + ((fy - 6) / 6) ** 2;
          if (mem <= 1) {
            if (hit) r += mem < 0.18 ? '7' : mem < 0.45 ? '6' : mem > 0.8 ? 'W' : '6';
            else r += fy > 7.5 && mem > 0.55 ? '7' : (fx < 11 && fy < 5) ? 'W' : '6';
            continue;
          }
          if (rimOut <= 1 && fy < 9) { r += fx < 6 ? 'Y' : fx > 25 ? 'G' : 'y'; continue; }
          const by = fy - 6;                 // shell
          const band = ((fx - 15) / 15) ** 2 + ((fy - 16.5) / 5) ** 2;
          if (band > 0.82 && fy > 15) { r += fx < 6 ? 'Y' : fx > 25 ? 'G' : 'y'; continue; }
          const tri = Math.abs(((x + 3) % 8) - 4);  // zig-zag cord
          if (Math.abs(by - 2.6 - tri * 1.8) < 0.8 && by > 1.5 && by < 11) { r += fx > 25 ? 'S' : 'W'; continue; }
          r += fx < 5 ? 'R' : fx > 24 ? 'D' : 'r';
        }
        rows.push(r);
      }
      return rows;
    };
    A.def('mg_drumB', Q, mk(false), { ax: 15, ay: 24 }); A.def('mg_drumB_hit', Q, mk(true), { ax: 15, ay: 24 });
  }
  A.variant('mg_d_blue', { R: '#8ee0ff', r: '#3a8ee8', D: '#24479c' });
  A.variant('mg_d_green', { R: '#b8f06a', r: '#4cb43a', D: '#1d6a3a' });
  A.variant('mg_d_purple', { R: '#d6a8ff', r: '#9550dc', D: '#53288e' });
  D('mg_note', `
    ...ooo.
    ...oWWo
    ...oWoo
    ...oWo.
    ...oWo.
    .oooWo.
    oWWWWo.
    oWWWWo.
    .oooo..
  `, 3, 9);

  // ================= 7 SHELL SHUFFLE =================
  D('mg_cup', `
    .....oooooooooooo.....
    ....oRRRRrrrrrrDDo....
    ....oRWWrrrrrrrDDo....
    ...oRRWrrrrrrrrrDDo...
    ...oRRWrrrrrrrrrDDo...
    ...oYYYYyyyyyyyGGGo...
    ..oRRRrrrrrrrrrrDDDo..
    ..oRRWrrrrrrrrrrDDDo..
    ..oRRWrrrrrrrrrrDDDo..
    .oRRRrrrrrrrrrrrrDDDo.
    .oRRWrrrrrrrrrrrrDDDo.
    .oRRrrrrrrrrrrrrrDDDo.
    oRRRrrrrrrrrrrrrrrDDDo
    oYYYYYYyyyyyyyyyGGGGGo
    oyyyyyyyyyyyyyyGGGGGgo
    .oooooooooooooooooooo.
  `, 11, 16);

  // ================= 9 SKY FISHING =================
  D('mg_cloud', `
    ..............oooooo....................
    ...........oooWWWWWWoo.......ooooo......
    .....oooo.oWWWWWWWWWWWoo...ooWWWWWoo....
    ...ooWWWWoWWWWWWWWWWWWWWoooWWWWWWWWWo...
    ..oWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWoo.
    .oWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWCo
    oWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWCCo
    oWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWCCCco
    oCWWWWWWWWWWWCCWWWWWWWWWWWCCWWWWWCCCCcco
    .oCCCWWWWCCCCCCCCWWWWWCCCCCCCCCCCCCccco.
    ..occCCCCCcccccCCCCCCCCcccccCCCccccooo..
    ...ooocccooooooccccccccoooooccccooo.....
    ......ooo......oooooooo.....oooo........
  `, 20, 5);
  D('mg_hook', `
    ..oo...
    ..oSo..
    ..oSo..
    o.oSo..
    So.oSo.
    oSo.oSo
    .oSSSSo
    ..oooo.
  `, 3, 1);
  D('mg_fish', `
    .......oooooo.....
    oo...ooBBBBBBoo...
    obo.oBBBbbbbbbbo..
    obbobBbbbbbbWWbbo.
    obbbbbbbbbbbWebbbo
    obbbbbbbNbbbbbbbo.
    obbobNNNNNbbbboo..
    obo.oNNNNNNNoo....
    oo...ooooooo......
  `, 9, 5);
  D('mg_fish2', `
    .......oooooo.....
    .o...ooBBBBBBoo...
    .oo.oBBBbbbbbbbo..
    .obobBbbbbbbWWbbo.
    .obbbbbbbbbbWebbbo
    .obbbbbbNbbbbbbbo.
    .obobNNNNNbbbboo..
    .oo.oNNNNNNNoo....
    .o...ooooooo......
  `, 9, 5);
  A.variant('mg_f_orange', { B: '#ffd27a', b: '#ff9a3c', N: '#c0501c' });
  A.variant('mg_f_gold', { B: '#ffffff', b: '#ffe27a', N: '#ffb020' });
  A.variant('mg_f_pink', { B: '#ffd0ec', b: '#ff9ad8', N: '#d84a9a' });
  D('mg_boot', `
    ..oooooo....
    .okkkkkto...
    .oKkkkkto...
    .oKkkkkto...
    .oKkkkkto...
    .oKkkkkkoo..
    .oKkkkkkkkoo
    .oKKkkkkkkko
    .oKKKKKKKKKo
    oZZZZZZZZZZo
    oooooooooooo
  `, 6, 6);
  D('mg_chest', `
    ..oooooooooooo..
    .oMmmmmmmmmmmMo.
    oMmnnnnnnnnnnmMo
    oMmmmmmyymmmmmMo
    oyyyyyyYYyyyyyGo
    oMmmmmmyGmmmmmMo
    oMmmmmmmmmmmmmMo
    oMMmmmmmmmmmmMMo
    oyGMMMMMMMMMMyGo
    oooooooooooooooo
  `, 8, 5);
})();
