/*
 * marinas.js — open water: where the boats are and what to do with them
 * (VICEHAVEN 3.3, the Wild Side update; the boats: vehicles/boats.js; Jay in
 * the water: swim.js; the water itself: water.js).
 *
 *   moorings   boats waiting alongside the Coral Marina's jetties (in the
 *              empty slips), the yacht club's jetty head, Paloma Harbour's
 *              quay, Paloma Cove's shallows (jet skis) and Willow Lake's
 *              jetty (the airboat), bobbing on the swell; taken or wrecked, a
 *              fresh one ties up there when nobody is looking
 *              (vehicles.addFixedSpot)
 *   hire       Willow Lake's rowing boats ($8) and Paloma Cove's kayaks ($6)
 *              are real now: paid for, one waits at the end of the jetty
 *   the bay    its moving boats (bay.js) are solid (vehicles.movers): ram one
 *              and it stops a while and sounds off; their wakes too
 *   police     at three stars and up, out on the water, patrol boats come
 *              for you (Hask Harbour Patrol, officers firing from the deck)
 *   races      four timed courses with gates of buoys, medals, cash, Rep and
 *              records (saved), on the map and in the phone's Jobs app:
 *              the Lagoon Sprint (jet ski, the lagoon and under both bridges),
 *              the Marina Run (speedboat, in and out of the marina), the Grand
 *              Tour (the offshore powerboat round Isla Paloma) and the Willow
 *              Lake Slalom (the airboat)
 *   built in   ladders up the jetties and the quays, a slipway at Paloma
 *              Harbour, the marina's pontoons made solid (coralmarina.js)
 *
 * Registered as a district builder with no plots (like bay.js), so its
 * build() lays the ladders and the slipway into the chunks and its System
 * runs with the others (game.marinas). Online the boats you take (and the
 * ones you hire) sync like any vehicle, and the map shows where they are; the
 * races and the police boats wait.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, smoothstep, lerp } = VH.math;
  const PI = Math.PI;
  const KERB = 0.15;
  const RECORDS_KEY = 'boatRaces';

  // ------------------------------------------------------------------ plan
  // Paloma Harbour: the quay's face is x 780 (boats lie along it, bows north), the gaps between the moored ones.
  const QUAY = 780;
  const HARBOUR = [
    { type: 'riptide', z: 613.5, color: 0xf2c500 },
    { type: 'riptide', z: 668.8, color: 0xd8202a },
    { type: 'launch', z: 630.3 },
    { type: 'swift', z: 690.5, color: 0xd8262e },
    { type: 'riptide', z: 728.8, color: 0x1d6fd8 },
    { type: 'launch', z: 747 },
  ];
  // The slipway down from the quay into the harbour, south of the moored boats (x from the quay out).
  const SLIP = { x0: 758, x1: QUAY, z0: 591.6, z1: 596.6, yLow: -2.7 };
  if (VH.Data && VH.Data.island) {
    // A working quay has no railing: the island's shore opens along the harbour, from the slipway to the causeway
    // (island.js reads this at build time). Step off it and you are swimming; drive off it and you are sinking.
    VH.Data.island.shoreGaps = (VH.Data.island.shoreGaps || []).concat([{ axis: 'z', at: QUAY, a0: SLIP.z0 - 0.2, a1: 782 }]);
  }

  // Races: gates [x, z] in order (the first is the start, the last the finish), the boat it is for, medal times (s).
  const RACES = [
    {
      id: 'lagoon_sprint', name: 'Lagoon Sprint', boat: 'riptide', place: 'Paloma Harbour',
      blurb: 'Out of the harbour and under the Southbay Causeway, a hairpin in the south bay and back under, up the lagoon and under the Paloma Bridge, a hairpin in the north bay and back under, then home. Jet skis only: there are Riptides on the quay.',
      // (Under each bridge's navigation span twice, x 580-624: island.js. Gates 40-50 m off the decks, in line.)
      gates: [[730, 742], [596, 748], [596, 835], [540, 905], [650, 905], [612, 840], [612, 748], [520, 690], [482, 540], [520, 300], [482, 120], [625, 22], [600, -62], [500, -160], [596, -240], [596, -335], [540, -400], [650, -410], [612, -335], [612, -240], [742, -150], [722, 150], [650, 420], [650, 640], [702, 745], [740, 742]],
      medals: { gold: 169, silver: 186, bronze: 211 }, rewards: { gold: 1200, silver: 600, bronze: 260 }, r: 12,
    },
    {
      id: 'marina_run', name: 'Marina Run', boat: 'swift', place: 'Coral Marina',
      blurb: 'Round the lighthouse, a slalom through the marina\'s jetty heads, down to the Paloma Bridge and back round the north bay. A Swift 22 waits in the marina.',
      gates: [[700, -1110], [615, -1082], [592, -993], [660, -958], [592, -923], [660, -888], [592, -853], [660, -818], [575, -768], [480, -650], [482, -400], [600, -322], [740, -420], [740, -650], [900, -622], [820, -820], [700, -1000], [700, -1110]],
      medals: { gold: 118, silver: 132, bronze: 152 }, rewards: { gold: 1100, silver: 550, bronze: 250 }, r: 13,
    },
    {
      id: 'grand_tour', name: 'Grand Tour', boat: 'thunder', place: 'Coral Marina',
      blurb: 'Five kilometres flat out: round the north of Isla Paloma, down its east coast, past the old town and on to Paloma Cove. There is a Thunderchild moored at the end of the Coral Marina\'s last jetty.',
      gates: [[720, -1080], [800, -700], [1100, -622], [1400, -620], [1590, -600], [1600, -300], [1600, 300], [1590, 620], [1450, 720], [1100, 950], [800, 920], [530, 950], [560, 1350], [700, 1420], [1100, 1440], [1105, 1520]],
      medals: { gold: 147, silver: 161, bronze: 182 }, rewards: { gold: 1800, silver: 900, bronze: 400 }, r: 18,
    },
    {
      id: 'willow_slalom', name: 'Willow Lake Slalom', boat: 'marshhog', place: 'Willow Lake',
      blurb: 'Two laps round the island in the Marsh Hog airboat. It slides like a tea tray on a wet floor: brake early.', laps: 2,
      gates: [[-1440, 1352], [-1460, 1385], [-1505, 1392], [-1535, 1365], [-1515, 1336], [-1492, 1343], [-1460, 1345], [-1440, 1352]],
      medals: { gold: 30.5, silver: 35, bronze: 42 }, rewards: { gold: 500, silver: 250, bronze: 100 }, r: 8,
    },
  ];
  const MEDALS = ['gold', 'silver', 'bronze'];
  // The map's markers for where the boats are (Marinas.blips).
  const ANCHORS = [[QUAY - 12, 680, 'Boats: Paloma Harbour (the Old Paloma quay)'], [560, -930, 'Boats: Coral Marina'], [1066, 1537, 'Jet skis and kayaks: Paloma Cove'], [-1470, 1290, 'Rowing boats and the airboat: Willow Lake']];
  // The middle of each bridge's navigation span (island.js SPANS), where boats pass between the lagoon and the bays.
  const MOUTHS = [{ x: 602, z: -288 }, { x: 602, z: 790 }];


  function fmt(t) {
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }

  // ----------------------------------------------------------- build: ladders
  /** A galvanised ladder down a face into the water: two rails and rungs, merged into the chunk; a climb-out point (water.js). */
  function ladder(world, x, z, yaw, top, bottom) {
    const ctx = world.ctxAt(x, z);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    // yaw faces out over the water; the rails stand 0.4 m apart across it, a hand's breadth off the face.
    const steel = VH.col(0xb8bec6);
    const ox = x + s * 0.08;
    const oz = z + c * 0.08;
    for (const k of [-0.22, 0.22]) {
      const rx = ox + c * k;
      const rz = oz - s * k;
      ctx.prop.box(rx - 0.03, bottom, rz - 0.03, rx + 0.03, top + 0.9, rz + 0.03, steel);
    }
    // The hoops over the top to grab, and the rungs.
    for (const k of [-0.22, 0.22]) {
      const rx = ox + c * k;
      const rz = oz - s * k;
      ctx.prop.box(rx - 0.03 - Math.abs(s) * 0.25, top + 0.86, rz - 0.03 - Math.abs(c) * 0.25, rx + 0.03 + Math.abs(s) * 0.0, top + 0.92, rz + 0.03 + Math.abs(c) * 0.0, steel);
    }
    for (let y = bottom + 0.3; y < top; y += 0.3) {
      const ax = ox + c * -0.22;
      const az = oz - s * -0.22;
      const bx = ox + c * 0.22;
      const bz = oz - s * 0.22;
      ctx.prop.box(Math.min(ax, bx) - 0.02, y - 0.02, Math.min(az, bz) - 0.02, Math.max(ax, bx) + 0.02, y + 0.02, Math.max(az, bz) + 0.02, steel);
    }
    // (The rails over the top are a handhold, not a wall: only a thin pole each side.)
    world.physics.addOrientedBox(ox, oz, 0.26, 0.04, yaw, top, top + 0.92, 'railing', VH.COLLIDE.SOLID | VH.COLLIDE.SHOTS);
    if (VH.Water) VH.Water.addLadder({ x, z, yaw, top });
  }

  /** The slipway at Paloma Harbour: a concrete ramp from the quay down into the water. */
  function slipway(world) {
    const S = SLIP;
    const len = S.x1 - S.x0;
    const ctx = world.ctxAt((S.x0 + S.x1) / 2, (S.z0 + S.z1) / 2);
    const concrete = VH.col(0xb8b2a6);
    const top = KERB + 0.02;
    ctx.concrete.polygon([[S.x0, S.yLow, S.z0], [S.x0, S.yLow, S.z1], [S.x1, top, S.z1], [S.x1, top, S.z0]], concrete);
    // Its sides down to the water (seen from a boat) and the dark weed line where it goes under.
    for (const [z, flip] of [[S.z0, 1], [S.z1, -1]]) {
      const pts = [[S.x1, top, z], [S.x1, -3, z], [S.x0, -3, z], [S.x0, S.yLow, z]];
      ctx.concrete.polygon(flip > 0 ? pts : pts.slice().reverse(), VH.col(0x9a948a));
    }
    const kWater = (-1.1 - S.yLow) / (top - S.yLow);
    const xw = S.x0 + len * kWater;
    ctx.concrete.polygon([[xw - 1.6, -1.1 + 0.02 - 0.2, S.z0 + 0.05], [xw - 1.6, -1.1 + 0.02 - 0.2, S.z1 - 0.05], [xw, -1.08, S.z1 - 0.05], [xw, -1.08, S.z0 + 0.05]], VH.col(0x4a5a3a));
    world.physics.addRamp((S.x0 + S.x1) / 2, (S.z0 + S.z1) / 2, (S.z1 - S.z0) / 2, len / 2, PI / 2, -3.2, S.yLow, top, 'concrete', VH.COLLIDE.SOLID);
    // A bollard at the top each side, and its sign.
    for (const z of [S.z0 - 0.4, S.z1 + 0.4]) world.addProp('bollard', S.x1 + 0.9, KERB, z, 0, 1.1);
    VH.Landmarks.sign(world, { x: S.x1 + 2.2, y: KERB + 1.6, z: S.z1 + 1.4, yaw: -PI / 2, w: 2.4, h: 0.7, lines: ['SLIPWAY', 'Mind the weed'], style: 'plaque', posts: true });
  }

  function build(world) {
    // Ladders: the Coral Marina's jetty heads and Paloma Harbour's quay (both low enough to climb out onto anyway,
    // but a ladder is the obvious way up), Paloma Cove's kayak jetty (its end has had a ladder drawn on it since 4.0).
    const J = world.marinaPlan;
    if (J) {
      for (const jz of J.jetties) {
        ladder(world, J.headX0 + 4.5, jz - J.headHalf, PI, KERB, -2.4);
        ladder(world, J.headX0 + 11.5, jz + J.headHalf, 0, KERB, -2.4);
      }
    }
    for (const z of [606, 655, 700, 742, 772]) ladder(world, QUAY - 0.1, z + 0.5, -PI / 2, KERB, -2.4);
    // The quay's face, solid from the harbour bed up to the kerb: a boat bumps along it and never climbs it (a car
    // still drives off the top, a swimmer still climbs out over it). The slipway, south of it, stays open.
    world.physics.addBox(QUAY - 0.05, -3, SLIP.z1 + 0.2, QUAY + 3, KERB, 782, 'stone', VH.COLLIDE.SOLID | VH.COLLIDE.SHOTS);
    if (VH.Water) VH.Water.addLadder({ x: 1078.1, z: 1548, yaw: PI / 2, top: KERB + 0.05 });
    slipway(world);
  }

  // ---------------------------------------------------------- race visuals
  const BEAM_V = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `;
  const BEAM_F = /* glsl */ `
    uniform vec3 uColor;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      float fade = pow(1.0 - vUv.y, 1.6);
      float stripes = 0.72 + 0.28 * sin(vUv.y * 70.0 - uTime * 4.0);
      gl_FragColor = vec4(uColor * fade * stripes, 1.0);
    }
  `;

  /** A gate: two buoys (orange, a white band, a lit top) as one merged mesh; a beam over its middle. */
  function gateGeo(width, finish) {
    const K = new VH.AircraftKit();
    for (const s of [-1, 1]) {
      const x = s * width / 2;
      K.cyl(0.55, 0.75, 1.6, 12, x, 0.4, 0, finish ? (s > 0 ? 0xf2f2ee : 0x16171a) : 0xf26a1a, PI / 2, 0, 0);
      K.cyl(0.57, 0.57, 0.25, 12, x, 0.7, 0, 0xf2f2ee, PI / 2, 0, 0);
      K.cyl(0.08, 0.08, 1.6, 6, x, 2.0, 0, 0x2a2d33, PI / 2, 0, 0);
      K.sphere(0.2, 1, 1, 1, x, 2.85, 0, finish ? 0xf2c500 : 0xffd060, 8, 6);
    }
    return K.geometry();
  }

  // --------------------------------------------------------------- the system
  class Marinas {
    constructor(game) {
      this.game = game;
      game.marinas = this;
      this.saveKey = 'marinas';
      this.records = {}; //    id → { best, medal, runs }
      this.run = null;
      this.police = [];
      this.hired = { rowboat: null, kayak: null };
      this.hires = 0;
      this.boatsTaken = {}; // types driven in this save (the Admiral achievement keeps its own count)
      this._t = 0;
      this._polT = 0;
      this._wakeT = 0;
      this._moverT = 0;
      this._promptRace = null;
      this.spots = [];
      if (!game.scene || !game.vehicles) return;
      this.fx = VH.Boats ? VH.Boats.fx(game) : null;
      this._spots();
      this._buildRaceVisuals();
      this._bayMovers();
      VH.events.on('vehicle:enter', (e) => this._entered(e));
      VH.events.on('player:dive', () => this._ach('dive_in'));
      VH.events.on('vehicle:explode', (e) => {
        if (e.v && e.v.kind === 'boat' && (e.v.driver === 'player' || e.v === game.vehicles.lastPlayerCar)) VH.events.emit('boat:wreck', {});
      });
    }

    _ach(id) {
      const a = this.game.achievements;
      if (a && a.unlock) a.unlock(id);
    }

    // ------------------------------------------------------------ moorings
    _spots() {
      const g = this.game;
      const V = g.vehicles;
      const W = g.world;
      const add = (s) => {
        const B = VH.Boats && VH.Boats.TYPES[s.type];
        if (!B) return;
        s.r = s.r || Math.max(4, B.spec.length * 0.7);
        // The same colour in every game (online, the boat another player takes is the one you see moored there).
        if (s.color === undefined) s.color = B.spec.palette[Math.abs(Math.round(s.x * 7 + s.z * 13)) % B.spec.palette.length];
        const side = s.side;
        const stern = s.stern;
        s.onSpawn = (v) => {
          v.moored = true;
          if (side) v.doorSide = side;
          // Moored stern-to: you step aboard over the stern from the jetty (vehicles.findEnterable, entry.js).
          if (stern) {
            v.doorX = 0;
            v.doorZ = -v.hz + 0.45;
          }
        };
        this.spots.push(V.addFixedSpot(s));
      };
      // Coral Marina: in the empty slips, alongside the finger pontoon on their west side, bows out level with its end
      // (clear of the slip the moment they move: open water ahead and to the east, the marina's way out). You walk
      // down the finger to step aboard. The yacht club's north slips look straight at the breakwater across a narrow
      // channel: jet skis there, which turn in their own length.
      const M = W && W.marinaPlan;
      if (M) {
        const order = ['swift', 'launch', 'riptide', 'swift', 'riptide', 'swift', 'launch', 'riptide'];
        let n = 0;
        for (const slip of M.slips) {
          if (n >= order.length) break;
          const type = slip.club && slip.s < 0 ? 'riptide' : order[n];
          const B = VH.Boats.TYPES[type];
          if (slip.x1 - slip.x0 < B.spec.width + 2) continue;
          const hz = B.spec.length / 2;
          const hx = B.spec.width / 2;
          const yaw = slip.s > 0 ? 0 : PI;
          // (The finger is to the west, -x: on the boat's left with its bow south, on its right with its bow north.)
          add({ type, x: slip.x0 + hx, z: slip.z + slip.s * ((slip.len || 10) + 0.4 - hz), yaw, side: slip.s > 0 ? -1 : 1, slip: true });
          n++;
        }
        // The Thunderchild alongside the south edge of the last jetty's head, bow east to open water (clear of the Marina Run's slalom).
        const jz = M.jetties[M.jetties.length - 1];
        add({ type: 'thunder', x: M.headX0 + 8, z: jz + M.headHalf + 0.5 + 1.4, yaw: PI / 2, side: 1, color: 0xd8202a });
      }
      // Paloma Harbour: stern-to the quay, bows west out into the harbour.
      for (const h of HARBOUR) {
        const B = VH.Boats.TYPES[h.type];
        add({ type: h.type, x: QUAY - 0.5 - B.spec.length / 2, z: h.z, yaw: -PI / 2, side: 1, stern: true, color: h.color });
      }
      // Paloma Cove: jet skis in the shallows north of the kayak jetty, pointing out to sea.
      add({ type: 'riptide', x: 1064.5, z: 1541.5, yaw: PI / 2, color: 0x22a35a, r: 3 });
      add({ type: 'riptide', x: 1065.5, z: 1537, yaw: PI / 2, color: 0xf2f2ee, r: 3 });
      add({ type: 'riptide', x: 1064, z: 1532.5, yaw: PI / 2, color: 0xd8202a, r: 3 });
      // Willow Lake: the Marsh Hog tied along the jetty.
      const WJ = W && W.willowJetty;
      if (WJ) {
        const [x, z] = WJ.J(17.75, -(WJ.w / 2 + 1.3));
        add({ type: 'marshhog', x, z, yaw: WJ.yaw, side: 1, r: 4 });
      }
    }

    /** Willow Lake's rowing boats and Paloma Cove's kayaks: paid for at the hut, one waits at the jetty (online too). */
    hire(kind, item, player) {
      const g = this.game;
      const price = item.price;
      if (player.money < price) {
        VH.events.emit('notify', { title: 'Not enough cash', text: (kind === 'kayak' ? 'A kayak' : 'A rowing boat') + ' is ' + VH.util.formatMoney(price) + ' an hour.', icon: '✕', tone: 'bad' });
        return 1;
      }
      const v = this._tieUp(kind);
      if (v === null) return 0;
      if (!v) {
        VH.events.emit('notify', { title: 'Hang on', text: 'Something is tied up where the boat goes. Move it and try again.', icon: '⚓' });
        return 1;
      }
      player.money -= price;
      VH.events.emit('money:changed', { delta: -price, reason: kind === 'kayak' ? 'Paloma Cove' : 'Willow Lake' });
      this.hires++;
      VH.events.emit('notify', { title: kind === 'kayak' ? 'Kayak hired' : 'Rowing boat hired', text: 'It is waiting ' + v._hireWhere + '. ' + g.input.labelFor('vehicle') + ' to get in; ' + g.input.labelFor('moveForward') + ' to ' + (kind === 'kayak' ? 'paddle' : 'row') + '. Have it back whenever.', icon: kind === 'kayak' ? '🛶' : '🚣', tone: 'good' });
      return 2;
    }

    /**
     * The hired boat ties up at its place (last hour's goes back): the boat, false if something is in the way, null
     * if there is nowhere to tie it. (Also from a save: one paid for and not yet taken out comes back with it.)
     */
    _tieUp(kind) {
      const g = this.game;
      let at = null;
      if (kind === 'rowboat') {
        const WJ = g.world.willowJetty;
        if (!WJ) return null;
        const [x, z] = WJ.J(26.5, -(WJ.w / 2 + 1.05));
        at = { x, z, yaw: WJ.yaw, side: 1, where: 'at the end of the jetty' };
      } else if (kind === 'kayak') {
        at = { x: 1068, z: 1544.6, yaw: PI / 2, side: -1, where: 'beside the end of the jetty' };
      } else return null;
      const old = this.hired[kind];
      if (old && !old.removed && old !== g.player.vehicle) g.vehicles.remove(old);
      const blocked = g.vehicles.list.some((o) => !o.removed && o !== old && Math.hypot(o.pos.x - at.x, o.pos.z - at.z) < 2.5);
      if (blocked) return false;
      const v = g.vehicles.spawn(kind, at.x, at.z, at.yaw, { persistent: true, sleeping: true, role: 'parked' });
      v.doorSide = at.side;
      v.keep = true;
      v.hired = true;
      v._hireWhere = at.where;
      this.hired[kind] = v;
      return v;
    }

    _entered(e) {
      const v = e && e.v;
      if (!v || v.kind !== 'boat') return;
      const g = this.game;
      if (v.hired) v._taken = true; // (out on the water now: a save no longer ties it up again, serialize)
      this.boatsTaken[v.type] = true;
      this._ach('boat_first');
      if (v.type === 'patrol') this._ach('police_boat');
      const prof = g.achievements && g.achievements.profile;
      if (prof) {
        prof.n['boat:' + v.type] = 1;
        const all = VH.Boats.IDS.every((id) => prof.n['boat:' + id]);
        if (all) this._ach('boat_all');
        g.achievements._dirty = true;
      }
      // The first time: how it handles.
      if (!this._toldBoat) {
        this._toldBoat = true;
        const i = g.input;
        VH.events.emit('notify', { title: 'On the water', text: i.labelFor('moveForward') + ' throttle, ' + i.labelFor('moveBack') + ' reverse, ' + i.labelFor('jump') + ' to power-slide a turn. Wakes throw you up; beaches and slipways run you aground. ' + i.labelFor('vehicle') + ' beside a jetty steps you off, anywhere else over the side.', icon: '🚤', duration: 9000 });
      }
    }

    // --------------------------------------------------- the bay's boats: solid
    /** One collider record per bay boat (vehicles.movers), refreshed as they move. */
    _bayMovers() {
      const bay = this.game.districtSystems && this.game.districtSystems.bayboats;
      this.bay = bay && bay.boats ? bay : null;
      this._movers = [];
      if (!this.bay) return;
      const DIM = { ferry: [5.2, 21, 0.9, 9], yacht: [1.6, 5.3, 0.3, 2], motor: [2.4, 8.5, 0.5, 4.4], fishing: [2.2, 6.3, 0.25, 3.6], jetski: [0.55, 1.5, 0.1, 1.9] };
      for (const b of this.bay.boats) {
        const d = DIM[b.B.kind] || [2, 5, 0, 2];
        const col = { cx: 0, cz: 0, cos: 1, sin: 0, hx: d[0], hz: d[1], minY: -3, maxY: -1.1 + d[3], flags: VH.COLLIDE.SOLID, tag: 'boat', onHit: null };
        const rec = { bay: true, b, off: d[2], x: 0, z: 0, r: d[1] + 1, cols: [col], on: false };
        col.onHit = (v, r) => this._bumpBay(rec, v, r);
        col.onSwimmer = null;
        this._movers.push(rec);
      }
    }

    _bumpBay(rec, v, r) {
      const rel = Math.hypot(v.vel.x, v.vel.z);
      if (rel < 3 || (rec.b.hold || 0) > 0.5) return;
      rec.b.hold = 5 + Math.random() * 3; // (it stops to see what the idiot is doing: bay.js)
      const g = this.game;
      if (g.audio && g.audio.boatHorn) g.audio.boatHorn(rec.b.B.kind === 'ferry' || rec.b.B.kind === 'motor', g.combat ? g.combat.pan(rec.x, rec.z) : 0);
      if (v.driver === 'player' && g.hud) g.hud.showToast(['"Oi! Watch where you\'re going!"', '"Do you even have a licence?"', '"That is a brand new hull, you maniac!"'][Math.floor(Math.random() * 3)]);
      void r;
    }

    _updateMovers() {
      const V = this.game.vehicles;
      const M = V.movers;
      for (let i = M.length - 1; i >= 0; i--) if (M[i].bay) M.splice(i, 1);
      if (!this.bay || !this._movers.length) return;
      const p = this.game.player;
      const fp = p.inVehicle ? p.vehicle.pos : p.pos;
      for (const rec of this._movers) {
        const b = rec.b;
        if (!b.root.visible) continue;
        const yaw = b.pt[2];
        const x = b.pt[0] + Math.sin(yaw) * rec.off;
        const z = b.pt[1] + Math.cos(yaw) * rec.off;
        if (Math.abs(x - fp.x) > 160 || Math.abs(z - fp.z) > 160) continue;
        const col = rec.cols[0];
        col.cx = x;
        col.cz = z;
        col.cos = Math.cos(yaw);
        col.sin = Math.sin(yaw);
        rec.x = x;
        rec.z = z;
        M.push(rec);
      }
    }

    /** The bay boats' wakes (only those near the camera). */
    _bayWakes(dt) {
      if (!this.fx || !this.bay) return;
      this._wakeT -= dt;
      if (this._wakeT > 0) return;
      this._wakeT = 0.25;
      const cam = this.game.renderer.camera.position;
      for (const b of this.bay.boats) {
        if (!b.root.visible || (b.hold || 0) > 0) continue;
        const dx = b.pt[0] - cam.x;
        const dz = b.pt[1] - cam.z;
        if (dx * dx + dz * dz > 380 * 380) continue;
        const s = Math.sin(b.pt[2]);
        const c = Math.cos(b.pt[2]);
        const big = b.B.kind === 'ferry' ? 4.5 : b.B.kind === 'jetski' ? 0.5 : 2;
        const len = b.B.kind === 'ferry' ? 20 : b.B.kind === 'jetski' ? 1.4 : b.B.kind === 'motor' ? 8 : 5.5;
        this.fx.add(-1000 - this.bay.boats.indexOf(b), b.pt[0] - s * len, -1.1, b.pt[1] - c * len, s, c, big, 0.35 + b.B.v * 0.05, b.B.kind === 'jetski' ? 0.6 : 0.45);
      }
    }

    // ------------------------------------------------------------ police boats
    _water(p) {
      if (p.state === 'swim') return p.pos;
      if (p.inVehicle && p.vehicle.kind === 'boat' && p.vehicle.onWater) return p.vehicle.pos;
      return null;
    }

    /**
     * Which stretch of water: the lagoon between the bridges (open to the bays only under their spans: _via);
     * everything else joins round the island; lakes are lakes.
     */
    _basin(x, z) {
      if (x > 424 && x < 780 && z > -288 && z < 790) return 'lagoon';
      if (VH.Water && VH.Water.lakeAt(x, z)) return 'lake';
      return 'bay';
    }

    /** The police boats still in the world (in place: this runs every frame). */
    _dropRemoved() {
      const L = this.police;
      let n = 0;
      for (let i = 0; i < L.length; i++) if (!L[i].removed) L[n++] = L[i];
      L.length = n;
    }

    /**
     * By water from boat v to (x, z): straight there, or between the lagoon and a bay through the nearer bridge's
     * navigation span (line up 40 m off it, then straight through). Fills `out` {x, z}; true for a waypoint.
     */
    _via(v, x, z, out) {
      const vx = v.pos.x;
      const vz = v.pos.z;
      for (const M of MOUTHS) {
        // Under one already: carry on through to the side he is on.
        if (Math.abs(vx - M.x) < 24 && Math.abs(vz - M.z) < 16 && (z - M.z) * (vz - M.z) <= 0) {
          out.x = M.x;
          out.z = M.z + (z > M.z ? 40 : -40);
          return true;
        }
      }
      if ((this._basin(vx, vz) === 'lagoon') === (this._basin(x, z) === 'lagoon')) return false;
      let best = MOUTHS[0];
      let bd = Infinity;
      for (const M of MOUTHS) {
        const d = Math.hypot(M.x - vx, M.z - vz) + Math.hypot(M.x - x, M.z - z);
        if (d < bd) {
          bd = d;
          best = M;
        }
      }
      const side = vz < best.z ? -1 : 1;
      const lined = Math.abs(vx - best.x) < 12 && Math.abs(vz - best.z) < 45;
      out.x = best.x;
      out.z = best.z + (lined ? -side : side) * 40;
      return true;
    }

    _updatePolice(dt) {
      const g = this.game;
      const pol = g.police;
      this._dropRemoved();
      if (!pol || (g.mp && g.mp.active)) return;
      const p = g.player;
      const at = this._water(p);
      const lvl = pol.level;
      const want = at && lvl >= 3 && !(g.missions && g.missions.run) && this._basin(at.x, at.z) !== 'lake' ? (lvl >= 4 ? 2 : 1) : 0;
      // Stood down: out of sight and far, or nobody wanted on the water any more.
      for (const v of this.police) {
        if (v.driver === 'player') continue;
        const far = at ? Math.hypot(v.pos.x - at.x, v.pos.z - at.z) : 999;
        if ((!want || far > 420 || v.wrecked) && !g.isVisible(v.pos.x, v.pos.y + 1, v.pos.z, 6)) {
          g.vehicles.remove(v);
          continue;
        }
        if (!want) {
          v.siren = false;
          if (v.controller) v.controller.target = () => null;
        }
      }
      this._dropRemoved();
      // Officers on deck: a burst at him when they are close and can see him.
      for (const v of this.police) {
        if (v.wrecked || v.driver !== 'ai' || !at) continue;
        v._fireT = (v._fireT || 1.5) - dt;
        const d = Math.hypot(v.pos.x - at.x, v.pos.z - at.z);
        if (v._fireT <= 0 && d < 55 && pol.seen) {
          v._fireT = 0.35 + Math.random() * 0.6;
          if (Math.random() < 0.25) v._fireT += 1.6; // (between bursts)
          const ang = Math.atan2(at.x - v.pos.x, at.z - v.pos.z);
          const sx = v.pos.x + Math.sin(ang) * (v.hx + 0.4);
          const sz = v.pos.z + Math.cos(ang) * (v.hx + 0.4);
          // (fromVehicle: combat.npcFire leaves their own boat out of the shot's path, or every round hits the hull.)
          const shooter = v._shooter || (v._shooter = { pos: new THREE.Vector3(), heading: 0, look: { height: 1 }, anim: { crouch: 0 }, flinchT: 0, fromVehicle: v });
          shooter.pos.set(sx, v.pos.y + v.height + 0.05 - 1.35, sz);
          shooter.heading = ang;
          if (g.combat && g.combat.npcFire) g.combat.npcFire(shooter, p.inVehicle ? p.vehicle : p, lvl >= 4 ? 'smg' : 'pistol', 0.34);
        }
      }
      this._polT -= dt;
      if (this._polT > 0 || !want) return;
      this._polT = 2.5;
      let alive = 0;
      for (const v of this.police) if (!v.wrecked && v.driver === 'ai') alive++;
      if (alive >= want) return;
      // Out of sight, 150-230 m off on open water he can be reached across (no bridge deck in between).
      const basin = this._basin(at.x, at.z);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * PI * 2;
        const r = 150 + Math.random() * 80;
        const x = at.x + Math.sin(a) * r;
        const z = at.z + Math.cos(a) * r;
        if (this._basin(x, z) !== basin || VH.Water.depth(x, z) < 2.5) continue;
        if (g.physics.overlaps(x, z, 6, -1.6, 2)) continue;
        if (g.isVisible(x, 1, z, 6)) continue;
        if (g.physics.raycast(x, -0.6, z, (at.x - x) / r, 0, (at.z - z) / r, r - 8, { flags: VH.COLLIDE.SOLID, ground: false })) continue;
        const v = g.vehicles.spawn('patrol', x, z, Math.atan2(at.x - x, at.z - z), { role: 'police' });
        v.role = 'police';
        v.driver = 'ai';
        v.isPolice = true;
        v.siren = true;
        v.lightsOn = true;
        // (A swimmer it stands off from, 16 m, and the officers shoot; a boat it comes alongside. It eases off in time: Helmsman.)
        const tgt = { x: 0, z: 0, close: 10 };
        v.controller = new VH.Boats.Helmsman(g, () => {
          const P = g.player;
          const t = this._water(P);
          if (!t) return null;
          tgt.x = t.x;
          tgt.z = t.z;
          tgt.close = P.inVehicle ? 10 : 16;
          if (this._via(v, t.x, t.z, tgt)) tgt.close = 4; // (through a bridge's span first)
          return tgt;
        });
        v.setSpeed(10);
        this.police.push(v);
        pol.units.push(v); // (so they count as eyes on him: police.js)
        if (!this._toldPolice) {
          this._toldPolice = true;
          VH.events.emit('notify', { title: 'Harbour Patrol', text: 'The police have boats too. Get out of sight on land, or lose them round the island.', icon: '🚨' });
        }
        break;
      }
    }

    // ------------------------------------------------------------------ races
    _buildRaceVisuals() {
      const g = this.game;
      this.raceGroup = new THREE.Group();
      this.raceGroup.name = 'boat race';
      this.gateMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
      this.beamMat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(2.6, 1.4, 0.3) }, uTime: { value: 0 } },
        vertexShader: BEAM_V, fragmentShader: BEAM_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
      });
      this.beamMat2 = this.beamMat.clone();
      this.beamMat2.uniforms.uColor.value = new THREE.Color(0.7, 0.45, 0.15);
      this.gates = [];
      for (let i = 0; i < 2; i++) {
        const gate = new THREE.Group();
        const buoys = new THREE.Mesh(gateGeo(1, false), this.gateMat);
        buoys.name = 'race gate';
        gate.add(buoys);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 60, 16, 1, true), i ? this.beamMat2 : this.beamMat);
        beam.position.y = 30;
        gate.add(beam);
        gate.userData = { buoys, beam, width: 1, finish: false };
        this.raceGroup.add(gate);
        this.gates.push(gate);
      }
      // The start markers: a ring of buoys and a beam at each race's first gate (shown near it, off a race).
      this.starts = RACES.map((R) => {
        const grp = new THREE.Group();
        const ring = new THREE.Mesh(gateGeo(R.r * 1.4, true), this.gateMat);
        grp.add(ring);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(R.r * 0.5, R.r * 0.5, 40, 16, 1, true), this.beamMat);
        beam.position.y = 20;
        grp.add(beam);
        const [x, z] = R.gates[0];
        const [nx, nz] = R.gates[1];
        grp.position.set(x, VH.Water ? (VH.Water.surface(x, z) !== null ? VH.Water.surface(x, z) : -1.1) : -1.1, z);
        grp.rotation.y = Math.atan2(nx - x, nz - z) + PI / 2;
        grp.visible = true; // (drawn once while loading, for its shaders; hidden on the first update)
        this.raceGroup.add(grp);
        return { R, grp };
      });
      // Every boat built now, and their shaders with the gates' (vehicles/boats.js): no hitch when the first one appears.
      if (VH.Boats && VH.Boats.prebuild) {
        this._warmBoats = new THREE.Group();
        this._warmBoats.position.set(this.starts[0].grp.position.x, -1.1, this.starts[0].grp.position.z);
        VH.Boats.prebuild(this._warmBoats);
        this.raceGroup.add(this._warmBoats);
      }
      g.scene.add(this.raceGroup);
      this._warm = true;
    }

    _placeGate(gate, R, i) {
      const G = R.gates;
      const n = G.length;
      const [x, z] = G[i];
      // Square to the course through it (the line from the gate before to the gate after).
      const [px, pz] = G[Math.max(0, i - 1)];
      const [qx, qz] = G[Math.min(n - 1, i + 1)];
      const yaw = Math.atan2(qx - px, qz - pz) + PI / 2;
      const wy = VH.Water.surface(x, z);
      gate.position.set(x, wy !== null ? wy : -1.1, z);
      gate.rotation.y = yaw;
      const w = R.r * 2;
      const U = gate.userData;
      const finish = i === n - 1;
      if (U.width !== w || U.finish !== finish) {
        U.buoys.geometry.dispose();
        U.buoys.geometry = gateGeo(w, finish);
        U.width = w;
        U.finish = finish;
      }
      U.beam.scale.set(R.r * 0.18, 1, R.r * 0.18);
      gate.visible = true;
    }

    /**
     * Off a race: in the right boat, come into a start ring from outside it and stop there a moment: it starts.
     * (Cruising through one never does, nor sitting in it after a finish or after getting aboard in it: a ring
     * arms again only once the boat has been outside it.)
     */
    _raceStartCheck(dt) {
      const g = this.game;
      const p = g.player;
      if (this.run || VH.util.jayBusy(g, 'boatrace') || (g.mp && g.mp.active)) return;
      const v = p.inVehicle ? p.vehicle : null;
      if (v !== this._ringBoat) {
        // Aboard (or ashore) somewhere new: whichever ring he is in waits until he has left it.
        this._ringBoat = v;
        for (const S of this.starts) S.armed = false;
      }
      for (const S of this.starts) {
        const R = S.R;
        const [x, z] = R.gates[0];
        const pos = v ? v.pos : p.pos;
        const d = Math.hypot(pos.x - x, pos.z - z);
        if (d > R.r * 1.2) {
          if (v && v.kind === 'boat' && d > R.r * 1.35) S.armed = true;
          else if (!v || v.kind !== 'boat') S.armed = false;
          continue;
        }
        // (Each ring's notice once in a while: the Marina Run's and the Grand Tour's rings nearly touch, so turning about between them
        // would say it again and again.)
        const wrong = !v || v.kind !== 'boat' || v.type !== R.boat;
        let told = false;
        if (wrong && this._promptRace !== R.id) {
          this._promptRace = R.id;
          const at = this._toldRace || (this._toldRace = {});
          told = !(g.time - (at[R.id] || -99) < 20);
          if (told) at[R.id] = g.time;
        }
        if (!v || v.kind !== 'boat') {
          if (told) {
            const T = VH.Boats.TYPES[R.boat].spec;
            VH.events.emit('notify', { title: R.name, text: 'A boat race: bring ' + (/^[AEIOU]/.test(T.make) ? 'an ' : 'a ') + T.make + ' ' + T.name + ' into this ring and stop to start. ' + R.blurb, icon: '🏁' });
          }
          return;
        }
        if (v.type !== R.boat) {
          if (told) {
            const T = VH.Boats.TYPES[R.boat].spec;
            VH.events.emit('notify', { title: R.name, text: 'This one is for the ' + T.make + ' ' + T.name + '. ' + R.blurb, icon: '🏁' });
          }
          return;
        }
        if (!S.armed) return;
        if (v.speed > 1.5) {
          // (Moving: say so once; stopping in the ring starts it.)
          S.stillT = 0;
          if (this._promptRace !== R.id + ':stop') {
            this._promptRace = R.id + ':stop';
            g.hud.popText('Stop in the ring to start the ' + R.name);
          }
          return;
        }
        S.stillT = (S.stillT || 0) + dt;
        if (S.stillT < 0.8) return;
        S.stillT = 0;
        S.armed = false;
        this._start(R, v);
        return;
      }
      this._promptRace = null;
    }

    _start(R, v) {
      const g = this.game;
      const [x, z] = R.gates[0];
      const [nx, nz] = R.gates[1];
      const yaw = Math.atan2(nx - x, nz - z);
      v.place(x, z, yaw);
      v.vel.set(0, 0, 0);
      v.omega = 0;
      v.vF = v.vL = 0;
      g.cameraRig.snapToCar(v);
      this.run = { R, v, phase: 'count', t: 0, time: 0, next: 1, lap: 1, laps: R.laps || 1, last: 4 };
      g.frozenControls = true;
      this._froze = true;
      g.hud.showChallenge(true, { name: R.name, kind: 'freerun' });
      g.hud.setChallengeTimer(fmt(0));
      this._showGates();
      for (const S of this.starts) S.grp.visible = false;
      VH.events.emit('boat:raceStart', { id: R.id });
    }

    _showGates() {
      const run = this.run;
      const R = run.R;
      const n = R.gates.length;
      this._placeGate(this.gates[0], R, run.next);
      let after = run.next + 1;
      if (after >= n && run.lap < run.laps) after = 1;
      if (after < n) this._placeGate(this.gates[1], R, after);
      else this.gates[1].visible = false;
    }

    _raceUpdate(dt) {
      const run = this.run;
      const g = this.game;
      const p = g.player;
      const R = run.R;
      run.t += dt;
      if (run.phase === 'count') {
        const k = 3 - Math.floor(run.t);
        if (k !== run.last && k >= 1) {
          run.last = k;
          g.hud.bigText(String(k));
          if (g.audio.countdown) g.audio.countdown(k);
        }
        if (run.t >= 3) {
          run.phase = 'go';
          run.time = 0;
          g.frozenControls = false;
          this._froze = false;
          g.hud.bigText('GO!', true);
          if (g.audio.countdown) g.audio.countdown(0);
          if (g.audio.startMusic) g.audio.startMusic();
        }
        this._hud();
        return;
      }
      if (run.phase !== 'go') return;
      // Out of the boat, or it is gone: the race is off.
      if (p.vehicle !== run.v || run.v.removed || run.v.wrecked || p.state === 'dead') {
        this._end(null, p.state === 'dead' ? 'You went down.' : run.v.wrecked ? 'The boat is wrecked.' : 'You left the boat.');
        return;
      }
      run.time += dt;
      const G = R.gates;
      const [gx, gz] = G[run.next];
      const v = run.v;
      if (Math.hypot(v.pos.x - gx, v.pos.z - gz) < R.r) {
        if (g.audio.checkpoint) g.audio.checkpoint();
        const last = run.next === G.length - 1;
        if (last && run.lap >= run.laps) {
          this._finish();
          return;
        }
        if (last) {
          run.lap++;
          run.next = 1;
          g.hud.popText('Lap ' + run.lap + ' of ' + run.laps, 'good');
        } else run.next++;
        this._showGates();
      }
      // Gone the wrong way a long way (the course is a long way off): off.
      const d = Math.hypot(v.pos.x - gx, v.pos.z - gz);
      run.far = d > 700 ? (run.far || 0) + dt : 0;
      if (run.far > 4) {
        this._end(null, 'You left the course.');
        return;
      }
      this._hud();
    }

    _hud() {
      const run = this.run;
      const R = run.R;
      const g = this.game;
      const rec = this.records[R.id];
      const total = (R.gates.length - 1) * run.laps;
      const done = (run.lap - 1) * (R.gates.length - 1) + run.next - 1;
      g.hud.setChallengeTimer(fmt(run.time), rec && rec.best && run.time > rec.best ? 'over' : '');
      g.hud.setChallengeInfo((rec && rec.best ? 'Best ' + fmt(rec.best) + '  ·  ' : '') + 'Gold ' + fmt(R.medals.gold) + '  ·  Gate ' + Math.min(done + 1, total) + ' / ' + total + (run.laps > 1 ? '  ·  Lap ' + run.lap + '/' + run.laps : ''));
    }

    _finish() {
      const run = this.run;
      const R = run.R;
      const g = this.game;
      const t = run.time;
      let medal = null;
      for (const m of MEDALS) if (t <= R.medals[m]) {
        medal = m;
        break;
      }
      const rec = this.records[R.id] || (this.records[R.id] = { best: 0, medal: null, runs: 0 });
      rec.runs++;
      const better = !rec.best || t < rec.best;
      const prevRank = rec.medal ? MEDALS.indexOf(rec.medal) : 9;
      const rank = medal ? MEDALS.indexOf(medal) : 9;
      // Cash for a better medal than before (the full purse), else $100 for a new best.
      let reward = 0;
      if (rank < prevRank) reward = R.rewards[medal];
      else if (better && rec.best) reward = 100;
      if (better) rec.best = t;
      if (rank < prevRank) rec.medal = medal;
      if (reward) g.giveMoney(reward, R.name);
      // Rep: a better medal than before pays well; a repeat a little, only with a medal, and capped (rep.js LIMITS.boatrace).
      if (g.rep && g.rep.add) {
        if (rank < prevRank) g.rep.add({ gold: 160, silver: 100, bronze: 60 }[medal], 'boatraceMedal');
        else if (medal) g.rep.add({ gold: 30, silver: 20, bronze: 12 }[medal], 'boatrace');
      }
      this._ach('boat_race');
      if (RACES.every((q) => this.records[q.id] && this.records[q.id].medal === 'gold')) this._ach('boat_race_gold');
      if (g.audio.success) g.audio.success(medal);
      if (g.audio.stopMusic) g.audio.stopMusic(1.2);
      const next = medal === 'gold' ? null : MEDALS[(medal ? MEDALS.indexOf(medal) : 3) - 1];
      const lines = [];
      if (better && rec.runs > 1) lines.push('New personal best!');
      else if (rec.best && !better) lines.push('Best: ' + fmt(rec.best));
      if (next) lines.push('Next: ' + next + ' at ' + fmt(R.medals[next]));
      g.hud.showResults({ name: R.name, title: medal ? medal.toUpperCase() : 'FINISHED', main: fmt(t), medal, lines, reward });
      this._resultsT = 7;
      VH.events.emit('boat:race', { id: R.id, time: t, medal });
      this._stop();
      if (g.missions && g.missions.save) g.missions.save();
    }

    _end(medal, why) {
      const g = this.game;
      if (why) {
        g.hud.popText(why, 'bad');
        VH.events.emit('notify', { title: this.run.R.name, text: why + ' Stop in the start ring to try again.', icon: '✕', tone: 'bad' });
      }
      if (g.audio.stopMusic) g.audio.stopMusic(0.8);
      this._stop();
    }

    _stop() {
      const g = this.game;
      if (this.run && this.run.phase === 'count' && this._froze) g.frozenControls = false;
      this._froze = false;
      this.run = null;
      g.hud.showChallenge(false);
      for (const gt of this.gates) gt.visible = false;
    }

    // ------------------------------------------------------------- the frame
    update(dt) {
      const g = this.game;
      if (!g.vehicles) return;
      this._t += dt;
      if (this._warm) {
        // (Drawn once while loading so their shaders were built then: out of sight from now on.)
        this._warm = false;
        for (const gt of this.gates) gt.visible = false;
        for (const S of this.starts) S.grp.visible = false;
        if (this._warmBoats) {
          this.raceGroup.remove(this._warmBoats);
          this._warmBoats = null; // (their geometry stays cached for the real boats; the models go)
        }
      }
      if (this.fx) this.fx.update(dt);
      this._updateMovers();
      if (this.bay) for (const b of this.bay.boats) if (b.hold > 0) b.hold -= dt;
      this._bayWakes(dt);
      if (g.state !== 'playing' && g.state !== 'dialog') return;
      this._updatePolice(dt);
      this.beamMat.uniforms.uTime.value = this._t;
      this.beamMat2.uniforms.uTime.value = this._t;
      if (this._resultsT > 0) {
        this._resultsT -= dt;
        if (this._resultsT <= 0) g.hud.showResults(null);
      }
      // Start rings near him (off a race, not on a job).
      const p = g.player;
      const busy = VH.util.jayBusy(g, 'boatrace') || (g.mp && g.mp.active);
      for (const S of this.starts) {
        const [x, z] = S.R.gates[0];
        const show = !this.run && !busy && Math.abs(p.pos.x - x) < 350 && Math.abs(p.pos.z - z) < 350;
        if (S.grp.visible !== show) S.grp.visible = show;
      }
      if (this.run) this._raceUpdate(dt);
      else this._raceStartCheck(dt);
      // Swum a kilometre (this save's swimming counts).
      if (!this._swimDone && (p.stats.distanceSwum || 0) >= 1000) {
        this._swimDone = true;
        this._ach('swim_1k');
      }
      // Flat out on the water.
      const v = p.inVehicle ? p.vehicle : null;
      if (v && v.kind === 'boat') {
        if (Math.abs(v.vF) * 3.6 >= 120) this._ach('boat_120');
        if (v.airTime > 0.6) this._ach('boat_air');
      }
    }

    /**
     * F found nothing to get into (on foot or swimming, main.js / swim.js): beside a boat that is only scenery (a
     * moored hull, a bay boat going by, one on a trailer), say so, and where the real ones are. Not more than
     * every few seconds. True if it spoke.
     */
    lookalike(x, z) {
      const g = this.game;
      const W = VH.Water;
      if (!W || !g.hud || g.time - (this._lookT === undefined ? -99 : this._lookT) < 4) return false;
      let near = W.decorBoatNear(x, z, 4.5);
      if (!near) {
        for (const rec of this._movers || []) {
          if (!rec.b.root.visible) continue;
          const col = rec.cols[0];
          const dx = x - col.cx;
          const dz = z - col.cz;
          if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
          const lx = Math.max(0, Math.abs(dx * col.cos - dz * col.sin) - col.hx);
          const lz = Math.max(0, Math.abs(dx * col.sin + dz * col.cos) - col.hz);
          if (lx * lx + lz * lz < 4.5 * 4.5) {
            near = true;
            break;
          }
        }
      }
      if (!near) return false;
      this._lookT = g.time;
      const at = (a) => Math.hypot(x - a[0], z - a[1]) < 160;
      g.hud.showToast(at(ANCHORS[3]) ? 'Not that one. Rowing boats are for hire at the hatch by the jetty.' : at(ANCHORS[2]) ? 'Not that one. Kayaks are for hire at the hut on the beach; the jet skis wait in the shallows.' : 'Not that one. Boats you can take are marked ⚓ on the map.');
      return true;
    }

    // ----------------------------------------------------------- map and phone
    blips(out, missionRunning) {
      // Where the boats are: one marker for each harbour, always (on a job and online too): the big map shows them
      // at any distance, the radar's rim only within 1400 m.
      const P = this.game.player;
      for (const [x, z, label] of ANCHORS) out.push({ x, z, type: 'boat', label, noRim: Math.hypot(P.pos.x - x, P.pos.z - z) > 1400 });
      if (missionRunning || (this.game.mp && this.game.mp.active)) return; // (the races wait: offline and off the job only)
      if (this.run) {
        const R = this.run.R;
        const [x, z] = R.gates[this.run.next];
        out.push({ x, z, type: 'objective', label: R.name + ': next gate' });
        return;
      }
      for (const R of RACES) {
        const [x, z] = R.gates[0];
        const rec = this.records[R.id];
        out.push({ x, z, type: 'boatrace', label: R.name + ' (boat race' + (rec && rec.medal ? ', your best: ' + rec.medal : '') + ')' });
      }
    }

    /** The phone's Jobs app (phone.js asks every system that has this). */
    phoneJobs(add, run) {
      if (run || (this.game.mp && this.game.mp.active)) return;
      const money = (n) => VH.util.formatMoney(n);
      for (const R of RACES) {
        const rec = this.records[R.id];
        const T = VH.Boats.TYPES[R.boat].spec;
        const [x, z] = R.gates[0];
        add({ id: 'boat:' + R.id, kind: 'race', cat: 'jobs', icon: 'race', title: R.name, tag: rec && rec.medal ? rec.medal.toUpperCase() + ' · ' + fmt(rec.best) : 'BOAT RACE', tone: rec && rec.medal === 'gold' ? 'good' : '',
          how: R.blurb + ' Drive the ' + T.make + ' ' + T.name + ' into the start ring at ' + R.place + '. Gold: ' + fmt(R.medals.gold) + '.', pay: 'Up to ' + money(R.rewards.gold), x, z, gps: R.name });
      }
    }

    stats() {
      const out = [];
      for (const R of RACES) {
        const rec = this.records[R.id];
        if (rec && rec.best) out.push([R.name, fmt(rec.best) + (rec.medal ? ' (' + rec.medal + ')' : '')]);
      }
      const p = this.game.player;
      if ((p.stats.distanceSwum || 0) > 10) out.push(['Distance swum', ((p.stats.distanceSwum || 0) / 1000).toFixed(2) + ' km']);
      return out;
    }

    serialize() {
      // (A hired boat still waiting at its jetty comes back with the save; one Jay sits in comes back as his vehicle,
      // missions.js. The distance swum is one of the player's stats: missions.js saves those.)
      const g = this.game;
      const waiting = Object.keys(this.hired).filter((k) => {
        const v = this.hired[k];
        return v && !v.removed && !v.wrecked && v !== g.player.vehicle && !v._taken;
      });
      return { records: this.records, hires: this.hires, hired: waiting.length ? waiting : undefined };
    }

    load(d) {
      if (this.run) this._stop();
      this.records = {};
      const r = d && d.records;
      if (r && typeof r === 'object') {
        for (const R of RACES) {
          const q = r[R.id];
          if (q && +q.best > 0) this.records[R.id] = { best: +q.best, medal: MEDALS.includes(q.medal) ? q.medal : null, runs: +q.runs || 0 };
        }
      }
      this.hires = (d && +d.hires) || 0;
      this._swimDone = false;
      if (d && Array.isArray(d.hired)) for (const k of d.hired) if (k === 'rowboat' || k === 'kayak') this._tieUp(k);
    }

    reset() {
      if (this.run) this._stop();
      this.records = {};
      this.hires = 0;
      this._swimDone = false;
      this._toldRace = null; // (the clock starts again)
      this._clearBoats();
    }

    stop() {
      if (this.run) this._stop();
      this._clearBoats();
      // (Quit to the title in the water: nothing of the swim left, the stroke bar included.)
      const P = this.game.player;
      if (P && P.swim && P.state === 'swim') {
        P.swim.reset();
        P.state = 'ground';
      }
    }

    /** Police boats and hired boats go; the wakes are wiped (a new game, the title, a respawn of the world). */
    _clearBoats() {
      const g = this.game;
      for (const v of this.police) if (!v.removed && v !== g.player.vehicle) g.vehicles.remove(v);
      this.police.length = 0;
      for (const k of Object.keys(this.hired)) {
        const v = this.hired[k];
        if (v && !v.removed && v !== g.player.vehicle) g.vehicles.remove(v);
        this.hired[k] = null;
      }
      if (this.fx) this.fx.clear();
      if (this.bay) for (const b of this.bay.boats) b.hold = 0;
      if (g.frozenControls && this._froze) g.frozenControls = false;
      this._froze = false;
    }
  }

  // The map's anchor for the boats (the radar's and the big map's tables, before either draws).
  const MK = VH.MapKit;
  if (MK && MK.GLYPHS) {
    MK.GLYPHS.boat = (g) => {
      MK.roundRectPath(g, -7, -7, 14, 14, 3.4);
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(6, 9, 20, 0.92)';
      g.stroke();
      g.fillStyle = '#2a8ad8';
      g.fill();
      // An anchor: the ring, the shank, the stock and the flukes.
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(0, -4, 1.4, 0, Math.PI * 2);
      g.moveTo(0, -2.6);
      g.lineTo(0, 4.4);
      g.moveTo(-2.6, -1.2);
      g.lineTo(2.6, -1.2);
      g.moveTo(-4, 1.6);
      g.quadraticCurveTo(-3.4, 4.6, 0, 4.6);
      g.quadraticCurveTo(3.4, 4.6, 4, 1.6);
      g.stroke();
    };
    MK.PRIORITY.boat = 0;
    MK.LEGEND.push(['boat', 'Boats to take']);
    // Boat races: the race flag, named as boat races on the big map.
    if (MK.GLYPHS.race) MK.GLYPHS.boatrace = MK.GLYPHS.race;
    MK.PRIORITY.boatrace = MK.PRIORITY.race !== undefined ? MK.PRIORITY.race : 1;
  }
  const MV = VH.MapView;
  if (MV && MV.TYPES) MV.TYPES.boatrace = { name: 'Boat race', cat: 'jobs', cluster: true, labelAt: 0.75, tip: 'A boat race on the water. Bring the boat it names into the start ring and stop there to start.' };
  if (MV && MV.TYPES) MV.TYPES.boat = { name: 'Boats', cat: 'vehicles', labelAt: 0.5, tip: 'Boats you can take. At Coral Marina walk down the pontoon beside one; at Paloma Harbour step aboard over the stern from the quay; or swim up to any of them. Then F. Boat races start from the rings on the water.' };

  VH.Marinas = Marinas;
  VH.Marinas.RACES = RACES;
  if (VH.Districts) VH.Districts.register({ id: 'marinas', name: 'the marinas and the boats', plots: [], build, System: Marinas });
})();
