/*
 * data/dlc-act1a.js — "Chasing the Firecrest", ACT 1: LOT 17, first half
 * (d01 to d04).
 *
 * A banned teenager buys a dead man's storage unit (he isn't dead; he forgot
 * to pay) and finds a tin box: a starter key and a rhyme. A professor says
 * the car is at the bottom of the bay, his grandson says it's a water tower,
 * a newsreel runs at the drive-in while polite men in teal come for the film
 * can, and Jay spends a morning as Chet Valiant's stunt double so he can
 * take a weathervane.
 *
 * Loaded after dlc.js (the cast, the places, the factions). See
 * docs/DLC_BIBLE.md (sections 1, 4, 7, 11), docs/dlc/beats-act1.md and
 * docs/mission-format.md. No flags are set or read here. Riddles R1 to R3
 * are quoted word for word from the bible's table; each one is shown in
 * full and nobody answers it before the next job (or a full drive later).
 * Tallies: Pip says "Driver", Milo says "Mr Mercer"; comment cards 1 (d01),
 * 2 (d03), 3 (d04); scoreboard 1-0 plus a rusty tap (d02), then the bird
 * and a spur (d04); subscribers 41 (d02), 60 (d03).
 */
(function () {
  'use strict';

  const S = window.VH.Data.story;
  const D = (S.dlc = S.dlc || { id: 'dlc1', title: '', tagline: '', unlockAfter: '', acts: {}, characters: {}, places: {}, factions: {}, missions: [], side: [], texts: [] });

  // ------------------------------------------------------------ colours
  const DRIFTER_WHITE = 0xf1f0ea;
  const GS_TEAL = 0x13b5b1;
  const TV_PURPLE = 0x3b1558;
  const REX_GOLD = 0xd29a1c;
  const BUS_CREAM = 0xefe6d0;

  // ------------------------------------------------------------ helpers
  /** Pip's white race-shop hack, a Drifter with tiny sponsor stickers. Jay drives it; she's banned. */
  const pipCar = (at) => ({ spawnCar: 'pip_car', type: 'drifter', at, color: DRIFTER_WHITE, name: "Pip's Drifter" });
  /** A teal Guest Services Sovereign. */
  const gsCar = (id, at) => ({ spawnCar: id, type: 'sovereign', at, color: GS_TEAL });
  /** Somebody behind the wheel of a spawned car, driving to a place (or after a car Jay is in: then they ram). */
  const driver = (id, car, at, to, faction) => ({ id, faction: faction || 'guest_services', hostile: false, at, behavior: 'drive', car, to });
  /** d01's Guest Services drivers after Pip's Drifter: gentler than a later chase. */
  const gsEasy = (id, car) => Object.assign(driver(id, car, car, 'pip_car'), { hunt: { start: 4, ram: 7, back: 1.8 } });
  /** A riddle on a black screen, under one line saying where it was found. */
  const rhyme = (found, lines) => ({ blackout: [['caption', found]].concat(lines.map((l) => ['caption', l])) });

  // ------------------------------------------------------------ riddles
  // Dess's rhymes, word for word (docs/DLC_BIBLE.md, "The riddle chain").
  const R1 = ['I turned her left, I turned her right,', 'now I turn the water tight.', 'Climb the tin man, silver-grey,', 'and turn me home the other way.', 'And mind the road.'];
  const R2 = ['My bird flies where the cowboys play,', 'who never die at end of day.', "She's on a roof, she points the wind,", "she's never caught and never pinned.", 'And mind the road.'];
  const R3 = ['I kept her laps and kept her pace;', "now I keep the scholars' place.", 'Twelve on top and six below,', 'look behind the face I show.', 'And mind the road.'];

  // The text that starts it all (missions.js sends it when the DLC unlocks;
  // d01 shows it again as the job opens).
  const FIRST_TEXT = 'Driver wanted. One afternoon. Cash. Cinder Creek Storage. Bring a car with a big boot.';
  D.unlockText = D.unlockText || { from: 'pip', message: FIRST_TEXT };

  // =====================================================================
  // d01 — Lot 17
  // =====================================================================
  D.missions.push({
    id: 'd01_lot_17',
    act: 1,
    title: 'Lot 17',
    giver: 'pip',
    start: 'cinder_storage',
    time: 15.5,
    estMinutes: 10,
    summary: 'A banned teenager buys a storage unit for $310, finds a tin box, and needs a driver right now.',
    reward: { money: 1500 },
    failIf: ['wrecked:pip_car', 'dead:pip'],
    steps: [
      { blackout: [['caption', 'CHASING THE FIRECREST'], ['caption', 'Act One: Lot 17'], ['caption', "A text, a little after noon, from a number Jay doesn't know:"]] },
      { text: 'pip', message: FIRST_TEXT },
      // Inside the gate, nose out to Starview Road: Jay can drive straight out when the teal cars come.
      Object.assign(pipCar('cinder_storage'), { heading: Math.PI }),
      { music: 'off' },
      { camera: 'cinder_storage', seconds: 4, say: [['caption', 'Cinder Creek Storage. Saturday auction. 3:30 p.m.']] },
      { camera: 'cinder_water_tower', seconds: 3 },
      {
        scene: { at: 'cinder_storage', cast: ['clem', 'pip', 'kit', 'gs_staff'] },
        say: [
          ['clem', '(very fast; a gavel in one hand, a hot dog in the other) Lot sixteen, one exercise bike, never exercised, sold to the gentleman who will also never exercise it!'],
          ['clem', 'Lot seventeen! Contents unknown, door says BRASK, previous tenant forgot to pay, which is the saddest sentence I know.'],
          ['clem', "Who'll give me fifty, fifty, do I hear fifty—"],
          ['pip', 'Fifty!'],
          ['clem', 'Fifty to the young lady in the cap, sixty, who has sixty—'],
          ['kit', "(a camera bag on her shoulder, not looking up from her phone) Sixty. For a television programme I'm not allowed to name."],
          ['clem', "Sixty to the television I can't see, seventy, do I hear—"],
          ['gs_staff', '(a teal blazer, a smile, a hand raised exactly as high as it needs to go) One hundred.'],
          ['clem', 'A hundred to the gentleman dressed as a swimming pool! One-ten?'],
          ['pip', 'One-ten!'],
          ['kit', 'One-fifty.'],
          ['gs_staff', '(He has not blinked since lot twelve.) Two hundred.'],
          ['pip', 'Two-fifty!'],
          ['kit', "(reading her phone) I'm out. I'm told we have 'a budget'. First I've heard of it."],
          ['gs_staff', 'Three hundred.'],
          ['clem', "Three hundred dollars for a door with a dead man's name on it, I love this job, three-ten, anybody, three-ten—"],
          ['pip', "THREE-TEN AND I'LL FIGHT YOU."],
          ['clem', '(a pause, which for Clem is a quarter of a second) Is that a bid or a threat, miss?'],
          ['pip', 'Both.'],
          ['gs_staff', "(one finger on his earpiece; listening; the smile doesn't move) ...We'll leave it there. Congratulations."],
          ['clem', '(gavel) Sold! Three hundred and ten dollars, to the young lady who scares me.'],
          ['clem', "(writing on a napkin with the hot dog hand) Your receipt. It's a napkin. Legal in this county and no others."],
          ['pip', '(She has seen Jay at the fence. She walks straight at him.) You the driver? You look like a driver.'],
          ['pip', "That's a compliment. Probably not."],
          ['jay', 'I got a text.'],
          ['pip', "I sent a text. Pip. Don't shake my hand, there's mustard on the receipt. Come on. Row B."],
        ],
      },
      {
        scene: { at: 'lot_17', cast: ['pip'] },
        say: [
          ['pip', '(hauling at a dented roll-up door stencilled BRASK; it screams all the way up) Come on. Come ON. There.'],
          ['pip', '(coughing) Dust. A folding table. One light bulb. Boxes.'],
          ['jay', 'What did you think was in here?'],
          ['pip', "No idea. That's why it was three hundred and ten dollars and not three thousand."],
          ['pip', "(lifting lids) Photographs. Photographs. More photographs. Who was this man? He's photographed every spanner he ever met."],
          ['pip', '(She stops. At the back of the table, on its own, a tin box the size of a lunch box.)'],
          ['pip', '(opening it) A key. Old. A proper old starter key. On a keyring: a little gold bird.'],
          ['pip', 'And a bit of paper, folded up small.'],
          ['pip', "Brask. My gran's partner was called Brask. It's on the back of the only photo Mum's got of her."],
          ['jay', '(He is looking at the little gold bird. He looks at it for too long.)'],
          ['pip', 'What?'],
          ['jay', 'Nothing. Where are we taking it?'],
          ['pip', "I hadn't got that far. I'd got as far as 'buy the locker' and 'find a driver'. It's been a full morning."],
        ],
      },
      {
        scene: { at: 'lot_17', cast: ['pip', 'ottoline', 'gs_staff'] },
        say: [
          ['ottoline', '(in the doorway: a teal suit, a black bob, an earpiece. She has knocked on the open door. Twice. Politely.)'],
          ['ottoline', "Good afternoon. I'm afraid that box belongs to Castellane Hospitality. Would you like assistance returning it?"],
          ['pip', "It belongs to me. I've got a receipt. It's on a napkin, but it's a receipt."],
          ['ottoline', '(looking at the napkin as if it were a small animal that has passed away) I see.'],
          ['ottoline', 'Mr Castellane takes a great interest in local history. He would be delighted to refund your three hundred and ten dollars. And the napkin.'],
          ['pip', "What's a hotel want with a tin box?"],
          ['ottoline', "I'm afraid I couldn't say at this time. (to Jay) And you'll be the transport."],
          ['jay', "I'm the driver."],
          ['ottoline', '(taking a small printed card from a stack and holding it out to him) How would you rate your experience of being followed today? One to five.'],
          ['jay', '(pocketing it) Ask me in an hour.'],
          ['ottoline', "We'll be in touch either way."],
          ['gs_staff', "(holding the door that doesn't need holding; warmly, to Pip) Enjoy your afternoon. What's left of it."],
          ['pip', "(when they have gone) Followed? Who's been follow— (looking past Jay) Driver. There's two teal cars out by the drive-in."],
          ['jay', 'I saw them on the way in.'],
          ['pip', "And you didn't SAY?"],
          ['jay', 'You were busy fighting an auction.'],
        ],
      },
      { leave: ['ottoline', 'gs_staff'] },
      // Up Starview Road by the drive-in gate (50 and 75 m off, in the lane towards the yard), not either side of the Drifter: Jay gets out of the yard before the first shove.
      gsCar('gs_car1', { x: -950, z: -437 }),
      gsCar('gs_car2', { x: -975, z: -437 }),
      { join: ['pip'], weapon: 'fists' },
      {
        getIn: 'pip_car', objective: "Get in Pip's Drifter",
        say: [
          ['pip', "(throwing him a key with a tiny rubber tyre on the ring) The white Drifter. The one with the stickers. Don't read the stickers."],
          ['pip', "You're driving. I'm banned. Long story."],
          ['pip', 'Short story: ninety-two in a forty.'],
          ['jay', 'Seatbelt.'],
          ['pip', "I'm the Speedway junior champion."],
          ['jay', "Then you'll know where it is."],
        ],
      },
      // The story's first chase, so they go easy (missions.js HuntDriver): a longer head start, shoves rather than
      // rams (Pip's light Drifter was kicked into the traffic at 120 km/h), and a breather after each one.
      { spawn: [gsEasy('gs_driver1', 'gs_car1'), gsEasy('gs_driver2', 'gs_car2')] },
      { music: 'action', checkpoint: true },
      {
        goto: 'cinder_truckstop', vehicle: 'pip_car', stop: false, radius: 30,
        objective: 'Get out of Cinder Creek: head past the truck stop',
        say: [
          ['pip', "(twisting round in her seat) Here they come. Both of them. They've got matching cars. Who has matching cars?"],
          ['jay', "(to the Drifter, feeling for the clutch) Hello. Somebody's been heavy with you."],
          ['pip', 'Are you talking to my car?'],
          ['jay', 'She started it.'],
          ['pip', 'Left. Left at the end of the row. Tighter. TIGHTER! (a breath) Oh, that\'s nice. That\'s a seven.'],
          ['jay', 'Out of?'],
          ['pip', 'Ten. Nobody gets a ten. I gave myself a nine once and I was slightly on fire at the time.'],
          ['pip', "(as a Sovereign fills the mirror) He's going to hit us. He's going to— He's smiling. Driver, he's SMILING at me."],
          ['jay', "They're polite. Hold on to the tin."],
          ['pip', 'Ninety-two in a forty. It was three in the morning. The road was empty. I was making a point.'],
          ['jay', 'What point?'],
          ['pip', 'That I could.'],
          ['jay', '(taking the next corner flat) Good point.'],
        ],
      },
      {
        heat: 2,
        say: [
          ['pip', '(as blue lights swing out of the truck stop) Brilliant. Now the police as well.'],
          ['pip', "I'm banned, Driver. If they pull us over I'm in the boot. I'm not joking. I will get in the boot."],
          ['jay', "Nobody's pulling us over."],
        ],
      },
      {
        loseHeat: true,
        objective: 'Lose Guest Services and the police round the trailer park',
        say: [
          ['pip', 'Through the trailers! Mind the flamingo! Mind the— that was a barbecue. That was somebody\'s whole barbecue.'],
          ['pip', "(both hands on the dashboard) Come on, come on. This thing's slower than my mum's lawnmower."],
          ['jay', "Your mum's lawnmower."],
          ['pip', "Does forty. Don't ask. Nobody's allowed in the shed."],
          ['jay', '(as the back steps out and comes back) Damn. Easy. Easy. I felt that. So did you.'],
          ['pip', "Was that to me or the car?"],
          ['jay', 'The car.'],
          ['pip', '(grudgingly) Eight. That was an eight. Tell nobody.'],
        ],
      },
      // Guest Services don't care to explain themselves to a patrol car: once the police are lost, the Sovereigns turn for home.
      { spawn: [driver('gs_home1', 'gs_car1', 'gs_car1', 'sunreel_gate'), driver('gs_home2', 'gs_car2', 'gs_car2', 'halcyon_quad')] },
      { music: 'hope' },
      {
        goto: 'lot_17', vehicle: true, stop: true, radius: 10,
        objective: 'Go back to lot 17 the long way',
        say: [
          ['pip', "(watching the mirror) They're peeling off. The teal ones. They don't like blue lights any more than I do."],
          ['jay', "(taking Ottoline's card out of his shirt pocket, reading it once, and dropping it in the glovebox) Keeping that."],
          ['pip', "It's a comment card."],
          ['jay', "First one anybody's given me."],
          ['pip', 'So what do you do? When you\'re not doing this.'],
          ['jay', 'I drive.'],
          ['pip', 'Drive what?'],
          ['jay', 'Mostly away from things.'],
          ['pip', "(a short laugh; it surprises her) Right. A mechanic at the Speedway gave me your number. He said you don't ask questions."],
          ['jay', 'Who was she? Your gran.'],
          ['pip', "That's a question."],
          ['jay', 'I ask one a job.'],
          ['pip', "(turning the starter key over on its little gold bird) Dess Marlow. That's it. That's all I've got. A name, one photo, and Mum going out of the room."],
          ['pip', "She raced. She won something. Then she wasn't there. Mum was a baby."],
          ['pip', "Every time I ask, Mum finds something that needs marking. She's a driving instructor. Everything needs marking."],
          ['jay', '(after a while) And the man in teal bid three hundred for it.'],
          ['pip', "For a locker full of photographs of spanners. Yes. I noticed that too. I'm fast, I'm not thick."],
        ],
      },
      {
        scene: { at: 'lot_17', cast: ['pip', 'clem'] },
        say: [
          ['clem', '(wandering up the row with a clipboard and a second hot dog) You came back. Buyers don\'t, as a rule. They take the good lamp and leave me the mattress.'],
          ['pip', "(counting notes into his hand) Forty dollars. That's a month. It's our office now."],
          ['clem', "Office, house, shrine to a dead man, I don't ask. I sold a unit to a magician once. Never saw him again. That's how good he was."],
          ['pip', "He's not dead. Brask. He forgot."],
          ['clem', "(writing a second receipt on the same napkin) That's worse, miss. That's considerably worse."],
          ['pip', "(when Clem has gone; unfolding the paper from the tin under the bare bulb) It's a poem. Who hides a poem in a tin?"],
          ['pip', "(She stops.) There's a word on the top. On its own. Underlined."],
          ['pip', 'Firecrest.'],
        ],
      },
      { music: 'sad' },
      {
        blackout: [
          ['caption', 'Twenty-something years ago. A bedroom with a nightlight shaped like a moon.'],
          ['nana_lu', "...and the Firecrest came round the last bend a car's length ahead, and the whole Speedway stood up."],
          ['jay', '(six) Then what?'],
          ['nana_lu', 'And she drove into the night, and nobody ever saw her again.'],
          ['jay', 'Where did she go?'],
          ['nana_lu', 'Somewhere she could see the sea, I expect.'],
          ['nana_lu', 'Hands under the blanket. Ten and two.'],
        ],
      },
      {
        scene: { at: 'lot_17', cast: ['pip'] },
        say: [
          ['jay', 'Firecrest. Orange car. Little gold bird on the front.'],
          ['pip', '(slowly) How do you know that?'],
          ['jay', 'Somebody told me a story once.'],
          ['pip', "(She looks at him. She decides to ask later. She holds the paper up to the bulb; the writing is small and quick and leans forward.)"],
          ['pip', '"' + R1[0] + '"'],
          ['pip', '"' + R1[1] + '"'],
          ['pip', '"' + R1[2] + '"'],
          ['pip', '"' + R1[3] + '"'],
          ['pip', '(The last line is underlined twice.) "' + R1[4] + '"'],
          ['pip', 'Tin man. Water. Is it a tap? A boat? A kettle?'],
          ['pip', 'I hate poems. Nobody ever won a race with a poem.'],
          ['jay', "(taking the key with the gold bird off the table, looking at it, and putting it back exactly where it was) We'll find someone who doesn't."],
          ['pip', "Hate poems?"],
          ['jay', 'Either.'],
        ],
      },
      { music: 'off' },
    ],
  });

  // =====================================================================
  // d02 — The Tin Man
  // =====================================================================
  D.missions.push({
    id: 'd02_the_tin_man',
    act: 1,
    title: 'The Tin Man',
    giver: 'pip',
    start: 'lot_17',
    time: 10,
    estMinutes: 10,
    summary: "A professor says the car is at the bottom of the bay. His grandson says it's a water tower.",
    reward: { money: 1000 },
    failIf: ['wrecked:pip_car', 'dead:pip', 'dead:prof_quill'],
    steps: [
      pipCar('lot_17'),
      { music: 'off' },
      {
        scene: { at: 'lot_17', cast: ['pip'] },
        say: [
          ['pip', '(on an upturned crate with a paper cup; the poem is flat on the folding table under four spanners) I\'ve been up all night.'],
          ['jay', 'With a poem.'],
          ['pip', "With a library. Halcyon's got a professor who wrote three books on my gran. Three. I didn't know anybody had written one."],
          ['pip', 'They all say she drowned.'],
          ['jay', "Then he's wrong three times. That's a lot of practice."],
          ['pip', "He's the only expert there is. So he tells us what a tin man is, and we go and get... whatever it is."],
          ['jay', "I don't do treasure hunts."],
          ['pip', "It's not a treasure hunt. It's one poem."],
          ['jay', 'I do the part after somebody finds the treasure and somebody else wants it.'],
          ['pip', '(pocketing the starter key on its gold bird) Good. Yesterday there were two carloads of that. You\'re hired again. Same money.'],
          ['jay', 'The money came in an envelope from a prawn shack.'],
          ['pip', "They're a sponsor. I get the envelopes free."],
        ],
      },
      { join: ['pip'], weapon: 'fists' },
      { getIn: 'pip_car', objective: "Get in Pip's Drifter" },
      {
        goto: 'quill_study', vehicle: true, stop: true, radius: 10,
        objective: 'Take Pip to Professor Quill at Halcyon University',
        say: [
          ['pip', "Halcyon. North and a bit east. Take the bypass, it's got a good roundabout."],
          ['jay', 'A good roundabout.'],
          ['pip', "There's good ones and bad ones. You'll see. I'll be marking it."],
          ['pip', 'Junior champion, two years running. Southbay Speedway. Ovals, mostly. Left, left, left, left, trophy.'],
          ['jay', 'And the ban.'],
          ['pip', 'Six months. Public roads only. I can still do two hundred laps on a Saturday. I just have to get the bus there. The BUS, Driver.'],
          ['pip', 'I rang the History department last night. A kid answered. He asked me nine questions and said the professor would see us at ten.'],
          ['jay', 'A kid.'],
          ['pip', "He sounded about eight. He used the word 'provenance'."],
          ['pip', '(as they come off the roundabout) Six. You lifted.'],
          ['jay', 'There was a bus.'],
          ['pip', "There's always a bus. Six."],
          ['pip', "Yesterday. You knew the car. Orange, gold bird. Before I'd said a word."],
          ['jay', 'My nana told it as a bedtime story.'],
          ['pip', 'Your nana told you a story about my gran?'],
          ['jay', "Everybody's nana did."],
          ['pip', "(looking out of the window for a while) Mine didn't. That's sort of the whole problem."],
        ],
      },
      { camera: 'halcyon_clocktower', seconds: 3 },
      {
        scene: { at: 'quill_study', cast: ['prof_quill', 'milo', 'pip'] },
        say: [
          ['prof_quill', '(leaning out of a first-floor window between two towers of books) The Firecrest! My dear young lady, you have come to precisely the right window.'],
          ['prof_quill', '(arriving on the steps, out of breath, still talking) Three books, my dear fellow. The Drowned Driver. Deeper Still. And Definitely Drowned: A Reply to My Critics.'],
          ['pip', 'You had critics?'],
          ['prof_quill', 'I had a critic. One. A Mr Pelham, of the Bayside Angling Society. He has since taken up golf. I regard that as a victory.'],
          ['prof_quill', 'The facts are these. She won the race. She left the Speedway by Seawall Drive, at night, at speed, with a silver cup on the passenger seat.'],
          ['prof_quill', 'And the bay, I am sorry to say, is extremely close to Seawall Drive. Chapter four. Tides. There are diagrams.'],
          ['pip', '(holding out the paper) Then who wrote this?'],
          ['prof_quill', '(half-moon glasses down; the paper shakes very slightly) "' + R1[0] + ' ' + R1[1] + '"'],
          ['prof_quill', '"' + R1[2] + ' ' + R1[3] + ' ' + R1[4] + '"'],
          ['prof_quill', '(a long breath) Well. Well, well. Period notepaper. A hand in a hurry. Fascinating. And perfectly consistent with my position.'],
          ['prof_quill', 'Clearly the rhyme refers to the paddle steamer Tin Mistress, sunk 1904.'],
          ['prof_quill', "'Water tight': a hull. 'Climb': her mast still shows at low tide. One would need a boat, a diving bell and a grant."],
          ['milo', "(on the bottom step with a sketchbook; he has not looked up once) Tin man. Silver, tall, holds water. It's a water tower. Grandad, it's a water tower. You wrote a chapter on tin."],
          ['prof_quill', 'I wrote a chapter on the tin trade, Milo, which is hardly—'],
          ['milo', "'Turn the water tight' is a valve. Valves have wheels. A steering wheel is a wheel. Probably."],
          ['milo', "The silver one's in Cinder Creek. Over the trailer park. You can see it from the bypass."],
          ['prof_quill', '(a pause) Or a water tower. Yes. Fine.'],
          ['pip', '(to Jay, out of the side of her mouth) How long was that?'],
          ['jay', 'Four seconds.'],
          ['milo', '(looking up at last, at Jay; glasses on a cord, like his grandfather\'s) Did you know the Halcyon clock is eleven seconds slow? That\'s important. Probably.'],
          ['jay', 'Why?'],
          ['milo', "I don't know yet. (a beat) You're Mr Mercer. Pip says you drive. I read."],
          ['jay', "Just driving's fine."],
          ['milo', '(holding up a phone) Posted. The Firecrest Files. Forty-one subscribers.'],
          ['pip', 'You POSTED it?!'],
          ['milo', "One of them's Gran."],
        ],
      },
      // A purple TV van pulls away from the quad: Dash Lockwood has just read the same poem.
      { spawnCar: 'dash_van', type: 'porter', at: 'halcyon_quad', color: TV_PURPLE, name: "Dash's van" },
      { spawn: [{ char: 'kit', at: 'dash_van', behavior: 'drive', car: 'dash_van', to: 'cinder_water_tower' }, { char: 'dash', at: 'dash_van', behavior: 'drive', car: 'dash_van', to: 'cinder_water_tower' }] },
      { camera: 'kit', seconds: 3 }, // on the van itself, wherever the quad's kerb put it
      {
        scene: { at: 'quill_study', cast: ['prof_quill', 'milo', 'pip'] },
        say: [
          ['pip', 'Whose van is that?'],
          ['milo', "That's Dash Lockwood. From the television. Lockwood's Lost Legends. He's been filming on campus all week."],
          ['milo', "He found the university's lost ceremonial mace on Tuesday. It was a curtain pole."],
          ['milo', "(a beat) He doesn't read my blog. Nobody reads my blog."],
          ['pip', 'Forty-one people read your blog.'],
          ['milo', 'Forty of them are being polite.'],
          ['jay', "(already walking to the car) How far's Cinder Creek?"],
          ['prof_quill', "(buttoning his corduroy jacket on the wrong buttons) I'm coming. It's my field."],
          ['prof_quill', "Technically my field is the bottom of the bay, but I'm flexible."],
          ['milo', "(standing up) I'll get my—"],
          ['prof_quill', 'Milo, you are twelve, and grounded for posting.'],
          ['milo', "You can't ground me for posting. You didn't know what posting was until I told you."],
          ['prof_quill', 'And now I do, and you are grounded for it. That is how knowledge works.'],
          ['milo', "(sitting down again and opening the sketchbook) I'm going to phone. Constantly."],
          ['jay', 'Professor. Do you get carsick?'],
          ['prof_quill', 'Only in cars.'],
        ],
      },
      { join: ['prof_quill'], weapon: 'fists' },
      { getIn: 'pip_car', objective: 'Back in the Drifter. Dash Lockwood has a head start' },
      { music: 'action', checkpoint: true },
      { timer: 180 },
      {
        goto: 'cinder_water_tower', vehicle: 'pip_car', stop: true, radius: 28,
        objective: 'Beat Dash Lockwood to the Cinder Creek water tower',
        say: [
          ['pip', "Purple van, Driver. He's got a minute on us. If we lose to a man in a hat I'm walking home."],
          ['jay', '(to the Drifter) You heard her.'],
          ['prof_quill', '(from the back seat, knees level with his ears) Mr Mercer, I must ask you to take the next bend as though it were a sacred trust. (beat) Blast.'],
          ['jay', "Seatbelt, Professor. It won't help with the sick, but it'll help with everything else."],
          ['pip', "(her phone buzzing) It's the kid. (answering) You're on speaker."],
          ['milo', '(on speaker) Did you know the Cinder Creek water tower holds two hundred thousand litres?'],
          ['milo', 'If you open the wrong valve, it holds fewer. Not less. Fewer.'],
          ['pip', 'Which one is the wrong valve?'],
          ['milo', "There's a new red wheel and an old brass one. Don't open the red one. I'm fairly sure. Probably."],
          ['prof_quill', '(faintly) Milo. Tell your grandmother I love her.'],
          ['milo', "You're not dying, Grandad. You're in a hatchback."],
          ['prof_quill', 'I wrote three books proving that car is at the bottom of the bay, and I may yet join it.'],
          ['jay', '(taking the bend flat) That one was a sacred trust.'],
          ['prof_quill', 'It was a betrayal.'],
          ['pip', 'It was an eight. Left here. LEFT. I can see the tower. Big silver thing. How did I never look at that before?'],
        ],
      },
      { music: 'off' },
      { leave: ['dash', 'kit'], vanish: true },
      {
        scene: { at: 'cinder_water_tower', cast: ['dash', 'kit', 'pip', 'prof_quill'] },
        say: [
          ['dash', '(coming down the tower stairs two at a time: a hat, a leather jacket, a tan you could toast bread on. To a camera.) Viewers, VICEHAVEN!'],
          ['dash', 'Fifty years. Twenty metres of rusting stairs. One man. One hat.'],
          ['dash', '(to camera, holding a rusty tap) The steering wheel of the Firecrest. Legend... FOUND!'],
          ['kit', "(behind the camera; flat) We're rolling. We're always rolling."],
          ['pip', "That's a tap."],
          ['dash', '(still radiant) And... cut. (The smile goes out like a fridge light.) Is that a tap? Crap.'],
          ['kit', "It's a tap. It was on a standpipe by the bins. You said 'that'll do'."],
          ['dash', 'There are two wheels up there and neither of them moves. I turned them till my hat came off. Righty-tighty. Nothing.'],
          ['dash', '(seeing Jay, Pip and the Professor; delighted; he waves) Oh, hello! Fans? Kit, have we got any of the signed photos?'],
          ['pip', "We're not fans."],
          ['dash', "Everybody's a fan. Some people just haven't seen series six. (to Quill) Professor! Loved the books. Haven't read them. Loved them."],
          ['prof_quill', '(grey-green, holding on to the Drifter) Thank you. I think.'],
          ['dash', "Right. That's a wrap. Legend found. Kit, van, we've got a tap to light properly."],
          ['kit', '(to Pip, deadpan, as she passes with the camera still on her shoulder) For the record, I said it was a tap.'],
          ['jay', '(He is not watching them go. He is looking up. Two wheels on the catwalk. One red and new. One brass, and very old.)'],
          ['pip', 'He beat us. He beat us here and he left with a TAP.'],
          ['jay', 'Stay with the Professor.'],
          ['prof_quill', '(lowering himself onto the bottom step, the colour of the tower) I shall guard the stairs. From below. Horizontally.'],
        ],
      },
      // Dash and Kit drive off; the Professor sits it out at the foot of the stairs, and Pip sits with him.
      { spawn: [{ char: 'kit', at: 'dash_van', behavior: 'drive', car: 'dash_van', to: 'sunreel_gate' }, { char: 'dash', at: 'dash_van', behavior: 'drive', car: 'dash_van', to: 'sunreel_gate' }] },
      { leave: ['prof_quill', 'pip'], vanish: true },
      { spawn: [{ char: 'prof_quill', at: 'cinder_water_tower', behavior: 'cower', offset: [-2.5, 1.5] }, { char: 'pip', at: 'cinder_water_tower', behavior: 'idle', offset: [-3.5, -1] }] },
      {
        goto: 'water_tower_top', vehicle: false, radius: 3,
        objective: 'Climb the water tower',
        say: [
          ['jay', '(to the tower, one hand on the rail) Twenty metres. You look better than the stairs do.'],
          ['pip', '(from below, getting smaller) What can you see?'],
          ['jay', "Trailers. A drive-in. Somebody's washing."],
          ['pip', 'USEFUL things!'],
          ['prof_quill', "(from much further below) Don't look down, Mr Mercer! I did! From here!"],
        ],
      },
      { collect: ['water_tower_top'], item: 'steering wheel', objective: 'Turn the brass wheel the other way' },
      {
        say: [
          ['jay', '(Two valve wheels. The red one is new. The brass one has been painted so many times it has no edges left.)'],
          ['jay', "'Turn me home the other way.' He turned everything the way taps go."],
          ['jay', '(It gives. The brass cap comes away in his hands. Under it, bolted to the stem: a wooden wheel, three spokes, dark with fifty years of weather.)'],
          ['jay', '(quietly, to it) Fifty years on a water tower. Let\'s get you home.'],
        ],
      },
      {
        goto: 'cinder_water_tower', vehicle: false, radius: 4,
        objective: 'Take the wheel down to Pip',
        say: [
          ['pip', '(from below) Is that it? Is that IT? Hold it up! Higher!'],
          ['pip', "(a pause) Driver. That's a steering wheel."],
          ['jay', "I know. I'm carrying it."],
        ],
      },
      { music: 'hope' },
      {
        scene: { at: 'cinder_water_tower', cast: ['pip', 'prof_quill'] },
        say: [
          ['pip', '(taking it in both hands, the way you take a baby from somebody) Three spokes. Wood rim. That\'s a works wheel. You can\'t buy that. Somebody MADE that.'],
          ['prof_quill', '(standing up too fast, sitting down, standing up again) May I. May I just. (He touches the rim with one finger.)'],
          ['prof_quill', 'A steering wheel. Up a water tower. Under a brass cap. For fifty years.'],
          ['prof_quill', 'People who drive into bays do not, as a rule, stop on the way to do plumbing.'],
          ['pip', "So she didn't drown."],
          ['prof_quill', "(quickly) I didn't say that. I said plumbing."],
          ['prof_quill', '(a pause; very moved, and covering it badly) Great Scott. She WANTED it found.'],
          ['pip', '(thumb on the horn button in the middle of the wheel) This is loose. (It comes off with a click.) There\'s paper in it. Folded. Pencil.'],
        ],
      },
      rhyme('Folded inside the horn button, in pencil:', R2),
      { join: ['prof_quill', 'pip'], weapon: 'fists' },
      {
        getIn: 'pip_car', objective: 'Get the Professor back in the Drifter',
        say: [
          ['pip', "(reading it again, lips moving) 'My bird flies where the cowboys play.' What bird? What cowboys?"],
          ['prof_quill', '(being folded into the back seat) Slowly this time, Mr Mercer. I have nothing left to give.'],
        ],
      },
      {
        phone: 'milo', objective: 'Take the Professor home to Halcyon',
        say: [
          ['milo', 'Did you know brass lasts a hundred years outdoors if nobody paints it? They painted that cap nine times. Pip sent me the photo.'],
          ['milo', "I got your number off Pip. That's allowed. Probably."],
          ['jay', "I'm driving, Milo."],
          ['milo', 'I know. I can hear Grandad breathing. Mr Mercer, listen.'],
          ['milo', "A wheel with a poem in it. And the poem points at a bird. So there'll be a bird with a poem in it."],
          ['milo', 'She took the car apart, Mr Mercer. She hid the pieces. It\'s a trail.'],
          ['pip', '(leaning over) A trail to what?'],
          ['milo', 'To the rest of the car. Obviously. (a pause) Probably.'],
          ['milo', "I've put a scoreboard at the top of the blog. Team Firecrest one, Lockwood's Lost Legends nil, plus one rusty tap."],
          ['prof_quill', '(from the back seat) Milo, do NOT—'],
          ['milo', 'Already posted.'],
          ['pip', 'What about the cowboys? Cowboys who never die?'],
          ['milo', 'Cowboys. I need to think about cowboys.'],
        ],
      },
      {
        goto: 'quill_study', vehicle: true, stop: true, radius: 10,
        objective: 'Take the Professor home to Halcyon',
        say: [
          ['prof_quill', '(eyes shut, forehead against the window) Three books.'],
          ['pip', "Don't talk. Breathe."],
          ['prof_quill', 'Three books. Nine hundred pages. Forty-one diagrams of tides. Can three books be wrong?'],
          ['jay', "One can. I'd guess three is just more of it."],
          ['prof_quill', '(a silence) That is the most hurtful thing anyone has said to me since Mr Pelham.'],
          ['pip', "'She's on a roof, she points the wind.' There's a million birds on roofs. Is it a pigeon? Did my gran hide a pigeon?"],
          ['prof_quill', 'Her bonnet mascot was a bird, you know. A firecrest. Regulus ignicapilla. The smallest bird in— (urgently) Mr Mercer. The kerb. Now, please.'],
          ['jay', '(to the Drifter, easing her over) Damn. Sorry. Not you. Him.'],
          ['pip', '(as the back door flies open) Nine. I give that stop a nine.'],
          ['prof_quill', '(returning; pale; dignified) We shall not speak of it.'],
          ['pip', 'Speak of what?'],
          ['prof_quill', 'Thank you.'],
          ['pip', "(turning the wooden wheel over in her lap) Fifty years up a tower and nobody looked. He climbed right past it. With a camera."],
          ['jay', "People don't look at what they're standing next to."],
        ],
      },
      {
        scene: { at: 'quill_study', cast: ['milo', 'prof_quill', 'pip'] },
        say: [
          ['milo', "(on the steps exactly where they left him, as if he hasn't moved) You got it. Can I hold it? I've washed my hands. I washed them when you turned into the road."],
          ['pip', '(handing over the wheel) Two hands.'],
          ['milo', "(very quietly) It's real."],
          ['prof_quill', '(leaving the back seat in stages) I may need to add a chapter.'],
          ['milo', 'You may need to take some out, Grandad.'],
          ['prof_quill', '(sitting down on the step beside him, heavily) Yes. Thank you, Milo.'],
          ['milo', '(holding up the sketchbook to Jay: a car in pencil, a bird on the bonnet, the steering wheel inked in darker than the rest) I\'m drawing it one part at a time. As we find them.'],
          ['jay', "(He looks at the drawing a second longer than he means to.) You've left room for the rest."],
          ['milo', "Obviously. (a beat) Mr Mercer? Cowboys who never die at the end of the day. Why don't they die?"],
          ['jay', 'I just drive.'],
          ['milo', "I'll work it out. I've got until bedtime. That's nine o'clock. It's negotiable."],
        ],
      },
      { music: 'off' },
    ],
  });

  // =====================================================================
  // d03 — Double Feature
  // =====================================================================
  /** One of the owner's "display cars" in the Starview's rows (cover for the hold-out). */
  const displayCar = (id, type, offset, color) => ({ spawnCar: id, type, at: 'starview_drivein', exact: true, offset, color, watch: false });
  /** A Guest Services wave coming in through the back rows. */
  const gsWave = (delay, count, weapon) => ({ at: 'drivein_rows', delay, count, weapon, faction: 'guest_services' });

  D.missions.push({
    id: 'd03_double_feature',
    act: 1,
    title: 'Double Feature',
    giver: 'prof_quill',
    start: 'quill_study',
    time: 20.5,
    estMinutes: 10,
    summary: 'The professor has the only print of the race. Somebody else wants it more.',
    reward: { money: 2000, weapons: ['smg'] },
    failIf: ['dead:pip', 'dead:prof_quill'],
    steps: [
      pipCar('quill_study'),
      displayCar('row_car1', 'beater', [-13, 0], 0x8a5a3a),
      displayCar('row_car2', 'halcyon', [14, 0], 0x7a8288),
      displayCar('row_car3', 'mesa', [-5, 23], 0x2f4f6f),
      displayCar('row_car4', 'pipit', [10, 23], 0xd9c27a),
      { music: 'off' },
      { camera: 'sunreel_western_set', seconds: 3 },
      { camera: 'quill_study', seconds: 4, say: [['caption', 'Halcyon University. The History building. Half past eight in the evening.']] },
      {
        scene: { at: 'quill_study', cast: ['prof_quill', 'milo', 'pip'] },
        say: [
          ['prof_quill', "(on the steps at dusk, a flat round film can held to his chest in both arms like a pie he doesn't mean to share) Ah. You came. Good. I have a confession."],
          ['pip', "You've got a boat."],
          ['prof_quill', 'I have not got a boat. I have got a film.'],
          ['prof_quill', 'The Southbay 500. The whole race, on newsreel. The only print. The Speedway threw theirs out, and I happened to be passing the skip.'],
          ['pip', "You've had a film of my gran. In your office. All this time."],
          ['prof_quill', 'Thirty years. For research purposes.'],
          ['milo', "(cross-legged on the top step, drawing on a plain yellow T-shirt with a black marker) He's watched it two hundred times."],
          ['prof_quill', "A hundred and ninety-eight. I'm not an obsessive."],
          ['milo', 'He does the commentary. With the voice.'],
          ['prof_quill', 'I have no projector that will take it. So I have hired the Starview drive-in. A private screening. Tonight.'],
          ['prof_quill', 'They were very surprised. Nobody has hired it since the moon landing.'],
          ['pip', '(to Milo) What are you drawing?'],
          ['milo', "The Firecrest. On my shirt. It's from Grandad's description, so the bonnet's probably wrong. I'll correct it after the film. It's a working shirt."],
          ['jay', '(nodding at the can) Who else knows you have that?'],
          ['prof_quill', 'Nobody. Well. The drive-in. And the university insurance office. And I may have mentioned it in the acknowledgements of all three books.'],
          ['jay', '(He looks at the dark car park for a moment.) Get in the car, Professor.'],
          ['milo', "I'm coming. I was un-grounded at six o'clock for good behaviour. I've got it in writing."],
        ],
      },
      { join: ['pip', 'prof_quill', 'milo'], weapon: 'fists' },
      { getIn: 'pip_car', objective: 'Get everyone into the Drifter' },
      {
        goto: 'starview_drivein', vehicle: true, stop: true, radius: 8,
        objective: 'Drive everyone to the Starview drive-in',
        say: [
          ['milo', "(forehead on the back window) It's dark. I'm out, and it's dark. That's a streetlight. That's ANOTHER streetlight."],
          ['pip', "You've seen streetlights."],
          ['milo', 'From indoors.'],
          ['milo', 'Mr Mercer. Have you ever been in a car chase?'],
          ['jay', "Define 'in'."],
          ['milo', 'At the front or at the back?'],
          ['jay', 'Front.'],
          ['milo', "(writing it down) 'Front.' How many?"],
          ['jay', 'I stopped counting at the ones I remember.'],
          ['prof_quill', "(both arms round the film can) I am perfectly well. Please don't brake. Or turn. Or have wheels."],
          ['pip', 'Kid. Cowboys who never die at the end of the day. You had till bedtime.'],
          ['milo', "I got an extension. I've ruled out ghosts, statues and a brand of baked beans. I'm missing a fact."],
          ['pip', 'Ghosts was my best one.'],
          ['milo', "Ghosts have died. That's the whole point of them."],
          ['prof_quill', 'Mr Mercer. That was a bump. I felt a bump.'],
          ['jay', '(to the Drifter) He means the road. You were fine.'],
          ['milo', "Mr Mercer, what's the fastest you've ever—"],
          ['jay', 'Ask Pip.'],
          ['pip', 'Ninety-two. In a forty.'],
          ['milo', "(awed) That's fifty-two over."],
          ['prof_quill', "(weakly) Don't tell him things."],
        ],
      },
      {
        scene: { at: 'starview_drivein', cast: ['popcorn_kid', 'pip', 'prof_quill', 'milo'] },
        say: [
          ['popcorn_kid', '(seventeen, a paper hat, a torch, a clipboard with one name on it) Quill. One private screening, four people, one large popcorn.'],
          ['popcorn_kid', "You're the first booking I've ever taken. I had to find the form. The form's older than I am."],
          ['prof_quill', '(handing over the film can the way you hand over a newborn) It runs twelve minutes. Do not, under any circumstances, let it touch the popcorn.'],
          ['popcorn_kid', "It's a projector, it doesn't— yeah. OK. Park anywhere. Row four's got the best speakers. Row six has got a wasp."],
          ['pip', "(looking down the rows) I thought nobody came here. Whose are the cars?"],
          ['popcorn_kid', "The owner's. He parks them so it looks busy from the road. Two of them have got mannequins in."],
          ['popcorn_kid', "You know there's a sprinkler system? For the grass. Just so you know. It's sensitive."],
          ['pip', 'Sensitive to what?'],
          ['popcorn_kid', '(darkly) Everything.'],
          ['milo', "(looking up: sixty feet of white screen against the night) It's ENORMOUS. Grandad. You've watched this on a wall, on your own, and it could have been THAT big."],
          ['prof_quill', '(not quite steadily) Yes. Well. I never had anybody to take.'],
        ],
      },
      { music: 'sad' },
      {
        blackout: [
          ['caption', 'SOUTHBAY SPEEDWAY. THE SOUTHBAY 500. Fifty years ago.'],
          ['caption', 'A flame-orange car on the grid. The driver in a white helmet taps the steering wheel three times.'],
          ['milo', 'She tapped it three times. Did you see? Three.'],
          ['caption', 'A little gold bird on the bonnet, wings swept back.'],
          ['caption', 'Rex Castellane in the gold car beside her, scowling at the camera.'],
          ['caption', 'A young man in overalls with a spanner, labelled T. BRASK, CHIEF ENGINEER.'],
          ['caption', "Under the driver's door, a word in small painted letters. Too blurred to read."],
          ['prof_quill', "(under his breath, word for word with a commentator fifty years gone) '...and here they come, and it's Marlow, it's Marlow on the outside...'"],
          ['caption', 'Last bend. The orange car a length ahead. The crowd stands up.'],
          ['pip', "(quietly) That's her. That's Gran."],
          ['caption', 'The film runs out.'],
        ],
      },
      {
        scene: { at: 'starview_drivein', cast: ['pip', 'prof_quill', 'milo', 'popcorn_kid'] },
        say: [
          ['popcorn_kid', "(over every speaker post, crackling) That's your twelve minutes. Feature's going back on. Saddle of the Sun. It's the only one we've got. It's been 'tonight' for eleven years."],
          ['prof_quill', '(taking his glasses off, putting them on, taking them off) A hundred and ninety-nine.'],
          ['milo', '(marker out, correcting the car on his T-shirt) I had the bird wrong. Its wings go BACK. (He stops drawing.) The bird.'],
          ['milo', "'My bird flies where the cowboys play.' It's HER bird. It's the one off the bonnet."],
          ['prof_quill', "As to the cowboys. Clearly the rhyme alludes to the Ballad of Dead Man's Gulch, 1881, a—"],
          ['milo', 'Grandad.'],
          ['milo', '(pointing up at the screen, where a man in a black hat has just been shot off a horse) Him. The Popcorn Kid says it\'s the same film every night.'],
          ['milo', "So he got shot last night. And he'll get shot tomorrow. And he's fine."],
          ['milo', '(climbing onto the bonnet of the Drifter) Cowboys who never die are actors!'],
          ['pip', 'Off my bonnet.'],
          ['milo', "'Never die at end of day': they get up when the director says cut. And cowboys play on the western set. At Sunreel. The film studios."],
          ['milo', "The bird's on a roof, and 'she points the wind'. It's a weathervane, Mr Mercer. She made the bonnet bird into a weathervane."],
          ['prof_quill', '(a pause) Yes. Fine. Actors.'],
          ['jay', '(to Pip) He was missing a fact.'],
          ['milo', "I was missing a FILM. I've never seen a western. They're on after nine."],
          ['milo', "(thumbs going) Posted. 'Riddle two: SOLVED.' (a gasp) Sixty. Sixty subscribers! Nineteen new people!"],
          ['milo', "Probably bots. I don't care."],
        ],
      },
      // Two teal Sovereigns and an SUV roll into the back row with their lights off.
      { spawnCar: 'gs_car1', type: 'sovereign', at: 'drivein_rows', exact: true, offset: [0, 0], heading: Math.PI / 2, color: GS_TEAL },
      { spawnCar: 'gs_car2', type: 'sovereign', at: 'drivein_rows', exact: true, offset: [-8, 5], heading: Math.PI / 2, color: GS_TEAL },
      { spawnCar: 'gs_suv', type: 'tern', at: 'drivein_rows', exact: true, offset: [-17, 0], heading: Math.PI / 2, color: GS_TEAL },
      { music: 'tension' },
      { camera: 'drivein_rows', seconds: 3 },
      {
        scene: { at: 'starview_drivein', cast: ['pip', 'prof_quill', 'milo'] },
        say: [
          ['pip', '(not looking at the screen any more) Driver. Back row. Two cars and an SUV, lights off. Teal. Them again.'],
          ['jay', 'Professor. Booth. Take Milo. Lock it.'],
          ['prof_quill', 'The film is in the booth.'],
          ['jay', 'So are you. Go.'],
          ['milo', 'I want to watch!'],
          ['jay', "You've seen it two hundred times."],
          ['milo', 'THAT WAS HIM!'],
          ['prof_quill', '(steering Milo away by both shoulders) That was me. I am the one who has seen it. Come along.'],
          ['jay', '(to Pip) You. Behind the car. Down.'],
          ['pip', "I'm banned from driving, not from shouting."],
        ],
      },
      // Milo, the Professor and the Popcorn Kid are in the booth before anything starts: Milo and the Kid out of the
      // job altogether (voices on the PA), the Professor behind the hut with the film can.
      { fade: 'out' },
      { leave: ['milo', 'prof_quill', 'popcorn_kid'], vanish: true },
      { spawn: [{ char: 'prof_quill', at: 'projection_booth', behavior: 'cower', offset: [8, 21] }] },
      { protect: 'prof_quill' },
      { fade: 'in' },
      {
        spawn: [
          { id: 'gs_lead', faction: 'guest_services', at: 'drivein_rows', weapon: 'smg', behavior: 'attack', group: 'gs_first' },
          { id: 'gs_usher', faction: 'guest_services', at: 'drivein_rows', weapon: 'pistol', behavior: 'attack', group: 'gs_first', offset: [3, 3] },
        ],
      },
      { music: 'action', checkpoint: true },
      {
        kill: 'group:gs_first',
        objective: 'Stop the first two coming through the rows',
        say: [
          ['gs_staff', '(over the roof of a parked car, a gun held like a clipboard) Good evening! We just need the film can. Nobody has to have a bad night.'],
          ['pip', "(flat behind the Drifter's front wheel) TOO LATE!"],
          ['gs_staff', "We'd be happy to validate your parking!"],
        ],
      },
      {
        reward: { weapons: ['smg'] },
        say: [['jay', '(turning a dropped SMG over with his foot; picking it up; checking it) Polite of them.']],
      },
      {
        survive: 60,
        objective: 'Hold out among the parked cars until help comes',
        waves: [gsWave(0, 4, 'pistol'), gsWave(40, 4, 'smg')],
        say: [
          ['pip', 'More! Four of them! Behind the car with the mannequin!'],
          ['prof_quill', '(over every speaker post in the drive-in, amplified, furious) This is a private screening! You have NOT paid!'],
          ['gs_staff', "Sir! We'd love to discuss an upgrade!"],
          ['prof_quill', '(over the PA) I can see all of you! I am a historian! I shall REMEMBER you!'],
          ['pip', '(to Jay) Is he helping?'],
          ['jay', "He's got their attention."],
          ['milo', '(over the PA, very fast) Mr Mercer! Three on your left! I can see everything from in h—'],
          ['prof_quill', '(over the PA; a scuffle) Give me that. Sit down. Under the counter.'],
        ],
      },
      {
        survive: 60,
        objective: 'Hold on. Somebody must have heard all this',
        waves: [gsWave(20, 5, 'pistol')],
        say: [
          ['gs_staff', '(from somewhere in the dark, pleasantly) We do apologise for the interruption! Your evening will resume shortly!'],
          ['pip', "They're bunching up by the SUV. Five. Six. I can't count, I'm a driver."],
          ['popcorn_kid', '(over the PA, shaking) Um. This is the management. The management would like everybody to stop. The management is seventeen.'],
          ['pip', "(as a wing mirror goes) That's my MIRROR! That's a sponsored mirror!"],
          ['jay', 'Which sponsor?'],
          ['pip', 'The wart clinic!'],
          ['popcorn_kid', "(over the PA) I'm going to do something. I'm sorry in advance."],
        ],
      },
      {
        say: [
          ['popcorn_kid', '(over the PA) I SAID it was sensitive!'],
          ['pip', '(as sixty sprinkler heads come up out of the grass and let go at once) Oh, you are JOKING—'],
          ['gs_staff', "(drenched, backing away between the cars, the smile finally slipping) We'll... leave it there for this evening. Thank you for choosing the Starview."],
          ['pip', "They're going. They're actually going. They don't like getting the blazers wet."],
        ],
      },
      { music: 'hope' },
      {
        scene: { at: 'pip_car', cast: ['pip', 'prof_quill', 'milo', 'popcorn_kid'] },
        say: [
          ['popcorn_kid', "(wading up in a paper hat that has given in) Is everybody all right? There's a form if you're not. It's also older than I am."],
          ['prof_quill', '(dripping, the film can buttoned inside his jacket) The film is dry. I am not. The film is dry.'],
          ['milo', "I heard ALL of it. Grandad put his hands over my ears, but he's got thin hands."],
          ['prof_quill', '(to the Popcorn Kid) Young man. I shouted into your public address system. I apologise.'],
          ['popcorn_kid', "You told a car park full of men with guns they hadn't paid. That's the most anybody's ever backed me up."],
          ['pip', "(at the Drifter's windscreen) Driver. There's something under the wiper."],
          ['jay', "(a small printed card, damp at the corners) 'How would you rate your evening's entertainment? One to five.'"],
          ['pip', "(as he leans in and drops it in the glovebox, on top of the first one) You're keeping them?"],
          ['jay', 'Somebody should.'],
          ['milo', "Sirens. Those are sirens. On the bypass. Did you know a siren sounds higher when it's coming towards you? That one's getting higher."],
          ['pip', "I'm banned. I can't be at a... whatever this was."],
          ['jay', 'In the car. All of you.'],
        ],
      },
      { join: ['milo', 'prof_quill'], weapon: 'fists' },
      // (The Drifter has been cover for two minutes: if it didn't make it, any car in the rows will do.)
      { getIn: 'any', objective: 'Get everyone into a car' },
      { timer: 75 },
      {
        goto: 'cinder_truckstop', vehicle: true, stop: false, radius: 40,
        objective: 'Get everyone away before the police arrive: out past the truck stop',
        say: [
          ['milo', '(bouncing on the back seat) Are we being chased? Mr Mercer, is this a car chase?'],
          ['jay', 'No.'],
          ['milo', 'There are sirens.'],
          ['jay', "They're going to the drive-in. We're leaving it. That's just traffic."],
          ['milo', "(crushed) So I'm not 'in' one."],
          ['jay', "You're near one. At the front."],
          ['milo', "(writing it down, delighted) 'Near. Front.'"],
          ['prof_quill', '(soaked, the film can in his lap) I have been shot at, Mr Mercer, and I find I am not carsick. Is that usual?'],
          ['pip', "It's adrenaline."],
          ['prof_quill', "It's wearing off. Oh. Oh dear. It has worn off."],
        ],
      },
      {
        goto: 'quill_house', vehicle: true, stop: true, radius: 10,
        objective: 'Take the Quills home',
        say: [
          ['pip', "(scrolling on a cracked phone) Sunreel Studios. It's a closed set. Guards on the gate, passes, a list."],
          ['pip', "They're shooting a film there. 'Champions Since Day One.' A Castellane picture."],
          ['jay', 'Castellane. Like the comment cards.'],
          ['pip', 'Like the hotels. Like the man scowling in the gold car. (a breath) They\'re making a film about that race, Driver.'],
          ['pip', 'Nobody gets in. Nobody. (reading; a grin arrives) Unless you\'re a stunt driver.'],
          ['jay', 'No.'],
          ['pip', "'Stunt driver wanted. Immediate start. To double for Mr Chet Valiant.'"],
          ['milo', '(sleepily) Chet Valiant. From Oversteer 2: Understeer.'],
          ['pip', 'Was there an Oversteer 1?'],
          ['milo', "Nobody knows. It's a famous question."],
          ['jay', "I drive away from things. I don't drive at them on purpose for a camera."],
          ['pip', 'They pay.'],
          ['jay', '(a long pause) ...How much?'],
          ['pip', '(holding the phone where he can see it) That much. A day.'],
          ['jay', '(to the dashboard) Damn.'],
          ['pip', "That was a yes. He said it to a car, but it was a yes. I'll take it."],
          ['pip', '(glancing into the back; dropping her voice) Kid\'s gone. Out like a light. Marker still in his hand.'],
        ],
      },
      { leave: ['milo'], vanish: true }, // asleep on the back seat: he isn't in the scene
      {
        scene: { at: 'quill_house', cast: ['prof_quill', 'pip'] },
        say: [
          ['prof_quill', '(whispering, at the open back door of the car; inside, Milo is asleep across the seat) Twelve. He\'s twelve.'],
          ['prof_quill', "I wrote three books, and he's twelve."],
          ['pip', '(whispering) He stood on my bonnet.'],
          ['prof_quill', "He stands on everything. It's how he sees."],
          ['prof_quill', '(a hand held out to Jay, formally) Mr Mercer. You stood between some very polite men and my film tonight. I should like to watch it a two hundredth time. I am obliged.'],
          ['jay', '(shaking it) Lock your office.'],
          ['prof_quill', 'I have. Twice. Milo checked.'],
          ['pip', '(to Jay, still whispering) Nine o\'clock. Sunreel gate. Wear something a stuntman would wear.'],
          ['jay', 'What does a stuntman wear?'],
          ['pip', "Whatever you've got on. But braver."],
        ],
      },
      { music: 'off' },
    ],
  });

  // =====================================================================
  // d04 — Stunt Double
  // =====================================================================
  /** The film's gold "Rex car": a Drifter in Castellane livery. Jay doubles for Chet in it. */
  const STUNT = 'stunt_car';
  /**
   * One mark of a take: a timed leg in the stunt car. (A `timer` before a
   * `race` is lost in the race's countdown, so each take is five timed
   * gotos; a retry re-arms the leg's timer.)
   */
  const mark = (secs, place, objective, say, last) => [
    { timer: secs },
    { goto: place, vehicle: STUNT, stop: !!last, radius: last ? 9 : 11, objective, say },
  ];

  D.missions.push({
    id: 'd04_stunt_double',
    act: 1,
    title: 'Stunt Double',
    giver: 'pip',
    start: 'sunreel_gate',
    time: 9,
    estMinutes: 11,
    summary: "Castellane's film needs a stunt double for Chet Valiant. Jay needs the roof of the sheriff's office.",
    reward: { money: 3000 },
    failIf: ['wrecked:stunt_car'],
    steps: [
      pipCar('sunreel_gate'),
      { music: 'off' },
      { camera: 'sunreel_gate', seconds: 4, say: [['caption', 'Sunreel Studios. Call time: 9 a.m.']] },
      {
        scene: { at: 'sunreel_gate', cast: ['studio_guard', 'pip'] },
        say: [
          ['studio_guard', '(in a hut the size of a phone box, a clipboard, a flask, a radio playing to itself) Morning. Name?'],
          ['jay', 'Stunt double.'],
          ['studio_guard', "(not looking up) I've let in eleven Chet Valiants this summer. Only one was real."],
          ['studio_guard', "(looking up; a long look) You're not him. Go on through."],
          ['pip', "(leaning on the Drifter, which she isn't allowed to drive) I'm the stunt double's... people."],
          ['studio_guard', "People don't come in. People wait by the barrier and look important."],
          ['pip', "(to Jay, low) Sheriff's office. Western set. Little gold bird on the roof. Don't get famous."],
          ['jay', "I'm not planning on it."],
          ['pip', 'Bring me back a bird. And a sandwich.'],
          ['jay', 'What kind of sandwich?'],
          ['pip', "A free one. It's a film set. They're everywhere."],
        ],
      },
      {
        goto: 'stage_nine', vehicle: false, radius: 6,
        objective: 'Find the director at Sound Stage 9',
        say: [
          ['caption', '(a megaphone, somewhere ahead) NOBODY touch the catering truck until the bacon has been LIT.'],
        ],
      },
      {
        scene: { at: 'stage_nine', cast: ['fenella', 'chet'] },
        say: [
          ['fenella', '(sun visor, megaphone, three phones in three pockets; one of them ringing) No. No. Yes. (to the phone) Not you.'],
          ['fenella', '(seeing Jay walk up; lowering the megaphone; looking him up and down) Turn round.'],
          ['jay', '(He doesn\'t.)'],
          ['fenella', "Good. You walk like you've been in a crash and won. You're hired. It's for the movie."],
          ['jay', "I haven't said anything."],
          ['fenella', "That's why you're hired. The last one talked. He wanted to know his motivation."],
          ['jay', "What's my motivation?"],
          ['fenella', 'Money. Next.'],
          ['chet', "(a big man in a red racing jacket and enormous sunglasses, rising from a deckchair with ceremony) Kid. Chet Valiant. You'll be me today."],
          ['chet', 'Never over thirty, kid. I made that promise to my insurers and my mother, in that order.'],
          ['jay', 'Loved the first one.'],
          ['chet', "(a hand on his heart) Loved the first one? Thank you. Thank you. (beat) There wasn't one. But thank you."],
          ['jay', 'I know.'],
          ['chet', "(delighted) He knows! Fenella, he knows! Nobody knows! It's a long story, kid. It involves a lawyer and a pelican."],
          ['fenella', 'Chet. The jacket.'],
          ['chet', '(taking off the red jacket as if handing over a flag) Wardrobe will kill me. Wardrobe is a very small woman called Bev.'],
          ['chet', 'Bring it back with no holes in it. Bev counts the holes.'],
          ['jay', '(putting it on. It fits. He looks like a racing driver. He looks, briefly, a little annoyed about that.)'],
          ['fenella', "Right. Rex Castellane's car. Gold. Fast. Insured by people who cry. Through the backlot, over the ramp at Miller's Hats, past the bus, round the western set, back here."],
          ['fenella', 'You hit every mark, or I find a man who will. Clear?'],
          ['jay', 'Where are the marks?'],
          ['fenella', "(pointing in five directions at once) There. They're painted. If you can't see one, you're going too slowly."],
        ],
      },
      { spawnCar: STUNT, type: 'drifter', at: 'stage_nine', color: REX_GOLD, name: "Rex's car" },
      { spawnCar: 'fake_bus', type: 'hauler', at: { x: -944, z: 286 }, exact: true, heading: Math.PI / 2, color: BUS_CREAM, watch: false },
      { getIn: STUNT, objective: "Get in Rex's car. It's for the movie" },
      { music: 'action', checkpoint: true },
      {
        blackout: [
          ['caption', 'Take one.'],
          ['fenella', '(megaphone) Quiet on set! Rolling! Speed! Mark it!'],
          ['fenella', '(a clapperboard; somebody nervous) Champions Since Day One. Scene forty, take one.'],
          ['fenella', 'And... ACTION!'],
        ],
      },
      // ---- Take one: five marks.
      ...mark(35, 'sunreel_backlot', 'Take one: mark 1 of 5. The backlot', [
        ['fenella', '(megaphone, from a golf buggy somewhere behind you) Faster! You\'re not Chet! Nobody\'s Chet!'],
        ['chet', '(from the deckchair, also through a megaphone, which he has borrowed) I\'m Chet!'],
        ['fenella', "We KNOW, Chet."],
      ]),
      ...mark(20, 'city_set_ramp', "Take one: mark 2 of 5. Over the ramp at Miller's Fine Hats", [
        ['fenella', "The ramp! Through the hat shop! It's sugar glass! It's meant to break! Don't think about it!"],
        ['jay', '(to the gold car, quietly) Nobody think about it.'],
      ]),
      ...mark(15, 'sunreel_city_set', 'Take one: mark 3 of 5. Past the bus', [
        ['caption', '(a great sweet CRASH of sugar glass and a hundred flying hats)'],
        ['fenella', 'HATS! I love it! Now the bus! Close! Closer than that!'],
      ]),
      ...mark(30, 'sunreel_western_set', 'Take one: mark 4 of 5. Round the western set', [
        ['fenella', "Round the saloon! Don't touch the saloon! The art department just weathered it and they've gone very quiet about it!"],
        ['chet', "(faint, over the megaphone) Kid, you're doing more than thirty. I can tell from here. I've come over all hot."],
      ]),
      ...mark(45, 'stage_nine', 'Take one: mark 5 of 5. Back to Stage 9, and stop on the mark', [
        ['fenella', 'Home! Bring it home! Stop on the mark! The mark is a cross! It is the shape of a cross!'],
        ['jay', "(to the gold car) She's very clear about crosses."],
      ], true),
      { music: 'off' },
      {
        scene: { at: 'stage_nine', cast: ['fenella', 'chet'] },
        say: [
          ['fenella', '(standing up very slowly from behind the monitor) Cut.'],
          ['fenella', 'Lovely. Too lovely. Again, and this time miss the bus by less.'],
          ['chet', 'By less? Fenella, he missed it by a coat of paint.'],
          ['fenella', 'I want to see the paint LEAVE.'],
          ['chet', '(to Jay, sitting back down, fanning himself with a call sheet) She once made me walk through a door forty times. It was an open door. I was very good at it by the end.'],
          ['fenella', "Again! Film is cheap! (beat) It isn't. But say it with me!"],
          ['chet', '(dutifully) Film is cheap.'],
          ['jay', '(already back at the car) Film is cheap.'],
        ],
      },
      { getIn: STUNT, objective: "Back in Rex's car for take two" },
      { music: 'action', checkpoint: true },
      {
        blackout: [
          ['caption', 'Take two.'],
          ['fenella', 'Scene forty, take two. (a pause) Somebody tell the bus to be braver.'],
          ['fenella', 'And... ACTION!'],
        ],
      },
      // ---- Take two: the same five marks, faster.
      ...mark(30, 'sunreel_backlot', 'Take two: mark 1 of 5. Faster, and closer to the bus', [
        ['fenella', "Faster than that! I've seen that speed! I want a speed I haven't seen!"],
        ['chet', '(to someone near him, quite loud) That boy is a natural. (beat) Is he looking at me? Tell him I said that.'],
      ]),
      ...mark(17, 'city_set_ramp', "Take two: mark 2 of 5. Over the ramp at Miller's Fine Hats", [
        ['fenella', 'Props swept the hats back on! Hit them again! They love it! They told me!'],
      ]),
      ...mark(13, 'sunreel_city_set', 'Take two: mark 3 of 5. Past the bus, closer', [
        ['caption', '(sugar glass again; hats again; a man in the prop yard saying "every time" with feeling)'],
        ['fenella', 'The bus! The BUS! Kiss it! Not literally!'],
      ]),
      ...mark(26, 'sunreel_western_set', 'Take two: mark 4 of 5. Round the western set', [
        ['fenella', "That's it! That's the shot! That's my whole career in one shot!"],
        ['chet', '(very quietly, to himself, watching the monitor) So that\'s what it looks like.'],
      ]),
      ...mark(38, 'stage_nine', 'Take two: mark 5 of 5. Back to Stage 9, and stop on the mark', [
        ['fenella', 'On the cross! On the CROSS! Somebody hold my phones!'],
      ], true),
      { music: 'triumph' },
      {
        scene: { at: 'stage_nine', cast: ['fenella', 'chet'] },
        say: [
          ['fenella', '(megaphone, to the whole lot) Cut! Print it! Frame it! Send it to my mother!'],
          ['fenella', 'Lunch! One hour! And nobody touch the western set, the art department just weathered it.'],
          ['fenella', '(already walking off between two phones) Mercer. Tomorrow. Same jacket. (to a phone) No, not you.'],
          ['chet', '(waiting until she is gone; then, quietly, in a different voice) Kid.'],
          ['chet', 'Seventy. You hit that ramp at seventy.'],
          ['jay', 'Seventy-two.'],
          ['chet', '(He sits down.)'],
          ['chet', '(after a while) I did a film once where I jumped a canal. Oversteer 2. People still ask me about it.'],
          ['chet', "(taking his sunglasses off, polishing them, putting them back) It wasn't the canal I was worried about. It was the car."],
          ['jay', 'Lunch.'],
          ['chet', "Go on. Catering's by the trailers. Avoid the quiche. It's been in four films."],
        ],
      },
      { music: 'off' },
      {
        goto: 'sunreel_western_set', vehicle: false, radius: 12,
        objective: 'Lunch break: go to the western set',
        say: [
          ['caption', '(a runner with a tray of sandwiches passes Jay at a jog; Jay takes one. A free one.)'],
        ],
      },
      { camera: 'sheriff_roof', seconds: 3, say: [['caption', "The sheriff's office. On the roof, a weathervane: a little gold bird with swept-back wings, pointing out to sea."]] },
      { spawn: [{ char: 'kit', at: 'sunreel_western_set', behavior: 'idle', offset: [-6, 4] }, { char: 'dash', at: 'sunreel_western_set', behavior: 'idle', offset: [-4, 6] }] },
      {
        wait: 3,
        say: [
          ['dash', "(down the street, to Kit's camera, arms wide) Viewers, VICEHAVEN! Behind the scenes on the film of the century!"],
          ['dash', 'Castellane gave us a pass! A real one! Laminated!'],
          ['kit', "(flat) We're rolling. We're always rolling."],
        ],
      },
      {
        goto: 'sheriff_roof', vehicle: false, radius: 3,
        objective: "Climb onto the sheriff's office roof",
        say: [
          ['dash', "(to camera, at the saloon) This is where the cowboys drank! (off camera) Is it real whisky? Kit, ask if it's real whisky."],
          ['kit', "It's tea."],
          ['dash', "(to camera) Cowboys drank TEA! Legend... BUSTED! (off camera) Is 'busted' a thing we do? Can we do busted?"],
        ],
      },
      {
        collect: ['sheriff_roof'], item: 'bonnet bird',
        objective: 'Take the bird. Leave something in its place',
        say: [
          ['jay', '(twisting the little gold bird off its spindle. It comes away cleanly, as if it has been waiting fifty years to be asked.)'],
          ['jay', "(He takes a plastic chicken from catering out of the jacket and screws it on in the bird's place. It points out to sea. Approximately.)"],
          ['jay', 'Nobody looks at weathervanes.'],
        ],
      },
      { music: 'tension' },
      {
        scene: { at: 'sunreel_western_set', cast: ['dash', 'kit'] },
        say: [
          ['caption', '(Jay climbs down off the porch roof. Dash Lockwood is on the saloon porch, glowing, holding something up to the camera.)'],
          ['dash', "(to camera, holding up a spur he has pulled off a cowboy's boot) The Firecrest's... bird's... foot. Legend... FOUND!"],
          ['kit', "It's a spur."],
          ['dash', "(the camera dips; his voice drops) Crap. (beat) Keep it in, it's got energy."],
          ['dash', "(seeing Jay) Oh. You. The man from the tower. What are you doing here?"],
          ['jay', 'Lunch.'],
          ['dash', '(looking him up and down; genuinely moved) Is that the Rex Castellane jacket? The actual one?'],
          ['dash', "That's a beautiful jacket. That's a jacket that's been somewhere. Kit, get the jacket."],
          ['kit', '(not moving the camera) I got the jacket.'],
          ['dash', "(to Jay, quieter, man to man) Where would a bird even BE, on a film set? Honestly. I've done the saloon, the church, a horse. Nothing."],
          ['jay', '(a hand flat on the jacket, over a small gold shape) Try up.'],
          ['dash', "(looking up at the sky, very seriously) Up. (to Kit) He means God, Kit. That's deep. Keep that in too."],
        ],
      },
      { leave: ['dash', 'kit'], vanish: true },
      {
        scene: { at: 'sunreel_western_set', cast: ['ottoline'] },
        say: [
          ['ottoline', '(a teal blazer, black heels on the boardwalk, a radio earpiece, a stack of printed cards; she has come from nowhere) Good afternoon.'],
          ['ottoline', "Mr Castellane likes to know his films are being cared for. So I care for them. Personally."],
          ['ottoline', "(a glance at the red jacket) You're the new stunt double. Fenella speaks very highly of you, and she doesn't speak highly of anything. Not even lunch."],
          ['jay', 'The quiche has been in four films.'],
          ['ottoline', "(the smallest smile) Five, I'm afraid. At this time."],
          ['ottoline', '(taking a card from the stack and holding it out) How would you rate your first day?'],
          ['ottoline', 'One to five. Do be honest. We always find out.'],
          ['jay', '(taking it) I always am.'],
          ['ottoline', "(She looks up past him, at the sheriff's office roof. A plastic chicken turns in the sea breeze, pointing, approximately, out to sea. She looks at it for a long moment.)"],
          ['ottoline', '(She says nothing at all. She walks on.)'],
        ],
      },
      { music: 'off' },
      {
        goto: 'sunreel_gate', vehicle: false, radius: 8,
        objective: 'Walk off the lot, calmly',
        say: [
          ['caption', "(somewhere behind, a megaphone) Has anybody seen the bird off the sheriff's office? (a pause) Has anybody seen a CHICKEN go up?"],
          ['caption', '(another voice) Art department says the chicken is a choice. They stand by it.'],
        ],
      },
      {
        scene: { at: 'sunreel_gate', cast: ['studio_guard', 'pip'] },
        say: [
          ['studio_guard', '(holding out a brown envelope through the hut window) From Fenella. Your fee.'],
          ['studio_guard', 'She says come back tomorrow. She says that to everybody.'],
          ['studio_guard', '(beat) She means it about you.'],
          ['jay', '(taking the envelope) Thanks.'],
          ['studio_guard', 'And the jacket goes back to Bev.'],
          ['jay', '(walking on, still wearing it) Tell Bev tomorrow.'],
          ['pip', "(at the Drifter, not even pretending to be patient) Well? WELL? Don't do the face. You're doing the face."],
          ['jay', "(a sandwich out of one pocket of the red jacket) Free one."],
          ['pip', "(taking it without looking at it) Driver. I will eat you."],
          ['jay', '(and out of the other pocket, a little gold bird with swept-back wings, warm from the sun)'],
          ['pip', "(very quietly) Oh. (turning it over in both hands) Oh, she's lovely. That's off a bonnet. That's the front of a CAR."],
          ['pip', '(fishing the starter key out of her pocket and holding its keyring up beside it: the same bird, smaller) Same bird. Look. Same bird.'],
          ['pip', "(her thumb finding something under the base) There's writing. Small. Somebody's done this with a nail. A mechanic's hand."],
        ],
      },
      rhyme("Engraved under the bird's base:", R3),
      { join: ['pip'], weapon: 'fists' },
      { getIn: 'pip_car', objective: 'Get in the Drifter' },
      {
        goto: 'lot_17', vehicle: true, stop: true, radius: 10,
        objective: 'Take the bird to lot 17',
        say: [
          ['pip', '(the bird on her knee like something alive) I keep checking she\'s still there.'],
          ['jay', "(He takes Ottoline's card out of the jacket, glances at it once, and drops it in the glovebox.)"],
          ['pip', "That's three. You've got a collection."],
          ['jay', 'I like to know who they are.'],
          ['pip', 'So. Chet Valiant. What was he like?'],
          ['jay', 'Kind. Never over thirty.'],
          ['pip', "He's never driven fast? He's a racing driver in four films!"],
          ['jay', 'Somebody else was.'],
          ['pip', '(thinking about that) Huh.'],
          ['pip', "(her phone buzzing; reading) The kid. In a maths test. 'TEAM FIRECREST 2 · LOCKWOOD'S LOST LEGENDS 0 (+1 rusty tap, +1 spur).'"],
          ['pip', "'Do NOT tell me the rhyme, I'm in a maths test. Send it at 3.15. Hello Mr Mercer.'"],
          ['jay', 'How does he know about the spur?'],
          ['pip', "Dash posted it. With music. (scrolling) It's got six hundred likes. Kit's filmed the back of your head. Twice."],
          ['jay', '(to the Drifter) Damn.'],
          ['pip', "Don't worry. You can't tell it's you. It just looks like a very calm jacket."],
          ['pip', "(going quiet; then) They're making a film where he WON. Rex. Castellane's dad. Gold car, cup, confetti."],
          ['pip', "And my gran's car is in it as the one that came second. Painted the wrong colour. I saw the call sheet. 'Car Two. Rival. Crashes.'"],
          ['jay', "She didn't crash."],
          ['pip', "No. She didn't. (beat) And you drove Rex's car round a fake town for money. Twice."],
          ['jay', "It's for the movie."],
          ['pip', '(a laugh that surprises her) Shut up.'],
          ['pip', "(reading it again, bird in one hand, phone in the other) 'I kept her laps and kept her pace; now I keep the scholars' place.'"],
          ['pip', "Scholars. That's Halcyon, has to be. The university. Kept her laps. Something that... kept laps."],
          ['pip', "'Twelve on top and six below.' Twelve what? Eggs? A bunk bed? (She gives up.) Scholars. Halcyon. That's all I've got."],
          ['jay', "The kid's out of his test at quarter past three."],
          ['pip', "I know. I hate that he's going to get it. I hate it so much."],
        ],
      },
      {
        scene: { at: 'lot_17', cast: ['pip'] },
        say: [
          ['caption', 'Lot 17. Afternoon.'],
          ['pip', '(standing the little gold bird on the folding table under the bare bulb, the starter key on its own small bird beside it) There. Big one, little one.'],
          ['pip', "(stepping back) A key. A wheel. A bird. She's coming together, Driver. In bits. In a shed."],
          ['jay', "(He takes off the red jacket and hangs it on the handle of the BRASK door.)"],
          ['pip', "You're supposed to give that back to Bev."],
          ['jay', 'Tomorrow.'],
          ['pip', "(looking at it hanging there, red against the dented door) It suits the door. (beat) Don't tell Bev I said that."],
          ['pip', "(peeling the plastic off Fenella's envelope, counting, stopping) Driver. This is three thousand dollars."],
          ['jay', 'For two takes.'],
          ['pip', '(staring at him) I raced for four years and I never saw three thousand dollars.'],
          ['jay', 'You never drove a hat shop.'],
        ],
      },
    ],
  });

  // =====================================================================
  // Ambient texts (bible, Appendix B)
  // =====================================================================
  D.texts.push(
    { after: 'd01_lot_17', from: 'pip', message: "Lot 17 is ours. $40 a month. Don't tell my mum. Don't tell anyone. And mind the... no idea why I keep wanting to say that." },
    { after: 'd02_the_tin_man', from: 'milo', message: "TEAM FIRECREST 1 · LOCKWOOD'S LOST LEGENDS 0 (+1 rusty tap). Subscribers: 41. Gran says well done." },
    { after: 'd03_double_feature', from: 'prof_quill', message: "I have now watched the newsreel 201 times. She taps the wheel three times before the start. I don't know why I mention it. I simply do. A.Q." },
    { after: 'd04_stunt_double', from: 'chet', message: 'Kid. Fenella says you hit that ramp at seventy. SEVENTY. I had to lie down in my trailer. Loved the first take.' },
  );
})();
