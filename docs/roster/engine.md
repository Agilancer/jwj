# Engine roster: room flags and the reach checker

Code: `src/world.js` (classes `AutoScroll` and `Rise`, wired in `Level.roomFlags()`), demo rooms in
`src/main.js` (`?demo=`), checker in `tools/reach.js`.

## Reference list

| what | spec |
|---|---|
| auto-scrolling room | `m.room({ autoscroll: { speed: 0.55, dir: 'right', start: 0, stop: 59, hold: 60 } })` |
| rising liquid room | `m.room({ rise: { liquid: 'lava', speed: 0.3, from: 47, to: 9, delay: 150, pauses: [[29, 240]], gap: 6 } })` |
| demo: scrolling run | `index.html?demo=autoscroll` (`&speed=0.8`, `&theme=castle`) |
| demo: rising screen | `index.html?demo=autoscroll&dir=up` |
| demo: rising lava | `index.html?demo=rise` (`&liquid=water`, `&speed=0.5`, `&theme=...`) |
| demo slot | the demo replaces level 40 unless `&level=N` is given |
| checker | `node tools/reach.js [N or N-M] [--power a[,b]] [--all-powers] [--no-pickups] [--strict] [--no-geyser] [--breakable] [--map] [--time]` |

Both flags are opt-in: a room without them plays exactly as before.

## `autoscroll` (room def)

| key | default | meaning |
|---|---|---|
| `speed` | 0.5 | px per frame. Jamie runs at 2.35, so 0.4-0.8 feels brisk without being a chase. |
| `dir` | `'right'` | `'right'` or `'up'`. |
| `start` | 0 / bottom row | `right`: column where the view's left edge starts. `up`: row whose bottom the view's bottom edge starts at. |
| `stop` | last column / 0 | `right`: the scroll ends when the view's right edge reaches this column. `up`: when the view's top edge reaches this row. |
| `hold` | 60 | frames the screen waits before moving when Jamie starts or respawns inside the section. |

Behaviour
- The section starts when the camera reaches `start` (walking in from the left, or from below). If
  Jamie starts or respawns inside it (a checkpoint in the section), the frame is placed on him and
  waits `hold` frames: the scroll restarts at that checkpoint.
- `right`: the left edge pushes Jamie. Pinned between it and a wall or a solid block he is crushed
  (`die('crush')`, with a shake). He cannot run out of the right edge either (Jamie's own
  `lockX` clamp, so blink respects it too).
- `up`: the top edge is a ceiling. Dropping out of the bottom edge is a fall (`die('pit')`).
- After `stop` the camera follows Jamie normally again. Leaving the room and coming back restarts
  the section (the scroll is rebuilt on every room entry; nothing persists).

Gotchas
- Every wall needs a way over it that Jamie can reach before the edge arrives. At 0.55 px/frame a
  screen (426 px) takes about 13 s.
- Doors inside the section work; the scroll does not move while Jamie is in a door.
- reach.js treats autoscroll rooms as normal rooms: it does not check timing.

Sample room (60 x 17, factory)
```js
const m = new J.RoomBuilder(60);
m.ground(0, 59); m.pit(10, 13); m.pit(35, 39);
m.set(3, 13, '@');
m.fill(23, 8, 24, 13, 'X'); m.str(20, 11, 'XX');   // climb it before the edge pins you to it
m.fill(27, 14, 33, 14, '<'); m.e(31, 13, 'cpflag'); // a backward conveyor, then a checkpoint
m.fill(41, 0, 46, 11, 'X');                         // a low tunnel
m.set(57, 13, 'E');
const room = m.room({ autoscroll: { speed: 0.55, dir: 'right', start: 0, stop: 59 } });
```

## `rise` (room def)

| key | default | meaning |
|---|---|---|
| `liquid` | room/theme liquid | any `LIQ` palette name (`lava`, `water`, `acid`, `swamp`, `choco`...). Sets `def.liquid`. |
| `speed` | 0.3 | px per frame the surface climbs (0.3 = a tile every ~53 frames). |
| `from` | bottom row | row the surface starts on. |
| `to` | 0 | row it stops on (the final line). |
| `delay` | 60 | frames before it starts moving (the screen shakes when it does). |
| `pauses` | none | `[[row, frames], ...]`: it stops for `frames` when the surface reaches `row`. |
| `gap` | 6 | after a respawn at a checkpoint in this room the flood restarts `gap` rows below the checkpoint (or at `from` if that is higher). |

Behaviour
- The surface rises smoothly. Every row it passes is flooded with real liquid tiles (empty, vine,
  chain, one-way and liquid tiles flood; solid ones stay), so swimming, surfing, splashes and enemies
  work as in any pool. The band between the drawn surface and the flooded rows is drawn with the
  same crest, glint and (for lava) glow.
- Lethal liquids (lava, acid, or any liquid in a room without `swim`) kill when Jamie's feet go 2 px
  under the drawn surface. A surfer (`surf`) rides it.
- Water-like liquids (water, sea, swamp, choco, soda, ink, coolant, mirror, mercury) set
  `def.swim = true` unless the room says otherwise: Jamie swims as the water climbs. The room is
  tinted below the surface.
- When a lethal surface is within 96 px under the view, the bottom of the screen pulses as a warning.
- Death resets the flood (the level is rebuilt). Room changes do not: the flood keeps its height
  while Jamie is in another room, and holds still there.

Gotchas
- Leave the route at least a second ahead of the flood: reach.js warns when the route it finds
  idles more than about 60 frames below `to` (waiting for a moving platform, a lift, a geyser, an
  aiming barrel or a bubble).
- A `pauses` row is a good place for a checkpoint or a breather; put the checkpoint above it.

Sample room (26 x 50 castle shaft)
```js
const m = new J.RoomBuilder(26, 50);
m.fill(0, 0, 1, 49, '#'); m.fill(24, 0, 25, 49, '#'); m.fill(0, 47, 25, 49, '#'); m.fill(0, 0, 25, 1, '#');
m.set(5, 46, '@');
for (const [x, y, w, ch] of [[14, 44, 6, '#'], [6, 40, 6, '-'], [14, 36, 5, '-'], [7, 32, 5, '#'], [14, 28, 8, '#'],
  [7, 24, 5, '-'], [11, 20, 4, '-'], [17, 16, 5, '#'], [11, 12, 5, '-'], [14, 8, 7, '#']]) m.fill(x, y, x + w - 1, y, ch);
m.e(17, 27, 'cpflag'); m.set(17, 7, 'E');
const room = m.room({ rise: { liquid: 'lava', speed: 0.32, from: 47, to: 9, delay: 150, pauses: [[29, 240]] } });
```

## tools/reach.js

The checker runs a BFS over the places Jamie can stand, climb, swim, cling (gecko) or ride (cloud),
simulating every jump frame by frame with the player's real constants. Defaults: what it prints is
what it always printed (`ok  GOAL @ main x,y`, `ok  door main x,y -> room`, the `COMPLETABLE` /
`BLOCKED` line), plus `secret` lines for `+` secret zones and `!!` warnings for rising rooms.
About 0.3-0.5 s per level.

Flags
- `N` or `N-M`: only those levels.
- `--power a[,b]`: carry one or two abilities in (older first, as the HUD slots). Any ability name
  is accepted; abilities with no movement effect and no lock to open change nothing.
- `--all-powers`: for each level a bare run (no ability at all, no power-ups) names the marks
  that need one, and every simulated ability carried in alone (plus `cloak`, `thunder`, `gale`,
  `buddy`, `boomerang` when one of the level's locks takes it) shows which open them
  (`needs rocket|gecko`, and `(a power-up in the level gives it)` when the level's own power-ups
  reach it). Ends with the exit check: every level must be finishable with no ability carried in
  (its own power-ups allowed). Slow (2-4 s per level).
- `--no-pickups`: ignore abilities found in the level (`!`/hidden blocks with an ability, `$`,
  `item:<ability>`, `chest:<ability>`). Pickups are on by default; Jamie may always skip one.
- `--strict`, `--no-geyser`, `--breakable`, `--map`: unchanged. `--time` prints the run time.
- Unknown spawn kinds are named once on stderr and ignored. Kinds are read from the sources
  (`J.registerEnemy`, `J.registerSpawn`, props2 `reg(...)`, enemy tables), so new ones need no edit.

Props it models (no reachHints needed): `rope` (grab anywhere on its swing, releases at all swing
phases and grips), `barrel` (all directions of `aim`, chains), `bumper` (bounced in flight),
`note` (5.0 / 8.1 bounce), `spring`, `bounce`, `geyser`, `devil`, `fan`, `beam` (column lifts),
`boostpad` (jumps at 4.7 from the pad and up to 30 frames past it), `plat`, `donut`, `lift`
(land at the top, ride down), `scale`, `swingplat`, `tplat` (`wait`: land at the start), `seesaw`,
`bubblespawner`, `thud`, `cannon`, `crate`/`tnt`/`cartstop` (solid), `firebar`/`spikeball` hubs
(solid, not a floor), `switch`/`sblock` (bump or land on a switch; per colour), `key`/`lock`,
`tele` pairs, `lowg`, ride-on swimmers `turtle`/`ducky`/`shellback` (a floor along their water),
checkpoints/`cpflag`, `gem:n`, `goal`, `secretzone`.
Not simulated (named once, need reachHints): `gravzone`, `windzone`, `minecart`, `crusher`
(its launch), vertical `shellback:v`, `sentinel`, and switches toggled by projectiles.

Abilities it simulates (always a little more cautious than the game):
- air: `rocket` (one -5.7 air jump), `jetpack` (release, then hold: the real thrust and fuel),
  `umbrella` (1.1 glide, fan lift 3.2), `cloud` (stand on a cloud, once per air time),
  `dash` (13 frames at 5.2, gravity off; breaks cracked walls), `drill` (air drill 13 frames, ground
  drill 20), `blink` (up to 64 px through walls 2 tiles thick), `grapple` (45 degrees or straight up,
  124 px, reel, fling or hang and jump), `gecko` (wall slide 1.3, wall jump -5.8 / 2.8 away).
  Each ability is pressed at three moments of each jump (early, apex, falling), two in a row at most.
- ground/body: `pogo` (7.4 bounce, spikes bounce 6.5), `tiny` (6x11, jump 5.0, gravity 0.68, no
  vines), `surf` (liquid surfaces are floors, 4 px low), `seed` (a 5-tile beanstalk at the feet).
- breaking (bricks `b`, cracked `x`, coin bricks `c` as the game allows): `hardhat` (head-bump
  bricks, pound down), `bomb` (blasts around the feet and 2 tiles ahead), `drill`/`hammer` (wall
  faces ahead), `dash` (cracked), `stone`/`drill` dive (down). Whole runs of breakable tiles open
  as the ability is repeated. An opened tile becomes a one-way floor (passable, and still a floor
  for a player who chose not to break it).

Blocks (`src/blocks.js`): all 14 are solid 16x16 tiles Jamie can stand on. A block is hit by a
head bonk from 2-5 tiles below, a pound from on top (`hardhat`, `stone`, `drill`) or a side hit from
the next tile (`hammer`, `dash`, `drill`, `bomb`, `thunder`, `boomerang`).
- `bridgeblock`: once hit (the next BFS pass), `r`/`l` lays a one-way walkway of `len` tiles along
  the block's top row, stopping at the first solid tile; `u` grows a ladder `len` tiles up over the
  block through empty tiles. It is then there for the whole run (the game's 7 s is not timed).
- `bombblock`: once hit, the block is gone and the 3x3 around it opens bricks and cracked tiles,
  chaining to bomb blocks next to it.
- `balloonblock`: from each tile it can be bumped from, the ride is flown frame by frame (4 s,
  steering left, right or not at all, ceilings push down) with a JUMP release every 20 frames and
  the drop at the end.
- `liftblock`: a pound while standing on it rides it up `tiles` (to the first ceiling).
- `frostblock` is solid only (named once: its ice-cube stepping stones need reachHints). Clock,
  slot, quake, magnet, heart, seer, pinata, domino and disco blocks are solid and change no route.

Ability locks (`src/locks.js`): each is shut (solid, or a hazard Jamie can't stand in) until its
ability is in hand, carried in or picked up in the level.
- `bigrock` (drill bores it, sideways or diving), `bombwall` (bomb), `peg` (hammer): solid, opened
  like bricks by that ability.
- `glasswall`: solid; `blink` crosses glass of any thickness within its 64 px.
- `lasergrid`: a solid, unstandable column; open while `cloak` is held.
- `current`: a surface and liquid rows with no swimming; `surf` rides its surface.
- `soil`: `seed` from up to 3 tiles away grows a 10-tile stalk on it.
- `hookring`: the grapple takes the nearest ring in reach (124 px, above, ahead, in sight) instead
  of a tile; the swing is pumped from a dead hang for 10 s with a JUMP release at every new point
  of the arc (the game's release speeds).
- `gate:id`: `u`/`d` gates are solid until an opener with the same id in the room has its ability
  in hand (`conduit` thunder, `pinwheel` gale, `plate` stone, `birdslot` buddy, `cornerswitch`
  boomerang); where it is is not checked. A `lift` gate is a platform that, opened, carries Jamie
  up `h` tiles. A gate with no opener stays shut (named once).
- `conduit` is solid; the other openers are not. Lock abilities picked up in a level count only
  when a lock there takes them.

Rising rooms: the route the BFS finds to the room's goal or exit door sums its idle time below
`to` (moving platform: half its swing cycle; lift: its range; tplat/swingplat/scale/turtle: 90;
geyser and bubbles: half their period; aiming barrel: 96; auto barrel: 16; rope: 40) and prints
`!!  rise <room>: the route idles ~N frames below row <to>` above 60.

reachHints stay supported: `[x0, y0, x1, y1(, 'room')]` = standing near x0,y0 reaches x1,y1; a
target inside a solid tile resolves to the first free spot above it.
