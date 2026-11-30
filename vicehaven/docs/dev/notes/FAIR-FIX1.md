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
- [x] 3 hint lines DONE + verified (session 2): css/carnival.css .cv-hint one line (white-space pre) clamp(0.7rem,1.45vw,.85rem) (arcade clamp(.66rem,1.35vw,.8rem)), .cv-top 96vw, .cv-arcade top calc(50%+2.4rem), screen max-height min(72vh,100vh-9rem); NEW: body.at-attraction hides .vh-rep (it sat under the name at 800 wide), radar + .hud-bottom-left hidden while a cabinet screen is up (they covered its left edge at 800-1024 wide) and on windows <= 640 px high (radar over the scores panel).
  - scratch hints2.mjs <ids> <shot sizes>: real keys (walk to prompt, E, E one player, countdown) then resizes 800x450..1920x1080 (9 sizes): carousel, skyhook, dodgems, striker, cans, grabber, sprint, reef, rhythm all one line, none clipped, cabinet screen below the hint (800x450: hint bottom 72, screen top 93, bottom 429). Shots h2_* looked at (800x450, 960x540, 1024x768, 1920).
- [x] 4 draw calls (session 2). The fair's own share at the station/queue is small (~25 non-chunk + its chunk 8,4 ~25); the excess facing W is the city across to the fog (95 chunks, ~600 calls), traffic (~150-200: 7 meshes + 7 shadow per car, 4 of them wheels), Jay's own model (34 meshes + 34 shadow).
  - world.js: MINOR_FAR 400 (marks/decal/interior surfaces hidden beyond it per chunk, like DETAIL_FAR), sign faces beyond max(400, SIGN_PX 200 x size) (~3 px at 720p), world.farDraw(obj, far, size) (layer 31 beyond far; owner's .visible untouched) used by places.js (place signs, size rule), properties.js (for-sale boards 450), activities.js (stunt ramps 650, lanterns 450): one line each.
  - sweep.mjs (8 yaws, medium): before station max 1132 (W) queue 1162 (W) midway 1010; after 984 / 1011 / 832; doorM 597, inside 647.
  - samples.mjs (8 samples 15 s apart, medium): stationW mean 977 max 1028, queueW 989 / 1043, NW 892 / 923, doorM 411/558, insideN 426/576, midwayW 738/882. Peaks = heavy traffic.
  - compare.mjs: same frame culled vs all shown (queue W, avenue, bridge skyline; day + night): identical to the eye.
  - Not done (other builders' files): car wheels as 4 separate meshes casting shadows (~40-50 calls at these views), Jay's 34-mesh model, bikes 7-15 meshes.
- [x] 5 DONE + verified (session 2): carnival-rides.js carousel setup() 12 horse + 12 pole movables, solid(L); dodgem car collider to floor+1.12 + pole movable (place()).
  - FIX: districtSystems (WharfLife) are made AFTER world systems, so c.life is null in carousel.setup and solid() only ran from riders() (idle, Jay within 200 m) -> audit saw 11 ghost horses. Now WharfLife's constructor (neonstrand.js ~1247) sets this.onHorses = carousel.solid and place() calls it every time it places the horses; riders() no longer calls solid().
  - play5.mjs: walk with W into 5 parked dodgems (front/side/back pole/corner) and 3 horses stopped + 3 turning: never inside a box, stops 0.22-0.68 m off. solidity 924,-31,946,-9: 11 ghost -> 0; 830,126,872,162: 0 ghost 0 invisible.
- [x] 6 DONE + verified (session 2): helter chute swept trough (neonstrand.js buildHelter PROF/CAP, brackets, solidBeam 1.48 at +0.56); Figures 'ride' kind (carnival.js) + carousel riders use it; Skyhook Esc: wait->off+refund, climb/top->lowered; helter escape(): onto->refund+teleport HS_PLAT, slide->caption; dodgems: finish when he climbs out, AI rounds paused while Jay on the floor.
  - FIX: helter had TWO escape() keys (old no-op at the end won) -> removed the old one. Hint changes to '... no stopping now: hold on!' once he pushes off.
  - FIX: dodgems beside(car, D): get in/out spot on the side/end with most floor + fewest cars (old fixed right side put Jay on top of the rail, y 0.95, when the car stopped against it); Jay turned to face the gap before finish() so the camera looks at the way out.
  - play6.mjs [helter,skyhook,carousel,dodgems] (E = T.press interact, Esc = input:lockchange unlocked, B = crouch): helter step back refund+toast+on platform, Esc/B mid-slide caption, bottom 10.8 s; skyhook queue Esc refund, wait Esc 'Bar up' refund off 1.7 s, climb Esc 'operator brings seats down' 7 s down, off, no refund; carousel ride 30 s; dodgems 90 s, released beside car on floor (y .35), card up, walks to gap himself (4-7 s), rounds resume. Test note: interaction cooldown is real-time ms: clear g.interaction.cooldowns between rides.
  - shots looked at: p6_helter_chute(_low), p6_helter_slide_chase, p6_helter_stepback, p6_skyhook_down, p6_carousel_riders/ride, p6_dodgems_card.
- [x] final (session 2): node --check all touched OK; smoke 73/73 ("all checks passed", draw calls 953); save-test all passed; validate-story 0 problems (1 old warning: m29 book_van); solidity 924,-31,946,-9 / 830,126,872,162 / 944,-46,970,-20 all 0/0; dry-run --dlc 49/51 at load 8-11 (d03 survive, d27 survive wall-clock HANGs); rerun alone: d27 OK, d03 HANG again, and d03 also HANGs on HEAD (63a5dfb+882e652, without this session) and on 09f2695 (before any fair fix) under the same load: not mine (load/wall-clock).
  - base.mjs v6 (medium, 17.3 h): doors 499-546 calls (cabinet share 1.8-3.2%, was 1.1-1.3%), inside 562-629, station(N) 709, queue(W) 1022.
  - Tried and NOT done: hiding low chunks (top < 100 m) beyond 98% haze (fogtest.mjs): -77 to -95 calls, but at night a few distant lights vanish and at 9 am on the airport road ~20k px of the horizon band change by > 2%: a visible change. Wheel shadows: other builder's file.
- report: docs/dev/reports/FAIR-FIX1.md

## Map (file:line)
- hall shell: js/districts/neonstrand.js:45 ARCADE {x 815..870, z 76..116}, buildArcade ~331; door piers z [76,79] [88,91] [101,104] [113,116] at x 869.5-870
- fit-out: js/carnival-arcade.js ~3774 HALL {x 846.25..869.5, z 76.5..115.5}, SPOTS ~3785, buildHall ~4327, builders.push ~4732, arcade_life ~4750
- Figures (instanced box people): js/carnival.js:183 (kinds sit/up/stand)

## Scripts (scratch)
- base.mjs <tag> [quality] [night]: views + draw calls (SHOTS_DIR env!). stills.mjs <tag> [night] [views]. calls.mjs x z yaw: draw-call breakdown by chunk.
- play1.mjs (cabinets), play2.mjs (counter, Crabby). In advance() Esc is NOT handled: call VH.game.carnival.escape(); s.pressed needs T.hold/advance/T.release.
- session 2: hints2.mjs (hint fit, real keys, 9 sizes), play5.mjs (walk into dodgems/horses), play6.mjs [helter,skyhook,carousel,dodgems] (Esc = VH.events.emit('input:lockchange',{locked:false}), B = crouch; clear g.interaction.cooldowns between rides: real-time ms), sweep.mjs (8 yaws), samples.mjs (over time), calls2/3.mjs (by class / non-chunk with positions), chunkdist.mjs, compare.mjs (culled v. all shown), fogtest.mjs. NB: headless.mjs reads SHOTS_DIR at import: set it in the shell, not in the script.
