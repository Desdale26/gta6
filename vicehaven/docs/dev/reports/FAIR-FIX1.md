FAIR-FIX1 report (Wonder Wharf items 1-6 of docs/dev/FAIR.md)

Session 1 did items 1 and 2 and coded 3, 5 and 6; the lead committed that in 63a5dfb. This session I tested 3, 5 and 6 with real key presses and fixed what the tests turned up, then did item 4 and the final checks. E is T.press('interact'). Esc is the pointer-lock loss, which is what Edge does on Esc. B is crouch. I looked at every screenshot named here. Scripts and shots are in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FAIR-FIX1/. Notes: docs/dev/notes/FAIR-FIX1.md.

1. Arcade Row reads full from the door: done (session 1), still right
   - What changed:
     - carnival-arcade.js: a partition and the prize counter (with its lit sign) close off the back half.
     - Islands back to back in the middle, the Seafront Sprint racer and the Crabby kiddie ride either side of the middle door.
     - Rope pen, post signs, benches, and 12 regulars with colliders (players, watchers, browsers).
     - world.js: occluders (_hidden) skip the chunks behind or around the closed hall.
   - Checked: all 8 cabinets show their prompt when walked up to, and E starts them. The counter swaps tickets. Crabby rides and Esc gets off. solidity 857,76,871,116: 0 ghost.
   - v6 now (medium): doors 499-546 draw calls (were 1004-1042). Cabinet share 1.8-3.2% (was 1.1-1.3%). Inside 562-629. Shot v6_doorM looked at.

2. Tin Can Tumble and stall spreads: done (session 1)
   - Tin Can Tumble is now 5 pyramids: weighted tins, wind, 10-tin pyramids, a 15-ball budget.
   - Before, good and careful players always got 270. Now good 400-490, careful 360-480, novice 220-340, random 30-130.
   - Shoot, hoopla, striker and duck retuned: none tops out or has no floor any more (bots/*_after*.txt).

3. Hints: verified, with 2 more fixes
   - Test: hints2.mjs walks up, presses E, picks one player with E and waits out the countdown. Then it resizes through 9 windows, 800x450 to 1920x1080: rides, stalls, cabinets.
   - Result: every hint is one line and nothing is clipped. At 800x450 the cabinet screen starts 21 px below the hint.
   - Fixed: on narrow windows the Rep badge sat under the attraction's name. At 800-1024 wide the radar covered the cabinet screen's left edge, and on low windows it covered the scores.
   - Now (css/carnival.css:510-524): the badge, and the radar with the place/health panel, step aside during an attraction (radar only on windows up to 640 px high or while a screen is up). The hint font went up a little (:79, :622).

4. Draw calls: improved, mostly under 1,000; peaks still over
   - Where the cost is: the fair's own share at the station and queue is small. Facing west the view crosses the whole city: about 95 chunks, about 600 draw calls. Then traffic (7 meshes plus 7 shadows a car, 4 of them wheels), and Jay's model (34 meshes plus 34 shadows).
   - world.js:
     - Road markings, decals and shop interiors are hidden more than 400 m from their chunk (MINOR_FAR).
     - A sign's painted face is hidden beyond 200 × its size (about 3 px at 720p).
     - world.farDraw(obj, far, size) takes small stand-alone things off the camera layer when far away, without touching their own visible flag. It covers place signs, for-sale boards, stunt ramps and lanterns.
   - compare.mjs drew the same frame both ways, by day and by night (queue, a downtown avenue, the bridge skyline): no difference I could see.
   - Results, worst direction (west, medium):

     | View | Before (worst) | Now, mean of 8 over time | Now, max |
     |---|---|---|---|
     | Station | 1,132 | 977 | 1,028 |
     | Queue | 1,162 | 989 | 1,043 |
     | Midway | 1,010 | 738 | 882 |
     | Doors / inside | | | 558-647 |

   - The peaks over 1,000 come with heavy traffic.
   - Tried and dropped: hiding low chunks past 98% haze saves 77-95 more. But at night a few distant lights vanish, and in the 9 am airport-road view about 20,000 px of the horizon change by more than 2%.

5. Moving parts solid: verified, with a fix
   - Found: district systems are made after the fair. So the horse boxes followed only while Jay was within 200 m, and the audit found 11 ghost horses.
   - Fix: WharfLife now moves the boxes every time it places the horses (neonstrand.js:1246-1248, :1360; carnival-rides.js solid() :1399).
   - Checks:
     - play5.mjs walks Jay with W into 5 parked dodgems (front, side, back pole, corner) and 6 horses (3 stopped, 3 turning). He never got inside one; he stops 0.22-0.68 m off.
     - solidity, all 0 ghost and 0 invisible: carousel 924,-31,946,-9 (was 11 ghost), dodgems 830,126,872,162, helter 944,-46,970,-20.

6. Ride rough edges: verified, with 2 bugs found and fixed
   - Helter-skelter Esc did nothing: the object had two escape() keys and the old no-op one won. Removed it.
     - Esc before he pushes off: money back, a toast, and he stays on the platform.
     - Esc or B on the slide: "No stopping halfway…", and he reaches the bottom in 10.8 s.
     - The hint changes once he pushes off (:1297).
   - Skyhook:
     - Esc in the queue: money back.
     - Esc before the climb: "Bar up. Off you get.", money back, off in 1.7 s.
     - Esc on the climb: "The operator brings the seats back down for you.", down in 7 s.
   - Dodgems:
     - Before, a car stopped against the rail put Jay on top of the rail (y 0.95). Now beside() (:456) picks the clear side on the floor.
     - He turns to face the gap (:437), the card stays up, and he walks out himself in 4-7 s.
     - The fair's rounds start again once he's off.
   - Shots looked at: curved chute (p6_helter_chute, _slide_chase), riders astride (p6_carousel_riders, _ride).

Final checks
- node --check passes on every file I touched.
- Smoke: 73/73, "all checks passed", 953 draw calls.
- save-test: all passed.
- validate-story: 0 problems (the old m29 book_van warning).
- dry-run --dlc: 49/51 with the machine at load 8-11.
  - d27 passed when run alone.
  - d03_double_feature (step 33, survive, at the drive-in) is a wall-clock HANG. It hangs the same way on HEAD without this session's changes, and on 09f2695 from before any fair fix. Load, not mine.

Left / rough
- Queue and station facing west still go over 1,000 at peaks.
- Further levers, all in other builders' files:
  - car wheels: 4 meshes that also cast shadows, about 40-50 calls here;
  - Jay's 34-mesh model;
  - motorbikes: 7-15 meshes each.

Edits outside my own files
- world.js: MINOR_FAR, sign culling, farDraw.
- One line each in places.js:577, properties.js:193 and activities.js:245 and :350.
