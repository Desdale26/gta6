# MP-TROUBLE notes (stage 3)

## Status / steps
- Step 0 (done): read COMMON, MP, MP_DESIGN §6 stage 3 + §8, MULTIPLAYER.md, MP-STREETS/MP-FIX-2 reports.
- Step 1 (done): Jay text online. `VH.heroName(full)` in js/mp-profile.js (online: mp.name, else Jay / Jay Mercer).
  Used in chopshops.js (694 Gus text, 840, 844), club.js:490, carnival-arcade.js:5157, carnival-shack.js (cap line,
  shelf, row lines refreshed in render), carnival-midway.js PRIZES (getter for lines naming Jay), main.js unstuck toast,
  mapview.js 'you' hover name, encounters.js bail reasons, properties.js owner sign. mp-session `_castName` sets the
  dialogue cast 'jay' name to ours online (start / R rename / quit restores).
  Left: static UI labels built at boot (mapview 'Centre on Jay (C)', 'Find Jay' hints, photomode 'Jay' toggle, ui.js:61 settings help).

## Plan (stage 3)
- Step 2: PvP core: new js/mp-combat.js (VH.MPCombat = mp.combat): traceRemote, shoot/melee/stun → pv, onPv (checks, damage, PVP_SCALE),
  blasts credited (fx x 'by'), car hits credited, ko → K kill feed, respawn protection (flag 256), anti-farming, hit markers.
  Server room.mjs: pv checks in victimEvent; ko → K; anti-farming counts.
- Step 3: police/heat: tags show stars; NPC stray rounds → pv 'n'; crimes for PvP (hitPed/killPed).
- Step 4: car-jacking players (jk on player-driven car).
- Step 5: hold-ups shared: server locks/crew/bags/$ ; client holdup hooks.
- Step 6: mp-test checks 27+; server/test.mjs check 14; docs; full checks.

## Step 2a (done): server
- protocol.mjs: LIMITS stage-3 (pvpHitMs, weaponHoldMs/GoneMs, farmMs/Kos, holdupMs, bagMs, bagReachM, crewM, shareM, bagMax),
  PVP_WEAPONS [range, rate], ARMED {tankmg:[tank], airgun:[talon,warden]}, HOLDUP_PHASES; hu rate 10/s.
- room.mjs: _pv (victimEvent), serverEvent → _ko / _holdup / _bagClaim, _endHoldup, _holdupSnapshot (welcome.hu),
  locks end on leave and after 3 min, bags expire 3 min. conn.prevWeapon, conn.hitBy, conn.pvRate, this.kos, this.bags.
  Wire: K [killer, victim, weapon, how, farm]; H [store, owner, op, ...]; $ [amount, 'bag'|'share', claimerId, storeId].

## Step 2b (done, untested in browser yet): client PvP
- NEW js/mp-combat.js (VH.MPCombat = mp.combat; index.html tag after mp-world.js): traceRemote (capsule), shoot, vehicleHit,
  meleeTarget/meleeLand, npcTarget/los/npcHit, onPv (victim checks + PVP_SCALE), remoteBlast, _hitByCar credit,
  onDied → ko, onK (kill feed ui.kill, killer's police killPed), hospital() choice, respawned() protection 5/20 s,
  onJack (victim gives car: tk [0,0,nid,jacker]), onHandOver (C [0,0,owner,nid] for players' own cars).
- combat.js hooks: trace (traceRemote), _fireHitscan remote map → mp.combat.shoot, _melee meleeTarget, _meleeLand remote,
  CombatBrain._target(a) npcTarget + _los via mp.combat.los, npcFire remote branch, npcMelee remote branch.
- mp-session: start makes combat (+protect 5 s), quit disposes (and holdups.stop — holdups NOT written yet: this.holdups),
  frame → combat.frame, P flag 256, events pv/K/H/$ (H,$ → this.holdups.event), C [0,0..] → combat.onHandOver,
  vehicleShot remote, _remoteFx x → combat.remoteBlast, respawnTick hospital + respawned, onDied → combat.onDied,
  _hospital split into _hospitals().
- mp-world: hi sets obj._mpByT; jk for our driven car → combat.onJack; _askToEnter: gun in hand → jk, else lift.
- mp-ui: kill(text, mine) + css .mp-kills. mp-puppets tags: '· busy' (mode 8), stars for heat.
- server/test.mjs check 14 (8 asserts: pv pass/drops, rate, K credit, farm, lock/busy/crew, welcome.hu, bag claim+share+heat, end) — PASSES local (16/16 with --quick, 8/8 full).

## Next: Step 3 = js/mp-holdup.js (this.holdups in mp-session; H/$ events already routed to holdups.event(e)).

## Step 3 (done, untested in browser): hold-ups
- NEW js/mp-holdup.js (VH.MPHoldups = mp.holdups; tag after mp-combat.js). Each game poses ITS OWN clerk from the
  robber's 'st' (no networked clerk puppet: departure from §8.6 item 2, document it). Local copy of a clerk being robbed
  by another gets health 100000 (_posed) and hurts → hu hit; end why 1 → local clerk killed.
- holdup.js hooks: busy (lockedByOther), _mp(), mpAddDrop(s, amount, at), _start mayStart, _run crewCovering+runTick,
  _phase safeOpen → safeOpened, _addDrop(where) + dropped(), _updateDrops uses d.at, _takeDrop claimDrop, _takeSafe
  claimSafe, _report → heat, _end → ended, _animateProps remoteState.
- server: end carries why. police.js crime(): allowed online while paused.
- mp-session: holdups created in start (before _rewelcome), welcome(w.hu) in _rewelcome, frame, H/$ events.

## Next: Step 4 = browser test (mp-test checks 27+), then docs, full checks.

## Step 4 (in progress): tools/mp-test.mjs checks 27–31 added (stage-3 block before "13 (part)"; helpers S3.aimAt/me/arm).
- First run `--only 27,28,29,30,31`: 25/27; 27 PvP+feed+respawn+protection PASS, 28 punch PASS, 29 car-jack PASS,
  30 lock+crew+pose PASS, 31 busy PASS; 31 bag never landed within 30 s (debugging).
- Fixed test: 31 counts only 'hold-up' money (Rep level-up pays 'rep'); a non-hero clerk via ho.salt. `--only 30,31` 21/21; 27-29 passed earlier.
- Checks 27–32 all pass alone (32 = rocket blast credited). Fixes after screenshots: snack prompt hidden while posing,
  protected hits glance off (no blood), protection toast at respawn, remote blast damage 200*scale.
## Next: wrangler dev protocol test; full mp-test; smoke; save-test; validate-story; dry-run; docs (MULTIPLAYER.md, server/README.md); report.
- Server tests: local 69/69 (+unit PVP_WEAPONS vs weapons-data 9/9), wrangler dev 65/65 --quick + check 14 full 16/16.
- Docs done: server/README.md §6 stage 3 + budget note; docs/MULTIPLAYER.md "Trouble together (stage 3)" + file table.
- Added P flag 2048 while g._arresting.
## Next: full mp-test, smoke, save-test, validate-story, dry-run --dlc, node --check; then report.
- Full mp-test 85/87: only 22 failed (B had a gun → jacked instead of lift); test 22 now selects fists first; --only 22 passes 18/18.
- smoke 73/73 (780 calls), save-test passed, validate-story 0 problems 1 warning, dry-run --dlc 51/51. Bundle inlines both new
  files (checked, then dist/vicehaven.html restored to the committed build: the lead builds).
## Next: write report docs/dev/reports/MP-TROUBLE.md and hand back.
- DONE: report written to docs/dev/reports/MP-TROUBLE.md and handed back.
