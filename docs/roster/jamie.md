# Jamie (src/art_jamie.js)

Preview: `node tools/shot.js "file://$PWD/tools/poses.html?s=6" out.png 1700 1200`
(every pose enlarged with the 10x22 box, run / walk / idle / dance / clear-routine / climb previews
at game speed, every power-up palette, every head and the HUD icon, tiny Jamie). `?p=dance1,thumbsup`
shows only those poses, `?v=flame` a palette, `?flip=1` facing left, `?hand=1` marks the grip point.

## Design
Auburn hair swept up and back into a **man bun** at the crown, over a **buzzed undercut**: the
sides and back are a flat, cool stubble tone (`d` / `D`) with the ear showing, clearly darker and
greyer than the long hair on top (`H h y z`). Light jaw stubble (`u`). Teal jacket over a white tee,
jeans, chunky red sneakers, long orange scarf (player.js draws the tail and the knot over the
collar). The bun is a separate sprite that lags a pixel behind the head (run, jump, land, idle).

## Interface (unchanged)
* `J.drawJamie(ctx, pose, x, y, {flip, variant, sx, sy, scale, alpha, sil, over, scarf: 'blow'|'hang', t})`
  draws with the feet centre at (x, y) and returns the layout.
* `J.jamiePose(pose, over)` -> `{ legs, torso, head: {x, y}, neckY, squash, hand }` relative to the
  feet (unflipped: mirror x when facing left). `hand` = grip point of the front arm (thrown /
  held / hooked things); thumbsup: the thumb, hang: the raised hand, swing1/2: the grip.
* `J.JAMIE_POSES[pose].l` is the legs sprite (player.js swaps legs for throw-while-running).
* Palette keys (power-up variants): jacket `J j i k`, scarf `R r q`, tee `t T`, jeans `P p n`,
  sneakers `B b c w`. Variant `'jstone'` = grey statue palette (use with the `stone` pose).

## Poses (`J.JAMIE_POSES`)
* idle, idle2 (breath: chest sinks, bun lags), blink
* run1..run6: contact, down, passing for each leg (the hips bob 8 / 7 / 9 px above the ground)
* jump, peak, fall, skid, crouch, lookup, wall, pound, dash, throw, hold, holdfall
* climb1, climb2 (from behind), hurt, sad (game over), win (arms up, joyful)
* Level clear: **dance1** (hip pop right, arm up), **dance2** (bounce, both arms up),
  **dance3** (hip pop left), **dance4** (spin: seen from behind, arms out), **front** (facing the
  camera, feet apart), **thumbsup** (big grin + wink, hand on hip, thumb out to the side).
  Suggested timing: dance 1-2-3-4 at 12/10/12/8 frames (dance2 bends the knees, so the body
  bounces a pixel), loop twice, `front` ~24 frames, then `thumbsup` until the fade.
* Abilities: swim1 / swim2 (breaststroke glide / pull + kick), swing1 / swing2 (two-handed
  overhead wind-up / follow-through), hang (one arm up, reeled by a hook), cast (arm thrust
  forward), surf (surfer stance), stone (rigid statue; draw with variant 'jstone').

## Other sprites
* `j_head` = HUD lives icon (14x13, with the bun). Heads: j_head, j_head_blink, _hurt, _happy, _up,
  _grit, _shock (side); j_head_front, j_head_front_blink, j_head_grin (wink), j_head_joy (eyes
  shut, smiling) (front); j_head_back. Each has a `_nb` twin without the bun.
* Tiny Jamie (anchored at the feet): j_tiny_idle, j_tiny_run1, j_tiny_run2, j_tiny_jump.
