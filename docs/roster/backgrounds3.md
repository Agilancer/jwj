# Backgrounds roster: worlds 6-8 (src/backgrounds3.js)

Fifteen procedural parallax backgrounds, one per level theme. Each is registered as
`J.bg.STYLES.<key>` and built from `J.bg.kit` plus local helpers: a dithered sky and 3-5 parallax
layers, 640 px wide, wrapping seamlessly. Generated once, then cached (about 40-110 ms cold, about
the same as the existing styles). Use one with `bg: '<key>'` in a tileset theme, or on a room def.

## Using them

* Level / room: `bg: 'storm'` on the theme in `J.tiles.THEMES`, or on a single room def.
* `particles` is the ambient particle name the style asks `Level.ambient()` for. Names marked
  **new** are not handled yet (see "Needs" below); until then those styles simply have no ambient
  particles.
* `station`, `mothership` and `throne` are interiors: some of their layers are `top: true`
  (pillars, ribs, girders hang from the ceiling), so they read best in rooms with a ceiling.
* `coral` returns `shafts: true` (god rays through the water, drawn by world.js).

## World 6: Starfall Reach

| key | what you see | particles | mood |
|---|---|---|---|
| `moon` | Grey-violet lunar plains under a dense starfield; a huge banded ringed planet and a small blue earthrise; cratered mid plain with an old lander and pennant; boulders in front. | `dust` | Quiet, lonely, vast. Cool and low contrast; good for calm opening levels. |
| `comet` | Night sky with green and violet aurora curtains and a blazing comet whose two tails sweep across the sky; snowy peaks, a terraced ice canyon with icicle runnels, dark ice shards in front. | `snow` | Cold wonder. The brightest sky of the world; ground stays mid-blue so tiles read. |
| `station` | Inside an orbital station: a wall of tall windows onto a planet limb with weather and city lights, girders and solar panels; the ceiling structure hangs in front. | `sparks` | Clean, technical, a bit tense. Interior. |
| `nebula` | Swirling teal, magenta and violet nebula; floating islands with waterfalls; a glowing alien garden of giant fungi and bulb plants. | `spores` **new** | Dreamy, alien, lush. The most colourful W6 style. |
| `mothership` | Alien ship interior: violet-black ribbed walls, portholes onto stars and a green planet, two glowing green energy-core columns, rows of sleeper pods with magenta lights, catwalks, hanging cables. | `dust` | Eerie and claustrophobic. Interior; good for the world's last level. |

## World 7: Abyssal Coast

| key | what you see | particles | mood |
|---|---|---|---|
| `coral` | Sunlit shallow reef: rippling surface light, distant reef pinnacles and a natural arch, shoals of fish silhouettes, swaying kelp, coral heads in front. | `bubbles` **new** | Bright, peaceful, underwater. `shafts: true`. |
| `wreck` | Moonlit sea at night: ghost galleons glowing pale green on the horizon, wrecked ships with broken masts and lit windows, low fog banks, black rocks in front. | `mist` **new** | Spooky, still, haunted. |
| `storm` | Thunderclouds lit from inside by lightning, driving rain veils, a lighthouse on a headland sweeping its beam, rolling grey-blue swells; a drifting rain layer in front. | `rain` **new** | Wild and dangerous. The busiest W7 style; it moves even when the camera does not. |
| `ruins` | Dawn above a sea of clouds: rose and gold sky, sun low behind cloud bands, floating islands carrying broken temples, a broken armoured colossus with a snapped spear. | `pollen` | Hopeful, ancient, airy. The calmest W7 style. |
| `lair` | Abyssal trench: deep blue-black water, a leviathan's faint shadow, glowing jellyfish and plankton, giant ribs and a skull, tentacle silhouettes. | `dust` | Dark and oppressive, with small points of light. Good before a boss. |

## World 8: Velscour's Dominion

| key | what you see | particles | mood |
|---|---|---|---|
| `ashen` | Grey-brown ash wasteland under a blood-red sun seen through smoke; two leaning smoke columns, the Demon Lord's citadel far away with red windows, dead forest and charred hills. | `ash` **new** | Bleak, burnt, oppressive. Opening level of the world. |
| `bone` | Purple dusk sky with a sickly green moon; rock stacks joined by titanic ribcage bridges over a chasm, a horned dragon skull with a glowing eye. | `dust` | Morbid and grand. |
| `obsidian` | Black glass labyrinth: an eclipsed sun with a streaming corona, clustered glass spires in fog, glossy walls with violet reflections, gothic gateways and crystal spikes. | `sparkle` | Cold, sharp, maze-like. |
| `echo` | Surreal mirror void: a bright point ringed with echoes over a mirror horizon, repeating arcades fading into the distance, floating arches and stairs (one upside down), drifting mirror shards. | `sparkle` | Unreal, quiet, disorienting. |
| `throne` | The Demon Lord's hall: dark stone wall with tall stained-glass windows bearing the horned sigil, colossal pillars, crimson banners with a gold horned sigil, a pillar with hanging braziers in front, lava glow far below the gallery rail. | `embers` | Final, regal, menacing. Interior; for the last level and the final boss. |

## Needs (outside this file)

* `Level.ambient()` in world.js: add the new particle names `spores` (slow rising glowing motes),
  `bubbles` (small rising bubbles that wobble), `mist` (slow drifting pale wisps), `rain`
  (fast diagonal streaks), `ash` (slow falling grey flakes, some drifting sideways).
* `storm` would look better with an occasional full-screen lightning flash. That needs effects
  or world.js support; `J.bg.get()` only passes on `particles`, `shafts`, `glow`, `heat` and
  `glowFloor`, so a style flag for it would also need a change in backgrounds.js.
