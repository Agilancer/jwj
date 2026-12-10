# UI scenes (src/ui.js, src/font.js, scene flow in src/main.js)

Everything that is not gameplay or the world map: the HUD (`ui.drawHUD`, owned by the HUD stream),
prompts, toasts, menus and the title, intro card, pause, results, game over, ending and credits
scenes. All drawing is whole-pixel rects and cached canvases, laid out from `J.view.w x J.view.h`
(checked at 426x240, 422x195 and 384x216, i.e. 1280x720, 844x390 and 1920x1080).

## Scene flow

```
title --CONTINUE / NEW GAME--> map (src/map.js) --startStage--> intro --> play
   |                                                     \--> shmup (shooter stages)
   +--CREDITS--> credits --> title
play --Esc--> pause --RESUME--> play | RESTART (confirm) --> intro (retry) | EXIT TO MAP (confirm) --> map
play --clear--> (level clear routine, world.js) --> results --> minigame {next:'map'} | map (boss / no minigame) | ending (level 40)
play --last life lost--> gameover --CONTINUE--> intro (same level, 5 lives, score reset) | shmup stage again
                                   --WORLD MAP--> map (5 lives)
ending --> title (sets J.save.seenEnding; after that the ending can be skipped)
```

`J.game` additions (main.js): `prevScene` (the scene before the current one), `lastShmup`,
`hurtThisRun` (any hit or miss since the level started: loses the no-damage bonus),
`playFromCard()` (intro card hands over to play with a short fade). Save additions:
`J.save.playFrames` (time in play/shmup/minigame), `J.save.misses`, `J.save.rank[n]` (best
rank letter per level), `J.save.seenEnding`. `J.save.best[n]` is now the best level score
including the results bonuses (the map shows it as BEST).

Debug parameters are unchanged: `?level=N&x=&y=&room=&power=&power2=`, `?unlock=`, `?spawn=&gap=`,
`?arena=`, `?scene=<name>&i=<n>` (`scene=title | intro&i=11 | gameover | ending | credits | map`).
Results: `?level=3`, then `J.game.level.win()` and wait ~6 s.

## Scenes

- **title**: the owner's logo (src/logo.js) drops in at the top. With `J.titleShow` loaded,
  the title hosts it: `enter(env)`, `update(env)` every frame, `draw(ctx,'back',env)`, then the logo,
  then `draw(ctx,'front',env)`, then the menu. `env = {t, vw, vh, menuOpen, menuBox, promptY}`.
  Without it, the built-in attract scene plays: Jamie runs through Sunny Isles hopping foes from
  every world. When Velscour's far castle drifts to its mark he stops, lightning strikes, and the
  Demon Lord rises over the battlements and laughs (a half-size back-lit cameo).
  PRESS START, then CONTINUE (if saved) / NEW GAME (confirm before erasing; options and
  seenEnding are kept) / OPTIONS / CREDITS. The menu switches to 2 columns on short screens.
- **options** (title and pause): MUSIC, SOUND FX, SCREEN SHAKE, FLASHES FULL/REDUCED
  (`opts.flash`), VIBRATION ON/OFF (`opts.haptics`), BACK; left/right toggle too.
- **intro**: the first level of a world gets a world card (WORLD n, the world's name in bevelled
  letters, its subtitle, its scenery in a band and the boss rising as a back-lit shadow with a
  thunder flash). Other levels get a level card (WORLD w-k, name, typed tagline, gems, lives);
  boss levels tease the boss too. Retries get a short card. Missing level files fall back to
  the names and themes the map uses.
- **pause**: menu RESUME / RESTART / OPTIONS / EXIT TO MAP and a loadout panel: both ability
  slots with icon, the slot's button (X/C keys, pad names, ITEM 1/2 on touch), name and hint,
  then gems (this run twinkles), secrets, coins, time.
- **results**: fades in after the clear routine. COINS (+10), STAR GEMS (+1000, sockets fill
  with a sparkle), SECRETS (+500), TIME (par bonus, 20 per second under par), NO DAMAGE (+2000,
  +3000 on bosses) count up with ticks. Then the level score, a rank stamp slams down
  (S >= 88, A >= 66, B >= 40 points: gems 40, secrets 25, time 20, no damage 15) and NEW BEST
  flies in. Any press skips to the end, then continues.
- **gameover**: GAME OVER letters thud down in a spotlight, Jamie slumps under a rain cloud,
  a cheer line, CONTINUE / WORLD MAP. Jamie jumps back up on CONTINUE.
- **ending** (after level 40): night, the storm and Velscour's citadel crumbling tower by tower,
  a white-out (scaled by `J.flashK()`), dawn rising with Jamie on his hill. Then the credits
  roll: each world's part scrolls over a dark sky while its scenery fills a band below with its
  cast and boss parading by (real sprites; bosses without art show their shadow). It ends on
  THE END with star gems, secrets, levels, shooter stages, S ranks, time played and final score.
  Music `ending2` (else `ending`).
- **credits** (title menu): the roll alone, skippable, back to the title.

## Hooks and helpers for other files

- `J.BOSS_CAMEO[kind] = (ctx, x, feetY, t, {flip})`: register a boss drawing (kinds `thornelia`,
  `phantasmo`, `jangles`, `zorb`, `kraken`) and the cards and credits use it instead of the
  built-in shadow masks (`ui_sil_<kind>` defs).
- `ui.syncTouchButtons(player)` (called by the play scene) puts the equipped ability's icon on the
  on-screen B and C buttons (`#btnB b`, `#btnC b` in index.html). An empty slot shows a dimmed
  letter. The DOM is only touched when the loadout changes.
- `ui.prompt(what)`, `ui.verb()`, `ui.slotButton(i)`, `ui.controlsLine()`: device-aware wording
  (keys Z/X/C/ESC, pad names, touch A/B/C).
- `ui.Menu(items, {minW})`: items `{label, act, confirm, ask, value(), toggle}`. `cols = 2` for a grid.
- `ui.frame / bigFrame / keycap / bigText / shine / twinkle / dropIn / drawBg / drawGround / bossSil`.
- font.js: `F.gradient` caches, `F.glyph(ch)`, `F.fit(str, w)`, `F.wrap(str, w)`.

## Report

The title screen now hosts the title show and keeps the owner's logo. The intro, pause, results,
game over, ending and credits scenes are new or redone. Options include FLASHES and VIBRATION,
and full-screen flashes are scaled by `J.flashK()`. The second action button appears in prompts,
the controls line, toasts and the pause loadout. The touch B and C buttons show the equipped
ability's icon (from ui.js, without editing index.html or input.js).

Needed elsewhere: boss authors for worlds 3 to 7 can register `J.BOSS_CAMEO[kind]` so the cards and
credits show their real art. The input stream may want to own the touch-button icons
(`ui.syncTouchButtons`, one call in main.js). The HUD does not set
`drawHUD.honoursHudA`, so the clear-routine wrapper in world.js keeps fading it.
