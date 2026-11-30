FT-FIX report (Sunloop Shuttle fixes from the FT-REVIEW findings)

I picked up from my notes (docs/dev/notes/FT-FIX.md). The five fixes were already in commit fc8874a, untested. I tested all of them with real key presses, and the tests turned up two more problems, which I fixed. Scripts and results: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FT-FIX/ (f1–f5 .mjs/.json, cov4.mjs, shots/). I looked at the screenshots myself.

FINDINGS
1. HIGH, street race not refused → real, fixed (`_why`, js/fasttravel.js:568-570: refused while an encounter is joined).
   - A race was joined next to Civic Plaza and I pressed E at the stop: toast "Not now — you're busy", and the panel stayed shut.
   - A race on offer but not joined still lets the panel open. Joining it while the panel is open closes the panel.
2. MED, Jay could move during the trip → real, fixed (`go`/`_runTrip`/`_endTrip`/`close('trip')`; the fare is now taken at the stop).
   - With W held and F/P/M/T/R/Space/C/Tab/mouse pressed while the screen was black, Jay never moved. He landed exactly on the landing spot: no map, no phone, no car.
   - A pause and resume halfway through the trip doesn't give him his controls back.
   - Death on the way: the trip stops, no fare is taken, Jay stays where he was and respawns normally.
   - Arrest after the stop: the trip ends and the arrest plays out as normal.
   - After landing, W walks him and M opens the map.
3. MED, uneven coverage → real, fixed. The west stop moved from Sunreel to Cinder Road, Cinder Creek (-1000, -670.85). An old save that has 'sunreel' loads as 'cinder' and saves back as 'cinder'.
   - Walking up gives the "Shuttle stop unlocked: Cinder Creek" toast and the prompt from both sides.
   - 8 trips to and from Cinder Creek:
     - Jay lands on the pavement (y 0.15, not on the road) facing the road.
     - The camera is 3.0–3.5 m behind him and inside no collider.
     - Nothing within 5 m, no falling in the next 3.5 s.
     - The fare paid matches the row and the clock moves by the trip minutes.
   - solidity -1010,-678,-990,-662: 0 ghost, 0 invisible.
   - Day, night, along-the-pavement and from-the-road shots all look right. Nothing is left at the old Sunreel spot.
   - 837 draw calls at the landing (medium).
   - Coverage, before → after:

     | | median | 90th pct | max | land > 1 km from a stop |
     |---|---|---|---|---|
     | Whole map | 480 m → 472 m | 912 m → 789 m | 1,646 m → 1,280 m | 7.4% → 2.0% |
     | Gateway Park (worst point) | | | 1,478 m → 788 m | |
     | Haverly Farms (worst point) | | | 1,646 m → 1,280 m | |
     | Fort's far west edge (worst point) | | | 1,029 m → 1,120 m | |
4. LOW, map hidden in small windows → real, fixed (css/fasttravel.css:265-273, plus a redraw when the window is resized).
   - The map shows at 640x400, 700x520, 800x480 and 1024x600 up to 2560x1440, with every stop inside it.
   - Resizing the window while the panel is open redraws the map. Keys and Esc work at every size.
5. LOW, the tip says "press E" → real, fixed (js/fasttravel.js:435-442 reads input.labelFor('interact') each time). It shows "press E", "press Y" with a pad, and "press Q" when Interact is rebound.

FOUND IN TESTING, FIXED (uncommitted, js/fasttravel.js)
- At Cinder Creek with Halcyon picked (which is the default pick there), the two names on the little map ran into each other.
  - `_drawMap` (~809-830) now draws the names after the dots, and puts the lower name under its dot when they would clash.
  - I checked all 56 here/destination pairs at 1280x720 and 640x400: no overlaps and nothing off the map (f4_cinder_halcyon_*.png).
- The streets at the destination were filled to the density of the stop Jay left.
  - Example: Cinder → Civic arrived with 15 of 28 walkers.
  - `_fillStreets` (~965-973) now sets the destination district's crowd level first, with up to 80 tries.
  - At fade-in now: downtown 28/28, Neon Strand 34/34, Cinder Creek 10/10, Redwater 8/8 walkers, and 15–29 cars within 150 m.

TESTS
- node --check js/fasttravel.js: OK.
- validate-story: 0 problems, 1 warning (m29 book_van, not related to the shuttle).
- dry-run --dlc: 47/51 passed with the machine at load 8–11. The 4 that didn't finish timed out on wall-clock time (d22, d25 opt 1, d27, d30 opt 1), and none are near the shuttle. Rerun alone, all 7 runs of those 4 jobs passed ("All clear").
- save-test: all passed.
- Smoke: 73/73 passed, 975 draw calls.

LEFT / ROUGH
- dist/vicehaven.html is out of date (built Nov 29 20:37, before fc8874a). I didn't rebuild it because the bundle would pick up TOWN-A's unfinished gateway.js, lantern.js and index.html changes. The lead should rebuild it once those are ready.
- Not covered: firing a gun during a trip (headless has no pointer lock). Input is switched off for the whole trip, so no shot should fire.

FILES
- This session I edited only js/fasttravel.js and docs/dev/notes/FT-FIX.md, nothing outside my own files. README.md:437 (the stop list) was already in fc8874a.
- The other uncommitted changes in the tree (gateway.js, town-kit.js, lantern.js, index.html, TOWN-A.md) belong to the other agent.

---
(A second run on Nov 30 found everything already done:)

FT-FIX report (VICEHAVEN, Sunloop Shuttle). Notes: /home/user/gta6/vicehaven/docs/dev/notes/FT-FIX.md

Where things stand: the lead's resume note was out of date. My notes show all five fixes and every test were already done in session 2, and the lead committed them as "shuttle fixes tested" (70feaa9). The dist rebuild (09f2695) includes them: the cinder stop, the encounter refusal and the resize handler are all in dist/vicehaven.html. This run found a clean working tree and js/fasttravel.js unchanged since the last tests. node --check passes. Other builders' files changed after my smoke run (gateway.js, lantern.js, town-kit.js, and fleet.js in index.html), so I ran one last play-test on the committed tree (f6.mjs, below). I changed no code this session.

Findings:
1. HIGH, street race not refused: real, fixed. _why() in js/fasttravel.js:568-570 now refuses ("Not now — you're busy.") while g.encounters.cur.engaged. The update loop already closes an open panel when _why turns true, so joining a race while the panel is open closes it. An encounter that is only on offer, not joined, doesn't block the shuttle. Tests f1 and f6: with a race engaged at Civic, E is refused and the panel stays shut. In f1, joining the race with the panel open closed it.
2. MEDIUM, Jay moves during the trip: real, fixed. go() (fasttravel.js:898-904) closes the panel with close('trip'), which leaves input off (:652), and sets player.frozen and frozenControls. Each trip frame sets frozen and input-off again, so a pause and resume can't hand control back (:987-988). The trip stops on death or arrest (:983). _endTrip (:1008-1015) unfreezes Jay, drops any presses made during the trip and turns input back on. The fare is now taken at arrival.
   - f1: real W held, plus F/P/M/T/R/Space/C/Tab and mouse while black: Jay never moved and no map, phone or car opened.
   - f6: W held from Enter, Civic to Old Paloma: landed 0.03 m from the landing spot.
   - f2: death mid-trip cancels the trip with no fare. Arrest after landing runs normally. W and M work after a trip.
3. MEDIUM, coverage: real, fixed. The Sunreel stop is replaced by Cinder Creek at (-1000, -670.85), on the north pavement of Cinder Road (STOPS fasttravel.js:56). The reviewer's (-850, -430) is a junction, so I didn't use it. Old saves map 'sunreel' to 'cinder' (MOVED :77, load :1104). README.md:437 lists the new stop.
   - Coverage, 20 m land grid: before p90 912 m, max 1646 m, 7.4% of land over 1 km from a stop; now p90 789, max 1280, 2.0%.
   - solidity on -1010,-678,-990,-662: 0 ghost, 0 invisible.
   - Day and night shots look right, and the old Sunreel spot is clear.
4. LOW, panel map hidden in small windows: real, fixed. css/fasttravel.css:266-276 shrinks the map instead of hiding it. _drawMap fits the labels and redraws on resize. While testing this I found two labels overlapping at Cinder Creek with Halcyon picked, and fixed it (when two labels would collide, the lower stop's name goes under its dot). f3/f4: every dot is on the map from 640x400 to 2560x1440, and all 56 from/to pairs show no overlap at 1280x720 or 640x400.
5. LOW, the big map's tip says "press E": real, fixed. The tip is now a getter using input.labelFor('interact') (fasttravel.js:438-440). f2 showed E with the keyboard, Y with a pad and Q when rebound.

Extra fix found by testing: _fillStreets topped up walkers to the departure district's density. Cinder to Civic landed with 15 of 28 walkers. It now uses the destination's density, and f5 shows downtown 28/28, Neon Strand 34/34, Cinder 10/10 and Redwater 8/8 at fade-in.

Tests:
- Trips (f2, f6): 8 trips to and from Cinder plus 6 across the network, including both islands and Redwater, all with real keys. Every one:
  - landed exactly on the landing spot, y 0.15, off the road;
  - camera 3.0-3.5 m behind and inside no collider;
  - no car within 5 m and no walker within 1.2 m;
  - fare equal to the row shown ($18-$59), clock moved by the trip minutes plus about 2, trip took 2.05 s.
  - 0 page errors. Two trips showed +$600: that is the Street Rep level-up bonus (shot f6_trip3), not the shuttle.
- Saves: an old save with 'sunreel' loads as cinder and re-saves as cinder. Draw calls: 837 at the Cinder landing (medium).
- Shots f6_trip1-6 checked: Jay on the pavement facing the road, and the board names the right stop.
- validate-story: 0 problems, 1 warning (m29 book_van, not mine). dry-run --dlc: 47/51 on a busy machine; the 4 misses were wall-clock hangs away from the shuttle, and those 4 rerun alone passed 7/7. save-test: all passed. Smoke: 73/73 (975 calls), run on this fasttravel.js before the other builders' landmark and car changes. I did not rerun it because none of my files changed since.

Left: nothing for the shuttle. TOWN-A and CARS changes after my smoke run are theirs to test; none of their new plots is within about 200 m of a stop.

Edits outside my own files: README.md:437 (one line, in session 1).

Files are in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FT-FIX/:
- f1.json to f6.json and cov4.mjs
- screenshots in /tmp/vicehaven-shots/ (f6_trip*.png, f4_cinder_halcyon_*.png)
