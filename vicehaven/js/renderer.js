/*
 * renderer.js — owns the WebGL2 context, the three.js renderer and the
 * main camera, and keeps the drawing buffer matched to the window and the
 * quality settings (render scale, pixel ratio cap, shadows).
 */
(function () {
  'use strict';

  const VH = window.VH;

  class Renderer {
    constructor(canvas, settings) {
      this.canvas = canvas;
      this.settings = settings;
      this.contextLost = false;
      this.renderer = null;
      this.camera = null;
      this.width = 1;
      this.height = 1;
    }

    /** Creates the WebGL2 renderer. Throws an Error with .code on failure. */
    init() {
      if (!VH.features.webgl2) {
        const err = new Error('WebGL2 is not available in this browser.');
        err.code = 'NO_WEBGL2';
        throw err;
      }
      const g = this.settings.data.graphics;
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas: this.canvas,
          // With post-processing on, anti-aliasing happens in the HDR target instead.
          antialias: !!g.antialias && g.effects === 'low',
          powerPreference: 'high-performance',
          stencil: false,
          alpha: false,
          preserveDrawingBuffer: false,
        });
      } catch (err) {
        const e = new Error('The graphics context could not be created: ' + (err && err.message ? err.message : err));
        e.code = 'NO_WEBGL2';
        throw e;
      }
      this.antialiasAtStart = !!g.antialias;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.enabled = this.settings.shadowTier(true).enabled; // (Auto quality's 'off' keeps the shaders: environment.js)
      // Reset by hand once per frame, so the counters cover the scene, its
      // shadows and every post-processing pass rather than just the last one.
      renderer.info.autoReset = false;
      this.renderer = renderer;
      // Anisotropic filtering follows the texture tier: 4 on Low, 8 on Medium, the device's best (up to 16) on High.
      VH.Textures.deviceAnisotropy = renderer.capabilities.getMaxAnisotropy();
      VH.Textures.tier = VH.Textures.tierFor(this.settings);
      this.maxAnisotropy = VH.Textures.anisotropy;

      this.camera = new THREE.PerspectiveCamera(g.fov, 1, 0.1, g.drawDistance + 200);
      this.post = new VH.PostFX(this, this.settings);
      this.auto = new AutoQuality(this, this.settings);

      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.contextLost = true;
        VH.events.emit('renderer:contextlost', {});
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
        VH.events.emit('renderer:contextrestored', {});
      });

      window.addEventListener('resize', () => this.resize());
      VH.events.on('settings:changed', (e) => {
        if (e.path === 'graphics' || e.path.startsWith('graphics.') || e.path === '*') {
          this.applySettings();
        }
      });
      this.resize();
    }

    applySettings() {
      const g = this.settings.data.graphics;
      this.renderer.shadowMap.enabled = this.settings.shadowTier(true).enabled; // (Auto quality's 'off' keeps the shaders: environment.js)
      this.renderer.shadowMap.needsUpdate = true;
      this.camera.far = g.drawDistance + 200;
      this.camera.updateProjectionMatrix();
      this.resize();
    }

    pixelRatio() {
      const g = this.settings.data.graphics;
      const dpr = Math.min(window.devicePixelRatio || 1, g.maxPixelRatio || 1);
      return Math.max(0.35, dpr * (g.renderScale || 1) * (this.auto ? this.auto.scale : 1));
    }

    /**
     * How fine the picture is against the High preset's on this screen: 1 there (and above), less with fewer
     * pixels (Low 0.75, Medium 0.9, Auto quality's lower resolutions). The distances where far detail gives
     * way (tree and car models, detail surfaces) are scaled by it, so a detail always goes at the same size
     * in pixels, never sooner on screen than it does at High.
     */
    detailScale() {
      const high = Math.min(window.devicePixelRatio || 1, 1.25);
      return Math.min(1, Math.max(0.5, this.pixelRatio() / high));
    }

    resize() {
      if (!this.renderer) return;
      this.width = Math.max(1, window.innerWidth);
      this.height = Math.max(1, window.innerHeight);
      this.renderer.setPixelRatio(this.pixelRatio());
      this.renderer.setSize(this.width, this.height, false);
      if (this.post) {
        const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
        this.post.setSize(size.x, size.y);
      }
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      VH.events.emit('renderer:resize', { width: this.width, height: this.height });
    }

    render(scene, dt) {
      if (this.contextLost) return;
      const g = VH.game;
      if (this.auto) this.auto.frame(!!(g && !g.frozen && g.state === 'playing'));
      this.renderer.info.reset();
      if (this.post && this.post.enabled) this.post.render(scene, this.camera, dt);
      else this.renderer.render(scene, this.camera);
    }

    get postEnabled() {
      return !!(this.post && this.post.enabled);
    }

    /** Compile every shader in the scene up front so the first frames don't hitch. */
    async precompile(scene) {
      try {
        if (this.renderer.compileAsync) await this.renderer.compileAsync(scene, this.camera);
        else this.renderer.compile(scene, this.camera);
      } catch (err) {
        console.warn('[renderer] shader precompile failed, shaders will compile on first use', err);
      }
      if (this.settings.firstRun) this.benchmark(scene);
    }

    /**
     * First launch on this PC: draw the loading view a few times (well under a second) and move the preset
     * down (or up) a step if the frame time says so. Only once: afterwards the saved settings are used.
     */
    benchmark(scene) {
      this.settings.firstRun = false;
      try {
        const gl = this.renderer.getContext();
        const px = new Uint8Array(4);
        const frame = () => {
          const t = performance.now();
          this.render(scene, 1 / 60);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits for the GPU to finish the picture
          return performance.now() - t;
        };
        const first = frame(); // (uploads every mesh and texture: the first frame on the title screen would pay that anyway)
        const times = [];
        const end = performance.now() + Math.min(800, Math.max(250, 900 - first));
        while (times.length < 8 && performance.now() < end) times.push(frame());
        if (times.length < 2) return;
        times.sort((a, b) => a - b);
        const ms = times[times.length >> 1];
        const order = ['low', 'medium', 'high'];
        const now = this.settings.data.graphics.quality;
        let i = order.indexOf(now);
        if (i < 0) return;
        if (ms > 40) i = 0;
        else if (ms > 22) i = Math.max(0, i - 1);
        else if (ms < 9) i = Math.min(2, i + 1);
        this.benchmarkMs = ms;
        if (order[i] !== now) this.settings.applyPreset(order[i]);
        console.info('[renderer] first launch: ' + ms.toFixed(1) + ' ms a frame at ' + now + ' → ' + order[i]);
      } catch (err) {
        console.warn('[renderer] benchmark skipped', err);
      }
    }

    stats() {
      const info = this.renderer.info;
      const size = new THREE.Vector2();
      this.renderer.getDrawingBufferSize(size);
      return {
        calls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        programs: info.programs ? info.programs.length : 0,
        bufferWidth: size.x,
        bufferHeight: size.y,
        pixelRatio: this.renderer.getPixelRatio(),
      };
    }
  }

  VH.Renderer = Renderer;

  /**
   * Auto quality (Settings → Graphics → Auto quality, off by default since v3.1.1): keeps the game near 60 fps by itself.
   * Every second of play it takes the median frame time (so a single slow frame never counts). Too slow:
   * the resolution steps down (to 60% at most); still too slow there for 4 s: the post-processing and
   * shadows step down a tier at a time. Fast again for a while: the same steps back up, one at a time,
   * and each step up that turns out too slow makes the next one wait twice as long (no flicker, no hunting).
   * Never above the player's own settings; nothing it does is saved.
   */
  // No step changes a shader: switching post-processing or the shadow map off would make every material in
  // the scene recompile (a freeze of seconds, just when the PC is struggling). So the last effects step keeps
  // the post-processing pass but drops the glow ('bare'), and 'off' shadows keep the map but stop drawing it
  // (environment.js applySettings).
  const TIERS = [
    { effects: 'medium' }, // no MSAA, quarter-resolution glow
    { effects: 'medium', shadows: 'low' },
    { effects: 'bare', shadows: 'low' }, // no glow
    { effects: 'bare', shadows: 'off' },
  ];

  class AutoQuality {
    constructor(owner, settings) {
      this.owner = owner;
      this.settings = settings;
      this.scale = 1; // times the player's resolution scale
      this.tier = 0; // how many TIERS steps are in force
      this._times = new Float32Array(240);
      this._n = 0;
      this._last = 0;
      this._winStart = 0;
      this._good = 0;
      this._slowAtMin = 0;
      this._wait = 3; // good seconds before a step up
      this._upAt = -1e9; // when the last step up was made (s)
      this._calm = 0; // seconds without a step down
      this._settle = 0;
      this._base = Infinity; // the median frame time before any step down
      this._pixelsNoHelp = false;
      this._idleUntil = 0;
      this._idle = 120; // seconds to stay out of the way when nothing it does helps (doubles each time)
      VH.events.on('settings:changed', (e) => {
        if (e.path === 'graphics.auto' || e.path === '*') this.reset();
      });
    }

    get enabled() {
      return this.settings.data.graphics.auto === true;
    }

    /** Back to the player's own settings (Auto turned off, or settings reset). */
    reset() {
      const changed = this.scale !== 1 || this.tier !== 0;
      this.scale = 1;
      this.tier = 0;
      this._wait = 3;
      this._n = 0;
      this._pixelsNoHelp = false;
      this._idleUntil = 0;
      if (changed) this._applyTier(true);
    }

    /** Called once a picture; `live` is false in menus, on the map and while tests drive the game. */
    frame(live) {
      const now = performance.now();
      const dt = now - this._last;
      this._last = now;
      if (!live || !this.enabled || this.owner.contextLost) {
        this._n = 0;
        this._winStart = now;
        return;
      }
      if (dt > 2000) { // a pause or a hidden tab (no pictures at all): start the second again
        this._n = 0;
        this._winStart = now;
        return;
      }
      // A single loading hitch stays in the window: the median leaves it out.
      if (this._n < this._times.length) this._times[this._n++] = dt;
      const span = now - this._winStart;
      // A second with at least 10 pictures; on a very slow PC (under 10 fps) 3 pictures over 2.5 s will do,
      // so the slowest PCs get the safety net too.
      if (span < 1000 || (this._n < 10 && (span < 2500 || this._n < 3))) return;
      const ms = this._median();
      this._n = 0;
      this._winStart = now;
      this._decide(ms, now / 1000);
    }

    _median() {
      const a = Array.prototype.slice.call(this._times, 0, this._n).sort((x, y) => x - y);
      return a[a.length >> 1];
    }

    _decide(ms, t) {
      if (this._settle > 0) { // a change was just made: let it show first
        this._settle--;
        return;
      }
      if (t < this._idleUntil) return;
      const slow = ms > 18.5; // under 54 fps
      const good = ms < 17.4; // a 60 Hz screen's full rate (or better)
      if (slow) {
        this._good = 0;
        this._calm = 0;
        if (this.scale === 1 && this.tier === 0) this._base = ms; // what the player's own settings cost
        if (t - this._upAt < 5) this._wait = Math.min(64, this._wait * 2); // that step up was one too many
        if (this.scale > 0.6 && !this._pixelsNoHelp) {
          this._setScale(Math.max(0.6, this.scale - (ms > 25 ? 0.1 : 0.05)));
          this._slowAtMin = 0;
          return;
        }
        if (++this._slowAtMin < 4) return;
        this._slowAtMin = 0;
        const noGain = ms > this._base * 0.95;
        if (this.scale < 1 && noGain && this.tier === 0) {
          // Fewer pixels did not help at all (the processor is the limit, or the browser caps the frame
          // rate, as Edge's efficiency mode does on battery): full resolution back, try the tiers.
          this._pixelsNoHelp = true;
          this._setScale(1);
        }
        if (this.tier < TIERS.length) {
          this.tier++;
          this._applyTier();
          this._settle = 2;
        } else if (noGain) {
          // Nothing helped: give the player's own settings back and stay out of the way for a while.
          this.scale = 1;
          this.tier = 0;
          this._applyTier(true);
          this._pixelsNoHelp = false;
          this._idleUntil = t + this._idle;
          this._idle = Math.min(960, this._idle * 2);
        }
        return;
      }
      this._slowAtMin = 0;
      if (!good) {
        this._good = 0;
        return;
      }
      this._calm++;
      if (this._calm > 60 && this._wait > 3) { // a calm minute: be readier to step up again
        this._wait = Math.max(3, this._wait / 2);
        this._calm = 0;
      }
      if (++this._good < this._wait) return;
      this._good = 0;
      if (this.scale < 1) {
        this._setScale(Math.min(1, this.scale + 0.05));
        this._upAt = t;
      } else if (this.tier > 0) {
        this.tier--;
        this._applyTier();
        this._upAt = t;
        this._settle = 2;
      }
      if (this.scale === 1 && this.tier === 0) this._pixelsNoHelp = false;
    }

    _setScale(s) {
      s = Math.round(s * 100) / 100;
      if (s === this.scale) return;
      this.scale = s;
      this.owner.resize();
    }

    _applyTier(silentScale) {
      const T = this.tier > 0 ? TIERS[this.tier - 1] : {};
      this.settings.autoCaps.effects = T.effects || null;
      this.settings.autoCaps.shadows = T.shadows || null;
      VH.events.emit('settings:changed', { path: 'graphics.autoTier', value: this.tier });
      if (silentScale) this.owner.resize();
    }
  }

  VH.AutoQuality = AutoQuality;
})();
