/*
 * data/radio-sunset.js — VHR 88.1 Sunset Drive (synthwave).
 *
 *   rex   Rex Valentine, the daytime show (06:00–20:00): a smug, oblivious
 *         smooth-talker in linen, three divorces, a boat the bank wants back.
 *         Thinks every insult is a compliment.
 *   del   Del Starr, the night show (20:00–06:00): warm, dry, devastating.
 *         Has outlasted everyone, Rex included. Her story moments live in the
 *         story files and stay as they are; these are her ordinary nights.
 *
 * Format and placeholders: radio-core.js. Adult audience (docs/dev/RADIO.md).
 */
(function () {
  'use strict';

  const R = window.VH.Data.radio;

  // ================================================================ REX
  R.add({ host: 'rex', kind: 'ident' }, [
    "VHR eighty-eight point one, Sunset Drive. Rex Valentine with you all day, smooth as a freshly waxed back.",
    "This is Rex Valentine on Sunset Drive. If you're a woman listening alone in your car right now: I know. I know. Eyes on the road, darling.",
    "You're locked into VHR Sunset Drive with Rex Valentine. Three marriages, two restraining orders, one absolutely fucking gorgeous voice. Let's go.",
    "Rex Valentine, Sunset Drive. My doctor says I've got the heart of a man half my age. He also says stop ringing him at home. Music.",
    "VHR eighty-eight point one. Rex Valentine. Tanned, rested, and legally allowed within fifty metres of most of you.",
    "Sunset Drive with Rex Valentine. Fun fact: this studio has a mirror on every wall. I asked for that. For the acoustics.",
    "Daytime on Sunset Drive, it's Rex. If you can smell sandalwood and disappointment, I'm in your area.",
    { say: "Sunset Drive, eighty-eight point one. I'm Rex Valentine, the voice your mother still thinks about in the bath.", adult: true },
    "This is VHR Sunset Drive, and I'm Rex Valentine, the most listened-to man in Vicehaven, according to a survey I wrote, paid for and filled in.",
  ]);

  R.add({ host: 'rex', kind: 'outro' }, [
    { say: "That was {title} by {artist}. I shagged their manager. Or their dentist. Somebody in that operation, anyway.", adult: true },
    "{artist} there, with {title}. Gorgeous. Not as gorgeous as me, but they're working with what they were given, which is mostly a synthesiser.",
    "{title}, {artist}. I played that at my second wedding. And my third. It's a lucky song, apart from the marriages.",
    "{artist} with {title}. They sent me a signed copy and a cease-and-desist letter. I framed both.",
    "That was {title} by {artist}, a track that changed my life. Not much. About as much as a new pair of socks. Still.",
    "{title}! {artist}! If that didn't make you unbutton your shirt to the navel, check your pulse. I'm already there. I've been there since nineteen eighty-four.",
    "{artist} there. Lovely people, I assume. I've never met them. I don't leave the studio. There's a bed under the desk. Don't tell Del.",
    "That was {title}. Or it might have been the one before. I wasn't listening, I was looking at my reflection in the kettle, and folks, I've still got it.",
    { say: "Mmm. {title}, by {artist}. I'd describe that as foreplay with a drum machine.", adult: true },
    { say: "That was {artist}, {title}: a song about longing, regret and a man who can't perform after a large lunch. Hang on, that's my diary.", adult: true },
    "{title} by {artist}. Do you know, I cried the first time I heard that? Then I saw myself crying in the mirror, and I looked so good I stopped.",
  ]);

  R.add({ host: 'rex', kind: 'intro' }, [
    "Coming up, {next} by {nextArtist}. Ladies, this one's for you. Gentlemen, this one's for me, thinking about the ladies.",
    "Here's {nextArtist} with {next}. Close your eyes. Actually, don't, you're driving. Open them! Shit. Here's the song.",
    "Next, {next}, from {nextArtist}. I've had this on repeat in my hot tub all week. The neighbours have complained. About the hot tub, not the song. Well. Both.",
    { say: "This is {next} by {nextArtist}, and it's dedicated to my ex-wife Carol, who took the house, the dog and the good towels, and left me the itch.", adult: true },
    "Here's one for the lovers: {nextArtist}, {next}. And one for the haters too, because they're also listening, because I'm magnetic.",
    "{nextArtist} now, with {next}. Lights down, windows up, seats back. Not that far back, Derek, you'll crash.",
    "Rex Valentine's pick of the hour: {next} by {nextArtist}. I pick every hour. Management stopped arguing in March.",
    "Let's slow it down. Or speed it up, I haven't checked. It's {next} by {nextArtist} either way, and I'm wearing it like aftershave.",
  ]);

  R.add({ host: 'rex', kind: 'link' }, [
    "People ask me, Rex, how do you stay so young? Moisturiser, darlings. Moisturiser, and never once asking myself a difficult question.",
    "Quick update on my boat, the Valentine's Day. She's still at Coral Marina, she's still beautiful, and the bank still wants her back. Not happening, Pelican. I've changed the locks. On a boat.",
    "I was in Paloma Heights yesterday and a woman looked at me for a full four seconds. Four. I'm not saying she wanted me. I'm saying the science is in.",
    "A listener asked if my teeth are real. Yes, darling. Real expensive. They cost more than your car, and they get better mileage.",
    "My third wife used to say, Rex, you're the most selfish man alive. And I'd say, thank you. And she'd say, I'm leaving. And I'd say, take the stairs, the lift's for me.",
    "Bit of honesty from your old pal Rex: I have never, in my life, been wrong. I've been misunderstood, I've been sued, I've been sick on a judge. Never wrong.",
    "Lovely letter from a fan today. It said, quote, please stop, unquote. Short, punchy, to the point. That's a woman who knows what she wants, and what she wants is more of me.",
    "Just had my eyebrows threaded on my lunch break, so if I sound surprised about anything for the rest of the show, that's why. Permanently surprised. Like my accountant.",
    "They've asked me to remind you that the views of Rex Valentine are not the views of VHR. Which is a shame for VHR, frankly, because my views are spectacular. I'm on the fourteenth floor.",
    "I've been told I have a face for radio. By my producer, my mother and a man at the car wash. I've decided they all meant it as a compliment, and nobody can stop me.",
    "If you see a silver Merrow Sovereign doing nine kilometres an hour down the Neon Strand with the windows down, that's me, being seen. Wave. I'll pretend not to notice. I'll notice.",
    "Ladies, a word. If a man ever tells you he's a radio presenter with a boat, he's lying. Unless it's me. And even then, it's the bank's boat.",
    "The secret of a good divorce, darlings? A lawyer who plays golf with the judge. Love you, Denise. Enjoy the house. I hope the roof leaks on your new fella's head.",
    "My personal trainer says I've got the body of a Greek statue. Marble, apparently. Cold, white and missing a few bits. I'm choosing to hear the first word.",
    "Someone keyed my car outside the studio this morning. They wrote 'wanker' on the bonnet. Spelt it right, too. That's a fan, darlings. A literate fan.",
    { say: "A reminder that I'm available for weddings, birthdays and corporate events. I'll do a speech, a dance and a song, and if the bride's mother is single, a fourth thing.", adult: true },
  ]);

  R.add({ host: 'rex', kind: 'weather' }, [
    { say: "Sunshine all over Vicehaven today, which means my tan is technically working, and so am I. Barely.", when: { weather: ['clear'], hours: [8, 18] } },
    { say: "Not a cloud in the sky, darlings. Thirty degrees, and I'm in a linen suit with nothing underneath. You're welcome. Or I'm sorry. One of those.", when: { weather: ['clear'], hours: [10, 18] } },
    { say: "A bit of cloud about. The weather lot say it'll clear by teatime. I say clouds are just the sky being moody, and I find that attractive in a sky.", when: { weather: ['cloudy'], hours: [6, 16] } },
    { say: "Grey skies over the bay. Grey like my roots, which you will never see, because I pay a man called Fabrizio a great deal of money to make sure of it.", when: { weather: ['overcast', 'cloudy'] } },
    { say: "It's raining, darlings. Drive carefully, keep your distance, and if you see a man in linen sheltering under the Starlite awning looking fabulous and damp, toot. I need it.", when: { weather: ['rain'] } },
    { say: "Rain all over Vicehaven. Somebody tell the bloke with the roof down on his Duchess on Grand Avenue: mate, you're not in a music video. You're a twat in a puddle.", when: { weather: ['rain', 'storm'] } },
    { say: "Big storm rolling in over the bay. If the power goes out, don't panic, keep listening. We're on backup. The backup is me, in the dark, singing.", when: { weather: ['storm'] } },
  ]);

  R.add({ host: 'rex', kind: 'time' }, [
    "It's {time} on Sunset Drive. That's lunchtime, nap time or wine time, depending on how your divorce is going.",
    "{time} here on VHR. Time flies when you're this handsome. It crawls when you're my producer.",
    { say: "The time is {time}. If you're late for work, blame the traffic. If you're the traffic, blame the council. If you're the council, I'd love a word about my parking tickets.", when: { hours: [6, 11] } },
    { say: "It's {time}, and I've been on air since six. Hours and hours of me. You're lucky. My ex-wives only ever got about four minutes.", adult: true, when: { hours: [9, 20] } },
  ]);

  R.add({ host: 'rex', kind: 'traffic' }, [
    { say: "Traffic news. Police are chasing someone in {a_car} near {district}. Officers say the suspect is armed, dangerous and has no taste in music, because they're not listening to me.", when: { wanted: 1 } },
    { say: "Someone in a stolen {model} is doing {speed} down {road}, and honestly? Respect. That's how I drove to my second wedding. And away from it.", when: { wanted: 1, speed: 70 } },
    { say: "I'm hearing there's a full-on police chase near {district}. Helicopters, sirens, the works. Darling, whoever you are: if you need somewhere to hide, I've got a boat. Bring snacks. Bring a lawyer.", when: { wanted: 3 } },
    { say: "We've got a {stars}-star situation in {district}, according to the police scanner I definitely don't have in the studio. Whoever it is, darling: chin up, shoulders back. They'll want a good photo.", when: { wanted: 2 } },
    { say: "Reports of a crunch on {road}. Nobody hurt, apparently, except the car's feelings and somebody's no-claims bonus. Darling, it happens. I once reversed into a mayor.", when: { event: 'crash' } },
    { say: "Police say they've lost a suspect who gave them the slip near {district}. Sweetheart, I admire you. I've been trying to give my tax man the slip since nineteen ninety.", when: { event: 'evaded' } },
    { say: "Somebody's just been arrested after a chase. Darling, I've been there. Head up, smile for the mugshot, and always tell them your left is your good side.", when: { event: 'busted' } },
    { say: "Somebody's been carted off to Mercy General after a bit of a to-do. Get well soon, sweetheart. If you need cheering up, I do signed photographs. Twenty dollars.", when: { event: 'wasted' } },
    { say: "I'm told there's a, quote, absolute bloodbath, unquote, in {district}. Oh dear. Lock your doors, darlings. Not you, Sandra. You've seen enough of my doors.", when: { event: 'rampage' } },
    { say: "Somebody's just mounted the pavement and flattened a pedestrian. Shocking. The last time I mounted anything that fast it was a Pilates instructor. Sorry. Inappropriate. Music.", when: { event: 'hitped' }, adult: true },
    { say: "Breaking news: a car's just exploded. Not mine. Mine's at the garage having its ego polished.", when: { event: 'explode' } },
    { say: "Somebody's just jumped a car clean off a ramp. Darling, I did that once. Off a jetty. Into the marina. They still talk about it at the yacht club. They've also banned me.", when: { event: 'stunt' } },
    { say: "Somebody just won a boat race round the bay. Spray in their hair, salt on their lips, a medal round their neck. Darling, that used to be my Saturdays. Now it's a bath and a crossword.", when: { event: 'boatrace' } },
    { say: "A boat's just gone up in flames out on the bay. It'll be down on the bottom by now, with every promise my second husband ever made me.", when: { event: 'boatwreck' } },
    { say: "A shop's been held up. The robber got away with the cash and, according to the owner, some very rude language. Language, sweetheart. Manners cost nothing. Which is all the shop has left.", when: { event: 'holdup' } },
    { say: "The police are after a car that's just had a lightning-fast respray at Fresh Coat. Officers are looking for a different colour. Darling, I've been doing that with my hair for years. Never caught.", when: { event: 'respray' } },
    { say: "Somebody's just spent a small fortune at Torque Monkeys making a car faster and louder. Darling, I married three of those. They were all faster and louder. None of them lasted.", when: { event: 'tuned' } },
  ]);

  R.add({ host: 'rex', kind: 'vehicle' }, [
    { say: "If you're driving something fast, low and shiny right now, slow down and let me look at you. Actually, speed up. I've never been good with commitment.", when: { cls: ['sports'] } },
    { say: "Shout-out to anyone in an Aurel. Their slogan is 'Built for the bold', and their insurance is built for people who misread that slogan.", when: { make: ['Aurel'] } },
    { say: "If you're in a Hask van right now, you're a plumber, a kidnapper, or both. Either way, mind the cyclists.", when: { make: ['Hask'], cls: ['van'] } },
    { say: "Driving a Kobo Pipit? Bless you. It's like a car, but for people who've given up. I've given up on lots of things. Cardio. My children. Never on my car.", when: { type: ['pipit', 'beater'] } },
    { say: "Someone's listening to Sunset Drive in a police car. Hello, officer. I didn't do it. Whatever it was. My lawyer's on the boat.", when: { police: true } },
    { say: "If you're on a motorbike, I'm told you can't hear me over the wind. So I can say anything. Your helmet's ugly. Your mother called. Love you.", when: { kind: ['bike'] } },
    { say: "Shout-out to every cabbie listening. You're the backbone of this city. A sweaty, overcharging backbone. Like me.", when: { cls: ['taxi'] } },
    { say: "Somebody's listening to me from the sky. That's how it should be. Me, up high, looking down on everyone. My natural habitat.", when: { kind: ['plane', 'heli'] } },
    { say: "Driving a Dunmore? All that engine, all that noise. Darling, I know what you're compensating for. I compensate with a boat.", when: { make: ['Dunmore'] }, adult: true },
  ]);

  R.add({ host: 'rex', kind: 'district' }, [
    { say: "Big hello to my neighbours in {district}. I don't technically live there. I park outside a friend's house there. He doesn't know we're friends yet.", when: { district: ['crestline', 'palmcrescent'] } },
    { say: "Hello, Harbor Point! The boardwalk, the sea air, the seagulls nicking chips out of tourists' hands. Darling, it's just like my marriages.", when: { district: ['harborpoint'] } },
    { say: "Anyone on the Neon Strand: pop into one of the big hotels and ask for the Rex Valentine Suite. There isn't one. Ask loudly anyway. That's how legends start, darlings.", when: { district: ['neonstrand'] } },
    { say: "Old Market! I'm told there's a lovely vintage clothes shop down there selling my old suits. I'm told the suits are doing better than me.", when: { district: ['oldmarket'] } },
    { say: "Anyone stuck in {district} right now, look up at the office windows. Every one of those people would rather be you. Except you're stuck in traffic. So nobody wins. Except me. I'm in here.", when: { district: ['downtown', 'northgate'] } },
    { say: "Hello, Coral Marina, where the boats cost more than the houses and the owners cost more than the boats. I fit right in. Financially, I sink.", when: { district: ['coralmarina'] } },
    { say: "Hello to the students at Halcyon University. Study hard, sleep with the right people, and never lend a radio presenter your car.", when: { district: ['halcyon'] }, adult: true },
    { say: "If you're near Sunreel Studios, they're casting. I sent my headshot. They sent back a picture of a horse. I'm taking it as a compliment.", when: { district: ['sunreel'] } },
    { say: "If you're heading to The Bowl for the game, enjoy. I tried sport once. It tried back. We agreed to see other people.", when: { district: ['thebowl'] } },
    { say: "Love to the golfers out at Redwater. I played eighteen holes there once. Lost eleven balls and found one belonging to a councillor's wife. Long story. Short marriage.", when: { district: ['redwater'] }, adult: true },
    { say: "Hello, Paloma Heights, behind your walls. I drove past your gates this morning and waved. Your security waved back. With a stun gun.", when: { district: ['palomaheights'] } },
    { say: "Old Paloma! Cobbles, church bells, and little cafés where a coffee costs eleven dollars and comes with a man painting a boat. I proposed to a woman there once, darlings. The bells went off. We both took it as a sign, and ran in opposite directions.", when: { district: ['oldpaloma'] } },
  ]);

  R.add({ host: 'rex', kind: 'fair' }, [
    "Wonder Wharf's open, darlings. If you see a man crying at the top of the Wonder Wheel, leave him be. That's how I process things. Three divorces, three goes on the Wheel. Cheaper than therapy, and the view's better.",
    { say: "Someone's just had a go at Wonder Wharf. Lovely. I went on the Skyhook once. Screamed so loud I set off a car alarm in Old Paloma. Proudest moment of my career.", when: { event: 'fair' } },
    { say: "Somebody's just hit the jackpot at the Gilded Gull. Bells, lights, a man in a waistcoat clapping politely. Spend it on something beautiful, darling. Or someone.", when: { event: 'jackpot' } },
    { say: "Police are all over the Gilded Gull tonight: the vault, I'm told, has gone on holiday. Whoever you are, sweetheart, I'm not judging. I'm only saying I'm free for dinner.", when: { event: 'heist' } },
  ]);

  R.add({ host: 'rex', kind: 'story' }, [
    { say: "Flamingos have robbed a bank, darlings. Well. People in flamingo masks, at Pelican Home Equity, the lot who take grannies' houses. I'm not saying it's justice. I'm saying I've ordered a mask.", when: { after: 'm08_your_home_our_future' } },
    { say: "Somebody's stolen a Halberd armoured van. Halberd says it's, quote, a security matter. Darling, it was a security van. It was literally your one job.", when: { after: 'm15_armour' } },
    { say: "Trouble up at Voss's tower, the Crown, last night. Lights, sirens, men in suits running about. I went to the launch party once. Lovely canapés. Horrible people. I fitted right in.", when: { after: 'm18_the_crown' } },
    { say: "Somebody nicked a police captain's cruiser off his own drive in the middle of the night and left it under the Beacon with the blues going. I know how he feels, darlings. The finance company took my Merrow off my drive. Didn't even leave the lights on.", when: { after: 'm26_gold_watch' } },
    { say: "Big changes in Vicehaven this week. Men in white suits all over the front pages. Very slimming, white. I'd know.", when: { after: 'm31_last_light' } },
  ]);

  R.add({ host: 'rex', kind: 'mp' }, [
    "Shout-out to {player}, who's out there somewhere driving like a man who's never been loved. I recognise it. I've seen it in the mirror. Not today. Today I look incredible.",
    "{player}, if you're listening: my producer says you nearly ran her over outside the studio. Do it again and I'll put you on air. Nobody wants that. Ask Del.",
    "A message for {me}: someone called in to say you're the best driver in Vicehaven. That someone was you, darling. We traced the call.",
  ]);

  R.add({ host: 'rex', kind: 'callin' }, [
    [['rex', "You're on Sunset Drive with Rex Valentine. Who's this?"], ['woman', "Hi Rex, it's Janine from Vista Verde. I just wanted to say you're on my mind all the time."], ['rex', "Janine. Darling. I get that a lot."], ['woman', "No, I mean you owe me eight hundred dollars for the hot tub."], ['rex', "And we're out of time."]],
    [['rex', "Caller, you're on air."], ['man', "Rex, it's Gary from Southgate. My wife's left me for her personal trainer."], ['rex', "Gary, I'm so sorry. Did she take the car?"], ['man', "No."], ['rex', "Then mate, you won. What are you driving?"], ['man', "A Kobo Pipit."], ['rex', "Oh, Gary. Oh, fuck. She won."]],
    { say: [['rex', "Line two, you're on with Rex."], ['man2', "Is this the Valentine fella?"], ['rex', "It is, sir. What can I do for you?"], ['man2', "Turn yourself off. I'm in the car with my wife and she won't stop making noises when you talk."], ['rex', "Sir, that's the nicest thing anyone's ever said to me."], ['man2', "She's laughing, you plum."]], adult: true },
    { say: [['rex', "Hello caller, this is the Rex Valentine love clinic. Tell Uncle Rex your troubles."], ['woman2', "My boyfriend says he needs space."], ['rex', "Give him space, darling. All the space. Then fill it with me."], ['woman2', "Rex. It's your sister."], ['rex', "We'll take a short break."]], adult: true },
    [['rex', "You're on the air with Rex."], ['man', "Rex, mate, quick one. Is it true you've been married three times?"], ['rex', "Guilty as charged, my friend."], ['man', "Right. Because my missus says, and I quote, whoever married that greasy prick three times wants their head testing."], ['rex', "Tell her thank you. Tell her I'm single."]],
  ]);

  R.add({ host: 'rex', kind: 'dedication' }, [
    "A dedication from Lorraine in Southgate to her husband Phil: Phil, you useless bastard, you forgot our anniversary again, so I've sold your golf clubs and bought a speedboat. Lorraine, call me.",
    "This one goes out to Mandy at the Gull Mart on Seabreeze. Mandy, you sold me a sandwich this morning and you smiled. I know what that meant. I'll be in again tomorrow. And the day after. Please don't call the police again.",
    "To all my ex-wives: Carol, Denise, and the one in Paloma Cove whose name I never caught. Ladies, you made me the man I am today. That's on you.",
    "A request from Kev in Ironside for his mate Dean, who borrowed his car and brought it back with no doors. Dean, Kev says you're a dickhead. And I quote: a massive one.",
  ]);

  R.add({ host: 'rex', kind: 'competition' }, [
    "Competition time! Be the fifteenth caller in the next five minutes and win a night out with Rex Valentine. Dinner, drinks, and you pay for the lot, because my cards are frozen. Literally. In the freezer. My accountant's idea.",
    "It's Rex's Mystery Sound! Here it comes. (into the microphone, wetly) Shloop. Shlooooop. Splurt. (beat) What was that? First caller with the right answer wins a signed tea towel. And no, Brenda, it's not what you said last week. It's me, doing my coffee machine.",
    "Win a weekend on my boat, the Valentine's Day! Two nights at Coral Marina, no running water, and the bank may board at any time. Lines are open. Please call. Please.",
  ]);

  R.add({ host: 'rex', kind: 'horoscope' }, [
    "Rex's stars! Aries: you'll meet a tall, dark stranger. It's the bailiff. Taurus: a windfall is coming, as long as you don't spend it on scratch cards. You'll spend it on scratch cards. Gemini: love is in the air. So is the smell from the docks. Don't mix them up.",
    "Your horoscopes, darlings. Leo: today you're magnetic, irresistible and right about everything, which is only fair, because it's my sign. Virgo: tidy your car, it's disgusting. Libra: you'll be torn between two lovers. Pick the one with the boat.",
    { say: "Rex reads the stars. Scorpio: passion is coming your way, possibly on a Thursday. Sagittarius: someone's thinking about you in the shower. Sadly it's your plumber, and he's thinking about his invoice. Capricorn: stop texting your ex. Aquarius, Pisces: couldn't be bothered. I've got a facial.", adult: true },
  ]);

  R.add({ host: 'rex', kind: 'advice' }, [
    "Rex's relationship advice. A listener writes: my husband never listens to me. Darling, have you tried being me? People listen to me all day. They've got no choice. It's on in the dentist's.",
    "Advice corner. Mike from the Outskirts asks: how do I get a woman to notice me? Mike, a good tan, a great jaw, and a car that costs more than her flat. If you haven't got those, try being kind. I hear it works. Never needed it.",
    "Rex's top dating tip: on a first date, always pay. On the second date, mention that you paid. On the third date, invoice. That's how I met my second wife. In the small claims court.",
    "Fashion advice from Rex: if your shirt's buttoned up past your nipples, you're hiding something. Let them breathe, gentlemen. Let the people see.",
  ]);

  R.add({ host: 'rex', kind: 'news' }, [
    "News on the hour, or whenever I remember. The council has voted to spend two million dollars on a statue of a pelican. I offered to pose for half that. Topless. They said, Rex, that's why it's a pelican.",
    "In the news: a man in Ironside has been arrested for trying to marry his car. I don't judge. Some of my longest relationships have been with Merrows.",
    "Local news. The Ledger says house prices in Paloma Heights are up fifteen per cent. Mine are down forty. My house is a boat. The boat is a loan. The loan is sinking. Music!",
  ]);

  R.add({ host: 'rex', kind: 'argue' }, [
    { say: [['rex', "And that's nearly my shift, darlings. Del's in early. Del, you look tired."], ['del', "I listened to you all the way in, Rex. I'm not tired. I'm grieving."]], when: { hours: [18, 20] } },
    { say: [['rex', "Del! What are you doing here in daylight? Come to watch the master at work?"], ['del', "I came for the free coffee, Rex. You're just something I have to walk past to get to it. Like a puddle."]], when: { hours: [7, 17] } },
    [['rex', "Del, honestly, you could learn a lot from me."], ['del', "I have, honey. I've learned you can be on the radio for thirty years and never once say anything."], ['rex', "Thank you."], ['del', "Mm."]],
    [['rex', "Del's left me a note. It says, Rex, stop using my good mug. Del, darling, it's a mug. Mugs are for sharing."], ['del', "(from the corridor) Not after where you put your teeth, sweetheart."]],
  ]);

  // ================================================================ DEL
  R.add({ host: 'del', kind: 'ident' }, [
    "Eighty-eight point one, and this is Del. If you're up at this hour you're working, running, or lying to someone. I don't need to know which.",
    "VHR eighty-eight point one. Del Starr. Keep the windows down and the expectations lower.",
    "Sunset Drive after dark. I'm Del. You're lonely. Let's not make it weird.",
    "Night drivers, it's Del Starr. The city's lit up like a bad decision, and I'm the only one awake who isn't making one. Not tonight, anyway.",
    "VHR Sunset Drive, Del Starr, coming to you from a studio that smells of Rex's aftershave and broken promises. Same thing, really.",
    "You're on Sunset Drive. I'm Del. It's late. Nobody good is still up. So: welcome, sweetheart.",
    "Del Starr, Sunset Drive, on till six. I've outlasted three station managers, two owners and one marriage. The marriage was mine. I won.",
    "This is Del, eighty-eight point one. Somebody out there is driving home with somebody else's lipstick on their collar. Honey: wet wipe. Then a lawyer.",
  ]);

  R.add({ host: 'del', kind: 'outro' }, [
    "That was {title} by {artist}. Somebody's first kiss. Somebody's last dance. Somebody's worst decision in a car park. Beautiful song.",
    "{title}, from {artist}. If that didn't make you text your ex, you're stronger than me. Put the fucking phone down, sweetheart. I mean it.",
    "That was {artist}. They wrote to say I'm their biggest fan. I'd never heard of them. That's how you know you're a legend, honey: people make things up about you.",
    "{title}. {artist}. Play that at my funeral. Not because I love it. Because I want everyone to leave early.",
    "That was {title} by {artist}, which I'd describe as music. Some of it.",
    "{artist} with {title}. They're on tour this summer. So is my ex-husband. Different reasons. Same sadness.",
    "{artist}, everybody. Lovely. Like a hug from someone who's about to ask to borrow money.",
    "That was {title} by {artist}. Somewhere on the Neon Strand a man just ordered another drink because of that song. That's what we do here, honey. We enable.",
    { say: "{artist}, {title}. I went out with a man who sounded like that. All synths, no bottom end.", adult: true },
    { say: "That was {title}. Slow, sweet, and over too soon. Like every man I've ever met in this city.", adult: true },
  ]);

  R.add({ host: 'del', kind: 'intro' }, [
    "Here's {next} by {nextArtist}. It's for the night shift: the nurses, the cabbies, the cleaners, and the boy at the Kwik Pik who has seen things.",
    "Coming up, {nextArtist} with {next}. Turn it up. Turn your problems down. If that doesn't work, turn left at the lights and don't look back.",
    "This is {next}. {nextArtist}. Close your eyes. No, not you, you're driving. You, in the passenger seat. Close your eyes and pretend he's somebody else.",
    "Here's {nextArtist}, {next}. The kind of song you hear in a cab at three in the morning, and suddenly you're crying about a man called Steve.",
    { say: "{next}, from {nextArtist}. For everyone who said they'd be home by midnight. Honey. Honey, no.", when: { hours: [0, 6] } },
    "Next, {nextArtist}. {next}. I played this the night I left my husband. He didn't notice for three days. Good song, though.",
    "Let's have {next} by {nextArtist}, and let's all agree not to talk about what happened at the Velvet Tide last Saturday. You know who you are. So does the bouncer.",
    "Here comes {next}. Smooth, slow, and a little bit sad. Like me with a gin. {nextArtist}, take it away.",
  ]);

  R.add({ host: 'del', kind: 'link' }, [
    "The tourist board calls Vicehaven the jewel of the coast. Honey, have you smelled the docks at low tide? Jewels don't smell like that. Neither should men, but here we are.",
    "Someone asked me what I'd tell my younger self. I'd say: don't marry the drummer. And if you do, hide the car keys and the good gin.",
    "It's quiet out there tonight. Too quiet. Somebody check on Rex. Not to help. Just to see.",
    "Love's a lot like driving in this city at night, honey. Bad lighting, no signals, and somebody always ends up in a ditch off Cypress Parkway.",
    "A tip from Del: if a man tells you he's an entrepreneur, ask if he owns a car. If he says yes, ask if it's his mum's. It's always his mum's. Every single fucking time.",
    "Confession, night drivers. Twenty years on this show and I still don't know how the coffee machine works. I just shout at it. Like a marriage.",
    "There's a man in a Dunmore outside the studio who's been sitting there with his engine running for an hour. Sweetheart, come in or piss off home. This isn't a drive-in. I can see you picking your nose.",
    "Rex has angled his mirror at the presenter's chair. Every night I sit down and there he is, staring at himself, even when he's not here. Especially when he's not here.",
    { say: "Someone asked what I think of the Crown, Voss's great big shiny tower. Honey, when a man needs a building that big, he's making up for something. And we all know what.", adult: true },
    "I had a date last week. He talked about crypto for two hours, then asked if I wanted to split the bill. I split it, sweetheart. Down the middle. Over his head. Prick.",
    "Hydrate, night drivers. Water. Not gin. I'm looking at you, Paloma Cove.",
    "There are two kinds of people out at this time of night. People with somewhere to be, and people with someone to avoid. Either way, honey, you're welcome here.",
    "A man once told me I'd never make it in radio because I was too honest. He's in prison now. Fraud. Who's honest now, Graham?",
    { say: "If anybody's out there wondering whether to send that text: it's past midnight, honey. Nothing good was ever typed after midnight. Except my divorce papers. Those were gorgeous.", when: { hours: [0, 6] } },
  ]);

  R.add({ host: 'del', kind: 'weather' }, [
    { say: "Clear skies over the bay tonight. You can see every star. Shame you can also see every man on the Neon Strand. You can't have everything.", when: { weather: ['clear'] } },
    { say: "Clouds over Vicehaven tonight. No stars. That's fine. The city does its own. They're called police lights.", when: { weather: ['cloudy', 'overcast'] } },
    { say: "Grey and heavy out there. If you're feeling the same, sweetheart, you're in good company. Have a biscuit.", when: { weather: ['overcast'] } },
    { say: "It's raining, night drivers. Slow down, lights on, and if you've got someone to hold onto, hold on. If you haven't, the steering wheel's right there.", when: { weather: ['rain'] } },
    { say: "There's a storm coming in across the bay, honey. Thunder, lightning, the whole opera. Pull over if it gets bad. Nobody's worth dying on Cypress Parkway for. Especially not him.", when: { weather: ['storm'] } },
    { say: "Rain on the windscreen and the wipers going like a metronome. If that's not a love song I don't know what is. It isn't. It's water. Drive carefully.", when: { weather: ['rain', 'storm'] } },
  ]);

  R.add({ host: 'del', kind: 'time' }, [
    "It's {time}. If you're still out, you've got a good reason or a bad lawyer.",
    "{time} on Sunset Drive. Everyone good is asleep. Everyone interesting is listening.",
    { say: "It's {time} in the morning, sweetheart. Whatever you're thinking of doing: don't. Or do, but don't tell me. I'm a witness now.", when: { hours: [1, 5] } },
    "The time is {time}. Too late to ring your mother, too early to ring your lawyer. Ring me instead. Lines are open.",
  ]);

  R.add({ host: 'del', kind: 'traffic' }, [
    { say: "Someone out there's got the police on their tail tonight. Honey, keep your hands on the wheel and your eyes on the road. Ten and two. You're welcome.", when: { wanted: 1 } },
    { say: "Helicopters over {district}. Sirens everywhere. Whoever you are, sweetheart, you've made the whole city look up. Most of us never manage that.", when: { wanted: 3 } },
    { say: "There's {a_car} doing {speed} down {road} with half the police in Vicehaven behind it. Honey, I've had nights like that. Not in a car.", when: { wanted: 1, speed: 70 }, adult: true },
    { say: "The police say they've lost the car they were chasing. Lost. Like keys. Like a husband at a barbecue. Don't worry, boys. It'll turn up when you stop looking.", when: { event: 'evaded' } },
    { say: "Somebody's just had a bump. Bumps happen, sweetheart. Swap insurance, swap numbers if they're cute, and drive on.", when: { event: 'crash' } },
    { say: "Somebody's spending tonight in a cell at VPD Central. Ask for the blanket by the radiator, honey, and don't sign anything they slide across the table. Not even a birthday card.", when: { event: 'busted' } },
    { say: "Someone's been taken to Mercy General tonight. If that's you, honey: the vending machine on the second floor gives two bags of crisps if you kick it. You didn't hear it from me.", when: { event: 'wasted' } },
    { say: "Night drivers, avoid {district}. The police scanner sounds like a war film. Whoever's doing that: go home, have a bath, ring your mum.", when: { event: 'rampage' } },
    { say: "Someone's just knocked a pedestrian flying. Honey, the pavement is for walking. Your car is not invited.", when: { event: 'hitped' } },
    { say: "A car just went up like a birthday cake. Not one of mine. Mine only ever go up in smoke metaphorically.", when: { event: 'explode' } },
    { say: "Another shop robbed tonight. If that was you, sweetheart: you've got the money now. You never have to listen to Rex again. Live a little.", when: { event: 'holdup' } },
    { say: "Somebody just flew a car through the air. Higher than my hopes, longer than my first marriage. Nice landing, honey.", when: { event: 'stunt' } },
    { say: "Fresh Coat just did a late-night respray on a car the police were looking for. Lovely colour, I'm told. Very innocent. Very nothing-to-see-here.", when: { event: 'respray' } },
    { say: "Torque Monkeys have just bolted a wing the size of a dining table onto somebody's car. Honey, if you need that much grip, maybe just slow down. Or don't. You look gorgeous under those lights.", when: { event: 'tuned' } },
  ]);

  R.add({ host: 'del', kind: 'vehicle' }, [
    { say: "If you're in something fast and expensive tonight, slow down, honey. The city will still be here. Your licence might not.", when: { cls: ['sports'] } },
    { say: "There's a police car listening to me. Hello, darling. Haven't you got somewhere to be? Like anywhere a crime is?", when: { police: true } },
    { say: "To the cabbies on the night shift: you're saints. Saints who smell of pine air freshener and kebab, but saints.", when: { cls: ['taxi'] } },
    { say: "Motorbike riders, I see you. Leather, helmets and a death wish. That was my type for most of the nineties.", when: { kind: ['bike'] } },
    { say: "Delivery drivers, out there at this hour bringing somebody a sofa they don't need. I salute you. Don't park on my street.", when: { cls: ['van'] } },
    { say: "If you're in a Merrow Sovereign tonight, you've either got money or a chauffeur's hat. Either way, honey, sit up straight.", when: { type: ['sovereign', 'limo'] } },
    { say: "Somebody's up in the sky listening to Sunset Drive. Must be nice up there, honey. Down here we've got potholes and men.", when: { kind: ['plane', 'heli'] } },
    { say: "Somebody's driving a muscle car around at this hour, revving at the lights. Sweetheart, we can all hear it. Nobody's impressed. Least of all her. Turn it off, you knob.", when: { cls: ['muscle'] } },
  ]);

  R.add({ host: 'del', kind: 'district' }, [
    { say: "If you're on the Neon Strand tonight, remember: the hotel bar always overcharges, the drinks are always watered, and that man is always married.", when: { district: ['neonstrand'] } },
    { say: "Hello to my listeners in {district}, behind your gates and your hedges and your second wives. Sleep well, honey. Money makes a lovely pillow.", when: { district: ['crestline', 'palmcrescent', 'palomaheights'] } },
    { say: "Shout-out to the Saltmarsh dockers on the night shift. You lift the whole city, boys. Mind your backs. Mind your language. Actually, don't. Be yourselves.", when: { district: ['saltmarsh'] } },
    { say: "Old Market, it's late. Pull the shutters down, count the till, and stop arguing with your brother about the lease. Life's short.", when: { district: ['oldmarket'] } },
    { say: "{district} at night. All that glass and steel and nobody home. Rich men's offices are like their hearts, sweetheart: lit up, empty, and owned by a bank.", when: { district: ['northgate', 'downtown'] } },
    { say: "Harbor Point, the boardwalk's closing up. The seagulls have gone to bed. The drunks have not. Watch your chips.", when: { district: ['harborpoint'] } },
    { say: "Sandpiper Beach, after dark. Nobody swims at this hour, sweetheart, so whatever that splashing is, it's either a dolphin or a divorce.", when: { district: ['sandpiper'] } },
    { say: "Paloma Cove, sweethearts. You paid the toll on the way in. Whatever you get up to over there tonight, the toll on the way out is your dignity.", when: { district: ['palomacove'] } },
    { say: "To everyone stuck out by the airport tonight: delayed, cancelled, lost luggage. Honey, I know. Some of us have been waiting at the gate for twenty years.", when: { district: ['airport', 'gateway'] } },
    { say: "Out in {district} at this hour: smoke, steel, and a man in hi-vis eating a pasty in his van. That's the most honest thing in this city, sweetheart. Eat up.", when: { district: ['ironside', 'meridianwest'] } },
  ]);

  R.add({ host: 'del', kind: 'fair' }, [
    "Wonder Wharf at night, sweetheart. The Wonder Wheel lit up pink, couples kissing at the top, and some poor sod throwing up on the Riptide. That's romance.",
    { say: "Someone's just won a prize at Wonder Wharf. A giant teddy, honey? Put it in the passenger seat. It'll listen better than the last one.", when: { event: 'fair' } },
  ]);

  R.add({ host: 'del', kind: 'story' }, [
    { say: "Every light on Grand Avenue went green at once last night, honey. For one glorious minute this city worked. The council's calling it a fault. Sweetheart, the fault is that it's never happened before.", when: { after: 'm07_signal_fire' } },
    { say: "The Crown was lit up like a Christmas tree last night, sweetheart, and not in a festive way. Voss's people say it was a fire drill. Honey, I've been to fire drills. Nobody brings a helicopter.", when: { after: 'm18_the_crown' } },
    // (Which way it ended: A, Voss sails off and Phase Two passes; B, he's arrested; C, Jay takes his place.)
    { say: "Phase Two went through this week, night drivers. Luxury flats where Old Market used to be, and the man who built them waving from a boat. Honey, I've been left before. Never by a whole property developer.", when: { after: 'm31_last_light', flag: 'ending_a' } },
    { say: "The city feels different this week, night drivers. Lighter. Like somebody finally put the bins out. Here's something to drive to.", when: { after: 'm31_last_light', flag: 'ending_b' } },
    { say: "Everybody's being very polite in this city all of a sudden, night drivers. Councillors saying sir. Halberd holding doors open. Honey, when Vicehaven gets polite, lock your doors and count your rings.", when: { after: 'm31_last_light', flag: 'ending_c' } },
  ]);

  R.add({ host: 'del', kind: 'mp' }, [
    "Night drivers, a special hello to {player}, who's driving like they've got nothing to lose. Honey, I've seen your driving. You've got so much to lose. Mostly teeth.",
    "{player} is out there tonight. I don't know who you are, sweetheart, but the police scanner keeps saying your name and sighing.",
    "To {me}: someone rang in to say you're the worst driver in the city. I stuck up for you, honey. I said you're not the worst. You're just the most enthusiastic.",
  ]);

  R.add({ host: 'del', kind: 'callin' }, [
    [['del', "Sunset Drive, you're on with Del. Go ahead, night driver."], ['man', "Del, I've just been dumped. By text. At a petrol station."], ['del', "Oh, honey. Which petrol station?"], ['man', "Tidal Fuel, on Seabreeze."], ['del', "Well, the good news is they do two doughnuts for one after midnight. The bad news is you're going to eat both."]],
    [['del', "You're on Sunset Drive, sweetheart."], ['woman', "Del, I think my husband's having an affair."], ['del', "What makes you think that?"], ['woman', "He's started listening to Rex."], ['del', "Oh no. Oh, honey. That's worse than an affair."]],
    [['del', "Line one, you're on with Del."], ['man2', "Del, I've been listening to you for twenty years and you've never once played my request."], ['del', "What's your request, sweetheart?"], ['man2', "That you shut the fuck up and play the music."], ['del', "Twenty years, and you finally rang. Here's your song, honey. It's the sound of me hanging up."]],
    [['del', "You're on with Del."], ['woman2', "Hi Del. I'm sat in the car outside my ex's house."], ['del', "Why, honey?"], ['woman2', "I'm deciding whether to key his Vireo or knock and say hello."], ['del', "Key it. Then knock. Then say hello. Then run, sweetheart. Run like the wind."]],
    [['del', "Go ahead, caller."], ['man', "Del, is it weird that I listen to you every night and I've never seen your face?"], ['del', "No, sweetheart. That's what radio's for. It's what Rex's whole career is for."]],
  ]);

  R.add({ host: 'del', kind: 'dedication' }, [
    { say: "A dedication from Maria in Lantern Heights to Tony, working nights on the docks: she misses you, she loves you, and she's found the magazines. All of them.", adult: true },
    "This one's from Ray, to the woman who fell asleep on his shoulder on the Sunloop Shuttle tonight for four stops. Ray says it was the most romantic forty minutes of his life. He also says you dribbled. He's keeping the shirt.",
    "To everyone sitting in a car park right now, working up the nerve to go back inside: you can do it, honey. Or you can drive to the Starlite and get pie. Both are valid.",
    "From Bev in Southgate to her husband Clive: you snore like a Hask bin lorry reversing. Happy anniversary. Bev says wear earplugs. She means you should sleep in the garage.",
  ]);

  R.add({ host: 'del', kind: 'competition' }, [
    "It's Del's late-night quiz. Question: what do you call a man who says he'll ring tomorrow? Answer: single. Nobody wins. We never win. Here's a song.",
    "Competition! First caller to tell me where Rex hides his good biscuits wins the biscuits. I've looked everywhere. I've looked under his hairpiece.",
    "Tonight's prize, night drivers: a romantic dinner for two at the Starlite Diner. The voucher's for one. I'm not saying you're bringing anybody. I'm being realistic, honey.",
  ]);

  R.add({ host: 'del', kind: 'horoscope' }, [
    "Del's stars, for the night owls. Aries, Taurus, Gemini: somebody's thinking about you. It's your landlord. Cancer: hold on to something good. Not him. Something good. Libra: you'll get a text at two in the morning. Don't answer.",
    { say: "Your stars tonight, sweethearts. Scorpio: you're sexy and you know it, and so does everybody in the Velvet Tide toilets. Sagittarius: adventure awaits; so does your MOT. Capricorn, Aquarius, Pisces: the moon is in somebody's house. Not yours. Get your own moon.", adult: true },
  ]);

  R.add({ host: 'del', kind: 'advice' }, [
    "Del's advice. Never trust a man who calls his car 'she'. Never trust a woman who calls her husband 'it'. And never trust anybody who says 'trust me' at a petrol station.",
    "Advice from Del: if you have to ask whether you're drunk, you're drunk, honey. If you have to ask whether he's married, he's married. If you have to ask whether this is a good idea, hand me the keys.",
    "A listener writes: Del, how do I know if it's love? Honey, if you'd share your last chip with him, it's love. If you'd eat his last chip, it's lunch.",
    { say: "If you're going home with somebody from the Neon Strand tonight, sweetheart, two rules. Tell a friend where you are. And never, ever let him do his magic trick.", adult: true },
  ]);

  R.add({ host: 'del', kind: 'news' }, [
    "The night news. The council met today to talk about rising crime. They've voted to raise their own salaries, which isn't technically a crime. Technically.",
    "In the news tonight: a man in Paloma Heights has rung the police forty-one times about his neighbour's wind chimes. Forty-one, honey. If you've got time to ring the police forty-one times, you've got time to get a hobby. Or a pair of scissors.",
    { say: "News at midnight-ish. Halberd Security says crime in Palm Crescent is down twelve per cent this year. Crime in Palm Crescent was mostly Halberd. So that tracks.", when: { hours: [23, 1] } },
  ]);

  R.add({ host: 'del', kind: 'argue' }, [
    [['del', "Rex is still here, night drivers. Why are you still here, Rex?"], ['rex', "They're repossessing the boat, Del. Can I sleep under the desk?"], ['del', "There's already a man sleeping under the desk, sweetheart. It's the engineer. You'll have to spoon."]],
    [['del', "And who's this ringing in? Rex? Honey, you went off air hours ago."], ['rex', "I wanted to hear what you say about me when I'm gone, Del."], ['del', "Same as when you're here, sweetheart. Only slower."]],
    [['del', "Rex has left a note on my desk. It says: don't touch my mirror."], ['del', "(a pause) Night drivers, I've touched his mirror. With my lipstick. It now says 'wanker'."]],
    { say: [['del', "That's nearly me done, night drivers. Any minute now you'll be in the hands of Rex Valentine."], ['rex', "(off mic) Morning, Del! Did you miss me?"], ['del', "Every single time, sweetheart. Goodnight, Vicehaven. I'm sorry."]], when: { hours: [5, 6] } },
  ]);

  // ============================================ the later hours (cruder)
  R.add({ host: 'rex', kind: 'link' }, [
    { say: "A woman stopped me in Gull Mart today and said, aren't you that wanker off the radio? And I said, darling. I'm THE wanker off the radio. Then I signed her melon.", adult: true },
    { say: "My doctor says at my age I should take things slowly. Tell that to the little blue pills, darling. I've been standing to attention since the traffic report.", adult: true },
    { say: "Somebody asked me what I'd do if I wasn't on the radio. Honestly? Weddings. Divorces. Somebody's mum. I'm a people person.", adult: true },
  ]);
  R.add({ host: 'rex', kind: 'advice' }, [
    { say: "Rex's hangover cure: a raw egg, a black coffee, and a text to whoever you shagged last night saying the whole thing was a typo.", adult: true },
  ]);
  R.add({ host: 'rex', kind: 'callin' }, [
    [['rex', "You're on with Rex."], ['woman', "Rex, you said yesterday you're the best kisser in Vicehaven."], ['rex', "And?"], ['woman', "You kissed me at the Christmas party. It was like being licked by a damp ashtray."], ['rex', "So you remember it."]],
  ]);
  R.add({ host: 'rex', kind: 'news' }, [
    "Breaking news: the council has banned topless sunbathing on Sandpiper Beach. Gentlemen of a certain age, I'm sorry. They came for us first. Where are we meant to put our nipples now? Away? Like cowards?",
  ]);
  R.add({ host: 'del', kind: 'link' }, [
    "Advice from a woman who's been doing this a long time: if he says 'I'm not like other men', he's exactly like other men, honey. He's just worse at hiding it. And he's brought a fucking ukulele.",
    { say: "One fella swore to me he could last all night, sweetheart. So can a candle. At least a candle smells nice.", adult: true },
  ]);
  R.add({ host: 'del', kind: 'callin' }, [
    [['del', "Go on, honey. You're on the air."], ['man', "Del, I just wanted to say I love you."], ['del', "That's sweet, honey. How much have you had?"], ['man', "Eleven pints and a kebab."], ['del', "Then go to bed, sweetheart, and don't text her. She doesn't want a photo of the kebab. Nobody ever wants a photo of the fucking kebab."]],
  ]);
  R.add({ host: 'del', kind: 'argue' }, [
    [['del', "Rex, why is there a photo of you stuck to the studio ceiling?"], ['rex', "Inspiration, Del."], ['del', "It's right above the bed you're not supposed to have under the desk, you absolute bellend."]],
  ]);
  R.add({ host: 'del', kind: 'dedication' }, [
    "This one's for every woman driving home from a date that went nowhere. Kick your shoes off, honey. Put the heating on. He was a tosser. You knew at the starters.",
  ]);
})();
