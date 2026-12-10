# Shooter stages (J.ui.shmup)

Scene: `J.ui.shmup = { touch: true, enter(arg), update(), draw(ctx) }`, `arg.n` (or `arg.index`) = 1..5.
Code: `src/shmup.js` (engine, stage data, bosses), `src/art_shmup.js` (all sprites, prefix `sh*` / `sb*`).
Exports for tools: `J.SHMUP_STAGE`, `J.SHMUP_RIDES`, `J.shmupStat()` (summary for drive evals), `J.shmupDebug()` (live state).

## Controls
- Move: 8 directions, smooth acceleration (keyboard / gamepad / touch stick).
- JUMP = shoot (hold for auto-fire). ACTION = special bomb (clears enemy bullets, hits everything on screen, short invulnerability) when the SPECIAL meter is full. The meter refills from kills, wiped waves and SPECIAL pickups.
- PAUSE opens the scene's own menu: RESUME / RESTART (confirm) / MAP (confirm).
- The hitbox is the small glint on the rider. Touch controls fade while the craft flies behind them.

## Rules
- 3 hearts, invulnerability after a hit, a hit costs one weapon level. 0 hearts costs a `J.session.lives` and restarts from the last checkpoint (mid-stage marker or boss door) with weapon level at least 2. 0 lives -> `J.game.go('gameover')`.
- Coins -> `J.session.coins` (100 = 1UP), score -> `J.session.score`.
- Power-ups come from marked carriers (and some breakable blocks): WEAPON capsule cycles SPREAD / RAPID / PIERCE (3 levels each), BUDDY option drone (max 2), SHIELD, HEART, SPECIAL refill, coin bursts. Killing a whole wave gives a WAVE! bonus.
- Stage clear tally: coins, waves wiped, no-hit (whole run or boss), lives. On confirm: `J.stageCleared('shmup', n)` then `J.game.go('map')`. Best score kept in `J.save.best.s<n>`.

## Stages (boss arrives at)
1. Skyward Dash (red biplane, 126 s): gull, puff, dart (diver), nimb (shooter), gyro (tank), kite (from behind), tur1 on floating isle, carry1, mid1 (sky galleon).
2. Deep Dive (yellow sub, torpedoes, cave terrain, currents, 144 s): fish, jelly, urch (tank), squid, shark (diver), clam (terrain turret), eel (from behind), block2, carry2 (turtle), mid2 (hermit crab).
3. Midnight Flight (witch's broom, lightning bolts, head/updrafts, 131 s): bat, ghost, jack (pumpkin shooter), witch (diver), skull (tank), crow (from behind), garg3 on spire, carry3, mid3 (cauldron).
4. Asteroid Run (rocket, splitting asteroids, laser gates, 135 s): ufo, drone, rockL/M/S, seek, gun, orb (tank), comet (from behind), pylon, block4, carry4, mid4.
5. Storm the Dominion (dragon, fire breath, lava terrain, geysers, 141 s): imp, wisp, blob (lava hopper), vult, garg, tur5, golem (tank), ebat (from behind), block5, carry5, mid5 (magma manta).
Boss minions: sbat, msl, fish.

## Bosses (gauge = weak point + barriers; phases at 2/3 and 1/3)
1. CAPTAIN THUNDERHEAD (storm zeppelin): core in gondola behind 3 cloud puffs; 2 rain cannons (shoot off to stop aimed rain). Attacks: rain, bolt (lightning columns), gust (wind push), gulls.
2. GLIMMERJAW (anglerfish): lure is the weak point; fins fire spine fans (destructible). Attacks: bubbles, spines, spit (fish), lunge (row warning, dash).
3. COUNT BATULA (bat count): chest medallion; cape wrap shields it; wings drive the bat swarm (destructible); 2 familiars. Attacks: swarm, fangs, guard, mist (teleport with tell).
4. DREADNOUGHT XARGON: core behind 3 barrier bars; 3 turrets and 2 missile pods (destructible). Attacks: turrets, missiles (homing), laser (telegraphed beam), drones.
5. IGNAROK THE BONE WYRM: 11-segment body, glowing head is the weak point, 3 vents (gauge, fire aimed shots). Attacks: cruise, breath (fire fans), dive (geyser tell, burst from lava), rain (meteors).

## Audio
Songs tried in order: stage `shmup` then sky/caverns/factory/lava/castle fallbacks; boss `shmupboss` then `boss`/`castle`; clear `clear`.
SFX used: boom bosshit break bubble cannon charge checkpoint clank coin dash die fire flap giant growl hurt laser oneup pause pop powerup roar score select shield splash stomp swish thunder tick warp whoosh zap. Newer names (boom bubble charge clank growl laser splash swish thunder warp whoosh zap) use existing fallbacks unless `J.audio.SFX` is exported and contains them.

## Debug params
`scene=shmup&i=N`, `t=<seconds>` (start mid-stage), `boss=1` (boss door), `phase=2|3`, `lvl=1..3`, `wpn=spread|rapid|pierce`, `opt=0..2`, `god=1`, `auto=1` (autopilot), `ff=1..8` (fast-forward).
