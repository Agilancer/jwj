# Mini games roster: the 10 bonus games

Code: `src/minigames.js` (scene + all ten games), art: `src/art_minigames.js` (sprites prefixed `mg_`).

## Using them

* Scene: `J.ui.minigame` (`touch: true`). Enter with `J.game.go('minigame', { next: 'map' })`;
  the results screen already does this after each non-boss level (src/ui.js).
* `arg.id` (0-9) forces a game; otherwise the next id comes from a shuffled bag saved in
  `J.save.mgBag` (last game in `J.save.mgLast`, never repeated across a refill), written with `J.writeSave()`.
* When done it calls `J.game.go(arg.next || 'map')`.
* Debug: `node tools/drive.js "scene=minigame&i=4" out` (i = id below). Keys: arrows, z = JUMP, x = ACTION.
* Flow: title card (name, one-line rules naming the player's buttons, "WIN UP TO 3 LIVES") ->
  3-2-1 -> play -> result card. The result card pops each life with "+1UP" and `oneup`, adds
  `J.session.lives += lives` and `J.session.coins += coins` (every 100 coins becomes an extra life).
* Music: plays the songbook's `minigame` song (or its aliases `bonus` / `mgfair`). If none
  exists, minigames.js defines its own fairground loop as `mgfair`.
* JUMP and ACTION do the same thing in every game. In Bell Ringer, Lucky Reels and Jump Rope a tap
  anywhere also counts as the button.
* The HUD stars show lives earned so far (Memory Match shows the lives still reachable, dimmed).

## The games

| id | game | controls | rules | lives | coins |
|---|---|---|---|---|---|
| 0 | BELL RINGER | JUMP | 3 swings. A power arrow sweeps the tower; press as it nears the top. The ring zone shrinks and the arrow speeds up each swing. | 1 per ring (max 3) | 8 per ring (12 at max power), 3 near miss, 1 otherwise |
| 1 | MEMORY MATCH | d-pad + JUMP | 4x4 cards (8 pairs of power-up icons) shown for a peek, then flipped. Find all pairs before 8 misses. | all pairs: 3 if misses <= 2, 2 if <= 4, else 1; 8 misses = 0 | 2 per pair, +6 for finishing |
| 2 | COIN RAIN | left/right + JUMP (down + JUMP drops through a ledge) | 25 s. Catch falling coins (gems = 5) on the floor and two balloon ledges. Spike balls fall and roll; a hit knocks out up to 4 coins. | 20 / 33 / 46 caught = 1 / 2 / 3 | caught / 2 |
| 3 | LUCKY REELS | JUMP | 3 spins. Press to stop each reel (star, coin, heart, gem, 1UP). Each reel slips one notch after the press. | 1 per three-of-a-kind (max 3) | triple 10-15 (1UPs +5), pair 4, no match 1 |
| 4 | BALLOON POP | up/down + JUMP | 10 darts, 32 s. Aim the slingshot and pop the balloons as they float up. Gold balloons are worth 3 points and give a dart back. | 9 / 14 / 20 points = 1 / 2 / 3 | points x 2 |
| 5 | WHACK-A-GRUMBLE | d-pad (one burrow per direction) | 26 s. Bonk Grumbles as they pop up (gold = 3 points). Bonking the frog costs 3 points; bonking an empty burrow costs a moment. | 12 / 21 / 30 points = 1 / 2 / 3 | points |
| 6 | ECHO DRUMS | d-pad (one drum per direction) | Simon-style: listen, then play the beat back. Starts at 4 beats, +1 each round, up to 10. Two mistakes end it (the first replays the beat). | longest beat 6 / 8 / 10 = 1 / 2 / 3 | longest x 2 |
| 7 | SHELL SHUFFLE | left/right + JUMP | 3 rounds. Watch the gem go under a cup, follow the shuffle (more and faster swaps each round), pick a cup. | 1 per correct pick | 5 per correct pick |
| 8 | JUMP ROPE | JUMP | Hop over the rope as it swings under Jamie. The tempo changes every few hops (a SLOW/MED/FAST gauge shows it). 3 hearts; a trip costs one. | 7 / 13 / 20 hops = 1 / 2 / 3 | hops (25 for 20 hops) |
| 9 | SKY FISHING | hold JUMP | 30 s. Hold to lower the hook, let go to reel in. Deeper fish pay more (1 / 2 / 4, treasure chest 6). Boots are worth 0; jellyfish zap the hook and free your catch. | 13 / 21 / 30 points = 1 / 2 / 3 | points |

Expected results: about 1 life for a casual player, about 2 for a practised one, 3 for a perfect run.
Play time is 15-40 s for most games. Bell Ringer and Lucky Reels are shorter (about 10-20 s).
