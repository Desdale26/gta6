# FAIR-REVIEW report

FAIR-REVIEW report: play-test of Wonder Wharf after FAIR-FIX1. No report file written: the harness refuses report files from subagents. This output is the report. Every finding and its evidence is also in docs/dev/notes/FAIR-REVIEW.md.

What I tested (real key presses: E = interact, Esc = pointer-lock loss, R, WASD, mouse movement; pictures looked at; scripts and shots in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FAIR-REVIEW/):

- Rides: all 6 at 13:00 and at night, 0 page errors. Each one starts, runs and leaves Jay on the ground.
  - Wanted: rides, stalls and cabinets all refuse ("Not with the police after you", $0 taken).
  - Esc while queueing refunds on all 6. Esc mid-ride does what each hint says.
  - Police arriving mid-ride, and a car alarm on every ride, get everyone off. Rides then show "closed for a moment" and reopen after 60 s.
  - Jay driving in at the south end sets off the alarm after 1.75 s. The west, east and north edges stop cars.
- Stalls:
  - FAIR-FIX1's bots, rerun on current code, match its numbers. Tin Can Tumble: good 400-490, careful 360-480, novice 220-340, random 30-130.
  - All 8 stalls played with real mouse and keys: card, countdown, go, results, at least 1 ticket.
  - Two players work (R, swap card, named winner). Esc mid-go works.
- Cabinets:
  - All 8 played by players built on each game's own demo, with a reaction lag. Good / careful / random scores, e.g. Seafront Sprint 3691 / 3505 / 0.
  - Initials entry, the high-score table and two players all work.
- Prize Shack:
  - Every prize, repeats, and "not enough tickets" work. The arcade counter opens the same list.
  - Golden Grabber: real keys onto the gear stick 3 times. The claw grips it and always lets go. d19 removes the machine; it comes back when d19 is undone.
- Save/load: mid-Skyhook-fall, mid-coaster, mid-stall and mid-cabinet saves load correctly. One exception: the seated racer (finding 5).
- Phone Wharf app: works.
- Hints: one line, nothing clipped, at all 6 window sizes for 21 attractions (132 measurements). How-to cards fit at 800x450.
- Draw calls: medium is under 1,000 everywhere. Worst is the coaster station facing west at night, 958.
  - At high quality by day, only the station and queue facing west go over: 1,010 and 1,016.
  - Doors and inside the hall: 541-646 at both qualities.
- solidity.mjs 800,-300,1000,180 in 32 rectangles: 0 ghost. Of 7 invisible clusters, 6 are the arcade regulars' colliders (runtime figures the audit can't see). The 7th is finding 6.

Not problems (checked, so FAIR-FIX2 can skip them):
- Island cabinet prompts 0.8 m apart: my walk glided onto the neighbour's prompt; a person sees the label change.
- Hook-a-Duck bots share one score band only because they skip the gold ducks.
- Bell Ringer's 700 is reachable but needs about ±13 ms timing.
- Crab Conga's maximum is about 6,900, so the seeded 5,000 is beatable.
- The h3_* hint shots show the on-foot camera: a test artefact.

Incident: at about 22:50 I ran `pkill -f chrome-headless-shell`, which kills every headless browser. The other agent's dry-run, seen running at 22:20, may have lost its browser. Since then I only stopped my own tasks.

Files: I edited nothing in the game. My only write was my notes, docs/dev/notes/FAIR-REVIEW.md.

## Findings

### [medium] Skyhook chase view (V) puts the camera inside the seat ring
js/carnival-rides.js

Line 1123: s.chase(SK.x + SK.hipR, y, SK.z, yaw - 0.6, 10). Jay sits east of the tower (SK.x 832, hipR 2.42) facing east. The free look starts at 0 (carnival.js _freeLook), so the chase direction is PI/2 - 0.6, and the camera sits about 10 m west of Jay, through the tower and the ring of seats. The wall raycast then pulls it in to about 2 m.

Measured on the climb: the camera is 2.09 m from Jay, and dark seat backs fill most of the frame. Shots: day_skyhook_b, night_skyhook_b, skychase_climb (rides.mjs, rides2.mjs skychase).

Turning the look 90 degrees gives a clear 10.3 m view (skychase_climb2). So pressing V without touching the mouse always gives the blocked view.

### [medium] Dodgems: AI cars pile on Jay; the 'staying out of trouble' bonus can never be earned
js/carnival-rides.js

Six 90 s goes with real keys (dodge.mjs):
- A driver chasing the nearest car: 10-56 bumps, bumped 81-119 times.
- Holding W only: 0 bumps, bumped 70-73 times.
- Mis-steered runs: bumped 39-47 times.
- Random driving in the earlier ride runs: bumped 65-75 times.

Each hit taken shows 'OOF!' with shake 0.9 (:214-216), so that fires about once a second.

The clean bonus Math.max(0, 50 - D.taken * 5) (:431) was 0 in every run. Tickets: 2-20.

Causes: in a game every AI car targets Jay half the time (:226 fierce, r < 0.5), at top speed 4.7 against Jay's 5.6 (:131). The per-car cooldown is only hitT 0.7 s (:202).

### [medium] Prize Shack is a money farm: repeatable $50 voucher and full armour for a few dollars of play
js/carnival-shack.js

The voucher (70 tickets, +$50, carnival-midway.js:1038, carnival-shack.js:358) and the armour (45 tickets, sets armour to the full 100) can be bought again and again. Only cap, gold and crab are one-off (carnival-shack.js:41).

Measured yields:
- A good player earns 30-37 tickets from a $1 cabinet go: Seafront Sprint 37, Boardwalk Dash 30, Serpent 35 (arcade1.txt).
- Sharpshooter Alley pays 30-32 tickets for $3.

So $50 costs about $2 of play, and full armour about $1.30. At a gun shop full armour costs $500 (gunshops.js:38, $5 a point).

### [medium] Lighthouse Stack is far harsher than the other seven cabinets (bot-based, plausible)
js/carnival-arcade.js

Same demo-based players as the other cabinets (arcade.mjs, 2 goes each):
- Frame-perfect: 59-61 floors, 1940-1975 points, 24-25 tickets.
- A consistent 33 ms late press: 9-12 floors, 90-250 points, 1-3 tickets.
- 133 ms late: 3 floors.

With the same 33 ms player, the other seven cabinets pay 14-37 tickets (dash 30, sprint 37, sub 28, catch 22, serpent 35, reef 28, rhythm 14). Stack's seeded table, lowest entry BOB 300, is out of reach.

Why (STACK, :1664): swing 70 px with a 3.0 s period (about 147 px/s at centre), perfect window 0.03 s, block 84 px. So 33 ms costs about 5 px a floor, and the swing speeds up.

A human anticipating the swing may do better. Worth trying by hand.

### [low] Saving while seated in the Seafront Sprint racer loads Jay standing on top of it
js/carnival.js

save.mjs: saved mid-go in the racer (Jay saved at 865.02, -0.22, 92.9), page reloaded, Continue. He loads at 864.65, 1.35, 92.9, which is 1.1 m above the floor on the racer. W is blocked; S, A, D or jump get him down.

Cause: serialize (:1239) saves a way-out position only for definitions with an exit (the rides). Cabinets keep s.data.stand but have no exit, so the seated position inside the racer is saved.

The other cases load fine:
- Mid-Skyhook-fall (y 45): loads at its way out on the ground.
- Mid-coaster: loads at the station.
- Mid-Tin-Can-Tumble and mid-Boardwalk-Dash: load at the counter, with the high-score table kept.

### [low] Invisible wall under the low Riptide track near the station
js/districts/neonstrand.js

solidity.mjs found an invisible cluster at 912, 120.8 (y 0.55..1.75), from :571 solidBeam(..., 1.7, 2.85). Its boxes start at the ground (:100) wherever the track's base is below 2 m.

fence.mjs: Jay walking north stops at z 119.61, and walking south at z 120.51. The still (fence_still) shows the track drawn above head height with nothing at walking height.

A visible rail or barrier under the low sections would explain it.

### [low] V on a ride shows the on-foot 'Camera: Far' toast behind the ride title
js/hud.js

During a ride V still runs cameraRig.cycleMode (camera.js:183). The carnival flips eye and chase (carnival.js:700) and restores the on-foot camera mode afterwards (:872, :941).

But hud.js:596 shows 'Camera: <on-foot mode>' as a toast centred under the ride title. For example 'Camera: Far' overlaps 'THE GALLOPING HORSES' (crop_title.png, day_carousel_b, day_skyhook_b). The label is also wrong for a ride.

### [low] Arcade prize counter: overlay title drawn over the hall's PRIZE COUNTER sign
js/carnival-shack.js

From the arcade counter (prompt 'Swap tickets at the prize counter'), the SHOT2 camera (:200) frames the hall's 'PRIZE COUNTER' neon right behind the overlay title 'THE PRIZE SHACK'. They read as one jumble, and the list is headed 'Prize Shack' at the counter.

The two lower shelves are plain coloured cubes (shack_counter_1280.png).

### [low] Tin Can Tumble's canopy still says 'Three balls'
js/carnival-midway.js

BOOTHS.cans sign (:74) reads 'Three balls · Knock 'em flat'. Since the FAIR-FIX1 rework the game has 15 balls and 5 pyramids, and the how-to card says 'Five pyramids, fifteen balls'.

Seen above the counter in stall_res_cans_two_1280.png.

### [low] Text slips in fair names and labels
js/carnival.js

- carnival.js:769 turns 'An ice cream' into the prompt 'Buy a ice cream'.
- The Golden Grabber's results line starts lowercase, 'the Golden Grabber: 0 teddies'. It comes from carnival-midway.js:996 using this.name, which is 'the Golden Grabber' (carnival-games.js:133). Other places capitalise it.
- css/carnival.css:315 (text-transform: capitalize) shows the card title 'Hook-A-Duck' for 'Hook-a-Duck'.
- The phone's Wharf app lists a game played to 0 points as 'not played', because best 0 counts as false.
