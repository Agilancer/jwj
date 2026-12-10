'use strict';
/* Stage sequence: 40 platform levels in 8 worlds of 5, with 5 flying/shooting stages between
   worlds. J.save.unlocked is a 1-based index into J.STAGES (stages 1-10 are levels 1-10). */
(() => {
  J.WORLDS = [
    { name: 'Sunny Isles', levels: [1, 5] },
    { name: 'Wild Frontier', levels: [6, 10] },
    { name: 'Whispering Wilds', levels: [11, 15] },
    { name: 'Spookmoor', levels: [16, 20] },
    { name: 'Sugarspire', levels: [21, 25] },
    { name: 'Starfall Reach', levels: [26, 30] },
    { name: 'Abyssal Coast', levels: [31, 35] },
    { name: "Velscour's Dominion", levels: [36, 40] },
  ];
  // shooter stage n is played after this level
  J.SHMUP_AFTER = { 10: 1, 15: 2, 20: 3, 30: 4, 35: 5 };
  J.SHMUP_NAMES = ['Skyward Dash', 'Deep Dive', 'Midnight Flight', 'Asteroid Run', 'Storm the Dominion'];
  const S = [];
  for (let n = 1; n <= 40; n++) {
    S.push({ kind: 'level', n, world: Math.ceil(n / 5) });
    if (J.SHMUP_AFTER[n]) S.push({ kind: 'shmup', n: J.SHMUP_AFTER[n], world: Math.ceil(n / 5) });
  }
  S.forEach((s, i) => { s.index = i + 1; });
  J.STAGES = S;
  J.stageOf = (kind, n) => S.find((s) => s.kind === kind && s.n === n);
  J.stageKey = (s) => (s.kind === 'level' ? s.n : 's' + s.n); // key into J.save.cleared / best
  J.stageName = (s) => (s.kind === 'level' ? (J.LEVELS[s.n - 1] || {}).name || 'Level ' + s.n : J.SHMUP_NAMES[s.n - 1]);
  J.stagePlayable = (s) => (s.kind === 'level' ? !!J.LEVELS[s.n - 1] : !!(J.ui && J.ui.shmup));
  // mark a stage cleared and open the next one; returns the next stage (or null after the last)
  J.stageCleared = (kind, n) => {
    const s = J.stageOf(kind, n); if (!s) return null;
    const sv = J.save;
    sv.cleared = sv.cleared || {}; sv.cleared[J.stageKey(s)] = 1;
    sv.unlocked = Math.max(sv.unlocked || 1, Math.min(S.length, s.index + 1));
    J.writeSave();
    if (J.game) J.game.lastStage = Math.min(S.length, s.index + 1);
    return S[s.index] || null;
  };
  J.FINAL_LEVEL = 40;
})();
