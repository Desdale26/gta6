/*
 * matchmaker.mjs — which world a new player goes into (MP_DESIGN.md §4.2). No platform code.
 *
 * The table: worlds { id → { label, count, hold, seen, made } } plus short-lived reservations for
 * players on their way in. `assign(hint)` puts a player into the world they ask for when it has
 * room (a reconnect), otherwise into the fullest world with room, otherwise a new world with the
 * lowest free label number ("Vicehaven 1", "Vicehaven 2" …). Each world reports its count (and
 * how many dropped players it is still waiting for) on every join and leave and once a minute
 * while anyone is in it; a world with nobody in it and nobody to wait for is deleted. The world
 * room has the final word on "full" (it closes a ninth player with 4003, who asks again).
 *
 * `save(state)` is called when the table changes (Cloudflare writes it to the Matchmaker's
 * storage; Node keeps it in memory). Reservations are not saved: they last 10 seconds.
 */

const RESERVE_MS = 10000;
const STALE_MS = 3 * 60000;

export class Matchmaker {
  constructor(opts = {}) {
    this.now = opts.now || Date.now;
    this.max = opts.max || 8;
    this.save = opts.save || null;
    this.state = opts.state && opts.state.worlds ? opts.state : { next: 1, worlds: {} };
    this.reserved = new Map(); // world id → [expiresAt, …]
  }

  _prune(now) {
    let changed = false;
    for (const [id, list] of this.reserved) {
      const keep = list.filter((t) => t > now);
      if (keep.length) this.reserved.set(id, keep);
      else this.reserved.delete(id);
    }
    for (const id of Object.keys(this.state.worlds)) {
      const w = this.state.worlds[id];
      const waiting = this.reserved.has(id);
      if (now - w.seen > STALE_MS && !waiting) {
        delete this.state.worlds[id];
        changed = true;
      }
    }
    return changed;
  }

  /** Places used: players in, places kept for dropped players, players on their way in. */
  _taken(id) {
    const w = this.state.worlds[id];
    const r = this.reserved.get(id);
    return (w ? w.count + (w.hold || 0) : 0) + (r ? r.length : 0);
  }

  _freeLabel() {
    const used = new Set(Object.values(this.state.worlds).map((w) => w.label));
    let n = 1;
    while (used.has(n)) n++;
    return n;
  }

  /** A world for a player on their way in: { world, label }. */
  assign(hint) {
    const now = this.now();
    let changed = this._prune(now);
    const worlds = this.state.worlds;
    let pick = null;
    // A reconnect asks for its world: a place kept for a dropped player is (most likely) its own.
    if (typeof hint === 'string' && worlds[hint] && this._taken(hint) - (worlds[hint].hold > 0 ? 1 : 0) < this.max) pick = hint;
    if (!pick) {
      let best = -1;
      for (const id of Object.keys(worlds)) {
        const n = this._taken(id);
        if (n >= this.max) continue;
        const w = worlds[id];
        if (n > best || (n === best && w.made < worlds[pick].made)) {
          best = n;
          pick = id;
        }
      }
    }
    if (!pick) {
      pick = 'w-' + this.state.next++;
      worlds[pick] = { label: this._freeLabel(), count: 0, hold: 0, seen: now, made: now };
      changed = true;
    }
    const list = this.reserved.get(pick) || [];
    list.push(now + RESERVE_MS);
    this.reserved.set(pick, list);
    if (changed && this.save) this.save(this.state);
    return { world: pick, label: 'Vicehaven ' + worlds[pick].label };
  }

  /**
   * A world's count of players in it, and of dropped players it is holding a place for, and how many
   * of the players the matchmaker sent it have arrived or been turned away (`release`). A world
   * with neither is deleted. A world the table has lost (a restart) is put back.
   */
  report(world, count, hold = 0, label, release) {
    const now = this.now();
    let changed = this._prune(now);
    const worlds = this.state.worlds;
    let w = worlds[world];
    if (!w) {
      if (count + hold <= 0) {
        if (changed && this.save) this.save(this.state);
        return;
      }
      const m = /(\d+)\s*$/.exec(label || '');
      const n = m ? Number(m[1]) : this._freeLabel();
      const clash = Object.values(worlds).some((o) => o.label === n);
      w = worlds[world] = { label: clash ? this._freeLabel() : n, count: 0, hold: 0, seen: now, made: now };
      const num = /^w-(\d+)$/.exec(world);
      if (num && Number(num[1]) >= this.state.next) this.state.next = Number(num[1]) + 1;
      changed = true;
    }
    // The world says how many sockets finished saying hello since its last report (joined or
    // turned away); without that, a rise in its count is taken as that many arrivals.
    const done = Number.isInteger(release) ? release : Math.max(0, count - w.count);
    const list = this.reserved.get(world);
    if (list && done > 0) {
      list.splice(0, done);
      if (!list.length) this.reserved.delete(world);
    }
    if (w.count !== count || w.hold !== hold) changed = true;
    w.count = count;
    w.hold = hold;
    w.seen = now;
    if (count <= 0 && hold <= 0) {
      delete worlds[world];
      this.reserved.delete(world);
      changed = true;
    }
    if (changed && this.save) this.save(this.state);
  }

  /** For GET /: { worlds, players, list: [{ world, label, count }] }. */
  status() {
    this._prune(this.now());
    const list = Object.entries(this.state.worlds).map(([world, w]) => ({ world, label: 'Vicehaven ' + w.label, count: w.count }));
    return { worlds: list.length, players: list.reduce((a, w) => a + w.count, 0), list };
  }

  /** Forget everything (a test-only reset). */
  clear() {
    this.state = { next: this.state.next, worlds: {} };
    this.reserved.clear();
    if (this.save) this.save(this.state);
  }
}

/** The line GET / answers with. */
export function statusLine(st) {
  const w = st.worlds === 1 ? '1 world' : st.worlds + ' worlds';
  const p = st.players === 1 ? '1 player' : st.players + ' players';
  return 'VICEHAVEN Online is running · ' + w + ' · ' + p + '\n';
}
