# REL-BUILD notes (v3.3.0 Wild Side update release)
## Status
- [x] 1 version strings  - [x] 2 What's new + notice  - [x] 3 About + README  - [x] 4 check+commit (prep commit)
- [ ] 5 bundle  - [ ] 6 tests  - [ ] 7 contact sheet  - [ ] 8 perf
## Log
- started; no earlier notes.
- Read all team BUILD/FIX reports and WILD-MERGE/BIKES-MERGE/CHECK/REVIEW/FIX. Precedent: 61270b3 (v3.2.0, new update name:
  top section = new things; previous top becomes "Also new in v3.2: ..." sub-heading) and 796f9bd (v3.2.2 prep).
  ui.js What's new ~1218-1300; About para ~1211 (credits 'This build'); main.js NEWS_KEY l.29, _newsTip ~1430; core.js VERSION l.24.
- Facts checked in code: boats.js 8 types (patrol incl.); marinas.js races gold 169/118/147/30.5 s, pay up to $1,200/$1,100/$1,800/$500, hire $8 row/$6 kayak;
  casino Gilded Room Rep 8 or $25,000; heist UNLOCK_REP 12 + visit, take $400k-$2M after cuts, cooldown 2400 s;
  tune 12 rims/6 horns/7 neon/5 finishes, Rep perk 10% at 6/17/31, lock-up $40,000 4 bays, Dee $500; sky wingsuit $6,500, rig $250,
  ride-up $300, lift $40, 6 courses; jetpack J/Space/Ctrl/Shift 34 m/s, 400 m; outbreak x8, break 20 s, crate 950, G or T;
  street score x10, $1/40 pts cap $2,500, purse $3,000 +$400/min; GY medals 15k/40k/80k pay 500/1500/4000; rampages 12, Halberd+Salts, $2,000-3,500, all +$25,000;
  achievements 128 (Water 9, Casino 11, Arcade 8 not in 100%).
- Steps 1-4 done: core.js 24/26, main.js NEWS_KEY + _newsTip text, ui.js What's new (13 new items, v3.2.x items moved under 'Also new in v3.2' with v3.2.2:/v3.2.1: labels), About para, README (bullet, controls tables, 4 city paragraphs, achievements 128, checklist 14 items, known limitations). Committed as v3.3.0 prep.
- Step 5 done: bundle (214 scripts, 23 stylesheets, 11.34 MB, server baked in). headless.mjs now takes TARGET=dist (team tests on dist).
- Step 6 running: scratchpad REL-BUILD/run-tests.sh (logs in REL-BUILD/logs/, summary.txt). mp-test uses --file dist/vicehaven.html.
- smoke dist: 73/73, 778 draw calls. Contact script: scratchpad REL-BUILD/contact.mjs (shots/ , contact.log), launched through vb alongside the test queue.
- Results so far (dist): save all passed, para 100/100, boats 31/31, casino 59/59, tune 42/43 (fail = Rep level 5->6 mid-purchase gave the Rep-6 10% perk on tyres+susp; test expects list price; game right) -> rerun later, sky 60/60, outbreak 43/43.
- Contact run 1 looked at: all good except wingsuit segment crashed him into Northgate (my T.press('jump') isn't Space in the air: use 'parachute'), jetpack shot spoiled by the respawn, rider shot hit the pillion (kept as 15a). Rerun of swim,wing,jet,bike launched (contact2.log).
- Seen: Dispatch radio card (dialogue.radio) carries across quitToTitle into Outbreak (not cleared by hud.clearTransient) - minor, report it.
- Test queue done: smoke 73/73 (778 calls), save all, para 100/100, boats 31/31, casino 59/59, tune 42/43 (rerun running -> logs/tune-rerun.log), sky 60/60, outbreak 43/43, stunts 45/45, bikeshot 42/42, voice 93/0, mp 49/50 (only case 2, by design), validate 0 problems 1 warning, dry-run --dlc 51/51.
- The altimeter seen in the jetpack shot was the HUD panel mid CSS fade (checked dbg-jet3: hidden after renderOnce). Not a bug.
- Final shots: contact3.mjs (jetpack fresh, rider shot stills, burning/charred wreck). Next: montage, perf.
- contact sheets written: docs/dev/reports/v330-contact-1.png, -2.png (2400x1932, 11 tiles each). Next perf.
- perf run 1 (3.2.2 first): docs/dev/perf/rel-3.3.0.md. Running reverse order -> rel-3.3.0-rev.
- perf rev done (rel-3.3.0-rev). downtown dist slower in both orders (+1.9, +4.3 ms); running downtown-only tiebreak rel-3.3.0-downtown (3.2.2,dist,src,3.2.2,dist).
- Steps 6-8 done; report written; committing release.
