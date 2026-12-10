'use strict';
/* Structural check of every song in the chiptune tracker (src/audio.js, songs2.js, songs3.js).
   It loads the real tracker code, so the token grammar it checks is the one the game plays.
     * every token parses (notes, chords "+", arpeggios "~", glides ">", drums)
     * every channel's copy of a pattern has the same length; no pattern is empty or silent
     * every pattern named in order/intro exists; every instrument exists
     * bar-length errors reported by the songs3.js notation helpers
     * every SFX the expansion code calls is in the SFX table
     * every song (playSong('x'), music: 'x') and sound (audio.play('x')) named in src/ exists
   Usage: node tools/songcheck.js [-v]     (-v prints range and note counts per channel) */
global.J = {};
require('../src/audio.js');
require('../src/songs2.js');
require('../src/songs3.js');
const A = J.audio, verbose = process.argv.includes('-v');
const parse = (s) => (s || '').trim().split(/\s+/).filter(Boolean);
let bad = 0;
const fail = (msg) => { console.log('  ' + msg); bad++; };

for (const [name, song] of Object.entries(A.SONGS)) {
  const before = bad;
  const order = (song.intro || '') + song.order;
  if (!(song.bpm > 20 && song.bpm < 400)) fail(`${name}: bad bpm ${song.bpm}`);
  const patLen = {}, sounding = {};
  for (const ch of song.ch) {
    const isDrum = ch.inst === 'drums';
    if (!isDrum && !A.INST[ch.inst]) fail(`${name}: unknown instrument "${ch.inst}"`);
    let lo = Infinity, hi = 0, notes = 0;
    for (const [p, str] of Object.entries(ch.p)) {
      const toks = parse(str);
      (patLen[p] = patLen[p] || new Set()).add(toks.length);
      if (!toks.length) fail(`${name} ${ch.inst} ${p}: empty pattern`);
      if (toks[0] === '-' && !order.includes(p + p) && order.indexOf(p) === 0) fail(`${name} ${ch.inst} ${p}: starts with a hold`);
      for (const t of toks) {
        const e = A.parseTok(t, isDrum);
        if (e === undefined) fail(`${name} ${ch.inst} ${p}: bad token "${t}"`);
        else if (e) {
          sounding[p] = true; notes++;
          if (!isDrum) for (const f of e.f) { const m = f * Math.pow(2, ch.oct || 0); lo = Math.min(lo, m); hi = Math.max(hi, m); if (m < 38 || m > 4300) fail(`${name} ${ch.inst} ${p}: "${t}" is out of range`); }
        }
      }
    }
    for (const p of new Set((ch.order || '').split(''))) if (p && !ch.p[p]) fail(`${name} ${ch.inst}: channel order uses missing pattern ${p}`);
    if (verbose) console.log(`     ${name.padEnd(10)} ${ch.inst.padEnd(9)} ${String(notes).padStart(4)} events` + (isDrum ? '' : `  ${lo.toFixed(0)}-${hi.toFixed(0)} Hz`));
  }
  for (const p of new Set(order.split(''))) {
    if (!patLen[p]) fail(`${name}: order uses pattern ${p} that no channel defines`);
    else if (!sounding[p]) fail(`${name}: pattern ${p} is silent`);
  }
  const mism = Object.entries(patLen).filter(([, s]) => s.size > 1);
  for (const [p, s] of mism) fail(`${name}: pattern ${p} has channels of different lengths (${[...s].join(', ')})`);
  const steps = order.split('').reduce((n, p) => n + (patLen[p] ? Math.max(...patLen[p]) : 0), 0);
  const secs = steps * 60 / song.bpm / 4;
  console.log(`${bad > before ? 'XX' : 'ok'} ${name.padEnd(10)} ${String(song.ch.length).padStart(2)} ch  ${String(Math.round(secs)).padStart(3)}s  ${Object.entries(patLen).map(([p, s]) => p + '=' + [...s].join('/')).join(' ')}`);
}
for (const e of A.songErrors || []) fail(e);

const NEED_SONGS = ['wilds', 'spooky', 'candy', 'space', 'abyss', 'dominion', 'underwater', 'shmup', 'shmupboss', 'boss2', 'velscour', 'minigame', 'map2', 'ending2'];
for (const n of NEED_SONGS) if (!A.SONGS[n]) fail(`missing song "${n}"`);
const NEED_SFX = ('zap boom swish splash warp charge laser bubble clank whoosh growl laugh tick buzz chomp squeak gust thunder shatter magic roar2 ' +
  'drum1 drum2 drum3 drum4 note1 note2 note3 note4 note5 note6 note7 note8 reel win lose cheer clap').split(' ');
for (const n of NEED_SFX) if (typeof A.SFX[n] !== 'function') fail(`missing sfx "${n}"`);

// every song / sound the game code asks for by name must exist (a typo is silence, not an error)
const fs = require('fs'), path = require('path');
const srcDir = path.join(__dirname, '..', 'src');
for (const f of fs.readdirSync(srcDir).filter((f) => f.endsWith('.js'))) {
  const txt = fs.readFileSync(path.join(srcDir, f), 'utf8');
  for (const m of txt.matchAll(/(?:playSong\(|\bmusic:\s*)'([A-Za-z0-9_]+)'/g)) if (!A.SONGS[m[1]]) fail(`${f}: song "${m[1]}" does not exist`);
  for (const m of txt.matchAll(/audio\.play\('([A-Za-z0-9_]+)'/g)) if (!A.SFX[m[1]]) fail(`${f}: sfx "${m[1]}" does not exist`);
}
console.log(bad ? `${bad} problem(s)` : `all ${Object.keys(A.SONGS).length} songs and ${Object.keys(A.SFX).length} sfx ok`);
process.exit(bad ? 1 : 0);
