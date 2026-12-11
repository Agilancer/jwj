# Jump World Jamie

![Jump World Jamie](docs/logo.png)

An original 2D side-scrolling platformer starring **Jamie**. You play it in
**landscape** on a phone with a touch d-pad and buttons, or on a computer with
a keyboard or gamepad.

* **40 levels in 8 worlds**: Sunny Isles, Wild Frontier, Whispering Wilds, Spookmoor,
  Sugarspire, Starfall Reach, Abyssal Coast and Velscour's Dominion. A boss guards every fifth
  level: King Grumble, Baron Gloomhorn, Thornelia, Phantasmo, Jangles, Overseer Zorb-9, the
  Kraken and, last of all, **The Demon Lord Velscour**.
* **27 abilities, two equipped at once** (X and C). The 15 new ones are Thunder Rod, Boomerang,
  Bomb Bag, Grapple Hook, Drill Mitts, Cloud, Shadow Cloak, Bubble, Stone Skin, Gale Horn,
  Seed Pouch, Blink Charm, Mighty Hammer, Buddy Bird and Surf Board. Each one opens its own
  kind of secret lock.
* **81 enemy types** (the 36 originals redrawn plus 45 new ones) and **14 special blocks**
  (clock, slot machine, quake, frost, magnet, heart, bridge, balloon, bomb, seer, piñata,
  domino, lift, disco).
* **5 shooter stages** with their own bosses (plane, submarine, broom, rocket and dragon), and
  **10 bonus mini games** for extra lives.
* A hand-built **world map** with walking paths, boat crossings and sky routes.
* A **title screen show** of 68 scripted scenes.
* 3 Star Gems and several secrets in every level: hidden blocks, fake walls, ability locks,
  secret doors and bonus rooms.
* Everything is drawn and composed in code: pixel art, tiles, parallax backgrounds, the bitmap
  font, 87 sound effects and 31 chiptune songs. The only images are the title logo, which is
  embedded as data, and the app icons, which `node tools/icon.js` renders from the game's own
  sprites. There is no build step.

## Play

Open `index.html` in a browser. It also works from `file://`. To play on a phone,
serve the folder (for example `python3 -m http.server`), open it and turn the phone
sideways. "Add to Home Screen" gives fullscreen landscape play.

| Action | Touch | Keyboard | Gamepad |
|---|---|---|---|
| Move / look up / crouch | D-pad | Arrows / WASD | D-pad / stick |
| Jump (hold for higher) | **A** | Z / Space / K | South / East |
| Ability, slot 1 | **B** | X / Shift / J | West / left bumper / left trigger |
| Ability, slot 2 | **C** | C / L / V | North / right bumper / right trigger |
| Pause | ❚❚ | Esc / P | Start / Select |

Controllers (Xbox, PlayStation, Switch Pro, 8BitDo, MFi…) work in desktop and phone
browsers. Press any button to connect. On a phone, a connected pad hides the on-screen
controls, and a tap brings them back.

Progress (unlocked levels, gems, secrets, options) is saved in `localStorage`.

## Project layout

```
index.html               page, touch controls, boot (script order matters)
icon.svg, icons/         favicon and home screen icons (made by tools/icon.js)
src/core.js              namespace, helpers, save data, options
src/input.js             keyboard, touch d-pad/buttons, gamepad
src/audio.js             Web Audio SFX + chiptune tracker; songs2.js, songs3.js have more songs
src/font.js, art*.js     bitmap font and every sprite (a small text-grid sprite DSL)
src/tiles.js             tile themes and palettes, room prerender
src/backgrounds*.js      procedural parallax backgrounds for every world
src/world.js             rooms, physics, camera, liquids, auto-scroll and rising-liquid rooms
src/player.js            Jamie: movement feel, two ability slots
src/abilities.js         the 15 new abilities
src/entities.js          items, props, projectiles, the original enemies
src/enemies_c/d/e.js     the 45 new enemies
src/props2.js, blocks.js ropes, barrels, minecarts... and the 14 special blocks
src/locks.js             ability locks and gates
src/fx.js                particles and screen effects
src/boss*.js             the 8 bosses, their arenas and the boss bar
src/stages.js            worlds and stage order (levels and shooter stages)
src/levels.js            room builder + levels 1-5; levels2.js 6-10; levels_w3.js ... levels_w8.js 11-40
src/map.js               the world map
src/shmup.js             shooter stages
src/minigames.js         bonus mini games
src/ui.js, logo.js       HUD, menus, intro cards, results, ending; the title logo
src/title_show.js        the scripted title screen show
src/main.js              scenes and the main loop
docs/HANDOFF.md          handoff: state, architecture, testing, known issues, next steps
docs/DESIGN.md           design document (research, metrics, level plans)
docs/roster/*.md         one reference per system (enemies, bosses, abilities, blocks, ...)
docs/levels/world*.md    level-by-level design notes for worlds 3-8
tools/reach.js           proves each level can be finished (jump-physics BFS)
tools/drive.js           plays the game headless with scripted keys and saves screenshots
tools/replays/*.txt      drive.js scripts proving the routes reach.js cannot simulate
tools/songcheck.js       checks every song's channels stay in sync
tools/sheet.html         sprite sheet viewer
tools/icon.html, icon.js app icon: preview every size, then write icons/ and icon.svg
```

`node tools/reach.js` checks all levels. Debug URL parameters:
`index.html?level=7`, `?level=10&room=citadel`, `?level=3&x=60&y=10&power=lantern`
`?scene=map`, `?scene=title&show=N&hold=1` (one title-show scene), `?scene=shmup&i=1..5` and
`?scene=minigame&i=0..9`. `&power2=<ability>` fills the second slot, `&unlock=45` opens the whole map,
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
