/*
 * textures.js — every texture in the game is painted procedurally on a
 * canvas at load time. Nothing is downloaded, which keeps the game working
 * from a file:// page (where WebGL may not read image files) and offline.
 *
 * All colour textures tile seamlessly: the noise is periodic and anything
 * drawn near an edge is drawn again on the opposite edge.
 *
 * Texture tiers (Settings → Graphics → Texture detail; set by the quality
 * preset): VH.Textures.tier is 0 Low, 1 Medium, 2 High, 3 Ultra (the name is
 * VH.Textures.tierName). The ground maps of Ultra are High's.
 *   low     512 ground maps, anisotropy 4, the plain ground shaders
 *   medium  1024 roads and grass, a world-space "macro" map and a sand/dirt
 *           grain map (materials.js ground shader: no visible repeat,
 *           patches, oil, puddles when wet), water ripples, anisotropy 8
 *   high    1024 everywhere, normal maps for tarmac and paving, the
 *           device's best anisotropy (up to 16)
 * Changing the tier in the menu repaints the tier-dependent maps in small
 * steps and swaps them into the materials ('textures:tier' is emitted).
 */
(function () {
  'use strict';

  const VH = window.VH;

  const TIERS = {
    low: { aniso: 4, asphalt: 512, grass: 512, paving: 512, concrete: 256, detail: false, normals: false },
    medium: { aniso: 8, asphalt: 1024, grass: 1024, paving: 512, concrete: 512, detail: true, normals: false },
    high: { aniso: 16, asphalt: 1024, grass: 1024, paving: 1024, concrete: 1024, detail: true, normals: true },
  };
  TIERS.ultra = TIERS.high;
  const TIER_NAMES = ['low', 'medium', 'high', 'ultra'];
  // The maps that depend on the tier (the rest are painted once).
  const TIERED = ['asphalt', 'sidewalk', 'plaza', 'grass', 'concrete', 'macro', 'grain', 'waterNormal', 'asphaltNormal', 'sidewalkNormal', 'plazaNormal'];

  function makeCanvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }

  function toTexture(canvas, srgb, anisotropy) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = anisotropy || 1;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  /** Fill every pixel from fn(u, v, x, y) → [r, g, b] in 0..255. */
  function paint(canvas, fn) {
    const size = canvas.width;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    let i = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const c = fn(x / size, y / size, x, y);
        d[i++] = c[0];
        d[i++] = c[1];
        d[i++] = c[2];
        d[i++] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return ctx;
  }

  /** Draw with `draw(ctx)` nine times, offset by the canvas size, so strokes wrap. */
  function drawWrapped(ctx, size, draw) {
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        ctx.save();
        ctx.translate(ox * size, oy * size);
        draw(ctx);
        ctx.restore();
      }
    }
  }

  const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

  // ------------------------------------------------------------ fast helpers
  // The bigger maps are filled straight into ImageData from precomputed noise
  // fields (a 1024 map in a few tens of milliseconds, so loading stays smooth).

  /** A fast seeded random in [0, 1) (mulberry32). */
  function rand32(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Periodic value-noise fBm over a size x size grid, 0..1: `period` cells
   * across the map for the first octave, doubling each octave. Tiles seamlessly.
   */
  function field(size, period, octaves, seed) {
    const out = new Float32Array(size * size);
    const rnd = rand32(seed);
    const ix0 = new Int32Array(size);
    const ix1 = new Int32Array(size);
    const fx = new Float32Array(size);
    let amp = 1;
    let norm = 0;
    let cells = period;
    for (let o = 0; o < octaves && cells <= size; o++) {
      const lat = new Float32Array(cells * cells);
      for (let i = 0; i < lat.length; i++) lat[i] = rnd();
      for (let x = 0; x < size; x++) {
        const g = (x * cells) / size;
        const i = g | 0;
        const f = g - i;
        ix0[x] = i;
        ix1[x] = (i + 1) % cells;
        fx[x] = f * f * (3 - 2 * f);
      }
      for (let y = 0; y < size; y++) {
        const g = (y * cells) / size;
        const j = g | 0;
        let f = g - j;
        f = f * f * (3 - 2 * f);
        const r0 = j * cells;
        const r1 = ((j + 1) % cells) * cells;
        let p = y * size;
        for (let x = 0; x < size; x++, p++) {
          const t = fx[x];
          const a = lat[r0 + ix0[x]];
          const b = lat[r0 + ix1[x]];
          const top = a + (b - a) * t;
          const c = lat[r1 + ix0[x]];
          const bot = c + (lat[r1 + ix1[x]] - c) * t;
          out[p] += (top + (bot - top) * f) * amp;
        }
      }
      norm += amp;
      amp *= 0.5;
      cells *= 2;
    }
    for (let i = 0; i < out.length; i++) out[i] /= norm;
    return out;
  }

  /** Stretch a 0..1 field's contrast round 0.5 (fBm bunches up in the middle). */
  function stretch(f, k) {
    for (let i = 0; i < f.length; i++) {
      const v = (f[i] - 0.5) * k + 0.5;
      f[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
    return f;
  }

  function surface(size) {
    const canvas = makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    return { canvas, ctx, img, d: img.data };
  }

  /** Luminance of a painted canvas, 0..1, as a height field. */
  function heightOf(ctx, size) {
    const d = ctx.getImageData(0, 0, size, size).data;
    const h = new Float32Array(size * size);
    for (let p = 0, i = 0; p < h.length; p++, i += 4) h[p] = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    return h;
  }

  /** A tangent-space normal map (linear RGB) from a periodic height field. */
  function normalMap(h, size, strength, outSize) {
    const n = outSize || size;
    const step = size / n;
    const { canvas, ctx, img, d } = surface(n);
    for (let y = 0, i = 0; y < n; y++) {
      const sy = Math.floor(y * step);
      const up = ((sy - 1 + size) % size) * size;
      const dn = ((sy + 1) % size) * size;
      const row = sy * size;
      for (let x = 0; x < n; x++, i += 4) {
        const sx = Math.floor(x * step);
        const dx = (h[row + ((sx + 1) % size)] - h[row + ((sx - 1 + size) % size)]) * strength;
        const dy = (h[dn + sx] - h[up + sx]) * strength;
        // Canvas rows run down while v runs up, hence +dy.
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        d[i] = (-dx * inv * 0.5 + 0.5) * 255;
        d[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
        d[i + 2] = (inv * 0.5 + 0.5) * 255;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  /** Stroke a polyline, and again shifted by the map size wherever it crosses an edge. */
  function strokeWrapped(ctx, size, pts, style, width) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) {
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1];
      if (p[1] > y1) y1 = p[1];
    }
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const sx = ox * size;
        const sy = oy * size;
        if (x1 + sx < -width || x0 + sx > size + width || y1 + sy < -width || y0 + sy > size + width) continue;
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0] + sx, p[1] + sy) : ctx.moveTo(p[0] + sx, p[1] + sy)));
        ctx.stroke();
      }
    }
  }

  // ------------------------------------------------------------ painters
  /**
   * Tarmac, 6 m a repeat: a warm mid grey (the colour grade turned the old
   * bluish grey navy), fine aggregate with bright chips, soft blotches,
   * branching hairline cracks, tar-sealed seams and a few ravelled spots.
   */
  function asphalt(size, seed, wantHeight) {
    const rnd = rand32(seed);
    const s = size / 512;
    const blot = field(size, 6, 5, seed + 1);
    const fine = field(size, 96, 2, seed + 2);
    const { canvas, ctx, img, d } = surface(size);
    for (let p = 0, i = 0; p < blot.length; p++, i += 4) {
      const grain = rnd();
      let g = 0.33 + (blot[p] - 0.5) * 0.12 + (fine[p] - 0.5) * 0.08 + (grain - 0.5) * 0.07;
      if (grain > 0.985) g += 0.07 + rnd() * 0.1; // bright aggregate chips
      else if (grain < 0.015) g -= 0.07; // pits
      const k = g * 255;
      d[i] = k * 1.03;
      d[i + 1] = k;
      d[i + 2] = k * 0.93;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Ravelled spots: small dark patches where the surface has worn into the stone.
    for (let n = 0; n < 4; n++) {
      const cx = rnd() * size;
      const cy = rnd() * size;
      const r = (4 + rnd() * 7) * s;
      const pts = [];
      for (let a = 0; a < 9; a++) {
        const ang = (a / 9) * Math.PI * 2;
        const rr = r * (0.6 + rnd() * 0.6);
        pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
      }
      pts.push(pts[0]);
      drawWrapped(ctx, size, (g) => {
        g.fillStyle = 'rgba(22,22,22,0.42)';
        g.beginPath();
        pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        g.fill();
      });
    }
    // Branching hairline cracks.
    const crack = (x, y, a, steps, width, depth) => {
      const pts = [[x, y]];
      for (let k = 0; k < steps; k++) {
        a += (rnd() - 0.5) * 1.3;
        const len = (5 + rnd() * 11) * s;
        x += Math.cos(a) * len;
        y += Math.sin(a) * len;
        pts.push([x, y]);
        if (depth < 1 && rnd() < 0.14) crack(x, y, a + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.8), 3 + ((rnd() * 6) | 0), width * 0.65, depth + 1);
      }
      strokeWrapped(ctx, size, pts, 'rgba(150,146,138,0.18)', width + 1.4 * s); // crumbled edge
      strokeWrapped(ctx, size, pts, 'rgba(14,14,15,0.66)', width);
    };
    for (let n = 0; n < 6; n++) crack(rnd() * size, rnd() * size, rnd() * Math.PI * 2, 6 + ((rnd() * 10) | 0), (0.7 + rnd() * 0.7) * s, 0);
    // Tar-sealed seams: wider, smooth and nearly black.
    for (let n = 0; n < 2; n++) {
      const pts = [];
      let x = rnd() * size;
      let y = rnd() * size;
      let a = rnd() * Math.PI * 2;
      for (let k = 0; k < 14; k++) {
        pts.push([x, y]);
        a += (rnd() - 0.5) * 0.6;
        x += Math.cos(a) * 14 * s;
        y += Math.sin(a) * 14 * s;
      }
      strokeWrapped(ctx, size, pts, 'rgba(12,12,13,0.55)', (3 + rnd() * 2.5) * s);
    }
    return { canvas, height: wantHeight ? heightOf(ctx, size) : null };
  }

  /**
   * Paving slabs: `tiles` a side per repeat, each with its own colour from
   * `tones`, tone and tilt, bevelled edges, dirt in the joints, stains,
   * aggregate, chipped corners, the odd hairline crack and chewing gum.
   */
  function paving(size, seed, opts, wantHeight) {
    const rnd = rand32(seed);
    const s = size / 512;
    const tiles = opts.tiles;
    const tile = size / tiles;
    const T = tiles * tiles;
    const tone = new Float32Array(T);
    const pick = new Uint8Array(T);
    const tiltX = new Float32Array(T);
    const tiltY = new Float32Array(T);
    for (let t = 0; t < T; t++) {
      tone[t] = 0.93 + rnd() * 0.14;
      pick[t] = (rnd() * opts.tones.length) | 0;
      tiltX[t] = (rnd() - 0.5) * 0.05;
      tiltY[t] = (rnd() - 0.5) * 0.05;
    }
    const stain = stretch(field(size, tiles * 2, 5, seed + 1), 1.6);
    const speck = field(size, tiles * 32, 2, seed + 2);
    const J = 1.6 * s; // joint half-width (px)
    const B = 4 * s; //   bevel
    const height = wantHeight ? new Float32Array(size * size) : null;
    const { canvas, ctx, img, d } = surface(size);
    for (let y = 0, p = 0, i = 0; y < size; y++) {
      const ty = Math.floor(y / tile);
      const ly = y - ty * tile;
      for (let x = 0; x < size; x++, p++, i += 4) {
        const tx = Math.floor(x / tile);
        const lx = x - tx * tile;
        const t = ty * tiles + tx;
        const edge = Math.min(lx, ly, tile - 1 - lx, tile - 1 - ly);
        const base = opts.tones[pick[t]];
        const grain = rnd();
        let m = tone[t] + (lx / tile - 0.5) * tiltX[t] + (ly / tile - 0.5) * tiltY[t];
        m += (stain[p] - 0.5) * 0.16 + (speck[p] - 0.5) * 0.1 + (grain - 0.5) * 0.07;
        if (grain > 0.992) m *= 1.1;
        let h = 1;
        if (edge < J) {
          m *= 0.5; // joint
          h = 0;
        } else if (edge < B) {
          const k = (edge - J) / (B - J);
          m *= 0.8 + 0.2 * k; // bevel
          h = k;
        } else {
          m *= 1 - 0.1 * Math.exp(-(edge - B) / (5 * s)) * (0.5 + stain[p]); // dirt creeping from the joints
        }
        if (height) height[p] = h * 0.8 + (speck[p] - 0.5) * 0.2;
        d[i] = base[0] * m;
        d[i + 1] = base[1] * m;
        d[i + 2] = base[2] * m;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.lineCap = 'round';
    // Chipped corners.
    ctx.fillStyle = 'rgba(70,66,60,0.75)';
    for (let t = 0; t < T; t++) {
      if (rnd() > opts.chips) continue;
      const tx = (t % tiles) * tile;
      const ty = Math.floor(t / tiles) * tile;
      const cx = rnd() < 0.5 ? 0 : 1;
      const cy = rnd() < 0.5 ? 0 : 1;
      const x = tx + cx * tile;
      const y = ty + cy * tile;
      const a = (4 + rnd() * 6) * s;
      const b = (4 + rnd() * 6) * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (cx ? -a : a), y);
      ctx.lineTo(x + (cx ? -a * 0.3 : a * 0.3), y + (cy ? -b * 0.4 : b * 0.4));
      ctx.lineTo(x, y + (cy ? -b : b));
      ctx.closePath();
      ctx.fill();
    }
    // Hairline cracks across a few slabs (kept inside their slab).
    for (let t = 0; t < T; t++) {
      if (rnd() > opts.cracks) continue;
      const tx = (t % tiles) * tile;
      const ty = Math.floor(t / tiles) * tile;
      let x = tx + B + rnd() * (tile - 2 * B);
      let y = ty + B;
      let a = Math.PI / 2 + (rnd() - 0.5) * 0.9;
      if (rnd() < 0.5) {
        x = tx + B;
        y = ty + B + rnd() * (tile - 2 * B);
        a = (rnd() - 0.5) * 0.9;
      }
      const pts = [[x, y]];
      while (x >= tx + B && x <= tx + tile - B && y >= ty + B && y <= ty + tile - B && pts.length < 40) {
        a += (rnd() - 0.5) * 0.7;
        x += Math.cos(a) * 7 * s;
        y += Math.sin(a) * 7 * s;
        pts.push([Math.max(tx + B, Math.min(tx + tile - B, x)), Math.max(ty + B, Math.min(ty + tile - B, y))]);
      }
      strokeWrapped(ctx, size, pts, 'rgba(40,38,35,0.55)', 0.9 * s);
    }
    // Chewing gum: dark fresh spots and pale old ones.
    for (let n = 0; n < opts.gum; n++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const r = (1.2 + rnd() * 2.2) * s;
      ctx.fillStyle = rnd() < 0.6 ? 'rgba(52,50,48,0.5)' : 'rgba(225,222,214,0.45)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.7 + rnd() * 0.3), rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return { canvas, height };
  }

  /**
   * Lawn, 6 m a repeat: clumps, thousands of blade strokes in light and dark
   * greens, soil showing through here and there and a scatter of daisies and
   * buttercups. Big dry and lush areas come from the world-space macro map.
   */
  function grass(size, seed) {
    const rnd = rand32(seed);
    const s = size / 512;
    const clump = field(size, 24, 3, seed + 1);
    const patch = field(size, 4, 3, seed + 2);
    const soil = stretch(field(size, 40, 2, seed + 3), 1.8);
    const { canvas, ctx, img, d } = surface(size);
    for (let p = 0, i = 0; p < clump.length; p++, i += 4) {
      const blade = rnd();
      const dry = Math.max(0, patch[p] - 0.6) * 1.3;
      const m = 0.74 + clump[p] * 0.42 + (blade - 0.5) * 0.24;
      let r = (48 + dry * 70) * m;
      let g = (92 + dry * 35) * m;
      let b = (34 + dry * 12) * m;
      const bare = Math.max(0, soil[p] - 0.82) * 4 * (1 - clump[p]);
      if (bare > 0) {
        const k = Math.min(0.7, bare);
        r += (92 - r) * k;
        g += (76 - g) * k;
        b += (52 - b) * k;
      }
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // Blades, batched by colour into one path each.
    const colours = ['rgba(92,150,56,0.34)', 'rgba(76,132,46,0.34)', 'rgba(38,80,28,0.42)', 'rgba(28,60,22,0.4)', 'rgba(128,156,74,0.22)'];
    const count = Math.round(9500 * s * s);
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.75 * s;
    for (let c = 0; c < colours.length; c++) {
      ctx.strokeStyle = colours[c];
      ctx.beginPath();
      for (let n = 0; n < count / colours.length; n++) {
        const x = rnd() * size;
        const y = rnd() * size;
        const a = rnd() * Math.PI * 2;
        const len = (1.4 + rnd() * 2.6) * s;
        const ex = Math.cos(a) * len;
        const ey = Math.sin(a) * len;
        for (const ox of x < len ? [0, size] : x > size - len ? [0, -size] : [0]) {
          for (const oy of y < len ? [0, size] : y > size - len ? [0, -size] : [0]) {
            ctx.moveTo(x + ox, y + oy);
            ctx.lineTo(x + ox + ex, y + oy + ey);
          }
        }
        if (n % 600 === 599) { // (very long paths stroke slowly)
          ctx.stroke();
          ctx.beginPath();
        }
      }
      ctx.stroke();
    }
    // Daisies and buttercups, very sparse.
    for (let n = 0; n < Math.round(26 * s * s); n++) {
      const x = 4 * s + rnd() * (size - 8 * s);
      const y = 4 * s + rnd() * (size - 8 * s);
      ctx.fillStyle = rnd() < 0.6 ? 'rgba(238,236,224,0.85)' : 'rgba(232,200,60,0.85)';
      ctx.beginPath();
      ctx.arc(x, y, (0.9 + rnd() * 0.7) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    return { canvas };
  }

  /** Concrete, 4 m a repeat: a saw-cut joint at the edges, pores, blotches and water stains. */
  function concrete(size, seed) {
    const rnd = rand32(seed);
    const s = size / 512;
    const blot = field(size, 8, 5, seed + 1);
    const fine = field(size, 64, 2, seed + 2);
    const wet = field(size, 3, 4, seed + 3);
    const J = Math.max(1, 1.4 * s);
    const { canvas, ctx, img, d } = surface(size);
    for (let y = 0, p = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, p++, i += 4) {
        const g = rnd();
        let k = 150 * (0.87 + (blot[p] - 0.5) * 0.26 + (fine[p] - 0.5) * 0.1 + (g - 0.5) * 0.06);
        if (g > 0.994) k *= 0.7; // air holes
        k *= 1 - Math.max(0, wet[p] - 0.58) * 0.55; // old water stains
        if (x < J || y < J) k *= 0.55; // saw-cut joint
        else if (x < J + 1.5 * s || y < J + 1.5 * s) k *= 0.9;
        d[i] = k;
        d[i + 1] = k * 0.99;
        d[i + 2] = k * 0.955;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { canvas };
  }

  /**
   * The world-space macro map (linear), 230 m a repeat, one sample a ground
   * pixel carries it all: R broad light and dark stretches (tens of metres),
   * G hollows where puddles gather and lawns dry out (~10 m), B sparse soft
   * spots a couple of metres across (oil stains), A patches where the second
   * copy of a ground map shows through.
   */
  function macro(size, seed) {
    const R = stretch(field(size, 6, 5, seed + 1), 1.9);
    const G = stretch(field(size, 24, 3, seed + 2), 1.7);
    const B = field(size, 96, 2, seed + 3);
    const A = stretch(field(size, 12, 4, seed + 4), 1.9);
    const { canvas, ctx, img, d } = surface(size);
    for (let p = 0, i = 0; p < R.length; p++, i += 4) {
      const b = Math.min(1, Math.max(0, (B[p] - 0.68) / 0.1));
      d[i] = R[p] * 255;
      d[i + 1] = G[p] * 255;
      d[i + 2] = b * b * (3 - 2 * b) * 255;
      d[i + 3] = A[p] * 255;
    }
    ctx.putImageData(img, 0, 0);
    return { canvas };
  }

  /**
   * Sand and dirt grain (linear), 2 m a repeat, for the `decal` ground
   * (beaches, yards, gravel drives): R fine grain, G wind ripples about
   * 10 cm apart, B pebbles, A clumps.
   */
  function grain(size, seed) {
    const rnd = rand32(seed);
    const fine = field(size, 128, 2, seed + 1);
    const warp = field(size, 4, 3, seed + 2);
    const warp2 = field(size, 16, 2, seed + 3);
    const clump = stretch(field(size, 8, 4, seed + 4), 1.7);
    const peb = new Float32Array(size * size).fill(0.5);
    const s = size / 512;
    for (let n = 0; n < Math.round(1400 * s * s); n++) {
      const cx = rnd() * size;
      const cy = rnd() * size;
      const r = (1 + rnd() * 2.6) * s;
      const v = 0.15 + rnd() * 0.85;
      const r2 = r * r;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) {
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const dx = x - cx;
          const dy = y - cy;
          if (dx * dx + dy * dy > r2) continue;
          const sh = 1 - (dx + dy) / (3 * r); // lit from one side
          peb[((y + size) % size) * size + ((x + size) % size)] = Math.min(1, v * sh);
        }
      }
    }
    const { canvas, ctx, img, d } = surface(size);
    for (let y = 0, p = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, p++, i += 4) {
        const ph = (20 * y) / size + warp[p] * 3 + warp2[p] * 0.6;
        const f = ph - Math.floor(ph);
        const rip = f < 0.7 ? f / 0.7 : (1 - f) / 0.3; // gentle windward slope, steep lee side
        d[i] = (fine[p] * 0.6 + rnd() * 0.4) * 255;
        d[i + 1] = rip * 255;
        d[i + 2] = peb[p] * 255;
        d[i + 3] = clump[p] * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { canvas };
  }

  /** Small ripples for the water near the camera (a linear normal map). */
  function waterNormal(size, seed) {
    const a = field(size, 8, 4, seed + 1);
    const b = field(size, 16, 3, seed + 2);
    for (let i = 0; i < a.length; i++) a[i] = a[i] + b[i] * 0.5;
    return { canvas: normalMap(a, size, size / 48) };
  }

  function wood(size, rng, noise) {
    const planks = 10;
    const pw = size / planks;
    const tones = [];
    const offsets = [];
    for (let i = 0; i < planks; i++) {
      tones.push(rng.range(0.82, 1.12));
      offsets.push(rng.range(0, 1));
    }
    const c = makeCanvas(size);
    paint(c, (u, v, x, y) => {
      const p = Math.floor(y / pw);
      const ly = y - p * pw;
      const grainN = noise.fbm2(u * 3 + offsets[p] * 7, v * 60, 3, 3);
      let m = tones[p] * (0.85 + grainN * 0.3);
      if (ly < 1.5 || ly > pw - 1.5) m *= 0.45; // gap between planks
      // Butt joints, staggered per plank.
      const jointU = (u + offsets[p]) % 0.5;
      if (jointU < 0.004) m *= 0.5;
      return [clamp255(148 * m), clamp255(112 * m), clamp255(78 * m)];
    });
    return c;
  }

  function gravel(size, rng, noise) {
    const c = makeCanvas(size);
    paint(c, (u, v) => {
      const n = noise.fbm2(u * 10, v * 10, 4, 10);
      const g = rng.next();
      const k = 118 * (0.8 + n * 0.35 + (g - 0.5) * 0.3);
      return [clamp255(k), clamp255(k * 0.97), clamp255(k * 0.92)];
    });
    return c;
  }

  /** Greyscale weathering for building walls: rain streaks and blotches. */
  function grime(size, rng, noise) {
    const c = makeCanvas(size);
    paint(c, (u, v) => {
      const streak = noise.fbm2(u * 48, v * 3, 3, 48);
      const blotch = noise.fbm2(u * 5 + 11, v * 5 + 5, 4, 5);
      const g = rng.next();
      let k = 1 - Math.max(0, streak - 0.45) * 0.55 - Math.max(0, blotch - 0.5) * 0.35 + (g - 0.5) * 0.05;
      k = Math.max(0.55, Math.min(1, k));
      const b = k * 255;
      return [b, b, b];
    });
    return c;
  }

  // ------------------------------------------------------------ public API
  const SIDEWALK = { tiles: 2, tones: [[184, 180, 170], [178, 175, 168], [190, 184, 172]], chips: 0.35, cracks: 0.2, gum: 26 };
  const PLAZA = { tiles: 4, tones: [[200, 191, 175], [184, 178, 168], [206, 196, 178], [190, 180, 163]], chips: 0.15, cracks: 0.06, gum: 14 };

  /** The jobs that paint one tier's maps: [key, loading label, make(aniso) → texture]. */
  function tierJobs(tier) {
    const T = TIERS[tier];
    const keep = {};
    const jobs = [
      ['asphalt', 'Paving the roads', (a) => {
        const r = asphalt(T.asphalt, 0x5a17, T.normals);
        if (r.height) keep.asphaltNormal = normalMap(r.height, T.asphalt, T.asphalt / 64);
        return toTexture(r.canvas, true, a);
      }],
      ['sidewalk', 'Laying pavements', (a) => {
        const r = paving(T.paving, 0x51de, SIDEWALK, T.normals);
        if (r.height) keep.sidewalkNormal = normalMap(r.height, T.paving, T.paving / 96, 512);
        return toTexture(r.canvas, true, a);
      }],
      ['plaza', 'Tiling the plaza', (a) => {
        const r = paving(T.paving, 0x91a2, PLAZA, T.normals);
        if (r.height) keep.plazaNormal = normalMap(r.height, T.paving, T.paving / 96, 512);
        return toTexture(r.canvas, true, a);
      }],
      ['grass', 'Growing grass', (a) => toTexture(grass(T.grass, 0x6a55).canvas, true, a)],
      ['concrete', 'Pouring concrete', (a) => toTexture(concrete(T.concrete, 0xc0c2).canvas, true, a)],
    ];
    if (T.detail) {
      // (The macro map only holds soft shapes metres across: no anisotropic filtering needed.)
      jobs.push(['macro', 'Weathering the streets', () => toTexture(macro(512, 0x3ac0).canvas, false, 1)]);
      jobs.push(['grain', 'Raking the sand', (a) => toTexture(grain(512, 0x96a1).canvas, false, Math.min(a, 4))]);
      jobs.push(['waterNormal', 'Rippling the water', (a) => toTexture(waterNormal(256, 0x3a7e).canvas, false, Math.min(a, 4))]);
    }
    if (T.normals) {
      for (const k of ['asphaltNormal', 'sidewalkNormal', 'plazaNormal']) jobs.push([k, null, (a) => toTexture(keep[k], false, a)]);
    }
    return jobs;
  }

  const Textures = {
    list: {},
    /** The texture tier in use: 0 Low, 1 Medium, 2 High, 3 Ultra (it changes only through the menu: 'textures:tier'). */
    tier: 1,
    get tierName() {
      return TIER_NAMES[this.tier] || 'medium';
    },
    /** Milliseconds each map took to paint and upload, last time (for the perf tools). */
    timings: {},
    /** The device's own best anisotropy (renderer.js sets it). */
    deviceAnisotropy: 8,

    /** The tier (0..3) the settings ask for (settings.js gives old saves one from their preset). */
    tierFor(settings) {
      const i = TIER_NAMES.indexOf((settings || VH.settings).data.graphics.textures);
      return i < 0 ? 1 : i;
    },

    /** Anisotropic filtering for a tier (0..3), within what the device allows. */
    anisotropyFor(tier, deviceMax) {
      return Math.max(1, Math.min(TIERS[TIER_NAMES[tier]].aniso, deviceMax || this.deviceAnisotropy));
    },

    get anisotropy() {
      return this.anisotropyFor(this.tier);
    },

    /**
     * Generate every texture, yielding between them. onProgress(0..1, label).
     * `renderer` (a THREE.WebGLRenderer, optional) uploads each one straight
     * away so the first view of the city does not stall on uploads.
     */
    async generate(anisotropy, onProgress, renderer) {
      this.tier = this.tierFor();
      this._renderer = renderer || null;
      const a = anisotropy || this.anisotropy;
      const fixed = [
        ['wood', 'Cutting boardwalk planks', () => toTexture(wood(512, new VH.RNG('vicehaven-textures-wood'), new VH.ValueNoise(4242)), true, a)],
        ['gravel', 'Spreading roof gravel', () => toTexture(gravel(256, new VH.RNG('vicehaven-textures-gravel'), new VH.ValueNoise(4243)), true, a)],
        ['grime', 'Weathering walls', () => toTexture(grime(256, new VH.RNG('vicehaven-textures-grime'), new VH.ValueNoise(4244)), false, a)],
      ];
      const jobs = tierJobs(this.tierName).map(([k, l, make]) => [k, l, () => make(a)]).concat(fixed);
      for (let i = 0; i < jobs.length; i++) {
        const [key, label, make] = jobs[i];
        if (label) {
          if (onProgress) onProgress(i / jobs.length, label);
          await VH.util.nextFrameOrTimeout(30);
        }
        const t0 = performance.now();
        this.list[key] = make();
        this._upload(this.list[key]);
        this.timings[key] = Math.round(performance.now() - t0);
      }
      if (onProgress) onProgress(1, 'Textures ready');
      this._listen();
      return this.list;
    },

    _upload(tex) {
      if (!this._renderer || !tex) return;
      try {
        this._renderer.initTexture(tex);
      } catch (err) {
        console.warn('[textures] upload during loading failed; it will upload on first use', err);
      }
    },

    /** Follow the menu: a new texture tier repaints the tiered maps (a second or so, in steps). */
    _listen() {
      if (this._listening) return;
      this._listening = true;
      VH.events.on('settings:changed', (e) => {
        if (!(e.path === 'graphics' || e.path === 'graphics.textures' || e.path === '*')) return;
        const want = this.tierFor();
        if (want !== this.tier && !this._busy) this.setTier(want);
      });
    },

    async setTier(tier) {
      const name = TIER_NAMES[tier];
      if (!name) return;
      this._busy = true;
      try {
        const old = this.list;
        const next = Object.assign({}, old);
        for (const k of TIERED) delete next[k];
        const a = this.anisotropyFor(tier);
        for (const [key, , make] of tierJobs(name)) {
          await VH.util.nextFrameOrTimeout(30);
          const t0 = performance.now();
          next[key] = make(a);
          this._upload(next[key]);
          this.timings[key] = Math.round(performance.now() - t0);
        }
        for (const k of ['wood', 'gravel', 'grime']) {
          if (next[k] && next[k].anisotropy !== a) {
            next[k].anisotropy = a;
            next[k].needsUpdate = true;
          }
        }
        this.tier = tier;
        this.list = next;
        if (VH.Materials && VH.Materials.applyTextures) VH.Materials.applyTextures(next);
        if (VH.Materials && VH.Materials.list) VH.Materials.list._anisotropy = a;
        const r = VH.game && VH.game.renderer;
        if (r) r.maxAnisotropy = a;
        for (const k of TIERED) if (old[k] && old[k] !== next[k]) old[k].dispose();
        VH.events.emit('textures:tier', { tier });
      } finally {
        this._busy = false;
      }
      // The player may have changed it again while this one was painting.
      const want = this.tierFor();
      if (want !== this.tier) this.setTier(want);
    },

    get(key) {
      return this.list[key];
    },
  };

  VH.Textures = Textures;
  VH.TEXTURE_TIERS = TIERS;
})();
