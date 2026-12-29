/*
 * places.js — named spots in the city that the story and activities use.
 *
 * Built-in places are the landmarks (Civic Plaza, the pier, the tower and
 * so on). Story places are defined as data ({ district, kind, desc }) and
 * resolved here to a real location of that kind: a building front on a
 * pavement, an alley, a car park, a rooftop, a corner, the waterfront, the
 * docks or a mansion. Each gets a sign with its name so it can be found
 * again. Resolution is deterministic: every story place is resolved once,
 * in id order, as soon as the story defines them (a hash of the id picks
 * among the spots still free), so a place is in the same spot every session
 * whatever the player does first, and no two places share a building.
 *
 * A place: { id, name, x, y, z, yaw (facing into the spot), kind, district,
 *            roof: bool (reached by stairs → a fade to the top) }
 */
(function () {
  'use strict';

  const VH = window.VH;
  const KERB = 0.15;

  const FRONT_KINDS = new Set(['garage', 'storefront', 'bank', 'diner', 'bar', 'motel', 'apartment_front', 'church', 'hospital_front', 'police_station_front', 'warehouse', 'street']);
  const DISTRICT_ALIASES = { oldmarket: 'oldmarket', old_market: 'oldmarket', downtown: 'downtown', palmcrescent: 'palmcrescent', palm_crescent: 'palmcrescent', harborpoint: 'harborpoint', harbor_point: 'harborpoint', saltmarsh_docks: 'saltmarsh', saltmarsh: 'saltmarsh', docks: 'saltmarsh', crestline_estates: 'crestline', crestline: 'crestline' };
  // 3.0: the new districts, and the obvious other ways of writing them.
  Object.assign(DISTRICT_ALIASES, {
    sandpiper: 'sandpiper', sandpiper_beach: 'sandpiper', vistaverde: 'vistaverde', vista_verde: 'vistaverde',
    ironside: 'ironside', thebowl: 'thebowl', the_bowl: 'thebowl', bowl: 'thebowl',
    sunreel: 'sunreel', sunreel_studios: 'sunreel', cindercreek: 'cindercreek', cinder_creek: 'cindercreek',
    halcyon: 'halcyon', halcyon_university: 'halcyon', coralmarina: 'coralmarina', coral_marina: 'coralmarina',
    neonstrand: 'neonstrand', neon_strand: 'neonstrand', isla_paloma: 'neonstrand', paloma: 'neonstrand', island: 'neonstrand',
    oldpaloma: 'oldpaloma', old_paloma: 'oldpaloma', palomaheights: 'palomaheights', paloma_heights: 'palomaheights',
    palomafield: 'palomafield', paloma_field: 'palomafield',
  });

  function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  class Places {
    constructor(game) {
      this.game = game;
      this.layout = game.layout;
      this.world = game.world;
      this.map = new Map();
      this.defs = {};
      this.usedLots = new Set();
      this.extra = { saltmarsh: [], crestline: [] }; // spots registered by the docks/estates builders
      // 3.0: and by the new districts' builders ({ x, z, y?, yaw, kinds: [...], name? }).
      for (const d of VH.Data.districts) if (d.v3) this.extra[d.id] = [];
      this._late = new Set();
      this._builtins();
    }

    /**
     * Story places: { id: { district, kind, desc, name? } }. opts.late:
     * resolve these after every other place (a new campaign's places then
     * never take a spot an older story's place would have had).
     */
    define(defs, opts) {
      Object.assign(this.defs, defs || {});
      if (opts && opts.late) for (const id of Object.keys(defs || {})) this._late.add(id);
      if (this._finished) this._resolveAll();
    }

    /**
     * Resolve every defined place now, in a fixed order. Lazily, each one took
     * whichever spot was still free when something first asked for it, so the
     * map depended on the order of play (and moved after loading a save).
     */
    _resolveAll() {
      const ids = Object.keys(this.defs).sort();
      for (const id of ids) if (!this._late.has(id)) this.get(id);
      for (const id of ids) if (this._late.has(id)) this.get(id);
    }

    add(id, p) {
      p.id = id;
      // Places are where people stand: the street, not the roof above it
      // (rooftops say their own height).
      if (p.y === undefined) p.y = this.game.physics.groundHeight(p.x, p.z, 2);
      this.map.set(id, p);
      return p;
    }

    /** Make `id` another name for `target` (story ids for built-in spots). */
    alias(id, target) {
      this.aliases = this.aliases || {};
      this.aliases[id] = target;
    }

    get(id) {
      if (!id) return null;
      if (typeof id === 'object') return id;
      if (this.aliases && this.aliases[id] && !this.map.has(id)) {
        const t = this.get(this.aliases[id]);
        if (t) this.map.set(id, t);
        return t;
      }
      let p = this.map.get(id);
      if (!p && this.defs[id]) p = this._resolve(id, this.defs[id]);
      return p || null;
    }

    has(id) {
      return this.map.has(id) || !!this.defs[id];
    }

    _builtins() {
      const L = this.layout;
      const blocks = L.blocks;
      const find = (kind) => blocks.find((b) => b.kind === kind);
      const plaza = find('plaza');
      const park = find('park');
      const tower = find('tower');
      const yard = find('construction');
      const pier = L.waterfront.pier;
      if (plaza) this.add('civic_plaza', { name: 'Civic Plaza', x: plaza.cx, z: plaza.cz + 12, yaw: Math.PI, kind: 'park', district: 'downtown' });
      if (park) this.add('founders_park', { name: 'Founders Park', x: park.cx, z: park.cz + 10, yaw: Math.PI, kind: 'park', district: 'palmcrescent' });
      if (tower) this.add('vicehaven_tower', { name: 'Vicehaven Tower', x: tower.cx + 8, z: tower.maxZ - 7.5, yaw: Math.PI, kind: 'storefront', district: 'downtown' });
      if (yard) this.add('meridian_yard', { name: 'Meridian Yard', x: yard.maxX + 3, z: yard.minZ + 15, yaw: -Math.PI / 2, kind: 'construction', district: 'downtown' });
      this.add('oceanview_pier', { name: 'Oceanview Pier', x: pier.x0 + 8, z: 0, yaw: Math.PI / 2, kind: 'pier', district: 'harborpoint' });
      // Past the Pier Café (landmarks.js), on the open deck by the end rail.
      this.add('pier_end', { name: 'The end of the pier', x: pier.x1 - 4, z: 0, y: KERB, yaw: Math.PI / 2, kind: 'pier', district: 'harborpoint' });
      this.add('the_boardwalk', { name: 'The Boardwalk', x: 410, z: -60, yaw: Math.PI / 2, kind: 'boardwalk', district: 'harborpoint' });
      // The Velvet Tide (landmarks.js builds it; club.js runs it).
      const club = L.waterfront.club;
      if (club) {
        const dz = (club.doorZ0 + club.doorZ1) / 2;
        this.add('velvet_tide', { name: 'The Velvet Tide', x: club.x0 - 2.6, z: dz, yaw: Math.PI / 2, kind: 'storefront', district: 'harborpoint' });
        this.add('velvet_tide_floor', { name: 'The Velvet Tide dance floor', x: (club.floor.x0 + club.floor.x1) / 2, z: (club.floor.z0 + club.floor.z1) / 2, yaw: Math.PI / 2, kind: 'club', district: 'harborpoint' });
        // Behind the counter (where the bartender stands): somewhere to take cover.
        this.add('velvet_tide_bar', { name: 'The Velvet Tide bar', x: (club.bar.x0 + club.bar.x1) / 2, z: club.bar.z1 + 1.3, yaw: Math.PI, kind: 'club', district: 'harborpoint' });
      }
      this.add('grand_avenue', { name: 'Grand Avenue', x: -9, z: -150, yaw: Math.PI, kind: 'street', district: 'downtown' });
      this.add('meridian_boulevard', { name: 'Meridian Boulevard', x: 150, z: -11, yaw: Math.PI / 2, kind: 'street', district: 'harborpoint' });
      this.add('old_market', { name: 'Old Market', x: -296, z: -150, yaw: 0, kind: 'street', district: 'oldmarket' });
      // On the pavements of Heron Street and Pelican Avenue (not on a roof mid-block).
      this.add('palm_crescent', { name: 'Palm Crescent', x: -150, z: 297, yaw: 0, kind: 'street', district: 'palmcrescent' });
      this.add('harbor_point', { name: 'Harbor Point', x: 297, z: 150, yaw: 0, kind: 'street', district: 'harborpoint' });
      this.add('downtown', { name: 'Downtown', x: 0, z: -250, yaw: 0, kind: 'street', district: 'downtown' });
    }

    /** Places that need the city to be fully built (docks, estates, the precinct, the hospital). */
    finish() {
      // Story ids that are really the built-in docks and estates spots.
      this.alias('tidewater_lot', 'pier9_gate');
      this.alias('crane_row', 'the_quay');
      this.alias('police_station', 'vpd_central');
      this.alias('hospital', 'mercy_general');
      if (this.extra.saltmarsh.length && !this.map.has('saltmarsh_docks')) this.add('saltmarsh_docks', Object.assign({ name: 'Saltmarsh Docks' }, this.extra.saltmarsh[0]));
      if (this.extra.crestline.length && !this.map.has('crestline_estates')) this.add('crestline_estates', Object.assign({ name: 'Crestline Estates' }, this.extra.crestline[0]));
      this._builtins3();
      // The big places outside the old grid (vicehaven_international, fort_breakwater ...):
      // their road "go" point, so a job can drive there or fly a ring over them.
      for (const lm of VH.Data.landmarks || []) {
        if (lm.major && lm.x !== undefined && !this.map.has(lm.id)) this.add(lm.id, { name: lm.name, x: lm.gx !== undefined ? lm.gx : lm.x, z: lm.gz !== undefined ? lm.gz : lm.z, yaw: 0, kind: lm.kind, landmark: true });
      }
      if (!this.defs.vpd_central) this.defs.vpd_central = { district: 'downtown', kind: 'police_station_front', name: 'VPD Central Precinct' };
      if (!this.defs.mercy_general) this.defs.mercy_general = { district: 'palmcrescent', kind: 'hospital_front', name: 'St. Agnes Mercy General' };
      // The docks and estates spots the fixed ids above took aren't free for story places.
      for (const s of this.extra.saltmarsh.concat(this.extra.crestline)) {
        for (const p of this.map.values()) if (Math.hypot(p.x - s.x, p.z - s.z) < 1) s.used = true;
      }
      // Built-in and fixed spots: not inside a lamp post, a gate pier or a kiosk.
      for (const p of this.map.values()) if (!p.roof) this._clearOf(p);
      this._finished = true;
      this._resolveAll();
    }

    // ---------------------------------------------------------- resolving
    _resolve(id, def) {
      const district = DISTRICT_ALIASES[def.district] || def.district || 'downtown';
      const kind = def.kind || 'street';
      const h = hashString(id);
      const name = def.name || Places.titleFromId(id);
      let p = null;
      if (district === 'saltmarsh' || district === 'crestline') {
        // A warehouse wants a warehouse door before a loading bay that could also pass for one.
        const free = this.extra[district].filter((s) => !s.used);
        const first = free.filter((s) => s.kinds && s.kinds[0] === kind);
        const list = first.length ? first : free.filter((s) => !s.kinds || s.kinds.includes(kind));
        const pool = list.length ? list : free;
        if (pool.length) {
          const s = pool[h % pool.length];
          s.used = true;
          p = { x: s.x, z: s.z, y: s.y, yaw: s.yaw || 0, kind, district, name, roof: !!s.roof };
        }
      }
      if (!p && district === 'airport') p = this._airport(id, kind);
      if (!p && this.v3Districts().has(district)) p = this._resolve3(h, district, kind, name);
      if (!p && FRONT_KINDS.has(kind)) p = this._front(h, district, kind, name);
      if (!p && kind === 'alley') p = this._alley(h, district);
      if (!p && kind === 'parking') p = this._parking(h, district);
      if (!p && kind === 'rooftop') p = this._rooftop(h, district);
      if (!p && (kind === 'corner' || kind === 'street')) p = this._corner(h, district);
      if (!p && kind === 'beach') p = this._beach();
      if (!p && kind === 'overlook' && district === 'harborpoint') p = this._seawallBend();
      if (!p && kind === 'park') p = this._parkCorner();
      if (!p && (kind === 'park' || kind === 'overlook')) p = this.get(h % 2 ? 'founders_park' : 'civic_plaza') && Object.assign({}, this.get(h % 2 ? 'founders_park' : 'civic_plaza'));
      if (!p && kind === 'pier') p = this._waterfront(h, 'pier');
      if (!p && kind === 'boardwalk') p = this._waterfront(h, 'boardwalk');
      if (!p && kind === 'construction') p = Object.assign({}, this.get('meridian_yard'));
      if (!p && (kind === 'dock' || kind === 'warehouse' || kind === 'mansion')) p = this._front(h, district === 'crestline' ? 'palmcrescent' : 'harborpoint', kind, name);
      if (!p) p = this._corner(h, district) || { x: 0, z: 0, yaw: 0 };
      p.kind = kind;
      p.district = district;
      p.name = name;
      p.desc = def.desc;
      this.add(id, p);
      if (FRONT_KINDS.has(kind) || kind === 'rooftop') this._decorate(p, def);
      if (!p.roof) this._clearOf(p); // after the sign, which belongs on the facade
      return p;
    }

    static titleFromId(id) {
      return id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }

    _districtBlocks(district) {
      if (this.v3Districts().has(district)) {
        return (this.layout.blocks3 || []).filter((b) => b.kind === 'buildings' && b.district.id === district);
      }
      return this.layout.blocks.filter((b) => b.kind === 'buildings' && b.district.id === district);
    }

    // ----------------------------------------------- 3.0: the new districts
    v3Districts() {
      if (!this._v3) this._v3 = new Set(VH.Data.districts.filter((d) => d.v3).map((d) => d.id));
      return this._v3;
    }

    /**
     * The landmarks of the new districts as built-in places (unless a
     * district builder registered a better spot for the id already): on a
     * plot, on the pavement in the middle of its side on the widest road
     * beside it, facing in.
     */
    _builtins3() {
      for (const lm of VH.Data.landmarks3 || []) {
        if (this.map.has(lm.id)) continue;
        let p = null;
        const block = lm.plot && this.layout.plots && this.layout.plots[lm.plot];
        if (block) p = this._plotFront(block);
        else if (lm.x !== undefined) p = { x: lm.x, z: lm.z, yaw: 0 };
        if (!p) continue;
        this.add(lm.id, Object.assign(p, { name: lm.name, kind: lm.kind, district: lm.district, landmark: true }));
      }
    }

    /** The pavement at the middle of a block's side on the widest road beside it, facing into the block. */
    _plotFront(b) {
      const roads = this.layout.roads;
      // yaw: facing into the block.
      const sides = [
        { s: 'n', x: b.cx, z: b.minZ + 2.2, yaw: 0, axis: 'x', edge: b.minZ, along: b.cx, out: -1 },
        { s: 's', x: b.cx, z: b.maxZ - 2.2, yaw: Math.PI, axis: 'x', edge: b.maxZ, along: b.cx, out: 1 },
        { s: 'w', x: b.minX + 2.2, z: b.cz, yaw: Math.PI / 2, axis: 'z', edge: b.minX, along: b.cz, out: -1 },
        { s: 'e', x: b.maxX - 2.2, z: b.cz, yaw: -Math.PI / 2, axis: 'z', edge: b.maxX, along: b.cz, out: 1 },
      ];
      let best = null;
      let bestW = -1;
      for (const sd of sides) {
        const r = roads.find((q) => q.axis === sd.axis && Math.abs(q.coord - (q.width / 2) * sd.out - sd.edge) < 0.6 && sd.along > q.from && sd.along < q.to);
        if (r && r.width > bestW) {
          bestW = r.width;
          best = sd;
        }
      }
      best = best || sides[0];
      return { x: best.x, z: best.z, y: KERB, yaw: best.yaw, side: best.s };
    }

    /**
     * A story place in a new district: a spot a district builder registered
     * for the kind (places.extra[district]) first, then the generic fill:
     * shop fronts, alleys, car parks, rooftops and corners of its blocks, and
     * the special kinds at the district's own landmarks.
     */
    /**
     * Story places at Vicehaven International (district 'airport'): a spot
     * whose words appear in the id (charter_stand, airport_fire_station,
     * terminal_security ...), else one for the kind. Inside the terminal
     * the place stands on the hall floor.
     */
    _airport(id, kind) {
      if (!this.world.airfield) return null;
      const SPOTS = [
        { w: ['security'], x: -320, z: -1209, yaw: Math.PI }, //           landside of the arches
        { w: ['concourse', 'airside', 'duty'], x: -250, z: -1223, yaw: -Math.PI / 2 },
        { w: ['gate', 'lounge', 'boarding'], x: -210, z: -1236, yaw: Math.PI }, // gate lounge by the jet bridge
        { w: ['checkin', 'check_in', 'desk', 'departures', 'hall'], x: -378, z: -1207, yaw: Math.PI },
        { w: ['fire'], x: 307, z: -1270, yaw: 0 }, //                     the fire station's doors (north side)
        { w: ['charter', 'remote', 'stand', 'jet'], x: -446, z: -1316, yaw: -Math.PI / 2 }, // beside the flyable Albatross's stand
        { w: ['hangar', 'flying', 'ga_', 'private'], x: 185, z: -1285, yaw: 0 },
        { w: ['runway', 'tower'], x: -300, z: -1420, yaw: Math.PI },
        { w: ['car_park', 'carpark', 'parking', 'kerb', 'taxi', 'drop'], x: -255, z: -1186, yaw: Math.PI },
      ];
      const KIND = { storefront: 3, bar: 3, diner: 3, garage: 6, warehouse: 6, parking: 8, street: 8, corner: 8 };
      let s = SPOTS.find((o) => o.w.some((word) => id.includes(word)));
      if (!s) s = SPOTS[KIND[kind] !== undefined ? KIND[kind] : 8];
      return { x: s.x, z: s.z, yaw: s.yaw };
    }

    _resolve3(h, district, kind, name) {
      const free = (this.extra[district] || []).filter((s) => !s.used);
      const first = free.filter((s) => s.kinds && s.kinds[0] === kind);
      const list = first.length ? first : free.filter((s) => s.kinds && s.kinds.includes(kind));
      if (list.length) {
        const s = list[h % list.length];
        s.used = true;
        return { x: s.x, z: s.z, y: s.y, yaw: s.yaw || 0, roof: !!s.roof };
      }
      const near = (id) => {
        const p = this.map.get(id);
        if (!p) return null;
        // Spread along the landmark's frontage so places of a kind don't stack.
        const off = (((h >>> 4) % 7) - 3) * 6;
        const sideways = Math.abs(Math.sin(p.yaw)) > 0.5; // facing east/west: spread along z
        return { x: p.x + (sideways ? 0 : off), z: p.z + (sideways ? off : 0), y: p.y, yaw: p.yaw };
      };
      const special = {
        beach: { sandpiper: 'sandpiper_beach' },
        boardwalk: { sandpiper: 'sandpiper_promenade', coralmarina: 'coral_marina', neonstrand: 'wonder_wharf' },
        pier: { coralmarina: 'coral_marina', oldpaloma: 'paloma_harbour', neonstrand: 'wonder_wharf', sandpiper: 'sandpiper_promenade' },
        dock: { coralmarina: 'coral_marina', oldpaloma: 'paloma_harbour', ironside: 'ironside_railyard' },
        warehouse: { ironside: 'ironside_railyard', cindercreek: 'cinder_storage', sunreel: 'sunreel_backlot' },
        mansion: { palomaheights: 'paloma_estate' },
        park: { sandpiper: 'skate_park', halcyon: 'halcyon_quad', palomaheights: 'paloma_gardens', oldpaloma: 'paloma_plaza' },
        overlook: { oldpaloma: 'paloma_fort', palomaheights: 'paloma_observatory', coralmarina: 'marina_lighthouse', sandpiper: 'sandpiper_promenade' },
        construction: {},
      };
      if (special[kind]) {
        if (kind === 'park') {
          const park = (this.layout.blocks3 || []).find((b) => b.kind === 'park' && b.district.id === district);
          if (park) return { x: park.minX + 8 + ((h >>> 3) % 3) * 20, z: park.minZ + 5, y: KERB, yaw: 0 };
        }
        if (kind === 'mansion' || kind === 'warehouse') {
          // A walled villa's gate, a shed's roller doors.
          const p = this._front(h, district, kind === 'mansion' ? 'storefront' : kind, name);
          if (p && p.lot && p.lot.archetype === (kind === 'mansion' ? 'villa' : 'shed')) return p;
          if (p && p.lot) this.usedLots.delete(p.lot.id);
        }
        if (kind === 'construction') {
          const p = this._parking(h, district); // a cleared lot (a builder may register a real site)
          if (p) return p;
        }
        const id = special[kind][district];
        if (id && this.map.get(id)) return near(id);
      }
      // A district with no generic blocks (the airfield): somewhere along its plots' pavements.
      if (!this._districtBlocks(district).length) return this._edgeSpot(h, district);
      if (FRONT_KINDS.has(kind)) return this._front(h, district, kind, name);
      if (kind === 'alley') return this._alley(h, district);
      if (kind === 'parking') return this._parking(h, district);
      if (kind === 'rooftop') return this._rooftop(h, district);
      return this._corner(h, district);
    }

    /** A spot on the pavement round one of a district's blocks, picked by the hash, facing in. */
    _edgeSpot(h, district) {
      const pool = (this.layout.blocks3 || []).filter((b) => b.district.id === district);
      if (!pool.length) return null;
      const b = pool[h % pool.length];
      const side = (h >>> 8) % 4;
      const t = (((h >>> 12) % 9) + 1) / 10;
      const i = 2.2;
      if (side === 0) return { x: b.minX + (b.maxX - b.minX) * t, z: b.minZ + i, y: KERB, yaw: 0 };
      if (side === 1) return { x: b.minX + (b.maxX - b.minX) * t, z: b.maxZ - i, y: KERB, yaw: Math.PI };
      if (side === 2) return { x: b.minX + i, z: b.minZ + (b.maxZ - b.minZ) * t, y: KERB, yaw: Math.PI / 2 };
      return { x: b.maxX - i, z: b.minZ + (b.maxZ - b.minZ) * t, y: KERB, yaw: -Math.PI / 2 };
    }


    /** A building's street front: stand on the pavement facing its door. */
    _front(h, district, kind, name) {
      let blocks = this._districtBlocks(district);
      if (!blocks.length) blocks = this.layout.blocks.filter((b) => b.kind === 'buildings');
      const lots = [];
      for (const b of blocks) {
        for (const lot of b.lots) {
          if (this.usedLots.has(lot.id)) continue;
          if (lot.kind !== 'building' || lot.interior) continue;
          const tall = lot.top || 0;
          if (kind === 'garage' || kind === 'warehouse' || kind === 'motel' || kind === 'diner' || kind === 'bar') {
            if (tall > 22) continue;
          }
          if (kind === 'bank' || kind === 'police_station_front' || kind === 'hospital_front') {
            if (tall < 10) continue;
          }
          lots.push(lot);
        }
      }
      if (!lots.length) return null;
      const lot = lots[h % lots.length];
      this.usedLots.add(lot.id);
      const f = lot.front;
      const side = f.s ? 's' : f.n ? 'n' : f.e ? 'e' : 'w';
      const out = 2.2; // onto the pavement
      let x = lot.cx;
      let z = lot.cz;
      let yaw = 0;
      if (side === 's') {
        z = lot.maxZ + out;
        yaw = Math.PI;
      } else if (side === 'n') {
        z = lot.minZ - out;
        yaw = 0;
      } else if (side === 'e') {
        x = lot.maxX + out;
        yaw = -Math.PI / 2;
      } else {
        x = lot.minX - out;
        yaw = Math.PI / 2;
      }
      return { x, z, y: KERB, yaw, lot, side, top: lot.top || 0 };
    }

    _alley(h, district) {
      const blocks = this._districtBlocks(district).filter((b) => b.alley);
      if (!blocks.length && this.v3Districts().has(district)) return null; // a corner then
      const pool = blocks.length ? blocks : this.layout.blocks.filter((b) => b.alley);
      if (!pool.length) return null;
      const b = pool[h % pool.length];
      const a = b.alley;
      return { x: (a.minX + a.maxX) / 2, z: (a.minZ + a.maxZ) / 2, y: KERB, yaw: a.axis === 'x' ? Math.PI / 2 : 0 };
    }

    _parking(h, district) {
      const lots = [];
      for (const b of this._districtBlocks(district)) for (const lot of b.lots) if (lot.kind === 'parking' && !this.usedLots.has(lot.id)) lots.push(lot);
      if (!lots.length) return null;
      // A car park with a corner shop, a body shop, a gun shop or a chop shop on it (stores.js, sprayshops.js, gunshops.js, chopshops.js)
      // is taken: try the next one. They stay in the list so every other pick lands
      // where it always did.
      const taken = (l) => l.store || l.spray || l.gun || l.chop || l.tune;
      let k = h % lots.length;
      for (let i = 0; i < lots.length && taken(lots[k]); i++) k = (k + 1) % lots.length;
      if (taken(lots[k])) return null;
      const lot = lots[k];
      this.usedLots.add(lot.id);
      return { x: lot.cx, z: lot.cz, y: KERB, yaw: 0, lot };
    }

    _rooftop(h, district) {
      const lots = [];
      for (const b of this._districtBlocks(district)) {
        for (const lot of b.lots) {
          if (lot.kind !== 'building' || this.usedLots.has(lot.id)) continue;
          if ((lot.top || 0) < 9 || (lot.top || 0) > 60) continue;
          lots.push(lot);
        }
      }
      if (!lots.length) return null;
      const lot = lots[h % lots.length];
      this.usedLots.add(lot.id);
      const top = this.game.physics.groundHeight(lot.cx, lot.cz, 400);
      const door = this._frontOf(lot);
      return { x: lot.cx, z: lot.cz, y: top, yaw: 0, roof: true, door, lot, top };
    }

    _frontOf(lot) {
      const f = lot.front;
      if (f.s) return { x: lot.cx, z: lot.maxZ + 2.2, yaw: Math.PI };
      if (f.n) return { x: lot.cx, z: lot.minZ - 2.2, yaw: 0 };
      if (f.e) return { x: lot.maxX + 2.2, z: lot.cz, yaw: -Math.PI / 2 };
      return { x: lot.minX - 2.2, z: lot.cz, yaw: Math.PI / 2 };
    }

    _corner(h, district) {
      const blocks = this._districtBlocks(district);
      const own3 = this.v3Districts().has(district) ? (this.layout.blocks3 || []).filter((b) => b.district.id === district) : [];
      const pool = blocks.length ? blocks : own3.length ? own3 : this.layout.blocks;
      const b = pool[h % pool.length];
      const c = (h >>> 8) % 4;
      const i = 2.2;
      const x = c === 0 || c === 3 ? b.minX + i : b.maxX - i;
      const z = c === 0 || c === 1 ? b.minZ + i : b.maxZ - i;
      return { x, z, y: KERB, yaw: 0 };
    }

    _waterfront(h, kind) {
      const pier = this.layout.waterfront.pier;
      if (kind === 'pier') {
        // Open deck only: the café fills pier.x1 - 20 .. pier.x1 - 8.
        const spots = [{ x: pier.x0 + 30, z: 4 }, { x: pier.x0 + 70, z: -4 }, { x: pier.x1 - 30, z: 3 }, { x: pier.x1 - 4, z: 0 }];
        const s = spots[h % spots.length];
        return { x: s.x, z: s.z, y: KERB, yaw: Math.PI / 2 };
      }
      const z = -300 + (h % 12) * 50;
      return { x: 412, z, yaw: Math.PI / 2 };
    }

    /** Harbor Beach: on the sand by the bonfire (landmarks.js builds both), facing the water. */
    /**
     * Another park by name (Laurel Park) gets its own corner of the big green,
     * away from Founders Park's fountain, instead of sharing its spot.
     */
    _parkCorner() {
      const park = this.layout.blocks.find((b) => b.kind === 'park');
      if (!park) return null;
      // Just inside the lawn by the kerb, so a car (or a race checkpoint) reaches it from the street.
      const corners = [
        { x: park.minX + 8, z: park.minZ + 5, yaw: 0 },
        { x: park.maxX - 8, z: park.minZ + 5, yaw: 0 },
        { x: park.minX + 8, z: park.maxZ - 5, yaw: Math.PI },
        { x: park.maxX - 8, z: park.maxZ - 5, yaw: Math.PI },
      ];
      const taken = Array.from(this.map.values());
      const c = corners.find((q) => !taken.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 25));
      return c ? { x: c.x, z: c.z, yaw: c.yaw } : null;
    }

    _beach() {
      const b = this.layout.waterfront.beach;
      if (!b) return null;
      return { x: b.spot.x, z: b.spot.z, y: b.sandY, yaw: Math.PI / 2 };
    }

    /** Where the boardwalk ends at the docks and the seawall bends towards Saltmarsh: open timber, the bay in front. */
    _seawallBend() {
      const wf = this.layout.waterfront;
      return { x: wf.seawallX - 9, z: wf.boardwalk.maxZ - 20, y: KERB, yaw: Math.PI / 2 };
    }

    /**
     * A spot that came out inside something (a kiosk on the pavement, the
     * next building's corner) moves to the nearest clear ground at the same
     * height, so a marker, a scene or a spawn there has room.
     */
    _clearOf(p) {
      const ph = this.game.physics;
      const y = p.y !== undefined ? p.y : ph.groundHeight(p.x, p.z, 2);
      const clear = (x, z) => Math.abs(ph.groundHeight(x, z, y + 0.7) - y) < 0.7 && !ph.overlaps(x, z, 0.6, y + 0.3, y + 1.8);
      if (clear(p.x, p.z)) return;
      for (let r = 1; r <= 6; r += 1) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const x = p.x + Math.cos(a) * r;
          const z = p.z + Math.sin(a) * r;
          if (clear(x, z)) {
            p.x = x;
            p.z = z;
            return;
          }
        }
      }
    }

    // ----------------------------------------------------------- signage
    _decorate(p, def) {
      if (!p.lot && !p.door) return;
      const text = (def.sign || p.name || '').toUpperCase();
      if (!text) return;
      const style = def.kind === 'diner' || def.kind === 'bar' || def.kind === 'motel' ? 'neon' : def.kind === 'bank' || def.kind === 'police_station_front' || def.kind === 'hospital_front' ? 'monolith' : def.kind === 'church' ? 'plaque' : 'info';
      // On the facade above the door, facing the street.
      const fx = Math.sin(p.yaw);
      const fz = Math.cos(p.yaw);
      const back = 2.2 - 0.12; // from the pavement spot back to the wall
      const x = p.x + fx * back;
      const z = p.z + fz * back;
      const spec = { x, y: 3.6, z, w: Math.min(7, 1.6 + text.length * 0.34), h: 1.0, yaw: p.yaw + Math.PI, lines: [text], style };
      const tex = VH.Signs.paint(spec, this.game.materials._anisotropy || 4);
      const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(0.6, 0.6, 0.6), roughness: 0.5, metalness: 0 });
      mat.userData.neon = style === 'neon';
      if (this.world.signMaterials) this.world.signMaterials.push(mat);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), mat);
      mesh.position.set(x - fx * 0.02, spec.y, z - fz * 0.02);
      mesh.rotation.y = spec.yaw;
      mesh.name = 'place sign ' + text;
      this.game.scene.add(mesh);
      if (this.world.farDraw) this.world.farDraw(mesh, 0, spec.w); // not drawn where it'd be a few pixels
      // Garages get a roll-up door; shops a lit doorway.
      if (def.kind === 'garage' || def.kind === 'warehouse') {
        const door = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.1), Places._shutterMat());
        door.position.set(x - fx * 0.03, 1.7, z - fz * 0.03);
        door.rotation.y = spec.yaw;
        this.game.scene.add(door);
        // Solid, in case the wall behind it is set back (a forecourt in the newer districts).
        if (this.world.physics) this.world.physics.addOrientedBox(x + fx * 0.07, z + fz * 0.07, 2.3, 0.1, spec.yaw, 0, 3.25, 'wall', VH.COLLIDE.SOLID | VH.COLLIDE.SHOTS);
      }
      p.sign = mesh;
    }

    static _shutterMat() {
      if (Places._shutter) return Places._shutter;
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#6b7079';
      g.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 8) {
        g.fillStyle = y % 16 ? '#5a5f68' : '#7b818b';
        g.fillRect(0, y, 128, 5);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      Places._shutter = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
      return Places._shutter;
    }
  }

  VH.Places = Places;
})();
