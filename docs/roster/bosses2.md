# Bosses 2: levels 15, 20, 25

Code: `src/boss2.js` (behaviour), `src/art_bosses2.js` (sprites + arenas).

## Placing a boss

| Boss | Level | Spec string | Arena function | Theme (fallback) |
|---|---|---|---|---|
| QUEEN THORNELIA | 15 | `boss:thornelia` | `J.BOSS_ARENAS.thornelia(o)` | `canopy` (`forest`) |
| MAESTRO PHANTASMO | 20 | `boss:phantasmo` | `J.BOSS_ARENAS.phantasmo(o)` | `opera` (`castle`) |
| JESTER JANGLES | 25 | `boss:jangles` | `J.BOSS_ARENAS.jangles(o)` | `bigtop` (`meadow`) |

- Every arena function returns a 32x16 room def with music `boss`, a `bossGoal`, the boss spec, and a door at tile (2,13) on the left. Give the door its `{ to, door }` after building, e.g. `Object.assign(J.BOSS_ARENAS.jangles({ item: 'flame' }).doors[0], { to: 'main', door: 1 })`.
- The functions live in `art_bosses2.js`, which loads before every level file, so levels can build arenas at load time.
- `o.item` (optional) adds a `?` block by the door that holds that power-up. Use it. Jamie loses his ability when he dies, and retries restart at this door.
- If the theme does not exist in `J.tiles.THEMES` yet, the fallback theme is used.
- Extra enemy: `thornbud` (biting bud, one stomp). Thornelia spawns it; it can also be placed as `m.e(x, y, 'thornbud')`.

## Rules shared by all three

- **HP:** 6. Phase 1 is at 6-5 HP, phase 2 at 4-3, phase 3 at 2-1. Each phase change plays a transformation beat.
- **Damage:**
  - a stomp on the exposed weak point deals 1;
  - attack abilities deal 1 (`hammer` deals 2, Thornelia also takes 2 from `fire`);
  - one hit never skips a whole phase;
  - after every hit the boss has 50 frames of invulnerability.
- **When abilities hurt:** only during the punish windows listed below, through `hitByPower(kind, dmg)` / `hit(kind)`. At any other time they are deflected with a bump.
- **Immune (all three):** `gale` and `bubble` (they only push). They deal no damage, even in a window.
- **Telegraphs:** every committed attack locks its aim at least 24 frames before it lands.
- **Hints:** text hints show only after the player has missed the same kind of window twice. They repeat on the 5th miss, the 8th, and so on.
- **Checkpoints:** the fight's start and every phase change set `level.checkpoint = { room, x, y, boss: { kind, phase } }`, just inside the arena door.
  - A retry starts at the door. The boss resumes at that phase (HP 6/4/2, stage set up) after a one-second roar, and the intro is skipped.
  - After a defeat, `boss.beaten` is set: dying before ringing the bell brings back only the goal.
- **Level designers:** put a power-up before the door, or use the arena's `item` block.

## QUEEN THORNELIA (`thornelia`)

A rooted carnivorous lily queen: a crowned snapping head on a long thorned stalk, with a bulb at the base.

- **Attacks**
  - **Vines:** mounds rumble under Jamie (50 frames of warning), then thorn vines erupt in two waves. Dodge: step off the mounds.
  - **Pods:** she spits seed pods at Jamie (marked landing spot, 84-frame flight). They sprout biting buds. Dodge: move, then stomp the buds.
  - **Pollen** (phase 2): three slow drifting clouds. Dodge: stay clear.
  - **Lunge:** she rears up, locks Jamie's spot 28 frames ahead, then slams her head down. Dodge: move when she locks. This attack has NO opening.
  - **Leap** (phase 3): squats, then jumps at Jamie (aimed at take-off) and lands with shockwaves. Dodge: jump the waves.
- **Phases**
  - Phase 1: vines, pods, vines, lunge.
  - Phase 2 (new colours): vines, pollen, vines, pods, vines, lunge.
  - Phase 3: she tears up her roots and walks: vines, leap, vines, lunge.
- **Punish window (weak point exposed only during an attack):**
  - During every vine channel her bulb splits open (frames 64-176, a bit shorter in later phases). Her heart glows and pings, and her head is thrown back and harmless.
  - STOMP the open bulb.
  - From phase 2, two guard vines erupt beside the bulb late in the window, so the stomp has to come early.
  - Openings come about every 5-6 s.
- **Abilities:** hurt only the open bulb (`fire` 2, `hammer` 2, others 1). Immune: `gale`, `bubble`.
- **Hint:** "HER BULB OPENS - STOMP IT!"

## MAESTRO PHANTASMO (`phantasmo`)

A ghost conductor in front of a pipe organ. Everything runs on a visible beat: lamps count 1-2-3-4.

- **Attacks**
  - **Volley:** the count-in, then one note per beat. Each note's lane ring shows one beat ahead. Low notes: jump them. High notes: stay down. Gold notes: see below.
  - **Swoop:** summoned instruments. Each one tracks Jamie, then locks 26 frames before it strikes.
    - Violin: dash along a dotted line.
    - Trumpet: three-note fan.
    - Drum: slams down on a marked shadow, sending shockwaves.
  - **Vanish:** he bursts into cards. A ring marks where he will reappear 40 frames later, and he fires a ring of notes from there.
  - **Chandelier** (phase 2+): he cuts a chandelier's chain (54 frames of shaking, red shadow), then follows Jamie a beat behind.
- **Phases**
  - Phase 1: volley, swoop, bow.
  - Phase 2 (faster beat): vanish, volley, chandelier, swoop, bow.
  - Phase 3: lights out, two spotlights; volley, vanish, chandelier, swoop, bow.
- **Punish windows**
  - **Reflected projectile:** GOLD notes appear in every volley, as the middle note of the trumpet fan, and as the ring note flying nearest Jamie. Stomp one and it homes back into his heart. He is stunned, and then a stomp on him hurts.
  - **Arena prop:** lead him under the falling chandelier. He is stunned, then stomp.
  - **Bow:** at the end of each number he bows with his heart on show. Stomp.
- **Abilities:** hurt only while he is stunned or bowing. Immune: `gale`, `bubble`.
- **Hints:**
  - "STOMP A GOLD NOTE BACK AT HIM!"
  - "LURE HIM UNDER THE CHANDELIER!"
  - "HE IS STUNNED - STOMP HIM!"
  - "HE TAKES A BOW - STOMP HIM!"

## JESTER JANGLES (`jangles`)

A mad acrobat on a giant rolling ball. Later he rides a unicycle on a high wire strung between two striped poles above the podiums.

- **Attacks**
  - **Toss:** he juggles bombs (whistling), then lobs three bombs onto red rings. Each bomb is aimed at the throw and blows after 72 frames. Dodge: leave the rings.
  - **Hop** (phase 1): a deep crouch, then two bounces at Jamie, each landing locked at take-off and shadowed. Dodge: run under him.
  - **Boxes** (phase 2): three jack-in-the-boxes. Grey-belled decoys spit pins; each pin's aim locks 24 frames ahead and the decoy flashes first. Stomp the decoys to pop them.
  - **Cartwheel** (phase 2): revs with arrows for 44 frames (direction locked), then wheels across the ring once. Dodge: jump him.
  - **Cannons** (phase 2+): two cannons drop onto the podiums. Their fuses burn down, then they fire confetti balls at marked spots. Dodge: step off the marks.
  - **Wire** (phase 3): three pins, each aimed along a dotted line that turns red 26 frames before the throw. Dodge: move when the line turns red.
  - **Drop** (phase 3): bombs dropped from the wire onto rings. Dodge: leave the rings.
- **Phases**
  - Phase 1: toss, hop.
  - Phase 2 ("SEND IN THE CLOWNS"): boxes, toss, cartwheel, cannons.
  - Phase 3: the ball pops and he takes to the high wire: wire, drop, cannons.
- **Openings** (each one leaves him dazed on the floor; STOMP him then):
  - **His own trap:** kick a lit bomb into his ball. A stomp or running into it kicks it; standing still does not. A blast that reaches his ball, or catches him mid-cartwheel, also knocks him off.
  - **Arena prop:** jump onto a podium and touch a cannon. It swivels round ("AIM!", gold reticle on him) and its shots home in on him.
  - **Phase 3 prop:** land on the wire (from a podium) while he is performing (wire, drop or cannons). He wobbles and falls. Between acts he just laughs it off.
  - **Shell game:** during boxes, the real Jangles is the box with golden jingling bells. Stomp it.
- **Abilities:** hurt only while he is dazed, or while the real box is up. A `bomb` (Bomb Bag) blast knocks him off his ball like his own bombs, but deals no damage by itself. Immune: `gale`, `bubble`.
- **Hints:**
  - "KICK A BOMB AT HIM!"
  - "TOUCH A CANNON TO TURN IT ON HIM!"
  - "FIND THE ONE WITH GOLDEN BELLS!"
  - "JUMP ON THE WIRE TO SHAKE HIM!"
  - "HE IS DIZZY - STOMP HIM!"
