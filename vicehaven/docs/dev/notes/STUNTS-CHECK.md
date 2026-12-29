# STUNTS-CHECK notes (play-tester, read-only; worktree /home/user/gta6-wild/stunts/vicehaven, branch wild/stunts @43016c9)
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/STUNTS-CHECK/
Every browser run through /home/user/gta6-wild/vb.

## Steps
- [ ] read code (streetscore, stuntphys, rampages, stuntpark, test tool)
- [ ] play scripts: street score, park (kickers, loop, pipe, wall, Colossus, funbox, scrap), session medals, rampages (3 kinds), break attempts (death, arrest, pause, title, save/load, old save, MP)
- [ ] solidity, perf (same route as builder)
- [ ] report + JSON

## Findings
- (s1, s2 done; scripts + logs in scratch STUNTS-CHECK/: lib.mjs helpers (GETIN, TRACE, DRIVE autopilot by keys). SHOTS_DIR must be set on the command line.)
- Run-ups are NOT a problem: W+Shift(nitro) drifter 0->30 m/s in 2.8 s; loop from a standing start at the north fence works (enters at 31-34 m/s).
- F-a pipe: at nitro speed (34-40 m/s) car goes 15 m above the lip (y 21.4); diagonal near the south end it flies out of the pipe (detach 'air' at s>L) and lands outside from 20 m: hp 1000->200, crash landing (s2 PIPE vireo).
- F-b detach('air') leaves S.holdP/holdR at 0 -> W still held from the pipe/wall becomes nose-down input at once: pipe exit -> flips 1, crash (s2 PIPE vireo ev).
- F-c Colossus run-out: lands 35-39 m/s, 42 m flat to the east fence x -1065.6: W held -> fence at 48-52 m/s, drifter hp 965->315, vireo 850->200 then exploded, Jay knocked out (s2 MEGA, shot s2-mega-vireo). TODO: test braking from touchdown, no nitro.
- F-d loop exit (x -1260.5 southwards) at 41-48 m/s points at the Colossus side 116 m away. TODO: braking test.
