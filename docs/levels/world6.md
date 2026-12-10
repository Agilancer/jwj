# World 6: Starfall Reach (levels 26-30)

Code: `src/levels_w6.js`. Song family: `space` (levels), `boss2`/`boss` (arena, from the boss file).

## Level matrix (planned before any tile was placed, updated after building)

| # | name | theme | one-sentence idea | hero prop | debuting enemies (in order) | returning older enemies | featured ability | gem gates | bonus room | structure | path rating |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 26 | Moonlit Dunes | moon | Low gravity turns every jump into a giant leap: learn the long arc, then learn to cut it short. | falling gantry girders (`plat:fall`) over the Great Crater | lunabun, ufo | golem, mole | **CLOUD debut**: safe forced use over a floored bowl, the Gulf Ferry set piece (the cloud drifts you under a rock arch), a cloud-only sky island | gem 1 off-screen left of the start; gem 2 cloud-only sky island over the Gulf; gem 3 bottom of the Moon Well | **vertical coin shaft** (Moon Well: drift down onto the gem pad over a spike bed) | horizontal athletic | 5 |
| 27 | Comet Canyon | comet | Meteors rain on blinking ground markers: read the markers and keep climbing. | updraft vents (`windzone` with upward push) | meteor, twinkle | icicle, penguin | the world's **ability fork** (GRAPPLE chimney vs CLOUD vent chimney) | gem 1 ice cave behind a fake wall; gem 2 on the grapple chimney's wall face; gem 3 red-coin grotto | **red-coin ring** ice grotto | **vertical** (climb out of the canyon) | 6 |
| 28 | Orbital Station | station | Flip the station's red/blue power (switch blocks) to make bridges and gates, and bring two keycards home. | ON/OFF switch blocks (`switch` + `sblock`) | bolto | ufo, saw, gearbot | **THUNDER debut** on the dark deck: bolt a high coin brick, bolt a robot row in a low tunnel, bolt a `!` vine block, and a `conduit` lock on the gem 2 closet | gem 1 laser-gated alcove; gem 2 conduit closet (thunder only); gem 3 vault | **p-switch coin rush** | **key / backtrack** hub with two wings and teleporter shortcuts home | 7 |
| 29 | Nebula Gardens | nebula | A teleporter network links floating garden islands: explore the network to find the way on. | teleporter pads (`tele`) | peeper | twinkle, lunabun, jelly | **BLINK debut**: a 1-thick closet, a 2-thick wall to the sky, a `glasswall` lock on gem 1, then the Crystal Curtains set piece | gem 1 glass-wall vault (blink only); gem 2 upper route perch; gem 3 teleporter maze | **mini-puzzle** (teleporter maze) | **branching** (upper walkway / lower pad chain) | 6.5 |
| 30 | Mothership Core | mothership | Final exam of the world: lasers, drones and antigrav beams inside the saucer, then Overseer Zorb-9. | antigrav lift beams (`beam`) + laser gates | blinx | bolto, ufo, twinkle, lunabun | exam (no debut): a Blink exam wall across the reactor; the boss-door block holds the Thunder Rod (its bolt hurts Zorb) | gem 1 alcove off the beam shaft; gem 2 laser vault over the corridor; gem 3 beam vault bonus | **beam vault** (antigrav coin climb) | short approach (155 tiles) + boss arena | 7.5 |

World rules used everywhere (from the critic notes): main rooms 180-300 tiles (the boss approach is
155), nothing the player needs in the top 3 rows, and each ability debut has a safe first use, then a
forced use on the critical path with its block right before it (plus a refill block), then a secret
that only that ability opens. Abilities that can be carried in cannot skip the debut's forced use:
ceilings, 3-thick walls, walls to the sky and to the bottom of the void (see "Known limits" for the
one exception, the open moon sky in level 26). Level 30 debuts no ability.

### New blocks across the world (2-4 per level)

| level | blocks |
|---|---|
| 26 | **magnetblock** debut (183,16: bonk it at the Gulf rim and the ferry coins fly to you), **frostblock** debut (219,17: freezes the lava tube's lunabun and mole into hop-stones) |
| 27 | frostblock (29,164: freezes the penguin on the ice), seerblock (12,127: its eye finds the ice cave's fake wall) |
| 28 | clockblock (115,17: slows the gallery lasers), heartblock (175,17: after the gallery) |
| 29 | seerblock (146,25: points at the hidden maze door), frostblock (196,25: freezes the rejoin lunabun and the jelly), slotblock (maze 19,13: the dead-end cell's gamble) |
| 30 | clockblock (49,21: slows the laser corridor), heartblock (141,21: antechamber), magnetblock (vault 19,21) |

liftblock is not used: only a ground pound, a stone drop or a drill dive starts it with Jamie on top,
and no World 6 ability does any of those (a bonk from below starts it with Jamie underneath).

### Lock props used

- `conduit:g:8` + `gate:g:3` (L28 dark deck): a Thunder bolt UP lights the conduit and opens the gem 2 closet for 8 s.
- `glasswall:3:2` (L29): only a blink passes; it seals gem 1's vault in the hill after the blink debut.
- Cloud has no lock prop: its "only this ability" secret in L26 is gem 2's sky island (leap + cloud + leap).

## Proof (tools/reach.js after the merge of the overhaul branch)

- `node tools/reach.js 26..30` and `--strict`: all COMPLETABLE, every gem, secret, checkpoint and door ok
  (L27 strict marks gem 1's fake wall XX, as expected for a fake wall).
- `--all-powers`: every exit is reachable with no ability carried in.
- Carried-in check (`--power X --no-pickups`): L29 and L30 only complete with blink (the crystal walls
  hold against jetpack, rocket, cloud, grapple and stone). L26: see Known limits.
- Remaining reachHints (each one has a replay):
  - L27 `[38,168,33,149]` the first updraft vent and `[30,113,30,65]` the cloud chimney's vents
    (windzones are not simulated). Replays: `tools/replays/L27_vent.txt`, `tools/replays/L27_cloud.txt`.
  - L28 vault `[8,15,18,15,'vault']`: through the brick wall while the p-switch runs (the p-switch is
    not simulated). Replay: `tools/replays/L28_vault.txt`.
- Every other former hint is now simulated and was removed; its replay stays as a playtest.

## Level 26: Moonlit Dunes (moon, gravity 0.45)

Rooms: `main` 300x28 (stand row 20), `well` 18x44 bonus. Par 240, 4 secrets.

Beats (x ranges):
- 0-26, off-screen left: a crashed lander on a mesa holds **gem 1** (6,9) and a secret zone (7,9). A
  trail of single coins leads left from the start (the start faces right).
- 27-64 intro: '@' at 30, a boulder for the first floaty jump, a floored shallow crater, a `b?b` 8 high
  (only a moon jump bonks it), a 7-high mesa with a Boomerang block. Coin arcs follow the moon arc.
- 65-118 develop: a lunabun alone on flat ground (77), the first lethal craters, a golem, a mole on a
  step, a lander perch in a crater, a second lunabun well short of the cloud blocks.
- 118-162 **Cloud Shoes debut**: two cloud blocks (one is the refill), then the Bowl, a floored crater
  too wide to leap with a far ledge 12 high: jump + cloud + jump. A miss lands in the bowl and steps
  lead back. A hidden 1UP (136,21) sits over a gap in the bowl's coin row.
- 164-186: checkpoint 1 (167), the Snatcher UFO alone over flat ground.
- 186-213 **set piece 1, the Gulf Ferry**: a 20-wide bottomless gulf with a rock arch hanging to the sky
  down to row 15. Hop out low, drop a cloud, let it drift you under the arch, leap off for the far rim.
  The cloud block (187,16) is right before it, with the magnet block. **Gem 2** (204,5) is on a sky
  island past the arch: leap + cloud + leap back from the far rim (cloud only).
- 210-252 twist, the lava tube: a spiked roof, so tapped hops over three pits; frost block (219,17).
- 254: checkpoint 2.
- 258-288 **set piece 2**: three collapsing gantry girders over the Great Crater under a spiked truss
  (tapped hops only). The Moon Well door is on a ledge deep in the crater (a coin column marks it).
- 287-300: a lunabun on the bell knoll, goal at 296.

Bonus, the Moon Well: a vertical coin shaft. Drift down through the coin columns and steer onto the
rock pad holding **gem 3** (8,41) over a spike bed. It comes out at main x 289.

Enemies: lunabun (debut 77), ufo (debut 181), golem, mole. Power-ups: Boomerang, Cloud Shoes (x3),
hidden 1UP. Secrets: the lander, the bowl's hidden 1UP, the sky island, the Moon Well door.
Playtest replays: `L26_bowl.txt` (the Bowl), `L26_gulf.txt` (the ferry, passing under the arch on the
cloud), `L26_gem2.txt` (the sky island).

## Level 27: Comet Canyon (comet, gravity 0.6), vertical

Rooms: `main` 56x172 (climb from stand row 168 to the rim at 14), `grotto` 40x18 bonus. Par 260, 3 secrets.

Beats (by storey, stand row):
- S1 168, canyon floor: '@' at 4, a hidden 1UP (9,164) over a gap in the first coin row, the first
  meteor alone (its marker blinks on flat floor), an ice patch with a penguin and a frost block, then the
  first updraft vent (x 37-42) up past slab 1.
- S2 149: ledges to the left opening, with a meteor on the ledge you need.
- S3 131: the twinkle pair alone on a wide floor. A seer block (12,127) shows the fake wall at the right
  where the floor's coin line runs into the rock: the ice cave holds **gem 1** (51,131) and a secret zone.
- S4 113, the hub: checkpoint 1 (15) and the **ability fork**: the Grapple Hook block (left) or the Cloud
  Shoes block (right), with a 3-thick wall between the two chimneys.
  - Left, grapple: one-way lips 13-14 rows apart (a jump is 7.9): jump, hook up, reel in. **Gem 2**
    (20,92) is on a ledge on the wall's face inside a coin ring.
  - Right, cloud: each vent tops out 5 rows under the next ledge: cloud at the top, then jump on.
- S7 65: checkpoint 2 (22). The red-coin grotto door is hidden at 9 under a lone coin column.
- S8-S9, **set piece, the Starfall Stair**: eight zigzag ledges up to the rim, a meteor aimed at the end
  of each landing (its marker blinks while you stand on the ledge below).
- Rim 14: goal at 52.

Bonus, the red-coin grotto: an ice cave; the ring by the door lights 8 red coins for a 1UP. **Gem 3** (35,6).

Enemies: meteor (debut), twinkle (debut), penguin, icicle. Power-ups: Grapple Hook, Cloud Shoes (the
fork), hidden 1UP, the red-ring 1UP. Secrets: the hidden 1UP, the ice cave's fake wall, the grotto door.
Replays: `L27_vent.txt` and `L27_cloud.txt` (back the two hints), `L27_grapple.txt` (playtest).

## Level 28: Orbital Station (station), key / backtrack

Rooms: `main` 204x24 (stand row 20), `upper` (Solar Array, key A) 92x20, `lower` (the dark deck, key B)
96x20, `vault` 40x18 bonus. Par 320, 3 secrets.

Beats:
- 2-30, dock: '@' at 5, the first switch drops the yellow gate.
- 30-72, corridor: a Bolt-O alone (50). **Gem 1** (66,11) is in an alcove up two steps behind a laser
  gate. The vault door is hidden at 38 (a lone coin over it).
- 72-110, the hub: checkpoint 1 (75), a signpost, the mezzanine door to the Solar Array (88,13), the dark
  deck door (97), and the two-keycard gate (3-thick hull to the ceiling).
- 112: checkpoint 2, and a clock block (115,17) that slows the gallery lasers.
- 118-171, **set piece, the Reactor Gallery**: islands over the core shaft, a switch over each; each bonk
  swaps which bridge is solid while lasers fire across.
- 172-204, the shuttle bay: a heart block, a Snatcher UFO, a secret hidden 1UP (191,16) in the gap of a
  brick pair (bonk the gap, as with every `b?b`), goal at 198.

Solar Array (key A): a red switch drops a gate; two blue switches swap two bridges (the second drops
the first behind you), a saw over a one-way ledge, a Bolt-O, the keycard, and a teleporter back to the door.

The dark deck (key B), a dark room, **Thunder Rod debut**:
1. Safe first use: the Thunder block by the door (16,12); bolt UP at a coin brick (11,8) too high to bonk.
2. Forced: a row of three gearbots in a tunnel 2 rows high, too low to jump them (a bolt hits 2).
3. Forced: a `!` vine block set in the wall at the tunnel's end (50,16); only a bolt reaches it, and its
   vine climbs the slot to the upper walkway.
4. The lock: a conduit in the walkway ceiling (36,3) opens the gate over the closet with **gem 2**
   (27,5) for 8 s.
Then a Bolt-O, a gearbot, the keycard and a teleporter back to the door.

Bonus, the vault: a p-switch coin rush. For 9 s the brick wall and the brick field are coins; **gem 3**
(32,10) is on the far ledge.

Enemies: bolto (debut 50), gearbot, saw, ufo. Power-ups: Thunder Rod, the `!` vine, the p-switch, the
hidden 1UP. Secrets: the vault door, the conduit closet, the brick-gap 1UP.
Replays: `L28_vault.txt` (backs the vault hint), and playtests `L28_gallery.txt`, `L28_bridges.txt`,
`L28_vine.txt`, `L28_gem2.txt` (the conduit opens the closet).

## Level 29: Nebula Gardens (nebula, gravity 0.7), branching

Rooms: `main` 250x36 (stand row 29, upper walkway stand 17), `maze` 38x22 bonus. Par 300, 3 secrets.

Beats:
- 0-37, start: '@' at 4, a signpost, the first pad (21). The gap is 13 wide (a jump is 10), so pad `a`
  is the way on. A hidden 1UP (15,25) sits over a gap in the start's coin row.
- 38-60: the peeper debut alone on a wide flat island (it creeps only while you face it).
- 67-112, **Blink Charm debut**:
  1. Safe first use: a coin closet with 1-thick walls (a hop clears it; a blink goes in and out).
  2. Forced: a 2-thick crystal wall to the sky (90), with the refill block (86,25) right before it.
  3. The lock: a `glasswall` seals the vault in the hill holding **gem 1** (103,29) and a secret zone.
  Checkpoint 1 (106,22) on the hill top.
- Fork after the hill:
  - Upper walkway: a lunabun, the twinkle rope, a peeper floating over the jump you must face,
    **gem 2** (167,11) on a perch, a heart block.
  - Lower islands: pad `b` over a 15-wide gap, a seer block and a peeper, a jelly bobbing in a gap,
    the hidden maze door (167, under a lone coin column), pad `c`, a frost block.
- 200-213, rejoin: a lunabun, checkpoint 2 (206), the blink refill block (209,25).
- 214-249, **set piece, the Crystal Curtains**: three 2-thick crystal curtains hanging from the sky to
  just over the island height across the void; blink through each (a jump into one drops you).
  Goal at 245.

Bonus, the Teleporter Maze: six sealed cells (3-thick walls, so no blinking) linked by pads. Pad `b`
leads to a dead end with a slot block; the chain a -> c -> d -> e zigzags to the gem cell (**gem 3**,
30,7), which has the way out.

Enemies: peeper (debut), twinkle, lunabun, jelly. Power-ups: Blink Charm (x3: debut, refill, rejoin
refill), heart, hidden 1UP, slot block. Secrets: the hidden 1UP, the glass-wall vault, the maze door.
Playtest replays: `L29_pads.txt`, `L29_blink.txt`, `L29_curtains.txt`, `L29_maze.txt`.

## Level 30: Mothership Core (mothership), boss

Rooms: `main` 162x30 (stand row 25, catwalks stand 9), `vault` 22x44 bonus, `arena` =
`J.BOSS_ARENAS.zorb ? J.BOSS_ARENAS.zorb() : tempArena()`. Par 300, 3 secrets.

Beats:
- 2-21, airlock: '@' at 4, a Blink Charm block (10,21) (the exam kit), a signpost, a hidden 1UP (18,21)
  over a gap in a coin row.
- 22-46, **blinx debut**: first over a floored ditch (safe: stand in its ring and it swaps you across),
  then over a lethal 6-wide gap (a jump makes it too).
- 47-76, laser corridor: ceiling lasers on a beat, a clock block (49,21) to slow them. **Gem 2**: a short
  beam (66) lifts you through a hole in the corridor ceiling into a vault in the hull where a laser
  guards the gem (59,17). Checkpoint 1 (75) at the foot of the beam shaft.
- 77-80, the beam shaft (79) up to the catwalks. **Gem 1** (74,7) is in an alcove off the shaft (step
  left off the top of the beam onto its lip) with a secret zone.
- 81-140, the reactor, catwalks over a bottomless core: the twinkle rope, a Snatcher UFO over the
  gap, then the **exam wall**, 2-thick crystal from the ceiling to the bottom of the core, with the Blink
  refill block (111,6) right before it; then a lunabun and a Bolt-O.
- 141-156, the antechamber: a heart block, a signpost, **checkpoint 2 (149) right before the door**, the
  **Thunder Rod block (152,21)** (its bolt pops Zorb's nodes, drones and orbs), the boss door (155).
- Past the door, a coin trail leads to a hidden door (159): the beam vault.

Bonus, the beam vault: an antigrav coin climb, two beams up through coin columns, **gem 3** (4,10) on
top, a magnet block.

Enemies: blinx (debut), bolto, ufo, twinkle, lunabun. Power-ups: Blink Charm (x2), Thunder Rod, hidden
1UP. Secrets: the hidden 1UP, the gem 1 alcove, the vault door.
Playtest replays: `L30_beams.txt` (both beams, gems 2 and 1, then onto catwalk 1), `L30_exam.txt`
(blinking the exam wall), `L30_boss.txt` (a bolt UP turns off one of Zorb's nodes).

## Known limits

- Level 26: the moon sky is open, so a Rocket, Jetpack or Grapple carried in from another world can skip
  the Bowl and the Gulf Ferry (`--power rocket --no-pickups` completes). With no ability, Blink or Stone
  the level stops at the Bowl without the Cloud Shoes. Closing the sky over the gulf would also block the
  ferry's leap off the cloud, so the open sky stays.
- reach.js treats `!` vine blocks as already grown and hints as unconditional, so levels 27 and 28
  complete in `--no-pickups` runs. In the game the L27 chimneys need the hub's Grapple or Cloud block
  and the L28 vine needs the Thunder Rod; the replays show both.
