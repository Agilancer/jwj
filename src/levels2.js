'use strict';
/* Levels 6-10 (same builder as levels.js). */
(() => {
  const R = J.RoomBuilder;
  const bonusRoom = J.bonusRoom;
  const add = (def) => { J.LEVELS.push(def); };

  // ============================================================
  // LEVEL 6 — FROSTY PEAKS (slippery ice + falling icicles)
  // ============================================================
  (() => {
    const m = new R(200);
    m.ground(0, 199);
    m.set(3, 13, '@');
    m.str(9, 10, '?'); m.lucky(10, 10, 'heart'); m.str(11, 10, '?');
    m.e(18, 13, 'penguin');
    // intro: an ice sheet under an overhang of icicles
    m.fill(24, 14, 40, 14, 'I');
    m.fill(24, 5, 36, 6, 'X');
    m.e(26, 7, 'icicle'); m.e(30, 7, 'icicle'); m.e(34, 7, 'icicle');
    m.coins(25, 4, 11);
    m.pit(41, 43);
    // climb the foothills
    m.ground(44, 49, 12); m.ground(50, 55, 10); m.ground(56, 62, 10);
    m.e(53, 9, 'penguin');
    m.e(59, 9, 'yeti');
    m.ground(63, 66, 12);
    m.set(68, 13, 'k');
    m.lucky(71, 10, 'jetpack');
    m.str(73, 6, '--'); m.fill(76, 3, 79, 3, 'I'); m.set(78, 2, '1'); m.coins(76, 2, 2);
    m.e(74, 13, 'spikeback');
    // twist: slippery ice islands under icicles
    m.pit(82, 112);
    m.fill(82, 12, 84, 12, 'I'); m.fill(88, 11, 90, 11, 'I'); m.fill(94, 12, 96, 12, 'I'); m.fill(100, 11, 102, 11, 'I'); m.fill(106, 12, 108, 12, 'I');
    m.fill(86, 2, 110, 3, 'X');
    m.e(89, 4, 'icicle'); m.e(95, 4, 'icicle'); m.e(101, 4, 'icicle'); m.e(107, 4, 'icicle');
    m.coins(85, 9, 24, -1);
    // snowfield: yetis, penguins, owl, a hidden 1up, the igloo door
    m.set(114, 13, 'k');
    m.e(118, 13, 'yeti'); m.e(124, 13, 'penguin'); m.e(132, 9, 'owl');
    m.str(119, 10, 'b?b');
    m.coins(123, 10, 5); m.hidden(125, 10, '1up'); // the missing coin in the row is the tell
    m.fill(130, 10, 133, 13, 'X');
    m.lucky(137, 10, 'soda');
    // a snowdrift with a soft base: the igloo door hides inside, and the penguin that
    // patrols here waddles straight through it
    m.fill(140, 10, 143, 13, '#'); m.fill(140, 12, 143, 13, 'f');
    m.door(142, 13, { to: 'igloo', door: 0, secret: true, hidden: true });
    m.door(148, 13, { hidden: true });
    m.e(145, 13, 'penguin');
    // secret vine to a summit ledge with gem 3
    m.coins(151, 10, 3, -1);
    m.hidden(155, 10, 'vine');
    m.fill(157, 3, 162, 3, 'I'); m.set(161, 2, '3'); m.coins(158, 1, 4); // the vine block is this secret
    // conclusion: an icy slide down to the bell
    m.stairs(158, 2, 1, 13, 'X'); // the visible step up to the summit (no secret needed)
    m.ground(162, 170, 9);
    m.fill(162, 9, 170, 9, 'I');
    m.stairs(171, 4, -1, 13, '#');
    m.e(166, 8, 'yeti');
    m.e(176, 13, 'penguin');
    m.set(188, 13, 'E');
    add({
      name: 'Frosty Peaks', short: '6 FROSTY PEAKS', theme: 'snow', music: 'snow', tagline: 'SLIPPERY SLOPES & FALLING ICE!', secrets: 3, par: 230,
      rooms: { main: m.room(), igloo: bonusRoom('snow', { back: 'main', backDoor: 1, gem: 1, coinBricks: 6, item: 'frost', music: 'map' }) },
    });
  })();

  // ============================================================
  // LEVEL 7 — TIDEPOOL BAY (geysers, piers, leaping puffers)
  // ============================================================
  (() => {
    const m = new R(206);
    m.ground(0, 205);
    m.set(3, 13, '@');
    m.lucky(9, 10, 'umbrella');
    m.e(16, 13, 'crab');
    // intro: a pier over the sea with puffers leaping up
    m.pit(21, 34); m.liquid(21, 34);
    m.str(21, 11, '-'.repeat(14));
    m.e(25, 14, 'puffer:0'); m.e(30, 14, 'puffer:2:r');
    m.coins(23, 8, 10);
    // a geyser to a coin ledge
    m.e(40, 5, 'gull');
    m.e(44, 13, 'geyser:6:150:0');
    m.fill(46, 6, 50, 6, '-'); m.coins(46, 5, 5);
    m.e(48, 13, 'crab');
    // develop: geysers on rocks across open sea
    m.pit(52, 68); m.liquid(52, 68);
    m.fill(55, 12, 56, 16, 'X'); m.e(55, 11, 'geyser:5:160:0');
    m.str(58, 6, '----');
    m.fill(62, 12, 63, 16, 'X'); m.e(62, 11, 'geyser:5:160:60');
    m.str(65, 7, '---');
    m.e(60, 14, 'puffer:1'); m.e(66, 14, 'puffer:3');
    m.set(71, 13, 'k');
    // tiny tonic + a tiny tunnel into the rock (gem 1)
    m.lucky(74, 10, 'tiny');
    m.stairs(78, 4, 1, 13, 'X');
    m.fill(82, 10, 92, 13, 'X');
    m.stairs(93, 4, -1, 13, 'X');
    m.fill(78, 13, 90, 13, '.');
    m.fill(86, 12, 90, 12, '.'); m.set(89, 12, '1'); m.set(87, 13, '+'); m.coins(83, 13, 3);
        m.e(87, 9, 'crab');
    // twist: jellyfish field over broken piers
    m.pit(98, 128); m.liquid(98, 128);
    m.str(98, 11, '-----'); m.str(122, 10, '-------');
    // two of the piers are gone: geyser rocks bridge the gaps
    m.fill(108, 12, 109, 16, 'X'); m.e(108, 11, 'geyser:6:150:0');
    m.fill(115, 12, 116, 16, 'X'); m.e(115, 11, 'geyser:6:150:75');
    m.e(104, 11, 'jelly:3'); m.e(112, 10, 'jelly:4'); m.e(120, 11, 'jelly:3');
    m.e(110, 4, 'gull'); m.e(118, 14, 'puffer:2');
    m.coins(99, 8, 28, -1);
    // mega muffin + brick reef to smash, hidden 1up, the grotto door
    m.set(130, 13, 'k');
    m.lucky(132, 10, 'muffin');
    m.coins(131, 10, 7, -3); m.hidden(134, 7, '1up'); // the arc is missing its top coin
    m.fill(138, 9, 141, 13, 'b');
    m.e(136, 13, 'crab'); m.e(145, 13, 'crab');
    // a geyser on the beach throws Jamie onto a rock shelf; the grotto door shimmers there
    m.e(147, 13, 'geyser:6:150:40');
    m.fill(149, 7, 153, 8, 'X');
    m.door(151, 6, { to: 'grotto', door: 0, secret: true, hidden: true });
    m.coins(149, 6, 2);
    m.door(156, 13, { hidden: true });
    m.e(152, 5, 'gull');
    // conclusion: geyser to a sea stack with gem 3, then the bell
    m.pit(159, 168); m.liquid(159, 168);
    m.fill(162, 12, 163, 16, 'X'); m.e(162, 11, 'geyser:8:140:0');
    m.fill(166, 3, 168, 3, 'X'); m.set(167, 2, '3'); m.coins(166, 2, 1);
    m.str(165, 10, '----');
    m.e(176, 13, 'crab');
    m.set(192, 13, 'E');
    add({
      name: 'Tidepool Bay', short: '7 TIDEPOOL BAY', theme: 'beach', music: 'beach', tagline: 'RIDE THE GEYSERS!', secrets: 3, par: 240,
      rooms: { main: m.room(), grotto: bonusRoom('beach', { back: 'main', backDoor: 1, gem: 1, coinBricks: 8, item: 'heart', music: 'caverns' }) },
    });
  })();

  // ============================================================
  // LEVEL 8 — CLOUD KINGDOM (moving clouds + updraft fans, bottomless)
  // ============================================================
  (() => {
    const m = new R(210);
    m.ground(0, 14, 13);
    m.set(3, 12, '@');
    m.lucky(9, 9, 'rocket');
    m.e(12, 12, 'frog');
    // intro: static clouds, then a sliding cloud
    m.str(17, 11, '---'); m.str(22, 10, '---');
    m.e(27, 11, 'plat:h:5:3:1:0:cloud');
    m.coins(28, 8, 6);
    m.ground(37, 46, 12);
    m.set(40, 11, 'F'); m.coinCol(40, 6, 4);
    m.str(38, 5, '-----'); m.coins(38, 4, 5);
    m.e(44, 11, 'bee:h:2');
    // develop: vertical clouds and a nimbo shadowing you
    m.e(49, 12, 'plat:v:5:3:1.2:0:cloud');
    m.ground(55, 60, 8);
    m.e(57, 2, 'nimbo');
    m.e(62, 10, 'plat:h:4:3:1:1:cloud');
    m.ground(70, 78, 11);
    m.set(73, 10, 'k');
    m.lucky(76, 7, 'shield');
    // gem 1: fan column into a high cloud nest
    m.set(78, 10, 'F');
    m.str(77, 4, '---'); m.set(78, 3, '1');
    // twist: fans over the abyss, gulls diving
    m.e(82, 11, 'fan:6'); m.fill(81, 12, 83, 12, 'X');
    m.str(86, 6, '---');
    m.e(92, 10, 'fan:5'); m.fill(91, 11, 93, 11, 'X');
    m.str(96, 6, '---');
    m.e(102, 10, 'fan:6'); m.fill(101, 11, 103, 11, 'X');
    m.e(95, 2, 'gull'); m.e(105, 3, 'gull');
    m.coins(86, 4, 20, -1);
    m.ground(107, 120, 10);
    m.e(112, 9, 'frog'); m.e(117, 9, 'spikeback');
    m.set(114, 4, 'o'); m.set(113, 5, 'o'); m.set(115, 5, 'o'); m.hidden(114, 5, '1up'); // a coin crown around an empty middle
    // circling clouds
    m.e(124, 9, 'plat:c:5:3:1:0:cloud');
    m.e(134, 8, 'plat:c:5:3:1:3:cloud');
    m.ground(140, 152, 11);
    // an updraft fan lifts Jamie to a cloud shelf; the palace door shimmers into view there
    m.set(141, 10, 'F');
    m.fill(143, 4, 147, 4, 'X');
    m.door(145, 3, { to: 'palace', door: 0, secret: true, hidden: true });
    m.coins(143, 3, 2);
    m.door(150, 10, { hidden: true });
    m.set(147, 10, 'k'); // second checkpoint on the shelf ground, before the long sky run
    m.e(156, 2, 'nimbo');
    // conclusion: falling clouds (keep moving!) to the bell isle
    m.e(155, 11, 'plat:fall::3');
    m.e(160, 10, 'plat:fall::3');
    m.e(165, 9, 'plat:fall::3');
    m.e(170, 10, 'plat:fall::3');
    m.coins(156, 7, 16, -1);
    m.ground(174, 209, 12);
    m.e(177, 9, 'bee:v:3');
    // gem 3 inside a cloud bank: its far side is soft (walk back into it)
    m.fill(180, 8, 193, 11, 'X');
    m.fill(192, 10, 193, 11, 'f');
    m.fill(182, 10, 191, 11, '.'); m.set(183, 11, '3'); m.set(188, 11, '+'); m.coins(184, 10, 6);
    m.set(204, 11, 'E');
    add({
      name: 'Cloud Kingdom', short: '8 CLOUD KINGDOM', theme: 'sky', music: 'sky', tagline: "DON'T LOOK DOWN!", secrets: 3, par: 250,
      rooms: { main: m.room(), palace: bonusRoom('sky', { back: 'main', backDoor: 1, gem: 1, coinBricks: 8, item: '1up', music: 'map' }) },
    });
  })();

  // ============================================================
  // LEVEL 9 — GEAR WORKS (conveyors, saws, pistons, acid)
  // ============================================================
  (() => {
    const m = new R(206);
    m.ground(0, 205);
    m.fill(0, 0, 205, 1, '#');
    m.set(3, 13, '@');
    m.lucky(9, 10, 'hardhat');
    m.e(16, 13, 'gearbot');
    // intro: conveyor floor and a horizontal saw
    m.fill(20, 14, 34, 14, '>');
    m.e(24, 9, 'saw:h:6:1');
    m.coins(22, 11, 10);
    m.pit(35, 37); m.liquid(35, 37);
    // pistons (thudstones) under a low roof
    m.fill(38, 2, 56, 5, '#');
    m.e(41, 6, 'thud'); m.e(47, 6, 'thud'); m.e(53, 6, 'thud');
    m.e(50, 13, 'gearbot');
    // zaps crawling around a block tower; cannon on top
    m.fill(60, 10, 63, 13, 'X');
    m.e(59, 10, 'zap');
    m.e(61, 9, 'cannon');
    m.set(65, 10, 'X'); m.set(67, 10, 'X'); m.hidden(66, 10, '1up'); // a crate missing from the row
    m.set(68, 13, 'k');
    m.lucky(71, 10, 'watch');
    // twist: acid vat crossed on conveyor islands with vertical saws
    m.pit(76, 104); m.liquid(76, 104);
    m.set(106, 13, 'k');
    m.fill(78, 12, 81, 12, '<'); m.fill(86, 11, 89, 11, '>'); m.fill(94, 12, 97, 12, '<'); m.fill(100, 11, 103, 11, '>');
    m.e(83, 5, 'saw:v:5:1.2'); m.e(91, 4, 'saw:v:5:1.4'); m.e(98, 5, 'saw:v:5:1');
    m.coins(79, 9, 24, -1);
    // dash scarf + cracked wall with gem 1 behind it
    m.lucky(108, 10, 'dash');
    m.fill(113, 9, 122, 13, 'X'); m.col(113, 12, 'xx');
    m.fill(114, 12, 121, 13, '.'); m.set(120, 13, '1'); m.coins(115, 12, 4);
    m.stairs(110, 3, 1, 11, 'X'); // raised steps leave a passage to the cracked wall
    m.e(118, 8, 'gearbot');
    m.e(126, 13, 'cannon:l');
    m.e(130, 13, 'gearbot');
    m.e(137, 9, 'saw:c:4:1.5');
    // a belt that runs straight into a machine housing: its lower face is fake and the
    // vault door hides inside
    m.fill(132, 14, 138, 14, '>');
    m.fill(139, 10, 142, 13, '#'); m.fill(139, 12, 141, 13, 'f');
    m.door(141, 13, { to: 'vault', door: 0, secret: true, hidden: true });
    m.door(150, 13, { hidden: true });
    m.e(146, 12, 'zap:ccw'); m.fill(145, 13, 147, 13, 'X');
    // conclusion: conveyor gauntlet with pistons, gem 3 above the roof
    m.fill(152, 14, 175, 14, '<');
    m.fill(154, 2, 174, 5, '#');
    m.e(157, 6, 'thud'); m.e(163, 6, 'thud'); m.e(169, 6, 'thud');
    m.fill(158, 2, 168, 4, '.'); m.fill(161, 5, 162, 5, 'f'); m.fill(160, 9, 161, 9, 'X'); m.set(166, 4, '3'); m.set(164, 4, '+'); m.coins(163, 3, 4);
    m.set(190, 13, 'E');
    add({
      name: 'Gear Works', short: '9 GEAR WORKS', theme: 'factory', music: 'factory', tagline: 'MIND THE MACHINERY!', secrets: 4, par: 250,
      rooms: { main: m.room({ bgwall: 'windows' }), vault: bonusRoom('factory', { back: 'main', backDoor: 1, gem: 1, coinBricks: 8, item: 'heart' }) },
    });
  })();

  // ============================================================
  // LEVEL 10 — MOLTEN CITADEL (magma, crumbling bridges) + BARON GLOOMHORN
  // ============================================================
  (() => {
    const m = new R(176);
    m.ground(0, 175);
    m.fill(0, 0, 175, 1, '#');
    m.set(3, 13, '@');
    m.set(7, 10, 'T'); m.set(17, 10, 'T');
    m.lucky(12, 10, 'frost');
    m.e(19, 13, 'imp');
    // intro: magma blobs leaping from lava between stone posts
    m.pit(23, 37); m.liquid(23, 37);
    m.fill(26, 12, 27, 16, 'X'); m.fill(31, 11, 32, 16, 'X');
    m.e(29, 14, 'magma:0:6'); m.e(34, 14, 'magma:2:6');
    m.coins(25, 9, 12, -1);
    // shades drifting in a long hall
    m.e(44, 8, 'shade'); m.e(56, 6, 'shade');
    m.e(48, 13, 'imp'); m.e(52, 13, 'guard');
    m.str(46, 10, 'b?b'); m.set(46, 6, 'o'); m.set(48, 6, 'o'); m.hidden(47, 6, '1up'); // the gap in the coin pair is the tell
    // crumbling bridge over lava with an orbiting wisp
    m.pit(60, 76); m.liquid(60, 76);
    m.str(60, 12, '='.repeat(17));
    m.e(68, 8, 'wisp:3:1.2:0');
    m.set(80, 13, 'k');
    m.lucky(83, 10, 'shield');
    // gem 1 on a ledge above falling platforms
    m.pit(88, 104); m.liquid(88, 104);
    m.e(89, 11, 'plat:fall::3'); m.e(94, 10, 'plat:fall::3'); m.e(99, 11, 'plat:fall::3');
    m.e(96, 14, 'magma:1:7');
    m.str(93, 6, '---'); m.set(94, 5, '1');
    // the forge approach: imps, a flame block, then a coin trail that runs straight into
    // the wall of a forge chimney (its face is fake: the forge door hides behind it)
    m.e(108, 13, 'imp'); m.e(116, 7, 'wisp:2:1.3:1');
    m.str(112, 10, 'b!b'); m.items.push({ x: 113, y: 10, item: 'flame' });
    m.fill(118, 2, 122, 3, '#'); m.fill(118, 10, 122, 13, '#');
    m.fill(118, 12, 120, 13, 'f');
    m.coins(115, 13, 3);
    m.door(120, 13, { to: 'forge', door: 0, secret: true, hidden: true });
    m.door(126, 13, { hidden: true });
    m.e(124, 13, 'imp');
    m.e(123, 6, 'shade');
    // escalation: a crumbling causeway over a magma pool, blobs leaping through it
    m.pit(128, 139); m.liquid(128, 139);
    m.str(128, 12, '='.repeat(12));
    m.e(131, 14, 'magma:0:7'); m.e(137, 14, 'magma:2:7');
    m.e(134, 7, 'wisp:3:1.4:2');
    m.coins(129, 9, 10, -1);
    m.e(141, 13, 'guard'); m.e(144, 7, 'shade');
    m.set(146, 13, 'k');
    m.set(150, 10, 'T'); m.set(160, 10, 'T');
    m.door(155, 13, { to: 'citadel', door: 0 });
    // gem 3: past the boss door the hall ends in a wall; the coin trail runs into its soft base
    m.coins(161, 13, 4);
    m.fill(166, 2, 175, 13, '#'); m.fill(166, 11, 167, 13, 'f');
    m.fill(168, 11, 174, 13, '.'); m.set(173, 13, '3'); m.set(170, 13, '+'); m.coins(168, 12, 2);
    // the Baron's arena
    const t = new R(34, 16, { theme: 'lava', music: 'boss', bossGoal: [29, 13], bgwall: 'windows' });
    t.fill(0, 0, 33, 1, '#'); t.ground(0, 33, 14); t.fill(0, 0, 0, 15, '#'); t.fill(33, 0, 33, 15, '#');
    t.door(2, 13, {});
    t.set(5, 9, 'T'); t.set(12, 7, 'T'); t.set(21, 7, 'T'); t.set(28, 9, 'T');
    // arena gimmick: the refuge ledges are crumbling obsidian; they give way under Jamie and
    // re-form a few seconds later, so the shockwave dodge has to be timed, not camped
    t.str(7, 10, '==='); t.str(24, 10, '==='); t.str(15, 6, '===');
    t.e(24, 13, 'boss:baron');
    add({
      name: 'Molten Citadel', short: '10 MOLTEN CITADEL', theme: 'lava', music: 'lava', tagline: 'FACE BARON GLOOMHORN!', secrets: 3, par: 280, boss: true,
      rooms: { main: m.room({ bgwall: 'windows' }), forge: bonusRoom('lava', { back: 'main', backDoor: 1, gem: 1, coinBricks: 8, item: '1up' }), citadel: t.room() },
    });
  })();
})();
