'use strict';
/* More songs (new worlds, shooter stages, bonus games, final boss). All original.

   Songs here are written in a compact notation that expands to the tracker's
   one-token-per-step stream:  "E5:4" is a note held for 4 steps, ".:4" four steps
   of rest, "-:6" six more steps of hold, and a bare token takes the helper's
   default length. Each string is ONE BAR and is length-checked (see
   J.audio.songErrors, printed by tools/songcheck.js).
     s(...)  16-step bars, default 1 step  (sixteenths)
     e(...)  16-step bars, default 2 steps (eighths)
     w(...)  6-step bars,  default 1 step  (3/4 or 6/8 written in eighths)
     d(...)  16-step drum bars, one character per step;  d6(...) 6-step drum bars
   Chord progressions for every section are listed in docs/roster/audio.md. */
(() => {
  const A = J.audio, S = A.SONGS;
  A.songErrors = A.songErrors || [];
  let cur = '';
  const mk = (barLen, dflt) => (...bars) => bars.map((bar, bi) => {
    const out = [];
    for (const tok of bar.trim().split(/\s+/)) {
      const k = tok.lastIndexOf(':');
      const name = k < 0 ? tok : tok.slice(0, k), len = k < 0 ? dflt : +tok.slice(k + 1);
      out.push(name);
      for (let i = 1; i < len; i++) out.push(name === '.' ? '.' : '-');
    }
    if (out.length !== barLen) A.songErrors.push(`${cur}: bar ${bi + 1} "${bar.trim()}" is ${out.length} steps, expected ${barLen}`);
    return out.join(' ');
  }).join(' ');
  const mkD = (barLen) => (...bars) => bars.map((bar, bi) => {
    const out = [];
    for (const c of bar.replace(/\s+/g, '')) { if (c === '!' || c === '?') out[out.length - 1] += c; else out.push(c); }
    if (out.length !== barLen) A.songErrors.push(`${cur}: drum bar ${bi + 1} "${bar}" is ${out.length} steps, expected ${barLen}`);
    return out.join(' ');
  }).join(' ');
  const s = mk(16, 1), e = mk(16, 2), w = mk(6, 1), d = mkD(16), d6 = mkD(6);
  const x = (bar, n) => Array(n).fill(bar);          // the same bar n times
  // transpose every note of an expanded pattern by n semitones (drum patterns pass through)
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const tr = (str, n) => str.replace(/([A-G])([#b]?)(-?\d)/g, (m, l, acc, o) => {
    const v = SEMI[l] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12 * (+o + 1) + n;
    return NAMES[((v % 12) + 12) % 12] + (Math.floor(v / 12) - 1);
  });

  // =====================================================================
  // wilds — Whispering Wilds (W3). G major pentatonic marimba over a tresillo (3+3+2).
  // =====================================================================
  cur = 'wilds';
  {
    const stab = (c) => `.:2 ${c}:1 .:1 .:2 ${c}:1 .:1 .:2 ${c}:1 .:1 ${c}:1 .:1 ${c}:1 .:1`;
    S.wilds = {
      bpm: 132, order: 'AABBAC', swing: 0.08,
      ch: [
        { inst: 'marimba', p: {
          A: s('D5:3 B4:3 D5:2 E5:3 D5:3 B4:2', 'E5:3 G5:3 E5:2 D5:2 C5:2 E5:4', 'G5:3 E5:3 G5:2 A5:3 G5:3 E5:2', 'F#5:3 D5:3 A4:2 D5:4 .:4'),
          B: s('C5:2 E5:2 A5:4 G5:3 E5:3 C5:2', 'D5:2 F#5:2 A5:4 G5:3 F#5:3 D5:2', 'B4:2 D5:2 F#5:4 E5:3 D5:3 B4:2', 'E5:3 G5:3 B5:2 A5:4 F#5:2 D5:2'),
          C: s('G5:2 .:1 G5:1 E5:2 C5:2 .:2 E5:2 G5:4', 'D5:2 .:1 D5:1 B4:2 G4:2 .:2 B4:2 D5:4', 'E5:2 .:1 E5:1 C5:2 A4:2 C5:2 E5:2 A5:4', 'A5:3 F#5:3 D5:2 C5:2 A4:2 F#4:2 A4:2') } },
        // second mallet: sixths and thirds under the tune, then a pickup run in the gap
        { inst: 'kalimba', vol: 0.7, pan: 0.3, p: {
          A: s('B4:3 G4:3 B4:2 C5:3 B4:3 G4:2', 'C5:3 E5:3 C5:2 B4:2 G4:2 C5:4', 'E5:3 B4:3 E5:2 E5:3 E5:3 B4:2', 'D5:3 A4:3 F#4:2 A4:4 D5 E5 G5 A5'),
          B: s('.:4 E5:4 E5:3 C5:3 A4:2', '.:4 F#5:4 D5:3 D5:3 A4:2', '.:4 D5:4 B4:3 B4:3 F#4:2', 'B4:3 E5:3 G5:2 F#5:4 D5:2 A4:2'),
          C: s('.:8 G5 E5 C5 E5 .:4', '.:8 D5 B4 G4 B4 .:4', '.:8 .:4 C5:2 E5:2', 'F#5:3 D5:3 A4:2 .:8') } },
        { inst: 'whistle', vol: 0.55, pan: -0.3, p: {
          B: e('E4:8 A4:8', 'F#4:8 A4:8', 'D4:8 F#4:8', 'G4:8 F#4:8'),
          C: e('E4:16', 'D4:16', 'C4:8 E4:8', 'F#4:8 C5:8') } },
        { inst: 'pluck', vol: 0.8, p: {
          A: s(stab('B3+D4'), stab('C4+E4'), stab('B3+E4'), stab('A3+D4')),
          B: s(stab('C4+E4'), stab('A3+D4'), stab('B3+D4'), '.:2 B3+E4 . .:2 B3+E4 . .:2 A3+D4 . A3+D4 . A3+D4 .'),
          C: s(stab('C4+E4'), stab('B3+D4'), stab('C4+E4'), stab('C4+F#4')) } },
        { inst: 'bass', vol: 0.85, p: {
          A: s('G2:3 G2:3 D3:2 G2:3 D3:3 B2:2', 'C3:3 C3:3 G2:2 C3:3 G2:3 D3:2', 'E2:3 E2:3 B2:2 E2:3 B2:3 E3:2', 'D3:3 D3:3 A2:2 D3:3 A2:3 F#2:2'),
          B: s('A2:3 A2:3 E2:2 A2:3 E2:3 C3:2', 'D3:3 D3:3 A2:2 D3:3 A2:3 C3:2', 'B2:3 B2:3 F#2:2 B2:3 F#2:3 D3:2', 'E2:3 E2:3 B2:2 D3:3 A2:3 D3:2'),
          C: s('C3:3 C3:3 G2:2 C3:3 E3:3 G2:2', 'G2:3 G2:3 D3:2 G2:3 B2:3 D3:2', 'A2:3 A2:3 E2:2 A2:3 C3:3 E3:2', 'D3:3 D3:3 A2:2 D2:2 F#2:2 A2:2 C3:2') } },
        { inst: 'drums', vol: 0.85, p: {
          A: d(...x('k..k..r.k.k...r.', 3), 'k..k..r.k.t.tTT.'),
          B: d(...x('k..k..x.k.k...x.', 3), 'k..k..x.t.ttT.TT'),
          C: d('k.....r.k.....r.', 'k.....r.k.....r.', 'k..k..r.k.k...r.', 'k.tk.tT.s.ssSttT') } },
        { inst: 'drums', vol: 0.7, pan: 0.4, p: {
          A: d(...x('m.mwm.m.m.mwm.wm', 4)), B: d(...x('m.mwm.mwm.mwm.wm', 4)), C: d(...x('w.m.w.m.w.mwm.m.', 3), 'm.m.m.m.mmmmmmmm') } },
      ],
    };
  }

  // =====================================================================
  // spooky — Spookmoor (W4). Mischievous D-minor waltz, theremin tune, oom-pah-pah.
  // 6 steps per bar (eighths), 16-bar sections.
  // =====================================================================
  cur = 'spooky';
  {
    const A7 = 'C#4+E4+G4', Dm = 'F4+A4', Gm = 'G4+Bb4', Bb = 'D4+F4+Bb4', F = 'A4+C5', C7 = 'G4+Bb4', C7b = 'E4+Bb4', Am = 'C#4+E4+A4';
    const pA = [['D2', Dm], ['A2', Dm], ['A2', A7], ['E2', A7], ['A2', A7], ['C#3', A7], ['D3', Dm], ['A2', Dm], ['G2', Gm], ['D3', Gm], ['D3', Dm], ['A2', Dm], ['Bb2', Bb], ['A2', A7], ['D3', Dm], ['D2', Dm]];
    const pB = [['F2', F], ['C3', F], ['C3', C7], ['G2', C7b], ['D3', Dm], ['A2', Dm], ['A2', Am], ['E2', Am], ['Bb2', Bb], ['F2', Bb], ['F2', F], ['C3', F], ['G2', Gm], ['A2', A7], ['D3', Dm], ['A2', A7]];
    const oom = (p) => w(...p.map(([b]) => `${b}:2 .:4`));
    const pah = (p) => w(...p.map(([, c]) => `.:2 ${c} . ${c} .`));
    S.spooky = {
      bpm: 88, order: 'AABA', echo: { steps: 3, fb: 0.28 },
      ch: [
        { inst: 'theremin', send: 0.35, p: {
          A: w('D5:2 F5:2 A5:2', 'G#5>A5:2 F5:2 D5:2', 'C#5:2 E5:2 G5:2', 'F#5>G5:2 E5:2 C#5:2', 'A4:2 C#5:2 E5:2', 'G5:3 F5 E5 C#5', 'D5:4 A4:2', 'D5:4 .:2',
            'G5:2 Bb5:2 D6:2', 'C#6>D6:2 Bb5:2 G5:2', 'F5:2 A5:2 D6:2', 'C#6>D6:2 A5:2 F5:2', 'Bb5:2 A5:2 G5:2', 'A5:2 G5:2 E5:2', 'F5 E5 D5:2 C#5:2', 'D5:4 .:2'),
          B: w('A5:4 C6:2', 'A5:4 F5:2', 'G5:4 Bb5:2', 'E5:6', 'F5:4 A5:2', 'D5:4 F5:2', 'E5:4 C#5:2', 'A4:4 .:2',
            'D5:2 F5:2 Bb5:2', 'A5>Bb5:2 D6:4', 'C6:2 A5:2 F5:2', 'E5>F5:2 A5:4', 'Bb5:2 G5:2 D5:2', 'C#5:2 E5:2 G5:2', 'F5:3 E5 D5:2', 'E5:2 C#5:2 A4:2') } },
        // music-box titter in the gaps
        { inst: 'musicbox', send: 0.5, pan: 0.35, p: {
          A: w(...x('.:6', 6), '.:4 F6 A6', '.:2 A5 D6 F6 A6', ...x('.:6', 6), '.:4 E6 C#6', '.:2 D6 A5 F5 D5'),
          B: w(...x('.:6', 3), '.:2 G5 Bb5 C6 E6', ...x('.:6', 3), '.:2 C#6 E6 A6 E6', ...x('.:6', 6), '.:6', '.:6') } },
        { inst: 'pad', vol: 0.6, pan: -0.3, p: {
          A: w('A4:6', '-:6', 'G4:6', '-:6', 'E4:6', '-:6', 'F4:6', '-:6', 'G4:6', 'Bb4:6', 'A4:6', '-:6', 'G4:6', 'E4:6', 'F4:6', '-:4 .:2'),
          B: w('C5:6', '-:6', 'Bb4:6', '-:6', 'A4:6', '-:6', 'A4:6', 'C#5:6', 'Bb4:6', '-:6', 'A4:6', '-:6', 'G4:6', 'G4:6', 'F4:6', 'E4:6') } },
        { inst: 'pluck', vol: 0.85, p: { A: pah(pA), B: pah(pB) } },
        { inst: 'bass', p: { A: oom(pA), B: oom(pB) } },
        { inst: 'drums', vol: 0.7, p: {
          A: d6(...x('k.w.w.', 7), 'k.wwww', ...x('k.w.w.', 7), 'k.s.ss'),
          B: d6(...x('k.r.g.', 7), 'k.r.rr', ...x('k.r.g.', 6), 'k.s.s.', 'T.TtTt') } },
      ],
    };
  }

  // =====================================================================
  // candy — Sugarspire (W5). Bouncy D major with a shuffle, bubbling arpeggios.
  // =====================================================================
  cur = 'candy';
  {
    const arp = (a, b, c, dd) => x(`${a} ${b} ${c} ${dd}`, 4).join(' ');
    const D = arp('D4', 'F#4', 'A4', 'D5'), Bm = arp('B3', 'D4', 'F#4', 'B4'), G = arp('G3', 'B3', 'D4', 'G4'), Aa = arp('A3', 'C#4', 'E4', 'A4');
    const Fsm = arp('F#3', 'A3', 'C#4', 'F#4'), Em = arp('E4', 'G4', 'B4', 'E5'), Gm = arp('G3', 'Bb3', 'D4', 'G4');
    const half = (a, b) => a.split(' ').slice(0, 8).concat(b.split(' ').slice(0, 8)).join(' ');
    S.candy = {
      bpm: 152, order: 'ABABCD', swing: 0.22,
      ch: [
        { inst: 'lead', p: {
          A: s('A5:3 F#5:1 A5:2 D6:2 B5:4 A5:4', 'F#5:3 D5:1 F#5:2 B5:2 A5:4 F#5:4', 'G5:3 E5:1 G5:2 B5:2 D6:2 B5:2 G5:2 B5:2', 'A5:4 C#6:2 E6:2 E6:4 .:4'),
          B: s('A5:3 F#5:1 A5:2 D6:2 B5:4 A5:4', 'C#6:3 A5:1 C#6:2 F#6:2 E6:4 C#6:4', 'D6:2 B5:2 G5:2 B5:2 C#6:2 A5:2 E5:2 A5:2', 'D6:6 A5:2 D6:2 .:6'),
          C: s('B5:4 D6:4 G5:6 A5:2', 'A5:4 D6:4 F#5:6 G5:2', 'G5:4 B5:4 E5:2 F#5:2 G5:2 B5:2', 'A5:2 .:2 A5:2 .:2 C#6:2 B5:2 A5:2 E5:2'),
          D: s('B5:4 D6:4 G6:6 F#6:2', 'G6:4 D6:4 Bb5:6 A5:2', 'A5:2 F#5:2 D5:2 F#5:2 B5:2 F#5:2 D5:2 F#5:2', 'G5:2 B5:2 E6:4 C#6:2 A5:2 E5:2 C#5:2') } },
        { inst: 'lead2', vol: 0.6, pan: -0.25, p: {
          A: s('.:8 G5:4 F#5:4', '.:8 F#5:4 D5:4', '.:8 B5:2 G5:2 D5:2 G5:2', 'E5:4 A5:2 C#6:2 C#6:4 .:4'),
          B: s('.:8 G5:4 F#5:4', '.:8 C#6:4 A5:4', 'B5:2 G5:2 D5:2 G5:2 A5:2 E5:2 C#5:2 E5:2', 'F#5:6 F#5:2 F#5:2 .:6'),
          C: s('D5:8 B4:8', 'D5:8 A4:8', 'B4:8 G4:8', 'C#5:8 E5:8'),
          D: s('D5:8 B4:8', 'D5:8 Bb4:8', 'A4:8 B4:8', 'B4:8 C#5:8') } },
        { inst: 'chip', vol: 0.9, pan: 0.3, p: {
          A: [D, Bm, G, Aa].join(' '), B: [D, Fsm, half(G, Aa), D].join(' '),
          C: [G, D, Em, Aa].join(' '), D: [G, Gm, half(D, Bm), half(Em, Aa)].join(' ') } },
        { inst: 'bass', vol: 0.8, p: {
          A: e('D2 D3 D2 D3 D2 D3 F#2 A2', 'B1 B2 B1 B2 B1 B2 D2 F#2', 'G2 G3 G2 G3 G2 G3 B2 D3', 'A2 A3 A2 A3 A2 E2 A2 C#3'),
          B: e('D2 D3 D2 D3 D2 D3 F#2 A2', 'F#2 F#3 F#2 F#3 F#2 F#3 A2 C#3', 'G2 G3 G2 G3 A2 A3 A2 C#3', 'D3 A2 F#2 A2 D2:4 A2 C#3'),
          C: e('G2 G3 G2 G3 G2 G3 A2 B2', 'F#2 F#3 F#2 F#3 F#2 F#3 D2 F#2', 'E2 E3 E2 E3 E2 E3 G2 B2', 'A2 .:2 A2 .:2 A2 B2 C#3 E3'),
          D: e('G2 G3 G2 G3 G2 G3 B2 D3', 'G2 G3 G2 G3 G2 G3 Bb2 D3', 'A2 A3 A2 A3 B2 B3 B2 F#2', 'E2 E3 E2 G2 A2 A3 A2 C#3') } },
        { inst: 'drums', vol: 0.85, p: {
          A: d(...x('k.h.x.h.k.k.x.h.', 4)), B: d(...x('k.h.x.h.k.k.x.h.', 3), 'k.h.x.h.k.s.xsss'),
          C: d(...x('k.h.s.hkk.h.s.h.', 3), 'k.h.k.h.s.s.s.ss'), D: d('c.h.s.hkk.h.s.h.', ...x('k.h.s.hkk.h.s.h.', 2), 'k.h.s.t.t.T.xsss') } },
        { inst: 'drums', vol: 0.8, pan: -0.4, p: { A: d(...x('..g...g...g...g.', 4)), B: d(...x('..g...g...g...g.', 4)), C: d(...x('m.g.m.g.m.g.m.g.', 4)), D: d(...x('m.g.m.g.m.g.m.g.', 4)) } },
      ],
    };
  }

  // =====================================================================
  // space — Starfall Reach (W6). Floating E-minor/lydian arpeggios in a wide dotted echo.
  // =====================================================================
  cur = 'space';
  {
    const two = (bar) => bar + ' ' + bar;
    const Em9 = two('E4 B4 F#5 G5 B5 G5 F#5 B4'), Cmaj = two('C4 G4 B4 E5 G5 E5 B4 G4'), G = two('G3 D4 G4 B4 D5 B4 G4 D4'), D = two('D4 A4 D5 F#5 A5 F#5 D5 A4');
    const Am7 = two('A3 E4 G4 C5 E5 C5 G4 E4'), Em = two('E4 B4 E5 G5 B5 G5 E5 B4'), Bsus = 'B3 F#4 B4 E5 F#5 E5 B4 F#4 B3 F#4 B4 D#5 F#5 D#5 B4 F#4';
    const C = two('C4 G4 C5 E5 G5 E5 C5 G4'), EmUp = 'E4 B4 E5 G5 B5 G5 E5 B4 E4 G4 B4 E5 G5 B5 E6 B5';
    S.space = {
      bpm: 100, order: 'AABC', echo: { steps: 3, fb: 0.46 },
      ch: [
        { inst: 'theremin', send: 0.6, p: {
          A: s('B5:8 G5:4 F#5:4', 'E5:10 G5:2 B5:4', 'B5>D6:8 B5:4 A5:4', 'F#5:12 .:4'),
          B: s('C6:8 B5:4 A5:4', 'G5:8 E5:4 G5:4', 'B5:8 B5>E6:8', 'E6:8 D#6:8'),
          C: s('E6:6 D6:2 C6:4 G5:4', 'F#6:6 E6:2 D6:4 A5:4', 'G6:8 F#6:4 E6:4', 'B5:12 .:4') } },
        { inst: 'glass', send: 0.7, pan: 0.45, p: { A: [Em9, Cmaj, G, D].join(' '), B: [Am7, Cmaj, Em, Bsus].join(' '), C: [C, D, Em, EmUp].join(' ') } },
        { inst: 'pad', vol: 0.55, pan: -0.45, p: {
          A: s('E4+G4:16', 'E4+G4:16', 'D4+G4:16', 'D4+F#4:16'),
          B: s('C4+E4:16', 'E4+G4:16', 'E4+B4:16', 'E4+F#4:8 D#4+F#4:8'),
          C: s('E4+G4:16', 'F#4+A4:16', 'G4+B4:16', 'G4+B4:12 .:4') } },
        { inst: 'bass', vol: 0.85, p: {
          A: s('E2:10 E2:2 B1:4', 'C2:10 C2:2 G1:4', 'G1:10 G1:2 D2:4', 'D2:10 D2:2 F#2:2 A2:2'),
          B: s('A1:10 A1:2 E2:4', 'C2:10 C2:2 G2:4', 'E2:10 E2:2 B1:4', 'B1:10 B1:2 F#2:2 B2:2'),
          C: s('C2:10 C2:2 G2:4', 'D2:10 D2:2 A2:4', 'E2:10 E2:2 B2:4', 'E2:8 B1:4 D2:2 D#2:2') } },
        { inst: 'drums', vol: 0.5, p: {
          A: d(...x('k.m.h.m.s.m.h.m.', 4)), B: d(...x('k.m.h.m.s.m.hkm.', 3), 'k.m.h.m.s.m.t.T.'),
          C: d(...x('k.mkh.m.s.m.hkm.', 3), 'k.m.h.m.s.t.tTT.') } },
      ],
    };
  }

  // =====================================================================
  // abyss — Abyssal Coast (W7). Rolling G-minor shanty in 6/8 (6 steps per bar).
  // =====================================================================
  cur = 'abyss';
  {
    const roll = { Gm: 'G3 D4 G4 Bb4 G4 D4', F: 'F3 C4 F4 A4 F4 C4', D: 'D3 A3 D4 F#4 D4 A3', Bb: 'Bb3 F4 Bb4 D5 Bb4 F4', Eb: 'Eb3 Bb3 Eb4 G4 Eb4 Bb3', Cm: 'C3 G3 C4 Eb4 C4 G3' };
    const low = { Gm: 'G2:3 D2:2 G2', F: 'F2:3 C3:2 F2', D: 'D2:3 A2:2 D2', Bb: 'Bb1:3 F2:2 Bb1', Eb: 'Eb2:3 Bb2:2 Eb2', Cm: 'C2:3 G2:2 C2' };
    const cA = 'Gm Gm F F Gm Gm D D Gm Gm Bb F Eb D Gm Gm'.split(' ');
    const cB = 'Eb F Gm Gm Eb F D D Cm Cm Gm Gm Eb D Gm D'.split(' ');
    const walk = (c) => { const b = c.map((k) => low[k]); b[7] = 'D2:3 F#2:2 A2'; b[15] = c[15] === 'D' ? 'D2:2 D2 F#2:2 A2' : 'G2:3 D2 F2 F#2'; return w(...b); };
    S.abyss = {
      bpm: 80, order: 'AAB',
      ch: [
        { inst: 'accordion', p: {
          A: w('G5:2 A5 Bb5:2 A5', 'G5:2 D5 D5:3', 'F5:2 G5 A5:2 G5', 'F5:2 C5 C5:3', 'G5:2 A5 Bb5:2 C6', 'D6:3 Bb5:2 G5', 'A5:2 G5 F#5:2 E5', 'D5:5 D5',
            'G5:2 A5 Bb5:2 A5', 'G5:2 Bb5 D6:3', 'F6:3 D6:2 Bb5', 'C6:3 A5:2 F5', 'G5:2 Bb5 Eb6:2 D6', 'C6:2 A5 F#5:3', 'G5:2 A5 Bb5 A5 G5', 'G5:5 .'),
          B: w('Bb5:3 G5:2 Eb5', 'C6:3 A5:2 F5', 'D6:2 C6 Bb5:2 A5', 'G5:6', 'Bb5:3 G5:2 Bb5', 'C6:3 A5:2 C6', 'D6:6', 'F#5 A5 D6 C6 A5 F#5',
            'Eb6:3 C6:2 G5', 'Eb6:2 D6 C6:3', 'D6:3 Bb5:2 G5', 'D6:2 C6 Bb5:3', 'C6:2 Bb5 G5:2 Eb5', 'F#5:2 A5 C6:2 A5', 'Bb5:3 A5:2 G5', 'A5:3 F#5 E5 F#5') } },
        { inst: 'whistle', vol: 0.6, pan: 0.3, p: {
          A: w(...x('.:6', 8), 'Bb4:2 C5 D5:2 C5', 'Bb4:2 D5 G5:3', 'D6:3 Bb5:2 F5', 'A5:3 F5:2 C5', 'Eb5:2 G5 Bb5:2 Bb5', 'A5:2 F#5 D5:3', 'Bb4:2 C5 D5 C5 Bb4', 'Bb4:5 .'),
          B: w('G5:6', 'A5:6', 'Bb5:6', 'Bb5:6', 'G5:6', 'A5:6', 'A5:6', '.:6', 'G5:6', 'G5:6', 'Bb5:6', 'G5:6', 'Eb5:6', 'D5:6', 'D5:6', 'D5:6') } },
        { inst: 'harp', vol: 0.85, pan: -0.3, p: { A: w(...cA.map((k) => roll[k])), B: w(...cB.map((k) => roll[k])) } },
        { inst: 'bass', p: { A: walk(cA), B: walk(cB) } },
        { inst: 'drums', vol: 0.8, p: {
          A: d6('K.hs.h', ...x('k.hs.h', 6), 'k.hs.s', ...x('k.hs.k', 7), 'k.sssS'),
          B: d6('c.hs.k', ...x('k.hs.k', 6), 'kkhsss', ...x('k.hskk', 7), 'T.TtSS') } },
      ],
    };
  }

  // =====================================================================
  // dominion — Velscour's Dominion (W8). F-minor march over a ground bass that
  // gains a voice every four bars: drums+bass, then brass, then strings, then everything.
  // =====================================================================
  cur = 'dominion';
  S.dominion = {
    bpm: 104, order: 'ABCD',
    ch: [
      { inst: 'brass', p: {
        B: s('C5:6 F5:2 Ab5:6 G5:2', 'F5:8 Db5:4 F5:4', 'Bb4:6 Db5:2 F5:6 Eb5:2', 'E5:8 G5:4 C5:4'),
        C: s('C6:4 Ab5:2 F5:2 Ab5:4 C6:2 Db6:2', 'Db6:6 C6:2 Ab5:4 F5:4', 'Bb5:4 F5:2 Db5:2 F5:4 Bb5:2 C6:2', 'C6:6 Bb5:2 G5:4 E5:4'),
        D: s('F6:6 Eb6:2 C6:4 Ab5:4', 'Eb6:6 C6:2 Ab5:4 C6:4', 'Db6:4 Ab5:2 F5:2 Db6:4 Bb5:2 F5:2', 'E6:4 C6:4 G5:2 E5:2 C5:2 E5:2') } },
      { inst: 'lead2', vol: 0.7, pan: 0.3, p: {
        D: s('Ab4:4 Bb4:4 C5:4 Eb5:4', 'C5:4 Eb5:4 Ab5:4 Eb5:4', 'F5:4 Db5:4 F5:4 Db5:4', 'G5:4 E5:4 C5:4 G4:4') } },
      { inst: 'strings', pan: -0.3, p: {
        C: s('Ab4+C5:16', 'Ab4+Db5:16', 'Bb4+Db5:16', 'G4+C5:8 G4+Bb4:8'),
        D: s('Ab4+C5:16', 'Ab4+Eb5:16', 'Ab4+Db5:8 Bb4+Db5:8', 'G4+C5:8 E4+G4+Bb4:8') } },
      { inst: 'organ', vol: 0.9, p: (() => {
        const o = s('F3:4 .:4 Ab3:2 G3:2 F3:4', 'Db3:4 .:4 F3:2 Eb3:2 Db3:4', 'Bb2:4 .:4 Db3:2 C3:2 Bb2:4', 'C3:4 .:4 E3:2 G3:2 C4:4');
        return { A: o, B: o, C: o, D: s('F3:4 .:4 Ab3:2 G3:2 F3:4', 'Ab3:4 .:4 C4:2 Bb3:2 Ab3:4', 'Db3:4 .:4 F3:2 Db3:2 Bb2:4', 'C3:4 .:4 E3:2 G3:2 C4:4') };
      })() },
      { inst: 'fuzz', p: (() => {
        const o = s('F2:3 F2 F2:2 C2:2 F2:3 F2 Ab2:2 C3:2', 'Db2:3 Db2 Db2:2 Ab1:2 Db2:3 Db2 F2:2 Ab2:2', 'Bb1:3 Bb1 Bb1:2 F2:2 Bb1:3 Bb1 Db2:2 F2:2', 'C2:3 C2 C2:2 G1:2 C2:3 C2 E2:2 G2:2');
        return { A: o, B: o, C: o, D: s('F2:3 F2 F2:2 C2:2 F2:3 F2 Ab2:2 C3:2', 'Ab1:3 Ab1 Ab1:2 Eb2:2 Ab1:3 Ab1 C2:2 Eb2:2', 'Db2:3 Db2 Db2:2 Ab1:2 Bb1:3 Bb1 Db2:2 F2:2', 'C2:3 C2 C2:2 G1:2 C2 C2 C2 C2 E2:2 G2:2') };
      })() },
      { inst: 'drums', vol: 0.9, p: {
        A: d(...x('K.....s?.K...s.ss', 3), 'K.....s?.K.s.ssss'),
        B: d(...x('k..ks.ssk.k.s.ss', 3), 'k..ks.ssk.sssSSS'),
        C: d(...x('k..ks.ssk.k.s.ss', 3), 'k..ks.ssktttTTSS'),
        D: d(...x('k.sks.ssk.sks.ss', 3), 'k.sks.ssSSSSSSSS') } },
      { inst: 'drums', vol: 0.8, p: { C: d('K...............', '................', 'K...............', '................'), D: d('c.......K.......', 'K...............', 'c.......K.......', 'K.......K...K...') } },
    ],
  };

  // =====================================================================
  // underwater — swim levels. Gentle F-major waltz (6 steps per bar), harp and glass.
  // =====================================================================
  cur = 'underwater';
  {
    const roll = { F: 'F3 A3 C4 F4 C4 A3', Am: 'A3 C4 E4 A4 E4 C4', Bb: 'Bb3 D4 F4 Bb4 F4 D4', C: 'C4 E4 G4 C5 G4 E4', Dm: 'D4 F4 A4 D5 A4 F4', Gm: 'G3 Bb3 D4 G4 D4 Bb3', A7: 'A3 C#4 E4 G4 E4 C#4', C7: 'C4 E4 G4 Bb4 G4 E4' };
    const low = { F: 'F2:6', Am: 'A2:6', Bb: 'Bb2:6', C: 'C3:6', Dm: 'D3:6', Gm: 'G2:6', A7: 'A2:6', C7: 'C3:4 E2:2' };
    const two = { F: 'C5+F5:6', Am: 'C5+E5:6', Bb: 'D5+F5:6', C: 'C5+E5:6', Dm: 'D5+F5:6', Gm: 'Bb4+D5:6', A7: 'C#5+E5:6', C7: 'Bb4+E5:6' };
    const cA = 'F F Am Am Bb Bb C C F F Dm Dm Bb C F F'.split(' ');
    const cB = 'Dm Dm Gm Gm C C F A7 Dm Dm Bb Bb Gm C7 F C7'.split(' ');
    S.underwater = {
      bpm: 66, order: 'AAB', echo: { steps: 2, fb: 0.4 },
      ch: [
        { inst: 'whistle', send: 0.4, p: {
          A: w('A5:4 G5 A5', 'C6:4 F5:2', 'E5:4 D5 E5', 'A5:4 C5:2', 'D5:2 F5:2 Bb5:2', 'D6:4 Bb5:2', 'C6:2 Bb5:2 G5:2', 'E5:4 .:2',
            'A5:4 G5 A5', 'C6:4 F6:2', 'F6:4 E6 D6', 'A5:4 F5:2', 'G5:2 Bb5:2 D6:2', 'C6:2 G5:2 E5:2', 'F5:6', '-:4 .:2'),
          B: w('D5:2 F5:2 A5:2', 'D6:4 A5:2', 'Bb5:2 G5:2 D5:2', 'G5:6', 'E5:2 G5:2 C6:2', 'E6:4 C6:2', 'A5:2 C6:2 F6:2', 'E6:4 C#6:2',
            'D6:4 A5:2', 'F5:4 D5:2', 'Bb5:4 F5:2', 'D5:6', 'G5:2 Bb5:2 D6:2', 'E6:2 C6:2 Bb5:2', 'A5:6', 'G5:2 E5:2 C5:2') } },
        { inst: 'glass', send: 0.6, pan: 0.4, vol: 0.9, p: {
          A: w(...x('.:6', 7), '.:2 G5 C6 E6 G6', ...x('.:6', 7), '. C6 F6 A6 C7:2'),
          B: w(...x('.:6', 3), '. D6 G6 Bb6:3', ...x('.:6', 7), '. F5 Bb5 D6:3', ...x('.:6', 4)) } },
        { inst: 'harp', vol: 0.9, pan: -0.3, send: 0.25, p: { A: w(...cA.map((k) => roll[k])), B: w(...cB.map((k) => roll[k])) } },
        { inst: 'pad', vol: 0.35, p: { A: w(...cA.map((k) => two[k])), B: w(...cB.map((k) => two[k])) } },
        { inst: 'bass', vol: 0.8, p: { A: w(...cA.map((k, i) => (i % 2 && cA[i - 1] === k ? { F: 'C3:6', Am: 'E2:6', Bb: 'F2:6', C: 'G2:4 E2:2', Dm: 'A2:6' }[k] : low[k]))), B: w(...cB.map((k, i) => (i % 2 && cB[i - 1] === k ? { Dm: 'A2:6', Gm: 'D3:6', C: 'G2:6', Bb: 'F2:6' }[k] : low[k]))) } },
        { inst: 'drums', vol: 0.4, p: { A: d6(...x('k.m.m.', 15), 'k.m.mm'), B: d6(...x('k.m.m.', 7), 'k.mmm.', ...x('k.m.m.', 7), 'k.h.h.') } },
      ],
    };
  }

  // =====================================================================
  // shmup — shooter stages. Fast E-minor gallop that breaks out into G major.
  // =====================================================================
  cur = 'shmup';
  {
    const gal = (r, r8, tail) => `${r} ${r} ${r8} ${r} ${r} ${r} ${r8} ${r} ${r} ${r} ${r8} ${r} ${tail}`;
    const stab = (c) => x(`.:2 ${c}:2`, 4).join(' ');
    S.shmup = {
      bpm: 170, order: 'AABBCB',
      ch: [
        { inst: 'hero', p: {
          A: s('E5:4 B5:4 A5:2 G5:2 F#5:2 G5:2', 'E5:6 G5:2 C6:4 B5:4', 'A5:4 D6:4 C6:2 B5:2 A5:2 B5:2', 'F#5:6 B5:2 D#6:4 F#6:4'),
          B: s('G6:6 D6:2 B5:4 D6:4', 'F#6:6 D6:2 A5:4 D6:4', 'E6:4 G6:2 E6:2 B5:4 E6:4', 'C6:2 E6:2 G6:4 F#6:2 A6:2 D6:4'),
          C: s('A5:2 C6:2 E6:2 C6:2 A5:2 C6:2 E6:2 A6:2', 'G6:2 E6:2 B5:2 E6:2 G5:2 B5:2 E6:2 G6:2', 'F6:6 E6:2 C6:4 A5:4', 'B5:4 D#6:4 F#6:2 A6:2 B6:4') } },
        { inst: 'lead2', vol: 0.7, pan: -0.3, p: {
          A: s('.:16', '.:8 E5:4 G5:4', '.:16', '.:8 B5:4 D#6:4'),
          B: s('B5:6 B5:2 G5:4 B5:4', 'D6:6 A5:2 F#5:4 A5:4', 'B5:4 E6:2 B5:2 G5:4 B5:4', 'G5:2 C6:2 E6:4 D6:2 F#6:2 A5:4'),
          C: s('C5+E5:16', 'B4+E5:16', 'A4+C5:16', 'A4+B4:8 A4+D#5:8') } },
        { inst: 'chip', vol: 0.8, pan: 0.3, p: {
          A: s(stab('E4~G4~B4'), stab('E4~G4~C5'), stab('F#4~A4~D5'), stab('F#4~B4~D#5')),
          B: s(stab('G4~B4~D5'), stab('F#4~A4~D5'), stab('G4~B4~E5'), '.:2 G4~C5~E5:2 .:2 G4~C5~E5:2 .:2 F#4~A4~D5:2 .:2 F#4~A4~D5:2'),
          C: s(stab('A4~C5~E5'), stab('G4~B4~E5'), stab('A4~C5~F5'), stab('A4~B4~D#5')) } },
        { inst: 'pbass', p: {
          A: s(gal('E2', 'E3', 'E2 G2 A2 B2'), gal('C2', 'C3', 'C2 E2 G2 C3'), gal('D2', 'D3', 'D2 F#2 A2 D3'), gal('B1', 'B2', 'B1 D#2 F#2 B2')),
          B: s(gal('G1', 'G2', 'G1 B1 D2 G2'), gal('D2', 'D3', 'D2 F#2 A2 D3'), gal('E2', 'E3', 'E2 G2 B2 E3'), 'C2 C2 C3 C2 C2 C2 C3 C2 D2 D2 D3 D2 D2 F#2 A2 D3'),
          C: s(gal('A1', 'A2', 'A1 C2 E2 A2'), gal('E2', 'E3', 'E2 G2 B2 E3'), gal('F2', 'F3', 'F2 A2 C3 F3'), gal('B1', 'B2', 'B1 D#2 F#2 A2')) } },
        { inst: 'drums', vol: 0.9, p: {
          A: d(...x('k.hhs.hhk.khs.hh', 3), 'k.hhs.hhk.kss.tT'),
          B: d('c.hhs.hhk.khs.hh', ...x('k.hhs.hhk.khs.hh', 2), 'k.hhs.hhs.sstTSS'),
          C: d(...x('k.h.s.h.k.khs.h.', 3), 'k.s.k.s.ssssSSSS') } },
      ],
    };
  }

  // =====================================================================
  // shmupboss — shooter bosses. B-minor ostinato with chromatic tails and a tritone siren.
  // =====================================================================
  cur = 'shmupboss';
  {
    const ost = (r, r8, tail) => `${r} ${r} ${r8} ${r} ${r} ${r8} ${r} ${r} ${r8} ${r} ${r} ${r8} ${tail}`;
    const stab = (c) => `.:4 ${c}:2 .:2 .:4 ${c}:2 ${c}:2`;
    const Bo = ost('B1', 'B2', 'D2 C#2 C2 B1');
    S.shmupboss = {
      bpm: 176, order: 'AABBAABC',
      ch: [
        { inst: 'hero', p: {
          A: s('B5:3 . B5:2 D6:2 F#6:3 F6:3 D6:2', 'B5:3 . B5:2 D6:2 A#5:8', 'C6:3 . C6:2 E6:2 G6:3 F#6:3 E6:2', 'D6:3 . C#6:2 B5:2 A#5:4 F#5:2 A#5:2'),
          B: s('E6:6 G6:2 F#6:4 E6:4', 'B5:6 E6:2 D6:4 B5:4', 'G6:6 B6:2 A6:4 G6:4', 'F#6:4 E6:2 C#6:2 A#5:2 C#6:2 F#6:4'),
          C: s('.:16', '.:16', '.:16', 'F#5:2 A#5:2 C#6:2 E6:2 F#6:2 A#6:2 C#7:4') } },
        { inst: 'theremin', vol: 0.8, pan: 0.3, send: 0.3, p: {
          B: s('G5:6 B5:2 A5:4 G5:4', 'G5:6 B5:2 B5:4 G5:4', 'B5:6 D6:2 C6:4 B5:4', 'C#6:4 C#6:2 A#5:2 F#5:2 A#5:2 C#6:4'),
          C: s('B4>F5:8 F5>B4:8', 'B4>F5:8 F5>B4:8', 'B4>F5:4 F5>B4:4 B4>F5:4 F5>B4:4', 'F5>F#5:16') } },
        { inst: 'chip', vol: 0.8, pan: -0.3, p: {
          A: s(stab('B4~D5~F#5'), stab('B4~D5~F#5'), stab('C5~E5~G5'), '.:4 B4~D5~F#5:2 .:2 .:4 A#4~C#5~F#5:2 A#4~C#5~F#5:2'),
          B: s(stab('B4~E5~G5'), stab('B4~E5~G5'), stab('B4~D5~G5'), stab('A#4~C#5~F#5')) } },
        { inst: 'fuzz', p: {
          A: s(Bo, Bo, ost('C2', 'C3', 'E2 D2 C#2 C2'), ost('B1', 'B2', 'F#2 E2 D2 C#2')),
          B: s(ost('E2', 'E3', 'G2 F#2 F2 E2'), ost('E2', 'E3', 'E2 F2 F#2 G2'), ost('G1', 'G2', 'B1 A#1 A1 G1'), ost('F#1', 'F#2', 'F#2 A#2 C#3 F#3')),
          C: s(Bo, Bo, Bo, ost('F#1', 'F#2', 'F#2 A#2 C#3 E3')) } },
        { inst: 'drums', vol: 0.9, p: {
          A: d(...x('k.hks.hkk.hks.ks', 3), 'k.hks.hkk.ksstTS'),
          B: d('c.hks.hkk.hks.ks', ...x('k.hks.hkk.hks.ks', 2), 'kkssttTTs.s.SSSS'),
          C: d('K.....h.K.....h.', 'K.....h.K...h.h.', 'K...s...K...s.s.', 'k.s.k.s.kskssSSS') } },
      ],
    };
  }

  // =====================================================================
  // boss2 — bosses of worlds 3-7. Swaggering A-minor riff (blues climb), heroic lift in F.
  // =====================================================================
  cur = 'boss2';
  S.boss2 = {
    bpm: 158, order: 'AABAC',
    ch: [
      { inst: 'lead', p: {
        A: s('.:4 E5:2 A5:2 C6:3 B5:3 A5:2', '.:4 E5:2 A5:2 C6:2 D6:2 E6:4', '.:4 F5:2 Bb5:2 D6:3 C6:3 Bb5:2', 'A5:2 C6:2 E6:4 D6:2 B5:2 G#5:4'),
        B: s('A5:6 C6:2 F6:6 E6:2', 'D6:6 B5:2 G5:4 B5:2 D6:2', 'E6:6 C6:2 A5:4 C6:2 E6:2', 'E6:2 D6:2 B5:2 G#5:2 B5:2 D6:2 E6:2 G#6:2'),
        C: s('F6:4 D6:4 A5:4 D6:4', 'E6:4 C6:4 A5:4 C6:4', 'D6:4 Bb5:4 F5:4 Bb5:4', 'G#5:4 B5:4 E6:8') } },
      { inst: 'lead2', vol: 0.7, pan: 0.3, p: {
        A: s('A4+C5+E5 . A4+C5+E5 . .:12', 'A4+C5+E5 . A4+C5+E5 . .:12', 'Bb4+D5+F5 . Bb4+D5+F5 . .:12', '.:8 B4:2 G#4:2 E4:4'),
        B: s('F5:8 A5:8', 'G5:8 D5:8', 'C6:8 A5:8', 'G#5:8 B5:4 E6:4'),
        C: s('A5:4 F5:4 D5:4 F5:4', 'C6:4 A5:4 E5:4 A5:4', 'Bb5:4 F5:4 D5:4 F5:4', 'E5:4 G#5:4 B5:8') } },
      { inst: 'strings', pan: -0.3, p: {
        B: s('A4+C5:16', 'G4+B4:16', 'A4+C5:16', 'G#4+B4:16'),
        C: s('D4+F4+A4:16', 'C4+E4+A4:16', 'D4+F4+Bb4:16', 'E4+G#4+B4:16') } },
      { inst: 'pbass', p: {
        A: s('A1:2 A2 A1 . A1 C2:2 D2:2 D#2:2 E2:2 G2:2', 'A1:2 A2 A1 . A1 C2:2 E2:2 D#2:2 D2:2 C2:2', 'Bb1:2 Bb2 Bb1 . Bb1 D2:2 F2:2 E2:2 D2:2 Bb1:2', 'A1:2 A2 A1 . A1 C2:2 E2:2 E2 E2 G#2:2 B2:2'),
        B: e('F2 F3 F2 F3 F2 F3 F2 A2', 'G2 G3 G2 G3 G2 G3 G2 B2', 'A1 A2 A1 A2 A1 A2 C2 E2', 'E2 E3 E2 E3 E2 G#2 B2 E3'),
        C: e('D2 D3 D2 D3 D2 D3 F2 A2', 'A1 A2 A1 A2 A1 A2 C2 E2', 'Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 D2 F2', 'E2 E2 E2 E2 E2:1 E2:1 E2:1 E2:1 G#2 B2') } },
      { inst: 'drums', vol: 0.9, p: {
        A: d(...x('k.h.s.hkk.h.s.h.', 3), 'k.h.s.hkk.kss.tT'),
        B: d('c.hkx.h.k.hkx.h.', ...x('k.hkx.h.k.hkx.h.', 2), 'k.hkx.h.s.sstTSS'),
        C: d(...x('k.k.s.k.k.k.s.kk', 3), 'k.s.k.s.ssssSSSS') } },
    ],
  };

  // =====================================================================
  // velscour — the final boss. D minor.
  //   I   intro vamp: organ ostinato over a D pedal, inner voice creeping A-Bb-B-A
  //   A,B the Demon Lord's theme (root, fifth, falling through the tritone)
  //   C,D Jamie's motif (do-mi-sol, la-sol-mi-do: the title theme) answers in F major
  //       while the villain's shape growls back underneath
  //   E   both themes at once in D minor, then the vamp returns
  // =====================================================================
  cur = 'velscour';
  {
    const ar = (a, b, c, dd) => x(`${a} ${b} ${c} ${dd}`, 4).join(' ');
    const half = (a, b) => a.split(' ').slice(0, 8).concat(b.split(' ').slice(0, 8)).join(' ');
    const F = ar('F4', 'A4', 'C5', 'F5'), C = ar('E4', 'G4', 'C5', 'E5'), Dm = ar('D4', 'F4', 'A4', 'D5'), Bb = ar('D4', 'F4', 'Bb4', 'D5'), A7 = ar('E4', 'G4', 'A4', 'C#5'), Gm = ar('D4', 'G4', 'Bb4', 'D5'), Aa = ar('E4', 'A4', 'C#5', 'E5');
    const themeA = s('D5:4 A5:4 G#5:2 F5:2 E5:2 D5:2', 'C#5:2 D5:2 F5:4 E5:6 .:2', 'D5:4 Bb5:4 A5:2 F5:2 E5:2 D5:2', 'C#5:2 E5:2 A5:4 G5:2 E5:2 C#5:4');
    const themeB = s('G5:4 D6:4 C#6:2 Bb5:2 A5:2 G5:2', 'F5:2 A5:2 D6:4 A5:6 .:2', 'Bb5:4 G5:2 E5:2 G5:2 Bb5:2 D6:4', 'C#6:6 A5:2 E5:2 G5:2 A5 C#6 E6:2');
    S.velscour = {
      bpm: 150, intro: 'I', order: 'ABABCDEI',
      ch: [
        // the Demon Lord: saw lead, doubled an octave down by the brass
        { inst: 'hero', p: { A: themeA, B: themeB } },
        { inst: 'brass', oct: -1, vol: 0.9, pan: -0.2, p: { A: themeA, B: themeB } },
        // Jamie: the square lead from the title screen
        { inst: 'lead', vol: 1.1, p: {
          C: s('F5:2 A5:2 C6:4 D6:2 C6:2 A5:2 F5:2', 'G5:4 A5:2 G5:2 E5:2 C5:2 E5:2 G5:2', 'F5:2 A5:2 D6:4 E6:2 D6:2 A5:2 F5:2', 'D6:4 Bb5:2 D6:2 E6:4 G6:4'),
          D: s('F5:2 A5:2 C6:4 D6:2 C6:2 F6:4', 'E6:4 C#6:2 A5:2 G5:2 A5:2 C#6:2 E6:2', 'F6:4 D6:2 A5:2 D6:2 F6:2 A6:4', 'G6:2 D6:2 Bb5:2 G5:2 A5:2 C#6:2 E6:2 A6:2'),
          E: s('D5:2 F5:2 A5:4 Bb5:2 A5:2 F5:2 D5:2', 'D5:2 F5:2 Bb5:4 C6:2 Bb5:2 F5:2 D5:2', 'G5:2 Bb5:2 D6:4 Eb6:2 D6:2 Bb5:2 G5:2', 'A5:2 C#6:2 E6:4 G6:4 A6:4') } },
        // the villain's shape answering underneath the hero, then head-on in E
        { inst: 'brass', pan: -0.3, p: {
          C: s('.:16', '.:8 C4:2 G4:2 F#4:2 E4:2', '.:16', 'Bb3:2 F4:2 E4:2 D4:2 C4:2 G4:2 E4:2 C4:2'),
          D: s('A4:8 C5:8', 'C#5:8 E5:8', 'D5:8 F5:8', 'D5:8 E5:8'),
          // E: an octave under the strings so the two themes sit in separate registers
          E: s('D3:4 A3:4 G#3:2 F3:2 E3:2 D3:2', 'Bb2:4 F3:4 E3:2 D3:2 C3:2 Bb2:2', 'G2:4 D3:4 C#3:2 Bb2:2 A2:2 G2:2', 'A2:4 E3:4 C#3:2 E3:2 G3:2 A3:2') } },
        { inst: 'organ', vol: 0.85, pan: 0.25, send: 0.2, p: {
          I: s('D4 A4 D5 A4 F4 A4 D5 A4 D4 A4 D5 A4 F4 A4 D5 A4', 'D4 Bb4 D5 Bb4 F4 Bb4 D5 Bb4 D4 Bb4 D5 Bb4 F4 Bb4 D5 Bb4', 'D4 B4 D5 B4 G#4 B4 D5 B4 D4 B4 D5 B4 G#4 B4 D5 B4', 'C#4 A4 C#5 A4 E4 A4 C#5 A4 C#4 A4 E5 A4 G4 A4 E4 C#4'),
          A: e('D4 A4 F4 A4 D4 A4 F4 A4', 'D4 A4 F4 A4 E4 A4 C#4 A4', 'D4 Bb4 F4 Bb4 D4 Bb4 F4 Bb4', 'C#4 A4 E4 A4 C#4 A4 E4 G4'),
          B: e('D4 Bb4 G4 Bb4 D4 Bb4 G4 Bb4', 'D4 A4 F4 A4 D4 A4 F4 A4', 'D4 Bb4 F4 Bb4 E4 Bb4 G4 Bb4', 'E4 A4 C#4 A4 E4 A4 G4 A4') } },
        { inst: 'chip', vol: 0.7, pan: 0.3, p: {
          C: [F, C, Dm, half(Bb, C)].join(' '), D: [F, A7, Dm, half(Gm, Aa)].join(' '), E: [Dm, Bb, Gm, Aa].join(' ') } },
        { inst: 'strings', pan: 0.1, p: {
          I: s('.:16', '.:16', 'D5+F5:16', 'C#5+E5:12 .:4'),
          B: s('D5+G5:16', 'D5+F5:16', 'D5+G5:8 E5+G5:8', 'E5+A5:8 E5+G5:8'),
          E: s('D4+F4:16', 'D4+F4:16', 'Bb3+G4:16', 'C#4+E4:8 C#4+G4:8') } },
        { inst: 'fuzz', p: {
          I: s('D2:2 .:2 D2:2 .:2 D2:2 .:2 D2 D2 D2:2', 'D2:2 .:2 D2:2 .:2 D2:2 .:2 D2 D2 D2:2', 'D2:2 .:2 D2:2 .:2 D2:2 .:2 D2 D2 D2:2', 'A1:2 .:2 A1:2 .:2 A1 A1 A1 A1 C#2:2 E2:2'),
          A: e('D2 D2 D3 D2 D2 D2 D3 D2', 'D2 D2 D3 D2 A1 E2 D2 C#2', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1', 'A1 A1 A2 A1 A1 C#2 E2 A2'),
          B: e('G1 G1 G2 G1 G1 G1 G2 G1', 'D2 D2 D3 D2 D2 C2 Bb1 A1', 'Bb1 Bb1 Bb2 Bb1 E2 E2 E3 E2', 'A1 A1 A2 A1 A1 A1 C#2 E2'),
          C: e('F2 F2 F3 F2 F2 F2 F3 A2', 'C2 C2 C3 C2 C2 C2 C3 E2', 'D2 D2 D3 D2 D2 D2 D3 F2', 'Bb1 Bb1 Bb2 Bb1 C2 C2 C3 C2'),
          D: e('F2 F2 F3 F2 F2 F2 F3 A2', 'A1 A1 A2 A1 A1 A1 A2 C#2', 'D2 D2 D3 D2 D2 D2 D3 F2', 'G1 G1 G2 G1 A1 A1 A2 A1'),
          E: s('D2 D2 D3 D2 D2 D2 D3 D2 D2 D2 D3 D2 D2 F2 A2 D3', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 Bb1 D2 F2 Bb2', 'G1 G1 G2 G1 G1 G1 G2 G1 G1 G1 G2 G1 G1 Bb1 D2 G2', 'A1 A1 A2 A1 A1 A1 A2 A1 A1 A1 A2 A1 A1 C#2 E2 A2') } },
        { inst: 'drums', vol: 0.95, p: {
          I: d('K.......K.....tt', 'K.......K...t.tT', 'K...s...K...s.ss', 'K.s.s.s.ssssSSSS'),
          A: d(...x('k.h.S.h.k.k.S.h.', 3), 'k.h.S.h.k.kSttTT'),
          B: d(...x('k.h.S.hkk.k.S.h.', 3), 'k.h.S.h.SSttTTSS'),
          C: d('c.hks.hkk.hks.hk', ...x('k.hks.hkk.hks.hk', 2), 'k.hks.hks.sstTSS'),
          D: d(...x('k.hks.hkk.hks.hk', 3), 'k.s.k.s.ttTTSSSS'),
          E: d('c.kks.kkk.kks.kk', ...x('k.kks.kkk.kks.kk', 2), 'k.s.k.s.ssssSSSS') } },
        { inst: 'drums', vol: 0.75, pan: -0.3, p: {
          A: d(...x('..h...h...h...hh', 4)), B: d(...x('..h...h...h...hh', 4)),
          D: d(...x('..g...g...g...g.', 4)), E: d('K.g...g.K.g...g.', 'K.g...g.K.g...g.', 'K.g...g.K.g...g.', 'K.g...g.c.......') } },
      ],
    };
  }

  // =====================================================================
  // minigame — bonus games. Short cheeky C-major loop with a shuffle.
  // =====================================================================
  cur = 'minigame';
  {
    const stab = (c) => x(`.:2 ${c} .`, 4).join(' ');
    S.minigame = {
      bpm: 138, order: 'AB', swing: 0.24,
      ch: [
        { inst: 'marimba', p: {
          A: s('C5:2 E5 . G5:2 E5 . C6:2 .:2 G5:2 .:2', 'A5:2 G5 . F#5:2 G5 . E5:4 .:4', 'F5:2 A5 . C6:2 A5 . F6:2 .:2 C6:2 .:2', 'D6:2 C#6 . D6:2 B5 . G5:2 A5:2 B5:2 D6:2'),
          B: s('E6:3 C6:3 A5:2 C6:3 A5:3 E5:2', 'F#5:3 A5:3 C6:2 D6:4 .:4', 'C6:2 A5:2 F5:2 A5:2 D6:2 B5:2 G5:2 B5:2', 'C6:2 .:2 G5:2 . G5 C6:2 .:2 C5:2 .:2') } },
        { inst: 'lead2', vol: 0.6, pan: 0.3, p: {
          A: s('.:16', '.:12 C5 D5 E5 G5', '.:16', '.:16'),
          B: s('C5:8 A4:8', 'D5:8 F#5:4 .:4', 'A4:8 B4:8', 'E5:2 .:2 E5:2 . E5 E5:2 .:6') } },
        { inst: 'pluck', vol: 0.9, pan: -0.3, p: {
          A: s(stab('E4+G4'), stab('E4+G4'), stab('F4+A4'), stab('D4+G4')),
          B: s(stab('C4+E4'), stab('F#4+C5'), '.:2 F4+A4 . .:2 F4+A4 . .:2 D4+G4 . .:2 D4+G4 .', '.:2 E4+G4 . .:2 E4+G4 . E4+G4+C5:2 .:6') } },
        { inst: 'bass', p: {
          A: e('C3 . G2 . C3 . G2 B2', 'C3 . G2 . C3 . E2 G2', 'F2 . C3 . F2 . C3 A2', 'G2 . D3 . G2 A2 B2 D3'),
          B: e('A2 . E2 . A2 . E2 A2', 'D3 . A2 . D3 . F#2 A2', 'F2 . C3 . G2 . D3 B2', 'C3 . G2 . C3 . C2 .') } },
        { inst: 'drums', vol: 0.8, p: { A: d(...x('k.b.s.b.k.kbs.b.', 3), 'k.b.s.b.k.k.s.ss'), B: d(...x('k.b.s.bkk.b.s.b.', 3), 'k.b.s.w.w.wwx...') } },
      ],
    };
  }

  // =====================================================================
  // map2 — overworld for the later worlds. Wide-eyed A major with a wistful bridge.
  // =====================================================================
  cur = 'map2';
  {
    const two = (bar) => bar + ' ' + bar;
    const Aa = 'A3 E4 A4 C#5 E5 C#5 A4 E4', Fsm = 'F#3 C#4 F#4 A4 C#5 A4 F#4 C#4', D = 'D4 A4 D5 F#5 A5 F#5 D5 A4', E = 'E4 B4 E5 G#5 B5 G#5 E5 B4', Csm = 'C#4 G#4 C#5 E5 G#5 E5 C#5 G#4';
    S.map2 = {
      bpm: 120, order: 'ABABCB', echo: { steps: 3, fb: 0.25 },
      ch: [
        { inst: 'lead', p: {
          A: s('E5:4 A5:4 C#6:6 B5:2', 'A5:4 F#5:4 A5:8', 'F#5:4 A5:4 D6:6 C#6:2', 'B5:4 G#5:4 E5:4 G#5:2 B5:2'),
          B: s('E5:4 A5:4 C#6:6 E6:2', 'C#6:4 A5:4 F#5:8', 'D6:4 B5:2 A5:2 G#5:4 B5:4', 'A5:12 .:4'),
          C: s('F#5:2 A5:2 C#6:4 B5:2 A5:2 F#5:4', 'E5:2 G#5:2 C#6:4 B5:2 G#5:2 E5:4', 'D5:2 F#5:2 A5:2 D6:2 F#6:4 E6:2 D6:2', 'E6:6 D6:2 B5:4 G#5:4') } },
        { inst: 'whistle', vol: 0.5, pan: -0.3, send: 0.3, p: {
          A: s('C#5:16', 'C#5:16', 'A4:16', 'B4:8 G#4:8'),
          B: s('C#5:16', 'A4:16', 'A4:8 B4:8', 'C#5:8 . E5 A5 C#6 E6:4'),
          C: s('A4:16', 'G#4:16', 'A4:16', 'G#4:8 B4:8') } },
        { inst: 'harp', vol: 0.7, pan: 0.3, send: 0.3, p: {
          A: [two(Aa), two(Fsm), two(D), two(E)].join(' '), B: [two(Aa), two(Fsm), D + ' ' + E, two(Aa)].join(' '), C: [two(Fsm), two(Csm), two(D), two(E)].join(' ') } },
        { inst: 'bass', p: {
          A: s('A2:6 E2:2 A2:4 C#3:4', 'F#2:6 C#2:2 F#2:4 A2:4', 'D2:6 A2:2 D3:4 F#2:4', 'E2:6 B2:2 E2:4 G#2:4'),
          B: s('A2:6 E2:2 A2:4 C#3:4', 'F#2:6 C#2:2 F#2:4 A2:4', 'D2:6 A2:2 E2:6 B2:2', 'A2:6 E2:2 A2:2 E2:2 C#2:2 E2:2'),
          C: s('F#2:6 C#2:2 F#2:4 A2:4', 'C#2:6 G#2:2 C#3:4 E2:4', 'D2:6 A2:2 D3:4 F#2:4', 'E2:6 B2:2 E2:2 F#2:2 G#2:2 B2:2') } },
        { inst: 'drums', vol: 0.6, p: { A: d(...x('k.m.h.m.s.m.h.k.', 4)), B: d(...x('k.m.h.m.s.m.h.k.', 3), 'k.m.h.m.s.m.s.ss'), C: d(...x('k.m.r.m.k.m.r.m.', 3), 'k.m.r.m.t.t.T.s.') } },
      ],
    };
  }

  // =====================================================================
  // ending2 — credits. C major; opens on Jamie's motif and keeps climbing:
  // the bridge (C, D) turns through Bb-A7 and the tune comes back a step higher in D (E, F).
  // =====================================================================
  cur = 'ending2';
  S.ending2 = {
    bpm: 126, order: 'ABABCDEF',
    ch: [
      { inst: 'lead', p: {
        A: s('C5:2 E5:2 G5:4 A5:2 G5:2 E5:2 C5:2', 'E5:4 A5:4 C6:6 B5:2', 'A5:2 C6:2 F6:4 E6:2 D6:2 C6:2 A5:2', 'B5:4 D6:4 G5:4 B5:2 D6:2'),
        B: s('E6:6 D6:2 C6:4 G5:4', 'A5:6 C6:2 F6:4 A5:4', 'D6:4 F6:2 E6:2 D6:4 B5:2 G5:2', 'C6:8 G5:2 E5:2 C5:4'),
        C: s('A5:6 C6:2 E6:8', 'G5:6 B5:2 D6:4 B5:4', 'F5:6 A5:2 C6:4 A5:4', 'G5:4 B5:4 D6:4 F6:4'),
        D: s('F6:4 E6:2 D6:2 C6:4 A5:4', 'G6:4 F6:2 E6:2 D6:4 B5:4', 'E6:4 B5:4 C6:4 E6:4', 'F6:4 D6:4 E6:2 G6:2 C#6:2 A5:2') } },
      { inst: 'lead2', vol: 0.65, pan: 0.3, p: {
        A: s('G4:2 C5:2 E5:4 F5:2 E5:2 C5:2 G4:2', 'C5:4 E5:4 A5:6 G5:2', 'F5:2 A5:2 C6:4 C6:2 A5:2 A5:2 F5:2', 'G5:4 B5:4 D5:4 G5:2 B5:2'),
        B: s('C6:6 B5:2 G5:4 E5:4', 'F5:6 A5:2 C6:4 F5:4', 'A5:4 D6:2 C6:2 B5:4 G5:2 D5:2', 'E5:8 E5:2 C5:2 G4:4'),
        C: s('E5:8 C5:8', 'E5:8 G5:8', 'C5:8 F5:8', 'D5:8 B4:4 D5:4'),
        D: s('A5:4 C6:2 A5:2 A5:4 F5:4', 'B5:4 D6:2 B5:2 B5:4 G5:4', 'B5:4 G5:4 A5:4 C6:4', 'D6:4 Bb5:4 C#6:2 E6:2 A5:2 E5:2') } },
      { inst: 'strings', pan: -0.3, p: {
        A: s('E4+G4:8 F4+A4:4 E4+G4:4', 'C4+E4:16', 'F4+A4:16', 'D4+G4:16'),
        B: s('E4+G4:16', 'F4+A4:16', 'F4+A4:8 D4+G4:8', 'E4+G4:12 .:4'),
        C: s('C4+E4:16', 'B3+E4:16', 'C4+F4:16', 'B3+D4:8 D4+F4:8'),
        D: s('F4+A4:16', 'G4+B4:16', 'G4+B4:8 E4+A4:8', 'D4+F4+Bb4:8 C#4+E4+G4:8') } },
      { inst: 'harp', vol: 0.6, pan: 0.15, p: {
        C: s('A3 E4 A4 C5 E5 C5 A4 E4 A3 E4 A4 C5 E5 C5 A4 E4', 'E3 B3 E4 G4 B4 G4 E4 B3 E3 B3 E4 G4 B4 G4 E4 B3', 'F3 C4 F4 A4 C5 A4 F4 C4 F3 C4 F4 A4 C5 A4 F4 C4', 'G3 D4 G4 B4 D5 B4 G4 D4 G3 D4 F4 B4 D5 F5 G5 B5') } },
      { inst: 'bass', p: {
        A: e('C2 G2 C3 G2 C2 G2 E3 G2', 'A1 E2 A2 E2 C2 E2 A2 E2', 'F2 C3 F3 C3 A2 C3 F3 C3', 'G2 D3 G3 D3 B2 D3 G2 B2'),
        B: e('E2 G2 C3 G2 E2 G2 C3 G2', 'F2 C3 F3 C3 A2 C3 F3 C3', 'D2 A2 D3 A2 G2 D3 G2 B2', 'C3 G2 E2 G2 C2:4 G2 B2'),
        C: s('A2:6 E2:2 A2:4 E2:4', 'E2:6 B2:2 E2:4 B1:4', 'F2:6 C3:2 F2:4 C2:4', 'G2:6 D3:2 G2:2 A2:2 B2:2 D3:2'),
        D: e('F2 C3 F3 C3 A2 C3 F3 C3', 'G2 D3 G3 D3 B2 D3 G3 D3', 'E2 B2 E3 B2 A2 E3 A2 C3', 'Bb1 F2 Bb2 F2 A1 E2 A2 C#3') } },
      { inst: 'drums', vol: 0.75, p: {
        A: d('c.h.s.h.k.hks.h.', ...x('k.h.s.h.k.hks.h.', 2), 'k.h.s.h.k.hks.o.'),
        B: d(...x('k.h.s.hkk.hks.h.', 3), 'k.h.s.h.s.sstTSS'),
        C: d(...x('k...h...s...h.h.', 3), 'k...h...s.s.ttTT'),
        D: d('c.h.s.hkk.hks.h.', ...x('k.h.s.hkk.hks.h.', 2), 'k.s.k.s.ssssSSSS') } },
      { inst: 'drums', vol: 0.55, pan: -0.35, p: { A: d(...x('..g...g...g...g.', 4)), B: d(...x('g.g.g.g.g.g.g.g.', 4)), D: d(...x('g.g.g.g.g.g.g.g.', 4)) } },
    ],
  };
  for (const c of S.ending2.ch) {
    const dr = c.inst === 'drums';
    if (c.p.A) c.p.E = dr ? c.p.A : tr(c.p.A, 2);
    if (c.p.B) c.p.F = dr ? c.p.B : tr(c.p.B, 2);
  }
  // names the bonus-game hub code also looks for
  S.bonus = S.bonus || S.minigame;
  S.mgfair = S.mgfair || S.minigame;
})();
