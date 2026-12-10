'use strict';
/* World map: one big hand-composed overworld (painted once into a cached canvas) with
   animated life on top. 45 stage nodes in 8 regions; Jamie walks, sails and flies between them.
   Layout notes and node coordinates: docs/roster/map.md */
(() => {
  const ui = J.ui, F = J.font, A = J.art;
  const text = ui.text;
  const OUT = '#2a1631';
  const MW = 2040, MH = 1000;

  // ---------- small maths ----------
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const hash = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let seed = 7;
  const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  // where the sea ends and the sky of Starfall Reach begins (the far north-east horizon)
  const edgeY = (x) => 226 * sstep(900, 1210, x) - 12 + Math.sin(x / 41) * 5;

  // ---------- biomes: [dark, mid, light] ground, beach rim, cliff ramp, cliff height, trail ----------
  const BIO = {
    grass: { c: ['#2f8a3c', '#56b848', '#92e060'], rim: '#f4dc9c', cl: ['#d8a870', '#a87850', '#6e4838'], ch: 6, tr: '#e8d48c' },
    forest: { c: ['#1f6a40', '#2f8a44', '#58b050'], rim: '#d8cc8c', cl: ['#c09868', '#96704c', '#604034'], ch: 6, tr: '#c8b878' },
    rock: { c: ['#5a4a88', '#7c6cac', '#a898d0'], rim: '#c8b8e8', cl: ['#9a8ac0', '#6a5a98', '#40306a'], ch: 8, tr: '#c8b8e0' },
    sand: { c: ['#d09a50', '#ecc070', '#fde4a0'], rim: '#fff4c8', cl: ['#e8c080', '#c09058', '#8a6040'], ch: 3, tr: '#fff0c0' },
    stone: { c: ['#6a6a8c', '#8c8cac', '#b4b4d0'], rim: '#c8c8e0', cl: ['#a0a0c0', '#70709a', '#44446a'], ch: 9, tr: '#c8c0b0' },
    snow: { c: ['#a8c0ec', '#dce8fc', '#ffffff'], rim: '#ffffff', cl: ['#c8d8f8', '#88a0d8', '#5868a8'], ch: 7, tr: '#b8c8ec' },
    hills: { c: ['#2a8050', '#48a858', '#80cc68'], rim: '#e8d8a0', cl: ['#c8a070', '#987050', '#604438'], ch: 6, tr: '#e0cc8c' },
    works: { c: ['#6a4c44', '#8c6a58', '#b08c70'], rim: '#c8a888', cl: ['#a88468', '#7a5a4c', '#4a3438'], ch: 7, tr: '#b8a090' },
    lava: { c: ['#3a1c28', '#5a2a30', '#7e3c38'], rim: '#8a4a40', cl: ['#7a3a38', '#4e2430', '#2c1424'], ch: 9, tr: '#8e5040' },
    jungle: { c: ['#126a48', '#1e9450', '#52c458'], rim: '#f0e098', cl: ['#b89860', '#86683c', '#503c30'], ch: 6, tr: '#c8b070' },
    swamp: { c: ['#2a5a50', '#44785a', '#709c60'], rim: '#8cac70', cl: ['#7a8458', '#566044', '#343c38'], ch: 3, tr: '#8a8a5c' },
    highland: { c: ['#1c7858', '#34a068', '#70cc78'], rim: '#c8e0a0', cl: ['#a8a888', '#74786c', '#444a54'], ch: 11, tr: '#c8c890' },
    spook: { c: ['#3c3a5c', '#585878', '#7a7c94'], rim: '#8c8ca8', cl: ['#7c7698', '#544c74', '#30284c'], ch: 7, tr: '#8a8498' },
    patch: { c: ['#4a4a3c', '#6e6c48', '#98945c'], rim: '#a8a070', cl: ['#8a7c68', '#5c5050', '#342c40'], ch: 6, tr: '#a89c70' },
    candy: { c: ['#e878b0', '#f8a8cc', '#ffd4e4'], rim: '#fff0f4', cl: ['#f8c8d8', '#d080b0', '#8a4888'], ch: 6, tr: '#fff0f4' },
    choco: { c: ['#6a3c30', '#8e5438', '#b87848'], rim: '#e8c8a0', cl: ['#a86c44', '#74442e', '#44242a'], ch: 6, tr: '#e8c8a0' },
    mint: { c: ['#58c8a8', '#8ce8c4', '#d0fce4'], rim: '#fff8f0', cl: ['#c0f0dc', '#68b8a8', '#387888'], ch: 6, tr: '#fff8f0' },
    coral: { c: ['#e0a878', '#f4cc98', '#fff0c8'], rim: '#fff8e0', cl: ['#f0b8a0', '#d07888', '#8a4870'], ch: 2, tr: '#fff8e0' },
    storm: { c: ['#34405e', '#4c5c7c', '#7484a0'], rim: '#8494b0', cl: ['#64748e', '#3c4866', '#1e2440'], ch: 14, tr: '#8494b0' },
    ash: { c: ['#4a4450', '#6a626c', '#8c848c'], rim: '#9a9098', cl: ['#7a707c', '#4c4458', '#281e38'], ch: 8, tr: '#9a9098' },
    bone: { c: ['#7c6c74', '#a89890', '#d4c8b0'], rim: '#e4dcc8', cl: ['#b0a090', '#74646c', '#3c2e44'], ch: 8, tr: '#e4dcc8' },
    obsid: { c: ['#241a3c', '#3a2a58', '#584078'], rim: '#6a4c8c', cl: ['#4a3468', '#2c1e48', '#160e2c'], ch: 10, tr: '#7a5c9c' },
  };
  const BIOK = Object.keys(BIO);
  BIOK.forEach((k, i) => { BIO[k].id = i; BIO[k].key = k; BIO[k].out = J.mixHex(BIO[k].c[0], OUT, 0.55); });

  // ---------- geography: land blobs (x, y, rx, ry, biome, roughness) ----------
  const LANDS = [], LAKES = [];
  const land = (x, y, rx, ry, b, rough = 1) => LANDS.push([x, y, rx, ry, BIO[b].id, rough]);
  const lake = (x, y, rx, ry) => LAKES.push([x, y, rx, ry]);
  // W1 Sunny Isles (south-west archipelago)
  land(440, 882, 112, 60, 'grass'); land(345, 842, 84, 54, 'forest'); land(500, 846, 60, 40, 'grass');
  land(186, 906, 60, 42, 'rock'); land(104, 782, 64, 44, 'sand'); land(118, 668, 52, 36, 'stone');
  land(585, 742, 38, 24, 'grass'); land(300, 728, 24, 15, 'sand', 0.6); land(545, 950, 30, 16, 'sand', 0.6); land(36, 925, 26, 18, 'grass', 0.6);
  // W2 Wild Frontier (north-west mainland + volcano island)
  land(190, 250, 140, 110, 'snow'); land(310, 190, 120, 72, 'snow'); land(110, 340, 70, 80, 'snow');
  land(330, 370, 180, 110, 'hills'); land(200, 420, 120, 86, 'hills'); land(455, 262, 115, 78, 'hills');
  land(215, 505, 125, 50, 'sand'); land(515, 372, 112, 92, 'works'); land(560, 300, 60, 50, 'works');
  land(702, 500, 62, 50, 'lava'); land(60, 140, 30, 18, 'snow', 0.6); land(640, 180, 28, 16, 'hills', 0.6);
  lake(262, 548, 46, 26); lake(318, 300, 30, 14);
  // W3 Whispering Wilds (southern jungle continent)
  land(800, 722, 96, 72, 'jungle'); land(900, 812, 112, 80, 'swamp'); land(1040, 866, 112, 82, 'jungle');
  land(1094, 748, 84, 72, 'highland'); land(965, 676, 96, 56, 'jungle'); land(748, 612, 32, 20, 'sand', 0.6);
  land(770, 900, 36, 24, 'swamp', 0.7); lake(900, 848, 26, 12); lake(858, 800, 16, 8); lake(1030, 800, 24, 11);
  // W4 Spookmoor (grey northern isle)
  land(1056, 446, 84, 60, 'patch'); land(938, 420, 112, 82, 'spook'); land(842, 372, 82, 92, 'spook');
  land(985, 322, 116, 60, 'spook'); land(1098, 336, 46, 40, 'spook'); land(770, 250, 24, 14, 'spook', 0.6);
  lake(900, 372, 22, 12);
  // W5 Sugarspire (pink candy island)
  land(1288, 412, 78, 62, 'candy'); land(1352, 504, 94, 72, 'choco'); land(1462, 548, 92, 56, 'mint');
  land(1512, 444, 62, 72, 'candy'); land(1412, 392, 76, 52, 'mint'); land(1250, 560, 26, 16, 'candy', 0.6);
  // W7 Abyssal Coast (reefs and rocks in the south-east)
  land(1560, 712, 50, 30, 'coral'); land(1442, 778, 44, 24, 'sand', 0.7); land(1300, 834, 68, 58, 'storm');
  land(1586, 884, 54, 40, 'storm'); land(1692, 828, 26, 20, 'ash', 0.6); land(1494, 700, 22, 12, 'coral', 0.6);
  land(1620, 760, 20, 11, 'coral', 0.6); land(1240, 940, 22, 12, 'storm', 0.6); land(1380, 720, 18, 10, 'coral', 0.6);
  // W8 Velscour's Dominion (the dark continent in the far east)
  land(1782, 664, 92, 72, 'ash'); land(1892, 584, 86, 84, 'bone'); land(1800, 486, 92, 72, 'obsid');
  land(1904, 402, 76, 72, 'ash'); land(1826, 330, 96, 62, 'obsid'); land(1960, 700, 50, 40, 'ash');
  land(1700, 560, 20, 12, 'obsid', 0.6); land(1990, 300, 40, 30, 'obsid');
  // rivers: control points (source first), width at the source and at the mouth, palette
  const RIVERS = [
    { p: [[236, 300], [262, 352], [300, 410], [292, 470], [262, 520]], w: [2, 5], k: 0 },        // Wild Frontier: snowmelt to the southern lake
    { p: [[1118, 744], [1076, 772], [1040, 790]], w: [3, 5], k: 0 },                            // Thunder Falls run-off
    { p: [[930, 842], [960, 880], [990, 930]], w: [3, 5], k: 0 },                              // Murkmire to the sea
    { p: [[1386, 452], [1360, 492], [1372, 540], [1350, 590]], w: [3, 7], k: 1 },               // the Chocolate River
    { p: [[1834, 552], [1808, 594], [1774, 622], [1738, 648], [1720, 690], [1700, 736]], w: [3, 7], k: 2 }, // Ashen lava flow
  ];
  const RIVPAL = [['#2a5aa8', '#4a90dc', '#8ed0f8', '#e0f4ff'], ['#4a2018', '#6e3622', '#9a5a34', '#d09060'], ['#8a1a18', '#e04a1a', '#ffa030', '#fff0a0']];

  // sea moods: [deepest, deep, shallow, shore, foam]
  const MOODS = [
    { c: ['#234e9c', '#2a5aa8', '#3a78c8', '#62a8e4', '#e0f4ff'] },
    { x: 320, y: 820, r: 380, c: ['#2060a8', '#2670b8', '#38a0d0', '#78d8e8', '#f0fcff'] },   // sunny isles: turquoise
    { x: 250, y: 230, r: 330, c: ['#2c4c94', '#3860a8', '#5888cc', '#a4ccf0', '#ffffff'] },   // frozen north
    { x: 940, y: 790, r: 290, c: ['#145878', '#1c6c88', '#2c94a0', '#66ccb4', '#e8fff0'] },   // jungle teal
    { x: 950, y: 380, r: 270, c: ['#222c58', '#2a3868', '#3c5484', '#6280a4', '#c8d8e8'] },   // spookmoor murk
    { x: 1400, y: 470, r: 250, c: ['#4848b0', '#5858c4', '#8078e0', '#c0a4f4', '#fff0ff'] },  // sugar lilac
    { x: 1450, y: 830, r: 300, c: ['#12305e', '#183c70', '#22628c', '#3aa0a8', '#d0fff0'] },  // abyssal
    { x: 1870, y: 500, r: 310, c: ['#1c1238', '#281844', '#48205c', '#883068', '#ffc8b0'] },  // dominion wine
  ];
  const SKY = ['#ffd4b0', '#f09cb4', '#b068b8', '#6a44a8', '#3a2878', '#1e1448', '#120c30'];

  // ---------- stages: node positions and the routes between them ----------
  // key: L<level> or S<shooter>; routes are lists of legs [mode, ...waypoints]; the last leg ends on the next node
  const POS = {
    L1: [470, 892], L2: [345, 838], L3: [190, 908], L4: [104, 780], L5: [120, 672],
    L6: [204, 268], L7: [212, 500], L8: [392, 152], L9: [522, 368], L10: [704, 498], S1: [748, 612],
    L11: [792, 716], L12: [884, 818], L13: [1008, 912], L14: [1100, 762], L15: [968, 676], S2: [1056, 636],
    L16: [1066, 456], L17: [952, 444], L18: [838, 424], L19: [852, 312], L20: [988, 308], S3: [1100, 328],
    L21: [1272, 408], L22: [1346, 508], L23: [1462, 556], L24: [1520, 452], L25: [1416, 388],
    L26: [1290, 142], L27: [1422, 72], L28: [1552, 138], L29: [1682, 66], L30: [1806, 128], S4: [1648, 196],
    L31: [1560, 708], L32: [1442, 776], L33: [1300, 846], L34: [1428, 916], L35: [1588, 888], S5: [1692, 828],
    L36: [1768, 684], L37: [1896, 612], L38: [1792, 492], L39: [1908, 404], L40: [1818, 318],
  };
  const ROUTE = {
    L1: [['walk', [410, 868]]],
    L2: [['walk', [290, 866], [248, 888]]],
    L3: [['walk', [158, 878]], ['boat', [140, 850]], ['walk', [132, 818]]],
    L4: [['walk', [92, 744], [112, 712]]],
    L5: [['walk', [92, 650]], ['boat', [40, 590], [30, 440], [42, 330]], ['walk', [70, 292], [130, 280]]],
    L6: [['walk', [150, 330], [176, 420]]],
    L7: [['walk', [290, 462], [352, 372], [336, 262]], ['sky', [350, 196]]],
    L8: [['sky', [440, 176]], ['walk', [468, 240], [500, 304]]],
    L9: [['walk', [572, 420], [640, 468]]],
    L10: [['walk', [716, 536]], ['boat', [734, 572]], ['walk']],
    S1: [['plane', [700, 640], [730, 700]]],
    L11: [['walk', [830, 772]]],
    L12: [['walk', [940, 866]]],
    L13: [['walk', [1060, 880], [1110, 820]]],
    L14: [['walk', [1050, 720]]],
    L15: [['walk', [1016, 650]]],
    S2: [['sub', [1110, 590], [1098, 530]], ['walk', [1078, 492]]],
    L16: [['walk', [1010, 470]]],
    L17: [['walk', [894, 446]]],
    L18: [['walk', [808, 372]]],
    L19: [['walk', [918, 296]]],
    L20: [['walk', [1050, 306]]],
    S3: [['broom', [1160, 300], [1220, 360]]],
    L21: [['walk', [1296, 462]]],
    L22: [['walk', [1400, 550]]],
    L23: [['walk', [1516, 520]]],
    L24: [['walk', [1480, 404]]],
    L25: [['cannon', [1380, 270], [1320, 190]]],
    L26: [['star', [1350, 90]]],
    L27: [['star', [1490, 90]]],
    L28: [['star', [1612, 86]]],
    L29: [['star', [1750, 76]]],
    L30: [['star', [1740, 176]]],
    S4: [['rocket', [1626, 320], [1616, 520], [1600, 650]]],
    L31: [['walk', [1530, 722]], ['boat', [1490, 752]], ['walk']],
    L32: [['walk', [1414, 790]], ['boat', [1372, 818]], ['walk', [1340, 838]]],
    L33: [['walk', [1330, 872]], ['sky', [1372, 900]]],
    L34: [['sky', [1500, 880]], ['walk', [1556, 896]]],
    L35: [['walk', [1624, 880]], ['boat', [1656, 856]], ['walk']],
    S5: [['dragon', [1700, 760], [1730, 710]]],
    L36: [['walk', [1830, 668]]],
    L37: [['walk', [1880, 540], [1830, 510]]],
    L38: [['walk', [1840, 440]]],
    L39: [['walk', [1900, 350], [1862, 330]]],
  };
  // names and themes for levels whose definitions are not loaded yet
  const FALLBACK = {
    11: ['Tanglevine Jungle', 'jungle'], 12: ['Murkmire Swamp', 'swamp'], 13: ['Sunken Temple', 'temple'], 14: ['Thunder Falls', 'falls'], 15: ['Canopy Crown', 'canopy'],
    16: ['Pumpkin Hollow', 'pumpkin'], 17: ['Gravestone Grove', 'graveyard'], 18: ['Haunted Manor', 'manor'], 19: ['Clocktower Climb', 'clocktower'], 20: ['Phantom Opera', 'opera'],
    21: ['Gumdrop Hills', 'gumdrop'], 22: ['Chocolate River', 'choco'], 23: ['Toybox Town', 'toybox'], 24: ['Carnival Coaster', 'carnival'], 25: ['Big Top', 'bigtop'],
    26: ['Moonlit Dunes', 'moon'], 27: ['Comet Canyon', 'comet'], 28: ['Orbital Station', 'station'], 29: ['Nebula Gardens', 'nebula'], 30: ['Mothership Core', 'mothership'],
    31: ['Coral Catacombs', 'coral'], 32: ['Shipwreck Shoals', 'wreck'], 33: ['Stormbreak Cliffs', 'storm'], 34: ["Titan's Spine", 'ruins'], 35: ["Leviathan's Lair", 'lair'],
    36: ['Ashen Wastes', 'ashen'], 37: ['Bonefield Bridge', 'bone'], 38: ['Obsidian Labyrinth', 'obsidian'], 39: ['Gauntlet of Echoes', 'echo'], 40: ['Throne of Velscour', 'throne'],
  };
  const SHMUP_TAG = ['TAKE TO THE SKIES!', 'DOWN INTO THE DEEP!', 'A HAUNTED NIGHT RIDE!', 'DODGE THE ASTEROIDS!', 'RIDE THE DRAGON!'];
  const VEHICLE = ['plane', 'sub', 'broom', 'rocket', 'dragon'];
  const WORLD_COL = ['#9be466', '#a8d8ff', '#52e0a0', '#c8a8f0', '#ffa8d0', '#a8b8ff', '#5ad8d8', '#ff6a5a'];
  const WORLD_SUB = ['SUNSHINE AND SEA BREEZE', 'SNOW, STEAM AND FIRE', 'DEEP GREEN AND DRIPPING', 'WHERE IT IS ALWAYS MIDNIGHT', 'SWEET TOOTH PARADISE', 'ABOVE THE CLOUDS, AMONG THE STARS', 'WRECKS, REEFS AND RAIN', 'THE DEMON LORD IS WAITING'];

  const NODES = []; // 1-based, parallel to J.STAGES
  const SEGS = [];  // SEGS[i] joins node i to node i+1
  const keyOf = (s) => (s.kind === 'level' ? 'L' : 'S') + s.n;
  const WATER_MODES = { boat: 1, sub: 1 };
  const AIR_MODES = { plane: 1, broom: 1, cannon: 1, rocket: 1, dragon: 1, star: 1, sky: 1 };
  const DOT_GAP = { walk: 6, boat: 7 };
  function buildGraph() {
    J.STAGES.forEach((s) => { const p = POS[keyOf(s)]; NODES[s.index] = { x: p[0], y: p[1], st: s, key: keyOf(s), i: s.index }; });
    const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    for (let i = 1; i < J.STAGES.length; i++) {
      const a = NODES[i], b = NODES[i + 1], legs = ROUTE[a.key] || [['walk']];
      // control points of the whole route, each tagged with the mode of the leg that arrives at it
      const cp = [{ x: a.x, y: a.y, m: legs[0][0] }];
      legs.forEach((leg, li) => {
        for (let k = 1; k < leg.length; k++) cp.push({ x: leg[k][0], y: leg[k][1], m: leg[0] });
        if (li === legs.length - 1) cp.push({ x: b.x, y: b.y, m: leg[0] });
      });
      const pts = [], len = [];
      for (let k = 0; k < cp.length - 1; k++) {
        const p0 = cp[Math.max(0, k - 1)], p1 = cp[k], p2 = cp[k + 1], p3 = cp[Math.min(cp.length - 1, k + 2)];
        const n = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 2));
        for (let q = 0; q < n; q++) { const t = q / n; pts.push({ x: cr(p0.x, p1.x, p2.x, p3.x, t), y: cr(p0.y, p1.y, p2.y, p3.y, t), m: p2.m }); }
      }
      pts.push({ x: b.x, y: b.y, m: cp[cp.length - 1].m });
      // walking and sailing follow the coastline: on the sea Jamie sails, on land he walks; tiny gaps are bridged
      if (T) {
        const surf = (m) => m === 'walk' || m === 'boat';
        pts.forEach((p) => { if (surf(p.m)) { const t = T[Math.round(p.y) * MW + Math.round(p.x)]; p.m = t === 0 || t === 3 ? 'boat' : 'walk'; p.wet = t === 0 || t === 3 || t === 5; } });
        for (let pass = 0; pass < 2; pass++) {
          for (let k = 0; k < pts.length;) {
            let e = k; while (e + 1 < pts.length && pts[e + 1].m === pts[k].m) e++;
            const runLen = Math.hypot(pts[e].x - pts[k].x, pts[e].y - pts[k].y), prev = pts[k - 1], next = pts[e + 1];
            if (prev && next && prev.m === next.m && surf(pts[k].m) && surf(prev.m) && runLen < (pts[k].m === 'boat' ? 12 : 8)) for (let q = k; q <= e; q++) pts[q].m = prev.m;
            k = e + 1;
          }
        }
        pts.forEach((p) => { p.bridge = p.m === 'walk' && p.wet; });
      }
      let L = 0; pts.forEach((p, k) => { if (k) L += Math.hypot(p.x - pts[k - 1].x, p.y - pts[k - 1].y); len.push(L); });
      // junctions between legs (docks, launch pads) and the extent of each leg (for take-off / landing heights)
      const joints = []; for (let k = 1; k < pts.length; k++) if (pts[k].m !== pts[k - 1].m) joints.push({ x: pts[k - 1].x, y: pts[k - 1].y, a: pts[k - 1].m, b: pts[k].m, k });
      let k0 = 0;
      for (let k = 1; k <= pts.length; k++) {
        if (k === pts.length || pts[k].m !== pts[k0].m) { for (let q = k0; q < k; q++) { pts[q].la = len[Math.max(0, k0 - 1)]; pts[q].lb = len[k - 1]; } k0 = k; }
      }
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach((p) => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
      // dots along the way, spaced by arc length
      const dots = []; let next = 3;
      for (let k = 1; k < pts.length; k++) {
        while (next <= len[k] && next < L - 3) {
          const f = (next - len[k - 1]) / Math.max(1e-6, len[k] - len[k - 1]);
          const m = pts[k].m;
          dots.push({ x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f, y: pts[k - 1].y + (pts[k].y - pts[k - 1].y) * f, s: next, m });
          next += DOT_GAP[m] || 8;
        }
      }
      SEGS[i] = { i, pts, len, total: L, joints, dots, box: [x0 - 30, y0 - 40, x1 + 30, y1 + 20] };
    }
    // which d-pad directions lead forward / back from each node
    const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }, OPP = { left: 'right', right: 'left', up: 'down', down: 'up' };
    const heading = (seg, fromEnd) => { const p = seg.pts, n = p.length - 1, k = Math.min(n, 12); const a = fromEnd ? p[n] : p[0], b = fromEnd ? p[n - k] : p[k]; const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return [(b.x - a.x) / d, (b.y - a.y) / d]; };
    for (let i = 1; i <= J.STAGES.length; i++) {
      const f = SEGS[i] ? heading(SEGS[i], false) : null, bk = SEGS[i - 1] ? heading(SEGS[i - 1], true) : null;
      const map = {}, dom = (v) => (Math.abs(v[0]) >= Math.abs(v[1]) ? (v[0] < 0 ? 'left' : 'right') : (v[1] < 0 ? 'up' : 'down'));
      for (const d in DIRS) {
        const df = f ? f[0] * DIRS[d][0] + f[1] * DIRS[d][1] : -9, db = bk ? bk[0] * DIRS[d][0] + bk[1] * DIRS[d][1] : -9;
        if (Math.max(df, db) > 0.3) map[d] = df >= db ? 1 : -1;
      }
      if (f && !Object.values(map).includes(1)) map[dom(f)] = 1;
      if (bk && !Object.values(map).includes(-1)) { let d = dom(bk); if (map[d] === 1) d = OPP[dom(f)]; map[d] = -1; }
      NODES[i].dirs = map;
    }
  }
  // point on a segment at arc length s
  const segAt = (seg, s, out) => {
    const len = seg.len, pts = seg.pts;
    s = clamp(s, 0, seg.total);
    let lo = 0, hi = len.length - 1;
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (len[mid] <= s) lo = mid; else hi = mid; }
    const a = pts[lo], b = pts[hi], f = (s - len[lo]) / Math.max(1e-6, len[hi] - len[lo]);
    out.x = a.x + (b.x - a.x) * f; out.y = a.y + (b.y - a.y) * f; out.m = b.m; out.la = b.la; out.lb = b.lb; out.dx = b.x - a.x; out.dy = b.y - a.y;
    return out;
  };

  // ---------- drawing primitives (shared by the one-off world painting and the per-frame overlays) ----------
  let g = null, ox = 0, oy = 0, COVER = null; // paint target, its offset in map space, and the "not open water" mask while painting the world
  const cover = (x, y, w, h) => {
    if (!COVER) return;
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0), x1 = Math.min(MW, (x | 0) + w), y1 = Math.min(MH, (y | 0) + h);
    for (let yy = y0; yy < y1; yy++) COVER.fill(1, yy * MW + x0, yy * MW + Math.max(x0, x1));
  };
  const R = (c, x, y, w, h) => { x = Math.round(x); y = Math.round(y); g.fillStyle = c; g.fillRect(x - ox, y - oy, w, h); if (COVER) cover(x, y, w, h); };
  const P = (c, x, y) => R(c, x, y, 1, 1);
  const ell = (cx, cy, rx, ry, c) => { cx = Math.round(cx); cy = Math.round(cy); for (let dy = -ry; dy <= ry; dy++) { const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry || 1))) + 0.35); R(c, cx - hw, cy + dy, hw * 2 + 1, 1); } };
  // ellipse outline (pixel exact), for rings and halos
  const ring = (cx, cy, rx, ry, c) => {
    cx = Math.round(cx); cy = Math.round(cy); let px = -1;
    for (let dy = -ry; dy <= 0; dy++) {
      const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry || 1))) + 0.35);
      const w = px < 0 ? 1 : Math.max(1, hw - px);
      R(c, cx - hw, cy + dy, w, 1); R(c, cx + hw - w + 1, cy + dy, w, 1);
      if (dy) { R(c, cx - hw, cy - dy, w, 1); R(c, cx + hw - w + 1, cy - dy, w, 1); }
      px = hw;
    }
  };
  // shaded ball lit from the upper left: p = [dark, mid, light]
  const ball = (cx, cy, rx, ry, p, out = OUT) => {
    ell(cx, cy, rx + 1, ry + 1, out); ell(cx, cy, rx, ry, p[0]);
    if (rx > 1 && ry > 1) ell(cx - 1, cy - 1, rx - 1, ry - 1, p[1]);
    if (rx > 2 && ry > 2) ell(cx - Math.ceil(rx * 0.35), cy - Math.ceil(ry * 0.4), Math.max(1, Math.floor(rx * 0.45)), Math.max(1, Math.floor(ry * 0.4)), p[2]);
  };
  // outlined triangle, base centre (cx, by): lit left half, shaded right half
  const tri = (cx, by, w, h, lit, shade, out = OUT) => {
    for (let k = 0; k < h; k++) { const hw = Math.round(((k + 1) / h) * w / 2); R(out, cx - hw - 1, by - h + k, hw * 2 + 3, 1); }
    R(out, cx - Math.round(w / 2) - 1, by, Math.round(w / 2) * 2 + 3, 1);
    for (let k = 0; k < h; k++) { const hw = Math.round(((k + 1) / h) * w / 2) - 1; if (hw < 0) continue; R(lit, cx - hw, by - h + k + 1, hw + 1, 1); if (hw > 0) R(shade, cx + 1, by - h + k + 1, hw, 1); }
  };
  // outlined box with a lit left edge and a shaded right edge: p = [dark, mid, light]
  const box = (x, y, w, h, p, out = OUT) => { R(out, x - 1, y - 1, w + 2, h + 2); R(p[1], x, y, w, h); const e = Math.max(1, Math.round(w * 0.25)); R(p[2], x, y, e, h); R(p[0], x + w - e, y, e, h); };
  // dithered ground shadow
  const shadow = (cx, cy, rx, ry, c = '#1a0e30') => { cx = Math.round(cx); cy = Math.round(cy); for (let dy = -ry; dy <= ry; dy++) { const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry || 1)))); for (let dx = -hw; dx <= hw; dx++) if (((cx + dx + cy + dy) & 1) === 0) R(c, cx + dx, cy + dy, 1, 1); } };
  const line = (x0, y0, x1, y1, c, w = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let k = 0; k <= n; k++) R(c, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, w, w); };
  // a hand-authored pixel grid: rows of palette characters ('.' is clear), drawn at (x, y) top-left
  const grid = (rows, pal, x, y, flip = false) => { for (let r = 0; r < rows.length; r++) { const row = rows[r], n = row.length; for (let c = 0; c < n; c++) { const ch = row[c]; if (ch === '.' || ch === ' ') continue; R(pal[ch], x + (flip ? n - 1 - c : c), y + r, 1, 1); } } };
  const withTarget = (ctx, dx, dy, fn) => { const s = [g, ox, oy]; g = ctx; ox = dx; oy = dy; fn(); [g, ox, oy] = s; };

  // cached little sprites made with the primitives above (pre-flipped); (ax, ay) = anchor inside the canvas
  const SPR = {};
  const mk = (name, w, h, ax, ay, fn) => { const c = J.makeCanvas(w, h); const cv = COVER; COVER = null; withTarget(c.ctx, -ax, -ay, fn); COVER = cv; SPR[name] = { c, f: A.flipCanvas(c), ax, ay, w, h }; };
  const spr = (name, x, y, flip = false, alpha) => {
    const s = SPR[name]; if (!s) return;
    const dx = Math.round(x) - (flip ? s.w - s.ax - 1 : s.ax) - ox, dy = Math.round(y) - s.ay - oy;
    if (alpha !== undefined) g.globalAlpha = alpha;
    g.drawImage(flip ? s.f : s.c, dx, dy);
    if (alpha !== undefined) g.globalAlpha = 1;
    if (COVER) cover(dx + ox, dy + oy, s.w, s.h);
  };

  let world = null, T = null, DS = null, MOOD = null, BI = null, DL = null, RIVD = null, KIND = null, WET = null;
  const tAt = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? 0 : T[(y | 0) * MW + (x | 0)]);
  const bioAt = (x, y) => BIO[BIOK[BI[(clamp(y | 0, 0, MH - 1)) * MW + clamp(x | 0, 0, MW - 1)]]];
  const moodAt = (x, y) => MOODS[MOOD[(clamp(y | 0, 0, MH - 1)) * MW + clamp(x | 0, 0, MW - 1)]].c;

  // ---------- terrain: T = 0 sea, 1 land, 2 cliff face, 3 sky, 5 river ----------
  function buildTerrain() {
    const N = MW * MH;
    const H = new Float32Array(N).fill(-1), H2 = new Float32Array(N).fill(-9);
    BI = new Uint8Array(N); T = new Uint8Array(N); MOOD = new Uint8Array(N);
    const B2 = new Uint8Array(N), K = (KIND = new Uint8Array(N));
    for (const [bx, by, rx, ry, bio, rough] of LANDS) {
      const x0 = Math.max(0, Math.floor(bx - rx * 1.5)), x1 = Math.min(MW - 1, Math.ceil(bx + rx * 1.5)), y0 = Math.max(0, Math.floor(by - ry * 1.5)), y1 = Math.min(MH - 1, Math.ceil(by + ry * 1.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = (x - bx) / rx, dy = (y - by) / ry;
        const n = (vnoise(x / 36, y / 36) * 0.6 + vnoise(x / 13, y / 13) * 0.3 + vnoise(x / 5, y / 5) * 0.1 - 0.5) * 0.55 * rough;
        const v = 1 - Math.sqrt(dx * dx + dy * dy) + n;
        if (v <= 0) continue;
        const i = y * MW + x, vv = v + (vnoise(x / 34 + bio * 9.7, y / 34) - 0.5) * 0.5 + (vnoise(x / 9 + bio * 3.1, y / 9) - 0.5) * 0.16;
        if (vv > H[i]) { if (BI[i] !== bio && H[i] > -1) { H2[i] = H[i]; B2[i] = BI[i]; } H[i] = vv; BI[i] = bio; } else if (bio !== BI[i] && vv > H2[i]) { H2[i] = vv; B2[i] = bio; }
      }
    }
    for (const [bx, by, rx, ry] of LAKES) {
      for (let y = Math.floor(by - ry * 1.4); y <= by + ry * 1.4; y++) for (let x = Math.floor(bx - rx * 1.4); x <= bx + rx * 1.4; x++) {
        const dx = (x - bx) / rx, dy = (y - by) / ry;
        if (1 - Math.sqrt(dx * dx + dy * dy) + (vnoise(x / 11, y / 11) - 0.5) * 0.4 > 0) H[y * MW + x] = -1;
      }
    }
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      T[i] = H[i] > 0 ? 1 : (y < edgeY(x) ? 3 : 0);
      // where two kinds of ground meet, a dithered seam instead of a hard edge
      if (T[i] === 1 && H2[i] > -9) { const d = H[i] - H2[i]; if (d < 0.07 && bay(x, y) < 0.5 - d / 0.14) BI[i] = B2[i]; }
    }
    // rivers: carved into the land (never into the sea), remembered with their distance from the bank
    RIVD = new Uint8Array(N);
    const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    RIVERS.forEach((rv, ri) => {
      const p = rv.p, samples = [];
      for (let k = 0; k < p.length - 1; k++) {
        const p0 = p[Math.max(0, k - 1)], p1 = p[k], p2 = p[k + 1], p3 = p[Math.min(p.length - 1, k + 2)];
        const n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]));
        for (let q = 0; q < n; q++) { const t = q / n; samples.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t)]); }
      }
      rv.samples = samples;
      samples.forEach(([sx, sy], k) => {
        const r = (rv.w[0] + (rv.w[1] - rv.w[0]) * (k / samples.length)) / 2 + (vnoise(k / 9, ri) - 0.5) * 0.8;
        for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
          const x = Math.round(sx + dx), y = Math.round(sy + dy), i = y * MW + x, d = Math.hypot(x - sx, y - sy) / Math.max(0.6, r);
          if (d > 1 || x < 0 || y < 0 || x >= MW || y >= MH || T[i] !== 1 && T[i] !== 5) continue;
          T[i] = 5; const v = Math.round(d * 100) + 1; RIVD[i] = RIVD[i] ? Math.min(RIVD[i], v) : v; K[i] = rv.k;
        }
      });
    });
    // cliffs hang below every south-facing shore
    for (let x = 0; x < MW; x++) for (let y = 0; y < MH - 1; y++) {
      const i = y * MW + x;
      if (T[i] !== 1 || T[i + MW] !== 0) continue;
      const b = BIO[BIOK[BI[i]]], ch = b.ch + (hash(x >> 2, 3) < 0.3 ? 1 : 0) + (hash(x >> 3, 5) < 0.25 ? -1 : 0);
      for (let k = 1; k <= ch && y + k < MH; k++) { const j = i + k * MW; if (T[j] !== 0) break; T[j] = 2; BI[j] = BI[i]; K[j] = Math.max(1, Math.round((k / ch) * 10)); }
    }
    // chamfer distances: sea -> nearest shore (DS), land -> nearest water (DL)
    const chamfer = (inside) => {
      const D = new Uint16Array(N);
      for (let i = 0; i < N; i++) D[i] = inside(i) ? 60000 : 0;
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x; let d = D[i]; if (!d) continue; if (x > 0) d = Math.min(d, D[i - 1] + 3); if (y > 0) { d = Math.min(d, D[i - MW] + 3); if (x > 0) d = Math.min(d, D[i - MW - 1] + 4); if (x < MW - 1) d = Math.min(d, D[i - MW + 1] + 4); } D[i] = d; }
      for (let y = MH - 1; y >= 0; y--) for (let x = MW - 1; x >= 0; x--) { const i = y * MW + x; let d = D[i]; if (!d) continue; if (x < MW - 1) d = Math.min(d, D[i + 1] + 3); if (y < MH - 1) { d = Math.min(d, D[i + MW] + 3); if (x < MW - 1) d = Math.min(d, D[i + MW + 1] + 4); if (x > 0) d = Math.min(d, D[i + MW - 1] + 4); } D[i] = d; }
      return D;
    };
    const dsea = chamfer((i) => T[i] === 0 || T[i] === 3), dland = chamfer((i) => T[i] === 1);
    DS = new Uint8Array(N); DL = new Uint8Array(N);
    for (let i = 0; i < N; i++) { DS[i] = Math.min(255, Math.round(dsea[i] / 3)); DL[i] = Math.min(255, Math.round(dland[i] / 3)); }
    // paint
    world = J.makeCanvas(MW, MH); g = world.ctx; ox = oy = 0;
    const img = g.createImageData(MW, MH), px = img.data;
    const rgb = (c) => J.hex(c);
    const bio = BIOK.map((k) => { const b = BIO[k]; return { c: b.c.map(rgb), rim: rgb(b.rim), cl: b.cl.map(rgb), out: rgb(b.out) }; });
    const moods = MOODS.map((m) => m.c.map(rgb)), sky = SKY.map(rgb), outc = rgb(OUT), rivs = RIVPAL.map((p) => p.map(rgb));
    const put = (i, c) => { px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255; };
    const TH = [3.5, 11, 27], TW = [1.2, 3, 7];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const i = y * MW + x, t = T[i], bz = bay(x, y);
      if (t === 1) {
        const b = bio[BI[i]], dl = dland[i] / 3;
        const up = y > 0 ? T[i - MW] : 1, lf = x > 0 ? T[i - 1] : 1, rt = x < MW - 1 ? T[i + 1] : 1, dn = y < MH - 1 ? T[i + MW] : 1;
        if (up !== 1 || lf !== 1 || rt !== 1 || (dn === 5)) { put(i, b.out); continue; }
        if (dl <= 3.4 + (bz - 0.5) * 1.6) { put(i, b.rim); continue; }
        // light from the north-west: shores facing it are bright, the far side is in shade; gentle broad patches inside
        const near = 1 - clamp((dl - 5) / 16, 0, 1);
        const grad = (dland[Math.min(N - 1, i + 4 * MW + 4)] - dland[Math.max(0, i - 4 * MW - 4)]) / 24;
        const v = clamp(grad, -1, 1) * near * 0.9 + (vnoise(x / 64 + 31, y / 44) - 0.5) * 0.55 + (vnoise(x / 17, y / 13 + 17) - 0.5) * 0.12;
        const lo = -0.3 + (bz - 0.5) * 0.16, hi = 0.3 + (bz - 0.5) * 0.16;
        put(i, v < lo ? b.c[0] : v > hi ? b.c[2] : b.c[1]);
      } else if (t === 5) {
        const p = rivs[K[i]], d = RIVD[i] / 100;
        put(i, d > 0.8 ? p[0] : d > 0.45 ? p[1] : (d < 0.2 && ((x + y) & 1)) ? p[3] : p[2]);
      } else if (t === 2) {
        const b = bio[BI[i]], k = K[i];
        const streak = hash(x >> 1, 11) < 0.28;
        const below = T[Math.min(N - 1, i + MW)];
        put(i, below !== 2 && below !== 1 ? outc : k <= 2 ? b.cl[0] : k <= 6 ? (streak ? b.cl[2] : b.cl[1]) : b.cl[2]);
      } else if (t === 3) {
        const d = edgeY(x) - y + (bz - 0.5) * 12;
        let c = sky[d < 8 ? 0 : d < 22 ? 1 : d < 46 ? 2 : d < 80 ? 3 : d < 122 ? 4 : d < 170 ? 5 : 6];
        if (d > 50 && hash(x, y) < 0.004) c = hash(y, x) < 0.5 ? [255, 246, 216] : [184, 168, 255];
        put(i, c);
      } else {
        // which sea mood rules here: dithered blend between neighbouring moods
        let b1 = 0, s1 = 0.12, b2 = 0, s2 = -9;
        const wob = (vnoise(x / 70, y / 70) - 0.5) * 0.3;
        for (let k = 1; k < MOODS.length; k++) {
          const m = MOODS[k], sc = 1 - Math.hypot(x - m.x, (y - m.y) * 1.25) / m.r + wob;
          if (sc > s1) { b2 = b1; s2 = s1; b1 = k; s1 = sc; } else if (sc > s2) { b2 = k; s2 = sc; }
        }
        const dd = s1 - s2, mi = dd < 0.1 && bz < 0.5 - dd * 5 ? b2 : b1;
        MOOD[i] = mi;
        const m = moods[mi];
        const hz = y - edgeY(x);
        if (hz < 16 + (bz - 0.5) * 14 && x > 880) { put(i, hz < 7 + (bz - 0.5) * 6 ? m[3] : m[2]); continue; }
        const L = DS[i] + (vnoise(x / 22, y / 22) - 0.5) * 5 + (DS[i] > 14 ? (vnoise(x / 80 + 5, y / 50) - 0.5) * 26 : 0);
        let tone = 3;
        for (let k = 0; k < 3; k++) if (L > TH[k] + (bz - 0.5) * 2 * TW[k]) tone = 2 - k;
        put(i, m[tone]);
      }
    }
    g.putImageData(img, 0, 0);
  }

  // ---------- animated water: chunks of 4 overlay frames (surf, wave glints, river shimmer, stars), cached LRU ----------
  const CH = 128, CHW = Math.ceil(MW / CH), MAXCH = 40;
  const chunks = new Map(), pool = [];
  let scratch = null, chunkTick = 0, chunkBudget = 0;
  function renderChunk(c, cx, cy) {
    if (!scratch) scratch = new ImageData(CH, CH);
    const d = scratch.data, x0 = cx * CH, y0 = cy * CH;
    const moods = MOODS.map((m) => m.c.map(J.hex)), rivs = RIVPAL.map((p) => p.map(J.hex));
    for (let k = 0; k < 4; k++) {
      d.fill(0);
      for (let yy = 0; yy < CH; yy++) {
        const y = y0 + yy; if (y >= MH) break;
        for (let xx = 0; xx < CH; xx++) {
          const x = x0 + xx; if (x >= MW) break;
          const i = y * MW + x, t = T[i];
          if (WET[i]) continue;
          let col = null;
          if (t === 0) {
            const ds = DS[i], m = moods[MOOD[i]];
            if (ds <= 7) {
              const ph = (k + ((vnoise(x / 26, y / 26) * 9) | 0)) & 3;
              const front = [6, 4, 2, 1][ph];
              if (ds === 1 && ph >= 2) col = (ph === 2 || ((x + y) & 1)) ? m[4] : null;
              else if (ds === front) col = ph === 2 ? m[4] : (ph === 0 && ((x + y) & 1)) ? null : m[3];
              else if (ph === 2 && ds === 3 && ((x + y) & 1)) col = m[4];
            } else if (ds > 9) {
              // little wave crests on a jittered grid, two frames on, two off
              const gx = Math.floor(x / 22), gy = Math.floor(y / 14), hx = hash(gx, gy), hy = hash(gy + 77, gx);
              const wx = gx * 22 + ((hx * 16) | 0), wy = gy * 14 + ((hy * 10) | 0), p = (k + ((hx * 4) | 0)) & 3;
              if (p < 2 && y === wy + ((x - wx === 0 || x - wx === 3) ? 0 : 1) && x >= wx + p && x < wx + 4 + p) col = ds > 20 ? m[2] : m[3];
            }
          } else if (t === 3) {
            const gx = Math.floor(x / 13), gy = Math.floor(y / 11), hx = hash(gx + 500, gy), hy = hash(gy, gx + 500);
            if (hx < 0.5 && x === gx * 13 + ((hy * 11) | 0) && y === gy * 11 + ((hx * 20) | 0) % 11) {
              const p = (k + ((hy * 8) | 0)) & 3;
              if (p === 0) col = [255, 255, 255]; else if (p === 1) col = [200, 190, 255];
            }
          } else if (t === 5) {
            const rd = RIVD[i] / 100, p = rivs[KIND[i]];
            if (rd < 0.6 && ((x * 3 + y * 5 + k * 4) % 13) === 0) col = p[3];
            else if (rd < 0.8 && ((x * 5 + y * 3 + k * 5) % 17) === 0) col = p[2];
          }
          if (col) { const o = (yy * CH + xx) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
        }
      }
      c.cv[k].ctx.putImageData(scratch, 0, 0);
    }
  }
  function chunkAt(cx, cy) {
    const key = cy * CHW + cx;
    let c = chunks.get(key);
    if (c) { c.used = chunkTick; return c; }
    if (chunkBudget <= 0) return null;
    chunkBudget--;
    if (chunks.size >= MAXCH) {
      let ok = -1, old = Infinity;
      chunks.forEach((v, kk) => { if (v.used < old) { old = v.used; ok = kk; } });
      if (ok >= 0) { pool.push(chunks.get(ok)); chunks.delete(ok); }
    }
    c = pool.pop() || { cv: [0, 1, 2, 3].map(() => J.makeCanvas(CH, CH)) };
    renderChunk(c, cx, cy); c.used = chunkTick; chunks.set(key, c);
    return c;
  }
  function drawWater(ctx, cx0, cy0, vw, vh, t, budget) {
    chunkTick++; chunkBudget = budget;
    const k = Math.floor(t / 11) & 3;
    for (let cy = Math.max(0, Math.floor(cy0 / CH)); cy <= Math.min(Math.ceil(MH / CH) - 1, Math.floor((cy0 + vh) / CH)); cy++) {
      for (let cx = Math.max(0, Math.floor(cx0 / CH)); cx <= Math.min(CHW - 1, Math.floor((cx0 + vw) / CH)); cx++) {
        const c = chunkAt(cx, cy);
        if (c) ctx.drawImage(c.cv[k], cx * CH - cx0, cy * CH - cy0);
      }
    }
  }

  // ---------- the map is built lazily, the first time it is shown ----------
  let built = false;
  const deco = { paint: [] }; // painters of the static world, run in order after the terrain
  function build() {
    if (built) return; built = true;
    const t0 = performance.now();
    buildTerrain();
    buildGraph();
    COVER = new Uint8Array(MW * MH);
    g = world.ctx; ox = oy = 0;
    for (const fn of deco.paint) fn();
    g = null; WET = COVER; COVER = null; // pixels covered by piers, ships, rocks... get no surf
    buildRoutes(); computeFalls();
    J.mapKit.buildMs = Math.round(performance.now() - t0);
  }

  // ======================= LIFE (ambient actors) and LANDMARK animations: filled in below =======================
  const life = { sea: [], land: [], air: [], puff: () => {} };
  const LMA = {};
  let M = null; // the scene (defined at the end)
  // ======================= STATIC DECORATION (painted once into the world canvas) =======================
  const WOOD = ['#6a3e24', '#a86a3a', '#d89a5a'], STONE = ['#5a5a7c', '#8c8cac', '#c0c0d8'], REDS = ['#8e1230', '#e8343c', '#ff8a6a'];
  let KO = null; // keep-out mask: paths, nodes, landmarks, rivers (no scattered props there)
  const keep = (x, y, w, h) => { const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), x1 = Math.min(MW, Math.round(x + w)), y1 = Math.min(MH, Math.round(y + h)); for (let yy = y0; yy < y1; yy++) KO.fill(1, yy * MW + x0, yy * MW + Math.max(x0, x1)); };
  const free = (x, y, w, h) => {
    const x0 = Math.round(x), y0 = Math.round(y);
    for (let yy = y0; yy < y0 + h; yy += 2) for (let xx = x0; xx < x0 + w; xx += 2) { if (xx < 0 || yy < 0 || xx >= MW || yy >= MH) return false; const i = yy * MW + xx; if (KO[i] || T[i] !== 1) return false; }
    return true;
  };

  // ---- props ----
  const trunk = (x, y, h, c = '#6a3e24') => { R(OUT, x - 1, y - h, 3, h + 1); R(c, x, y - h, 1, h); };
  const tree = (x, y, p, r = 5) => { trunk(x, y, 4); ball(x, y - 3 - r, r, r - 1, p); P(p[0], x + 2, y - 3 - r + 1); P(p[2], x - 3, y - 4 - r); };
  const pine = (x, y, p, h = 12, snow) => {
    trunk(x, y, 3, '#5e3a24');
    tri(x, y - 2, 10, Math.round(h * 0.55), p[1], p[0]);
    tri(x, y - 2 - Math.round(h * 0.38), 8, Math.round(h * 0.55), p[2], p[1]);
    if (snow) { const ty = y - 2 - Math.round(h * 0.38) - Math.round(h * 0.55); R('#ffffff', x, ty + 1, 1, 2); R('#ffffff', x - 1, ty + 3, 2, 1); R('#ffffff', x - 3, y - 2 - Math.round(h * 0.55) + 4, 3, 1); R('#dce8fc', x + 1, y - 2 - Math.round(h * 0.55) + 4, 3, 1); R('#ffffff', x - 4, y - 3, 3, 1); }
  };
  const palm = (x, y, lean = 1, h = 10) => {
    let tx = x, ty = y;
    for (let k = 0; k <= h; k++) { tx = x + Math.round(lean * k * k / (h * 3.2)); ty = y - k; R(OUT, tx - 1, ty - 1, 3, 3); }
    for (let k = 0; k <= h; k++) { const xx = x + Math.round(lean * k * k / (h * 3.2)); R(k % 3 === 0 ? '#6a3e24' : '#a86a3a', xx, y - k, 1, 1); }
    const fr = [[-5, 2], [-3, -2], [2, -2], [5, 1], [0, 3]];
    for (const [fx, fy] of fr) line(tx, ty - 1, tx + fx, ty - 1 + fy, OUT, 2);
    for (const [fx, fy] of fr) { line(tx, ty - 1, tx + fx, ty - 1 + fy, '#2e9a40'); P('#7ccc5c', tx + Math.round(fx / 2), ty - 1 + Math.round(fy / 2) - 1); }
    R('#6a3e24', tx - 1, ty, 1, 1); R('#6a3e24', tx + 1, ty, 1, 1);
  };
  const bush = (x, y, p) => ball(x, y - 2, 3, 2, p);
  const rock = (x, y, p, r = 3) => { ball(x, y - r + 1, r, r - 1, p); };
  const shroom = (x, y, s, cap = REDS) => {
    R(OUT, x - 2, y - s, 5, s + 1); R('#fff6d8', x - 1, y - s, 3, s); R('#d8c8a8', x + 1, y - s, 1, s);
    const rx = s + 2, ry = Math.max(2, Math.round(s * 0.7)), cy = y - s - ry + 2;
    ell(x, cy, rx + 1, ry + 1, OUT); ell(x, cy, rx, ry, cap[1]); ell(x - 1, cy - 1, rx - 2, ry - 1, cap[2]); R(cap[0], x - rx + 1, cy + ry - 1, rx * 2 - 1, 1);
    R('#ffffff', x - 2, cy - 1, 2, 2); R('#ffffff', x + Math.round(rx / 2), cy, 2, 1); R('#ffffff', x - rx + 2, cy + 1, 1, 1);
  };
  const cactus = (x, y) => { R(OUT, x - 2, y - 9, 5, 10); R('#4cb43a', x - 1, y - 8, 3, 8); R('#b8f06a', x - 1, y - 8, 1, 7); R(OUT, x - 5, y - 6, 4, 4); R('#4cb43a', x - 4, y - 5, 2, 2); R(OUT, x + 2, y - 8, 4, 4); R('#4cb43a', x + 3, y - 7, 2, 2); };
  const deadtree = (x, y, c = '#4a3a4a', h = 9) => { line(x, y, x, y - h, OUT, 3); line(x, y - h + 3, x - 4, y - h - 1, OUT, 3); line(x, y - h + 5, x + 4, y - h + 1, OUT, 3); line(x + 1, y, x + 1, y - h + 1, c); line(x, y - h + 4, x - 3, y - h, c); line(x + 2, y - h + 6, x + 4, y - h + 2, c); };
  const grave = (x, y) => { R(OUT, x - 3, y - 7, 7, 8); R('#8a8aa8', x - 2, y - 6, 5, 6); R('#b8b8d0', x - 2, y - 6, 1, 6); R(OUT, x - 2, y - 8, 5, 1); R('#5a5a7c', x, y - 5, 1, 3); R('#5a5a7c', x - 1, y - 4, 3, 1); };
  const pumpkin = (x, y, lit) => { ball(x, y - 3, 4, 3, ['#c0501a', '#ff8a2a', '#ffc070']); R(OUT, x - 1, y - 8, 2, 2); R('#4cb43a', x, y - 8, 1, 2); R('#c0501a', x, y - 5, 1, 4); if (lit) { R('#fff0a0', x - 2, y - 4, 1, 1); R('#fff0a0', x + 1, y - 4, 1, 1); R('#fff0a0', x - 1, y - 2, 3, 1); } };
  const lolli = (x, y, c) => { R(OUT, x - 1, y - 8, 3, 9); R('#ffffff', x, y - 8, 1, 8); ball(x, y - 12, 4, 4, [J.mixHex(c, OUT, 0.35), c, J.mixHex(c, '#ffffff', 0.6)]); R('#ffffff', x - 1, y - 13, 3, 1); R(J.mixHex(c, OUT, 0.35), x + 1, y - 11, 2, 1); };
  const gumdrop = (x, y, c) => { const p = [J.mixHex(c, OUT, 0.3), c, J.mixHex(c, '#ffffff', 0.55)]; ell(x, y - 3, 5, 4, OUT); ell(x, y - 3, 4, 3, p[0]); ell(x - 1, y - 4, 3, 2, p[1]); R(p[2], x - 2, y - 5, 2, 1); R('#ffffff', x + 1, y - 3, 1, 1); R('#ffffff', x - 3, y - 2, 1, 1); };
  const cane = (x, y) => { R(OUT, x - 1, y - 11, 3, 12); R(OUT, x - 1, y - 13, 6, 3); R(OUT, x + 3, y - 12, 3, 4); for (let k = 0; k < 10; k++) R(k % 3 === 0 ? '#e8343c' : '#ffffff', x, y - 10 + k, 1, 1); R('#ffffff', x, y - 12, 3, 1); R('#e8343c', x + 3, y - 12, 1, 1); R('#ffffff', x + 4, y - 11, 1, 2); };
  const coral = (x, y, c) => { const d = J.mixHex(c, OUT, 0.35); line(x, y, x, y - 6, OUT, 3); line(x, y - 3, x - 3, y - 7, OUT, 3); line(x + 1, y - 4, x + 3, y - 8, OUT, 3); line(x + 1, y, x + 1, y - 5, c); line(x, y - 3, x - 2, y - 6, c); line(x + 1, y - 4, x + 3, y - 7, d); };
  const crystal = (x, y, c, h = 7) => { const l = J.mixHex(c, '#ffffff', 0.6), d = J.mixHex(c, OUT, 0.4); for (let k = 0; k < h; k++) { const w = k < 2 ? 1 : 3; R(OUT, x - (w >> 1) - 1, y - h + k - 1, w + 2, 3); } for (let k = 0; k < h; k++) { const w = k < 2 ? 1 : 3; R(c, x - (w >> 1), y - h + k, w, 1); if (w > 1) { R(l, x - 1, y - h + k, 1, 1); R(d, x + 1, y - h + k, 1, 1); } } };
  const bone = (x, y) => { R(OUT, x - 4, y - 3, 9, 3); R('#e4dcc8', x - 3, y - 2, 7, 1); R(OUT, x - 5, y - 4, 3, 5); R(OUT, x + 3, y - 4, 3, 5); R('#fff6d8', x - 4, y - 3, 1, 3); R('#fff6d8', x + 4, y - 3, 1, 3); };
  const spike = (x, y, h = 9) => { tri(x, y, 5, h, '#7a5c9c', '#3a2a58'); P('#d6a8ff', x - 1, y - h + 3); };
  const reed = (x, y) => { R('#2a4a30', x, y - 5, 1, 5); R('#2a4a30', x + 2, y - 4, 1, 4); R('#6a3e24', x, y - 7, 1, 2); R('#6a3e24', x + 2, y - 6, 1, 2); };
  const tuft = (x, y, c) => { P(c, x, y); P(c, x + 2, y); P(c, x + 1, y + 1); };
  const flower = (x, y, c) => { P(c, x, y); P('#fff6d8', x, y - 1); };
  const mount = (cx, by, w, h, p, snow, out = OUT) => {
    tri(cx, by, w, h, p[1], p[0], out);
    for (let k = 3; k < h - 2; k += 4) { const hw = Math.round(((k) / h) * w / 2); R(p[0], cx - Math.round(hw * 0.45), by - h + k, 1, 2); R(p[2], cx - Math.round(hw * 0.8), by - h + k + 1, 1, 1); }
    if (snow) {
      const sh = Math.round(h * 0.38);
      for (let k = 1; k < sh; k++) { const hw = Math.round(((k + 1) / h) * w / 2) - 1; if (hw < 0) continue; const jag = k === sh - 1 ? 0 : 0; R(snow[0], cx - hw, by - h + k, hw + 1 - jag, 1); if (hw > 0) R(snow[1], cx + 1, by - h + k, hw, 1); }
      const hw = Math.round((sh / h) * w / 2); for (let q = -hw; q <= hw; q += 3) R(q < 0 ? snow[0] : snow[1], cx + q, by - h + sh, 2, 2);
    }
  };

  // what grows where: [painter, weight] per biome; clump = how much it gathers in groves
  const GROW = {
    grass: { o: [[(x, y) => tree(x, y, ['#1f6a40', '#3a9a48', '#7ccc5c']), 5], [(x, y) => bush(x, y, ['#2a7a3a', '#4cb43a', '#9be466']), 3], [(x, y) => tree(x, y, ['#1f6a40', '#3a9a48', '#7ccc5c'], 4), 2]], d: 0.5, clump: 1 },
    forest: { o: [[(x, y) => tree(x, y, ['#164c34', '#25703e', '#46a04a'], 5), 4], [(x, y) => shroom(x, y, 3 + ((x * 7 + y) % 3)), 2], [(x, y) => pine(x, y, ['#16443c', '#226048', '#3a8a58'], 12), 3]], d: 0.85, clump: 0.6 },
    rock: { o: [[(x, y) => crystal(x, y, '#8ee0ff'), 2], [(x, y) => crystal(x, y, '#d6a8ff', 6), 2], [(x, y) => rock(x, y, ['#40306a', '#6a5a98', '#9a8ac0']), 3]], d: 0.4, clump: 0.7 },
    sand: { o: [[(x, y) => cactus(x, y), 3], [(x, y) => rock(x, y, ['#a87a4a', '#d0a060', '#f0d090'], 2), 2], [(x, y) => palm(x, y, x % 2 ? 1 : -1), 1]], d: 0.2, clump: 0.3 },
    stone: { o: [[(x, y) => rock(x, y, STONE, 3), 3], [(x, y) => pine(x, y, ['#1c4a4a', '#2a6a58', '#4a9a68'], 11), 3]], d: 0.4, clump: 0.6 },
    snow: { o: [[(x, y) => pine(x, y, ['#204a5a', '#2e6a72', '#4a8a88'], 13, true), 6], [(x, y) => rock(x, y, ['#88a0d8', '#c8d8f8', '#ffffff'], 3), 1]], d: 0.45, clump: 1 },
    hills: { o: [[(x, y) => tree(x, y, ['#1d6a44', '#2f8a48', '#64b858'], 5), 5], [(x, y) => bush(x, y, ['#1d6a44', '#3a9a48', '#8ad060']), 2], [(x, y) => pine(x, y, ['#1c4a4a', '#2a6a58', '#4a9a68'], 11), 2]], d: 0.5, clump: 1 },
    works: { o: [[(x, y) => rock(x, y, ['#4a3438', '#7a5a4c', '#a88468'], 3), 3], [(x, y) => deadtree(x, y, '#5a4038', 8), 1], [(x, y) => { R(OUT, x - 3, y - 6, 7, 7); R('#a86a3a', x - 2, y - 5, 5, 5); R('#d89a5a', x - 2, y - 5, 5, 1); R('#6a3e24', x - 2, y - 3, 5, 1); }, 1]], d: 0.25, clump: 0.5 },
    lava: { o: [[(x, y) => rock(x, y, ['#2c1424', '#4e2430', '#7a3a38'], 3), 3], [(x, y) => { R(OUT, x - 3, y - 2, 7, 3); R('#ff7a1e', x - 2, y - 1, 5, 1); R('#ffd860', x - 1, y - 1, 2, 1); }, 2]], d: 0.35, clump: 0.4 },
    jungle: { o: [[(x, y) => tree(x, y, ['#0c5a3c', '#178a4c', '#4cc05a'], 6), 5], [(x, y) => palm(x, y, (x >> 2) % 2 ? 1 : -1, 11), 3], [(x, y) => bush(x, y, ['#0c5a3c', '#1e9450', '#7ce070']), 2]], d: 0.9, clump: 0.5 },
    swamp: { o: [[(x, y) => deadtree(x, y, '#3a4a3a', 9), 2], [(x, y) => reed(x, y), 3], [(x, y) => tree(x, y, ['#1c4038', '#2e5a48', '#5a8458'], 5), 3]], d: 0.5, clump: 0.6 },
    highland: { o: [[(x, y) => pine(x, y, ['#14483c', '#1e6a4c', '#3a9a60'], 13), 4], [(x, y) => tree(x, y, ['#14583c', '#22804a', '#5cbc5c'], 5), 3]], d: 0.6, clump: 0.7 },
    spook: { o: [[(x, y) => deadtree(x, y, '#5a4a6a', 10), 4], [(x, y) => grave(x, y), 2], [(x, y) => tree(x, y, ['#241c3c', '#3a2e58', '#5a4a7a'], 5), 2]], d: 0.45, clump: 0.6 },
    patch: { o: [[(x, y) => pumpkin(x, y, false), 3], [(x, y) => deadtree(x, y, '#5a4a3a', 8), 1], [(x, y) => tuft(x, y, '#4a6a2a'), 2]], d: 0.4, clump: 0.5 },
    candy: { o: [[(x, y) => lolli(x, y, ['#ff5a9a', '#5ad8ff', '#ffd84a', '#9a6aff'][(x * 3 + y) % 4]), 3], [(x, y) => gumdrop(x, y, ['#ff5a7a', '#5ae0a0', '#ffd84a', '#8a7aff'][(x + y * 5) % 4]), 4]], d: 0.45, clump: 0.6 },
    choco: { o: [[(x, y) => cane(x, y), 2], [(x, y) => gumdrop(x, y, '#c07040'), 2], [(x, y) => rock(x, y, ['#44242a', '#6a3c30', '#a86c44'], 3), 2]], d: 0.3, clump: 0.5 },
    mint: { o: [[(x, y) => cane(x, y), 3], [(x, y) => lolli(x, y, ['#ff7ab0', '#ffd84a', '#7a8aff'][(x + y) % 3]), 2], [(x, y) => gumdrop(x, y, '#ff9ad0'), 2]], d: 0.35, clump: 0.6 },
    coral: { o: [[(x, y) => palm(x, y, (x >> 1) % 2 ? 1 : -1, 9), 2], [(x, y) => coral(x, y, '#ff7a9a'), 2], [(x, y) => rock(x, y, ['#d07888', '#f0b8a0', '#fff0e0'], 2), 1]], d: 0.35, clump: 0.4 },
    storm: { o: [[(x, y) => pine(x, y, ['#141c30', '#22304a', '#3a4c68'], 12), 3], [(x, y) => rock(x, y, ['#1e2440', '#3c4866', '#64748e'], 3), 2]], d: 0.45, clump: 0.6 },
    ash: { o: [[(x, y) => deadtree(x, y, '#2a2230', 9), 3], [(x, y) => rock(x, y, ['#281e38', '#4c4458', '#7a707c'], 3), 2], [(x, y) => { R(OUT, x - 2, y - 2, 5, 3); R('#ff5a1e', x - 1, y - 1, 3, 1); }, 1]], d: 0.35, clump: 0.5 },
    bone: { o: [[(x, y) => bone(x, y), 2], [(x, y) => rock(x, y, ['#74646c', '#b0a090', '#e4dcc8'], 3), 2], [(x, y) => deadtree(x, y, '#e4dcc8', 8), 1]], d: 0.3, clump: 0.5 },
    obsid: { o: [[(x, y) => spike(x, y, 8 + (x % 5)), 4], [(x, y) => crystal(x, y, '#b07ae0', 6), 2]], d: 0.45, clump: 0.5 },
  };
  const DETAIL = { grass: ['#3a9a48', '#a8ec70', '#ffffff', '#ffe27a'], forest: ['#1f6a40', '#78c060'], hills: ['#2a8050', '#9ad870', '#ffffff'], jungle: ['#126a48', '#7ce070'], snow: ['#b8cdf0', '#ffffff'], sand: ['#d09a50', '#fff4c8'], candy: ['#ffffff', '#5ad8ff', '#ffd84a', '#9a6aff', '#ff5a7a'], mint: ['#ffffff', '#ff7ab0', '#ffd84a'], choco: ['#6a3c30', '#e8c8a0'], spook: ['#3c3a5c', '#8a8ca8'], patch: ['#4a4a3c', '#b0a868'], ash: ['#4a4450', '#ff7a3a'], obsid: ['#241a3c', '#7a5c9c'], bone: ['#7c6c74', '#fff6d8'], works: ['#6a4c44', '#c8a888'], swamp: ['#2a5a50', '#90b878'], highland: ['#1c7858', '#90dc88'], storm: ['#34405e', '#8a9ab8'], coral: ['#e0a878', '#ff9ab0'], rock: ['#5a4a88', '#c8b8e8'], stone: ['#6a6a8c', '#c8c8e0'], lava: ['#3a1c28', '#ff6a1e'] };

  // hand-placed ranges and set pieces: [kind, x, y, ...]
  const RANGES = [
    // Wild Frontier: snowy range across the north-west, the factory hills
    ['m', 120, 214, 46, 36, 'snow'], ['m', 160, 200, 54, 44, 'snow'], ['m', 98, 252, 40, 30, 'snow'], ['m', 262, 186, 44, 34, 'snow'], ['m', 300, 214, 40, 30, 'snow'], ['m', 76, 312, 34, 26, 'snow'], ['m', 240, 226, 30, 22, 'snow'],
    ['m', 590, 296, 34, 22, 'works'], ['m', 612, 318, 30, 18, 'works'],
    // Whispering Wilds highlands
    ['m', 1126, 700, 40, 34, 'high'], ['m', 1150, 726, 34, 26, 'high'], ['m', 1060, 712, 30, 22, 'high'],
    // Spookmoor crags
    ['m', 812, 300, 30, 26, 'spook'], ['m', 1020, 290, 26, 20, 'spook'],
    // Dominion spires
    ['m', 1858, 452, 30, 34, 'dark'], ['m', 1950, 368, 34, 40, 'dark'], ['m', 1972, 420, 26, 30, 'dark'], ['m', 1752, 440, 28, 30, 'dark'], ['m', 1990, 294, 28, 30, 'dark'], ['m', 1956, 700, 34, 26, 'ashm'],
  ];
  const MPAL = {
    snow: [['#5868a8', '#88a0d8', '#c8d8f8'], ['#ffffff', '#dce8fc']], works: [['#4a3438', '#7a5a4c', '#a88468']], high: [['#2a4a48', '#4a7a6a', '#7aa890'], ['#e8fff0', '#b8d8c8']],
    spook: [['#30284c', '#544c74', '#7c7698']], dark: [['#160e2c', '#3a2a58', '#6a4c8c'], ['#ff6a3a', '#a8302a']], ashm: [['#281e38', '#4c4458', '#7a707c']],
  };

  function paintTrails() {
    for (let i = 1; i < SEGS.length; i++) {
      const pts = SEGS[i].pts;
      for (const p of pts) if (p.m === 'walk' && !p.bridge && tAt(p.x, p.y) === 1) { const b = bioAt(p.x, p.y); R(b.c[0], p.x - 2, p.y - 1, 5, 3); R(b.c[0], p.x - 1, p.y - 2, 3, 5); }
      for (const p of pts) if (p.m === 'walk' && !p.bridge && tAt(p.x, p.y) === 1) { const b = bioAt(p.x, p.y); R(b.tr, p.x - 1, p.y - 1, 3, 3); }
    }
  }
  function paintBridges() {
    for (let i = 1; i < SEGS.length; i++) {
      const pts = SEGS[i].pts;
      for (let k = 0; k < pts.length; k++) {
        if (!pts[k].bridge) continue;
        // extend a little onto the banks
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], hz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
        for (let e = -2; e <= 2; e++) {
          const p = pts[clamp(k + e, 0, pts.length - 1)], x = Math.round(p.x), y = Math.round(p.y);
          if (hz) { R(OUT, x - 1, y - 4, 3, 8); } else { R(OUT, x - 4, y - 1, 8, 3); }
        }
      }
      for (let k = 0; k < pts.length; k++) {
        if (!pts[k].bridge) continue;
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], hz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
        for (let e = -2; e <= 2; e++) {
          const p = pts[clamp(k + e, 0, pts.length - 1)], x = Math.round(p.x), y = Math.round(p.y);
          if (hz) { R((x >> 1) & 1 ? WOOD[2] : WOOD[1], x, y - 3, 1, 6); R(WOOD[0], x, y + 2, 1, 1); if (x % 8 === 0) { R(OUT, x - 1, y + 3, 3, 4); R(WOOD[0], x, y + 3, 1, 3); } }
          else { R((y >> 1) & 1 ? WOOD[2] : WOOD[1], x - 3, y, 6, 1); R(WOOD[0], x + 2, y, 1, 1); }
        }
      }
    }
  }
  function paintDocks() { // a plank pier wherever a walk meets a sail, reaching out into the water
    for (let i = 1; i < SEGS.length; i++) for (const j of SEGS[i].joints) {
      if (!((j.a === 'walk' && j.b === 'boat') || (j.a === 'boat' && j.b === 'walk'))) continue;
      const pts = SEGS[i].pts, toSea = j.a === 'walk', k0 = toSea ? j.k - 1 : j.k;
      const land = pts[clamp(k0 + (toSea ? -4 : 4), 0, pts.length - 1)], wet = pts[clamp(k0 + (toSea ? 5 : -5), 0, pts.length - 1)];
      const ddx = wet.x - land.x, ddy = wet.y - land.y, hz = Math.abs(ddx) > Math.abs(ddy) * 0.8;
      const x = Math.round(pts[k0].x), y = Math.round(pts[k0].y), L = 13;
      if (hz) {
        const s = ddx > 0 ? 1 : -1, x0 = s > 0 ? x - 4 : x - L + 4, py = y - 2;
        R(OUT, x0 - 1, py - 1, L + 2, 6);
        for (let q = 0; q < L; q++) { R(q & 1 ? WOOD[2] : WOOD[1], x0 + q, py, 1, 3); R(WOOD[0], x0 + q, py + 3, 1, 1); }
        for (const px of [x0 + 1, x0 + (L >> 1), x0 + L - 2]) { R(OUT, px - 1, py + 4, 3, 3); R(WOOD[0], px, py + 4, 1, 2); }
        const bx = s > 0 ? x0 + L - 2 : x0 + 1; R(OUT, bx - 1, py - 3, 3, 4); R('#8a5030', bx, py - 2, 1, 2);
      } else {
        const s = ddy > 0 ? 1 : -1, y0 = s > 0 ? y - 3 : y - L + 3, px = x - 2;
        R(OUT, px - 1, y0 - 1, 7, L + 2);
        for (let q = 0; q < L; q++) { R(q & 1 ? WOOD[2] : WOOD[1], px, y0 + q, 4, 1); R(WOOD[0], px + 4, y0 + q, 1, 1); }
        for (const qx of [px, px + 3]) { R(OUT, qx - 1, y0 + L, 3, 3); R(WOOD[0], qx, y0 + L, 1, 2); }
        const by = s > 0 ? y0 + L - 3 : y0 + 1; R(OUT, px + 5, by - 1, 3, 3); R('#8a5030', px + 6, by, 1, 1);
      }
    }
  }
  function paintScatter() {
    seed = 1234;
    // flat ground detail first
    for (let y = 4; y < MH - 4; y += 5) for (let x = 2 + (y % 2) * 3; x < MW - 4; x += 6) {
      const jx = x + Math.floor(hash(x, y) * 5) - 2, jy = y + Math.floor(hash(y, x) * 4) - 2, i = jy * MW + jx;
      if (T[i] !== 1 || KO[i] || DL[i] < 4) continue;
      const b = bioAt(jx, jy), det = DETAIL[b.key]; if (!det) continue;
      const h = hash(jx * 3, jy * 7); if (h > (b.key === 'candy' || b.key === 'mint' ? 0.32 : 0.18)) continue;
      const c = det[Math.floor(hash(jx, jy * 3) * det.length)];
      if (b.key === 'candy' || b.key === 'mint') R(c, jx, jy, h < 0.1 ? 2 : 1, h < 0.1 ? 1 : 2);
      else if (c === '#ffffff' || c === '#ffe27a' || c === '#ff7a3a' || c === '#ff9ab0') flower(jx, jy, c);
      else tuft(jx, jy, c);
    }
    // ranges, then everything that stands up, painted back to front
    const items = [];
    for (const r of RANGES) items.push([r[2], () => { const p = MPAL[r[5]]; mount(r[1], r[2], r[3], r[4], p[0], p[1] && r[5] !== 'dark' ? p[1] : null); if (r[5] === 'dark') { R(p[1][0], r[1] - 1, r[2] - r[4] + 2, 2, 2); } }]);
    for (let y = 6; y < MH - 4; y += 7) for (let x = 4 + (((y / 7) | 0) % 2) * 4; x < MW - 6; x += 8) {
      const jx = x + Math.floor(hash(x + 9, y) * 6) - 3, jy = y + Math.floor(hash(y + 9, x) * 5) - 2, i = jy * MW + jx;
      if (T[i] !== 1 || KO[i] || DL[i] < 5) continue;
      const b = bioAt(jx, jy), gr = GROW[b.key]; if (!gr) continue;
      const grove = sstep(0.38, 0.62, vnoise(jx / 46 + b.id * 3, jy / 38));
      const pr = gr.d * (1 - gr.clump + gr.clump * grove);
      if (hash(jx * 5, jy * 11) > pr) continue;
      if (!free(jx - 5, jy - 13, 11, 15)) continue;
      let tot = 0; for (const o of gr.o) tot += o[1];
      let r = hash(jx * 13, jy) * tot, fn = gr.o[0][0];
      for (const o of gr.o) { r -= o[1]; if (r < 0) { fn = o[0]; break; } }
      keep(jx - 4, jy - 9, 9, 10);
      items.push([jy, () => fn(jx, jy)]);
    }
    for (const k in LM) if (LMP[k]) items.push([LMP[k][1] + 0.5, () => LM[k](LMP[k][0], LMP[k][1])]);
    items.sort((a, b) => a[0] - b[0]);
    for (const it of items) it[1]();
  }
  function markKeepOut() {
    KO = new Uint8Array(MW * MH);
    for (let i = 1; i < SEGS.length; i++) for (const p of SEGS[i].pts) if (!AIR_MODES[p.m]) keep(p.x - 6, p.y - 8, 13, 13);
    for (let i = 1; i < NODES.length; i++) { const n = NODES[i]; keep(n.x - 16, n.y - 14, 33, 26); }
    for (const k in LMP) { const p = LMP[k], s = LMS[k] || [30, 34]; keep(p[0] - s[0] / 2 - 4, p[1] - s[1] - 4, s[0] + 8, s[1] + 10); }
    for (const r of RANGES) keep(r[1] - r[3] / 2 - 4, r[2] - r[4] - 2, r[3] + 8, r[4] + 6);
    for (let i = 0; i < MW * MH; i++) if (T[i] === 5) { KO[i] = 1; if (i > 2) KO[i - 2] = KO[i - 1] = 1; if (i + 2 < KO.length) KO[i + 1] = KO[i + 2] = 1; }
  }

  // ======================= LANDMARKS: one set-piece per stage =======================
  // LM[key](x, y): static, painted into the world; LMA[key](x, y, t, i): animated, every frame. (x, y) = base centre.
  // LMP[key] = base position (node + offset), LMS[key] = [w, h] footprint
  const LM = {}, LMP = {}, LMS = {};
  const OFFS = { // hand-tuned offsets from the node; bosses sit right behind their node (Jamie stands at the gate)
    L1: [26, -4], L2: [-20, -9], L3: [22, -10], L4: [-22, -6], L5: [0, -9],
    L6: [24, -8], L7: [-24, -2], L8: [0, 8], L9: [24, -6], L10: [0, -8], S1: [-2, 4],
    L11: [-24, -6], L12: [22, -6], L13: [24, -2], L14: [22, -10], L15: [0, -9], S2: [18, 8],
    L16: [24, -4], L17: [-2, -14], L18: [-24, -6], L19: [-22, -8], L20: [0, -9], S3: [-20, -4],
    L21: [-22, -4], L22: [-22, 2], L23: [20, -6], L24: [24, -6], L25: [0, -9],
    L26: [0, 4], L27: [-20, -12], L28: [40, 30], L29: [-30, -8], L30: [0, -16], S4: [26, -2],
    L31: [22, -6], L32: [-24, -2], L33: [-22, -10], L34: [0, 9], L35: [0, -8], S5: [-2, 6],
    L36: [14, 20], L37: [22, -8], L38: [-24, -6], L39: [24, -6], L40: [0, -9],
  };
  const SIZE = { boss: [56, 58], big: [40, 44], small: [30, 34] };
  // ---- building blocks ----
  const pole = (x, y, h) => { R(OUT, x - 1, y - h - 1, 3, h + 2); R('#e8e0f0', x, y - h, 1, h); R('#ffc93a', x, y - h - 1, 1, 1); };
  const flagA = (x, y, h, c, t, ph = 0) => { const w = ((t + ph) >> 3) & 3, top = y - h; R(OUT, x + 1, top - 1, 8, 6); R(c[1], x + 1, top, 6 - (w & 1), 4); R(c[0], x + 1, top, 6 - (w & 1), 1); R(c[2], x + 1, top + 3, 6 - (w & 1), 1); if (w > 1) R(c[1], x + 6, top + 1, 1, 3); };
  const merlons = (x0, top, w, c) => { for (let q = 0; q < w; q += 3) { R(OUT, x0 + q - 1, top - 3, 3, 3); R(c, x0 + q, top - 2, 1, 2); } };
  const tower = (x, by, w, h, p, roof) => {
    box(x - (w >> 1), by - h, w, h, p);
    if (roof) tri(x, by - h, w + 4, roof.h, roof.c[2], roof.c[1]); else merlons(x - (w >> 1), by - h, w, p[1]);
  };
  const win = (x, y, c = '#ffe27a', w = 2, h = 3) => { R(OUT, x - 1, y - 1, w + 2, h + 1); R(c, x, y, w, h); };
  const door = (x, y, w = 4, h = 6, c = '#3a2034') => { R(OUT, x - (w >> 1) - 1, y - h - 1, w + 2, h + 1); R(c, x - (w >> 1), y - h, w, h); R(J.mixHex(c, '#ffffff', 0.2), x - (w >> 1), y - h, w, 1); };
  const house = (x, y, w, h, wall, roof, rh) => { box(x - (w >> 1), y - h, w, h, wall); tri(x, y - h, w + 5, rh || Math.round(w * 0.55), roof[2], roof[1]); };
  // boss emblems on a shield (7x7 icons)
  const ICON = {
    crown: ['.......', 'y.y.y.y', 'yyyyyyy', 'yrryrry', 'yyyyyyy', '.......', '.......'],
    horns: ['w.....w', 'ww...ww', '.wwwww.', '.wkwkw.', '.wwwww.', '..w.w..', '.......'],
    rose: ['.rrr...', 'rRrRr..', 'rrRrr..', '.rrr.g.', '..g.gg.', '..gg...', '..g....'],
    mask: ['.wwwww.', 'wwwwwww', 'wkwwwkw', 'wwwwwww', 'w.kkk.w', '.wwwww.', '..www..'],
    jester: ['p.....b', 'pp...bb', '.pp.bb.', '..yyy..', '.yyyyy.', '..y.y..', '.......'],
    eye: ['..ggg..', '.gwwwg.', 'gwwkwwg', 'gwkkkwg', 'gwwkwwg', '.gwwwg.', '..ggg..'],
    skull: ['.wwwww.', 'wwwwwww', 'wkwwwkw', 'wwwkwww', '.wwwww.', 'w.w.w.w', '.......'],
    demon: ['r.....r', 'rr...rr', '.rkkkr.', '.kykyk.', '.kkkkk.', '..kRk..', '...k...'],
  };
  const IPAL = { y: '#ffd84a', r: '#e8343c', R: '#ff8a6a', w: '#fff6d8', k: '#2a1631', g: '#4cb43a', p: '#9a6aff', b: '#5ad8ff' };
  const emblem = (x, y, icon, bg = '#8e1230', rim = '#ffc93a') => {
    R(OUT, x - 6, y - 1, 13, 11); R(OUT, x - 5, y + 10, 11, 2); R(OUT, x - 3, y + 12, 7, 2); R(OUT, x - 1, y + 14, 3, 1);
    R(rim, x - 5, y, 11, 9); R(rim, x - 4, y + 9, 9, 2); R(rim, x - 2, y + 11, 5, 2); R(rim, x, y + 13, 1, 1);
    R(bg, x - 4, y + 1, 9, 8); R(bg, x - 3, y + 9, 7, 1); R(bg, x - 1, y + 10, 3, 2);
    const ic = ICON[icon]; grid(ic, IPAL, x - 3, y + 2);
  };
  const glow = (x, y, rx, ry, c, a) => { g.globalAlpha = a; ell(x, y, rx, ry, c); g.globalAlpha = 1; };
  const smoke = (x, y, t, n = 3, sz = 3, rise = 16, col = ['#e8e0f0', '#b8b0c8', '#8a8098']) => { for (let k = 0; k < n; k++) { const ph = ((t / 50) + k / n) % 1, s = Math.max(1, Math.round(sz * (0.6 + ph))); const sx = x + Math.round(Math.sin(ph * 5 + k) * 2 + ph * 5), sy = y - Math.round(ph * rise); R(OUT, sx - 1, sy - 1, s + 2, s + 2); R(col[ph < 0.4 ? 0 : ph < 0.75 ? 1 : 2], sx, sy, s, s); } };
  const twinkle = (x, y, t, ph, c = '#ffffff') => { const k = ((t >> 3) + ph) % 8; if (k === 0) { R(c, x - 1, y, 3, 1); R(c, x, y - 1, 1, 3); } else if (k === 1) P(c, x, y); };

  // ---------------- W1 Sunny Isles ----------------
  LM.L1 = (x, y) => { // Jamie's cottage and the old windmill
    house(x - 12, y, 14, 9, ['#c8a878', '#f4e8d0', '#fffaf0'], REDS, 7); door(x - 12, y); win(x - 17, y - 6, '#8ee0ff', 2, 2);
    R(OUT, x - 8, y - 20, 4, 6); R('#a86a3a', x - 7, y - 19, 2, 5);
    // windmill tower
    for (let k = 0; k < 22; k++) { const hw = 4 + Math.round(k / 5); R(OUT, x + 10 - hw - 1, y - 22 + k, hw * 2 + 3, 1); }
    for (let k = 0; k < 21; k++) { const hw = 4 + Math.round(k / 5); R('#e8d8c0', x + 10 - hw, y - 21 + k, hw * 2 + 1, 1); R('#fffaf0', x + 10 - hw, y - 21 + k, 2, 1); R('#c8b098', x + 10 + hw - 1, y - 21 + k, 2, 1); }
    tri(x + 10, y - 21, 12, 6, '#e8343c', '#8e1230'); door(x + 10, y, 4, 6, '#6a3e24'); win(x + 10, y - 14, '#ffe27a', 2, 2);
  };
  LMA.L1 = (x0, y0, t) => {
    const p = LMP.L1, x = p[0], y = p[1];
    smoke(x - 6, y - 21, t, 3, 2, 14);
    const cx = x + 10, cy = y - 18, a = t * 0.035;
    for (let b = 0; b < 4; b++) { const an = a + b * Math.PI / 2, ex = Math.cos(an), ey = Math.sin(an); for (let r = 2; r < 13; r++) R(OUT, cx + ex * r - 1, cy + ey * r - 1, 3, 3); }
    for (let b = 0; b < 4; b++) { const an = a + b * Math.PI / 2, ex = Math.cos(an), ey = Math.sin(an), nx = -ey, ny = ex; for (let r = 2; r < 13; r++) { P('#a86a3a', cx + ex * r, cy + ey * r); if (r > 4) { P('#fff6d8', cx + ex * r + nx * 1.5, cy + ey * r + ny * 1.5); P('#e8dcc8', cx + ex * r + nx * 2.5, cy + ey * r + ny * 2.5); } } }
    R(OUT, cx - 2, cy - 2, 5, 5); R('#ffc93a', cx - 1, cy - 1, 3, 3);
  };
  LM.L2 = (x, y) => { shroom(x - 8, y, 7, REDS); shroom(x + 6, y - 2, 5, ['#6a2a8a', '#b06ae0', '#e8c0ff']); shroom(x + 12, y + 2, 3, REDS); shroom(x - 1, y + 3, 3, ['#a8501a', '#ff9a3c', '#ffd27a']); };
  // a rounded hill (upper half-ellipse) lit from the upper left: p = [dark, mid, light]
  const dome = (x, y, rx, ry, p) => {
    for (let dy = -ry; dy <= 0; dy++) { const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))) + 0.4); R(OUT, x - hw - 1, y + dy - 1, hw * 2 + 3, 2); }
    for (let dy = -ry + 1; dy <= 0; dy++) {
      const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))) + 0.4) - 1; if (hw < 0) continue;
      R(p[1], x - hw, y + dy, hw * 2 + 1, 1);
      const lit = Math.round(hw * 0.5 + dy * 0.3); if (lit > 0) R(p[2], x - hw, y + dy, lit, 1);
      const sh = Math.round(hw * 0.4 - dy * 0.15); if (sh > 0) R(p[0], x + hw - sh + 1, y + dy, sh, 1);
    }
  };
  LM.L3 = (x, y) => { // Crystal Caverns: a stony hill with a glowing cave mouth, crystals all around
    dome(x, y + 1, 21, 20, ['#4a4068', '#7a70a0', '#aaa0cc']);
    for (const [bx, by, r] of [[-12, -9, 3], [6, -15, 2], [12, -6, 3], [-4, -17, 2]]) { ell(x + bx, y + by, r + 1, r, '#5a5080'); R('#c0b8e0', x + bx - r, y + by - r + 1, r, 1); }
    for (let k = 0; k < 11; k++) { const hw = Math.round(7 * Math.sqrt(Math.max(0, 1 - ((10 - k) * (10 - k)) / 100))); R(OUT, x - hw - 1, y - 10 + k, hw * 2 + 3, 1); R(k < 3 ? '#1e3a5a' : '#140c1c', x - hw, y - 10 + k, hw * 2 + 1, 1); }
    R('#3a8ab0', x - 4, y - 2, 9, 3); R('#8ee0ff', x - 2, y - 1, 5, 1);
    crystal(x - 3, y, '#8ee0ff', 5); crystal(x + 3, y, '#d6a8ff', 4);
    crystal(x - 17, y + 2, '#8ee0ff', 11); crystal(x - 12, y + 3, '#d6a8ff', 7); crystal(x + 15, y + 2, '#d6a8ff', 12); crystal(x + 20, y + 3, '#8ee0ff', 7);
  };
  LMA.L3 = (x0, y0, t) => { const [x, y] = LMP.L3; glow(x, y - 3, 6, 4, '#8ee0ff', 0.2 + 0.15 * Math.sin(t * 0.05)); twinkle(x - 17, y - 10, t, 0); twinkle(x + 15, y - 11, t, 3); twinkle(x - 1, y - 5, t, 5, '#ffffff'); };
  LM.L4 = (x, y) => { // stepped pyramid + oasis
    for (let k = 0; k < 6; k++) { const w = 30 - k * 5, yy = y - k * 4; R(OUT, x - (w >> 1) - 1, yy - 4, w + 2, 5); R('#ecc070', x - (w >> 1), yy - 3, w, 3); R('#fde4a0', x - (w >> 1), yy - 3, w, 1); R('#c09058', x + (w >> 1) - 3, yy - 3, 3, 3); }
    door(x, y, 4, 5, '#3a2034');
    ell(x + 20, y + 3, 6, 3, OUT); ell(x + 20, y + 3, 5, 2, '#38a0d0'); R('#78d8e8', x + 17, y + 2, 4, 1);
    palm(x + 24, y + 1, -1, 11); cactus(x - 19, y + 2);
  };
  LM.L5 = (x, y) => { // Grumble Keep
    const S = ['#5a5a7c', '#8a8aa8', '#c0c0d8'];
    tower(x - 18, y - 2, 9, 26, S, { h: 9, c: REDS }); tower(x + 18, y - 2, 9, 26, S, { h: 9, c: REDS });
    box(x - 14, y - 22, 28, 22, S); merlons(x - 14, y - 22, 28, S[1]);
    tower(x, y - 20, 11, 14, S, { h: 10, c: REDS });
    for (let k = 0; k < 5; k++) R('#6a6a8c', x - 12 + (k % 2) * 4 + k * 5, y - 16 + (k % 3) * 5, 3, 1);
    door(x, y, 8, 10, '#2a1631'); R('#5e3a24', x - 4, y - 10, 8, 1); for (let q = -3; q <= 3; q += 2) R('#5e3a24', x + q, y - 9, 1, 9);
    win(x - 18, y - 18); win(x + 18, y - 18); win(x - 1, y - 30);
    emblem(x, y - 21, 'crown');
    pole(x - 18, y - 37, 8); pole(x + 18, y - 37, 8); pole(x, y - 44, 8);
  };
  LMA.L5 = (x0, y0, t) => { const [x, y] = LMP.L5; flagA(x - 18, y - 37, 8, REDS, t); flagA(x + 18, y - 37, 8, REDS, t, 5); flagA(x, y - 44, 8, ['#fff0a0', '#ffc93a', '#d88a18'], t, 9); };

  // ---------------- W2 Wild Frontier ----------------
  LM.L6 = (x, y) => { // Frosty Peaks: a snowy peak, a big igloo and a snowman
    mount(x + 10, y - 6, 34, 30, ['#5868a8', '#88a0d8', '#c8d8f8'], ['#ffffff', '#dce8fc']);
    pine(x + 26, y + 2, ['#204a5a', '#2e6a72', '#4a8a88'], 12, true);
    const ix = x - 4, iy = y + 2;
    dome(ix, iy, 12, 10, ['#88a0d8', '#dce8fc', '#ffffff']);
    for (const [ry, off] of [[-3, 0], [-6, 2], [-9, 1]]) { const hw = Math.floor(11 * Math.sqrt(Math.max(0, 1 - (ry * ry) / 100))); R('#a8bce8', ix - hw, iy + ry, hw * 2 + 1, 1); for (let q = -hw + off; q < hw; q += 5) P('#a8bce8', ix + q, iy + ry + 1); }
    for (let k = 0; k < 6; k++) { const hw = Math.round(4 * Math.sqrt(Math.max(0, 1 - ((5 - k) * (5 - k)) / 25))); R(OUT, ix + 6 - hw - 1, iy - 5 + k, hw * 2 + 3, 1); R(k < 2 ? '#3a4a7a' : '#1a1430', ix + 6 - hw, iy - 5 + k, hw * 2 + 1, 1); }
    const sx = x - 22, sy = y + 3; // snowman
    ball(sx, sy - 3, 4, 3, ['#a8bce8', '#dce8fc', '#ffffff']); ball(sx, sy - 9, 3, 3, ['#a8bce8', '#dce8fc', '#ffffff']);
    P(OUT, sx - 1, sy - 10); P(OUT, sx + 1, sy - 10); R('#ff8a3a', sx + 1, sy - 9, 2, 1); R(OUT, sx - 3, sy - 14, 7, 2); R(OUT, sx - 2, sy - 17, 5, 3); R('#e8343c', sx - 2, sy - 13, 5, 1);
    R(OUT, sx - 7, sy - 8, 3, 1); R(OUT, sx + 5, sy - 8, 3, 1);
  };
  LM.L7 = (x, y) => { // striped lighthouse on the bay
    R(OUT, x - 8, y - 3, 17, 5); R('#8c8cac', x - 7, y - 2, 15, 3); R('#c0c0d8', x - 7, y - 2, 15, 1);
    for (let k = 0; k < 26; k++) { const hw = 3 + Math.round(k / 9); R(OUT, x - hw - 1, y - 28 + k, hw * 2 + 3, 1); }
    for (let k = 0; k < 25; k++) { const hw = 3 + Math.round(k / 9); R(((k / 5) | 0) % 2 ? '#e8343c' : '#fff6d8', x - hw, y - 27 + k, hw * 2 + 1, 1); R(((k / 5) | 0) % 2 ? '#8e1230' : '#c8b8a8', x + hw - 1, y - 27 + k, 2, 1); }
    R(OUT, x - 4, y - 34, 9, 7); R('#2a1631', x - 3, y - 33, 7, 5); R(OUT, x - 5, y - 36, 11, 2); R('#e8343c', x - 4, y - 36, 9, 1); R(OUT, x - 2, y - 38, 5, 2); R('#e8343c', x - 1, y - 38, 3, 1);
    door(x, y - 2, 3, 5); palm(x + 14, y + 2, 1, 11);
  };
  LMA.L7 = (x0, y0, t) => {
    const [x, y] = LMP.L7, ly = y - 31, on = Math.sin(t * 0.03);
    R(on > 0 ? '#fff6c0' : '#ffd84a', x - 2, ly - 1, 5, 3);
    const a = t * 0.03, dir = Math.cos(a) >= 0 ? 1 : -1, len = Math.round(Math.abs(Math.cos(a)) * 46) + 6;
    g.globalAlpha = 0.28;
    for (let k = 3; k < len; k++) { const s = Math.round(k * 0.18); R('#fff6c0', x + dir * k, ly - s, 1, s * 2 + 1); }
    g.globalAlpha = 1;
  };
  LM.L8 = (x, y) => { // cloud temple, floating just off the north shore
    shadow(x, y + 16, 18, 4);
    ball(x - 12, y - 4, 8, 5, ['#c8d8f8', '#eef4ff', '#ffffff']); ball(x + 12, y - 4, 8, 5, ['#c8d8f8', '#eef4ff', '#ffffff']); ball(x, y - 2, 13, 6, ['#c8d8f8', '#eef4ff', '#ffffff']);
    R(OUT, x - 11, y - 10, 23, 3); R('#fff6d8', x - 10, y - 9, 21, 1);
    for (const cx of [-9, -3, 3, 9]) { R(OUT, cx + x - 1, y - 22, 4, 13); R('#fff6d8', cx + x, y - 21, 2, 12); R('#c8b8a8', cx + x + 1, y - 21, 1, 12); }
    R(OUT, x - 12, y - 25, 25, 4); R('#fff6d8', x - 11, y - 24, 23, 2);
    ell(x, y - 28, 7, 4, OUT); ell(x, y - 28, 6, 3, '#ffc93a'); R('#fff0a0', x - 3, y - 30, 3, 1); R('#d88a18', x - 6, y - 26, 13, 1);
  };
  LMA.L8 = (x0, y0, t) => { const [x, y] = LMP.L8; twinkle(x - 6, y - 31, t, 0, '#fff0a0'); twinkle(x + 14, y - 12, t, 4); twinkle(x - 15, y - 9, t, 6); };
  LM.L9 = (x, y) => { // gear works
    box(x - 14, y - 14, 26, 14, ['#4a3438', '#8c6a58', '#b08c70']);
    for (let k = 0; k < 3; k++) { const sx = x - 14 + k * 9; for (let q = 0; q < 6; q++) R(OUT, sx + q, y - 15 - q, 1, 1); for (let q = 0; q < 6; q++) R('#a2a6c8', sx + q, y - 14 - q, 1, q + 1); R(OUT, sx + 6, y - 21, 3, 7); R('#5c5c80', sx + 6, y - 20, 2, 6); }
    for (let k = 0; k < 3; k++) win(x - 11 + k * 8, y - 8, '#ffd27a', 3, 3);
    R(OUT, x + 6, y - 32, 6, 18); R('#6a4c44', x + 7, y - 31, 4, 17); R('#e8343c', x + 7, y - 28, 4, 2); R(OUT, x - 10, y - 26, 5, 12); R('#6a4c44', x - 9, y - 25, 3, 11);
    door(x - 2, y, 6, 7, '#3a2a2a');
  };
  LMA.L9 = (x0, y0, t) => {
    const [x, y] = LMP.L9; smoke(x + 8, y - 34, t, 4, 3, 22); smoke(x - 9, y - 28, t + 25, 3, 2, 16);
    const gx = x + 18, gy = y - 7, a = t * 0.04;
    for (let k = 0; k < 8; k++) { const an = a + k * Math.PI / 4; R(OUT, gx + Math.cos(an) * 7 - 2, gy + Math.sin(an) * 7 - 2, 4, 4); }
    ell(gx, gy, 7, 7, OUT); for (let k = 0; k < 8; k++) { const an = a + k * Math.PI / 4; R('#c8c8e0', gx + Math.cos(an) * 7 - 1, gy + Math.sin(an) * 7 - 1, 2, 2); }
    ell(gx, gy, 6, 6, '#a2a6c8'); ell(gx - 1, gy - 1, 4, 4, '#c8c8e0'); ell(gx, gy, 2, 2, OUT); P('#5c5c80', gx, gy);
  };
  LM.L10 = (x, y) => { // Molten Citadel: a volcano crowned by the Baron's fortress
    mount(x, y + 2, 64, 40, ['#2c1424', '#4e2430', '#7a3a38'], null);
    for (const [lx, ly, ln] of [[-6, -30, 18], [8, -28, 22], [-14, -20, 14]]) for (let k = 0; k < ln; k++) { const xx = x + lx + Math.round(Math.sin(k / 3) * 1.5) + Math.round(lx * k / 40), yy = y + ly + k; R(OUT, xx - 1, yy, 4, 1); R(k < 5 ? '#ffd860' : '#ff6a1e', xx, yy, 2, 1); }
    const S = ['#2a1631', '#4a2a4a', '#6a4060'];
    tower(x - 9, y - 32, 6, 14, S, { h: 6, c: ['#3a1018', '#8e1230', '#e8343c'] }); tower(x + 9, y - 32, 6, 14, S, { h: 6, c: ['#3a1018', '#8e1230', '#e8343c'] });
    box(x - 6, y - 44, 12, 14, S); merlons(x - 6, y - 44, 12, S[1]);
    win(x - 9, y - 41, '#ff9a3c'); win(x + 9, y - 41, '#ff9a3c'); win(x - 1, y - 40, '#ffd860', 3, 4);
    door(x, y, 8, 9, '#140c1c'); emblem(x, y - 22, 'horns', '#3a1018', '#ff6a1e');
    pole(x, y - 54, 8);
  };
  LMA.L10 = (x0, y0, t) => {
    const [x, y] = LMP.L10; smoke(x + 2, y - 52, t, 5, 4, 30, ['#8a8098', '#5c5070', '#3a3048']);
    flagA(x, y - 54, 8, ['#ff9a3c', '#e8343c', '#8e1230'], t);
    const f = Math.sin(t * 0.08) * 0.5 + 0.5; glow(x - 1, y - 40, 4, 3, '#ffd860', 0.2 + f * 0.25);
    for (let k = 0; k < 3; k++) { const ph = ((t / 70) + k / 3) % 1; P(ph < 0.5 ? '#ffd860' : '#ff6a1e', x - 10 + k * 9 + Math.round(Math.sin(ph * 6) * 3), y - 46 - Math.round(ph * 20)); }
  };
  LM.S1 = (x, y) => { // airstrip with a windsock
    R(OUT, x - 22, y - 3, 44, 7); R('#8a8a9c', x - 21, y - 2, 42, 5); for (let k = -18; k < 20; k += 7) R('#fff6d8', x + k, y, 4, 1);
    R(OUT, x + 22, y - 16, 3, 16); R('#c8c8e0', x + 23, y - 15, 1, 15);
  };
  LMA.S1 = (x0, y0, t, i) => {
    const [x, y] = LMP.S1, w = (t >> 4) & 1;
    R(OUT, x + 24, y - 17, 8 - w, 5); R('#ff7a1e', x + 25, y - 16, 2, 3); R('#ffffff', x + 27, y - 16, 2, 3); R('#ff7a1e', x + 29, y - 16, 2 - w, 3);
    if (!(M.mv && M.mode === 'plane')) { spr('plane_back', x - 4, y - 2); spr('plane_front0', x - 4, y - 2); }
  };

  // ---------------- W3 Whispering Wilds ----------------
  LM.L11 = (x, y) => { // giant jungle tree with a tree house
    R(OUT, x - 4, y - 18, 9, 19); R('#6a3e24', x - 3, y - 18, 7, 18); R('#a86a3a', x - 3, y - 18, 2, 18); R(OUT, x - 7, y - 2, 4, 3); R(OUT, x + 4, y - 2, 4, 3);
    ball(x - 9, y - 24, 9, 7, ['#0c5a3c', '#178a4c', '#4cc05a']); ball(x + 9, y - 24, 9, 7, ['#0c5a3c', '#178a4c', '#4cc05a']); ball(x, y - 31, 11, 8, ['#0c5a3c', '#178a4c', '#4cc05a']);
    house(x + 1, y - 12, 10, 6, ['#6a3e24', '#a86a3a', '#d89a5a'], ['#14583c', '#2e9a40', '#7ccc5c'], 5); win(x + 1, y - 16, '#ffe27a', 2, 2);
    for (let k = 0; k < 5; k++) R('#2e9a40', x - 12 + k * 6, y - 18 + (k % 2) * 3, 1, 6 + (k % 3) * 2);
  };
  LM.L12 = (x, y) => { // stilt hut in the mire
    ell(x, y + 1, 14, 4, OUT); ell(x, y + 1, 13, 3, '#2c94a0'); R('#66ccb4', x - 8, y, 6, 1);
    for (const px of [-6, 6]) { R(OUT, x + px - 1, y - 8, 3, 9); R('#5e3a24', x + px, y - 8, 1, 8); }
    house(x, y - 7, 16, 8, ['#4a3a24', '#7a5a34', '#a8804a'], ['#3a4a2a', '#6a7a3a', '#9aa85a'], 7); door(x + 3, y - 7, 3, 5); win(x - 4, y - 12, '#c8f060', 2, 2);
    deadtree(x - 16, y + 2, '#3a4a3a', 11); reed(x + 14, y + 2); reed(x + 10, y + 3);
  };
  LMA.L12 = (x0, y0, t) => { const [x, y] = LMP.L12; for (let k = 0; k < 4; k++) { const a = t * 0.02 + k * 1.7; if (((t >> 4) + k) % 3) P('#e8ff70', x + Math.round(Math.cos(a) * 14), y - 12 + Math.round(Math.sin(a * 1.3) * 6)); } };
  LM.L13 = (x, y) => { // sunken temple in a jungle pool
    ell(x, y - 2, 20, 8, OUT); ell(x, y - 2, 19, 7, '#1c6c88'); ell(x - 2, y - 3, 15, 5, '#2c94a0');
    const S = ['#3a5a5a', '#5a8a7a', '#8ab8a0'];
    for (let k = 0; k < 4; k++) { const w = 24 - k * 6, yy = y - 4 - k * 5; R(OUT, x - (w >> 1) - 1, yy - 5, w + 2, 6); R(S[1], x - (w >> 1), yy - 4, w, 4); R(S[2], x - (w >> 1), yy - 4, w, 1); R(S[0], x + (w >> 1) - 3, yy - 4, 3, 4); }
    door(x, y - 4, 4, 5, '#0c2a2a'); R('#2e9a40', x - 10, y - 9, 1, 5); R('#2e9a40', x + 7, y - 14, 1, 6); R('#2e9a40', x - 4, y - 19, 1, 4);
    R(moodAt(x, y)[3], x - 18, y - 2, 36, 1);
  };
  LMA.L13 = (x0, y0, t) => { const [x, y] = LMP.L13; const f = 0.5 + 0.5 * Math.sin(t * 0.06); g.globalAlpha = 0.4 + f * 0.6; R('#8effd8', x - 1, y - 21, 3, 2); g.globalAlpha = 1; for (let k = 0; k < 3; k++) { const ph = ((t / 60) + k / 3) % 1; P('#e0f4ff', x - 12 + k * 11, y - 3 - Math.round(ph * 4)); } };
  LM.L14 = (x, y) => { // Thunder Falls: a jungle-capped crag with a waterfall into a pool
    const H = 32, hwAt = (k) => 14 + Math.round(Math.sin(k * 0.8) * 1.2 + (k / H) * 5) + (hash(k, 14) < 0.3 ? 1 : 0);
    for (let k = 0; k <= H; k++) { const hw = hwAt(k); R(OUT, x - hw - 1, y - H + k, hw * 2 + 3, 1); }
    for (let k = 1; k <= H; k++) {
      const hw = hwAt(k) - 1, yy = y - H + k;
      R('#74786c', x - hw, yy, hw * 2 + 1, 1); R('#a8a888', x - hw, yy, 3 + (k % 7 < 3 ? 1 : 0), 1); R('#4a4e48', x + hw - 3, yy, 4, 1);
      if (k % 7 === 4) { R('#5a5e58', x - hw + 3, yy, hw * 2 - 6, 1); R('#8a8c7c', x - hw + 3, yy - 1, hw - 4, 1); }
    }
    for (const [vx, vl] of [[-12, 9], [-9, 5], [9, 7], [13, 11]]) for (let q = 0; q < vl; q++) P(q % 3 === 2 ? '#5cbc5c' : '#22804a', x + vx + (q % 4 === 3 ? 1 : 0), y - H + 2 + q);
    R(OUT, x - 6, y - H - 3, 13, H + 3);
    ball(x - 12, y - H, 8, 4, ['#14583c', '#22804a', '#5cbc5c']); ball(x + 12, y - H, 8, 4, ['#14583c', '#22804a', '#5cbc5c']); ball(x - 19, y - H + 3, 4, 3, ['#14583c', '#22804a', '#5cbc5c']); ball(x + 19, y - H + 3, 4, 3, ['#14583c', '#22804a', '#5cbc5c']);
    ell(x, y + 1, 13, 4, OUT); ell(x, y + 1, 12, 3, '#38a0d0'); R('#78d8e8', x - 9, y, 5, 1);
    for (const [rx, ry] of [[-15, 2], [14, 3], [-10, 4]]) ball(x + rx, y + ry, 2, 2, ['#4a4e48', '#74786c', '#a8a888']);
  };
  LMA.L14 = (x0, y0, t) => {
    const [x, y] = LMP.L14;
    for (let yy = y - 34; yy < y; yy++) for (let xx = -5; xx <= 5; xx++) { const v = (yy * 2 - t * 3 + xx * 7) & 15; R(v < 3 ? '#ffffff' : v < 9 ? '#8ed0f8' : '#4a90dc', x + xx, yy, 1, 1); }
    for (let k = 0; k < 6; k++) { const ph = ((t / 20) + k / 6) % 1; R('#ffffff', x - 8 + k * 3, y - 2 - Math.round(Math.sin(ph * Math.PI) * 4), 2, 1); }
    if ((t % 240) < 6) { g.globalAlpha = 0.5; R('#ffffff', x - 18, y - 30, 37, 30); g.globalAlpha = 1; }
  };
  LM.L15 = (x, y) => { // Canopy Crown: Queen Thornelia's palace in a giant tree
    R(OUT, x - 6, y - 26, 13, 27); R('#6a3e24', x - 5, y - 26, 11, 26); R('#a86a3a', x - 5, y - 26, 3, 26);
    for (const [rx, ry, r] of [[-16, -30, 10], [16, -30, 10], [-8, -40, 11], [8, -40, 11], [0, -48, 10]]) ball(x + rx, y + ry, r, r - 2, ['#0c4a34', '#16703e', '#3aa04a']);
    for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI, rx = Math.round(Math.cos(a) * 24), ry = -Math.round(Math.sin(a) * 18) - 30; R(OUT, x + rx - 1, y + ry - 3, 3, 5); R('#8a2070', x + rx, y + ry - 2, 1, 3); }
    for (const [rx, ry] of [[-14, -34], [12, -36], [-4, -50], [6, -44], [-18, -26], [18, -26]]) { R(OUT, x + rx - 2, y + ry - 2, 5, 5); R('#e8343c', x + rx - 1, y + ry - 1, 3, 3); R('#ff8a6a', x + rx - 1, y + ry - 1, 1, 1); }
    door(x, y, 6, 9, '#2a1631'); emblem(x, y - 23, 'rose', '#16703e', '#ff8a6a');
  };
  LMA.L15 = (x0, y0, t) => { const [x, y] = LMP.L15; for (let k = 0; k < 4; k++) { const ph = ((t / 150) + k / 4) % 1; const px = x - 20 + k * 12 + Math.round(Math.sin(ph * 9 + k) * 4), py = y - 46 + Math.round(ph * 46); R(k % 2 ? '#ff8a6a' : '#e8343c', px, py, 2, 1); } };
  LM.S2 = (x, y) => { R(OUT, x - 10, y - 2, 18, 5); for (let q = 0; q < 16; q++) R(q & 1 ? WOOD[2] : WOOD[1], x - 9 + q, y - 1, 1, 3); for (const px of [-9, 6]) { R(OUT, px + x - 1, y + 2, 3, 5); R(WOOD[0], px + x, y + 2, 1, 4); } };
  LMA.S2 = (x0, y0, t) => { const [x, y] = LMP.S2; if (M.mv && M.mode === 'sub') return; const bob = Math.round(Math.sin(t * 0.08)); spr('sub', x + 22, y + 8 + bob); R(moodAt(x + 22, y + 10)[3], x + 4, y + 11 + bob, 37, 1); };

  // ---------------- W4 Spookmoor ----------------
  LM.L16 = (x, y) => { // pumpkin patch with a scarecrow
    for (const [px, py] of [[-10, 2], [-3, 4], [6, 3], [-14, -4], [11, -3]]) pumpkin(x + px, y + py, true);
    ball(x + 2, y - 6, 8, 6, ['#a0400a', '#ff7a1a', '#ffb050']); R(OUT, x, y - 15, 3, 4); R('#3a8a2a', x + 1, y - 15, 1, 3);
    R(OUT, x - 18, y - 22, 3, 22); R('#6a3e24', x - 17, y - 21, 1, 21); R(OUT, x - 25, y - 17, 17, 3); R('#a86a3a', x - 24, y - 16, 15, 1);
    ball(x - 17, y - 25, 3, 3, ['#c8a878', '#e8d4a0', '#fff6d8']); R(OUT, x - 21, y - 29, 9, 2); R('#4a3a24', x - 20, y - 29, 7, 1); R(OUT, x - 19, y - 32, 5, 3); R('#4a3a24', x - 18, y - 31, 3, 2);
    R('#5a4a8a', x - 20, y - 15, 7, 6);
  };
  LMA.L16 = (x0, y0, t) => { const [x, y] = LMP.L16; const f = ((t >> 2) % 7) < 5; R(f ? '#fff0a0' : '#ffc93a', x - 1, y - 8, 2, 2); R(f ? '#fff0a0' : '#ffc93a', x + 4, y - 8, 2, 2); R(f ? '#ffc93a' : '#ff9a3c', x - 1, y - 4, 7, 1); R(f ? '#ffc93a' : '#ff9a3c', x, y - 3, 5, 1); };
  LM.L17 = (x, y) => { // graveyard with a crypt
    for (const [px, py] of [[-16, 2], [-9, 4], [12, 3], [18, -1], [-20, -4]]) grave(x + px, y + py);
    box(x - 8, y - 14, 16, 14, ['#3a3a58', '#6a6a8c', '#9a9ab8']); tri(x, y - 14, 20, 8, '#8a8aa8', '#4a4a68');
    door(x, y, 6, 8, '#140c1c'); R(OUT, x - 1, y - 26, 3, 6); R('#c8c8e0', x, y - 25, 1, 5); R(OUT, x - 3, y - 24, 7, 3); R('#c8c8e0', x - 2, y - 23, 5, 1);
    R(OUT, x - 24, y - 6, 1, 7); R(OUT, x + 23, y - 6, 1, 7); for (let q = -24; q <= 23; q += 3) R(OUT, x + q, y - 4, 1, 1);
  };
  LMA.L17 = (x0, y0, t) => { const [x, y] = LMP.L17; for (let k = 0; k < 2; k++) { const a = t * 0.015 + k * 3, gx = x + Math.round(Math.cos(a) * 18), gy = y - 14 + Math.round(Math.sin(a * 2) * 5); g.globalAlpha = 0.75; R('#e8f0ff', gx - 2, gy - 3, 5, 5); R('#e8f0ff', gx - 3, gy - 1, 7, 3); R('#e8f0ff', gx - 3, gy + 2, 1, 1); R('#e8f0ff', gx + 3, gy + 2, 1, 1); R('#e8f0ff', gx, gy + 2, 1, 1); g.globalAlpha = 1; P(OUT, gx - 1, gy - 1); P(OUT, gx + 1, gy - 1); } };
  LM.L18 = (x, y) => { // Mournwood Manor
    const W = ['#30284c', '#544c74', '#7c7698'];
    box(x - 16, y - 18, 32, 18, W); tower(x - 14, y - 14, 8, 20, W, { h: 9, c: ['#1c1430', '#3a2a58', '#5a4a7a'] }); tower(x + 14, y - 14, 8, 16, W, { h: 8, c: ['#1c1430', '#3a2a58', '#5a4a7a'] });
    tri(x, y - 18, 30, 11, '#5a4a7a', '#3a2a58');
    door(x, y, 6, 8, '#140c1c'); R(OUT, x - 8, y - 34, 3, 7); R('#544c74', x - 7, y - 33, 1, 6);
    deadtree(x + 24, y + 2, '#5a4a6a', 12); deadtree(x - 26, y + 3, '#5a4a6a', 10);
  };
  LMA.L18 = (x0, y0, t) => { const [x, y] = LMP.L18; const W = [[-10, -14], [-4, -14], [4, -14], [10, -14], [-14, -26], [14, -22], [0, -24]]; W.forEach(([wx, wy], k) => { const on = ((t >> 5) * 7 + k * 3) % 5 !== 0; win(x + wx, y + wy, on ? (k % 3 ? '#ffd860' : '#c8f060') : '#2a1631', 2, 3); }); for (let k = 0; k < 2; k++) { const a = t * 0.03 + k * 2.5, bx = x + Math.round(Math.cos(a) * 22), by = y - 36 + Math.round(Math.sin(a * 2) * 4), w = (t >> 3) & 1; R(OUT, bx - 3, by - w, 2, 1); R(OUT, bx + 2, by - w, 2, 1); R(OUT, bx - 1, by, 3, 2); } };
  LM.L19 = (x, y) => { // Tick-Tock Tower
    const W = ['#3a3050', '#6a5a80', '#9a8ab0'];
    box(x - 7, y - 40, 14, 40, W); for (let k = 0; k < 6; k++) R('#4a4060', x - 6 + (k % 2) * 6, y - 36 + k * 6, 4, 1);
    tri(x, y - 40, 18, 14, '#5a4a7a', '#2a1e48'); R(OUT, x - 1, y - 60, 3, 7); R('#ffc93a', x, y - 59, 1, 6);
    ell(x, y - 30, 6, 6, OUT); ell(x, y - 30, 5, 5, '#fff6d8'); ell(x - 1, y - 31, 3, 3, '#ffffff'); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; P('#6a5a80', x + Math.round(Math.cos(a) * 4), y - 30 + Math.round(Math.sin(a) * 4)); }
    door(x, y, 5, 8, '#140c1c'); win(x - 3, y - 16, '#ffd860'); win(x + 2, y - 16, '#ffd860');
  };
  LMA.L19 = (x0, y0, t) => { const [x, y] = LMP.L19; const m = t * 0.02, h = t * 0.0017; line(x, y - 30, x + Math.cos(m - 1.57) * 4, y - 30 + Math.sin(m - 1.57) * 4, OUT); line(x, y - 30, x + Math.cos(h - 1.57) * 3, y - 30 + Math.sin(h - 1.57) * 3, '#e8343c'); P(OUT, x, y - 30); };
  LM.L20 = (x, y) => { // Phantom Opera: a grand domed hall
    const W = ['#3a2a4a', '#6a4a7a', '#9a7aaa'];
    box(x - 22, y - 20, 44, 20, W); R(OUT, x - 24, y - 23, 49, 4); R('#c8a8e0', x - 23, y - 22, 47, 2);
    for (let k = 0; k < 6; k++) { R(OUT, x - 20 + k * 8, y - 19, 4, 19); R('#e8d8f0', x - 19 + k * 8, y - 19, 2, 19); R('#b098c8', x - 18 + k * 8, y - 19, 1, 19); }
    ell(x, y - 30, 14, 10, OUT); ell(x, y - 30, 13, 9, '#5a3a6a'); ell(x - 3, y - 33, 8, 5, '#8a5a9a'); R('#3a2a4a', x - 13, y - 23, 27, 2);
    R(OUT, x - 1, y - 46, 3, 7); R('#ffc93a', x, y - 45, 1, 6); ell(x, y - 46, 2, 2, '#ffc93a');
    door(x, y, 8, 11, '#140c1c'); emblem(x, y - 37, 'mask', '#3a2a4a', '#ffc93a');
  };
  LMA.L20 = (x0, y0, t) => { // two searchlights sweep the night sky over the opera
    const [x, y] = LMP.L20;
    for (let s = -1; s <= 1; s += 2) {
      const a = Math.sin(t * 0.02 + s) * 0.5 + s * 0.4, sa = Math.sin(a), ca = Math.cos(a), bx = x + s * 18, by = y - 44;
      for (let pass = 0; pass < 2; pass++) {
        g.globalAlpha = pass ? 0.22 : 0.13;
        for (let k = 3; k < 60; k++) { const w = pass ? 1 + Math.round(k * 0.12) : 2 + Math.round(k * 0.34); R(pass ? '#fffbe0' : '#ffe8a0', bx + Math.round(sa * k) - (w >> 1), by - Math.round(ca * k * 0.9), w, 1); }
      }
      g.globalAlpha = 1; R(OUT, bx - 2, by - 1, 5, 3); R('#fffbe0', bx - 1, by - 1, 3, 1);
    }
  };
  LM.S3 = (x, y) => { // the witch's crooked tower
    for (let k = 0; k < 24; k++) { const xx = x + Math.round(Math.sin(k / 6) * 2); R(OUT, xx - 5, y - k - 1, 11, 2); }
    for (let k = 0; k < 24; k++) { const xx = x + Math.round(Math.sin(k / 6) * 2); R('#544c74', xx - 4, y - k, 9, 1); R('#7c7698', xx - 4, y - k, 2, 1); }
    tri(x + 2, y - 24, 14, 12, '#6a3a8a', '#3a1c58'); win(x, y - 14, '#c8f060', 2, 3); door(x, y, 3, 5);
  };
  LMA.S3 = (x0, y0, t) => { const [x, y] = LMP.S3; if (M.mv && M.mode === 'broom') return; const bob = Math.round(Math.sin(t * 0.06) * 2); spr('broom', x + 18, y - 4 + bob); twinkle(x + 10, y - 10 + bob, t, 2, '#d6a8ff'); twinkle(x + 26, y - 6 + bob, t, 6); };

  // ---------------- W5 Sugarspire ----------------
  LM.L21 = (x, y) => { gumdrop(x - 8, y - 2, '#ff5a7a'); gumdrop(x + 6, y, '#5ae0a0'); gumdrop(x - 1, y + 3, '#ffd84a'); lolli(x - 16, y + 2, '#9a6aff'); lolli(x + 15, y + 2, '#ff5a9a'); ell(x - 3, y - 8, 9, 7, OUT); ell(x - 3, y - 8, 8, 6, '#ff8ac0'); ell(x - 5, y - 10, 5, 3, '#ffd0e8'); R('#ffffff', x - 7, y - 11, 2, 1); R('#ffffff', x + 1, y - 7, 1, 1); gumdrop(x - 8, y - 2, '#ff5a7a'); };
  LM.L22 = (x, y) => { // chocolate fountain
    ell(x, y, 14, 5, OUT); ell(x, y, 13, 4, '#6e3622'); ell(x - 2, y - 1, 9, 2, '#9a5a34');
    R(OUT, x - 3, y - 18, 7, 18); R('#e8c8a0', x - 2, y - 17, 5, 17); R('#c8a078', x + 1, y - 17, 1, 17);
    ell(x, y - 18, 8, 3, OUT); ell(x, y - 18, 7, 2, '#e8c8a0'); ell(x, y - 26, 5, 2, OUT); ell(x, y - 26, 4, 1, '#e8c8a0'); R(OUT, x - 1, y - 26, 3, 8); R('#e8c8a0', x, y - 25, 1, 7);
    for (const [wx, wy] of [[-16, 2], [14, 3]]) { R(OUT, x + wx - 3, y + wy - 6, 7, 7); R('#e8b878', x + wx - 2, y + wy - 5, 5, 5); R('#c08850', x + wx - 2, y + wy - 3, 5, 1); R('#c08850', x + wx, y + wy - 5, 1, 5); }
  };
  LMA.L22 = (x0, y0, t) => { const [x, y] = LMP.L22; for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 8; k++) { const ph = ((t / 16) + k / 8) % 1, d = 1 + ph * 7; R(ph > 0.6 ? '#6e3622' : '#9a5a34', x + s * Math.round(d), y - 18 + Math.round(ph * ph * 16), 1, 2); } for (let k = 0; k < 6; k++) { const ph = ((t / 12) + k / 6) % 1; R('#9a5a34', x + (k % 2 ? 4 : -4), y - 26 + Math.round(ph * 7), 1, 1); } };
  LM.L23 = (x, y) => { // Toybox Town: block houses and a toy fort
    const bl = (bx, by, c, ch) => { box(bx, by - 8, 8, 8, [J.mixHex(c, OUT, 0.35), c, J.mixHex(c, '#ffffff', 0.5)]); F.draw(g, ch, bx + 2 - ox, by - 7 - oy, { color: '#ffffff' }); };
    bl(x - 20, y + 1, '#e8343c', 'A'); bl(x - 12, y + 2, '#3a8ee8', 'B'); bl(x - 16, y - 8, '#ffc93a', 'C');
    tower(x + 6, y, 10, 22, ['#3a8ee8', '#5ab0ff', '#a8e0ff'], { h: 9, c: ['#8e1230', '#e8343c', '#ff8a6a'] }); tower(x + 17, y + 2, 8, 14, ['#c03a8a', '#ff6ab8', '#ffb8e0'], { h: 7, c: ['#a86a1a', '#ffc93a', '#fff0a0'] });
    door(x + 6, y, 4, 6); win(x + 6, y - 14, '#ffffff');
  };
  LMA.L23 = (x0, y0, t) => { const [x, y] = LMP.L23; const w = (t >> 2) & 3; R(OUT, x + 6 - 4, y - 34, 9, 1); R('#ffc93a', x + 6 - 4 + w, y - 34, 2, 1); R('#ffc93a', x + 6 + 2 - w, y - 34, 2, 1); };
  LM.L24 = (x, y) => { // carnival: Ferris wheel stand and a striped stall
    R(OUT, x - 10, y - 20, 3, 21); R(OUT, x + 8, y - 20, 3, 21); line(x - 9, y, x, y - 20, '#c8c8e0'); line(x + 9, y, x, y - 20, '#c8c8e0');
    R(OUT, x - 24, y - 8, 12, 9); for (let q = 0; q < 10; q++) R(q % 4 < 2 ? '#ff5a7a' : '#fff6d8', x - 23 + q, y - 7, 1, 8); tri(x - 18, y - 8, 14, 6, '#ffd84a', '#d88a18');
  };
  LMA.L24 = (x0, y0, t) => {
    const [x, y] = LMP.L24, cx = x, cy = y - 20, r = 15, a = t * 0.012;
    ring(cx, cy, r + 1, r + 1, OUT); ring(cx, cy, r, r, '#fff6d8');
    for (let k = 0; k < 8; k++) { const an = a + k * Math.PI / 4; line(cx, cy, cx + Math.cos(an) * r, cy + Math.sin(an) * r, '#c8c8e0'); }
    for (let k = 0; k < 8; k++) { const an = a + k * Math.PI / 4, px = Math.round(cx + Math.cos(an) * r), py = Math.round(cy + Math.sin(an) * r); R(OUT, px - 2, py - 1, 5, 5); R(['#ff5a7a', '#5ad8ff', '#ffd84a', '#9a6aff'][k % 4], px - 1, py, 3, 3); }
    ell(cx, cy, 2, 2, OUT); P('#ffc93a', cx, cy);
    for (let k = 0; k < 12; k++) { const an = k * Math.PI / 6 - a * 2; if (((t >> 3) + k) % 3 === 0) P('#ffffff', cx + Math.round(Math.cos(an) * (r - 4)), cy + Math.round(Math.sin(an) * (r - 4))); }
  };
  LM.L25 = (x, y) => { // The Big Top
    for (let k = 0; k < 26; k++) { const hw = Math.round(6 + Math.pow(k / 25, 0.7) * 22); R(OUT, x - hw - 1, y - 30 + k, hw * 2 + 3, 1); }
    for (let k = 0; k < 25; k++) { const hw = Math.round(6 + Math.pow(k / 25, 0.7) * 22); for (let q = -hw; q <= hw; q++) { const st = Math.floor((q / (hw + 1)) * 4 + 8) % 2; R(st ? '#e8343c' : '#fff6d8', x + q, y - 29 + k, 1, 1); } R(OUT, x - hw, y - 29 + k, 1, 1); }
    R('#8e1230', x - 27, y - 4, 55, 1); for (let q = -26; q < 27; q += 4) { R(OUT, x + q, y - 5, 3, 3); R('#ffd84a', x + q, y - 5, 2, 2); }
    R(OUT, x - 6, y - 36, 13, 7); R('#e8343c', x - 5, y - 35, 11, 6); R('#fff6d8', x - 3, y - 35, 2, 6); R('#fff6d8', x + 2, y - 35, 2, 6);
    door(x, y, 10, 13, '#3a1018'); R('#ffd84a', x - 5, y - 13, 10, 1);
    pole(x, y - 44, 9); pole(x - 22, y - 12, 8); pole(x + 22, y - 12, 8);
    // the cannon that shoots Jamie to the moon
    R(OUT, x + 26, y - 4, 10, 6); R('#5c5c80', x + 27, y - 3, 8, 4); for (let k = 0; k < 9; k++) { R(OUT, x + 28 + k, y - 9 - k, 6, 6); } for (let k = 0; k < 9; k++) R(k % 3 ? '#a2a6c8' : '#ffd84a', x + 29 + k, y - 8 - k, 4, 4); R('#2a1631', x + 37, y - 17, 4, 2);
    emblem(x, y - 26, 'jester', '#2a3a8a', '#ffd84a');
  };
  LMA.L25 = (x0, y0, t) => { const [x, y] = LMP.L25; flagA(x, y - 44, 9, ['#fff0a0', '#ffc93a', '#d88a18'], t); flagA(x - 22, y - 12, 8, ['#a8e0ff', '#5ad8ff', '#3a8ee8'], t, 4); flagA(x + 22, y - 12, 8, ['#ffb8e0', '#ff5a9a', '#a8205a'], t, 8); for (let k = 0; k < 7; k++) if (((t >> 3) + k) % 2) P('#fff6c0', x - 24 + k * 8, y - 6); };

  // ---------------- W6 Starfall Reach (the nodes float on little worlds) ----------------
  const rockIsle = (x, y, w, h, p) => { for (let k = 0; k < h; k++) { const hw = Math.round((w / 2) * Math.cos((k / h) * 1.45)); R(OUT, x - hw - 1, y + k, hw * 2 + 3, 2); } for (let k = 0; k < h; k++) { const hw = Math.round((w / 2) * Math.cos((k / h) * 1.45)) - 1; if (hw < 0) continue; R(k < 2 ? p[2] : p[1], x - hw, y + k, hw * 2 + 1, 1); R(p[0], x + hw - Math.max(1, hw >> 1), y + k, Math.max(1, hw >> 1), 1); } };
  // a floating chunk of rock: flat lit top at (x, y), jagged underside, a dithered glow under its tip
  const floatIsle = (x, y, w, p, gc) => {
    const rx = w >> 1, h = Math.round(w * 0.5);
    const hwAt = (k) => { const f = k / h; return Math.round(rx * Math.pow(1 - f, 0.8)) + (k < 3 ? 0 : Math.round((hash(x + k * 7, y) - 0.5) * 4 * f)); };
    if (gc) for (let k = 0; k < 9; k++) { const hw = Math.round(rx * 0.5 * (1 - k / 9)) + 2; for (let q = -hw; q <= hw; q++) if (((q + k) & 1) === 0 && (k < 5 || ((q + k) & 3) === 0)) P(gc, x + q, y + h + k - 2); }
    for (let k = 0; k <= h; k++) { const hw = hwAt(k); if (hw >= 0) R(OUT, x - hw - 1, y + k - 1, hw * 2 + 3, 3); }
    for (let k = 0; k <= h; k++) {
      const hw = hwAt(k); if (hw < 0) continue; const sh = Math.max(1, Math.round(hw * 0.55));
      R(k % 5 === 3 ? p[0] : p[1], x - hw, y + k, hw * 2 + 1, 1); R(p[0], x + hw - sh + 1, y + k, sh, 1);
      if (k % 5 === 3 && hw > 3) R(p[1], x - hw + 1, y + k, 2, 1);
    }
    ell(x, y, rx + 1, 6, OUT); ell(x, y, rx, 5, p[1]); ell(x - 2, y - 1, rx - 3, 3, p[2]); R(p[3] || p[2], x - rx + 4, y - 3, 4, 1);
  };
  const MOONP = ['#5a5a7c', '#9a9ab8', '#d0d0e8', '#f0f0ff'];
  const crater = (x, y, r) => { ell(x, y, r + 1, Math.max(1, r >> 1), '#6a6a8c'); ell(x, y + 1, r, Math.max(1, (r >> 1) - 1) || 1, '#8a8aa8'); R('#e0e0f0', x - r + 1, y + (r >> 1) + 1, r * 2 - 1, 1); };
  LM.L26 = () => { // Moonhop Craters: a cratered moon-rock, a planted flag and a little dome
    const [x, y] = POS.L26;
    floatIsle(x, y + 3, 52, MOONP, '#b8b8e8');
    crater(x - 17, y + 2, 4); crater(x + 18, y + 4, 3); crater(x + 11, y - 1, 2); crater(x - 8, y + 6, 2);
    R(OUT, x - 22, y - 16, 3, 18); R('#e8e0f0', x - 21, y - 15, 1, 16); R(OUT, x - 20, y - 16, 10, 7); R('#5ad8ff', x - 19, y - 15, 8, 5); R('#ffffff', x - 19, y - 15, 8, 1); R('#ffd84a', x - 16, y - 13, 2, 2);
    ell(x + 20, y - 2, 7, 6, OUT); ell(x + 20, y - 2, 6, 5, '#8ee0ff'); ell(x + 18, y - 4, 3, 2, '#e6fbff'); R(OUT, x + 13, y + 1, 15, 3); R('#a2a6c8', x + 14, y + 1, 13, 1);
  };
  LMA.L26 = (x0, y0, t) => { const [x, y] = POS.L26; R(((t >> 4) & 1) ? '#ffd84a' : '#8a6a2a', x + 20, y - 8, 1, 1); twinkle(x - 26, y - 6, t, 3); };
  LM.L27 = () => { // Comet Trail: blue crystal rock under a great comet
    const [x, y] = POS.L27;
    floatIsle(x, y + 3, 44, ['#2a4a7a', '#4a7ab8', '#8ac0f0', '#d8f4ff'], '#5ad8ff');
    for (const [cx, h] of [[-17, 8], [-13, 5], [15, 10], [19, 6]]) crystal(x + cx, y + 2, '#8ae0ff', h);
    // the comet: head up-left of the rock, tail streaming further up-left
    const hx = x - 34, hy = y - 30;
    for (let k = 0; k < 46; k++) { const w = Math.max(0, Math.round(4.5 - k * 0.09)), cx = hx - k, cy = hy - Math.round(k * 0.45); for (let q = -w; q <= w; q++) { const c = k < 10 ? '#e6fbff' : k < 24 ? '#8ae0ff' : '#5a8ae8'; if (k < 16 || ((cx + cy + q) & 1) === 0 || (k < 30 && ((cx + q) & 3))) P(c, cx, cy + q); } }
    ball(hx, hy, 4, 4, ['#8ae0ff', '#e6fbff', '#ffffff']);
  };
  LMA.L27 = (x0, y0, t) => { const [x, y] = POS.L27, hx = x - 34, hy = y - 30; for (let k = 0; k < 8; k++) { const d = (t * 0.6 + k * 6) % 46, px = hx - d, py = hy - d * 0.45 + Math.round(Math.sin(k * 2.1 + t * 0.05) * 3); if (((t >> 2) + k) % 3) P(k & 1 ? '#ffffff' : '#a8e0ff', px, py); } twinkle(hx - 2, hy - 2, t, 1); };
  LM.L28 = () => { // Starlight Station, floating beside its rock
    const [x, y] = POS.L28;
    floatIsle(x, y + 3, 40, ['#4a4a6a', '#7a7a9a', '#b0b0c8', '#e0e0f0'], '#fff0a0');
    const sx = x + 42, sy = y + 22;
    for (let k = 0; k < 18; k++) { R(OUT, x + 14 + k, y + 4 + Math.round(k * 0.5) - 1, 2, 3); } for (let k = 0; k < 18; k++) P('#a2a6c8', x + 14 + k, y + 4 + Math.round(k * 0.5)); // docking arm
    for (const s of [-1, 1]) { const px = s < 0 ? sx - 26 : sx + 9; R(OUT, s < 0 ? sx - 10 : sx + 7, sy - 1, 4, 3); R(OUT, px - 1, sy - 7, 19, 13); R('#2a3a9a', px, sy - 6, 17, 11); for (let q = 0; q < 17; q += 4) R('#5a7ae8', px + q, sy - 6, 1, 11); R('#5a7ae8', px, sy - 1, 17, 1); R('#8ab0ff', px, sy - 6, 17, 1); }
    box(sx - 8, sy - 9, 16, 18, ['#6a7090', '#c8c8e0', '#ffffff']); R('#a2a6c8', sx - 8, sy - 1, 16, 2);
    for (const [wx, wy] of [[-5, -6], [1, -6], [-5, 3], [1, 3]]) { R('#3a3a58', sx + wx, sy + wy, 4, 3); R('#ffd84a', sx + wx, sy + wy, 2, 2); }
    R(OUT, sx - 1, sy - 22, 3, 13); R('#c8c8e0', sx, sy - 21, 1, 12); R(OUT, sx - 4, sy - 17, 9, 3); R('#e8e0f0', sx - 3, sy - 16, 7, 1);
    ring(sx, sy, 24, 5, OUT); ring(sx, sy, 23, 4, '#ffd84a');
    box(sx - 8, sy - 1, 16, 10, ['#6a7090', '#c8c8e0', '#ffffff']); for (const wx of [-5, 1]) { R('#3a3a58', sx + wx, sy + 3, 4, 3); R('#ffd84a', sx + wx, sy + 3, 2, 2); }
  };
  LMA.L28 = (x0, y0, t) => { const [x, y] = POS.L28, sx = x + 42, sy = y + 22; R(((t >> 4) & 1) ? '#ff5a4a' : '#5a1a2a', sx, sy - 23, 1, 1); R(((t >> 4) & 1) ? '#5a1a2a' : '#5aff8a', sx - 4, sy - 17, 1, 1); const a = (t * 0.04) % (Math.PI * 2); P('#ffffff', sx + Math.round(Math.cos(a) * 23), sy + Math.round(Math.sin(a) * 4)); };
  LM.L29 = () => { // Nebula Drift: a pink crystal rock and a ringed planet in the nebula
    const [x, y] = POS.L29;
    floatIsle(x, y + 3, 42, ['#6a2a7a', '#a04aa8', '#e08ad8', '#ffd0f4'], '#ff8ad0');
    for (const [cx, h] of [[-15, 6], [16, 8]]) crystal(x + cx, y + 2, '#ff8ad0', h);
    const px = x - 40, py = y - 22;
    ring(px, py, 25, 6, OUT); ring(px, py, 24, 5, '#d8a85a');
    ball(px, py, 14, 13, ['#8a3a8a', '#d06ab0', '#ffb0e0']); R('#ff8ad0', px - 13, py - 2, 27, 2); R('#a84a98', px - 12, py + 4, 25, 2); R('#ffc8e8', px - 9, py - 8, 8, 1);
    for (let k = -24; k <= 24; k++) { const yy = py + Math.round(Math.sqrt(Math.max(0, 1 - (k * k) / 576)) * 5); P(OUT, px + k, yy + 1); P(k < 0 ? '#ffe27a' : '#d8a85a', px + k, yy); }
  };
  LM.L30 = () => { // The Mothership hovers over its rock, tractor beam down onto the node
    const [x, y0] = POS.L30, y = y0 - 18;
    floatIsle(x, y0 + 3, 44, ['#2a2a48', '#4a4a6a', '#7a7a9a', '#a2a6c8'], '#5aff8a');
    ell(x, y - 8, 36, 10, OUT); ell(x, y - 8, 35, 9, '#5a6080'); ell(x, y - 10, 33, 7, '#a2a6c8'); ell(x - 5, y - 12, 24, 3, '#eef0ff');
    R('#3a3a58', x - 34, y - 6, 69, 2); R(OUT, x - 30, y - 3, 61, 1);
    ell(x, y - 19, 14, 10, OUT); ell(x, y - 19, 13, 9, '#3aa878'); ell(x - 3, y - 22, 8, 5, '#8affc8'); R('#ffffff', x - 7, y - 24, 3, 1);
    emblem(x, y - 30, 'eye', '#1d4a3a', '#8affc8');
  };
  LMA.L30 = (x0, y0, t) => { const [x, yy] = POS.L30, y = yy - 18; for (let k = 0; k < 10; k++) { const on = ((t >> 3) + k) % 3 === 0; R(OUT, x - 29 + k * 6, y - 7, 3, 3); R(on ? '#fff0a0' : ['#ff5a4a', '#5ad8ff', '#5aff8a'][k % 3], x - 28 + k * 6, y - 6, 1, 1); } g.globalAlpha = 0.14 + 0.08 * Math.sin(t * 0.07); for (let k = 0; k < 20; k++) R('#8affc8', x - 5 - (k >> 1), y - 2 + k, 11 + k, 1); g.globalAlpha = 1; };
  LM.S4 = () => { // Asteroid Run: a launch gantry on a rock, the rocket waiting beside the node
    const [x, y] = POS.S4;
    floatIsle(x + 8, y + 3, 56, ['#4a3a5a', '#7a6a8a', '#a898b8', '#d0c8e0'], '#ff9a3c');
    const gx = x + 30, gy = y - 2;
    R(OUT, gx - 12, gy - 2, 26, 4); R('#a2a6c8', gx - 11, gy - 1, 24, 1); R('#ffd84a', gx - 11, gy, 3, 1); R('#ffd84a', gx + 10, gy, 3, 1);
    for (const px of [gx - 10, gx + 11]) { R(OUT, px - 1, gy - 26, 3, 25); R('#c8c8e0', px, gy - 25, 1, 23); for (let q = gy - 24; q < gy - 2; q += 5) R(OUT, px - 2, q, 5, 1); }
    R(OUT, gx - 10, gy - 27, 22, 3); R('#e8343c', gx - 9, gy - 26, 20, 1);
  };
  LMA.S4 = (x0, y0, t) => { const [x, y] = POS.S4, gx = x + 30, gy = y - 2; if (M.mv && M.mode === 'rocket') return; spr('rocket0', gx + 4, gy - 12); smoke(gx - 20, gy - 10, t, 3, 2, 8, ['#ffffff', '#e8e0f0', '#b8b0c8']); };

  // the backdrop of Starfall Reach: nebulae, a ringed giant, the moon, a galaxy, drifting rocks; a cloud bank on the horizon
  const skyFree = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy += 2) for (let xx = x - r; xx <= x + r; xx += 2) { if (xx < 0 || yy < 0 || xx >= MW || yy >= MH) continue; const i = yy * MW + xx; if (T[i] !== 3 || KO[i]) return false; } return true; };
  function paintSpace() {
    // nebulae: a dithered wash of colour over the dark sky (an ImageData pass, stars left alone)
    const NEB = [[1700, 60, 150, 70, [216, 90, 190]], [1200, 50, 130, 55, [70, 170, 200]], [1480, 150, 120, 40, [140, 90, 220]]];
    const x0 = 1000, y0 = 0, w = MW - x0, h = 230, img = g.getImageData(x0, y0, w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x + x0, Y = y + y0, i = Y * MW + X; if (T[i] !== 3) continue;
      const depth = edgeY(X) - Y; if (depth < 40) continue;
      const o = (y * w + x) * 4; if (d[o] + d[o + 1] + d[o + 2] > 520) continue;
      let best = 0, col = null;
      for (const [nx, ny, rx, ry, c] of NEB) {
        const e = 1 - Math.hypot((X - nx) / rx, (Y - ny) / ry); if (e <= 0) continue;
        const n = vnoise(X / 38, Y / 22) * 0.65 + vnoise(X / 13 + 5, Y / 9) * 0.35, v = e * 1.6 * (n - 0.28);
        if (v > best) { best = v; col = c; }
      }
      if (!col) continue;
      const lv = best * Math.min(1, (depth - 40) / 30), b = bay(X, Y);
      const a = lv > 0.42 + b * 0.2 ? 0.5 : lv > 0.16 + b * 0.24 ? 0.28 : 0;
      if (!a) continue;
      d[o] += (col[0] - d[o]) * a; d[o + 1] += (col[1] - d[o + 1]) * a; d[o + 2] += (col[2] - d[o + 2]) * a;
    }
    g.putImageData(img, x0, y0);
    // a ringed gas giant peeking over the top-right corner
    const gx = 1984, gy = 44;
    for (let k = -66; k <= 66; k++) { const yy = gy - Math.round(Math.sqrt(Math.max(0, 1 - (k * k) / 4356)) * 11); R(OUT, gx + k - 1, yy - 1, 3, 3); }
    for (let k = -65; k <= 65; k++) { const yy = gy - Math.round(Math.sqrt(Math.max(0, 1 - (k * k) / 4356)) * 11); R(k < 0 ? '#e8c890' : '#b08a5a', gx + k, yy, 1, 2); }
    ell(gx, gy, 41, 40, OUT);
    for (let dy = -39; dy <= 39; dy++) {
      const hw = Math.floor(40 * Math.sqrt(1 - (dy * dy) / 1600) + 0.35), band = Math.floor((dy + 40 + Math.sin(dy * 0.4) * 2) / 7);
      const base = ['#e8a060', '#c87040', '#f4c890', '#d88850', '#b05a38', '#f0b878', '#c87848', '#a05030', '#e0a068', '#b86840', '#904428', '#c88050'][band % 12];
      R(base, gx - hw, gy + dy, hw * 2 + 1, 1);
      const sh = Math.round(hw * 0.45 + dy * 0.25); if (sh > 0) { for (let q = 0; q < sh; q++) if (q > 4 || ((gx + hw - q + gy + dy) & 1)) P(J.mixHex(base, '#3a1c38', 0.45), gx + hw - q, gy + dy); }
    }
    ell(gx - 14, gy - 15, 9, 5, '#ffe0b0'); R('#fff4dc', gx - 19, gy - 18, 6, 1);
    ell(gx + 8, gy + 10, 6, 3, '#a84a30'); R('#e88a58', gx + 4, gy + 9, 6, 1);
    for (let k = -66; k <= 66; k++) { const yy = gy + Math.round(Math.sqrt(Math.max(0, 1 - (k * k) / 4356)) * 11); R(OUT, gx + k - 1, yy - 1, 3, 3); }
    for (let k = -65; k <= 65; k++) { const yy = gy + Math.round(Math.sqrt(Math.max(0, 1 - (k * k) / 4356)) * 11); R(k < -20 ? '#fff0c8' : k < 30 ? '#e8c890' : '#b08a5a', gx + k, yy - 1, 1, 2); }
    // the moon, a crescent
    const mx = 1176, my = 66;
    ell(mx, my, 19, 19, OUT); ell(mx, my, 18, 18, '#fff0c8'); ell(mx - 4, my - 4, 11, 11, '#fffaf0');
    ell(mx + 9, my - 5, 16, 16, OUT); ell(mx + 10, my - 6, 15, 15, '#1e1448');
    for (const [cx, cy, r] of [[-11, 4, 2], [-7, 11, 3], [-14, -4, 1]]) ell(mx + cx, my + cy, r, r, '#e8d4a0');
    // a far spiral galaxy
    const sx = 1566, sy = 30;
    for (let k = 0; k < 120; k++) { const a = k * 0.11, r = 2 + k * 0.13; for (const s of [0, Math.PI]) { const px = sx + Math.cos(a + s) * r * 1.6, py = sy + Math.sin(a + s) * r * 0.7; P(k < 30 ? '#fff6d8' : k < 70 ? '#c8b0ff' : '#8a70d8', px, py); } }
    ell(sx, sy, 3, 2, '#fff6d8'); R('#ffffff', sx - 1, sy, 3, 1);
    // drifting asteroids (clear of the set-pieces around the nodes)
    const [c27x, c27y] = POS.L27; keep(c27x - 86, c27y - 60, 72, 40);
    const [c28x, c28y] = POS.L28; keep(c28x + 8, c28y - 6, 66, 56);
    const [c29x, c29y] = POS.L29; keep(c29x - 70, c29y - 42, 60, 36);
    const [c30x, c30y] = POS.L30; keep(c30x - 42, c30y - 62, 84, 70);
    seed = 606;
    for (let k = 0; k < 28; k++) {
      const x = 1000 + Math.floor(rnd() * 1000), y = 8 + Math.floor(rnd() * 190), r = 2 + Math.floor(rnd() * 4);
      if (edgeY(x) - y < 30 || !skyFree(x, y, r + 8)) continue;
      ball(x, y, r + 1, r, ['#4a3a5a', '#7a6a8a', '#b0a0c0']); if (r > 3) P('#3a2a4a', x + 1, y + 1);
      keep(x - r - 4, y - r - 4, r * 2 + 8, r * 2 + 8);
    }
    // big four-point stars
    seed = 909;
    for (let k = 0; k < 70; k++) {
      const x = 960 + Math.floor(rnd() * 1080), y = 4 + Math.floor(rnd() * 200), big = rnd() < 0.35;
      if (edgeY(x) - y < 34 || !skyFree(x, y, 4)) continue;
      const c = rnd() < 0.5 ? '#fff6d8' : rnd() < 0.5 ? '#c8d8ff' : '#ffd0f0';
      R(c, x - 1, y, 3, 1); R(c, x, y - 1, 1, 3); if (big) { P(c, x - 2, y); P(c, x + 2, y); P(c, x, y - 2); P(c, x, y + 2); P('#ffffff', x, y); }
    }
    // a bank of sunset-lit clouds sits on the horizon, in clumps of puffs
    seed = 4242;
    const puff = (px, r, lift, pal) => {
      const base = Math.round(edgeY(px)) + 3 - lift, cy = base - Math.round(r * 0.7);
      if (base < 8) return;
      for (let dy = -r - 1; dy <= r; dy++) { const yy = cy + dy; if (yy > base) break; const hw = Math.floor((r + 1) * 1.3 * Math.sqrt(Math.max(0, 1 - (dy * dy) / ((r + 1) * (r + 1))))); R(pal[0], px - hw, yy, hw * 2 + 1, 1); }
      for (let dy = -r; dy <= r; dy++) { const yy = cy + dy; if (yy >= base) break; const hw = Math.floor(r * 1.3 * Math.sqrt(Math.max(0, 1 - (dy * dy) / (r * r)))) - 1; if (hw < 0) continue; R(dy < -r * 0.35 ? pal[2] : pal[1], px - hw, yy, hw * 2 + 1, 1); if (dy >= -r * 0.35 && dy < -r * 0.35 + 1 && hw > 2) { for (let q = -hw; q <= hw; q += 2) P(pal[2], px + q, yy); } }
      if (r > 5) { ell(px - Math.round(r * 0.4), cy - Math.round(r * 0.45), Math.round(r * 0.35), Math.max(1, Math.round(r * 0.2)), pal[3]); }
    };
    const BACK = ['#a060a8', '#e0a0c8', '#f8c8dc', '#fff0f4'], FRONT = ['#b870b0', '#f4b8d4', '#ffe0ec', '#ffffff'];
    for (let x = 962; x < MW + 20;) {
      const n = 2 + Math.floor(rnd() * 3); let px = x;
      for (let q = 0; q < n; q++) { const mid = 1 - Math.abs(q - (n - 1) / 2) / n, r = Math.round(4 + rnd() * 4 + mid * 8); puff(px, r, 0, BACK); px += Math.round(r * (1.2 + rnd() * 0.6)); }
      if (rnd() < 0.6) { const fx = x + Math.round((px - x) * (0.2 + rnd() * 0.6)); puff(fx, 3 + Math.floor(rnd() * 4), -2, FRONT); }
      x = px + Math.floor(rnd() * 30) - 6;
    }
  }

  // ---------------- W7 Abyssal Coast ----------------
  LM.L31 = (x, y) => { // coral gardens and a giant clam
    for (const [cx, c] of [[-14, '#ff7a9a'], [-8, '#ffb040'], [10, '#c87aff'], [16, '#ff7a9a']]) coral(x + cx, y + 2, c);
    ell(x, y - 3, 8, 5, OUT); ell(x, y - 3, 7, 4, '#c8a8e0'); ell(x - 1, y - 4, 5, 2, '#f0e0ff'); for (let q = -6; q <= 6; q += 3) R('#9a7ab8', x + q, y - 6, 1, 5);
    R(OUT, x - 7, y - 11, 15, 6); R('#c8a8e0', x - 6, y - 10, 13, 4); R('#f0e0ff', x - 6, y - 10, 13, 1);
  };
  LMA.L31 = (x0, y0, t) => { const [x, y] = LMP.L31; R('#ffffff', x - 1, y - 5, 3, 2); twinkle(x, y - 6, t, 0); for (let k = 0; k < 3; k++) { const ph = ((t / 60) + k / 3) % 1; P('#e0f4ff', x - 12 + k * 12, y - 2 - Math.round(ph * 10)); } };
  LM.L32 = (x, y) => { // a wreck on the rocks
    rock(x - 14, y + 2, ['#1e2440', '#3c4866', '#64748e'], 5); rock(x + 12, y + 3, ['#1e2440', '#3c4866', '#64748e'], 4);
    for (let k = 0; k < 9; k++) { const w = 22 - k; R(OUT, x - 12 + k, y - 2 - k, w + 2, 3); }
    for (let k = 0; k < 9; k++) { const w = 22 - k; R(k % 3 === 0 ? '#5e3a24' : '#8a5a34', x - 11 + k, y - 1 - k, w, 1); }
    R(OUT, x - 1, y - 30, 3, 22); R('#6a3e24', x, y - 29, 1, 21); R(OUT, x - 8, y - 24, 14, 2); R('#6a3e24', x - 7, y - 24, 12, 1);
    R(OUT, x - 7, y - 22, 9, 9); R('#c8b8a8', x - 6, y - 21, 7, 7); R('#a89888', x - 3, y - 18, 3, 4); R('#c8b8a8', x - 6, y - 14, 3, 1);
    R(moodAt(x, y + 4)[3], x - 16, y + 1, 30, 1);
  };
  LMA.L32 = (x0, y0, t) => { const [x, y] = LMP.L32; const w = (t >> 4) & 1; R(OUT, x + 1, y - 34, 6 - w, 4); R('#2a1631', x + 2, y - 33, 4 - w, 2); P('#fff6d8', x + 3, y - 33); };
  LM.L33 = (x, y) => { // Stormbreak Cliffs lighthouse
    R(OUT, x - 9, y - 6, 19, 7); R('#3c4866', x - 8, y - 5, 17, 5); R('#64748e', x - 8, y - 5, 17, 1);
    for (let k = 0; k < 24; k++) { const hw = 3 + Math.round(k / 9); R(OUT, x - hw - 1, y - 30 + k, hw * 2 + 3, 1); }
    for (let k = 0; k < 23; k++) { const hw = 3 + Math.round(k / 9); R(((k / 4) | 0) % 2 ? '#3a4a6a' : '#c8d0e0', x - hw, y - 29 + k, hw * 2 + 1, 1); }
    R(OUT, x - 4, y - 36, 9, 7); R('#2a1631', x - 3, y - 35, 7, 5); R(OUT, x - 5, y - 38, 11, 2); R(OUT, x - 2, y - 40, 5, 2);
  };
  LMA.L33 = (x0, y0, t) => {
    const [x, y] = LMP.L33, ly = y - 33;
    R('#fff6c0', x - 2, ly - 1, 5, 3);
    const a = -t * 0.025, dir = Math.cos(a) >= 0 ? 1 : -1, len = Math.round(Math.abs(Math.cos(a)) * 44) + 6;
    g.globalAlpha = 0.25; for (let k = 3; k < len; k++) { const s = Math.round(k * 0.18); R('#fff6c0', x + dir * k, ly - s, 1, s * 2 + 1); } g.globalAlpha = 1;
  };
  LM.L34 = (x, y) => { // Sky Ruins on a floating rock
    rockIsle(x, y - 8, 40, 14, ['#3c4866', '#7484a0', '#a8b8d0']);
    for (const [cx, h] of [[-12, 14], [-4, 8], [6, 16], [14, 6]]) { R(OUT, x + cx - 2, y - 8 - h, 5, h + 1); R('#e8e0d0', x + cx - 1, y - 8 - h, 3, h); R('#b8b0a0', x + cx + 1, y - 8 - h, 1, h); R(OUT, x + cx - 3, y - 9 - h, 7, 2); }
    R(OUT, x + 4, y - 26, 13, 3); R('#e8e0d0', x + 5, y - 25, 11, 1);
  };
  LMA.L34 = (x0, y0, t) => { const [x, y] = LMP.L34; for (let k = 0; k < 3; k++) { const ph = ((t / 90) + k / 3) % 1; R('#7484a0', x - 10 + k * 10, y + 8 + Math.round(ph * 14), 2, 2); } };
  LM.L35 = (x, y) => { // Kraken's Lair: a skull rock in a whirlpool
    ell(x, y + 2, 30, 10, OUT); ell(x, y + 2, 29, 9, '#12305e');
    ball(x, y - 12, 18, 15, ['#1e2440', '#3c4866', '#64748e']);
    ell(x - 7, y - 14, 5, 5, OUT); ell(x + 7, y - 14, 5, 5, OUT); R(OUT, x - 2, y - 8, 5, 4); P(OUT, x, y - 9);
    R(OUT, x - 8, y - 2, 17, 6); for (let q = -7; q <= 7; q += 3) R('#c8d0e0', x + q, y - 1, 2, 3);
    emblem(x, y - 30, 'skull', '#12305e', '#ffd84a');
  };
  LMA.L35 = (x0, y0, t) => {
    const [x, y] = LMP.L35;
    for (let k = 0; k < 3; k++) { const r = 8 + k * 7, a = t * (0.05 - k * 0.01); for (let q = 0; q < 6; q++) { const an = a + q * 1.05; R(k ? '#3aa0a8' : '#d0fff0', x + Math.round(Math.cos(an) * r * 1.6) - 1, y + 2 + Math.round(Math.sin(an) * r * 0.5), 3, 1); } }
    const f = (Math.sin(t * 0.09) + 1) / 2; R(f > 0.5 ? '#ff5a4a' : '#a8302a', x - 8, y - 15, 2, 2); R(f > 0.5 ? '#ff5a4a' : '#a8302a', x + 7, y - 15, 2, 2);
    for (const [tx, ph] of [[-30, 0], [28, 2.2]]) { const up = Math.max(0, Math.sin(t * 0.03 + ph)) * 14; for (let k = 0; k < up; k++) { const xx = x + tx + Math.round(Math.sin(k / 3 + t * 0.05) * 2); R(OUT, xx - 2, y - k, 5, 2); R('#a84a98', xx - 1, y - k, 3, 1); if (k % 3 === 0) P('#ffb0e0', xx, y - k); } }
  };

  // ---------------- W8 Velscour's Dominion ----------------
  LM.L36 = (x, y) => { for (const [px, py, h] of [[-10, 2, 12], [4, -2, 15], [14, 3, 9]]) deadtree(x + px, y + py, '#2a2230', h); rock(x - 2, y + 4, ['#281e38', '#4c4458', '#7a707c'], 4); for (let k = 0; k < 4; k++) { R(OUT, x - 16 + k * 9, y + 5, 6, 2); R('#ff5a1e', x - 15 + k * 9, y + 5, 4, 1); } };
  LMA.L36 = (x0, y0, t) => { const [x, y] = LMP.L36; for (let k = 0; k < 6; k++) { const ph = ((t / 80) + k / 6) % 1; if (ph < 0.85) P(ph < 0.4 ? '#ffd860' : '#ff5a1e', x - 15 + k * 6 + Math.round(Math.sin(ph * 7 + k) * 3), y + 3 - Math.round(ph * 26)); } };
  LM.L37 = (x, y) => { // a giant rib cage
    for (let k = 0; k < 5; k++) { const rx = x - 16 + k * 8, h = 18 - Math.abs(k - 2) * 2; for (let q = 0; q < h; q++) { const xx = rx + Math.round(Math.sin((q / h) * Math.PI) * 4); R(OUT, xx - 1, y - q - 1, 4, 3); } }
    for (let k = 0; k < 5; k++) { const rx = x - 16 + k * 8, h = 18 - Math.abs(k - 2) * 2; for (let q = 0; q < h; q++) { const xx = rx + Math.round(Math.sin((q / h) * Math.PI) * 4); R(q % 5 === 0 ? '#c8bca0' : '#f4ecd8', xx, y - q, 2, 1); } }
    R(OUT, x - 20, y - 18, 40, 4); R('#e4dcc8', x - 19, y - 17, 38, 2); for (let q = -18; q < 19; q += 4) R('#b0a090', x + q, y - 17, 1, 2);
    ball(x + 24, y - 10, 7, 6, ['#b0a090', '#e4dcc8', '#fff6e8']); R(OUT, x + 21, y - 12, 3, 3); R(OUT, x + 26, y - 12, 3, 3); R(OUT, x + 23, y - 6, 4, 2);
  };
  LMA.L37 = (x0, y0, t) => { const [x, y] = LMP.L37; const on = ((t >> 4) & 3) !== 0; R(on ? '#ff5a4a' : '#8e1230', x + 22, y - 11, 1, 1); R(on ? '#ff5a4a' : '#8e1230', x + 27, y - 11, 1, 1); };
  LM.L38 = (x, y) => { for (const [cx, h, w] of [[-12, 16, 7], [-3, 26, 9], [8, 20, 8], [16, 12, 6]]) { tri(x + cx, y, w, h, '#5a4078', '#241a3c'); R('#b07ae0', x + cx - 1, y - h + 4, 1, h - 6); } };
  LMA.L38 = (x0, y0, t) => { const [x, y] = LMP.L38; const f = 0.5 + 0.5 * Math.sin(t * 0.05); glow(x - 3, y - 14, 10, 14, '#b07ae0', 0.08 + 0.1 * f); twinkle(x - 3, y - 22, t, 0, '#e8c0ff'); twinkle(x + 8, y - 14, t, 4, '#e8c0ff'); };
  LM.L39 = (x, y) => { // two horned crags with the echo gap between them
    for (const s of [-1, 1]) { tri(x + s * 12, y, 16, 26, '#6a626c', '#2a2230'); for (let k = 0; k < 8; k++) { R(OUT, x + s * (12 + k) - 1, y - 26 - k + Math.round(k * k / 6) - 1, 3, 3); } for (let k = 0; k < 8; k++) R('#c8bca0', x + s * (12 + k), y - 26 - k + Math.round(k * k / 6), 1, 1); }
  };
  LMA.L39 = (x0, y0, t) => { const [x, y] = LMP.L39; for (let k = 0; k < 3; k++) { const ph = ((t / 60) + k / 3) % 1; g.globalAlpha = 1 - ph; ring(x, y - 12, Math.round(2 + ph * 14), Math.round(2 + ph * 10), '#ff8a6a'); g.globalAlpha = 1; } };
  LM.L40 = (x, y) => { // the Demon Lord's dark castle with its throne tower
    const D = ['#140c24', '#2a1c40', '#4a3460'], RF = ['#2a0a18', '#5a1028', '#8e1a38'];
    tower(x - 26, y + 2, 9, 30, D, { h: 14, c: RF }); tower(x + 26, y + 2, 9, 30, D, { h: 14, c: RF });
    tower(x - 16, y - 4, 10, 36, D, { h: 16, c: RF }); tower(x + 16, y - 4, 10, 36, D, { h: 16, c: RF });
    box(x - 22, y - 26, 44, 26, D); merlons(x - 22, y - 26, 44, D[1]);
    box(x - 7, y - 64, 14, 40, D); tri(x, y - 64, 20, 20, '#8e1a38', '#2a0a18');
    for (let k = 0; k < 4; k++) { R(OUT, x - 10 - k, y - 64 - k * 3, 2, 3); R(OUT, x + 9 + k, y - 64 - k * 3, 2, 3); }
    R(OUT, x - 2, y - 94, 5, 12); R('#5a1028', x - 1, y - 93, 3, 11);
    door(x, y, 10, 14, '#000000'); R('#3a0a10', x - 4, y - 13, 8, 1);
    emblem(x, y - 22, 'demon', '#2a0a18', '#ff5a1e');
  };
  LMA.L40 = (x0, y0, t) => {
    const [x, y] = LMP.L40, f = 0.5 + 0.5 * Math.sin(t * 0.06);
    glow(x, y - 84, 9, 9, '#ff3a2a', 0.15 + f * 0.2); glow(x, y - 84, 5, 5, '#ffb040', 0.2 + f * 0.25);
    R(OUT, x - 3, y - 88, 7, 7); R('#ff5a1e', x - 2, y - 87, 5, 5); R('#ffd860', x - 1, y - 86, 3, 3); if (f > 0.7) R('#ffffff', x, y - 85, 1, 1);
    const W = [[-16, -32], [16, -32], [-26, -22], [26, -22], [-1, -54], [-1, -44], [-10, -14], [9, -14]];
    W.forEach(([wx, wy], k) => { const on = ((t >> 4) + k * 5) % 9 !== 0; R(OUT, x + wx - 1, y + wy - 1, 4, 5); R(on ? (k === 4 ? '#ffd860' : '#ff5a1e') : '#5a1028', x + wx, y + wy, 2, 3); if (on) P('#ffd860', x + wx, y + wy); });
    for (let k = 0; k < 4; k++) { const a = t * 0.025 + k * 1.6, bx = x + Math.round(Math.cos(a) * (30 + k * 4)), by = y - 70 + Math.round(Math.sin(a * 1.7) * 10), w = ((t >> 3) + k) & 1; R(OUT, bx - 3, by - w, 2, 1); R(OUT, bx + 2, by - w, 2, 1); R(OUT, bx - 1, by, 3, 2); R('#ff5a4a', bx, by, 1, 1); }
  };
  LM.S5 = (x, y) => { rock(x - 8, y + 2, ['#281e38', '#4c4458', '#7a707c'], 6); rock(x + 6, y + 3, ['#281e38', '#4c4458', '#7a707c'], 4); };
  LMA.S5 = (x0, y0, t) => { const [x, y] = LMP.S5; if (M.mv && M.mode === 'dragon') return; const b = Math.round(Math.sin(t * 0.05)); spr('dragon_wing' + ((t >> 5) & 1), x - 2, y - 6 + b); spr('dragon_body', x, y - 6 + b); if ((t % 150) < 40) smoke(x + 26, y - 16, t, 2, 2, 8, ['#ff9a3c', '#ffd860', '#8a8098']); };

  function computeLandmarkSpots() {
    for (const k in OFFS) {
      const n = NODES.find((q) => q && q.key === k); if (!n) continue;
      LMP[k] = [n.x + OFFS[k][0], n.y + OFFS[k][1]];
      const nn = n.st.kind === 'level' && n.st.n % 5 === 0;
      LMS[k] = nn ? SIZE.boss : SIZE.small;
    }
  }

  deco.paint.push(computeLandmarkSpots, paintTrails, paintBridges, paintDocks, markKeepOut, paintSpace, paintScatter);


  // ======================= LIFE: things that move around the world =======================
  // closed routes through open water / the air, sampled by arc length
  const ROUTES = {
    boatW1: [[600, 650], [650, 760], [630, 860], [600, 960], [500, 990], [660, 990], [688, 880], [676, 720]],
    boatW1b: [[250, 640], [330, 680], [420, 700], [380, 760], [250, 770], [200, 700]],
    boatW2: [[620, 60], [760, 40], [880, 90], [840, 150], [720, 130], [590, 120]],
    boatW5: [[1580, 470], [1640, 560], [1620, 640], [1560, 620], [1590, 540]],
    boatW7: [[1340, 980], [1460, 990], [1520, 950], [1420, 960]],
    ship: [[690, 300], [740, 150], [900, 110], [1060, 170], [1180, 240], [1200, 300], [1060, 220], [880, 170], [700, 200]],
    ghost: [[1160, 520], [1220, 600], [1200, 700], [1150, 640], [1140, 560]],
    balloon: [[380, 640], [500, 600], [620, 560], [560, 470], [440, 520], [360, 580]],
    gulls1: [[520, 760], [600, 800], [560, 860], [480, 820]],
    gulls2: [[60, 480], [130, 520], [90, 580], [30, 540]],
    gulls3: [[740, 860], [800, 900], [760, 960], [700, 920]],
    gulls4: [[1380, 680], [1460, 640], [1520, 680], [1440, 720]],
  };
  const SEA_SPOTS = { whale: [[600, 960], [560, 70], [1250, 980]], dolphin: [[330, 690], [1600, 590], [690, 940]], serpent: [[1460, 975]] };
  const routes = {};
  function buildRoutes() {
    const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    for (const k in ROUTES) {
      const c = ROUTES[k], n = c.length, pts = [], len = [];
      for (let i = 0; i < n; i++) {
        const p0 = c[(i - 1 + n) % n], p1 = c[i], p2 = c[(i + 1) % n], p3 = c[(i + 2) % n];
        const m = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3);
        for (let q = 0; q < m; q++) { const t = q / m; pts.push({ x: cr(p0[0], p1[0], p2[0], p3[0], t), y: cr(p0[1], p1[1], p2[1], p3[1], t) }); }
      }
      let L = 0; pts.forEach((p, i) => { if (i) L += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); len.push(L); });
      L += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
      routes[k] = { pts, len, total: L };
    }
  }
  const RQ = { x: 0, y: 0, dx: 1, dy: 0 };
  const along = (r, s, out = RQ) => {
    s = ((s % r.total) + r.total) % r.total;
    const len = r.len, pts = r.pts; let lo = 0, hi = len.length - 1;
    if (s >= len[hi]) { const a = pts[hi], b = pts[0], f = (s - len[hi]) / Math.max(1e-6, r.total - len[hi]); out.x = a.x + (b.x - a.x) * f; out.y = a.y + (b.y - a.y) * f; out.dx = b.x - a.x; out.dy = b.y - a.y; return out; }
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (len[mid] <= s) lo = mid; else hi = mid; }
    const a = pts[lo], b = pts[hi], f = (s - len[lo]) / Math.max(1e-6, len[hi] - len[lo]);
    out.x = a.x + (b.x - a.x) * f; out.y = a.y + (b.y - a.y) * f; out.dx = b.x - a.x; out.dy = b.y - a.y;
    return out;
  };
  const routeCheck = () => { build(); buildRoutes(); const bad = []; for (const k in routes) { if (k.startsWith('gull') || k === 'balloon') continue; for (const p of routes[k].pts) { const i = Math.round(p.y) * MW + Math.round(p.x); if (T[i] !== 0 || DS[i] < 5) { bad.push(k + '@' + Math.round(p.x) + ',' + Math.round(p.y) + ' T' + T[i] + ' DS' + DS[i]); break; } } } for (const k in SEA_SPOTS) for (const [x, y] of SEA_SPOTS[k]) { const i = y * MW + x; if (T[i] !== 0 || DS[i] < 8) bad.push(k + '@' + x + ',' + y + ' DS' + DS[i]); } return bad; };

  // ======================= VEHICLES (Jamie's rides; anchor = his feet) =======================
  // outlined spans: rows of [left, right] from y0 down, filled per row (fills[k] or the last one)
  const spans = (rows, y0, fills) => {
    rows.forEach(([a, b], k) => R(OUT, a - 1, y0 + k - 1, b - a + 3, 3));
    rows.forEach(([a, b], k) => R(fills[Math.min(k, fills.length - 1)], a, y0 + k, b - a + 1, 1));
  };
  const PAL = J.ITEM_PAL;
  function makeVehicles() {
    // sailboat: sail behind Jamie, hull in front of his legs
    mk('boat_hull', 30, 12, 14, 8, () => {
      spans([[-13, 12], [-13, 13], [-12, 12], [-11, 11], [-9, 9], [-7, 6]], -6, ['#ffb26a', '#e8343c', '#c8955a', '#a86a3a', '#8a5030', '#6a3424']);
      R(OUT, 13, -9, 2, 4); R('#c8955a', 13, -8, 1, 2);
      R('#5e3a24', -9, -3, 2, 1); R('#5e3a24', -1, -3, 2, 1); R('#5e3a24', 7, -3, 2, 1);
      R('#fff6d8', -11, -5, 5, 1);
    });
    mk('boat_sail', 18, 40, 2, 36, () => {
      R(OUT, 0, -36, 4, 31); R('#8a5030', 1, -35, 2, 30); R('#c8955a', 1, -35, 1, 30);
      for (let k = 0; k < 23; k++) { const w = Math.round((k / 22) * 10); R(OUT, 3, -33 + k, w + 3, 1); }
      R(OUT, 3, -10, 13, 1);
      for (let k = 1; k < 23; k++) { const w = Math.round((k / 22) * 10); R(k > 13 && k < 18 ? '#e8343c' : '#fff6d8', 4, -33 + k, w, 1); if (w > 3) R(k > 13 && k < 18 ? '#8e1230' : '#e0d4c0', 4 + w - 2, -33 + k, 2, 1); }
      R(OUT, 4, -39, 6, 4); R('#ffc93a', 4, -38, 5, 2);
    });
    // biplane
    mk('plane_back', 40, 34, 18, 30, () => {
      R(OUT, 0, -28, 18, 4); R('#ffc93a', 1, -27, 16, 2); R('#fff0a0', 1, -27, 16, 1);
      R(OUT, 2, -25, 3, 14); R('#a2a6c8', 3, -25, 1, 14); R(OUT, 13, -25, 3, 14); R('#a2a6c8', 14, -25, 1, 14);
      R(OUT, -18, -20, 6, 9); R('#e8343c', -17, -19, 4, 8); R('#ff8a6a', -17, -19, 1, 8);
    });
    for (let f = 0; f < 2; f++) mk('plane_front' + f, 42, 22, 20, 14, () => {
      spans([[-17, 13], [-17, 14], [-16, 15], [-15, 15], [-13, 14], [-10, 12], [-6, 9]], -11, ['#ff8a6a', '#e8343c', '#e8343c', '#e8343c', '#c02a3a', '#8e1230', '#8e1230']);
      R(OUT, 15, -11, 5, 7); R('#a2a6c8', 16, -10, 3, 5); R('#eef0ff', 16, -10, 1, 2);
      R(OUT, -7, -6, 20, 4); R('#ffc93a', -6, -5, 18, 2); R('#fff0a0', -6, -5, 18, 1);
      R('#fff6d8', -14, -9, 3, 3); R('#ffc93a', -13, -8, 1, 1);
      if (f) { R(OUT, 19, -17, 3, 19); R('#eef0ff', 20, -16, 1, 17); } else { R(OUT, 19, -10, 3, 5); R('#eef0ff', 20, -9, 1, 3); R('rgba(238,240,255,0.5)', 20, -17, 1, 19); }
    });
    // submarine: tower around Jamie, hull half under water
    mk('sub', 44, 30, 20, 22, () => {
      R(OUT, 6, -20, 3, 10); R('#a2a6c8', 7, -19, 1, 9); R(OUT, 6, -21, 7, 3); R('#a2a6c8', 7, -20, 5, 1); R('#8ee0ff', 11, -20, 1, 1);
      spans([[-7, 6], [-7, 6], [-7, 6], [-7, 6], [-7, 6], [-7, 6]], -10, ['#fff0a0', '#ffc93a']);
      R('#d88a18', 4, -10, 3, 6);
      spans([[-14, 12], [-17, 16], [-18, 17], [-18, 18], [-17, 17], [-15, 14]], -4, ['#fff0a0', '#ffc93a', '#ffc93a', '#d88a18', '#d88a18', '#9a5a14']);
      for (const px of [-11, -3, 5]) { R(OUT, px - 1, -2, 5, 5); R('#8ee0ff', px, -1, 3, 3); R('#e6fbff', px, -1, 1, 1); }
      R(OUT, -21, -3, 4, 5); R('#a2a6c8', -20, -2, 2, 3);
    });
    // broomstick with a straw tail
    mk('broom', 46, 16, 16, 6, () => {
      R(OUT, -14, -6, 30, 4); R('#a86a3a', -13, -5, 28, 2); R('#d89a5a', -13, -5, 28, 1);
      R(OUT, 15, -7, 3, 6); R('#6a3424', 16, -6, 1, 4);
      for (let k = 0; k < 7; k++) { const yy = -9 + k * 2, ww = 13 - Math.abs(k - 3) * 2; R(OUT, -16 - ww, yy - 1, ww + 2, 3); }
      for (let k = 0; k < 7; k++) { const yy = -9 + k * 2, ww = 13 - Math.abs(k - 3) * 2; R(k % 2 ? '#d88a18' : '#ffc93a', -15 - ww, yy, ww, 1); R('#fff0a0', -15 - ww, yy, 2, 1); }
      R(OUT, -17, -8, 4, 9); R('#8a2070', -16, -7, 2, 7);
    });
    // rocket: Jamie's head shows in the glass dome
    for (let f = 0; f < 2; f++) mk('rocket' + f, 56, 30, 30, 20, () => {
      const fl = f ? 7 : 4;
      R(OUT, -22 - fl, -9, fl + 3, 8); R('#ff9a3c', -21 - fl, -8, fl + 1, 6); R('#ffd27a', -19 - fl + 2, -7, fl - 1, 4); R('#ffffff', -18, -6, 2, 2);
      spans([[-16, 10], [-17, 13], [-18, 15], [-18, 16], [-18, 16], [-18, 16], [-18, 16], [-18, 15], [-17, 13], [-16, 10], [-15, 7], [-14, 3]], -12, ['#eef0ff', '#eef0ff', '#eef0ff', '#ffffff', '#eef0ff', '#eef0ff', '#a2a6c8', '#a2a6c8', '#a2a6c8', '#5c5c80', '#5c5c80', '#5c5c80']);
      R('#e8343c', 11, -10, 3, 9); R('#e8343c', 14, -8, 2, 5); R('#ff8a6a', 11, -10, 3, 1);
      R(OUT, -19, -17, 7, 7); R('#e8343c', -18, -16, 5, 6); R(OUT, -19, -1, 7, 6); R('#e8343c', -18, 0, 5, 4);
      R('#e8343c', -12, -9, 1, 10); R('#e8343c', 5, -9, 1, 10);
    });
    mk('dome', 22, 18, 11, 17, () => { // glass over Jamie's head (drawn semi-transparent)
      for (let k = 0; k < 15; k++) { const hw = Math.round(Math.sqrt(Math.max(0, 1 - ((14 - k) / 15) ** 2)) * 9); R('#8ee0ff', -hw, -16 + k + 1, hw * 2 + 1, 1); }
      R('#ffffff', -6, -13, 2, 3); R('#ffffff', -4, -14, 2, 1);
    });
    // dragon: back wing behind Jamie, body in front
    for (let f = 0; f < 2; f++) mk('dragon_wing' + f, 40, 40, 20, 28, () => {
      if (f) { spans([[-4, 2], [-7, 4], [-10, 3], [-13, 1], [-15, -2], [-17, -6], [-18, -10]], -24, ['#6ad8a0', '#3aa878']); R('#1d6a4a', -12, -18, 1, 6); R('#1d6a4a', -7, -20, 1, 7); }
      else { spans([[-6, 4], [-9, 3], [-12, 1], [-14, -2], [-15, -6], [-15, -9]], -6, ['#3aa878', '#1d6a4a']); }
    });
    mk('dragon_body', 64, 34, 34, 22, () => {
      // tail
      spans([[-30, -24], [-32, -26], [-33, -27], [-31, -16], [-28, -14]], -8, ['#3aa878', '#3aa878', '#1d6a4a']);
      R(OUT, -36, -13, 5, 5); R('#ffc93a', -35, -12, 3, 3);
      // body
      spans([[-14, 6], [-17, 10], [-18, 12], [-18, 13], [-17, 13], [-15, 11], [-11, 8]], -6, ['#6ad8a0', '#3aa878', '#3aa878', '#3aa878', '#1d6a4a', '#1d6a4a', '#1d6a4a']);
      R('#fff0a0', -12, -1, 22, 2); R('#ffc93a', -10, 1, 18, 1);
      // neck and head
      spans([[8, 13], [9, 15], [11, 17], [12, 22], [13, 25], [13, 25], [14, 23]], -16, ['#6ad8a0', '#3aa878']);
      R(OUT, 15, -20, 3, 5); R('#fff6d8', 16, -19, 1, 3); R(OUT, 19, -19, 3, 4); R('#fff6d8', 20, -18, 1, 2);
      R('#ffffff', 19, -12, 2, 2); R(OUT, 20, -12, 1, 2); R(OUT, 24, -10, 1, 1);
      R('#fff0a0', 13, -9, 10, 1);
      // legs tucked
      R(OUT, -10, 4, 5, 5); R('#1d6a4a', -9, 5, 3, 3); R(OUT, 3, 4, 5, 5); R('#1d6a4a', 4, 5, 3, 3);
      // spines
      for (const sx of [-12, -6, 0]) { R(OUT, sx, -9, 3, 3); R('#ffc93a', sx + 1, -8, 1, 1); }
    });
    // a shooting star to ride and a little cloud to ride
    mk('ridestar', 22, 22, 11, 2, () => {
      const pts = [[0, 0], [2, 5], [8, 5], [3, 8], [5, 14], [0, 10], [-5, 14], [-3, 8], [-8, 5], [-2, 5]];
      for (let y = 0; y <= 14; y++) for (let x = -8; x <= 8; x++) {
        let inside = false; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const [xa, ya] = pts[a], [xb, yb] = pts[b]; if ((ya > y + 0.5) !== (yb > y + 0.5) && x + 0.5 < (xb - xa) * (y + 0.5 - ya) / (yb - ya) + xa) inside = !inside; }
        if (inside) { R(OUT, x - 1, y - 1, 3, 3); }
      }
      for (let y = 0; y <= 14; y++) for (let x = -8; x <= 8; x++) {
        let inside = false; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const [xa, ya] = pts[a], [xb, yb] = pts[b]; if ((ya > y + 0.5) !== (yb > y + 0.5) && x + 0.5 < (xb - xa) * (y + 0.5 - ya) / (yb - ya) + xa) inside = !inside; }
        if (inside) P(x + y < 6 ? '#fff0a0' : x - y > 0 ? '#d88a18' : '#ffc93a', x, y);
      }
      R('#ffffff', -1, 3, 1, 2);
    });
    mk('ridecloud', 34, 16, 17, 5, () => {
      ball(-8, 1, 6, 4, ['#c8d8f8', '#eef4ff', '#ffffff']); ball(8, 1, 6, 4, ['#c8d8f8', '#eef4ff', '#ffffff']); ball(0, -1, 8, 5, ['#c8d8f8', '#eef4ff', '#ffffff']);
      R('#a8b8e8', -12, 5, 24, 1);
    });
  }

  // ---- sprites for the ambient life ----
  const shipShape = (hull, sail, trim, tattered) => {
    spans([[-16, 17], [-16, 17], [-15, 16], [-14, 15], [-12, 13], [-9, 10]], -6, [hull[2], hull[1], hull[1], hull[0], hull[0], hull[0]]);
    R(trim, -15, -5, 31, 1); for (let q = -10; q <= 10; q += 5) { R(OUT, q - 1, -4, 3, 3); R('#ffd27a', q, -3, 1, 1); }
    box(-16, -11, 8, 5, hull); R(trim, -16, -11, 8, 1);
    line(17, -6, 24, -11, OUT, 2); line(17, -6, 23, -10, hull[2]);
    for (const [mx, mh] of [[-3, 28], [8, 24]]) {
      R(OUT, mx - 1, -6 - mh, 3, mh); R(hull[0], mx, -5 - mh, 1, mh - 1);
      for (const [sy, sw, sh] of [[-6 - mh + 4, 13, 7], [-6 - mh + 12, 15, 8]]) {
        R(OUT, mx - (sw >> 1) - 1, sy - 1, sw + 2, sh + 2); R(sail[1], mx - (sw >> 1), sy, sw, sh); R(sail[0], mx - (sw >> 1), sy, sw, 2); R(sail[2], mx + (sw >> 1) - 2, sy + 1, 2, sh - 1);
        if (tattered) { R(OUT, mx - 3, sy + sh - 2, 2, 2); R(OUT, mx + 3, sy + 2, 1, 2); R(OUT, mx - (sw >> 1), sy + sh - 1, 3, 1); }
      }
    }
  };
  function makeLife() {
    [['sb0', ['#fff6d8', '#e0d4c0', '#c8b8a8'], ['#d89a5a', '#a86a3a', '#6a3e24']], ['sb1', ['#fff0a0', '#ffc93a', '#d88a18'], ['#5ab0ff', '#3a8ee8', '#24479c']], ['sb2', ['#ffb0a0', '#ff8a6a', '#e8343c'], ['#ffffff', '#e8e0f0', '#a2a6c8']]].forEach(([nm, sail, hull]) => mk(nm, 22, 22, 9, 17, () => {
      spans([[-8, 8], [-7, 7], [-5, 5]], -3, [hull[0], hull[1], hull[2]]); R(OUT, 8, -5, 2, 3); R(hull[0], 8, -4, 1, 1);
      R(OUT, -1, -16, 3, 14); R('#6a3e24', 0, -15, 1, 12);
      for (let k = 0; k < 11; k++) { const w = Math.round(k * 0.6) + 1; R(OUT, 1, -15 + k, w + 2, 1); }
      for (let k = 1; k < 11; k++) { const w = Math.round(k * 0.6); R(sail[1], 2, -15 + k, w, 1); P(sail[0], 2, -15 + k); }
      R(OUT, 1, -5, 8, 1); R(OUT, 1, -18, 4, 3); R('#e8343c', 1, -17, 3, 1);
    }));
    mk('ship', 50, 46, 22, 38, () => shipShape(['#5e3a24', '#8a5030', '#c8955a'], ['#ffffff', '#fff6d8', '#d8c8b0'], '#ffc93a', false));
    mk('ghostship', 50, 46, 22, 38, () => shipShape(['#1c3a3a', '#2a5a5a', '#4a8a7a'], ['#e8fff0', '#a8f0d0', '#5ab8a0'], '#5aff8a', true));
    mk('shipflag', 10, 6, 0, 3, () => { R(OUT, 0, -3, 7, 5); R('#e8343c', 0, -2, 6, 3); R('#ffffff', 2, -1, 2, 1); });
    // dolphins: one hand-drawn dolphin, turned nose-up, level and nose-down
    const DP = { o: OUT, b: '#4a6aa8', B: '#7a9ad8', w: '#e8f0ff', e: '#ffffff' };
    const DOL = ['........o.........', '.......oBo........', 'o.....oBbboooo....', 'oo..ooBBBBBBBBoo..', '.ooobbbbbbbbbbbBoo.', 'oBbbbbbbbbbbbbbebboo', '.ooowwwwwwwwwwwwoo..', '....oooooooooooo....'];
    [-0.55, 0, 0.55].forEach((an, f) => mk('dol' + f, 26, 22, 13, 11, () => {
      const ca = Math.cos(-an), sa = Math.sin(-an);
      for (let dy = -10; dy <= 10; dy++) for (let dx = -12; dx <= 12; dx++) {
        const sx = Math.round(dx * ca - dy * sa + 9.5), sy = Math.round(dx * sa + dy * ca + 4);
        const ch = DOL[sy] && DOL[sy][sx]; if (ch && ch !== '.') P(DP[ch], dx, dy);
      }
    }));
    const WP = { o: OUT, b: '#24479c', B: '#3a6ac8', L: '#5a8ae8', w: '#e0f4ff' };
    mk('whale', 40, 14, 19, 10, () => {
      for (let dx = -17; dx <= 17; dx++) { const h = Math.round(Math.sqrt(Math.max(0, 1 - (dx * dx) / 324)) * 7); R(OUT, dx, -h - 1, 1, h + 1); }
      for (let dx = -16; dx <= 16; dx++) { const h = Math.round(Math.sqrt(Math.max(0, 1 - (dx * dx) / 289)) * 6); if (h < 1) continue; R('#24479c', dx, -h, 1, h); R(dx < 4 ? '#3a6ac8' : '#2a5ab0', dx, -h, 1, Math.max(1, h - 2)); if (dx > -12 && dx < 6) P('#5a8ae8', dx, -h); }
      R(OUT, -15, -9, 4, 3); R(OUT, -13, -11, 3, 3); R('#24479c', -14, -8, 2, 1); R('#24479c', -12, -10, 1, 2); // dorsal fin
      R(OUT, 10, -4, 2, 2); P('#ffffff', 10, -4); R('#1a2e6a', 4, -2, 9, 1);
    });
    mk('tail', 22, 16, 8, 12, () => grid(['oo.............oo', 'oBo...........oBo', 'obBo.........oBbo', '.obBoo.....ooBbo.', '.obbBBo...oBBbbo.', '..obbbBBoBBbbbo..', '...oobbbbbbboo...', '.....obbbbbo.....', '......obBbo......', '......obBbo......', '......obBbo......', '......obBbo......'], WP, -8, -12));
    // balloon
    mk('balloon', 22, 34, 10, 31, () => {
      ell(0, -21, 9, 10, OUT);
      for (let dy = -9; dy <= 9; dy++) { const hw = Math.floor(8 * Math.sqrt(1 - (dy * dy) / 81) + 0.35); for (let dx = -hw; dx <= hw; dx++) { const band = Math.floor(((dx / (hw + 1)) + 1) * 2.5); let c = band % 2 ? '#ffd84a' : '#e8343c'; if (dx < -hw * 0.4 && dy < 2) c = band % 2 ? '#fff0a0' : '#ff8a6a'; if (dx > hw * 0.5 || dy > 6) c = band % 2 ? '#d88a18' : '#8e1230'; R(c, dx, -21 + dy, 1, 1); } }
      R('#ffffff', -4, -27, 2, 2); line(-5, -12, -3, -5, OUT); line(5, -12, 3, -5, OUT);
      R(OUT, -4, -6, 9, 6); R('#a86a3a', -3, -5, 7, 4); R('#d89a5a', -3, -5, 7, 1);
    });
    // drifting clouds (+ their dithered shadows)
    [[0, 34, 14], [1, 46, 16], [2, 26, 11]].forEach(([k, w, h]) => {
      mk('cloud' + k, w * 2 + 8, h * 2 + 8, w + 4, h + 4, () => {
        const puffs = [[-w * 0.5, 2, w * 0.45, h * 0.55], [w * 0.45, 3, w * 0.45, h * 0.5], [0, -2, w * 0.55, h * 0.75], [-w * 0.2, -h * 0.4, w * 0.35, h * 0.5], [w * 0.25, -h * 0.3, w * 0.3, h * 0.45]];
        for (const [px, py, rx, ry] of puffs) ell(px, py, Math.round(rx) + 1, Math.round(ry) + 1, '#9a9ad0');
        for (const [px, py, rx, ry] of puffs) ell(px, py, Math.round(rx), Math.round(ry), '#d8dcf8');
        for (const [px, py, rx, ry] of puffs) ell(px - 1, py - 2, Math.max(1, Math.round(rx) - 2), Math.max(1, Math.round(ry) - 2), '#ffffff');
        R('#c0c4ec', -w + 4, h * 0.5 + 1, w * 2 - 8, 1);
      });
      const src = SPR['cloud' + k], sh = J.makeCanvas(src.w, src.h), d = src.c.ctx.getImageData(0, 0, src.w, src.h).data;
      sh.ctx.fillStyle = '#1a0e30';
      for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (d[(y * src.w + x) * 4 + 3] && ((x + y) & 1) === 0) sh.ctx.fillRect(x, y, 1, 1);
      SPR['cshadow' + k] = { c: sh, f: sh, ax: src.ax, ay: src.ay, w: src.w, h: src.h };
    });
    mk('storm', 96, 34, 48, 20, () => {
      const puffs = [[-30, 2, 16, 9], [-10, -4, 20, 12], [14, -2, 18, 11], [34, 3, 13, 8], [0, 5, 30, 8]];
      for (const [px, py, rx, ry] of puffs) ell(px, py, rx + 1, ry + 1, OUT);
      for (const [px, py, rx, ry] of puffs) ell(px, py, rx, ry, '#3a3a58');
      for (const [px, py, rx, ry] of puffs) ell(px - 2, py - 3, rx - 3, ry - 3, '#58587a');
      for (const [px, py, rx, ry] of puffs) ell(px - 4, py - 5, Math.max(1, rx - 8), Math.max(1, ry - 7), '#7a7a9c');
    });
  }

  // ---- behaviours ----
  const shipAt = (name, r, s, t, vis, alpha) => {
    along(r, s, RQ); const x = RQ.x, y = RQ.y; if (!vis(x, y, 50)) return;
    const f = RQ.dx < 0, bob = Math.round(Math.sin(t * 0.07 + s));
    for (let k = 1; k < 5; k++) { const wx = x - (f ? -1 : 1) * (10 + k * 5), wy = y + 1 + (k & 1); if (((t >> 3) + k) % 4) R('#ffffff', wx, wy, k < 3 ? 2 : 1, 1); }
    R('#ffffff', x + (f ? -10 : 8), y + 1, 3, 1);
    spr(name, x, y + bob, f, alpha);
  };
  life.sea.push((t, vis) => { // sailboats, the galleon, the ghost ship
    shipAt('sb0', routes.boatW1, t * 0.22, t, vis); shipAt('sb1', routes.boatW1b, t * 0.18 + 40, t, vis); shipAt('sb2', routes.boatW2, t * 0.2, t, vis);
    shipAt('sb1', routes.boatW5, t * 0.16, t, vis); shipAt('sb0', routes.boatW7, t * 0.15 + 30, t, vis);
    along(routes.ship, t * 0.12, RQ);
    if (vis(RQ.x, RQ.y, 60)) { shipAt('ship', routes.ship, t * 0.12, t, vis); const f = RQ.dx < 0, w = (t >> 3) & 1; spr('shipflag', RQ.x + (f ? 3 - w : -4 + w), RQ.y - 34, f); spr('shipflag', RQ.x + (f ? -8 - w : 7 + w), RQ.y - 30, f); }
    along(routes.ghost, t * 0.1, RQ);
    if (vis(RQ.x, RQ.y, 60)) {
      const a = 0.45 + 0.35 * Math.sin(t * 0.03);
      glow(RQ.x, RQ.y - 14, 26, 18, '#5aff8a', 0.08 * a);
      shipAt('ghostship', routes.ghost, t * 0.1, t, vis, a);
      if ((t >> 4) % 5 === 0) twinkle(RQ.x + Math.round(Math.sin(t) * 10), RQ.y - 20, t, 0, '#8affc8');
    }
  });
  life.sea.push((t, vis) => { // whales surfacing, spouting, then diving tail-first
    SEA_SPOTS.whale.forEach(([wx, wy], k) => {
      const per = 720, tt = t + k * 260, ph = tt % per, x = wx + Math.round(((tt / per) | 0) % 3 * 12 + ph * 0.06), y = wy;
      if (!vis(x, y, 40) || ph > 360) return;
      if (ph < 40) { if ((ph >> 3) & 1) ring(x, y, 12 + (ph >> 3), 3, '#e0f4ff'); return; }
      if (ph < 250) {
        const rise = Math.min(1, (ph - 40) / 20, (250 - ph) / 20), dy = Math.round((1 - rise) * 5);
        g.save(); g.beginPath(); g.rect(x - 20 - ox, y - 16 - oy, 40, 16); g.clip(); spr('whale', x, y + dy); g.restore();
        R('#ffffff', x - 17, y, 6, 1); R('#ffffff', x - 8, y, 4, 1); R('#ffffff', x + 3, y, 5, 1); R('#ffffff', x + 13, y, 5, 1);
        if (((t >> 3) & 1)) { P('#e0f4ff', x - 19, y - 1); P('#e0f4ff', x + 19, y - 1); }
        if (ph > 90 && ph < 190) { // the spout
          const f = (ph - 90) / 100, h = Math.round(Math.sin(f * Math.PI) * 16), bx = x + 6;
          for (let q = 0; q < h; q++) { R(q > h - 5 ? '#ffffff' : '#a8dcf8', bx + (((q + (t >> 2)) & 2) ? 0 : 1), y - 7 - q, 2, 1); }
          for (let q = 0; q < 7; q++) { const a = -Math.PI / 2 + (q - 3) * 0.45, r = 3 + (h >> 2) + ((t >> 3) + q) % 3; P(q & 1 ? '#ffffff' : '#c8ecff', bx + Math.round(Math.cos(a) * r * 1.3), y - 7 - h + Math.round(Math.sin(a) * r * 0.6) + (q === 0 || q === 6 ? 3 : 0)); }
        }
        return;
      }
      const f = (ph - 250) / 110, up = Math.round(Math.sin(f * Math.PI) * 13), tx = x - 10;
      g.save(); g.beginPath(); g.rect(tx - 10 - ox, y - 20 - oy, 20, 20); g.clip(); spr('tail', tx, y + 12 - up); g.restore();
      R('#ffffff', tx - 4, y, 9, 1); P('#e0f4ff', tx - 6, y - 1); P('#e0f4ff', tx + 6, y - 1);
      if (up > 8 && ((t >> 2) & 1)) { P('#c8ecff', tx - 8, y - up + 2); P('#c8ecff', tx + 8, y - up + 3); }
      if (f > 0.85) ring(tx, y, 7 + Math.round((f - 0.85) * 40), 2, '#e0f4ff');
    });
  });
  life.sea.push((t, vis) => { // dolphins leaping in pairs
    SEA_SPOTS.dolphin.forEach(([dx, dy], k) => {
      for (let d = 0; d < 2; d++) {
        const per = 300, ph = (t + k * 97 + d * 18) % per; if (ph > 120) continue;
        const j = ph % 40, n = (ph / 40) | 0, x = dx + n * 26 + j * 0.65 + d * 10, y = dy + d * 6;
        if (!vis(x, y, 20)) continue;
        const hgt = Math.sin((j / 40) * Math.PI) * 14;
        if (j < 4 || j > 36) { R('#ffffff', x - 2, y, 5, 1); P('#e0f4ff', x - 1, y - 2); P('#e0f4ff', x + 2, y - 1); continue; }
        spr(j < 15 ? 'dol0' : j < 26 ? 'dol1' : 'dol2', x, y - hgt, false);
      }
    });
  });
  life.sea.push((t, vis) => { // the sea serpent of the Abyssal Coast
    const [sx, sy] = SEA_SPOTS.serpent[0], x = sx + Math.round(Math.sin(t * 0.004) * 40), y = sy;
    if (!vis(x, y, 60)) return;
    const per = 900, ph = t % per; if (ph > 600) return;
    const rise = Math.min(1, ph / 60, (600 - ph) / 60);
    for (let k = 0; k < 3; k++) {
      const hx = x - 16 - k * 16, r = Math.round((6 - k) * rise * (0.8 + 0.2 * Math.sin(t * 0.08 - k)));
      if (r < 1) continue;
      for (let q = 0; q <= r; q++) { const hw = Math.round(Math.sqrt(r * r - q * q) * 1.1); R(OUT, hx - hw - 1, y - q - 1, hw * 2 + 3, 2); }
      for (let q = 0; q <= r; q++) { const hw = Math.round(Math.sqrt(r * r - q * q) * 1.1); R(q > r - 2 ? '#5ac8a0' : '#2a8a6a', hx - hw, y - q, hw * 2 + 1, 1); R('#1a5a4a', hx + hw - 1, y - q, 1, 1); }
      R('#ffd84a', hx, y - r - 2, 1, 2); R('#ffffff', hx - r - 3, y, 3, 1); R('#ffffff', hx + r + 1, y, 3, 1);
    }
    const hh = Math.round(14 * rise), bob = Math.round(Math.sin(t * 0.05) * 1.5);
    if (hh > 2) {
      R(OUT, x - 3, y - hh - 1 + bob, 7, hh + 1); R('#2a8a6a', x - 2, y - hh + bob, 5, hh); R('#5ac8a0', x - 2, y - hh + bob, 1, hh);
      R(OUT, x - 2, y - hh - 6 + bob, 12, 7); R('#2a8a6a', x - 1, y - hh - 5 + bob, 10, 5); R('#5ac8a0', x - 1, y - hh - 5 + bob, 10, 1); R('#1a5a4a', x, y - hh - 1 + bob, 9, 1);
      R('#ffffff', x + 4, y - hh - 4 + bob, 2, 2); P(OUT, x + 5, y - hh - 3 + bob); R('#ffd84a', x - 3, y - hh - 8 + bob, 2, 4); R('#ff8a6a', x - 5, y - hh - 6 + bob, 2, 3);
      R('#ffffff', x - 5, y, 11, 1);
    }
  });
  life.sea.push((t, vis) => { // boats moored at the docks, waiting for Jamie
    for (let i = 1; i < SEGS.length; i++) {
      const sg = SEGS[i]; if (M.mv && M.mv.seg === i) continue;
      for (const j of sg.joints) {
        if (j.a !== 'walk' || j.b !== 'boat') continue;
        const p = sg.pts[Math.min(sg.pts.length - 1, j.k + 3)];
        if (!vis(p.x, p.y, 30)) continue;
        const bob = Math.round(Math.sin(t * 0.06 + i)), f = sg.pts[Math.min(sg.pts.length - 1, j.k + 8)].x < p.x;
        spr('boat_sail', p.x + (f ? -1 : 1), p.y + 2 + bob, f); spr('boat_hull', p.x, p.y + 2 + bob, f);
        break;
      }
    }
  });
  // rivers that reach a cliffed shore pour over it as little waterfalls
  const FALLS = [];
  function computeFalls() {
    FALLS.length = 0;
    const cliffH = (x, y) => { let h = 0; while (h < 12 && tAt(x, y + 1 + h) === 2) h++; return h; };
    for (let y = 1; y < MH - 2; y++) {
      let run = -1;
      for (let x = 0; x <= MW; x++) {
        const mouth = x < MW && T[y * MW + x] === 5 && T[(y + 1) * MW + x] === 0;
        if (mouth && run < 0) run = x;
        if (!mouth && run >= 0) {
          const h = Math.max(cliffH(run - 1, y), cliffH(x, y), cliffH(run - 2, y), cliffH(x + 1, y));
          if (h >= 2) FALLS.push([run, x - run, y + 1, h, RIVPAL[KIND[y * MW + run]] || RIVPAL[0]]);
          run = -1;
        }
      }
    }
  }
  life.land.push((t, vis) => {
    for (const [x0, w, y, h, c] of FALLS) {
      if (!vis(x0, y, 30)) continue;
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const v = (yy * 2 - t + xx * 5) & 7; R(v < 2 ? c[3] : v < 5 ? c[2] : c[1], x0 + xx, y + yy, 1, 1); }
      for (let k = -1; k <= w; k += 2) P(c[3], x0 + k, y + h + (((t >> 2) + k) & 1));
      R(c[3], x0 - 1, y + h, w + 2, 1);
    }
  });
  life.land.push((t, vis) => { // cloud shadows glide over land and sea
    for (let k = 0; k < CLOUDS.length; k++) { const c = CLOUDS[k], x = cloudX(c, t), y = c[1] + 46; if (!vis(x, y, 70) || tAt(x, y) === 3) continue; spr('cshadow' + c[2], x, y, false, 0.45); }
  });
  const CLOUDS = [[120, 140, 1, 0.1], [700, 480, 0, 0.12], [1300, 700, 1, 0.09], [400, 780, 2, 0.14], [1700, 900, 0, 0.11], [1000, 260, 2, 0.13], [1850, 420, 1, 0.1], [200, 980, 0, 0.12]];
  const cloudX = (c, t) => ((c[0] + t * c[3]) % (MW + 160)) - 80;
  life.air.push((t, vis) => { // gulls
    for (const k of ['gulls1', 'gulls2', 'gulls3', 'gulls4']) {
      const r = routes[k];
      for (let q = 0; q < 3; q++) {
        along(r, t * (0.5 + q * 0.06) + q * 37, RQ); const x = RQ.x + q * 4, y = RQ.y - 18 - q * 3;
        if (!vis(x, y, 10)) continue;
        if (((t + q * 5) & 3) === 0) P('#1a0e30', x, y + 22);
        const up = ((t >> 3) + q) & 1, f = RQ.dx < 0 ? -1 : 1;
        if (up) { P('#ffffff', x - 3, y - 2); P('#ffffff', x - 2, y - 1); P('#ffffff', x - 1, y); P('#ffffff', x, y); P('#ffffff', x + 1, y); P('#ffffff', x + 2, y - 1); P('#ffffff', x + 3, y - 2); P(OUT, x, y + 1); P('#ffc93a', x + f, y + 1); }
        else { P('#ffffff', x - 3, y + 1); P('#e0e8f8', x - 2, y); P('#ffffff', x - 1, y); P('#ffffff', x, y); P('#ffffff', x + 1, y); P('#e0e8f8', x + 2, y); P('#ffffff', x + 3, y + 1); P(OUT, x, y + 1); P('#ffc93a', x + f, y + 1); }
      }
    }
  });
  life.air.push((t, vis) => { // the hot-air balloon
    along(routes.balloon, t * 0.08, RQ); const x = RQ.x, y = RQ.y + Math.round(Math.sin(t * 0.03) * 3);
    if (!vis(x, y - 20, 40)) return;
    shadow(x, y + 26, 6, 2); spr('balloon', x, y);
    if ((t % 160) < 20) { R('#ff9a3c', x - 1, y - 9, 3, 2); R('#ffd860', x, y - 10, 1, 1); }
  });
  life.air.push((t, vis) => { // the storm over Stormbreak Cliffs: rain, lightning
    const x = 1296, y = 788;
    if (!vis(x, y + 30, 80)) return;
    for (let k = 0; k < 26; k++) { const rx = x - 40 + ((k * 37) % 80), ry = y + 8 + ((t * 3 + k * 23) % 60); R('#a8b8e8', rx - Math.round((ry - y) * 0.2), ry, 1, 3); }
    const ph = t % 230;
    if (ph < 14) {
      if (ph < 3 || (ph > 6 && ph < 9)) { g.globalAlpha = 0.3; R('#ffffff', x - 60, y - 20, 120, 110); g.globalAlpha = 1; }
      let bx = x + 10, by = y + 6;
      for (let k = 0; k < 7; k++) { const nx = bx + ((k * 7) % 5) - 2 - (k & 1) * 3, ny = by + 7; line(bx, by, nx, ny, OUT, 3); bx = nx; by = ny; }
      bx = x + 10; by = y + 6;
      for (let k = 0; k < 7; k++) { const nx = bx + ((k * 7) % 5) - 2 - (k & 1) * 3, ny = by + 7; line(bx + 1, by + 1, nx + 1, ny + 1, k < 2 ? '#ffffff' : '#fff6a0'); bx = nx; by = ny; }
    }
    spr('storm', x, y);
  });
  life.air.push((t, vis) => { // drifting clouds (fade where Jamie is)
    for (const c of CLOUDS) {
      const x = cloudX(c, t), y = c[1]; if (!vis(x, y, 70)) continue;
      const near = Math.abs(x - M.jx) < 50 && Math.abs(y - (M.jy - 14)) < 34;
      spr('cloud' + c[2], x, y, false, near ? 0.35 : 0.92);
    }
  });
  // exhaust puffs (the rocket ride): a fixed pool, oldest reused
  const PUFFS = []; for (let k = 0; k < 24; k++) PUFFS.push({ x: 0, y: 0, a: 99 });
  let puffN = 0;
  life.puff = (x, y) => { const p = PUFFS[puffN++ % PUFFS.length]; p.x = x; p.y = y; p.a = 0; };
  life.air.push((t, vis) => {
    for (const p of PUFFS) {
      if (p.a > 40) continue; p.a++;
      if (!vis(p.x, p.y, 10)) continue;
      const r = 1 + (p.a >> 3), c = p.a < 6 ? '#ffd27a' : p.a < 16 ? '#ffffff' : p.a < 28 ? '#e8e0f0' : '#b8b0c8';
      if (p.a > 30 && (p.a & 1)) continue;
      ell(p.x, p.y - (p.a >> 2), r, r, c);
    }
  });
  life.air.push((t, vis) => { // shooting stars over Starfall Reach
    const ph = t % 260; if (ph > 26) return;
    const k = (t / 260) | 0, sx = 1150 + (k * 337) % 800, sy = 20 + (k * 53) % 90;
    if (!vis(sx, sy, 60)) return;
    const hx = sx + ph * 4, hy = sy + ph * 1.5;
    for (let q = 0; q < 10; q++) R(q < 3 ? '#ffffff' : q < 6 ? '#fff0a0' : '#a8a0e8', hx - q * 2.6, hy - q, 1, 1);
    R('#ffffff', hx - 1, hy, 3, 1); R('#ffffff', hx, hy - 1, 1, 3);
  });

  // ======================= SCENE =======================
  const SPEED = { walk: 1.45, boat: 1.25, sub: 1.25, plane: 2.4, broom: 2.2, cannon: 3.2, rocket: 2.8, dragon: 2.4, star: 2.2, sky: 1.6 };
  const SQ = { x: 0, y: 0, m: 'walk', la: 0, lb: 0, dx: 1, dy: 0 };
  const unlockedN = () => clamp(J.save.unlocked || 1, 1, J.STAGES.length);
  const isCleared = (i) => !!(J.save.cleared || {})[J.stageKey(J.STAGES[i - 1])];
  const levelDef = (n) => J.LEVELS[n - 1];
  function stageInfo(i) {
    const st = J.STAGES[i - 1], w = st.world;
    if (st.kind === 'shmup') return { st, w, name: J.SHMUP_NAMES[st.n - 1], label: J.SHMUP_NAMES[st.n - 1].toUpperCase(), tag: SHMUP_TAG[st.n - 1], boss: false, shmup: true };
    const d = levelDef(st.n), fb = FALLBACK[st.n] || ['Level ' + st.n, ''];
    const name = d ? d.name : fb[0];
    return { st, w, d, name, label: st.n + '  ' + name.toUpperCase(), tag: d ? (d.tagline || '') : 'COMING SOON', boss: d ? !!d.boss : st.n % 5 === 0, theme: d ? d.theme : fb[1] };
  }
  const songFor = (w) => (w >= 5 && J.audio.SONGS && J.audio.SONGS.map2 ? 'map2' : 'map');
  let lastKey = '';
  window.addEventListener('keydown', (e) => { lastKey = e.code; }, true);
  // pointer: taps (released without dragging) and drag-to-scroll, read straight from the DOM
  const ptr = { down: false, id: -1, sx: 0, sy: 0, cam: { x: 0, y: 0 }, drag: false, ups: [] };
  const mapActive = () => J.game && J.game.sceneName === 'map' && !J.game.fade;
  const toGame = (cx, cy) => { const dpr = J.view.dpr || window.devicePixelRatio || 1, s = J.view.scale / dpr; return { x: (cx - J.view.letterbox / dpr) / s, y: (cy - (J.view.letterboxY || 0) / dpr) / s }; };
  const pDown = (id, cx, cy) => { if (!mapActive() || ptr.down) return; ptr.down = true; ptr.id = id; ptr.sx = cx; ptr.sy = cy; ptr.drag = false; ptr.cam.x = M.cam.x; ptr.cam.y = M.cam.y; };
  const pMove = (id, cx, cy) => {
    if (!ptr.down || id !== ptr.id) return;
    const dx = cx - ptr.sx, dy = cy - ptr.sy;
    if (!ptr.drag && Math.hypot(dx, dy) > 9) ptr.drag = true;
    if (ptr.drag && mapActive()) { const k = (J.view.dpr || 1) / J.view.scale; M.cam.x = ptr.cam.x - dx * k; M.cam.y = ptr.cam.y - dy * k; M.free = 240; M.clampCam(); }
  };
  const pUp = (id, cx, cy) => { if (!ptr.down || id !== ptr.id) return; ptr.down = false; if (!ptr.drag && mapActive()) ptr.ups.push(toGame(cx, cy)); };
  window.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; if (t) pDown(t.identifier, t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) pMove(t.identifier, t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchend', (e) => { for (const t of e.changedTouches) pUp(t.identifier, t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchcancel', () => { ptr.down = false; }, { passive: true });
  const fromTouch = (e) => e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents;
  window.addEventListener('mousedown', (e) => { if (!fromTouch(e)) pDown('m', e.clientX, e.clientY); });
  window.addEventListener('mousemove', (e) => { if (!fromTouch(e)) pMove('m', e.clientX, e.clientY); });
  window.addEventListener('mouseup', (e) => { if (!fromTouch(e)) pUp('m', e.clientX, e.clientY); });

  const inRect = (p, r) => r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const fitText = (s, w) => { const n = Math.floor((w + 1) / F.ADV); return s.length <= n ? s : s.slice(0, Math.max(0, n - 2)).trimEnd() + '..'; };
  const bannerCache = {};
  function bannerArt(w) {
    if (bannerCache[w]) return bannerCache[w];
    const name = J.WORLDS[w - 1].name.toUpperCase(), sub = WORLD_SUB[w - 1];
    const W = Math.max(F.width(name, 2), F.width(sub)) + 16, c = J.makeCanvas(W, 44);
    const col = WORLD_COL[w - 1];
    F.draw(c.ctx, 'WORLD ' + w, W / 2, 2, { align: 'center', color: col, outline: OUT });
    F.gradient(c.ctx, name, Math.round(W / 2 - F.width(name, 2) / 2), 13, 2, ['#ffffff', J.mixHex(col, '#ffffff', 0.35), col], OUT, 2);
    F.draw(c.ctx, sub, W / 2, 34, { align: 'center', color: '#fff6d8', outline: OUT });
    return (bannerCache[w] = c);
  }

  M = {
    cam: { x: 0, y: 0 }, free: 0,
    panelH() { return J.view.h < 230 ? 37 : 41; },
    enter() {
      build();
      if (!SPR.boat_hull) { makeVehicles(); makeLife(); }
      this.t = 0; this.leaving = false; J.input.clear(); ptr.ups.length = 0; ptr.down = false;
      const n = J.STAGES.length, un = unlockedN();
      const qi = J.params.get('i');
      let at = qi !== null && qi !== '' ? +qi : (J.game.lastStage || un);
      at = clamp(at | 0, 1, un);
      const seen = clamp(J.save.mapSeen || 1, 1, n);
      this.anim = null;
      if (un > seen && (qi === null || qi === '')) { at = un - 1; this.anim = { seg: un - 1, t: 0, p: 0, phase: 0 }; }
      else if (un > seen) this.markSeen();
      this.at = this.goal = at; this.mv = null; this.hop = 0; this.facing = 1; this.dist = 0; this.msg = null;
      this.jx = NODES[at].x; this.jy = NODES[at].y; this.mode = 'walk'; this.alt = 0;
      this.free = 0; this.snapCam();
      this.world = NODES[at].st.world; this.showBanner(this.world);
      J.audio.playSong(songFor(this.world));
    },
    markSeen() { J.save.mapSeen = unlockedN(); if (!J.params.get('unlock')) J.writeSave(); },
    showBanner(w) { this.banner = { w, t: 0, c: bannerArt(w) }; },
    say(s, i) { this.msg = { s, i, t: 0 }; },
    camTarget(out) {
      const vw = J.view.w, vh = J.view.h, ph = this.panelH();
      let x = this.jx, y = this.jy - this.alt - 10;
      if (this.anim && this.anim.phase === 1) { segAt(SEGS[this.anim.seg], this.anim.p * SEGS[this.anim.seg].total, SQ); x = SQ.x; y = SQ.y - 6; }
      else if (this.anim && this.anim.phase === 2) { const nn = NODES[this.anim.seg + 1]; x = nn.x; y = nn.y - 6; }
      out.x = x - vw / 2; out.y = y - (vh - ph) / 2 - 4;
      return out;
    },
    clampCam() {
      const vw = J.view.w, vh = J.view.h, ph = this.panelH();
      this.cam.x = clamp(this.cam.x, 0, Math.max(0, MW - vw));
      this.cam.y = clamp(this.cam.y, -10, Math.max(-10, MH - vh + ph));
    },
    snapCam() { this.camTarget(this.cam); this.clampCam(); },
    press(d) {
      const un = unlockedN(), base = this.goal, dir = NODES[base].dirs[d];
      if (!dir) { J.audio.play('bump'); return; }
      const ng = base + dir;
      if (ng < 1 || ng > J.STAGES.length) { J.audio.play('bump'); return; }
      if (ng > un) { J.audio.play('bump'); this.say('LOCKED', ng); return; }
      this.goal = ng; this.free = 0; J.audio.play('move');
    },
    tryPlay() {
      if (this.mv || this.anim || this.leaving || J.game.fade) return;
      const st = J.STAGES[this.at - 1];
      if (!J.stagePlayable(st)) { J.audio.play('bump'); this.say('COMING SOON', this.at); return; }
      J.audio.play('select'); this.leaving = true; this.hop = 14;
      J.game.startStage(this.at);
    },
    tap(p) {
      if (inRect(p, this.backRect)) { J.audio.play('select'); J.game.go('title'); return; }
      if (inRect(p, this.playRect)) { this.tryPlay(); return; }
      if (inRect(p, this.panelRect) || inRect(p, this.hudRect)) return;
      const mx = p.x + Math.round(this.cam.x), my = p.y + Math.round(this.cam.y);
      let best = -1, bd = 18;
      for (let i = 1; i <= J.STAGES.length; i++) { const n = NODES[i], d = Math.min(Math.hypot(mx - n.x, my - n.y), Math.hypot(mx - n.x, my - (n.y - 14)) + 2); if (d < bd) { bd = d; best = i; } }
      if (best < 0) return;
      if (best > unlockedN()) { J.audio.play('bump'); this.say('LOCKED', best); return; }
      if (best === this.at && !this.mv) { this.tryPlay(); return; }
      this.goal = best; this.free = 0; J.audio.play('move');
    },
    arrive(n) {
      this.at = n; this.mv = null; this.jx = NODES[n].x; this.jy = NODES[n].y; this.alt = 0;
      const w = NODES[n].st.world;
      if (w !== this.world) { this.world = w; this.showBanner(w); J.audio.playSong(songFor(w)); }
      if (n === this.goal) { this.mode = 'walk'; J.audio.play('land'); J.game.lastStage = n; }
    },
    step() {
      if (!this.mv && this.at !== this.goal) {
        const dir = this.goal > this.at ? 1 : -1, seg = dir > 0 ? this.at : this.at - 1;
        this.mv = { seg, dir, s: dir > 0 ? 0 : SEGS[seg].total };
      }
      const mv = this.mv; if (!mv) return;
      if (mv.dir > 0 && this.goal <= mv.seg) mv.dir = -1; else if (mv.dir < 0 && this.goal >= mv.seg + 1) mv.dir = 1;
      const seg = SEGS[mv.seg];
      segAt(seg, mv.s, SQ);
      const node = mv.dir > 0 ? mv.seg + 1 : mv.seg, left = Math.abs(this.goal - node);
      let sp = (SPEED[SQ.m] || 1.5) * (1 + Math.min(2.5, left * 0.7));
      const dEnd = mv.dir > 0 ? seg.total - mv.s : mv.s, dBeg = mv.dir > 0 ? mv.s : seg.total - mv.s;
      if (!left) sp *= clamp(0.35 + dEnd / 26, 0.35, 1);
      sp *= clamp(0.45 + dBeg / 14, 0.45, 1);
      const prevM = SQ.m;
      mv.s += mv.dir * sp; this.dist += sp;
      if (mv.dir > 0 && mv.s >= seg.total) { this.arrive(mv.seg + 1); if (this.at !== this.goal) this.step(); return; }
      if (mv.dir < 0 && mv.s <= 0) { this.arrive(mv.seg); if (this.at !== this.goal) this.step(); return; }
      segAt(seg, mv.s, SQ);
      if (SQ.m !== prevM) { this.hop = 12; J.audio.play(AIR_MODES[SQ.m] || AIR_MODES[prevM] ? 'jump' : WATER_MODES[SQ.m] ? 'flap' : 'land'); if (SQ.m === 'cannon' && mv.dir > 0) J.audio.play('cannon'); }
      this.jx = SQ.x; this.jy = SQ.y; this.mode = SQ.m;
      if (Math.abs(SQ.dx) > 0.15) this.facing = SQ.dx * mv.dir > 0 ? 1 : -1;
      // height above the ground for rides through the air
      if (AIR_MODES[SQ.m]) {
        const a = mv.s - SQ.la, b = SQ.lb - mv.s;
        const top = SQ.m === 'cannon' ? 70 : SQ.m === 'rocket' ? 34 : SQ.m === 'sky' ? 10 : SQ.m === 'star' ? 8 : 22;
        this.alt = SQ.m === 'cannon' ? Math.sin(Math.PI * clamp(a / Math.max(1, SQ.lb - SQ.la), 0, 1)) * top : Math.max(0, Math.min(top, a * 0.4, b * 0.4));
      } else this.alt = 0;
    },
    update() {
      this.t++;
      const inp = J.input;
      inp.consumeTaps(); // the map reads its own pointer events (to tell taps from drags)
      const ups = ptr.ups; ptr.ups = [];
      if (this.msg && ++this.msg.t > 90) this.msg = null;
      if (this.banner && ++this.banner.t > 190) this.banner = null;
      if (this.hop > 0) this.hop--;
      if (this.leaving) return;
      if (this.anim) {
        const a = this.anim, seg = SEGS[a.seg];
        a.t++;
        const skip = inp.pressed.jump || inp.pressed.action || inp.pressed.pause || ups.length;
        if (a.phase === 0 && (a.t > 36 || skip)) { a.phase = 1; a.t = 0; }
        else if (a.phase === 1) { a.p = Math.min(1, a.p + 2.6 / seg.total); if (a.t % 9 === 0) J.audio.play('tick'); if (a.p >= 1 || skip) { a.p = 1; a.phase = 2; a.t = 0; J.audio.play('secret'); } }
        else if (a.phase === 2 && (a.t > 44 || (skip && a.t > 6))) { this.anim = null; this.markSeen(); this.goal = a.seg + 1; }
      } else {
        for (const d of ['left', 'right', 'up', 'down']) if (inp.pressed[d]) this.press(d);
        if (inp.pressed.jump || inp.pressed.action) this.tryPlay();
        if (inp.pressed.pause) { if (lastKey === 'Escape') { J.audio.play('select'); J.game.go('title'); return; } this.tryPlay(); }
        for (const p of ups) this.tap(p);
        this.step();
      }
      if (this.free > 0) { this.free--; if (this.mv || this.anim) this.free = 0; }
      if (!this.free && !ptr.drag) {
        const tg = this.camTarget({ x: 0, y: 0 });
        const vw = J.view.w, vh = J.view.h, ph = this.panelH();
        tg.x = clamp(tg.x, 0, Math.max(0, MW - vw)); tg.y = clamp(tg.y, -10, Math.max(-10, MH - vh + ph));
        const k = this.anim && this.anim.phase === 1 ? 0.2 : 0.1;
        this.cam.x += (tg.x - this.cam.x) * k; this.cam.y += (tg.y - this.cam.y) * k;
      }
      this.clampCam();
    },

    // ---------- drawing ----------
    draw(ctx) {
      const vw = J.view.w, vh = J.view.h, t = this.t;
      const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
      this.paintWorld(ctx, cx, cy, vw, vh, t, true);
      this.drawUI(ctx, vw, vh, t);
    },
    paintWorld(ctx, cx, cy, vw, vh, t, live) {
      ctx.fillStyle = MOODS[0].c[0]; ctx.fillRect(0, 0, vw, vh);
      const sx = Math.max(0, cx), sy = Math.max(0, cy), ex = Math.min(MW, cx + vw), ey = Math.min(MH, cy + vh);
      if (ex > sx && ey > sy) ctx.drawImage(world, sx, sy, ex - sx, ey - sy, sx - cx, sy - cy, ex - sx, ey - sy);
      drawWater(ctx, cx, cy, vw, vh, t, MAXOV ? 1e9 : 6);
      g = ctx; ox = cx; oy = cy;
      const vis = (x, y, m = 40) => x > cx - m && x < cx + vw + m && y > cy - m && y < cy + vh + m * 1.5;
      for (const fn of life.sea) fn(t, vis);
      const un = unlockedN();
      for (let i = 1; i < J.STAGES.length; i++) { const b = SEGS[i].box; if (b[2] < cx || b[0] > cx + vw || b[3] < cy || b[1] > cy + vh) continue; this.drawPath(i, un, t); }
      for (const fn of life.land) fn(t, vis);
      for (let i = 1; i <= J.STAGES.length; i++) { const n = NODES[i]; if (vis(n.x, n.y, 60)) { const lm = LMA[n.key]; if (lm) lm(n.x, n.y, t, i); } }
      for (let i = 1; i <= J.STAGES.length; i++) { const n = NODES[i]; if (vis(n.x, n.y, 30)) this.drawNode(i, un, t); }
      if (live) this.drawJamie(t);
      for (const fn of life.air) fn(t, vis);
      if (live && this.msg) this.drawMsg(t);
      g = null;
    },
    nodeOpen(i, un) { return i <= un && !(this.anim && i === this.anim.seg + 1 && this.anim.phase < 2); },
    drawPath(i, un, t) {
      const seg = SEGS[i];
      let lim = this.nodeOpen(i + 1, un) ? 1e9 : -1;
      if (this.anim && this.anim.seg === i) lim = this.anim.p * seg.total;
      for (let k = 0; k < seg.dots.length; k++) {
        const d = seg.dots[k], on = d.s <= lim, x = d.x, y = d.y;
        if (d.m === 'walk') {
          if (on) { R(OUT, x - 1, y - 1, 4, 4); R('#fff6d8', x, y, 2, 2); R('#c8a878', x + 1, y + 1, 1, 1); }
          else if (k % 2 === 0) { R(OUT, x - 1, y - 1, 3, 3); R('#8a7a92', x, y, 1, 1); }
        } else if (d.m === 'boat' || d.m === 'sub') {
          if (on) { const w = (k + (t >> 4)) % 3 === 0 ? 2 : 3; R('#ffffff', x - 1, y, w, 1); R(moodAt(x, y)[3], x - 1, y + 1, w, 1); }
          else if (k % 2 === 0) R(moodAt(x, y)[1], x, y, 2, 1);
        } else {
          if (on) { const tw = ((t >> 3) + k) % 6; R(OUT, x - 1, y - 1, 3, 3); R(tw === 0 ? '#ffffff' : '#ffd84a', x, y, 1, 1); if (tw === 0) { R('#fff6c0', x - 2, y, 1, 1); R('#fff6c0', x + 2, y, 1, 1); R('#fff6c0', x, y - 2, 1, 1); R('#fff6c0', x, y + 2, 1, 1); } }
          else if (k % 2 === 0) { R(OUT, x - 1, y - 1, 3, 3); R('#6a5a8a', x, y, 1, 1); }
        }
      }
      if (this.anim && this.anim.seg === i && this.anim.phase === 1) { // sparkle at the tip of the growing path
        segAt(seg, lim, SQ); const s = 2 + ((t >> 2) & 1);
        R('#ffffff', SQ.x - s, SQ.y, s * 2 + 1, 1); R('#ffffff', SQ.x, SQ.y - s, 1, s * 2 + 1); R('#ffe27a', SQ.x - 1, SQ.y - 1, 3, 3); R('#ffffff', SQ.x, SQ.y, 1, 1);
      }
    },
    drawNode(i, un, t) {
      const n = NODES[i], st = n.st, x = n.x, y = n.y;
      const open = this.nodeOpen(i, un), clr = open && isCleared(i), info = stageInfo(i);
      let pop = 0;
      if (this.anim && this.anim.seg + 1 === i && this.anim.phase === 2) pop = this.anim.t;
      // beacon rings on open stages not yet cleared
      if (open && !clr) {
        const ph = ((t + i * 13) % 80) / 80;
        g.globalAlpha = 1 - ph; ring(x, y + 1, Math.round(9 + ph * 12), Math.round(6 + ph * 7), info.boss ? '#ff6a5a' : '#fff6c0'); g.globalAlpha = 1;
      }
      if (pop) { const k = Math.min(1, pop / 18); g.globalAlpha = 1 - k; ring(x, y, Math.round(8 + k * 26), Math.round(5 + k * 16), '#ffffff'); g.globalAlpha = 1; for (let s = 0; s < 8; s++) { const a = s * Math.PI / 4 + 0.3, r = 6 + Math.min(1, pop / 24) * 22; if (pop < 30) { R('#ffe27a', x + Math.cos(a) * r - 1, y + Math.sin(a) * r * 0.7 - 4, 2, 2); R('#ffffff', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7 - 4, 1, 1); } } }
      const lift = pop ? Math.round(Math.max(0, Math.sin(Math.min(1, pop / 16) * Math.PI) * 5)) : 0;
      const face = !open ? '#5e5070' : clr ? '#ffc93a' : info.shmup ? '#8ee0ff' : info.boss ? '#ff5a4a' : '#fff6d8';
      const side = !open ? '#3a2c4c' : clr ? '#b87818' : info.shmup ? '#3a8ee8' : info.boss ? '#a8302a' : '#c8a878';
      const yy = y - lift;
      ell(x, yy + 2, 9, 6, OUT); ell(x, yy + 3, 8, 4, side); ell(x, yy, 8, 4, face);
      R(open ? '#ffffff' : '#7a6c8c', x - 5, yy - 3, 4, 1);
      if (!open) { // padlock
        R(OUT, x - 3, yy - 6, 7, 5); R('#5e5070', x - 1, yy - 4, 3, 3); R('#d8d0e8', x - 2, yy - 5, 1, 4); R('#d8d0e8', x + 2, yy - 5, 1, 4); R('#d8d0e8', x - 1, yy - 5, 3, 1);
        R(OUT, x - 4, yy - 2, 9, 6); R('#e8b030', x - 3, yy - 1, 7, 4); R('#ffe27a', x - 3, yy - 1, 7, 1); R(OUT, x, yy, 1, 2);
      } else if (info.shmup) {
        const k = st.n; F.draw(g, 'S' + k, x - ox, yy - 3 - oy, { align: 'center', color: '#24479c' });
      } else {
        F.draw(g, String(st.n), x - ox, yy - 3 - oy, { align: 'center', color: info.boss && !clr ? '#fff6d8' : OUT });
      }
      if (clr) { // flag; a gold star flag when every gem is found
        const gems = st.kind === 'level' ? (J.save.gems[st.n] || [0, 0, 0]) : [0, 0, 0], all = gems[0] && gems[1] && gems[2];
        const fx = x + 8, fy = yy - 15, w = ((t + i * 7) >> 4) & 1;
        R(OUT, fx - 1, fy - 1, 3, 17); R('#e8e0f0', fx, fy, 1, 15); R(OUT, fx - 1, fy - 3, 3, 3); R('#ffc93a', fx, fy - 2, 1, 1);
        const fc = all ? ['#fff0a0', '#ffc93a', '#d88a18'] : ['#ff8a6a', '#e8343c', '#8e1230'];
        R(OUT, fx + 1, fy - 1, 9, 8); R(fc[1], fx + 1, fy, 7 - w, 6); R(fc[0], fx + 1, fy, 7 - w, 1); R(fc[2], fx + 1, fy + 5, 7 - w, 1); R(fc[1], fx + 7 - w, fy + 1 + w, 1 + w, 3);
        if (all) { R('#ffffff', fx + 3, fy + 1, 1, 4); R('#ffffff', fx + 2, fy + 2, 3, 1); R('#ffffff', fx + 2, fy + 4, 1, 1); R('#ffffff', fx + 4, fy + 4, 1, 1); }
      }
      if (clr && st.kind === 'level') { // gems found, as three little gems under a cleared stage
        const gm = J.save.gems[st.n] || [0, 0, 0];
        for (let k = 0; k < 3; k++) { const gx = x - 8 + k * 6, gy = yy + 12; if (gm[k]) { R(OUT, gx - 1, gy - 1, 5, 3); R(OUT, gx, gy - 2, 3, 5); R('#5ad8ff', gx, gy, 3, 1); R('#5ad8ff', gx + 1, gy - 1, 1, 3); P('#ffffff', gx, gy); } else { R(OUT, gx, gy - 1, 3, 3); P('#6a5a8a', gx + 1, gy); } }
      }
      if (open && !clr && i === un && !this.anim && !this.mv && this.at !== i) { // bouncing arrow over the newest stage
        const by = yy - 30 - Math.abs(Math.round(Math.sin(t * 0.12) * 4));
        F.draw(g, '_', x - ox, by - oy, { align: 'center', color: '#ffe27a', outline: OUT });
      }
    },
    drawJamie(t) {
      const x = Math.round(this.jx), y = Math.round(this.jy), f = this.facing < 0, m = this.mode, alt = Math.round(this.alt);
      const moving = !!this.mv, hop = this.hop > 0 ? Math.round(Math.sin((this.hop / 12) * Math.PI) * 6) : 0;
      if (alt > 2) shadow(x, y + 1, 7, 2);
      const J0 = (pose, px, py, o = {}) => J.drawJamie(g, pose, px - ox, py - oy, Object.assign({ flip: f, scarf: moving ? 'blow' : 'hang', t }, o));
      const ff = f ? -1 : 1;
      if (m === 'walk' || (!moving && !WATER_MODES[m] && !AIR_MODES[m])) {
        const pose = moving ? 'run' + (1 + (Math.floor(this.dist / 4) % 6)) : this.leaving ? 'jump' : (Math.floor(t / 100) % 7 === 6 ? 'blink' : 'idle');
        if (!alt) shadow(x, y + 1, 6, 1);
        J0(pose, x, y + 1 - hop);
      } else if (m === 'boat') {
        const bob = Math.round(Math.sin(t * 0.12)), wk = (t >> 2) & 3;
        for (let k = 1; k < 5; k++) { R('#ffffff', x - ff * (14 + k * 4) - (k === wk ? 1 : 0), y + 1 + (k & 1), 2, 1); }
        spr('boat_sail', x + ff * 1, y + bob, f); J0('idle', x - ff * 5, y - 3 + bob - hop); spr('boat_hull', x, y + bob, f);
      } else if (m === 'sub') {
        const bob = Math.round(Math.sin(t * 0.1));
        J0('idle', x - ff * 1, y - 7 + bob - hop); spr('sub', x, y + bob, f);
        R(moodAt(x, y)[3], x - 18, y + 3, 37, 1); R('#ffffff', x - 16 + ((t >> 2) % 6), y + 3, 4, 1); R('#ffffff', x + 8 - ((t >> 2) % 6), y + 3, 3, 1);
        if ((t >> 3) % 4 === 0) { R('#e6fbff', x - ff * 22, y - 2 - ((t >> 1) & 3), 2, 2); }
      } else {
        const yy = y - alt;
        if (m === 'plane') { spr('plane_back', x, yy, f); J0('idle', x - ff * 3, yy + 1); spr('plane_front' + ((t >> 1) & 1), x, yy, f); }
        else if (m === 'broom') { for (let k = 0; k < 4; k++) { const sx = x - ff * (24 + k * 6), sy = yy - 4 + Math.round(Math.sin(t * 0.2 + k) * 2); if (((t >> 2) + k) % 3) P(k % 2 ? '#d6a8ff' : '#ffffff', sx, sy); } J0('crouch', x, yy - 2); spr('broom', x, yy, f); }
        else if (m === 'rocket') { J0('idle', x - ff * 1, yy + 3); spr('rocket' + ((t >> 2) & 1), x, yy, f); g.globalAlpha = 0.35; spr('dome', x, yy - 11, f); g.globalAlpha = 1; if ((t & 3) === 0) life.puff(x - ff * 28, yy - 4); }
        else if (m === 'dragon') { const w = (t >> 4) & 1; spr('dragon_wing' + w, x - ff * 2, yy, f); J0('crouch', x - ff * 2, yy - 5); spr('dragon_body', x, yy, f); }
        else if (m === 'star') { for (let k = 1; k < 6; k++) { const sx = x - ff * (6 + k * 5), sy = yy + 6 + Math.round(Math.sin(t * 0.3 + k) * 1.5); R(k < 3 ? '#fff0a0' : '#ffc93a', sx, sy, k < 3 ? 2 : 1, k < 3 ? 2 : 1); } spr('ridestar', x, yy + 1, f); J0('idle', x, yy + 1); }
        else if (m === 'sky') { J0('idle', x, yy - 1); spr('ridecloud', x, yy + 4, f); }
        else { for (let k = 1; k < 7; k++) R(k % 2 ? '#ffe27a' : '#ffffff', x - ff * (4 + k * 5), yy - 10 + (k & 1), 2, 2); J0('peak', x, yy); }
      }
    },
    drawMsg(t) {
      const n = NODES[this.msg.i]; if (!n) return;
      const s = this.msg.s, w = F.width(s) + 8, x = Math.round(n.x - w / 2), y = Math.round(n.y - 40 - Math.min(4, this.msg.t / 2));
      g.globalAlpha = Math.min(1, (90 - this.msg.t) / 15);
      R(OUT, x - 1, y - 1, w + 2, 13); R(s === 'LOCKED' ? '#5e5070' : '#ffa83a', x, y, w, 11); R(OUT, n.x - 1, y + 11, 3, 2); R(OUT, n.x, y + 13, 1, 1);
      F.draw(g, s, x + 4 - ox, y + 2 - oy, { color: '#fff6d8' });
      g.globalAlpha = 1;
    },
    drawUI(ctx, vw, vh, t) {
      const sl = J.view.safeL || 0, sr = J.view.safeR || 0, st0 = J.view.safeT || 0;
      const touch = J.input.lastDevice === 'touch', mh = touch ? Math.ceil(44 / (J.view.scale / (J.view.dpr || 1))) : 16;
      // back to the title
      ui.panel(ctx, sl + 3, st0 + 3, 46, 13, 'rgba(28,16,44,0.85)', '#8a7aa8');
      text(ctx, '{ TITLE', sl + 8, st0 + 6, { color: '#fff6d8' });
      this.backRect = { x: 0, y: 0, w: sl + 56, h: Math.max(20, mh) + st0 };
      // totals: lives, all gems, coins
      const gems = Object.keys(J.save.gems).reduce((a, k) => a + (+k <= 40 ? J.save.gems[k].reduce((x, y) => x + y, 0) : 0), 0);
      const sGem = gems + '/120', sLife = 'x' + J.session.lives, sCoin = 'x' + String(J.session.coins).padStart(2, '0');
      const tw = 14 + F.width(sLife) + 14 + F.width(sGem) + 12 + F.width(sCoin) + 6, tx = vw - sr - tw - 3;
      ui.panel(ctx, tx, st0 + 3, tw, 13, 'rgba(28,16,44,0.85)', '#8a7aa8');
      this.hudRect = { x: tx - 2, y: 0, w: tw + 6, h: st0 + 18 };
      ctx.save(); ctx.beginPath(); ctx.rect(tx, st0 + 3, 14, 13); ctx.clip(); A.draw(ctx, 'j_head', tx - 1, st0 + 2, {}); ctx.restore();
      let x = tx + 14; text(ctx, sLife, x, st0 + 6); x += F.width(sLife) + 9;
      A.draw(ctx, 'gem_s', x, st0 + 14, {}); x += 5; text(ctx, sGem, x, st0 + 6, { color: '#8ee0ff' }); x += F.width(sGem) + 8;
      A.draw(ctx, 'coin_s', x, st0 + 15, {}); x += 5; text(ctx, sCoin, x, st0 + 6, { color: '#ffe27a' });
      // world banner
      if (this.banner) {
        const b = this.banner, c = b.c, k = b.t < 16 ? J.ease.outBack(b.t / 16) : b.t > 170 ? 1 - (b.t - 170) / 20 : 1;
        const by = Math.round(st0 + 20 - (1 - k) * 60);
        ctx.drawImage(c, Math.round(vw / 2 - c.width / 2), by);
      }
      this.drawPanel(ctx, vw, vh, t, sl, sr, touch, mh);
    },
    drawPanel(ctx, vw, vh, t, sl, sr, touch, mh) {
      const info = stageInfo(this.goal), st = info.st, ph = this.panelH();
      const pw = Math.min(vw - 8 - sl - sr, 430), px = Math.round(sl + (vw - sl - sr - pw) / 2), py = vh - ph - 3;
      this.panelRect = { x: px - 2, y: py - 2, w: pw + 4, h: ph + 6 };
      ui.panel(ctx, px, py, pw, ph, 'rgba(24,14,40,0.93)', '#fff6d8');
      const playable = J.stagePlayable(st), wc = WORLD_COL[info.w - 1];
      // the PLAY button
      const bw = touch ? 52 : 56, bh = Math.min(ph - 10, 22), bx = px + pw - bw - 6, by = py + Math.round((ph - bh) / 2);
      const ready = playable && !this.mv && !this.anim;
      const pulse = ready && ((t >> 4) & 1);
      ui.panel(ctx, bx, by, bw, bh, !playable ? 'rgba(90,74,110,0.95)' : ready ? (pulse ? 'rgba(255,190,80,0.98)' : 'rgba(255,170,60,0.98)') : 'rgba(160,110,60,0.9)', ready ? '#fff6c0' : '#8a7aa8');
      const ty = by + Math.round(bh / 2) - 3;
      if (!playable) { text(ctx, 'COMING', bx + bw / 2, ty - 4, { align: 'center', color: '#c8c0e0', outline: null }); text(ctx, 'SOON', bx + bw / 2, ty + 4, { align: 'center', color: '#c8c0e0', outline: null }); }
      else if (touch) text(ctx, 'PLAY', bx + bw / 2, ty, { align: 'center', color: OUT, outline: '#fff6c0' });
      else {
        const key = J.input.lastDevice === 'pad' ? (J.input.padLabel('jump') === 'CROSS' ? 'x' : J.input.padLabel('jump')) : 'Z';
        const kw = F.width(key) + 4;
        ctx.fillStyle = OUT; ctx.fillRect(bx + 5, ty - 3, kw + 2, 13); ctx.fillStyle = '#fff6d8'; ctx.fillRect(bx + 6, ty - 2, kw, 10); ctx.fillStyle = '#c8b898'; ctx.fillRect(bx + 6, ty + 7, kw, 1);
        F.draw(ctx, key, bx + 8, ty, { color: OUT });
        text(ctx, 'PLAY', bx + 11 + kw + Math.round((bw - 16 - kw - F.width('PLAY')) / 2), ty, { color: OUT, outline: '#fff6c0' });
      }
      this.playRect = { x: bx - 6, y: Math.min(by, py + ph / 2 - mh / 2) - 2, w: bw + 12, h: Math.max(bh, mh) + 4 };
      // stats: gems, secrets, best
      const sx = bx - 8, r1 = py + Math.round(ph / 2) - 15, best = (J.save.best || {})[J.stageKey(st)] || 0;
      let statW = 0;
      if (st.kind === 'level') {
        const gm = J.save.gems[st.n] || [0, 0, 0], sec = Math.min((J.save.secrets[st.n] || []).length, (info.d && info.d.secrets) || 3), tot = (info.d && info.d.secrets) || 3;
        const s2 = 'SECRETS ' + sec + '/' + tot, s3 = 'BEST ' + best;
        statW = Math.max(F.width(s2), F.width(s3), 30);
        for (let k = 0; k < 3; k++) A.draw(ctx, gm[k] ? 'gem_s' : 'gem_empty', sx - statW + 4 + k * 10, r1 + 8, {});
        text(ctx, s2, sx - statW, r1 + 11, { color: sec >= tot ? '#ffe27a' : '#c8c0e0' });
        text(ctx, s3, sx - statW, r1 + 21, { color: '#c8c0e0' });
      } else {
        const s3 = 'BEST ' + best; statW = Math.max(F.width(s3), F.width('SHOOTER'));
        text(ctx, 'SHOOTER', sx - statW, r1 + 2, { color: '#8ee0ff' }); text(ctx, 'STAGE', sx - statW, r1 + 11, { color: '#8ee0ff' }); text(ctx, s3, sx - statW, r1 + 21, { color: '#c8c0e0' });
      }
      // names
      const lw = sx - statW - 10 - (px + 7);
      const top = py + Math.round(ph / 2) - 15;
      text(ctx, fitText('WORLD ' + info.w + '  ' + J.WORLDS[info.w - 1].name.toUpperCase(), lw), px + 7, top, { color: wc });
      const lab = (info.boss ? '* ' : '') + info.label;
      text(ctx, fitText(lab, lw), px + 7, top + 10, { color: info.boss ? '#ff8a6a' : '#ffe27a' });
      text(ctx, fitText(playable ? info.tag : 'COMING SOON', lw), px + 7, top + 20, { color: '#c8c0e0' });
    },
    // full-map render for the docs / tools (no UI)
    _overview(ctx, x, y, w, h, t = 0) {
      build(); if (!SPR.boat_hull) { makeVehicles(); makeLife(); }
      const vw = J.view.w, vh = J.view.h;
      J.view.w = w; J.view.h = h;
      MAXOV = true;
      this.paintWorld(ctx, x, y, w, h, t, false);
      MAXOV = false;
      J.view.w = vw; J.view.h = vh;
    },
  };
  let MAXOV = false;
  J.ui.map = M;

  J.mapKit = {
    MW, MH, BIO, BIOK, POS, NODES, SEGS, RIVERS, R, P, ell, ring, ball, tri, box, shadow, line, grid, mk, spr, SPR, withTarget, hash, vnoise, bay, rnd, clamp, sstep, edgeY, OUT,
    tAt, bioAt, moodAt, WATER_MODES, AIR_MODES, segAt, deco, consts: { MOODS, SKY, FALLBACK, SHMUP_TAG, VEHICLE, WORLD_COL, WORLD_SUB, keyOf },
    get: () => ({ world, T, DS, DL, MOOD, BI, FALLS, routes }), routeCheck,
  };
})();
