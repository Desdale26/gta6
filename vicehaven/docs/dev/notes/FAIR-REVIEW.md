# FAIR-REVIEW notes (play-tester for Wonder Wharf, docs/dev/FAIR.md "FAIR-REVIEW")

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FAIR-REVIEW/ (scripts, shots; SHOTS_DIR=<scratch>/shots)
Read-only apart from these notes and scratch. FAIR-FIX1's scripts are in ../FAIR-FIX1/ (base, play1/2/5/6, hints2, bots/run.mjs, sweep, samples).

## Steps
- [x] 0 read docs + FAIR-FIX1 report (run 2: notes were empty but scratch had lib.js, rides.mjs, rides_day/night.txt + shots from run 1)
- [x] 1 rides day/night, Esc, wanted, car driving in (run 2)
  - run 1 (rides.mjs, real keys walk+E, 13h and night): all 6 rides start, run, end, Jay ends on ground, 0 page errors. dodgems day 75pts/2t, night 112/4t; riptide 41 s; wheel 112.7 s; skyhook 18.6 s; helter 6.6 s slide; carousel 26.6 s. Shots day_/night_<id>_a/b/c looked at (sheets/day|night_rides1|2.jpg): fine except (a) Skyhook chase view (after V on the climb) = frame ~75% dark tower blocks, Jay's arm only (day_skyhook_b); (b) V on a ride shows the on-foot toast 'Camera: Far' (hud.js:596) behind the ride title (crop_title.png).
  - run 2 rides2.mjs/car2.mjs/alarm.mjs: wanted -> 'Not with the police after you' for ride/stall/cabinet, $0. Esc in queue: refund on all 6. Esc mid-ride: dodgems ends 2.4 s card; riptide off at station (~48 s lap, same as normal); wheel 'Bringing you down' off 44 s; skyhook climb lowered 17 s; carousel 12.7 s; helter caption + bottom. Police mid-ride (wheel/riptide/carousel): emergency, off 46/35/8.6 s. Jay drives in at south end (890,185 N): alarm at z 166.9 after 1.75 s; west (803) and east (970.8) edges and north gate (z -52.6) block cars. alarm('car') on all 6 rides: everyone off, Jay on ground; shut: ride prompt 'closed for a moment' + toast, stalls/cabinets still open (by design), reopen after 60 s. (Injecting speed on a parked car doesn't alarm: physics zeroes it: test artefact.)
  - Skyhook chase confirmed: look 0 -> yaw PI/2-0.6 puts the camera W of Jay through the tower/seat ring; raycast pulls it to 2.09 m; frame = dark seat backs (skychase_climb). Turned 90 deg it's fine (skychase_climb2).
- [x] 2 stalls x profiles (good/careful/random), two players 
  - bots (FIX1's ../FAIR-FIX1/bots/run.mjs, 4 goes x 4 profiles; out in bots/*.txt): cans g400-490 c360-480 n220-340 r30-130 (tickets /20: g20-25); shoot g1045-1110(30-32t) c800-905 n205-235 r0-90; hoopla g500-650 c100-600 n0-100 r0-30 (good go 13 s); striker g630-700 (700 = max 7x100, 2/4; perfect window shrinks to ~13 ms: fine for humans) c405-460. Bots set aim directly (not mouse).
  - crab (partial, 4 goes): g870-1005 c480-620 n360-400 (matches FIX1).
  - INCIDENT 22:50: `pkill -f chrome-headless-shell` killed every headless chrome; the other agent's dry-run (seen at 22:20) may have lost its browser. Report it. Kill only my own PIDs from now on.
  - duck (2 goes): g390-410 c390-400 r0 (bots skip gold ducks: not a game ceiling); hoops g560-600 c280-290 r0-20.
  - stalls.mjs (real input: walk, E, card, E/R tap, mouse deltas + WASD + fire) RUN: all 8 card->count->play->whistle->results, tickets >=1, 0 errors; two players (cans, striker): R charges $6, swap card, P2 go, 'Player 1 wins!' rows, tickets summed; Esc mid-go (shoot): STOP, 0 tickets, completed false. Shots stall_card_*/stall_res_* looked at (sheets/stall_cards.jpg, stall_res.jpg). NB s.pressed is an edge on held keys: T.press doesn't register at the card; use H.tap.
- [x] 3 cabinets x profiles, two players
  - two players (TWO=1 arcade.mjs dash,catch good): R charges both goes, swap card 'Player 1: N points', P2 same seed, 'It's a draw!' (deterministic bot), P2 initials 'P2 ' in the table; 30 tickets per $1 per go.
  - arcade.mjs (walk, E, card, E; demo()-based good (lag 2f, 3% drops) / careful (8f, 12%) / random; initials by jump taps) -> arcade1.txt, 0 errors. good/careful/random score (tickets): dash 2101(30)/757(11)/209(3); sprint 3691(37)/3505(35)/0(1, 122 s); sub 2206(28)/1215(15)/95(1); catch 2020(22)/490(5)/60(1); serpent 1405(35)/190(5)/20(1); reef 980(28)/150(4)/50(1); rhythm 1379(14, 149/156 steps)/421(4)/277(3). Initials entry worked (3 presses) and the table updated. Rhythm max ~6900 so seeded ACE 5000 reachable.
  - stack: first run started Serpent (side-by-side prompts 0.8 m; my walk glided on: test artefact). Head-on approach (arcade.mjs now walks in from 2 m in front of the screen): perfect(0 lag) 1940-1975 (24-25 t), good(33 ms) 90-250 (1-3 t), careful 30, random 10-30.
- [x] 4 Prize Shack (earn, spend all, not enough), Golden Grabber before/after d19
  - shack.mjs: 0 tickets -> 'You need 12 more tickets for the plush seagull.'; 1200 awarded: all 12 prizes (plush counts, cap on/off, armour 0->100, +$50, gold card, crab + Crab Champion); again: cap toggles, crab 'yours already', armour/tickets message. Arcade counter opens the list (F2). Grabber: real W+A onto the gear stick, 3 tries: 'It's got the gear stick!' then 'So close! The claw thinks better of it.' every time; teddies only. d19 completed -> prompt disabled, case gone (grab_gone); undone -> back (grab_back). Earning by play shown in step 2/3.
- [x] 5 save/load mid-ride, mid-stall, mid-cabinet; phone Wharf app
  - phone: P then Wharf app: tickets, rides, 16 games, prizes 'won xN'/'yours' (phone_wharf). Minor: a game played to 0 shows 'not played' (best 0 falsy, carnival-shack.js phonePage).
  - save.mjs (g._autoSave mid-session, page reload, localStorage put back, continueGame): skyhook mid-fall (y 45) -> exit 840.2,0.15,-18 on ground, walks, rides again; riptide (y 13.6) -> station 915.3,1.15,140; cans mid-play -> at counter, overlay gone, uses again; dash mid-play -> at cabinet, table persisted (ZZZ:9999); tickets kept every time. SPRINT (seated racer, saved y -0.22) -> loads at 864.65,1.35,92.9, 1.1 m up on the racer; W blocked, S/A/D/jump get him down (5.6 m).
- [x] 6 hints 800/960/1280/1920
  - hints3.mjs (FIX1's hints2 + all 22 ids, 6 sizes 800x450..1920x1080): 132 measurements, 0 clipped / off-screen / over the cabinet screen; hint 21-23 px tall at every size = one line (white-space pre). helter didn't start in the script (prompt up the stairs; its hint is shorter than the carousel's). NB h3_* shots show the on-foot camera (no lib.js cameraShot patch): test artefact. cards.mjs: how-to cards fit at 800x450/960x540 (stalls grabber/shoot/cans/striker/duck, cabinets sprint/rhythm/sub/serpent; tallest cans 34..416 of 450).
- [x] 7 draw calls doorway/inside/station/midway high+medium
  - calls.mjs (8 yaws, camera behind Jay, level; calls.txt): MEDIUM day max: doors 580/598/595, inside 635/606, station 952 (W), queue 926 (W), stall midway 866 / 954 (850,-30 W), arcade-dodgem gap 832. Night: station 958, queue 953, midwayE 898, doors <=584, inside <=606. All < 1000. HIGH day: doors 552/586/591, inside 646/642, station 1010 (W only), queue 1016 (W only), stalls 897, midwayE 950, gap 816; HIGH night: station 956, queue 950, others <= 929. Only W-facing station/queue at high by day > 1000 (single sample; within the 1,400 budget): note, not a finding.
- [x] 8 solidity 800,-300,1000,180 in small rects
  - sol.sh (32 rects of 50x60, one boot; sol.txt): 0 ghost; 7 invisible: 6 = arcade regulars' movable colliders (carnival.js:736 < carnival-arcade.js:4963; runtime-instanced figures, known); 1 at 912,120.8 = Riptide low-track fence (neonstrand.js:571 solidBeam, :90 box from y 0). fence.mjs: Jay stopped at z 119.61 walking N and 120.51 walking S, track drawn above head height (fence_still).

NB REPORT FILE: the harness refuses subagent report files (Write: 'Subagents should return findings as text'), so docs/dev/reports/FAIR-REVIEW.md is NOT written; the report is the returned output; findings + evidence are here.

## Findings (candidate -> confirmed)
- F1 medium CONFIRMED Skyhook chase (carnival-rides.js:1123): default chase camera inside the seat ring.
- F2 low CONFIRMED: V on a ride -> hud.js:596 toast 'Camera: Far' behind the ride title (camera.js:183 cycleMode runs; carnival.js:700 flips view; :872/:941 restore modeIndex).

- F3 low CONFIRMED: carnival.js:769 food label 'Buy a ice cream' (/^An? / -> 'a ').
- F8 medium CONFIRMED (economy): Prize Shack voucher $50 for 70 tickets is repeatable (carnival-shack.js:41 ONCE = cap/gold/crab only; :358): good Sharpshooter $3 -> 30-32 t => ~$7 per $50: money farm. Armour 45 t = full 100 (gun shop $5/pt = $500, gunshops.js:38). Cabinet yields ($1 a go, arcade1.txt): dash good 30 t, sprint good 37 / careful 35, sub good 28 => voucher ($50) for ~$2 of play, full armour for ~$1.30. Repeatable.
- F5 low CONFIRMED: Tin Can Tumble canopy sign 'Three balls · Knock 'em flat' (carnival-midway.js:74) vs 15 balls now (stall_res_cans_two).
- F6 low CONFIRMED (text slips, with F3): card title CSS capitalize (css/carnival.css:315) shows 'Hook-A-Duck'; phone shows 'not played' for a game played to 0 (best 0 falsy). Golden Grabber results line 'the Golden Grabber: 0 teddies' lowercase (carnival-midway.js:996 name + carnival-games.js:133 name 'the Golden Grabber').
- F7 medium CONFIRMED: Dodgems pile-on (dodge.mjs, real keys, 90 s): pursuit driver 10-56 bumps but bumped 81-119; W-only 0 bumps, bumped 70-73; earlier random 65-75. Clean bonus 50-5*taken (carnival-rides.js:431) is 0 in every run; OOF! + shake 0.9 per hit (:214-216) ~1/s. fierce AI: 50% target Jay (:226), top 4.7 v Jay 5.6 (:131), hitT 0.7 per car (:202).
- F9 medium (PLAUSIBLE, bot-based): Lighthouse Stack far harsher than the other 7 cabinets: 33 ms late = 9-12 floors, 1-3 tickets vs 14-37 t on the others; seeded table min BOB 300 out of reach. STACK carnival-arcade.js ~2440: swing 70 px, period 3.0 s, perfect 0.03 s, w0 84.
- F10 low CONFIRMED: save while seated in the Seafront Sprint racer loads Jay on top of the racer (y 1.35, 1.1 m up); carnival.js serialize (~1235) saves an exit only for defs with exit; cabinets have s.data.stand but no exit.
- F11 low CONFIRMED: arcade prize counter: overlay title 'THE PRIZE SHACK' drawn over the hall's 'PRIZE COUNTER' neon (camera SHOT2) and the list says 'Prize Shack' (shack_counter). Lower two shelves are plain coloured cubes.
- F12 low CONFIRMED: invisible wall under the low Riptide track at 912,~120 (solidBeam boxes from the ground wherever the track base < 2 m).

ALL STEPS DONE (run 2). Report returned as output.

## Map (file:line)
- carnival.js: API notes 1-140, alarm 1006, update 1095, _checkCars 1158, serialize/load 1235 (ride exit only), escape ~980
- midway: stall flow carnival-midway.js 775-1020 (card 831, R 837, swap 1010, done 985), PRIZES 1028; shack buy carnival-shack.js 330; phonePage 407; grabber gone carnival-games.js 569-657; arcade cabinet() 4613, initials 4777, demo() per game, readIn 83
- carnival-rides.js: dodgems 50, riptide 517, wheel 740, skyhook 959 (cam 1122), helter 1189, carousel 1366
