# World 5: Sugarspire (levels 21-25)

Theme family: candy. Song: `candy` for every level (the boss arena brings its own boss song).
Difficulty (path rating, 40-level table): 21 = 5, 22 = 5.5, 23 = 6, 24 = 6.5, 25 = 7.

## Level matrix (planned before any tile was placed)

| | 21 GUMDROP HILLS | 22 CHOCOLATE RIVER | 23 TOYBOX TOWN | 24 CARNIVAL COASTER | 25 BIG TOP |
|---|---|---|---|---|---|
| theme / bg | gumdrop | choco | toybox (indoor playroom) | carnival (dusk, fireworks) | bigtop (inside the tent) |
| one-sentence idea | Every sweet is a spring: hold JUMP on note blocks and gumdrop caps to bounce as high as you dare. | Nothing on the river lasts: donuts sink, bubbles pop and ducks drift, so keep moving. | Rearrange the toys: push crates and blast walls to open each wing of the playroom. | Ride the coaster: mine-cart runs over gaps and foes, linked by cannon barrels and boost pads. | Circus exam: climb the tent on trapezes, cannons, seesaws and tightropes to the high wire. |
| hero prop (not reused as hero) | note block | donut | crate (+ TNT) | minecart | rope (trapeze) |
| supporting props | gumdrop caps (`bounce`), bumpers, boost pad | ducky ferries, bubble vents, lifts | TNT, ON/OFF blocks, keys and locks, teleport pads, p-switch | barrels, boost pads, bumpers, red-coin ring, cart stops | barrels as cannons, seesaws, one-way tightropes, bumpers |
| debut enemies (in order) | gummy, ballooner | ducky (helper), taffy | jackbox, trooper | juggler, barnaby | none (exam) |
| returning enemies | bee, nimbo, frog | bogglob, gummy, bee | taffy, gearbot, spider | ballooner, gummy, trooper, owl | barnaby, juggler, jackbox, trooper, ballooner |
| featured ability | BUBBLE debut | ability fork: SURF (river route) or GRAPPLE (wafer-ceiling route) | BOMB debut | HAMMER debut (the high striker) | exam: no debut; bubble + bomb on the way, a hammer block at the boss door |
| other power-ups | pogo, heart | heart, shield | boomerang, heart | gale, shield | bubble, bomb, hammer, heart |
| gem gates | G1 bubble-only shelf; G2 gumball-machine bonus room (bumpers); G3 behind a fake wall in the summit | G1 on the surf route; G2 on the grapple route; G3 behind the chocolate falls | G1 bomb-only toy chest; G2 behind the key lock; G3 crate-stack puzzle | G1 hammer-only high striker; G2 red-coin tent; G3 on the coaster's top loop | G1 trapeze reach; G2 seesaw launch; G3 behind the high-wire curtain |
| bonus room type | gumball machine: bumper pinball climb | cocoa chimney: vertical coin shaft on bubble vents | toy chest: p-switch coin rush | prize tent: red-coin ring | trunk room: crate/seesaw mini-puzzle |
| structure | horizontal; a secret off-screen LEFT of the start (the world's assumption test) | BRANCHING: two routes after the fork | KEY / BACKTRACK hub with three wings | VEHICLE level | VERTICAL climb, then the boss arena |
| rating | 5 | 5.5 | 6 | 6.5 | 7 |

Ability debuts follow the critic rule: a safe first use, a forced use on the critical path with the
power block right before it (nothing that can hit Jamie between block and gate, so the ability cannot
be lost there), and a secret only that ability opens. Carried-in abilities (jetpack, cloud, rocket,
blink, stone) must not skip a set piece or a gate: gates are 3+ tiles thick or ceilinged.

The matrix above is the plan. Where the build differs, the per-level notes below are what shipped.

New blocks in W5: **pinatablock** (L22 chimney, L24 tent, L25 trunk), **slotblock** (L21 gumball
machine, L24 midway), **discoblock** (L24 before Barnaby, L25 at the boss door); heartblock in L22,
L23 and L25.

Ability locks: L21 bubble shelf (gem 1); L22 hook rings on the grapple road; L23 bomb walls (gem 1
pocket, the corridor, Demolition Derby); L24 peg rows, 3 thick so blink can't pass (corridor, high
striker gem 1); L25 a 3-wide bomb wall (the ring booth, optional 1UP).

## 21 GUMDROP HILLS (horizontal, 5)

Idea: every sweet is a spring. Beats: sugar cellar secret LEFT of the start; note-block intro;
BUBBLE debut (wand block, gummies to practise on, refill at 77); tap-bounce over candy spikes;
bell 1; low candy roof over soda (tap, don't hold); hidden door at 177 into the GUMBALL MACHINE
bonus (note-block climb, slotblock prize reel); bell 2; set piece SUGAR RUSH (40-tile relay over the
Soda Sea); gem 3 in a soft gumdrop mound (coin trail runs in).
Hints: [61,13→64,5] gem shelf (`L21_bubble_shelf`), [17,13→14,6] cellar roof (`L21_sugar_loft`),
[80,13→89,10] Fizz Gap (`L21_fizz_gap`), all bubble moves reach.js can't model.
Playtests: `L21_corridor`, `L21_gumball`, `L21_note_hill`, `L21_roof`, `L21_soda_notes`,
`L21_spike_notes`, `L21_sugar_rush`, `L21_summit`.

## 22 CHOCOLATE RIVER (BRANCHING, 5.5): the world's one ability fork

Idea: nothing on the river lasts. Beats: ducky pond intro; donut bridge + taffy; THE FORK (surf block
55 for the low river road, grapple block 59 for the high wafer road; both carry a gem path); low road
hides the COCOA CHIMNEY door (bubble-vent coin shaft, pinatablock 1UP); roads meet, bell 2,
heartblock; set piece FONDUE GEYSERS (30-tile lake, geysers on a beat); gem 3 in a pocket in the bank.
Hints: [22,13→24,7] hidden-block step (`L22_gem1`), [101,7→110,7] taffy bridge (`L22_high`),
[167,10→173,5] and [179,10→185,5] geysers over liquid (`L22_geysers`).
Playtests: `L22_chimney`, `L22_donuts`, `L22_low`, `L22_pond`.

## 23 TOYBOX TOWN (KEY / BACKTRACK, 6)

Idea: rearrange the toys. Beats: toy-block steps, hidden 1UP in a coin gap; BOMB debut (block 34,
brick booth = safe use, refill 45, 3-thick bomb wall in the corridor = forced use, 1-wide bomb wall
pocket = gem 1); trooper and spider; the key lock and the ATTIC wing (key + gem 2); set piece
DEMOLITION DERBY (bomb refill 140, brick walls under a thick ceiling); gem 3 by crate stack; the
TOY CHEST bonus (p-switch coin rush, door 203).
Hint: [109,13→119,13] taffy bridge (`L23_taffy`). Playtests: `L23_crate`, `L23_demolition`,
`L23_toychest`.

## 24 CARNIVAL COASTER (VEHICLE, 6.5), 277 tiles

Idea: ride the coaster and crash on purpose. A: the midway cart (shallow ditch, hidden 1UP 26,
juggler, cartstop, slotblock 40). B: HAMMER debut (block 49; brick booth = safe use; refill 62; a
ceilinged corridor shut by 3 pegs = forced use; the high striker, 3 pegs, guards gem 1). Bell 1 at 93.
C: second cart line (two lethal pits, two jugglers), discoblock, BARNABY on his stage; gem 2 above him
on a one-way ledge (land on his bar for the press). Bell 2 at 152. D: set piece THE BIG DIPPER
(roofed coaster: drop, step, three jugglers, cartstop fling). E: barrel cannon over the chasm; the
fake booth wall hides the PRIZE TENT (red-coin ring, pinatablock); boost pad launch through gem 3
over the slab; ballooner; goal.
Secrets: hidden 1UP (coin gap), tent (coins run into the booth), striker gem 1 '+'.
Hint: [140,11→143,5] Barnaby's press (`L24_barnaby`; reach doesn't model Barnaby or carts).
Playtests: `L24_midway`, `L24_hammer`, `L24_dipper`, `L24_cannon`.

## 25 BIG TOP (VERTICAL, 7) → JESTER JANGLES

Idea: the circus exam, a 44x50 climb in four tiers; each tier floor is 3 thick, so no carried-in
ability cuts through. Act 1 (ring, rightward): bomb block 8 and a 3-wide bomb-wall booth (1UP chest,
secret); juggler; the teeterboard (seesaw over an 8-wide spike trench; jump onto it); hidden 1UP in a
coin gap; the barrel cannon up the shaft to tier B. Act 2 (tier B, leftward): bubble block 36;
Barnaby penned by two kerbs; **gem 1** on the tightrope above the pen (bubble double jump or his
press); juggler; a bubble vent up through the hole to tier C. Bell 1 at (8,24). Act 3 set piece THE
FLYING TRAPEZE: three ropes over a 22-tile gap (a fall lands on tier B); **gem 2** on the catcher's
perch between ropes 1 and 2; note block and ledge to the pillar; the pillar's fake base hides the
TRUNK ROOM (crate puzzle to a 1UP chest, pinatablock). Act 4 the high wire (leftward): one-way wire,
juggler, ballooner; hammer block + heartblock + discoblock; bell 2 at 9; the boss door at 6;
**gem 3** behind the curtain past the door (coin trail runs in). Arena: `J.BOSS_ARENAS.jangles({ item:
'hammer' })`.
Secrets: bomb booth, hidden 1UP, trunk room, curtain.
Hint: [25,35→24,29] (`L25_gem1`; the bubble bounce isn't modelled). Playtests: `L25_climb` (seesaw,
cannon, vent), `L25_trapeze` (the set piece, phase-timed).

## Checks and known issues

`node tools/reach.js 21-25`: all COMPLETABLE, no ability carried in; no marks XX without a hint.
`--strict`: L25 gem 3 and the trunk door sit behind fake walls (by design). L21-25 load with zero
console errors.
Known: reach.js doesn't model minecarts, Barnaby, the bubble-wand bounce, taffy or geysers over
liquid (hence the hints). Real-time drive.js jitters, so replays wait on game state with Promises.
The slotblock's random ability can hand out a later-world ability. A carried-in tiny tonic slips
past pegs (L24 locks; optional only). A carried-in blink opens L25's bomb booth (optional).
