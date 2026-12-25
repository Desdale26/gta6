# TUNE-FIX notes (worktree /home/user/gta6-wild/tune/vicehaven, branch wild/tune)

Fixing TUNE-CHECK (94c75a5) and TUNE-REVIEW (a1183cc) findings. 12 distinct findings:
- R1/C1 try-on saved free (tuning.js _preview / missions save)
- R2/C2 chopped jays car towed home (chopshops _refuse/_swap, garage _towHome)
- C3 save in a bay car duplicates it (garage serialize + missions data.vehicle)
- C4 stored car culled after sitting in it (vehicles exitVehicle role abandoned, traffic cull)
- R5/C5 resetCars deletes stored cars (main.js resetCars, garage _watchInside splice)
- R3/C6 delivery at kerb lost on save (garage serialize)
- R4 lock-up stores mission / odd-job / King car
- R6 respray undone (tuning baseOf / respray:done)
- R7/C8 bike tyres (bikes.js _mu0)
- R8 horn try-on voice stays (tuneshops _honk, feedback.js)
- R9 stored cars spawned behind shut door within 150 m (garage NEAR)
- R10/C7 U on foot queued (tuning.js consume neon)

## Progress
- started: read COMMON/WILD, made notes.
