/*
 * entry.js — getting into vehicles: Jay walks to the door, opens it (or the
 * canopy, the hatch, the sliding door), climbs in and the door shuts behind
 * him. If someone is at the wheel, he takes the car off them, and how depends
 * on the vehicle and on what Jay has in his hands:
 *
 *   yank      open the door, grab the driver, haul them out onto the road
 *   punch     a couple of jabs through the door first, then the yank
 *   low       a low sports car: crouch, drag them up and fling them behind
 *   drag      a van or truck: up on the step, pull them down out of the cab
 *   shove     an open jeep: grab them by the collar and heave them over the side
 *   cop       a patrol car: the officer is yanked out, but gets straight back up
 *   gunpoint  Jay has a gun out: the driver opens the door and gets out with
 *             their hands up, then runs
 *
 * Doors are separate panels (the body mesh has them merged in): built the
 * first time a door opens, hinged on the vehicle's model, hidden when shut.
 *
 *   const entry = new VH.VehicleEntry(game, vehicles)
 *   entry.begin(e)        e = vehicles.entering ({ v, side, jacked, ... })
 *   entry.step(e, dt)     → true once Jay is in his seat
 *   entry.abort(e)        the car was wrecked or removed midway
 *   entry.exitDoor(v, side)  getting out: the door swings open, then shut
 *   entry.update(dt)      every frame: doors swinging
 *   entry.doorway(v, side) / holdDoor(v, side, k) / grip(v, side, out) / letGo(v, side, open)
 *                         an aircraft's door as Jay opens it in flight to jump (player.js's door beat)
 *
 * An airliner (door 'plug'): its front door is a plug door with a stair that
 * folds down from under it (VH.PlugDoor, models/albatross.js). Jay walks to
 * the stair's foot (ducking under the nose from the far side), the door
 * swings open and the stair unfolds, he climbs up and in, and the stair and
 * the door close behind him; getting out, the reverse: down the stair, which
 * stays down while he's about (planesteal.js uses the same for a plane taken
 * from the ground: vehicles.beginEnter on the flyable one).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;

  // How each vehicle opens and how Jay gets in. door: swing | scissor | gull |
  // slide | canopy | hatch | none. len: door length (m). open: how far it
  // swings (radians). climb: how high Jay steps up. low: crouch to get in.
  // jack: how a driver is pulled out. stuck: the door sticks (a tug or two).
  const DEFAULT = { door: 'swing', len: 1.05, open: 1.15, climb: 0, low: 0.15, jack: 'yank', openT: 0.42, inT: 0.5 };
  const BY_TYPE = {
    vireo: { len: 1.25, open: 1.25, low: 0.45, jack: 'low' },
    drifter: { len: 1.15, open: 1.2, low: 0.4, jack: 'low' },
    zephyr: { door: 'scissor', len: 1.2, open: 1.2, low: 0.5, jack: 'low', openT: 0.55 },
    lowrider: { len: 1.4, open: 1.0, low: 0.35, openT: 0.6, inT: 0.6 },
    ironclad: { len: 1.3, open: 1.1, low: 0.25 },
    pipit: { len: 0.95, open: 1.2 },
    beater: { len: 0.95, open: 1.05, stuck: true, openT: 0.85 },
    halcyon: {},
    cab: {},
    sovereign: { len: 1.15, open: 1.05, openT: 0.5 },
    tern: { len: 1.05, climb: 0.12, low: 0.05 },
    interceptor: { jack: 'cop' },
    unmarked: { jack: 'cop' },
    porter: { len: 0.95, climb: 0.3, low: 0, jack: 'drag', inT: 0.6 },
    medic: { len: 0.95, climb: 0.3, low: 0, jack: 'drag', inT: 0.6 },
    mesa: { len: 1.05, climb: 0.22, low: 0, jack: 'drag' },
    scout: { door: 'none', climb: 0.25, low: 0, jack: 'shove', openT: 0.2, inT: 0.55 },
    bulwark: { len: 0.95, climb: 0.55, low: 0, jack: 'drag', openT: 0.5, inT: 0.7 },
    hauler: { len: 1.0, climb: 0.7, low: 0, jack: 'drag', openT: 0.5, inT: 0.75 },
    // The airside vehicles (vehicles/airsidecars.js).
    bagtug: { door: 'none', climb: 0.3, low: 0, jack: 'shove', openT: 0.2, inT: 0.5 },
    caterer: { len: 0.95, climb: 0.75, low: 0, jack: 'drag', openT: 0.5, inT: 0.7, y0: 0.95, y1: 2.55 },
    followme: { len: 1.05, climb: 0.22, low: 0, jack: 'drag' },
    firetruck: { len: 1.0, climb: 0.85, low: 0, jack: 'drag', openT: 0.5, inT: 0.75, y0: 1.0, y1: 2.75 },
    // Aircraft and the tank: x/z place the door on the model, y0/y1 its height.
    skylark: { door: 'gull', len: 1.8, open: 1.35, climb: 0.45, low: 0.2, y0: 0.92, y1: 2.12, bail: 1.57, openT: 0.55, inT: 0.6 }, // (as painted: models/skylark.js; bail: level under the wing, over his head, to jump)
    albatross: { door: 'plug', climb: 0, low: 0, jack: 'plug', inT: 2.4 },
    talon: { door: 'canopy', len: 1.9, open: 0.85, climb: 1.9, low: 0.3, openT: 0.9, inT: 0.8, cut: 3.95 }, // (cut: its own canopy lifts, behind the windscreen's arch: models/talon.js)
    sparrow: { door: 'slide', len: 1.2, climb: 0.35, low: 0.25, y0: 1.12, y1: 2.3, openT: 0.45, inT: 0.55 }, // (as painted: models/sparrow.js)
    warden: { door: 'gull', len: 1.0, open: 1.3, climb: 0.9, low: 0.2, x: 0.77, y0: 1.84, y1: 2.6, bail: 2.75, openT: 0.6, inT: 0.7 }, // (its canopy side, on the fuselage: models/warden.js; bail: right up, out of his way, to jump)
    bastion: { door: 'hatch', len: 0.75, open: 1.9, climb: 2.35, low: 0, openT: 1.0, inT: 0.75 },
  };
  const BY_CLS = { van: 'porter', pickup: 'mesa', police: 'interceptor', sports: 'vireo', plane: 'skylark', heli: 'sparrow', tank: 'bastion' };

  // (One merged profile per kind, made once: the door beat asks every frame. Read-only.)
  const PROFILES = new Map();
  const NO_PROFILE = {};
  function profileFor(v) {
    const own = BY_TYPE[v.type] || BY_TYPE[BY_CLS[v.cls]] || NO_PROFILE;
    let pr = PROFILES.get(own);
    if (!pr) PROFILES.set(own, (pr = Object.assign({}, DEFAULT, own)));
    return pr;
  }

  let GLASS = null;
  function glassMat() {
    if (!GLASS) GLASS = new THREE.MeshStandardMaterial({ color: 0x0c1218, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.72 });
    return GLASS;
  }
  let TRIM = null;
  function trimMat() {
    if (!TRIM) TRIM = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.6, metalness: 0.2 });
    return TRIM;
  }
  // An aircraft's open doorway (the cabins have no insides): dark, over the door painted on the body.
  let HOLE = null;
  function holeMat() {
    if (!HOLE) HOLE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    return HOLE;
  }

  /** Local-space spots on a vehicle: the door's hinge line, the seat. */
  function layout(v, side, pr) {
    const m = v.model || {};
    const A = m.anchors;
    const seatY = A && A.driverSeat ? A.driverSeat.y : 0.6;
    const seatZ = A && A.driverSeat ? A.driverSeat.z : v.doorZ !== undefined ? v.doorZ : v.hz * 0.1;
    // The door's middle sits by the seat, a little forward of the hips.
    let midZ = v.doorZ !== undefined ? v.doorZ : seatZ + 0.25;
    const sill = A && A.driverSeat ? seatY - 0.34 : pr.y0 || 0.4;
    // A car: the front door runs from the windscreen pillar back to the end of
    // the front side window, its top along the window line.
    const D = VH.CarModels && VH.CarModels.DEFS && VH.CarModels.DEFS[v.type];
    const win = D && D.glass && D.glass.side && D.glass.side[0];
    if (win && D.glass.ws && typeof win.r === 'number') {
      const front = D.glass.ws[0][0] - 0.04;
      const rear = win.r - 0.05;
      return {
        seatX: side * (A && A.driverSeat ? Math.abs(A.driverSeat.x) : 0.35),
        seatY,
        seatZ,
        midZ: (front + rear) / 2,
        len: Math.max(0.7, front - rear),
        x: side * (v.hx - 0.05),
        y0: sill + 0.06,
        belt: win.b,
        y1: win.t + 0.03,
      };
    }
    return {
      seatX: side * (A && A.driverSeat ? Math.abs(A.driverSeat.x) : 0.35),
      seatY,
      seatZ: v.cockpit ? v.cockpit.z : seatZ,
      midZ,
      x: side * (pr.x !== undefined ? pr.x : v.hx - 0.02),
      y0: pr.y0 !== undefined ? pr.y0 : sill + 0.06,
      y1: pr.y1 !== undefined ? pr.y1 : Math.max(sill + 0.7, v.height * 0.94),
      belt: pr.y1 !== undefined ? lerp(pr.y0, pr.y1, 0.5) : lerp(sill, v.height, 0.62),
    };
  }

  /**
   * The colour painted on an aircraft's body (its vertex colours) over the lower half of door L, into out: seen
   * from outside at three spots across it (the stripes and outlines are patches over the hull), the one two of them
   * agree on, else the middle one's. Once, as the door is built.
   */
  let RC = null;
  function hullColour(mesh, L, pr, out, at) {
    const C = mesh.geometry.attributes.color;
    out.setRGB(1, 1, 1);
    if (!C) return out;
    if (!RC) RC = { ray: new THREE.Raycaster(), o: new THREE.Vector3(), d: new THREE.Vector3(), hits: [] };
    mesh.updateWorldMatrix(true, false);
    const len = L.len || pr.len || 1;
    const y = at !== undefined ? at : (L.y0 + L.belt) / 2;
    const s = Math.sign(L.x) || 1;
    const hit = [-1, -1, -1];
    for (let k = 0; k < 3; k++) {
      const z = L.midZ + (k - 1) * len * 0.3;
      mesh.localToWorld(RC.o.set(L.x + s * 2, y, z));
      mesh.localToWorld(RC.d.set(L.x, y, z)).sub(RC.o).normalize();
      RC.ray.set(RC.o, RC.d);
      RC.hits.length = 0;
      mesh.raycast(RC.ray, RC.hits);
      let best = null;
      for (const h of RC.hits) if (h.face && (!best || h.distance < best.distance)) best = h;
      if (best) hit[k] = best.face.a;
    }
    const same = (a, b) => a >= 0 && b >= 0 && Math.abs(C.getX(a) - C.getX(b)) + Math.abs(C.getY(a) - C.getY(b)) + Math.abs(C.getZ(a) - C.getZ(b)) < 0.06;
    const i = same(hit[0], hit[2]) ? hit[0] : hit[1] >= 0 ? hit[1] : hit[0] >= 0 ? hit[0] : hit[2];
    if (i >= 0) out.setRGB(C.getX(i), C.getY(i), C.getZ(i));
    return out;
  }

  /**
   * What an aircraft's door panel and doorway take from its body (once per body geometry and door): the colours
   * painted down the panel's height (rows from y0 up to the belt: a stripe across the door is on the panel too)
   * and the doorway as a grid laid on the body's own curve (rays in from outside, the hit nearest the door's
   * plane), so it never stands out past the hull or hangs under it.
   */
  const HULL = new WeakMap();
  const ROWS = 8;
  const HOLE_NZ = 5;
  const HOLE_NY = 6;
  function hullFit(mesh, L, pr, side) {
    let by = HULL.get(mesh.geometry);
    if (!by) HULL.set(mesh.geometry, (by = {}));
    const key = side + ':' + L.midZ + ':' + L.y0;
    if (by[key]) return by[key];
    const rows = [];
    for (let i = 0; i <= ROWS; i++) rows.push(hullColour(mesh, L, pr, new THREE.Color(), lerp(L.y0, L.belt, i / ROWS)));
    // The doorway: (HOLE_NZ + 1) x (HOLE_NY + 1) points, in the body mesh's own frame (it hangs on that mesh).
    if (!RC) RC = { ray: new THREE.Raycaster(), o: new THREE.Vector3(), d: new THREE.Vector3(), hits: [] };
    mesh.updateWorldMatrix(true, false);
    const len = L.len || pr.len || 1;
    const pts = new Float32Array((HOLE_NZ + 1) * (HOLE_NY + 1) * 3);
    const ok = new Uint8Array((HOLE_NZ + 1) * (HOLE_NY + 1));
    const P = new THREE.Vector3();
    for (let iz = 0; iz <= HOLE_NZ; iz++) {
      for (let iy = 0; iy <= HOLE_NY; iy++) {
        const z = L.midZ - len / 2 + 0.02 + ((len - 0.04) * iz) / HOLE_NZ;
        const y = L.y0 + 0.02 + ((L.y1 - L.y0 - 0.04) * iy) / HOLE_NY;
        mesh.localToWorld(RC.o.set(L.x + side * 1.5, y, z));
        mesh.localToWorld(RC.d.set(L.x, y, z)).sub(RC.o).normalize();
        RC.ray.set(RC.o, RC.d);
        RC.hits.length = 0;
        mesh.raycast(RC.ray, RC.hits);
        let best = null;
        let bd = 0.35;
        for (const h of RC.hits) {
          const lx = mesh.worldToLocal(P.copy(h.point)).x;
          if (Math.abs(lx - L.x) < bd) {
            bd = Math.abs(lx - L.x);
            best = h;
          }
        }
        const j = iz * (HOLE_NY + 1) + iy;
        if (!best) continue;
        // (A centimetre out from the skin, over the door painted on it.)
        mesh.worldToLocal(P.copy(best.point).addScaledVector(RC.d, -0.012));
        pts[j * 3] = P.x;
        pts[j * 3 + 1] = P.y;
        pts[j * 3 + 2] = P.z;
        ok[j] = 1;
      }
    }
    // (Below the belly or past the hull's edge: folded onto the nearest point there is in its column, or a whole
    // column onto the nearest column that has one; none at all, no doorway.)
    const NC = HOLE_NY + 1;
    const has = [];
    for (let iz = 0; iz <= HOLE_NZ; iz++) {
      has[iz] = false;
      for (let iy = 0; iy <= HOLE_NY; iy++) if (ok[iz * NC + iy]) has[iz] = true;
      if (!has[iz]) continue;
      for (let iy = 0; iy <= HOLE_NY; iy++) {
        const j = iz * NC + iy;
        if (ok[j]) continue;
        let near = -1;
        for (let d = 1; d <= HOLE_NY && near < 0; d++) {
          if (iy + d <= HOLE_NY && ok[j + d]) near = j + d;
          else if (iy - d >= 0 && ok[j - d]) near = j - d;
        }
        for (let a = 0; a < 3; a++) pts[j * 3 + a] = pts[near * 3 + a];
      }
    }
    let any = false;
    for (let iz = 0; iz <= HOLE_NZ; iz++) {
      if (has[iz]) {
        any = true;
        continue;
      }
      let from = -1;
      for (let d = 1; d <= HOLE_NZ && from < 0; d++) {
        if (iz + d <= HOLE_NZ && has[iz + d]) from = iz + d;
        else if (iz - d >= 0 && has[iz - d]) from = iz - d;
      }
      if (from >= 0) pts.copyWithin(iz * NC * 3, from * NC * 3, (from + 1) * NC * 3);
    }
    by[key] = { rows, hole: any ? pts : null };
    return by[key];
  }

  /** The doorway's mesh from those points: dark, the cabin's dim inside, darker round its frame and down low. */
  function holeGeometry(F, side) {
    const NZ = HOLE_NZ;
    const NY = HOLE_NY;
    const n = (NZ + 1) * (NY + 1);
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let iz = 0; iz <= NZ; iz++) {
      for (let iy = 0; iy <= NY; iy++) {
        const j = iz * (NY + 1) + iy;
        const rim = iz === 0 || iz === NZ || iy === 0 || iy === NY;
        if (rim) c.setHex(0x07080a);
        else c.setHex(0x101215).lerp(c2.setHex(0x4a5058), Math.pow(iy / NY, 1.4));
        col[j * 3] = c.r;
        col[j * 3 + 1] = c.g;
        col[j * 3 + 2] = c.b;
      }
    }
    const idx = [];
    for (let iz = 0; iz < NZ; iz++) {
      for (let iy = 0; iy < NY; iy++) {
        const a = iz * (NY + 1) + iy;
        const b = a + NY + 1; // (z + 1)
        const d = a + 1; //      (y + 1)
        const e = b + 1;
        // (Facing out of the door's side.)
        if (side > 0) idx.push(a, d, b, d, e, b);
        else idx.push(a, b, d, d, b, e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(F.hole.slice(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const c2 = new THREE.Color();

  /** A door panel's paint carries the body's rows of colour (F.rows, y0..belt), by each vertex's height (frame y). */
  function paintRows(mesh, F, L, baseY) {
    const pos = mesh.geometry.attributes.position;
    const C = mesh.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const f = clamp((baseY + pos.getY(i) - L.y0) / Math.max(0.01, L.belt - L.y0), 0, 1) * ROWS;
      const k = Math.min(ROWS - 1, Math.floor(f));
      c2.copy(F.rows[k]).lerp(F.rows[k + 1], f - k);
      C.setXYZ(i, c2.r, c2.g, c2.b);
    }
    C.needsUpdate = true;
  }

  /**
   * An aircraft's own canopy (its model's glass: the Talon's bubble) cut behind the windscreen's arch (z cut) into
   * the part that lifts (the bubble's top half there) and the rest (the windscreen, the half buried in the nose),
   * both drawn from the model's own vertices; with the bubble's rim height, half-width and back end. Once per
   * model geometry; null if there is no glass behind the cut.
   */
  const CUTS = new WeakMap();
  function canopyCut(geo, cut) {
    let c = CUTS.get(geo);
    if (c !== undefined) return c;
    const P = geo.attributes.position;
    const I = geo.index;
    const n = I ? I.count : P.count;
    const at = (i) => (I ? I.getX(i) : i);
    const span = (i, get) => {
      const a = get.call(P, at(i));
      const b = get.call(P, at(i + 1));
      const e = get.call(P, at(i + 2));
      return [Math.min(a, b, e), Math.max(a, b, e)];
    };
    let y0 = Infinity;
    let y1 = -Infinity;
    let half = 0;
    let back = Infinity;
    for (let i = 0; i < n; i += 3) {
      const z = span(i, P.getZ);
      if ((z[0] + z[1]) / 2 >= cut) continue;
      const y = span(i, P.getY);
      const x = span(i, P.getX);
      y0 = Math.min(y0, y[0]);
      y1 = Math.max(y1, y[1]);
      half = Math.max(half, -x[0], x[1]);
      back = Math.min(back, z[0]);
    }
    c = null;
    if (y1 > y0) {
      const rim = (y0 + y1) / 2;
      const lift = [];
      const stay = [];
      for (let i = 0; i < n; i += 3) {
        const z = span(i, P.getZ);
        const y = span(i, P.getY);
        (z[0] + z[1]) / 2 < cut && (y[0] + y[1]) / 2 >= rim ? lift.push(at(i), at(i + 1), at(i + 2)) : stay.push(at(i), at(i + 1), at(i + 2));
      }
      const part = (list) => {
        const g = new THREE.BufferGeometry();
        for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name]);
        g.setIndex(list);
        return g;
      };
      c = { lift: part(lift), stay: part(stay), rim, half, back };
    }
    CUTS.set(geo, c);
    return c;
  }

  /** The height of an aircraft's body (its paint mesh) at x, z of its own frame, from above; or null. */
  function hullTop(mesh, x, z) {
    if (!RC) RC = { ray: new THREE.Raycaster(), o: new THREE.Vector3(), d: new THREE.Vector3(), hits: [] };
    mesh.updateWorldMatrix(true, false);
    mesh.localToWorld(RC.o.set(x, 12, z));
    mesh.localToWorld(RC.d.set(x, 0, z)).sub(RC.o).normalize();
    RC.ray.set(RC.o, RC.d);
    RC.hits.length = 0;
    mesh.raycast(RC.ray, RC.hits);
    let best = null;
    for (const h of RC.hits) if (!best || h.distance < best.distance) best = h;
    return best ? mesh.worldToLocal(RC.o.copy(best.point)).y : null;
  }

  /** A door panel for one side: a pivot at the hinge, the panel hanging off it. */
  function buildDoor(v, side, pr) {
    const m = v.model;
    if (!m || !m.root || pr.door === 'none' || pr.door === 'astride') return null;
    const L = layout(v, side, pr);
    const pivot = new THREE.Group();
    pivot.name = 'door';
    const panel = new THREE.Group();
    pivot.add(panel);
    // The body's paint; a livery (the colours painted into the body) gets its main colour.
    let paint = m.paintMesh ? m.paintMesh.material : trimMat();
    let F = null;
    if (!m.paintMesh && m.paint && m.meshes && m.meshes[0]) {
      // (An aircraft's: the colours painted on its body where the door is, row by row, so a white hull with a
      // coloured stripe across the door gets a white door with that stripe: paintRows.)
      paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.2 });
      if (pr.door === 'gull' || pr.door === 'slide') F = hullFit(m.meshes[0], L, pr, side);
      else hullColour(m.meshes[0], L, pr, paint.color);
    } else if (m.livery && m.color !== undefined) {
      paint = new THREE.MeshStandardMaterial({ color: m.color, vertexColors: true, roughness: 0.35, metalness: 0.4 });
    }
    const add = (geo, mat, x, y, z) => {
      // White vertex colours: the car paint multiplies them in.
      const n = geo.attributes.position.count;
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      panel.add(mesh);
      if (mat === paint) painted.push(mesh);
      return mesh;
    };
    const painted = [];
    const len = L.len || pr.len;
    const T = 0.06;
    let parent = m.root;
    let hole = null;
    // Where a hand pushes it open from inside (the panel's frame): the door beat (player.js).
    const grip = new THREE.Vector3();
    let glass = null;
    let sill = null;
    if (pr.door === 'hatch') {
      // A round hatch on the turret roof, hinged on its back edge.
      const turret = m.turret || m.root;
      parent = turret;
      pivot.position.set(side * 0.55, turret === m.root ? v.height : 1.28, -0.25 - len / 2);
      add(new THREE.CylinderGeometry(len / 2, len / 2, 0.08, 18), m.metal || trimMat(), 0, 0.04, len / 2);
      add(new THREE.BoxGeometry(0.08, 0.05, len * 0.5), trimMat(), 0, 0.1, len / 2);
    } else if (pr.door === 'canopy' && pr.cut !== undefined && m.glassMesh && canopyCut(m.glassMesh.userData.fullGeo || m.glassMesh.geometry, pr.cut)) {
      // Its own canopy, hinged at its back on the spine (the windscreen stays): while it is up the model's glass
      // shows only the rest (_poseDoor). The sill is the body beside the cockpit.
      const c = v.cockpit || { z: 2, y: 2.4 };
      const gm = m.glassMesh;
      const cut = canopyCut(gm.userData.fullGeo || gm.geometry, pr.cut); // (fullGeo: its own, before an ejection blew the canopy off)
      pivot.position.set(0, cut.rim, cut.back + 0.1);
      const mesh = new THREE.Mesh(cut.lift, gm.material);
      mesh.position.copy(pivot.position).negate();
      mesh.castShadow = true;
      panel.add(mesh);
      glass = { mesh: gm, full: gm.userData.fullGeo || gm.geometry, stay: cut.stay };
      grip.set(side * (cut.half - 0.1), 0.02, c.z - pivot.position.z);
      const y = m.meshes && m.meshes[0] ? hullTop(m.meshes[0], side * (cut.half + 0.08), c.z) : null;
      sill = { half: cut.half, y: y !== null ? y : cut.rim, front: pr.cut };
    } else if (pr.door === 'canopy') {
      // A bubble over the cockpit, hinged at its back.
      const c = v.cockpit || { z: 2, y: 2.4 };
      pivot.position.set(0, c.y + 0.05, c.z - len * 0.55);
      const dome = new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      dome.scale(1.1, 0.8, len);
      add(dome, glassMat(), 0, 0, len * 0.5);
      add(new THREE.TorusGeometry(0.55, 0.035, 6, 20, Math.PI), trimMat(), 0, 0, len * 0.5).rotation.set(0, Math.PI / 2, 0);
      grip.set(side * 0.36, -0.03, len * 0.55);
    } else {
      const y0 = L.y0;
      const belt = L.belt;
      const y1 = L.y1;
      // Hinge on the front edge (a gull door's on the top edge).
      const front = L.midZ + len / 2;
      if (F && F.hole) {
        // (An aircraft's: the doorway behind it, shown while it is open, on the body's own curve.)
        hole = new THREE.Mesh(holeGeometry(F, side), holeMat());
        hole.visible = false;
        m.meshes[0].add(hole);
      }
      if (pr.door === 'gull') {
        pivot.position.set(L.x, y1, L.midZ);
        const pm = add(new THREE.BoxGeometry(T, belt - y0, len, 1, F ? ROWS : 1, 1), paint, 0, (y0 + belt) / 2 - y1, 0);
        if (F) paintRows(pm, F, L, y1 + pm.position.y);
        add(new THREE.BoxGeometry(T * 0.6, y1 - belt - 0.05, len - 0.12), glassMat(), 0, (belt + y1) / 2 - y1, 0);
        grip.set(side * 0.035, y0 - y1 + 0.05, len * 0.25); // (round its lower edge: his fingers show)
      } else {
        grip.set(side * 0.03, belt - 0.05, 0); // (round its front edge: his fingers show, by the handle)
        pivot.position.set(L.x, 0, front);
        const pm = add(new THREE.BoxGeometry(T, belt - y0, len, 1, F ? ROWS : 1, 1), paint, 0, (y0 + belt) / 2, -len / 2);
        if (F) paintRows(pm, F, L, pm.position.y);
        if (y1 > belt + 0.15) {
          // The window, in a thin frame.
          const h = y1 - belt;
          add(new THREE.BoxGeometry(T * 0.5, h - 0.06, len - 0.14), glassMat(), 0, belt + h / 2, -len / 2);
          add(new THREE.BoxGeometry(T * 0.7, 0.04, len - 0.06), trimMat(), 0, y1 - 0.02, -len / 2);
          add(new THREE.BoxGeometry(T * 0.7, h, 0.05), trimMat(), 0, belt + h / 2, -len + 0.04);
        }
        // The handle (an aircraft's by its front edge, where a hand pulls it back: the door beat's close-up).
        add(new THREE.BoxGeometry(0.03, 0.035, 0.16), trimMat(), side * 0.04, belt - 0.07, F ? -0.12 : -len + 0.18);
      }
    }
    pivot.visible = false;
    parent.add(pivot);
    return { v, side, pr, pivot, painted, angle: 0, target: 0, closeIn: 0, hole, grip, wide: 0, wideTo: 0, glass, sill };
  }

  class VehicleEntry {
    constructor(game, vehicles) {
      this.game = game;
      this.vehicles = vehicles;
      this.doors = new Map(); // v.id:side → door
      this._p = new THREE.Vector3();
      this.plugs = new Map(); // v.id → { v, rig }: airliners whose door and stair this steps
      this.exiting = null; //   Jay on his way down an airliner's stair
      // In a plane or a helicopter, however he got there (seated by a job or a load too): its door built and its
      // shaders compiled now, not on the first frames of a door beat.
      VH.events.on('vehicle:enter', (e) => {
        const v = e && e.v;
        if (!v || !(v.kind === 'plane' || v.kind === 'heli') || v.puppet) return;
        this._compileDoor(this.door(v, v.doorSide || (this.doors.has(v.id + ':-1') && !this.doors.has(v.id + ':1') ? -1 : 1))); // (the beat's: player.js)
      });
    }

    /** A door's shaders built now, in the scene's lighting as it is (hidden while shut, so shown for it a moment). */
    _compileDoor(d) {
      const G = this.game;
      const R = G.renderer && G.renderer.renderer;
      if (!d || d.real || !R || !R.compile || !G.scene) return;
      // (Into the picture's own target, as the scene is drawn with the effects on: postfx.js.)
      const post = G.renderer.post;
      const prev = R.getRenderTarget();
      R.setRenderTarget(post && post.enabled && post.sceneRT ? post.sceneRT : null);
      for (const o of [d.pivot, d.hole]) {
        if (!o) continue;
        const was = o.visible;
        o.visible = true;
        try {
          R.compile(o, G.renderer.camera, G.scene);
        } catch (err) {
          // (It is built on first use then, as before.)
        }
        o.visible = was;
      }
      R.setRenderTarget(prev);
    }

    // ------------------------------------------------------------ doors
    door(v, side) {
      // (The one asked for last, again: the door beat's, every frame, with no key made.)
      const last = this._lastDoor;
      if (last && last.v === v && last.side === side) return last;
      const key = v.id + ':' + side;
      let d = this.doors.get(key);
      if (d && d.v !== v) d = null;
      if (!d) {
        const pr = profileFor(v);
        const m = v.model;
        if (pr.door === 'plug') return null; // (an airliner's: its rig, below)
        // A car's own door (cut from its body, vehicles/carmodels.js), else a panel.
        if (m && m.doorPivot && (pr.door === 'swing' || pr.door === 'scissor')) {
          d = { v, side, pr, pivot: m.doorPivot(side), real: true, painted: [], angle: 0, target: 0, closeIn: 0, wide: 0, wideTo: 0 };
        } else d = buildDoor(v, side, pr);
        if (!d) return null;
        this.doors.set(key, d);
      }
      this._lastDoor = d;
      return d;
    }

    /** Pose a door: 0 shut .. 1 wide open. */
    _poseDoor(d) {
      const a = d.angle;
      const p = d.pivot;
      // Opening: in the car's paint as it is now (a respray, damage).
      const m = d.v.model;
      if (d.real) m.setDoorOpen(d.side, a > 0.004); // the car shows its openings and the door piece
      else {
        if (!p.visible && a > 0.004 && m && m.paintMesh && !m.livery) for (const mesh of d.painted) mesh.material = m.paintMesh.material;
        const was = p.visible;
        p.visible = a > 0.004;
        if (d.hole) d.hole.visible = p.visible;
        if (d.glass && was !== p.visible) this._canopyUp(d, p.visible);
        if (!p.visible) d.wide = d.wideTo = 0;
      }
      const pr = d.pr;
      const s = d.side;
      const k = smoothstep(0, 1, a);
      if (pr.door === 'swing') p.rotation.set(0, -s * pr.open * k, 0);
      else if (pr.door === 'scissor') p.rotation.set(pr.open * k, -s * 0.18 * k, 0, 'YXZ');
      else if (pr.door === 'gull') p.rotation.set(0, 0, s * (pr.bail ? lerp(pr.open, pr.bail, smoothstep(0, 1, d.wide)) : pr.open) * k); // (wide: holdDoor)
      else if (pr.door === 'canopy') p.rotation.set(-pr.open * k, 0, 0);
      else if (pr.door === 'hatch') p.rotation.set(-pr.open * k, 0, 0);
      else if (pr.door === 'slide') {
        p.rotation.set(0, 0, 0);
        p.position.x = s * (d.v.hx - 0.02 + 0.08 * Math.min(1, k * 4));
        p.position.z = (d.base === undefined ? (d.base = p.position.z) : d.base) - pr.len * 0.95 * k;
      }
    }

    /** An aircraft's own canopy as canopyCut cuts it ({ lift, stay, ... }), or null: the Talon's ejection (eject.js). */
    canopyOf(v) {
      const pr = profileFor(v);
      const gm = v.model && v.model.glassMesh;
      if (pr.door !== 'canopy' || pr.cut === undefined || !gm) return null;
      // (Its whole glass, kept: it is drawn without the canopy while that is up, and for good once it has gone.)
      if (!gm.userData.fullGeo) {
        let full = gm.geometry;
        for (const s of [1, -1]) {
          const d = this.doors.get(v.id + ':' + s);
          if (d && d.v === v && d.glass) full = d.glass.full;
        }
        gm.userData.fullGeo = full;
      }
      return canopyCut(gm.userData.fullGeo, pr.cut);
    }

    /** An aircraft's own canopy up (its glass drawn without it) or down again; counted, either side's door. */
    _canopyUp(d, up) {
      const u = d.glass.mesh.userData;
      u.canopyUp = Math.max(0, (u.canopyUp || 0) + (up ? 1 : -1));
      d.glass.mesh.geometry = u.canopyUp > 0 ? d.glass.stay : d.glass.full;
    }

    update(dt) {
      this._plugTick(dt);
      for (const [key, d] of this.doors) {
        if (d.v.removed || !d.v.model) {
          if (this._lastDoor === d) this._lastDoor = null;
          if (d.glass && d.pivot.visible) this._canopyUp(d, false);
          if (d.pivot.parent && !d.real) d.pivot.parent.remove(d.pivot);
          if (d.hole) d.hole.removeFromParent();
          this.doors.delete(key);
          continue;
        }
        if (d.closeIn > 0) {
          d.closeIn -= dt;
          if (d.closeIn <= 0) d.target = 0;
        }
        // (Swung right up for the jump, back to its usual opening once someone gets in or out by it again.)
        if (d.wide !== d.wideTo) {
          d.wide = d.wideTo > d.wide ? Math.min(d.wideTo, d.wide + dt * 1.6) : Math.max(d.wideTo, d.wide - dt * 1.6);
          if (d.angle === d.target) this._poseDoor(d);
        }
        if (d.angle === d.target && !d.jiggle) continue;
        const was = d.angle;
        const rate = d.target > d.angle ? 3.2 : 4.2;
        d.angle = d.target > d.angle ? Math.min(d.target, d.angle + dt * rate) : Math.max(d.target, d.angle - dt * rate);
        // Shutting: a thunk as it closes.
        if (was > 0 && d.angle === 0 && d.target === 0) VH.events.emit('vehicle:door', { v: d.v, open: false });
        this._poseDoor(d);
      }
    }

    /** Out of a vehicle: the door swings open, then shut a moment later. */
    exitDoor(v, side) {
      if (profileFor(v).door === 'plug') return this._plugExit(v);
      const d = this.door(v, side || 1);
      if (!d) return;
      d.wideTo = 0;
      d.angle = Math.max(d.angle, 0.85);
      d.target = 1;
      d.closeIn = 0.55;
      this._poseDoor(d);
    }

    // ------------------------------------- the door beat (player.js, skycine.js)
    /**
     * An aircraft's door as an opening, in its own frame (x left, y up from its base, z ahead): x the door's
     * plane, y0 the sill, y1 the top, z0..z1 its back and front edges; kind as the profile (or 'plug').
     */
    doorway(v, side, out) {
      const pr = profileFor(v);
      out = out || {};
      out.kind = pr.door;
      out.side = side;
      if (pr.door === 'plug') {
        // (The airliner's front door: its sill, as its rig has it; 0.84 by 1.8 m, as painted.)
        const S = VH.PlugDoor ? VH.PlugDoor.SILL : { x: v.hx, y: 3, z: v.doorZ || 0 };
        out.x = side * Math.abs(S.x);
        out.y0 = S.y;
        out.y1 = S.y + 1.8;
        out.z0 = S.z - 0.42;
        out.z1 = S.z + 0.42;
        return out;
      }
      const L = layout(v, side, pr);
      const len = L.len || pr.len;
      if (pr.door === 'canopy') {
        // (Over the cockpit: the sill is its rim, where the canopy sits, as wide as the canopy built below.)
        const c = v.cockpit || { z: 2, y: 2.4 };
        const d = this.door(v, side);
        const S = d && d.sill;
        if (S) {
          // (Its own canopy's: the body beside the cockpit, up to the windscreen's arch.)
          out.x = side * (S.half + 0.09);
          out.y0 = S.y;
          out.y1 = S.y + 0.4;
          out.z0 = c.z - len * 0.55;
          out.z1 = Math.min(c.z + len * 0.4, S.front - 0.05);
          return out;
        }
        out.x = side * 0.58;
        out.y0 = c.y + 0.02;
        out.y1 = c.y + 0.42;
        out.z0 = c.z - len * 0.55;
        out.z1 = c.z + len * 0.4;
        return out;
      }
      out.x = L.x;
      out.y0 = L.y0;
      out.y1 = L.y1;
      out.z0 = L.midZ - len / 2;
      out.z1 = L.midZ + len / 2;
      return out;
    }

    /** That door held at k (0 shut .. 1 open) from now on, whoever pushes it (built now if it never opened). */
    holdDoor(v, side, k) {
      if (profileFor(v).door === 'plug') {
        const rig = VH.PlugDoor && VH.PlugDoor.rig(v.model);
        if (rig) {
          rig.want('bail', k, 0);
          rig.set(k, 0);
        }
        return;
      }
      const d = this.door(v, side);
      if (!d) return;
      d.angle = d.target = clamp(k, 0, 1);
      d.closeIn = 0;
      d.wide = d.wideTo = 1; // (a gull door swung right up, if its profile says how far: bail)
      this._poseDoor(d);
    }

    /** Where a hand pushes that door from inside, as it is posed now (world), into out; null if it has none. */
    grip(v, side, out) {
      if (profileFor(v).door === 'plug') {
        const rig = VH.PlugDoor && VH.PlugDoor.rig(v.model);
        if (!rig || !rig.panel) return null;
        rig.panel.updateWorldMatrix(true, false);
        return rig.panel.localToWorld(out.set(-side * 0.08, -0.05, -0.3));
      }
      const d = this.door(v, side);
      if (!d || !d.grip) return null;
      d.pivot.updateWorldMatrix(true, false);
      return d.pivot.localToWorld(out.copy(d.grip));
    }

    /** Let go of it: left open (an aircraft he has jumped out of) or eased shut (the beat called off). */
    letGo(v, side, open) {
      if (profileFor(v).door === 'plug') {
        const rig = VH.PlugDoor && VH.PlugDoor.rig(v.model);
        if (rig) {
          if (open) rig.want('bail', 1, 0);
          else rig.drop('bail');
          this._plugRig(v); // (stepped from now on: shut it, or keep it open until someone flies it)
        }
        return;
      }
      const d = this.doors.get(v.id + ':' + side);
      if (!d || d.v !== v) return;
      d.target = open ? 1 : 0;
      d.closeIn = 0;
    }

    // ------------------------------------------------- an airliner's stair
    /** The door and stair rig of an airliner (stepped every frame from now on), or null. */
    _plugRig(v) {
      const rig = VH.PlugDoor ? VH.PlugDoor.rig(v.model) : null;
      if (!rig) return null;
      const t = this.plugs.get(v.id);
      if (!t || t.v !== v || t.rig !== rig) this.plugs.set(v.id, { v, rig });
      return rig;
    }

    /** Where a point on the stair is in the world (model frame k: VH.PlugDoor.stairPoint). */
    _stairW(v, k, out) {
      const q = VH.PlugDoor.stairPoint(k, this._sp || (this._sp = {}));
      return this._w(v, q.x, q.y, q.z, out);
    }

    _plugTick(dt) {
      const p = this.game.player;
      for (const [id, t] of this.plugs) {
        const v = t.v;
        if (v.removed || !v.model || v.model._plug !== t.rig) {
          this.plugs.delete(id);
          continue;
        }
        // Left open by his jump (the door beat): shut once someone flies it again.
        if (t.rig.req.bail && v.driver) t.rig.drop('bail');
        // Left down for Jay after he got out: up again once he's gone (or the plane moves).
        if (t.rig.req.exit && !(this.exiting && this.exiting.v === v)) {
          const far = p.inVehicle || Math.hypot(p.pos.x - v.pos.x, p.pos.z - v.pos.z) > 45;
          if (far || v.speed > 1.5) t.rig.drop('exit');
        }
        t.rig.step(dt);
        if (!Object.keys(t.rig.req).length && t.rig.door === 0) this.plugs.delete(id);
      }
      if (this.exiting) this._plugExitStep(dt);
    }

    /** Getting in: the way to the foot of the stair (under the nose from the far side). */
    _plugBegin(e) {
      const v = e.v;
      const rig = this._plugRig(v);
      if (!rig) return false;
      const p = this.game.player;
      e.plug = true;
      e.rig = rig;
      e.side = 1;
      e.lift = 0;
      if (this.exiting) this._plugExitEnd('handover');
      rig.drop('exit');
      rig.want('entry', 1, 1); // (opening as he comes over)
      const F = VH.PlugDoor.FOOT;
      const l = v.worldToLocal(p.pos.x, p.pos.z, {});
      const pts = [[l.x, l.z]];
      // From the other side: duck under the belly just aft of the nose wheel.
      if (l.x < 1.2) pts.push([Math.min(l.x, -2.4), 12.6], [2.4, 12.6]);
      pts.push([F.x, F.z]);
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      e.path = pts;
      e.pathLen = len;
      e.walkT = Math.max(0.25, len / 3.6);
      // A pilot aboard (one being flown): they come down the stair and run.
      e.style = e.jacked ? 'plug' : null;
      return true;
    }

    _plugStep(e, dt) {
      const g = this.game;
      const p = g.player;
      const v = e.v;
      const rig = e.rig;
      e.t += dt;
      const face = Math.atan2(-Math.cos(v.yaw), Math.sin(v.yaw)); // toward the plane, up the stair
      if (e.phase === 'walk') {
        // Along the way at a brisk walk, crouched under the belly.
        let d = Math.min(e.pathLen, (e.t / e.walkT) * e.pathLen);
        let i = 1;
        while (i < e.path.length - 1 && d > Math.hypot(e.path[i][0] - e.path[i - 1][0], e.path[i][1] - e.path[i - 1][1])) {
          d -= Math.hypot(e.path[i][0] - e.path[i - 1][0], e.path[i][1] - e.path[i - 1][1]);
          i++;
        }
        const a = e.path[i - 1];
        const b = e.path[i];
        const sl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const k = Math.min(1, d / sl);
        const lx = a[0] + (b[0] - a[0]) * k;
        const lz = a[1] + (b[1] - a[1]) * k;
        const w = this._w(v, lx, 0, lz, this._p);
        p.pos.x = w.x;
        p.pos.z = w.z;
        const wb = v.localToWorld(b[0], b[1], {});
        const wa = v.localToWorld(a[0], a[1], {});
        if (sl > 0.05) p.heading = VH.math.dampAngle(p.heading, Math.atan2(wb.x - wa.x, wb.z - wa.z), 10, dt);
        this._pose({ w: 0, speed: e.t < e.walkT ? 3.4 : 0, crouch: Math.abs(lx) < 2.3 && lz < 14.5 ? 0.6 : 0 });
        if (e.t >= e.walkT) {
          e.phase = 'open';
          e.t = 0;
        }
        return false;
      }
      if (e.phase === 'open') {
        // At the foot, looking up: the door swings open and the stair folds down to him.
        this._plugRig(v);
        rig.want('entry', 1, 1);
        p.heading = VH.math.dampAngle(p.heading, face, 8, dt);
        const w = this._stairW(v, -0.12, this._p);
        p.pos.x = w.x;
        p.pos.z = w.z;
        this._pose({ w: 0, speed: 0 });
        if (e.jacked && !e._out && rig.door > 0.9) {
          // Whoever was flying it comes down past him and legs it.
          e._out = true;
          const ev = { v, side: 1, x: w.x, z: w.z, style: 'gunpoint' };
          VH.events.emit('vehicle:jack', ev);
          const a = ev.agents && ev.agents[0];
          if (a && !a.dead) {
            a.held = null;
            a.pos.set(w.x + Math.cos(v.yaw) * 0.8, v.pos.y, w.z - Math.sin(v.yaw) * 0.8);
            const crowd = g.crowd;
            if (!a.brain && crowd && crowd._flee) crowd._flee(a, v.pos.x, v.pos.z, 7);
            VH.events.emit('vehicle:jacked', { v, agent: a, style: 'gunpoint' });
          }
        }
        if (rig.ready && e.t > 0.25) {
          e.phase = 'climb';
          e.t = 0;
        }
        return false;
      }
      // Up the stair and in through the door.
      const T = e.pr.inT;
      const k = Math.min(1, e.t / T);
      const w = this._stairW(v, k * 1.3, this._p);
      p.pos.x = w.x;
      p.pos.z = w.z;
      p.pos.y = w.y;
      p.heading = face;
      this._pose({ w: 0, speed: k < 0.97 ? 2.0 : 0 });
      if (k > 0.9 && p.model.root.visible) p.model.setVisible(false);
      return k >= 1;
    }

    /** Getting out of an airliner: the door opens, the stair comes down, and down it he walks. */
    _plugExit(v) {
      const rig = this._plugRig(v);
      if (!rig) return;
      const g = this.game;
      const p = g.player;
      // Only where the stair reaches the ground (not on a roof, not rolling).
      const F = this._stairW(v, 0, {});
      const gy = g.physics.groundHeight(F.x, F.z, v.pos.y + 1);
      if (Math.abs(gy - v.pos.y) > 0.6 || v.speed > 2) {
        rig.want('exit', 1, 0);
        return;
      }
      rig.want('exit', 1, 1);
      if (this.exiting) this._plugExitEnd('handover');
      this.exiting = { v, rig, t: 0, phase: 'door' };
      p.frozen = true;
      p.model.setVisible(false);
      const w = this._stairW(v, 1.3, this._p);
      p.pos.set(w.x, w.y, w.z);
      p.prevPos.copy(p.pos);
      p.heading = p.prevHeading = Math.atan2(Math.cos(v.yaw), -Math.sin(v.yaw)); // facing out
      p.vel.set(0, 0, 0);
      // The view from outside, looking up at the door: he comes out and down towards it.
      const r = g.cameraRig;
      if (r) {
        r.yaw = Math.atan2(-Math.cos(v.yaw), Math.sin(v.yaw));
        r.pitch = 0.08;
        r._initialised = false;
      }
    }

    _plugExitStep(dt) {
      const x = this.exiting;
      const p = this.game.player;
      const v = x.v;
      // Cut short: the plane's gone, or something else has Jay now (unfrozen him, put him in a car ...).
      if (v.removed || v.wrecked || !p.frozen || p.inVehicle || p.state === 'dead' || p.state === 'knocked' || v.speed > 3) {
        this._plugExitEnd(p.frozen && !p.inVehicle && p.state !== 'dead' ? 'drop' : 'handover');
        return;
      }
      x.t += dt;
      const out = Math.atan2(Math.cos(v.yaw), -Math.sin(v.yaw));
      if (x.phase === 'door') {
        const w = this._stairW(v, 1.3, this._p);
        p.pos.set(w.x, w.y, w.z);
        if (x.rig.door > 0.8 && !p.model.root.visible) p.model.setVisible(true);
        this._pose({ w: 0, speed: 0 });
        if (x.rig.ready || x.t > 6) {
          x.phase = 'down';
          x.t = 0;
        }
        return;
      }
      const T = 2.3;
      const k = 1.3 * (1 - Math.min(1, x.t / T));
      const w = this._stairW(v, k, this._p);
      p.pos.set(w.x, w.y, w.z);
      p.heading = out;
      p.model.setVisible(true);
      this._pose({ w: 0, speed: 2.0 });
      if (x.t >= T) this._plugExitEnd('down');
    }

    /**
     * Down the stair ('down'), or cut short: 'drop' lets him fall from where he is, 'handover'
     * leaves him to whatever has him now. The stair stays down a while for him.
     */
    _plugExitEnd(how) {
      const x = this.exiting;
      this.exiting = null;
      if (!x) return;
      const p = this.game.player;
      p.enterPose = null;
      p.enterLift = 0;
      if (how === 'drop') {
        p.frozen = false;
        p.model.setVisible(true);
      } else if (how === 'down') {
        p.frozen = false;
        p.pos.y = this.game.physics.groundHeight(p.pos.x, p.pos.z, p.pos.y + 0.5);
        p.prevPos.copy(p.pos);
        p.vel.set(0, 0, 0);
        p.model.setVisible(true);
      }
    }

    // ------------------------------------------------------------ Jay
    /** Where a local point is in the world (y above the car's origin). */
    _w(v, lx, ly, lz, out) {
      const o = v.localToWorld(lx, lz, out || {});
      o.y = v.pos.y + ly;
      return o;
    }

    begin(e) {
      const g = this.game;
      const v = e.v;
      e.pr = profileFor(v);
      if (e.pr.door === 'plug' && this._plugBegin(e)) return;
      e.L = layout(v, e.side, e.pr);
      e.door = this.door(v, e.side);
      if (e.door) e.door.wideTo = 0;
      e.lift = 0;
      // A gun out: the driver gets out on their own, hands up.
      const c = g.combat;
      const w = c && c.weapon;
      e.style = e.jacked ? (c && c.playerArmed && w && w.kind !== 'thrown' && w.kind !== 'melee' ? 'gunpoint' : e.pr.jack) : null;
      if (e.style === 'yank' && Math.random() < 0.4) e.style = 'punch';
      const d = Math.hypot(e.toX - e.fromX, e.toZ - e.fromZ);
      e.walkT = clamp(d / 3.2, 0.18, 0.7);
    }

    /** Jay's pose this frame: joint targets and how strongly they apply. */
    _pose(o) {
      const p = this.game.player;
      p.enterPose = o;
    }

    step(e, dt) {
      if (e.plug) return this._plugStep(e, dt);
      const g = this.game;
      const p = g.player;
      const v = e.v;
      const pr = e.pr;
      const L = e.L;
      e.t += dt;
      const s = e.side;
      // Jay stands just outside the door, facing in.
      const out = s * (v.hx + 0.42);
      const at = this._w(v, out, 0, L.midZ, this._p);
      const face = Math.atan2(-s * Math.cos(v.yaw), s * Math.sin(v.yaw)); // toward the car's middle
      if (e.phase === 'walk') {
        const k = smoothstep(0, e.walkT, e.t);
        p.pos.x = lerp(e.fromX, at.x, k);
        p.pos.z = lerp(e.fromZ, at.z, k);
        p.heading = e.t < e.walkT * 0.6 ? Math.atan2(at.x - e.fromX, at.z - e.fromZ) || face : face;
        this._pose({ w: 0, speed: 2.6 * (1 - smoothstep(e.walkT * 0.7, e.walkT, e.t)) });
        if (e.t >= e.walkT) this._next(e, e.style === 'gunpoint' ? 'gunpoint' : 'open');
        return false;
      }
      p.pos.x = at.x;
      p.pos.z = at.z;
      if (e.phase === 'open') return this._open(e, face);
      if (e.phase === 'jack') return this._jack(e, face, dt);
      if (e.phase === 'gunpoint') return this._gunpoint(e, face);
      if (e.phase === 'in') return this._in(e, face);
      return false;
    }

    _next(e, phase) {
      e.phase = phase;
      e.t = 0;
      if (phase === 'jack' || phase === 'gunpoint') this._grabDriver(e);
    }

    _open(e, face) {
      const p = this.game.player;
      const pr = e.pr;
      const T = pr.openT;
      const t = e.t;
      const k = t / T;
      p.heading = face;
      const high = pr.door === 'hatch' || pr.door === 'canopy';
      if (high) {
        // Climb up the hull / the ladder first, then lift the hatch.
        const up = smoothstep(0, 0.65, k);
        e.lift = pr.climb * up;
        // Hand over hand up the side, then reach for the handle and heave it open.
        if (k < 0.65) this._pose({ w: 0, climb: (k / 0.65) % 0.5 * 2 * 0.8 });
        else {
          const heave = smoothstep(0.65, 1, k);
          this._pose({ w: 1, crouch: 0.35, shoulderR: 1.2 + 1.2 * heave, elbowR: 0.5, shoulderL: 0.5, elbowL: 0.8, lean: 0.35 - 0.25 * heave });
        }
        if (e.door) {
          e.door.target = 0;
          e.door.angle = Math.max(e.door.angle, smoothstep(0.62, 1, k));
          this._poseDoor(e.door);
        }
        if (!e._doorSnd && k > 0.62) {
          e._doorSnd = true;
          VH.events.emit('vehicle:door', { v: e.v, open: true });
        }
      } else {
        // Step up (vans, trucks), reach for the handle, pull it open.
        e.lift = pr.climb * smoothstep(0, 0.5, k);
        const reach = smoothstep(0, 0.35, k);
        const pull = smoothstep(0.35, 0.8, k);
        let open = pull;
        if (pr.stuck) {
          // The old Pipit's door sticks: a tug, a jolt, then it gives.
          const tug = Math.sin(clamp((k - 0.3) / 0.35, 0, 1) * Math.PI);
          open = 0.12 * tug + smoothstep(0.66, 0.95, k);
          if (!e._tug && k > 0.45) {
            e._tug = true;
            VH.events.emit('vehicle:door', { v: e.v, open: false });
            this.game.cameraRig && this.game.cameraRig.kick && this.game.cameraRig.kick(0.006, 0, 0);
          }
        }
        this._pose({
          w: 1,
          crouch: pr.low * reach,
          shoulderR: lerp(0.25, 1.15 - pr.low * 0.4, reach) - 0.45 * pull,
          elbowR: lerp(0.3, 0.25, reach) + 0.6 * pull,
          splayR: 0.12 + 0.25 * pull,
          twist: -0.25 * pull * e.side,
          lean: 0.08 * reach - 0.12 * pull,
          hipR: pr.climb > 0.2 ? 0.7 * (1 - smoothstep(0.3, 0.6, k)) : 0,
          kneeR: pr.climb > 0.2 ? 1.1 * (1 - smoothstep(0.3, 0.6, k)) : 0,
        });
        if (e.door) {
          e.door.target = 0;
          e.door.angle = Math.max(e.door.angle * (pr.stuck ? 0 : 1), open);
          this._poseDoor(e.door);
        }
        if (!e._doorSnd && k > (pr.stuck ? 0.66 : 0.35)) {
          e._doorSnd = true;
          VH.events.emit('vehicle:door', { v: e.v, open: true });
        }
      }
      if (t >= T) {
        if (e.door) e.door.target = 1;
        this._next(e, e.jacked ? 'jack' : 'in');
      }
      return false;
    }

    // ---------------------------------------------------------- the jack
    /** Out comes the driver (vehicles.js 'vehicle:jack'), held in the seat for now. */
    _grabDriver(e) {
      const v = e.v;
      const at = this._w(v, e.side * (v.hx + 0.42), 0, e.L.midZ, {});
      const ev = { v, side: e.side, x: at.x, z: at.z, style: e.style };
      VH.events.emit('vehicle:jack', ev);
      e.driver = (ev.agents && ev.agents[0]) || null;
      const a = e.driver;
      if (a && !a.dead) {
        a.held = { x: 0, y: 0, z: 0, heading: v.yaw };
        a.anim.crouch = 1;
        this._holdAt(e, 0);
      } else e.driver = null;
    }

    /** Hold the driver along the way out: 0 in the seat .. 1 standing at the door. */
    _holdAt(e, k, lift) {
      const a = e.driver;
      if (!a || !a.held) return;
      const v = e.v;
      const L = e.L;
      const lx = lerp(L.seatX, e.side * (v.hx + 0.25), k);
      const ly = lerp(Math.max(0, L.seatY - 0.62), 0, k) + (lift || 0);
      const w = this._w(v, lx, ly, lerp(L.seatZ, L.midZ, k), {});
      a.held.x = w.x;
      a.held.y = w.y;
      a.held.z = w.z;
      a.held.heading = k < 0.5 ? v.yaw : v.yaw + e.side * Math.PI / 2;
      a.pos.set(w.x, w.y, w.z);
    }

    /** Let go: thrown down (a knock that does no harm), or just released to run. */
    _release(e, vx, vy, vz, throwIt) {
      const a = e.driver;
      if (!a) return;
      a.held = null;
      a.anim.crouch = 0;
      a.anim.cower = 0;
      a.anim.handsUp = 0;
      e.driver = null;
      if (a.dead) return;
      if (throwIt) a.knock(vx, vy, vz, 0, 'player', e.style === 'cop' ? 0 : 0.8);
      else {
        const crowd = this.game.crowd;
        if (!a.brain && crowd && crowd._flee) crowd._flee(a, e.v.pos.x, e.v.pos.z, 7);
      }
      VH.events.emit('vehicle:jacked', { v: e.v, agent: a, style: e.style });
    }

    _jack(e, face, dt) {
      const g = this.game;
      const v = e.v;
      const s = e.side;
      const t = e.t;
      const st = e.style;
      // Which way "out" is in the world, and "back" (away from the car's nose).
      const ox = s * Math.cos(v.yaw);
      const oz = -s * Math.sin(v.yaw);
      const fx = Math.sin(v.yaw);
      const fz = Math.cos(v.yaw);
      const p = g.player;
      p.heading = face;
      const lean = (k) => {
        // Jay leans into the doorway.
        const w = this._w(v, s * (v.hx + 0.42 - 0.3 * k), 0, e.L.midZ, this._p);
        p.pos.x = w.x;
        p.pos.z = w.z;
      };
      let dur = 1.0;
      if (st === 'punch') {
        dur = 1.35;
        const jab = (c) => Math.max(0, 1 - Math.abs(t - c) / 0.09);
        const j = Math.max(jab(0.14), jab(0.38));
        this._pose({ w: 1, shoulderR: 0.4 + 1.2 * j, elbowR: 1.6 - 1.5 * j, shoulderL: 1.0, elbowL: 1.9, twist: 0.3 * j * -s, lean: 0.12 + 0.1 * j });
        lean(0.3 + 0.4 * j);
        for (const c of [0.14, 0.38]) {
          if (t >= c && !(e._jab || (e._jab = {}))[c]) {
            e._jab[c] = true;
            if (g.audio.meleeHit) g.audio.meleeHit('fist');
            if (e.driver) {
              e.driver.flinchT = 0.28;
              e.driver.flinch = s;
              e.driver.anim.cower = 1;
            }
          }
        }
        if (t > 0.5) this._yank(e, t - 0.5, 0.85, ox, oz, fx, fz, lean, false);
      } else if (st === 'low') {
        dur = 1.05;
        this._yank(e, t, 1.05, ox, oz, fx, fz, lean, true);
      } else if (st === 'drag') {
        dur = 1.15;
        this._yank(e, t, 1.15, ox, oz, fx, fz, lean, false, true);
      } else if (st === 'shove') {
        dur = 0.95;
        const grab = smoothstep(0, 0.35, t);
        const heave = smoothstep(0.35, 0.6, t);
        this._pose({ w: 1, shoulderR: 1.3 + 1.2 * heave, elbowR: 0.6 - 0.4 * heave, shoulderL: 1.3 + 1.2 * heave, elbowL: 0.6 - 0.4 * heave, lean: 0.2 * grab - 0.25 * heave, twist: -0.4 * heave * s });
        lean(grab * (1 - heave));
        if (e.driver) {
          e.driver.anim.cower = 1;
          this._holdAt(e, 0.35 * grab + 0.4 * heave, 0.5 * heave);
        }
        if (t >= 0.6 && e.driver) this._release(e, ox * 3.6 - fx * 0.5, 3.2, oz * 3.6 - fz * 0.5, true);
      } else {
        // yank, cop
        dur = st === 'cop' ? 1.1 : 1.0;
        this._yank(e, t, dur, ox, oz, fx, fz, lean, false);
      }
      if (t >= dur) {
        if (e.driver) this._release(e, ox * 2.5, 1.5, oz * 2.5, true);
        this._next(e, 'in');
      }
      return false;
    }

    /** Reach in, grab, haul back: the driver comes out with Jay and is thrown down. */
    _yank(e, t, dur, ox, oz, fx, fz, lean, low, high) {
      const k = t / dur;
      const reach = smoothstep(0, 0.3, k);
      const haul = smoothstep(0.3, 0.62, k);
      const after = smoothstep(0.62, 1, k);
      const crouch = low ? 0.7 * reach * (1 - haul * 0.6) : 0;
      this._pose({
        w: 1,
        crouch,
        shoulderR: lerp(0.4, high ? 2.0 : 1.35, reach) - (high ? 1.2 : 0.8) * haul,
        shoulderL: lerp(0.3, high ? 1.9 : 1.25, reach) - (high ? 1.1 : 0.75) * haul,
        elbowR: 0.35 + 1.1 * haul * (1 - after),
        elbowL: 0.35 + 1.1 * haul * (1 - after),
        splayL: 0.15,
        splayR: 0.15,
        lean: 0.28 * reach * (1 - haul) - 0.3 * haul * (1 - after),
        twist: (low ? 0.6 : 0.35) * haul * (1 - after) * -e.side,
      });
      lean(reach * (1 - haul) - 0.35 * haul * (1 - after));
      const a = e.driver;
      if (!a) return;
      a.anim.cower = haul > 0.05 ? 1 : 0;
      a.anim.crouch = haul > 0.05 ? 0 : 1;
      // Out they come, then Jay throws them down.
      if (k < 0.62) this._holdAt(e, 0.85 * haul, low ? 0.35 * haul : 0);
      else if (a.held) {
        if (low) this._release(e, ox * 2.4 - fx * 2.6, 3.6, oz * 2.4 - fz * 2.6, true); // flung behind him
        else if (high) this._release(e, ox * 2.2, 0.6, oz * 2.2, true); // a drop from the cab
        else if (e.style === 'cop') this._release(e, ox * 2.4, 1.2, oz * 2.4, true);
        else this._release(e, ox * 3.0 + fx * 0.6, 1.8, oz * 3.0 + fz * 0.6, true);
      }
    }

    /** Gun out: the driver opens up, climbs out with their hands up, backs off and runs. */
    _gunpoint(e, face) {
      const t = e.t;
      const p = this.game.player;
      p.heading = face;
      this._pose({ w: 0, aim: 1 });
      const a = e.driver;
      if (e.door) {
        e.door.target = 0;
        e.door.angle = Math.max(e.door.angle, smoothstep(0.15, 0.55, t));
        this._poseDoor(e.door);
      }
      if (!e._doorSnd && t > 0.15) {
        e._doorSnd = true;
        VH.events.emit('vehicle:door', { v: e.v, open: true });
      }
      // Jay stands back a step while they get out.
      const w = this._w(e.v, e.side * (e.v.hx + 1.15), 0, e.L.midZ - 0.6, this._p);
      const k = smoothstep(0, 0.3, t);
      p.pos.x = lerp(p.pos.x, w.x, k);
      p.pos.z = lerp(p.pos.z, w.z, k);
      if (a) {
        a.anim.crouch = t < 0.5 ? 1 - smoothstep(0.3, 0.6, t) : 0;
        a.anim.handsUp = smoothstep(0.2, 0.5, t);
        const out = smoothstep(0.35, 0.95, t);
        // Out and a couple of steps toward the back of the car.
        this._holdAt(e, out, 0);
        if (a.held && out > 0.9) {
          const b = this._w(e.v, e.side * (e.v.hx + 0.5), 0, e.L.midZ - 1.2 * smoothstep(0.95, 1.35, t), {});
          a.held.x = b.x;
          a.held.z = b.z;
          a.pos.x = b.x;
          a.pos.z = b.z;
        }
        if (t >= 1.35) this._release(e, 0, 0, 0, false);
      }
      if (t >= 1.45) {
        if (e.door) e.door.target = 1;
        this._next(e, 'in');
      }
      return false;
    }

    // ------------------------------------------------------------ in
    _in(e, face) {
      const g = this.game;
      const p = g.player;
      const v = e.v;
      const pr = e.pr;
      const L = e.L;
      const T = pr.inT;
      const k = clamp(e.t / T, 0, 1);
      const s = e.side;
      // A motorbike: a leg swung over the seat (vehicles/bikes.js), and he stays in sight.
      if (pr.door === 'astride' && VH.Bikes) return VH.Bikes.mount(this, e, face);
      const high = pr.door === 'hatch' || pr.door === 'canopy';
      let lx, lz;
      if (high) {
        // Across to the hatch / into the cockpit, then down inside.
        const across = smoothstep(0, 0.5, k);
        const down = smoothstep(0.45, 1, k);
        lx = lerp(s * (v.hx + 0.42), pr.door === 'hatch' ? s * 0.55 : 0, across);
        lz = lerp(L.midZ, pr.door === 'hatch' ? -0.25 : L.seatZ, across);
        e.lift = pr.climb - (pr.door === 'hatch' ? 1.6 : 1.0) * down;
        this._pose({ w: 1, crouch: 0.3 + 0.5 * down, hipL: 0.6 * across, kneeL: 1.2 * across * (1 - down), shoulderL: 0.5, shoulderR: 0.5, speed: 0 });
      } else {
        // A leg in, duck under the roof, slide across onto the seat.
        const leg = smoothstep(0, 0.35, k);
        const duck = smoothstep(0.15, 0.7, k);
        const slide = smoothstep(0.3, 1, k);
        lx = lerp(s * (v.hx + 0.42), L.seatX, slide);
        lz = lerp(L.midZ, L.seatZ, slide);
        const seatLift = Math.max(0, L.seatY - 0.55);
        e.lift = lerp(pr.climb, seatLift, slide);
        this._pose({
          w: 1,
          crouch: (0.35 + pr.low) * duck,
          hipL: 1.15 * leg,
          kneeL: 1.25 * leg,
          shoulderR: 0.9 * (1 - slide) + 0.4,
          elbowR: 0.6,
          shoulderL: 0.6,
          lean: 0.25 * duck,
          speed: 0,
        });
      }
      const w = this._w(v, lx, 0, lz, this._p);
      p.pos.x = w.x;
      p.pos.z = w.z;
      // Turn to face forward as he sits.
      const turn = smoothstep(0.25, 0.8, k);
      const dh = Math.atan2(Math.sin(v.yaw - face), Math.cos(v.yaw - face));
      p.heading = face + dh * turn;
      // He disappears into the car; the door follows him shut.
      if (k > 0.9 && p.model.root.visible) p.model.setVisible(false);
      if (e.door && k > 0.72 && e.door.target > 0) e.door.target = 0;
      return k >= 1;
    }

    /** Back to normal (finished, or cut short). */
    end(e) {
      const p = this.game.player;
      p.enterPose = null;
      p.enterLift = 0;
      if (e && e.driver) this._release(e, 0, 0, 0, false);
      // Aboard (or not after all): the stair folds up and the door shuts behind him.
      if (e && e.plug && e.rig) {
        e.rig.drop('entry');
        e.rig.drop('exit');
      }
    }

    abort(e) {
      const p = this.game.player;
      this.end(e);
      p.model.setVisible(true);
      if (e && e.door) e.door.target = 0;
    }

    /** Called by vehicles.js each frame of an entry, after step(): Jay's lift for the renderer. */
    apply(e) {
      this.game.player.enterLift = e.lift || 0;
    }

    reset() {
      for (const t of this.plugs.values()) if (!t.v.removed) t.rig.reset();
      this.plugs.clear();
      this.exiting = null;
      for (const d of this.doors.values()) {
        if (d.real) {
          d.angle = 0;
          if (!d.v.removed) this._poseDoor(d);
        } else if (d.pivot.parent) d.pivot.parent.remove(d.pivot);
        if (d.hole) d.hole.removeFromParent();
        if (d.glass && d.pivot.visible) this._canopyUp(d, false);
      }
      this.doors.clear();
      this._lastDoor = null;
    }
  }

  VehicleEntry.profileFor = profileFor;
  VehicleEntry.PROFILES = BY_TYPE;
  VH.VehicleEntry = VehicleEntry;
})();
