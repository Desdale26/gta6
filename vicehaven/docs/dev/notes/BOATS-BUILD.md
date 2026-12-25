# BOATS-BUILD notes (running log)

Worktree /home/user/gta6-wild/boats/vicehaven, branch wild/boats (from 8b89f01 = v3.2.2).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BOATS-BUILD/
Every browser command through /home/user/gta6-wild/vb.

## Baseline perf (done)
docs/dev/perf/boats-before.{json,md}: src, medium, spots downtown,harborpoint,coralmarina,oldpaloma,palomacove,sandpiper, 4 frames.
max frame 14.4 ms, calls 631 (downtown), coralmarina 537 calls 12.2 ms, palomacove 358 calls.

## Facts the design relies on (file:line at 8b89f01)
- Bay: x > seawallX (424) and not VH.CityGen.isLand(x,z); water y -1.1; terrain -8 (world.js:301).
- Shores are fenced by invisible walls (landmarks.js:59 invisibleWall, tag 'boundary', NOFLOOR, y -10..12).
  Seawall coping top KERB+0.14 = 0.29 (1.39 above the water). Jetties KERB 0.15.
- Paloma Cove beach: sand ramp from x 1040.5 (y 0.18) to 1062 (y -1.3), z 1500..1768, no wall (palomacove.js:542-557).
- Harbor Beach (landmarks.js:398): sand -0.45/-0.75, walled from the bay.
- Coral Marina: 4 jetties z -1028,-958,-888,-818 x 424..572, heads to 588; fingers every 12 m (visual only, y -0.75..-0.45: no collider).
- Willow Lake (redwater.js:1027): ellipse (-1478,1352) rx72 rz56 wobbly, wy 0.35, bed is visual (terrain 0); rail all round (solid), gaps at the jetty and platforms.
- Old Paloma harbour: quay x 780 facing west, z 583..783; mole at x 700..778.
- bay.js: scenery boats on loops, no colliders.
- Vehicle subclass by spec.kind (vehicles.js:92, VH.VehicleKinds); fixed spots (vehicles.js:940 addFixedSpot) respawn unseen.
- vehicles.movers: moving colliders (cars/tank only collide: vehicles.js:278).
- Engine voices: a vehicle can bring cfg (audio-drive.js:375, bikes.js:634); feedback.js:265 createEngineVoice.
- MP: P[7] modes 0..10 only; P[8] flags 0..65535 (server/room.mjs:749): 8192 free for 'swimming'. Vehicle type ids any [\w-]{1,32}.

## Plan
1. water.js (VH.Water: surface at x,z incl. Willow Lake), swim.js (state 'swim' on the player: crawl, tread, sprint stroke on stamina,
   dive in from an edge with Space, climb out with Space / walk out up beaches and slipways, ladders), humanoid swim pose, camera clamp,
   weapons holstered, main.js water rescue only when stuck; sinking cars eject Jay into the water.
2. vehicles/boats.js: Boat (kind 'boat'): jet ski (Kobo Riptide), launch (Hask Harbour Launch), speedboat (Ardea Swift 22),
   offshore (Dunmore Thunderchild), police (Hask Harbour Patrol), airboat (Thornbury Marsh Hog, Willow Lake), rowing boat, kayak.
   Buoyancy on swell, planing, banking, wake + spray pooled, wave hops, aground, collisions; engine cfgs; HUD; camera.
3. marinas.js world system: moorings (fixed spots), solid bay boats (movers), ladders, police boats at heat 3+, two+ races,
   blips/phone/achievements/rep/radio/save.
4. tools/boats-test.mjs; perf after; smoke; save-test; report.

## Progress
- (step log below)
