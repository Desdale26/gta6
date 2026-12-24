JUMP2-FIX report (PARA.md point 13; base f7592e5 + JUMP2-BUILD's diff). Nothing committed. Notes: docs/dev/notes/JUMP2-FIX.md. Scratch: scratchpad JUMP2-FIX/ (film.mjs, doorclr.mjs, orb.mjs, logs/, shots/*-sheet*.jpg, *.log).

FINDINGS (all verified in the game first; all real)
- CHECK A (high) climbing Talon kills Jay. Real: a 10 m/s climb did 280 'car' damage on frame 0. FIXED: his own jet no longer collides with him or holds him up while he rides the seat and for 2 s after the kick (vehicles.js _ejecting, used by resolvePlayer and roofHeight). The clamp that put him above the jet is gone, so he starts in the seat. Climbing 12 m/s and pulled up 25°: unhurt, offline and online.
- CHECK B (high) diving faster than 12 m/s fell back to v3.2.0's wing exit. FIXED: the Talon always ejects (skycine.js doorBeat seat branch). The film plays when there is room below the top of the launch (45 m). Without room, or with the course blocked, it ejects with no film. Only a jet about to hit the ground (under 8 m at the top) still goes over the side.
- CHECK C (medium) banked or inverted: the seat went through the fuselage or belly, and the camera lost him. FIXED: the seat fires along the jet's up (player.js eject, ej.A; the launch velocity in _skyStep), so it always leaves through the open cockpit. It holds the jet's attitude while the motor burns, then rights itself. The launch shot is built from the heading and set square to the firing line, or above the jet in a steep bank (skycine.js _start: lS, lF; _launchPos replaces _launchY). Banked 90°, inverted, and banked 45° while climbing: 13-14 m out, never back into the jet, at most 12° off centre (was 17-24°).
- CHECK D (medium) Skylark door through his neck. FIXED: in the beat the door swings level under the wing (entry.js skylark bail 1.57, as the Warden's). Under a door left over the doorway he crouches 0.4 rad further forward (player.js DOOR_TIP). The dive starts from that and takes it out by τ 0.3 (skydive.js tip), with no up-arc. His head joint now stays 0.23 m or more under the panel throughout (it was 0.01). The crown sits 0.2 m above the joint.
- CHECK E / REVIEW 3 (low) a skip or knock threw him 21-22 m higher. FIXED: an early kick keeps at most 2 m/s of the motor's push, with vy capped at 2 (player.js _ejectKick). He now rises 0 m after a skip, so he cannot open the canopy while still rising.
- CHECK F (low) Warden: camera 2.6 m away, head cut off. FIXED: doorOut sits 0.55 m further out and 0.35 m further ahead (3.2-3.6 m; airliner 4.8 m). Its aim moves from the doorway to his chest as he steps in. Warden head now at most 0.28 of the half-screen (was 0.75-0.79).
- CHECK G (low) 0.28 s hand shot with the HUD still fading; the Skylark's shot opened on a shut door. FIXED: the door moves from frame 0 with an ease-out curve, and both handle sets last about 0.33 s. The HUD now vanishes on the cut (hud.css: transition none).
- REVIEW 1 (high) launch aim spring unstable below 54 fps. FIXED: exact critically damped step along the firing line, led by 0.03 s of his speed (_launchSprings). Aim error stays at most 1.3 m at 45 fps, at 60 fps dropping one frame in four, and at 50 fps dropping one in three.
- REVIEW 2 (medium) orbit snapped across him past half a turn of view. FIXED: the end angle is unwrapped from last frame's (o.a1L). With the view swung 270° mid-orbit there are no jumps.

FOUND ON THE WAY, FIXED
- Sparrow orbit start dropped 0.48 m in one frame (also in CHECK's own n-sparrow log: 28.8 m/s). doorOut now honours the same rotor limit. The orbit meets that limit softly (softMin, o.capD), so there is no kink on the Warden. Camera change is now at most 1.6 m/s per frame.
- Short Sparrow orbit took the short way (127°). The planner's short-way penalty went from 6 to 12, so it now does 226°.

LEFT (pre-existing, not in the findings)
- Albatross: for about 5 frames near 1.0 s the camera is pulled in (19 m/s) as the engine and wing sweep past, inside the planner's uncounted first samples. CHECK's own d-alb film shows the same (15.7 m/s).

TESTS (final code)
- para-test 92/92, with 12 new checks covering every finding above.
- mp-test --only 3,35: 32/32, including a new online check that A survives a climbing Talon.
- smoke 73/73 (774 draw calls), save-test passed, dry-run --dlc 51/51, validate-story 0 problems, node --check on every touched file.
- d20 played for real: he lands 3.5 m from the dome, unhurt, and the step passes.

FILMS LOOKED AT IN ORDER
- Final dense films (a still every 1/15 s): F-talon (level, control at 3.5 s), F-talonC (climbing and banked: the canopy blows, the seat goes up and out, the orbit looks down on the seat and canopy falling away), F-sparrow (control at 3.55 s).
- Also: t-climb, t-r90, t-r180, t-dive; d-sky, d-sky2 (plus zooms), d-war at night, d-sp, d-sp20, d-alb, s-sp and s-sp2 (Short).
- Time scale changes by at most 0.039 a frame. The camera was never inside an aircraft. No page errors.

EDITS OUTSIDE JUMP2-BUILD's FILES: css/hud.css (one line), js/skydive.js (tip, 4 lines).
