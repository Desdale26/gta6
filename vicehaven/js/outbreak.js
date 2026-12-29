/*
 * outbreak.js — Outbreak, the arcade horde mode (VH.Outbreak = game.outbreak).
 *
 * Title screen → Arcade → Outbreak. Old Market after dark, fenced off by the VHPD (outbreak-arena.js),
 * and wave after wave of the Hungry: shamblers, runners from wave 3, bloaters from wave 4 (they burst,
 * and the burst takes their friends with them), and a brute every fifth wave (and more often later).
 * Between waves a short break to spend points at the wall-buys, the armour locker, the first-aid cabinet
 * and the airdrop crate, to nail the barricades back up and to open the gates into the other sectors.
 * Score is points times the combo multiplier (kills in quick succession); a game-over screen with the
 * stats and the high-score table (its own, in this browser: never the story save).
 *
 * Like Multiplayer (mp-session.js) it is made at boot and does nothing until its button: `active` stays
 * false and every hook in the old code is `if (g.outbreak && g.outbreak.active)`. start() switches the
 * story off (missions inert, the world systems off, no traffic, no walkers, no police), puts Jay in the
 * quarantine zone at night with a pistol and a knife; quit() (or Play again) puts everything back.
 * Solo only: it never runs online (the title's Arcade button is the only way in).
 *
 * The Hungry are crowd agents (crowd.js draws all of them in its ~14 instanced calls) with this file's
 * brain: anim.infected poses them (humanoid.js _infectedPose), look.infected rots them (the crowd
 * shader), and everything else (bullets, headshots, melee, blasts, ragdolls, blood) is the game's own.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, dampAngle } = VH.math;

  const STORE_KEY = 'vicehaven.outbreak.v1';
  const START_POINTS = 500;
  const FIRST_BREAK = 12; //  seconds before wave 1
  const BREAK = 20; //        between waves
  const COMBO_TIME = 4; //    seconds a kill keeps the chain going
  const MAX_MULT = 8;
  const CORPSES = 22; //      bodies left lying at most
  const REPAIR_CAP = 25; //   planks a wave that pay
  const OUT_GRACE = 3; //     seconds outside the zone before he is put back
  // What the airdrop crate can turn up (its roulette).
  const CRATE_POOL = ['revolver', 'smg', 'pdw', 'shotgun', 'sawnoff', 'autoshotgun', 'rifle', 'lmg', 'dmr', 'sniper', 'rpg', 'glauncher', 'minigun', 'grenade', 'molotov', 'bat'];

  // The Hungry. hp/speed by wave n; dmg before difficulty (player.js toughness); points for the kill.
  const TYPES = [
    { id: 'shambler', name: 'Shambler', hp: (n) => 60 + 16 * (n - 1), speed: (n) => Math.min(2.4, 1.0 + 0.06 * n), dmg: 32, reach: 1.35, windup: 0.55, recover: 1.0, points: 60, height: 1, build: 1, radius: 0.3 },
    { id: 'runner', name: 'Runner', hp: (n) => 50 + 13 * (n - 1), speed: (n) => Math.min(6.4, 4.9 + 0.06 * n), dmg: 22, reach: 1.25, windup: 0.32, recover: 0.75, points: 90, height: 0.97, build: 0.9, radius: 0.28 },
    { id: 'brute', name: 'Brute', hp: (n) => 700 + 140 * n, speed: () => 1.55, dmg: 64, reach: 1.9, windup: 0.8, recover: 1.5, points: 500, height: 1.2, build: 1.5, radius: 0.48 },
    { id: 'bloater', name: 'Bloater', hp: (n) => 110 + 20 * n, speed: () => 1.05, dmg: 0, reach: 1.7, windup: 0.9, recover: 0, points: 120, height: 1.02, build: 1.65, radius: 0.42 },
  ];
  const SHAMBLER = 0;
  const RUNNER = 1;
  const BRUTE = 2;
  const BLOATER = 3;

  // Looks: pale, grey-green skin; washed-out, filthy clothes (the crowd shader tears and bloodies them).
  const PALE = [0xc9cfbf, 0xb8c0ae, 0xd3d0c2, 0xa9b29c, 0xbdb7a6, 0x9fa894];
  const BLOAT = [0xa7b486, 0x9aa978, 0xb1b98e];
  const RAGS = [0x5d6470, 0x6b5f52, 0x48505a, 0x7a7466, 0x3e4a42, 0x6e4c45, 0x8a8576, 0x2f3540, 0x7d6a58, 0x55606a];
  const HAIRS = [0x16110d, 0x2a1d14, 0x4a3222, 0x6e6a62, 0x8a8a8a, 0x3a2a20];

  /** Wave n: how many, how fast they come, the mix. */
  function waveSize(n) {
    return Math.min(170, Math.round(6 + 4.5 * n + 0.35 * n * n));
  }

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE_KEY));
      if (d && typeof d === 'object') {
        return {
          scores: Array.isArray(d.scores) ? d.scores.filter((s) => s && s.score >= 0).slice(0, 10) : [],
          ini: typeof d.ini === 'string' ? d.ini.slice(0, 3) : '',
          totals: Object.assign({ games: 0, kills: 0, planks: 0, brutes: 0, bestWave: 0 }, d.totals || {}),
        };
      }
    } catch (e) {
      // A fresh table.
    }
    return { scores: [], ini: '', totals: { games: 0, kills: 0, planks: 0, brutes: 0, bestWave: 0 } };
  }

  function mixHex(a, b, t) {
    const ar = (a >> 16) & 255;
    const ag = (a >> 8) & 255;
    const ab = a & 255;
    const br = (b >> 16) & 255;
    const bg = (b >> 8) & 255;
    const bb = b & 255;
    return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
  }

  // ------------------------------------------------------------ the sound
  /** Groans, shrieks, the brute's roar, planks, the siren: synthesised like the rest of audio.js. */
  class OutbreakAudio {
    constructor(game) {
      this.game = game;
      this._voices = 0;
    }

    get au() {
      const a = this.game.audio;
      return a && a.ctx && a.sfx ? a : null;
    }

    _out(pan, gain) {
      const a = this.au;
      const g = a.ctx.createGain();
      g.gain.value = gain;
      g.connect(a._pan(a.sfx, pan));
      return g;
    }

    /**
     * A voice: a buzzing glottal source (sawtooth with a wobble) through two vowel formants, gliding.
     * o = { f0, f1, dur, formants: [[f, q], [f, q]], rough, pan, gain }
     */
    voice(o) {
      const a = this.au;
      if (!a || this._voices > 5) return;
      const ctx = a.ctx;
      const t = ctx.currentTime;
      const dur = o.dur;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(o.f0, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + dur);
      const wob = ctx.createOscillator();
      wob.frequency.value = o.wobble || 7 + Math.random() * 5;
      const wg = ctx.createGain();
      wg.gain.value = o.f0 * (o.rough || 0.08);
      wob.connect(wg);
      wg.connect(osc.frequency);
      const out = this._out(o.pan || 0, 1);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(o.gain, t + Math.min(0.12, dur * 0.25));
      env.gain.setValueAtTime(o.gain, t + dur * 0.6);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      env.connect(out);
      for (const [f, q] of o.formants) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(f, t);
        if (o.fGlide) bp.frequency.exponentialRampToValueAtTime(f * o.fGlide, t + dur);
        bp.Q.value = q;
        osc.connect(bp);
        bp.connect(env);
      }
      // Breath: a little noise through the same envelope.
      if (o.breath) a._hit({ t, freq: o.formants[0][0] * 1.5, q: 1.2, attack: 0.05, decay: dur * 0.8, peak: o.gain * o.breath, pan: o.pan, brown: false });
      osc.start(t);
      wob.start(t);
      osc.stop(t + dur + 0.05);
      wob.stop(t + dur + 0.05);
      this._voices++;
      osc.onended = () => {
        this._voices--;
        out.disconnect();
      };
    }

    groan(kind, pan, gain) {
      const r = Math.random();
      if (kind === BRUTE) {
        this.voice({ f0: 62 + r * 10, f1: 48, dur: 1.4 + r * 0.5, formants: [[340, 4], [720, 6]], rough: 0.18, pan, gain: gain * 0.5, breath: 0.4 });
      } else if (kind === RUNNER) {
        this.voice({ f0: 260 + r * 90, f1: 380 + r * 120, dur: 0.5 + r * 0.25, formants: [[900, 5], [2100, 8]], rough: 0.22, wobble: 18, pan, gain: gain * 0.28, breath: 0.6, fGlide: 1.2 });
      } else if (kind === BLOATER) {
        this.voice({ f0: 85 + r * 20, f1: 60, dur: 1.1 + r * 0.4, formants: [[260, 3], [520, 5]], rough: 0.3, wobble: 4, pan, gain: gain * 0.42, breath: 0.8 });
      } else {
        const vowel = r < 0.5 ? [[480, 5], [900, 7]] : [[380, 5], [1100, 8]];
        this.voice({ f0: 95 + r * 45, f1: 70 + r * 20, dur: 0.9 + r * 0.8, formants: vowel, rough: 0.12, pan, gain: gain * 0.4, breath: 0.35, fGlide: 0.85 });
      }
    }

    /** The scream a runner lets out when it sees him. */
    shriek(pan, gain) {
      this.voice({ f0: 520, f1: 880, dur: 0.7, formants: [[1400, 6], [2800, 9]], rough: 0.25, wobble: 24, pan, gain: gain * 0.3, breath: 0.9, fGlide: 1.3 });
    }

    roar(pan, gain) {
      this.voice({ f0: 80, f1: 42, dur: 1.8, formants: [[300, 3], [650, 4]], rough: 0.35, wobble: 9, pan, gain: gain * 0.7, breath: 1 });
    }

    /** A plank wrenched off: a crack and a splinter. */
    crack(pan, gain) {
      const a = this.au;
      if (!a) return;
      a._hit({ freq: 1800, q: 0.8, attack: 0.002, decay: 0.12, peak: 0.35 * gain, pan });
      a._hit({ freq: 420, q: 1.5, attack: 0.003, decay: 0.2, peak: 0.25 * gain, pan, brown: true });
    }

    /** A plank nailed back: two hammer knocks. */
    hammer() {
      const a = this.au;
      if (!a) return;
      const t = a.ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        a._hit({ t: t + i * 0.11, freq: 950, q: 3, attack: 0.001, decay: 0.06, peak: 0.3 });
        a._tone({ t: t + i * 0.11, freq: 320, freqEnd: 180, wave: 'triangle', attack: 0.001, decay: 0.07, peak: 0.12 });
      }
    }

    /** The bloater going off: a wet thump. */
    burst(pan, gain) {
      const a = this.au;
      if (!a) return;
      a._hit({ freq: 160, q: 0.7, attack: 0.004, decay: 0.45, peak: 0.6 * gain, pan, brown: true, freqEnd: 60 });
      a._hit({ freq: 1200, q: 0.6, attack: 0.002, decay: 0.25, peak: 0.25 * gain, pan });
    }

    /** The wave starts: an air-raid siren winding up and down. */
    siren() {
      const a = this.au;
      if (!a) return;
      const ctx = a.ctx;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 1.6);
      osc.frequency.setValueAtTime(620, t + 2.4);
      osc.frequency.exponentialRampToValueAtTime(240, t + 4.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.8);
      g.gain.setValueAtTime(0.09, t + 3.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.4);
      osc.connect(lp);
      lp.connect(g);
      g.connect(a.sfx);
      osc.start(t);
      osc.stop(t + 4.5);
    }

    /** The wave cleared: a low bell and a rising fifth. */
    clear() {
      const a = this.au;
      if (!a) return;
      const t = a.ctx.currentTime;
      a._tone({ t, freq: 220, wave: 'triangle', attack: 0.01, decay: 1.6, peak: 0.14, bus: a.ui });
      a._tone({ t: t + 0.18, freq: 330, wave: 'triangle', attack: 0.01, decay: 1.4, peak: 0.11, bus: a.ui });
      a._tone({ t: t + 0.36, freq: 440, wave: 'sine', attack: 0.01, decay: 1.6, peak: 0.1, bus: a.ui });
    }

    /** Spending points: the till. */
    buy() {
      const a = this.au;
      if (a && a.purchase) a.purchase();
    }

    deny() {
      const a = this.au;
      if (!a) return;
      a._tone({ freq: 180, freqEnd: 120, wave: 'square', attack: 0.005, decay: 0.18, peak: 0.07, lowpass: 900, bus: a.ui });
    }

    /** A gate rolling up: a motor whine and the chain. */
    gate() {
      const a = this.au;
      if (!a) return;
      const t = a.ctx.currentTime;
      a._tone({ t, freq: 90, freqEnd: 140, wave: 'sawtooth', attack: 0.1, decay: 1.5, peak: 0.08, lowpass: 600 });
      for (let i = 0; i < 9; i++) a._hit({ t: t + i * 0.17, freq: 2600, q: 4, attack: 0.001, decay: 0.03, peak: 0.08 });
    }

    /** The combo going up a level. */
    combo(level) {
      const a = this.au;
      if (!a) return;
      a._tone({ freq: 440 * Math.pow(1.12246, level), wave: 'triangle', attack: 0.004, decay: 0.18, peak: 0.08, bus: a.ui });
    }

    /** A power-up taken: a rising shimmer. */
    power() {
      const a = this.au;
      if (!a) return;
      const t = a.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => a._tone({ t: t + i * 0.06, freq: f, wave: 'triangle', attack: 0.005, decay: 0.35, peak: 0.1, bus: a.ui }));
      a._hit({ t, type: 'highpass', freq: 5000, q: 0.4, attack: 0.05, decay: 0.6, peak: 0.05, bus: a.ui });
    }

    /** The crate's roulette tick. */
    tick(k) {
      const a = this.au;
      if (!a) return;
      a._tone({ freq: 900 + k * 40, wave: 'square', attack: 0.001, decay: 0.03, peak: 0.035, lowpass: 2400, bus: a.ui });
    }

    // The score: the mode's own, not the challenge track. A low drone a semitone apart (it beats), a heartbeat
    // that quickens as the horde thickens, dissonant stabs and a ticking hat when it's at its worst.
    musicStart() {
      const a = this.au;
      if (!a || this._mus) return;
      const ctx = a.ctx;
      const t = ctx.currentTime;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.55, t + 2.5);
      out.connect(a.musicBus || a.sfx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      lp.Q.value = 4;
      lp.connect(out);
      const oscs = [];
      for (const [f, type, g] of [[41.2, 'sawtooth', 0.32], [43.65, 'sawtooth', 0.26], [82.4, 'sine', 0.3]]) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        const og = ctx.createGain();
        og.gain.value = g;
        o.connect(og);
        og.connect(lp);
        o.start(t);
        oscs.push(o);
      }
      // A slow wobble on the filter.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.13;
      const lg = ctx.createGain();
      lg.gain.value = 60;
      lfo.connect(lg);
      lg.connect(lp.frequency);
      lfo.start(t);
      oscs.push(lfo);
      this._mus = { out, lp, oscs, next: t + 0.6, beat: 0, k: 0.25 };
    }

    /** Per frame: k (0..1) how thick the horde is; the beats scheduled a moment ahead (in audio time: pause holds it). */
    musicUpdate(k) {
      const m = this._mus;
      const a = this.au;
      if (!m || !a) return;
      const ctx = a.ctx;
      m.k += (k - m.k) * 0.02;
      const lf = 160 + 520 * m.k;
      if (Math.abs(lf - (m.lf || 0)) > 10) {
        m.lf = lf;
        m.lp.frequency.setTargetAtTime(lf, ctx.currentTime, 0.5);
      }
      if (m.next < ctx.currentTime - 1) m.next = ctx.currentTime + 0.05; // (back from a long stall)
      while (m.next < ctx.currentTime + 0.2) {
        const t = m.next;
        const bus = a.musicBus || a.sfx;
        const beatLen = 60 / (68 + 56 * m.k);
        // Lub-dub.
        a._tone({ t, freq: 62, freqEnd: 38, wave: 'sine', attack: 0.004, decay: 0.22, peak: 0.34, bus });
        a._tone({ t: t + 0.15, freq: 55, freqEnd: 36, wave: 'sine', attack: 0.004, decay: 0.2, peak: 0.24, bus });
        if (m.k > 0.65 && m.beat % 2 === 1) a._hit({ t: t + beatLen / 2, type: 'highpass', freq: 7000, q: 0.6, attack: 0.002, decay: 0.04, peak: 0.05, bus });
        if (m.k > 0.4 && m.beat % 8 === 0) {
          const root = m.beat % 16 === 0 ? 1 : 1.0595;
          for (const f of [329.6, 349.2, 466.2]) a._tone({ t, freq: f * root, wave: 'triangle', attack: 0.01, decay: 1.4, peak: 0.035 + 0.03 * m.k, lowpass: 1800, bus });
        }
        m.beat++;
        m.next += beatLen;
      }
    }

    musicStop(fade) {
      const m = this._mus;
      const a = this.au;
      this._mus = null;
      if (!m || !a) return;
      const t = a.ctx.currentTime;
      const f = Math.max(0.05, fade || 0.5);
      m.out.gain.cancelScheduledValues(t);
      m.out.gain.setValueAtTime(Math.max(0.0001, m.out.gain.value), t);
      m.out.gain.exponentialRampToValueAtTime(0.0001, t + f);
      for (const o of m.oscs) o.stop(t + f + 0.05);
      setTimeout(() => m.out.disconnect(), (f + 0.3) * 1000);
    }

    /** Game over: a long falling drone. */
    over() {
      const a = this.au;
      if (!a) return;
      const t = a.ctx.currentTime;
      a._tone({ t, freq: 196, freqEnd: 49, wave: 'sawtooth', attack: 0.05, decay: 3.2, peak: 0.12, lowpass: 700 });
      a._tone({ t, freq: 233, freqEnd: 58, wave: 'sawtooth', attack: 0.05, decay: 3.2, peak: 0.08, lowpass: 600 });
    }
  }

  // ------------------------------------------------------------ the brain
  /** One shared brain for every Hungry: the state lives on the agent (a.ob). */
  class HungryBrain {
    constructor(mode) {
      this.mode = mode;
      this.hostile = true; // (the red crosshair and aim assist: combat.js)
    }

    update(a, dt) {
      this.mode._think(a, dt);
    }
  }

  // ------------------------------------------------------------ the mode
  class Outbreak {
    constructor(game) {
      this.game = game;
      this.active = false;
      this.store = load();
      this._hooked = false;
    }

    /** The arena and the UI, the first time anything needs them. */
    _ensure() {
      if (!this.arena) this.arena = new VH.OutbreakArena(this.game);
      if (!this.ui && VH.OutbreakUI) this.ui = new VH.OutbreakUI(this);
      if (!this.sound) this.sound = new OutbreakAudio(this.game);
      if (!this.brain) this.brain = new HungryBrain(this);
      if (!this._hooked) this._hook();
    }

    /** Title → Arcade. */
    openArcade() {
      this._ensure();
      this.arena.build(); // (and its shaders compiled while the menu is up)
      this.ui.openArcade();
    }

    // ------------------------------------------------------- the handlers
    _hook() {
      this._hooked = true;
      const g = this.game;
      const it = g.interaction;
      it.on('ob_gate', (item) => this._buyGate(item.gate));
      it.on('ob_buy', (item) => this._buyStation(item.station));
      it.on('ob_crate', () => this._useCrate());
      it.on('ob_repair', (item) => this._repair(item.entry));
      VH.events.on('agent:died', (e) => this.active && e.agent && e.agent.ob && this._died(e));
      VH.events.on('agent:hurt', (e) => this.active && e.agent && e.agent.ob && this._hurt(e));
      VH.events.on('player:damaged', (e) => this.active && this._playerHurt(e));
    }

    // ------------------------------------------------------- start / quit
    start() {
      const g = this.game;
      if (this.active || (g.mp && g.mp.active)) return;
      this._ensure();
      const p = g.player;
      const env = g.environment;
      this.active = true;
      document.body.classList.add('ob-on');
      // The story's tips are about the story: not here.
      this._was = { news: !!g._newsShown, night: !!g._nightTipShown, tip: !!g._tipShown, freeTime: !!env.freeTime, hours: env.hours };
      g._newsShown = true;
      g._nightTipShown = true;
      g._tipShown = true;
      // 1. The opening of newGame(): a clean world.
      g.waypoint = null;
      g._wpRoute = null;
      g.input.requestLock();
      g.audio.unlock();
      g.audio.setPaused(false);
      env.setShadowExtent(null);
      g.ui.hideAll();
      document.body.classList.remove('in-menu');
      g._resetWorld();
      g._continuing = false;
      // 2. The story off: no markers, no world systems, no traffic, walkers or police; only Outbreak's prompts.
      g.missions.completed = {};
      g.missions.flags = {};
      g.missions.refreshMarkers();
      this._off = [];
      for (const s of g.systems) {
        if (s === g.weather || s.mpOff) continue;
        s.mpOff = true;
        if (s.stop) s.stop();
        this._off.push(s);
      }
      g.interaction.filter = (item) => !!item.ob;
      g.crowd.enabled = false;
      g.crowd.clear();
      if (g.crowd.renderer.setRot) g.crowd.renderer.setRot(true); // (the Hungry's rot in the crowd shader: crowd.js)
      g.traffic.enabled = false;
      g.police.enabled = false;
      g.police.reset();
      p.godMode = false;
      // Anyone the world's own systems keep standing about inside the fence (stall holders, clerks): out of sight until the end.
      this._hidAgents = [];
      for (const a of g.crowd.agents) {
        if (a.hidden || a.pos.x < -320 || a.pos.x > -160 || a.pos.z < -225 || a.pos.z > -65) continue;
        a.hidden = true;
        this._hidAgents.push(a);
      }
      // The world's own pickups inside the fence wait for the story.
      this._hidPickups = [];
      for (const pk of g.combat.pickups) {
        if (pk.enabled === false || pk.pos.x < -320 || pk.pos.x > -160 || pk.pos.z < -225 || pk.pos.z > -65) continue;
        pk.enabled = false;
        pk.group.visible = false;
        this._hidPickups.push(pk);
      }
      // 3. Night, with a low murk (the weather held: overcast, no rain).
      env.freeTime = true;
      env.setTime(23.4);
      env.clockRunning = false;
      if (g.weather && g.weather.ok) {
        this._wx = { net: g.weather.netControlled, fixed: g.weather.fixed };
        g.weather.netControlled = true;
        g.weather.fixed = true;
        g.weather.setState('overcast', 3);
      }
      g.world.setNightFactor(env.shared.uWindowGlow.value);
      // (The reflections made for the night now, not up to two seconds into it.)
      if (env._regenerateEnvMap) {
        env._regenerateEnvMap();
        env._envLast = performance.now();
      }
      // 4. The arena, and a new game in it.
      this.arena.enable(true);
      this._newRun();
      this._placeJay();
      g.cameraRig.modeIndex = 0;
      g.cameraRig.zoom = 0;
      g.hud.resetChecklist();
      g.hud.notifyStack.textContent = ''; // (the story's cards: not here)
      g.hud.show(true);
      g.hud.setFade(1, 0);
      g.state = 'intro';
      g._introTime = 0;
      g.ui.showIntro('Market Cross, Old Market · ' + env.clockText(), 'OUTBREAK · Hold the line until dawn. You won\'t.');
      requestAnimationFrame(() => g.hud.setFade(0, 1400));
      this.ui.started();
    }

    /** Jay: a fresh body, a Kestrel 9 and a knife, at the start. */
    _placeJay() {
      const g = this.game;
      const p = g.player;
      if (p.inVehicle) g.vehicles.exitVehicle();
      p.respawn();
      p.health = p.maxHealth;
      p.armor = 0;
      p.money = 0;
      g.combat.load(null);
      g.combat.giveWeapon('knife', 0, true);
      g.combat.giveWeapon('pistol', 90, true);
      g.combat.select('pistol');
      const s = this.arena.startSpot();
      p.teleport(s.x, s.z, s.yaw, g.physics.groundHeight(s.x, s.z, 1.2));
      g.cameraRig.snapBehind(p);
    }

    /** Everything a game keeps, from zero. */
    _newRun() {
      this._clearHungry();
      this.arena.reset();
      this.run = {
        t: 0, wave: 0, phase: 'break', breakT: FIRST_BREAK, points: START_POINTS, score: 0, spent: 0,
        chain: 0, chainT: 0, mult: 1, bestMult: 1, bestChain: 0, kills: 0, heads: 0, melee: 0, shots: 0, hits: 0,
        byType: [0, 0, 0, 0], planks: 0, planksWave: 0, gates: 0, crates: 0, toSpawn: 0, spawned: 0, total: 0,
        spawnT: 0, queue: [], dead: false, overT: 0, outT: 0, chainKills: 0, doubleT: 0, lastGroan: 0,
      };
      this.hungry = [];
      this._corpses = [];
      this.ui.reset(this.run);
    }

    /** Pause → Quit, the game-over screen's Quit, or anything else that ends it: back to the title. */
    quit() {
      if (!this.active) return;
      const g = this.game;
      const p = g.player;
      this._end();
      g.dialogue.stop();
      g.police.reset();
      g.hud.missionResult(null);
      if (p.inVehicle) g.vehicles.exitVehicle();
      g.missions.completed = {};
      g.missions.flags = {};
      g.input.exitLock();
      g.audio.setPaused(false);
      g.audio.stopMusic(0.2);
      g.toTitle();
      g.ui.setContinue(g._saveInfo());
    }

    /** Put the world back as the story left it (the save is reloaded by Continue). */
    _end() {
      const g = this.game;
      const env = g.environment;
      this._clearHungry();
      this.arena.enable(false);
      for (const s of this._off || []) s.mpOff = false;
      this._off = [];
      g.interaction.filter = null;
      g.crowd.enabled = true;
      if (g.crowd.renderer.setRot) g.crowd.renderer.setRot(false);
      g.traffic.enabled = true;
      g.police.enabled = true;
      for (const a of this._hidAgents || []) if (!a.removed) a.hidden = false;
      this._hidAgents = [];
      for (const pk of this._hidPickups || []) {
        pk.enabled = true;
        if (!(pk.hiddenT > 0)) pk.group.visible = true;
      }
      this._hidPickups = [];
      if (g.weather && this._wx) {
        g.weather.netControlled = this._wx.net;
        g.weather.fixed = this._wx.fixed;
        g.weather._followSetting(true);
      }
      this._wx = null;
      const w = this._was || {};
      env.freeTime = !!w.freeTime;
      // The hour it was before (the title's backdrop; Continue loads the save's own).
      if (typeof w.hours === 'number') {
        env.setTime(w.hours);
        g.world.setNightFactor(env.shared.uWindowGlow.value);
        if (env._regenerateEnvMap) {
          env._regenerateEnvMap();
          env._envLast = performance.now();
        }
      }
      g._newsShown = !!w.news;
      g._nightTipShown = !!w.night;
      g._tipShown = !!w.tip;
      g._newsT = 0;
      g.timeScale = 1;
      g._slowT = 0;
      if (this.sound) this.sound.musicStop(0.3);
      document.body.classList.remove('ob-on');
      this.active = false;
      this.run = null;
      if (this.ui) this.ui.stopped();
    }

    /** Play again from the game-over screen: a new game where we stand. */
    restart() {
      if (!this.active) return;
      const g = this.game;
      this.ui.hideOver();
      g.ui.hideAll();
      document.body.classList.remove('in-menu');
      g.combat.stop();
      g.fx.clearDebris();
      g.timeScale = 1;
      g._slowT = 0;
      this._newRun();
      this._placeJay();
      g.input.requestLock();
      g.audio.setPaused(false);
      g.hud.setFade(1, 0);
      g.state = 'intro';
      g._introTime = 0;
      g.ui.showIntro('Market Cross, Old Market · ' + g.environment.clockText(), 'OUTBREAK · Again. They\'re hungrier this time.');
      requestAnimationFrame(() => g.hud.setFade(0, 1000));
    }

    _clearHungry() {
      this._powerClear();
      const c = this.game.crowd;
      for (const a of this.hungry || []) if (!a.removed) c.remove(a);
      for (const a of this._corpses || []) if (!a.removed) c.remove(a);
      this.hungry = [];
      this._corpses = [];
    }

    // ------------------------------------------------------ hooks from main
    onStartPlaying() {
      this.game.hud.notify({
        title: 'Outbreak',
        text: 'They come through the barricades and over the fences. Hold ' + this.game.input.labelFor('interact') + ' at a barricade to nail it back up. Spend points at the wall-buys and open the gates for more room.',
        icon: '☣',
        duration: 9000,
      });
    }

    onPause() {
      this._callKey = null; // (the keys may be rebound in Settings)
      const r = this.run;
      if (!r) return;
      this.game.ui.setPauseMeta('Outbreak · ' + (r.wave ? 'Wave ' + r.wave : 'Before the first wave') + ' · Score ' + r.score.toLocaleString('en-US') + ' · ' + r.points.toLocaleString('en-US') + ' points');
    }

    /** Pause → "Stuck?": back to the start crossroads. */
    unstick() {
      const g = this.game;
      const p = g.player;
      if (p.state === 'dead') return;
      const s = this.arena.startSpot();
      p.teleport(s.x, s.z, s.yaw, g.physics.groundHeight(s.x, s.z, 1.2));
      g.cameraRig.snapBehind(p);
      g.hud.showToast('Back at Market Cross.');
    }

    blips(out) {
      if (!this.arena) return;
      this.arena.blips(out);
      for (const a of this.hungry) if (!a.dead && a.ob.mode !== 'approach') out.push({ x: a.pos.x, z: a.pos.z, type: 'obHungry' });
      if (this._power) out.push({ x: this._power.x, z: this._power.z, type: 'pickup', label: 'Power-up' });
    }

    /** Knocked out: the game is over (main.js calls this instead of the hospital). */
    deathTick() {
      const r = this.run;
      if (r && !r.dead && this.game.player.isDead) this._gameOver();
    }

    /** Between waves: bring the next one on now. */
    callWave() {
      const r = this.run;
      if (!r || r.dead || r.phase !== 'break' || r.breakT <= 1.5) return;
      r.breakT = 1.5;
      this.game.hud.showToast('Here they come.');
    }

    /** The key that brings the next wave on, as the player knows it. */
    callKey() {
      const inp = this.game.input;
      // (Asked every frame of a break by the HUD: worked out again only when the device changes, or after a
      // pause, where the keys can be rebound.)
      if (this._callDev !== inp.lastDevice || !this._callKey) {
        this._callDev = inp.lastDevice;
        this._callKey = inp.lastDevice === 'gamepad' ? inp.labelFor('daytime') : inp.labelFor('lights');
      }
      return this._callKey;
    }

    /** F inside the fence: no cars here. */
    noCars() {
      this.game.hud.showToast('No cars in the quarantine zone. You\'re on foot.');
    }

    /** P inside the fence. */
    noPhone() {
      if (this.game.input.consume('phone')) this.game.hud.showToast('No signal inside the quarantine zone.');
    }

    // ------------------------------------------------------------- per frame
    update(dt) {
      const r = this.run;
      if (!r) return;
      this.arena.update(dt);
      this._crateStep(dt);
      if (r.dead) {
        this._powerClear();
        r.overT += dt;
        if (r.overT > 3.2 && !r.shown) {
          r.shown = true;
          this._showOver();
        }
        this.ui.update(dt, r);
        return;
      }
      r.t += dt;
      this._labelT = (this._labelT || 0) - dt;
      if (this._labelT <= 0) {
        this._labelT = 0.4;
        this._labels();
      }
      // The combo wears off.
      if (r.chain > 0) {
        r.chainT -= dt;
        if (r.chainT <= 0) {
          r.chain = 0;
          r.mult = 1;
        }
      }
      if (r.doubleT > 0) r.doubleT -= dt;
      this._countShots(r);
      this._powerStep(dt);
      this._waveStep(dt);
      this._repairHold(dt);
      this._leash(dt);
      this._groans(dt);
      this._tidy();
      this.ui.update(dt, r);
    }

    _waveStep(dt) {
      const r = this.run;
      const g = this.game;
      if (r.phase === 'break') {
        r.breakT -= dt;
        // G (the Lights key, unused on foot) calls the next wave early (and T, D-pad right: callWave from main.js).
        if (g.input.consume('lights')) this.callWave();
        if (r.breakT <= 0) this._startWave(r.wave + 1);
        return;
      }
      // (A G pressed mid-wave does nothing: not kept for the start of the next break, to cut it short.)
      g.input.discard('lights');
      // Spawning.
      const cap = this._aliveCap();
      r.spawnT -= dt;
      let alive = 0;
      for (const a of this.hungry) if (!a.dead) alive++;
      r.alive = alive;
      if (r.queue.length && alive < cap && r.spawnT <= 0) {
        if (this._spawn(r.queue[r.queue.length - 1])) {
          r.queue.pop();
          r.spawned++;
        }
        r.spawnT = Math.max(0.3, 1.9 - 0.1 * r.wave) * (0.6 + Math.random() * 0.8);
      }
      if (!r.queue.length && alive === 0) this._clearWave();
      // The score follows how many are up.
      this.sound.musicUpdate(clamp(alive / 18, 0.2, 1));
    }

    _aliveCap() {
      const q = this.game.settings.get('graphics.quality');
      return q === 'low' ? 22 : q === 'medium' ? 30 : q === 'ultra' ? 40 : 36;
    }

    _startWave(n) {
      const r = this.run;
      const g = this.game;
      r.wave = n;
      r.phase = 'wave';
      r.planksWave = 0;
      const total = waveSize(n);
      r.total = total;
      r.spawned = 0;
      // The mix: runners from wave 3, bloaters from wave 4, brutes every fifth wave and every other one from 7.
      const q = [];
      const brutes = (n % 5 === 0 ? Math.max(1, Math.floor(n / 5)) : 0) + (n >= 7 && n % 2 === 1 ? 1 : 0);
      const runnerK = n < 3 ? 0 : Math.min(0.5, 0.1 + 0.07 * (n - 3));
      const bloatK = n < 4 ? 0 : Math.min(0.14, 0.07 + 0.01 * (n - 4));
      for (let i = 0; i < total - brutes; i++) {
        const x = Math.random();
        q.push(x < bloatK ? BLOATER : x < bloatK + runnerK ? RUNNER : SHAMBLER);
      }
      // The first few are always shamblers (a warm-up); brutes come in the middle third.
      for (let i = 0; i < brutes; i++) q.splice(Math.floor(total * (0.35 + 0.3 * Math.random())), 0, BRUTE);
      for (let i = 0; i < Math.min(4, q.length); i++) if (q[i] !== BRUTE) q[i] = SHAMBLER;
      r.queue = q.reverse(); // (popped from the end)
      r.spawnT = 1.5;
      this.sound.siren();
      this.sound.musicStart();
      this.ui.waveStart(n, brutes > 0);
      VH.events.emit('outbreak:wave', { wave: n });
    }

    _clearWave() {
      const r = this.run;
      const g = this.game;
      r.phase = 'break';
      r.breakT = BREAK;
      const bonus = 100 + 25 * r.wave;
      this._award(bonus, false); // (the banner says so)
      this.sound.clear();
      this.sound.musicStop(3);
      this.ui.waveClear(r.wave, bonus, this.callKey());
      const A = g.achievements;
      if (A) {
        if (r.wave >= 5) A.unlock('ob_wave5');
        if (r.wave >= 10) A.unlock('ob_wave10');
      }
      VH.events.emit('outbreak:clear', { wave: r.wave });
    }

    // ------------------------------------------------------------- spawning
    _spawn(type) {
      const g = this.game;
      const A = this.arena;
      const p = g.player.pos;
      // Somewhere they can get in, in an open sector: not right on top of him, not too far either.
      // (A weighted draw: every way in gets used, the near ones most.)
      let sum = 0;
      const ws = this._spawnW || (this._spawnW = []);
      for (let i = 0; i < A.entries.length; i++) {
        const e = A.entries[i];
        let w = 0;
        if (A.open[e.zone] && !(type === BRUTE && e.where === 'alley')) {
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          w = d < 7 ? 0.1 : d < 70 ? 1 : 0.35;
          if (e.kind === 'climb') w *= type === BRUTE || type === BLOATER ? 0 : 0.6;
        }
        ws[i] = w;
        sum += w;
      }
      if (sum <= 0) return false;
      let pick = Math.random() * sum;
      let best = null;
      for (let i = 0; i < A.entries.length && !best; i++) {
        pick -= ws[i];
        if (pick <= 0 && ws[i] > 0) best = A.entries[i];
      }
      if (!best) return false;
      const T = TYPES[type];
      const n = this.run.wave;
      // Back from the way in, out of the light: down the street, or along the alley.
      const far = best.where === 'alley' ? 2.5 + Math.random() * 4 : 9 + Math.random() * 16;
      const lat = best.where === 'alley' || best.kind === 'climb' ? 0 : (Math.random() - 0.5) * 9;
      let sx = 0;
      let sz = 0;
      let ok = false;
      for (let k = 0; k < 4 && !ok; k++) {
        const d = far * (1 - k * 0.25);
        sx = best.x - best.nx * d + (best.nx ? 0 : lat);
        sz = best.z - best.nz * d + (best.nz ? 0 : lat);
        const y = g.physics.groundHeight(sx, sz, 1.5);
        ok = y < 1.2 && !g.physics.overlaps(sx, sz, 0.35, y + 0.3, y + 1.6, VH.COLLIDE.SOLID);
      }
      if (!ok) {
        sx = best.x - best.nx * 1.6;
        sz = best.z - best.nz * 1.6;
      }
      const seed = Math.random();
      const look = this._look(type, seed);
      const a = g.crowd.spawn(sx, sz, { look, persistent: true, faction: 'infected', role: 'infected', health: Math.round(T.hp(n)), heading: Math.atan2(best.nx, best.nz) });
      a.brain = this.brain;
      a.radius = T.radius;
      a.noLoot = true;
      a.anim.infected = { kind: type, seed, swipe: 0, climb: 0 };
      a.ob = {
        type, T, mode: 'approach', entry: best, t: 0, seed, lane: Math.random() * 2 - 1, routeT: Math.random() * 0.25,
        tx: best.x, tz: best.z, speed: T.speed(n) * (type === SHAMBLER ? 0.85 + Math.random() * 0.35 : 1), sideT: 0, side: 1,
        hitPts: 0, chargeT: 4 + Math.random() * 4, groanT: 1 + Math.random() * 6, seen: false, lost: 0, ax: sx, az: sz, stuckT: 0,
      };
      // Later waves: some shamblers jog.
      if (type === SHAMBLER && n >= 6 && Math.random() < Math.min(0.4, 0.05 * (n - 5))) a.ob.speed = 2.6 + Math.random() * 0.6;
      this.hungry.push(a);
      if (type === BRUTE) this.sound.roar(this._pan(a), this._gain(a, 60));
      return true;
    }

    _look(type, seed) {
      const r = Math.random;
      const pick = (a) => a[Math.floor(r() * a.length)];
      const T = TYPES[type];
      const skin = type === BLOATER ? pick(BLOAT) : pick(PALE);
      const top = type === BRUTE && r() < 0.6 ? skin : pick(RAGS);
      return {
        skin, hair: pick(HAIRS), top, trim: top, shirt: r() < 0.5 ? pick(RAGS) : top, bottom: mixHex(pick(RAGS), 0x2a2622, 0.3),
        shoes: pick([0x2a2622, 0x4a3b2e, 0x6b6a66, 0x1c1c1c]), cap: false, longHair: r() < 0.3, bag: false,
        height: T.height * (0.95 + r() * 0.08), build: T.build * (0.95 + r() * 0.1), infected: 1 + seed * 0.9,
      };
    }

    // -------------------------------------------------------------- thinking
    _pan(a) {
      return this.game.combat ? this.game.combat.pan(a.pos.x, a.pos.z) : 0;
    }

    _gain(a, range) {
      return this.game.combat ? this.game.combat.gain(a.pos.x, a.pos.z, range || 25) : 0.4;
    }

    /** Head for (tx, tz) at `speed`, sliding round whatever is in the way. */
    _steer(a, tx, tz, speed, dt) {
      const o = a.ob;
      let h = Math.atan2(tx - a.pos.x, tz - a.pos.z);
      if (a.blocked > 0.35 && o.sideT <= 0) {
        o.sideT = 0.6 + Math.random() * 0.5;
        o.side = Math.random() < 0.5 ? -1 : 1;
      }
      if (o.sideT > 0) {
        o.sideT -= dt;
        h += o.side * 1.15;
      }
      a.heading = dampAngle(a.heading, h, o.type === RUNNER ? 9 : 5, dt);
      a.moveSpeed = speed;
    }

    _face(a, h, dt) {
      a.heading = dampAngle(a.heading, h, 8, dt);
      a.moveSpeed = 0;
    }

    _think(a, dt) {
      const o = a.ob;
      const g = this.game;
      const p = g.player;
      const z = a.anim.infected;
      a.state = 'walk';
      a.anim.sprint = o.type === RUNNER && o.mode === 'chase';
      a.anim.aim = 0;
      o.t += dt;
      if (z.swipe > 0) z.swipe = Math.max(0, z.swipe - dt / Math.max(0.3, o.T.windup + 0.25));
      const E = o.entry;
      switch (o.mode) {
        case 'approach': {
          // To the outside of the way in.
          const tx = E.x - E.nx * (E.kind === 'climb' ? 0.55 : 0.9);
          const tz = E.z - E.nz * (E.kind === 'climb' ? 0.55 : 0.9);
          const d = Math.hypot(tx - a.pos.x, tz - a.pos.z);
          this._steer(a, tx, tz, o.type === RUNNER ? o.speed * 0.8 : o.speed, dt);
          // Stuck out there (round a corner, behind a parked thing): it finds its way out of sight.
          if (o.t > 30 || (a.blocked > 4 && !g.isVisible(a.pos.x, a.pos.y + 1, a.pos.z, 1))) {
            a.pos.x = tx;
            a.pos.z = tz;
          }
          if (d < 0.7) {
            o.mode = E.kind === 'climb' ? 'climb' : 'breach';
            o.t = 0;
            o.fx = a.pos.x;
            o.fz = a.pos.z;
          }
          break;
        }
        case 'breach': {
          // At the barricade: tear the planks off, then climb through.
          this._face(a, Math.atan2(E.nx, E.nz), dt);
          a.vel.set(0, 0, 0);
          const tear = o.type === BRUTE ? 0.7 : o.type === RUNNER ? 1.3 : 1.8;
          if (E.planks > 0) {
            if (o.t > tear) {
              o.t = 0;
              z.swipe = 1;
              this.arena.tearPlank(E);
              this.sound.crack(this._pan(a), this._gain(a, 30));
              if (g.fx && g.fx.dust) g.fx.dust(E.x, 1, E.z, 3);
            }
          } else if (E.busy <= 0) {
            E.busy = 1;
            o.mode = 'through';
            o.t = 0;
            o.fx = a.pos.x;
            o.fz = a.pos.z;
          } else if (o.t > 4) {
            // Someone else is in the way: wait, then push through anyway.
            E.busy = 0;
          }
          break;
        }
        case 'through': {
          // Over the sill: from just outside to just inside, with a lift in the middle.
          const dur = o.type === BRUTE ? 0.8 : 0.95;
          const k = Math.min(1, o.t / dur);
          const tx = E.x + E.nx * 1.0;
          const tz = E.z + E.nz * 1.0;
          a.pos.x = lerp(o.fx, tx, k);
          a.pos.z = lerp(o.fz, tz, k);
          a.pos.y = g.physics.groundHeight(a.pos.x, a.pos.z, 1) + Math.sin(k * Math.PI) * 0.55;
          a.vel.set(0, 0, 0);
          a.moveSpeed = 0;
          z.climb = 0.3 + k * 0.6;
          if (k >= 1) {
            z.climb = 0;
            E.busy = 0;
            o.mode = 'chase';
            o.t = 0;
          }
          break;
        }
        case 'climb': {
          // Up the fence, over the top, and down inside.
          const dur = 2.3;
          const k = Math.min(1, o.t / dur);
          const up = Math.min(1, k / 0.5);
          const over = clamp((k - 0.5) / 0.2, 0, 1);
          const down = clamp((k - 0.7) / 0.3, 0, 1);
          const g0 = g.physics.groundHeight(o.fx, o.fz, 1);
          a.pos.x = o.fx + E.nx * (over * 1.2 + down * 0.3);
          a.pos.z = o.fz + E.nz * (over * 1.2 + down * 0.3);
          a.pos.y = g0 + (VH.OutbreakArena.FENCE_TOP - 0.6) * (up - down * down) + Math.max(0, (down < 1 ? 0 : 0));
          a.heading = Math.atan2(E.nx, E.nz);
          a.vel.set(0, 0, 0);
          a.moveSpeed = 0;
          z.climb = k < 0.5 ? 0.1 + up * 0.5 : 0.6 + down * 0.35;
          if (k >= 1) {
            a.pos.y = g.physics.groundHeight(a.pos.x, a.pos.z, 1);
            z.climb = 0;
            o.mode = 'chase';
            o.t = 0;
          }
          break;
        }
        case 'chase': {
          const dx = p.pos.x - a.pos.x;
          const dz = p.pos.z - a.pos.z;
          const d = Math.hypot(dx, dz);
          o.routeT -= dt;
          if (o.routeT <= 0) {
            o.routeT = 0.25;
            const R = this.arena.route(a.pos.x, a.pos.z, p.pos.x, p.pos.z, o.lane, this._route || (this._route = { x: 0, z: 0, direct: false }));
            o.tx = R.x;
            o.tz = R.z;
            o.direct = R.direct;
            // Lost outside the zone (knocked over a fence by a blast): back in at a barricade.
            if (!this.arena.inside(a.pos.x, a.pos.z)) {
              o.lost += 0.25;
              if (o.lost > 6) this._rehome(a);
            } else o.lost = 0;
            // Hung up somewhere (on a parked car, a corner) and getting nowhere for 12 s while he is out of reach:
            // out of sight, it steps on to where it was heading (so a wave can always end).
            if (Math.abs(a.pos.x - o.ax) + Math.abs(a.pos.z - o.az) > 1.5 || d < 4 || p.isDead) {
              o.ax = a.pos.x;
              o.az = a.pos.z;
              o.stuckT = 0;
            } else if ((o.stuckT += 0.25) > 12 && !g.isVisible(a.pos.x, a.pos.y + 1, a.pos.z, 1) && this.arena.inside(R.x, R.z)) {
              a.pos.x = R.direct ? lerp(a.pos.x, R.x, 0.5) : R.x;
              a.pos.z = R.direct ? lerp(a.pos.z, R.z, 0.5) : R.z;
              a.pos.y = g.physics.groundHeight(a.pos.x, a.pos.z, 1);
              o.stuckT = 0;
            }
          }
          if (o.direct) {
            o.tx = p.pos.x;
            o.tz = p.pos.z;
          }
          if (!o.seen && d < 25) {
            o.seen = true;
            if (o.type === RUNNER) this.sound.shriek(this._pan(a), this._gain(a, 40));
          }
          if (p.isDead) {
            // Feeding: they gather round the body.
            if (d < 1.4) this._face(a, Math.atan2(dx, dz), dt);
            else this._steer(a, p.pos.x, p.pos.z, o.speed * 0.6, dt);
            if (Math.random() < dt * 0.8) z.swipe = 1;
            break;
          }
          if (o.type === BLOATER && this._inReach(a, d, o.T.reach)) {
            o.mode = 'swell';
            o.t = 0;
            break;
          }
          if (this._inReach(a, d, o.T.reach)) {
            o.mode = 'attack';
            o.t = 0;
            o.hit = false;
            z.swipe = 1;
            break;
          }
          // The brute: a charge from a little way off.
          if (o.type === BRUTE) {
            o.chargeT -= dt;
            if (o.chargeT <= 0 && d > 5 && d < 16 && o.direct) {
              o.mode = 'charge';
              o.t = 0;
              this.sound.roar(this._pan(a), this._gain(a, 60));
              break;
            }
          }
          this._steer(a, o.tx, o.tz, o.speed, dt);
          break;
        }
        case 'charge': {
          const dx = p.pos.x - a.pos.x;
          const dz = p.pos.z - a.pos.z;
          const d = Math.hypot(dx, dz);
          a.heading = dampAngle(a.heading, Math.atan2(dx, dz), 2.2, dt);
          a.moveSpeed = 6.8;
          a.anim.sprint = true;
          if (!p.isDead && this._inReach(a, d, 1.6)) {
            this._hitJay(a, o.T.dmg * 1.15, true);
            o.mode = 'recover';
            o.t = 0;
          } else if (o.t > 2.2 || a.blocked > 0.4) {
            o.mode = 'recover';
            o.t = 0;
          }
          if (o.mode === 'recover') o.chargeT = 6 + Math.random() * 4;
          break;
        }
        case 'attack': {
          const dx = p.pos.x - a.pos.x;
          const dz = p.pos.z - a.pos.z;
          this._face(a, Math.atan2(dx, dz), dt);
          // A runner keeps lunging in as it swings.
          if (o.type === RUNNER) a.moveSpeed = 1.5;
          if (!o.hit && o.t >= o.T.windup) {
            o.hit = true;
            const d = Math.hypot(dx, dz);
            if (!p.isDead && this._inReach(a, d, o.T.reach + 0.45)) this._hitJay(a, o.T.dmg, o.type === BRUTE);
          }
          if (o.t >= o.T.windup + o.T.recover) {
            o.mode = 'chase';
            o.t = 0;
          }
          break;
        }
        case 'recover': {
          a.moveSpeed = 0;
          if (o.t > 1.2) {
            o.mode = 'chase';
            o.t = 0;
          }
          break;
        }
        case 'stagger': {
          a.moveSpeed = 0;
          a.vel.multiplyScalar(0.85);
          if (o.t > o.stagger) {
            o.mode = 'chase';
            o.t = 0;
          }
          break;
        }
        case 'swell': {
          // The bloater, next to him: swelling and gurgling for a moment, then it goes.
          this._face(a, Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z), dt);
          if (o.t > o.T.windup) {
            o.selfBurst = true;
            a.damage(a.health + 1, 'bloater', 'burst');
          }
          break;
        }
        default:
          o.mode = 'chase';
      }
      // A groan now and then.
      o.groanT -= dt;
      if (o.groanT <= 0) {
        o.groanT = 3 + Math.random() * 7;
        o.wantGroan = true;
      }
    }

    /** Back outside and in again through a barricade (a body blown out of the zone). */
    _rehome(a) {
      const o = a.ob;
      const A = this.arena;
      let best = null;
      let bd = Infinity;
      for (const e of A.entries) {
        if (!A.open[e.zone] || e.kind !== 'window') continue;
        const d = Math.hypot(e.x - a.pos.x, e.z - a.pos.z);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (!best) return;
      o.entry = best;
      o.mode = 'approach';
      o.t = 0;
      o.lost = 0;
    }

    /**
     * Can a Hungry `d` metres away (on the flat) get its hands on him? Level with him, or under him when he
     * stands on a parked car's roof or anything else up to 3 m (it reaches up for his legs, a little further).
     */
    _inReach(a, d, reach) {
      const dy = this.game.player.pos.y - a.pos.y;
      if (dy > -1.6 && dy < 1.6) return d < reach;
      return dy >= 1.6 && dy < 3 && d < reach + 1.1;
    }

    /** A Hungry lands a blow. */
    _hitJay(a, dmg, heavy) {
      const g = this.game;
      const p = g.player;
      if (p.inVehicle) return;
      if (p.pos.y - a.pos.y >= 1.6) {
        // Grabbed by the legs from below: dragged off the roof, down among them.
        const l = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) || 1;
        p.vel.x -= ((p.pos.x - a.pos.x) / l) * 3.5;
        p.vel.z -= ((p.pos.z - a.pos.z) / l) * 3.5;
        p.vel.y = 1;
        p.knock(dmg, 'melee');
      } else if (heavy) {
        const l = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) || 1;
        p.vel.x += ((p.pos.x - a.pos.x) / l) * 7;
        p.vel.z += ((p.pos.z - a.pos.z) / l) * 7;
        p.vel.y = 3.5;
        p.knock(dmg, 'melee');
      } else p.damage(dmg, 'melee');
      if (g.audio.meleeHit) g.audio.meleeHit(heavy ? 'blunt' : 'fist');
      if (g.audio.playerHit) g.audio.playerHit(this._pan(a), p.armor > 0);
      g.cameraRig.addShake(heavy ? 0.5 : 0.22);
      VH.events.emit('player:shot', { from: a, x: a.pos.x, z: a.pos.z, damage: dmg });
    }

    // -------------------------------------------------------- what happens
    _hurt(e) {
      const a = e.agent;
      const o = a.ob;
      const r = this.run;
      if (!r || e.source !== 'player') return;
      r.hits++;
      // Ten points a hit, up to a hundred from each of them.
      if (o.hitPts < 100) {
        o.hitPts += 10;
        this._award(10, false);
      }
      // A heavy hit staggers a shambler or a runner for a moment.
      if ((o.type === SHAMBLER || o.type === RUNNER) && (e.amount > 55 || (e.hit && e.hit.head)) && (o.mode === 'chase' || o.mode === 'attack')) {
        o.mode = 'stagger';
        o.stagger = 0.3 + Math.random() * 0.25;
        o.t = 0;
      }
    }

    _died(e) {
      const a = e.agent;
      const o = a.ob;
      const r = this.run;
      const g = this.game;
      const i = this.hungry.indexOf(a);
      if (i >= 0) this.hungry.splice(i, 1);
      this._corpses.push(a);
      if (o.entry && o.entry.busy && o.mode === 'through') o.entry.busy = 0;
      a.anim.infected.swipe = 0;
      a.anim.infected.climb = 0;
      if (!r) return;
      const byJay = e.source === 'player' || e.source === 'burst';
      // (A bloater set off by another one's own swell is no more Jay's doing than that one was.)
      if (o.type === BLOATER) this._burst(a, o.selfBurst || e.source === 'bloater' ? 'bloater' : 'burst');
      if (!byJay) return;
      r.kills++;
      r.byType[o.type]++;
      const head = !!(e.hit && e.hit.head);
      const melee = e.kind === 'melee';
      if (head) r.heads++;
      if (melee) r.melee++;
      // The chain.
      r.chain++;
      r.chainT = COMBO_TIME;
      r.bestChain = Math.max(r.bestChain, r.chain);
      const m = Math.min(MAX_MULT, 1 + Math.floor(r.chain / 3));
      if (m > r.mult) {
        r.mult = m;
        r.bestMult = Math.max(r.bestMult, m);
        this.sound.combo(m);
        this.ui.combo(m);
        if (m >= MAX_MULT && g.achievements) g.achievements.unlock('ob_combo');
      }
      const base = o.T.points + (head ? 50 : 0) + (melee ? 80 : 0);
      this._award(base, true, head ? 'Headshot' : melee ? 'Up close' : null, a);
      if (e.source === 'burst') {
        r.chainKills++;
        if (r.chainKills >= 5 && g.achievements) g.achievements.unlock('ob_chain');
      }
      if (o.type === BRUTE && g.achievements) g.achievements.unlock('ob_brute');
      // Now and then they drop something: ammo for what he holds, armour, a first-aid kit.
      const w = g.combat.weapon;
      // (More ammo the less he has left: nobody should be down to the knife for long.)
      const low = w && w.ammoType && (g.combat.ammo[w.ammoType] || 0) < (w.magSize || 10) * 2;
      const roll = Math.random() - (low ? 0.1 : 0);
      if (roll < 0.06 && w && w.ammoType) g.combat.addPickup('ammo', w.id, Math.max(w.magSize || 10, 20), a.pos.x, a.pos.y + 0.6, a.pos.z, 0, true);
      else if (roll < 0.065) g.combat.addPickup('armor', null, 25, a.pos.x, a.pos.y + 0.6, a.pos.z, 0, true);
      else if (roll < 0.09) g.combat.addPickup('health', null, 35, a.pos.x, a.pos.y + 0.6, a.pos.z, 0, true);
      // Rarer: a power-up (one at a time).
      else if (roll > 0.982 && !this._power && this.arena.inside(a.pos.x, a.pos.z)) this._powerDrop(a.pos.x, a.pos.z);
    }

    // ------------------------------------------------------------ power-ups
    /**
     * A glowing token that floats where one of them fell: Double Points (30 s), Max Ammo (every pool full),
     * Carpenter (every barricade in the open sectors whole again). Walk through it; gone after 20 s.
     */
    _powerDrop(x, z) {
      const kinds = ['double', 'ammo', 'planks'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const m = this.arena.powerMesh(kind);
      if (!m) return;
      m.position.set(x, 1.1, z);
      m.visible = true;
      this._power = { kind, x, z, t: 0, mesh: m };
    }

    _powerStep(dt) {
      const pw = this._power;
      if (!pw) return;
      pw.t += dt;
      const m = pw.mesh;
      m.rotation.y += dt * 2.2;
      m.position.y = 1.1 + Math.sin(pw.t * 3) * 0.12;
      // Blinking out in its last five seconds.
      m.visible = pw.t < 15 || Math.sin(pw.t * 18) > -0.2;
      const p = this.game.player;
      if (!p.isDead && Math.abs(p.pos.x - pw.x) < 1.2 && Math.abs(p.pos.z - pw.z) < 1.2) this._powerTake(pw);
      else if (pw.t > 20) this._powerClear();
    }

    _powerTake(pw) {
      const g = this.game;
      const r = this.run;
      this._powerClear();
      this.sound.power();
      if (pw.kind === 'double') {
        r.doubleT = 30;
        this.ui.banner('DOUBLE POINTS', 'Everything counts twice for 30 seconds.', 'clear');
      } else if (pw.kind === 'ammo') {
        const c = g.combat;
        for (const id of Object.keys(c.inventory)) {
          const w = VH.Combat.def(id);
          if (!w || !w.ammoType) continue;
          c.addAmmo(w.ammoType, c.ammoRoom(w.ammoType));
          if (w.magSize && w.kind !== 'thrown') c.inventory[id].mag = w.magSize;
        }
        this.ui.banner('MAX AMMO', 'Every gun full.', 'clear');
      } else {
        let n = 0;
        for (const e of this.arena.entries) {
          if (e.kind !== 'window' || !this.arena.open[e.zone]) continue;
          while (this.arena.repairPlank(e)) n++;
        }
        this.sound.hammer();
        this._award(Math.min(200, n * 10), false, 'Carpenter');
        this.ui.banner('CARPENTER', 'Every barricade nailed back up.', 'clear');
      }
      r.powers = (r.powers || 0) + 1;
    }

    _powerClear() {
      if (this._power) this._power.mesh.visible = false;
      this._power = null;
    }

    /** The bloater goes off: a wet blast that hurts Jay and throws (and kills) the Hungry round it. */
    _burst(a, source) {
      const g = this.game;
      const x = a.pos.x;
      const y = a.pos.y;
      const z = a.pos.z;
      if (g.fx) {
        // Wet, not fiery: blood every way, and a sickly green cloud that hangs.
        for (let k = 0; k < 10; k++) g.fx.blood(x, y + 1.1, z, Math.random() - 0.5, 0.3 + Math.random() * 0.6, Math.random() - 0.5, 2.6);
        if (g.fx.dust) g.fx.dust(x, y + 0.3, z, 4);
        for (let k = 0; k < 26; k++) {
          const ang = Math.random() * Math.PI * 2;
          const sp = 1 + Math.random() * 4;
          g.fx.soft.emit({
            x: x + Math.cos(ang) * 0.4, y: y + 0.6 + Math.random(), z: z + Math.sin(ang) * 0.4,
            vx: Math.cos(ang) * sp, vy: 0.5 + Math.random() * 1.5, vz: Math.sin(ang) * sp,
            life: 2 + Math.random() * 2, size: 1.2, size1: 4.5, r: 0.22, g: 0.3, b: 0.08, a: 0.5, drag: 1.6, grav: -0.15,
          });
        }
      }
      this.sound.burst(this._pan(a), this._gain(a, 40));
      const near = clamp(1 - Math.hypot(g.player.pos.x - x, g.player.pos.z - z) / 25, 0, 0.6);
      g.cameraRig.addShake(near);
      if (near > 0.3 && g.renderer.post && g.renderer.post.pulse) g.renderer.post.pulse(0.25 * near, [0.35, 0.6, 0.08]);
      // The Hungry round it (crowd.js's explosion listener throws and hurts them; credit to Jay if he set it off).
      VH.events.emit('explosion', { x, y, z, radius: 4.8, power: 0.5, source: source === 'burst' ? 'burst' : 'bloater', damage: 260 });
      // Jay.
      const p = g.player;
      const d = Math.hypot(p.pos.x - x, p.pos.y + 0.9 - y - 0.9, p.pos.z - z);
      if (d < 4.6 && !p.inVehicle && !p.isDead) {
        const k = 1 - d / 4.6;
        if (d < 2) {
          p.vel.x += ((p.pos.x - x) / (d || 1)) * 6 * k;
          p.vel.z += ((p.pos.z - z) / (d || 1)) * 6 * k;
          p.vel.y = 3 * k;
          p.knock(14 + 50 * k, 'blast');
        } else p.damage(14 + 50 * k, 'blast');
        VH.events.emit('player:shot', { from: a, x, z, damage: 30 });
      }
    }

    _playerHurt(e) {
      const r = this.run;
      if (!r || e.amount <= 0) return;
      // Getting hit knocks the multiplier down a step or two.
      if (r.chain > 0) {
        r.chain = Math.floor(r.chain / 2);
        r.mult = Math.min(MAX_MULT, 1 + Math.floor(r.chain / 3));
        this.ui.combo(r.mult, true);
      }
    }

    /** Points (and score, times the multiplier, if `mult`). */
    _award(n, mult, why, at) {
      const r = this.run;
      if (!r || r.dead) return;
      const k = r.doubleT > 0 ? 2 : 1;
      r.points += n * k;
      const s = n * k * (mult ? r.mult : 1);
      r.score += s;
      if (why || at) this.ui.pop(s, why, r.mult > 1 && mult);
    }

    _spend(n) {
      const r = this.run;
      if (r.points < n) {
        this.sound.deny();
        this.game.hud.showToast('Not enough points (' + n.toLocaleString('en-US') + ' needed)');
        return false;
      }
      r.points -= n;
      r.spent += n;
      this.sound.buy();
      return true;
    }

    // ------------------------------------------------------------- spending
    _buyGate(gt) {
      if (!this.run || gt.open) return 0.5;
      if (!this._spend(gt.def.price)) return 1;
      this._wasOpen = this.arena.open.slice();
      this.arena.openGate(gt);
      this.run.gates++;
      this.sound.gate();
      // (The sector on the far side: the one that wasn't open before, or the one beyond him if both were.)
      const P = this.game.player.pos;
      const far = gt.def.zones.find((q) => !this._wasOpen[q]) || this.arena.gateFar(gt, P.x, P.z);
      this.ui.banner('SECTOR ' + VH.OutbreakArena.ZONE_LETTERS[far] + ' OPEN', VH.OutbreakArena.ZONE_NAMES[far] + ': more room, more of them.');
      if (this.arena.allOpen && this.game.achievements) this.game.achievements.unlock('ob_gates');
      return 1;
    }

    _buyStation(st) {
      const g = this.game;
      const c = g.combat;
      if (!this.run) return 0.5;
      if (st.kind === 'armour') {
        const p = g.player;
        if (p.armor >= p.maxArmor - 1) {
          g.hud.showToast('Your vest is already whole.');
          return 0.8;
        }
        if (!this._spend(st.price)) return 1;
        p.armor = p.maxArmor;
        if (g.audio.armorPickup) g.audio.armorPickup();
        g.hud.showToast('Kevlar vest on: full armour');
        return 1;
      }
      if (st.kind === 'medkit') {
        const p = g.player;
        if (p.health >= p.maxHealth - 1) {
          g.hud.showToast('You\'re fine. For now.');
          return 0.8;
        }
        if (!this._spend(st.price)) return 1;
        p.heal(p.maxHealth);
        if (g.audio.healthPickup) g.audio.healthPickup();
        g.hud.showToast('Patched up');
        return 1;
      }
      const w = VH.Combat.def(st.id);
      if (!w) return 0.5;
      if (st.kind === 'throw') {
        const pool = VH.Data.ammoTypes[w.ammoType];
        if (pool && c.ammoRoom(w.ammoType) <= 0) {
          g.hud.showToast('You can\'t carry any more.');
          return 0.8;
        }
        if (!this._spend(st.price)) return 1;
        c.giveWeapon(st.id, st.n || 3, true);
        if (!c.has(c.current) || c.current === 'fists') c.select(st.id);
        g.hud.showToast(w.name + ' x' + (st.n || 3));
        return 1;
      }
      // A gun: new, or (owned) its ammo topped up for half.
      if (c.has(st.id)) {
        if (!w.ammoType || c.ammoRoom(w.ammoType) <= 0) {
          g.hud.showToast('Full up on ' + ((VH.Data.ammoTypes[w.ammoType] || {}).name || 'ammo') + '.');
          return 0.8;
        }
        const cost = Math.round(st.price / 2 / 10) * 10;
        if (!this._spend(cost)) return 1;
        const added = c.addAmmo(w.ammoType, Math.max(w.magSize * 4, w.startAmmo || 0));
        if (g.audio.ammoPickup) g.audio.ammoPickup();
        g.hud.showToast('+' + added + ' ' + ((VH.Data.ammoTypes[w.ammoType] || {}).name || 'rounds'));
        return 1;
      }
      if (!this._spend(st.price)) return 1;
      c.giveWeapon(st.id, Math.max(w.magSize * 3, w.startAmmo || 0), true);
      c.select(st.id);
      g.hud.notify({ title: w.name, text: 'Off the wall and in your hands. Its ammo costs half the price here.', icon: '✦', duration: 3500 });
      return 1;
    }

    /** Rounds fired (for the accuracy on the game-over screen): what left the magazine of the gun in his hands. */
    _countShots(r) {
      const c = this.game.combat;
      const w = c.weapon;
      const inv = w && c.inventory[w.id];
      if (!inv || w.kind === 'melee' || w.kind === 'thrown') {
        this._shotW = null;
        return;
      }
      if (this._shotW === w.id && inv.mag < this._shotMag) r.shots += this._shotMag - inv.mag;
      this._shotW = w.id;
      this._shotMag = inv.mag;
    }

    /** The wall-buys' prompts say what pressing will cost now (a gun he has: its ammo, for half). */
    _labels() {
      const c = this.game.combat;
      const P = this.game.player.pos;
      this.arena.gateLabels(P.x, P.z);
      for (const it of this.arena.items) {
        if (it.kind !== 'ob_buy' || !it.enabled) continue;
        const st = it.station;
        if (st.kind !== 'weapon') continue;
        const owned = c.has(st.id);
        it.label = owned ? st.name + ' ammo (' + Math.round(st.price / 20) * 10 + ' pts)' : st.name + ' (' + st.price + ' pts)';
      }
    }

    /** Hold the Interact key at a barricade: a plank every half second. */
    _repairHold(dt) {
      const g = this.game;
      const cur = g.interaction.current;
      this._holdT = (this._holdT || 0) - dt;
      if (!cur || cur.kind !== 'ob_repair' || !g.input.down('interact') || g.player.state !== 'ground') return;
      if (this._holdT <= 0) this._repair(cur.entry);
    }

    _repair(e) {
      const r = this.run;
      if (!r || this._holdT > 0) return 0.1;
      // Not with one of them in the gap.
      for (const a of this.hungry) {
        if (a.ob.entry === e && a.ob.mode === 'through') return 0.3;
      }
      if (!this.arena.repairPlank(e)) return 0.3;
      this._holdT = 0.5;
      this.sound.hammer();
      r.planks++;
      this.store.totals.planks = (this.store.totals.planks || 0) + 1;
      if (this.store.totals.planks >= 50 && this.game.achievements) this.game.achievements.unlock('ob_handy');
      if (r.planksWave < REPAIR_CAP) {
        r.planksWave++;
        this._award(10, false, 'Barricade');
      }
      return 0.45;
    }

    // ------------------------------------------------------------ the crate
    _useCrate() {
      const c = this.arena.crate;
      const g = this.game;
      if (!this.run) return 0.5;
      if (c.state === 'offer' && c.pick) {
        // Take what came out.
        const w = VH.Combat.def(c.pick);
        if (w) {
          if (w.kind === 'thrown') g.combat.giveWeapon(c.pick, 4, true);
          else g.combat.giveWeapon(c.pick, Math.max((w.magSize || 1) * 3, w.startAmmo || 0), true);
          g.combat.select(c.pick);
          g.hud.notify({ title: w.name, text: 'Out of the crate and into your hands.', icon: '✦', duration: 3000 });
          if (g.audio.weaponPickup) g.audio.weaponPickup();
        }
        this._closeCrate();
        return 0.8;
      }
      if (c.state !== 'shut') return 0.4;
      if (!this._spend(950)) return 1;
      this.run.crates++;
      c.state = 'rolling';
      c.t = 0;
      c.k = 0;
      c.uses++;
      // After a few goes it may turn up nothing but a teddy bear, and the drop moves elsewhere.
      c.dud = c.uses > 3 && Math.random() < 0.2;
      return 0.5;
    }

    _crateStep(dt) {
      const POOL = CRATE_POOL;
      const c = this.arena && this.arena.crate;
      if (!c || !this.run) return;
      const g = this.game;
      if (c.state === 'rolling') {
        c.t += dt;
        c.lid.rotation.x = -Math.min(1, c.t * 2.5) * 1.9;
        // The roulette: models flicker past, slowing down.
        const period = 0.07 + c.t * c.t * 0.035;
        c.k += dt;
        if (c.k >= period) {
          c.k = 0;
          const id = POOL[Math.floor(Math.random() * POOL.length)];
          this._crateShow(id);
          this.sound.tick(Math.floor(c.t * 4));
        }
        if (c.t > 3.6) {
          if (c.dud) {
            c.state = 'dud';
            c.t = 0;
            this._crateShow(null);
            this.ui.banner('A TEDDY BEAR', 'Somebody\'s idea of a joke. The next drop lands somewhere else (points back).');
            this.run.points += 950;
            this.run.spent -= 950;
          } else {
            const pick = POOL[Math.floor(Math.random() * POOL.length)];
            this._crateShow(pick);
            c.pick = pick;
            c.state = 'offer';
            c.t = 0;
            const w = VH.Combat.def(pick);
            if (this.arena.crateItem) this.arena.crateItem.label = 'Take the ' + (w ? w.name : pick);
          }
        }
      } else if (c.state === 'offer') {
        c.t += dt;
        if (c.show) c.show.rotation.y += dt * 1.2;
        if (c.t > 9) this._closeCrate();
      } else if (c.state === 'dud') {
        c.t += dt;
        if (c.t > 2.5) {
          this._closeCrate();
          // Away to another open sector (if there is one).
          const A = this.arena;
          const spots = A.crateSpots.map((s, i) => i).filter((i) => i !== c.spot && A.open[A.crateSpots[i].zone]);
          if (spots.length) {
            A.moveCrate(spots[Math.floor(Math.random() * spots.length)]);
            g.hud.showToast('The airdrop crate has moved: look for its beacon on the map.');
          }
          c.uses = 0;
        }
      }
    }

    _crateShow(id) {
      const c = this.arena.crate;
      if (c.show) {
        c.group.remove(c.show);
        c.show = null;
      }
      if (!VH.WeaponModels) return;
      // (Each model made once and kept: the roulette flicks through a couple of dozen in a few seconds.)
      const keep = this._crateModels || (this._crateModels = {});
      const key = id || 'bear';
      let m = keep[key];
      if (!m && id) m = keep[key] = VH.WeaponModels.pickup(id);
      else if (!m) {
        // The teddy bear: three brown spheres.
        m = keep[key] = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.95 });
        const s = new THREE.SphereGeometry(0.16, 10, 8);
        const head = new THREE.Mesh(s, mat);
        head.position.y = 0.22;
        head.scale.setScalar(0.8);
        m.add(new THREE.Mesh(s, mat), head);
      }
      m.position.set(0, 1.25, 0);
      m.rotation.y = 0;
      c.show = m;
      c.group.add(m);
    }

    _closeCrate() {
      const c = this.arena.crate;
      c.state = 'shut';
      c.t = 0;
      c.pick = null;
      c.lid.rotation.x = 0;
      if (c.show) {
        c.group.remove(c.show);
        c.show = null;
      }
      if (this.arena.crateItem) this.arena.crateItem.label = VH.OutbreakArena.CRATE_LABEL;
    }

    // ------------------------------------------------------------- odds and ends
    /** Out of the zone somehow (a blast over a fence, a glitch): a warning, then back in. */
    _leash(dt) {
      const g = this.game;
      const p = g.player;
      const r = this.run;
      if (p.isDead || p.state !== 'ground' && p.state !== 'air') return;
      const out = !this.arena.inside(p.pos.x, p.pos.z) || p.pos.y > 6;
      r.outT = out ? r.outT + dt : 0;
      if (out && r.outT > 0.2 && r.outT - dt <= 0.2) g.hud.showToast('Back inside the fence!');
      if (r.outT > OUT_GRACE) {
        r.outT = 0;
        this.unstick();
      }
    }

    /** The nearest few groan (not every one at once). */
    _groans() {
      const g = this.game;
      let n = 0;
      for (const a of this.hungry) {
        const o = a.ob;
        if (!o.wantGroan) continue;
        o.wantGroan = false;
        if (a.dead || n >= 2) continue;
        const d = a.camDist || 99;
        if (d > 45) continue;
        n++;
        this.sound.groan(o.type, this._pan(a), this._gain(a, 30));
      }
    }

    /** Bodies: the oldest ones go once there are too many (out of sight first). */
    _tidy() {
      const c = this.game.crowd;
      const list = this._corpses;
      for (let i = list.length - 1; i >= 0; i--) {
        const a = list[i];
        if (a.removed) {
          list.splice(i, 1);
          continue;
        }
        const old = a.deadTime > 40 || (a.deadTime > 15 && !a.visible);
        if (old || (list.length > CORPSES && i === 0)) {
          c.remove(a);
          list.splice(i, 1);
        }
      }
    }

    // -------------------------------------------------------------- game over
    _gameOver() {
      const r = this.run;
      const g = this.game;
      r.dead = true;
      r.overT = 0;
      this.sound.over();
      this.sound.musicStop(1.2);
      g.slowmo(1.6, 0.35);
      // The table.
      const s = this.store;
      s.totals.games++;
      s.totals.kills += r.kills;
      s.totals.brutes = (s.totals.brutes || 0) + r.byType[BRUTE];
      s.totals.bestWave = Math.max(s.totals.bestWave || 0, r.wave);
      r.rank = -1;
      if (r.score > 0) {
        const row = { score: r.score, wave: r.wave, kills: r.kills, ini: s.ini || 'JAY', date: new Date().toISOString().slice(0, 10) };
        s.scores.push(row);
        s.scores.sort((a, b) => b.score - a.score || b.wave - a.wave);
        s.scores = s.scores.slice(0, 10);
        r.rank = s.scores.indexOf(row);
        r.row = row;
      }
      this._save();
      if (r.score >= 50000 && g.achievements) g.achievements.unlock('ob_score');
      this.ui.dying(r);
      VH.events.emit('outbreak:over', { wave: r.wave, score: r.score });
    }

    _showOver() {
      const g = this.game;
      g.state = 'paused';
      g.audio.setPaused(false);
      g.input.enabled = false;
      g.input.releaseAll();
      g.input.exitLock();
      g.ui.hideAll();
      document.body.classList.add('in-menu');
      this.ui.showOver(this.run, this.store);
    }

    /** Initials for the table row just made (game-over screen). */
    setInitials(ini) {
      const v = String(ini || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
      if (!v) return;
      this.store.ini = v;
      const r = this.run;
      if (r && r.row) r.row.ini = v;
      this._save();
    }

    _save() {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(this.store));
      } catch (e) {
        // Private mode: the table lasts until the tab closes.
      }
    }

    stats(r) {
      const acc = r.shots ? Math.min(100, Math.round((r.hits / r.shots) * 100)) : 0;
      const t = Math.floor(r.t);
      return [
        ['Wave reached', String(r.wave)],
        ['Score', r.score.toLocaleString('en-US')],
        ['Kills', String(r.kills)],
        ['Headshots', String(r.heads)],
        ['Up close', String(r.melee)],
        ['Runners · Bloaters · Brutes', r.byType[RUNNER] + ' · ' + r.byType[BLOATER] + ' · ' + r.byType[BRUTE]],
        ['Best multiplier', 'x' + r.bestMult + ' (' + r.bestChain + ' in a row)'],
        ['Accuracy', acc + '%'],
        ['Planks nailed back', String(r.planks)],
        ['Gates opened', r.gates + ' of 4'],
        ['Points spent', r.spent.toLocaleString('en-US')],
        ['Power-ups', String(r.powers || 0)],
        ['Survived', Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')],
      ];
    }
  }

  Outbreak.TYPES = TYPES;
  Outbreak.waveSize = waveSize;
  VH.Outbreak = Outbreak;
})();
