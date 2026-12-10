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
      // reach.js simulates the note blocks, gumdrop caps and the hidden-block steps; it does not
      // simulate the bubble wand's bounce (blow a bubble while rising, land on it), so:
      reachHints: [
        [61, 13, 64, 5],      // bubble double jump onto the gem shelf           (L21_bubble_shelf)
        [17, 13, 14, 6],      // bubble double jump onto the cellar roof         (L21_sugar_loft)
        [80, 13, 89, 10],     // bubble bounce over the Fizz Gap                  (L21_fizz_gap)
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
    const gumball = g.room(); // the note ladder needs no hints (reach.js simulates note blocks; L21_gumball plays it)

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
      // reach.js simulates the duckies, donuts, chimney vents and hook rings. These hints keep the
      // no-ability route provable (node tools/reach.js 22 --no-pickups), past what it can't model:
      reachHints: [
        [22, 13, 24, 7],      // hidden block step up to the gem-1 ledge        (L22_gem1)
        [101, 7, 110, 7],     // high road: the taffy bridge (gem 2 without the grapple) (L22_high)
        [167, 10, 173, 5],    // Fondue Geysers: from post 1 up geyser 1 onto donut bridge 1 (L22_geysers)
        [179, 10, 185, 5],    // ...and from post 2 up geyser 2 onto donut bridge 2          (L22_geysers)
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
    const chimney = c.room(); // no reachHints: reach.js simulates the bubble vents (L22_chimney plays the climb)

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
    m.lucky(45, 10, 'bomb'); // the refill, in the open just before the corridor (an item can't rise out of a block set in a ceiling)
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
    m.lucky(140, 10, 'bomb');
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
      // reach.js simulates the crate, TNT, bomb block, key and locks (the bomb from the gallery's
      // block opens the brick walls); it does not simulate the taffy bridge:
      reachHints: [
        [109, 13, 119, 13],   // over the pit on the taffy bridge              (L23_taffy)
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

  // ============================================================
  // LEVEL 24 - CARNIVAL COASTER (the VEHICLE level; HAMMER debut)
  // One idea: ride the coaster - jump into a cart, hop its gaps, let it ram the clowns, and crash it
  // into the buffer stop on purpose for the fling at the end. Every cart line can also be walked
  // (gaps of at most 4 tiles), so a lost cart never strands Jamie.
  // ============================================================
  (() => {
    const m = new R(277);
    m.ground(0, 276);
    // ---- A. THE MIDWAY (intro): the first cart on a safe line. Its one gap is a shallow ditch: miss
    //      the hop and the cart crashes into the far side and throws Jamie on (no pit yet). A juggler
    //      waits on the rails to be rammed. A hidden 1UP sits in the gap of a coin row above the line.
    m.set(3, 13, '@');
    m.e(6, 13, 'signpost:ALL_ABOARD!|JUMP_INTO_A_CART_TO_RIDE');
    m.e(9, 13, 'minecart:r');
    m.coins(11, 12, 7);
    m.set(20, 14, '.'); m.set(21, 14, '.');
    arc(m, 18, 11, 23, 11, 2, 5);
    m.set(25, 9, 'o'); m.hidden(26, 9, '1up'); m.set(27, 9, 'o');
    m.e(31, 13, 'juggler:1');
    m.e(35, 13, 'cartstop');
    arc(m, 36, 8, 41, 9, 2, 4); // the fling off the buffer stop
    m.set(39, 10, '?'); m.e(40, 10, 'slotblock'); m.set(41, 10, '?'); // a carnival game: one pull
    // ---- B. HAMMER DEBUT. The block; the safe first use: a prize booth with a brick door; the
    //      forced use: two pegs in a 2-tall alley under a thick ceiling, with a refill block right
    //      before it (nothing in between can hurt Jamie); the hammer's lock: the high striker, two
    //      pegs barring an alcove in the mesa with gem 1 at the back.
    m.e(45, 13, 'signpost:MIGHTY_HAMMER!|B_SMASHES_BRICKS_AND_PEGS');
    m.set(48, 10, '?'); m.lucky(49, 10, 'hammer'); m.set(50, 10, '?');
    m.fill(54, 11, 59, 11, '#'); m.set(54, 12, 'b'); m.set(54, 13, 'b'); m.fill(59, 12, 59, 13, '#');
    m.coins(55, 12, 4); m.coins(55, 13, 4);
    m.lucky(62, 10, 'hammer');
    m.fill(64, 0, 77, 11, '#');
    m.coins(65, 13, 4);
    m.e(70, 13, 'peg'); m.e(71, 13, 'peg'); m.e(72, 13, 'peg'); // three thick, so no blink slips past
    m.coins(74, 12, 3);
    m.e(79, 13, 'signpost:TEST_YOUR_STRENGTH!');
    m.ground(81, 90, 11);
    m.fill(81, 12, 87, 13, '.');
    m.e(82, 13, 'peg'); m.e(83, 13, 'peg'); m.e(84, 13, 'peg');
    m.set(85, 13, 'o'); m.set(86, 13, 'o'); m.set(86, 12, '+');
    m.set(87, 13, '1');
    m.e(89, 10, 'gummy:red:edge'); // a low spring on the mesa top: bounce for the coin arc
    arc(m, 83, 8, 89, 8, 2, 5);
    m.set(93, 13, 'k');
    // ---- C. DEVELOP: a real cart line, with lethal gaps to hop and two jugglers to ram, ending at a
    //      buffer stop; then Big Barnaby's stage. His barbell is the lift to gem 2 on the one-way
    //      ledge above (land on the bar from behind or above; walk up in front and he slams).
    m.e(96, 13, 'minecart:r');
    m.coins(98, 12, 5);
    m.pit(105, 107); arc(m, 103, 11, 109, 11, 3, 5);
    m.e(112, 13, 'juggler:1');
    m.pit(116, 119); arc(m, 114, 11, 121, 11, 3, 6);
    m.e(123, 13, 'juggler:1');
    m.e(126, 13, 'cartstop');
    m.e(131, 13, 'signpost:BIG_BARNABY!|LAND_ON_HIS_BARBELL');
    m.e(133, 9, 'discoblock'); // party time: everyone on screen (Barnaby too) stops to dance for 5 s
    m.ground(135, 148, 12);
    m.e(143, 11, 'barnaby');
    m.str(141, 6, '-----'); m.set(143, 5, '2'); m.set(141, 5, 'o'); m.set(142, 5, 'o'); m.set(144, 5, 'o'); m.set(145, 5, 'o');
    m.coinCol(143, 8, 2);
    m.ground(150, 171, 12);
    m.set(152, 11, 'k');
    // ---- D. SET PIECE "THE BIG DIPPER" (after checkpoint 2): a covered coaster (the canopy keeps a
    //      carried-in jetpack down on the rails). The rails climb a lift hill over a pit, plunge into
    //      the dip, hop a second pit, jump a 3-tile step, drop again and end at a buffer stop that
    //      flings Jamie on. Three jugglers ride the rails: the cart rams them.
    m.fill(158, 0, 227, 2, '#');
    m.e(162, 11, 'minecart:r');
    m.coins(164, 11, 6);
    m.pit(172, 174);
    m.ground(175, 182, 10);
    m.ground(183, 190, 13);
    m.pit(191, 193);
    m.ground(194, 201, 11);
    m.ground(202, 207, 8);
    m.ground(208, 226, 12);
    arc(m, 170, 10, 176, 8, 3, 5); arc(m, 189, 11, 195, 9, 3, 5); arc(m, 198, 9, 203, 6, 2, 4);
    m.coins(184, 12, 3); m.coins(203, 7, 4);
    m.e(180, 9, 'juggler:1'); m.e(187, 12, 'juggler:1'); m.e(213, 11, 'juggler:1');
    m.e(218, 11, 'cartstop');
    arc(m, 219, 7, 224, 10, 2, 4); // the fling off the buffer stop
    // ---- E. CONCLUDE: the human cannonball (a barrel fires Jamie across the chasm), the prize tent
    //      behind a fake wall (the coin trail runs into it), gem 3 on a floating slab that only a
    //      boost-pad long jump reaches (a miss lands safely in the trench under a balloon bear), the goal.
    m.pit(227, 238);
    m.e(227, 10, 'barrel:r:auto:12');
    m.coins(229, 10, 9);
    m.ground(239, 250, 12);
    m.fill(242, 9, 247, 11, '#'); m.fill(242, 10, 246, 11, 'f'); // the booth's front is a fake wall with the tent door inside
    m.door(245, 11, { to: 'tent', door: 0, secret: true, hidden: true });
    m.coins(239, 11, 3);
    m.e(249, 11, 'boostpad:r');
    m.fill(257, 9, 260, 9, '#'); m.set(258, 7, '3'); m.set(259, 8, 'o'); // the gem floats where the boost jump flies
    arc(m, 251, 10, 257, 7, 2, 5);
    m.e(265, 8, 'ballooner:1');
    m.ground(268, 276, 12);
    m.set(272, 11, 'E');
    const main = m.room({
      // reach.js simulates the pegs, barrel, boost pad and cart stops, and every cart line can be
      // walked (so the carts it skips need no hint); it does not simulate Barnaby's barbell lift:
      reachHints: [
        [140, 11, 143, 5],   // land on Barnaby's bar from behind: the press to gem 2's ledge  (L24_barnaby)
      ],
    });

    // ---- the PRIZE TENT (bonus): a red-coin ring. Run through the ring and grab the eight red coins
    //      on the striped stands before the timer runs out for a 1UP; a pinata hangs over the top stand.
    const t = new R(40, 17, { theme: 'carnival', indoor: true, music: 'candy', bgwall: 'all' });
    t.fill(0, 0, 39, 1, '#'); t.ground(0, 39, 14); t.fill(0, 0, 0, 16, '#'); t.fill(39, 0, 39, 16, '#');
    t.door(2, 13, { to: 'main', door: 0 });
    t.e(6, 13, 'redring:1up:14');
    for (const [x0, y] of [[9, 10], [14, 7], [19, 10], [24, 7], [29, 10], [34, 7]]) t.str(x0, y, '---');
    for (const [x, y] of [[10, 9], [15, 6], [20, 9], [25, 6], [30, 9], [35, 6], [17, 13], [32, 13]]) t.e(x, y, 'redcoin');
    t.e(25, 4, 'pinatablock:5:heart');
    t.coins(9, 13, 6);
    const tent = t.room();

    J.addLevel(24, {
      name: 'Carnival Coaster', short: '24 CARNIVAL COASTER', theme: 'carnival', music: 'candy', tagline: 'JUMP IN, HOLD ON, CRASH ON PURPOSE!', secrets: 3, par: 240,
      rooms: { main, tent },
    });
  })();

  // ============================================================
  // LEVEL 25 - BIG TOP (VERTICAL; the boss level: the world's exam, no debut) -> JESTER JANGLES
  // One idea: climb the circus tent act by act - every tier of the big top is a ring with one act
  // built from something this world taught (springs, bubbles, bombs, carts' cousin the cannon,
  // the strongman), up to the high wire and the ring master's door.
  // Shape: a 44 x 50 tent climbed in a zig-zag: ring floor (right), tier B (left), tier C (right),
  // the high wire (left) to the boss door. Each tier floor is 3 tiles thick, so a carried-in jetpack
  // or blink cannot cut through; the only ways up are the acts' own openings.
  // ============================================================
  (() => {
    const W = 44, H = 50;
    const m = new R(W, H);
    m.fill(0, 0, W - 1, 2, '#');                                  // the canvas (under the HUD)
    m.fill(0, 0, 0, H - 1, '#'); m.fill(W - 1, 0, W - 1, H - 1, '#');
    m.ground(0, W - 1, 47);                                       // the ring floor: stand on row 46
    m.fill(1, 36, W - 2, 38, '#');                                // tier B: stand on row 35
    m.fill(1, 25, W - 2, 27, '#');                                // tier C: stand on row 24
    m.fill(1, 14, W - 2, 16, '#');                                // tier D (the high wire): stand on row 13
    // ---- ACT 1, THE RING (intro, rightward): the bomb block and its secret booth (a bomb wall),
    //      a juggler, the teeterboard (a seesaw over a spike trench, too wide to jump), a hidden
    //      1UP in a coin gap, and the human cannonball up to tier B.
    m.set(2, 46, '@');
    m.e(4, 46, 'signpost:THE_BIG_TOP!|CLIMB_TO_THE_HIGH_WIRE');
    m.set(7, 43, '?'); m.lucky(8, 43, 'bomb'); m.set(9, 43, '?');
    m.fill(12, 44, 17, 44, '#'); m.e(12, 46, 'bombwall:2:3'); m.fill(17, 45, 17, 46, '#'); // three thick, so no blink slips in
    m.e(15, 46, 'chest:1up'); m.set(16, 45, '+'); m.set(16, 46, 'o');
    m.e(20, 46, 'juggler:2');
    m.fill(24, 47, 31, 48, '.'); m.fill(24, 49, 31, 49, '^');
    m.e(27, 46, 'seesaw:8');
    m.coins(24, 44, 8);
    m.set(34, 42, 'o'); m.hidden(35, 42, '1up'); m.set(36, 42, 'o');
    m.e(40, 45, 'barrel:u:auto:11');
    m.coinCol(40, 38, 5);
    m.fill(38, 36, 42, 38, '.'); m.str(38, 36, '-----');           // the cannon shaft, capped by a tightrope
    // ---- ACT 2, TIER B (develop, leftward): the bubble wand block, the strongman in his pen (two
    //      kerbs keep him off the landing), gem 1 on a tightrope over the pen (a bubble double jump,
    //      or Barnaby's press), then the bubble vent up through the hole in tier C.
    m.set(35, 32, '?'); m.lucky(36, 32, 'bubble'); m.set(37, 32, '?');
    m.set(33, 35, '#'); m.set(17, 35, '#');                        // the pen's kerbs
    m.e(26, 35, 'barnaby');
    m.str(23, 30, '----'); m.set(24, 29, '1'); m.set(23, 29, 'o'); m.set(25, 29, 'o');
    m.e(11, 35, 'juggler:1');
    m.fill(1, 25, 5, 27, '.');                                    // the hole up to tier C
    m.e(3, 35, 'bubblespawner:120:12');
    m.coinCol(3, 27, 4);
    // ---- ACT 3, TIER C (the set piece "THE FLYING TRAPEZE", after the checkpoint, rightward):
    //      three trapezes over a 22-tile gap (a fall lands on tier B: the safety net), gem 2 in the
    //      flight between the first two, then a note block and a tightrope ledge up to the wire. The
    //      trunk room's door hides in the pillar at the end (the coin trail runs into it).
    m.set(8, 24, 'k');
    m.fill(11, 25, 32, 27, '.');
    m.e(13, 17, 'rope:6:45:0'); m.e(21, 17, 'rope:6:45:180'); m.e(29, 17, 'rope:6:45:0');
    m.str(16, 20, '--'); m.set(17, 19, '2'); // the catcher's perch between the first two trapezes
    arc(m, 9, 22, 13, 21, 1, 3); arc(m, 22, 20, 28, 20, 2, 5);
    m.e(34, 24, 'note');
    m.str(36, 19, '-----'); m.e(40, 18, 'note');
    m.coinCol(34, 19, 3);
    m.fill(41, 17, 42, 24, '#'); m.fill(41, 23, 42, 24, 'f');
    m.door(42, 24, { to: 'trunk', door: 0, secret: true, hidden: true });
    m.coins(37, 24, 4);
    // ---- ACT 4, THE HIGH WIRE (conclusion, leftward): a one-way wire over the tier gap with a
    //      juggler on it and a balloon bear above; then the hammer block, a heart block and the
    //      disco block, the checkpoint and the ring master's door. Gem 3 hides behind the curtain
    //      past the door (the coin trail keeps going into it).
    m.fill(38, 14, 42, 16, '.'); m.str(38, 14, '-----');
    m.fill(15, 14, 30, 16, '.'); m.str(15, 14, '-'.repeat(16));
    m.e(24, 13, 'juggler:1');
    m.e(20, 8, 'ballooner:1');
    m.coins(31, 12, 4);
    m.lucky(12, 10, 'hammer'); m.e(13, 10, 'heartblock'); m.e(14, 10, 'discoblock');
    m.set(9, 13, 'k');
    m.door(6, 13, { to: 'arena', door: 0 });
    m.fill(1, 3, 3, 10, '#'); m.fill(3, 11, 3, 13, 'f');            // the curtain
    m.set(1, 13, '3'); m.set(2, 13, '+'); m.set(4, 13, 'o'); m.set(5, 13, 'o');
    const main = m.room({ reachHints: [[25, 35, 24, 29]] });   // bubble double jump or Barnaby's press (L25_gem1)

    // ---- the TRUNK ROOM (bonus): a crate puzzle. Push the prop crate against the wardrobe trunk and
    //      climb it to the 1UP chest on top; a pinata hangs over the floor.
    const t = new R(30, 17, { theme: 'bigtop', indoor: true, music: 'candy', bgwall: 'all' });
    t.fill(0, 0, 29, 1, '#'); t.ground(0, 29, 14); t.fill(0, 0, 0, 16, '#'); t.fill(29, 0, 29, 16, '#');
    t.door(2, 13, { to: 'main', door: 1 });
    t.e(8, 13, 'crate');
    t.fill(18, 9, 27, 13, '#');
    t.e(24, 8, 'chest:1up'); t.coins(19, 8, 4);
    t.e(11, 6, 'pinatablock:5:heart');
    t.coins(4, 10, 3);
    const trunk = t.room();

    // ---- the ring: Jester Jangles. The arena's '?' block by the door holds a hammer (the hammer
    //      hurts him while he is dazed); its door leads back to the high wire's door.
    const arena = J.BOSS_ARENAS.jangles ? J.BOSS_ARENAS.jangles({ item: 'hammer' }) : tempArena('bigtop', 'jangles');
    Object.assign(arena.doors[0], { to: 'main', door: 0 });

    J.addLevel(25, {
      name: 'Big Top', short: '25 BIG TOP', theme: 'bigtop', music: 'candy', tagline: 'FACE JESTER JANGLES!', secrets: 4, par: 300, boss: true,
      rooms: { main, trunk, arena },
    });
  })();
})();
