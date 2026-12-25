/*
 * bay.js — boats on the bay (VICEHAVEN 4.0, moving scenery).
 *
 * East of the seawall the water was empty. Now a bay-cruise ferry, sailing
 * yachts, a motor yacht, fishing boats and jet-skis go round slow loops in
 * the open water: north of Isla Paloma (under the departures), east of it,
 * and in the south bay between the Southbay Causeway and Paloma Cove (the
 * jet-skis off the cove's beach, clear of its kayak jetty). No loop crosses
 * a bridge, a causeway, a pier or a jetty, or comes near the shore.
 *
 * Each boat is one merged mesh (vertex colours, one shared material) plus
 * one small unlit mesh for its navigation lights, so it costs two draw calls
 * when it is in view. A boat more than BAY_FAR metres from the camera is
 * hidden and not updated (it keeps its place on its loop by the clock, so it
 * is somewhere sensible when you come back). 3.3: they are solid (marinas.js
 * gives each a moving collider, vehicles.movers) and leave wakes; Jay can
 * swim out to them now.
 *
 * Registered as a district builder with no plots (VH.Districts.register) so
 * its System runs with the others: game.districtSystems.bayboats.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const PI = Math.PI;
  const BAY_FAR = 1100; // m: beyond this a boat is hidden and asleep
  const WATER_Y = -1.1; // the bay's surface (citygen.js waterLevel)

  // ------------------------------------------------------------- models
  /** A tiny mesh builder: boxes and prisms in local space (+Z is the bow), vertex colours. */
  function builder() {
    const pos = [], nor = [], col = [];
    const c3 = (hex) => {
      const c = new THREE.Color(hex);
      return [c.r, c.g, c.b];
    };
    const tri = (a, b, c, k) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      for (const p of [a, b, c]) {
        pos.push(p[0], p[1], p[2]);
        nor.push(nx, ny, nz);
        col.push(k[0], k[1], k[2]);
      }
    };
    const quad = (a, b, c, d, k) => {
      tri(a, b, c, k);
      tri(a, c, d, k);
    };
    return {
      /** An axis-aligned box. */
      box(x0, y0, z0, x1, y1, z1, hex) {
        const k = c3(hex);
        quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], k); // top
        quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k); // +z
        quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], k); // -z
        quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], k); // +x
        quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], k); // -x
        quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k); // bottom
      },
      /**
       * A hull: a box from the stern (z0) to where the bow starts (zb), then
       * tapering to a point at z1, from the keel (y0, narrower: wk) to the
       * deck (y1, half width w).
       */
      hull(w, wk, y0, y1, z0, zb, z1, hex, deckHex) {
        const k = c3(hex);
        const d = c3(deckHex || hex);
        const S = [[-w, y1, z0], [w, y1, z0], [wk, y0, z0], [-wk, y0, z0]]; // stern: top left, top right, bottom right, bottom left
        const B = [[-w, y1, zb], [w, y1, zb], [wk, y0, zb], [-wk, y0, zb]];
        const P = [[0, y1 + 0.15, z1], [0, y0 + (y1 - y0) * 0.45, z1 - 0.2]]; // the stem: deck point, keel point
        // Sides of the straight part.
        quad(S[1], B[1], B[2], S[2], k);
        quad(B[0], S[0], S[3], B[3], k);
        quad(S[3], S[2], B[2], B[3], k); // bottom
        quad(S[0], S[1], S[2], S[3], k); // transom
        // The bow: two sides and the bottom meeting at the stem.
        quad(B[1], P[0], P[1], B[2], k);
        quad(P[0], B[0], B[3], P[1], k);
        tri(B[3], B[2], P[1], k);
        // The deck.
        quad(S[0], B[0], B[1], S[1], d);
        tri(B[0], P[0], B[1], d);
      },
      /** A flat sail (a thin prism) from the mast (x 0) at z, foot y0, head y1, its foot reaching to z + run. */
      sail(z, y0, y1, run, hex) {
        const k = c3(hex);
        const t = 0.04;
        const A = [0, y0, z], H = [0, y1, z], C = [0, y0, z + run];
        for (const s of [-t, t]) tri([s, A[1], A[2]], [s, C[1], C[2]], [s, H[1], H[2]], k);
        for (const s of [-t, t]) tri([s, A[1], A[2]], [s, H[1], H[2]], [s, C[1], C[2]], k);
      },
      build() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.computeBoundingSphere();
        return g;
      },
    };
  }

  /** The models: { body, lights } geometries per kind; y 0 is the waterline. */
  const MODELS = {
    yacht(b, l, o) {
      b.hull(1.6, 0.5, -0.9, 0.9, -5, 1.5, 5.6, o.hull || 0xf4f2ec, 0xc8a878);
      b.box(-1.62, 0.55, -5.02, 1.62, 0.75, 1.6, o.stripe || 0x1f4f7a); // the boot stripe
      b.box(-0.9, 0.9, -2.6, 0.9, 1.6, 0.8, 0xf4f2ec); // the coachroof
      b.box(-0.92, 1.2, -2.2, 0.92, 1.45, 0.4, 0x1d2832); // its windows
      b.box(-0.08, 0.9, 0.4, 0.08, 13, 0.56, 0xd8dcdf); // the mast
      b.box(-0.06, 2.0, -4.0, 0.06, 2.12, 0.45, 0xd8dcdf); // the boom
      b.sail(-4.0, 2.15, 12.6, 4.35, 0xf6f4ee); // the mainsail (aft of the mast)
      b.sail(0.6, 1.0, 11.6, 4.6, 0xf0eee6); // the jib (forward)
      b.box(-0.2, -2.4, -0.6, 0.2, -0.9, 1.2, 0x2a2d31); // the keel
      l.box(-0.12, 13, 0.36, 0.12, 13.2, 0.6, 0xffffff);
      l.box(-1.65, 0.95, 1.2, -1.55, 1.1, 1.5, 0xff2a2a);
      l.box(1.55, 0.95, 1.2, 1.65, 1.1, 1.5, 0x2aff5a);
    },
    motor(b, l, o) {
      b.hull(2.4, 0.9, -1.0, 1.4, -8, 3, 9, o.hull || 0xf4f2ec, 0xe8e2d4);
      b.box(-2.42, 0.4, -8.02, 2.42, 0.6, 3.1, 0x1f2f4a);
      b.box(-1.9, 1.4, -6, 1.9, 3.2, 2.5, 0xf4f2ec); // the saloon
      b.box(-1.92, 2.0, -5.6, 1.92, 2.8, 2.2, 0x1d2832);
      b.box(-1.6, 3.2, -4.5, 1.6, 4.4, 0.8, 0xf4f2ec); // the flybridge
      b.box(-1.62, 3.6, -4.2, 1.62, 4.1, 0.5, 0x1d2832);
      b.box(-0.06, 4.4, -2.2, 0.06, 6.0, -2.0, 0xd8dcdf); // the radar mast
      b.box(-0.6, 5.6, -2.3, 0.6, 5.75, -1.9, 0x2a2d31);
      l.box(-0.12, 6.0, -2.2, 0.12, 6.2, -2.0, 0xffffff);
      l.box(-2.45, 1.45, 2.0, -2.35, 1.6, 2.5, 0xff2a2a);
      l.box(2.35, 1.45, 2.0, 2.45, 1.6, 2.5, 0x2aff5a);
    },
    ferry(b, l, o) {
      b.hull(5.2, 3.8, -2.0, 2.2, -20, 12, 22, o.hull || 0x1f4f7a, 0xd8d4cb);
      b.box(-5.22, 1.0, -20.02, 5.22, 1.4, 12.1, 0xf4f2ec);
      b.box(-4.6, 2.2, -17, 4.6, 5.0, 10, 0xf4f2ec); // the main deck
      b.box(-4.62, 3.2, -16.5, 4.62, 4.3, 9.5, 0x1d2832); // its windows
      b.box(-4.0, 5.0, -14, 4.0, 7.6, 6, 0xf4f2ec); // the upper deck
      b.box(-4.02, 5.9, -13.5, 4.02, 6.9, 5.5, 0x1d2832);
      b.box(-2.4, 7.6, 2, 2.4, 9.6, 6, 0xf4f2ec); // the bridge
      b.box(-2.42, 8.4, 5.2, 2.42, 9.2, 6.02, 0x1d2832);
      b.box(-1.0, 7.6, -10, 1.0, 11, -7.6, o.funnel || 0xd8b04a); // the funnel
      b.box(-1.02, 10.2, -10.02, 1.02, 11, -7.58, 0x2a2d31);
      for (let z = -15; z < 6; z += 3) b.box(-4.1, 7.6, z, -3.9, 8.6, z + 0.08, 0xd8dcdf); // the top deck's rail posts
      b.box(-4.1, 8.5, -15, -3.9, 8.6, 6, 0xd8dcdf);
      b.box(3.9, 8.5, -15, 4.1, 8.6, 6, 0xd8dcdf);
      for (let z = -15; z < 6; z += 3) b.box(3.9, 7.6, z, 4.1, 8.6, z + 0.08, 0xd8dcdf);
      l.box(-0.15, 11.2, -8.9, 0.15, 11.5, -8.6, 0xffffff);
      l.box(-2.45, 8.8, 4, -2.35, 9.0, 4.5, 0xff2a2a);
      l.box(2.35, 8.8, 4, 2.45, 9.0, 4.5, 0x2aff5a);
      for (let z = -16; z < 9; z += 2.5) for (const x of [-4.64, 4.6]) l.box(x, 3.6, z, x + 0.04, 3.9, z + 1.2, 0xffe8b0); // cabin lights
    },
    fishing(b, l, o) {
      b.hull(2.2, 1.0, -1.1, 1.2, -6, 2.5, 6.5, o.hull || 0xb8412c, 0x8a7a64);
      b.box(-2.22, 0.9, -6.02, 2.22, 1.19, 2.6, 0xf4f2ec); // (its top just under the deck: level with it, they flickered)
      b.box(-1.3, 1.2, -0.5, 1.3, 3.6, 2.4, 0xf4f2ec); // the wheelhouse
      b.box(-1.32, 2.5, -0.2, 1.32, 3.2, 2.1, 0x1d2832);
      b.box(-0.08, 1.2, -1.2, 0.08, 8, -1.0, 0xd8b04a); // the mast
      b.box(-0.05, 5.5, -5.6, 0.05, 5.6, -1.1, 0xd8b04a); // the derrick
      b.box(-1.2, 1.2, -5.6, 1.2, 1.9, -3.4, 0x3a6a4a); // nets on the deck
      b.box(-0.3, 1.2, -5.4, 0.3, 1.5, -5.0, 0xf08a30); // a float
      l.box(-0.12, 8, -1.2, 0.12, 8.2, -1.0, 0xffffff);
      l.box(-1.35, 3.0, 2.2, -1.32, 3.2, 2.4, 0xff2a2a);
      l.box(1.32, 3.0, 2.2, 1.35, 3.2, 2.4, 0x2aff5a);
    },
    jetski(b, l, o) {
      b.hull(0.55, 0.35, -0.25, 0.45, -1.4, 0.6, 1.6, o.hull || 0xf0c040, 0x2a2d31);
      b.box(-0.25, 0.45, -1.1, 0.25, 0.75, 0.2, 0x2a2d31); // the seat
      b.box(-0.35, 0.75, 0.3, 0.35, 0.85, 0.45, 0x5a5f66); // the bars
      // The rider: legs, a life jacket, arms forward, a head.
      b.box(-0.3, 0.45, -0.7, -0.12, 1.05, -0.2, 0x1d2a4a);
      b.box(0.12, 0.45, -0.7, 0.3, 1.05, -0.2, 0x1d2a4a);
      b.box(-0.24, 1.05, -0.6, 0.24, 1.65, -0.25, o.vest || 0xff6a1a);
      b.box(-0.3, 1.35, -0.3, -0.18, 1.45, 0.35, 0xd8a888);
      b.box(0.18, 1.35, -0.3, 0.3, 1.45, 0.35, 0xd8a888);
      b.box(-0.12, 1.65, -0.5, 0.12, 1.92, -0.26, 0xd8a888);
      b.box(-0.13, 1.85, -0.52, 0.13, 1.98, -0.24, 0x2a2018);
      l.box(-0.05, 0.75, 1.3, 0.05, 0.82, 1.4, 0xffffff);
    },
  };

  // -------------------------------------------------------------- loops
  /**
   * Where they go: kind, the loop (an ellipse: centre, radii; or a figure of
   * eight: fig8), the speed (m/s), the start (0..1 round it), a direction.
   * All in open water, clear of the bridges (z -288, 790, 1784 west of the
   * island), the piers, the jetties and the shore (checked in the notes).
   */
  const BOATS = [
    { id: 'ferry', kind: 'ferry', c: [1150, -1150], r: [320, 280], v: 6, t0: 0.1, o: { hull: 0x1f4f7a, funnel: 0xd8b04a } },
    { id: 'yacht-n1', kind: 'yacht', c: [700, -1380], r: [140, 180], v: 3.2, t0: 0.6, o: { stripe: 0x1f4f7a } }, // (3.3: north, off the boat races' start)
    { id: 'yacht-n2', kind: 'yacht', c: [1500, -800], r: [160, 130], v: 2.8, t0: 0.3, dir: -1, o: { hull: 0x1d2a4a, stripe: 0xf4f2ec } },
    { id: 'motor-n', kind: 'motor', c: [1000, -730], r: [200, 70], v: 5, t0: 0.8 },
    { id: 'fishing-n', kind: 'fishing', c: [1650, -1500], r: [200, 150], v: 2.2, t0: 0.45, o: { hull: 0x2d5e8c } },
    // (3.3: the jet-skis' loops moved off the Coral Marina's jetty heads and the Paloma Cove beach, where boats now race and moor: marinas.js.)
    { id: 'jetski-n1', kind: 'jetski', c: [500, -1180], r: [55, 40], fig8: true, v: 9, t0: 0, o: { hull: 0xf0c040, vest: 0xff6a1a } },
    { id: 'jetski-n2', kind: 'jetski', c: [500, -1180], r: [55, 40], fig8: true, v: 9, t0: 0.5, o: { hull: 0xd8262e, vest: 0xf0c040 } },
    { id: 'yacht-e', kind: 'yacht', c: [1760, 0], r: [110, 380], v: 3.4, t0: 0.2, o: { stripe: 0xb8412c } },
    { id: 'yacht-s', kind: 'yacht', c: [1000, 1150], r: [300, 150], v: 3.0, t0: 0.7, dir: -1, o: { stripe: 0x2f7f86 } },
    { id: 'motor-s', kind: 'motor', c: [1420, 1180], r: [120, 160], v: 4.5, t0: 0.15, o: { hull: 0xe8e2d4 } },
    { id: 'fishing-s', kind: 'fishing', c: [512, 1630], r: [55, 90], v: 2.0, t0: 0.55 }, // (3.3: off the Grand Tour's line, by the Cove Causeway)
    { id: 'jetski-s1', kind: 'jetski', c: [1300, 1690], r: [60, 45], fig8: true, v: 8.5, t0: 0.25, o: { hull: 0x2f7f86, vest: 0xd8262e } },
    { id: 'jetski-s2', kind: 'jetski', c: [1300, 1690], r: [60, 45], fig8: true, v: 8.5, t0: 0.75, o: { hull: 0xf4f2ec, vest: 0x2a55a8 } },
  ];

  /** The point (x, z) and heading at u (0..1) round a boat's loop; out = [x, z, yaw]. */
  function loopAt(B, u, out) {
    const a = u * PI * 2 * (B.dir || 1);
    const [cx, cz] = B.c;
    const [rx, rz] = B.r;
    let x, z, dx, dz;
    if (B.fig8) {
      // A lemniscate-like figure of eight: x = rx sin a, z = rz sin a cos a.
      x = cx + rx * Math.sin(a);
      z = cz + rz * Math.sin(a) * Math.cos(a);
      dx = rx * Math.cos(a);
      dz = rz * Math.cos(2 * a);
    } else {
      x = cx + rx * Math.cos(a);
      z = cz + rz * Math.sin(a);
      dx = -rx * Math.sin(a);
      dz = rz * Math.cos(a);
    }
    const s = B.dir || 1;
    out[0] = x;
    out[1] = z;
    out[2] = Math.atan2(dx * s, dz * s);
    return out;
  }

  /** A loop's length (m), for a steady speed round it. */
  function loopLength(B) {
    const p = [0, 0, 0], q = [0, 0, 0];
    let L = 0;
    loopAt(B, 0, p);
    for (let i = 1; i <= 256; i++) {
      loopAt(B, i / 256, q);
      L += Math.hypot(q[0] - p[0], q[1] - p[1]);
      p[0] = q[0];
      p[1] = q[1];
    }
    return L;
  }

  // ------------------------------------------------------------- system
  class BayBoats {
    constructor(game) {
      this.game = game;
      this.boats = [];
      this._t = 0;
      if (!game.scene || typeof THREE === 'undefined') return;
      if (VH.SGKit && game.world) VH.SGKit.adoptBoards(game.world); // (the 4.0 dressing's boards glow with the signs)
      this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
      this.lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
      const geos = {};
      for (const B of BOATS) {
        const key = B.kind + JSON.stringify(B.o || {});
        if (!geos[key]) {
          const b = builder();
          const l = builder();
          MODELS[B.kind](b, l, B.o || {});
          geos[key] = { body: b.build(), lights: l.build() };
        }
        const root = new THREE.Group();
        root.name = 'boat-' + B.id;
        const body = new THREE.Mesh(geos[key].body, this.mat);
        body.castShadow = B.kind === 'ferry';
        body.receiveShadow = false;
        body.name = 'boat-' + B.id + ' body';
        const lights = new THREE.Mesh(geos[key].lights, this.lightMat);
        lights.name = 'boat-' + B.id + ' lights';
        root.add(body, lights);
        game.scene.add(root);
        this.boats.push({ B, root, len: loopLength(B), u: B.t0, phase: Math.random() * 6.28, pt: [0, 0, 0], awake: true });
      }
      this._place(true);
    }

    /** Move each boat on round its loop; hide the ones far from the camera (they keep time). */
    _place(all) {
      const cam = this.game.renderer && this.game.renderer.camera ? this.game.renderer.camera.position : this.game.player && this.game.player.pos;
      for (const b of this.boats) {
        const far = cam ? Math.hypot(cam.x - b.B.c[0], cam.z - b.B.c[1]) > BAY_FAR + Math.max(b.B.r[0], b.B.r[1]) : false;
        if (far && !all) {
          if (b.root.visible) b.root.visible = false;
          continue;
        }
        if (!b.root.visible) b.root.visible = true;
        loopAt(b.B, b.u, b.pt);
        const t = this._t + b.phase;
        const small = b.B.kind === 'jetski';
        b.root.position.set(b.pt[0], WATER_Y + Math.sin(t * (small ? 3.1 : 1.3)) * (small ? 0.12 : 0.18), b.pt[1]);
        // Heel into the turn a little, pitch with the swell.
        b.root.rotation.set(Math.sin(t * 0.9) * (small ? 0.06 : 0.025), b.pt[2], (b.B.fig8 ? Math.cos(b.u * PI * 4) * 0.25 : 0.04 * (b.B.dir || 1)) + Math.sin(t * 0.7) * 0.02, 'YXZ');
      }
    }

    update(dt) {
      // The 4.0 dressing's small boards (VH.GroundsKit.flushBoards): drawn only within 380 m.
      this._boardT = (this._boardT || 0) - dt;
      const boards = this.game.world && this.game.world.dressingBoards;
      if (boards && this._boardT <= 0) {
        this._boardT = 0.5;
        const cam = this.game.renderer && this.game.renderer.camera ? this.game.renderer.camera.position : null;
        if (cam) for (const b of boards) b.mesh.visible = Math.hypot(cam.x - b.x, cam.z - b.z) < 380 + b.r;
      }
      if (!this.boats.length) return;
      this._t += dt;
      // (A boat that has been rammed stops a while to see what the idiot is doing: b.hold, marinas.js.)
      for (const b of this.boats) if (!(b.hold > 0)) b.u = (b.u + (dt * b.B.v) / b.len) % 1;
      this._place(false);
    }
  }

  VH.BayBoats = BayBoats;
  VH.BayBoats.BOATS = BOATS;
  if (VH.Districts) VH.Districts.register({ id: 'bayboats', name: 'the boats on the bay', plots: [], build() {}, System: BayBoats });
})();
