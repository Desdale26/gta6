# OUTBREAK-REVIEW report

I reviewed wild/outbreak (c84dee6) against 8b89f01. This was a read-only code review, with no browser. I read all three new files (outbreak.js, outbreak-arena.js, outbreak-ui.js), the scoping of outbreak.css, and every hunk in the shared files (main.js, missions.js, ui.js, combat.js, crowd.js, humanoid.js, minimap.js, mapview.js, achievements.js, index.html). I also read the code those hunks rely on: input.js, interaction.js, the player's roof standing, the crowd's update and explosion code, and the save path.

**Overall:** the riskiest areas hold up. I found no high-severity problem. There is one medium (an exploit) and nine lows.

## Checked and sound
- **The story save is safe.** `_autoSave`, `missions.save` and `missions.autoSave` all refuse while the mode is on. After a quit, `autoSave` also refuses at state `title` (missions.js:3513). So closing the tab after Outbreak cannot write the wiped in-memory story. Continue reloads everything (`_resetWorld` + `missions.load`).
- **Nothing is left behind** after quit or Play again. Every arena collider, the cover included, is in `this.cols` (arena.js:722) and goes to flags 0. The items are disabled, the filter, crowd, traffic and police are restored, and the hidden agents and pickups come back.
- **The pause menu** keeps the story's buttons hidden. The game-over screen sets state `paused`, so Esc is harmless there.
- **The crowd shader:** the depth variant is untouched, and `iStyle.w` is reset per slot (`L.infected || 0`).
- **Prices:** every crate weapon id exists, and the ammo price on the label matches the one charged.
- **Multiplayer:** `start()` refuses while it is on, and every hook is gated by `active`.

## Findings

1. **MEDIUM (plausible): a parked van or pickup roof makes Jay untouchable.**
   - **Where:** outbreak.js:1074, 1079, 1106, 1126 (claws, bloater swell and brute charge all need `|dy| < 1.6`); the leash only fires above 6 m (1684).
   - **Why:** Jay can stand on car roofs (main.js:217, vehicles.js:594). About a fifth of parked cars are Mesas (roof 1.89 m) or Porters (2.44 m) (vehicles.js:47, carmodels.js). The build report says parked cars stream into the arena.
   - **Trigger:** climb onto a parked Mesa or Porter inside the fence. The Hungry gather below and never hit him. Only bloater bursts, which measure distance in 3D, can reach him. That makes points endless.
   - **Fix:** let them hit him from below or pull him down, lower the leash height, or keep vans and pickups out of the arena.
2. **LOW: the game-over screen can't be used with a controller.**
   - **Where:** `_showOver` turns game input off (outbreak.js:1757). ui.js:170 only starts pad menus for the pause and Story screens, and outbreak-ui.js has no pad code.
   - **Trigger:** a pad player dies and cannot choose Play again or Quit without the mouse or keyboard.
3. **LOW: a G or D-pad-left press during a wave cuts the next break short.**
   - **Where:** 'lights' is only consumed in the break (outbreak.js:759). Presses stay queued until consumed (input.js `consume`).
   - **Trigger:** press G (or D-pad left) mid-wave. The next break drops straight to 1.5 s instead of 20 s, which loses the buying and repair time.
   - **Fix:** `discard('lights')` outside the break.
4. **LOW: a stale crate prompt.**
   - **Where:** `arena.reset()` (arena.js:818) does not reset `crateItem.label`, which is set at offer time (outbreak.js:1617).
   - **Trigger:** die or quit while the crate is offering a gun, then Play again. The shut crate says "Take the Minigun", and pressing E spends 950 points on a new roll.
5. **LOW: the wrong gate names.**
   - **Where:** GATES[2] has zones [4, 3] and name 'Clocktower Cross' (arena.js:71). Its sign uses `zones[1]` (arena.js:566), so it reads "SECTOR C · CLOCKTOWER CROSS", but sector C is Lamplight Corner.
   - **Also:** the prompt and the banner always use `def.name` (arena.js:578, outbreak.js:1430-1433).
   - **Trigger:** open gate 2 from sector D, or gate 1 from sector D. The banner says "SECTOR C OPEN" (or B) followed by "Clocktower Cross", and the prompt names the sector Jay is already standing in.
6. **LOW: Jay gets credit for kills he didn't make.**
   - **Where:** outbreak.js:1243.
   - **Why:** a bloater killed by another bloater's own burst (source 'bloater', no credit) goes off with source 'burst'.
   - **Effect:** its victims are scored as Jay's and count towards `ob_chain`.
7. **LOW: memory allocated every frame.**
   - **Where:** `_crateStep` builds the 16-entry `POOL` array every frame, even while the crate is idle (outbreak.js:1588). On a pad, `callKey()` → `labelFor()` builds the pad-label object every frame of every break (outbreak-ui.js:204-205, input.js:131).
   - **Fix:** hoist both out of the per-frame path.
8. **LOW: the title is left at night.**
   - **Where:** `_was.hours` is saved (outbreak.js:444) but `_end()` never restores it.
   - **Effect:** after quitting, the title backdrop stays at 23:24 rather than the hour it showed before.
9. **LOW: the Arcade achievements change story completion.**
   - **Where:** the 8 Arcade achievements count towards the story's completion (achievements.js:456-470, weight 18).
   - **Effect:** a player at 100% drops about 1.2% and needs wave 10 and 50,000 points in Outbreak to get it back, although the mode is meant to stay apart from the story.
   - **Also:** the credits (ui.js:1209) and README.md:898 still say 81 achievements; there are now 89. This one is for the lead.
10. **LOW (plausible): a possible shader cost in story play.**
    - **Where:** crowd.js:121 `vRot.w > 0.5 ? rotColour(vCrowd) : vCrowd`.
    - **Why:** GLSL compilers often turn a ternary into a select, which runs both sides. If so, `rotColour` (two 3D value noises, 16 hashes) runs for every crowd pixel in story play too, on the user's Intel graphics.
    - **Fix:** an `if` block, or a `#define` variant, would keep that cost out of story play.

I changed no game or tool files. My only commits are my notes and this report.
