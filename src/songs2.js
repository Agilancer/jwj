'use strict';
/* More original chiptune compositions (one per world theme).
   Every pattern is 4 bars x 16 steps; tools/songcheck.js verifies the lengths. */
(() => {
  const S = J.audio.SONGS;
  const rep = (s, n) => Array(n).fill(s).join(' ');
  const bars = (...b) => b.join(' ');

  // ---- Sunset Sands: E phrygian-dominant caravan ----
  S.desert = {
    bpm: 136, order: 'AABB',
    ch: [
      { inst: 'lead', p: {
        A: bars('E5 - - - F5 - G#5 - A5 - - - G#5 - F5 -', 'E5 - - - - - - - . . B4 - C5 - D5 -', 'E5 - - - F5 - G#5 - B5 - A5 - G#5 - F5 -', 'G#5 - F5 - E5 - - - - - - - . . . .'),
        B: bars('A5 - - - G#5 - A5 - B5 - - - A5 - G#5 -', 'F5 - - - E5 - F5 - G#5 - - - - - . .', 'C6 - - - B5 - A5 - G#5 - A5 - B5 - - -', 'E5 - - - - - - - - - - - . . . .') } },
      { inst: 'pluck', p: {
        A: bars(rep('E4 . E4 F4 E4 . G#4 . E4 . E4 F4 E4 . D4 .', 3), 'F4 . F4 G#4 F4 . E4 . E4 . . . D4 . C4 .'),
        B: bars(rep('A3 . A3 C4 A3 . E4 . A3 . A3 C4 A3 . B3 .', 2), 'D4 . D4 F4 D4 . A4 . D4 . D4 F4 D4 . C4 .', 'E4 . E4 F4 E4 . G#4 . E4 . . . . . . .') } },
      { inst: 'bass', p: {
        A: bars(rep('E2 . . E2 . . B1 . E2 . . E2 . . F2 .', 3), 'F2 . . F2 . . E2 . E2 . . . B1 . D2 .'),
        B: bars(rep('A1 . . A1 . . E2 . A1 . . A1 . . G#1 .', 2), 'D2 . . D2 . . A1 . D2 . . D2 . . C2 .', 'E2 . . E2 . . B1 . E2 . E2 . D2 . F2 .') } },
      { inst: 'drums', vol: 0.8, p: { A: rep('k . t k s . t . k . k t s . t t', 4), B: bars(rep('k . t k s . t . k . k t s . t t', 3), 'k . t k s . t k s . s s s s s s') } },
    ],
  };

  // ---- Grumble Keep: D-minor beetle march ----
  S.castle = {
    bpm: 126, order: 'AAB',
    ch: [
      { inst: 'lead', p: {
        A: bars('D5 - - - D5 - E5 - F5 - - - E5 - D5 -', 'C#5 - - - A4 - - - - - - - . . . .', 'D5 - - - F5 - A5 - Bb5 - - - A5 - G5 -', 'A5 - - - - - - - . . . . . . . .'),
        B: bars('Bb5 - - - A5 - G5 - F5 - - - G5 - A5 -', 'G5 - - - F5 - E5 - D5 - - - E5 - F5 -', 'E5 - - - D5 - C#5 - D5 - E5 - F5 - G5 -', 'A5 - - - - - - - C#5 - - - . . . .') } },
      { inst: 'soft', p: {
        A: bars('D4+F4 ' + rep('-', 15), 'A3+E4 ' + rep('-', 15), 'D4+F4 ' + rep('-', 15), 'C#4+E4 ' + rep('-', 15)),
        B: bars('D4+G4 ' + rep('-', 15), 'Bb3+D4 ' + rep('-', 15), 'A3+E4 ' + rep('-', 15), 'A3+C#4 ' + rep('-', 15)) } },
      { inst: 'bass', p: {
        A: bars('D2 . D2 . A1 . D2 . D2 . D2 . A1 . D2 .', 'A1 . A1 . E2 . A1 . A1 . A1 . C#2 . E2 .', 'D2 . D2 . F2 . D2 . Bb1 . Bb1 . F2 . Bb1 .', 'A1 . A1 . E2 . A1 . A1 . C#2 . E2 . A2 .'),
        B: bars('G1 . G1 . D2 . G1 . G1 . G1 . D2 . G1 .', 'Bb1 . Bb1 . F2 . Bb1 . Bb1 . Bb1 . F2 . Bb1 .', 'A1 . A1 . E2 . A1 . A1 . A1 . E2 . A1 .', 'A1 . A1 . C#2 . E2 . A1 . . . A1 A1 A1 A1') } },
      { inst: 'drums', p: { A: rep('k . s . s s s . k . s . s s s .', 4), B: bars(rep('k . s . s s s . k . s . s s s .', 3), 'k . s s k . s s k k s s s s s s') } },
    ],
  };

  // ---- Frosty Peaks: music-box bells over G-major arpeggios ----
  const snowA = bars('B5 - - - D6 - - - G5 - - - A5 - B5 -', 'A5 - - - - - - - E5 - - - F#5 - G5 -', 'F#5 - - - A5 - - - D5 - - - E5 - F#5 -', 'G5 - - - - - - - - - - - . . . .');
  const snowB = bars('C6 - - - B5 - A5 - G5 - - - E5 - - -', 'A5 - - - G5 - F#5 - E5 - - - D5 - - -', 'C5 - - - E5 - G5 - B5 - - - A5 - G5 -', 'A5 - - - - - - - D5 - - - - - - -');
  S.snow = {
    bpm: 112, order: 'AABA',
    ch: [
      { inst: 'bell', p: { A: snowA, B: snowB } },
      { inst: 'soft', oct: -1, p: { A: snowA, B: snowB } },
      { inst: 'pluck', p: {
        A: bars(rep('G3 B3 D4 G4 B4 G4 D4 B3', 2), rep('E3 G3 B3 E4 G4 E4 B3 G3', 2), rep('D3 F#3 A3 D4 F#4 D4 A3 F#3', 2), rep('G3 B3 D4 G4 B4 G4 D4 B3', 2)),
        B: bars(rep('C3 E3 G3 C4 E4 C4 G3 E3', 2), rep('A2 C3 E3 A3 C4 A3 E3 C3', 2), rep('C3 E3 G3 C4 E4 C4 G3 E3', 2), rep('D3 F#3 A3 D4 F#4 D4 A3 F#3', 2)) } },
      { inst: 'bass', p: {
        A: bars('G2 - - - - - - - D2 - - - - - - -', 'E2 - - - - - - - B1 - - - - - - -', 'D2 - - - - - - - A1 - - - - - - -', 'G2 - - - - - - - D2 - - - G2 - - -'),
        B: bars('C2 - - - - - - - G1 - - - - - - -', 'A1 - - - - - - - D2 - - - - - - -', 'C2 - - - - - - - E2 - - - - - - -', 'D2 - - - - - - - D2 - - - F#2 - - -') } },
      { inst: 'drums', vol: 0.5, p: { A: rep('k . . . h . . . s . . . h . h .', 4), B: rep('k . . . h . . . s . . . h . h .', 4) } },
    ],
  };

  // ---- Tidepool Bay: sunny F-major calypso ----
  S.beach = {
    bpm: 144, order: 'AABB',
    ch: [
      { inst: 'lead', p: {
        A: bars('C5 - F5 - . A5 - . G5 - F5 - G5 - A5 -', 'F5 - - - D5 - - - C5 - - - . . . .', 'Bb4 - D5 - . F5 - . E5 - D5 - E5 - G5 -', 'F5 - - - - - - - . . C5 - D5 - E5 -'),
        B: bars('F5 - A5 - . C6 - . Bb5 - A5 - G5 - F5 -', 'G5 - - - E5 - - - C5 - - - . . . .', 'D5 - F5 - . Bb5 - . A5 - G5 - F5 - E5 -', 'F5 - - - - - - - . . . . . . . .') } },
      { inst: 'pluck', p: {
        A: bars(...['F4+A4', 'D4+F4', 'D4+G4', 'E4+G4'].map((c) => `. . ${c} . . . ${c} . . . ${c} . . . ${c} .`)),
        B: bars(...['F4+A4', 'E4+G4', 'D4+F4', 'F4+A4'].map((c) => `. . ${c} . . . ${c} . . . ${c} . . . ${c} .`)) } },
      { inst: 'bass', p: {
        A: bars('F2 . . F2 . . C2 . F2 . . F2 . . A2 .', 'D2 . . D2 . . A1 . D2 . . D2 . . F2 .', 'G1 . . G1 . . D2 . C2 . . C2 . . E2 .', 'F2 . . F2 . . C2 . F2 . . . C2 . E2 .'),
        B: bars('F2 . . F2 . . C2 . F2 . . F2 . . A2 .', 'C2 . . C2 . . G1 . C2 . . C2 . . E2 .', 'Bb1 . . Bb1 . . F2 . C2 . . C2 . . G1 .', 'F2 . . F2 . . C2 . F2 . F2 . F2 . . .') } },
      { inst: 'drums', vol: 0.8, p: { A: rep('k . h k s . h k k . h k s . h .', 4), B: bars(rep('k . h k s . h k k . h k s . h .', 3), 'k . h k s . h k s . s . s s s s') } },
    ],
  };

  // ---- Gear Works: driving C-minor machine riff ----
  S.factory = {
    bpm: 152, order: 'AABB',
    ch: [
      { inst: 'lead2', p: {
        A: bars('C5 . C5 . Eb5 . . C5 . . G5 . F5 . Eb5 .', 'D5 . D5 . F5 . . D5 . . Ab5 . G5 . F5 .', 'Eb5 . Eb5 . G5 . . Eb5 . . C6 . Bb5 . Ab5 .', 'G5 - - - F5 - - - D5 - - - B4 - - -'),
        B: bars('C5 . C5 . Eb5 . . C5 . . G5 . F5 . Eb5 .', 'D5 . D5 . F5 . . D5 . . Ab5 . G5 . F5 .', 'Eb5 . Eb5 . G5 . . Eb5 . . C6 . Bb5 . Ab5 .', 'G5 - - - F5 - - - D5 - - - B4 - - -') } },
      { inst: 'lead', p: {
        A: rep('.', 64),
        B: bars('G5 - - - - - Ab5 - G5 - F5 - Eb5 - - -', 'F5 - - - - - G5 - F5 - Eb5 - D5 - - -', 'Eb5 - - - - - F5 - Eb5 - D5 - C5 - - -', 'D5 - - - - - - - B4 - - - - - - -') } },
      { inst: 'bass', p: {
        A: bars(rep('C2 C3', 7) + ' Bb1 B1', rep('Bb1 Bb2', 8), rep('Ab1 Ab2', 8), rep('G1 G2', 6) + ' G1 B1 D2 F2'),
        B: bars(rep('C2 C3', 8), rep('Bb1 Bb2', 8), rep('Ab1 Ab2', 8), rep('G1 G2', 8)) } },
      { inst: 'pluck', p: {
        A: bars(...['C4+G4', 'Bb3+F4', 'Ab3+Eb4', 'G3+D4'].map((c) => `. . . . ${c} . . . . . . . ${c} . ${c} .`)),
        B: bars(...['C4+G4', 'Bb3+F4', 'Ab3+Eb4', 'G3+D4'].map((c) => `. . . . ${c} . . . . . . . ${c} . ${c} .`)) } },
      { inst: 'drums', p: { A: rep('k . o . s . o k k . o . s . o .', 4), B: bars(rep('k . o . s . o k k . o . s . o .', 3), 'k . o k s . o k s s s s s s s s') } },
    ],
  };

  // ---- Molten Citadel: tense chromatic E-minor ----
  S.lava = {
    bpm: 140, order: 'AABB',
    ch: [
      { inst: 'lead', p: {
        A: bars('E5 - - - - - - - F5 - - - E5 - - -', 'D#5 - - - - - - - E5 - - - B4 - - -', 'E5 - - - - - - - G5 - - - F#5 - F5 -', 'E5 - - - - - - - - - - - . . . .'),
        B: bars('B5 - - - A5 - - - G5 - - - F#5 - - -', 'G5 - - - F#5 - - - E5 - - - D#5 - - -', 'C6 - - - B5 - - - A5 - - - G5 - - -', 'F#5 - - - - - - - D#5 - - - B4 - - -') } },
      { inst: 'sbass', p: {
        A: bars(rep('E3', 8) + ' ' + rep('F3', 4) + ' ' + rep('E3', 4), rep('D#3', 8) + ' ' + rep('E3', 4) + ' ' + rep('B2', 4), rep('E3', 8) + ' ' + rep('G3', 4) + ' F#3 F#3 F3 F3', rep('E3', 16)),
        B: bars(rep('B3', 4) + ' ' + rep('A3', 4) + ' ' + rep('G3', 4) + ' ' + rep('F#3', 4), rep('G3', 4) + ' ' + rep('F#3', 4) + ' ' + rep('E3', 4) + ' ' + rep('D#3', 4), rep('C4', 4) + ' ' + rep('B3', 4) + ' ' + rep('A3', 4) + ' ' + rep('G3', 4), rep('F#3', 8) + ' ' + rep('D#3', 4) + ' ' + rep('B2', 4)) } },
      { inst: 'bass', p: {
        A: bars('E2 . . E2 . . E2 . F2 . . F2 . . E2 .', 'D#2 . . D#2 . . D#2 . E2 . . E2 . B1 . .', 'E2 . . E2 . . E2 . G2 . . G2 F#2 . F2 .', 'E2 . . E2 . . E2 . E2 . E2 . E2 E2 E2 E2'),
        B: bars('B1 . . B1 . . A1 . G1 . . G1 . . F#1 .', 'G1 . . G1 . . F#1 . E1 . . E1 . . D#1 .', 'C2 . . C2 . . B1 . A1 . . A1 . . G1 .', 'F#1 . . F#1 . . F#1 . B1 . . B1 . B1 D#2 .') } },
      { inst: 'drums', p: { A: rep('k . t k s . t k k . t k s . k s', 4), B: bars(rep('k . t k s . t k k . t k s . k s', 3), 'k k s k s s k s s s s s c . . .') } },
    ],
  };
})();
