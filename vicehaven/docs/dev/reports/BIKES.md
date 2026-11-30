BIKES report

The five bikes are now rideable and tested in the game. The Nov 12 builder had already wired them into player.js:648/770/778, entry.js:868 and chopshops.js:70-79. Smoke test 73/73 (968 draw calls), save-test all passed.

**What was broken, and the fixes (js/vehicles/bikes.js)**
- **Spinning out (the worst bug).** Steering hard while coasting at 15 m/s spun every two-wheeler right round (yaw rate up to 3.4 rad/s, sliding 7.5 m/s sideways). With the throttle on, the front wheel slid wide instead. The cause was vehicle.js's tyre model on a short, light bike.
  - Fix: the bikes now carve. At speed the bars turn no further than the bike's best corner needs (:661). The bike then turns as its front wheel points and doesn't slide sideways unless the handbrake locks the back (:686). Cornering is capped per bike by two new spec fields, `turnG` and `carve`.
  - Result: the Kestrel corners at about 1.3 g with a sharp turn-in, the Roadhog at about 0.8 g and slow to turn in. AI riders get at least 1.3 g so traffic.js's corners work: before that fix one rider ran into a wall.
- **Grass and dirt did nothing.** Nothing ever sets `v.surface`, and `world.surfaceAt` calls most roads outside the old centre "grass", so I couldn't use it.
  - Fix: `_surfaceStep` (:743) reads Jay's bike only, four times a second. A collider tagged 'dirt' counts as dirt, a lawn counts as grass, everything else as tarmac.
  - Result on the Redline MX plot: Gravel Rat 0-60 km/h in 2.1 s, 1.21 g corners, stops from 50 km/h in 8.9 m. Kestrel 2.7 s, 0.86 g, 12.2 m. Roadhog is worst.
- **Bikes were too fragile.** A 49 km/h bump took 65% of the bike's health. Crash damage is now ×0.45 (:733).
- **Smaller fixes:**
  - The kickstand no longer shows while a bike lies on its side.
  - A bike Jay bails off at speed falls over (:1037). A parked one knocked hard falls over.
  - A fallen bike stands back up as Jay gets on.
  - Drive-by: Jay's gun arm and head now turn to where the camera aims, so he can shoot to the side.
  - The pillion passenger wears the crew member's own colours (`setPillion`, :517). The Gravel Rat got a pillion seat.
  - The Kestrel and Roadhog engines now pop and crackle off the throttle.
  - A "Wheelie!" message appears after a wheelie of 2 s or more.
- **Traffic.** Bikes now also appear in the six 4.0 districts. Before, any district with its own traffic mix never got any. Every district has a bike share (:103, :1054): scooters round the university, quads and dirt bikes on the farms, cruisers in Ironside. Parked bikes use the same mixes.

**What I checked (headless, with real key presses)**
- **Getting on and off:** F swings the leg over; F again, he steps off and the bike leans on its stand.
- **Jacking:** a stopped rider is shoved off and knocked down.
- **Passenger:** a crew member gets on the back, rides along and gets off with Jay.
- **Crashes:**
  - At 124 km/h Jay ragdolls, takes 62 damage before armour and is up after 2.8 s. The bike slides and stops within 1.8 s.
  - Bumps at 4-7 m/s don't throw him.
- **Ramp:** all five clear 'The long field' (the Gravel Rat flies 40 m at 107 km/h) and land without throwing him.
- **Traffic:** 180 s soaks in Sandpiper, Halcyon and Downtown showed 1-3.7 bikes on average. No riders were thrown or floating.
- **World:**
  - Spray shop and chop shop (sold for 1,400) both work.
  - A pistol drive-by hits a car ahead and one to the side.
  - Three police cars chased him.
  - Saving and loading while riding brings back the type, colour and Jay astride. A parked bike is still there after a load.
- **Pictures I looked at:** each bike parked and ridden, AI riders, the lean, mid-air, a crashed bike, the pillion, drive-bys, kerbside and car-park bikes.

**Left or rough**
- The gamepad wheelie (A, or the stick pulled back) has only been checked in the code; the headless helper can't press pad buttons.
- A bike costs about 9 draw calls against a car's 7.
- Only the bike Jay is riding is saved; that is how cars work too.
- With more than one crew member, the extras ride along unseen.
- Kerbside bikes park on the car parking line, about 1 m out from the kerb.
- I couldn't hear the engine voices headless; each type has its own sound settings.

**Edits outside bikes.js (shared files, small)**
- js/camera.js:425-429: a `v.camNear` factor; bikes use 0.8, so the camera sits about 4.1 m back and lower than for a car.
- js/achievements.js: a 'wheelie' trophy, "Front Wheel Optional" (hold a wheelie for 5 s), plus its event listener.
- README.md: a Motorbikes paragraph, the Space key row, the file tree, a checklist line, and "no motorbikes" removed from the known limitations.

Running notes are in /home/user/gta6/vicehaven/docs/dev/notes/BIKES.md.
