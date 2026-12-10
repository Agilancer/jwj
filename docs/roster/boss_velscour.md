# Final boss: THE DEMON LORD VELSCOUR (src/boss4.js, src/art_bosses4.js)

| | |
|---|---|
| Boss kind | `velscour` (place with `m.e(x, y, 'boss:velscour')`) |
| Arena | `J.BOSS_ARENAS.velscour()` returns the room def (30 x 16, theme `throne`, music `boss`, `bossGoal: [26, 13]`) |
| Name / sub | `THE DEMON LORD VELSCOUR` / `RULER OF THE DOMINION` |
| HP | 24 in all (HUD bar has 24 pips). A stomp deals 2, an ability hit 1. |
| Song | `velscour` if `J.audio.SONGS.velscour` exists, else `boss`. After the fight the level's own song plays again. |
| Length | about 2.2 min with perfect punishes, 3-4 min for a normal player |

## Using the arena

Plug it in as a room of level 40: `rooms: { ..., throne: J.BOSS_ARENAS.velscour() }` and lead to it with a
door `{ to: 'throne', door: 0 }`. Layout: floor at row 14, walls at columns 0 and 29, entrance door at (2, 13),
one-way ledges at (3..6, 10) and (23..26, 10), four torches, the boss (on his throne) at (22, 13), the goal
bell appears at (26, 13) after the defeat.
* Keep the arena door without a `to` (entrance only, like the Baron's citadel): leaving mid-fight would keep
  `level.bossMode` and the camera framing.
* Floor tiles 6-8, 13-16 and 21-23 of row 14 fall into lava in stage 2 (drawn by the boss, not tile liquid) and
  are sealed again in stage 3. Do not change the room shape without keeping those panels in the floor.
* While the fight runs the boss sets `level.lockX` every frame so Jamie and Velscour share the screen when the
  view is narrower than the room (Jamie keeps a 64 px margin, so the `lockX` clamp in player.js never bites).
  It is cleared (`undefined`) when the bell appears.

## Intro
Jamie enters; Velscour is a black shape on his throne with burning eyes. He rises, the cape unfurls, he laughs,
the title card shows. Then the fight starts.

## Stage 1 "The Lord" (HP 24 -> 16; enraged at 20: shorter waits, extra waves)
| Attack | Telegraph | Dodge |
|---|---|---|
| Shadow-orb fans | flies to the far side, palm charges (64 frames), sound `charge` | 5 then 4 slow orbs (a 3rd fan when enraged) aimed at Jamie: slip through the gaps |
| Teleport slashes (3, enraged 4) | violet flickering afterimage 54 px beside Jamie + dotted floor line of the blade's reach, 36 (27) frames | jump the low slash (24 px tall) or leave the dotted line |
| Plunge (ends every slash combo) | afterimage high above Jamie + dotted drop line, 42 (34) frames | step aside; enraged: two dark-flame waves roll out along the floor, jump them |
| Dark-flame pillars | rune rings + violet light columns on the floor, 54 frames, every 76 px; 3 (4) waves, each shifted 38 px | stand between rings, shift with each wave |
| Summon | magic circles at both sides | 2 `imp`s (only when none are alive) |

**Punish:** after the plunge his sword is stuck in the floor (`HIS BLADE IS STUCK - STOMP!`), dizzy stars, 156
(126) frames. One stomp (2) or two ability hits ends the window.

## Stage 2 "The Wings" (HP 16 -> 8; enraged at 12)
Transformation: kneels, gathers shadow, white flash, wings burst out, caption `THE WINGS OF RUIN`.
A **heart** drops at the wall on Jamie's side. The marked floor panels crack and glow, then fall into lava
(touching lava costs a heart and throws Jamie back up). The throne sinks.

| Attack | Telegraph | Dodge |
|---|---|---|
| Dives (2, enraged 3) | hovers high tracking Jamie, floor marker locks (white/red + dotted path) 20 (16) frames before | move off the locked marker; a short slash on landing |
| Meteor rain (6, enraged 8) | target ring + slanted path dots on the floor 58 frames before each impact | leave the rings; the last one aims at Jamie |
| Sweeping beam | hovers at Jamie's side, sword charges 92 (76) frames, the danger zone (2/3 of the room) is lit on the floor | get under/behind him or past the far end of the lit floor |
| Volley + LIGHT ORB | 2x2 (3x3) slow shadow orbs, then a golden orb with a "land here" arrow sinks to hop height and glides along the floor | **stomp the light orb** (or hit it with any ability): it flies back and knocks him down |

**Punish:** knocked down he falls onto a central floor island (never under a ledge), dizzy, 180 (150) frames.

## Stage 3 "The True Demon" (HP 8 -> 0, two rounds of 4)
Transformation: white flash, the pits are sealed, **two hearts** drop (one at each wall), a colossus rises
(horned skull with crown gem, jaw, torso) with two separate hands (2 hp each); caption `THE TRUE DEMON`.
The head is scenery (harmless to touch); the hands and the attacks hurt.

| Attack | Telegraph | Dodge |
|---|---|---|
| Hand slam | fist rises over Jamie and tracks him (52 / 44 frames), floor shadow turns red and the fist shakes for 20 frames | step out of the red shadow |
| Hand sweep | fist moves to its wall and shudders, marching chevrons show the rake path (~76 frames) | jump the fist or stand beyond the end of the chevrons |
| Mouth laser | jaw opens, mouth charges 74 (60) frames, dotted line to the floor | stay out of the column; jump the two dark waves it sends along the floor |
| Doom rain | the whole floor gets pillar rings except two lanes marked by light columns and arrows; 72 (62) frames; a 2nd wave with other lanes | stand in a lit lane |

**Punishes:** after a slam (120 frames) or a sweep (96) the hand lies flat on the floor with stars: it is a
platform, stomp it (2 stomps or ability hits dazes it). A dazed hand flops next to the head as a step. With
**both** hands dazed the head slumps and the crown gem opens (arrow + stars, `CLIMB A HAND - STOMP THE CROWN GEM!`,
330 frames): climb a hand, jump, stomp the gem. 2 stomps (4 hp) end a round: he roars, the hands come back,
round 2 is faster. If the window closes early the round repeats.

**Defeat:** long staged sequence (about 6.5 s): convulsing explosions, light shafts break through the roof,
white-out, the skull shears into slabs and sinks, the hands burst, coins rain, `THE DOMINION IS FREE!`, warm light
keeps falling, then the goal bell appears (`spawnGoal()`), `bossMode`/`boss` are cleared.

## Abilities (`hitByPower(kind, dmg)` and `hit(kind)`)
* Velscour: any attack ability (fire, ice, yoyo, thunder, boomerang, bomb, hammer, drill, gale, shell, pound...)
  deals **1** only during a punish window (sword stuck / knocked down / crown gem exposed), then 36 frames of
  invulnerability; outside the windows it bounces off (`bump`). In stages 1-2 two ability hits end a window,
  like one stomp. Returns true only when damage was dealt.
* Hands: 1 per ability hit, only while the hand lies stunned on the floor (same window as the stomp).
* Light orb (stage 2): any ability hit reflects it.

## Cameo for other screens
`J.velscourCameo(ctx, x, y, t, scale = 1, opts)`: draws the animated Lord (idle breathing, cape and flame moving)
with his hem (feet) at (x, y); `t` is a frame counter. `opts`: `{ flip: true }` faces left, `{ wings: true }`
shows the wings, `{ pose: 'laugh' | 'cast' | 'raise' | 'kneel' | 'spread' | 'hurt' | 'downed' }`.
About 80 px tall at scale 1. Uses no canvases per call.

## Sprites (art_bosses4.js)
`vel_head_smirk|laugh|fury|hurt|dizzy`, `vel_body`, `vel_pauldron`, `vel_fist`, `vel_palm`, `vel_sword0..23`
(24 angles), `vel_throne` (64 x 104 prop), `dem_skull`, `dem_jaw`, `dem_horn`, `dem_claw`, `dem_flat`, `dem_fist`,
`dem_torso`. Palette `J.VEL_PAL`; the shape rasteriser is exported as `J.velPaint`; the puppet as `J.VelRig`.

## SFX used (unknown names are ignored)
growl, laugh, roar, roar2, warp, swish, charge, magic, fire, whoosh, tick, clank, pound, thud, boom, break,
crumble, thunder, shatter, laser, zap, splash, gust, kick, sparkle, sprout, secret, bosshit, bump.
