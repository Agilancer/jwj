'use strict';
/* World 6 - Starfall Reach (levels 26-30): moon, comet, station, nebula, mothership.
   Design notes, beat lists and reachHints: docs/levels/world6.md.
   Low-gravity rooms set `gravity` on the room def (player, W6 enemies and tools/reach.js read it).
   Jump metrics used here (tools: .scratch metrics, verified with tools/reach.js):
     gravity 1    : apex 4.7, full-speed jump ~7 tiles
     gravity 0.7  : apex 6.8, ~10 tiles       (nebula outdoors)
     gravity 0.6  : apex 7.9, ~12 tiles       (comet)
     gravity 0.45 : apex 10.6, ~15.7 tiles    (moon); a tapped jump is ~1-3 tiles high */
(() => {
  const R = J.RoomBuilder;

  // ---------- helpers ----------
  // a coin only where the map is still empty (never overwrite a marker or a tile)
  const coin = (m, x, y) => { if (m.get(x, y) === '.') m.set(x, y, 'o'); };
  // Coins along Jamie's real jump arc: from standing tile (x, y) facing dir, in gravity g, holding
  // JUMP for `hold` frames at speed vx; one coin every `every` frames after `skip` frames, n coins.
  function arc(m, x, y, o = {}) {
    const g = o.g || 1, dir = o.dir || 1, hold = o.hold === undefined ? 999 : o.hold, vx = (o.vx === undefined ? 2.35 : o.vx) * dir;
    const every = o.every || 8, n = o.n || 5, skip = o.skip || 4;
    let px = x * 16 + 8, py = (y + 1) * 16 - 11, vy = -(o.v0 || 6.35), k = 0;
    for (let f = 0; f < 500 && k < n; f++) {
      let gg = (vy < 0 ? 0.264 : 0.45) * g;
      if (f < hold && Math.abs(vy) < 1) gg *= 0.5;
      if (f >= hold && vy < -2.1) vy = -2.1;
      vy = Math.min(vy + gg, 7); px += vx; py += vy;
      if (f >= skip && (f - skip) % every === 0) { coin(m, Math.floor(px / 16), Math.floor(py / 16)); k++; }
    }
  }
  const row = (m, x, y, n) => { for (let i = 0; i < n; i++) coin(m, x + i, y); };
  const colm = (m, x, y, n) => { for (let i = 0; i < n; i++) coin(m, x, y + i); };
  // a shell for side rooms: walls all round, floor on `floor`, door at (dx, floor-1)
  function shell(w, h, opts, floor = h - 2) {
    const m = new R(w, h, opts);
    m.fill(0, 0, w - 1, 1, '#'); m.ground(0, w - 1, floor); m.fill(0, 0, 0, h - 1, '#'); m.fill(w - 1, 0, w - 1, h - 1, '#');
    return m;
  }

  // ==========================================================================================
  // LEVEL 26 - MOONLIT DUNES (moon, gravity 0.45)
  // Idea: low gravity turns every jump into a giant leap - learn the long arc, then cut it short.
  // Debuts: Lunabun, Snatcher UFO, CLOUD SHOES. Rows: ground surface 21 (stand on 20), 28 tall.
  // ==========================================================================================
  (() => {
    const GV = 0.45, H = 28, G = 21, ST = G - 1;
    const m = new R(300, H);
    m.ground(0, 299, G);
    const A = (x, y, o) => arc(m, x, y, Object.assign({ g: GV }, o));

    // ---- [0-26] off-screen LEFT of the start: a crashed lander on a mesa (gem 1, secret) ----
    // the start faces right; a trail of single coins on the ground leads the other way
    m.ground(2, 12, 15);                       // mesa, 6 high: a moon jump climbs it
    m.str(3, 10, '--------');                  // lander deck
    m.pillar(4, 11, 14); m.pillar(9, 11, 14);  // lander legs
    m.fill(4, 7, 8, 7, 'X'); m.fill(4, 8, 4, 9, 'X'); // lander cabin, its hatch open to the right
    m.set(6, 9, '1'); m.set(7, 9, '+');
    row(m, 9, 9, 2);
    for (const x of [26, 22, 18, 15]) coin(m, x, ST);
    A(14, ST, { dir: -1, every: 9, n: 4, skip: 6 });

    // ---- [27-64] INTRO: floaty jumps, coin arcs drawn to the moon metrics ----
    m.set(30, ST, '@');
    m.fill(37, 18, 38, 20, 'X');               // a boulder: the first jump shows how floaty it is
    A(33, ST, { every: 7, n: 6, skip: 6 });
    m.pit(42, 47); m.ground(42, 47, 23);       // a shallow crater with a floor (safe)
    m.set(41, ST, '#'); m.set(48, ST, '#');    // crater rims
    m.str(51, 12, 'b?b');                      // blocks 8 high: only a moon jump bonks them
    colm(m, 52, 15, 4);
    m.ground(56, 64, 14);                      // a 7-high mesa: the only way on is a moon jump
    colm(m, 55, 12, 7);
    m.str(59, 10, 'b'); m.lucky(60, 10, 'boomerang'); m.str(61, 10, 'b');
    row(m, 57, 13, 2); row(m, 62, 13, 2);
    A(64, 13, { every: 9, n: 4, skip: 8, hold: 16 });

    // ---- [65-118] DEVELOP: lunabuns copy your jumps, first lethal craters ----
    m.e(77, ST, 'lunabun');                    // alone, on flat ground, from the front
    m.pit(82, 87);
    A(80, ST, { hold: 16, every: 8, n: 5, skip: 6 });
    m.e(95, ST, 'golem');
    m.ground(98, 101, 20); m.e(101, 19, 'mole');
    row(m, 91, 17, 3);
    m.pit(104, 111); m.str(107, 18, '--');     // a crater with a lander perch in the middle
    A(102, ST, { hold: 20, every: 9, n: 5, skip: 6 });
    m.e(114, ST, 'lunabun');                   // one more lunabun, well short of the cloud blocks

    // ---- [118-162] CLOUD SHOES debut: two blocks (one is the refill), then the Bowl ----
    // The Bowl: a crater with a floor, too wide to leap and with a far wall too tall to climb:
    // the only way on is jump + cloud + jump. A miss just lands in the bowl; the steps lead back.
    m.str(119, 16, 'b b b'); m.lucky(120, 16, 'cloud'); m.lucky(122, 16, 'cloud');
    m.pit(125, 145); m.ground(125, 145, 26);
    m.ground(125, 127, 23);                    // steps back up to the rim
    m.ground(146, 160, 14);                    // far ledge, 12 above the bowl floor, 22 from the rim
    A(124, ST, { every: 9, n: 5, skip: 6 });   // jump...
    row(m, 132, 11, 3);                        // ...cloud here...
    arc(m, 133, 9, { g: GV, every: 12, n: 5, skip: 10 }); // ...and leap again
    // bowl floor: a coin line with a gap (a hidden 1UP block above the gap)
    row(m, 132, 25, 4); row(m, 137, 25, 4); m.hidden(136, 21, '1up');
    row(m, 150, 12, 3);                        // the landing ledge stays clear: a breather after the leap
    m.ground(161, 163, 17);                    // steps down off the far ledge
    colm(m, 165, 15, 4);

    // ---- [164-186] rest + CHECKPOINT 1, the Snatcher UFO alone over flat ground ----
    m.set(167, ST, 'k');
    m.e(181, 14, 'ufo:5');
    row(m, 176, 19, 3); row(m, 184, 19, 3);

    // ---- [186-213] SET PIECE 1, THE GULF FERRY: 20 wide and bottomless, and a rock arch hangs over
    //      the middle down to row 15, solid to the sky: no leap gets over it. Hop out LOW, drop a cloud
    //      and let it ferry you UNDER the arch, then leap off for the far rim (refill block at the rim).
    //      A cloud dropped at the top of a big leap just parks against the arch. ----
    m.str(186, 16, 'b b'); m.lucky(187, 16, 'cloud');
    m.e(183, 16, 'magnetblock:12');           // MAGNET BLOCK debut: bonk it and the ferry's coins come to you
    m.pit(190, 209);
    m.fill(196, 0, 197, 15, '#');              // the arch
    coin(m, 191, 18); coin(m, 192, 18);        // the low hop...
    row(m, 194, 18, 5);                        // ...the ferry line under the arch...
    arc(m, 200, 18, { g: GV, every: 11, n: 4, skip: 8 }); // ...and the leap off the cloud
    // gem 2: a sky island past the arch, right over the top of the ferry leap's coin arc and 14 above
    // the far rim. A leap tops out 1.5 rows short; leap + cloud + leap (back from the far rim, the cloud
    // drifting toward the arch) lands on the one-way girder. Nothing else is near enough to jump from.
    m.str(202, 6, '----'); m.set(204, 5, '2'); m.set(203, 5, '+'); coin(m, 205, 5);

    // ---- [210-252] TWIST: the lava tube - spiked ceiling, so tap the jump ----
    m.fill(214, 0, 250, 13, '#');              // the ridge (solid to the top: nothing flies over)
    m.fill(216, 14, 248, 14, 'v');             // spikes along the tube roof, 6 rows of headroom
    for (let x = 217; x <= 226; x += 3) coin(m, x, 18);    // low hops over flat floor (a hit costs a heart)
    m.e(224, ST, 'lunabun');
    m.e(219, 17, 'frostblock');                // FROST BLOCK debut: freeze the tube's lunabun and mole into hop-stones
    m.pit(229, 231); m.pit(236, 239); m.pit(243, 245);     // then pits: tapped hops only
    m.fill(214, 0, 250, 13, '#'); m.fill(216, 14, 248, 14, 'v'); // pit() clears whole columns: put the roof back
    for (const [x0, x1] of [[229, 231], [236, 239], [243, 245]]) for (let x = x0; x <= x1; x++) coin(m, x, 18);
    m.e(233, ST, 'mole');

    // ---- [250-258] CHECKPOINT 2 before the set piece ----
    m.set(254, ST, 'k');
    row(m, 251, 19, 2);

    // ---- [258-288] SET PIECE: the collapsing gantry over the Great Crater ----
    // girders drop half a second after you land; the gantry truss above caps the leaps
    // (holding JUMP the whole way bonks the truss), and nothing can fly over it
    // three 4-wide girders 7 apart (rows 20, 19, 20): a quick tapped hop (6.5-7.5 tiles at a run) goes
    // girder to girder; a held jump bonks the spiked truss (6.6-7.6 tiles of headroom)
    m.pit(259, 283);
    m.fill(258, 0, 287, 9, 'X');               // gantry truss
    m.fill(262, 10, 283, 10, 'v');
    for (const [x, y] of [[263, 20], [270, 19], [277, 20]]) { m.e(x, y, 'plat:fall::4'); coin(m, x - 2, y - 3); }
    coin(m, 282, 16);
    // the Moon Well door sits on a ledge deep in the crater (a lone coin and a pennant mark it)
    m.ground(268, 272, 25); m.door(270, 24, { to: 'well', door: 0, secret: true, hidden: true });
    coin(m, 270, 21); coin(m, 270, 22);

    // ---- [287-300] CONCLUDE: lunabun pack on the bell knoll ----
    m.door(289, ST, { hidden: true });         // the Moon Well comes out here
    m.e(293, ST, 'lunabun');
    m.set(296, ST, 'E');

    const main = m.room();
    main.gravity = GV;
    // reach.js simulates the Cloud Shoes crossings and the cloud-only gem 2 (no reachHints); playtest
    // replays: tools/replays/L26_bowl.txt, L26_gulf.txt, L26_gem2.txt
    main.bgRects = [[215, 14, 249, 20]];      // the lava tube reads as a tunnel, not a floating slab

    // ---- BONUS: the Moon Well - a vertical coin shaft. Drift down through the coin columns; the
    //      floor is a spike bed except three rock pads: steer the slow moon fall onto the gem pad ----
    const wH = 44, w = shell(18, wH, { theme: 'moon', music: 'space' });
    w.fill(0, 0, 17, 3, '.'); w.fill(0, 4, 0, wH - 1, '#'); w.fill(17, 4, 17, wH - 1, '#'); // open sky over the well
    w.fill(1, 8, 6, 8, '#'); w.door(3, 7, { to: 'main', door: 0 });
    for (const [x0, x1, y] of [[11, 16, 14], [1, 6, 20], [11, 16, 26], [1, 6, 32], [12, 16, 37]]) w.fill(x0, y, x1, y, 'X');
    for (const [x, y, n] of [[9, 9, 4], [13, 16, 4], [4, 22, 4], [13, 28, 4], [8, 34, 4], [3, 34, 4]]) colm(w, x, y, n);
    for (const [x, y] of [[12, 13], [14, 13], [2, 19], [4, 19], [12, 25], [14, 25], [2, 31], [4, 31]]) coin(w, x, y);
    w.fill(1, wH - 2, 16, wH - 2, '^'); w.fill(2, wH - 2, 3, wH - 2, '#'); w.fill(8, wH - 2, 9, wH - 2, '#'); w.fill(13, wH - 2, 16, wH - 2, '#');
    w.set(8, wH - 3, '3'); colm(w, 9, 38, 3);
    w.door(15, wH - 3, { to: 'main', door: 1 });
    const well = w.room();
    well.gravity = GV;

    J.addLevel(26, {
      name: 'Moonlit Dunes', short: '26 MOONLIT DUNES', theme: 'moon', music: 'space', tagline: 'ONE SMALL HOP... ONE GIANT LEAP!', secrets: 4, par: 240,
      rooms: { main, well },
    });
  })();

  // ==========================================================================================
  // LEVEL 27 - COMET CANYON (comet, gravity 0.6) - a VERTICAL level: climb out of the canyon
  // Idea: meteors rain on blinking ground markers - read the markers and keep climbing.
  // Debuts: Grumblerock meteor, Twinkle pair. Hero prop: updraft vents (windzone, dy -20).
  // Ability FORK at the hub: Grapple Hook (left chimney) or Cloud Shoes (right vents).
  // The shaft is split into storeys by 2-thick slabs whose openings alternate sides.
  // ==========================================================================================
  (() => {
    const GV = 0.6, W = 56, H = 172;
    const m = new R(W, H);
    const A = (x, y, o) => arc(m, x, y, Object.assign({ g: GV }, o));
    const vent = (x, y, w, h) => m.e(x, y, `windzone:${w}:${h}:0:-20`);
    m.fill(0, 15, W - 1, H - 1, '#');          // canyon rock; the rim is row 15 (stand on 14)
    m.fill(2, 15, 43, 168, '.');               // the shaft (x 2-43); rock x 44-55 holds the caves

    // ---- S1 [stand 168] CANYON FLOOR: the first meteor alone, ice and a penguin, the first vent ----
    m.set(4, 168, '@');
    row(m, 7, 167, 2); coin(m, 10, 167); m.hidden(9, 164, '1up'); // secret: a gap in the first coin row, a hidden 1UP over it
    m.e(21, 158, 'meteor');                    // marker blinks on flat floor ahead; nothing else near
    m.fill(25, 169, 34, 169, 'I');
    m.e(33, 168, 'penguin');
    m.e(29, 164, 'frostblock');                // freeze the penguin (and anything else in view) for 6 s
    row(m, 26, 166, 3);
    vent(37, 145, 6, 24);                      // updraft x 37-42, rows 145-168: rides up past the slab
    colm(m, 39, 147, 4); colm(m, 40, 155, 4);
    m.fill(2, 150, 35, 151, '#');              // slab 1 (S2 floor); opening on the right (the vent)

    // ---- S2 [stand 149] ledges to the LEFT opening, a meteor on the ledge you need ----
    m.fill(2, 149, 3, 149, '.');
    m.fill(24, 144, 30, 144, '#');             // L2a (stand 143)
    m.e(27, 138, 'meteor:1');
    m.fill(13, 141, 18, 141, '#');             // L2b (stand 140)
    m.fill(3, 138, 8, 138, '#');               // L2c (stand 137), under the opening
    row(m, 25, 142, 3); row(m, 14, 139, 3); colm(m, 6, 131, 4);
    m.fill(10, 132, 43, 133, '#');             // slab 2 (S3 floor); opening on the left x 2-9

    // ---- S3 [stand 131] the TWINKLE pair alone on a wide floor; the ice cave (gem 1) ----
    m.e(25, 129, 'twinkle:2');                 // jump-rope over the floor: time the jump
    m.e(12, 127, 'seerblock:12');              // SEER BLOCK by the way in: its eye looks at the cave's fake wall
    row(m, 15, 130, 3);
    // gem 1: a fake rock face at the right wall; the coin line on the floor runs into it
    m.fill(46, 126, 53, 131, '.'); m.fill(44, 128, 45, 131, 'f');
    m.set(51, 131, '1'); m.set(48, 131, '+'); m.fill(46, 132, 53, 132, 'I');
    row(m, 38, 131, 4); row(m, 47, 129, 3);
    m.e(50, 127, 'icicle');
    // climb to the centre hole: two ledges
    m.fill(34, 126, 39, 126, '#');             // L3a (stand 125)
    m.fill(19, 121, 25, 121, '#');             // L3b (stand 120), right under the hole
    row(m, 35, 124, 3); colm(m, 22, 114, 5);
    m.e(30, 117, 'icicle');
    m.fill(2, 114, 18, 115, '#'); m.fill(26, 114, 43, 115, '#'); // slab 3 (the hub floor), hole x 19-25

    // ---- S4 [stand 113] THE HUB: checkpoint 1 and the ability FORK ----
    m.set(15, 113, 'k');
    m.str(3, 108, 'b?b'); m.lucky(4, 108, 'grapple');     // left: Grapple Hook
    m.str(32, 108, 'b?b'); m.lucky(33, 108, 'cloud');     // right: Cloud Shoes
    m.fill(21, 70, 23, 104, '#');              // the 3-thick wall between the two chimneys

    // LEFT CHIMNEY - GRAPPLE: one-way lips 13-14 rows apart (a jump is 7.9): jump, hook UP, reel in
    m.str(8, 100, '-------');                  // OW1 (stand 99)
    m.str(12, 87, '-------');                  // OW2 (stand 86)
    m.str(4, 73, '---------');                 // OW3 (stand 72); the lip onto S7 is a plain jump from it
    colm(m, 11, 102, 4); colm(m, 15, 89, 4); colm(m, 8, 75, 4); colm(m, 4, 67, 4);
    // gem 2: a ledge on the wall's face, a ring of coins round it (from OW1 or dropping off OW2)
    m.fill(19, 93, 20, 93, '#'); m.set(20, 92, '2');
    for (const [x, y] of [[18, 90], [19, 89], [20, 89], [17, 91], [17, 92]]) coin(m, x, y);

    // RIGHT CHIMNEY - CLOUD: each vent tops out 5 rows under the next ledge: cloud at the top, jump on
    vent(40, 100, 4, 14);                      // V1 against the wall (rows 100-113, tops out ~96)
    m.fill(30, 91, 36, 91, '#');               // C1 (stand 90)
    vent(31, 82, 5, 9);                        // V2 standing on C1 (rows 82-90, tops out ~78)
    m.fill(36, 75, 43, 75, '#');               // C2 (stand 74); the lip onto S7 is 9 above it: cloud again
    row(m, 37, 94, 3); row(m, 32, 79, 3); colm(m, 41, 68, 5);

    // both chimneys open onto S7 through one-way lips
    m.fill(7, 66, 38, 67, '#'); m.str(2, 66, '-----'); m.str(39, 66, '-----');

    // ---- S7 [stand 65] CHECKPOINT 2; the red-coin grotto door (a lone coin column marks it) ----
    m.set(22, 65, 'k');
    m.door(9, 65, { to: 'grotto', door: 0, secret: true, hidden: true });
    colm(m, 9, 59, 3);

    // ---- S8-S9 SET PIECE: STARFALL STAIR - zigzag ledges up to the rim under a meteor shower ----
    const stair = [[30, 37, 60], [17, 24, 54], [4, 11, 48], [15, 22, 42], [28, 35, 36], [16, 23, 30], [26, 33, 25], [36, 43, 20]];
    for (const [x0, x1, y] of stair) m.fill(x0, y, x1, y, '#');
    // one meteor per ledge, aimed at the end you land on: it wakes while you stand on the ledge
    // below (7 tiles), so the marker blinks before you leap - wait out the flames or land past them
    for (const [x, y] of [[23, 50], [10, 44], [16, 38], [28, 32], [22, 26], [27, 21]]) m.e(x, y, 'meteor');
    row(m, 32, 59, 3); row(m, 18, 53, 2); row(m, 6, 47, 2); row(m, 18, 41, 2); row(m, 30, 35, 2); row(m, 18, 29, 2); row(m, 28, 24, 2); row(m, 38, 19, 3);

    // ---- RIM [stand 14] out of the canyon: the goal on the right rim ----
    row(m, 46, 13, 3);
    m.set(52, 14, 'E');

    const main = m.room();
    main.gravity = GV;
    // updraft vents are not simulated by reach.js: the first vent and the cloud chimney need hints
    // (replays: tools/replays/L27_vent.txt, L27_cloud.txt). The grapple chimney is simulated
    // (playtest replay: tools/replays/L27_grapple.txt).
    main.reachHints = [[38, 168, 33, 149], [30, 113, 30, 65]];

    // ---- BONUS: the red-coin grotto - an ice cave; the ring by the door lights 8 red coins ----
    const g = shell(40, 18, { theme: 'comet', music: 'space' });
    g.door(3, 15, { to: 'main', door: 0 });
    g.e(6, 14, 'redring:1up:14');
    for (const [x0, x1, y] of [[10, 14, 12], [17, 21, 9], [25, 29, 12], [31, 36, 7], [5, 9, 7]]) g.fill(x0, y, x1, y, 'X');
    for (const [x, y] of [[12, 11], [19, 8], [27, 11], [33, 6], [7, 6], [22, 15], [36, 15], [15, 15]]) g.e(x, y, 'redcoin');
    g.fill(24, 16, 30, 16, 'I'); g.e(28, 15, 'penguin');
    g.set(35, 6, '3'); row(g, 31, 6, 2);
    const grotto = g.room();
    grotto.gravity = GV;

    J.addLevel(27, {
      name: 'Comet Canyon', short: '27 COMET CANYON', theme: 'comet', music: 'space', tagline: 'WATCH THE SKY. KEEP CLIMBING!', secrets: 3, par: 260,
      rooms: { main, grotto },
    });
  })();

  // ==========================================================================================
  // LEVEL 28 - ORBITAL STATION (station) - a KEY / BACKTRACK level
  // Idea: flip the station's red and blue power (switch blocks) to make bridges and gates, and bring
  // two keycards back to the hub gate. Debuts: Bolt-O sentry, THUNDER ROD (the dark deck).
  // Rooms: main (dock, hub, gallery), upper (Solar Array, key A), lower (dark deck, key B),
  // vault (p-switch coin rush bonus). Each wing has a teleporter pad back to its door.
  // ==========================================================================================
  (() => {
    const W = 204, F = 20;                     // main: floor row 21, stand on 20
    const m = new R(W, 24);
    m.ground(0, W - 1, F + 1);
    m.fill(0, 0, W - 1, 3, '#'); m.fill(0, 0, 1, 23, '#'); m.fill(W - 2, 0, W - 1, 23, '#');
    const sb = (x, y0, y1, spec) => { for (let y = y0; y <= y1; y++) m.e(x, y, spec); };

    // ---- [2-30] DOCK: the first switch - bonk it to drop the red gate ----
    m.set(5, F, '@');
    m.e(13, 16, 'switch:yellow');
    m.fill(20, 4, 20, 17, '#'); sb(20, 18, 20, 'sblock:yellow:on');
    row(m, 11, 14, 5); row(m, 23, 19, 3);

    // ---- [30-72] CORRIDOR: the Bolt-O alone; gem 1 in a laser-gated alcove ----
    m.e(50, F, 'bolto');
    row(m, 40, 17, 3); row(m, 46, 15, 3);
    m.fill(53, 18, 55, 18, '-'); m.fill(56, 15, 60, 15, '#'); // steps (stand 17, 14)
    m.fill(61, 12, 68, 12, '#'); m.fill(61, 4, 68, 7, '#'); m.fill(68, 8, 68, 11, '#'); // alcove (stand 11)
    m.e(62, 8, 'laser:d:3:50:80');             // the gate: a laser across the alcove mouth
    m.set(66, 11, '1'); row(m, 63, 11, 2);
    // the vault: a hidden door at the end of the corridor (a lone coin over a darker panel)
    m.door(38, F, { to: 'vault', door: 0, secret: true, hidden: true });
    coin(m, 38, 16);

    // ---- [72-110] THE HUB: checkpoint, two wing doors, the two-keycard gate ----
    m.set(75, F, 'k');
    m.e(79, F, 'signpost:TWO_KEYCARDS|OPEN_THE_GATE');
    m.fill(82, 14, 90, 14, '#');               // the mezzanine (stand 13)
    m.fill(78, 17, 80, 17, '-');               // a step up to the mezzanine
    m.door(88, 13, { to: 'upper', door: 0 });  // Solar Array (key A)
    m.door(97, F, { to: 'lower', door: 0 });   // the dark deck (key B)
    row(m, 83, 12, 3); colm(m, 97, 16, 3);
    m.fill(104, 4, 106, 16, 'X');              // the gate: 3-thick hull to the ceiling, two keycard locks under it
    m.e(104, 17, 'lock:4'); m.e(105, 17, 'lock:4');
    m.e(92, 20, 'gearbot');

    // ---- [107-120] CHECKPOINT 2, and a CLOCK BLOCK: slow the gallery lasers to 40% for 10 s ----
    m.set(112, F, 'k');
    m.e(115, 17, 'clockblock:10');

    // ---- [118-174] SET PIECE: the REACTOR GALLERY - switch bridges over the core shaft ----
    // islands with a switch over each; bonk it to swap which bridge is solid. Lasers fire across.
    m.pit(118, 171); m.fill(118, 0, 171, 3, '#');   // pit() clears whole columns: put the ceiling back
    for (const [x0, x1] of [[118, 121], [133, 136], [148, 151], [163, 167]]) m.fill(x0, 18, x1, 18, '#');
    m.e(120, 14, 'switch:red'); m.e(135, 14, 'switch:red'); m.e(150, 14, 'switch:blue');
    for (let x = 122; x <= 132; x++) m.e(x, 18, 'sblock:red:off');   // bridge 1: on after one red bonk
    for (let x = 137; x <= 147; x++) m.e(x, 18, 'sblock:red:on');    // bridge 2: on after the second
    for (let x = 152; x <= 162; x++) m.e(x, 18, 'sblock:blue:off');  // bridge 3: on after the blue bonk
    m.e(141, 4, 'laser:d:13:60:100:0'); m.e(156, 4, 'laser:d:13:60:100:40');
    row(m, 124, 16, 3); row(m, 139, 16, 3); row(m, 154, 16, 3); row(m, 167, 16, 3);

    // ---- [172-204] the shuttle bay: a Snatcher saucer, then the goal ----
    m.e(175, 17, 'heartblock');                // a heart after the gallery (stays put at full health)
    m.e(184, 14, 'ufo:5');
    row(m, 176, 19, 3);
    // secret: a brick pair with nothing in the middle, like every b?b in the world: bonk the gap
    m.str(190, 16, 'b b'); m.hidden(191, 16, '1up');
    m.set(198, F, 'E');

    const main = m.room({ indoor: true, bgwall: 'windows' });
    // reach.js simulates the switch bridges (playtest replay: tools/replays/L28_gallery.txt)

    // ---- UPPER WING: the SOLAR ARRAY (key A) - blue bridges; the second switch drops the first
    //      bridge behind you, so the way back is the teleporter at the end ----
    const u = shell(92, 20, { theme: 'station', music: 'space' }, 17);
    u.door(3, 16, { to: 'main', door: 1 });
    u.fill(4, 7, 8, 7, '#'); u.e(6, 6, 'tele:A');               // return pad, out of reach from below
    u.e(17, 13, 'switch:red'); u.fill(22, 2, 22, 13, '#'); for (let y = 14; y <= 16; y++) u.e(22, y, 'sblock:red:on');
    row(u, 14, 11, 3);
    u.pit(32, 40); u.pit(48, 56); u.fill(32, 0, 56, 1, '#');
    u.e(30, 12, 'switch:blue'); for (let x = 32; x <= 40; x++) u.e(x, 17, 'sblock:blue:off');
    u.e(44, 12, 'switch:blue'); for (let x = 48; x <= 56; x++) u.e(x, 17, 'sblock:blue:on');
    row(u, 34, 14, 5); row(u, 50, 14, 5);
    u.fill(70, 13, 74, 13, '-'); u.e(72, 9, 'saw');
    row(u, 62, 15, 4); u.e(77, 16, 'bolto');
    u.e(88, 16, 'key'); u.e(85, 16, 'tele:A');
    const upper = u.room({ indoor: true, bgwall: 'windows' });
    // the blue bridges are simulated (playtest replay: tools/replays/L28_bridges.txt)

    // ---- LOWER WING: the DARK DECK (key B) - the Thunder Rod: try it, need it, then its lock ----
    const d = shell(96, 20, { theme: 'station', music: 'space' }, 17);
    d.door(6, 16, { to: 'main', door: 2 });
    d.str(15, 12, 'b?b'); d.lucky(16, 12, 'thunder');            // THUNDER ROD, by the door
    d.str(11, 8, 'c');                                           // 1 safe first use: bolt UP at a coin brick too high to bonk
    d.fill(20, 5, 24, 5, '#'); d.e(22, 4, 'tele:B');             // return pad, out of reach
    // the solid deck block with the robot tunnel (2 rows high) and the vine slot at its end
    d.fill(26, 6, 94, 14, '#'); d.fill(25, 2, 25, 5, '#');      // the walkway is walled off from the entry
    for (const x of [34, 38, 42]) d.e(x, 16, 'gearbot');         // 2 forced: a robot row in a tunnel too low to jump (2 per bolt)
    d.lucky(50, 16, 'vine'); d.fill(51, 15, 94, 16, '#'); d.fill(50, 2, 50, 15, '.'); d.fill(46, 13, 49, 14, '.'); // 3 forced: bolt the ! block, climb its vine
    row(d, 28, 16, 3);
    // 4 the lock: a conduit in the walkway ceiling opens the gem closet at its dead end for 8 s
    d.e(31, 5, 'gate:g:3'); d.set(31, 2, '#'); d.e(36, 3, 'conduit:g:8');
    d.set(27, 5, '2'); d.set(28, 5, '+'); row(d, 26, 3, 5);
    // the upper walkway to key B
    d.e(72, 5, 'bolto'); d.e(82, 5, 'gearbot');
    row(d, 54, 4, 4); row(d, 70, 3, 3);
    d.e(90, 5, 'key'); d.e(87, 5, 'tele:B');
    const lower = d.room({ indoor: true, dark: true });
    // reach.js grows vines from ! vine blocks by itself; tools/replays/L28_vine.txt shows the bolt doing it

    // ---- BONUS: the VAULT - a p-switch coin rush: for 9 s every brick is a coin ----
    const v = shell(40, 18, { theme: 'station', music: 'space' });
    v.door(3, 15, { to: 'main', door: 0 });
    v.e(8, 15, 'pswitch:9');
    v.fill(14, 2, 16, 15, 'b');                                  // a brick wall seals the coin room
    v.fill(19, 5, 29, 7, 'b');                                   // a brick field: 33 coins while it runs
    v.fill(23, 13, 25, 13, '#'); v.fill(29, 11, 34, 11, '#'); v.set(32, 10, '3');
    // no loose coins in here: the p-switch would turn them into blocks across the run
    v.door(37, 15, { to: 'main', door: 0 });                     // way out, past the wall
    const vault = v.room({ indoor: true, bgwall: 'windows' });
    vault.reachHints = [[8, 15, 18, 15]];      // through the brick wall while the p-switch runs (replay: tools/replays/L28_vault.txt)

    J.addLevel(28, {
      name: 'Orbital Station', short: '28 ORBITAL STATION', theme: 'station', music: 'space', tagline: 'FIND TWO KEYCARDS. FLIP THE POWER!', secrets: 3, par: 320,
      rooms: { main, upper, lower, vault },
    });
  })();

  // ==========================================================================================
  // LEVEL 29 - NEBULA GARDENS (nebula, gravity 0.7) - a BRANCHING level
  // Idea: a teleporter network links floating garden islands; explore the network to find the way on.
  // Debuts: Peeper (it creeps only while you look at it), BLINK CHARM. Hero prop: teleporter pads.
  // Fork after checkpoint 1: the UPPER walkway (gem 2, twinkle rope, a lunabun, a peeper over a jump)
  // or the LOWER island chain (teleporters, a jelly gap, the hidden door to the maze bonus).
  // Rows: ground surface 30 (stand on 29), upper walkway surface 18 (stand on 17). 36 tall.
  // ==========================================================================================
  (() => {
    const GV = 0.7, W = 250, H = 36, G = 30, ST = G - 1, UP = 18;
    const m = new R(W, H);
    const A = (x, y, o) => arc(m, x, y, Object.assign({ g: GV }, o));

    // ---- [0-37] START: the first pad. The gap is 13 wide (a jump is 10): the pad is the way on ----
    m.ground(0, 24, G);
    m.set(4, ST, '@');
    row(m, 7, ST, 3);
    m.e(11, ST, 'signpost:STAND_ON_A_PAD|PRESS_UP_TO_WARP');
    m.e(21, ST, 'tele:a'); colm(m, 21, 24, 3);
    A(24, ST, { every: 9, n: 3, skip: 6 });          // coins over the gap: a leap falls short of the island
    // a hidden 1UP over the start island: the coin row has a gap under it
    m.hidden(15, 25, '1up'); row(m, 13, ST, 2); row(m, 16, ST, 2);

    // ---- [38-60] PEEPER debut alone on a wide flat island: it creeps while you face it ----
    m.ground(38, 60, G);
    m.e(41, ST, 'tele:a');
    m.e(54, 27, 'peeper');
    row(m, 45, 27, 3); A(58, ST, { every: 8, n: 4, skip: 6, hold: 18 });

    // ---- [67-112] BLINK CHARM debut: try it, need it, then its lock ----
    m.ground(67, 97, G);
    m.str(70, 25, 'b?b'); m.lucky(71, 25, 'blink');   // BLINK CHARM
    m.e(74, ST, 'signpost:B_BLINKS_THROUGH|THIN_WALLS');
    // 1 safe first use: a coin closet with 1-thick walls (a hop clears it; blink goes in and out)
    m.fill(77, 26, 82, 29, 'X'); m.fill(78, 27, 81, 29, '.'); row(m, 78, 28, 4); row(m, 78, ST, 4);
    // 2 forced: a 2-thick crystal wall to the sky across the path, the refill block right before it
    m.str(85, 25, 'b?b'); m.lucky(86, 25, 'blink');
    m.fill(90, 0, 91, ST, 'X');
    row(m, 93, 27, 3);
    // 3 the lock: gem 1 sealed in the hill behind a GLASS WALL (rock 4 thick above, 7 thick behind)
    m.fill(95, 26, 96, 26, '#');                     // a step up the hill
    m.ground(98, 112, 23);
    m.fill(98, 27, 105, 29, '.');                    // the vault (and the glass wall's slot)
    m.e(98, ST, 'glasswall:3:2');
    m.set(103, ST, '1'); m.set(101, ST, '+'); row(m, 101, 27, 5);
    // checkpoint 1 on the hill top: both routes start here
    m.set(106, 22, 'k');
    row(m, 99, 20, 3);

    // ==== FORK: drop right to the LOWER islands, or leap up-right onto the UPPER walkway ====
    // ---- UPPER walkway (stand 17): lunabun, the twinkle rope, a peeper over a jump, gem 2 ----
    m.fill(116, UP, 131, UP + 1, '#');               // U1
    m.e(126, UP - 1, 'lunabun');
    row(m, 117, UP - 2, 3);
    m.fill(137, UP, 150, UP + 1, '#');               // U2: the jump-rope floor
    m.e(143, UP - 3, 'twinkle:2');
    A(131, UP - 1, { every: 7, n: 3, skip: 5, hold: 18 });
    m.e(156, UP - 4, 'peeper');                      // floats over the gap you must face to jump
    A(150, UP - 1, { every: 8, n: 4, skip: 6 });
    m.fill(159, UP, 178, UP + 1, '#');               // U3
    m.fill(165, 12, 169, 12, '#');                   // gem 2 perch (stand 11)
    m.set(167, 11, '2'); row(m, 165, 11, 2); colm(m, 171, 13, 3);
    m.str(174, 13, 'b?b'); m.lucky(175, 13, 'heart');
    m.fill(184, 22, 190, 22, '#');                   // a step down to the rejoin
    A(178, UP - 1, { every: 8, n: 4, skip: 6, hold: 14 });

    // ---- LOWER islands (stand 29): pads over the wide gaps, a jelly, the hidden maze door ----
    m.ground(113, 124, G);
    m.e(122, ST, 'tele:b'); colm(m, 122, 24, 3);
    m.ground(140, 152, G);                           // L1 (the gap before it is 15 wide)
    m.e(142, ST, 'tele:b');
    m.e(146, 25, 'seerblock:12');                    // SEER BLOCK: its eye finds the maze door ahead
    m.e(148, 27, 'peeper');
    m.ground(159, 176, G);                           // L2 (6-wide gap with a jelly bobbing in it)
    m.e(155, ST, 'jelly:3');
    A(152, ST, { every: 8, n: 3, skip: 6 });
    // the maze door: hidden, under a lone column of coins (the tell; the seer block's eye points here)
    colm(m, 167, 23, 4);
    m.door(167, ST, { to: 'maze', door: 0, secret: true, hidden: true });
    m.e(174, ST, 'tele:c'); colm(m, 174, 24, 3);
    m.ground(190, 199, G);                           // L3 (the gap before it is 13 wide)
    m.e(192, ST, 'tele:c');
    m.e(196, 25, 'frostblock');                      // freeze the lunabun waiting at the rejoin (and the jelly)

    // ---- [200-213] REJOIN: checkpoint 2, the blink refill block ----
    m.ground(200, 213, G);
    m.e(202, ST, 'lunabun');
    m.set(206, ST, 'k');
    m.str(208, 25, 'b?b'); m.lucky(209, 25, 'blink');

    // ---- [214-249] SET PIECE: the CRYSTAL CURTAINS - 2-thick crystal hanging to the sky over the
    //      void, down to just over the islands' height: no leap goes over or under. Blink through each,
    //      a jump into one drops you into the void. ----
    m.fill(214, 0, 215, G - 2, 'X');                 // C1, flush with the rim
    m.ground(216, 222, G);                           // P1
    m.fill(224, 0, 225, G - 2, 'X');                 // C2, over a 1-wide gap
    m.ground(226, 234, G);                           // P2
    m.fill(236, 0, 237, G - 2, 'X');                 // C3, over a 1-wide gap
    m.ground(238, W - 1, G);
    row(m, 218, 27, 3); row(m, 228, 27, 3); row(m, 240, 27, 3);
    m.set(245, ST, 'E');

    const main = m.room();
    main.gravity = GV;
    // reach.js simulates the pads, the blinks and the glass wall (no reachHints); playtest replays:
    // tools/replays/L29_pads.txt, L29_blink.txt, L29_curtains.txt

    // ---- BONUS: the TELEPORTER MAZE - six sealed cells (walls 3 thick: no blinking through),
    //      linked by pads. a/b leave the entry cell: b is a dead end (a slot block), a starts the
    //      chain a -> c -> d -> e that zigzags to the gem cell (top right), which has the way out. ----
    const z = new R(38, 22, { theme: 'nebula', music: 'space' });
    z.fill(0, 0, 37, 21, '#');
    const cells = [[3, 10], [14, 21], [25, 34]];          // x ranges; rows: top cells 3-7, bottom cells 13-17
    for (const [x0, x1] of cells) { z.fill(x0, 3, x1, 7, '.'); z.fill(x0, 13, x1, 17, '.'); }
    const T = 7, B = 17;                                   // stand rows of the top and bottom cells
    z.door(4, B, { to: 'main', door: 0 });                 // entry cell: bottom left
    z.e(10, B, 'tele:a'); z.e(4, T, 'tele:a');            // a: entry -> top left
    z.e(7, B, 'tele:b'); z.e(15, B, 'tele:b');            // b: entry -> bottom middle (dead end)
    z.e(9, T, 'tele:c'); z.e(26, B, 'tele:c');            // c: top left -> bottom right
    z.e(33, B, 'tele:d'); z.e(15, T, 'tele:d');           // d: bottom right -> top middle
    z.e(20, T, 'tele:e'); z.e(26, T, 'tele:e');           // e: top middle -> top right (the gem)
    z.set(30, T, '3'); z.door(33, T, { to: 'main', door: 0 });
    row(z, 5, 5, 3); row(z, 16, 5, 3); row(z, 28, 15, 4); row(z, 17, 16, 4);
    z.e(19, 13, 'slotblock');                              // the dead end: a gamble
    const maze = z.room();
    maze.gravity = GV;
    // the pad chain (simulated; playtest replay tools/replays/L29_maze.txt):
    // entry -a-> top left -c-> bottom right -d-> top middle -e-> gem cell

    J.addLevel(29, {
      name: 'Nebula Gardens', short: '29 NEBULA GARDENS', theme: 'nebula', music: 'space', tagline: 'WARP, BLINK, AND DON\'T STARE!', secrets: 3, par: 300,
      rooms: { main, maze },
    });
  })();

  // ==========================================================================================
  // LEVEL 30 - MOTHERSHIP CORE (mothership) - the world's exam, then OVERSEER ZORB-9
  // Idea: lasers, drones and antigrav beams inside the saucer: everything World 6 taught, then the boss.
  // Debut: Blinx (the swap-mage). No new ability: the Blink Charm comes back for an exam wall, and the
  // block by the boss door holds the Thunder Rod (its bolt pops Zorb's nodes, drones and orbs).
  // Rows: floor surface 26 (stand on 25), upper catwalk surface 10 (stand on 9). 30 tall.
  // ==========================================================================================
  (() => {
    const W = 162, H = 30, F = 26, ST = F - 1, CW = 10;
    const m = new R(W, H);
    m.ground(0, W - 1, F);
    const hull = () => { m.fill(0, 0, W - 1, 1, '#'); m.fill(0, 0, 1, H - 1, '#'); m.fill(W - 2, 0, W - 1, H - 1, '#'); };
    hull();

    // ---- [2-21] AIRLOCK: the exam kit (Blink Charm), a hidden 1UP over a gap in a coin row ----
    m.set(4, ST, '@');
    m.str(9, 21, 'b?b'); m.lucky(10, 21, 'blink');
    m.e(14, ST, 'signpost:THE_OVERSEER|IS_WAITING');
    row(m, 16, 22, 2); row(m, 19, 22, 2); m.hidden(18, 21, '1up');

    // ---- [22-46] BLINX debut: first over a floored ditch (safe), then over a real gap ----
    // it hovers 1 tile over the far side; stand still in its ring and it swaps you across
    m.pit(23, 28); m.ground(23, 28, F + 2);
    m.e(30, ST - 1, 'blinx');
    arc(m, 22, ST, { every: 7, n: 3, skip: 6 });
    m.pit(39, 44);                                   // 6 wide: a jump makes it too
    m.e(45, ST - 1, 'blinx');                        // 7 from the edge, 8 from the first one
    arc(m, 38, ST, { every: 7, n: 3, skip: 6 });

    // ---- [47-76] LASER CORRIDOR: ceiling lasers on a beat; a CLOCK BLOCK slows them ----
    m.fill(47, 2, 76, 19, '#');                      // the hull over the corridor (rows 20-25 open)
    m.e(49, 21, 'clockblock:10');
    m.e(53, 20, 'laser:d:5:50:70:0'); m.e(59, 20, 'laser:d:5:50:70:40'); m.e(71, 20, 'laser:d:5:50:70:80');
    row(m, 55, 23, 3); row(m, 72, 23, 3);
    // gem 2, the LASER VAULT: a short beam lifts you through a hole in the corridor ceiling into a
    // room in the hull, where a laser guards the gem
    m.fill(65, 18, 67, 19, '.');                     // the hole
    m.fill(58, 12, 72, 17, '.');                     // the vault (floor is the hull, row 18)
    m.e(66, ST, 'beam:11');
    colm(m, 66, 19, 4);
    m.e(62, 12, 'laser:d:5:40:60:20');
    m.set(59, 17, '2'); row(m, 69, 17, 3);
    m.set(75, ST, 'k');                              // checkpoint 1, at the foot of the beam shaft

    // ---- [77-80] THE BEAM SHAFT up to the catwalk; gem 1 in an alcove off the shaft ----
    m.e(79, ST, 'beam:19');                          // rows 7-25: rides up past the catwalk (row 10)
    m.fill(73, 5, 76, 7, '.'); m.fill(77, 8, 78, 8, '#');            // alcove in the hull, its lip by the beam (stand 7)
    m.set(74, 7, '1'); m.set(75, 7, '+');
    colm(m, 79, 12, 8);

    // ---- [81-132] THE REACTOR: a catwalk over a bottomless core ----
    m.pit(81, 132);
    m.fill(80, CW, 96, CW, '#');                     // catwalk 1 (starts right by the beam): the twinkle rope
    m.e(89, CW - 3, 'twinkle:2');
    row(m, 83, CW - 2, 3);
    m.e(100, 4, 'ufo:5');                            // a Snatcher over the gap
    arc(m, 96, CW - 1, { every: 7, n: 3, skip: 5 });
    m.fill(102, CW, 124, CW, '#');                   // catwalk 2: the exam wall
    // the exam wall: 2-thick crystal from the ceiling to the bottom of the core (nothing goes round it)
    m.str(110, 6, 'b?b'); m.lucky(111, 6, 'blink');  // refill block right before it
    m.fill(115, 2, 116, H - 1, 'X');
    row(m, 118, CW - 2, 3);
    m.fill(129, CW, 140, CW, '#');                   // catwalk 3: a lunabun, a Bolt-O at the far end
    m.e(134, CW - 1, 'lunabun'); m.e(139, CW - 1, 'bolto');
    m.fill(142, 15, 144, 15, '#'); m.fill(146, 20, 148, 20, '#'); // steps down to the antechamber
    row(m, 130, CW - 2, 3);

    // ---- [133-156] ANTECHAMBER: heart block, checkpoint 2, the Thunder Rod, the boss door ----
    m.e(141, 21, 'heartblock');
    m.set(149, ST, 'k');                             // checkpoint 2: right before the door
    m.str(151, 21, 'b?b'); m.lucky(152, 21, 'thunder'); // THUNDER ROD: its bolt pops nodes, drones and orbs
    m.e(146, ST, 'signpost:BOLTS_POP_HIS|NODES_AND_DRONES');
    m.door(155, ST, { to: 'arena', door: 0 });
    // past the boss door the hall goes on: a coin trail to a hidden door (the beam vault bonus)
    row(m, 157, ST, 2); m.door(159, ST, { to: 'vault', door: 0, secret: true, hidden: true });

    hull();                                          // pit() clears whole columns: put the hull back
    const main = m.room({ indoor: true, bgwall: 'panel' });

    // ---- BONUS: the BEAM VAULT - an antigrav coin climb: two beams through coin columns, gem 3 on top ----
    const v = shell(22, 44, { theme: 'mothership', music: 'space' });
    v.door(3, 41, { to: 'main', door: 1 });
    v.e(7, 41, 'beam:17');                           // B1: rows 25-41
    colm(v, 7, 27, 13);
    v.fill(9, 26, 20, 26, '#');                      // L1 (stand 25)
    v.e(17, 25, 'beam:16');                          // B2: rows 10-25
    colm(v, 17, 12, 12);
    v.fill(1, 11, 15, 11, '#');                      // L2 (stand 10)
    v.set(4, 10, '3'); row(v, 7, 10, 4);
    v.door(12, 10, { to: 'main', door: 1 });
    v.e(19, 21, 'magnetblock:10');
    const vault = v.room({ indoor: true, bgwall: 'panel' });

    // ---- the arena: Zorb's bridge (from the boss file), or a stand-in if it is missing ----
    const tempArena = () => {
      const t = new R(32, 16, { theme: 'mothership', music: 'boss', bossGoal: [27, 13], gravity: 0.6 });
      t.fill(0, 0, 31, 1, 'X'); t.ground(0, 31, 14); t.fill(0, 0, 0, 15, 'X'); t.fill(31, 0, 31, 15, 'X');
      t.door(2, 13, {});
      t.str(5, 10, '-----'); t.str(22, 10, '-----');
      t.e(16, 13, 'boss:zorb');
      return t.room();
    };

    J.addLevel(30, {
      name: 'Mothership Core', short: '30 MOTHERSHIP CORE', theme: 'mothership', music: 'space', tagline: 'FACE OVERSEER ZORB-9!', secrets: 3, par: 300, boss: true,
      rooms: { main, vault, arena: J.BOSS_ARENAS.zorb ? J.BOSS_ARENAS.zorb() : tempArena() },
    });
  })();
})();
