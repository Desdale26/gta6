# SKY-BUILD notes (wingsuit, jetpack, courses)

Worktree /home/user/gta6-wild/sky/vicehaven (repo root /home/user/gta6-wild/sky), branch wild/sky from 8b89f01.
Started Dec 26. Stopped by the weekly limit after 0e45d46 (WIP snapshot); resumed Dec 29 from the commits.

## Done (commits)
- 4170f02 perf baseline docs/dev/perf/sky-before.{md,json} (perf.mjs medium, 6 spots: downtown 611 calls / 13.1 ms, northgate 604, onfoot 638, palomaheights 413, palomafield 449, bridge 423).
- 36a6a8a wingsuit: js/wingsuit.js (WS numbers, step, probe, Membrane wings, packWire), player.js (_toggleWings, _wingCrash, _skyStep hand-over, skyView/skyAudio fields, wings drawn in _updateSky), skydive.js (SkyVisual pose.wing/roll, body along the path), humanoid.js (wing pose), camera.js (chase cam, fov, distance), hud.js (km/h + Q key row), css/sky.css, settings.js (keys wingsuit=Q, jetpack=J), input.js (pad L3 / D-pad down).
- 28b263c js/skysports.js (world system SkySports, saveKey 'sky': Cloudbreak shop in Hangar 2 at Paloma Field x1340..1384 z-104..-66, Kit the clerk, card; roof lifts at Vicehaven Tower (21,-144), Northgate One (-21,-450), Ardent Tower (21,-448); jetpack crate in the observatory (1246.6,-419.2); proximity bonus; SkyAudio whoosh + jet roar; VH.SkyCourses hooks for challenges.js; map glyphs), js/jetpack.js (JP numbers, liftoff, step, Rig, POSE), js/data/sky-courses.js (6 courses), challenges.js (kind 'wingsuit' hooks, ghost extra fields gam/roll at fr[7], fr[8]), achievements.js (7), phone.js (phoneItems), main.js (WORLD_SYSTEMS += SkySports), mp-session.js (NOT_IN_PROFILE sky), index.html.
- 0e45d46 WIP: sky-courses.js rewritten to [x, z, y, r, g] with heights worked back from the last ring at glide g (heights()); roll sign fixes in wingsuit.js/skydive.js; turnK 3.0; jet item radius 2.3.

## Map (file:line)
- player.js fixedUpdate: skyPin hold (~263), jetNow (~345), _skyStep wing hand-over (~1088), _toggleWings (~1152), _wingCrash (~1172), _land wing crash (~1221).
- challenges.js: _course meta.course (162), start canStart (262), countdown place/release (356/382), wingsuit branch in _updateRun (415), _miss (479), _recordGhost extra (659), _playGhost (680).
- skysports.js: VH.SkyCourses at ~965 (canStart, place, release, check, failed, recordExtra, playGhost, hideGhost).
- mp-session.js 965-972: P[16] extra in mode 1/10. mp-puppets.js 776 _skyPose.

## Resume check (Dec 29)
- node --check passes on all touched files.
- Missing: MP wingsuit on the wire (packWire is defined but unused), radio host hint for the jetpack, medal times re-set for the redesigned courses, tools/sky-test.mjs, perf after, smoke, save-test, para-test, report.

## Dec 29 progress
- 6af7602: courses re-laid: heights worked back at GLIDE 2.25 (2.45 was unflyable with turns: speed sank to 153 km/h and
  the late rings were missed), dives only as g < 2.25, last ring 32-40 m up; the explicit "skim" points (flatter than any
  sustained glide) removed; turbines along the north side of the line (z -1730, 12 m outside the blade tips), observatory
  finish beside the dome (1236,-430,32), marina finish past the lighthouse (560,-1078,32), bridge finish through tower 1's
  upper window (530,-288,38 r7: beams at 24-26.4 and 49-51.4, legs 19 m apart). All legs checked clear by raycast
  (scratchpad explore.mjs). Autopilot times: needle 25.9, canyon 22.4, bridge 15.5, turbines 22.8, observatory 18.1,
  marina 16.9; medals gold = time + 0.5 rounded up, silver x1.15+1, bronze x1.35+1. Rewards 1000/500/250 (were 1500/800/400).
  Bank drag 0.45 -> 0.25 (wingsuit.js). Auto-opener after a course finish below 70 m (skysports.js challenge:finish).
  MP: mp-session sends VH.Wingsuit.packWire(gam, roll) in mode 1; mp-puppets _skyPose unpacks it, _wings draws a Membrane.
  Radio: js/data/radio-sky.js (hint for vern/rex/benji/del, offline; events 'jetpack' (liftoff) and 'wingsuit' (spread,
  not on a course)); radio-hosts.js EVENTS + listeners; radio-test.mjs FILES; radio-core.js doc. police.js crime 'jetpack'.
  stop() clears p.jet and skyPin.
- skysports.js _oneHand(): lit, a two-handed gun is swapped every frame (the best one-handed one, or fists).
- tools/sky-test.mjs written (autopilot inline).

- Course boards shown only for an owner within 420 m (a first perf-after run showed +5..9 calls from them), ghost wings
  made and warmed at load, stands' wings solid, sky audio idle when silent, no closure in Membrane.update.
- Results: sky-test 43/43, smoke 73/73, save-test passed, para-test 100/100, mp-test --only 3,35 32/32, radio-test passed,
  solidity Hangar 2: 0/0. perf sky-after: no SKY draw calls in ordinary views (traffic noise only).
- Report: docs/dev/reports/SKY-BUILD.md. DONE.
