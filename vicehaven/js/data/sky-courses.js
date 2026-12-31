/*
 * data/sky-courses.js — the wingsuit ring courses (kind 'wingsuit' in challenges.js).
 *
 * Each course starts in the air: the Cloudbreak Sparrow drops Jay at `start` (x, y, z, yaw)
 * already gliding, the clock starts at GO, and the rings come in order: fly through each
 * one (a ring flown past or round costs `missPenalty` seconds and the next one lights up).
 * Hitting anything, landing or opening the canopy before the last ring ends the run.
 *
 * rings: [x, z, y, r, g] (below). The rings face the way you fly through them (from the one
 * before). marker: the start board on the ground,
 * where E starts the course (the phone's Jobs app and the Cloudbreak counter start them too).
 * Medal times were set by flying each course (tools/sky-test.mjs flies them all with its autopilot:
 * gold is its time plus half a second, rounded up), with the old 2.5:1 glide; at 3.2:1, with GLIDE
 * kept at 0.9 of it, the autopilot flies every course within half a second of those times.
 */
(function () {
  'use strict';

  const VH = window.VH;
  VH.Data = VH.Data || {};

  // Each point: [x, z, y, r, g]. y left null is worked out from the point after it, as if flown at
  // glide g into that point (GLIDE: a little steeper than the wingsuit's hands-off glide of 3.2, so a turn
  // or a slow patch can be made up; a smaller g is a dive). The last ring always has its y, high enough
  // for the canopy (it opens by itself after the finish if he is low: skysports.js).
  const COURSES = [
    {
      id: 'wing_needle',
      name: 'Northgate Needle',
      place: 'Northgate Heights',
      blurb: 'A long dive in from the north, between the Northgate towers through the gap by Ardent Tower, and down past Vicehaven Tower.',
      start: [-200, -1180],
      rings: [
        [-150, -1060], [-100, -940], [-60, -820], [-20, -700], [0, -600], [55, -525], [110, -449, null, 8], [100, -360],
        [40, -290], [0, -205], [0, -120, 40, 9],
      ],
      marker: [-96, -480],
      medals: { gold: 27, silver: 31, bronze: 36 },
      rewards: { gold: 1000, silver: 500, bronze: 250 },
      color: [2.6, 1.2, 0.3],
    },
    {
      id: 'wing_canyon',
      name: 'Grand Avenue Canyon',
      place: 'Northgate → Downtown',
      blurb: 'Straight down Grand Avenue between the skyscrapers, lower with every ring. Hold your nerve and hold it straight.',
      start: [0, -820],
      rings: [
        [0, -720], [0, -620], [0, -520], [0, -420], [0, -320], [0, -220], [0, -130], [0, -50], [0, 30, null, 8],
        [0, 110, null, 8], [0, 190, 40, 9],
      ],
      marker: [12, -430],
      medals: { gold: 23, silver: 27, bronze: 32 },
      rewards: { gold: 1000, silver: 500, bronze: 250 },
      color: [2.4, 0.5, 1.6],
    },
    {
      id: 'wing_bridge',
      name: 'Paloma Bridge Run',
      place: 'Harbor Point → Isla Paloma',
      blurb: 'Over Harbor Point, down Anchor Street and out over the bay, and finish through the window high in the Paloma Bridge\'s first tower.',
      start: [-45, 15],
      rings: [
        [40, -60], [110, -130], [190, -200], [270, -260], [350, -288], [440, -288, null, 8, 2], [530, -288, 38, 7],
      ],
      marker: [300, -276],
      medals: { gold: 17, silver: 19, bronze: 22 },
      rewards: { gold: 1000, silver: 500, bronze: 250 },
      color: [0.3, 1.8, 2.6],
    },
    {
      id: 'wing_turbines',
      name: 'Turbine Alley',
      place: 'Haverly Wind Farm',
      blurb: 'Down over the fields onto the Haverly wind farm, along the line of turbines and in beside the last of the blades. Mind the sheep.',
      start: [-900, -1450],
      rings: [
        [-820, -1530], [-740, -1610], [-660, -1680], [-570, -1730], [-486, -1750, null, 9], [-360, -1736, null, 9],
        [-234, -1730, null, 9], [-108, -1730, null, 9, 2], [18, -1730, 36, 9],
      ],
      marker: [-1030, -1725],
      medals: { gold: 24, silver: 28, bronze: 32 },
      rewards: { gold: 1000, silver: 500, bronze: 250 },
      color: [1.8, 2.6, 0.5],
    },
    {
      id: 'wing_observatory',
      name: 'Observatory Hill',
      place: 'Paloma Heights',
      blurb: 'In over the bay and Paloma Heights, then a steep dive down at the observatory, close past its dome.',
      start: [450, -600],
      rings: [
        [545, -580], [640, -560], [740, -540], [840, -520], [940, -505], [1040, -490], [1110, -478], [1172, -462, null, 8, 2], [1236, -430, 32, 9],
      ],
      marker: [1200, -440],
      medals: { gold: 19, silver: 22, bronze: 26 },
      rewards: { gold: 1000, silver: 500, bronze: 250 },
      color: [2.6, 2.2, 0.4],
    },
    {
      id: 'wing_marina',
      name: 'Lighthouse Line',
      place: 'Coral Marina',
      blurb: 'In from the open sea, the wingtips over the yachts, and a dive down past the Marina Lighthouse.',
      start: [1260, -1330],
      rings: [
        [1160, -1300], [1060, -1270], [960, -1240], [860, -1200], [760, -1160], [690, -1124], [625, -1094, null, 8, 1.6], [560, -1078, 32, 9],
      ],
      marker: [300, -1062],
      medals: { gold: 18, silver: 21, bronze: 24 },
      rewards: { gold: 1000, silver: 500, bronze: 250 },
      color: [0.5, 2.6, 1.9],
    },
  ];
  const GLIDE = 2.88; // (0.9 of the best glide, wingsuit.js WS.ratio: 2.25 when that was 2.5, and the medal times were set then)

  /** Each point's height (from the last ring back, at its glide): [[x, y, z, r], ...] with the start first. */
  function heights(c) {
    const pts = [[c.start[0], c.start[1], c.start[2] === undefined ? null : c.start[2]]].concat(c.rings);
    const out = pts.map((q) => [q[0], q[2] === undefined ? null : q[2], q[1], q[3] || 8]);
    for (let i = out.length - 2; i >= 0; i--) {
      if (out[i][1] !== null) continue;
      const g = (pts[i + 1][4] || GLIDE);
      out[i][1] = Math.round(out[i + 1][1] + Math.hypot(out[i + 1][0] - out[i][0], out[i + 1][2] - out[i][2]) / g);
    }
    return out;
  }
  for (const c of COURSES) c.points = heights(c);

  /** A course as challenges.js runs it: start, marker and checkpoints in its own shape. */
  function course(c) {
    return () => {
      const P = c.points;
      const s = P[0];
      const cps = P.slice(1).map((q, i) => ({ x: q[0], y: q[1], z: q[2], r: q[3], surfaceY: 0, floor: null, bonus: 0, finish: i === P.length - 2 }));
      return {
        start: { x: s[0], y: s[1], z: s[2], yaw: Math.atan2(P[1][0] - s[0], P[1][2] - s[2]), air: true },
        marker: { x: c.marker[0], y: 0.15, z: c.marker[1] },
        checkpoints: cps,
      };
    };
  }

  VH.Data.skyCourses = COURSES;
  VH.Data.challenges = VH.Data.challenges || [];
  for (const c of COURSES) {
    VH.Data.challenges.push({
      id: c.id, name: c.name, kind: 'wingsuit', place: c.place, blurb: c.blurb,
      medals: c.medals, rewards: c.rewards, fallPenalty: 0, missPenalty: 3, color: c.color, course: course(c),
    });
  }
})();
