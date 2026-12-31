# POL-FIX: the checker's findings on the police roof lifts

POL-CHECK reviewed POL-BUILD (42756f9) and found one low problem, three nits and two things that were there before. Each one
was checked again on src before deciding. Two are fixed, along with a third bug the fix turned up. The rest are rejected, with
reasons below.

## Fixed

- **Continuing a save made on a roof while wanted left him stuck wanted** (police.js `RoofChase.resume`, ~498; `setLevel`,
  ~795). Confirmed first with the checker's own repro (edge.mjs `saveroof`: up Northgate One at one star, Quit to title,
  Continue): the heat came back but `run` stayed false, so no officers came and the escape timer never built. Now, when
  main.js puts the heat back (`setLevel(lvl, 'save')`), and he is standing within `ROOF.area` of a lift's roof and no more than
  `ROOF.drop` below it, the roof chase starts again quietly. That means no second lobby-camera call, because the normal "start"
  call has just played. main.js is unchanged. After the fix, the same real-keys repro gives:
  - after Continue: `run: true`, `seen: true`, one star;
  - the first officer out of the hatch about 8 s later and two by 9 s;
  - he was cuffed on the roof and released at street level.
- **Invisible step on the downhill side of Ardent Tower's hatch** (police.js `_build`, ~457). The collider was one level box at
  the curb's middle height, about 0.6 m above the drawn curb on the low side of the 40° slope. It is now a grid of boxes, at
  most 5 by 5, cut along the slope in 0.3 m strips. Each box's top is the lowest point of the drawn curb over that box, so
  nothing solid ever stands above what you can see. On the high side, the most the drawn rim stands above the collider is
  about 0.25 m, which is under knee height. The flat roofs still get a single box.
  New lift-test check: probing every 0.1 m across each hatch, the worst point is 0.00 m (flat roofs) and -0.04 m (Ardent),
  against the curb drawn there. Before the fix, Ardent's worst point was about +0.6 m.
- **Found while fixing it: officers stepping out of the hatch uphill** (police.js ~582). With the stepped curb, the half-metre
  step an officer takes out of the hatch towards Jay could leave his feet 0.37 m inside the next step on the uphill side. The
  first lift-test run caught this as "fell: 1" on Ardent. He is now set onto the surface where he lands.

## Rejected

- **Taking the lift finds a player the police had lost.** This is by design. The brief says dispatch knows which tower he went
  up (the lobby camera), and Danny asked to BASE jump *with the police after you*. Gating `_sawPlayer` on `pol.seen` would not
  change much anyway: on the roof, `watching()` counts him as seen every frame. A player who has nearly lost them can still
  wait it out on the street first.
- **README still says 128 achievements.** Left for the lead to set after the merge, as the resume note asks.
- **A plain jump near Vicehaven Tower's north-west corner lands on a setback** (skysports.js LIFTS). This was there before
  POL-BUILD (LIFT-BUILD placed it). The setbacks are the tower's real geometry. The lift faces him at the clear side, and the
  roof tip says "Run straight off the edge ahead, the clear side". Falling about 107 m onto a ledge without opening the canopy
  should kill him. Moving the lift or the tower is out of scope and would touch shared world files.
- **He hangs still in the air for about 1.5 s when the canopy opens.** This happens only in the headless tests, not in the
  game. `game.advance()` sets `_acc = 0` before each `_simulate` (main.js ~915). While the opening's slow motion is on (time
  scale 0.5), the scaled step never reaches one physics step, so he does not move. In the real frame loop, `_acc` adds up:
  with the game unfrozen (hang2.mjs) he moved from 217.0 m to 183.5 m over 4 s of real time with the canopy cinematic playing.
  Changing `advance()` would change the timing of every test suite, so I left it.

## Tests (src, all under flock)

- lift-test: 43/43. That is the earlier 41 plus two new checks: the hatch curbs are no higher than drawn, and Continue on a
  roof brings the officers up again.
- sky-test: 60/60.
- smoke: 73/73, 803 draw calls.
- save-test: all passed.
- Scratch bundle (`--out`, the online server): smoke 73/73, 791 draw calls. smoke.mjs only takes `TARGET=dist`, so a copy with
  its target path pointed at the scratch bundle was run instead. dist was not rebuilt.
- `node --check` passes on police.js and lift-test.mjs.

## Contact sheet

`police-lift-contact.png` is one src run from a new game:
- real W to Vicehaven Tower's door, then E;
- W+Shift+Space off the edge, Q for the wings, Space for the canopy.

To get the pictures, the heat was set to four stars and god mode was on, because they shoot at four stars. The rep level-up
banner was hidden for every tile. The achievement banner was hidden for tile 2 only, because it covers the toast. The tiles:
1. Four stars at the door, with the prompt.
2. The ride: the concierge toast, the dispatch line naming the tower, and the roof tip.
3. Officers climbing out of the hatch.
4. Air One over the roof.
5. The run for the edge, with them shooting from the hatch.
6. Off the edge with the wings out, and the wingsuit dispatch line.
7. Landed in Old Market, still wanted, with the helicopter overhead.

There were no page errors. Two notes on the headless harness, for anyone taking pictures:
- `hud.setHeat` runs only in the real frame loop, so the stars must be set by hand before a headless shot.
- When the yaw changes, the camera rig has to be stepped a few times before the shot, or the picture shows the old view.
