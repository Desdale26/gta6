# MP-FIX notes (two players, one parked car)

Scratch: /tmp/claude-0/s/691957024189/scratchpad/mpfix/ (diag5.mjs = mp-test with a claim logger; repro3.mjs = mp-test
plus check 99, the spot-claim race repro; jackproof.mjs; loop.sh).

## Found
- Failure A (both in the Porter): in check 5 A drives the Torrent along the parking lane z=90.65 and bumps the Porter at
  its kerb spot (-67.4, 90.65); A's mp-world `_spotScan` claims it as street life (tk gen 0). The C for our own street-life
  claim is answered by `MPWorld.onClaim` alone (returns true), so `MPSession._onClaim` never ran and A's `spotGen` stayed
  0 while the server and B were at 1. The Porter is later cleared and refilled; A's tk for the refill (gen 0) is refused
  with `C [spot, 0, A, 0]` (an earlier claim of A's), which `_onClaim` read as a win (owner === us). B's tk gen 1 wins.
  Both in. Trace: d5-4.txt. Pre-existing since stage 2 (c367c86); the boats merge only changed which car is nearest.
- Failure B: B holds a gun, so F at A's (nearly stopped, 1.1 m/s) car is a §8.5 car-jack (jk), not a lift. A's game
  accepts once it has seen B arrive (8 m check on A's interpolated view of B); the test pressed F in the same frame as
  B's teleport, so it usually passed only by lag. Same as check 29 (designed).
- Test flake: "fleet (limo): A in it" — A got back into the bus left on the same spot (d5-2, d5-5).

## Fix
- mp-session.js 'C' routing: spotGen bumped for every spot claim before mp-world sees it.
- mp-session.js `_onClaim`: a refusal naming another nid of ours → claim again at the generation now known.
- mp-session.js `_onClaim`: kerb spot claimed by another player with no copy here → spot held (used) until the
  claimant's puppet stands in it or 8 s (`heldSpots`, `_heldTick`), so no next-generation copy streams in under it.
- mp-world.js `onClaim`: lost street-life claim of a car we already got into → the session's lost-entry path.
- tools/mp-test.mjs check 5: B unarmed and aimed at A's car (carNid) for "B can't take A's car"; kinds loop clears
  the vehicle A just left.

## Status
Done: fix, check 38, report docs/dev/reports/MP-FIX.md with every count; committed (not pushed).
