# BIKESHOT: shoot people off motorcycles; bikes aren't indestructible

The user's words (Dec 29): **"make it so you can shoot people off motorcycles and thye arent indestructible"**

Ships in v3.3.0 ("Wild Side update"), alongside the six WILD features (docs/dev/WILD.md). Built in its own
worktree `/home/user/gta6-wild/bikes/vicehaven` on local branch `wild/bikes` (made from the main branch head
cbed9c9 = v3.2.2 code + docs). Commit in the worktree, never push: the lead merges it into the main tree.
Every browser command goes through the lock: `/home/user/gta6-wild/vb <cmd>` (other teams share the browser).
COMMON.md rules apply (adult audience; original IP; DON'T CUT CORNERS; honest reports; LOOK at screenshots).

## What is wrong today (lead's scouting at cbed9c9, verify before relying on it)
- An AI bike's rider is NOT a person: it is a kit mesh on the bike (`bikes.js` riderGeo / `setRider`, pillion too).
  combat.js `trace()` therefore reports the bike as `type 'car'`, and the bullet only dents the bike.
- Player bullets on any vehicle do `dmgAt(false) * 0.45` (combat.js ~1636) against `health` 1000 (vehicle.js
  `damage`), so a pistol needs ~90 shots to wreck a motorbike. NPC bullets do `(w.damage||20)*0.35`.
  Bikes override `damage()` only to soften crashes (bikes.js ~745). That is the "indestructible" feel.
- A rider only comes off from a knock (`crash()` -> `throwRider()` spawns a crowd agent and knocks it;
  traffic riders get a `remount` brain and ride on).

## What to build
1. **Shoot the rider off.** Player bullets (every weapon: pistols, SMGs, rifles, shotguns' pellets, snipers,
   miniguns; headshots count) that pass through the seated rider's body (or the pillion's) hit THE PERSON, not
   the bike. A hit throws them off the bike like a real hit: a crowd agent (as throwRider does) that takes the
   damage through the normal `agent.damage(... 'bullet' ...)` path, so they bleed, ragdoll, die (or, wounded,
   get up and flee / fight back like any shot pedestrian; they do NOT remount after being shot). Kill feed,
   hit markers, the shot sound, wanted level / police reaction and Rep / stats all behave exactly as shooting
   a pedestrian does. The riderless bike carries its speed, wobbles and goes down (the existing
   fallen/topple path), slides, and can hit things. A pillion hit comes off on their own; the rider rides on
   (or panics). Cops / gang riders on bikes (if any exist: police bikes, gang chases, mission riders) must
   behave the same; check every place that seats an AI on a bike.
   - Hit test: cheap. A capsule/box per seated rider that `trace()` tests only for bikes near the ray (no
     per-frame allocation, no raycast against the kit mesh). Torso vs head zones (headshot = existing mult).
   - Shots that miss the rider and hit the bike body still damage the bike.
   - NPC gunfire (police, gangs, other shooters in `_npcFire` ~1947) also hits riders (including Jay on a bike:
     check what happens to Jay today when shot on a bike; he has no car shell, he should take the bullet; do
     not change car behaviour).
   - Melee / thrown / explosions: a blast near a bike already damages the vehicle; make sure a rider in a
     blast comes off (and takes blast damage) rather than staying welded to a wreck.
2. **Bikes are not indestructible.** Bikes take full (or more than full) bullet damage, and a lower effective
   health than cars, so a pistol wrecks one in roughly 8-15 body shots, an SMG/rifle burst in ~1-2 s, a
   shotgun at close range in 2-3 shots (tune to feel right; say the numbers in the report). Damaged bikes
   smoke, then catch fire, then blow up (a smaller explosion than a car: scale the blast radius and damage
   down), throwing the rider if still on. Jay's own bike takes the same rules from NPC fire (keep it fair:
   don't make Jay's bike die from one cop volley; tune and report). Story/mission bikes with `damageScale`
   keep their protection.
3. **Multiplayer:** works or stays as today. Another player riding a bike is a remote puppet: check that
   bullets on a remote rider register as a `remote` hit (their game decides the damage) and that remote
   bikes take damage through the existing puppet path. **No new server messages** (live server accepts
   modes 0..10 only and cannot be redeployed).
4. **Performance:** perf.mjs before/after (spots with traffic: downtown, drive, onfoot); no idle cost,
   no new shader programs, no per-frame allocation.

## Keys
- **BIKESHOT-BUILD**: build it; write `tools/bikeshot-test.mjs` (real shots through the real combat code:
  rider shot off and killed with a pistol headshot, wounded rider doesn't remount, pillion shot off, bike
  wrecked by N pistol shots / a rifle burst, bike blast throws its rider, NPC fire hits Jay on a bike,
  police riders if any, a car's behaviour unchanged, MP remote rider if feasible with mp-test's local server);
  smoke, save-test, mp-test --only 3,5,35, validate-story, perf; screenshots you LOOK at; report with
  suggested What's new text.
- **BIKESHOT-CHECK** (play-test, read-only) and **BIKESHOT-REVIEW** (code review, read-only): findings JSON.
- **BIKESHOT-FIX**: verify and fix every finding, re-run the tests, report.

Notes: `docs/dev/notes/<KEY>.md` (continue from them if they exist). Reports: `docs/dev/reports/<KEY>.md`
(+ `<KEY>.json` findings for CHECK/REVIEW). Leave VH.VERSION, ui.js What's new, README bullets to the lead.
