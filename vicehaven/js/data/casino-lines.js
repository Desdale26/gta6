/*
 * data/casino-lines.js — who says what at the Gilded Gull and in the heist
 * on it, "The Gilded Cage" (WILD, 3.3): Dolores Finch, the crew, the floor
 * staff. casino-heist.js plays them through the game's dialogue (voices from
 * data/voice-cast.js PEOPLE: gg_*). Lines are [speaker, text]; a list of
 * lines is said in order. Adult audience: crude where it's funny, never cruel.
 */
(function () {
  'use strict';

  const VH = window.VH;
  VH.Data = VH.Data || {};

  // The crew Jay can hire: three of each, cheapest and roughest first. cut: their share of the take.
  const CREW = {
    driver: [
      { id: 'kenny', name: 'Kenny "Wheelspin" Doyle', short: 'Kenny', cut: 0.05, skill: 1, speaker: 'gg_kenny', blurb: 'Quick, loud and cheap. Once drove the wrong way down the Causeway for a bet, and won.' },
      { id: 'lupe', name: 'Lupe Navarro', short: 'Lupe', cut: 0.1, skill: 2, speaker: 'gg_lupe', blurb: 'Rally driver gone bad. Knows every alley on the island and most of the coppers by name.' },
      { id: 'tex', name: 'Tex Delaney', short: 'Tex', cut: 0.15, skill: 3, speaker: 'gg_tex', blurb: 'Thirty years of stunt work and not one ticket that stuck. Expensive. Worth it.' },
    ],
    hacker: [
      { id: 'norris', name: 'Norris "Byte" Pell', short: 'Byte', cut: 0.05, skill: 1, speaker: 'gg_norris', blurb: 'Taught himself in his mum\'s spare room. Still lives there. Short camera loops.' },
      { id: 'juno', name: 'Juno Park', short: 'Juno', cut: 0.1, skill: 2, speaker: 'gg_juno', blurb: 'Built half the Strand\'s security systems, then got stiffed on the invoice.' },
      { id: 'odette', name: 'Odette "Ghost" Vane', short: 'Ghost', cut: 0.16, skill: 3, speaker: 'gg_odette', blurb: 'Nobody has ever met her. Long loops, wide windows, never misses.' },
    ],
    gunman: [
      { id: 'dougie', name: 'Dougie Haggard', short: 'Dougie', cut: 0.04, skill: 1, speaker: 'gg_dougie', blurb: 'Enthusiastic. Can\'t hit a barn. Carries his own bag and nothing else.' },
      { id: 'carmen', name: 'Carmen Vale', short: 'Carmen', cut: 0.09, skill: 2, speaker: 'gg_carmen', blurb: 'Ex-close protection. Calm, accurate, carries an extra bag out.' },
      { id: 'boone', name: 'Hank "Sarge" Boone', short: 'Sarge', cut: 0.14, skill: 3, speaker: 'gg_boone', blurb: 'Twenty years in uniform, ten out of it. A walking tank. Two extra bags.' },
    ],
  };

  const L = {
    // Dolores's first text, once Jay has been on the floor and his Rep is high enough.
    invite: 'You\'ve been seen at my old tables. Lantana Lock-Ups on Lantana Avenue, unit 9. Come alone and bring your brain. — D.',
    // The first visit to the lock-up.
    intro: [
      ['gg_dolores', 'Jay Mercer. Getaway driver, prodigal son, terrible at blackjack. Sit down.'],
      ['jay', 'Who are you?'],
      ['gg_dolores', 'Dolores Finch. Twenty-two years running the pit at the Gilded Gull. Then they replaced me with a spreadsheet and a man called Brent.'],
      ['gg_dolores', 'Under that floor is a vault with more cash in it than this island has seen since the bridge went up. I know every camera, every guard and every lock.'],
      ['jay', 'And you want it.'],
      ['gg_dolores', 'I want them to notice I\'m gone. The money\'s a bonus. Three jobs to get ready, a crew, and then we take the lot. Ten per cent is mine.'],
      ['gg_dolores', 'The board\'s there. Pick a job.'],
    ],
    // Prep 1: the keycard and the uniform.
    insideStart: [
      ['gg_dolores', 'Brent Kowalczyk. Night supervisor. Drinks at the Moonwave on the Strand after his shift, then walks to his car like a man who\'s never been mugged.'],
      ['gg_dolores', 'His keycard and his uniform. Follow him, keep back, and when he\'s alone, put him to sleep. Don\'t let him see you coming.'],
    ],
    insideGlance: ['(over his shoulder) Hm?', '(looking round) Somebody there?', '(muttering) Getting paranoid, Brent.'],
    insideSpotted: [['gg_brent', 'Hey! HEY! I know what you are! Security! SECURITY!']],
    insideKO: [['jay', '(quietly) Night, Brent.']],
    insideGot: [['gg_dolores', 'That\'s the card. Bring it here, and the uniform. Try not to get blood on the collar.']],
    insideDone: [['gg_dolores', 'Lovely. He\'ll wake up in a car park with a headache and no idea. They\'ll blame the Moonwave\'s cocktails.']],
    // Prep 2: the getaway.
    wheelsCar: [
      ['gg_dolores', 'A Peregrine. Aurel\'s finest. One lives in a garage in Paloma Heights belonging to a man who owes me money and manners.'],
      ['gg_dolores', 'He has guards. They have guns. Bring it here in one piece.'],
    ],
    wheelsHeli: [
      ['gg_dolores', 'A Sparrow from the flying club at Paloma Field. The mechanics sleep in the hangar. Mostly.'],
      ['gg_dolores', 'Put it on the Gilded Gull\'s roof. The pad\'s booked for a "corporate client". That\'s you.'],
    ],
    wheelsCarDone: [['gg_dolores', 'Not a scratch. Well. Not many. The driver will have it waiting on the night.']],
    wheelsHeliDone: [['gg_dolores', 'On the pad. Nobody looks at a helicopter on a casino roof. Come back down; the staff lift\'s yours for once.']],
    // Prep 3: casing the floor.
    eyesStart: [
      ['gg_dolores', 'I need fresh pictures: the cameras on the floor and the keypad on the staff door. They move things about when nobody\'s looking.'],
      ['gg_dolores', 'Walk in like a punter. Take your photos when security isn\'t looking at you. If they ask, you\'re a tourist. You look like one.'],
    ],
    eyesSnap: ['Got it.', 'Click.', 'That\'s one.', 'Lovely.'],
    eyesWarn: [['gg_guard', 'Sir? No photography on the floor, please.']],
    eyesOut: [['gg_guard', 'Right, that\'s enough. Out. Now. Don\'t come back tonight.']],
    eyesDone: [['gg_dolores', 'They moved the camera over the cage. Cheeky. Bring me the pictures.']],
    eyesHome: [['gg_dolores', 'Good. I know that room better than my own kitchen again.']],
    // The board.
    boardReady: [['gg_dolores', 'That\'s everything. Pick your crew, pick your way in, and tell me when.']],
    boardCooldown: 'They\'re still counting what we took. Lie low; I\'ll call when the vault\'s fat again.',
    // The finale.
    goQuiet: [
      ['gg_dolores', 'Two-thirty in the morning. Uniform on, card\'s live. Nobody looks twice at a man in a cheap suit with a clipboard face.'],
      ['gg_dolores', 'In through the dock, up the staff lift, loop the cameras from the security office. Then down to the vault and fill your boots.'],
    ],
    goLoud: [
      ['gg_dolores', 'Two-thirty in the morning, and you\'ve chosen violence. Charge on the dock door, through the vault level, drill the big door, grab and go.'],
      ['gg_dolores', 'The police will come. Be gone before they bring friends.'],
    ],
    // Crew, by role and moment: { id: [lines] } (a random one each time).
    crew: {
      kenny: { start: ['Engine\'s warm! Engine\'s always warm! I\'ve had four Red Thunders.', 'I\'m parked on Paloma Way. Mostly on the pavement.'], out: ['GET IN! I\'ve got a bad feeling and it\'s my bladder.'], done: ['That was mental! Can we do it again? Not tonight. I need a wee.'] },
      lupe: { start: ['Car\'s round the side. I know three ways off this island and two of them are illegal.'], out: ['In. Belt on. Don\'t touch the radio.'], done: ['Smooth. Like I said it would be.'] },
      tex: { start: ['I\'ve done this a hundred times in films. The real thing pays better and nobody yells cut.'], out: ['Hold onto something you love, son.'], done: ['Not bad for an old man. Not bad for anyone.'] },
      norris: { hack: ['Right, right, I\'m in. I think. Is it the green one? It\'s the green one.', 'The loop\'s not long, yeah? Don\'t stop to look at stuff.'], gate: ['Gate\'s... yes! Open! I did that!'] },
      juno: { hack: ['Cameras are mine. You\'ve got a few minutes of everybody watching an empty corridor.'], gate: ['Gate\'s open. I wrote that firmware, by the way.'] },
      odette: { hack: ['Loop is running. Take your time. Not too much.'], gate: ['Gate. Open. Move.'] },
      dougie: { start: ['I brought sandwiches! And a gun. Mostly sandwiches.'], fight: ['Eat lead! Missed. Eat MORE lead!', 'I hit something! Was that them?'], done: ['We\'re rich! Are we rich? How rich?'] },
      carmen: { start: ['Stay behind cover and let me work.'], fight: ['Two on the left. Handled.', 'Reloading. Cover me.'], done: ['Clean enough.'] },
      boone: { start: ['Let\'s go to work, son.'], fight: ['Contact! Put your heads down!', 'Is that all the Gull\'s got? I\'ve been shot harder by my ex-wife.'], done: ['Mission accomplished. Drinks are on the kid.'] },
    },
    hackWin: [['gg_dolores', 'Cameras are looping and the time lock\'s off. The clock\'s ticking: go.']],
    hackFail: [['gg_dolores', 'Locked out. Wait for it to reset and try again, gently.']],
    loopLow: [['gg_dolores', 'Loop\'s nearly done. Move!']],
    loopGone: [['gg_dolores', 'The loop\'s finished and they\'ve seen you. It\'s noisy from here. Get out!']],
    suspicious: ['(to himself) Haven\'t seen you before...', 'Oi. Who\'s your supervisor?', 'You lost, mate?'],
    alarmQuiet: [['gg_guard', 'Intruder in the vault level! Lock it down!']],
    breach: [['gg_dolores', 'That woke the neighbours. Move!']],
    drill: [['gg_dolores', 'Steady on the drill. Too hard and it jams.']],
    drillJam: ['Jammed! Ease off!', 'It\'s overheating!'],
    drillDone: [['gg_dolores', 'It\'s through! Get in there!']],
    vaultOpen: [['gg_dolores', 'Look at that. Twenty-two years I walked past that door. Fill the bags.']],
    bagsFull: [['gg_dolores', 'Bags are full. Out, now, before greed gets you nicked.']],
    escape: [['gg_dolores', 'Lose the police and bring it to the lock-up. Not straight here, you lunatic.']],
    home: [['gg_dolores', 'Look at it. Count it twice. Then go and buy something stupid.']],
    failed: [['gg_dolores', 'Well. That was a disaster. The board\'s still up. When you\'re ready.']],
  };

  // Floor staff, for casino.js (the host, the guards, the croupiers, the bar): a line each, picked at random.
  const FLOOR = {
    host: ['Welcome to the Gilded Gull.', 'Good evening, sir.'],
  };

  VH.Data.casino = { CREW, L, FLOOR };
})();
