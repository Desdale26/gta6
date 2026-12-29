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

## Resume (Dec 29 06:20 UTC)
- s3 (braking): Colossus braking from touchdown stops on the landing (x -1152 no nitro, -1124 with nitro): fine. Loop braked from exit stops at z -747..-757: fine. Loop with W held after exit (needed to get round): 48 m/s into the Colossus side at (-1260.5, -698.2), hp 1000->350 (all 3 run-ups). Wall of Death exit with W held: fence at (-1166, -858.5) at 37 m/s, hp 350, combo LOST 864.
- s3 pipe weave plain W: vertical 12.4 m above the 6.5 m lip (y 18.9) - cap formula stuntphys.js:443 gives 10+(v-10)*0.3 m/s.
- s4/s8/s9: wheelie scores (WHEELIE 767 banked). Drift: scores only with W held during the handbrake (pattern A); handbrake without throttle (B) or steer only (C) never passes slip 0.26 below 22 m/s. 14 m/s drifts reach 57-78 pts < 120 minimum -> discarded. Not a bug (design), maybe a note.
- s6/s7 skulls: all 12 reachable on foot (s6 'blocked' were obstacles 15 m out; from 8 m every skull starts from most directions).
- F-b confirmed in code: detach('air') stuntphys.js:378-388 sets wasAir=true, so the takeoff block (air() :115-130) never sets holdP/holdR; airTime=0.6 -> k=1 at once.
- NEXT: s10 park run (arch, medals, pause, death, exit), s11 rampages played, s12 title/new game/save/MP, perf.
