# JUMP2-REVIEW notes

- Started: read COMMON, PARA. Reviewing git diff f7592e5 (JUMP2-BUILD hunks).
- Diffs saved: scratchpad JUMP2-REVIEW/*.diff. Read eject.js whole, player.js/skycine.js/entry/vehicles/mp-session/talon/aircraft hunks.
- FINDING 1 (high): skycine.js _launchSprings (~600-612): semi-implicit Euler spring w=45, c=90, h=min(dt,0.05) real dt: unstable when w*h > 0.828 (below ~54 fps). spring.js sim: 50 fps -> aim 380 m off; 45 fps -> 5e5 m. 60 fps fine. Launch shot look = c.lookY (_eval 'launch'), and orbit's look0 inherits _lastLook.
- Checked fine: vehicles created once (listeners once); fire/kick/stop/update props lifetimes; stop() on title/new/load (skycine.stop main.js:541, vehicles.clear); resolvePlayer skip (y0 > 0.55h); skyFree blocks guns while riding; MP 'ex' then 'en' benign; canopyCut cached (CUTS) so geometry compare in fire() holds; Talon geo cached per type+colour.
- FINDING 2 (low-med): orbit end retarget wrap skycine.js:1189-1197 (angleDelta vs planned o.a1; view turns >180 deg mid-orbit -> az jumps 2*pi*k).
- FINDING 3 (low): skip/knock/damage kick keeps seat climb ~31 m/s -> +22 m rise (player.js:987, 997-1000, 666; skycine.js:199).
- DONE: report written to docs/dev/reports/JUMP2-REVIEW.md.
