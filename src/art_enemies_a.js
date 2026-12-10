'use strict';
/* Enemy set A: forest, cave, desert, plant. Hand-authored pixel grids (all face RIGHT).
   Light comes from the top-left. Each creature has its own hue-shifted ramp and a coloured
   outline (lighter on lit edges). Numbered frames (e_tot1..4 etc.) are picked up by the
   Enemy base class as the walk / flight cycle. */
(() => {
  const A = J.art;
  // mk(palette) -> D(name, grid, ax, ay): anchor defaults to bottom-centre
  const mk = (pal) => (name, grid, ax, ay) => {
    const rows = Array.isArray(grid) ? grid : grid.split('\n').map((r) => r.trim()).filter((r) => r.length);
    for (const r of rows) {
      if (r.length !== rows[0].length) console.warn('ragged sprite', name, r);
      for (const ch of r) if (ch !== '.' && !pal[ch]) console.warn('sprite', name, 'unknown colour', ch);
    }
    A.def(name, pal, rows); const d = A.defs[name]; d.ax = ax ?? Math.floor(d.w / 2); d.ay = ay ?? d.h; return d;
  };
  const rowsOf = (g) => g.split('\n').map((r) => r.trim()).filter((r) => r.length);
  // stack a body on a set of legs, padded on top to height h (shorter legs = body sits lower = bob)
  // paint a part (rows, '.' = transparent) over a copy of base rows at (x, y)
  const over = (base, part, x, y) => { const g = base.map((r) => r.split('')); rowsOf(part).forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.' && g[y + j] && x + i >= 0 && x + i < g[y + j].length) g[y + j][x + i] = r[i]; }); return g.map((r) => r.join('')); };
  const blank = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));
  const stack = (h, body, legs) => { const b = rowsOf(body), l = rowsOf(legs), out = []; for (let i = b.length + l.length; i < h; i++) out.push('.'.repeat(b[0].length)); return out.concat(b, l); };

  // ================= FOREST =================
  // Toadstool Tot: a toddling mushroom with a springy spotted cap
  {
    const D = mk({
      o: '#4a0c2c', O: '#8a1838', H: '#ff9c78', r: '#ee3a3c', d: '#b81a3a', x: '#7c1040',
      W: '#ffffff', w: '#f6c4cc', T: '#fff6d8', t: '#f0d6a6', s: '#c8947a', k: '#5a2a34',
      e: '#2a1631', p: '#ff8f9c', f: '#c06a3a', F: '#7a3a26',
    });
    const body = `
      ......OOOOOO......
      ....OOHHHrrroo....
      ..OOHHWWrrrrWWdo..
      .OHHrWWWWrrrWWWdo.
      .OHrrWWWwrrrrWwddo
      OHrWrrwwrrrrrrdddo
      OrWWWrrrrrWWrdddxo
      orrWwrrrrWWWwddxxo
      .odddddddddwddxxo.
      ..ookxxxxxxxxkoo..
      ...kTTTTWeTTWetk..
      ...kTTTTeeTTeetk..
      ...kTppTTTTTTTtk..
      ...ktTTTTTxxTtsk..
      ....kstTTTTttsk...
    `;
    const legsA = `
      ...kFFk.kkkffk....
      ...kkkk....kkkk...
    `;
    const legsB = `
      .....kkFkkfk......
      .....kFFkffk......
      .....kkkkkkk......
    `;
    const legsC = `
      ...kffk.kkkFFk....
      ...kkkk....kkkk...
    `;
    const legsD = `
      .....kkfkkFk......
      .....kffkFFk......
      .....kkkkkkk......
    `;
    D('e_tot1', stack(18, body, legsA));
    D('e_tot2', stack(18, body, legsB));
    D('e_tot3', stack(18, body, legsC));
    D('e_tot4', stack(18, body, legsD));
    D('e_tot_flat', `
      .....OOOOOOOOOO.....
      ..OOOHHWWWrrrWWWooo.
      .OHHrrWWwrrrrrWwddo.
      OHrWWrrrrrrWWrrrdddo
      oddwwddddddwwddddxxo
      .okkxxxxxxxxxxxxkko.
      ..kTeeTTTTTTeeTtsk..
      ..kkkkkkkkkkkkkkkk..
    `);
  }
  // Acorn Knight: cap helmet pulled low, stern brow, round steel shield held in front
  {
    const D = mk({
      o: '#3a1a22', K: '#5a3420', k: '#8e5e3a', t: '#c08a52', T: '#e8c084',
      N: '#ffc884', n: '#f29c4a', m: '#c86a2a', M: '#8e3e1c', W: '#ffffff', e: '#1c1028',
      S: '#f4f8ff', s: '#aab6d2', Z: '#5e6a90', Y: '#ffe06a', G: '#d08a18', F: '#6e3a1e', f: '#a85e2c',
    });
    const body = `
      ........oo........
      .......otko.......
      .....ootTtkoo.....
      ...ootTtTtktkoo...
      ..otTtTtktktkKko..
      .otTtktktktkKkKKo.
      .oKkKkKkKkKkKKKKo.
      ..oNNnnnnnnnnnmo..
      ..oNnnnnMMnMMnmo..
      ..oNnnnnWenWennmo.
      ..onnnnnnnnnoooo..
      ..omnnnnnnnoSSSso.
      ...omnnnnnoSSYYsZo
      ...oMmmnnnoSsYGsZo
      ...oMMmmmnoZssssZo
      ....oMMMmmmoZZZZo.
    `;
    D('e_acorn1', stack(19, body, `
      ...oFFFo.offoooo..
      ...ooooo.oooo.....
    `));
    D('e_acorn2', stack(19, body, `
      ......oFooo.oooo..
      ......oFoffo......
      ......oooooo......
    `));
    D('e_acorn3', stack(19, body, `
      ...offfo.oFFoooo..
      ...ooooo.oooo.....
    `));
    D('e_acorn4', stack(19, body, `
      ......ofooo.oooo..
      ......ofoFFo......
      ......oooooo......
    `));
    D('e_acorn_flat', `
      ........oooo........
      ....oootTtTtkooo....
      ..ootTtktktktkKkoo..
      .oKkKkKkKkKkKkKKKKo.
      ..oNneenneennmoSYso.
      ..oMmmmmmmmmMMoZZo..
      ...oooooooooooooo...
    `);
  }

  // Spiderling: dangles head-down on a silk thread (anchor: top centre)
  {
    const pal = {
      o: '#2a1040', I: '#c896f6', E: '#9058d0', A: '#6232a0', a: '#431e74',
      W: '#ffffff', e: '#1c1028', r: '#ff5a78', w: '#e6dcf8', l: '#3a1858', L: '#7a4ab0',
    };
    const D = mk(pal);
    const body = rowsOf(`
      ........oooo........
      .......oIIEEo.......
      ......oIIEEEAo......
      ......oIrErAAo......
      ......oErrrAAo......
      ......oAErAAao......
      .......oAAaao.......
      ......oWWEEWWo......
      ......oWeEAWeo......
      ......oEEEAAao......
      .......owoowo.......
      ....................
      ....................
    `);
    // legs as pixel paths for the left side (mirrored to the right); near legs lit, far legs dark
    const spider = (name, legs) => {
      const g = body.map((r) => r.split(''));
      legs.forEach((path, i) => { for (let k = 0; k < path.length; k += 2) { const x = path[k], y = path[k + 1]; if (g[y]) { if (g[y][x] === '.') g[y][x] = i % 2 ? 'l' : 'L'; if (g[y][19 - x] === '.') g[y][19 - x] = 'l'; } } });
      D(name, g.map((r) => r.join('')), 10, 0);
    };
    spider('e_spider1', [[5, 6, 4, 5, 3, 4, 2, 3, 1, 3, 0, 4], [5, 7, 4, 7, 3, 6, 2, 6, 1, 7, 0, 8], [5, 8, 4, 9, 3, 9, 2, 10, 1, 11], [6, 10, 5, 11, 4, 12]]);
    spider('e_spider2', [[5, 6, 4, 5, 3, 4, 2, 4, 1, 5, 0, 6], [5, 7, 4, 7, 3, 7, 2, 8, 1, 9], [5, 8, 4, 9, 3, 10, 2, 11], [6, 10, 5, 11, 5, 12]]);
    spider('e_spider3', [[5, 6, 4, 5, 3, 5, 2, 6, 1, 7], [5, 7, 4, 8, 3, 8, 2, 9, 1, 10], [5, 9, 4, 10, 3, 11, 3, 12], [6, 10, 6, 11, 5, 12]]);
    spider('e_spider4', [[5, 6, 4, 5, 3, 4, 2, 4, 1, 5, 0, 6], [5, 7, 4, 7, 3, 7, 2, 8, 1, 9], [5, 8, 4, 9, 3, 10, 2, 11], [6, 10, 5, 11, 5, 12]]);
  }

  // Hoot Owl: perched and staring, then a wide-winged swoop
  {
    const D = mk({
      o: '#2e1a26', K: '#5a3424', k: '#8a5a3a', t: '#b9824e', T: '#e6b87e',
      c: '#f8e4b4', C: '#d6b282', Y: '#ffe04a', y: '#e89a1c', e: '#1c1028', W: '#ffffff',
      b: '#ffa02e', B: '#c8601a', f: '#e8a030',
    });
    D('e_owl_perch', `
      .oo...........oo.
      .oTo.........oKo.
      .oTtoooooooookKo.
      .oTtttttkkkkkkKo.
      oTtccccttcccckKKo
      otcYYYYctcYYYYcKo
      otcYWeeYbYWeeckKo
      otcYeeeYbYeeeckKo
      otTcYYcbBbYYckKKo
      .otkccCcBcCcckKo.
      .otkCcCcCcCcCkKo.
      .otkcCcCcCcCckKo.
      .okkCcCcCcCcCKKo.
      ..oKkcCcCcCckKo..
      ...ooKkkkkKKoo...
      ....offo.offo....
      ....oooo.oooo....
    `);
    // flight frames are assembled from a left wing (mirrored and darkened for the far wing) and the body
    const head = rowsOf(`
      oo........oo
      oTooooooooKo
      oTttttttkkKo
      otYYYttYYYKo
      otYWebbYWeKo
      otYeebBYeeKo
      otccccBcccKo
      .okcCcCcCKo.
      .okCcCcCkKo.
      ..oKcCcKKo..
      ...ofooofo..
    `);
    const dark = { T: 't', t: 'k', k: 'K' };
    const owl = (name, wing, bodyY) => {
      const w = rowsOf(wing), out = [];
      for (let y = 0; y < 16; y++) {
        const l = w[y] || '.........', h = head[y - bodyY] || '............';
        out.push(l + h + l.split('').reverse().map((c) => dark[c] || c).join(''));
      }
      D(name, out, 15, 15);
    };
    owl('e_owl1', `
      oo.......
      oTto.....
      otTtoo...
      .otTttoo.
      ..otTttko
      ...otTttk
      ....otTtk
      .....ottk
      ......ook
    `, 3);
    owl('e_owl2', `
      .........
      .........
      .........
      .........
      .........
      ..ooooooo
      ooTTTtttk
      otTtttkkk
      .oktkokko
      ..oo.o.o.
    `, 2);
    owl('e_owl3', `
      .........
      .........
      .........
      .........
      .......oo
      .....ooTt
      ...ootTtk
      ..otTttkk
      .otTtkkko
      otTtkkoo.
      otkkoo...
      ooo......
    `, 1);
    owl('e_owl4', `
      .........
      .........
      .........
      .........
      ooo......
      oTtooo...
      .otTttooo
      ..otttttk
      ...ookkkk
      .....oooo
    `, 2);
  }
  // ================= CAVE =================
  // Geode Golem: a hunched boulder with crystals on its back and lantern eyes (2 stomps)
  {
    const D = mk({
      o: '#2a2444', 9: '#cfd2ea', 7: '#9a9abe', 6: '#6e6c98', 8: '#4a4672',
      C: '#e6fbff', B: '#8ee0ff', b: '#3a8ee8', N: '#24479c', V: '#e6c4ff', v: '#9a56e0', X: '#53288e',
      x: '#fff07a', y: '#ffb02e', e: '#3a1820', r: '#ff5a4a', R: '#a81e2a',
    });
    const body = `
      .......o....oo........
      ......oCo..oVVo..o....
      .....oCBbo.oVvXooCo...
      .....oCBbo.oVvXoCBbo..
      ...oooCbNoooVvXoBbNoo.
      ..o999BbN977VvX7BbN66o
      .o9997777777777776666o
      o99777777777777666668o
      o9777777778888888866o.
      o9777777778xxx8xxx68o.
      o9777777778xex8xex688o
      o77777777776666666668o
      o77777777768989898668o
      o77777777666666666688o
      .o7777666666666666888o
      .o6666666666666688888o
      ..o86666666666888888o.
      ...oooo888888oooooo...
    `;
    const hurt = `
      ......................
      ......................
      ......o......o........
      .....oCo..o.oVo..o....
      ...ooobNoooovXoooNoo..
      ..o999bN8977vX87bN66o.
      .o9997777787777776666o
      o99777777877777666668o
      o9777777878888888866o.
      o9777777788rr888rr68o.
      o977777778rrer8rer688o
      o77777777776666666668o
      o77777777768888888668o
      o77777777689898989688o
      .o7777666666666666888o
      .o6666666666666688888o
      ..o86666666666888888o.
      ...oooo888888oooooo...
    `;
    const arm = `
      ..oooo..
      .o9977o.
      .o9776o.
      .o7766o.
      o977668o
      o976668o
      o766688o
      .oooooo.
    `;
    const legsA = `
      ..o6688o......o7766o..
      .o666888o....o977668o.
      .oooooooo....oooooooo.
    `;
    const legsB = `
      .....o688o..o776o.....
      .....o6688o.o7766o....
      ....o666888oo977668o..
      ....oooooooooooooooo..
    `;
    const legsC = `
      ..o7766o......o6688o..
      .o977668o....o666888o.
      .oooooooo....oooooooo.
    `;
    const legsD = `
      .....o776o..o688o.....
      .....o7766o.o6688o....
      ....o977668oo666888o..
      ....oooooooooooooooo..
    `;
    D('e_golem1', over(stack(22, body, legsA), arm, 3, 11));
    D('e_golem2', over(stack(22, body, legsB), arm, 2, 9));
    D('e_golem3', over(stack(22, body, legsC), arm, 1, 11));
    D('e_golem4', over(stack(22, body, legsD), arm, 2, 9));
    D('e_golem_hit', over(stack(22, hurt, legsA), arm, 2, 10));
  }

  // Glowworm: inches along, its tail lantern pulsing
  {
    const D = mk({
      o: '#173a2c', L: '#d2f884', l: '#84d040', j: '#4c9e30', z: '#2c7030',
      U: '#9a5210', i: '#ffffe0', f: '#fff27a', x: '#ffc83a', u: '#e8901c',
      W: '#ffffff', e: '#1c1028', p: '#ff8f9c',
    });
    const head = `
      ....x.x.
      .oooooo.
      oLLLlllo
      oLWelWeo
      olWelWeo
      oljjjjzo
      .oooooo.
    `;
    const bulbHi = `
      .UUU.
      UifxU
      UffxU
      UxxuU
      .UUU.
    `;
    const bulbLo = `
      .UUU.
      UfxxU
      UxxuU
      UxuuU
      .UUU.
    `;
    const flat = `
      oooooooo
      LlLlLlLl
      ljljljlj
      zjzjzjzj
      o.o.o.o.
    `;
    const arch = `
      ...oooo...
      ..oLlLlo..
      .oLljjlLo.
      oLljoojlLo
      ljzo..ojlj
      zjo....ozj
      oo......oo
    `;
    const worm = (name, mid, mx, my, bulb, bx, hx) => D(name, over(over(over(blank(20, 10), mid, mx, my), bulb, bx, 5), head, hx, 3));
    worm('e_worm1', flat, 5, 5, bulbLo, 0, 12);
    worm('e_worm2', arch, 4, 3, bulbHi, 1, 12);
    worm('e_worm3', flat, 5, 5, bulbHi, 0, 12);
    worm('e_worm4', arch, 4, 3, bulbLo, 1, 12);
  }

  // Mole Miner: peeks from its mound, pops up and lobs rocks
  {
    const D = mk({
      o: '#2e1a22', K: '#5a3626', k: '#8e5e42', t: '#bb8a62', H: '#f6c6a0', h: '#d08e72', p: '#ff7a9a',
      Y: '#fff2a4', y: '#ffc93a', G: '#d88a18', L: '#f0fdff', c: '#8ee0ff',
      W: '#ffffff', w: '#d8d0e0', e: '#1c1028', d: '#a06c40', D: '#6e4428',
      9: '#cfd2ea', 7: '#9a9abe', 6: '#6e6c98', 8: '#4a4672',
    });
    D('e_mole_peek', `
      .....ooooooo....
      ....oYYyyyyGo...
      ...oYYyyyoLcGo..
      ..oooooooooooooo
      ..otkWetkkWekKo.
      .ddokkkkkHHpodd.
      dDdddddddddddDdd
      oooooooooooooooo
    `);
    D('e_mole1', `
      ......oooo......
      .....o9977o.....
      ....o977768o....
      ....o776668o....
      .oo.o766688o.oo.
      oWwo.oooooo.oWwo
      owkoYYyyyyGGokwo
      .okoYyyyoLcGoko.
      .okoooooooooooo.
      .okttkWekkWekKo.
      ..otkkkkHHHpkKo.
      ..okkkkkHWWhKKo.
      ..oKkkkkkhhkKKo.
      .ddoKKkkkkKKodd.
      dDdddddddddddDdd
      oooooooooooooooo
    `);
    D('e_mole2', `
      ..................
      ..................
      ..................
      ..................
      ......oooooo......
      .....oYYyyyGGo....
      ....oYyyyyoLcGo...
      ....ooooooooooooo.
      ....ottkWekkWeKo..
      ..ooottkkkHHHpKoo.
      .okkkkkkkkHWWhkwWo
      ..oookkkkkkhhkowo.
      ....oKKkkkkkKKo...
      .ddddoKKKKKKodd...
      dDddddddddddddDd..
      oooooooooooooooo..
    `, 8);
    D('e_rock_small', `
      ..oooo..
      .o9977o.
      o997766o
      o977668o
      o776688o
      o766888o
      .o6888o.
      ..oooo..
    `);
  }
  // ================= DESERT =================
  // Sand Snake: a little cobra that rises from the sand and sways, tongue flicking
  {
    const D = mk({
      o: '#16382e', L: '#c4f274', l: '#5cc040', j: '#2f9038', O: '#ffa23c',
      T: '#fff4c4', t: '#ecca84', s: '#b88e52', Y: '#ffe04a', e: '#1c1028', W: '#ffffff', r: '#ff4a6a',
    });
    const base = rowsOf(`
      ......oooooo......
      .....oLLLllljo....
      ....oLLlllYelloo..
      ...oLlllllYellTto.
      ..oLlOllllooooooo.
      .oLlOlOlljtTTto...
      .oLOlllOljTTtso...
      .olllOlljjtTtso...
      ..olljjjjtTTso....
      ...oojjjtTtso.....
      .....oljtTso......
      .....oLjtTso......
      .....oLOjTTso.....
      .....oLljtTso.....
      .....oLljTTso.....
      .....oLOjtTso.....
      .....oLljTTso.....
      .....oLljtTso.....
      .....oLOjTTso.....
      .....oLljtTso.....
      .....oLljTTso.....
      .....oLljtTso.....
    `);
    const shift = (r, n) => (n > 0 ? '.'.repeat(n) + r.slice(0, r.length - n) : n < 0 ? r.slice(-n) + '.'.repeat(-n) : r);
    // a travelling wave runs up the body; the head and hood ride on top of it
    const snake = (name, k, tongue) => {
      let rows = base.map((r, y) => shift(r, Math.round(1.3 * Math.sin(k * Math.PI / 2 - Math.max(y, 9) * 0.5))));
      if (tongue) rows = over(rows, tongue, 16 + Math.round(1.3 * Math.sin(k * Math.PI / 2 - 4.5)), 3);
      D(name, rows);
    };
    snake('e_snake1', 0);
    snake('e_snake2', 1, `
      .r
      r.
    `);
    snake('e_snake3', 2);
    snake('e_snake4', 3, `
      rr
    `);
  }

  // Cactus Kid: a strutting saguaro with a flower hat; bristles before it fires needles
  {
    const D = mk({
      o: '#143a2e', L: '#bcf26e', l: '#58c040', j: '#2f9638', z: '#1c6c3a', T: '#fff6d8',
      P: '#ffb4de', p: '#e84a9a', Y: '#ffe04a', W: '#ffffff', e: '#1c1028', D: '#5a1030', r: '#ff6a7a',
      K: '#6e3a26', k: '#b0683c', n: '#5a3a1a', s: '#e0c890',
    });
    const body = `
      ........oPPo........
      .......oPYYpo.......
      ........oppo........
      ......oooooooo......
      .....oLLllljjzo.....
      .....oLlTjlljzo.....
      .oo..oLlWelWezo.....
      oLlo.oLlWelWezo..oo.
      oLjo.oLlljllTzo.oljo
      oTjoooLllDDljzo.oljo
      oLlllllljlljjzoooTjo
      .ojjjjLljlljjzllljjo
      ..ooooLTljlljzjjjzo.
      .....oLlljlljzoooo..
      .....oLlljlTjzo.....
      .....oLlljlljzo.....
      .....oLljjljjzo.....
      ......ozzzzzzo......
    `;
    D('e_cactus1', stack(21, body, `
      .....oKKo...okko....
      .....oooo...oooo....
    `));
    D('e_cactus2', stack(21, body, `
      .......oKooko.......
      .......oKKokko......
      .......ooooooo......
    `));
    D('e_cactus3', stack(21, body, `
      .....okko...oKKo....
      .....oooo...oooo....
    `));
    D('e_cactus4', stack(21, body, `
      .......okooKo.......
      .......okkoKKo......
      .......ooooooo......
    `));
    D('e_cactus_shoot', `
      ....................
      .....T..oPPo..T.....
      ......T.PYYp.T......
      .T....oooooooo....T.
      ..T..oLLllljjzo..T..
      T....oLlljlljzo....T
      .oo.ToLeelleezoT....
      oLloooLlWllWlzo..oo.
      oLjLloLlljlljzooolTo
      oTjjloLllDDljzlljljo
      oLllloLllDDljzjjjTjo
      .ojjjjLljlljjzjzzjo.
      T.ooooLTljlljzoooo.T
      ....ToLlljlljzoT....
      .T...oLlljlTjzo...T.
      .....oLlljlljzo.....
      ..T..oLljjljjzo..T..
      ......ozzzzzzo......
      .....oKKo..okko.....
      .....oKKo..okko.....
      .....oooo..oooo.....
    `);
    D('e_needle', `
      nnnnnn..
      nssTTTWn
      nnnnnn..
    `);
  }

  // Scarab: a jewel-shelled beetle that scuttles, then throws open its wing cases and flies
  {
    const D = mk({
      o: '#12303a', 4: '#b8fff0', 3: '#3ad0b8', 5: '#1e8e90', 6: '#175a74', v: '#8a6af0',
      Y: '#fff0a0', y: '#ffb82e', G: '#c8781a', W: '#ffffff', e: '#1c1028', k: '#3a2038',
      C: '#f4feff', c: '#a8e8f8', d: '#6ab8e0', h: '#2a4a5e',
    });
    const body = `
      ......oooooo......
      ....oo444433oo....
      ...o44433333o5o..Y
      ..o443333v33o55oYy
      .o4333vv3335o556yG
      .o333vv33355o566oo
      o3333333555o56WWeo
      oYYyyyyyyGGo66Weeo
      .oooooooooooooooo.
    `;
    D('e_scarab1', stack(11, body, `
      ...h....h....h....
      ..oo....oo..oo....
    `));
    D('e_scarab2', stack(11, body, `
      ..ooo..ooo..ooo...
    `));
    D('e_scarab3', stack(11, body, `
      ...h....h....h....
      ...oo..oo....oo...
    `));
    D('e_scarab4', stack(11, body, `
      ..ooo..ooo..ooo...
    `));
    // in flight the wing cases stay shut on the sprite and the gauzy wings blur above them
    const fly = (name, wings, wx, wy) => D(name, over(over(over(blank(22, 15), body, 4, 5), wings, wx, wy), `
      h....h....h
    `, 7, 14), 13, 15);
    fly('e_scarab_fly1', `
      .oo......oo.
      oCCo....oCCo
      oCcCo..oCCco
      .ocCcooCcdo.
      ..ocdoocdo..
      ...oo..oo...
    `, 6, 0);
    fly('e_scarab_fly2', `
      ..oooooo....
      .oCCCCccoo..
      oCcccccdddo.
      .oooddddoo..
      ....oooo....
    `, 0, 4);
  }

  // ================= PLANT =================
  // Snapvine: a snapping flytrap that lunges out of the ground on a leafy stem
  {
    const D = mk({
      o: '#2a1038', V: '#e4b0ff', v: '#a85ae6', X: '#6a2ea8', S: '#f8e0ff',
      L: '#dcff7e', l: '#7ad040', W: '#ffffff', w: '#d4d4ee', r: '#e8344c', D: '#8e1238', p: '#ff8aa8',
      Y: '#ffe04a', e: '#1c1028', n: '#143a2e', h: '#8ae05a', g: '#3aa83a', G: '#1d6a3a',
    });
    const stem = `
      ........nhgGn.......
      .........nhgn.......
      ...nn....nhgn....nn.
      ..nhhnn..nhgn..nnggn
      .nhhgggnnnhgnnngggGn
      ..nggggGGnhgnGGGGGn.
      ...nnnnnnnhgnnnnnn..
      .........nhgn.......
      .........nhgn.......
      ........nhggn.......
      ........nhgn........
      ........nhgn........
      ........nnnn........
    `;
    D('e_snap_closed', rowsOf(`
      ......oooooooo......
      ....ooVVVvvvvvoo....
      ...oVVSVvvvSvvvXo...
      ..oVVvvvvooovvvXXo..
      ..oVvvSvvvYeovSvXo..
      .oVvvvvvvvYevvvvXXo.
      .oVvvvvvvvvvvLLLLlo.
      .oVvSvvLLLLLLWlWlWo.
      .ovvvvLoWoWoWoWoWoo.
      .oXvvvllllllwlwlwlo.
      ..oXXvvvvvvvvllllo..
      ..oXXXvvvSvvvvXXXo..
      ...ooXXXXXXXXXXoo...
    `).concat(rowsOf(stem)));
    D('e_snap_open', rowsOf(`
      ......oooooooo......
      ....ooVVVvooovvoo...
      ...oVVSVvvvYeovvXo..
      ..oVVvvvvvvYevvvLLo.
      ..oVvvSvvLLLLLLLWlo.
      .oVvvvvLLWoWoWrroo..
      .oVvvvLlrrrrrrDDo...
      .oVvSvLrrrppprDo....
      .ovvvvlrrppppDDo....
      .oXvvvllrrrrrrDDo...
      ..oXXvvllWoWoWrroo..
      ..oXXXvvllllllWwlo..
      ...ooXXXXXXXvvlllo..
    `).concat(rowsOf(stem)));
  }
})();
