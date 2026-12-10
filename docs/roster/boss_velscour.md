# Final boss: THE DEMON LORD VELSCOUR (src/boss4.js, src/art_bosses4.js)

| | |
|---|---|
| Boss kind | `velscour` (place with `m.e(x, y, 'boss:velscour')`) |
| Arena | `J.BOSS_ARENAS.velscour()` returns the room def (30 x 16, theme `throne`, music `boss`, `bossGoal: [26, 13]`) |
| Name / sub | `THE DEMON LORD VELSCOUR` / `RULER OF THE DOMINION` |
| HP | 18 in all (stages 18..13 / 12..7 / 6..0; the bar has 18 pips). A stomp deals 2, an ability hit 1, a returned light orb 2. |
| Song | `velscour` if `J.audio.SONGS.velscour` exists, else `boss`. After the fight the level's own song plays again. |
| Length | about 1.7 min with perfect punishes, 2.5-3 min for a normal player; each stage is a checkpoint |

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

## Intro, checkpoints and retries
Jamie enters; Velscour is a black shape on his throne with burning eyes. He rises, the cape unfurls, he laughs,
the title card shows (200 frames). Then the fight starts.
* Reaching the arena and every stage change write `level.checkpoint = { room, x, y, velStage }` (Jamie respawns at
  the arena door). A retry (`new J.Level(i, { checkpoint })` from main.js) finds `velStage`, skips the intro and
  resumes at that stage with that stage's full hit points: stage 2 starts with the floor already in lava and the
  wings out, stage 3 with the colossus risen. A one-second sting plays instead of the intro: caption
  `HE RISES AGAIN`, burst of hellfire, laugh (stage 3: the colossus heaves up and roars).

## Stage 1 "The Lord" (HP 18 -> 12; enraged at 14: shorter waits, extra waves)
| Attack | Telegraph | Dodge |
|---|---|---|
| Shadow-orb fans | flies to the far side, palm charges (64 frames), sound `charge` | 5 then 4 slow orbs (a 3rd fan when enraged) aimed at Jamie: slip through the gaps |
| Teleport slashes (3, enraged 4) | ember flickering afterimage 54 px beside Jamie + dotted floor line of the blade's reach, 36 (27) frames | jump the low slash (24 px tall) or leave the dotted line |
| Plunge (ends every slash combo) | afterimage high above Jamie + dotted drop line, 42 (34) frames | step aside; enraged: two dark-flame waves roll out along the floor, jump them |
| Dark-flame pillars | rune rings + red light columns on the floor, 54 frames, every 76 px; 3 (4) waves, each shifted 38 px | stand between rings, shift with each wave |
| Summon | magic circles at both sides | 2 `imp`s (only when none are alive) |

**Punish:** after the plunge his sword is stuck in the floor, dizzy stars, 156 (126) frames. One stomp (2) or two
ability hits ends the window. (`HIS BLADE IS STUCK - STOMP!` only appears after two windows closed unused; the
same rule holds for every hint in the fight.)

## Stage 2 "The Wings" (HP 12 -> 6; enraged at 10)
Transformation: kneels, gathers shadow, white flash, wings burst out, caption `THE WINGS OF RUIN`.
A **heart** drops at the wall on Jamie's side. The marked floor panels crack and glow, then fall into lava
(touching lava costs a heart and throws Jamie back up). The throne sinks. The pits' heat glow is a cached,
Bayer-dithered falloff (one canvas per pit width), drawn additively.

| Attack | Telegraph | Dodge |
|---|---|---|
| Dives (2, enraged 3) | hovers high tracking Jamie, floor marker locks (white/red + dotted path) 26 frames before the dive starts | move off the locked marker; a short slash on landing |
| Meteor rain (6, enraged 8) | target ring + slanted path dots on the floor 58 frames before each impact | leave the rings; the last one aims at Jamie |
| Sweeping beam | hovers at Jamie's side, sword charges 92 (76) frames, the danger zone (2/3 of the room) is lit on the floor | get under/behind him or past the far end of the lit floor |
| Volley + LIGHT ORB | 2x2 (3x3) slow shadow orbs, then a golden orb with a "land here" arrow sinks to hop height and glides along the floor | **stomp the light orb** (or hit it with any ability): it flies back, deals 2 and knocks him down. Enraged, he bats the first return back once (slash pose): send it back again |

**Punish:** the light orb is the stage's only way to hurt him (the stage-1 stomp punish is not reused). Struck by
his own orb he falls onto a floor island and lies dizzy for 72 (60) frames, harmless; three returns end the stage.

## Stage 3 "The True Demon" (HP 6 -> 0, a round of 4 then a round of 2)
Transformation: white flash, the pits are sealed, **two hearts** drop (one at each wall), a colossus rises
(horned skull with crown gem, jaw, torso) with two hands (2 hp each) on live-drawn arms that run from the torso's
shoulders (`J.DEM_SHOULDER`) to each hand's wrist cuff (`DemonHand.wrist()`); caption `THE TRUE DEMON`.
The head is scenery (harmless to touch); the hands and the attacks hurt.

| Attack | Telegraph | Dodge |
|---|---|---|
| Hand slam | fist rises over Jamie and tracks him (52 / 44 frames), then the floor shadow turns red and the fist shakes for 24 frames before it drops | step out of the red shadow |
| Hand sweep | fist moves to its wall and shudders, marching chevrons show the rake path (~76 frames) | jump the fist or stand beyond the end of the chevrons |
| Mouth laser | jaw opens, mouth charges 74 (60) frames, dotted line to the floor | stay out of the column; jump the two dark waves it sends along the floor |
| Doom rain | the whole floor gets pillar rings except two lanes marked by light columns and arrows; 72 (62) frames; a 2nd wave with other lanes | stand in a lit lane |

**Punishes:** after a slam (120 frames) or a sweep (96) the hand lies flat on the floor with stars: it is a
platform, stomp it (2 stomps or ability hits dazes it). A dazed hand flops next to the head as a step. With
**both** hands dazed the head slumps and the crown gem opens (arrow + stars, `CLIMB A HAND - STOMP THE CROWN GEM!`,
330 frames): climb a hand, jump, stomp the gem. 2 stomps (4 hp) end round 1: he roars, the hands come back,
round 2 is faster and ends the fight (2 hp). If the window closes early the round repeats.

**Defeat:** long staged sequence (about 6.5 s): convulsing `blast`s (J.fx explosions, white pops, crown / chunk
debris), slow motion + shockwave + rays at the white-out, light shafts break through the roof,
white-out, the skull shears into slabs and sinks, the hands burst, coins rain, `THE DOMINION IS FREE!`, warm light
keeps falling, then the goal bell appears (`spawnGoal()`), `bossMode`/`boss` are cleared.

## Abilities (`hitByPower(kind, dmg)` and `hit(kind)`)
* Velscour: any attack ability (fire, ice, yoyo, thunder, boomerang, bomb, hammer, drill, gale, shell, pound...)
  deals **1** only during a punish window (sword stuck / crown gem exposed), then 36 frames of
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
`dem_torso`. Palette `J.VEL_PAL` (black / crimson / gold: ash-dark skin, blackened steel, blood-red horn ridges,
gold trim, ember glows, obsidian throne; `x` is the shared #2a1631 outline used by the true form's hands and
torso). Ember cracks use the chars P/Q/R; draw with `{ variant: 'velEmb' + ((t >> 3) % 3) }` and the light runs
along them (torso, hands). The shape rasteriser is exported as `J.velPaint` (now with `edge` rims and `ember`
cracks); the puppet as `J.VelRig`.
* Head: ash-dark skin cut into brow / cheekbone / jaw planes, a heavy brow (shaped per expression) over 2x3 ember
  eyes, thick ridged horns sweeping back (`horn()` helper), gold circlet.
* True form: hands and torso have the #2a1631 outline, an ember backlight rim and a gold top light; the torso has
  trapezius / deltoid / pectoral planes and pulsing ember cracks.

## SFX used (unknown names are ignored)
growl, laugh, roar, roar2, warp, swish, charge, magic, fire, whoosh, tick, clank, pound, thud, boom, break,
crumble, thunder, shatter, laser, zap, splash, gust, kick, sparkle, sprout, secret, bosshit, bump.
