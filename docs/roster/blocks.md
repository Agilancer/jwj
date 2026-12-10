# Blocks roster (src/blocks.js, art in src/art_blocks.js)

Fourteen "lucky-block" style blocks. Place them with `m.e(tx, ty, 'kind:arg:arg')`. Args are optional
and read left to right. An empty or bad arg takes the default.

**General rules**
- Every block is a **solid 16x16 entity** that fills its spawn tile. Jamie stands on it, and walking
  enemies use it like ground. Jamie triggers a block from **below with a head bonk**. A bonk also
  knocks enemies and coins resting on top, the same way bricks do.
- These also count as a hit. A **ground pound** from above (Hard Hat, Mega, stone, dive). A side
  touch while dashing, Mega or drilling. A **hammer** swing. Jamie's **shots** (fireball, ice shard,
  yo-yo and so on, which glance off). **Blasts and explosions** (bombs, TNT, Boom). **Lightning**.
  A **kicked shell**. Abilities can therefore trigger blocks that Jamie can't reach.
- Each block has an idle animation that shows what it does, a bump animation, hit-stop, shake,
  particles and its own synth sound. A block that has been used drops to a dim brown **spent**
  look. Hitting a spent or busy block gives a dull "thunk".
- The timed effects (clock, magnet, seer, disco) add a **HUD chip** at the top centre. The chip
  shows an icon and a time bar, and it blinks in the last 2 s. These effects follow Jamie through
  doors into other rooms.
- Everything resets on respawn, because the level is rebuilt.
- Prize args (`pinatablock`, `domino`) take any item key: `1up`, `heart`, `muffin`, `soda`,
  `shield`, `magnet`, `watch`, any ability (`flame`, `hammer`...), or `ability`/`random` for a
  random ability. A plain number such as `8` gives that many loose coins.

## The blocks

| spec | does | use | gotchas |
|---|---|---|---|
| `clockblock:<secs=8>` | Slows every enemy, enemy shot and moving hazard to about 40% for `secs` s. Hazards are fire bars, spike balls, pendulums, swing and track platforms, lasers and crushers. The screen gets a blue wash, a clock-bezel frame with a ticking lit mark, and a stopwatch tick. The music slows down, then winds up with "TIME RUNS" at the end. One use. | Before a fast fire-bar gauntlet, a crowded enemy run or a laser-timing section. | Slows the platforms Jamie rides as well. Bosses are slowed too, which makes them easier. |
| `slotblock` | A bonk spins the reel, which stops on: **5 coins** (jackpot), **heart**, **1UP**, **random ability**, or **skull** (a dud). A skull is 2 of the 7 faces. One use. | A gamble before a hard section. Rows of 2 or 3 for a casino feel. | A prize can be a skull. Don't hide a needed item in it. |
| `quakeblock:<charges=3>` | Each hit sends a shockwave along the floor. It **flips every grounded enemy on screen** onto its back for 4 s: harmless, and touching it kills it. The block shrinks with each charge and the last one crumbles. Charges are 1 to 3. | Clearing a crowded floor. Arenas with waves of walkers. | Fliers and bosses are not affected. Flipped enemies recover with a hop. |
| `frostblock` | **Freezes every enemy on screen** into ice cubes for 6 s. Bosses and ice-proof enemies are not frozen. It also shatters enemy shots in view. The ice cubes are solid, so Jamie can stand on them. One use. | **Puzzle piece:** freeze enemies to use as stepping stones up to a ledge. Also a breather in a tough room. | The cubes thaw after 6 s, so keep the route that depends on them short. |
| `magnetblock:<secs=12>` | Pulls every coin in view to Jamie for `secs` s, shown by a ring pulse. | Coin trails over pits, or coin rain in hard-to-reach spots. | Only works on coins in view. Lead Jamie past them. |
| `heartblock` | Restores 1 heart, which flies to Jamie. Its beat gets faster the more he is hurt (heard when near). At full health it says "FULL!" and **stays unused**, so he can come back later. | Before a boss, or after a hard section. | Visible from a distance, so it also works as a landmark. |
| `bridgeblock:<r\|l\|u=r>:<len=6>` | `r`/`l`: unrolls `len` tiles of plank bridge sideways, starting at the block's top. `u`: grows a **ladder** `len` tiles up above it. It holds for about 7 s, blinks for the last 2 s, then crumbles back and can be used again. | **Puzzle piece:** pit crossings and reaching a high ledge. A timed race across a gap. | The bridge stops at the first solid tile. A `u` ladder grows over the block. Leave headroom. |
| `balloonblock` | A bunch of 3 balloons grabs Jamie, who floats up for about 4 s and steers left and right. JUMP lets go, and a hit pops them. The balloons pop one by one at the end, and he drifts down. It can be used again after about 2 s. | Reaching coins or secrets high up, or going over a wall. **Set piece:** a balloon ride up a shaft. | It won't start under a low ceiling (dud). A full ride climbs about 9 tiles. Ceilings stop it and bump tiles. |
| `bombblock` | Lights a **2 s fuse** that beeps faster and faster, then explodes. The 3x3 blast breaks bricks and cracked walls, hurts enemies, smashes crates, sets off TNT and **chains to other bomb blocks**. Jamie is hurt if he is within about 1.7 tiles. | **Secret finder:** opening cracked walls or brick seals. Chain reactions across a row of bricks. | A pound also lights it, and Jamie lands right on it. Tell players to RUN. |
| `seerblock:<secs=12>` | An eye. While closed, it peeks now and then toward the nearest secret. When hit, it opens for `secs` s and shows **glowing outlines** around hidden `?` blocks, fake walls, cracked walls, secret doors and secret zones on screen. The open eye follows the nearest one. One use. | **Secret finder:** put it at the start of a room full of secrets, or as a reward for a harder route. | Only marks secrets in view. Jamie still has to find out how to open each one. |
| `pinatablock:<hits=5>:<prize=1up>` | Hangs on a string from the ceiling, up to 10 tiles above. It wobbles and looks more battered with each hit, and every hit drops coins. The last hit bursts it in confetti and gives `prize`. | Reward rooms and party set pieces. Try `pinatablock:5:ability`. | Hits from abilities count too, so a Hard Hat pound quickly breaks it. |
| `domino:<group=a>[:<prize>]` | Hitting any domino topples **every domino of the same group in the room**, one every 6 frames outward from the one hit. Each one pops a coin and plays a rising note. The last one to fall plays a fanfare (+1000). A domino with `prize` gives it when it falls, so put the prize on the far end. | **Set piece:** long runs over pits or up steps (they can be at any height). Several groups `a`, `b`... in one room. | Toppled dominoes stay solid (the face-down "back"). Group names are per room. |
| `liftblock:<tiles=4>` | Rises `tiles` tiles on jets, **carrying anything on top**: Jamie, enemies, items. It hovers for 3 s, beeping before it leaves, then glides back down. It waits if Jamie is under it, and stops under a ceiling. Solid all the time. | **Puzzle piece:** Jamie rides it by ground-pounding while standing on it, or by having a shell or shot hit it. Bonk it to lift an enemy or an item out of reach. | A bonk from below can't carry Jamie, because he is underneath. Plan Hard Hat or shell access for riding routes. |
| `discoblock:<secs=5>` | **Every enemy on screen stops and dances** for `secs` s. Walkers sway and hop to the beat, and fliers bob in place. They still **hurt on side contact and can be stomped**. A mirror ball drops in, coloured beams sweep the screen, notes pop, and a stinger plays with a kick-drum beat. It ends with a record scratch. One use. | Getting past a crowd. Comedy before a boss door. | It is not freezing, so touching enemies still hurts. |

## Placement tips

- **Secret finders:** `seerblock` (shows secrets), `bombblock` (opens cracked walls and bricks),
  `balloonblock` and `bridgeblock:u` (reach secret ledges high up). A seer block in plain view at
  the start of a room tells the player that the room has secrets.
- **Puzzle pieces:** `frostblock` (enemy stepping stones), `bridgeblock` (timed crossings),
  `liftblock` (pound to ride, or lift an enemy or a key item), `bombblock` chains,
  `quakeblock:1` (one shot to clear a floor, so use it at the right time).
- **Set pieces:** `domino` runs (long rows over a pit, the prize at the far end),
  `pinatablock` reward rooms, a `discoblock` "party" room, `balloonblock` rides up a tall shaft.
- **Breathers:** `clockblock` before fast hazards, `heartblock` before bosses, `slotblock` and
  `magnetblock` as fun bonuses.
- Put blocks with the usual lucky-block clearance: 3 tiles above the floor, so Jamie can bonk
  them from a standing jump.
- The timed effects only act on what is **on screen** when they are triggered (disco, frost,
  quake) or while they run (clock, magnet, seer). Put the block where the enemies or coins are
  already in view.

## Hooks in shared files

- `level.slowFoes` (frames). When it is above 0, the entity loop in `src/world.js` skips 2 of
  every 5 updates for enemies, enemy shots and entities marked `slowable`. It works the same way
  as the Slow-Mo Watch's `level.slowmo`. Blocks.js marks the props2 hazard classes `slowable`.
- `?spawny=<dy>` (src/main.js) moves `?spawn=` entities `dy` tiles down (negative is up), to test
  blocks in the air: `?level=1&spawn=clockblock,frostblock&gap=3&spawny=-3`.
- The `J.blocks` export holds the classes and `flipFoe(level, enemy, frames)`.
