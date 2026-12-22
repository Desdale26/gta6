/*
 * mp-profile.js — the Multiplayer profile (decision 3 of docs/dev/MP.md).
 *
 * Online you are your own character with your own cash, guns and free-roam
 * progress, kept apart from the story save under their own keys:
 *
 *   vicehaven.mp.profile.v1   { v, savedAt, name, look, money, armor, playerStats,
 *                               playTime, weapons, activities, systems, records }
 *   vicehaven.mp.prefs.v1     { chat: true }          (Chat on/off)
 *   vicehaven.mp.server.v1    'wss://…'               (Advanced → Server)
 *   vicehaven.mp.key.v1       32 random hex digits    (hashed by the server into a mute tag)
 *
 * A look is the crowd's look as seven numbers: six sRGB colours (skin,
 * hair, top, shirt, bottoms, shoes) and style bits (1 cap, 2 long hair,
 * 4 bag), so the same look draws a puppet (the crowd renderer) on other
 * screens and the full model on yours (mp-session.js).
 *
 * Nothing here touches the story save (vicehaven.save.v1).
 */
(function () {
  'use strict';

  const VH = window.VH;

  /**
   * The name story text calls the player by: Jay in the story, your own name online
   * (MP decision 11: online you aren't Jay). `full`: 'Jay Mercer'.
   */
  VH.heroName = function (full) {
    const mp = VH.game && VH.game.mp;
    if (mp && mp.active && mp.name) return mp.name;
    return full ? 'Jay Mercer' : 'Jay';
  };

  const KEY = 'vicehaven.mp.profile.v1';
  const PREFS_KEY = 'vicehaven.mp.prefs.v1';
  const SERVER_KEY = 'vicehaven.mp.server.v1';
  const KEY_KEY = 'vicehaven.mp.key.v1';

  // Six outfits to start from, in the crowd's palettes (crowd.js SKINS, HAIRS,
  // TOPS, BOTTOMS, SHOES). None of them is Jay's brown jacket and jeans.
  const PRESETS = [
    { name: 'Beach day', look: [0xe0b08a, 0xa77b48, 0xff8a3d, 0xf4f1ea, 0xd7cdb8, 0xefefef, 1] },
    { name: 'Night out', look: [0x8a5638, 0x101010, 0x7b6cd9, 0x1d2430, 0x1c1c1f, 0x202020, 0] },
    { name: 'Sporty', look: [0xc68c64, 0x2a1d14, 0x2c7bb6, 0xffffff, 0x3b4a66, 0x2f6fc2, 1] },
    { name: 'Artist', look: [0xf1c8a8, 0x5a1f14, 0x5fb59c, 0xf0c05a, 0x6b6f4a, 0x6b4a2e, 2 | 4] },
    { name: 'Smart', look: [0x6b3f28, 0x16110d, 0x33415c, 0xf4f1ea, 0x243044, 0x202020, 0] },
    { name: 'Bright', look: [0xd8a47e, 0xd8b878, 0xe57fa9, 0x8fd1e8, 0xe9e6de, 0xc0392b, 2] },
  ];
  // The swatches each outfit slot offers (the same palettes again).
  const SWATCHES = {
    skin: [0xf1c8a8, 0xe0b08a, 0xd8a47e, 0xc68c64, 0xb77b52, 0xa86e4c, 0x8a5638, 0x6b3f28, 0x4e2c1c],
    hair: [0x16110d, 0x2a1d14, 0x4a3222, 0x6e4a2c, 0xa77b48, 0xd8b878, 0x8a8a8a, 0xc9c6c0, 0x5a1f14, 0x101010],
    top: [0xf4f1ea, 0x1d2430, 0xd9534f, 0x2c7bb6, 0x5fb59c, 0xf0c05a, 0xe57fa9, 0x7b6cd9, 0x3d3d3d, 0xff8a3d, 0x8fd1e8, 0x9bc46a, 0xc7a17a, 0x33415c, 0xffffff, 0xb24a7a],
    shirt: [0xf4f1ea, 0x1d2430, 0xd9534f, 0x2c7bb6, 0x5fb59c, 0xf0c05a, 0xe57fa9, 0x7b6cd9, 0x3d3d3d, 0xff8a3d, 0x8fd1e8, 0x9bc46a, 0xffffff],
    bottom: [0x2e3f5c, 0x3b4a66, 0x1c1c1f, 0xd7cdb8, 0x6b6f4a, 0x9aa3ad, 0x4a3b2e, 0xe9e6de, 0x243044],
    shoes: [0xefefef, 0x202020, 0x6b4a2e, 0xd8d0c0, 0x2f6fc2, 0xc0392b],
  };
  const SLOT_NAMES = ['skin', 'hair', 'top', 'shirt', 'bottom', 'shoes'];
  const START_MONEY = 1500;

  const read = (key) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false; // private mode or full: this session only
    }
  };

  const MPProfile = {
    KEY,
    PRESETS,
    SWATCHES,
    SLOT_NAMES,
    START_MONEY,

    /** The saved profile, or null for a first visit. */
    load() {
      const p = read(KEY);
      if (!p || p.v !== 1 || typeof p.name !== 'string') return null;
      p.look = MPProfile.cleanLook(p.look);
      if (!(p.money >= 0)) p.money = START_MONEY;
      return p;
    },

    save(p) {
      p.savedAt = Date.now();
      return write(KEY, p);
    },

    /**
     * A new profile: $1,500, the pistol with 45 rounds (15 in it, 30 spare:
     * enough for armour and a box of ammo at Bayline Arms) and Street Rep at
     * level 1, written out so it never back-dates from the story (rep.js). Joining then lifts
     * it to the story's level if that is higher, and fills the weapon wheel (mp-session.js _loadProfile).
     */
    create(name, look) {
      return {
        v: 1, savedAt: 0, name, look: MPProfile.cleanLook(look), money: START_MONEY, armor: 0,
        playerStats: {}, playTime: 0,
        weapons: { v: 2, inventory: { fists: { mag: 0 }, pistol: { mag: 15 } }, ammo: { '9mm': 30 }, current: 'pistol' },
        activities: null,
        systems: { rep: { level: 1, xp: 0, total: 0, seen: [], tut: [], car: false } },
        records: {},
      };
    },

    /** Seven numbers, each in range (a broken look becomes the first preset). */
    cleanLook(look) {
      const def = PRESETS[0].look;
      if (!Array.isArray(look) || look.length < 7) return def.slice();
      const out = [];
      for (let i = 0; i < 6; i++) out.push(Number.isInteger(look[i]) && look[i] >= 0 && look[i] <= 0xffffff ? look[i] : def[i]);
      out.push(Number.isInteger(look[6]) ? look[6] & 7 : 0);
      return out;
    },

    /** The look as the crowd renderer wants it ({ skin, hair, top, … cap, longHair, bag }). */
    crowdLook(look) {
      const L = MPProfile.cleanLook(look);
      return { skin: L[0], hair: L[1], top: L[2], trim: L[2], shirt: L[3], bottom: L[4], shoes: L[5], cap: !!(L[6] & 1), longHair: !!(L[6] & 2), bag: !!(L[6] & 4), height: 1, build: 1 };
    },

    /**
     * The name as the server will see it (docs/dev/MP_DESIGN.md §4.5), checked
     * live on the Multiplayer screen: { name, ok, why }.
     */
    checkName(raw) {
      const name = String(raw || '').replace(/\s+/g, ' ').trim();
      if (name.length < 3) return { name, ok: false, why: 'At least 3 letters or numbers.' };
      if (name.length > 16) return { name, ok: false, why: 'At most 16 characters.' };
      if (!/^[A-Za-z0-9 _-]+$/.test(name)) return { name, ok: false, why: 'Letters, numbers, spaces, _ and - only.' };
      return { name, ok: true, why: '' };
    },

    /**
     * A random number kept with the profile and sent in the hello. The server only hashes it into a
     * per-world mute tag, so a mute holds when that player closes the tab and comes back.
     */
    key() {
      let k = null;
      try {
        k = localStorage.getItem(KEY_KEY);
      } catch (e) {
        k = null;
      }
      if (k && /^[0-9a-f]{32}$/.test(k)) return k;
      if (!this._key) {
        const b = new Uint8Array(16);
        crypto.getRandomValues(b);
        this._key = Array.from(b, (x) => (x < 16 ? '0' : '') + x.toString(16)).join('');
      }
      try {
        localStorage.setItem(KEY_KEY, this._key);
      } catch (e) {
        // private mode: this session only
      }
      return this._key;
    },

    prefs() {
      const p = read(PREFS_KEY) || {};
      return { chat: p.chat !== false };
    },

    setPrefs(p) {
      write(PREFS_KEY, { chat: !!p.chat });
    },

    /** The server address: the one typed under Advanced, else the built-in one (js/mp-config.js). */
    serverUrl() {
      let saved = null;
      try {
        saved = localStorage.getItem(SERVER_KEY);
      } catch (e) {
        saved = null;
      }
      return saved || VH.MP_SERVER_URL || '';
    },

    savedServer() {
      try {
        return localStorage.getItem(SERVER_KEY) || '';
      } catch (e) {
        return '';
      }
    },

    /** Remember an address (null or '' goes back to the built-in one). */
    setServer(url) {
      try {
        if (url) localStorage.setItem(SERVER_KEY, url);
        else localStorage.removeItem(SERVER_KEY);
      } catch (e) {
        // private mode: this session only
      }
    },

    /** ws:// or wss:// and a host; returns the cleaned address or null. */
    checkServer(raw) {
      const s = String(raw || '').trim();
      if (!/^wss?:\/\/[^\s/?#]+/i.test(s)) return null;
      return s.replace(/\/+$/, '');
    },
  };

  VH.MPProfile = MPProfile;
})();
