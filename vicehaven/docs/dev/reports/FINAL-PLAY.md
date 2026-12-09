# FINAL-PLAY report: a first-time player's play-through of 3.0

HEAD 36ad00d (3.0.0). Read-only. All six steps played at 1280x720, plus 800x450 for the title, the first minutes and the pause menu. Real keys throughout: DOM key events for carnival keys, held keys for driving, and a key-press driver that follows the GPS line. Notes: docs/dev/notes/FINAL-PLAY.md. Scripts and shots: scratchpad/FINAL-PLAY/ (shots/).

## Summary
Most of 3.0 works when a newcomer tries it:
- The shuttle: finding stops, unlocking them, three paid rides with the clock moving.
- All 5 motorbikes and the 9 new vehicles: prompt, F in, drive, camera, F out.
- The ice-cream van's jingle, the monster truck crushing a car, and fares on the Citybus.
- All 6 rides, 8 stalls and 8 cabinets, the Prize Shack and the prize counter. Every how-to card matches the game.
- Every README landmark prompt in the six edge districts, and the Redline MX lap timer ('Your first clean lap! 1:32.77 +$300').
- `dry-run.mjs --dlc --once`: 45/45 passed.

Two bugs every player meets: the map key throws an error, and the carnival key queue charges again and hides the results card. There is also a title-screen layout break at 800x450, and d01's first chase looks too punishing.

## Findings (most severe first)

**F0 [high] Pressing M opens the map and throws: 'this._drawFull is not a function'.**
- Path: M is read in `_vehicleInput` (main.js:1043, toggleMap). In the same frame `_drawGameplay` (main.js:1717) calls `minimap.update`. That sees `_fullOpen` (set by mapview.js:558) and calls `this._drawFull()` (minimap.js:1756), which no longer exists.
- The first time each session the HUD shows 'Something went wrong: this._drawFull is not a function — the game will try to keep running. Details are in the console (F12).' Every later M throws again. pmap.mjs: 1 open gave 1 error and the notice; 3 more opens gave 3 more errors. Shot: shots/pmap_closed_1280.png.
- The game's own first tip says 'Press M for the map'. Pause → City map doesn't hit it.

**F4 [medium] Stall and cabinet keys stay queued after a go.**
- The cause: during a go, presses are read as held-key edges (`Session.pressed`, carnival.js:462). Meanwhile `interaction.update` returns before it consumes (interaction.js:45 vs :76), and the player keeps presses (`keepPresses`, carnival.js:870; player.js:220).
- Symptom (a), E: the how-to card says 'E / Space / A Play' (carnival-midway.js:939). After pressing E there, the press is still queued when the go ends. `_release` re-enables interaction (carnival.js:936), the stale E is used at once, and the stall starts again and charges again.
  - p4f (real key events): Ring Fling went from 'E on how-to: $497 s1 count' to 'go over: $494 s2 walk RESULTS'.
  - p4g (real frame loop, page.keyboard): Crab Bonkers, Esc to leave refunded $3, then a new session opened the how-to card again (the queue held [interact,1]).
  - So every go started with E chains into another paid one.
- Symptom (b), Space: Space presses made during the go close the results card (score, best, tickets) on the frame it appears (carnival.js:1110), and Jay hops afterwards.
  - p4h: crab, shoot and dash with 6 presses each: queue [jump,4], the card lasted 0 s, 2 presses were left over.
  - With no presses the card stays 7 s.

**F1 [medium] The title screen breaks at 800x450.**
- Logo top at y=-26 (cut off). Menu 234-476 px, so Quit is below the window. The footer 'v3.0 · Across the Bay update' (415-429) is drawn over Credits.
- `.title-left` (css/menus.css) has no small-height rule. The DLC block (css/storylog.css:980) adds about 100 px. A save adds Continue as a 7th button.
- Shot: p1_title_800.png. 1280x720 is fine.

**F7 [medium, needs a human run to confirm] d01 'Lot 17': the first chase is very punishing.**
- Once Jay leaves the storage yard, the two Guest Services Sovereigns (HuntDriver, missions.js:428; spawned at dlc-act1a.js:148-149) ram Pip's Drifter every 1.5-3 s at 8-20 m/s. Run p6h: 9 rams in 15 s on the straight at 73 km/h. In one try they pinned the car at the yard exit (-868,-447) for about 40 s.
- In 5 key-driven tries the Drifter (damageScale 0.4) was wrecked 27-88 s after leaving the yard and never reached the truck stop 400 m away.
- My driver also hits traffic and Westgate Parkway's median palms, so this is a flag for a person to try, not proof.
- Assisted run (the Drifter took a tenth of the damage):
  - The truck stop triggered heat 2 and 'Lose Guest Services and the police round the trailer park'.
  - My bot then got stuck and was arrested. The job failed screen reads correctly with 'Press E to retry from the checkpoint'.
- The opening plays well:
  - 'E Start “Lot 17”', the title cards, the auction scene and lot 17 (Space skips each line).
  - The objective 'Get in Pip's Drifter' (the car is 68-73 m from where the scene leaves Jay, about a 25 s walk), then 'F Get in Pip's Drifter'.

**F2 [low] The news notice hides behind the minimap at 800x450.** From the third line of 'New in Vicehaven 3.0' (main.js `_newsTip`, 14 s) the text runs behind the minimap (p1_notice83_800.png). It fits at 1280. It also lands during Dex's first phone call. The lead owns `_newsTip`, so the fix is a layout change or a shorter text.

**F3 [low] Roadhog and Mud Pup wheelies never count.** Their front lifts only around the 0.25 rad line that bikes.js:727 counts. The Roadhog traced 0.23-0.30, its longest run 1.7 s in 8 s of Space. So there is no 'Wheelie!' toast and the 5-second trophy (What's new: 'hold one for five seconds') is out of reach on them. On the Kestrel, Gravel Rat and Nippy it is easy (7.9 s, toast, trophy). Script: p3c.

**F5 [low] Paloma Cove's 'kayak hire' looks usable but isn't.** The README says 'kayak hire'. The prompt 'Ask about the kayaks' says 'paddle out to the end of the jetty and back' (palomacove.js:734, :841), but nothing hires or uses a kayak. Willow Lake's 'Hire a rowing boat $8' does work.

**F6 [low, pre-existing] Every knock-out has the same reason.** It always says 'Knocked out: Take it easy on those drops.' (main.js:413), whatever the cause, such as a wreck or a car fire.

## Verified working (numbers)
- **Pause menu:** 12 buttons fit at both sizes; Enter resumes.
- **Shuttle:**
  - Rides: Sandpiper→Old Paloma $19, 14 min; Old Paloma→Halcyon $38, 26 min; Halcyon→Civic $17, 12 min. Each trip takes 1.9 s.
  - Money and the clock change exactly by those amounts.
  - With $4: 'Not enough cash: the fare is $17.'
- **Vehicles:** the Peregrine reaches 127 km/h in 4 s. The Mesa is flattened to 0.42 by the monster truck. Citybus: '3 passengers on: $9 in fares.'
- **Wonder Wharf:**
  - Stall scores: Ring Fling 145, Crab Bonkers 130.
  - Cabinet scores: Dash 474, Bubble Sub 670, Conga 231.
  - Rides: Dodgems '7 bumps, 74 pts, +4 tickets'. Wheel 114 s, Riptide 66 s, Skyhook about 33 s, Horses 40 s, Helter-Skelter 14 s.
  - Prize counter: 124 → 54 tickets for the voucher.
- **District prompts tried:** auction ($120 'Sold to you!'), driving range ('210 m'), fishing, pony ride, rowing boat, junk skip, solar output, Screen 1, The Kettle, cream tea, eggs, station bell, hopscotch.

## Not covered or rough
- My driver can't finish d01 or make clean drives past every landmark: it wrecks cars on walls.
- The later d01 steps (back to lot 17, the poem, the bedtime blackout) were only covered by the dry-run.
- I didn't climb the lifeguard tower.

No edits outside my notes and this report.
