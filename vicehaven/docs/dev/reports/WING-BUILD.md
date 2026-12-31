# WING-BUILD: the wingsuit glides further (about 3.2 to 1)

Danny: "mak it so yougo a bit further with wingsuit". The hands-off glide went from 2.5:1 to 3.2:1 at the
same 180 km/h cruise, so the same height carries him about 25-30% further. The dive and the flare feel the same.

## Before and after (measured in the game: src index.html, real keys through Playwright)

| Flight | Before (2.5:1) | After (3.2:1) | Change |
|---|---|---|---|
| Vicehaven Tower roof lift (243 m), run off, Q, hands off: distance to impact | 466 m in 14.2 s | 606 m in 17.3 s | +30% |
| Northgate One roof lift (235 m), the same | 467 m in 14.1 s | 583 m in 16.6 s | +25% |
| Cloudbreak ride up (947 m over Paloma Field), Q at 906 m, hands off: distance to the sea | 2,247 m in 51.4 s | 2,866 m in 63.4 s | +28% |
| Hands-off steady glide: ratio, speed, sink | 2.50, 177 km/h, 18.3 m/s | 3.20, 177 km/h, 14.7 m/s | sink -20% |
| W held 10 s from cruise: top speed, sink, path | 214 km/h, 34.6 m/s, -35.5° | 212 km/h, 34.3 m/s, -35.5° | same |
| S flare from that dive: height gained, climb rate, climbing for, speed after | 9.4 m, 16.5 m/s, 1.8 s, 161 km/h | 13.0 m, 16.7 m/s, 2.2 s, 162 km/h | a little more |
| S held (slow flight): speed, sink, path | 157 km/h, 12.2 m/s, -16.3° (3.45:1) | 156 km/h, 9.6 m/s, -12.8° (4.4:1) | +27% |
| Space out of the wingsuit | canopy opens, wings fold, lands | the same | same |

Off a roof he never reaches full cruise (he starts slow), hence the 159 km/h average there. From a tower the overall figure,
the run-off fall included, went from 2.0 to 2.5 m forward per metre down.

## What changed

- `js/wingsuit.js`: `WS.ratio` 2.5 → 3.2 (gNeutral -21.8° → -17.4°, kDrag derived, about 20% lower). On its own that would
  have let a full dive run on to about 250 km/h and the flare zoom far higher, so a new `WS.vDive` (62 m/s) gives the drag in a
  full dive (`WS.kDive`, the old drag almost exactly). The drag blends from kDrag at the best glide to kDive at the full-dive path
  (the steeper he goes than his best glide, the less cleanly the suit flies). gDive, gFlare, vSlow, vStall, vFlare, the turn and
  the crash numbers are unchanged: measured, the dive tops out where it did, the flare climbs 13 m instead of 9 (not absurd), and
  the stall (below 40 m/s) works as before.
- `js/data/sky-courses.js`: `GLIDE` 2.25 → 2.88, kept at 0.9 of the best glide as the courses were laid out. See below.
- `js/challenges.js` and `js/skysports.js` `SkyCourses.ghostFits`: a saved ghost from before the rings were lowered (its first frame
  more than 12 m off the course's start) is not flown, and the next run is saved as the ghost (the best time and medal stay).
- Text: the shop card ("a glide of about 3.2 to 1 at 180 km/h"), the wingsuit.js header and WS comments, the sky-courses
  comments, the roof-lift probe comment in skysports.js, README (the glide added to "Up in the air"), docs/dev/WILD.md, and a
  new What's new line in js/ui.js ("Longer wingsuit glides").
- `tools/sky-test.mjs`: the glide check is now 2.95-3.45; new checks for the numbers (glide 3.1-3.3, cruise about 180 km/h,
  sink 14-16 m/s, full dive 210-230 km/h), a hands-off glide from 500 m (3.0-3.4 m per metre down, at least 1.2 times the old
  2.5), and the old-ghost handling.

## The courses

All six were flown by sky-test's autopilot (W/A/S/D only) and four to six by a crude keyboard pilot of mine on real keys
(A/D at the ring; W only while his path would pass more than 2 m over it, S more than 4 m under).

With the rings left as they were (laid out at 2.25:1 for a 2.5:1 suit), the flatter glide made the courses worse to fly: the keyboard
pilot had to hold W 40-47% of the time (15-24% before) and missed rings on three of four courses (Needle 2, Lighthouse 1,
Bridge 1; all gold with no misses before). The autopilot got 0.5-1.0 s faster, so gold got easier. So the rings were broken
for a keyboard player. I set `GLIDE` to 2.88 so the rings are as much steeper than the suit's glide as they were. The last ring
of each course, the explicit dive rings (Bridge and Observatory at 2, Lighthouse at 1.6) and every ring's x/z stay as they were.
The rings are lower: the starts by 58-113 m, the middle rings by tens of metres, the last two by a few metres. A ray-down scan along
every leg still finds at least 29 m of room under the line everywhere (Needle, over a building near 19, -245).

| Course | Autopilot before | Autopilot after | Gold | Keyboard pilot after (before) |
|---|---|---|---|---|
| Northgate Needle | 25.88 | 25.50 | 27 | gold, 0 misses, W 10% (gold, 0, 15%) |
| Grand Avenue Canyon | 22.43 | 22.07 | 23 | gold, 0 misses (gold, 0) |
| Paloma Bridge Run | 15.52 | 15.33 | 17 | gold, 0 misses (gold, 0) |
| Turbine Alley | 22.82 | 22.48 | 24 | gold, 0 misses |
| Observatory Hill | 18.13 | 17.90 | 19 | gold, 0 misses (gold, 0) |
| Lighthouse Line | 16.88 | 16.70 | 18 | silver, 1 miss (gold once, then silver with 1 miss on a rerun) |

Medal times are unchanged: the autopilot flies within 0.4 s of the times they were set from. The keyboard pilot misses the
Lighthouse Line's 1.6 dive ring with the old wingsuit too (closest 8.4 m, ring radius 8). Now it is 13.2 m, because the dive
starts from a flatter path. Easing that ring to 1.7 only made it 12 m, so I left it at 1.6. A player who starts the dive just
before ring 6 makes it, as the autopilot does every time.

## Online

Nothing on the wire changes: `packWire` carries the path angle in eighths of 1.35 rad and the bank, and the new path angles
(-17° cruise, -35.5° dive, +18° flare) are all within that range. The puppets pose from the path and bank only. No new message types and no
mode changes. sky-test's online check passes (another player's wingsuit posed and winged, an older game sees a freefall).

## Tests

- src: sky-test 63/63, lift-test 29/29, smoke all passed (795 draw calls), save-test all passed.
- dist (rebundled with `--server wss://vicehaven-online.bigdgames.workers.dev`): smoke all passed, save-test all passed,
  sky-test 63/63, lift-test 29/29.
- Screenshots looked at: the shop card with the new wording, the glide off Vicehaven Tower 6 s and 12 s after the spread
  (117 m up over Downtown at 146 km/h, then 58 m over Old Market at 162 km/h, 425 m out from the roof).

## Left rough

- Held S still gives a flatter, slower glide than hands off (4.4:1 at 156 km/h now, 3.45:1 before), so "best glide" means the
  hands-off glide. That was already true before this change, and it scales by the same 27%.
- A wingsuit still can't be landed without the canopy except slowly after a flare, as before. Into the ground at cruise he is knocked down.
- Default pose path angles of -0.38 rad (the old cruise path) in mp-puppets.js (wings folding) and the ghost's fallback in
  skysports.js are cosmetic and left alone.
