# PARA-CHECK notes (reviewer, read-only apart from notes/report/scratch)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/PARA-CHECK/
 (lib.mjs helpers: PLAY/REC real frame loop with render stubbed, BOARD(type,h,speed), DROP(x,z,h), real KeyboardEvents;
  run.sh waits for a browser gap like PARA-CINE's; logs t*.log; shots/ pictures)

## Status
- Step 0: read COMMON.md, PARA.md, PARA-BUILD/PARA-CINE notes+reports. (Dec 22)
- Step 1: code read: player.js 470-720 (_startSky/_openChute/_closeChute/_endSky/_skyStep/_splash/_landOn), 1100-1230
  (_skyVisual/_updateSky/_skyQuiet), skydive.js (SKY 27, Canopy 300, SkyVisual 451 update 496, Streaks, packWire),
  skycine.js 1-400 (PLANS 44, triggers 134/149, tick 244, _press 373), main.js 1672-1674 timeScale, mp-session.js 949,
  mp-puppets.js _skyPose/_canopy, humanoid.js _skyPose 619, combat.js 1039 blastDamage, mp-combat.js 340-352.
- Step 2 (12:44): t1.mjs done (0 page errors). Log scratch t1.log, strip reopen-strip.png.
  * CONFIRMED A (re-open pop): S2 (cine off) spam: 8 pops in 8 s; S2b frame by frame: shut, re-open 0.42 s later:
    f25 vis {p .67, s .35} with the bundle + lines drawn -> f26 {p .01, s 0}: everything gone in one frame, then the
    pilot chute regrows from the pack (shots t1-reopen-24..27). Cause skydive.js SkyVisual.update: open && !_open ->
    deployT = 0 (ignores the half-stowed state); pilot/stream = smoothstep(.., deployT) restart from 0.
  * S1 (cine Full) spamming Space 10/s for 10 s after a 900 m bail: 21 toggles, 11 opens, never inflated; cinematics
    chained: jump:door, open:boots, then openAgain:high/boots alternating every re-open (cut in on every open press),
    timeScale wobbling 0.52-1 the whole time. Each re-open = a cut to a new shot + 0.42 s glide out.
  * S3 open at 23 m doing 52 m/s: dies (hp 0) before the canopy bites (as designed: freefall into the ground kills).
  * S4 shut at 45 m over the bay: belly-flop at about 30 m/s, hp 100 -> 85, swims back (toast). Shut at 8 m: no damage.
- Step 3: chain.sh queued (t2 -> t3 sparrow -> t4 MP -> t5 d20 jump -> t3 skylark), 20 s gaps for TEX-FIX perf runs.

## Suspicions from the code (to prove by play)
- A. Re-open while the canopy is still stowing (0.35-0.6 s after shutting): SkyVisual.update sets deployT=0 → pilot/stream
  snap to 0 in one frame (skydive.js ~510-520) and Canopy hides for a frame: a pop. Spam test.
- B. knock() in the sky (combat.js:1052 blast; mp-combat.js:344 stun / :352 melee online) → _endSky, falls in _knockStep
  capped 40 m/s and lands with NO fall damage (player.js _knockStep has none); canopy vanishes at once.
- C. Aiming/firing in freefall: humanoid aim pose is applied AFTER _skyPose (humanoid.js 365 vs 331) → standing-aim arms
  on a belly-down body? combat.js has no skydive gate.
- D. Auto-opener applies to EVERY mission run (player.js 583), not only Hob's job.
- E. Puppets: bail tumble uses doorSide 0.
- Known (PARA-BUILD left): canopy no collision, photo-mode Hide Jay, cutscene holds him mid-air, no pack on puppets,
  canopy stows on landing.

## Next
- t2: shot at / blast knock in the sky / roof edge / synthetic cutscene / aiming; t3: film sequences High; t4: MP two pages.
