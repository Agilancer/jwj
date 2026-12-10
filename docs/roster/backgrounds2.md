# Backgrounds for worlds 3-5 (src/backgrounds2.js)

Each key is a `J.bg.STYLES` entry and matches the level theme / tileset key. Use it as the
theme's `bg`, or per room with `room.def.bg = '<key>'`. All layers are 640 px wrap-around buffers,
generated once on first use (about 10-60 ms each) and then cached.

| key | what you see | particles | extra flags |
|---|---|---|---|
| jungle | hazy table mountains with a distant waterfall, emergent umbrella trees, great buttressed trunks hung with lianas, ferns in mist, giant leaves in front, a hanging canopy at the top | `leaves` | shafts |
| swamp | sickly green moon behind thin cloud bands, a drowned treeline over still water, twisted mangroves on arched roots with moss curtains, fog, reeds and cattails, hanging moss at the top | `fireflies` (new) | |
| temple | sunken acropolis, ziggurat and aqueduct in blue-green water, light shafts from the surface, a colonnade with kelp, coral and fallen drums in front | `bubbles` (new) | shafts |
| falls | a great escarpment with four falls and a rainbow in the spray, green-capped buttes with one more fall, pines and boulders, low spray fog | `mist` (new) | cloud layer drifts |
| canopy | golden-hour treetops: colossal trunks melting into the glow, a village of huts and rope bridges, giant boughs with hanging lanterns, a string of lanterns at the top | `leaves` | shafts |
| pumpkin | huge harvest moon over hills with a barn and windmill, scarecrows, a pumpkin field and fence, glowing jack-o'-lanterns and cornstalks, gnarled boughs at the top | `leaves` | |
| graveyard | pale moon and night clouds, a chapel on its hill, crooked headstones, railings and a mausoleum in fog, great headstones and dead trees in front | `fog` (new) | |
| manor | interior: damask wallpaper and panelling, storm windows with lightning and drapes, portraits and sconces, a grand staircase and gallery with a long-case clock, columns and red curtains, vault ribs and candle chandeliers | `dust` | |
| clocktower | night city far below with more clock towers, the great dial from behind its glass, bronze gears and a pendulum, a riveted iron frame and chains, bells on a beam | `dust` | |
| opera | three gilded tiers of boxes with an audience, the house curtain drawn back in swags, silhouetted stalls, a valance and chandeliers | `sparkle` | |
| gumdrop | pastel sky with cotton-candy clouds, the Sugarspire castle among icing-capped candy mountains, pink and mint gumdrop hills with lollipop trees, sugared gumdrops, candy canes and lollipops on an icing bank. The front candy has no outlines and is tinted toward the sky (mid layer too, more lightly), so enemies and pickups own the saturated colour; no gold-coloured lollipops | `sprinkles` (new) | cloud layer drifts |
| choco | caramel sunset, truffle mountains drizzled with white chocolate, stacked wafer cliffs glazed with chocolate, chocolate falls parting into strands, a chocolate river, wafer rolls and chocolate-bar chunks in front | `sugar` (new) | |
| toybox | interior playroom: striped star wallpaper, beadboard and floorboards, a night window with gingham curtains, bookshelf, crayon drawings, clock and dresser lamp, towers of letter blocks, stacking rings, a wooden track with a toy train that runs along it, floor toys, a hanging mobile | `dust` | train layer drifts |
| carnival | dusk sky with fireworks, a roller coaster on the hills, a ferris wheel with lit gondolas, a helter-skelter, striped tents with lit doors, a carousel, lamp posts with string lights, food stalls and a balloon seller, bunting at the top | `fireworks` (new) | |
| bigtop | inside the tent: striped canvas, spotlight beams falling across a rim-lit crowd in the grandstand, barber-pole king poles, tightrope, trapezes and rope ladder, the ring curb with gold stars, a pedestal, front-row heads, a scalloped valance with bulbs | `confetti` (new) | |

## New particle names (for `Level.ambient()` in src/world.js)
Unknown names are ignored, so these are safe until the effects code handles them.
- `fireflies`: a few slow wandering yellow-green 1 px lights that pulse (about 1 in 30 frames).
- `bubbles`: small rising bubbles (1-2 px, pale cyan ring) with a slight sideways wobble.
- `mist`: very sparse, slow, pale blue-white spray drifting sideways and up.
- `fog`: rare, large, faint grey-blue puffs drifting slowly near the bottom of the view.
- `sprinkles`: occasional 2x1 pastel sprinkles (pink, mint, lemon, sky, white) falling and tumbling.
- `sugar`: sparse white and cream glints that drift down slowly and twinkle.
- `fireworks`: an occasional small burst high in the view (ring of 8-12 coloured sparks with gravity and fade).
- `confetti`: slowly falling, wobbling 2 px paper bits in red, gold, cream and blue.

## Mood notes
- W3 Whispering Wilds: humid and green; jungle is bright and misty, swamp is the dark one, temple is
  cool and blue, falls is the airy daylight level, canopy is warm golden hour.
- W4 Spookmoor: night everywhere. Pumpkin is warm orange-violet, graveyard cold blue,
  manor / clocktower / opera are interiors growing richer toward the boss stage.
- W5 Sugarspire: pastel daylight (gumdrop) into caramel sunset (choco), an indoor toy room,
  carnival dusk, and the dark show tent for the boss (bigtop).
- Far layers are hazed and low in contrast; play-layer colours (gold coins, star blocks) stay the
  brightest things on screen. Rooms marked `indoor: true` skip ambient particles entirely, so leave
  that off if you want the dust / confetti in manor, toybox, opera or bigtop.

## Pits
world.js fades the bottom 64 px of bottomless pits to near-black. `falls`, `pumpkin`, `gumdrop`, `toybox`
and `carnival` return `foot: [hex, k]`, which darkens what their layers paint into that band (see
backgrounds3.md, "Background rules"), so pale scenery, lit stalls, toys and jack-o'-lanterns no longer
show through a pit.

## Reusable painters
`J.bg.kit2` exposes the direct-draw helpers from this file for other background authors:
grad, glow, streak, tint, beam, hills, icing, mist, fog, orb, rope, pillar, column, blade, frond,
lolly, cane, block, tent, bulbs, burst, sheet, halo, qd.
