# Title show roster (src/title_show.js, src/art_title.js)

A living, scripted attract show behind and on the title logo: 68 short vignettes (5-15 s each) played
back to back by a director. 18 of them get Jamie onto the logo a different way and end differently
(the dance is dance1-4, front, thumbs-up; landings nudge the logo and kick up dust); 3 more use the logo
as a stage (nap, fishing, fireworks); the rest are ability gags, boss cameos, weather, parades, sky-fallers
and coin / block / stomp set pieces, each on its own backdrop + ground strip from all eight worlds.

## Integration contract
`src/title_show.js` (loaded after `logo.js`) defines `J.titleShow`:

| call | what |
|---|---|
| `enter(env)` | (re)start the show; the first vignette on a fresh load is 0 (logo landing + dance) |
| `update(env)` | one 60 Hz tick; keep calling while the menu is open |
| `draw(ctx, 'back' \| 'front', env)` | `back` before `ui.logo`, `front` after it |
| `hosted` | set `true` once ui.title calls the show itself; the shim then does nothing |

`env = { t, vw, vh, menuOpen, menuBox: {x, y, w, h} | null, promptY }`. While `menuOpen`, a running
non-calm vignette is wound up and only calm ones play, and the front pass is clipped out of `menuBox`
so nothing is ever drawn over the menu. Flashes are multiplied by `J.flashK()`.

Logo hooks used (src/logo.js): `ui.logoPos -> {x, y, w, h, settled, surfaceY(viewX)}` and
`ui.logoNudge(px)`. Logo vignettes only start once `settled`.

**SHIM** (bottom of title_show.js, marked `// SHIM: remove once ui.title calls J.titleShow`): wraps
`ui.title.enter/update/draw` so the show runs today: show back pass, `ui.logo`, show front pass, then the
old prompt and controls line. The UI stream should call the three functions from ui.title, set
`J.titleShow.hosted = true`, and delete the shim.

## Debug
* `?scene=title&show=N` plays vignette N first, then continues in order; add `&hold=1` to loop just N.
* `&fakemenu=1` (shim only) opens a dummy menu box after ~3 s to test the menu-open behaviour.
* Console: `J.titleShow.list()`, `J.titleShow.info()` (index, name, frame, mode, count, actors,
  particles), `J.titleShow.play(i)`, `J.titleShow.seek(frames)` (steps update + draw, for screenshots),
  `J.titleShow.stats.count` (vignettes started).

## How it is built
* Actors: one pooled class (96) with sprite / frames / pose, velocity, gravity, flip, squash, emotes,
  gear draw hooks, and collisions with the floor (pits via `S.gap0/gap1`), blocks, other actors
  (riding), and the logo's live top surface. Stomps, block bumps, coin pops, poof / flat / spin-off deaths
  and score chains behave like the game's.
* Timeline DSL (commands built once per vignette, nothing allocated per frame): `seq par race rep forever
  wait call until set emit waitSig on waitFor emote face vel remove fadeTo walk run exit glide pose dance
  thumbs routine jump hop stomp bump fall kill climbTo blinkTo padJump springJump ride smash missile ...`.
* Deterministic: every vignette reseeds its RNG and the effect RNG, so a capture is reproducible.
* Sound is sparse: one cue at a time (8-frame gap), no haptics; effects' own sounds are muted except a
  far firework pop or thunder.

## Art (src/art_title.js, all `ts_` names)
Emotes `ts_bang ts_q ts_heart ts_note ts_z ts_Z ts_anger ts_drop ts_dots ts_star`; parachute `ts_chute`;
sailboat `ts_hull ts_sail`; `ts_dolphin`; snowman `ts_snow4/6/8 ts_carrot ts_tophat ts_twig`; campfire
`ts_logs ts_stones ts_mallow ts_mallow_burnt`; fishing `ts_bobber ts_rod`; `ts_leafpile`; stage
`ts_spot ts_liftdeck`; `ts_puddle`; `ts_flag`; popcorn puffs `ts_pop1 ts_pop2 ts_pop_flat`; shells
`ts_shell1 ts_shell2`.

## Vignettes
Tags: **logo** = needs the settled logo (Jamie gets onto it), **calm** = may play while the menu is open.

| # | name | tags | backdrop | description |
|---|---|---|---|---|
| 0 | Grand opening | logo | meadow | The logo drops in; Jamie dashes in, springs onto the logo, dances and gives a thumbs-up, then hops off. |
| 1 | Stomp chain |  | forest | A parade of Toadstool Tots marches in; Jamie bounces down the whole line, 100-200-400-800-1000. |
| 2 | Coin arcs |  | beach (sunset) | Jamie leaps through two rainbows of coins, then bonks a coin block again and again until a 1UP mushroom pops out and he catches it. |
| 3 | Staircase of blocks | logo | toybox | Blocks blink into being one step ahead of Jamie as he climbs to the logo; they fade away behind him, and the last one vanishes under his feet on the way down. |
| 4 | Umbrella drop | logo | sky | Jamie drifts down from the sky under his umbrella onto the logo, dances, and a gust carries him off. |
| 5 | Paratroopers |  | toybox | Toy troopers float down on parachutes; Jamie leaps up and stomps each one mid-air, and the empty chutes flutter away. |
| 6 | Lucky blocks |  | desert | Jamie bonks a row of lucky blocks for coins; the last one pops a Flame Pepper that skips away, and he chases it down. |
| 7 | Logo nap | logo, calm | meadow (dusk) | Jamie naps on the logo, Zzz drifting up; a bee lands on him, he wakes with a start, shoos it off and nods off again. |
| 8 | Spring cap catapult | logo | carnival | A cannon fires Jamie onto the logo's own red spring, which flings him across to the dance floor; after the dance he bounces off the spring again, up into the sky. |
| 9 | Beanstalk | logo | jungle | Jamie plants a magic bean beside the logo, climbs the stalk to the top, dances, then slides down as the stalk withers away. |
| 10 | Rocket boots | logo | station | With Rocket Boots Jamie double-jumps onto the logo in two blasts, dances, then rockets straight up out of view. |
| 11 | Cloud shoes | logo | sky (dawn) | Jamie hops up a stair of cloud puffs he makes under his own feet, dances on the logo, then floats off on a cloud. |
| 12 | Gull ladder | logo | beach | Seagulls glide by at rising heights; Jamie bounces from back to back up onto the logo, dances, then hitches a ride with a passing gull. |
| 13 | Gummy bounce | logo | gumdrop | Jamie bounces off a wobbly Gummy up onto the logo; the Gummy bounces up beside him and they dance together, then hop off side by side. |
| 14 | Barnaby lift | logo | bigtop | Jamie hops onto Big Barnaby's barbell; the strongman heaves and hurls him up onto the logo, and after the dance carries him off-stage. |
| 15 | Blink and slip | logo | nebula | Jamie blinks up onto the logo in two teleports, moonwalks a little too far, slips off the edge, hangs on, hauls himself back up and blinks away. |
| 16 | Dance-off | logo | snow | A note block bounces Jamie onto the logo, where a penguin challenges him to a dance-off; they trade moves, high-five, and the penguin belly-slides away. |
| 17 | Spotlight | logo | opera (night) | At night a stage lift raises Jamie to the logo into a spotlight; he dances, confetti rains, and the light closes on a wink. |
| 18 | King thud | logo | castle | Jamie bounces about on a pogo stick; King Grumble crashes down to squash him, but the thud wobbles the logo and flings Jamie up onto it. The King tries again, flips onto his back, and waddles off. |
| 19 | Grapple swing | logo | clocktower (dusk) | Jamie fires his grapple hook at a rivet on the logo, swings up in a big arc onto it, dances, and zips away on his line. |
| 20 | Jetpack | logo | factory | Jamie swoops in on a jetpack, loops the loop and touches down on the logo; after his dance the pack sputters out and he drops, embarrassed, to the ground. |
| 21 | Balloon bunch | logo | meadow (dawn) | Jamie rises on a bunch of balloons; one by one they pop and drop him onto the logo. After the dance a stray balloon drifts by and he catches it to float away. |
| 22 | Bubble ride | logo | coral | Jamie traps a crab in a bubble and rides it up beside the logo; he hops across, the bubble pops and the crab tumbles away. After the dance he floats off in a bubble of his own. |
| 23 | Baron volley |  | lava | Baron Blaze stomps in and lobs a volley of bouncing fireballs; Jamie hops over every one, then lobs an ice shard into his open jaws. The Baron sneezes smoke and storms off. |
| 24 | Chase and reverse |  | meadow | King Grumble charges after Jamie across the screen; a moment later they come back the other way, Jamie giant-sized on a Mega Muffin and the King running for his life. |
| 25 | Thornelia's vines |  | canopy | Queen Thornelia's vines burst up from the ground in a rolling wave; Jamie hops from vine top to vine top, then offers the queen a flower. She blushes and sinks back into the earth. |
| 26 | Phantasmo conducts |  | opera (gloom) | Maestro Phantasmo rises behind the logo and conducts the title tune; music notes drift out of his baton and Jamie hops from note to note, then bows with him. |
| 27 | Jangles juggles |  | bigtop | Jangles the jester juggles three foes in a fountain; Jamie leaps in and stomps one out of the air, the act collapses on Jangles's head and he wobbles off dizzy. |
| 28 | Saucer abduction |  | moon | Zorb's saucer hovers in and beams a Toadstool Tot up into the sky; when it swoops low for Jamie he bounces on the dome, and the saucer wobbles off, dropping the Tot. |
| 29 | Krakenbeard |  | wreck | Jamie sails his little boat over a calm sea until Krakenbeard's tentacles rise around it; he hops from tip to tip bopping each one, and the old pirate sinks away in a cloud of ink. |
| 30 | Storm silhouette |  | storm (storm) | A storm rolls in; in each flash of lightning a huge horned silhouette looms behind the logo. Jamie, lantern in hand, gulps, backs away and runs for it. |
| 31 | Sailing | calm | beach | A calm sea: Jamie sails across in his little boat while dolphins leap alongside and a gull hitches a ride on the mast. |
| 32 | Banner plane | calm | sky | Jamie flies his biplane low across the sky towing a banner that reads WELCOME TO JUMP WORLD! |
| 33 | Conga line | calm | carnival | A conga line of foes shimmies across, each hopping on the beat; Jamie tags onto the end and dances along with them. |
| 34 | Gone fishing | logo, calm | falls (dusk) | Jamie sits on the edge of the logo with a fishing rod; he reels in an old boot, then a fish, which a passing gull snatches from the hook. |
| 35 | Snowman | calm | snow | In the falling snow Jamie rolls three snowballs, stacks them up, adds twig arms, a carrot nose and a top hat, and admires his snowman. |
| 36 | Rainy day | calm | swamp (storm) | Rain falls; Jamie strolls under his umbrella past a frog hopping from puddle to puddle, then shuts the umbrella and jumps in a puddle himself. |
| 37 | Campfire | calm | forest (night) | Night falls over the forest; Jamie toasts a marshmallow over a crackling campfire while fireflies drift and an owl watches. It catches fire; he blows it out and eats it anyway. |
| 38 | Leaf pile |  | pumpkin (autumn) | Autumn leaves drift down; Jamie takes a run-up and leaps into a big leaf pile. Leaves fly everywhere and a Jack-o'-lantern pops out; he stomps it. |
| 39 | Fireworks night | logo, calm | manor (night) | At night Jamie sits on the edge of the logo, swinging his feet, while fireworks bloom in the sky behind it; he cheers the big finale. |
| 40 | Hard hat |  | underground | Wearing the Hard Hat, Jamie head-butts a whole row of bricks into rubble (one hides a coin), then ground-pounds the last block to bits. |
| 41 | Mighty hammer |  | forest (autumn) | A column of acorn soldiers marches in; Jamie hefts the Mighty Hammer and each great smash sends the front rank spinning off the screen. |
| 42 | Yo-yo snatch |  | temple | Coins sit on a ledge out of reach; Jamie flicks his Yo-Yo Glove and the yo-yo snatches them down one by one, then plucks a buzzing bee out of the air. |
| 43 | Thunder rod |  | storm (storm) | A row of foes advances in step; Jamie raises the Thunder Rod and a single bolt arcs down the line and zaps every one of them. |
| 44 | Boomerang |  | cave | Jamie hurls his Boomerang in a great loop: it bonks two lucky blocks for coins, clips a bat on the way home, and he catches it without looking. |
| 45 | Bomb wall |  | ruins | A brick wall blocks Jamie's path; he lobs a bomb from his Bomb Bag, ducks, and the blast scatters the bricks to reveal a gem. |
| 46 | Drill mitts |  | factory | Jamie revs his Drill Mitts and bores straight through a stack of crates in a shower of splinters, then dives into the ground and pops up on the far side. |
| 47 | Gale horn |  | desert | A pack of foes charges behind a fireball; Jamie toots the Gale Horn and the gust bats the fireball back and blows the whole pack tumbling off the screen. |
| 48 | Stone drop |  | obsidian | A rock golem lumbers in; Jamie jumps, turns to solid stone in mid-air and drops on it like a boulder, then pops back to himself. |
| 49 | Buddy bird |  | canopy | Jamie's Buddy Bird flutters off to fetch a ring of coins he can't reach, pecks a dangling spider until it drops, and Jamie stomps it flat. |
| 50 | Surf board |  | beach (sunset) | Jamie skims across the sea on his Surf Board, kicking up spray, and hops two spiky puffer fish, snagging an arc of coins over each. |
| 51 | Shadow cloak | calm | castle (night) | King Grumble is fast asleep; Jamie throws on the Shadow Cloak and tiptoes right through him like a ghost, freezes when the King stirs, and pinches the coin by his nose. |
| 52 | Tiny tonic |  | manor | A tall wall with only a mouse-hole at the bottom; Jamie sips a Tiny Tonic, shrinks, scampers through the gap and pops back to full size on the other side. |
| 53 | Dash scarf |  | echo | A cracked wall stands in the way; Jamie knocks on it, backs up and air-dashes with the Dash Scarf clean through it and along a line of coins, then dashes straight through a pack of foes. |
| 54 | Gecko climb |  | falls | A gem glints atop two stone pillars; Jamie wall-jumps back and forth between them with his Gecko Gloves, grabs the gem and leaps down. |
| 55 | Lantern and peeper |  | cave (gloom) | Deep in a dark cave Jamie's lantern lights a little circle; a Peeper creeps up behind him, freezing whenever he looks round, until he turns and shines the light right on it. |
| 56 | Ice block ride |  | snow | Jamie freezes a crab into a block of ice with a Frost Mint, hops on top and rides the skidding ice block straight through a line of foes. |
| 57 | Fireball volley |  | lava | Fired up by a Flame Pepper, Jamie flings a stream of bouncing fireballs that pop a column of marching foes one after another. |
| 58 | Vanishing bridge |  | ashen | Jamie strolls out over a lava pit on a bridge that builds itself one block ahead of his feet and crumbles away behind him, hopping a leaping lava bubble halfway. |
| 59 | Block rhythm |  | mothership | Over a bottomless gap two sets of blocks blink in and out on the beat; Jamie waits for the rhythm and hops across in time, grabbing the coin above each block. |
| 60 | Meteor shower |  | comet | Meteor critters streak down out of the night sky and thud into the ground, dizzy; Jamie stomps along the whole dazed line, and each one pops a coin. |
| 61 | Popcorn rain |  | choco | A shower of popcorn puffs pours down from the sky and bounces all over the ground; Jamie stomps from one to the next without touching down until the combo tops out in a 1UP. |
| 62 | Shell shower |  | coral | Shells rain out of the sky and clatter onto the sea floor; Jamie hops onto one, then kicks it skidding along to bowl over the rest (and a crab) for a big combo. |
| 63 | Gem hunt |  | lair | Four gems are hidden around a gloomy lair, each marked by a faint glint: Jamie bonks a block for one, digs one out of the ground, stomps a guard for another and leaps for the last, then they circle him in triumph. |
| 64 | Tug of war |  | bone | Jamie and a team of three acorn soldiers heave on a rope over a marker flag, back and forth, until Jamie gets an idea and simply lets go: they tumble away head over heels. |
| 65 | Enemy tower |  | graveyard (dusk) | A wobbling tower of four mushroom foes waddles in; Jamie leaps to the top and stomps his way down it, bouncing off each in turn for a rising combo. |
| 66 | Secret block |  | jungle (dawn) | Jamie stops at an empty-looking spot and jumps at thin air: the first try finds nothing, the second reveals a hidden block that pops a 1UP mushroom, and he chases it down. |
| 67 | Coin rain |  | throne | Coins pour out of the sky; Jamie dashes back and forth to catch each one before it lands, and a ten-coin streak earns a 1UP. |
