# REL-FIX: the three REL-CHECK findings on the finished v3.3.0 file

All three findings were real and all three are fixed. Nothing is left.

## Findings

**1. What's new says the swim stamina bar is "under the radar" (low): fixed.**
- Checked: `.hud-swim` is `right: 2rem; bottom: 1.8rem` (css/water.css:3-6). On dist at 1280x720 it covers (1100,650)-(1250,693). The radar is at the bottom left.
- Fix: js/ui.js:1231 now says "(the bar at the bottom right)". The same wrong words were in the header comment at js/swim.js:11, so I fixed that too.
- No other copy of the text exists outside the old reports.

**2. The district banner covers the swim stamina box (low): fixed.**
- Checked: hud.css moves `.hud-banner` up for `body.driving` (:1767) and `.skydiving` (:2530), but not for swimming. REL-CHECK's s8 shot shows "HARBOR POINT" drawn over STAMINA.
- Fix, in two parts:
  - js/swim.js `_hud()` (:820-824) adds the `swimming` class to the HUD root while Jay is in the swim phase. It changes only when the phase changes, so nothing is allocated per frame. `_hud(false)` on reset or stop removes it.
  - css/water.css:24-27 adds `.swimming .hud-banner { bottom: 5.6rem; }`.
- The class follows the swim phase, not whether the bar is showing. If it followed the bar, the banner would jump when the bar fades out halfway through the banner's animation.
- Verified on dist (scratchpad REL-FIX/f1.mjs, through vb). I swam with sprint, then showed the Harbor Point banner:
  - Banner (862,575)-(1250,636), stamina box (1100,650)-(1250,693): a 14 px gap.
  - Back on foot, the class is gone and the banner is back at the bottom (bottom edge at 690).
  - 0 page errors.
  - I looked at shots/f1-swim-banner_1280.png: the banner sits clear above the STAMINA box.

**3. README says "eight paints in five finishes" (low): fixed.**
- Checked: tuning.js:119-125 `COLOURS` has 16 colours (plus "Car's own"). `FINISH` has 5 finishes (plus "Car's own").
- Fix: README.md:631 now says "16 paint colours in five finishes". The other counts in the paragraph were already correct.

## Rebundle and tests (all on dist/vicehaven.html, rebundled with --server)
- **Bundle:** 214 scripts, 23 stylesheets, 11.34 MB, server wss://vicehaven-online.bigdgames.workers.dev
- **smoke (TARGET=dist):** 73/73, 799 draw calls
- **save-test (TARGET=dist):** all passed
- **para-test:** 100/100
- **boats-test (touched by fix 2):** 31/31
- **mp-test --file dist/vicehaven.html --only 3,5,16,35:** 49/50. The one failure is case 2 ("no server"), which fails by design when the server is built in, as in REL-BUILD.
- **validate-story:** 0 problems, 1 warning (the old m29 one)
- **Logs:** scratchpad REL-FIX/logs/

## Contact sheet
- Only tile 2 of v330-contact-1.png (What's new, top) shows the changed What's new text.
- Tile 5 (swimming) has neither the banner nor the stamina box in it, so it does not change.
- I retook tile 2 from the finished file with the same steps as REL-BUILD's contact.mjs (title, then the What's new button). The page now reads "stamina (the bar at the bottom right)", with 0 errors.
- I put the new tile at the same place (788x443+806+6). Before that, I confirmed that the old REL-BUILD picture matched that spot exactly.
- The changed pixels are only inside that tile. I looked at the new tile.

## Files changed
- vicehaven/js/ui.js
- vicehaven/js/swim.js
- vicehaven/css/water.css
- vicehaven/README.md
- vicehaven/dist/vicehaven.html
- vicehaven/docs/dev/reports/v330-contact-1.png
- this report, and notes/REL-FIX.md
