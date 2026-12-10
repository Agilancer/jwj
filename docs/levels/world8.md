# World 8: Velscour's Dominion (levels 36-40)

Code: `src/levels_w8.js`. Song family: `dominion` (levels), `velscour` (final boss, played by the boss).
Replays: `tools/replays/L<n>_*.txt` (run with `node tools/drive.js "<query>" <out> @tools/replays/<file>`;
the query is on each file's `# Run:` line).

## Level matrix

| # | Level | One-sentence idea | Hero prop | Debuting enemies (in order) | Returning enemies | Abilities offered | Blocks | Locks (secrets) | Structure | Bonus room | Rating |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 36 | Ashen Wastes | The ash storm blows in fronts: lean into headwinds, ride tailwinds and thermals. | `windzone` storm fronts (supporting: lava jets) | Rattlebones, Dread Knight | Imp, Magma Blob, Gusty | Mighty Hammer, Gale Horn | magnet, **bomb** (debut) | none | classic horizontal run with a thermal climb; a secret left of the start | vertical thermal coin shaft | 7 |
| 37 | Bonefield Bridge | The giant rib-bridge collapses behind you: keep your momentum. | `boostpad` (supporting: donuts, crumble ribs, falling bones) | Cinderdrip, Soulbound | Rattlebones | **ability fork**: Cloud Shoes (upper spine) or Surf Board (lava river) | slot, domino | none | **branching**: two routes between the bells | red-coin ring (ossuary) | 8 |
| 38 | Obsidian Labyrinth | Carry three keys through the black-glass maze, lamp by lamp, to three gates. | `key` + `lock` (supporting: lamps, teleporters, switch blocks) | Gloomhound, Hexmage | Soulbound | **item-block fork** at the start: Thunder Rod / Blink Charm / Shadow Cloak (two slots) | seer, frost | **pair super-secret**: glasswall (Blink) then conduit + gate (Thunder); lasergrid (Cloak) | **key / backtrack**: three gates, three keys | switch-block puzzle vault | 8 |
| 39 | Gauntlet of Echoes | Climb a mirror spire whose chambers each echo one earlier world. | the chamber medley (ropes, barrels, low gravity, swim, wind, balloon) | none (every enemy is an echo) | Shygeist, Lunabun, Chomper, Gusty, Juggler | Grapple Hook, Stone Skin | balloon, quake, pinata, heart | hookring (Grapple), plate + gate (Stone Skin) | **vertical**: a tower of chambers, a bell every two | p-switch coin rush | 9 |
| 40 | Throne of Velscour | Storm the Demon Lord's keep, the world's final exam, then face Velscour. | `firebar` / `pendulum` / `laser` halls | Hauntmail | Dread Knight, Hexmage, Soulbound, Rattlebones | Shadow Cloak; the red-carpet hall offers Hammer / Boomerang / Bomb (all hurt Velscour) | bridge, disco, clock, heart | lasergrid (Cloak), glasswall (Blink) | castle approach, red-carpet hall rest beat, arena | the Demon's treasury | 10 |

World 8 debuts no ability (critic notes): every level remixes abilities the player already knows.
The world's ability fork is in 37 (Cloud or Surf route). The world's pair super-secret is in 38: the
Reliquary needs **Blink Charm + Thunder Rod**, two locks in sequence, and both abilities come from the
three-block item fork at the start of the same level (the third block, Shadow Cloak, opens a different
secret, so the choice matters). 13 of the 14 hittable blocks appear (all but `liftblock`).

## Checks (run on the final file)

- `node tools/reach.js 36-40`, `--strict` and `--no-pickups`: all five COMPLETABLE. `--all-powers`:
  every level exits with no ability carried in. What `--no-pickups` reports as XX are only lock secrets
  (and the 38 Reliquary door) that need the level's own power-ups.
- reach.js caveat: `--all-powers` says Blink alone opens the 38 laser cache and the 38/40 gate and
  laser-grid secrets. In the game it does not: Blink never crosses a gate or a laser grid
  (`J.locks.blinkBlocked` and the solid-entity check in `abilities.js`). The checker is too generous
  there; the replays below show the intended ability.
- Every reach hint left has a replay (listed per level). Hints that the current checker models
  (teleporters, keys, switch blocks, ropes, barrels, most boost-pad jumps) were removed.
- Zero console errors in every drive run.

## 36 Ashen Wastes (276 x 17, ashen, par 240)

Central idea: wind fronts (`ashwind`, a `windzone` that also blows ash). Four steps: a tailwind (a
dry trench first, then lava), a headwind (spikes then lava), a thermal up onto the mesa, then
crosswinds that blow a different way over every gap of a lava lake. Set piece after bell 2: the
firestorm, a 37-tile tailwind over a lava lake while lava jets erupt in a wave that rolls ahead.

- Enemies: Rattlebones on safe ground first, then the Dread Knight's debut alone on the mesa (13 flat
  tiles); imp, magma blob, a Gusty at the end.
- Power-ups: Mighty Hammer (after bell 1), Gale Horn (by bell 2).
- Blocks: `magnetblock:10` after the first tailwind; the world's first `bombblock` beside a cracked
  pocket at the mesa's foot (bonk it, run, the blast opens the wall to gem 2; the Hammer works too).
- Gems: 1 in the burnt shrine left of the start, 2 in the cracked pocket, 3 at the top of the shaft.
- Secrets (4): the hollow left of the start (coins lead off screen), a hidden 1UP (the coin row skips
  a coin), the bomb pocket, the thermal shaft door on a ledge above bell 2.
- Bonus: a vertical thermal coin shaft (28 x 34).
- Custom props in this file: `lavajet` (a lava geyser), `ashwind`.
- Reach hints and replays: main [120,13 -> 126,4] (`L36_thermal`), main [205,13 -> 209,5]
  (`L36_bonus_thermal`), shaft [13,30 -> 8,5] (`L36_shaft`). Also `L36_bomb_pocket`.

## 37 Bonefield Bridge (284 x 17, bone, par 260)

Central idea: the bridge gives way under Jamie, so speed is safety. Crumbling ribs, sinking donut
rafts, boost pads that fling him over broken spans. Intro: a crumbling rib over a dry ditch (a miss
is a hop out). Develop: boost pads (first over a dry ditch). Twist: the fork. Set piece after bell 2:
the collapse, one long crumbling deck under a roof of ribs, falling shards, two full boost flings.

- Fork: the bone steps lead up to the giant's spine (Cloud Shoes block; donuts, a boost pad on the
  spine) or down under it to the lava river (Surf Board block; islands, crumble spans, a boost pad).
  The routes meet on the bone plateau at bell 2.
- Enemies: Cinderdrip debut alone under a low slab, Soulbound debut alone on flat ground, rattles,
  falling rib shards (`fallbone`, a bone-coloured icicle registered in this file).
- Blocks: `slotblock` on the plateau, a row of `domino:a` that ends in a heart.
- Gems: 1 on the fallen rib over the intro (hidden step), 2 on the river route, 3 at the top of the
  second fling of the collapse.
- Secrets (4): the hidden step to gem 1, the Cloud Shoes perch, the surfer's nook under the plateau,
  the hidden ossuary door at the end of the spine.
- Bonus: the ossuary (red-coin ring for a 1UP).
- Reach hints and replays: [40,13 -> 43,7] hidden step (`L37_gem1`), [171,13 -> 180,8] river boost to
  gem 2 (`L37_river`), [253,13 -> 259,9] the collapse's second fling to gem 3 (`L37_collapse`). Also
  `L37_boost_intro` and `L37_spine` (the upper route).

## 38 Obsidian Labyrinth (232 x 17, obsidian, dark, par 300)

Central idea: three gates, three keys, each key found a different way. Gate 1: a teleporter into a
sealed gallery inside the rock (key 1, Hexmage debut, gem 1). Gate 2: a red switch-block stair to
key 2 that also removes the red bridge over the lava (flip it back to cross). Gate 3 (twist): a
teleporter onto a ledge, a climb to a slot near the top of a wall for key 3, then down the far side.
Set piece after bell 2: the hall of hexes, stepping stones over lava with two Hexmages. Lamps stay lit
once touched and mark the way back.

- Item-block fork at the start: Thunder Rod, Blink Charm, Shadow Cloak (two slots; hold X or C on a
  pickup to choose the slot it replaces).
- **Pair super-secret, the Reliquary**: lock 1 is a `glasswall` beside the start (Blink only); behind
  it a door to the Reliquary, where lock 2 is a `conduit` on the floor (Thunder only) that holds a
  portcullis up for 10 s. Relic hall: heart-zone secret, 1UP chest, coin chest. Replay: `L38_reliquary`.
- Cloak secret: a `lasergrid` closes a relic cache at the gallery's east end (heart zone, 1UP chest).
  Replay: `L38_laser_cache`.
- Blocks: `seerblock:14` at the start (shows the hidden things), `frostblock` at bell 2.
- Gems: 1 in the gallery, 2 on the key-2 ledge, 3 in the switch vault.
- Secrets (4): the Reliquary door, the Reliquary's heart zone, the laser cache, the hidden vault door
  on the key-2 ledge.
- Bonus: the switch vault (the red stair takes Jamie up, but the red wall stays shut while it stands:
  flip it again from the landing).
- Reach hints: none (the checker models teleporters, keys, locks and switch blocks).
- Thunder no longer lights dark rooms: the lamps do all the lighting.

## 39 Gauntlet of Echoes (34 x 122 tower, echo, par 300)

Central idea: a tower of chambers, each an echo of an earlier world's trick at full difficulty, a bell
every two chambers, climbed from the bottom to the top. Chamber 1: two ropes over crystal spikes with
an island between (jungle). Chamber 2: a barrel-cannon chain over a spiked floor (bell 1 at the top).
Chamber 3: the moon room (`gravity: 0.55`, long floaty leaps over a void, copycat moon rabbits).
Chamber 4: the flooded vault (`swim: true`, dive under the dividing wall past chompers), bell 2 on
its exit. Set piece: the storm spire, everything at once: an updraft pins Jamie under a slab, a barrel
fires him up, a rope swings him across under a storm spirit's gusts, a balloon block lifts him to the
top ledges and gem 3, a juggler guards the goal.

- Power-ups: Grapple Hook (start), Stone Skin (on the moon-return ledge, before the flood door).
- Locks: a `hookring` beside the goal ledge swings Jamie up to a roofed shelf (Grapple; replay
  `L39_hookring`); a `plate` under the vault's entry ledge opens a grotto `gate` for good (a statue
  sinks onto it; replay `L39_plate`).
- Blocks: `quakeblock:2` in the moon room (flips the rabbits), `heartblock` before the flood,
  `balloonblock` (set piece), `pinatablock:6:1up` in the bonus room.
- Gems: 1 floating over the moon's second void, 2 on the vault floor, 3 on a ledge only the balloon
  ride reaches.
- Secrets (3): the hidden rush door at the end of a ledge in chamber 2, the hook-ring shelf, the
  vault grotto.
- Bonus: the coin rush (a p-switch turns a brick wall into coins for 10 s; a pinata block behind it).
- Reach hints and replays: main [10,59 -> 16,45] updraft (`L39_updraft`), main [9,34 -> 16,25] balloon
  ride that rises before it steers east (`L39_balloon`, which also takes gem 3 and wins the level),
  flood [31,7 -> 33,5] climbing out of the water (`L39_flood_exit`). Playtest of the lower tower
  (ropes, ledges, barrels, bell 1, moon door): `L39_lower_tower`.

## 40 Throne of Velscour (212 x 17, throne, indoor, par 320, boss level)

Central idea: the final exam. Four halls, each one of the world's hazards turned up, the elite guard
between them, then the red-carpet hall and the throne room.

1. Gatehouse: a Shadow Cloak block; a guard cell whose door is a laser grid (Cloak only, heart zone and
   coin chest; replay `L40_cell`); the Hauntmail's debut alone on open floor.
2. Hall of fire bars: one on the floor to hop, one hanging to run under, one more on the floor.
3. The axe bridge: stone piers over lava with two pendulum axes. A `bridgeblock:r:7` on the fourth pier
   unrolls planks to gem 1's ledge (reach hint [85,13 -> 90,6], replay `L40_bridge_gem`). Bell 1.
4. The guard hall: Dread Knight, Hauntmail, a Hexmage on a balcony; a `discoblock:5` makes them dance.
5. The laser gallery (twist): a low corridor on a dais with five ceiling lasers firing in turn; a
   `clockblock:8` before it slows them. The dais's face is false where a coin trail runs into it: the
   treasury door. Bell 2.
6. Set piece, the Dominion's gauntlet: a lava hall with three piers, an axe over the first, two fire
   bars over the gaps with gem 2 inside their reach, a soul gate at the end.
7. The red-carpet hall (rest beat): a `heartblock`, three item blocks with Hammer, Boomerang and Bomb
   (two slots: pick two; every one of them hurts Velscour, and any of them can send his stage-2 light
   orb back), torches, bell 3 right before the throne door `{ to: 'throne', door: 0 }`.

- Gem 3 and a heart zone: the carpet runs on past the door into a wall whose foot is false.
- Secrets (4): the glass pocket behind the start (Blink, carried in from 38), the laser cell, the
  treasury door, the room behind the false wall.
- Bonus: the Demon's treasury (coin-brick shelves to bonk and climb, a 1UP chest on a one-way shelf).
- Boss: `throne: J.BOSS_ARENAS.velscour ? J.BOSS_ARENAS.velscour() : tempArena()`. Checked in game: the
  arena loads, the title card and boss bar show, the fight starts.
- Whole approach driven start to throne door with the autopilot (invulnerable).

## Found while building (outside my files)

- `tools/reach.js --all-powers` lets Blink cross gates and laser grids; the game does not.
- The props2 `geyser` is water-coloured only (this file registers a `lavajet` for lava).
- There is no bone icicle (this file registers `fallbone` on the icicle's logic).
- `windzone` streaks are faint on the ashen palette (this file wraps it as `ashwind`).
- Crumble-tile debris is always ice-blue, whatever the theme; donut platforms are always pink.
- reach.js cannot climb out of a swim room onto a ledge flush with the surface (hint needed).
