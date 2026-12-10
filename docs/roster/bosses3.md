# Bosses, set 3: Overseer Zorb-9 and Captain Krakenbeard

Code: `src/boss3.js`. Sprites: `src/art_bosses3.js`.

Both arenas are registered at the top of `boss3.js`, before anything else, and need only
`J.RoomBuilder`. Load `boss3.js` before any level file that calls them (see "Load order").

Both bosses have 6 hp and three phases (hp 6-5, 4-3, 2-1).

## Shared rules

- **Phase checkpoints.** The boss sets `level.checkpoint = { room, x, y, boss, phase, done }` when
  its intro starts and again at each phase change. A retry puts Jamie at the arena door, and the
  boss resumes at that phase with a short intro (no intro card wait, no long rise). The checkpoint
  is cleared when the level is started fresh. If Jamie dies after the win, the retry spawns the
  bell straight away.
- **Hints.** Text hints show only after Jamie has missed the same opening twice, and each shows
  once. Phase-change lines ("CRITICAL FAILURE!", "THE DECK IS SPLIT!", "A STORM IS BREWING!") are
  flavour text, not hints.
- **Telegraphs.** Every committed attack locks its aim at least 24 frames before it can land.
- **Abilities.** `hitByPower(kind, dmg, src)` deals 1 damage (whatever `dmg` is) only during that
  boss's opening, then gives 60 frames of invulnerability. It returns `true` only if damage was
  dealt. `hit(kind, src)` sends every non-stomp kind through it.

## OVERSEER ZORB-9: "MIND OF THE MOTHERSHIP"

- Spec: `boss:zorb`. Arena: `J.BOSS_ARENAS.zorb()`, 32x16, theme `mothership` (falls back to
  `factory`), `gravity: 0.6`, `bossGoal: [27, 13]`, door at (2, 13).
- Extra spawn: `zorbnode` (shield node). The arena places two of them; if they are missing, the
  boss spawns its own.
- The punish in each phase is to destroy his shield (P1, P2), or to send his own shots back at him (P3).

| Phase | Attacks (dodge) | Opening |
|---|---|---|
| 1, saucer (hp 6-5) | **Tractor beam**: 50 f cone and floor ring, then the beam lifts Jamie toward the emitter and zaps him there (walk out of the beam, which drifts slowly). **Sweeping laser**: parks to one side; red stripes and a dashed charge line mark the half it will sweep for 62 f (stand on his other side or under a ledge, which casts a shadow). **Drone swarm**: 3 drones hover, blink red 32 f with a locked target cross, then dive (step off the cross). A landed drone is dazed and can be stomped or used as a step. | Stomp both **shield nodes** (they are props on the ledges). The shield pops, the saucer sinks and opens its dome for 5 s: stomp the **brain**. |
| 2, damaged saucer (hp 4-3) | Faster tractor, a **double laser** (second half straight after the first), and **dives** by his orbiting drones (each locks its target 32 f ahead). | The shield now comes from 4 **orbiting drones**. Stomp all of them, then stomp the exposed brain. |
| 3, brain walker (hp 2-1) | **Homing orbs**: 44 f charge, then 3 (4 at 1 hp) slow orbs. **Eye-bolts**: low/high/low beams at fixed heights with a 36 f dashed aim line (jump the low ones, stay down for the high one). **Leap**: 40 f crouch with a landing shadow, then shockwaves both ways (jump them). At 1 hp: orbs then bolts as a combo. | Stomp an **orb**, or hit it with any power, and it turns green and flies back into his brain (1 damage). Stomping the brain itself only zaps Jamie back up. |

Transitions: the nodes overload and blow up and the saucer cracks (P1 to P2). At P2 to P3 the
saucer careens round the room, nose-dives and bursts, and the brain stands up on four legs.

Defeat: he swells and sparks, the pod blows apart, and the brain zips round the room like a
deflating balloon until it pops. Coins drop, then `spawnGoal()`.

Abilities that hurt him:
- Any ability touching the **open brain** during the P1/P2 stall.
- Any ability that hits a **node** switches it off, so it counts as a stomp on the node.
- Any ability that hits a **drone** destroys it.
- In P3, any ability that hits an **orb** reflects it back at him.

Immunities: the brain while the dome is closed, the saucer hull, and the walker brain to direct
hits (only reflected orbs hurt it). Any projectile power before the door is enough. The fight can
also be won with stomps alone.

## CAPTAIN KRAKENBEARD: "TERROR OF THE SEVEN SEAS"

- Spec: `boss:kraken`. Arena: `J.BOSS_ARENAS.kraken()`, 34x16, theme `lair` (falls back to
  `beach`), `liquid: 'sea'`, `bossGoal: [28, 11]`, door at (2, 11), deck surface at row 12, and
  two one-way yardarms at row 8. The boss draws the sky, sea, ship, rigging and deck over the theme
  tiles. He also spawns the props the fight needs: three deck cannons with plungers (x = 152, 272
  and 392 px) and, from P2, two floating planks.
- The punish uses an arena prop. **Stomp a cannon's plunger** (or hit it with any power). After a
  12 f fuse the ship's cannon fires up over the rail. It only connects while he **rears up to
  lunge**, and only if his head is over that cannon. He targets Jamie's x, so wait by a cannon.
  The touch-holes flicker fast while he rears. A hit cancels the lunge and he reels back.
- After every attack he lunges, so an opening comes round about every 5 s. If the lunge is not
  punished, his head crashes onto the deck where the shadow was. Lunge tell: 84/74/66 f. The aim
  locks 26 f before he can land, and he is harmless while he shakes it off.

| Phase | Attacks (dodge) |
|---|---|
| 1 (hp 6-5) | **Tentacle slam**: a tentacle rears behind the rail and a dark band with red stripes marks its whole length for 56 f (get out of the band). It then lies stuck on the deck for a while as a ramp you can run up. **Sweep**: a tentacle rears at the screen edge it will come from, with a dashed line and chevrons at hip height for 48 f, then whips across the whole deck low (jump). **Anchor**: swung overhead while a reticle tracks Jamie, then locked 14 f before the throw (34 f flight). It bites into the deck, then is dragged along the deck toward where Jamie dodged (jump it). |
| 2 (hp 4-3) | The middle of the deck is split (the middle cannon sinks). Falling in the gap costs a heart and throws Jamie back onto the deck. **Double slams**. **Barrel bombs**: they land away from Jamie and roll slowly at him with lit fuses (blink 50 f before they blow). Stomp one to kick it away; walking into one sets it off. **Cannon volley**: tentacles raise two cannons, and red target rings with growing shadows mark every 64 px around Jamie about 60 f before the balls land (stand between the rings). Plus slam, sweep and anchor. |
| 3 (hp 2-1) | A storm with rain and lightning flashes. **Ink**: he puffs up for 40 f, then splats ink over the half of the screen Jamie is not on for about 3 s. All telegraphs draw above the ink, and the ink does no damage. **Double volleys** (the second fills the gaps of the first), **double sweeps** from both sides, double slams, barrels, anchors. |

Transitions: he slams the middle of the deck twice and it splits into a gap with floating planks
(P1 to P2). If Jamie is standing in the middle he is thrown clear and takes no damage. Then he
rises and calls up the storm (P2 to P3).

Defeat: KO eyes and his hat flies off and lands on the deck in a burst of coins. A tentacle waves
a white flag ("I GIVE UP!"), he sinks with bubbles, the storm clears, then `spawnGoal()`.

Abilities that hurt him:
- Any power that hits a **cannon plunger** fires that cannon, so any projectile power works.
- A power touching his **reared-up head** during the lunge tell deals 1 damage.

Immunities: the head at every other time, and the tentacles. A barrel blast only makes a stuck
tentacle let go.

## Load order and other notes

- `index.html` loads `levels_w6.js` and `levels_w7.js` before `boss3.js`. A level file that calls
  `J.BOSS_ARENAS.zorb()` or `.kraken()` at load time needs `boss3.js` (or at least its arena
  block) to load first. `tools/reach.js` does not load boss files at all. `boss3.js` is safe to
  load without the game: it registers the arenas and stops.
- The Zorb arena sets `gravity: 0.6`, and `player.js` must read `room.def.gravity`. The fight
  also works at normal gravity.
- New sound names used (they are silent until audio adds them): `zap`, `boom`, `swish`,
  `splash`, `warp`, `charge`, `laser`, `bubble`, `clank`, `whoosh`, `growl`, `laugh`, `tick`,
  `buzz`, `squeak`, `shatter`, `magic`, `roar2`, `thunder`, `chain`, `click`.
