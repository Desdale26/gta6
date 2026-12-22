PARA-REVIEW report (Dec 23)
Code review of 460dd6c. Notes: docs/dev/notes/PARA-REVIEW.md. Scratch diff: scratchpad PARA-REVIEW/commit.diff. No game file touched, no browser used. Line numbers are the working tree's.

PROBLEMS
1. MEDIUM - Online, freefall behind a menu never opens the canopy, so he dies.
   - mp-session.js:1344 background() runs _simulate with input.held. The pause menu, full map, phone and photo mode all use it. input.js:314/323/337 then give no presses and no movement.
   - Chat (mp-ui.js:454) sets input.enabled = false while the state stays 'playing'.
   - Only two things open it by themselves: handsOff (player.js:248, which needs this.frozen) and d20's chuteOpener (offline only, player.js:654).
   - He lands at vtBelly 53 m/s (skydive.js:28). (53-12)x8 = 328 damage (player.js:756) kills him.
   - The old build opened the canopy by itself 0.7 s after the bail.
   - Inputs: online, bail out at 300 m, then press Esc, M or Enter (chat), or alt-tab, within the 8 s fall.

2. LOW-MEDIUM - Quitting to the title during a cinematic leaves the title muffled, with a wind roar.
   - skycine.js:450-451 drops every action but 'pause', so Esc skips the shot and pauses too (main.js:970-977). Alt-tab pauses as well (main.js:501-504).
   - Offline, neither the paused nor the title state runs _simulate, so skyCine.tick (main.js:1673) never reaches _sound(0) (skycine.js:304). toTitle and quitToTitle (main.js:522, 782) reset neither.
   - On the title, audio.update still runs _skyAudio (audio.js:212). Its swell = _cineK (audio.js:232) holds skyRoar at 0.5·k (238), and cineLP stays near 600 Hz (265).
   - It lasts until a game starts. timeScale (about 0.3) is also carried into the next intro.
   - Inputs: Full cinematic, Esc during the jump shot, Quit to title.

3. LOW - Other players never see the bail-out tumble.
   - mp-puppets.js:775-776: _lastMode is only updated inside _skyPose.
   - _pose returns early for modes 5 and 6 (mp-puppets.js:642-668), so _skyPose never runs while they are in the aircraft.
   - So `was === 5 || was === 6` (mp-puppets.js:798) is never true, and t.bail is always false.
   - The remote skydiver goes from the seat straight into the arch.

4. LOW - The HUD shows "—" as the parachute key when the parachute is unbound.
   - In that case the Jump key does the job (player.js:642), but labelFor gives keyLabel(null) = "—" (input.js:136, core.js:318).
   - How it gets unbound:
     - (a) Bind any other action to Space in Controls. setBinding (settings.js:353) clears both Jump and the parachute, because SHARES only covers the pair. Then rebind Jump.
     - (b) A v3.1 settings file where Space belonged to another action and Jump had been moved: the migration nulls the parachute (settings.js:248-249).
   - The label is cached by state and device only (hud.js:649). Rebinding the key from the pause menu mid-skydive leaves the old key showing.

5. LOW - d20's "Land on the observatory dome" is met in mid-air.
   - missions.js:2058-2060 has no grounded check.
   - With above: 7.5, anywhere from 3.5 m below to 11 m above the terrace (y 7.4) within 20 m counts.
   - So it completes while he glides about 6 m over the dome top, or falls past it in freefall.
   - Fix: when step.above is set, require p.grounded.

6. LOW (rare) - _runOut can outlive the landing.
   - It is set at player.js:741 and only counts down in the on-foot step (311).
   - respawn (1087), teleport (163) and a freeze don't clear it.
   - Killed, frozen by a scene or put in a vehicle within 0.9 s of a flared landing, he later jogs forward on his own for up to 0.9 s.

CHECKED AND FINE
- Online wire: packWire gives 1-289 in modes 1 and 10. Modes stay within 0..10. Old clients ignore extra there; new clients treat an old client's extra 0 as a plain fall or a held-straight canopy.
- Puppet canopies: geometry is cached (skydive.js:99), the program is shared, and dispose happens on leaving or getting in.
- aircraft.js _abandoned only acts within 9 m of a player with a parachute. Police use driver 'ai', and offline Jay is always the pilot.
- missions.js pilotless rule: only d20 bails from a job aircraft. Without `above`, the goto check is unchanged.
- Combat and HUD skyFree gates are fine.
- Achievements sky_high is fine.
- Photo mode's canopy hiding is fine.
- Settings: skydiveCine merges into old files.
- Default and v3.1 Space sharing keeps Space for both. The pad's A works for both.
- Saves: nothing skydive-only is saved. respawn clears chutePack on New Game and Continue. A mid-air position save lands him on the surface below, as aircraft saves always did.
- Death, knocks, cutscenes, vehicles and teleports all end the skydive and the cinematic. A mission retry does too, via the next fixed step or tick.
- Per-frame cost: skydive.js has no per-frame allocation. humanoid's T is per call, with no carry-over. skycine allocates per start only (plus a small options literal in _sweep).
