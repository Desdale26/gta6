# MP-FIX-3: fixes for MP-CHECK-3

All five findings were real, and all five are fixed. Logs are in scratchpad/MP-FIX-3/.

1. **High: no kill credit for a player in a car. Fixed.**
   - In a car, the car takes bullets and blasts, as in single player. Only the credit was missing.
   - Now credited: shots at the car you drive (mp-world.js:1271, `carHit` mp-combat.js:397), a nearby blast (mp-combat.js:379), and a ram by another player's car (`_rammed`, mp-combat.js:111).
   - The server counts a hit on your car as a hit on you (room.mjs:1356).
   - Test s1b: rifle fire wrecked Bea's car; both kill feeds said "Ava took out Bea (Mantis AC-7)".
2. **High: spawn protection survived rockets and grenades. Fixed.**
   - Launching or throwing anything, or setting off your own blast, now ends it (mp-session.js:831, :811).
   - Test s3b: protection was off right after each shot, and the shield was gone on the other page.
3. **High: run-overs did nothing, also in single player. Fixed.**
   - Sign fixed at vehicles.js:567. It also uses the speed along the line from the car's centre to the player: a fast car that sank deep into someone in one step pushed them sideways.
   - player.js:366 now sends `player:hitByCar` before the knock-down, so the credit is set before a lethal hit. A protected player takes 0 damage.
   - Test s4: 3 runs out of 3 credited "(a car)" on both pages.
   - Test s5 (single player): a 20 m/s car knocks Jay down (100 → 57).
4. **High: a wanted player's officers on foot were invisible to others. Fixed.**
   - `police.deployOfficers` is now wrapped as player-owned (mp-world.js:368).
   - Test s8: all 3 officers networked; the other page shows them within 2 m, plus their shots. I could see an officer in s8-B.png.
5. **Medium: shops robbed again at once, bags clashing, nobody paid. Fixed, cause found.**
   - Cause: a bag left on the counter at the end of a hold-up vanished for the robber, but the server kept it for others. A bag over 80 m away was put away and never drawn again.
   - Bag ids are unique per player (mp-holdup.js:180), and the server refuses a reused key.
   - A bag the clerk takes back disappears for everyone (holdup.js:1713, `unbag`).
   - A put-away bag is drawn again within 70 m (mp-holdup.js:248).
   - Once cash leaves a shop, or its clerk is killed or fights back, it is shut for everyone for 480 s (room.mjs:1564, mp-holdup.js:437). New joiners are told, and hold-ups there are refused.
   - Claiming a bag from up to 24 m away is no longer a strike, so lag can't get a player kicked.
   - Test s6b: B went 110 m away and came back, saw the bag again, and was paid $370. Afterwards the till was empty on both pages. A bag left behind vanished on both pages.

## Tests
- Server tests: local 71/71, wrangler dev 67/67 (quick).
- mp-test has new checks 31–34. Stage-3 checks pass 32/32, locally and against wrangler dev.
- Full mp-test run: 89/91.
  - Check 30 failed on timing; the test now waits for the hold-up to start and passes.
  - Check 14's CPU limit failed at +1.9 ms.
- smoke 73/73, save-test passed, validate-story 0 problems, dry-run `--dlc` 51/51, `node --check` clean on every file I touched.

## Left
- Check 14's CPU limit fails without my changes too (+2.35 ms on untouched code, this machine).
- Bus passengers getting off (fleet.js:1586) and riders thrown from traffic bikes (bikes.js:1035) are not networked, for the same reason the officers weren't. That is stage 2 and was outside this review.

## Files I edited outside the MP files
js/holdup.js, js/player.js, js/vehicles/vehicles.js, server/README.md, docs/MULTIPLAYER.md, tools/mp-test.mjs.
