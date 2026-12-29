# OUTBREAK-REVIEW notes

Code review (read-only, no browser) of wild/outbreak (c84dee6) against 8b89f01.

## Progress
- [x] read diff of shared files (main.js, missions.js, ui.js, combat.js, crowd.js, humanoid.js, minimap/mapview, achievements, index.html)
- [x] read js/outbreak.js, outbreak-arena.js, outbreak-ui.js, css scope check
- [x] write report + JSON, commit (done)

## Checked and fine (no finding)
- Story save: _autoSave/missions.save/autoSave refuse while active; autoSave refuses at state 'title' (missions.js:3513), so closing the tab after quitting Outbreak can't write the wiped in-memory state.
- Continue after quit reloads everything (continueGame → _resetWorld + missions.load).
- Arena colliders: every one in this.cols (cover too, arena.js:722-724), flags 0 outside the mode; interaction items disabled.
- Pause menu: story buttons hidden (sp-only, ob-hide on Save). Game over sets state 'paused' so Esc does nothing harmful.
- Crowd shader: depth variant untouched; iStyle.w reset per slot (L.infected || 0).
- Crate POOL ids all exist; ammo prices consistent between label and charge.
- MP: start refuses while MP active; hooks gated by active.

## Findings (draft)
1. MED exploit: Hungry attacks need |dy|<1.6 (outbreak.js:1059,1064,1094,1113); leash only y>6 (1636). Parked Mesa (H 1.89) / Porter (2.44) roofs (vehicles.js:47, carmodels; player stands on roofs main.js:217) → untouchable.
2. LOW-MED: game-over screen has no gamepad navigation (ui.js:170 _padMenus only pause/story; _showOver disables input).
3. LOW: G / D-pad-left pressed during a wave stays queued (input.js consume semantics; only consumed in break, outbreak.js:759) → next break cut to 1.5 s.
4. LOW: arena.reset() doesn't reset crateItem.label → "Take the X" prompt on a shut crate after Play again / new game (arena.js:818-846 vs outbreak.js:1594).
5. LOW: gate 2 sign/label/banner name mismatch (GATES[2] zones [4,3], name 'Clocktower Cross'; sign uses zones[1]='C'; banner uses def.name) arena.js:71, 567; outbreak.js:1431-1435.
6. LOW: bloater killed by another (non-Jay) bloater's burst bursts as 'burst' → kills credited to Jay + ob_chain (outbreak.js:1238).
7. LOW: per-frame allocation: POOL array literal in _crateStep every frame (outbreak.js:1584); callKey()→labelFor() pad table object per frame during breaks (outbreak-ui.js:222, input.js:131).
8. LOW: _was.hours captured but never restored (outbreak.js:443 vs _end) → title backdrop left at 23:24 after quitting.
9. LOW: 8 Arcade achievements count toward story completion (achievements.js:456,470) → existing 100% players drop ~1.2% and need wave 10 / 50,000 in Outbreak; credits/README still say 81 achievements (ui.js:1209, README.md:898).
10. LOW (plausible): crowd fragment shader ternary calls rotColour for every crowd pixel in story too (crowd.js diff) - compilers may flatten.
