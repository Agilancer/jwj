'use strict';
/* World 7 - Abyssal Coast (levels 31-35). Design notes, beat lists and reach hints:
   docs/levels/world7.md. Same RoomBuilder as levels 1-10 (src/levels.js). */
(() => {
  const R = J.RoomBuilder;

  // a block of liquid: '~' on the top row, 'w' below
  const pool = (m, x0, y0, x1, y1) => { m.fill(x0, y0, x1, y0, '~'); if (y1 > y0) m.fill(x0, y0 + 1, x1, y1, 'w'); return m; };
  // fill with liquid body only (no surface), e.g. a shaft cut through rock under water
  const wet = (m, x0, y0, x1, y1) => m.fill(x0, y0, x1, y1, 'w');
  // an underwater current (or an updraft above water): w x h tiles from (x, y), push in tenths of px/frame
  const current = (m, x, y, w, h, dx, dy = 0) => m.e(x, y, `windzone:${w}:${h}:${dx}:${dy}`);

  // ============================================================
  // LEVEL 31 - CORAL CATACOMBS
  // Idea: currents carry you through the reef's flooded catacombs.
  // Upper reef (rows 3-14) -> the Lock Hub -> STONE sinks Jamie through the upwelling shaft ->
  // the catacomb tunnel runs back LEFT under the reef to the key chamber -> the Rip (set piece)
  // races back right -> the elevator current lifts him into the hub -> unlock -> the shore.
  // ============================================================
  (() => {
    const W = 200, H = 36, SEA = 9;
    const m = new R(W, H);
    pool(m, 0, SEA, W - 1, H - 1); // the sea, everywhere below the surface
    m.fill(0, 32, W - 1, H - 1, '#'); // catacomb floor
    m.fill(0, 15, W - 1, 19, '#'); // the reef shelf: upper sea floor / catacomb ceiling
    m.fill(6, 25, 121, 26, '#'); // rock band between the catacomb tunnel (20-24) and the Rip (27-31)
    m.fill(125, 15, W - 1, H - 1, '#'); // everything east of the hub is solid below the shelf

    // ---------- upper reef: start islet ----------
    m.fill(0, 7, 15, 19, '#');
    m.set(3, 6, '@');
    m.str(7, 3, '?'); m.lucky(9, 3, 'boomerang'); m.str(11, 3, '?');
    m.coins(13, 6, 3);
    m.e(13, 3, 'magnetblock:10'); // the reef's coins swim to you for a while
    m.coins(16, 7, 4, -1); // dive arc
    // key chamber hollowed out of the islet (visited on the way back, from below)
    m.fill(2, 8, 13, 17, '.');
    m.fill(2, 18, 13, 19, '#'); pool(m, 7, 18, 9, 19); m.fill(9, 15, 9, 17, '|');
    m.e(3, 17, 'bubblespawner:120:6:0.7'); // bubble lift to the key shelf
    m.fill(5, 12, 9, 12, '#'); // key shelf
    m.e(8, 11, 'key'); m.e(6, 11, 'chest:coins12');
    m.coinCol(3, 11, 4);
    m.set(11, 17, 'k'); // checkpoint 2: before the Rip
    m.e(12, 14, 'heartblock'); // HEART BLOCK debut: a top-up before the Rip (stays put at full health)
    m.coins(10, 13, 2);

    // ---------- intro: the reef arch (forced, harmless current) ----------
    m.fill(26, 4, 33, 11, '#');
    current(m, 20, 12, 17, 3, 9); // rows 12-14 under the arch: a free ride east
    m.coins(21, 13, 15);
    m.set(29, 3, '1'); m.coins(27, 3, 2); m.coins(31, 3, 2);
    current(m, 34, 5, 2, 7, 0, -20); // a geyser against the arch's east wall: ride it up, steer left (gem 1)
    m.coinCol(35, 5, 3);

    // ---------- islands + Gloomgill's pool (angler alone, from the front) ----------
    // islands are reef arches: dry on top, a swim-through underneath; kelp hangs where you climb out
    const kelp = (x, y0, y1) => m.fill(x, y0, x, y1, '|');
    m.fill(40, 7, 44, 11, '#'); kelp(39, 6, 8);
    m.fill(58, 7, 62, 11, '#'); kelp(57, 6, 8);
    m.e(51, 12, 'angler:3');
    m.coins(45, 10, 13); // the surface lane is above its line of sight
    m.coins(49, 13, 5); // a riskier deep lane
    for (const cx of [56, 57, 58, 59, 61, 62, 63, 64]) m.set(cx, 4, 'o');
    m.hidden(60, 4, '1up'); // the gap in the coin row over the island

    // ---------- develop 1: down-current over an urchin bed ----------
    m.fill(64, 14, 78, 14, '^');
    current(m, 64, 10, 15, 4, 0, 9);
    m.coins(65, 10, 13);
    m.fill(79, 7, 83, 11, '#'); kelp(78, 6, 8);
    m.coins(80, 5, 3); // rest island

    // ---------- develop 2: a reef roof; the upper lane flows against you, the lower lane is calm ----------
    m.fill(86, 4, 99, 10, '#');
    current(m, 86, 11, 12, 2, -7);
    m.coins(87, 13, 10);
    m.set(91, 14, '^'); m.set(92, 14, '^'); m.set(95, 14, '^');
    m.e(89, 13, 'chomper:2');

    // ---------- the Lock Hub (an air cave; CP1, the Stone Skin blocks, two upwellings) ----------
    m.fill(98, 0, 128, 3, '#');
    m.fill(104, 8, 109, 14, '#'); m.set(105, 7, 'k'); kelp(103, 6, 8);
    m.lucky(106, 4, 'stone'); m.lucky(108, 4, 'stone'); // the debut block and its refill
    m.fill(110, 14, 111, 14, '#'); current(m, 110, 10, 2, 4, 0, -10); m.fill(110, 12, 111, 13, 'o'); // safe first use
    m.fill(112, 8, 115, 14, '#');
    wet(m, 116, 15, 118, 19); current(m, 116, 10, 3, 5, 0, -14); // the forced use: sink through (a statue clears it in ~40 frames)
    m.coinCol(117, 10, 3);
    m.fill(119, 8, 121, 14, '#');
    wet(m, 122, 15, 124, 31); current(m, 122, 11, 3, 21, 0, -16); // the elevator (return trip)
    m.fill(125, 8, 125, 14, '#'); kelp(124, 6, 8);
    m.fill(126, 0, 128, 14, '#'); m.fill(126, 5, 128, 7, '.');
    m.e(126, 5, 'lock:3');

    // ---------- the catacombs (rows 20-24), flowing west ----------
    m.fill(119, 20, 121, 24, '#'); // keeps the eel chamber apart from the elevator
    m.e(106, 22, 'eel:3'); // Zapeel alone in its chamber under the hub
    m.coins(100, 20, 4);
    current(m, 6, 20, 92, 5, -6);
    // reef teeth on the way: stalactites and stalagmites with urchins
    m.fill(90, 20, 91, 21, '#'); m.fill(84, 23, 85, 24, '#'); m.set(84, 22, '^'); m.set(85, 22, '^');
    m.fill(76, 20, 77, 21, '#');
    // air pocket with the hidden grotto door; a coin column rises into it
    m.fill(66, 16, 72, 18, '.'); pool(m, 68, 19, 70, 19); kelp(70, 17, 18);
    m.door(71, 18, { to: 'grotto', door: 0, secret: true, hidden: true });
    m.coinCol(69, 20, 3);
    // the twist: an eel in the current (you can't stop: time the gap)
    m.e(56, 22, 'eel:4:2');
    m.coins(50, 20, 3); m.coins(60, 24, 3);
    // the grotto's way back out
    m.fill(42, 16, 48, 18, '.'); pool(m, 44, 19, 46, 19); kelp(44, 17, 18);
    m.door(43, 18, {});
    m.fill(34, 23, 35, 24, '#'); m.set(34, 22, '^');
    m.e(28, 21, 'angler:2');
    m.e(18, 23, 'chomper:3');
    m.coins(20, 20, 6);
    m.coinCol(8, 20, 3); // up into the key chamber

    // ---------- the Rip (set piece): a racing current back east, urchin teeth to weave ----------
    current(m, 0, 27, 122, 5, 12);
    m.coinCol(3, 25, 3); // down through the gap in the band
    let up = true;
    for (let x = 14; x <= 110; x += 12) {
      if (up) { m.fill(x, 27, x + 2, 28, '#'); m.fill(x, 29, x + 2, 29, 'v'); m.coins(x - 1, 31, 5); }
      else { m.fill(x, 30, x + 2, 31, '#'); m.fill(x, 29, x + 2, 29, '^'); m.coins(x - 1, 27, 5); }
      up = !up;
    }
    m.e(32, 29, 'jelly:2'); m.e(68, 29, 'jelly:2'); m.e(100, 29, 'jelly:2');

    // ---------- the shore (after the lock) ----------
    m.fill(129, 8, 140, 14, '#');
    m.e(132, 7, 'chest:stone'); // a refill for the clam's plate further on
    m.coins(134, 6, 5);
    current(m, 141, 9, 36, 3, -7); // a head-current on the surface lane
    m.e(156, 13, 'eel:5');
    m.fill(152, 7, 153, 11, '#'); kelp(151, 6, 8); // a rock to rest on
    // gem 3 (STONE LOCK): a clam rock on the sea floor. Only a statue is heavy enough to press the
    // plate beside it, and the plate opens the clam's door for good.
    // The door is three gates deep and the back wall three tiles thick, so a blink can't skip the plate.
    m.fill(163, 12, 170, 14, '#'); wet(m, 163, 13, 167, 14);
    for (let x = 163; x <= 165; x++) m.e(x, 14, 'gate:g:2');
    m.e(160, 14, 'plate:g');
    m.set(167, 14, '3'); m.set(166, 14, '+'); m.coins(164, 11, 6);
    m.e(173, 12, 'angler:2');
    m.coins(171, 11, 4);
    m.fill(177, 8, W - 1, 14, '#'); kelp(176, 6, 8);
    m.set(184, 7, '#'); m.e(190, 7, 'crab:edge'); // the bell's guard, penned in by a rock
    current(m, 187, 2, 2, 6, 3, -16); // a last updraft: strike the bell high
    m.coinCol(188, 3, 3);
    m.set(193, 7, 'E');

    const main = m.room({
      swim: true, music: 'underwater', bg: 'beach',
      bgRects: [[0, 20, 124, 31], [2, 8, 13, 17], [100, 4, 125, 8], [66, 16, 72, 18], [42, 16, 48, 18], [116, 15, 118, 19]],
      reachHints: [[34, 9, 31, 3]],
    });

    // ---------- bonus: the Pearl Grotto (a current loop with a red-coin ring) ----------
    const g = new R(30, 16);
    g.fill(0, 0, 29, 1, '#'); g.fill(0, 14, 29, 15, '#'); g.fill(0, 0, 0, 15, '#'); g.fill(29, 0, 29, 15, '#');
    g.fill(1, 5, 5, 5, '#'); g.door(3, 4, { to: 'main', door: 0 }); g.fill(6, 3, 6, 5, '|');
    pool(g, 1, 6, 28, 13);
    g.fill(11, 9, 18, 10, '#'); // the island the current circles
    current(g, 6, 6, 18, 2, 10); current(g, 22, 6, 3, 8, 0, 10); current(g, 6, 12, 19, 2, -10); current(g, 6, 8, 2, 4, 0, -10);
    g.e(7, 7, 'redring:1up:12');
    for (const [rx, ry] of [[11, 7], [16, 7], [21, 7], [23, 10], [20, 12], [14, 12], [9, 12], [7, 9]]) g.e(rx, ry, 'redcoin');
    g.set(14, 11, '2'); g.set(15, 11, '+');
    g.coins(11, 8, 8);
    g.fill(24, 4, 28, 4, '#'); g.coins(24, 3, 5);
    const grotto = g.room({ theme: 'coral', swim: true, indoor: true, music: 'underwater', bgwall: 'all' });

    J.addLevel(31, {
      name: 'Coral Catacombs', short: '31 CORAL CATACOMBS', theme: 'coral', music: 'underwater', tagline: 'GO WITH THE FLOW!', secrets: 3, par: 260,
      rooms: { main, grotto },
    });
  })();

  // ============================================================
  // LEVEL 32 - SHIPWRECK SHOALS
  // Idea: blast from wreck to wreck in barrel cannons.
  // Intro: one held barrel over a short stretch of sea. Develop: an auto barrel hands Jamie to an
  // aiming barrel (fire RIGHT for the next wreck, UP-RIGHT for gem 1). Twist: the Big Wreck's hull,
  // where the new Drill Mitts bore through the bulkhead. Conclude: a zigzag volley of barrels under
  // cannon fire to the far beach. The sea is deadly (not a swim room).
  // ============================================================
  (() => {
    const W = 266;
    const m = new R(W);
    m.liquid(0, W - 1, 15);

    // ---------- the beach: Polly Roger alone ----------
    m.ground(0, 27, 13);
    m.set(2, 12, '@');
    m.pillar(10, 10, 12); // a beached mast stump
    m.e(5, 12, 'crate:coin');
    m.e(16, 7, 'parrot:4'); // 6 tiles over the sand: walk out of the bomb's blast
    m.coins(13, 11, 6);
    m.coins(21, 10, 3);
    // the first barrel: hop in, press JUMP
    m.e(25, 9, 'barrel:r:hold:9');
    m.coins(28, 9, 5);

    // ---------- wreck 1 (deck row 11) ----------
    m.fill(34, 11, 58, 16, '#');
    m.str(40, 7, '?'); m.lucky(41, 7, 'flame'); m.str(42, 7, '?');
    m.e(44, 7, 'slotblock'); // the pirates' one-armed bandit
    m.e(46, 10, 'crate');
    m.fill(47, 7, 52, 7, '-'); m.coins(47, 6, 6); // a fallen yardarm (the crate is the easy step)
    m.hidden(50, 3, '1up');
    m.coins(54, 10, 3);

    // ---------- the channel: Ferryback carries Jamie across ----------
    m.e(60, 14, 'turtle:0');
    m.coins(63, 13, 11);
    m.fill(77, 13, 80, 16, '#'); // sandbar

    // ---------- wreck 2 (deck row 10): a crab deck, a cannon at the bow ----------
    m.fill(81, 10, 104, 16, '#');
    m.str(86, 6, '?c?');
    // QUAKE BLOCK debut: two charges for a deck of crabs
    m.e(83, 6, 'quakeblock:2');
    m.e(92, 9, 'crab:edge'); m.e(97, 9, 'crab:edge');
    m.e(101, 9, 'cannon:l');
    m.coins(84, 9, 4);

    // ---------- the barrel chain: an auto barrel hands Jamie to an aiming barrel ----------
    m.e(105, 8, 'barrel:r:auto:10'); // level with the deck: just walk in
    m.e(115, 8, 'barrel:r:aim:10:ur'); // flips between RIGHT (wreck 3) and UP-RIGHT (gem 1)
    for (const [cx, cy] of [[117, 6], [118, 5], [119, 4], [120, 3]]) m.set(cx, cy, 'o'); // the up-right line
    m.coins(118, 8, 5); // the right line
    m.fill(123, 4, 129, 4, '-'); m.set(127, 3, '1'); // a broken yardarm high over the sea

    // ---------- wreck 3 (deck row 10): Polly again, a TNT cargo pile ----------
    m.fill(126, 10, 150, 16, '#');
    m.e(141, 5, 'parrot:3');
    m.fill(144, 7, 146, 9, 'b'); m.set(145, 8, 'o'); m.set(145, 9, 'o'); m.e(143, 9, 'tnt');
    m.coins(132, 9, 3);

    // ---------- the scale: two pans over the sea ----------
    m.e(152, 10, 'scale:6:3:2');
    m.coins(155, 7, 2);

    // ---------- the Big Wreck: CP1, DRILL MITTS (debut) ----------
    m.fill(162, 10, 207, 16, '#'); // hull, deck row 10
    m.set(164, 9, 'k');
    m.lucky(167, 6, 'drill'); m.lucky(169, 6, 'drill'); // the debut block and its refill
    // safe first use: a cargo pile with coins inside
    m.fill(172, 7, 174, 9, 'b'); m.set(173, 8, 'o'); m.set(174, 8, 'o');
    // DRILL LOCK: the forward hold (gem 2), sealed from the hull corridor by 3 tiles of volcanic rock
    m.fill(163, 11, 167, 13, '.');
    m.set(164, 13, '2'); m.set(165, 13, '+'); m.coins(166, 12, 2);
    m.fill(168, 11, 170, 13, '.'); m.e(168, 13, 'bigrock:3:3');
    m.coins(165, 8, 4);
    // the hatch: a rope ladder down into the hull corridor (rows 11-13)
    m.fill(171, 11, 198, 13, '.');
    m.fill(176, 10, 176, 13, '|');
    // the sterncastle rises to the top of the room: the only way on is through the hull
    m.fill(179, 0, 182, 9, '#');
    // forced use: the bulkhead, 3 bricks thick (drill-lock spot)
    m.fill(186, 11, 188, 13, 'b');
    m.coins(190, 12, 5);
    m.fill(197, 10, 197, 13, '|'); // back up to the aft deck
    m.coins(200, 9, 5);

    // ---------- the ghost ship: its bow reaches the top of the room; go through it ----------
    m.door(207, 9, { to: 'ghost', door: 0 });
    m.fill(208, 0, 210, 16, '#');
    m.fill(211, 6, 226, 16, '#');
    m.pillar(217, 2, 5); // its broken mainmast

    // ---------- the finale: CP2, a zigzag volley of barrels under cannon fire ----------
    m.fill(227, 13, 233, 16, '#'); // the ghost ship's gangway
    m.door(228, 12, { to: 'ghost', door: 2 });
    m.set(231, 12, 'k');
    // the barrels sit on rows 10 and 6; the cannon's line (row 8) only crosses the flights between them
    m.e(234, 10, 'barrel:ur:hold:12');
    m.e(238, 6, 'barrel:dr:hold:12');
    m.e(242, 10, 'barrel:ur:hold:12');
    m.e(246, 6, 'barrel:r:hold:9');
    m.fill(250, 9, 251, 16, '#'); m.e(250, 8, 'cannon:l'); // a sea stack with a cannon on it
    for (const cx of [236, 240, 244]) m.set(cx, 8, 'o'); // coins where the flights cross the cannon's line
    m.fill(254, 13, W - 1, 16, '#'); // the far beach
    m.coins(255, 12, 4);
    m.set(262, 12, 'E');

    const main = m.room({
      bgRects: [[171, 11, 198, 13], [163, 11, 170, 13]],
    });

    // ---------- the ghost ship's interior: a two-switch airlock ----------
    const gh = new R(60);
    gh.fill(0, 0, 59, 2, '#'); gh.ground(0, 59, 14); gh.fill(0, 0, 0, 16, '#'); gh.fill(59, 0, 59, 16, '#');
    gh.door(2, 13, { to: 'main', door: 0 });
    // chamber 1: the red switch opens gate A (and shuts gate B)
    gh.e(9, 9, 'switch:red'); gh.coins(7, 12, 5);
    gh.fill(14, 3, 15, 10, '#'); for (let y = 11; y <= 13; y++) gh.e(14, y, 'sblock:red:on');
    // chamber 2: a bilge hole with a puffer; the second red switch opens gate B (and shuts A behind you)
    gh.fill(22, 14, 24, 16, '.'); gh.liquid(22, 24, 15); gh.e(23, 16, 'puffer:1');
    gh.e(28, 9, 'switch:red'); gh.coins(26, 12, 5);
    gh.fill(32, 3, 33, 10, '#'); for (let y = 11; y <= 13; y++) gh.e(33, y, 'sblock:red:off');
    // chamber 3: the bosun's shelf hides the hold door
    gh.e(39, 9, 'heartblock');
    gh.e(44, 13, 'crab:edge');
    gh.fill(46, 11, 50, 11, '#'); gh.coins(42, 10, 3, -1);
    gh.door(48, 10, { to: 'hold', door: 0, secret: true, hidden: true });
    gh.door(57, 13, { to: 'main', door: 1 });
    const ghost = gh.room({ indoor: true, bgwall: 'all', music: 'abyss' });

    // ---------- bonus: the hold (p-switch coin rush) ----------
    const h = new R(36, 16);
    h.fill(0, 0, 35, 1, '#'); h.fill(0, 13, 35, 15, '#'); h.fill(0, 0, 0, 15, '#'); h.fill(35, 0, 35, 15, '#');
    h.door(2, 12, { to: 'ghost', door: 1 });
    h.e(6, 12, 'pswitch:10');
    // a brick tower with coin stairs inside: on the switch the bricks turn to coins and the coins to blocks
    h.fill(12, 5, 19, 12, 'b');
    for (const [cx, cy] of [[13, 11], [14, 11], [15, 9], [16, 9], [17, 7], [18, 7], [19, 5]]) h.set(cx, cy, 'o');
    h.fill(20, 5, 24, 5, '#'); h.set(23, 4, '3'); h.set(22, 4, '+');
    h.fill(26, 4, 33, 12, 'b'); // the coin rush
    h.coins(3, 8, 6);
    const hold = h.room({ theme: 'wreck', indoor: true, bgwall: 'all', reachHints: [[6, 12, 23, 4]] });

    J.addLevel(32, {
      name: 'Shipwreck Shoals', short: '32 SHIPWRECK SHOALS', theme: 'wreck', music: 'abyss', tagline: 'FIRE IN THE HOLE!', secrets: 3, par: 300,
      rooms: { main, ghost, hold },
    });
  })();

  // ============================================================
  // LEVEL 33 - STORMBREAK CLIFFS (vertical, two routes)
  // Idea: climb a sea cliff while the gale switches direction in gusts.
  // The gale: calm, then a light breeze (the tell: streaks and a whistle), then a hard gust, then calm;
  // each gust blows the other way from the last. It blows everywhere outside the cliff.
  // Fork at the cliff foot: UMBRELLA (the outer face, with an updraft column) or GRAPPLE (the sheltered
  // inner chimney). Both routes climb without any ability. Conclude: the ridge to the lighthouse.
  // ============================================================
  (() => {
    const W = 80, H = 145;
    const m = new R(W, H);
    m.liquid(0, W - 1, 142);
    // the cliff: x 0-41, top row 40 (the ridge side) and row 25 (the summit plateau)
    m.fill(0, 40, 41, H - 1, '#');
    m.fill(30, 25, 41, 39, '#');

    // ---------- the base (row 135): start on the right, walk left ----------
    m.fill(42, 135, W - 1, H - 1, '#');
    m.set(78, 134, '@');
    m.e(66, 130, 'gusty:6'); // Gusty alone over flat rock: it only shoves
    m.coins(68, 133, 6);
    // the tide cave (gem 1): a hole in the rock with a vine back out
    m.fill(68, 137, 76, 140, '.'); m.fill(74, 135, 75, 136, '.'); m.fill(75, 135, 75, 140, '|');
    m.set(69, 140, '1'); m.set(70, 140, '+'); m.coins(71, 140, 3);
    // tide pools: stepping stones over the sea, an inkling below
    m.fill(54, 135, 62, 141, '.');
    m.fill(57, 134, 58, 141, '#'); m.fill(60, 133, 61, 141, '#');
    m.e(59, 143, 'inkling:8');
    m.coins(55, 132, 2); m.coins(59, 131, 1);
    // the cliff foot: CP1 and the fork (GRAPPLE by the chimney mouth, UMBRELLA by the open face)
    m.set(50, 134, 'k');
    m.lucky(44, 131, 'grapple'); m.lucky(52, 131, 'umbrella');
    m.coins(43, 128, 3); m.coins(51, 128, 3);

    // ---------- route 1: the outer face (exposed to the gale) ----------
    const SPOT = [[42, 46], [49, 53], [56, 60], [63, 67]];
    const ORDER = [0, 1, 2, 3, 2, 1];
    let i = 1; // the fork blocks (row 131) are the first step
    for (let y = 128; y >= 29; y -= 3, i++) {
      const k = ORDER[i % 6]; let [a, b] = SPOT[k];
      if (y <= 64 && y >= 52 && k === 3) continue; // a swing platform takes this spot (below)
      if (y <= 49 && y >= 37 && k === 3) b = 65; // keep the eyrie out of reach
      const ch = k === 0 ? '#' : y <= 106 && y >= 91 && k >= 2 ? '=' : '-'; // crumbling slate in the middle stretch
      if (y <= 88 && y >= 70 && k > 0) { a += 1; b -= 1; } // the gust gauntlet: narrow footholds
      m.fill(a, y, b, y, ch);
      if (i % 2 === 0) m.coins(a + 1, y - 1, Math.min(3, b - a));
    }
    m.e(65, 59, 'swingplat:4:40:1:3:0'); m.e(65, 50, 'swingplat:4:40:1:3:180');
    m.e(60, 112, 'gull');
    m.e(57, 95, 'nimbo');
    m.e(45, 80, 'gusty:7:r'); // blows outward across the gauntlet
    // the eyrie (gem 2, the umbrella's reward): an updraft hangs 8 tiles out from the face. A jump only
    // reaches it falling, and falling through it just slows you; a floating umbrella rises in it to the perch.
    current(m, 75, 20, 5, 53, 0, -12);
    m.coinCol(77, 24, 3); m.coinCol(77, 44, 2); m.coinCol(77, 64, 2);
    m.fill(72, 21, 74, 21, '#'); m.set(73, 20, '2'); m.set(72, 20, '+');
    // the summit shelf (kept short of the updraft)
    m.fill(42, 26, 66, 26, '-');
    m.coins(58, 25, 6);

    // ---------- route 2: the inner chimney (no wind; bats; the grapple's ladder of ledges) ----------
    m.fill(31, 26, 39, 133, '.'); m.fill(33, 25, 36, 25, '.'); // open at the top onto the plateau
    m.fill(40, 130, 41, 133, '.'); // the mouth, beside the grapple block
    let j = 0;
    for (let y = 131; y >= 29; y -= 3, j++) {
      const left = j % 2 === 0;
      if (y <= 100 && y >= 85 && !left) { m.fill(36, y, 37, y, '='); continue; } // crumbling steps
      if (left) m.fill(31, y, 33, y, '#'); else m.fill(37, y, 39, y, '#');
      if (j % 3 === 0) m.coins(left ? 31 : 37, y - 1, 3);
    }
    m.e(35, 104, 'bat'); m.e(35, 68, 'bat'); m.e(35, 44, 'bat');
    // the bonus door: an alcove cut into the west wall, coins pointing in
    m.fill(27, 70, 30, 72, '.'); m.fill(27, 73, 30, 73, '#');
    m.door(28, 72, { to: 'shaft', door: 0, secret: true, hidden: true });
    m.coins(29, 69, 2);
    m.e(32, 78, 'seerblock:12'); // an idol's eye in the chimney wall: it peeks toward the alcove

    // ---------- the summit plateau: CP2 ----------
    m.set(39, 24, 'k');
    m.e(36, 21, 'heartblock');

    // ---------- the ridge: pinnacles, swing platforms, a thundercloud, the lighthouse ----------
    m.fill(25, 28, 27, 39, '#'); m.fill(28, 28, 28, 39, '|');
    m.fill(15, 27, 17, 39, '#'); m.fill(18, 27, 18, 39, '|');
    m.fill(3, 26, 7, 39, '#'); m.fill(8, 26, 8, 39, '|');
    m.e(21, 21, 'swingplat:5:45:1:3:0');
    m.e(11, 21, 'swingplat:5:45:1:3:90');
    m.e(16, 22, 'nimbo');
    m.hidden(16, 23, '1up');
    m.coins(20, 25, 3); m.coins(10, 25, 3);
    m.set(5, 25, 'E');

    const main = m.room({
      bgRects: [[31, 26, 39, 133], [40, 130, 41, 133], [27, 70, 30, 72], [68, 137, 76, 140]],
    });
    // the gale: a getter, so the player, the streaks and the debris all read the same gust
    const CYCLE = 420;
    Object.defineProperty(main, 'wind', {
      enumerable: true,
      get() {
        const L = J.game && J.game.level;
        if (!L || !L.player || !L.room || L.room.def !== this) return 0;
        const p = L.player, tx = p.cx / 16, ty = p.cy / 16;
        if (tx >= 26 && tx < 42 && ty > 25 && ty < 134) return 0; // inside the cliff
        const t = L.t % CYCLE, n = Math.floor(L.t / CYCLE), dir = n % 2 ? 1 : -1;
        if (t === 150 && this._cue !== n) { this._cue = n; if (J.audio) J.audio.play('gust'); }
        return dir * (t < 150 ? 0 : t < 210 ? 0.3 : t < 330 ? 1 : t < 360 ? 0.5 : 0);
      },
    });

    // ---------- bonus: the blowhole (a vertical coin shaft up an updraft) ----------
    const s = new R(20, 60);
    s.fill(0, 0, 19, 1, '#'); s.fill(0, 58, 19, 59, '#'); s.fill(0, 0, 0, 59, '#'); s.fill(19, 0, 19, 59, '#');
    s.door(3, 57, { to: 'main', door: 0 });
    s.fill(6, 4, 6, 55, '#'); s.fill(13, 8, 13, 55, '#'); // the blowhole's walls (open at the bottom)
    current(s, 7, 4, 6, 53, 0, -20);
    for (let y = 8; y <= 54; y += 2) s.coins(8, y, 4);
    s.fill(14, 8, 18, 8, '#'); s.set(17, 7, '3'); s.set(16, 7, '+');
    s.coins(14, 20, 5); s.coins(14, 35, 5);
    const shaft = s.room({ theme: 'storm', indoor: true, bgwall: 'all', reachHints: [[3, 57, 16, 7]] });

    J.addLevel(33, {
      name: 'Stormbreak Cliffs', short: '33 STORMBREAK CLIFFS', theme: 'storm', music: 'abyss', tagline: 'MIND THE GALE!', secrets: 3, par: 320,
      rooms: { main, shaft },
    });
  })();

  // ============================================================
  // LEVEL 34 - TITAN'S SPINE
  // Idea: swing across a fallen titan's broken spine on ropes over the void.
  // Intro: one rope over a pit with a rib to catch a fall. Develop: a rope pair (gem 1 islet off the
  // second rope's high swing), crumbling vertebrae and donuts. BUDDY BIRD debut on CP1's ledge, the
  // neck wall's bird gate, the Slingstar's trench, gem 2 behind a second bird gate, then the set piece:
  // two track rides between pendulums. Conclude: CP2, three ropes over the great drop to the tail.
  // ============================================================
  (() => {
    const W = 250, H = 22;
    const m = new R(W, H);
    const rock = (x0, top, x1) => m.fill(x0, top, x1, H - 1, '#'); // a vertebra standing out of the void

    // ---------- the skull ----------
    rock(0, 14, 16);
    m.set(2, 13, '@');
    m.str(5, 10, '?'); m.lucky(7, 10, 'muffin'); m.str(9, 10, '?');
    for (const cx of [10, 11, 12, 14, 15]) m.set(cx, 9, 'o');
    m.hidden(13, 9, '1up'); // the gap in the coin row
    m.coins(11, 13, 4);

    // ---------- rope 1 (intro): a fallen rib catches a miss, a vine climbs back ----------
    m.fill(20, 5, 22, 5, '#'); m.e(21, 6, 'rope:6:45'); // ropes hang from floating slabs of the titan's ribs
    m.fill(17, 19, 25, 19, '#'); m.fill(17, 13, 17, 18, '|');
    m.coins(19, 18, 5);
    m.set(18, 11, 'o'); m.set(24, 9, 'o'); m.set(26, 10, 'o');

    // ---------- the sentinel's terrace (Ruin Sentinel alone) ----------
    rock(27, 14, 50);
    m.coins(29, 13, 4);
    m.e(36, 7, 'sentinel'); // stone while you face it: a step up to the high shelf
    m.fill(31, 5, 34, 5, '-'); m.coins(31, 4, 4);
    // the vault: a lintel with no wall under it at the terrace's end (press UP beneath it)
    m.fill(46, 9, 50, 9, '#');
    m.door(48, 13, { to: 'vault', door: 0, secret: true, hidden: true });
    m.coins(42, 13, 3);

    // ---------- the rope pair (opposite phases); gem 1 on an islet off the second rope ----------
    m.fill(54, 5, 56, 5, '#'); m.e(55, 6, 'rope:6:50:0');
    m.fill(62, 5, 64, 5, '#'); m.e(63, 6, 'rope:6:50:180');
    m.set(55, 12, 'o'); m.set(59, 10, 'o'); m.set(63, 12, 'o');
    m.fill(70, 7, 73, 7, '#'); m.set(72, 6, '1'); m.set(71, 6, '+');
    m.set(66, 5, 'o'); m.set(68, 4, 'o'); // the high release
    rock(67, 14, 80);
    m.coins(68, 13, 4);
    m.e(77, 9, 'shade');

    // ---------- crumbling vertebrae and donuts ----------
    m.fill(81, 14, 90, 14, '='); m.coins(82, 13, 8);
    m.e(93, 14, 'donut:2'); m.e(97, 13, 'donut:2'); m.e(101, 12, 'donut:2');
    m.set(93, 12, 'o'); m.set(94, 12, 'o'); m.set(97, 11, 'o'); m.set(98, 11, 'o'); m.set(101, 10, 'o'); m.set(102, 10, 'o');
    m.e(98, 8, 'bee:h:3');

    // ---------- CP1 and the BUDDY BIRD (debut) ----------
    rock(105, 12, 118);
    m.set(107, 11, 'k');
    m.lucky(110, 8, 'buddy'); m.lucky(112, 8, 'buddy'); // the debut block and its refill
    m.coins(113, 11, 4); // purse money: a birdhouse takes a coin
    // safe first use: coins hang in the void past the ledge; the bird carries them back
    for (const [cx, cy] of [[119, 14], [120, 13], [120, 15], [121, 14]]) m.set(cx, cy, 'o');
    // forced use: the titan's neck wall reaches the sky; its gate opens only when the bird posts a
    // coin in the birdhouse high on the wall (Jamie can't reach it)
    rock(122, 13, 125);
    m.fill(123, 0, 125, 9, '#');
    for (let x = 123; x <= 125; x++) m.e(x, 12, 'gate:a:3'); // three gates deep: no blinking past
    m.e(122, 6, 'birdslot:a');

    // ---------- the Slingstar's trench (Slingstar alone) ----------
    rock(126, 16, 137);
    m.e(137, 15, 'star:16'); // clings to the east wall; drop in and it flings across: jump it
    m.coins(129, 13, 3);
    rock(138, 13, 150);
    // BUDDY LOCK (optional): gem 2 in a shrine behind a bird gate (the bird can't carry a gem)
    m.fill(140, 10, 143, 12, '#'); m.fill(140, 11, 142, 12, '.');
    m.e(140, 12, 'gate:b:2'); m.e(142, 9, 'birdslot:b');
    m.set(142, 12, '2'); m.set(141, 12, '+');
    m.pillar(146, 10, 12); m.e(146, 9, 'owl');
    m.coins(144, 12, 2);
    m.e(149, 9, 'clockblock:10'); // slows the pendulums (and the rides) for a while

    // ---------- the set piece: track rides between pendulums ----------
    m.e(152, 13, 'tplat:r16:3:1:wait');
    m.coins(156, 11, 10);
    rock(171, 13, 184);
    m.fill(175, 5, 181, 5, '#'); m.e(178, 6, 'pendulum:5.4:70'); // stand by it; go as it passes the bottom heading away
    m.e(186, 13, 'tplat:r14u4:3:1:wait');
    m.fill(192, 10, 194, 10, '#'); m.coins(192, 9, 3); m.coins(188, 11, 3); // a coin ledge: hop off the ride, wait for it to come back
    rock(203, 9, 216);
    m.fill(207, 1, 211, 1, '#'); m.e(209, 2, 'pendulum:5.4:70');
    m.set(214, 8, 'k');

    // ---------- the great drop: three ropes to the tail ----------
    for (const [rx, ph] of [[220, 0], [228, 180], [236, 0]]) { m.fill(rx - 1, 2, rx + 1, 2, '#'); m.e(rx, 3, `rope:6:50:${ph}`); m.set(rx, 10, 'o'); }
    m.set(224, 7, 'o'); m.set(232, 7, 'o');
    rock(242, 11, W - 1);
    m.coins(243, 10, 2);
    m.set(246, 10, 'E');

    const main = m.room({
      reachHints: [[150, 12, 171, 12], [184, 12, 203, 8]],
    });

    // ---------- bonus: the Sentinel's Vault (a sentinel is the only step up to gem 3; a domino row pays out) ----------
    const v = new R(30, 16);
    v.fill(0, 0, 29, 1, '#'); v.fill(0, 0, 0, 15, '#'); v.fill(29, 0, 29, 15, '#'); v.fill(0, 13, 29, 15, '#');
    v.door(2, 12, { to: 'main', door: 0 });
    // bonk any domino: the whole row topples, a coin from each, a 1UP from the last
    for (let x = 5; x <= 10; x++) v.e(x, 9, x === 10 ? 'domino:a:1up' : 'domino:a');
    // the shelf is 7 tiles up. The sentinel floats above it: turn your back and it sinks toward you;
    // face it when it hangs a few tiles over your head, step out from under it, face it again, hop on, hop up.
    v.fill(21, 6, 28, 6, '#'); v.set(27, 5, '3'); v.coins(22, 5, 4);
    v.e(23, 2, 'sentinel');
    v.coins(17, 12, 3);
    const vault = v.room({ theme: 'ruins', indoor: true, bgwall: 'all', reachHints: [[18, 12, 22, 5]] });

    J.addLevel(34, {
      name: "Titan's Spine", short: "34 TITAN'S SPINE", theme: 'ruins', music: 'abyss', tagline: "DON'T LOOK DOWN!", secrets: 4, par: 300,
      rooms: { main, vault },
    });
  })();
  // ============================================================
  // LEVEL 35 - LEVIATHAN'S LAIR (boss level: the world's exam)
  // Idea: light the abyss lamp by lamp to reach Captain Krakenbeard.
  // The lair theme is dark: every lamp Jamie touches lights the next stretch (its faint glow marks
  // the landing before he lights it). Exam beats: rock stacks under a Gusty (33), a bridge
  // block race over the sea (blocks), Ferryback across the open sea (32), the Drowned Gallery swim
  // pocket with a current, Zapeel, Gloomgill and an Inkling (31/33), CP1, twin ropes (34), a
  // Slingstar trench (34), CP2, heart block, fire, the captain's door.
  // ============================================================
  (() => {
    const W = 176, H = 17, SEA = 15; // the sea sits two rows under the floors, so it is always in view
    const m = new R(W, H);
    pool(m, 0, SEA, W - 1, H - 1);
    m.fill(0, 0, W - 1, 1, '#'); // the cave roof
    for (const [x0, x1, y1] of [[24, 26, 3], [44, 47, 2], [70, 73, 3], [100, 103, 2], [148, 150, 3]]) m.fill(x0, 2, x1, y1, '#'); // stalactites

    // ---------- the mouth: a lit lamp, the first unlit one at the edge ----------
    m.fill(0, 13, 19, H - 1, '#');
    m.set(2, 12, '@');
    m.e(4, 12, 'lamp:110:on');
    m.str(6, 10, '?'); m.lucky(8, 10, 'muffin'); m.str(10, 10, '?');
    // secret: a faint glimmer up in the dark past the blocks is an unlit lamp by the hoard door
    m.fill(12, 7, 17, 7, '#'); m.e(13, 6, 'lamp:90');
    m.set(10, 9, 'o'); m.set(11, 8, 'o'); m.coins(14, 6, 2);
    m.door(16, 6, { to: 'hoard', door: 0, secret: true, hidden: true });
    m.e(17, 12, 'lamp');

    // ---------- rock stacks over the sea, a Gusty guarding the last gap ----------
    for (const [px, top] of [[23, 12], [29, 11], [35, 12]]) m.fill(px, top, px + 2, H - 1, '#');
    m.e(30, 10, 'lamp');
    m.coins(20, 10, 3, -1); m.coins(26, 9, 3, -1); m.coins(32, 9, 3, -1); m.coins(38, 9, 2);
    m.e(44, 8, 'gusty:8:l'); // over the far ledge: it breathes in (streaks curl toward it), then blows across the last gap

    // ---------- the bridge block: bonk it, climb on, race the plank over the sea ----------
    m.fill(40, 13, 49, H - 1, '#');
    m.e(41, 12, 'lamp');
    m.e(49, 10, 'bridgeblock:r:9');
    m.coins(51, 8, 7);
    m.fill(59, 11, 61, H - 1, '#'); m.fill(62, 13, 63, H - 1, '#'); m.fill(64, 14, 65, H - 1, '#');
    m.e(60, 10, 'lamp');

    // ---------- Ferryback across the open sea (a lone coin over the route hides a 1UP block) ----------
    m.e(66, 14, 'turtle:0');
    m.coins(67, 14, 12);
    m.hidden(72, 11, '1up'); m.set(72, 10, 'o');
    m.fill(80, 14, 81, H - 1, '#'); m.fill(82, 13, 93, H - 1, '#');
    m.e(84, 12, 'lamp');
    // the gallery door: the wall runs from the sea floor to the roof
    m.door(88, 12, { to: 'gallery', door: 0 });
    m.fill(90, 2, 93, 12, '#');

    // ---------- CP1, the twin altars and the sealed pit (super-secret: DRILL + STONE) ----------
    m.fill(94, 13, 120, H - 1, '#');
    m.door(95, 12, {});
    m.set(97, 12, 'k');
    m.lucky(100, 10, 'drill'); m.lucky(104, 10, 'stone');
    m.coinCol(107, 9, 3); // the coins point down at the hard rock
    m.e(111, 12, 'lamp');
    // hard rock set in the floor: drill-dive through it and a hidden door waits at the bottom of the pit
    m.e(106, 15, 'bigrock:3:3');
    m.door(107, 15, { to: 'heart', door: 0, secret: true, hidden: true });
    m.door(118, 12, {}); // where the Leviathan's Heart lets Jamie out

    // ---------- twin ropes over the sea ----------
    for (const [rx, ph] of [[124, 0], [132, 180]]) { m.fill(rx - 1, 2, rx + 1, 4, '#'); m.e(rx, 5, `rope:6:50:${ph}`); m.set(rx, 11, 'o'); }
    m.set(128, 8, 'o');

    // ---------- the Slingstar trench: too wide to jump, so drop in; it flings itself across at you ----------
    m.fill(136, 13, 144, H - 1, '#');
    m.e(138, 12, 'lamp');
    m.fill(145, 15, 152, H - 1, '#');
    m.e(152, 14, 'star:16');
    m.coins(146, 14, 4);
    m.fill(153, 13, W - 1, H - 1, '#');

    // ---------- CP2, heart, fire, the captain's door ----------
    m.set(155, 12, 'k');
    m.e(158, 10, 'heartblock');
    m.lucky(162, 10, 'flame'); // any shot fires a deck cannon's plunger
    m.e(165, 12, 'lamp:110:on'); m.e(172, 12, 'lamp:110:on');
    m.door(169, 12, { to: 'arena', door: 0 });
    m.fill(174, 2, W - 1, 12, '#');
    const main = m.room({});

    // ---------- the Drowned Gallery: the swim pocket on the critical path ----------
    const g = new R(56, 18);
    g.fill(0, 0, 55, 1, '#'); g.fill(0, 16, 55, 17, '#'); g.fill(0, 0, 0, 17, '#'); g.fill(55, 0, 55, 17, '#');
    pool(g, 1, 6, 54, 15);
    // kelp beside each ledge: grab it at the surface and climb out
    const kelp = (x) => g.fill(x, 3, x, 5, '|');
    g.fill(1, 5, 3, 5, '#'); g.door(2, 4, { to: 'main', door: 1 }); kelp(4);
    g.fill(7, 2, 46, 7, '#'); // the rock roof over the channel (rows 8-15)
    g.e(9, 15, 'lamp');
    g.e(16, 11, 'eel:5');
    g.fill(22, 8, 24, 10, '#'); g.fill(22, 14, 24, 15, '#'); // the squeeze
    current(g, 25, 12, 12, 4, 10); // a current along the floor carries Jamie past the grotto mouth
    // the lit grotto (gem 1): an air pocket over the channel, a Gloomgill under its mouth
    g.fill(29, 3, 34, 7, '.'); pool(g, 29, 6, 34, 7); g.fill(32, 5, 34, 5, '#'); kelp(31);
    g.e(32, 4, 'lamp'); g.set(34, 4, '1'); g.set(33, 4, '+');
    g.coinCol(30, 6, 2);
    g.e(31, 10, 'angler:2');
    g.e(41, 13, 'inkling:6');
    g.coins(38, 9, 6);
    // the exit shaft: an upwelling lifts Jamie to the far pocket
    current(g, 50, 8, 3, 8, 0, -10);
    g.coinCol(51, 9, 5);
    g.fill(51, 5, 54, 5, '#'); kelp(50); g.door(53, 4, { to: 'main', door: 2 });
    const gallery = g.room({ theme: 'lair', swim: true, indoor: true, music: 'underwater', bgwall: 'all' });

    // ---------- bonus: the Kraken's Hoard (a dark treasure room: light it lamp by lamp) ----------
    const h = new R(32, 16);
    h.fill(0, 0, 31, 1, '#'); h.fill(0, 13, 31, 15, '#'); h.fill(0, 0, 0, 15, '#'); h.fill(31, 0, 31, 15, '#');
    h.door(2, 12, { to: 'main', door: 0 });
    h.e(5, 12, 'lamp');
    h.e(8, 12, 'chest:coins12'); h.e(11, 12, 'chest:coins12');
    h.fill(14, 11, 15, 12, '#'); h.fill(18, 9, 19, 12, '#'); h.fill(22, 6, 29, 6, '#');
    h.coins(14, 10, 2); h.coins(18, 8, 2); h.coins(23, 5, 3);
    h.e(19, 8, 'lamp');
    h.e(25, 5, 'chest:coins10');
    h.e(16, 7, 'pinatablock:5:1up'); // the captain's treasure sack: bonk it till it bursts
    h.set(28, 5, '2');
    h.coins(6, 7, 10, -2);
    const hoard = h.room({ theme: 'lair', indoor: true, bgwall: 'all' });

    // ---------- super-secret: the Leviathan's Heart (behind the hard rock; the plate needs STONE) ----------
    // Jamie arrives on a high ledge and can only drop. A statue landing on the plate opens three gates
    // to gem 3. The exit door is always open, so a Jamie without STONE just walks out (and may come back).
    const hr = new R(18, 16);
    hr.fill(0, 0, 17, 1, '#'); hr.fill(0, 13, 17, 15, '#'); hr.fill(0, 0, 0, 15, '#'); hr.fill(17, 0, 17, 15, '#');
    hr.fill(1, 5, 4, 12, '#'); hr.door(2, 4, { to: 'main', door: 3 }); hr.e(3, 4, 'lamp:120');
    hr.fill(10, 2, 16, 9, '#'); hr.fill(16, 10, 16, 12, '#');
    hr.e(6, 12, 'plate:h');
    for (let x = 10; x <= 12; x++) hr.e(x, 12, 'gate:h:3');
    hr.set(15, 12, '3'); hr.set(14, 12, '+'); hr.coins(13, 10, 3);
    hr.coinCol(6, 6, 4); // falling coins over the plate
    hr.door(9, 12, { to: 'main', door: 4 });
    const heart = hr.room({ theme: 'lair', indoor: true, bgwall: 'all' });

    // ---------- Captain Krakenbeard's deck ----------
    const tempArena = () => {
      const t = new R(34, 16, { theme: 'lair', music: 'boss2', bossGoal: [28, 11], dark: false, liquid: 'sea' });
      t.ground(0, 33, 12); t.door(2, 11, {}); t.str(6, 8, '----'); t.str(24, 8, '----'); t.e(17, 11, 'boss:kraken');
      return t.room();
    };
    const arena = J.BOSS_ARENAS && J.BOSS_ARENAS.kraken ? Object.assign(J.BOSS_ARENAS.kraken(), { music: 'boss2' }) : tempArena();

    J.addLevel(35, {
      name: "Leviathan's Lair", short: "35 LEVIATHAN'S LAIR", theme: 'lair', music: 'abyss', tagline: 'FACE CAPTAIN KRAKENBEARD!', secrets: 4, par: 260, boss: true,
      rooms: { main, gallery, hoard, heart, arena },
    });
  })();
})();
