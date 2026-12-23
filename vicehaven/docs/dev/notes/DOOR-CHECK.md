# DOOR-CHECK notes (play-test of point 12, read-only)

## Status
- step 0: read COMMON, PARA. Starting reports.
- step 1: read PARA-CINE/FIX2/RECHECK reports, DOOR-BUILD notes, code (player.js 494-700, skycine.js doorBeat/_start/tick/
  _press/_planOrbit/_eval, vehicles.js exitVehicle, entry.js diff, mp-session 'en'). Wrote scratch DOOR-CHECK/film.mjs
  (SCN json list, one boot; metrics: cam in aircraft/hull, jumps, Jay joints through frame (thru), Jay hidden by aircraft
  (hid), script ms) and run.sh (waits for no browser / perf.mjs). CAR-CHECK's perf.mjs was running at 11:37 UTC.
- Suspicions to test: Esc (pause) mid-door = a key -> skip -> he leaps (tick's "menu -> back in seat" never reached);
  door panel/hole materials first shown at the beat when seated by beginEnter+_finishEnter (missions/loads): hitch?
