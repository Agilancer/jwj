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
    m.coins(16, 7, 4, -1); // dive arc
    // key chamber hollowed out of the islet (visited on the way back, from below)
    m.fill(2, 8, 13, 17, '.');
    m.fill(2, 18, 13, 19, '#'); pool(m, 7, 18, 9, 19); m.fill(9, 15, 9, 17, '|');
    m.e(3, 17, 'bubblespawner:120:6:0.7'); // bubble lift to the key shelf
    m.fill(5, 12, 9, 12, '#'); // key shelf
    m.e(8, 11, 'key'); m.e(6, 11, 'chest:coins12');
    m.coinCol(3, 11, 4);
    m.set(11, 17, 'k'); // checkpoint 2: before the Rip
    m.coins(11, 13, 2);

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
    wet(m, 116, 15, 118, 19); current(m, 116, 10, 3, 10, 0, -12); // the forced use: sink through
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
    m.e(132, 7, 'chest:stone'); // a refill for the vent pocket below
    m.coins(134, 6, 5);
    current(m, 141, 9, 36, 3, -7); // a head-current on the surface lane
    m.e(156, 13, 'eel:5');
    m.fill(152, 7, 153, 11, '#'); kelp(151, 6, 8); // a rock to rest on
    // gem 3: in a vent pocket under the sea floor; only a statue sinks into it
    wet(m, 162, 15, 164, 18); current(m, 162, 11, 3, 8, 0, -12);
    m.set(163, 18, '3'); m.set(163, 17, '+');
    m.e(171, 12, 'angler:2');
    m.coins(165, 12, 8);
    m.fill(177, 8, W - 1, 14, '#'); kelp(176, 6, 8);
    m.set(184, 7, '#'); m.e(190, 7, 'crab:edge'); // the bell's guard, penned in by a rock
    current(m, 187, 2, 2, 6, 3, -16); // a last updraft: strike the bell high
    m.coinCol(188, 3, 3);
    m.set(193, 7, 'E');

    const main = m.room({
      swim: true, music: 'underwater', bg: 'beach',
      bgRects: [[0, 20, 124, 31], [2, 8, 13, 17], [100, 4, 125, 8], [66, 16, 72, 18], [42, 16, 48, 18], [116, 15, 118, 19]],
      reachHints: [[34, 9, 31, 3], [3, 17, 6, 11]],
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
    m.e(46, 10, 'crate');
    m.fill(47, 7, 52, 7, '-'); m.coins(47, 6, 6); // a fallen yardarm (the crate is the easy step)
    m.hidden(50, 3, '1up');
    m.coins(54, 10, 3);

    // ---------- the channel: Ferryback carries Jamie across ----------
    m.e(60, 14, 'turtle:0');
    m.coins(63, 13, 11);
    m.fill(77, 13, 80, 16, '#'); // sandbar

    // ---------- wreck 2 (deck row 10): crab, gull, a cannon at the bow ----------
    m.fill(81, 10, 104, 16, '#');
    m.str(86, 6, '?c?');
    m.e(92, 4, 'gull');
    m.e(96, 9, 'crab:edge');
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
    // secret only the drill opens: a brick hatch (2 thick) into the forward hold (gem 2)
    m.fill(163, 11, 169, 12, '.'); m.fill(166, 10, 167, 11, 'b');
    m.set(164, 12, '2'); m.set(165, 12, '+'); m.coins(168, 12, 2);
    m.fill(170, 11, 170, 12, 'b'); // drill east out of the hold into the corridor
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
      bgRects: [[171, 11, 198, 13], [163, 11, 169, 12]],
      reachHints: [[24, 12, 36, 10], [57, 10, 78, 12], [104, 9, 127, 9], [104, 9, 127, 3], [150, 9, 163, 9], [185, 13, 189, 13], [166, 9, 165, 12], [233, 12, 258, 12]],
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
    gh.lucky(39, 9, 'heart');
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
})();
