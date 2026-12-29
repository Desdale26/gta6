/*
 * data/radio-sky.js — the hosts on the wingsuit and Dr Ferrante's rocket pack (skysports.js).
 *
 * The rocket pack's hint (it is in a crate under the Paloma Observatory's dome: the Cloudbreak
 * noticeboard says so too), and lines for a wingsuit flight or a jetpack seen over the city
 * (radio-hosts.js events 'wingsuit' and 'jetpack'). Format: radio-core.js.
 */
(function () {
  'use strict';

  const R = window.VH.Data.radio;
  if (!R) return;

  // The hint: offline only (the rocket pack is in the story game).
  R.add({ host: 'vern', kind: 'link', when: { offline: true } }, [
    "Up at the Paloma Observatory there's a scientist, Dr Ferrante, who's built a rocket pack. A real one. Says somebody's nicked it. Nobody's nicked it, Ida. It's in a crate under your own dome. My cousin does the boiler up there. He's seen it. If one of you goes up and borrows it, I never said a word. A seagull told you.",
  ]);
  R.add({ host: 'rex', kind: 'link', when: { offline: true } }, [
    "Darling, the woman who runs the Paloma Observatory has lost a jet pack. Lost it. I lose earrings. Dr Ferrante loses rocket-powered aircraft. Apparently it's sitting in a crate right under her telescope, and she still can't find it. Genius is wasted on geniuses.",
  ]);
  R.add({ host: 'benji', kind: 'link', when: { offline: true } }, [
    [['benji', "Babes, the Paloma Observatory have put up a LOST poster. For a JETPACK."], ['shaz', "It's at Cloudbreak, on their noticeboard. Apparently it's in a crate under the dome the whole time."], ['benji', "So go and GET it! Somebody! Anybody! Film it!"]],
  ]);
  R.add({ host: 'del', kind: 'link', when: { offline: true } }, [
    "Quiet one tonight. Up on Paloma Heights the observatory's lit, and I'm told there's a rocket pack in a crate under the dome that nobody's using. Shame, really. Lovely night for it.",
  ]);

  // Seen over the city.
  R.add({ host: 'vern', kind: 'traffic' }, [
    { say: "Reports of a man flying over the city on a rocket. On a ROCKET. The council will tell you it's a weather balloon. Weather balloons don't do loop-the-loops over the bins, you lying bastards.", when: { event: 'jetpack' } },
    { say: "Someone's just come off a tower in one of them squirrel suits. Flying people. First it's the seagulls, now it's us. Who's next? The council? God help us.", when: { event: 'wingsuit' } },
  ]);
  R.add({ host: 'rex', kind: 'traffic' }, [
    { say: "Somebody is flying over Vicehaven on a jet pack, darlings. No licence, no helmet, no shame. I haven't been this jealous since my ex got the villa.", when: { event: 'jetpack' } },
    { say: "Somebody just leapt off a building in a wingsuit. Arms out, legs out, screaming the whole way. Sweetheart, I did the same thing at my second wedding.", when: { event: 'wingsuit' } },
  ]);
  R.add({ host: 'benji', kind: 'traffic' }, [
    { say: "Babes! There is a GUY! On a JETPACK! Over the CITY! The police are chasing him and they cannot go UP! Content! Absolute content!", when: { event: 'jetpack' } },
    { say: "Someone just went off a roof in a wingsuit, babes! Flying squirrel energy! That's a hundred and eighty k an hour of pure vibes!", when: { event: 'wingsuit' } },
  ]);
  R.add({ host: 'del', kind: 'traffic' }, [
    { say: "A listener's just rung in about a man with a rocket on his back over the rooftops. Calm down, caller. It's late. Some people just want to get home quicker.", when: { event: 'jetpack' } },
    { say: "Somebody's gliding over the city in a wingsuit tonight. Peaceful, that. Right up until the end.", when: { event: 'wingsuit' } },
  ]);
})();
