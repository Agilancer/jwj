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

    // tools/reach.js simulates the ropes, the hook ring and the Grapple Hook, so this room needs no hints.
    // The swings are still played for real by tools/replays/L11_*.txt (see docs/levels/world3.md).
    const main = m.room();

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
    // reach.js does not see the drop from the shelf past the last vine (tools/replays/L11_hollow.txt)
    const hollow = b.room({ reachHints: [[27, 5, 24, 12]] });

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
      // tools/reach.js simulates the bubbles, lifts, logs and the Surf Board, but not these two;
      // each hint is backed by tools/replays/L12_*.txt
      reachHints: [
        [129, 13, 128, 4],  // balloon block ride up to the snag (secret, 1-up)
        [155, 13, 190, 13], // the turtle ferry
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

  // ============================================================
  // LEVEL 13 - SUNKEN TEMPLE: swim the flooded temple, find the key and the switches that open its dry chambers.
  // The first swim level. Debuts: chomper (Snapjaw), voltel (eel). Key / backtrack: the key lies in the
  // switch vault beside the sealed temple door. Rows: a thick roof (rows 0-3, under the HUD), the
  // waterline on row 10 (dry floors sit on it or one row above), the sunken floor on row 18, so Jamie
  // swims rows 10-17 and the whole depth stays on screen. Chains hang by every way out of the water.
  // ============================================================
  (() => {
    const W = 220, H = 20, S = 10;
    const m = new R(W, H, { theme: 'temple', indoor: true, bgwall: 'all' });
    m.fill(0, 0, W - 1, 3, '#');                  // the temple roof (no flying over anything)
    m.liquid(16, 192, S);                          // the flood
    m.fill(16, 18, 192, H - 1, '#');              // the sunken floor
    const chain = (x) => m.col(x, 4, '::::::');   // a chain from the roof down to the waterline

    // [A] the porch: dry, torches, a sign, the Frost Mint
    m.fill(0, S, 15, H - 1, '#');
    m.set(3, 9, '@');
    m.set(1, 6, 'T'); m.set(15, 6, 'T');
    m.set(7, 6, '?'); m.lucky(8, 6, 'frost'); m.set(9, 6, '?');
    m.e(12, 9, 'signpost:TAP_JUMP_TO_SWIM_UP|HOLD_DOWN_TO_DIVE');

    // [B] the flooded hall: broken pillars with crystals, the Snapjaw alone over a chest
    m.pillar(24, 15, 17); m.set(24, 14, 'C');
    m.pillar(33, 12, 17); m.set(34, 11, 'C');
    m.pillar(50, 14, 17); m.set(50, 13, 'C');
    m.coins(17, 11, 6, 2);                        // a first shallow dive
    m.coins(27, 11, 5); m.coins(37, 11, 5); m.coins(45, 11, 4);
    m.e(41, 15, 'chomper:3');                      // debut: it gnashes, then lunges - dodge, then bop it
    m.e(42, 17, 'chest:coins10');                  // the treasure it guards
    m.e(54, 17, 'crab');

    // [C] the shrine: checkpoint, the vault door, the Tiny Tonic, the sealed temple door (lock)
    m.fill(59, 9, 72, H - 1, '#'); chain(58);
    m.set(61, 8, 'k');
    m.set(60, 5, 'T'); m.set(71, 5, 'T');
    m.lucky(65, 5, 'tiny');
    m.door(68, 8, { to: 'vault', door: 0 });
    m.fill(73, 4, 77, H - 1, '#');                // the temple door: a 5-thick wall...
    m.fill(73, 7, 77, 8, '.'); m.e(73, 7, 'lock:2'); // ...with one passage, sealed by the lock
    // gem 2: a grotto in the foot of the wall, through a hole only Tiny Jamie fits
    m.fill(74, 15, 76, 17, 'w'); m.set(77, 17, 'w'); m.set(75, 17, '2'); m.set(75, 15, '+');
    m.set(79, 17, 'o'); m.set(80, 17, 'o');

    // [D] the eel gallery: the voltel alone, then a gate of two vertical eels under a low roof
    m.e(88, 14, 'voltel:5:0');
    m.coins(84, 11, 8);
    m.set(83, 17, 'C');
    m.fill(96, 4, 108, 11, '#');                  // the low roof: the only way on is under it
    m.e(100, 14, 'voltel:4:0:v'); m.e(104, 14, 'voltel:4:0.5:v');
    m.coins(97, 15, 2); m.coins(102, 15, 1); m.coins(106, 15, 2);
    m.e(113, 16, 'jelly:3');
    m.coins(110, 11, 3); m.coins(115, 11, 3);

    // [E] the ledge: checkpoint 2, then a dive into the undertow
    m.fill(119, 9, 126, H - 1, '#'); chain(118);
    m.set(121, 8, 'k'); m.set(124, 5, 'T');

    // [F] SET PIECE - the Undertow: a roofed channel where the current sweeps Jamie right through a
    // slalom of columns, jellies and a Snapjaw. Halfway there is a calm pool (no current) with a Frost
    // block that freezes everything on screen for 6 s. Holding left against the current slows him down.
    m.fill(129, 4, 186, 9, '#');                  // roofed: no air, no flying
    m.e(129, S, 'windzone:22:8:5:0');             // current, part 1 (x 129-150)
    m.e(158, S, 'windzone:29:8:5:0');             // current, part 2 (x 158-186)
    m.fill(135, 10, 136, 13, '#');                                            // 1: pass low
    m.fill(142, 15, 143, 17, '#'); m.set(142, 14, '^'); m.set(143, 14, '^');   // 2: pass high
    m.e(147, 12, 'jelly:2');                     // hangs high: dive early
    m.fill(150, 10, 151, 13, '#');                                            // 3: pass low
    m.e(154, 13, 'frostblock'); m.set(155, 17, 'C');                          // the calm pool
    m.fill(160, 14, 161, 17, '#'); m.set(160, 13, '^'); m.set(161, 13, '^');   // 4: pass high
    m.e(166, 13, 'chomper:2');
    m.fill(170, 10, 171, 13, '#');                                            // 5: pass low
    m.e(175, 17, 'jelly:2');                     // lurks low: rise early
    m.fill(180, 15, 181, 17, '#'); m.set(180, 14, '^'); m.set(181, 14, '^');   // 6: pass high
    // the line through it, in coins
    for (const [x, y] of [[131, 11], [133, 14], [135, 16], [137, 16], [139, 14], [141, 12], [143, 11], [145, 13], [148, 14],
      [150, 15], [152, 16], [154, 15], [156, 13], [158, 11], [160, 11], [162, 11], [164, 11], [168, 15], [170, 16], [172, 16],
      [174, 14], [177, 12], [180, 12], [182, 12], [184, 12]]) m.set(x, y, 'o');

    // [G] the dry exit hall: a bomb block hangs under a sealed alcove (the bonus shaft door), then the goal
    m.fill(193, 9, W - 1, H - 1, '#'); chain(192);
    m.set(195, 5, 'T'); m.set(213, 5, 'T');
    m.fill(198, 4, 206, 6, '#'); m.fill(199, 3, 205, 5, '.');  // the alcove (three rows tall)...
    m.set(200, 6, 'x'); m.set(202, 6, 'x'); m.e(201, 6, 'bombblock'); // ...its floor: cracked, with the bomb
    m.door(204, 5, { to: 'shaft', door: 0 }); m.set(200, 5, '+'); m.coins(201, 4, 2);
    m.door(209, 8);                                 // back from the shaft
    m.set(215, 8, 'E');
    const main = m.room({ swim: true });

    // ---- the vault: a dry switch puzzle. Red switch A lays the low bridge (and shuts the key cage);
    // switch B over the far floor opens the cage (and drops the bridge); B again to go home.
    // Gem 1: while the cage is open, red stairs lead up to a high walkway; switch C over it lays a
    // high bridge back over the pit to the gem ledge. ('on' blocks are solid until a switch is hit,
    // 'off' blocks after.) A, B and the cage are too low to jump from up to the high bridge.
    const v = new R(44, 19, { theme: 'temple', indoor: true, bgwall: 'all' });
    v.fill(0, 0, 43, 1, '#'); v.ground(0, 43, 16); v.fill(0, 0, 0, 18, '#'); v.fill(43, 0, 43, 18, '#');
    v.pit(10, 18); v.fill(10, 0, 18, 1, '#');
    v.door(2, 15, { to: 'main', door: 0 });
    v.set(1, 11, 'T'); v.set(42, 11, 'T');
    v.e(6, 15, 'signpost:A_RED_SWITCH_FLIPS|EVERY_RED_BLOCK');
    v.e(4, 13, 'switch:red');                                   // A
    for (let x = 10; x <= 18; x++) v.e(x, 16, 'sblock:red:off'); // the low bridge
    v.e(24, 13, 'switch:red');                                  // B
    for (let y = 13; y <= 15; y++) { v.e(34, y, 'sblock:red:off'); v.e(38, y, 'sblock:red:off'); }
    for (let x = 34; x <= 38; x++) v.e(x, 12, 'sblock:red:off'); // the key cage
    v.e(36, 15, 'key');
    for (let x = 28; x <= 30; x++) { v.e(x, 13, 'sblock:red:on'); v.e(x - 3, 10, 'sblock:red:on'); } // the stairs
    v.fill(19, 7, 23, 7, '#'); v.e(21, 4, 'switch:red');        // the walkway, switch C over it
    for (let x = 9; x <= 18; x++) v.e(x, 7, 'sblock:red:off');  // the high bridge
    v.fill(5, 7, 8, 7, '#'); v.set(6, 6, '1'); v.set(7, 6, '+');
    v.coins(11, 14, 7); v.coins(11, 6, 6);
    const vault = v.room();

    // ---- bonus: the Well - a deep shaft of coins with gem 3 at the bottom ----
    const s = new R(20, 40, { theme: 'temple', indoor: true, bgwall: 'all' });
    s.fill(0, 0, 19, 1, '#'); s.fill(0, 0, 1, 39, '#'); s.fill(18, 0, 19, 39, '#');
    s.liquid(2, 17, 8); s.fill(2, 38, 17, 39, '#');
    s.fill(2, 7, 5, 7, '#'); s.door(3, 6, { to: 'main', door: 1 });
    s.fill(14, 7, 17, 7, '#'); s.door(16, 6, { to: 'main', door: 2 });
    s.col(6, 2, '::::::'); s.col(13, 2, '::::::');
    s.set(2, 4, 'T'); s.set(17, 4, 'T');
    for (let i = 0; i < 6; i++) { const y = 11 + i * 4, x = i % 2 ? 11 : 6; s.coins(x, y, 3); s.coins(x, y + 1, 3); }
    s.fill(2, 20, 5, 20, '#'); s.fill(14, 26, 17, 26, '#'); s.set(4, 19, 'C'); s.set(15, 25, 'C');
    s.e(13, 17, 'jelly:3'); s.e(5, 30, 'jelly:3');
    s.coinCol(9, 30, 6); s.coinCol(10, 30, 6);
    s.set(9, 37, '3'); s.set(10, 37, '+'); s.set(8, 37, 'C');
    const shaft = s.room({ swim: true });

    J.addLevel(13, {
      name: 'Sunken Temple', short: '13 SUNKEN TEMPLE', theme: 'temple', music: 'underwater', tagline: 'DIVE IN AND FIND THE KEY!', secrets: 4, par: 300,
      rooms: { main, vault, shaft },
    });
  })();
  // ============================================================
  // LEVEL 14 - THUNDER FALLS: climb the cliffs beside the falls, blasted upward by barrel cannons.
  // Debuts: puffseed, the Seed Pouch. Blocks: liftblock, clockblock, domino.
  // One tall room (64 rows): the start pool is at the bottom left (Jamie stands on row 59) and the
  // summit bell at the top right (row 9). At the basin the route forks: a barrel salvo up the open
  // falls (fast) or the back cave inside the crest (Hard Hat, the soil pocket with gem 2 and the lift
  // to the grotto bonus room with gem 3). Both meet on the crest for the Thunder Run.
  // ============================================================
  (() => {
    const W = 222, H = 64;
    const m = new R(W, H, { theme: 'falls' });
    const cliff = (x0, x1, top) => m.fill(x0, top, x1, H - 1, '#');
    // ---- terrain: terraces up the falls ----
    cliff(0, 25, 60);                 // T0: the start pool shore (stand 59)
    cliff(26, 46, 52);                // T1 (stand 51)
    m.liquid(47, 58, 53);             // the plunge river under the first falls
    cliff(59, 69, 52);                // T1b
    cliff(70, 96, 44);                // T2: the undercliff floor (stand 43)
    m.fill(81, 32, 96, 35, '#');      // the slab over the seed cave (its top is T3's floor)
    m.fill(81, 0, 84, 31, '#');       // the great cliff: from the slab up to the sky, so T3 is only reached from below
    cliff(97, 113, 32);               // T3: the vista (stand 31)
    cliff(114, 127, 36);              // the basin (stand 35): the fork
    cliff(128, 161, 13);              // the crest (stand 12)
    m.fill(122, 13, 127, 13, '#');    // the crest lip over the basin
    m.liquid(162, 194, 15);           // the Thunder Falls chasm
    cliff(195, 221, 10);              // the summit (stand 9)
    m.fill(160, 0, 211, 4, '#');      // the brow: a rock ceiling over the Thunder Run (no flying over it)

    // ---- [A] the start pool: the puffseed debut (one springy bounce up to a coin ledge) ----
    m.set(3, 59, '@');
    m.e(11, 59, 'puffseed:5');
    m.str(13, 53, '----'); m.coins(13, 52, 4);
    m.coinCol(11, 54, 3);
    m.str(18, 56, '?c?');

    // ---- [B] the first cannon: a hold barrel blasts Jamie up the 8-row cliff ----
    m.e(25, 59, 'barrel:u:hold:7');
    m.coinCol(25, 53, 5);
    m.coins(28, 51, 6);
    m.e(37, 47, 'gull');

    // ---- [C] the first falls: an aiming barrel sweeps right / up-right over the plunge river.
    // Right crosses; up-right lands on the spray ledge with gem 1 (secret). ----
    m.e(50, 0, 'waterfall:53:4');
    m.e(45, 50, 'barrel:r:aim:13:ur');
    m.coins(48, 50, 9);
    m.str(52, 44, '-------'); m.set(54, 43, '1'); m.set(56, 43, '+'); m.coins(52, 43, 2);
    m.e(64, 46, 'gull');
    m.coins(60, 51, 3);

    // ---- [D] a geyser up to the porch under the great cliff, CP1 and the Seed Pouch debut ----
    m.e(68, 51, 'geyser:5:150:0');
    m.coinCol(68, 45, 5);
    m.set(71, 43, 'k');
    m.str(73, 40, '?'); m.lucky(74, 40, 'seed'); m.str(75, 40, '?');
    m.e(76, 43, 'signpost:B_PLANTS_A_BEANSTALK|HOLD_UP_TO_CLIMB_IT');
    // safe first use: a plain 5-tile stalk up to a coin shelf on the cliff foot
    m.str(78, 39, '---'); m.coins(78, 38, 3);
    // forced use: the seed cave. A soil patch under the one hole in the slab; its 10-tile stalk
    // grows up through the hole to T3 (rows 31-35). The cave is 8 rows tall and the hole's lips
    // hang to row 36 (no jump gets a head into it), the hole is 7-8 tiles from the cave mouth and
    // the back wall (no wall-kick reaches it), the lips stop anything sliding along the ceiling
    // into it, and the great cliff closes T3 off up to the sky.
    m.e(88, 43, 'soil');
    m.fill(88, 32, 88, 35, '.'); m.set(87, 36, '#'); m.set(89, 36, '#'); // the hole, with a lip each side
    m.coinCol(88, 35, 6);
    m.e(100, 0, 'waterfall:32:3');

    // ---- [E] the vista: two puffseeds lift Jamie to a coin perch ----
    m.e(101, 31, 'puffseed:6');
    m.e(108, 31, 'puffseed:6:1.5');
    m.str(103, 24, '----'); m.coins(103, 23, 4);
    m.coinCol(101, 27, 3); m.coinCol(108, 27, 3);

    // ---- [F] the basin and the fork (CP2) ----
    m.set(114, 35, 'k');
    // route A (open falls): a hold cannon, an aiming cannon (right: the ledge behind the Great
    // Falls; up-right: the last cannon), then 10 tiles up past a bee to the crest lip
    m.e(122, 14, 'waterfall:22:5');
    m.e(117, 35, 'barrel:u:hold:8');
    m.e(117, 27, 'barrel:u:aim:6:r');
    m.e(121, 23, 'barrel:u:hold:10');
    m.e(121, 18, 'bee:h:2');
    m.str(122, 29, '------'); m.coins(123, 28, 4);
    m.coinCol(121, 15, 3);
    // route B (the back cave): carved into the crest, entered by a low tunnel from the basin
    m.fill(128, 33, 131, 35, ',');                    // tunnel
    m.fill(132, 16, 151, 35, ',');                    // the cave
    m.fill(152, 33, 157, 35, ',');                    // the lift passage
    m.fill(154, 23, 157, 32, ',');                    // the lift shaft
    m.fill(158, 23, 160, 25, ',');                    // the grotto alcove
    m.fill(129, 20, 135, 25, '#'); m.fill(130, 21, 134, 24, ','); m.set(133, 25, ','); // the soil pocket (open only below)
    m.coins(128, 34, 3);
    m.str(134, 32, '?'); m.lucky(135, 32, 'hardhat'); m.str(136, 32, '?');
    // secret only the seed opens: a soil patch under the pocket's hole (gem 2)
    m.e(133, 35, 'soil');
    m.set(131, 24, '2'); m.set(132, 24, '+'); m.coinCol(133, 27, 5);
    // the climb: ledges up to a vine that pokes out on the crest
    m.str(140, 33, '------');
    m.fill(146, 29, 151, 29, '#');
    m.e(150, 30, 'cocomonk');
    m.str(136, 26, '------'); m.coins(137, 25, 3);
    m.str(145, 22, '------');
    m.e(147, 16, 'fuzzpede');
    m.str(137, 19, '-----');
    m.col(140, 13, '||||||');
    // the lift: pound it (Hard Hat) to ride up the shaft to the grotto door (secret, gem 3)
    m.e(153, 35, 'signpost:STAND_ON_THE_LIFT|DOWN+B_IN_AIR_POUNDS');
    m.e(155, 35, 'liftblock:9');
    m.door(159, 25, { to: 'grotto', door: 0, secret: true });
    m.coins(156, 24, 2);

    // ---- [G] the crest: CP3, a clock block, an owl ----
    m.door(148, 12, { hidden: true });               // where the grotto lets Jamie out
    m.str(132, 9, '--'); m.e(133, 8, 'owl');
    m.set(154, 12, 'k');
    m.e(157, 9, 'clockblock:10');
    m.coins(143, 12, 3);

    // ---- [H] SET PIECE: the Thunder Run - four cannons across the chasm under the brow ----
    m.e(161, 12, 'barrel:r:hold:6');
    m.e(167, 12, 'barrel:r:aim:9:u');                 // right: on; up-right: the brow ledge (1UP, secret)
    m.str(171, 8, '-----'); m.placed(173, 7, '1up'); m.set(174, 7, '+');
    m.e(176, 12, 'barrel:ur:hold:5');
    m.e(182, 10, 'plat:fall::2:::log');               // a log on the falls' lip: it tips half a second after you land
    m.e(185, 6, 'bee:v:2');
    m.e(187, 8, 'barrel:r:hold:7');
    m.e(165, 5, 'waterfall:10:3');
    m.e(190, 5, 'waterfall:10:5');
    m.coins(162, 12, 4); m.coins(168, 12, 7); m.coins(188, 8, 6);

    // ---- [I] the summit: a domino run, then the bell ----
    for (let x = 200; x <= 208; x += 2) m.e(x, 6, 'domino:a');
    m.e(210, 6, 'domino:a:1up');
    m.coins(199, 9, 3);
    m.set(217, 9, 'E');
    const main = m.room({ bgRects: [[128, 16, 160, 35], [140, 13, 140, 15]] }); // the back cave's rock wall shows behind its ledges, coins and vine

    // ---- bonus: the grotto behind the falls - a barrel-aim puzzle ----
    // G1 (aim up / up-right / right): up -> G2 (aim right / down-right): right -> G4 (aim right /
    // up-right): right -> the gem shelf and the way out. G1 up-right -> G3 -> the 1UP chest ledge.
    const g = new R(34, 18, { theme: 'falls', indoor: true, bgwall: 'all', music: 'wilds' });
    g.fill(0, 0, 33, 1, '#'); g.ground(0, 33, 15); g.fill(0, 0, 0, 17, '#'); g.fill(33, 0, 33, 17, '#');
    g.e(21, 2, 'waterfall:13:4');
    g.door(3, 14, { to: 'main', door: 1 });
    g.e(6, 14, 'barrel:u:aim:8:r');
    g.e(6, 6, 'barrel:r:aim:7:dr');
    g.e(11, 9, 'barrel:r:hold:6');
    g.fill(17, 11, 21, 11, 'X'); g.e(19, 10, 'chest:1up'); g.coins(17, 10, 2);
    g.e(13, 6, 'barrel:r:aim:10:ur');
    g.fill(25, 8, 32, 8, 'X'); g.set(27, 7, '3'); g.coins(25, 7, 2);
    g.door(30, 7, { to: 'main', door: 0 });
    g.coins(8, 6, 4); g.coins(15, 6, 6); g.coins(9, 14, 8);
    const grotto = g.room();

    J.addLevel(14, {
      name: 'Thunder Falls', short: '14 THUNDER FALLS', theme: 'falls', music: 'wilds', tagline: 'RIDE THE BARREL CANNONS!', secrets: 4, par: 260,
      rooms: { main, grotto },
    });
  })();
  // ============================================================
  // LEVEL 15 - CANOPY CROWN: up through the treetops to Queen Thornelia's clearing.
  // The world's exam (no debut): the Grapple Hook and the Seed Pouch return for its secrets, and
  // a Flame block (fire hurts Thornelia's bulb double) waits by the boss door.
  // ============================================================
  (() => {
    const W = 150;
    const m = new R(W, 17, { theme: 'canopy', music: 'wilds' });
    m.ground(0, W - 1);
    m.pit(22, 24); m.pit(58, 61); m.pit(96, 98);

    // ---- [A] the root path ----
    m.set(3, 13, '@');
    m.coins(6, 12, 4);
    m.str(10, 10, '?b?');
    arc(m, 20, 12, 26, 12, 3, 5);
    m.e(30, 13, 'cocomonk');
    m.e(36, 8, 'bee:h:2');

    // ---- [B] the boughs: gem 1 two hops up ----
    m.str(40, 11, '----'); m.str(45, 8, '---'); m.set(46, 7, '1'); m.coins(40, 10, 3);
    m.e(52, 13, 'frog');

    // ---- [C] a vine over the first wide gap (a running jump clears it too) ----
    canopy(m, 55, 64);
    m.e(59, 3, 'rope:8:45:0');
    arc(m, 56, 12, 63, 12, 3, 6);

    // ---- [D] CP1, the Grapple Hook, and a hook ring to the gem-2 nest ----
    m.set(66, 13, 'k');
    m.lucky(69, 10, 'grapple');
    m.e(74, 9, 'owl');
    m.e(77, 4, 'hookring');
    m.str(81, 6, '--'); m.set(82, 5, '2'); m.set(81, 5, '+');
    m.e(86, 13, 'snap');
    m.coins(88, 12, 4);

    // ---- [E] the Seed Pouch: a soil patch grows a stalk to the high nook ----
    m.lucky(92, 10, 'seed');
    m.str(95, 11, '----'); // over the gap
    m.e(104, 13, 'soil');
    m.str(103, 5, '---'); m.set(104, 4, '+'); m.set(103, 4, 'o'); m.set(105, 4, 'o');

    // ---- [F] gem 3 up the hanging boughs, guarded by a bee ----
    m.str(110, 11, '---'); m.str(114, 8, '---'); m.set(115, 7, '3');
    m.e(113, 5, 'bee:h:2');
    // a hidden block (the gap in the coin row is the tell) is the step up to the third secret
    m.set(118, 12, 'o'); m.set(122, 12, 'o');
    m.hidden(120, 10, '1up');
    m.str(119, 7, '---'); m.set(120, 6, '+');
    m.e(125, 13, 'cocomonk');

    // ---- [G] CP2, a Heart Block and Flame before the clearing ----
    m.set(128, 13, 'k');
    m.e(131, 10, 'heartblock');
    m.lucky(134, 10, 'flame');
    m.coins(136, 12, 2);
    m.set(138, 9, 'T'); m.set(142, 9, 'T');
    m.door(140, 13, { to: 'arena', door: 0 });
    m.fill(146, 0, W - 1, 13, '#');
    const main = m.room();

    // (reach.js loads the level files without the boss art: a plain clearing stands in)
    const tempArena = () => {
      const t = new R(32, 16, { theme: 'canopy', music: 'boss', bossGoal: [27, 13] });
      t.fill(0, 0, 31, 1, '#'); t.ground(0, 31, 14); t.fill(0, 0, 0, 15, '#'); t.fill(31, 0, 31, 15, '#');
      t.door(2, 13, {}); t.str(5, 10, '----'); t.str(23, 10, '----'); t.lucky(10, 10, 'flame');
      t.e(16, 13, 'boss:thornelia');
      return t.room();
    };
    const arena = J.BOSS_ARENAS && J.BOSS_ARENAS.thornelia ? J.BOSS_ARENAS.thornelia({ item: 'flame' }) : tempArena();
    Object.assign(arena.doors[0], { to: 'main', door: 0 });
    J.addLevel(15, {
      name: 'Canopy Crown', short: '15 CANOPY CROWN', theme: 'canopy', music: 'wilds', tagline: 'FACE QUEEN THORNELIA!', secrets: 3, par: 200, boss: true,
      rooms: { main, arena },
    });
  })();
})();
