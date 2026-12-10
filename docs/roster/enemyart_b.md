# Enemy art, set B (src/art_enemies_b.js)

Castle/lava, snow, beach/sea, sky/factory and desert enemies. Gameplay is unchanged:
every existing sprite name is kept, sprites face right and sit bottom-centre on the
hitbox. Numbered frames past the ones a class lists are picked up automatically as
its cycle (Enemy constructor).

| kind (spec) | hitbox | frames now defined | notes |
|---|---|---|---|
| `guard` | 14x24 | `e_guard1-4` (walk, 2/4 = raised passing pose), `e_guard_flat`, `e_guard_bare1-4` | bare set = helmet knocked off (needs change 3) |
| `wisp:r:speed:phase` | 12x14 | `e_wisp1-6` | flame tongue licks round the cycle |
| `imp` | 12x14 | `e_imp1-4`, `e_imp_throw` | real walk (14x19): contact (both feet down, body low), passing (body up 1 px, swinging foot lifted 2 px), contact with the legs swapped, passing; the hand and the arrow tail swing against each other. Built from the shared head plus leg, tail and hand blocks. throw holds the fireball overhead |
| `magma:wait:height` | 12x12 | `e_magma1-4` (round, stretch, drip, squash), `e_magma_fall1-2` | fall frames need change 2 |
| `shade` | 12x14 | `e_shade1-4` | hem hangs 3 px below the hitbox; 2/3 bob the hood up 1 px |
| `penguin` | 12x14 | `e_penguin1-4`, `e_penguin_slide` | |
| `yeti` | 16x18 | `e_yeti1-4` (contact, passing, contact, passing), `e_yeti_throw` (22 wide, ax 11), `e_snowball` | |
| `icicle` | 8x14 | `e_icicle`, `e_icicle_shake` | anchored top-centre |
| `crab` | 18x11 | `e_crab1-2` walk, `e_crab3-4` claws-up snap (played while paused) | |
| `puffer:wait:r` | 12x10 | `e_puffer1-4`, `e_puffer_big` | |
| `gull` | 16x9 | `e_gull1-4` (up, level, down, level) | hitbox now sits on the body (ay 13) |
| `jelly:range` | 12x14 | `e_jelly1` glide, `e_jelly2` squeeze, `e_jelly3` in-between | jelly3 needs change 5 |
| `nimbo` | 24x12 | `e_nimbo1`, `e_nimbo2` (charge flash), `e_nimbo3` (blink) | blink needs change 4 |
| `gearbot` | 14x16 | `e_gearbot1-4` (key turns, antenna bobs), `e_gearbot_flat` | |
| `zap[:ccw]` | 10x10 | `e_zap1-4` | |
| `devil:range` | 14x22 | `e_devil1-6` (lathed in code) | |

## Requested code changes (files I do not own)

1. **Bug, src/player.js:** `Player` has `get cx()` but no `cy`, yet Shade, Penguin, Puffer, Scarab
   (entities.js lines ~759, 790, 974, 1047) and boss.js:365 read `p.cy`. It is `undefined`, so a
   Shade's `y` becomes NaN as soon as it wakes and it vanishes. Penguins never slide, puffers never
   puff up and scarabs never hop. Fix: add `get cy() { return this.y + this.h / 2; }` after `get cx()`.
2. **Magma (entities.js `Magma.draw`):** as the first line after `if (this.inLava) return;` add
   `if (this.vy > 0 && has('e_magma_fall1')) { this.drawFrame(ctx, cx, cy, Math.floor(this.t / 4) % 2 ? 'e_magma_fall2' : 'e_magma_fall1'); return; }`
   so the blob falls upright with flames trailing up, not with its face upside down.
3. **Guard (`Guard.onHurt`):** add
   `this.frames = fr('e_guard_bare1', 'e_guard_bare2', 'e_guard_bare3', 'e_guard_bare4');`
   so the guard is bare-headed after the helmet particle flies off.
4. **Nimbo (`Nimbo.frameName`):** replace the idle result with
   `(Math.floor(this.t / 8) % 24 === 0 && has('e_nimbo3') ? 'e_nimbo3' : 'e_nimbo1')` (a slow blink).
5. **Jelly (`Jelly.frameName`):**
   `const ph = (this.t % 120) / 120; return ph < 0.15 ? this.frames[1] || this.frames[0] : ph < 0.3 ? this.frames[2] || this.frames[0] : this.frames[0];`
6. Optional, Yeti: spawn the snowball at `this.y - 8` instead of `this.y - 2`. That is where
   `e_yeti_throw` holds it.

The 1 px walk bob in `Enemy.draw` only applies to 2-frame walkers. Every walker here now has
4 frames, and the raised passing frames carry the bob.
