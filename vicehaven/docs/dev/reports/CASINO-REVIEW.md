CASINO-REVIEW report (Dec 25): code review of CASINO-BUILD (the Gilded Gull and "The Gilded Cage")
Range: `git diff 8b89f01 wild/casino` (final 1cb96ad), every new file and every shared hunk. Notes: docs/dev/notes/CASINO-REVIEW.md. I changed no game or tool file and used no browser. To check land use and setbacks I ran the city generator in node without a browser (scratch CASINO-REVIEW/layout.cjs, plan2.cjs, inset.cjs). Line numbers are wild/casino's.

PROBLEMS (most severe first)

1. HIGH: a save made during a heist job loads Jay inside sealed staff areas, and keeps the job's heat, clock and rifle.
   - What a save keeps:
     - Casino.serialize stores Heist.serialize, which during a job returns the board as it was before the job (casino-heist.js:1693, `this._pre`).
     - The rest of the save is taken as it stands: Jay's position, the hour, police heat, weapons and armour (missions.js:3451-3477). The heist is not a mission, so the missions.run/_preRun rewind (missions.js:3524) does not apply.
   - What a load does:
     - Casino.load → Heist.load → fail('', 'load') → _cleanup. That clears staffAccess and liftPass and shuts the dock, the gate and the vault (_resetParts, casino.js:629).
     - Then missions.load teleports Jay to the saved position (missions.js:3564).
   - The trap: in the vault level the only ways out are the dock roller door (dockCol F.ALL, casino.js:519) and the staff lift. The lift wants staffAccess or liftPass (casino.js:1055). The staff corridor and the security office upstairs are behind the staff door (staffAccess only, casino.js:592).
   - How to trigger it (quiet): take the staff lift down to the vault level. Pause (pause() autosaves, main.js:768) or wait out the 20 s autosave, then quit to title (quitToTitle autosaves first, main.js:794), then Continue. Jay is in the vault level with every door shut.
   - The loud way does the same after the dock is blown: dockTarget goes back to 0 on load.
   - Quitting to title is the natural way out of a heist going wrong, so this path is likely.
   - The only way out is pause → Get unstuck (main.js:260), and nothing tells the player that.
   - Other things that carry over into the save:
     - _restoreHeat brings back 3-4 stars with no job (main.js:627).
     - The clock stays at 02:30 (casino-heist.js:922).
     - The loud finale's rifle and armour stay (casino-heist.js:960-961).
   - A smaller variant with no job running: after the Sparrow prep, liftPass lets Jay ride to the vault level, and a save made there loads him with liftPass false.
   - Fix: give the casino system a save hook (or a `pos` override) that writes the dock apron or the street (PLAN.dockApron or PLAN.street) whenever Jay is inside the podium, office or corridor and has no access. During a job, write the pre-job position, hour, heat and weapons, as missions do.

2. MEDIUM: if Jay dies or is arrested during a loot grab, he stays frozen after the hospital.
   - The grab sets p.frozen = true (casino-heist.js:1289). Only finishing the grab clears it (1281).
   - player:died / player:arrested → fail → _cleanup (526-558) never unfreezes him. player.respawn/spawn/teleport don't touch frozen either (player.js:158-178, main.js:1711).
   - How to trigger it: on the loud night, start a grab (1.8 s) with security still shooting in the vault. If he is killed, he wakes at Harbor General unable to move. Only pause → Get unstuck frees him (returnToCity sets frozen false, main.js:1628).
   - The same leak happens if the job ends during the finale's 340 ms opening fade (frozen at 918; the timeout returns early at 920).
   - Fix: _cleanup sets player.frozen = false (and clears d.grab) when the job set it.

3. MEDIUM: pausing while seated leaves the table screen over the pause menu, and its key capture breaks the menu.
   - How Jay gets paused at a table: Esc is captured, but switching tabs pauses (visibilitychange → pause(), main.js:505).
   - Casino.update only runs while playing or in dialog (main.js:912, 1768), so ui.hold(paused) (casino.js:1437) never runs.
   - The layer stays open at z-index 28, above .screen (pause menu) at 20 (casino.css:11, style.css:101).
   - Its window capture keydown handler (casino.js:279-304) still preventDefaults and stops every key:
     - Enter-to-resume and keyboard activation of the menu's buttons do nothing.
     - Esc gets Jay up from the table instead (escape() → leave).
   - Resume by mouse sets input.enabled = true while he is still seated (main.js:785), so mouse clicks reach the game again.
   - Pause → Get unstuck from a table: the next update sees him off the stool and calls leave('moved') (casino.js:1452).
     - Blackjack.stop then refunds the whole stake even when the hand is already decided (casino-games.js:967; the dealer's draws are planned at deal time). That is a way to take back a losing hand.
     - leave() then puts him back beside the stool, undoing the unstick.
   - Fix: let pause() and toTitle() close the table (casino.leave('pause') or ui.hold(true)), or check game.state in Overlay._key. Have Blackjack.stop refund only in 'deal' (or settle the hand if the dealer's turn has begun).

4. LOW-MEDIUM (performance): opening the planning board wakes the whole casino 221 m away.
   - The lock-up board (1220, 124) is 221 m from the casino's middle (1046, -12), past SLEEP (190).
   - board() opens a casino menu, which sets casino.session (casino.js:1112). Then `awake = d < ... || !!this.session` (casino.js:1384) turns true.
   - _spawnPeople builds about 43 crowd agents (humanoid models) for a building Jay can't see. Closing the board clears them again.
   - Every open and close of the board costs a burst of model building and destroying, plus per-frame door, wheel and prompt work while it is open. That breaks WILD rule 3 (no cost where the feature isn't used).
   - Fix: only count a session as "awake" when it has a seat (s.spot) or is a heist minigame, not a menu.

5. LOW: the vault level is not drawn from outside when the dock door is open.
   - The dock is part of the vault group (casino-build.js:948-985). It shows only with the camera inside IN or with Jay in the vault level (casino.js:1397-1398).
   - Once the keycard opens the dock (quiet) or the charge blows it (loud, where Jay is told "Stand back!" on Paloma Way), the camera outside sees through the doorway into an empty shell until Jay steps in.
   - Fix: add a "by the dock" case (camera within ~25 m of PLAN.DOCK and dockOpen > 0) that shows 'vault'.

6. LOW: a death during the staff lift's fade brings Jay back at 0 health.
   - ride() uses a 650 ms setTimeout. Its token only guards against a reset or load (casino.js:1074-1085).
   - If Jay is killed in that window, the timeout still calls p.teleport, and teleport sets state 'ground' (player.js:173). isDead is false, so there is no hospital respawn, and he walks about at 0 health after the heist has failed.
   - Where it can happen: the loud night's waves spawn in the lift lobby (casino-heist.js:1143, x 1087-1089, z -0.5..1.3). A Sparrow getaway must use that lift.
   - The Eyes prep's throw-out teleport (casino-heist.js:892-897) has the same untokened shape.
   - Fix: in the timeout, return if p.state === 'dead' (and unfreeze).

7. LOW: the moved SOLSTICE sign floats about 1.3 m off its new building.
   - club(885, -73, 0, ...) (neonstrand.js:860) assumes a wall at z -73.
   - The lot there is a hotel (n_neonstrand_62_l16, x 876..923). Its south front is set back: inset.s = 1.325, so the wall is at z -74.32 (buildings.js:394-398, worked out with the game's RNG in scratch inset.cjs).
   - The blade sign's bracket (z -72.8..-70.6) and the lit door strip (z -72.85) therefore hang in the air in front of the façade.
   - The old spot (shophouse l1) and the Moonwave (shophouse n_neonstrand_64_l9) have no front inset, so they sat flush.
   - Fix: put it on a shophouse front, or move it to z -74.3 with the place entry.

8. LOW: the drill minigame leaks window listeners.
   - _openDrill adds a window 'mouseup' (G.up) and a capture 'keyup' (this._keyUp) every time it opens (casino-heist.js:1568-1571). _closeGame (1475-1489) removes neither.
   - The drill closes and reopens whenever Jay steps away or is hurt (1684-1687). Each time adds two more listeners that hold the old canvas and state, and this._keyUp is overwritten, so the earlier ones can never be removed.
   - Fix: remove both in _closeGame.

9. LOW: during the Eyes on the Prize prep, a drawn gun on the floor gets no reaction.
   - _watchGuns returns while any heist job is busy (casino.js:1268), but the Eyes prep has no gun check of its own.
   - Jay can stand on the floor aiming a rifle at the guards while photographing, and nothing happens until he fires.
   - Fix: skip _watchGuns only for the finale (heist.ownsAlarm()).

10. LOW: roulette streets and six lines can't be bet by keyboard or controller.
    - The cursor lattice in _cursorSpot (casino-games.js:1092-1105) only yields straights, splits, corners, dozens, columns and the even-money bets.
    - Streets (st:) and six lines (ln:) come only from a mouse click under the grid (_hit 1127-1132, _click 1146-1151).
    - WILD asks for mouse, keyboard and controller to all work, and the report says every button is driven by all three.
    - Fix: give the cursor a row below the grid (cy 4.5 or 7) for streets and lines.

11. LOW: per-frame allocation in hot paths.
    - _moveParts builds a closure each frame while awake: this.people.some((a) => ...) (casino.js:578), on the Strand and on the floor.
    - The finale's 'loot' stage runs this._loot.filter(...) and this._loot.some(...) every frame (casino-heist.js:1253, 1261).
    - Small, but COMMON.md forbids it.
    - Fix: plain loops.

CHECKED AND FINE
- **Land:**
  - The plan claims exactly n_neonstrand_66_l0, l1 and l4.
  - The lock-up stands in car park n_neonstrand_67_l4. No store, body shop, gun shop or chop shop planner takes that lot (all run in node). Kerbside parking doesn't use block car parks.
  - The archetype stub is the real ARCHETYPES table (buildings.js:1237).
  - No fixed-coordinate place or pickup lies inside the site except the story place at (1070, -48), which is on the pavement.
- **Old saves and the save format:** load(undefined) gives fresh figures and a fresh board. Field-by-field validation is done.
- **Multiplayer:** the casino is shut and inert there (doors F.ALL, no people, blips, phone items or seats). The heist doesn't update online, and there are no new server messages.
- **New game, title and reset:** they clear the session, menus, lift token, figures and board. Death and arrest end jobs and seats.
- **The games:**
  - Money moves correctly: stakes come off at once, the net goes out in one money:changed at settle, and refunds work.
  - Blackjack: 3:2, double and split costs, split aces, and the dealer stands on 17.
  - Roulette payouts are 35/17/11/8/5/2/1, from rnd(37).
  - The slot's return is computed from its own strips.
- **The interior material:** it has a fixed program cache key, gets no shadows and adds no lights.
- **Achievements and Rep:** the achievement and Rep amounts are sane. UNLOCK_REP 12 is mid-game by rep.js's curve. The host's door (Rep 8 or $25,000) works.
- **Content:** the lines are original and within the rules.

Edits outside my own files: none.
