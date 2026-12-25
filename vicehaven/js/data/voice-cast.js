/*
 * data/voice-cast.js — who sounds like whom (docs/dev/VOICE-CAST.md lists the result).
 *
 *   VOICES   every voice the game knows by name: gender, age and accent, by the
 *            voice's own first name (the word after "Microsoft" or "Google"),
 *            never by the locale text ("English (Canada)" contains "ana").
 *            Edge's Online (Natural) voices, Windows' desktop voices, Chrome's
 *            Google voices, macOS / iOS voices. A voice not listed here has no
 *            known gender: it only takes a part when no known voice will do.
 *   HAND     the main and recurring characters, cast by hand to a named Edge
 *            natural voice (then alternatives, in order). Everyone else gets a
 *            voice from the pool of their gender and age.
 *   SAME     ids that are one person (Horne off duty is still Horne).
 *   PEOPLE   speakers who are not story characters (hold-ups, street
 *            encounters, the airport, the fair, dispatch, the chop shops).
 *   GROUPS   who talks together outside the story data (the story's jobs, the
 *            taxi fares and the radio stations are read from the data itself).
 *   FARES    each taxi fare's gender and age, from how the script describes them.
 *
 * VH.VoiceCast.cast(...) does the casting: once when the browser's voices
 * arrive (js/dialogue.js), never per line. tools/voice-test.mjs checks it with
 * Edge's, Chrome's, desktop-only and empty voice lists.
 */
(function () {
  'use strict';

  const VH = window.VH;
  VH.Data = VH.Data || {};

  // name → 'gender age accent'. gender m / f; age child (under 13), young (20s),
  // adult (30s-40s), mature (50+). The ages are how the voice sounds, by ear
  // of the voice's published description, not tested here (nobody can hear Edge).
  const VOICES = {
    // Microsoft Edge, Online (Natural): the ones the player has.
    andrew: 'm adult US', brian: 'm young US', christopher: 'm mature US', eric: 'm adult US', guy: 'm mature US',
    roger: 'm mature US', steffan: 'm young US', davis: 'm adult US', tony: 'm adult US', jason: 'm adult US',
    ryan: 'm adult GB', thomas: 'm mature GB', william: 'm adult AU', liam: 'm young CA', connor: 'm young IE',
    prabhat: 'm adult IN', chilemba: 'm adult KE', abeo: 'm adult NG', elimu: 'm adult TZ', mitchell: 'm young NZ',
    james: 'm adult PH', wayne: 'm adult SG', luke: 'm adult ZA', sam: 'm young HK',
    aria: 'f adult US', ava: 'f adult US', emma: 'f young US', jenny: 'f adult US', michelle: 'f mature US',
    ana: 'f child US', libby: 'f young GB', sonia: 'f mature GB', maisie: 'f child GB', natasha: 'f adult AU',
    clara: 'f adult CA', emily: 'f young IE', neerja: 'f adult IN', asilia: 'f adult KE', ezinne: 'f adult NG',
    molly: 'f young NZ', rosa: 'f young PH', luna: 'f young SG', imani: 'f adult TZ', leah: 'f adult ZA', yan: 'f young HK',
    nancy: 'f adult US', sara: 'f young US', jane: 'f adult US', amber: 'f young US', ashley: 'f young US', cora: 'f adult US',
    elizabeth: 'f adult US', monica: 'f adult US', bella: 'f young GB', hollie: 'f young GB', olivia: 'f young GB',
    abbi: 'f young GB', alfie: 'm young GB', elliot: 'm young GB', ethan: 'm young GB', noah: 'm young GB', oliver: 'm adult GB',
    // Windows desktop voices (the old robotic ones: only when there is nothing better).
    david: 'm adult US', mark: 'm adult US', zira: 'f adult US', hazel: 'f adult GB', george: 'm adult GB', susan: 'f adult GB',
    catherine: 'f adult AU', linda: 'f adult CA', richard: 'm adult CA', heera: 'f adult IN', ravi: 'm adult IN', sean: 'm adult IE',
    eva: 'f adult US',
    // macOS / iOS.
    alex: 'm adult US', samantha: 'f adult US', victoria: 'f adult US', fred: 'm mature US', daniel: 'm adult GB', karen: 'f adult AU',
    moira: 'f adult IE', tessa: 'f adult ZA', fiona: 'f adult GB', rishi: 'm adult IN', veena: 'f adult IN', tom: 'm adult US',
    allison: 'f adult US', zoe: 'f young US', serena: 'f adult GB', kate: 'f adult GB', lee: 'm adult AU', evan: 'm adult US',
    nathan: 'm young US', joelle: 'f young US', noelle: 'f young US', aaron: 'm adult US', nicky: 'f young US', arthur: 'm mature GB',
    martha: 'f mature GB', gordon: 'm adult AU', eddy: 'm adult US', flo: 'f adult US', grandma: 'f mature US', grandpa: 'm mature US',
    reed: 'm adult US', rocko: 'm adult US', sandy: 'f adult US', shelley: 'f adult US', kathy: 'f adult US', ralph: 'm adult US',
    agnes: 'f adult US', bruce: 'm adult US', vicki: 'f adult US', junior: 'm child US', princess: 'f child US',
    // Amazon Polly (some reader extensions).
    salli: 'f adult US', joanna: 'f adult US', kendra: 'f adult US', kimberly: 'f adult US', ivy: 'f child US', matthew: 'm adult US',
    justin: 'm child US', kevin: 'm child US', joey: 'm adult US', amy: 'f adult GB', russell: 'm adult AU', nicole: 'f adult AU',
    raveena: 'f adult IN', aditi: 'f adult IN', geraint: 'm adult GB',
  };
  // Chrome's network voices are named by language, not by person.
  const GOOGLE = { 'google us english': 'f adult US', 'google uk english female': 'f adult GB', 'google uk english male': 'm adult GB' };
  // macOS joke voices: never cast (Albert is one too: a croaking old man, not a voice).
  const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical)\b/i;
  // The 1980s MacinTalk voices and the Eloquence ones (macOS, iOS, ChromeOS): known
  // men and women, but robotic. Left out whenever four or more other English voices
  // (with a man and a woman among them) are there.
  const ROBOTIC = /^(fred|junior|kathy|ralph|princess|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)$/;

  // ----------------------------------------------------------------- the cast
  // Edge natural voices, by hand: [first choice, then alternatives]. Accents come
  // from the script where it gives one; otherwise from who the person is (a
  // Vicehaven local sounds American or Canadian, a visitor or an old immigrant
  // may not). docs/dev/VOICE-CAST.md has the reasons.
  const HAND = {
    // The main story.
    jay: ['Andrew', 'Brian', 'Eric'],
    augie: ['Guy', 'Christopher', 'Roger'],
    mae: ['Ava', 'Jenny', 'Emma'],
    noor: ['Emma', 'Libby', 'Molly'],
    dex: ['Eric', 'Andrew', 'Steffan'],
    teo: ['Brian', 'Liam', 'Steffan'],
    rhea: ['Michelle', 'Sonia', 'Natasha'],
    ansel: ['Christopher', 'Abeo', 'Luke'],
    calder: ['Aria', 'Clara', 'Natasha'],
    lefty: ['Sonia', 'Michelle', 'Leah'],
    solace: ['Natasha', 'Leah', 'Imani'],
    iggy: ['Thomas', 'Roger', 'William'],
    horne: ['Roger', 'Guy', 'William'],
    birdie: ['Ana', 'Maisie'],
    voss: ['Thomas', 'Christopher', 'Ryan'],
    rourke: ['Ryan', 'Eric', 'William'],
    priya: ['Neerja', 'Jenny', 'Clara'],
    walt: ['Thomas', 'William', 'Roger'],
    lourdes: ['Michelle', 'Jenny', 'Aria'],
    wick: ['Mitchell', 'Liam', 'Sam'],
    ilunga: ['Chilemba', 'Elimu', 'Abeo'],
    duke: ['Roger', 'Thomas', 'Chilemba'],
    oyelaran: ['Ezinne', 'Imani', 'Asilia'],
    pruitt: ['Christopher', 'Guy', 'Ryan'],
    garza: ['James', 'Mitchell', 'Ryan'],
    hollis: ['James', 'Ryan', 'Eric'],
    blackwood: ['Jenny', 'Aria', 'Natasha'],
    marcus: ['Abeo', 'Luke', 'Andrew'],
    dot: ['Michelle', 'Sonia', 'Aria'],
    tasha: ['Libby', 'Emma', 'Emily'],
    gus: ['Thomas', 'Guy', 'Roger'],
    nana_lu: ['Sonia', 'Imani', 'Michelle'],
    tommy: ['Connor', 'Sam', 'Mitchell'],
    sami: ['Roger', 'Christopher', 'Guy'],
    rafi: ['Connor', 'Liam', 'Mitchell'],
    kostya: ['Elimu', 'William', 'Christopher'],
    deb: ['Leah', 'Natasha', 'Clara'],
    otto: ['Roger', 'Guy', 'William'],
    leon: ['Wayne', 'James', 'Ryan'],
    otis: ['Roger', 'Christopher', 'Guy'],
    mars: ['Imani', 'Ezinne', 'Asilia'],
    lowtide: ['Sam', 'Connor', 'Mitchell'],
    tuli: ['James', 'Wayne', 'Luke'],
    saff: ['Molly', 'Emily', 'Emma'],
    veronika: ['Sonia', 'Natasha', 'Clara'],
    pinch: ['Molly', 'Luna', 'Libby'],
    kid_ola: ['Maisie', 'Ana'],
    kid_jojo: ['Ana', 'Maisie'],
    // Chasing the Firecrest.
    pip: ['Emily', 'Molly', 'Emma'],
    milo: ['Ana', 'Maisie'],
    dougie: ['Maisie', 'Ana'],
    prof_quill: ['Ryan', 'Thomas', 'William'],
    june: ['Jenny', 'Clara', 'Aria'],
    toby: ['Roger', 'Thomas', 'William'],
    dess: ['Michelle', 'Leah', 'Sonia'],
    odie: ['Michelle', 'Sonia', 'Imani'],
    dash: ['William', 'Ryan', 'Mitchell'],
    leo: ['Eric', 'Steffan', 'Ryan'],
    ottoline: ['Aria', 'Natasha', 'Clara'],
    hob: ['Thomas', 'Roger', 'Luke'],
    chet: ['Christopher', 'Guy', 'Eric'],
    monty: ['Guy', 'Eric', 'Ryan'],
    fenella: ['Libby', 'Clara', 'Natasha'],
    kit: ['Natasha', 'Neerja', 'Emma'],
    teddy: ['Brian', 'Liam', 'Steffan'],
    clem: ['Guy', 'Christopher', 'Thomas'],
    lorna: ['Sonia', 'Michelle', 'Natasha'],
    ines: ['Sonia', 'Michelle', 'Imani'],
    rosa: ['Luna', 'Yan', 'Emma'],
    gully: ['Mitchell', 'Sam', 'Liam'],
    benny: ['Abeo', 'Chilemba', 'Elimu'],
    plum: ['Roger', 'Thomas', 'Christopher'],
    gs_staff: ['Ryan', 'James', 'Mitchell'],
    airport_pa: ['Sonia', 'Libby', 'Natasha'],
    // On air (AIR): cast after everyone above, each to a voice of their own that
    // nobody with a real part in the story has (Edge has too few American voices
    // to keep the radio American as well: Vicehaven's radio is a mixed bunch).
    // Police dispatch, the radio's hosts (radio-core.js), adverts, small print,
    // callers, and odd-job dispatch.
    DISPATCH: ['Clara', 'Jenny', 'Aria'],
    dj_rex: ['Liam', 'Connor', 'James'],
    dj_del: ['Leah', 'Imani', 'Natasha'],
    dj_benji: ['Steffan', 'Mitchell', 'Connor'],
    dj_shaz: ['Molly', 'Luna', 'Yan'],
    dj_vern: ['Luke', 'Elimu', 'Chilemba'],
    dj_sable: ['Abeo', 'Chilemba', 'Elimu'],
    rv_ad: ['Wayne', 'Connor', 'Elimu'],
    rv_adw: ['Rosa', 'Yan', 'Luna'],
    rv_fast: ['Sam', 'Connor', 'Prabhat'],
    rv_man: ['Prabhat', 'Elimu', 'Connor'],
    rv_man2: ['Elimu', 'Connor', 'James'],
    rv_woman: ['Asilia', 'Imani', 'Yan'],
    rv_woman2: ['Imani', 'Yan', 'Luna'],
    oj_dispatch: ['Luna', 'Yan', 'Imani'],
  };

  // Ages the character data leaves out (from the script and the radio files' notes).
  const AGES = {
    ruth: 68, otis: 62, moody: 50, leon: 44, tavish: 38, lou_buckley: 33, ray_buckley: 29, dimples: 31,
    kostya: 50, deb: 45, preston: 28, barnaby: 66, veronika: 40, mona: 25, jolie: 22, tollbooth: 35, priscilla: 34, nico: 26,
    dj_rex: 52, dj_del: 50, dj_benji: 29, dj_shaz: 32, dj_vern: 60, dj_sable: 42, radio_dj: 29, halberd_guard: 35, cop: 35,
  };

  // One person, several ids: they share the voice.
  const SAME = { horne_golf: 'horne', horne_robe: 'horne', radio_dj: 'dj_benji' }; // radio_dj: Benji on Pulse (story-act1.js)

  // Speakers that are not story characters: gender, age (years), and a name for
  // the few nobody else registers.
  const PEOPLE = {
    DISPATCH: { gender: 'female', age: 40 },
    oj_dispatch: { gender: 'female', age: 35 },
    airport_pa: { gender: 'female', age: 40 },
    airport_security: { gender: 'female', age: 35 },
    cabin_crew: { gender: 'female', age: 30 },
    cabin_crew2: { gender: 'male', age: 32 },
    barker: { gender: 'male', age: 50 },
    attendant: { gender: 'female', age: 25 },
    clerk_m: { gender: 'male', age: 30 },
    clerk_f: { gender: 'female', age: 28 },
    shopper_m: { gender: 'male', age: 40 },
    shopper_f: { gender: 'female', age: 40 },
    guard: { gender: 'male', age: 45 },
    st_victim: { gender: 'female', age: 30 },
    st_mugger: { gender: 'male', age: 25 },
    st_driver: { gender: 'female', age: 40 },
    st_racer: { gender: 'male', age: 22 },
    st_guard: { gender: 'male', age: 45 },
    st_owner: { gender: 'male', age: 50 },
    st_thief: { gender: 'male', age: 25 },
    st_tourist: { gender: 'female', age: 35 },
    passenger: { gender: 'either', age: 40 },
    passenger2: { gender: 'either', age: 30 },
    // The chop shops (chopshops.js MECHANICS) talk under their own names.
    Gus: { gender: 'male', age: 55, name: 'Gus', color: '#c9b37a' },
    Nadia: { gender: 'female', age: 35, name: 'Nadia', color: '#7ad0c9' },
    Pete: { gender: 'male', age: 30, name: 'Pete', color: '#a7b8e0' },
    // The Gilded Gull and the Gilded Cage (casino.js, casino-heist.js; data/casino-lines.js).
    gg_dolores: { gender: 'female', age: 63, name: 'Dolores', color: '#ffd66a' },
    gg_host: { gender: 'male', age: 50, name: 'The host', color: '#e8d6a8' },
    gg_guard: { gender: 'male', age: 40, name: 'Security', color: '#b8c4d8' },
    gg_croupier: { gender: 'female', age: 30, name: 'Croupier', color: '#9fe8de' },
    gg_brent: { gender: 'male', age: 38, name: 'Brent', color: '#c8d0e0' },
    gg_kenny: { gender: 'male', age: 24, name: 'Kenny', color: '#ff9a5a' },
    gg_lupe: { gender: 'female', age: 32, name: 'Lupe', color: '#ff7ab0' },
    gg_tex: { gender: 'male', age: 60, name: 'Tex', color: '#e8b06a' },
    gg_norris: { gender: 'male', age: 26, name: 'Byte', color: '#7ad7ff' },
    gg_juno: { gender: 'female', age: 34, name: 'Juno', color: '#a0f0c0' },
    gg_odette: { gender: 'female', age: 40, name: 'Ghost', color: '#c8b0ff' },
    gg_dougie: { gender: 'male', age: 30, name: 'Dougie', color: '#d8e070' },
    gg_carmen: { gender: 'female', age: 36, name: 'Carmen', color: '#ff8a8a' },
    gg_boone: { gender: 'male', age: 52, name: 'Sarge', color: '#b0c890' },
  };

  // Who talks together outside the jobs (Jay is in every one).
  const GROUPS = [
    ['jay', 'clerk_m', 'clerk_f', 'shopper_m', 'shopper_f', 'guard'],
    ['jay', 'st_victim', 'st_mugger', 'st_driver', 'st_racer', 'st_guard', 'st_owner', 'st_thief', 'st_tourist'],
    ['jay', 'airport_pa', 'airport_security', 'cabin_crew', 'cabin_crew2'],
    ['jay', 'barker', 'attendant'],
    ['jay', 'DISPATCH', 'cop', 'oj_dispatch'],
    ['jay', 'passenger', 'passenger2', 'parrot'],
    ['jay', 'Gus', 'Nadia', 'Pete'],
    ['jay', 'gg_dolores', 'gg_host', 'gg_guard', 'gg_croupier', 'gg_brent', 'gg_kenny', 'gg_lupe', 'gg_tex', 'gg_norris', 'gg_juno', 'gg_odette', 'gg_dougie', 'gg_carmen', 'gg_boone'],
  ];

  // On air: heard over any job. The radio's hosts, adverts and callers talk whenever
  // Jay drives with the radio on, between anyone's lines; police dispatch whenever
  // the police are after him; odd-job dispatch over the radio's music. groups() adds
  // the radio's own; these talk from code, so here is how much each is heard (as
  // lines). They are cast first (after Jay), each to a voice of their own, and nobody
  // in the story with a real part (MINOR lines or more) takes one of their voices.
  const AIR = { DISPATCH: 120, oj_dispatch: 40 };
  const MINOR = 25;

  // Taxi fares (story-extras.js A.taxi, by name): gender (and gender2 for the
  // second passenger) and age, from the stage directions and what they say.
  // A fare not listed (or 'either') gets a gender at random, as before.
  const FARES = {
    'The cake': { gender: 'male', age: 45 }, // "on his knees", his ex-wife's wedding
    'Off shift': { gender: 'male', age: 35 }, // "a guy who shoves grandmas"
    'The breakup': { gender: 'female', gender2: 'male', age: 28 }, // "dump him"; "(beside her)"
    'The runaway': { gender: 'either', age: 12 }, // "(twelve, a hamster in a shoebox)"
    'The divorce': { gender: 'female', age: 45 }, // "you'll be a widow"
    'The flamingo': { gender: 'male', age: 32 }, // "a grown man in a flamingo costume"
    'Coins': { gender: 'male', age: 14 }, // a Lantern Kings kid
    'The preacher': { gender: 'male', age: 60 },
    'The port': { gender: 'male', age: 60 }, // twenty-two years on the cranes
    'The old house': { gender: 'female', age: 75 }, // "me and my Sol", forty years
    'The retired cop': { gender: 'male', age: 70 },
    'The deal': { gender: 'male', age: 50 }, // "(on his phone)"
    'Prom': { gender: 'male', gender2: 'female', age: 17 }, // a rented tux; sequins, "you ARE his dad"
    'Last fare': { gender: 'female', age: 78 }, // "an old woman, from St. Brigid's"
    'The architect': { gender: 'either', age: 60 },
    'First flight': { gender: 'male', age: 41 }, // "Forty-one years old", "I'm a grandad"
    'The film student': { gender: 'either', age: 21 },
  };

  // Settings → Gameplay → Test voices: short lines from the script.
  const TEST_LINES = [
    ['jay', "I'm not here for trouble. I'm here for a week."],
    ['mae', 'You came back. Of course you came back.'],
    ['augie', 'Slow is smooth, kid. Smooth is fast.'],
  ];

  // ------------------------------------------------------------- the voices
  /** What the game knows about one browser voice: { name, first, family, gender, age, accent, tier, natural, known }. */
  function info(v) {
    const name = String((v && v.name) || '');
    const lang = String((v && v.lang) || '').replace('_', '-');
    let rec = null;
    let first = '';
    const g = /^google\s/i.test(name) ? name.toLowerCase().replace(/\s+/g, ' ').trim() : '';
    if (g) {
      rec = GOOGLE[g] || null;
      first = g;
    } else {
      // "Microsoft Andrew Online (Natural) - English (United States)", "Samantha (Enhanced)",
      // and the long form "Microsoft Server Speech Text to Speech Voice (en-US, JennyNeural)".
      const m = /\([a-z]{2,3}-[A-Za-z]{2,4},\s*([A-Za-z]+?)(?:Multilingual)?Neural\)/i.exec(name) || /^(?:microsoft|apple|amazon)\s+([A-Za-z]+)/i.exec(name) || /^([A-Za-z]+)/.exec(name);
      first = m ? m[1].replace(/(multilingual|expressive)$/i, '').toLowerCase() : '';
      rec = (first && VOICES[first]) || null;
    }
    const novelty = !g && NOVELTY.test(name);
    const robotic = !g && ROBOTIC.test(first);
    // Natural (neural) voices: Edge's "Online (Natural)", Windows 11's local "(Natural)".
    const natural = /\(natural\)|\bneural\b|\bonline\b/i.test(name);
    const good = natural ? false : /\b(enhanced|premium|siri)\b/i.test(name) || !!g;
    const parts = rec ? rec.split(' ') : null;
    return {
      name,
      lang,
      first,
      family: (first || name) + '|' + lang.toLowerCase(),
      gender: parts ? (parts[0] === 'm' ? 'male' : 'female') : '',
      age: parts ? parts[1] : 'adult',
      accent: parts ? parts[2] : '',
      child: !!parts && parts[1] === 'child',
      known: !!parts,
      natural,
      novelty,
      robotic,
      multi: /multilingual|expressive/i.test(name),
      tier: natural ? 3 : good ? 2 : parts ? 1 : 0,
    };
  }

  const SCALE = { child: 0, young: 1, adult: 2, mature: 3 };
  /** Where a person sits on the voice age scale (0 child … 3 mature). */
  function ageTarget(age) {
    if (age == null || isNaN(age)) return 1.8;
    if (age <= 12) return 0;
    if (age < 20) return 1;
    if (age < 35) return 1.5;
    if (age < 55) return 2.3;
    return 3;
  }
  const isKid = (p) => p && p.age != null && p.age <= 12;

  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    return h;
  }

  /**
   * The voices the game will use, from the browser's list: English only, no
   * joke voices, one voice per speaker; natural voices only when there are
   * four or more of them, and no robotic ones when there are enough others.
   * Sorted by name, so the browser's order never matters.
   */
  function usable(list) {
    const all = [];
    for (const v of list || []) {
      if (!v || !/^en([-_]|$)/i.test(String(v.lang || ''))) continue;
      const i = info(v);
      if (i.novelty) continue;
      all.push({ v, i });
    }
    // One voice per speaker (Edge's Andrew and AndrewMultilingual are one man).
    const fam = new Map();
    for (const e of all) {
      const o = fam.get(e.i.family);
      const better = !o || e.i.tier > o.i.tier || (e.i.tier === o.i.tier && (o.i.multi && !e.i.multi || (o.i.multi === e.i.multi && e.i.name < o.i.name)));
      if (better) fam.set(e.i.family, e);
    }
    const one = [...fam.values()];
    const natural = one.filter((e) => e.i.natural);
    const plain = one.filter((e) => !e.i.robotic);
    const both = (l) => l.some((e) => e.i.gender === 'male') && l.some((e) => e.i.gender === 'female');
    const use = natural.length >= 4 ? natural : plain.length >= 4 && both(plain) ? plain : one;
    use.sort((a, b) => (a.i.name < b.i.name ? -1 : a.i.name > b.i.name ? 1 : 0));
    return { use, natural: natural.length, english: one.length };
  }

  /**
   * Cast everyone. people: { id: { gender, age } }; neighbours: Map(id → Set of
   * ids who talk with them); lines: { id: count } (who is cast first).
   * Returns { byId: Map(id → { v, i }), use, natural, english }.
   */
  function cast(list, people, neighbours, lines, air) {
    const pool = usable(list);
    const byId = new Map();
    const used = new Map(); // family → how many people
    const heard = new Map(); // family → { story, air, top }: lines said in it (top: the story speaker who says most)
    const ctx = { air: air || new Set(), lines: lines || {}, heard };
    const root = (id) => SAME[id] || id;
    const handIds = Object.keys(HAND);
    const ids = Object.keys(people).filter((id) => root(id) === id);
    // Jay first (he is in every scene), then everyone on air, then the story's hand-cast,
    // then everyone else by how much they say.
    const rank = (id) => {
      const k = handIds.indexOf(id);
      if (id === 'jay') return -2000;
      if (ctx.air.has(id)) return k >= 0 ? -1000 + k : 900;
      return k >= 0 ? k : 1000 + (1e6 - ((lines && lines[id]) || 0));
    };
    ids.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0));
    for (const id of ids) {
      const e = pick(pool.use, id, people[id], neighbours, byId, used, (HAND[id] || []), ctx);
      if (!e) continue;
      byId.set(id, e);
      used.set(e.i.family, (used.get(e.i.family) || 0) + 1);
      const h = heard.get(e.i.family) || { story: 0, air: 0, top: 0 };
      const n = said(ctx, id);
      if (ctx.air.has(id)) h.air += n;
      else {
        h.story += n;
        h.top = Math.max(h.top, n);
      }
      heard.set(e.i.family, h);
    }
    for (const id of Object.keys(people)) if (root(id) !== id && byId.has(root(id))) byId.set(id, byId.get(root(id)));
    return { byId, use: pool.use, natural: pool.natural, english: pool.english, used, heard, air: ctx.air, lines: ctx.lines };
  }

  /** How much one speaker says: their lines (and their other ids'), or what AIR gives for those who talk from code. */
  function said(ctx, id) {
    let n = (ctx.lines[id] || 0) + (AIR[id] || 0);
    for (const k of Object.keys(SAME)) if (SAME[k] === id) n += ctx.lines[k] || 0;
    return n;
  }

  /**
   * The best voice for one person, given who is cast already. ctx (from cast():
   * { air, lines, heard }) keeps the voices on air and the story's apart.
   */
  function pick(use, id, person, neighbours, byId, used, hand, ctx) {
    if (!use.length) return null;
    const p = person || {};
    const gender = p.gender === 'male' || p.gender === 'female' ? p.gender : '';
    const kid = isKid(p);
    const near = (neighbours && neighbours.get(id)) || null;
    // Jay is in nearly every scene: his voice is his alone wherever the pool allows.
    const jay = id !== 'jay' ? byId.get('jay') : null;
    const clash = (e) => {
      let n = jay && jay.i.family === e.i.family ? 1 : 0;
      if (near) for (const o of near) {
        const x = byId.get(SAME[o] || o);
        if (x && x.i.family === e.i.family) n++;
      }
      return n;
    };
    // Gender first: a known voice of their gender (a child voice for a child of either);
    // an unknown voice only when no known one fits; anybody at all as a last resort.
    const fits = (e) => e.i.known && (kid && e.i.child ? true : !gender || e.i.gender === gender) && (!e.i.child || kid);
    let cand = use.filter(fits);
    if (!cand.length) cand = use.filter((e) => !e.i.known);
    if (!cand.length) cand = use.filter((e) => !e.i.child || kid);
    if (!cand.length) cand = use;
    // On air (the radio, dispatch) and in the story: both are heard in the same drive.
    // Weighed by how much each side says, so the main cast and the hosts never meet.
    const onAir = !!(ctx && ctx.air.has(id));
    const mine = ctx ? Math.max(10, said(ctx, id)) : 0;
    const heard = (e) => (ctx && ctx.heard.get(e.i.family)) || null;
    const cross = (e) => {
      const h = heard(e);
      if (!h || !(onAir ? h.story : h.air)) return 0;
      const real = onAir ? h.top >= MINOR : mine >= MINOR;
      return Math.min(900, (mine * (onAir ? h.story : h.air)) / 200 + (real ? 60 : 0));
    };
    // Nobody with a real part in the story (MINOR lines or more) shares a voice with the air, by hand.
    const minor = (e) => !heard(e) || (onAir ? heard(e).top < MINOR : !heard(e).air || said(ctx, id) < MINOR);
    for (const name of hand) {
      const e = cand.find((x) => x.i.first === name.toLowerCase());
      if (e && !clash(e) && minor(e)) return e;
    }
    const want = ageTarget(p.age);
    let best = null;
    let bestS = Infinity;
    for (const e of cand) {
      // A minor part keeps off the voices the main cast make famous.
      const fame = !onAir && heard(e) ? Math.min(10, heard(e).story / 80) : 0;
      const s = clash(e) * 1000 + (3 - e.i.tier) * 40 + Math.abs(SCALE[e.i.age] - want) * (kid ? 30 : 20) + (used.get(e.i.family) || 0) * 4 + cross(e) + fame + (hash((p.seed || '') + id + e.i.family) % 1000) / 1000;
      if (s < bestS) {
        bestS = s;
        best = e;
      }
    }
    return best;
  }

  /**
   * Who talks with whom, read from the data: every story job (main, side, DLC),
   * each taxi fare, race, bounty and street job, each radio station (its hosts
   * and every caller and advert voice), plus GROUPS. Returns { neighbours, lines,
   * air }: air, everyone heard over any job (the radio's voices and AIR).
   */
  function groups(D) {
    const neighbours = new Map();
    const lines = {};
    const air = new Set(Object.keys(AIR));
    const add = (set) => {
      const ids = [...set].map((x) => SAME[x] || x);
      for (const a of ids) {
        if (!neighbours.has(a)) neighbours.set(a, new Set());
        for (const b of ids) if (a !== b) neighbours.get(a).add(b);
      }
    };
    // Inside a job everything is one group; above the jobs, each entry of a list
    // (a taxi fare, a race, a bounty) is a group of its own.
    const walk = (o, set, depth, job) => {
      if (!o || typeof o !== 'object' || depth > 40) return;
      if (Array.isArray(o)) {
        if (o.length >= 2 && o.length <= 3 && typeof o[0] === 'string' && typeof o[1] === 'string' && /^[A-Za-z][A-Za-z0-9_]*$/.test(o[0])) {
          // A line that is all stage direction is never heard: it doesn't count.
          if (o[0] !== 'caption' && /[A-Za-z0-9]/.test(o[1].replace(/\([^)]*\)/g, ''))) {
            set.add(o[0]);
            lines[o[0]] = (lines[o[0]] || 0) + 1;
          }
          return;
        }
        for (const x of o) {
          if (!job && x && typeof x === 'object' && !Array.isArray(x)) {
            const s = new Set();
            walk(x, s, depth + 1, Array.isArray(x.steps) || Array.isArray(x.lines) || Array.isArray(x.say));
            add(s);
          } else walk(x, set, depth + 1, job);
        }
        return;
      }
      // A job that sets the police on Jay has dispatch on the radio between its lines.
      if (job && (o.heat > 0 || o.loseHeat === true)) set.add('DISPATCH');
      for (const k of Object.keys(o)) {
        if (k === 'characters' || k === 'places' || k === 'recap' || k === 'texts' || k === 'factions') continue;
        const x = o[k];
        if (!job && x && typeof x === 'object' && !Array.isArray(x) && Array.isArray(x.steps)) {
          const s = new Set();
          walk(x, s, depth + 1, true);
          add(s);
        } else walk(x, set, depth + 1, job);
      }
    };
    const S = D && D.story;
    if (S) {
      const top = new Set();
      walk(S, top, 0, false);
      add(top);
      // The taxi's own speakers are 'passenger' and 'passenger2' (activities.js).
      for (const f of (S.activities && S.activities.taxi) || []) {
        const s = new Set(['jay', 'passenger', 'passenger2']);
        for (const l of f.lines || f) if (Array.isArray(l) && l[0] !== 'fare' && l[0] !== 'fare2' && l[0] !== 'caption') s.add(l[0]);
        add(s);
      }
      lines.passenger = lines.fare || 0;
      lines.passenger2 = lines.fare2 || 0;
    }
    const R = D && D.radio;
    if (R && R.hosts) {
      const extra = Object.keys(R.voices || {}).map((k) => R.voices[k].id);
      const st = {};
      for (const k of Object.keys(R.hosts)) (st[R.hosts[k].station] = st[R.hosts[k].station] || []).push(R.hosts[k].id);
      for (const k of Object.keys(st)) add(new Set(st[k].concat(extra)));
      for (const b of R.bits || []) for (const l of b.lines || []) {
        const h = R.hosts[l[0]] || (R.voices || {})[l[0]];
        const id = h ? h.id : l[0];
        lines[id] = (lines[id] || 0) + 1;
      }
      for (const k of Object.keys(R.hosts)) air.add(R.hosts[k].id);
      for (const id of extra) air.add(id);
    }
    // A flick of the dial or a siren: everyone on air can be heard in one drive.
    add(air);
    for (const g of GROUPS) add(new Set(g));
    return { neighbours, lines, air };
  }

  /** Gender and age of a taxi fare (activities.js). */
  function fare(name) {
    return FARES[name] || null;
  }

  VH.VoiceCast = { VOICES, GOOGLE, HAND, AGES, SAME, PEOPLE, GROUPS, AIR, MINOR, FARES, TEST_LINES, info, usable, cast, pick, groups, fare, ageTarget };
})();
