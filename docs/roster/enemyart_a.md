# Enemy art A (src/art_enemies_a.js)

Redrawn art for the existing forest / cave / desert / plant enemies. No gameplay, enemy
kinds, spawn specs or sprite names changed. Numbered frames beyond 2 are picked up by the
Enemy base class automatically (frame list auto-extension).

| Enemy (spawn kind) | Sprites that now exist | Notes |
|---|---|---|
| Toadstool Tot (`tot`) | `e_tot1..4`, `e_tot_flat` | 4-frame walk: contact, pass (body up 1 px), contact, pass. 18x18 |
| Acorn Knight (`acorn`) | `e_acorn1..4`, `e_acorn_flat` | Real 4-frame walk: contact (both boots down, body low), passing (body up 1 px, swinging boot lifted 2 px), contact with the legs swapped, passing. The shield is its own layer and swings out on each step. 19x20 |
| Spiderling (`spider`) | `e_spider1..4` | Anchor is top centre (thread). 4-frame scuttle: legs 1+3 reach up while 2+4 kick down (2 px at the tips), then they trade. The body bobs 1 px on its silk between strokes (a silk pixel keeps the thread joined). Legs are drawn hip, knee, tip from tables. 20x17 |
| Hoot Owl (`owl`) | `e_owl_perch`, `e_owl1..4` | Flight cycle: wings up, level, down, recovering. 30x16 |
| Geode Golem (`golem`) | `e_golem1..4`, `e_golem_hit` | Frames 1 and 3 are the foot plants (they line up with the screen shake). 22x22 |
| Glowworm (`worm`) | `e_worm1..4` | Odd frames stretched (moving), even frames arched (paused); tail lantern pulses. 20x10 |
| Mole Miner (`mole`) | `e_mole_peek`, `e_mole1` (rock overhead), `e_mole2` (throw), `e_rock_small` | Frames chosen by name in code |
| Sand Snake (`snake`) | `e_snake1..4` | Sway cycle with tongue flick on 2 and 4. 18x22 (bottom 4 rows stay underground) |
| Cactus Kid (`cactus`) | `e_cactus1..4`, `e_cactus_shoot`, `e_needle` | 4-frame strut: contact, passing (body up 1 px, swinging foot lifted 2 px), contact, passing. The trunk and the two arms are separate layers, and the arms swing against each other. Bristling telegraph frame. 20x22 |
| Scarab (`scarab`) | `e_scarab1..4`, `e_scarab_fly1`, `e_scarab_fly2` | 4-frame scuttle; flight frames are 22x15 |
| Snapvine (`snap`) | `e_snap_closed`, `e_snap_open` | 20x26, faces the player (mouth opens to the right) |

## Requested code changes (src/entities.js, optional)

None are required. Nice-to-have:

* `Mole`: its frame list `fr('e_mole1')` auto-extends to include `e_mole2`; harmless because
  `draw()` picks frames by name.
* `Scarab.frameName()` alternates `e_scarab_fly1/2` every 3 ticks. If more flight frames are
  wanted later, name them `e_scarab_fly3..` and cycle over them there.
* `Snap.draw()` only uses closed/open. A 3-frame chomp (`e_snap_half`) could be added if the
  class cycled `closed, half, open, half` during mode 2.
