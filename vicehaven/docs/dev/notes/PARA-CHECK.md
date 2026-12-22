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
  Run stopped (usage limit). t2 had FINISHED (t2.log 12:57, 0 errors): 
  * S6 CONFIRMED B: blastDamage beside him in freefall at 384 m and under canopy at 328 m -> state 'knocked', canopy gone
    in one frame, falls ~10 s capped at 40 m/s, lands hp 93 -> 100: no fall damage from 330-384 m, no way to reopen.
  * S5 wanted + hit: jump cine is jumpShort and glides out at once on the hit; opening cine also skips on a hit. OK.
  * S9 cutscene: held mid-air (vy 0) freefall and canopy (known, PARA-BUILD left).
  * S8 roof edge was INVALID (canopy still open from S7, so Space SHUT it): redo in t6.
- (Dec 22 13:58, resumed) chain3.sh started: t3 sparrow -> t4 MP (+online films oj/oo, online spam) -> t6 (roof edge walk-off and
  beside-wall open with per-frame cam/canopy-in-wall; Short/Off/slowmo-off films from Skylark) -> t5 d20 -> t3 skylark. Logs t*.log.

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
- 13:59 t3 sparrow (High): JUMP first frame 98 ms with 1 NEW shader program (aboard 18-31 ms, next frames 20-44); OPEN first
  frame 15 ms, 0 new programs. Draw calls: jump door 646-681, wide 241-294, sweep 288-678; freefall 740-752; open 120-129 (!
  the boots shot sees almost nothing: sky); canopy 740-745. t6 now begins with probe P (which program is new at the jump).
- 14:05 LOOKED at t3 sparrow films (sheets scratch sheet-sp-j1/j2/o1/o2/jx/o68.jpg):
  * F-SWEEP: jump set 0 sweep shot (j15-j18, cine jump:sweep, ts 0.3) puts the camera INSIDE/against Jay: frames filled by his
    box limbs and pack (j15 arm+pack, j16 between his legs looking up at the pack, j18 his feet huge). t6 probe C measures it.
  * F-OCCLUDE: opening 'lines' shot o06-o08: the abandoned Sparrow (falling with him) sits between the camera and Jay; his lines
    pass behind its cabin/rotor; Jay hidden for ~0.45 s. Boots shot o00-o05 is dominated by the heli's belly too.
  * Door shot j00-j06 good (push off, arms forward). Wide j07-j12: heli hovering, Jay by the tail boom (reads as touching it).
    Opening: cells ripple good (o10-o13), high shot o14-o18 lovely, out glide smooth.
- 14:08 t4 MP done (0 errors both pages). Online jump ~2.1 s, open ~2 s, ts 1, hold false: OK. LOOKED (sheet-mp-oj/oo.jpg):
  * F-HELI-THROUGH: the abandoned Sparrow falls THROUGH his opening canopy and lines (oo06-oo10; SP o06-o08 the same): no
    collision, framed by the lines shot.
  * Online stun under canopy at 222 m: B sees mode 3 at once (canopy gone), A lands hp 100 (B confirmed online).
  * Online spam: B's puppet stream 0.46 -> 0 on each re-open (the pop A online too); A chains openAgain cine each re-open.
- 14:10 t6 running. P (medium): no new program at the jump; but drawn frames f12-14 of jump:door 60/97/168 ms (swiftshader).
  R edge found: roof 234.5 m at (-65,-460) east edge d 28.75 (x -36.25), 9.85 m below. Walk-off + Space: canopy middle/tips
  inside the building 15 frames (boots shot, streaming); 'beside' (1.8 m out, opened level with the roof): 124/240 frames.
  chain4.sh queued: t7 (High) names the program built at the jump + script-only frame times of both cinematics.
- 14:15 t6 LOOKED (sheet-roof/short/noslow/off.jpg): F-WALL confirmed: opened 1.8 m off the 234 m tower's face, the canopy
  runs into the building (beside-after: right half inside the facade), 124/240 frames; walk-off+Space 15 frames. Camera never
  inside a wall (0/480). Short (wide + lines), Off (none), Full w/o slow-mo (3+3 shots at speed 1): all play/end as set.
  Night noslow wide shot: Jay a speck (known). t5 crashed (pretend run lacked crew/actors): fixed, rerun queued (chain5).
- 14:25 t3 skylark (set 1, High) done, 0 errors. JUMP first frame 263 ms with 2 NEW programs (sparrow: 98 ms, 1). Door-shot
  frames 22-25: 47/46/50/152 ms (sparrow t6: f12-14 60/97/168) -> t7 (running) names the programs + script-only timings + C
  (camera-to-body distance per frame, all 3 sets). Skylark film LOOKED (sheet-sk-j/o.jpg): door good; wide: Jay drawn over the
  distant plane (both small, overlapping); sweep J15 close-up 1.47 m (ok); opening all good. Draw calls: shots 115-766 vs
  freefall 695-752: no extra cost.
- 14:22 t7 done. FIRST jump of a session (High, sparrow, aboard 40 frames drawn first): frame 0 284 ms with 2 new
  programs, then f20-22 77/67/183 ms (no new programs). 2nd/3rd jumps: f0 25/14 ms, no spikes -> first-time render cost.
  Script-only from the bail: max 7.4 ms (no script hitch). Opening: drawn first frames 8-15 ms, no new programs.
  C (camera to nearest rig joint, per frame): sparrow sweep 0.33 / 0.22 / 0.42 m (sets 0/1/2; 11/22/11 frames under 0.6 m),
  set 1 sweep:out 0.46 m; skylark set 0 0.82 m; openings >= 2.1 m. => F-SWEEP confirmed for every helicopter set.
  t8 queued (chain6, after t5): names the 2 programs (identity diff, full cacheKey) + textures/geometries per frame.
- 14:27 t5 (d20 pretend job, Sparrow 150 m over paloma_observatory, off 0/40/58 m): controls back 2.8 s (agl 129-136),
  auto-opener at 4.7 s / agl 68-69 (Hob's 3 s are eaten by the slow-mo jump), openShort cine. off 0: landed ON the dome top
  y 12.4 (place y 7.4: goto's 3.5 m height check NOT met; he must step down to the roof). off 40/58: landed on the plaza
  (y 0.1) 14.8/32.8 m away, not met (crude camera-yaw steering). Pictures sheet-t5.jpg. No errors.
- 14:35 t8/t9: the jump's first-frame cost (227-285 ms) = world content first seen by the door shot in my instant-320-m
  setup: 1 program for "terminal carousels" (airport, DoubleSide MeshStandardMaterial) + 10 textures + 242 geometries; then
  frames 1/5 ~190 ms (nothing new; swiftshader). Not PARA's (parachute shaders warm; later jumps 14-25 ms). DROPPED as a finding.
  F-SWEEP cause (likely): skycine.js:665-668 k = min(_pull, _airPull) lerps the shot toward J when the abandoned heli is near
  (helicopters only: the plane flies off; skylark min 0.82 m).
- Writing the report now (docs/dev/reports/PARA-CHECK.md).
- 14:36 DONE: report written to docs/dev/reports/PARA-CHECK.md (10 findings). No browser left running by me.
