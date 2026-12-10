# Effects roster (src/fx.js, src/world.js, src/art.js, entity base classes)

Everything takes world-pixel coordinates and the Level first. Particles are pooled and capped
(600), so the helpers are safe to call often.

## J.fx (src/fx.js)
| call | what |
|---|---|
| `J.fx.explosion(L, x, y, size=1, {colors, smoke, quiet, flash})` | flash of light, fireball puffs then smoke, streaks, embers, ring, camera trauma. size 0.5 pop, 1 bomb, 2.5 boss |
| `J.fx.shockwave(L, x, y, r=28, color='#fff', color2)` | fat expanding impact ring |
| `J.fx.flash(L, color='#fff', frames=6, alpha=0.6)` | full-screen flash, steps down (= `L.flash`) |
| `J.fx.confetti(L, x, y, n=24, {colors, speed, angle, spread, life})` | popper burst that flutters down |
| `J.fx.confettiRain(L, n=50)` | confetti drifting down across the view |
| `J.fx.lightning(L, x0, y0, x1, y1, {color, life, width, forks, quiet})` | jagged flickering bolt (visual only; lights dark rooms). Returns the bolt entity |
| `J.fx.fireworks(L, x, y, {color, delay, rise, size})` | rocket climbs `rise` px, bursts (kept inside the view) |
| `J.fx.celebrate(L, x, y, volleys=6)` | fireworks volleys + confetti (grand chime, boss defeat) |
| `J.fx.trail(L, x, y, kind, color)` | one puff of a trail; call every few frames. kinds: `spark fire ice magic smoke star bubble glow` |
| `J.fx.slowmo(L, frames)` | half-speed world (= `L.slowMotion`); presses during skipped ticks are kept |
| `J.fx.shake(L, trauma)` / `J.fx.punch(L, dx, dy)` | camera trauma 0..1 / one-way jolt that springs back |
| `J.fx.hitSpark(L, x, y, color, size=1)` | starburst + streaks for any blow that lands |
| `J.fx.poof(L, x, y, size=1, colors)` | cartoon smoke puff with stars |
| `J.fx.rays(L, x, y, n, colors, speed)` | long light streaks flying out |
| `J.fx.gemBurst(L, x, y, colors)` | treasure collect: glow, rays, ring, stars, shards, tint flash |
| `J.fx.splash(L, x, surfaceY, liquid='water', power=1)` | droplet column, ripples, steam (lava) |
| `J.fx.dustLand(L, x, feetY, w)` | twin puffs kicked sideways by a landing |

Level: `L.flash(color, frames, alpha)`, `L.slowMotion(frames)`, `L.hitstop(n)`, `L.shake(px, frames)`,
`L.cam.addTrauma(t)`, `L.cam.punch(dx, dy)`, `L.lockX` / `L.lockY` (camera eases onto and holds that frame).
`L.popText`, `L.popScore`, `L.dust`, `L.sparkle` as before (now drawn with smoke/star particles).

## Particle types (`L.particles.add({...})` returns the live particle or null; `burst(x, y, n, opts)`)
Common fields: `x y vx vy g life color size drag fade shrink type delay(frames before it appears) onDone(fn)`.
- (none) square · `sprite` (sprite, flip, variant) · `ring` (r0, r1) · `text` · `debris` (color2) — unchanged
- `spark` velocity-stretched streak, white-hot head (`len` = streak length factor)
- `smoke` growing dithered puff that fades in 4 steps (`size` = radius)
- `star` four-point twinkle (`size` 2 = big) · `glow` additive dithered disc (`size` radius, `shrink`, `fade`/`alpha`)
- `leaf` / `petal` / `confetti` flutter (two-tone via `color2`) · `shard` tumbling fragment (`color2` dark side)
- `bubble` rising ring that pops · `ember` cools white→red, flickers (`glow:false` to not light dark rooms)
- `ghost` afterimage of Jamie's current frame (silhouette in `color`), drawn beneath the entities
- `shock` fat ring (r0, r1, color2) · `pow` impact starburst (`size`) · `ripple` flat ring on a liquid (r0, r1)
- `fly` sprite that homes to screen point (`tx`, `ty`) e.g. coins to the HUD
Any particle with `glow: true` lights dark rooms.

## Ambient layers (background style `particles: 'rain,fog'`, or `room.def.ambient`; '' = none)
`snow rain embers ash leaves petals confetti dust motes pollen spores sand fireflies bubbles stars bats sparkle`
plus specials `fog`, `lightning` (sky bolt + flash + `J.audio.play('thunder')`), `sparks`. Unknown names are
ignored. Swim rooms (`def.swim`) always get `bubbles`, a cool tint and caustic light. `room.def.wind` adds wind.
Background style flags: `heat: true` (heat shimmer over the far scenery), `shafts: true`.

## Liquids
`J.LIQ`: `water sea lava swamp acid choco poison ink` ([deep, body, light, foam]). Room liquid =
`room.def.liquid`, else `theme.liquidWanted`, else `theme.liquid` (`J.liquidOf(room)`). Lava/acid/poison
glow; lava rooms get heat haze; anything entering a liquid splashes.
Prop: `waterfall:hTiles:wTiles:liquid` (e.g. `m.e(x, y, 'waterfall:6:2')`, top-left tile; decorative).

## Entity hooks
- `e.light` (radius) + `e.lightColor` (bloom colour) + `e.glow = false` (no bloom) + `e.lightA`
- shadows: enemies with gravity, items, Jamie automatically; `e.shadow = true` opt-in, `e.noShadow`, `e.shadowW`
- Enemy: `squash(sx, sy)` (eases back), `spawnIn(frames=16)` (puff + grow-in, harmless meanwhile),
  `deathStyle = 'poof' | 'spin'`, `poofColor`, `noSquash`. Defeats: white flash, hit-stop, poof (stomp/fire)
  or tumbling spin (bump/star/shell/dash) with score pop; `flat` frames still used for stomps.

## J.art (src/art.js)
`J.art.draw(ctx, name, x, y, {flip, sx, sy, alpha, sil, scale, variant, rot, tint, tintA, outline, glow, glowR, glowA})`
- `rot` 0/90/180/270 (clockwise, about the sprite centre) · `tint` colour laid over at `tintA` (0.5)
- `outline` colour of a 1-px outline behind the silhouette · `glow` colour (or true) additive halo, `glowR` radius
- all derived sprites cached. `J.art.anim(names, t, rate)` → frame name. `J.art.glow(r, color, strength)` cached
  additive disc; `J.art.drawGlow(ctx, x, y, r, color, strength)`.
- `def(name, pal, grid, {selout: true})` (or `J.art.SELOUT = true`) shades the lit outline edge. Tested on the
  roster: not clearly better with the existing coloured outlines, so it is off by default.

## Added in the feel pass
* `J.fx.glint(L, x, y, size)`: a 4-point star glint particle (`glint`), used on the clear-routine thumbs-up.
* `J.fx.dustLand(L, x, y, soft)`: `soft` gives the small puff used on every soft landing.
* Sound `thumbs`: the thumbs-up sting at the end of the level clear.
* Flashes through `L.flash` / `J.fx.flash` are already scaled by `J.flashK()` (reduced-flash option): don't scale again.

## Added in the round-2 polish pass
* **Pop-up words stack.** `L.popScore` and `L.popText` go through `L.popWord(x, y, text, life, color)`.
  A pop that would touch a live one is lifted above it, 8 px a line (10 px when either word has a
  backing strip), tested over the whole rise, so a multi-kill reads 200 / 200 / 200. Only pops made
  this way (particle field `stack: true`) take part; raw `particles.add({type: 'text'})` is unchanged.
  A thunder kill's score starts 16 px above the foe, clear of the strike flare.
* **Dark rooms** (`room.dark`):
  * The top 2 px of every terrain top (solid tiles, one-ways, fake walls, sand; not spikes or hidden
    blocks) are lit to the first darkness band, so floors and ledges read outside the light.
  * Pickups are drawn again over the darkness at 75 %. Opt in with `e.pickup = true` (coins and
    power-up items have it). `e.drawLit(ctx, cx, cy)`, when given, replaces `draw` for that redraw.
* **Touch margin.** When the camera runs left of x = 0 in a room wider than the screen (Jamie kept
  clear of the d-pad), the parallax shows there and the room's edge column carries on over it
  (`L.edgeColumn`: per tile row it copies the first inner column that matches column 0, so no seam).
  Rooms narrower than the screen are still framed in #140c1c.
* **Thunder strike flare** (`ThunderBolt.strikeFlare`, abilities.js): an indigo-rimmed impact star held
  through the hit-stop, then eight detaching rays, three crackling arcs and a spreading ring. A foe
  killed by thunder (`dieKind === 'thunder'`) flickers white / itself / electric blue as it tumbles.
* **Walk cycles.** Acorn, imp, cactus and spider play all four walk frames (acorn `animRate` 8, imp 6,
  cactus 12, spider 6, so feet don't slide). Two-frame walkers keep the synthetic 1 px bob.
* **Fog** (ambient `fog` / `mist`) draws in the back pass, between the parallax and the terrain: it
  hangs in the scenery and never washes over the ground, Jamie or pickups.
