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
- Step 2 (played: scratch fix1.mjs -> fix1b.log, fix2.mjs -> fix2.log; shots2/, shots3/, sheet-*.png):
  - C1 8 gate cases (every gate both ways, 7 lanes -1..1, watchdog held off): all within 3 m of Jay in 28-32 s (walk time). All gates open, natural waves 1-3: 163/139/191 s, stuck watch empty.
  - C2 shambler outside the south fence and behind the shut N gate: killed. Camera may sit outside the wire with Jay's back to it (as at the airfield fence, SOLID only).
  - R1 Porter (roof 2.44) and Mesa (1.89): first hit 3.9/3.8 s, dragged off 4.6/4.5 s, knocked, 48 hp (shot f-r1-pulled-off).
  - R5 sign faces were reversed at first (_signQuad's first face is seen from -normal): swapped; 8 stills (sheet-signs1/2) all name the sector beyond. Prompts/blips/banners right.
  - R2 game-over: D-pad moves Play again <-> Quit, A plays again. Arcade: B backs out, A plays; Play now focused on open.
  - R3 breakT 19.3 after G mid-wave; R4 label 'Airdrop crate (950 pts)' after Play again; R6 self-swell chain 0 credited, Jay's shot 4; R8 hours 17.22 restored; R10 programs 2 -> 3 at Arcade, no new compile at Play, VH_ROT off after quit; C3 Statistics hidden; C4 Achievements total 80, credits '89 achievements'.
  - outbreak-test.mjs: new 'what OUTBREAK-FIX put right' section (7 checks) + hours/rot after quit.
- Step 3 (done): outbreak-test 43/43 (twice, last at 4eba274); smoke 73/73; save-test all passed; perf before/after (scratch perf/, obperf-*.log); scan/scan2 (nothing standable 3-6 m that can be reached: 0.6 m tree tops 3.0-3.4 m, lamp posts 6.15 m); watch.mjs (watchdog steps after 12-14 s out of view, never in view). Report: docs/dev/reports/OUTBREAK-FIX.md. DONE.
