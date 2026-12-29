# REL-FIX notes

Started. Findings: 1 ui.js swim bar text; 2 hud.css district banner over swim box; 3 README paint count.
- Fixed text: ui.js:1231 + swim.js:11 "(the bar at the bottom right)"; README.md:631 "16 paint colours in five finishes" (tuning.js COLOURS = 16, FINISH 5 + car's own).
- Banner: swim.js _hud toggles 'swimming' on hud root (phase==='swim'); water.css `.swimming .hud-banner {bottom:5.6rem}`.
- Next: headless check of banner vs swim box, commit, rebundle, tests.
- Verified f1.mjs (scratchpad REL-FIX) on dist: swim box (1100,650)-(1250,693), banner (862,575)-(1250,636) clear; on foot banner back at bottom 690, class off. Screenshot looked at.
- Next: commit, run smoke, save-test, para-test, boats-test, mp-test 3,5,16,35, validate-story.
- Tests running in background: scratchpad REL-FIX/run.sh, logs in REL-FIX/logs (done file lists rc).
- Contact sheet: only tile 2 (What's new top) shows the changed text; tile 5 (swim) has no banner/stamina box -> unchanged. Tile 2 sits at 788x443+806+6 in v330-contact-1.png (verified RMSE 0.002 vs REL-BUILD shot). Retake with REL-FIX/whatsnew.mjs, composite over.
- smoke 73/73 (799 draw calls), save-test all passed (dist).
- para 100/100, boats 31/31 (dist).
- mp 49/50 (only case 2, by design with server baked in), validate-story 0 problems 1 old warning.
- Contact tile 2 retaken and composited; report written. Next: commit.
