'use strict';
/* World 3 - Whispering Wilds (levels 11-15). Plan, beat lists, secrets and hints: docs/levels/world3.md.
   Rows: 0 = top; standard rooms are 17 tall with the ground surface on row 14 (Jamie stands on row 13).
   Nothing the player needs sits in rows 0-2 (under the HUD). Ropes hang from earth canopy chunks
   (rows 0-2), so nobody can stand above them and walk over a rope section. */
(() => {
  const R = J.RoomBuilder;
  // a river: clears the columns and fills them with water from `top` down
  const river = (m, x0, x1, top = 15) => { m.pit(x0, x1); m.liquid(x0, x1, top); };
  // an earth canopy chunk (rows 0..y1) that ropes hang from
  const canopy = (m, x0, x1, y1 = 2) => m.fill(x0, 0, x1, y1, '#');
  // a coin arc from (x0, y0) to (x1, y1) bulging `lift` tiles upward (n coins)
  const arc = (m, x0, y0, x1, y1, lift, n) => {
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      m.set(Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k - lift * Math.sin(k * Math.PI)), 'o');
    }
  };

  // ============================================================
  // LEVEL 11 - TANGLEVINE JUNGLE: swing across rivers and pits on jungle vines.
  // Debuts: cocomonk, fuzzpede, the Grapple Hook. Branching: canopy vines or the gorge floor.
  // ============================================================
  (() => {
    const W = 272;
    const m = new R(W);
    m.ground(0, W - 1);
    // ---- pits and rivers first (pit() clears whole columns) ----
    m.fill(39, 14, 45, 15, '.');                  // dry ditch with a floor (safe second swing)
    m.fill(60, 14, 66, 15, '.'); m.fill(60, 15, 66, 15, '^'); // thorn ditch (costs a heart)
    river(m, 77, 84);                             // first river: the first lethal swing
    river(m, 114, 131);                           // rope pair over the river
    river(m, 181, 183);                           // gorge stream under a perch (low road, jumpable)
    river(m, 207, 240, 14);                       // the Great River (set piece), brim-full so it shows from the tower
    m.pit(249, 256);                              // the last pit

    // ---- [A] a secret to the LEFT of the start: the trunk's base is soft ----
    m.fill(0, 6, 3, 13, '#');
    m.fill(2, 11, 3, 13, 'f');
    m.fill(0, 11, 1, 13, '.');
    m.set(0, 13, '+'); m.placed(1, 13, '1up'); m.coins(0, 11, 2);
    m.coins(4, 13, 2);                            // the coin pair runs into the soft face
    m.set(8, 13, '@');
    m.e(11, 10, 'seerblock');                     // first level of the world: the eye peeks at the soft trunk

    // ---- [B] calm: a hummock and a frog ----
    m.ground(12, 14, 13);
    arc(m, 11, 11, 15, 11, 1, 5);
    m.e(18, 13, 'frog');

    // ---- [C] INTRO 1: a vine over flat ground (see it, play with it) ----
    canopy(m, 20, 33);
    m.e(26, 3, 'rope:8:45:0');
    for (const [x, y] of [[22, 7], [24, 8], [26, 9], [27, 9], [29, 8], [31, 7]]) m.set(x, y, 'o');
    m.str(33, 8, '---'); m.coins(33, 7, 3);       // a perch only a swing reaches

    // ---- [D] INTRO 2: a vine over a dry ditch (fail safely) ----
    canopy(m, 37, 47);
    m.e(42, 3, 'rope:8:45:90');
    for (const [x, y] of [[40, 11], [42, 12], [44, 11], [46, 9], [47, 8], [48, 8]]) m.set(x, y, 'o');

    // ---- [E] cocomonk alone on flat ground: stomp a coconut to bounce up to him ----
    m.fill(50, 5, 57, 6, '#');
    m.e(54, 7, 'cocomonk');
    m.coins(51, 4, 6);                            // on the slab: a coconut bounce gets you there
    m.str(51, 10, 'b?b');

    // ---- [F] INTRO 3: a vine over a thorn ditch (costs a heart) ----
    canopy(m, 58, 68);
    m.e(63, 3, 'rope:8:45:0');
    for (const [x, y] of [[60, 11], [62, 12], [64, 12], [66, 11], [68, 9], [69, 8], [70, 8]]) m.set(x, y, 'o');

    // ---- [G] the first river (lethal) and gem 1 above the far bank ----
    canopy(m, 75, 91);
    m.e(80, 3, 'rope:8:45:180');
    m.str(89, 7, '--'); m.set(90, 6, '1');        // seen from the near bank; a high release lands it
    for (const [x, y] of [[78, 12], [80, 12], [82, 11], [84, 10]]) m.set(x, y, 'o'); // the swing...
    m.set(86, 7, 'o'); m.set(87, 6, 'o'); m.set(88, 6, 'o');                     // ...and the high trail to the gem

    // ---- [H] rest: blocks and a snapvine ----
    m.e(96, 13, 'snap');
    m.str(99, 10, '?'); m.lucky(100, 10, 'flame'); m.str(101, 10, '?');

    // ---- [I] fuzzpede alone under a log overhang: keep moving under it ----
    m.fill(103, 8, 110, 9, '#');
    m.e(107, 10, 'fuzzpede');
    m.coins(103, 12, 8);

    // ---- [J] DEVELOP: two vines with opposite swings over a wide river ----
    canopy(m, 112, 134);
    m.e(117, 3, 'rope:8:45:0');
    m.e(125, 3, 'rope:8:45:180');
    for (const [x, y] of [[114, 11], [116, 11], [118, 11], [121, 9], [123, 10], [125, 10], [127, 10],
      [129, 8], [130, 7], [131, 7], [132, 7], [133, 7], [134, 8]]) m.set(x, y, 'o');

    // ---- [K] CP1, the Grapple Hook debut ----
    m.set(134, 13, 'k');
    m.lucky(137, 10, 'grapple');
    // secret only the hook opens: a hook ring over the bell meadow; swing from it up to the gem-2 nest
    m.e(140, 5, 'hookring');
    m.str(144, 7, '--'); m.set(145, 6, '2'); m.set(144, 6, '+');
    // safe first use: a perch with coins over flat ground
    m.str(148, 9, '---'); m.coins(148, 8, 3);
    // forced use: the cliff. Its overhanging bamboo is the only way up (hook it, straight UP)
    m.str(154, 7, '---');
    m.fill(157, 7, 172, 13, '#');
    m.coinCol(155, 9, 3);
    m.coins(158, 6, 4);
    m.e(165, 4, 'bee:h:3');

    // ---- [L] BRANCH: the bamboo treetops (high road) or the gorge floor (low road) ----
    // high road (faster, more coins): thin bamboo perches; a slip drops you to the low road
    for (const [x, y] of [[175, 7], [181, 6], [187, 7], [193, 6]]) { m.str(x, y, '----'); m.coins(x, y - 1, 4); }
    m.e(191, 5, 'bee:v:2');                       // one bee bobs in the last gap: time the jump
    // low road (safer, slower): a stream, a heart block, a frog, a hidden 1UP (the gap in the coin row), a vine up the tower
    m.set(176, 10, 'o'); m.set(177, 10, 'o'); m.hidden(178, 10, '1up'); m.set(179, 10, 'o');
    m.coins(186, 13, 2);
    m.str(189, 10, 'b'); m.e(190, 10, 'heartblock'); m.str(191, 10, 'b');
    m.e(194, 13, 'frog');
    // the tower both roads meet on
    m.fill(199, 7, 206, 13, '#');
    m.col(198, 7, '|||||||');
    m.set(202, 6, 'k');                           // CP2: right before the set piece

    // ---- [N] SET PIECE: the Great River - four vines, leaping puffers, a waterfall ----
    canopy(m, 205, 243);
    m.e(238, 3, 'waterfall:12:2');
    m.e(211, 3, 'rope:8:45:0');
    m.e(219, 3, 'rope:8:45:180');
    m.e(227, 3, 'rope:8:45:0');
    m.e(235, 3, 'rope:8:45:180');
    m.e(215, 15, 'puffer:0'); m.e(223, 15, 'puffer:2'); m.e(231, 15, 'puffer:1');
    // coins sit on the measured flight paths between the vines (see the replay)
    for (const [x, y] of [[207, 5], [208, 6], [213, 7], [214, 6], [215, 5], [216, 5], [220, 6], [221, 4], [222, 4], [223, 5],
      [229, 7], [230, 6], [231, 6], [232, 5], [237, 5], [238, 4], [239, 5], [240, 6], [241, 8], [242, 10]]) m.set(x, y, 'o');
    // a bamboo perch high over the landing hides the hollow's door: only a high release lands on it
    m.str(241, 6, '-----');
    m.door(244, 5, { to: 'hollow', door: 0, secret: true, hidden: true });
    m.set(240, 4, 'o'); m.set(241, 4, 'o'); m.set(242, 5, 'o'); // the high trail splits off toward the perch
    m.door(259, 13, { hidden: true });

    // ---- [O] CONCLUDE: one last vine over a pit, a fuzzpede, a cocomonk, the bell ----
    canopy(m, 246, 258);
    m.e(252, 3, 'rope:8:45:90');
    for (const [x, y] of [[249, 11], [251, 12], [253, 12], [255, 10], [256, 9], [257, 8], [258, 8]]) m.set(x, y, 'o');
    m.fill(261, 5, 267, 6, '#');
    m.e(265, 7, 'cocomonk');
    m.coins(262, 4, 5);
    m.set(268, 13, 'E');

    const main = m.room({
      // ropes and the hook are not simulated by tools/reach.js; each hint is backed by tools/replays/L11_*.txt
      reachHints: [
        [75, 13, 87, 13],   // first river
        [75, 13, 90, 6],    // ...or a late release onto the gem-1 perch
        [139, 13, 145, 6],  // gem 2: Grapple Hook onto the hook ring, swing up to the nest (block at 138)
        [112, 13, 133, 13], // rope pair
        [153, 13, 156, 6],  // grapple the cliff overhang (block right before it)
        [206, 6, 242, 13],  // the Great River
        [206, 6, 243, 5],   // ...or a high release from the last vine onto the bamboo perch (secret door)
        [247, 13, 258, 13], // the last pit
      ],
    });

    // ---- bonus: Monkey Hollow - a red-coin ring and three vines over a thorn bed ----
    const b = new R(32, 15, { theme: 'jungle', indoor: true, bgwall: 'all', music: 'wilds' });
    b.fill(0, 0, 31, 1, '#'); b.ground(0, 31, 13); b.fill(0, 0, 0, 14, '#'); b.fill(31, 0, 31, 14, '#');
    b.door(2, 12, { to: 'main', door: 0 });
    b.e(5, 12, 'redring:heart:12');
    b.fill(8, 13, 20, 13, '^');
    b.fill(2, 2, 30, 2, '#');
    b.e(11, 3, 'rope:5:50:0'); b.e(17, 3, 'rope:5:50:180'); b.e(23, 3, 'rope:5:50:0');
    // red coins on the swing paths; two sit low (climb down the vine), one high (release late)
    for (const [x, y] of [[9, 8], [11, 9], [13, 7], [15, 7], [17, 9], [19, 5], [22, 6], [25, 4]]) b.e(x, y, 'redcoin');
    b.fill(26, 6, 30, 6, '#'); b.set(28, 5, '3'); b.coins(26, 5, 2);
    b.door(30, 5, { to: 'main', door: 1 });         // the way out is on the gem shelf...
    b.coins(23, 12, 5);
    b.door(29, 12, { to: 'main', door: 1 });        // ...and a second one below for a missed swing
    const hollow = b.room({ reachHints: [[7, 12, 25, 12], [7, 12, 27, 5]] });

    J.addLevel(11, {
      name: 'Tanglevine Jungle', short: '11 TANGLEVINE JUNGLE', theme: 'jungle', music: 'wilds', tagline: 'SWING ON THE JUNGLE VINES!', secrets: 4, par: 240,
      rooms: { main, hollow },
    });
  })();

  // ============================================================
  // LEVEL 12 - MURKMIRE SWAMP: in the murk everything that holds you sinks, so keep moving.
  // Debuts: bogglob, shellback (the turtle ferry), the Surf Board (the board is the one thing that never sinks).
  // ============================================================
  (() => {
    const W = 264;
    const m = new R(W, 17, { ambient: ['fog', 'fireflies'] });
    m.ground(0, W - 1);
    // a bog: bottomless murk, brim-full so it reads from anywhere on screen
    const bog = (x0, x1) => { m.pit(x0, x1); m.liquid(x0, x1, 14); };
    // ---- bogs first (pit() clears whole columns) ----
    m.fill(14, 14, 20, 15, '.');                  // [B] a dry ditch under the first logs
    bog(31, 42);                                  // [C] the log raft
    m.liquid(61, 64, 14); m.fill(61, 16, 64, 16, '#'); // [E] the bubble pool (it has a floor for the vent)
    bog(88, 111);                                 // [G] the sinking lifts
    bog(144, 149);                                // [I] falling planks
    bog(156, 189);                                // [K] SET PIECE: the turtle ferry
    bog(210, 213);                                // [M] the first surf (also a plain jump)
    bog(216, 260);                                // [N] the Mirror Bog (surf only) and the tunnel under the goal

    // ---- [A] calm start ----
    m.set(4, 13, '@');
    m.coins(7, 12, 3);

    // ---- [B] INTRO: planks that drop half a second after you step on them, over a dry ditch (safe) ----
    m.e(14, 14, 'plat:fall::2'); m.e(16, 14, 'plat:fall::2'); m.e(18, 14, 'plat:fall::3');
    m.coins(14, 12, 7);

    // ---- [C] the plank raft over the bog: keep walking; the gap in the coins hides a 1UP ----
    for (let x = 31; x <= 41; x += 2) m.e(x, 14, 'plat:fall::2');
    m.coins(31, 12, 5); m.coins(37, 12, 6);
    m.hidden(36, 10, '1up');

    // ---- [D] a Frost Mint and the bogglob, alone on flat ground ----
    m.str(45, 10, '?'); m.lucky(46, 10, 'frost'); m.str(47, 10, '?');
    m.e(55, 13, 'bogglob');

    // ---- [E] the bubble pool: jump it, or ride a bubble up to the mossy shelf (gem 1) ----
    m.e(62, 15, 'bubblespawner:110:10:0.9');
    m.coinCol(62, 7, 4);                          // the coins climb with the bubbles
    m.fill(65, 6, 69, 6, '#'); m.set(67, 5, '1'); m.set(69, 5, '+');

    // ---- [F] rest, then CP1 ----
    m.e(72, 13, 'bogglob'); m.e(79, 13, 'bogglob'); // two bogglobs now
    m.set(84, 13, 'k');

    // ---- [G] DEVELOP: lifts that sink while you stand on them (too long and the bog takes you) ----
    for (const [x, y] of [[90, 11], [95, 10], [100, 11], [105, 10], [110, 11]]) { m.e(x, y, 'lift:5:3'); m.coins(x - 1, y - 2, 3); }
    m.str(99, 5, '--'); m.e(100, 4, 'owl');       // an owl on a snag swoops at the middle lift

    // ---- [H] the mud mound: its soft face hides the bog-cellar door (secret, gem 2) ----
    m.fill(118, 10, 123, 13, '#');
    m.fill(118, 11, 122, 13, 'f');                // soft mud: walk into it and the door shimmers into view
    m.door(121, 13, { to: 'cellar', door: 0, secret: true, hidden: true });
    m.coins(114, 13, 3);                          // the coin line runs into the soft face
    m.door(127, 13, { hidden: true });            // the cellar's way back out
    // a heart before the planks
    // balloon block (World 3's new block): float up the coin trail to a hidden snag with a 1UP (secret)
    m.e(129, 10, 'balloonblock'); m.coinCol(128, 6, 3);
    m.str(126, 5, '----'); m.placed(127, 4, '1up'); m.set(128, 4, '+');
    m.lucky(136, 10, 'heart');

    // ---- [I] falling planks over a short bog, then CP2 ----
    m.e(144, 13, 'plat:fall::2'); m.e(147, 13, 'plat:fall::2');
    m.e(143, 11, 'bridgeblock:r:6');               // ...or bonk the bridge block and walk its planks (7 s)
    m.coins(144, 10, 6);                          // on the bridge line
    m.set(153, 13, 'k');

    // ---- [K] SET PIECE: the turtle ferry - three shellbacks in relay across the great bog ----
    m.e(156, 14, 'shellback:9:1.4:0');
    m.e(167, 14, 'shellback:9:1.4:3.1416');
    m.e(178, 14, 'shellback:9:1.4:0');
    m.coins(158, 12, 7); m.coins(169, 12, 7); m.coins(180, 12, 7);
    m.str(171, 6, '--'); m.e(172, 5, 'owl');
    m.str(182, 6, '--'); m.e(183, 5, 'owl');

    // ---- [L] the far bank: a snapvine, then the Surf Board block ----
    m.e(194, 13, 'snap');
    m.str(204, 10, '?'); m.lucky(205, 10, 'surf'); m.str(206, 10, '?');

    // ---- [M] safe first surf: a small pool you could also jump ----
    m.coins(210, 13, 4);

    // ---- [N] TWIST: the Mirror Bog - only the board crosses it; hop the thorn clumps ----
    for (const x of [223, 230, 237]) { m.fill(x, 14, x, 16, '#'); m.set(x, 13, '^'); arc(m, x - 1, 12, x + 1, 12, 2, 3); }
    m.coins(218, 13, 3); m.coins(225, 13, 3); m.coins(232, 13, 3); m.coins(239, 13, 2);
    // the goal bank: a bamboo step, then the mud slab with the bell
    m.str(243, 11, '---');
    m.fill(247, 8, 263, 10, '#');
    m.set(258, 7, 'E');
    // ---- [O] gem 3: the board also slips into the low tunnel under the slab (current-river spot) ----
    m.e(248, 14, 'current:13:l:2');               // surf lock: a fast current pours out of the tunnel
    m.coins(249, 13, 9);
    m.fill(261, 11, 263, 16, '#'); m.set(260, 13, '3'); m.set(259, 13, '+');

    const main = m.room({
      // bubbles, lifts, turtles and the board are not simulated by tools/reach.js;
      // each hint is backed by tools/replays/L12_*.txt
      reachHints: [
        [60, 13, 67, 5],    // bubble ride to the gem-1 shelf
        [87, 13, 112, 13],  // sinking lifts
        [155, 13, 190, 13], // the turtle ferry
        [215, 13, 244, 10], // surf the Mirror Bog to the bamboo step (block at 205)
        [215, 13, 260, 13], // ...and on into the tunnel (gem 3)
      ],
    });

    // ---- bonus: the Bog Cellar - a P-switch turns the coins into stairs and the bricks into coins ----
    const b = new R(30, 15, { theme: 'swamp', indoor: true, bgwall: 'all', music: 'wilds' });
    b.fill(0, 0, 29, 1, '#'); b.ground(0, 29, 13); b.fill(0, 0, 0, 14, '#'); b.fill(29, 0, 29, 14, '#');
    b.door(2, 12, { to: 'main', door: 0 });
    b.e(5, 12, 'pswitch:10');
    for (const [x, y] of [[8, 11], [11, 9], [14, 7]]) b.str(x, y, 'ooo'); // coin stairs
    b.fill(17, 7, 26, 7, '#'); b.fill(18, 2, 18, 6, 'b'); b.set(23, 6, '2');
    b.fill(18, 11, 23, 12, 'b');                  // brick heaps: a coin rush while the switch runs
    b.door(26, 12, { to: 'main', door: 1 });
    const cellar = b.room({ reachHints: [[5, 12, 23, 6]] });

    J.addLevel(12, {
      name: 'Murkmire Swamp', short: '12 MURKMIRE SWAMP', theme: 'swamp', music: 'wilds', tagline: 'KEEP MOVING IN THE MURK!', secrets: 5, par: 260,
      rooms: { main, cellar },
    });
  })();
})();
