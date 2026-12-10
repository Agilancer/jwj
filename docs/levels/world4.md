# World 4: Spookmoor (levels 16-20)

Source: `src/levels_w4.js`. Songs: `spooky` (levels and bonus rooms), `boss2` (Maestro Phantasmo).
W4 ability debuts: Boomerang (L17), Shadow Cloak (L18), Gale Horn (L19). Ability locks: corner switch
(L17 tomb, L20 fly gallery), laser grid (L18 jewel closet), pinwheel (L19 storey 1, forced, and the
belfry gem). Block debuts: Seer Block (L16), Clock Block (L19), Domino (L20). Every critical path
works with no ability carried in. A forced ability use is always given in the level, with a refill
block beside the lock.

Name note: `src/map.js` and `ui.js` call 17-19 'Gloomstone Graves', 'Mournwood Manor' and
'Tick-Tock Tower'. The levels register as GRAVESTONE GROVE, HAUNTED MANOR and CLOCKTOWER CLIMB,
which are the names in the brief.

## Level matrix (as built)

| # | level | idea | debut enemies | returning | power-ups | blocks | bonus room |
|---|---|---|---|---|---|---|---|
| 16 | PUMPKIN HOLLOW | Cider barrels blast Jamie across the harvest. | Jack-o'-Trot | owl, spider | Seed Pouch, Frost Mint | seer, magnet | Cider Cellar (red-coin ring on barrel lines) |
| 17 | GRAVESTONE GROVE | Spirit bells swap which ghost platforms are solid. A high/low road fork. | Grave Grabber, Shygeist | Jack-o'-Trot, bat | Boomerang (+refill), Grapple, Surf | frost, heart | the Crypt (bell puzzle) |
| 18 | HAUNTED MANOR | Find three keys. Each lock is met before its key, and a mirror leads back. | Mr. Vanish, Bonestack | Shygeist, bat, spider | Shadow Cloak (+refill) | seer, bomb, slot | Treasury (P-switch coin stair) |
| 19 | CLOCKTOWER CLIMB (vertical, 30x80) | Ride the gear carriages up the tower past pendulums. | Cuckoo Clock | Mr. Vanish, Bonestack | Gale Horn (+2 refills) | clock, bridge, balloon | Gear Loft (gear ring ride) |
| 20 | PHANTOM OPERA (boss) | Rope swings over the stage traps, then Maestro Phantasmo. | Opera Masks | Shygeist, Cuckoo Clock | Boomerang (+refill), Flame; the arena ? block holds a Boomerang | disco, domino, heart | Orchestra Pit (note stands, domino row) |

## 16 PUMPKIN HOLLOW (254 wide)
Beats:
1. Farm gate, and a lone Jack-o'-Trot (43).
2. Intro: an up-barrel onto the hay bank (51).
3. Farmyard: the owl, the Seed Pouch (65) and the barn hayloft.
4. Develop: barrels over the bramble beds (87-129).
5. Checkpoint 1 (133), the Frost Mint and the Magnet Block.
6. Twist: aim barrels over the bog (144-177).
7. Checkpoint 2 (182).
8. Set piece: the cider mill run. Six barrels cross a 30-tile mill race under a roof (190-229).
9. Conclusion: one aim barrel over the last ditch to the bell knoll, then the goal (251).

Gems:
1. The hayloft (76,6). Plant the seed on the chopping stump (the ability reward).
2. The Cider Cellar shelf.
3. The moon ledge (241,5). Fire the last aim barrel up-right.

Secrets (4):
- The pocket behind the start, reached through the soft foot of the earth bank. Tell: coins run into the bank, and the Seer Block peeks back at it.
- A hidden 1UP (82,10). Tell: a gap in the coin row.
- The cellar door on the ledge over the second bog aim barrel. Tell: the coin column says "fire straight up".
- The mill attic big coin. Fire the aim barrel up-right; the coins point at it.

reachHint `[192,13,204,3]` (main) covers the mill aim barrel's up-right shot into the attic. Replay: `tools/replays/L16_mill_attic.txt`.

## 17 GRAVESTONE GROVE (250 wide)
Beats:
1. A lone Grabber (22).
2. Intro: the blue bell makes a ghost bridge (33-46).
3. Develop: the yellow ghost stair (61-65).
4. Chapel Hill: the Boomerang debuts on a Jack-o'-Trot.
5. Checkpoint 1 (110).
6. The crypt gate: throw the boomerang through a ghost wall to ring the green bell. A refill block stands beside it.
7. The fork: the Grapple high road on hanging rails, or the Surf low road across the Drowned Graves (144-179).
8. Checkpoint 2 (192) and the Heart Block.
9. Conclusion: the bell gauntlet. Ring each bell mid-jump (203-221).
10. The Shygeist debuts alone on safe ground, next to the Frost Block. Then the goal (247).

Gems:
1. The tomb alcove (98,11), behind a gate. The boomerang corner switch on the grave slab opens it (the ability reward).
2. Under the sunken crypt roof on the low road (161,13).
3. In the Crypt bonus room. Its door is on the gatehouse roof at the end of the high road.

The gems sit at x 98, 161 and 184 (the Crypt door), not one per third: the first third teaches the bells.

Secrets (3):
- The tomb alcove. Tell: the bullseye and the gate are in plain view.
- A hidden 1UP (168,9).
- The Crypt door.

reachHint `[117,13,121,13]` (main) covers the green bell: reach.js does not simulate a switch rung by a thrown boomerang. Replay: `L17_gate_boomerang.txt`.

## 18 HAUNTED MANOR (230 wide, indoor)
Beats:
1. Start in the Foyer (30).
2. West Gallery: key A, Mr. Vanish alone, and the mirror pair.
3. Lock A (40), then checkpoint 1 (43).
4. East Hall: a Bonestack alone, and the door to the dark Library. Key B is on its top shelf; light the lamps.
5. Lock B under the lintel (100), then checkpoint 2 (103).
6. The Cloak debuts: phase through a tall Bonestack in a low corridor.
7. The grand stair, with lock C on the landing.
8. Checkpoint 3 (197).
9. The Ward: a forced cloak through an iron-maiden corridor, with a refill block beside it.
10. Key C, and the mirror home to lock C.
11. The upper hall (Vanish, Bonestack), then the goal (143,7).

The level has three checkpoints on purpose. A respawn rebuilds every key and lock, so each checkpoint bell sits just past a lock.

Gems:
1. The sealed portrait alcove, reached through the gallery mirror.
2. The Library's top corner.
3. The jewel closet behind the laser grid (cloak; the ability reward).

The closet's way out is a mirror up into a sealed booth. The booth's blue switch drops its wall. Nothing reaches the booth from outside.

Secrets (4):
- A hidden 1UP (11,10). The foyer Seer Block shows it.
- The portrait alcove.
- The Treasury. Its crate seal is blown by the Bomb Block beside it.
- The jewel closet.

## 19 CLOCKTOWER CLIMB (vertical, 30x80, indoor)
The storeys zig-zag up:
- Storey 0: the Cuckoo Clock debuts alone. The gear lift is the intro, with gem 1 on a shelf off the lift.
- Storey 1: the Gale Horn debuts (bat Mr. Vanish's cards back). Then the pinwheel lifts the stair-closet gates. This use is forced, with a refill block beside it.
- Storey 2 (develop): checkpoint 1, and a gear carriage over spikes under a pendulum.
- Storey 3 (twist): three fast pendulums, which the Clock Block slows. The Bridge Block's ladder leads to the Gear Loft door.
- Storey 4: checkpoint 2, and a Bonestack that a stub pillar keeps away from the checkpoint. Then the set piece: a Balloon Block ride up the cuckoo shaft under the great pendulum.
- Belfry (conclusion): the bell lift rides over the goal wall, under the swinging clapper.

Gems:
1. The lift shelf (19,68).
2. The Gear Loft crown.
3. The bell-rope nook (21,10). Stand on the lift and blow the belfry pinwheel (gale; the ability reward).

Secrets (3):
- A hidden 1UP (22,49). Tell: a coin pair round an empty spot.
- The Gear Loft.
- The bell-rope nook.

## 20 PHANTOM OPERA (boss; approach 150 wide, indoor)
Beats:
1. A practice rope over the boards.
2. The Opera Masks debut alone over open floor, with the Boomerang nearby.
3. Gem 1, the fly gallery: a corner switch behind a crate lip, with a refill block beside it.
4. Trap 1: one rope.
5. Trap 2: a rope, a hanging flat, then a rope.
6. The orchestra rail, with the trapdoor into the pit.
7. Checkpoint 1 (94) and the Disco Block.
8. Set piece, the Grand Drape: four swings and a rest flat over the long trap, with masks over the flat.
9. The prompter's box, with a Cuckoo Clock on top.
10. Checkpoint 2 (137), the Heart Block, and the Flame block (fire hurts the Maestro).
11. The stage door (145), with a Shygeist behind it.
12. The arena: `J.BOSS_ARENAS.phantasmo({item:'boomerang'})`, music `boss2`.

Gems:
1. The fly gallery (43,7). The boomerang lock (the ability reward).
2. The Orchestra Pit podium. Bounce up the note stands. The domino row pays a coin for each domino, and a 1UP.
3. The box ledge in the flies (127,4). Climb the last rope (coins run up it) and leap off near the top.

Secrets (4):
- The fly gallery.
- A hidden 1UP (82,10).
- The pit trapdoor. Tell: the coins dip into the rail.
- The gem 3 ledge.

A carried-in jetpack or cloud can shorten the rope crossings, but cannot skip the boss.

## Checks and replays
- `node tools/reach.js 16-20` and `--strict`: all COMPLETABLE. The only strict XX is L16 12,13, which is behind a fake wall.
- `--all-powers`: every exit is reachable with no ability. Some results are checker over-approximations. In reach.js, blink (and seed vines in L20) pass shut gates and the laser grid; in the game they do not. So the L17 tomb, the L18 closet and the L20 gallery list blink or seed next to the real key ability.
- Replays: all 35 pass.
  - `tools/replays/L16_*` (14), `L17_*` (8), `L18_*` (4), `L19_*` (4).
  - `L20_*` (5): rope_traps, grand_drape, fly_gallery, orchestra_pit, flies_gem.
  - Only L16_mill_attic and L17_gate_boomerang back a reachHint. The rest demonstrate routes.
  - L16_hayloft_seed is timing-sensitive.
  - L20_grand_drape clears the enemies, so it tests only the rope timing.
