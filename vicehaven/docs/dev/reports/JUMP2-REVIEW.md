JUMP2-REVIEW report (Dec 24): code review of JUMP2-BUILD's changes
I reviewed git diff f7592e5 against the working tree, JUMP2-BUILD's hunks only: eject.js (all of it), player.js, skycine.js, entry.js, vehicles.js, aircraft.js, talon.js, mp-session.js, index.html, and a skim of the para-test and mp-test hunks. I changed no game or tool file and used no browser. Notes: docs/dev/notes/JUMP2-REVIEW.md. Diffs and a numeric check: scratchpad JUMP2-REVIEW/ (*.diff, spring.js). Line numbers are the working tree's.

PROBLEMS
1. HIGH: the Talon's launch-shot aim spring blows up below about 54 fps.
   - skycine.js:603-612 _launchSprings steps a critically damped spring (ω 45, damping 90) by semi-implicit Euler with h = min(real dt, 0.05). That method is only stable for ω·h < 0.83, so h must be under 18.4 ms.
   - The result, c.lookY, is the launch shot's aim (skycine.js:1217), with no filter after it in apply. _lastLook passes it on to the orbit's starting aim (o.look0, skycine.js:847), so the orbit starts off wherever the launch left it.
   - spring.js runs the same code against his climb (rest for 0.12 s, then 14 m in 0.6 s). Worst aim error from his middle:
     - 144 fps 1.7 m and 60 fps 1.7 m (fine);
     - steady 50 fps 380 m; steady 45 fps 500 km;
     - vsync dropping one frame in four (16.7/16.7/16.7/33.3 ms): 24 m;
     - one in three: 353 m.
   - How to trigger it: eject from the Talon on Full or Short while the frame rate is under about 54 fps (a busy view, a slower laptop, a 50 Hz screen). The camera's aim whips up and down, or out into the sky, through the whole 0.7 s launch, then the orbit swings back from it.
   - Headless films advance at a steady 1/60 s, so the build's tests could not see this.
   - Fix: use an exact damped step (or substeps of 1/120 s or less), or follow his climb in closed form, as _launchY already does for the camera's height.

2. LOW-MEDIUM: the orbit's end jumps to the far side of him if the view turns more than half a turn.
   - skycine.js:1189-1197 re-aims the orbit's end every frame at the normal camera: a1 = o.a1 + angleDelta(o.a1, current angle).
   - angleDelta wraps to ±π (core.js:104-111). Once the live angle passes o.a1 ± 180°, a1 jumps by 2π, and az = lerp(a0, a1, k) jumps by 2π·k: half a turn at mid-orbit, about 7.6 m at r ≈ 3.8.
   - The view keeps turning during the film: camera.handleInput is not gated by it (main.js:882/1033). Neither the mouse nor the stick counts as a skip.
   - How to trigger it: during the 2.15 s orbit (door or Talon, Full), hold the right stick sideways for about a second (3.4 rad/s), or swing the mouse round 180°. The camera snaps across to the other side of him in one frame.
   - Fix: carry a1 on from last frame's value (unwrap: a1 += delta from last frame), not from the planned angle.

3. LOW: a skip, a knock or a hit during the launch throws him on up about 22 m with control.
   - The kick at ej.fire + 0.2 (player.js:987) keeps the seat's climb speed, (vy + 46.7)·(1 − k) ≈ 31 m/s at k = 1/3, plus 1.5 from the kick (player.js:666).
   - Freefall drag (player.js:1056-1061, g 20, vt 53) then carries him up a further 22 m over 1.5 s (22.5 m/s and 11 m if skipped at 0.45 s). A climbing jet adds its own vy.
   - Damage also skips (skycine.js:199), so a shot police chase does this every time. It looks like a second rocket after "out at once".
   - JUMP2-BUILD lists this as rough. I confirm it in the code.
   - Fix: on a skip or knock, take the upward speed off (e.g. min(vy, a few m/s)) at the kick.

CHECKED AND FINE
- **Props:** created once (vehicles is built once, main.js:209, so the listeners are added once).
  - Lifetimes are in game seconds: 5 s for the canopy, 4.5 s for the seat after the kick.
  - stop() runs on title, new game and load (skycine.stop main.js:541, vehicles.clear:1009).
  - The seat is let go if the launch ends any other way (eject.js:275: death, cutscene, teleport, re-entry).
- **The thrown canopy works:** canopyCut is cached per geometry (CUTS), and Talon geometry per type and colour, so fire()'s geometry compare holds.
- **Glass:** the jet's glass stays cut (counted canopyUp). The entry door keeps fullGeo.
- **Time scale:** it returns to 1 every way out: tick !c, the 'over at once' branch, _end/_speedUp. Off and online stay at 1.
- **Input while riding:** jump and the parachute key are discarded (player.js:984-985). Guns are blocked (skyFree). There is no entry from the air (main.js:1080). No ledge grabs (player.js:384).
- **No knock from his own jet:** resolvePlayer skips him above 0.55·height (vehicles.js:549), and eject() places him there.
- **Online:** 'ex' then 'en' are both existing events, with no new modes. Older builds see a lifted canopy.
- **Per frame:** the scratch vectors are reused. The fx emit object literals follow fx.js's usual pattern, and last only 0.32 s.
