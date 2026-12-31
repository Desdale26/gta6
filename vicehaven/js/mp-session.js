/*
 * mp-session.js — Multiplayer, stage 1 (VH.MPSession = game.mp).
 * docs/dev/MP_DESIGN.md §5 and §6; docs/MULTIPLAYER.md explains it for the next builder.
 *
 * game.mp is made at boot and does nothing until the Multiplayer button:
 * its constructor only keeps `game`, `active` stays false, and every hook in
 * the old code is `if (g.mp && g.mp.active)`. Everything else (the socket, the
 * puppets, the screen, listeners, wrappers) is built on the first click and
 * taken down again by quit().
 *
 * What it owns online:
 *   - start/quit: the story switched off (missions inert, only the free-roam
 *     gates opened, airport life and achievements off), the online character
 *     (the player's outfit on a Humanoid) and the online profile
 *   - capturing our own state (the player record P, the driven vehicle's V and
 *     its descriptor D) and our events (getting in and out, shots, thrown and
 *     launched things, blasts, knocked-over props, spot claims)
 *   - applying what the server sends (players, vehicles, chat, weather, claims)
 *   - the shared clock and weather, the pause rule (menus hold only our hands),
 *     respawning at the nearest hospital, our own cars' lifetime
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp } = VH.math;

  // Systems that can't be shared and are off online (docs/dev/MP_DESIGN.md §1, §5.4).
  const OFF_SYSTEMS = ['airside', 'airportLife', 'cabin', 'airportHavoc', 'planeSteal', 'achievements', 'storyLog'];
  // Saved state that belongs to the story or to the shared world, never in the profile.
  const NOT_IN_PROFILE = { weather: 1, airside: 1, progress: 1, storylog: 1, phone: 1, airportLife: 1, cabin: 1, airportHavoc: 1, planeSteal: 1, sky: 1 };
  const BLOCKED_KINDS = { mission: true, cabinControls: true };
  const HIDDEN_APPS = { messages: true, story: true };
  const RESPAWN_FEE = 50;
  const WEATHER_BLEND = 35;
  const NEAR = 60; // another player this close: full tick rate
  const ALONE = 400; // nobody this close: the slow rate
  const SH_GAP = 40; // ms between shots sent (25 a second at most)
  const SPOT_HOLD_MS = 8000; // a kerb spot claimed by another player, with no copy here: kept empty until their car comes

  const cm = (m) => Math.round(m * 100);
  const dm = (v) => Math.round(v * 10);
  const mrad = (a) => {
    let x = a % (Math.PI * 2);
    if (x > Math.PI) x -= Math.PI * 2;
    if (x < -Math.PI) x += Math.PI * 2;
    return Math.round(x * 1000);
  };
  const fnv = (s) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  };

  class MPSession {
    constructor(game) {
      this.game = game;
      this.active = false;
    }

    // ------------------------------------------------------ the screen
    /** Title → Multiplayer. */
    openScreen() {
      if (!this.ui) this.ui = new VH.MPUI(this);
      this.ui.openScreen();
    }

    /** Play: connect with the profile's name and look. */
    connect(profile, url) {
      this.profile = profile;
      this.url = url;
      this._closeNet();
      this.net = new VH.MPNet({
        onWelcome: (w, again) => this._onWelcome(w, again),
        onClose: (code, why, phase) => this._onClose(code, why, phase),
        onLost: (tries) => this.ui.connection('lost', tries),
        onGiveUp: () => this.ui.connection('gaveup'),
        drain: () => this._apply(),
        beforeSend: () => {
          if (!this.active) return;
          this._fill();
          this._latch = 0;
        },
      });
      this.net.connect(url, { name: profile.name, look: profile.look, build: VH.VERSION, key: VH.MPProfile.key() });
    }

    _closeNet(code) {
      if (this.net) this.net.close(code);
      this.net = null;
    }

    _onWelcome(w, again) {
      if (!this.active) {
        if (!this.ui.waitingForWelcome()) {
          this._closeNet(1000);
          return;
        }
        this.start(w);
        return;
      }
      const oldWorld = this.worldId;
      this._rewelcome(w);
      this.ui.connection('back');
      // Our world ended (a server restart) or filled up while we were away: say so plainly.
      if (w.world !== oldWorld) this.ui.system('You are in a different world now: ' + this.label + '. Your old one had closed or filled up.');
    }

    _onClose(code, why, phase) {
      if (this.active) {
        // Thrown out for good (flooding, a version change): back to the title with the reason.
        this.quit(this.ui.closeReason(code, why));
        return;
      }
      this.ui.connectFailed(code, why);
    }

    // ------------------------------------------------------- start/quit
    /** The welcome is in: into the shared world (docs/dev/MP_DESIGN.md §5.2 step 5). */
    start(w) {
      const g = this.game;
      const p = g.player;
      this.active = true;
      this.id = w.id | 0;
      this.name = String(w.name || this.profile.name);
      this.label = String(w.label || 'Vicehaven');
      this.worldId = w.world;
      this.descriptors = new Map(); // nid → D (everyone's)
      this.owned = new Map(); // nid → our networked vehicles
      this.pendingD = new Map(); // nid → D not yet acknowledged
      this.spotGen = new Map(); // spotId → generation
      this.heldSpots = new Map(); // kerb spot → until when it waits for the car another player claimed there (_onClaim)
      this.muted = this.muted || new Set(); // mute tags: they mean nothing in another world, so keeping them is safe
      this.prefs = VH.MPProfile.prefs();
      // The "New in Vicehaven" card (main.js _newsTip) is about the story: not online. It waits for single player.
      this._newsWas = !!g._newsShown;
      g._newsShown = true;
      this._nidN = 0;
      this._tp = 0;
      this._last = new THREE.Vector3().copy(p.pos);
      this._latch = 0;
      p.skyKnocked = 0; // (a knock from before going online is not news)
      this._shT = 0;
      this._readyAt = 0;
      this._ownT = 0;
      this._seenThrown = new WeakSet();
      this._visuals = [];
      this.claim = null;
      this.chatOpen = false;
      this._chatClosedAt = 0;
      this.P = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'fists', 100, 0, 0, 0, 0, 0];
      this.V = [];
      this._blips = new Map();
      // 1. The opening of newGame(): a clean world.
      g.waypoint = null;
      g._wpRoute = null;
      g.input.requestLock();
      g.audio.unlock();
      g.audio.setPaused(false);
      g.environment.setShadowExtent(null);
      g.ui.hideAll();
      document.body.classList.remove('in-menu');
      document.body.classList.add('mp-online');
      g._resetWorld();
      g._continuing = false;
      // 2. The story off; only the free-roam gates open.
      const m = g.missions;
      m.completed = this.freeRoamGates();
      m.flags = {};
      m.refreshMarkers();
      for (const k of OFF_SYSTEMS) {
        const s = g[k];
        if (!s) continue;
        s.mpOff = true;
        if (s.stop) s.stop();
      }
      g.interaction.filter = (it) => !BLOCKED_KINDS[it.kind];
      this.blockedKinds = BLOCKED_KINDS;
      this.hiddenApps = HIDDEN_APPS;
      p.godMode = false;
      g.input.held = false;
      g.environment.clockRunning = false;
      // 3. Our character, before anything attaches to the model (the gun goes on its hand).
      this._wearOutfit(this.profile.look);
      p.name = this.name;
      this._castName(this.name);
      // 4. The profile.
      this._loadProfile(this.profile);
      // 5. Puppets, the clock, the weather, the claimed spots.
      this.puppets = new VH.MPPuppets(this);
      this._spotIds();
      this._install();
      this.world = new VH.MPWorld(this); // stage 2: the shared streets
      this.world.start();
      this.combat = new VH.MPCombat(this); // stage 3: PvP, knock-outs, car-jacking players
      this.combat.protect(5);
      this.holdups = new VH.MPHoldups(this); // stage 3: shop hold-ups together
      this._rewelcome(w, true);
      // 6. Somewhere to stand: the shuttle stop nearest the others (Civic Plaza if alone).
      const sp = this._spawnSpot();
      p.respawn();
      p.teleport(sp.x, sp.z, sp.yaw, sp.y);
      this._last.copy(p.pos);
      g.cameraRig.snapBehind(p);
      g.cameraRig.modeIndex = 0;
      g.cameraRig.zoom = 0;
      this._clock(true);
      g.world.setNightFactor(g.environment.shared.uWindowGlow.value);
      g.hud.resetChecklist();
      g.hud.show(true);
      g.hud.setFade(1, 0);
      g.state = 'intro';
      g._introTime = 0;
      const n = this.puppets.players.size + 1;
      g.ui.showIntro(sp.name + ' · ' + g.environment.clockText(), 'Vicehaven Online · ' + this.label + ' · ' + n + (n === 1 ? ' player' : ' players'));
      requestAnimationFrame(() => g.hud.setFade(0, 1400));
      this.ui.started();
      if (this._repFromStory) this.ui.system('Your story level came with you: Street Rep ' + this._repFromStory + '. Every gun is in your weapon wheel.');
      this._repFromStory = 0;
      if (w.name && w.name !== this.profile.name) this.ui.system('Your name is shown as ' + w.name + '. Change it in the Multiplayer screen.');
    }

    /** Back to the title (Leave Multiplayer, or thrown out with `why`). */
    quit(why) {
      if (!this.active) return;
      const g = this.game;
      const p = g.player;
      this.saveProfile({ silent: true });
      this._closeNet(1000);
      g._newsShown = this._newsWas;
      g._newsT = 0;
      if (this.holdups) this.holdups.stop();
      this.holdups = null;
      if (this.combat) this.combat.dispose();
      this.combat = null;
      if (this.world) this.world.stop();
      this.world = null;
      this._uninstall();
      if (this.puppets) this.puppets.dispose();
      this.puppets = null;
      for (const v of this._visuals) v.dispose();
      this._visuals = [];
      if (g.challenges && g.challenges.run) g.challenges.abandon(true);
      g.dialogue.stop();
      g.police.reset();
      g.hud.missionResult(null);
      // Jay again: his model, his name, the gun back in his hand.
      if (p.inVehicle) g.vehicles.exitVehicle();
      this._takeOffOutfit();
      this._castName(null);
      g.combat._attachModel();
      g.missions.completed = {};
      g.missions.flags = {};
      if (g.challenges) g.challenges.records = g.challenges._loadRecords();
      g.input.held = false;
      g.mpHold = undefined;
      for (const k of OFF_SYSTEMS) if (g[k]) g[k].mpOff = false;
      g.interaction.filter = null;
      if (g.weather) {
        g.weather.netControlled = false;
        g.weather._followSetting(true);
      }
      document.body.classList.remove('mp-online');
      this.active = false;
      this.chatOpen = false;
      if (this.ui) this.ui.stopped();
      g.input.exitLock();
      g.audio.setPaused(false);
      g.audio.stopMusic(0.2);
      g.toTitle();
      g.ui.setContinue(g._saveInfo());
      if (why && this.ui) this.ui.titleNote(why);
    }

    /** Lines spoken as Jay (a hold-up's "Open the till!") carry our name online; null puts his back. */
    _castName(name) {
      const c = this.game.dialogue && this.game.dialogue.cast && this.game.dialogue.cast.jay;
      if (!c) return;
      if (name) {
        if (this._jayName === undefined) this._jayName = c.name;
        c.name = name;
      } else if (this._jayName !== undefined) {
        c.name = this._jayName;
        this._jayName = undefined;
      }
    }

    // ------------------------------------------------------- the profile
    _loadProfile(pr) {
      const g = this.game;
      const p = g.player;
      for (const k of Object.keys(p.stats)) p.stats[k] = 0;
      Object.assign(p.stats, pr.playerStats || {});
      p.money = Math.max(0, pr.money | 0);
      g.playTime = pr.playTime || 0;
      g.combat.load(pr.weapons);
      if (g.activities && pr.activities) g.activities.load(pr.activities);
      const sys = pr.systems || {};
      for (const s of g.systems || []) {
        if (!s.load || s.mpOff) continue;
        if (s.saveKey && NOT_IN_PROFILE[s.saveKey]) continue;
        s.load(s.saveKey ? sys[s.saveKey] : undefined);
      }
      this._storyRep(pr);
      // Every weapon from the start online, whatever the level (each new one with its usual ammo).
      for (const w of (VH.Data && VH.Data.weapons) || []) {
        if (w.id !== 'fists' && !g.combat.has(w.id)) g.combat.giveWeapon(w.id, undefined, true);
      }
      // Everyone has the same body online: 100 health, 100 armour at most (rep.js, oddjobs.js).
      p.health = p.maxHealth;
      p.armor = clamp(pr.armor || 0, 0, p.maxArmor);
      if (g.challenges) g.challenges.records = pr.records || (pr.records = {});
    }

    /**
     * The story's Street Rep comes online: if the story save's level (or XP at the same level) is ahead of the
     * profile's, the profile takes it. Only read from the story save, never written; the perks that change the
     * body stay off online (rep.js perk), so a high level gives no extra health or armour here.
     */
    _storyRep(pr) {
      const rep = this.game.rep;
      if (!rep || rep.mpOff) return;
      const save = VH.MissionEngine && VH.MissionEngine.loadSave ? VH.MissionEngine.loadSave() : null;
      const sr = save && save.systems && save.systems.rep;
      if (!sr || !(sr.level >= 1)) return;
      const ahead = sr.level > rep.level || (sr.level === rep.level && (sr.xp | 0) > rep.xp);
      if (!ahead) return;
      const mine = rep.serialize();
      rep.load({ level: sr.level, xp: sr.xp, total: Math.max(mine.total, sr.total | 0), seen: mine.seen, tut: mine.tut, car: mine.car });
      if (pr.systems) pr.systems.rep = rep.serialize();
      this._repFromStory = rep.level;
    }

    /** Write the profile (every path that saves the story in single player ends here online). */
    saveProfile(opts) {
      if (!this.active || !this.profile) return false;
      const g = this.game;
      const p = g.player;
      const pr = this.profile;
      pr.money = p.money;
      pr.armor = Math.round(p.armor);
      pr.playerStats = Object.assign({}, p.stats);
      pr.playTime = g.playTime;
      pr.weapons = g.combat.serialize();
      pr.activities = g.activities ? g.activities.serialize() : null;
      const sys = {};
      for (const s of g.systems || []) {
        if (!s.saveKey || !s.serialize || s.mpOff || NOT_IN_PROFILE[s.saveKey]) continue;
        sys[s.saveKey] = s.serialize();
      }
      pr.systems = JSON.parse(JSON.stringify(sys));
      if (g.challenges) pr.records = g.challenges.records;
      const ok = VH.MPProfile.save(pr);
      if (ok) {
        g._autoSaveT = 0;
        g._lastSaveAt = new Date();
        if (opts && opts.silent === false) g.hud.showToast('Saved');
      }
      return ok;
    }

    /** Challenge records live in the profile online (challenges.js _saveRecords). */
    saveRecords(records) {
      if (this.profile) this.profile.records = records;
      return this.saveProfile({ silent: true });
    }

    /**
     * The story ids that open free-roam features (guns at Bayline Arms, taxi duty,
     * the club's VIP deck, the world pickups) and nothing else: never d19, d27 or
     * any other story beat (docs/dev/MP_DESIGN.md §5.4).
     */
    freeRoamGates() {
      const out = {};
      const add = (id) => {
        for (const x of [].concat(id || [])) if (x) out[x] = true;
      };
      for (const w of (VH.Data && VH.Data.weapons) || []) add(w.shopAfter);
      const g = this.game;
      if (g.activities && g.activities.data) add(g.activities.data.taxiRequires);
      if (VH.Club && VH.Club.VIP_JOB) add(VH.Club.VIP_JOB);
      if (g.worldPickups && g.worldPickups.spots) for (const s of g.worldPickups.spots) add(s.after);
      return out;
    }

    // ------------------------------------------------------ the character
    /** The crowd look as a full Humanoid (jacket = top, trim = top × 0.55), with the cap, long hair and bag. */
    _wearOutfit(look) {
      const g = this.game;
      const p = g.player;
      const L = VH.MPProfile.cleanLook(look);
      const shade = (hex, k) => {
        const c = new THREE.Color(hex).multiplyScalar(k);
        return c.getHex();
      };
      if (!this._jay) this._jay = { model: p.model, name: p.name };
      else if (p.model !== this._jay.model) this._dropOutfit();
      const m = new VH.Humanoid({ skin: L[0], hair: L[1], jacket: L[2], jacketTrim: shade(L[2], 0.55), shirt: L[3], pants: L[4], shoes: L[5] });
      const mat = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, metalness: 0 });
      const head = m.headGroup;
      if (L[6] & 1) {
        const cap = new THREE.SphereGeometry(0.124, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
        cap.scale(0.95, 0.8, 1.02);
        const capMat = mat(shade(L[2], 0.7));
        m._mesh(cap, capMat, head, 0, 0.1, -0.005);
        const brim = new THREE.CylinderGeometry(0.1, 0.1, 0.012, 12, 1, false, -Math.PI / 2, Math.PI);
        brim.scale(1, 1, 1.5);
        m._mesh(brim, capMat, head, 0, 0.105, 0.1);
      }
      if (L[6] & 2) m._mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.22, 12, 1, true, Math.PI * 0.55, Math.PI * 0.9), mat(L[1]), head, 0, 0, -0.02);
      if (L[6] & 4) m._mesh(new THREE.BoxGeometry(0.06, 0.28, 0.22), mat(shade(L[5], 0.5)), m.joints.pelvis, 0.2, 0.02, 0);
      m.onStep = this._jay.model.onStep;
      g.scene.remove(p.model.root);
      g.scene.add(m.root);
      if (p._canopy && p._canopy.parent) p._canopy.parent.remove(p._canopy);
      p._canopy = null;
      p._clearRagdoll && p._clearRagdoll();
      p.model = m;
      m.root.position.copy(p.pos);
    }

    _dropOutfit() {
      const p = this.game.player;
      this.game.scene.remove(p.model.root);
      p.model.root.traverse((o) => {
        if (o.isMesh && o.geometry) o.geometry.dispose();
      });
    }

    _takeOffOutfit() {
      const g = this.game;
      const p = g.player;
      if (!this._jay) return;
      if (p.model !== this._jay.model) {
        if (p._canopy && p._canopy.parent) p._canopy.parent.remove(p._canopy);
        p._canopy = null;
        p._clearRagdoll && p._clearRagdoll();
        this._dropOutfit();
        p.model = this._jay.model;
        g.scene.add(p.model.root);
      }
      p.name = this._jay.name;
      p.model.setVisible(true);
      this._jay = null;
    }

    // -------------------------------------------------- the spawn point
    _spawnSpot() {
      const g = this.game;
      const stops = (VH.FastTravel && VH.FastTravel.STOPS) || [];
      let ax = 0;
      let az = 0;
      let n = 0;
      for (const r of this.puppets.players.values()) {
        if (!r.ring.n) continue;
        const s = r.ring.last;
        ax += s[1];
        az += s[3];
        n++;
      }
      let best = stops.find((s) => s.id === 'civic') || stops[0];
      if (n) {
        ax /= n;
        az /= n;
        let bd = Infinity;
        for (const s of stops) {
          const d = Math.hypot(s.x - ax, s.z - az);
          if (d < bd) {
            bd = d;
            best = s;
          }
        }
      }
      if (!best) {
        const sp = g.layout.spawn;
        return { x: sp.x, z: sp.z, yaw: sp.yaw || 0, name: 'Civic Plaza' };
      }
      const k = (best.kerb || 4) - 1.2;
      // Spread along the kerb by our id, so two joining together don't stand inside each other.
      const t = ((this.id % 8) - 3.5) * 1.3;
      const q = g.safeSpotNear(best.x + best.nx * k - best.nz * t, best.z + best.nz * k + best.nx * t);
      return { x: q.x, y: q.y, z: q.z, yaw: q.yaw, name: best.name };
    }

    // ----------------------------------------------------- welcome, again
    /** The world as the welcome describes it (first time, and after a reconnect). */
    _rewelcome(w, first) {
      const P = this.puppets;
      const oldId = this.id;
      const fresh = !first && (w.world !== this.worldId || (w.id | 0) !== oldId); // a new world (a server restart) or a new id
      this.id = w.id | 0;
      this.worldId = w.world;
      if (this.holdups) this.holdups.welcome(w.hu); // stage 3: hold-ups under way, bags lying about
      if (fresh) {
        // Nothing of the old world carries over: its players' cars go (their nids mean other cars here),
        // the spot generations start again, and our own cars get nids under our new id.
        for (const nid of Array.from(P.vehicles.keys())) {
          const ent = this.world && this.world.ents.get(nid);
          if (ent && !ent.mine && ent.kind === 'c') continue; // street life: kept in place for a moment (MPWorld.rewelcome)
          P.removeVehicle(nid);
        }
        this.spotGen.clear();
        this.claim = null;
        const mine = Array.from(this.owned.values());
        this.owned.clear();
        this.pendingD.clear();
        for (const v of mine) {
          this.descriptors.delete(v.netId);
          v.netId = undefined;
          v._mpSpot = null;
          this._network(v);
        }
      }
      this.label = String(w.label || this.label);
      if (w.clock) this.clockInfo = { h0: +w.clock.h0 || 9, t0: +w.clock.t0 || 0, rate: +w.clock.rate || 1 };
      if (w.weather) this.wx = { s: w.weather.s, from: w.weather.from, at: +w.weather.at || 0 };
      if (!first) this.applyWeather();
      else this._weatherNow();
      const here = new Set();
      const at = +w.now || this.net.serverNow;
      for (const row of w.players || []) {
        if (!Array.isArray(row)) continue;
        const [id, name, look, Prec, Vrec, D, , muteTag] = row;
        if (id === this.id) continue;
        here.add(id);
        P.addPlayer(id, String(name), look, muteTag);
        if (Array.isArray(D)) this.descriptors.set(D[0], D);
        if (Array.isArray(Prec)) P.players.get(id).push(at, Prec);
        if (Array.isArray(Vrec)) P.vehicleRecord(id, at, Vrec, Array.isArray(D) ? D : null);
      }
      for (const id of Array.from(P.players.keys())) if (!here.has(id)) P.removePlayer(id);
      for (const row of w.spots || []) {
        if (!Array.isArray(row)) continue;
        this.spotGen.set(row[0], row[1] | 0);
      }
      // After a reconnect: the server needs our vehicles' descriptors again.
      if (!first) for (const [nid, v] of this.owned) this.pendingD.set(nid, this._descriptor(v, nid));
      // Stage 2: the street life round us, reconciled by nid before anything is sent (§7.7).
      if (this.world) this.world.rewelcome(w, fresh);
      this._readyAt = 0;
    }

    // ---------------------------------------------------- wrappers etc.
    _install() {
      const g = this.game;
      const V = g.vehicles;
      this._offs = [];
      const on = (ev, fn) => this._offs.push(VH.events.on(ev, fn));
      // Getting in: our door opens on every screen, and a spot's vehicle is claimed.
      const begin = V.beginEnter;
      this._beginEnter = begin;
      V.beginEnter = (target) => {
        begin.call(V, target);
        if (this.active && V.entering) this._onBeginEnter(V.entering);
      };
      V.onRemove = (v) => this._onRemove(v);
      on('vehicle:enter', (e) => this._onEnter(e.v));
      on('vehicle:exit', (e) => this._onExit(e.v, e));
      // Up at the door to jump (player.js's door beat): it opens on every screen as on getting in ('en', as ever).
      on('player:doorBeat', (e) => {
        if (this.active && e.phase === 'start' && e.v && e.v.netId && !e.v.puppet) this._ev(['en', e.v.netId, e.side || 1, 0]);
      });
      // Out of a jet on its ejection seat (player.js eject): its canopy goes up on every screen as he comes out.
      on('player:eject', (e) => {
        if (this.active && e.phase === 'fire' && e.v && e.v.netId && !e.v.puppet) this._ev(['en', e.v.netId, e.v.doorSide || 1, 0]);
      });
      on('combat:ray', (e) => this._onRay(e));
      on('explosion', (e) => this._onExplosion(e));
      on('vehicle:smash', (e) => this._onSmash(e));
    }

    _uninstall() {
      const g = this.game;
      if (this._beginEnter) g.vehicles.beginEnter = this._beginEnter;
      this._beginEnter = null;
      g.vehicles.onRemove = null;
      for (const off of this._offs || []) off();
      this._offs = [];
      // Our networked vehicles become ordinary local ones again (the title clears them anyway).
      for (const v of this.owned.values()) v.netId = undefined;
      this.owned.clear();
    }

    // ---------------------------------------------------- our vehicles
    _newNid() {
      this._nidN = (this._nidN % 65535) + 1;
      return this.id * 65536 + this._nidN;
    }

    /** D: [nid, type, color, seed, kindBits, spot, gen]. kindBits: 1 police, the rest a tuned look (tuning.js pack, << 1). */
    _descriptor(v, nid) {
      const s = v._mpSpot;
      const c = v.model && typeof v.model.color === 'number' ? v.model.color : 0;
      const look = v.mods && VH.Tuning ? VH.Tuning.pack(v.mods) << 1 : 0;
      return [nid, v.type, c, v.seed || 0, (v.isPolice ? 1 : 0) | look, s ? s.id : 0, s ? s.gen : 0];
    }

    /** Which spot (and generation) this vehicle stands on, if it is still the spot's own. */
    _spotOf(v) {
      const s = v.spot;
      if (s && s.vehicle === v && s._mpId) return s;
      const f = v.fixedSpot;
      if (f && f.v === v && f._mpId && Math.hypot(v.pos.x - f.x, v.pos.z - f.z) < (f.r || 8)) return f;
      return null;
    }

    _network(v) {
      if (v.netId && this.owned.has(v.netId)) return v.netId;
      if (v.netId && this.world && this.world.takeAsVehicle(v)) {
        // Street life we own (a traffic car we jacked): our vehicle from now on, under the same nid.
        const nid = v.netId;
        this.owned.set(nid, v);
        v.persistent = true;
        const D = this._descriptor(v, nid);
        this.descriptors.set(nid, D);
        this.pendingD.set(nid, D);
        return nid;
      }
      const nid = this._newNid();
      const s = this._spotOf(v);
      if (s) v._mpSpot = { id: s._mpId, gen: this.spotGen.get(s._mpId) || 0, spot: s };
      v.netId = nid;
      this.owned.set(nid, v);
      // Ours from now on: never streamed out by the single-player rules, off any fixed spot.
      v.persistent = true;
      if (v.fixedSpot) {
        if (v.fixedSpot.v === v) v.fixedSpot.v = null;
        v.fixedSpot = null;
      }
      const D = this._descriptor(v, nid);
      this.descriptors.set(nid, D);
      this.pendingD.set(nid, D);
      if (s) {
        this.claim = { spotId: s._mpId, gen: v._mpSpot.gen, nid, v };
        this._ev(['tk', s._mpId, v._mpSpot.gen, nid]);
      }
      return nid;
    }

    _onBeginEnter(e) {
      const v = e.v;
      if (v.puppet) return;
      const nid = this._network(v);
      this._ev(['en', nid, e.side || 1, e.jacked ? 1 : 0]);
      this._lastCar = v;
    }

    _onEnter(v) {
      if (!this.active || v.puppet) return;
      this._network(v);
      v.persistent = true;
    }

    _onExit(v, e) {
      if (!this.active || !v || v.puppet) return;
      v.persistent = true; // getting out recomputes it from missionOwned/keep (vehicles.js): ours stays
      if (v.netId) this._ev(['ex', v.netId, (e && e.side) || 1]);
    }

    _onRemove(v) {
      if (!this.active) return;
      if (v.puppet) {
        if (this.puppets && this.puppets.vehicles.get(v.puppet.nid) === v) this.puppets.vehicles.delete(v.puppet.nid);
        return;
      }
      const nid = v.netId;
      if (nid && this.owned.get(nid) === v) {
        this.owned.delete(nid);
        this.pendingD.delete(nid);
        this._ev(['vg', nid, 'gone']);
      }
    }

    /**
     * Once a second: our cars far from everybody and out of everyone's view go
     * (vg gone), and a respray resends the descriptor.
     */
    _ownedTick() {
      const g = this.game;
      const me = g.player.pos;
      const driving = g.player.vehicle;
      let gone = 0;
      for (const [nid, v] of this.owned) {
        if (v === driving) {
          const D = this.descriptors.get(nid);
          if (D && v.model && typeof v.model.color === 'number' && (v.model.color !== D[2] || (v.mods && VH.Tuning ? VH.Tuning.pack(v.mods) << 1 : 0) !== (D[4] & ~1))) {
            const nd = this._descriptor(v, nid);
            this.descriptors.set(nid, nd);
            this.pendingD.set(nid, nd);
          }
          continue;
        }
        const dMe = Math.hypot(v.pos.x - me.x, v.pos.z - me.z);
        const near = this._nearestOther(v.pos.x, v.pos.z);
        const old = v !== this._lastCar && near > 150 && dMe > 150;
        const far = dMe > 300 && near > 150;
        // (At most 2 a second: the server's rate for vg. The rest go on the next ticks.)
        if ((old || far) && !this.seenByAnyone(v.pos.x, v.pos.y + 1, v.pos.z, 4)) {
          g.vehicles.remove(v); // onRemove sends vg
          if (++gone >= 2) break;
        }
      }
    }

    /** Kerb spots held for another player's car (_onClaim) are free again once it stands in them, or after a while. */
    _heldTick() {
      if (!this.heldSpots.size) return;
      const now = Date.now();
      for (const [s, until] of this.heldSpots) {
        if (!s.vehicle && now < until) continue;
        this.heldSpots.delete(s);
        s.used = !!s.blocked;
      }
    }

    // ---------------------------------------------------------- spots
    /** Content ids for every kerb and fixed spot (docs/dev/MP_DESIGN.md §7.5). */
    _spotIds() {
      if (this._spots) return;
      const V = this.game.vehicles;
      const map = (this._spots = new Map());
      const put = (s, key, i) => {
        let id = fnv(key) || 1;
        if (map.has(id)) id = fnv(key + '|' + i) || 2;
        s._mpId = id;
        map.set(id, s);
      };
      (V.fixedSpots || []).forEach((s, i) => put(s, s.type + '|' + Math.round(s.x * 10) + '|' + Math.round(s.z * 10), i));
      (V.spots || []).forEach((s, i) => put(s, 'p|' + Math.round(s.x * 10) + '|' + Math.round(s.z * 10), i));
    }

    spotById(id) {
      if (!id) return null;
      this._spotIds();
      return this._spots.get(id) || null;
    }

    /** A spot's vehicle of generation `gen` was claimed by `owner` as `nid` (the C event). */
    _onClaim(spotId, gen, owner, nid) {
      const g = this.game;
      if (!spotId) return; // a networked vehicle changing hands: stage 2
      this.spotGen.set(spotId, Math.max(this.spotGen.get(spotId) || 0, gen + 1));
      const c = this.claim;
      if (owner === this.id) {
        if (c && c.spotId === spotId && c.gen === gen && nid !== c.nid && !c.v.removed) {
          // Refused: that generation went to an earlier claim of ours (the server names it), so our copy is a later
          // one. Claim it again at the generation we know now; the first claim of that one still wins.
          c.gen = this.spotGen.get(spotId) || gen + 1;
          if (c.v._mpSpot) c.v._mpSpot.gen = c.gen;
          if (this.descriptors.has(c.nid)) {
            const D = this._descriptor(c.v, c.nid);
            this.descriptors.set(c.nid, D);
            this.pendingD.set(c.nid, D);
          }
          this._ev(['tk', spotId, c.gen, c.nid]);
          return;
        }
        if (c && c.spotId === spotId) this.claim = null;
        return;
      }
      const s = this.spotById(spotId);
      let v = null;
      if (c && c.spotId === spotId && c.gen === gen) {
        // Two of us at the same car: the other one got there first.
        this.claim = null;
        v = c.v;
        const VS = g.vehicles;
        if (VS.entering && VS.entering.v === v) {
          if (VS.entry) VS.entry.abort(VS.entering);
          VS.entering = null;
          g.player.frozen = false;
          g.player.enteringVehicle = false;
        }
        if (g.player.vehicle === v) VS.exitVehicle();
        this.owned.delete(c.nid);
        this.pendingD.delete(c.nid);
        this.descriptors.delete(c.nid);
        v.netId = undefined;
        v._mpSpot = null;
        g.hud.showToast('Someone beat you to it');
      } else if (s) {
        if (s.road) v = s.vehicle;
        else if (s.v && Math.hypot(s.v.pos.x - s.x, s.v.pos.z - s.z) < (s.r || 8)) v = s.v;
        if (v && (v.removed || v.puppet || v.wrecked || v === g.player.vehicle || v.netId)) v = null;
        if (!v && s.road && !s.vehicle && !s.used && !this.puppets.vehicles.has(nid)) {
          // No copy of it here yet: the kerb spot is theirs until their car's puppet stands in it (spawnFromD), so
          // no fresh copy of the next generation is streamed in under their car meanwhile (_heldTick lets it go).
          s.used = true;
          this.heldSpots.set(s, Date.now() + SPOT_HOLD_MS);
        }
      }
      if (!v || v.removed || this.puppets.vehicles.has(nid)) return;
      this.puppets.adopt(v, nid, owner, this.descriptors.get(nid) || null);
    }

    /** Is anyone (us or another player) near enough to a spot, or looking at it, to see a refill pop in? */
    spotWatched(s) {
      return this.seenByAnyone(s.x, (s.y || 0) + 2, s.z, s.r || 8, true);
    }

    /** Within 25 m of any player, or in the view of any other player within 160 m. */
    seenByAnyone(x, y, z, r, othersOnly) {
      if (!othersOnly) {
        const p = this.game.player.pos;
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < 25 || (d < 160 && this.game.isVisible(x, y, z, r))) return true;
      }
      if (!this.puppets) return false;
      for (const o of this.puppets.players.values()) {
        if (!o.ring.n) continue;
        const s = o.ring.last;
        const dx = x - s[1];
        const dz = z - s[3];
        const d = Math.hypot(dx, dz);
        if (d < 25) return true;
        if (d > 160) continue;
        // Their camera's yaw (P[10]) looks along (sin, cos); a wide cone.
        const ya = s[11];
        const dot = (dx * Math.sin(ya) + dz * Math.cos(ya)) / (d || 1);
        if (dot > 0.45) return true;
      }
      return false;
    }

    _nearestOther(x, z) {
      let best = Infinity;
      if (!this.puppets) return best;
      for (const o of this.puppets.players.values()) {
        if (!o.ring.n) {
          if (o.far) best = Math.min(best, Math.hypot(o.far[0] - x, o.far[1] - z));
          continue;
        }
        const s = o.ring.last;
        best = Math.min(best, Math.hypot(s[1] - x, s[3] - z));
      }
      return best;
    }

    // -------------------------------------------------------- events
    _ev(e) {
      if (this.net) this.net.event(e);
    }

    /** A shot on foot (combat.js emits combat:ray for every pellet it traces). */
    _onRay(e) {
      if (!this.active) return;
      const now = performance.now();
      if (now - this._shT < SH_GAP) return;
      this._shT = now;
      const g = this.game;
      const w = g.combat.weapon;
      const m = g.combat._muzzleWorld ? g.combat._muzzleWorld() : g.player.pos;
      const t = e.dist;
      this._ev(['sh', w.id, cm(m.x), cm(m.y), cm(m.z), cm(e.ox + e.dx * t), cm(e.oy + e.dy * t), cm(e.oz + e.dz * t), 0]);
    }

    /** The tank's machine gun and the aircraft guns trace by themselves (tank.js, aircraft.js). */
    vehicleShot(v, weapon, m, x, y, z, hit) {
      if (!this.active) return;
      if (hit && hit.type === 'remote' && this.combat) this.combat.vehicleHit(weapon, hit, x, y, z, m.x, m.z);
      const now = performance.now();
      if (now - this._shT < SH_GAP) return;
      this._shT = now;
      this._ev(['sh', weapon, cm(m.x), cm(m.y), cm(m.z), cm(x), cm(y), cm(z), hit && hit.type === 'world' ? 1 : 0]);
    }

    _ours(src) {
      if (!src) return false;
      if (src === 'player' || src.driver === 'player') return true;
      return !!(src.netId && this.owned && this.owned.get(src.netId) === src);
    }

    _onExplosion(e) {
      if (!this.active || e.mpRemote || !this._ours(e.source)) return;
      // (Ours, not a street car of ours going up by itself: a charge we set before, a rocket, a grenade, §8.4.)
      if (this.combat && (e.source === 'player' || e.source.driver === 'player')) this.combat.endProtection();
      this._ev(['fx', 'x', cm(e.x), cm(e.y), cm(e.z), Math.round((e.power || 1) * 100), this.id]);
    }

    _onSmash(e) {
      if (!this.active || !e.v || e.v !== this.game.player.vehicle) return;
      this._ev(['fx', 's', cm(e.x), cm(e.v.pos.y), cm(e.z), 100, this.id, e.type]);
    }

    /** New entries in combat.thrown that are ours: a projectile everyone else draws (visual only). */
    _watchThrown() {
      const g = this.game;
      const list = g.combat.thrown;
      const pv = g.player.vehicle;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (this._seenThrown.has(t)) continue;
        this._seenThrown.add(t);
        if (t.pos && t.vel && t.w) {
          if (t.owner !== 'player') continue;
          if (this.combat) this.combat.endProtection(); // (a rocket, a grenade: firing ends spawn protection)
          const kind = t.w.projectile && t.w.projectile.model ? t.w.projectile.model : t.w.id;
          this._ev(['pj', kind, cm(t.pos.x), cm(t.pos.y), cm(t.pos.z), dm(t.vel.x), dm(t.vel.y), dm(t.vel.z)]);
        } else if (t.p && t.d) {
          if (!t.owner || (t.owner !== pv && !this._ours(t.owner))) continue;
          const kind = t.owner.kind === 'tank' ? 'shell' : 'airrocket';
          const s = t.speed || 100;
          this._ev(['pj', kind, cm(t.p.x), cm(t.p.y), cm(t.p.z), dm(t.d.x * s), dm(t.d.y * s), dm(t.d.z * s)]);
        }
      }
    }

    // ------------------------------------------------------ the frame
    /** Every frame online (main.js _drawGameplay, and game.advance() for tests). */
    frame(dt) {
      if (!this.active || !this.net) return;
      const g = this.game;
      this._holdState();
      this._capture(dt);
      this._watchThrown();
      this._apply();
      this._clock();
      this._visualsStep(dt);
      if (this.combat) this.combat.frame(dt);
      if (this.holdups) this.holdups.frame();
      this.puppets.update(dt, g.state !== 'photo' && !(g.minimap && g.minimap.isFullOpen) && !(g.phone && g.phone.isOpen));
      if (this.world) this.world.frame(dt);
      this._ownT -= dt;
      if (this._ownT <= 0) {
        this._ownT = 1;
        this._ownedTick();
        this._heldTick();
      }
      if (this.ui) this.ui.frame(dt);
    }

    /** game.mpHold: our own controls are not ours right now (a menu, the map, the phone, photo mode, the chat, a dialog). */
    _holdState() {
      const g = this.game;
      const st = g.state;
      this.away = st === 'paused' || st === 'photo' || !!(g.minimap && g.minimap.isFullOpen) || !!(g.phone && g.phone.isOpen);
      g.mpHold = this.away || this.chatOpen || st === 'dialog' || !!(g.ui && g.ui.dialogOpen);
    }

    /** Teleports and the one-tick flags every frame; the tick rate (docs/dev/MP_DESIGN.md §3.10). */
    _capture(dt) {
      const g = this.game;
      const p = g.player;
      const pos = p.inVehicle ? p.vehicle.pos : p.pos;
      if (Math.hypot(pos.x - this._last.x, pos.z - this._last.z) > 15 || Math.abs(pos.y - this._last.y) > 15) this._tp = (this._tp + 1) & 255;
      this._last.copy(pos);
      if ((p._recoil || 0) > 0.6) this._latch |= 8;
      if ((p._meleeSwing || 0) > 0.9) this._latch |= 16;
      // Knocked about in a skydive (a blast, a blow, a stun): 8192, and 16384 when it threw him to the left
      // (mp-puppets.js plays the tumble or the canopy's swing; older games ignore both bits).
      if (p.skyKnocked) {
        this._latch |= p.skyKnocked < 0 ? 8192 | 16384 : 8192;
        p.skyKnocked = 0;
      }
      const now = Date.now();
      const near = this._nearestOther(pos.x, pos.z);
      const fast = p.inVehicle || Math.hypot(p.vel.x, p.vel.z) > 3 || p.state === 'air';
      let gap;
      if (this.away || near > ALONE) gap = fast && near < ALONE ? 200 : 500;
      else if (fast || near < NEAR || this.net.out.ev.length) gap = 100;
      else gap = 200;
      if (!this.net.out.ev.length && Math.hypot(p.vel.x, p.vel.z) < 0.05 && !p.inVehicle && p.state === 'ground') gap = Math.max(gap, 500);
      if (now - this._readyAt >= gap - 5 || this.net.out.ev.length || this.pendingD.size || (this.world && this.world.wantsSend(now) && now - this._readyAt >= 95)) {
        this._readyAt = now;
        this.net.ready = true;
      }
    }

    /** Write P, V and the descriptors not yet acknowledged into the outgoing record. */
    _fill() {
      const g = this.game;
      const p = g.player;
      const P = this.P;
      const v = p.inVehicle ? p.vehicle : null; // (a passenger's is someone else's car: its puppet)
      const pos = p.pos;
      P[0] = cm(pos.x);
      P[1] = cm(pos.y);
      P[2] = cm(pos.z);
      P[3] = mrad(p.heading);
      P[4] = dm(p.vel.x);
      P[5] = dm(p.vel.z);
      P[6] = dm(p.vel.y);
      let mode = 0;
      let extra = 0;
      const car = g.carnival && g.carnival.session;
      if (v) mode = p.passengerOf ? 6 : 5;
      else if (g.vehicles.entering || p.enteringVehicle) mode = 7;
      else if (p.state === 'dead') mode = 4;
      else if (p.state === 'knocked') mode = 3;
      else if (car && car.def && car.def.kind === 'ride') mode = 9;
      else if (p.frozen || g.frozenControls) mode = 8;
      else if (p.state === 'climb') {
        mode = 2;
        extra = p.climb ? Math.round(clamp(p.climb.t, 0, 1) * 100) : 0;
      } else if (p.parachute && p.parachute.open) {
        // The canopy (mode 10), with its steering and brakes in extra; freefall is mode 1 with the dive and bank
        // (skydive.js packWire: older games ignore extra in these modes and show a plain fall or canopy).
        mode = 10;
        extra = VH.Skydive.packWire(p.parachute.steer, p.parachute.brake);
      } else if (p.state === 'air') {
        mode = 1;
        if (p.parachute) extra = VH.Skydive.packWire(p.parachute.dive, p.parachute.bank);
        // (Wings spread: wingsuit.js packWire, over the skydive's range: an older game shows a plain fall.)
        const wg = p.parachute && p.parachute.wing;
        if (wg && wg.on && VH.Wingsuit) extra = VH.Wingsuit.packWire(wg.gam, wg.roll);
      }
      if (p.dancing) extra = p.dancing.style | 0;
      P[7] = mode;
      let fl = this._latch;
      if (p.crouched) fl |= 1;
      if (p.sprinting) fl |= 2;
      if (p.aiming) fl |= 4;
      if (g.combat.reloading) fl |= 32;
      if (this.away) fl |= 64;
      if (this.chatOpen) fl |= 128;
      if (p.state === 'knocked' && p._thrown) fl |= 512;
      if (p.dancing) fl |= 1024;
      if (this.combat && this.combat.protectedNow) fl |= 256;
      if (g._arresting) fl |= 2048; // hands up: the police have us (§8.7)
      if (p.state === 'swim') fl |= 32768; // swimming (swim.js): others draw the stroke (mp-puppets.js); older games see him wading
      P[8] = fl;
      P[9] = mrad(g.cameraRig.pitch || 0);
      P[10] = mrad(g.cameraRig.yaw || 0);
      P[11] = g.combat.weapon.id;
      P[12] = Math.round(clamp(p.health, 0, 100));
      P[13] = Math.round(clamp(p.armor, 0, 100));
      P[14] = v && v.netId ? v.netId : 0;
      P[15] = this._tp;
      P[16] = extra;
      P[17] = g.police ? g.police.level | 0 : 0;
      const o = this.net.out;
      o.p = P;
      // Our car or boat: the one we are in, else the one we just got out of while it still moves (a boat left at
      // speed drifts on for a few seconds: others see it slow and stop where it really is) and a moment more.
      let sv = v && v.netId && !v.puppet ? v : null;
      if (sv) sv._mpDriftAt = Date.now();
      else if (!p.passengerOf) sv = this._driftingV();
      o.v = sv ? this._fillV(sv) : 0;
      if (this.world) this.world.fill(o);
      if (this.pendingD.size) {
        const d = o.d || (o.d = {});
        for (const k of Object.keys(d)) if (!this.pendingD.has(+k)) delete d[k];
        for (const [nid, D] of this.pendingD) d[nid] = D;
      } else o.d = null;
    }

    /** The vehicle we last drove, ours still, while it moves on without us (and 1.5 s after it stops). */
    _driftingV() {
      const lv = this.game.vehicles.lastPlayerCar;
      if (!lv || lv.removed || lv.puppet || !lv.netId || this.owned.get(lv.netId) !== lv) return null;
      const now = Date.now();
      if (lv.speed > 0.2 || Math.abs(lv.vel.y) > 0.5) lv._mpDriftAt = now;
      return lv._mpDriftAt && now - lv._mpDriftAt < 1500 ? lv : null;
    }

    _fillV(v, out) {
      const V = out || this.V;
      V.length = 0;
      let fl = 0;
      if (v.lightsOn) fl |= 1;
      if (v.siren) fl |= 2;
      if (v.horn) fl |= 4;
      if (v.braking) fl |= 8;
      if (v.reversing) fl |= 16;
      if (v.input.handbrake) fl |= 32;
      if (v.input.boost && v.boostFx > 0.5) fl |= 64;
      if (v.burning > 0) fl |= 128;
      if (v.wrecked) fl |= 256;
      if (v.grounded) fl |= 512;
      if (v.flying) fl |= 1024;
      if (v.gearDown) fl |= 2048;
      V.push(v.netId, cm(v.pos.x), cm(v.pos.y), cm(v.pos.z), mrad(v.yaw), mrad(v.pitch || 0), mrad(v.roll || 0),
        dm(v.vel.x), dm(v.vel.z), dm(v.vel.y), mrad(v.steer || 0), Math.round(clamp(v.input.accel || 0, -1, 1) * 100), fl, Math.round(clamp(v.health / 10, 0, 100)));
      if (v.isBike) V.push(mrad(v.lean || 0), mrad(v.wheelie || 0), mrad(v.stoppie || 0), Math.round(clamp(v.fallen || 0, 0, 1) * 100));
      else if (v.kind === 'tank') V.push(mrad(v.turretYaw || 0), mrad(v.gunPitch || 0));
      else if (v.kind === 'plane') V.push(Math.round(clamp(v.throttle || 0, 0, 1) * 100), Math.round(clamp(v.flaps || 0, 0, 1) * 100));
      else if (v.kind === 'heli') V.push(Math.round(clamp(v.rotorRpm || 0, 0, 1) * 100));
      return V;
    }

    /** What the server sent since the last frame. */
    _apply() {
      const net = this.net;
      if (!net || !this.puppets) return;
      const box = net.inbox;
      if (!box.length) return;
      for (let i = 0; i < box.length; i++) this._applyOne(box[i]);
      box.length = 0;
    }

    _applyOne(m) {
      const P = this.puppets;
      const env = +m.at || this.net.serverNow;
      if (m.d && typeof m.d === 'object') {
        for (const k of Object.keys(m.d)) {
          const D = m.d[k];
          if (!Array.isArray(D) || D.length < 2) continue;
          this.descriptors.set(D[0], D);
          const v = P.vehicles.get(D[0]);
          if (v && typeof D[2] === 'number' && v.model && v.model.color !== D[2] && v.model.setColor) v.model.setColor(D[2]);
          if (v && VH.Tuning && typeof D[4] === 'number' && (D[4] >> 1) !== (v._mpLook || 0)) VH.Tuning.lookOnline(v, D[4] >> 1, D[2]); // (a tuned look: tuning.js)
        }
      }
      if (Array.isArray(m.ev)) for (const e of m.ev) if (Array.isArray(e)) this._event(e);
      // The server took these (before what it says about them in the same message: an 'e-' for one of
      // them hands over something it has, not something made in the hand-over window).
      if (Array.isArray(m.da)) {
        for (const nid of m.da) {
          this.pendingD.delete(nid);
          if (this.world) this.world.onAck(nid);
        }
      }
      if (this.world) this.world.apply(m, env);
      if (Array.isArray(m.p)) {
        for (const row of m.p) {
          if (!Array.isArray(row)) continue;
          const r = P.players.get(row[0]);
          if (!r) continue;
          const hasAt = row[1] > 1e11;
          r.push(hasAt ? row[1] : env, hasAt ? row.slice(2) : row.slice(1));
        }
      }
      if (Array.isArray(m.v)) {
        for (const row of m.v) {
          if (!Array.isArray(row)) continue;
          const hasAt = row[2] !== undefined && row[1] > 1e11;
          const V = hasAt ? row.slice(2) : row.slice(1);
          if (!V.length || this.owned.has(V[0])) continue;
          if (this.world) this.world.onVehicleRecord(V[0]);
          P.vehicleRecord(row[0], hasAt ? row[1] : env, V);
        }
      }
      if (Array.isArray(m.far)) {
        for (const row of m.far) {
          const r = Array.isArray(row) ? P.players.get(row[0]) : null;
          if (!r) continue;
          r.far = [row[1] / 100, row[2] / 100, (row[3] || 0) / 1000, row[4] | 0];
          r.ring.clear();
          r.lastAt = 0;
        }
      }
    }

    /** One event: relayed ones are [code, fromId, …args]; server-made ones [CODE, …args]. */
    _event(e) {
      const P = this.puppets;
      const g = this.game;
      const ui = this.ui;
      const code = e[0];
      switch (code) {
        case 'c': {
          if (this.isMuted(e[1]) || !this.prefs.chat) return;
          const r = P.players.get(e[1]);
          if (e[1] === this.id) ui.chatLine(this.name, String(e[2] || ''), this._myColor());
          else if (r) ui.chatLine(r.name, String(e[2] || ''), r.color);
          return;
        }
        case 'J': {
          if (e[1] === this.id) return;
          const r = P.addPlayer(e[1], String(e[2]), e[3], e[6]);
          if (e[4]) r.build = String(e[4]);
          ui.system(r.name + (e[5] ? ' is back' : ' joined'));
          return;
        }
        case 'L': {
          const r = P.players.get(e[1]);
          if (!r) return;
          ui.system(r.name + (e[2] === 'timeout' ? ' lost connection' : e[2] === 'kicked' ? ' was disconnected' : ' left'));
          // The mute stays: it is kept by the player's mute tag, which they keep when they come back.
          P.removePlayer(e[1]);
          return;
        }
        case 'R': {
          if (e[1] === this.id) {
            this.name = String(e[2]);
            g.player.name = this.name;
            this._castName(this.name);
            ui.system('You are now ' + this.name);
            return;
          }
          const r = P.players.get(e[1]);
          if (r) {
            ui.system(r.name + ' is now ' + e[2]);
            P.rename(e[1], String(e[2]));
          }
          return;
        }
        case 'W':
          this.wx = { s: e[1], from: g.weather ? g.weather.state : 'clear', at: this.net.serverNow, blend: +e[2] || WEATHER_BLEND };
          if (g.state !== 'photo') this.applyWeather();
          return;
        case 'S':
          ui.system(String(e[1] || ''));
          return;
        case 'C':
          // A player's own vehicle changing hands (a car-jack, §8.5).
          if (!e[1] && this.combat && !(this.world && this.world.ents.has(e[4])) && this.combat.onHandOver(e[3] | 0, e[4])) return;
          // (The spot moves on to its next generation whoever handles the claim: our own street-life claim of a
          // bumped spot car too, which mp-world.js answers alone. Else our next copy there would claim a spent one.)
          if (e[1]) this.spotGen.set(e[1], Math.max(this.spotGen.get(e[1]) || 0, (e[2] | 0) + 1));
          if (this.world && this.world.onClaim(e[1], e[2] | 0, e[3] | 0, e[4])) return;
          this._onClaim(e[1], e[2] | 0, e[3] | 0, e[4]);
          return;
        case 'hi':
        case 'kn':
        case 'jk':
        case 'rd':
        case 'cr':
        case 'ry':
          // Stage 2: for something we own, or for us (mp-world.js).
          if (this.world) this.world.event(e);
          return;
        case 'en':
        case 'ex': {
          const v = P.vehicles.get(e[2]);
          const E = g.vehicles.entry;
          if (!v || !E || v.type === 'albatross') return;
          if (code === 'ex') E.exitDoor(v, e[3] || 1);
          else {
            const d = E.door(v, e[3] || 1);
            if (d) {
              d.target = 1;
              d.closeIn = 0.8;
            }
          }
          return;
        }
        case 'vg':
          if (!this.owned.has(e[2])) P.removeVehicle(e[2]);
          return;
        case 'sh':
          this._remoteShot(e);
          return;
        case 'pv':
          if (this.combat) this.combat.onPv(e);
          return;
        case 'K':
          if (this.combat) this.combat.onK(e);
          return;
        case 'H':
        case '$':
          if (this.holdups) this.holdups.event(e);
          return;
        case 'pj':
          this._remoteProjectile(e);
          return;
        case 'fx':
          this._remoteFx(e);
          return;
        default:
          // K, O, H, $ and the stage-2/3 events: later stages.
          return;
      }
    }

    _myColor() {
      const L = VH.MPProfile.cleanLook(this.profile.look);
      return '#' + L[2].toString(16).padStart(6, '0');
    }

    // --------------------------------------------- what others did, drawn here
    _remoteShot(e) {
      const g = this.game;
      if (e[1] === this.id) return;
      const ox = e[3] / 100, oy = e[4] / 100, oz = e[5] / 100;
      const hx = e[6] / 100, hy = e[7] / 100, hz = e[8] / 100;
      // Stage 2: our people near the shot run, as from our own (others' people are puppets: their owners do the same).
      if (this.world && g.crowd) g.crowd.threat(ox, oz, 30, 'gun');
      const cam = g.renderer.camera.position;
      if (Math.hypot(ox - cam.x, oz - cam.z) > 320) return;
      const w = VH.Combat && VH.Combat.def(e[2]);
      g.fx.tracer(ox, oy, oz, hx, hy, hz, { width: w && w.slot === 'sniper' ? 0.05 : 0.03 });
      g.fx.muzzle(ox, oy, oz, false);
      const l = Math.hypot(hx - ox, hy - oy, hz - oz) || 1;
      g.fx.impact(hx, hy, hz, -(hx - ox) / l, -(hy - oy) / l, -(hz - oz) / l, 'concrete');
      const fb = g.vehicleFeedback;
      if (g.audio.gunshot && fb) {
        const sound = e[2] === 'tankmg' || e[2] === 'airgun' ? 'autocannon' : (w && w.sound) || 'pistol';
        const d = Math.hypot(ox - cam.x, oz - cam.z);
        g.audio.gunshot(sound, fb._pan(ox, oz), fb._gain(ox, oz, 30), d > 120 ? 1 : 0, { noMech: true });
      }
    }

    _remoteProjectile(e) {
      if (e[1] === this.id) return;
      const g = this.game;
      const cam = g.renderer.camera.position;
      const x = e[3] / 100, y = e[4] / 100, z = e[5] / 100;
      if (Math.hypot(x - cam.x, z - cam.z) > 400 || this._visuals.length > 24) return;
      this._visuals.push(new Visual(g, String(e[2]), x, y, z, e[6] / 10, e[7] / 10, e[8] / 10));
    }

    _remoteFx(e) {
      if (e[1] === this.id) return;
      const g = this.game;
      const kind = e[2];
      const x = e[3] / 100, y = e[4] / 100, z = e[5] / 100;
      const scale = (e[6] || 100) / 100;
      if (kind === 'x') {
        const cam = g.renderer.camera.position;
        if (Math.hypot(x - cam.x, z - cam.z) > 400) return;
        // The blast as you'd see and hear it, and its push and damage to what this game owns (§7.6):
        // its people, its street cars, our own car (others' things are puppets and ignore it).
        if (this.combat) this.combat.remoteBlast(x, y, z, scale, e[7] | 0);
        if (this.world) this.world.remoteBlast(x, y, z, scale);
        else {
          g.fx.explosion(x, y, z, scale);
          const fb = g.vehicleFeedback;
          if (g.audio.explosion && fb) g.audio.explosion(clamp(scale, 0.15, 1), fb._pan(x, z), fb._gain(x, z, 45));
          g.cameraRig.addShake(clamp(1.3 - Math.hypot(x - cam.x, z - cam.z) / 60, 0, 1));
        }
        for (const vis of this._visuals) if (!vis.done && Math.hypot(vis.pos.x - x, vis.pos.z - z) < 8) vis.end();
        return;
      }
      if (kind === 'f') {
        g.fx.fireAt(x, y, z, 6, scale);
        return;
      }
      if (kind === 's') {
        // A street prop their car knocked over: the same one falls here.
        const type = e[8];
        const src = this._driven(e[1]);
        let best = null;
        let bd = 0.8;
        g.physics.query(x - 0.8, z - 0.8, x + 0.8, z + 0.8, (col) => {
          if (col.disabled || col.propType !== type) return;
          const d = Math.hypot(col.cx - x, col.cz - z);
          if (d < bd) {
            bd = d;
            best = col;
          }
        });
        if (!best) return;
        best.disabled = true;
        best.flags = 0;
        g.world.props.smash(best, src || { vel: { x: 0, y: 0, z: 0 }, pos: { x, y, z } });
      }
    }

    /** The vehicle player `id` is driving, as a puppet here (or null). */
    _driven(id) {
      const r = this.puppets.players.get(id);
      return r && r.vnid ? this.puppets.vehicles.get(r.vnid) || null : null;
    }

    _visualsStep(dt) {
      const L = this._visuals;
      for (let i = L.length - 1; i >= 0; i--) {
        L[i].step(dt);
        if (L[i].done) {
          L[i].dispose();
          L.splice(i, 1);
        }
      }
    }

    // --------------------------------------------------------- clock
    /** The server's clock, minus the interpolation delay: when remote things are drawn. */
    renderTime() {
      return (this.net ? this.net.serverNow : Date.now()) - 120;
    }

    /** One game hour per real minute, from the world's epoch; nothing local moves it (photo mode aside). */
    _clock(force) {
      const g = this.game;
      if (!this.clockInfo || (g.state === 'photo' && !force)) return;
      const c = this.clockInfo;
      const now = this.net ? this.net.serverNow : Date.now();
      const h = (((c.h0 + ((now - c.t0) / 60000) * c.rate) % 24) + 24) % 24;
      const env = g.environment;
      env.clockRunning = false;
      env.freeTime = true;
      env.setTime(h);
      env.freeTime = false;
      if (force || Math.abs((this._nightAt || 0) - h) > 0.02) {
        this._nightAt = h;
        g.world.setNightFactor(env.shared.uWindowGlow.value);
      }
    }

    _weatherNow() {
      this.applyWeather();
    }

    /** The server's weather, with the part of its 35 s blend still to go. */
    applyWeather() {
      const g = this.game;
      const w = this.wx;
      if (!w || !g.weather || !g.weather.netState) return;
      const len = w.blend || WEATHER_BLEND;
      const gone = ((this.net ? this.net.serverNow : Date.now()) - (w.at || 0)) / 1000;
      const left = len - gone;
      g.weather.netState(w.s, left > 0.05 ? left : 0.05, left > 0.05 ? w.from : null);
    }

    /** main.js closePhoto(): the server's weather back (photo mode put back the one it found). */
    onPhotoClosed() {
      if (!this.active) return;
      this.applyWeather();
      this._clock(true);
    }

    // ------------------------------------------------ the pause rule
    /**
     * A held screen (the pause menu, the map, the phone, photo mode): our game
     * keeps simulating everything it owns, with our hands held (input.held).
     */
    background(dt, how) {
      if (!this.active) return;
      const g = this.game;
      const input = g.input;
      input.held = true;
      try {
        g._simulate(dt, true);
        if (g.combat) g.combat.update(dt);
        g._waterRescue(dt);
      } finally {
        input.held = false;
      }
      if (how === 'paused') {
        g._drawGameplay(dt, false); // runs mp.frame inside
        return;
      }
      const alpha = g._acc / (1 / 60);
      const sdt = dt * g.timeScale;
      g.vehicles.update(sdt, alpha, g.player.pos);
      g.player.updateVisual(sdt, alpha, g.cameraRig.pitch);
      g.world.update(sdt, g.renderer.camera.position);
      g.environment.update(sdt, g.player.renderPos);
      g.traffic.update(sdt, g.player.pos);
      g.crowd.update(sdt, g.player.pos);
      g.police.update(sdt);
      if (g.activities) g.activities.update(sdt);
      if (g.club) g.club.update(sdt);
      for (const s of g.systems) if (!s.mpOff) s.update(sdt);
      g.vehicleFeedback.update(sdt);
      g.fx.update(sdt, g.renderer.camera, g.renderer.height || window.innerHeight);
      this.frame(dt);
    }

    /** A ui dialog is up: our grenades still fly (combat.update under held hands). */
    heldCombat(dt) {
      if (!this.active) return;
      const input = this.game.input;
      input.held = true;
      try {
        this.game.combat.update(dt);
      } finally {
        input.held = false;
      }
    }

    onPause() {
      if (this.ui) this.ui.onPause();
    }

    onResume() {
      if (this.ui) this.ui.onResume();
    }

    /** The Esc that closed the chat box also ended pointer lock: don't open the pause menu for it. */
    keepLock() {
      if (!this.active) return false;
      if (this.chatOpen || performance.now() - this._chatClosedAt < 500) {
        this.game.hud.showToast('Click the game to capture the mouse');
        return true;
      }
      return false;
    }

    /** T (the Daytime keys) or Enter: the chat box. */
    openChat() {
      if (!this.active || !this.ui) return;
      this.ui.openChat();
    }

    sendChat(text) {
      this._ev(['c', text]);
    }

    onStartPlaying() {
      const g = this.game;
      g.environment.clockRunning = false;
      if (!this._tipShown) {
        this._tipShown = true;
        const k = g.input.labelFor('daytime');
        g.hud.notify({ title: 'Vicehaven Online', text: (k && k !== '—' ? k : 'Enter') + ' to talk · hold L for players · Esc opens the menu, but the world doesn\'t stop. Too dark? Settings → Graphics → Night brightness.', icon: '☀', duration: 9000 });
      }
    }

    // ----------------------------------------------- knocked out, cars
    /** Knocked out: after the same 5 s, patched up at the nearest hospital for $50 (docs/dev/MP_DESIGN.md §5.12). */
    respawnTick() {
      const g = this.game;
      const p = g.player;
      if (!(p.isDead && !g.challenges.active && p.deadTime > 4.5)) return;
      g.hud.setFade(1, 400);
      if (p.deadTime <= 5.1) return;
      g.police.reset();
      // Let go of whatever was holding us (the gun-shop card, a script).
      if (g.gunShops && g.gunShops.open) g.gunShops._closeCard();
      p.frozen = false;
      p.keepPresses = false;
      g.frozenControls = false;
      g.interaction.enabled = true;
      const h = (this.combat && this.combat.hospital(p.pos.x, p.pos.z, this._hospitals())) || this._hospital(p.pos.x, p.pos.z);
      p.respawn();
      const s = g.safeSpotNear(h.x, h.z);
      p.teleport(s.x, s.z, s.yaw, s.y);
      const fee = Math.min(p.money, RESPAWN_FEE);
      p.money -= fee;
      if (fee) VH.events.emit('money:changed', { delta: -fee, reason: 'hospital' });
      const ammo = Object.assign({}, g.combat.ammo);
      if (g.combat) g.combat.onHospital();
      Object.assign(g.combat.ammo, ammo);
      g.cameraRig.snapBehind(p);
      g.hud.setFade(0, 900);
      g.hud.notify({ title: 'Patched up', text: 'Patched up at ' + h.name + '. ' + VH.util.formatMoney(fee) + ' for the paramedics.', icon: '✚', duration: 6000 });
      if (this.combat) this.combat.respawned();
    }

    _hospital(x, z) {
      const out = this._hospitals();
      let best = null;
      let bd = Infinity;
      for (const p of out) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      if (best) return best;
      const sp = this.game.layout.spawn;
      return { x: sp.x, z: sp.z, name: 'Civic Plaza' };
    }

    /** Every hospital front (places.js). */
    _hospitals() {
      const pl = this.game.places;
      const out = [];
      const seen = new Set();
      const consider = (p) => {
        if (!p || seen.has(p) || p.kind !== 'hospital_front') return;
        seen.add(p);
        out.push(p);
      };
      if (pl) {
        for (const id of Object.keys(pl.defs || {})) if (pl.defs[id] && pl.defs[id].kind === 'hospital_front') consider(pl.get(id));
        for (const p of pl.map.values()) consider(p);
      }
      return out;
    }

    /** main.js resetCars() online: only what our game owns and nobody else can see; never puppets. */
    resetCars() {
      const g = this.game;
      const keep = g.player.vehicle || null;
      if (g.police) g.police.reset();
      for (const v of g.vehicles.list.slice()) {
        if (v === keep || v.puppet) continue;
        if (v.netId && this.seenByAnyone(v.pos.x, v.pos.y + 1, v.pos.z, 4, true)) continue;
        g.vehicles.remove(v);
      }
      if (keep && keep.repair) keep.repair();
      g.vehicles.lastPlayerCar = keep;
      for (const s of g.vehicles.spots || []) {
        if (s.vehicle && !s.vehicle.removed) continue;
        s.vehicle = null;
        s.used = !!s.blocked || g.vehicles.list.some((v) => Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < 6);
      }
      g.vehicles._streamTimer = 0;
      const at = g.player.pos;
      if (g.traffic && g.traffic.repopulate) g.traffic.repopulate(at.x, at.z);
      VH.events.emit('cars:reset', {});
    }

    onDied(e) {
      return this.combat ? this.combat.onDied(e) : false; // (another player's doing: our own words for it)
    }

    // ------------------------------------------------------- other hooks
    /** Push our body out of other players' (main.js dynamicResolver). */
    resolvePlayer(pos, r, y0) {
      if (!this.puppets) return;
      for (const o of this.puppets.players.values()) {
        if (!o.visible || o.mode === 5 || o.mode === 6 || o.mode >= 3 && o.mode <= 4) continue;
        if (Math.abs(o.pos.y - y0) > 1.2) continue;
        const dx = pos.x - o.pos.x;
        const dz = pos.z - o.pos.z;
        const min = r + 0.3;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        pos.x += (dx / d) * (min - d);
        pos.z += (dz / d) * (min - d);
      }
    }

    /** Remote players on the minimap and the map (type 'online': minimap.js, mapview.js). */
    blips(out) {
      if (!this.puppets) return;
      for (const r of this.puppets.players.values()) {
        let b = this._blips.get(r.id);
        if (!b) this._blips.set(r.id, (b = { x: 0, z: 0, type: 'online', heading: 0, label: '', letter: '', color: '' }));
        if (r.ring.n) {
          b.x = r.pos.x;
          b.z = r.pos.z;
          b.heading = r.mode === 5 && r.vnid && this.puppets.vehicles.get(r.vnid) ? this.puppets.vehicles.get(r.vnid).yaw : r.heading;
        } else if (r.far) {
          b.x = r.far[0];
          b.z = r.far[1];
          b.heading = r.far[2];
        } else continue;
        b.label = r.name;
        b.letter = r.name.charAt(0).toUpperCase();
        b.color = r.color;
        b.flash = r.heat > 0;
        out.push(b);
      }
      for (const id of this._blips.keys()) if (!this.puppets.players.has(id)) this._blips.delete(id);
    }

    /**
     * Mutes are kept by the server's mute tag (J and welcome rows), which a player keeps when their Wi-Fi
     * drops or they close the tab and rejoin, and which means nothing in another world, so a mute never
     * lands on someone else after a restart (MP-CHECK-1 #4). A server without tags: by world and id.
     */
    _muteKey(id) {
      const r = this.puppets && this.puppets.players.get(id);
      if (!r) return null;
      return r.muteTag ? 't:' + r.muteTag : 'id:' + this.worldId + ':' + id;
    }

    isMuted(id) {
      const k = this._muteKey(id);
      return !!k && this.muted.has(k);
    }

    toggleMute(id) {
      const k = this._muteKey(id);
      if (!k) return false;
      if (this.muted.has(k)) this.muted.delete(k);
      else this.muted.add(k);
      return this.muted.has(k);
    }

    /** Everyone in this world, for the list (hold L) and the Players pane. */
    roster() {
      const out = [{ id: this.id, name: this.name, color: this._myColor(), me: true, away: this.away, typing: this.chatOpen, heat: this.game.police ? this.game.police.level : 0 }];
      if (this.puppets) {
        for (const r of this.puppets.players.values()) {
          out.push({ id: r.id, name: r.name, color: r.color, me: false, away: !!(r.flags & (64 | 4096)), typing: !!(r.flags & 128), heat: r.heat, muted: this.isMuted(r.id), build: r.build });
        }
      }
      return out;
    }
  }

  /** A thrown or launched thing someone else made: drawn in flight (its blast comes as an fx event). */
  class Visual {
    constructor(game, kind, x, y, z, vx, vy, vz) {
      this.game = game;
      this.kind = kind;
      this.pos = new THREE.Vector3(x, y, z);
      this.vel = new THREE.Vector3(vx, vy, vz);
      this.t = 0;
      this.done = false;
      this.rocket = kind === 'shell' || kind === 'airrocket' || kind === 'rocket';
      const w = VH.Combat && VH.Combat.def(kind);
      this.gravity = this.rocket ? 0 : w && w.projectile ? w.projectile.gravity || 0 : 14;
      this.life = this.rocket ? 6 : w && w.fuse ? w.fuse + 0.5 : 5;
      const model = this.rocket ? 'rocket' : w && w.projectile && w.projectile.model ? w.projectile.model : kind;
      let mesh = null;
      try {
        mesh = VH.WeaponModels && (kind !== 'shell' && kind !== 'airrocket') ? VH.WeaponModels.build(model) : null;
      } catch (e) {
        mesh = null;
      }
      if (!mesh) mesh = new THREE.Mesh(Visual.geo || (Visual.geo = new THREE.SphereGeometry(0.09, 8, 6)), Visual.mat || (Visual.mat = new THREE.MeshStandardMaterial({ color: 0x3a3d36, roughness: 0.6 })));
      this.mesh = mesh;
      mesh.position.copy(this.pos);
      game.scene.add(mesh);
      this._stuck = false;
    }

    step(dt) {
      if (this.done) return;
      const g = this.game;
      this.t += dt;
      if (this.t > this.life) {
        this.end();
        return;
      }
      if (this._stuck) return;
      this.vel.y -= this.gravity * dt;
      const sp = this.vel.length();
      if (sp > 1e-3) {
        const dx = this.vel.x / sp, dy = this.vel.y / sp, dz = this.vel.z / sp;
        const hit = g.physics.raycast(this.pos.x, this.pos.y, this.pos.z, dx, dy, dz, sp * dt, { flags: VH.COLLIDE.SOLID });
        if (hit) {
          this.pos.set(this.pos.x + dx * hit.t, this.pos.y + dy * hit.t, this.pos.z + dz * hit.t);
          if (this.rocket) {
            this.end();
            return;
          }
          this.vel.multiplyScalar(0);
          this._stuck = true;
        } else this.pos.addScaledVector(this.vel, dt);
        if (this.rocket && g.fx.rocketTrail) g.fx.rocketTrail(this.pos.x, this.pos.y, this.pos.z, -dx, -dy, -dz);
      }
      this.mesh.position.copy(this.pos);
      if (sp > 0.5) this.mesh.lookAt(this.pos.x + this.vel.x, this.pos.y + this.vel.y, this.pos.z + this.vel.z);
    }

    end() {
      this.done = true;
    }

    dispose() {
      this.done = true;
      if (this.mesh && this.mesh.parent) this.mesh.parent.remove(this.mesh);
    }
  }

  MPSession.Visual = Visual;
  VH.MPSession = MPSession;
})();
