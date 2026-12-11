# Jump World Jamie: handoff

This document is for whoever picks the project up next, whether a person or an agent. It covers
what the game contains, how the code is organised, how to test it, how the work was done, and
every known open issue. Read it alongside `README.md` (players and quick start), `docs/DESIGN.md`
(design research and movement metrics) and the per-system rosters in `docs/roster/` and
`docs/levels/`.

## 1. State at handoff

* **Complete and playable start to finish:** 40 platform levels in 8 worlds, with a boss every
  5 levels, 5 shooter stages and 10 bonus mini games, all on one world map.
* **Every level** passes the completability checker (`node tools/reach.js`) and loads with no
  console errors (the last checks are listed in section 7).
* **Main branch:** part 1 (engine, art, abilities, bosses, enemies and worlds 1-2) merged as
  PR #3. Part 2 (levels 11-40, the title show, the blocks, locks and the rest) is the PR this
  document ships with.
* **Critic review:** round 1 by three critics (art, design, game feel) scored 6/10, REVISE (art)
  and 7/10, REVISE (feel). The design critic's notes became the level-building rules in
  section 6. Every major round-1 item was addressed by fix streams; see section 8 for the item
  list.
* **Not done:** round 2 of the critic review, which was due to cover the full content, did not
  run. The owner chose to ship first. Running it is the first recommended next step
  (section 10).

## 2. Running it

Open `index.html` in any modern browser (it works from `file://`; there is no build step and
there are no external assets). On a phone, serve the folder (`python3 -m http.server`), open it
and turn the phone sideways. Keyboard: arrows move, Z jump, X ability slot 1, C ability slot 2,
Esc pause. Touch and gamepads are supported (see README).

Saves are kept in `localStorage` under the game's key. **NEW GAME** on the title screen erases
them. `&unlock=45` on the map opens everything without touching the save.

## 3. What is in the game

| area | contents | where |
|---|---|---|
| Worlds | 1 Sunny Isles (1-5), 2 Wild Frontier (6-10), 3 Whispering Wilds (11-15), 4 Spookmoor (16-20), 5 Sugarspire (21-25), 6 Starfall Reach (26-30), 7 Abyssal Coast (31-35), 8 Velscour's Dominion (36-40) | `src/stages.js` (J.WORLDS, J.STAGES) |
| Levels | 40, each with 3 Star Gems, secrets, checkpoints and a par time; per-world design docs give each level's idea, hero prop, debuting enemies, featured ability and gem gates | `src/levels.js`, `levels2.js`, `levels_w3.js` ... `levels_w8.js`; `docs/levels/world3.md` ... `world8.md` |
| Bosses | King Grumble (5), Baron Gloomhorn (10), Thornelia (15), Phantasmo (20), Jangles (25), Overseer Zorb-9 (30), the Kraken (35), **The Demon Lord Velscour** (40) | `src/boss.js` (base class, King, Baron, J.drawBossBar), `boss2.js` (Velscour), `boss3.js`, `boss4.js`; art in `art_bosses*.js`; rosters `docs/roster/bosses1-3.md`, `boss_velscour.md` |
| Enemies | 83 registered kinds: the 36 originals redrawn plus 45 new ones (some kinds are variants) | `src/entities.js` (originals), `enemies_c.js`, `enemies_d.js`, `enemies_e.js`; art `art_enemies_a-e.js`; rosters `enemyart_a/b.md`, `enemies_c/d/e.md` |
| Abilities | 27, **two equipped at once** (X = slot 1, C = slot 2). The 12 originals: flame, frost, yoyo, rocket, gecko, hardhat, pogo, jetpack, dash, umbrella, lantern, tiny. The 15 new ones: thunder, boomerang, bomb, grapple, drill, cloud, cloak, bubble, stone, gale, seed, blink, hammer, buddy, surf | `src/player.js` (slots, swap rules), `abilities.js` (the new 15); `docs/roster/abilities.md` |
| Ability locks | one lock prop per new ability (hook ring, soil, big rock, peg, bomb wall, conduit, pinwheel, plate, bird slot, corner switch, glass wall, laser grid, current) plus gates they open; levels use them for secrets | `src/locks.js`, `art_locks.js`; `docs/roster/locks.md` |
| Hittable blocks | 14 special blocks: clock, slot, quake, frost, magnet, heart, bridge, balloon, bomb, seer, piñata, domino, lift, disco | `src/blocks.js`, `art_blocks.js`; `docs/roster/blocks.md` |
| Gameplay props | ropes, barrels, switches, crushers, minecarts, teleporters, wind zones, beams, geysers, firebars and more | `src/props2.js`, `art_props2.js`; `docs/roster/props.md` |
| Room flags | auto-scroll sections and rising lava/water | `src/world.js` (AutoScroll, Rise); `docs/roster/engine.md` |
| Shooter stages | 5 side-scrolling shooters with bosses, after levels 10, 15, 20, 30 and 35 (plane, sub, broom, rocket, dragon) | `src/shmup.js`, `art_shmup.js`; `docs/roster/shmup.md` |
| Mini games | 10 bonus games for extra lives: Bell Ringer, Memory Match, Coin Rain, Lucky Reels, Balloon Pop, Whack-a-Grumble, Echo Drums, Shell Shuffle, Jump Rope, Sky Fishing | `src/minigames.js`, `art_minigames.js`; `docs/roster/minigames.md` |
| World map | one hand-built map with walking paths, boats, sky routes and landmarks per level | `src/map.js`; `docs/roster/map.md` |
| Title screen | the owner's logo (image, with glint, drop and a spring that reacts to landings) plus a scripted show of 68 scenes: 18 "Jamie gets onto the logo and dances" variations and 50 others (stomps, coins, fading blocks, enemies falling from the sky, a gag for every ability, boss cameos) | `src/logo.js`, `logo_data.js`, `title_show.js`, `art_title.js`; `docs/roster/title_show.md` |
| Jamie | redrawn with a man bun and buzzed undercut, new face, and the level-clear routine: walks past the bell, dances, faces the camera, thumbs up (2x punch-in), fades | `src/art_jamie.js`, `player.js`, `world.js` (updateClear); `docs/roster/jamie.md` |
| Backgrounds and tiles | parallax backdrops and tile themes for every world | `src/backgrounds*.js`, `tiles.js`; `docs/roster/backgrounds2/3.md`, `themes.md` |
| Effects | particles, explosions, glints, hit-stop and shake (with a reduced-flash option) | `src/fx.js`; `docs/roster/fx.md` |
| Audio | 31 songs and 87 sound effects, all synthesised (Web Audio chiptune tracker) | `src/audio.js`, `songs2.js`, `songs3.js`; `docs/roster/audio.md` |
| UI | HUD (two slots), boss bar at the top, world intro cards with boss cameos, results, pause loadout, options (shake, flashes, vibration...), ending and credits | `src/ui.js`, `boss_cameos.js`; `docs/roster/ui.md` |

## 4. Code map

Everything is plain browser JavaScript on one global namespace, `J`, loaded by `<script>` tags in
`index.html` (the order matters: core and art first, then tiles, world, entities, the registries,
the levels, UI, then `main.js`). `tools/sheet.html` loads the art files the same way.

* **Main loop:** `src/main.js` runs a fixed 60 Hz step. Scenes are title, map, intro, level,
  shmup, minigame, ending and credits (`J.game.setScene` / `J.game.go`).
* **Rendering:** a logical back buffer (`J.screen`, about 426x240; `J.view.w` is 300-561 wide
  and `J.view.h` 190-300 tall depending on the window's aspect) upscaled by an integer factor
  with nearest-neighbour. Tiles are 16 px.
* **Sprites:** a text-grid DSL in `src/art.js`. `J.art.def(name, rows, palette)` defines a sprite,
  `mk`/`patch` derive variants and `J.art.draw(ctx, name, x, y, {flip})` draws one. Browse them
  all at `tools/sheet.html?f=<name filter>&s=<scale>`.
* **Registries** (add to these; don't edit callers):
  * `J.registerEnemy(kind, Class)` and `J.registerSpawn`. Level specs `m.e(x, y, 'kind:arg:arg')`
    create entities by kind.
  * `J.registerBoss(kind, Class)` and `J.BOSS_ARENAS.<kind>()`, which returns a room for the
    boss fight.
  * `J.BOSS_CAMEO[kind] = (ctx, x, feetY, t, {flip})` draws a boss on the world intro cards.
  * `J.addLevel(n, def)`, where `def` is
    `{ name, short, theme, music, tagline, secrets, par, boss?, rooms: { main, ... } }`.
    Rooms are built with `J.RoomBuilder` (`new R(w, h, opts)`). Its methods are `ground`,
    `fill`, `set`, `coins`, `e` (entity), `door`, `hidden`, `lucky` and `room(flags)`.
    Room flags are documented in `docs/roster/engine.md`.
  * `J.STAGES`, `J.SHMUP_AFTER` and `J.WORLDS` (`src/stages.js`) define the stage order.
  * Blocks and locks are entity specs, e.g. `m.e(x, y, 'clockblock:8')` or
    `m.e(x, y, 'glasswall:3:1')`. See their rosters.
* **Title show contract:** `J.titleShow.enter(env)`, `update(env)` and
  `draw(ctx, 'back' | 'front', env)`, where
  `env = {t, vw, vh, menuOpen, menuBox, promptY}`. `ui.title` hosts it and sets
  `J.titleShow.hosted = true`. The logo hooks are `ui.logoPos`, with `surfaceY(viewX)` (Jamie
  stands on the logo) and `settled`, and `ui.logoNudge(px)` for the spring. A scene is one
  `vig(name, description, {logo?, calm?, bg, ground, amb}, () => script)` call in
  `src/title_show.js`.
* **Options:** `J.save.opts` holds `shake`, `flash` and `haptics`. Multiply any full-screen flash
  by `J.flashK()`, which returns 0.3 when flashes are reduced.

## 5. Tools, debug parameters and testing

| tool | what it does |
|---|---|
| `node tools/reach.js [N or N-M] [--power a[,b]] [--all-powers] [--no-pickups] [--strict] [--time]` | Jump-physics BFS that proves every level can be finished and reports which gems, secrets and doors are reachable. It simulates props, blocks and locks. `reachHints` in a room def bridge what it can't simulate (wind, balloon rides, swim exits, p-switch timing). |
| `node tools/drive.js "<query>" <outPrefix> "<script>" [w] [h]` | Plays the real game headless (Playwright Chromium) with scripted keys and saves screenshots. Steps are `wait:N`, `down:Key`, `up:Key`, `tap:Key`, `shot` and `eval:js`. `@file` reads one step per line. It prints console errors. |
| `tools/replays/*.txt` | A drive.js script for every `reachHint`: proof that the human route works. Run with `node tools/drive.js "level=N..." out @tools/replays/<file>`. |
| `node tools/shot.js <url> out.png w h` | Screenshots any page, e.g. the sprite sheet. |
| `tools/sheet.html?f=<filter>&s=<scale>` | Sprite sheet viewer. |
| `node tools/songcheck.js` | Checks that every song's channels stay in sync. |
| `tools/icon.html`, `node tools/icon.js` | The app icon, drawn with the game's sprites (Jamie springing off a spring towards a Star Gem, with meadow grass and a sunburst behind him). The page previews every size; the script writes `icons/*.png` (manifest, maskable, Apple touch, favicons) and `icon.svg`. Layout knobs can be tried as URL parameters, e.g. `?jx=-4&gem=13,-6`. |

Debug query parameters on `index.html`:

| parameter | what it does |
|---|---|
| `level=N` | Starts level N. Add `&room=<room>` for another room and `&x=<tile>&y=<tile>` for a start position. |
| `power=<ability>`, `power2=<ability>` | Fills the two ability slots. |
| `scene=title`, `map`, `intro`, `ending`, `shmup`, `minigame` | Opens that scene. `&unlock=45` opens the whole map; `shmup` and `minigame` take `&i=`. |
| `scene=title&show=N` | Starts the title show at scene N. Add `&hold=1` to loop scene N only. |
| `arena=<king\|baron\|thornelia\|phantasmo\|jangles\|zorb\|kraken\|velscour>` | Jumps straight to a boss fight. |
| `spawn=kind,kind&gap=N&spawny=dy` | Drops enemies just ahead of Jamie (an enemy zoo). |
| `demo=autoscroll`, `demo=rise` | Demo rooms for the room flags (`&dir=up`, `&liquid=water`). |

The release check used for every merge:

1. `for f in src/*.js tools/*.js; do node --check "$f"; done`
2. `node tools/reach.js`: every level COMPLETABLE.
3. drive.js screenshots of each changed level (start, then after a run right), the title, the
   map (`unlock=45`), one shooter, one mini game and the Velscour arena. The output must show no
   console errors.

## 6. How the work was done

* **Parallel streams.** The overhaul was split into about 40 work streams, each a separate agent
  in its own git worktree (`.claude/worktrees/agent-<id>`, branch `worktree-agent-<id>`). Each
  was merged into `claude/fable-game-overhaul-zgz26n` after the release check, and two PRs went
  to `main`. Shared files were split by ownership: the UI stream owns `ui.js`, the engine stream
  owns `world.js`/`main.js`, and level builders own only their `levels_wN.js`. Cross-stream
  needs went through the lead.
* **Briefs.** Each stream got a common brief (code conventions, art rules, test steps) plus a
  task brief. The briefs lived in a session scratchpad that is not in the repo. Their durable
  content is in the rosters, and the level rules are below.
* **Level-building rules** (from the design critic; every world 3-8 builder followed them):
  1. Main rooms are 180-300 tiles.
  2. Nothing the player needs goes in the top 3 rows, which sit under the HUD.
  3. Each new ability debuts once. The debut has a safe first use, then a forced use on the
     critical path with its block right before it, then a secret only it opens. Debuts per
     world: W3 grapple, surf, seed; W4 boomerang, cloak, gale; W5 bubble, hammer, bomb; W6 cloud,
     blink, thunder; W7 drill, stone, buddy; W8 none (it remixes pairs).
  4. The critical path works with no ability and can't be skipped by carried-in abilities
     (ceilings, 3-thick walls, entity gates).
  5. Each world has at least one vertical level, one branching level and one key/backtrack
     level, with varied bonus rooms.
  6. Each world has one "ability fork". Worlds 7-8 add a two-ability super-secret.
  7. Every boss door has a power block that can hurt that boss, plus a checkpoint.
  8. Every `reachHint` is backed by a replay.
* **Critics.** Three critic agents (art, level design, game feel), each told to approve only work
  they would put their name on, reviewed a frozen snapshot worktree. Their findings became fix
  streams.

## 7. Last verification (at handoff)

The final checks run on the branch head before the part-2 PR:

* `node --check` passes on every file in `src/` and `tools/`.
* `node tools/reach.js`: all 40 levels COMPLETABLE. One expected miss: the L40 reliquary
  secret behind Blink-only glass, which the no-ability run can't reach.
* Screenshot passes, with no console errors:
  * every level of worlds 3-8, at its start and after a run right;
  * the title show at 1280x720 and 844x390, with and without the menu;
  * the Thornelia arena (level 15);
  * the map with everything unlocked, a shooter stage, a mini game, the ending, level 1, and the
    Velscour, Jangles and Kraken arenas.

  The other boss arenas were smoke-tested at earlier merges on this branch.

## 8. Critic round 1: findings and what was done

Art (6/10, REVISE):
* **Fixed:**
  * Background fauna and props were hazed or moved so they no longer read as enemies or spikes
    (lair, echo, gumdrop).
  * Peeper, blinx and the shy ghost got rims and opacity.
  * Velscour's head, torso and hands were redrawn in black/crimson/gold with outlines.
  * Boss defeats are bigger (explosions, silhouette pops, debris).
  * The boss bar moved to the top.
  * The world 1-2 arenas got layered castle/forge interiors.
  * Trooper, Barnaby and Lunabun are back on model.
  * Hammer smear and thunder flare were added.
* **Partly fixed:** walk cycles. Some original enemies (acorn, imp, cactus, spider) still have
  low-contrast walk frames; check `tools/sheet.html?f=e_`.

Game feel (7/10, REVISE):
* **Fixed:**
  * Gecko wall-jump coyote time and ledge pop.
  * Hit-stop only on contact.
  * The thunder bolt was rewritten: it is short-lived, flickers out and tints the screen only on
    a hit.
  * Reduced-flash and vibration options.
  * Per-coin "10" pops removed.
  * The level-clear camera, HUD fade and 2x thumbs-up punch-in, with the jingle synced to frames.
  * The "next out" slot marker.
  * Touch buttons show ability icons.
  * Pause loadout.
  * Phone start camera.
* **Open:** the Bomb Bag's explosion shakes the screen even when it hits nothing
  (`src/abilities.js`, the bomb's `L.shake`). The screen-shake option is honoured.

Design (notes, no score given): turned into the level rules in section 6, all applied to levels
11-40.

## 9. Known issues and follow-ups

Ordered roughly by value.

1. **Run critic round 2** on the full game; see section 10 for how.
2. **Boss fights inside their levels.** Every arena was smoke-tested on its own
   (`?arena=<boss>`), and every level builder checked that the boss door leads into the arena.
   Not every fight was played start to finish from inside its level. The ones builders did not
   play: Thornelia (15), Velscour (40), Jangles (25). Play each and confirm the power block before the door
   gives an ability that can hurt that boss.
3. **reach.js** limits:
   * It does not simulate wind zones, balloon rides, swim-surface exits, the bridge block,
     hidden-step timing or long boost flings. Those spots use `reachHints`, each backed by a
     replay in `tools/replays/`; rerun the replays after changing those rooms.
   * `--all-powers` lets Blink (and Seed vines) cross shut gates and laser grids, which the game
     does not allow, so it can name the wrong ability for a locked gem. Fix
     the simulation to match `locks.js`.
4. **Content gaps** reported by builders:
   * **Levels 14 and 15 are lean builds.** The owner asked to ship before the World 3 builder
     finished. Each is a single main room (15 also has the Thornelia arena), with no bonus room.
     Both pass reach.js. Bringing them up to the other worlds' bar (bonus rooms, the planned
     cable cars, a branching route in 14) is the biggest content task left; see
     `docs/levels/world3.md`.
   * The lift block is unused in worlds 6 and 8.
   * Levels 36 and 37 have no ability-lock secrets.
   * In level 26, a carried-in rocket, jetpack or grapple can skip the cloud crossings, because
     the open moon sky can't take a ceiling.
5. **Level-builder notes** (details in each `docs/levels/worldN.md`):
   * **World 4:**
     * L18 has three checkpoints on purpose, because dying rebuilds every lock and key.
     * L17's gems are not one per third of the level, and L18 has none in its middle third.
     * A carried-in jetpack or cloud shortens L20's rope crossings, but can't skip the boss.
     * The L16 seed replay is timing-sensitive.
     * The L20 set-piece replay removes the enemies, so it only tests rope timing.
   * **World 5:**
     * The slot block can hand out abilities from later worlds.
     * A carried-in Tiny Tonic slips past L24's pegs, and a carried-in Blink opens L25's bomb
       booth. Both guard only optional rewards.
     * The L23 replays were not re-run after two bomb blocks were moved out of ceilings.
     * The L24 cannon replay ran only once.
   * **World 7:**
     * The camera shows only about 3 rows below Jamie's feet, so deep water and pits are off
       screen. Consider a look-down or a lower camera in tall rooms.
     * Gusty hurts on contact.
     * Stone Skin ends 10 frames after the key is released.
     * Rain draws inside cave rooms that have a back wall.
     * `docs/roster/bosses3.md`'s load-order note is out of date.
     * Some L34 replay headers still say "reachHint" for routes reach.js now covers.
     * In the L35 gallery replay the eel hits Jamie once; the run still finishes.
6. **Art nits:**
   * Wind streaks are hard to see on the ash backdrop (level 36).
   * Crumble debris is always ice-blue and donuts are always pink, whatever the theme.
   * On phones, the juggling balls in the title show's Jangles scene pass behind the logo.
7. **Engine:**
   * The Bomb Bag's explosion shakes even on a miss (see section 8).
   * `drawHUD.honoursHudA` is not set. The world.js wrapper fades the HUD instead, which works.
   * Geysers are water-only, so lava levels use lava jets instead.
8. **Level 23, Toybox Town:** the owner said they dislike the toy-room theme (alphabet blocks
   and the toy train), then decided to keep it. It is also the backdrop of two title-show scenes
   ("Staircase of blocks", "Paratroopers"). If it goes:
   * Retheme level 23: the `theme`/`bg` in `src/levels_w5.js`, the names in `map.js` and
     `ui.js`, and the map landmark `LM.L23`.
   * Switch those two scenes in `src/title_show.js` to another backdrop.
   * The `toybox` entries in `tiles.js` and `backgrounds2.js` can then be deleted.

## 10. Recommended next steps

1. **Critic round 2.**
   * Snapshot the branch into a worktree.
   * Give each of the three critics its round-1 report from section 8, the level list and the
     debug parameters from section 5, and ask for an item-by-item FIXED / PARTLY FIXED /
     NOT FIXED verdict before new findings.
   * Turn every major finding into one focused fix stream, and repeat until all three approve.
2. Play the Velscour fight and one level per world on a real phone.
3. Do a balancing pass on par times and the difficulty curve, using real play data if possible.
4. Close items 3-7 in section 9.

## 11. Part 3 (critic round 2): what landed, what is left

Round 2 scores: art 8/10 (was 6), design 7/10 (was 6), feel 8.5/10 (was 7). All three
still said REVISE. The feel critic said "close: 3 quick fixes, then I would approve". The
full reports were summarised in the PR for part 3.

**Landed:**
* `tools/reach.js` now treats Blink, Seed and laser grids at locks the way the game does.
* Art readability:
  * L23 toy-block terrain without icons.
  * L22 background mesas without drip caps.
  * Dimmed veins in L27 and L36.
  * An olive-brown bog with its fog behind the terrain.
  * Danger edges on pits and deadly liquids.
  * A clockwork background for L19, an open starfield for L28, and a new shooter stage-4
    background.
  * Echo shards kept high in L39.
* Polish:
  * Stacked score pops.
  * Four-frame walks for acorn, imp, cactus and spider.
  * Lit rims and pickups in dark rooms.
  * The phone left-edge margin is filled.
  * Thunder impact flare.
* Bosses:
  * Fixed a Phantasmo crash on every hit.
  * Fast retries skip the intro card and roar.
  * Reduced-flash fixes in the boss files.
  * A win counts from the final hit, and boss hazards stop at defeat.
  * Replays in `tools/replays/boss_*.txt` for King, Baron, Thornelia, Phantasmo and Jangles.
* L14 Thunder Falls was rebuilt as a tall branching climb.

**Left (work was stopped early, at the owner's request, to save usage).** Do these next, then
run critic round 3:
1. **Design** (all in `levels_w*.js`; the full list is in the design report):
   * Close the debut skips:
     * L11 grapple cliff;
     * L18 Ward → laser grid;
     * L24 pegs vs Tiny;
     * L26 Bowl/Gulf;
     * L28 robot tunnel → conduit gate;
     * L32 bulkhead vs hammer/bomb.
   * Close the Blink skips through 1-tile walls in L20 (column 45), L25 (column 17),
     L28 (column 25) and L40 (column 22).
   * Make the forks exclusive from World 5 on (L22, L27).
   * Give every World 8 level a critical-path beat that needs two abilities at once.
   * Raise enemy density to 8-12 per main room in Worlds 4-8.
   * Give every new enemy 2+ levels (tiki is in none).
   * Rebuild L32 around crushers and L34 around gravity zones.
   * Smaller items:
     * L2 gem 1 is under the HUD.
     * The abilities Worlds 1-2 hand out get no lesson.
     * L40's Blink secret has no Blink block.
2. **Flow:**
   * Offer mini games only on the first clear of 10 chosen levels, with a skip option.
   * The first map visit freezes for about 1 s.
   * On phones, the map's info panel covers the current node.
   * `tools/songcheck.js` falsely reports the run-time `thumbs` sound as missing.
   * The ending's castle collapse is thin.
   * The reduced-flash option is still ignored in `src/shmup.js:1080` and
     `src/props2.js:1001`.
3. **Art:**
   * Velscour's stage-3 arms are flat tubes.
   * On phones, the HUD covers his head in stage 3.
4. **L15:** still the lean build.
5. **Bosses:** Zorb, Kraken and Velscour have no winning replay yet.
