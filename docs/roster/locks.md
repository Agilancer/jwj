# Ability locks roster (src/locks.js, art in src/art_locks.js)

Each of the 15 new abilities has one lock that **only that ability** opens. Place a lock with
`m.e(tx, ty, 'kind:arg:arg')`. Args are optional, left to right; an empty or bad arg takes the
default. Sizes are in tiles (16 px).

**Tall locks stand on the floor.** For `bigrock`, `bombwall`, `glasswall`, `lasergrid` and `gate`
the spawn tile is the **bottom-left** cell; they rise `h` tiles from it (`w` goes right).
Everything else sits in its spawn tile.

**What every lock does**
- It shows the glyph of the ability it wants: on a round badge (rock, wall, gate, pinwheel,
  conduit), on a sign stake (soil), or in a hint bubble that fades in when Jamie is near.
  Once a lock has been opened or used, it stops hinting.
- With the wrong thing it says **nope**: a fizz sound, a shake, a grey puff and a red cross on
  its badge or bubble. "Wrong things" are other abilities, fireballs, yo-yos (they come back),
  boomerangs (they turn back), a dash or Mega into its side, a ground pound, a head bonk.
- With the right ability it plays its own unlock animation plus a shared jingle and a burst of
  rays and stars (and 500 points for the one-time locks).

**Gates.** `plate`, `conduit`, `pinwheel`, `birdslot` and `cornerswitch` open every
`gate:<id>` with the same id in the room (default id `a`). A gate's badge shows its opener's
glyph. Its lamp is red when shut, green when open, and blinks amber in the last 2 seconds of a
timed opening. A closing gate never closes on Jamie. Gate state is per room and resets on respawn.

## Spec strings

| spec | ability | footprint | behaviour | placement tips |
|---|---|---|---|---|
| `hookring` | Grapple Hook | ring hangs in its tile | The grapple aims for the nearest ring in reach (124 px) that is above Jamie, in front of him or near-vertical, and in plain sight. On a ring he **swings**: LEFT/RIGHT pump, JUMP lets go with the swing's speed, DOWN or the grapple button drops. | Put rings in open air 3-6 tiles above the jump-off point, over pits or liquid. Chain rings about 5-6 tiles apart. Keep the line from Jamie's hand to the ring free of solid tiles. |
| `soil` | Seed Pouch | 16x6 patch at the floor of its tile, sign stake on the left | A seed landing on it grows a **10-tile** beanstalk that never withers and does not count toward the two-stalk limit. Seeds still plant normal 5-tile stalks anywhere else. | Put it on solid floor with at least 10 empty tiles above (the stalk stops at the first solid tile). Good for climbs of 6-10 tiles. |
| `bigrock:<w=3>:<h=3>` | Drill Mitts | w x h tiles (USED tiles, so physics treat it as a wall) | Volcanic hard rock. Only the drill bores it, cell by cell, sideways and in dives. When a full row or column is gone it counts as opened (jingle + 500). Hammer, bombs, dash and pound all say nope. | Make it at least 3 thick so nothing else gets around it. In a corridor, make the rock the corridor's full height; a 2-tile-high bore is enough for Jamie. |
| `peg` | Mighty Hammer | solid 12x16 post | One hammer blow (or its ground wave) drives the peg flush with the floor. | Pegs are 1 tile tall, so put them (one, or a row of them) in a 2-tile-high corridor, where Jamie can't jump over them. |
| `bombwall:<h=3>:<w=1>` | Bomb Bag | h x w tiles (USED tiles) | Heavy wall with a glowing crack. Only a bomb blast opens it (the cells burst away from the blast). Dash, hard hat, hammer, drill and Mega say nope. | Floor to ceiling. Bombs thud and drop at walls, so a bomb thrown at the wall lands next to it. |
| `conduit:<id>:<seconds=10>` | Thunder Rod | solid 16x16 node | A bolt that reaches it lights it (the bolt stops on it) and opens gate `id` for `seconds`. Zapping it again refreshes the time. It ticks while lit. | Within 7 tiles of where Jamie stands, at his hand height (about 1 tile above the floor), or straight above him. Make the timed run to the gate short (10 s is about 25 tiles of running). |
| `pinwheel:<id>:<seconds=6>` | Gale Horn | 16x34: pinwheel on a post | A gust spins it up and opens gate `id` while it whirls (each new gust resets the time). | Within the gust's reach (about 6 tiles in front of Jamie). Good with `gate:<id>:<h>:lift` for a timed lift. |
| `plate:<id>` | Stone Skin | 16x5 platform at the floor of its tile | Plain Jamie is too light: it clacks, dips and springs back (nope). A statue on it presses it **for good** and opens gate `id`. | Put it on the floor where Jamie can stand and turn to stone (DOWN+B), or under a drop so the falling statue lands on it. |
| `birdslot:<id>` | Buddy Bird | 16x18 birdhouse on a wall bracket | When the bird is near (Jamie within about 10 tiles), it posts a coin: the one it carries, or one from Jamie's purse. Opens gate `id` for good. With an empty purse the slot says nope. Jamie touching it says nope. | Put it where Jamie can't reach it on foot, such as high on a wall or behind bars. Make sure a few coins come before it. |
| `cornerswitch:<id>` | Boomerang | 14x15 bullseye on a stand | Only a boomerang flips it (to green, for good) and opens gate `id`. Shots, yo-yos and bolts say nope. | Use the boomerang's loop: thrown level, it flies about 6 tiles out (rising 1.5 tiles), curls up on the far side and comes back about 3 tiles higher. Tested layout, with Jamie standing on floor row F at column X: a 1-tile-thick ledge at row F-2 from X+2 to X+4, and the switch on top of it at (X+3, F-3). The boomerang goes under the ledge, curls up past its end and hits the switch from behind. Keep solid things (gates too) out of the loop: nothing in rows F to F-3 between X+5 and X+6. |
| `glasswall:<h=3>:<w=1>` | Blink Charm | solid h x w tiles | Unbreakable crystal. Blink crosses it however thick it is (within the 4-tile reach), with ripples and a chime. Everything else bounces off: bolts stop on it, shots pop, and dash, Mega and pound say nope. | Floor to ceiling. Leave a free landing spot (Jamie's size) within 4 tiles on the far side. |
| `lasergrid:<h=3>` | Shadow Cloak | 12 px wide beams, h tiles high | Three red beams between a ceiling cap and a floor console. Cloaked, Jamie walks through (the beams part). Anyone else is zapped: Jamie is hurt and thrown back, and foes take a thunder hit. | Floor to ceiling in a corridor. The cloak lasts 90 frames (about 7 tiles of running), so keep the grid within about 3 tiles of where he can cloak. |
| `current:<w=12>:<dir r|l=r>:<depth=2>` | Surf Board | w x depth tiles of liquid, from the spawn tile down | Turns the strip into fast-flowing liquid. Surfing against it is slow (about 1 px/frame); stopping lets it carry Jamie back. Swimmers are swept away. It is deadly like any liquid outside swim rooms. | The spawn tile is the liquid's surface row. Point `dir` back toward the start so only surfing makes headway. Use the room's normal liquid type. Make it 12+ tiles long with a ceiling about 3 tiles above the surface so nothing can fly or cloud over it. |
| `gate:<id>:<h=3>:<mode u|d|lift>:<w=3>` | (opened by the locks above) | `u`/`d`: solid 1 x h tiles; `lift`: a w-tile platform | `u` (default) slides up into its housing. `d` sinks into the floor. `lift` is a platform that rises h tiles on a scissor column while open and sinks when the time runs out. | Put `u` and `d` gates in a doorway with a ceiling: the housing overlaps the tile above. Ids are per room; one opener can open several gates. |

## Notes for code

- `J.locks.hit(L, box, kind, src)` is how an ability strikes locks (every lock overlapping the
  box answers; it returns true if one accepted). Helpers: `bore`, `boltEnd`, `ringFor`,
  `soilAt`, `slotFor`, `blinked`, `open(L, room, id, frames)`, `isOpen(L, room, id)`,
  `classes`.
- Locks have `isLock = true`, `need = '<ability key>'` and, for switch-type locks, `gateId`.
- The tile-backed locks (`bigrock`, `bombwall`) write `USED` tiles into the room. `current`
  writes liquid tiles.
- Sounds come from the locks' own little synth (`J.locks.S`), so the SFX table needs no entries.
