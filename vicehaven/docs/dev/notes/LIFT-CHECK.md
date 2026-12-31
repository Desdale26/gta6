# LIFT-CHECK (read-only check of LIFT-BUILD, commit 1aed0b6)

WHERE YOU ARE: done; report delivered to the lead.
- Scripts + shots: /tmp/claude-0/s/691957024189/scratchpad/lifts/LIFT-CHECK/ (a-map, b-edge, c-vis, d-quit, e-door, f-perf .mjs; shots/).
- Fresh bundle: scratch lifts/LIFT-CHECK/bundle/vicehaven.html (bundle.mjs has no --out and ignores unknown args, so
  `node tools/bundle.mjs --help` overwrote dist; restored from git straight away).

FINDINGS
- HIGH: no prompt where a player stops. The item is at the ring centre (skysports.js:398, L.at 2.5 m out, :64) and
  interaction.js:65 drops items behind Jay (facing < -0.35). Facing the door, the prompt shows only 5.7..2.5 m from the
  door; from 2.4 m in to the doors (he stops at 0.55 m) nothing, and E does nothing. Same on src and bundle, all 3 lifts.
  lift-test.mjs walk() stops at the first prompt frame, so it never sees this.
- HIGH (release): committed dist/vicehaven.html is still v3.3.0 without the doors (Danny plays dist).
- MEDIUM: map icon small, grey, no rim; at default zoom half under the "VICEHAVEN TOWER" label; the Northgate pair
  clusters at city zoom. The door is hard to see from more than about 40 m (behind palms, small against the towers).
- LOW: duplicate "Roof lift: ..." label beside the GPS pin; tutorial "vending machine / city guide" ticked by the lift;
  the toast hidden under achievement cards; phone row only with the wingsuit; planter blocks the forecourt from the west.
- OK: GPS route ends at the ring; prompt while walking up from every side; ride, rig, $40, notify; clean skydive and
  wingsuit from all 3; wanted / job / money / car / online; save+reload; quit -> Continue / New Game; night, storm;
  +4 draw calls per door in view.

NEXT: nothing (read-only). The fix is for a builder: put the item at the door (door + n*0.8, radius about 4.2) or let
skyLift items ignore facing, and extend lift-test to stand against the doors facing them.
