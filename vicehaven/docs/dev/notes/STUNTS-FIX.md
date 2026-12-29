# STUNTS-FIX notes (fixer; worktree /home/user/gta6-wild/stunts/vicehaven, branch wild/stunts from 6e3d413)
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/STUNTS-FIX/
Every browser run through /home/user/gta6-wild/vb.
Scope: STUNTS-CHECK findings C1-C6 and STUNTS-REVIEW findings R1-R14 (C2 = R1).

## Status
- [ ] read code
- [x] read code; findings mapped (C1..C6, R1..R14)
- [x] commit 1: stuntphys air (ROLL 7.6, PITCH 5.8/6.0, onset smoothstep(0.05,0.2), finish() on let-go, landing roll tol 1.25, crash dmg 80+11*impact), detach air holdP/holdR + usedP/R, pre() wraps attitude when not Jay's, camera camW reset on gap/other car, pipe lip cap 8+(v-8)*0.1, pipe edge clamps s above lip; resets (GY, streetscore, rampages); busy + oddJobs.shift; dailies MP; mp-puppets prevPitch; rampages kitOf/addGains + combat.load(data, keepWorld), plow/noEnter cleared, wasted cap, impact not counted in kill runs
- f1b sweep (scratch f1.mjs): Twister 24/30 m/s A 0.3-1.4 s -> R1 landed; Colossus+nitro A/D 0.3-1.0 -> R1, S/W 0.5-2.0 -> F1, held 2 s A -> crash. 18 m/s Twister too short (crash if A >=0.5 s).
- NEXT: C5 run-offs, C6 wreck result, R3 gangs (Kings -> Halberd), R6 cash rate, R14 bail, tests
