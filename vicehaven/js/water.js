/*
 * water.js — where the water is, how deep, and how it moves (VICEHAVEN 3.3,
 * the Wild Side update: open water).
 *
 *   surface(x, z)        the water's surface at a point (y), or null on dry land:
 *                        the bay (east of the seawall, off Isla Paloma) and any
 *                        lake a district registers (Willow Lake: redwater.js)
 *   floor(x, z, wy)      the bottom under it: the sea bed, a beach or a slipway
 *                        (the world's colliders), or a lake's own depth (Willow
 *                        Lake's bed is only painted on the meadow)
 *   swell(x, z, t)       the swell's height there (m, about ±0.25 in the bay,
 *                        a ripple on a lake): three long waves crossing, the
 *                        same everywhere for everyone, so boats bob in step
 *   ladders              climb-out points (swim.js): { x, z, yaw, top }, yaw
 *                        facing out over the water
 *
 * Pure functions and small tables: swimming (swim.js) and the boats
 * (vehicles/boats.js) ask it every step, so nothing here allocates.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const BAY_Y = -1.1; // citygen.js waterLevel
  const SEAWALL = 424; // citygen.js seawallX
  const lakes = [];
  const ladders = [];
  const decor = []; // boats that are only scenery (moored hulls, upturned dinghies): { x, z, hx, hz, yaw }

  const Water = {
    BAY_Y,
    lakes,
    ladders,
    decor,

    /** A lake: { name, x, z, rx, rz (bounding half sizes), wy, depth, inside(x, z) }. */
    addLake(l) {
      lakes.push(l);
      return l;
    },

    /** A ladder up out of the water: { x, z, yaw (facing the water), top (y of the deck it reaches) }. */
    addLadder(l) {
      ladders.push(l);
      return l;
    },

    /** A boat that is scenery only, for "not that one" (marinas.js): centre, half width and length, yaw (bow along +z at 0). */
    addDecorBoat(x, z, hx, hz, yaw) {
      decor.push({ x, z, hx, hz, yaw: yaw || 0 });
    },

    /** Is a scenery boat within r of (x, z) (its outline, not its middle)? */
    decorBoatNear(x, z, r) {
      for (let i = 0; i < decor.length; i++) {
        const b = decor[i];
        const dx = x - b.x;
        const dz = z - b.z;
        if (Math.abs(dx) > b.hz + r + b.hx || Math.abs(dz) > b.hz + r + b.hx) continue;
        const c = Math.cos(b.yaw);
        const s = Math.sin(b.yaw);
        const lx = Math.max(0, Math.abs(dx * c - dz * s) - b.hx);
        const lz = Math.max(0, Math.abs(dx * s + dz * c) - b.hz);
        if (lx * lx + lz * lz < r * r) return true;
      }
      return false;
    },

    /** The water surface at (x, z), or null where there is none. */
    surface(x, z) {
      if (x > SEAWALL) {
        const isLand = VH.CityGen && VH.CityGen.isLand;
        if (!isLand || !isLand(x, z)) return BAY_Y;
      }
      for (let i = 0; i < lakes.length; i++) {
        const l = lakes[i];
        if (Math.abs(x - l.x) < l.rx && Math.abs(z - l.z) < l.rz && l.inside(x, z)) return l.wy;
      }
      return null;
    },

    /** The lake at (x, z), if any (null in the bay). */
    lakeAt(x, z) {
      for (let i = 0; i < lakes.length; i++) {
        const l = lakes[i];
        if (Math.abs(x - l.x) < l.rx && Math.abs(z - l.z) < l.rz && l.inside(x, z)) return l;
      }
      return null;
    },

    /** The bottom under the water at (x, z): the world's colliders (or the sea bed), a lake's own depth. */
    floor(x, z, wy) {
      const ph = VH.game && VH.game.physics;
      let g = ph ? ph.groundHeight(x, z, wy + 0.05) : -8;
      // A beach or a slipway carries on up out of the water: that is the bottom too (not a jetty's deck over it).
      if (ph && g < wy - 0.3) {
        const up = ph.groundHeight(x, z, wy + 1.6);
        const col = ph.lastGround;
        if (up > wy + 0.05 && col && col.minY < wy - 0.2) g = up;
      }
      // (A lake's bed is painted on the meadow: under its water there is depth all the same, but a jetty is a jetty.)
      const l = lakes.length ? this.lakeAt(x, z) : null;
      if (l && g <= l.wy + 0.01) g = l.wy - l.depth;
      return g;
    },

    /** How deep the water is at (x, z) (0 on land). */
    depth(x, z) {
      const wy = this.surface(x, z);
      if (wy === null) return 0;
      return Math.max(0, wy - this.floor(x, z, wy));
    },

    /** The swell's height at (x, z) at time t (s): the bay's long waves, a ripple on a lake. */
    swell(x, z, t, lake) {
      const k = lake ? 0.18 : 1;
      return k * (0.13 * Math.sin(x * 0.061 + z * 0.023 + t * 1.05) + 0.08 * Math.sin(z * 0.083 - x * 0.031 - t * 1.37 + 1.7) + 0.04 * Math.sin((x + z) * 0.19 + t * 2.3));
    },

    /**
     * Out past the edge of the map (the open sea beyond it): how hard the current pushes back, as a
     * velocity change (m/s² along x and z) into out. Zero inside. The map is 3.2 x 3.6 km; past 60 m
     * beyond its edge the sea pushes, harder the further out.
     */
    current(x, z, out) {
      const b = VH.game && VH.game.layout && VH.game.layout.config ? VH.game.layout.config.bounds : null;
      out.x = 0;
      out.z = 0;
      if (!b) return out;
      const m = 60;
      if (x > b.maxX + m) out.x = -Math.min(12, (x - b.maxX - m) * 0.25);
      else if (x < b.minX - m) out.x = Math.min(12, (b.minX - m - x) * 0.25);
      if (z > b.maxZ + m) out.z = -Math.min(12, (z - b.maxZ - m) * 0.25);
      else if (z < b.minZ - m) out.z = Math.min(12, (b.minZ - m - z) * 0.25);
      return out;
    },

    /** The nearest ladder within r metres of (x, z), or null. */
    ladderNear(x, z, r) {
      let best = null;
      let bd = r * r;
      for (let i = 0; i < ladders.length; i++) {
        const l = ladders[i];
        const d = (l.x - x) * (l.x - x) + (l.z - z) * (l.z - z);
        if (d < bd) {
          bd = d;
          best = l;
        }
      }
      return best;
    },
  };

  VH.Water = Water;
})();
