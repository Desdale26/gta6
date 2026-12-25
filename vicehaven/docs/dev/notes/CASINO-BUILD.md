# CASINO-BUILD notes (running log)

Worktree /home/user/gta6-wild/casino/vicehaven, branch wild/casino (from 8b89f01).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/CASINO-BUILD/
Browser: ALWAYS `/home/user/gta6-wild/vb <cmd>`. Boot takes ~15 s.

## Site (decided)
Neon Strand block n_neonstrand_66, its north strip on the Strand: lots l0 (shophouse 4.4 m,
x 991..1024), l1 (shophouse 7.8 m, x 1024..1059) and l4 (shophouse 11.2 m, x 1059..1101),
all z -47..11. Site = x 991..1101, z -47..12 (the Strand's south pavement is z -51..-47,
the road on the west x ~980 is Bayfront? and the Castellane Palace forecourt (l5) is east).
The SOLSTICE night club blade sign stood on l1's face (1040, -47): moved.
Story place neon_strand (1070, -48) is a pavement/street point: unaffected.

## Design
- Gaming floor raised (first floor, FY = KERB + 5); the "vault level below" is the street-level
  podium under it (no underground: Isla Paloma is x > seawallX, ground < -1.4 reads as the sea).
- Grand steps from the Strand up to the doors; service door/loading dock on the west road.
- Interior is its own merged meshes (world.materials.prop / emissiveScreen with the same flags
  as the chunk 'interior'/'screen' surfaces: no new shader programs), visible only near/inside.

## Files (planned)
- js/casino-build.js   plan (claims the lots), the building + interior + colliders
- js/casino.js         VH.Casino world system: interior visibility, doors, people, prompts, blips,
                       stats, save, MP inert
- js/casino-games.js   slots x3, blackjack, roulette (rules, UI overlay, input)
- js/casino-heist.js   the heist: board, preps, crew, finale (quiet/loud), escape, payout, cooldown
- js/data/casino-lines.js  crew and staff lines
- css/casino.css
- tools/casino-test.mjs

## Done
(nothing yet)

## Next
Step 1: building.
