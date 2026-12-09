# Jump World Jamie — Design Document

A 2D side-scrolling platformer (10 levels, 36 enemy types, 2 bosses) starring **Jamie**, built for
phones in **landscape** with an on-screen d-pad and buttons (keyboard and
gamepad also supported). Pure HTML5 Canvas + Web Audio, no external assets:
every sprite, tile, background, font, sound effect and song is authored in code.

---

## 1. Research notes → design rules

| Source / idea | What we take from it |
|---|---|
| **SMB World 1-1** (Miyamoto via Eurogamer 2015, Wikipedia "World 1-1") | Teach with zero text. First enemy approaches slowly on flat ground; the first block row is placed so a hesitant player still meets the power-up; obstacles of rising heights teach variable jump; pits with floors let players fail safely; secrets (hidden 1-up, bonus room) reward replay. |
| **Kishōtenketsu / 4-step design** (Hayashida; GMTK "Super Mario 3D World's 4 Step Level Design") | Each level is built on one gimmick: **Introduce** it safely → **Develop** it with mild risk → **Twist** it (recontextualise) → **Conclude** with a short test, then the goal. |
| **SMB3 lessons** (GameDev.net series) | Optional risk/reward routes, mechanics taught in controlled settings, hidden blocks, alternate paths that let skilled players skip sections. |
| **Shovel Knight / Yacht Club** | "Introduce, extrapolate, shuffle away, revisit." Design screen-by-screen around exact jump metrics. Keep the move set small enough to internalise quickly. Gradual ramp, no wild spikes. |
| **Celeste forgiveness** (Maddy Thorson) | Coyote time (~0.1 s), jump buffering, half-gravity at the jump apex while jump is held, corner correction on head bonks, generous hitboxes for hazards vs. the player. |
| **"Building a Better Jump"** (Kyle Pittman, GDC 2016) | Jump defined by designer metrics: `g = 2h / t²`, `v0 = 2h / t` (h = apex height, t = time to apex). Separate, heavier fall gravity. Jump-cut on release for variable height. |
| **"Scroll Back"** (Itay Keren, GDC 2015) | Camera window + dual forward focus (look-ahead that only flips after a threshold), **platform snapping** (no vertical follow mid-jump, re-centre on landing), lerp smoothing, hard room bounds. |
| **Secrets** (Rayman Legends analysis by S. Costiuc; Specter of Torment deep dive) | Train the habit early with an easy, obvious secret; then signpost with coin trails, odd gaps, cracked walls, camera edges; give every secret a distinct discovery jingle. |
| **Juice** ("Juice it or lose it", Jonasson & Purho) | Squash & stretch, dust/sparkle particles, short screen shake and 2–4 frame hit-stop on impacts — always subordinate to readability. |
| **Pacing** (G. Smith, "A Framework for Analysis of 2D Platformer Levels") | Levels are chains of *rhythm groups* separated by rest beats (coins, a checkpoint, a vista). Sawtooth difficulty: tension → release, each peak a bit higher. |
| **Touch controls** (Apple HIG game controls; Mikey Shorts case study) | Big, forgiving zones; the d-pad is direction-by-angle with a dead zone (thumb can roll between directions); jump is the biggest button; respect safe-area insets; simplify the move set for phones. |
| **Pixel art** (Slynyrd Pixelblog; animation principles) | Hue-shifted ramps, warm foreground → cool background, low-contrast far layers so the play layer reads first, coloured (not black) outlines, symmetric run cycles, uneven frame timing with holds. |

## 2. Controls

| Action | Touch | Keyboard | Gamepad |
|---|---|---|---|
| Move | D-pad (left thumb) | ← → / A D | D-pad / left stick |
| Look up / enter door / climb | D-pad ↑ | ↑ / W | ↑ |
| Crouch / climb down / ground pound | D-pad ↓ | ↓ / S | ↓ |
| Jump (hold for higher) | **A** (big) | Z / Space / K | South or East button |
| Power action (throw, dash, yo-yo…) | **B** | X / Shift / J | West / North button, bumpers, triggers |
| Pause | ❚❚ (top right) | Esc / P / Enter | Start / Options / + (or Select) |

Controllers work in desktop and phone browsers (Xbox, PlayStation, Switch Pro, 8BitDo,
MFi). Standard-mapping pads use the layout above. For other pads, the d-pad is read from
axes that rest at zero, or from a hat-switch axis. The left stick has a radial dead zone
with hysteresis and the same angle rules as the touch d-pad, so a run never turns into a
crouch. When a pad connects or disconnects, a toast appears. Using a pad on a phone hides
the on-screen controls; a tap brings them back. Losing the pad mid-level pauses the game.
Impacts rumble the pad (dual-rumble) when haptics are on. Prompts and the controls line on
the title and pause screens name the buttons of the pad in use (A / CROSS / B, START /
OPTIONS / +). Holding a direction in a menu auto-repeats.

Movement uses momentum without a separate run button: Jamie builds to full speed
over ~0.2 s. That fits phones, where holding run and jump on one thumb is awkward.
In portrait the game pauses behind a "rotate your phone" card. On Android it
requests fullscreen and a landscape orientation lock on the first tap.

## 3. Feel metrics (16 px tiles, 60 Hz fixed step)

* Top speed 8.8 tiles/s (2.35 px/frame); ground accel 0→max ≈ 0.23 s; skid on turn.
* Jump apex ≈ 4.3 tiles standing, ≈ 4.8 tiles at full speed, in 0.38 s →
  `g_up ≈ 950 px/s²`, `v0 ≈ 360 px/s` (+21 px/s at full run).
  A full-speed jump covers ≈ 7 tiles; required gaps are ≤ 4 tiles except optional routes
  (`tools/reach.js` checks every level with these exact numbers).
* Fall gravity ×1.7; releasing jump clamps upward speed to 2.1 px/frame (variable height);
  half gravity near the apex while held.
* Coyote 100 ms, buffer 117 ms (presses during hit-stop are buffered too), corner correction 5 px,
  stomp bounce (higher if jump held). Crouch only when no left/right is held.
* Camera: forward look-ahead 10 % of view width, flips after ~30 px of travel the other way;
  platform snapping, lerp 10–14 %/frame. The ground line sits low in the frame, like the
  classics: at 80 % of the view height (76 % while the touch controls show), so most of the
  screen is the path ahead and above. Swimming or flying eases to 60 %. On touch every room
  continues 3 rows below its map, and the controls fade to 32 % while Jamie is behind them.
* Springs launch Jamie when he walks into their side (big bounce with JUMP held or
  buffered), so a runner is never dropped into the pit a spring guards.
* Stomp grace: JUMP pressed during the stomp freeze, or up to 10 frames after it, still gives
  the high bounce.
* Display: integer scale only (the scale whose view height is nearest 232 px, within 190–300);
  windows with no such scale get bars.

## 4. Health model

Jamie has **3 hearts**. While holding an **ability** power-up, a hit knocks the
ability off (with a "poof" and invulnerability frames) instead of costing a heart,
the same "armour" role growth plays in classic platformers. Pits are instant
misses. 100 coins = extra life.

## 5. Power-ups (18 collectible + Golden Token)

**Abilities** (one slot; lost when hit):

| # | Power-up | Effect | Look |
|---|---|---|---|
| 1 | Flame Pepper | **B** throws bouncing fireballs | red jacket |
| 2 | Frost Mint | **B** throws ice shards; enemies freeze into ice blocks you can stand on | icy jacket |
| 3 | Yo-Yo Glove | **B** whips a yo-yo forward and back; hits enemies, grabs coins and items | violet jacket |
| 4 | Rocket Boots | double jump with a jet burst | glowing boots |
| 5 | Gecko Gloves | wall slide + wall jump | green jacket |
| 6 | Hard Hat | smash bricks from below; **↓ in air** = ground-pound that breaks bricks and cracked floors | hard hat |
| 7 | Pogo Spring | auto-bounce; hold jump on landing for super bounce; safe on spikes and spiky foes | pogo stick |
| 8 | Jetpack | hold jump in the air to fly (fuel gauge refills on ground) | jetpack |
| 9 | Dash Scarf | **B** dashes (once per airtime); breaks cracked walls, rams enemies | glowing scarf |
| 10 | Umbrella | hold jump to float; ride updraft fans | umbrella |
| 11 | Lantern | **passive** (doesn't use the ability slot, kept until a lost life): lights dark caves, reveals hidden blocks and fake walls | lantern on Jamie's belt |
| 12 | Tiny Tonic | Jamie shrinks: fits 1-tile gaps, floaty jumps | tiny Jamie |

**Timed / instant:**

| # | Power-up | Effect |
|---|---|---|
| 13 | Rainbow Soda | 10 s invincibility; touch defeats enemies |
| 14 | Mega Muffin | 10 s giant Jamie; smashes blocks and foes by walking |
| 15 | Coin Magnet | 20 s; coins fly to Jamie |
| 16 | Slow-Mo Watch | 8 s; the world runs at 40 % speed |
| 17 | Bubble Shield | absorbs one hit (stacks with an ability) |
| 18 | Heart Berry | +1 heart |
| — | Golden Jamie Token | +1 life (bonus collectible) |

## 6. Levels

Every level hides **3 Star Gems** (tracked per level on the map), **3 secrets**
(hidden blocks, fake walls, vines, secret doors), a checkpoint bell, a bonus room,
and ends at the Goal Bell: points rise with strike height (50 → 3000) and the bell
chimes extra times at 30/60/90 % height ("GRAND CHIME!" on top; clearing the pole
counts as a top strike). Each level follows the 4-step structure around one gimmick.

**Secret tells.** Every hidden block has a tell (a gap in a brick, coin or crate row,
a coin column or arc with a missing coin, a crystal beneath); fake walls show a seam,
a coin trail or an enemy walking through them; secret doors are hidden and fade in
with sparkles when Jamie stands beside them. Each world's bonus room is built
around that world's own mechanic, and its gem needs it. Most levels have two
checkpoint bells.

`tools/reach.js` proves every level can be finished without power-ups by simulating
the real jump physics (BFS over the tile map). Modes: `--strict` (no hidden blocks
or vines, fake walls solid), `--breakable` (cracked walls and bricks open),
`--power tiny`, `--no-geyser`; a boss that can't be reached counts as blocked.

| # | Level | Gimmick | New foes | Power-ups found | Song |
|---|---|---|---|---|---|
| 1 | Sunny Meadows | springboards | Grumblebug, Armadillo, Bee, Frog | Flame Pepper, Rocket Boots, Coin Magnet | meadows |
| 2 | Mushroom Woods | bouncy caps | Tot, Acorn, Snapper, Owl, Spider | Yo-Yo Glove, Gecko Gloves | meadows |
| 3 | Crystal Caverns | darkness + lantern light | Worm, Bat, Spikeback, Golem, Mole | Lantern, Hard Hat, Frost Mint, Shield | caverns |
| 4 | Sunset Sands | quicksand (keep moving) | Cactus, Scarab, Snake, Dust Devil | Pogo Spring, Dash Scarf, Coin Magnet | desert |
| 5 | Grumble Keep | crushers + cannons | Guard, Wisp, Thudstone, Cannon | Flame Pepper, Shield → **boss: King Grumble** | castle / boss |
| 6 | Frosty Peaks | slippery ice + falling icicles | Penguin, Icicle, Yeti | Jetpack, Rainbow Soda, Frost Mint | snow |
| 7 | Tidepool Bay | geysers over the sea | Crab, Puffer, Gull, Jelly | Umbrella, Tiny Tonic, Mega Muffin | beach |
| 8 | Cloud Kingdom | moving clouds + updraft fans | Nimbo | Rocket Boots, Shield | sky |
| 9 | Gear Works | conveyors, saws, pistons, acid | Gearbot, Zap, Saw | Hard Hat, Slow-Mo Watch, Dash Scarf | factory |
| 10 | Molten Citadel | lava, crumbling bridges | Imp, Magma Blob, Shade | Frost Mint, Shield, Flame Pepper → **boss: Baron Gloomhorn** | lava / boss |

Gems that need a power-up always have that power-up earlier in the same level
(for example the Tiny Tonic crawlspace in Tidepool Bay and the cracked wall
in Gear Works).

## 7. Enemies and bosses

36 animated enemy types, each with 2–3 frame walk/fly cycles plus squash,
hit or attack frames. They are defeated by stomping (except spiky foes),
by power attacks, or by bumping the block they stand on.

* **Walkers:** Grumblebug, Tot, Acorn, Guard, Gearbot, Scarab, Imp, Penguin (belly-slides), Yeti (throws snowballs), Golem (needs 2 stomps), Crab (sidesteps), Armadillo (kick the ball).
* **Spiky / hazards:** Cactus (fires needles), Spikeback, Snapper plant, Saw, Thudstone crusher, Icicle, Cannon, Zap (crawls around blocks), Dust Devil (flings you upward).
* **Fliers / swimmers:** Bee, Bat, Owl (swoops from a perch), Gull (dive-bomb), Spider (drops on a thread), Nimbo (cloud that rains sparks), Jelly, Wisp (orbits), Shade (phases in and out), Puffer (leaps from water, puffs up), Magma Blob (leaps from lava).
* **Burrowers:** Worm, Mole (throws rocks), Snake (pops from sand), Frog (hops).

**King Grumble** (Level 5): a giant crowned beetle. Walk → wind-up → charge →
crashes into the wall and flips over → stomp his belly. 3 hits; from the
second hit rocks fall from the ceiling; in the last phase every other attack is a
squat-and-hop whose landing sends shockwaves along the floor and drops a rock over
each ledge. A press hangs over the middle of the throne room.

**Baron Gloomhorn** (Level 10): a horned, fire-breathing brute. Breathes a
spread of fireballs (wider when enraged), leaps and lands with shockwaves
you must jump, then lowers his horns and charges. Dodge and he rams the wall
and gets stuck: stomp him. 5 hits. The leap is telegraphed by a 36-frame crouch
with dust; shockwaves leave 8 frames after impact. The citadel ledges crumble.

## 8. Music

15 original chiptune tracks played by a small Web Audio tracker (pulse
12/25/50 %, triangle bass, noise drums, echo send): title, map, one per
world theme, boss, clear, game over and ending. `tools/songcheck.js`
verifies every channel of every pattern has the same length so parts never
drift apart.

## 9. Art direction

* Internal resolution 240 px tall (width follows the screen aspect), nearest-neighbour scaling.
* Coloured outlines, 3–4 tone hue-shifted ramps; each level has its own palette mood:
  warm daylight, cool bioluminescent purple, sunset gold/violet.
* 4–6 parallax layers per level with atmospheric perspective; real-time
  2D lighting in the caverns.
* Jamie: messy auburn hair, teal jacket, white tee, jeans, red sneakers and a long
  orange scarf with secondary motion (procedural trailing).
