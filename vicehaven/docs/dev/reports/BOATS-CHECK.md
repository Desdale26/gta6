# BOATS-CHECK report (wild/boats at 6c9b379, play-test, read-only)

I played the boats build through real key presses in headless play, ran perf.mjs and ran a two-player online session. I found two high, two medium and three low problems; they are listed below with evidence. Everything else held up: I tried to break it with saves, death, arrest, pause, quitting and Multiplayer, and it didn't break. I changed no game or tool files.

The scratch scripts and logs are in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BOATS-CHECK/ (p1.mjs to p6.mjs and mpx.mjs, with matching .log files; perf/boats-check.md). Screenshots are in /tmp/vicehaven-shots/ (p1-* to p6-*, mpx-*), and I looked at them.

## Problems

### 1. HIGH: a single head-on hit wrecks a jet ski and kills Jay
- **What happens:** a hit on a wall is counted twice, in consecutive fixed steps, at the same speed.
  - p5 shows this at three spots on the north causeway, with the Riptide at about 72 km/h on W.
  - The impacts were [t 9.10 s, 16.5 m/s, normal (0,-1), hp 690] and then [t 9.12 s, 16.8 m/s, normal (0,-1), hp 362]. That is about 650 damage from one hit.
  - At 73 km/h (p3, p4) the two hits were 626 + 650 crash damage. The Riptide was wrecked and exploded the same instant, and Jay died ("Knocked out: You were still inside when it blew up", p2-bridge-north).
- **For scale:** a car into a wall at 80 km/h takes one hit of 650 and survives (p3).
- **Where:** the damage is applied at vehicles.js:387 (`_impact`, called from `_resolveStatic`); boats reach it through boats.js:997 `collideStatic`. The boat's velocity is not reduced enough by the first response, so the next step collides again at full speed.
- **Effect:** any player who clips a causeway on the Lagoon Sprint can die with no warning.

### 2. HIGH: the Harbour Patrol boat runs a swimmer down, killing him at once
- **What happens:** at 3 stars, treading water in the lagoon (p4, p5):
  - the patrol boat drives straight at Jay, closing from 50 m to 8 m in 2 s;
  - it hits him 4 times in 0.05 s, 55 damage each at 68 km/h;
  - he goes from 100 hp to dead.
- **Why:**
  - The Helmsman's target is the swimmer with `close: 10` (marinas.js:499), and it only eases off inside 10 m (boats.js:1338-1339). A 5,200 kg boat at about 20 m/s cannot stop in that distance.
  - `swim._struck` runs on every fixed step while the hulls overlap, with no cooldown (swim.js:270, 343-352).
- **Not only police:** a driverless Swift sliding over a swimmer at 54 km/h also killed him outright (p3).
- **Against the brief:** it asks for "no drowning surprises", and police on foot only being unable to follow. Swimming at 3+ stars becomes death in about 9 s.

### 3. MEDIUM: cuffed by an officer standing on the boardwalk while 2.4 m below in the water
- **What happens:** at 2 stars, treading water against the Harbor Point seawall (p1-E):
  - an officer on the boardwalk (y 0.1) stood 1.6 m away horizontally from Jay (y -2.4);
  - the bust meter filled and he was arrested ("Suspect in custody", p1-E-cops).
- **Why:** police.js:686, in the on-foot branch of `_updateBust`, has no height check. The car branch has one (`|dy| > 3`).
- **Against the brief:** police on foot are meant to be unable to follow a swimmer.

### 4. MEDIUM: the causeways sit in the water, so there is no "under the bridges" and the lagoon is closed
- **What I measured:** both causeways (z -288 and z 790) have colliders from y -1.6 to 2.2 at x 500/600/700, with the water at -1.1. The pier at x 600 goes down to -8 (p2 "bridge deck heights"). Nothing can pass under them (p2-bridge stills, p4-causeway-side).
- **Effect:**
  - The six boats at Paloma Harbour and the Lagoon Sprint can never reach the open bay.
  - The brief's "checkpoints ... under the bridges" is not met.
- **Status:** known to BOATS-BUILD ("Rough or left"). I list it because it is a real gap against the brief.

### 5. LOW: the Willow Lake Slalom ring starts a race on anyone cruising through it
- **Where:** the start ring has a radius of 9.6 m (R.r × 1.2) on a lake about 72 × 56 m (marinas.js:587-617). In the Marsh Hog, passing through it under 32 km/h starts the race at once.
- **What happens:** the boat is warped to face gate 2 and the controls freeze for 3 s.
- **When it hit me:** it hijacked a plain drive to the bank (p2 "hog to the bank east"; p2-hog-bank shows "Gate 2/14, Lap 1/2").
- **Comparison:** the existing challenges start on an Interact prompt instead.

### 6. LOW: every boat boarding counts as a car taken
- **Where:** main.js:441-442. The counter goes up on:
  - climbing back aboard your own boat from the water;
  - getting into a hire boat you paid for;
  - any moored boat.
- **Effect:**
  - Boarding the first boat unlocks "Borrowed, Not Stolen: Take your first car" (p1 sheet).
  - "Joyrider: Take 25 cars" can be farmed by hopping over the side and back.

### 7. LOW: per-frame allocation in marinas.update
- **Where:** `_updatePolice` rebuilds `this.police` with `.filter` twice every frame (marinas.js:438, 457), even with no police about. This breaks COMMON.md's "no per-frame allocation in hot paths".
- **Dead code:** `this._froze` is never set, so the check at marinas.js:918 never runs.

## What I checked that works
- **boats-test on HEAD:** 31/31.
- **Saves:**
  - Saving while swimming, then loading, puts him back swimming at the spot.
  - Saving aboard a Thunderchild on open water, then loading, puts him back aboard and it drives.
  - Saving aboard a moored Riptide at the quay, then loading, gives one boat with no twin.
- **Death, pause and arrest:**
  - Killed while swimming: he wakes at the hospital with no swim state left.
  - Pause and resume while swimming: fine.
  - Dying or being arrested mid-race: the race ends, the HUD and gates go, and the controls are free (p6).
- **Handling** (open water, 14 s at full throttle):

  | Boat | Top speed | Notes |
  |---|---|---|
  | Riptide | 76 km/h | 0-60 in 3 s; banks 0.31 rad |
  | Launch | 45 km/h | |
  | Swift | 91 km/h | |
  | Thunderchild | 119 km/h | |
  | Patrol | 83 km/h | |
  | Marsh Hog | 68 km/h | slides |
  | Rowing boat | 10 km/h | |
  | Kayak | 11 km/h | |

  Coasting down from speed feels sensible, and each boat feels distinct.
- **Getting on and off:**
  - At Paloma Cove I waded out to a jet ski, pressed F and rode out.
  - Swimming into a moored hull stops him at it, solid.
  - F climbs aboard from the water, and F steps off onto the jetty.
  - Willow Lake's rail stops a car and the airboat.
- **Online** (mpx.mjs, server/local.mjs, two players):
  - B sees A swimming: flag 32768, puppet horizontal at the surface.
  - B sees A's Riptide as a puppet in the right place, and sees A swimming after going over the side.
  - Online, hire falls back to the old trip, the race rings are hidden and no police boats spawn.
- **Perf** (perf.mjs, medium preset, the builder's spots):

  | Spot | ms / calls |
  |---|---|
  | downtown | 13.4 / 621 |
  | harborpoint | 13.3 / 584 |
  | sandpiper | 12.7 / 507 |
  | coralmarina | 13.3 / 554 |
  | oldpaloma | 9.2 / 398 |
  | palomacove | 10.2 / 360 |
  | drive | 10.2 / 502 |
  | bridge | 10.6 / 420 |

  - These match the builder's after numbers within noise. Sandpiper's p95 of 59 ms came with every timer spiking at once, so it is machine noise.
  - A Thunderchild flat out in a turn, with wakes and spray, draws 492 calls (511 at most).

## Notes for the fixer
- **Problem 1:** check `_resolveStatic` for light hulls. Every hit I saw came in pairs, one or two steps apart, with the same normal.
- **Problem 2:**
  - Give `_struck` a cooldown of about 0.5 s.
  - Have the Helmsman stand off a swimmer, for example close 25 m and stopping alongside, with the officers' fire as the threat.
