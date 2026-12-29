# BIKESHOT-REVIEW report (code review of cbed9c9..wild/bikes)

I read the whole diff and followed every path that seats someone on a bike: player hitscan, npcFire, aircraft and tank guns, blasts, Jay dying, jacks, crashes and remounts, wobble and topple, Multiplayer shooter and owner sides, and the remote-blast path. I measured suspected problems with three headless scratch runs (real combat.js / feedbacks / npcFire code, run through the browser lock) and changed no game or tool file. Scripts: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BIKESHOT-REVIEW/{review,crew3}.mjs.

## Findings

### R1 (high): Jay's own crew riding pillion shoot him in the back
- **Where:** combat.js:2012 (npcFire trace with `riders = true`) and 2015/2020 (`onJay`). missions.js:110-120 seats the crew at `car.pos + 0.3`. It also fires `npcFire` at hostiles and never turns the crew's `heading`.
- **What goes wrong:** with no gun showing, the muzzle is `a.pos + 0.45 along heading` at about 1.65 m. That point is just ahead of or level with Jay's head sphere. Any shot aimed backwards therefore passes through Jay's rider capsule and is dealt to him as an NPC bullet.
- **Measured** (kestrel, crew frozen at heading 0, 10 pistol shots at a hostile 15 m away in each of 8 directions): **every shot at enemies behind or behind-left hit Jay (10/10 and 10/10)**, at 6.8 HP each. With a random heading per shot it is 7–11 of 400.
- **Before the change:** these rays cleared the 1.15 m bike box and hurt nobody, so this is a regression.
- **Fix:** have npcFire ignore the bike the shooter rides, for example `this.trace(..., a, a.inCar || null, true)`.

### R2 (high): Blasts hurt Jay on a bike twice, and he is thrown from further away than on foot
- **Where:** the bikes.js:1368-1388 'explosion' listener calls `throwJay(v, …, dmg, 'blast')`, which sets `p.state = 'ground'` (bikes.js:1255).
- **What goes wrong:** every blast source then calls `combat.blastDamage` after the event: combat.js:350 (grenade, rocket, charge), aircraft.js:1872 (bombs) and havoc-air.js:1004. That function now sees Jay on foot and knocks him a second time.
- **Measured** (NPC grenade, the same two calls as `_explode`): health lost was
  - 2.5 m: **100.9 on a bike vs 47.8 on foot**, so he dies on the bike (max health 100) and survives on foot
  - 4 m: 71.5 vs 31.9
  - 5.5 m: 41.9 vs 15.8
  - 2 knocks each time.
- **Wider reach:** the listener measures k against `e.radius`, which is 1.2 × the blast radius (feedback.js), and throws Jay out to 0.85 × that (≈1.02 r). That is also further and harder than blastDamage's 3-D radius r.
- **Fix:** let blastDamage deal Jay's damage. The listener should only throw him, either with damage 0 or by marking the knock so that blastDamage skips him this frame.

### R3 (medium, Multiplayer): Remote blasts ignore spawn protection and "held" when Jay is on a bike
- **Where:** mp-combat.js:405 `remoteBlast` returns early for `p.inVehicle`. That branch never checks `protectedNow` / `held()` and deals no damage.
- **What goes wrong:** mp-world.js:1315 then calls `vehicleFeedback.explosion(…, 'remote', 160)`, which emits 'explosion'. The bikes.js listener throws and damages Jay (160·k·0.7) with no protection check. A spawn-protected or held player on a bike is knocked off and hurt by another player's grenade. On foot, the same blast would be ignored.
- **Fix:** skip Jay in the listener when `e.source === 'remote'`, or route that case through `remoteBlast`'s on-foot rules.

### R4 (low, Multiplayer): A missed 'hi' rider hit dents the owner's bike 2.2× (about 10× for a headshot)
- **Where:** combat.js:1689 sends `s.dmg` as kind `rider`/`pillion`. That is the full person damage, with headshot multiplier, not the 0.45 car scale. When `unseat` fails on the owner's side (lag: the rider is already off, crashed or jacked), mp-world.js:1271-1283 falls through to `obj.damage(amount, 'remote', 'bullet')` × HURT 5.8.
- **Numbers:**
  - pistol body hit: 197 instead of 89
  - pistol headshot: about 887 of 1000 (one shot nearly wrecks the bike)
- **Fix:** scale by 0.45 and drop the head multiplier in the fallback.

### R5 (low): Fire never unseats a rider
- **Where:** combat.js fire pools (1946-1956) burn crowd agents and damage vehicles ('fire', ×2 on bikes). A seated kit rider is neither of these.
- **What goes wrong:** a molotov on a stopped bike leaves the rider sitting in the flames until the bike explodes. The BUILD report lists this as a rough edge.

## Checked and fine
- Pooled agents (`crowd.spawn` never returns null).
- No vehicle pooling, so `_burnt`/`aiPillion` never carry over.
- Riders already gone: `unseat` guards. Shot riders never remount (only `throwRider` gives a brain).
- Wrecked or fallen bikes: `riderMask` returns 0.
- Puppets: `riderMask`/`damage`/`explode` guards. Puppet drivers are `null` for player-ridden bikes.
- `mpPillion` excluded from the mask; every bike type has a `pil` seat, so `_traceRider` mode 6 is safe.
- No missions spawn bikes, so `damageScale` is untouched in practice.
- `ridePose` cached; `rayRiders` and `_traceRider` allocate nothing. Per-shot Maps match the existing code.
- Listeners bound once at load.
- npcFire seat-aimed hits land 50/50 on kestrel, roadhog and nippy. Cop hit rate on Jay: 60 of 400 on a bike vs 183 of 400 on foot, so the bike is not a death trap.
- A hidden crew pillion is never a 'rider' target of NPCs.

## Edits
Only this report, its JSON and my notes.
