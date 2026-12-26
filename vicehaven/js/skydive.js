/*
 * skydive.js — the parachute and the look of a skydive (VH.Skydive).
 *
 * Shared by Jay (player.js) and other players online (mp-puppets.js):
 *
 *   SKY          the numbers: freefall and canopy speeds, the deploy timeline
 *   Canopy       a ram-air "square" canopy: nine cells, an original sunset
 *                pattern, a pilot chute on its bridle and the rigging lines
 *                to the shoulders. One mesh and one set of lines (two draw
 *                calls), built once and reused. Unfurling and inflating
 *                happen in its vertex shader: the canopy streams out of the
 *                pack as a narrow bundle, then the cells fill from the
 *                centre outwards; closing runs it backwards into the pack.
 *   SkyVisual    smoothed pose weights for one skydiver: the freefall body
 *                (belly-down arch, head-down dive, flat spread, banking),
 *                the tumble out of the door, the swing under the canopy,
 *                and the deploy/stow stages for the canopy.
 *   Streaks      wind streaks round a fast faller (one draw call).
 *   packWire     the pose on the wire (P[16] in modes 1 and 10).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, damp, smoothstep, lerp } = VH.math;

  const SKY = {
    vtBelly: 53, //       terminal speed belly-down (m/s)
    vtDive: 80, //        head-down
    vtFlat: 42, //        flattened out
    track: 26, //         forward speed in a full dive
    backslide: 3, //      drifting back when flattened
    turnFree: 1.5, //     rad/s turning in freefall
    canopySink: 7.6, //   under the canopy
    canopyGlide: 9.6,
    turnCanopy: 1.05,
    // The deploy timeline (s after the press): pilot chute out, the bag and lines stream, the cells fill.
    pilot: [0, 0.25],
    stream: [0.18, 0.55],
    inflate: [0.5, 1.3],
    stowTime: 0.6, //     closing: the canopy collapses back into the pack
    lowBail: 40, //       bailing out lower than this opens the canopy straight away
    autoHeight: 30, //    with a pack, a fall with more than this below turns into a skydive
  };

  // ------------------------------------------------------------ the canopy
  const B = 3.6; //      half span (m)
  const C = 2.65; //     chord
  const TH = 0.42; //    thickest part of the aerofoil
  const ARC = 7.2; //    radius of the span's arc (the tips hang lower)
  const H = 5.25; //     the canopy's underside above the risers
  const CELLS = 9;
  const SEG = 4; //      span segments per cell
  const NV = 12; //      chord segments
  const THETA = B / ARC;
  const P0 = [0, H + 0.36, -0.12]; // where the bridle meets the top skin
  const PILOT_UP = 2.3; //           bridle length

  // Half the thickness of a NACA 4-digit section, scaled to 1 at its thickest.
  function foil(v) {
    const x = clamp(v, 0, 1);
    return 2 * 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
  }

  /** A point on the inflated canopy: s −1..1 across the span, v 0..1 front to back, side +1 top skin, −1 underside. */
  function shape(s, v, side, out) {
    const a = s * THETA;
    const ux = Math.sin(a);
    const uy = Math.cos(a);
    const cf = ((s + 1) / 2) * CELLS;
    const cell = Math.sin(Math.PI * (cf - Math.floor(cf)));
    const f = foil(v);
    const h = side > 0 ? TH * f * 0.8 + 0.075 * cell * Math.sqrt(f) : -TH * f * 0.2 - 0.03 * cell * Math.sqrt(f);
    // Flying trim: the leading edge a little lower than the tail.
    const y = H + ARC * (uy - 1) + (v - 0.35) * C * 0.1;
    out[0] = ARC * ux + ux * h;
    out[1] = y + uy * h;
    out[2] = C * (0.35 - v);
    return out;
  }

  /** The same point bundled up at line stretch: a narrow, crumpled snivel at the top of the lines. */
  function packed(s, v, side, out) {
    const n = Math.sin(s * 41.3 + v * 17.1) * 0.06;
    out[0] = s * B * 0.075 + n;
    out[1] = H + 0.15 + (side > 0 ? 0.12 : 0) + (0.5 - Math.abs(s)) * 0.25 + n;
    out[2] = C * (0.35 - v) * 0.22 + n * 0.5;
    return out;
  }

  // The sunset pattern, tip to tip (sRGB): teal, cream, coral, orange, sun yellow in the middle.
  const SUNSET = [0x0f7480, 0xf2ece0, 0xff5a5f, 0xff9a1f, 0xffd23f, 0xff9a1f, 0xff5a5f, 0xf2ece0, 0x0f7480];

  /** Nine cell colours for another player: their colour in the middle three, cream and charcoal outside. */
  function paletteFor(hex) {
    return [0x2b2f36, 0xf2ece0, 0x2b2f36, hex, hex, hex, 0x2b2f36, 0xf2ece0, 0x2b2f36];
  }

  const geoCache = new Map();

  function buildGeometry(palette) {
    const key = palette.join(',');
    if (geoCache.has(key)) return geoCache.get(key);
    const pos = [];
    const pk = [];
    const uv = [];
    const col = [];
    const idx = [];
    const p = [0, 0, 0];
    const q = [0, 0, 0];
    const cols = palette.map((h) => new THREE.Color(h));
    const tmpC = new THREE.Color();
    const colour = (s, v, side) => {
      const cell = clamp(Math.floor(((s + 1) / 2) * CELLS), 0, CELLS - 1);
      tmpC.copy(cols[cell]);
      // A cream stripe across every cell, a darker tail band, open cell mouths under the nose.
      if (side > 0 && v > 0.58 && v < 0.66) tmpC.setHex(0xf6f1e4);
      else if (v > 0.84) tmpC.multiplyScalar(0.62);
      if (side < 0) tmpC.multiplyScalar(v < 0.1 ? 0.22 : 0.72);
      col.push(tmpC.r, tmpC.g, tmpC.b);
    };
    const vert = (s, v, side) => {
      shape(s, v, side, p);
      packed(s, v, side, q);
      pos.push(p[0], p[1], p[2]);
      pk.push(q[0], q[1], q[2]);
      uv.push(s, v);
      colour(s, v, side);
      return pos.length / 3 - 1;
    };
    const NS = CELLS * SEG;
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= NS; i++) {
        const s = -1 + (2 * i) / NS;
        for (let j = 0; j <= NV; j++) {
          // Rows packed towards the leading edge, where the aerofoil curves most.
          const t = j / NV;
          vert(s, t * t * 0.55 + t * 0.45, side);
        }
      }
      for (let i = 0; i < NS; i++) {
        for (let j = 0; j < NV; j++) {
          const a = base + i * (NV + 1) + j;
          const b = a + NV + 1;
          if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1);
          else idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    // The end walls (stabilisers) at each tip.
    for (const s of [-1, 1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= NV; j++) {
        const t = j / NV;
        const v = t * t * 0.55 + t * 0.45;
        vert(s, v, 1);
        vert(s, v, -1);
      }
      for (let j = 0; j < NV; j++) {
        const a = base + j * 2;
        if (s > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    // The pilot chute (a small dome) on its bridle, with the empty bag halfway up: aUV.y = 2.
    const pilot = (x, y, z, hex) => {
      pos.push(x, y, z);
      pk.push(x, y, z);
      uv.push(0, 2);
      tmpC.setHex(hex);
      col.push(tmpC.r, tmpC.g, tmpC.b);
      return pos.length / 3 - 1;
    };
    const top = P0[1] + PILOT_UP;
    const ring = (r, y, hex) => {
      const first = pos.length / 3;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        pilot(P0[0] + Math.cos(a) * r, y, P0[2] + Math.sin(a) * r, hex);
      }
      return first;
    };
    const apex = pilot(P0[0], top + 0.3, P0[2], 0xffd23f);
    const r1 = ring(0.32, top + 0.22, 0xffd23f);
    const r2 = ring(0.5, top - 0.05, 0xf2ece0);
    for (let k = 0; k < 10; k++) {
      const k1 = (k + 1) % 10;
      idx.push(apex, r1 + k1, r1 + k, r1 + k, r1 + k1, r2 + k, r1 + k1, r2 + k1, r2 + k);
    }
    // Bridle: two crossed ribbons from the top skin to the pilot chute; the bag on it.
    for (const [dx, dz] of [[0.025, 0], [0, 0.025]]) {
      const a = pilot(P0[0] - dx, P0[1], P0[2] - dz, 0xe8e4da);
      pilot(P0[0] + dx, P0[1], P0[2] + dz, 0xe8e4da);
      pilot(P0[0] - dx, top - 0.05, P0[2] - dz, 0xe8e4da);
      pilot(P0[0] + dx, top - 0.05, P0[2] + dz, 0xe8e4da);
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const bagY = P0[1] + 0.75;
    const bag = [[-0.16, -0.12], [0.16, -0.12], [0.16, 0.12], [-0.16, 0.12]];
    for (const [y0, y1] of [[bagY - 0.14, bagY + 0.14]]) {
      const lo = bag.map(([x, z]) => pilot(P0[0] + x, y0, P0[2] + z * 0.5, 0x3a3f47));
      const hi = bag.map(([x, z]) => pilot(P0[0] + x, y1, P0[2] + z * 0.5, 0x3a3f47));
      for (let k = 0; k < 4; k++) {
        const k1 = (k + 1) % 4;
        idx.push(lo[k], lo[k1], hi[k1], lo[k], hi[k1], hi[k]);
      }
      idx.push(hi[0], hi[1], hi[2], hi[0], hi[2], hi[3]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aPack', new THREE.Float32BufferAttribute(pk, 3));
    g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // Big enough for every stage, from the pack at the shoulders to the pilot chute.
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 6.5);
    geoCache.set(key, g);
    return g;
  }

  // The canopy's vertex stage: aPack (bundled) → position (inflated) per cell, then the whole
  // thing carried from the pack (uPack) up the lines by uStream; the pilot chute goes first.
  const VERT_HEAD = `
attribute vec3 aPack;
attribute vec2 aUV;
uniform float uPilot;
uniform float uStream;
uniform float uInflate;
uniform float uTime;
uniform float uFlap;
uniform vec3 uPack;
`;
  const VERT_BODY = `
vec3 transformed;
{
  const vec3 P0 = vec3(${P0[0].toFixed(3)}, ${P0[1].toFixed(3)}, ${P0[2].toFixed(3)});
  if (aUV.y > 1.5) {
    transformed = mix(uPack, P0, uStream) + (position - P0) * uPilot;
  } else {
    // The cells fill from the centre out, each from its open nose back, and billow as the air rams in.
    float d = abs(aUV.x) * 0.36 + aUV.y * 0.06;
    float k = smoothstep(d, d + 0.58, uInflate);
    vec3 p = mix(aPack, position, k);
    // Loose cloth whips about until its cell is full; full cells ripple a little at the tail.
    float flap = uFlap * ((1.0 - k) * 0.22 + 0.025 * aUV.y);
    p += normal * (sin(uTime * 19.0 + aUV.x * 11.0 + aUV.y * 6.0) * flap + sin(k * 3.14159) * 0.16 * (1.0 - 0.6 * aUV.y));
    transformed = mix(uPack, p, uStream);
  }
}
`;

  let sharedMat = null;
  const _m = new THREE.Matrix4();
  const _mi = new THREE.Matrix4();
  const _v = new THREE.Vector3();
  const _w = new THREE.Vector3();
  const _ax = new THREE.Vector3();
  const _az = new THREE.Vector3();
  const _p3 = [0, 0, 0];
  const _q3 = [0, 0, 0];

  // Line attachment points on the underside: [s, v] on the left half (mirrored for the right).
  const LINES = [];
  for (const s of [0.12, 0.4, 0.68, 0.95]) for (const v of [0.12, 0.6]) LINES.push([s, v]);
  const NL = LINES.length; // per side

  function put(a, o, x, y, z) {
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    return o + 3;
  }

  /** A line in two pieces into a (from o), its middle pushed back (−_az) and sideways (_ax) by the slack. */
  function slackLine(a, o, x0, y0, z0, x1, y1, z1, i, slack, tm) {
    const sx = Math.sin(tm * 7.3 + i * 1.7) * slack;
    const sb = (0.6 + 0.4 * Math.sin(tm * 5.1 + i * 2.3)) * slack;
    const mx = (x0 + x1) * 0.5 + _ax.x * sx - _az.x * sb;
    const my = (y0 + y1) * 0.5 + _ax.y * sx - _az.y * sb;
    const mz = (z0 + z1) * 0.5 + _ax.z * sx - _az.z * sb;
    o = put(a, o, x0, y0, z0);
    o = put(a, o, mx, my, mz);
    o = put(a, o, mx, my, mz);
    return put(a, o, x1, y1, z1);
  }

  /** Into _v (world): the underside point (s, v) where the shader draws it this frame. */
  function linePoint(s, v, st, pk, m) {
    const d = Math.abs(s) * 0.36 + v * 0.06; // (as the shader)
    const k = smoothstep(d, d + 0.58, st.inflate);
    shape(s, v, -1, _p3);
    packed(s, v, -1, _q3);
    _v.set(lerp(_q3[0], _p3[0], k), lerp(_q3[1], _p3[1], k), lerp(_q3[2], _p3[2], k));
    _v.set(lerp(pk.x, _v.x, st.stream), lerp(pk.y, _v.y, st.stream), lerp(pk.z, _v.z, st.stream));
    return _v.applyMatrix4(m);
  }

  class Canopy {
    /** palette: nine sRGB colours; scene: where it is drawn. */
    constructor(scene, palette) {
      this.scene = scene;
      this.uniforms = {
        uPilot: { value: 0 },
        uStream: { value: 0 },
        uInflate: { value: 0 },
        uTime: { value: 0 },
        uFlap: { value: 0 },
        uPack: { value: new THREE.Vector3() },
      };
      const u = this.uniforms;
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide });
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader = VERT_HEAD + shader.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
      };
      mat.customProgramCacheKey = () => 'vh-canopy';
      this.mesh = new THREE.Mesh(buildGeometry(palette || SUNSET), mat);
      this.mesh.matrixAutoUpdate = false;
      this.mesh.castShadow = false;
      this.mesh.receiveShadow = false;
      this.mesh.frustumCulled = true;
      // The lines, in world space (updated in place each frame it shows).
      // (Per side: the riser, then each line and the brake line in two pieces, slack until the cells bite.)
      const lp = new Float32Array((NL * 4 + 6) * 2 * 3);
      this.lineAttr = new THREE.BufferAttribute(lp, 3);
      this.lineAttr.setUsage(THREE.DynamicDrawUsage);
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', this.lineAttr);
      this.lines = new THREE.LineSegments(lg, sharedMat || (sharedMat = new THREE.LineBasicMaterial({ color: 0x2a2a2e })));
      this.lines.frustumCulled = false;
      this.lines.matrixAutoUpdate = false;
      this.visible = true;
      this.setVisible(false);
      scene.add(this.mesh, this.lines);
    }

    setVisible(v) {
      if (v === this.visible) return;
      this.visible = v;
      this.mesh.visible = v;
      this.lines.visible = v;
    }

    /**
     * Draw it once folded away to nothing, so its shaders are built before it is needed: while loading
     * (the title's picture), and again in the game's own picture (another variant of the same shaders)
     * when Jay gets into an aircraft (player.js), never on the frame it opens.
     */
    warm() {
      this.setVisible(true);
      this.mesh.frustumCulled = false;
      this._warm = 2;
    }

    /**
     * Place and shape it for this frame.
     *   st: { pilot, stream, inflate, flap } (0..1 each), dt for the cloth's flutter
     *   origin (Vector3, world): where the risers meet over the shoulders; quat: the canopy's orientation
     *   pack (Vector3, world): the container on the back the canopy comes out of
     *   shL, shR, haL, haR (Vector3, world): the shoulders and hands the lines run to
     */
    update(dt, st, origin, quat, pack, shL, shR, haL, haR) {
      const show = st.pilot > 0.01 || st.stream > 0.01;
      if (this._warm > 0 && !show) {
        // (Warming: left in the next picture, folded to nothing, then hidden.)
        this._warm--;
        this.setVisible(this._warm > 0);
        this.mesh.frustumCulled = this._warm <= 0;
        return;
      }
      if (this._warm) {
        this._warm = 0;
        this.mesh.frustumCulled = true;
      }
      this.setVisible(show);
      if (!show) return;
      const u = this.uniforms;
      u.uPilot.value = st.pilot;
      u.uStream.value = st.stream;
      u.uInflate.value = st.inflate;
      u.uFlap.value = st.flap;
      u.uTime.value += dt;
      _m.compose(origin, quat, _w.set(1, 1, 1));
      this.mesh.matrix.copy(_m);
      this.mesh.matrixWorldNeedsUpdate = true;
      _mi.copy(_m).invert();
      u.uPack.value.copy(pack).applyMatrix4(_mi);
      // Only a full canopy throws a shadow (the shadow pass draws the inflated shape).
      this.mesh.castShadow = st.inflate > 0.97 && st.stream > 0.97;
      // Lines: each attachment point where the shader puts it, down to its riser; brake lines to the hands.
      // Streaming out they hang slack and flog about; they snap straight as the cells fill and bite.
      const slack = st.stream * (1 - smoothstep(0.38, 0.6, st.inflate)) * 0.5;
      _ax.setFromMatrixColumn(_m, 0);
      _az.setFromMatrixColumn(_m, 2);
      const tm = u.uTime.value;
      const a = this.lineAttr.array;
      let o = 0;
      for (let si = 0; si < 2; si++) {
        const side = si ? -1 : 1;
        const sh = si ? shR : shL;
        // The riser: from the shoulder up to where its lines meet.
        const cx = (sh.x + origin.x) * 0.5;
        const cy = origin.y + 0.05;
        const cz = (sh.z + origin.z) * 0.5;
        o = put(a, o, sh.x, sh.y, sh.z);
        o = put(a, o, cx, cy, cz);
        for (let i = 0; i < NL; i++) {
          linePoint(LINES[i][0] * side, LINES[i][1], st, u.uPack.value, _m);
          o = slackLine(a, o, _v.x, _v.y, _v.z, cx, cy, cz, i + si * 9, slack, tm);
        }
        // The brake line, from the tail of the outer cells to the hand on that side.
        const ha = si ? haR : haL;
        linePoint(0.86 * side, 0.98, st, u.uPack.value, _m);
        o = slackLine(a, o, _v.x, _v.y, _v.z, ha.x, ha.y, ha.z, 8 + si * 9, slack, tm);
      }
      this.lineAttr.needsUpdate = true;
    }

    dispose() {
      this.scene.remove(this.mesh, this.lines);
      this.mesh.material.dispose();
      this.lines.geometry.dispose();
    }
  }

  // ------------------------------------------------------------ the visual
  // The dive out of an aircraft's door (τ: game seconds since the bail-out): crouched on the sill facing
  // out, a push off with the arms thrown forward, head-first past level, a barrel roll, then a flat turn
  // to face the way he looks as he settles belly-down. (player.js draws him from the sill outwards.)
  const MOVE_END = 1.3;
  function movePitch(t) {
    return 0.25 + 0.85 * smoothstep(0.08, 0.3, t) + 0.65 * smoothstep(0.28, 0.6, t) - (1.75 - Math.PI / 2) * smoothstep(0.6, 1.0, t);
  }

  const _qa = new THREE.Quaternion();
  const _qb = new THREE.Quaternion();
  const _axX = new THREE.Vector3(1, 0, 0);
  const _axY = new THREE.Vector3(0, 1, 0);
  const _axZ = new THREE.Vector3(0, 0, 1);

  /**
   * Smoothed pose weights for one skydiver. update() takes the target each frame:
   *   { sky, open, dive, bank, steer, brake, hSpeed, vy, deployT (−1, or exact time since the press), bail }
   * and keeps:
   *   pose     what Humanoid.animate reads as s.sky
   *   chute    { pilot, stream, inflate, flap } for the Canopy
   *   pitch, rollY, rollZ, pivotY for the body (applyRoot)
   */
  class SkyVisual {
    constructor() {
      this.free = 0;
      this.canopyW = 0;
      this.dive = 0;
      this.bank = 0;
      this.steer = 0;
      this.brake = 0;
      this.tumbleT = 99;
      this.knockT = 99; //   since a knock in the air (knock)
      this.deployT = -1;
      this.stowT = -1;
      this.swing = 0;
      this.swingV = 0;
      this.side = 0;
      this.sideV = 0;
      this.pitch = 0;
      this.rollY = 0;
      this.rollZ = 0;
      this.pivotY = 1;
      this.trail = 0;
      this.time = 0;
      this.wind = 0;
      this.move = false; //  the dive out of a door (a bail-out), and the side the door was on (+1 left)
      this.doorSide = 0;
      this.tip = 0; //       and how much further forward than usual it starts (rad)
      this.yawOff = 0;
      this.wing = 0; //      the wingsuit spread (wingsuit.js): the glide's pose, the body along the flight path, rolled into turns
      this.active = false;
      this.pose = { free: 0, canopy: 0, dive: 0, bank: 0, steer: 0, brake: 0, tumble: 0, throwArm: 0, t: 0, wind: 0, flare: 0, jump: -1, side: 1, wing: 0, roll: 0 };
      this.chute = { pilot: 0, stream: 0, inflate: 0, flap: 0 };
      this._from = { pilot: 0, stream: 0, inflate: 0 }; // (how far out it still was when opened again)
      this._open = false;
    }

    /** Back to nothing (a teleport, a respawn). */
    reset() {
      this.free = this.canopyW = 0;
      this.deployT = this.stowT = -1;
      this.tumbleT = 99;
      this.knockT = 99;
      this.move = false;
      this.tip = 0;
      this.yawOff = 0;
      this.swing = this.swingV = this.side = this.sideV = 0;
      this.pitch = this.rollY = this.rollZ = 0;
      this.wing = 0;
      this.chute.pilot = this.chute.stream = this.chute.inflate = 0;
      this._from.pilot = this._from.stream = this._from.inflate = 0;
      this.active = false;
      this._open = false;
    }

    /** Knocked about in the air (a blast, a blow): a tumble that rights itself, a hard swing under a canopy. */
    knock(side) {
      this.knockT = 0;
      this.sideV += 3.2 * side * this.canopyW;
      this.swingV += 2.4 * this.canopyW;
    }

    update(dt, t) {
      this.time += dt;
      const sky = !!t.sky;
      const open = sky && !!t.open;
      if (t.bail) {
        // Out of the door: the move starts from a crouch at full weight (no fade in from standing).
        this.tumbleT = 0;
        this.move = true;
        this.doorSide = t.door || 0;
        this.tip = t.tip || 0; // (ducked further forward to start, under a door over him: player.js DOOR_TIP)
        if (sky) this.free = 1;
      }
      if (dt > 0) {
        this.tumbleT += dt;
        this.knockT += dt;
      }
      // Opening and closing start the canopy's own timeline. Opened again before it has gone back into
      // the pack, it carries on from where it was (nothing pops back in to grow out again).
      if (open && !this._open) {
        this.deployT = 0;
        this.stowT = -1;
        const F = this._from;
        F.pilot = this.chute.pilot;
        F.stream = this.chute.stream;
        F.inflate = this.chute.inflate;
      } else if (!open && this._open) {
        this.stowT = 0;
        this._stowFrom = this.chute.inflate;
      }
      this._open = open;
      if (open) this.deployT = t.deployT >= 0 ? t.deployT : this.deployT + dt;
      else if (this.stowT >= 0) this.stowT += dt;
      const ch = this.chute;
      if (open) {
        const F = this._from;
        ch.pilot = Math.max(smoothstep(SKY.pilot[0], SKY.pilot[1], this.deployT), F.pilot);
        ch.stream = Math.max(smoothstep(SKY.stream[0], SKY.stream[1], this.deployT), F.stream);
        ch.inflate = Math.max(smoothstep(SKY.inflate[0], SKY.inflate[1], this.deployT), F.inflate);
      } else if (this.stowT >= 0) {
        // Collapse (tips first), then the bundle is drawn back down into the pack.
        const k = this.stowT / SKY.stowTime;
        ch.inflate = Math.min(ch.inflate, (this._stowFrom || 0) * (1 - smoothstep(0, 0.5, k)));
        ch.stream = Math.min(ch.stream, 1 - smoothstep(0.3, 1, k));
        ch.pilot = Math.min(ch.pilot, 1 - smoothstep(0.55, 1, k));
        if (k >= 1) this.stowT = -1;
      } else ch.pilot = ch.stream = ch.inflate = 0;
      const inflated = open ? ch.inflate : 0;
      ch.flap = clamp(0.3 + (open ? 1 - ch.inflate : 0.8) + Math.abs(this.steer) * 0.4, 0, 1.2);

      // Weights: the freefall body until the canopy bites, then the hanging pose.
      const freeT = sky && !(open && inflated > 0.35) ? 1 : 0;
      const canT = open && inflated > 0.35 ? 1 : 0;
      this.free = damp(this.free, freeT, freeT ? 4.5 : 3.2, dt);
      this.canopyW = damp(this.canopyW, canT, canT ? 3.8 : 5, dt);
      this.dive = damp(this.dive, t.dive || 0, 3, dt);
      this.bank = damp(this.bank, t.bank || 0, 3.5, dt);
      this.steer = damp(this.steer, t.steer || 0, 3, dt);
      this.brake = damp(this.brake, t.brake || 0, 4, dt);
      const speed = Math.hypot(t.hSpeed || 0, t.vy || 0);
      this.wind = damp(this.wind, smoothstep(8, 60, speed), 3, dt);
      this.trail = damp(this.trail, Math.atan2(t.hSpeed || 0, Math.max(4, -(t.vy || 0))), 3, dt);

      // The body: horizontal in freefall (tipping head-down in a dive), a damped swing under the canopy.
      const tau = this.tumbleT;
      const mv = this.move;
      const kt = this.knockT < 3 ? Math.exp(-this.knockT * 2.4) : 0; // (a knock: the same flailing, from where he was)
      const tumble = Math.max(mv ? 0 : Math.exp(-tau * 2.6), kt);
      const settle = this.tumbleT < 3 ? 1 - Math.exp(-this.tumbleT * 4) * Math.cos(this.tumbleT * 6.5) : 1;
      // (Through the dive out of the door the keys only take over as it ends.)
      const ctl = mv ? smoothstep(0.85, 1.25, tau) : 1;
      let pitchFree = (mv ? movePitch(tau) + this.tip * (1 - smoothstep(0.08, 0.3, tau)) : (Math.PI / 2) * settle) + this.dive * (this.dive > 0 ? 0.95 : 0.16) * ctl + Math.sin(this.knockT * 7.3) * 0.5 * kt;
      // In a wingsuit the body lies along the flight path (flatter than it: the wings take the air), head up in a flare.
      this.wing = sky ? clamp(t.wing || 0, 0, 1) : damp(this.wing, 0, 6, dt);
      const wg = this.wing * (1 - kt);
      if (wg > 0) pitchFree = lerp(pitchFree, Math.PI / 2 - (t.gam || 0) * 0.5 + Math.sin(this.time * 1.7) * 0.015, wg);
      // Swing: a pendulum under the canopy, kicked by the opening and by braking and turning.
      const k = 10;
      const c = 2.4;
      const swingTarget = -this.brake * 0.3;
      this.swingV += (-(this.swing - swingTarget) * k - this.swingV * c) * dt;
      this.swing += this.swingV * dt;
      this.sideV += (-(this.side - this.steer * 0.35) * 8 - this.sideV * 2.6) * dt;
      this.side += this.sideV * dt;
      if (this.canopyW < 0.05 && this.free > 0.5) {
        // Hand the swing over from the freefall pitch so the opening throws him upright and past it.
        this.swing = pitchFree * 0.9;
        this.swingV = 0;
      }
      // (Out of the pose altogether, upright: the weights fade the tilt in and out.)
      const wsum = this.free + this.canopyW;
      this.pitch = lerp(this.swing, pitchFree, this.free / Math.max(1e-3, wsum)) * Math.min(1, wsum);
      const side = this.doorSide || 1;
      // (The barrel roll is a whole turn, so it ends where it began: dropped back to nought once done.)
      const roll = mv && tau < 0.85 ? side * Math.PI * 2 * smoothstep(0.3, 0.85, tau) : 0;
      this.rollY = this.free * (this.bank * 0.55 * ctl + Math.sin(tau * 5.2) * 0.9 * tumble) + roll;
      if (wg > 0) this.rollY = lerp(this.rollY, -(t.roll || 0) * this.free, wg);
      this.yawOff = mv ? this.doorSide * (Math.PI / 2) * (1 - smoothstep(0.65, 1.15, tau)) * this.free : 0;
      this.rollZ = this.canopyW * this.side;
      this.pivotY = lerp(1.0, 1.5, this.canopyW / Math.max(1e-3, this.free + this.canopyW));
      this.active = this.free > 0.002 || this.canopyW > 0.002;

      const P = this.pose;
      const sum = this.free + this.canopyW;
      P.free = sum > 1 ? this.free / sum : this.free;
      P.canopy = sum > 1 ? this.canopyW / sum : this.canopyW;
      P.dive = this.dive;
      P.bank = this.bank;
      P.steer = this.steer;
      P.brake = this.brake;
      P.tumble = tumble;
      P.jump = mv && tau < MOVE_END ? tau : -1;
      P.side = side;
      // Reaching back for the pilot chute and throwing it out (not when it is still out from a moment ago).
      P.throwArm = open && this.deployT < 0.45 && this._from.pilot < 0.3 ? Math.sin(clamp(this.deployT / 0.45, 0, 1) * Math.PI) : 0;
      P.t = this.time;
      P.wind = this.wind;
      P.flare = this.brake;
      P.wing = wg;
      P.roll = t.roll || 0;
    }

    /** Turn and place a rig root for this pose: pos = the feet (Vector3), heading = yaw. */
    applyRoot(root, pos, heading) {
      _qa.setFromAxisAngle(_axY, heading + this.yawOff);
      _qb.setFromAxisAngle(_axX, this.pitch);
      _qa.multiply(_qb);
      _qb.setFromAxisAngle(_axY, this.rollY);
      _qa.multiply(_qb);
      _qb.setFromAxisAngle(_axZ, this.rollZ);
      _qa.multiply(_qb);
      root.quaternion.copy(_qa);
      // Turned about the pivot (the middle of the body in freefall, the shoulders under the canopy).
      _v.set(0, this.pivotY, 0).applyQuaternion(_qa);
      root.position.set(pos.x, pos.y + this.pivotY - _v.y, pos.z);
      root.position.x -= _v.x;
      root.position.z -= _v.z;
    }

    /**
     * The canopy's orientation for this frame into `out`: the heading, banked with the turn,
     * trailing back along the wind while it streams out. With dt it lags a turn a little (coming
     * round after him) and drifts on its own.
     */
    canopyQuat(heading, out, dt) {
      if (dt === undefined || this.chute.stream < 0.01) this._cYaw = heading;
      else this._cYaw = VH.math.dampAngle(this._cYaw === undefined ? heading : this._cYaw, heading, 6, dt);
      const drift = Math.sin(this.time * 0.9) * 0.025 * this.canopyW;
      out.setFromAxisAngle(_axY, this._cYaw + drift);
      const back = -this.trail * (1 - this.chute.inflate) - this.swing * 0.25 * this.canopyW + Math.sin(this.time * 1.3 + 0.7) * 0.02 * this.canopyW;
      _qb.setFromAxisAngle(_axX, back);
      out.multiply(_qb);
      _qb.setFromAxisAngle(_axZ, this.side * 0.6 * this.canopyW);
      out.multiply(_qb);
      return out;
    }
  }

  // ------------------------------------------------------------ wind streaks
  class Streaks {
    constructor(scene, n) {
      this.n = n || 56;
      this.p = new Float32Array(this.n * 3);
      this.attr = new THREE.BufferAttribute(new Float32Array(this.n * 6), 3);
      this.attr.setUsage(THREE.DynamicDrawUsage);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', this.attr);
      this.mat = new THREE.LineBasicMaterial({ color: 0xeef4ff, transparent: true, opacity: 0, depthWrite: false });
      this.lines = new THREE.LineSegments(g, this.mat);
      this.lines.frustumCulled = false;
      this.lines.visible = false;
      this.seeded = false;
      this.R = 13;
      scene.add(this.lines);
    }

    _seed(i, cx, cy, cz) {
      const R = this.R;
      this.p[i * 3] = cx + (Math.random() * 2 - 1) * R;
      this.p[i * 3 + 1] = cy + (Math.random() * 2 - 1) * R;
      this.p[i * 3 + 2] = cz + (Math.random() * 2 - 1) * R;
    }

    /** Drawn once unseen, so the shader is built before the first fast fall (as Canopy.warm). */
    warm() {
      this._warm = 2;
      this.mat.opacity = 0;
      this.lines.visible = true;
    }

    /** k 0..1: how strongly they show; (cx, cy, cz) the faller; (vx, vy, vz) his velocity. */
    update(k, cx, cy, cz, vx, vy, vz) {
      if (k < 0.02) {
        if (this._warm > 0) this._warm--;
        this.lines.visible = this._warm > 0;
        this.seeded = false;
        return;
      }
      this._warm = 0;
      const R = this.R;
      const p = this.p;
      if (!this.seeded) {
        for (let i = 0; i < this.n; i++) this._seed(i, cx, cy, cz);
        this.seeded = true;
      }
      const a = this.attr.array;
      const len = 0.05;
      for (let i = 0; i < this.n; i++) {
        const j = i * 3;
        // Still air: the faller passes them, and they wrap round to the far side of the box.
        let dx = p[j] - cx;
        let dy = p[j + 1] - cy;
        let dz = p[j + 2] - cz;
        if (dx > R) p[j] -= 2 * R;
        else if (dx < -R) p[j] += 2 * R;
        if (dy > R) p[j + 1] -= 2 * R;
        else if (dy < -R) p[j + 1] += 2 * R;
        if (dz > R) p[j + 2] -= 2 * R;
        else if (dz < -R) p[j + 2] += 2 * R;
        dx = p[j] - cx;
        dz = p[j + 2] - cz;
        // None right in front of the face.
        if (dx * dx + dz * dz < 2.2) p[j] += dx >= 0 ? 2 : -2;
        const o = i * 6;
        a[o] = p[j];
        a[o + 1] = p[j + 1];
        a[o + 2] = p[j + 2];
        a[o + 3] = p[j] + vx * len;
        a[o + 4] = p[j + 1] + vy * len;
        a[o + 5] = p[j + 2] + vz * len;
      }
      this.attr.needsUpdate = true;
      this.mat.opacity = 0.32 * k;
      this.lines.visible = true;
    }
  }

  // ------------------------------------------------------------ the wire
  /**
   * P[16] in mode 1 (freefall) and mode 10 (canopy): 1 + a + 17 * b, with a and b each −1..1 in
   * eighths (freefall: dive, bank; canopy: steer, brake). 0 means an older game: a plain fall, a
   * canopy held straight.
   */
  function packWire(a, b) {
    const qa = Math.round(clamp(a, -1, 1) * 8) + 8;
    const qb = Math.round(clamp(b, -1, 1) * 8) + 8;
    return 1 + qa + 17 * qb;
  }

  function unpackWire(x, out) {
    out.a = 0;
    out.b = 0;
    if (!(x > 0) || x > 289) return false;
    const n = x - 1;
    out.a = ((n % 17) - 8) / 8;
    out.b = (Math.floor(n / 17) - 8) / 8;
    return true;
  }

  VH.Skydive = { SKY, Canopy, SkyVisual, Streaks, packWire, unpackWire, paletteFor, SUNSET };
})();
