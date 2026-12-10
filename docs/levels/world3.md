# World 3: Whispering Wilds (levels 11-15)

Code: `src/levels_w3.js`. Song family: `wilds` (jungle, swamp, falls, canopy), `underwater` (temple), boss room `boss2`.
Replays that back every `reachHints` entry: `tools/replays/L1x_*.txt` (run with
`node tools/drive.js "<query in the file's first comment>" out @tools/replays/<file>`).

## Level matrix (planned before any tile was placed)

| # | name | theme / song | one-sentence idea | hero prop | debut enemies (in order) | returning enemies | ability debut | gem gates | bonus room | structure | rating |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 11 | Tanglevine Jungle | jungle / wilds | Swing across rivers and pits on jungle vines. | `rope` | cocomonk, fuzzpede | frog, bee, snap, puffer, spider | **grapple** ("your own vine") | 1: high release from a vine; 2: grapple-only canopy nest (hook-ring spot); 3: bonus room shelf | red-coin ring vine room | horizontal, **branching** (canopy route / river route) | 3 |
| 12 | Murkmire Swamp | swamp / wilds | In the murk everything that holds you sinks, so keep moving. | `donut` (sinking logs) + `lift` | bogglob (+globlets), shellback | frog, bat, owl, snap | **surf** (skim the bog) | 1: bubble ride to a mossy shelf; 2: p-switch room; 3: surf-only side channel (current-river spot) | p-switch coin rush | horizontal, slow tension, ferry ride set piece | 4 |
| 13 | Sunken Temple | temple / underwater | Swim the flooded temple to find the key and switches that open its dry chambers. | `key`/`lock` + `switch`/`sblock` | chomper, voltel | jelly, crab, bat | none (classics: frost, tiny) | 1: red-switch vault; 2: tiny-tonic crawlspace; 3: bonus shaft | vertical swim coin shaft | **key / backtrack** hub (swim room) | 4 |
| 14 | Thunder Falls | falls / wilds | Climb the cliffs beside the falls, blasted upward by barrel cannons. | `barrel` | puffseed | gull, owl, bee, cocomonk | **seed** (beanstalk) | 1: puffseed staircase ledge; 2: seed-only cliff nook (soil-patch spot); 3: bonus cave | barrel-aim mini-puzzle behind the falls | **vertical** climb | 5 |
| 15 | Canopy Colosseum | canopy / wilds, arena boss2 | A treetop final exam of vines, barrels and Wilds foes, then Queen Thornelia. | `tplat` (cable cars) | tiki | cocomonk, fuzzpede, bogglob, puffseed, snap | none (exam) - **ability fork**: grapple route / seed route | 1: fork reward; 2: tiki arena; 3: bonus | treehouse chest + scale puzzle | short approach + boss arena | 5 |

World-level rules this plan follows:
- Mood alternation: athletic (11), slow/careful (12), exploratory swim (13), vertical gimmick (14), fortress/boss (15).
- Every W3 enemy is introduced alone on safe ground before it is combined: cocomonk 11, fuzzpede 11, bogglob 12,
  shellback 12, chomper 13, voltel 13, puffseed 14, tiki 15.
- Ability debuts: one per level (11 grapple, 12 surf, 14 seed); each gets a safe first use, a forced use on the
  critical path with its block right before it, and a secret only it opens. No W4-W8 debut abilities appear in W3;
  the other power blocks hold classic abilities.
- Carried-in abilities: set pieces sit under ceilings so a jetpack/rocket cannot skip them.
- Nothing the player needs sits in the top 3 rows of a room.

## Ability locks still to place (lock props not merged yet)
The spots are built so the lock can be dropped in without moving anything:
- L11 hook ring (grapple): the canopy nest with gem 2.
- L12 long current river (surf): the side channel to gem 3.
- L14 soil patch (seed): the cliff nook with gem 2.

(Per-level beat lists, secrets and hints follow below as each level is built.)

## Levels 14 and 15 as shipped (lean builds)

The owner asked to ship before the World 3 builder finished, so levels 14 and 15 were built lean:
one main room each, plus the boss arena in 15. The matrix above shows the original plans.

**14 Thunder Falls** (`src/levels_w3.js`, one 196x20 room). Barrel cannons blast Jamie up three
cliffs and across two plunge rivers.
- Puffseed debut at the start, then the Seed Pouch debut at CP1. Its soil-patch secret holds
  gem 2, and the forced use is the 7-tile third cliff.
- Falling logs on the lip of the big falls.
- Hard Hat plus lift block up to gem 3 in a cave mouth.
- A cannon salvo up the summit cliff to the bell.
- Secrets: the spray ledge (gem 1), the soil chimney (gem 2), the lift cave (gem 3).

**15 Canopy Crown** (one 150x17 room plus the arena). The world's exam, with no debut.
- Root path and boughs (gem 1 two hops up), and a vine over the first wide gap.
- CP1 with a Grapple block. A hook ring swings to the gem-2 nest (secret).
- A Seed block. A soil patch grows a stalk to a high nook (secret).
- Gem 3 up the hanging boughs.
- A hidden 1UP block (the gap in the coin row is the tell) is the step to the third secret.
- CP2, a Heart Block and a Flame block (fire hurts Thornelia's bulb double), then the boss door
  into `J.BOSS_ARENAS.thornelia({ item: 'flame' })`.

`node tools/reach.js 14-15` and `--all-powers` report both COMPLETABLE with no ability carried in.
Each secret needs an ability that the level itself provides. No reachHints, no replays.

Not done (from the original plan): L15's cable cars and barrels, a bonus room in either level,
and the L14 branching route.
