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
    // ---- B. INTRO: a note block right in front of the start (hold JUMP for the coin column), a
    //      gummy on open ground, then a hill only a held note bounce climbs (the lesson, forced once).
    m.e(32, 13, 'note'); m.coinCol(32, 6, 4);
    m.e(39, 13, 'gummy:pnk');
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
    m.e(60, 13, 'gummy:yel'); m.e(69, 13, 'gummy:blu');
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
    m.e(114, 10, 'ballooner:2');
    m.coinCol(114, 4, 3);
    m.e(120, 13, 'frog');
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
    m.e(156, 12, 'note'); m.e(160, 12, 'note'); m.e(164, 12, 'note');
    m.ground(167, 169, 12);
    m.e(172, 12, 'note'); m.e(176, 12, 'note');
    arc(m, 156, 10, 160, 10, 1, 3); arc(m, 160, 10, 164, 10, 1, 3); arc(m, 172, 10, 176, 10, 1, 3);
    m.e(162, 9, 'bee:h:2');
    m.coins(155, 4, 21);
    m.door(177, 4, { to: 'gumball', door: 0, secret: true, hidden: true });
    // ---- G. REST + bell 2 (the gumball machine lets out here)
    m.door(184, 13, { hidden: true });
    m.set(187, 13, 'k');
    m.str(190, 10, '?!?'); m.items.push({ x: 191, y: 10, item: 'heart' });
    // ---- H. SET PIECE "SUGAR RUSH": a boost pad, then a gumdrop-cap relay across the Soda Sea
    //      (40 tiles: too far for a carried-in jetpack) while a nimbo cloud rains sparks.
    m.e(196, 13, 'boostpad:r');
    pool(m, 201, 241);
    m.e(203, 12, 'bounce:3:red'); m.e(210, 11, 'bounce:3:blue'); m.e(217, 12, 'bounce:3:red');
    m.e(224, 10, 'bounce:3:blue'); m.e(231, 12, 'bounce:3:red'); m.e(238, 11, 'bounce:3:blue');
    arc(m, 203, 9, 210, 8, 3, 6); arc(m, 210, 8, 217, 9, 3, 6); arc(m, 217, 9, 224, 7, 3, 6); arc(m, 224, 7, 231, 9, 3, 6); arc(m, 231, 9, 238, 8, 3, 6);
    m.e(214, 4, 'nimbo');
    m.e(227, 6, 'ballooner:1');
    // ---- I. CONCLUDE: gem 3 in a gumdrop mound (its base is soft: the coin trail runs into it),
    //      a rising note staircase over the soda, the summit and the bell (a cap for a high strike)
    m.coins(244, 13, 4);
    m.ground(249, 253, 10);
    m.fill(249, 12, 249, 13, 'f');
    m.fill(250, 11, 252, 13, '.');
    m.set(251, 13, '3'); m.set(250, 13, '+'); m.coins(250, 11, 3);
    pool(m, 256, 266);
    m.e(258, 12, 'note'); m.e(261, 10, 'note'); m.e(264, 8, 'note');
    arc(m, 258, 9, 261, 7, 1, 3); arc(m, 261, 7, 264, 5, 1, 3);
    m.ground(267, 281, 7);
    m.e(271, 6, 'bounce:1:red');
    m.coinCol(271, 3, 3);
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
        [153, 13, 168, 11],   // tap notes under the roof to the islet            (L21_corridor)
        [169, 11, 181, 13],   // ...and on to the far bank                        (L21_corridor)
        [255, 13, 268, 6],    // note staircase to the summit                     (L21_summit)
      ],
    });

    // ---- the GUMBALL MACHINE: a tall glass bonus room. Notes and bumpers pinball Jamie up past
    //      the gumballs (coins) to gem 2 at the top; the floor door leads out past the twist.
    const g = new R(18, 28, { theme: 'gumdrop', indoor: true, music: 'candy', bgwall: 'all', ambient: 'sparkle' });
    g.fill(0, 0, 17, 1, '#'); g.ground(0, 17, 26); g.fill(0, 0, 0, 27, '#'); g.fill(17, 0, 17, 27, '#');
    g.door(2, 25, { to: 'main', door: 1 });
    g.e(6, 25, 'note'); g.e(11, 25, 'note');
    g.e(4, 19, 'bumper'); g.e(13, 19, 'bumper');
    g.str(7, 18, '----');
    g.e(8, 14, 'note');
    g.e(4, 11, 'bumper'); g.e(13, 11, 'bumper');
    g.str(1, 8, '---'); g.str(14, 8, '---');
    g.str(6, 5, '------');
    g.set(9, 4, '2'); g.set(7, 4, 'o'); g.set(11, 4, 'o');
    for (const [x, y] of [[3, 22], [14, 22], [6, 20], [11, 20], [8, 16], [9, 16], [2, 14], [15, 14], [6, 10], [11, 10], [2, 7], [15, 7], [8, 9], [9, 9]]) g.set(x, y, 'o');
    g.coins(4, 24, 10);
    g.lucky(9, 21, 'shield');
    const gumball = g.room({ reachHints: [[6, 25, 9, 17], [9, 17, 15, 7]] }); // (L21_gumball)

    J.addLevel(21, {
      name: 'Gumdrop Hills', short: '21 GUMDROP HILLS', theme: 'gumdrop', music: 'candy', tagline: 'HOLD JUMP TO BOUNCE HIGH!', secrets: 5, par: 240,
      rooms: { main, gumball },
    });
  })();
})();
