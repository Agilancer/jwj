# World map (src/map.js)

One large hand-composed overworld (2040 x 1000 map pixels) painted once into a cached canvas,
with animated water, life and set-pieces drawn on top each frame. `J.ui.map` is the scene
(`enter / update / draw`); it replaces the old zigzag map in ui.js (`J.ui.mapProp` is still
defined there and is unused by the new map).

## Layout

| World | Region | Where | Character |
|---|---|---|---|
| 1 Sunny Isles | an archipelago of small islands | south-west | grass, mushrooms, a rock isle, desert isle, Grumble Keep on its own rock |
| 2 Wild Frontier | the big mainland | north-west | snowfields and peaks, forest, a river, beach + lighthouse, Gear Works badlands; Molten Citadel on a volcano island to the south-east |
| 3 Whispering Wilds | a ring-shaped jungle island round a lagoon | south-centre | jungle, swamp, a crag with Thunder Falls, rivers |
| 4 Spookmoor | a dark island | centre-north | graves, manor, clock tower, opera house with searchlights, pumpkin patch |
| 5 Sugarspire | a candy island | centre-east | pink/mint candy ground, the Chocolate River, toy town, carnival, big top (cannon launch) |
| 6 Starfall Reach | the sky beyond the horizon | north-east | nodes float on rocks among nebulae, a moon, a ringed giant, a galaxy; sunset cloud bank on the horizon |
| 7 Abyssal Coast | reef islets on a dark sea | south-east | sandbars, a storm over Stormbreak Cliffs, a shipwreck, skull rock |
| 8 Velscour's Dominion | the dark continent | east | ash, bones, obsidian, a lava flow, the Demon Lord's castle |

Routes curve between nodes. A leg's mode comes from `ROUTE` (walk, boat, sub, plane, broom,
cannon, rocket, dragon, star, sky); walk/boat are re-tagged from the terrain, so Jamie sails
wherever a walking leg crosses the sea and a short wet stretch becomes a bridge. Piers are
painted where walking turns into sailing, and a boat waits moored there.

Ambient life: sailboats, a galleon and a ghost ship on sea routes, whales (spout, tail), dolphins,
a sea serpent, gulls, drifting clouds with dithered shadows, a hot-air balloon, a storm with
rain and lightning, shooting stars, waterfalls where rivers meet cliffs, plus per-landmark
animation (smoke, flags, windmill, lighthouse beam, searchlights, glowing windows...).

## Nodes

Index = position in `J.STAGES` (1-based). Modes = how Jamie travels the route from this node
to the next one.

| # | Key | World | Name | Map x, y | Modes to next |
|---|---|---|---|---|---|
| 1 | L1 | 1 | Sunny Meadows | 470, 892 | walk |
| 2 | L2 | 1 | Mushroom Woods | 345, 838 | walk+boat |
| 3 | L3 | 1 | Crystal Caverns | 190, 908 | walk+boat |
| 4 | L4 | 1 | Sunset Sands | 104, 780 | walk+boat |
| 5 | L5 | 1 | Grumble Keep | 120, 672 | walk+boat |
| 6 | L6 | 2 | Frosty Peaks | 204, 268 | walk |
| 7 | L7 | 2 | Tidepool Bay | 212, 500 | walk+sky |
| 8 | L8 | 2 | Cloud Kingdom | 392, 152 | sky+boat+walk |
| 9 | L9 | 2 | Gear Works | 522, 368 | walk+boat |
| 10 | L10 | 2 | Molten Citadel | 704, 498 | walk+boat |
| 11 | S1 | 2 | Skyward Dash | 748, 612 | plane |
| 12 | L11 | 3 | Tangle Jungle | 792, 716 | walk+boat |
| 13 | L12 | 3 | Murkmire | 884, 818 | walk |
| 14 | L13 | 3 | Sunken Temple | 1008, 912 | walk |
| 15 | L14 | 3 | Thunder Falls | 1100, 762 | walk |
| 16 | L15 | 3 | Canopy Crown | 968, 676 | walk+boat |
| 17 | S2 | 3 | Deep Dive | 1056, 636 | sub+boat+walk |
| 18 | L16 | 4 | Pumpkin Hollow | 1066, 456 | walk |
| 19 | L17 | 4 | Gloomstone Graves | 952, 444 | walk |
| 20 | L18 | 4 | Mournwood Manor | 838, 424 | walk |
| 21 | L19 | 4 | Tick-Tock Tower | 852, 312 | walk |
| 22 | L20 | 4 | Phantom Opera | 988, 308 | walk |
| 23 | S3 | 4 | Midnight Flight | 1100, 328 | broom |
| 24 | L21 | 5 | Gumdrop Hills | 1272, 408 | walk |
| 25 | L22 | 5 | Chocolate River | 1346, 508 | walk |
| 26 | L23 | 5 | Toybox Town | 1462, 556 | walk |
| 27 | L24 | 5 | Carnival Lights | 1520, 452 | walk |
| 28 | L25 | 5 | The Big Top | 1416, 388 | cannon |
| 29 | L26 | 6 | Moonhop Craters | 1290, 142 | star |
| 30 | L27 | 6 | Comet Trail | 1422, 72 | star |
| 31 | L28 | 6 | Starlight Station | 1552, 138 | star |
| 32 | L29 | 6 | Nebula Drift | 1682, 66 | star |
| 33 | L30 | 6 | The Mothership | 1806, 128 | star |
| 34 | S4 | 6 | Asteroid Run | 1648, 196 | rocket |
| 35 | L31 | 7 | Coral Gardens | 1560, 708 | walk+boat |
| 36 | L32 | 7 | Wreckers Reef | 1442, 776 | walk+boat |
| 37 | L33 | 7 | Stormbreak Cliffs | 1300, 846 | walk+sky |
| 38 | L34 | 7 | Sky Ruins | 1428, 916 | sky+boat+walk |
| 39 | L35 | 7 | Kraken's Lair | 1588, 888 | walk+boat |
| 40 | S5 | 7 | Storm the Dominion | 1692, 828 | dragon |
| 41 | L36 | 8 | Ashen Wastes | 1768, 684 | walk |
| 42 | L37 | 8 | Bone Bridge | 1896, 612 | walk |
| 43 | L38 | 8 | Obsidian Maze | 1792, 492 | walk |
| 44 | L39 | 8 | Echo Gauntlet | 1908, 404 | walk |
| 45 | L40 | 8 | Velscour's Throne | 1818, 318 | - |

Names come from `J.stageName` for playable stages; otherwise from the map's own fallback
list. Stages where `J.stagePlayable` is false show COMING SOON and do not start.

## Controls

- Arrows / d-pad: one press = one node, toward the neighbour whose route leaves in that
  direction (geometric: e.g. right from stage 3 goes back to 2, because 2 lies east). Presses
  queue from the node Jamie is heading to, so they can be chained; the opposite direction
  mid-way turns him back.
- Z / X / Enter / pad A (jump, action or pause input): play the selected stage. Escape: title.
- Touch / mouse: tap a node to walk there, tap it again (or PLAY) to start; drag to scroll
  (the camera returns to Jamie after a few seconds); TITLE button top-left.

## Node states

Locked: dim pad with a padlock, dim dotted route. Open: pulsing beacon ring (red for
bosses), bouncing arrow over the newest. Cleared: gold pad and a red flag; gold star flag when
all three gems are found, plus three gem pips under the pad. Shooters show S1..S5 on a blue pad.
Bosses: red pad and a big castle/lair with an emblem behind the node.

Unlock animation: when `J.save.unlocked` is greater than `J.save.mapSeen`, the new route draws
itself, the node pops, then Jamie travels there. `J.save.mapSeen` is written afterwards.

## Info panel and HUD

World name, stage number and name, tagline (or COMING SOON), 3 gems, SECRETS found/total,
BEST (`J.save.best[n]`), PLAY button with the right prompt for keys / pad / touch. Top right:
lives (`J.session.lives`), gems x/120, coins. A world banner appears on entering a region.

## Music

`J.audio.playSong('map')`; worlds 5-8 use `'map2'` when `J.audio.SONGS.map2` exists.

## Debug parameters

- `?scene=map&unlock=45` everything open (not saved); `unlock=N` opens 1..N.
- `&i=N` start on node N (skips the unlock animation).
- `?scene=map&unlock=12` on a fresh save plays the unlock animation for stage 12.
- In the console: `J.ui.map.goal = N` walks to node N; `J.mapKit.routeCheck()` lists ambient
  routes that touch land (empty = fine); `J.ui.map._overview(ctx, x, y, w, h, t)` renders any part
  of the map with all layers (used for full-map screenshots).

## Data read / written

Reads `J.STAGES`, `J.save.unlocked`, `J.save.cleared[J.stageKey(stage)]`, `J.save.gems[n]`,
`J.save.secrets[n]`, `J.save.best[n]`, `J.session`, `J.game.lastStage`. Writes `J.save.mapSeen`
and `J.game.lastStage`. Starts stages with `J.game.startStage(i)`; leaves with `J.game.go('title')`.

## Performance

Terrain, props and landmarks are painted once (about 0.7 s on a desktop at first entry).
Animated water uses 128 px chunks x 4 frames in a small LRU pool (at most 6 new chunks per
frame); all sprites are cached canvases; particles use fixed pools. About 2 ms per frame on a
desktop at 426 x 240.

## Extending

- Move a node: edit `POS`; reshape its route: `ROUTE[key]` = list of legs `[mode, [x, y], ...]`
  from that node to the next.
- Landmarks: `LM[key](x, y)` paints the static set-piece, `LMA[key](x, y, t)` animates it;
  position = node + `OFFS[key]`.
- Land: `LANDS` / `LAKES` blobs per world, `RIVERS`; sea colour moods: `MOODS`.
