/*
 * data/sky-courses.js — the wingsuit ring courses (kind 'wingsuit' in challenges.js).
 *
 * Each course starts in the air: the Cloudbreak Sparrow drops Jay at `start` (x, y, z, yaw)
 * already gliding, the clock starts at GO, and the rings come in order: fly through each
 * one (a ring flown past or round costs `missPenalty` seconds and the next one lights up).
 * Hitting anything, landing or opening the canopy before the last ring ends the run.
 *
 * rings: [x, y, z, r] (r: the ring's radius in metres; 8 if left off). The rings face the
 * way you fly through them (from the one before). marker: the start board on the ground,
 * where E starts the course (the phone's Jobs app and the Cloudbreak counter start them too).
 * Medal times were set by flying each course (tools/sky-test.mjs flies them all).
 */
(function () {
  'use strict';

  const VH = window.VH;
  VH.Data = VH.Data || {};

  const COURSES = [
    {
      id: 'wing_needle',
      name: 'Northgate Needle',
      place: 'Northgate Heights',
      blurb: 'Thread the gaps between the Northgate towers, then drop into Grand Avenue. The towers do not move.',
      start: [-150, 330, -760, 0.35],
      rings: [
        [-110, 288, -660], [-62, 242, -560], [0, 200, -520], [8, 160, -430], [110, 120, -380],
        [96, 88, -290], [0, 62, -230], [0, 40, -140, 9],
      ],
      marker: [-96, -480],
      medals: { gold: 23, silver: 27, bronze: 33 },
      rewards: { gold: 1500, silver: 800, bronze: 400 },
      color: [2.6, 1.2, 0.3],
    },
    {
      id: 'wing_canyon',
      name: 'Grand Avenue Canyon',
      place: 'Northgate → Downtown',
      blurb: 'Straight down Grand Avenue between the skyscrapers, lower with every ring. Hold your nerve and hold it straight.',
      start: [0, 400, -800, 0],
      rings: [
        [0, 372, -700], [0, 338, -600], [0, 300, -500], [0, 262, -400], [0, 222, -300], [0, 176, -200],
        [0, 128, -110], [0, 90, -30], [0, 62, 50, 8], [0, 40, 130, 8], [0, 24, 210, 9],
      ],
      marker: [12, -430],
      medals: { gold: 21, silver: 24, bronze: 29 },
      rewards: { gold: 1500, silver: 800, bronze: 400 },
      color: [2.4, 0.5, 1.6],
    },
    {
      id: 'wing_bridge',
      name: 'Paloma Bridge Run',
      place: 'Harbor Point → Isla Paloma',
      blurb: 'Off Harbor Point, through both towers of the Paloma Bridge, then right down over the water to the island.',
      start: [180, 300, -460, 1.2],
      rings: [
        [290, 250, -400], [400, 190, -330], [490, 140, -300], [530, 112, -288, 9], [600, 84, -288], [674, 62, -288, 9],
        [760, 30, -250], [840, 16, -200], [900, 14, -120, 9],
      ],
      marker: [300, -276],
      medals: { gold: 22, silver: 26, bronze: 31 },
      rewards: { gold: 1500, silver: 800, bronze: 400 },
      color: [0.3, 1.8, 2.6],
    },
    {
      id: 'wing_turbines',
      name: 'Turbine Alley',
      place: 'Haverly Wind Farm',
      blurb: 'A slalom down the line of turbines at Haverly: every gap between the towers, left and right of the blades. Mind the sheep.',
      start: [-1150, 290, -1700, -1.75],
      rings: [
        [-1050, 255, -1730], [-927, 205, -1760], [-801, 165, -1760], [-675, 128, -1760], [-549, 98, -1760],
        [-423, 74, -1760], [-297, 54, -1760], [-171, 38, -1760], [-45, 28, -1760, 9],
      ],
      marker: [-1030, -1725],
      medals: { gold: 26, silver: 30, bronze: 36 },
      rewards: { gold: 1500, silver: 800, bronze: 400 },
      color: [1.8, 2.6, 0.5],
    },
    {
      id: 'wing_observatory',
      name: 'Observatory Hill',
      place: 'Paloma Heights → Paloma Field',
      blurb: 'Round the observatory dome on Paloma Heights, low over the gardens, and in over the runway at Paloma Field.',
      start: [950, 320, -620, 1.9],
      rings: [
        [1040, 268, -560], [1140, 210, -500], [1215, 150, -470], [1285, 104, -430], [1290, 66, -370],
        [1250, 40, -330], [1350, 26, -280], [1440, 20, -200], [1470, 14, -110, 9],
      ],
      marker: [1200, -440],
      medals: { gold: 24, silver: 28, bronze: 34 },
      rewards: { gold: 1500, silver: 800, bronze: 400 },
      color: [2.6, 2.2, 0.4],
    },
    {
      id: 'wing_marina',
      name: 'Lighthouse Line',
      place: 'Coral Marina',
      blurb: 'Round the Marina Lighthouse and down the seawall past the yacht club, wingtip to the masts.',
      start: [180, 300, -1240, 0.9],
      rings: [
        [280, 252, -1180], [380, 200, -1120], [440, 152, -1060], [430, 112, -980], [410, 80, -890],
        [405, 56, -800], [400, 38, -710], [390, 26, -620, 9],
      ],
      marker: [300, -1062],
      medals: { gold: 22, silver: 26, bronze: 31 },
      rewards: { gold: 1500, silver: 800, bronze: 400 },
      color: [0.5, 2.6, 1.9],
    },
  ];

  /** A course as challenges.js runs it: start, marker and checkpoints in its own shape. */
  function course(c) {
    return () => {
      const s = c.start;
      const cps = c.rings.map((r, i) => ({ x: r[0], y: r[1], z: r[2], r: r[3] || 8, surfaceY: 0, floor: null, bonus: 0, finish: i === c.rings.length - 1 }));
      return {
        start: { x: s[0], y: s[1], z: s[2], yaw: Math.atan2(c.rings[0][0] - s[0], c.rings[0][2] - s[2]), air: true },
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
