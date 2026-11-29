# VICEHAVEN — Wonder Wharf funfair: fix, play-test, fix

Read docs/dev/COMMON.md first.

The user's words: "i want every carnivak game to work and be fun and playable DONT CUT CORNERS", and about the arcade: "my guy the arcade machines look terrible make there be fewer and little mini games in them".

## What exists (all built and tested by earlier builders)
Wonder Wharf is on the Neon Strand (js/districts/neonstrand.js builds the structures). The fair system:
- **js/carnival.js** (`VH.Carnival` → `game.carnival`, `game.carnival.play(id, opts)` is used by DLC missions — keep it working): prompts, tickets, results rows, the API notes at the top.
- **js/carnival-rides.js**: six rides, each walking Jay to the gate, seating him, running the ride and walking him off: `dodgems` (90 s v six AI cars), `riptide` (roller coaster), `wheel` (Wonder Wheel, pause at the top), `skyhook` (drop tower), `helter` (helter-skelter: climb the stairs, slide on a mat), `carousel`. Esc gets off at the next safe stop.
- **js/carnival-midway.js** + **js/carnival-games.js**: eight stalls in the north-west corner: grabber (The Golden Grabber), shoot (Sharpshooter Alley), hoopla (Ring Fling), cans (Tin Can Tumble), striker (The Bell Ringer), crab (Crab Bonkers), duck (Hook-a-Duck), hoops (Boardwalk Hoops). How-to card, one player or "challenge a friend" (R), two goes, a named winner.
- **js/carnival-arcade.js**: Arcade Row, a hall with 8 modelled cabinets (7 uprights and a sit-down Seafront Sprint), each a mini-game on its own canvas screen with attract mode, rules card, 1–2 players, tickets and a top-5 initials table: dash (Boardwalk Dash), sprint (Seafront Sprint), sub (Bubble Sub), stack (Lighthouse Stack), catch (Catch of the Day), serpent (Serpent Supper), reef (Reef Rebound), rhythm (Crab Conga). Screens redraw only near the hall and in view.
- **js/carnival-shack.js**: the Prize Shack (plush, a cap Jay wears, armour, a voucher, Wharf Gold paint, the giant crab at 600 tickets), four fair achievements, the phone's Wharf app.
- **The Golden Grabber** (outside the hall): its top prize can never be won (the claw slips; teddies can be won) and it is gone once DLC d19_golden_grabber runs or is done. Keep its place, model and that behaviour.
- css/carnival.css, js/carnival-audio.js.

## Known problems (found by the lead and the last play-tester; fix them all)
1. **Arcade Row looks empty from the doorway** (the biggest one): a huge bare carpet with the 8 cabinets small against the far walls (the tester measured the cabinets at 1.3–1.6% of the picture from the three doors, the nearest 14–17 m away, the hall 907 m², nobody playing). Make it read as a busy, full little arcade from the door, day and night: bring the cabinets into the middle (a centre island back to back, the rest in clusters near the door) and/or close off the back half with a partition (a party room or the ticket-redemption counter with its own lit sign), add mid-floor dressing (a token machine, a photo booth, a kiddie ride, standing signs, rope barriers) and a few people playing and watching. Keep every cabinet playable with its prompt, colliders matching, and the doorway draw calls in budget (they were 999–1,050 at medium; aim lower).
2. **Tin Can Tumble is too easy and too short**: both a careful player and an expert hit the maximum (270 points, 27 tickets, every tin in 15–20 s) every time. Give it a proper skill curve and a sensible length (for example more rounds, a moving shelf or wind, harder tins at the back), so a good player scores well but rarely perfectly. Check every other stall's spread too (good / novice / random) and fix any with no ceiling or no floor.
3. **Hints**: the stall and ride hint lines wrap to two lines at 800 and 960 px wide, and at 800×450 the cabinet screen's frame covers the lower half of the arcade controls line. Make them fit at every common window size (800×450 to 1920×1080).
4. **Draw calls over 1,000 at medium**: the arcade doorway and inside the hall (about 1,000–1,100), the coaster station (about 1,119) and the Riptide queue (about 1,096). Bring them under 1,000 without losing looks.
5. **Moving parts the collision audit flags**: the carousel horses (neonstrand.js ~1132) and the parked dodgem cars (carnival-rides.js ~73) can be walked through. Make them solid where Jay can reach them (or block the way to them in a way that reads clearly).
6. **Rough edges in the rides**: the helter-skelter chute is still a square beam (make it a proper curved chute that matches the slide), the carousel riders are the seated figure (make them sit astride), Esc on the helter-skelter and Skyhook does nothing while the caption says you're getting off (make what happens match what it says), and after the dodgems Jay is auto-walked about 37 m for 18 s to the exit while the results card closes after 7 s (shorten the walk or keep the card).

## FAIR-FIX1 — fix the known problems
Fix items 1–6, each verified with screenshots and replays before the next (item 1 first). Then the full checks in COMMON.md.

## FAIR-REVIEW — the play-tester
Play the whole fair as the user would, through real key presses: every ride by day and night (with Esc, while wanted, with a car driving in), every stall and cabinet as a good, a careful and a random player (scores and tickets), two players, the Prize Shack (earn, spend every prize, not enough tickets), the Golden Grabber before and after d19, saving and loading mid-ride, mid-stall and mid-cabinet, the phone's Wharf app, the hints at 800/960/1280/1920 wide, draw calls at the doorway, inside the hall, the coaster station and the midway (high and medium), and `tools/solidity.mjs 800,-300,1000,180` in small rectangles. Report only real problems with evidence (numbers, file:line, screenshots you looked at). Severity high = broken or not fun at all; medium = clearly wrong or a brief item missing; low = polish.

## FAIR-FIX2 — fix what the play-tester found
Verify each finding (they can be wrong), fix every real one including the lows, re-run what proves each, then the full checks in COMMON.md.
