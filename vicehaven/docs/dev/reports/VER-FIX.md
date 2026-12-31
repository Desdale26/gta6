# VER-FIX: fixes from the VER-SKY and VER-WATER checks

Checked first on index.html with the checkers' own scripts (copied to scratch), then fixed, rebundled with the server
and tested on dist.

## Fixed

1. **Medium: a wanted player on a lit jetpack could not be hurt** (VER-SKY 1). Reproduced from the source: POL-BUILD's
   "park under a man up high" rule and the 3D firing range both caught a hovering jetpack. Now:
   - `js/police.js` PursuitDriver `above` skips a lit jetpack (`!(p.jet && p.jet.lit)`), so the cars stop and send
     officers out as on the street.
   - The officers' 32 m range is horizontal again under a lit jetpack (`rise = 0`).
   - Roof lifts, BASE jumps and men standing on roofs keep POL-BUILD's rules.

   Rerun of the checker's s6 (index.html, 3 stars, hovering at 21 m): officers out between 15 and 20 s, 74 police shots, dead
   at 30 s. Before the fix it was 0 officers, 0 shots and full health for 40 s.
2. **Low: Continue on a lift's roof did not count the jump as a BASE jump** (VER-SKY 2). `js/skysports.js`:
   - `load()` sets `_fromSave`.
   - On the first frame in play, if he stands on a lift's roof (within 45 m of it and no more than 40 m below it), the
     game sets `_liftAt` and `_lastLift` as the ride would.
   - `reset()` clears the flag.

   Rerun of s5 (index.html, Northgate One, wanted, Save, Quit, Continue): `_lastLift` is `northgate1` after Continue.
   Off the edge, `skySports.base` is `{"northgate1":1}` and the rep is paid.
3. **Low: the canopy BASE jump nearly always got the "straight off the edge" line** (VER-SKY 3). `js/police.js`
   RoofChase.update now waits until the wings spread or the canopy opens. The soonest it speaks is 1 s after the jump,
   and after 3.5 s with neither it gives the plain line. In the s1 rerun (canopy at 2.5 s, Ardent, 3 stars) the radio
   said "Jumper off Ardent Tower, and he's got a chute."
4. **Low: Ardent's radio name** (VER-SKY 4). The LIFTS entry gets `say: 'Ardent Tower'`, and both dispatch calls use
   `L.say || L.name`. The prompt and roof card keep the full name.
5. **Nit: stale comment and language** (VER-SKY 8). The comment at the lift registration now says what is refused
   (a job, short of money, online). The concierge line "I didn't see shit" became "I didn't see a thing", which matches
   the tone of the lift and shop text around it.
6. **Low: "bring a Ardea Swift 22"** (VER-WATER 1). `js/marinas.js` picks a or an from the make.
7. **Low: the Marina Run and Grand Tour notices repeated** (VER-WATER 2). Each ring's on-foot or wrong-boat notice now
   shows at most once every 20 s (`_toldRace`, cleared on reset). The ":stop" prompt is unchanged.
8. **Low: mp-test check 2 on a server-built bundle** (VER-WATER 3). `tools/mp-test.mjs` skips check 2 with a note when
   the file under test is not index.html and has a server address built in. index.html is still checked.

## Rejected

- **What's new lists the newer items under v3.3 while the version is 3.3.0** (both checkers). This is for the lead to
  decide. A bump also changes `VH.VERSION`, which goes to the online server as `build` (mp-session.js:87), along with
  NEWS_KEY and the headings.
- **The police helicopter flies through tall buildings** (VER-SKY 6). This problem predates the merge (PoliceHeli has
  no avoidance at all). Fixing it needs real pathing, which is not a cheap or safe fix here.
- **4-star units park about 35 m from a Crestline garden and never deploy** (VER-SKY 7). This also predates the merge:
  the cars can't reach the garden and only deploy officers within 22 m. It needs on-foot pursuit from far off, which
  is outside this fix.

## Tests (dist, rebundled with --server; the dist matches a fresh bundle of the source byte for byte)

- smoke: 73/73, all checks passed (790 draw calls).
- save-test: all passed.
- boats-test: 31/31.
- boats-play: 25/25.
- sky-test: 63/63.
- lift-test: 43/43.
- para-test: 100/100.
- No page errors in any run.

## Note: mp-test case 5 ("both press F on one car") is timing-sensitive

`mp-test --only 5 --file dist/vicehaven.html` passed 29/30: check 2 was skipped as above, and "both press F on one car"
failed. I re-ran it many times:

| Build under test | Where the file was | Result |
| --- | --- | --- |
| New dist (this fix) | vicehaven/dist/ | failed 5 of 5 |
| New dist (this fix) | scratch folder | passed 2 of 2 |
| Old dist (4e3f11d) | vicehaven/dist/ | passed 2 of 2 |
| Old dist (4e3f11d) | scratch folder | passed 2 of 2 |
| My police.js change only | vicehaven/dist/ | failed |

The only bundled change in that last build is police.js. Its changes (the jetpack, the firing range and the radio
lines) never run in this check.

When it fails, both pages get into a car: B gets a respawned copy of the same street spot (gen 1) while A's copy is
pushed 16 m away. This is the spot-claim race in mp-world.js (onClaim / 'tk'), and it flips on unrelated byte or path
changes. I did not change it. Multiplayer code is outside this fix, but the race is worth a look.

## Files

- vicehaven/js/police.js
- vicehaven/js/skysports.js
- vicehaven/js/marinas.js
- vicehaven/tools/mp-test.mjs
- vicehaven/dist/vicehaven.html
