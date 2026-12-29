/*
 * data/radio-core.js — who talks on the car radio, and how the lines are
 * written. The lines themselves are in radio-sunset.js (VHR 88.1 Sunset
 * Drive), radio-pulse.js (Pulse 96.4), radio-harbor.js (Harbor Heat 103.7)
 * and radio-ads.js (the adverts, on every station). js/radio-hosts.js puts
 * them on air between songs; tools/radio-test.mjs checks every one.
 *
 *   R.add({ host, kind, when, adult }, [bit, bit, ...])
 *
 * A bit is one thing said on air: a string (the host says it) or a list of
 * [who, text] lines (a sketch, a call-in, an argument), or { say, when, adult }
 * to give one bit its own conditions. `who` is a host key (rex, del, benji,
 * shaz, vern, sable) or a voice key (ad, adw, fast, man, man2, woman, woman2).
 * Stage directions go in brackets: (sighs) is shown in the caption, not spoken.
 *
 * Kinds: ident, intro (the next song), outro (the last one), link (anything),
 * weather, time, traffic (the player's chases, crashes and rampages), vehicle,
 * district, fair, story (after a story job), mp (online: other players),
 * ad, callin, news, competition, horoscope, advice, dedication, argue.
 *
 * Placeholders (radio-hosts.js fills them; a bit whose placeholder has nothing
 * to fill it is not played):
 *   {title} {artist}       the song that just ended
 *   {next} {nextArtist}    the song about to start
 *   {time} {daypart}       "twenty past nine", "evening"
 *   {district} {road}      where the player is driving ("the Neon Strand": SPOKEN below)
 *   {car} {a_car} {make} {model}   the player's vehicle ("Aurel Peregrine", "an Aurel Peregrine")
 *   {speed}                its speed in words ("a hundred and forty")
 *   {stars}                the wanted level in words ("three")
 *   {player} {me}          online only: another player's name, the player's own (both filtered by the server)
 *
 * `when` (all must hold): night (true: 20:00–06:00), hours: [from, to], weather: [...], wanted (at
 * least), wantedMax, event (a recent 'crash', 'evaded', 'busted', 'wasted',
 * 'rampage', 'hitped', 'stunt', 'holdup', 'fair', 'explode', 'respray', 'boatrace', 'boatwreck',
 * 'tuned', 'jetpack', 'wingsuit'), cls /
 * kind / make / type (the vehicle), police (a police car), speed (km/h, at
 * least), district: [ids], after (a story job done), flag, mp (online with
 * others), offline.
 *
 * A story bit (`after`) is news: it plays for a while after that job is done
 * (radio-hosts.js NEWS_LIFE of play), then it is old news and stays off air.
 *
 * `adult: true` marks a bit that only works as a sex joke: Settings → Audio →
 * Radio language: Clean leaves it out. Clean bleeps every word SWEARS matches
 * (and masks it in the caption), so every swear word must be one of these.
 *
 * The rule (docs/dev/RADIO.md): swear as much as is funny, punch at power,
 * money and the characters; no slurs, no jokes at anyone for their race,
 * ethnicity, religion, disability, sexuality or gender identity, no real
 * people or brands, nothing sexual involving minors, no real tragedies.
 */
(function () {
  'use strict';

  const VH = window.VH;
  VH.Data = VH.Data || {};

  const R = (VH.Data.radio = {
    // Station index as VH.Radio: 0 Sunset Drive, 1 Pulse, 2 Harbor Heat. `hours`: on air from–to (24 h).
    hosts: {
      rex: { id: 'dj_rex', station: 0, hours: [6, 20], color: '#ffb35c' },
      del: { id: 'dj_del', station: 0, hours: [20, 6], color: '#c9a2ff' },
      benji: { id: 'dj_benji', station: 1, color: '#ff4f8b' },
      shaz: { id: 'dj_shaz', station: 1, color: '#7ff0d6' },
      vern: { id: 'dj_vern', station: 2, color: '#e0c07a' },
      sable: { id: 'dj_sable', station: 2, color: '#8fb8ff' },
    },
    // The other voices: callers and the people who read the adverts.
    voices: {
      ad: { id: 'rv_ad', name: 'Advert', color: '#d0d4dc', voice: { gender: 'male', pitch: 0.82, rate: 1.08 } },
      adw: { id: 'rv_adw', name: 'Advert', color: '#d0d4dc', voice: { gender: 'female', pitch: 1.08, rate: 1.08 } },
      fast: { id: 'rv_fast', name: 'Small print', color: '#9aa1ad', voice: { gender: 'male', pitch: 1.05, rate: 1.5 } },
      man: { id: 'rv_man', name: 'Caller', color: '#b8e07a', voice: { gender: 'male', pitch: 1.02, rate: 1.05 } },
      man2: { id: 'rv_man2', name: 'Caller', color: '#e0b87a', voice: { gender: 'male', pitch: 0.82, rate: 0.92 } },
      woman: { id: 'rv_woman', name: 'Caller', color: '#7ad0e0', voice: { gender: 'female', pitch: 1.1, rate: 1.06 } },
      woman2: { id: 'rv_woman2', name: 'Caller', color: '#e07ab8', voice: { gender: 'female', pitch: 0.9, rate: 0.94 } },
    },
    // Every swear word on the radio (Clean bleeps these). Whole words only, listed form by form, so
    // innocent words never match (cockpit, title, Breakwater Arsenal, door knobs are never said).
    SWEARS: /\b(?:mother)?fuck(?:s|ed|er|ers|ing|ings|in|wit|wits|face|faces|head|heads|load|ton|tons|off)?\b|\b(?:bull|horse|dip)?shit(?:s|ty|ter|ters|ting|head|heads|heap|heaps|hole|holes|show|shows|bag|bags|e|faced|stain|stains|load|loads|-?scared)?\b|\bbollocks(?:ed)?\b|\bwank(?:s|er|ers|ing|ed|y|stain|stains|sock|socks|ish)?\b|\bdick(?:s|head|heads|ish)?\b|\barse(?:s|d|hole|holes|wipe|wipes)?\b|\bpiss(?:es|ed|ing|er|take|head|heads|-?poor|-?up|-?ups)?\b|\bbastard(?:s|ry)?\b|\bbellend(?:s)?\b|\btwat(?:s|ted|ting)?\b|\btosser(?:s)?\b|\bknob(?:head|heads|end|ends)?\b|\bcock(?:s|womble|wombles|up|-up|-ups)?\b|\bprick(?:s)?\b|\btits\b|\btitties\b|\bbugger(?:s|ed|ing|y)?\b|\bshag(?:s|ged|ging|ger|gers)?\b|\bjizz\b|\bballbag(?:s)?\b|\bnutsack(?:s)?\b|\bgoddamn(?:ed)?\b|\bshat\b/gi,
    bits: [],
    // How a host says a district whose map name doesn't read right mid-sentence ("near the Neon Strand").
    SPOKEN: { neonstrand: 'the Neon Strand', thebowl: 'the Bowl', outskirts: 'the Outskirts', saltmarsh: 'the Saltmarsh docks' },
    // The story's own radio lines (story-extras.js A.radio, from before the hosts) share the hosts' pools.
    // Matched by how a line starts: `when` gives it conditions like a bit's (so "It's three a.m." waits for
    // three a.m.), `news: true` makes a story line age like the hosts' story bits.
    OLD: [
      ["The moon's out over Harbor Point", { when: { weather: ['clear', 'cloudy'] } }],
      ["Word is there was a race on Heron last night", { news: true }],
      ["It's three a.m., night drivers", { when: { hours: [2.5, 3.5] } }],
      ['Hydrate, Vicehaven! It\'s thirty-four degrees', { when: { weather: ['clear', 'cloudy'], hours: [10, 18] } }],
      ['Pelican Home Equity got robbed', { news: true }],
      ['Somebody parked a police cruiser under the Beacon', { news: true }],
      ["Harbor Heat. It's Sable. The city's quiet tonight", { when: { hours: [18, 6] } }],
      ['Cops say they lost an evidence box last night', { news: true }],
      ['Heads up, Old Market: Halberd trucks on Tannery tonight', { when: { hours: [12, 2] } }],
      ['Lot of sirens down at Pier 9 last night', { when: { hours: [5, 12] }, news: true }],
    ],
  });

  /** Add bits: R.add({ host, kind, when, adult }, [string | [[who, text], ...] | { say, when, adult }]). */
  R.add = function (o, list) {
    for (const item of list) {
      let say = item;
      let when = o.when || null;
      let adult = !!o.adult;
      if (item && !Array.isArray(item) && typeof item === 'object') {
        say = item.say;
        if (item.when) when = Object.assign({}, o.when || {}, item.when);
        if (item.adult) adult = true;
      }
      const lines = typeof say === 'string' ? [[o.host, say]] : say.map((l) => [l[0], l[1]]);
      R.bits.push({ host: o.host || null, kind: o.kind, lines, when, adult });
    }
  };
})();
