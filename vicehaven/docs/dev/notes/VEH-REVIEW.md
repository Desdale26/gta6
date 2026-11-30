# VEH-REVIEW notes (play-tester for BIKES + CARS + airport steal)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/VEH-REVIEW/

## Status
- [x] read COMMON, VEHICLES, reports BIKES/CARS
- [ ] read code: bikes.js, fleet.js, headless.mjs, planesteal.js, airside.js
- [ ] tests

## Findings (draft)

- Step 1 DONE (bikes1.mjs, real keys W/S/A/Space/F + fake pad): all 5 park on stand (lean 0.14, quad 0),
  F mounts 1.0-1.2 s, F off 0.6 s -> stand down, upright 5 s later. Kestrel 0-100 3.2 s top 186;
  roadhog 0-100 4.1 s, corner 0.5 g at 30 m/s; gravelrat wheelie 0.72; nippy top 59; mudpup 0-100 5.3.
  Brakes: kestrel 117->0 in 34.6 m, stoppie 0.2. Wheelie toast after 2 s. Gamepad (fake navigator
  pad): Y mounts, RT throttle, stick lean 0.8, A wheelie 0.46, stick-back wheelie 0.38-0.72 (gpdbg3/4).
  No gamepad bug found (an early 0 was my test path crashing into the airport fence).
  NOTE: check `ps aux | grep chrome-headless` before each run (other agent's browser).
