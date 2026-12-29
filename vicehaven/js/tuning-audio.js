/*
 * tuning-audio.js — the sounds of Torque Monkeys' work (tuning.js): a turbo's
 * whistle and whoosh as it spools, its blow-off when the throttle shuts, and
 * the horns the shop fits. All procedural, on the engine-voice machinery of
 * audio-drive.js (VH.AudioEngine.voiceKit).
 *
 *   audio.createTurbo()             a voice: update({ gain, spool 0..1, rpm 0..1 })
 *   audio.blowOff(spool)            the "pssh-tutu-tu" of the dump valve
 *   audio.createHorn(style)         a horn voice (feedback.js passes v.hornStyle):
 *                                   truck, air, twotone, clown, duck, tune (a melody while
 *                                   it's held: "Monkey Business"); none = the stock horn
 */
(function () {
  'use strict';

  const VH = window.VH;
  const AE = VH.AudioEngine && VH.AudioEngine.prototype;
  const kit = VH.AudioEngine && VH.AudioEngine.voiceKit;
  if (!AE || !kit) return;
  const { Voice, curve, num } = kit;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // ------------------------------------------------------------------ turbo
  class TurboVoice extends Voice {
    _level(p) {
      return clamp(num(p.gain, 0), 0, 1.5) * clamp(num(p.spool, 0) * 1.4, 0, 1);
    }

    _build(ctx, n, e) {
      // The whistle: a sine an octave or two up with the spool, slightly detuned against a second.
      n.w1 = this._osc(ctx, 'sine', 2200);
      n.w2 = this._osc(ctx, 'sine', 2210);
      const wg = this._gain(ctx, 0.5);
      n.w1.connect(wg);
      n.w2.connect(wg);
      n.wg = this._gain(ctx, 0);
      wg.connect(n.wg);
      n.wg.connect(n.out);
      // The whoosh: air through the intake, band-passed white noise.
      const air = this._loop(ctx, e.white);
      n.bp = this._filter(ctx, 'bandpass', 1800, 0.9);
      n.ag = this._gain(ctx, 0);
      air.connect(n.bp);
      n.bp.connect(n.ag);
      n.ag.connect(n.out);
    }

    _apply(p, t, level) {
      const n = this.n;
      const s = clamp(num(p.spool, 0), 0, 1);
      const f = 1600 + 5200 * s * (0.7 + 0.3 * clamp(num(p.rpm, 0), 0, 1));
      this._to(n.w1.frequency, 'f1', f, t, 0.05, true);
      this._to(n.w2.frequency, 'f2', f * 1.004, t, 0.05, true);
      this._to(n.wg.gain, 'wg', 0.018 + 0.03 * s, t, 0.06);
      this._to(n.bp.frequency, 'bp', 900 + 2400 * s, t, 0.06, true);
      this._to(n.ag.gain, 'ag', 0.12 * s, t, 0.06);
      this._mix(p, t, level * 0.6);
    }
  }

  AE.createTurbo = function () {
    return new TurboVoice(this);
  };

  /** The dump valve: a sharp hiss falling away, then a little flutter. */
  AE.blowOff = function (spool) {
    if (!this.ready || !this._hit) return;
    const t = this.ctx.currentTime;
    const k = clamp(spool || 1, 0.3, 1);
    this._hit({ t, type: 'bandpass', freq: 3600, freqEnd: 1300, q: 0.9, peak: 0.22 * k, attack: 0.004, decay: 0.32 });
    this._hit({ t, type: 'highpass', freq: 5200, q: 0.6, peak: 0.08 * k, attack: 0.002, decay: 0.18 });
    for (let i = 0; i < 4; i++) this._hit({ t: t + 0.08 + i * 0.055, type: 'bandpass', freq: 700 - i * 60, q: 3, peak: (0.1 - i * 0.02) * k, attack: 0.003, decay: 0.035, brown: true });
  };

  // ------------------------------------------------------------------- horns
  // [frequencies, wave, filter (lowpass Hz), drive]
  const HORNS = {
    truck: [[155, 196, 233], 'sawtooth', 1400, 1.8],
    air: [[311, 370, 466], 'sawtooth', 2600, 1.5],
    twotone: [[440, 554], 'square', 2200, 1.3],
    clown: [[880, 1175], 'square', 3800, 1.1],
    duck: [[620], 'square', 1800, 2.2],
  };
  // "Monkey Business": an original eight-bar tune (semitones from A4, beats of 0.15 s), looped while held.
  const TUNE = [[0, 1], [3, 1], [7, 1], [10, 2], [7, 1], [10, 1], [12, 3], [null, 1], [12, 1], [10, 1], [7, 1], [5, 1], [3, 2], [0, 2], [null, 2]];
  const BEAT = 0.15;

  class TunedHorn extends Voice {
    constructor(engine, style) {
      super(engine);
      this.style = style;
      this._t0 = 0;
      this._note = -1;
    }

    _level(p) {
      return p.on ? clamp(num(p.gain, 0), 0, 1.5) : 0;
    }

    _build(ctx, n, e) {
      const def = HORNS[this.style] || [[440], 'square', 2400, 1.4];
      const pre = this._gain(ctx, 1);
      n.osc = [];
      const freqs = this.style === 'tune' ? [440, 880] : def[0];
      for (const f of freqs) {
        const o = this._osc(ctx, this.style === 'tune' ? 'square' : def[1], f);
        const g = this._gain(ctx, (this.style === 'tune' ? 0.55 : 0.5) / Math.sqrt(freqs.length));
        o.connect(g);
        g.connect(pre);
        n.osc.push(o);
      }
      // The duck's quack: a fast wobble on the pitch.
      if (this.style === 'duck') {
        n.lfo = this._osc(ctx, 'triangle', 9);
        const d = this._gain(ctx, 90);
        n.lfo.connect(d);
        d.connect(n.osc[0].frequency);
      }
      const sh = this._node(ctx.createWaveShaper());
      sh.curve = curve(e, this.style === 'tune' ? 1.3 : def[3]);
      const lp = this._filter(ctx, 'lowpass', this.style === 'tune' ? 3000 : def[2], 1);
      const hp = this._filter(ctx, 'highpass', 180, 0.7);
      pre.connect(sh);
      sh.connect(lp);
      lp.connect(hp);
      hp.connect(n.out);
    }

    _apply(p, t, level) {
      const n = this.n;
      let g = level * 0.27;
      if (this.style === 'tune') {
        // Step through the tune while it's held (from the top each time it's pressed again).
        if (!p.on) this._note = -1;
        else {
          if (this._note < 0) this._t0 = t;
          let beat = (t - this._t0) / BEAT;
          let len = 0;
          for (const [, b] of TUNE) len += b;
          beat %= len;
          let i = 0;
          for (; i < TUNE.length; i++) {
            if (beat < TUNE[i][1]) break;
            beat -= TUNE[i][1];
          }
          const note = TUNE[Math.min(i, TUNE.length - 1)];
          if (note[0] === null) g = 0;
          else if (i !== this._note) {
            const f = 440 * Math.pow(2, note[0] / 12);
            n.osc[0].frequency.setValueAtTime(f, t);
            n.osc[1].frequency.setValueAtTime(f * 2.005, t);
          }
          // A little gap between notes.
          if (beat > TUNE[Math.min(i, TUNE.length - 1)][1] - 0.18) g *= 0.25;
          this._note = i;
        }
      }
      const last = this._last.out;
      if (last === undefined || Math.abs(g - last) > 1e-5) {
        this._last.out = g;
        n.out.gain.setTargetAtTime(g, t, g > (last || 0) ? 0.008 : 0.03);
      }
      if (n.pan) this._to(n.pan.pan, 'pan', clamp(num(p.pan, 0), -1, 1), t, 0.05, true);
    }
  }

  const stockHorn = AE.createHorn;
  AE.createHorn = function (style) {
    return style && (HORNS[style] || style === 'tune') ? new TunedHorn(this, style) : stockHorn.call(this);
  };
})();
