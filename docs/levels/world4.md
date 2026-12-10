# World 4: Spookmoor (levels 16-20)

Source: `src/levels_w4.js`. Song family: `spooky` (levels), `boss2` (Maestro Phantasmo).
Difficulty targets from the 40-level table (W4 = 4-6): a sawtooth drop after the Thornelia boss,
then a climb to the Phantasmo exam.

## Level matrix (planned before any tile was placed)

| # | level (theme) | one-sentence idea | hero prop | debut enemies (in order) | returning older enemies | featured ability | gem gates | bonus room | rating |
|---|---|---|---|---|---|---|---|---|---|
| 16 | PUMPKIN HOLLOW (`pumpkin`) | Cider barrels blast Jamie across the moonlit harvest. | `barrel` (hold, auto and aim barrels) | `jacko` | `bat`, `owl`, `spider` | `seed` (returning from W3); Frost Mint freezes Jack-o'-Trots so they leave no flame | G1 seed beanstalk to the hayloft (soil-patch lock goes here); G2 cider cellar (bonus); G3 an aim-barrel shot to the moon ledge | red-coin ring in the Cider Cellar, ridden through barrels | 4 |
| 17 | GRAVESTONE GROVE (`graveyard`) | Ring the spirit bells to swap which ghost platforms are solid. | `switch` + `sblock` (spirit bells and ghost platforms) | `grabber`, `shygeist` | `jacko`, `bat`, `owl` | **debut: `boomerang`** (rings bells from afar); ability fork: `grapple` high road vs `surf` low road | G1 a bell only the boomerang reaches (corner-switch lock spot); G2 high road (grapple); G3 crypt puzzle (bonus) | switch mini-puzzle crypt | 5 |
| 18 | HAUNTED MANOR (`manor`) | Find the three wing keys to open the grand stair. | `key` + `lock` (supported by `tele` mirrors and `lightswitch`es) | `vanish`, `bonestack` | `shygeist`, `bat`, `spider` | **debut: `cloak`** (phase through the ghost corridor) | G1 east gallery behind a mirror pair; G2 dark library; G3 cloak-only ward (laser-grid lock spot) | p-switch coin rush in the Treasury | 5 |
| 19 | CLOCKTOWER CLIMB (`clocktower`) | Ride the clockwork gear tracks up the inside of the tower. | `tplat` (gear rails; pendulums, firebars, conveyors and a p-switch bridge support it) | `cuckoo` | `gearbot`, `thud`, `bonestack` | **debut: `gale`** (gust hop to the escapement ledge; blows Gearbots off girders) | G1 gale hop (pinwheel lock spot); G2 belfry; G3 coin shaft (bonus) | vertical coin shaft | 6 |
| 20 | PHANTOM OPERA (`opera`) | Swing through the backstage rigging on ropes to reach the stage. | `rope` (with `swingplat` flats) | `masks` | `vanish`, `shygeist`, `cuckoo` | exam: no debut; the block before the boss door gives an ability that can hurt Phantasmo | G1 fly loft; G2 orchestra pit (bonus); G3 rope-swing super secret | note-block orchestra pit | 6 |

World structure (critic note 7): **vertical** = 19, **branching** (two routes and the ability fork) = 17,
**key / backtrack** = 18, **prop-driven ride** = 16 (barrel chains), boss exam = 20.
Abilities offered in W4 are only the W4 debuts (boomerang, cloak, gale), the W3 debuts (grapple, surf,
seed) and the original twelve; nothing that debuts in a later world appears here.
Hero props are not reused as heroes elsewhere in the world (supporting appearances are noted per level).

Ability-lock spots (critic note 3; the lock props are not merged yet). Each spot is already built as a
reachable, empty alcove guarding a secret, ready for the lock entity:
- L16 soil patch (seed): the hayloft gem.
- L17 corner switch (boomerang): the bell-tower gem; long current river (surf): low-road cache; hook ring (grapple): high-road gem.
- L18 laser grid (cloak): the ward in front of the gem-3 study.
- L19 pinwheel (gale): the escapement ledge gem.
