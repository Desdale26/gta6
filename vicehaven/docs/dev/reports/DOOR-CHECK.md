# DOOR-CHECK report (play-test of point 12, the door and the leap)

Code tested: DOOR-BUILD's door beat as saved in WIP 9cc2616 (base 3dc3b4b). I changed no game or tool file.

- Notes: docs/dev/notes/DOOR-CHECK.md
- Scratch (scripts, logs, every still): /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/DOOR-CHECK/
  - The stills are in shots/, with a contact sheet per film (`<film>-sheet<n>.jpg`).
  - The logs: a.log and b.log (the films), p.log and p2.log (playing it as a player), mp99.log (online), d20.log and d20b.log (d20), and h3.log and h3base.log (shader builds, before and after).

I don't repeat DOOR-REVIEW's three findings (guns firing during the beat, the Warden door's `wide`, per-frame allocation).

## What I ran

**Films.** I shot 13 films of 32 stills each, with these metrics on every frame: the camera inside the aircraft's hull, Jay's joints crossing the frame edge, Jay hidden by the aircraft, camera jumps and script time.
- Sparrow: hover, 20 m/s, at night, wanted, and skipped at 0.7 s.
- Skylark: Full at 42 m/s and Short.
- Warden: at night, and by day.
- Talon: 85 m/s by day, and at night.
- Albatross: over the sea at 70 m/s.

**Playing it.** With real key presses:
- F spammed, and the parachute key spammed;
- Esc mid-door, and the window losing focus mid-door;
- shot at mid-door, and wanted;
- bailing low, at 30 m and 55 m;
- Off and Short;
- flying into a tower;
- online with two pages (mp-test --only 3 plus my own case 99: the beat, F spammed and Esc online);
- d20 for real (the mission itself, in the club Sparrow over the observatory).

**Shader builds.** I traced which programs are first built during the beat, by program identity, against the base commit.

**What holds up:**
- No frame had the camera inside the hull, in any film.
- No camera jump was over 1.2 m in a frame (the worst was 0.95 m, a deliberate cut).
- The time scale was back at 1 after every case.
- On Full the leap comes at 2.6 s, and the whole film runs about 6.7 s.
- Wanted plays the quick 0.8 s version.
- Being hit mid-door leaps him out.
- Low bail-outs (30 m and 55 m) and Off go out at once.
- The opening film after the door film still plays.
- Online plays the quick beat at normal speed (about 0.7 s at time scale 1), and the other page sees the door open (B: mode 5, door 0 to 1).
- mp-test 3 passed 16/16 with no page errors.
- d20 for real (d20b.log), both runs (hovering, and 15 m/s 20 m short):
  - the Full beat plays in the club Sparrow and control comes back at 5.4-5.5 s;
  - the job's opener opens the canopy at about 118 m;
  - Jay lands 3.4-3.5 m from the dome (hp 100) and the step passes (on to step 12);
  - the Sparrow flies off (flyOff) and is removed, never wrecked;
  - no errors.
- Shader builds: the beat costs no more than the old jump film. See finding 10 for the one build that is the beat's own.

## Findings (most severe first)

### 1. (High) Bailing out to escape a crash now kills him: the aircraft holds course into the obstacle while he is at the door
**Test:** play.mjs `crash2`, log p2.log lines 2-66. A Skylark flies at 45 m/s, 80 m above the ground (so Full), with a tower more than 95 m tall 100-125 m dead ahead, and F is pressed.
- **Full:** the beat runs and the plane holds its course and speed (vehicles.js:164-169, `holdSteady`).
  - At beat 1.93 s he is still aboard (`st vehicle`, shot `door:face`).
  - Next sample: the plane is wrecked (`wr:true`) and Jay is dead (`st dead`, `hp 0`). He died in his seat before the leap, due at 2.25 s game time (player.js:1590).
  - The leap event fires as he dies, at 2.47.
  - Still: shots/crash2-full.
- **Off, same place:** he is out at once. The canopy is open by 2 s, the plane hits the tower beside him, and he lives (hp 100).
- **F then F again (fullFF):** he lives.

**Why:**
- skycine.js `doorBeat()` (222-236) checks only the height above the ground below and the sink rate. Nothing looks along the flight path.
- `_doorBeatStep` (player.js:546) ends the beat on `v.wrecked`, but by then he is dead in the wreck.

**Which aircraft and versions:**
- It applies to every aircraft that moves. The Talon at 85 m/s covers about 190 m in the 2.25 s Full beat, the Albatross about 160 m.
- The quick version (wanted or hurt, 0.8 s) still covers 35-70 m.

Jumping out just before hitting a building, the sea or a hill is the classic move, and before this change it worked.

**Fix:** skip the beat, or cut to the leap, when the flight path is blocked. Sweep from the aircraft along its velocity for about `plan.leap` seconds (plus a margin) with the existing physics ray/height helpers. In the beat, also leap at once when contact is predicted within about 0.5 s.

### 2. (Medium) Talon: the canopy that lifts is not the one you see, so Jay comes up through the shut glass and stands on it
**Films:** a-tl (Full, 85 m/s, set 0) and b-tl1n (night, set 1).
- The entry.js canopy panel (a thin bubble with a black frame arc) lifts away (a-tl-01..03). The model's own dark canopy glass stays shut and in place (models/talon.js:208, "one bubble, its bottom half buried in the nose").
- Jay's hand comes up through the dark glass (a-tl-02).
- He then stands with both boots on top of the shut canopy (a-tl-04..06, a-tl-10). Set 1's grip shot frames only his legs standing on the glass, with his torso out of frame (b-tl1n-04..06).

The point 12 brief asks for "the Talon's canopy lifts". What reads on screen is a second, ghost canopy flying off while he climbs out through solid glass. That is the worst-looking moment of all the films.

**Fix:** hide or lift the model's own canopy mesh with the panel during the beat (and on entry), or use the model's canopy as the panel.

### 3. (Medium) The pause key mid-door throws him out, then pauses
**Test:** play.mjs `esc` (p.log lines 53-57), Sparrow at 400 m, beat at 0.6 s.
- The Escape keydown reaches skycine.js `_press` (186, 620-628). `_press` keeps the 'pause' action queued but still calls `skip()`, and `skip()` calls `leapNow()` (613).
- The result is `after Esc: st air, gs paused`: he leaps, and the pause menu opens over a freefall. The door is left mid-swing (0.75) under the menu.

**This is the opposite of the beat's own rule.** tick (432-438) puts him back in his seat when a menu opens, and losing focus does exactly that (`blur`, p.log 58-62: he stays `vehicle` and the beat resumes at 0.73 s).

**When it happens in real play:**
- Always: the Pause key, and a controller's Menu button. `_padCheck` (631-638) also skips on any new button, Menu included.
- Escape whenever the mouse is not locked.
- Online the same happens (mp99.log 99c: `after Esc: st air`).

**Fix:** in `_press` and `_padCheck`, do not skip (or at least do not `leapNow`) when the press is the pause action. Let the pause end the beat the way tick already does.

### 4. (Low-medium) Warden: his arm shows through the shut gull door for the first shot
**Films:** a-wd-00 (night) and b-wd0-00 (day), beat 0.05-0.23 s, with the door still at 0. His forearm and hand stick out of the hull above the shut gull door.

**Why:**
- player.js:648 hides the whole body (`root.visible = false`) "through a door still shut" for non-sliding doors.
- skycine.js:1303 (the shot's `apply`) then calls `player.model.setVisible(true)` every frame, which sets `root.visible` back to true (humanoid.js:228).

On the Sparrow (a sliding door) the arm-only view is intended. On the gull, swing and plug doors it is an arm through solid metal.

**Fix:** let `apply` leave the body as the door beat left it while `player.doorBeat` is set. Only un-hide what the normal camera hid.

### 5. (Low-medium) Skylark: the door-out shot is almost a second of a flat black card
**Films:** a-sk-01..03 (Full, 42 m/s) and b-sks-02/03/06 (Short).
- As the door swings out, the camera frames the doorway from outside. What fills the screen is entry.js's dark "hole" card, flat black and unlit, with the white door edge-on in front of it, for about 0.9 s.
- Jay is not visible: his arm is behind the card.
- The card's corner sticks out past the curved fuselage (a-sk-03).
- On Short, it hangs below the belly over the gear strut (b-sks-02, 03, 06).

The brief asks for each shot to be "framed on the thing happening". Here nothing is happening in frame but a black rectangle.

**Fix:**
- Clip or shape the hole to the hull, or tint it with the cabin colour, not black.
- Start this shot once his hand or shoulder is in the opening (the Sparrow's equivalent shot shows him: b-sp1-04).

### 6. (Low) Albatross: his legs disappear into the doorway lining, and the look-down shot over the sea is blank haze
**The grip shot** (a-al-04 at beat 1.08 s, b-al2-04): below the waist his legs are inside the plug doorway's lining. Two dark blue blobs show through it where his knees are.

**The 'over' shot** (a-al-07..09, b-al2-05..09):
- It frames the back of his head and his pack against a flat, featureless haze. Over the sea at 500 m nothing below reads, not the city, not the water, not the aircraft's side.
- That is 3 of 32 stills with no subject but a head.

Dull, not broken. Over the sea, pick the shoulder shot with the doorway or the wing in frame.

### 7. (Low) Sparrow: the hand grips the wrong end of the door, and the door panel can be the wrong colour
**The handle:**
- The 'handle' close-up (a-sp-00/01) puts his fist on the sliding door's front edge.
- The door's painted handle bar is at the other (rear, upper) end of the panel, visible in the same frame.
- The brief asks for "his hand closing on the door handle".

**The colour:**
- With the white/red/navy livery (a random spawn, b-sp1), the sliding door is solid red on a white hull, with a stripe that doesn't match (b-sp1-01/02, 04-06).
- entry.js's hull colour sample takes the lower half of the side, which on that livery is the red stripe.
- The panel is not new, but the beat's close-ups put it full-frame.

### 8. (Low) A mission scene that starts during the beat breaks the mission (TypeError)
**Run:** d20.log, second run. A mission scene step started while a beat was playing, which happens when the current step ends and the next step is a scene: d20 started again over a running beat.

**The result:** `[missions] step error TypeError: Cannot read properties of null (reading 'vel') at MissionEngine._scene (missions.js:2254)`. The mission was gone, and Jay fell without the job's chute opener and died (`st dead`).

**Why:**
- `_scene` checks `p.inVehicle` (true during the beat), fades and sleeps 0.45 s (2250-2252).
- Meanwhile the beat plays on under the fade. It is only stopped by `missions.cinematic`, which `_scene` sets later (2314), and the leap comes in that window.
- `p.vehicle` is then null at 2253-2254.

**Fix:**
- In `_scene` (and wherever a step fades out of a vehicle), end the door beat in his seat first (`player.endDoorBeat(false)`) before the sleep.
- Or have skycine tick treat a running mission fade as a scene.
- Re-read `p.vehicle` after the sleep.

### 9. (Low; the mechanism is pre-existing, now easy to reach) Spamming F climbs him back into the hovering helicopter, with the parachute state left on
**Tests:** play.mjs `spamF` (p.log 11-22), `spamF2` (p2.log 67-69) and online (mp99.log 99b).
- F is pressed 9-10 times, 0.1 s apart, in a Sparrow hovering at 392-400 m.
- The second F leaps him out, which is right.
- A later F, in the air within 3.2 m of the door, runs main.js:1080-1082 `findEnterable` → `beginEnter`. `findEnterable` has no height check, and a hover is under its 5 m/s limit (vehicles.js:609-620).
- He climbs back into the helicopter in mid-air, about 1 s after leaving it (`after 2s: st vehicle, inV true`). The parachute is still `open` on the player object while he sits in the cockpit (p.log: `chute: open`).

This was possible before (F, then F again in the air). But a player who is told any key skips the film, and who mashes F through the 2.6 s beat, now hits it every time.

**Fix:** no `beginEnter` from state 'air' unless he is on a level with the door (a vertical check in `findEnterable`, or on the 'air' branch in main.js). Clear the skydive when he gets in.

### 10. (Low) The door panel's glass shader is first built mid-beat when he was seated directly
**Test:** hitch2.mjs (h3.log), which attributes each new program by program identity. Jay was seated the way missions and loads seat him (beginEnter + _finishEnter, with no walk-in door animation). The Sparrow door panel's transparent window material (`Mesh<Group<door<aircraft-sparrow`) gets its program built on frame 18 of the beat (beat 0.28 s, 23 ms on swiftshader).

The point 12 brief asks for the door panel to be built beforehand, never on the frame it is needed.

**The other builds during the beat are not new:**
- During the beat: a depth program at 99 ms, and world materials at 166 ms and 30 ms.
- The base commit's old jump film builds the same kind of world programs in its first second: 41, 177, 168 and 118 ms (h3base.log, a run of the base tree 3dc3b4b).
- So that is no regression, and the beat costs no more than the film it replaced.

**Fix:** warm the door panel's materials (`renderer.compile`) when the door is built, or when he gets into an aircraft.
