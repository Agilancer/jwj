# Audio roster: songs and sound effects

All music and sound is synthesized at runtime (src/audio.js tracker + SFX table;
songs in src/audio.js, src/songs2.js, src/songs3.js). Every song is original.
`node tools/songcheck.js` checks every song, every SFX name the expansion needs, and every
`playSong('x')`, `music: 'x'` and `audio.play('x')` name used anywhere in src/.

## Using them

* Level / room music: `music: 'wilds'` in the level def (or a room def). Boss rooms can set
  `music: 'boss2'` or `'velscour'`; the default boss theme is `'boss'`.
* Anywhere else: `J.audio.playSong('shmup')`, `J.audio.stopSong()`, `J.audio.setRate(1.15)`
  (tempo, e.g. hurry-up), `J.audio.duck(true/false)` (pause menu),
  `J.audio.songPos()` -> `{ step, beat, bpm }` for beat-synced visuals, or null.
* Sound: `J.audio.play('zap')`. Unknown names are silently ignored, so run songcheck.

## Songs for the expansion

| key | use it for | key, tempo | loop |
|---|---|---|---|
| `wilds` | W3 Whispering Wilds levels (jungle, swamp, falls, canopy) | G major, 132, light swing | 44 s |
| `spooky` | W4 Spookmoor levels | D minor waltz, 88 (3/4) | 65 s |
| `candy` | W5 Sugarspire levels | D major shuffle, 152 | 38 s |
| `space` | W6 Starfall Reach levels | E minor / lydian, 100, wide echo | 38 s |
| `abyss` | W7 Abyssal Coast levels (coral, wreck, storm, ruins, lair) | G minor 6/8 shanty, 80 | 54 s |
| `dominion` | W8 Velscour's Dominion levels | F minor march, 104, builds in layers | 37 s |
| `underwater` | any swimming level or room (e.g. temple 13) | F major waltz, 66 | 65 s |
| `shmup` | the 5 shooter stages | E minor -> G major gallop, 170 | 34 s |
| `shmupboss` | shooter-stage bosses | B minor, 176, tense | 44 s |
| `boss2` | bosses of worlds 3-7 (alternative to `boss`) | A minor riff, 158 | 30 s |
| `velscour` | the final boss (level 40) | D minor, 150, intro + 5 sections | 6 s intro + 51 s |
| `minigame` | the 10 bonus mini games (alias keys `bonus`, `mgfair`) | C major shuffle, 138 | 14 s |
| `map2` | world map from W3 on | A major, 120 | 48 s |
| `ending2` | final credits | C major, rising to D major, 126 | 61 s |

Mood notes: `wilds` marimba over a 3+3+2 tresillo with shaker and woodblock; `spooky` a
theremin with scooped notes, oom-pah-pah and music-box titters; `candy` bouncy dotted lead,
bubbling 16th arpeggios, tambourine; `space` theremin over glass arpeggios in a dotted echo;
`abyss` accordion shanty, whistle answer, rolling harp; `dominion` adds a voice every four
bars (drums + organ ground, then brass, strings, everything); `velscour` is the Demon Lord's
theme against Jamie's motif from the title screen (do-mi-sol, la-sol-mi-do).

## Chord progressions (one chord per bar unless two are shown)

16-step sections are 4 bars of 4/4; `spooky`, `abyss` and `underwater` sections are 16 bars
of 6 eighths. "/" marks the bass note.

* **wilds** (AABBAC). A: G | C | Em | D.  B: Am | D | Bm | Em D.  C: C | G | Am | D7.
* **spooky** (AABA). A: Dm Dm/A A7 A7/E A7 A7/C# Dm Dm/A | Gm Gm/D Dm Dm/A Bb A7 Dm Dm.
  B: F F/C C7 C7/G Dm Dm/A A A/E | Bb Bb/F F F/C Gm A7 Dm A7.
* **candy** (ABABCD). A: D | Bm | G | A.  B: D | F#m | G A | D.  C: G | D/F# | Em | A.
  D: G | Gm | D Bm | Em A.
* **space** (AABC). A: Em9 | Cmaj7 | G | D.  B: Am7 | C | Em | Bsus4 B.  C: C | D | Em | Em.
* **abyss** (AAB). A: Gm Gm F F Gm Gm D D | Gm Gm Bb F Eb D Gm Gm.
  B: Eb F Gm Gm Eb F D D | Cm Cm Gm Gm Eb D Gm D.
* **dominion** (ABCD). A, B, C (ground bass): Fm | Db | Bbm | C.  D: Fm | Ab | Db Bbm | C.
* **underwater** (AAB). A: F F Am Am Bb Bb C C | F F Dm Dm Bb C F F.
  B: Dm Dm Gm Gm C C F A7 | Dm Dm Bb Bb Gm C7 F C7.
* **shmup** (AABBCB). A: Em | C | D | B.  B: G | D | Em | C D.  C: Am | Em | F | B7.
* **shmupboss** (AABBAABC). A: Bm | Bm | C | Bm F#.  B: Em | Em | G | F#.
  C: B pedal under a B-F tritone siren (3 bars) | F#.
* **boss2** (AABAC). A (riff, blues-climb bass): Am | Am | Bb | Am E.  B: F | G | Am | E7.
  C: Dm | Am | Bb | E.
* **velscour** (intro I once, then ABABCDEI). I: Dm | Bb/D | E7b9/D (D pedal) | A7.
  A (villain): Dm | Dm A7 | Bb | A7.  B (villain): Gm | Dm | Gm Em7b5 | A7.
  C (Jamie, F major): F | C | Dm | Bb C.  D (Jamie): F | A7 | Dm | Gm A.
  E (both themes, villain an octave under): Dm | Bb | Gm | A7.
* **minigame** (AB). A: C | C | F | G.  B: Am | D7 | F G | C.
* **map2** (ABABCB). A: A | F#m | D | E.  B: A | F#m | D E | A.  C: F#m | C#m | D | E.
* **ending2** (ABABCDEF). A: C (F/C) | Am | F | G.  B: C | F | Dm G | C.  C: Am | Em | F | G7.
  D: F | G | Em Am | Bb A7.  E, F: A and B a whole step up (D major).

## Sound effects

Expansion SFX (exact names): `zap` electric arc, `boom` explosion, `swish` blade/whip swipe,
`splash` water entry, `warp` teleport, `charge` 0.6 s rising charge-up, `laser` pew shot,
`bubble` blip-blip, `clank` metal hit, `whoosh` big air rush, `growl` beast growl,
`laugh` villain cackle, `tick` clock tick, `buzz` insect buzz (short, fine to repeat),
`chomp` bite, `squeak` mouse/rubber squeak, `gust` wind gust, `thunder` thunder crack,
`shatter` glass/ice break, `magic` sparkling spell, `roar2` huge boss roar, `sparkle` short
glitter, `drum1`..`drum4` tuned drums C3 E3 G3 C4 (memory game), `note1`..`note8` C5 to C6
major scale (note blocks), `reel` slot-reel clicks, `win` mini-game win fanfare, `lose`
sad trombone, `cheer` crowd cheer, `clap` hand clap.

Original SFX: jump jump2 land coin stomp kick bump break sprout powerup powerdown hurt oneup
fire ice freeze yoyo dash pound spring pogo jet flap door secret gem checkpoint bell select
move pause die shield pop thud cannon bosshit roar crumble score vine thaw magnet giant step
slowmo.

## Tracker notation (for anyone writing a song)

One token per 16th step: `C5` note, `C5+E5` chord, `C5~E5~G5` chip arpeggio, `C5>E5` glide,
`-` hold, `.` rest, trailing `!` accent / `?` ghost. Drums: k kick, s snare, h hat, o open
hat, c crash, t tom, T floor tom, K timpani, S big snare, r rim, x clap, m shaker,
b cowbell, w woodblock, g tambourine. Song fields: bpm, order, intro, swing, echo
`{ steps, fb }`, once, after. Channel fields: inst, p, vol, oct, gate, send (0..1), pan,
detune, order. Instruments: lead lead2 soft pluck bass sbass bell marimba kalimba harp glass
musicbox chip hero brass strings pad organ accordion whistle theremin pbass fuzz.
songs3.js has bar-checked helpers (`s`, `e`, `w`, `d`, `d6`) and `tr` (transpose).
