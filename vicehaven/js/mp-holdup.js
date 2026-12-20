/*
 * mp-holdup.js — Multiplayer, stage 3: shop hold-ups together (VH.MPHoldups = game.mp.holdups).
 * docs/dev/MP_DESIGN.md §8.6; docs/MULTIPLAYER.md "Trouble together".
 *
 * Made by MPSession.start() and dropped by quit(); nothing here exists in single player.
 *
 * One robber a shop: the server keeps a lock per shop (`hu` lock → `H` start, or busy). The robber's
 * game runs the hold-up as in single player (holdup.js) and tells the others what its clerk, till,
 * safe and alarm are doing (`hu` st, 4 a second at most, to players near). Every other game poses its
 * own clerk of that shop the same way (same place, same look: he is each game's own scenery, and the
 * till drawer, the safe door and the alarm bell follow the robber's state), so nobody sees two clerks.
 *   - Joining in: covering that clerk (the robber's own test, stores._covering) keeps him working for
 *     the robber and puts you in the crew (`hu` crew).
 *   - Interfering: hurting him on your screen hurts the robber's clerk (`hu` hit; 0 = a warning shot
 *     in the shop); while someone else robs the shop, your own copy of him can't die on your screen.
 *   - The cash: every bag (and the opened safe) is announced (`hu` bag) and drawn on every screen; the
 *     first to walk over it claims it (`bc`); the server pays (`$`): a crew member's bag is shared by the
 *     crew near the shop, anyone else's is all theirs. Nobody's game pays itself.
 *   - The heat: the robber's police reports go to the crew too (`hu` heat).
 */
(function () {
  'use strict';

  const VH = window.VH;

  const PHASES = ['hands', 'till', 'throw', 'thrown', 'safeWalk', 'safeDial', 'safeOpen', 'safeTaken']; // server/protocol.mjs HOLDUP_PHASES
  const LOCK_ASK = 1000; // ms between asking for a shop's lock
  const CREW_PING = 450; // ms between "I'm covering him" while we do
  const COVER_MS = 700; //  a crew member's cover keeps the robber's clerk working this long
  const ST_GAP = 250; //    ms between shop states sent
  // Bag ids are ours alone (two robbers of one shop must not share a key): our player id × BAG_SPAN
  // plus a count, with SAFE_BAG added for a safe's cash.
  const BAG_SPAN = 4096;
  const SAFE_BAG = 2048;
  const isSafe = (bagId) => bagId % BAG_SPAN >= SAFE_BAG;
  const BAG_REDRAW = 70; // m: a bag put away when we went further than holdup.js PROPS_FAR (80) is drawn again this near

  const cm = (m) => Math.round(m * 100);

  class MPHoldups {
    constructor(session) {
      this.s = session;
      this.game = session.game;
      this.locks = new Map(); // storeId → { owner, crew: Set, st: {phase, fill, safe, bits}, cover: Map(id → ms) }
      this.bags = new Map(); //  'storeId|bagId' → { storeId, bagId, amount, drop, safe }
      this._ask = new Map(); //  storeId → ms we last asked for the lock
      this._crewAt = 0;
      this._stAt = 0;
      this._stKey = '';
      this._bagN = 0;
      this._bagScan = 0;
      this._claim = null; //     { key, at }: our claim waiting for its answer
      this._hitAt = 0;
      this._posed = new Map(); // storeId → the local clerk we are posing for someone else's hold-up
      this._offs = [
        VH.events.on('agent:hurt', (e) => this._hurt(e)),
        VH.events.on('agent:died', (e) => this._hurt(e)),
        VH.events.on('gunshot', (e) => e && e.byPlayer && this._shot(e)),
      ];
    }

    get ho() {
      const st = this.game.stores;
      return st && st.holdup ? st.holdup : null;
    }

    _store(id) {
      const st = this.game.stores;
      return st && st.byId ? st.byId.get(id) || null : null;
    }

    stop() {
      for (const off of this._offs) if (typeof off === 'function') off();
      this._offs = [];
      for (const id of Array.from(this._posed.keys())) this._unpose(id);
      const ho = this.ho;
      if (ho) for (const b of this.bags.values()) if (b.drop && !b.drop.h) ho._removeDrop(b.drop);
      this.bags.clear();
      this.locks.clear();
    }

    /** A welcome (first or after a drop): the hold-ups under way and the bags lying about. */
    welcome(list) {
      const ho = this.ho;
      for (const id of Array.from(this._posed.keys())) this._unpose(id);
      for (const b of this.bags.values()) if (b.drop && !b.drop.h && ho) ho._removeDrop(b.drop);
      this.bags.clear();
      this.locks.clear();
      if (!Array.isArray(list)) return;
      for (const e of list) {
        if (!Array.isArray(e)) continue;
        if (e[0] === 'L') this.locks.set(e[1], { owner: e[2] | 0, crew: new Set(Array.isArray(e[3]) ? e[3] : [e[2]]), st: null, cover: new Map() });
        else if (e[0] === 'B') this._bag(e[1], e[2] | 0, e[3], e[4], e[5], e[6], e[7]);
        else if (e[0] === 'E') this._shut(e[1], e[2]);
      }
    }

    // ------------------------------------------------------------- queries
    lockedByOther(id) {
      const L = this.locks.get(id);
      return !!L && L.owner !== this.s.id;
    }

    /** holdup.js _animateProps: another player's hold-up of this shop, as { phase, fill }. */
    remoteState(id) {
      const L = this.locks.get(id);
      return L && L.owner !== this.s.id && L.st ? L.st : null;
    }

    /** holdup.js _run: someone in the crew is covering our clerk. */
    crewCovering(s) {
      const L = this.locks.get(s.id);
      if (!L || L.owner !== this.s.id) return false;
      const now = performance.now();
      for (const t of L.cover.values()) if (now - t < COVER_MS) return true;
      return false;
    }

    // ------------------------------------------------------- the robber
    /** holdup.js _start: may we? (We ask the server first; when it says yes, the next frame starts it.) */
    mayStart(s, a) {
      const g = this.game;
      const L = this.locks.get(s.id);
      if (L && L.owner === this.s.id) return true;
      const now = performance.now();
      if (L) {
        // Someone else's: covering their clerk puts us in their crew.
        if (now - this._crewAt > CREW_PING) {
          this._crewAt = now;
          this.s._ev(['hu', s.id, 'crew']);
        }
        return false;
      }
      if (now - (this._ask.get(s.id) || 0) > LOCK_ASK) {
        this._ask.set(s.id, now);
        this.s._ev(['hu', s.id, 'lock']);
      }
      if (a && a.brain && a.brain.mode !== 'hands') {
        a.brain.mode = 'nervous';
        a.brain.tremble = 0.5;
      }
      return false;
    }

    /** holdup.js _run, every frame of our hold-up: the shop's state for the others (when it changes). */
    runTick(h) {
      const now = performance.now();
      if (now - this._stAt < ST_GAP) return;
      const ho = this.ho;
      const phase = Math.max(0, PHASES.indexOf(h.phase));
      const fill = Math.round((h.fill || 0) * 100);
      const safe = Math.round((h.safeP || 0) * 100);
      const bits = (h.alarm ? 1 : 0) | (ho && ho._camBroken(h.s) ? 2 : 0);
      const key = phase + '|' + fill + '|' + safe + '|' + bits;
      if (key === this._stKey && now - this._stAt < 2000) return;
      this._stKey = key;
      this._stAt = now;
      this.s._ev(['hu', h.s.id, 'st', phase, fill, 0, safe, bits]);
    }

    /** holdup.js _addDrop for our hold-up's bag: announce it. */
    dropped(drop) {
      const bagId = this._bagId(false);
      const key = drop.s.id + '|' + bagId;
      drop.mpKey = key;
      this.bags.set(key, { storeId: drop.s.id, bagId, amount: drop.amount, drop, safe: false });
      this.s._ev(['hu', drop.s.id, 'bag', bagId, Math.round(drop.amount), cm(drop.at.x), cm(drop.at.y), cm(drop.at.z)]);
    }

    /** holdup.js _phase('safeOpen'): the safe's cash is a bag like any other (at the safe). */
    safeOpened(h) {
      const bagId = this._bagId(true);
      const key = h.s.id + '|' + bagId;
      h.mpSafeKey = key;
      const S = h.s.hold.safe;
      this.bags.set(key, { storeId: h.s.id, bagId, amount: h.safeAmount, drop: null, safe: true, h });
      this.s._ev(['hu', h.s.id, 'bag', bagId, Math.round(h.safeAmount), cm(S.x), cm(0.7), cm(S.z)]);
    }

    _bagId(safe) {
      this._bagN = (this._bagN + 1) % SAFE_BAG;
      return (this.s.id | 0) * BAG_SPAN + (safe ? SAFE_BAG : 0) + this._bagN;
    }

    /** holdup.js _takeDrop: claim it instead (true: wait for the server). */
    claimDrop(drop) {
      if (drop.mpPaid) return false; // (the server paid us: holdup.js does the rest)
      if (!drop.mpKey) return false; // (not a shared bag: an old one from before we went online)
      this._ask2(drop.mpKey);
      return true;
    }

    /** holdup.js _takeSafe: the same for the safe. */
    claimSafe(h) {
      if (h.mpSafePaid || !h.mpSafeKey) return false;
      this._ask2(h.mpSafeKey);
      return true;
    }

    _ask2(key) {
      const now = performance.now();
      if (this._claim && this._claim.key === key && now - this._claim.at < 600) return;
      this._claim = { key, at: now };
      const b = this.bags.get(key);
      if (b) this.s._ev(['bc', b.storeId, b.bagId]);
    }

    /**
     * holdup.js _end: a bag (or the safe's cash) of ours that the clerk takes back, as in single player
     * (the hold-up ended with it still on the counter, and he's alive): gone from every screen.
     */
    withdraw(key) {
      const b = key && this.bags.get(key);
      if (!b) return;
      this.bags.delete(key);
      this.s._ev(['hu', b.storeId, 'unbag', b.bagId]);
    }

    /** holdup.js _report for our hold-up: the crew get the heat too. */
    heat(s, level, delay) {
      const L = this.locks.get(s.id);
      if (!L || L.owner !== this.s.id || L.crew.size < 2) return;
      this.s._ev(['hu', s.id, 'heat', level | 0, Math.round(delay || 0)]);
    }

    /** holdup.js _end of our hold-up: the lock goes (now, here: so the next frame doesn't start again). */
    ended(h, why) {
      const L = this.locks.get(h.s.id);
      if (!L || L.owner !== this.s.id) return;
      this.locks.delete(h.s.id);
      this._stKey = '';
      this.s._ev(['hu', h.s.id, 'end', why === 'clerk' && h.a.dead ? 1 : why === 'hero' ? 2 : 0]);
    }

    // ------------------------------------------------------ the others
    /**
     * Every frame online: pose our copy of the clerk of a shop someone else is robbing, and draw again a
     * bag that holdup.js put away when we went far from it (it's still anyone's: the server has it).
     */
    frame() {
      const ho = this.ho;
      if (!ho) return;
      if (this.bags.size && ++this._bagScan >= 15) {
        this._bagScan = 0;
        const p = this.game.player.pos;
        for (const b of this.bags.values()) {
          const d = b.drop;
          if (!d || d.taken || d.mesh || !d.at || Math.hypot(d.at.x - p.x, d.at.z - p.z) > BAG_REDRAW) continue;
          const s = this._store(b.storeId);
          if (!s) continue;
          b.drop = ho.mpAddDrop(s, b.amount, d.at);
          b.drop.mpKey = d.mpKey;
        }
      }
      for (const [id, L] of this.locks) {
        if (L.owner === this.s.id) continue;
        const s = this._store(id);
        const a = s && ho._clerk(s);
        if (!a) continue;
        const near = Math.hypot(a.pos.x - this.game.player.pos.x, a.pos.z - this.game.player.pos.z) < 160;
        if (!near) {
          if (this._posed.has(id)) this._unpose(id);
          continue;
        }
        if (!this._posed.has(id)) {
          // While someone else robs the shop, our copy of him can't be killed here: hits go to theirs.
          this._posed.set(id, { a, hp: a.health, max: a.maxHealth, s });
          a.health = a.maxHealth = 100000;
          ho._snackItem(s, false); // (nobody's serving)
        }
        const b = a.brain;
        const H = s.hold;
        const st = L.st || { phase: 'hands' };
        b.busy = true;
        b.tremble = 0.5;
        switch (st.phase) {
          case 'till':
          case 'throw':
            b.mode = st.phase;
            b.goal = H.tillStand;
            break;
          case 'safeWalk':
            b.mode = 'walk';
            b.goal = H.kneel;
            break;
          case 'safeDial':
            b.mode = 'kneel';
            b.goal = H.kneel;
            break;
          case 'safeOpen':
          case 'safeTaken':
            b.mode = 'kneelHands';
            b.goal = H.kneel;
            break;
          default:
            b.mode = 'hands';
            b.goal = st.phase === 'thrown' ? H.tillStand : b.goal;
        }
      }
    }

    _unpose(id, dead) {
      const P = this._posed.get(id);
      this._posed.delete(id);
      if (!P) return;
      const ho = this.ho;
      if (ho && P.s) ho._snackItem(P.s, true);
      const a = P.a;
      if (a.removed) return;
      a.maxHealth = P.max;
      a.health = Math.min(P.hp, P.max);
      if (dead && !a.dead) {
        a.health = 1;
        a.damage(50, 'remote', 'bullet');
        return;
      }
      const b = a.brain;
      if (b && !a.dead) {
        b.busy = false;
        b.goal = null;
        b.tremble = 0.4;
        b.mode = 'cower';
        b._scared = 12;
      }
    }

    /** Our copy of a clerk someone else is robbing was hurt here: it's their clerk that takes it. */
    _hurt(e) {
      if (!e || e.source !== 'player') return;
      for (const [id, P] of this._posed) {
        if (P.a !== e.agent) continue;
        this.s._ev(['hu', id, 'hit', Math.round(e.amount || 0)]);
        this._hitAt = performance.now();
        return;
      }
    }

    /** A shot of ours inside a shop someone else is robbing: a warning shot, for their clerk. */
    _shot() {
      const ho = this.ho;
      const s = ho && ho._inside;
      if (!s || !this.lockedByOther(s.id)) return;
      const now = performance.now();
      if (now - this._hitAt < 800) return;
      this._hitAt = now;
      this.s._ev(['hu', s.id, 'hit', 0]);
    }

    /** A bag announced by a robber (or in a welcome): drawn here, for anyone to claim. */
    _bag(storeId, owner, bagId, amount, x, y, z) {
      const key = storeId + '|' + bagId;
      if (this.bags.has(key)) return;
      const ho = this.ho;
      const s = this._store(storeId);
      if (!ho || !s) return;
      const b = { storeId, bagId, amount, drop: null, safe: isSafe(bagId) };
      if (owner !== this.s.id) {
        const at = { x: x / 100, y: y / 100, z: z / 100 };
        if (b.safe) at.y = 0.7;
        b.drop = ho.mpAddDrop(s, amount, at);
        b.drop.mpKey = key;
      }
      this.bags.set(key, b);
    }

    // ------------------------------------------------------- events
    /** H [storeId, ownerId, op, …] and $ [amount, reason, claimerId, storeId] (MPSession._event). */
    event(e) {
      const g = this.game;
      const S = this.s;
      const ho = this.ho;
      if (e[0] === '$') return this._paid(e);
      const id = e[1];
      const owner = e[2] | 0;
      const op = e[3];
      const name = (pid) => (pid === S.id ? S.name : (S.puppets && S.puppets.players.get(pid) || {}).name || 'Someone');
      let L = this.locks.get(id);
      switch (op) {
        case 'start':
          this.locks.set(id, (L = { owner, crew: new Set([owner]), st: null, cover: new Map() }));
          this._ask.delete(id);
          return;
        case 'busy': {
          const s = this._store(id);
          if (!L) this.locks.set(id, { owner, crew: new Set([owner]), st: null, cover: new Map() });
          if (s && ho && ho._inside === s) g.hud.showToast(name(owner) + "'s already robbing this place.");
          return;
        }
        case 'crew':
          if (L) L.crew.add(e[4] | 0);
          if (e[4] === S.id) g.hud.showToast("You're in on " + name(owner) + "'s hold-up: keep him covered.");
          else if (owner === S.id) g.hud.showToast(name(e[4]) + ' is helping you.');
          return;
        case 'cover':
          if (L && owner === S.id) L.cover.set(e[4] | 0, performance.now());
          return;
        case 'st':
          if (!L || owner === S.id) return;
          if (!L.st) L.st = { phase: 'hands', fill: 0, safe: 0, bits: 0 };
          L.st.phase = PHASES[e[4] | 0] || 'hands';
          L.st.fill = (e[5] | 0) / 100;
          L.st.safe = (e[7] | 0) / 100;
          if (e[8] & 1 && !(L.st.bits & 1)) {
            const s = this._store(id);
            if (s && ho) ho._startBell(s);
          }
          L.st.bits = e[8] | 0;
          return;
        case 'bag':
          this._bag(id, owner, e[4], e[5] | 0, e[6], e[7], e[8]);
          return;
        case 'took':
          return this._took(id, owner, e[4], e[5] | 0);
        case 'heat': {
          // In on someone's hold-up: their alarm (or witness) is our problem too.
          const s = this._store(id);
          if (s && ho && g.police && g.police._reports) g.police._reports.push({ t: +e[5] || 0, heat: e[4] | 0, x: s.centre.x, z: s.centre.z, kind: 'robbery' });
          return;
        }
        case 'hit':
          return this._clerkHit(id, e[4] | 0, e[5] | 0);
        case 'end':
          this.locks.delete(id);
          if (this._posed.has(id)) this._unpose(id, e[4] === 1);
          return;
        case 'shut':
          this._shut(id, e[4]);
          return;
        default:
      }
    }

    /**
     * A shop robbed by anyone (or whose clerk was killed) has an empty till for everyone, for as long as
     * the server says: here that's stores.until in our own play time (its blip goes, "The till's empty").
     */
    _shut(id, seconds) {
      const st = this.game.stores;
      const sec = Math.max(0, Math.min(VH.Stores.REFILL, +seconds || 0));
      if (!st || !st.until || !this._store(id) || !sec) return;
      st.until[id] = Math.max(st.until[id] || 0, this.game.playTime + sec);
    }

    /** Someone else hurt our clerk (on their screen): he takes it here, where he really is. */
    _clerkHit(id, from, dmg) {
      const ho = this.ho;
      const h = ho && ho.active;
      if (!h || h.s.id !== id || h.a.dead) return;
      if (dmg > 0) {
        h.a.damage(dmg, 'remote', 'bullet');
        if (h.a.dead) return; // (stores.js: clerkDied ends it)
        ho._hurry(h, 1.6);
        if (!ho._backDown(h)) ho._say(h.b.voice, 'clerk', 'hurt', 2);
      } else {
        ho._hurry(h, 2);
        if (!ho._backDown(h)) ho._say(h.b.voice, 'clerk', 'warningShot', 1);
      }
    }

    /** $: the server paid us for a bag (ours, or our share of the crew's). */
    _paid(e) {
      const g = this.game;
      const S = this.s;
      const ho = this.ho;
      const amount = Math.max(0, e[1] | 0);
      const claimer = e[3] | 0;
      const key = e[4] + '|';
      if (!amount) return;
      if (claimer !== S.id) {
        g.giveMoney(amount, 'hold-up');
        const who = (S.puppets && S.puppets.players.get(claimer) || {}).name || 'Someone';
        g.hud.notify({ title: 'Your share', text: who + ' grabbed the bag: ' + VH.util.formatMoney(amount) + ' is yours.', icon: '$', tone: 'good' });
        return;
      }
      // Ours: the claim we made in this shop (the 'took' that follows removes it everywhere).
      const c = this._claim;
      const b = c && c.key.startsWith(key) ? this.bags.get(c.key) : null;
      this._claim = null;
      if (b && b.safe && b.h && ho && ho.active === b.h && b.h.phase === 'safeOpen') {
        b.h.safeAmount = amount;
        b.h.mpSafePaid = true;
        ho._takeSafe();
      } else if (b && b.drop && ho && !b.drop.taken) {
        b.drop.amount = amount;
        b.drop.mpPaid = true;
        ho._takeDrop(b.drop);
      } else g.giveMoney(amount, 'hold-up');
      if (b) this.bags.delete(c.key);
      if (e[2] === 'share') g.hud.showToast('Shared with the crew: ' + VH.util.formatMoney(amount) + ' each.');
    }

    /** took [bagId, claimerId]: a bag is gone (someone has it, or nobody came: 0). */
    _took(storeId, owner, bagId, claimer) {
      const g = this.game;
      const S = this.s;
      const ho = this.ho;
      const key = storeId + '|' + bagId;
      const b = this.bags.get(key);
      if (!b) return;
      this.bags.delete(key);
      if (claimer === S.id) return; // (paid: _paid did it)
      const who = (S.puppets && S.puppets.players.get(claimer) || {}).name || 'Someone';
      const h = ho && ho.active && ho.active.s.id === storeId ? ho.active : null;
      if (b.drop && !b.drop.taken && ho) {
        b.drop.taken = true;
        ho._removeDrop(b.drop);
      }
      if (!h || !claimer) return;
      // Our hold-up: someone snatched our bag (or the safe's cash).
      if (b.safe) {
        h.safeDone = true;
        ho._unregister(h.safeItem);
        h.safeItem = null;
        if (h.phase === 'safeOpen') ho._phase(h, h.drop ? 'safeTaken' : 'thrown');
      } else if (b.drop === h.drop) {
        h.drop = null;
        h.bagTaken = true;
      }
      g.hud.showToast(who + (b.safe ? ' cleaned out the safe!' : ' grabbed the bag!'));
      // Nothing left here for us (with a safe still to ask for, the usual offer runs out by itself).
      if (!h.drop && (h.phase === 'safeTaken' || h.phase === 'thrown' && (!h.safeAvail || h.safeDone))) ho._end('done');
    }
  }

  VH.MPHoldups = MPHoldups;
})();
