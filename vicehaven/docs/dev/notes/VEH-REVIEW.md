# VEH-REVIEW notes (play-tester for BIKES + CARS + airport steal)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/VEH-REVIEW/

## Status
- [x] read COMMON, VEHICLES, reports BIKES/CARS
- [ ] read code: bikes.js, fleet.js, headless.mjs, planesteal.js, airside.js
- [ ] tests

## Findings (draft)

- Step 1 DONE (bikes1.mjs, real keys W/S/A/Space/F + fake pad): all 5 park on stand (lean 0.14, quad 0),
  F mounts 1.0-1.2 s, F off 0.6 s -> stand down, upright 5 s later. Kestrel 0-100 3.2 s top 186;
  roadhog 0-100 4.1 s, corner 0.5 g at 30 m/s; gravelrat wheelie 0.72; nippy top 59; mudpup 0-100 5.3.
  Brakes: kestrel 117->0 in 34.6 m, stoppie 0.2. Wheelie toast after 2 s. Gamepad (fake navigator
  pad): Y mounts, RT throttle, stick lean 0.8, A wheelie 0.46, stick-back wheelie 0.38-0.72 (gpdbg3/4).
  No gamepad bug found (an early 0 was my test path crashing into the airport fence).
  NOTE: check `ps aux | grep chrome-headless` before each run (other agent's browser).
- Resume 2 (17:12, machine rebooted, scratch survived): bikes2.mjs (wall,car,bump,ramp,jack) had run but its
  output was never logged -> rerunning. Then CARS steps. Run tests with SHOTS_DIR=<scratch>/VEH-REVIEW/shots.
- Step 2 DONE (bikes2.mjs + ramp2.mjs): wall at 120 km/h (kestrel) -> ragdoll, -31 hp, up 3.3 s, bike slid 3 m;
  nippy 58 km/h -10 hp; roadhog 117 -35. Car (halcyon) at 80/52/59 km/h -> thrown; 30 km/h and 5-9 m/s bumps
  not thrown. Ramp 'long field' (-470,470): all 5 land upright (stunt slow-mo explains long air times); the
  roadhog "off" was a wall at x=-375 past the landing (test artifact). Jack of a stopped AI kestrel: 2.1 s,
  phases walk/open/jack/in, rider lies in the road (shot b2_jack). No bike bug from step 2.
- Step 3 DONE (cars1b.mjs, runway z -1450 from x -960 east, segments re-placed each time; real W/S/A/D/Space/F):
  F in 1.0-1.6 s, F out 0.1 s for all 9; kart+tractor show Jay. 0-100/top: monster 5.3/128, bus 0-60 9.2 top 77,
  icecream 0-60 6.7 top 94, limo 7.8/158, torrent 4.9 (0-200 10.9)/220+, peregrine 2.6 (0-200 6.0)/276+,
  kart 0-60 2.3 top 99, refuser 0-60 9.7 top 74, tractor top 43. Torrent tail-happy (25 deg slip at 100, no spin).
  Corners (g at 15 m/s / ~100 km/h): monster 1.15/1.53, icecream 1.02/1.46, limo 1.10/1.48, bus .88/.95,
  refuser .92/.99, peregrine 1.33/1.24, kart 1.28/1.85. Brakes 72->0: bus 21.9 m, refuser 24.6, limo 19.5,
  peregrine 14.8, kart 13.5. Reverse -31 km/h all. 3/4 stills (c1_sheet.png) all recognisable.
  Possible low: heavy/tall ones (monster, ice-cream van, limo) corner at ~1.5 g like sports cars -> compare a
  normal car (todo: halcyon ref). Earlier cars1.mjs run (no re-place) crashed into runway-end walls = test artefact.
- Code notes: fleet.js crushable :950 (kind car, height<2.1, mass<3500), _jayStop :1121 (speed<=0.4, stop at
  lo.x -7..-1, lo.z 4.6+-5), board :1459, jingle :919/_jingle :1166 (horn edge, AI every 20-30 s <70 m),
  chopshops.js bayOf :822 (half=min(hz,4)), sprayshops.js shopAt :384 (half=hz, no cap -> bus 12 m vs GD 12-15).
- Step 4 DONE (cars2.mjs chop/spray/save, spray2.mjs): chop shop chopshop_1 (GD 13): all 9 driven in with W/S,
  sold after 3 s (bus 1700, refuser 900, monster 3800, limo 4500 hot, ice 600, kart 350, tractor 800,
  torrent 1300, peregrine 4000). Spray shop spray_1 (GD 13): 8/9 resprayed + repaired ($240) via E;
  BUS: room only 1.1 m in spray_1 (3.1 m in spray_2-4; T=0.3): stopping 0.7 m short of mid = no card; nose on
  the back wall = card shows -> LOW (finicky, works). Save/load (missions.save + continueGame) in each of 9:
  type, colour, position, Jay visible on kart/tractor, drives after; 18 fixed spots all present after load.
  (A first save run at (-60,40) jammed vehicles in props/each other = test artefact.)
- Step 5 DONE (cars3.mjs monster/bus/jingle, monster2.mjs):
  * FINDING HIGH: monster truck passes THROUGH cars/bikes that sit between its wheels (aligned rear-end,
    head-on, bike crosswise): halcyon/pipit/zephyr(head-on)/mesa at 6-10 m/s, kestrel aligned, nippy across:
    imp none, car hp 1000, moved 0, flat 1; shots m2_overlap_halcyon_0 / kestrel_0 show the car inside the
    truck. Cause: fleet.js:1288-1299 skips the collision while mon.speed>1.2 for any crushable(); _ground4
    :1047-1052 only climbs when a wheel point is within |lo.x|<=hx+0.25 (track 2.56 -> wheels at 1.28 > 1.2).
    Crosswise rows of cars do get crushed (5/5 at 11 and 20 m/s, flat 0.42, -420 hp; monster -80..96 hp).
    Porter / hauler (vans) stop it as designed.
  * Bus (Jay): 3 flag stops (Grand Ave palmcrescent, Meridian oldmarket+downtown): stopped by real keys at
    lo (-2.4, 6.9), doors open, dwell 6 s, but "Nobody waiting at this stop." x3, walkersNear 0 -> check density.
  * Jingle (audio ctx resumed, _tone counted): H press = 28 tones (one tune, 2.7 s), 2nd press while playing
    ignored, holding H 4 s = one tune, no normal horn voice. Pitch van (Jay 30 m) 70 s: 3.5 tunes (20-30 s).
- Step 6 (soaks, soak.mjs <name> x z hour secs [density]; Jay on foot by the lane, 0.5 s samples):
  * palmcrescent (40,106) 14h 240 s: 15 cars avg, fleet .93, bikes 2.7, calls 940-998; no float/fall/flip/stall.
  * downtown2 (-60,-279 Anchor St) 14h 300 s: calls 971-1107; GRIDLOCK at junction (-33..-25,-383): cab
    (gap -0.8) between a bus (yaw W) and a pipit (yaw E), all 'drive', still 194-210 s to the end.
  * downtown3 same: GRIDLOCK at junction (-97,-289): porter mid-turn (yaw 129) nose to nose with a sovereign
    (yaw -90), queue grew to 6 (still 42-102 s at the end); shot soak_downtown3_stall. Ordinary cars too ->
    traffic.js LaneDriver: stuck timer :349 only runs when acc>0.5; with gap<3 both wait for ever (:375).
    -> FINDING medium (pre-existing, the bus/limo stalls CARS saw are this).
  * Other agent's browser was also running during downtown2/3 (16 GB, fine).
  * sandpiper (170,900 Surfrider Ave) 11h 240 s: calls 1054-1114, bikes 1.67, fleet .8; GRIDLOCK at (160,918)
    from t~18 s: pipit mid-turn (yaw 141, gap -0.2) vs vireo (gap -1), 9 queued, 12 still at once, to the end.
  * sandpiperNF (NOFLEET=1: only ordinary cars): same gridlock at (160..165,1048) halcyon vs drifter mid-turn
    -> PRE-EXISTING traffic.js junction deadlock, not caused by the new vehicles. Overhead shot
    soak_sandpiperNF_stall shows it AND a grass square filling that junction (incidental world oddity).
  * halcyon (-351,-760 Chancellor Ave) 9h 240 s: 8.9 cars, bikes 1.27, calls 842-866, clean (no stalls).
  * vistaverde (-311,920 Birchwood) 8h 240 s: 6 Refusers seen, bin stops 5-6 s, calls 1124-1158, clean.
  * AI riders thrown in traffic with Jay on foot: downtown2 roadhog 20.2 m/s, downtown3 nippy 8.6,
    halcyon nippy 16.6 -> investigating what they hit (soak.mjs now logs the last impact + still).
- Step 7 calls.mjs (medium): per vehicle incl. shadow pass: car 14, kestrel 14, mudpup 16, monster 18,
  bus 22, icecream 20, limo 13, kart 15, refuser 23, tractor 15. Downtown normal 844-855, heavy (density
  2.5, 38 cars) 912-933, +4 buses/2 refusers/limo/6 bikes in view 1112; sandpiper 894/1008-1023/1213; no
  vehicles 792/875. Under 1,400 -> no finding.
  * downtown4 (300 s): nippy thrown at 10.5 m/s with no prior impact logged (listener order: bikes.js crash
    runs before my logger) -> bikesoak.mjs (half the spawns bikes, 8.8 AI bikes avg, downtown 240 s):
    6 riders thrown; each time the bike was stopped/slow (0-3.7 m/s) and an AI vehicle 1.8-3.8 m away
    drove into it at 5-10 m/s (lowrider 9.4/9.0, mudpup 5.3/6.1, nippy 10.1). -> FINDING medium: AI
    traffic rear-ends stopped bikes, riders knocked flying. Next: who/why (follower's _gapAhead, lo.x).
  * bikesoak 200 s downtown: 0 throws; 300 s near start (40,106): 1 throw - a nippy at 9.5 m/s ran into a
    halcyon creeping (1.2 m/s) through a junction (halcyon now 'shaken', bike 3.3 m ahead of its nose).
    => AI-vs-AI bumps (rear-ending a stopped bike, junction conflicts) throw riders (throwAt 8-11 m/s,
    bikes.js:770 + install :1032 impact hook). Normal soaks: 4 throws in ~21 min; bike-heavy: 7 in ~12 min.
  * AI bus boarding: boards[] empty in every soak (no AI bus pulled in at a stop with anyone in ~25 min).
- NEXT: stop density + jacking fleet AI + parked spawns (cars4.mjs), then airport steal check.
- Step 8 DONE (cars4.mjs, limo.mjs, jack2.mjs):
  * FINDING medium: downtown limo fixed spot (-101.3,-355.4) sits exactly on a kerb parking spot whose
    used flag is false after a new game -> _streamParked (vehicles.js:825) spawns a Torrent INSIDE the
    limo (limo.mjs stack trace; still limo_spot shows the torrent's wheels between the limo's). Cause:
    Fleet._fixed marks spots used once (fleet.js:1420) but VehicleSystem.clear() (vehicles.js:906-909)
    resets every spot's used=false on newGame/respawn. (Same wipe hits PARKED long-type neighbours and
    westnorth-kit clearSpots driveways - pre-existing pattern.)
  * Parked spawns in 8 districts (n 13-18 each): no floating/solid overlap/fallen bikes; only that one.
    Limos+peregrines Paloma Heights, limos Neon Strand, torrents everywhere; no parked icecream seen at
    sandpiper kerbs in that sample (7% share).
  * FINDING medium: bus stops have nobody to board: Jay on foot at 6 flag stops (palmcrescent, oldmarket,
    downtown, 3 sandpiper) 20 s each at 12h: boardable walkers within 16 m = 0 every sample (crowd 28-33,
    0-4.3 people within 40 m). Jay's bus at 3 stops: "Nobody waiting" x3. AI buses: no board() call in
    ~25 min of soaks. So fares/boarding practically never happen.
  * Jacking AI bus/limo/ice/refuser/tractor/torrent/peregrine: 2.3-3.1 s, driver knocked down (cars4 tractor
    and refuser misses were my placement; jack2 from 1 m: both fine).
- NEXT: check every FIXED spot for kerb spots underneath after newGame; then AIRPORT steal check.
- Step 9 STARTED: airport (air.mjs gate,remote,taxi,skylark,heli; walk with W toward the door foot, E). H2 pad (300,-1336); heli won't descend with anything <13 m of the pad (airside.js:4341); planesteal _lightDown sparrow needs phase 'down' and k.y<=0.3.
  * air.mjs run 1: GATE ok (stand 4, starboard door: walk 3.8 s, prompt+focus, E -> albatross in 7.5 s, AZ 742).
    Skylark attempt invalid (steal job still running from the gate take; Jay still at the door). Heli:
    landed after 65 s with Jay 30 m off; walked onto the door point (0.07 m): prompt enabled but
    interaction focus null (item behind him at 0.07 m: facing test) -> rerun stopping 1.3 m short.
  * heliwait.mjs: Jay WAITING 10 m from pad H2: heli came in twice (t 93, 526), 'descend' -> hovered ->
    'out' after 25 s, never landed (airside.js:4341 blocked radius 13 m incl. Jay on foot / any car).
    Jay 40 m off: landed both visits (t 183, 694), down 140 s each, visits every ~7-8 min.
  * air run 2/3: REMOTE R3 freighter ok (walk 3.8 s, E -> albatross 6.8 s, PX 742); HELI ok when Jay was 30 m off during its landing and walked up (stop 1.3 m short): E -> sparrow 2.5 s; SKYLARK (190,-1318) ok 1.5 s. Back-to-back runs need a fresh browser (Jay left at the door after exit).
  * TAXI passenger (taxiin 7 m/s, stand 3): walked 16 s, it stopped for him, E -> albatross 7.5 s (CW 191).
  * TAXI freighter (taxiout 5.4 m/s from R2): stopped, E -> albatross 6.8 s (BH 854).
  * remotePax run 1 (1500 s, Jay parked at APRON_C -230,-1300 between tries): none; airside looked jammed at the end (2 planes taxiin v=0, a Skylark taxi v=0) - my Jay on the apron is an obstacle (_gather) -> rerun with Jay landside (-230,-1090).
  * remotePax (2400 s, Jay landside): 1 tow at t 1010 but my filter (!q.cargo) excluded it - ferries are
    rot.cargo=true (airside.js:2118). Remote-stand path proven by the R3 freighter. Apron jam in run 1 was
    Jay standing on the taxilane (planes stop for him) - not a finding.
  * AIRPORT SUMMARY: gate, remote (freighter), taxiing passenger, taxiing freighter, Skylark: all taken with
    W + E. Helicopter: takeable only if Jay keeps >13 m away while it lands; waiting at its pad (or a car
    parked there) makes it hover 25 s and leave, every visit -> FINDING medium.
- NEXT: reference cars in cars1b (halcyon,pipit,porter,zephyr) for the cornering comparison; FIXED-spot kerb
  overlap check for all 18; then write the report.
  * cars1b refs: halcyon fast corner 1.33 g, porter van 1.39, zephyr 1.41, mesa 1.23 -> the monster/ice/limo
    1.46-1.53 are in the game's arcade range: NO finding on cornering.
  * fixed.mjs: 3 of 18 fixed spots sit exactly on a kerb spot left free after newGame, and a parked car
    spawns inside each: Neon Strand limo (828.6,-282.6) + halcyon; downtown limo (-101.3,-355.4) + torrent;
    Paloma Heights Peregrine (848.4,-475.4) + kestrel. Next: what happens when Jay drives the limo off.
  * fixed2.mjs: F beside the downtown limo put Jay in the HIDDEN Torrent (findEnterable, vehicles.js:566),
    which drove out through the limo (torrent hp 1000->592, limo stayed). Peregrine: Jay got the Peregrine,
    the Kestrel inside got knocked over and then blocks the spot's respawn (shot fixed_peregrine).
- ALL STEPS DONE. Writing docs/dev/reports/VEH-REVIEW.md. Findings: H monster pass-through; H cars inside
  fixed spots; M heli won't land with Jay <13 m; M nobody boards buses; M AI riders thrown by AI bumps;
  M (pre-existing) junction gridlock; L bus spray_1 window; L incidental grass square at (160,1048).
- REPORT WRITTEN: docs/dev/reports/VEH-REVIEW.md. VEH-REVIEW done.
