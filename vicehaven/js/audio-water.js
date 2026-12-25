/*
 * audio-water.js — the sounds of the water (VICEHAVEN 3.3, open water),
 * synthesised like the rest (audio.js building blocks; no audio files).
 *
 *   swimStroke(fast)    a hand going in and the pull (swim.js: player:stroke)
 *   dive()              a clean entry, head first (player:dive is followed by player:splash)
 *   climbOut()          water streaming off him as he hauls out (player:swimOut)
 *   boatHorn(big, pan)  a bay boat sounding off at you (marinas.js)
 *   hullSlap(k)         a hull landing off a wake (vehicle:land on a boat)
 *
 * The hull's hiss through the water is a voice of its own (vehicles/boats.js).
 */
(function () {
  'use strict';

  const VH = window.VH;
  if (!VH || !VH.AudioEngine) return;
  const AE = VH.AudioEngine.prototype;
  const { clamp } = VH.math;

  AE.swimStroke = function (fast) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const k = fast ? 1.25 : 1;
    this._hit({ t, freq: 1400 + Math.random() * 600, freqEnd: 700, type: 'bandpass', q: 0.8, attack: 0.01, decay: 0.16, peak: 0.07 * k });
    this._hit({ t: t + 0.05, brown: true, freq: 420, type: 'lowpass', q: 0.6, attack: 0.03, decay: 0.28, peak: 0.08 * k });
  };

  AE.climbOut = function () {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._hit({ t, brown: true, freq: 600, freqEnd: 240, type: 'lowpass', q: 0.6, attack: 0.02, decay: 0.45, peak: 0.16 });
    for (let i = 0; i < 5; i++) this._hit({ t: t + 0.2 + i * 0.09 + Math.random() * 0.05, freq: 2400 + Math.random() * 1800, type: 'bandpass', q: 3, attack: 0.003, decay: 0.05, peak: 0.03 });
  };

  AE.boatHorn = function (big, pan) {
    if (!this.ready || !this._drvLimit || !this._drvLimit('boathorn', 1.2)) return;
    const t = this.ctx.currentTime;
    const f = big ? 98 : 233;
    for (const [m, l] of [[1, 0.2], [1.5, 0.09], [2, 0.06]]) {
      this._tone({ t, freq: f * m, wave: 'sawtooth', peak: l * (big ? 1 : 0.7), attack: 0.06, decay: big ? 1.6 : 0.7, lowpass: big ? 900 : 1800, pan: clamp(pan || 0, -1, 1) });
    }
  };

  AE.hullSlap = function (k) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    k = clamp(k, 0.2, 1);
    this._hit({ t, brown: true, freq: 700, freqEnd: 160, type: 'lowpass', q: 0.8, attack: 0.004, decay: 0.3 + 0.2 * k, peak: 0.5 * k });
    this._hit({ t, freq: 2200, freqEnd: 900, type: 'bandpass', q: 0.6, attack: 0.01, decay: 0.5, peak: 0.12 * k });
  };

  // Hooked to the game's events once the engine exists (audio.js makes one: VH.game.audio).
  let bound = false;
  function bind() {
    if (bound || !VH.events) return;
    bound = true;
    const a = () => VH.game && VH.game.audio;
    VH.events.on('player:stroke', (e) => {
      const au = a();
      if (au && au.swimStroke) au.swimStroke(e && e.fast);
    });
    VH.events.on('player:swimOut', () => {
      const au = a();
      if (au && au.climbOut) au.climbOut();
    });
    VH.events.on('vehicle:land', (e) => {
      const au = a();
      if (!au || !au.hullSlap || !e || !e.v || e.v.kind !== 'boat' || e.v.driver !== 'player') return;
      au.hullSlap((e.impact || 3) / 10);
    });
  }
  if (VH.events) bind();
  else window.addEventListener('load', bind);
})();
