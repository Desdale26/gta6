/*
 * skysports.js — Cloudbreak Skydive Co. at Paloma Field, BASE jumps off the skyscrapers, the
 * wingsuit courses' runs, and Dr Ferrante's rocket pack (VH.SkySports, a world system).
 *
 *   the shop      Hangar 2 at Paloma Field is Cloudbreak now: a counter with Kit behind it,
 *                 wingsuits on stands, packing mats, a canopy under the roof, a noticeboard.
 *                 E at the counter opens the card: the wingsuit, a parachute rig, a ride up
 *                 for a skydive, and the six wingsuit courses (start one from here, too).
 *   BASE lifts    at the foot of three skyscrapers a lit ROOF LIFT door (a ring on the paving in
 *                 front, a blade sign out from the wall) takes Jay up for a few dollars; off the
 *                 edge he falls into a skydive (a parachute comes with the lift) and the wingsuit
 *                 key spreads the wings. Online the doors are there and say the lift is the story game's
 *   courses       data/sky-courses.js lays them out; challenges.js runs them; VH.SkyCourses
 *                 (below) drops him in the air for the countdown, judges each ring, ends the
 *                 run if he hits something, and poses the ghost of the best run in its wings
 *   proximity     flying the wingsuit fast and low past the ground or a building builds a
 *                 bonus (cash and a little Street Rep) that banks when he pulls away
 *   the jetpack   in a crate in the Paloma Observatory (the noticeboard's note and a radio
 *                 host give it away). The jetpack key lights it and cuts it (jetpack.js flies
 *                 it); the police take a dim view of it over the city
 *   sound         the wingsuit's whoosh past things, the jetpack's roar (Web Audio, on the
 *                 game's own buses)
 *
 * Saved in the story save (saveKey 'sky'); online the wingsuit is everyone's, and the shop, the
 * lifts, the courses and the jetpack stay in the story game. Everything is built when the
 * game loads (a few draw calls, hidden when far away), and costs nothing per frame away from it.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, damp, lerp, lerpAngle, smoothstep } = VH.math;
  const money = (n) => VH.util.formatMoney(n);

  const KERB = 0.15;
  const BRAND = 'Cloudbreak Skydive Co.';
  const PRICES = { wingsuit: 6500, rig: 250, drop: 300, lift: 40 };
  const BUSY = 'Not now: finish what you are doing first.';
  // Wanted, the lifts still go up (the police follow him: police.js RoofChase); the lobby on the way in.
  const CONCIERGE = [
    'Concierge, holding the door: "Sirens? What sirens? Top floor, sir. I never saw you."',
    'Concierge: "Forty dollars and I go blind for five minutes. Lovely doing business."',
    'Concierge: "Christ, not again. Go on, before I have to remember your face."',
    'Concierge: "They pay me nine dollars an hour. I didn\'t see a thing."',
    'The lift: "Going up. Please do not bleed on the carpet."',
    'Concierge: "Roof\'s that way. I\'ll tell them you went to the gym. They won\'t believe me either."',
  ];
  // Hangar 2 at Paloma Field (districts/palomafield.js HANGARS[1]: x 1340..1384, z -104..-66, open to the east).
  const H2 = { x0: 1340, x1: 1384, z0: -104, z1: -66 };
  const SHOP = {
    counter: { x0: 1356, x1: 1357.2, z0: -96, z1: -84 },
    stand: { x: 1358.7, z: -90 }, //    where Jay stands to be served
    clerk: { x: 1354.8, z: -90, heading: Math.PI / 2 },
    board: { x: 1367.5, z: -66.5 }, //  the noticeboard on the south wall
    sign: { x: 1387.2, z: -110.5 }, //  the sign out on the apron
    drop: { x: 1470, z: 120, y: 950 }, // the ride up: over the runway
  };
  // The roof lifts: the lit lift door at the foot of each tower (`door`: on the wall, `n` the way it faces, out to the street or the plaza),
  // the ring in front of it where E calls the lift (`at`: blips and GPS lead here), where the lift lets him out (the roof's middle) and
  // which way he faces: the clear way off, run straight off and spread the wings (probed: no ledge within 30 m below the edge, nothing in
  // a 2.5:1 glide for 400 m, ten degrees either way; the 3.2:1 glide flies above that line). Not Northgate One's east side (Ardent Tower, 68 m across Grand Avenue) nor straight
  // east off Ardent (the Corkscrew, 36 m away).
  const LIFTS = [
    // The forecourt on the south side, west of the name stone and the palms (buildings.js buildVicehavenTower: podium x 21..81, z -174..-114).
    { id: 'vhtower', name: 'Vicehaven Tower', door: { x: 31, z: -114, nx: 0, nz: 1 }, roof: { x: 52, z: -144, yaw: -Math.PI / 2 } },
    // The lobby's east face, on Grand Avenue (skyline.js Coral Spire: an octagon round -51, -450, its east face at x -32.06).
    { id: 'northgate1', name: 'Northgate One', door: { x: -32.06, z: -450, nx: 1, nz: 0 }, roof: { x: -50, z: -450, yaw: -Math.PI / 2 } }, //  west, away from the towers
    // The lobby's west face, on Grand Avenue across from Northgate One (skyline.js The Wedge: x 36.5..87.5).
    { id: 'northgate2', name: 'Ardent Tower, Northgate', say: 'Ardent Tower', door: { x: 36.5, z: -448, nx: -1, nz: 0 }, roof: { x: 82, z: -449, yaw: 2.0 } }, // up by the high edge of its sloping glass roof (skyline.js The Wedge), east-north-east, out towards the water
  ];
  const LIFT_RING = 2.5; // the ring's centre out from the door, m
  const LIFT_SEE = 260; //   the doors are drawn this close, m
  const LIFT_BEAM = 45; //   the beam over the ring: its height, m (shown from LIFT_NEAR to LIFT_SEE)
  const LIFT_NEAR = 22;
  for (const L of LIFTS) L.at = { x: L.door.x + L.door.nx * LIFT_RING, z: L.door.z + L.door.nz * LIFT_RING };
  // The rocket pack: in its crate in the observatory, under the dome (districts/palomaheights.js OBS: 1250, -414).
  const JET = { x: 1246.6, z: -419.2, yaw: 0.6 };
  const PROX = { near: 6, speed: 40, pay: 30, cap: 300 }; // the proximity bonus: closer than `near` m at over `speed` m/s; $ a second

  // ------------------------------------------------------------ the shop's look
  /** A canvas for the signs and the noticeboard (one texture, one mesh: rows of it are the separate boards). */
  function signAtlas() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const g = c.getContext('2d');
    const font = "'Bahnschrift', 'Segoe UI', Arial, sans-serif";
    // Row 0 (0..256): the sign out front. Row 1 (256..512): the wall behind the counter.
    for (let row = 0; row < 2; row++) {
      const y0 = row * 256;
      const grd = g.createLinearGradient(0, y0, 1024, y0 + 256);
      grd.addColorStop(0, '#0f7480');
      grd.addColorStop(0.55, '#ff7a1f');
      grd.addColorStop(1, '#ffd23f');
      g.fillStyle = grd;
      g.fillRect(0, y0, 1024, 256);
      g.fillStyle = 'rgba(8, 12, 22, 0.78)';
      g.fillRect(20, y0 + 20, 984, 216);
      // A little canopy mark.
      g.fillStyle = '#ffd23f';
      g.beginPath();
      g.ellipse(120, y0 + 105, 70, 34, 0, Math.PI, 0);
      g.fill();
      g.strokeStyle = '#f2ece0';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(55, y0 + 108);
      g.lineTo(120, y0 + 190);
      g.lineTo(185, y0 + 108);
      g.moveTo(120, y0 + 72);
      g.lineTo(120, y0 + 190);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = '800 92px ' + font;
      g.textBaseline = 'middle';
      g.fillText('CLOUDBREAK', 230, y0 + 100);
      g.fillStyle = '#ffd9a8';
      g.font = '600 40px ' + font;
      g.fillText(row === 0 ? 'SKYDIVE CO.  ·  WINGSUITS  ·  BASE  ·  COURSES' : 'SKYDIVE CO.  ·  EST. 1988  ·  JUMP HAPPY', 232, y0 + 180);
    }
    // Row 2 left (0..512 x 512..1024): the noticeboard, cork and pinned notes.
    g.fillStyle = '#a27a4e';
    g.fillRect(0, 512, 512, 512);
    g.strokeStyle = '#5a3c22';
    g.lineWidth = 18;
    g.strokeRect(9, 521, 494, 494);
    const note = (x, y, w, h, bg, rot, lines, big) => {
      g.save();
      g.translate(x + w / 2, y + h / 2);
      g.rotate(rot);
      g.fillStyle = bg;
      g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle = '#d8262e';
      g.beginPath();
      g.arc(0, -h / 2 + 12, 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1b1d22';
      g.textBaseline = 'top';
      let yy = -h / 2 + 26;
      for (let i = 0; i < lines.length; i++) {
        g.font = (i === 0 ? '800 ' + (big || 26) : '500 19') + 'px ' + font;
        g.fillText(lines[i], -w / 2 + 12, yy);
        yy += i === 0 ? (big || 26) + 8 : 23;
      }
      g.restore();
    };
    note(34, 548, 260, 230, '#fff6c8', -0.04, ['LOST!', 'One rocket pack. Prototype.', 'Last seen: under my own', 'dome, Paloma Observatory.', 'DO NOT light it indoors.', '  — Dr Ida Ferrante'], 34);
    note(300, 560, 180, 150, '#dff3ff', 0.05, ['WINGSUITS', 'Spread: Q in freefall', 'W dive  ·  S flare', 'A / D roll to turn']);
    note(290, 728, 206, 168, '#ffe1d6', -0.03, ['ROOF LIFTS', 'Lit doors at the foot', 'of Vicehaven Tower,', 'Northgate One and', 'Ardent Tower. ' + money(PRICES.lift) + '.']);
    note(40, 800, 240, 180, '#e9ffe0', 0.03, ['COURSES', 'Six ring courses round', 'the city. Gold pays', 'and so does a ghost', 'of your best run.']);
    // Row 2 right: plain cream (the counter's front).
    g.fillStyle = '#f2ece0';
    g.fillRect(512, 512, 512, 512);
    g.fillStyle = '#0f7480';
    g.fillRect(512, 700, 512, 40);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  /**
   * The roof lifts' boards, shared by all three: the sign over the door, the lift doors, the blade sign standing out from the wall and the
   * canopy's light strip. Two canvases, the same layout: what it looks like by day and what glows at night (the emissive map).
   *   header  0..1024 x 0..224     doors  0..512 x 224..676     strip  0..512 x 700..760     blade  512..1024 x 224..1024
   */
  function liftAtlas() {
    const font = "'Bahnschrift', 'Segoe UI', Arial, sans-serif";
    const price = money(PRICES.lift);
    const make = (lit) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 1024;
      const g = c.getContext('2d');
      g.fillStyle = lit ? '#000000' : '#20242b';
      g.fillRect(0, 0, 1024, 1024);
      const sunset = (x0, y0, x1, y1) => {
        const grd = g.createLinearGradient(x0, y0, x1, y1);
        grd.addColorStop(0, '#13a3b3');
        grd.addColorStop(0.55, '#ff7a1f');
        grd.addColorStop(1, '#ffd23f');
        return grd;
      };
      // A tower with an arrow off its top (the map's roof-lift icon), w wide at (x, y).
      const icon = (x, y, w) => {
        const k = w / 100;
        g.fillStyle = lit ? '#9fb4c8' : '#c9d4e2';
        g.fillRect(x, y + 20 * k, 42 * k, 100 * k);
        g.fillStyle = lit ? '#000000' : '#2b3440';
        for (let r = 0; r < 6; r++) for (let q = 0; q < 2; q++) g.fillRect(x + (8 + q * 18) * k, y + (30 + r * 14) * k, 8 * k, 8 * k);
        g.fillStyle = '#ff7a1f';
        g.beginPath();
        g.moveTo(x + 44 * k, y + 22 * k);
        g.lineTo(x + 100 * k, y + 2 * k);
        g.lineTo(x + 92 * k, y + 30 * k);
        g.lineTo(x + 78 * k, y + 22 * k);
        g.lineTo(x + 70 * k, y + 70 * k);
        g.lineTo(x + 58 * k, y + 66 * k);
        g.lineTo(x + 66 * k, y + 16 * k);
        g.closePath();
        g.fill();
      };
      // The header over the door: ROOF LIFT, BASE JUMP and the price, in a sunset frame.
      g.fillStyle = sunset(0, 0, 1024, 224);
      g.fillRect(0, 0, 1024, 224);
      g.fillStyle = lit ? '#000000' : 'rgba(10, 14, 24, 0.94)';
      g.fillRect(14, 14, 996, 196);
      icon(40, 40, 120);
      g.textBaseline = 'middle';
      g.fillStyle = lit ? '#e8f4ff' : '#ffffff';
      g.font = '800 104px ' + font;
      g.fillText('ROOF LIFT', 210, 86);
      g.fillStyle = lit ? '#ffb347' : '#ffc56b';
      g.font = '700 46px ' + font;
      g.fillText('BASE JUMP  \u00b7  ' + price + '  \u00b7  CLOUDBREAK', 214, 168);
      // The lift doors: brushed steel, a lit surround, the call panel's arrow and an R for the roof over them.
      g.fillStyle = lit ? '#5fd8ff' : '#7fe0ff';
      g.fillRect(0, 224, 512, 452);
      g.fillStyle = lit ? '#000000' : '#15191f';
      g.fillRect(16, 240, 480, 436);
      const steel = g.createLinearGradient(0, 0, 512, 0);
      steel.addColorStop(0, '#8d949b');
      steel.addColorStop(0.3, '#c9ced3');
      steel.addColorStop(0.5, '#9aa1a8');
      steel.addColorStop(0.7, '#cdd2d7');
      steel.addColorStop(1, '#8a9198');
      if (!lit) {
        g.fillStyle = steel;
        g.fillRect(64, 330, 384, 346);
        g.fillStyle = '#4b5158';
        g.fillRect(254, 330, 4, 346); // the doors' seam
        g.fillStyle = 'rgba(255, 255, 255, 0.12)';
        for (let i = 0; i < 12; i++) g.fillRect(70 + i * 32, 330, 2, 346);
      } else {
        g.fillStyle = '#10232b'; // (a little light through the seam and round the doors)
        g.fillRect(56, 322, 400, 354);
        g.fillStyle = '#000000';
        g.fillRect(64, 330, 384, 346);
        g.fillStyle = '#2c6a80';
        g.fillRect(254, 330, 4, 346);
      }
      // Over the doors: the floor display (an up arrow and R).
      g.fillStyle = lit ? '#000000' : '#0b0d10';
      g.fillRect(176, 256, 160, 58);
      g.fillStyle = '#ff9a2f';
      g.beginPath();
      g.moveTo(206, 300);
      g.lineTo(226, 268);
      g.lineTo(246, 300);
      g.closePath();
      g.fill();
      g.font = '800 46px ' + font;
      g.fillText('R', 272, 287);
      // The canopy's light strip.
      g.fillStyle = lit ? '#fff2d8' : '#f6f1e6';
      g.fillRect(0, 700, 512, 60);
      // The blade sign: ROOF / LIFT stacked, the icon, BASE JUMP and the price.
      g.fillStyle = sunset(512, 224, 1024, 1024);
      g.fillRect(512, 224, 512, 800);
      g.fillStyle = lit ? '#000000' : 'rgba(10, 14, 24, 0.94)';
      g.fillRect(530, 242, 476, 764);
      g.textAlign = 'center';
      g.fillStyle = lit ? '#e8f4ff' : '#ffffff';
      g.font = '800 150px ' + font;
      g.fillText('ROOF', 768, 340);
      g.fillText('LIFT', 768, 484);
      icon(698, 560, 140);
      g.fillStyle = lit ? '#ffb347' : '#ffc56b';
      g.font = '800 64px ' + font;
      g.fillText('BASE JUMP', 768, 772);
      g.fillStyle = lit ? '#e8f4ff' : '#ffffff';
      g.font = '800 96px ' + font;
      g.fillText(price, 768, 878);
      g.fillStyle = lit ? '#5fc9d6' : '#7fd6e0';
      g.font = '600 36px ' + font;
      g.fillText('CLOUDBREAK', 768, 960);
      g.textAlign = 'left';
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    };
    return { map: make(false), glow: make(true) };
  }

  /** A textured upright quad (u0 v0 u1 v1 in atlas fractions, v from the top) facing (nx, nz). */
  function quad(pos, uv, idx, cx, cy, cz, w, h, nx, nz, u0, v0, u1, v1) {
    const rx = nz;
    const rz = -nx;
    const b = pos.length / 3;
    const hw = w / 2;
    pos.push(cx - rx * hw, cy, cz - rz * hw, cx + rx * hw, cy, cz + rz * hw, cx + rx * hw, cy + h, cz + rz * hw, cx - rx * hw, cy + h, cz - rz * hw);
    uv.push(u0, 1 - v1, u1, 1 - v1, u1, 1 - v0, u0, 1 - v0);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }

  // ------------------------------------------------------------ the clerk
  /** Kit stays behind the counter and keeps an eye on Jay while he is near. */
  class ClerkBrain {
    constructor(sys) {
      this.sys = sys;
    }
    update(a, dt) {
      if (a.dead) return;
      const c = SHOP.clerk;
      a.moveSpeed = 0;
      const dx = c.x - a.pos.x;
      const dz = c.z - a.pos.z;
      if (Math.hypot(dx, dz) > 0.4) {
        a.heading = VH.math.dampAngle(a.heading, Math.atan2(dx, dz), 8, dt);
        a.moveSpeed = 1.1;
        return;
      }
      const p = this.sys.game.player;
      const near = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) < 10;
      a.heading = VH.math.dampAngle(a.heading, near ? Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) : c.heading, 5, dt);
    }
  }

  // ------------------------------------------------------------ the sound
  /** The wingsuit's whoosh past things and the jetpack's roar, made when the game's audio is up. */
  class SkyAudio {
    constructor(game) {
      this.game = game;
      this.ready = false;
    }
    _make() {
      const A = this.game.audio;
      if (!A || !A.ready || !A.white) return false;
      this.whoosh = A._loop(A.white, 'bandpass', 1400, 1.4);
      this.jetLow = A._loop(A.brown, 'lowpass', 260, 0.9);
      this.jetHiss = A._loop(A.white, 'bandpass', 2600, 0.8);
      // (The jetpack is an effect, not ambience: its roar goes on the effects bus.)
      for (const n of [this.jetLow, this.jetHiss]) {
        n.gain.disconnect();
        n.gain.connect(A.sfx);
      }
      this.ready = true;
      return true;
    }
    update(dt, p, jetK) {
      if (!this.ready && !this._make()) return;
      const A = this.game.audio;
      const t = A.ctx.currentTime;
      const sa = p.skyAudio;
      const prox = sa ? sa.prox || 0 : 0;
      const wing = sa ? sa.wing || 0 : 0;
      const sp = p.skyView ? p.skyView.speedK : 0;
      // Silent and already faded out: nothing to schedule (no automation event every frame on foot).
      const quiet = prox * wing < 0.001 && jetK === 0;
      if (quiet && this._quiet) return;
      this._quiet = quiet;
      this.whoosh.gain.gain.setTargetAtTime(Math.pow(prox, 1.4) * 0.55 * wing, t, 0.06);
      this.whoosh.filter.frequency.setTargetAtTime(700 + prox * 2200 + sp * 700, t, 0.08);
      this.jetLow.gain.gain.setTargetAtTime(jetK * 0.6, t, 0.08);
      this.jetLow.filter.frequency.setTargetAtTime(160 + jetK * 260, t, 0.1);
      this.jetHiss.gain.gain.setTargetAtTime(jetK * jetK * 0.16, t, 0.08);
      this.jetHiss.filter.frequency.setTargetAtTime(1800 + jetK * 1600, t, 0.1);
    }
    quiet() {
      if (!this.ready) return;
      const t = this.game.audio.ctx.currentTime;
      for (const n of [this.whoosh, this.jetLow, this.jetHiss]) n.gain.gain.setTargetAtTime(0, t, 0.05);
    }
    /** The jetpack lighting: a deep whump and a crackle. */
    ignite() {
      const A = this.game.audio;
      if (!A || !A.ready) return;
      A._tone({ freq: 90, freqEnd: 38, wave: 'sawtooth', peak: 0.28, attack: 0.01, decay: 0.45, lowpass: 420 });
      A._tone({ freq: 1800, freqEnd: 600, wave: 'square', peak: 0.035, attack: 0.004, decay: 0.12, lowpass: 3000 });
    }
    cutout() {
      const A = this.game.audio;
      if (!A || !A.ready) return;
      A._tone({ freq: 140, freqEnd: 60, wave: 'triangle', peak: 0.12, attack: 0.005, decay: 0.25, lowpass: 600 });
    }
  }

  // ================================================================ the system
  class SkySports {
    constructor(game) {
      this.game = game;
      this.saveKey = 'sky';
      this.ok = !!(game.world && game.world.palomaField && game.scene);
      this._state();
      this.audio = new SkyAudio(game);
      this.open = false;
      this.sel = 0;
      this.rows = [];
      this._stick = { x: 0, y: 0 };
      this._prox = 0;
      this._proxPay = 0;
      this._crimeT = 0;
      this._flight = null;
      this._liftAt = -99;
      this._toldNone = false;
      this._markerT = 0;
      if (!this.ok) return;
      this._buildShop();
      this._buildJetCrate();
      this._buildLifts();
      const I = game.interaction;
      I.register({ id: 'sky_counter', kind: 'skyCounter', x: SHOP.stand.x, y: KERB + 1, z: SHOP.stand.z, radius: 1.9, label: 'Talk to ' + BRAND });
      this.counterItem = I.items[I.items.length - 1];
      I.register({ id: 'sky_board', kind: 'skyBoard', x: SHOP.board.x, y: KERB + 1, z: SHOP.board.z - 1.3, radius: 1.8, label: 'Read the noticeboard' });
      this.liftItems = [];
      for (const L of LIFTS) {
        // In the ring in front of the door or up against the doors, whichever way he faces (omni: walked up to the doors, the ring's
        // middle is behind him), and offered on a job, short or online: the press says why not (wanted, it goes up all the same).
        I.register({ id: 'sky_lift_' + L.id, kind: 'skyLift', lift: L.id, x: L.at.x, y: game.physics.groundHeight(L.at.x, L.at.z, 3) + 1, z: L.at.z, radius: 3.2, omni: true, label: this._liftLabel(L, false) });
        this.liftItems.push(I.items[I.items.length - 1]);
      }
      I.register({ id: 'sky_jetpack', kind: 'skyJet', x: JET.x, y: KERB + 1, z: JET.z, radius: 2.3, label: 'Take the rocket pack' });
      this.jetItem = I.items[I.items.length - 1];
      I.on('skyCounter', () => {
        this._openCard();
        return 0.4;
      });
      I.on('skyBoard', () => {
        this._readBoard();
        return 1;
      });
      I.on('skyLift', (item) => {
        this._ride(LIFTS.find((l) => l.id === item.lift));
        return 1.5;
      });
      I.on('skyJet', () => {
        this._takeJet();
        return 1;
      });
      this._buildCard();
      this._bind();
      // The courses' ghost in its wings, made now and drawn once while loading (no shader built mid-run).
      const C = game.challenges;
      if (C && C.root && VH.Wingsuit) {
        C._ghostSky = new VH.Skydive.SkyVisual();
        C._ghostWings = new VH.Wingsuit.Membrane(C.root, { ghost: true });
        C._ghostWings.warm();
      }
    }

    _state() {
      this.owned = false; //   the wingsuit
      this.jetFound = false;
      this.readNote = false;
      this.flights = 0; //     wingsuit flights
      this.longest = 0; //     the longest flight, m
      this.top = 0; //         the fastest, km/h
      this.proxBest = 0; //    the longest proximity run, s
      this.proxCash = 0;
      this.base = {}; //       roof lifts jumped off
      this.spent = 0;
    }

    // ------------------------------------------------------------ building it
    _buildShop() {
      const g = this.game;
      const ph = g.physics;
      const F = VH.COLLIDE;
      const gb = new VH.GeometryBuilder();
      const C = SHOP.counter;
      const wood = VH.col(0x8a5a3a);
      const cream = VH.col(0xf2ece0);
      const teal = VH.col(0x0f7480);
      const orange = VH.col(0xff7a1f);
      const dark = VH.col(0x2b2f36);
      const steel = VH.col(0x8f969c);
      const solid = (x0, y0, z0, x1, y1, z1, col, tag, flags) => {
        gb.box(x0, y0, z0, x1, y1, z1, col, { bottom: false });
        ph.addBox(x0, 0, z0, x1, y1, z1, tag || 'crate', flags === undefined ? F.ALL : flags);
      };
      // The counter: cream front, a teal band, a wooden top; a till and a rack of helmets on it.
      solid(C.x0, KERB, C.z0, C.x1, KERB + 1.0, C.z1, cream, 'wall');
      gb.box(C.x1, KERB + 0.55, C.z0, C.x1 + 0.02, KERB + 0.7, C.z1, teal);
      gb.box(C.x0 - 0.1, KERB + 1.0, C.z0 - 0.1, C.x1 + 0.15, KERB + 1.06, C.z1 + 0.1, wood);
      gb.box(C.x0 + 0.2, KERB + 1.06, C.z0 + 2, C.x0 + 0.8, KERB + 1.3, C.z0 + 2.6, dark); // the till
      for (let i = 0; i < 4; i++) {
        const z = C.z1 - 1.2 - i * 0.55;
        gb.cylinder(C.x0 + 0.6, KERB + 1.06, z, 0.16, 0.13, 0.2, 10, i % 2 ? orange : VH.col(0xffd23f), true);
      }
      // The back wall's shelves of packed rigs.
      for (let k = 0; k < 3; k++) {
        const y = KERB + 0.4 + k * 0.7;
        gb.box(H2.x0 + 0.5, y, -97, H2.x0 + 1.1, y + 0.05, -83, steel);
        for (let i = 0; i < 9; i++) {
          const z = -96.4 + i * 1.5;
          gb.box(H2.x0 + 0.6, y + 0.05, z, H2.x0 + 1.05, y + 0.45, z + 0.9, [teal, orange, dark][(i + k) % 3]);
        }
      }
      ph.addBox(H2.x0 + 0.5, 0, -97, H2.x0 + 1.1, KERB + 2.0, -83, 'crate', F.ALL);
      // Three wingsuits spread on stands along the north wall (the suits Kit sells).
      const suit = (x, z, c1, c2) => {
        gb.box(x - 0.05, KERB, z - 0.05, x + 0.05, KERB + 1.9, z + 0.05, steel);
        gb.box(x - 0.4, KERB, z - 0.4, x + 0.4, KERB + 0.05, z + 0.4, dark);
        ph.addBox(x - 0.4, 0, z - 0.4, x + 0.4, KERB + 1.9, z + 0.4, 'pole', F.SOLID | F.SHOTS);
        ph.addBox(x - 0.97, 0, z - 0.1, x + 0.97, KERB + 1.45, z + 0.1, 'pole', F.SOLID | F.SHOTS); // (the wings out to the sides)
        // A body and the wings stretched out from it, facing into the hangar (+z).
        const y = KERB + 1.25;
        gb.box(x - 0.17, y - 0.45, z - 0.08, x + 0.17, y + 0.25, z + 0.08, c2);
        gb.box(x - 0.1, y + 0.25, z - 0.06, x + 0.1, y + 0.45, z + 0.06, dark); // the helmet
        gb.polygon([[x - 0.17, y + 0.2, z + 0.02], [x - 0.95, y + 0.12, z + 0.02], [x - 0.17, y - 0.55, z + 0.02]], c1);
        gb.polygon([[x + 0.17, y + 0.2, z + 0.02], [x + 0.17, y - 0.55, z + 0.02], [x + 0.95, y + 0.12, z + 0.02]], c1);
        gb.polygon([[x - 0.14, y - 0.45, z + 0.02], [x, y - 1.05, z + 0.02], [x + 0.14, y - 0.45, z + 0.02]], c2);
        gb.polygon([[x - 0.95, y + 0.12, z - 0.02], [x - 0.17, y + 0.2, z - 0.02], [x - 0.17, y - 0.55, z - 0.02]], c1);
        gb.polygon([[x + 0.95, y + 0.12, z - 0.02], [x + 0.17, y - 0.55, z - 0.02], [x + 0.17, y + 0.2, z - 0.02]], c1);
      };
      suit(1346, -102.6, orange, teal);
      suit(1351, -102.6, VH.col(0xffd23f), dark);
      suit(1356, -102.6, teal, orange);
      // Packing mats on the floor, a rig laid out on one; crates of kit by the door.
      gb.box(1344, KERB + 0.012, -77, 1352, KERB + 0.04, -71, VH.col(0x2f5fa8));
      gb.box(1354, KERB + 0.012, -77, 1362, KERB + 0.04, -71, VH.col(0x2f5fa8));
      gb.box(1346, KERB + 0.04, -75, 1350, KERB + 0.1, -73, orange);
      for (const [x, z, h] of [[1376, -101, 1.0], [1377.2, -101, 0.8], [1376.6, -99.7, 0.7], [1342, -69, 1.0]]) solid(x - 0.55, KERB, z - 0.55, x + 0.55, KERB + h, z + 0.55, VH.col(0x9a7a52));
      // The noticeboard frame on the south wall (its cork is on the atlas), and a bench under it.
      solid(1365.6, KERB, -67.4, 1369.4, KERB + 0.45, -66.6, wood, 'bench', F.SOLID | F.SHOTS);
      // A canopy hung up under the roof: nine cells in the sunset colours, an arc across the hangar.
      const cells = [0x0f7480, 0xf2ece0, 0xff5a5f, 0xff9a1f, 0xffd23f, 0xff9a1f, 0xff5a5f, 0xf2ece0, 0x0f7480];
      for (let i = 0; i < 9; i++) {
        const a0 = ((i - 4.5) / 9) * 1.2;
        const a1 = ((i - 3.5) / 9) * 1.2;
        const R = 10;
        const z0 = -85 + Math.sin(a0) * R;
        const z1 = -85 + Math.sin(a1) * R;
        const y0 = KERB + 6.0 + Math.cos(a0) * 2.2;
        const y1 = KERB + 6.0 + Math.cos(a1) * 2.2;
        const col = VH.col(cells[i]);
        gb.quad([1352, y0, z0], [1352, y1, z1], [1358, y1, z1], [1358, y0, z0], [0, -1, 0], col);
        gb.quad([1352, y0 + 0.02, z0], [1358, y0 + 0.02, z0], [1358, y1 + 0.02, z1], [1352, y1 + 0.02, z1], [0, 1, 0], col);
      }
      // The sign out on the apron: two posts.
      const S = SHOP.sign;
      for (const dz of [-3.1, 3.1]) solid(S.x - 0.09, KERB, S.z + dz - 0.09, S.x + 0.09, KERB + 4.4, S.z + dz + 0.09, steel, 'pole', F.SOLID | F.SHOTS);
      gb.box(S.x - 0.06, KERB + 2.0, S.z - 3.4, S.x - 0.02, KERB + 4.4, S.z + 3.4, dark);
      this.shop = new THREE.Mesh(gb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
      this.shop.name = 'cloudbreak';
      this.shop.receiveShadow = true;
      this.shop.matrixAutoUpdate = false;
      g.scene.add(this.shop);
      // The boards: the sign out front (both faces), the wall behind the counter, the noticeboard, the counter's front.
      const pos = [];
      const uv = [];
      const idx = [];
      quad(pos, uv, idx, S.x + 0.005, KERB + 2.05, S.z, 6.6, 1.65, 1, 0, 0, 0, 1, 0.25);
      quad(pos, uv, idx, S.x - 0.085, KERB + 2.05, S.z, 6.6, 1.65, -1, 0, 0, 0, 1, 0.25);
      quad(pos, uv, idx, H2.x0 + 0.52, KERB + 2.9, -90, 9, 2.25, 1, 0, 0, 0.25, 1, 0.5);
      quad(pos, uv, idx, SHOP.board.x, KERB + 0.9, SHOP.board.z - 0.02, 3.6, 1.8, 0, -1, 0, 0.5, 0.5, 1);
      quad(pos, uv, idx, C.x1 + 0.03, KERB + 0.02, (C.z0 + C.z1) / 2, C.z1 - C.z0, 0.96, 1, 0, 0.5, 0.6, 1, 0.85);
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      bg.setIndex(idx);
      bg.computeVertexNormals();
      const tex = signAtlas();
      this.boards = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0x555555, roughness: 0.7 }));
      this.boards.name = 'cloudbreak signs';
      this.boards.matrixAutoUpdate = false;
      g.scene.add(this.boards);
      this._shopShown = true;
    }

    /** The crate in the observatory, with the rocket pack on show on top of it. */
    _buildJetCrate() {
      const g = this.game;
      const gb = new VH.GeometryBuilder();
      const x = JET.x;
      const z = JET.z;
      gb.box(x - 0.6, KERB, z - 0.45, x + 0.6, KERB + 0.8, z + 0.45, VH.col(0x6b4e33));
      gb.box(x - 0.62, KERB + 0.35, z - 0.47, x + 0.62, KERB + 0.42, z + 0.47, VH.col(0x2b2f36));
      g.physics.addBox(x - 0.6, 0, z - 0.45, x + 0.6, KERB + 0.8, z + 0.45, 'crate', VH.COLLIDE.ALL);
      // "PROPERTY OF DR I. FERRANTE · DO NOT TOUCH" on a card tied to it (a pale panel).
      gb.box(x + 0.61, KERB + 0.45, z - 0.25, x + 0.63, KERB + 0.7, z + 0.25, VH.col(0xfff6c8));
      this.crate = new THREE.Mesh(gb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
      this.crate.name = 'rocket pack crate';
      this.crate.matrixAutoUpdate = false;
      g.scene.add(this.crate);
      // The pack itself, standing on the crate (jetpack.js builds the same one Jay wears).
      const holder = new THREE.Group();
      holder.position.set(x, KERB + 0.8 - 0.05, z + 0.2);
      holder.rotation.y = JET.yaw + Math.PI;
      g.scene.add(holder);
      this.jetShow = VH.Jetpack ? new VH.Jetpack.Rig({ joints: { spine: holder } }) : null;
      if (this.jetShow) this.jetShow.mesh.visible = true;
      this.jetHolder = holder;
    }

    /**
     * The roof lifts' doors: at each tower a lit lift door set against the lobby wall (a steel portal, a lit header, a canopy with a light
     * strip under it, a blade sign standing out from the wall that reads from along the street) and a glowing ring on the paving in front
     * with an arrow to the door, and a beam up from the ring. One shape for all three, made once in the door's own frame (x along the wall,
     * +z out of it) and placed three times: four draw calls a lift (the steel, the boards, the ring, the beam), hidden beyond LIFT_SEE.
     */
    _buildLifts() {
      const g = this.game;
      const ph = g.physics;
      const F = VH.COLLIDE;
      const K = KERB;
      const gb = new VH.GeometryBuilder();
      const steel = VH.col(0x8f969c);
      const dark = VH.col(0x1b1f26);
      const frame = VH.col(0x2b2f36);
      const teal = VH.col(0x0f7480);
      const cream = VH.col(0xe8e4dc);
      // [x0, y0, z0, x1, y1, z1] in the door's frame; the solid ones go to physics too.
      const solids = [];
      const solid = (x0, y0, z0, x1, y1, z1, col) => {
        gb.box(x0, y0, z0, x1, y1, z1, col);
        solids.push([x0, y0, z0, x1, y1, z1]);
      };
      solid(-1.9, K, 0, 1.9, K + 3.0, 0.25, frame); //         the portal round the doors
      solid(-2.3, K, 0, -1.8, K + 3.0, 0.6, steel); //          its pillars
      solid(1.8, K, 0, 2.3, K + 3.0, 0.6, steel);
      gb.box(-2.31, K + 0.9, 0.6, -1.79, K + 1.05, 0.61, teal); // (a teal band round them at hand height)
      gb.box(1.79, K + 0.9, 0.6, 2.31, K + 1.05, 0.61, teal);
      solid(-2.4, K + 3.0, 0, 2.4, K + 4.1, 0.62, dark); //     the header (its sign is on the boards)
      solid(-2.6, K + 4.1, 0, 2.6, K + 4.28, 1.9, cream); //    the canopy
      gb.box(-2.6, K + 4.06, 1.84, 2.6, K + 4.1, 1.9, teal); //  its teal edge
      gb.box(-0.6, K, 0.25, 0.6, K + 0.02, 1.0, VH.col(0x3a3f47)); // a threshold plate
      // The blade sign on its bracket, out from the wall on the right of the door (over head height: walked under).
      solid(2.86, K + 4.42, 0.05, 3.04, K + 7.62, 2.25, frame);
      gb.box(2.9, K + 4.28, 0, 3.0, K + 4.42, 1.2, steel);
      this.liftBodyGeo = gb.build();
      // The boards: the header's face, the doors, the strip under the canopy, the blade sign's two faces.
      const pos = [];
      const uv = [];
      const idx = [];
      quad(pos, uv, idx, 0, K + 3.05, 0.63, 4.6, 1.0, 0, 1, 0, 0, 1, 224 / 1024);
      quad(pos, uv, idx, 0, K, 0.26, 3.6, 3.0, 0, 1, 0, 224 / 1024, 0.5, 676 / 1024);
      quad(pos, uv, idx, 3.045, K + 4.52, 1.15, 2.0, 3.0, 1, 0, 0.5, 224 / 1024, 1, 1);
      quad(pos, uv, idx, 2.855, K + 4.52, 1.15, 2.0, 3.0, -1, 0, 0.5, 224 / 1024, 1, 1);
      // (the strip faces down under the canopy)
      const b = pos.length / 3;
      const sy = K + 4.095;
      pos.push(-2.3, sy, 0.7, 2.3, sy, 0.7, 2.3, sy, 1.7, -2.3, sy, 1.7);
      uv.push(0, 1 - 760 / 1024, 0.5, 1 - 760 / 1024, 0.5, 1 - 700 / 1024, 0, 1 - 700 / 1024);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      bg.setIndex(idx);
      bg.computeVertexNormals();
      this.liftBoardGeo = bg;
      // The ring on the paving: a glowing band, a faint disc inside it and an arrow pointing at the door (-z), in the ring's own frame.
      const rp = [];
      const rc = [];
      const ri = [];
      const tri = (a, c, d, col) => {
        const o = rp.length / 3;
        rp.push(...a, ...c, ...d);
        for (let i = 0; i < 3; i++) rc.push(col[0], col[1], col[2]);
        ri.push(o, o + 1, o + 2);
      };
      const ring = [0.35, 1.9, 2.8];
      const disc = [0.03, 0.16, 0.24];
      const N = 48;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2;
        const a1 = ((i + 1) / N) * Math.PI * 2;
        const p = (r, a) => [Math.cos(a) * r, 0, Math.sin(a) * r];
        tri(p(1.62, a0), p(1.62, a1), p(1.9, a1), ring);
        tri(p(1.62, a0), p(1.9, a1), p(1.9, a0), ring);
        tri([0, 0, 0], p(1.6, a1), p(1.6, a0), disc);
      }
      const orange = [2.8, 1.15, 0.3];
      const chev = (z) => {
        // A chevron pointing -z: two bars meeting at the tip.
        const w = 0.75;
        const t = 0.22;
        tri([0, 0.004, z - 0.45], [w, 0.004, z + 0.1], [w, 0.004, z + 0.1 + t * 1.6], orange);
        tri([0, 0.004, z - 0.45], [w, 0.004, z + 0.1 + t * 1.6], [0, 0.004, z - 0.45 + t * 1.6], orange);
        tri([0, 0.004, z - 0.45], [-w, 0.004, z + 0.1 + t * 1.6], [-w, 0.004, z + 0.1], orange);
        tri([0, 0.004, z - 0.45], [0, 0.004, z - 0.45 + t * 1.6], [-w, 0.004, z + 0.1 + t * 1.6], orange);
      };
      chev(-0.45);
      chev(0.45);
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
      rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
      rg.setIndex(ri);
      // An orange beam up from the ring, for finding the door from down the street, fading out as it rises (laid over, not added on: it
      // stays orange against a lit tower at night). Hidden close to, where the door reads by itself.
      const bm = new THREE.CylinderGeometry(0.55, 0.55, LIFT_BEAM, 12, 10, true);
      bm.translate(0, LIFT_BEAM / 2, 0);
      const bp = bm.attributes.position;
      const bc = [];
      for (let i = 0; i < bp.count; i++) {
        bc.push(1.0, 0.45, 0.08, Math.pow(1 - bp.getY(i) / LIFT_BEAM, 1.3) * 0.6);
      }
      bm.setAttribute('color', new THREE.Float32BufferAttribute(bc, 4));
      bm.deleteAttribute('normal');
      bm.deleteAttribute('uv');
      const tex = liftAtlas();
      const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
      const boardMat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.glow, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.5 });
      const ringMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      this.lifts = [];
      for (const L of LIFTS) {
        const D = L.door;
        const yaw = Math.atan2(D.nx, D.nz); // (the door's +z out of the wall)
        const y = ph.groundHeight(L.at.x, L.at.z, 3) - K;
        const place = (geo, mat, x, z, name) => {
          const m = new THREE.Mesh(geo, mat);
          m.position.set(x, y, z);
          m.rotation.y = yaw;
          m.name = name;
          m.matrixAutoUpdate = false;
          m.updateMatrix();
          m.visible = false;
          g.scene.add(m);
          return m;
        };
        const body = place(this.liftBodyGeo, bodyMat, D.x, D.z, 'roof lift ' + L.id);
        body.receiveShadow = true;
        const boards = place(this.liftBoardGeo, boardMat, D.x, D.z, 'roof lift signs ' + L.id);
        const ringM = place(rg, ringMat, L.at.x, L.at.z, 'roof lift ring ' + L.id);
        ringM.position.y = y + K + 0.03;
        ringM.updateMatrix();
        const beam = place(bm, beamMat, L.at.x, L.at.z, 'roof lift beam ' + L.id);
        beam.position.y = y + K + 0.05;
        beam.updateMatrix();
        // Colliders: the door's frame turned a quarter at a time, so each stays a box on the axes.
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        for (const [x0, y0, z0, x1, y1, z1] of solids) {
          const xs = [];
          const zs = [];
          for (const [lx, lz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
            xs.push(D.x + lx * c + lz * s);
            zs.push(D.z - lx * s + lz * c);
          }
          ph.addBox(Math.min(...xs), y0 < K + 0.01 ? 0 : y + y0, Math.min(...zs), Math.max(...xs), y + y1, Math.max(...zs), y0 < K + 0.01 ? 'wall' : 'sign', F.ALL);
        }
        this.lifts.push({ L, body, boards, ring: ringM, beam, shown: false });
      }
      // Their shaders built now, beside the city's (the precompile passes over hidden meshes), not as the first door comes into view.
      const R = g.renderer && g.renderer.renderer;
      const D0 = this.lifts[0];
      const ms = [D0.body, D0.boards, D0.ring, D0.beam];
      try {
        if (R && R.compile) {
          const post = g.renderer.post;
          const prev = R.getRenderTarget();
          R.setRenderTarget(post && post.enabled && post.sceneRT ? post.sceneRT : null);
          for (const m of ms) {
            m.visible = true;
            R.compile(m, g.renderer.camera, g.scene);
            m.visible = false;
          }
          R.setRenderTarget(prev);
        }
      } catch (err) {
        for (const m of ms) m.visible = false; // (built on first sight then)
      }
    }

    // ------------------------------------------------------------ events
    _bind() {
      const g = this.game;
      VH.events.on('wingsuit:none', () => {
        if (this._toldNone) return;
        this._toldNone = true;
        g.hud.notify({ title: 'No wingsuit', text: 'Cloudbreak Skydive Co. at Paloma Field sells them (' + money(PRICES.wingsuit) + ').', icon: '🪂' });
      });
      VH.events.on('wingsuit:spread', () => {
        if (this._online()) return;
        const p = g.player;
        // Folded and spread again in the same freefall: the same flight goes on (one flight, its whole length).
        if (this._flight && this._flight.chute === p.parachute) return;
        this._flight = { chute: p.parachute, x: p.pos.x, z: p.pos.z, d: 0, t: 0 };
        if (g.audio.whoosh) g.audio.whoosh();
        if (!this.flights) {
          if (g.rep) g.rep.add(60, 'wingsuit');
          this._ach('wingsuit');
        }
        this.flights++;
        if (g.time - this._liftAt < 40) this._ach('wing_base');
      });
      VH.events.on('wingsuit:crash', () => this._endFlight());
      // Cuffed, the pack comes off (main.js arrested); into the sea, it drowns out.
      VH.events.on('player:arrested', () => this.stowJet());
      VH.events.on('player:splash', () => {
        if (!g.player.jet) return;
        this.stowJet();
        g.hud.showToast('The rocket pack splutters out in the sea. Light it again on dry land.');
      });
      VH.events.on('player:unstuck', () => this.stowJet()); // (swum back to shore, or put back on the street)
      // Into the water some other way than a splash (walked off a slipway, Willow Lake: swim.js): it drowns out too.
      VH.events.on('player:swim', (e) => {
        if (!e.on || !g.player.jet) return;
        this.stowJet();
        g.hud.showToast('The rocket pack splutters out in the water. Light it again on dry land.');
      });
      VH.events.on('player:chute', (e) => {
        if (e.phase === 'open' || e.phase === 'land') this._endFlight();
      });
      VH.events.on('player:skydive', (e) => {
        // Off a roof the lift took him up: a BASE jump.
        if (!e.bail && g.time - this._liftAt < 40 && this._lastLift) {
          this.base[this._lastLift] = 1;
          if (g.rep) g.rep.add(40, 'base');
          this._ach('wing_base');
          if (g.police && g.police.level > 0) {
            // ...with the police after him.
            if (g.rep) g.rep.add(60, 'base');
            this._ach('base_wanted');
          }
          this._lastLift = null;
        }
      });
      VH.events.on('police:level', (e) => {
        const p = g.player;
        if (e.level > (e.was || 0) && p.jet && p.jet.lit && p.state === 'air') this._ach('jet_wanted');
      });
      VH.events.on('challenge:finish', (e) => {
        if (!/^wing_/.test(e.id || '')) return;
        this.autoOpen('Course done: the auto-opener puts your canopy out');
        const C = g.challenges;
        const ids = VH.Data.skyCourses.map((c) => c.id);
        if (ids.every((id) => C.records[id] && C.records[id].best !== undefined)) this._ach('wing_all');
        if (ids.every((id) => C.records[id] && C.records[id].medal === 'gold')) this._ach('wing_gold');
      });
    }

    _ach(id) {
      const a = this.game.achievements;
      if (a && a.unlock) a.unlock(id);
    }

    _online() {
      return !!(this.game.mp && this.game.mp.active);
    }

    /** The prompt at a lift's door (online the door is there but the lift is the story game's: the prompt says so, E explains). */
    _liftLabel(L, online) {
      return online ? 'Roof lift: ' + L.name + ' (in the story game)' : 'Roof lift: BASE jump off ' + L.name + ' (' + money(PRICES.lift) + ')';
    }

    /** Low over the last ring (flown through, or past: challenges.js _miss): Cloudbreak's auto-opener puts the canopy out (high up, he flies on). */
    autoOpen(text) {
      const g = this.game;
      const p = g.player;
      const c = p.parachute;
      if (!(c && c.wing && c.wing.on && !c.open && p.skyAgl < 70)) return;
      p._openChute(true);
      g.hud.showToast(text);
    }

    /** On a job that a ride up (or a course) would teleport him out of: any job core.js jayBusy knows (a mission, a challenge, the heist, a rampage, a race, a fare, a shift, a joined encounter...), or being cuffed. */
    busy() {
      const g = this.game;
      return !!(g._arresting || VH.util.jayBusy(g));
    }

    // ------------------------------------------------------------ the shop's card
    _buildCard() {
      const el = (tag, cls, text) => VH.util.el(tag, cls, text);
      const card = el('div', 'gun-card sky-card');
      const head = el('div', 'gun-head');
      head.append(el('b', '', 'CLOUDBREAK'), el('span', 'gun-cash'));
      this.cashEl = head.querySelector('.gun-cash');
      this.listEl = el('div', 'gun-list');
      this.infoEl = el('div', 'gun-info');
      this.keysEl = el('div', 'gun-keys');
      card.append(head, this.listEl, this.infoEl, this.keysEl);
      this.game.hud.root.appendChild(card);
      this.cardEl = card;
    }

    _rowsNow() {
      const g = this.game;
      const p = g.player;
      const rows = [];
      rows.push({ id: 'wingsuit', group: 'Kit', name: 'Wingsuit', price: this.owned ? 0 : PRICES.wingsuit, act: this.owned ? 'Owned' : 'Buy', dim: this.owned,
        info: 'Spread it in any freefall (' + g.input.labelFor('wingsuit') + '): a glide of about 3.2 to 1 at 180 km/h. W dives, S flares (hold it on for a flatter, slower glide), A and D roll you into a turn. Comes with a parachute rig that Cloudbreak keeps packed for you.' });
      rows.push({ id: 'rig', group: 'Kit', name: 'Parachute rig', price: p.chutePack ? 0 : PRICES.rig, act: p.chutePack ? 'Wearing one' : 'Strap on', dim: !!p.chutePack,
        info: 'A sport rig on your back: fall far enough off anything and it is a skydive. Space opens it.' });
      rows.push({ id: 'drop', group: 'Jump', name: 'Ride up: skydive over the field', price: PRICES.drop, act: 'Go up',
        info: 'The club Skylark takes you up to 950 metres over the runway and you go out of the door.' });
      const C = g.challenges;
      for (const c of VH.Data.skyCourses || []) {
        const rec = C && C.records ? C.records[c.id] : null;
        const best = rec && rec.best !== undefined ? VH.ChallengeSystem.formatTime(rec.best) + (rec.medal ? ' · ' + rec.medal.toUpperCase() : '') : 'Not flown';
        rows.push({ id: 'course:' + c.id, group: 'Wingsuit courses', name: c.name, note: best, price: 0, act: this.owned ? 'Fly it' : 'Needs a wingsuit', dim: !this.owned,
          info: c.blurb + ' Gold ' + VH.ChallengeSystem.formatTime(c.medals.gold) + ', silver ' + VH.ChallengeSystem.formatTime(c.medals.silver) + ', bronze ' + VH.ChallengeSystem.formatTime(c.medals.bronze) + '.' });
      }
      this.rows = rows;
      this.sel = clamp(this.sel, 0, rows.length - 1);
    }

    _openCard() {
      const g = this.game;
      if (this.open) return;
      if (g.police && g.police.level > 0) {
        g.hud.showToast("Kit won't sell you anything with the police after you.");
        return;
      }
      this.open = true;
      g.player.frozen = true;
      g.player.keepPresses = true;
      g.interaction.enabled = false;
      const inp = g.input;
      for (const k of ['interact', 'moveForward', 'moveBack', 'moveLeft', 'moveRight', 'jump', 'crouch']) inp.discard(k);
      inp.takeWheel();
      this._rowsNow();
      this.cardEl.classList.add('visible');
      document.body.classList.add('shop-open');
      this._refresh();
      if (!this._greeted) {
        this._greeted = true;
        g.hud.showToast('Kit: "Welcome to Cloudbreak. Feet first is for amateurs."');
      }
    }

    _closeCard() {
      const g = this.game;
      if (!this.open) return;
      this.open = false;
      g.player.frozen = false;
      g.player.keepPresses = false;
      g.interaction.enabled = true;
      g.input.discard('interact');
      this.cardEl.classList.remove('visible');
      document.body.classList.remove('shop-open');
    }

    _cardInput() {
      const g = this.game;
      const inp = g.input;
      if (g.state !== 'playing' || (g.police && g.police.level > 0)) {
        this._closeCard();
        return;
      }
      let step = 0;
      if (inp.consume('moveForward')) step--;
      if (inp.consume('moveBack')) step++;
      const wheel = inp.takeWheel();
      if (wheel) step += Math.sign(wheel);
      const pad = inp.pad;
      if (pad && pad.connected) {
        const y = pad.move.y;
        if (Math.abs(y) > 0.6 && Math.abs(this._stick.y) <= 0.6) step += Math.sign(y);
        this._stick.y = y;
      }
      inp.consume('moveLeft');
      inp.consume('moveRight');
      if (step) {
        this.sel = (this.sel + step + this.rows.length) % this.rows.length;
        if (g.audio.click) g.audio.click();
        this._refresh();
      }
      if (inp.consume('interact')) this._choose();
      if (inp.consume('jump') || inp.consume('crouch')) this._closeCard();
    }

    _pay(price, what) {
      const g = this.game;
      if (g.player.money < price) {
        g.hud.showToast('You need ' + money(price) + '.');
        if (g.audio.fail) g.audio.fail();
        return false;
      }
      g.giveMoney(-price, what);
      this.spent += price;
      return true;
    }

    _choose() {
      const g = this.game;
      const p = g.player;
      const row = this.rows[this.sel];
      if (!row) return;
      if (row.id === 'wingsuit') {
        if (this.owned) return g.hud.showToast('You have one. Go and use it.');
        if (!this._pay(PRICES.wingsuit, 'wingsuit')) return;
        this.owned = true;
        p.hasWingsuit = true;
        p.chutePack = true;
        if (g.audio.purchase) g.audio.purchase();
        g.hud.notify({ title: 'Wingsuit', text: 'Fall far enough off anything, then ' + g.input.labelFor('wingsuit') + ' spreads the wings. A good start: the lit ROOF LIFT doors at the foot of Vicehaven Tower, Northgate One and Ardent Tower (' + money(PRICES.lift) + ', on the map).', icon: '🪂', duration: 8000 });
        VH.events.emit('wingsuit:bought', {});
        g._autoSaveSoon();
      } else if (row.id === 'rig') {
        if (p.chutePack) return g.hud.showToast("You're wearing one.");
        if (!this._pay(PRICES.rig, 'parachute')) return;
        p.chutePack = true; // (kept in the save: serialize)
        if (g.audio.purchase) g.audio.purchase();
      } else if (row.id === 'drop') {
        if (this.busy()) return g.hud.showToast(BUSY);
        if (!this._pay(PRICES.drop, 'skydive')) return;
        this._closeCard();
        this._dropRide();
        return;
      } else if (row.id.startsWith('course:')) {
        if (!this.owned) return g.hud.showToast('You need a wingsuit first.');
        if (this.busy()) return g.hud.showToast(BUSY);
        this._closeCard();
        g.challenges.start(row.id.slice(7));
        return;
      }
      this._rowsNow();
      this._refresh();
    }

    _refresh() {
      const g = this.game;
      const el = (tag, cls, text) => VH.util.el(tag, cls, text);
      this.cashEl.textContent = money(g.player.money);
      const list = this.listEl;
      list.replaceChildren();
      let last = null;
      this.rows.forEach((row, i) => {
        if (row.group !== last) {
          last = row.group;
          list.append(el('div', 'gun-group', row.group));
        }
        const r = el('div', 'gun-row' + (i === this.sel ? ' on' : '') + (row.dim ? ' dim' : ''));
        const icon = el('i', 'gun-icon', row.id === 'wingsuit' ? '🪂' : row.id === 'rig' ? '🎒' : row.id === 'drop' ? '✈' : '◎');
        r.append(icon, el('span', 'gun-name', row.name), el('em', 'gun-note', row.note || ''), el('u', 'gun-act', row.act), el('b', 'gun-price', row.price ? money(row.price) : ''));
        list.append(r);
      });
      const on = list.querySelector('.gun-row.on');
      if (on) {
        const top = on.offsetTop - list.offsetTop;
        if (top < list.scrollTop + 30) list.scrollTop = Math.max(0, top - 30);
        else if (top + on.offsetHeight > list.scrollTop + list.clientHeight - 10) list.scrollTop = top + on.offsetHeight - list.clientHeight + 10;
      }
      this.infoEl.replaceChildren(el('p', '', (this.rows[this.sel] || {}).info || ''));
      const inp = g.input;
      const pad = inp.lastDevice === 'gamepad';
      this.keysEl.replaceChildren();
      const keys = pad ? [['Stick', 'choose'], ['Y', 'buy / go'], ['B', 'leave']] : [[inp.labelFor('moveForward') + ' ' + inp.labelFor('moveBack'), 'choose'], [inp.labelFor('interact'), 'buy / go'], [inp.labelFor('jump'), 'leave']];
      for (const [k, t] of keys) {
        const sp = el('span');
        sp.append(el('kbd', '', k), ' ' + t);
        this.keysEl.append(sp);
      }
    }

    _readBoard() {
      const g = this.game;
      this.readNote = true;
      g.hud.notify({ title: 'The noticeboard', text: '"LOST! One rocket pack. Prototype. Last seen: under my own dome, Paloma Observatory. DO NOT light it indoors. — Dr Ida Ferrante." Under it, in another hand: "Ida, it is in the crate by your desk. Again."', icon: '📌', duration: 11000 });
    }

    // ------------------------------------------------------------ rides up
    /** Up to the roof of a skyscraper in its lift (a fade), a rig on his back: off the edge and it's a BASE jump. */
    _ride(L) {
      const g = this.game;
      const p = g.player;
      if (!L || p.state !== 'ground') return;
      if (this._online()) return g.hud.showToast('Roof lifts are in the story game: come back to ' + L.name + ' there for a BASE jump.');
      const hot = !!(g.police && g.police.level > 0); // (wanted he goes up all the same; the police know where: police.js liftUp)
      if (this.busy()) return g.hud.showToast(BUSY);
      if (!this._pay(PRICES.lift, 'roof lift')) return;
      if (hot) g.hud.showToast(CONCIERGE[Math.floor(Math.random() * CONCIERGE.length)]);
      g.hud.setFade(1, 220);
      setTimeout(() => {
        if ((g.state !== 'playing' && g.state !== 'dialog') || this.busy()) return g.hud.setFade(0, 200);
        const R = L.roof;
        p.teleport(R.x, R.z, R.yaw, 400);
        p.chutePack = true;
        g.cameraRig.snapBehind(p);
        g.cameraRig.pitch = -0.25;
        this._liftAt = g.time;
        this._lastLift = L.id;
        if (hot && g.police.level > 0) g.police.liftUp(L);
        g.hud.setFade(0, 500);
        g.hud.notify({ title: L.name + ', the roof', text: Math.round(p.pos.y) + ' m up. Run straight off the edge ahead, the clear side: past 30 m the rig makes it a skydive' + (this.owned ? ', and ' + g.input.labelFor('wingsuit') + ' spreads the wingsuit.' : '. Space opens the parachute.'), icon: '🏙', duration: 7000 });
      }, 260);
    }

    /** The ride up from the counter: dropped over the runway at 950 m, already falling. */
    _dropRide() {
      const g = this.game;
      const p = g.player;
      g.hud.setFade(1, 250);
      setTimeout(() => {
        // (Back to the title, a mission or a cutscene in the fade: no skydive. Refunded.)
        if ((g.state !== 'playing' && g.state !== 'dialog') || this.busy() || p.state === 'dead' || p.state === 'vehicle') {
          g.hud.setFade(0, 200);
          if (g.state === 'playing' || g.state === 'dialog') g.giveMoney(PRICES.drop, 'skydive refund');
          return;
        }
        this.stowJet(); // (the pack off: out of the door it is a skydive)
        const D = SHOP.drop;
        p.teleport(D.x, D.z, Math.PI, 0);
        p.pos.y = D.y;
        p.prevPos.copy(p.pos);
        p.grounded = false;
        p.state = 'air';
        p.chutePack = true;
        p.vel.set(0, -8, -24);
        p._fallStartY = p.pos.y;
        p._startSky(false);
        g.cameraRig.snapBehind(p);
        g.cameraRig.pitch = -0.4;
        g.hud.setFade(0, 600);
        g.hud.notify({ title: 'Out of the door', text: 'Space opens the parachute' + (this.owned ? ', ' + g.input.labelFor('wingsuit') + ' spreads the wingsuit.' : '.'), icon: '🪂' });
      }, 280);
    }

    // ------------------------------------------------------------ the jetpack
    _takeJet() {
      const g = this.game;
      const p = g.player;
      if (this.jetFound || this._online()) return;
      this.jetFound = true;
      p.hasJetpack = true;
      this.jetItem.enabled = false;
      if (this.jetHolder) this.jetHolder.visible = false;
      if (g.rep) g.rep.add(250, 'jetpack');
      this._ach('jetpack');
      if (g.audio.purchase) g.audio.purchase();
      g.hud.notify({ title: "Dr Ferrante's rocket pack", text: g.input.labelFor('jetpack') + ' lights it and cuts it. Space climbs, ' + g.input.labelFor('crouch') + ' sinks, Shift boosts; one-handed guns only. Not indoors.', icon: '🚀', duration: 10000 });
      VH.events.emit('jetpack:found', {});
      g._autoSaveSoon();
    }

    /** The jetpack key: light it (on foot, in the air, out of a skydive) or cut it. */
    _toggleJet() {
      const g = this.game;
      const p = g.player;
      if (!p.hasJetpack) return;
      if (this._online()) return g.hud.showToast('The rocket pack stays in the story game.');
      if (p.jet && p.jet.lit) {
        this.stowJet(true);
        return;
      }
      if (p.state === 'vehicle' || p.state === 'dead' || p.state === 'knocked' || p.state === 'climb' || p.frozen || p.skyPin || g._arresting) return;
      if (g.challenges && g.challenges.run) return g.hud.showToast('Not in the middle of a challenge.');
      const wf = p._waterfront();
      if (p.state === 'swim') return g.hud.showToast('It won\u2019t light wet. Dry land first.'); // (swimming: swim.js)
      if (wf && p.pos.x > wf.seawallX && p.pos.y < wf.waterLevel + 0.1 && p.physics.groundHeight(p.pos.x, p.pos.z, p.pos.y + 1) < wf.waterLevel - 0.3) return g.hud.showToast('It won\u2019t light wet. Dry land first.');
      // Out of a skydive: the canopy is cut away and the pack takes over.
      if (p.parachute) p._endSky();
      p.jet = { lit: true, thrust: 0.4, boost: 0, air: 0 };
      if (p.state === 'air') p.vel.y = Math.max(p.vel.y, -6);
      this.audio.ignite();
      VH.events.emit('jetpack:on', {});
      this._jetTold = this._jetTold || 0;
      if (this._jetTold < 2) {
        this._jetTold++;
        g.hud.showToast('Jetpack lit: Space to climb, ' + g.input.labelFor('crouch') + ' to sink, Shift to boost');
      }
      this._oneHand();
    }

    /** Lit, a two-handed gun goes away (the other hand is on the controls): the best one-handed one, or fists. */
    _oneHand() {
      const cb = this.game.combat;
      const w = cb && cb.weapon;
      if (!w || w.drivebyAllowed || w.kind === 'melee' || w.kind === 'thrown' || w.slot === 'unarmed') return;
      const told = cb._toldDriveby;
      const pre = cb._preDriveby;
      cb._toldDriveby = true; // (its own toast is about car windows)
      cb._drivebySwap();
      cb._toldDriveby = told;
      cb._preDriveby = pre; // (that is for getting out of a car: a later car would hand the rifle back)
      if (!this._preJet) this._preJet = w.id; // (cut by the jetpack key, it is back in his hands: stowJet)
      if (cb.weapon === w) {
        cb.select('fists');
        if (!this._toldHand) {
          this._toldHand = true;
          this.game.hud.showToast('One hand on the rocket pack: pistols, the Wasp, the sawn-off and things to throw');
        }
      }
    }

    /**
     * The jetpack put away (the key, a challenge's start, the sea, an arrest, the ride up): unlit, its roar cut.
     * `back`: the two-handed gun it took off him back in his hands (cut by the key, on his own terms).
     */
    stowJet(back) {
      const g = this.game;
      const p = g.player;
      const pre = this._preJet;
      this._preJet = null;
      if (!p.jet) return;
      p.jet = null;
      this.audio.cutout();
      VH.events.emit('jetpack:off', {});
      const cb = g.combat;
      if (back && pre && cb && cb.inventory[pre] && !p.isDead && p.state !== 'vehicle' && cb.current !== pre) cb.select(pre);
    }

    // ------------------------------------------------------------ every step
    update(dt) {
      const g = this.game;
      if (!this.ok) return;
      const p = g.player;
      const online = this._online();
      if (online) {
        p.hasWingsuit = true; // (online the wingsuit is everyone's)
        if (p.jet) p.jet = null;
      }
      // Continued up on a lift's roof (saved there): off the edge is a BASE jump, as after the ride.
      if (this._fromSave && g.state === 'playing') {
        this._fromSave = false;
        if (!online && !p.inVehicle && !p.parachute) {
          for (const L of LIFTS) {
            const R = L.roof;
            if (Math.hypot(p.pos.x - R.x, p.pos.z - R.z) < 45 && p.pos.y > g.physics.groundHeight(R.x, R.z, 400) - 40) {
              this._liftAt = g.time;
              this._lastLift = L.id;
              break;
            }
          }
        }
      }
      // Nothing to draw a long way off.
      const d = Math.hypot(p.pos.x - 1362, p.pos.z - -86);
      const show = d < 650; // (online too: Hangar 2's props are solid, so they are seen; only Kit and the card stay offline)
      if (show !== this._shopShown) {
        this._shopShown = show;
        this.shop.visible = this.boards.visible = show;
      }
      const dj = Math.hypot(p.pos.x - JET.x, p.pos.z - JET.z);
      this.crate.visible = dj < 300;
      if (this.jetHolder) this.jetHolder.visible = dj < 300 && !this.jetFound && !online;
      if (this.jetItem) this.jetItem.enabled = !this.jetFound && !online;
      if (this.counterItem) this.counterItem.enabled = !online;
      if (online !== this._liftsOnline) {
        this._liftsOnline = online;
        for (const it of this.liftItems) it.label = this._liftLabel(LIFTS.find((l) => l.id === it.lift), online);
        const cur = g.interaction.current;
        if (cur && cur.kind === 'skyLift') VH.events.emit('interaction:focus', { item: cur }); // (the prompt showing: its new words)
      }
      this._liftDoors(p);
      this._clerk(d, online);
      if (this.open) this._cardInput();
      // The jetpack key.
      const inp = g.input;
      if (inp.consume('jetpack') && g.state === 'playing') this._toggleJet();
      if (p.jet && (p.state === 'vehicle' || p.isDead || (p.jet && !p.jet.lit))) p.jet = null;
      if (!p.jet) this._preJet = null;
      if (p.jet && p.jet.lit) this._oneHand(); // (a two-handed gun picked off the wheel in the air goes away again)
      const jetK = p.jet && p.jet.lit ? (p.state === 'air' ? clamp(p.jet.thrust || 0.6, 0, 1.3) : 0.18) : 0;
      this.audio.update(dt, p, jetK);
      // The police see a man flying over the city on a rocket.
      if (p.jet && p.jet.lit && p.state === 'air' && g.police && !online) {
        this._crimeT -= dt;
        if (this._crimeT <= 0) {
          this._crimeT = 5;
          g.police.crime('jetpack', p.pos.x, p.pos.z);
        }
      }
      this._wingsuitStep(dt, p);
      // (The ghost's wings, drawn while loading, put away until a course's ghost needs them.)
      const C = g.challenges;
      if (C && C._ghostWings && C._ghostWings.mesh.visible && !C.run) C._ghostWings.setVisible(false);
      this._markerT -= dt;
      if (this._markerT <= 0) this._courseBoards(C, p, online);
    }

    /** The lift doors: drawn only near (LIFT_SEE), the ring breathing while he is close enough to see it. */
    _liftDoors(p) {
      if (!this.lifts) return;
      const g = this.game;
      const t = g.time;
      const beams = !this._liftsOnline && !(g.missions && g.missions.run); // (no beam where the lift says no: online, on a story job)
      for (const D of this.lifts) {
        const d = Math.hypot(p.pos.x - D.L.at.x, p.pos.z - D.L.at.z);
        const show = d < LIFT_SEE;
        if (show !== D.shown) {
          D.shown = show;
          D.body.visible = D.boards.visible = D.ring.visible = show;
        }
        D.beam.visible = show && beams && d > LIFT_NEAR;
        if (show && d < 90) {
          const k = 1 + Math.sin(t * 3) * 0.04;
          D.ring.scale.set(k, 1, k);
          D.ring.updateMatrix();
        }
      }
    }

    /**
     * The courses' boards (challenges.js markers): only once he has a wingsuit, and only near (five draw calls each,
     * their beams seen from far off: nothing to pay for in an ordinary view). Twice a second.
     */
    _courseBoards(C, p, online) {
      this._markerT = 0.5;
      if (!C || !C.markers) return;
      if (!this._boards) {
        const I = this.game.interaction;
        this._boards = C.markers.filter((m) => m.def.kind === 'wingsuit').map((m) => ({ m, it: I.items.find((i) => i.id === 'challenge_' + m.def.id) }));
      }
      const have = this.owned && !online;
      for (const { m, it } of this._boards) {
        m.group.visible = have && !C.run && Math.hypot(m.def.marker.x - p.pos.x, m.def.marker.z - p.pos.z) < 420;
        if (it) it.enabled = have;
      }
    }

    /** Flight stats, and the proximity bonus while the wings are out. */
    _wingsuitStep(dt, p) {
      const g = this.game;
      const c = p.parachute;
      const w = c && c.wing && c.wing.on ? c.wing : null;
      const f = this._flight;
      if (!w || !f) {
        if (this._prox > 0) this._bankProx();
        return;
      }
      f.d += Math.hypot(p.pos.x - f.x, p.pos.z - f.z);
      f.x = p.pos.x;
      f.z = p.pos.z;
      f.t += dt;
      const kmh = w.V * 3.6;
      if (kmh > this.top) this.top = kmh;
      if (f.d > this.longest) this.longest = f.d;
      if (this._online()) return;
      // Fast and close: the clock runs; pull away and it pays.
      if (w.near < PROX.near && w.V > PROX.speed) {
        this._prox += dt;
        if (w.near < 5 && kmh > 180) this._ach('wing_prox');
        if (this._prox > 0.6 && (this._proxShown || 0) + 0.5 < this._prox) {
          this._proxShown = this._prox;
          g.hud.popText('Proximity ' + this._prox.toFixed(1) + 's', 'good');
        }
      } else if (this._prox > 0 && w.near > PROX.near + 4) this._bankProx();
    }

    _bankProx() {
      const g = this.game;
      const s = this._prox;
      this._prox = 0;
      this._proxShown = 0;
      if (s < 0.6 || this._online()) return;
      const pay = Math.min(PROX.cap, Math.round((s * PROX.pay) / 5) * 5);
      if (s > this.proxBest) this.proxBest = s;
      this.proxCash += pay;
      g.giveMoney(pay, 'stunt');
      g.hud.popText('Proximity bonus ' + money(pay), 'good');
      if (g.rep && g.time - (this._proxRepAt || -99) > 20) {
        this._proxRepAt = g.time;
        g.rep.add(Math.min(40, 10 + Math.round(s * 4)), 'proximity');
      }
    }

    _endFlight() {
      if (this._prox > 0) this._bankProx();
      this._flight = null;
    }

    /** Kit behind the counter, there while Jay is near the field (the crowd draws him). */
    _clerk(d, online) {
      const g = this.game;
      let a = this._kit;
      if (a && a.removed) a = this._kit = null;
      if (!a && d < 120 && !online && g.crowd && g.crowd.spawn) {
        const look = Object.assign({}, VH.Crowd.randomLook(), { top: 0x0f7480, shirt: 0x0f7480 });
        a = this._kit = g.crowd.spawn(SHOP.clerk.x, SHOP.clerk.z, { look, faction: 'civilian', role: 'clerk', persistent: true, heading: SHOP.clerk.heading, name: 'Kit', health: 90 });
        if (a) a.brain = new ClerkBrain(this);
      } else if (a && (d > 170 || online)) {
        g.crowd.remove(a);
        this._kit = null;
      }
      if (this.counterItem) this.counterItem.enabled = !online && !!(this._kit && !this._kit.dead);
    }

    // ------------------------------------------------------------ the map and the phone
    blips(out, onJob) {
      if (!this.ok || onJob || this._online()) return; // (online the shop, the lifts and the courses are not there to use)
      out.push({ x: H2.x1 + 2, z: -85, type: 'skyshop', label: BRAND, noRim: true });
      for (const L of LIFTS) out.push({ x: L.at.x, z: L.at.z, type: 'skybase', label: 'Roof lift: ' + L.name, noRim: true });
      if (this.owned) for (const c of VH.Data.skyCourses || []) out.push({ x: c.marker[0], z: c.marker[1], type: 'skycourse', label: 'Wingsuit course: ' + c.name });
    }

    /** Rows for the phone's Jobs app (phone.js): the wingsuit, the courses, a roof lift. */
    phoneItems(add) {
      if (!this.ok || this._online()) return;
      const g = this.game;
      if (!this.owned) {
        add({ id: 'sky:shop', kind: 'skyshop', cat: 'buy', emoji: '🪂', title: BRAND + ': a wingsuit', tag: money(PRICES.wingsuit),
          how: 'Hangar 2 at Paloma Field. A wingsuit turns any long fall into a glide, and opens six ring courses round the city.', x: H2.x1 + 2, z: -85 });
      }
      // The nearest roof lift (with or without a wingsuit: the lift gives him a rig).
      const p = g.player.pos;
      let near = null;
      for (const L of LIFTS) if (!near || Math.hypot(L.at.x - p.x, L.at.z - p.z) < Math.hypot(near.at.x - p.x, near.at.z - p.z)) near = L;
      if (near) add({ id: 'sky:lift', kind: 'skybase', cat: 'jobs', emoji: '🏙', title: 'BASE jump: ' + near.name, tag: Object.keys(this.base).length + '/' + LIFTS.length,
        how: 'The lit ROOF LIFT door at the foot of the tower: stand in the ring, press ' + g.input.labelFor('interact') + ' and it takes you up for ' + money(PRICES.lift) + '. Run off the edge.', x: near.at.x, z: near.at.z });
      if (!this.owned) return;
      const C = g.challenges;
      for (const c of VH.Data.skyCourses) {
        const rec = C && C.records ? C.records[c.id] : null;
        const medal = rec && rec.medal;
        const claimed = rec && rec.claimed;
        const left = c.rewards.gold - (claimed ? c.rewards[claimed] : 0);
        add({ id: 'sky:' + c.id, kind: 'skycourse', cat: 'jobs', emoji: '🪂', title: 'Wingsuit course: ' + c.name, tag: medal ? medal.toUpperCase() : rec && rec.best !== undefined ? 'FLOWN' : 'NEW',
          how: c.blurb + ' Press ' + g.input.labelFor('interact') + ' at its board, or start it at the Cloudbreak counter.', pay: left > 0 ? 'up to ' + money(left) : '', x: c.marker[0], z: c.marker[1] });
      }
    }

    stats() {
      if (!this.ok) return [];
      const out = [];
      if (this.flights) out.push(['Wingsuit flights', String(this.flights)], ['Longest wingsuit flight', (this.longest / 1000).toFixed(2) + ' km'], ['Fastest in a wingsuit', Math.round(this.top) + ' km/h']);
      if (this.proxCash) out.push(['Proximity bonuses', money(this.proxCash)]);
      return out;
    }

    // ------------------------------------------------------------ save, load, reset
    serialize() {
      return {
        owned: this.owned, jet: this.jetFound, note: this.readNote, flights: this.flights, longest: Math.round(this.longest), top: Math.round(this.top),
        proxBest: Math.round(this.proxBest * 10) / 10, proxCash: this.proxCash, base: Object.keys(this.base), spent: this.spent,
        rig: !!this.game.player.chutePack, // (a rig bought at the counter, or a lift's, stays on his back)
      };
    }

    load(d) {
      this._state();
      d = d || {};
      this.owned = !!d.owned;
      this.jetFound = !!d.jet;
      this.readNote = !!d.note;
      this.flights = d.flights || 0;
      this.longest = d.longest || 0;
      this.top = d.top || 0;
      this.proxBest = d.proxBest || 0;
      this.proxCash = d.proxCash || 0;
      this.spent = d.spent || 0;
      for (const id of d.base || []) this.base[id] = 1;
      this._fromSave = true; // (where he stands is put back after this: update looks for a lift's roof under him)
      const p = this.game.player;
      p.hasWingsuit = this.owned;
      p.hasJetpack = this.jetFound;
      if (this.owned || d.rig) p.chutePack = true;
      p.jet = null;
      this._preJet = null;
      if (this.jetHolder) this.jetHolder.visible = !this.jetFound;
    }

    stop() {
      this._closeCard();
      this.audio.quiet();
      this._prox = 0;
      this._flight = null;
      this._preJet = null;
      const p = this.game.player;
      if (p) {
        p.jet = null; // (the jetpack stowed and nobody left pinned in the air: back to the title, a load)
        p.skyPin = false;
      }
    }

    reset() {
      this.stop();
      this._state();
      const p = this.game.player;
      p.hasWingsuit = false;
      p.hasJetpack = false;
      p.jet = null;
      p.skyPin = false;
      this._liftAt = -99;
      this._lastLift = null;
      this._fromSave = false;
      this._toldNone = false;
      if (this.jetHolder) this.jetHolder.visible = true;
      if (this._kit && !this._kit.removed && this.game.crowd) this.game.crowd.remove(this._kit);
      this._kit = null;
    }
  }

  // ================================================================ the courses' runs (challenges.js kind 'wingsuit')
  const _gp = new THREE.Vector3();
  const GHOST_T = { sky: true, open: false, dive: 0, bank: 0, steer: 0, brake: 0, hSpeed: 45, vy: -18, deployT: -1, bail: false, door: 0, wing: 1, gam: -0.38, roll: 0 };
  const GHOST_A = { speed: 0, grounded: false, vy: -18, crouch: 0, aim: 0, climb: -1, sprint: false, land: 0, sky: null };

  VH.SkyCourses = {
    /** Can Jay fly this course now? (Says why not.) */
    canStart(g, def) {
      const p = g.player;
      if (g.mp && g.mp.active) {
        g.hud.showToast('The wingsuit courses are in the story game.');
        return false;
      }
      if (!p.hasWingsuit) {
        g.hud.notify({ title: def.name, text: 'You need a wingsuit: Cloudbreak Skydive Co., Hangar 2 at Paloma Field.', icon: '🪂' });
        return false;
      }
      if (p.state === 'vehicle' || p.isDead) return false;
      if (g.police && g.police.level > 0) {
        g.hud.showToast('Lose the police first.');
        return false;
      }
      if (g.skySports && g.skySports.busy()) {
        g.hud.showToast(BUSY);
        return false;
      }
      return true;
    },

    /** The start: in the air at the course's start point, the wings out, held there through the countdown. */
    place(g, def) {
      const p = g.player;
      const s = def.start;
      if (g.skySports) g.skySports.stowJet();
      // (Retried while the last crash's ragdoll still tumbles: done with it, so the next crash starts its own.)
      p._clearRagdoll();
      p._thrown = false;
      p.teleport(s.x, s.z, s.yaw, 0);
      p.pos.set(s.x, s.y, s.z);
      p.prevPos.copy(p.pos);
      p.grounded = false;
      p.state = 'air';
      p.health = p.maxHealth;
      p.chutePack = true;
      p.vel.set(Math.sin(s.yaw) * 40, -14, Math.cos(s.yaw) * 40);
      p._fallStartY = s.y;
      p._startSky(false);
      const c = p.parachute;
      c.wing = VH.Wingsuit.create(p);
      c.wing.k = 1;
      c.t = 9; // (no tumble: he is already flying)
      p._sky.reset();
      p.skyPin = true;
      p.heading = p.prevHeading = s.yaw;
      g.cameraRig.snapBehind(p);
      g.cameraRig.yaw = s.yaw;
      g.cameraRig.pitch = -0.22;
    },

    /** GO: let go of him, gliding at 150 km/h. */
    release(g, def) {
      const p = g.player;
      const s = def.start;
      p.skyPin = false;
      if (!p.parachute) return;
      p.vel.set(Math.sin(s.yaw) * 40, -14, Math.cos(s.yaw) * 40);
      VH.events.emit('wingsuit:spread', { height: p.skyAgl, speed: 42, course: def.id });
    },

    /** Through the ring (1), past it without going through (-1: a miss), or not there yet (0). */
    check(g, run, cp) {
      const p = g.player;
      const cps = run.def.checkpoints;
      const from = run.index > 0 ? cps[run.index - 1] : run.def.start;
      let nx = cp.x - from.x;
      let nz = cp.z - from.z;
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      const lp = run._lp || (run._lp = { x: p.pos.x, y: p.pos.y, z: p.pos.z });
      const s0 = (lp.x - cp.x) * nx + (lp.z - cp.z) * nz;
      const s1 = (p.pos.x - cp.x) * nx + (p.pos.z - cp.z) * nz;
      const ox = lp.x;
      const oy = lp.y;
      const oz = lp.z;
      lp.x = p.pos.x;
      lp.y = p.pos.y;
      lp.z = p.pos.z;
      if (s0 < 0 && s1 >= 0) {
        const t = s0 / (s0 - s1);
        const x = ox + (p.pos.x - ox) * t;
        const y = oy + (p.pos.y - oy) * t + 1.0;
        const z = oz + (p.pos.z - oz) * t;
        return Math.hypot(x - cp.x, y - cp.y, z - cp.z) <= cp.r + 0.6 ? 1 : -1;
      }
      // Well past it (round the outside): a miss.
      if (s1 > 45) return -1;
      return 0;
    },

    /** Why the run is over, or null: down, hit something, landed, opened the canopy. */
    failed(g, run) {
      const p = g.player;
      if (p.skyPin) return null;
      if (p.isDead) return 'Wasted';
      if (p.state === 'knocked') return 'You hit something';
      if (p.state === 'vehicle') return 'Run abandoned';
      const c = p.parachute;
      if (!c) return p.grounded ? 'Down too soon' : 'Out of the sky';
      if (c.open) return 'Canopy out: the run is over';
      return null;
    },

    /**
     * A saved ghost that fits the course as it is: it starts at the start. (The rings sat higher until the wingsuit's glide went
     * from 2.5 to 3.2 to 1, WING-BUILD: an older ghost would fly over them, so the next run's takes its place.)
     */
    ghostFits(def, ghost) {
      const f = ghost && ghost[0];
      return !!f && Math.abs(f[2] - def.start.y) < 12 && Math.hypot(f[1] - def.start.x, f[3] - def.start.z) < 30;
    },

    /** The path angle and bank on a ghost frame (challenges.js _recordGhost). */
    recordExtra(p, fr) {
      const w = p.parachute && p.parachute.wing;
      fr.push(w ? Math.round(w.gam * 1000) / 1000 : 0, w ? Math.round(w.roll * 1000) / 1000 : 0);
    },

    /** The ghost of the best run, in its wings: between frames a and b at k. */
    playGhost(cs, a, b, k) {
      const ghost = cs.ghost;
      if (!cs._ghostSky) {
        cs._ghostSky = new VH.Skydive.SkyVisual();
        cs._ghostWings = new VH.Wingsuit.Membrane(cs.root, { ghost: true });
      }
      const sv = cs._ghostSky;
      _gp.set(lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k));
      const heading = lerpAngle(a[4], b[4], k);
      GHOST_T.gam = lerp(a[7] || -0.38, b[7] || -0.38, k);
      GHOST_T.roll = lerp(a[8] || 0, b[8] || 0, k);
      sv.update(1 / 60, GHOST_T);
      sv.applyRoot(ghost.root, _gp, heading);
      GHOST_A.sky = sv.pose;
      ghost.animate(1 / 60, GHOST_A);
      ghost.root.updateMatrixWorld(true);
      cs._ghostWings.update(ghost, 1, 0.4, sv.time);
    },

    hideGhost(cs) {
      if (cs._ghostWings) cs._ghostWings.setVisible(false);
      if (cs._ghostSky) cs._ghostSky.reset();
    },
  };

  // ------------------------------------------------------------ map icons
  const MK = VH.MapKit;
  if (MK && MK.GLYPHS) {
    const INK = 'rgba(6, 9, 20, 0.92)';
    const ink = (g, fill, w) => {
      g.lineJoin = 'round';
      g.lineWidth = w || 3;
      g.strokeStyle = INK;
      g.stroke();
      g.fillStyle = fill;
      g.fill();
    };
    // A canopy over a tile: Cloudbreak.
    MK.GLYPHS.skyshop = (g) => {
      MK.roundRectPath(g, -7.2, -7.2, 14.4, 14.4, 3.4);
      ink(g, '#0f7480');
      g.beginPath();
      g.ellipse(0, -0.6, 5.2, 3.2, 0, Math.PI, 0);
      g.closePath();
      g.fillStyle = '#ffb347';
      g.fill();
      g.strokeStyle = '#f2ece0';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-4.6, -0.6);
      g.lineTo(0, 4.8);
      g.lineTo(4.6, -0.6);
      g.stroke();
    };
    // A ring: a wingsuit course.
    MK.GLYPHS.skycourse = (g) => {
      g.beginPath();
      g.arc(0, 0, 6.8, 0, Math.PI * 2);
      ink(g, '#ff7a1f', 3);
      g.beginPath();
      g.arc(0, 0, 3.4, 0, Math.PI * 2);
      g.fillStyle = '#1a1206';
      g.fill();
    };
    // A tower and an arrow off it, on an orange disc (it reads on the dark blocks and beside a landmark's name): a roof lift.
    MK.GLYPHS.skybase = (g) => {
      g.beginPath();
      g.arc(0, 0, 7.4, 0, Math.PI * 2);
      ink(g, '#ff7a1f', 3);
      g.fillStyle = '#f2f5fa';
      g.fillRect(-4.2, -4.8, 3.6, 9.6);
      g.fillStyle = '#1b1f26';
      for (let i = 0; i < 3; i++) g.fillRect(-3.4, -3.6 + i * 2.8, 2, 1.2);
      g.beginPath();
      g.moveTo(0.6, -3.4);
      g.lineTo(4.8, -1.2);
      g.lineTo(2.6, -0.2);
      g.lineTo(4.4, 4.2);
      g.lineTo(2.8, 4.8);
      g.lineTo(1.2, 0.6);
      g.closePath();
      g.fillStyle = '#ffffff';
      g.fill();
    };
    MK.PRIORITY.skyshop = 0;
    MK.PRIORITY.skycourse = 1;
    MK.PRIORITY.skybase = 0;
    MK.LEGEND.push(['skyshop', 'Cloudbreak Skydive Co.'], ['skycourse', 'Wingsuit course'], ['skybase', 'Roof lift (BASE jump)']);
  }
  const MV = VH.MapView;
  if (MV && MV.TYPES) {
    MV.TYPES.skyshop = { name: 'Skydive shop', cat: 'shops', cluster: true, labelAt: 0.8, tip: 'Cloudbreak Skydive Co.: the wingsuit, a parachute rig, a ride up for a skydive, and the wingsuit courses. Press E at the counter.' };
    MV.TYPES.skycourse = { name: 'Wingsuit course', cat: 'jobs', cluster: true, labelAt: 0.75, tip: 'A ring course for the wingsuit. Press E at its board: you start in the air.' };
    MV.TYPES.skybase = { name: 'Roof lift', cat: 'places', labelAt: 1.0, tip: 'A lit ROOF LIFT door at the foot of the tower: stand in the ring and press E to ride to the roof ($40), then run off the edge for a BASE jump.' };
  }

  SkySports.PRICES = PRICES;
  SkySports.LIFTS = LIFTS;
  SkySports.SHOP = SHOP;
  SkySports.JET = JET;
  VH.SkySports = SkySports;
})();
