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
    m.e(30, 10, 'seerblock:12'); // the Seer Block debut: its eye peeks back at the pocket behind the start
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
    m.str(136, 10, '?'); m.lucky(137, 10, 'frost'); m.e(138, 10, 'magnetblock:14'); // the magnet pulls the barrel-line coins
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
    m.pit(196, 225); m.liquid(196, 225); // the mill race (dug first: pit() clears whole columns)
    m.fill(190, 0, 229, 3, '#');
    m.fill(202, 2, 207, 3, '.');
    m.fill(190, 4, 190, 10, '#');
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
    m.set(251, 11, 'E');
    const main = m.room({
      // (the checker flies the barrels itself now; it doesn't take the aim barrel's up-right shot
      // into the mill attic: replay L16_mill_attic)
      reachHints: [[192, 13, 204, 3]], // the mill attic secret
    });
    // -- bonus: the Cider Cellar. A red ring starts the clock; the red coins hang on barrel lines.
    const c = new R(30, 15, { theme: 'pumpkin', indoor: true, bgwall: 'all', music: 'spooky', ambient: 'motes' });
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
    const cellar = c.room();
    J.addLevel(16, {
      name: 'Pumpkin Hollow', short: '16 PUMPKIN HOLLOW', theme: 'pumpkin', music: 'spooky', tagline: 'RIDE THE CIDER BARRELS!', secrets: 4, par: 240,
      rooms: { main, cellar },
    });
  })();

  // ============================================================
  // LEVEL 17 - GRAVESTONE GROVE (ring the spirit bells to swap which ghost platforms are solid)
  // Bells are `switch` props, ghost platforms are `sblock`s. Colour state is per room, so each
  // colour gets one job at a time: blue = first bridge and the final gauntlet (which has its own
  // bell to fix the state), yellow = ghost stair, green = the crypt gate. The tomb secret is a
  // boomerang corner switch.
  // Branching: after the gate, Grapple Hook (high road) or Surf Board (low road).
  // ============================================================
  (() => {
    const m = new R(250);
    m.ground(0, 249);
    // -- calm: the lych gate, then a Grave Grabber alone on open ground
    m.set(3, 13, '@');
    m.coins(7, 11, 4, -1);
    m.str(12, 10, 'b?b');
    m.e(22, 13, 'grabber:4');
    m.coins(19, 10, 5, -1);
    // -- intro: ring the blue bell and a ghost bridge appears (and the ghost wall beyond fades)
    m.e(33, 10, 'switch:blue');
    m.pit(36, 43); m.liquid(36, 43);
    for (let x = 36; x <= 43; x++) m.e(x, 14, 'sblock:blue:off');
    m.coins(37, 11, 6, -1);
    for (let y = 11; y <= 13; y++) m.e(46, y, 'sblock:blue');
    // -- develop: the ghost stair. Stand under the yellow bell and ring it: the step you stand on
    //    fades and the one above you appears.
    m.e(52, 13, 'grabber:3');
    for (let x = 61; x <= 63; x++) m.e(x, 11, 'sblock:yellow');
    m.e(63, 7, 'switch:yellow');
    for (let x = 62; x <= 65; x++) m.e(x, 10, 'sblock:yellow:off');
    m.coins(56, 12, 3);
    m.ground(70, 101, 8); // Chapel Hill
    // -- Chapel Hill: the Boomerang debut, first used on a Jack-o'-Trot. Below the hill's far face
    //    is a sealed tomb. The bullseye on the grave slab beside it hides behind the slab's lip:
    //    only the boomerang's curl comes back over the lip and hits it, and the tomb gate lifts.
    m.str(74, 4, 'b'); m.lucky(75, 4, 'boomerang'); m.str(76, 4, 'b');
    m.coins(78, 6, 3);
    m.e(85, 7, 'jacko:edge');
    m.coins(92, 6, 4);
    m.fill(97, 10, 101, 11, '.'); m.e(101, 11, 'gate:tomb:2:u'); // the gem alcove and its gate
    m.set(98, 11, '1'); m.set(99, 11, 'o'); m.set(100, 11, 'o'); m.set(97, 10, '+');
    m.str(104, 11, '###'); m.e(105, 10, 'cornerswitch:tomb'); // the grave slab and its bullseye
    // -- the crypt gate: a mausoleum to the sky, its door a ghost wall three blocks thick. The
    //    green bell is inside; throw the boomerang through the ghost wall to ring it.
    m.set(110, 13, 'k');
    m.str(113, 10, 'b'); m.lucky(114, 10, 'boomerang'); m.str(115, 10, 'b'); // refill beside the gate
    m.fill(118, 0, 128, 9, '#');
    for (let x = 118; x <= 120; x++) for (let y = 10; y <= 13; y++) m.e(x, y, 'sblock:green');
    m.e(123, 13, 'switch:green'); m.set(124, 13, '#');
    m.coins(125, 12, 3);
    // -- the fork: second bell, then two blocks. Grapple Hook = the high road along the hanging
    //    rails (hook-ring lock spot: the first rail); Surf Board = the low road across the
    //    Drowned Graves (long-current-river lock spot). Each road hides one prize.
    m.str(134, 10, 'b'); m.lucky(135, 10, 'grapple'); m.str(136, 10, 'bb'); m.lucky(138, 10, 'surf'); m.str(139, 10, 'b');
    m.pit(144, 179); m.liquid(144, 179, 14);
    m.str(140, 6, '------'); m.col(140, 3, ':::'); m.col(145, 3, ':::');
    for (const [a, b] of [[150, 153], [158, 161], [166, 169], [174, 177]]) { m.str(a, 6, '-'.repeat(b - a + 1)); m.col(a, 3, ':::'); m.col(b, 3, ':::'); }
    m.coins(147, 4, 2); m.coins(150, 5, 4); m.coins(155, 4, 2); m.coins(163, 4, 2); m.coins(166, 5, 4); m.coins(171, 4, 2);
    m.set(152, 13, 'X'); m.set(172, 13, 'X');
    m.fill(157, 9, 163, 9, '#'); m.set(161, 13, '2'); m.coins(158, 12, 3); // the sunken crypt roof: gem 2 under it
    m.set(166, 9, 'o'); m.set(167, 9, 'o'); m.hidden(168, 9, '1up'); m.set(169, 9, 'o');
    m.coins(146, 12, 4); m.coins(174, 11, 3, -1);
    // -- the far bank: the bell tower gatehouse. Its roof is the end of the high road, and the
    //    crypt door up there is the high road's prize. The low road comes out underneath.
    m.fill(181, 6, 186, 9, '#');
    m.door(184, 5, { to: 'crypt', door: 0, secret: true });
    m.door(189, 13, { hidden: true }); // the crypt's way out
    m.e(184, 10, 'bat'); // hangs under the gatehouse
    m.set(192, 13, 'k'); // checkpoint 2, before the hardest part
    m.e(201, 10, 'heartblock'); // a landmark and a heart before the gauntlet
    m.e(197, 13, 'grabber:4');
    m.coins(192, 11, 4);
    // -- conclusion: the bell gauntlet. Ghost platforms over the pit swap every time a bell is
    //    rung, so ring each bell in mid-jump. The bank bell sets the first platform.
    m.e(203, 10, 'switch:blue');
    m.pit(207, 221); m.liquid(207, 221);
    for (const [x0, y, col, by] of [[209, 12, 'blue', 8], [212, 11, 'blue:off', 7], [215, 12, 'blue', 8], [218, 11, 'blue:off', 0]]) {
      for (let x = x0; x <= x0 + 2; x++) m.e(x, y, 'sblock:' + col);
      if (by) m.e(x0 + 2, by, 'switch:blue'); // each bell hangs over the right end of its platform
    }
    m.coins(209, 9, 2); m.set(213, 8, 'o'); m.set(216, 9, 'o'); m.set(219, 8, 'o');
    // -- home: the Shygeist, alone on safe ground at the end (it follows whoever turns their back,
    //    so it must not meet Jamie before the gauntlet)
    m.e(238, 8, 'shygeist');
    m.e(232, 10, 'frostblock'); // freeze the Shygeist and the Grabber's hand
    m.e(234, 13, 'grabber:3');
    m.coins(235, 11, 5, -1);
    m.set(247, 13, 'E');
    const main = m.room({
      // (a switch rung by a thrown boomerang isn't simulated)
      reachHints: [[117, 13, 121, 13]], // the boomerang rings the green bell through the ghost gate
    });
    // -- bonus: the Crypt. Its bells only ring in here (colour state is per room).
    const c = new R(44, 15, { theme: 'graveyard', indoor: true, bgwall: 'all', music: 'spooky', ambient: 'motes' });
    c.fill(0, 0, 43, 5, '#'); c.ground(0, 43, 13); c.fill(0, 0, 0, 14, '#'); c.fill(43, 0, 43, 14, '#');
    c.door(2, 12, { to: 'main', door: 1 });
    c.e(9, 8, 'switch:red'); c.e(5, 8, 'switch:yellow');
    for (let y = 6; y <= 12; y++) c.e(14, y, 'sblock:red');
    c.fill(18, 12, 25, 12, '^');
    for (let x = 17; x <= 26; x++) c.e(x, 10, 'sblock:red:off'); // two clear tiles to jump from
    c.e(21, 6, 'switch:blue');
    for (let y = 6; y <= 12; y++) c.e(28, y, 'sblock:blue');
    c.set(38, 12, '3');
    for (const [x, y] of [[37, 11], [37, 12], [39, 11], [39, 12], [38, 10]]) c.e(x, y, 'sblock:yellow');
    c.coins(17, 9, 9); c.coins(31, 12, 5); c.coins(6, 12, 6);
    c.set(12, 9, 'T'); c.set(33, 9, 'T');
    const crypt = c.room();
    J.addLevel(17, {
      name: 'Gravestone Grove', short: '17 GRAVESTONE GROVE', theme: 'graveyard', music: 'spooky', tagline: 'RING THE SPIRIT BELLS!', secrets: 3, par: 260,
      rooms: { main, crypt },
    });
  })();

  // ============================================================
  // LEVEL 18 - HAUNTED MANOR (find the three keys to open the grand stair)
  // A key chain with backtracking: each lock is met before its key. Key A is west of the foyer,
  // key B is in the dark library, key C is past the cloak ward, and its mirror carries Jamie back
  // behind the last lock. Checkpoints sit just past locks A and B, so a respawn never puts
  // Jamie behind a lock that has closed again (the level is rebuilt on respawn); a third sits at
  // the mouth of the Ward, the hardest part.
  // ============================================================
  (() => {
    const m = new R(230, 17, { indoor: true, bgwall: 'windows', ambient: 'motes' });
    m.ground(0, 229); m.fill(0, 0, 229, 2, '#'); m.fill(0, 3, 0, 13, '#'); m.fill(229, 3, 229, 13, '#');
    // -- the West Gallery: key A on its plinth, guarded by Mr. Vanish (alone). A mirror pair
    //    reaches a sealed portrait alcove with gem 1.
    m.set(3, 13, 'X'); m.e(3, 12, 'key');
    m.e(14, 9, 'vanish:8');
    m.fill(3, 3, 9, 3, '#'); m.fill(3, 7, 9, 7, '#'); m.fill(3, 4, 3, 6, '#'); m.fill(9, 4, 9, 6, '#');
    m.e(5, 6, 'tele:g'); m.e(20, 13, 'tele:g');
    m.set(7, 5, '1'); m.set(8, 6, 'o'); m.set(6, 5, 'o');
    m.set(9, 10, 'o'); m.set(10, 10, 'o'); m.hidden(11, 10, '1up'); m.set(12, 10, 'o');
    m.coins(16, 12, 3);
    // -- the Foyer: Jamie starts between the first lock and the gallery. The Seer Block shows
    //    the gallery's hidden block from here.
    m.set(30, 13, '@');
    m.e(33, 10, 'seerblock:12');
    m.set(27, 9, 'T'); m.set(37, 9, 'T');
    m.fill(40, 3, 40, 10, '#'); m.e(40, 11, 'lock:3');
    m.set(43, 13, 'k');
    // -- the East Hall: a Bonestack alone, the library door, a bomb-sealed treasury alcove
    m.e(52, 13, 'bonestack:2');
    m.coins(46, 11, 4, -1);
    m.door(60, 13, { to: 'library', door: 0 });
    m.set(58, 9, 'T'); m.set(62, 9, 'T');
    m.e(68, 3, 'bat');
    m.coins(65, 11, 6, -1);
    m.e(84, 13, 'bonestack:3');
    m.coins(80, 10, 3);
    // lock B hangs under a thick lintel; high in it, a treasury alcove sealed with crates. The
    // Bomb Block beside the seal is the tell (and the key).
    m.fill(96, 3, 100, 10, '#'); m.fill(97, 8, 99, 9, '.');
    m.set(96, 8, 'b'); m.set(96, 9, 'b');
    m.door(98, 9, { to: 'treasury', door: 0, secret: true });
    m.str(92, 12, '----'); m.e(95, 8, 'bombblock');
    m.e(100, 11, 'lock:3');
    m.set(103, 13, 'k');
    // -- the Cloak wing: the Shadow Cloak debut. First use: a Bonestack too tall to jump in a
    //    low corridor (phase through it).
    m.str(107, 10, 'b'); m.lucky(108, 10, 'cloak'); m.str(109, 10, 'b');
    m.fill(114, 3, 124, 10, '#');
    m.e(122, 13, 'bonestack:3');
    m.coins(115, 12, 9);
    m.coins(128, 11, 5, -1);
    // -- under the upper hall: the slab overhead is the floor of the last corridor
    m.fill(140, 8, 189, 8, '#');
    m.fill(137, 3, 139, 8, '#'); // the upper hall is sealed at its west end: no flying in from below
    m.e(150, 9, 'bat');
    m.coins(143, 12, 4); m.coins(170, 12, 4);
    // -- the grand stair: floating steps up to the landing, where lock C bars the upper hall
    m.str(195, 11, '---'); m.str(191, 9, '---');
    m.e(183, 3, 'lock:5');
    // -- the Ward (forced cloak): an iron-maiden passage, spikes above and below, too low to jump
    //    and too long to hop. A refill block waits at its mouth. A third checkpoint stands before
    //    it: a respawn rebuilds every lock and key, so each bell sits past the lock before it.
    m.set(197, 13, 'k');
    m.str(199, 10, 'b'); m.lucky(200, 10, 'cloak'); m.str(201, 10, 'b');
    // (two tiles high, so no carried-in jetpack or cloud floats over the floor spikes)
    m.fill(204, 3, 211, 10, '#'); m.fill(204, 11, 211, 11, 'v'); m.fill(204, 14, 211, 14, '^');
    // -- key C, the mirror home (it lands on the stair landing, at lock C), and the jewel closet
    //    behind a laser grid that only a cloaked Jamie walks through: gem 3 at the back
    m.e(220, 13, 'key');
    m.e(222, 13, 'tele:m'); m.e(187, 7, 'tele:m');
    m.fill(224, 3, 228, 10, '#'); m.e(224, 13, 'lasergrid:3');
    m.set(228, 13, '3'); m.set(226, 13, 'o'); m.set(227, 13, 'o'); m.set(226, 12, '+');
    // the closet's way out (a cloak that runs out or is lost inside must not trap him): a mirror up
    // to a sealed booth in the closet's roof; its blue switch drops the booth's wall and he jumps
    // down to the hall. Nothing gets in from outside (no flight, no thrown boomerang).
    m.e(225, 13, 'tele:j');
    m.fill(225, 5, 227, 6, '.'); m.set(225, 4, '.'); m.e(226, 6, 'tele:j'); m.e(225, 4, 'switch:blue');
    m.set(224, 5, '.'); m.set(224, 6, '.'); m.e(224, 5, 'sblock:blue:on'); m.e(224, 6, 'sblock:blue:on');
    m.coins(215, 11, 3);
    // -- the upper hall: the walk home to the bell, a Shygeist and Mr. Vanish
    m.e(170, 7, 'bonestack:2');
    m.e(158, 5, 'vanish:6');
    m.coins(176, 6, 5); m.coins(150, 6, 5);
    m.set(143, 7, 'E');
    const main = m.room();
    // -- the Library: dark, lamps to light, shelves to climb; key B on the top shelf, gem 2 in
    //    the far top corner
    const l = new R(48, 17, { theme: 'manor', indoor: true, bgwall: 'all', dark: true, ambient: 'motes', music: 'spooky' });
    l.ground(0, 47); l.fill(0, 0, 47, 2, '#'); l.fill(0, 3, 0, 13, '#'); l.fill(47, 3, 47, 13, '#');
    l.door(3, 13, { to: 'main', door: 0 });
    for (const [a, b, y] of [[8, 14, 11], [16, 22, 8], [24, 30, 11], [32, 38, 8], [40, 46, 5], [11, 13, 6], [4, 8, 5]]) l.str(a, y, '-'.repeat(b - a + 1));
    l.e(44, 4, 'key');
    l.set(5, 4, '2'); l.set(7, 4, 'o'); l.set(6, 4, '+');
    for (const x of [6, 19, 28, 36]) l.e(x, 12, 'lamp:110');
    l.e(35, 5, 'shygeist');
    l.e(20, 3, 'spider:5');
    l.coins(9, 10, 5); l.coins(25, 10, 5); l.coins(33, 7, 5); l.coins(41, 4, 3);
    const library = l.room();
    // -- bonus: the Treasury. The P-switch turns the coin trail into steps up to the shelf.
    const t = new R(36, 15, { theme: 'manor', indoor: true, bgwall: 'all', ambient: 'motes', music: 'spooky' });
    t.fill(0, 0, 35, 1, '#'); t.ground(0, 35, 13); t.fill(0, 0, 0, 14, '#'); t.fill(35, 0, 35, 14, '#');
    t.door(2, 12, { to: 'main', door: 1 });
    t.e(7, 12, 'pswitch:9');
    for (const [x, y] of [[11, 11], [12, 11], [14, 9], [15, 9], [17, 7], [18, 7], [20, 5], [21, 5]]) t.set(x, y, 'o');
    t.str(24, 7, '##########');
    t.e(28, 3, 'slotblock'); t.e(32, 6, 'chest:coins15');
    t.fill(26, 10, 33, 12, 'b');
    t.coins(4, 12, 2); t.coins(26, 6, 3);
    t.set(5, 9, 'T'); t.set(23, 9, 'T');
    const treasury = t.room();
    J.addLevel(18, {
      name: 'Haunted Manor', short: '18 HAUNTED MANOR', theme: 'manor', music: 'spooky', tagline: 'FIND THE THREE KEYS!', secrets: 4, par: 300,
      rooms: { main, library, treasury },
    });
  })();

  // ============================================================
  // LEVEL 19 - CLOCKTOWER CLIMB (ride the clockwork up the tower)
  // A vertical level: a 30 x 80 tower of six storeys. Each storey is a girder floor with its way
  // up at one end, alternating sides, so the climb zig-zags. Central idea: the tower's gear
  // carriages (track platforms) carry Jamie while pendulums swing through his path.
  //   intro    storey 0: the gear lift, alone (Cuckoo Clock debut on the floor before it)
  //   develop  storey 2: a gear carriage over spikes under a pendulum
  //   twist    storey 3: a fast pendulum gauntlet; the Clock Block (debut) slows it to a crawl
  //   set piece storey 4 (after checkpoint 2): a balloon ride up the cuckoo shaft
  //   conclude the belfry: the bell lift rides up and over the goal wall, under the swinging bell
  // The Gale Horn debuts on storey 1: first it bats Mr. Vanish's cards back at him on open
  // floor, then it spins the pinwheel that lifts the gates to the stair closet (forced; a refill
  // block stands by). In the belfry a second pinwheel raises a lift to gem 3 (pinwheel lock).
  // Rows: storey floors at 77 (ground), 65, 53, 41, 29, 21; the belfry is rows 3-20.
  // ============================================================
  (() => {
    const m = new R(30, 80, { indoor: true, bgwall: 'windows', ambient: 'dust' });
    m.fill(0, 0, 29, 2, '#'); m.ground(0, 29, 77); m.fill(0, 3, 0, 76, '#'); m.fill(29, 3, 29, 76, '#');
    m.fill(1, 65, 23, 65, '#'); // floor A: the way up is at the right (x 24-28)
    m.fill(5, 53, 28, 53, '#'); // floor B: the way up is the stair closet at the left
    m.fill(1, 41, 23, 41, '#'); // floor C: right
    m.fill(5, 29, 28, 29, '#'); // floor D: left
    m.fill(1, 21, 22, 21, '#'); // floor E, the belfry: the balloon shaft rises at the right
    // -- storey 0, the Works: the Cuckoo Clock alone on safe floor, its back to a pillar
    m.set(2, 76, '@');
    m.coins(4, 73, 4, -1);
    m.str(7, 73, '?');
    m.pillar(13, 75, 76); m.e(12, 76, 'cuckoo:3');
    m.coins(16, 74, 5);
    // the gear lift (intro): it rises through the gap in floor A and comes back down
    m.e(26, 76, 'tplat:u12:3:0.8');
    m.coinCol(26, 68, 5);
    // gem 1: a shelf to the left of the lift's shaft, a long hop off the moving lift
    m.str(18, 69, '----'); m.set(19, 68, '1'); m.set(20, 68, 'o'); m.set(21, 68, 'o');
    m.set(23, 67, 'o');
    // -- storey 1: the Gale Horn. Mr. Vanish alone on open floor (bat his cards back), then the
    //    pinwheel: its gust lifts the three gates to the stair closet for 6 s
    m.str(19, 61, 'b'); m.lucky(20, 61, 'gale'); m.str(21, 61, 'b');
    m.e(15, 58, 'vanish:6');
    m.coins(16, 63, 3);
    m.str(12, 61, 'b'); m.lucky(13, 61, 'gale'); m.str(14, 61, 'b'); // refill beside the gate
    m.e(10, 64, 'pinwheel:a:6');
    m.fill(5, 54, 7, 61, '#'); for (const x of [5, 6, 7]) m.e(x, 64, 'gate:a:3:u');
    m.str(1, 62, '--'); m.str(3, 59, '--'); m.str(1, 56, '--'); // the stair closet
    m.coinCol(2, 57, 3);
    // -- storey 2: checkpoint, then a gear carriage over the spikes, a pendulum over the carriage
    m.set(7, 52, 'k');
    m.fill(10, 52, 20, 52, '^');
    m.e(9, 49, 'tplat:r10:3:1');
    m.e(14, 42, 'pendulum:5:50:1:0');
    m.coins(10, 46, 9, -1);
    m.set(21, 48, 'o'); m.hidden(22, 49, '1up'); m.set(23, 48, 'o'); // a pair of coins round an empty spot
    // the way up at the right: three girder steps; a Cuckoo Clock on the wall punches across the top one
    m.str(25, 49, '---'); m.str(22, 46, '---'); m.str(25, 43, '---');
    m.e(28, 44, 'cuckoo:3:0.4');
    m.coins(25, 47, 3); m.coins(22, 44, 3);
    // -- storey 3 (twist): three fast pendulums. The Clock Block slows them (and everything else)
    m.e(18, 37, 'clockblock:10');
    for (const [x, ph] of [[6, 0], [10, 120], [14, 240]]) m.e(x, 30, 'pendulum:8:18:1.8:' + ph);
    m.coins(7, 38, 9);
    // the Bridge Block grows a ladder to the loft nook (bonus door) in the rafters: two girder
    // steps lead up level with its top, step across onto it and climb
    m.e(23, 37, 'bridgeblock:u:6'); m.str(20, 39, '--'); m.str(21, 37, '--');
    m.fill(25, 32, 28, 32, '#'); m.door(27, 31, { to: 'loft', door: 0, secret: true }); m.set(26, 30, 'T');
    m.coins(24, 31, 2);
    // the way up at the left: the second gear lift
    m.e(2, 40, 'tplat:u11:3:1');
    m.coinCol(2, 31, 6);
    // -- storey 4: checkpoint 2, then the set piece. A balloon ride up the cuckoo shaft: the big
    //    Cuckoo Clock's bird punches left across it (only the clock's own side is safe, or go up
    //    while the bird is in), then the tower's great pendulum sweeps the top of the shaft; time
    //    the drift left over the belfry floor under it (JUMP lets go of the balloons with a hop).
    m.set(7, 28, 'k');
    // a short Bonestack patrols the shaft's foot; the stub pillar keeps it off the checkpoint
    m.pillar(13, 28, 28); m.e(18, 28, 'bonestack:2');
    m.coins(10, 26, 8, -1);
    m.fill(22, 22, 22, 25, '#'); // the shaft's left wall
    m.e(24, 25, 'balloonblock');
    m.e(28, 24, 'cuckoo:4'); m.e(26, 4, 'pendulum:13:16:1:90');
    m.coinCol(26, 16, 6);
    // -- the belfry: the bell lift rides up and over the goal wall, under the swinging bell
    m.fill(7, 10, 7, 20, '#'); // the goal wall
    m.e(10, 19, 'tplat:u10l4:3:0.9');
    m.e(13, 3, 'pendulum:4:50:0.9:0'); // the clapper: it clears the ride, but not a jump off it for the coins
    m.set(3, 20, 'E');
    m.coins(7, 7, 4); m.coins(2, 17, 4);
    // gem 3 (pinwheel lock): stand on the lift and blow the pinwheel; the lift climbs into the
    // bell-rope nook. A refill block stands by.
    m.str(15, 17, 'b'); m.lucky(16, 17, 'gale'); m.str(17, 17, 'b');
    m.e(18, 20, 'pinwheel:b:6');
    m.e(20, 20, 'gate:b:9:lift:2');
    m.fill(19, 3, 19, 10, '#'); m.fill(23, 3, 23, 10, '#');
    m.set(21, 10, '3'); m.set(20, 10, '+'); m.coins(20, 7, 3);
    const main = m.room();
    // -- bonus: the Gear Loft. Ride the great gear ring round the loft; gem 2 at its crown.
    const g = new R(30, 15, { theme: 'clocktower', indoor: true, bgwall: 'all', ambient: 'dust', music: 'spooky' });
    g.fill(0, 0, 29, 2, '#'); g.ground(0, 29, 13); g.fill(0, 0, 0, 14, '#'); g.fill(29, 0, 29, 14, '#');
    g.door(2, 12, { to: 'main', door: 0 });
    g.e(8, 12, 'tplat:u7r12d7l12:3:1.1');
    g.coinCol(7, 5, 6); g.coinCol(21, 5, 6); g.coins(9, 4, 11);
    g.set(14, 3, '2');
    g.e(24, 12, 'chest:coins10');
    g.set(5, 9, 'T'); g.set(25, 9, 'T');
    const loft = g.room();
    J.addLevel(19, {
      name: 'Clocktower Climb', short: '19 CLOCKTOWER CLIMB', theme: 'clocktower', music: 'spooky', tagline: 'RIDE THE CLOCKWORK UP!', secrets: 3, par: 280,
      rooms: { main, loft },
    });
  })();

  // ============================================================
  // LEVEL 20 - PHANTOM OPERA (swing through the backstage rigging to the stage) + MAESTRO PHANTASMO
  // The approach is the world's exam: ropes and hanging flats over the open stage traps (lethal),
  // the boomerang's corner switch, the Shygeist and the Cuckoo Clock again, and the Opera Masks.
  // ============================================================
  (() => {
    const m = new R(150, 17, { indoor: true, bgwall: 'windows', ambient: 'sparkle' });
    m.ground(0, 149);
    m.pit(49, 57); m.pit(64, 78); m.pit(99, 127); // the stage traps (bottomless)
    m.pit(86, 89); m.ground(86, 89, 16); // the orchestra rail: a dip in the boards
    m.fill(0, 0, 149, 2, '#'); m.fill(0, 3, 0, 13, '#'); m.fill(149, 3, 149, 13, '#');
    // -- the stage door: a practice rope swinging over the boards, then the Opera Masks (debut)
    //    orbiting alone over open floor, and the Boomerang to answer them
    m.set(3, 13, '@'); m.set(1, 9, 'T');
    m.e(9, 3, 'rope:8:40:0'); m.coins(6, 11, 7, 1);
    m.e(16, 9, 'masks:2');
    m.str(21, 10, 'b'); m.lucky(22, 10, 'boomerang'); m.str(23, 10, 'b');
    // -- gem 1 (corner-switch lock): the fly gallery is shut by a gate; the bullseye sits behind the
    //    lip of a scenery crate, and only the boomerang's curl rings it. A refill block stands by.
    m.lucky(27, 10, 'boomerang');
    m.str(32, 11, '###'); m.e(33, 10, 'cornerswitch:fly');
    m.str(34, 8, '---'); // the catwalk up from the crate
    m.fill(37, 5, 45, 8, '#'); m.fill(38, 6, 44, 7, '.'); m.set(37, 6, '.'); m.set(37, 7, '.');
    m.e(37, 7, 'gate:fly:2:u');
    m.set(38, 7, 'o'); m.set(39, 7, 'o'); m.set(40, 7, '+'); m.set(41, 7, 'o'); m.set(42, 7, 'o'); m.set(43, 7, '1');
    m.coins(38, 4, 7); // on the gallery roof
    // -- the first trap: one rope
    m.e(53, 3, 'rope:8:45:0'); m.coins(50, 9, 7, 1); m.coins(59, 13, 4); // the pillar between the traps
    // -- the second trap: rope, a hanging flat, rope
    m.e(67, 3, 'rope:8:45:0'); m.e(72, 3, 'swingplat:8:35:1:3:180'); m.e(77, 3, 'rope:8:45:180');
    m.coins(69, 8, 6);
    m.set(81, 10, 'o'); m.hidden(82, 10, '1up'); m.set(83, 10, 'o'); // the gap in the coin pair is the tell
    // -- the orchestra rail: the coins dip into it, and a trapdoor leads down into the pit (bonus)
    m.coins(85, 13, 6, 2);
    m.door(88, 15, { to: 'pit', door: 0, secret: true });
    m.coins(90, 13, 3);
    m.set(94, 13, 'k'); // checkpoint 1, before the hardest part
    m.e(96, 10, 'discoblock:5'); // the masks out there dance (and hold still) for five seconds
    // -- the set piece, the Grand Drape: four swings and a rest flat over the long trap, a pair of
    //    masks circling the flat. Gem 3 is up in the flies: climb the last rope (the coins run up it)
    //    and leap off near its top onto the box ledge.
    m.e(102, 3, 'rope:8:45:0');
    m.str(106, 10, '------');
    m.e(112, 6, 'masks:2'); // over the flat's far end: they clear his head, not his jump for the next rope
    m.e(114, 3, 'rope:8:45:180'); m.e(119, 3, 'swingplat:8:40:1:3:90'); m.e(124, 3, 'rope:8:45:0');
    m.coins(103, 12, 3); m.coins(115, 12, 3); m.coins(119, 7, 3);
    m.coinCol(124, 4, 4);
    m.str(126, 5, '---'); m.set(127, 4, '3'); m.set(126, 4, '+'); m.set(128, 4, 'o');
    // -- the wings: the prompter's box (a Cuckoo Clock on top: time the hop), checkpoint 2, a Heart
    //    Block and the Flame block (fire hurts the Maestro while he's stunned), then the stage door
    //    with a Shygeist behind it (no pit anywhere near, so its shove can't cost a life)
    m.fill(133, 11, 134, 13, '#'); m.e(133, 10, 'cuckoo:2:0'); // set back from the trap's edge
    m.coins(129, 13, 3);
    m.set(137, 13, 'k'); // checkpoint 2, right before the boss door
    m.e(139, 10, 'heartblock');
    m.lucky(141, 10, 'flame');
    m.coins(142, 13, 2);
    m.set(143, 9, 'T'); m.set(147, 9, 'T');
    m.door(145, 13, { to: 'arena', door: 0 });
    m.e(147, 12, 'shygeist'); // the stage-door ghost: it only creeps while Jamie looks away
    const main = m.room();
    // -- bonus: the Orchestra Pit. Bounce up the music stands (note blocks play a rising scale) to
    //    the domino row; knock one and the whole row falls, a coin each, the 1UP at the far end.
    //    Gem 2 waits on the conductor's podium.
    const o = new R(40, 15, { theme: 'opera', indoor: true, bgwall: 'all', ambient: 'sparkle', music: 'spooky' });
    o.fill(0, 0, 39, 2, '#'); o.ground(0, 39, 13); o.fill(0, 0, 0, 14, '#'); o.fill(39, 0, 39, 14, '#');
    o.door(2, 12, { to: 'main', door: 0 });
    // (two-wide stands four tiles apart and one up: holding right, each bounce lands on the next)
    for (const [x, y] of [[6, 12], [10, 11], [14, 10], [18, 9]]) { o.e(x, y, 'note'); o.e(x + 1, y, 'note'); o.set(x + 3, y - 3, 'o'); }
    for (let x = 22; x <= 33; x++) o.e(x, 8, x === 33 ? 'domino:a:1up' : 'domino:a');
    o.str(35, 6, '----'); o.set(37, 5, '2'); o.coins(23, 6, 10);
    o.coins(22, 12, 14);
    o.set(5, 9, 'T'); o.set(36, 10, 'T');
    const pit = o.room();
    // -- the stage: Maestro Phantasmo (a ? block by the door holds a Boomerang)
    const tempArena = () => {
      const t = new R(32, 16, { theme: 'opera', indoor: true, bgwall: 'all', music: 'boss', bossGoal: [28, 13] });
      t.fill(0, 0, 31, 1, '#'); t.ground(0, 31, 14); t.fill(0, 0, 0, 15, '#'); t.fill(31, 0, 31, 15, '#');
      t.door(2, 13, {});
      t.str(3, 9, '-----'); t.str(24, 9, '-----');
      t.lucky(9, 10, 'boomerang');
      t.e(15, 13, 'boss:phantasmo');
      return t.room();
    };
    const arena = J.BOSS_ARENAS && J.BOSS_ARENAS.phantasmo ? J.BOSS_ARENAS.phantasmo({ item: 'boomerang' }) : tempArena();
    Object.assign(arena.doors[0], { to: 'main', door: 1 });
    arena.music = 'boss2';
    J.addLevel(20, {
      name: 'Phantom Opera', short: '20 PHANTOM OPERA', theme: 'opera', music: 'spooky', tagline: 'FACE MAESTRO PHANTASMO!', secrets: 4, par: 240, boss: true,
      rooms: { main, pit, arena },
    });
  })();
})();
