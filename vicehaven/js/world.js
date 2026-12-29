/*
 * world.js — turns the city layout into things you can see and bump into.
 *
 * The map is cut into 192 m chunks. Everything static in a chunk is poured
 * into one GeometryBuilder per material and becomes a single mesh, so the
 * whole city draws in a few hundred calls, and three.js frustum-culls whole
 * chunks at once. Props are instanced per chunk (props.js) and hidden by
 * distance. Chunks are also the unit later phases stream in and out.
 *
 * Building is asynchronous and time-sliced: the loading bar keeps moving
 * and the tab never freezes while ~600 buildings are generated.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const CHUNK = 192;
  const ORIGIN = -768;
  const DETAIL_FAR = 320; // the detail surfaces' reach (m from the chunk's nearest edge)
  // Flat paint and rooms behind glass (sub-pixel and deep in the haze further off) are drawn within
  // MINOR_FAR of a chunk; a sign's painted face within SIGN_PX times its size (its smaller side: about
  // three pixels at 720p, beyond that it is its backing board's colour anyway), never nearer than MINOR_FAR.
  const MINOR_FAR = 400;
  const SIGN_PX = 200;
  const KERB = 0.15;

  /** Does the straight line from a to (bx, by, bz) pass through box o ({ x0, y0, z0, x1, y1, z1 })? */
  const _seg = { t0: 0, t1: 1 };
  function slab(a, d, lo, hi) {
    if (Math.abs(d) < 1e-9) return a >= lo && a <= hi;
    let ta = (lo - a) / d, tb = (hi - a) / d;
    if (ta > tb) {
      const t = ta;
      ta = tb;
      tb = t;
    }
    if (ta > _seg.t0) _seg.t0 = ta;
    if (tb < _seg.t1) _seg.t1 = tb;
    return _seg.t0 <= _seg.t1;
  }
  function segmentHitsBox(a, bx, by, bz, o) {
    _seg.t0 = 0;
    _seg.t1 = 1;
    return slab(a.x, bx - a.x, o.x0, o.x1) && slab(a.y, by - a.y, o.y0, o.y1) && slab(a.z, bz - a.z, o.z0, o.z1);
  }

  /** Which builder channels each surface uses, and how its mesh is drawn. */
  const SURFACES = {
    building: { opts: { grid: true, facade: true }, mat: 'building', cast: true, receive: true },
    road: { opts: { uv: true, uvScale: 6 }, mat: 'road', cast: false, receive: true },
    marks: { opts: { widen: true }, mat: 'markings', cast: false, receive: true, minor: true },
    decal: { opts: {}, mat: 'decal', cast: false, receive: true, minor: true },
    sidewalk: { opts: { uv: true, uvScale: 3 }, mat: 'sidewalk', cast: false, receive: true },
    plaza: { opts: { uv: true, uvScale: 4 }, mat: 'plaza', cast: false, receive: true },
    grass: { opts: { uv: true, uvScale: 6 }, mat: 'grass', cast: false, receive: true },
    grassTop: { opts: { uv: true, uvScale: 6 }, mat: 'grassTop', cast: false, receive: true },
    plazaTop: { opts: { uv: true, uvScale: 4 }, mat: 'plazaTop', cast: false, receive: true },
    asphaltTop: { opts: { uv: true, uvScale: 6 }, mat: 'asphaltTop', cast: false, receive: true },
    concrete: { opts: { uv: true, uvScale: 4, widen: 'upright' }, mat: 'concrete', cast: true, receive: true },
    wood: { opts: { uv: true, uvScale: 2 }, mat: 'wood', cast: true, receive: true },
    prop: { opts: {}, mat: 'prop', cast: true, receive: true },
    propMatte: { opts: {}, mat: 'propMatte', cast: true, receive: true },
    hedge: { opts: {}, mat: 'foliage', cast: true, receive: true },
    screen: { opts: {}, mat: 'emissiveScreen', cast: false, receive: false },
    // Inside a roofed room (the corner shops): lit like the street, never in the roof's shadow.
    interior: { opts: {}, mat: 'prop', cast: false, receive: false, minor: true, split: 32 },
    // 4.0: small things (fences, gates, animals, bales, sheds) on the usual
    // materials, hidden beyond DETAIL_FAR so the countryside seen from the
    // air costs a few draw calls a chunk.
    // (split: in 64 m pieces, each culled on its own by the view and the sun's shadow camera.)
    detail: { opts: {}, mat: 'prop', cast: true, receive: true, far: true, split: 64 },
    detailMatte: { opts: {}, mat: 'propMatte', cast: true, receive: true, far: true, split: 64 },
    detailWood: { opts: { uv: true, uvScale: 2 }, mat: 'wood', cast: true, receive: true, far: true, split: 64 },
    // The other half of a detail: what a fine thing (a row of pickets) reads as from beyond DETAIL_FAR,
    // drawn only there (one plain board where the pickets were).
    propFar: { opts: {}, mat: 'prop', cast: true, receive: true, distant: true },
  };

  /**
   * Cut a chunk surface's geometry into cells of `cell` metres (by each triangle's centre) so three.js
   * frustum-culls (and the shadow camera culls) the parts of the chunk out of view one by one, instead of
   * drawing the whole chunk whenever a corner of it shows. The pieces share the vertex buffers (only the
   * index is split; nothing is duplicated) and carry their own bounds. One piece: the geometry as it was.
   */
  const SPLIT_MIN_TRIS = 600;
  function splitGeometry(geo, cell) {
    const idx = geo.index.array, pos = geo.attributes.position.array;
    const cells = new Map();
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const cx = Math.floor((pos[a] + pos[b] + pos[c]) / (3 * cell));
      const cz = Math.floor((pos[a + 2] + pos[b + 2] + pos[c + 2]) / (3 * cell));
      const k = cx * 4096 + cz;
      let list = cells.get(k);
      if (!list) cells.set(k, (list = []));
      list.push(t);
    }
    if (cells.size < 2) return [geo];
    // Cells too light to be worth a draw call of their own go together into one piece.
    const lists = [], rest = [];
    for (const list of cells.values()) {
      if (list.length >= SPLIT_MIN_TRIS) lists.push(list);
      else for (const t of list) rest.push(t);
    }
    if (rest.length) lists.push(rest);
    if (lists.length < 2) return [geo];
    const out = [];
    const Arr = idx.constructor;
    for (const list of lists) {
      const g = new THREE.BufferGeometry();
      for (const name of Object.keys(geo.attributes)) g.setAttribute(name, geo.attributes[name]);
      const sub = new Arr(list.length * 3);
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      let n = 0;
      for (const t of list) {
        for (let j = 0; j < 3; j++) {
          const i = idx[t + j];
          sub[n++] = i;
          box.expandByPoint(v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
        }
      }
      g.setIndex(new THREE.BufferAttribute(sub, 1));
      // (computeBounding* would measure every vertex of the shared buffer: these are this piece's own.)
      g.boundingBox = box;
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      out.push(g);
    }
    return out;
  }

  function chunkIndex(v) {
    return Math.floor((v - ORIGIN) / CHUNK);
  }

  /** Remove `hole` from each rectangle in `rects`, splitting as needed. */
  function subtractRect(rects, hole) {
    const out = [];
    for (const r of rects) {
      if (hole.maxX <= r.minX || hole.minX >= r.maxX || hole.maxZ <= r.minZ || hole.minZ >= r.maxZ) {
        out.push(r);
        continue;
      }
      if (hole.minZ > r.minZ) out.push({ minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: hole.minZ });
      if (hole.maxZ < r.maxZ) out.push({ minX: r.minX, maxX: r.maxX, minZ: hole.maxZ, maxZ: r.maxZ });
      const z0 = Math.max(r.minZ, hole.minZ);
      const z1 = Math.min(r.maxZ, hole.maxZ);
      if (hole.minX > r.minX) out.push({ minX: r.minX, maxX: hole.minX, minZ: z0, maxZ: z1 });
      if (hole.maxX < r.maxX) out.push({ minX: hole.maxX, maxX: r.maxX, minZ: z0, maxZ: z1 });
    }
    return out;
  }

  class World {
    constructor(scene, materials, physics, settings) {
      this.scene = scene;
      this.materials = materials;
      this.physics = physics;
      this.settings = settings;
      this.chunks = new Map();
      this.root = new THREE.Group();
      this.root.name = 'world';
      scene.add(this.root);
      this.props = new VH.PropSystem(materials, physics, settings);
      this.interactables = [];
      this.beacons = [];
      this.lawns = []; // rectangles of grass (for footstep sounds)
      this.lamps = []; // street lamps (for the night-time light pools in fx.js)
      // Big closed buildings that hide whole chunks behind them: { x0, y0, z0, x1, y1, z1, open } (open: the
      // one face with doorways in it, 'x0' | 'x1' | 'z0' | 'z1'). See _hidden().
      this.occluders = [];
      // Small things standing on their own in the scene (a place's sign, a for-sale board, a ramp, a
      // collectable): not drawn beyond their distance. See farDraw().
      this._far = [];
      this.layout = null;
      this.stats = { buildings: 0, lots: 0, tallest: 0, triangles: 0, meshes: 0 };
      this._signalTimer = 0;
      this._signalPhase = 0;
      this.signalState = { ns: 'green', ew: 'red' };
      this._beaconTime = 0;
    }

    // ------------------------------------------------------------ chunks
    chunkAt(x, z) {
      const ix = chunkIndex(x);
      const iz = chunkIndex(z);
      const key = ix + ',' + iz;
      let c = this.chunks.get(key);
      if (!c) {
        const group = new THREE.Group();
        group.name = 'chunk ' + key;
        c = { key, ix, iz, group, builders: {}, ctx: null };
        c.center = { x: ORIGIN + (ix + 0.5) * CHUNK, z: ORIGIN + (iz + 0.5) * CHUNK };
        this.chunks.set(key, c);
        this.root.add(group);
      }
      return c;
    }

    builder(chunk, surface) {
      let b = chunk.builders[surface];
      if (!b) b = chunk.builders[surface] = new VH.GeometryBuilder(SURFACES[surface].opts);
      return b;
    }

    /** Everything a generator needs to add to the chunk that contains (x, z). */
    ctxAt(x, z) {
      const chunk = this.chunkAt(x, z);
      if (chunk.ctx) return chunk.ctx;
      const world = this;
      const lazy = (surface) => ({
        get() {
          return world.builder(chunk, surface);
        },
      });
      const ctx = {
        chunk,
        physics: this.physics,
        addProp: (type, px, pz, yaw, scale, y) => this.addProp(type, px, y === undefined ? KERB : y, pz, yaw, scale),
        addBeacon: (bx, by, bz) => this.beacons.push({ x: bx, y: by, z: bz }),
        addInteractable: (def) => this.interactables.push(def),
        addLawn: (x0, z0, x1, z1) => this.addLawn(x0, z0, x1, z1),
      };
      Object.defineProperties(ctx, {
        b: lazy('building'),
        asphalt: lazy('road'),
        road: lazy('road'),
        marks: lazy('marks'),
        decal: lazy('decal'),
        sidewalk: lazy('sidewalk'),
        plaza: lazy('plaza'),
        grass: lazy('grass'),
        grassTop: lazy('grassTop'),
        plazaTop: lazy('plazaTop'),
        asphaltTop: lazy('asphaltTop'),
        concrete: lazy('concrete'),
        wood: lazy('wood'),
        prop: lazy('prop'),
        propMatte: lazy('propMatte'),
        hedge: lazy('hedge'),
        screen: lazy('screen'),
        interior: lazy('interior'),
        detail: lazy('detail'),
        detailMatte: lazy('detailMatte'),
        detailWood: lazy('detailWood'),
        propFar: lazy('propFar'),
      });
      chunk.ctx = ctx;
      return ctx;
    }

    addLawn(minX, minZ, maxX, maxZ) {
      this.lawns.push({ minX, minZ, maxX, maxZ });
    }

    /** Surface name for footsteps, from the collider underfoot and the lawn map. */
    surfaceAt(x, z, col) {
      const tag = col ? col.tag : 'ground';
      switch (tag) {
        case 'road':
          return 'asphalt';
        case 'boardwalk':
        case 'pier':
        case 'crate':
        case 'plank':
        case 'scaffold':
          return 'wood';
        case 'container':
        case 'beam':
        case 'metal':
          return 'metal';
        case 'dirt':
          return 'gravel';
        case 'ground':
          return x > -391 && x < 391 && z > -391 && z < 391 ? 'asphalt' : 'grass';
        default:
          break;
      }
      for (const r of this.lawns) {
        if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return 'grass';
      }
      return 'concrete';
    }

    addProp(type, x, y, z, yaw, scale, group) {
      if (type === 'streetlight') this.lamps.push({ x, z, yaw: yaw || 0 });
      const chunk = this.chunkAt(x, z);
      this.props.add(chunk.key, type, x, y, z, yaw, scale, group);
    }

    // ------------------------------------------------------------- build
    async build(layout, onProgress) {
      this.layout = layout;
      const slicer = VH.util.createTimeSlicer(14);
      const progress = (p, label) => onProgress && onProgress(p, label);
      const physics = this.physics;
      const cfg = layout.config;

      // Terrain: flat city, sea floor beyond the seawall (Isla Paloma is land).
      const isLand = VH.CityGen.isLand;
      physics.terrain = (x, z) => (x <= cfg.seawallX || isLand(x, z) ? 0 : -8);

      progress(0.02, 'Surveying the outskirts');
      this._buildGround(layout);
      await slicer.tick();

      progress(0.06, 'Paving the streets');
      let n = 0;
      for (const seg of layout.segments) {
        this._buildSegment(seg);
        if (++n % 12 === 0) await slicer.tick();
      }
      for (const j of layout.intersections) {
        this._buildIntersection(j);
        if (++n % 20 === 0) await slicer.tick();
      }

      progress(0.14, 'Raising the city');
      const blocks = layout.blocks;
      for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        this._buildBlock(block);
        progress(0.14 + 0.5 * ((i + 1) / blocks.length), 'Raising ' + block.district.name);
        await slicer.tick();
      }
      // 3.0: the new districts' blocks, then Isla Paloma's shore and the bridges.
      const blocks3 = layout.blocks3 || [];
      for (let i = 0; i < blocks3.length; i++) {
        const block = blocks3[i];
        this._buildBlock3(block);
        progress(0.64 + 0.16 * ((i + 1) / blocks3.length), 'Raising ' + block.district.name);
        if (i % 2 === 1) await slicer.tick();
      }
      if (VH.Island) this.island = VH.Island.build(this, layout);
      await slicer.tick();
      // The district builders (js/districts/*.js) dress the new districts and build their landmarks.
      for (const B of (VH.Districts && VH.Districts.builders) || []) {
        progress(0.8, 'Building ' + (B.name || B.id));
        try {
          B.build(this, layout);
        } catch (e) {
          console.error('District builder ' + B.id + ' failed', e);
        }
        await slicer.tick();
      }

      progress(0.82, 'Building the waterfront');
      VH.Landmarks.buildWaterfront(this, layout);
      await slicer.tick();
      progress(0.84, 'Stacking containers in Saltmarsh');
      if (VH.Docks) this.docks = VH.Docks.build(this, layout);
      await slicer.tick();
      progress(0.85, 'Watering the lawns in Crestline');
      if (VH.Estates) this.estates = VH.Estates.build(this, layout);
      await slicer.tick();
      // Beyond the old city limits: Northgate Heights, the airport, the fort.
      progress(0.852, 'Topping out Northgate Heights');
      if (VH.Skyline) this.skyline = VH.Skyline.build(this, layout);
      await slicer.tick();
      progress(0.855, 'Painting the runway');
      if (VH.Airfield) this.airfield = VH.Airfield.build(this, layout);
      await slicer.tick();
      progress(0.858, 'Fencing off Fort Breakwater');
      if (VH.Fort) this.fort = VH.Fort.build(this, layout);
      await slicer.tick();
      // The roads out of town: roadside strips (suburbs.js) and direction signs (roadsigns.js).
      progress(0.859, 'Opening the motels on the airport road');
      if (VH.Suburbs) this.suburbs = VH.Suburbs.build(this, layout);
      if (VH.RoadSigns) this.roadsigns = VH.RoadSigns.build(this, layout);
      await slicer.tick();

      progress(0.86, 'Planting palms and street lights');
      this._buildBoundary(layout);
      this._buildOutskirtsTrees(layout);
      for (const beacon of this.beacons) this.addProp('beacon', beacon.x, beacon.y, beacon.z, 0, 1);
      await slicer.tick();

      this._buildSigns();
      this._buildFountains();

      progress(0.9, 'Merging geometry');
      let meshes = 0;
      let tris = 0;
      for (const chunk of this.chunks.values()) {
        for (const surface of Object.keys(chunk.builders)) {
          const b = chunk.builders[surface];
          if (b.isEmpty) continue;
          const spec = SURFACES[surface];
          const geo = b.build();
          tris += geo.index.count / 3;
          for (const part of spec.split ? splitGeometry(geo, spec.split) : [geo]) {
            const mesh = new THREE.Mesh(part, this.materials[spec.mat]);
            mesh.castShadow = spec.cast;
            mesh.receiveShadow = spec.receive;
            if (surface === 'hedge') mesh.customDepthMaterial = this.materials.foliageDepth;
            mesh.name = surface + ' ' + chunk.key;
            mesh.matrixAutoUpdate = false;
            mesh.updateMatrix();
            chunk.group.add(mesh);
            if (spec.far) (chunk.detail || (chunk.detail = [])).push(mesh);
            if (spec.minor) (chunk.minor || (chunk.minor = [])).push(mesh);
            if (spec.distant) {
              (chunk.distant || (chunk.distant = [])).push(mesh);
              mesh.visible = false;
            }
            meshes++;
          }
          chunk.builders[surface] = null;
        }
        chunk.builders = {};
        await slicer.tick();
      }
      progress(0.96, 'Placing street furniture');
      const groups = new Map();
      for (const chunk of this.chunks.values()) groups.set(chunk.key, chunk.group);
      this.props.build(groups);
      this.stats.meshes = meshes;
      this.stats.triangles = tris;
      this.stats.props = this.props.count;
      this.stats.colliders = physics.count;
      this.props.setSignalState(this.signalState);
      this.freezeStatic();
      progress(1, 'City ready');
    }

    /**
     * The city never moves: set the local matrix of everything built so far under the world root once and
     * stop three.js recomposing it (and re-multiplying the world matrix of its whole subtree) every frame.
     * A built object that moves at run time must call updateMatrix() and updateMatrixWorld() itself.
     */
    freezeStatic() {
      this.root.traverse((o) => {
        if (!o.matrixAutoUpdate) return;
        o.updateMatrix();
        o.matrixAutoUpdate = false;
      });
      this.root.updateMatrixWorld(true);
      // With nothing in it moving, three.js need not even walk the city's 6k objects each frame: the root skips
      // its subtree. Something added to it later (a System's mesh) gets two frames of walks to place it; if it
      // (or anything in it) still updates its own matrix, the root walks as usual from then on. A built object
      // that moves calls updateMatrix() and updateMatrixWorld() itself (TownKit.updateBarriers).
      let live = false, pending = 0;
      const watch = (o) => o.addEventListener('childadded', wake);
      const wake = (e) => {
        const c = e.child;
        pending = 2;
        if (!c) return;
        c.traverse((o) => {
          if (o.matrixAutoUpdate && !live) {
            live = true;
            this.liveSince = o.name || o.type; // (what woke it: for debugging)
          }
          watch(o);
        });
      };
      this.root.traverse(watch);
      const walk = THREE.Object3D.prototype.updateMatrixWorld;
      this.root.updateMatrixWorld = function (force) {
        if (live || force || pending > 0 || this.matrixWorldNeedsUpdate) {
          if (pending > 0) pending--;
          walk.call(this, force);
        }
      };
      // The scene itself: left on matrixAutoUpdate, its updateMatrix() each frame flags its world matrix and
      // so forces a recompute of every object in the game (8.7k) whether it moved or not.
      this.scene.matrixAutoUpdate = false;
      this.scene.updateMatrix();
      this.scene.onBeforeRender = (renderer, scene, camera) => this._cullView(camera);
    }

    /**
     * Hide whole chunks that cannot be seen in this picture, before three.js walks them: fogged out
     * (update), outside the camera's view, unless the shadow they cast (their box stretched away from
     * the sun down to the ground) reaches into it, or behind a big closed building (_hidden: tested
     * for every picture, so nothing pops in late, but only for chunks that passed the rest).
     * Runs for every render of the scene (scene.onBeforeRender), so photo mode's free camera is right.
     */
    _cullView(camera) {
      const F = this._frustum || (this._frustum = new THREE.Frustum());
      const M = this._viewM || (this._viewM = new THREE.Matrix4());
      const ext = this._extBox || (this._extBox = new THREE.Box3());
      F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const env = VH.game && VH.game.environment;
      const shadows = !!(env && env.sun && env.shadowsOn && env.lightDir);
      let sx = 0, sz = 0;
      if (shadows) {
        const L = env.lightDir, up = Math.max(0.1, L.y);
        sx = -L.x / up;
        sz = -L.z / up;
      }
      const occ = this.occluders.length > 0, cam = camera.position;
      for (const c of this.chunks.values()) {
        let vis = !c.fogged;
        if (vis) {
          // The chunk's real box (its buildings and props may reach past the chunk lines), redone if something was added.
          if (c.boxN !== c.group.children.length) {
            c.box = (c.box || new THREE.Box3()).setFromObject(c.group);
            c.boxN = c.group.children.length;
          }
          const b = c.box;
          if (b.isEmpty()) vis = false;
          else if (!this.noViewCull && !F.intersectsBox(b)) { // (noViewCull: for before/after pictures in tests)
            vis = false;
            if (shadows) {
              const h = Math.max(0, b.max.y);
              ext.min.set(Math.min(b.min.x, b.min.x + sx * h), Math.min(b.min.y, -2), Math.min(b.min.z, b.min.z + sz * h));
              ext.max.set(Math.max(b.max.x, b.max.x + sx * h), b.max.y, Math.max(b.max.z, b.max.z + sz * h));
              vis = F.intersectsBox(ext);
            }
          }
          if (vis && occ) vis = !this._hidden(c, cam);
        }
        c.group.visible = vis;
      }
    }

    // ------------------------------------------------------------ ground
    _buildGround(layout) {
      const cfg = layout.config;
      const lines = cfg.lines;
      const edge = lines[lines.length - 1] + 7;
      const far = 2600;
      // Ground tiles are filed in the chunk nearest their middle, within the playable area.
      const cb = cfg.bounds;
      let rects = [{ minX: -far, maxX: cfg.seawallX, minZ: -far, maxZ: far }];
      // The city core is fully paved.
      rects = subtractRect(rects, { minX: -edge, maxX: cfg.seawallX, minZ: -edge, maxZ: edge });
      // Roads that run out into the countryside.
      for (const seg of layout.segments) {
        if (seg.minX < -edge || seg.maxX > edge || seg.minZ < -edge || seg.maxZ > edge) rects = subtractRect(rects, seg);
      }
      // And their junctions (the grass level with the tarmac showed through one in Sandpiper).
      for (const j of layout.intersections) {
        const hole = { minX: j.x - j.halfX, maxX: j.x + j.halfX, minZ: j.z - j.halfZ, maxZ: j.z + j.halfZ };
        if (hole.minX < -edge || hole.maxX > edge || hole.minZ < -edge || hole.maxZ > edge) rects = subtractRect(rects, hole);
      }
      const white = VH.col(0xffffff);
      for (const r of rects) {
        // Split into chunk-sized tiles so each lands in (and is culled with) its chunk.
        for (let x = r.minX; x < r.maxX; x += CHUNK) {
          for (let z = r.minZ; z < r.maxZ; z += CHUNK) {
            const x1 = Math.min(r.maxX, x + CHUNK);
            const z1 = Math.min(r.maxZ, z + CHUNK);
            // Tiles far outside the playable area are not worth a chunk each.
            const ctx = this.ctxAt(VH.math.clamp((x + x1) / 2, cb.minX + 100, cfg.seawallX - 10), VH.math.clamp((z + z1) / 2, cb.minZ + 100, cb.maxZ - 100));
            ctx.grass.topRect(x, z, x1, z1, 0, white, 6);
          }
        }
      }
    }

    // ------------------------------------------------------------- roads
    /** Map a road-local rectangle (along the road, across it) to world XZ. */
    static _roadRect(road, a0, a1, c0, c1) {
      if (road.axis === 'z') return [road.coord + c0, a0, road.coord + c1, a1];
      return [a0, road.coord + c0, a1, road.coord + c1];
    }

    _buildSegment(seg) {
      const road = seg.road;
      const ctx = this.ctxAt((seg.minX + seg.maxX) / 2, (seg.minZ + seg.maxZ) / 2);
      const tone = 0.94 + VH.math.hash2(Math.round(seg.minX), Math.round(seg.minZ)) * 0.1;
      // 3.3: over a bridge's navigation span the road rises (island.js builds it): the flat road stops at the ramps.
      const gap = VH.Island && VH.Island.raisedGap ? VH.Island.raisedGap(road) : null;
      for (const [x0, x1] of gap && gap[0] < seg.maxX && gap[1] > seg.minX ? [[seg.minX, gap[0]], [gap[1], seg.maxX]] : [[seg.minX, seg.maxX]]) {
        if (x1 - x0 < 0.01) continue;
        ctx.road.topRect(x0, seg.minZ, x1, seg.maxZ, 0, [tone, tone, tone]);
        this.physics.addBox(x0, -1, seg.minZ, x1, 0, seg.maxZ, 'road', VH.COLLIDE.SOLID);
      }

      const W = road.width;
      const M = road.median;
      const half = W / 2;
      const n = road.lanesPerDirection;
      const laneW = (half - M / 2 - 0.5) / n;
      const a = seg.from;
      const b = seg.to;
      const CW = 4.2; // crossing band incl. margins
      const sj = seg.startsAtJunction;
      const ej = seg.endsAtJunction;
      const WHITE = VH.col(0xe9e7df);
      const YELLOW = VH.col(0xe0b12e);
      const mark = (a0, a1, c0, c1, col) => {
        if (gap && a1 > gap[0] && a0 < gap[1]) {
          mark(a0, Math.min(a1, gap[0]), c0, c1, col);
          mark(Math.max(a0, gap[1]), a1, c0, c1, col);
          return;
        }
        if (a1 - a0 < 0.05) return;
        const r = World._roadRect(road, a0, a1, c0, c1);
        ctx.marks.topRect(r[0], r[1], r[2], r[3], 0.005, col);
      };
      const lineStart = a + (sj ? CW + 1.4 : 0);
      const lineEnd = b - (ej ? CW + 1.4 : 0);

      // Edge lines.
      for (const s of [-1, 1]) {
        const c = s * (half - 0.4);
        mark(a + (sj ? CW : 0), b - (ej ? CW : 0), c - 0.075, c + 0.075, WHITE);
      }
      // Centre line (double yellow) where there's no median.
      if (M === 0) {
        mark(lineStart, lineEnd, -0.22, -0.1, YELLOW);
        mark(lineStart, lineEnd, 0.1, 0.22, YELLOW);
      }
      // Dashed lane dividers (4.0: on a stretch a new road cut in two, where they were).
      const o3 = seg.v3;
      const dash0 = o3 ? o3.from + (o3.sj ? CW + 1.4 : 0) + 1 : lineStart + 1;
      const dashStart = dash0 + Math.max(0, Math.ceil((lineStart + 1 - dash0) / 8 - 1e-6)) * 8;
      for (let k = 1; k < n; k++) {
        const off = M / 2 + k * laneW;
        for (const s of [-1, 1]) {
          for (let p = dashStart; p < lineEnd - 1; p += 8) {
            mark(p, Math.min(p + 3, lineEnd - 1), s * off - 0.07, s * off + 0.07, WHITE);
          }
        }
      }
      // Stop lines. On avenues the +across (east) lanes head north (towards `from`);
      // on streets the +across (south) lanes head east (towards `to`).
      const posApproachStart = road.axis === 'z';
      const stop = (atStart, c0, c1) => {
        if (atStart && sj) mark(a + CW + 0.3, a + CW + 0.85, c0, c1, WHITE);
        if (!atStart && ej) mark(b - CW - 0.85, b - CW - 0.3, c0, c1, WHITE);
      };
      stop(posApproachStart, M / 2 + 0.2, half - 0.4);
      stop(!posApproachStart, -half + 0.4, -M / 2 - 0.2);

      // Zebra crossings at junction ends.
      const zebra = (a0, a1) => {
        for (let c = -half + 0.8; c < half - 0.8; c += 1.2) mark(a0, a1, c, c + 0.6, WHITE);
      };
      if (sj) zebra(a + 0.7, a + CW - 0.6);
      if (ej) zebra(b - CW + 0.6, b - 0.7);

      // Raised, planted median.
      if (M > 0) {
        const m0 = a + (sj ? CW + 0.4 : 0);
        const m1 = b - (ej ? CW + 0.4 : 0);
        // 3.0: a stretch a new road cut in two plants its palms where the whole stretch had them.
        const o = seg.v2;
        const p0 = o ? o.from + (o.sj ? CW + 0.4 : 0) : m0;
        const p1 = o ? o.to - (o.ej ? CW + 0.4 : 0) : m1;
        if (m1 - m0 > 2) {
          const r = World._roadRect(road, m0, m1, -M / 2, M / 2);
          ctx.concrete.box(r[0], 0, r[1], r[2], KERB, r[3], VH.col(0xc9c4b8), { skip: { top: true } });
          ctx.grass.topRect(r[0], r[1], r[2], r[3], KERB, VH.col(0xffffff), 6);
          this.addLawn(r[0], r[1], r[2], r[3]);
          this.physics.addBox(r[0], -0.5, r[1], r[2], KERB, r[3], 'kerb');
          const spacing = road.coord === 0 ? 16 : 20;
          for (let p = p0 + spacing / 2; p < p1 - 2; p += spacing) {
            if (p < m0 + 0.5 || p > m1 - 0.5) continue;
            const px = road.axis === 'z' ? road.coord : p;
            const pz = road.axis === 'z' ? p : road.coord;
            const type = road.axis === 'z' ? 'palmTall' : (Math.round(p / spacing) % 2 ? 'tree' : 'treeB');
            this.addProp(type, px, KERB, pz, VH.math.hash2(Math.round(p), 7) * 6.28, 0.9 + VH.math.hash2(Math.round(p), 3) * 0.25);
          }
        }
      }
      // Roads out of town that just stop end at barriers (not where they meet
      // another road, and not at the fort's gate).
      const limit = this.layout.config.cityBounds || this.layout.config.bounds;
      const outEnd = road.axis === 'z' && !ej && b >= limit.maxZ - 30;
      const outStart = !sj && !road.openStart && a <= (road.axis === 'z' ? limit.minZ : limit.minX) + 30;
      if (outEnd || outStart) {
        const p = outEnd ? b - 1 : a + 1;
        for (let c = -half + 2; c <= half - 2; c += 3.8) {
          const px = road.axis === 'z' ? road.coord + c : p;
          const pz = road.axis === 'z' ? p : road.coord + c;
          this.addProp('barrier', px, 0, pz, road.axis === 'z' ? 0 : Math.PI / 2, 1);
        }
      }
    }

    _buildIntersection(j) {
      const ctx = this.ctxAt(j.x, j.z);
      const x0 = j.x - j.halfX;
      const x1 = j.x + j.halfX;
      const z0 = j.z - j.halfZ;
      const z1 = j.z + j.halfZ;
      ctx.road.topRect(x0, z0, x1, z1, 0, [0.97, 0.97, 0.97]);
      this.physics.addBox(x0, -1, z0, x1, 0, z1, 'road', VH.COLLIDE.SOLID);
      if (!j.signal) return;
      const off = 1.0;
      const nsArm = j.halfX > 8 ? 'signal11' : 'signal6';
      const ewArm = j.halfZ > 8 ? 'signal11' : 'signal6';
      // Only on real pavement (junctions on the edge of town have open ground on one side).
      const edge = this.layout.config.lines[this.layout.config.lines.length - 1] + 7;
      const onPavement = (x, z) => (x > -edge && x < this.layout.config.seawallX && z > -edge && z < edge) || (j.v3 && this._onSlab3(x, z));
      const pole = (type, x, z, yaw, group) => {
        if (onPavement(x, z)) this.addProp(type, x, KERB, z, yaw, 1, group);
      };
      // Each pole stands on the far-right corner for the traffic it controls.
      pole(nsArm, x1 + off, z0 - off, -Math.PI / 2, 'ns'); // northbound
      pole(nsArm, x0 - off, z1 + off, Math.PI / 2, 'ns'); //  southbound
      pole(ewArm, x1 + off, z1 + off, Math.PI, 'ew'); //       eastbound
      pole(ewArm, x0 - off, z0 - off, 0, 'ew'); //             westbound
    }

    // ------------------------------------------------------------ blocks
    _buildBlock(block) {
      const ctx = this.ctxAt(block.cx, block.cz);
      const { minX, maxX, minZ, maxZ } = block;
      // Pavement slab with kerbs.
      ctx.concrete.box(minX, 0, minZ, maxX, KERB, maxZ, VH.col(0xcfcac0), { skip: { top: true } });
      ctx.sidewalk.topRect(minX, minZ, maxX, maxZ, KERB, VH.col(0xffffff), 3);
      this.physics.addBox(minX, -0.5, minZ, maxX, KERB, maxZ, 'kerb');

      if (block.kind === 'plaza') VH.Landmarks.buildPlaza(this, block);
      else if (block.kind === 'park') VH.Landmarks.buildPark(this, block);
      else if (block.kind === 'tower') VH.Landmarks.buildTowerBlock(this, block);
      else if (block.kind === 'construction') VH.Construction.build(this, block);
      else {
        if (block.alley) this._buildAlley(ctx, block);
        for (const lot of block.lots) {
          const lctx = this.ctxAt(lot.cx, lot.cz);
          // A corner shop (stores.js), a body shop (sprayshops.js), a gun shop (gunshops.js) or a chop shop (chopshops.js) stands on some of the car parks.
          let top;
          if (lot.store && VH.Stores) top = VH.Stores.buildLot(this, lctx, lot);
          else if (lot.spray && VH.SprayShops) top = VH.SprayShops.buildLot(this, lctx, lot);
          else if (lot.gun && VH.GunShops) top = VH.GunShops.buildLot(this, lctx, lot);
          else if (lot.chop && VH.ChopShops) top = VH.ChopShops.buildLot(this, lctx, lot);
          else top = VH.Buildings.buildLot(lctx, lot);
          lot.top = top || 0;
          if (top > 0) this.stats.buildings++;
          this.stats.tallest = Math.max(this.stats.tallest, top || 0);
        }
        this.stats.lots += block.lots.length;
      }
      this._streetFurniture(block);
    }

    /**
     * 3.0: a block of the new districts: the kerbed pavement slab, then its
     * lots (the generic fill), a park, or a reserved landmark plot.
     */
    _buildBlock3(block) {
      // 4.0: fields, farms and greens in the fill districts (fill4.js).
      if (block.v4 && VH.Fill4 && VH.Fill4.block(this, block)) return;
      const ctx = this.ctxAt(block.cx, block.cz);
      const { minX, maxX, minZ, maxZ } = block;
      ctx.concrete.box(minX, 0, minZ, maxX, KERB, maxZ, VH.col(0xcfcac0), { skip: { top: true } });
      ctx.sidewalk.topRect(minX, minZ, maxX, maxZ, KERB, VH.col(0xffffff), 3);
      this.physics.addBox(minX, -0.5, minZ, maxX, KERB, maxZ, 'kerb');
      if (block.kind === 'plot') {
        if (!(VH.Districts && VH.Districts.owner(block.plot))) this._plotPlaceholder(block);
        return; // the builder lights and plants its own frontage
      }
      if (block.kind === 'park') {
        const ix0 = minX + 4, ix1 = maxX - 4, iz0 = minZ + 4, iz1 = maxZ - 4;
        ctx.grassTop.topRect(ix0, iz0, ix1, iz1, KERB, VH.col(0xffffff), 6);
        this.addLawn(ix0, iz0, ix1, iz1);
        const rng = new VH.RNG(block.id + 'park');
        for (let i = 0; i < 14; i++) {
          this.addProp(rng.chance(0.5) ? 'tree' : 'treeB', rng.range(ix0 + 4, ix1 - 4), KERB, rng.range(iz0 + 4, iz1 - 4), rng.range(0, 6.28), rng.range(0.9, 1.3));
        }
        for (let i = 0; i < 6; i++) this.addProp('bench', rng.range(ix0 + 6, ix1 - 6), KERB, rng.range(iz0 + 6, iz1 - 6), rng.range(0, 6.28), 1);
      } else {
        if (block.alley) this._buildAlley(ctx, block);
        for (const lot of block.lots) {
          const lctx = this.ctxAt(lot.cx, lot.cz);
          // A Torque Monkeys tuning shop stands on two of the car parks (tuneshops.js).
          const top = lot.tune && VH.TuneShops ? VH.TuneShops.buildLot(this, lctx, lot) : VH.Buildings.buildLot(lctx, lot);
          lot.top = top || 0;
          if (top > 0) this.stats.buildings++;
          this.stats.tallest = Math.max(this.stats.tallest, top || 0);
        }
        this.stats.lots += block.lots.length;
      }
      this._streetFurniture(block);
    }

    /** A reserved landmark plot nobody has built yet: a lawn (sand on the beach) and a name board. */
    _plotPlaceholder(block) {
      const ctx = this.ctxAt(block.cx, block.cz);
      const ix0 = block.minX + 4, ix1 = block.maxX - 4, iz0 = block.minZ + 4, iz1 = block.maxZ - 4;
      if (block.plot === 'sandpiper_beach') ctx.plazaTop.topRect(ix0, iz0, ix1, iz1, KERB, VH.col(0xf0dca8), 6);
      else {
        ctx.grassTop.topRect(ix0, iz0, ix1, iz1, KERB, VH.col(0xffffff), 6);
        this.addLawn(ix0, iz0, ix1, iz1);
      }
      const lm = (VH.Data.landmarks3 || []).find((l) => l.plot === block.plot);
      if (lm && VH.Landmarks.sign) {
        VH.Landmarks.sign(this, { x: block.cx, y: KERB + 2.2, z: block.minZ + 6, yaw: Math.PI, w: 7, h: 1.4, lines: [lm.name.toUpperCase(), 'Coming soon'], style: 'info', posts: true });
      }
    }

    _buildAlley(ctx, block) {
      const a = block.alley;
      ctx.asphaltTop.topRect(a.minX, a.minZ, a.maxX, a.maxZ, KERB, VH.col(0xbdbdbd), 6);
      const rng = new VH.RNG(block.id + 'alley');
      const n = rng.int(2, 4);
      for (let i = 0; i < n; i++) {
        if (a.axis === 'x') {
          const x = rng.range(a.minX + 8, a.maxX - 8);
          const side = rng.chance(0.5) ? a.minZ + 0.9 : a.maxZ - 0.9;
          this.addProp('dumpster', x, KERB, side, 0, 1);
        } else {
          const z = rng.range(a.minZ + 8, a.maxZ - 8);
          const side = rng.chance(0.5) ? a.minX + 0.9 : a.maxX - 0.9;
          this.addProp('dumpster', side, KERB, z, Math.PI / 2, 1);
        }
      }
    }

    /** Street lights, trees, hydrants, benches and bins along a block's pavements. */
    _streetFurniture(block) {
      const rng = new VH.RNG(block.id + 'furniture');
      const d = block.district.id;
      const alley = block.alley;
      const inAlley = (x, z) => alley && x > alley.minX - 3 && x < alley.maxX + 3 && z > alley.minZ - 3 && z < alley.maxZ + 3;
      const edges = [
        { side: 'n', a0: block.minX, a1: block.maxX, fixed: block.minZ, inward: 1, yaw: Math.PI, alongX: true },
        { side: 's', a0: block.minX, a1: block.maxX, fixed: block.maxZ, inward: -1, yaw: 0, alongX: true },
        { side: 'w', a0: block.minZ, a1: block.maxZ, fixed: block.minX, inward: 1, yaw: -Math.PI / 2, alongX: false },
        { side: 'e', a0: block.minZ, a1: block.maxZ, fixed: block.maxX, inward: -1, yaw: Math.PI / 2, alongX: false },
      ];
      const T = block.v3 ? block.district.trees || {} : {}; // 3.0 districts name their own street trees
      const treeType = T.type || (d === 'palmcrescent' ? 'palm' : d === 'oldmarket' ? 'tree' : d === 'harborpoint' ? 'palmTall' : 'palm');
      const treeSpacing = T.spacing || (d === 'palmcrescent' ? 18 : 30);
      const treeChance = T.chance || (d === 'oldmarket' ? 0.45 : d === 'downtown' ? 0.75 : 0.9);
      const noTrees = block.kind === 'plaza' || block.kind === 'tower' || block.kind === 'construction';
      edges.forEach((e, ei) => {
        const pos = (along, inset) => (e.alongX ? [along, e.fixed + e.inward * inset] : [e.fixed + e.inward * inset, along]);
        const start = e.a0 + 8 + (ei % 2) * 15;
        for (let p = start; p < e.a1 - 7; p += 30) {
          const [x, z] = pos(p, 0.7);
          if (inAlley(x, z)) continue;
          this.addProp('streetlight', x, KERB, z, e.yaw, 1);
        }
        if (!noTrees) {
          for (let p = e.a0 + 8 + treeSpacing / 2 + (ei % 2) * 7; p < e.a1 - 7; p += treeSpacing) {
            if (!rng.chance(treeChance)) continue;
            const [x, z] = pos(p, 1.4);
            if (inAlley(x, z)) continue;
            this.addProp(treeType === 'tree' && rng.chance(0.5) ? 'treeB' : treeType, x, KERB, z, rng.range(0, 6.28), rng.range(0.8, 1.1));
          }
        }
        if (rng.chance(0.6)) {
          const [x, z] = pos(rng.range(e.a0 + 10, e.a1 - 10), 0.5);
          if (!inAlley(x, z)) this.addProp('hydrant', x, KERB, z, e.yaw, 1);
        }
        if (rng.chance(0.4)) {
          const p = rng.range(e.a0 + 12, e.a1 - 12);
          const [x, z] = pos(p, 2.9);
          if (!inAlley(x, z)) {
            this.addProp('bench', x, KERB, z, e.yaw, 1);
            const [bx, bz] = pos(p + 1.8, 2.9);
            this.addProp('bin', bx, KERB, bz, 0, 1);
          }
        }
      });
    }

    // ----------------------------------------------------- world edges
    _buildBoundary(layout) {
      const b = Object.assign({}, layout.config.bounds, { maxX: layout.config.seawallX }); // the bay is the east edge
      const hedgeH = 2.6;
      const t = 1.6;
      const green = VH.col(0x355f2c);
      const segs = [
        { minX: b.minX - t, maxX: b.minX, minZ: b.minZ, maxZ: b.maxZ },
        { minX: b.minX, maxX: b.maxX, minZ: b.minZ - t, maxZ: b.minZ },
        { minX: b.minX, maxX: b.maxX, minZ: b.maxZ, maxZ: b.maxZ + t },
      ];
      for (const s of segs) {
        // Chunk-sized pieces of hedge.
        const alongX = s.maxX - s.minX > s.maxZ - s.minZ;
        const a0 = alongX ? s.minX : s.minZ;
        const a1 = alongX ? s.maxX : s.maxZ;
        for (let p = a0; p < a1; p += 48) {
          const q = Math.min(a1, p + 48);
          const r = alongX ? [p, s.minZ, q, s.maxZ] : [s.minX, p, s.maxX, q];
          const ctx = this.ctxAt((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
          ctx.hedge.box(r[0], 0, r[1], r[2], hedgeH, r[3], VH.colMul(green, 0.9 + VH.math.hash2(p, 1) * 0.2));
        }
        // An invisible wall well above the hedge so it can't be climbed.
        this.physics.addBox(s.minX, -2, s.minZ, s.maxX, 40, s.maxZ, 'boundary', VH.COLLIDE.SOLID | VH.COLLIDE.SHOTS);
      }
    }

    /**
     * Is (x, z) on a carriageway (widened by `margin`)? `skipAxis` leaves out
     * roads running that way: a lamp at the kerb of an x-running road only
     * cares about the cross streets it might stand in.
     */
    onRoad(x, z, margin, skipAxis, cityOnly) {
      const m = margin || 0;
      // cityOnly 'v3': the roads as they were before 4.0 (old ends, no 4.0 roads).
      const pre4 = cityOnly === 'v3';
      if (pre4) cityOnly = null;
      for (const r of this.layout.roads) {
        if (skipAxis && r.axis === skipAxis) continue;
        // cityOnly: the roads as they were inside the old city limits.
        // cityOnly 'v2': the roads as they were before 3.0 (old ends, no new roads).
        let from = r.from;
        let to = r.to;
        if (pre4) {
          if (r.v4) continue;
          if (r.v3From !== undefined) from = r.v3From;
          if (r.v3To !== undefined) to = r.v3To;
        }
        if (cityOnly && r.isNew && cityOnly !== 'v2') continue;
        if (cityOnly && r.v3) continue;
        if (cityOnly) {
          if (r.v2From !== undefined) from = r.v2From;
          if (r.v2To !== undefined) to = r.v2To;
          if (cityOnly !== 'v2' && r.cityFrom !== undefined) from = r.cityFrom;
        }
        const along = r.axis === 'z' ? z : x;
        if (along < from - m || along > to + m) continue;
        const across = r.axis === 'z' ? x - r.coord : z - r.coord;
        if (Math.abs(across) < r.width / 2 + m) return true;
      }
      return false;
    }

    _buildOutskirtsTrees(layout) {
      const cfg = layout.config;
      const zones = Object.values(cfg.zones || {});
      const inZone = (x, z, pad) => zones.some((r) => x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad);
      // The trees of the old outskirts, exactly where they always were (the
      // same random draws, judged against the old roads), minus the ones that
      // now stand on a new road or in Northgate Heights.
      const rng = new VH.RNG('outskirts-trees');
      const b = cfg.cityBounds || cfg.bounds;
      const edge = cfg.lines[cfg.lines.length - 1] + 12;
      let placed = 0;
      for (let i = 0; i < 900 && placed < 260; i++) {
        const x = rng.range(b.minX + 4, b.maxX - 4);
        const z = rng.range(b.minZ + 4, b.maxZ - 4);
        if (Math.abs(x) < edge && Math.abs(z) < edge) continue;
        if (x > 380) continue;
        // Keep clear of the roads leading out of town, and of every other road.
        if (Math.abs(x) < 20 || Math.abs(z) < 16) continue;
        if (this.onRoad(x, z, 3, null, true)) continue;
        const type = rng.chance(0.7) ? (rng.chance(0.5) ? 'tree' : 'treeB') : 'palm';
        const yaw = rng.range(0, 6.28);
        const scale = rng.range(0.8, 1.35);
        placed++;
        if (inZone(x, z, 6) || this.onRoad(x, z, 3) || this._inNewLand(x, z, 3)) continue;
        this.addProp(type, x, 0, z, yaw, scale);
      }
      // The new land: north to the airport, west to the fort. (Drawn in the
      // world as it was before 3.0, against the roads as they were, so the
      // same trees come out; those now on a new road or block are left out.)
      const all = cfg.v2Bounds || cfg.bounds;
      const rng2 = new VH.RNG('outskirts-trees-2');
      let more = 0;
      for (let i = 0; i < 4000 && more < 620; i++) {
        const x = rng2.range(all.minX + 4, all.maxX - 4);
        const z = rng2.range(all.minZ + 4, all.maxZ - 4);
        if (x > b.minX - 6 && x < b.maxX + 6 && z > b.minZ - 6 && z < b.maxZ + 6) continue;
        if (x > 380 || inZone(x, z, 14) || this.onRoad(x, z, 5, null, 'v2')) continue;
        const type = rng2.chance(0.75) ? (rng2.chance(0.5) ? 'tree' : 'treeB') : 'palm';
        const yaw = rng2.range(0, 6.28);
        const scale = rng2.range(0.8, 1.4);
        more++;
        if (this.onRoad(x, z, 5) || this._inNewLand(x, z, 6)) continue;
        this.addProp(type, x, 0, z, yaw, scale);
      }
      // 3.0: the countryside round the new districts.
      const rng3 = new VH.RNG('outskirts-trees-3');
      const v2 = cfg.v2Bounds;
      let more3 = 0;
      for (let i = 0; i < 6000 && more3 < 700; i++) {
        const x = rng3.range(all.minX + 4, cfg.seawallX - 40);
        const z = rng3.range(cfg.bounds.minZ + 4, cfg.bounds.maxZ - 4);
        if (v2 && x > v2.minX && x < v2.maxX && z > v2.minZ && z < v2.maxZ) continue; // the old land has its trees
        // (Judged against the world as it was before 4.0, so the same trees come out.)
        if (inZone(x, z, 14) || this.onRoad(x, z, 6, null, 'v3') || this._inNewLand(x, z, 8, true)) continue;
        const type = rng3.chance(0.7) ? (rng3.chance(0.5) ? 'tree' : 'treeB') : 'palm';
        const yaw = rng3.range(0, 6.28);
        const scale = rng3.range(0.8, 1.4);
        more3++;
        if (this.onRoad(x, z, 6) || this._inNewLand(x, z, 8)) continue; // 4.0: now under a new road or block
        this.addProp(type, x, 0, z, yaw, scale);
      }
    }

    /** 3.0: is (x, z) on (or within `pad` of) a new block, or a reserved plot? */
    _inNewLand(x, z, pad, pre4) {
      const p = pad || 0;
      for (const b of this.layout.blocks3 || []) {
        if (pre4 && b.v4) continue; // the land as it was before 4.0
        if (x > b.minX - p && x < b.maxX + p && z > b.minZ - p && z < b.maxZ + p) return true;
      }
      return false;
    }

    /** 3.0: is (x, z) on the pavement slab of a new block? */
    _onSlab3(x, z) {
      return this._inNewLand(x, z, 0);
    }

    // ------------------------------------------------------ signs, water
    _buildSigns() {
      this.signMaterials = [];
      for (const spec of this.signs || []) {
        const ctx = this.ctxAt(spec.x, spec.z);
        const tex = VH.Signs.paint(spec, this.materials._anisotropy || 4);
        const mat = new THREE.MeshStandardMaterial({
          map: tex, emissiveMap: tex, emissive: new THREE.Color(0, 0, 0), roughness: 0.55, metalness: 0,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
        });
        mat.userData.neon = spec.style === 'neon' || spec.style === 'brand' || spec.style === 'road';
        this.signMaterials.push(mat);
        const fx = Math.sin(spec.yaw);
        const fz = Math.cos(spec.yaw);
        const depth = 0.1;
        if (spec.flat) {
          // Painted on the ground (a helipad, a bay number).
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), mat);
          mesh.rotation.set(-Math.PI / 2, 0, spec.yaw || 0);
          mesh.position.set(spec.x, spec.y, spec.z);
          mesh.receiveShadow = true;
          mesh.matrixAutoUpdate = false;
          mesh.updateMatrix();
          ctx.chunk.group.add(mesh);
          this._farSign(ctx.chunk, mesh, spec);
          continue;
        }
        const faces = (spec.twoSided || spec.posts) && !spec.oneSided ? [1, -1] : [1];
        for (const side of faces) {
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), mat);
          const off = side > 0 ? depth / 2 + 0.002 : -(depth / 2 + 0.002);
          mesh.position.set(spec.x + fx * off, spec.y, spec.z + fz * off);
          mesh.rotation.y = spec.yaw + (side > 0 ? 0 : Math.PI);
          mesh.receiveShadow = true;
          mesh.name = 'sign ' + spec.lines[0];
          mesh.matrixAutoUpdate = false;
          mesh.updateMatrix();
          ctx.chunk.group.add(mesh);
          this._farSign(ctx.chunk, mesh, spec);
        }
        // Backing board, and posts for free-standing signs.
        const frame = VH.col(spec.frame || 0x2b2f35);
        ctx.prop.orientedBox(spec.x, spec.z, spec.w / 2 + 0.06, depth / 2, spec.yaw, spec.y - spec.h / 2 - 0.06, spec.y + spec.h / 2 + 0.06, frame);
        // A board low enough to walk into is solid (Jay is 1.8 m tall; a little margin).
        const boardLow = spec.y - spec.h / 2 - 0.06;
        if (boardLow < 2.1) this.physics.addOrientedBox(spec.x, spec.z, spec.w / 2 + 0.06, 0.1, spec.yaw, boardLow, spec.y + spec.h / 2 + 0.06, 'sign', VH.COLLIDE.SOLID | VH.COLLIDE.SHOTS);
        if (spec.posts) {
          const bottom = 0;
          for (const s of [-1, 1]) {
            const px = spec.x + Math.cos(spec.yaw) * s * spec.w * 0.38;
            const pz = spec.z - Math.sin(spec.yaw) * s * spec.w * 0.38;
            ctx.prop.orientedBox(px, pz, 0.09, 0.09, spec.yaw, bottom, spec.y - spec.h / 2, frame);
            this.physics.addOrientedBox(px, pz, 0.12, 0.12, spec.yaw, -0.2, spec.y - spec.h / 2, 'sign', VH.COLLIDE.SOLID | VH.COLLIDE.SHOTS);
          }
        }
      }
    }

    /**
     * Something small standing on its own in the scene (obj at its world position, a mesh or a group) isn't
     * drawn beyond `far` metres: out there its meshes leave the camera's layer, so its owner's `visible`
     * stays the owner's. A size gives the sign rule (SIGN_PX times it, never under MINOR_FAR).
     */
    farDraw(obj, far, size) {
      if (size) far = Math.max(MINOR_FAR, SIGN_PX * size);
      this._far.push({ obj, far2: far * far, near: true });
    }

    /** A sign's painted face is drawn out to SIGN_PX times its size (its smaller side; see update()). */
    _farSign(chunk, mesh, spec) {
      const far = Math.max(MINOR_FAR, SIGN_PX * Math.min(spec.w, spec.h));
      mesh.userData.far2 = far * far;
      (chunk.signs || (chunk.signs = [])).push(mesh);
    }

    _buildFountains() {
      for (const f of this.fountains || []) {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(f.r, 32), this.materials.fountainWater);
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(f.x, f.y, f.z);
        disc.name = 'fountain water';
        this.chunkAt(f.x, f.z).group.add(disc);
      }
    }

    // ------------------------------------------------------------ queries
    districtAt(x, z) {
      return VH.CityGen.districtAt(x, z);
    }

    roadNameAt(x, z) {
      return VH.CityGen.roadNameAt(this.layout, x, z);
    }

    /** The named place at a point, if any (e.g. "Civic Plaza"). */
    placeAt(x, z) {
      for (const block of this.layout.blocks) {
        if (block.landmark && x >= block.minX && x <= block.maxX && z >= block.minZ && z <= block.maxZ) return block.landmark.name;
      }
      const pier = this.layout.waterfront.pier;
      if (x >= pier.x0 && x <= pier.x1 && z >= pier.z0 - 2 && z <= pier.z1 + 2) return 'Oceanview Pier';
      const bw = this.layout.waterfront.boardwalk;
      if (x >= bw.minX && x <= bw.maxX && z >= bw.minZ && z <= bw.maxZ) return 'The Boardwalk';
      // 3.0: the bridges and the new districts' landmark plots.
      const br = VH.Island && VH.Island.bridgeAt(x, z);
      if (br) return br.name;
      for (const block of this.layout.blocks3 || []) {
        if (block.plot && x >= block.minX && x <= block.maxX && z >= block.minZ && z <= block.maxZ) {
          const lm = (VH.Data.landmarks3 || []).find((l) => l.plot === block.plot);
          if (lm) return lm.name;
        }
      }
      return null;
    }

    // ------------------------------------------------------------ update
    /**
     * Is a whole chunk out of sight? From outside an occluder: every corner of the chunk's box is behind
     * it (the box and the building are convex, so then all of it is). From inside: the chunk lies wholly
     * on the closed side of the face with the doorways. A chunk near enough for its shadows to fall in
     * the shadow map round the camera is always drawn.
     */
    _hidden(c, cam) {
      if (c.top === undefined) {
        const b = new THREE.Box3().setFromObject(c.group);
        c.top = b.isEmpty() ? 0 : b.max.y;
      }
      const h = CHUNK / 2, x0 = c.center.x - h, x1 = c.center.x + h, z0 = c.center.z - h, z1 = c.center.z + h, y1 = c.top;
      const env = VH.game && VH.game.environment;
      if (env && env.lightDir) {
        const up = Math.max(0.1, env.lightDir.y), reach = (y1 * Math.sqrt(1 - Math.min(1, up * up))) / up + (env.shadowExtent || 0) + 10;
        const dx = Math.max(0, x0 - cam.x, cam.x - x1), dz = Math.max(0, z0 - cam.z, cam.z - z1);
        if (dx * dx + dz * dz < reach * reach) return false;
      }
      for (const o of this.occluders) {
        if (cam.x > o.x0 && cam.x < o.x1 && cam.y > o.y0 && cam.y < o.y1 && cam.z > o.z0 && cam.z < o.z1) {
          if ((o.open === 'x1' && x1 <= o.x1) || (o.open === 'x0' && x0 >= o.x0) || (o.open === 'z1' && z1 <= o.z1) || (o.open === 'z0' && z0 >= o.z0)) return true;
          continue;
        }
        if (x0 < o.x1 && x1 > o.x0 && z0 < o.z1 && z1 > o.z0) continue; // the chunk holds the building
        let all = true;
        for (let k = 0; k < 8 && all; k++) all = segmentHitsBox(cam, k & 1 ? x1 : x0, k & 2 ? y1 : 0, k & 4 ? z1 : z0, o);
        if (all) return true;
      }
      return false;
    }

    update(dt, camPos) {
      this.props.update(dt, camPos);
      // 3.0: the world is three times the size. Chunks wholly beyond the fog
      // (98% fogged at 2.0 / density: under 2% of them shows) aren't drawn; the haze already hid them.
      this._cullT = (this._cullT || 0) - dt;
      if (this._cullT <= 0 && camPos) {
        this._cullT = 0.2;
        const fog = this.scene.fog;
        const far = fog && fog.density ? 2.0 / fog.density : Infinity;
        const h = CHUNK / 2;
        // Fewer pixels (Low, Medium, Auto quality): the detail goes nearer, at the same size on screen.
        const R = VH.game && VH.game.renderer;
        const ds = R && R.detailScale ? R.detailScale() : 1;
        const detailFar = DETAIL_FAR * ds, minorFar = MINOR_FAR * ds;
        for (const c of this.chunks.values()) {
          const dx = Math.max(0, Math.abs(camPos.x - c.center.x) - h);
          const dz = Math.max(0, Math.abs(camPos.z - c.center.z) - h);
          c.fogged = dx * dx + dz * dz >= far * far;
          if (c.fogged) c.group.visible = false;
          if (c.detail || c.distant) {
            const near = !c.fogged && dx * dx + dz * dz < detailFar * detailFar;
            if (c.detail && c.detail[0].visible !== near) for (const m of c.detail) m.visible = near;
            const far = !c.fogged && !near;
            if (c.distant && c.distant[0].visible !== far) for (const m of c.distant) m.visible = far;
          }
          if (c.minor) {
            // Each piece by its own nearest edge (a split surface: the rooms of a big chunk go piece by piece).
            for (const m of c.minor) {
              let near = !c.fogged;
              if (near) {
                const bb = m.geometry.boundingBox;
                const ex = Math.max(0, bb.min.x - camPos.x, camPos.x - bb.max.x), ez = Math.max(0, bb.min.z - camPos.z, camPos.z - bb.max.z);
                near = ex * ex + ez * ez < minorFar * minorFar;
              }
              if (m.visible !== near) m.visible = near;
            }
          }
          if (c.signs && !c.fogged) {
            for (const m of c.signs) {
              const sx = m.position.x - camPos.x, sz = m.position.z - camPos.z;
              m.visible = sx * sx + sz * sz < m.userData.far2;
            }
          }
        }
        for (const f of this._far) {
          const P = f.obj.position, fx = P.x - camPos.x, fz = P.z - camPos.z;
          const near = fx * fx + fz * fz < f.far2;
          if (near === f.near) continue;
          f.near = near;
          f.obj.traverse((m) => m.layers.set(near ? 0 : 31));
        }
      }
      // (_cullView applies the fog, the view and the big closed buildings as each picture is drawn.)

      // Traffic signals cycle (Phase 5 traffic obeys this state).
      const PHASES = [
        { ns: 'green', ew: 'red', t: 14 },
        { ns: 'amber', ew: 'red', t: 3 },
        { ns: 'red', ew: 'red', t: 1.5 },
        { ns: 'red', ew: 'green', t: 14 },
        { ns: 'red', ew: 'amber', t: 3 },
        { ns: 'red', ew: 'red', t: 1.5 },
      ];
      this._signalTimer += dt;
      const cur = PHASES[this._signalPhase];
      if (this._signalTimer >= cur.t) {
        this._signalTimer = 0;
        this._signalPhase = (this._signalPhase + 1) % PHASES.length;
        const next = PHASES[this._signalPhase];
        this.signalState = { ns: next.ns, ew: next.ew };
        this.props.setSignalState(this.signalState);
      }

      // Aircraft warning lights blink.
      this._beaconTime += dt;
      const on = (this._beaconTime % 1.6) < 0.5;
      this.materials.beacon.color.setRGB(on ? 4 : 0.3, on ? 0.12 : 0.01, on ? 0.08 : 0.01);
    }

    /** Street lamps brighten as night falls. */
    setNightFactor(glow) {
      // (Called every frame while the clock runs: the ~700 sign materials only change when the glow does.)
      if (this._glow !== undefined && Math.abs(glow - this._glow) < 0.002 && this._signN === (this.signMaterials || []).length) return;
      this._glow = glow;
      this._signN = (this.signMaterials || []).length;
      const g = 0.35 + glow * 5;
      this.materials.lampGlow.color.setRGB(1.0 * g, 0.86 * g, 0.62 * g);
      for (const m of this.signMaterials || []) {
        const e = m.userData.neon ? 0.55 + glow * 1.6 : glow * 0.7;
        m.emissive.setRGB(e, e, e);
      }
    }
  }

  World.CHUNK = CHUNK;
  World.KERB = KERB;
  World.subtractRect = subtractRect;
  VH.World = World;
})();
