'use strict';
/* World 4 - Spookmoor (levels 16-20). Design notes, beat lists and the level matrix are in
   docs/levels/world4.md. Rows: 0 = top; standard rooms are 17 tall with the ground surface on row
   14 (Jamie stands on row 13). Props the reach checker can't simulate are covered by room
   `reachHints`, each backed by a replay script in tools/replays/L<n>_*.txt. */
(() => {
  const R = J.RoomBuilder;

  // ============================================================
  // LEVEL 16 - PUMPKIN HOLLOW (cider barrels blast Jamie across the moonlit harvest)
  // Barrel flight lines keep a clear 3-row corridor; every 'aim' barrel ticks between up and
  // right, and each of its three shots lands somewhere safe (up drops back into the barrel).
  // ============================================================
  (() => {
    const m = new R(254);
    m.ground(0, 253);
    // -- the left pocket (test assumptions): behind the start, an earth bank with a soft foot hides
    //    a pumpkin patch. Tell: a coin trail running into the bank, away from where everyone looks.
    m.ground(17, 20, 5);
    m.fill(17, 12, 20, 13, 'f');
    m.coins(21, 13, 3);
    m.coins(5, 10, 9, -2);
    m.e(3, 13, 'chest:1up');
    m.set(12, 13, '+');
    // -- calm: the farm gate, then the first Jack-o'-Trot alone on open ground
    m.set(26, 13, '@');
    m.set(21, 9, 'T');
    m.coins(31, 11, 4);
    m.e(43, 13, 'jacko');
    // -- intro: a cider barrel at the foot of a hay bank too tall to jump; it only fires upward
    m.e(51, 12, 'barrel:u');
    m.coinCol(51, 7, 4);
    m.ground(52, 60, 7);
    m.coins(54, 5, 5);
    // -- the farmyard: an owl on the stump, the Seed Pouch, then the hayloft gem. The soil-patch
    //    lock spot is the stump under the loft (x 75); a beanstalk there climbs through the loft.
    m.str(64, 10, 'b'); m.lucky(65, 10, 'seed'); m.str(66, 10, 'b');
    m.pillar(68, 12, 13); m.e(68, 11, 'owl');
    m.fill(70, 3, 82, 3, 'b'); m.fill(70, 4, 70, 6, 'b'); m.fill(79, 4, 79, 9, 'b'); // barn roof, eave and walls
    m.str(71, 7, '--------');
    m.pillar(75, 13, 13); // a chopping stump under the loft: plant a beanstalk on it (soil-patch lock spot)
    m.set(76, 6, '1'); m.coins(72, 6, 3);
    m.set(80, 10, 'o'); m.set(81, 10, 'o'); m.hidden(82, 10, '1up'); m.set(83, 10, 'o'); // the gap in the coin row
    m.e(81, 4, 'spider:7');
    // -- develop: barrels over the bramble patch (a heart, not a life)
    m.fill(89, 13, 96, 13, '^');
    m.e(87, 11, 'barrel:r::9');
    m.coins(89, 11, 6);
    m.e(101, 12, 'barrel:ur::6');
    m.set(103, 10, 'o'); m.set(104, 9, 'o');
    m.ground(107, 109, 9); m.ground(110, 114, 10); // landing mesa, then a shelf one step down
    m.e(112, 9, 'jacko:edge');
    m.fill(116, 13, 129, 13, '^');
    m.e(115, 9, 'barrel:r::6'); m.e(121, 9, 'barrel:r::7');
    m.coins(117, 9, 3); m.coins(123, 9, 4);
    // -- rest: checkpoint bell and a Frost Mint (frozen Jack-o'-Trots leave no flame)
    m.set(133, 13, 'k');
    m.str(136, 10, '?'); m.lucky(137, 10, 'frost'); m.str(138, 10, '?');
    m.ground(139, 143, 13); m.e(141, 12, 'jacko:edge');
    // -- twist: aiming barrels over the bog. They tick up / up-right / right: fire on the arrow.
    //    Right = the low road, up-right = a high barrel and coins, up = straight back in.
    m.pit(144, 177); m.liquid(144, 177);
    m.e(145, 11, 'barrel:u:aim:8:r');
    m.e(150, 6, 'barrel:r:auto:4');
    m.set(147, 9, 'o'); m.set(148, 8, 'o'); m.coins(152, 6, 2);
    m.e(152, 11, 'barrel:r::6');
    m.coins(154, 11, 3);
    m.fill(158, 13, 162, 16, '#');
    m.e(165, 11, 'barrel:u:aim:8:r');
    m.coinCol(165, 7, 3); // coins never lie: fire straight up from here
    m.str(162, 5, '------'); m.fill(168, 4, 168, 5, '#');
    m.door(163, 4, { to: 'cellar', door: 0, secret: true, hidden: true });
    m.e(170, 6, 'barrel:r:auto:8');
    m.coins(172, 6, 4);
    m.e(172, 11, 'barrel:r::6');
    m.coins(174, 11, 3);
    // -- second bell before the mill run
    m.set(182, 13, 'k');
    m.door(186, 13, { hidden: true }); // the cellar's way out
    m.coins(183, 10, 3);
    // -- set piece: the cider mill run. Barrels relay Jamie through the mill over the mill race
    //    (30 tiles of bog under a roof). The aim barrel's up-right shot finds the attic coins.
    m.fill(190, 0, 229, 3, '#');
    m.fill(202, 2, 207, 3, '.');
    m.fill(190, 4, 190, 10, '#');
    m.pit(196, 225); m.liquid(196, 225);
    m.e(193, 12, 'barrel:r:auto:7');
    m.e(200, 12, 'barrel:u:auto:5');
    m.e(200, 7, 'barrel:r:aim:6:u');
    m.set(202, 5, 'o'); m.set(203, 4, 'o'); m.set(204, 3, '+'); // the up-right shot pokes into the attic
    m.e(206, 7, 'barrel:dr:auto:5');
    m.e(209, 10, 'barrel:r:auto:6');
    m.e(215, 10, 'barrel:ur:auto:5');
    m.e(218, 7, 'barrel:r:hold:9');
    m.coins(196, 12, 4); m.coinCol(200, 8, 3); m.coins(202, 7, 3); m.set(207, 8, 'o'); m.set(208, 9, 'o');
    m.coins(211, 10, 3); m.set(216, 9, 'o'); m.set(217, 8, 'o'); m.coins(220, 7, 5);
    m.ground(226, 233, 12);
    // -- conclusion: one aim barrel over the last ditch. Right = the bell knoll; up-right = the
    //    moon ledge with the third gem (seen from the knoll, six tiles out of reach).
    m.pit(234, 241); m.liquid(234, 241);
    m.e(235, 10, 'barrel:u:aim:7:r');
    m.str(239, 6, '-----'); m.set(241, 5, '3'); m.set(240, 5, 'o');
    m.ground(242, 253, 12);
    m.e(249, 11, 'jacko:edge');
    m.set(251, 11, 'E');
    const main = m.room({
      reachHints: [
        [51, 13, 53, 6], // intro barrel to the hay bank
        [75, 12, 76, 6], // Seed Pouch beanstalk on the stump, up through the loft floor
        [86, 13, 98, 13], [101, 13, 108, 8], [114, 9, 131, 13], // develop chains
        [143, 13, 160, 12], [161, 12, 180, 13], [161, 12, 164, 4], // twist; the cellar ledge
        [192, 13, 229, 11], // mill run
        [233, 11, 244, 11], [233, 11, 241, 5], // the last ditch; the moon ledge
      ],
    });
    // -- bonus: the Cider Cellar. A red ring starts the clock; the red coins hang on barrel lines.
    const c = new R(30, 15, { theme: 'pumpkin', indoor: true, bgwall: 'all', music: 'spooky' });
    c.fill(0, 0, 29, 1, '#'); c.ground(0, 29, 13); c.fill(0, 0, 0, 14, '#'); c.fill(29, 0, 29, 14, '#');
    c.door(2, 12, { to: 'main', door: 1 });
    c.e(5, 12, 'redring:1up:12');
    c.e(8, 11, 'barrel:u::6');
    c.e(8, 5, 'barrel:r::8');
    c.e(16, 5, 'barrel:r:aim:6:d');
    c.str(21, 7, '#######'); c.set(26, 6, '2'); c.coins(22, 6, 3);
    for (const [x, y] of [[8, 8], [11, 5], [14, 5], [25, 6], [13, 12], [20, 12]]) c.e(x, y, 'redcoin');
    c.coins(10, 12, 3); c.coins(15, 12, 4);
    c.set(4, 9, 'T'); c.set(27, 10, 'T');
    const cellar = c.room({ reachHints: [[8, 12, 22, 6]] });
    J.addLevel(16, {
      name: 'Pumpkin Hollow', short: '16 PUMPKIN HOLLOW', theme: 'pumpkin', music: 'spooky', tagline: 'RIDE THE CIDER BARRELS!', secrets: 4, par: 240,
      rooms: { main, cellar },
    });
  })();
})();
