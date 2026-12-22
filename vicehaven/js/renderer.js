/*
 * renderer.js — owns the WebGL2 context, the three.js renderer and the
 * main camera, and keeps the drawing buffer matched to the window and the
 * quality settings (render scale, pixel ratio cap, shadows).
 */
(function () {
  'use strict';

  const VH = window.VH;

  // Texture pass: a point or spot light that is off (colour × intensity = 0) skips its whole lighting
  // block. The test reads a uniform, so every pixel takes the same branch and an idle light costs
  // nothing per pixel; the light count, and so the shaders, never change. (No effect on the picture.)
  (function skipIdleLights() {
    const C = THREE.ShaderChunk;
    let s = C.lights_fragment_begin;
    const point = '\t\tpointLight = pointLights[ i ];\n';
    const spot = '\t\tspotLight = spotLights[ i ];\n';
    const end = '\t}\n\t#pragma unroll_loop_end';
    const a = s.indexOf(point), b = s.indexOf(spot);
    const ea = s.indexOf(end, a), eb = s.indexOf(end, b);
    if (a < 0 || b < 0 || ea < 0 || eb < 0 || ea > b) return; // (another three.js: leave it alone)
    s = s.slice(0, a) + point + '\t\tif ( pointLight.color != vec3( 0.0 ) ) {\n' + s.slice(a + point.length, ea) + '\t\t}\n' +
      s.slice(ea, b) + spot + '\t\tif ( spotLight.color != vec3( 0.0 ) ) {\n' + s.slice(b + spot.length, eb) + '\t\t}\n' + s.slice(eb);
    C.lights_fragment_begin = s;
  })();

  // Texture fixes: the soft shadow filter turned each of its 5 taps on a Vogel disk with its own cos and
  // sin (10 trigonometric calls a shadowed pixel). Turning the 5 fixed points by one rotation gives the
  // very same taps for 2 calls: the same shadows for less work on every pixel that receives them.
  (function cheaperShadowTaps() {
    const C = THREE.ShaderChunk;
    let s = C.shadowmap_pars_fragment;
    const phi = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;';
    const pts = [[0.316228, 0.0], [-0.403874, 0.369981], [0.061819, -0.704399], [0.509056, 0.663974], [-0.934181, -0.165244]];
    if (!s || s.indexOf(phi) < 0) return; // (another three.js: leave it alone)
    for (let i = 0; i < 5; i++) if (s.indexOf('vogelDiskSample( ' + i + ', 5, phi ) * radius') < 0) return;
    s = s.split(phi).join(phi + '\n\t\t\t\tmat2 vhRot = mat2( cos( phi ), sin( phi ), -sin( phi ), cos( phi ) ) * radius;');
    pts.forEach(([x, y], i) => {
      s = s.split('vogelDiskSample( ' + i + ', 5, phi ) * radius').join('vhRot * vec2( ' + x.toFixed(6) + ', ' + y.toFixed(6) + ' )');
    });
    C.shadowmap_pars_fragment = s;
  })();

  // Texture fixes: on a rough surface (roads, pavements, grass, concrete, foliage: roughness over 0.84) the
  // sky's reflection is blurred into just what the irradiance lookup already read, so take that instead
  // of a second, two-sample lookup of the reflection map. Glossy things (glass, paint, water, wet roads)
  // keep the real reflection. (Same picture to within a hair; one costly lookup less on most pixels.)
  (function roughReflections() {
    const C = THREE.ShaderChunk;
    const s = C.lights_fragment_maps;
    const call = 'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );';
    if (!s || s.split(call).length !== 2) return; // (another three.js: leave it alone)
    C.lights_fragment_maps = s.replace(call,
      '#if defined( ENVMAP_TYPE_CUBE_UV ) && defined( STANDARD )\n\t\tvec3 iblRadiance;\n\t\tif ( material.roughness > 0.84 ) iblRadiance = iblIrradiance * RECIPROCAL_PI;\n\t\telse iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );\n\t\t#else\n\t\t' + call + '\n\t\t#endif');
  })();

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
      if (this.settings.movedFromUltra && g && !g.frozen && g.state === 'playing') {
        // (settings.js version 4: once, the first time the player is in the city.)
        this.settings.movedFromUltra = false;
        VH.events.emit('notify', { title: 'Graphics: Ultra → High', text: 'High now looks as good as the old Ultra and runs far smoother on built-in laptop graphics. Ultra is still in Settings → Graphics, for a separate graphics card.', icon: '⚙', duration: 9000 });
      }
      this.renderer.info.reset();
      LightPool.resolve();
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
   * The lights that come on now and then (an explosion's flash, the nearest siren, the club's light;
   * the police helicopter's searchlight, the player's headlights) share ONE point and TWO spot lights.
   * three.js shades every light in the scene on every lit pixel even at intensity 0, and adding or
   * removing a light recompiles every material (a freeze), so the scene keeps exactly these three.
   * Owners keep their own THREE light, out of the scene, and set it as before; each frame the
   * highest-priority sources that are on drive the shared ones (measured: 5 idle lights cost ~11%;
   * an idle shared light skips its block, skipIdleLights above). Two spots, so the searchlight
   * over a night chase never puts out the player's headlights.
   */
  const LightPool = {
    sources: { point: [], spot: [] },
    real: null,

    add(scene, light, priority) {
      if (!this.real || this.real.scene !== scene) {
        const point = new THREE.PointLight(0xffffff, 0, 30, 2);
        const spot = new THREE.SpotLight(0xffffff, 0, 80, 0.7, 0.5, 1.4);
        const spot2 = new THREE.SpotLight(0xffffff, 0, 80, 0.7, 0.5, 1.4);
        point.name = 'shared point light';
        spot.name = 'shared spot light';
        spot2.name = 'shared spot light 2';
        point.position.set(0, -100, 0);
        spot.position.set(0, -100, 0);
        spot2.position.set(0, -100, 0);
        scene.add(point, spot, spot.target, spot2, spot2.target);
        this.real = { scene, point, spot, spot2, slots: { point: [point], spot: [spot, spot2] } };
        this.sources = { point: [], spot: [] };
      }
      const list = this.sources[light.isSpotLight ? 'spot' : 'point'];
      list.push({ light, priority: priority || 0 });
      list.sort((a, b) => b.priority - a.priority);
    },

    resolve() {
      if (!this.real) return;
      for (let k = 0; k < 2; k++) {
        const kind = k === 0 ? 'point' : 'spot';
        const slots = this.real.slots[kind];
        const list = this.sources[kind];
        let i = 0;
        for (let j = 0; j < slots.length; j++) {
          const dst = slots[j];
          let src = null;
          for (; i < list.length; i++) {
            if (list[i].light.intensity > 0) {
              src = list[i++].light;
              break;
            }
          }
          if (!src) {
            dst.intensity = 0;
            continue;
          }
          dst.color.copy(src.color);
          dst.intensity = src.intensity;
          dst.distance = src.distance;
          dst.decay = src.decay;
          dst.position.copy(src.position);
          if (kind === 'spot') {
            dst.angle = src.angle;
            dst.penumbra = src.penumbra;
            dst.target.position.copy(src.target.position);
            dst.target.updateMatrixWorld();
          }
        }
      }
    },
  };
  VH.LightPool = LightPool;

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
  // (FXAA on and off is a uniform in the post-processing: Ultra's first step loses its MSAA without a compile.)
  // A step that would change nothing for the player's own settings (Medium has no MSAA and its shadows
  // are low already) is passed over, so every step Auto takes removes real work.
  const TIERS = [
    { effects: 'medium', shadows: 'high' }, // no MSAA, smaller glow, no grain; Ultra's shadow map 3072 -> 2048
    { effects: 'medium', shadows: 'low' }, // shadow map 1024 over a smaller area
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
        if (this._next(1) !== this.tier) {
          this.tier = this._next(1);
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
        this.tier = this._next(-1);
        this._applyTier();
        this._upAt = t;
        this._settle = 2;
      }
      if (this.scale === 1 && this.tier === 0) this._pixelsNoHelp = false;
    }

    /** The next tier down (dir 1) or up (-1) that changes what is drawn; this.tier if there is none. */
    _next(dir) {
      const now = this._levels(this.tier);
      for (let t = this.tier + dir; t >= 0 && t <= TIERS.length; t += dir) {
        if (t === 0 || this._levels(t) !== now) return t;
      }
      return this.tier;
    }

    /** The effects and shadow levels in force at tier t, as one string (the caps put back after). */
    _levels(t) {
      const caps = this.settings.autoCaps;
      const e = caps.effects, sh = caps.shadows;
      const T = t > 0 ? TIERS[t - 1] : {};
      caps.effects = T.effects || null;
      caps.shadows = T.shadows || null;
      const out = this.settings.effective('effects') + '/' + this.settings.effective('shadows');
      caps.effects = e;
      caps.shadows = sh;
      return out;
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
