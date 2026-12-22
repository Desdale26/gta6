/*
 * materials.js — the handful of shared materials the whole city is drawn with.
 *
 * The building material is the interesting one. Windows are not textures:
 * the fragment shader draws them from each facade's window-grid coordinates
 * (aGrid) and style (aFacade), so they stay crisp at any distance, cost no
 * texture memory, fade to their average colour far away instead of
 * shimmering, and can light up individually at night (uWindowGlow).
 *
 * Facade styles (aFacade.z):
 *   -1 roof (gravel)     0 blank wall     1 punched windows
 *    2 curtain wall      3 ribbon windows 4 storefront glass
 */
(function () {
  'use strict';

  const VH = window.VH;

  /** Uniforms shared by several materials and driven by environment.js. */
  function createSharedUniforms() {
    return {
      uTime: { value: 0 },
      uWindowGlow: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
      uSunColor: { value: new THREE.Color(1, 0.95, 0.85) },
      uSkyZenith: { value: new THREE.Color(0.2, 0.4, 0.8) },
      uSkyHorizon: { value: new THREE.Color(0.7, 0.8, 0.9) },
      uWind: { value: 1.0 },
    };
  }

  // ------------------------------------------------------------ building
  const BUILDING_VERTEX_PARS = /* glsl */ `
    attribute vec2 aGrid;
    attribute vec4 aFacade;
    varying vec2 vGrid;
    // flat: the facade parameters must not be interpolated. Even a constant
    // interpolates with rounding error, and the per-window hash below would
    // amplify that into per-pixel noise.
    flat varying vec4 vFacade;
    varying vec3 vWPos;
    varying float vWallUp; // how much the surface faces up (0 a wall, 1 a roof)
  `;

  const BUILDING_VERTEX_MAIN = /* glsl */ `
    vGrid = aGrid;
    vFacade = aFacade;
    vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
    vWallUp = abs(normalize(mat3(modelMatrix) * objectNormal).y);
  `;

  const BUILDING_FRAGMENT_PARS = /* glsl */ `
    uniform sampler2D uGrime;
    uniform sampler2D uGravel;
    #if VH_TIER >= 1
      uniform sampler2D uWallDetail; // r fine mottle, g blotches, b rain streaks, a speckle (wallDetail())
    #endif
    uniform float uWindowGlow;
    varying vec2 vGrid;
    flat varying vec4 vFacade;
    varying vec3 vWPos;
    varying float vWallUp;

    float vhHash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vhBand(float x, float lo, float hi, float aa) {
      return smoothstep(lo - aa, lo + aa, x) * (1.0 - smoothstep(hi - aa, hi + aa, x));
    }
  `;

  // Runs right after the vertex colour has been applied to diffuseColor.
  const BUILDING_FRAGMENT_SURFACE = /* glsl */ `
    float vhGlass = 0.0;
    float vhMirror = 0.0;
    float vhShop = 0.0;
    float vhLit = 0.0;
    vec3 vhLitColor = vec3(0.0);
    {
      float ww = vFacade.x;
      float wh = vFacade.y;
      float style = vFacade.z;
      float seed = floor(vFacade.w * 16.0 + 0.5) / 16.0;

      // Contact shadow where walls meet the ground (a cheap ambient occlusion).
      float ao = mix(0.6, 1.0, smoothstep(0.15, 3.0, vWPos.y));
    #if VH_TIER >= 1
      // Texture tiers Medium and up: real wall surfaces (brick courses, precast panels, render),
      // two-scale weathering and roof membranes. All procedural or from one small detail map, in
      // world space, and faded to their average where a pixel covers more than the pattern.
      // (Cost: two samples of a 256 px map and a few dozen ALU ops near by; far pixels skip the
      // patterns in branches that whole facades take together.)
      float vhWall = 1.0 - step(0.7, vWallUp);                               // a vertical surface
      vec2 vhP = vec2(vWPos.x + vWPos.z, vWPos.y);                          // along the wall, up
      vec2 vhUV = style < -0.5 ? vWPos.xz : vhP;
      vec2 vhDx = dFdx(vhUV);
      vec2 vhDy = dFdy(vhUV);
      vec2 vhFw = abs(vhDx) + abs(vhDy);                                     // (derivatives taken outside the branches)
      vec2 vhGridFw = fwidth(vGrid);
      float vhPix = max(max(vhFw.x, vhFw.y), 1e-5);                         // metres per pixel
      vec4 dB = texture2D(uWallDetail, vhUV * 0.05 + seed * 0.37);           // 20 m: blotches, streaks
      // 2 m: mottle, speckle (its mean far off). An ordinary sample outside any branch: a textureGrad
      // inside one cost ~10% of the frame wherever walls filled the view (shop fronts on foot).
      vec4 dF = mix(texture2D(uWallDetail, vhUV * 0.5 + seed * 0.11), vec4(0.5), smoothstep(0.03, 0.06, vhPix));

      if (style < -0.5) {
        // Roof: gravel or membrane, its own tint, patched sheets, broad stains; the gravel's
        // grain blends to its mean from the air (no moire).
        vec3 gravel = texture2D(uGravel, vWPos.xz * 0.25).rgb;
        float seam = 0.0;
        if (vhPix < 0.12) {
          float rq = (fract(seed * 3.3) > 0.5 ? vWPos.x : vWPos.z) * 0.8;
          seam = (1.0 - vhBand(fract(rq), 0.015, 0.985, vhPix * 0.8 + 0.002)) * (1.0 - smoothstep(0.04, 0.12, vhPix));
        }
        float cellH = vhHash(floor(vWPos.xz / vec2(3.1, 2.3)) + seed * 7.0);
        float patchK = step(0.84, cellH) * (cellH - 0.9) * 1.6;
        float rk = fract(seed * 5.31);
        float tint = 0.84 + 0.32 * rk;
        float stain = 1.0 - max(0.0, dB.g - 0.42) * 0.7;
        // About a third of the flat roofs are pale single-ply membrane rather than dark gravel.
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.35, 0.36), step(rk, 0.3) * 0.65);
        diffuseColor.rgb *= gravel * 1.6 * tint * stain * (1.0 - seam * 0.22) * (1.0 + patchK) * (0.94 + 0.12 * dF.r);
      } else {
        vec3 base = diffuseColor.rgb;
        float bMax = max(base.r, max(base.g, base.b));
        float bSat = (bMax - min(base.r, min(base.g, base.b))) / max(bMax, 1e-3);
        float kh = fract(seed * 0.618 + 0.29);
        // Red and terracotta walls are brick, greys mostly precast panels, the rest render.
        // (Brick: red over green and blue, but not yellow, pink or purple.)
        float kind = base.r > base.g * 1.8 && base.g >= base.b * 0.9 && kh < 0.85 ? 1.0 : (bSat < 0.16 && kh < 0.6 ? 2.0 : 3.0);
        if (style > 1.5 && style < 2.5) kind = 3.0; // curtain walls are glass all over: no brick or panels under it
        float det = vhWall * (1.0 - smoothstep(0.012, 0.03, vhPix));
        if (kind < 1.5 && det <= 0.0) {
          diffuseColor.rgb = mix(base, vec3(0.30, 0.285, 0.26), 0.16); // brick far off: its mean with the mortar
        } else if (kind < 1.5) {
          vec2 bp = vhP / vec2(0.24, 0.08);
          float row = floor(bp.y);
          bp.x += 0.5 * mod(row, 2.0);
          vec2 bf = fract(bp);
          vec2 baa = vhFw / vec2(0.24, 0.08) * 0.75 + 0.002;
          float mortar = 1.0 - vhBand(bf.x, 0.045, 0.955, baa.x) * vhBand(bf.y, 0.11, 0.89, baa.y);
          float bt = vhHash(floor(bp) + seed);
          vec3 brick = base * (0.8 + 0.36 * bt) * (0.88 + 0.24 * dF.r);
          vec3 mortarC = vec3(0.30, 0.285, 0.26) * (0.85 + 0.3 * dF.a);
          diffuseColor.rgb = mix(mix(base, mortarC, 0.16), mix(brick, mortarC, mortar), det);
        } else if (kind < 2.5) {
          // Precast panels: joints on the window grid (bay edges, floor lines), or every 3 m.
          float pDet = vhWall * (1.0 - smoothstep(0.03, 0.09, vhPix));
          if (pDet > 0.0) {
            vec2 pg = ww > 0.0 ? vGrid : vhP / vec2(3.0, 3.4);
            vec2 pf = fract(pg);
            vec2 paa = (ww > 0.0 ? vhGridFw : vhFw / vec2(3.0, 3.4)) * 0.75 + 0.001;
            float joint = 1.0 - vhBand(pf.x, 0.006, 0.994, paa.x) * vhBand(pf.y, 0.008, 0.992, paa.y);
            float tone = 0.93 + 0.14 * vhHash(floor(pg) + seed * 3.0);
            diffuseColor.rgb *= mix(1.0, tone * (1.0 - joint * 0.45), pDet);
          }
          diffuseColor.rgb *= 0.9 + 0.2 * dF.r;
        } else {
          // Render: a fine trowelled mottle and speckle.
          diffuseColor.rgb *= 0.9 + 0.14 * dF.r + 0.06 * (dF.a - 0.5) * (1.0 - smoothstep(0.01, 0.04, vhPix));
        }
        // Two-scale weathering: broad blotches and soft rain streaks; fine grime near the ground.
        float grime = 1.0 - max(0.0, dB.g - 0.48) * 0.55 - max(0.0, dB.b - 0.52) * 0.5 * vhWall;
        grime *= 1.0 - (1.0 - smoothstep(0.2, 1.6, vWPos.y)) * (1.0 - dF.g) * 0.35;
        diffuseColor.rgb *= grime * ao;
      }
    #else
      // World-space weathering so neighbouring buildings never repeat exactly.
      float grime = texture2D(uGrime, vec2(vWPos.x + vWPos.z, vWPos.y) * 0.09 + seed * 0.37).r;

      if (style < -0.5) {
        vec3 gravel = texture2D(uGravel, vWPos.xz * 0.25).rgb;
        diffuseColor.rgb *= gravel * 1.6;
      } else {
        diffuseColor.rgb *= mix(1.0, grime, 0.85) * ao;
      }
    #endif

      if (ww > 0.0 && style > 0.5) {
        vec2 cell = floor(vGrid + 1e-4);
        vec2 f = fract(vGrid);
        vec2 fw = fwidth(vGrid);
        vec2 aa = max(fw * 0.7, vec2(0.002));

        float bottom = style > 3.5 ? 0.04 : (1.0 - wh) * 0.58;
        float mx = ww > 0.985 ? 1.0 : vhBand(f.x, 0.5 - ww * 0.5, 0.5 + ww * 0.5, aa.x);
        float my = vhBand(f.y, bottom, bottom + wh, aa.y);
        float m = mx * my;
      #if VH_TIER >= 1
        // Punched windows get a frame, a stone sill and (High) a lintel and glazing bars;
        // they fade with the windows themselves far away (lod below).
        float wDet = 1.0 - smoothstep(0.22, 0.55, max(fw.x, fw.y));
        if (style > 0.5 && style < 1.5 && wDet > 0.0) {
          float x0 = 0.5 - ww * 0.5;
          float x1 = 0.5 + ww * 0.5;
          float frame = vhBand(f.x, x0 - 0.035, x1 + 0.035, aa.x) * vhBand(f.y, bottom - 0.03, bottom + wh + 0.025, aa.y) * (1.0 - m);
          float sill = vhBand(f.x, x0 - 0.07, x1 + 0.07, aa.x) * vhBand(f.y, bottom - 0.065, bottom - 0.03, aa.y);
          vec3 frameC = fract(seed * 2.71) > 0.35 ? vec3(0.62, 0.61, 0.58) : vec3(0.05, 0.05, 0.055);
          vec3 stoneC = vec3(0.5, 0.47, 0.42);
          #if VH_TIER >= 2
            float lintel = vhBand(f.x, x0 - 0.05, x1 + 0.05, aa.x) * vhBand(f.y, bottom + wh + 0.025, bottom + wh + 0.06, aa.y);
            sill = max(sill, lintel * step(0.5, fract(seed * 1.93)));
            // Glazing bars: one upright, one transom two thirds up.
            float gx = 1.0 - smoothstep(0.008, 0.008 + aa.x * 1.5, abs(f.x - 0.5));
            float gy = 1.0 - smoothstep(0.007, 0.007 + aa.y * 1.5, abs(f.y - (bottom + wh * 0.66)));
            frame = max(frame, max(gx, gy) * m);
            m *= 1.0 - max(gx, gy);
          #endif
          diffuseColor.rgb = mix(diffuseColor.rgb, frameC, frame * wDet);
          diffuseColor.rgb = mix(diffuseColor.rgb, stoneC * (0.9 + 0.2 * dF.r), sill * wDet);
          // Rain has run down from the sill corners.
          float run = vhBand(f.x, x0 - 0.06, x1 + 0.06, aa.x) * (1.0 - smoothstep(0.0, 0.5, bottom - 0.065 - f.y)) * step(f.y, bottom - 0.065);
          diffuseColor.rgb *= 1.0 - run * 0.18 * dB.b * wDet;
        }
      #endif

        // Mullions: a thin frame between panes of curtain walls and ribbons.
        if (style > 1.5 && style < 3.5) {
          // Curtain walls split each bay in two; ribbons are framed at bay edges.
          float d = style > 2.5 ? min(f.x, 1.0 - f.x) : abs(f.x - 0.5);
          float mullion = 1.0 - smoothstep(0.012, 0.012 + aa.x * 1.5, d);
          m *= 1.0 - mullion * 0.9;
        }
        // Storefronts get a door-height transom bar.
        if (style > 3.5) {
          m *= 1.0 - (1.0 - smoothstep(0.012, 0.012 + aa.y * 1.5, abs(f.y - 0.72))) * 0.9;
        #if VH_TIER >= 1
          m *= 1.0 - (1.0 - smoothstep(0.006, 0.006 + aa.x * 1.5, abs(f.x - 0.5))) * 0.9; // and a centre mullion
        #endif
        }

        // Far away, a window is smaller than a pixel: use its average coverage.
        float lod = smoothstep(0.22, 0.55, max(fw.x, fw.y));
        m = mix(m, ww * wh * 0.9, lod);

        float h1 = vhHash(cell + seed * 13.7);
        float h2 = vhHash(cell.yx * 1.31 + seed * 5.1);
        vec3 tint = mix(vec3(0.62, 0.78, 0.92), vec3(0.78, 0.74, 0.62), fract(seed * 7.13));
        vec3 glass;
        if (style > 1.5 && style < 2.5) {
          // Reflective curtain wall: a tinted mirror.
          glass = tint * mix(0.42, 0.55, h2);
          vhMirror = m;
        } else if (style > 3.5) {
          glass = vec3(0.07, 0.062, 0.055) * (0.7 + h2 * 0.6);
        } else {
          glass = mix(vec3(0.018, 0.026, 0.034), vec3(0.05, 0.055, 0.06), h2);
        #if VH_TIER >= 1
          // The sky in the pane, brighter towards its top; a lit room shows its curtains.
          glass += vec3(0.035, 0.045, 0.06) * smoothstep(bottom, bottom + wh, f.y) * (0.6 + 0.8 * h1);
          glass = mix(glass, vec3(0.3, 0.24, 0.18), step(0.7, h2) * step(h2, 0.78) * (1.0 - vhBand(f.x, 0.38, 0.62, aa.x)) * (1.0 - lod));
        #endif
          // Some rooms have their blinds down.
          glass = mix(glass, vec3(0.34, 0.31, 0.27), step(0.86, h2) * (1.0 - lod));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, m);
        vhGlass = m;

        float chance = style > 3.5 ? 0.92 : (style > 1.5 && style < 2.5 ? 0.5 : 0.36);
        vhLit = step(h1, chance) * m;
        vhLitColor = mix(vec3(1.0, 0.70, 0.40), vec3(0.72, 0.86, 1.0), step(0.72, h2)) * (0.55 + h1 * 0.9);
        if (style > 3.5) {
          vhLitColor = vec3(1.0, 0.86, 0.66) * 0.9;
          // Shops are lit inside during the day too: brighter under the ceiling
          // lights, falling off towards the floor, with faint shelf lines.
          float ceiling = smoothstep(0.1, 0.78, f.y);
          float shelves = 0.72 + 0.28 * step(0.35, fract(f.y * 5.0 + h2));
          vhShop = vhLit * (0.25 + 0.75 * ceiling) * shelves * (0.7 + 0.6 * h2);
          vhMirror = -m;  // negative marks shop glass: glossy, but not a mirror
        #if VH_TIER >= 1
          // The display behind the glass: shelves of goods in the shop's colours below the transom,
          // a counter at the back, warm walls. It lights the glass from inside (emissive below).
          vec2 sp = vec2(f.x * (14.0 + floor(h2 * 10.0)), f.y * 6.0 + h2);
          vec2 sf = fract(sp);
          vec2 saa = fwidth(sp) + 0.01;
          float gh = vhHash(floor(sp) + seed * 3.1);
          float goods = vhBand(sf.x, 0.08, 0.92, saa.x) * vhBand(sf.y, 0.12, 0.45 + 0.4 * gh, saa.y) * step(0.22, gh);
          goods *= vhBand(f.y, 0.12, 0.68, aa.y) * (1.0 - lod);
          float gk = fract(gh * 7.31);
          vec3 goodsC = mix(mix(vec3(0.78, 0.36, 0.3), vec3(0.32, 0.52, 0.78), gk), vec3(0.82, 0.74, 0.32), step(0.66, fract(gh * 3.7)));
          vec3 wallC = mix(vec3(1.0, 0.86, 0.68), vec3(0.85, 0.92, 1.0), step(0.6, fract(seed * 4.7)));
          float counter = vhBand(f.y, 0.04, 0.2, aa.y) * (1.0 - lod);
          vhLitColor = mix(wallC, goodsC, goods) * (1.0 - counter * 0.55) * 0.9;
        #endif
        }
      }
    }
  `;

  /**
   * The wall detail map for texture tiers Medium and up (256 px, tiles; 0.35 MB): r a fine
   * trowelled mottle, g broad blotches, b soft rain streaks, a speckle. Sampled twice in world
   * space at two scales by the building shader, so it never shows a repeat.
   */
  function wallDetail(anisotropy) {
    const S = 256;
    const d = new Uint8Array(S * S * 4); // (a data texture: a canvas would premultiply the speckle in alpha into the rest)
    const n = new VH.ValueNoise(5151);
    const rng = new VH.RNG('vicehaven-walls');
    for (let y = 0, i = 0; y < S; y++) {
      for (let x = 0; x < S; x++, i += 4) {
        const u = x / S;
        const v = y / S;
        d[i] = 255 * n.fbm2(u * 32, v * 32, 3, 32);
        d[i + 1] = 255 * n.fbm2(u * 4 + 7, v * 4 + 3, 4, 4);
        d[i + 2] = 255 * (n.fbm2(u * 24 + 3, v * 2, 3, 24) * 0.75 + n.noise2(u * 8, v * 8, 8) * 0.25);
        d[i + 3] = 255 * rng.next();
      }
    }
    const tex = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.NoColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    tex.anisotropy = Math.min(4, anisotropy || 4); // (soft mottle: more only costs, at grazing angles)
    tex.name = 'wallDetail';
    return tex;
  }

  function createBuildingMaterial(textures, shared, tierNow, detail) {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
    });
    mat.userData.wallDetail = detail;
    mat.onBeforeCompile = (shader) => {
      const tier = tierNow.t;
      shader.defines = shader.defines || {};
      shader.defines.VH_TIER = tier;
      if (tier >= 1) shader.uniforms.uWallDetail = { value: detail };
      shader.uniforms.uGrime = { value: textures.grime };
      shader.uniforms.uGravel = { value: textures.gravel };
      shader.uniforms.uWindowGlow = shared.uWindowGlow;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + BUILDING_VERTEX_PARS)
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + BUILDING_VERTEX_MAIN);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + BUILDING_FRAGMENT_PARS)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + BUILDING_FRAGMENT_SURFACE)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, vhMirror < 0.0 ? 0.2 : mix(0.16, 0.06, vhMirror), vhGlass);'
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.92, max(vhMirror, 0.0));'
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n' +
            (tier >= 1
              ? // Shop displays read by day; at night shops glow warm instead of burning white.
                'totalEmissiveRadiance += vhLitColor * (vhLit * uWindowGlow * (vhMirror < 0.0 ? 0.75 : 1.5) + vhShop * 0.17);'
              : 'totalEmissiveRadiance += vhLitColor * (vhLit * uWindowGlow * 1.5 + vhShop * 0.11);')
        );
    };
    mat.customProgramCacheKey = () => 'vh-building-v2-t' + tierNow.t;
    return mat;
  }

  // ------------------------------------------------------------- foliage
  // Trees sway with the wind. Height above the instance origin scales the
  // motion so trunks stay planted; each tree gets its own phase.
  const SWAY_PARS = /* glsl */ `
    uniform float uTime;
    uniform float uWind;
  `;
  const SWAY_MAIN = /* glsl */ `
    #ifdef USE_INSTANCING
      vec3 vhOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      float vhPhase = dot(vhOrigin.xz, vec2(0.13, 0.17));
      float vhH = max(transformed.y, 0.0);
      float vhBend = vhH * vhH * 0.0016 * uWind;
      transformed.x += sin(uTime * 1.3 + vhPhase) * vhBend + sin(uTime * 3.7 + vhPhase * 2.0 + transformed.z) * vhBend * 0.25;
      transformed.z += cos(uTime * 1.1 + vhPhase) * vhBend * 0.7;
    #endif
  `;

  function addSway(mat, shared, key, more) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = shared.uTime;
      shader.uniforms.uWind = shared.uWind;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + SWAY_PARS)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY_MAIN);
      if (more) more(shader);
    };
    mat.customProgramCacheKey = typeof key === 'function' ? key : () => key;
  }

  // Texture tier Medium and up: leaves break up into lit and shaded clusters, bark gets fibres
  // (from the wall detail map, in the plant's own space so it sways with it). Palms (VH_PALM, their
  // fronds carry uv: u 1..2 along the frond, v -1..1 across) get leaflets and a midrib, and ring
  // scars up the trunk. Faded where a pixel is wider than the pattern.
  const LEAF_FRAGMENT = /* glsl */ `
    {
      vec3 c0 = diffuseColor.rgb;
      float lPix = fwidth(vhLP.x) + fwidth(vhLP.y) + fwidth(vhLP.z);
      float lDet = 1.0 - smoothstep(0.02, 0.08, lPix);
      if (c0.g > c0.r * 1.15) {
        vec4 n = texture2D(uWallDetail, (vhLP.xz * 1.1 + vhLP.y * vec2(0.43, -0.31)) * 0.25);
        diffuseColor.rgb *= 0.72 + 0.5 * n.r + 0.3 * (n.a - 0.5) * lDet;
        diffuseColor.rgb += vec3(0.012, 0.01, -0.004) * n.g;
      } else {
        float fib = texture2D(uWallDetail, vec2(atan(vhLP.z, vhLP.x) * 0.63662, vhLP.y * 0.08)).b;
        diffuseColor.rgb *= 0.78 + 0.45 * fib;
      #ifdef VH_PALM
        if (vhUv.x < 0.5) diffuseColor.rgb *= 1.0 - smoothstep(0.72, 0.9, fract(vhLP.y * 3.2)) * 0.35 * lDet;
      #endif
      }
    #ifdef VH_PALM
      if (vhUv.x > 0.5) {
        float lx = (vhUv.x - 1.0) * 30.0 + abs(vhUv.y) * 1.3;
        float aaL = fwidth(lx) + 0.02;
        float gap = smoothstep(0.76 - aaL, 0.88 + aaL, fract(lx)) * (1.0 - smoothstep(0.3, 0.7, aaL));
        float rib = 1.0 - smoothstep(0.03, 0.09, abs(vhUv.y));
        diffuseColor.rgb *= 1.0 - gap * 0.55;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.34, 0.1), rib * 0.55);
        diffuseColor.rgb *= 1.0 - smoothstep(0.7, 1.0, abs(vhUv.y)) * 0.22;
      }
    #endif
    }
  `;

  function leafDetail(detail, palm, tierNow) {
    return (shader) => {
      if (tierNow.t < 1) return;
      shader.uniforms.uWallDetail = { value: detail };
      if (palm) shader.defines = Object.assign(shader.defines || {}, { VH_PALM: 1 });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vhLP;\n' + (palm ? 'varying vec2 vhUv;\n' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvhLP = position;' + (palm ? '\nvhUv = uv;' : ''));
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uWallDetail;\nvarying vec3 vhLP;\n' + (palm ? 'varying vec2 vhUv;\n' : ''))
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + LEAF_FRAGMENT);
    };
  }

  function createFoliageMaterial(shared, detail, palm, tierNow) {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    addSway(mat, shared, () => 'vh-foliage-v1' + (tierNow.t >= 1 ? (palm ? '-palm' : '-leaf') : ''), leafDetail(detail, palm, tierNow));
    // The shadow pass needs the same sway or shadows would stand still.
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    addSway(depth, shared, 'vh-foliage-depth-v1');
    return { material: mat, depth };
  }

  // --------------------------------------------------------------- water
  const WATER_VERTEX = /* glsl */ `
    #include <common>
    #include <fog_pars_vertex>
    varying vec3 vWorld;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }
  `;

  const WATER_FRAGMENT = /* glsl */ `
    #include <common>
    #include <fog_pars_fragment>
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyZenith;
    uniform vec3 uSkyHorizon;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    #ifdef VH_WATER_DETAIL
      uniform sampler2D uVhWaterN;
    #endif
    varying vec3 vWorld;

    // Sum of directional waves; returns the height gradient (d/dx, d/dz).
    vec2 wave(vec2 p, vec2 dir, float len, float amp, float speed, float t) {
      float k = 6.2831853 / len;
      float ph = dot(dir, p) * k + t * speed * k;
      return dir * (amp * k * cos(ph));
    }

    void main() {
      float t = uTime;
      vec2 p = vWorld.xz;
      float dist = length(cameraPosition - vWorld);
      vec2 g = vec2(0.0);
      // A wave only a few pixels long aliases into stripes far away: each fades out by the pixel's footprint.
      float fp = max(fwidth(p.x), fwidth(p.y));
      g += wave(p, normalize(vec2(1.0, 0.25)), 23.0, 0.20, 1.6, t) * (1.0 - smoothstep(2.0, 7.0, fp));
      g += wave(p, normalize(vec2(0.7, -0.7)), 11.0, 0.08, 1.2, t) * (1.0 - smoothstep(1.0, 3.4, fp));
      g += wave(p, normalize(vec2(-0.3, 1.0)), 5.3, 0.035, 0.9, t) * (1.0 - smoothstep(0.45, 1.6, fp));
      float near = exp(-dist / 90.0);
      g += wave(p, normalize(vec2(0.9, 0.5)), 1.9, 0.012, 0.7, t) * near * (1.0 - smoothstep(0.16, 0.6, fp));
      g += wave(p, normalize(vec2(-0.6, 0.8)), 1.1, 0.006, 0.6, t) * near * (1.0 - smoothstep(0.1, 0.35, fp));
      #ifdef VH_WATER_DETAIL
        // Texture tier Medium and up: fine ripples from a small normal map near the camera.
        float nd = exp(-dist / 70.0) * (1.0 - smoothstep(0.04, 0.16, fp));
        vec2 n1 = texture2D(uVhWaterN, p * 0.21 + vec2(t * 0.018, t * 0.011)).xy - 0.5;
        vec2 n2 = texture2D(uVhWaterN, p * 0.33 + vec2(-t * 0.013, t * 0.021)).xy - 0.5;
        g += (n1 + n2) * 0.35 * nd;
      #endif
      g *= mix(0.25, 1.0, exp(-dist / 450.0));

      vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 R = reflect(-V, N);
      R.y = abs(R.y);
      float ndv = max(dot(N, V), 0.0);
      float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
      vec3 sky = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.55));
      float sd = max(dot(R, uSunDir), 0.0);
      vec3 spec = uSunColor * (pow(sd, 900.0) * 9.0 + pow(sd, 90.0) * 0.35) * smoothstep(-0.05, 0.1, uSunDir.y);
      float light = 0.25 + 0.75 * clamp(uSunDir.y + 0.1, 0.0, 1.0);
      vec3 body = mix(uDeep, uShallow, clamp(0.35 + g.x * 1.5, 0.0, 1.0)) * light;
      vec3 col = mix(body, sky, fres) + spec;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }
  `;

  function createWaterMaterial(shared) {
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uDeep: { value: new THREE.Color(0x05323f) },
      uShallow: { value: new THREE.Color(0x167a86) },
    }]);
    uniforms.uTime = shared.uTime;
    uniforms.uSunDir = shared.uSunDir;
    uniforms.uSunColor = shared.uSunColor;
    uniforms.uSkyZenith = shared.uSkyZenith;
    uniforms.uSkyHorizon = shared.uSkyHorizon;
    uniforms.uVhWaterN = shared.uVhWaterN;
    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      fog: true,
    });
  }

  // -------------------------------------------------------------- ground
  // Texture tier Medium and up (textures.js). Tarmac, grass and the plain
  // `decal` ground (sand, dirt, gravel) sample a world-space macro map, which
  // hides the repeat (tarmac and grass blend in a second, larger and turned
  // copy of their map near the camera) and adds broad light and dark
  // stretches, tarmac repairs and oil stains, dry and lush lawn and mowing
  // stripes, sand ripples and pebbles, and puddles on the tarmac in the rain
  // (uVhWet, weather.js) that catch the street light at night. Paving and
  // concrete give every slab its own tone. At most 2 extra texture samples a
  // ground pixel; no new materials or draw calls. Low: untouched.
  // Kinds: 0 tarmac, 1 paving, 2 grass, 3 concrete, 4 decal (sand, dirt, gravel).
  const GROUND_KIND = { road: 0, asphaltTop: 0, sidewalk: 1, plaza: 1, plazaTop: 1, grass: 2, grassTop: 2, concrete: 3, decal: 4 };
  const GROUND_TILES = { sidewalk: '2.0', plaza: '4.0', plazaTop: '4.0', concrete: '1.0' };
  const GROUND_NORMALS = { road: ['asphaltNormal', 0.8], asphaltTop: ['asphaltNormal', 0.8] };

  const GROUND_VERTEX_PARS = /* glsl */ `
    varying vec3 vVhW;
    varying float vVhUp;
  `;
  const GROUND_VERTEX_MAIN = /* glsl */ `
    vVhW = (modelMatrix * vec4(transformed, 1.0)).xyz;
    vVhUp = normalize(mat3(modelMatrix) * objectNormal).y;
  `;
  const GROUND_FRAGMENT_PARS = /* glsl */ `
    uniform sampler2D uVhMacro;
    uniform float uVhWet;
    uniform float uVhNight;
    #if VH_KIND == 4
      uniform sampler2D uVhGrain;
    #endif
    varying vec3 vVhW;
    varying float vVhUp;
    float vhHash2(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
  `;
  // In place of three.js's map_fragment. One macro sample carries every world-space feature
  // (swiftshader showed each extra sample, and textureGrad above all, costing real fill time).
  const GROUND_MAP = /* glsl */ `
    vec2 vhW = vVhW.xz + vVhW.y * vec2(0.71, -0.53); // (walls of concrete: not one colour all the way up)
    #if VH_KIND == 1 || VH_KIND == 3
      vec4 vhM = vec4(0.5); // paving and concrete: slab tones only (the macro sample cost them ~10% fill for little)
    #else
      vec4 vhM = texture2D(uVhMacro, vhW * (1.0 / 230.0) + 0.31); // 230 m a repeat: r broad, g hollows, b spots, a patches
    #endif
    float vhBig = vhM.r;
    float vhPuddle = 0.0;
    float vhDist = length(vVhW - cameraPosition);
    vec2 vhWfw = fwidth(vhW); // metres a pixel (for the hard-edged patterns below: no shimmer far off)
    #ifdef USE_MAP
      #if VH_KIND == 0 || VH_KIND == 2
        // (Tarmac's aggregate and the grass blades are fine noise: a little LOD bias keeps them from
        // sparkling as the view moves; close by, where the map is magnified, nothing changes.)
        vec4 sampledDiffuseColor = texture2D(map, vMapUv, 0.4);
      #else
        vec4 sampledDiffuseColor = texture2D(map, vMapUv);
      #endif
      #if VH_KIND == 0 || VH_KIND == 2
        // A second, larger and turned copy of the map shows through in patches: no visible repeat.
        // Only within 45 m (further off the map is too fine to repeat visibly; the sample is skipped there).
        // (Also skipped outside the patches, where it would be mixed in at nothing.)
        // Tarmac on High and up only (VH_TILE2): on grass, and at Medium, it cost 5-10% of the frame on
        // lawns and in the countryside (a second filtered sample of a 1024 map over most of the screen)
        // for a small difference; the macro map already breaks the grass up.
        #ifdef VH_TILE2
        float vhMix = smoothstep(0.35, 0.65, vhM.a) * (1.0 - smoothstep(30.0, 45.0, vhDist));
        if (vhMix > 0.0) {
          vec4 vhB = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.37 + vec2(0.29, 0.53));
          sampledDiffuseColor = mix(sampledDiffuseColor, vhB, vhMix);
        }
        #endif
      #else
        // Paving and concrete: every slab its own tone, now and then a markedly lighter or darker one
        // (fading to the average where a slab gets near a pixel across, which would flicker).
        float vhS = vhHash2(floor(vMapUv * VH_TILES) * 1.37 + 7.1);
        vec2 vhSfw = fwidth(vMapUv) * VH_TILES;
        float vhSk = 0.93 + 0.14 * vhS + (vhS > 0.94 ? 0.1 : vhS < 0.05 ? -0.12 : 0.0);
        sampledDiffuseColor.rgb *= mix(vhSk, 1.0, smoothstep(0.15, 0.4, max(vhSfw.x, vhSfw.y)));
      #endif
      diffuseColor *= sampledDiffuseColor;
    #endif
  `;
  // After the vertex colour.
  const GROUND_SURFACE = /* glsl */ `
    #if VH_KIND == 0
      // Tarmac: broad lighter and darker stretches, rectangular repairs in some 9 m cells, oil stains.
      float vhK = 0.84 + 0.3 * vhBig;
      vec2 vhPc = floor(vhW / 9.0);
      float vhPh = vhHash2(vhPc + 3.7);
      float vhE = max(0.002, (vhWfw.x + vhWfw.y) * (0.6 / 9.0)); // (the repair's edge: soft over about a pixel)
      if (vhPh > 0.82) {
        vec2 vhPl = fract(vhW / 9.0) - (vec2(vhHash2(vhPc + 1.1), vhHash2(vhPc + 2.3)) * 0.3 + 0.35);
        vec2 vhQ = abs(vhPl) - (vec2(vhHash2(vhPc + 4.9), vhHash2(vhPc + 6.1)) * 0.2 + 0.1);
        float vhIn = 1.0 - smoothstep(-vhE, vhE, max(vhQ.x, vhQ.y));
        vhK *= 1.0 - vhIn * (0.1 + 0.12 * fract(vhPh * 13.0));
      }
      vhK *= 1.0 - 0.32 * vhM.b;
      diffuseColor.rgb *= vhK;
    #elif VH_KIND == 2
      // Lawn: dry straw-coloured and lush dark stretches, and mowing stripes close by.
      float vhDry = smoothstep(0.5, 0.8, vhM.g * 0.5 + vhM.r * 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.6, 1.25, 0.6), vhDry * 0.7);
      diffuseColor.rgb *= 0.82 + 0.34 * vhBig;
      diffuseColor.rgb *= 1.0 + clamp(sin(vhW.x * 1.5708) * 3.0, -1.0, 1.0) * 0.05 * smoothstep(90.0, 25.0, vhDist);
    #elif VH_KIND == 4
      // Sand (yellow colours): wind ripples and grain; dirt and gravel: pebbles and clumps. Painted marks keep clean.
      vec4 vhG = texture2D(uVhGrain, vhW * 0.5);
      float vhRb = (vColor.r - vColor.b) / max(vColor.r, 0.01);
      float vhSand = smoothstep(0.5, 0.62, vhRb) * (1.0 - smoothstep(0.82, 0.92, vhRb));
      float vhLum = dot(vColor.rgb, vec3(0.3, 0.59, 0.11));
      float vhSandK = 0.9 + 0.18 * vhG.g + 0.14 * (vhG.r - 0.5) + 0.12 * (vhM.a - 0.5);
      float vhDirtK = 0.88 + 0.34 * (vhG.b - 0.5) + 0.14 * (vhG.r - 0.5) + 0.12 * (vhG.a - 0.5) + 0.12 * (vhM.a - 0.5);
      float vhK = mix(vhDirtK, vhSandK, vhSand);
      vhK = mix(vhK, 1.0, smoothstep(0.45, 0.7, vhLum) * (1.0 - vhSand) * 0.7);
      diffuseColor.rgb *= mix(1.0, vhK * (0.92 + 0.16 * vhBig), smoothstep(0.2, 0.7, vVhUp) * 0.6 + 0.4);
    #endif
    #if VH_KIND == 0
      // Puddles in the hollows of the tarmac when it rains, growing as it gets wetter (flat ground only).
      if (uVhWet > 0.25) { // (dry: skipped)
        float vhT = 0.8 - uVhWet * 0.25;
        vhPuddle = smoothstep(vhT, vhT + 0.04, vhM.g) * smoothstep(0.25, 0.6, uVhWet) * smoothstep(0.8, 0.95, vVhUp);
        diffuseColor.rgb *= 1.0 - 0.45 * vhPuddle;
      }
    #endif
  `;

  function groundPatch(mat, key) {
    const kind = GROUND_KIND[key];
    mat.onBeforeCompile = (shader) => {
      if (!(VH.Textures && VH.Textures.tier >= 1) || !Materials.shared.uVhMacro.value) return;
      const sh = Materials.shared;
      shader.defines = shader.defines || {};
      shader.defines.VH_KIND = kind;
      shader.defines.VH_TILES = GROUND_TILES[key] || '1.0';
      if (VH.Textures.tier >= 2 && kind === 0) shader.defines.VH_TILE2 = 1;
      shader.uniforms.uVhMacro = sh.uVhMacro;
      shader.uniforms.uVhGrain = sh.uVhGrain;
      shader.uniforms.uVhWet = sh.uVhWet;
      shader.uniforms.uVhNight = sh.uWindowGlow;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + GROUND_VERTEX_PARS)
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + GROUND_VERTEX_MAIN);
      if (kind === 3) {
        // Kerb faces (15 cm tall) far off are thinner than a pixel and break into dashes without MSAA:
        // the same widening as the painted lines (MARK_VERTEX_MAIN), the face keeping its own colour.
        shader.uniforms.uVhViewport = Materials.shared.uVhViewport;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\n' + MARK_VERTEX_PARS)
          .replace('#include <project_vertex>', '#include <project_vertex>\n' + MARK_VERTEX_MAIN);
      }
      let frag = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + GROUND_FRAGMENT_PARS)
        .replace('#include <map_fragment>', GROUND_MAP)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + GROUND_SURFACE);
      if (kind === 0) {
        frag = frag
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.04, vhPuddle);')
          // The normal map's cracks and grain fade out by 40 m (further off they only sparkle as the view
          // moves) and are not even sampled beyond.
          .replace('#include <normal_fragment_maps>', 'float vhNf = 1.0 - smoothstep(16.0, 40.0, vhDist);\nif (vhNf > 0.0) {\n' +
            THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * vhNf * (1.0 - vhPuddle) * (1.0 - 0.5 * uVhWet);') + '\n}')
          // Wet ground at night: lamp and shop light glints in the puddles, strongest at a low angle.
          // (Also a sheen over the whole wet road, stronger in its damp hollows, so it reads wet between the puddles.)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uVhWet > 0.0 && uVhNight > 0.0) { float vhFr = 1.0 - saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += vec3(1.0, 0.7, 0.42) * uVhNight * (vhPuddle * (0.35 + 0.6 * vhM.b) + uVhWet * (0.1 + 0.2 * smoothstep(0.45, 0.8, vhM.g))) * vhFr * vhFr * (0.4 + 0.6 * vhBig); }');
      }
      if (kind === 0) {
        // Tarmac in the shade is lit by the blue sky alone, and the colour grade turned it navy: take most
        // of that blue cast back out (the warm street light at night is left alone).
        frag = frag.replace('#include <opaque_fragment>', 'float vhLo = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));\noutgoingLight = mix(outgoingLight, vhLo * vec3(1.1, 1.0, 0.86), clamp((outgoingLight.b - outgoingLight.r) / max(outgoingLight.b, 1e-4), 0.0, 1.0) * 0.75);\n#include <opaque_fragment>');
      }
      shader.fragmentShader = frag;
    };
    mat.customProgramCacheKey = () => 'vh-ground-v6-k' + kind + '-t' + ((VH.Textures && VH.Textures.tier >= 1 && Materials.shared.uVhMacro.value) ? (VH.Textures.tier >= 2 && kind === 0 ? 2 : 1) : 0);
  }

  /** Put a tier's ground textures (textures.js) on the materials; called again when the tier changes. */
  function applyGround(list, t) {
    const sh = Materials.shared;
    sh.uVhMacro.value = t.macro || null;
    sh.uVhGrain.value = t.grain || null;
    sh.uVhWaterN.value = t.waterNormal || null;
    const maps = { road: 'asphalt', asphaltTop: 'asphalt', sidewalk: 'sidewalk', plaza: 'plaza', plazaTop: 'plaza', grass: 'grass', grassTop: 'grass', concrete: 'concrete' };
    for (const key of Object.keys(GROUND_KIND)) {
      const m = list[key];
      if (!m) continue;
      if (maps[key]) m.map = t[maps[key]];
      const n = GROUND_NORMALS[key];
      m.normalMap = (n && t[n[0]]) || null;
      if (m.normalMap) m.normalScale.set(n[1], n[1]);
      m.needsUpdate = true;
    }
    for (const key of ['water', 'fountainWater']) {
      const m = list[key];
      if (!m) continue;
      m.defines = t.waterNormal ? { VH_WATER_DETAIL: '' } : {};
      m.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------ markings
  // Painted lines far off are thinner than a pixel: without MSAA they break into dashes. Each corner of
  // a thin stripe knows its partner across it (aWiden, geometry.js); a stripe less than 1.4 pixels
  // across on screen is widened to that, and its paint thinned in the same ratio towards the tarmac
  // under it (what MSAA's coverage would give): a steady, faint line instead of dots. Vertex work only.
  const MARK_VERTEX_PARS = /* glsl */ `
    attribute vec3 aWiden;
    uniform vec2 uVhViewport;
    varying float vVhCov;
  `;
  // (The stripe's thickness on screen is measured square to its own direction there: seen at a
  // grazing angle, the partner across it can lie a few pixels away along the line while the line is
  // only a fraction of a pixel thick.)
  const MARK_VERTEX_MAIN = /* glsl */ `
    vVhCov = 1.0;
    vec3 vhAl = cross(objectNormal, aWiden); // (along the stripe: its face's normal crossed with across it)
    if (dot(vhAl, vhAl) > 1e-8) {
      // (from project_vertex's mvPosition: offsets turn by the model-view's 3x3, no matrix product per vertex)
      mat3 vhMv = mat3(modelViewMatrix);
      vec4 vhP = projectionMatrix * vec4(mvPosition.xyz + vhMv * aWiden, 1.0);
      // (a point a metre along it: a long line's far corner may be behind the camera)
      vec4 vhL = projectionMatrix * vec4(mvPosition.xyz + vhMv * normalize(vhAl), 1.0);
      if (vhP.w > 0.0 && vhL.w > 0.0 && gl_Position.w > 0.0) {
        vec2 vhS = gl_Position.xy / gl_Position.w * 0.5 * uVhViewport;
        vec2 vhA = vhS - vhP.xy / vhP.w * 0.5 * uVhViewport;                 // from the partner, px
        vec2 vhT = vhL.xy / vhL.w * 0.5 * uVhViewport - vhS;                 // along the stripe, px
        float vhTl = length(vhT);
        if (vhTl > 1e-4) {
          vec2 vhN = vec2(-vhT.y, vhT.x) / vhTl;
          float vhW = dot(vhA, vhN);                                        // thickness here, signed
          if (abs(vhW) < 1.4) {
            gl_Position.xy += vhN * sign(vhW + 1e-6) * (1.4 - abs(vhW)) * 0.5 / (0.5 * uVhViewport) * gl_Position.w;
            vVhCov = abs(vhW) / 1.4;
          }
        }
      }
    }
  `;
  function markingsPatch(mat, also) {
    const viewport = Materials.shared.uVhViewport.value;
    const size = new THREE.Vector2();
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uVhViewport = Materials.shared.uVhViewport;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + MARK_VERTEX_PARS)
        .replace('#include <project_vertex>', '#include <project_vertex>\n' + MARK_VERTEX_MAIN);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vVhCov;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(0.1), diffuseColor.rgb, vVhCov);');
    };
    mat.customProgramCacheKey = () => 'vh-markings-v3';
    // The size of what is being drawn into (the post-processing target, or the screen), every frame.
    const track = (renderer) => {
      const t = renderer.getRenderTarget();
      if (t) viewport.set(t.width, t.height);
      else viewport.copy(renderer.getDrawingBufferSize(size));
    };
    mat.onBeforeRender = track;
    if (also) also.onBeforeRender = track;
  }

  // ------------------------------------------------------------- factory
  const Materials = {
    shared: null,
    list: {},

    create(textures) {
      const shared = (this.shared = createSharedUniforms());
      // Ground and water detail maps by texture tier (applyGround), and how wet the ground is (weather.js).
      Object.assign(shared, { uVhMacro: { value: null }, uVhGrain: { value: null }, uVhWaterN: { value: null }, uVhWet: { value: 0 } });
      shared.uVhViewport = { value: new THREE.Vector2(1280, 720) }; // (what is drawn into: markingsPatch keeps it)
      const t = textures;
      const std = (opts) => new THREE.MeshStandardMaterial(opts);
      // Texture tier (0 Low .. 3 Ultra; signs.js): Low keeps the v3.1 buildings and plants exactly.
      // Medium and up share one small detail map between walls, roofs and plants (made on Low too,
      // 0.35 MB, so a tier change in the menu only recompiles these three materials).
      const tierNow = { t: VH.Signs && VH.Signs.tier ? VH.Signs.tier() : 0 };
      const detail = wallDetail(t.grime && t.grime.anisotropy);
      const foliage = createFoliageMaterial(shared, detail, false, tierNow);
      const palm = createFoliageMaterial(shared, detail, true, tierNow);
      // Round trees and shrubs are closed blobs: front faces only (half the triangles rasterised, no
      // back faces shaded and then hidden). Palm fronds and hedges (open tubes) stay double-sided.
      const solid = createFoliageMaterial(shared, detail, false, tierNow);
      solid.material.side = THREE.FrontSide;
      const building = createBuildingMaterial(t, shared, tierNow, detail);
      if (VH.events && VH.events.on) {
        VH.events.on('textures:tier', (e) => {
          if (!e || typeof e.tier !== 'number' || e.tier === tierNow.t) return;
          tierNow.t = e.tier;
          for (const m of [building, foliage.material, palm.material, solid.material]) m.needsUpdate = true;
        });
      }

      this.list = {
        building,
        road: std({ map: t.asphalt, roughness: 0.94, metalness: 0 }),
        markings: std({
          vertexColors: true, roughness: 0.72, metalness: 0,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
        }),
        sidewalk: std({ map: t.sidewalk, vertexColors: true, roughness: 0.9, metalness: 0 }),
        plaza: std({ map: t.plaza, vertexColors: true, roughness: 0.85, metalness: 0 }),
        grass: std({ map: t.grass, vertexColors: true, roughness: 1.0, metalness: 0 }),
        concrete: std({ map: t.concrete, vertexColors: true, roughness: 0.92, metalness: 0 }),
        wood: std({ map: t.wood, vertexColors: true, roughness: 0.85, metalness: 0 }),
        // Painted details that sit on top of a surface (parking bays, pad markings).
        decal: std({
          vertexColors: true, roughness: 0.8, metalness: 0,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
        }),
        // Overlays lie exactly on another surface (a lawn on a pavement slab, a
        // car park, plaza paving). Polygon offset makes them win the depth test
        // at every distance, so they never flicker the way a small height gap would.
        grassTop: std({ map: t.grass, vertexColors: true, roughness: 1.0, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
        plazaTop: std({ map: t.plaza, vertexColors: true, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
        asphaltTop: std({ map: t.asphalt, vertexColors: true, roughness: 0.94, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
        prop: std({ vertexColors: true, roughness: 0.55, metalness: 0.25 }),
        propMatte: std({ vertexColors: true, roughness: 0.9, metalness: 0 }),
        foliage: foliage.material,
        foliageDepth: foliage.depth,
        foliagePalm: palm.material, // palms: the foliage material with leaflets and ring scars (uv on the fronds)
        foliageSolid: solid.material, // round trees and shrubs (props.js): front faces only
        // Street-lamp bulbs: dim by day, bright at night (environment.js sets the colour).
        lampGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.55, 0.45) }),
        // Traffic-signal lamps take their colour per instance (props.js).
        signalLamp: new THREE.MeshBasicMaterial({ color: 0xffffff }),
        // Red aircraft-warning lights on masts.
        beacon: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.02, 0.02) }),
        water: createWaterMaterial(shared),
        fountainWater: (() => {
          const m = createWaterMaterial(shared);
          m.polygonOffset = true;
          m.polygonOffsetFactor = -1;
          m.polygonOffsetUnits = -2;
          return m;
        })(),
        emissiveScreen: new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
      };
      for (const key of Object.keys(GROUND_KIND)) groundPatch(this.list[key], key);
      markingsPatch(this.list.markings, this.list.concrete);
      applyGround(this.list, t);
      return this.list;
    },

    /** New ground textures for a changed texture tier (textures.js setTier). */
    applyTextures(textures) {
      applyGround(this.list, textures);
    },

    get(key) {
      return this.list[key];
    },
  };

  VH.Materials = Materials;
})();
