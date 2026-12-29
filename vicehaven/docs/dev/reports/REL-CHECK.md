# REL-CHECK: the finished v3.3.0 file, checked as the player gets it

**Verdict:** ready to ship. I found 3 small problems. None of them breaks anything:

- 2 wrong lines of text (one in What's new, one in the README).
- 1 HUD overlap that lasts a few seconds.

Every new feature started, played, ended, paid and saved, both from a New Game and from a loaded save. Across 12 browser runs there were 0 page errors and 0 console errors; the only console messages were GL performance warnings.

## What I checked
- **The file:** dist/vicehaven.html at b9ff7a7, opened from file:// in headless Chromium through `vb`.
- **Clicks and keys:** New Game, Continue, Save game, Arcade, Play Outbreak and the board card were real button clicks. Everything else used the real key bindings (`T.press`/`T.hold`) or the real keyboard.
- **Saves:** I saved with Pause → Save game, reloaded the page and pressed Continue.
- **Scripts and pictures:** scratch `REL-CHECK/s1-s8*.mjs` and `REL-CHECK/shots/`. I looked at every picture I mention.

## Findings (all low)
1. **What's new → Swimming says stamina is shown by "the bar under the radar". It isn't there.**
   - The bar sits bottom right: `.hud-swim` has `right: 2rem; bottom: 1.8rem` (css/water.css:3-6).
   - Measured at 1280×720 it covers (1100,650)-(1250,693). The radar is bottom left.
   - Pictures: s8-swim-sprint, s8b-sprint.
   - Fix: say "bottom right" (js/ui.js, the Swimming item).
2. **The district banner covers the swim stamina box.**
   - Both sit bottom right. hud.css moves the banner up for driving (:1767) and for skydiving (:2530), but not for swimming.
   - Swimming into a new district, "HARBOR POINT / WHERE THE BOARDWALK MEETS THE BAY" is drawn over STAMINA for about 4 s (s8-swim-sprint).
3. **The README's Torque Monkeys paragraph says "eight paints in five finishes". The shop has 16 paint colours** (tuning.js:119-124, plus "Car's own").
   - I checked the other counts in that paragraph against tuning.js and they are right: 12 rims, 4 spoilers, 3 bonnets, 3 kits, 5 liveries, 7 neon colours, 3 tints and 6 horns.

## Play results (New Game, then a loaded save)
- **Title and menus:**
  - Title: "v3.3 · Wild Side update".
  - What's new, Credits/About (128 achievements), all 5 Settings tabs and the Arcade screen all open, and Esc goes back.
  - Pause menu works. Multiplayer menu opens with no errors.
- **One-time notice:** the Wild Side card shows after 20 s of play and sets `news-v3.3.0`.
- **Edge:** with Edge's user agent the title reads "Running in Microsoft Edge ✓", with no errors. It is the same Chromium engine; I couldn't run real Edge here.
- **Live Multiplayer:** the connect to wss://vicehaven-online…/play got in ("Vicehaven 1 · 1 player"), then Leave Multiplayer went back to the title. 0 errors.
- **Boats and swimming:**
  - Dive off the seawall and swim; Riptide 61 km/h.
  - Lagoon Sprint: gold, paid. Rowing boat $8.
  - Saved while swimming; after Continue he is still swimming and the record is back.
  - From the save: Shift stroke, Willow Lake Slalom gold, paid.
  - My autopilot crashed into the Marina Run's jetty berths. Raycasts show every race leg is clear, so I don't count that as a game fault.
- **Casino:**
  - Walked in (43 people). Slot, blackjack and roulette all settled by the exact net.
  - $25,000 gets you into the Gilded Room.
  - Rep 12 after playing: Dolores texts, the board opens, and the Eyes prep can be clicked, done and handed in.
  - Everything was back after Continue, and the tables played again.
  - I did not play the heist finale myself. casino-test (59/59 on dist) covers it.
- **Tuning:**
  - Ironside: engine $2,700 (the Rep discount is right). Lock-up $40,000, and a car left in it is kept.
  - After Continue: the car, the lock-up and the money are all back. Southgate wheels; Dee's delivery $500 with the tune kept.
- **Sky:**
  - Wingsuit bought for $6,500; ride up for $300 to 943 m. Q spreads it at 155 km/h; W dives to 203 km/h; canopy and landing fine.
  - Roof lift $40 and a BASE jump.
  - Grand Avenue Canyon gold from New Game, and Northgate Needle gold from the save.
  - Rocket pack taken from the observatory crate. On the real keyboard: J, Space climbs 31 m, 34 m/s boost, Ctrl sinks, J cuts it.
- **Outbreak:**
  - Title → Arcade → Play. G starts wave 1, and I cleared it with real fire presses.
  - Death shows OVERRUN, the stats and the top-10 table. Quit goes to the title.
  - The story save was untouched (wingsuit, jetpack, record and money all as saved).
- **Stunts:**
  - Loop scores "LOOP THE LOOP" and the combo banks. A drift scores.
  - Gravity Yard run gold, 142,500 points, $8,900 paid.
  - Cut! Print! rampage done with real fire; guns handed back.
  - All 12 skulls can be walked into, at least from 2 sides.
  - All of it was back after Continue and replayed.
- **Bikes:**
  - A Kestrel rider came off after 2 presses and stayed off.
  - The bike caught fire at the 12th press and was wrecked at the 13th. That is from New Game and from the save.

## Already known, not repeated
- REL-BUILD's notes on the title's "Plus a new story" card and the DISPATCH card.
- Two Multiplayer-screen issues are older than this release (mp-ui.js is unchanged since 796f9bd):
  - At 1280×720 the Back/Play buttons are half cut off until you scroll the panel.
  - Esc does nothing while the name field has focus.
