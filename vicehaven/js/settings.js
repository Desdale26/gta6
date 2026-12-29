/*
 * settings.js — every player-facing option, with defaults, quality presets,
 * key bindings and persistence to localStorage.
 *
 *   VH.settings.get('graphics.fov')         read a value by path
 *   VH.settings.set('graphics.fov', 70)     write, persist and broadcast
 *   VH.settings.applyPreset('medium')       set the graphics block from a preset
 *
 * Every change emits 'settings:changed' on VH.events with { path, value }, so
 * systems react to changes instead of polling.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const STORAGE_KEY = 'vicehaven.settings.v1';

  /**
   * Quality presets. Each one fills the whole graphics block except fov/showFps.
   * (Texture pass: anti-aliasing is a cheap FXAA in the post-processing except on Ultra, whose 4x MSAA
   * (msaa) is for a separate graphics card; Ultra's pixel ratio is capped at 1.25 like High's (on a high-DPI
   * screen the sharpness comes from the textures and the MSAA, not from more pixels) and its shadow map is
   * 3072. High now costs well under the old Ultra on an integrated GPU: docs/dev/reports/TEX-FIX.md.)
   */
  const PRESETS = {
    low: {
      renderScale: 0.75, maxPixelRatio: 1, shadows: 'off', drawDistance: 520,
      antialias: false, msaa: false, propDensity: 0.6, effects: 'low', textures: 'low',
    },
    medium: {
      renderScale: 0.9, maxPixelRatio: 1, shadows: 'low', drawDistance: 720,
      antialias: false, msaa: false, propDensity: 0.85, effects: 'medium', textures: 'medium',
    },
    high: {
      renderScale: 1.0, maxPixelRatio: 1.25, shadows: 'high', drawDistance: 950,
      antialias: true, msaa: false, propDensity: 1.0, effects: 'high', textures: 'high',
    },
    ultra: {
      renderScale: 1.0, maxPixelRatio: 1.25, shadows: 'ultra', drawDistance: 1400,
      antialias: true, msaa: true, propDensity: 1.0, effects: 'high', textures: 'ultra',
    },
  };

  /** Shadow tiers: shadow map resolution and the half-width of the area it covers. */
  const SHADOW_TIERS = {
    off: { enabled: false, mapSize: 0, extent: 0 },
    low: { enabled: true, mapSize: 1024, extent: 55 },
    high: { enabled: true, mapSize: 2048, extent: 85 },
    ultra: { enabled: true, mapSize: 3072, extent: 105 },
  };

  /**
   * Default key bindings. Each action has up to two codes (KeyboardEvent.code,
   * or Mouse0/1/2 for buttons). Actions for later phases are listed already so
   * the controls screen shows the whole scheme and bindings never need migrating.
   */
  const DEFAULT_BINDINGS = {
    moveForward: ['KeyW', 'ArrowUp'],
    moveBack: ['KeyS', 'ArrowDown'],
    moveLeft: ['KeyA', 'ArrowLeft'],
    moveRight: ['KeyD', 'ArrowRight'],
    sprint: ['ShiftLeft', 'ShiftRight'],
    jump: ['Space', null],
    parachute: ['Space', null], // (shares Space with Jump: one works on the ground, the other in the air)
    wingsuit: ['KeyQ', null], // spread / fold the wingsuit in a freefall (wingsuit.js)
    jetpack: ['KeyJ', null], // light / cut the jetpack (jetpack.js)
    crouch: ['ControlLeft', 'KeyC'],
    walk: ['CapsLock', null],
    interact: ['KeyE', null],
    vehicle: ['KeyF', null],
    reload: ['KeyR', null],
    fire: ['Mouse0', null],
    aim: ['Mouse2', null],
    weaponWheel: ['Tab', null],
    map: ['KeyM', null],
    daytime: ['KeyT', null],
    phone: ['KeyP', null],
    camera: ['KeyV', null],
    lookBehind: ['KeyB', null],
    horn: ['KeyH', null],
    radioSkip: ['KeyN', null],
    lights: ['KeyG', null],
    neon: ['KeyU', null],
    weapon1: ['Digit1', null],
    weapon2: ['Digit2', null],
    weapon3: ['Digit3', null],
    weapon4: ['Digit4', null],
    weapon5: ['Digit5', null],
    weapon6: ['Digit6', null],
    weapon7: ['Digit7', null],
    weapon8: ['Digit8', null],
    weapon9: ['Digit9', null],
    pause: ['Escape', 'Pause'],
    debug: ['F8', null],
  };

  /** Built-in graphics (a laptop's Intel chip, a phone's or tablet's), from the GPU string in lower case; not a separate Arc card. */
  function builtInGpu(gpu) {
    return /intel|uhd|iris|mali|adreno|swiftshader|llvmpipe|microsoft basic/.test(gpu) && !/arc(\(tm\))? [ab]\d{3}/.test(gpu);
  }

  /** Actions that may share a key (never live at the same time: on the ground, in the air). */
  const SHARES = { jump: 'parachute', parachute: 'jump' };
  /** True if no saved action other than `only` uses `code`. */
  function usedOnlyBy(sb, code, only) {
    for (const a of Object.keys(sb)) if (a !== only && Array.isArray(sb[a]) && sb[a].includes(code)) return false;
    return true;
  }

  /** Human-readable names and grouping for the controls screen. */
  const ACTION_INFO = {
    moveForward: { label: 'Move forward', group: 'On foot' },
    moveBack: { label: 'Move back', group: 'On foot' },
    moveLeft: { label: 'Move left', group: 'On foot' },
    moveRight: { label: 'Move right', group: 'On foot' },
    sprint: { label: 'Sprint (hold) / nitro in a car', group: 'On foot' },
    jump: { label: 'Jump / climb / handbrake', group: 'On foot' },
    parachute: { label: 'Open / close parachute (in the air)', group: 'On foot' },
    wingsuit: { label: 'Spread / fold the wingsuit (in a freefall)', group: 'On foot' },
    jetpack: { label: 'Jetpack on / off (once you have it)', group: 'On foot' },
    crouch: { label: 'Crouch (toggle)', group: 'On foot' },
    walk: { label: 'Walk (toggle)', group: 'On foot' },
    interact: { label: 'Interact / enter / exit', group: 'On foot' },
    camera: { label: 'Change camera', group: 'Camera' },
    lookBehind: { label: 'Look behind', group: 'Camera' },
    aim: { label: 'Aim', group: 'Combat' },
    fire: { label: 'Fire / attack', group: 'Combat' },
    reload: { label: 'Reload / set off limpets (next radio station in a car)', group: 'Combat' },
    weaponWheel: { label: 'Weapon wheel (hold)', group: 'Combat' },
    weapon1: { label: 'Weapon slot 1', group: 'Combat' },
    weapon2: { label: 'Weapon slot 2', group: 'Combat' },
    weapon3: { label: 'Weapon slot 3', group: 'Combat' },
    weapon4: { label: 'Weapon slot 4', group: 'Combat' },
    weapon5: { label: 'Weapon slot 5', group: 'Combat' },
    weapon6: { label: 'Weapon slot 6', group: 'Combat' },
    weapon7: { label: 'Weapon slot 7', group: 'Combat' },
    weapon8: { label: 'Weapon slot 8 (thrown)', group: 'Combat' },
    weapon9: { label: 'Weapon slot 9 (heavy)', group: 'Combat' },
    vehicle: { label: 'Get in / out of a car', group: 'Vehicles' },
    horn: { label: 'Horn', group: 'Vehicles' },
    radioSkip: { label: 'Skip what the radio host is saying', group: 'Vehicles' },
    lights: { label: 'Headlights / siren', group: 'Vehicles' },
    neon: { label: 'Neon underglow on / off', group: 'Vehicles' },
    map: { label: 'City map', group: 'Interface' },
    daytime: { label: 'Daytime on / off', group: 'Interface' },
    phone: { label: 'Phone (in a cab or work vehicle: duty on / off)', group: 'Interface' },
    pause: { label: 'Pause', group: 'Interface', fixed: true },
    debug: { label: 'Developer overlay', group: 'Interface' },
  };

  function defaults() {
    return {
      version: 4,
      // auto: Auto quality (renderer.js AutoQuality) keeps the frame rate up by itself; off unless turned on (v3.1.1).
      graphics: Object.assign({ quality: 'high', fov: 65, showFps: true, nightBrightness: 1, filmGrain: 'light', auto: false }, PRESETS.high),
      gameplay: {
        difficulty: 'normal',
        mouseSensitivity: 1.0,
        invertY: false,
        aimAssist: true,
        cameraShake: true,
        gamepadSensitivity: 1.0,
        confirmClose: true,
        showHints: true,
        slowMotion: true,
        streetScore: true, // the street score meter while driving (streetscore.js)
        airControl: true, //  rolls and flips in the air (stuntphys.js)
        skydiveCine: 'full', // the skydive cinematics (skycine.js): full, short or off
        timeOfDay: 'cycle',
        weather: 'dynamic',
        alwaysDay: false,
        voicedDialogue: true,
        policeVoice: true,
        blood: 'lots',
      },
      audio: { master: 0.8, music: 0.6, effects: 0.8, ambience: 0.7, dialogue: 0.9, radioHosts: 'on', radioLanguage: 'uncut' },
      accessibility: {
        subtitles: true,
        subtitleSize: 1.0,
        textScale: 1.0,
        colorBlind: false,
        reducedFlashing: false,
        strongLanguage: true,
      },
      controls: { bindings: JSON.parse(JSON.stringify(DEFAULT_BINDINGS)) },
    };
  }

  /** Recursively copy known keys from `src` into `dst`, keeping dst's shape. */
  function mergeKnown(dst, src) {
    if (!src || typeof src !== 'object') return dst;
    for (const key of Object.keys(dst)) {
      if (!(key in src)) continue;
      const d = dst[key];
      const s = src[key];
      if (d && typeof d === 'object' && !Array.isArray(d)) mergeKnown(d, s);
      else if (Array.isArray(d) && Array.isArray(s)) dst[key] = s.slice(0, d.length);
      else if (typeof d === typeof s) dst[key] = s;
    }
    return dst;
  }

  // Auto quality's caps, in order ('bare': post-processing without the glow; never a setting of its own).
  const EFFECT_CAPS = ['low', 'bare', 'medium', 'high'];
  const SHADOW_LEVELS = ['off', 'low', 'high', 'ultra'];

  class Settings {
    constructor() {
      this.data = defaults();
      this.persistent = VH.features.localStorage;
      // Auto quality's limits for this session only (never saved): the most post-processing and shadows it lets
      // through while the frame rate is short. null = the player's own choice. See effective().
      this.autoCaps = { effects: null, shadows: null };
      this.firstRun = false; // no saved settings yet: the renderer measures this PC while loading (Renderer.benchmark)
      this.load();
    }

    /** The graphics value in use now: the player's setting, lowered by Auto quality's caps if any. */
    effective(key) {
      const v = this.data.graphics[key];
      const cap = this.autoCaps[key];
      if (!cap) return v;
      const L = key === 'effects' ? EFFECT_CAPS : SHADOW_LEVELS;
      return L.indexOf(cap) < L.indexOf(v) ? cap : v;
    }

    load() {
      if (!this.persistent) return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          this.firstRun = true;
          this._autodetectQuality();
          return;
        }
        const saved = JSON.parse(raw);
        const merged = mergeKnown(defaults(), saved);
        // Settings saved before the texture pass have no texture detail: take it from their preset (Custom: Medium).
        if (saved && saved.graphics && !('textures' in saved.graphics)) {
          const p = PRESETS[merged.graphics.quality];
          merged.graphics.textures = p ? p.textures : 'medium';
        }
        // Bindings may gain new actions in later phases; keep defaults for those,
        // unless the player already uses that key for something else.
        if (saved && saved.controls && saved.controls.bindings) {
          const sb = saved.controls.bindings;
          for (const action of Object.keys(DEFAULT_BINDINGS)) {
            const b = sb[action];
            if (Array.isArray(b)) merged.controls.bindings[action] = [b[0] || null, b[1] || null];
          }
          const used = new Set();
          for (const action of Object.keys(sb)) if (Array.isArray(sb[action])) for (const c of sb[action]) if (c) used.add(c);
          for (const action of Object.keys(DEFAULT_BINDINGS)) {
            if (Array.isArray(sb[action])) continue;
            // (A key its partner uses is still free: the parachute keeps Space with Jump.)
            const partner = SHARES[action] && sb[SHARES[action]];
            merged.controls.bindings[action] = merged.controls.bindings[action].map((c) => (c && used.has(c) && !(partner && partner.includes(c) && usedOnlyBy(sb, c, SHARES[action])) ? null : c));
          }
        }
        // Version 2 (v3.1.1): Auto quality is off by default. Settings saved before then had it on only
        // because it was the default, so turn it off once; a player who turns it back on keeps it.
        if (!(saved && saved.version >= 2)) {
          merged.graphics.auto = false;
          merged.version = 2;
        }
        // Version 3 (texture pass): the presets were retuned (cheaper anti-aliasing, Ultra's pixel ratio and
        // shadow map): a player on a preset gets its new values; Custom keeps its own, with FXAA for its edges.
        if (merged.version < 3) {
          const p = PRESETS[merged.graphics.quality];
          if (p) Object.assign(merged.graphics, p);
          merged.version = 3;
        }
        // Version 4 (texture fixes): Ultra is for a separate graphics card. On a laptop's built-in graphics it
        // costs about twice what High does, and High now looks as good as the Ultra of v3.1, so a player on
        // Ultra there is moved to High once. Ultra stays in the menu for anyone who picks it again. Anyone
        // else on Ultra gets its new pixel ratio.
        if (merged.version < 4) {
          if (merged.graphics.quality === 'ultra' && builtInGpu(String((VH.features && VH.features.gpu) || '').toLowerCase())) {
            Object.assign(merged.graphics, PRESETS.high, { quality: 'high' });
            this.movedFromUltra = true;
          } else if (merged.graphics.quality === 'ultra') Object.assign(merged.graphics, PRESETS.ultra);
          merged.version = 4;
        }
        this.data = merged;
        if (this.movedFromUltra) this.save(); // (once: the move is kept)
      } catch (err) {
        console.warn('[settings] could not read saved settings, using defaults', err);
        this.data = defaults();
      }
    }

    /** First visit: pick a sensible preset from what the device reports. */
    _autodetectQuality() {
      const f = VH.features;
      const gpu = String(f.gpu || '').toLowerCase();
      let preset = 'high';
      const integrated = builtInGpu(gpu);
      if (/swiftshader|llvmpipe|microsoft basic/.test(gpu)) preset = 'low';
      // Intel Arc and Iris Xe laptops run the retuned High (texture pass); older integrated graphics get Medium.
      // Core Ultra laptops whose graphics are not branded Arc (Meteor and Arrow Lake U, single-channel memory)
      // say just "Intel(R) Graphics" (device 0x7Dxx, Lunar Lake 0x64xx): the same Xe graphics, so High too.
      else if (/intel/.test(gpu) && /\barc\b|iris|intel(\(r\))? graphics|\(0x00007d[0-9a-f]{2}\)|\(0x000064[0-9a-f]{2}\)/.test(gpu) && !(f.deviceMemory && f.deviceMemory <= 4)) preset = 'high';
      else if (integrated || (f.deviceMemory && f.deviceMemory <= 4) || f.cores <= 4) preset = 'medium';
      this.applyPreset(preset, true);
    }

    save() {
      if (!this.persistent) return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (err) {
        console.warn('[settings] could not save settings', err);
      }
    }

    get(path) {
      let node = this.data;
      for (const part of path.split('.')) {
        if (node == null) return undefined;
        node = node[part];
      }
      return node;
    }

    set(path, value, silent) {
      const parts = path.split('.');
      let node = this.data;
      for (let i = 0; i < parts.length - 1; i++) node = node[parts[i]];
      const key = parts[parts.length - 1];
      if (node[key] === value) return;
      node[key] = value;
      // Editing a preset-controlled graphics value turns the preset into "custom".
      if (parts[0] === 'graphics' && key in PRESETS.high && this.data.graphics.quality !== 'custom') {
        const preset = PRESETS[this.data.graphics.quality];
        if (preset && preset[key] !== value) {
          this.data.graphics.quality = 'custom';
          if (!silent) VH.events.emit('settings:changed', { path: 'graphics.quality', value: 'custom' });
        }
      }
      this.save();
      if (!silent) VH.events.emit('settings:changed', { path, value });
    }

    applyPreset(name, silent) {
      const preset = PRESETS[name];
      if (!preset) return;
      Object.assign(this.data.graphics, preset);
      this.data.graphics.quality = name;
      this.save();
      if (!silent) VH.events.emit('settings:changed', { path: 'graphics', value: name });
    }

    setBinding(action, slot, code) {
      const bindings = this.data.controls.bindings;
      if (!bindings[action]) return;
      // A key can only do one thing: remove it from wherever else it is bound (Jump and the
      // parachute may share one: they never apply at the same time).
      if (code) {
        for (const other of Object.keys(bindings)) {
          for (let s = 0; s < 2; s++) {
            if (bindings[other][s] === code && !(other === action && s === slot) && SHARES[action] !== other) bindings[other][s] = null;
          }
        }
      }
      bindings[action][slot] = code;
      this.save();
      VH.events.emit('settings:changed', { path: 'controls.bindings', value: bindings });
    }

    resetBindings() {
      this.data.controls.bindings = JSON.parse(JSON.stringify(DEFAULT_BINDINGS));
      this.save();
      VH.events.emit('settings:changed', { path: 'controls.bindings', value: this.data.controls.bindings });
    }

    resetAll() {
      this.data = defaults();
      this._autodetectQuality();
      this.save();
      VH.events.emit('settings:changed', { path: '*', value: null });
    }

    /** The shadow tier in use (own = true: the player's own choice, before Auto quality's cap). */
    shadowTier(own) {
      return SHADOW_TIERS[own ? this.data.graphics.shadows : this.effective('shadows')] || SHADOW_TIERS.off;
    }
  }

  VH.Settings = Settings;
  VH.SETTINGS_PRESETS = PRESETS;
  VH.SHADOW_TIERS = SHADOW_TIERS;
  VH.DEFAULT_BINDINGS = DEFAULT_BINDINGS;
  VH.ACTION_INFO = ACTION_INFO;
  VH.settings = new Settings();
})();
