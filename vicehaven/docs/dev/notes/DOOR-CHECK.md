# DOOR-CHECK notes (play-test of point 12, read-only)

## Status
- step 0: read COMMON, PARA. Starting reports.
- step 1: read PARA-CINE/FIX2/RECHECK reports, DOOR-BUILD notes, code (player.js 494-700, skycine.js doorBeat/_start/tick/
  _press/_planOrbit/_eval, vehicles.js exitVehicle, entry.js diff, mp-session 'en'). Wrote scratch DOOR-CHECK/film.mjs
  (SCN json list, one boot; metrics: cam in aircraft/hull, jumps, Jay joints through frame (thru), Jay hidden by aircraft
  (hid), script ms) and run.sh (waits for no browser / perf.mjs). CAR-CHECK's perf.mjs was running at 11:37 UTC.
- Suspicions to test: Esc (pause) mid-door = a key -> skip -> he leaps (tick's "menu -> back in seat" never reached);
  door panel/hole materials first shown at the beat when seated by beginEnter+_finishEnter (missions/loads): hitch?
- step 2 (12:17 UTC): batch a (film.mjs; a-sp hover set0, a-sk 42m/s set1, a-wd night 15m/s set2, a-tl 85m/s set0,
  a-al 70m/s sea set1; Full). 0 errors, 0 camera-in-hull frames, 0 jumps >1.2 m, worst 0.95 m/frame; leap at frame
  157-158 (2.6 s), film 6.67 s. Sheets in scratchpad DOOR-CHECK/shots/a-*-sheet*.jpg. Seen:
  * TALON: entry's canopy panel lifts but the model's own bubble canopy (models/talon.js:208, glass kit) stays shut:
    Jay comes up THROUGH the dark glass and stands/crouches on top of it (a-tl-02 hand through glass, a-tl-04..06, 10).
  * SKYLARK doorOut (a-sk-01..03): ~0.9 s of a flat black card (entry.js hole) with the gull door edge-on; Jay unseen
    (his arm is behind the card); the card's corner overhangs the curved hull (a-sk-03).
  * ALBATROSS grip (a-al-04, bt 1.08): legs below the waist gone into the doorway's lining, two dark knee blobs.
    'over' (a-al-07..09) over the sea: back of his head against blank haze.
  * Sparrow handle (a-sp-00/01): hand on the slide door's front edge, the painted handle bar at the other end.
  * Warden night: OK-ish (dark); a-wd-11 he stands upright over the stub wing on the leap.
- step 3 (12:22-12:30 UTC): batch b (b-sp1 20m/s set1, b-sp2n night set2, b-sks Short, b-wd0, b-tl1n night set1, b-al2,
  b-spq wanted, b-spskip skip 0.7 s): 0 errors, 0 cam-in-hull, 0 jumps. Seen:
  * Sparrow white/red/navy livery (random spawn): the sliding door is solid RED on a white hull (b-sp1-01/02;
    entry.js hullColour samples the lower half = the red stripe, 2 of 3 agree).
  * Skylark Short (b-sks-02/03, 06): the black doorway card overhangs the fuselage, below its belly over the gear strut.
  * Talon set1 'grip' (b-tl1n-04..06): only his legs standing on the shut canopy glass, torso out of frame.
  * Albatross b-al2-04 legs as blue blobs again; 'over' b-al2-05..09 blank haze.
  play.mjs (p.log):
  * spamF: F x9 every 0.1 s -> 2nd F leaps (ok), a later F -> main.js:1080 findEnterable(3.2) in 'air' -> beginEnter:
    he climbs back INTO the hovering Sparrow at 392 m; beginEnter freezes him -> player.js:866 handsOff opens the canopy;
    parachute {open:true} left set while aboard. (Mechanism pre-existing; reached by spamming F through the beat.)
  * Esc mid-door: skycine _press -> skip -> leapNow: he is thrown out, THEN the pause menu (st air, gs paused).
    (Focus-loss pause() keeps him aboard; the beat resumes. Inconsistent.)
  * Warden: arm visible through the SHUT gull door bt 0.05-0.23 (root.visible true, door 0): skycine.js:1303
    apply() setVisible(true) overrides player.js:648's root.visible=false. Frames a-wd-00, b-wd0-00.
  * hit mid-door -> leaps (ok); wanted -> quick 0.8 s (ok); 30 m out at once + chute (ok); 55 m short (ok);
    Off out at once (ok); opening film after door film plays (ok); timeScale 1 at end.
  * crash (55 m AGL, short beat, obstacle 95 m ahead): plane didn't hit within 2.5 s; Off: plane wrecked at ~2 s.
  * hitch.mjs: seated directly (missions/loads): 5 new shader programs during the beat (frames 18-109, 167 ms and
    108 ms frames on swiftshader); walk-in entry: 2 at bt 1.68. Attribution pending (h2.log).
