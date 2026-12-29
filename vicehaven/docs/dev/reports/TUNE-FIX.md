# TUNE-FIX report (worktree /home/user/gta6-wild/tune/vicehaven, branch wild/tune, ce42a41..HEAD)

I checked all 12 distinct findings from TUNE-CHECK (94c75a5) and TUNE-REVIEW (a1183cc). All 12 are real, and all 12 are fixed. The fix scripts are in scratch TUNE-FIX/: fix-shop.mjs, fix-shop2.mjs, fix-horn.mjs and fix-lockup.mjs, with their logs. tune-test.mjs now has 12 regression checks for them ("the holes").

## Findings
1. **R1/C1 (high): a part only tried on was saved, so it was free.** Fixed. While the menu is up, it puts the paid-for set on `v._paid` (tuneshops.js:732, cleared at :761). `Tuning.paid(v)` (tuning.js:314) gives the paid mods and the base colour, and the save uses it (missions.js:3455) as the lock-up does (garage.js:298). Test: try on the Mk IV, then Quit and Continue. Engine null, top 55, money unchanged. A part that was bought is still saved.
2. **R2/C2 (high): a car sold at a chop shop was towed home, an infinite money loop.** Fixed. `_swap` clears `v.jays` before `V.remove` (chopshops.js:927). Result: towed 0.
3. **C3 (high): saving while sitting in a bay car duplicated it.** Fixed. `serialize` skips the bay car Jay is sitting in, because the save already holds it as `data.vehicle`. Each entry now saves its bay number. `load` puts each car back in its own bay, and older saves go in order (garage.js:511-546). Test: after Continue there is 1 Vireo (Jay's) and the Halcyon is in bay 0. When he gets out it is kept again. When he drives out it is out.
4. **C4 (medium): a stored car was culled after Jay sat in it and walked off.** Fixed. While a car is still in its bay and Jay is not in it, it stays `persistent` with role `parked` (garage.js:245). Test: still kept with 2 cars after walking 170 m.
5. **R5/C5 (medium): resetCars (a job retry) deleted every stored car.** Fixed. A bay car that is removed but not wrecked is recorded and kept, and it is parked again next time (garage.js:229). Test: reset leaves [2,2].
6. **R3/C6 (medium): Dee's car waiting at the kerb was lost on a save.** Fixed. `serialize` saves a pending or waiting delivery. `load` brings it again (`again`, and the delivered count is not raised again: garage.js:434). Test: saved as halcyon and brought again 84 m away.
7. **R4 (medium): the lock-up stored job cars, odd-job cars and the King of the Road car.** Fixed. It skips `missionOwned`, role `mission`, `keep`, `storyName` and `encounter` cars (garage.js:253). Test: none stored.
8. **R6 (low): a respray was undone at the next visit.** Fixed. `respray:done` also updates `_tuneBase.color` (tuning.js:724). Test: green 2795594 is kept after a revisit (shot r6-green).
9. **R7/C8 (low): bike tyres did nothing.** Fixed. `apply` updates the bike's `_mu0`, and `baseOf` takes the base from `_mu0` (tuning.js:333). `applyLook` keeps `_mu0` the same for remote cars. Test: Kestrel riding mu is 1.375, 1.458 and 1.554 with stock, sport and slicks.
10. **R8 (low): a horn only tried on stayed on the car.** Fixed. I also found that the try-on honk was overwritten every frame by `v.horn = inp.down('horn')`, so it was mostly never heard. Now `v.honkT` holds the horn down for 0.7 s, or 2.2 s for the musical horn, in game time (vehicles.js:209, tuneshops.js:888). The horn sound is rebuilt whenever `hornStyle` changes (feedback.js:287). Stock honks too. Test: each tried horn makes its own sound, and after Done the street honk is stock.
11. **R9 (low): stored cars were spawned behind the shut door within 150 m.** Fixed. NEAR is now 50 and FAR 70 (garage.js:30). The door opens at 22 m, and the cars are seen from about 32 m. Cost measured at perf.mjs's Ironside spot, 75 m away with a full lock-up of 4 tuned cars: now 0 spawned, 614 calls, 686k tris, 560 ms. The old behaviour, forced: 4 spawned, 625 calls, 703k tris, 600 ms. I looked at shot tunefix-door-open: both cars are in their bays when the door is up.
12. **R10/C7 (low): U pressed on foot flipped the neon later.** Fixed. `inp.discard('neon')` runs when Jay is not in a vehicle (tuning.js:745). Test: neon stays on, and U in a car still toggles it.

Also fixed: a car left in the lock-up goes to the nearest free bay (`_freeBay`), so it comes back where it was parked.

## Tests (run2, after a machine reboot, each through vb)
- tune-test: 43/43, 0 page errors.
- smoke: 73/73, 787 draw calls.
- save-test: 26/26.
- mp-test --only 3,5,35: 46/46.
- node --check on every file I touched: OK.

## Perf (perf.mjs high; v3.2.2 → branch; frame ms, calls)
| Spot | Frame ms | Draw calls |
|---|---|---|
| downtown | 11.7 → 11.3 | 834 → 819 |
| ironside | 9.2 → 8.8 | 608 → 616 |
| southgate | 11.0 → 12.8 | 759 → 782 |
| drive | 9.7 → 9.8 | 643 → 647 |

Southgate's p95 was 39 ms in that run. A rerun of the branch gave 11.8 ms with p95 13.8. The spike was in sim and render together, and earlier it appeared at downtown instead: that is noise from the machine, not a hitch. The table is in docs/dev/perf/tune-fix.md.

## Screenshots looked at
- tunefix-door-open: door up, 2 cars in their bays.
- tunefix-c3-after-continue: Jay in the one Vireo, the Halcyon in its bay.
- r6-green: the respray kept on a revisit.
- tunefix-door-jay.

## Left
Nothing.

## Files
chopshops.js, garage.js, missions.js, tuneshops.js, tuning.js, vehicles/feedback.js, vehicles/vehicles.js, tools/tune-test.mjs. missions.js and the vehicles files are shared with other teams: their edits are small and local.
