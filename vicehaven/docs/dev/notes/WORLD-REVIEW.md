# WORLD-REVIEW notes (running log) — the whole-world reviewer (read-only apart from notes + scratch)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/WORLD-REVIEW/
Report goes to docs/dev/reports/WORLD-REVIEW.md (and is returned).

## Steps
- [x] 0 read COMMON, WORLD-REVIEW brief, TOWN-A/B/C reports, TOWN-C notes, LEAD (session 1, Nov 30)
- [ ] 1 walk-up check (stairs/ladders/towers/decks/story rooftop places)
- [ ] 2 solidity (tools/solidity.mjs per district rect + walk-into 40 objects)
- [ ] 3 looks usable
- [ ] 4 emptiness whole map
- [ ] 5 driving
- [ ] 6 draw calls (20 spots, High + Medium)
- [ ] 7 validate-story + dry-run --dlc

## Scripts (scratch WORLD-REVIEW/)
- sol.sh A|B|C|D: tools/solidity.mjs over the 3.0/4.0 district rects in <=520 m pieces -> sol-X.txt/json, sol-progress.txt
- nav.js (in-page A* walk-only planner NAV.plan + real-key walker NAV.walk), probe.mjs (targets: places/spots y>1, stair-cluster tops),
  walkup.mjs targets.json out.jsonl --walk; calls.mjs spots.json out.jsonl (Medium+High, 4 yaws, free-cam high views);
  roads.mjs (solid things in lanes, steps/water in road surface, road ends meeting no road)
- validate-story (node, no browser): 0 problems, 1 warning (m29 book_van, old)

## Findings so far
(none yet)
