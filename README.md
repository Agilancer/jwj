# Jump World Jamie

![Jump World Jamie](docs/logo.png)

An original 2D side-scrolling platformer starring **Jamie**. You play it in
**landscape** on a phone with a touch d-pad and buttons, or on a computer with
a keyboard or gamepad.

* **10 levels** across 10 worlds (meadows, mushroom woods, crystal caverns, desert,
  castle, snow, beach, clouds, factory, lava), with bosses at **Level 5 (King Grumble)**
  and **Level 10 (Baron Gloomhorn)**.
* **18 power-ups** plus the Golden Token: Flame Pepper, Frost Mint, Yo-Yo Glove,
  Rocket Boots, Gecko Gloves, Hard Hat, Pogo Spring, Jetpack, Dash Scarf, Umbrella,
  Lantern, Tiny Tonic, Rainbow Soda, Mega Muffin, Coin Magnet, Slow-Mo Watch,
  Bubble Shield and Heart Berry.
* **36 animated enemy types**, and 3 Star Gems and 3 secrets in every level
  (hidden blocks, fake walls, vines, secret doors, bonus rooms).
* Everything is drawn and composed in code: pixel art, tiles, parallax
  backgrounds, the bitmap font, sound effects and 15 chiptune songs. There are no
  external assets and no build step.

## Play

Open `index.html` in a browser. It also works from `file://`. To play on a phone,
serve the folder (for example `python3 -m http.server`), open it and turn the phone
sideways. "Add to Home Screen" gives fullscreen landscape play.

| Action | Touch | Keyboard | Gamepad |
|---|---|---|---|
| Move / look up / crouch | D-pad | Arrows / WASD | D-pad / stick |
| Jump (hold for higher) | **A** | Z / Space / K | South / East |
| Power action | **B** | X / Shift / J | West / North / bumpers / triggers |
| Pause | ❚❚ | Esc / P | Start / Select |

Controllers (Xbox, PlayStation, Switch Pro, 8BitDo, MFi…) work in desktop and phone
browsers. Press any button to connect. On a phone, a connected pad hides the on-screen
controls, and a tap brings them back.

Progress (unlocked levels, gems, secrets, options) is saved in `localStorage`.

## Project layout

```
index.html              page, touch controls, boot
src/core.js             namespace, helpers, save data
src/input.js            keyboard, touch d-pad/buttons, gamepad
src/audio.js            Web Audio SFX + chiptune tracker; songs2.js has more songs
src/font.js, art*.js    bitmap font and every sprite (a small text-grid sprite DSL)
src/tiles.js            tile set, per-theme palettes, room prerender
src/backgrounds.js      procedural parallax backgrounds
src/levels.js           room builder + levels 1-5; levels2.js has levels 6-10
src/world.js            rooms, physics, camera, particles, level state
src/player.js           Jamie: movement feel, power-ups
src/entities.js         items, props, projectiles, 36 enemies
src/boss.js             King Grumble and Baron Gloomhorn
src/ui.js, main.js      HUD, menus, map, scenes, main loop
docs/DESIGN.md          design document (research, metrics, level plans)
tools/reach.js          proves each level can be finished (jump-physics BFS)
tools/songcheck.js      checks every song's channels stay in sync
tools/sheet.html        sprite sheet viewer
```

`node tools/reach.js` checks all levels. Debug URL parameters:
`index.html?level=7`, `?level=10&room=citadel`, `?level=3&x=60&y=10&power=lantern`
and `?scene=map`. `&power2=<ability>` fills the second slot, `&unlock=45` opens the whole map,
and `&spawn=penguin,yeti,shade` (with `&gap=<tiles>`) drops those enemies just ahead of Jamie;
`?arena=<boss kind>` (e.g. `velscour`) fights that boss in its arena room.
`node tools/drive.js` plays the game headless with scripted keys and saves screenshots.

## Engine flags

Two opt-in room flags (details and sample rooms in `docs/roster/engine.md`):
- `autoscroll: { speed, dir: 'right' | 'up', start, stop, hold }`: the screen moves on its own;
  its trailing edge pushes Jamie and crushes him against walls. Demo: `?demo=autoscroll` (`&dir=up`).
- `rise: { liquid, speed, from, to, delay, pauses: [[row, frames]] }`: the liquid climbs from row
  `from` to row `to`; lava kills, water lets Jamie swim. Demo: `?demo=rise` (`&liquid=water`).

`node tools/reach.js` also takes `--power a[,b]` (carry any one or two abilities in),
`--all-powers` (which ability each missed gem/secret/door needs, plus the no-ability exit check)
and `--no-pickups`; props are simulated, so most routes need no `reachHints`.
