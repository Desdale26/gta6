/*
 * outbreak-arena.js — the quarantine zone Outbreak is played in (VH.OutbreakArena, made by outbreak.js).
 *
 * Four Old Market streets round one block (Market Street z −96, Tanner Row z −192, Kiln Avenue
 * x −288, Lamplight Avenue x −192: the avenues and streets of citygen.js), cut into four sectors by
 * roller gates halfway along each side:
 *
 *        I_NW ──── G_N ──── I_NE            sector A  Market Cross (the start): x −288 south half + z −96 west half
 *         │  B        D       │             sector B  Tanner Row: x −288 north half + z −192 west half
 *        G_W               G_E              sector C  Lamplight Corner: z −96 east half + x −192 south half
 *         │  A        C       │             sector D  Clocktower Cross: z −192 east half + x −192 north half
 *        I_SW ──── G_S ──── I_SE
 *
 * Everything here exists only in the mode: the geometry is built the first time the Arcade screen
 * opens (shaders compiled then, so nothing hitches in play) and is only in the scene while a game is
 * on; its colliders are added once and switched off (flags 0) outside it, the way terminal.js and
 * carnival.js switch theirs. Chain-link fences close the street ends and every alley and open lot
 * along the four streets (found by scanning the city's own colliders, so the fence fits whatever is
 * there); the Hungry come in through barricaded gaps (planks they tear off and Jay nails back) and
 * over the fences at the street ends. Wall-buys, the armour locker, the first-aid cabinet and the
 * airdrop crate are interactables ('ob_*' kinds, handled by outbreak.js).
 *
 * Navigation: the ring of eight half-streets (pieces) joined at the four crossroads and the four
 * gates. A Hungry in the player's piece goes straight for him; otherwise it heads for the next node
 * round the ring the short way, through open gates only.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp } = VH.math;

  const H = 11; // road centre to the building line (7 m of road, 4 m of pavement)
  const XW = -288;
  const XE = -192;
  const ZN = -192;
  const ZS = -96;
  const XM = (XW + XE) / 2; // −240: the gates on the streets
  const ZM = (ZN + ZS) / 2; // −144: the gates on the avenues
  const FENCE_H = 3.3;
  const PLANKS = 6;
  const WIN_W = 2.4; // a barricaded gap
  const F = () => VH.COLLIDE;

  // The ring: node k joins piece k−1 and piece k. Gate nodes are 1, 3, 5, 7.
  const NODES = [
    { x: XW, z: ZS, name: 'Market Cross' },
    { x: XW, z: ZM, gate: 0 },
    { x: XW, z: ZN, name: 'Tanner Row' },
    { x: XM, z: ZN, gate: 1 },
    { x: XE, z: ZN, name: 'Clocktower Cross' },
    { x: XE, z: ZM, gate: 2 },
    { x: XE, z: ZS, name: 'Lamplight Corner' },
    { x: XM, z: ZS, gate: 3 },
  ];
  // Piece k runs from node k to node k+1: its rectangle and its sector (1..4).
  const PIECES = [
    { x0: XW - H, x1: XW + H, z0: ZM, z1: ZS + H, zone: 1 },
    { x0: XW - H, x1: XW + H, z0: ZN - H, z1: ZM, zone: 2 },
    { x0: XW - H, x1: XM, z0: ZN - H, z1: ZN + H, zone: 2 },
    { x0: XM, x1: XE + H, z0: ZN - H, z1: ZN + H, zone: 4 },
    { x0: XE - H, x1: XE + H, z0: ZN - H, z1: ZM, zone: 4 },
    { x0: XE - H, x1: XE + H, z0: ZM, z1: ZS + H, zone: 3 },
    { x0: XM, x1: XE + H, z0: ZS - H, z1: ZS + H, zone: 3 },
    { x0: XW - H, x1: XM, z0: ZS - H, z1: ZS + H, zone: 1 },
  ];
  // The gates: which node, across which axis, the sectors either side and the price. (Each face of a gate's sign,
  // its prompt and its blip name the sector on the far side of it: gateFar.)
  const GATES = [
    { node: 1, across: 'x', zones: [1, 2], price: 750 },
    { node: 3, across: 'z', zones: [2, 4], price: 1250 },
    { node: 5, across: 'x', zones: [4, 3], price: 1250 },
    { node: 7, across: 'z', zones: [1, 3], price: 750 },
  ];
  const ZONE_NAMES = ['', 'Market Cross', 'Tanner Row', 'Lamplight Corner', 'Clocktower Cross'];
  const CRATE_LABEL = 'Airdrop crate (950 pts)'; // (the price: outbreak.js _useCrate)
  const ZONE_LETTERS = ['', 'A', 'B', 'C', 'D'];
  // The street ends: where the fence crosses the road (x or z line), its span, the inward normal, the sector.
  const ENDS = [
    { x: XW - H, z: ZS, nx: 1, nz: 0, zone: 1 },
    { x: XW, z: ZS + H, nx: 0, nz: -1, zone: 1 },
    { x: XW - H, z: ZN, nx: 1, nz: 0, zone: 2 },
    { x: XW, z: ZN - H, nx: 0, nz: 1, zone: 2 },
    { x: XE + H, z: ZN, nx: -1, nz: 0, zone: 4 },
    { x: XE, z: ZN - H, nx: 0, nz: 1, zone: 4 },
    { x: XE + H, z: ZS, nx: -1, nz: 0, zone: 3 },
    { x: XE, z: ZS + H, nx: 0, nz: -1, zone: 3 },
  ];
  // The building line along each street between the crossroads: fixed axis value, range, outward sign.
  const SIDES = [
    { axis: 'z', at: XW - H, out: -1, t0: ZN + H, t1: ZS - H },
    { axis: 'z', at: XW + H, out: 1, t0: ZN + H, t1: ZS - H },
    { axis: 'z', at: XE - H, out: -1, t0: ZN + H, t1: ZS - H },
    { axis: 'z', at: XE + H, out: 1, t0: ZN + H, t1: ZS - H },
    { axis: 'x', at: ZN - H, out: -1, t0: XW + H, t1: XE - H },
    { axis: 'x', at: ZN + H, out: 1, t0: XW + H, t1: XE - H },
    { axis: 'x', at: ZS - H, out: -1, t0: XW + H, t1: XE - H },
    { axis: 'x', at: ZS + H, out: 1, t0: XW + H, t1: XE - H },
  ];
  // What hangs on the walls: per sector, the stations and roughly where (side index, along).
  const STATIONS = [
    { zone: 1, side: 0, t: -140, kind: 'weapon', id: 'pistol', price: 400 },
    { zone: 1, side: 1, t: -128, kind: 'weapon', id: 'smg', price: 1000 },
    { zone: 1, side: 6, t: -268, kind: 'weapon', id: 'sawnoff', price: 900 },
    { zone: 1, side: 0, t: -120, kind: 'throw', id: 'grenade', price: 400, n: 3 },
    { zone: 1, side: 7, t: -262, kind: 'armour', price: 1500 },
    { zone: 2, side: 1, t: -165, kind: 'weapon', id: 'shotgun', price: 1500 },
    { zone: 2, side: 5, t: -262, kind: 'weapon', id: 'revolver', price: 1100 },
    { zone: 2, side: 0, t: -168, kind: 'medkit', price: 500 },
    { zone: 3, side: 7, t: -215, kind: 'weapon', id: 'rifle', price: 2200 },
    { zone: 3, side: 2, t: -122, kind: 'weapon', id: 'pdw', price: 1700 },
    { zone: 3, side: 6, t: -212, kind: 'throw', id: 'molotov', price: 500, n: 3 },
    { zone: 4, side: 5, t: -218, kind: 'weapon', id: 'lmg', price: 3500 },
    { zone: 4, side: 2, t: -166, kind: 'weapon', id: 'autoshotgun', price: 3000 },
    { zone: 4, side: 3, t: -170, kind: 'armour', price: 1500 },
    { zone: 3, side: 3, t: -118, kind: 'medkit', price: 500 },
  ];
  // Where the airdrop crate can come down (one per sector), on the pavement corners.
  const CRATE_SPOTS = [
    { x: XW + 8.6, z: ZS - 46, yaw: Math.PI / 2, zone: 1 },
    { x: XW - 8.6, z: ZN + 22, yaw: -Math.PI / 2, zone: 2 },
    { x: XE - 22, z: ZS + 8.6, yaw: Math.PI, zone: 3 },
    { x: XE + 8.6, z: ZN + 26, yaw: -Math.PI / 2, zone: 4 },
  ];
  // Burning drums and cover (jersey barriers and sandbags) inside the zone.
  const DRUMS = [[XW + 8.5, ZS - 8.5], [XW - 8.5, ZN + 8.5], [XE - 8.5, ZN - 8.5], [XE + 8.5, ZS + 8.5], [XW + 5, ZM + 16], [XE - 5, ZM - 14]];
  const COVER = [
    // [kind, x, z, yaw]
    ['jersey', XW - 2.5, ZS - 22, 0.25], ['jersey', XW + 3.5, ZS - 40, -0.2], ['sand', XW - 12 + 14, ZS + 4, Math.PI / 2],
    ['jersey', XW + 26, ZS - 2, Math.PI / 2 + 0.3], ['jersey', XW - 3, ZN + 30, 0.4], ['sand', XW + 22, ZN + 3, Math.PI / 2],
    ['jersey', XE - 26, ZS + 2.5, Math.PI / 2 - 0.2], ['jersey', XE + 2, ZS - 28, -0.3], ['jersey', XE - 22, ZN - 2, Math.PI / 2 + 0.2],
    ['sand', XE - 3, ZN + 24, 0.1], ['jersey', XE + 3, ZM - 22, 0.35],
  ];

  const pts = (n) => Math.round(n).toLocaleString('en-US') + ' PTS';

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  class OutbreakArena {
    constructor(game) {
      this.game = game;
      this.built = false;
      this.on = false;
      this.open = [false, true, false, false, false]; // sectors 1..4
      this.cols = [];
      this.entries = [];
      this.gates = [];
      this.stations = [];
      this.items = [];
      this.crate = null;
      this._t = 0;
    }

    static get ZONE_NAMES() {
      return ZONE_NAMES;
    }

    static get ZONE_LETTERS() {
      return ZONE_LETTERS;
    }

    // ------------------------------------------------------------ building
    /** Build everything (once): measure the gaps, then the meshes, colliders and interactables. */
    build() {
      if (this.built) return;
      this.built = true;
      const g = this.game;
      this.group = new THREE.Group();
      this.group.name = 'outbreak';
      this._materials();
      const kit = new VH.GeometryBuilder();
      const glow = new VH.GeometryBuilder();
      const mesh = new VH.GeometryBuilder({ uv: true });
      const signs = new VH.GeometryBuilder({ uv: true });
      this._signCells = 0;
      // 1. The gaps along the four streets, measured before any of ours exist.
      const gaps = SIDES.map((s) => this._scanSide(s));
      // 2. Fences across the street ends, a barricaded gap in each, and climbing places either side.
      for (const e of ENDS) this._streetEnd(e, kit, mesh, signs);
      // 3. Every alley and open lot fenced; one alley a side gets a barricade.
      SIDES.forEach((s, i) => this._fenceSide(s, gaps[i], kit, mesh));
      // 4. The gates.
      GATES.forEach((d, i) => this._gate(d, i));
      // 5. Wall-buys and lockers, the crate, drums and cover.
      for (const s of STATIONS) this._station(s, kit, glow, signs);
      this._crate();
      for (const [x, z] of DRUMS) this._drum(x, z, kit);
      for (const c of COVER) this._cover(c, kit);
      // The planks of every barricade: one instanced mesh.
      this._buildPlanks();
      // The power-ups' tokens (outbreak.js): a glowing diamond each, hidden until one drops (the glow material:
      // nothing new to compile).
      this.powers = {};
      for (const [kind, hex] of [['double', 0xb8f05a], ['ammo', 0xffd24a], ['planks', 0xff9a3a]]) {
        const pb = new VH.GeometryBuilder();
        pb.box(-0.2, -0.2, -0.2, 0.2, 0.2, 0.2, VH.col(hex));
        pb.box(-0.09, -0.32, -0.09, 0.09, 0.32, 0.09, VH.col(0xffffff));
        const m = new THREE.Mesh(pb.build(), this.mats.glow);
        m.name = 'outbreak:power';
        m.rotation.set(Math.PI / 4, 0, Math.PI / 4, 'YXZ');
        m.visible = false;
        this.group.add(m);
        this.powers[kind] = m;
      }
      const add = (b, mat, name) => {
        if (!b.count) return;
        const m = new THREE.Mesh(b.build(), mat);
        m.name = name;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        m.receiveShadow = true;
        this.group.add(m);
      };
      add(kit, this.mats.kit, 'outbreak:kit');
      add(glow, this.mats.glow, 'outbreak:glow');
      add(mesh, this.mats.mesh, 'outbreak:fence');
      add(signs, this.mats.signs, 'outbreak:signs');
      this.signTex.needsUpdate = true;
      for (const it of this.items) g.interaction.register(it);
      this.items = g.interaction.items.filter((it) => it.ob); // (register() copies each one)
      this.crateItem = this.items.find((it) => it.id === 'ob_crate');
      for (const c of this.cols) c.flags = 0;
      this._compile();
    }

    _materials() {
      // Chain link: a wire diamond on a clear ground, alpha-tested.
      const c = canvas(64, 64);
      const x = c.getContext('2d');
      x.strokeStyle = '#c9cdd2';
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(64, 64);
      x.moveTo(64, 0);
      x.lineTo(0, 64);
      x.stroke();
      const linkTex = new THREE.CanvasTexture(c);
      linkTex.wrapS = linkTex.wrapT = THREE.RepeatWrapping;
      linkTex.colorSpace = THREE.SRGBColorSpace;
      linkTex.anisotropy = 4;
      // Signs and price plates: one atlas, 4 columns x 16 rows of 256 x 64 cells.
      this.signCanvas = canvas(1024, 1024);
      this.signTex = new THREE.CanvasTexture(this.signCanvas);
      this.signTex.colorSpace = THREE.SRGBColorSpace;
      this.signTex.anisotropy = 4;
      this.mats = {
        kit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.25 }),
        glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
        mesh: new THREE.MeshStandardMaterial({ map: linkTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.65, color: 0xb8bcc2 }),
        signs: new THREE.MeshStandardMaterial({ map: this.signTex, emissiveMap: this.signTex, emissive: 0x5a5a5a, roughness: 0.6 }),
        wood: new THREE.MeshStandardMaterial({ color: 0xb08a5c, roughness: 0.92 }),
      };
    }

    /** Draw a sign into the next atlas cell; returns its uv rectangle [u0, v0, u1, v1]. */
    _sign(lines, style) {
      const i = this._signCells++;
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = this.signCanvas.getContext('2d');
      const X = col * 256;
      const Y = row * 64;
      const pal = {
        warn: ['#f2c230', '#111111'],
        plate: ['#16191e', '#f3efe6'],
        red: ['#b3221c', '#ffffff'],
        gate: ['#1a2a1a', '#d7f5c6'],
      }[style || 'warn'];
      x.fillStyle = pal[0];
      x.fillRect(X, Y, 256, 64);
      if (style === 'warn' || !style) {
        // Hazard stripes down the ends.
        x.fillStyle = '#111111';
        for (let k = 0; k < 4; k++) {
          x.beginPath();
          x.moveTo(X + k * 9, Y);
          x.lineTo(X + k * 9 + 5, Y);
          x.lineTo(X + k * 9 - 9, Y + 64);
          x.lineTo(X + k * 9 - 14, Y + 64);
          x.fill();
          x.beginPath();
          x.moveTo(X + 222 + k * 9, Y);
          x.lineTo(X + 227 + k * 9, Y);
          x.lineTo(X + 213 + k * 9, Y + 64);
          x.lineTo(X + 208 + k * 9, Y + 64);
          x.fill();
        }
      } else {
        x.strokeStyle = pal[1];
        x.globalAlpha = 0.5;
        x.lineWidth = 3;
        x.strokeRect(X + 4, Y + 4, 248, 56);
        x.globalAlpha = 1;
      }
      x.fillStyle = pal[1];
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      if (lines.length === 1) {
        x.font = '800 30px system-ui, Segoe UI, sans-serif';
        x.fillText(lines[0], X + 128, Y + 33, 200);
      } else {
        x.font = '800 24px system-ui, Segoe UI, sans-serif';
        x.fillText(lines[0], X + 128, Y + 22, 210);
        x.font = '600 18px system-ui, Segoe UI, sans-serif';
        x.fillText(lines[1], X + 128, Y + 47, 210);
      }
      const p = 1.5 / 1024;
      return [X / 1024 + p, 1 - (Y + 64) / 1024 + p, (X + 256) / 1024 - p, 1 - Y / 1024 - p];
    }

    /** A sign quad facing (nx, nz), centred at (x, y, z), w x h metres, both faces (the back one `uvBack`, if given). */
    _signQuad(b, uv, x, y, z, nx, nz, w, h, uvBack) {
      const rx = -nz;
      const rz = nx;
      const hw = w / 2;
      const hh = h / 2;
      const o = 0.02;
      const A = [x - rx * hw + nx * o, y - hh, z - rz * hw + nz * o];
      const B = [x + rx * hw + nx * o, y - hh, z + rz * hw + nz * o];
      const C = [x + rx * hw + nx * o, y + hh, z + rz * hw + nz * o];
      const D = [x - rx * hw + nx * o, y + hh, z - rz * hw + nz * o];
      const uvs = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
      b.quad(A, B, C, D, [nx, 0, nz], [1, 1, 1], uvs);
      const A2 = [x + rx * hw - nx * o, y - hh, z + rz * hw - nz * o];
      const B2 = [x - rx * hw - nx * o, y - hh, z - rz * hw - nz * o];
      const C2 = [x - rx * hw - nx * o, y + hh, z - rz * hw - nz * o];
      const D2 = [x + rx * hw - nx * o, y + hh, z + rz * hw - nz * o];
      const ub = uvBack || uv;
      b.quad(A2, B2, C2, D2, [-nx, 0, -nz], [1, 1, 1], uvBack ? [[ub[0], ub[1]], [ub[2], ub[1]], [ub[2], ub[3]], [ub[0], ub[3]]] : uvs);
    }

    /** A power-up's token (hidden by outbreak.js when taken). */
    powerMesh(kind) {
      return this.powers && this.powers[kind];
    }

    /** The tallest solid thing standing at body height at (x, z), the city's own (run before ours exist). */
    _tallAt(x, z) {
      let h = 0;
      this.game.physics.query(x - 0.05, z - 0.05, x + 0.05, z + 0.05, (c) => {
        if (!(c.flags & F().SOLID) || c.minY > 1.2) return;
        const dx = x - c.cx;
        const dz = z - c.cz;
        const lx = dx * c.cos - dz * c.sin;
        const lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) <= c.hx && Math.abs(lz) <= c.hz && c.maxY > h) h = c.maxY;
      });
      return h;
    }

    _scanSide(s) {
      const out = [];
      let open = null;
      const step = 0.4;
      for (let t = s.t0; t <= s.t1 + 1e-6; t += step) {
        const off = s.at + s.out * 0.6;
        const x = s.axis === 'z' ? off : t;
        const z = s.axis === 'z' ? t : off;
        const isOpen = this._tallAt(x, z) < 2.2;
        if (isOpen && open === null) open = t;
        if (!isOpen && open !== null) {
          if (t - open >= 0.6) out.push([open, t]);
          open = null;
        }
      }
      if (open !== null && s.t1 - open >= 0.6) out.push([open, s.t1]);
      return out;
    }

    /** A point on a side line at `t`, `d` metres out from the building line (negative: in towards the road). */
    _sidePoint(s, t, d) {
      const off = s.at + s.out * d;
      return s.axis === 'z' ? { x: off, z: t } : { x: t, z: off };
    }

    _addCol(minX, minY, minZ, maxX, maxY, maxZ, tag, flags) {
      const c = this.game.physics.addBox(minX, minY, minZ, maxX, maxY, maxZ, tag, flags);
      c._obFlags = flags;
      this.cols.push(c);
      return c;
    }

    /**
     * A fence panel run from (x0, z0) to (x1, z1) (axis-aligned): chain link with posts, a top rail and a
     * coil of wire, a concrete foot, and its collider (characters and the camera, not bullets).
     */
    _fenceRun(x0, z0, x1, z1, kit, mesh) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.05) return;
      const ux = (x1 - x0) / len;
      const uz = (z1 - z0) / len;
      const nx = -uz;
      const nz = ux;
      const post = VH.col(0x6f757c);
      const foot = VH.col(0x8c8a84);
      const wire = VH.col(0x9aa0a6);
      const n = Math.max(1, Math.ceil(len / 3));
      for (let i = 0; i <= n; i++) {
        const px = x0 + ux * (len * i) / n;
        const pz = z0 + uz * (len * i) / n;
        kit.box(px - 0.05, 0, pz - 0.05, px + 0.05, FENCE_H + 0.2, pz + 0.05, post);
      }
      // Foot, rails, and the wire coil along the top (a run of thin boxes, zig-zagging).
      kit.orientedBox((x0 + x1) / 2, (z0 + z1) / 2, 0.16, len / 2, Math.atan2(ux, uz), 0, 0.28, foot);
      kit.orientedBox((x0 + x1) / 2, (z0 + z1) / 2, 0.03, len / 2, Math.atan2(ux, uz), FENCE_H - 0.05, FENCE_H, post);
      kit.orientedBox((x0 + x1) / 2, (z0 + z1) / 2, 0.025, len / 2, Math.atan2(ux, uz), 1.3, 1.34, post);
      const coils = Math.max(2, Math.round(len / 0.45));
      for (let i = 0; i < coils; i++) {
        const t0 = i / coils;
        const t1 = (i + 1) / coils;
        const s = i % 2 ? 1 : -1;
        const ax = x0 + ux * len * t0 + nx * 0.14 * s;
        const az = z0 + uz * len * t0 + nz * 0.14 * s;
        const bx = x0 + ux * len * t1 - nx * 0.14 * s;
        const bz = z0 + uz * len * t1 - nz * 0.14 * s;
        const l = Math.hypot(bx - ax, bz - az);
        kit.orientedBox((ax + bx) / 2, (az + bz) / 2, 0.012, l / 2, Math.atan2(bx - ax, bz - az), FENCE_H + 0.12 + 0.1 * (i % 3), FENCE_H + 0.15 + 0.1 * (i % 3), wire);
      }
      // The link itself: a double-sided quad, uv in metres (a diamond every 0.5 m).
      const k = 2;
      mesh.quad([x0, 0.28, z0], [x1, 0.28, z1], [x1, FENCE_H, z1], [x0, FENCE_H, z0], [nx, 0, nz], [1, 1, 1],
        [[0, 0], [len * k, 0], [len * k, (FENCE_H - 0.28) * k], [0, (FENCE_H - 0.28) * k]]);
      const t = 0.12;
      // (Solid, but bullets and the camera see through the wire, as you do: no SHOTS, no CAMERA.)
      const flags = F().SOLID | F().NOFLOOR;
      this._addCol(Math.min(x0, x1) - (ux ? 0 : t), -0.5, Math.min(z0, z1) - (uz ? 0 : t), Math.max(x0, x1) + (ux ? 0 : t), FENCE_H + 0.4, Math.max(z0, z1) + (uz ? 0 : t), 'railing', flags);
    }

    /**
     * A barricaded gap at (x, z) across a fence running along (ux, uz), the arena inside along (nx, nz):
     * a timber frame, six planks (instanced) and its collider (solid, bullets pass between the planks).
     */
    _window(x, z, ux, uz, nx, nz, zone, kind, kit) {
      const frame = VH.col(0x4b3a2a);
      const hw = WIN_W / 2;
      for (const s of [-1, 1]) {
        const px = x + ux * hw * s;
        const pz = z + uz * hw * s;
        kit.box(px - 0.09, 0, pz - 0.09, px + 0.09, 2.3, pz + 0.09, frame);
      }
      kit.orientedBox(x, z, 0.09, hw + 0.09, Math.atan2(ux, uz), 2.22, 2.36, frame);
      const flags = F().SOLID | F().NOFLOOR;
      const t = 0.14;
      this._addCol(Math.min(x - ux * hw, x + ux * hw) - (ux ? 0 : t), -0.5, Math.min(z - uz * hw, z + uz * hw) - (uz ? 0 : t),
        Math.max(x - ux * hw, x + ux * hw) + (ux ? 0 : t), FENCE_H + 0.4, Math.max(z - uz * hw, z + uz * hw) + (uz ? 0 : t), 'plank', flags);
      const e = {
        id: this.entries.length, kind: 'window', x, z, ux, uz, nx, nz, zone, where: kind,
        planks: PLANKS, plankT: new Float32Array(PLANKS).fill(1), seed: Math.random(), busy: 0,
      };
      this.entries.push(e);
      // Repairing it: from inside.
      this.items.push({
        id: 'ob_bar_' + e.id, kind: 'ob_repair', ob: true, entry: e, x: x + nx * 0.25, y: 1, z: z + nz * 0.25, radius: 2.4,
        label: 'Repair the barricade', enabled: false,
      });
      return e;
    }

    /** A climbing place on a fence: the Hungry haul themselves over here. */
    _climb(x, z, nx, nz, zone) {
      this.entries.push({ id: this.entries.length, kind: 'climb', x, z, nx, nz, zone, busy: 0 });
    }

    _streetEnd(e, kit, mesh, signs) {
      // The fence runs across the road and both pavements: ±H from the road's centre line.
      const ux = e.nz !== 0 ? 1 : 0;
      const uz = e.nx !== 0 ? 1 : 0;
      const a = -H - 0.3;
      const b = H + 0.3;
      const w0 = -WIN_W / 2;
      const w1 = WIN_W / 2;
      this._fenceRun(e.x + ux * a, e.z + uz * a, e.x + ux * w0, e.z + uz * w0, kit, mesh);
      this._fenceRun(e.x + ux * w1, e.z + uz * w1, e.x + ux * b, e.z + uz * b, kit, mesh);
      this._window(e.x, e.z, ux, uz, e.nx, e.nz, e.zone, 'street', kit);
      this._climb(e.x + ux * 6.5, e.z + uz * 6.5, e.nx, e.nz, e.zone);
      this._climb(e.x - ux * 6.5, e.z - uz * 6.5, e.nx, e.nz, e.zone);
      // Concrete barriers either side of the barricade, and the signs.
      const conc = VH.col(0xa8a49a);
      for (const s of [-1, 1]) {
        const cx = e.x + ux * s * 3.4 - e.nx * 0.5;
        const cz = e.z + uz * s * 3.4 - e.nz * 0.5;
        kit.orientedBox(cx, cz, 0.3, 1.5, Math.atan2(ux, uz), 0, 0.85, conc);
      }
      if (!this._uvKeep) this._uvKeep = this._sign(['QUARANTINE', 'VHPD · KEEP OUT'], 'warn');
      for (const s of [-1, 1]) this._signQuad(signs, this._uvKeep, e.x + ux * s * 5.5 + e.nx * 0.08, 1.9, e.z + uz * s * 5.5 + e.nz * 0.08, e.nx, e.nz, 2.2, 0.55);
    }

    _fenceSide(s, gaps, kit, mesh) {
      // One barricade per side, in the widest alley-sized gap.
      let best = null;
      for (const [a, b] of gaps) {
        const w = b - a;
        if (w >= 3.2 && w <= 16 && (!best || w > best[1] - best[0])) best = [a, b];
      }
      for (const [a0, b0] of gaps) {
        const a = Math.max(s.t0 - 0.3, a0 - 0.3);
        const b = Math.min(s.t1 + 0.3, b0 + 0.3);
        const d = 0.15; // just outside the pavement
        const P = (t) => this._sidePoint(s, t, d);
        if (best && best[0] === a0) {
          const mid = (a0 + b0) / 2;
          const w0 = mid - WIN_W / 2;
          const w1 = mid + WIN_W / 2;
          const p0 = P(a);
          const p1 = P(w0);
          const p2 = P(w1);
          const p3 = P(b);
          this._fenceRun(p0.x, p0.z, p1.x, p1.z, kit, mesh);
          this._fenceRun(p2.x, p2.z, p3.x, p3.z, kit, mesh);
          const c = P(mid);
          const ux = s.axis === 'z' ? 0 : 1;
          const uz = s.axis === 'z' ? 1 : 0;
          const nx = s.axis === 'z' ? -s.out : 0;
          const nz = s.axis === 'z' ? 0 : -s.out;
          this._window(c.x, c.z, ux, uz, nx, nz, this.zoneAt(c.x + nx * 2, c.z + nz * 2), 'alley', kit);
        } else {
          const p0 = P(a);
          const p1 = P(b);
          this._fenceRun(p0.x, p0.z, p1.x, p1.z, kit, mesh);
        }
      }
    }

    _gate(d, i) {
      const n = NODES[d.node];
      const g = new THREE.Group();
      g.name = 'outbreak:gate';
      // Two tall posts on the building lines, a beam overhead, and the roller panel that lifts.
      const fixed = new VH.GeometryBuilder();
      const panel = new VH.GeometryBuilder();
      const link = new VH.GeometryBuilder({ uv: true });
      const steel = VH.col(0x3d4a3a);
      const yellow = VH.col(0xd9a520);
      const ux = d.across === 'x' ? 1 : 0;
      const uz = d.across === 'z' ? 1 : 0;
      const half = H + 0.3;
      for (const s of [-1, 1]) {
        const px = n.x + ux * half * s;
        const pz = n.z + uz * half * s;
        fixed.box(px - 0.22, 0, pz - 0.22, px + 0.22, 7.2, pz + 0.22, steel);
        fixed.box(px - 0.24, 0.9, pz - 0.24, px + 0.24, 1.3, pz + 0.24, yellow);
      }
      fixed.orientedBox(n.x, n.z, 0.3, half + 0.22, Math.atan2(ux, uz), 6.9, 7.5, steel);
      // The panel (local to the group so it can rise): frame, stripes, mesh.
      panel.orientedBox(0, 0, 0.08, half - 0.25, Math.atan2(ux, uz), 0, 0.2, steel);
      panel.orientedBox(0, 0, 0.08, half - 0.25, Math.atan2(ux, uz), FENCE_H - 0.1, FENCE_H + 0.1, yellow);
      for (let k = -3; k <= 3; k++) {
        const px = ux * k * (half / 3.6);
        const pz = uz * k * (half / 3.6);
        panel.box(px - 0.06, 0, pz - 0.06, px + 0.06, FENCE_H + 0.1, pz + 0.06, steel);
      }
      const L = 2 * (half - 0.25);
      const a = [-ux * (half - 0.25), 0.2, -uz * (half - 0.25)];
      const b = [ux * (half - 0.25), 0.2, uz * (half - 0.25)];
      link.quad(a, b, [b[0], FENCE_H - 0.1, b[2]], [a[0], FENCE_H - 0.1, a[2]], [uz, 0, ux], [1, 1, 1], [[0, 0], [L * 2, 0], [L * 2, FENCE_H * 2], [0, FENCE_H * 2]]);
      const fm = new THREE.Mesh(fixed.build(), this.mats.kit);
      fm.name = 'outbreak:gateposts';
      this.group.add(fm);
      const moving = new THREE.Group();
      moving.position.set(n.x, 0, n.z);
      moving.add(new THREE.Mesh(panel.build(), this.mats.kit), new THREE.Mesh(link.build(), this.mats.mesh));
      // Its sign, SECTOR B · TANNER ROW · 750: each face names the sector beyond the gate as seen from that face.
      const front = this.zoneAt(n.x + uz * 4, n.z + ux * 4); // (the sector on the (uz, ux) side)
      const back = front === d.zones[0] ? d.zones[1] : d.zones[0];
      const sb = new VH.GeometryBuilder({ uv: true });
      const face = (q) => this._sign(['SECTOR ' + ZONE_LETTERS[q] + ' · ' + ZONE_NAMES[q].toUpperCase(), pts(d.price)], 'gate');
      // (_signQuad's first face is the one seen from the far side of its normal: from `back` it reads `front`.)
      this._signQuad(sb, face(front), 0, 2.1, 0, uz, ux, 3.2, 0.8, face(back));
      moving.add(new THREE.Mesh(sb.build(), this.mats.signs));
      g.add(moving);
      this.group.add(g);
      const flags = F().SOLID | F().NOFLOOR; // (see-through mesh: bullets pass, like the fences)
      const t = 0.2;
      const col = this._addCol(n.x - (ux ? half : t), -0.5, n.z - (uz ? half : t), n.x + (ux ? half : t), FENCE_H + 0.4, n.z + (uz ? half : t), 'railing', flags);
      const gate = { i, def: d, node: d.node, x: n.x, z: n.z, ux, uz, front, col, panel: moving, open: false, lift: 0 };
      this.gates.push(gate);
      this.items.push({
        id: 'ob_gate_' + i, kind: 'ob_gate', ob: true, gate, x: n.x, y: 1, z: n.z, radius: 5,
        label: 'Open the gate to ' + ZONE_NAMES[back] + ' (' + d.price + ' pts)', enabled: false,
      });
    }

    _station(def, kit, glow, signs) {
      const s = SIDES[def.side];
      // Find two and a half metres of solid wall near where it was meant to go.
      let at = null;
      for (let k = 0; k < 60 && at === null; k++) {
        const t = def.t + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6;
        if (t < s.t0 + 3 || t > s.t1 - 3) continue;
        const inner = this._sidePoint(s, t, -3);
        if (this.zoneAt(inner.x, inner.z) !== def.zone) continue;
        let ok = true;
        for (let q = -1.3; q <= 1.3; q += 0.4) {
          const p = this._sidePoint(s, t + q, 0.5);
          if (this._tallAt(p.x, p.z) < 2.5) {
            ok = false;
            break;
          }
        }
        if (ok) at = t;
      }
      if (at === null) return;
      const nx = s.axis === 'z' ? -s.out : 0;
      const nz = s.axis === 'z' ? 0 : -s.out;
      const p = this._sidePoint(s, at, -0.06);
      const ux = -nz;
      const uz = nx;
      const yaw = Math.atan2(nx, nz);
      // The board, a lamp over it, the plate under it. (orientedBox: hx across the wall, hz along it at `along`.)
      const along = Math.atan2(ux, uz);
      // (The board unlit, as if its lamp lit it: it reads at night without a light of its own.)
      const board = VH.col(def.kind === 'armour' ? 0x24344c : def.kind === 'medkit' ? 0xa8a49c : 0x4e3f2c);
      glow.orientedBox(p.x + nx * 0.03, p.z + nz * 0.03, 0.05, 1.0, along, 1.05, 2.15, board);
      kit.orientedBox(p.x + nx * 0.05, p.z + nz * 0.05, 0.05, 1.04, along, 2.12, 2.19, VH.col(0x30343a));
      kit.orientedBox(p.x + nx * 0.05, p.z + nz * 0.05, 0.05, 1.04, along, 1.01, 1.08, VH.col(0x30343a));
      kit.orientedBox(p.x + nx * 0.14, p.z + nz * 0.14, 0.1, 0.6, along, 2.25, 2.33, VH.col(0x30343a));
      glow.orientedBox(p.x + nx * 0.14, p.z + nz * 0.14, 0.04, 0.55, along, 2.21, 2.25, VH.col(def.kind === 'weapon' || def.kind === 'throw' ? 0xfff1c8 : def.kind === 'armour' ? 0x9fd0ff : 0xff9a9a));
      const wd = def.id && VH.Data.weaponsById ? VH.Data.weaponsById[def.id] : null;
      const name = def.kind === 'armour' ? 'Kevlar vest' : def.kind === 'medkit' ? 'First aid' : wd ? wd.name : def.id;
      const gun = def.kind === 'weapon';
      const uv = this._sign([name.toUpperCase(), pts(def.price) + (gun ? ' · AMMO ' + Math.round(def.price / 20) * 10 : '')], 'plate');
      this._signQuad(signs, uv, p.x + nx * 0.09, 0.82, p.z + nz * 0.09, nx, nz, 1.3, 0.33);
      // What's on the board: the weapon itself, or a vest / a red cross made of boxes.
      if (def.kind === 'armour') {
        const v = VH.col(0x34404e);
        kit.orientedBox(p.x + nx * 0.14, p.z + nz * 0.14, 0.08, 0.26, along, 1.3, 1.9, v);
        kit.orientedBox(p.x + nx * 0.2, p.z + nz * 0.2, 0.03, 0.18, along, 1.55, 1.7, VH.col(0xd8d4c8));
      } else if (def.kind === 'medkit') {
        const r = VH.col(0xc8231e);
        kit.orientedBox(p.x + nx * 0.1, p.z + nz * 0.1, 0.06, 0.32, along, 1.5, 1.68, r);
        kit.orientedBox(p.x + nx * 0.1, p.z + nz * 0.1, 0.06, 0.09, along, 1.3, 1.88, r);
      } else if (VH.WeaponModels && VH.WeaponModels.pickup) {
        const m = VH.WeaponModels.pickup(def.id);
        m.position.set(p.x + nx * 0.2, 1.6, p.z + nz * 0.2);
        m.rotation.set(0, yaw + Math.PI / 2, def.kind === 'throw' ? 0 : Math.PI / 2 * 0.12);
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        m.traverse((o) => {
          if (o.isMesh) o.castShadow = false;
        });
        this.group.add(m);
      }
      const st = Object.assign({ x: p.x, z: p.z, nx, nz, name }, def);
      this.stations.push(st);
      this.items.push({
        id: 'ob_buy_' + this.stations.length, kind: 'ob_buy', ob: true, station: st, x: p.x + nx * 0.25, y: 1, z: p.z + nz * 0.25, radius: 2.2,
        label: name + ' (' + def.price + ' pts)', enabled: false,
      });
    }

    _crate() {
      const g = new THREE.Group();
      g.name = 'outbreak:crate';
      const body = new VH.GeometryBuilder();
      const olive = VH.col(0x4d5a33);
      const dark = VH.col(0x2e3520);
      body.box(-0.85, 0, -0.55, 0.85, 0.16, 0.55, VH.col(0x7b6446)); // pallet
      body.box(-0.75, 0.16, -0.45, 0.75, 0.86, 0.45, olive);
      body.box(-0.77, 0.4, -0.47, 0.77, 0.48, 0.47, dark);
      const lid = new VH.GeometryBuilder();
      lid.box(-0.78, 0, -0.9, 0.78, 0.1, 0, olive);
      lid.box(-0.6, 0.1, -0.7, 0.6, 0.12, -0.2, dark);
      const bm = new THREE.Mesh(body.build(), this.mats.kit);
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.86, 0.45);
      lidPivot.add(new THREE.Mesh(lid.build(), this.mats.kit));
      const beaconG = new VH.GeometryBuilder();
      beaconG.cylinder(0.62, 0.86, 0.34, 0.05, 0.05, 0.12, 8, VH.col(0xff3a2a), true);
      const beacon = new THREE.Mesh(beaconG.build(), this.mats.glow);
      g.add(bm, lidPivot, beacon);
      this.group.add(g);
      this.crate = { group: g, lid: lidPivot, beacon, spot: 0, state: 'shut', t: 0, show: null, pick: null, uses: 0, cols: [] };
      // A collider at every spot: only the one it stands at is switched on.
      for (const s of CRATE_SPOTS) {
        const c = this._addCol(s.x - 0.8, -0.5, s.z - 0.8, s.x + 0.8, 0.95, s.z + 0.8, 'crate', F().SOLID | F().SHOTS | F().CAMERA);
        this.crate.cols.push(c);
      }
      this.crateItem = { id: 'ob_crate', kind: 'ob_crate', ob: true, x: CRATE_SPOTS[0].x, y: 1, z: CRATE_SPOTS[0].z, radius: 2.5, label: CRATE_LABEL, enabled: false };
      this.items.push(this.crateItem);
      this.moveCrate(0);
    }

    /** The crate to one of its spots (its collider and prompt with it). */
    moveCrate(i) {
      const c = this.crate;
      const s = CRATE_SPOTS[i];
      c.spot = i;
      c.group.position.set(s.x, 0.15, s.z);
      c.group.rotation.set(0, s.yaw, 0);
      c.cols.forEach((col, k) => {
        col._obFlags = k === i ? F().SOLID | F().SHOTS | F().CAMERA : 0;
        col.flags = this.on ? col._obFlags : 0;
      });
      this.crateItem.x = s.x;
      this.crateItem.z = s.z;
      this._refreshItems();
    }

    get crateSpots() {
      return CRATE_SPOTS;
    }

    _drum(x, z, kit) {
      kit.cylinder(x, 0.15, z, 0.3, 0.3, 0.9, 12, VH.col(0x5b3a2a), true, VH.col(0x1a1410));
      kit.cylinder(x, 0.45, z, 0.31, 0.31, 0.05, 12, VH.col(0x3a2a20));
      this._addCol(x - 0.3, -0.5, z - 0.3, x + 0.3, 1.05, z + 0.3, 'metal', F().SOLID | F().SHOTS);
      (this.drums || (this.drums = [])).push({ x, z });
    }

    _cover(c, kit) {
      const [kind, x, z, yaw] = c;
      const y0 = this.game.physics.groundHeight(x, z, 1);
      const hz = kind === 'jersey' ? 1.5 : 1.3;
      const hx = kind === 'jersey' ? 0.32 : 0.45;
      const h = kind === 'jersey' ? 0.85 : 0.75;
      if (kind === 'jersey') {
        kit.orientedBox(x, z, hx, hz, yaw, y0, y0 + 0.3, VH.col(0xb4b0a6));
        kit.orientedBox(x, z, hx * 0.55, hz, yaw, y0 + 0.3, y0 + h, VH.col(0xc0bcb2));
        kit.orientedBox(x, z, hx * 0.58, hz * 0.3, yaw, y0 + 0.4, y0 + 0.55, VH.col(0xd9a520));
      } else {
        for (let r = 0; r < 3; r++) kit.orientedBox(x, z, hx - r * 0.08, hz - r * 0.1, yaw, y0 + r * 0.25, y0 + (r + 1) * 0.25 - 0.02, VH.col(r % 2 ? 0x9a8a62 : 0x8c7c56));
      }
      const col = this.game.physics.addOrientedBox(x, z, hx, hz, yaw, y0 - 0.5, y0 + h, 'wall', F().ALL);
      col._obFlags = F().ALL;
      this.cols.push(col);
    }

    _buildPlanks() {
      const wins = this.entries.filter((e) => e.kind === 'window');
      const geo = new THREE.BoxGeometry(WIN_W + 0.35, 0.17, 0.05);
      const im = new THREE.InstancedMesh(geo, this.mats.wood, Math.max(1, wins.length * PLANKS));
      im.name = 'outbreak:planks';
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false;
      this.planks = im;
      this.group.add(im);
      this._m4 = new THREE.Matrix4();
      this._q = new THREE.Quaternion();
      this._e = new THREE.Euler();
      this._v = new THREE.Vector3();
      this._s = new THREE.Vector3();
      let i = 0;
      for (const e of wins) {
        e.plankBase = i;
        i += PLANKS;
        this._writePlanks(e);
      }
    }

    /** Pose a barricade's planks: each nailed up (t 1), falling off (t < 1 after tearing) or gone. */
    _writePlanks(e) {
      for (let k = 0; k < PLANKS; k++) {
        const t = e.plankT[k];
        const up = k < e.planks;
        const y = 0.38 + k * 0.3;
        const tilt = ((((e.seed * 97 + k * 13.7) % 1) - 0.5) * 0.35);
        let px = e.x;
        let pz = e.z;
        let py = y;
        let sc = 1;
        let fall = 0;
        if (!up) {
          // Torn off: thrown in towards the arena and gone after a moment.
          if (t <= 0) sc = 0;
          else {
            fall = 1 - t;
            px += e.nx * fall * 1.4;
            pz += e.nz * fall * 1.4;
            py = Math.max(0.05, y - fall * fall * 2.2);
          }
        } else if (t < 1) {
          // Being nailed back: slapped in from just inside.
          px += e.nx * (1 - t) * 0.6;
          pz += e.nz * (1 - t) * 0.6;
        }
        this._e.set(0, Math.atan2(e.ux, e.uz) + Math.PI / 2, tilt + fall * 1.2, 'YXZ');
        this._q.setFromEuler(this._e);
        this._v.set(px - e.nx * 0.05, py, pz - e.nz * 0.05);
        this._s.set(sc, sc, sc);
        this._m4.compose(this._v, this._q, this._s);
        this.planks.setMatrixAt(e.plankBase + k, this._m4);
      }
      this.planks.instanceMatrix.needsUpdate = true;
    }

    /** Compile every shader the arena uses now (the title is up), so the first frame in play doesn't hitch. */
    _compile() {
      const G = this.game;
      const R = G.renderer && G.renderer.renderer;
      if (!R || !R.compile) return;
      const post = G.renderer.post;
      const prev = R.getRenderTarget();
      R.setRenderTarget(post && post.enabled && post.sceneRT ? post.sceneRT : null);
      const was = this.group.parent;
      if (!was) G.scene.add(this.group);
      try {
        R.compile(this.group, G.renderer.camera, G.scene);
      } catch (err) {
        // (Built on first use instead.)
      }
      // And the crowd's variant with the Hungry's rot (crowd.js setRot: only on while a game is).
      if (G.crowd && G.crowd.renderer && G.crowd.renderer.compileRot) G.crowd.renderer.compileRot(R, G.renderer.camera, G.scene);
      if (!was) G.scene.remove(this.group);
      R.setRenderTarget(prev);
    }

    // ------------------------------------------------------------- the mode
    /** Into the scene with everything solid (on) or out of it, switched off (off). */
    enable(on) {
      this.build();
      this.on = on;
      const g = this.game;
      if (on) g.scene.add(this.group);
      else g.scene.remove(this.group);
      for (const c of this.cols) c.flags = on ? c._obFlags : 0;
      for (const gt of this.gates) gt.col.flags = on && !gt.open ? gt.col._obFlags : 0;
      this._refreshItems();
    }

    /** A new game: sector A open, gates down, barricades whole, the crate back at its first spot. */
    reset() {
      this.build();
      this.open = [false, true, false, false, false];
      for (const gt of this.gates) {
        gt.open = false;
        gt.lift = 0;
        gt.panel.position.y = 0;
        gt.col.flags = this.on ? gt.col._obFlags : 0;
      }
      for (const e of this.entries) {
        e.busy = 0;
        if (e.kind !== 'window') continue;
        e.planks = PLANKS;
        e.plankT.fill(1);
        this._writePlanks(e);
      }
      const c = this.crate;
      c.state = 'shut';
      c.t = 0;
      c.uses = 0;
      c.pick = null;
      if (c.show) {
        c.group.remove(c.show);
        c.show = null;
      }
      c.lid.rotation.x = 0;
      if (this.crateItem) this.crateItem.label = CRATE_LABEL; // (not "Take the …" from a game that ended mid-offer)
      this.moveCrate(0);
      this._refreshItems();
    }

    _refreshItems() {
      for (const it of this.items) {
        if (!this.on) {
          it.enabled = false;
          continue;
        }
        if (it.kind === 'ob_gate') it.enabled = !it.gate.open && (this.open[it.gate.def.zones[0]] || this.open[it.gate.def.zones[1]]);
        else if (it.kind === 'ob_repair') it.enabled = this.open[it.entry.zone] && it.entry.planks < PLANKS;
        else if (it.kind === 'ob_buy') it.enabled = this.open[it.station.zone];
        else if (it.kind === 'ob_crate') it.enabled = this.open[CRATE_SPOTS[this.crate.spot].zone];
      }
    }

    refresh() {
      this._refreshItems();
    }

    /** Lift a gate: both its sectors open. */
    openGate(gt) {
      if (gt.open) return;
      gt.open = true;
      gt.col.flags = 0;
      for (const z of gt.def.zones) this.open[z] = true;
      this._refreshItems();
    }

    get allOpen() {
      return this.gates.every((g) => g.open);
    }

    /** Tear a plank off (the Hungry at work). Returns the planks left. */
    tearPlank(e) {
      if (e.planks <= 0) return 0;
      e.planks--;
      e.plankT[e.planks] = 0.999;
      this._writePlanks(e);
      this._refreshItems();
      return e.planks;
    }

    /** Nail one back. Returns true if there was room for it. */
    repairPlank(e) {
      if (e.planks >= PLANKS) return false;
      e.plankT[e.planks] = 0.01;
      e.planks++;
      this._writePlanks(e);
      this._refreshItems();
      return true;
    }

    static get PLANKS() {
      return PLANKS;
    }

    /** The top rail of the fences (the Hungry climb over it). */
    static get FENCE_TOP() {
      return FENCE_H;
    }

    /** Per frame: falling and slapped-in planks, gates rising, the crate's lid and beacon, the drums burning. */
    update(dt) {
      if (!this.on) return;
      this._t += dt;
      for (const e of this.entries) {
        if (e.kind !== 'window') continue;
        let moved = false;
        for (let k = 0; k < PLANKS; k++) {
          const t = e.plankT[k];
          if (k >= e.planks && t > 0) {
            e.plankT[k] = Math.max(0, t - dt * 1.6);
            moved = true;
          } else if (k < e.planks && t < 1) {
            e.plankT[k] = Math.min(1, t + dt * 5);
            moved = true;
          }
        }
        if (moved) this._writePlanks(e);
      }
      for (const gt of this.gates) {
        if (gt.open && gt.lift < 1) {
          gt.lift = Math.min(1, gt.lift + dt / 1.6);
          gt.panel.position.y = 3.5 * gt.lift * gt.lift * (3 - 2 * gt.lift);
        }
      }
      const c = this.crate;
      c.beacon.visible = c.state === 'shut' ? Math.sin(this._t * 6) > 0 : true;
      const fx = this.game.fx;
      if (fx && this.drums) {
        this._flameT = (this._flameT || 0) + dt;
        if (this._flameT > 0.05) {
          this._flameT = 0;
          const cam = this.game.renderer.camera.position;
          for (const d of this.drums) if (Math.abs(d.x - cam.x) + Math.abs(d.z - cam.z) < 90) fx.flame(d.x, 1.1, d.z, 0.9);
        }
      }
    }

    // -------------------------------------------------------- where things are
    /** The sector (1..4) a point is in, or 0 outside the four streets. */
    zoneAt(x, z) {
      for (let k = 0; k < 8; k++) {
        const P = PIECES[k];
        if (x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1) return P.zone;
      }
      return 0;
    }

    /** The pieces containing a point (bit k for piece k), `m` metres of slack. */
    piecesAt(x, z, m) {
      let mask = 0;
      for (let k = 0; k < 8; k++) {
        const P = PIECES[k];
        if (x >= P.x0 - m && x <= P.x1 + m && z >= P.z0 - m && z <= P.z1 + m) mask |= 1 << k;
      }
      return mask;
    }

    /** Is (x, z) inside an open sector (with a little slack)? */
    inside(x, z) {
      for (let k = 0; k < 8; k++) {
        const P = PIECES[k];
        if (this.open[P.zone] && x >= P.x0 - 0.6 && x <= P.x1 + 0.6 && z >= P.z0 - 0.6 && z <= P.z1 + 0.6) return true;
      }
      return false;
    }

    _nodeOpen(k) {
      const n = NODES[k];
      return n.gate === undefined || this.gates[n.gate].open;
    }

    /**
     * Where a Hungry at (ax, az) should walk to reach the player at (px, pz): out = { x, z, direct }.
     * `lane` (−1..1) spreads them across the road on the way.
     */
    route(ax, az, px, pz, lane, out) {
      const mA = this.piecesAt(ax, az, 1.5);
      const mP = this.piecesAt(px, pz, 0.5);
      out.direct = false;
      if (!mA || !mP || mA & mP) {
        out.x = px;
        out.z = pz;
        out.direct = true;
        return out;
      }
      let best = 99;
      let node = -1;
      for (let k = 0; k < 8; k++) {
        if (!(mA & (1 << k))) continue;
        // Forward: through node k+1 into piece k+1, and on.
        for (const dir of [1, -1]) {
          let piece = k;
          let steps = 0;
          let first = -1;
          while (steps < 8) {
            const nk = dir > 0 ? (piece + 1) % 8 : piece;
            if (!this._nodeOpen(nk)) break;
            if (first < 0) first = nk;
            piece = (piece + dir + 8) % 8;
            steps++;
            if (mP & (1 << piece)) {
              if (steps < best) {
                best = steps;
                node = first;
              }
              break;
            }
          }
        }
      }
      if (node < 0) {
        out.x = px;
        out.z = pz;
        out.direct = true;
        return out;
      }
      const n = NODES[node];
      if (n.gate !== undefined) {
        // Through a gate: spread along its opening (never short of it) and aim 3 m past its line, so they are
        // well into the next piece before they look again (piecesAt's 1.5 m slack) instead of stopping at it.
        const gd = GATES[n.gate];
        const s = 2.5 * lane;
        if (gd.across === 'x') {
          out.x = n.x + s;
          out.z = n.z + (az <= n.z ? 3 : -3);
        } else {
          out.x = n.x + (ax <= n.x ? 3 : -3);
          out.z = n.z + s;
        }
        return out;
      }
      // Across the road a little at the corners, so they don't file through one point.
      const spread = 5 * lane;
      out.x = n.x + spread;
      out.z = n.z + spread * 0.7;
      return out;
    }

    /** The middle of a sector's first crossroads (respawn and "Stuck?" go here). */
    startSpot() {
      return { x: XW + 3.5, z: ZS - 16, yaw: Math.PI };
    }

    /** The sector on the far side of a gate: the shut one, or (both open) the one away from (x, z). */
    gateFar(gt, x, z) {
      const a = gt.def.zones[0];
      const b = gt.def.zones[1];
      if (this.open[a] !== this.open[b]) return this.open[a] ? b : a;
      const onFront = (x - gt.x) * gt.uz + (z - gt.z) * gt.ux > 0;
      const other = gt.front === a ? b : a;
      return onFront ? other : gt.front;
    }

    /** The gates' prompts name the sector beyond them from where he stands (outbreak.js, every 0.4 s). */
    gateLabels(x, z) {
      for (const it of this.items) {
        if (it.kind !== 'ob_gate' || !it.enabled) continue;
        it.label = 'Open the gate to ' + ZONE_NAMES[this.gateFar(it.gate, x, z)] + ' (' + it.gate.def.price + ' pts)';
      }
    }

    gateCentre(i) {
      return NODES[GATES[i].node];
    }

    /** Minimap and map blips: the gates still shut, the wall-buys, the crate (in open sectors and next to them). */
    blips(out) {
      const P = this.game.player.pos;
      for (const gt of this.gates) if (!gt.open && (this.open[gt.def.zones[0]] || this.open[gt.def.zones[1]])) out.push({ x: gt.x, z: gt.z, type: 'obGate', label: 'Gate to ' + ZONE_NAMES[this.gateFar(gt, P.x, P.z)] });
      for (const s of this.stations) if (this.open[s.zone]) out.push({ x: s.x, z: s.z, type: 'obBuy', label: s.name });
      const cs = CRATE_SPOTS[this.crate.spot];
      if (this.open[cs.zone]) out.push({ x: cs.x, z: cs.z, type: 'obCrate', label: 'Airdrop crate' });
    }

    dispose() {
      // (Kept for the session: built once, switched on and off.)
    }
  }

  OutbreakArena.clampLane = (v) => clamp(v, -1, 1);
  OutbreakArena.CRATE_LABEL = CRATE_LABEL;
  VH.OutbreakArena = OutbreakArena;
})();
