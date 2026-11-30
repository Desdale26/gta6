# FAIR-FIX1 notes (builder: fix Wonder Wharf items 1-6 of docs/dev/FAIR.md)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FAIR-FIX1/ (scripts, shots; SHOTS_DIR=<scratch>/shots)

## Steps
- [x] 0 baseline (medium, Jay 3.5 m outside each door facing W): doors 1004-1042 calls, inside 1004-1074, station(facing N) 744, queue(facing W) 1191; cabinet bbox share 1.1-1.3%
- [x] 1 Arcade Row reads full from the door. DONE + verified:
  - world.js: generic occluders (world.occluders, _hidden(), segmentHitsBox) culls chunks hidden behind/inside a closed building (per frame, shadow-reach guard); neonstrand.js buildArcade registers the hall (open 'x1'). Doors 1004-1042 -> 621-661, inside -> 691-749. Shots identical.
  - carnival-arcade.js: partition x 858.5 (HALL.x0), drop ceiling KERB+4.3, islands N (z 83.5: dash/reef E, sub/rhythm W) and S (z 108.5: stack/serpent E, catch W + hall-of-fame stand), racer sprint (864.4,92.9) + Crabby kiddie ride (864.3,99.3) either side of M door, prize counter COUNTER (859.8,96) opens the shack list (carnival-shack.js F2/SHOT2, prompt 'carnival_shack_1'), rope pen, 2 post signs, toppers, benches; 12 regulars (arcade_life: 3 players step aside within 2.6 m, 3 watchers, 2 browsers, 2 chatters, 2 sat) with movable colliders; busy cabinets play demo without DEMO card.
  - verified: play1.mjs all 8 cabinets prompt by walking + E card + E play; play2.mjs counter swap (120->50 tickets voucher), Crabby ride 20 s + Esc; solidity 857,76,871,116: 0 ghost, 6 invisible = regulars' colliders (figures are runtime instanced, not drawn in the audit)
  - shots: v3_*/v4_*night (stills.mjs), base.mjs v5
- [x] 2 Tin Can Tumble skill curve; spread of every stall (DONE; cans tickets /20)
  - cans (carnival-games.js TIN CAN TUMBLE ~1320): ROUNDS (5 pyramids: 6, 6 weighted, 6 wind, 10, 10 weighted+wind), PYRS 6/10, HEAVY 3.5, deep shelf hv 0.2 (row -0.73: knocked-over tins can stay), 15-ball budget for the go (next pyramid when cleared, +30; +20/ball left after all 5), wind flag mesh, 75 s, tickets /25. Bots before: good/careful 270 always, novice 250. After (v8): good 400-490, careful 360-480, novice 220-340, random 30-130.
  - bots: scratch bots/run.mjs <stall> N [profiles]; ctrl/<stall>.js. Before-change spreads in bots/*_before.txt:
    shoot good 1045-1110(44t) careful 815-905 novice 160-210 random 0-35 -> tickets /25 -> /35
    hoopla good 500-550 careful 120-165 novice 20-35 random 0-30 -> ringer .115 leaner .2 sweep 1.4, tickets /20
    striker good 630-700 (max 700!) careful 450-535 novice 290 random 100-145 -> green zone narrows 7.5%/swing, slope 4.5
    crab good 900-960 careful 550-585 novice 340-450 random 85-115: OK
    hoops good 560-660 careful 280-340 novice 90-210 random 0-20: OK
    duck: bot was broken (fixed dip prediction), rerun
    grabber: not measured (3 tries, 0-3 teddies by design)
    AFTER (bots/*_after2/3.txt, tickets per go): cans g16-20(/25; now /20) c14-19 n9-14 r1-5; shoot(/35) g30-32 c23-26 n5-6 r1;
    hoopla(ringer .1 leaner .18 sweep 1.25, /20) g25-33 c5-30 n1-5 r1-2; striker(narrow .1 slope 6) g32-35 (700 sometimes) c20-23 n13-17 r5-9;
    crab g30-32 c18-20 n11-15 r3-4; duck(/15) g25-27 c23-28 n3-9 r1-2; hoops g28-33 c14-17 n5-11 r1
- [~] 3 hint lines: css/carnival.css .cv-hint nowrap clamp(0.62rem,1.3vw,.85rem), .cv-top 96vw, .cv-arcade top calc(50%+2.4rem), screen max-height min(72vh,100vh-9rem). NOT yet verified.
- [ ] 4 draw calls under 1,000 at medium (doorway, hall, coaster station, Riptide queue)
- [~] 5 coded, not verified: carnival-rides.js carousel setup() 12 horse + 12 pole movables moved in solid(L) from riders(); dodgem car collider to floor+1.12 + pole movable (place()).
- [~] 6 coded, not verified: helter chute swept trough (neonstrand.js buildHelter PROF/CAP, brackets, solidBeam 1.48 at +0.56); Figures 'ride' kind (carnival.js) + carousel riders use it; Figures hide unused kinds; Skyhook Esc: wait->off+refund, climb/top->lowered; helter escape(): onto->refund+teleport HS_PLAT, slide->caption; dodgems: finish when he climbs out, AI rounds paused while Jay on the floor.
- [ ] final: node --check, smoke, save-test, validate-story, dry-run --dlc

## Map (file:line)
- hall shell: js/districts/neonstrand.js:45 ARCADE {x 815..870, z 76..116}, buildArcade ~331; door piers z [76,79] [88,91] [101,104] [113,116] at x 869.5-870
- fit-out: js/carnival-arcade.js ~3774 HALL {x 846.25..869.5, z 76.5..115.5}, SPOTS ~3785, buildHall ~4327, builders.push ~4732, arcade_life ~4750
- Figures (instanced box people): js/carnival.js:183 (kinds sit/up/stand)

## Scripts (scratch)
- base.mjs <tag> [quality] [night]: views + draw calls (SHOTS_DIR env!). stills.mjs <tag> [night] [views]. calls.mjs x z yaw: draw-call breakdown by chunk.
- play1.mjs (cabinets), play2.mjs (counter, Crabby). In advance() Esc is NOT handled: call VH.game.carnival.escape(); s.pressed needs T.hold/advance/T.release.
