'use strict';
/* World 5 - Sugarspire (levels 21-25). See docs/levels/world5.md for the level matrix, beat lists,
   secrets and the reachHints (each hint is backed by a replay script in tools/replays/).
   Rows: 0 = top; standard rooms are 17 tall with the ground surface on row 14 (Jamie stands on 13).
   Nothing the player needs sits in rows 0-2 (under the HUD). */
(() => {
  const R = J.RoomBuilder;
  // a pool of liquid (soda / chocolate / water by theme): clears the columns, surface on `top`
  const pool = (m, x0, x1, top = 15) => { m.pit(x0, x1); m.liquid(x0, x1, top); return m; };
  // n coins along a parabola from (x0,y0) to (x1,y1) that bulges h tiles above the straight line
  const arc = (m, x0, y0, x1, y1, h, n) => {
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); m.set(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t - 4 * h * t * (1 - t)), 'o'); }
    return m;
  };
  // a tiny stand-in arena, only used while a boss file has not landed yet
  const tempArena = (theme, kind) => {
    const t = new R(32, 16, { theme, music: 'boss2', bossGoal: [27, 13] });
    t.fill(0, 0, 31, 1, '#'); t.ground(0, 31, 14); t.fill(0, 0, 0, 15, '#'); t.fill(31, 0, 31, 15, '#');
    t.door(2, 13, {});
    t.str(6, 10, '----'); t.str(22, 10, '----');
    t.e(22, 13, 'boss:' + kind);
    return t.room();
  };

  // ============================================================
  // LEVEL 21 - GUMDROP HILLS (note blocks + gumdrop caps; BUBBLE debut)
  // One idea: every sweet is a spring - hold JUMP to bounce high, tap it to bounce low.
  // ============================================================
  (() => {
    const m = new R(282);
    m.ground(0, 281);
    // ---- A. the sugar cellar: off-screen LEFT of the start (the world's "look behind you" secret).
    //      A trail of lone coins runs left from the start; a chest under a cake overhang holds a 1UP.
    //      Coins on the cake roof are out of reach until Jamie owns the bubble wand: the "sugar
    //      loft", the secret only a bubble double jump opens (come back for it).
    m.fill(3, 7, 15, 8, '#');
    m.pillar(3, 9, 13);
    m.e(8, 13, 'chest:1up');
    m.coins(10, 12, 4);
    m.set(5, 13, '+');
    m.coins(6, 6, 8); m.set(4, 6, '+');
    m.set(16, 11, 'o'); m.set(19, 11, 'o'); m.set(22, 11, 'o');
    m.set(28, 13, '@');
    m.e(25, 10, 'seerblock:12'); // an eye by the start: bonk it and it outlines the cellar secret off to the LEFT
    // ---- B. INTRO: a note block right in front of the start (hold JUMP for the coin column), a
    //      gummy on open ground, then a hill only a held note bounce climbs (the lesson, forced once).
    m.e(32, 13, 'note'); m.coinCol(32, 6, 4);
    m.e(39, 13, 'gummy:red'); // a living spring: stomp it to bounce, hold JUMP to go higher
    m.e(45, 13, 'note');
    m.set(45, 10, 'o'); m.set(45, 8, 'o'); m.set(46, 6, 'o'); m.set(47, 6, 'o');
    m.ground(46, 54, 8);
    m.coins(49, 7, 4);
    m.ground(55, 57, 12);
    // ---- C. BUBBLE DEBUT: the wand block under a cake shelf, two gummies penned in to practise on
    //      (bubble them, bounce on the bubbles), gem 1 on the shelf (a bubble double jump from the
    //      ground: jump, blow a bubble under your feet, bounce off it; the coin arc shows it), then a
    //      refill block and the Fizz Gap: 7 tiles of soda up to a higher bank, crossed by bouncing on
    //      your own bubble. Nothing hostile sits between the refill block and the gap, and falling
    //      in resets the blocks (no soft-lock).
    m.str(65, 10, '?'); m.lucky(66, 10, 'bubble'); m.str(67, 10, '?');
    m.fill(63, 6, 69, 6, '#');
    m.set(66, 5, '1'); m.set(64, 5, 'o'); m.set(65, 5, 'o'); m.set(67, 5, 'o'); m.set(68, 5, 'o');
    arc(m, 59, 11, 62, 5, 1, 4);
    m.e(60, 13, 'gummy:red'); m.e(69, 13, 'gummy:pnk'); // low springs: they can't lift Jamie to the gem shelf
    m.ground(71, 71, 13);
    m.lucky(77, 10, 'bubble');
    pool(m, 81, 87);
    arc(m, 82, 11, 89, 9, 3, 6);
    m.ground(88, 92, 11);
    m.coinCol(93, 10, 3);
    // ---- D. DEVELOP: TAP over the candy spikes (short hops from pad to pad; a held bounce
    //      overshoots; a spike costs a heart, not a life), a ballooner and a frog over safe ground,
    //      then HOLD over the soda (lethal): the pads are 7 apart, only a held bounce carries.
    //      The pogo block before the spikes makes them harmless.
    m.str(95, 9, '?'); m.lucky(96, 9, 'pogo');
    m.fill(99, 13, 107, 13, '^');
    m.e(100, 11, 'note'); m.e(101, 11, 'note'); m.e(105, 11, 'note'); m.e(106, 11, 'note');
    arc(m, 101, 9, 105, 9, 2, 4); arc(m, 106, 9, 110, 11, 2, 4);
    m.e(112, 13, 'frog');
    m.e(117, 9, 'ballooner:2');
    m.coinCol(117, 4, 3);
    pool(m, 124, 137);
    m.e(125, 12, 'note'); m.e(126, 12, 'note'); m.e(132, 12, 'note'); m.e(133, 12, 'note');
    arc(m, 127, 10, 132, 10, 5, 6); arc(m, 134, 10, 139, 12, 5, 6);
    // the hidden 1UP over safe ground: the gap in the coin row is the tell
    m.set(139, 10, 'o'); m.set(140, 10, 'o'); m.hidden(141, 10, '1up'); m.set(142, 10, 'o'); m.set(143, 10, 'o');
    // ---- E. REST + bell 1
    m.set(144, 13, 'k');
    m.str(146, 11, '?'); m.lucky(147, 11, 'heart');
    // ---- F. TWIST: a low candy roof over the soda: tap the notes, don't hold (a held bounce
    //      bonks the roof and falls short). The pedestal note in front of the roof is the one
    //      place where holding pays: it throws Jamie onto the roof, a dead end with the hidden door
    //      to the gumball machine (a shortcut past the twist).
    m.ground(150, 150, 13); m.e(150, 12, 'note');
    pool(m, 154, 179);
    m.fill(153, 5, 178, 6, '#');
    m.fill(179, 0, 180, 6, '#');
    for (const x of [156, 157, 161, 162, 172, 173, 177, 178]) m.e(x, 12, 'note');
    m.ground(166, 168, 12);
    arc(m, 158, 10, 160, 10, 1, 3); arc(m, 163, 10, 165, 10, 1, 3); arc(m, 174, 10, 176, 10, 1, 3);
    m.e(166, 3, 'bee:h:3');
    m.coins(155, 4, 21);
    m.door(177, 4, { to: 'gumball', door: 0, secret: true, hidden: true });
    // ---- G. REST + bell 2 (the gumball machine lets out here)
    m.door(184, 13, { hidden: true });
    m.set(187, 13, 'k');
    m.str(190, 10, '?!?'); m.items.push({ x: 191, y: 10, item: 'heart' });
    // ---- H. SET PIECE "SUGAR RUSH": a 40-tile relay across the Soda Sea (too far for a carried-in
    //      jetpack's fuel). Gumdrop caps fling Jamie 7 tiles per TAP bounce at a full run (red low,
    //      blue high); halfway, a note pair asks for one big HELD bounce (the high coin arc says so),
    //      then a last cap tosses him onto the far shore.
    pool(m, 201, 239);
    m.e(203, 12, 'bounce:3:red'); m.e(210, 11, 'bounce:3:blue'); m.e(217, 12, 'bounce:3:red');
    m.e(224, 12, 'note'); m.e(225, 12, 'note');
    m.e(233, 12, 'bounce:3:red');
    arc(m, 204, 10, 209, 9, 4, 6); arc(m, 211, 9, 216, 10, 4, 6); arc(m, 218, 10, 223, 10, 4, 6);
    arc(m, 226, 10, 232, 10, 6, 7); arc(m, 234, 10, 240, 12, 4, 6);
    // ---- I. CONCLUDE: gem 3 in a gumdrop mound (its base is soft: the coin trail runs into it),
    //      a last tap-then-hold note staircase over the soda, the summit and the goal
    m.coins(243, 13, 4);
    m.ground(247, 251, 10);
    m.fill(247, 12, 247, 13, 'f');
    m.fill(248, 11, 250, 13, '.');
    m.set(249, 13, '3'); m.set(248, 13, '+'); m.coins(248, 11, 3);
    pool(m, 255, 265);
    for (const x of [257, 258]) m.e(x, 12, 'note');
    for (const x of [262, 263]) m.e(x, 10, 'note');
    arc(m, 259, 10, 261, 8, 1, 3); arc(m, 264, 8, 268, 6, 3, 5);
    m.ground(266, 281, 7);
    m.coins(270, 6, 4);
    m.set(276, 6, 'E');
    const main = m.room({
      reachHints: [
        [44, 13, 47, 7],      // held note bounce onto the first hill            (L21_note_hill)
        [61, 13, 64, 5],      // bubble double jump onto the gem shelf           (L21_bubble_shelf)
        [17, 13, 14, 6],      // bubble double jump onto the cellar roof         (L21_sugar_loft)
        [80, 13, 89, 10],     // bubble bounce over the Fizz Gap                  (L21_fizz_gap)
        [98, 13, 108, 13],    // notes over the candy spikes                      (L21_spike_notes)
        [123, 13, 138, 13],   // notes over the soda                              (L21_soda_notes)
        [151, 13, 154, 4],    // held bounce on the pedestal note onto the roof   (L21_roof)
        [153, 13, 167, 11],   // tap notes under the roof to the islet            (L21_corridor)
        [168, 11, 181, 13],   // ...and on to the far bank                        (L21_corridor)
        [217, 11, 233, 11],   // Sugar Rush: cap 217 -> held bounce on the note pair -> cap 233 (L21_sugar_rush)
        [254, 13, 268, 6],    // note staircase to the summit                     (L21_summit)
      ],
    });

    // ---- the GUMBALL MACHINE: a tall glass bonus room (a vertical climb). A zig-zag ladder of note
    //      blocks on wafer shelves: HOLD on each note, drift over to the next shelf, past the
    //      gumballs (coins) to gem 2 at the top. Falling just drops you back to the floor; the floor
    //      door leads out past the twist. Two bumpers pinball the careless back to the middle.
    const g = new R(18, 28, { theme: 'gumdrop', indoor: true, music: 'candy', bgwall: 'all', ambient: 'sparkle' });
    g.fill(0, 0, 17, 1, '#'); g.ground(0, 17, 26); g.fill(0, 0, 0, 27, '#'); g.fill(17, 0, 17, 27, '#');
    g.door(2, 25, { to: 'main', door: 1 });
    g.e(4, 25, 'note');                       // floor note -> shelf A (right)
    g.str(6, 19, '-----'); g.e(9, 18, 'note');  // shelf A, its note -> shelf B (right)
    g.str(11, 12, '-----'); g.e(14, 11, 'note'); // shelf B, its note -> shelf C (top, left)
    g.str(5, 5, '--------');
    g.set(8, 4, '2'); g.coins(5, 4, 3); g.coins(9, 4, 2);
    g.e(15, 20, 'bumper'); g.e(2, 13, 'bumper');
    for (const [x, y] of [[4, 21], [5, 19], [7, 15], [8, 13], [10, 13], [12, 9], [13, 7], [12, 6], [16, 16], [1, 9]]) g.set(x, y, 'o');
    g.coins(7, 24, 9);
    g.lucky(12, 22, 'shield'); g.e(14, 22, 'slotblock'); // the gumball machine itself: a one-pull prize reel
    // the floor note -> shelf A step needs no hint (the shield block is a step up to shelf A too)
    const gumball = g.room({ reachHints: [[8, 18, 12, 11], [13, 11, 9, 4]] }); // (L21_gumball)

    J.addLevel(21, {
      name: 'Gumdrop Hills', short: '21 GUMDROP HILLS', theme: 'gumdrop', music: 'candy', tagline: 'HOLD JUMP TO BOUNCE HIGH!', secrets: 5, par: 240,
      rooms: { main, gumball },
    });
  })();

  // ============================================================
  // LEVEL 22 - CHOCOLATE RIVER (BRANCHING; the world's ability fork: SURF or GRAPPLE)
  // One idea: the river runs through everything - ride it (rubber duckies, surf) or stay above it
  // (donuts that sag and fall, grapple hooks). At the fork two power blocks offer the two routes.
  // ============================================================
  (() => {
    const m = new R(236);
    m.ground(0, 235);
    // ---- A. INTRO: a rubber ducky in a small pond (step on, it paddles you over; every ducky dock
    //      has a strip of sticky fudge that slows Jamie so he steps on gently), and gem 1 on a fudge ledge: a hidden block under the coin arc is the step up.
    m.set(3, 13, '@');
    pool(m, 10, 16); m.e(11, 14, 'ducky'); m.e(6, 13, 'signpost:HOP_ON_THE_DUCKY|THEN_STAND_STILL!'); m.fill(8, 13, 9, 13, 's');
    m.coins(11, 12, 5);
    m.fill(24, 8, 26, 8, '#');
    m.set(25, 7, '1'); m.set(24, 7, 'o'); m.set(26, 7, 'o');
    m.hidden(22, 11); arc(m, 21, 9, 24, 6, 1, 4);
    // ---- B. DONUTS + TAFFY: a donut bridge over a small pit (they sag, shake and drop if you
    //      dawdle); the taffy's safe debut as a bridge over a DRY candy dip (coins at the bottom; a
    //      fall costs nothing, and the hands only snatch when Jamie comes close); then a staggered
    //      donut climb over a second pit. Bell 1.
    pool(m, 30, 35);
    m.e(31, 13, 'donut:2'); m.e(34, 13, 'donut:2');
    m.coins(31, 12, 2); m.coins(34, 12, 2);
    m.fill(39, 14, 41, 15, '.'); m.coins(39, 15, 3); m.e(40, 13, 'taffy');
    pool(m, 45, 50);
    m.e(46, 12, 'donut:2'); m.e(49, 11, 'donut:2');
    m.coins(46, 11, 2); m.coins(49, 10, 2);
    m.set(52, 13, 'k');
    // ---- C. THE FORK: two power blocks and a sign. Up the wafer steps = the HIGH road (donut
    //      bridges, hook rings for the grapple); straight on under the wafer = the LOW road
    //      (ducky ferries along the river; the surf board skims it).
    m.lucky(55, 10, 'surf'); m.lucky(59, 10, 'grapple');
    m.e(57, 13, 'signpost:SURF_THE_RIVER|OR_HOOK_THE_WAFERS!');
    m.str(61, 11, '---');
    // ---- D-LOW: the river under the wafer (built first: pools clear whole columns): three ducky
    //      ferries between islands; a low bee over the second reach; the middle island hides the
    //      door to the cocoa chimney.
    pool(m, 72, 89); m.e(73, 14, 'ducky'); m.fill(70, 13, 71, 13, 's');
    m.coins(76, 12, 10);
    m.ground(90, 93, 14); m.fill(92, 13, 93, 13, 's');
    pool(m, 94, 113); m.e(95, 14, 'ducky');
    m.e(103, 12, 'bee:h:2');
    m.coins(97, 12, 4); m.coins(108, 12, 4);
    m.ground(114, 118, 14);
    m.door(116, 13, { to: 'chimney', door: 0, secret: true, hidden: true });
    pool(m, 119, 137); m.e(120, 14, 'ducky'); m.fill(117, 13, 118, 13, 's');
    m.coins(123, 12, 10);
    // ---- D-HIGH: the wafer road (stand on row 7), gaps over the river bridged by donuts; a hook ring
    //      over each gap for the grapple; the middle gap is a taffy bridge (its develop beat:
    //      this time a fall is into the river). Gem 2 rides a lone donut in the last gap.
    m.fill(65, 8, 79, 9, '#');
    m.e(81, 8, 'donut:2'); m.e(84, 8, 'donut:2'); m.e(83, 4, 'hookring');
    m.coins(81, 7, 2); m.coins(84, 7, 2);
    m.fill(86, 8, 101, 9, '#');
    m.coins(88, 7, 3);
    m.e(105, 7, 'taffy'); m.e(105, 3, 'hookring');          // the taffy bridge over the river
    m.coins(104, 6, 3);
    m.fill(110, 8, 124, 9, '#');
    m.e(117, 4, 'bee:h:3');
    m.e(127, 8, 'donut:2'); m.e(130, 8, 'donut:2'); m.e(128, 4, 'hookring');
    m.set(127, 7, '2'); m.coins(130, 7, 2);
    m.fill(133, 8, 148, 9, '#');
    m.coins(136, 7, 4);
    //      grapple-only secret (its lock, a hook ring): swing from the ring past the wafer end to the island
    m.e(153, 3, 'hookring');
    m.fill(156, 5, 158, 5, '#'); m.set(157, 4, '+'); m.coins(156, 3, 3);
    // ---- E. THE ROADS MEET (the chimney lets out here). Bell 2.
    m.door(150, 13, { hidden: true });
    m.set(154, 13, 'k');
    m.set(157, 10, '?'); m.e(158, 10, 'heartblock'); m.set(159, 10, '?'); // heals, or waits if Jamie is full
    // ---- F. SET PIECE "FONDUE GEYSERS": a 30-tile chocolate lake. Fudge geysers erupt on a beat
    //      (the fizz warns first): wait on a wafer post, ride a geyser up, cross the donut bridge
    //      before it drops, down to the next post, again. The far bank hides a surf-only tunnel.
    pool(m, 162, 198);
    m.ground(166, 167, 11);
    m.e(170, 14, 'geyser:6:150:0');
    m.e(172, 6, 'donut:4');
    m.ground(178, 179, 11);
    m.e(182, 14, 'geyser:6:150:75');
    m.e(184, 6, 'donut:4');
    m.coinCol(170, 6, 6); m.coinCol(182, 6, 6); m.coins(172, 5, 4); m.coins(184, 5, 4);
    m.fill(192, 10, 200, 12, '#'); m.fill(199, 13, 200, 16, '#');
    m.fill(197, 14, 198, 16, '#'); m.set(197, 13, '+'); m.e(198, 13, 'chest:1up');
    m.coins(192, 13, 5);
    // ---- G. CONCLUDE: off the bank (gem 3 sits in a pocket inside it: the coins at its foot run
    //      into a soft wall), a last ducky pond (the dock is kept clear), a hidden 1UP, the goal.
    m.ground(201, 205, 10);
    m.fill(202, 11, 204, 13, '.'); m.fill(205, 11, 205, 13, 'f');
    m.set(203, 13, '3'); m.set(202, 13, 'o'); m.set(204, 13, 'o');
    m.coins(206, 13, 3);

    pool(m, 214, 220); m.e(215, 14, 'ducky'); m.fill(212, 13, 213, 13, 's');
    m.set(223, 10, 'o'); m.hidden(224, 10, '1up'); m.set(225, 10, 'o');
    m.set(232, 13, 'E');
    const main = m.room({
      liquid: 'choco',
      reachHints: [
        [22, 13, 24, 7],      // hidden block step up to the gem-1 ledge        (L22_gem1)
        [9, 13, 17, 13],      // ducky across the pond (the fudge strip slows Jamie too much to
                              //   jump it; reach models sand as a plain ledge) (L22_pond)
        [101, 7, 110, 7],     // high road: the taffy bridge                    (L22_high)
        [124, 7, 127, 7],     // high road: onto the gem-2 donut                (L22_high)
        [71, 13, 90, 13],     // low road: ducky ferry 1                        (L22_low)
        [93, 13, 114, 13],    // low road: ducky ferry 2 (to the chimney door)  (L22_low)
        [182, 13, 187, 5],    // Fondue Geysers: geyser 2 up onto the donut bridge (L22_geysers)
        [213, 13, 221, 13],   // last ducky pond (fudge strip again)            (L22_pond)
      ],
    });

    // ---- the COCOA CHIMNEY: a vertical coin shaft. Bubble vents float Jamie up a zig-zag of
    //      wafer ledges (5 rows a stage, so a ridden bubble always gets there before it pops),
    //      past columns of coins, to a pinata party at the top. The top door lets out where the
    //      two roads meet. A missed bubble only drops Jamie to the stage below.
    const c = new R(14, 28, { theme: 'choco', indoor: true, music: 'candy', bgwall: 'all', ambient: 'embers' });
    c.fill(0, 0, 13, 1, '#'); c.ground(0, 13, 27); c.fill(0, 0, 0, 27, '#'); c.fill(13, 0, 13, 27, '#');
    c.door(2, 26, { to: 'main', door: 0 });
    c.e(5, 26, 'bubblespawner:110:7');                                   // stage 1: floor -> ledge 1
    c.str(7, 22, '-----'); c.e(9, 21, 'bubblespawner:110:7:0.7:40');      // stage 2: ledge 1 -> 2
    c.str(3, 17, '-----'); c.e(5, 16, 'bubblespawner:110:7:0.7:80');      // stage 3: ledge 2 -> 3
    c.str(7, 12, '-----'); c.e(9, 11, 'bubblespawner:110:7:0.7:20');      // stage 4: ledge 3 -> top
    c.str(2, 7, '-------');
    c.door(3, 6, { to: 'main', door: 1 });
    c.e(7, 4, 'pinatablock:5:1up');                                     // the party: 5 bonks, coins each, a 1UP
    c.coinCol(5, 20, 5); c.coinCol(9, 15, 5); c.coinCol(5, 10, 5); c.coinCol(9, 5, 5);
    for (const [y, xs] of [[21, [7, 11]], [16, [3, 7]], [11, [7, 11]]]) for (const x of xs) c.set(x, y, 'o');
    const chimney = c.room({ reachHints: [
      [5, 26, 8, 21],      // vent 1 bubble: floor up to ledge 1      (L22_chimney)
      [9, 21, 6, 16],      // vent 2 bubble: ledge 1 up to ledge 2    (L22_chimney)
      [5, 16, 8, 11],      // vent 3 bubble: ledge 2 up to ledge 3    (L22_chimney)
      [9, 11, 6, 6],       // vent 4 bubble: ledge 3 up to the top    (L22_chimney)
    ] });

    J.addLevel(22, {
      name: 'Chocolate River', short: '22 CHOCOLATE RIVER', theme: 'choco', music: 'candy', tagline: 'RIDE THE RIVER OR RISE ABOVE IT!', secrets: 5, par: 260,
      rooms: { main, chimney },
    });
  })();

  // ============================================================
  // LEVEL 23 - TOYBOX TOWN (KEY / BACKTRACK; BOMB debut)
  // One idea: rearrange the toys - blast brick walls, push crates and light TNT to open the way.
  // Shape: the main road is shut by a key lock; the key waits at the top of the attic wing (door
  // before the lock), so Jamie climbs up, comes back down and backtracks to the lock.
  // ============================================================
  (() => {
    const m = new R(230);
    m.ground(0, 229);
    // ---- A. INTRO: toy-block steps, a hidden 1UP (a gap in the coin row), the jack-in-the-box's
    //      safe debut on open floor (stomp the clown's head while it is out, or just walk past).
    m.set(3, 13, '@');
    m.e(6, 13, 'signpost:TOYBOX_TOWN|BLAST_IT,_PUSH_IT,_LIGHT_IT!');
    m.ground(10, 11, 12); m.ground(12, 14, 10);
    m.coins(10, 11, 2); m.coins(12, 9, 3);
    m.set(17, 9, 'o'); m.hidden(18, 9, '1up'); m.set(19, 9, 'o');
    m.e(24, 13, 'jackbox'); m.coins(23, 9, 3);
    // ---- B. BOMB DEBUT. The block (B throws, DOWN+B sets one down); the safe first use: a brick
    //      shell around a chest; the forced use: a bomb wall across a corridor under a thick
    //      ceiling, with a refill block right before it (nothing can hurt Jamie in between);
    //      the bomb's lock: a bomb wall in the face of the toy mesa hides gem 1.
    m.e(30, 13, 'signpost:BOMBS_BREAK_BRICKS!|B_THROWS,_DOWN+B_SETS_DOWN');
    m.set(33, 10, '?'); m.lucky(34, 10, 'bomb'); m.set(35, 10, '?');
    m.fill(39, 11, 43, 13, 'b'); m.fill(40, 12, 42, 13, '.'); m.e(41, 13, 'chest:coins');
    m.fill(47, 0, 63, 10, '#');
    m.lucky(50, 10, 'bomb');
    m.e(55, 13, 'bombwall:3:3');
    m.coins(58, 12, 4);
    m.ground(67, 76, 11);
    m.fill(68, 12, 71, 13, '.'); m.set(67, 12, '.'); m.e(67, 13, 'bombwall:2:1');
    m.set(70, 13, '1'); m.set(68, 13, 'o'); m.set(69, 13, 'o'); m.set(71, 13, 'o');
    m.coins(70, 10, 4);
    m.set(79, 13, 'k');
    // ---- C. DEVELOP: the wind-up trooper's debut under a ledge to wait on, a spider over a small
    //      gap, then the taffy bridging a wide one.
    m.str(86, 10, '-----'); m.coins(86, 9, 5);
    m.e(94, 13, 'trooper');
    m.pit(102, 105); m.e(104, 3, 'spider:5'); arc(m, 101, 11, 106, 11, 2, 5);
    m.pit(110, 118); m.e(114, 13, 'taffy'); m.coins(112, 11, 5);
    // ---- D. THE KEY: the road is shut by a key lock under a ceiling; the key is at the top of
    //      the attic (the door just before the lock).
    m.e(121, 13, 'signpost:THE_KEY_IS_UP|IN_THE_ATTIC!');
    m.door(124, 13, { to: 'attic', door: 0 });
    m.fill(127, 0, 134, 10, '#');
    m.e(131, 11, 'lock:3');
    m.set(137, 13, 'k');
    m.e(139, 10, 'heartblock');
    // ---- E. SET PIECE "DEMOLITION DERBY": a low gallery (thick ceiling) shut by three brick
    //      walls, each with a TNT crate against it. Land on the TNT (or bomb the wall), back off,
    //      boom. Wind-up troopers march between the walls; a jack-in-the-box guards the way out.
    m.fill(141, 0, 172, 9, '#');
    m.lucky(143, 9, 'bomb');
    for (const x of [147, 156, 165]) { m.fill(x, 10, x, 13, 'b'); m.e(x - 1, 13, 'tnt'); }
    m.e(151, 13, 'trooper'); m.e(160, 13, 'trooper'); m.e(169, 13, 'jackbox:1');
    m.coins(149, 12, 5); m.coins(158, 12, 5);
    // ---- F. CONCLUDE: gem 3 on a floating toy block (push the crate up to it and climb); the toy
    //      chest's door hides in a pocket behind a cracked wall (bonk the bomb block and RUN, or
    //      bomb it); a domino row to bonk on the way to the goal.
    m.e(178, 13, 'crate');
    m.fill(184, 9, 190, 11, '#');
    m.set(187, 8, '3'); m.coins(185, 8, 2); m.coins(188, 8, 2);
    m.ground(199, 206, 10);
    m.fill(200, 11, 204, 12, '.'); m.set(199, 11, 'x'); m.set(199, 12, 'x');
    m.door(203, 12, { to: 'toychest', door: 0, secret: true });
    m.e(198, 11, 'bombblock');
    for (let x = 211; x <= 218; x++) m.e(x, 10, x === 218 ? 'domino:a:1up' : 'domino:a');
    m.set(225, 13, 'E');
    const main = m.room({
      reachHints: [
        [109, 13, 119, 13],   // over the pit on the taffy bridge              (L23_taffy)
        [144, 13, 148, 13],   // TNT opens brick wall 1                        (L23_demolition)
        [153, 13, 157, 13],   // TNT opens brick wall 2                        (L23_demolition)
        [162, 13, 166, 13],   // TNT opens brick wall 3                        (L23_demolition)
        [182, 13, 185, 8],    // the crate as a step up to the gem-3 block      (L23_crate)
        [197, 13, 201, 12],   // the bomb block opens the cracked wall          (L23_toychest)
      ],
    });

    // ---- the ATTIC (key wing): a zig-zag of toy-block shelves up to the key and gem 2. A jack-
    //      in-the-box by the door, a spider on the way up. Back down the same way.
    const a = new R(18, 30, { theme: 'toybox', indoor: true, music: 'candy', bgwall: 'all' });
    a.fill(0, 0, 17, 1, '#'); a.ground(0, 17, 29); a.fill(0, 0, 0, 29, '#'); a.fill(17, 0, 17, 29, '#');
    a.door(2, 28, { to: 'main', door: 0 });
    a.e(13, 28, 'jackbox');
    for (const [x0, x1, y] of [[7, 10, 26], [12, 15, 23], [6, 9, 20], [11, 15, 17], [5, 8, 14], [10, 14, 11], [3, 8, 8]]) a.fill(x0, y, x1, y, '#');
    a.e(12, 13, 'spider:3');
    a.coins(7, 25, 4); a.coins(12, 22, 4); a.coins(6, 19, 4); a.coins(11, 16, 5); a.coins(5, 13, 4); a.coins(10, 10, 5);
    a.e(4, 7, 'key'); a.set(7, 7, '2'); a.set(5, 7, 'o'); a.set(6, 7, 'o');
    const attic = a.room();

    // ---- the TOY CHEST (bonus): a p-switch coin rush. Step on the switch and the brick hoard turns
    //      to coins for 8 seconds.
    const t = new R(30, 17, { theme: 'toybox', indoor: true, music: 'candy', bgwall: 'all' });
    t.fill(0, 0, 29, 1, '#'); t.ground(0, 29, 14); t.fill(0, 0, 0, 16, '#'); t.fill(29, 0, 29, 16, '#');
    t.door(2, 13, { to: 'main', door: 1 });
    t.e(6, 13, 'pswitch:8'); t.e(4, 13, 'signpost:STOMP_THE_SWITCH!');
    t.fill(11, 8, 25, 13, 'b');
    t.coins(4, 10, 4);
    const toychest = t.room();

    J.addLevel(23, {
      name: 'Toybox Town', short: '23 TOYBOX TOWN', theme: 'toybox', music: 'candy', tagline: 'BLAST IT, PUSH IT, LIGHT IT!', secrets: 4, par: 260,
      rooms: { main, attic, toychest },
    });
  })();
})();
