# FT-REVIEW notes (play-tester, read-only)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FT-REVIEW/

## Steps
- [x] read COMMON.md, FASTTRAVEL.md, js/fasttravel.js (1082 lines), css
- [x] stop placement / coverage (s1_static.mjs -> s1.json)
- [x] day/night shots (s2_shots.mjs, shots/m_<id>.png) + solidity per stop (clean)
- [x] unlock each by walking (s3): toast + prompt each, achievement 'Next Stop: Everywhere' on 8th
- [x] trips 14 pairs (s3.json, shots/trip*.png): all land on pavement y .15, camera 3.0-3.5 m behind,
      not in a collider, fares $10-59 match rows, clock = minutes + ~2 natural, trip 2.05 s
- [x] refusals (s5, s5b): heat OK (+closes open panel), mission OK (+closes panel on start), challenge
      OK (interaction off), car OK (no prompt), short cash OK. Street-race encounter NOT refused.
- [x] panel kb/mouse/gamepad(fake pad)/Esc/Backspace/x/sizes 640x400..2560x1440 (s4.json) OK;
      map hidden <=700w/<=520h (css media query), list scrolls.
- [x] save/load + old save + no-systems save + new game (s6.json) OK; stats lines OK
- [x] draw calls: medium civic 766 / strand 722; high 1110 / 913; signs mesh = 1 call

## Findings (evidence)
- solidity.mjs on all 8 stop rects (mid +-8 m): 0 ghost, 0 invisible (solid.txt). OK.
- Coverage (20 m grid of land, straight-line to nearest stop): p50 477 m, p90 925 m, max 1646 m.
  Worst by district: haverly 1646 (-1600,-1800), gateway 1472 (-1600,-1160), outskirts/fort ~1030-1080,
  airport-district west end 1010, palomacove 996, redwater west 993. Airport and Halcyon stops are only
  457 m apart; civic-sunreel 635. NW quarter (Haverly Farms, Gateway Park: corn maze, farm shop, long stay,
  cargo, Redline MX, pound) has no stop. -> finding (medium): coverage uneven.
- Static: every landing on pavement y 0.15, not on a road, no collider within 0.5 m. Fronting roads:
  civic Grand Ave, airport Airport Road, strand The Strand, oldpaloma Paloma Way, sunreel Westgate Pkwy,
  halcyon Varsity Rd, sandpiper Sandpiper Dr, redwater Mariner Way. Junctions >=33 m along the kerb.
- Code read: trip sets g.frozenControls only (vehicles read it; player.js does NOT) and close(true) sets
  input.enabled=true -> Jay may be able to act during the 2.2 s trip. TO TEST.

## Findings so far
1. HIGH? Street-race encounter not refused (_why has no g.encounters check, fasttravel.js:549-571).
   s6b: race engaged (finish Wonder Wharf, wager $1000), E at Civic -> panel -> Neon Strand; landed
   with outT 3.95 s, walked 1.4 s -> RACE WON, stats.kinds.race=1, money +1000(+400 rep). Finish
   lane point 23.7 m from strand landing. encounters.js:1712 wins on Jay's position, 10 s out-of-car grace.
2. MEDIUM: Jay not frozen during trip (only g.frozenControls, read by vehicles; close(true) re-enables
   input fasttravel.js:632, 873). s5b walk held: moved 1.2 m before fade, then walked off the pavement
   into Paloma Way during black (y 0 from t=0.95), fades in standing on the road (walk_during_trip_1280.png).
3. MEDIUM: coverage uneven (see above), NW quarter 1.0-1.65 km from a stop; airport-halcyon 457 m.
4. LOW: panel map hidden at <=700 px wide / <=520 tall (css/fasttravel.css:266).

## Later checks (s6b, s7, s7b, s8, s9)
- Big map: grey bus for locked, teal for open; clicking the Sunreel stop icon set GPS
  {x -649.65, z 94, "Sunreel Studios stop"} (shots/bigmap_wp.png). MapKit.LEGEND has both entries.
- Crowd at the fade-in (Sunreel): 11 peds <80 m, 32 <150 m, 22 cars <150 m; same 20 s later. OK.
- Card "Travelling to Neon Strand..." with distance/min/fare (shots/card_mid.png). OK.
- F pressed during fade-out next to a car: walk toward car cut off by teleport, lands on foot. No glitch.
- Night side views (m_night_along.png): board + flag + fascia glow. OK.
- Fire held during trip: no shot fired in headless (no pointer lock), not provable here.
- dist/vicehaven.html rebuilt after last fasttravel.js change (e404c97 after d41d7ab). OK.
5. LOW: big-map tooltip hard-codes "press E" (fasttravel.js:431), shows E for pad players (Y).
Coverage alt (cov.mjs, approx land mask): current >1 km 7.6% of land; west stop moved into Cinder
Creek (-850,-430) -> 3.8%, max 1646 -> 1562.

## Status: review DONE; report sent. Nothing left except FT-FIX (another agent).
