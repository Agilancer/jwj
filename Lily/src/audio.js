/* Synth audio: sound effects and chiptune songs, all generated with WebAudio. */
(function (L) {
'use strict';
let ac = null, master, musicGain, sfxGain, muted = false, timer = null, song = null, step = 0, nextT = 0, noiseBuf;
const A = L.audio = { muted: false };
A.init = function () {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = 0.32; musicGain.connect(master);
  sfxGain = ac.createGain(); sfxGain.gain.value = 0.75; sfxGain.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (song) A.music(song.name);
};
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(dest, f, t, dur, type, vol, slideTo, att) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (att || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dest, t, dur, vol, hp) {
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp || 4000;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.02);
}
const SFX = {
  jump(t) { tone(sfxGain, 330, t, 0.17, 'square', 0.16, 760); },
  bigjump(t) { tone(sfxGain, 260, t, 0.24, 'square', 0.18, 980); },
  coin(t) { tone(sfxGain, 988, t, 0.07, 'square', 0.14); tone(sfxGain, 1319, t + 0.06, 0.22, 'square', 0.14); },
  stomp(t) { tone(sfxGain, 220, t, 0.1, 'square', 0.2, 90); noise(sfxGain, t, 0.05, 0.12, 2000); },
  bump(t) { tone(sfxGain, 140, t, 0.1, 'triangle', 0.3, 80); },
  brick(t) { noise(sfxGain, t, 0.22, 0.3, 700); tone(sfxGain, 180, t, 0.14, 'square', 0.12, 60); },
  sprout(t) { for (let i = 0; i < 6; i++) tone(sfxGain, 330 + i * 60, t + i * 0.045, 0.09, 'triangle', 0.18); },
  power(t) { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(sfxGain, f, t + i * 0.06, 0.12, 'square', 0.13); tone(sfxGain, f * 2, t + i * 0.06, 0.08, 'triangle', 0.06); }); },
  hurt(t) { tone(sfxGain, 520, t, 0.3, 'sawtooth', 0.2, 90); },
  die(t) { [660, 587, 494, 440, 392, 330, 262].forEach((f, i) => tone(sfxGain, f, t + i * 0.09, 0.16, 'square', 0.18)); },
  shoot(t) { tone(sfxGain, 900, t, 0.09, 'square', 0.1, 300); },
  kick(t) { tone(sfxGain, 180, t, 0.08, 'square', 0.2, 480); noise(sfxGain, t, 0.04, 0.1, 3000); },
  oneup(t) { [659, 784, 1319, 1047, 1175, 1568].forEach((f, i) => tone(sfxGain, f, t + i * 0.07, 0.12, 'square', 0.14)); },
  flag(t) { for (let i = 0; i < 14; i++) tone(sfxGain, 1200 - i * 55, t + i * 0.05, 0.1, 'triangle', 0.14); },
  warp(t) { for (let i = 0; i < 8; i++) tone(sfxGain, 600 - i * 50, t + i * 0.05, 0.1, 'square', 0.12); },
  bomb(t) { noise(sfxGain, t, 0.45, 0.45, 200); tone(sfxGain, 120, t, 0.35, 'sawtooth', 0.25, 30); },
  freeze(t) { tone(sfxGain, 1800, t, 0.18, 'sine', 0.14, 900); tone(sfxGain, 2400, t + 0.04, 0.14, 'sine', 0.1, 1200); },
  petal(t) { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(sfxGain, f, t + i * 0.07, 0.16, 'triangle', 0.2)); },
  select(t) { tone(sfxGain, 660, t, 0.06, 'square', 0.12); tone(sfxGain, 880, t + 0.05, 0.1, 'square', 0.12); },
  pause(t) { tone(sfxGain, 440, t, 0.08, 'square', 0.12); tone(sfxGain, 330, t + 0.07, 0.1, 'square', 0.12); },
  bosshit(t) { tone(sfxGain, 200, t, 0.3, 'sawtooth', 0.25, 60); noise(sfxGain, t, 0.2, 0.25, 800); },
  boom(t) { noise(sfxGain, t, 0.6, 0.4, 150); tone(sfxGain, 90, t, 0.5, 'sawtooth', 0.3, 25); },
  spring(t) { tone(sfxGain, 200, t, 0.3, 'triangle', 0.25, 900); },
  tick(t) { tone(sfxGain, 1200, t, 0.03, 'square', 0.08); },
  wing(t) { tone(sfxGain, 500, t, 0.14, 'triangle', 0.16, 1000); noise(sfxGain, t, 0.08, 0.06, 5000); },
  pound(t) { tone(sfxGain, 100, t, 0.18, 'square', 0.3, 40); noise(sfxGain, t, 0.15, 0.3, 500); },
  star(t) { for (let i = 0; i < 8; i++) tone(sfxGain, 700 + (i % 4) * 220, t + i * 0.04, 0.09, 'square', 0.1); },
  gust(t) { noise(sfxGain, t, 0.2, 0.1, 1500); },
  fanfare(t) { [[523, 0], [523, .12], [523, .24], [659, .36], [784, .56], [1047, .8], [988, 1.0], [1047, 1.3]].forEach(([f, d]) => { tone(sfxGain, f, t + d, 0.3, 'square', 0.16); tone(sfxGain, f / 2, t + d, 0.3, 'triangle', 0.18); }); },
};
A.sfx = function (n) { if (!ac || A.muted || !SFX[n]) return; try { SFX[n](ac.currentTime + 0.005); } catch (e) {} };
// ------------------------------------------------------------ songs. notes are semitones above a root MIDI; null = rest
const SONGS = {
  meadow: { bpm: 138, root: 60, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [9, 12, 16]], bass: [0, -7, -5, -3],
    mel: [[12, null, 16, 19, 16, null, 12, 14], [17, null, 14, 17, 21, null, 17, 14], [19, 17, 14, 11, 14, null, 19, null], [16, 12, 16, 21, 19, null, 16, null],
          [12, 16, 19, 24, 19, 16, 19, null], [17, 21, 24, 21, 17, 14, 17, null], [19, 23, 26, 23, 19, 14, 19, 23], [21, 19, 16, 12, 16, null, 21, null]] },
  cave: { bpm: 100, root: 57, chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]], bass: [0, -4, -2, -5],
    mel: [[12, null, null, 15, null, 14, null, null], [12, null, 10, null, 7, null, null, null], [8, null, null, 12, null, 10, null, null], [7, null, 10, null, 14, null, 12, null],
          [15, null, 19, null, 17, null, 15, null], [12, null, 15, null, 12, null, 8, null], [10, null, 14, null, 17, null, 14, null], [12, null, null, null, 7, null, null, null]] },
  citadel: { bpm: 152, root: 62, chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-7, -3, 0]], bass: [0, -4, -2, -7],
    mel: [[12, 15, 19, 15, 12, 15, 19, 24], [20, 19, 15, 12, 15, 19, 15, 12], [17, 14, 17, 22, 21, 17, 14, 17], [19, 15, 12, 15, 19, 22, 19, 15],
          [24, 22, 19, 15, 19, 22, 24, 27], [26, 24, 20, 17, 20, 24, 26, 24], [22, 24, 26, 29, 26, 24, 22, 19], [24, null, 19, null, 15, null, 12, null]] },
  boss: { bpm: 168, root: 55, chords: [[0, 3, 6], [-2, 1, 4], [-4, -1, 2], [-5, -2, 1]], bass: [0, -2, -4, -5],
    mel: [[12, 12, 15, 12, 18, 12, 15, 12], [14, 14, 17, 14, 20, 14, 17, 14], [11, 11, 14, 11, 17, 11, 14, 11], [10, 10, 13, 10, 16, 10, 13, 10],
          [24, 22, 21, 18, 21, 22, 24, null], [23, 21, 20, 17, 20, 21, 23, null], [21, 20, 17, 14, 17, 20, 21, null], [19, 18, 15, 12, 15, 18, 19, null]] },
  title: { bpm: 110, root: 60, chords: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]], bass: [0, -3, 5, 7],
    mel: [[16, null, 19, null, 24, null, 19, null], [21, null, 16, null, 24, null, 21, null], [17, null, 21, null, 24, null, 21, null], [19, null, 23, null, 26, null, 23, 19],
          [24, null, 19, 24, 28, null, 24, null], [21, 24, 21, 16, 21, null, 16, null], [17, 21, 24, 21, 17, 21, 24, null], [19, null, 23, 26, 23, null, 19, null]] },
};
function playStep() {
  const s = song.def, spd = 60 / s.bpm / 2, t = nextT, bar = Math.floor(step / 8) % 8, ci = Math.floor(step / 16) % 4, i8 = step % 8;
  const chord = s.chords[ci], root = s.root;
  // lead (square, with a quieter octave echo)
  const m = s.mel[bar][i8];
  if (m !== null && m !== undefined) { tone(musicGain, mtof(root + m), t, spd * 1.7, 'square', 0.2); tone(musicGain, mtof(root + m + 12), t + spd * 0.5, spd, 'triangle', 0.05); }
  // arpeggio
  if (step % 2 === 0 || song.name === 'boss') tone(musicGain, mtof(root + 12 + chord[(step >> 1) % 3] + (song.name === 'cave' ? 12 : 0)), t, spd * 0.9, 'triangle', 0.1);
  // bass
  if (i8 % 2 === 0) tone(musicGain, mtof(root - 12 + s.bass[ci] + (i8 === 4 ? 12 : 0)), t, spd * 1.8, 'triangle', 0.3);
  // drums
  if (i8 % 4 === 0) { tone(musicGain, 140, t, 0.1, 'sine', 0.3, 45); }
  if (i8 % 4 === 2) noise(musicGain, t, 0.07, 0.14, 5000); else if (song.name !== 'cave') noise(musicGain, t + spd / 2, 0.03, 0.05, 8000);
  step++; nextT += spd;
}
function sched() { if (!song || !ac) return; while (nextT < ac.currentTime + 0.25) playStep(); }
A.music = function (name) {
  if (name && song && song.name === name && timer) return;
  song = name ? { name, def: SONGS[name] } : null; step = 0;
  if (timer) { clearInterval(timer); timer = null; }
  if (!ac || !song || A.muted) return;
  nextT = ac.currentTime + 0.08; timer = setInterval(sched, 40);
};
A.stopMusic = function () { if (timer) clearInterval(timer); timer = null; };
A.mute = function (m) { A.muted = m; if (master) master.gain.value = m ? 0 : 0.55; if (!m && song && !timer && ac) { nextT = ac.currentTime + 0.08; timer = setInterval(sched, 40); } };
A.duck = function (v) { if (musicGain) musicGain.gain.value = 0.32 * v; };
})(window.LILY = window.LILY || {});
