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
