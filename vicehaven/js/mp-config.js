/*
 * mp-config.js — where the Multiplayer server is.
 *
 * One line, on purpose: tools/bundle.mjs --server wss://… writes the address
 * into the built HTML by replacing it. Empty means "no server set up yet"
 * (the Multiplayer screen says so; a server can still be typed in under
 * Advanced). See server/README.md and docs/MULTIPLAYER.md.
 */
(function () {
  'use strict';
  const VH = window.VH;
  VH.MP_SERVER_URL = '';
})();
