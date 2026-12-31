# LIFT-FIX: the LIFT-CHECK findings on the roof lifts

Danny: "i didnt get the prompt tho" (the roof lifts, for BASE jumps). LIFT-CHECK found that the lit doors mostly work, but
where a player actually stops, right up against the doors and facing them, there was no prompt. I checked each finding
before fixing it.

## Fixed
1. **(high) No prompt against the doors.** Confirmed in code: the item sat at the ring centre, 2.5 m out, and
   interaction.js dropped anything more than about 110 degrees behind Jay. So once he walked past the centre towards the
   doors, the item was behind him.
   - **js/interaction.js:65**: an item can now set `omni` to skip the behind-Jay cut, for a spot he stands in rather than a
     thing he faces. The score still prefers what is in front.
   - **js/skysports.js:401**: the lift items set `omni: true`. They keep their radius (3.2 m), position, blips and GPS.
   - Verified on src and dist. Walking on W from 12 to 25 m out, the prompt comes up and stays the whole way until Jay stops
     against the doors (0.55 m), facing them. E pressed there takes him up and charges $40, at all three lifts. A grid of 162
     spots (6 distances from 0.6 to 4 m out × 3 offsets across × facing the doors, side-on or away × 3 lifts) shows the prompt
     at every spot.
2. **(high) The committed dist was old.** Rebuilt from /home/user/gta6 with `--server wss://vicehaven-online.bigdgames.workers.dev`.
3. **(medium) The map icon was hard to spot.** js/skysports.js:1622: the tower and arrow now sit on an orange disc with an
   ink rim, so the icon reads on the dark blocks and beside the VICEHAVEN TOWER label. At 1650 `cluster` is off, so Northgate
   One and Ardent Tower no longer merge into a "2" badge at city zoom. Checked by eye at default and city zoom.
4. **(medium) The door was hard to see from more than about 40 m.** There is now an orange beam, 45 m tall, rising from each
   ring and fading towards the top (js/skysports.js:64-65, 673-711, 1240).
   - It shows from 22 m out to the 260 m draw limit. It is hidden closer in, where the door reads by itself, and hidden
     online and on a story job, where the lift refuses.
   - It is alpha-blended, not added on. An additive beam washed out to white against lit towers at night.
   - It costs one draw call per lift in view. Smoke on dist: 811 calls (776 before the beam; this view varies by about 30).
   - The lift shaders are now built while the game loads (js/skysports.js:728). The global precompile skips hidden meshes.
     A probe on the title screen showed all four lift materials built before any door had been drawn.
5. **(low) The GPS pin showed its label twice.** js/mapview.js:2194: a blip's label is skipped when the GPS waypoint at the
   same spot already shows the same text. Checked: one label.
6. **(low) Using a lift ticked "Use a vending machine or the city guide".** js/hud.js:711: that item now ticks only for
   `vending` and `kiosk`, which is what it says. lift-test checks that riding a lift leaves it unticked.
7. **(low) The phone showed no lift row without the wingsuit.** js/skysports.js:1350: the nearest lift's BASE jump row now
   comes after the shop row whether or not he owns the wingsuit. The lift gives him a rig either way.
8. **(low) bundle.mjs always rebuilt dist.** tools/bundle.mjs:22-37: the script takes `--server <ws(s)>` and `--out <file>`.
   Any other argument, or a flag with no value, is refused with exit 2 before anything is written. Checked: `--help` and a
   bare `--server` leave dist untouched (same md5), and `--out` writes elsewhere.

## Rejected
- **(low) Lift toasts hidden behind other cards.** The checker itself says this is the existing HUD stacking (the opening
  caption, achievement and level-up cards), not caused by the lifts. It lasts a few seconds, and the prompt itself is not
  covered. It is a HUD-wide change, outside this fix.
- **(low) A planter on the Vicehaven Tower forecourt.** It is ordinary solid street furniture on the pavement, about 3 m out
  from the podium wall, with a walkable gap along the wall (shot src-B-car-vhtower.png). The rule is that visible things are
  solid. The GPS route comes from the south and never meets it.

## Tests
| Test | src | dist (final) |
|---|---|---|
| lift-test (now 29 checks: walk on to the doors and press E there, the 162-spot grid, the beam, the phone row, the checklist) | 29/29 | 29/29 |
| sky-test | 60/60 | n/a |
| smoke | 73/73, 785 calls | 73/73, 811 calls |
| save-test | n/a | all passed |
| mp-test --only 3,5,16,35 | n/a | 49/50 |

On mp-test, case 2 ("no server") fails by design with the server built in. Case 5 (limo) failed once on the first run and
passed on the rerun.

Contact sheet: docs/dev/reports/lift-contact.png (from dist). It shows each door by day and by night from in the ring with the
prompt up, against the doors (the fix) by day and night, the beam from 45 m by day and night, and the map with the GPS set.

## Still rough
- From 140 m on the streets round Vicehaven Tower, the podium and other buildings hide the beam. It is 45 m tall, against
  towers of 60 m and more. The beam does show from the avenues in front of the doors.
- On the map, when the GPS is set on a lift, the GPS pin covers the lift icon. The label shows once.
- The map tip and phone text still say "stand in the ring". That is still true, and the doors now work as well.
