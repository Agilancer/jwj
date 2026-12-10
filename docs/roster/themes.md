# Tile themes (src/tiles.js, `J.tiles.THEMES`)

41 themes. Use one with `theme: '<key>'` on a level or room. Every theme sets `bg: '<its own key>'`, so each one needs a
matching background in `J.bg`. Until that background exists, J.bg uses `meadow`. Every tile char (CHARMAP) is drawn
in every theme. Collision is the same in all themes.

Fields level designers may care about:
- `liquid`: the liquid palette from `LIQ` in src/world.js. Every liquid is a deadly pit. Only the look changes.
- `liquidWanted`: the liquid this theme should really use. world.js does not have it yet (palettes below).
- `dark: true`: rooms start dark (the lighting pass in world.js). A room can opt out with `dark: false`.
- `platform`: the style of the moving Platform entity (log / stone / girder / cloud).
- `ledge`: the painter for one-way `-` tiles.
- `pillar`: the painter for `[` `]` pillars.
- `wall`: the back-wall pattern for `bgwall` rooms (`bgwall: 'all' | 'windows'`, or `bgRects`).
- `J.tiles.platformStrip(theme, wTiles, h = 8)`: a cached canvas of the theme's ledge, cut to h rows. Moving
  platforms can draw it so they match the level.

| key | look | liquid | dark | ledge / pillar | notes |
|---|---|---|---|---|---|
| meadow | green grass over brown loam, pebbles, flowers | water | | log / stump | |
| forest | deep grass, darker loam, roots | swamp | | log / trunk | thorn spikes |
| cave | mossy purple strata rock, crystal glints | water | yes | scaffold / crystal | |
| desert | rippled sand dunes, sandstone | water | | stone / sandcol | |
| castle | purple masonry, stone caps | lava | | stone / column | brick back wall |
| snow | snow caps over blue ice, icicles under ledges | water | | iceledge / icecol | |
| beach | sand over wet sand, shells | sea | | pier / palm | urchin spikes |
| sky | grass on floating islands, hanging vines | water | | cloud / column | |
| factory | riveted steel plates, hazard caps | acid | | girder / pipe | brick back wall |
| lava | crust over glowing basalt | lava | | stone / column | |
| underground | stone caps over loam | water | | log / stump | no surface decor |
| jungle | lush wet soil, big leaves, flowers | water | | bamboo / bamboo | thorn spikes |
| swamp | dripping mud, reeds, cattails | swamp | | plank / deadtree | |
| temple | mossy carved stone blocks | water | | slab / carved | kelp vines; good for underwater ruins |
| falls | wet rock cliffs, ferns | water | | mossrock / rock | |
| canopy | giant tree bark, leaf caps | water | | branch / trunk | crate bricks; planks back wall |
| pumpkin | autumn night soil, orange leaves, pumpkins | swamp | | fence / stump | |
| graveyard | dark earth, dead grass, bones | swamp | | ironrail / obelisk | iron spikes |
| manor | wooden floorboards | water | | shelf / woodcol | indoor: use bgwall (wallpaper) |
| clocktower | brass plate over brick with cogs | water | | brass / brasspipe | brick back wall |
| opera | red velvet carpet, gilded stage wood | water | | balcony / gilt | indoor: use bgwall (curtain); gem blocks |
| gumdrop | pink frosting over cake sponge | water (soda) | | wafer / candycane | candy spikes |
| choco | chocolate drip over wafer | swamp (choco) | | chocbar / waferroll | |
| toybox | coloured toy blocks | water | | ruler / stack | pencil spikes; planks back wall |
| carnival | striped planks, awning caps, bunting | water | | stripe / barber | tent-stripe back wall |
| bigtop | circus ring kerb, harlequin diamonds with stars | water | | drum / tentpole | tent-stripe back wall |
| moon | grey-lilac regolith, craters | water (mercury) | | lander / spire | |
| comet | dark blue ice-rock with glowing veins | water (plasma) | | iceledge / icecol | |
| station | clean white and teal sci-fi panels | water (coolant) | | hover / tube | indoor: use bgwall (panel) |
| nebula | alien purple and teal crystal garden | acid (nebula) | | crystal / gemcol | |
| mothership | dark alien hull scales, green lights | acid | | hover / conduit | indoor: use bgwall (panel) |
| coral | colourful coral reef rock, polyps | sea | | shell / coraltube | urchin spikes |
| wreck | rotting ship timbers, barnacles | sea | | plank / mast | planks back wall |
| storm | dark wet slate cliffs, windswept grass | sea | | stone / rock | |
| ruins | pale marble, gold inlay | water | | marble / fluted | blocks back wall; good for floating ruins |
| lair | deep-sea abyss rock, bioluminescent | sea | yes | rockledge / tubeworm | |
| ashen | grey ash over scorched earth, embers | lava | | charlog / burnt | |
| bone | bone-white ribs and skulls over dark soil | lava | | spine / femur | bone spikes |
| obsidian | black glass, purple reflections | lava | yes | glass / darkgem | |
| echo | shifting violet mirror crystal | water (mirror) | | mirror / prism | |
| throne | black marble, crimson carpet, gold trim | lava | | goldtrim / blackcol | indoor: use bgwall (banner) |

Indoor themes are manor, opera, station, mothership and throne. Clocktower and castle also look good indoors. Give
these rooms `bgwall: 'all'` (or 'windows', or `bgRects`) so the back wall shows.

## Liquid palettes still needed in src/world.js `LIQ`

Format: [deep, mid, light, foam]. Once these exist, the lookup can be
`LIQ[room.def.liquid || th.liquidWanted] || LIQ[th.liquid] || LIQ.water`.

- choco: `['#3a1a10', '#5a2c18', '#7e4426', '#c8885a']`
- soda: `['#a02a6a', '#d04a90', '#ff8ac0', '#ffe0f0']`
- mercury: `['#3a3a58', '#6a6a8e', '#a8a8c8', '#f0f0ff']`
- plasma: `['#0a2a6a', '#1a5ac0', '#30d0f0', '#d0ffff']`
- coolant: `['#0a4a5a', '#128a8a', '#28c0b8', '#c0fff0']`
- nebula: `['#3a0a5a', '#7a1ea0', '#c040d0', '#ffb0f0']`
- mirror: `['#2a1a6a', '#5a44c0', '#9a8af0', '#f4ecff']`

## Shared "things" sprites (src/art_things.js)

- Coins: `coin0` is the face, `coin2` the edge, and `coin1` / `coin3` the 3/4 turn on the front and back. These keep
  their old meaning. New frames: `coin4`..`coin7`. Smooth 8-step spin:
  `'coin' + [0, 4, 1, 5, 2, 6, 3, 7][f]`. Glint on the face: `coin8`, `coin9`.
- Star gem: `gem0` is faceted. `gem1`..`gem5` move a glint round the points with a twinkle. For example:
  `'gem' + [0,0,0,0,0,0,0,0,0,0,1,2,3,4,5,0][Math.floor(t / 6) % 16]`.
- New prop sprites that no code uses yet:
  - `torch0`..`torch2`: 8x16 flame frames, anchor (4, 15).
  - `crystal0` / `crystal1`: 8x14 glow pulse, anchor (4, 14).
  - `heart_s` / `heart_s_empty`: 7x6.
  - `goal_top`: 8x7. `goal_base`: 16x5.
- `pu_flame`, `pu_rocket` and `pu_dash` are defined again in src/art_bosses.js. Those later versions are the ones shown.
