# PARA-REVIEW notes (code review of 460dd6c; read-only)

## Status
- Step 0: read COMMON.md, PARA.md, PARA-CHECK and PARA-FIX reports.
- Step 1 (done): read skydive.js (all), skycine.js (all), player.js diff, main/input/settings/combat/missions/photomode/achievements/ui diffs, mp-session/mp-puppets/aircraft diffs, audio diff. Scratch diff: scratchpad PARA-REVIEW/commit.diff.
- Working tree has TEX-FIX edits (not parachute); review is of the commit.

## Map
- main.js:1673 timeScale = min(.., skyCine.tick(dt)); _simulate only runs in intro/playing/dialog (not title, paused, photo, map, phone).
- skycine.js: tick 292, _stop 426 (no _sound(0); next tick with !c does it), _sound 954 -> audio.cine.
- audio.js cine(): cineLP on master; _skyAudio swell = _cineK even when !playing (title).
- player.js: teleport 163 resets _sky but not this.parachute / _runOut / skyDoor; respawn 1087 clears chutePack.
- server/room.mjs:765 extra ±1e6; mode 0..10. Wire OK.

## Candidate findings (to verify)
1. Quit to title (pause via lost pointer lock/tab switch) mid-cinematic: audio muffle (cineLP ~600 Hz) + wind roar (skyRoar 0.5*_cineK) stay on the title until a game starts. tick not run on title. CONFIRMED by code (audio.js _skyAudio runs before `if (!s.playing) return`; main.js title case calls audio.update but not _simulate).
2. _runOut not cleared by teleport/frozen (minor).
3. ONLINE freefall + pause menu / full map / phone / photo / chat: mp-session.js:1340 background() runs _simulate with input.held (input.js:314,337 -> no presses, zero move). handsOff (player.js:248) only for this.frozen -> no auto-open -> lands at ~53 m/s: (53-12)*8=328 dmg = dead. Old build auto-opened 0.7 s after bail. Chat (mp-ui.js:454) disables input too. Offline ui:dialogopen (main.js:462) same (state dialog simulates, input disabled).
4. HUD prompt hud.js:650 labelFor('parachute') shows '—' when parachute unbound, though jump then works (player.js:642 _chuteKey). Reached by v3.1 save with jump moved off Space and Space given to another action (settings.js:241-243), or clearing the binding.

## Next
- vehicles.js _jumpOut + aircraft order (_abandoned needs p.parachute before heli _step), mp-world 1451, hud.js, camera.js, humanoid.js, missions chuteOpener/above, aircraft `flying` semantics for the pilotless 3D distance, settings migration/ui conflicts, save.

## Resume (after the usage limit)
- Re-read COMMON/PARA/reports. Verified by code:
  1. CONFIRMED: Esc mid-cinematic -> skycine _press skips but 'pause' not discarded -> pause() same frame -> Quit to title: tick never runs (title case has no _simulate), audio._cineK stays ~1 -> cineLP 600 Hz + skyRoar 0.5 on the title (audio.js:212/232/238). Cleared on next game's first _simulate.
  2. _runOut (player.js:741 set, only decremented in on-foot step 311): left by death/freeze/vehicle within 0.9 s -> he jogs forward by himself later. LOW.
  3. CONFIRMED: online background() input.held (input.js:314/323/337), chat (mp-ui.js openChat input.enabled=false): no auto-open (only handsOff=frozen, player.js:248/670). vtBelly 53 -> (53-12)*8=328 dmg.
  4. CONFIRMED: labelFor('parachute') with [null,null] -> keyLabel(null) '—' (core.js:317); setBinding(any other action,'Space') clears BOTH jump and parachute (settings.js setBinding SHARES only for the pair). Also HUD key label cached by _set('skyKey') -> stale after rebinding mid-skydive.
- Checked fine: mp wire (packWire 1..289, old clients), aircraft _abandoned only with p.parachute within 9 m, goto `above` same as before without it, camera diff, combat gate.
- New candidate: goto `above` passes mid-air (missions.js:2058-2060 no grounded check) -> "Land on the dome" met while passing 6 m over the dome top or in freefall.
- Next: humanoid diff, skydive.js/skycine.js per-frame allocs, save (_autoSave in pause mid-air: what position is saved?), mp respawn, vehicles exit into aircraft while sky.
- Also CONFIRMED: mp-puppets.js:775-776/798 `_lastMode` only set in _skyPose, which _pose never reaches in modes 5/6 (returns at 642-668): t.bail never true -> remote viewers get no bail-out tumble.
- Checked fine (resume): humanoid T is per-call {} (no carry-over), skydive.js no per-frame allocs (geoCache, scratch), skycine allocs only per start (+ a small raycast options literal in _sweep), save (chutePack not saved, respawn clears it; mid-air pos save pre-existing), aircraft drift (police driver 'ai'; offline Jay always the pilot), combat gate, puppet canopy reuse (geometry cached).
- Step 2 done. Report written to docs/dev/reports/PARA-REVIEW.md.
