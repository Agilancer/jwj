'use strict';
/* Side-scrolling shooter stages: J.ui.shmup. Five auto-scrolling stages, each with its own ride,
   scenery, enemy cast, data-authored waves and a multi-part boss.
   Debug query params: scene=shmup&i=N, t=<seconds>, boss=1, phase=2|3, lvl=1..3, wpn=spread|rapid|pierce,
   opt=0..2, god=1, auto=1 (autopilot), ff=1..8 (fast-forward steps per frame). */
(() => {
  const A = J.art, F = J.font, ui = J.ui, text = ui.text, panel = ui.panel;
  const OUT = '#2a1631', TAU = Math.PI * 2;
  const clamp = J.clamp, rr = J.rr, lerp = J.lerp;
  const Q = J.params;
  const VW = () => J.view.w, VH = () => J.view.h;
  // newer sound names fall back to existing ones until the audio table provides them (needs J.audio.SFX exported)
  const SFX_ALT = { boom: 'cannon', bubble: 'pop', charge: 'magnet', clank: 'bump', growl: 'roar', laser: 'fire', splash: 'thud', swish: 'dash', thunder: 'giant', warp: 'secret', whoosh: 'dash', zap: 'fire' };
  const sfx = (n) => { const T = J.audio.SFX; J.audio.play(SFX_ALT[n] && !(T && T[n]) ? SFX_ALT[n] : n); };
  const mk = J.makeCanvas;
  const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let G = null;

  // =====================================================================================
  // ENEMY KINDS
  // =====================================================================================
  const K = {};
  const defK = (name, o) => { K[name] = Object.assign({ name, f: 2, fr: 10, hp: 1, beh: 'fly', spd: 1.15, sc: 100, hw: 6, hh: 5 }, o); };
  // --- 1 Skyward Dash
  defK('gull', { s: 'sh1_gull', fr: 8, hw: 6, hh: 4 });
  defK('puff', { s: 'sh1_puff', hp: 2, beh: 'sine', spd: 0.8, amp: 18, sc: 150, hw: 5, hh: 8, fr: 20 });
  defK('dart', { s: 'sh1_dart', hp: 2, beh: 'dive', sc: 200, hw: 7, hh: 3, fr: 4 });
  defK('nimb', { s: 'sh1_nimb', hp: 4, beh: 'shooter', fire: 'aim', rate: 95, volleys: 3, sc: 300, hw: 8, hh: 6, fr: 16 });
  defK('gyro', { s: 'sh1_gyro', hp: 16, beh: 'tank', fire: 'aim3', rate: 130, spd: 0.4, sc: 800, hw: 9, hh: 9, fr: 3 });
  defK('kite', { s: 'sh1_kite', hp: 2, beh: 'behind', spd: 1.7, sc: 200, fr: 12 });
  defK('isle', { s: 'sh1_isle', f: 1, beh: 'static', armor: true, hp: 1e9, hw: 17, hh: 7, sc: 0 });
  defK('tur1', { s: 'sh1_tur', beh: 'turret', hp: 5, fire: 'aim', rate: 115, sc: 300, hw: 7, hh: 6 });
  defK('carry1', { s: 'sh1_carry', hp: 3, beh: 'sine', spd: 0.7, amp: 8, carrier: true, sc: 300, hw: 7, hh: 9, fr: 14 });
  defK('mid1', { s: 'sh1_mid', hp: 70, beh: 'mid', sc: 3000, hw: 19, hh: 12, fr: 3, fire: 'aim3' });
  // --- 2 Deep Dive
  defK('fish', { s: 'sh2_fish', fr: 9, hw: 6, hh: 4, spd: 1.2 });
  defK('jelly', { s: 'sh2_jelly', hp: 2, beh: 'sine', spd: 0.7, amp: 22, sc: 150, hw: 5, hh: 6, fr: 18 });
  defK('urch', { s: 'sh2_urch', hp: 12, beh: 'fly', spd: 0.55, sc: 400, hw: 7, hh: 7, fr: 24 });
  defK('squid', { s: 'sh2_squid', hp: 4, beh: 'shooter', fire: 'aim', rate: 90, volleys: 3, sc: 300, hw: 6, hh: 7, fr: 16 });
  defK('shark', { s: 'sh2_shark', hp: 3, beh: 'dive', sc: 250, hw: 10, hh: 4, fr: 6 });
  defK('clam', { s: 'sh2_clam', beh: 'turret', hp: 5, fire: 'aim', rate: 105, sc: 300, hw: 7, hh: 5 });
  defK('eel', { s: 'sh2_eel', hp: 2, beh: 'behind', spd: 1.8, sc: 200, hw: 10, hh: 3, fr: 8 });
  defK('block2', { s: 'sh2_block', f: 1, beh: 'static', hp: 4, hw: 8, hh: 8, sc: 50, block: true });
  defK('carry2', { s: 'sh2_carry', hp: 3, beh: 'sine', spd: 0.7, amp: 8, carrier: true, sc: 300, hw: 8, hh: 7, fr: 14 });
  defK('mid2', { s: 'sh2_mid', hp: 80, beh: 'mid', sc: 3000, hw: 17, hh: 14, fr: 12, fire: 'ring6' });
  // --- 3 Midnight Flight
  defK('bat', { s: 'sh3_bat', fr: 7, hw: 6, hh: 4, spd: 1.3 });
  defK('ghost', { s: 'sh3_ghost', hp: 2, beh: 'sine', spd: 0.85, amp: 22, sc: 150, hw: 5, hh: 7, fr: 16, fade: true });
  defK('jack', { s: 'sh3_jack', hp: 4, beh: 'shooter', fire: 'aim', rate: 90, volleys: 3, sc: 300, hw: 7, hh: 6, fr: 12 });
  defK('witch', { s: 'sh3_witch', hp: 2, beh: 'dive', sc: 250, hw: 8, hh: 5, fr: 6 });
  defK('skull', { s: 'sh3_skull', hp: 16, beh: 'tank', fire: 'aim3', rate: 120, spd: 0.4, sc: 800, hw: 8, hh: 8, fr: 12 });
  defK('crow', { s: 'sh3_crow', hp: 2, beh: 'behind', spd: 1.8, sc: 200, fr: 7 });
  defK('tower', { s: 'sh3_tower', f: 1, beh: 'static', armor: true, hp: 1e9, hw: 7, hh: 24, sc: 0 });
  defK('garg3', { s: 'sh3_garg', beh: 'turret', hp: 6, fire: 'aim', rate: 105, sc: 300, hw: 7, hh: 6 });
  defK('carry3', { s: 'sh3_carry', hp: 3, beh: 'sine', spd: 0.7, amp: 8, carrier: true, sc: 300, hw: 7, hh: 8, fr: 10 });
  defK('mid3', { s: 'sh3_mid', hp: 85, beh: 'mid', sc: 3000, hw: 16, hh: 16, fr: 14, fire: 'fan5' });
  // --- 4 Asteroid Run
  defK('ufo', { s: 'sh4_ufo', fr: 6, hw: 7, hh: 4, spd: 1.35 });
  defK('drone', { s: 'sh4_drone', hp: 2, beh: 'sine', spd: 1.0, amp: 24, sc: 150, hw: 5, hh: 5, fr: 5 });
  defK('rockL', { s: 'sh4_rockL', f: 1, hp: 8, beh: 'roid', sc: 200, hw: 11, hh: 10, split: 'rockM' });
  defK('rockM', { s: 'sh4_rockM', f: 1, hp: 3, beh: 'roid', sc: 100, hw: 6, hh: 6, split: 'rockS' });
  defK('rockS', { s: 'sh4_rockS', f: 1, hp: 1, beh: 'roid', sc: 50, hw: 3, hh: 3 });
  defK('seek', { s: 'sh4_seek', hp: 2, beh: 'dive', sc: 250, hw: 8, hh: 3, fr: 4 });
  defK('gun', { s: 'sh4_gun', hp: 5, beh: 'shooter', fire: 'aim', rate: 80, volleys: 4, sc: 350, hw: 9, hh: 6, fr: 8 });
  defK('orb', { s: 'sh4_orb', hp: 18, beh: 'tank', fire: 'ring6', rate: 130, spd: 0.4, sc: 800, hw: 9, hh: 9, fr: 10 });
  defK('comet', { s: 'sh4_comet', hp: 2, beh: 'behind', spd: 2.0, sc: 200, fr: 4 });
  defK('pylon', { s: 'sh4_pylon', beh: 'static', hp: 6, hw: 5, hh: 7, sc: 300, fr: 12 });
  defK('block4', { s: 'sh4_block', f: 1, beh: 'static', hp: 4, hw: 8, hh: 8, sc: 50, block: true });
  defK('carry4', { s: 'sh4_carry', hp: 3, beh: 'sine', spd: 0.7, amp: 8, carrier: true, sc: 300, hw: 8, hh: 7, fr: 14 });
  defK('mid4', { s: 'sh4_mid', hp: 90, beh: 'mid', sc: 3000, hw: 20, hh: 11, fr: 8, fire: 'aim3' });
  // --- 5 Storm the Dominion
  defK('imp', { s: 'sh5_imp', fr: 7, hw: 5, hh: 5, spd: 1.35 });
  defK('wisp', { s: 'sh5_wisp', hp: 2, beh: 'sine', spd: 1.0, amp: 24, sc: 150, hw: 4, hh: 5, fr: 6 });
  defK('blob', { s: 'sh5_blob', hp: 2, beh: 'hop', sc: 200, hw: 5, hh: 5, fr: 8 });
  defK('vult', { s: 'sh5_vult', hp: 3, beh: 'dive', sc: 250, hw: 9, hh: 5, fr: 6 });
  defK('garg', { s: 'sh5_garg', hp: 5, beh: 'shooter', fire: 'aim3', rate: 95, volleys: 3, sc: 350, hw: 8, hh: 7, fr: 10 });
  defK('tur5', { s: 'sh5_tur', beh: 'turret', hp: 6, fire: 'aim', rate: 95, sc: 300, hw: 6, hh: 6 });
  defK('golem', { s: 'sh5_golem', hp: 20, beh: 'tank', fire: 'fan5', rate: 125, spd: 0.4, sc: 800, hw: 10, hh: 10, fr: 14 });
  defK('ebat', { s: 'sh5_bat', hp: 2, beh: 'behind', spd: 2.0, sc: 200, fr: 6 });
  defK('block5', { s: 'sh5_block', f: 1, beh: 'static', hp: 5, hw: 8, hh: 8, sc: 50, block: true });
  defK('carry5', { s: 'sh5_carry', hp: 3, beh: 'sine', spd: 0.7, amp: 8, carrier: true, sc: 300, hw: 8, hh: 7, fr: 8 });
  defK('mid5', { s: 'sh5_mid', hp: 100, beh: 'mid', sc: 3000, hw: 18, hh: 13, fr: 12, fire: 'fan5' });
  // boss minions
  defK('sbat', { s: 'sh3_bat', hp: 1, beh: 'swarm', sc: 50, hw: 5, hh: 4, fr: 4 });
  defK('msl', { s: 'sb4_msl', hp: 2, beh: 'homing', sc: 100, hw: 5, hh: 5, fr: 3 });

  // =====================================================================================
  // STAGES: waves as data.  [seconds, type, kind, opts]   y values are fractions of the open lane
  // =====================================================================================
  const STAGE = {
    1: {
      ride: 1, speed: 0.7, cap: 8, bs: 0.95, songs: ['shmup', 'sky', 'meadows'], bossName: 'CAPTAIN THUNDERHEAD',
      drops: ['weapon', 'option', 'weapon', 'shield', 'special', 'weapon', 'option'],
      ev: [
        [2.5, 'line', 'gull', { y: 0.3, n: 4 }], [6.5, 'line', 'gull', { y: 0.7, n: 4 }],
        [9.5, 'coins', 'sine', { y: 0.5, n: 9 }], [12.5, 'line', 'puff', { y: 0.4, n: 4, gap: 34 }],
        [17, 'one', 'carry1', { y: 0.3 }], [20, 'vee', 'gull', { y: 0.55, n: 5 }],
        [25, 'one', 'nimb', { y: 0.25 }], [28, 'line', 'gull', { y: 0.75, n: 5 }],
        [32, 'coins', 'arc', { y: 0.35, n: 8 }], [34.5, 'line', 'puff', { y: 0.62, n: 5, gap: 30 }],
        [40, 'msg', 'WATCH FOR DIVERS!'], [40.5, 'one', 'dart', { y: 0.3 }], [43, 'one', 'dart', { y: 0.7 }],
        [46, 'static', 'isle', { y: 0.8, child: ['tur1', -2, -14] }], [47, 'coins', 'line', { y: 0.45, n: 6 }],
        [51, 'line', 'gull', { y: 0.2, n: 4 }], [53, 'one', 'dart', { y: 0.6 }],
        [56, 'one', 'nimb', { y: 0.7 }], [57.5, 'one', 'nimb', { y: 0.28 }],
        [61, 'check'], [61.5, 'one', 'carry1', { y: 0.5 }], [63, 'coins', 'sine', { y: 0.5, n: 12 }],
        [68, 'msg', 'BEHIND YOU!'], [68, 'behind', 'kite', { y: 0.25, n: 1 }], [70.5, 'behind', 'kite', { y: 0.75, n: 1 }],
        [73, 'one', 'gyro', { y: 0.5 }], [76, 'line', 'gull', { y: 0.2, n: 3 }],
        [80, 'vee', 'gull', { y: 0.4, n: 5 }], [82, 'behind', 'kite', { y: 0.82, n: 2 }],
        [85, 'static', 'isle', { y: 0.3, child: ['tur1', -2, -14] }], [86, 'line', 'puff', { y: 0.7, n: 4, gap: 30 }],
        [91, 'pincer', 'gull', { n: 4 }], [95, 'one', 'dart', { y: 0.25 }], [96, 'one', 'dart', { y: 0.5 }], [97, 'one', 'dart', { y: 0.75 }],
        [99, 'one', 'nimb', { y: 0.5 }], [102, 'one', 'carry1', { y: 0.4 }],
        [105, 'mid', 'mid1'], [121, 'coins', 'sine', { y: 0.5, n: 10 }], [126, 'boss'],
      ],
    },
    2: {
      ride: 2, speed: 0.7, cap: 10, bs: 1.0, songs: ['shmup', 'caverns', 'sky'], bossName: 'GLIMMERJAW',
      drops: ['weapon', 'option', 'shield', 'weapon', 'special', 'weapon', 'option'],
      terrain: [[0, 0, 0.07], [36, 0, 0.07], [44, 0.12, 0.16], [58, 0.17, 0.2], [68, 0.1, 0.12], [76, 0, 0.07], [90, 0, 0.07], [98, 0.15, 0.19], [112, 0.19, 0.21], [120, 0.08, 0.1], [126, 0, 0.07], [200, 0, 0.07]],
      ev: [
        [2.5, 'line', 'fish', { y: 0.3, n: 5 }], [6.5, 'line', 'fish', { y: 0.7, n: 5 }],
        [9.5, 'coins', 'sine', { y: 0.5, n: 9 }], [12.5, 'line', 'jelly', { y: 0.45, n: 4, gap: 32 }],
        [17, 'one', 'carry2', { y: 0.35 }], [20, 'vee', 'fish', { y: 0.5, n: 5 }],
        [24.5, 'one', 'squid', { y: 0.3 }], [28, 'msg', 'TORPEDO SHARK!'], [28.5, 'one', 'shark', { y: 0.5 }],
        [31.5, 'line', 'fish', { y: 0.75, n: 4 }], [33, 'one', 'squid', { y: 0.3 }],
        [36, 'coins', 'line', { y: 0.55, n: 8 }], [40.5, 'turret', 'clam', { side: 'floor' }], [44, 'turret', 'clam', { side: 'ceil' }],
        [46.5, 'line', 'jelly', { y: 0.5, n: 4, gap: 32 }], [50, 'turret', 'clam', { side: 'floor' }], [51, 'line', 'fish', { y: 0.3, n: 4 }],
        [54.5, 'col', 'urch', { y0: 0.2, y1: 0.8, n: 3, skip: 1 }], [58, 'one', 'shark', { y: 0.3 }], [59.5, 'one', 'shark', { y: 0.7 }],
        [62, 'wind', '', { fy: -0.55, dur: 300, label: 'CURRENT!' }], [63.5, 'coins', 'line', { y: 0.8, n: 8 }], [65, 'line', 'fish', { y: 0.25, n: 4 }],
        [69, 'blocks', 'block2', { cols: 2, item: 'weapon' }],
        [74, 'check'], [75, 'one', 'carry2', { y: 0.5 }], [76.5, 'coins', 'sine', { y: 0.5, n: 12 }],
        [82, 'msg', 'BEHIND YOU!'], [82, 'behind', 'eel', { y: 0.3, n: 1 }], [84.5, 'behind', 'eel', { y: 0.7, n: 1 }],
        [86.5, 'one', 'squid', { y: 0.25 }], [87.5, 'one', 'squid', { y: 0.75 }], [90, 'vee', 'fish', { y: 0.5, n: 5 }],
        [93.5, 'behind', 'eel', { y: 0.5, n: 2 }], [95, 'col', 'urch', { y0: 0.15, y1: 0.85, n: 3, skip: 0 }],
        [99.5, 'turret', 'clam', { side: 'ceil' }], [101, 'turret', 'clam', { side: 'floor' }], [102.5, 'line', 'jelly', { y: 0.5, n: 5, gap: 30 }],
        [106, 'wind', '', { fy: 0.5, dur: 280, label: 'CURRENT!' }], [107, 'turret', 'clam', { side: 'ceil' }], [108, 'coins', 'line', { y: 0.2, n: 8 }],
        [111, 'blocks', 'block2', { cols: 3, item: 'special' }], [115, 'one', 'shark', { y: 0.3 }], [116, 'one', 'shark', { y: 0.6 }], [117, 'one', 'shark', { y: 0.8 }],
        [120, 'one', 'carry2', { y: 0.4 }], [123, 'mid', 'mid2'], [139, 'coins', 'sine', { y: 0.5, n: 10 }], [144, 'boss'],
      ],
    },
    3: {
      ride: 3, speed: 0.75, cap: 12, bs: 1.05, songs: ['shmup', 'caverns', 'boss'], bossName: 'COUNT BATULA',
      drops: ['weapon', 'option', 'weapon', 'shield', 'special', 'weapon', 'option'],
      ev: [
        [2.5, 'line', 'bat', { y: 0.3, n: 5 }], [6, 'line', 'bat', { y: 0.72, n: 5 }],
        [9, 'coins', 'sine', { y: 0.5, n: 9 }], [12, 'line', 'ghost', { y: 0.45, n: 4, gap: 30 }],
        [16.5, 'one', 'carry3', { y: 0.3 }], [19, 'vee', 'bat', { y: 0.55, n: 5 }], [21.5, 'line', 'bat', { y: 0.2, n: 4 }],
        [23, 'one', 'jack', { y: 0.3 }], [26.5, 'one', 'witch', { y: 0.6 }], [28, 'line', 'ghost', { y: 0.3, n: 3, gap: 30 }],
        [30, 'msg', 'LIGHTNING!'], [30.5, 'bolt', '', { x: 0.55 }], [32.5, 'bolt', '', { x: 0.3 }], [33, 'line', 'bat', { y: 0.4, n: 4 }], [34.5, 'bolt', '', { x: 0.7 }],
        [37.5, 'static', 'tower', { y: 'floor', child: ['garg3', -1, -31] }], [39, 'coins', 'arc', { y: 0.3, n: 8 }],
        [42, 'line', 'ghost', { y: 0.6, n: 4, gap: 30 }], [43.5, 'one', 'jack', { y: 0.2 }], [45, 'line', 'bat', { y: 0.8, n: 4 }],
        [47, 'one', 'witch', { y: 0.3 }], [48.2, 'one', 'witch', { y: 0.7 }],
        [51, 'wind', '', { fx: -0.6, dur: 300, label: 'HEADWIND!' }], [52.5, 'line', 'bat', { y: 0.3, n: 5 }], [55, 'line', 'bat', { y: 0.7, n: 5 }],
        [58.5, 'one', 'skull', { y: 0.5 }], [60.5, 'vee', 'bat', { y: 0.4, n: 5 }],
        [64, 'check'], [64.5, 'one', 'carry3', { y: 0.5 }], [66, 'coins', 'sine', { y: 0.5, n: 12 }],
        [71, 'msg', 'BEHIND YOU!'], [71, 'behind', 'crow', { y: 0.3, n: 1 }], [73, 'behind', 'crow', { y: 0.7, n: 1 }],
        [75.5, 'static', 'tower', { y: 'floor', child: ['garg3', -1, -31] }], [76.5, 'bolt', '', { x: 0.45 }], [78, 'static', 'tower', { y: 'floor', child: ['garg3', -1, -31] }], [79.5, 'line', 'bat', { y: 0.25, n: 4 }],
        [81, 'pincer', 'bat', { n: 4 }], [84.5, 'one', 'jack', { y: 0.25 }], [85.5, 'one', 'jack', { y: 0.7 }], [87, 'line', 'ghost', { y: 0.5, n: 4, gap: 28 }], [89, 'line', 'bat', { y: 0.8, n: 4 }],
        [91, 'wind', '', { fy: -0.5, dur: 280, label: 'UPDRAFT!' }], [92, 'one', 'witch', { y: 0.2 }], [93.2, 'one', 'witch', { y: 0.5 }], [94.4, 'one', 'witch', { y: 0.8 }],
        [97, 'one', 'skull', { y: 0.35 }], [98.5, 'behind', 'crow', { y: 0.75, n: 2 }], [100, 'line', 'ghost', { y: 0.35, n: 4, gap: 28 }],
        [102, 'bolt', '', { x: 0.2 }], [102, 'bolt', '', { x: 0.6 }], [103, 'coins', 'line', { y: 0.5, n: 6 }], [104.5, 'bolt', '', { x: 0.4 }], [104.5, 'bolt', '', { x: 0.8 }],
        [107, 'one', 'carry3', { y: 0.4 }], [110, 'mid', 'mid3'], [126, 'coins', 'sine', { y: 0.5, n: 10 }], [131, 'boss'],
      ],
    },
    4: {
      ride: 4, speed: 0.8, cap: 14, bs: 1.15, songs: ['shmup', 'factory', 'sky'], bossName: 'DREADNOUGHT XARGON',
      drops: ['weapon', 'option', 'weapon', 'shield', 'special', 'weapon', 'option'],
      ev: [
        [2.5, 'line', 'ufo', { y: 0.3, n: 5 }], [5.5, 'line', 'ufo', { y: 0.7, n: 5 }],
        [8, 'roids', '', { dur: 7, every: 50, big: 0.25 }], [10, 'coins', 'sine', { y: 0.5, n: 9 }],
        [16, 'line', 'drone', { y: 0.5, n: 5, gap: 24 }], [19.5, 'one', 'carry4', { y: 0.3 }],
        [22, 'one', 'rockL', { y: 0.35 }], [23.5, 'one', 'rockL', { y: 0.7 }],
        [27, 'one', 'gun', { y: 0.3 }], [30.5, 'msg', 'INCOMING!'], [31, 'one', 'seek', { y: 0.4 }], [32.5, 'one', 'seek', { y: 0.7 }],
        [36, 'msg', 'LASER GATE!'], [36.5, 'gate', '', {}], [39, 'coins', 'line', { y: 0.5, n: 6 }],
        [42, 'roids', '', { dur: 9, every: 36, big: 0.35 }], [44, 'line', 'ufo', { y: 0.25, n: 4 }], [48, 'line', 'ufo', { y: 0.75, n: 4 }],
        [53, 'one', 'orb', { y: 0.5 }], [57, 'gate', '', {}], [58.5, 'line', 'drone', { y: 0.5, n: 5, gap: 24 }],
        [63, 'check'], [63.5, 'one', 'carry4', { y: 0.5 }], [65, 'coins', 'sine', { y: 0.5, n: 12 }],
        [70, 'msg', 'BEHIND YOU!'], [70, 'behind', 'comet', { y: 0.3, n: 1 }], [72, 'behind', 'comet', { y: 0.7, n: 1 }],
        [74.5, 'one', 'gun', { y: 0.25 }], [75.5, 'one', 'gun', { y: 0.75 }], [77, 'roids', '', { dur: 6, every: 40, big: 0.4 }],
        [84, 'gate', '', {}], [87, 'gate', '', {}], [88, 'coins', 'line', { y: 0.5, n: 5 }],
        [91, 'pincer', 'ufo', { n: 5 }], [94.5, 'one', 'seek', { y: 0.2 }], [95.5, 'one', 'seek', { y: 0.5 }], [96.5, 'one', 'seek', { y: 0.8 }],
        [99, 'one', 'orb', { y: 0.4 }], [100.5, 'behind', 'comet', { y: 0.8, n: 2 }],
        [104, 'blocks', 'block4', { cols: 3, item: 'weapon' }], [108, 'line', 'drone', { y: 0.5, n: 6, gap: 22 }],
        [111, 'one', 'carry4', { y: 0.4 }], [114, 'mid', 'mid4'], [130, 'coins', 'sine', { y: 0.5, n: 10 }], [135, 'boss'],
      ],
    },
    5: {
      ride: 5, speed: 0.8, cap: 18, bs: 1.25, songs: ['shmup', 'lava', 'castle', 'boss'], bossName: 'IGNAROK THE BONE WYRM',
      drops: ['weapon', 'option', 'weapon', 'shield', 'special', 'weapon', 'option', 'heart'],
      lava: true,
      terrain: [[0, 0, 0.06], [34, 0, 0.06], [42, 0.14, 0.15], [54, 0.19, 0.19], [62, 0.1, 0.1], [68, 0, 0.06], [84, 0, 0.06], [92, 0.17, 0.19], [106, 0.2, 0.2], [114, 0.1, 0.09], [120, 0, 0.06], [200, 0, 0.06]],
      ev: [
        [2.5, 'line', 'imp', { y: 0.3, n: 5 }], [5.5, 'line', 'wisp', { y: 0.6, n: 5, gap: 22 }], [7.5, 'line', 'imp', { y: 0.8, n: 4 }],
        [9, 'coins', 'sine', { y: 0.45, n: 9 }], [11.5, 'msg', 'LAVA BLOBS!'], [12, 'hop', 'blob', { n: 3 }],
        [16, 'one', 'carry5', { y: 0.3 }], [18.5, 'vee', 'imp', { y: 0.45, n: 5 }], [20, 'hop', 'blob', { n: 2 }],
        [23, 'one', 'garg', { y: 0.3 }], [26, 'one', 'vult', { y: 0.55 }], [24.5, 'line', 'wisp', { y: 0.75, n: 4, gap: 22 }],
        [29, 'msg', 'GEYSER!'], [29.5, 'geyser', '', {}], [31.5, 'geyser', '', {}], [32, 'line', 'imp', { y: 0.25, n: 4 }],
        [35, 'one', 'garg', { y: 0.6 }], [33.5, 'one', 'vult', { y: 0.75 }], [36, 'coins', 'line', { y: 0.5, n: 7 }],
        [39.5, 'turret', 'tur5', { side: 'floor' }], [42, 'turret', 'tur5', { side: 'ceil' }], [43.5, 'line', 'wisp', { y: 0.5, n: 5, gap: 22 }],
        [46.5, 'turret', 'tur5', { side: 'floor' }], [48, 'one', 'golem', { y: 0.5 }], [50, 'line', 'imp', { y: 0.25, n: 4 }],
        [52.5, 'one', 'vult', { y: 0.3 }], [53.7, 'one', 'vult', { y: 0.7 }], [55, 'turret', 'tur5', { side: 'ceil' }],
        [58, 'blocks', 'block5', { cols: 2, item: 'weapon' }], [60.5, 'vee', 'imp', { y: 0.5, n: 5 }],
        [63, 'check'], [63.5, 'one', 'carry5', { y: 0.45 }], [65, 'coins', 'sine', { y: 0.45, n: 12 }],
        [70, 'msg', 'BEHIND YOU!'], [70, 'behind', 'ebat', { y: 0.3, n: 2 }], [72.5, 'behind', 'ebat', { y: 0.65, n: 2 }],
        [75, 'one', 'garg', { y: 0.2 }], [76, 'one', 'garg', { y: 0.7 }], [77, 'hop', 'blob', { n: 3 }], [78.5, 'line', 'wisp', { y: 0.3, n: 5, gap: 22 }],
        [80.5, 'pincer', 'imp', { n: 5 }], [82, 'geyser', '', {}], [84, 'geyser', '', {}],
        [86, 'one', 'golem', { y: 0.4 }], [88, 'behind', 'ebat', { y: 0.75, n: 2 }],
        [91.5, 'turret', 'tur5', { side: 'floor' }], [93, 'turret', 'tur5', { side: 'ceil' }], [94, 'line', 'wisp', { y: 0.5, n: 6, gap: 20 }], [95.5, 'vee', 'imp', { y: 0.3, n: 5 }],
        [97, 'turret', 'tur5', { side: 'floor' }], [98.5, 'one', 'vult', { y: 0.5 }], [100, 'turret', 'tur5', { side: 'ceil' }],
        [102, 'blocks', 'block5', { cols: 3, item: 'special' }], [104.5, 'line', 'wisp', { y: 0.2, n: 5, gap: 22 }], [106, 'one', 'vult', { y: 0.3 }], [107, 'one', 'vult', { y: 0.7 }],
        [109, 'line', 'imp', { y: 0.5, n: 6 }], [112, 'one', 'carry5', { y: 0.4 }], [113.5, 'pincer', 'imp', { n: 4 }],
        [115, 'geyser', '', {}], [116, 'geyser', '', {}], [117, 'geyser', '', {}],
        [120, 'mid', 'mid5'], [136, 'coins', 'sine', { y: 0.45, n: 10 }], [141, 'boss'],
      ],
    },
  };
  for (const k in STAGE) STAGE[k].ev.sort((a, b) => a[0] - b[0]); // stable: same-time events keep their order
  J.SHMUP_STAGE = STAGE;

  // =====================================================================================
  // BACKDROPS (painted once per view size into cached canvases; drawn as parallax tiles)
  // =====================================================================================
  function grad(w, h, stops) {
    const c = mk(w, h), x = c.ctx, bands = 30;
    for (let y = 0; y < h; y++) {
      let f = Math.round(y / (h - 1) * bands + (y & 1 ? 0.3 : -0.3)) / bands; f = clamp(f, 0, 1);
      let i = 0; while (i < stops.length - 2 && f > stops[i + 1][0]) i++;
      const a = stops[i], b = stops[i + 1];
      x.fillStyle = J.mix(a[1], b[1], clamp((f - a[0]) / (b[0] - a[0]), 0, 1)); x.fillRect(0, y, w, 1);
    }
    return c;
  }
  function tile(ctx, c, off, y) { const w = c.width; let x = -Math.round(((off % w) + w) % w); for (; x < VW(); x += w) ctx.drawImage(c, x, y); }
  function ridge(x, w, h, base, amp, col, seed, k1 = 2, k2 = 5, jag = 0, step = 1) {
    x.fillStyle = col;
    for (let i = 0; i < w; i += step) {
      const a = i / w * TAU; let y = base + amp * (Math.sin(a * k1 + seed) * 0.6 + Math.sin(a * k2 + seed * 2.3) * 0.3 + Math.sin(a * (k2 * 2 + 1) + seed * 5) * 0.1);
      if (jag) y += (J.hash(i >> 2, (seed * 10) | 0) - 0.5) * jag;
      x.fillRect(i, Math.round(y), step, h - Math.round(y));
    }
  }
  function cloud(x, cx, cy, s, cols, rnd, flat) {
    const bl = [], n = 4 + ((rnd() * 3) | 0);
    for (let i = 0; i < n; i++) bl.push([cx + (i - (n - 1) / 2) * s * 0.85 + rnd() * 3, cy - Math.sin((i + 0.5) / n * Math.PI) * s * 0.55 + rnd() * 2, s * (0.55 + rnd() * 0.4)]);
    x.fillStyle = cols[2]; for (const b of bl) J.pxDisc(x, b[0], b[1] + 3, b[2]);
    x.fillStyle = cols[1]; for (const b of bl) J.pxDisc(x, b[0], b[1], b[2]);
    x.fillStyle = cols[0]; for (const b of bl) J.pxDisc(x, b[0] - b[2] * 0.2, b[1] - b[2] * 0.32, b[2] * 0.62);
    if (flat) { x.clearRect(cx - s * 4, cy + s * 0.45, s * 8, s * 2); x.fillStyle = cols[2]; x.fillRect(Math.round(cx - n * s * 0.4), Math.round(cy + s * 0.45) - 1, Math.round(n * s * 0.8), 1); }
  }
  const BG = {
    1(vw, vh) {
      const rnd = J.rng(11);
      const sky = grad(vw, vh, [[0, '#2e6ee0'], [0.45, '#5ab4f4'], [0.8, '#b4e6ff'], [1, '#ffe8c4']]);
      const sx = sky.ctx, sunX = Math.round(vw * 0.72), sunY = Math.round(vh * 0.26);
      sx.globalAlpha = 0.18; sx.fillStyle = '#fff6c0'; J.pxDisc(sx, sunX, sunY, 34); J.pxDisc(sx, sunX, sunY, 26); sx.globalAlpha = 1;
      sx.fillStyle = '#fff2a8'; J.pxDisc(sx, sunX, sunY, 17); sx.fillStyle = '#fffbe0'; J.pxDisc(sx, sunX - 2, sunY - 2, 12);
      const far = mk(384, 96), fx = far.ctx;
      for (let i = 0; i < 22; i++) cloud(fx, rnd() * 384, 58 + rnd() * 24, 9 + rnd() * 9, ['#ffffff', '#e4f4ff', '#b8dcf8'], rnd);
      for (let i = 0; i < 6; i++) cloud(fx, i * 64 + 384, 70, 12, ['#ffffff', '#e4f4ff', '#b8dcf8'], rnd);
      fx.fillStyle = '#e4f4ff'; fx.fillRect(0, 78, 384, 18);
      fx.drawImage(far, -384, 0);
      const isl = mk(512, vh), ix = isl.ctx;
      for (let i = 0; i < 3; i++) {
        const cx = 80 + i * 170 + rnd() * 30, cy = vh * (0.3 + rnd() * 0.35), w = 26 + rnd() * 22;
        for (let y = 0; y < w * 0.9; y++) { const hw = Math.round(w * Math.pow(1 - y / (w * 0.9), 0.7)); ix.fillStyle = y < 3 ? '#8a9ad0' : (J.hash(i, y) > 0.6 ? '#7482bc' : '#7c8cc4'); ix.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 1); }
        ix.fillStyle = '#7ac48a'; ix.fillRect(Math.round(cx - w - 1), Math.round(cy - 3), Math.round(w * 2 + 2), 3); ix.fillStyle = '#a4e09a'; ix.fillRect(Math.round(cx - w), Math.round(cy - 4), Math.round(w * 2), 1);
        for (let k = 0; k < 3; k++) { const tx = cx - w * 0.6 + k * w * 0.5 + rnd() * 5; ix.fillStyle = '#5aa878'; J.pxDisc(ix, tx, cy - 8, 4 + rnd() * 2); ix.fillStyle = '#8ad09a'; J.pxDisc(ix, tx - 1, cy - 10, 2); }
        ix.fillStyle = '#e8f8ff'; ix.fillRect(Math.round(cx + w * 0.4), Math.round(cy), 2, Math.round(w * 0.8)); ix.fillStyle = '#c8ecff'; ix.fillRect(Math.round(cx + w * 0.4) + 2, Math.round(cy + 2), 1, Math.round(w * 0.7));
      }
      const mid = mk(512, vh), mx = mid.ctx;
      for (let i = 0; i < 6; i++) cloud(mx, 40 + i * 85 + rnd() * 30, vh * (0.12 + rnd() * 0.76), 8 + rnd() * 6, ['#ffffff', '#eef8ff', '#c4e0f8'], rnd, true);
      const fg = mk(640, vh), gx = fg.ctx;
      cloud(gx, 120, 6, 20, ['#ffffff', '#f4faff', '#d8ecfc'], rnd); cloud(gx, 430, vh - 4, 24, ['#ffffff', '#f4faff', '#d8ecfc'], rnd);
      return { sky, layers: [{ c: far, sp: 0.08, y: vh - 96 }, { c: isl, sp: 0.18, y: 0 }, { c: mid, sp: 0.42, y: 0 }], fg: [{ c: fg, sp: 1.5, y: 0, a: 0.6 }] };
    },
    2(vw, vh) {
      const rnd = J.rng(22);
      const sky = grad(vw, vh, [[0, '#58c4e4'], [0.25, '#2a8cd0'], [0.65, '#18509c'], [1, '#0c2658']]);
      const far = mk(512, 120), fx = far.ctx;
      ridge(fx, 512, 120, 62, 24, '#1a4c94', 1.3, 2, 5, 10, 2);
      for (let i = 0; i < 5; i++) { const x0 = rnd() * 480, w = 10 + rnd() * 10, h = 40 + rnd() * 40; fx.fillStyle = '#1a4c94'; fx.fillRect(x0, 120 - h - 20, w, h); J.pxDisc(fx, x0 + w / 2, 120 - h - 20, w / 2); }
      const mid = mk(512, 150), mx = mid.ctx;
      ridge(mx, 512, 150, 112, 16, '#123a7a', 4.1, 3, 7, 8, 2);
      // sunken ship
      mx.fillStyle = '#123a7a'; mx.beginPath(); mx.moveTo(300, 118); mx.lineTo(312, 84); mx.lineTo(400, 78); mx.lineTo(420, 60); mx.lineTo(428, 118); mx.fill();
      mx.fillRect(340, 30, 3, 52); mx.fillRect(322, 42, 40, 2); mx.fillRect(380, 44, 3, 36); mx.fillRect(366, 52, 30, 2);
      mx.fillStyle = '#2a8cd0'; for (let i = 0; i < 4; i++) mx.fillRect(322 + i * 18, 94, 4, 4);
      for (let i = 0; i < 16; i++) { // kelp
        const kx = rnd() * 512, kh = 30 + rnd() * 50; mx.fillStyle = i % 3 ? '#0e3470' : '#164a86';
        for (let y = 0; y < kh; y++) mx.fillRect(Math.round(kx + Math.sin(y * 0.18 + i) * 3), 150 - 22 - y, 3, 1);
      }
      return { sky, layers: [{ c: far, sp: 0.1, y: vh - 120 }, { c: mid, sp: 0.3, y: vh - 150 }], fg: [], rays: true };
    },
    3(vw, vh) {
      const rnd = J.rng(33);
      const sky = grad(vw, vh, [[0, '#0e0a28'], [0.4, '#221850'], [0.75, '#44286e'], [1, '#7a4078']]);
      const sx = sky.ctx;
      for (let i = 0; i < 90; i++) { sx.fillStyle = rnd() > 0.8 ? '#fff6d8' : '#8a7ac8'; sx.fillRect((rnd() * vw) | 0, (rnd() * vh * 0.8) | 0, 1, 1); }
      const mx0 = Math.round(vw * 0.7), my0 = Math.round(vh * 0.27);
      sx.globalAlpha = 0.12; sx.fillStyle = '#fff6c0'; J.pxDisc(sx, mx0, my0, 44); J.pxDisc(sx, mx0, my0, 36); sx.globalAlpha = 1;
      sx.fillStyle = '#f0e4a8'; J.pxDisc(sx, mx0, my0, 28); sx.fillStyle = '#fff8d0'; J.pxDisc(sx, mx0 - 3, my0 - 3, 23);
      sx.fillStyle = '#e0d090'; J.pxDisc(sx, mx0 + 8, my0 + 6, 5); J.pxDisc(sx, mx0 - 10, my0 - 6, 3); J.pxDisc(sx, mx0 - 4, my0 + 12, 4); J.pxDisc(sx, mx0 + 12, my0 - 10, 2);
      const far = mk(512, 130), fx = far.ctx;
      ridge(fx, 512, 130, 80, 22, '#2a1c54', 2.2, 2, 5, 6);
      // haunted castle on the ridge
      fx.fillStyle = '#2a1c54';
      const cx = 330; fx.fillRect(cx, 38, 46, 60); fx.fillRect(cx - 12, 22, 12, 80); fx.fillRect(cx + 46, 30, 10, 70); fx.fillRect(cx + 16, 8, 14, 40);
      const spire = (x, y, w, h) => { for (let i = 0; i < h; i++) { const hw = Math.ceil(w / 2 * (1 - i / h)); fx.fillRect(Math.round(x + w / 2 - hw), y - 1 - (h - 1 - i) + (h - 1 - i) * 0 - 0, hw * 2, 1); } };
      const sp2 = (x, y, w, h) => { for (let i = 0; i < h; i++) { const hw = Math.ceil((w / 2 + 1) * (i / h)); fx.fillRect(Math.round(x + w / 2 - hw), y - h + i, hw * 2, 1); } };
      void spire; sp2(cx - 12, 22, 12, 16); sp2(cx + 46, 30, 10, 14); sp2(cx + 16, 8, 14, 20);
      for (let i = 0; i < 4; i++) fx.fillRect(cx + 2 + i * 12, 34, 6, 4);
      fx.fillStyle = '#ffd860'; fx.fillRect(cx - 8, 40, 3, 5); fx.fillRect(cx + 21, 22, 3, 5); fx.fillRect(cx + 10, 56, 3, 4); fx.fillRect(cx + 34, 62, 3, 4); fx.fillRect(cx + 49, 46, 3, 5);
      const mid = mk(512, 110), mxx = mid.ctx;
      ridge(mxx, 512, 110, 82, 10, '#160e34', 5.5, 3, 8, 3);
      mxx.fillStyle = '#160e34';
      const tree = (x, y, h, d) => { mxx.fillRect(x, y - h, 3, h); if (d > 0) for (const s of [-1, 1]) { let bx = x + 1, by = y - h * (0.5 + rnd() * 0.4); const len = h * 0.5; for (let i = 0; i < len; i++) { bx += s; if (i % 2 === 0) by -= 1; mxx.fillRect(Math.round(bx), Math.round(by), 2, 2); if (i === ((len * 0.6) | 0)) { for (let j = 0; j < len * 0.4; j++) mxx.fillRect(Math.round(bx - s * j * 0.3), Math.round(by - j), 1, 1); } } } };
      for (let i = 0; i < 7; i++) tree((30 + i * 72 + rnd() * 30) | 0, 84, 26 + rnd() * 24, 1);
      for (let i = 0; i < 12; i++) { const gx = (rnd() * 500) | 0, gy = 80 + ((rnd() * 6) | 0); if (i % 2) { mxx.fillRect(gx, gy - 9, 2, 10); mxx.fillRect(gx - 2, gy - 6, 6, 2); } else { mxx.fillRect(gx, gy - 6, 6, 7); J.pxDisc(mxx, gx + 3, gy - 6, 3); } }
      // crooked house
      mxx.fillRect(220, 58, 26, 30); mxx.beginPath(); mxx.moveTo(214, 60); mxx.lineTo(236, 36); mxx.lineTo(252, 60); mxx.fill(); mxx.fillRect(240, 40, 4, 12);
      mxx.fillStyle = '#ffb040'; mxx.fillRect(226, 66, 4, 5); mxx.fillRect(236, 66, 4, 5); mxx.fillStyle = '#160e34'; mxx.fillRect(227, 68, 2, 1); mxx.fillRect(237, 68, 2, 1);
      const cl = mk(512, vh), cxx = cl.ctx;
      for (let i = 0; i < 5; i++) cloud(cxx, 50 + i * 100 + rnd() * 30, vh * (0.1 + rnd() * 0.6), 9 + rnd() * 7, ['#6a5aa8', '#3c2c72', '#241a50'], rnd, true);
      return { sky, layers: [{ c: far, sp: 0.07, y: vh - 130 }, { c: cl, sp: 0.25, y: 0 }, { c: mid, sp: 0.4, y: vh - 110 }], fg: [] };
    },
    4(vw, vh) {
      const rnd = J.rng(44);
      const sky = grad(vw, vh, [[0, '#05040f'], [0.5, '#0c0a26'], [1, '#1a1040']]);
      // Pixel buffers, so everything here is hard-edged and ordered-dithered (no soft alpha blobs).
      const buf = (w, h) => { const c = mk(w, h), img = c.ctx.createImageData(w, h); return { c, img, d: img.data, w, h }; };
      const done = (b) => { b.c.ctx.putImageData(b.img, 0, 0); return b.c; };
      const rgb = {}, col = (h) => rgb[h] || (rgb[h] = J.hex(h));
      const put = (b, x, y, h) => { x = ((x % b.w) + b.w) % b.w; if (y < 0 || y >= b.h) return; const c = col(h), i = (y * b.w + x) * 4; b.d[i] = c[0]; b.d[i + 1] = c[1]; b.d[i + 2] = c[2]; b.d[i + 3] = 255; };
      const bay = (x, y) => (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const step = (v, n, x, y) => clamp(Math.floor(v * n + bay(x, y)), 0, n); // v 0..1 -> 0..n, dithered between steps
      // ---- nebula: two clouds of wrapped value noise (tiles every 640 px), stepped into tones, cut by dark dust lanes
      const NW = 640, neb = buf(NW, vh);
      const vn = (x, y, cell, sd) => {
        const per = NW / cell, fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
        const h = (i, j) => J.hash(((i % per) + per) % per, j + 999, sd), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const u = h(x0, y0) + (h(x0 + 1, y0) - h(x0, y0)) * sx, v = h(x0, y0 + 1) + (h(x0 + 1, y0 + 1) - h(x0, y0 + 1)) * sx;
        return u + (v - u) * sy;
      };
      const fbm = (x, y, sd) => vn(x, y, 80, sd) * 0.5 + vn(x, y, 40, sd + 1) * 0.25 + vn(x, y, 20, sd + 2) * 0.15 + vn(x, y, 10, sd + 3) * 0.1;
      const CLOUDS = [ // centre x, centre y (0..1), radii, seed, tones faint -> bright
        [170, 0.34, 150, 0.3, 5, ['#140c30', '#22113f', '#3a1a5c', '#5c2276', '#8a2e86', '#c45a9a']],
        [480, 0.7, 140, 0.26, 9, ['#0a1430', '#0e2446', '#123a62', '#1a5a7c', '#2e8494', '#6abcb4']],
      ];
      for (let y = 0; y < vh; y++) for (let x = 0; x < NW; x++) {
        for (const [ccx, ccy, rx, ry, sd, tones] of CLOUDS) {
          let dx = Math.abs(x - ccx); if (dx > NW / 2) dx = NW - dx;
          const e = 1 - Math.hypot(dx / rx, (y / vh - ccy) / ry); if (e <= -0.3) continue;
          const lane = fbm(x * 1.6, y * 1.6, sd + 40);
          let v = fbm(x, y, sd) * (0.55 + e * 0.9) - (lane > 0.6 ? (lane - 0.6) * 1.6 : 0) - 0.3;
          if (v <= 0) continue;
          const k = step(Math.min(1, v * 1.7), tones.length, x, y);
          if (k > 0) put(neb, x, y, tones[k - 1]);
        }
      }
      for (let i = 0; i < 10; i++) { // a few bright stars caught in the gas, with a cross glint
        const x = (rnd() * NW) | 0, y = (rnd() * vh) | 0;
        put(neb, x, y, '#ffffff'); if (i % 3 === 0) { put(neb, x - 1, y, '#9aa0d8'); put(neb, x + 1, y, '#9aa0d8'); put(neb, x, y - 1, '#9aa0d8'); put(neb, x, y + 1, '#9aa0d8'); }
      }
      // ---- ringed planet: lit from the upper left, banded, with a dithered terminator and a ring in front and behind
      const px = 380, py = Math.round(vh * 0.25), pr = 20, PT = ['#140a16', '#2e1422', '#5a2a2c', '#8a4a34', '#b87444', '#e0a868', '#f6d8a0'];
      const LX = -0.62, LY = -0.5, LZ = 0.6;
      const ringAt = (x, y) => { const u = x - px, v = (y - py - u * 0.16) / 0.26, rr = Math.hypot(u, v); return rr > 27 && rr < 37 && !(rr > 31 && rr < 32.5) ? [rr, v] : null; };
      for (let y = py - 30; y <= py + 30; y++) for (let x = px - 40; x <= px + 40; x++) {
        const dx = x - px, dy = y - py, dd = Math.hypot(dx, dy), ring = ringAt(x, y), inP = dd <= pr;
        if (ring && (!inP || ring[1] > 0)) { // ring: the front half crosses the planet; the planet's shadow falls on the back half
          const shadow = ring[1] < 0 && dx > pr - 3 && dx < pr + 9;
          const rc = ring[0] < 29 ? '#a87a54' : ring[0] > 35 ? '#8a6248' : bay(x, y) < 0.5 ? '#e8c890' : '#d4aa78';
          put(neb, x, y, shadow ? '#3a2228' : dx > 22 && bay(x, y) < 0.5 ? '#8a6248' : rc); continue;
        }
        if (!inP) continue;
        const nx = dx / pr, ny = dy / pr, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const l = nx * LX + ny * LY + nz * LZ, band = Math.sin((ny + nx * 0.12) * 11) * 0.12 + (Math.abs(ny - 0.18) < 0.07 ? -0.12 : 0);
        let k = step(clamp(l * 0.95 + 0.12 + band, 0, 1), PT.length - 1, x, y);
        if (dd > pr - 1.3 && l > 0.25) k = PT.length - 1; // rim light on the sunward limb
        put(neb, x, y, PT[k]);
      }
      const nebC = done(neb);
      // ---- stars
      const st = [];
      for (let k = 0; k < 3; k++) { const c = mk(256, vh), x = c.ctx; for (let i = 0; i < 46 - k * 12; i++) { x.fillStyle = ['#5a5a9a', '#a8b0e8', '#ffffff'][k]; const s = k === 2 && rnd() > 0.6 ? 2 : 1; x.fillRect((rnd() * 256) | 0, (rnd() * vh) | 0, s, 1); } st.push(c); }
      // ---- asteroid belts: lumpy rocks lit from the upper left (rim light, shadow side, craters). Kept dim and
      // cool so they read as scenery, never as the brown outlined rocks that fly at you.
      const rock = (b, cx, cy, r, sd, P) => { // P = [outline, shadow, body, lit, rim]
        const a1 = J.hash(sd, 1, 3) * 6.3, a2 = J.hash(sd, 2, 3) * 6.3, cr = [];
        for (let i = 0; i < 2 + ((r / 4) | 0); i++) cr.push([(J.hash(sd, i, 5) - 0.5) * 1.1, (J.hash(sd, i, 6) - 0.5) * 1.1, 0.16 + J.hash(sd, i, 7) * 0.16]);
        const ext = Math.ceil(r * 1.3);
        for (let y = -ext; y <= ext; y++) for (let x = -ext; x <= ext; x++) {
          const th = Math.atan2(y, x), R = r * (1 + 0.16 * Math.sin(3 * th + a1) + 0.09 * Math.sin(5 * th + a2)), d = Math.hypot(x, y);
          if (d > R) continue;
          const nx = x / R, ny = y / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), l = nx * LX + ny * LY + nz * LZ;
          let c = P[1 + step(clamp(l * 1.1 + 0.1, 0, 0.999), 2, cx + x, cy + y)];
          for (const [u, v, s] of cr) { // craters: the bowl's sunward wall in shadow, its far lip catching the light
            const qx = (nx - u) / s, qy = (ny - v) / s, q = Math.hypot(qx, qy);
            if (q < 1 && l > -0.1) { const k = -(qx + qy) * 0.7; if (q > 0.45 && k > 0.3) c = P[1]; else if (q > 0.55 && k < -0.3) c = P[3]; }
          }
          if (d > R - 1.2) c = l > 0.2 ? P[4] : P[0];
          put(b, cx + x, cy + y, c);
        }
      };
      const far = buf(512, vh), mid = buf(512, vh);
      const PF = ['#0e0c1e', '#16142c', '#1e1c3a', '#2a2850', '#46457a'], PM = ['#100e22', '#1c1a36', '#2a2650', '#3c3868', '#7470aa'];
      for (let i = 0; i < 22; i++) rock(far, (rnd() * 512) | 0, (rnd() * vh) | 0, 2 + rnd() * 3, 100 + i, PF);
      rock(far, 300, Math.round(vh * 0.62), 13, 140, PF);
      for (let i = 0; i < 9; i++) rock(mid, (i * 57 + rnd() * 30) | 0, (vh * (0.08 + rnd() * 0.84)) | 0, 4 + rnd() * 5, 200 + i, PM);
      return { sky, layers: [{ c: nebC, sp: 0.04, y: 0 }, { c: st[0], sp: 0.1, y: 0 }, { c: done(far), sp: 0.16, y: 0 }, { c: st[1], sp: 0.22, y: 0 }, { c: done(mid), sp: 0.35, y: 0 }, { c: st[2], sp: 0.6, y: 0 }], fg: [] };
    },
    5(vw, vh) {
      const rnd = J.rng(55);
      const sky = grad(vw, vh, [[0, '#160a1e'], [0.4, '#48122c'], [0.72, '#96301e'], [1, '#f07a1e']]);
      const far = mk(512, 150), fx = far.ctx;
      ridge(fx, 512, 150, 96, 22, '#3a0e22', 0.7, 2, 5, 8);
      const volcano = (cx, top, w) => { fx.fillStyle = '#3a0e22'; for (let y = top; y < 150; y++) { const hw = Math.round(8 + (y - top) * w); fx.fillRect(cx - hw, y, hw * 2, 1); } fx.fillStyle = '#ff7a1e'; fx.fillRect(cx - 7, top, 14, 2); fx.fillStyle = '#ffd860'; fx.fillRect(cx - 5, top, 10, 1); fx.fillStyle = '#d0380e'; fx.fillRect(cx - 2, top + 2, 3, 22); fx.fillRect(cx + 1, top + 20, 2, 26); fx.fillRect(cx - 5, top + 2, 2, 9); };
      volcano(120, 40, 1.1); volcano(390, 58, 1.3);
      fx.globalAlpha = 0.3; fx.fillStyle = '#6a2a3a'; for (let i = 0; i < 9; i++) J.pxDisc(fx, 120 + Math.sin(i) * 8 + i * 3, 34 - i * 4, 5 + i); fx.globalAlpha = 1;
      const mid = mk(512, 120), mx = mid.ctx;
      ridge(mx, 512, 120, 86, 14, '#22081a', 3.3, 3, 9, 12);
      mx.fillStyle = '#22081a'; for (let i = 0; i < 9; i++) { const sx = rnd() * 500, sh = 30 + rnd() * 46, sw = 6 + rnd() * 8; for (let y = 0; y < sh; y++) { const hw = Math.ceil(sw * (y / sh)); mx.fillRect(Math.round(sx - hw / 2 + Math.sin(y * 0.2) * 1), 96 - sh + y, hw, 1); } }
      mx.fillStyle = '#ff7a1e'; for (let i = 0; i < 14; i++) mx.fillRect((rnd() * 512) | 0, 100 + ((rnd() * 14) | 0), 6 + ((rnd() * 10) | 0), 1);
      return { sky, layers: [{ c: far, sp: 0.06, y: vh - 150 }, { c: mid, sp: 0.3, y: vh - 120 }], fg: [], castle: true };
    },
  };
  const TERR = {
    2: { body: '#2c2a66', body2: '#383880', edge: '#5a56b0', hi: '#e89ab8', out: '#181440', deco: ['sh2_kelp', 'sh2_coral', 'sh2_coral2'] },
    5: { body: '#2a1024', body2: '#3c1830', edge: '#6a2434', hi: '#ff8a2a', out: '#12060e', deco: ['sh5_spike', 'sh5_bone', 'sh5_spike'] },
  };

  // =====================================================================================
  // GAME STATE
  // =====================================================================================
  const WEAPONS = ['rapid', 'spread', 'pierce'];
  function addScore(n, x, y, big) {
    J.session.score += n;
    if (x !== undefined && n >= 200) G.parts.add({ type: 'text', text: String(n), color: big ? '#ffe27a' : '#fff6d8', x, y, life: 44 });
  }
  function addCoin(x, y) {
    G.coins++; J.session.coins++; J.session.score += 10; G.p.meter = Math.min(100, G.p.meter + 2); sfx('coin');
    G.parts.burst(x, y, 4, { color: ['#ffe27a', '#fff6d8'], speed: 1.4, life: 16, size: 1 });
    while (J.session.coins >= 100) { J.session.coins -= 100; J.session.lives++; sfx('oneup'); G.parts.add({ type: 'text', text: '1UP', color: '#9be466', x: G.p.x, y: G.p.y - 18, life: 60 }); }
  }
  function boom(x, y, r, n) {
    if (G.fx.length < 48) G.fx.push({ x, y, r, t: 0, life: 14 + r });
    G.parts.burst(x, y, n || 6, { color: ['#ffe27a', '#ff9a2a', '#fff6d8'], speed: 1.2 + r * 0.12, life: 18 + r, size: 2, shrink: true, drag: 0.94 });
    if (r >= 10) G.parts.burst(x, y, 4, { type: 'debris', color: G.S.debris || '#8a7aa8', speed: 2.2, life: 34, g: 0.08 });
  }
  function shake(n) { G.shake = Math.max(G.shake, n); }
  function spark(x, y, col) { G.parts.burst(x, y, 3, { color: col || '#fff6d8', speed: 1.6, life: 9, size: 1 }); }

  // ---- terrain ----
  const terrOut = { c: -40, f: 9999 };
  function terr(u) {
    const S = G.S; const o = terrOut; const vh = VH();
    if (!S.terrain) { o.c = -40; o.f = S.lava ? vh - 9 : vh + 40; return o; }
    const T = G.tkeys; let i = G.tHint;
    if (i >= T.length - 1 || u < T[i][0]) i = 0;
    while (i < T.length - 2 && u > T[i + 1][0]) i++;
    G.tHint = i;
    const a = T[i], b = T[i + 1]; let t = clamp((u - a[0]) / (b[0] - a[0]), 0, 1); t = t * t * (3 - 2 * t);
    const c = lerp(a[1], b[1], t), f = lerp(a[2], b[2], t);
    const bump = Math.sin(u * 0.043) * 4 + Math.sin(u * 0.117) * 2.5 + Math.sin(u * 0.31) * 1;
    o.c = c > 0.01 ? Math.round(c * vh + bump * Math.min(1, c * 12)) : -40;
    o.f = Math.round(vh - f * vh + Math.sin(u * 0.051 + 2) * 4 + Math.sin(u * 0.13 + 1) * 2);
    return o;
  }
  const ceilY = (x) => terr(G.scroll + x).c;
  const floorY = (x) => terr(G.scroll + x).f;
  const laneTop = (x) => Math.max(30, ceilY(x) + 10);
  const laneBot = (x) => Math.min(VH() - 12, floorY(x) - 10);
  const laneY = (f, x) => { const a = laneTop(x), b = laneBot(x); return a + f * (b - a); };

  function renderChunk(ch, ci) {
    const c = ch.c, x = c.ctx, P = TERR[G.n], vh = c.height; ch.ci = ci;
    x.clearRect(0, 0, 128, vh);
    for (let i = 0; i < 128; i++) {
      const u = ci * 128 + i, t = terr(u), cy = t.c, fy = t.f;
      if (cy > 0) {
        x.fillStyle = P.body; x.fillRect(i, 0, 1, cy);
        for (let k = 0; k < 3; k++) { const yy = (J.hash(u, k, 7) * cy) | 0; if (J.hash(u >> 1, yy >> 2, 3) > 0.5) { x.fillStyle = P.body2; x.fillRect(i, yy, 1, 2); } }
        x.fillStyle = P.edge; x.fillRect(i, cy - 5 - ((J.hash(u >> 2, 1) * 3) | 0), 1, 5); x.fillStyle = P.hi; x.fillRect(i, cy - 2, 1, 1 + (J.hash(u >> 1, 5) > 0.7 ? 1 : 0)); x.fillStyle = P.out; x.fillRect(i, cy - 1, 1, 1);
      }
      if (fy < vh) {
        x.fillStyle = P.body; x.fillRect(i, fy, 1, vh - fy);
        for (let k = 0; k < 3; k++) { const yy = fy + ((J.hash(u, k, 9) * (vh - fy)) | 0); if (J.hash(u >> 1, yy >> 2, 4) > 0.5) { x.fillStyle = P.body2; x.fillRect(i, yy, 1, 2); } }
        x.fillStyle = P.edge; x.fillRect(i, fy + 1, 1, 4 + ((J.hash(u >> 2, 2) * 3) | 0)); x.fillStyle = P.hi; x.fillRect(i, fy + 1, 1, 1 + (J.hash(u >> 1, 6) > 0.7 ? 1 : 0)); x.fillStyle = P.out; x.fillRect(i, fy, 1, 1);
      }
    }
    for (let s = Math.floor((ci * 128 - 24) / 22); s * 22 < ci * 128 + 152; s++) {
      const h = J.hash(s, 17, G.n); if (h > 0.62) continue;
      const u = s * 22 + ((J.hash(s, 3) * 12) | 0), t = terr(u), name = P.deco[(h * 30) % 3 | 0], d = A.defs[name]; if (!d) continue;
      const dx = u - ci * 128;
      if (J.hash(s, 5) > 0.35 || t.c < 0) { if (t.f < vh) A.draw(x, name, dx, t.f + 2, {}); }
      else { x.save(); x.translate(dx, t.c - 2); x.scale(1, -1); A.draw(x, name, 0, 0, {}); x.restore(); }
    }
  }
  function drawTerrain(ctx) {
    if (!G.S.terrain) return;
    const vw = VW(), vh = VH(), first = Math.floor(G.scroll / 128), last = Math.floor((G.scroll + vw) / 128);
    if (G.chunkH !== vh) { G.chunks = []; G.chunkH = vh; }
    for (let ci = first; ci <= last; ci++) {
      let ch = null; for (const c of G.chunks) if (c.ci === ci) { ch = c; break; }
      if (!ch) {
        for (const c of G.chunks) if (c.ci < first || c.ci > last) { ch = c; break; }
        if (!ch) { ch = { c: mk(128, vh), ci: -1 }; G.chunks.push(ch); }
        renderChunk(ch, ci);
      }
      ctx.drawImage(ch.c, ci * 128 - Math.round(G.scroll), 0);
    }
  }

  // ---- spawning ----
  function spawn(kind, x, y, o) {
    const k = K[kind];
    const e = { k, x, y, y0: y, t: 0, hp: k.hp, flash: 0, ph: 0, st: 0, wind: 0, shots: 0, vx: 0, vy: 0, grp: null, dead: false, u: x + G.scroll, flip: false, flipY: false, amp: k.amp || 0, cd: 40 + ((Math.random() * 40) | 0), a: 1, drop: null };
    if (o) Object.assign(e, o);
    G.en.push(e); G.spawned++;
    return e;
  }
  const later = (delay, fn) => G.queue.push({ at: G.time + delay, fn });
  function group(n) { return { n, alive: n, killed: 0, x: 0, y: 0 }; }
  function coinAt(x, y) { G.pk.push({ type: 'coin', x, y, u: x + G.scroll, t: 0, vx: 0, vy: 0, anch: true }); }
  function dropItem(type, x, y) {
    if (type === 'auto') { const hearts = J.session.hearts; type = hearts <= 1 ? 'heart' : G.S.drops[G.dropI++ % G.S.drops.length]; }
    if (type === 'coins') { for (let i = 0; i < 5; i++) G.pk.push({ type: 'coin', x, y, t: 0, vx: rr(-0.6, 1.6), vy: rr(-1.6, 1.6), anch: false }); return; }
    G.pk.push({ type, x, y, t: 0, vx: 0, vy: 0, anch: false, w: (Math.random() * 3) | 0 });
  }
  function fireEvent(ev) {
    const type = ev[1], kind = ev[2], o = ev[3] || {}, vw = VW(), X = vw + 24, k = K[kind];
    const y = (f) => laneY(f, vw);
    switch (type) {
      case 'line': { const g = group(o.n); for (let i = 0; i < o.n; i++) later(i * (o.gap || 20), () => spawn(kind, X, y(o.y), { grp: g, ph: i * 0.6 })); break; }
      case 'vee': { const g = group(o.n), h = (o.n - 1) / 2; for (let i = 0; i < o.n; i++) { const j = i - h; later(Math.abs(j) * 15, () => spawn(kind, X, y(clamp(o.y + j * 0.11, 0.04, 0.96)), { grp: g })); } break; }
      case 'col': { const g = group(o.n - (o.skip !== undefined ? 0 : 0)); let m = 0; for (let i = 0; i < o.n + 1; i++) { if (i === o.skip + 0 && o.skip !== undefined && o.n + 1 > 1 && i === o.skip) continue; if (m >= o.n) break; m++; spawn(kind, X, y(lerp(o.y0, o.y1, i / o.n)), { grp: g }); } break; }
      case 'pincer': { const g = group(o.n * 2); for (let i = 0; i < o.n; i++) later(i * 18, () => { spawn(kind, X, y(0.06), { grp: g, beh: 'arc', dir: 1 }); spawn(kind, X, y(0.94), { grp: g, beh: 'arc', dir: -1 }); }); break; }
      case 'behind': { const g = group(o.n); for (let i = 0; i < o.n; i++) { const fy = clamp(o.y + i * 0.14, 0.05, 0.95); later(i * 26, () => { G.warn.push({ y: laneY(fy, 10), t: 0, life: 62 }); sfx('tick'); }); later(i * 26 + 62, () => spawn(kind, -22, laneY(fy, 10), { grp: g, flip: true })); } break; }
      case 'one': spawn(kind, X, y(o.y), k.carrier ? { drop: 'auto' } : null); break;
      case 'mid': { const e = spawn(kind, X + 20, VH() / 2, { drop: 'special' }); G.mid = e; sfx('roar'); G.msg = { text: 'BIG ONE INCOMING!', t: 0 }; break; }
      case 'turret': { const u = G.scroll + X, t = terr(u); const ceil = o.side === 'ceil' && t.c > 0; spawn(kind, X, ceil ? t.c + k.hh - 1 : t.f - k.hh + 1, { flipY: ceil }); break; }
      case 'static': { const yy = o.y === 'floor' ? VH() - k.hh + 2 : y(o.y); spawn(kind, X, yy); if (o.child) spawn(o.child[0], X + o.child[1], yy + o.child[2]); break; }
      case 'hop': for (let i = 0; i < o.n; i++) later(i * 34, () => spawn(kind, vw * rr(0.45, 0.9), VH() + 10, { st: -50 })); break;
      case 'blocks': {
        const top = laneTop(vw) - 12, bot = laneBot(vw) + 12, rows = Math.ceil((bot - top) / 16), mid = (rows / 2) | 0;
        for (let c = 0; c < o.cols; c++) for (let r = 0; r < rows; r++) spawn(kind, X + c * 16, top + 8 + r * 16, { drop: c === o.cols - 1 && r === mid ? o.item : (c === 0 && r === mid - 1 ? 'coins' : null) });
        break;
      }
      case 'coins': {
        for (let i = 0; i < o.n; i++) {
          const f = o.n > 1 ? i / (o.n - 1) : 0; let fy = o.y;
          if (kind === 'sine') fy = o.y + Math.sin(f * TAU) * 0.22; else if (kind === 'arc') fy = o.y + Math.sin(f * Math.PI) * 0.3;
          coinAt(X + i * 16, laneY(clamp(fy, 0.04, 0.96), vw));
        }
        break;
      }
      case 'roids': for (let i = 0; i * o.every < o.dur * 60; i++) later(i * o.every, () => { const big = Math.random() < o.big; spawn(big ? 'rockL' : 'rockM', X + 10, rr(36, VH() - 16), { vx: -rr(0.7, 1.4), vy: rr(-0.25, 0.25) }); }); break;
      case 'gate': { const a = spawn('pylon', X, 30 + 6), b = spawn('pylon', X, VH() - 8, { flipY: true }); G.hz.push({ gate: true, a, b, t: 0, x: 0, y: 0, w: 6, h: 0, on: false, warnOn: false }); break; }
      case 'bolt': G.hz.push({ style: 'bolt', x: Math.round(vw * o.x) - 7, y: 0, w: 14, h: VH(), t: 0, warn: 62, dur: 26 }); sfx('tick'); break;
      case 'geyser': { const gx = vw * rr(0.5, 0.92); G.hz.push({ style: 'geyser', u: G.scroll + gx, x: gx - 8, y: VH() * 0.22, w: 16, h: VH(), t: 0, warn: 70, dur: 50 }); break; }
      case 'wind': G.wind = { fx: o.fx || 0, fy: o.fy || 0, t: 0, warn: 70, dur: o.dur }; G.msg = { text: o.label, t: 0 }; sfx('whoosh'); break;
      case 'msg': G.msg = { text: kind, t: 0 }; break;
      case 'check': G.cp = { t: ev[0] }; G.msg = { text: 'CHECKPOINT', t: 0 }; sfx('checkpoint'); break;
      case 'boss': startBoss(false); break;
    }
  }
  function startBoss(quick) {
    G.cp = { boss: true }; G.state = 'warning'; G.st = quick ? 100 : 0; G.bossHits = G.hits;
    J.audio.stopSong && J.audio.stopSong();
  }

  // ---- enemy fire ----
  function eshot(x, y, ang, spd, spr, force) {
    if (!force && G.es.length >= G.S.cap) return;
    if (G.es.length >= G.S.cap + 14) return;
    G.es.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, spr: spr || 'sh_eb', r: spr === 'sh_ebig' ? 5 : 2.5, t: 0, g: 0 });
  }
  const aim = (x, y) => Math.atan2(G.p.y - y, G.p.x - x);
  function fan(x, y, ang, n, spread, spd, spr, force) { for (let i = 0; i < n; i++) eshot(x, y, ang + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), spd, spr, force); }
  function doFire(e) {
    const bs = G.S.bs, x = e.x - e.k.hw, y = e.y, f = e.k.fire;
    if (e.x < G.p.x + 30 && f !== 'ring6') return;
    sfx('fire');
    if (f === 'aim') eshot(x, y, aim(x, y), bs);
    else if (f === 'aim3') fan(x, y, aim(x, y), 3, 0.6, bs);
    else if (f === 'fan5') fan(x, y, Math.PI, 5, 1.3, bs);
    else if (f === 'ring6') fan(e.x, e.y, e.t * 0.01, 6, TAU * 5 / 6, bs * 0.9);
  }

  // ---- enemy behaviours ----
  const BEH = {
    fly(e) { e.x -= e.k.spd; },
    sine(e) { e.x -= e.k.spd; e.y = e.y0 + Math.sin(e.x * 0.035 + e.ph * 0) * e.amp; if (e.k.fade) { const c = (e.t + ((e.ph * 20) | 0)) % 200; e.a = c > 120 && c < 180 ? 0.3 : 1; } },
    arc(e) { e.x -= e.k.spd; if (e.t < 80) e.y += e.dir * 1.1 * (1 - e.t / 80); },
    dive(e) {
      const vw = VW();
      if (e.st === 0) { e.x -= Math.max(0.6, (e.x - (vw - 30)) * 0.08); if (e.x < vw - 26) { e.st = 1; e.t = 0; sfx('tick'); } }
      else if (e.st === 1) { e.y += clamp(G.p.y - e.y, -0.9, 0.9); e.x += 0.25; e.wind = 2; if (e.t > 46) { e.st = 2; e.vx = -1; sfx('swish'); sfx('dash'); } }
      else { e.vx = Math.max(-4.4, e.vx - 0.22); e.x += e.vx; if (e.t % 3 === 0) G.parts.add({ x: e.x + e.k.hw, y: e.y, vx: 0.5, life: 12, color: '#fff6d8', size: 2, shrink: true }); }
    },
    shooter(e) {
      const vw = VW(), hx = vw - 44 - (e.ph * 13 % 40);
      if (e.st === 0) { e.x -= Math.max(0.5, (e.x - hx) * 0.06); if (e.x <= hx + 1) e.st = 1; }
      else if (e.st === 1) {
        e.y = e.y0 + Math.sin(e.t * 0.04) * 7; e.x += (hx - e.x) * 0.02;
        if (e.wind > 0) { if (--e.wind === 0) { doFire(e); e.shots++; e.cd = e.k.rate; if (e.shots >= e.k.volleys) e.st = 2; } }
        else if (--e.cd <= 0) e.wind = 30;
      } else { e.vx -= 0.04; e.x += e.vx; }
    },
    tank(e) {
      e.x -= e.k.spd; e.y = e.y0 + Math.sin(e.t * 0.03) * 6;
      if (e.wind > 0) { if (--e.wind === 0) { doFire(e); e.cd = e.k.rate; } } else if (e.x < VW() - 10 && --e.cd <= 0) e.wind = 34;
    },
    turret(e) {
      e.x = e.u - G.scroll;
      if (e.wind > 0) { if (--e.wind === 0) { doFire(e); e.cd = e.k.rate; } } else if (e.x < VW() - 8 && e.x > G.p.x + 40 && --e.cd <= 0) e.wind = 30;
    },
    static(e) { e.x = e.u - G.scroll; },
    swarm(e) { e.x += e.vx; if (e.t < 70) e.y += clamp(e.ty - e.y, -1.2, 1.2) * 0.08 * Math.min(10, e.t * 0.3); },
    homing(e) { // slow, shootable missile that steers for ~2 s, then flies straight
      if (e.t < 120) { const sp = 1.45, a = Math.atan2(G.p.y - e.y, G.p.x - e.x), c = Math.atan2(e.vy, e.vx); let d = a - c; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const n = c + clamp(d, -0.035, 0.035); e.vx = e.vx + (Math.cos(n) * sp - e.vx) * 0.12; e.vy = e.vy + (Math.sin(n) * sp - e.vy) * 0.12; }
      e.x += e.vx; e.y += e.vy; e.flip = e.vx > 0.2; if (e.t % 4 === 0) G.parts.add({ x: e.x - e.vx * 4, y: e.y - e.vy * 4, life: 12, color: J.pick(['#ffd860', '#ff7a1e']), size: 2, shrink: true });
    },
    behind(e) { e.x += e.k.spd; if (e.t < 70) e.y += clamp(G.p.y - e.y, -0.35, 0.35); },
    roid(e) { e.x += e.vx || -1; e.y += e.vy; },
    hop(e) {
      e.x -= G.S.speed;
      if (e.st < 0) { e.st++; if (e.st % 6 === 0) G.parts.add({ x: e.x + rr(-5, 5), y: floorY(e.x) - 2, vy: -rr(0.6, 1.4), life: 16, color: '#ffd860', size: 2, shrink: true }); if (e.st === 0) { e.vy = -(3.3 + (VH() - 190) * 0.008); e.y = floorY(e.x) + 6; sfx('splash'); } e.a = 0; return; }
      e.a = 1; e.vy += 0.055; e.y += e.vy; if (e.vy > 0 && e.y > floorY(e.x) + 10) e.dead = true;
    },
    mid(e) {
      const vw = VW(), vh = VH(), hx = vw - 56;
      if (e.st === 0) { e.x -= Math.max(0.5, (e.x - hx) * 0.04); if (e.x <= hx + 1) { e.st = 1; e.t = 0; } return; }
      if (e.st === 2) { e.vx += 0.03; e.x += e.vx; return; }
      e.y = vh / 2 + 6 + Math.sin(e.t * 0.022) * (vh * 0.28); e.x = hx + Math.sin(e.t * 0.013) * 14;
      if (e.t > 60 * 13) { e.st = 2; e.vx = 0; }
      if (e.wind > 0) { if (--e.wind === 0) { const bs = G.S.bs; sfx('fire'); if (e.shots++ % 2) fan(e.x - 10, e.y, TAU * Math.random(), 6, TAU * 5 / 6, bs * 0.85, 'sh_eb', true); else fan(e.x - e.k.hw, e.y, aim(e.x, e.y), 3, 0.7, bs, 'sh_eb', true); e.cd = 78; } }
      else if (--e.cd <= 0) e.wind = 34;
    },
  };
  function killEnemy(e, byPlayer) {
    if (e.dead) return; e.dead = true;
    const k = e.k;
    if (!byPlayer) { if (e.grp) e.grp.alive--; return; }
    G.kills++;
    addScore(k.sc, e.x, e.y - 8);
    const big = k.hp >= 12;
    boom(e.x, e.y, big ? 16 : k.block ? 7 : 9, big ? 14 : 6);
    if (big) { shake(k.hp >= 60 ? 14 : 6); sfx('boom'); sfx('cannon'); boom(e.x - 8, e.y + 5, 10); boom(e.x + 7, e.y - 6, 12); } else sfx(k.block ? 'break' : 'pop');
    if (k.hp >= 60) { G.freeze = 5; G.flash = 0.5; for (let i = 0; i < 6; i++) later(i * 6, () => boom(e.x + rr(-22, 22), e.y + rr(-16, 16), rr(9, 16))); dropItem('coins', e.x, e.y); G.mid = null; }
    if (e.drop) dropItem(e.drop, e.x, e.y);
    if (k.split) for (let i = 0; i < 2; i++) spawn(k.split, e.x, e.y, { vx: -rr(0.5, 1.3), vy: (i ? 1 : -1) * rr(0.35, 0.8) });
    G.p.meter = Math.min(100, G.p.meter + 1);
    if (e.grp) { const g = e.grp; g.alive--; g.killed++; if (g.alive <= 0 && g.killed === g.n && g.n >= 3) { addScore(g.n * 100, e.x, e.y - 18, true); G.waves++; G.parts.add({ type: 'text', text: 'WAVE!', color: '#8ee0ff', x: e.x, y: e.y - 28, life: 50 }); for (let i = 0; i < 3; i++) G.pk.push({ type: 'coin', x: e.x, y: e.y, t: 0, vx: rr(0.2, 1.4), vy: rr(-1.2, 1.2), anch: false }); G.p.meter = Math.min(100, G.p.meter + 6); } }
  }
  function hurtEnemy(e, d) {
    if (e.k.armor) return false;
    e.hp -= d; e.flash = 4;
    if (e.hp <= 0) killEnemy(e, true); else if (e.k.hp > 3) sfx('stomp');
    return true;
  }

  // ---- player ----
  function newPlayer() {
    return { x: -30, y: VH() / 2, vx: 0, vy: 0, inv: 0, cd: 0, lvl: 1, wpn: 'rapid', opts: 0, shield: false, bank: 0, meter: 100, trail: [], ti: 0, anim: 0, dead: false, bombT: 0 };
  }
  function pshot(x, y, vx, vy, dmg, spr, hw, hh, pierce) { if (G.ps.length < 60) G.ps.push({ x, y, vx, vy, dmg, spr, hw, hh, pierce, hits: pierce ? [] : null }); }
  function playerFire(p) {
    const R = G.ride, L = p.lvl, s = R.shot, gx = p.x + R.gun[0], gy = p.y + R.gun[1];
    if (p.wpn === 'rapid') {
      if (L === 1) pshot(gx, gy, 5.2, 0, 1, s + 'a', 5, 2);
      else { pshot(gx, gy - 3, 5.6, 0, 1, s + 'a', 5, 2); pshot(gx, gy + 3, 5.6, 0, 1, s + 'a', 5, 2); }
      p.cd = L === 1 ? 9 : L === 2 ? 10 : 7;
    } else if (p.wpn === 'spread') {
      const angs = L === 3 ? [-0.44, -0.2, 0, 0.2, 0.44] : [-0.22, 0, 0.22];
      for (const a of angs) pshot(gx, gy, Math.cos(a) * 4.6, Math.sin(a) * 4.6, 1, a === 0 ? s + 'a' : s + 'b', a === 0 ? 5 : 3, a === 0 ? 2 : 3);
      p.cd = L === 1 ? 14 : 11;
    } else {
      pshot(gx + 4, gy, 6.2, 0, L === 1 ? 1.5 : L === 2 ? 2.2 : 3, L === 1 ? s + 'c' : s + 'd', 11, L === 1 ? 2 : 3, true);
      p.cd = L === 1 ? 15 : L === 2 ? 13 : 11;
    }
    for (let i = 0; i < p.opts; i++) { const o = optPos(p, i); pshot(o[0] + 6, o[1], 5.2, 0, 1, s + 'b', 3, 3); }
    sfx(G.n === 2 ? 'bubble' : G.n === 4 ? 'laser' : 'fire');
    if (G.n === 5) G.parts.add({ x: gx, y: gy, vx: 1, life: 6, color: '#ffd860', size: 3, shrink: true });
  }
  const optTmp = [0, 0];
  function optPos(p, i) {
    const n = p.trail.length, back = (i + 1) * 14;
    if (n <= back) { optTmp[0] = p.x - 14 - i * 12; optTmp[1] = p.y + (i ? 12 : -12); return optTmp; }
    const t = p.trail[(p.ti - back + n * 4) % n]; optTmp[0] = t[0] - 4; optTmp[1] = t[1] + (i ? 10 : -10); return optTmp;
  }
  function hurtPlayer(force) {
    const p = G.p;
    if (p.dead || G.state === 'clear' || G.state === 'bossdie') return;
    if (!force && (p.inv > 0 || G.god)) return;
    if (p.shield) { p.shield = false; p.inv = 60; sfx('pop'); G.parts.add({ type: 'ring', x: p.x, y: p.y, r0: 14, r1: 30, life: 18, color: '#8ee0ff' }); return; }
    G.hits++; J.session.hearts--; p.lvl = Math.max(1, p.lvl - 1); p.inv = 110; shake(8); G.flash = 0.35; sfx('hurt'); G.freeze = 4;
    boom(p.x, p.y, 8, 8);
    if (J.session.hearts <= 0) { p.dead = true; G.state = 'dying'; G.st = 0; sfx('die'); sfx('boom'); p.opts = 0; }
  }
  function useBomb(p) {
    p.meter = 0; p.bombT = 46; p.inv = Math.max(p.inv, 90); G.flash = 0.6; shake(10); sfx('boom'); sfx('thunder'); sfx('giant');
    for (const s of G.es) { spark(s.x, s.y, '#ffb0d8'); J.session.score += 10; } G.es.length = 0;
    for (const e of G.en) if (!e.dead && e.x < VW() + 10 && e.a > 0) hurtEnemy(e, 12);
    if (G.boss) G.boss.bombed(22);
    for (const h of G.hz) if (!h.gate && h.t < h.warn + h.dur) h.t = h.warn + h.dur;
  }
  function updatePlayer(p) {
    const I = J.input.held, vw = VW(), vh = VH();
    let ix = (I.right ? 1 : 0) - (I.left ? 1 : 0), iy = (I.down ? 1 : 0) - (I.up ? 1 : 0), fire = I.jump, bomb = J.input.pressed.action;
    if (G.auto) { const a = autopilot(p); ix = a.x; iy = a.y; fire = true; bomb = a.bomb; }
    if (ix && iy) { ix *= 0.72; iy *= 0.72; }
    const sp = 2.1;
    p.vx += (ix * sp - p.vx) * 0.24; p.vy += (iy * sp - p.vy) * 0.24;
    const w = G.wind; let wx = 0, wy = 0;
    if (w && w.t > w.warn) { const k = Math.min(1, (w.t - w.warn) / 30, (w.warn + w.dur - w.t) / 30); wx = w.fx * k; wy = w.fy * k; }
    p.x += p.vx + wx; p.y += p.vy + wy;
    p.x = clamp(p.x, 16, vw - 22); p.y = clamp(p.y, 30, vh - 10);
    // terrain
    const hx = p.x + G.ride.hit[0], hy = p.y + G.ride.hit[1], t = terr(G.scroll + hx);
    if (hy - 5 < t.c) { p.y = t.c + 5 - G.ride.hit[1]; p.vy = 1.2; hurtPlayer(); } else if (hy + 5 > t.f) { p.y = t.f - 5 - G.ride.hit[1]; p.vy = -1.2; hurtPlayer(); }
    p.bank = lerp(p.bank, iy, 0.2); p.anim++;
    if (p.inv > 0) p.inv--;
    if (p.cd > 0) p.cd--;
    if (fire && p.cd <= 0) playerFire(p);
    if (bomb && p.meter >= 100 && p.bombT <= 0) useBomb(p);
    if (p.bombT > 0) p.bombT--;
    if (p.trail.length < 44) p.trail.push([p.x, p.y]); else { const tt = p.trail[p.ti % 44]; tt[0] = p.x; tt[1] = p.y; }
    p.ti = (p.ti + 1) % 44;
    // exhaust
    const R = G.ride;
    if (R.bubbles && p.anim % 7 === 0) G.parts.add({ type: 'ring', x: p.x + R.bubbles[0], y: p.y + R.bubbles[1] + rr(-3, 3), vx: -0.6, vy: -0.25, r0: 1, r1: 3, life: 26, color: '#c8f0ff' });
    if (R.sparkle && p.anim % 4 === 0) G.parts.add({ x: p.x + R.sparkle[0], y: p.y + R.sparkle[1] + rr(-5, 5), vx: -rr(0.6, 1.4), life: 18, color: J.pick(['#ffe27a', '#fff6d8', '#9be466']), size: 1 });
    if (G.n === 1 && p.anim % 9 === 0) G.parts.add({ x: p.x - 22, y: p.y + rr(-2, 2), vx: -0.8, life: 16, color: '#ffffff', size: 2, shrink: true, fade: true });
  }
  // debug autopilot: dodge shots, line up with the nearest target
  const autoOut = { x: 0, y: 0, bomb: false };
  function autopilot(p) {
    let fx = 0, fy = 0, ty = null, best = 1e9; const hx = p.x + G.ride.hit[0], hy = p.y + G.ride.hit[1];
    const avoid = (x, y, r, wgt) => { const dx = hx - x, dy = hy - y, d = Math.hypot(dx, dy); if (d < r) { const k = (r - d) / r * wgt; fx += (dx / (d + 0.1)) * k; fy += (dy / (d + 0.1)) * k + (Math.abs(dy) < 2 ? (hy > VH() / 2 ? -0.3 : 0.3) : 0); } };
    for (const s of G.es) avoid(s.x + s.vx * 8, s.y + s.vy * 8, 26, 3);
    for (const e of G.en) { if (e.dead || e.a < 1) continue; avoid(e.x, e.y, 30 + e.k.hw, 3); if (!e.k.armor && e.x > p.x + 20 && e.x < VW() + 10) { const d = Math.abs(e.y - p.y) + (e.x - p.x) * 0.3; if (d < best) { best = d; ty = e.y; } } }
    for (const h of G.hz) { if (h.gate ? (h.on || h.warnOn) : h.t < h.warn + h.dur) { const cx = h.x + h.w / 2; if (Math.abs(hx - cx) < h.w / 2 + 26 && hy > h.y - 10) fx += hx < cx ? -3 : 3; } }
    if (G.boss) { const b = G.boss.target(); if (b) ty = b[1]; for (const q of G.boss.boxes()) avoid(q.x, q.y, Math.max(q.hw, q.hh) + 26, 4); }
    for (const k of G.pk) if (k.type !== 'coin' && !k.dead && k.x > 0 && k.x < VW() - 20) { ty = k.y - G.ride.gun[1]; fx += clamp((k.x - p.x) * 0.03, -0.8, 0.8); break; }
    const t = terr(G.scroll + hx + 20); if (hy < t.c + 22) fy += 2; if (hy > t.f - 22) fy -= 2;
    if (ty !== null) fy += clamp((ty - (p.y + G.ride.gun[1])) * 0.08, -1, 1);
    fx += (VW() * 0.22 - p.x) * 0.02;
    autoOut.x = clamp(fx, -1, 1); autoOut.y = clamp(fy, -1, 1); if (Math.abs(autoOut.x) < 0.2) autoOut.x = 0; if (Math.abs(autoOut.y) < 0.2) autoOut.y = 0;
    autoOut.bomb = p.meter >= 100 && (G.es.length > G.S.cap * 0.7 || (G.boss && G.boss.state === 'fight') || G.mid);
    return autoOut;
  }

  // ---- stage flow ----
  function reset(cp) {
    const S = G.S, keepLvl = G.p ? Math.max(2, G.p.lvl) : 1, wpn = G.p ? G.p.wpn : 'rapid';
    G.en = []; G.ps = []; G.es = []; G.pk = []; G.fx = []; G.hz = []; G.warn = []; G.queue = []; G.parts = new J.Particles();
    G.boss = null; G.mid = null; G.wind = null; G.msg = null; G.shake = 0; G.flash = 0; G.freeze = 0; G.tHint = 0; G.clearIn = 0;
    G.p = newPlayer(); G.p.lvl = cp ? keepLvl : 1; G.p.wpn = wpn; if (cp) G.p.meter = 50;
    J.session.hearts = 3;
    G.time = cp && cp.t ? Math.round(cp.t * 60) : 0;
    if (cp && cp.boss) G.time = Math.round(S.ev[S.ev.length - 1][0] * 60) + 1;
    G.scroll = G.time * S.speed;
    G.evi = 0; while (G.evi < S.ev.length && S.ev[G.evi][0] * 60 <= G.time) G.evi++;
    G.state = cp ? 'play' : 'intro'; G.st = 0; G.fadeIn = 24; G.p.inv = 120;
    if (cp) { G.p.x = VW() * 0.2; }
    playSong(S.songs);
    if (cp && cp.boss) startBoss(true);
  }
  function playSong(list) { for (const s of list) if (J.audio.SONGS && J.audio.SONGS[s]) { J.audio.playSong(s); return; } }
  function enter(arg) {
    const n = clamp((arg && (arg.n || arg.index)) || 1, 1, 5), S = STAGE[n];
    G = { n, S, ride: J.SHMUP_RIDES[S.ride], coins: 0, waves: 0, kills: 0, spawned: 0, hits: 0, bossHits: 0, dropI: 0, cp: null, chunks: [], chunkH: 0, bg: null, paused: false, menu: null, t: 0, vw0: VW() };
    G.tkeys = S.terrain ? S.terrain.map((k) => [k[0] * 60 * S.speed + G.vw0, k[1], k[2]]) : null;
    G.god = Q.get('god') === '1'; G.auto = Q.get('auto') === '1'; G.ff = clamp(+Q.get('ff') || 0, 0, 8);
    G.p = null;
    if (Q.get('boss')) { reset({ boss: true }); G.p.lvl = 2; } else if (Q.get('t')) reset({ t: +Q.get('t') }); else reset(null);
    if (Q.get('lvl')) G.p.lvl = clamp(+Q.get('lvl'), 1, 3);
    if (['spread', 'rapid', 'pierce'].includes(Q.get('wpn'))) G.p.wpn = Q.get('wpn');
    if (Q.get('opt')) G.p.opts = clamp(+Q.get('opt'), 0, 2);
    J.audio.duck && J.audio.duck(false);
  }
  function openPause() {
    G.paused = true; G.pt = 0; sfx('pause'); J.audio.duck && J.audio.duck(true);
    G.menu = new ui.Menu([
      { label: 'RESUME', act: () => closePause() },
      { label: 'RESTART', ask: 'RESTART STAGE', confirm: true, act: () => { closePause(); G.cp = null; G.coins = 0; G.hits = 0; G.waves = 0; G.p = null; reset(null); } },
      { label: 'MAP', ask: 'QUIT TO MAP', confirm: true, act: () => { J.audio.duck && J.audio.duck(false); J.game.go('map'); } },
    ]);
  }
  function closePause() { G.paused = false; J.audio.duck && J.audio.duck(false); J.input.clear(); }

  function update() {
    if (!G) return;
    const n = G.ff && !G.paused && G.state !== 'clear' ? G.ff : 1;
    for (let i = 0; i < n; i++) step();
    // fade the touch controls while the craft flies behind them
    if (J.isTouch && G.p) { const d = J.view.dpr || 1, k = J.view.scale / d; J.input.overlap((G.p.x - 24) * k + J.view.letterbox / d, (G.p.y - 16) * k + (J.view.letterboxY || 0) / d, 48 * k, 32 * k); }
  }
  function step() {
    G.t++;
    if (G.paused) { G.pt++; if (J.input.pressed.pause && G.pt > 2) { closePause(); return; } const it = G.menu.update(); if (it) it.act(); return; }
    if ((J.input.pressed.pause || document.hidden) && G.state !== 'clear' && G.state !== 'dying') { openPause(); return; }
    if (G.state === 'clear') { updateClear(); G.parts.update(); return; }
    if (G.freeze > 0) { G.freeze--; return; }
    const S = G.S, p = G.p, vw = VW(), vh = VH();
    if (G.shake > 0) G.shake--;
    if (G.flash > 0) G.flash = Math.max(0, G.flash - 0.04);
    if (G.fadeIn > 0) G.fadeIn--;
    G.scroll += S.speed;
    if (G.state === 'intro') {
      G.st++; p.x = lerp(-30, vw * 0.2, J.ease.outQuad(Math.min(1, G.st / 70))); p.y = vh / 2 + Math.sin(G.st * 0.08) * 4; p.anim++;
      if (G.st > 110 || (G.st > 30 && (J.input.pressed.jump || J.input.pressed.action))) { G.state = 'play'; G.st = 0; }
    } else if (G.state === 'dying') {
      G.st++; if (G.st % 6 === 0 && G.st < 40) boom(p.x + rr(-12, 12), p.y + rr(-8, 8), rr(6, 12)); p.y += 0.6 + G.st * 0.03; p.x -= 0.5;
      if (G.st === 50) { J.session.lives--; if (J.session.lives <= 0) { J.game.go('gameover'); G.st = 51; } }
      if (G.st >= 62 && J.session.lives > 0) reset(G.cp || { t: 0 });
    } else {
      if (!p.dead) updatePlayer(p);
      if (G.state === 'play') {
        G.time++;
        while (G.evi < S.ev.length && S.ev[G.evi][0] * 60 <= G.time) fireEvent(S.ev[G.evi++]);
      } else if (G.state === 'warning') {
        G.st++; if (G.st === 1 || G.st === 40 || G.st === 80) sfx('roar');
        if (G.st === 100) playSong(['shmupboss', 'boss', 'castle']);
        if (G.st >= 130) { G.boss = new BOSS[G.n](); G.state = 'boss'; G.st = 0; }
      }
    }
    // queued spawns
    if (G.queue.length) { let any = false; for (const q of G.queue) if (!q.done && q.at <= G.time) { q.done = true; any = true; q.fn(); } if (any) G.queue = G.queue.filter((q) => !q.done); }
    if (G.state === 'boss' || G.state === 'bossdie' || G.state === 'warning') { G.time++; }
    if (G.boss) G.boss.update();
    if (G.state === 'bossdie' && !G.boss && G.clearIn > 0 && --G.clearIn === 0) stageClear();
    updateWorld();
    G.parts.update();
    if (G.msg && ++G.msg.t > 130) G.msg = null;
    if (G.wind && ++G.wind.t > G.wind.warn + G.wind.dur) G.wind = null;
  }

  const box = { x: 0, y: 0, w: 0, h: 0 };
  function updateWorld() {
    const p = G.p, vw = VW(), vh = VH(), hx = p.x + G.ride.hit[0], hy = p.y + G.ride.hit[1], S = G.S;
    // enemies
    for (const e of G.en) {
      if (e.dead) continue;
      e.t++; if (e.flash > 0) e.flash--;
      (BEH[e.beh || e.k.beh])(e);
      if (e.x < -50 || e.x > vw + 90 || e.y < -60 || e.y > vh + 70) { if (!(e.k.beh === 'behind' && e.x < 0) && !(e.k.beh === 'hop' && e.st < 0)) killEnemy(e, false); continue; }
      if (e.a < 1) continue;
      // contact
      if (!p.dead && Math.abs(e.x - hx) < e.k.hw + 2 && Math.abs(e.y - hy) < e.k.hh + 2) {
        if (p.inv <= 0 && !G.god) { hurtPlayer(); if (!e.k.armor && e.k.hp <= 3) killEnemy(e, true); }
        if (e.k.armor || e.k.block) { p.x -= 1.5; p.vx = -1; }
      }
    }
    // player shots
    for (const s of G.ps) {
      s.x += s.vx; s.y += s.vy;
      if (s.x > vw + 16 || s.y < -8 || s.y > vh + 8) { s.dead = true; continue; }
      if (S.terrain) { const t = terr(G.scroll + s.x); if (s.y < t.c || s.y > t.f) { s.dead = true; spark(s.x, s.y); continue; } }
      for (const e of G.en) {
        if (e.dead || e.a < 1 || e.x > vw + 12) continue;
        if (Math.abs(e.x - s.x) < e.k.hw + s.hw && Math.abs(e.y - s.y) < e.k.hh + s.hh) {
          if (s.pierce) { if (s.hits.indexOf(e) >= 0) continue; s.hits.push(e); if (!hurtEnemy(e, s.dmg)) { s.dead = true; spark(s.x + s.hw, s.y, '#c8c0e0'); sfx('clank'); } else spark(s.x + s.hw, s.y); if (s.dead) break; continue; }
          if (!hurtEnemy(e, s.dmg)) sfx('clank');
          spark(s.x + s.hw, s.y, e.k.armor ? '#c8c0e0' : null); s.dead = true; break;
        }
      }
      if (!s.dead && G.boss) G.boss.hitShot(s);
    }
    // enemy shots
    for (const s of G.es) {
      s.t++; s.vy += s.g; s.x += s.vx; s.y += s.vy;
      if (s.x < -12 || s.x > vw + 12 || s.y < -12 || s.y > vh + 12) { s.dead = true; continue; }
      if (S.terrain && s.t > 6) { const t = terr(G.scroll + s.x); if (s.y < t.c - 2 || s.y > t.f + 2) { s.dead = true; continue; } }
      if (!p.dead && Math.abs(s.x - hx) < s.r + 1.5 && Math.abs(s.y - hy) < s.r + 1.5) { if (p.inv <= 0 && !G.god) { hurtPlayer(); s.dead = true; } }
    }
    // hazards
    for (const h of G.hz) {
      h.t++;
      if (h.gate) {
        if (h.a.dead || h.b.dead) { h.dead = true; if (!h.a.dead || !h.b.dead) { const s = h.a.dead ? h.b : h.a; if (s.x > -20) addScore(200, s.x, s.y); } continue; }
        const c = h.t % 190; h.warnOn = c >= 70 && c < 120; h.on = c >= 120;
        if (c === 70) sfx('charge'); if (c === 120 && h.a.x < vw) sfx('laser');
        h.x = h.a.x - 3; h.y = h.a.y + 6; h.h = h.b.y - 6 - h.y;
        if (h.on && !p.dead && hx > h.x - 1 && hx < h.x + h.w + 1 && hy > h.y && hy < h.y + h.h) hurtPlayer();
        continue;
      }
      if (h.u !== undefined) h.x = h.u - G.scroll - h.w / 2;
      if (h.follow) h.follow(h);
      if (h.t === h.warn) {
        if (h.style === 'meteor') { G.es.push({ x: h.mx, y: -6, vx: -0.3, vy: 0.6, spr: 'sh_ebig', r: 5, t: 0, g: 0.035 }); sfx('whoosh'); h.dead = true; continue; }
        sfx(h.style === 'bolt' ? 'thunder' : h.style === 'geyser' ? 'splash' : 'laser'); if (h.style === 'bolt') { G.flash = 0.4; shake(5); }
      }
      if (h.t >= h.warn && h.t < h.warn + h.dur && !p.dead && hx > h.x + 1 && hx < h.x + h.w - 1 && hy > h.y + 1 && hy < h.y + h.h - 1) hurtPlayer();
      if (h.t > h.warn + h.dur + 12) h.dead = true;
    }
    // pickups
    for (const k of G.pk) {
      k.t++;
      if (k.anch) k.x = k.u - G.scroll; else { k.x += k.vx - 0.45; k.y += k.vy; k.vx *= 0.94; k.vy *= 0.94; if (k.type !== 'coin') k.y += Math.sin(k.t * 0.06) * 0.25; }
      k.y = clamp(k.y, laneTop(clamp(k.x, 0, vw)) - 4, laneBot(clamp(k.x, 0, vw)) + 4);
      if (k.x < -14) { k.dead = true; continue; }
      if (p.dead) continue;
      const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy);
      if (k.type === 'coin' && k.t > 12 && (d < 34 || G.state === 'bossdie')) { const v = d < 34 ? 2.4 : 4.2; k.anch = false; k.vx = dx / d * v + 0.45; k.vy = dy / d * v; }
      if (d < (k.type === 'coin' ? 12 : 15)) { k.dead = true; collect(k); }
    }
    for (const w of G.warn) if (++w.t > w.life) w.dead = true;
    for (const f of G.fx) if (++f.t > f.life) f.dead = true;
    if (G.t % 4 === 0) {
      G.en = G.en.filter((e) => !e.dead); G.ps = G.ps.filter((e) => !e.dead); G.es = G.es.filter((e) => !e.dead); G.pk = G.pk.filter((e) => !e.dead);
      G.hz = G.hz.filter((e) => !e.dead); G.warn = G.warn.filter((e) => !e.dead); G.fx = G.fx.filter((e) => !e.dead);
    }
  }
  const PU_NAME = { spread: 'SPREAD', rapid: 'RAPID', pierce: 'PIERCE', option: 'BUDDY', shield: 'SHIELD', heart: 'HEART', special: 'SPECIAL' };
  function collect(k) {
    const p = G.p; let label = null;
    if (k.type === 'coin') { addCoin(k.x, k.y); return; }
    if (k.type === 'weapon') {
      const w = WEAPONS[(k.w + Math.floor(k.t / 100)) % 3];
      if (p.wpn === w || p.lvl === 1) p.lvl = Math.min(3, p.lvl + 1); p.wpn = w; label = PU_NAME[w] + (p.lvl > 1 ? ' LV' + p.lvl : '');
    } else if (k.type === 'option') { if (p.opts < 2) p.opts++; else addScore(1000); label = 'BUDDY'; }
    else if (k.type === 'shield') { p.shield = true; label = 'SHIELD'; sfx('shield'); }
    else if (k.type === 'heart') { if (J.session.hearts < 3) J.session.hearts++; else addScore(1000); label = 'HEART'; }
    else if (k.type === 'special') { p.meter = 100; label = 'SPECIAL READY'; }
    sfx('powerup'); addScore(200);
    G.parts.add({ type: 'text', text: label, color: '#ffe27a', x: k.x + 10, y: k.y - 12, life: 60 });
    G.parts.add({ type: 'ring', x: k.x, y: k.y, r0: 4, r1: 22, life: 16, color: '#fff6d8' });
  }

  // ---- stage clear ----
  function stageClear() {
    G.state = 'clear'; G.st = 0; G.shown = 0;
    const noHit = G.hits === 0, bossNoHit = G.hits === G.bossHits;
    G.rows = [['COINS', G.coins, G.coins * 20], ['WAVES WIPED', G.waves, G.waves * 200], [noHit ? 'NO-HIT RUN!' : bossNoHit ? 'NO-HIT BOSS' : 'HITS TAKEN ' + G.hits, '', noHit ? 10000 : bossNoHit ? 3000 : 0], ['LIVES', J.session.lives, J.session.lives * 500]];
    G.bonus = G.rows.reduce((a, r) => a + r[2], 0);
    J.session.score += G.bonus;
    const sv = J.save; sv.best = sv.best || {}; sv.best['s' + G.n] = Math.max(sv.best['s' + G.n] || 0, J.session.score);
    playSong(['clear']);
  }
  function updateClear() {
    G.st++;
    const p = G.p; p.anim++; if (G.st > 30) { p.vx += 0.08; p.x += p.vx; } p.y += (VH() * 0.6 - p.y) * 0.03;
    if (G.st % 24 === 0 && G.shown < G.rows.length) { G.shown++; sfx('score'); }
    if (G.st > 50 && !G.leaving && (J.input.pressed.jump || J.input.pressed.action || J.input.consumeTaps().length)) {
      if (G.shown < G.rows.length) { G.shown = G.rows.length; return; }
      sfx('select'); G.leaving = true; J.stageCleared('shmup', G.n); J.game.go('map');
    }
  }

  // =====================================================================================
  // DRAWING
  // =====================================================================================
  function drawBG(ctx) {
    const vw = VW(), vh = VH();
    if (!G.bg || G.bg.w !== vw || G.bg.h !== vh) { G.bg = BG[G.n](vw, vh); G.bg.w = vw; G.bg.h = vh; }
    const B = G.bg, sc = G.scroll, n = G.n;
    ctx.drawImage(B.sky, 0, 0);
    if (B.rays) { // drifting light shafts
      for (let i = 0; i < 5; i++) { const x = ((i * 137 - sc * 0.05 + Math.sin(G.t * 0.004 + i) * 30) % (vw + 160) + vw + 160) % (vw + 160) - 80, w = 16 + (i % 3) * 12; ctx.fillStyle = 'rgba(200,240,255,0.07)'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w - 70, vh); ctx.lineTo(x - 90, vh); ctx.fill(); }
    }
    if (B.castle) { // Velscour's castle looms closer as the stage goes on
      const k = clamp(G.time / (G.S.ev[G.S.ev.length - 1][0] * 60), 0, 1), cx = Math.round(vw * (1.25 - k * 0.55)), by = vh - 40;
      ctx.fillStyle = '#2a0a1c'; const s = 1 + k * 0.8;
      const R = (x, y, w, h) => ctx.fillRect(Math.round(cx + x * s), Math.round(by - (y + h) * s), Math.ceil(w * s), Math.ceil(h * s));
      R(-30, 0, 60, 40); R(-40, 0, 14, 62); R(26, 0, 14, 56); R(-8, 0, 16, 84); R(-22, 40, 8, 12); R(12, 40, 8, 10);
      for (let i = 0; i < 12; i++) { R(-40 + 7 - i * 0.6 - 7, 62 + i, 14 - 0 - i * 0 - (i * 14 / 12), 1); }
      for (let i = 0; i < 14; i++) { const w = 16 * (1 - i / 14); R(-w / 2, 84 + i, w, 1); const w2 = 14 * (1 - i / 14); R(33 - w2 / 2, 56 + i * 0.8, w2, 1); R(-33 - w2 / 2, 62 + i * 0.8, w2, 1); }
      ctx.fillStyle = G.t % 50 < 25 ? '#ff7a1e' : '#ffd860'; R(-3, 62, 2, 5); R(1, 62, 2, 5); R(-35, 44, 3, 4); R(31, 40, 3, 4); R(-14, 20, 3, 5); R(11, 20, 3, 5);
    }
    for (const L of B.layers) tile(ctx, L.c, sc * L.sp, L.y);
    if (n === 3 && G.t % 173 < 3) { ctx.fillStyle = 'rgba(220,210,255,0.10)'; ctx.fillRect(0, 0, vw, vh); }
    if (G.S.lava) { // lava sea
      const y0 = vh - 9; ctx.fillStyle = '#d0380e'; ctx.fillRect(0, y0, vw, 9); ctx.fillStyle = '#8a1408'; ctx.fillRect(0, y0 + 6, vw, 3);
      for (let x = -((sc | 0) % 24); x < vw; x += 24) { const b = Math.round(Math.sin(G.t * 0.06 + (x + sc) * 0.05) * 1.5); ctx.fillStyle = '#ff7a1e'; ctx.fillRect(x, y0 - 1 + b, 14, 2); ctx.fillStyle = '#ffd860'; ctx.fillRect(x + 3, y0 - 1 + b, 6, 1); }
    }
  }
  function drawAmbient(ctx) {
    const vw = VW(), vh = VH(), n = G.n, t = G.t;
    if (n === 2) for (let i = 0; i < 12; i++) { const x = ((i * 97 - G.scroll * (0.5 + (i % 3) * 0.2)) % (vw + 20) + vw + 20) % (vw + 20) - 10, y = vh - ((t * (0.3 + (i % 4) * 0.1) + i * 53) % (vh + 20)); ctx.fillStyle = 'rgba(200,240,255,0.5)'; J.pxRing(ctx, x + Math.sin(t * 0.05 + i) * 2, y, 1 + (i % 3)); }
    if (n === 5) for (let i = 0; i < 16; i++) { const x = ((i * 71 - G.scroll * (0.6 + (i % 3) * 0.3)) % (vw + 20) + vw + 20) % (vw + 20) - 10, y = vh - ((t * (0.4 + (i % 4) * 0.15) + i * 47) % (vh + 20)); ctx.fillStyle = i % 3 ? '#ff9a2a' : '#ffd860'; ctx.fillRect(Math.round(x + Math.sin(t * 0.04 + i) * 3), Math.round(y), 1, 1 + (i % 2)); }
    if (n === 1 && G.boss) { ctx.fillStyle = 'rgba(200,220,255,0.5)'; for (let i = 0; i < 26; i++) { const x = ((i * 61 - t * 3) % (vw + 30) + vw + 30) % (vw + 30), y = (i * 37 + t * 5) % vh; ctx.fillRect(x, y, 1, 4); } }
    const w = G.wind;
    if (w) { // wind / current streaks
      const k = w.t < w.warn ? 0.35 + 0.3 * (Math.floor(w.t / 6) % 2) : 0.6; ctx.fillStyle = n === 2 ? `rgba(200,240,255,${k})` : `rgba(255,255,255,${k})`;
      for (let i = 0; i < 18; i++) { const ph = (t * 3 + i * 53) % 120 / 120; const bx = (i * 89) % vw, by = (i * 47) % vh; const x = ((bx + w.fx * ph * 160) % vw + vw) % vw, y = ((by + w.fy * ph * 160) % vh + vh) % vh; if (w.fx) ctx.fillRect(Math.round(x), Math.round(y), 10, 1); else ctx.fillRect(Math.round(x), Math.round(y), 1, 9); }
      if (w.t < w.warn && Math.floor(w.t / 8) % 2) { const ch = w.fy < 0 ? '^' : w.fy > 0 ? '_' : w.fx < 0 ? '{' : '}'; for (let i = 0; i < 3; i++) text(ctx, ch, vw / 2 - 16 + i * 14, vh / 2 - 4, { color: '#8ee0ff', scale: 2 }); }
    }
  }
  function drawHazards(ctx) {
    const vh = VH(), t = G.t;
    for (const h of G.hz) {
      if (h.gate) {
        if (h.warnOn && t % 6 < 3) { ctx.fillStyle = 'rgba(255,90,160,0.55)'; for (let y = h.y; y < h.y + h.h; y += 6) ctx.fillRect(h.x + 2, y, 2, 3); }
        if (h.on) { ctx.fillStyle = '#ff3a8a'; ctx.fillRect(h.x - 1, h.y, h.w + 2, h.h); ctx.fillStyle = '#ffb0d8'; ctx.fillRect(h.x + 1, h.y, h.w - 2, h.h); ctx.fillStyle = '#fff'; ctx.fillRect(h.x + 2 + (t % 2), h.y, 1, h.h); }
        continue;
      }
      const x = Math.round(h.x), y = Math.round(h.y), hh = Math.min(h.h, vh - y);
      if (h.t < h.warn) {
        if (Math.floor(h.t / 5) % 2 === 0) { ctx.fillStyle = h.horiz ? 'rgba(255,90,160,0.28)' : 'rgba(255,230,120,0.25)'; ctx.fillRect(x, y, h.w, hh); }
        ctx.fillStyle = '#ffe27a';
        if (h.horiz) { for (let xx = x + (t % 8); xx < x + h.w; xx += 8) { ctx.fillRect(xx, y, 4, 1); ctx.fillRect(xx, y + hh - 1, 4, 1); } }
        else { for (let yy = y + (t % 8); yy < y + hh; yy += 8) { ctx.fillRect(x, yy, 1, 4); ctx.fillRect(x + h.w - 1, yy, 1, 4); } }
        if (h.style === 'geyser') { for (let i = 0; i < 3; i++) { ctx.fillStyle = '#ffd860'; J.pxRing(ctx, x + 3 + i * 5, vh - 12 - ((h.t * 0.6 + i * 9) % 14), 1 + (i & 1)); } }
        else if (!h.horiz) A.draw(ctx, 'sh_warnv', x + h.w / 2, Math.max(36, y + 10), {});
      } else if (h.t < h.warn + h.dur) {
        if (h.style === 'bolt') {
          let bx = x + h.w / 2; ctx.fillStyle = '#fff8b8';
          for (let yy = 0; yy < vh; yy += 6) { const nx = x + h.w / 2 + Math.round((J.hash(yy, t >> 1) - 0.5) * h.w * 0.9); ctx.fillStyle = '#ffe27a'; ctx.fillRect(Math.min(bx, nx) - 2, yy, Math.abs(nx - bx) + 5, 7); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.min(bx, nx) - 1, yy, Math.abs(nx - bx) + 3, 6); bx = nx; }
          ctx.fillStyle = 'rgba(255,248,184,0.25)'; ctx.fillRect(x, 0, h.w, vh);
        } else if (h.style === 'geyser') {
          const k = Math.min(1, (h.t - h.warn) / 8), top = Math.round(vh - (vh - y) * k);
          ctx.fillStyle = '#d0380e'; ctx.fillRect(x, top, h.w, vh - top); ctx.fillStyle = '#ff7a1e'; ctx.fillRect(x + 2, top, h.w - 4, vh - top); ctx.fillStyle = '#ffd860'; ctx.fillRect(x + 5 + (t % 3), top, h.w - 11, vh - top);
          ctx.fillStyle = '#ff7a1e'; J.pxDisc(ctx, x + h.w / 2, top, h.w / 2 + 2); ctx.fillStyle = '#ffd860'; J.pxDisc(ctx, x + h.w / 2, top - 1, h.w / 2 - 2);
        } else { // laser
          const c1 = h.col || '#ff3a8a', c2 = h.col2 || '#ffb0d8';
          ctx.fillStyle = c1; ctx.fillRect(x, y, h.w, hh); ctx.fillStyle = c2; if (h.horiz) ctx.fillRect(x, y + 2, h.w, hh - 4); else ctx.fillRect(x + 2, y, h.w - 4, hh);
          ctx.fillStyle = '#fff'; if (h.horiz) ctx.fillRect(x, y + (hh >> 1) - 1 + (t % 2), h.w, 2); else ctx.fillRect(x + (h.w >> 1) - 1 + (t % 2), y, 2, hh);
        }
      }
    }
    for (const w of G.warn) if (Math.floor(w.t / 5) % 2 === 0) { A.draw(ctx, 'sh_warn', 12, w.y, { flip: true }); }
  }
  const PU_SPR = { option: 'sh_pu_option', shield: 'sh_pu_shield', heart: 'sh_pu_heart', special: 'sh_pu_special' };
  function drawPickups(ctx) {
    const t = G.t;
    for (const k of G.pk) {
      if (k.dead) continue;
      if (k.type === 'coin') { A.draw(ctx, 'coin' + (1 + (Math.floor((t + k.x) / 6) % 3)), k.x, k.y + 7, {}); continue; }
      const spr = k.type === 'weapon' ? 'sh_pu_' + WEAPONS[(k.w + Math.floor(k.t / 100)) % 3] : PU_SPR[k.type];
      const pulse = 9 + Math.round(Math.sin(k.t * 0.15) * 1.5);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; J.pxDisc(ctx, k.x, k.y, pulse);
      ctx.fillStyle = '#fff6d8'; J.pxRing(ctx, k.x, k.y, pulse);
      A.draw(ctx, spr + (Math.floor(k.t / 12) % 2), k.x, k.y, {});
      if (k.type === 'weapon' && k.t % 100 > 84 && k.t % 4 < 2) A.draw(ctx, spr + '0', k.x, k.y, { sil: '#ffffff' });
    }
  }
  function drawEnemies(ctx) {
    const t = G.t;
    for (const e of G.en) {
      if (e.dead || e.a <= 0) continue;
      const k = e.k, name = k.f > 1 ? k.s + (Math.floor(e.t / k.fr) % k.f) : k.s;
      const x = Math.round(e.x), y = Math.round(e.y);
      const windFlash = e.wind > 0 && e.wind % 6 < 3;
      const o = { flip: e.flip, alpha: e.a };
      if (e.flash > 0) o.sil = '#ffffff'; else if (windFlash) o.sil = '#ffb0d8';
      if (e.flipY) { ctx.save(); ctx.translate(x, y); ctx.scale(1, -1); A.draw(ctx, name, 0, 0, o); ctx.restore(); } else A.draw(ctx, name, x, y, o);
      if (e.wind > 0 && k.beh !== 'dive') { ctx.fillStyle = '#ff3a8a'; J.pxRing(ctx, x - k.hw, y, 2 + ((e.wind / 5) | 0)); }
      if (k.carrier) { for (let i = 0; i < 3; i++) { const a = t * 0.07 + i * TAU / 3; A.draw(ctx, 'sh_glint', x + Math.cos(a) * 15, y + Math.sin(a) * 12, {}); } }
      if (k.beh === 'mid' && e.st === 1) { const w = 30, f = clamp(e.hp / k.hp, 0, 1); ctx.fillStyle = OUT; ctx.fillRect(x - w / 2 - 1, y - k.hh - 12, w + 2, 4); ctx.fillStyle = '#ff5a6a'; ctx.fillRect(x - w / 2, y - k.hh - 11, Math.round(w * f), 2); }
    }
  }
  function drawScarf(ctx, x, y, t, vy) {
    for (let i = 0; i < 9; i++) {
      const sx = Math.round(x - i * 2.4), sy = Math.round(y + Math.sin(t * 0.32 - i * 0.75) * (0.6 + i * 0.32) - vy * i * 0.7 + i * 0.3);
      ctx.fillStyle = OUT; ctx.fillRect(sx - 1, sy - 1, 4, 5);
    }
    for (let i = 0; i < 9; i++) {
      const sx = Math.round(x - i * 2.4), sy = Math.round(y + Math.sin(t * 0.32 - i * 0.75) * (0.6 + i * 0.32) - vy * i * 0.7 + i * 0.3);
      ctx.fillStyle = '#ef6c27'; ctx.fillRect(sx, sy, 3, 3); ctx.fillStyle = '#ffb65c'; ctx.fillRect(sx, sy, 3, 1); if (i > 6) { ctx.fillStyle = '#a8341c'; ctx.fillRect(sx, sy + 2, 2, 1); }
    }
  }
  function drawPlayer(ctx) {
    const p = G.p, R = G.ride, t = p.anim;
    if (p.dead && G.st > 40) return;
    const x = Math.round(p.x), y = Math.round(p.y);
    for (let i = 0; i < p.opts; i++) { const o = optPos(p, i); A.draw(ctx, 'sh_opt' + (Math.floor(t / 6) % 2), Math.round(o[0]), Math.round(o[1] + Math.sin(t * 0.1 + i * 2) * 2), {}); }
    if (p.inv > 0 && !p.dead && p.inv % 6 < 3 && G.state !== 'intro') return;
    const bank = R.banks ? (p.bank < -0.4 ? 0 : p.bank > 0.4 ? 2 : 1) : 1;
    const f = Math.floor(t / (R.slow || 2)) % R.frames;
    if (R.flame) { const fl = 6 + (t % 4) * 2; ctx.fillStyle = '#ff7a1e'; ctx.fillRect(x + R.flame[0] - fl, y + R.flame[1] - 2, fl, 5); ctx.fillStyle = '#ffd860'; ctx.fillRect(x + R.flame[0] - fl + 3, y + R.flame[1] - 1, fl - 3, 3); ctx.fillStyle = '#fff'; ctx.fillRect(x + R.flame[0] - 3, y + R.flame[1], 3, 1); }
    // tilted rides: the head, rim and scarf follow the sheared body
    const k = R.shear ? R.shear * (1 - bank) : 0, hdy = k ? Math.round(-(R.head[0] + 7) * k) : 0;
    if (R.scarf) drawScarf(ctx, x + R.scarf[0], y + R.scarf[1] + (k ? Math.round(-R.scarf[0] * k) : 0), t, p.vy);
    const bob = G.n === 5 ? [0, 1, 2, 1][f] - 1 : 0;
    const hurt = p.inv > 70 || p.dead;
    if (R.rim) { A.draw(ctx, R.spr + bank + f, x, y, {}); A.draw(ctx, hurt ? 'j_head_hurt' : 'j_head', x + R.head[0], y + R.head[1] + hdy, {}); A.draw(ctx, R.rim + bank, x, y, {}); }
    else if (G.n === 1) { A.draw(ctx, hurt ? 'j_head_hurt' : 'j_head', x + R.head[0], y + R.head[1] - (bank - 1), {}); A.draw(ctx, R.spr + bank + f, x, y, {}); }
    else { A.draw(ctx, R.spr + bank + f, x, y + bob, {}); A.draw(ctx, hurt ? 'j_head_hurt' : 'j_head', x + R.head[0], y + R.head[1] + bob + hdy, {}); }
    if (p.shield) { ctx.fillStyle = t % 8 < 4 ? '#8ee0ff' : '#d4ffff'; J.pxRing(ctx, x, y - 2, 24); ctx.fillStyle = 'rgba(140,220,255,0.18)'; J.pxDisc(ctx, x, y - 2, 23); }
    // the real hitbox, shown as a glint
    if (!p.dead && Math.floor(G.t / 8) % 2) A.draw(ctx, 'sh_glint', x + R.hit[0], y + R.hit[1], {});
    else if (!p.dead) { ctx.fillStyle = '#fff'; ctx.fillRect(x + R.hit[0] - 1, y + R.hit[1] - 1, 2, 2); }
    if (p.bombT > 0) { const k = 1 - p.bombT / 46, r = k * Math.hypot(VW(), VH()); ctx.fillStyle = '#fff6d8'; J.pxRing(ctx, x, y, r); J.pxRing(ctx, x, y, r - 2); ctx.fillStyle = '#8ee0ff'; J.pxRing(ctx, x, y, r * 0.8); J.pxRing(ctx, x, y, r * 0.55); }
  }
  function drawFx(ctx) {
    for (const f of G.fx) {
      if (f.dead) continue;
      const k = f.t / f.life, r = f.r * (0.35 + 0.65 * J.ease.outQuad(Math.min(1, k * 1.4)));
      if (k < 0.72) {
        ctx.fillStyle = k < 0.3 ? '#ff9a2a' : k < 0.5 ? '#e0582a' : '#7a3a52'; J.pxDisc(ctx, f.x, f.y, r);
        if (k < 0.55) { ctx.fillStyle = k < 0.22 ? '#ffe27a' : '#ff9a2a'; J.pxDisc(ctx, f.x - r * 0.12, f.y - r * 0.15, r * (0.78 - k * 0.6)); }
        if (k < 0.3) { ctx.fillStyle = '#ffffff'; J.pxDisc(ctx, f.x - r * 0.15, f.y - r * 0.2, r * (0.5 - k)); }
      } else { ctx.fillStyle = '#5a3a5a'; J.pxRing(ctx, f.x, f.y - (k - 0.7) * 10, r); if (k < 0.86) J.pxRing(ctx, f.x, f.y - (k - 0.7) * 10, r - 1); }
    }
  }
  function drawHUD(ctx) {
    const S = J.session, p = G.p, sl = J.view.safeL || 0, sr = J.view.safeR || 0, st = J.view.safeT || 0;
    const touchUI = document.body.classList.contains('touch') && !document.body.classList.contains('hide-touch');
    const rightPad = touchUI ? Math.ceil(54 * (J.view.dpr || 1) / J.view.scale) + 4 : 6;
    ctx.save(); ctx.translate(sl, st);
    const vw = VW() - sl - sr;
    for (let i = 0; i < 3; i++) { const full = i < S.hearts; text(ctx, '@', 6 + i * 9, 5, { color: full ? '#ff4a5a' : '#5a3a5a' }); if (full && S.hearts === 1 && G.t % 30 < 15) text(ctx, '@', 6 + i * 9, 5, { color: '#ffb0b0' }); }
    A.draw(ctx, 'j_head', 4, 13, {}); text(ctx, 'x' + S.lives, 19, 18);
    A.draw(ctx, 'coin_s', 38, 13, {}); text(ctx, 'x' + String(S.coins).padStart(2, '0'), 43, 5);
    // weapon + level pips
    let x = 74;
    panel(ctx, x, 2, 19, 19, 'rgba(28,16,44,0.6)', '#8a7aa8'); A.draw(ctx, 'sh_pu_' + p.wpn + '0', x + 9, 11, {});
    for (let i = 0; i < 3; i++) { ctx.fillStyle = OUT; ctx.fillRect(x + 22, 16 - i * 6, 5, 5); ctx.fillStyle = i < p.lvl ? '#ffe27a' : '#4a3a5a'; ctx.fillRect(x + 23, 17 - i * 6, 3, 3); }
    // special meter
    x = 106; const mw = Math.min(54, vw - x - 70), full = p.meter >= 100;
    ctx.fillStyle = OUT; ctx.fillRect(x - 1, 5, mw + 2, 8); ctx.fillStyle = '#2a1e3a'; ctx.fillRect(x, 6, mw, 6);
    ctx.fillStyle = full ? (G.t % 16 < 8 ? '#ffe27a' : '#fff6d8') : '#a06ae0'; ctx.fillRect(x, 6, Math.round(mw * p.meter / 100), 6);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x, 6, Math.round(mw * p.meter / 100), 2);
    text(ctx, full ? 'SPECIAL!' : 'SPECIAL', x, 15, { color: full ? '#ffe27a' : '#8a7aa8' });
    const sc = String(S.score).padStart(7, '0'); text(ctx, sc, vw - rightPad - F.width(sc), 5);
    // boss bar
    const b = G.boss;
    if (b && b.state !== 'enter') {
      const bw = Math.min(150, vw - 80), bx = Math.round(vw / 2 - bw / 2), by = 27, f = clamp(b.gauge() / b.gaugeMax, 0, 1);
      ctx.fillStyle = OUT; ctx.fillRect(bx - 2, by - 1, bw + 4, 7); ctx.fillStyle = '#3a1e3a'; ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = f > 0.66 ? '#ff5a6a' : f > 0.33 ? '#ff9a2a' : (G.t % 10 < 5 ? '#ffe27a' : '#ff5a6a'); ctx.fillRect(bx, by, Math.round(bw * f), 5);
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(bx, by, Math.round(bw * f), 1);
      ctx.fillStyle = OUT; ctx.fillRect(bx + Math.round(bw / 3), by, 1, 5); ctx.fillRect(bx + Math.round(bw * 2 / 3), by, 1, 5);
      text(ctx, G.S.bossName, vw / 2, by + 8, { align: 'center', color: '#ffb0b0' });
    }
    ctx.restore();
  }
  function draw(ctx) {
    if (!G) return;
    const vw = VW(), vh = VH();
    ctx.save();
    if (G.shake > 0 && J.save.opts.shake && !G.paused) ctx.translate(Math.round(rr(-1, 1) * Math.min(4, G.shake * 0.4)), Math.round(rr(-1, 1) * Math.min(4, G.shake * 0.4)));
    drawBG(ctx);
    if (G.boss && G.boss.drawBack) G.boss.drawBack(ctx);
    drawTerrain(ctx);
    drawAmbient(ctx);
    drawPickups(ctx);
    drawEnemies(ctx);
    if (G.boss) G.boss.draw(ctx);
    for (const s of G.ps) if (!s.dead) A.draw(ctx, s.spr, s.x, s.y, {});
    drawPlayer(ctx);
    drawFx(ctx);
    G.parts.draw(ctx, 0, 0);
    if (G.bg) for (const L of G.bg.fg) { ctx.globalAlpha = L.a; tile(ctx, L.c, G.scroll * L.sp, L.y); ctx.globalAlpha = 1; }
    drawHazards(ctx);
    for (const s of G.es) if (!s.dead) A.draw(ctx, s.spr + (Math.floor(G.t / 5) % 2), s.x, s.y, {});
    ctx.restore();
    // storm tint toward the stage-1 boss
    if (G.n === 1) { const k = clamp((G.time - 100 * 60) / 1500, 0, 1) * 0.42; if (k > 0) { ctx.fillStyle = `rgba(40,30,90,${k.toFixed(3)})`; ctx.fillRect(0, 0, vw, vh); } }
    if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${G.flash.toFixed(2)})`; ctx.fillRect(0, 0, vw, vh); }
    if (G.fadeIn > 0) { ctx.fillStyle = '#140c1c'; J.pxIris(ctx, G.p.x, G.p.y, Math.hypot(vw, vh) * (1 - G.fadeIn / 24)); }
    drawHUD(ctx);
    if (G.msg) { const a = Math.min(1, G.msg.t / 8, (130 - G.msg.t) / 20); ctx.globalAlpha = Math.max(0, a); const w = F.width(G.msg.text) + 16; panel(ctx, vw / 2 - w / 2, 40, w, 13, 'rgba(28,16,44,0.85)', '#ffe27a'); text(ctx, G.msg.text, vw / 2, 43, { align: 'center', color: G.msg.t % 16 < 8 ? '#ffe27a' : '#fff6d8' }); ctx.globalAlpha = 1; }
    if (G.state === 'intro') {
      const k = Math.min(1, G.st / 20), y = Math.round(vh * 0.3);
      ctx.fillStyle = 'rgba(20,10,30,0.6)'; ctx.fillRect(0, y - 8, vw * k, 44);
      if (G.st > 12) { text(ctx, 'FLIGHT ' + G.n, vw / 2, y - 2, { align: 'center', color: '#8ee0ff' }); const nm = J.SHMUP_NAMES[G.n - 1].toUpperCase(); F.gradient(ctx, nm, Math.round(vw / 2 - F.width(nm, 2) / 2), y + 10, 2, ['#ffffff', '#ffe27a', '#ff9a2a'], OUT, 2); }
      if (G.st > 50 && G.st % 20 < 12) text(ctx, 'READY!', vw / 2, y + 44, { align: 'center' });
      if (G.st > 30) { const d = J.input.lastDevice; const s = d === 'touch' ? 'A: FIRE   B: SPECIAL' : d === 'pad' ? J.input.padLabel('jump') + ': FIRE   ' + J.input.padLabel('action') + ': SPECIAL' : 'HOLD Z: FIRE   X: SPECIAL'; text(ctx, s, vw / 2, vh - 22, { align: 'center', color: '#c8c0e0' }); }
    }
    if (G.state === 'warning' && G.st < 124) {
      const y = Math.round(vh * 0.4); ctx.fillStyle = G.st % 20 < 10 ? 'rgba(200,30,50,0.35)' : 'rgba(200,30,50,0.18)'; ctx.fillRect(0, y - 10, vw, 40);
      ctx.fillStyle = '#ffe27a'; for (let x = -((G.st * 2) % 16); x < vw; x += 16) { ctx.fillRect(x, y - 10, 8, 2); ctx.fillRect(x + 8, y + 28, 8, 2); }
      if (G.st % 20 < 14) F.gradient(ctx, 'WARNING!', Math.round(vw / 2 - F.width('WARNING!', 3) / 2), y - 2, 3, ['#ffffff', '#ffe27a', '#ff5a3a'], OUT, 2);
      text(ctx, G.S.bossName + ' APPROACHES', vw / 2, y + 22, { align: 'center', color: '#fff6d8' });
    }
    if (G.state === 'clear') drawClear(ctx);
    if (G.paused) {
      ctx.fillStyle = 'rgba(16,8,28,0.7)'; ctx.fillRect(0, 0, vw, vh);
      const top = Math.max(6, Math.round((vh - G.menu.height() - 50) / 2));
      text(ctx, 'PAUSED', vw / 2, top, { align: 'center', color: '#ffe27a', scale: 2 });
      text(ctx, 'FLIGHT ' + G.n + ' - ' + J.SHMUP_NAMES[G.n - 1].toUpperCase(), vw / 2, top + 20, { align: 'center', color: '#c8c0e0' });
      G.menu.draw(ctx, vw / 2, top + 34, G.pt);
    }
  }
  function drawClear(ctx) {
    const vw = VW(), vh = VH(), k = Math.min(1, G.st / 20);
    ctx.fillStyle = `rgba(16,8,28,${(0.6 * k).toFixed(2)})`; ctx.fillRect(0, 0, vw, vh);
    if (G.st < 12) return;
    F.gradient(ctx, 'STAGE CLEAR!', Math.round(vw / 2 - F.width('STAGE CLEAR!', 3) / 2), 16, 3, ['#ffffff', '#ffe27a', '#ff9a2a'], OUT, 3);
    const pw = Math.min(250, vw - 20), px = Math.round(vw / 2 - pw / 2), rows = G.rows;
    panel(ctx, px, 50, pw, 22 + rows.length * 16, '#1c102c');
    for (let i = 0; i < G.shown; i++) {
      const r = rows[i], y = 60 + i * 16;
      text(ctx, r[0], px + 10, y); text(ctx, String(r[1]), px + pw / 2 + 24, y, { color: '#8ee0ff' });
      const s = '+' + r[2]; text(ctx, s, px + pw - 10 - F.width(s), y, { color: '#ffe27a' });
    }
    if (G.shown >= rows.length) {
      text(ctx, 'SCORE ' + J.session.score, vw / 2, 66 + rows.length * 16 + 10, { align: 'center', color: '#ffffff' });
      if (Math.floor(G.st / 30) % 2) text(ctx, ui.prompt('CONTINUE'), vw / 2, vh - 20, { align: 'center' });
    }
  }

  // =====================================================================================
  // BOSSES
  // =====================================================================================
  const BOSS = {};
  const pHit = () => { const p = G.p; return [p.x + G.ride.hit[0], p.y + G.ride.hit[1]]; };
  const coreVar = (p) => { const f = p.hp / p.max; return f > 0.6 ? '' : f > 0.3 ? 'shc_y' : (G.t % 8 < 4 ? 'shc_r' : 'shc_y'); };
  // Shared boss frame: parts (offsets from x,y) with hp, armour, gauge membership; an attack
  // scheduler (one attack at a time, each with a tell), three phases by gauge thirds, staged death.
  class Boss {
    constructor() {
      this.x = VW() + 120; this.y = VH() / 2; this.t = 0; this.st = 0; this.state = 'enter'; this.phase = 1;
      this.parts = []; this.atk = null; this.at = 0; this.rest = 70; this.rage = 0; this.seq = 0; this.hitSfx = 0; this.alpha = 1;
    }
    part(o) { const p = Object.assign({ ox: 0, oy: 0, hw: 8, hh: 8, hp: 1, dead: false, flash: 0, armor: false, g: false, solid: true, shut: false, x: -999, y: -999, sc: 500 }, o); p.max = p.hp; this.parts.push(p); return p; }
    done() { this.gaugeMax = this.gauge(); this.place(); const ph = +Q.get('phase'); if (ph > 1 && !this.skipped) { this.skipped = true; const k = ph === 2 ? 0.62 : 0.3; for (const p of this.parts) if (p.g) p.hp = Math.ceil(p.max * k); } }
    place() { for (const p of this.parts) { p.x = this.x + p.ox; p.y = this.y + p.oy; } }
    gauge() { let s = 0; for (const p of this.parts) if (p.g) s += Math.max(0, p.hp); return s; }
    vuln(p) { return !p.dead && !p.armor && !p.shut && this.state === 'fight' && this.alpha > 0.5; }
    // a shot hits the front-most overlapping part: weak points / barriers / guns sit in front of armour plating
    hitShot(s) {
      if (this.state === 'dying') return;
      let best = null, bz = -1, be = 1e9;
      for (const p of this.parts) {
        if (p.dead || p.ghost || Math.abs(p.x - s.x) >= p.hw + s.hw || Math.abs(p.y - s.y) >= p.hh + s.hh) continue;
        if (s.pierce && s.hits.indexOf(p) >= 0) continue;
        const z = p.armor ? 0 : 1, e = p.x - p.hw;
        if (z > bz || (z === bz && e < be)) { best = p; bz = z; be = e; }
      }
      const p = best; if (!p) return;
      if (s.pierce) s.hits.push(p);
      if (!this.vuln(p)) { s.dead = true; spark(s.x + s.hw, s.y, '#c8c0e0'); if (G.t % 4 === 0) sfx('clank'); return; }
      this.damage(p, s.dmg); spark(s.x + s.hw, s.y, p.core ? '#8ee0ff' : null);
      if (!s.pierce) s.dead = true;
    }
    damage(p, d) {
      if (p.dead) return;
      p.hp -= d; p.flash = 4;
      if (this.hitSfx <= 0) { sfx(p.core ? 'bosshit' : 'stomp'); this.hitSfx = p.core ? 10 : 6; }
      if (p.hp <= 0) {
        p.hp = 0;
        if (p.core) { this.die(); return; }
        p.dead = true; addScore(p.sc, p.x, p.y - 10, true); boom(p.x, p.y, 14, 12); shake(8); sfx('boom'); sfx('break');
        G.parts.burst(p.x, p.y, 6, { type: 'debris', color: G.S.debris || '#8a7aa8', speed: 2.4, life: 40, g: 0.1 });
        if (p.onDie) p.onDie(p);
      }
    }
    bombed(d) { if (this.state !== 'fight') return; for (const p of this.parts) if (this.vuln(p) && p.x < VW() + 8) this.damage(p, p.core ? d * 0.5 : d); }
    target() { let b = null, bd = 1e9; const py = G.p.y; for (const p of this.parts) if (this.vuln(p) && p.x < VW() - 6 && p.x > G.p.x + 30) { const d = Math.abs(p.y - py) + (p.core ? -20 : 0); if (d < bd) { bd = d; b = p; } } return b ? [b.x, b.y] : null; }
    boxes() { const o = []; for (const p of this.parts) if (!p.dead && p.solid && !p.ghost) o.push(p); return o; }
    // attack plumbing
    startAtk(name) { this.atk = name; this.at = 0; }
    endAtk(rest) { this.atk = null; this.rest = rest !== undefined ? rest : Math.max(26, 70 - this.phase * 14); }
    update() {
      this.t++; if (this.hitSfx > 0) this.hitSfx--; if (this.rage > 0) this.rage--;
      for (const p of this.parts) if (p.flash > 0) p.flash--;
      if (this.state === 'enter') { this.enter(); if (this.state === 'fight') { G.state = 'boss'; } }
      else if (this.state === 'fight') {
        const f = this.gauge() / this.gaugeMax, ph = f > 0.667 ? 1 : f > 0.334 ? 2 : 3;
        if (ph > this.phase) { this.phase = ph; this.rage = 70; this.atk = null; this.rest = 80; G.flash = 0.45; shake(12); sfx('roar'); sfx('thunder'); for (const s of G.es) spark(s.x, s.y, '#ffb0d8'); G.es.length = 0; if (this.onPhase) this.onPhase(ph); }
        this.move();
        if (this.rage <= 0) { if (this.atk) { this.at++; this['a_' + this.atk](); } else if (--this.rest <= 0) this.startAtk(this.pick()); }
      } else if (this.state === 'dying') this.dying();
      this.place();
      // contact
      const p = G.p; if (p.dead || this.state === 'dying' || this.alpha < 0.5) return;
      const [hx, hy] = pHit();
      for (const q of this.parts) if (!q.dead && q.solid && !q.ghost && Math.abs(q.x - hx) < q.hw + 1 && Math.abs(q.y - hy) < q.hh + 1) { hurtPlayer(); if (hx < q.x) { p.x -= 3; p.vx = -2; } break; }
    }
    die() {
      this.state = 'dying'; this.st = 0; G.state = 'bossdie'; this.atk = null;
      for (const s of G.es) { spark(s.x, s.y, '#ffe27a'); G.pk.push({ type: 'coin', x: s.x, y: s.y, t: 0, vx: rr(-0.3, 0.6), vy: rr(-0.6, 0.6), anch: false }); } G.es.length = 0;
      for (const e of G.en) if (!e.dead) killEnemy(e, false);
      for (const h of G.hz) h.dead = true; G.wind = null;
      G.freeze = 10; G.flash = 0.8; shake(16); sfx('bosshit'); sfx('boom'); J.audio.stopSong && J.audio.stopSong();
    }
    dying() {
      const s = ++this.st, live = this.parts;
      if (s % 5 === 0 && s < 130) { const q = live[(Math.random() * live.length) | 0]; boom(q.x + rr(-q.hw, q.hw), q.y + rr(-q.hh, q.hh), rr(8, 18), 6); shake(6); if (s % 10 === 0) sfx('boom'); }
      if (s === 60 || s === 100) { G.flash = 0.5; sfx('cannon'); }
      this.x += 0.15; this.y += s * 0.004; if (this.onDying) this.onDying(s);
      if (s === 140) {
        G.flash = 1; shake(20); sfx('giant'); sfx('boom');
        for (const q of live) if (!q.dead) { boom(q.x, q.y, 20, 14); G.parts.burst(q.x, q.y, 4, { type: 'debris', color: G.S.debris || '#8a7aa8', speed: 3, life: 50, g: 0.1 }); }
        addScore(20000, this.x - 20, this.y - 20, true);
        for (let i = 0; i < 12; i++) G.pk.push({ type: 'coin', x: this.x + rr(-30, 30), y: this.y + rr(-30, 30), t: 0, vx: rr(-2.4, 0.4), vy: rr(-2, 2), anch: false });
      }
      if (s === 150) { G.boss = null; G.clearIn = 80; }
    }
    // drawing helpers
    spr(ctx, name, x, y, p, o) {
      const d = o || {}; const opt = { flip: d.flip, variant: d.variant, alpha: this.alpha < 1 ? this.alpha : d.alpha };
      if ((p && p.flash > 0) || (this.state === 'dying' && this.st % 8 < 2)) opt.sil = '#ffffff';
      else if (this.rage > 0 && this.rage % 10 < 5) opt.sil = '#ff5a6a';
      if (d.flipY) { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(1, -1); A.draw(ctx, name, 0, 0, opt); ctx.restore(); } else A.draw(ctx, name, Math.round(x), Math.round(y), opt);
    }
    enterGlide(hx, hy, spd) { this.x += Math.max(-spd, (hx - this.x) * 0.05) ; this.y += (hy - this.y) * 0.05; if (Math.abs(this.x - hx) < 1.5) { this.state = 'fight'; this.rest = 40; } }
  }
  // pink ring wind-up on a part (the same tell regular enemies use)
  function windRing(ctx, p, k) { if (!p || p.dead) return; ctx.fillStyle = G.t % 6 < 3 ? '#ff3a8a' : '#ffb0d8'; J.pxRing(ctx, p.x, p.y, Math.max(2, Math.round(p.hw + 2 + k * 6))); }

  // ---------------------------------------------------------------- 1: CAPTAIN THUNDERHEAD
  BOSS[1] = class extends Boss {
    constructor() {
      super();
      this.hull = this.part({ ox: 0, oy: -2, hw: 46, hh: 14, armor: true });
      this.cloud = this.part({ ox: 4, oy: -24, hw: 36, hh: 9, armor: true });
      this.gond = this.part({ ox: 14, oy: 25, hw: 13, hh: 7, armor: true });
      this.core = this.part({ ox: -6, oy: 26, hw: 6, hh: 6, hp: 110, g: true, core: true });
      this.puffs = [[-22, 16], [-25, 27], [-22, 38]].map(([x, y]) => this.part({ ox: x, oy: y, hw: 6, hh: 6, hp: 14, g: true, sc: 300, puff: true }));
      this.engT = this.part({ ox: -46, oy: 18, hw: 9, hh: 7, hp: 26, sc: 1500 });
      this.engB = this.part({ ox: 38, oy: 18, hw: 9, hh: 7, hp: 26, sc: 1500 });
      this.hx = VW() - 72; this.done();
    }
    enter() { this.enterGlide(this.hx, VH() * 0.45, 1.6); }
    move() { const vh = VH(), amp = this.phase === 1 ? 0.12 : 0.2; this.hx = VW() - 72; this.x += (this.hx + Math.sin(this.t * 0.009) * 10 - this.x) * 0.05; const ty = clamp(vh * 0.46 + Math.sin(this.t * 0.013) * vh * amp, 66, vh - 44); if (this.atk !== 'gust') this.y += (ty - this.y) * 0.04; }
    pick() { const P = this.phase, s = this.seq++; const L = P === 1 ? ['rain', 'bolt'] : P === 2 ? ['rain', 'gust', 'bolt'] : ['bolt', 'gulls', 'gust', 'rain']; return L[s % L.length]; }
    a_rain() {
      const a = this.at, engs = [this.engT, this.engB].filter((e) => !e.dead);
      if (a === 1) sfx('charge');
      if (a >= 34 && (a - 34) % 14 === 0 && a <= 34 + 14 * (this.phase === 3 ? 3 : 2)) {
        sfx('fire');
        if (!engs.length) eshot(this.core.x - 8, this.core.y, aim(this.core.x, this.core.y), G.S.bs, 'sh_eb', true);
        for (const e of engs) eshot(e.x - 11, e.y + 1, aim(e.x - 11, e.y), G.S.bs, 'sh_eb', true);
      }
      if (a > 34 + 14 * 3 + 10) this.endAtk();
    }
    a_bolt() {
      const a = this.at;
      if (a === 1) { sfx('thunder'); G.flash = 0.25; }
      if (a === 24) {
        const px = G.p.x + G.ride.hit[0], n = this.phase;
        const xs = n === 1 ? [px] : n === 2 ? [px, px + (px < VW() * 0.4 ? 90 : -90)] : [px - 70, px, px + 70];
        for (const x of xs) G.hz.push({ style: 'bolt', x: Math.round(clamp(x, 20, VW() - 150)) - 7, y: 0, w: 14, h: VH(), t: 0, warn: 62, dur: 24 });
        sfx('tick');
      }
      if (a > 120) this.endAtk();
    }
    a_gust() {
      const a = this.at;
      if (a === 1) { sfx('whoosh'); G.msg = { text: 'GUST!', t: 40 }; }
      if (a === 56) { G.wind = { fx: -1.05, fy: 0, t: 0, warn: 0, dur: 130 }; sfx('whoosh'); fan(this.x - 50, this.y + 2, aim(this.x - 50, this.y), this.phase === 3 ? 5 : 3, 0.8, G.S.bs * 0.9, 'sh_eb', true); }
      if (a === 100 && this.phase === 3) fan(this.x - 50, this.y + 2, aim(this.x - 50, this.y), 4, 0.7, G.S.bs * 0.9, 'sh_eb', true);
      if (a > 150) this.endAtk();
    }
    a_gulls() {
      const a = this.at;
      if (a === 1) sfx('roar');
      if (a === 30) { const y = laneY(G.p.y < VH() / 2 ? 0.75 : 0.25, VW()); for (let i = 0; i < 4; i++) later(i * 16, () => spawn('gull', VW() + 20, y + (i % 2) * 4)); }
      if (a > 90) this.endAtk(30);
    }
    draw(ctx) {
      const x = this.x, y = this.y, t = this.t, inhale = this.atk === 'gust' && this.at < 56;
      const bob = Math.round(Math.sin(t * 0.05) * 1.5);
      // gondola + rigging
      ctx.fillStyle = OUT; ctx.fillRect(Math.round(x - 8), Math.round(y + 10), 1, 10); ctx.fillRect(Math.round(x + 18), Math.round(y + 10), 1, 10);
      this.spr(ctx, 'sb1_gond', x + 6, y + 25 + bob, this.gond);
      this.spr(ctx, 'sb1_core' + (Math.floor(t / 6) % 2), this.core.x, this.core.y + bob, this.core, { variant: coreVar(this.core) });
      this.spr(ctx, 'sb1_hull', x, y - 2, this.hull);
      this.spr(ctx, 'sb1_eng' + (Math.floor(t / 2) % 2), x + 50, y - 1, null);
      // rain cannons hang under the hull
      for (const e of [this.engT, this.engB]) { if (e.dead) { if (G.t % 4 === 0) G.parts.add({ x: e.x + rr(-3, 3), y: e.y - 2, vy: -0.6, vx: 0.4, life: 26, color: '#5a5a7a', size: 3, shrink: true }); this.spr(ctx, 'sb1_gunX', e.x, e.y + bob, null); continue; } this.spr(ctx, 'sb1_gun' + (this.atk === 'rain' && this.at > 30 && G.t % 6 < 3 ? 1 : 0), e.x, e.y + bob, e); }
      this.spr(ctx, 'sb1_cloud' + (Math.floor(t / 20) % 2), x + 4, y - 24, this.cloud);
      this.spr(ctx, inhale ? 'sb1_face1' : (this.rage > 0 || this.phase === 3) ? 'sb1_face2' : 'sb1_face0', x - 40, y - 3, null);
      if (this.state !== 'dying' || this.st < 140) this.spr(ctx, 'sb1_hat', x - 22, y - 38 + (this.atk === 'bolt' && this.at < 30 ? -3 : 0), null);
      for (const p of this.puffs) if (!p.dead) this.spr(ctx, 'sb1_puff' + (Math.floor((t + p.oy) / 16) % 2), p.x, p.y + bob, p);
      // tells
      if (this.atk === 'rain' && this.at < 34) for (const e of [this.engT, this.engB]) windRing(ctx, e, this.at / 34);
      if (this.atk === 'bolt' && this.at < 24 && G.t % 4 < 2) A.draw(ctx, 'sb1_cloud0', x + 4, y - 24, { sil: '#fff8b8' });
      if (inhale) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 8; i++) { const k = ((this.at * 2 + i * 13) % 40) / 40, a = i * 0.8; ctx.fillRect(Math.round(x - 52 - Math.cos(a) * 60 * (1 - k)), Math.round(y - 2 + Math.sin(a) * 40 * (1 - k)), 4, 1); } }
    }
    onDying(s) { if (s === 1) G.parts.add({ type: 'sprite', sprite: 'sb1_hat', x: this.x - 22, y: this.y - 38, vx: -0.6, vy: -2.4, g: 0.06, life: 120 }); }
  };

  // ---------------------------------------------------------------- 2: GLIMMERJAW
  BOSS[2] = class extends Boss {
    constructor() {
      super();
      this.body = this.part({ ox: 8, oy: 2, hw: 38, hh: 20, armor: true });
      this.jaw = this.part({ ox: -30, oy: 12, hw: 12, hh: 10, armor: true });
      this.lure = this.part({ ox: -44, oy: -40, hw: 6, hh: 6, hp: 150, g: true, core: true, solid: false });
      this.finT = this.part({ ox: 14, oy: -26, hw: 9, hh: 7, hp: 28, sc: 1500 });
      this.finB = this.part({ ox: 16, oy: 28, hw: 9, hh: 7, hp: 28, sc: 1500 });
      this.hx = VW() - 70; this.open = 0; this.dash = null; this.done();
    }
    enter() { this.enterGlide(this.hx, VH() * 0.5, 1.4); }
    lurePos() { const k = this.t * 0.03, sw = this.atk === 'bubbles' && this.at < 36 ? 0 : 1; this.lure.ox = -44 + Math.sin(k) * 5 * sw; this.lure.oy = -40 + Math.cos(k * 1.3) * 4 * sw; }
    move() {
      this.lurePos();
      if (this.atk === 'lunge') return;
      const vh = VH(); this.hx = VW() - 70;
      const ty = clamp(vh * 0.52 + Math.sin(this.t * 0.011) * vh * (this.phase === 1 ? 0.12 : 0.2), 70, vh - 44);
      this.x += (this.hx + Math.sin(this.t * 0.02) * 6 - this.x) * 0.05; this.y += (ty - this.y) * 0.035;
      this.open = Math.max(0, this.open - 0.08);
    }
    pick() { const P = this.phase, s = this.seq++; const L = P === 1 ? ['bubbles', 'spines', 'lunge'] : P === 2 ? ['bubbles', 'spit', 'lunge', 'spines'] : ['lunge', 'bubbles', 'spines', 'lunge', 'spit']; return L[s % L.length]; }
    a_bubbles() {
      const a = this.at; this.open = Math.min(1, a / 30);
      if (a === 1) sfx('bubble');
      const fire = (off) => { const n = this.phase === 1 ? 7 : 9; for (let i = 0; i < n; i++) eshot(this.x - 34, this.y + 10, Math.PI * 0.5 + (i / (n - 1)) * Math.PI + off, G.S.bs * 0.8, 'sh_ebig', true); sfx('bubble'); sfx('fire'); };
      if (a === 36) fire(0);
      if (a === 70 && this.phase > 1) fire(Math.PI / 16);
      if (a > 90) this.endAtk();
    }
    a_spines() {
      const a = this.at, fins = [this.finT, this.finB].filter((f) => !f.dead);
      if (!fins.length) { this.endAtk(10); return; }
      if (a === 1) sfx('charge');
      if (a === 32 || (this.phase > 1 && a === 52)) for (const f of fins) { sfx('fire'); fan(f.x - 6, f.y, aim(f.x, f.y), 3, 0.5, G.S.bs, 'sh_espike', true); }
      if (a > 70) this.endAtk();
    }
    a_spit() {
      const a = this.at; this.open = Math.min(1, a / 20);
      if (a === 1) sfx('growl');
      if (a >= 24 && a <= 24 + 3 * 12 && (a - 24) % 12 === 0) { spawn('fish', this.x - 38, this.y + 10); sfx('bubble'); }
      if (a > 80) this.endAtk();
    }
    a_lunge() {
      const a = this.at, vw = VW();
      if (a === 1) { sfx('growl'); this.dash = { y: this.y }; }
      if (a < 50) { // pull back while tracking Jamie's row
        this.x += (VW() - 50 - this.x) * 0.06; this.dash.y += clamp(G.p.y - 10 - this.dash.y, -1.4, 1.4); this.y += (clamp(this.dash.y, 56, VH() - 40) - this.y) * 0.12; this.open = a / 50;
        if (a % 10 === 0) sfx('tick');
      } else if (a < 130) { this.x -= Math.min(5.4, (a - 50) * 0.3); this.open = 1; if (a % 3 === 0) G.parts.add({ type: 'ring', x: this.x + 40, y: this.y + rr(-14, 14), vx: 1, r0: 1, r1: 4, life: 20, color: '#c8f0ff' }); if (this.x < -120) { this.x = vw + 110; this.at = 129; } }
      else { this.x += (vw - 70 - this.x) * 0.05; this.open = 0; if (a > (this.phase === 3 && !this.again ? 150 : 190)) { if (this.phase === 3 && !this.again) { this.again = true; this.at = 0; return; } this.again = false; this.endAtk(); } }
    }
    draw(ctx) {
      const x = this.x, y = this.y, t = this.t;
      // stalk: a curved line of pixels from the forehead to the lure
      const bx = x - 18, by = y - 22, lx = this.lure.x, ly = this.lure.y;
      for (let i = 0; i <= 24; i++) { const k = i / 24, cx = lerp(lerp(bx, bx - 8, k), lerp(bx - 8, lx, k), k), cy = lerp(lerp(by, by - 26, k), lerp(by - 26, ly, k), k); ctx.fillStyle = OUT; ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 3); }
      for (let i = 0; i <= 24; i++) { const k = i / 24, cx = lerp(lerp(bx, bx - 8, k), lerp(bx - 8, lx, k), k), cy = lerp(lerp(by, by - 26, k), lerp(by - 26, ly, k), k); ctx.fillStyle = '#4a5ab0'; ctx.fillRect(Math.round(cx), Math.round(cy), 1, 1); }
      for (const f of [this.finT, this.finB]) { if (f.dead) continue; this.spr(ctx, 'sb2_fin', f.x, f.y, f, { flipY: f === this.finB }); }
      this.spr(ctx, 'sb2_body' + (this.open > 0.5 ? 1 : 0), x, y, this.body);
      if (this.finT.dead) this.spr(ctx, 'sb2_stub', this.finT.x, this.finT.y + 4, null); if (this.finB.dead) this.spr(ctx, 'sb2_stub', this.finB.x, this.finB.y - 4, null, { flipY: true });
      const L = this.lure, glow = this.atk === 'bubbles' && this.at < 36 ? (G.t % 4 < 2) : this.atk === 'lunge' && this.at < 50 ? (G.t % 8 < 4) : false;
      ctx.fillStyle = 'rgba(160,255,255,0.18)'; J.pxDisc(ctx, L.x, L.y, 14 + Math.sin(t * 0.1) * 2 + (glow ? 8 : 0));
      this.spr(ctx, 'sb2_lure' + (Math.floor(t / 8) % 2), L.x, L.y, L, { variant: coreVar(L) });
      if (glow) A.draw(ctx, 'sb2_lure0', L.x, L.y, { sil: '#ffffff' });
      if (this.atk === 'spines' && this.at < 32) for (const f of [this.finT, this.finB]) windRing(ctx, f, this.at / 32);
      if (this.atk === 'lunge' && this.at < 50 && this.dash && G.t % 8 < 5) { // row warning stripe
        const yy = Math.round(this.y + 4); ctx.fillStyle = 'rgba(255,90,160,0.22)'; ctx.fillRect(0, yy - 18, VW(), 36); ctx.fillStyle = '#ffe27a'; for (let xx = (G.t * 2) % 12; xx < VW(); xx += 12) { ctx.fillRect(xx, yy - 18, 6, 1); ctx.fillRect(xx, yy + 17, 6, 1); }
        A.draw(ctx, 'sh_warn', 12, yy, { flip: false });
      }
    }
  };

  // ---------------------------------------------------------------- 3: COUNT BATULA
  BOSS[3] = class extends Boss {
    constructor() {
      super();
      this.body = this.part({ ox: 0, oy: -4, hw: 13, hh: 20, armor: true });
      this.med = this.part({ ox: 0, oy: 12, hw: 8, hh: 8, hp: 150, g: true, core: true });
      this.wingL = this.part({ ox: -34, oy: -18, hw: 17, hh: 13, hp: 40, sc: 2000 });
      this.wingR = this.part({ ox: 34, oy: -18, hw: 17, hh: 13, hp: 40, sc: 2000 });
      this.fams = [0, 1].map((i) => this.part({ ox: 0, oy: 0, hw: 5, hh: 4, hp: 6, sc: 300, fam: i, solid: true }));
      this.hx = VW() - 64; this.wrap = 0; this.flap = 0; this.dest = null; this.done();
    }
    enter() { this.enterGlide(this.hx, VH() * 0.48, 1.5); this.famPos(); }
    famPos() { for (const f of this.fams) { const a = this.t * 0.035 + f.fam * Math.PI; f.ox = Math.cos(a) * 46; f.oy = 18 + Math.sin(a) * 26; } }
    onPhase() { for (const f of this.fams) { f.dead = false; f.hp = f.max; } }
    move() {
      this.famPos(); this.flap += this.atk === 'swarm' && this.at < 40 ? 0.35 : 0.16;
      this.med.shut = this.wrap > 0.5; this.wingL.ghost = this.wingR.ghost = this.wrap >= 0.5;
      if (this.atk === 'mist') return;
      const vh = VH(); this.hx = VW() - 64;
      const ty = clamp(vh * 0.48 + Math.sin(this.t * 0.011) * vh * 0.15, 64, vh - 40);
      this.x += (this.hx + Math.sin(this.t * 0.023) * 8 - this.x) * 0.04; this.y += (ty - this.y) * 0.04;
      // familiars nibble
      for (const f of this.fams) if (!f.dead && this.state === 'fight' && (this.t + f.fam * 90) % (this.phase === 3 ? 120 : 180) === 0 && f.x > G.p.x + 40) { eshot(f.x - 4, f.y, aim(f.x, f.y), G.S.bs * 0.9, 'sh_eb', true); sfx('fire'); }
    }
    pick() { const P = this.phase, s = this.seq++; const L = P === 1 ? ['swarm', 'fangs', 'guard'] : P === 2 ? ['fangs', 'mist', 'swarm', 'guard'] : ['mist', 'swarm', 'fangs', 'guard', 'fangs']; return L[s % L.length]; }
    a_swarm() {
      const a = this.at;
      if (this.wingL.dead && this.wingR.dead) { this.endAtk(10); return; }
      if (a === 1) sfx('roar');
      if (a === 40) { const n = this.phase === 1 ? 4 : 6, py = G.p.y; for (let i = 0; i < n; i++) later(i * 7, () => { const e = spawn('sbat', this.x - 30, this.y - 20 + (i % 2 ? 24 : -4), { ty: py + (i - (n - 1) / 2) * 16 }); e.vx = -2.2; }); sfx('flap'); }
      if (a > 80) this.endAtk();
    }
    a_fangs() {
      const a = this.at, n = this.phase === 3 ? 5 : 3;
      if (a === 1) sfx('charge');
      if (a === 34 || a === 64) { sfx('swish'); fan(this.x - 16, this.y - 6, aim(this.x - 16, this.y - 6), n, this.phase === 3 ? 0.9 : 0.55, G.S.bs, 'sh_espike', true); }
      if (a > 84) this.endAtk();
    }
    a_guard() {
      const a = this.at;
      if (a < 20) this.wrap = a / 20; else if (a < 80) { this.wrap = 1; if (a === 20) sfx('swish'); } else this.wrap = Math.max(0, 1 - (a - 80) / 10);
      if (a === 80 && this.phase > 1) { sfx('fire'); fan(this.x, this.y, -Math.PI / 2, 8, TAU * 7 / 8, G.S.bs * 0.8, 'sh_eb', true); }
      if (a > 96) { this.wrap = 0; this.endAtk(); }
    }
    a_mist() {
      const a = this.at;
      if (a === 1) { sfx('warp'); this.dest = { x: VW() - rr(52, 90), y: clamp(G.p.y < VH() / 2 ? VH() * 0.68 : VH() * 0.32, 64, VH() - 40) }; }
      if (a < 30) this.alpha = 1 - a / 30;
      else if (a < 84) { this.alpha = 0; this.x = this.dest.x; this.y = this.dest.y; if (a % 4 === 0) G.parts.add({ x: this.dest.x + rr(-30, 30), y: this.dest.y + rr(-24, 24), vx: 0, vy: -0.3, life: 24, color: J.pick(['#a06ae0', '#dcb4ff', '#6a3aa0']), size: 3, shrink: true }); }
      else if (a < 110) { this.alpha = (a - 84) / 26; if (a === 86) sfx('roar'); }
      else { this.alpha = 1; if (this.phase === 3) fan(this.x - 16, this.y - 6, aim(this.x - 16, this.y - 6), 3, 0.5, G.S.bs, 'sh_espike', true); this.endAtk(20); }
    }
    draw(ctx) {
      const x = this.x, y = this.y, t = this.t, al = this.alpha;
      if (al <= 0.02 && this.atk === 'mist') { // gathering mist tell at the destination
        const d = this.dest; ctx.fillStyle = 'rgba(160,106,224,0.35)'; J.pxDisc(ctx, d.x, d.y, 10 + (this.at - 30) * 0.3); ctx.fillStyle = '#dcb4ff'; J.pxRing(ctx, d.x, d.y, 34 - (this.at - 30) * 0.4);
      }
      if (al <= 0.02) return;
      const f = Math.floor(this.flap) % 4, wf = [0, 1, 2, 1][f];
      if (this.wrap < 0.5) {
        for (const w of [this.wingL, this.wingR]) {
          const flip = w === this.wingR, nm = w.dead ? 'sb3_wingX' : 'sb3_wing' + wf;
          this.spr(ctx, nm, x + (flip ? 22 : -22), y - 8, w, { flip });
        }
      }
      this.spr(ctx, this.wrap >= 0.5 ? 'sb3_wrap' : (this.atk === 'swarm' && this.at < 40) || this.rage > 0 ? 'sb3_body1' : 'sb3_body0', x, y, this.body);
      if (this.wrap < 0.5) this.spr(ctx, 'sb3_med' + (Math.floor(t / 8) % 2), this.med.x, this.med.y, this.med, { variant: coreVar(this.med) });
      for (const fm of this.fams) if (!fm.dead) this.spr(ctx, 'sb3_fam' + (Math.floor(t / 5) % 2), fm.x, fm.y, fm, { flip: fm.x > x });
      if (this.atk === 'fangs' && this.at < 34) windRing(ctx, this.body, this.at / 34);
      if (this.atk === 'swarm' && this.at < 40 && G.t % 6 < 3) { ctx.fillStyle = '#ff3a8a'; ctx.fillRect(Math.round(x - 6), Math.round(y - 16), 3, 2); ctx.fillRect(Math.round(x + 3), Math.round(y - 16), 3, 2); }
    }
  };

  // ---------------------------------------------------------------- 4: DREADNOUGHT XARGON
  BOSS[4] = class extends Boss {
    constructor() {
      super();
      this.hullT = this.part({ ox: 6, oy: -32, hw: 54, hh: 16, armor: true });
      this.hullB = this.part({ ox: 6, oy: 32, hw: 54, hh: 16, armor: true });
      this.hullR = this.part({ ox: 28, oy: 0, hw: 34, hh: 18, armor: true });
      this.core = this.part({ ox: -14, oy: 0, hw: 7, hh: 7, hp: 150, g: true, core: true });
      this.bars = [-40, -32, -24].map((ox) => this.part({ ox, oy: 0, hw: 3, hh: 12, hp: 14, g: true, sc: 500 }));
      this.turs = [[-34, -49], [10, -50], [-34, 49]].map(([ox, oy], i) => this.part({ ox, oy, hw: 7, hh: 6, hp: 18, sc: 1500, tur: i, flipY: oy > 0 }));
      this.pods = [[-50, -20], [-50, 20]].map(([ox, oy]) => this.part({ ox, oy, hw: 7, hh: 6, hp: 22, sc: 1500, flipY: oy > 0 }));
      this.hx = VW() - 54; this.done();
    }
    enter() { this.enterGlide(this.hx, VH() * 0.5, 1.2); }
    move() {
      if (this.atk === 'laser' && this.at > 20) return;
      const vh = VH(); this.hx = VW() - 54;
      let ty = vh * 0.5; if (this.phase > 1) ty = clamp(G.p.y, 72, vh - 66); ty = clamp(ty, 72, vh - 64);
      this.x += (this.hx - this.x) * 0.04; this.y += clamp(ty - this.y, -0.45, 0.45);
    }
    pick() { const P = this.phase, s = this.seq++; const L = P === 1 ? ['turrets', 'missiles', 'turrets', 'laser'] : P === 2 ? ['laser', 'turrets', 'missiles'] : ['laser', 'drones', 'turrets', 'missiles', 'laser']; return L[s % L.length]; }
    a_turrets() {
      const a = this.at, ts = this.turs.filter((q) => !q.dead);
      if (!ts.length) { this.endAtk(10); return; }
      if (a === 1) sfx('charge');
      if (a >= 30 && (a - 30) % 18 === 0 && a <= 30 + 18 * 2) for (const q of ts) { sfx('laser'); if (this.phase === 3) fan(q.x - 6, q.y, aim(q.x, q.y), 3, 0.5, G.S.bs, 'sh_eb', true); else eshot(q.x - 6, q.y, aim(q.x, q.y), G.S.bs * 1.05, 'sh_eb', true); }
      if (a > 30 + 18 * 2 + 20) this.endAtk();
    }
    a_missiles() {
      const a = this.at, ps = this.pods.filter((q) => !q.dead);
      if (!ps.length) { this.endAtk(10); return; }
      if (a === 1) sfx('clank');
      if (a === 30 || (this.phase > 1 && a === 60)) for (const q of ps) { spawn('msl', q.x - 8, q.y, { vx: -0.6, vy: q.oy < 0 ? -1.2 : 1.2 }); sfx('whoosh'); }
      if (a > 90) this.endAtk();
    }
    a_laser() {
      const a = this.at, cy = Math.round(this.core.y);
      if (a === 1) { sfx('charge'); }
      if (a === 20) { G.hz.push({ horiz: true, x: -10, y: cy - 7, w: this.core.x + 4, h: 14, t: 0, warn: 54, dur: 46, follow: (h) => { h.y = Math.round(this.core.y) - 7; h.w = this.core.x + 10; } }); }
      if (a === 74) { sfx('laser'); sfx('zap'); shake(6); }
      if (a > 20 && a < 74 && a % 3 === 0) G.parts.add({ x: this.core.x + rr(-16, 16), y: cy + rr(-14, 14), vx: 0, vy: 0, life: 10, color: '#8ee0ff', size: 2, shrink: true, drag: 0.9 });
      if (a > 130) this.endAtk();
    }
    a_drones() {
      const a = this.at;
      if (a === 10) for (let i = 0; i < 5; i++) later(i * 14, () => spawn('drone', VW() + 16, laneY(G.p.y < VH() / 2 ? 0.7 : 0.3, VW()), { ph: i }));
      if (a > 80) this.endAtk(20);
    }
    draw(ctx) {
      const x = this.x, y = this.y, t = this.t;
      // engine glow behind the hull
      ctx.fillStyle = t % 4 < 2 ? '#8ee0ff' : '#d4ffff'; ctx.fillRect(Math.round(x + 60), Math.round(y - 30), 8, 6); ctx.fillRect(Math.round(x + 60), Math.round(y + 24), 8, 6);
      this.spr(ctx, 'sb4_hull', x, y, this.hullT.flash || this.hullB.flash ? this.hullT : null);
      this.spr(ctx, 'sb4_core' + (Math.floor(t / 6) % 2), this.core.x, this.core.y, this.core, { variant: coreVar(this.core) });
      for (const b of this.bars) if (!b.dead) this.spr(ctx, 'sb4_bar', b.x, b.y, b); else this.spr(ctx, 'sb4_barX', b.x, b.y, null);
      for (const q of this.turs) { if (q.dead) { this.spr(ctx, 'sb4_turX', q.x, q.y, null, { flipY: q.flipY }); continue; } const ang = aim(q.x, q.y), fr = q.flipY ? (Math.sin(ang) > 0.5 ? 1 : 0) : (Math.sin(ang) < -0.5 ? 1 : 0); this.spr(ctx, 'sb4_tur' + fr, q.x, q.y, q, { flipY: q.flipY }); }
      for (const q of this.pods) { if (q.dead) { this.spr(ctx, 'sb4_podX', q.x, q.y, null, { flipY: q.flipY }); continue; } this.spr(ctx, 'sb4_pod' + (this.atk === 'missiles' && this.at > 14 && this.at < 70 ? 1 : 0), q.x, q.y, q, { flipY: q.flipY }); }
      if (this.atk === 'turrets' && this.at < 30) for (const q of this.turs) windRing(ctx, q, this.at / 30);
      if (this.atk === 'missiles' && this.at < 30) for (const q of this.pods) windRing(ctx, q, this.at / 30);
      if (this.atk === 'laser' && this.at < 74) { const k = this.at / 74; ctx.fillStyle = G.t % 4 < 2 ? '#d4ffff' : '#8ee0ff'; J.pxRing(ctx, this.core.x, this.core.y, Math.round(18 - k * 12)); J.pxDisc(ctx, this.core.x, this.core.y, Math.round(k * 5)); }
    }
  };

  // ---------------------------------------------------------------- 5: IGNAROK THE BONE WYRM
  const NSEG = 11, SEGGAP = 7;
  BOSS[5] = class extends Boss {
    constructor() {
      super();
      this.head = this.part({ ox: 0, oy: 0, hw: 14, hh: 10, hp: 220, g: true, core: true });
      this.segs = [];
      for (let i = 0; i < NSEG; i++) { const vent = i === 2 || i === 5 || i === 8; this.segs.push(this.part({ hw: vent ? 9 : 8, hh: vent ? 9 : 8, hp: vent ? 30 : 1, armor: !vent, g: vent, vent, seg: i, sc: 1500, onDie: (p) => { p.dead = false; p.armor = true; p.vent = false; p.broken = true; } })); }
      this.path = []; for (let i = 0; i < NSEG * SEGGAP + 2; i++) this.path.push([0, 0]); this.pi = 0;
      this.hx = VW() + 60; this.x = VW() + 60; this.y = VH() * 0.55; this.ang = Math.PI; this.jaw = 0; this.a = 0; this.lavaY = VH() - 9;
      for (const q of this.path) { q[0] = this.x + 200; q[1] = this.y; }
      this.done();
    }
    // the head drags its body along a trail sampled every 2 px of travel
    trail() {
      const L = this.path.length, last = this.path[this.pi];
      if (Math.hypot(this.x - last[0], this.y - last[1]) >= 2) { this.pi = (this.pi + 1) % L; this.path[this.pi][0] = this.x; this.path[this.pi][1] = this.y; }
      for (let i = 0; i < NSEG; i++) { const q = this.path[(this.pi - (i + 1) * SEGGAP + L * 4) % L], s = this.segs[i]; s.ox = q[0] - this.x; s.oy = q[1] - this.y; }
    }
    steer(tx, ty, spd, turn) {
      const want = Math.atan2(ty - this.y, tx - this.x); let d = want - this.ang; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      this.ang += clamp(d, -turn, turn); this.x += Math.cos(this.ang) * spd; this.y += Math.sin(this.ang) * spd;
    }
    enter() { this.a += 0.012; this.steer(VW() * 0.68, VH() * 0.45, 2.2, 0.05); this.trail(); if (this.x < VW() * 0.8) { this.state = 'fight'; this.rest = 30; } }
    move() {
      this.trail(); this.jaw = Math.max(0, this.jaw - 0.06);
      if (this.atk === 'dive' || this.atk === 'breath') return;
      // cruise: a lazy figure-eight over the right two thirds of the screen
      this.a += 0.009 + this.phase * 0.002; const vw = VW(), vh = VH();
      this.steer(vw * 0.6 + Math.cos(this.a) * vw * 0.26, vh * 0.5 + Math.sin(this.a * 2) * vh * 0.26, 1.5 + this.phase * 0.25, 0.045);
      for (const s of this.segs) if (s.vent && !s.dead && (this.t + s.seg * 37) % (this.phase === 3 ? 110 : 160) === 0 && s.x < VW() - 8 && s.x > G.p.x + 40) { s.tell = 24; }
      for (const s of this.segs) if (s.tell > 0 && --s.tell === 0 && s.vent) { eshot(s.x, s.y - 6, aim(s.x, s.y), G.S.bs * 0.85, 'sh_eb', true); sfx('fire'); }
    }
    pick() { const P = this.phase, s = this.seq++; const L = P === 1 ? ['cruise', 'breath', 'cruise'] : P === 2 ? ['breath', 'dive', 'cruise'] : ['dive', 'breath', 'rain', 'dive', 'breath']; return L[s % L.length]; }
    a_cruise() { if (this.at > 150 - this.phase * 20) this.endAtk(10); }
    a_breath() {
      const a = this.at, vw = VW(), vh = VH();
      if (a < 60) { this.steer(vw - 70, clamp(G.p.y, 60, vh - 50), 1.9, 0.07); this.jaw = Math.max(this.jaw, a / 60); if (a === 1) sfx('growl'); }
      else { this.ang += (Math.PI - this.ang) * 0.1; this.jaw = 1; this.x += 0.2; }
      const n = this.phase === 1 ? 5 : 7, vol = this.phase === 3 ? 3 : 2;
      if (a >= 60 && a < 60 + vol * 28 && (a - 60) % 28 === 0) { const sx = this.x - 20, sy = this.y + 4; sfx('fire'); sfx('cannon'); fan(sx, sy, aim(sx, sy) + ((a - 60) / 28 % 2 ? 0.12 : -0.12), n, 1.1, G.S.bs * 0.95, (a - 60) % 56 === 0 ? 'sh_ebig' : 'sh_eb', true); }
      if (a > 60 + vol * 28 + 20) this.endAtk();
    }
    a_dive() {
      const a = this.at, vw = VW(), vh = VH();
      if (a === 1) { sfx('roar'); this.dx = null; }
      if (!this.dx) { // plunge into the lava
        this.steer(this.x - 20, vh + 120, 2.8, 0.08);
        if (this.y > vh + 60) { this.dx = clamp(G.p.x + 24, 60, vw - 60); this.at = 1000; G.hz.push({ style: 'geyser', x: this.dx - 13, y: 26, w: 26, h: vh, t: 0, warn: 66, dur: 1 }); sfx('splash'); }
        if (a > 200) { this.dx = vw * 0.5; this.at = 1000; }
        return;
      }
      if (a < 1066) { this.x = this.dx; this.y = vh + 70; this.ang = -Math.PI / 2; if (a % 6 === 0) G.parts.add({ x: this.dx + rr(-10, 10), y: vh - 10, vy: -rr(1, 2.4), vx: 0, life: 22, color: J.pick(['#ffd860', '#ff7a1e']), size: 3, shrink: true, g: 0.08 }); return; }
      if (a === 1066) { sfx('boom'); shake(10); for (let i = 0; i < 10; i++) G.parts.add({ x: this.dx + rr(-12, 12), y: vh - 10, vx: rr(-1.5, 1.5), vy: -rr(2, 4.5), life: 40, color: J.pick(['#ffd860', '#ff7a1e', '#d0380e']), size: 3, g: 0.12, shrink: true }); }
      if (a < 1130) { const tgt = a < 1100 ? [this.dx, 20] : [vw * 0.75, vh * 0.4]; this.steer(tgt[0], tgt[1], 3.6, a < 1100 ? 0.02 : 0.09); if (this.phase === 3 && a === 1096) fan(this.x, this.y, Math.PI, 6, Math.PI * 0.9, G.S.bs * 0.8, 'sh_eb', true); return; }
      this.endAtk(30);
    }
    a_rain() {
      const a = this.at;
      if (a === 1) { sfx('roar'); G.msg = { text: 'METEORS!', t: 40 }; }
      if (a > 20 && a < 140 && a % 22 === 0) { const x = rr(VW() * 0.15, VW() * 0.85); G.hz.push({ style: 'meteor', x: x - 6, y: 0, w: 12, h: 18, t: 0, warn: 50, dur: 1, mx: x }); }
      if (a > 170) this.endAtk();
    }
    draw(ctx) {
      const t = this.t;
      // molten spinal cord: thick glowing line from the head through every segment
      for (let pass = 0; pass < 3; pass++) {
        ctx.fillStyle = pass === 0 ? OUT : pass === 1 ? '#c8300e' : (t % 10 < 5 ? '#ff7a1e' : '#ffd860'); const w = pass === 0 ? 7 : pass === 1 ? 5 : 2;
        let px0 = this.x + 10, py0 = this.y + 2;
        for (let i = 0; i < NSEG; i++) { const s = this.segs[i], n = Math.max(1, Math.ceil(Math.hypot(s.x - px0, s.y - py0) / 2)); for (let k = 0; k <= n; k++) { const xx = lerp(px0, s.x, k / n), yy = lerp(py0, s.y, k / n); ctx.fillRect(Math.round(xx - w / 2), Math.round(yy - w / 2), w, w); } px0 = s.x; py0 = s.y; }
      }
      for (let i = NSEG - 1; i >= 0; i--) {
        const s = this.segs[i]; if (s.x < -40 || s.x > VW() + 40 || s.y > VH() + 30) continue;
        const nm = i === NSEG - 1 ? 'sb5_tail' : s.vent ? 'sb5_vent' + (Math.floor((t + i * 7) / 8) % 2) : s.broken ? 'sb5_segX' : 'sb5_seg';
        this.spr(ctx, nm, s.x, s.y + Math.sin(t * 0.1 + i) * 0.6, s, { flip: (this.segs[Math.max(0, i - 1)].x > s.x) && i > 0 });
        if (s.tell > 0 && G.t % 6 < 3) { ctx.fillStyle = '#ff3a8a'; J.pxRing(ctx, s.x, s.y, 12); }
        if (s.vent && t % 5 === i % 5) G.parts.add({ x: s.x + rr(-3, 3), y: s.y - 7, vy: -rr(0.4, 1), vx: 0.3, life: 18, color: J.pick(['#ffd860', '#ff7a1e']), size: 2, shrink: true });
      }
      if (this.y < VH() + 40) {
        const right = Math.cos(this.ang) > 0.2;
        this.spr(ctx, 'sb5_head' + (this.jaw > 0.5 ? 1 : 0), this.x, this.y, this.head, { flip: right, variant: coreVar(this.head) });
        if (this.atk === 'breath' && this.at < 60 && G.t % 4 < 2) { ctx.fillStyle = '#ffd860'; J.pxDisc(ctx, this.x - 20, this.y + 5, 2 + this.at / 12); }
      }
    }
  };

  ui.shmup = { touch: true, enter, update, draw };
  J.shmupDebug = () => G;
  J.shmupStat = () => G && { state: G.state, time: +(G.time / 60).toFixed(1), hits: G.hits, kills: G.kills, spawned: G.spawned, waves: G.waves, coins: G.coins, lives: J.session.lives, lvl: G.p && G.p.lvl, wpn: G.p && G.p.wpn, opts: G.p && G.p.opts, boss: G.boss ? G.boss.gauge() + '/' + G.boss.gaugeMax + ' ph' + G.boss.phase : null, score: J.session.score };
})();
