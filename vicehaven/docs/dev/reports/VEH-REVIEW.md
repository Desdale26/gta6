VEH-REVIEW report (play-test of BIKES, CARS and the airport steals; read-only)

Everything was driven headless with real keys (W/S/A/D, Space, F, H, E) and a fake standard pad. Scripts and pictures are in the scratch folder VEH-REVIEW/ (shots/). Notes: docs/dev/notes/VEH-REVIEW.md. No game files edited.

**What works**
- **Bikes:** all five mount, ride, lean, wheelie, stoppie and jump the ramp. Wall and car crashes throw Jay; gentle bumps don't. Jacking a rider works, and the pad works.
- **The nine new vehicles:**
  - All get in in 1.0-1.6 s and get out at once.
  - The handling matches the brief: bus 0-60 km/h in 9.2 s, top 77; Peregrine 0-100 in 2.6 s, 0-200 in 6.0 s; the Torrent slides 25° without spinning.
  - Each was sold at a chop shop, saved and loaded (type, colour, place), and jacked from AI.
  - Eight of nine were resprayed; the bus is finding 7.
- **Jingle:** one tune (28 notes) per H press; a second press while it plays is ignored.
- **Draw calls:** at most 1,213, with heavy traffic plus 4 buses, 2 Refusers, a limo and 6 bikes in view.
- **Airport:** I walked up and took a gate jet, a remote-stand freighter, a taxiing jet, a taxiing freighter and a Skylark.

**Findings**

1. **HIGH — The monster truck drives through cars and bikes that fit between its wheels.**
   - At 6-10 m/s it rear-ended a Halcyon, a Pipit and a Mesa, met a Zephyr head-on, and drove over a Kestrel lying lengthways and a Nippy lying across its path. Each time there was no impact and the car was not hurt or moved.
   - Pictures: shots/m2_overlap_halcyon_0_960.png and m2_overlap_kestrel_0_960.png. Cars lying crosswise do get crushed.
   - Cause: fleet.js:1296 skips the collision above 1.2 m/s, and :1063 only climbs a car whose sides are within 0.25 m of a wheel.

2. **HIGH — Cars spawn inside three fixed-spot vehicles in every new game.**
   - The downtown limo has a Torrent inside it, the Neon Strand limo a Halcyon, and the Paloma Heights Peregrine a Kestrel.
   - Pressing F at the downtown limo put Jay in the hidden Torrent, which drove out through the limo (408 damage).
   - Picture: shots/limo_spot_960.png shows the Torrent's wheels.
   - Cause: fleet.js:1419 marks the kerb spots taken once, and vehicles.js:906-909 `clear()` frees them again on a new game or respawn.

3. **MEDIUM — The helicopter never lands while Jay, or any car, is within 13 m of its pad** (airside.js:4341).
   - Jay waiting 10 m away: two visits, each hovered 25 s and left.
   - Jay 40 m away: it landed both times and stayed 140 s, and he took it with E in 2.5 s.

4. **MEDIUM — Nobody ever boards a bus.**
   - Jay's bus at 3 stops: "Nobody waiting at this stop." each time.
   - On foot at 6 stops, 20 s each at noon: no walker within 16 m in any sample.
   - AI buses never called `board()` in about 25 minutes of soaks. fleet.js:1459 only takes passers-by already within 16 m.

5. **MEDIUM — AI riders get thrown in ordinary traffic.**
   - In normal soaks, 4 riders were thrown in about 21 minutes. In a bike-heavy soak, 7 in about 12 minutes.
   - Each time an AI vehicle ran into a stopped or slow bike: a Lowrider at 9.4 m/s, a Mudpup at 5.3 m/s, and a Nippy into a Halcyon crossing a junction.
   - Cause: every bump above the bike's throw speed (8-11 m/s) throws the rider (bikes.js:1042, :770).

6. **MEDIUM (was there before) — Traffic locks up at junctions.**
   - A bus, a cab and a Pipit sat stuck downtown for 210 s.
   - A Porter and a Sovereign stopped nose to nose with 6 cars queued behind.
   - In Sandpiper, 12 cars stopped at once, and that happened with ordinary cars only too.
   - Cause: traffic.js:349 only counts a car as stuck when it wants to move, and :375 keeps the brakes on. This is the bus and limo stall CARS saw.
   - Pictures: shots/soak_downtown3_stall_960.png and soak_sandpiperNF_stall_960.png.

7. **LOW — The bus barely fits in spray_1.**
   - sprayshops.js:390 needs all 12 m inside, which leaves a 1.1 m window there (3.1 m in the other three).
   - Stopping 0.7 m short shows no card and no hint; the nose against the wall works.

8. **LOW (not a vehicle problem) — A grass square fills the junction at about (160, 1048) in Sandpiper.** Picture: soak_sandpiperNF_stall_960.png.

**Not covered:** a passenger jet towed to a remote stand (my test missed the one tow because it is flagged as cargo); engine sounds; a real gamepad.
