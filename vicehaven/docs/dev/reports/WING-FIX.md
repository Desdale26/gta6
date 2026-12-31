# WING-FIX: follow-up to the WING-CHECK review of WING-BUILD (eb23404)

The checker found nothing blocking or medium, two low text issues and two notes. I checked each one myself.
The glide itself is unchanged: the hands-off glide is still 3.2:1 at about 180 km/h (it was 2.5:1 before WING-BUILD).

## Fixed

1. **What's new disagreed with itself** (js/ui.js:1236-1237). Confirmed: the v3.3 Wingsuit entry said "about 170 km/h", and the
   new entry right below it said "about 180 km/h, with the same dive and flare", but the flare now climbs about 13-14 m where it used to climb 9-10 m.
   The cruise speed has always been 50 m/s (WS.vCruise), so both entries now say 180 km/h. The new entry now says "the same dive
   and a flare that climbs a little higher", and adds that holding S after a flare gives a flatter, slower glide.
2. **"Best glide 3.2:1" isn't the flattest glide** (js/wingsuit.js:8, js/data/sky-courses.js:23, README.md:1000,
   js/skysports.js:862, tools/sky-test.mjs:346,351). Confirmed with a numeric solve of the same equations: with S held, the
   flattest path that maxPath allows settles at -12.9 degrees, 156 km/h, sink 9.7 m/s, 4.36:1 (it was 3.42:1 at the old ratio; the checker
   measured 4.48 in the game). I fixed the text and left the physics alone. This slow, flatter glide is one Danny can choose ("go a bit further"),
   it is still 156 km/h, so it isn't floaty, and changing maxPath would change the flare and the courses' tuning. The comments and test
   labels now say "hands-off glide". The README and the shop card tell the player about it: "S flares (hold it on for a
   flatter, slower glide)".

## Not changed (with reasons)

3. **The end of the Vicehaven Tower glide reaches the Crestline Estates houses, so a late, low flare can hit a wall** (skysports.js:49-53).
   I didn't change this. It comes from the world, not a bug: the longer glide simply reaches further. Flaring at 40 m or opening the canopy at 120 m is
   fine on both builds, and hands off he lands as before. Clearing the last 200 m would mean moving houses or the lift, which is out of
   scope. The lead can ask for it if they want that run clear too.
4. **One early canopy run closed and ended in a fatal freefall** (player.js:1078-1083). Not changed. The checker could not repeat it in three
   clean reruns. Space toggles the canopy, so a second press shuts it on purpose. WING-BUILD did not touch the open and close code.

## Tests (dist rebundled with --server wss://vicehaven-online.bigdgames.workers.dev)

- smoke (TARGET=dist): all checks passed, 791 draw calls.
- save-test (TARGET=dist): all save checks passed.
- sky-test (TARGET=dist): 63/63.
- lift-test (TARGET=dist): 29/29.
- node --check on every file I touched.

## Glide numbers (unchanged by this fix)

| | Before WING-BUILD | Now |
|---|---|---|
| Hands-off steady glide | 2.5:1, 180 km/h, sink 18 m/s | 3.2:1, 179 km/h, sink 15 m/s |
| S held (slow) | 3.4:1, 157 km/h | 4.4:1, 156 km/h |
| Vicehaven Tower roof, hands off | 466 m | about 600 m |
| Cloudbreak ride-up (947 m) | 2,247 m | 2,866 m |
