# OUTBREAK-FIX notes

Worktree /home/user/gta6-wild/outbreak/vicehaven, branch wild/outbreak. Started at 93c3d3e (after OUTBREAK-CHECK and OUTBREAK-REVIEW).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/OUTBREAK-FIX/

## Findings to verify (14)
C1 high: Hungry freeze at open gate (route target short of gate, piecesAt 1.5 m)
C2 medium: bullets stop at fences/gates (CAMERA flag)
C3 low: Pause > Statistics shows story numbers wiped
C4/R9 low: Arcade achievements in story 100%; credits/README say 81
R1 medium: van/pickup roof untouchable
R2 low: game-over screen not usable with controller
R3 low: G/D-pad left queued during wave cuts next break
R4 low: crate prompt label stale after Play again
R5 low: gate sign/prompt/banner name wrong sector
R6 low: bloater-burst chain credited to Jay
R7 low: per-frame allocation (_crateStep POOL, callKey labelFor)
R8 low: time of day not restored after quit
R10 low: crowd shader ternary may run rot noise in story

## Progress
- Step 1 (code, all 14 addressed, node --check ok; not yet played):
  - C1 outbreak-arena.js route(): gate targets now spread ALONG the gate opening and aim 3 m past the gate line on the far side (was 2.5*lane on both axes, up to 2.5 m short of the line vs piecesAt slack 1.5). Plus a chase watchdog in outbreak.js chase (o.ax/az/stuckT): no 1.5 m progress for 12 s while >4 m from Jay and out of view -> steps to its route target.
  - C2 fence + gate colliders: SOLID|NOFLOOR (no CAMERA): bullets and camera pass the wire.
  - C3 ui.js statsBtn ref; outbreak-ui.js hides it (ob-hide) like saveBtn.
  - C4/R9 achievements.js progress(): cat 'Arcade' left out; ui.js credits count = VH.Achievements.LIST.length. README:898 '81' left to the lead (other teams add achievements too).
  - R1 outbreak.js _inReach(a,d,reach): level (|dy|<1.6) as before, or Jay 1.6..3 m above (car roof, crate) with reach+1.1; a hit from below drags him off (knock, pulled towards it).
  - R2 outbreak-ui.js _padStart/_padStep: D-pad/stick moves between the foot buttons, A presses, B backs out of Arcade; on a pad the initials box isn't focused.
  - R3 _waveStep discards 'lights' during a wave.
  - R4 arena.reset() resets crateItem.label; the shut label now shows the price: CRATE_LABEL 'Airdrop crate (950 pts)'.
  - R5 GATES lose `name`; each sign face names the sector behind it (zoneAt front/back, _signQuad uvBack); arena.gateFar/gateLabels (called from _labels every 0.4 s); blip + banner use ZONE_NAMES[far].
  - R6 _died: a bloater killed by source 'bloater' bursts as 'bloater' (no credit).
  - R7 CRATE_POOL module const; callKey cached per device (cleared onPause); crate roulette models cached (_crateModels) instead of a new pickup() every flick.
  - R8 _end restores _was.hours (setTime, night factor, env map).
  - R10 crowd.js: rot code under #ifdef VH_ROT; CrowdRenderer.setRot(on)/compileRot (arena._compile warms it at Arcade); outbreak start/_end toggle it.
- Next: play-verify script (scratch fix1.mjs), outbreak-test, smoke, save-test, perf, screenshots, report.
