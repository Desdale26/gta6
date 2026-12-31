# MP-FIX report: two players, one parked car

## What failed, and why
**Failure A — both players in "the same" Porter (check 5, "both press F on one car").** Traced with a claim
logger (scratch `diag5.mjs`, trace `d5-4.txt`):
1. Earlier in check 5, A drives the Torrent west along the parking lane at z = 90.65 and bumps the Porter at its kerb
   spot (-67.4, 90.65). A's `MPWorld._spotScan` (mp-world.js:1575) claims the bumped car as street life: `tk [spot, 0]`.
2. The server answers `C [spot, 0, A, nid]`. For our own street-life claim `MPWorld.onClaim` (mp-world.js:1218)
   handles it alone and returns true, so `MPSession._onClaim`, the only place that moved `spotGen` on, never ran:
   **A's game stays at generation 0 while the server and B are at 1** (mp-session.js:1165–1169 at cf353a5).
3. The Porter is cleared away later and refilled on both games. In the final check both press F: A sends
   `tk [spot, 0]`, the server refuses it with `C [spot, 0, A, 0]` (generation 0 went to A's earlier claim), and
   `_onClaim` read "owner is us" as a win. B's `tk [spot, 1]` really wins. Both drive off in a Porter.

A second, related hole: when B has no copy of the spot when the claim arrives (not streamed in yet), nothing stopped
B's `_streamParked` from streaming a fresh copy of the next generation in under A's car before A's puppet came (scratch
check 98 on the old build: `[L134] [L134,P154]` — a free local copy, then A's puppet on top of it, 4 out of 4).

**Failure B — "B can't take A's car while A is in it".** Not a game bug. B holds a pistol online, so F at A's car is a
§8.5 car-jack (`jk`), not a lift; A's car is crawling (1.1 m/s) and A's spawn protection ended when A got in, so A's
game hands it over as designed (check 29 tests exactly this). The old check pressed F on the same frame as B's
teleport, so it passed only when A's view of B still lagged outside the jack's 8 m reach. With B given 0.6 s to be
seen first, A's game said "Bea took your Torrent SS!" in 2 of 2 runs. The check also aimed at the first puppet in the
map, which was sometimes street life far away, not A's car.

**Regression or pre-existing:** pre-existing since stage 2 (c367c86, `MPWorld.onClaim` unchanged since). The boats
merge only changed which car is nearest to the test's spot. The forced repro (check 38 (a)) fails 5 of 5 on the
pre-boats build (c72b42d bundle) exactly as on HEAD (5 of 5): generations [0, 1] at the race, both players in.

## The fix (client only; no server change, no new message)
- mp-session.js, `C` routing: every spot claim moves `spotGen` on before mp-world sees it.
- mp-session.js `_onClaim`: a refusal naming another nid of ours means our copy is a later generation: claim it again
  at the generation now known (the first claim of that one still wins).
- mp-session.js `_onClaim` + `_heldTick`: a kerb spot claimed by another player with no copy here is held empty
  (`heldSpots`, until their puppet stands in it, at most 8 s).
- mp-world.js `onClaim`: a lost street-life claim on a car we have already got into goes down the session's lost-entry
  path (abort or out, "Someone beat you to it", the copy becomes the winner's puppet).
- tools/mp-test.mjs: check 5's "B can't take" runs with B unarmed and aimed at A's car, after A has seen B: B gets a lift
  at most, A stays at the wheel and owner. The kinds loop clears the vehicle A just left (A got back into the bus beside
  a new limo in 2 of 5 diagnostic runs). New check 38 (only with `--only 38`): the deterministic repro, both halves.

- tools/mp-test.mjs check 25: police reset first, and up to 8 s to find a walker out walking. In both full runs with a
  heat log (fixed and old) a walker A knocked down in 17 died on B's game and its `cr` made A wanted (heat 2), so the
  street round them fled; on the fixed run 25 then found no walker (only two police officers within 70 m), on the old
  run it found one anyway. An unrelated precondition, not the spot claims.

## Tests (server-built bundles; every browser run under the lock)
Old = cf353a5 bundled with the server; fixed = dist/vicehaven.html of this commit.
- Diagnostic `mp-test --only 5` on old (claim logger): 5 runs, failure A once (trace above), the bus/limo flake twice.
- Check 38 (a), the forced repro: old 5/5 fail, pre-boats c72b42d 5/5 fail, fixed 5/5 pass (scratch); committed check
  38 on dist: (a) 3/3 and (b) 3/3 pass; on old: (a) 3/3 and (b) 3/3 fail.
- Check 38 (b) (scratch, 4 runs each): old 4/4 fail, fixed 4/4 pass.
- Failure B: armed B given 0.6 s to be seen, old build: A's game handed the car over in 2/2 ("Bea took your Torrent SS!").
- `mp-test --only 5` on dist: 7 runs in a row, 30/30 each, no failure. (After the fix the final check's nearest car was the
  Mesa at (-47.6, 101.35) in all 7: the Porter's spot stood empty at that moment, its generation 1 on both games, so the
  Porter path itself is covered by check 38.)
- `mp-test --only 36,37` on dist: 20/20.
- Full `mp-test` on dist: run 1 stopped in check 25 (a test exception, the walker gone between finding and using it;
  76/77 to that point); run 2 110/114 (25 twice, 32, 14 CPU on a busy machine); run 3 112/114 (25, 14); run 4 (with a
  heat log) 113/114 (25: A wanted since 17, as above). On old with the same test file: 114/114, and
  113/114 with the heat log (14 CPU). After the check-25 fix, run 5: 111/114 — 35 (the freefall tumble, PARA), 25's
  second half (no traffic car of the owner's near the middle: `cnid 0`) and one in 5: "B's copy became the puppet" saw
  a second car within 6 m on B, a Roadhog (not a puppet, another type and colour: a car passing in the lane, not a copy
  of the Torrent's spot). Not one full run on dist came out clean; none of the failures is the spot claim.
- Gate on dist: smoke 73/73, save-test all passed, boats-test 31/31, boats-play 25/25.

## Left over
- Check 5's "both press F" now usually picks the Mesa, not the Porter: whichever car is nearest; check 38 keeps the
  Porter case.
- Check 32 failed once in run 2 (B not hurt by A's rocket; B had been knocked out just before) and 17/18/23 flaked in
  short stage-2 runs on both builds: not looked into.
