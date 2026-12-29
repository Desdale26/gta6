/*
 * data/radio-harbor.js — Harbor Heat 103.7 (dark, heavy).
 *
 *   vern    Vern Dredger: gravel-voiced, hosts The Dredge, the late show.
 *           Paranoid about the council, the seagulls, Halberd, Voss and
 *           his own coffee machine. Every theory is local, invented and
 *           absurd: none are real-world conspiracy theories.
 *   sable   Sable, Harbor Heat's own host (story-extras.js): deadpan, dry,
 *           furious about everything in exactly the same tone. Vern turned
 *           up four years ago and never left.
 *
 * Format and placeholders: radio-core.js. Adult audience (docs/dev/RADIO.md).
 */
(function () {
  'use strict';

  const R = window.VH.Data.radio;

  // =============================================================== VERN
  R.add({ host: 'vern', kind: 'ident' }, [
    "Harbor Heat, one-oh-three point seven. This is Vern Dredger and you're listening to The Dredge, where we drag the truth up from the bottom of the bay. It's mostly trolleys. But sometimes it's the truth.",
    "You're on The Dredge with Vern Dredger. If you can hear this, they haven't got to your radio yet. Turn it up before they do.",
    "Harbor Heat. Vern Dredger. Coming to you from a secure location. It's my mum's garage. She doesn't know. Nobody knows. Keep it that way.",
    "This is The Dredge on Harbor Heat. I'm Vern. I've got a police scanner, a flask and forty years of being right about everything. Let's begin.",
    "Harbor Heat, one-oh-three seven. Vern Dredger. The only voice in Vicehaven the council can't buy, because I've already been bought by a bloke who sells tyres. He's all right. He's clean.",
    "Wake up, Vicehaven. It's Vern, it's The Dredge, and if a seagull's looked at you funny today, you're not paranoid. You're paying attention.",
    [['vern', "Harbor Heat. The Dredge. Vern Dredger, with Sable on the desk."], ['sable', "I'm not on the desk, Vern. It's my show. You turned up four years ago and never left."], ['vern', "That's what they want you to think, Sable."]],
    "You're listening to Vern Dredger on Harbor Heat. If you're listening in a Halberd van: I know you are. Hello, lads. Your boss is a crook and your trousers are too tight, you shiny-booted bastards.",
  ]);

  R.add({ host: 'vern', kind: 'outro' }, [
    "That was {title} by {artist}. Young people's music. I don't understand a word of it. Neither do the authorities. That's why I play it.",
    "{artist}, {title}. Played backwards, that song says 'the council is lying'. Played forwards it also says that, if you listen hard enough. I've listened very hard.",
    "That was {artist}. Never seen a photo of them. Not one. That's either very clever or very guilty. Either way, I respect it.",
    "{title}, by {artist}. Heavy. Dark. Like the water under Pier 9, where the council keeps its secrets and its shopping trolleys.",
    [['vern', "That was {title} by {artist}."], ['sable', "You liked that one, Vern."], ['vern', "I liked the bit where the bass dropped. That's what they do to the water pressure on Tuesdays."]],
    "{artist} there, with {title}. Somebody told me they're from Ironside. Somebody else told me they don't exist. Both of them were seagulls. Make of that what you will.",
    "That was {title}. If you heard a click in the middle of it, that was them, tapping the line. Hiya, lads. Get a proper job.",
    "{title}! {artist}! Music to bury evidence to. Not that I would. Not that I have. Not that you can prove it.",
  ]);

  R.add({ host: 'vern', kind: 'intro' }, [
    "Here's {next} by {nextArtist}. While it plays, check your mirrors. Not for traffic. For gulls.",
    "Coming up: {nextArtist}, {next}. This song has never once been played at a council meeting. Ask yourself why.",
    "Next, {next} from {nextArtist}. Turn it up loud enough and the listening devices in your dashboard overload. That's science. Probably.",
    "Here's {nextArtist}. {next}. For the dockers, the night shift, and anyone who's ever been followed home by a Halberd van. Which is everyone. They follow everyone.",
    "Let's have {next} by {nextArtist}. Lights off, doors locked, phone in the glovebox. Wrapped in foil. I'm not joking. Do it. I'll wait.",
    [['vern', "Here's {next} by {nextArtist}."], ['sable', "Introduce it properly, Vern."], ['vern', "I've told you, Sable. Say too much about a song and they find out where we are."]],
  ]);

  R.add({ host: 'vern', kind: 'link' }, [
    "The seagulls. Let's talk about the seagulls. Have you ever seen a baby seagull? No. Nobody has. Because they're not born, they're built. In a warehouse in Meridian West. By the council. I've seen the warehouse. Well. I've seen a warehouse.",
    "The traffic lights in this city are rigged. Everybody knows it. They go red when you're late and green when you're not in a hurry. That's not a system, that's a personality. Somebody's in there. Watching. Laughing.",
    "Why does the Wonder Wheel turn so slowly? Because it's not a ride. It's an antenna. Every turn it sends everything you've said in your car to a man in a basement under the town hall. He's heard all of it. Even the singing.",
    "The fog that rolls in off the bay in the mornings. Natural, they say. Natural? It comes in at exactly the same time as the bin lorries. Coincidence? Course it is. But what if it isn't?",
    "The tap water in Crestline is different from the tap water in Old Market. I've tasted both. Crestline's tastes of money. Old Market's tastes of pennies. Same pipes. Different water. Explain that, council.",
    "I'm not saying the moon's owned by the airport. I'm saying the airport has never denied it. And their logo's round. Draw your own conclusions. In pencil. Pen's traceable.",
    "There's a man who sits on the same bench in Founders Park every day feeding the pigeons. Except there are no pigeons. There's never been pigeons. He's feeding the bench. Think about that. I have. All week.",
    "Voss Meridian's building a tower called the Crown. A crown. Who wears a crown, Vicehaven? A king. And who's never been elected? A king. I rest my case. My case is a carrier bag. It's got sandwiches in it.",
    "Halberd Security. They say they protect your home. From who? I've never seen a burglar in Palm Crescent. I've seen Halberd. Every night. In your bins. Going through your post. Protecting it, apparently. Bollocks.",
    [['vern', "Sable, I've done the maths. The Sunloop Shuttle stops at every single place I've ever been."], ['sable', "It's a bus, Vern."], ['vern', "Exactly what a tracking device would say."]],
    "Every crab on Sandpiper Beach walks sideways. Why? So it can watch the shoreline and the car park at the same time. That's surveillance, that is. Crab surveillance. Wake up.",
    "Glo-Gum makes your mouth glow. They admit it. In the advert. Ask yourself why anybody would want your mouth to glow in the dark. So they can see you talking. From space.",
    "The pelicans on the harbour wall have been there since nineteen seventy-four. Same pelicans. Same spots. Pelicans don't live that long, Vicehaven. Unless they're not pelicans. Unless they're council.",
    "They've put a new bin outside my flat. Shiny. Lid opens on its own. You think I'm putting my rubbish in that? That's a council bin with council ears. I take my rubbish to Ironside in a rucksack.",
    "I rang the council today to ask what they're hiding. They put me on hold for forty minutes. You don't need forty minutes to say 'nothing', Vicehaven. You need forty minutes to shred stuff. Bastards.",
    "Somebody asked me if I'm paranoid. I said, who wants to know? They said, your doctor. I said, that's exactly what a doctor would say. Then I left through the window. It was the ground floor. Still.",
    "The hot dogs at the Kwik Pik have been rolling on the same grill since I was a boy. I marked one with a pen in nineteen eighty-eight. It's still there. Never sold. Never eaten. They're not food, Vicehaven. They're props.",
    "Have you noticed every Halberd guard has the same moustache? Same shape. Same length. You can't grow that. You get issued it. It's standard kit. They keep the spares in a drawer.",
    "Sunreel Studios. They say they make films. Name one. You can't. Nobody can. That's not a film studio, Vicehaven. That's where they make the news.",
  ]);

  // =============================================================== SABLE
  R.add({ host: 'sable', kind: 'link' }, [
    [['sable', "Harbor Heat. It's Sable. Vern's in the toilet."], ['sable', "(beat) He's been in there forty minutes. He says it's the only room they can't bug."]],
    "This is Sable. Vern asked me to tell you the seagulls are watching. They are. There's one on the studio window now, eating a chip. I am furious.",
    [['sable', "It's Sable. Vern's put foil over the studio windows again."], ['vern', "(off mic) For the signal, Sable!"], ['sable', "We're a radio station, Vern. The signal is the whole point."]],
    "Harbor Heat, it's Sable. Somebody keeps leaving fish on the studio doorstep. Vern thinks it's a threat from the council. I think it's the seagulls. Vern says that's the same thing.",
    "It's Sable. Voss Meridian's bought the billboard opposite the studio. It says 'Rise with us'. Every morning I look at it. Every morning, I don't.",
    [['sable', "I've worked with Vern for four years."], ['vern', "Five."], ['sable', "Four years, and a bit of a year I'd rather not count."]],
    "Sable, Harbor Heat. Vern's asked me to read a statement. (pause) 'The pelicans know what they did.' End of statement. Here's a record.",
    { say: "This is Sable. If you're driving through Saltmarsh tonight, wave at the cranes. They don't wave back. The cranes have been through a lot.", when: { hours: [18, 6] } },
    "It's Sable. Someone rang to ask if Vern is real. He's real. I've checked. Twice. With a stick.",
  ]);

  R.add({ host: 'vern', kind: 'weather' }, [
    { say: "Clear skies, they say. Clear skies. Nothing's clear in this city, Vicehaven. Not the skies, not the water, and definitely not the council's expenses.", when: { weather: ['clear'] } },
    { say: "Clouds over the bay. Low ones. Lower than last week. I've measured. With a stick. They're coming down to listen.", when: { weather: ['cloudy'] } },
    { say: "Grey all over Vicehaven. Heavy cloud. Perfect cover for a helicopter that's on no flight plan. Not saying there is one. Saying there could be. Saying I heard one. Saying I'm not sleeping.", when: { weather: ['overcast', 'cloudy'] } },
    { say: [['vern', "It's raining. Well. They're saying rain."], ['sable', "It's rain, Vern."], ['vern', "It's water that's been up there, Sable. With them. Wear a hat."]], when: { weather: ['rain'] } },
    { say: "Big storm coming in. Thunder and lightning, they say. Or, hear me out, a weapons test at Fort Breakwater, and the weather report's in on it. Who checks the weather report? Nobody. That's how they get you.", when: { weather: ['storm'] } },
    { say: "Rain on the roads, Vicehaven. Mind the drains. The drains in Old Market have been gurgling Morse code for three weeks. I've written it down. It says 'help'. Or 'kelp'. Either way. Concerning.", when: { weather: ['rain', 'storm'] } },
  ]);

  R.add({ host: 'vern', kind: 'time' }, [
    "It's {time}. Or is it? The clock on the town hall's been four minutes fast since the election. Four minutes. I'll let you work out the rest.",
    [['vern', "The time is {time}."], ['sable', "Don't."], ['vern', "I'm only saying, Sable, the time is whatever they tell us it is."]],
    { say: "It's {time}, Vicehaven. Dead of night. When the bin lorries go out with their lights off. Ever wondered what they're collecting? Not bins.", when: { hours: [22, 5] } },
  ]);

  R.add({ host: 'vern', kind: 'traffic' }, [
    { say: "Police chasing a car near {district}. They'll tell you it's a criminal. Maybe it is. Or maybe it's a man who knows too much about the seagulls. Floor it, brother.", when: { wanted: 1 } },
    { say: "Somebody in {a_car} is doing {speed} down {road} with the filth right behind them. Whoever you are, I don't know what you've done and I don't care. Get to the docks. Ask for Vern. Don't ask for Vern.", when: { wanted: 1, speed: 70 } },
    { say: [['vern', "Helicopters over {district}. Three of them. Maybe four."], ['sable', "It's one helicopter, Vern."], ['vern', "That's how many they want you to count, Sable."]], when: { wanted: 3 } },
    { say: "Every copper in Vicehaven is chasing one car through {district} right now. Every single one. You know what that means? Nobody's watching the town hall. I'm not telling you anything. I'm telling you it's open.", when: { wanted: 4 } },
    { say: "Crash on {road}. Nasty. An accident, they'll say. That's what the insurance company wants you to think. Ask the lamp post. The lamp post knows.", when: { event: 'crash' } },
    { say: "They've lost him. The police have lost him. A man in a car has outfoxed a department with forty million a year. Where's that money going, Vicehaven? Not on eyesight.", when: { event: 'evaded' } },
    { say: "Somebody's been nicked after a chase. Brother, say nothing. Not your name, not your address, and whatever you do, don't mention the seagulls. They'll never let you out.", when: { event: 'busted' } },
    { say: "Somebody's been taken to Mercy General. Get well soon. Don't eat the jelly. I've seen what's in the jelly. It's jelly. That's what worries me. Why would it just be jelly?", when: { event: 'wasted' } },
    { say: [['sable', "The scanner's saying there's carnage in {district}."], ['vern', "Course there is. They've been putting something in the energy drinks."], ['sable', "Last week you said it was the water."], ['vern', "It's in everything, Sable."]], when: { event: 'rampage' } },
    { say: "Somebody's just been knocked down by a car. Horrible. Was the pedestrian a council plant? I'm not saying they were. I'm saying they stepped out very confidently.", when: { event: 'hitped' } },
    { say: "A car's just gone up in flames. They'll say petrol. It's always petrol. You know what else burns like that? Paperwork. Somebody's records just went up, mark my words.", when: { event: 'explode' } },
    { say: "A shop's been robbed. Good. Wait, no. Not good. Unless it was a Halberd shop. Was it a Halberd shop? Somebody find out. I may need to change my position.", when: { event: 'holdup' } },
    { say: "Somebody just flew a car over a ramp. Higher than a seagull. That'll show them who rules the skies. Not the gulls. Not today.", when: { event: 'stunt' } },
    { say: "A boat race in the bay just now. The winner gets a medal. Or does he? Who makes the medals, Vicehaven? Who melts them down? Follow the bronze. Always follow the bronze.", when: { event: 'boatrace' } },
    { say: [['vern', "A boat's just gone down in the bay."], ['sable', "An accident?"], ['vern', "Nothing sinks by accident, Sable. Not boats, not soufflés, not my credit rating."]], when: { event: 'boatwreck' } },
    { say: "Fresh Coat have just resprayed a car the police were after. Proper heroes, Fresh Coat. Every car in this city should change colour once a week. Confuse the satellites.", when: { event: 'respray' } },
    { say: "Somebody's just had a car done up at Torque Monkeys. Big wing on the back. You know what a spoiler really is, brother? An aerial. Pointed straight at the sky. Enjoy your downforce. They're enjoying your conversations.", when: { event: 'tuned' } },
  ]);

  R.add({ host: 'vern', kind: 'vehicle' }, [
    { say: "A police car's tuned in to The Dredge right now. I can feel it. Hello, officer. I've done nothing wrong. Yet. Turn me off and I'll know. I'll fucking know.", when: { police: true } },
    { say: "If you're in an Aurel, I've got bad news. Every Aurel's got a little box behind the glovebox. The warranty, they say. A microphone, I say. Have a look. Don't have a look. They'll know you looked.", when: { make: ['Aurel'] } },
    { say: "Driving a white Hask van? No windows? Brother, you're either a plumber or Halberd. Either way, I'm not opening the door.", when: { make: ['Hask'], cls: ['van'] } },
    { say: "Motorbike. Good. Harder to track. Helmet on, visor down, nobody knows your face. That's how I go to the shops.", when: { kind: ['bike'] } },
    { say: "Cabbies. The eyes and ears of the city. Except the council's put cameras in the meters now. Have you noticed your meter getting heavier? Course not. You don't weigh it. I do.", when: { cls: ['taxi'] } },
    { say: "Someone's listening to The Dredge from the sky. Good. Look down. Count the Halberd vans. Ring me with the number. From a phone box. Never your own phone.", when: { kind: ['plane', 'heli'] } },
    { say: "Kobo Pipit. Smart. Small, cheap, forgettable. Nobody follows a Pipit. That's why I go everywhere in one. My mum drives. I'm in the boot. It's safer.", when: { cls: ['compact'] } },
    { say: "Big loud muscle car. Subtle. Very subtle. They'll hear you coming from Fort Breakwater. Which is fine, as long as you're going faster than the sound.", when: { cls: ['muscle'] } },
  ]);

  R.add({ host: 'vern', kind: 'district' }, [
    { say: "Saltmarsh. The docks. The real heart of this city, and they want to rip it out and put up flats nobody can afford. Dockers, the cranes are on your side. I've spoken to the cranes.", when: { district: ['saltmarsh'] } },
    { say: "{district}. Big hedges. You know why the rich have big hedges? So you can't see what they're up to. I've looked. Mostly tennis. But what's the tennis covering for?", when: { district: ['crestline', 'palmcrescent', 'palomaheights'] } },
    { say: "{district}. All that glass. Floor after floor of men in suits pretending to work. What are they really doing up there? Watching us. With binoculars. I've seen the glint.", when: { district: ['northgate', 'downtown'] } },
    { say: "Fort Breakwater. They say they keep tanks in there. Tanks. In a city with this many potholes. Who are they planning to invade? Us? We'd let them. We'd say mind the potholes.", when: { district: ['fort'] } },
    { say: "Meridian West. Warehouses. Rows and rows of them. What's in them? Seagulls, Vicehaven. Flat-packed. I've seen the boxes. Some assembly required.", when: { district: ['meridianwest'] } },
    { say: "Paloma Field. A runway too short for a proper plane. So what lands there, Vicehaven? Nobody knows. Because whatever it is lands with its lights off.", when: { district: ['palomafield'] } },
    { say: "Out by the airport. Planes coming and going all night. Where to? Holidays, they say. Nobody goes on holiday at three in the morning, Vicehaven. Except people with something to hide. Or cheap tickets. Or both.", when: { district: ['airport', 'gateway', 'northroad'] } },
    { say: "The Neon Strand. All those lights. You know how much electricity that uses? Neither do I. The council won't say. That's how you know the lights aren't for us.", when: { district: ['neonstrand'] } },
    { say: "Old Market. Good people. Proper people. Halberd want them out. Voss wants them out. The council wants them out. You know who wants them in? Me. And the pigeons. The fake ones. But still.", when: { district: ['oldmarket'] } },
    { say: "Ironside. Smoke from the chimneys all night. Have you ever seen anything come out of those factories? A product? A lorry? No. Just smoke. Smoke from what? Records, Vicehaven. Records.", when: { district: ['ironside'] } },
    { say: "Out in the sticks, are we? Good. They can't get you out there. Well, they can. There's a road. But it's a long road. You'll hear them coming.", when: { district: ['outskirts', 'haverly', 'redwater', 'cindercreek'] } },
  ]);

  R.add({ host: 'vern', kind: 'fair' }, [
    "Wonder Wharf. Rides, games, lights, candyfloss. Distraction, Vicehaven. Bread and circuses. Mostly candyfloss and dodgems. But it's the principle.",
    { say: [['vern', "Somebody's just had a go on the games at Wonder Wharf."], ['sable', "Vern thinks the prizes are bugged."], ['vern', "Every teddy, Sable. Every single one. Why do you think the eyes are so shiny?"]], when: { event: 'fair' } },
    { say: [['vern', "Somebody's just hit the jackpot at the Gilded Gull."], ['sable', "Good for them."], ['vern', "Is it, Sable? Is it? Why do you think they call it a one-armed bandit? Who took the other arm?"]], when: { event: 'jackpot' } },
    { say: "The Gilded Gull's vault has been cleaned out. Millions, gone. The casino says robbers. I say ask yourself who owns the robbers. Follow the gull, people. Always follow the gull.", when: { event: 'heist' } },
  ]);

  R.add({ host: 'vern', kind: 'story' }, [
    { say: "Halberd had men up on the Pier 9 sheds with long lenses, photographing the dockers. Had. Somebody put a stop to it last night, and their camera cards are at the bottom of the bay. Down there with the trolleys, Vicehaven. Where the truth goes.", when: { after: 'm20_overwatch' } },
    { say: "Something went on up the Crown last night. Voss's tower. They're calling it a security incident. I'm calling it the first honest night that building's ever had.", when: { after: 'm18_the_crown' } },
    { say: "Halberd's new post on Crane Row went up in flames. Three SUVs. Burnt out. They're blaming kids. I'm blaming the cranes. The cranes finally had enough. I've been talking to them.", when: { after: 'm25_iron' } },
    { say: "Big to-do at Kostas Salvage last night. Halberd, the police, a loudhailer. I'm not saying whose side I'm on. I'm saying I've never once seen Halberd fix a car.", when: { after: 'm30_salt_and_iron' } },
    { say: [['vern', "Big news about the man in the white suit, Sable."], ['sable', "I know, Vern."], ['vern', "Eleven years you've been saying his name on this station."], ['sable', "(beat) I know, Vern. Play the record."]], when: { after: 'm31_last_light' } },
  ]);

  R.add({ host: 'vern', kind: 'mp' }, [
    "{player}. I've been watching you. Not in a weird way. In a radio way. You've driven past the studio four times. Who sent you? Blink twice if it's the council.",
    "Message for {player}: the seagulls have got your number plate. I'd change it. I'd change your face. I'd change everything.",
    [['vern', "Someone called {me} is all over the scanner."], ['sable', "That's a listener, Vern."], ['vern', "That's what they'd want us to think, Sable."]],
  ]);

  R.add({ host: 'vern', kind: 'callin' }, [
    [['vern', "You're on The Dredge. Speak freely. Don't say your name."], ['man', "Vern, it's Dave from Lantern Heights."], ['vern', "I SAID don't say your name, Dave. For fuck's sake. Now they know. They've always known. Go on."], ['man', "I think my neighbour's a seagull."], ['vern', "Dave. I've waited twenty years for this call."]],
    [['vern', "Caller, you're on Harbor Heat."], ['woman2', "Vern, I just want to say you're a paranoid old fool and you need help."], ['vern', "Who sent you?"], ['woman2', "Your mother. I'm in her kitchen. Your tea's going cold."], ['vern', "Tell her ten minutes."]],
    [['vern', "You're on The Dredge."], ['man2', "Vern. I work for the council."], ['vern', "(beat) Go on."], ['man2', "There's no conspiracy. We genuinely just don't know what we're doing."], ['vern', "That's exactly what a conspiracy would say."], ['man2', "I know. That's what's so frustrating."]],
    [['sable', "Caller for you, Vern."], ['man', "Vern, mate, the Wonder Wheel thing. I parked next to it last night and my radio started picking up the police."], ['vern', "There it is. THERE it is, Sable."], ['sable', "He was parked next to a police car, Vern. He told me off air."]],
    [['vern', "Line one, you're on The Dredge."], ['woman', "Vern, I've been taking my bins to Ironside in a rucksack, like you said."], ['vern', "Good woman."], ['woman', "I've been arrested twice for fly-tipping."], ['vern', "Martyr. Absolute martyr."]],
  ]);

  R.add({ host: 'vern', kind: 'news' }, [
    "The news, as they'd tell it, and as it is. They say: the council has approved a new car park in Old Market. Really: the council has approved a large, flat, empty space, perfect for landing something. Watch the skies.",
    [['sable', "News. A man has been bitten by a crab on the Harbor Point boardwalk."], ['vern', "First one this year."], ['sable', "It was a crab, Vern."], ['vern', "On the boardwalk, Sable. Up on the boardwalk. They're coming up. It's started."]],
    "News. Halberd Security have been given a contract to guard the town hall. Guard it from who? From us. From the people who pay for it. I'm not angry. I'm writing a letter. In crayon. They can't scan crayon.",
    "The Ledger says Vicehaven's been voted the third sunniest city on the coast. Third. Who decides? I'll tell you who decides: the people who own the sun. Look into it. Don't look into the sun. Look into it.",
    [['sable', "A Voss Meridian spokesman says there's nothing to worry about."], ['vern', "Right. Everybody worry."]],
  ]);

  R.add({ host: 'vern', kind: 'advice' }, [
    "The Dredge survival tip: always keep a tin of beans, a torch and a spare number plate in the boot. When it all kicks off, you'll thank me. You'll be eating beans in the dark as somebody else. But you'll thank me.",
    "Advice from Vern: never trust anyone who says they've got nothing to hide. Everyone's got something to hide. I've got loads. That's how you know I'm honest.",
    "Vern's tip: if Halberd ever pull you over, don't argue, don't run, don't make eye contact. Just say 'I know about the pelicans' and watch their faces.",
    "Health advice. They tell you to drink eight glasses of water a day. Eight. Who benefits? The water company. Who owns the water company? Look it up. I'll wait. I've been waiting since nineteen ninety-one.",
  ]);

  R.add({ host: 'vern', kind: 'horoscope' }, [
    "Horoscopes. I don't believe in them. The stars are council property. But here's what they're saying. Aries: you're being watched. Taurus: you're being watched. Gemini: there's two of you. Both being watched.",
    [['vern', "The stars this week. Leo: a stranger will approach you with an offer. It's Halberd. Say no."], ['sable', "Virgo: Vern is not qualified to read horoscopes."], ['vern', "Nobody is, Sable. That's the point. Libra: burn your post."]],
  ]);

  R.add({ host: 'vern', kind: 'competition' }, [
    "Competition. First caller to tell me who really runs this city wins a prize. It's not the mayor. It's not the council. If you say seagulls, you're close. If you say Voss Meridian, you're closer. The prize is a torch. You'll need it.",
    [['sable', "We're giving away two tickets to Wonder Wharf."], ['vern', "Don't go on the Wheel."], ['sable', "They're not for you, Vern."], ['vern', "Nobody should go on the Wheel, Sable."]],
    "Spot the Halberd van. Every time you see one tonight, ring in. First to ten wins a laminated map of every camera in Old Market. I made it. It took six years. Some of it's in biro.",
  ]);

  R.add({ host: 'vern', kind: 'dedication' }, [
    "This one's for the bloke in the green Mesa who's been parked outside my mum's for three nights. I know who you are. Here's a song. It's about leaving.",
    "A dedication for the dockers on the Saltmarsh night shift. You're the last honest people in this city. Don't let them turn you into flats.",
    "This goes out to a listener who asked to stay anonymous. So I'll just say: Brenda, in Southgate, with the red door and the Kobo Tern: we know, Brenda. We all know. Take the satellite dish down.",
  ]);

  R.add({ host: 'vern', kind: 'argue' }, [
    [['vern', "Sable, I think the coffee machine's listening."], ['sable', "It's a coffee machine, Vern."], ['vern', "It hums when I talk about the council."], ['sable', "It hums when it's on, Vern. Like you."]],
    [['sable', "Vern, you can't keep saying the mayor's a seagull on air."], ['vern', "I said the mayor might be working with seagulls, Sable. There's a difference. Legally."]],
    [['vern', "Sable, you never back me up on air."], ['sable', "You said the moon is owned by the airport, Vern."], ['vern', "And have they denied it?"], ['sable', "I rang them. They laughed for a full minute and hung up."], ['vern', "Classic denial."]],
    [['sable', "Vern's brought his own microphone in from home."], ['vern', "Theirs is bugged."], ['sable', "It's our microphone, Vern. It's the station's. We are 'them'."], ['vern', "(long pause) I need to think about that."]],
    [['vern', "I'm furious, Sable."], ['sable', "That's my line, Vern."], ['vern', "I'm furious that it's your line."]],
    [['sable', "Vern, why is there a seagull in the studio?"], ['vern', "Interrogation."], ['sable', "It's eaten your sandwich."], ['vern', "It's resisting."]],
  ]);

  // ============================================ the later hours (cruder)
  R.add({ host: 'vern', kind: 'link' }, [
    "Here's what the council's done this year. Moved the bins, raised the parking, and painted a cycle lane straight into the harbour. Into the harbour, Vicehaven. That's not planning. That's a fucking dare.",
    "Halberd guards. Shiny boots, tight trousers, little earpieces. You know what's in the earpieces? Nothing. They're not plugged in. They just like touching their ears. Bunch of plastic bastards.",
  ]);
  R.add({ host: 'sable', kind: 'link' }, [
    "It's Sable. Somebody asked if I'm the calm one on this station. I'm not calm. I'm tired. There's a difference. Here's a record. (beat) For fuck's sake, Vern, not that one.",
  ]);
  R.add({ host: 'vern', kind: 'argue' }, [
    [['sable', "Vern, there's a man from the council in reception."], ['vern', "Tell him I'm dead."], ['sable', "He's here about your parking."], ['vern', "Tell him I'm dead and I parked like a legend."]],
  ]);
  R.add({ host: 'vern', kind: 'callin' }, [
    [['vern', "The Dredge. You're on. Keep it short, they're listening."], ['man2', "Vern, I'm ninety-one and I've been listening since the start."], ['vern', "Good man. What do you know?"], ['man2', "I know you owe me a ladder. Nineteen eighty-two. Bring it back, you thieving shitbag."], ['vern', "That ladder was council property."]],
  ]);
  R.add({ host: 'vern', kind: 'news' }, [
    "News. A seagull's been arrested on Oceanview Pier for nicking a councillor's sandwich. Arrested. A seagull. They've never once arrested a councillor for nicking anything. Think about that. Then think about the sandwich.",
  ]);
  R.add({ host: 'vern', kind: 'advice' }, [
    "Vern's tip for when Halberd follow you home: go round the same roundabout forty times. Either they get bored or they get dizzy. Either way you've wasted their whole fucking evening, and that's a win.",
  ]);
  R.add({ host: 'vern', kind: 'mp' }, [
    "{player}, you drive like a council van with nobody in it. Which, before you ask, is exactly what the council vans are. I've looked. Nobody inside. Fucking nobody.",
  ]);
})();
