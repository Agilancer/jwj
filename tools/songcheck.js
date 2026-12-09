'use strict';
/* Checks that every song pattern in the chiptune tracker has a consistent length
   and that every note token parses. Usage: node tools/songcheck.js */
global.J = { audio: { SONGS: {} } };
const src = require('fs').readFileSync(__dirname + '/../src/audio.js', 'utf8');
const m = src.match(/const D4 = [\s\S]*?A\.SONGS = SONGS;/);
// eslint-disable-next-line no-new-func
new Function('J', m[0].replace('A.SONGS = SONGS;', 'Object.assign(J.audio.SONGS, SONGS);'))(J);
require('../src/songs2.js');
const NOTE = /^(?:[A-G](?:#|b)?\d)(?:\+[A-G](?:#|b)?\d)*$/;
let bad = 0;
for (const [name, song] of Object.entries(J.audio.SONGS)) {
  const lens = new Set();
  for (const ch of song.ch) {
    const order = ch.order || song.order;
    for (const p of new Set(order.split(''))) {
      const toks = (ch.p[p] || '').trim().split(/\s+/).filter(Boolean);
      lens.add(p + ':' + toks.length);
      for (const t of toks) if (!(t === '-' || t === '.' || (ch.inst === 'drums' ? /^[kshoct]$/.test(t) : NOTE.test(t)))) { console.log(`  ${name} ${ch.inst} ${p}: bad token "${t}"`); bad++; }
    }
  }
  const byPat = {};
  for (const l of lens) { const [p, n] = l.split(':'); (byPat[p] = byPat[p] || new Set()).add(+n); }
  const mism = Object.entries(byPat).filter(([, s]) => s.size > 1);
  console.log(`${mism.length ? 'XX' : 'ok'} ${name.padEnd(9)} ${Object.entries(byPat).map(([p, s]) => p + '=' + [...s].join('/')).join(' ')}`);
  if (mism.length) bad++;
}
process.exit(bad ? 1 : 0);
