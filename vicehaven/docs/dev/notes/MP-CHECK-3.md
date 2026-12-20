# MP-CHECK-3 notes (play-test stage 3)
- Step 0 (done): read COMMON, MP, MP-TROUBLE report/notes, MP-CHECK-2 report, MULTIPLAYER.md stage 3.
## Next: read mp-combat.js, mp-holdup.js, room.mjs _pv/_ko/_holdup/_bagClaim; then scripts in scratchpad/MP-CHECK-3.
- Step 1 (done): code read. Suspicions to test: projectile/grenade from a spawn-protected player (no combat:ray → protection stays,
  remoteBlast doesn't check attacker); car hits/blasts on a driver give no lastAttacker (mp-combat.js remoteBlast returns if inVehicle;
  puppet onDamage → hi → no credit); `hit` op in room.mjs unchecked.
- Scratch harness: scratchpad/MP-CHECK-3/lib.mjs (setup/join/step/S3), s1.mjs = PvP gaps (driver shot, rocket on car, protected grenade, run-over).
- Step 2 (done, from s1b.log, resumed session): rifle bursts on Bea's car (Bea driving) → car wrecked, Bea "was knocked out" with NO credit
  (kill feed "Bea was knocked out", lastAttacker null) on both pages. 2 rockets on Bea's car: car 704→403, Bea hp 100 (no driver dmg).
  Run-over attempt (s1b part d) inconclusive (A's car stopped z≈142, B unhurt; later "Ava was knocked out" unexplained). s1c (rerun run-over) crashed at setup (browser closed) — rerun.
  s1.mjs (protected grenade) has no log — rerun.
## Next: rerun s1 (protected grenade/rocket) and s1c; then s2 (hold-ups); police per player; bots to 8 + bytes; smoke/save-test.
- Step 3 (done): s3.log — protected A (prot:true, flags 256) hip-fires a rocket: B 100→45.7, A STILL protected after (prot:true, flags 288).
  Cause: endProtection only on combat:ray/combat:melee/vehicle:enter/aiming (mp-combat.js:57-59,97); _throw/_fireProjectile emit no combat:ray (combat.js:1180,1221).
  s4.log — clean run-over on the carriageway (x -96.9, z 105/175/245), A holds W, 22-25 m/s, car on B's screen passes B's centre (minD 0.12-0.36 m):
  3/3 B unhurt, only nudged 1.2 m sideways, no knock, no credit. Suspect vehicles.js:563 `toward = -(v.vel·n)` sign (n points car→player) — check in SP.
  (s1c/s3 run-over runs were confounded: cars on the pavement hit a left-over car; ignore their car-damage numbers.)
## Next: SP check of vehicles.resolvePlayer sign; s2 hold-ups; police per player; bots to 8 + bytes; smoke/save-test.
- Step 4 (done): s5 (SP): vehicles.resolvePlayer car vel +z, Jay in front → hitBy null; vel −z → 20. Sign inverted (pre-existing, vehicles.js:563).
  s2: B shooting A's posed clerk → 'hit' to A, A's clerk killed, hold-up ends on both (works). s6: A robs store_7 (bag store_7|1, $370), leaves;
  B's till still open (stores.until local only, mp-holdup.js has no until/REFILL) → B robs the same shop at once, B's bag key ALSO store_7|1
  (per-client _bagN, mp-holdup.js:156; server room.mjs:1519 overwrites; client _bag :314 ignores dup key).
## Next: police per player (quick), bots to 8 + bytes, smoke/save-test, report.
