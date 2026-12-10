# Props roster (src/props2.js, art in src/art_props2.js)

Place with `m.e(tx, ty, 'kind:arg:arg')`. Args are optional, left to right; an empty or bad
arg takes the default. Sizes are in tiles (16 px) unless stated. "Spawn tile" = (tx, ty).

**General rules**
- Each **room can use at most 46 different spec strings** (the RoomBuilder legend pool). Spec
  strings that are exactly the same share one slot. Busy rooms run out quickly.
- Props that take control of Jamie (rope, barrel, cart, teleporter, gravity zone) put him in the
  `cutscene` state. They let go as soon as something else changes his state (a hit, death, the
  goal). Everything is rebuilt on respawn.
- Theme-aware art: rope style (rope/vine/chain), plank style (wood/metal/tech/candy), fire-bar
  colour (fire/ice/spark/slime) and checkpoint-flag colour all follow `room.theme`.
- Props play their own synth sounds, so the SFX table does not need new entries.

## Movement

| spec | footprint | behaviour | use | gotchas |
|---|---|---|---|---|
| `rope:<len=5>:<swingDeg=50>:<phaseDeg=0>:<style>` | hangs from the top edge of the spawn tile, `len` tiles long | Always swinging. Jamie grabs it in the air when he touches it anywhere below the top 20 px. Up/Down climbs. JUMP lets go and throws him along the swing, keeping the momentum for a moment. A rope can't be re-grabbed for 45 frames after letting go. `style` = rope, vine or chain (default from theme). | Swing across pits. Chain two ropes with opposite phases (`:0` and `:180`). | Keep the bottom of the rope no more than about 3 tiles above the ledge Jamie jumps from. Ropes about 8 tiles apart chain reliably with `len` 6. |
| `barrel:<dir=0>:<mode=hold>:<dist=6>:<sweepTo>` | 20x20 px centred on the tile | Jamie gets in by touching it. `dir` is 0-7 clockwise from up, or u/ur/r/dr/d/dl/l/ul. Modes: `hold` waits for JUMP; `auto` fires after 16 frames; `aim` turns 45 degrees every 24 frames (a full circle, or back and forth between `dir` and `sweepTo`) and fires on JUMP. Flight is a straight line, about 6.8 px/frame, with no gravity, for `dist` tiles. It stops at a wall or when another barrel catches him. | Barrel chains across a gap or up a shaft. | Order and spacing set the chain. Another barrel catches him only if its centre is within 9 px of his flight line. |
| `bumper:<power=6.2>` | 20x20 px, round | Bounces Jamie away from its centre. Touching it from the ground always sends him upward. | Pinball rooms, wall-free climbs. | Has an 8-frame cooldown. Horizontal speed above a run is kept for a moment. |
| `note` | solid 16x16 | Landing on it bounces him: -5.0 normally, -8.1 if JUMP is held or buffered. A chain of note blocks plays a rising scale. Hitting it from below bumps enemies on top. | Musical stairs, high-bounce secrets. | A held-JUMP bounce reaches about 5 tiles. Plan the ceilings. |
| `boostpad:<r|l>:<speed10ths=47>` | 16x5 px floor strip | Stepping on it on the ground holds vx at 4.7 (about twice run speed) for 34 frames, in the air too. Steering back, a wall or a hit ends it early. | Run-ups for long jumps. | After the 34 frames, his normal air control brings him back to run speed. |
| `tele:<id>[:auto]` | 16x5 px pad on the floor of the spawn tile | Two pads with the same `id` (in the same room) are linked. Standing on one and pressing UP warps to the other (a 24-frame fade). With `auto`, standing on it is enough. A pad can't send Jamie back for 24 frames after he arrives on it. An `auto` pad also waits until he steps off. | Shortcuts, one-way secrets (make the return pad unreachable). | Exactly 2 pads per id. Ids are per room. |
| `windzone:<w=8>:<h=5>:<dx10ths=10>:<dy10ths=0>` | w x h tiles from the spawn tile | Pushes Jamie by dx/10 px per frame, also on the ground, and adds a vertical force. A strong upward `dy` (-15 or less) lifts him off the ground. It also pushes small walking enemies sideways. Shown as streaks. | Headwinds, updraft shafts (`dy` = -20). | Running speed is 2.35. A dx of 12 or more stops a run against it. |
| `gravzone:<w=6>:<h=6>` | w x h tiles | Inside, gravity is flipped: Jamie walks on ceilings, JUMP pushes "down", and he is drawn upside down. Leaving the zone restores normal play. Hanging spikes (`v`) hurt him in there. The camera centres on him. | Ceiling-walk puzzles, flipped corridors. | Needs a solid ceiling inside the zone, or he falls up and out of it. Leaving through the top edge counts as a pit only if he goes 48 px above the room. |
| `lowg:<w=8>:<h=6>:<percent=55>` | w x h tiles | Gravity is `percent`% inside (10-100) and fall speed is capped at 3.2. | Floaty jump sections, moon rooms. | 55% gives about 1.8x jump height. |
| `beam:<h=6>:<speed=2.6>` | 20 px wide, h tiles up from the spawn tile's floor | Lifts Jamie upward at `speed` and centres him in the beam when there is no input. DOWN sinks. | Vertical shafts without ladders. | Nothing stops him at the top except a ceiling or the top of the beam. |
| `minecart:<r|l>:<speed10ths=34>` | 20x12 px sitting on the floor | Jamie gets in by landing in it. It rolls at 3.4 px/frame. JUMP hops (gaps of up to about 4 tiles). UP bails out. It rams enemies. A wall or `cartstop` wrecks it and throws Jamie up and forward. An empty cart respawns after 150 frames. | Rail sprints with gaps and enemies. | Needs flat floor. Any solid tile in front is a crash. |
| `cartstop[:l]` | solid 16x16 | A buffer stop. Flinches when a cart hits it. Faces left by default (for a cart rolling right). `:l` faces right. | End of every cart line. | Solid for Jamie too, so he can hop it. |

## Platforms

| spec | footprint | behaviour | use | gotchas |
|---|---|---|---|---|
| `donut:<w=1>` | w x 0.5 tiles, top of the spawn tile | After 36 frames of standing on it, it shakes and then falls. Stepping off early lets it recover. It comes back 4 s after it has fallen away. | Keep-moving bridges. | One-way platform. Enemies do not trigger it. |
| `lift:<range=4>:<w=3>` | w tiles, centred on the spawn tile | Sinks 1 px/frame while ridden, down to `range` tiles, and rises back at 0.7 px/frame when empty. | Weighted descents. | |
| `scale:<gap=5>:<range=3>:<w=2>` | two pans; pan A on the spawn tile, pan B `gap` tiles to the right | Standing on one pan lowers it and raises the other by up to `range`. Empty pans drift back level. Pulleys are drawn above. | Seesaw-like pit crossings. | The pulley beam is drawn `range`+2 tiles above the pans. Leave headroom. |
| `seesaw:<w=6>:<maxDeg=24>` | plank w tiles wide, pivot at the centre of the spawn tile; a post is drawn down to the floor | Tips toward Jamie's weight and levels out when he leaves. The surface follows the slope under him. | Physical tilt puzzles, reaching a high end. | Only Jamie is tracked, so keep enemies off it. The ends drop `w*8*sin(max)` px, so leave that much clearance below. |
| `swingplat:<len=5>:<deg=45>:<speedMul=1>:<w=3>:<phaseDeg=0>` | hangs `len` tiles below the spawn tile | A pendulum platform. The rider is carried with no lag. | Swinging pit crossings. | |
| `tplat:<path=r4>:<w=3>:<speed=1>[:wait]` | w tiles, top at the spawn tile | Follows a path of moves such as `r6d2l6u2` (tiles). A closed path loops, an open one ping-pongs. `wait` holds it still until first ridden (shows `!`). The rail is drawn. | Track rides. | Once started it never stops. |
| `bubblespawner:<period=150>:<rise=8>:<speed=0.7>:<phase=0>` | 16 px vent on the floor | Releases a ridable bubble every `period` frames, which rises `rise` tiles. A bubble pops on solid tiles, at its limit, or after about 170 frames of riding (it blinks first). | Liquid crossings, vertical climbs. | Only spawns within 220 px of the screen. |
| `sblock:<color>:<on|off>` | 16x16 | Solid when its colour's state matches. `off` blocks are the inverse. It never closes on Jamie: it waits until he is clear. | Switch puzzles. | Colours: red/blue/green/yellow. State is per room. |

## Switches, keys, collectables

| spec | footprint | behaviour | use | gotchas |
|---|---|---|---|---|
| `switch:<color=red>` | solid 16x16 | Toggles its colour's state in the room. Hit it from below, land on it hard (vy > 1.5) or hit it with a player projectile. 24-frame cooldown. | Toggles `sblock`s. | Several switches of one colour share the state. |
| `key` | 10x16 | Collected on touch and trails behind Jamie. Keys are carried through doors. | | Keys are only drawn trailing in rooms that contain a lock. |
| `lock:<h=2>` | solid 16 x h tiles | A carried key flies into it when Jamie is within 26 px, and it breaks block by block (+500). One key per lock. | Gates. | |
| `pswitch:<seconds=8>` | 16x12, flattens when pressed | Landing on it: for `seconds`, every coin in the room becomes a solid coin block and every BRICK tile becomes a coin. It ticks faster near the end, shows a HUD bar, then reverts. A brick-coin that Jamie overlaps at the end stays a coin. It re-arms 1 s later. | Coin stairs, brick walls that open briefly. | Collected brick-coins leave gaps after it reverts. |
| `redring:<item=1up>:<seconds=10>` + `redcoin` ×N | ring 6x26 px; red coins 12x14 | Passing through the ring shows every `redcoin` in the room and starts a timer with a HUD bar. Collect all of them to get `item` (any power name), or 10 coins if the item isn't a power. If time runs out they hide, and the ring re-arms 1.5 s later. | Timed collect challenges. | One ring per room. Red coins are invisible until it is triggered. |
| `chest:<item=coins>` | 16x13 | Opens with UP when standing next to it, or by stomping it. A power item rises out of it. `coins`/`coinsN` sprays N coins (default 10). | Rewards in alcoves. | |
| `crate:<item>` | solid 16x16, falls | Walking into it pushes it at about 1 px/frame. A dash, Mega or ground pound smashes it. A falling crate flattens enemies and hurts Jamie. `item` = `coin` or a power. | Push-to-climb puzzles. | It can be pushed into pits. |

## Hazards

| spec | footprint | behaviour | use | gotchas |
|---|---|---|---|---|
| `firebar:<n=6>:<speedDeg=1.6>:<phaseDeg=0>:<style>` | solid 16x16 hub with n balls 8 px apart | Rotates. The balls hurt. `style` = fire/ice/spark/slime (default from theme). A negative speed turns it the other way. | Classic castle timing. | |
| `spikeball:<len=3>:<speedDeg=1.4>:<phaseDeg=0>` | solid hub, ball circling at `len` tiles | A big spiked ball on a chain, circling. | | |
| `pendulum:<len=5>:<deg=60>:<speedMul=1>:<phaseDeg=0>` | axe/ball hanging from the spawn tile | Swings and hurts, with a whoosh at the bottom of the swing. | Run-through timing. | |
| `tnt` | solid 16x16, falls | Lit by landing or bonking (70-frame fuse), a ground pound (8), a dash (12) or a projectile (14). The blast (about 2 tiles) breaks BRICK/CRACKED/COINBRICK tiles, hurts Jamie within 30 px, hits enemies, sets off other TNT in a chain and smashes crates. | Breakable walls, chain reactions. | Jamie can always walk away from the 70-frame fuse. |
| `laser:<dir r|d|l|u>:<len=6>:<onFrames=60>:<offFrames=90>:<phase=0>` | emitter 16x16 | Fires a beam up to `len` tiles, cut short by solid tiles. It warns for 40 frames before each shot. | Timed gates. | `offFrames` is at least 50. |
| `crusher:<dir d|u|l|r>:<len=3>:<wait=90>:<phase=0>:<w=2>` | head w tiles wide, placed on the tile next to its mount | Waits, shakes for 30 frames, slams up to `len` tiles (or to the first solid tile), holds for 40 frames, then winds back. Solid the whole time. Only the slam hurts, and it shoves Jamie out of its path. If he is pinned, it stops on him instead. Winding back never pushes him. A `u` crusher launches a rider at the end of its slam (vy -7.2). It squashes enemies. | Timed corridors, launch pads (`u`). | Its reach only counts tiles, not solid entities. |

## Lighting, checkpoints, text

| spec | footprint | behaviour | use | gotchas |
|---|---|---|---|---|
| `lamp:<radius=110>[:on]` / `lightswitch:<radius>[:on]` | 10x32 post | Unlit, it shows a faint glow. Touching it lights it (the light grows over 20 frames). It lights dark rooms through `e.light`. | Dark rooms (`dark: true`). | Only visible in dark rooms. |
| `darkzone:<w=10>:<h=10>` | w x h tiles | The room is dark while Jamie's centre is inside any dark zone in the room, with a 10-frame dim each way. | A dark cave section inside a lit room. | The whole screen goes dark, so frame zones behind walls or doors. |
| `cpflag[:red|blue|green|yellow]` | same as `checkpoint` (12x32) | A checkpoint drawn as a flag pole. The grey flag runs up and flies in colour when touched, and stays up after respawn. The colour defaults from the theme. | | |
| `signpost:<text>` | 16x16 | Shows a speech bubble when Jamie is near. `_` = space, `|` = line break. Text wraps at 22 characters and is shown in upper case. | Tutorials. | `:` can't be used in the text (it splits args). The spec counts toward the 46-spec limit. |

## For tools/reach.js maintainers

These props create or remove reachability that a tile-only checker can't see:

- **Adds height or distance:** rope, barrel (fixed lines), bumper, note (about 5 tiles held),
  boostpad (longer jumps), tele (point-to-point), gravzone (ceilings become floors), lowg
  (about 1.8x jump), beam (vertical), bubbles (vertical over liquid), windzone (`dy` lifts,
  `dx` changes jump distance), swingplat/tplat/lift/scale/seesaw/donut (moving floors), the
  `u` crusher (launch), the minecart (fast gap hops), crates (push to climb).
- **Changes solidity:** pswitch (coins become blocks, bricks become coins, for a time), sblock and
  switch (colour state), lock (opens with a key), TNT (breaks bricks), cartstop/crate/firebar
  hub/spikeball hub/note/switch/lock/tnt/crusher (solid entities, not tiles).
- **Hazards that are not tiles:** firebar, spikeball, pendulum, laser, crusher, TNT.
- `v` (SPIKES_DOWN) tiles are **not solid and don't hurt** in normal play (see the report).
  Only gravzone treats them as a hazard.
