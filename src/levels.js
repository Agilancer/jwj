'use strict';
/* Level builder + levels 1-5. Rooms are assembled with measured commands so every
   gap/height respects Jamie's jump envelope (see docs/DESIGN.md §3):
   - normal jump: 4 tiles up, 5 tiles across (4 is the comfortable max)
   - spring: ~8 tiles up (~13 with JUMP held), bouncer cap: ~6 (~10 held)
   Rows: 0 = top. Standard rooms are 17 tall with the ground surface on row 14. */
(() => {
  const POOL = 'adegijlmnpqrtuyzABGHJKLMNOPQRVWYZ4567890&%;"/`'.split('');
  class R {
    constructor(w, h = 17, opts = {}) {
      this.w = w; this.h = h; this.g = Array.from({ length: h }, () => Array(w).fill('.'));
      this.items = []; this.doorList = []; this.legend = {}; this.rev = {}; this.next = 0; this.opts = opts;
    }
    set(x, y, ch) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = ch; return this; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.g[y][x] : '#'; }
    fill(x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, ch); return this; }
    ground(x0, x1, top = 14, ch = '#') { return this.fill(x0, top, x1, this.h - 1, ch); }
    pit(x0, x1) { return this.fill(x0, 0, x1, this.h - 1, '.'); }
    liquid(x0, x1, top = 15) { this.fill(x0, top, x1, top, '~'); return this.fill(x0, top + 1, x1, this.h - 1, 'w'); }
    str(x, y, s) { for (let i = 0; i < s.length; i++) if (s[i] !== ' ') this.set(x + i, y, s[i]); return this; }
    col(x, y, s) { for (let i = 0; i < s.length; i++) if (s[i] !== ' ') this.set(x, y + i, s[i]); return this; }
    coins(x, y, n, dy = 0) { for (let i = 0; i < n; i++) this.set(x + i, y + (dy ? Math.round(dy * Math.sin((i / Math.max(1, n - 1)) * Math.PI)) : 0), 'o'); return this; }
    coinCol(x, y, n) { for (let i = 0; i < n; i++) this.set(x, y + i, 'o'); return this; }
    lucky(x, y, item) { this.set(x, y, '!'); this.items.push({ x, y, item }); return this; }
    hidden(x, y, item = 'coin') { this.set(x, y, 'h'); this.items.push({ x, y, item }); return this; }
    placed(x, y, item) { this.set(x, y, '$'); this.items.push({ x, y, item }); return this; }
    door(x, y, d = {}) { this.set(x, y, 'D'); this.doorList.push(Object.assign({ x, y }, d)); return this; }
    e(x, y, spec) {
      let ch = this.rev[spec];
      if (!ch) { ch = POOL[this.next++]; this.legend[ch] = spec; this.rev[spec] = ch; }
      return this.set(x, y, ch);
    }
    // stairs of solid blocks: n steps, rising to the right (dir 1) or left (-1), base on `base` row
    stairs(x, n, dir = 1, base = 13, ch = 'X') { for (let i = 0; i < n; i++) { const cx = dir > 0 ? x + i : x + n - 1 - i; this.fill(cx, base - i, cx, base, ch); } return this; }
    pillar(x, top, bottom = 13) { this.fill(x, top, x, bottom, '['); return this.fill(x + 1, top, x + 1, bottom, ']'); }
    room(extra = {}) {
      const items = this.items.slice().sort((a, b) => a.x - b.x || a.y - b.y).map((i) => i.item);
      const doors = this.doorList.slice().sort((a, b) => a.x - b.x || a.y - b.y).map((d) => { const o = Object.assign({}, d); delete o.x; delete o.y; return o; });
      return Object.assign({ map: this.g.map((r) => r.join('')), items, doors, legend: this.legend }, this.opts, extra);
    }
  }
  J.RoomBuilder = R;
  J.LEVELS = [];
  const add = (def) => { J.LEVELS.push(def); };

  // small reusable bonus room: coins, an exit door, optional gem / item
  function bonusRoom(theme, opts = {}) {
    const w = opts.w || 26, h = 15;
    const m = new R(w, h, { theme, indoor: true, music: opts.music || 'caverns', bgwall: 'all' });
    m.fill(0, 0, w - 1, 1, '#'); m.ground(0, w - 1, 13); m.fill(0, 0, 0, h - 1, '#'); m.fill(w - 1, 0, w - 1, h - 1, '#');
    m.door(2, 12, { to: opts.back || 'main', door: opts.backDoor ?? 1 });
    for (let y = 5; y <= 9; y += 2) m.coins(6, y, w - 12);
    if (opts.coinBricks) m.str(7, 4, 'c'.repeat(Math.min(opts.coinBricks, w - 14)));
    if (opts.gem !== undefined) m.set(w - 4, 12, String(opts.gem + 1));
    if (opts.item) m.lucky(w - 6, 9, opts.item);
    if (opts.extra) opts.extra(m);
    return m.room();
  }
  J.bonusRoom = bonusRoom;

  // ============================================================
  // LEVEL 1 — SUNNY MEADOWS (teach: run, jump, stomp, blocks, springs)
  // ============================================================
  (() => {
    const m = new R(214);
    m.ground(0, 213);
    m.set(3, 13, '@');
    // -- intro: blocks and the first foe (no text needed: a Grumblebug walks at you)
    m.set(11, 10, '?');
    m.str(15, 10, 'b'); m.lucky(16, 10, 'flame'); m.str(17, 10, 'b?b');
    m.set(17, 6, '?');
    m.coins(16, 5, 3);
    m.e(24, 13, 'bug');
    m.coins(22, 10, 4, -1);
    // step up, first tiny pit
    m.ground(26, 29, 12);
    m.pit(30, 31);
    m.coins(29, 9, 4, -2);
    // -- develop: two bugs, a buzzing bee, a secret block over the pit edge
    m.e(40, 13, 'bug'); m.e(43, 13, 'bug');
    m.hidden(36, 10, '1up');
    m.str(44, 10, 'b?b');
    m.e(48, 9, 'bee:h:3');
    m.pit(51, 53);
    m.coins(51, 10, 3, -1);
    // -- spring gimmick, part 1: a tall wall only a spring can clear
    m.set(57, 13, 'S');
    m.coinCol(57, 6, 5);
    m.fill(61, 7, 62, 13, 'X');
    m.coins(61, 5, 2);
    m.e(67, 13, 'frog');
    m.pit(71, 73);
    m.coins(71, 10, 3, -1);
    // checkpoint + rocket boots + gem 1 on a ledge
    m.set(76, 13, 'k');
    m.str(79, 10, 'b'); m.lucky(80, 10, 'rocket'); m.str(81, 10, 'b');
    m.fill(85, 7, 88, 7, 'X');
    m.set(87, 6, '1');
    m.coins(85, 6, 2);
    m.e(92, 13, 'armo');
    m.pit(96, 98);
    // hill with a vertical bee
    m.ground(104, 112, 11);
    m.ground(102, 103, 12);
    m.e(108, 10, 'bug');
    m.e(110, 5, 'bee:v:4');
    m.coins(104, 8, 8, -1);
    // secret 2: hidden vine block signposted by a coin arc that ends at it
    m.coins(115, 10, 4, -2);
    m.hidden(120, 10, 'vine');
    // sky path (reached by the vine)
    m.str(121, 3, '--------');
    m.coins(122, 2, 6);
    m.str(132, 3, '-----');
    m.coins(132, 2, 5);
    m.str(140, 3, '------');
    m.set(144, 2, '2');
    m.set(142, 2, '+');
    m.pit(126, 128);
    m.coins(126, 10, 3, -1);
    // brick field with coin bricks and a hidden 1up — develop stomping
    m.str(132, 10, 'bcb?b');
    m.str(134, 6, 'b!b'); m.items.push({ x: 135, y: 6, item: 'heart' });
    m.e(137, 13, 'bug'); m.e(140, 13, 'bug'); m.e(143, 13, 'armo');
    // -- twist: spring across a wide pit (with a coin rainbow showing the arc)
    m.set(147, 13, 'S');
    m.pit(150, 155);
    for (let i = 0; i < 6; i++) m.set(149 + i, 7 - Math.round(Math.sin((i / 5) * Math.PI) * 3), 'o');
    m.e(160, 9, 'bee:h:4');
    // secret 3: the cellar door
    m.door(166, 13, { to: 'cellar', door: 0, secret: true });
    m.str(164, 10, '???');
    m.door(176, 13, {});
    m.e(171, 13, 'frog');
    // -- conclusion: end staircase + goal bell
    m.stairs(184, 8, 1, 13, 'X');
    m.fill(192, 6, 192, 13, 'X');
    m.coins(186, 4, 5, -1);
    m.set(200, 13, 'E');
    const main = m.room({ bgRects: [] });
    add({
      name: 'Sunny Meadows', short: '1 SUNNY MEADOWS', theme: 'meadow', music: 'meadows', tagline: 'RUN, JUMP AND BOP!', secrets: 3, par: 200,
      hints: [{ x: 6, y: 9, t: 'D-PAD: MOVE', k: 'ARROWS: MOVE' }, { x: 12, y: 7, t: 'JUMP BUTTON: JUMP', k: 'Z / SPACE: JUMP' }, { x: 22, y: 8, t: 'BOP FOES FROM ABOVE!', k: 'BOP FOES FROM ABOVE!' }, { x: 55, y: 4, t: 'HOLD JUMP ON SPRINGS', k: 'HOLD JUMP ON SPRINGS' }, { x: 166, y: 9, t: 'PRESS UP AT DOORS', k: 'PRESS UP AT DOORS' }],
      rooms: { main, cellar: bonusRoom('underground', { back: 'main', backDoor: 1, gem: 2, coinBricks: 6, item: 'magnet' }) },
    });
  })();

  // ============================================================
  // LEVEL 2 — MUSHROOM WOODS (bouncy caps + vines)
  // ============================================================
  (() => {
    const m = new R(206);
    m.ground(0, 205);
    m.set(3, 13, '@');
    m.str(9, 10, '?'); m.lucky(10, 10, 'yoyo'); m.str(11, 10, '?');
    m.e(18, 13, 'tot'); m.e(22, 13, 'tot');
    // intro: one bouncy cap over a short swamp
    m.pit(25, 30); m.liquid(25, 30);
    m.e(27, 11, 'bounce:3');
    m.coins(26, 6, 4, -2);
    // develop: knights, a snapvine, blocks
    m.e(36, 13, 'acorn'); m.e(40, 13, 'tot');
    m.str(42, 10, 'b?b'); m.lucky(43, 6, 'heart');
    m.e(47, 13, 'snap');
    m.pit(50, 52);
    // vine + canopy over a tall trunk
    m.col(54, 4, '|'.repeat(10));
    m.pillar(58, 5, 13);
    m.str(55, 4, '-'.repeat(22));
    m.coins(60, 3, 10);
    m.e(68, 3, 'owl');
    m.e(64, 6, 'spider:5');
    m.e(70, 6, 'spider:5');
    m.e(66, 13, 'acorn');
    // gem 1 on a high branch reached by a second vine
    m.col(73, 0, '||||');
    m.str(74, 1, '---');
    m.set(76, 0, '1');
    m.set(79, 13, 'k');
    // twist: a chain of caps over a long swamp, spiders and bees in the air
    m.pit(82, 110); m.liquid(82, 110);
    m.e(84, 12, 'bounce:3'); m.e(90, 10, 'bounce:3:blue'); m.e(96, 12, 'bounce:3'); m.e(102, 9, 'bounce:3:blue'); m.e(107, 12, 'bounce:3');
    m.coins(87, 6, 2); m.coins(93, 4, 2); m.coins(99, 6, 2); m.coins(105, 3, 2);
    m.e(93, 8, 'bee:v:3'); m.e(99, 3, 'spider:4');
    // gecko gloves + optional wall-jump chimney (gem 2 + secret at the top)
    m.lucky(114, 10, 'gecko');
    m.fill(118, 2, 118, 10, '#'); m.fill(122, 2, 122, 10, '#');
    m.coinCol(120, 4, 5);
    m.set(120, 2, '2'); m.set(119, 2, '+');
    m.e(126, 13, 'tot');
    // develop again: snaps + knights under a brick canopy, a hidden 1up
    m.str(130, 9, 'bbb?bbb');
    m.hidden(133, 5, '1up');
    m.e(131, 13, 'acorn'); m.e(136, 13, 'snap:2');
    m.door(142, 13, { to: 'hollow', door: 0, secret: true });
    m.door(150, 13, {});
    m.e(146, 13, 'owl');
    m.e(154, 9, 'bee:h:3');
    // conclusion: caps climb to a cliff, then down to the bell
    m.e(160, 12, 'bounce:3');
    m.ground(164, 180, 7);
    m.coins(166, 5, 8, -1);
    m.e(172, 6, 'tot');
    m.stairs(181, 6, -1, 13, '#');
    m.set(196, 13, 'E');
    add({
      name: 'Mushroom Woods', short: '2 MUSHROOM WOODS', theme: 'forest', music: 'meadows', tagline: 'BOUNCE ON THE BIG CAPS!', secrets: 3, par: 220,
      rooms: { main: m.room(), hollow: bonusRoom('underground', { back: 'main', backDoor: 1, gem: 2, coinBricks: 4, item: '1up' }) },
    });
    // the hollow holds gem 3 (index 2); gem 2 is in the chimney
  })();

  // ============================================================
  // LEVEL 3 — CRYSTAL CAVERNS (darkness + crumbling crystal)
  // ============================================================
  (() => {
    const m = new R(200);
    m.ground(0, 199);
    m.fill(0, 0, 199, 1, '#');
    m.set(3, 13, '@');
    m.lucky(8, 10, 'lantern');
    m.set(12, 12, 'C'); m.set(28, 12, 'C');
    m.e(16, 13, 'worm');
    m.pit(21, 23);
    // low stalactite ceiling with hanging bats
    m.fill(25, 2, 40, 5, '#');
    m.e(30, 6, 'bat'); m.e(36, 6, 'bat');
    m.e(33, 13, 'spikeback');
    // crumble intro over a pit
    m.pit(41, 48);
    m.str(43, 12, '=='); m.str(46, 11, '==');
    m.coins(43, 9, 5, -1);
    // golem, mole, hard hat + brick-floored gallery (gem 1)
    m.lucky(52, 10, 'hardhat');
    m.e(56, 13, 'golem');
    m.e(63, 13, 'mole');
    m.fill(68, 3, 82, 3, '#'); m.fill(68, 8, 82, 8, '#'); m.fill(68, 4, 68, 7, '#'); m.fill(82, 4, 82, 7, '#');
    m.str(74, 8, 'bb');
    m.set(72, 11, 'X');
    m.coins(70, 6, 10); m.set(80, 7, '1'); m.set(78, 7, 'C');
    m.e(76, 13, 'spikeback');
    m.set(86, 13, 'k'); m.set(88, 12, 'C');
    m.lucky(90, 10, 'frost');
    // twist: pitch-black lake crossed on crumbling crystal (stone islands to rest)
    m.pit(94, 124); m.liquid(94, 124);
    m.str(96, 12, '=='); m.str(100, 11, '=='); m.str(104, 12, '==');
    m.fill(108, 12, 110, 16, 'X'); m.set(109, 11, 'C');
    m.str(113, 11, '=='); m.str(117, 10, '=='); m.str(121, 12, '==');
    m.e(102, 7, 'bat'); m.e(116, 6, 'bat');
    m.coins(112, 8, 6, -1);
    // miners and golems, hidden 1up, the geode door
    m.e(130, 13, 'mole:1'); m.e(136, 13, 'golem'); m.e(142, 13, 'mole');
    m.hidden(133, 9, '1up');
    m.set(139, 12, 'C');
    m.door(146, 13, { to: 'geode', door: 0, secret: true });
    m.door(152, 13, {});
    m.e(150, 13, 'worm');
    // conclusion: crumble stairs up to the exit shelf; a fake ceiling hides gem 3
    m.pit(156, 168);
    m.str(157, 12, '=='); m.str(160, 10, '=='); m.str(163, 8, '==');
    m.ground(166, 199, 8);
    m.set(168, 6, 'C');
    m.fill(172, 2, 182, 5, '#');
    m.fill(174, 3, 180, 4, '.');
    m.str(176, 5, 'ff');
    m.set(179, 4, '3'); m.set(175, 4, '+'); m.coins(176, 3, 3);
    m.e(186, 7, 'spikeback');
    m.fill(186, 0, 199, 1, '.');
    m.set(192, 7, 'E');
    const geode = bonusRoom('cave', { back: 'main', backDoor: 1, gem: 1, coinBricks: 6, item: 'shield', extra: (b) => { b.set(6, 12, 'C'); b.set(18, 12, 'C'); } });
    geode.dark = false;
    add({
      name: 'Crystal Caverns', short: '3 CRYSTAL CAVERNS', theme: 'cave', music: 'caverns', tagline: 'LIGHT THE WAY. MIND THE CRYSTALS!', secrets: 3, par: 240,
      rooms: { main: m.room(), geode },
    });
  })();

  // ============================================================
  // LEVEL 4 — SUNSET SANDS (sinking sand + dust devils)
  // ============================================================
  (() => {
    const m = new R(196);
    m.ground(0, 195);
    m.set(3, 13, '@');
    m.str(8, 10, '?'); m.lucky(9, 10, 'pogo'); m.str(10, 10, '?');
    m.e(18, 13, 'cactus'); m.e(22, 13, 'scarab');
    // sand intro
    m.fill(26, 14, 33, 16, 's');
    m.e(30, 13, 'snake');
    m.coins(27, 10, 6, -2);
    // a dust devil to ride up to a coin column
    m.ground(36, 40, 12);
    m.e(45, 13, 'devil:4');
    m.coinCol(45, 2, 6);
    m.fill(43, 2, 48, 2, 'X');
    m.coins(43, 1, 6);
    m.e(50, 13, 'frog');
    m.fill(53, 14, 59, 16, 's');
    m.coins(53, 10, 7, -2);
    m.set(62, 13, 'k');
    m.lucky(66, 10, 'dash');
    // pyramid with a cracked side tunnel (gem 1)
    m.stairs(72, 6, 1, 13, 'X');
    m.fill(78, 8, 90, 13, 'X');
    m.stairs(91, 6, -1, 13, 'X');
    m.fill(79, 12, 88, 13, '.');
    m.col(78, 12, 'xx');
    m.coins(80, 12, 6); m.set(87, 13, '1'); m.set(86, 13, '+');
    m.e(84, 7, 'scarab');
    // twist: long sand basin with stone posts and snakes
    m.fill(98, 14, 122, 16, 's');
    m.fill(101, 11, 102, 16, 'X'); m.fill(107, 10, 108, 16, 'X'); m.fill(113, 11, 114, 16, 'X'); m.fill(119, 10, 120, 16, 'X');
    m.e(104, 13, 'snake'); m.e(110, 13, 'snake:1'); m.e(116, 13, 'snake:2');
    m.e(110, 6, 'scarab');
    m.coins(101, 8, 20, -1);
    // cactus kids, magnet, hidden 1up, the tomb door
    m.lucky(127, 10, 'magnet');
    m.e(130, 13, 'cactus'); m.e(138, 13, 'frog');
    m.hidden(134, 9, '1up');
    m.door(143, 13, { to: 'tomb', door: 0, secret: true });
    m.door(149, 13, {});
    m.e(146, 13, 'scarab');
    // conclusion: devil elevator to a mesa with gem 3
    m.e(156, 13, 'devil:3');
    m.ground(160, 166, 4);
    m.fill(160, 5, 166, 13, 'X');
    m.set(164, 3, '3'); m.coins(161, 3, 3);
    m.e(170, 13, 'cactus');
    m.set(184, 13, 'E');
    add({
      name: 'Sunset Sands', short: '4 SUNSET SANDS', theme: 'desert', music: 'desert', tagline: "DON'T STAND STILL IN THE SAND!", secrets: 3, par: 230,
      rooms: { main: m.room(), tomb: bonusRoom('desert', { back: 'main', backDoor: 1, gem: 1, coinBricks: 8, item: 'heart' }) },
    });
  })();

  // ============================================================
  // LEVEL 5 — GRUMBLE KEEP (thudstones, flame wisps, lava) + KING GRUMBLE
  // ============================================================
  (() => {
    const m = new R(132);
    m.ground(0, 131);
    m.fill(0, 0, 131, 1, '#');
    m.set(3, 13, '@');
    m.set(6, 10, 'T'); m.set(16, 10, 'T');
    m.lucky(11, 10, 'shield');
    m.e(18, 13, 'bug');
    m.pit(21, 23); m.liquid(21, 23);
    // thud corridor (gem 1 in an alcove you reach by riding a thudstone)
    m.fill(26, 2, 45, 6, '#');
    m.fill(37, 2, 40, 6, '.'); m.fill(36, 2, 36, 6, '#'); m.fill(41, 2, 41, 6, '#'); m.fill(37, 2, 40, 2, '#');
    m.e(30, 7, 'thud'); m.e(38, 7, 'thud');
    m.set(38, 4, '1'); m.coins(37, 5, 1);
    m.set(34, 10, 'T');
    m.e(44, 13, 'guard');
    // lava pool with orbiting flame wisps
    m.pit(47, 62); m.liquid(47, 62);
    m.fill(50, 11, 51, 16, 'X'); m.fill(56, 10, 57, 16, 'X');
    m.e(50, 8, 'wisp:2:1:0'); m.e(56, 7, 'wisp:2:1:3');
    m.coins(52, 8, 4, -1);
    m.set(65, 13, 'k');
    m.e(70, 13, 'cannon');
    m.lucky(74, 10, 'flame');
    m.e(78, 13, 'bug'); m.e(81, 13, 'bug'); m.e(86, 13, 'guard');
    m.str(83, 9, 'bbbbb'); m.hidden(85, 5, '1up');
    m.set(90, 10, 'T');
    m.door(93, 13, { to: 'vault', door: 0, secret: true });
    m.door(99, 13, {});
    m.e(96, 7, 'thud');
    m.fill(95, 2, 98, 6, '#');
    m.pit(102, 104); m.liquid(102, 104);
    m.e(103, 9, 'wisp:2:1.5:1');
    // the boss door; past it, a fake wall hides a pocket with gem 3
    m.set(112, 13, 'k');
    m.set(116, 10, 'T'); m.set(122, 10, 'T');
    m.fill(125, 2, 131, 13, '#');
    m.fill(125, 11, 126, 13, 'f');
    m.fill(127, 11, 130, 13, '.'); m.set(129, 13, '3'); m.set(128, 13, '+'); m.coins(127, 12, 4);
    m.door(120, 13, { to: 'throne', door: 0 });
    // throne room
    const t = new R(32, 15, { theme: 'castle', music: 'boss', bossGoal: [27, 12], bgwall: 'windows' });
    t.fill(0, 0, 31, 1, '#'); t.ground(0, 31, 13); t.fill(0, 0, 0, 14, '#'); t.fill(31, 0, 31, 14, '#');
    t.door(2, 12, {});
    t.set(6, 9, 'T'); t.set(16, 7, 'T'); t.set(25, 9, 'T');
    t.str(8, 9, '---'); t.str(21, 9, '---');
    t.e(22, 12, 'boss:king');
    add({
      name: 'Grumble Keep', short: '5 GRUMBLE KEEP', theme: 'castle', music: 'castle', tagline: 'THE KING AWAITS...', secrets: 3, par: 260, boss: true,
      rooms: { main: m.room({ bgwall: 'windows' }), vault: bonusRoom('castle', { back: 'main', backDoor: 1, gem: 1, coinBricks: 8, item: '1up' }), throne: t.room() },
    });
  })();
})();
