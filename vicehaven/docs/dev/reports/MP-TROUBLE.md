# MP-TROUBLE report: stage 3, trouble together

**Built**
- **Server** (room.mjs, protocol.mjs):
  - `_pv` drops impossible hits: the gun not in hand for 0.3 s, the shooter down or away, out of range, faster than the gun fires (`PVP_WEAPONS`), a tank or jet gun without that vehicle, or an NPC the sender doesn't own. Every tenth dropped hit is a strike.
  - `_ko` → `K` kill feed. Credit only goes to a player who hit you in the last 10 s, or was within 150 m. The third knock-out of the same player by the same player in 3 minutes is flagged as farming.
  - `_holdup`: one lock per shop, the crew, shop state to players nearby, bags, heat, and the end (with a reason).
  - `_bagClaim`: the first claim from within 4 m wins. The crew within 60 m share it; anyone else keeps it all (`$`).
  - `welcome.hu` tells late joiners about hold-ups under way.
- **js/mp-combat.js (new):**
  - Other players are capsules in `combat.trace`. Bullets, stun shots, punches and the tank/jet guns send `pv`; the victim's game checks again and works out the damage (`PVP_SCALE`, armour applies).
  - Blasts and run-overs are credited to whoever caused them.
  - Our NPCs' rounds hit other players (`pv` kind 'n'). An NPC provoked by another player fights that player.
  - Knock-outs: `ko`, the kill feed (top right), the hospital away from the attacker, 5 s spawn protection (20 s if farmed). The killer's police treat it as `killPed`.
  - Car-jacking: F at another player's car with a gun in hand (without a gun, F still asks for a lift).
- **js/mp-holdup.js (new):** shared hold-ups.
  - **Differs from §8.6: no networked clerk.** Each game poses its own copy from the robber's state. That copy can't die on your screen; your hits go to the robber's clerk.
  - Covering the clerk puts you in the crew. Bags and the safe are claimed through the server, and the crew gets the heat.
- **Hooks:** combat.js (trace, hitscan, melee, `CombatBrain._target(a)`, `npcFire`/`npcMelee`); holdup.js (11 small hooks, `mpAddDrop`); police.js (crimes count online behind the menu); mp-world.js (jacking a player's car); tags show stars and "busy"; P flags 256 (protected) and 2048 (arrested). docs/MULTIPLAYER.md has the full list.
- **Jay online (MP-FIX-2's loose end):** `VH.heroName()` (mp-profile.js) is your name online, Jay offline: chopshops.js:694 (Gus), :840, :844, club.js, carnival-arcade/shack/midway, main.js (unstuck toast), mapview.js, encounters.js, properties.js. Lines spoken as Jay carry your name (`_castName`).

**Verified**
- **server/test.mjs:** local 69/69 plus a unit check that `PVP_WEAPONS` matches weapons-data.js. wrangler dev: 65/65 (`--quick`), and check 14 in full 16/16. Check 14 is new (8 asserts).
- **mp-test:** checks 27–32 are new. The full run was 85/87; the only failure was check 22, which I then fixed and re-ran (18/18).
  - Check 22 failed because B had a gun, so F now takes the bike. B puts the gun away first now.
  - 27: pistol shots with real keys take 100 → 79.6 per hit, through to a knock-out. "Ava took out Bea (Kestrel 9)" shows on both pages. B comes back at the hospital $50 poorer and protected; A sees the shield flag; shots at B do 0.
  - 28: a punch took 23.
  - 29: car-jack, same nid, positions agree.
  - 30–31: lock, crew, posed clerk, second robber refused. The bag appears on both pages and is split 185/185.
  - 32: a rocket blast is credited.
  - Check 14 (cost): 963 draw calls, +0.6 ms.
- smoke 73/73 (780 calls), save-test passed, validate-story 0 problems, dry-run `--dlc` 51/51, `node --check` on every touched file. The bundle inlines both new files.
- **Screenshots I looked at:** mp-27-ko-A, mp-27-protected-B, mp-29-jacked-A, mp-30-holdup-B.
  - These showed a "Buy snacks" prompt during someone else's hold-up and blood on hits against a protected player. Both are fixed.

**Left or rough**
- **Each game's own:** Fort Breakwater's soldiers (their shots never hurt other players) and fire damage between players.
- **Built but not tested (no mp-test check):** NPC rounds hitting another player, an NPC targeting another player, and tank/jet guns. mp-bots has no PvP mode.
- **Labels built at boot still say Jay:** mapview's "Centre on Jay" and "Find Jay", photo mode's "Jay" toggle, and ui.js:61 (settings help).
- **Rejoin mid-hold-up:** the server ends that player's lock, so the hold-up carries on only locally.
- **Balance:** `PVP_SCALE` and the remote blast (200 × scale) are tuned from the design targets, not from real play.

**Edits outside my own files:** the game files above, css/mp.css, index.html (2 tags), main.js and mapview.js (1 line each), server/README.md, docs/MULTIPLAYER.md, tools/mp-test.mjs. dist/ is untouched.
