# MP-FIX-3 notes

Fixing MP-CHECK-3 findings (report docs/dev/reports/MP-CHECK-3.md).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/MP-FIX-3/

## Status
- [ ] 1 car occupant: no credit / no blast
- [ ] 2 spawn protection after rocket/grenade
- [ ] 3 run-over sign (vehicles.js:565)
- [ ] 4 officers on foot not networked
- [ ] 5 shop re-rob / bag key collision / payout

## Step 1 (done): all five verified in code (real). Plan:
1. mp-world.js 'hi' on our own car (obj === player.vehicle, we drive) → combat.carHit(from, weapon) sets lastAttacker;
   remoteBlast in a car → credit if car within radius; frame(): ram by a driven puppet car (v.lastHitBy puppet, health drop) → credit.
   (No body damage in a car from blasts: same as single player, combat.js blastDamage skips p.inVehicle; the car takes it, wreck → onExplode knock(1000).)
2. mp-session.js _watchThrown (our new projectile/throwable) and _onExplosion (ours) → combat.endProtection(). No combat.js edit.
3. vehicles.js:565 toward = +(v·n) (n points car→player).
4. mp-world.js wrap police.deployOfficers inCtx('player') (covers police.js:117 PursuitDriver and crowd.js:415).
5. client bag ids unique per player (id*4096+n, safe +2048), server refuses to overwrite a bag key; server 'shut' (refill time per shop,
   LIMITS.refillS 480 = stores.js REFILL) set at hold-up end if a bag was announced or clerk killed; 'E' in welcome hu; 'lock' while shut → 'shut' reply.
   Payout: re-test after the collision fix.
## Step 2 (done): code changes made (node --check ok)
- mp-combat.js: carHit(from, weapon); remoteBlast in a car credits the sender; frame() ram credit (_v/_vhp, lastHitBy puppet, crash, <12 m).
- mp-world.js: 'hi' on our driven car → combat.carHit; wrap police.deployOfficers inCtx('player').
- mp-session.js: endProtection in _watchThrown (our projectile) and _onExplosion (ours).
- vehicles.js:565 sign fixed.
- mp-holdup.js: _bagId (id*4096 + n, safe +2048, isSafe), _shut (stores.until), 'shut' op, 'E' welcome, end why 2 = hero.
- server: room.mjs shut map / L.robbed / _endHoldup(…, now) / lock refused with shut / bag key no overwrite / far-claim strike only > 24 m;
  ownerEvent 'hi' on a driven car records hitBy (ko credit beyond 150 m). protocol.mjs LIMITS.refillS 480.
- server/test.mjs check 14: 2 new asserts; `node test.mjs --only 14` 19/19.
## Next: browser re-tests (copy of MP-CHECK-3 harness in scratch MP-FIX-3), then mp-test, wrangler, smoke, save-test.
## Step 3 (done): browser re-tests (scratch MP-FIX-3/, harness copied from MP-CHECK-3)
- s1b: rifle wreck of B's car → "Ava took out Bea (Mantis AC-7)" on both; 2 rockets → car 704→386, lastAttacker blast (no wreck: same as SP).
- s4 (first run, sign only): 2/3 knocks; run 2 missed (puppet car sank >half into B in one step → sideways push). Added centre-line
  term: toward = max(v·n, v·d̂). Then credit missing: player.js knock() ran before 'player:hitByCar' → died before lastAttacker.
  player.js now emits {v, speed, damage} BEFORE knock; mp-combat _hitByCar sets e.damage = 0 when protected (removed _hp/_ap restore).
  s4 rerun: 3/3 "Ava took out Bea (a car)" on both pages.
- Ram credit: _rammed(v) in frame() and in onDied (car wrecked inside one step).
- s3b: protected A grenade / rocket → A prot false right after firing, flag 256 gone on B. Protected B run over: knocked, no health lost.
- s8: officers have nids, B sees all 3 at the same spots (±2 m), 62 'sh' from A's officers on B; s8-B.png shows the officer.
## Next: s6 hold-up re-test, SP s5, mp-test, wrangler, smoke, save-test.
## Step 4: finding 5 payout cause found (s6 rerun after the key fix: till shut for B OK, but A on its bag not paid)
- holdup.js _end removes the robber's counter bag ("the clerk takes it back", SP) but the server kept it → others could still
  grab it while the robber's own screen had none. And holdup.js _updateDrops removes any drop > PROPS_FAR (80 m) away, so a
  player who went far and came back saw no bag (server still had it). That is what the reviewer's teleports hit.
- Fixed: holdup.js _end → mh.withdraw(d.mpKey) (+ safe key) → 'hu unbag' → server deletes (owner only) → 'took' 0 to all.
  mp-holdup frame(): every 15 frames re-adds a put-away bag within 70 m (BAG_REDRAW).
  Server: shop shut only when money really left (a bag claimed: L.robbed at claim, or _shutShop at once if no lock), or why 1/2.
- server test 14: + unbag assert; --only 14: 19/19.
- s6b.mjs written (walk onto bag after going 110 m away; shut; walk-out withdraw). Running.
- s6b (TP=1) PASS: B 110 m away → B's copy put away; back → redrawn; B claims A's bag → B paid (+370 hold-up), gone on A;
  shop shut on both (until-playTime 477), B: "The till's empty"; A walks out leaving a bag → gone on both, till still full.
  (Without TP the walking variant was flaky: A's hold-up ended when the clerk walked off A's aim; not a game fault.)
## Step 5: mp-test: added checks 31 (shut on both), 32 (protected rocket ends protection), 33 (run-over credit), 34 (officers networked).
## Next: run mp-test full, server test local + wrangler, SP s5, smoke, save-test, validate-story/dry-run (holdup.js touched? not places).
- mp-test --only 1,2,3,27-34: 32/32 (new 31 shut, 32 protection, 33 run-over, 34 officers all PASS).
- SP s5: resolvePlayer car +z at Jay → hitBy 20, away → null; real SP car at 20 m/s knocks Jay (100→57, knocked). (needed g.player.frozen=false: new game intro.)
- Tidy: mp-session _onExplosion ends protection only for our own blasts (source 'player' or driver 'player': PLAYER_SOURCE),
  not a street car of ours going up. endProtection doc comment reflowed.
- Full mp-test running (started before that tidy edit).
- Full mp-test: 89/91. FAIL 30 runA null (timing: B saw the lock before A's next frame started the hold-up; later checks
  show it ran: posed 'till', bag landed) → test now polls ≤1 s for A's hold-up. FAIL 14 CPU +1.89 ms (busy machine, 9.47→11.36)
  → rerunning --only 1,2,3,14,30,31.
- --only 1,2,3,14,30,31: 22/22 (30 fixed). --only 1,2,3,12,14: 21/22, CPU +1.88 ms (7.74→9.62). The SAME check on an untouched
  HEAD worktree: +2.35 ms (7.34→9.69) → pre-existing / this machine today, not from these fixes. Worktree removed.
## Next: server test full local + wrangler dev; smoke; save-test; validate-story/dry-run; final stage-3 mp-test subset; report.
- server test local full 71/71; wrangler dev --quick 67/67. mp-test stage-3 subset vs wrangler running.
- mp-test vs wrangler dev, stage-3 subset: first 31/32 (33: A knocked out on the way: leftover hold-up heat from 31 → police
  wrecked A's car; 33 now resets police/health first and logs A's state); rerun 32/32. wrangler stopped.
## Next: smoke, save-test, validate-story, dry-run --dlc, final local stage-3 subset (after the last mp-session tidy), report.
- smoke 73/73 (795 calls); validate-story 0 problems; dry-run --dlc 51/51; save-test all passed.
## DONE: report at docs/dev/reports/MP-FIX-3.md
