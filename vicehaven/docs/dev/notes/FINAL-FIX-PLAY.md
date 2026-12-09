# FINAL-FIX-PLAY notes (running log) — fixer for the 8 FINAL-PLAY findings
# (F0 M map _drawFull, F4 carnival key queue, F1 title 800x450, F7 d01 chase, F2 news notice vs minimap,
#  F3 Roadhog/Mud Pup wheelie, F5 kayak hire, F6 knock-out reason)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FINAL-FIX-PLAY/
Review: docs/dev/reports/FINAL-PLAY.md, notes/FINAL-PLAY.md (reviewer scripts in scratchpad/FINAL-PLAY/: lib.mjs, env.mjs, p*.mjs).
Report -> docs/dev/reports/FINAL-FIX-PLAY.md (and returned).
Other agent at the same time: FINAL-FIX-WORLD (owns district/world/vehicle-shadow/landmark files WORLD-FIX touched:
oldpaloma, coralmarina, sunreel, outskirts, carmodels, vehicles.js, dlc.js places, dlc-act3b...). palomacove.js is NOT one of theirs.
Do not edit core.js VERSION, ui.js _buildWhatsNew, main.js NEWS_KEY/_newsTip, README top.

## Session 1 (Dec 9) — HEAD c588e34
- [x] read COMMON, FINAL, FINAL-PLAY report + notes, FINAL-FIX-WORLD notes
- [x] F0 minimap.js update (~:1755): `if (this._fullOpen) return;` (was this._drawFull(), gone since fcf1e7a moved the map to
  mapview.js; mapview.frame draws via updateFull from main.js _mapFrame/_drawGameplay). Doc comment updated.
- [x] F4 carnival.js: Session._poll discards the queued presses of every ACTIONS key (read as held edges there; called in _begin x2
  and every _run frame, before def.update -> nothing stale at _release). Results card now holds Jay (frozen+keepPresses,
  interaction off; card {t, held, armed}); first 0.5 s drops interact/jump/crouch; then E / Space / A / C-B / a fresh move key
  (armed once move keys are up: dodgems' held W doesn't close it) / Esc / 7 s / death close it. _closeCard frees Jay unless a
  session or a scene (g.frozenControls) has him, discards interact/jump/crouch. _begin closes a lingering card first.
  t4.mjs (frozen clock, DOM keys): crab/shoot/dash/hoopla: 1 session, charged once ($3/$1), card stays (7 s with no keys),
  fresh E/Space close it with no new go, no money, no hop; held W keeps it, fresh W closes; Esc closes, no pause.
- [x] F1 menus.css: @media (max-height: 640px) and (max-height: 520px) title rules after .title-footer (smaller logo / DLC
  block / buttons, footer room). Measured (t1.mjs, setContinue on/off): 800x450 new: logo 42-89, Quit 347-378, footer 424;
  +Continue: logo 25-71, Quit 365-395; 1024x576, 800x500, 800x600, 1366x768, 1920x1080 all fit, no overlap, no scroll;
  1280x720 identical to before (logo 84-165, Quit 593-636). FOUND my own bug (t1c.mjs): overflow-y:auto in the 640 rule made
  overflow-x auto too, and the 520 px column clipped the logo ('VICEHAVEI') at 1366x620 / 1536x600 / 1920x640 (a laptop
  browser with toolbars). Fix (session 2): base .title-left is now width:auto (min-width min(520px,100%), max 100%),
  padding 2.6rem 1.2rem 2.6rem 7vw (symmetric: centring unchanged), safe center (center fallback) + overflow-y auto at
  every height -> also fixes the pre-existing 1280x720 at 150% interface text (logo top was -63, Quit below the window,
  no scroll). t1c: 16 cases (8 sizes x text 1 / 1.5): no sideways overflow; 150% scrolls from the top. Shots t1_*, t1c_*.

## Session 2 (Dec 9, after the limit) — HEAD 054268a (lead committed session 1)
- [x] F3 bikes.js:660-662,729: `upAt = 0.6 * s.wheelie` for the steer cut and _wheelieT (comment corrected session 2). Nothing
  else reads 0.25 (grep wheelie: only bikes.js; achievements.js:270 takes e.time >= 5). t3.mjs on runway 09/27 (x -985,
  z -1438..-1462, heading east), F to get in, W to 7 m/s, Space held 6 s, then 3 taps of 0.7 s:
  Roadhog upAt 0.18, range 0.23-0.30, counted 5.9 s (old line 1.7) -> 'Wheelie! 5.9 s' + trophy; Mud Pup 0.19, 0.24-0.32,
  5.9 (old 2.2) -> toast + trophy; Kestrel 0.30 / 5.8 (old 5.9), Gravel Rat 0.43 / 5.8 (old 5.9), Nippy 0.21 / 5.9 (old 5.9):
  unchanged, first counted after 0.2-0.3 s as before; taps: no toast, no trophy on all five.
- [~] F7 d01 chase. Verified (t7.mjs: E at the marker, Space through scenes, W to the Drifter, F; reviewer's drive.mjs):
  the Drifter spawns at the cinder_storage place (-898,-424) yaw 0 = facing INTO the yard (gate x -910..-886 on the fence
  z -431, Starview Road z -440 behind it); the hunters (-950/-975,-438) start 2.5 s after F. Reviewer's driver from there:
  4/4 tries pinned in the yard at (-912,-410) (40-60 low-speed shoves each, 120 s); backing out first then its route: 3/3
  wrecked (palms on Westgate's median and shoves); on-the-road waypoint driver (STYLE=road, backs out, z -436.5 east,
  x -640.5 south): try 1 a ~10 m/s ram kicked the Drifter from 85 to 118 km/h into traffic (halcyon 247 + kerb 143),
  wrecked in 24 s; try 2 reached the truck stop in 29 s with 664 hp. Direct ram damage is only ~30-40 hp (cap 10 m/s,
  missions.js:564); the kick from a 2250 kg Sovereign into a 1180 kg Drifter is what wrecks it. Real (medium).
  Plan: d01's Drifter faces out of the gate (heading PI on its spawnCar step), HuntDriver options for d01 only
  (head start, contact speed, back-off) via the spawn entry -> HuntDriver(engine, v, opts), kept across checkpoint retry.
  FIX (session 2): missions.js HuntDriver(engine, v, opts) — opts {start, ram, back} from the spawn entry's `hunt`
  (kept in the checkpoint snapshot: cars[id].hunt; restore passes c.hunt); `_ram2` replaces the 100 in the contact cap,
  `_back` the 0.9 s ease-off (bumpCool max(2.2, back+1.3): defaults unchanged); with opts, lane mode (dist > 45) also
  caps closing speed (_capClosing, k 10) so it can't arrive at 30 m/s. dlc-act1a.js: gsEasy() = hunt {start 4, ram 7,
  back 1.8} for d01's two drivers; the Drifter's spawnCar gets heading: Math.PI (nose out of the gate).
  docs/mission-format.md spawn row documents `hunt`. Tests t7.mjs (env: OLD=1 runs the HEAD worktree in scratch/old,
  STYLE=road, MAXKMH, DELAY, NOTRAFFIC, PLACE, TRIES, FULL, ASSIST); sum7.py summarises.
  Results: NEW road 85 km/h: truck stop in 24 s, 0 GS damage. NEW slow newcomer (idle 3 s, crawl out, 60 km/h, traffic):
  3/5 fresh tries reached (hp 258/661/921), hunters still close to 2-8 m, 3-14 shoves (mostly 6-9 m/s). OLD same style:
  0/6 (stuck in the yard / pinned). OLD placed on Starview at 73 km/h: 5/6 clean (lane-mode hunters cruise ~63 km/h).
  Reviewer's driver NEW: wrecked by its own traffic hits (953 vs 46 from GS).
  NEXT: FULL runs (assisted + reviewer's driver), dry-run d01, then F2, F5, F6.
- [x] NEW (found proving d01): E on the fail screen within 2.3 s of an arrest -> the retry put Jay back in the Drifter,
  then main.js arrested()'s real-time timeout pulled him out to the precinct (-34,-375) with the job running
  ('Get back in Pip's Drifter', the car 860 m away). t8.mjs (g.arrested() in the chase, E at 850 ms real time).
  Fix missions.js tryRetry: while game._arresting, return true and retry from a 100 ms interval once it clears.
  After: E at 850 ms and at 3550 ms -> in the Drifter at (-898,-424), 'Get out of Cinder Creek...' (shot t8_after).
  Assisted full run (t7F: Drifter damage x0.04 as the reviewer's; chase driven with keys; police cleared after 60 s
  if not lost; a taxi to the storage gate for 'Go back to lot 17', then keys into the aisle; scenes by Space):
  'JOB COMPLETE / LOT 17 / +$1,500' (shot t7F_assist_full_end).
  Reviewer's driver unassisted on the fix (t7G, 5 tries): 2/5 reach the truck stop (848, 798 hp); the 3 others wrecked or
  stuck by its own hits (traffic 867, median palms 259+178+36s); GS took 0-53 per try. Before: 0/12 (reviewer 5, mine 7).
- [x] F7 done (dry-run d01 with the final checks). NEXT: F2, F5, F6.
- [x] F2 (layout only; _newsTip text untouched). Verified t2.mjs (real frames between steps): at 800x450 the news card
  is 39-263 px but the stack was clipped at 144 (max-height floor 7rem) and the radar (111-321, later in the DOM)
  covered it. Fix: css/hud.css:1759 the stack keeps its max-height as the line older cards are trimmed at, but no
  overflow:hidden and z-index 1 (the newest card shows whole, over the radar, while it lasts); js/hud.js notify trim
  never removes the newest (first) card (headless found an older card's late rAF removing a newer tall one).
  After: 800x450 the whole 9-line card readable over the radar's top (shot t2_news_800x450); 1280x720 unchanged
  (news 39-263 + 'Welcome back' 271-350, radar from 381); 1280x720 at 150% text: whole card 59-392 (was cut at 216).
- [x] F5 palomacove.js:734 the hut is now kind 'coveKayak', 'Hire a kayak' $6; PalomaCoveLife._kayak (after the
  constructor) pays like Willow Lake's rowing boat and narrates the paddle out past the jetty end and back (5 sights,
  'in circles for the first bit' the first time), 'Not enough cash: A kayak is $6 an hour.'; the old 'Ask about the
  kayaks' coveInfo lines removed. t56.mjs: prompt 'E Hire a kayak $6' (DOM too), 3 hires $340->334->328->322 with
  3 different sights (5.3 s real-time cooldown between), $3 -> not enough cash.
- [x] F6 main.js:413 player:died reads e.source: fall (unchanged text), explosion (still inside: get out with F),
  blast, fire, bullet, melee, car (hit by a car), crash / an AI car (thrown off the bike), bail, else 'You ran out of
  health.' t56.mjs: each of the 10 sources gives its own line.
- NEXT: final checks (node --check, smoke, save-test, validate-story, dry-run --dlc), then the report.
- dry-run --dlc: 51/51 runs passed (45 jobs) in 219 s, d01 included. validate-story 0 problems (1 old warning m29).
- Final checks: node --check on all 8 touched js files ok; validate-story 0 problems; dry-run --dlc 51/51; smoke 73/73
  (with the hud.js trim change). save-test then FAILED 'a note says the job will start again': my hud.js rule (never
  trim the newest card) let Gus's phone text, added in the same frame on Continue, push out the 'left off' note.
  REVERTED js/hud.js to the original trim (the lead had committed it in 2abc938, so the revert is a diff now);
  save-test all passed; t2 800x450 news card still whole over the radar (CSS alone does F2). Smoke re-run on the final
  state in the background (smoke2.out).
- Smoke re-run on the final state (hud.js reverted): 73/73. Report written: docs/dev/reports/FINAL-FIX-PLAY.md. DONE.
