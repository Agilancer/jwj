# Abilities roster

Jamie holds **two ability slots**: `player.powers = [slot1, slot2]`. `player.power` still reads slot 1, and `player.has(key)` checks both slots. Passive abilities in both slots work at the same time. Lantern is not a slot item: it is a separate passive (`player.lantern`).

Put an ability in a block with `m.lucky(x, y, '<key>')`. A pickup:
- fills the empty slot;
- if both slots are full, replaces the **older** ability. The old one pops out behind Jamie as a `J.DroppedPower` for about 3 seconds, and he can pick it back up;
- gives 2000 points if Jamie already holds that ability.

A hit knocks off only the most recently picked-up ability.

## All 27 abilities

"B" in the Effect column means the ability's button, slot 1 or slot 2.

| key | name | B? | effect | gating use |
|---|---|---|---|---|
| flame | Flame Pepper | yes | fireballs (fizzle underwater) | fire-only foes |
| frost | Frost Mint | yes | freezes foes into ice blocks | ice blocks make stepping stones |
| yoyo | Yo-Yo Glove | yes | yo-yo grabs coins and foes | out-of-reach coins |
| rocket | Rocket Boots | – | double jump | heights |
| gecko | Gecko Gloves | – | wall cling and wall jump | tall shafts |
| hardhat | Hard Hat | yes | head-breaks bricks; DOWN+B in air pounds | bricks `b`, cracked `x` (pound) |
| pogo | Pogo Spring | – | bounces; hold jump for big bounces | heights, spikes |
| jetpack | Jetpack | – | hold jump in mid-air to fly | heights, long gaps |
| dash | Dash Scarf | yes | air dash; smashes cracked walls | cracked `x`, gaps |
| umbrella | Umbrella | – | float; rides updrafts | long gaps, wind |
| lantern | Lantern | – | (separate passive) lights the dark | dark rooms, secrets |
| tiny | Tiny Tonic | – | shrinks Jamie | 1-tile gaps |
| thunder | Thunder Rod | yes | instant bolt pierces a whole row of foes; lights dark rooms; bumps ? blocks | rows of foes |
| boomerang | Boomerang | yes | thrown out and back; hold UP or DOWN to aim; hits foes going and coming back; bumps ? blocks | blocks out of reach |
| bomb | Bomb Bag | yes | lobbed bomb with a 36 px blast; hurts foes, breaks armour | bricks `b` and cracked `x` in a radius |
| grapple | Grapple Hook | yes | hook flies up and forward (UP = straight up) up to 124 px; reels in, swings, jump to let go | ledges up to ~7 tiles; crossing liquids |
| drill | Drill Mitts | yes | dash that bores through walls; DOWN+B in air dives down | bricks `b` and cracked `x` (sideways and down); stops at hard/used blocks |
| cloud | Cloud Shoes | yes | in mid-air, spawns a cloud platform (~3 s, once per airtime) | heights, gaps, liquids |
| cloak | Shadow Cloak | yes | phases through foes and hazards for a moment | crowded corridors |
| bubble | Bubble Wand | yes | traps a foe in a bubble that floats up; Jamie can bounce on bubbles | make a foe into a platform |
| stone | Stone Skin | yes | DOWN+B or hold B in air: becomes a statue. Immune to harm; crushes foes; sinks in water | falls of more than 5 px/frame break `b`/`x` below |
| gale | Gale Horn | yes | gust cone pushes foes back and reflects shots | shot-heavy rooms, wind |
| seed | Seed Pouch | yes | plants a 5-tile climbable beanstalk that withers later | heights up to 5 tiles |
| blink | Blink Charm | yes | teleports up to 4 tiles forward, through walls up to 2 tiles thick | thin walls (1–2 tiles), gaps |
| hammer | Mighty Hammer | yes | overhead smash breaks armour; ground ripple | bricks `b` and cracked `x` in front |
| buddy | Buddy Bird | – | companion fetches coins and pecks foes | out-of-reach coins |
| surf | Surf Board | – | skims across water, lava and goo | crossing liquids |

**Gating cheatsheet:**
- **Cracked `x`:** bomb, drill, hammer, stone (long fall), dash, hardhat pound.
- **Bricks `b`:** bomb, drill, hammer, stone, hardhat.
- **Liquids:** surf, cloud, grapple, blink.
- **Heights:** seed (5 tiles), grapple (~7), cloud, rocket, jetpack, pogo.

## Room flags

Set these on the room object, e.g. `const r = m.room(); r.swim = true;`. Normal rooms are unchanged.

- `swim: true` — water and swamp liquid can be swum (JUMP = stroke, leap out at the surface). Lava and acid still kill.
- `liquid: 'water' | 'swamp' | 'lava' | 'acid'` — overrides the theme's liquid.
- `gravity: 0.5` — gravity multiplier (below 1 = floaty, higher jumps).
- `wind: -0.6` — constant horizontal push in px/frame (half while on the ground). Draws streaks and debris.

## Controls

| | Item 1 (slot 1) | Item 2 (slot 2) |
|---|---|---|
| keys | X / Shift / J | C / L / V |
| pad | West (X / Square / Y on Switch), LB, LT | North (Y / Triangle / X on Switch), RB, RT |
| touch | B button | C button (`#btnC`) |

If only one held ability has a button action, both buttons fire it. Use `J.input.label('action' | 'action2')` to get the button name on the current device.

## API and spec strings

- **Registry:** `J.ABILITIES` (all keys), `J.POWER_ICON[key] = 'pu_<key>'`, `J.POWER_NAMES`, `J.POWER_HINTS`.
- **Ability hooks:** `J.POWERS[key] = { action, press(p, slot), hold, tick(p, i), ground(p), off(p), cool(p), back(...), front(...) }`.
- **Enemies:** enemies receive `hit(kind, src)` with kind = the ability key. Heavy kinds `hammer`, `stone` and `bomb` retry a `'block'` result as `'pound'`. Bosses get `hitByPower(kind, dmg, src)` if they have it, otherwise `hit(kind, src)`.
- **Exports:**
  - `J.Blast` — `new J.Blast(level, x, y, radius)`
  - `J.powerStrike(L, box, kind, src, dmg)`
  - `J.DroppedPower`
  - `J.hudSlots.draw(ctx, L, x, y)`
  - `J.powerLook(a, b)`
  - `J.sfx2(name)`
- **Jamie poses used when `J.JAMIE_POSES` has them (fallbacks otherwise):** `dance1`–`dance4`, `front`, `thumbsup`, `swim1`, `swim2`, `swing1`, `swing2`, `hang`, `cast`, `surf`, `stone`.
- **Level clear:**
  1. Bell.
  2. Walk a few steps.
  3. Dance on the beat of the `clear` song (frames 36–216).
  4. Face the camera.
  5. Thumbs-up at frame 228.
  6. world.js ends the level at 300.
