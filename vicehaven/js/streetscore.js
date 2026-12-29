/*
 * streetscore.js — the street score (WILD: STUNTS): style points while Jay
 * drives, chained into a combo with a multiplier, banked when he eases off
 * and lost if he crashes.
 *
 *   drifts        angle x speed x time (cars; the handbrake starts one)
 *   near misses   vehicles.js's vehicle:nearMiss, worth more the faster
 *   oncoming      on the wrong side of a two-way road at speed
 *   air           time in the air and distance; barrel rolls and flips on
 *                 top (stuntphys.js stunt:air), big jumps get a word of
 *                 their own
 *   two wheels    stuntphys.js's two-wheeler, by the second
 *   wheelies      and stoppies, on a motorbike
 *   the park      Gravity Yard's loop, half-pipe air and wall ride
 *                 (stuntpark.js: stunt:ride)
 *
 * Every trick finished adds one to the multiplier (up to x10). While a trick
 * is going the link timer stays full; with nothing going it drains in 2.6 s
 * and the combo banks: cash (a dollar for every 40 points, up to $2,500,
 * from a purse of $3,000 that refills at $400 a minute, so it can't be farmed
 * faster than that), Street Rep (rate-limited in rep.js) and a personal best.
 * A crash (a knock at speed, a crash landing, tipping over, a wreck, coming
 * off a bike, bailing out of a moving car) loses the lot. Not during story jobs, races or other jobs (their own HUD), nor
 * online in a bot's car; Gameplay → Street score turns it off (the stunt
 * park's challenge turns it on for its run).
 *
 * A world system (main.js WORLD_SYSTEMS), saveKey 'streetScore': personal
 * bests and totals (old saves: none yet). Emits streetscore:bank
 * { points, mult, tricks, best } and streetscore:lost { points }.
 *   force(sink)   the stunt park's run: on even with the setting off, and
 *                 each banked combo goes to sink(points) instead of paying
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp } = VH.math;
  const LINK = 2.6; //           seconds with nothing going before a combo banks
  const MAX_MULT = 10;
  const CASH_PER = 40; //        points per dollar
  const CASH_CAP = 2500;
  const PURSE = 3000; //         the most it pays out in one spell...
  const PURSE_FILL = 400 / 60; // ...topped up at $400 a minute of play (about a taxi's takings; the Rep is rate-limited in rep.js)
  const XP_PER = 150; //         points per Rep (rep.js rate-limits it)
  const DEG = 180 / Math.PI;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function fmt(n) {
    return Math.round(n).toLocaleString('en-GB');
  }

  const BEST0 = () => ({ combo: 0, drift: 0, air: 0, jump: 0, rolls: 0, flips: 0, two: 0, wheelie: 0, near: 0, mult: 0 });

  class StreetScore {
    constructor(game) {
      this.game = game;
      this.saveKey = 'streetScore';
      this.best = BEST0();
      this.totals = { banked: 0, combos: 0, cash: 0, rolls: 0, flips: 0, loops: 0 };
      this.c = null; //         the combo under way
      this.purse = PURSE; //    cash it can still pay out (PURSE_FILL)
      this._purseT = 0;
      this._lastV = null; //    the car it last counted in (bailing out of it at speed loses the combo)
      this.sink = null; //      the stunt park's run (force)
      this._on = true;
      this._t = 0;
      this._hudT = 0;
      this._roadT = 0;
      this._wrong = false;
      this._cache = {};
      this._buildDom();
      this._bind();
      this._readSetting();
    }

    // ------------------------------------------------------------ setup
    _buildDom() {
      const r = (this.root = el('div', 'vh-sscore')); // (not 'vh-street': that's the street-encounter card, street.css)
      this.mult = el('div', 'ss-mult', 'x1');
      this.total = el('div', 'ss-total', '0');
      const top = el('div', 'ss-top');
      top.append(this.total, this.mult);
      this.live = el('div', 'ss-live', '');
      const bar = el('div', 'ss-bar');
      this.barFill = el('i');
      bar.append(this.barFill);
      this.feed = el('div', 'ss-feed');
      this.banner = el('div', 'ss-banner');
      r.append(top, this.live, bar, this.feed, this.banner);
      const hud = this.game.hud && this.game.hud.root;
      if (hud) hud.append(r);
    }

    _bind() {
      const on = (n, f) => VH.events.on(n, f);
      const mine = (v) => !!v && v === this.game.player.vehicle && v.driver === 'player' && !v.puppet;
      on('vehicle:nearMiss', (e) => {
        if (!mine(e.v) || !this._live()) return;
        const k = clamp(e.v.speed / 20, 0.8, 2.2);
        this._trick('NEAR MISS', 220 * k, 1);
        const c = this.c;
        if (c) {
          c.near++;
          this.best.near = Math.max(this.best.near, c.near);
        }
      });
      on('vehicle:impact', (e) => {
        if ((mine(e.v) || mine(e.other)) && e.speed > 7 && this.c) this.lose('CRASHED');
      });
      on('stunt:crash', (e) => {
        if (mine(e.v) && this.c) this.lose(e.why === 'two' ? 'TIPPED OVER' : 'WIPED OUT');
      });
      on('bike:thrown', (e) => {
        if (e.player && this.c) this.lose('WIPED OUT');
      });
      on('vehicle:explode', (e) => {
        if (mine(e.v) && this.c) this.lose('WRECKED');
      });
      on('stunt:air', (e) => {
        if (!mine(e.v) || e.crash || !this._live()) return;
        this._landed(e);
      });
      on('stunt:two', (e) => {
        if (!mine(e.v) || e.crash || !this.c) return;
        const c = this.c;
        if (c.two) {
          const t = e.time;
          if (t >= 0.6) {
            this._finish('TWO WHEELS ' + t.toFixed(1) + ' s', 0, 1);
            this.best.two = Math.max(this.best.two, t);
            if (t >= 3 && this.game.achievements) this.game.achievements.unlock('two_wheels');
          }
          c.two = 0;
        }
      });
      on('stunt:ride', (e) => {
        if (!mine(e.v) || e.on || !this._live()) return;
        const el2 = e.el;
        if (el2.kind === 'loop' && e.how === 'ground' && e.top > el2.R * 1.8) {
          this._trick('LOOP THE LOOP', 2500, 2);
          this.totals.loops++;
          if (this.game.achievements) this.game.achievements.unlock('loop');
        }
      });
      on('player:died', () => this.drop());
      on('player:arrested', () => this.drop());
      on('settings:changed', (e) => {
        if (e.path === 'gameplay.streetScore' || e.path === '*') this._readSetting();
      });
    }

    _readSetting() {
      this._on = !VH.settings || VH.settings.get('gameplay.streetScore') !== false;
      if (!this._on && !this.sink) this.drop();
    }

    // ------------------------------------------------------------ state
    /** Jay's car, if the street score is counting right now. */
    _car() {
      const g = this.game;
      if (g.state !== 'playing') return null;
      if (!this._on && !this.sink) return null;
      const p = g.player;
      const v = p.inVehicle ? p.vehicle : null;
      if (!v || v.kind !== 'car' || v.puppet || v.driver !== 'player' || v.wrecked) return null;
      if (!this.sink && g.missions && g.missions.run) return null; // a job's own HUD
      if (!this.sink && g.challenges && g.challenges.active) return null;
      return v;
    }

    _live() {
      return !!this._car();
    }

    _start() {
      if (!this.c) {
        this.c = {
          base: 0, mult: 1, tricks: 0, link: LINK, near: 0, feed: [],
          drift: null, onc: null, wheelie: null, wall: null, two: 0, pipe: null,
          liveName: '', livePts: 0,
        };
        this._cache = {};
        this.root.classList.remove('banked', 'lost');
        this.root.classList.add('visible');
      }
      return this.c;
    }

    /** A finished trick: points into the combo, one more on the multiplier. */
    _trick(name, pts, links) {
      const c = this._start();
      c.base += pts;
      c.mult = Math.min(MAX_MULT, c.mult + (links === undefined ? 1 : links));
      c.tricks++;
      c.link = LINK;
      c.feed.unshift(name + (pts >= 1 ? '  +' + fmt(pts) : ''));
      if (c.feed.length > 4) c.feed.length = 4;
      this.best.mult = Math.max(this.best.mult, c.mult);
      this._cache.feed = null;
      this._chime(c.mult);
    }

    /** A trick that scored as it went (a drift, two wheels): its points are in already; only the link. */
    _finish(name, pts, links) {
      this._trick(name, pts, links);
    }

    _landed(e) {
      const v = e.v;
      const t = e.airTime;
      if (t < 0.55 && !e.rolls && !e.flips) return;
      const pts = 120 * t * t + e.dist * 6;
      const big = t > 2 || e.dist > 40;
      let name = (big ? 'BIG AIR ' : 'AIR ') + t.toFixed(1) + ' s';
      if (e.dist > 12) name += ' · ' + Math.round(e.dist) + ' m';
      this._trick(name, pts, 1);
      if (e.rolls) {
        this._trick(e.rolls > 1 ? 'BARREL ROLL x' + e.rolls : 'BARREL ROLL', 1500 * e.rolls, e.rolls);
        this.totals.rolls += e.rolls;
        this.best.rolls = Math.max(this.best.rolls, e.rolls);
        if (this.game.achievements && !v.isBike) this.game.achievements.unlock('barrel_roll');
      }
      if (e.flips) {
        this._trick((e.backflip ? 'BACKFLIP' : 'FRONTFLIP') + (e.flips > 1 ? ' x' + e.flips : ''), 1300 * e.flips, e.flips);
        this.totals.flips += e.flips;
        this.best.flips = Math.max(this.best.flips, e.flips);
      }
      this.best.air = Math.max(this.best.air, t);
      this.best.jump = Math.max(this.best.jump, e.dist);
    }

    /** Bank the combo: cash, Rep, a best. */
    bank() {
      const c = this.c;
      if (!c) return;
      this.c = null;
      const pts = Math.round(c.base * c.mult);
      if (pts < 100) {
        this._hide();
        return;
      }
      const g = this.game;
      const isBest = pts > this.best.combo;
      this.totals.banked += pts;
      this.totals.combos++;
      let cash = 0;
      let capped = false;
      if (this.sink) this.sink(pts);
      else {
        cash = Math.min(CASH_CAP, Math.round(pts / CASH_PER));
        if (isBest && pts >= 2000) cash += 200;
        const now = g.time;
        this.purse = Math.min(PURSE, this.purse + Math.max(0, now - this._purseT) * PURSE_FILL);
        this._purseT = now;
        if (cash > this.purse) {
          cash = Math.floor(this.purse);
          capped = true;
        }
        this.purse -= cash;
        if (cash > 0) g.giveMoney(cash, 'stunt');
        this.totals.cash += cash;
        if (g.rep) g.rep.add(Math.round(pts / XP_PER) + (isBest && pts >= 2000 ? 50 : 0), 'streetScore');
      }
      if (isBest) this.best.combo = pts;
      if (g.achievements) {
        if (pts >= 10000) g.achievements.unlock('combo_10k');
        if (pts >= 100000) g.achievements.unlock('combo_100k');
      }
      VH.events.emit('streetscore:bank', { points: pts, mult: c.mult, tricks: c.tricks, best: isBest, cash, capped });
      this._show('banked', 'BANKED  ' + fmt(pts) + (isBest ? '  ·  NEW BEST' : '') + (cash ? '  ·  +' + VH.util.formatMoney(cash) : '') + (capped ? '  ·  CASH TAPPED OUT' : ''));
      if (g.audio && g.audio.ready && g.audio.checkpoint) g.audio.checkpoint();
    }

    /** A crash: the combo's gone. */
    lose(why) {
      const c = this.c;
      if (!c) return;
      this.c = null;
      const pts = Math.round(c.base * c.mult);
      if (pts < 100) {
        this._hide();
        return;
      }
      VH.events.emit('streetscore:lost', { points: pts });
      this._show('lost', (why || 'CRASHED') + '  ·  ' + fmt(pts) + ' LOST');
      const a = this.game.audio;
      if (a && a.ready && a._tone) a._tone({ freq: 220, freqEnd: 70, wave: 'sawtooth', peak: 0.09, decay: 0.45, lowpass: 1200, bus: a.ui });
    }

    /** Gone without a word (death, arrest, a job starting, back to the title). */
    drop() {
      this.c = null;
      this._hide();
    }

    _show(kind, text) {
      this.banner.textContent = text;
      this.live.textContent = '';
      this.root.classList.remove('banked', 'lost');
      void this.root.offsetWidth;
      this.root.classList.add('visible', kind);
      this._hideAt = this.game.time + 2.4;
      this._cache = {};
    }

    _hide() {
      this.root.classList.remove('visible', 'banked', 'lost');
      this._hideAt = 0;
    }

    _chime(mult) {
      const a = this.game.audio;
      if (!a || !a.ready || !a._tone) return;
      const f = 660 * Math.pow(1.0595, Math.min(12, mult * 1.5));
      a._tone({ freq: f, wave: 'triangle', peak: 0.06, decay: 0.16, bus: a.ui });
    }

    force(sink) {
      this.sink = sink || null;
      if (!sink && !this._on) this.drop();
    }

    // ------------------------------------------------------------ the step
    update(dt) {
      const g = this.game;
      if (this._hideAt && g.time > this._hideAt && !this.c) this._hide();
      const v = this._car();
      if (!v) {
        // Out of the car (or a job started): bank what there is; anything else (a cutscene) holds it. Bailing
        // out of a car still moving (or in the air) is a crash: the combo's lost, not kept.
        if (this.c && g.state === 'playing') {
          const lv = this._lastV;
          if (!g.player.inVehicle) {
            if (lv && !lv.wrecked && (Math.abs(lv.vF) > 6 || !lv.grounded)) this.lose('BAILED');
            else this.bank();
          } else this.drop();
        }
        this._lastV = null;
        return;
      }
      this._lastV = v;
      let going = false;
      let liveName = '';
      let livePts = 0;
      const c = this.c;
      const speed = Math.abs(v.vF);
      const S = v.stunt;
      const R = v.ride;
      // Drift (cars): the slide angle times the speed.
      const slip = Math.abs(Math.atan2(v.vL, Math.max(3, Math.abs(v.vF))));
      if (!v.isBike && !R && v.grounded && v.vF > 8 && slip > 0.26 && !(S && S.two)) {
        const cc = this._start();
        const d = cc.drift || (cc.drift = { pts: 0, t: 0, off: 0 });
        const add = slip * DEG * v.vF * 0.33 * dt;
        d.pts += add;
        d.t += dt;
        d.off = 0;
        cc.base += add;
        going = true;
        liveName = 'DRIFT';
        livePts = d.pts;
      } else if (c && c.drift) {
        c.drift.off += dt;
        if (c.drift.off > 0.35) {
          const d = c.drift;
          c.drift = null;
          if (d.pts >= 120) {
            this._finish('DRIFT ' + d.t.toFixed(1) + ' s', 0, 1);
            c.feed[0] = 'DRIFT  ' + fmt(d.pts);
            this.best.drift = Math.max(this.best.drift, d.pts);
          }
        } else going = true;
      }
      // Oncoming (checked four times a second).
      this._roadT -= dt;
      if (this._roadT <= 0) {
        this._roadT = 0.25;
        this._wrong = !R && v.grounded && speed > 12 && this._oncoming(v);
      }
      if (this._wrong) {
        const cc = this._start();
        const o = cc.onc || (cc.onc = { pts: 0, t: 0, off: 0 });
        const add = 60 * (speed / 15) * dt;
        o.pts += add;
        o.t += dt;
        o.off = 0;
        cc.base += add;
        going = true;
        if (!liveName) {
          liveName = 'ONCOMING';
          livePts = o.pts;
        }
      } else if (c && c.onc) {
        c.onc.off += dt;
        if (c.onc.off > 0.6) {
          const o = c.onc;
          c.onc = null;
          if (o.t >= 1.5) {
            this._finish('ONCOMING ' + o.t.toFixed(1) + ' s', 0, 1);
            c.feed[0] = 'ONCOMING  ' + fmt(o.pts);
          }
        } else going = true;
      }
      // Two wheels.
      if (S && S.two && S.two.t > 0.25 && !R) {
        const cc = this._start();
        const add = 260 * dt;
        cc.two = S.two.t;
        cc.base += add;
        going = true;
        liveName = 'TWO WHEELS';
        livePts = S.two.t * 260;
      }
      // Wheelie and stoppie.
      if (v.isBike) {
        const up = v.grounded && v.wheelie > 0.6 * v.spec.wheelie && speed > 4;
        const down = v.grounded && v.stoppie > 0.12 && speed > 4;
        if (up || down) {
          const cc = this._start();
          const w = cc.wheelie || (cc.wheelie = { pts: 0, t: 0, off: 0, stop: down && !up });
          const add = (up ? 150 : 200) * clamp(speed / 12, 0.6, 2) * dt;
          w.pts += add;
          w.t += dt;
          w.off = 0;
          cc.base += add;
          going = true;
          liveName = up ? 'WHEELIE' : 'STOPPIE';
          livePts = w.pts;
        } else if (c && c.wheelie) {
          c.wheelie.off += dt;
          if (c.wheelie.off > 0.3) {
            const w = c.wheelie;
            c.wheelie = null;
            if (w.t >= 1) {
              this._finish((w.stop ? 'STOPPIE ' : 'WHEELIE ') + w.t.toFixed(1) + ' s', 0, 1);
              c.feed[0] = (w.stop ? 'STOPPIE  ' : 'WHEELIE  ') + fmt(w.pts);
              if (!w.stop) this.best.wheelie = Math.max(this.best.wheelie, w.t);
            }
          } else going = true;
        }
      }
      // The park: the wall ride and the half-pipe's air (the loop banks as it ends: stunt:ride).
      if (R) {
        const cc = this._start();
        going = true;
        const h = v.pos.y - R.el.oy;
        if (R.el.kind === 'wall' && h > 2.2 && !R.air) {
          const w = cc.wall || (cc.wall = { pts: 0, t: 0 });
          const add = 320 * dt;
          w.pts += add;
          w.t += dt;
          cc.base += add;
          liveName = 'WALL RIDE';
          livePts = w.pts;
        } else if (cc.wall && R.el.kind === 'wall') {
          const w = cc.wall;
          cc.wall = null;
          if (w.t >= 0.8) {
            this._finish('WALL RIDE ' + w.t.toFixed(1) + ' s', 0, 1);
            cc.feed[0] = 'WALL RIDE  ' + fmt(w.pts);
          }
        }
        if (R.air) {
          const p = cc.pipe || (cc.pipe = { top: 0 });
          p.top = Math.max(p.top, h - R.el.lipY);
          liveName = 'VERT AIR';
          livePts = 0;
        } else if (cc.pipe) {
          const p = cc.pipe;
          cc.pipe = null;
          if (p.top > 0.6) this._trick('VERT AIR ' + p.top.toFixed(1) + ' m', 400 + 160 * p.top, 1);
        }
        if (R.el.kind === 'loop') liveName = liveName || 'LOOP';
      } else if (c && c.wall) {
        const w = c.wall;
        c.wall = null;
        if (w.t >= 0.8) this._finish('WALL RIDE ' + w.t.toFixed(1) + ' s', 0, 1);
      }
      // In the air.
      if (!v.grounded && !R && v.airTime > 0.45) {
        this._start();
        going = true;
        if (!liveName) {
          liveName = 'AIR ' + v.airTime.toFixed(1) + ' s';
          livePts = 0;
        }
      }
      const cc = this.c;
      if (!cc) return;
      if (going) cc.link = LINK;
      else {
        cc.link -= dt;
        if (cc.link <= 0) {
          this.bank();
          return;
        }
      }
      cc.liveName = liveName;
      cc.livePts = livePts;
      this._hudT -= dt;
      if (this._hudT <= 0) {
        this._hudT = 1 / 15;
        this._render(cc);
      }
    }

    /** On the wrong side of a two-way road, going along it? */
    _oncoming(v) {
      const g = this.game;
      const net = g.roadnet;
      if (!net || !net.roads) return false;
      const x = v.pos.x;
      const z = v.pos.z;
      const sp = v.speed;
      for (const r of net.roads) {
        const along = r.axis === 'z' ? z : x;
        if (along < r.from || along > r.to) continue;
        const across = r.axis === 'z' ? x - r.coord : z - r.coord;
        if (Math.abs(across) > r.width / 2 - 0.3 || Math.abs(across) < 1) continue;
        const vAlong = r.axis === 'z' ? v.vel.z : v.vel.x;
        if (Math.abs(vAlong) < sp * 0.85) return false; // across it, not along it
        if (net.junctionAt(x, z, 2)) return false;
        const d = vAlong > 0 ? 1 : -1;
        return r.axis === 'z' ? across * d > 0 : across * d < 0;
      }
      return false;
    }

    _set(key, val, fn) {
      if (this._cache[key] === val) return;
      this._cache[key] = val;
      fn(val);
    }

    _render(c) {
      this._set('total', Math.round(c.base), (x) => (this.total.textContent = fmt(x)));
      this._set('mult', c.mult, (x) => {
        this.mult.textContent = 'x' + x;
        this.mult.classList.remove('bump');
        void this.mult.offsetWidth;
        this.mult.classList.add('bump');
      });
      const live = c.liveName ? c.liveName + (c.livePts >= 1 ? '  +' + fmt(c.livePts) : '') : '';
      this._set('live', live, (x) => (this.live.textContent = x));
      this._set('bar', Math.round(clamp(c.link / LINK, 0, 1) * 100), (x) => (this.barFill.style.transform = 'scaleX(' + (x / 100).toFixed(2) + ')'));
      if (this._cache.feed !== c.feed.length + '|' + c.feed[0]) {
        this._cache.feed = c.feed.length + '|' + c.feed[0];
        this.feed.textContent = '';
        c.feed.forEach((t, i) => {
          const line = el('div', 'ss-line' + (i === 0 ? ' new' : ''), t);
          this.feed.append(line);
        });
      }
    }

    // ------------------------------------------------------------ the game's hooks
    reset() {
      // A new game (or before a save loads): the last game's bests and totals don't carry over.
      this.drop();
      this.sink = null;
      this.purse = PURSE;
      this._purseT = this.game.time || 0;
      this._lastV = null;
      this.best = BEST0();
      this.totals = { banked: 0, combos: 0, cash: 0, rolls: 0, flips: 0, loops: 0 };
    }

    stop() {
      this.drop();
      this.sink = null;
      this._lastV = null;
    }

    stats() {
      const b = this.best;
      return [
        ['Best street score', fmt(b.combo)],
        ['Longest drift', fmt(b.drift) + ' pts'],
        ['Biggest air', b.air.toFixed(1) + ' s · ' + Math.round(b.jump) + ' m'],
        ['Longest on two wheels', b.two.toFixed(1) + ' s'],
        ['Barrel rolls and flips landed', this.totals.rolls + ' / ' + this.totals.flips],
      ];
    }

    serialize() {
      return { best: Object.assign({}, this.best), totals: Object.assign({}, this.totals) };
    }

    load(d) {
      this.drop();
      this.best = BEST0();
      this.totals = { banked: 0, combos: 0, cash: 0, rolls: 0, flips: 0, loops: 0 };
      if (!d || typeof d !== 'object') return;
      for (const k of Object.keys(this.best)) if (d.best && Number.isFinite(d.best[k])) this.best[k] = d.best[k];
      for (const k of Object.keys(this.totals)) if (d.totals && Number.isFinite(d.totals[k])) this.totals[k] = d.totals[k];
    }
  }

  VH.StreetScore = StreetScore;
})();
