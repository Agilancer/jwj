# Enemy set C: Whispering Wilds (world 3) and Spookmoor (world 4)

Code: `src/enemies_c.js`. Art: `src/art_enemies_c.js` (all sprites are named `ec_*`). Place enemies with
`m.e(x, y, 'kind:arg:arg')`. Numbers are tiles unless a unit is given. Args can be left out or left
empty (`'voltel::0.5'`). Every enemy wakes when it comes on screen, as the base class does.

Hit reactions shared by the whole set:
* Ice freezes any of them into a cube, the same as the base class does.
* Unknown hit kinds go through the base damage path (1 damage).
* "Heavy" kinds (`bomb`, `hammer`, `drill`, `stone`, `thunder`) get through the Tiki's crown, the
  weeping mask's thorns, a shy Shygeist and a buried Grabber. Light kinds (`boomerang`, `gale`,
  `bubble`, `buddy`, fire, yo-yo) don't.

## World 3: Whispering Wilds

### `chomper[:range]` Snapjaw (piranha). Hitbox 18x13, sprite 28x22. Underwater.
* **Behaviour:** patrols within ±`range` (default 4) of home inside liquid tiles. When Jamie comes
  within about 6 tiles across and 3.5 tiles up or down, it gnashes for 0.55 s (bubbles and two ticks),
  then lunges in a straight line at where he is (about 6 tiles). After that it floats dizzy for
  1.4 s and swims home.
* **How to beat it:** dodge the lunge, then bop it while it is dizzy. A stomp or any attack kills it (1 hp).
* **Placement:** put it inside liquid, ideally in swim rooms, with at least 3 tiles of open water
  around its patrol. The lunge stops at walls and at the surface. In a non-swim room it only
  attacks a Jamie who is within 1.5 tiles of its height. If you place it in open air (not in liquid) it swims through the air like a
  flying fish. That is meant for haunted "air aquarium" rooms only.

### `voltel[:length[:phase]][:v]` Voltel (electric eel). Head 14x10, body trails about 35 px. Underwater.
* **Behaviour:** laps a racetrack lane centred on its tile at a constant speed. The lane is
  `length` tiles long (default 5) and 18 px tall, and its long body follows the lane. Add `v` for
  a vertical lane. Every 5.3 s it charges: 0.6 s of warning (flicker, sparks and three ticks), then
  1.3 s lit up, when the whole body shocks, it is spiky, and yo-yos fizzle on it.
  `phase` (0 to 1) moves its start position on the loop and its charge timing, so you can stagger
  several eels.
* **How to beat it:** stomp or hit it while it is dark. While it is lit, stay away from the whole body.
* **Placement:** it ignores walls, so keep a liquid area (`length`+2) x 3 tiles clear. Two eels with
  phases 0 and 0.5 make a good "swim through the gap" gate.

### `shellback[:range[:speed[:phase]]][:v]` Shellback (friendly turtle ferry). 22x10 platform, sprite 34x20. The helpful enemy.
* **Behaviour:** a rideable moving platform that floats on a liquid surface. It ferries
  `range` tiles (default 5) to the RIGHT of its tile and back, with eased ends. One round trip
  takes 8.7 s divided by `speed` (default 1). `phase` is in radians. It dips when Jamie lands on it.
  Under the waterline it is drawn see-through, with ripples at the waterline.
  With `v` it rises `range` tiles and sinks back (use it in vertical swim shafts or as a lift).
* **How to beat it:** it is harmless and cannot be hurt. Hits just make it blink.
* **Placement:** put it on the liquid-top (`~`) row, or on the row just above, and it snaps
  down onto the surface. Keep the route clear of solid tiles (it does not collide).
  Jamie's feet stay above the surface, so it is safe in rooms where the liquid kills.

### `cocomonk[:vine]` Cocomonk (vine-swinging monkey). Hitbox 14x20, sprite 26x32.
* **Behaviour:** swings on a vine `vine` tiles long (default 2.5) that hangs from the top of its
  tile. Every 2.5 s, when Jamie is within about 11 tiles, it holds a coconut overhead for 0.55 s
  (sparkles and two ticks), then lobs it in an arc toward him.
* **How to beat it:** dodge the coconuts, or **stomp a coconut**. The coconuts are stompable, and a
  bounce off one with JUMP held is higher than a normal jump: that is the way up to bop the
  monkey (1 hp). Fire and yo-yo also work.
* **Placement:** put it on the row directly under a solid ceiling tile (needs a ceiling). The best
  height is a ceiling 6 to 7 tiles above the floor, so a coconut bounce reaches the monkey. Give it
  a few tiles of floor to throw at.

### `bogglob` Bogglob (splitting mud slime). Hitbox 22x16, sprite 28x22. Also `globlet` (10x8).
* **Behaviour:** hops toward Jamie every 1.5 s. It squats as a warning, and it will not hop off a
  ledge. Any hit (stomp, fire, yo-yo, dash or the new kinds) **splits it into two Globlets**,
  which fly apart. They are harmless for 0.4 s and then hop about on their own.
  `bump`, `shell`, `star` and `mega` kill it outright.
* **How to beat it:** stomp it, then stomp or avoid the two globlets.
* **Placement:** flat ground, 6 tiles or more. You can place `globlet` on its own as small hopping fodder.

### `fuzzpede[:floor]` Fuzzpede (ceiling caterpillar). Hitbox 20x10, sprite 30x18.
* **Behaviour:** crawls along the underside of a ceiling and turns at its edges and at walls. When
  Jamie passes under it (within 1.5 tiles across), it wiggles for 0.45 s, then curls into a
  spinning ball and drops. It sits dizzy for 1 s, then walks the floor and turns at ledges.
  With `floor` it starts out walking the floor.
* **How to beat it:** keep moving under it, then stomp it once it lands (1 hp).
* **Placement:** put it on the row directly under a solid ceiling. Ceilings 4 to 8 tiles above the
  floor work best, with a run of ceiling at least 3 tiles long.

### `puffseed[:rise[:delay]]` Puffseed (rising dandelion bounce pad). 18x10, sprite 22x26. Helpful.
* **Behaviour:** a harmless seed that floats up from its root (its tile), `rise` tiles (default 6)
  at 25 px/s. It pops at the top and grows again at the root 1 s later.
  `delay` (in seconds) holds back its first rise.
* **How to use it:** bounce on it for a spring jump (much higher with JUMP held). The seed then
  pops. Hits just pop it.
* **Placement:** a column of 2 or 3 seeds with delays 0 / 1.5 / 3 gives a "rising staircase" over a
  pit or up a shaft. Keep the rise path clear.

### `tiki` Tiki Stomper (mini-heavy, 3 hp). Hitbox 18x25, sprite 28x38.
* **Behaviour:** stalks Jamie slowly. Its burning crown makes it spiky and fireproof, and light
  attacks clink off it. Every 2 s or so it crouches for 0.55 s (dust and stomp sounds), then
  leap-slams toward Jamie. The landing sends a **shockwave along the ground both ways** (jump over
  it) and **snuffs the crown**, leaving it dizzy and smoking for 1.7 s. That is the punish window: it
  can be stomped (1 hp per stomp), and then it lights its crown again.
* **How to beat it:** jump the shockwaves, then stomp it during each dizzy spell. That takes 3 slams.
  Heavy kinds hurt it at any time.
* **Placement:** flat arena floor 8 tiles wide or more, with no low ceiling (the leap is about
  4 tiles high). The shockwaves stop at ledges and walls.

## World 4: Spookmoor

### `shygeist` Shygeist (shy ghost). Hitbox 16x17, sprite 26x26.
* **Behaviour:** drifts after Jamie, through walls, while he faces AWAY from it. When he looks at
  it, it covers its face, freezes, turns see-through and cannot be hit. Touching it still hurts.
  It peeks for a moment before it comes on again. While shy it stays at least 78% opaque, with a
  solid outline drawn on top (`ec_shy_*_ol`), so it can still be seen against dark skies.
* **How to beat it:** let it come in while you face away, then jump and come down on it while
  still facing away (it can't hide from what it can't see). Or just face it and walk off.
  Heavy kinds hit it even while it is shy.
* **Placement:** open rooms (manor halls, graveyards). Two of them from opposite sides make a
  "which way do I look?" puzzle.

### `jacko[:edge]` Jack-o'-Trot (pumpkin walker). Hitbox 16x15, sprite 24x24.
* **Behaviour:** waddles along and does a startled hop when Jamie is close in front of it. When it
  is defeated (squashed, burnt, yo-yo'd... but not frozen), it **leaves a green witch-flame** on
  that spot for 3.8 s. The flame is harmless for the first 0.4 s and flickers before it goes out.
  It falls onto the ground and goes out in liquid. Add `edge` to make it turn at ledges.
* **How to beat it:** stomp it and keep moving. Don't stomp it on a ledge you have to walk across next.
* **Placement:** pumpkin patches. Put it on narrow paths and one-tile bridges, so the flame
  becomes a timing hazard.

### `grabber[:range]` Grave Grabber (burrowing hand). Hand 12x26 when up, sprite 22x32, plus a 26x12 mound.
* **Behaviour:** a dirt mound that tunnels after Jamie along the ground, staying within `range`
  tiles (default 6) of its tile. When it sits under him it rumbles for 0.55 s (dirt spray), then a
  zombie hand bursts 26 px up. The hand holds for 1.25 s, clenches into a fist and sinks again.
* **How to beat it:** step away from the rumble, then stomp the hand while it is up. A ground pound
  (or a heavy kind) also hits it underground.
* **Placement:** put it on the air tile above flat solid ground. It will not tunnel over gaps,
  liquid or walls. Graveyards: place it between tombstones.

### `vanish[:leash]` Mr. Vanish (teleporting magician). Hitbox 16x24, sprite 30x36, 2 hp.
* **Behaviour:** pops in beside Jamie (4 to 7 tiles to one side, slightly above him, never inside
  walls, and always within `leash` tiles of home, default 10). It fans three cards overhead for
  0.55 s (sparkles and two ticks), then throws a 3-card spread at him. The cards are slow and pass
  through walls. It lingers for about 1.4 s, then vanishes in a puff and reappears somewhere else. It
  can't be touched or hit while vanished or appearing.
* **How to beat it:** hit it twice. Each hit makes it vanish at once.
* **Placement:** manors and opera halls. Give it a room at least 14 tiles wide. `leash` keeps it in
  one area.

### `bonestack[:n]` Bonestack (stack of skulls). Hitbox 14 x (13n+1), each skull sprite 22x26.
* **Behaviour:** a tottering tower of `n` skulls (1 to 4, default 3) that walks and turns at ledges.
  Each hit knocks the top skull off, so the stack gets shorter and faster. The last skull panics
  and hops. It has hp = `n`.
* **How to beat it:** stomp it `n` times (or any attack). A tall stack is also a wall to jump over.
* **Placement:** graveyards. A 4-stack is 53 px tall (more than 3 tiles), so make sure Jamie can
  get above it.

### `cuckoo[:reach[:delay]][:r]` Cuckoo Clock (spring-bird clock). Clock 28x36 (scenery), bird 14x11.
* **Behaviour:** the clock ticks for 1.8 s, glares for 0.55 s (fast ticks, door creak), then punches
  its bird out sideways on a spring, `reach` tiles (default 3). It holds there for about 1 s, then
  pulls back. The clock itself can't be hurt. The **bird is both the hazard and the weak point**:
  stomp it (or hit it) while it is out, and the clock breaks for good. It punches left; add `r` to
  punch right. `delay` (in seconds) shifts its timing.
* **How to beat it:** jump over the punch, or come down on the bird while it is out.
* **Placement:** put it on the row Jamie stands on, with its back against a wall or pillar. It
  stands on the floor, and the bird strikes at chest height. Placed higher, it hangs on the wall
  with a pendulum below, and the bird becomes an overhead hazard or a stepping stone. It looks
  best in front of a background wall. Clocktower: stagger several with `delay`.

### `masks[:radius[:drift]]` Opera Masks (tethered pair). Each 14x16, sprites 24x28.
* **Behaviour:** two masks on a ribbon tether orbit the centre of their tile at `radius` tiles
  (default 2). The orbit centre sways ±`drift` tiles (default 0). One mask laughs (gold, soft) and
  the other weeps (blue, with a crown of thorns: spiky, and attacks clink off it). Every 6 s they
  spin edge-on for 0.65 s (ticks) and **swap faces**.
* **How to beat it:** stomp or hit the laughing one, and both shatter. Watch for the spin before you
  commit. Heavy kinds break through the thorns.
* **Placement:** opera house balconies and open air. Leave a clear circle of (2 x radius + 2)
  tiles. One spec places the pair.

## Notes for integrators
* All sprites start with `ec_`. Every mover has a 4-frame cycle and its own warning, attack, hurt
  and defeat frames. The raster helper used to draw them is exported as `J.artKitC`.
* `J.registerEnemy` kinds: chomper, voltel, shellback, cocomonk, bogglob, globlet, fuzzpede,
  puffseed, tiki, shygeist, jacko, grabber, vanish, bonestack, cuckoo, masks.
