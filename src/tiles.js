'use strict';
/* Tiles: types, 41 visual themes, procedural pixel autotiling (prerendered), dynamic tile sprites.
   Everything is painted per pixel from hashes and small authored glyphs, once per room. */
(() => {
  const TS = J.TILE;
  // ---------------- tile types ----------------
  const T = {
    EMPTY: 0, GROUND: 1, HARD: 2, BRICK: 3, COINBRICK: 4, LUCKY: 5, LUCKYITEM: 6, USED: 7, HIDDEN: 8,
    ONEWAY: 9, SPIKES: 10, LIQUIDTOP: 11, LIQUID: 12, VINE: 13, CRUMBLE: 14, CRACKED: 15, FAKE: 16,
    PILLAR_L: 17, PILLAR_R: 18, BGWALL: 19, ICE: 20, CONV_L: 21, CONV_R: 22, SAND: 23, SPIKES_DOWN: 24, CHAIN: 25,
  };
  const SOLID = new Set([T.GROUND, T.HARD, T.BRICK, T.COINBRICK, T.LUCKY, T.LUCKYITEM, T.USED, T.CRUMBLE, T.CRACKED, T.PILLAR_L, T.PILLAR_R, T.ICE, T.CONV_L, T.CONV_R, T.SPIKES, T.SPIKES_DOWN]);
  const GROUNDLIKE = new Set([T.GROUND, T.CRACKED, T.FAKE, T.SAND]);
  const DYNAMIC = new Set([T.BRICK, T.COINBRICK, T.LUCKY, T.LUCKYITEM, T.USED, T.CRUMBLE, T.CRACKED, T.FAKE, T.CONV_L, T.CONV_R, T.SAND, T.LIQUIDTOP, T.LIQUID, T.HIDDEN]);
  const CHARMAP = {
    '#': T.GROUND, X: T.HARD, b: T.BRICK, c: T.COINBRICK, '?': T.LUCKY, '!': T.LUCKYITEM, h: T.HIDDEN, U: T.USED,
    '-': T.ONEWAY, '^': T.SPIKES, '~': T.LIQUIDTOP, w: T.LIQUID, '|': T.VINE, '=': T.CRUMBLE, x: T.CRACKED, f: T.FAKE,
    '[': T.PILLAR_L, ']': T.PILLAR_R, ',': T.BGWALL, I: T.ICE, '<': T.CONV_L, '>': T.CONV_R, s: T.SAND, v: T.SPIKES_DOWN, ':': T.CHAIN,
  };

  // ---------------- themes ----------------
  // capPal: outline, dark, mid, light, tip ; bodyPal: outline, dark, mid, light, speck, accent
  // platform = style of MOVING platforms (entities); ledge = painter for one-way tiles (defaults to platform)
  // optional: capOpt, soil, plank, marble, wall, under, vineStyle, hardStyle, brickStyle, crumble, liquidWanted
  const BONEPAL = { b: '#e8e0c8', s: '#a89a84', o: '#2a1e2a' };
  const THEMES = {
    // ===== World 1-2 (levels 1-10) =====
    meadow: {
      cap: 'grass', capPal: ['#173f22', '#2a7a32', '#46b23e', '#86dc52', '#c8f58a'],
      body: 'soil', bodyPal: ['#2b1420', '#5a2c20', '#7e4a2c', '#a2683a', '#c48a58', '#8e7c8c'], soil: { stones: 0.2 },
      brick: ['#3a1424', '#9a3826', '#c75a32', '#f28c52'], hard: ['#2a1631', '#66587c', '#8a7ea4', '#c0b6d6'],
      platform: 'log', pillar: 'stump', decor: 'meadow', bg: 'meadow', liquid: 'water', bgwall: ['#24141e', '#3a2228', '#4a2e30'],
      vine: ['#173f22', '#2a7a32', '#5cc046', '#9be466'], spike: 'metal',
    },
    forest: {
      cap: 'grass', capPal: ['#10301e', '#1f5f30', '#348c3c', '#5cbc48', '#a0e070'], capOpt: { long: 1 },
      body: 'soil', bodyPal: ['#1c0e18', '#3a1e1e', '#553024', '#704230', '#9a6644', '#8a5a2a'], soil: { roots: 1, strata: false, pebbles: 0.2 },
      brick: ['#2a1420', '#6e3a2a', '#8e5236', '#b87448'], hard: ['#1f1428', '#4e4060', '#6a5c80', '#968ab0'],
      platform: 'log', pillar: 'trunk', decor: 'forest', bg: 'forest', liquid: 'swamp', bgwall: ['#140c14', '#22161c', '#2e1e22'],
      vine: ['#10301e', '#1f5f30', '#48a83c', '#8ad85a'], spike: 'thorn',
    },
    cave: {
      cap: 'moss', capPal: ['#0c1a2a', '#164a52', '#24806e', '#46c4a0', '#9af0d0'],
      body: 'rock', bodyPal: ['#0e0a1c', '#241a40', '#34285a', '#4a3a7a', '#7ae0ff', '#e070ff'], deepKeep: true,
      brick: ['#120c22', '#3a2a5e', '#4e3a7a', '#6e5aa0'], hard: ['#120c22', '#3a3060', '#544a82', '#7a6eaa'],
      platform: 'scaffold', pillar: 'crystal', decor: 'cave', bg: 'cave', liquid: 'water', dark: true, bgwall: ['#0a0614', '#150e26', '#1e1634'],
      vine: ['#0c1a2a', '#164a52', '#2aa08a', '#6ae0c0'], spike: 'crystal', crumble: ['#0e0a24', '#2a6aa0', '#4aa0e0', '#a0e4ff'],
    },
    desert: {
      cap: 'sand', capPal: ['#5a2a1a', '#c87a3a', '#eaa856', '#ffd283', '#fff0c0'],
      body: 'sand', bodyPal: ['#3e1a1a', '#9a4e2a', '#c06e36', '#da8e4a', '#f0b070', '#7a3a24'],
      brick: ['#4a1e1a', '#a8582e', '#d07a3e', '#f4a45c'], hard: ['#3e1a1a', '#9a6a4a', '#c0906a', '#e8c08e'],
      platform: 'stone', pillar: 'sandcol', decor: 'desert', bg: 'desert', liquid: 'water', bgwall: ['#3a1c1a', '#5a2e24', '#6e3a2c'],
      vine: ['#3a3a1a', '#5a6a2a', '#8aa040', '#c0d060'], spike: 'metal', crumble: ['#3e1a1a', '#a86a3a', '#d49458', '#f8c888'],
    },
    castle: {
      cap: 'stone', capPal: ['#140c1e', '#3a3452', '#58506e', '#8a82a6', '#b4acd0'],
      body: 'masonry', bodyPal: ['#120a1a', '#2c2440', '#3e3656', '#544a72', '#6c6290', '#2a2036'],
      brick: ['#140c1e', '#4a3a5e', '#62527a', '#8676a0'], hard: ['#140c1e', '#3e3458', '#5a5078', '#857ba6'],
      platform: 'stone', pillar: 'column', decor: 'castle', bg: 'castle', liquid: 'lava', bgwall: ['#0c0812', '#1a1424', '#241c30'],
      vine: ['#140c1e', '#3a3452', '#6a6286', '#9a92b6'], spike: 'metal', chainVine: true, wall: 'brick', under: 'none',
    },
    snow: {
      cap: 'snow', capPal: ['#2a3a6a', '#9ab4e8', '#d6e6ff', '#ffffff', '#ffffff'],
      body: 'ice', bodyPal: ['#141a3a', '#2a3a7a', '#3e5aa8', '#5a86d0', '#a8d8ff', '#ffffff'],
      brick: ['#141a3a', '#4a6aa8', '#6a90cc', '#a0c8f0'], hard: ['#141a3a', '#4e5a88', '#7080b0', '#a8b8e0'],
      platform: 'iceledge', pillar: 'icecol', decor: 'snow', bg: 'snow', liquid: 'water', bgwall: ['#0e1430', '#182248', '#203058'],
      vine: ['#1a3a3a', '#2a6a5a', '#4a9a7a', '#8ad0a8'], spike: 'ice', under: 'icicle', crumble: ['#141a3a', '#6aa0e0', '#b0dcff', '#ffffff'],
    },
    beach: {
      cap: 'sand', capPal: ['#6a3a2a', '#d8a868', '#f4d08e', '#fff0c0', '#ffffff'],
      body: 'wetsand', bodyPal: ['#2a1a2a', '#6a4a4a', '#8a6458', '#a8806a', '#e8d0b0', '#ff9a8a'],
      brick: ['#2a1a2a', '#8a5a4a', '#b07a5e', '#d8a07a'], hard: ['#1c1a2e', '#5a6278', '#7a849c', '#aab4c8'],
      platform: 'pier', pillar: 'palm', decor: 'beach', bg: 'beach', liquid: 'sea', bgwall: ['#1a1424', '#2a2030', '#36283a'],
      vine: ['#173f22', '#2a7a32', '#5cc046', '#9be466'], spike: 'urchin', under: 'none',
    },
    sky: {
      cap: 'grass', capPal: ['#1a3a3a', '#2e7a52', '#4cb05a', '#94e06a', '#e0ffa0'],
      body: 'island', bodyPal: ['#2a1630', '#5a3060', '#7a4678', '#a06494', '#d090c0', '#f0c0ff'],
      brick: ['#2a1630', '#9a5a8a', '#c07aa8', '#eaa6d0'], hard: ['#2a1630', '#8a7ea4', '#b2a8c8', '#e4dcf4'],
      platform: 'cloud', pillar: 'column', decor: 'sky', bg: 'sky', liquid: 'water', bgwall: ['#2a1a40', '#3a2a58', '#4a3a6a'],
      vine: ['#1a3a3a', '#2e7a52', '#5cc06a', '#a0e890'], spike: 'metal', under: 'vines',
    },
    factory: {
      cap: 'metal', capPal: ['#0e1018', '#2a2a36', '#ffc020', '#ffe070', '#ffffff'],
      body: 'metal', bodyPal: ['#0c0e18', '#2a3444', '#3c4a5e', '#56687e', '#8aa0b8', '#ff6a3a'],
      brick: ['#0c0e18', '#5a3a2a', '#7a5038', '#a07050'], hard: ['#0c0e18', '#3a4658', '#566478', '#8494aa'], hardStyle: 'stud',
      platform: 'girder', pillar: 'pipe', decor: 'factory', bg: 'factory', liquid: 'acid', bgwall: ['#0a0c12', '#141820', '#1c222c'],
      vine: ['#0c0e18', '#3a4658', '#6a7890', '#a0aec4'], spike: 'metal', chainVine: true, wall: 'brick', under: 'none',
    },
    lava: {
      cap: 'crust', capPal: ['#12060a', '#5a1414', '#c03a1a', '#ff8a2a', '#ffd060'],
      body: 'basalt', bodyPal: ['#0a0408', '#1e1018', '#2c1820', '#3e2430', '#ff6a1a', '#ffb040'], deepKeep: true,
      brick: ['#0a0408', '#3a1e24', '#522a30', '#743a40'], hard: ['#0a0408', '#3a2a36', '#544050', '#7a6274'],
      platform: 'stone', pillar: 'column', decor: 'lava', bg: 'lava', liquid: 'lava', bgwall: ['#0a0406', '#180a10', '#220e16'],
      vine: ['#0a0408', '#3a2a36', '#6a5262', '#9a8294'], spike: 'metal', chainVine: true, wall: 'brick', under: 'none',
    },
    underground: {
      cap: 'stone', capPal: ['#1a0e14', '#4a2a2a', '#6a4034', '#8e5a44', '#b07a5a'],
      body: 'soil', bodyPal: ['#1a0c14', '#3e2020', '#56302a', '#704234', '#8e5a44', '#5a4a5a'], soil: { stones: 0.3 },
      brick: ['#1a0c14', '#6a3426', '#8e4a30', '#b46a44'], hard: ['#1a0c14', '#4a3a4e', '#64546a', '#8e7e96'],
      platform: 'log', pillar: 'stump', decor: 'none', bg: 'underground', liquid: 'water', bgwall: ['#140a10', '#24141a', '#2e1a20'],
      vine: ['#173f22', '#2a7a32', '#5cc046', '#9be466'], spike: 'metal',
    },
    // ===== World 3: Whispering Wilds (11-15) =====
    jungle: {
      cap: 'grass', capPal: ['#0c3324', '#147a3a', '#2bb04a', '#74e04e', '#d8ff7a'], capOpt: { long: 2 },
      body: 'soil', bodyPal: ['#24101c', '#52221e', '#7a3826', '#a05432', '#cc8048', '#3c9a48'], soil: { roots: 1, stones: 0.34, stonePal: ['#1c4a34', '#3c8a4c', '#8ad070'], pebbles: 0.2 },
      brick: ['#24101c', '#7a4a22', '#a86a2e', '#d89a48'], hard: ['#16241e', '#42584a', '#627a64', '#98b08c'], hardStyle: 'stone',
      platform: 'log', ledge: 'bamboo', pillar: 'bamboo', decor: 'jungle', bg: 'jungle', liquid: 'water', bgwall: ['#0e1a16', '#182a22', '#24382c'],
      vine: ['#0c3324', '#147a3a', '#3cc04e', '#9cf06a'], spike: 'thorn', under: 'vines', crumble: ['#24101c', '#6a7a2e', '#9aaa44', '#d0dc70'],
    },
    swamp: {
      // a crisp grass rim (bright top line, dark outline) on the banks, so solid ground never looks like
      // the bog (LIQ.swamp in world.js: olive-brown, matte, with a dark lip and bubbles)
      cap: 'grass', capPal: ['#0c180a', '#2a4c16', '#3e7024', '#6c9e34', '#b0da5c'],
      body: 'mud', bodyPal: ['#14101a', '#2c2826', '#423a30', '#5a503c', '#8a8458', '#3e5226'],
      brick: ['#14101a', '#4a3a2a', '#665038', '#8a7050'], hard: ['#14161a', '#3a4440', '#56625a', '#84907e'], hardStyle: 'stone',
      platform: 'log', ledge: 'plank', pillar: 'deadtree', decor: 'swamp', bg: 'swamp', liquid: 'swamp', bgwall: ['#0c0e10', '#181c1a', '#222822'],
      vine: ['#141a12', '#34421e', '#667a30', '#a0b050'], spike: 'thorn', under: 'vines',
    },
    temple: {
      cap: 'mossstone', capPal: ['#0e2a24', '#1e6a4c', '#3aa468', '#84dc8c', '#d4f8c0'],
      body: 'blocks', bodyPal: ['#0e1626', '#283a52', '#3c5670', '#5a7c92', '#8cb6be', '#3aa468'],
      brick: ['#0e1626', '#3a5a6a', '#547e88', '#84b4b0'], hard: ['#0e1626', '#34485e', '#4e6880', '#7c9cae'], hardStyle: 'stone',
      platform: 'stone', ledge: 'slab', pillar: 'carved', decor: 'temple', bg: 'temple', liquid: 'water', bgwall: ['#0a101c', '#142232', '#1c3040'],
      vine: ['#0e2a24', '#1e6a4c', '#3aa468', '#84dc8c'], vineStyle: 'kelp', spike: 'stone', wall: 'blocks', under: 'vines', rim: '#4a8a8a',
    },
    falls: {
      cap: 'grass', capPal: ['#0e3434', '#1a7a5c', '#34b478', '#7ce49a', '#d4ffc8'], capOpt: { long: 1 },
      body: 'cliff', bodyPal: ['#141a30', '#2c3c66', '#42588a', '#6684b0', '#a4cce4', '#e4f8ff'], wet: true,
      brick: ['#141a30', '#4a5a8a', '#667aa8', '#96aed0'], hard: ['#141a30', '#3c4a70', '#566890', '#8a9cc0'], hardStyle: 'stone',
      platform: 'stone', ledge: 'mossrock', pillar: 'rock', decor: 'falls', bg: 'falls', liquid: 'water', bgwall: ['#0c1224', '#162038', '#1e2c48'],
      vine: ['#0e3434', '#1a7a5c', '#3cc084', '#90f0a8'], spike: 'stone', under: 'vines',
    },
    canopy: {
      cap: 'leafy', capPal: ['#0e3a1e', '#1c7a2e', '#3cb03a', '#88de4a', '#e0ff8a'],
      body: 'bark', bodyPal: ['#20100e', '#48281a', '#684024', '#8c5c34', '#b88450', '#5a8a3a'],
      brick: ['#20100e', '#6a4a22', '#8c682e', '#b89246'], hard: ['#20100e', '#5a3a22', '#7a5430', '#a67c4a'], hardStyle: 'crate',
      platform: 'log', ledge: 'branch', pillar: 'trunk', decor: 'canopy', bg: 'canopy', liquid: 'water', bgwall: ['#160c0c', '#261614', '#34201a'],
      vine: ['#0e3a1e', '#1c7a2e', '#48b83c', '#a0e860'], spike: 'thorn', wall: 'planks', under: 'vines',
    },
    // ===== World 4: Spookmoor (16-20) =====
    pumpkin: {
      cap: 'grass', capPal: ['#2a1420', '#7a3a1e', '#b85a22', '#e88a2c', '#ffd060'], capOpt: { litter: ['#e83a2a', '#ffd040', '#8a2a3a', '#f0a030'] },
      body: 'soil', bodyPal: ['#180e22', '#30203a', '#462c48', '#62405c', '#8a6480', '#b85a22'], soil: { roots: 1, pebbles: 0.3 },
      brick: ['#1c0e1c', '#8a3a1a', '#c0581e', '#f08a30'], hard: ['#180e22', '#4a4060', '#645a7c', '#9088a8'], hardStyle: 'stone',
      platform: 'log', ledge: 'fence', pillar: 'stump', decor: 'pumpkin', bg: 'pumpkin', liquid: 'swamp', bgwall: ['#120a18', '#1e1426', '#2a1c32'],
      vine: ['#2a1420', '#5a4a1e', '#8a7a2a', '#c0b048'], spike: 'thorn',
    },
    graveyard: {
      cap: 'grass', capPal: ['#10161a', '#3a4436', '#5a644a', '#8a9070', '#c4c4a0'], capOpt: { sparse: 1 },
      body: 'soil', bodyPal: ['#0e0c18', '#201c2e', '#302a40', '#443c56', '#645c78', '#7a7488'], soil: { bury: 'bones', buryP: 0.42, pebbles: 0.2, strata: false },
      brick: ['#0e0c18', '#3c3a50', '#56546c', '#84829a'], hard: ['#0e0c18', '#3a3e50', '#565c6e', '#8a90a2'], hardStyle: 'stone',
      platform: 'stone', ledge: 'ironrail', pillar: 'obelisk', decor: 'graveyard', bg: 'graveyard', liquid: 'swamp', bgwall: ['#0a0a12', '#14141e', '#1e1e2a'],
      vine: ['#0e0c18', '#3a3e50', '#6a7084', '#a0a6b8'], chainVine: true, spike: 'iron',
    },
    manor: {
      cap: 'floor', capPal: ['#24100e', '#6a3418', '#9a5424', '#c87e3a', '#f0b468'],
      body: 'planks', bodyPal: ['#1a0c10', '#3c1e18', '#562c1e', '#724028', '#a0703c', '#c8a050'], plank: { w: 8, len: 56 },
      brick: ['#1a0c10', '#5a3a22', '#7a5430', '#a67c4a'], brickStyle: 'crate', hard: ['#1a0c10', '#4a3a4e', '#64546a', '#8e7e96'], hardStyle: 'stone',
      platform: 'log', ledge: 'shelf', pillar: 'woodcol', decor: 'manor', bg: 'manor', liquid: 'water', bgwall: ['#281230', '#3e1c44', '#5a2c56'],
      vine: ['#1a0c10', '#4a3a4e', '#7a6a80', '#aa9ab0'], chainVine: true, spike: 'iron', wall: 'wallpaper', under: 'none', rim: '#c8a050',
    },
    clocktower: {
      cap: 'plate', capPal: ['#2a160c', '#8a5a14', '#c8922a', '#f4cc5a', '#fff4b0'],
      body: 'cogbrick', bodyPal: ['#1a0e14', '#482420', '#683428', '#884a32', '#c8922a', '#f4cc5a'], deepKeep: true,
      brick: ['#1a0e14', '#6a3426', '#8e4a30', '#b46a44'], hard: ['#2a160c', '#8a5a14', '#c8922a', '#f4cc5a'], hardStyle: 'stud',
      platform: 'girder', ledge: 'brass', pillar: 'brasspipe', decor: 'clock', bg: 'clocktower', liquid: 'water', bgwall: ['#120a10', '#24141a', '#321e22'],
      vine: ['#2a160c', '#8a5a14', '#c8922a', '#f4cc5a'], chainVine: true, spike: 'metal', wall: 'brick', under: 'none', rim: '#c8922a',
    },
    opera: {
      cap: 'carpet', capPal: ['#2a0a14', '#8a1424', '#c82434', '#f0505a', '#ffd060'],
      body: 'stage', bodyPal: ['#1e0c10', '#482018', '#6c3420', '#90502c', '#d8a838', '#ffe88a'], deepKeep: true,
      brick: ['#1e0c10', '#7a1a26', '#a82a34', '#d85058'], hard: ['#1e0c10', '#a87a1e', '#d8a838', '#ffe88a'], hardStyle: 'gem', gemPal: ['#2a0a14', '#7a0c1c', '#c8202c', '#ff8a8a'],
      platform: 'log', ledge: 'balcony', pillar: 'gilt', decor: 'opera', bg: 'opera', liquid: 'water', bgwall: ['#2a0810', '#4e0e1c', '#741a2a'],
      vine: ['#3a2408', '#a87a1e', '#d8a838', '#ffe88a'], vineStyle: 'rope', spike: 'gold', wall: 'curtain', under: 'none', rim: '#d8a838',
    },
    // ===== World 5: Sugarspire (21-25) =====
    gumdrop: {
      cap: 'drip', capPal: ['#7a1e4a', '#e05a94', '#ff8ebc', '#ffc4dc', '#ffffff'], capOpt: { base: 5, drip: 6, sprinkle: ['#5ad0ff', '#ffe050', '#8aff8a', '#ffffff', '#c890ff'] },
      body: 'sponge', bodyPal: ['#5a2a1a', '#c08036', '#e4a854', '#f8cc80', '#fff4d8', '#e8486a'],
      brick: ['#5a2a1a', '#c8843a', '#e8ac58', '#ffd890'], brickStyle: 'choc', hard: ['#4a1a5a', '#9a4ac0', '#c47ae8', '#ecc0ff'], hardStyle: 'swirl',
      platform: 'log', ledge: 'wafer', pillar: 'candycane', decor: 'gumdrop', bg: 'gumdrop', liquid: 'water', liquidWanted: 'soda', bgwall: ['#4a1e3a', '#6a2e50', '#8a4268'],
      vine: ['#5a0a1a', '#a81428', '#e83a44', '#ff8a8a'], vineStyle: 'rope', spike: 'candy', under: 'none', crumble: ['#5a2a1a', '#d89a5a', '#f4c88a', '#fff0c8'],
    },
    choco: {
      cap: 'drip', capPal: ['#1e0a08', '#4a2010', '#6e3418', '#a05a2c', '#e8b07a'], capOpt: { base: 5, drip: 6 },
      body: 'wafer', bodyPal: ['#4a2410', '#b47632', '#d89c4c', '#f0c478', '#fff0d0', '#5e2c14'],
      brick: ['#1e0a08', '#4a2010', '#6e3418', '#9a5428'], brickStyle: 'choc', hard: ['#1e0a08', '#5a2a14', '#7e401e', '#aa6430'], hardStyle: 'choc',
      platform: 'log', ledge: 'chocbar', pillar: 'waferroll', decor: 'choco', bg: 'choco', liquid: 'swamp', liquidWanted: 'choco', bgwall: ['#1c0c0a', '#2e1610', '#402218'],
      vine: ['#1e0a08', '#4a2010', '#7e401e', '#b87a40'], vineStyle: 'rope', spike: 'candy', under: 'none', crumble: ['#4a2410', '#c88a44', '#e8b46a', '#fff0d0'],
    },
    toybox: {
      // terrain = big painted wooden blocks (32 x 16, rows staggered), muted and dark, letters engraved
      // in a darker tone: no icons and no bevel highlights, so it never reads like the lucky, heart or
      // brick blocks the player hits (those stay the only bright, bevelled 16 px cubes in the room)
      cap: 'stud', capPal: ['#1c1424', '#6e3a3c', '#8a7440', '#a08a58', '#c0b090'],
      body: 'toyblocks', bodyPal: ['#1c1424', '#2a2030', '#46383c', '#7c6c62', '#a89888', '#7c6a3c'],
      toy: [['#3e1e26', '#6a3438', '#7e4644'], ['#1e2640', '#334464', '#425676'], ['#463a20', '#726238', '#867446'], ['#1c3428', '#30523e', '#40644c'], ['#2e2238', '#4a3c60', '#5a4c70'], ['#482c1c', '#704c30', '#845c3e']],
      brick: ['#2a1a3a', '#1e5aa8', '#3a8ae0', '#84c4ff'], brickStyle: 'toy', hard: ['#1c1424', '#3a2c2c', '#5a4636', '#6e5842'], hardStyle: 'toy',
      platform: 'log', ledge: 'ruler', pillar: 'stack', decor: 'toybox', bg: 'toybox', liquid: 'water', bgwall: ['#2a1a2a', '#44283a', '#5a384a'],
      vine: ['#2a1a3a', '#c83a3a', '#ff6a6a', '#ffffff'], vineStyle: 'rope', spike: 'pencil', wall: 'planks', under: 'none', crumble: ['#2a1a3a', '#1e7a3a', '#3ab85a', '#8aec94'],
    },
    carnival: {
      cap: 'awning', capPal: ['#3a0a1a', '#a81428', '#e83a44', '#fff4e0', '#ffd040'],
      body: 'planks', bodyPal: ['#2a1220', '#7a3a2a', '#a85a38', '#d08450', '#fff0c0', '#ffd040'],
      plank: { vert: 1, w: 8, len: 40, alt: [['#8a1a2a', '#d0343e', '#f46a64'], ['#b8a488', '#ecdcc0', '#fffaf0'], ['#1a6a7a', '#2aa0a8', '#6ad4d0'], ['#b8a488', '#ecdcc0', '#fffaf0']] }, noDeep: true,
      brick: ['#2a1220', '#1a6a7a', '#2aa0a8', '#6ad4d0'], brickStyle: 'crate', hard: ['#3a0a1a', '#b8860e', '#f0c030', '#fff08a'], hardStyle: 'gem', gemPal: ['#0a2a3a', '#1a6a7a', '#2aa0a8', '#8af0e8'],
      platform: 'log', ledge: 'stripe', pillar: 'barber', decor: 'carnival', bg: 'carnival', liquid: 'water', bgwall: ['#2a1020', '#4a1a30', '#6a2a40'],
      vine: ['#3a2408', '#a87a4a', '#d8aa6a', '#ffe0a0'], vineStyle: 'rope', spike: 'gold', wall: 'tentstripe', under: 'bunting', rim: '#ffd040',
    },
    bigtop: {
      cap: 'kerb', capPal: ['#2a0a2a', '#a81428', '#e83a44', '#fff4e0', '#ffd040'],
      body: 'tent', bodyPal: ['#160c30', '#2a2666', '#3e3e9a', '#6464cc', '#ffd040', '#e83a44'], deepKeep: true,
      brick: ['#2a0a2a', '#a81428', '#e83a44', '#ff8a7a'], hard: ['#160c30', '#b8860e', '#f0c030', '#fff08a'], hardStyle: 'gem', gemPal: ['#160c30', '#a81428', '#e83a44', '#ff9a9a'],
      platform: 'log', ledge: 'drum', pillar: 'tentpole', decor: 'bigtop', bg: 'bigtop', liquid: 'water', bgwall: ['#3a0c1c', '#5e1428', '#e0d0b8'],
      vine: ['#3a2408', '#a87a4a', '#d8aa6a', '#ffe0a0'], vineStyle: 'rope', spike: 'gold', wall: 'tentstripe', under: 'none', rim: '#ffd040',
    },
    // ===== World 6: Starfall Reach (26-30) =====
    moon: {
      cap: 'sand', capPal: ['#2a2440', '#8a84a8', '#b4aed0', '#ded8f4', '#ffffff'],
      body: 'moon', bodyPal: ['#1a1630', '#423c60', '#5c567e', '#7a749e', '#a8a2c8', '#2e2848'],
      brick: ['#1a1630', '#5a5478', '#7a7498', '#a8a2c4'], hard: ['#1a1630', '#4a5670', '#687890', '#9aaac0'], hardStyle: 'stud',
      platform: 'girder', ledge: 'lander', pillar: 'spire', decor: 'moon', bg: 'moon', liquid: 'water', liquidWanted: 'mercury', bgwall: ['#100e20', '#1c1a30', '#282640'],
      vine: ['#1a1630', '#4a5670', '#7a8aa4', '#b0c0d8'], chainVine: true, spike: 'stone', under: 'stalactite',
    },
    comet: {
      cap: 'crust', capPal: ['#0a1430', '#1a5a9a', '#3ab4e0', '#a0f0ff', '#ffffff'],
      body: 'comet', bodyPal: ['#080c20', '#121c42', '#1c2c5e', '#2c4480', '#186680', '#468898'], // veins at half brightness: plasma stays the only neon
      brick: ['#080c20', '#1e3a7a', '#2e5aa8', '#5a90d8'], hard: ['#080c20', '#2a3a6a', '#42568e', '#6e86be'], hardStyle: 'gem', gemPal: ['#04102a', '#1a6ab0', '#30d0f0', '#d0ffff'],
      platform: 'stone', ledge: 'iceledge', pillar: 'icecol', decor: 'comet', bg: 'comet', liquid: 'water', liquidWanted: 'plasma', bgwall: ['#060818', '#0e1430', '#162044'],
      vine: ['#0a1430', '#1a5a9a', '#3ab4e0', '#a0f0ff'], chainVine: true, spike: 'ice', under: 'icicle', crumble: ['#080c20', '#2e5aa8', '#5aa0e8', '#c0f0ff'],
    },
    station: {
      cap: 'deck', capPal: ['#1a2434', '#28c0b8', '#c8d4de', '#ffffff', '#a0fff4'],
      body: 'scifi', bodyPal: ['#1a2434', '#8496aa', '#b4c2d0', '#e0e8f0', '#28c0b8', '#ff8a3a'], deepKeep: true,
      brick: ['#1a2434', '#1e8a8a', '#28c0b8', '#8af0e4'], brickStyle: 'tech', hard: ['#1a2434', '#6a7a90', '#94a4b8', '#d0dae6'], hardStyle: 'stud',
      platform: 'girder', ledge: 'hover', pillar: 'tube', decor: 'station', bg: 'station', liquid: 'water', liquidWanted: 'coolant', bgwall: ['#0c1420', '#182434', '#243648'],
      vine: ['#1a2434', '#4a5a70', '#28c0b8', '#a0fff4'], vineStyle: 'cable', spike: 'tech', wall: 'panel', under: 'none', rim: '#28c0b8', glow: '#28c0b8',
    },
    nebula: {
      cap: 'grass', capPal: ['#0c2a3a', '#127a7a', '#20c0a0', '#68f0c8', '#e0fff0'], capOpt: { long: 1 },
      body: 'garden', bodyPal: ['#180a2e', '#361a58', '#50287c', '#703ea4', '#38e0d0', '#ff6ad0'], deepKeep: true,
      brick: ['#180a2e', '#5a2a8a', '#7e44b4', '#b07ae0'], hard: ['#180a2e', '#127a7a', '#20c0a0', '#8af4d8'], hardStyle: 'gem', gemPal: ['#2a0a2a', '#a030a0', '#ff6ad0', '#ffd0f0'],
      platform: 'stone', ledge: 'crystal', pillar: 'gemcol', decor: 'nebula', bg: 'nebula', liquid: 'acid', liquidWanted: 'nebula', bgwall: ['#0e0620', '#1c0e38', '#2a164e'],
      vine: ['#0c2a3a', '#127a7a', '#20c0a0', '#8af4d8'], spike: 'crystal', under: 'crystal', crumble: ['#180a2e', '#7e44b4', '#b07ae0', '#e4c8ff'],
    },
    mothership: {
      cap: 'deck', capPal: ['#04080a', '#30e060', '#2a363a', '#4c5c62', '#c0ffc0'],
      body: 'hull', bodyPal: ['#04080a', '#121a1e', '#1e2a2e', '#304046', '#1e9a40', '#50ff80'], deepKeep: true,
      brick: ['#04080a', '#1e4a2a', '#2a6a3a', '#4aa05a'], brickStyle: 'tech', hard: ['#04080a', '#243034', '#384a50', '#5a7078'], hardStyle: 'stud',
      platform: 'girder', ledge: 'hover', pillar: 'conduit', decor: 'mothership', bg: 'mothership', liquid: 'acid', bgwall: ['#04080a', '#0c1418', '#162024'],
      vine: ['#04080a', '#243034', '#30e060', '#c0ffc0'], vineStyle: 'cable', spike: 'tech', wall: 'panel', under: 'none', rim: '#30e060', glow: '#30e060',
    },
    // ===== World 7: Abyssal Coast (31-35) =====
    coral: {
      cap: 'polyp', capPal: ['#3a1030', '#c83a6a', '#ff7a8a', '#ffc0a0', '#fff4d0'],
      polyp: [['#e04a7a', '#ff9ab0'], ['#f08030', '#ffc070'], ['#e8c030', '#fff08a'], ['#30b8b0', '#8af0e0'], ['#a05ad8', '#d8a4ff']],
      body: 'reef', bodyPal: ['#2a1434', '#703664', '#9a547c', '#c47c94', '#f0b4ac', '#30b8b0'],
      zones: [['#8a3a2a', '#c86a3a', '#f0a060'], ['#1e5a6a', '#2e8a8a', '#6ac8b8']],
      brick: ['#2a1434', '#b0506a', '#d87a84', '#ffb0a8'], hard: ['#2a1434', '#8a6a7a', '#b0909a', '#e0c4c4'], hardStyle: 'stone',
      platform: 'stone', ledge: 'shell', pillar: 'coraltube', decor: 'coral', bg: 'coral', liquid: 'sea', bgwall: ['#1a0e2a', '#2a1a40', '#3a2854'],
      vine: ['#0e2a24', '#1e6a4c', '#3aa468', '#84dc8c'], vineStyle: 'kelp', spike: 'urchin', under: 'none',
    },
    wreck: {
      cap: 'floor', capPal: ['#16121a', '#46382a', '#6a583c', '#90805c', '#c4b48c'], capOpt: { algae: ['#2a6a4a', '#4aa06a', '#8ad890'] },
      body: 'planks', bodyPal: ['#120e18', '#2c2424', '#42342c', '#5a483a', '#8a765c', '#2a5a4a'], plank: { w: 8, len: 64, rot: 1 },
      brick: ['#120e18', '#5a4630', '#7a6240', '#a48a5c'], brickStyle: 'crate', hard: ['#120e18', '#3e4450', '#5a626e', '#8a94a0'], hardStyle: 'stud',
      platform: 'pier', ledge: 'plank', pillar: 'mast', decor: 'wreck', bg: 'wreck', liquid: 'sea', bgwall: ['#0c0a12', '#1a1618', '#261e20'],
      vine: ['#2a1c0e', '#7a5a34', '#a88248', '#d8b470'], vineStyle: 'rope', spike: 'rusty', wall: 'planks', under: 'vines', underPal: ['#0e2a24', '#1e5a44', '#3a8a62', '#7ac08a'],
    },
    storm: {
      cap: 'grass', capPal: ['#0e1e2a', '#24524a', '#3a7c68', '#6cb48e', '#bcecc4'], capOpt: { lean: 1 },
      body: 'slate', bodyPal: ['#0a0c1a', '#1c2036', '#2a304e', '#3e466a', '#6a769c', '#a8b8d8'],
      brick: ['#0a0c1a', '#3a4060', '#525a7e', '#7e88ac'], hard: ['#0a0c1a', '#343a54', '#4c5474', '#7882a4'], hardStyle: 'stone',
      platform: 'stone', ledge: 'stone', pillar: 'rock', pillarPal: ['#0a0c1a', '#1c2036', '#2a304e', '#4a5478', '#8a96bc', '#3a7c68'], decor: 'storm', bg: 'storm', liquid: 'sea', bgwall: ['#080a14', '#121624', '#1c2234'],
      vine: ['#0e1e2a', '#1e4a4a', '#3a8076', '#7ac0a4'], chainVine: true, spike: 'stone', under: 'stalactite',
    },
    ruins: {
      cap: 'trim', capPal: ['#3a2c4a', '#b0a0bc', '#e4dcea', '#ffffff', '#f0c040'],
      body: 'marble', bodyPal: ['#342a48', '#9a8eb0', '#c2b8d2', '#e6deee', '#f0c040', '#a8842a'], marble: { bw: 32, bh: 16, inlay: 1 }, deepKeep: true,
      brick: ['#342a48', '#a898b8', '#ccc0da', '#f0e8f8'], hard: ['#342a48', '#a8842a', '#f0c040', '#fff4a0'], hardStyle: 'gem', gemPal: ['#0a1a3a', '#1e5aa8', '#3a8ae0', '#b0e0ff'],
      platform: 'cloud', ledge: 'marble', pillar: 'fluted', decor: 'ruins', bg: 'ruins', liquid: 'water', bgwall: ['#2a2240', '#3e3458', '#52486e'],
      vine: ['#173f22', '#2a7a32', '#5cc046', '#9be466'], spike: 'gold', wall: 'blocks', under: 'vines', rim: '#f0c040',
    },
    lair: {
      cap: 'polyp', capPal: ['#04101c', '#0a5a7a', '#10a0b0', '#50f0e0', '#d0fff8'],
      polyp: [['#10a0b0', '#50f0e0'], ['#0a6a9a', '#40b8f0'], ['#a030a0', '#f060e0'], ['#10a0b0', '#a0fff0']],
      body: 'abyss', bodyPal: ['#04060e', '#0c1024', '#141a36', '#1e284c', '#30e8d8', '#e040c0'], deepKeep: true,
      brick: ['#04060e', '#16284a', '#223a66', '#38588e'], hard: ['#04060e', '#1a2440', '#2a3658', '#465680'], hardStyle: 'stone',
      platform: 'stone', ledge: 'rockledge', pillar: 'tubeworm', decor: 'lair', bg: 'lair', liquid: 'sea', dark: true, bgwall: ['#02040a', '#080c1a', '#0e1426'],
      vine: ['#04101c', '#0a5a7a', '#10a0b0', '#50f0e0'], vineStyle: 'kelp', spike: 'urchin', under: 'stalactite',
    },
    // ===== World 8: Velscour's Dominion (36-40) =====
    ashen: {
      cap: 'snow', capPal: ['#2a2228', '#6e646c', '#9a9098', '#c4bcc0', '#e8e2e4'], capOpt: { thin: 1 },
      body: 'scorched', bodyPal: ['#0c080a', '#201818', '#322626', '#483836', '#8c3a14', '#a85e24'], // embers at half brightness: lava stays the only fire
      brick: ['#0c080a', '#3a2c2c', '#544040', '#7a6060'], hard: ['#0c080a', '#3a3438', '#544c52', '#7e747a'], hardStyle: 'stone',
      platform: 'log', ledge: 'charlog', pillar: 'burnt', decor: 'ashen', bg: 'ashen', liquid: 'lava', bgwall: ['#0a0608', '#161012', '#20181a'],
      vine: ['#0c080a', '#3a3438', '#665c62', '#968c92'], chainVine: true, spike: 'stone', under: 'roots',
    },
    bone: {
      cap: 'bones', capPal: ['#2a1e2a', '#a89a84', '#d8ccb0', '#f4ecd8', '#ffffff'],
      body: 'soil', bodyPal: ['#120a14', '#281824', '#3a2432', '#503444', '#72566a', '#6a5a6a'], soil: { bury: 'ribs', buryP: 0.6, pebbles: 0.16, strata: false },
      brick: ['#2a1e2a', '#a89a84', '#d8ccb0', '#f4ecd8'], hard: ['#2a1e2a', '#8a7c6c', '#b8ac94', '#e4dcc4'], hardStyle: 'skull',
      platform: 'stone', ledge: 'spine', pillar: 'femur', decor: 'bone', bg: 'bone', liquid: 'lava', bgwall: ['#0e080e', '#1a1018', '#261822'],
      vine: ['#2a1e2a', '#a89a84', '#d8ccb0', '#f4ecd8'], vineStyle: 'spine', spike: 'bone', under: 'roots', crumble: ['#2a1e2a', '#a89a84', '#d8ccb0', '#f4ecd8'],
    },
    obsidian: {
      cap: 'shard', capPal: ['#0a0612', '#3a1e6a', '#7a4ad0', '#c8a0ff', '#ffffff'],
      body: 'obsidian', bodyPal: ['#06040c', '#120c20', '#1c1430', '#2e2250', '#7a4ad0', '#e0c8ff'], deepKeep: true,
      brick: ['#06040c', '#241a44', '#382866', '#5a44a0'], hard: ['#06040c', '#1c1430', '#2e2250', '#5a44a0'], hardStyle: 'gem', gemPal: ['#06040c', '#5a2aa0', '#a070ff', '#f0e0ff'],
      platform: 'stone', ledge: 'glass', pillar: 'darkgem', decor: 'obsidian', bg: 'obsidian', liquid: 'lava', dark: true, bgwall: ['#040208', '#0c0816', '#140e24'],
      vine: ['#06040c', '#2e2250', '#5a44a0', '#a084e0'], chainVine: true, spike: 'crystalv', under: 'crystal', crumble: ['#06040c', '#382866', '#5a44a0', '#a084e0'],
    },
    echo: {
      cap: 'shard', capPal: ['#2a1a5a', '#7a5ad8', '#b094ff', '#e4d8ff', '#ffffff'],
      body: 'mirror', bodyPal: ['#1e1244', '#44309a', '#6248c0', '#8c70e4', '#c0acff', '#f4ecff'], noDeep: true,
      brick: ['#1e1244', '#6a50c8', '#9478e8', '#c8b4ff'], hard: ['#1e1244', '#8a7ab8', '#b8aae0', '#f0e8ff'], hardStyle: 'gem', gemPal: ['#1e1244', '#c060d0', '#ff9ae8', '#ffffff'],
      platform: 'cloud', ledge: 'mirror', pillar: 'prism', decor: 'echo', bg: 'echo', liquid: 'water', liquidWanted: 'mirror', bgwall: ['#140c30', '#221648', '#302060'],
      vine: ['#1e1244', '#6a50c8', '#9478e8', '#e4d8ff'], chainVine: true, spike: 'crystalv', under: 'crystal', crumble: ['#1e1244', '#9478e8', '#c0acff', '#ffffff'],
    },
    throne: {
      cap: 'carpet', capPal: ['#2a0610', '#7a0c1c', '#b81426', '#e83a44', '#f4c030'],
      body: 'marble', bodyPal: ['#06040a', '#16101e', '#221a30', '#362c4a', '#f4c030', '#8a6414'], marble: { bw: 32, bh: 32, stagger: 0, tile: 1 }, deepKeep: true,
      brick: ['#06040a', '#2a1e3a', '#3e2e54', '#5e4a7a'], hard: ['#06040a', '#8a6414', '#d8a428', '#fff08a'], hardStyle: 'gem', gemPal: ['#2a0610', '#7a0c1c', '#e8343c', '#ffb0a0'],
      platform: 'stone', ledge: 'goldtrim', pillar: 'blackcol', decor: 'throne', bg: 'throne', liquid: 'lava', bgwall: ['#08040c', '#140c1c', '#20142a'],
      vine: ['#3a2408', '#8a6414', '#d8a428', '#fff08a'], chainVine: true, spike: 'gold', wall: 'banner', under: 'none', rim: '#f4c030',
    },
  };

  // ---------------- pixel buffer helpers ----------------
  const c32cache = {};
  const C = (hex) => {
    let v = c32cache[hex];
    if (v !== undefined) return v;
    const [r, g, b] = J.hex(hex);
    v = (255 << 24 | b << 16 | g << 8 | r) >>> 0;
    c32cache[hex] = v; return v;
  };
  const makeBuf = (w, h) => ({ w, h, d: new Uint32Array(w * h) });
  const put = (B, x, y, hex) => { if (x >= 0 && y >= 0 && x < B.w && y < B.h) B.d[y * B.w + x] = hex === null ? 0 : C(hex); };
  const bufToCanvas = (B) => {
    const c = J.makeCanvas(B.w, B.h);
    const img = c.ctx.createImageData(B.w, B.h);
    new Uint32Array(img.data.buffer).set(B.d);
    c.ctx.putImageData(img, 0, 0);
    return c;
  };
  // same values as J.hash (every call here passes a seed), kept local so the per-pixel painters inline it
  const H = (x, y, s) => {
    let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const MIXC = new Map();
  const mix = (a, b, t) => { const k = a + b + t; let v = MIXC.get(k); if (v === undefined) { v = J.mixHex(a, b, t); MIXC.set(k, v); } return v; };
  const mod = (a, n) => ((a % n) + n) % n;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  // stamp a small authored glyph: rows of chars, pal maps char -> hex; anchored bottom-centre
  const glyph = (B, x, y, rows, pal) => {
    const h = rows.length;
    for (let r = 0; r < h; r++) { const row = rows[r], w = row.length; for (let i = 0; i < w; i++) { const ch = row[i]; if (ch !== '.' && pal[ch]) put(B, x + i, y - h + 1 + r, pal[ch]); } }
  };

  // ---------------- texture helpers ----------------
  // smooth value noise 0..1 on an sc-pixel grid (large-scale variation, veins as contour lines)
  function lowf(wx, wy, s, sc) {
    const x = wx / sc, y = wy / sc, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = H(x0, y0, s), b = H(x0 + 1, y0, s), c = H(x0, y0 + 1, s), d = H(x0 + 1, y0 + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // soft-edged patches from a smooth field: solid inside, checker-dithered only along a thin rim
  const over = (v, t, wx, wy, rim = 0.025) => v > t + rim || (v > t && ((wx + wy) & 1) === 1);
  const under = (v, t, wx, wy, rim = 0.025) => v < t - rim || (v < t && ((wx + wy) & 1) === 1);
  // rounded 4x3 stone per cw x ch cell (sometimes): 1 body, 2 top-left highlight, 3 bottom shade
  function stone(wx, wy, cw, ch, seed, density) {
    const cx = Math.floor(wx / cw), cy = Math.floor(wy / ch);
    if (H(cx, cy, seed) >= density) return 0;
    const lx = wx - (cx * cw + 1 + Math.floor(H(cx, cy, seed + 1) * (cw - 5))), ly = wy - (cy * ch + 1 + Math.floor(H(cx, cy, seed + 2) * (ch - 4)));
    if (lx < 0 || lx > 3 || ly < 0 || ly > 2) return 0;
    if (ly === 0) return lx === 0 || lx === 3 ? 0 : 2;
    if (ly === 2) return lx === 0 || lx === 3 ? 0 : 3;
    return lx === 0 ? 2 : lx === 3 ? 3 : 1;
  }
  // one small pebble per cell (sometimes): 0 none, 1 body, 2 light
  function clump(wx, wy, cw, ch, seed, density) {
    const cx = Math.floor(wx / cw), cy = Math.floor(wy / ch);
    if (H(cx, cy, seed) >= density) return 0;
    const ox = cx * cw + 1 + Math.floor(H(cx, cy, seed + 1) * (cw - 3)), oy = cy * ch + 1 + Math.floor(H(cx, cy, seed + 2) * (ch - 2));
    const wide = H(cx, cy, seed + 3) < 0.5;
    const lx = wx - ox, ly = wy - oy;
    if (ly === 0 && lx >= 0 && lx < (wide ? 3 : 2)) return lx === 0 ? 2 : 1;
    if (ly === 1 && lx >= 0 && lx < (wide ? 3 : 2) && !(wide && lx === 2)) return 1;
    return 0;
  }
  // round feature per cell (sometimes): 0 none, 1 inside, 2 upper-left rim, 3 lower-right rim
  function blob(wx, wy, cw, ch, seed, density, rmin, rmax) {
    const cx = Math.floor(wx / cw), cy = Math.floor(wy / ch);
    if (H(cx, cy, seed) >= density) return 0;
    const r = rmin + H(cx, cy, seed + 3) * (rmax - rmin);
    const ox = cx * cw + r + 1 + H(cx, cy, seed + 1) * Math.max(0, cw - 2 * r - 2), oy = cy * ch + r + 1 + H(cx, cy, seed + 2) * Math.max(0, ch - 2 * r - 2);
    const dx = wx + 0.5 - ox, dy = wy + 0.5 - oy, d = (dx * dx + dy * dy) / (r * r);
    if (d > 1) return 0;
    if (d > 0.45) return dx + dy < 0 ? 2 : 3;
    return 1;
  }
  // authored glyph per cell (sometimes): returns the glyph char under this pixel, or '.'
  function stamp(wx, wy, cw, ch, seed, density, glyphs) {
    const cx = Math.floor(wx / cw), cy = Math.floor(wy / ch);
    if (H(cx, cy, seed) >= density) return '.';
    const g = glyphs[Math.floor(H(cx, cy, seed + 3) * glyphs.length)];
    const gh = g.length, gw = g[0].length;
    const lx = wx - (cx * cw + Math.floor(H(cx, cy, seed + 1) * (cw - gw))), ly = wy - (cy * ch + Math.floor(H(cx, cy, seed + 2) * (ch - gh)));
    if (lx < 0 || ly < 0 || ly >= gh || lx >= gw) return '.';
    return g[ly][lx] || '.';
  }
  const BURY = {
    bones: [['bb.....bb', 'sbbbbbbbs', 'ss.....ss'], ['.bbbbb.', 'bbbbbbb', 'booboob', 'bbbobbb', '.sbbbs.', '.sosos.'], ['b..', 'bb.', '.bb', '..bb', '...b'], ['bb.....bb', 'sbbbbbbbs', 'ss.....ss']],
    ribs: [['..bbbbbbb..', '.bs.....sb.', 'bs.......sb', 'b.........b'], ['.bbbbb.', 'bbbbbbb', 'booboob', 'bbbobbb', '.sbbbs.', '.sosos.'], ['bb.......bb', 'sbbbbbbbbbs', 'ss.......ss'], ['...bbbbb...', '.bbs...sbb.', 'bs.......sb'], ['bbb', 'sbs', '.b.', 'bbb', 'sbs']],
  };
  const CARVE = [ // 8x8 temple carvings
    ['.######.', '#......#', '#.####.#', '#.#..#.#', '#.#.##.#', '#.#....#', '#.######', '........'],
    ['...##...', '.##..##.', '#..##..#', '#.#..#.#', '#..##..#', '.##..##.', '...##...', '........'],
    ['#..#..#.', '.#.#.#..', '..###...', '#######.', '..###...', '.#.#.#..', '#..#..#.', '........'],
    ['#.#.#.#.', '#.#.#.#.', '########', '........', '########', '.#.#.#.#', '.#.#.#.#', '........'],
  ];
  const GEMG = [['..o..', '.oho.', 'ohlmo', 'olmmo', 'ommdo', '.odo.', '..o..'], ['.oo.', 'ohlo', 'olmo', 'omdo', '.oo.'], ['...o...', '..oho..', '.ohlmo.', 'ohlmmdo', '.olmdo.', '..odo..', '...o...']];

  // ---------------- body textures ----------------
  // BODY[name](P, wx, wy, th) -> colour of the ground interior at a world pixel
  const BODY = {};
  BODY.soil = (P, wx, wy, th) => {
    const o = th.soil || {};
    let c = P[2];
    const v = lowf(wx, wy, 5, 26); // big soft patches, dithered rims
    if (under(v, 0.31, wx, wy)) c = P[1];
    else if (over(v, 0.76, wx, wy) && H(wx >> 2, wy, 7) < 0.6) c = mix(P[2], P[3], 0.5);
    if (o.strata !== false) { // broken sediment lines
      const band = Math.floor(wy / 13);
      const sy = wy - band * 13 + Math.round(Math.sin(wx * 0.08 + band * 2.3) * 2.4);
      if (H(Math.floor(wx / 22 + band * 0.37), band, 6) < 0.6) { if (sy === 5) c = P[1]; else if (sy === 6 && (wx & 1)) c = P[3]; }
    }
    const k = clump(wx, wy, 7, 6, 50, o.pebbles === undefined ? 0.32 : o.pebbles);
    if (k) c = k === 2 ? P[3] : P[1];
    if (o.roots) {
      const band = Math.floor(wy / 16), seg = Math.floor(wx / 28);
      if (H(seg, band, 4) < 0.55) {
        const r = band * 16 + 4 + H(seg, band, 8) * 8 + Math.sin(wx * 0.3 + H(seg, band, 9) * 6) * 2.2, d = wy - r;
        if (d >= -0.5 && d < 0.5) c = P[5]; else if (d >= 0.5 && d < 1.5) c = P[0];
      }
    }
    if (o.stones) {
      const st = stone(wx, wy, 11, 9, 80, o.stones), S = o.stonePal;
      if (st) c = S ? S[st === 2 ? 2 : st === 3 ? 0 : 1] : st === 2 ? '#d8c8c0' : st === 3 ? P[1] : P[5];
    }
    if (o.bury) { const ch = stamp(wx, wy, 24, 18, 90, o.buryP || 0.3, BURY[o.bury]); if (ch !== '.') c = BONEPAL[ch]; }
    return c;
  };
  BODY.dirt = BODY.loam = BODY.soil;
  BODY.rock = (P, wx, wy) => { // cave rock: wavy strata ledges, rounded stones, the odd crystal shard
    let c = P[2];
    const v = lowf(wx, wy, 5, 30);
    if (under(v, 0.31, wx, wy)) c = P[1];
    const sy = mod(wy + Math.round(Math.sin(wx * 0.11 + Math.floor(wy / 10) * 1.7) * 2), 10);
    if (sy === 0) c = P[1]; else if (sy === 1 && ((wx + wy) & 1)) c = P[3];
    const st = stone(wx, wy, 9, 8, 80, 0.5);
    if (st) c = st === 2 ? mix(P[3], '#ffffff', 0.2) : st === 3 ? P[1] : P[3];
    const cx = Math.floor(wx / 13), cy = Math.floor(wy / 11);
    if (H(cx, cy, 84) < 0.09) { // crystal shard: 1x3 glint with a dark edge
      const lx = wx - (cx * 13 + 3 + Math.floor(H(cx, cy, 85) * 7)), ly = wy - (cy * 11 + 2 + Math.floor(H(cx, cy, 86) * 6));
      if (lx === 0 && ly >= 0 && ly < 3) c = ly === 0 ? '#ffffff' : H(cx, cy, 87) < 0.5 ? P[4] : P[5];
      else if (lx === 1 && ly >= 0 && ly < 3) c = P[0];
    }
    return c;
  };
  BODY.sand = (P, wx, wy) => {
    const w = Math.sin(wx * 0.18 + wy * 0.05) * 1.5 + Math.sin(wx * 0.04 + 1) * 2;
    const band = mod(Math.floor((wy + w) / 5), 4);
    let c = [P[2], P[3], P[2], P[1]][band];
    if (band === 1 && mod(Math.floor(wy + w), 5) === 4 && (wx & 1)) c = P[2]; // dithered band edges
    if (band === 3 && mod(Math.floor(wy + w), 5) === 0 && (wx & 1)) c = P[2];
    const k = clump(wx, wy, 7, 6, 60, 0.2);
    if (k) c = k === 2 ? P[4] : P[1];
    return c;
  };
  const SHELL = [['.bab.', 'babab', '.aba.', '..o..']];
  BODY.wetsand = (P, wx, wy) => { // packed wet sand: soft ripple lines, pebbles, and the odd pink shell
    let c = P[2];
    const v = lowf(wx, wy, 5, 28);
    if (under(v, 0.3, wx, wy)) c = mix(P[1], P[2], 0.5);
    const rp = mod(wy + Math.sin(wx * 0.22 + wy * 0.07) * 1.3, 7);
    if (rp < 1) c = P[1]; else if (rp < 2 && ((wx + wy) & 1)) c = P[3];
    const k = clump(wx, wy, 6, 6, 70, 0.26);
    if (k) c = k === 2 ? P[3] : P[1];
    const ch = stamp(wx, wy, 13, 11, 71, 0.12, SHELL);
    if (ch === 'b') c = P[5]; else if (ch === 'a') c = P[4]; else if (ch === 'o') c = P[1];
    return c;
  };
  BODY.ice = (P, wx, wy) => { // glacier ice: broad diagonal sheen bands, cracks, trapped bubbles
    let c = P[2];
    const d = mod(wx - wy + Math.round(lowf(wx, wy, 7, 22) * 10), 22);
    if (d < 3) c = P[3]; else if (d === 3) c = P[4]; else if (d > 12 && d < 17) c = ((wx + wy) & 1) ? P[1] : P[2]; else if (d >= 17 && d < 20) c = P[1];
    const v = lowf(wx, wy, 8, 14);
    if (Math.abs(v - 0.5) < 0.018) c = P[4];
    const k = blob(wx, wy, 15, 13, 9, 0.3, 1, 1.8);
    if (k === 2) c = P[5]; else if (k) c = P[3];
    return c;
  };
  BODY.masonry = (P, wx, wy) => {
    const row = Math.floor(wy / 8), off = (row & 1) * 8, bx = Math.floor((wx + off) / 16);
    const lx = wx + off - bx * 16, ly = wy - row * 8;
    if (lx === 0 || ly === 0) return P[0];
    if (lx === 1 || ly === 1) return P[3];
    if (lx === 15 || ly === 7) return P[1];
    const v = H(bx, row, 11);
    let c = v < 0.3 ? P[1] : v > 0.85 ? P[3] : P[2];
    if (v > 0.5 && v < 0.62 && ly > 2 && ly < 6) { const k = 4 + (Math.floor(v * 40) % 7) + (ly - 3); if (lx === k) c = P[0]; else if (lx === k + 1) c = P[3]; } // hairline crack
    if (v > 0.93) c = mix(c, P[5], 0.5); // sooty brick
    return c;
  };
  BODY.metal = (P, wx, wy) => {
    const lx = mod(wx, 16), ly = mod(wy, 16);
    if (lx === 0 || ly === 0) return P[0];
    if (lx === 1 || ly === 1) return P[3];
    if (lx === 15 || ly === 15) return P[1];
    if ((lx === 3 || lx === 12) && (ly === 3 || ly === 12)) return P[4];
    if ((lx === 4 || lx === 13) && (ly === 4 || ly === 13)) return P[1];
    const v = H(wx >> 4, wy >> 4, 12);
    if (v < 0.25 && lx > 4 && lx < 12 && ly > 5 && ly < 11) return (ly & 1) ? P[0] : P[1]; // vent slats
    if (v > 0.8 && lx + ly > 9 && lx + ly < 13 && lx > 2 && ly > 2) return P[3]; // sheen
    return P[2];
  };
  BODY.basalt = (P, wx, wy) => { // columnar basalt: jointed columns, lit left faces, continuous glowing fissures
    const colW = 7, ci = Math.floor(wx / colW), lx = wx - ci * colW;
    const jy = mod(wy + Math.floor(H(ci, 0, 15) * 23), 12);
    let c = lx >= colW - 2 ? P[1] : P[2];
    if (lx === 1) c = P[3];
    if (jy === 0) c = P[0]; else if (jy === 1 && lx > 0) c = P[3];
    if (lx === 0) c = P[0];
    const band = Math.floor(wy / 26);
    if (H(Math.floor(ci / 6), band, 16) < 0.45) {
      const fyOf = (k) => band * 26 + 13 + Math.round((H(k, band, 17) - 0.5) * 10);
      const fy = fyOf(ci);
      const seam = (a, b) => wy >= Math.min(a, b) && wy <= Math.max(a, b);
      let core = wy === fy && lx > 0, glow = Math.abs(wy - fy) === 1 && lx > 0;
      if (lx === 0 && seam(fyOf(ci - 1), fy)) core = true;
      if (lx === 1 && seam(fyOf(ci - 1), fy)) glow = true;
      if (lx === colW - 1 && seam(fy, fyOf(ci + 1))) glow = true;
      if (core) c = P[5]; else if (glow) c = P[4];
    }
    return c;
  };
  BODY.island = (P, wx, wy) => { // floating-island rock: soft wavy strata with dithered edges, pale stones
    const yy = wy + Math.sin(wx * 0.15) * 2 + Math.sin(wx * 0.04) * 3;
    const m = mod(Math.floor(yy), 16);
    let c = m < 4 ? P[2] : m < 8 ? P[3] : m < 12 ? P[2] : P[1];
    if ((m === 4 || m === 11) && (wx & 1)) c = P[2];
    if (m === 15 && (wx & 1)) c = P[2];
    const st = stone(wx, wy, 12, 9, 80, 0.25);
    if (st) c = st === 2 ? P[5] : st === 3 ? P[1] : P[4];
    return c;
  };
  BODY.mud = (P, wx, wy) => { // sludge: sagging layers, bubbles
    let c = P[2];
    const w = Math.sin(wx * 0.12 + wy * 0.21) * 2 + Math.sin(wx * 0.047 - 1) * 3;
    const b = mod(Math.floor(wy + w), 9);
    if (b === 0) c = P[1]; else if (b === 1 && (wx & 1)) c = P[1]; else if (b === 5 && lowf(wx, wy, 3, 16) > 0.55) c = P[3];
    const k = blob(wx, wy, 15, 12, 31, 0.34, 1.6, 3);
    if (k === 1) c = P[1]; else if (k === 2) c = P[0]; else if (k === 3) c = P[4];
    if (over(lowf(wx, wy, 4, 16), 0.76, wx, wy)) c = P[5];
    return c;
  };
  BODY.blocks = (P, wx, wy) => { // big carved temple blocks, moss in the seams
    const row = Math.floor(wy / 16), off = (row & 1) * 16, bx = Math.floor((wx + off) / 32);
    const lx = wx + off - bx * 32, ly = wy - row * 16;
    if (lx === 0 || ly === 0) return P[0];
    const v = H(bx, row, 11);
    if (ly >= 13 && H(wx >> 1, row, 13) < (ly - 12) * 0.22) return P[5];
    if (lx === 1 || ly === 1) return P[3];
    if (lx === 31 || ly === 15) return P[1];
    let c = v < 0.3 ? P[1] : P[2];
    if (over(lowf(wx, wy, 8, 12), 0.7, wx, wy)) c = v < 0.3 ? P[2] : mix(P[2], P[3], 0.5);
    if (v > 0.55) {
      const g = CARVE[Math.floor(H(bx, row, 12) * CARVE.length)], gx = lx - 12, gy = ly - 4;
      if (gx >= 0 && gy >= 0 && gx < 8 && gy < 8 && g[gy][gx] === '#') c = P[0];
      else if (gx >= 1 && gy >= 1 && gx < 9 && gy < 9 && g[gy - 1][gx - 1] === '#') c = P[4];
    }
    return c;
  };
  BODY.cliff = (P, wx, wy, th) => { // craggy rock columns with sloped facets and wet streaks
    const cw = 11;
    let ci = Math.floor(wx / cw);
    if (wx < ci * cw + Math.floor(H(ci, 0, 15) * 5)) ci--;
    const x0 = ci * cw + Math.floor(H(ci, 0, 15) * 5), wdt = (ci + 1) * cw + Math.floor(H(ci + 1, 0, 15) * 5) - x0, lx = wx - x0;
    const per = 13 + Math.floor(H(ci, 1, 15) * 9), yy = wy + Math.floor(H(ci, 2, 15) * 40) + (H(ci, 4, 15) < 0.5 ? lx >> 1 : -(lx >> 1));
    const fy = mod(yy, per), fi = Math.floor(yy / per), h = H(ci, fi, 16);
    let c = h < 0.35 ? P[1] : h > 0.8 ? P[3] : P[2];
    if (fy === 0) c = P[0]; else if (fy === 1) c = h > 0.8 ? P[4] : P[3];
    else if (fy === per - 1 && c !== P[1]) c = P[1];
    if (lx === 0) c = P[0]; else if (lx === 1 && fy > 0) c = c === P[1] ? P[2] : P[3]; else if (lx >= wdt - 2 && fy > 0) c = P[1];
    if (th.wet && H(ci, 3, 15) < 0.4 && lx === 4 && fy > 2 && (((wy + ci * 7) >> 1) & 3) !== 0) c = P[4];
    return c;
  };
  const SLT = [0, 5, 8, 14, 18, 22];
  BODY.slate = (P, wx, wy) => { // storm cliff: thin tilted slate layers, split by cracks, wet top edges
    const yy = wy + Math.round(Math.sin(wx * 0.05) * 2) + Math.floor(wx / 14);
    const m = mod(yy, 22);
    let li = 0; while (m >= SLT[li + 1]) li++;
    const ly = m - SLT[li], band = Math.floor(yy / 22) * 5 + li;
    const seg = 9 + Math.floor(H(band, 0, 17) * 10), sx = wx + Math.floor(H(band, 1, 17) * 30), lx = mod(sx, seg), si = Math.floor(sx / seg);
    const h = H(si, band, 18);
    let c = h < 0.32 ? P[1] : h > 0.86 ? P[3] : P[2];
    if (ly === 0) c = P[0]; else if (ly === 1) c = h > 0.6 ? P[4] : P[3];
    if (lx === 0 && ly > 0) c = P[0];
    if (h > 0.93 && ly === 1 && lx > 1 && lx < 5) c = P[5];
    return c;
  };
  BODY.bark = (P, wx, wy) => { // giant tree bark: wavy vertical grooves, broken ridges, knots
    const k = blob(wx, wy, 36, 32, 23, 0.34, 3.2, 5);
    if (k === 1) return blob(wx, wy, 36, 32, 23, 0.34, 1.2, 1.8) ? P[0] : P[1];
    if (k === 2) return P[0];
    if (k === 3) return P[3];
    const sx = wx + Math.round(Math.sin(wy * 0.09 + Math.floor(wx / 40) * 1.3) * 2.2);
    const g = mod(sx, 7), gi = Math.floor(sx / 7);
    const per = 18 + Math.floor(H(gi, 1, 19) * 14), brk = mod(wy + Math.floor(H(gi, 0, 19) * 40), per);
    let c = g === 0 ? P[0] : g === 1 ? P[3] : g >= 5 ? P[1] : P[2];
    if (brk === 0 && g !== 0) c = P[0]; else if (brk === 1 && g > 0 && g < 5) c = P[4]; else if (brk === per - 1 && g > 1) c = P[1];
    if (g === 3 && H(gi, wy >> 2, 20) < 0.3) c = P[3];
    return c;
  };
  BODY.planks = (P, wx, wy, th) => { // boards: horizontal (default) or vertical, optional colour sets / rot
    const o = th.plank || {}, pw = o.w || 8, len = o.len || 48;
    const a = o.vert ? wx : wy, b = o.vert ? wy : wx;
    const pi = Math.floor(a / pw), la = a - pi * pw;
    const bb = b + Math.floor(H(pi, 0, 25) * len), lb = mod(bb, len), bi = Math.floor(bb / len);
    const R = o.alt ? o.alt[mod(pi, o.alt.length)] : null, dk = !R && H(pi, bi, 26) < 0.35;
    const D = R ? R[0] : dk ? mix(P[0], P[1], 0.6) : P[1], M = R ? R[1] : dk ? P[1] : P[2], L = R ? R[2] : dk ? P[2] : P[3];
    let c = M;
    if (la === 0) c = P[0]; else if (la === 1) c = L; else if (la === pw - 1) c = D;
    if (lb === 0 && la > 0) c = P[0];
    else if ((lb === 3 || lb === len - 3) && la === (pw >> 1)) c = R ? P[0] : P[4];
    else if ((lb === 3 || lb === len - 3) && la === (pw >> 1) + 1) c = D;
    else if (la > 1 && la < pw - 1) { const gseg = Math.floor(bb / 9); if (H(pi, gseg, 27) < 0.5 && mod(bb, 9) < 6 && la === 2 + Math.floor(H(pi, gseg, 28) * (pw - 4))) c = D; }
    if (o.rot) {
      const k = blob(wx, wy, 30, 24, 29, 0.3, 2, 3.6);
      if (k === 1) c = P[0]; else if (k === 2) c = P[0]; else if (k === 3) c = P[4];
      else if (over(lowf(wx, wy, 30, 14), 0.74, wx, wy)) c = P[5];
      else { const s = blob(wx + 7, wy + 3, 13, 11, 32, 0.16, 1.2, 1.6); if (s === 2) c = '#e8e0d0'; else if (s) c = '#a89a94'; }
    }
    return c;
  };
  BODY.cogbrick = (P, wx, wy) => { // brickwork with brass cogs set into it
    const cs = 48, cx = Math.floor(wx / cs), cy = Math.floor(wy / cs);
    if (H(cx, cy, 33) < 0.6) {
      const r = 8 + Math.floor(H(cx, cy, 34) * 5);
      const dx = wx - (cx * cs + 16 + Math.floor(H(cx, cy, 35) * (cs - 32))), dy = wy - (cy * cs + 16 + Math.floor(H(cx, cy, 36) * (cs - 32)));
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < r + 4) {
        const teeth = Math.round(r * 0.8), R = Math.cos(Math.atan2(dy, dx) * teeth) > 0.1 ? r + 2.4 : r;
        if (d <= R) {
          if (d > R - 1.1) return P[0];
          if (d < 1.6) return P[0];
          if (d < 3) return P[5];
          if (Math.abs(d - r * 0.6) < 0.8) return mix(P[4], P[0], 0.45);
          if (d < r * 0.6 && (Math.abs(dx) < 0.8 || Math.abs(dy) < 0.8)) return mix(P[4], P[0], 0.45);
          return dx + dy < -r * 0.5 ? P[5] : dx + dy > r * 0.7 ? mix(P[4], P[0], 0.3) : P[4];
        }
        if (d <= R + 1.2) return P[0];
      }
    }
    const row = Math.floor(wy / 8), off = (row & 1) * 8, bx = Math.floor((wx + off) / 16), lx = wx + off - bx * 16, ly = wy - row * 8;
    if (lx === 0 || ly === 0) return P[0];
    if (ly === 1) return P[3];
    if (ly === 7 || lx === 15) return P[1];
    const v = H(bx, row, 11);
    return v < 0.28 ? P[1] : v > 0.9 ? P[3] : P[2];
  };
  BODY.stage = (P, wx, wy) => { // gilded wood panels
    const pw = 32, ph = 24, bx = Math.floor(wx / pw), by = Math.floor(wy / ph), lx = wx - bx * pw, ly = wy - by * ph;
    if (lx === 0 || ly === 0) return P[0];
    const e = Math.min(lx - 1, ly - 1, pw - 1 - lx, ph - 1 - ly);
    if (e === 0) return (lx === 1 || ly === 1) ? P[3] : P[1];
    if (e === 2) return (lx === 3 || ly === 3) ? P[5] : P[4];
    if (e === 3) return P[0];
    if (e === 4) return (lx === 5 || ly === 5) ? P[1] : P[3];
    const dx = Math.abs(lx - 15.5), dy = Math.abs(ly - 11.5);
    if (dx + dy < 2.2) return P[5];
    if (dx + dy < 4.2) return P[4];
    if (dx + dy < 5.2) return P[0];
    if (e >= 5 && mod(ly + bx * 3, 4) === 0 && H(lx >> 3, ly + by * 31 + bx * 7, 37) < 0.55) return P[1];
    return P[2];
  };
  BODY.marble = (P, wx, wy, th) => { // veined marble blocks; optional gold meander / inlaid floor tiles
    const o = th.marble || {}, bw = o.bw || 32, bh = o.bh || 16;
    const row = Math.floor(wy / bh), off = (row & 1) * (o.stagger === undefined ? bw / 2 : o.stagger), bx = Math.floor((wx + off) / bw);
    const lx = wx + off - bx * bw, ly = wy - row * bh;
    if (lx === 0 || ly === 0) return P[0];
    if (lx === 1 || ly === 1) return P[3];
    if (lx === bw - 1 || ly === bh - 1) return P[1];
    let c = H(bx, row, 11) < 0.3 && !o.tile ? mix(P[2], P[1], 0.5) : P[2];
    const v = lowf(wx + bx * 57, wy + row * 31, 41, 10);
    if (Math.abs(v - 0.5) < 0.03) c = P[1]; else if (Math.abs(v - 0.6) < 0.018) c = P[3];
    if (o.tile) {
      const e = Math.min(lx - 1, ly - 1, bw - 1 - lx, bh - 1 - ly);
      if (e === 3) c = P[5]; else if (e === 4 && (lx === 5 || ly === 5)) c = P[4];
      const d = Math.abs(lx - bw / 2 + 0.5) + Math.abs(ly - bh / 2 + 0.5);
      if (d < 2) c = P[4]; else if (d < 4) c = P[5]; else if (d < 5) c = P[0];
    } else if (o.inlay && mod(row, 3) === 1 && ly >= 5 && ly <= 10) {
      const m = mod(wx, 8), yy = ly - 5;
      const on = (xx, y2) => { const mm = mod(xx, 8); return (y2 === 0 && mm <= 4) || (y2 === 4 && (mm >= 4 || mm === 0)) || ((mm === 4 || mm === 0) && y2 >= 0 && y2 <= 4); };
      if (yy <= 4 && on(m, yy)) c = P[4]; else if (yy >= 1 && on(wx - 1, yy - 1)) c = P[5];
    }
    return c;
  };
  BODY.sponge = (P, wx, wy) => { // layer cake: porous sponge, wavy cream and jam layers
    const w = Math.round(Math.sin(wx * 0.13) * 1.5 + Math.sin(wx * 0.05 + 2) * 1.5);
    const m = mod(wy + w, 24);
    if (m < 3) return m === 1 ? '#ffffff' : P[4];
    if (m === 3) return P[1];
    if (m === 13 || m === 14) return m === 13 ? P[5] : mix(P[5], P[0], 0.35);
    if (m === 12 && (wx & 1)) return mix(P[5], '#ffffff', 0.4);
    let c = P[2];
    const k = blob(wx, wy, 7, 6, 43, 0.5, 0.9, 1.9);
    if (k === 1 || k === 2) c = P[1]; else if (k === 3) c = P[3];
    else if (over(lowf(wx, wy, 44, 20), 0.7, wx, wy)) c = P[3];
    return c;
  };
  BODY.wafer = (P, wx, wy) => { // wafer biscuit: embossed lattice layers, cream filling, a chocolate layer
    const li = Math.floor(wy / 12), m = wy - li * 12;
    if (mod(li, 3) === 2) { // chocolate slab
      if (m === 0) return P[0];
      if (m === 1) return mix(P[5], '#ffffff', 0.28);
      if (m === 11) return mix(P[5], P[0], 0.5);
      return (m === 3 && mod(wx + li * 5, 13) < 5) ? mix(P[5], '#ffffff', 0.2) : P[5];
    }
    if (m < 2) return m === 0 ? P[4] : mix(P[4], P[2], 0.4);
    if (m === 2) return P[1];
    if (m === 11) return P[1];
    const a = mod(wx + m, 5), b = mod(wx - m, 5);
    if (a === 0) return P[1];
    if (b === 0) return P[3];
    return P[2];
  };
  // 5x5 letters engraved on some terrain blocks (letters only: icons belong to the blocks you hit)
  const TOYL = [['.###.', '#...#', '#####', '#...#', '#...#'], ['####.', '#...#', '####.', '#...#', '####.'], ['.####', '#....', '#....', '#....', '.####'],
    ['####.', '#...#', '#...#', '#...#', '####.'], ['#####', '#....', '####.', '#....', '#####'], ['..###', '...#.', '...#.', '#..#.', '.##..']];
  // which 32 x 16 block a pixel is in: every row is shifted by its own 8 px step, so no seam lines up
  // with the one above it and nothing falls on the 16 px grid of the hittable blocks
  const toyCell = (wx, wy) => { const row = wy >> 4, off = mod(row * 11, 4) * 8, bx = Math.floor((wx + off) / 32); return [bx, row, wx + off - bx * 32, wy - row * 16, off]; };
  BODY.toyblocks = (P, wx, wy, th) => { // painted wooden blocks: flat muted faces, dark seams, engraved letters
    const [bx, row, lx, ly] = toyCell(wx, wy), R = th.toy[Math.floor(H(bx, row, 47) * th.toy.length)];
    if (lx === 0 || ly === 0) return P[0];
    if (ly === 15 || lx === 31) return R[0];                                  // shadow under / beside the next block
    if (H(bx, row, 48) < 0.34) {                                              // an engraved letter, darker than the face
      const g = TOYL[Math.floor(H(bx, row, 49) * TOYL.length)], gx = lx - 13 - (H(bx, row, 50) < 0.5 ? 6 : 0), gy = ly - 5;
      if (gx >= 0 && gy >= 0 && gx < 5 && gy < 5 && g[gy][gx] === '#') return mix(R[0], R[1], 0.25);
    }
    if ((ly === 4 || ly === 10) && lowf(wx, row, 51, 5) > 0.62) return mix(R[1], R[0], 0.35); // faint grain
    return R[1];
  };
  const STAR5 = ['...o...', '..oyo..', 'ooyhyoo', 'oyyhyyo', '.oyyyo.', '.oyoyo.', '.oo.oo.'];
  BODY.tent = (P, wx, wy) => { // big top: harlequin diamonds with gold studs and the odd star
    const u = wx + wy, v = wx - wy, a = Math.floor(u / 16), b = Math.floor(v / 16), lu = u - a * 16, lv = v - b * 16;
    const ra = Math.round(u / 16), rb = Math.round(v / 16);
    if (H(ra, rb, 57) < 0.2) { const gx = wx - 8 * (ra + rb) + 3, gy = wy - 8 * (ra - rb) + 3; if (gx >= 0 && gy >= 0 && gx < 7 && gy < 7) { const ch = STAR5[gy][gx]; if (ch === 'o') return P[0]; if (ch === 'y') return P[4]; if (ch === 'h') return '#fff4b0'; } }
    const du = Math.min(lu, 16 - lu), dv = Math.min(lv, 16 - lv);
    if (du + dv < 3) return du + dv < 1 ? P[3] === '#ffffff' ? P[3] : '#fff4b0' : P[4];
    if (du + dv < 4) return P[0];
    const A = (a + b) & 1;
    if (lu === 0 || lv === 0) return P[0];
    if (lu === 1 || lv === 1) return A ? P[3] : P[2];
    if (lu === 15 || lv === 15) return A ? P[1] : mix(P[1], P[0], 0.5);
    return A ? P[2] : P[1];
  };
  BODY.moon = (P, wx, wy) => { // regolith: soft tonal patches and craters of several sizes
    let c = P[2];
    const v = lowf(wx, wy, 51, 30);
    if (under(v, 0.31, wx, wy)) c = P[1]; else if (over(v, 0.7, wx, wy)) c = mix(P[2], P[3], 0.5);
    let k = blob(wx, wy, 27, 23, 52, 0.55, 3.5, 6.5);
    if (!k) k = blob(wx + 9, wy + 5, 12, 11, 53, 0.4, 1.5, 2.6);
    if (k === 1) c = P[1]; else if (k === 2) c = P[5]; else if (k === 3) c = P[4];
    return c;
  };
  // `top` = px below the walking surface (99 deep inside): glowing veins keep 4 px clear of it
  BODY.comet = (P, wx, wy, th, top = 99) => { // dark ice-rock chunks threaded with faintly glowing veins
    const u = wx + wy * 0.5, w = wy - wx * 0.3, a = Math.floor(u / 13), b = Math.floor(w / 11), h = H(a, b, 55);
    let c = h < 0.3 ? P[1] : h > 0.82 ? P[3] : P[2];
    if (u - a * 13 < 1) c = P[0]; else if (u - a * 13 < 2) c = P[3];
    if (w - b * 11 < 1) c = P[0];
    if (top < 5) return c;
    const d = Math.abs(lowf(wx, wy, 56, 22) - 0.5);
    if (d < 0.011) c = P[5]; else if (d < 0.028) c = P[4]; else if (d < 0.045 && ((wx + wy) & 1)) c = mix(P[4], P[2], 0.55);
    return c;
  };
  BODY.scifi = (P, wx, wy) => { // clean hull panels: vents, light bars, markers
    const row = Math.floor(wy / 16), off = (row & 1) * 16, bx = Math.floor((wx + off) / 32), lx = wx + off - bx * 32, ly = wy - row * 16;
    if (lx === 0 || ly === 0) return P[0];
    if (lx === 1 || ly === 1) return P[3];
    if (lx === 31 || ly === 15) return P[1];
    const v = H(bx, row, 11);
    if (v < 0.2) { if (lx >= 7 && lx <= 24 && ly >= 4 && ly <= 11) return (lx === 7 || lx === 24) ? P[1] : (ly & 1) ? P[0] : P[1]; }
    else if (v < 0.42) { if (ly >= 6 && ly <= 9 && lx >= 8 && lx <= 23) return ly === 6 || ly === 9 || lx === 8 || lx === 23 ? P[0] : ly === 7 ? '#d0fff8' : P[4]; }
    else if (v < 0.52) { if (lx >= 4 && lx <= 9 && ly >= 4 && ly <= 5) return P[5]; if (lx >= 4 && lx <= 20 && ly === 11) return P[1]; }
    if ((lx === 3 || lx === 28) && (ly === 3 || ly === 12)) return P[1];
    return P[2];
  };
  BODY.hull = (P, wx, wy) => { // alien hull: overlapping dark scales, some with a lit green cell
    const rh = 10, row = Math.floor(wy / rh), sx = wx + (row & 1) * 8, ci = Math.floor(sx / 16), lx = sx - ci * 16 - 7.5, ly = wy - row * rh;
    const e = (lx * lx) / 66 + (ly * ly) / (rh * rh);
    if (e > 1) return P[1];
    if (e > 0.8) return P[0];
    if (H(ci, row, 58) < 0.2 && Math.abs(lx) < 2 && ly >= 3 && ly <= 5) return ly === 4 && Math.abs(lx) < 1 ? P[5] : P[4];
    if (e > 0.62) return P[1];
    if (ly === 0 && Math.abs(lx) < 6) return P[3];
    if (ly === 1 && Math.abs(lx) < 4 && ((wx) & 1)) return P[3];
    return P[2];
  };
  BODY.garden = (P, wx, wy) => { // alien crystal garden: swirled purple strata with embedded gems
    let ch = stamp(wx, wy, 22, 19, 61, 0.4, GEMG);
    if (ch !== '.') return ch === 'o' ? P[0] : ch === 'h' ? '#ffffff' : ch === 'l' ? mix(P[4], '#ffffff', 0.45) : ch === 'm' ? P[4] : mix(P[4], P[0], 0.45);
    ch = stamp(wx + 11, wy + 9, 29, 23, 62, 0.35, GEMG);
    if (ch !== '.') return ch === 'o' ? P[0] : ch === 'h' ? '#ffffff' : ch === 'l' ? mix(P[5], '#ffffff', 0.45) : ch === 'm' ? P[5] : mix(P[5], P[0], 0.45);
    const w = Math.sin(wx * 0.07 + wy * 0.05) * 4 + Math.sin(wy * 0.11 - wx * 0.03) * 3;
    const m = mod(wy + wx * 0.3 + w, 12);
    return m < 1.2 ? P[1] : m < 2.4 ? P[3] : m > 8 && m < 9 && (wx & 1) ? P[1] : P[2];
  };
  BODY.reef = (P, wx, wy, th) => { // porous reef rock in drifting colour zones
    const z = lowf(wx, wy, 63, 44), R = z < 0.38 ? th.zones[0] : z > 0.64 ? th.zones[1] : null;
    const D = R ? R[0] : P[1], M = R ? R[1] : P[2], L = R ? R[2] : P[3];
    const k = blob(wx, wy, 9, 8, 64, 0.62, 1.2, 2.7);
    if (k === 1) return P[0];
    if (k === 2) return D;
    if (k === 3) return L;
    if (R === th.zones[1] && mod(wx + Math.round(Math.sin(wy * 0.7) * 1.6), 5) === 0) return D; // brain-coral ridges
    if (!R && H(wx, wy, 65) < 0.05) return P[4];
    return M;
  };
  BODY.abyss = (P, wx, wy) => { // deep-sea rock with bioluminescent specks along its seams
    let c = P[2];
    const v0 = lowf(wx, wy, 5, 30);
    if (under(v0, 0.36, wx, wy)) c = P[1];
    const sy = mod(wy + Math.round(Math.sin(wx * 0.09 + Math.floor(wy / 12) * 1.7) * 2.5), 12);
    if (sy === 0) c = P[0]; else if (sy === 1 && (wx & 1)) c = P[3];
    const st = stone(wx, wy, 10, 9, 80, 0.4);
    if (st) c = st === 2 ? P[3] : st === 3 ? P[0] : P[2];
    const d = Math.abs(lowf(wx, wy, 66, 24) - 0.5);
    if (d < 0.016 && mod(wx + wy, 3) === 0) c = P[4];
    const k = blob(wx, wy, 19, 17, 67, 0.3, 1, 1.5);
    if (k) c = k === 2 ? '#ffffff' : P[5];
    return c;
  };
  BODY.scorched = (P, wx, wy, th, top = 99) => { // cracked, charred plates with dim embers in the cracks
    const a = lowf(wx, wy, 68, 13), b = lowf(wx + 40, wy + 17, 69, 17);
    const da = Math.abs(a - 0.5), db = Math.abs(b - 0.5), hot = top >= 5 && lowf(wx, wy, 70, 34) > 0.58;
    if (da < 0.022 || db < 0.018) return hot ? ((wx + wy) & 1 ? P[5] : P[4]) : P[0];
    if (hot && (da < 0.05 || db < 0.04)) return mix(P[4], P[1], 0.55);
    let c = (a > 0.5) === (b > 0.5) ? P[2] : P[1];
    if (da < 0.06 && a > 0.5) c = P[3];
    if (clump(wx, wy, 8, 7, 50, 0.2) === 1) c = P[0];
    return c;
  };
  BODY.obsidian = (P, wx, wy) => { // black volcanic glass: big rhombic facets, violet edge light, glints
    const u = wx + wy * 0.6, w = wx * 0.5 - wy, a = Math.floor(u / 17), b = Math.floor(w / 13), lu = u - a * 17, lv = w - b * 13;
    const h = H(a, b, 71);
    let c = h < 0.45 ? P[1] : h < 0.85 ? P[2] : P[3];
    if (lu < 1) c = H(a, b, 72) < 0.55 ? P[4] : P[0]; else if (lu < 2 && h >= 0.45) c = P[3];
    if (lv < 1) c = P[0];
    if (h >= 0.85 && mod(Math.floor(lu + lv), 7) === 0) c = P[4];
    if (H(a, b, 73) < 0.2 && lu >= 3 && lu < 4 && lv >= 3 && lv < 7) c = lv < 4 ? '#ffffff' : P[5];
    return c;
  };
  BODY.mirror = (P, wx, wy) => { // mirror crystal: low-poly triangles in shifting violets
    const s = 12, cx = Math.floor(wx / s), cy = Math.floor(wy / s), lx = wx - cx * s, ly = wy - cy * s;
    const flip = (cx + cy) & 1, dd = flip ? lx + ly - (s - 1) : lx - ly, up = dd < 0 ? 1 : 0;
    const h = H(cx * 2 + up, cy, 75);
    if (dd === 0) return h < 0.5 ? P[5] : P[0];
    if (lx === 0 || ly === 0) return P[0];
    let c = [P[1], P[2], P[2], P[3], P[3], P[4]][Math.floor(h * 6)];
    if (h > 0.9 && mod(lx - ly, 5) === 0) c = P[5];
    return c;
  };

  function bodyColor(th, wx, wy, top) { return (BODY[th.body] || BODY.soil)(th.bodyPal, wx, wy, th, top); }
  // darker palette for the deep interior of large ground masses (keeps the play surface in focus)
  function deepTheme(th) {
    if (th._deep) return th._deep;
    const P = th.bodyPal, D = [P[0], mix(P[1], P[0], 0.55), mix(P[2], P[1], 0.6), mix(P[3], P[2], 0.6), th.deepKeep ? P[4] : mix(P[4], P[2], 0.5), th.deepKeep ? P[5] : mix(P[5], P[1], 0.45)];
    const d = Object.assign({}, th, { bodyPal: D });
    if (th.toy) d.toy = th.toy.map((r) => [mix(r[0], P[0], 0.3), mix(r[1], r[0], 0.5), mix(r[2], r[1], 0.5)]);
    if (th.zones) d.zones = th.zones.map((r) => [mix(r[0], P[0], 0.4), mix(r[1], r[0], 0.6), mix(r[2], r[1], 0.6)]);
    if (th.plank && th.plank.alt) d.plank = Object.assign({}, th.plank, { alt: th.plank.alt.map((r) => [mix(r[0], P[0], 0.3), mix(r[1], r[0], 0.5), mix(r[2], r[1], 0.5)]) });
    if (th.soil && th.soil.stonePal) d.soil = Object.assign({}, th.soil, { stonePal: th.soil.stonePal.map((c) => mix(c, P[0], 0.35)) });
    th._deep = d; return d;
  }

  // ---------------- caps (the walkable skin on top of ground) ----------------
  function capInfo(th, wx, ty) {
    const o = th.capOpt || {};
    switch (th.cap) {
      case 'grass': {
        if (o.sparse) return 2 + (H(wx >> 1, ty, 21) < 0.3 ? 2 : 0) + (H(wx, ty, 22) < 0.3 ? 1 : 0);
        const q = wx & 3; // scalloped tufts 4 px wide, each a different depth
        return 3 + (o.long || 0) + Math.floor(H(wx >> 2, ty, 21) * 2.4) + (q === 1 || q === 2 ? 1 : 0);
      }
      case 'leafy': { const l = mod(wx + (H(wx >> 5, ty, 22) < 0.5 ? 3 : 0), 8); return 4 + [1, 3, 4, 4, 3, 2, 1, 0][l] + (H((wx - l) >> 3, ty, 21) < 0.5 ? 1 : 0); }
      case 'drip': {
        const b = o.base || 4, cw = 7, ci = Math.floor(wx / cw), lx = wx - ci * cw;
        const L = Math.floor(H(ci, ty, 21) * ((o.drip || 4) + 1));
        return b + (lx >= 1 && lx <= 4 ? Math.max(0, L - (lx === 1 || lx === 4 ? 1 : 0)) : lx === 0 || lx === 5 ? Math.min(1, L) : 0);
      }
      case 'snow': { // fat, pillowy: 6-8 px with soft lumps every few pixels
        const lump = Math.round(Math.sin(wx * 0.7 + H(wx >> 3, ty, 22) * 6) * 1.2);
        return (o.thin ? 4 : 6) + lump + (H(wx >> 2, ty, 22) < 0.2 ? 2 : 0);
      }
      case 'sand': return 3 + Math.floor(H(wx >> 1, ty, 21) * 2);
      case 'moss': return 2 + Math.floor(H(wx, ty, 21) * 2);
      case 'stone': return 3;
      case 'mossstone': { const m = lowf(wx, ty * 16, 7, 9); return m > 0.48 ? 5 + Math.floor(H(wx, ty, 21) * 3) + (m > 0.62 ? 2 : 0) : 4; }
      case 'metal': return 4;
      case 'crust': return 3 + Math.floor(H(wx, ty, 21) * 2);
      case 'trim': return 5;
      case 'carpet': return mod(wx, 3) === 0 ? 5 : 7;
      case 'kerb': return 6;
      case 'awning': return 5 + [0, 1, 2, 3, 3, 2, 1, 0][mod(wx, 8)];
      case 'floor': { if (o.algae) { const m = lowf(wx, ty * 16, 7, 9); if (m > 0.55) return 5 + Math.floor(H(wx, ty, 21) * 3); } return 4; }
      case 'plate': return 5;
      case 'deck': return 4;
      case 'polyp': { const ci = Math.floor(wx / 5), lx = wx - ci * 5, hb = 3 + Math.floor(H(ci, ty, 21) * 3); return lx === 0 || lx === 4 ? hb - 1 : hb; }
      case 'shard': { const ci = Math.floor(wx / 7), lx = wx - ci * 7, L = 1 + Math.floor(H(ci, ty, 21) * 3); return 3 + Math.max(0, L - Math.abs(lx - 3)); }
      case 'bones': return 6;
      default: return 0;
    }
  }
  // returns a colour, or undefined to keep the body colour underneath
  function capColor(th, wx, wy, py, d, ty) {
    const P = th.capPal, o = th.capOpt || {};
    if (py === 0) return P[0];
    switch (th.cap) {
      case 'grass':
        if (o.litter && py <= 2 && H(wx >> 1, wy, 25) < 0.3) return o.litter[Math.floor(H(wx >> 1, wy, 26) * o.litter.length)];
        if (py === 1) return H(wx, wy, 23) < 0.3 ? P[4] : P[3];
        if (py === d - 1) return P[1];
        if (py === 2) return ((wx + (wx >> 2)) & 3) === 0 ? P[2] : P[3];
        return py >= d - 2 && (wx & 1) ? P[1] : P[2];
      case 'leafy': {
        if (py === d - 1) return P[0];
        if (py === 1) return P[4];
        if (py === 2) return mod(wx, 8) < 5 ? P[3] : P[2];
        if (py >= d - 3) return P[1];
        return mod(wx, 8) === 3 && py > 3 ? P[1] : P[2];
      }
      case 'drip': {
        if (o.sprinkle && py >= 2 && py < (o.base || 4) && H(wx >> 1, (wy >> 1) + 9, 25) < 0.09 && (wx & 1)) return o.sprinkle[Math.floor(H(wx >> 1, wy >> 1, 26) * o.sprinkle.length)];
        if (py === d - 1) return P[1];
        if (py === 1) return mod(wx, 9) < 6 ? P[4] : P[3];
        if (py === 2) return P[3];
        return mod(wx, 7) === 2 && py > 3 ? P[3] : P[2];
      }
      case 'snow':
        if (py === 1 || py === 2) return P[3];
        if (py === d - 1) return P[1];
        if (py === d - 2) return ((wx + py) & 1) ? P[1] : P[2];
        return py < 4 ? P[3] : P[2];
      case 'sand':
        if (py === 1) return P[3];
        if (py === d - 1) return P[1];
        return H(wx, wy, 24) < 0.1 ? P[4] : P[2];
      case 'moss':
        if (py === 1) return H(wx, wy, 23) < 0.2 ? P[4] : P[3];
        return P[1];
      case 'stone':
        if (mod(wx, 16) === 0) return P[0];
        return py === 1 ? P[4] : mod(wx, 16) === 1 ? P[4] : P[3];
      case 'mossstone': {
        const B = th.bodyPal;
        if (d > 4) { if (py === d - 1) return P[0]; if (py === 1) return H(wx, wy, 23) < 0.3 ? P[4] : P[3]; if (py === 2) return P[3]; return py >= d - 2 ? P[1] : P[2]; }
        if (mod(wx, 16) === 0) return B[0];
        return py === 1 ? B[4] : py === 3 ? B[1] : B[3];
      }
      case 'metal':
        if (py === 1) return P[4];
        return ((wx + py) >> 2) & 1 ? P[2] : P[1];
      case 'crust':
        if (py === 1) return H(wx, wy, 23) < 0.3 ? P[4] : P[3];
        return P[2];
      case 'trim':
        if (py === 1) return P[3];
        if (py === 2) return P[2];
        if (py === 3) return mod(wx, 8) < 6 ? P[4] : P[1];
        return P[1];
      case 'carpet':
        if (py === 1) return P[3];
        if (py === 2) return mod(wx, 6) === 2 ? P[3] : P[2];
        if (py === 3) return P[4];
        if (py === 4) return P[1];
        return py === 5 ? P[4] : mix(P[4], P[0], 0.45);
      case 'kerb': {
        const s = mod(wx, 16), red = s < 8;
        if (py === 5) return P[0];
        if (s === 0 || s === 8) return P[0];
        if (py === 1) return red ? P[2] === undefined ? P[2] : mix(P[2], '#ffffff', 0.35) : '#ffffff';
        if (red && py >= 2 && py <= 3 && s >= 4 && s <= 5) return P[4];
        if (py === 4) return red ? P[1] : mix(P[3], P[0], 0.25);
        return red ? P[2] : P[3];
      }
      case 'awning': {
        const red = mod(wx, 16) < 8;
        if (py === d - 1) return P[0];
        if (py === 1) return P[4];
        if (py === 2) return mix(P[4], P[0], 0.35);
        if (py === d - 2) return red ? P[1] : mix(P[3], P[0], 0.25);
        return red ? P[2] : P[3];
      }
      case 'floor': {
        if (d > 4) { const A = o.algae; if (py === d - 1) return A[0]; if (py === 1) return A[2]; return py < 3 ? A[1] : (wx & 1) ? A[0] : A[1]; }
        if (mod(wx + ty * 9, 24) === 0 && py < 3) return P[0];
        return py === 1 ? P[4] : py === 2 ? P[3] : P[1];
      }
      case 'plate': {
        const s = mod(wx, 8);
        if (py === 4) return P[1];
        if (py === 1) return P[4];
        if ((s === 3 || s === 4) && py === 2) return P[4];
        if ((s === 3 || s === 4) && py === 3) return P[0];
        return py === 2 ? P[3] : P[2];
      }
      case 'deck': {
        const s = mod(wx, 16);
        if (py === 1) return P[3];
        if (py === 2 && s >= 3 && s <= 12) return s === 3 || s === 12 ? P[0] : s < 6 ? P[4] : P[1];
        return P[2];
      }
      case 'polyp': {
        const ci = Math.floor(wx / 5), R = th.polyp[Math.floor(H(ci, ty, 27) * th.polyp.length)];
        if (py === d - 1) return P[0];
        return py === 1 ? R[1] : R[0];
      }
      case 'shard': {
        const lx = mod(wx, 7);
        if (py === d - 1 && d > 3) return P[0];
        if (py === 1) return mod(wx, 11) < 7 ? P[4] : P[3];
        return lx < 3 ? P[3] : lx === 3 ? P[2] : P[1];
      }
      case 'bones': {
        const lx = mod(wx + ty * 5, 14), knob = lx <= 2 || (lx >= 10 && lx <= 12);
        const inKnob = knob && py >= 1 && py <= 4 && !((lx === 0 || lx === 12) && (py === 1 || py === 4)) && !((lx === 2 || lx === 10) && (py === 1 || py === 4) && false);
        const inShaft = lx >= 3 && lx <= 9 && py >= 2 && py <= 3;
        if (inKnob || inShaft) return py === 1 || (py === 2 && !knob) ? P[3] : py === 4 || (py === 3 && !knob) ? P[1] : P[2];
        return py === 5 ? th.bodyPal[0] : th.bodyPal[0];
      }
      default: return undefined;
    }
  }

  // ---------------- ground autotile ----------------
  // tile distance to the nearest non-ground tile (capped), for depth shading
  function groundDepth(room) {
    const w = room.w, h = room.h, D = new Uint8Array(w * h), g = (x, y) => GROUNDLIKE.has(room.tileAt(x, y));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!g(x, y)) continue;
      let m = 8;
      if (y > 0) { m = Math.min(m, D[(y - 1) * w + x]); if (x > 0) m = Math.min(m, D[(y - 1) * w + x - 1]); if (x < w - 1) m = Math.min(m, D[(y - 1) * w + x + 1]); }
      if (x > 0) m = Math.min(m, D[y * w + x - 1]);
      D[y * w + x] = m + 1;
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      if (!D[y * w + x]) continue;
      let m = D[y * w + x] - 1;
      if (y < h - 1) { m = Math.min(m, D[(y + 1) * w + x]); if (x > 0) m = Math.min(m, D[(y + 1) * w + x - 1]); if (x < w - 1) m = Math.min(m, D[(y + 1) * w + x + 1]); }
      if (x < w - 1) m = Math.min(m, D[y * w + x + 1]);
      D[y * w + x] = m + 1;
    }
    return D;
  }
  // centre of the brick / panel / board a pixel belongs to, for bodies laid out on a grid
  const stag = (wx, wy, bw, bh, off) => { const row = Math.floor(wy / bh), o = (row & 1) * off, bx = Math.floor((wx + o) / bw); return [bx * bw - o + (bw >> 1), row * bh + (bh >> 1)]; };
  const GRIDCELL = {
    masonry: (x, y) => stag(x, y, 16, 8, 8),
    blocks: (x, y) => stag(x, y, 32, 16, 16),
    scifi: (x, y) => stag(x, y, 32, 16, 16),
    metal: (x, y) => stag(x, y, 16, 16, 0),
    stage: (x, y) => stag(x, y, 32, 24, 0),
    hull: (x, y) => stag(x, y, 16, 10, 8),
    toyblocks: (x, y) => { const c = toyCell(x, y); return [c[0] * 32 - c[4] + 16, c[1] * 16 + 8]; },
    marble: (x, y, th) => { const o = th.marble || {}, bw = o.bw || 32; return stag(x, y, bw, o.bh || 16, o.stagger === undefined ? bw / 2 : o.stagger); },
    planks: (x, y, th) => {
      const o = th.plank || {}, pw = o.w || 8, len = o.len || 48, a = o.vert ? x : y, b = o.vert ? y : x;
      const pi = Math.floor(a / pw), sh = Math.floor(H(pi, 0, 25) * len), bc = Math.floor((b + sh) / len) * len - sh + (len >> 1), ac = pi * pw + (pw >> 1);
      return o.vert ? [ac, bc] : [bc, ac];
    },
  };
  function paintGround(B, room, tx, ty, th, depth) {
    const g = (x, y) => GROUNDLIKE.has(room.tileAt(x, y)) || (y >= room.h);
    const nb = { u: g(tx, ty - 1), d: g(tx, ty + 1), l: g(tx - 1, ty), r: g(tx + 1, ty) };
    const solidAbove = SOLID.has(room.tileAt(tx, ty - 1)) || room.tileAt(tx, ty - 1) === T.FAKE;
    const capped = !nb.u && !solidAbove && th.cap !== 'none';
    const capPaint = capped && th.cap !== 'stud';
    const P = th.bodyPal, CO = th.capPal[0];
    const iUL = nb.u && nb.l && !g(tx - 1, ty - 1), iUR = nb.u && nb.r && !g(tx + 1, ty - 1), iDL = nb.d && nb.l && !g(tx - 1, ty + 1), iDR = nb.d && nb.r && !g(tx + 1, ty + 1);
    // depth: bilinear blend of the tile-distance field, ordered-dithered into the deep palette
    let dth = null, d00 = 0, any = false, cellAt = null, dvAt = null;
    if (depth && !th.noDeep) {
      const w = room.w, h = room.h, at = (x, y) => { x = x < 0 ? 0 : x >= w ? w - 1 : x; y = y < 0 ? 0 : y; return y >= h ? depth[(h - 1) * w + x] + (y - h + 1) : depth[y * w + x] || 0; };
      const here = at(tx, ty);
      cellAt = GRIDCELL[th.body] || null;
      if (here >= 2 || (cellAt && here >= 1)) { dth = deepTheme(th); any = true; d00 = [at(tx - 1, ty - 1), at(tx, ty - 1), at(tx + 1, ty - 1), at(tx - 1, ty), here, at(tx + 1, ty), at(tx - 1, ty + 1), at(tx, ty + 1), at(tx + 1, ty + 1)]; }
      // gridded bodies (bricks, panels, boards) switch to the deep palette a whole cell at a time, no dither
      if (cellAt) dvAt = (x, y) => { const fx = x / 16 - 0.5, fy = y / 16 - 0.5, ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy; return at(ix, iy) * (1 - ax) * (1 - ay) + at(ix + 1, iy) * ax * (1 - ay) + at(ix, iy + 1) * (1 - ax) * ay + at(ix + 1, iy + 1) * ax * ay; };
    }
    for (let py = 0; py < TS; py++) {
      for (let px = 0; px < TS; px++) {
        const wx = tx * TS + px, wy = ty * TS + py;
        let t = th;
        if (any && cellAt) {
          const cp = cellAt(wx, wy, th);
          if (dvAt(cp[0], cp[1]) + (lowf(cp[0], cp[1], 13, 7) - 0.5) * 1.3 > 2.45) t = dth;
        } else if (any) {
          const fx = (px + 0.5) / 16 + 0.5, fy = (py + 0.5) / 16 + 0.5, ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, i = iy * 3 + ix;
          const dv = d00[i] * (1 - ax) * (1 - ay) + d00[i + 1] * ax * (1 - ay) + d00[i + 3] * (1 - ax) * ay + d00[i + 4] * ax * ay;
          if ((dv + (lowf(wx, wy, 13, 7) - 0.5) * 1.3 - 2.45) / 0.3 > (BAYER[(wx & 3) + ((wy & 3) << 2)] + 0.5) / 16) t = dth;
        }
        let col = bodyColor(t, wx, wy, nb.u || solidAbove ? 99 : py - (capPaint ? capInfo(th, wx, ty) : 0));
        // lit from the upper left: bright left/top faces, shaded right/bottom faces
        if (!nb.l) { if (px === 0) col = P[0]; else if (px === 1) col = P[3]; else if (px === 2 && (wy & 1)) col = P[3]; }
        if (!nb.r) { if (px === 15) col = P[0]; else if (px === 14) col = P[1]; else if (px === 13 && (wy & 1)) col = P[1]; }
        if (!nb.d) { if (py === 15) col = P[0]; else if (py === 14) col = P[1]; else if (py === 13 && (wx & 1)) col = P[1]; }
        if (!nb.u && !capPaint) { if (py === 0) col = P[0]; else if (py === 1 && px > 0 && px < 15) col = P[3]; }
        if ((iUL && px === 0 && py === 0) || (iUR && px === 15 && py === 0) || (iDL && px === 0 && py === 15) || (iDR && px === 15 && py === 15)) col = P[0];
        if (capPaint) {
          const d = capInfo(th, wx, ty);
          if (py < d) { const cc = capColor(th, wx, wy, py, d, ty); if (cc !== undefined) col = cc; }
          else if (py === d) col = th.cap === 'metal' || th.cap === 'deck' || th.cap === 'plate' || th.cap === 'kerb' || th.cap === 'trim' ? P[0] : P[1];
          else if (py === d + 1 && ((wx + py) & 1)) col = col === P[0] ? col : P[1];
          if (!nb.l && px === 0 && py > 0 && py < d) col = CO;
          if (!nb.r && px === 15 && py > 0 && py < d) col = CO;
        }
        // rounded outer corners
        if (!nb.u && !nb.l && (px + py < 2)) col = null; else if (!nb.u && !nb.l && px + py === 2) col = capPaint ? CO : P[0];
        if (!nb.u && !nb.r && ((15 - px) + py < 2)) col = null; else if (!nb.u && !nb.r && (15 - px) + py === 2) col = capPaint ? CO : P[0];
        if (!nb.d && !nb.l && (px + (15 - py) < 2)) col = null; else if (!nb.d && !nb.l && px + (15 - py) === 2) col = P[0];
        if (!nb.d && !nb.r && ((15 - px) + (15 - py) < 2)) col = null; else if (!nb.d && !nb.r && (15 - px) + (15 - py) === 2) col = P[0];
        put(B, wx, wy, col);
      }
    }
    return { capped, nb };
  }

  // ---------------- surface decor ----------------
  // Glyph letters: o = cap outline, 1-4 = cap palette, others from the set's own pal.
  // { p: chance per surface tile, pal, g: [rows...] }
  const FLOWER = (a) => ['..o..', '.o' + a + 'o.', 'o' + a + 'y' + a + 'o', '.o' + a + 'o.', '..1..', '.21..', '..1..'];
  const TULIP = (a) => ['.o.o.', 'o' + a + 'o' + a + 'o', 'o' + a + a + a + 'o', '.o' + a + 'o.', '..1..', '..12.', '..1..'];
  const TUFT = ['..3....', '3.2..3.', '2.2.32.', '.2222..'];
  const TUFT2 = ['.4...', '.3..4', '3.3.3', '2.323', '.222.'];
  const FERN = ['...3...', '.3.2.3.', '3.323.3', '.32323.', '..222..', '...1...'];
  const SHROOM = (a) => ['..ooo..', '.o' + a + 'w' + a + 'o.', 'o' + a + a + a + a + 'wo', 'oooc ooo'.replace(' ', 'c'), '..ccs..', '..ccs..'];
  const XTAL = ['..o....', '.oho...', '.oao.o.', '.oaboho', 'ohaboab', 'oaaboab'];
  const XTAL2 = ['.o.', 'oho', 'oao', 'oab', 'oab'];
  const ROCK = ['.oooo.', 'ohaaao', 'oaaabo'];
  const ROCK2 = ['.oo.', 'ohao', 'oabo'];
  const SKULL = ['.ooooo.', 'obbbbbo', 'bkkbkkb', 'obbkbbo', '.obsbo.', '.oksko.'];
  const BONEG = ['bb....bb', 'sbbbbbbs', 'ss....ss'];
  const DECOR = {
    meadow: { p: 0.4, pal: { r: '#ff5a6a', y: '#ffe060', w: '#ffffff', v: '#c890ff', k: '#ff9ac0', b: '#e83a4a' },
      g: [FLOWER('r'), FLOWER('w'), FLOWER('v'), TULIP('k'), TULIP('y'), TUFT, TUFT2, ['..ooo..', '.o343o.', 'o32b23o', 'o2322b2', '.22222.']] },
    forest: { p: 0.36, pal: { r: '#e8343c', v: '#c870ff', w: '#ffffff', c: '#f0e6d0', s: '#b8a890' }, g: [SHROOM('r'), SHROOM('v'), FERN, FERN, TUFT2, ['.oo.', 'orro', '.cs.']] },
    cave: { p: 0.34, pal: { h: '#ffffff', a: '#7ae0ff', b: '#3a8ad0' }, pal2: { h: '#ffffff', a: '#ff8af0', b: '#a040c0' }, g: [XTAL, XTAL2, XTAL, ['.3.', '343', '.2.']] },
    desert: { p: 0.3, pal: { g: '#3a8a3a', l: '#6ac050', d: '#1c4a24', h: '#fff0c0', a: '#c88a5a', b: '#8a5230', k: '#3e1a1a', s: '#c8b8a0', p: '#ff7a9a' },
      g: [['...lg...', '...lg..l', 'l..lg..g', 'g..lgggg', 'ggglg...', '...lg...', '...lg...'], ['..p...', '.lg...', '.lg.l.', 'llg.g.', 'gggggd', '.lgd..', '.lgd..'], ROCK, ['d..d.', '.d.d.', '.ddd.'], SKULL.map((r) => r.replace(/o/g, 'k'))] },
    castle: { p: 0.16, pal: { h: '#b4acd0', a: '#58506e', b: '#3a3452', s: '#a89a84', k: '#140c1e' }, g: [ROCK2, ROCK, ['.3.3.', '32323']] },
    snow: { p: 0.32, pal: { g: '#1e5a4a', l: '#3a8a6a', w: '#ffffff', s: '#c0d4f4', k: '#1a1a2a', c: '#e83a4a', b: '#5a3a2a', n: '#ff8a2a' },
      g: [['...o...', '..owo..', '..olo..', '.owllo.', '.olggo.', 'owllggo', 'olgggdo'.replace('d', 'g'), '...b...'], ['...o...', '..owo..', '..olo..', '.owllo.', '.olggo.', 'owllggo', 'olggggo', '...b...'],
        ['.ooo.', 'okwko', 'ownwo', 'occco', 'owwwo', 'owwso', 'owsso', '.ooo.'], ['.ooo.', 'owwso', 'osss o'.replace(' ', '')]] },
    beach: { p: 0.3, pal: { a: '#ff9a8a', h: '#ffffff', b: '#e06a6a', y: '#ffd0a0', s: '#ffb060', k: '#6a3a2a', t: '#f07a40' },
      g: [['.oooo.', 'oahaho'.replace(/o/g, 'k'), 'kababk', '.kkkk.'], ['..t..', 'ttstt', '.tst.', 't...t'], ['.kk.', 'kyhk', 'kyyk'], ['2...2', '.2.3.', '.232.']] },
    sky: { p: 0.4, pal: { r: '#ffd0f0', y: '#fff6a0', w: '#ffffff', v: '#a8e8ff', k: '#ffb0d8' }, g: [FLOWER('r'), FLOWER('v'), FLOWER('w'), TULIP('k'), TUFT, TUFT2] },
    factory: { p: 0.2, pal: { a: '#8aa0b8', b: '#56687e', k: '#0c0e18', y: '#ffc020', r: '#ff6a3a' }, g: [['.kk.', 'kabk', 'kbbk'], ['.k..', 'kak.', 'kbkk', 'kbbk'], ['kyk', 'kyk', 'kkk']] },
    lava: { p: 0.28, pal: { b: '#d8d0c0', s: '#a89a90', k: '#12060a', r: '#ff8a2a', y: '#ffd060', a: '#3e2430', h: '#7a6274' }, g: [SKULL.map((r) => r.replace(/o/g, 'k')), BONEG, ['.kk.', 'khak', 'kaak'], ['.y.', 'yry', 'krk']] },
    underground: { p: 0.2, pal: { c: '#f0e6d0', s: '#b8a890', a: '#8e7e96', b: '#64546a', h: '#c0b6d6' }, g: [['.ooo.', 'ocsso', '.oco.', '..c..'], ROCK2, ROCK] },
    jungle: { p: 0.5, pal: { r: '#ff4a6a', y: '#ffe060', k: '#ff9a3a', w: '#ffffff', p: '#e040c0', d: '#0c3324' },
      g: [['..33.....33.', '.3443...3443', '.3423...3243', '..323...323.', '...32.o.23..', '.33.2.3.2.33', '3443.232.3443', '.3422222243.', '..3222222 3.'.replace(' ', '2')],
        ['.o.o.o.', 'oroyoro', 'orryrro', '.orrro.', '..o1o..', '...1...', '..21...', '...1...'], ['...k....', '..kky...', '.kky.3..', '..1.33..', '..1.3...', '.21.2...', '..122...', '..1.....'],
        FERN, ['3.....3', '.3.4.3.', '.2.3.2.', '..232..', '..222..'], ['..o..', '.opo.', 'opwpo', '.opo.', '..1..', '.12..']] },
    swamp: { p: 0.6, pal: { b: '#5a3a22', k: '#3a2416', l: '#8a6a3a', r: '#c8d070', w: '#e8e0c0', s: '#a8a080', v: '#8a5ac0' },
      g: [['.k...', '.b...', '.b..k', '.b..b', '.3..b', '.2..3', '.2.32', '32.2.', '.2.2.'], ['..k.', '..b.', '3.b.', '2.2.', '2.2.', '.22.'], ['.k...', '.b...', '.b..k', '.b..b', '.3..b', '.2..3', '.2.32', '32.2.', '.2.2.'], ['..k.', '..b.', '3.b.', '2.2.', '2.2.', '.22.'], ['3...3..', '.2.3..3', '.2.2.2.', '.2.2.2.', '..222..'],
        ['.ooo.', 'owsso', '.ovo.', '..w..'], ['..4..', '.4.3.', '3.2.3', '.222.']] },
    temple: { p: 0.34, pal: { a: '#5a7c92', b: '#3c5670', h: '#8cb6be', k: '#0e1626', r: '#ff7a8a', y: '#ffd060', c: '#e8a05a', d: '#a8642e' },
      g: [['.kkkk.', 'khaaak', 'kaabbk', '.kabk.', '.khak.', 'kaabbk'], ['3...3', '.3.3.', '.2.2.3', '.2.23.', '..22..'], ['.r.r.', 'r.r.r', '.rrr.', '..r..', '..r..'], ['.kccck.', 'kcdddck', '.kcdck.', '.kcck..'.slice(0, 7), 'kcdddck', '.kkkkk.'], ROCK.map((r) => r)] },
    falls: { p: 0.5, pal: { w: '#ffffff', b: '#a4cce4', y: '#ffe060', r: '#ff8ab0', h: '#a4cce4', a: '#6684b0', k: '#141a30' },
      g: [['4.....4', '.3.4.3.', '3.3.3.3', '.32323.', '..232..', '..222..'], FERN, ['..3..', '.3.3.', '3.2.3', '.323.', '..2..', '..1..'], FLOWER('w'), FLOWER('r'), ['.kkk.', 'khaak', 'kaa3k'.replace('3', 'a')], TUFT2] },
    canopy: { p: 0.46, pal: { r: '#e83a4a', k: '#7a1e2a', b: '#8c5c34', d: '#48281a', y: '#ffe060', w: '#ffffff', n: '#c8862e' },
      g: [['..o33o..', '.o3443o.', 'o342343o', 'o23r232o', '.o2222o.'], ['.3.', '343', '.2.', '.1.'], ['..3...3', '.343.343'.slice(0, 7), '..2.3.2', '..1.2.1', '...121.'], ['.dd.', 'dnnd', 'dnbd', '.dd.'], FLOWER('y'), ['4...', '34..', '.34.', '.23.', '..2.']] },
    pumpkin: { p: 0.44, pal: { p: '#f08a1e', q: '#c8581a', l: '#ffc050', g: '#4a7a2a', k: '#2a1420', y: '#ffe060', r: '#e83a2a', b: '#7a5a2a', c: '#c8a850' },
      g: [['...gg...', '.kkgkkk.', 'kplpqpqk', 'kplpqpqk', 'kppqpqqk', '.kkkkkk.'], ['.kgk.', 'kplqk', 'kpqqk', '.kkk.'], ['...gg...', '.kkgkkk.', 'kplpqpqk', 'kplpqpqk', 'kppqpqqk', '.kkkkkk.'], ['....g....', '.kkkgkkk.', 'kplppqpqk', 'kpypppypk', 'kplpypqqk', 'kpyyyyyqk', '.kkkkkkk.'], ['.kgk.', 'kplqk', 'kpqqk', '.kkk.'],
        ['..c..', '.cb..', '.b.c.', '.bcb.', 'cb.b.', '.b.b.', '.bbb.'], ['r..', 'ry.', '.rr'], ['.y.', 'yry', '.b.']] },
    graveyard: { p: 0.4, pal: { a: '#6a7084', b: '#4a4e60', h: '#a0a6b8', k: '#0e0c18', s: '#a89a84', w: '#e8e0c8', g: '#425a4c' },
      g: [['.kkkk.', 'khaaak', 'kaakak', 'kakkkk'.replace('kkkk', 'kkak'), 'kaakbk', 'kaabbk', 'kaabbk', 'kabbbk'], ['..kk..', '.khak.', 'kkhakk', 'khaabk', 'kkabkk', '.kabk.', '.kabk.', '.kabk.'], ['.kkkkk.', 'khaaaak', 'kaabbbk', '.kabbk.'],
        SKULL.map((r) => r.replace(/o/g, 'k').replace(/b/g, 'w')), ['3..3.', '.3.2.', '.2.2.', '.222.'], ['ww....ww', 'swwwwwws', 'ss....ss']] },
    manor: { p: 0.16, pal: { w: '#f0e6d0', s: '#c8b8a0', y: '#ffd060', r: '#ff8a2a', k: '#1a0c10', b: '#7a2a3a', c: '#3a6a8a', g: '#c8a050' },
      g: [['.y.', 'yry', '.w.', '.w.', '.s.', 'ggg'], ['kkkkkk', 'kbbbbk', 'kcccck', 'kggggk'], ['.kgk.', 'kgygk', '.kgk.', 'kgggk']] },
    clock: { p: 0.24, pal: { a: '#c8922a', h: '#fff4b0', b: '#8a5a14', k: '#2a160c', r: '#e83a2a', s: '#8494aa' },
      g: [['.k.k.k.', 'kakakak', '.kahak.', 'kkakakk'.replace('kkakakk', 'kahkhak'), '.kabak.', 'kakakak', '.k.k.k.'], ['.kk.', 'khak', 'kabk', '.kk.'], ['r...', 'kk..', '.kk.', '.kak', 'kabk'], ['.kk.', 'ksk.', 'ksk.', 'kabk']] },
    opera: { p: 0.24, pal: { r: '#e83a4a', d: '#8a1424', g: '#4a7a2a', y: '#ffe88a', a: '#d8a838', k: '#2a0a14', w: '#ffffff' },
      g: [['.kkk.', 'krdrk', 'kdrdk', '.kgk.', '..g..', '.gg..', '..g..'], ['.kwk.', 'kwywk', 'kaaak', '.kak.', 'kaaak'], ['.y.', 'kak', 'kak']] },
    gumdrop: { p: 0.5, pal: { r: '#ff5a7a', d: '#c82a52', l: '#ffb0c0', g: '#5ae08a', e: '#2aa05a', f: '#b0ffc8', y: '#ffe050', z: '#d8a020', w: '#ffffff', k: '#7a1e4a', b: '#5ad0ff', c: '#2a90d0', s: '#f0e6d0' },
      g: [['.kkkk.', 'krlrrk', 'krwrdk', 'krrrdk', 'kkkkkk'], ['.kkkk.', 'kgfggk', 'kgwgek', 'kgggek', 'kkkkkk'], ['.kkkk.', 'kbwbbk', 'kbbbck', 'kkkkkk'], ['.kkkk.', 'krwwrk', 'kwrrwk', 'kwrwwk', 'krwwrk', '.kkkk.', '..ss..', '..ss..', '..ss..', '..ss..'],
        ['.kkkk.', 'kyywyk', 'kywyzk', 'kyyzzk', '.kkkk.', '..ss..', '..ss..', '..ss..'], ['k.kkk.k', 'kkywykk', 'kkyyzkk', 'k.kkk.k']] },
    choco: { p: 0.44, pal: { r: '#e82a3a', d: '#9a1424', w: '#ffffff', g: '#3aa04a', l: '#8ae06a', k: '#1e0a08', c: '#6e3418', h: '#9a5428', s: '#fff0d0', p: '#ff7a9a', q: '#d84a6a' },
      g: [['....g.', '...g..', '..g...', '.krk..', 'krwrk.', 'krrdk.', '.kkk..'], ['..lg..', '.kgkk.', 'krwrpk'.replace('p', 'r'), 'krsrdk', 'krrsdk', '.krdk.', '..kk..'], ['.kk.', 'khck', 'kcck'], ['.kkkk.', 'kshssk', 'khcchk'.replace(/h/g, 's'), 'kcccck', '.kkkk.'], ['..l.', '.lg.', 'lgg.', '.g..']] },
    toybox: { p: 0.36, pal: { r: '#e03a44', d: '#a01e2e', b: '#3a8ae0', c: '#1e5aa8', y: '#f0c030', w: '#ffffff', k: '#2a1a3a', g: '#3ab85a', n: '#c08a44', m: '#8a5a2a', s: '#c0c8d8' },
      g: [['.kkkk.', 'krwrrk', 'kwrrbk'.replace('b', 'd'), 'kbbwbk', 'kcbbck', '.kkkk.'], ['..kk..', '.krrk.', '.kkkk.', 'knnnnk', 'knkknk', 'knnnnk', 'kmkkmk'], ['.s...s.', '..s.s..', 'ssskss s'.replace(' ', ''), '..s.s..', '.s...s.'], ['.kkk.', 'kywyk', 'kyyyk', '.kkk.'],
        ['.kk.', 'kgwk', 'kggk', '.kk.']] },
    carnival: { p: 0.4, pal: { r: '#e83a44', w: '#fff4e0', b: '#2aa0a8', y: '#ffd040', k: '#3a0a1a', n: '#a85a38', p: '#ff8ac0', s: '#c8c0d0' },
      g: [['.kkk.', 'krwrk', 'krrrk', 'krrrk', '.krk.', '..s..', '..s..', '..s..', '..s..', '..s..'], ['.kkk.', 'kbwbk', 'kbbbk', 'kbbbk', '.kbk.', '..s..', '..s..', '..s..'], ['.kkk.', 'kywyk', 'kyyyk', '.kyk.', '..s..', '..s..', '..s..', '..s..', '..s..', '..s..', '..s..'],
        ['n....', 'nrr..', 'nrrrr', 'nrr..', 'n....', 'n....', 'n....', 'n....'], ['n....', 'nbb..', 'nbbbb', 'nbb..', 'n....', 'n....', 'n....'], ['.y.', 'yyy', '.k.']] },
    bigtop: { p: 0.34, pal: { r: '#e83a44', w: '#fff4e0', b: '#3e3e9a', y: '#ffd040', z: '#b8860e', k: '#2a0a2a', l: '#6464cc' },
      g: [['.kkkk.', 'krwrbk', 'kwrbbk'.replace('w', 'r'), 'kyyyyk', 'kblbrk'.replace('r', 'b'), '.kkkk.'], ['.kk.', 'kwwk', '.kk.', '.rk.', 'krrk', 'krrk', 'kwwk'], ['..y..', '.yyy.', 'yyyyy', '.yzy.', 'yz.zy'], ['.kkkkk.', 'krwrwrk', 'kyyyyyk', '.kbbbk.', 'kbblbbk'.slice(0, 7)]] },
    moon: { p: 0.34, pal: { h: '#ded8f4', a: '#8a84a8', b: '#5c567e', k: '#1a1630', r: '#e83a4a', w: '#ffffff', s: '#9aaac0', c: '#7ae0ff' },
      g: [ROCK.map((r) => r.replace(/o/g, 'k')), ROCK2.map((r) => r.replace(/o/g, 'k')), ['.kkkkkk.', 'khhhhhak', 'kbbbbbbk'], ['srr.', 'srrr', 'srr.', 's...', 's...', 's...', 's...'], ['.k.', 'kwk', 'kck', 'kck']] },
    comet: { p: 0.4, pal: { h: '#ffffff', a: '#a0f0ff', b: '#3ab4e0', o2: '#0a1430' }, g: [XTAL, XTAL2, XTAL, ['.o.o.', 'ohoao', 'oaoab'], ['.4.', '434', '.3.']] },
    station: { p: 0.22, pal: { w: '#e0e8f0', s: '#8496aa', k: '#1a2434', t: '#28c0b8', l: '#a0fff4', r: '#ff8a3a', y: '#ffd040' },
      g: [['..t..', '.ktk.', '..s..', '..s..', '..s..', '.ksk.', 'kwwsk'], ['.kkkk.', 'kwwwsk', 'ktlrsk', 'kwwssk'], ['.kk.', 'kltk', 'kwsk'], ['.r.', 'kyk', 'kyk', 'kkk']] },
    nebula: { p: 0.5, pal: { p: '#ff6ad0', q: '#b030a0', h: '#ffffff', a: '#38e0d0', b: '#127a7a', v: '#b07ae0', u: '#703ea4', y: '#fff08a' },
      g: [['.ooo.', 'ophpo', 'opppo'.replace('ppp', 'pqp'), '.oqo.', '..2..', '..2..', '.32..', '..2..'], ['..o..', '.oyo.', 'oyhyo', '.oyo.', '..3..', '.3...', '.2...', '..2..'], XTAL, ['4...4', '3.4.3', '.3.3.', '.2.2.', '..2..'],
        ['.33..', '3..3.', '3.3..', '.3..3', '..22.', '..2..'], XTAL2, ['.ooo.', 'ovhvo', 'ovuvo'.replace('vuv', 'vvu'), '.o2o.', '..2..']] },
    mothership: { p: 0.22, pal: { g: '#30e060', l: '#c0ffc0', d: '#1e9a40', k: '#04080a', a: '#304046', h: '#4c5c62' },
      g: [['.kkk.', 'kglgk', 'kgggk'.replace('ggg', 'gdg'), '.kak.', 'kahak'.replace('h', 'a')], ['..l..', '..k..', '..k..', '.kak.', 'kahak'], ['.kkkk.', 'khglak', 'kaaaak'], ['.k.', 'kgk', 'kdk']] },
    coral: { p: 0.56, pal: { p: '#ff7a9a', q: '#c83a6a', r: '#ffc0c8', n: '#f08030', m: '#b85014', y: '#ffe07a', t: '#30b8b0', u: '#1e7a7a', w: '#ffffff', k: '#3a1030', v: '#a05ad8', x: '#d8a4ff', g: '#3aa468', e: '#84dc8c' },
      g: [['.p...p.', 'pq.p.qp'.replace('qp', 'pq'), '.p.p.p.', '.pqpqp.'.replace('qpq', 'ppq'), '..ppq..', '..pq...', '..pq...'], ['n..n..n', 'n.nm.n.'.replace('nm', 'ny'), '.nn.nm.', '..nnm..', '..nm...', '..nm...'], ['.x.x.x.', 'xvxvxvx', '.vvvvv.', '.kvvvk.', '..kkk..'],
        ['..t..', 'ttwtt', '.ttt.', 't.u.t'.replace('u', '.')], ['e...', 'g.e.', 'g.g.', '.gg.', '.g..', '.g..', '.g..'], ['.kkkk.', 'ktwttk', 'ktutuk', '.kkkk.'], ['.y.y.', 'yyyyy'.replace('yyyyy', 'ynyny'), '.nnn.', '..n..'], ['..p..', 'ppwpp'.replace(/p/g, 'n'), '.nnn.', 'n...n']] },
    wreck: { p: 0.4, pal: { w: '#e8e0d0', s: '#a89a94', k: '#16121a', g: '#3a8a62', e: '#8ad890', b: '#6a583c', n: '#90805c', t: '#4a9ac0', l: '#a8d8f0', r: '#8a4a2a', c: '#c0a070' },
      g: [['.w.w..', 'wswsw.'.replace('wsw', 'sws'), '.wssww', 'wsswss'], ['e...', 'g.e.', 'g.g.', '.gg.', '.g..', '.g..'], ['.kk.', '.cc.', 'ktlk', 'ktlk', 'kttk', '.kk.'], ['k....k', 'kr..rk'.replace(/r/g, 'n'), 'knbbnk', '.kkkk.'].slice(1), ['..e.e', 'e.g.g', 'g.g.g'.replace('g.g.g', 'g.ggg'), '.ggg.']] },
    storm: { p: 0.4, pal: { h: '#6a769c', a: '#3e466a', b: '#2a304e', k: '#0a0c1a', p: '#b08ad8', q: '#6a4a9a', w: '#e8f0ff' },
      g: [['....4', '..43.', '.43.4', '.3.43', '2.23.', '222..'], ['...3', '.33.', '.2.3', '22..'], ROCK.map((r) => r.replace(/o/g, 'k')), ROCK2.map((r) => r.replace(/o/g, 'k')), ['.p.p.', 'pqpqp'.replace('qpq', 'pwp'), '.qqq.', '..2..', '.32..', '..2..']] },
    ruins: { p: 0.38, pal: { h: '#ffffff', a: '#e6deee', b: '#c2b8d2', c: '#9a8eb0', k: '#342a48', y: '#f0c040', g: '#2a7a32', l: '#5cc046', e: '#9be466', r: '#ff8ab0' },
      g: [['kkkkkkkk', 'khaaabck'.replace('kh', 'kh'), '.khabck.', '.khabck.', '.khabck.', 'khaaabck', 'kkkkkkkk'].slice(0, 6), ['.kkkkkk.', 'khaabbck', '.kkkkkk.', '..khbk..'.replace('hb', 'ab'), '.khabck.'], ['e...e', '.l.l.', '.g.le', '.glg.', '..g..'], ['.kkkk.', 'kyaayk'.replace('aa', 'ab'), '.kabk.', '.kyyk.', 'kaabck'.slice(0, 6), 'kkkkkk'], ['l..', 'el.', '.gl', '.g.'], ['..k..', '.kak.', 'kaabk']] },
    lair: { p: 0.46, pal: { a: '#50f0e0', b: '#10a0b0', h: '#ffffff', p: '#f060e0', q: '#a030a0', k: '#04101c', d: '#0a5a7a', y: '#e8ff8a' },
      g: [['.h..', 'hah.', '.h..', '.d..', '.d..', 'd...', 'd...', '.d..'], ['p.p.p', 'pqpqp'.replace('qpq', 'php'), '.qqq.', '.kqk.'], ['.a.a.', 'ab.ba'.replace('b.b', 'bab'), '.bbb.'.replace('bbb', 'bdb'), '..d..'], XTAL2, ['..y.', '.yhy', '..y.', '..d.', '.d..', '.d..'], ['a.a', 'bab', 'dbd', 'ddd']] },
    ashen: { p: 0.36, pal: { a: '#483836', b: '#201818', h: '#7e747a', k: '#0c080a', r: '#ff7a2a', y: '#ffd060', s: '#9a9098', w: '#c4bcc0' },
      g: [['k....k.', '.k..k..', '.k.k..k', '..kk.k.', '..kkk..', '..kk...', '..kk...'], ['.k.k.', 'khkak', 'kabbk'.replace('abb', 'aba'), 'karbk', 'kabyk'.replace('y', 'b')], ['.y.', 'yry', 'krk'], ROCK2.map((r) => r.replace(/o/g, 'k')), ['..k', 'k.k', '.kk', '.k.', '.k.'], ['.sws.', 'swwss']] },
    bone: { p: 0.46, pal: { b: '#f4ecd8', s: '#a89a84', k: '#2a1e2a', w: '#ffffff', r: '#e83a2a' },
      g: [SKULL.map((r) => r.replace(/o/g, 'k')), ['.kkkkk.', 'kbbbbbk', 'brkbrkb'.replace(/rk/g, 'kk'), 'kbbkbbk', '.kbsbk.', '.kkskk.'.replace('kkskk', 'ksksk'), 'bb...bb'.replace(/b/g, 's')], ['.bb....', 'b..b...', '....b..', '....sb.', '.....b.', '.....s.', '.....b.', '.....s.'], ['b...b...b', 'b...b...b', 's..bs..bs'.replace(/bs/g, '.s'), 'sb.sb.sb.'.replace(/sb/g, 's.')].slice(0, 3).concat(['.sbbsbbs.']), BONEG, ['.b.', 'bsb', '.b.', '.s.', 'bsb']] },
    obsidian: { p: 0.4, pal: { h: '#ffffff', a: '#7a4ad0', b: '#2e2250', o2: '#06040c' }, g: [XTAL, XTAL2, ['....o..', '...oho.', '.o.oao.', 'ohooabo', 'oaboabo', 'oaboabo'], ['.o.', 'oho', 'oab']] },
    echo: { p: 0.42, pal: { h: '#ffffff', a: '#c0acff', b: '#6248c0', y: '#fff0a0' }, g: [XTAL, XTAL2, ['..o..', '.oho.', 'ohaao', 'oaabo', '.obo.', '..o..', '.....', '..4..'], ['.o.o.', 'ohoao', 'oaoab'], ['.4.', '4h4', '.4.']] },
    throne: { p: 0.24, pal: { y: '#f4c030', z: '#8a6414', w: '#fff08a', r: '#ff7a2a', f: '#ffd060', k: '#06040a', c: '#e8e0c8', s: '#a89a84', d: '#b81426' },
      g: [['.f...f.', 'frf.frf'.replace(/r/g, 'r'), '.c.f.c.', '.c.r.c.'.replace('r', 'f'), '.y.c.y.', '.yyyyy.', '...y...', '...y...', '..zyz..', '.kyyyk.'], ['.f.', 'frf', 'kyk', 'kyk'.replace('y', 'z'), '.y.', 'kyk'], SKULL.map((r) => r.replace(/o/g, 'k').replace(/b/g, 'c')), ['kykyk', 'kyyyk', 'kdddk', '.kzk.', 'kyyyk'.replace('yyy', 'zyz')]] },
  };
  const decorPalCache = {};
  function decorPal(th, D, alt) {
    const key = th.decor + (alt ? '2' : '');
    if (decorPalCache[key]) return decorPalCache[key];
    const C1 = th.capPal;
    return (decorPalCache[key] = Object.assign({ o: C1[0], 1: C1[1], 2: C1[2], 3: C1[3], 4: C1[4] }, D.pal, alt ? D.pal2 : null));
  }
  function paintDecor(B, room, tx, ty, th) {
    const X0 = tx * TS, Y0 = ty * TS; // tile is the empty tile above a capped surface
    const r = H(tx, ty, 41), r2 = H(tx, ty, 42), r3 = H(tx, ty, 45);
    const C1 = th.capPal, o = th.capOpt || {};
    // the cap's own fringe above the surface line
    if (th.cap === 'grass') {
      if (o.sparse) { for (let px = 0; px < 16; px++) if (H(X0 + px, ty, 43) < 0.2) { const len = 1 + Math.floor(H(X0 + px, ty, 44) * 3); for (let k = 1; k <= len; k++) put(B, X0 + px, Y0 + 16 - k, k === len ? C1[3] : C1[2]); } }
      else for (let px = 0; px < 16; px++) { // blades grouped into little tufts
        const wx = X0 + px, ci = Math.floor(wx / 5), cxp = ci * 5 + 1 + Math.floor(H(ci, ty, 43) * 3), hh = 1 + Math.floor(H(ci, ty, 44) * (3.4 + (o.long || 0)));
        const len = Math.max(0, hh - Math.abs(wx - cxp) * 2 + (H(wx, ty, 46) < 0.3 ? 1 : 0));
        if (len <= 0) continue;
        for (let k = 1; k <= len; k++) put(B, X0 + px + (o.lean ? (k - 1) >> 1 : 0), Y0 + 16 - k, k === len ? (H(wx, ty, 47) < 0.4 ? C1[4] : C1[3]) : k === 1 ? C1[2] : C1[3]);
        put(B, X0 + px + (o.lean ? len >> 1 : 0), Y0 + 16 - len - 1, C1[0]);
      }
    } else if (th.cap === 'snow') {
      const amp = o.thin ? 1 : 1.6;
      for (let px = 0; px < 16; px++) {
        const hh = Math.max(0, Math.round(amp * 0.9 + Math.sin((X0 + px) * 0.45 + H(tx, ty, 44) * 6) * amp));
        for (let k = 1; k <= hh; k++) put(B, X0 + px, Y0 + 16 - k, C1[3]);
        put(B, X0 + px, Y0 + 15 - hh, C1[0]);
      }
    } else if (th.cap === 'moss') {
      for (let px = 0; px < 16; px++) if (H(X0 + px, ty, 43) < 0.18) { put(B, X0 + px, Y0 + 15, C1[3]); put(B, X0 + px, Y0 + 14, C1[4]); }
    } else if (th.cap === 'leafy') {
      for (let px = 0; px < 16; px++) { // rounded leaf clumps
        const wx = X0 + px, l = mod(wx + 2, 6), hh = [0, 1, 2, 2, 1, 0][l] + (H(Math.floor((wx + 2) / 6), ty, 44) < 0.5 ? 1 : 0);
        for (let k = 1; k <= hh; k++) put(B, wx, Y0 + 16 - k, k === hh ? C1[4] : C1[3]);
        put(B, wx, Y0 + 15 - hh, C1[0]);
      }
    } else if (th.cap === 'polyp') {
      for (let px = 0; px < 16; px++) { // little domes, coloured like the polyp under them
        const wx = X0 + px, ci = Math.floor(wx / 5), lx = wx - ci * 5, R = th.polyp[Math.floor(H(ci, ty + 1, 27) * th.polyp.length)];
        const hh = (lx === 0 || lx === 4 ? 0 : lx === 2 ? 2 : 1) + (H(ci, ty, 44) < 0.4 ? 1 : 0);
        if (lx === 0 || lx === 4) { if (hh) put(B, wx, Y0 + 15, R[0]); put(B, wx, Y0 + 15 - hh, C1[0]); continue; }
        for (let k = 1; k <= hh; k++) put(B, wx, Y0 + 16 - k, k === hh ? R[1] : R[0]);
        put(B, wx, Y0 + 15 - hh, C1[0]);
      }
    } else if (th.cap === 'shard') {
      for (let px = 0; px < 16; px++) { const wx = X0 + px; if (H(wx, ty, 43) < 0.1) { put(B, wx, Y0 + 15, C1[3]); put(B, wx, Y0 + 14, C1[4]); put(B, wx + 1, Y0 + 15, C1[1]); } }
    } else if (th.cap === 'bones') {
      for (let px = 0; px < 16; px++) { const lx = mod(X0 + px + (ty + 1) * 5, 14); if ((lx === 1 || lx === 11) && H(X0 + px, ty, 43) < 0.5) { put(B, X0 + px, Y0 + 15, C1[3]); put(B, X0 + px, Y0 + 14, C1[0]); } }
    }
    const D = DECOR[th.decor];
    if (!D || r >= D.p) return;
    const g = D.g[Math.floor(r2 * D.g.length)];
    let gw = 0; for (const row of g) gw = Math.max(gw, row.length);
    if (gw > 14) return;
    glyph(B, X0 + 1 + Math.floor(r3 * (15 - gw)), Y0 + 15, g, decorPal(th, D, D.pal2 && r3 < 0.5));
  }

  // hanging decoration under overhangs (roots, icicles, stalactites, vines, crystals)
  function paintUnder(B, tx, ty, th) {
    const X0 = tx * TS, Y0 = ty * TS; // ty = empty tile below a solid bottom edge
    const kind = th.under || (th.body === 'ice' ? 'icicle' : th.decor === 'cave' ? 'stalactite' : th.body === 'soil' ? 'roots' : 'none');
    if (kind === 'none') return;
    const P = th.bodyPal, V = th.vine;
    if (kind === 'bunting') { // a sagging string of pennants
      const F = [['#6a0a1a', '#e83a44', '#ff8a8a'], ['#0a3a4a', '#2aa0a8', '#8af0e8'], ['#6a4a08', '#ffd040', '#fff4a0'], ['#6a5a5a', '#f4ece0', '#ffffff']];
      const sagAt = (x) => 1 + Math.round(Math.sin((mod(x, 48) / 48) * Math.PI) * 3);
      for (let px = 0; px < 16; px++) put(B, X0 + px, Y0 + sagAt(X0 + px), '#3a2408');
      for (let px = 0; px < 16; px++) {
        const wx = X0 + px, fi = Math.floor(wx / 6), m = mod(wx, 6); if (m > 4) continue;
        const R = F[mod(fi, 4)], y0 = Y0 + sagAt(fi * 6 + 2);
        for (let k = 1; k <= 4; k++) { const lo = k <= 2 ? 0 : k - 2, hi = 4 - lo; if (m < lo || m > hi) continue; put(B, wx, y0 + k, m === lo || m === hi || k === 4 ? R[0] : k === 1 ? R[2] : R[1]); }
      }
      return;
    }
    for (let px = 2; px < 14; px++) {
      const h = H(X0 + px, ty, 51), len = 2 + Math.floor(H(X0 + px, ty, 52) * 6);
      if (kind === 'icicle') {
        if (h < 0.18) { for (let k = 0; k < len; k++) put(B, X0 + px, Y0 + k, k < len - 1 ? P[4] : '#ffffff'); for (let k = 0; k < len - 2; k++) put(B, X0 + px + 1, Y0 + k, P[3]); }
      } else if (kind === 'stalactite') {
        if (h < 0.12) for (let k = 0; k < len; k++) { put(B, X0 + px, Y0 + k, P[2]); if (k < len - 2) { put(B, X0 + px + 1, Y0 + k, P[1]); if (k < len - 4) put(B, X0 + px - 1, Y0 + k, P[3]); } }
      } else if (kind === 'roots') {
        if (h < 0.1) for (let k = 0; k < len; k++) put(B, X0 + px + (k > 3 ? 1 : 0), Y0 + k, P[1]);
      } else if (kind === 'vines') {
        if (h < 0.13) { const U = th.underPal || V, L = len + 3; for (let k = 0; k < L; k++) { const x = X0 + px + (Math.sin((Y0 + k) * 0.6 + px) > 0.3 ? 1 : 0); put(B, x, Y0 + k, k === L - 1 ? U[3] : U[2]); if (k % 3 === 1) put(B, x + (k % 2 ? 1 : -1), Y0 + k, U[3]); if (k % 3 === 1) put(B, x + (k % 2 ? 1 : -1), Y0 + k + 1, U[1]); } }
      } else if (kind === 'crystal') {
        if (h < 0.1) { const c1 = h < 0.05 ? P[4] : P[5]; for (let k = 0; k < len; k++) { put(B, X0 + px, Y0 + k, k === len - 1 ? '#ffffff' : c1); if (k < len - 2) { put(B, X0 + px + 1, Y0 + k, mix(c1, P[0], 0.5)); put(B, X0 + px - 1, Y0 + k, k < len - 4 ? mix(c1, '#ffffff', 0.5) : null); } } }
      }
    }
  }

  // ---------------- hard blocks ----------------
  // shared 16x16 bevel: outline, lit top/left, shaded bottom/right; undefined inside
  function bevel(P, px, py) {
    if (px === 0 || py === 0 || px === 15 || py === 15) return P[0];
    if ((px === 1 && py === 14) || (px === 14 && py === 1)) return P[2];
    if (px === 1 || py === 1) return P[3];
    if (px === 14 || py === 14) return P[1];
    return undefined;
  }
  // 2x2 rivet with its top-left corner at (cx, cy)
  const rivet = (P, px, py, cx, cy) => (px === cx && py === cy ? P[3] : px === cx + 1 && py === cy + 1 ? P[0] : (px === cx + 1 && py === cy) || (px === cx && py === cy + 1) ? P[1] : undefined);
  const HARD = {
    // riveted stone block with a soft inner bevel
    '': (P, px, py, k) => {
      let c = bevel(P, px, py); if (c) return c;
      for (const [cx, cy] of [[3, 3], [11, 3], [3, 11], [11, 11]]) { c = rivet(P, px, py, cx, cy); if (c) return c; }
      if ((px === 2 && py < 13) || (py === 2 && px < 13)) return mix(P[3], P[2], 0.5);
      if (px === 13 || py === 13) return mix(P[1], P[2], 0.45);
      if (px + py > 20 && H(px, py, k) < 0.1) return mix(P[1], P[2], 0.45);
      return P[2];
    },
    // riveted metal plate with a hatched centre
    stud: (P, px, py) => {
      let c = bevel(P, px, py); if (c) return c;
      for (const [cx, cy] of [[3, 3], [11, 3], [3, 11], [11, 11]]) { c = rivet(P, px, py, cx, cy); if (c) return c; }
      if (px > 4 && px < 11 && py > 4 && py < 11) { if (px === 5 || py === 5) return P[1]; if (px === 10 || py === 10) return P[3]; return mod(px + py, 3) === 0 ? P[1] : P[2]; }
      if (px + py === 8 || px + py === 22) return mix(P[3], P[2], 0.5);
      return P[2];
    },
    // chiselled stone block: chipped corners, a hairline crack on some blocks
    stone: (P, px, py, k) => {
      if ((px <= 1 && py <= 1) || (px >= 14 && py >= 14 && H(k, 1, 3) < 0.5)) return px + py === 0 || px + py === 28 ? null : P[0];
      let c = bevel(P, px, py); if (c) return c;
      if (py === 13 || px === 13) return mix(P[1], P[2], 0.5);
      if (H(k, 2, 3) < 0.45) { const cy = 4 + Math.floor(H(k, 3, 3) * 6); if (Math.abs(py - cy - ((px * 3) >> 3)) < 0.5 && px > 4 && px < 12) return P[1]; }
      const v = lowf(px + k * 37, py, 5, 6);
      if (v > 0.66 && ((px + py) & 1)) return P[3];
      if (v < 0.3 && ((px + py) & 1)) return mix(P[1], P[2], 0.5);
      return P[2];
    },
    // wooden crate with a cross brace
    crate: (P, px, py) => {
      let c = bevel(P, px, py); if (c) return c;
      if (px <= 3 || py <= 3 || px >= 12 || py >= 12) { // frame boards
        if ((px === 3 && py > 2 && py < 13) || (py === 3 && px > 2 && px < 13)) return P[1];
        if ((px === 12 || py === 12) && px > 2 && py > 2) return P[0];
        if ((px === 2 || px === 13) && (py === 2 || py === 13)) return P[0]; // nails
        return P[2];
      }
      const d = px - py, e = px + py - 15;
      if (Math.abs(d) <= 1) return d === -1 ? P[3] : d === 1 ? P[1] : P[2];
      if (mod(py, 3) === 0) return P[1];
      return mix(P[2], P[1], 0.35);
    },
    // solid wooden toy block (terrain): muted face, a dark seam, an engraved letter, no highlight
    toy: (P, px, py, k, th) => {
      if (px === 0 || py === 0 || px === 15 || py === 15) return P[0];
      const R = th.toy ? th.toy[Math.floor(H(k, 4, 47) * th.toy.length)] : [P[1], P[2], P[3]];
      if (px === 14 || py === 14) return R[0];
      const g = TOYL[Math.floor(H(k, 5, 48) * TOYL.length)], gx = px - 5, gy = py - 5;
      if (gx >= 0 && gy >= 0 && gx < 5 && gy < 5 && g[gy][gx] === '#') return mix(R[0], R[1], 0.25);
      return R[1];
    },
    // gilded block set with a cut gem
    gem: (P, px, py, k, th) => {
      let c = bevel(P, px, py); if (c) return c;
      const G = th.gemPal || ['#2a0a14', '#8e1230', '#e8343c', '#ff9a8a'];
      if (px === 2 || py === 2) return px === 13 || py === 13 ? P[1] : mix(P[3], P[2], 0.5);
      if (px === 13 || py === 13) return P[1];
      const d = Math.abs(px - 7.5) + Math.abs(py - 7.5);
      if (d < 4) { if (d > 3) return G[0]; if (px < 8 && py < 8) return d < 1.5 ? '#ffffff' : G[3]; return px >= 8 && py >= 8 ? G[1] : G[2]; }
      if (d < 5) return P[1];
      if ((px === 4 || px === 11) && (py === 4 || py === 11)) return P[3];
      return P[2];
    },
    // lollipop swirl
    swirl: (P, px, py) => {
      if ((px <= 1 || px >= 14) && (py <= 1 || py >= 14) && (px + py === 0 || px + py === 1 || px + py === 29 || px + py === 30 || (px === 0 && py === 15) || (px === 15 && py === 0) || (px === 1 && py === 15) || (px === 0 && py === 14) || (px === 14 && py === 0) || (px === 15 && py === 1))) return (px + py === 1 || px + py === 29 || (px === 1 && py === 15) || (px === 0 && py === 14) || (px === 14 && py === 0) || (px === 15 && py === 1)) ? P[0] : null;
      let c = bevel(P, px, py); if (c) return c;
      const dx = px - 7.5, dy = py - 7.5, r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
      const s = mod(a / (Math.PI * 2) * 2 + r * 0.32, 1);
      let col = s < 0.5 ? P[2] : '#ffffff';
      if (s >= 0.5 && s < 0.6) col = mix(P[2], '#ffffff', 0.5);
      if (dx + dy < -6) col = s < 0.5 ? P[3] : '#ffffff';
      if (dx + dy > 6) col = s < 0.5 ? P[1] : mix('#ffffff', P[2], 0.3);
      return col;
    },
    // chocolate square: 2x2 raised segments
    choc: (P, px, py) => {
      let c = bevel(P, px, py); if (c) return c;
      const lx = (px - 2) & 7, ly = (py - 2) & 7;
      if (px < 2 || py < 2 || px > 13 || py > 13) return P[2];
      if (lx === 6 || ly === 6) return P[0];
      if (lx === 0 || ly === 0) return P[3];
      if (lx === 5 || ly === 5) return P[1];
      return lx === 1 && ly === 1 ? mix(P[3], '#ffffff', 0.3) : P[2];
    },
    // bone block with a skull emboss
    skull: (P, px, py, k) => {
      let c = bevel(P, px, py); if (c) return c;
      const S = ['..####..', '.######.', '########', '#..##..#', '#..##..#', '########', '.##..##.', '.#.##.#.', '..####..'];
      const gx = px - 4, gy = py - 3;
      if (gx >= 0 && gy >= 0 && gx < 8 && gy < 9) {
        const ch = S[gy][gx];
        if (ch === '#') return gy < 3 && gx < 4 ? P[3] : P[2];
        if (gy >= 3 && gy <= 4 && (gx === 1 || gx === 2 || gx === 5 || gx === 6)) return P[0];
        if (gy >= 6 && ch === '.' && gx > 0 && gx < 7) return P[1];
      }
      if (gx >= -1 && gy >= -1 && gx < 9 && gy < 10) { const ch = gy >= 0 && gx >= 0 && gx < 8 && gy < 9 ? S[gy][gx] : '.'; const nb = (x, y) => y >= 0 && x >= 0 && x < 8 && y < 9 && S[y][x] === '#'; if (ch === '.' && (nb(gx - 1, gy - 1) || nb(gx, gy - 1) || nb(gx - 1, gy))) return P[1]; }
      return H(px, py, k) < 0.06 ? P[1] : mix(P[2], P[1], 0.25);
    },
  };
  function paintHard(B, X0, Y0, P, style, th, k) {
    const f = HARD[style] || HARD[''];
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) { const c = f(P, px, py, k || 0, th || {}, X0, Y0); if (c !== undefined) put(B, X0 + px, Y0 + py, c); }
  }
  // ice block: glassy, a diagonal sheen, a frosted rim and trapped bubbles
  const ICEP = ['#141a3a', '#3e6ab0', '#6aa0e0', '#a8d8ff', '#e8f8ff'];
  function paintIce(B, X0, Y0) {
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      let c;
      if (px === 0 || py === 0 || px === 15 || py === 15) c = ICEP[0];
      else if (py === 1 || px === 1) c = ICEP[4];
      else if (px === 14 || py === 14) c = ICEP[1];
      else {
        const d = px + py;
        c = d < 12 ? ICEP[3] : d < 20 ? ICEP[2] : ICEP[1];
        if (d >= 11 && d <= 12 && ((px + py * 3) & 1)) c = ICEP[2];
        if (d >= 19 && d <= 20 && (px & 1)) c = ICEP[2];
        if (px - py === 4 || px - py === 5) c = d < 22 ? ICEP[4] : ICEP[3];
        if ((px === 4 && py === 10) || (px === 11 && py === 12) || (px === 10 && py === 4)) c = ICEP[4];
        if ((px === 5 && py === 11) || (px === 12 && py === 13)) c = ICEP[1];
      }
      if ((px === 0 || px === 15) && (py === 0 || py === 15)) c = null;
      put(B, X0 + px, Y0 + py, c);
    }
  }

  // ---------------- one-way ledges ----------------
  // Each style paints the top `h` rows of the tile (the standing surface is row 0) and may add
  // supports or a fringe below. lE / rE: this tile is the left / right end of a run.
  const LEDGE = {};
  function ledgeBase(B, X0, Y0, h, pal, lE, rE, fn) {
    for (let px = 0; px < 16; px++) for (let py = 0; py < h; py++) {
      const wx = X0 + px;
      let c = py === 0 || py === h - 1 ? pal[0] : py === 1 ? pal[3] : py === h - 2 ? pal[1] : pal[2];
      if (fn) { const r = fn(px, py, wx, c); if (r !== undefined) c = r; }
      if ((lE && px === 0) || (rE && px === 15)) c = (py === 0 || py === h - 1) ? null : pal[0];
      put(B, wx, Y0 + py, c);
    }
  }
  const post = (B, x, y0, y1, P) => { for (let y = y0; y < y1; y++) { put(B, x, y, P[0]); put(B, x + 1, y, P[2]); put(B, x + 2, y, P[1]); put(B, x + 3, y, P[0]); } };
  LEDGE.log = (B, X0, Y0, lE, rE) => {
    const P = ['#3a1a14', '#7a4422', '#a8642e', '#d08e48', '#e8c890', '#c09060'];
    ledgeBase(B, X0, Y0, 7, P, lE, rE, (px, py, wx) => {
      if (py === 2) return (H(wx >> 2, 0, 71) < 0.5) ? P[3] : P[2];
      if ((py === 3 || py === 4) && H(wx >> 1, py, 72) < 0.18) return P[1];
      if ((lE && px <= 2) || (rE && px >= 13)) { const e = lE ? px : 15 - px; if (py > 0 && py < 6) return e === 0 ? P[0] : (py === 3 && e === 2) ? P[5] : P[4]; }
    });
  };
  LEDGE.scaffold = (B, X0, Y0, lE, rE) => {
    const P = ['#140c14', '#5a3a2a', '#7a5238', '#a07050'], R = ['#5a4022', '#d8b878', '#a8844a'];
    ledgeBase(B, X0, Y0, 6, P, lE, rE, (px, py, wx) => {
      if (mod(wx, 16) === 8 && py > 0 && py < 5) return P[0];
      const rx = mod(wx, 16); if (rx >= 2 && rx <= 4 && py > 0 && py < 5) return (rx + py) & 1 ? R[1] : R[2];
    });
    if (lE || rE) { const x = X0 + (lE ? 3 : 10); for (let k = 0; k < 7; k++) { put(B, x + (lE ? k : -k), Y0 + 6 + k, P[2]); put(B, x + (lE ? k : -k) + 1, Y0 + 6 + k, P[0]); } }
  };
  LEDGE.stone = (B, X0, Y0, lE, rE, th) => {
    const P = th.hard || ['#140c1e', '#4a4262', '#6a6286', '#9a92b6'];
    ledgeBase(B, X0, Y0, 6, P, lE, rE, (px, py, wx) => {
      if (mod(wx + 8, 16) === 0 && py > 0) return P[0];
      if (mod(wx + 8, 16) === 1 && py > 1 && py < 5) return P[3];
      if (py === 2 && H(wx, 3, 73) < 0.2) return mix(P[3], P[2], 0.5);
      if (py === 3 && H(wx, 4, 73) < 0.12) return P[1];
    });
  };
  LEDGE.pier = (B, X0, Y0, lE, rE) => {
    const P = ['#2a1a1a', '#7a5040', '#a07058', '#c8987a'];
    ledgeBase(B, X0, Y0, 6, P, lE, rE, (px, py, wx) => { if (mod(wx, 8) === 0 && py > 0) return P[0]; if (mod(wx, 8) === 4 && py === 3) return P[1]; });
    if (lE || rE) post(B, X0 + (lE ? 2 : 10), Y0 + 6, Y0 + 13, P);
  };
  LEDGE.girder = (B, X0, Y0, lE, rE) => {
    const P = ['#0c0e18', '#8a2a1a', '#c84a2a', '#f07a4a'];
    ledgeBase(B, X0, Y0, 8, P, lE, rE, (px, py, wx) => {
      const m = mod(wx, 8);
      if (py === 2) return P[2];
      if (py === 3) return (m >= 5 && m <= 7) || m === 2 ? P[0] : P[1];
      if (py === 4) return (m >= 1 && m <= 3) || m === 6 ? P[0] : P[1];
      if (py === 5) return m === 0 || m === 4 ? P[3] : P[2];
    });
  };
  LEDGE.iceledge = (B, X0, Y0, lE, rE) => {
    const P = ['#141a3a', '#5a86d0', '#a8d8ff', '#ffffff'];
    ledgeBase(B, X0, Y0, 6, P, lE, rE, (px, py, wx) => { if (py === 2 && mod(wx, 7) < 3) return '#ffffff'; if (py === 3 && mod(wx - py, 9) === 0) return '#ffffff'; });
    for (let px = 1; px < 15; px += 3) if (H(X0 + px, Y0, 71) < 0.6) { const L = 2 + Math.floor(H(X0 + px, Y0, 74) * 4); for (let k = 0; k < L; k++) { put(B, X0 + px, Y0 + 6 + k, k === L - 1 ? '#ffffff' : P[2]); if (k < L - 2) put(B, X0 + px + 1, Y0 + 6 + k, P[1]); } }
  };
  LEDGE.cloud = (B, X0, Y0, lE, rE) => {
    for (let px = 0; px < 16; px++) {
      if ((lE && px < 2) || (rE && px > 13)) continue;
      const wx = X0 + px, bump = Math.round(Math.sin(wx * 0.55) * 1.2 + 1.2);
      const top = Y0 + 2 - bump, bot = Y0 + 7 + Math.round(Math.sin(wx * 0.8) * 1);
      const edgeL = lE && px < 4, edgeR = rE && px > 11;
      const t2 = top + (edgeL ? 4 - px : edgeR ? px - 11 : 0), b2 = bot - (edgeL ? (4 - px) >> 1 : edgeR ? (px - 11) >> 1 : 0);
      for (let y = t2; y <= b2; y++) put(B, wx, y, y === t2 || y === b2 ? '#8a7ab8' : y === t2 + 1 ? '#ffffff' : y > b2 - 2 ? '#c8b8f0' : '#f4f0ff');
    }
  };
  LEDGE.bamboo = (B, X0, Y0, lE, rE) => {
    const P = ['#14300e', '#3e7a22', '#6ab438', '#b8e870', '#e8ffb0'], T2 = ['#3a2a12', '#a08040', '#d8b870'];
    for (let px = 0; px < 16; px++) for (let py = 0; py < 8; py++) {
      const wx = X0 + px, pole = py < 4 ? 0 : 1, ly = pole ? py - 4 : py, node = mod(wx + pole * 5, 14);
      let c = ly === 0 || ly === 3 ? P[0] : ly === 1 ? P[3] : P[2];
      if (ly === 1 && mod(wx, 5) === 0) c = P[4];
      if (node === 0 && ly > 0 && ly < 3) c = P[0]; else if (node === 1 && ly > 0 && ly < 3) c = P[3];
      const lash = mod(wx, 16); if ((lash === 6 || lash === 7) && py < 8) c = (py + lash) & 1 ? T2[2] : T2[1];
      if ((lE && px === 0) || (rE && px === 15)) c = ly === 0 || ly === 3 ? null : P[0];
      if ((lE && px === 1) || (rE && px === 14)) c = ly === 0 || ly === 3 ? P[0] : P[4];
      put(B, wx, Y0 + py, c);
    }
  };
  LEDGE.plank = (B, X0, Y0, lE, rE, th) => {
    const P = th.plankPal || ['#1a1410', '#4a3a2a', '#6a5438', '#8e7450'];
    for (let px = 0; px < 16; px++) {
      const wx = X0 + px, bi = Math.floor((wx + 3) / 7), sag = H(bi, 0, 75) < 0.4 ? 1 : 0, edge = mod(wx + 3, 7) === 0;
      for (let py = 0; py < 6; py++) {
        const yy = py - sag; if (yy < 0) continue;
        let c = py === sag ? P[0] : py === 5 ? P[0] : py === sag + 1 ? P[3] : py === 4 ? P[1] : P[2];
        if (edge && py > sag) c = P[0];
        if (mod(wx + 3, 7) === 3 && py === sag + 2) c = '#b8b0a8';
        if ((lE && px === 0) || (rE && px === 15)) c = P[0];
        put(B, wx, Y0 + py, c);
      }
    }
  };
  LEDGE.slab = (B, X0, Y0, lE, rE, th) => {
    const P = th.hard, A = th.capPal;
    ledgeBase(B, X0, Y0, 7, P, lE, rE, (px, py, wx) => {
      if (py === 3 && mod(wx, 4) === 1) return P[0];
      if (py === 4 && mod(wx, 4) === 1) return P[3];
      if (py === 1 && H(wx >> 1, 0, 76) < 0.35) return A[3];
      if (mod(wx, 32) === 0 && py > 0) return P[0];
    });
    for (let px = 1; px < 15; px++) if (H(X0 + px, Y0, 77) < 0.12) { const L = 1 + Math.floor(H(X0 + px, Y0, 78) * 4); for (let k = 0; k < L; k++) put(B, X0 + px, Y0 + 7 + k, k === L - 1 ? A[3] : A[2]); }
  };
  LEDGE.mossrock = (B, X0, Y0, lE, rE, th) => {
    const P = th.bodyPal, A = th.capPal;
    for (let px = 0; px < 16; px++) {
      const wx = X0 + px, e = lE ? px : rE ? 15 - px : 9, bot = 6 + Math.round(Math.sin(wx * 0.5) * 1.2) - (e < 3 ? 3 - e : 0);
      for (let py = 0; py <= bot; py++) {
        let c = py === 0 ? A[0] : py === 1 ? A[3] : py === 2 ? (H(wx, 1, 79) < 0.5 ? A[2] : A[1]) : py === bot ? P[0] : py === bot - 1 ? P[1] : (mod(wx + py * 2, 7) === 0 ? P[3] : P[2]);
        if (e === 0 && py > 0) c = P[0];
        if (e === 0 && py === 0) c = null;
        put(B, wx, Y0 + py, c);
      }
      if (H(wx, Y0, 80) < 0.07) for (let k = 1; k <= 2; k++) put(B, wx, Y0 + bot + k, k === 2 ? '#e4f8ff' : P[4]);
    }
  };
  LEDGE.branch = (B, X0, Y0, lE, rE, th) => {
    const P = th.bodyPal, A = th.capPal;
    for (let px = 0; px < 16; px++) {
      const wx = X0 + px, e = lE ? px : rE ? 15 - px : 9, thick = e < 4 ? 4 + e : 7;
      for (let py = 0; py < thick; py++) {
        let c = py === 0 || py === thick - 1 ? P[0] : py === 1 ? P[3] : py === thick - 2 ? P[1] : mod(wx + (py << 2), 11) === 0 ? P[1] : P[2];
        if (e === 0) c = py === 0 || py === thick - 1 ? null : P[0];
        put(B, wx, Y0 + py, c);
      }
    }
    // a leaf sprig hanging under the branch, now and then
    if (H(X0, Y0, 81) < 0.5) { const x = X0 + 4 + Math.floor(H(X0, Y0, 82) * 7); glyph(B, x, Y0 + 12, ['.oo..', 'o34o.', 'o232o', '.o22o', '..oo.'], { o: A[0], 2: A[2], 3: A[3], 4: A[4] }); }
  };
  LEDGE.fence = (B, X0, Y0, lE, rE, th) => {
    const P = ['#1c0e1c', '#4a2a22', '#6a4030', '#8e5a3e'], V = th.vine, L = ['#8a2a1a', '#e86a1e', '#ffb040'];
    ledgeBase(B, X0, Y0, 6, P, lE, rE, (px, py, wx) => { if (mod(wx, 12) === 0 && py > 0) return P[0]; if (py === 3 && H(wx >> 1, 0, 83) < 0.25) return P[1]; });
    for (let px = 0; px < 16; px++) { const wx = X0 + px, y = Y0 + 5 + Math.round(Math.sin(wx * 0.45) * 1.5); put(B, wx, y, V[2]); put(B, wx, y + 1, V[0]); }
    if (H(X0, Y0, 84) < 0.6) { const x = X0 + 3 + Math.floor(H(X0, Y0, 85) * 9); glyph(B, x, Y0 + 10, ['.o.', 'o2o', 'o1o', '.o.'], { o: '#2a1420', 1: L[1], 2: L[2] }); }
  };
  LEDGE.ironrail = (B, X0, Y0, lE, rE) => {
    const P = ['#0a0a14', '#2a2e3e', '#4a5064', '#8a90a8'];
    ledgeBase(B, X0, Y0, 4, P, lE, rE);
    for (let px = 0; px < 16; px++) { // scrollwork: S-curls hung under the rail
      const wx = X0 + px, m = mod(wx, 8);
      const S = ['.#....#.', '#.#..#.#', '#..##..#', '.#....#.', '..#..#..'];
      for (let y = 0; y < 5; y++) if (S[y][m] === '#') put(B, wx, Y0 + 4 + y, y === 0 ? P[3] : P[2]);
    }
  };
  LEDGE.shelf = (B, X0, Y0, lE, rE) => {
    const P = ['#1a0c10', '#4a2618', '#6e3c22', '#a06636'], G = ['#3a2408', '#a87a1e', '#e8c050'];
    ledgeBase(B, X0, Y0, 5, P, lE, rE, (px, py, wx) => { if (py === 2 && mod(wx, 13) < 4) return mix(P[3], P[2], 0.5); });
    // carved bracket under every other tile, gold-tipped
    if (mod(X0 >> 4, 2) === 0 || lE || rE) { const x = X0 + 6; glyph(B, x, Y0 + 13, ['oooo', 'o32o', 'o2o.', 'o2o.', 'o2o.', '.o2o', '..oo', '..og', '...o'], { o: P[0], 2: P[2], 3: P[3], g: G[2] }); }
  };
  LEDGE.brass = (B, X0, Y0, lE, rE) => {
    const P = ['#2a160c', '#8a5a14', '#c8922a', '#f4cc5a'];
    ledgeBase(B, X0, Y0, 7, P, lE, rE, (px, py, wx) => {
      if (py >= 2 && py <= 4) { const m = mod(wx, 4); if (m === 0) return P[1]; if (py === 3 && m === 2) return P[0]; if (py === 2) return mix(P[3], P[2], 0.5); }
      if (py === 5 && mod(wx, 8) === 4) return P[3];
    });
  };
  LEDGE.balcony = (B, X0, Y0, lE, rE) => {
    const G = ['#3a2408', '#a87a1e', '#d8a838', '#ffe88a'], R = ['#2a0a14', '#6a0c1c', '#a81428', '#e83a44'];
    ledgeBase(B, X0, Y0, 4, G, lE, rE, (px, py, wx) => { if (py === 2 && mod(wx, 4) === 0) return G[3]; });
    for (let px = 0; px < 16; px++) { // velvet swag below, scalloped every 8 px, gold tassel between
      const wx = X0 + px, m = mod(wx, 8), dep = 3 + Math.round(Math.sin((m + 0.5) / 8 * Math.PI) * 3);
      if ((lE && px === 0) || (rE && px === 15)) continue;
      for (let y = 0; y < dep; y++) put(B, wx, Y0 + 4 + y, y === dep - 1 ? R[0] : y === dep - 2 ? R[1] : m === 2 || m === 3 ? R[3] : R[2]);
      if (m === 0) { put(B, wx, Y0 + 4, G[2]); put(B, wx, Y0 + 5, G[3]); put(B, wx, Y0 + 6, G[2]); put(B, wx, Y0 + 7, G[1]); }
    }
  };
  LEDGE.wafer = (B, X0, Y0, lE, rE) => {
    const P = ['#5a2a12', '#b47632', '#d89c4c', '#f0c478'], Cr = '#fff4e0';
    ledgeBase(B, X0, Y0, 8, P, lE, rE, (px, py, wx) => {
      if (py === 4) return Cr; if (py === 3 || py === 5) return py === 3 ? P[1] : mix(Cr, P[2], 0.5);
      if (py === 1 || py === 2 || py === 6) { const a = mod(wx + py, 4); if (a === 0) return P[1]; if (py === 1) return P[3]; }
    });
  };
  LEDGE.chocbar = (B, X0, Y0, lE, rE) => {
    const P = ['#1e0a08', '#4a2010', '#6e3418', '#9a5428'];
    ledgeBase(B, X0, Y0, 7, P, lE, rE, (px, py, wx) => {
      const m = mod(wx, 8);
      if (m === 0 && py > 0) return P[0];
      if (m === 1 && py > 0 && py < 6) return P[3];
      if (m === 7 && py > 0) return P[1];
      if (py === 2 && m > 1 && m < 6) return mix(P[3], P[2], 0.5);
    });
  };
  LEDGE.ruler = (B, X0, Y0, lE, rE) => {
    const P = ['#3a2408', '#c0902a', '#f0c850', '#fff0a0'], K = '#3a2408';
    ledgeBase(B, X0, Y0, 6, P, lE, rE, (px, py, wx) => { const m = mod(wx, 8); if (py >= 1 && py <= (m === 0 ? 3 : m === 4 ? 2 : 1) && py > 0 && (m & 1) === 0) return K; });
  };
  LEDGE.stripe = (B, X0, Y0, lE, rE) => {
    const G = ['#3a0a1a', '#b8860e', '#f0c030', '#fff08a'];
    ledgeBase(B, X0, Y0, 7, G, lE, rE, (px, py, wx) => {
      if (py >= 2 && py <= 4) { const s = mod(wx - py, 8) < 4; return s ? (py === 2 ? '#ff6a6a' : '#e83a44') : (py === 2 ? '#ffffff' : '#fff4e0'); }
    });
  };
  LEDGE.drum = (B, X0, Y0, lE, rE) => {
    const G = ['#2a0a2a', '#b8860e', '#f0c030', '#fff08a'], R = ['#6a0a1a', '#e83a44', '#fff4e0'];
    ledgeBase(B, X0, Y0, 9, G, lE, rE, (px, py, wx) => {
      if (py === 2) return mod(wx, 4) === 0 ? G[3] : G[2];
      if (py >= 3 && py <= 6) { const z = mod(wx + (py - 3) * (mod(wx, 8) < 4 ? 1 : -1), 8); return py === 6 ? R[0] : z < 4 ? R[1] : R[2]; }
      if (py === 7) return mod(wx, 4) === 2 ? G[3] : G[2];
    });
  };
  LEDGE.lander = (B, X0, Y0, lE, rE, th) => {
    const P = th.hard, Y = ['#14141a', '#f0c030'];
    ledgeBase(B, X0, Y0, 7, P, lE, rE, (px, py, wx) => {
      if (py === 2 || py === 3) return mod(wx, 3) === 0 ? P[1] : py === 2 ? P[3] : P[2];
      if (py === 4 || py === 5) return mod(wx + py, 8) < 4 ? Y[1] : Y[0];
    });
    if (lE || rE) post(B, X0 + (lE ? 3 : 9), Y0 + 7, Y0 + 12, P);
  };
  LEDGE.hover = (B, X0, Y0, lE, rE, th) => {
    const P = th.hard, G = th.glow || '#28c0b8';
    ledgeBase(B, X0, Y0, 6, P, lE, rE, (px, py, wx) => { if (py === 3) return mod(wx, 8) === 2 ? G : mod(wx, 8) === 3 ? '#ffffff' : P[2]; if (py === 4 && mod(wx, 16) === 8) return P[0]; });
    for (let px = 2; px < 14; px++) { put(B, X0 + px, Y0 + 6, mix(G, '#000000', 0.25)); if ((px + (X0 >> 4)) % 3 === 0) put(B, X0 + px, Y0 + 7, mix(G, '#000000', 0.55)); }
  };
  LEDGE.crystal = (B, X0, Y0, lE, rE, th) => {
    const P = th.hard, V = th.bodyPal;
    ledgeBase(B, X0, Y0, 4, P, lE, rE, (px, py, wx) => { if (py === 1 && mod(wx, 6) < 2) return '#ffffff'; });
    for (let px = 0; px < 16; px++) { // jagged crystals hanging below
      const wx = X0 + px, m = mod(wx, 6), L = [1, 3, 5, 3, 2, 0][m] + (H(Math.floor(wx / 6), 0, 86) < 0.5 ? 2 : 0);
      if ((lE && px < 2) || (rE && px > 13)) continue;
      for (let k = 0; k < L; k++) put(B, wx, Y0 + 4 + k, k === L - 1 ? P[0] : m < 2 ? mix(V[4], '#ffffff', 0.3) : m < 4 ? V[4] : mix(V[4], V[0], 0.4));
    }
  };
  LEDGE.shell = (B, X0, Y0, lE, rE) => {
    const P = ['#4a1a3a', '#c86a8a', '#f0a0b0', '#ffe0e0'];
    for (let px = 0; px < 16; px++) {
      const wx = X0 + px, m = mod(wx, 4), e = lE ? px : rE ? 15 - px : 9, bot = 5 + (m === 1 || m === 2 ? 1 : 0) - (e < 2 ? 2 - e : 0);
      for (let py = 0; py <= bot; py++) {
        let c = py === 0 || py === bot ? P[0] : py === 1 ? P[3] : m === 0 ? P[1] : m === 1 ? P[3] : P[2];
        if (e === 0) c = py === 0 ? null : P[0];
        put(B, wx, Y0 + py, c);
      }
    }
  };
  LEDGE.rockledge = (B, X0, Y0, lE, rE, th) => {
    const P = th.bodyPal;
    for (let px = 0; px < 16; px++) {
      const wx = X0 + px, e = lE ? px : rE ? 15 - px : 9, bot = 5 + Math.round(Math.sin(wx * 0.6) + 1) - (e < 3 ? 3 - e : 0);
      for (let py = 0; py <= bot; py++) {
        let c = py === 0 || py === bot ? P[0] : py === 1 ? P[3] : py === bot - 1 ? P[1] : P[2];
        if (py > 1 && py < bot - 1 && H(wx, py, 87) < 0.06) c = P[4];
        if (e === 0) c = py === 0 ? null : P[0];
        put(B, wx, Y0 + py, c);
      }
    }
  };
  LEDGE.marble = (B, X0, Y0, lE, rE, th) => {
    const P = th.bodyPal;
    ledgeBase(B, X0, Y0, 6, [P[0], P[1], P[2], P[3]], lE, rE, (px, py, wx) => { if (py === 2) return P[4]; if (py === 3) return mod(wx, 3) === 0 ? P[5] : P[2]; });
    for (let px = 0; px < 16; px++) { const wx = X0 + px; if ((lE && px < 2) || (rE && px > 13)) continue; if (mod(wx, 4) < 2) { put(B, wx, Y0 + 6, P[1]); put(B, wx, Y0 + 7, P[0]); } }
  };
  LEDGE.charlog = (B, X0, Y0, lE, rE) => {
    const P = ['#0c0808', '#1e1414', '#2e2020', '#4a3632', '#ff7a2a', '#ffd060'];
    ledgeBase(B, X0, Y0, 7, P, lE, rE, (px, py, wx) => {
      const m = mod(wx + py * 3, 9);
      if (py >= 2 && py <= 4 && m === 0) return H(wx, py, 88) < 0.5 ? P[4] : P[5];
      if (py >= 2 && py <= 4 && (m === 1 || m === 8)) return H(wx, py, 88) < 0.5 ? P[1] : '#6a2a14';
      if (py === 1) return mod(wx, 5) === 0 ? '#8a8086' : P[3];
    });
  };
  LEDGE.spine = (B, X0, Y0, lE, rE) => {
    const P = ['#2a1e2a', '#a89a84', '#d8ccb0', '#f4ecd8'];
    for (let px = 0; px < 16; px++) {
      const wx = X0 + px, m = mod(wx, 8), disc = m >= 1 && m <= 6, h = disc ? 7 : 5, o = disc ? 0 : 1;
      for (let py = 0; py < h; py++) {
        let c = py === 0 || py === h - 1 ? P[0] : py === 1 ? P[3] : py === h - 2 ? P[1] : P[2];
        if (disc && (m === 1 || m === 6)) c = P[0];
        if ((lE && px === 0) || (rE && px === 15)) c = P[0];
        put(B, wx, Y0 + py + o, c);
      }
      if (m === 3 || m === 4) { put(B, wx, Y0 + 7, P[2]); put(B, wx, Y0 + 8, P[1]); put(B, wx, Y0 + 9, P[0]); }
    }
  };
  LEDGE.glass = (B, X0, Y0, lE, rE, th) => {
    const P = th.bodyPal;
    for (let px = 0; px < 16; px++) {
      const wx = X0 + px, m = mod(wx, 5), e = lE ? px : rE ? 15 - px : 9, bot = 3 + [0, 2, 4, 2, 1][m] + (H(Math.floor(wx / 5), 0, 89) < 0.5 ? 2 : 0) - (e < 3 ? 3 - e : 0);
      for (let py = 0; py <= bot; py++) {
        let c = py === 0 ? P[0] : py === 1 ? P[4] : py === bot ? P[0] : m < 2 ? P[3] : m === 2 ? P[2] : P[1];
        if (py === 2 && mod(wx, 7) === 0) c = '#ffffff';
        if (e === 0) c = py === 0 ? null : P[0];
        put(B, wx, Y0 + py, c);
      }
    }
  };
  LEDGE.mirror = (B, X0, Y0, lE, rE, th) => {
    const P = th.bodyPal;
    ledgeBase(B, X0, Y0, 6, [P[0], P[2], P[3], P[5]], lE, rE, (px, py, wx) => { const d = mod(wx - py * 2, 12); if (py > 1 && py < 5 && d < 2) return '#ffffff'; if (py > 1 && py < 5 && d < 4) return P[4]; });
  };
  LEDGE.goldtrim = (B, X0, Y0, lE, rE) => {
    const K = ['#06040a', '#16101e', '#221a30', '#362c4a'], G = ['#3a2408', '#8a6414', '#d8a428', '#fff08a'], R = ['#4a0810', '#b81426', '#e83a44'];
    ledgeBase(B, X0, Y0, 7, K, lE, rE, (px, py, wx) => { if (py === 1) return G[3]; if (py === 2) return G[2]; if (py === 5) return G[1]; if (py === 3 && mod(wx, 8) === 4) return G[2]; });
    for (let px = 0; px < 16; px++) { const wx = X0 + px; if ((lE && px < 1) || (rE && px > 14)) continue; const L = mod(wx, 3) === 0 ? 0 : 2 + (mod(wx, 6) === 1 ? 1 : 0); for (let k = 0; k < L; k++) put(B, wx, Y0 + 7 + k, k === L - 1 ? R[0] : R[1]); }
  };
  function paintOneway(B, room, tx, ty, th) {
    const X0 = tx * TS, Y0 = ty * TS;
    const lE = room.tileAt(tx - 1, ty) !== T.ONEWAY, rE = room.tileAt(tx + 1, ty) !== T.ONEWAY;
    (LEDGE[th.ledge || th.platform] || LEDGE.log)(B, X0, Y0, lE, rE, th);
  }

  // ---------------- pillars (2 tiles wide) ----------------
  // pal: outline, dark, mid, light, highlight, accent; shading is a lit cylinder across gx 0..31
  const PILLAR = {
    stump: { pal: ['#2a1420', '#5a2e1e', '#7e4626', '#a8683a', '#e8c890', '#c09060'], pat: 'bark', top: 'rings' },
    trunk: { pal: ['#1c0e14', '#3e2418', '#5a3622', '#7a4e30', '#c0a070', '#9a7a50'], pat: 'bark', top: 'rings' },
    palm: { pal: ['#2a1414', '#6a3a22', '#8e5430', '#b07440', '#e0b070', '#c89058'], pat: 'palm', top: 'rings' },
    deadtree: { pal: ['#0e0c10', '#262420', '#3a3630', '#545046', '#8a8470', '#6a7a3a'], pat: 'bark', top: 'broken' },
    burnt: { pal: ['#060404', '#161010', '#241a1a', '#3a2c2a', '#ff7a2a', '#ffd060'], pat: 'char', top: 'broken' },
    mast: { pal: ['#16100e', '#4a3220', '#6a4a30', '#8e6a44', '#c0a070', '#7a5a2a'], pat: 'mast', top: 'band' },
    bamboo: { pal: ['#14300e', '#3e7a22', '#6ab438', '#b8e870', '#e8ffb0', '#2a5a14'], pat: 'bamboo', top: 'cut' },
    crystal: { pal: ['#0e0a24', '#2a5a9a', '#3e8ad0', '#7ad0ff', '#e0faff', '#b0e8ff'], pat: 'facet', top: 'flat' },
    icecol: { pal: ['#141a3a', '#3e6ab0', '#6aa0e0', '#b0dcff', '#ffffff', '#d8f0ff'], pat: 'facet', top: 'flat' },
    gemcol: { pal: ['#0c2a3a', '#127a7a', '#20c0a0', '#68f0c8', '#e0fff0', '#ff6ad0'], pat: 'facet', top: 'flat' },
    darkgem: { pal: ['#06040c', '#1c1430', '#2e2250', '#5a44a0', '#e0c8ff', '#7a4ad0'], pat: 'facet', top: 'flat' },
    prism: { pal: ['#1e1244', '#6248c0', '#8c70e4', '#c0acff', '#ffffff', '#ff9ad8'], pat: 'prism', top: 'flat' },
    sandcol: { pal: ['#3e1a1a', '#9a5a32', '#c47e44', '#e8a862', '#ffe0a0', '#f0c080'], pat: 'flute', top: 'capital' },
    column: { pal: ['#1a1226', '#6a6286', '#8e86aa', '#c8c0e0', '#ffffff', '#e0d8f4'], pat: 'flute', top: 'capital' },
    fluted: { pal: ['#342a48', '#9a8eb0', '#c2b8d2', '#e6deee', '#ffffff', '#f0c040'], pat: 'flute', top: 'capital', gold: true },
    blackcol: { pal: ['#06040a', '#16101e', '#221a30', '#3e3254', '#8a7aa8', '#d8a428'], pat: 'marble', top: 'capital', gold: true },
    obelisk: { pal: ['#0e0c18', '#2a2a3c', '#3e3e54', '#5a5a74', '#8a8aa4', '#5ac0a0'], pat: 'glyphs', top: 'point' },
    carved: { pal: ['#0e1626', '#283a52', '#3c5670', '#5a7c92', '#8cb6be', '#3aa468'], pat: 'carved', top: 'capital' },
    rock: { pal: ['#141a30', '#2c3c66', '#42588a', '#6684b0', '#a4cce4', '#34b478'], pat: 'rock', top: 'moss' },
    woodcol: { pal: ['#1a0c10', '#4a2618', '#6e3c22', '#a06636', '#e0a868', '#c8a050'], pat: 'turned', top: 'capital' },
    gilt: { pal: ['#2a0a14', '#7a0c1c', '#a81428', '#e83a44', '#ffd0d0', '#d8a838'], pat: 'spiral', top: 'capital', gold: true },
    candycane: { pal: ['#5a0a1a', '#c8c0c8', '#f0e8f0', '#ffffff', '#ffffff', '#e83a44'], pat: 'diag', top: 'round', stripe: ['#a81428', '#e83a44', '#ff7a7a'] },
    barber: { pal: ['#2a1220', '#c8c0c8', '#f0e8f0', '#ffffff', '#ffffff', '#2aa0a8'], pat: 'diag', top: 'knob', stripe: ['#a81428', '#e83a44', '#ff7a7a'], stripe2: ['#1a6a7a', '#2aa0a8', '#6ad4d0'] },
    waferroll: { pal: ['#4a2410', '#b47632', '#d89c4c', '#f0c478', '#fff0d0', '#5e2c14'], pat: 'diag', top: 'roll', stripe: ['#3a1808', '#5e2c14', '#7e4020'] },
    stack: { pal: ['#2a1a3a', '#8a5a2a', '#c08a44', '#e8b86a', '#ffffff', '#f0c030'], pat: 'stack', top: 'flat' },
    tentpole: { pal: ['#2a0a2a', '#a81428', '#e83a44', '#ff8a7a', '#ffffff', '#f0c030'], pat: 'tent', top: 'knob' },
    spire: { pal: ['#1a1630', '#4a5670', '#687890', '#9aaac0', '#e0e8f8', '#ff4a4a'], pat: 'truss', top: 'beacon' },
    pipe: { pal: ['#0c0e18', '#2e5a3a', '#3e7a4a', '#6ab06a', '#c0f0b0', '#90d890'], pat: 'pipe', top: 'flange' },
    brasspipe: { pal: ['#2a160c', '#8a5a14', '#c8922a', '#f4cc5a', '#fff4b0', '#e8343c'], pat: 'pipe', top: 'flange' },
    tube: { pal: ['#1a2434', '#6a7a90', '#b4c2d0', '#e0e8f0', '#ffffff', '#28c0b8'], pat: 'tube', top: 'flange' },
    conduit: { pal: ['#04080a', '#121a1e', '#1e2a2e', '#304046', '#50ff80', '#30e060'], pat: 'conduit', top: 'flange' },
    coraltube: { pal: ['#3a1030', '#9a3060', '#d85a80', '#ff9ab0', '#ffe0e8', '#ffd060'], pat: 'coral', top: 'polyps' },
    tubeworm: { pal: ['#2a2430', '#a8a0b0', '#d0c8d8', '#f4f0f8', '#ffffff', '#e8343c'], pat: 'worm', top: 'plume' },
    femur: { pal: ['#2a1e2a', '#a89a84', '#d8ccb0', '#f4ecd8', '#ffffff', '#c8b898'], pat: 'bone', top: 'knob' },
  };
  function pillarColor(S, gx, wy, Y0top) {
    const P = S.pal;
    if (gx === 0 || gx === 31) return P[0];
    let c = gx < 3 ? P[1] : gx < 9 ? P[3] : gx < 11 ? (gx === 9 ? P[4] : P[3]) : gx < 23 ? P[2] : gx < 29 ? P[1] : mix(P[1], P[0], 0.5);
    const ring = (n, a, b) => mod(wy + a, n) < b;
    switch (S.pat) {
      case 'bark': {
        const sx = gx + Math.round(Math.sin(wy * 0.15 + gx) * 0.6);
        if (mod(sx, 6) === 0 && gx > 1 && gx < 30) c = P[0] === c ? c : mix(c, P[0], 0.6);
        else if (mod(sx, 6) === 1 && gx > 2 && gx < 22) c = mix(c, P[4], 0.25);
        if (mod(wy + Math.floor(H(gx >> 3, 0, 81) * 40), 23) === 0 && gx > 2 && gx < 29) c = P[1];
        break;
      }
      case 'char': {
        const sx = gx + ((wy >> 3) & 1) * 3;
        if (mod(sx, 7) === 0 && gx > 1 && gx < 30) c = P[0];
        if (mod(wy + gx * 3, 17) === 0 && gx > 3 && gx < 28) c = H(gx, wy, 90) < 0.5 ? P[4] : P[5];
        break;
      }
      case 'palm': if (mod(wy + (gx >> 2), 6) === 0 && gx > 1 && gx < 30) c = P[1]; else if (mod(wy + (gx >> 2), 6) === 1 && gx > 2 && gx < 24) c = P[4]; break;
      case 'mast': if (mod(gx, 8) === 4 && gx < 30) c = mix(c, P[0], 0.5); if (ring(48, 0, 3)) c = gx < 11 ? '#b8b0a0' : gx < 23 ? '#807870' : '#504840'; if (ring(48, 0, 1)) c = P[0]; break;
      case 'bamboo': { if (mod(wy, 24) === 0) c = P[0]; else if (mod(wy, 24) === 1) c = gx < 23 ? P[4] : P[3]; else if (mod(wy, 24) === 23) c = P[1]; if ((gx === 10 || gx === 22) && mod(wy, 24) > 2) c = mix(c, P[5], 0.4); break; }
      case 'facet': { const d = mod(gx - wy, 13); if (d === 0) c = P[4]; else if (d === 1 && gx < 23) c = P[5]; if (mod(gx + wy, 19) === 0 && gx > 11) c = P[1]; break; }
      case 'prism': { const band = Math.floor(mod(wy + gx * 0.5, 30) / 10); c = gx < 3 ? P[1] : gx > 28 ? P[1] : [P[3], P[2], P[5]][band]; if (gx === 9 || gx === 10) c = P[4]; if (mod(wy + gx * 0.5, 10) < 1) c = P[1]; break; }
      case 'flute': if (gx > 2 && gx < 29 && mod(gx - 1, 5) === 0) c = mix(c, P[0], 0.45); else if (gx > 2 && gx < 29 && mod(gx - 1, 5) === 1) c = mix(c, P[4], 0.35); break;
      case 'marble': { const v = lowf(gx * 2, wy, 91, 9); if (Math.abs(v - 0.5) < 0.04) c = P[4]; if (ring(40, 0, 3)) c = ring(40, 0, 1) || ring(40, 2, 1) ? P[5] : mix(P[5], '#ffffff', 0.4); break; }
      case 'glyphs': { if (gx > 9 && gx < 22) { const g = CARVE[Math.floor(H(0, Math.floor(wy / 10), 92) * CARVE.length)], gy = mod(wy, 10) - 1, gxx = gx - 12; if (gy >= 0 && gy < 8 && gxx >= 0 && gxx < 8 && g[gy][gxx] === '#') c = P[5]; } break; }
      case 'carved': { if (mod(wy, 16) === 0) c = P[0]; else if (mod(wy, 16) === 1) c = P[3]; else if (gx > 8 && gx < 23) { const g = CARVE[Math.floor(H(1, Math.floor(wy / 16), 92) * CARVE.length)], gy = mod(wy, 16) - 4, gxx = gx - 12; if (gy >= 0 && gy < 8 && gxx >= 0 && gxx < 8 && g[gy][gxx] === '#') c = P[0]; else if (gy >= 1 && gy < 9 && gxx >= 1 && gxx < 9 && g[gy - 1][gxx - 1] === '#') c = P[4]; } if (mod(wy, 16) > 12 && H(gx >> 1, wy >> 4, 93) < 0.3) c = P[5]; break; }
      case 'rock': { const sy = mod(wy + Math.round(Math.sin(gx * 0.3) * 2), 13); if (sy === 0) c = P[0]; else if (sy === 1 && gx < 24) c = P[4]; if (mod(gx + Math.floor(wy / 13) * 7, 11) === 0 && sy > 1) c = P[1]; break; }
      case 'turned': { const m = mod(wy, 32); if (m < 3 || (m > 14 && m < 18)) { c = m === 0 || m === 15 ? P[0] : m === 1 || m === 16 ? P[4] : P[1]; } else if (m > 4 && m < 13 && gx > 3 && gx < 28) c = mix(c, P[4], 0.15); break; }
      case 'spiral': { const d = mod(wy + gx, 16); if (d < 3) c = d === 0 ? '#ffe88a' : d === 1 ? P[5] : '#8a6414'; break; }
      case 'diag': { const d = mod(wy + gx, 16), S1 = S.stripe, S2 = S.stripe2; if (d < 5) c = gx < 9 ? S1[2] : gx < 23 ? S1[1] : S1[0]; else if (S2 && d >= 8 && d < 11) c = gx < 9 ? S2[2] : gx < 23 ? S2[1] : S2[0]; break; }
      case 'stack': { const k = Math.floor(wy / 16), ly = mod(wy, 16), R = TOYPAL[mod(k * 5 + 1, TOYPAL.length)]; c = gx < 3 ? R[0] : gx < 11 ? R[2] : gx < 23 ? R[1] : R[0]; if (ly === 0) c = P[0]; else if (ly === 1) c = R[2]; else if (ly === 15) c = R[0]; if (gx > 11 && gx < 20 && ly > 4 && ly < 11 && (gx === 12 || gx === 19 || ly === 5 || ly === 10)) c = mix(R[0], R[1], 0.3); break; } // engraved, not painted: never a bright cube
      case 'tent': { const m = mod(wy, 16); if (m < 8) c = gx < 3 ? '#a89a90' : gx < 11 ? '#ffffff' : gx < 23 ? '#fff4e0' : '#c8b8a8'; if (m === 0 || m === 8) c = P[0]; if (mod(wy, 64) < 2) c = mod(wy, 64) === 0 ? '#b8860e' : P[5]; break; }
      case 'truss': { const m = mod(wy, 16), lx = gx - 4; if (gx > 3 && gx < 28) { c = '#0e0c1a'; if (lx === 0 || lx === 1 || lx === 22 || lx === 23) c = lx < 2 ? P[3] : P[1]; else if (Math.abs(mod(lx + m, 16) - 8) < 1.2 || Math.abs(mod(lx - m, 16) - 8) < 1.2) c = P[2]; else if (m === 0) c = P[1]; } break; }
      case 'pipe': if (ring(48, 0, 4)) { c = gx < 11 ? P[4] : gx < 23 ? P[3] : P[1]; if (ring(48, 0, 1) || ring(48, 3, 1)) c = P[0]; if (ring(48, 2, 1) && (gx === 6 || gx === 25)) c = P[0]; } break;
      case 'tube': { if (gx > 4 && gx < 27) { const bub = H(gx >> 1, wy >> 2, 94) < 0.04; c = gx < 8 ? '#ffffff' : bub ? '#e0fffc' : gx < 20 ? P[5] : mix(P[5], P[0], 0.4); if (gx === 5 || gx === 26) c = P[1]; } if (ring(32, 0, 3)) c = ring(32, 0, 1) ? P[0] : gx < 11 ? P[3] : P[1]; break; }
      case 'conduit': { if (gx > 12 && gx < 19 && mod(wy, 24) > 3 && mod(wy, 24) < 20) c = gx === 13 || gx === 18 ? P[0] : mod(wy, 4) < 2 ? P[5] : mix(P[5], P[0], 0.5); if (gx === 14 && mod(wy, 24) === 8) c = P[4]; if (ring(24, 0, 2)) c = ring(24, 0, 1) ? P[0] : P[3]; break; }
      case 'coral': { const k = blob(gx + 100, wy, 6, 5, 95, 0.55, 0.9, 1.5); if (k === 1 || k === 2) c = P[0]; else if (k === 3) c = P[4]; else if (mod(wy, 11) === 0 && gx > 2 && gx < 29) c = P[1]; break; }
      case 'worm': { const m = mod(wy, 9); if (m === 0) c = P[1]; else if (m === 1 && gx < 24) c = P[4]; break; }
      case 'bone': if (mod(gx + Math.round(Math.sin(wy * 0.1) * 2), 9) === 4 && gx > 12 && gx < 26) c = mix(c, P[1], 0.6); break;
      default: break;
    }
    return c;
  }
  // stacked toy-block pillars: the same muted paint as toybox terrain (bright cubes are for blocks you hit)
  const TOYPAL = [['#3e1e26', '#6a3438', '#7e4644'], ['#1e2640', '#334464', '#425676'], ['#463a20', '#726238', '#867446'], ['#1c3428', '#30523e', '#40644c'], ['#2e2238', '#4a3c60', '#5a4c70'], ['#482c1c', '#704c30', '#845c3e']];
  function paintPillar(B, room, tx, ty, th, right) {
    const X0 = tx * TS, Y0 = ty * TS;
    const S0 = PILLAR[th.pillar] || PILLAR.stump, S = th.pillarPal ? Object.assign({}, S0, { pal: th.pillarPal }) : S0, P = S.pal;
    const me = right ? T.PILLAR_R : T.PILLAR_L;
    const top = room.tileAt(tx, ty - 1) !== me, bot = room.tileAt(tx, ty + 1) !== me && ty + 1 < room.h;
    const G = ['#3a2408', '#a87a1e', '#e8b840', '#fff4a0'];
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      const gx = (right ? 16 : 0) + px, wy = Y0 + py;
      let c = pillarColor(S, gx, wy);
      if (top && py < 6) { // capital / crown
        const cx = Math.abs(gx - 15.5);
        switch (S.top) {
          case 'rings': if (py === 0) c = gx === 0 || gx === 31 ? null : P[0]; else if (py < 4) c = gx === 0 || gx === 31 ? P[0] : (Math.floor(Math.hypot(cx, (py - 1.5) * 5) / 3) & 1) ? P[4] : P[5]; else if (py === 4) c = P[0]; break;
          case 'broken': { const jag = [0, 2, 1, 3, 1, 0, 2, 4, 2, 1, 0, 1, 3, 2, 0, 1][gx >> 1]; if (py < jag) c = null; else if (py === jag) c = P[0]; else if (py === jag + 1 && gx > 0 && gx < 31) c = P[4]; break; }
          case 'cut': if (py === 0) c = gx === 0 || gx === 31 ? null : P[0]; else if (py < 3) c = gx === 0 || gx === 31 ? P[0] : cx < 12 ? (py === 1 ? '#f8f0c0' : '#d8c888') : P[3]; else if (py === 3) c = P[0]; break;
          case 'flat': if (py === 0) c = P[0]; else if (py < 3) c = gx === 0 || gx === 31 ? P[0] : py === 1 ? P[4] : P[3]; else if (py === 3) c = P[1]; break;
          case 'capital': {
            const gold = S.gold ? G : null;
            if (py === 0) c = P[0]; else if (py === 1) c = gx === 0 || gx === 31 ? P[0] : gold ? gold[3] : P[4]; else if (py === 2) c = gx === 0 || gx === 31 ? P[0] : gold ? gold[2] : P[3]; else if (py === 3) c = gx === 0 || gx === 31 ? P[0] : gold ? gold[1] : P[1];
            else if (py === 4) c = P[0]; else if (py === 5 && gx > 0 && gx < 31) c = mod(gx, 4) === 1 ? P[1] : c;
            break;
          }
          case 'point': if (py < 4) { const hw = 3 + py * 4; c = cx > hw ? null : cx > hw - 1 ? P[0] : gx < 16 ? P[4] : P[2]; } else if (py === 4) c = P[0]; break;
          case 'moss': { const A = th.capPal; const d = 3 + Math.round(H(gx >> 1, ty, 96) * 2); if (py === 0) c = gx === 0 || gx === 31 ? null : A[0]; else if (py < d) c = gx === 0 || gx === 31 ? A[0] : py === 1 ? A[3] : A[2]; else if (py === d) c = A[1]; break; }
          case 'round': if (py === 0) c = cx < 10 ? P[0] : null; else if (py === 1) c = cx < 13 ? (cx > 11 ? P[0] : c) : null; else if (py === 2 && cx > 14) c = P[0]; break;
          case 'knob': if (py < 4) { const r = [8, 11, 13, 14][py]; c = cx > r + 1.5 ? null : cx > r ? P[0] : py === 0 ? P[0] : py === 1 ? G[3] : G[2]; } else if (py === 4) c = P[0]; break;
          case 'roll': if (py === 0) c = P[0]; else if (py < 4) { const rr = Math.hypot(cx * 0.4, (py - 2) * 1.6); c = gx === 0 || gx === 31 ? P[0] : mod(Math.floor(rr * 2), 2) ? P[5] : P[3]; } else if (py === 4) c = P[0]; break;
          case 'band': if (py === 0) c = P[0]; else if (py < 4) c = gx === 0 || gx === 31 ? P[0] : py === 1 ? '#d8d0c0' : '#8a8478'; else if (py === 4) c = P[0]; break;
          case 'beacon': if (py === 0) c = gx === 0 || gx === 31 ? null : P[0]; else if (py < 4) c = gx === 0 || gx === 31 ? P[0] : cx < 4 ? (py === 1 ? '#ffffff' : P[5]) : py === 1 ? P[4] : P[3]; else if (py === 4) c = P[0]; break;
          case 'flange': if (py === 0) c = P[0]; else if (py < 4) c = gx === 0 || gx === 31 ? P[0] : py === 1 ? P[4] : gx < 11 ? P[3] : gx < 23 ? P[2] : P[1]; else if (py === 4) c = P[0]; break;
          case 'polyps': { if (py < 4) { const ci = gx >> 2, lx = gx & 3, R = [['#e04a7a', '#ff9ab0'], ['#f08030', '#ffc070'], ['#e8c030', '#fff08a'], ['#30b8b0', '#8af0e0']][mod(ci + tx, 4)]; c = py === 0 ? (lx === 1 || lx === 2 ? P[0] : null) : py === 3 ? P[0] : lx === 0 || lx === 3 ? (py === 1 ? null : P[0]) : py === 1 ? R[1] : R[0]; } break; }
          case 'plume': if (py < 5) { const R = ['#5a0a1a', '#c8202c', '#ff5a5a', '#ffb0a0']; const f = mod(gx + py, 4); c = py === 0 ? (f === 0 ? R[0] : null) : gx === 0 || gx === 31 ? R[0] : f === 0 ? R[3] : f === 1 ? R[2] : R[1]; } else if (py === 5) c = P[0]; break;
          default: break;
        }
      }
      if (bot && py >= 13) { // base: a plinth or a flared root where the pillar meets the floor
        if (py === 13) c = P[0]; else c = gx === 0 || gx === 31 ? P[0] : py === 14 ? P[3] : P[1];
      }
      put(B, X0 + px, Y0 + py, c);
    }
  }

  // ---------------- spikes ----------------
  const SPIKE = {
    metal: { pal: ['#2a1631', '#7a7a9a', '#c0c0dc', '#ffffff'], shape: 'cone' },
    gold: { pal: ['#3a2408', '#a87a1e', '#f4c030', '#fff4a0'], shape: 'cone', base: ['#2a0610', '#7a0c1c', '#b81426'] },
    rusty: { pal: ['#1a0e0a', '#6a3a22', '#a8643a', '#e0a070'], shape: 'nail' },
    iron: { pal: ['#0a0a14', '#2a2e3e', '#4a5064', '#8a90a8'], shape: 'spear' },
    stone: { pal: ['#141420', '#4a4a5e', '#70708a', '#a4a4bc'], shape: 'stalag' },
    thorn: { pal: ['#1a0a14', '#5a1e2a', '#8a3a3a', '#f0d8b0'], shape: 'thorn' },
    crystal: { pal: ['#0e0a24', '#3e8ad0', '#7ad0ff', '#ffffff'], shape: 'shard' },
    crystalv: { pal: ['#0a0614', '#5a2aa0', '#a070ff', '#f0e0ff'], shape: 'shard' },
    ice: { pal: ['#141a3a', '#6aa0e0', '#b0dcff', '#ffffff'], shape: 'shard' },
    urchin: { pal: ['#1a0a20', '#5a2a6a', '#8a4aa0', '#d090ff'], shape: 'urchin' },
    candy: { pal: ['#5a0a1a', '#e83a44', '#ffffff', '#ffffff'], shape: 'candy' },
    pencil: { pal: ['#2a1a3a', '#e0a020', '#f8d040', '#fff4a0'], shape: 'pencil' },
    tech: { pal: ['#1a2434', '#28c0b8', '#a0fff4', '#ffffff'], shape: 'blade', base: ['#1a2434', '#6a7a90', '#b4c2d0'] },
    bone: { pal: ['#2a1e2a', '#a89a84', '#e4d8bc', '#ffffff'], shape: 'fang' },
  };
  function paintSpikes(B, X0, Y0, style, down) {
    const S = SPIKE[style] || SPIKE.metal, P = S.pal;
    const pt = (x, y, c) => { if (x >= 0 && x < 16 && y >= 0 && y < 16 && c !== undefined) put(B, X0 + x, Y0 + (down ? 15 - y : y), c); };
    // y counts from the top of an upward-pointing spike tile (base at the bottom)
    // tapered spike: cx = centre (pixel units), hw = half width at the base, h = height, flat = rows of straight sides
    const cone = (cx, hw, h, pal, base = 13, flat = 0, glint = true) => {
      for (let k = 0; k < h; k++) {
        const half = k < flat ? hw : hw * (1 - (k - flat) / (h - flat));
        for (let x = Math.floor(cx - hw - 1); x <= Math.ceil(cx + hw + 1); x++) {
          const dx = x + 0.5 - cx, a = Math.abs(dx);
          if (a > half + 0.35) continue;
          let c = a > half - 0.65 ? pal[0] : dx < -half * 0.3 ? pal[3] : dx < half * 0.25 ? pal[2] : pal[1];
          if (glint && c === pal[3] && k > h * 0.55 && dx < -half * 0.3 && a <= half - 0.65 && a > half - 1.65) c = '#ffffff';
          pt(x, base - k, c);
        }
      }
    };
    const baseStrip = (pal, rows = 2) => { for (let x = 0; x < 16; x++) { pt(x, 15, pal[0]); if (rows > 1) pt(x, 14, (x & 7) === 3 ? pal[2] || pal[1] : pal[1]); } };
    switch (S.shape) {
      case 'cone': cone(4, 4, 11, P); cone(12, 4, 11, P); baseStrip(S.base || [P[0], P[1], P[3]]); break;
      case 'nail': for (let s = 0; s < 3; s++) { const cx = 3 + s * 5, h = 9 + (s === 1 ? 2 : 0); for (let k = 0; k < h; k++) { pt(cx - 1, 13 - k, P[0]); pt(cx, 13 - k, k > h - 3 ? P[3] : P[2]); pt(cx + 1, 13 - k, P[0]); } pt(cx, 13 - h, P[0]); for (let x = -2; x <= 2; x++) { pt(cx + x, 13, P[0]); pt(cx + x, 12, x < 0 ? P[3] : P[1]); } } baseStrip([P[0], P[1], '#c86a3a']); break;
      case 'spear': for (let s = 0; s < 3; s++) { const cx = 2 + s * 5 + 1; for (let k = 0; k < 7; k++) { pt(cx - 1, 13 - k, P[0]); pt(cx, 13 - k, P[2]); pt(cx + 1, 13 - k, P[0]); } const tip = ['..o..', '.o3o.', 'o332o', 'o3221', '.o21.', '..o..']; tip.forEach((row, i) => { for (let j = 0; j < 5; j++) { const ch = row[j]; if (ch !== '.') pt(cx - 2 + j, 1 + i, ch === 'o' ? P[0] : P[+ch]); } }); } baseStrip([P[0], P[2], P[3]]); for (let x = 0; x < 16; x++) pt(x, 13, P[0]); break;
      case 'stalag': cone(3, 3, 8, P, 14); cone(13, 3, 9, P, 14); cone(8, 3.5, 13, P, 14); baseStrip([P[0], P[1], P[2]], 1); break;
      case 'thorn': {
        for (let x = 0; x < 16; x++) { pt(x, 15, P[0]); pt(x, 14, P[1]); pt(x, 13, (x % 5) === 2 ? P[3] : P[2]); pt(x, 12, P[0]); }
        // curved thorns hooking alternately left and right
        for (let s = 0; s < 3; s++) { const cx = 3 + s * 5, dir = s & 1 ? 1 : -1; for (let k = 0; k < 9; k++) { const half = Math.max(0, Math.round(2 * (1 - k / 9))), off = Math.round((k * k) / 30) * dir; for (let x = -half - 1; x <= half; x++) pt(cx + x + off, 11 - k, x === -half - 1 || x === half ? P[0] : x < 0 ? P[3] : P[1]); } pt(cx + Math.round(81 / 30) * dir, 2, P[0]); }
        break;
      }
      case 'shard': {
        const cs = [[2.5, 2.5, 10, 4], [7.5, 2.5, 7, 2], [10.5, 3, 13, 6], [14, 2, 8, 3]];
        for (const [cx, hw, h, fl] of cs) cone(cx, hw, h, P, 14, fl);
        for (let x = 0; x < 16; x++) { pt(x, 15, P[0]); pt(x, 14, (x & 3) === 1 ? P[3] : P[1]); }
        break;
      }
      case 'urchin': {
        // two sea urchins: a small round body bristling with long thin spines (dark root, pale tip)
        for (let s = 0; s < 2; s++) {
          const cx = 4 + s * 8, cy = 12.5;
          for (let a = 0; a < 7; a++) {
            const ang = Math.PI * (1 + a / 6) + (s ? 0.12 : -0.12) * (a & 1), len = a & 1 ? 6 : 8.5;
            for (let r = 2; r <= len; r += 0.4) {
              const x = Math.floor(cx + Math.cos(ang) * r), y = Math.floor(cy + Math.sin(ang) * r);
              if (y < 15) pt(x, y, r > len - 1.6 ? P[3] : r > len - 3.5 ? P[2] : P[1]);
            }
          }
          for (let y = -2; y <= 2; y++) for (let x = -3; x <= 2; x++) {
            const d = ((x + 0.5) * (x + 0.5)) / 9 + ((y + 0.5) * (y + 0.5)) / 6.2;
            if (d <= 1) pt(cx + x, Math.floor(cy) + y, d > 0.6 ? P[0] : x + y < -1 ? P[2] : P[1]);
          }
        }
        for (let x = 0; x < 16; x++) pt(x, 15, P[0]);
        break;
      }
      case 'candy': {
        for (const cx of [4, 12]) for (let k = 0; k < 12; k++) {
          const half = 4 * (1 - k / 12);
          for (let x = cx - 5; x <= cx + 5; x++) { const dx = x + 0.5 - cx, a = Math.abs(dx); if (a > half + 0.35) continue; const band = mod(k + Math.round(dx), 6) < 3; pt(x, 14 - k, a > half - 0.65 ? P[0] : band ? (dx < 0 ? '#ff7a7a' : P[1]) : (dx < 0 ? '#ffffff' : '#ecdce4')); }
        }
        for (let x = 0; x < 16; x++) pt(x, 15, P[0]);
        break;
      }
      case 'pencil': {
        const cols = [['#a01e2e', '#e03a44'], ['#1e5aa8', '#3a8ae0'], ['#1e7a3a', '#3ab85a']];
        for (let s = 0; s < 3; s++) {
          const cx = 3 + s * 5, R = cols[s];
          for (let k = 0; k < 6; k++) { pt(cx - 2, 14 - k, P[0]); pt(cx - 1, 14 - k, R[1]); pt(cx, 14 - k, R[1]); pt(cx + 1, 14 - k, R[0]); pt(cx + 2, 14 - k, P[0]); }
          const tip = [['o', '#f0c890', '#f0c890', '#c89a60', 'o'], ['.', 'o', '#f0c890', '#c89a60', 'o'], ['.', 'o', '#3a3a4a', 'o', '.'], ['.', '.', 'o', '.', '.']];
          tip.forEach((row, i) => row.forEach((ch, j) => { if (ch !== '.') pt(cx - 2 + j, 8 - i, ch === 'o' ? P[0] : ch); }));
        }
        for (let x = 0; x < 16; x++) pt(x, 15, P[0]);
        break;
      }
      case 'blade': cone(4, 3.5, 10, [S.base[0], P[1], P[2], P[3]]); cone(12, 3.5, 10, [S.base[0], P[1], P[2], P[3]]); baseStrip([S.base[0], S.base[1], P[2]]); break;
      case 'fang': for (let s = 0; s < 3; s++) { const cx = 3 + s * 5, h = 11 - (s & 1) * 3; for (let k = 0; k < h; k++) { const half = Math.max(0, Math.round(2.4 * (1 - k / h))); const off = Math.round((k / h) * (k / h) * 2) * (s === 0 ? -1 : 1); for (let x = -half - 1; x <= half; x++) pt(cx + x + off, 13 - k, x === -half - 1 || x === half ? P[0] : x < 0 ? P[3] : P[2]); } } baseStrip([P[0], '#3a2432', P[1]]); for (let x = 0; x < 16; x++) pt(x, 13, (x & 1) ? P[1] : P[0]); break;
      default: break;
    }
  }

  // ---------------- vines / chains ----------------
  const CHAINPAL = ['#1a1226', '#4a4a66', '#8a8aa8', '#d0d0e8'];
  function paintVine(B, X0, Y0, th, chain) {
    const st = chain ? 'chain' : th.chainVine ? 'chain' : th.vineStyle || 'leaf';
    const P = chain && !th.chainVine ? CHAINPAL : th.vine;
    if (st === 'chain') { // alternate links: a ring seen face-on, then one seen edge-on through it
      const CH = ['.oooo.', 'olmmdo', 'ol..do', 'ol..do', 'ommddo', '.oooo.', '.olmo.', '.olmo.'];
      const cm = { o: P[0], l: P[3], m: P[2], d: P[1] };
      for (let py = 0; py < 16; py++) { const row = CH[mod(Y0 + py, 8)]; for (let x = 0; x < 6; x++) { const ch = row[x]; if (ch !== '.') put(B, X0 + 5 + x, Y0 + py, cm[ch]); } }
      return;
    }
    if (st === 'rope') {
      for (let py = 0; py < 16; py++) {
        const wy = Y0 + py, tw = mod(wy, 4);
        put(B, X0 + 6, wy, P[0]); put(B, X0 + 10, wy, P[0]);
        for (let x = 7; x <= 9; x++) { const d = mod(x - 7 + tw, 4); put(B, X0 + x, wy, d === 0 ? P[0] : d === 1 ? P[3] : P[2]); }
        if (mod(wy, 48) < 4) { const k = mod(wy, 48); for (let x = 5; x <= 11; x++) put(B, X0 + x, wy, x === 5 || x === 11 || k === 0 || k === 3 ? P[0] : k === 1 ? P[3] : P[2]); }
      }
      return;
    }
    if (st === 'cable') {
      for (let py = 0; py < 16; py++) {
        const wy = Y0 + py;
        for (const [cx, ph, col] of [[7, 0, P[1]], [8, Math.PI, P[2]]]) { const x = cx + Math.round(Math.sin(wy * 0.4 + ph) * 1.5); put(B, X0 + x - 1, wy, P[0]); put(B, X0 + x, wy, col); put(B, X0 + x + 1, wy, P[0]); }
        if (mod(wy, 32) === 0) for (let x = 5; x <= 10; x++) put(B, X0 + x, wy, P[0]);
        if (mod(wy, 32) === 1) for (let x = 5; x <= 10; x++) put(B, X0 + x, wy, x === 5 || x === 10 ? P[0] : P[3]);
        if (mod(wy, 32) === 2) for (let x = 5; x <= 10; x++) put(B, X0 + x, wy, P[0]);
      }
      return;
    }
    if (st === 'kelp') {
      for (let py = 0; py < 16; py++) {
        const wy = Y0 + py, x = 7 + Math.round(Math.sin(wy * 0.25) * 2);
        put(B, X0 + x - 2, wy, P[0]); put(B, X0 + x - 1, wy, P[3]); put(B, X0 + x, wy, P[2]); put(B, X0 + x + 1, wy, P[2]); put(B, X0 + x + 2, wy, P[1]); put(B, X0 + x + 3, wy, P[0]);
        if (mod(wy, 12) === 5) { put(B, X0 + x + 4, wy, P[0]); put(B, X0 + x + 4, wy - 1, '#e8c040'); put(B, X0 + x + 5, wy - 1, P[0]); put(B, X0 + x + 4, wy - 2, P[0]); }
      }
      return;
    }
    for (let py = 0; py < 16; py++) {
      const x = 7 + Math.round(Math.sin((Y0 + py) * 0.4));
      put(B, X0 + x - 1, Y0 + py, P[0]); put(B, X0 + x, Y0 + py, P[2]); put(B, X0 + x + 1, Y0 + py, P[1]); put(B, X0 + x + 2, Y0 + py, P[0]);
      if ((Y0 + py) % 8 === 2) { // leaf
        const dir = ((Y0 + py) >> 3) % 2 ? 1 : -1;
        for (let k = 1; k <= 4; k++) { put(B, X0 + x + dir * (k + 1), Y0 + py - (k > 2 ? 1 : 0), k === 4 ? P[0] : P[3]); put(B, X0 + x + dir * (k + 1), Y0 + py + 1 - (k > 2 ? 1 : 0), P[1]); }
        put(B, X0 + x + dir * 2, Y0 + py - 1, P[0]); put(B, X0 + x + dir * 3, Y0 + py - 2, P[0]);
      }
    }
  }

  // ---------------- background walls ----------------
  function wallColor(th, wx, wy) {
    const P = th.bgwall;
    switch (th.wall || ((th.body === 'masonry' || th.body === 'metal' || th.decor === 'castle' || th.decor === 'lava') ? 'brick' : 'rubble')) {
      case 'brick': { const row = Math.floor(wy / 8), off = (row & 1) * 8, lx = mod(wx + off, 16), ly = mod(wy, 8); if (lx === 0 || ly === 0) return P[0]; if (ly === 1) return P[2]; return H(Math.floor((wx + off) / 16), row, 97) < 0.22 ? mix(P[1], P[0], 0.45) : P[1]; }
      case 'blocks': { const row = Math.floor(wy / 16), off = (row & 1) * 16, lx = mod(wx + off, 32), ly = mod(wy, 16); if (lx === 0 || ly === 0) return P[0]; if (ly === 1 || lx === 1) return P[2]; const g = CARVE[Math.floor(H(Math.floor((wx + off) / 32), row, 98) * CARVE.length)]; if (H(Math.floor((wx + off) / 32), row, 99) < 0.3 && lx >= 12 && lx < 20 && ly >= 4 && ly < 12 && g[ly - 4][lx - 12] === '#') return P[0]; return P[1]; }
      case 'planks': { const lx = mod(wx, 8), bi = Math.floor(wx / 8), seam = mod(wy + Math.floor(H(bi, 0, 100) * 64), 64); if (lx === 0 || seam === 0) return P[0]; if (lx === 1) return P[2]; if (seam === 4 && lx === 4) return P[0]; return P[1]; }
      case 'wallpaper': { const u = mod(wx, 16), v = mod(wy, 24), d = Math.abs(u - 8) + Math.abs(v - 12) * 0.66; if (u === 0) return P[0]; if (d < 2) return P[2]; if (d >= 5 && d < 6) return P[2]; if (d < 7 && ((u + v) & 1)) return mix(P[1], P[2], 0.5); return P[1]; }
      case 'curtain': { const f = Math.sin(wx * 0.4) + Math.sin(wx * 0.17) * 0.5; return f > 0.9 ? P[2] : f > 0.2 ? mix(P[1], P[2], 0.5) : f < -0.9 ? P[0] : P[1]; }
      case 'tentstripe': { const s = mod(wx, 24), f = Math.sin((s / 24) * Math.PI * 2); const red = s < 12; const base = red ? P[1] : P[2]; return f > 0.7 ? mix(base, '#ffffff', 0.15) : f < -0.7 ? mix(base, '#000000', 0.3) : base; }
      case 'panel': { const lx = mod(wx, 32), ly = mod(wy, 32); if (lx === 0 || ly === 0) return P[0]; if (lx === 1 || ly === 1) return P[2]; if ((lx === 28 || lx === 29) && ly > 4 && ly < 12 && H(Math.floor(wx / 32), Math.floor(wy / 32), 101) < 0.5) return ly < 8 ? (th.glow || P[2]) : P[0]; if (ly === 20 && lx > 4 && lx < 24) return P[0]; return P[1]; }
      case 'banner': {
        const bx = mod(wx, 96), row = Math.floor(wy / 16), lx = mod(wx + (row & 1) * 16, 32), ly = mod(wy, 16);
        if (bx >= 40 && bx < 56) { const R = ['#2a0610', '#7a0c1c', '#b81426']; if (bx === 40 || bx === 55) return '#3a2408'; if (bx === 41 || bx === 54) return '#d8a428'; const e = mod(wy, 64); if (e > 20 && e < 32 && Math.abs(bx - 47.5) + Math.abs(e - 26) < 5) return Math.abs(bx - 47.5) + Math.abs(e - 26) < 3 ? '#fff08a' : '#d8a428'; return bx < 46 ? R[2] : R[1]; }
        if (lx === 0 || ly === 0) return P[0]; if (ly === 1) return P[2]; const v = lowf(wx, wy, 102, 9); if (Math.abs(v - 0.5) < 0.03) return P[2]; return P[1];
      }
      default: { // rubble: staggered boulders, dark gaps, a rim on each boulder's upper left
        const row = Math.floor(wy / 10), cx = Math.floor((wx + (row & 1) * 6) / 12);
        const ox = cx * 12 - (row & 1) * 6 + 6 + Math.round((H(cx, row, 92) - 0.5) * 2), oy = row * 10 + 5;
        const rx = 5 + (H(cx, row, 93) < 0.5 ? 0 : 1), ry = 4;
        const dx = (wx - ox) / rx, dy = (wy - oy) / ry, d = dx * dx + dy * dy;
        if (d > 1) return P[0];
        if (d > 0.62 && dx + dy < -0.3) return P[2];
        if (d > 0.7 && dx + dy > 0.4) return P[0];
        return P[1];
      }
    }
  }
  function paintBgWall(B, X0, Y0, th) { for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) put(B, X0 + px, Y0 + py, wallColor(th, X0 + px, Y0 + py)); }
  // lit frame where a background wall meets an opening (windows)
  function paintBgEdge(B, room, tx, ty, th) {
    const P = th.bgwall, X0 = tx * TS, Y0 = ty * TS;
    const open = (x, y) => x >= 0 && y >= 0 && x < room.w && y < room.h && !room.bgAt(x, y);
    const rim = th.rim || '#5a4a6a';
    if (open(tx, ty + 1)) for (let px = 0; px < 16; px++) { put(B, X0 + px, Y0 + 12, P[0]); put(B, X0 + px, Y0 + 13, rim); put(B, X0 + px, Y0 + 14, P[2]); put(B, X0 + px, Y0 + 15, P[0]); }
    if (open(tx, ty - 1)) for (let px = 0; px < 16; px++) { put(B, X0 + px, Y0, P[0]); put(B, X0 + px, Y0 + 1, mix(rim, P[0], 0.5)); put(B, X0 + px, Y0 + 2, P[0]); }
    if (open(tx + 1, ty)) for (let py = 0; py < 16; py++) { put(B, X0 + 13, Y0 + py, P[0]); put(B, X0 + 14, Y0 + py, mix(rim, P[1], 0.4)); put(B, X0 + 15, Y0 + py, P[0]); }
    if (open(tx - 1, ty)) for (let py = 0; py < 16; py++) { put(B, X0, Y0 + py, P[0]); put(B, X0 + 1, Y0 + py, rim); put(B, X0 + 2, Y0 + py, P[0]); }
  }

  // the fake-wall sprite copies one tile of ground interior; pick the candidate whose mean colour and texture
  // are closest to the ground's typical look, so a secret wall does not stand out as a dark or flat square
  function fakeOrigin(th) {
    const cands = [];
    for (let k = 0; k < 14; k++) {
      const ox = 16 * (40 + k * 7), oy = 16 * (18 + ((k * 5) % 9));
      let r = 0, g = 0, bl = 0, r2 = 0;
      for (let py = 0; py < 16; py += 2) for (let px = 0; px < 16; px += 2) {
        const h = bodyColor(th, ox + px, oy + py), n = parseInt(h.slice(1, 7), 16);
        const cr = n >> 16, cg = (n >> 8) & 255, cb = n & 255, l = cr + cg + cb;
        r += cr; g += cg; bl += cb; r2 += l * l;
      }
      const m = [r / 64, g / 64, bl / 64], ml = m[0] + m[1] + m[2];
      cands.push({ ox, oy, m, sd: Math.sqrt(Math.max(0, r2 / 64 - ml * ml)) });
    }
    const avg = [0, 1, 2].map((i) => cands.reduce((a, c) => a + c.m[i], 0) / cands.length);
    const sds = cands.map((c) => c.sd).sort((a, b) => a - b), msd = sds[sds.length >> 1];
    let best = cands[0], bs = Infinity;
    for (const c of cands) { const sc = Math.abs(c.m[0] - avg[0]) + Math.abs(c.m[1] - avg[1]) + Math.abs(c.m[2] - avg[2]) + Math.abs(c.sd - msd) * 0.5; if (sc < bs) { bs = sc; best = c; } }
    return [best.ox, best.oy];
  }

  // ---------------- prerender a room ----------------
  J.tiles = {
    T, SOLID, GROUNDLIKE, DYNAMIC, CHARMAP, THEMES,
    prerender(room) {
      const th = THEMES[room.theme] || THEMES.meadow;
      const B = makeBuf(room.w * TS, room.h * TS);
      const back = makeBuf(room.w * TS, room.h * TS);
      const depth = groundDepth(room);
      for (let ty = 0; ty < room.h; ty++) for (let tx = 0; tx < room.w; tx++) {
        const t = room.tileAt(tx, ty);
        const X0 = tx * TS, Y0 = ty * TS;
        if (room.bgAt(tx, ty)) { paintBgWall(back, X0, Y0, th); paintBgEdge(back, room, tx, ty, th); }
        switch (t) {
          case T.GROUND: case T.SAND: {
            const r = paintGround(B, room, tx, ty, th, depth);
            if (r.capped && room.tileAt(tx, ty - 1) === T.EMPTY) paintDecor(B, room, tx, ty - 1, th);
            if (!r.nb.d && room.tileAt(tx, ty + 1) === T.EMPTY && ty + 1 < room.h) paintUnder(B, tx, ty + 1, th);
            break;
          }
          case T.HARD: paintHard(B, X0, Y0, th.hard, th.hardStyle, th, tx * 7 + ty * 13); break;
          case T.ONEWAY: paintOneway(B, room, tx, ty, th); break;
          case T.PILLAR_L: paintPillar(B, room, tx, ty, th, false); break;
          case T.PILLAR_R: paintPillar(B, room, tx, ty, th, true); break;
          case T.SPIKES: paintSpikes(B, X0, Y0, th.spike, false); break;
          case T.SPIKES_DOWN: paintSpikes(B, X0, Y0, th.spike, true); break;
          case T.VINE: paintVine(B, X0, Y0, th, false); break;
          case T.CHAIN: paintVine(B, X0, Y0, th, true); break;
          case T.ICE: paintIce(B, X0, Y0); break;
          default: break;
        }
      }
      room.backCanvas = bufToCanvas(back);
      room.terrainCanvas = bufToCanvas(B);
    },
    // a moving-platform strip in the theme's one-way ledge style: wTiles wide, the ledge's top h rows
    // (cached per theme/size; for engine code that wants platforms to match the level's ledges)
    strips: {},
    platformStrip(themeName, wTiles, h = 8) {
      const key = themeName + '|' + wTiles + '|' + h;
      if (this.strips[key]) return this.strips[key];
      const th = THEMES[themeName] || THEMES.meadow;
      const full = makeBuf(wTiles * TS, TS);
      const row = { tileAt: (x, y) => (y === 0 && x >= 0 && x < wTiles ? T.ONEWAY : T.EMPTY) };
      for (let tx = 0; tx < wTiles; tx++) paintOneway(full, row, tx, 0, th);
      const B = makeBuf(wTiles * TS, h);
      B.d.set(full.d.subarray(0, wTiles * TS * h));
      return (this.strips[key] = bufToCanvas(B));
    },
    // sprites for dynamic tiles, per theme
    sprites: {},
    getSprites(themeName) {
      if (this.sprites[themeName]) return this.sprites[themeName];
      const th = THEMES[themeName] || THEMES.meadow;
      const S = {};
      const mk = (fn) => { const b = makeBuf(16, 16); fn(b); return bufToCanvas(b); };
      S.brick = mk((b) => paintBrick(b, th));
      S.lucky = [0, 1, 2, 3].map((f) => mk((b) => paintLucky(b, f === 3 ? -1 : f, false)));
      S.used = mk((b) => paintLucky(b, -1, true));
      S.hard = mk((b) => paintHard(b, 0, 0, th.hard, th.hardStyle, th, 3));
      S.crumble = [0, 1, 2].map((stg) => mk((b) => paintCrumble(b, th, stg)));
      S.cracked = mk((b) => paintCracked(b, th));
      // fake wall: the ground interior, grid-aligned so tiled patterns line up with the real ground
      S.fake = mk((b) => { const [ox, oy] = fakeOrigin(th); for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) put(b, px, py, bodyColor(th, px + ox, py + oy)); });
      S.conv = [0, 1, 2, 3].map((f) => mk((b) => paintConveyor(b, th, f)));
      this.sprites[themeName] = S;
      return S;
    },
  };

  // ---------------- dynamic tile painters ----------------
  function paintBrick(b, th) {
    const P = th.brick, st = th.brickStyle;
    if (st === 'crate') { paintHard(b, 0, 0, P, 'crate', th, 1); return; }
    if (st === 'choc') { paintHard(b, 0, 0, P, 'choc', th, 1); return; }
    if (st === 'toy') {
      for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
        let c = bevel(P, px, py);
        if (c === undefined) { const lx = mod(px - 2, 6), ly = mod(py - 2, 6); c = P[2]; if (px > 1 && py > 1 && px < 14 && py < 14 && lx < 4 && ly < 4) { const d = (lx - 1.5) * (lx - 1.5) + (ly - 1.5) * (ly - 1.5); c = d < 1.6 ? (lx + ly < 3 ? '#ffffff' : P[3]) : d < 3.2 ? P[1] : P[2]; } }
        put(b, px, py, c);
      }
      return;
    }
    if (st === 'tech') {
      for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
        let c = bevel(P, px, py);
        if (c === undefined) { c = P[2]; if (py === 7 || py === 8) c = px > 2 && px < 13 ? (py === 7 ? '#ffffff' : P[3]) : P[1]; if ((px === 3 || px === 12) && (py === 3 || py === 12)) c = P[0]; if (py > 9 && py < 13 && px > 4 && px < 11 && (px & 1)) c = P[1]; }
        put(b, px, py, c);
      }
      return;
    }
    // classic bricks: lit tops, mortar shadow under each course, a chip here and there
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      const row = py >> 2, ly = py & 3, split = (row & 1) ? [4, 12] : [0, 8];
      const lx = mod(px - split[0], 8);
      let c = P[2];
      if (ly === 0 || lx === 0) c = P[0];
      else if (ly === 1 && lx < 7) c = lx === 1 ? mix(P[3], '#ffffff', 0.25) : P[3];
      else if (ly === 3 || lx === 7) c = P[1];
      if (ly === 2 && lx === 3 + (row & 1) * 2 && row !== 1) c = mix(P[2], P[1], 0.5);
      if (px === 0 || py === 0) c = P[0];
      if (px === 15 || py === 15) c = P[0];
      if (py === 14 && px > 0 && px < 15) c = P[1];
      put(b, px, py, c);
    }
  }
  // lucky block: gold, bevelled, a star stamped in it; frames 0-2 sweep a shine across
  function paintLucky(b, f, used) {
    const G = used ? ['#2a1631', '#4a2e24', '#6e4632', '#8e6244', '#a87a54'] : ['#2a1631', '#b86410', '#f0a824', '#ffd860', '#fff4c0'];
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      let c = G[2];
      if (px === 0 || py === 0 || px === 15 || py === 15) c = G[0];
      else if ((px === 1 && py === 14) || (px === 14 && py === 1)) c = G[2];
      else if (px === 1 || py === 1) c = G[4];
      else if (px === 14 || py === 14) c = G[1];
      else if (px === 2 || py === 2) c = G[3];
      else if (px === 13 || py === 13) c = mix(G[1], G[2], 0.5);
      if ((px === 0 || px === 15) && (py === 0 || py === 15)) c = null;
      for (const [cx, cy] of [[3, 3], [11, 3], [3, 11], [11, 11]]) { if (px === cx && py === cy) c = G[4]; else if (px === cx + 1 && py === cy + 1) c = G[1]; }
      if (!used && f >= 0 && px > 1 && py > 1 && px < 14 && py < 14) { const d = px + py - (f * 9 + 2); if (d === 0) c = '#fffbe4'; else if (d === 1) c = mix(G[3], '#ffffff', 0.55); }
      put(b, px, py, c);
    }
    if (!used) {
      const star = ['...#...', '...#...', '.#####.', '..###..', '..#.#..', '.#...#.'];
      star.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') put(b, 5 + x, 6 + y, '#a85a0c'); });
      star.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') put(b, 4 + x, 5 + y, y < 2 || (y === 2 && x < 4) ? '#ffffff' : '#fffbe8'); });
    } else {
      // dull dents where the star was
      for (const [x, y] of [[7, 5], [7, 6], [5, 7], [9, 7], [6, 9], [8, 9]]) { put(b, x, y, G[1]); put(b, x + 1, y + 1, G[3]); }
    }
  }
  function paintCrumble(b, th, stg) {
    const P = th.crumble || [th.brick[0], mix(th.brick[1], '#8a7a6a', 0.4), mix(th.brick[2], '#b8a08a', 0.4), mix(th.brick[3], '#e8d0b0', 0.4)];
    const cr1 = [[10, 2], [10, 3], [9, 4], [8, 4], [7, 4], [6, 5], [10, 5], [11, 6], [11, 7]];
    const cr2 = [[3, 2], [3, 3], [4, 4], [3, 5], [4, 6], [12, 2], [13, 3], [12, 4], [14, 5], [13, 6], [7, 6], [7, 7]];
    for (let py = 0; py < 10; py++) for (let px = 0; px < 16; px++) {
      let c = P[2];
      if (py === 0 || py === 9 || px === 0 || px === 15) c = P[0]; else if (py === 1) c = px === 1 ? P[2] : P[3]; else if (py === 8) c = P[1]; else if (px === 1) c = P[3]; else if (px === 14) c = P[1];
      if ((px === 5 || px === 10) && py > 1 && py < 8 && !(px === 10 && stg >= 1)) c = (py & 1) ? P[1] : P[2];
      if (py > 2 && py < 7 && H(px, py, 103) < 0.12) c = P[1];
      if ((px === 0 || px === 15) && (py === 0 || py === 9)) c = null;
      put(b, px, py, c);
    }
    if (stg >= 1) cr1.forEach(([x, y]) => { put(b, x, y, P[0]); put(b, x + 1, y + 1, P[3]); });
    if (stg >= 2) { cr2.forEach(([x, y]) => put(b, x, y, P[0])); put(b, 0, 9, null); put(b, 1, 9, null); put(b, 15, 8, null); put(b, 15, 9, null); put(b, 14, 9, null); put(b, 7, 9, null); put(b, 8, 9, null); }
    // dust specks under a crumbling slab
    if (stg >= 1) { put(b, 4, 11, P[2]); put(b, 11, 12, P[1]); }
    if (stg >= 2) { put(b, 7, 12, P[2]); put(b, 2, 13, P[1]); put(b, 13, 14, P[2]); }
  }
  function paintCracked(b, th) {
    const P = th.bodyPal;
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      let c = bodyColor(th, px + 16 * 32, py + 16 * 32);
      if (px === 0 || py === 0 || px === 15 || py === 15) c = P[0]; else if (px === 1 || py === 1) c = P[3]; else if (px === 14 || py === 14) c = P[1];
      put(b, px, py, c);
    }
    const cr = [[7, 1], [7, 2], [6, 3], [6, 4], [7, 5], [8, 6], [8, 7], [7, 8], [6, 9], [5, 10], [4, 11], [4, 12], [9, 7], [10, 8], [11, 8], [12, 9], [13, 9], [8, 9], [9, 10], [9, 11], [10, 12], [10, 13], [5, 6], [4, 6], [3, 7], [2, 7]];
    cr.forEach(([x, y]) => put(b, x, y, P[0]));
    cr.forEach(([x, y]) => { if ((x + y) % 2 === 0) put(b, x + 1, y, P[3]); });
  }
  function paintConveyor(b, th, f) {
    const P = th.hard, K = ['#0c0e18', '#1e2230', '#2e3446'], Y = ['#a86a08', '#ffc020', '#fff0a0'];
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      let c = P[2];
      if (py === 0 || py === 15 || px === 0 || px === 15) c = K[0];
      else if (py <= 4) { // rubber belt with bright cleats that travel as the frames advance
        const m = mod(px - f * 2, 8);
        c = py === 4 ? K[0] : py === 1 ? K[2] : K[1];
        if (m < 2 && py < 4) c = py === 1 ? Y[2] : m === 0 ? Y[1] : Y[0];
      } else if (py === 5) c = P[3];
      else if (py >= 7 && py <= 12) { // two rollers with spinning spokes
        for (const rx of [4, 11]) { const dx = px - rx, dy = py - 9.5, d = dx * dx + dy * dy; if (d < 8) { c = d > 4.8 ? K[0] : (mod(Math.round(Math.atan2(dy, dx) * 2 / Math.PI + f), 2) === 0 ? P[3] : K[2]); if (d < 0.6) c = Y[1]; } }
      } else if (py === 13 || py === 14) c = P[1];
      put(b, px, py, c);
    }
  }

  J.tiles.bodyColor = bodyColor;
  J.tiles.C = C;
})();
