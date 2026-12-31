# POL-BUILD: roof lifts with the police after you

Danny's request: "also maake it so you can base jump with police aftereyou". The roof lifts used to refuse while wanted. Now
they go up at any heat, the police follow, and the jump off the top is a proper getaway under the game's normal rules.

## How it plays

- **At the door (skysports.js `_ride`, ~1052).** Wanted, E still takes him up for $40. It still refuses on a job, when he is
  short of money (wanted or not) and online. A random line from the concierge or the lift shows as a toast (`CONCIERGE`, ~40),
  e.g. *Concierge: "They pay me nine dollars an hour. I didn't see shit."* The heat stays.
- **Dispatch knows (police.js `RoofChase.start`, ~471; radio cases `lift`/`jumped`, ~1143).** On arrival the radio names the
  tower ("Lobby camera at Vicehaven Tower has him getting in the lift. Concierge says he saw nothing. Units to the roof."). At
  four stars and up, about half the time the line goes to Air One instead. These two lines skip the 5-second radio throttle.
  While he is on that roof (within 45 m of the lift's exit and no more than 40 m below it) the police count him as seen
  (`watching()`, used in the line-of-sight pass ~865), so nobody escapes by standing on a roof.
- **Officers come up the stairs.** Each lift roof now has a **stair hatch** (a steel curb you can step onto, with a lid that
  swings up), 5 m behind where the lift lets him out. It is built once, sits on the roof's slope on Ardent Tower, and has a
  collider and a "Roof hatch" prompt that says it is bolted. After `ROOF.delay` (9/8/7/6.5/6 s at heat 1-5), officers climb
  out of it one every 0.9 s, each taking 0.9 s on the ladder with the humanoid climb pose (crowd.js ~1146 now passes
  `anim.climb`). There are 2/2/3/4/5 of them by heat, and more come if the heat rises while he is up there. The lid is up
  while anyone is on the ladder. A player who runs and jumps at once (2-3 s to the edge) gets away clean. One who dawdles is
  met: unarmed at two stars he is cuffed on the roof; from three stars they shoot, as on the street.
- **On the roof (`RoofOfficerBrain`, ~316).** They use the normal OfficerBrain behaviour to chase, cuff and shoot, plus an
  edge guard (`_edge`): they never step towards a drop of more than 2.5 m, and a sidestep or a crowd shove over the edge puts
  them back on the last spot that was still roof. They also stay on their feet on Ardent Tower's 40° slope. Tested: they stop
  at Vicehaven Tower's open edge and at Northgate One's parapet, and nobody falls.
- **The helicopter.** It already came at four stars. Now it flies over his head (`max(48, his height + 30)` while tracking,
  `max(50, last seen height + 30)` while heading for him), and if it first arrives while he is on a roof it spawns above him.
  Before, it would have orbited 50 m up beside a 240 m roof. In the test it was over the roof with him in its light 9.5 s
  after he arrived.
- **The jump.** Off the edge it is the ordinary skydive, and the wingsuit spreads. Nothing in player/skydive/wingsuit blocks
  this while wanted, and no bust can happen in the air (the bust already needs to be within 1.2 m in height). When the
  skydive starts, the people below "watch the jumper" for 6 s (`jumped`, a short fixT). A second later dispatch reacts to
  what he jumped with: a wingsuit, a canopy or just the drop. After that it is the normal chase:
  - Ground units drive the roads towards where he is heading.
  - The helicopter follows at 90 km/h. The wingsuit (about 35-40 m/s across the ground) pulls out of its 115 m in roughly
    10 s; a canopy does not.
  - A long glide out of sight leaves the search area, as the evade rules require.
- **Clean-up.** Once he has been off the roof for 8 s, or the heat is gone, the roof officers walk back to the hatch and climb
  down it (they are removed at the bottom of the ladder). If one gets stuck short of the hatch, he is removed after 20 s once
  nobody can see him. Anyone more than 200 m from Jay is removed by the crowd's usual distance cull; crowd agents are not
  drawn beyond 115 m anyway. An arrest, a respawn or a new game wipe everything (`reset`).
- **Extras.**
  - New achievement **Elevator Pitch** ("BASE jump off a skyscraper with the police after you", achievements.js 69), plus
    60 Rep on top of the BASE jump's 40 (skysports.js ~804).
  - A README paragraph, "Up a tower on the run" (README ~703).
  - A What's new line (ui.js 1238).

Two small changes to existing police behaviour, both needed for this and harmless elsewhere:

- Officers now judge their 32 m shooting range in 3D (police.js 282). They no longer shoot at a man 240 m above them from
  the street.
- Patrol cars do not drive straight at a man on foot more than 8 m above them; they park nearby and wait (`above`, ~120).
  Before, they rammed the tower's wall and sent officers out under it.

**Left refusing when wanted, on purpose:** the Skylark ride up, Kit's shop and the wingsuit courses. Kit is a business owner
who won't serve a wanted man, and the courses are timed runs that would be wrecked by a chase. The lifts are a building's
service lift with a bribable concierge, so they are the odd one out by design.

## Tests (all on src, TARGET unset, under flock)

- **lift-test: 41/41.** The old "wanted: concierge refuses" case is replaced by "wanted and short of money: still says $40".
  New cases:
  - Two stars up Vicehaven Tower: rides, $40, concierge toast, heat kept, radio names the tower. Officers are out at 8.9 s
    (window 7.5-9.9), stand at y 242.95 on the roof, and nobody falls. He stands still and is cuffed up there, released at the
    precinct with no officers left on the roof and the hatches shut.
  - Two stars up Northgate One: rides and is met. He runs off on the real keys (W, Shift, Space at the parapet): skydive, Q
    spreads the wings, still two stars, Off the Edge and Elevator Pitch, radio "Off the roof of Northgate One in a wingsuit!".
    The officers stop at the parapet (lowest y 233.8 against a roof at 234.5). With the canopy out, both walk back and go down
    the hatch about 16 s later.
  - Three stars up Ardent Tower: three officers stand on the slope.
  - Four stars up Vicehaven Tower: the helicopter is over the roof and tracking at 9.5 s.
  - No page errors.
- **Other suites:** sky-test 60/60, smoke 73/73 (787 draw calls), save-test all passed, para-test 100/100, bikeshot-test 42/42
  (officers firing, after the 3D range change).

## Screenshots (looked at)

pol-hatch-still (an officer climbing out, lid up), pol-heli-still / pol-heli-player (the helicopter over Vicehaven Tower,
officers on the roof), pol-edge-still (Jay at Vicehaven Tower's edge with an officer right behind him), and pol-jump-still /
pol-wing-still (falling past the tower, wings out).

## Rough edges

- The open lid has no collider; it is only up for the few seconds the officers are on the ladder.
- On Ardent Tower's slope the hatch's collider is level with the hatch's middle, so the curb's high side is part of the roof.
- On Northgate One the crown's glass band hides officers standing at the parapet from a camera outside it.
- The README count "128 achievements" (README ~1046) is now 129. I left that shared line alone because another workflow may
  add achievements; the lead should set the number after merging.
