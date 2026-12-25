# BOATS-CHECK notes (play-tester, read-only, wild/boats from 6c9b379)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BOATS-CHECK/
Every browser run through /home/user/gta6-wild/vb.

## Plan
1. Read boats-test.mjs, marinas.js, swim.js, boats.js API (done when ticked)
2. Own play script: swim (dive, crawl, sprint, tread, ladders, climb out), boats (each type, planing, aground, collisions, wake hop), races, police boat at 3 stars, hire, death/arrest/pause/quit to title/old save in water
3. perf.mjs on the builder's spots
4. MP check 5 boat case
5. Report + JSON

## Findings (evidence)
(none yet)

## Step 1 done: p1 (save/load, death, pause, arrest) — scratch p1.mjs/p1.log, shots in /tmp/vicehaven-shots/p1-*
- Save swimming → load: back swimming at the spot. OK.
- Save aboard Thunderchild on open water → load: back aboard, drives. OK. Aboard a moored Riptide → load: one boat, no twin. OK.
- Killed swimming → hospital, state ground, no swim left. OK. Pause/resume swimming OK.
- FINDING: arrested while swimming 2.4 m below the seawall: an officer on the boardwalk (y 0.1) 1.6 m away cuffs him (Jay y -2.4); police.js _updateBust on-foot branch has no height check. "Suspect in custody" (p1-E-cops).
- nit: every boat boarding (incl. climbing back aboard your own boat from the water, a paid hire) counts carsStolen++ (main.js:441-442) → Joyrider farmable. Pre-existing pattern for bikes too.
- Shots in headless go to /tmp/vicehaven-shots (SHOTS_DIR set after import is ignored: ESM hoisting).
