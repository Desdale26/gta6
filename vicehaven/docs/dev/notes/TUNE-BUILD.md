# TUNE-BUILD notes (worktree /home/user/gta6-wild/tune/vicehaven, branch wild/tune)

## Plan
- Chain: **Torque Monkeys** (original). Two shops: Ironside (lot n_ironside_27_l9, parking -309,1401..-245,1459, front s on Foundry Road; big lot: tuning bay + Jay's lock-up garage) and Southgate (a parking lot in f_southgate_40/41, ~21x26..30).
  No story place resolves to any lot in ironside/southgate (probe: places.usedLots had none).
- Files: js/tuning.js (catalogue, prices, apply mods to physics + model, body kits, plates, neon, save helpers),
  js/tuning-audio.js (turbo voice, horn styles via VH.AudioEngine.voiceKit), js/tuneshops.js (shops: plan/build/menu/orbit camera),
  js/garage.js (lock-up: store cars in 4 bays, real parked cars when near; phone "Mechanic" app delivers one), tools/tune-test.mjs.
- Hooks done in shared code (small): carmodels.js (plate anchors, wheelSet style, finishes gloss/metallic/chrome, livery shader in paint + damaged paint,
  setPaint/setWheels/setTint, tintMaterial, fitScan -> B.fit, API trimMaterial/wheelStyles), vehicle.js (powerMul, nitroMul, driftGrip, mods, model.rideY),
  vehicles.js (v.nitroDrain / v.nitroFill), feedback.js (v.smokeTint, neon pool v.neon/v.neonOn, createHorn(v.hornStyle)), fx.js tyreSmoke tint.
- Still to wire: world.js 3.0 lot loop (lot.tune), main.js plan + WORLD_SYSTEMS, index.html, css, ambient.js/places.js skip lot.tune,
  minimap/mapview blips, phone app, achievements, rep perk 'tune' + XP, dailies, radio when.event, settings action 'neon' (KeyU),
  missions.js save/load of the car's mods, MP kind bits (D[4] 16-bit: bit0 police; pack wheels/spoiler/neon/ride/livery).

## Done
- (step 1) carmodels/vehicle/vehicles/feedback/fx hooks (node --check ok).

## Next
- tuning.js
