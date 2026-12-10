# World 7: Abyssal Coast (levels 31-35)

Code: `src/levels_w7.js`. World song family: `abyss` (levels), `underwater` (swim rooms), `boss2` (Krakenbeard).

## Level matrix (planned before any tile was placed)

| # | Level | Theme | One-sentence idea | Hero prop | Debuting enemies (in order) | Returning enemies | Featured ability | Gem gates | Bonus room | Structure | Rating |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 31 | Coral Catacombs | coral | Currents carry you through the reef's flooded catacombs. | `windzone` currents under water | Gloomgill (`angler`), Zapeel (`eel`) | chomper, jelly, crab | **STONE debut**: turn to stone to sink through upwellings | g1 updraft onto the reef arch (free), g2 bonus room, g3 vent pocket (stone) | red-coin ring in a current loop | key / backtrack: dive, swim back under the reef for the key, ride the rip back, unlock the gate | 6 |
| 32 | Shipwreck Shoals | wreck | Blast from wreck to wreck in barrel cannons. | `barrel` | Polly Roger (`parrot`), Ferryback (`turtle`, a helper) | crab, gull, cannon, puffer | **DRILL debut**: bore down through the decks | g1 crow's nest (barrel aim), g2 drilled hold (drill), g3 bonus room | p-switch coin rush in the ghost ship's hold | linear deck run + ghost-ship interior sub-room with switches | 7 |
| 33 | Stormbreak Cliffs | storm | Climb a sea cliff while the gale switches direction in gusts. | room wind that alternates in gusts (+ `windzone` updrafts) | Inkling (`inkling`), Gusty (`gusty`) | gull, nimbo, bat | **ability fork**: Umbrella (outer face) or Grapple (inner chimney) | g1 tide cave, g2 fork reward, g3 bonus room | vertical coin shaft up an updraft chimney | vertical, branching (two routes up) | 8 |
| 34 | Titan's Spine | ruins | Swing across the fallen titan's broken spine on ropes over the void. | `rope` | Ruin Sentinel (`sentinel`), Slingstar (`star`) | bee, owl, shade | **BUDDY debut**: the bird fetches coins over the void | g1 rope-swing islet, g2 buddy cache, g3 bonus room | mini-puzzle (switch blocks + sentinel step) | linear, set-piece track ride between pendulums | 8 |
| 35 | Leviathan's Lair | lair | Light the abyss lamp by lamp to reach Captain Krakenbeard. | `lamp` (the lair theme is dark; no `darkzone` needed) | none (exam) | angler, eel, inkling, star, gusty, turtle | exam, no debut; door block hurts the boss | g1 lit grotto in the Drowned Gallery, g2 Kraken's Hoard, g3 **super-secret: DRILL + STONE together** (Leviathan's Heart) | the Kraken's Hoard (dark treasure room, pinata block) | short approach exam -> boss arena | 9 |

Every critical path is beatable with no ability except each debut's single forced use, which has its
block (and a refill) right before it. Ability gates that must hold are entity gates or 3+ tiles thick.

## As built

Blocks per level: L31 stone blocks + quakeblock; L32 quakeblock (debut) + drill blocks; L33 fork blocks;
L34 buddy block + heartblock; L35 bridgeblock (race over the sea), heartblock (before the door), pinatablock (hoard),
the boss-door flame block (a fireball fires Krakenbeard's cannons).

### 31 Coral Catacombs
Upper reef islands and Gloomgill's pool, a down-current over urchins, the reef roof with a contrary upper lane,
the Lock Hub (CP1, STONE debut: sink through the upwelling), the westbound catacombs (eel in the current, hidden
grotto door over a coin column), the Rip set piece back east (CP2 before it), the elevator current, unlock, the shore.
Gems: g1 geyser arch (free), g2 Pearl Grotto bonus, g3 stone-plate clam on the shore (3 gates deep, 3-thick back wall,
so blink can't skip it; `--all-powers`: needs stone). reachHint: geyser `[34,9,31,3]` (replay `L31_gem1_geyser`).
Replays: `L31_gem1_geyser`, `L31_key_bubble`, `L31_gem3_plate`.

### 32 Shipwreck Shoals
Beach (Polly alone), first held barrel, wreck 1, Ferryback channel, crab deck with the quakeblock debut, auto barrel to
aiming barrel (RIGHT on, UP-RIGHT for g1 yardarm), scale pans, the Big Wreck (CP1, DRILL debut: cargo pile, then the
3-brick bulkhead), the ghost ship's two-switch airlock (hold door on the bosun's shelf), CP2 and the barrel volley
under cannon fire. Gems: g1 yardarm, g2 drilled forward hold (3 tiles of bigrock: drill only), g3 p-switch hold.
reachHint: hold `[6,12,23,4]` (`L32_gem3_pswitch`). Replays: `L32_*` (9).

### 33 Stormbreak Cliffs
Vertical. Base walk left (tide cave g1, tide pools with an inkling), CP1 and the fork: UMBRELLA outer face in the
alternating gale (updraft eyrie g2) or GRAPPLE inner chimney (bats, ledge ladder, bonus alcove). Summit CP2, the ridge
(pinnacles, swing platforms, thundercloud) to the lighthouse. Both routes climb with no ability.
reachHint: blowhole shaft `[3,57,16,7]` (`L33_gem3_blowhole`). Replays: `L33_*` (3).

### 34 Titan's Spine
Skull, rope 1 over a rib, sentinel terrace (vault lintel), opposite-phase rope pair (g1 islet), crumbling vertebrae and
donuts, CP1 with the BUDDY debut (coins over the void, then the neck-wall bird gate), Slingstar trench, g2 shrine behind
a second bird gate, two track rides between pendulums, CP2, three ropes over the great drop. g3: Sentinel's Vault
(sentinel as a step, domino row). reachHints: tracks `[150,12,171,12]`, `[184,12,203,8]` (`L34_track_rides`), vault
`[18,12,22,5]` (`L34_gem3_vault`). Replays: `L34_*` (8).

### 35 Leviathan's Lair (boss)
Exam, no debut; dark lair lit lamp by lamp. Mouth (start lamp lit, two ? blocks, hidden hoard door up on the left
ledge, tell: coin arc + lamp), three rock stacks under a Gusty (33), the bridgeblock race over the sea, Ferryback across
open water (hidden 1UP, coin tell), the Drowned Gallery swim sub-room (eel, current squeeze, angler, inkling; g1 in a lit
grotto), CP1 with drill + stone muffins and a bigrock pit (coin column tell), twin phase ropes (34), the Slingstar trench
(34), CP2, heartblock, the flame block before the door (fireball fires Krakenbeard's cannons), arena from
`J.BOSS_ARENAS.kraken()` with `boss2`.
Gems: g1 gallery grotto, g2 Kraken's Hoard (bonus: chests, pinata, shelf), g3 super-secret Leviathan's Heart: drill the
pit (hidden door at its foot), then drop from the ledge as a statue onto the plate (3 gates). `--all-powers`: needs
drill + stone; drill alone or drill with any other power does not reach it. No reachHints.
Replays: `L35_*` (12).

## Notes for other teams
- reach.js does not model `windzone` or `sentinel`, and cannot leap out of water onto a ledge: give exits a kelp vine.
- The camera frames feet at 80% of view height: only about 3 rows below a floor are visible, so keep seas shallow.
- Stone Skin must be held (it ends 10 frames after release) and lasts at most 70 frames.
- Gusty hurts on contact: keep it off jump arcs.
