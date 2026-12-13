/* The three levels of the demo, written with a tiny builder. Coordinates are tiles (x right, y down, 16 rows tall).
   An entity's y is the tile row whose TOP edge it stands on (so y=12 stands on ground whose top row is 12). */
(function (L) {
'use strict';
const TI = L.TI = { EMPTY: 0, SOLID: 1, ONEWAY: 2, BRICK: 3, Q: 4, USED: 5, HIDDEN: 6, SPIKE: 7, PTL: 8, PTR: 9, PBL: 10, PBR: 11, CRUMBLE: 12, BRIDGE: 13, FAKE: 14 };
class LB {
  constructor(id, name, theme, w, o) {
    this.id = id; this.name = name; this.theme = theme; this.w = w; this.h = 16; this.g = new Uint8Array(w * 16); this.ents = []; this.cont = {}; this.zones = []; this.warps = [];
    Object.assign(this, o || {});
  }
  set(x, y, t) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y * this.w + x] = t; return this; }
  rect(x0, y0, x1, y1, t = 1) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, t); return this; }
  ground(x0, x1, top = 12) { return this.rect(x0, top, x1, 15, 1); }
  oneway(x, y, n, t = 2) { for (let i = 0; i < n; i++) this.set(x + i, y, t); return this; }
  q(x, y, c = 'coin') { this.set(x, y, TI.Q); this.cont[x + ',' + y] = c; return this; }
  brick(x, y, n = 1) { for (let i = 0; i < n; i++) this.set(x + i, y, TI.BRICK); return this; }
  hid(x, y, c = 'coin') { this.set(x, y, TI.HIDDEN); this.cont[x + ',' + y] = c; return this; }
  fake(x0, y0, x1, y1) { return this.rect(x0, y0, x1, y1, TI.FAKE); }
  spikes(x0, x1, y = 15) { for (let x = x0; x <= x1; x++) this.set(x, y, TI.SPIKE); return this; }
  crumble(x, y, n) { for (let i = 0; i < n; i++) this.set(x + i, y, TI.CRUMBLE); return this; }
  pipe(x, top, bottom = 15) { for (let y = top; y <= bottom; y++) { this.set(x, y, y === top ? TI.PTL : TI.PBL); this.set(x + 1, y, y === top ? TI.PTR : TI.PBR); } return this; }
  e(kind, x, y, o) { this.ents.push(Object.assign({ k: kind, x, y }, o || {})); return this; }
  coins(x, y, n, dx = 1) { for (let i = 0; i < n; i++) this.e('coin', x + i * dx + 0.5, y + 0.5); return this; }
  arc(x, y, n, h = 2) { for (let i = 0; i < n; i++) this.e('coin', x + i + 0.5, y + 0.5 - Math.sin(Math.PI * (i + 0.5) / n) * h); return this; }
  colc(x, y, n) { for (let i = 0; i < n; i++) this.e('coin', x + 0.5, y + i + 0.5); return this; }
  item(x, y, id) { return this.e('power', x + 0.5, y + 0.5, { id }); }
  petal(x, y, n) { return this.e('petal', x + 0.5, y + 0.5, { n }); }
  sign(x, y, text) { return this.e('sign', x + 0.5, y, { text }); }
  mp(x, y, w, o) { return this.e('mplat', x, y, Object.assign({ w }, o)); }
  warp(x, y, toX, toY, o) { return this.e('warp', x, y, Object.assign({ tx: toX, ty: toY }, o)); }
  zone(x0, x1, o) { this.zones.push(Object.assign({ x0, x1 }, o || {})); return this; }
}
L.LEVELS = [];

// ====================================================================================================== 1  SUNLIT MEADOW
(function () {
  const v = new LB(1, 'Sunlit Meadow', 'meadow', 252, { music: 'meadow', sub: 'WORLD 1-1', par: 150, intro: 'Lily sets out to find her big brother Jamie.' });
  v.start = { x: 3, y: 12 };
  v.ground(0, 33);
  v.sign(5, 12, 'ARROWS MOVE  -  A JUMPS');
  v.brick(10, 8); v.q(11, 8, 'coin'); v.q(12, 8, 'sunberry'); v.brick(13, 8);
  v.coins(17, 10, 4); v.e('chomplet', 22, 12); v.sign(24, 12, 'HOLD B TO RUN FASTER'); v.e('chomplet', 28, 12);
  v.rect(30, 11, 33, 11, 1); v.coins(25, 10, 3);
  v.arc(34, 9, 4, 2);                                        // pit 34-37
  v.ground(38, 75);
  v.e('snail', 44, 12); v.coins(42, 9, 5);
  v.q(46, 8, 'coin'); v.q(47, 8, 'heart'); v.q(48, 8, 'coin');
  v.e('bee', 53, 9, { range: 48 });
  v.rect(54, 11, 58, 11, 1); v.rect(56, 10, 57, 10, 1); v.coins(55, 8, 3);
  v.pipe(62, 10); v.pipe(69, 9); v.e('snap', 70, 9);
  v.e('chomplet', 65, 12); v.sign(60, 12, 'CAREFUL - SNAPVINES BITE!');
  v.oneway(77, 11, 2); v.coins(77, 9, 2);                    // pit 76-79
  v.ground(80, 127);
  v.sign(82, 12, 'BUMP ? BLOCKS FROM BELOW');
  v.brick(85, 8, 2); v.q(87, 8, 'ember'); v.brick(88, 8, 2); v.e('chomplet', 89, 12); v.e('chomplet', 91, 12);
  v.e('frog', 94, 12); v.coins(93, 9, 4);
  v.hid(99, 6, 'oneup');
  v.oneway(100, 9, 3); v.oneway(103, 6, 3); v.petal(104, 5, 0); v.coins(101, 7, 2);
  v.pipe(108, 10); v.warp(108, 10, 220, 12); v.coins(106, 8, 4); v.sign(105, 12, 'PIPES GO DOWN. PRESS DOWN ON ONE.');
  v.e('snail', 114, 12);
  v.e('checkpoint', 119, 12);
  v.q(122, 8, 'magnet'); v.e('bee', 124, 8, { range: 40 });
  v.mp(128, 11, 3, { dx: 48, speed: 0.7 }); v.coins(129, 8, 4);   // pit 128-133
  v.e('bee', 131, 7, { range: 36 });
  v.ground(134, 214);
  v.q(138, 8, 'coin'); v.q(139, 8, 'star'); v.q(140, 8, 'coin');
  for (let i = 0; i < 5; i++) v.e('chomplet', 143 + i * 2, 12);
  v.e('snail', 155, 12); v.coins(150, 9, 5);
  v.e('spring', 157, 12); v.oneway(160, 6, 4); v.oneway(166, 4, 3); v.oneway(171, 6, 3); v.petal(167, 3, 2); v.arc(158, 3, 5, 2); v.coins(161, 5, 3); v.coins(172, 5, 2);
  v.sign(155, 12, 'SPRINGS LAUNCH YOU SKYWARD');
  // hill with a secret room behind a fake wall
  v.rect(175, 11, 176, 11, 1); v.rect(177, 9, 184, 11, 1); v.rect(177, 10, 183, 11, 0); v.fake(177, 10, 177, 11);
  v.item(180, 11, 'springboots'); v.coins(179, 10, 4); v.coins(173, 11, 2);
  v.e('chomplet', 187, 12); v.q(189, 8, 'boomerang'); v.e('frog', 192, 12); v.e('bee', 195, 8, { range: 40 });
  v.rect(196, 11, 197, 11, 1); v.rect(198, 10, 199, 11, 1); v.rect(200, 9, 201, 11, 1); v.rect(202, 8, 203, 11, 1);
  v.e('goal', 207, 12);
  v.rect(212, 0, 216, 15, 1);
  // ---- bonus room: the coin cellar
  v.rect(217, 0, 251, 15, 1); v.rect(219, 5, 246, 11, 0); v.ground(217, 251, 12);
  v.pipe(237, 10, 11); v.warp(237, 10, 112, 12);
  for (let r = 0; r < 3; r++) v.coins(221, 7 + r * 2, 12);
  v.petal(243, 9, 1); v.e('chomplet', 230, 12);
  v.zone(0, 216); v.zone(217, 251, { theme: 'cave', bonus: true });
  L.LEVELS.push(v);
})();

// ====================================================================================================== 2  GLOWCAP CAVERNS
(function () {
  const v = new LB(2, 'Glowcap Caverns', 'cave', 250, { music: 'cave', sub: 'WORLD 1-2', dark: 0.74, par: 170, intro: 'Down the rabbit hole, the glowcaps burn.' });
  v.start = { x: 3, y: 12 };
  v.rect(0, 0, 249, 3, 1);                                   // the ceiling
  const shroom = (x, c) => v.e('shroom', x, 12, { c });
  // A: the lantern
  v.ground(0, 30); v.sign(5, 12, 'DARK AHEAD. TAKE THE LANTERN!');
  v.q(10, 8, 'lantern'); shroom(3, 1); shroom(14, 0); shroom(22, 1); v.coins(16, 9, 4); v.e('gloop', 18, 12); v.e('gloop', 26, 12);
  // B: low ceiling, bats, frost lily
  v.ground(31, 56); v.rect(31, 4, 56, 5, 1); v.e('bat', 36, 6, { hang: true }); v.e('bat', 45, 6, { hang: true }); shroom(34, 0); shroom(50, 1);
  v.q(40, 9, 'coin'); v.q(41, 9, 'frost'); v.q(42, 9, 'coin'); v.sign(38, 12, 'FROST LILY FREEZES FOES INTO ICE');
  // C: spike strip, spikebacks
  v.ground(57, 80); v.spikes(58, 61, 11); v.oneway(59, 9, 2); v.coins(58, 8, 4);
  v.e('spiky', 66, 12); v.e('gloop', 69, 12); shroom(64, 1); v.e('spiky', 72, 12); shroom(70, 0);
  v.e('checkpoint', 75, 12); v.sign(77, 12, 'GECKO GLOVES AHEAD. WALLS ARE STAIRS NOW!');
  v.item(80, 11, 'gloves');
  // D: the wall-jump chimney
  v.ground(81, 123); v.rect(81, 0, 123, 0, 1);
  v.rect(89, 5, 90, 9, 1); v.rect(94, 3, 95, 11, 1);         // pillars: left floats (open at the foot), right is solid
  v.petal(92, 2, 0); v.coins(92, 4, 3); v.coins(88, 4, 1); shroom(85, 0); shroom(98, 1);
  v.e('gloop', 100, 12); v.q(104, 8, 'tonic'); v.sign(102, 12, 'TINY TONIC. SHRINK TO SQUEEZE THROUGH.'); v.coins(106, 9, 3);
  // E: a hill with a one-tile tunnel through it
  v.oneway(108, 10, 4); v.rect(112, 9, 123, 11, 1); v.rect(112, 11, 122, 11, 0); v.petal(122, 11, 1); v.coins(113, 11, 8); v.sign(110, 12, 'A TINY DOOR...');
  v.coins(114, 8, 8);
  // F: crumbling bridge and the hourglass
  v.ground(124, 139); v.q(128, 8, 'hourglass'); v.e('spiky', 132, 12); v.e('spiky', 136, 12); shroom(126, 1); shroom(137, 0);
  v.crumble(140, 12, 4); v.crumble(145, 11, 3); v.crumble(150, 12, 3); v.crumble(155, 11, 3); v.coins(141, 9, 3); v.coins(146, 8, 3); v.coins(151, 9, 3); v.coins(156, 8, 3);
  v.e('bat', 148, 6); v.e('bat', 153, 7);
  v.ground(159, 170); v.e('checkpoint', 161, 12); shroom(164, 1); v.q(166, 8, 'bubble'); v.q(167, 8, 'feather');
  // G: the frost-bee chasm (steppers), or ride the platform
  v.rect(168, 0, 186, 1, 1); v.mp(171, 11, 3, { dx: 112, speed: 0.5 });
  v.e('bee', 175.5, 10.5, { range: 4 }); v.e('bee', 178.5, 7.5, { range: 4 }); v.e('bee', 177, 4.5, { range: 4 }); v.petal(178, 2, 2);
  v.coins(173, 7, 3); v.coins(181, 7, 3);
  v.ground(184, 215); v.e('spiky', 189, 12); v.e('gloop', 192, 12); shroom(187, 0); v.e('spiky', 196, 12); v.spikes(199, 201, 11); v.oneway(199, 9, 3); v.coins(199, 8, 3);
  v.hid(204, 8, 'clover'); v.e('gloop', 207, 12); shroom(206, 1); v.e('checkpoint', 209, 12); v.e('bat', 212, 6, { hang: true });
  // H: the hidden cellar under a fake floor
  v.ground(216, 240); v.rect(218, 13, 227, 14, 0); v.fake(222, 12, 223, 12); v.coins(219, 14, 8); v.item(226, 14, 'heart'); v.coins(220, 11, 2); shroom(214, 0);
  v.e('gloop', 230, 12); shroom(232, 1); v.e('goal', 236, 12);
  v.rect(241, 0, 249, 15, 1);
  v.zone(0, 249);
  L.LEVELS.push(v);
})();

// ====================================================================================================== 3  SKYREACH CITADEL
(function () {
  const v = new LB(3, 'Skyreach Citadel', 'citadel', 262, { music: 'citadel', sub: 'WORLD 1-3', par: 190, intro: 'Queen Noctua keeps Jamie, her big brother, at the top of the sky.' });
  v.start = { x: 3, y: 12 };
  v.ground(0, 26);
  v.sign(5, 12, 'THE CITADEL! BEWARE CANNONS.');
  v.q(11, 8, 'wings'); v.coins(8, 10, 4); v.e('chomplet', 16, 12); v.q(18, 8, 'coin'); v.e('cannon', 24, 12, { dir: -1 }); v.e('checkpoint', 21, 12); v.sign(13, 12, 'WINGS: JUMP AGAIN IN MID-AIR');
  // B: crumbling causeway
  v.crumble(28, 12, 3); v.crumble(33, 12, 3); v.crumble(38, 11, 3); v.crumble(43, 12, 3);
  v.e('wisp', 36, 9); v.coins(29, 9, 3); v.coins(34, 9, 2); v.coins(39, 8, 3); v.e('bee', 41, 6, { range: 30 });
  // C: checkpoint, bomb, the slammer corridor
  v.ground(49, 80); v.e('checkpoint', 51, 12); v.q(55, 8, 'bomb'); v.q(56, 8, 'coin'); v.brick(57, 8, 2); v.sign(53, 12, 'BOMB POP: B THROWS. BRICKS BEWARE.');
  v.rect(61, 4, 79, 5, 1); v.e('slammer', 63, 6); v.e('slammer', 69, 6); v.e('slammer', 75, 6);
  v.coins(64, 10, 4); v.coins(70, 10, 4); v.coins(76, 10, 3);
  v.q(81, 8, 'wings'); v.oneway(83, 5, 4); v.petal(84, 3, 0); v.coins(83, 3, 3);
  // D: iron boots and the spike walk
  v.ground(81, 112); v.q(88, 8, 'ironboots'); v.e('wisp', 94, 9); v.sign(90, 12, 'IRON BOOTS: DOWN IN THE AIR POUNDS. SPIKES? NO PROBLEM.');
  v.spikes(100, 110, 11); v.oneway(103, 9, 2); v.oneway(107, 9, 2); v.coins(100, 10, 11); v.e('cannon', 112, 12, { dir: -1 });
  // E: brick floor over a vault
  v.ground(113, 140); v.rect(116, 12, 125, 12, TI.BRICK); v.rect(117, 13, 124, 14, 0); v.petal(120, 14, 1); v.coins(117, 14, 3); v.coins(122, 14, 3);
  v.sign(114, 12, 'STOMP THE FLOOR WITH IRON BOOTS...');
  v.e('chomplet', 130, 12); v.e('chomplet', 133, 12); v.e('bee', 136, 8, { range: 40 }); v.e('checkpoint', 138, 12);
  v.q(141, 8, 'sneakers'); v.q(142, 8, 'coin');
  // F: the long crumbling sprint
  v.ground(141, 144); v.crumble(145, 12, 5); v.crumble(152, 12, 5); v.crumble(159, 12, 5); v.coins(147, 10, 5); v.coins(154, 10, 5); v.coins(161, 10, 5); v.e('bee', 157, 7, { range: 24 });
  v.ground(165, 186); v.e('cannon', 166, 12, { dir: -1 });
  v.q(170, 8, 'clover'); v.q(171, 8, 'heart'); v.e('wisp', 175, 8); v.rect(178, 4, 184, 5, 1); v.e('slammer', 180, 6); v.coins(176, 10, 3); v.sign(185, 12, 'THE QUEEN WAITS BEYOND');
  v.ground(187, 205); v.e('checkpoint', 188, 12); v.e('chomplet', 192, 12); v.q(195, 8, 'bubble'); v.q(198, 8, 'oneup'); v.q(197, 8, 'coin');
  // G: the throne arena
  v.ground(206, 250); v.rect(206, 0, 250, 1, 1); v.rect(251, 0, 258, 15, 1);
  v.e('bossgate', 207, 12); v.e('boss', 235, 12); v.e('captive', 247, 12);
  v.oneway(214, 8, 3); v.oneway(226, 8, 3); v.oneway(238, 8, 3);
  v.q(210, 9, 'heart'); v.q(242, 9, 'heart');
  v.zone(0, 205); v.zone(206, 252);
  L.LEVELS.push(v);
})();
})(window.LILY = window.LILY || {});
