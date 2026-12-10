# Abilities roster

Jamie holds **two ability slots**: `player.powers = [slot1, slot2]`. `player.power` still reads slot 1, and `player.has(key)` checks both slots. Passive abilities in both slots work at the same time. Lantern is not a slot item: it is a separate passive (`player.lantern`).

Put an ability in a block with `m.lucky(x, y, '<key>')`. A pickup:
- fills the empty slot;
- if both slots are full, replaces the slot Jamie chooses: **hold Item 1 (X) or Item 2 (C) while touching the pickup** to replace that slot; otherwise the **older** ability goes (`player.outSlot()`). The old one tumbles down out of its HUD box and pops out behind Jamie as a `J.DroppedPower` for about 3 seconds, and he can pick it back up;
- gives 2000 points if Jamie already holds that ability.

With both slots full, the HUD marks the "next out" slot (dimmed box, small red arrow under it) while an ability pickup is on screen, and tiny X / C chips pop up over the pickup when Jamie is close (the underlined chip is the slot that goes if he touches it now).

A hit knocks off only the most recently picked-up ability.

Each of the 15 new abilities also opens one **ability lock** that nothing else opens (hard rock, bomb wall, glass wall, laser grid, pressure plate, ...). See [locks.md](locks.md) for the spec strings.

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
| thunder | Thunder Rod | yes | short thick bolt (7 tiles, 50-frame cooldown) zaps the **2 nearest** foes in line and ends at the second; bumps the ? block it ends on; does **not** light dark rooms (that is the Lantern) | pairs of foes; **conduit** lock |
| boomerang | Boomerang | yes | long looping throw (about 6 tiles out, curling back on the far side); hold UP or DOWN to aim; hits foes going and coming back, flying through them; bumps ? blocks; does **not** grab coins (the yo-yo grabs) | blocks out of reach; **cornerswitch** lock (its curve reaches round corners) |
| bomb | Bomb Bag | yes | lobbed bomb with a 36 px blast; hurts foes, breaks armour; thuds and drops at walls | bricks `b` and cracked `x` in a radius; **bombwall** lock |
| grapple | Grapple Hook | yes | hook flies up and forward (UP = straight up) up to 124 px; reels in to ledges; on a **hook ring** Jamie swings (pump left/right, jump to let go with the swing's speed) | ledges up to ~7 tiles; crossing liquids; **hookring** lock |
| drill | Drill Mitts | yes | dash that bores through walls; DOWN+B in air dives down | bricks `b` and cracked `x` (sideways and down); the only thing that bores **bigrock**; stops at other hard/used blocks |
| cloud | Cloud Shoes | yes | in mid-air, spawns a cloud that **drifts the way Jamie faced** (a slow ferry, ~3 s, once per airtime); it parks against walls | long gaps and liquids (the rocket goes up; the cloud goes across) |
| cloak | Shadow Cloak | yes | phases through foes and hazards for a moment | crowded corridors; the only safe way through a **lasergrid** |
| bubble | Bubble Wand | yes | traps a foe in a bubble that floats up; Jamie can bounce on bubbles | make a foe into a platform |
| stone | Stone Skin | yes | DOWN+B or B in air: a statue for **at most 70 frames** (cracks near the end), then a 90-frame rest. Immune to harm while a statue; crushes foes; sinks in water | falls of more than 5 px/frame break `b`/`x` below; the only weight that holds a **plate** down |
| gale | Gale Horn | yes | gust cone pushes foes back and reflects shots | shot-heavy rooms, wind; spins a **pinwheel** |
| seed | Seed Pouch | yes | plants a 5-tile climbable beanstalk that withers later; on a **soil** patch it grows a 10-tile stalk that stays | heights up to 5 tiles (10 from soil) |
| blink | Blink Charm | yes | teleports up to 4 tiles forward, through walls up to 2 tiles thick | thin walls (1–2 tiles), gaps; the only way through a **glasswall** |
| hammer | Mighty Hammer | yes | overhead smash (crescent smear) breaks armour; impact shockwave, cracked-ground decal and a rock-shard ground wave | bricks `b` and cracked `x` in front; drives **peg** locks down |
| buddy | Buddy Bird | – | companion **carries** one coin at a time back to Jamie (not a magnet) and pecks foes; the only thing that posts a coin into a **birdslot** (from the purse if it carries none) | out-of-reach coins; **birdslot** lock |
| surf | Surf Board | – | skims across water, lava and goo | crossing liquids; the only way upstream on a **current** |

**Gating cheatsheet:**
- **Cracked `x`:** bomb, drill, hammer, stone (long fall), dash, hardhat pound.
- **Bricks `b`:** bomb, drill, hammer, stone, hardhat.
- **Liquids:** surf, cloud, grapple, blink.
- **Heights:** seed (5 tiles; 10 from soil), grapple (~7), rocket, jetpack, pogo.
- **Long gaps:** cloud (drifts across), grapple rings, blink, jetpack, umbrella.
- **Only-this-ability locks:** see [locks.md](locks.md). One thing only each new ability does: thunder `conduit`, boomerang `cornerswitch`, bomb `bombwall`, grapple `hookring`, drill `bigrock`, cloak `lasergrid`, stone `plate`, gale `pinwheel`, seed `soil`, blink `glasswall`, hammer `peg`, buddy `birdslot`, surf `current`. Cloud and bubble have no lock: the cloud is the only ride that carries Jamie sideways across a long gap at a fixed height, and the bubble is the only way to turn a foe into a platform.

**Juice rules:** hit-stop and shake only when an ability touches something (a foe, a block, a lock). A whiff is at most a 1 px camera punch. Using cloak, blink, stone or the grapple does not freeze the game. Full-screen tints are multiplied by `J.flashK()`.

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
  - `J.hudSlots.draw(ctx, L, x, y)`, `J.hudSlots.pickHint(ctx, entity, camX, camY)` (the X / C chips over a pickup)
  - `J.locks` (locks.js): `hit(L, box, kind, src)`, `bore`, `boltEnd`, `ringFor`, `soilAt`, `slotFor`, `blinked`, `open(L, room, id, frames)`, `isOpen`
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
