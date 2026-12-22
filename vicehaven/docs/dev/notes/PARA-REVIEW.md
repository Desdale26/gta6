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
