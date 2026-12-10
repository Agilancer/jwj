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

  // ---------- biomes: [dark, mid, light] ground, beach rim, cliff ramp, cliff height ----------
  const BIO = {
    grass: { c: ['#2f8a3c', '#56b848', '#92e060'], rim: '#f4dc9c', cl: ['#d8a870', '#a87850', '#6e4838'], ch: 6 },
    forest: { c: ['#1f6a40', '#2f8a44', '#58b050'], rim: '#d8cc8c', cl: ['#c09868', '#96704c', '#604034'], ch: 6 },
    rock: { c: ['#5a4a88', '#7c6cac', '#a898d0'], rim: '#c8b8e8', cl: ['#9a8ac0', '#6a5a98', '#40306a'], ch: 8 },
    sand: { c: ['#d09a50', '#ecc070', '#fde4a0'], rim: '#fff4c8', cl: ['#e8c080', '#c09058', '#8a6040'], ch: 3 },
    stone: { c: ['#6a6a8c', '#8c8cac', '#b4b4d0'], rim: '#c8c8e0', cl: ['#a0a0c0', '#70709a', '#44446a'], ch: 9 },
    snow: { c: ['#a8c0ec', '#dce8fc', '#ffffff'], rim: '#ffffff', cl: ['#c8d8f8', '#88a0d8', '#5868a8'], ch: 7 },
    hills: { c: ['#2a8050', '#48a858', '#80cc68'], rim: '#e8d8a0', cl: ['#c8a070', '#987050', '#604438'], ch: 6 },
    works: { c: ['#6a4c44', '#8c6a58', '#b08c70'], rim: '#c8a888', cl: ['#a88468', '#7a5a4c', '#4a3438'], ch: 7 },
    lava: { c: ['#3a1c28', '#5a2a30', '#7e3c38'], rim: '#8a4a40', cl: ['#7a3a38', '#4e2430', '#2c1424'], ch: 9 },
    jungle: { c: ['#126a48', '#1e9450', '#52c458'], rim: '#f0e098', cl: ['#b89860', '#86683c', '#503c30'], ch: 6 },
    swamp: { c: ['#2a5a50', '#44785a', '#709c60'], rim: '#8cac70', cl: ['#7a8458', '#566044', '#343c38'], ch: 3 },
    highland: { c: ['#1c7858', '#34a068', '#70cc78'], rim: '#c8e0a0', cl: ['#a8a888', '#74786c', '#444a54'], ch: 11 },
    spook: { c: ['#3c3a5c', '#585878', '#7a7c94'], rim: '#8c8ca8', cl: ['#7c7698', '#544c74', '#30284c'], ch: 7 },
    patch: { c: ['#4a4a3c', '#6e6c48', '#98945c'], rim: '#a8a070', cl: ['#8a7c68', '#5c5050', '#342c40'], ch: 6 },
    candy: { c: ['#e878b0', '#f8a8cc', '#ffd4e4'], rim: '#fff0f4', cl: ['#f8c8d8', '#d080b0', '#8a4888'], ch: 6 },
    choco: { c: ['#6a3c30', '#8e5438', '#b87848'], rim: '#e8c8a0', cl: ['#a86c44', '#74442e', '#44242a'], ch: 6 },
    mint: { c: ['#58c8a8', '#8ce8c4', '#d0fce4'], rim: '#fff8f0', cl: ['#c0f0dc', '#68b8a8', '#387888'], ch: 6 },
    coral: { c: ['#e0a878', '#f4cc98', '#fff0c8'], rim: '#fff8e0', cl: ['#f0b8a0', '#d07888', '#8a4870'], ch: 2 },
    storm: { c: ['#34405e', '#4c5c7c', '#7484a0'], rim: '#8494b0', cl: ['#64748e', '#3c4866', '#1e2440'], ch: 14 },
    ash: { c: ['#4a4450', '#6a626c', '#8c848c'], rim: '#9a9098', cl: ['#7a707c', '#4c4458', '#281e38'], ch: 8 },
    bone: { c: ['#7c6c74', '#a89890', '#d4c8b0'], rim: '#e4dcc8', cl: ['#b0a090', '#74646c', '#3c2e44'], ch: 8 },
    obsid: { c: ['#241a3c', '#3a2a58', '#584078'], rim: '#6a4c8c', cl: ['#4a3468', '#2c1e48', '#160e2c'], ch: 10 },
  };
  const BIOK = Object.keys(BIO);
  BIOK.forEach((k, i) => { BIO[k].id = i; BIO[k].out = J.mixHex(BIO[k].c[0], OUT, 0.55); });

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
  const FALLBACK = {
    11: ['Tangle Jungle', 'jungle'], 12: ['Murkmire', 'swamp'], 13: ['Sunken Temple', 'temple'], 14: ['Thunder Falls', 'falls'], 15: ['Canopy Crown', 'canopy'],
    16: ['Pumpkin Hollow', 'pumpkin'], 17: ['Gloomstone Graves', 'graveyard'], 18: ['Mournwood Manor', 'manor'], 19: ['Tick-Tock Tower', 'clocktower'], 20: ['Phantom Opera', 'opera'],
    21: ['Gumdrop Hills', 'gumdrop'], 22: ['Chocolate River', 'choco'], 23: ['Toybox Town', 'toybox'], 24: ['Carnival Lights', 'carnival'], 25: ['The Big Top', 'bigtop'],
    26: ['Moonhop Craters', 'moon'], 27: ['Comet Trail', 'comet'], 28: ['Starlight Station', 'station'], 29: ['Nebula Drift', 'nebula'], 30: ['The Mothership', 'mothership'],
    31: ['Coral Gardens', 'coral'], 32: ['Wreckers Reef', 'wreck'], 33: ['Stormbreak Cliffs', 'storm'], 34: ['Sky Ruins', 'ruins'], 35: ["Kraken's Lair", 'lair'],
    36: ['Ashen Wastes', 'ashen'], 37: ['Bone Bridge', 'bone'], 38: ['Obsidian Maze', 'obsidian'], 39: ['Echo Gauntlet', 'echo'], 40: ["Velscour's Throne", 'throne'],
  };
  const SHMUP_TAG = ['TAKE TO THE SKIES!', 'DOWN INTO THE DEEP!', 'A HAUNTED NIGHT RIDE!', 'DODGE THE ASTEROIDS!', 'RIDE THE DRAGON!'];
  const VEHICLE = ['plane', 'sub', 'broom', 'rocket', 'dragon'];
  const WORLD_COL = ['#9be466', '#a8d8ff', '#52e0a0', '#c8a8f0', '#ffa8d0', '#a8b8ff', '#5ad8d8', '#ff6a5a'];
  const WORLD_SUB = ['SUNSHINE AND SEA BREEZE', 'SNOW, STEAM AND FIRE', 'DEEP GREEN AND DRIPPING', 'WHERE IT IS ALWAYS MIDNIGHT', 'SWEET TOOTH PARADISE', 'ABOVE THE CLOUDS, AMONG THE STARS', 'WRECKS, REEFS AND RAIN', 'THE DEMON LORD IS WAITING'];

  const NODES = []; // 1-based, parallel to J.STAGES
  const SEGS = [];  // SEGS[i] joins node i to node i+1: {pts:[{x,y,m}], len:[], total}
  const keyOf = (s) => (s.kind === 'level' ? 'L' : 'S') + s.n;
  const WATER_MODES = { boat: 1, sub: 1 };
  const AIR_MODES = { plane: 1, broom: 1, cannon: 1, rocket: 1, dragon: 1, star: 1 };
  function buildGraph() {
    J.STAGES.forEach((s) => { const p = POS[keyOf(s)]; NODES[s.index] = { x: p[0], y: p[1], st: s, key: keyOf(s) }; });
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
      let L = 0; pts.forEach((p, k) => { if (k) L += Math.hypot(p.x - pts[k - 1].x, p.y - pts[k - 1].y); len.push(L); });
      // junctions between legs (docks, launch pads)
      const joints = []; for (let k = 1; k < pts.length; k++) if (pts[k].m !== pts[k - 1].m) joints.push({ x: pts[k - 1].x, y: pts[k - 1].y, a: pts[k - 1].m, b: pts[k].m, k });
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach((p) => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
      SEGS[i] = { pts, len, total: L, joints, box: [x0, y0, x1, y1] };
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

  // ---------- static world painting ----------
  let g = null; // current paint target
  const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const ell = (cx, cy, rx, ry, c) => { g.fillStyle = c; cx = Math.round(cx); cy = Math.round(cy); for (let dy = -ry; dy <= ry; dy++) { const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry || 1))) + 0.35); g.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1); } };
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
  const box = (x, y, w, h, p, out = OUT) => { R(out, x - 1, y - 1, w + 2, h + 2); R(p[1], x, y, w, h); R(p[2], x, y, Math.max(1, Math.round(w * 0.25)), h); R(p[0], x + w - Math.max(1, Math.round(w * 0.25)), y, Math.max(1, Math.round(w * 0.25)), h); };
  const shadow = (cx, cy, rx, ry) => { for (let dy = -ry; dy <= ry; dy++) { const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry || 1)))); for (let dx = -hw; dx <= hw; dx++) if (((cx + dx + cy + dy) & 1) === 0) R('rgba(26,14,48,0.5)', cx + dx, cy + dy, 1, 1); } };

  let world = null, T = null, DS = null, MOOD = null, BI = null;
  const tAt = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? 0 : T[(y | 0) * MW + (x | 0)]);

  function buildTerrain() {
    const N = MW * MH;
    const H = new Float32Array(N).fill(-1);
    BI = new Uint8Array(N); T = new Uint8Array(N); MOOD = new Uint8Array(N);
    const K = new Uint8Array(N);
    for (const [bx, by, rx, ry, bio, rough] of LANDS) {
      const x0 = Math.max(0, Math.floor(bx - rx * 1.5)), x1 = Math.min(MW - 1, Math.ceil(bx + rx * 1.5)), y0 = Math.max(0, Math.floor(by - ry * 1.5)), y1 = Math.min(MH - 1, Math.ceil(by + ry * 1.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = (x - bx) / rx, dy = (y - by) / ry;
        const n = (vnoise(x / 36, y / 36) * 0.6 + vnoise(x / 13, y / 13) * 0.3 + vnoise(x / 5, y / 5) * 0.1 - 0.5) * 0.55 * rough;
        const v = 1 - Math.sqrt(dx * dx + dy * dy) + n;
        if (v <= 0) continue;
        const i = y * MW + x, vv = v + (vnoise(x / 34 + bio * 9.7, y / 34) - 0.5) * 0.5 + (vnoise(x / 9 + bio * 3.1, y / 9) - 0.5) * 0.16;
        if (vv > H[i]) { H[i] = vv; BI[i] = bio; }
      }
    }
    for (const [bx, by, rx, ry] of LAKES) {
      for (let y = Math.floor(by - ry * 1.4); y <= by + ry * 1.4; y++) for (let x = Math.floor(bx - rx * 1.4); x <= bx + rx * 1.4; x++) {
        const dx = (x - bx) / rx, dy = (y - by) / ry;
        if (1 - Math.sqrt(dx * dx + dy * dy) + (vnoise(x / 11, y / 11) - 0.5) * 0.4 > 0) H[y * MW + x] = -1;
      }
    }
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x; T[i] = H[i] > 0 ? 1 : (y < edgeY(x) ? 3 : 0); }
    // cliffs hang below every south-facing shore
    for (let x = 0; x < MW; x++) for (let y = 0; y < MH - 1; y++) {
      const i = y * MW + x;
      if (T[i] !== 1 || T[i + MW] === 1 || T[i + MW] === 2) continue;
      const b = BIO[BIOK[BI[i]]], ch = b.ch + (hash(x >> 2, 3) < 0.3 ? 1 : 0) + (hash(x >> 3, 5) < 0.25 ? -1 : 0);
      for (let k = 1; k <= ch && y + k < MH; k++) { const j = i + k * MW; if (T[j] === 1) break; T[j] = 2; BI[j] = BI[i]; K[j] = Math.max(1, Math.round((k / ch) * 10)); }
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
    DS = new Uint8Array(N); for (let i = 0; i < N; i++) DS[i] = Math.min(255, Math.round(dsea[i] / 3));
    // paint
    world = J.makeCanvas(MW, MH); g = world.ctx;
    const img = g.createImageData(MW, MH), px = img.data;
    const rgb = (c) => J.hex(c);
    const bio = BIOK.map((k) => { const b = BIO[k]; return { c: b.c.map(rgb), rim: rgb(b.rim), cl: b.cl.map(rgb), out: rgb(b.out) }; });
    const moods = MOODS.map((m) => m.c.map(rgb)), sky = SKY.map(rgb), outc = rgb(OUT);
    const put = (i, c) => { px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255; };
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const i = y * MW + x, t = T[i], bz = bay(x, y);
      if (t === 1) {
        const b = bio[BI[i]], dl = dland[i] / 3;
        const up = y > 0 ? T[i - MW] : 1, lf = x > 0 ? T[i - 1] : 1, rt = x < MW - 1 ? T[i + 1] : 1;
        if (up !== 1 || lf !== 1 || rt !== 1) { put(i, b.out); continue; }
        if (BI[i - MW] !== BI[i] || BI[i - 1] !== BI[i]) { put(i, b.c[0]); continue; } // a little ledge where two kinds of ground meet
        if (dl <= 3.4 + (bz - 0.5) * 1.6) { put(i, b.rim); continue; }
        // patchy ground, lit towards the north-west shore
        const grad = (dland[Math.min(N - 1, i + 3 * MW + 3)] - dland[Math.max(0, i - 3 * MW - 3)]) / 18;
        const n = vnoise(x / 52 + 31, y / 34) * 0.68 + vnoise(x / 19, y / 13 + 17) * 0.32;
        const s = n + clamp(grad, -1, 1) * 0.22 + (dl < 9 ? 0.1 : 0) + (bz - 0.5) * 0.06;
        put(i, s < 0.4 ? b.c[0] : s < 0.66 ? b.c[1] : b.c[2]);
      } else if (t === 2) {
        const b = bio[BI[i]], k = K[i];
        const streak = hash(x >> 1, 11) < 0.28;
        put(i, T[Math.min(N - 1, i + MW)] !== 2 && T[Math.min(N - 1, i + MW)] !== 1 ? outc : k <= 2 ? b.cl[0] : k <= 6 ? (streak ? b.cl[2] : b.cl[1]) : b.cl[2]);
      } else if (t === 3) {
        const d = edgeY(x) - y + (bz - 0.5) * 12;
        put(i, sky[d < 8 ? 0 : d < 22 ? 1 : d < 46 ? 2 : d < 80 ? 3 : d < 122 ? 4 : d < 170 ? 5 : 6]);
      } else {
        // which sea mood rules here (dithered borders)
        let mi = 0, best = 9;
        const wob = (vnoise(x / 70, y / 70) - 0.5) * 0.3;
        for (let k = 1; k < MOODS.length; k++) { const m = MOODS[k], d = Math.hypot(x - m.x, (y - m.y) * 1.25) / m.r + wob; if (d < best) { best = d; mi = k; } }
        if (best > 0.8 + bz * 0.2) mi = 0;
        MOOD[i] = mi;
        const m = moods[mi], ds = DS[i] + (bz - 0.5) * 5 + (vnoise(x / 22, y / 22) - 0.5) * 6;
        const hz = y - edgeY(x);
        if (hz < 16 + (bz - 0.5) * 14 && x > 880) put(i, hz < 7 + (bz - 0.5) * 6 ? m[3] : m[2]);
        else if (ds < 4) put(i, m[3]);
        else if (ds < 12) put(i, m[2]);
        else if (ds < 34 || vnoise(x / 80 + 5, y / 50) + (bz - 0.5) * 0.25 > 0.56) put(i, m[1]);
        else put(i, m[0]);
      }
    }
    g.putImageData(img, 0, 0);
    return { dland };
  }

  J.mapKit = { MW, MH, BIO, POS, NODES, SEGS, R, ell, ball, tri, box, shadow, hash, vnoise, bay, rnd, clamp, edgeY, OUT, tAt, WATER_MODES, AIR_MODES };
  J.mapKit.setG = (c) => { g = c; };
  J.mapKit.build = () => { buildGraph(); return buildTerrain(); };
  J.mapKit.get = () => ({ world, T, DS, MOOD, BI });
  J.mapKit.consts = { MOODS, SKY, FALLBACK, SHMUP_TAG, VEHICLE, WORLD_COL, WORLD_SUB, keyOf };
})();
