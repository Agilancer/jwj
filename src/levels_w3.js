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
    m.set(135, 13, 'k');
    m.lucky(138, 10, 'grapple');
    // secret only the hook opens: a canopy nest straight above the bell meadow (hook-ring spot)
    m.str(140, 5, '--'); m.set(141, 4, '2'); m.set(140, 4, '+');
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
    m.str(189, 10, 'b'); m.lucky(190, 10, 'heart'); m.str(191, 10, 'b');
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
        [139, 13, 141, 4],  // gem 2: Grapple Hook straight up into the canopy nest (block at 138)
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
    b.fill(8, 13, 23, 13, '^');
    b.fill(2, 2, 30, 2, '#');
    b.e(11, 3, 'rope:5:50:0'); b.e(17, 3, 'rope:5:50:180'); b.e(23, 3, 'rope:5:50:0');
    // red coins on the swing paths; two sit low (climb down the vine), one high (release late)
    for (const [x, y] of [[9, 8], [11, 9], [13, 7], [15, 7], [17, 9], [19, 5], [22, 6], [25, 4]]) b.e(x, y, 'redcoin');
    b.fill(26, 6, 30, 6, '#'); b.set(28, 5, '3'); b.coins(26, 5, 2);
    b.coins(25, 12, 4);
    b.door(29, 12, { to: 'main', door: 1 });
    const hollow = b.room({ reachHints: [[7, 12, 25, 12], [7, 12, 27, 5]] });

    J.addLevel(11, {
      name: 'Tanglevine Jungle', short: '11 TANGLEVINE JUNGLE', theme: 'jungle', music: 'wilds', tagline: 'SWING ON THE JUNGLE VINES!', secrets: 4, par: 240,
      rooms: { main, hollow },
    });
  })();
})();
