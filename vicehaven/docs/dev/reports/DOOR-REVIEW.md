DOOR-REVIEW report (Dec 23): code review of DOOR-BUILD's door beat
Base 3dc3b4b against the working tree, DOOR-BUILD's hunks only (player.js, humanoid.js and entry.js are already in snapshots 14dcb8b and 43b2b41). Notes: docs/dev/notes/DOOR-REVIEW.md. Diffs: scratchpad DOOR-REVIEW/*.diff. I changed no game or tool file and used no browser. Line numbers are the working tree's.

PROBLEMS
1. LOW-MEDIUM: the aircraft's guns and drive-bys keep firing while he is at the door.
   - While the beat plays he is still aboard (state 'vehicle'). combat.js update (gate at 1143, vehicle branch at 1160-1176) has no door-beat check, so it carries on as if he were flying:
     - v.fireWeapon on the Talon and Warden (aircraft.js:1281): guns while fire is held, a rocket on an aim press;
     - in the Sparrow, a drive-by (p.aiming, _fireLoop) while aim and fire are held.
   - skycine.js tick (466-472) only holds jump and parachute. _press (622) only catches new presses after 0.15 s, so a button held from before F is never swallowed.
   - The guns aim through the renderer's camera (aircraft.js _aimPoint, combat._aimRay). During the beat that is the close-up camera, so the tracers stream along whatever it is framing (his hand, his face, down past the sill).
   - How to trigger it: in the Talon or Warden, hold the left mouse button, press F high up (Full) and keep holding. Guns fire at 16-18 rounds/s through the whole 2.6 s of close-ups while Jay is drawn on the sill.
   - The same goes for an RMB or LMB click in the first 0.15 s (a rocket or a burst; no skip).
   - Before this change F put him out at once, so this is new.
   - Fix: in combat.update's vehicle branch, return early (no fire, p.aiming false) while player.doorBeat is set.

2. LOW: the Warden's gull door stays "wide" after the leap, so getting back in swings it to the bail angle.
   - holdDoor sets d.wide = true (entry.js:410). Only _poseDoor clears it, once the door is fully shut and hidden (308).
   - _leap calls letGo(v, side, true) (player.js:576, entry.js:447): target 1, so the door never shuts and wide never clears.
   - When he next gets into that Warden, entry.begin reuses the same door object (door(v, side)). It opens to pr.bail 2.75 rad (_poseDoor 315) instead of 1.3, swung right over the roof, until it shuts behind him.
   - How to trigger it: bail out of a hovering Warden with the beat, let it come down whole (PARA-FIX2: a pilotless helicopter settles), and walk back to it and press F.
   - Fix: clear d.wide in letGo, or when entry.begin reuses the door.

3. LOW: per-frame allocation in the beat's hot path.
   - Every call to entry.js holdDoor, grip and letGo goes through profileFor(v), which is Object.assign({}, DEFAULT, own) (entry.js:82-84). Every call to door(v, side) builds a string key, v.id + ':' + side (280).
   - Per frame of the beat:
     - player.js _doorBeatVisual calls holdDoor at 618, and grip at 685 while he pushes the door;
     - skycine.js's 'handle' shot calls grip at 889;
     - so 2-3 objects and 1-2 strings a frame, for about 2.6 s.
   - COMMON.md: "No per-frame allocation in hot paths". It is small, but it is the only per-frame allocation the change adds.
   - Fix: cache the door kind (db.D.kind is already known) and the door record on the beat, and pass them in.

CHECKED AND FINE (short)
- **Every way out of the beat leaves nothing behind:** skip, F again (exitVehicle 748-751 / _press), death (damage -> skip -> leap before _die), cutscene / scene / frozenControls / pause online / photo, title and load (stop 602), the aircraft wrecked, removed or landed (_doorBeatStep 545), thrown out or teleported (225). Every other exitVehicle caller used to bail from a flying aircraft too; now it leaps.
- **Time scale** always returns to 1. Online, and with slow motion off, it stays at 1.
- **Input:** jump, crouch and the parachute key are swallowed; key repeats are filtered.
- **Online:** 'en' is an existing event (receiver mp-session.js:1156; the server only relays it), with no new modes.
- **The rest:** holdSteady, the plug rig, IK (animate writes absolutely), showOnly, skyAgl and the cost of _planOrbit are fine.
