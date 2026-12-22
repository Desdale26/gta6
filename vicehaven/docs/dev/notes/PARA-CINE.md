# PARA-CINE notes (running log)

## Status
- Step 0 (Dec 22): read COMMON.md, PARA.md, PARA-BUILD notes/report. No earlier notes. Reading code next.
- Step 1 (plan, Dec 22): code read. Design:
  - NEW js/skycine.js (VH.SkyCine, game.skyCine): the director. Triggers: 'player:skydive' {bail} + the last aircraft
    Jay sat in (tracked each tick; online bail emits no vehicle:exit) -> jump cine; 'player:chute' open (not quick) ->
    open cine (Full: 3 shots first time, 1 shot on a re-open in the same jump). Real-time timeline; time scale eased
    in/out by smoothstep (returned from tick(); main.js _simulate takes min with game.timeScale). Skip: new keydown
    ('input:key'), mousedown, new pad button -> blend out (presses discarded so Space does not open/close).
    Settings gameplay.skydiveCine full/short/off; slowMotion off or MP -> scale 1, shots still play; MP never holds input.
    Wanted or hit in the last 4 s -> Short; hit during a cine -> skip. Abort on cutscene / landing / vehicle / chute gone.
  - camera.js: one hook at the end of update(): this.cine.apply(cam, player) blends the shot over the normal view.
  - CSS overlay (letterbox + vignette + "Press any key to skip"), body.skycine hides the HUD. audio.js cine(k): master lowpass + wind swell.
  - Dive move: SkyVisual scripted jump (crouch on the sill, push off, arms forward, twist/barrel roll into the arch) with a
    visual offset from the door sill to the physics position (player.skyOffset), yaw offset out of the door.
  - Inflation: billow ripple per cell + slack lines that snap tight.
  - headless: advance() resets _acc so slow-mo freezes physics there: my scripts step like the real loop (render stubbed).
  - dry-run getOut lands aircraft first (no bail); smoke has no bail; mp-test 35 calls openParachute without an aircraft.
- Step 2 (code written, not yet run; browser busy with TEX-FIX):
  js/skycine.js NEW (director + shots + overlay), index.html tag after skydive.js, main.js: skyCine created after
  cameraRig.vehicles (1 line) + _simulate takes min(timeScale, skyCine.tick(dt)) (1 line); camera.js: cine.apply at
  the end of update() (+ header comment); settings.js gameplay.skydiveCine 'full'; ui.js Gameplay select after
  Slow-motion moments; audio.js cineLP (master -> lowpass -> comp, Nyquist when idle) + cine(k) + roar swell;
  css/hud.css .vh-skycine (bars 7.5vh, edge vignette, skip hint) + body.skycine hides HUD;
  skydive.js: SkyVisual.move (movePitch, barrel roll 2pi to tau .85, yawOff out of the door to heading .65-1.15),
  shader billow + nose-first fill (linePoint mirrors d), slack lines in two pieces (slackLine) snapping at infl .38-.6;
  humanoid.js _skyPose k.jump crouch/push/tuck mix; player.js skyDoor/skyOffset/skyHold, _updateSky draws from the sill.
  Scratch: PARA-CINE/c1.mjs (WHICH=heli|plane|airliner|warden SET=0..2 STEP N OPEN) frames to PARA-CINE/shots/.
- Step 3: tools/para-test.mjs: mechanics now run with skydiveCine 'off' (their timings are game seconds); new
  cinematics section at the end (PLAY = real frame body g._update with render stubbed, per-frame LOG; bailFrom(type,h,speed);
  sum(): shots order, lowest timeScale, real length, camera jumps (relative to Jay) not on cuts, wall/aircraft/ground).
  tools/mp-test.mjs check 35: A's open cine online (lo 1, timeScale 1, no hold, over by the shut).
  Browser etiquette: TEX-FIX queues probes back to back (their W() polls every 15 s, gaps of ms); their run scripts
  wait on each other with sleep 10, which leaves ~10 s gaps. PARA-CINE/run.sh polls 0.25 s and backs off on a collision.
- Step 4 (11:10): first frame sequences (heli 600 m, set 0): everything runs, 0 errors; jump 3.4 s real (ts 0.3), open
  3.3 s (ts 0.5, cut to high after the snatch). Looked: door shot too close (his top cut off) -> camera 3 m out/ahead,
  looks at him; wide shot: Jay tiny under the heli -> 7.5 m from him, look 25% toward the aircraft; boots: Jay cut at
  the bottom -> look lower, rising with the canopy; lines: canopy cut at the top -> 10 m, look J+3.4, fov 60.
  The abandoned helicopter falls (game behaviour) and can pass Jay; 600 m is all haze (fog): test at 250-300 m.
  Montage (ImageMagick) for contact sheets: PIL is broken here.
- Step 5 (11:30): sequences heli 250 m sets 0/1, plane 300 m sets 1/2 looked at: door shots good (crouch, push off,
  dive, swept back on a plane); wide shot reworked (along the aircraft's line, behind a plane, out 2.2, 5.6 m: Jay
  clear of the aircraft) and brought closer; sweep good; opening good (boots -> lines -> high after the snatch).
  Draw calls in the cines 113-600 (normal freefall after ~510-560): no costlier. Diagnostic c3 (programs per frame):
  the canopy (vh-canopy), its lines and the streaks were warmed at load in the TITLE's variant (srgb, tone mapping 4)
  and compiled AGAIN in-game (srgb-linear, postfx) on the opening's first frame / first fast fall = a hitch. Fix:
  Canopy.warm()/Streaks.warm() hold one in-game frame (folded/opacity 0), called on vehicle:enter of an aircraft
  (player.js) as well as at load. canopyQuat(heading, out, dt): the canopy lags a turn (dampAngle 6) + slow drift.
- Step 6 (11:42): para-test 38/38 (28 PARA-BUILD + 10 cinematics). c3 re-run: no new shader program at the jump,
  the first fast fall or the opening any more (one world material, uv standard, on the first side view of the city in
  a fresh boot: not the cinematic's). JS per frame 2-6 ms; the bail frame ~15-20 ms in headless (the vehicle exit;
  tick+apply < 1 ms). Online: skycine.tick never slows time when mp.active (even mid-cine). Help text (ui.js Flying) mentions it.
- Step 7 (11:55): shots are records now (c.sA/c.sB swapped: id, dur, beat, t0, anchor, mirror, heading; c.cur/c.prev);
  plan entries [id, dur, beat, glide s]: the jump's sweep GLIDES in from the wide shot (0.45 s slow, 0.3 s fast), the
  rest cut on beats. u always from the planned duration (no jump when the snatch moves the cut). The out-of-door
  direction (c.Ox/Oz) is fixed at the first shot. Waiting on TEX-FIX's run12/run13 for the browser.
- Step 8 (12:15): mp-test --only 3,35: 23/23 (incl. the new online-cine check). Night+storm over the bay (Warden):
  fine, dark but readable; the abandoned Warden FALLS past Jay and the high shot went into it -> _clearOfAircraft /
  _inAircraft (yaw-only hull box +0.6, rotor disc slab, probe spheres r 1.34, plane wing slab): the shot pulled in
  toward Jay (instant in, eased out), the door shot skips its own aircraft. Airliner (Albatross) has no side door
  (stairs): c1.mjs enters it as dry-run does. Set 2 (low door shot) and heli wide looked at: fine.
- Step 9 (12:30): chain1 (12:05-12:18): frames, mp-test 3,35 23/23, para-test 38/38, smoke 73/73 (787 calls),
  save-test all passed; validate-story 0 problems. Then para-test 37/38: one 1.9 m camera jump in the opening = the
  new aircraft pull-in (the abandoned Sparrow falling past). Fix: aircraft avoidance damped (in 10/s, out 3/s) and
  predictive (the aircraft 0.4 s * timeScale ahead too), separate from the instant wall pull; _sweep is world-only
  now (no car boxes up here); apply(cam, player, dt) (camera.js passes dt). Re-running chain2 (airliner, warden, para-test).
- Step 10 (12:40): chain2b: para-test 38/38 with the final code (jump worst 0.43 m/frame, opening 0.39, no jumps);
  Albatross 400 m over the airport (front door, swept back along the fuselage, wide from below/behind, opening over the
  airport) and Warden set 2 at night/storm over the bay looked at: good. TEX-FIX's own smoke/save/mp(3,16,27)/solidity
  on this code all passed. Final mp-test --only 3,35 queued. Then report.
- Step 11 (12:45): final mp-test --only 3,35 23/23 (73 s). Report written to docs/dev/reports/PARA-CINE.md. PARA-CINE DONE.

## Code map (mine)
- js/skycine.js: PLANS (shot plans [id, real s, beat, glide s]), _onSkydive/_onChute (triggers), _door (sill per aircraft),
  _start/_nextShot/_end/_stop/skip/_press/_padCheck, tick (time scale, hold, discard), _eval (door/wide/sweep/boots/lines/high),
  _sweep (world ray), _clearOfAircraft/_inAircraft, apply (glide, pulls, floor, jolt, blend with the normal view), overlay, _sound.
- main.js:220 create, :1673 tick -> timeScale. camera.js:398 cine.apply(cam, player, dt). settings.js:160, ui.js:76 + Flying help.
- audio.js:93 cineLP, :259 cine(k). css/hud.css .vh-skycine (end of file). skydive.js movePitch/SkyVisual.move, shader billow,
  slackLine, Canopy/Streaks warm(), canopyQuat(heading, out, dt). humanoid.js k.jump. player.js skyDoor/skyOffset/skyHold, warm on vehicle:enter.

## Left for PARA-CHECK
- GPU frame time on the laptop; radial blur not done (CSS vignette); Jay small in some wide shots; the normal camera can clip a
  falling abandoned aircraft; bail frame ~10 ms JS headless (vehicle exit).
