PARA-FIX report (Dec 22)
Notes: docs/dev/notes/PARA-FIX.md. Scratch tests and sheets: scratchpad PARA-FIX/.

All 10 findings were real, and all are fixed. In #1, PARA-CHECK's helicopter was also dropping at the bail, but the fault is real either way.

1. Camera inside Jay: fixed (skycine.js).
   - Cause: avoiding the aircraft pulled the shot onto his middle.
   - Each shot's side is now chosen by testing its whole move against walls and the aircraft: in the camera's place, in front of him, or behind him.
   - An aircraft in the way swings the camera round him at the same distance. The last-resort pull stops 1.6 m out.
   - Glides go round him, not through him.
   - Closest joint: helicopters 1.65-4.3 m (was 0.22-0.42), Skylark 2.22 m. No frame under 1 m, no jumps.
2. Re-open pop: fixed. skydive.js and player.js now carry on from where the bag and cells were. At PARA-CHECK's moment, the worst one-frame drop is 0. Spamming gives no pops, online too.
3. Knock in the sky: fixed (player.js _skyKnock). Blasts, blows, stuns and car hits now hurt and tumble him, or swing the canopy, and the skydive goes on. A freefall blast: 100→89 hp, still falling. Online, a stunned player keeps the canopy. Knocked off a roof, the fall now hurts.
4. Helicopter through the canopy: fixed (aircraft.js). A helicopter he bails from now drifts off at 4.5 m/s instead of hovering over him. Opened 1 s out, it never touches him or the canopy and is 14.7 m off by 3 s.
5. Key spam: fixed. No opening cinematic for a re-open before the canopy has packed away, for 5 s after a skipped opening, or for 1.5 s after one ends. 10 presses/s for 10 s: 1 cinematic (was 11).
6. Canopy in buildings: fixed (player.js _canopyClear). The canopy as drawn is pushed out of walls, and him with it. Inside the 234 m tower: 0 frames walking off its roof, opening beside it (PARA-CHECK: 124) or gliding into it.
7. Aiming in freefall: fixed by design, as in GTA. No aiming, firing or hip crosshair in freefall; under the canopy he can. The help text says so.
8. d20: fixed.
   - The opener is now a job flag, `chuteOpener`, set only for d20. It fires once (3 s out or by 120 m), so it never re-opens a canopy he shut.
   - A new goto option, `above`, lets the dome top count.
   - From 0, 40 and 58 m off he landed on the dome or terrace, which counted. He can walk down.
   - The job's empty Sparrow now vanishes once it is 70 m above him (it had crashed by the dome).
9. Dull wide shots: fixed. Planes are shot side-on and helicopters hang beside him. Jay stays within 11° of the frame's centre (was 30°). The door shot ends at 10 m, so he is never a speck.
10. Cutscene in mid-air: fixed. He goes hands-off, the canopy opens itself, and he lands softly.

Also: photo mode's "Hide Jay" hides the canopy.

Checks:
- para-test: 46/46, 8 of them new.
- mp-test --only 3,35: 25/25, 2 of them new.
- smoke: 73/73, 761 calls.
- save-test: all passed. dry-run --dlc: 51/51. Both ran before the last camera edits.
- validate-story: 0 problems, 1 warning, as before.
- node --check: passes on every file I touched.

Edits outside the skydive files: combat.js, hud.js, ui.js, missions.js, data/dlc-act3a.js, mission-format.md, vehicles/aircraft.js, photomode.js, tools/para-test.mjs, tools/mp-test.mjs.

Left: GPU cost isn't measured, because every test ran in software.
