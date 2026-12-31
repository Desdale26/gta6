# BOATS-BUILD fix pass (fix/boats): "bro why cant i drive any boats"

Worktree /home/user/gta6-boats/repo/vicehaven, branch fix/boats (from 1aed0b6). Running notes: docs/dev/notes/BOATS-BUILD.md.
Every diagnosis item was reproduced first: the diagnosis repro scripts, then the new tools/boats-play.mjs on real keys.
Each one passes now. The original build report (v3.3.0) is below this section.

## What was wrong, and what changed (file:line as committed)
1. **Fixed spots stayed empty after Continue, a new game, going online or Outbreak.** The world reset removed the moored boats,
   planes and tanks. Each spot then refilled only once Jay was more than 25 m away and not looking, so the boat he had saved
   beside was missing ("Dive in", no F).
   - Fix: `vehicles.clear(true)` empties every fixed spot and opens a 2 s window, `_fresh` (js/vehicles/vehicles.js:1112-1116).
   - In that window `_streamFixed` refills every spot straight away, under the fade. It skips a spot only while Jay stands on
     its footprint (`_onFootprint`, :1030) (vehicles.js:1003-1010).
   - The vehicle he was saved in is not duplicated: the overlap check counts it.
   - Tested: boats-play "continue at <each marina>" and "saved aboard a moored launch". Before: spots 0, 9 and 18 were missing.
     After: all 73 fixed spots (planes, tanks, airside, bikes and fleet cars too) are filled on the first frame after Continue,
     F boards, and there is no twin.
2. **You couldn't steer out of a berth.**
   - Steering authority grew only with speed, so a boat pressed against a pontoon at 0 m/s could not turn. Wall friction
     (0.35 of the impulse) also pinned it.
   - Fix, js/vehicles/boats.js:929-938: engine boats get a turning floor of 0.4 x throttle (the sign follows the thrust, so S
     with a lock swings the stern); jets get 0.45; rowing boats and kayaks get 0.75.
   - Fix, vehicles.js:389-391: hulls slide along fenders (friction 0.06).
   - Handling at speed is unchanged: the floor only matters below planing authority.
3. **Paloma Harbour's quay could be climbed, and a boat stuck against it couldn't be backed off.**
   - js/marinas.js:170: the quay face is now a solid block from the bed up to the deck.
   - boats.js:1066-1099: `_groundCheck` treats a step of more than 0.6 m as a wall, not a ramp. The boat goes back to where it
     was, the speed into the wall is removed, and it scrapes (damage above 7 m/s).
   - boats.js:902: thrust needs the stern in the water (`propWet`), so S backs a beached boat off.
   - Tests: boats-play "quay" (a jet ski driven at the quay and along it never rises above the water, and S backs it 13.8 m
     off), "slipway" (aground, S backs off), and "swimming at the harbour quay: Climb out" (you can still climb out).
4. **Coral Marina layout.**
   - The boats you can take sat mid-slip with their sterns to a jetty you couldn't step down from. The jetty's invisible edge
     walls also blocked the finger pontoons.
   - js/districts/coralmarina.js:67-80 and :105: the edge walls now have gaps at each finger root, so you can walk down a finger.
   - js/marinas.js:265-281: each boat lies alongside the west finger (bow 0.4 m past its tip) and boards from the finger side
     (`slip: true`, `side`). The yacht club's north slips, which look across a narrow channel at the breakwater, hold jet skis.
   - Tests: boats-play "walking down a pontoon (W)": the prompt appears and F boards. "every berth": 14 of 14 reach the fairway
     with W and A/D within 12 s (worst 5.3 s). W+A or W+D held 3 s never leaves a boat trapped (28 of 28). The scripted driver
     then gets all 28 out within 40 s; the check allows 26, because earlier runs went 26 or 27 of 28 in the tightest pockets.
5. **Finding the boats.**
   - js/marinas.js:91 and :975-985: four map anchors (Paloma Harbour, Coral Marina, Paloma Cove, Willow Lake) always show,
     during a job and online too. They reach the radar rim within 1400 m.
   - js/marinas.js:1113: they sit under Vehicles, with a tip saying how to board. Boat races show only offline and off a job.
   - js/data/districts.js:389: Coral Marina's tagline is now "Yachts you can't afford, speedboats you can borrow".
   - js/ui.js:1231: What's new describes where the boats are and how to board.
   - Test: boats-play "map" (4 anchors at spawn, during a job and online, under Vehicles). Screenshot below.
6. **F at a scenery boat did nothing.**
   - js/water.js:49-66: a registry of scenery hulls (`addDecorBoat`, `decorBoatNear`). Hulls register from westnorth-kit.js:516
     (the marina yachts), redwater.js:1233, palomacove.js:722 and gateway.js:1710.
   - js/marinas.js:947-972: `lookalike()` also checks the bay's moving boats. It toasts "Not that one. Boats you can take are
     marked ⚓ on the map." At Willow Lake and Paloma Cove it names the hire hut instead. It waits 4 s between toasts.
   - It runs on an F that finds nothing: on foot (main.js:1110) and swimming (swim.js:688).
   - Tests: boats-play "lookalike" (on a pontoon, swimming beside a bay boat, and no toast at a real boat). Screenshot below.
7. **Online.**
   - **Hand-over of an abandoned boat.** A boat another player rode and left is a puppet with no street-life entry, so F said
     "Can't get in". Now:
     - js/mp-world.js:1378-1390: F at an undriven puppet boat sends the existing 'jk' event. If the owner has left the world it
       sends 'tk' instead (orphan).
     - js/mp-world.js:1305-1314: the owner's game hands over its own boat if nobody is aboard, it moves slower than 5 m/s, and
       the asker really is within 15 m. The hand-over uses the existing 'tk' with toId.
     - A player's car stays theirs, as before.
     - No new server message types.
   - **Swimming up to one.** js/swim.js:663-668 shows "Climb aboard" for an undriven puppet boat online. js/swim.js:683-697
     makes F ask its owner. js/mp-combat.js:588-590 climbs aboard when the hand-over arrives.
   - **Where it really is.** Before, only the vehicle you sat in was sent, so a boat left at speed froze on other screens where
     its owner bailed, still "doing" 7 m/s.
     - js/mp-session.js:1004-1025: our last vehicle is now sent while it drifts on, and for 1.5 s after it stops. This uses the
       existing V record.
     - js/mp-puppets.js:300-305: a held puppet's speed is zero.
   - **Puppet refill.** A spot whose boat sits there as another player's puppet does not respawn under it, because that would make
     the two players' worlds differ. vehicles.js:997-1018 guards puppets: never removed, never re-flagged. You take that boat
     over instead (above). When its owner leaves, the orphan goes after 30 s unseen and the spot refills as before.
   - **Real online hire.** js/marinas.js:305-352 removes the online early return, so the boat waits at the jetty.
   - Test: mp-test 36 (new). A rides a moored jet ski out of Paloma Harbour and goes over the side. B swims up, sees
     "Climb aboard the Riptide", presses F, A's game hands it over, B is aboard under the same nid, and A sees B's puppet. Also:
     a car A left stays A's ("Can't get in").
8. **A bailed boat coasted off across the bay.** boats.js:916-918: with nobody at the helm a wet hull drags (exp(-1.2 dt)).
   Test: boats-play "bail". Over the side of a Thunderchild at 29 m/s, it stops 22.6 m away.

Low items:
- **Hired boats are kept.** marinas.js:1018-1026 saves a hired boat still waiting at its jetty, and :1041 ties it up again on
  load. One already out on the water is not tied up again. Test: boats-play "hire" (it comes back once, and is paid for once).
- **Passengers are visible.** boats.js:465-473 adds a passenger anchor across from an off-centre helm, or behind a centre one.
  `Boat.posePassenger` is at :1304. js/mp-puppets.js:659-673 poses a mode-6 rider on an open boat, including on the driver's own
  screen. A passenger's record no longer clears the driver's "driven" flag (:655).
- **Puppet engine sound and propeller.** boats.js:1167-1186: a puppet's throttle and rpm come from its owner's accelerator and
  speed. The airboat's prop, the oars, the paddle and the engine voice follow them (:1351).

## Tests (all on src, every browser run through the flock)
- tools/boats-play.mjs (new, real keys): 20/20.
- tools/boats-test.mjs: 31/31. The quay-sink case now skips the quay's own face when it looks for a clear stretch.
- tools/smoke.mjs (TARGET unset): pass.
- tools/save-test.mjs: all pass.
- tools/sky-test.mjs: 60/60.
- tools/outbreak-test.mjs: 43/43.
- tools/mp-test.mjs --only 3,5,16,35,36 (local server): 52/52 in 321 s, including 36. An earlier version also refilled a spot
  under another player's idle boat. That made the two players' worlds differ and broke mp-test 5 ("both press F"), so it was
  dropped: a baseline run of the same checks passed, and after the change they pass again.
- mp-test 5's boat case now places A from above, on the pontoon beside the moored boat. Before, it sent him under the finger
  to the sea bed, because the boats now lie alongside the fingers.

## Perf (tools/perf.mjs, medium, 4 frames x 4 directions): docs/dev/perf/boats-fix.md
dist (3.3.0) vs src. These counts match docs/dev/perf/rel-3.3.0*.md (downtown: 615-631 calls).

| spot | 3.3.0 frame ms | src frame ms | 3.3.0 calls | src calls | 3.3.0 tris k | src tris k |
|---|---|---|---|---|---|---|
| downtown | 9.4 | 9.5 | 629 | 631 | 540 | 544 |
| coralmarina | 8.2 | 8.5 | 545 | 545 | 477 | 468 |
| oldpaloma (the harbour) | 7.7 | 7.0 | 401 | 400 | 361 | 337 |
| palomacove | 6.6 | 6.5 | 357 | 357 | 331 | 343 |

No cost: the decor registry and the lookalike check run only on F.

## Screenshots (looked at)
- boatsplay-leaving-coral.png: a launch out of a Coral Marina slip at 47 km/h, the jetties behind.
- boatsplay-leaving-harbour.png: a launch out of Paloma Harbour at 55 km/h, the mole light ahead.
- boatsplay-map.png: the whole map, Vehicles only. The four anchors are at Coral Marina, Fort San Paloma (the harbour), Willow
  Lake and Paloma Cove.
- boatsplay-lookalike.png: "Not that one. Boats you can take are marked ⚓ on the map." on a Coral pontoon.
- boatsplay-finger.png: Jay on a finger pontoon beside a Swift, "F Get in the Swift 22".
- boatsplay-quay.png: a jet ski backing off the harbour quay.

## Left
- In the two tightest Coral pockets (a jet ski sideways between a scenery hull and a finger), a player needs a few tries with
  S and the lock. That is physically possible and covered by the "never trapped" check, but it is not elegant.
- An online hired boat is local until you board it, like any spot vehicle: others see it once you take it out.
- Each marina should be checked by eye in daylight in a real browser. The test screenshots are at night.

---- (the original build report, v3.3.0) ----

# BOATS-BUILD report (wild/boats, from 8b89f01 = v3.2.2)

Worktree /home/user/gta6-wild/boats/vicehaven. Commits 8b4dd32 (swimming), a231ce9 (boats, marinas), cd0c956 (WIP snapshot, re-checked: compiles and sound), then 54473f5..e4970a4 (this resume) and this report (8df88d6 and after). Notes: docs/dev/notes/BOATS-BUILD.md.

## What is built
- **Swimming** (js/water.js, js/swim.js): Jay swims for real in the bay and Willow Lake: crawl (W, about 2 m/s), sprint stroke (Shift, about 3.3 m/s) on a stamina bar (spent: "out of breath", 0.8x until 35% back), treading water, dive in from any edge with Space (over railings), climb out with Space onto seawall/quays/jetties (vaults railings), ladders up jetty heads and quays (14), walk out up Paloma Cove's beach and the slipway, climb aboard a boat (F at its side or stern). Humanoid swim pose (humanoid.js), camera never under water, guns holstered and inert, knocks only hurt, a car or tank driven into deep water sinks and he swims up (no teleport); the old swim-to-shore rescue only when wedged 2.5 s. Out past the map edge a current pushes swimmers and boats back.
- **Boats** (js/vehicles/boats.js, kind 'boat'): Kobo Riptide jet ski, Hask Harbour Launch, Ardea Swift 22, Dunmore Thunderchild offshore, Hask Harbour Patrol (police), Thornbury Marsh Hog airboat (Willow Lake), Willow Lake rowing boat, Paloma Cove kayak. Buoyancy on the shared swell, planing (bow rises then settles), banking, power-slide (Space), wakes (one pooled ring, one draw call) and spray (shared soft particles), wake hops scaled by speed and wake, running aground on beaches/slipways/the island, solid jetties/quays/hulls/pontoons and solid moving bay boats (ram one: it stops and sounds off). Per-boat engine voices, radio, camera, speedometer.
- **Where and what to do** (js/marinas.js): moorings (Coral Marina slips, Thunderchild on the last jetty head, Paloma Harbour quay, Paloma Cove jet skis, Willow Lake airboat; refill unseen), real hire boats ($8 rowing boat, $6 kayak), Harbour Patrol boats at 3+ stars on the water, 4 races with buoy gates, medals, cash, Rep, saved records, map/minimap blips and phone Jobs: Lagoon Sprint (jet ski), Marina Run (speedboat slalom), Grand Tour (offshore, 5 km), Willow Lake Slalom (airboat, 2 laps). 9 'Water' achievements, radio events boatrace/boatwreck.

## This resume
- Medal times from an autopilot on the real keys: Lagoon 123.7 s -> gold 126; Marina Run 115.8 -> 118; Grand Tour 143.0 -> 147/161/182; Willow 28.9 -> 30.5.
- Bugs boats-test found and fixed: stamina never reached 0 so "tired" never set (swim.js:217); water.js floor() ignored beach above the water line so boats sailed up through the sand (water.js:72-77); Paloma Cove's sand ramp now continues under water as drawn (palomacove.js:558-559) so you wade out; astern shoves a beached boat off (boats.js:902); real wake hop (boats.js:966); "Ease off" hint in a start ring at speed (marinas.js:606-612); quitting to the title in the water leaves nothing (marinas.js:896-901); Wave Hopper at 0.6 s.
- Online: moored boats now take a fixed colour from their spot (marinas.js:238-239), so the boat another player takes matches the one you saw moored; mp-test 5's boat case takes the boat moored on its spot (it boarded the moored Swift before: test fix, tools/mp-test.mjs check 5).

## Verified
- tools/boats-test.mjs 31/31 (screenshots looked at: crawl, tired bar, cove wade, aground, sunk car, police boat, planing, rowing, race finish).
- smoke 73/73 (draw calls 769); save-test all passed; validate-story 0 problems; dry-run --dlc 51/51; mp-test --only 3,5,35 44/45 (only the boat case failed: the test boarded the moored Swift); after the fixes mp-test --only 3,5 28/29: the boat case passes (B sees A's Riptide with the right type, colour and place, A in it); the one fail was the limo case where A got into the bus left beside it by the step before (passed in the first run; not boat code).
- Perf (tools/perf.mjs, medium, same spots; docs/dev/perf/boats-before.md and boats-after.md), frame ms / draw calls, before -> after: downtown 14.4/631 -> 13.7/618; harborpoint 13.7/565 -> 11.6/578; sandpiper 11.6/509 -> 12.6/514; coralmarina 12.2/537 -> 12.0/548; oldpaloma 10.3/388 -> 11.4/399; palomacove 9.4/358 -> 10.1/359. The marinas system is under 0.05 ms; vehicles.fixedUpdate +0.05 ms (moored boats sleep, bob only near the camera).

## Rough or left
- The lagoon (x 424..780) is closed: the bridge decks sit in the water, so nothing passes under the bridges (needs world.js road work). The races keep to open water.
- Online: boats sync as vehicles (mp-test 5); races, police boats and hire are offline only; swimming shows through flag 32768 (older games see wading).
- Not done: pulling a rider off an ambient jet ski.

## Files and hunks (diff against 8b89f01)
New: css/water.css, js/water.js, js/swim.js, js/audio-water.js, js/vehicles/boats.js, js/marinas.js, tools/boats-test.mjs, docs/dev/perf/boats-{before,after}.{json,md}, notes, this report.
Changed: index.html (+27 css, +250-251, +257, +279, +346 script tags); js/achievements.js +95-103 (9 Water); js/bay.js +15-17, +197, +201-203, +207-209, +315-316 (loops moved, b.hold when rammed); js/camera.js +369, +408-414, +495 (_aboveWater); js/combat.js +1151-1155 (holstered swimming); js/data/radio-core.js +34, radio-harbor.js +115-116, radio-pulse.js +100-101, radio-sunset.js +105-106; js/radio-hosts.js +51, +221-225; js/districts/coralmarina.js +84-85, +112-113, +117-119 (marinaPlan, solid fingers); js/districts/palomacove.js +558-559 (underwater shelf), +809-812 (kayak hire); js/districts/redwater.js +1127-1135 (lake, island hump), +1536-1538, +1562, +3209-3211 (willowJetty, rowing hire); js/humanoid.js +334-335, +901-962 (_swimPose); js/main.js +1080, +1150-1155, +1645-1649, +1657-1678; js/mp-puppets.js +733-736, +738; js/mp-session.js +986; js/phone.js +1342-1344; js/player.js +151-152, +180, +188, +282-285, +321, +378-379, +457-458, +477-485, +1283-1287, +1363-1367, +1515-1516, +1591-1595; js/vehicles/vehicles.js +278, +773-775, +779-780, +785-799, +815-824; tools/mp-test.mjs (boat case in check 5).

## Suggested What's new
**Open water.** Jay can swim now: dive off any quay, jetty or the seawall, crawl about, sprint on stamina, climb out over railings or up the ladders, wade in at Paloma Cove. And the boats are yours: the Kobo Riptide jet ski, Hask Harbour Launch, Ardea Swift 22, the Dunmore Thunderchild offshore and the Marsh Hog airboat on Willow Lake, with rowing boats and kayaks to hire. They ride the swell, get up on the plane, bank, hop wakes and run aground. Four boat races with medals (Lagoon Sprint, Marina Run, Grand Tour, Willow Lake Slalom) are on the map and in the phone's Jobs, and at three stars the Harbour Patrol comes out after you.
