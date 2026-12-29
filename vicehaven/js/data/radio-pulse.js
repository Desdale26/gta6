/*
 * data/radio-pulse.js — Pulse 96.4 (house).
 *
 *   benji   Benji Blue: shouty, hype, calls everyone "babe", manifests,
 *           grinds, sells his own coin. Says he's twenty-nine. (His voice
 *           and manner are from story-act1.js; his story lines stay there.)
 *   shaz    Shaz Pike, his producer: flat, dry, British, swears, has heard
 *           all of it before and roasts him live on air.
 *
 * Format and placeholders: radio-core.js. Adult audience (docs/dev/RADIO.md).
 */
(function () {
  'use strict';

  const R = window.VH.Data.radio;

  R.add({ host: 'benji', kind: 'ident' }, [
    "Are you dancing in that car right now, babe? No? Are you even ALIVE? Check. Check your pulse! It's in the NAME! Pulse Nine-Six-Four, with Benji Blue!",
    [['benji', "It's Benji Blue on Pulse Ninety-Six Four, the sound of Vicehaven's beating HEART!"], ['shaz', "And its blocked arteries. Hi. I'm Shaz. I press the buttons."]],
    "Pulse Ninety-Six Four! Benji Blue! Rise and GRIND, babes, it's whatever o'clock and I am HYDRATED!",
    [['benji', "You're locked into PULSE, babe, with your boy Benji Blue!"], ['shaz', "He's forty-one."], ['benji', "TWENTY-NINE, Shaz!"], ['shaz', "Twenty-nine with a mortgage and a dodgy knee."]],
    "Pulse Ninety-Six Four, babes, powered by vibes, protein, and absolutely no sleep since Tuesday. LET'S FUCKING GO!",
    [['benji', "PULSE! NINE! SIX! FOUR!"], ['shaz', "He does that every hour. The neighbours think we're being raided."]],
    "This is Pulse, babe. If you're stuck in traffic, that's not traffic. That's a dance floor with no music. I'm the music. You're welcome.",
    [['benji', "Benji Blue, Pulse Ninety-Six Four, with the one and only Shaz on the desk!"], ['shaz', "Only because nobody else would take the job."]],
  ]);

  R.add({ host: 'benji', kind: 'outro' }, [
    "{title}! {artist}! That track is SO good I just did a push-up. One. One push-up. It COUNTS, babe!",
    [['benji', "That was {artist} with {title} and I am literally SHAKING!"], ['shaz', "That's the four energy drinks, you knob."]],
    "{artist}! {title}! Babe, if you're not quitting your job to start a podcast after that, you're DEAD inside!",
    [['benji', "{title}, by {artist}! Banger! BANGER!"], ['shaz', "You say that about every song."], ['benji', "Because every song's a banger, Shaz! That's my BRAND!"], ['shaz', "Your brand is a twat shouting in a cupboard."]],
    "That was {title}, babe! I played that at my birthday and four people cried. Two from joy. Two because I owe them money.",
    [['benji', "{artist}, everybody! I met them backstage at the Velvet Tide and they told me I'm their biggest inspiration!"], ['shaz', "They said 'excuse me', Benji. You were standing in the doorway."]],
    "{title} by {artist}! That song is like protein for your EARS, babe! Gains! Ear gains!",
    [['benji', "Mmm! {title}! That's what success sounds like, babe!"], ['shaz', "Success sounds like a man trying to sell me crypto at a funeral?"], ['benji', "Exactly!"]],
    "{artist} with {title}, and if you just slapped the dashboard to that, babe, you're my people. If you just slapped your passenger, that's assault, babe. Don't.",
    [['benji', "{title} by {artist}, the tune that got me through my break-up!"], ['shaz', "She dumped you by voice note while you were live on air."], ['benji', "And I took it like a CHAMPION, Shaz."], ['shaz', "You cried into the mixing desk. It still crackles."]],
  ]);

  R.add({ host: 'benji', kind: 'intro' }, [
    "Coming up, babe: {nextArtist} with {next}! Turn it UP! No, further! Further! Okay, that's too far, I can hear your car falling apart.",
    [['benji', "Next up, {next} by {nextArtist}!"], ['shaz', "Benji, that's the wrong button."], ['benji', "There are no wrong buttons in life, Shaz!"], ['shaz', "That one was the fire alarm."]],
    "Here's {next} from {nextArtist}, and this one goes out to everyone at the gym right now. Not you, Kevin. You're sat on the leg press scrolling.",
    "Babe, this is {next} by {nextArtist}, and I want you to MANIFEST something while it plays. I'm manifesting a Peregrine. And a girlfriend who'll get in it.",
    [['benji', "{nextArtist}! {next}! Let's GOOO!"], ['shaz', "He's been told to stop saying let's go. By a doctor."]],
    "Here comes {next}, by {nextArtist}! Windows down! Volume up! Dignity OUT!",
    "Next, {nextArtist} with {next}. If this one doesn't get you moving, babe, see a doctor. If it does, also see a doctor. I'm not a doctor. I'm better. I'm a DJ.",
  ]);

  R.add({ host: 'benji', kind: 'link' }, [
    { say: [['benji', "Shaz, did you see me at the gym this morning?"], ['shaz', "I saw you take a selfie on a rowing machine and piss off to the café."], ['benji', "That's called CONTENT, Shaz."]], when: { hours: [8, 24] } },
    [['benji', "Big announcement, babes: I'm launching my own crypto! BenjiCoin!"], ['shaz', "It's worth less than the paper it's not printed on."], ['benji', "To the MOON, Shaz!"], ['shaz', "You're down four grand, Benji. Your mum's down six. Your nan is fucking livid."]],
    [['benji', "People always ask: Benji, how is your energy so HIGH all the time?"], ['shaz', "Fear. It's fear. He's terrified of silence."]],
    "Quick mindset tip, babe: there's no such thing as a bad day, only a day you haven't posted yet. Post it! POST IT!",
    [['benji', "My hair is a statement, Shaz."], ['shaz', "It's blue, Benji. You look like a bottle of bog bleach with a face."], ['benji', "A STATEMENT toilet cleaner!"]],
    [['benji', "I've been doing cold showers every morning, babes."], ['shaz', "The boiler's broken, Benji. You haven't paid the gas."], ['benji', "It's a lifestyle CHOICE!"]],
    [['benji', "I'm on a new diet, babes: I only eat things that are blue!"], ['shaz', "So mouldy bread and that energy drink you get paid to mention."], ['benji', "It's working, Shaz! I've lost four kilos!"], ['shaz', "That's your dignity, Benji. It weighed about four kilos."]],
    [['benji', "Shaz, I've written a book."], ['shaz', "You've written one post and printed it really big."], ['benji', "It's called Grind Your Way to Glory!"], ['shaz', "Chapter one: inherit your uncle's flat."]],
    "Babe, if you're driving right now you're basically an athlete. Hands on the wheel, feet on the pedals, core engaged. Is your core engaged? ENGAGE IT!",
    [['benji', "I had a dream I was the mayor of Vicehaven, babes!"], ['shaz', "That's not a dream, Benji. That's a fucking warning."], ['benji', "The whole city was a dance floor!"], ['shaz', "And you still couldn't get anyone to dance with you."]],
    [['benji', "Did you know, Shaz, that I'm basically famous?"], ['shaz', "A woman asked you to move at Gull Mart."], ['benji', "She RECOGNISED me!"], ['shaz', "She wanted the crisps, Benji. You were in front of the crisps."]],
    [['shaz', "Benji, you've got something on your face."], ['benji', "It's a GLOW, Shaz. It's a glow from within."], ['shaz', "It's curry sauce."]],
    [['benji', "Shaz, say something nice to the listeners!"], ['shaz', "Something nice. Right. Drive safe, don't be a dickhead, and if you see Benji at the lights, lock your doors. He'll try and sell you vitamins."]],
    [['benji', "Babes, I've started journaling!"], ['shaz', "He wrote 'today I was incredible' fourteen times and drew a shark with a knob on."]],
    { say: [['benji', "Ladies, I'm single! I'm SINGLE, babes!"], ['shaz', "Ladies, there's a reason. He narrates. In bed. He does his own commentary."], ['benji', "It's called HYPE, Shaz!"]], adult: true },
    [['benji', "Shaz, my horoscope says big money's coming my way this week!"], ['shaz', "Your horoscope's a scam, Benji. Same as your vitamins, your teeth whitening and your podcast."], ['benji', "And they're ALL doing great!"]],
    [['shaz', "Benji's asked me to remind you that he's available for club nights, birthdays and corporate events."], ['benji', "And weddings!"], ['shaz', "He's banned from weddings. He did the airhorn during the vows."]],
    [['benji', "Shaz, what's the one thing I bring to this station?"], ['shaz', "A smell, Benji. You bring a smell. It's like a gym bag that went to a nightclub and never came home."]],
  ]);

  R.add({ host: 'benji', kind: 'weather' }, [
    { say: "SUNSHINE, babes! It's hot! It's sticky! It's the weather where your thighs stick to the seat and you leave a bit of yourself behind! That's called COMMITMENT!", when: { weather: ['clear'], hours: [8, 18] } },
    { say: [['benji', "Thirty degrees in Vicehaven! HYDRATE, babes!"], ['shaz', "He's on his ninth litre. He's been to the toilet eleven times this hour. I've been doing the links."]], when: { weather: ['clear', 'cloudy'], hours: [10, 18] } },
    { say: "Bit cloudy out there, babe, but you know what? Clouds are just the sky manifesting rain. And rain is just the sky doing CARDIO!", when: { weather: ['cloudy', 'overcast'] } },
    { say: [['benji', "It's raining, babes! Wet roads! Wet vibes!"], ['shaz', "Please stop saying wet vibes."], ['benji', "WET! VIBES!"]], when: { weather: ['rain'] } },
    { say: [['benji', "Massive storm over the bay, babes! THUNDER! It's like a bass drop from the sky!"], ['shaz', "Lightning hit the transmitter last year. He thought it was a fan."]], when: { weather: ['storm'] } },
    { say: "It's chucking it down! Driving tip from Benji: in the rain your braking distance doubles. So does your sexiness if you've got the windows down and your hair slicked back. Don't try it. You'll crash. I crashed.", when: { weather: ['rain', 'storm'] } },
  ]);

  R.add({ host: 'benji', kind: 'time' }, [
    "It's {time}, and that means ONE thing, babes: time to GRIND! Or eat. Or both. Grind while you eat! Chew with PURPOSE!",
    [['benji', "The time is {time}!"], ['shaz', "He's reading it off a clock shaped like his own face."]],
    { say: [['benji', "It's {time}, babes, and the night is YOUNG!"], ['shaz', "Benji isn't. He's just had a nap in the cupboard."]], when: { hours: [21, 4] } },
  ]);

  R.add({ host: 'benji', kind: 'traffic' }, [
    { say: [['benji', "Breaking, babes: someone's got the police after them in {district}!"], ['shaz', "Benji, don't cheer."], ['benji', "I'm not CHEERING, I'm SUPPORTING!"]], when: { wanted: 1 } },
    { say: "Babe, there's {a_car} on {road} doing {speed} with the police right behind it, and that? That's CARDIO! That's a fat-burning workout!", when: { wanted: 1, speed: 70 } },
    { say: [['benji', "Helicopters! Sirens! A whole convoy of police in {district}! It's like a festival, babes!"], ['shaz', "It's not a festival, Benji, it's a manhunt."], ['benji', "Same ENERGY, Shaz!"]], when: { wanted: 3 } },
    { say: "{stars} STARS, babes! Somebody out there's got a {stars}-star police rating! That's better than my podcast reviews!", when: { wanted: 4 } },
    { say: [['benji', "Massive crash on {road}, babes!"], ['shaz', "Is everyone all right?"], ['benji', "The car's not, Shaz. The car's going to need some serious self-care."]], when: { event: 'crash' } },
    { say: "They've LOST them! The police have lost the car! Babe, whoever you are, you just ghosted the entire police force, and that is the most iconic thing I've heard all week.", when: { event: 'evaded' } },
    { say: [['shaz', "Someone's just been nicked after a chase."], ['benji', "Babe, you'll be fine! Prison's basically a gym with a strict door policy!"], ['shaz', "That is genuinely the worst advice you've ever given."]], when: { event: 'busted' } },
    { say: "Someone's just been blue-lighted to Mercy General, babes. Get well soon! Remember: you're not hurt, you're HEALING, LOUDLY.", when: { event: 'wasted' } },
    { say: [['shaz', "The scanner says there's an, I quote, absolute massacre in {district}."], ['benji', "Babe, that is NOT the energy we want on a Pulse day."], ['shaz', "Every day's a Pulse day, Benji."], ['benji', "EXACTLY. So knock it off!"]], when: { event: 'rampage' } },
    { say: "Someone just clipped a pedestrian! Babe! Pavements are for FEET! Your car doesn't have feet! It's got WHEELS! Learn the difference!", when: { event: 'hitped' } },
    { say: [['benji', "A car's just EXPLODED, babes!"], ['shaz', "He's just done the airhorn. Please don't do the airhorn for explosions."]], when: { event: 'explode' } },
    { say: "Somebody just jumped a car, babes! Huge air! That's what I call a BIG DROP! Like the one in this next track! Like my followers last month!", when: { event: 'stunt' } },
    { say: [['benji', "Somebody's just won a boat race, babes! Full send across the bay!"], ['shaz', "Do you even know which end of a boat is the front?"], ['benji', "The pointy end, Shaz. Everyone knows that. It's the end that goes first."]], when: { event: 'boatrace' } },
    { say: "A boat's just EXPLODED out on the water, babes! Somewhere an insurance man is crying into his oat latte! Stay hydrated! Not like that!", when: { event: 'boatwreck' } },
    { say: [['benji', "A shop's just been held up, babes!"], ['shaz', "He means robbed."], ['benji', "Robbed, held up, same thing. Shout-out to the shopkeeper. Stay strong. Get insurance."]], when: { event: 'holdup' } },
    { say: "Someone's just had their car resprayed at Fresh Coat! New colour, new you, babe! Glow up! Even if the police are looking for the old you!", when: { event: 'respray' } },
    { say: [['benji', "Someone's just pimped their ride at Torque Monkeys, babes! Neon, wing, the works!"], ['shaz', "That car's had more work done than you, Benji."], ['benji', "Impossible. I've had my eyebrows done twice this WEEK."]], when: { event: 'tuned' } },
  ]);

  R.add({ host: 'benji', kind: 'vehicle' }, [
    { say: "If you're in a sports car listening to Pulse, babe, you're basically me. Fast, loud and leased.", when: { cls: ['sports'] } },
    { say: [['benji', "Shout-out to everyone driving an Aurel Zephyr, like ME!"], ['shaz', "His is on finance. Thirty-six months. He's missed four."]], when: { type: ['zephyr'] } },
    { say: "If you're in a Kobo Pipit, babe, I see you! Small car, BIG dreams! Tiny engine, HUGE personality! Honestly, you're my spirit animal.", when: { cls: ['compact'] } },
    { say: [['benji', "To all the van drivers out there GRINDING!"], ['shaz', "Most of them are delivering your parcels, Benji. Forty a week. All protein powder."]], when: { cls: ['van'] } },
    { say: "A police car's tuned into Pulse, babes! Hello, officers! Don't arrest me! Unless it's for being too FIT!", when: { police: true } },
    { say: "Motorbikes! Wind in your hair, bugs in your teeth! That's FREE PROTEIN, babe!", when: { kind: ['bike'] } },
    { say: [['benji', "Someone's listening to Pulse in the sky, babes! In a plane!"], ['shaz', "Or a helicopter."], ['benji', "Same thing!"], ['shaz', "It really isn't, Benji. One's got wings."]], when: { kind: ['plane', 'heli'] } },
    { say: "Muscle car, babe! I LOVE that! It's got muscles, I've got muscles, it's basically my cousin!", when: { cls: ['muscle'] } },
    { say: "Cabbies! Love you! If anyone gets in the back and starts banging on about crypto, kick them out. Unless it's me. Then listen. It's a great opportunity.", when: { cls: ['taxi'] } },
  ]);

  R.add({ host: 'benji', kind: 'district' }, [
    { say: "Neon Strand, babes! The lights! The hotels! The Wonder Wheel! If you see a man filming himself at the top of the Wheel tonight, say hi! It's me! It's always me!", when: { district: ['neonstrand'] } },
    { say: "Sandpiper Beach, I SEE you! Abs out, oil on, let's GO! If you're not on the beach, are you even trying?", when: { district: ['sandpiper'], weather: ['clear', 'cloudy'], hours: [8, 19] } },
    { say: [['benji', "Harbor Point, babes! The boardwalk! The Velvet Tide! If you see me in the queue, say hi!"], ['shaz', "He's been in that queue for three years. The bouncer's got his photo on the wall, under the word 'no'."]], when: { district: ['harborpoint'] } },
    { say: [['benji', "Shout-out to The Bowl!"], ['shaz', "He's never watched a match. He thinks offside is a yoga pose."]], when: { district: ['thebowl'] } },
    { say: "Halcyon University, babes! Drop out, start a brand, sell a course! That's what I did! Well. I made the course. Nobody bought it!", when: { district: ['halcyon'] } },
    { say: "{district}, babes! All those offices! All those spreadsheets! You're BETTER than that! Quit! Quit right now! Okay, don't quit. Rent. Rent's real.", when: { district: ['downtown', 'northgate'] } },
    { say: [['benji', "Vista Verde! Mums in the mall car park, I SEE you!"], ['shaz', "They don't want to be seen, Benji. They want a nap and a large wine."]], when: { district: ['vistaverde'], hours: [9, 18] } },
    { say: [['benji', "Southgate, babes! Buses! Bargains! The big screen! Shout-out to the lad on the top deck playing Pulse out of his phone!"], ['shaz', "Nobody on that bus likes him, Benji. They've started a group chat about him. I'm in it."]], when: { district: ['southgate'] } },
    { say: [['benji', "Lantern Heights, babes! Feed the ducks! Not bread, babes, bread's bad for them! Feed them PROTEIN!"], ['shaz', "Don't feed the ducks protein powder. Last time he did, one of them chased a postman the length of the high street."]], when: { district: ['lantern'] } },
    { say: "{district}! Smoke! Steel! Proper graft! I respect that, babes. I've never done it. But I respect it.", when: { district: ['ironside', 'meridianwest'] } },
    { say: "{district}! Big houses! Big gates! Big money! Hit me up! Invest in BenjiCoin! It's going... look, it's going somewhere!", when: { district: ['crestline', 'palomaheights', 'palmcrescent'] } },
  ]);

  R.add({ host: 'benji', kind: 'fair' }, [
    "Wonder Wharf, babes! The Riptide! The Skyhook! I rode the Skyhook twenty times in a row for a video, then I was sick on a man from the council! CONTENT!",
    { say: [['benji', "Someone's just been down Wonder Wharf! Did you win anything, babe?"], ['shaz', "Nobody wins on the Hoopla, Benji. The pegs are wider than the rings."], ['benji', "Shaz! You can't SAY that on air!"], ['shaz', "I just did."]], when: { event: 'fair' } },
    { say: [['benji', "Someone's just won BIG at the Gilded Gull, babes! Bells, lights, the lot!"], ['shaz', "And by Thursday the casino will have it back."], ['benji', "Let them have their moment, Shaz!"]], when: { event: 'jackpot' } },
    { say: [['benji', "Breaking, babes: the Gilded Gull's been robbed! Like, properly robbed!"], ['shaz', "Good. They charge eighteen quid for a martini."], ['benji', "Shaz!"], ['shaz', "Eighteen, Benji. For a martini."]], when: { event: 'heist' } },
  ]);

  R.add({ host: 'benji', kind: 'story' }, [
    { say: [['benji', "Big fight in Lantern Alley last night, babes!"], ['shaz', "Halberd tried to clear it for Voss and the locals said no."], ['benji', "That's called BOUNDARIES, babes! Healthy boundaries!"]], when: { after: 'm10_sons' } },
    { say: [['shaz', "Someone nicked a Halberd armoured van last night."], ['benji', "A security van, babes! The ultimate flex! Bulletproof AND emotionally unavailable!"]], when: { after: 'm15_armour' } },
    { say: [['benji', "Three shipping containers dropped right across Southshore Boulevard last night, babes!"], ['shaz', "The port says it was a crane malfunction."], ['benji', "Three cranes, malfunctioning at the same time! That's called TEAMWORK, Shaz!"]], when: { after: 'm29_tidewater_again' } },
  ]);

  R.add({ host: 'benji', kind: 'mp' }, [
    "Shout-out to {player}! I saw you on the map, babe, and honestly? Terrible driving. Love the commitment. Hate everything else.",
    [['benji', "Big love to {player}, who's out there right now!"], ['shaz', "Big love from the police, too. They've got a whole whiteboard about you."]],
    [['shaz', "Benji, someone called {player} keeps ringing the studio."], ['benji', "A FAN!"], ['shaz', "They want their wing mirror back. You hit them at the lights."]],
    "{me}! I see you, babe! You're on Pulse! You're FAMOUS now! It doesn't pay! Nothing pays!",
  ]);

  R.add({ host: 'benji', kind: 'callin' }, [
    [['benji', "You're on Pulse, babe! Who's this?"], ['man', "Benji, it's Craig from Southgate. I took your advice and quit my job to follow my passion."], ['benji', "YES, Craig! What's your passion?"], ['man', "Not working, turns out. Can I have my job back?"], ['shaz', "Craig, we're not your employer."], ['man', "Can I have yours, then?"]],
    [['benji', "Caller, you're LIVE on Pulse!"], ['woman', "Hiya Benji. I've been doing your Thirty Days to a Better Bum challenge."], ['benji', "AMAZING! Results?"], ['woman', "I've pulled something in my arse and I can't sit in the car."], ['shaz', "So she's lying across her back seat ringing a radio station. Peak Pulse."]],
    [['benji', "Line one, babe, go!"], ['man2', "Is this Benji Blue? It's your landlord."], ['benji', "Babes, quick music break!"], ['man2', "Don't you DARE play a song, you little shit."]],
    [['shaz', "We've got a caller who wants to roast Benji. Go on, love."], ['woman2', "Benji, you sound like a protein shake that learned to talk."], ['benji', "Thank you!"], ['shaz', "It's not a compliment, Benji."], ['benji', "Protein's GOOD, Shaz!"]],
    [['benji', "You're on Pulse!"], ['man', "Benji, mate, I bought BenjiCoin."], ['benji', "LEGEND! How's it going?"], ['man', "I've lost my house."], ['benji', "But have you lost your VIBE?"], ['man', "Yes, Benji. My vibe was in the house."], ['shaz', "Pulse would like to remind you BenjiCoin is not financial advice. It's barely a coin."]],
  ]);

  R.add({ host: 'benji', kind: 'competition' }, [
    [['benji', "COMPETITION TIME! Win a year's supply of Glo-Gum!"], ['shaz', "A year's supply is one packet. Nobody's ever finished a packet. Your teeth go green."]],
    "Be the ninety-sixth caller and win a personal training session with ME, Benji Blue! Burpees! Lunges! Me talking about my ex! For a whole HOUR!",
    [['benji', "Win tickets to see me DJ at the Velvet Tide!"], ['shaz', "There's no prize, Benji. The tickets are free and we still can't give them away."], ['benji', "Then win TWO, babes!"]],
    [['shaz', "Today's Pulse competition: guess Benji's real age. Closest wins a can of his energy drink."], ['benji', "Twenty-nine!"], ['shaz', "Contestants, he's lying already."]],
  ]);

  R.add({ host: 'benji', kind: 'horoscope' }, [
    [['benji', "Benji's Blue-roscopes! Aries! You're a WINNER! Taurus! You're a WINNER! Gemini..."], ['shaz', "He's going to say winner."], ['benji', "WINNER!"], ['shaz', "Cancer, you're not. Go to bed."]],
    [['benji', "Pulse horoscopes! Leo, it's your month, babe! Big energy! Big GAINS!"], ['shaz', "Virgo, your car smells of feet. Libra, he's not texting back. Scorpio, stop it. You know what."], ['benji', "SHAZ!"]],
    "Blue-roscopes, babes! Sagittarius: hit the gym. Capricorn: hit the gym. Aquarius: hit the gym, then hit up your ex. Pisces: you're a fish. SWIM! That's cardio!",
  ]);

  R.add({ host: 'benji', kind: 'advice' }, [
    [['benji', "Benji's Life Hacks! Number one: put butter in your coffee!"], ['shaz', "Number two: see a heart doctor."]],
    "Pulse money tip, babes: never pay full price for anything. I haven't paid full price since I was nineteen. I haven't paid at ALL since my thirtieth. They're still looking for me.",
    [['benji', "Relationship advice! If they don't text back within five minutes, they're not the one!"], ['shaz', "If they don't text back in five minutes, Benji, they're driving. Like everyone listening. Don't text and drive, you absolute melons."]],
    "Benji's tip of the day: confidence is ninety per cent of everything. The other ten per cent is a good lawyer. Shout-out to my lawyer. Please stop emailing me.",
  ]);

  R.add({ host: 'benji', kind: 'news' }, [
    [['shaz', "News, Benji."], ['benji', "NEWS, babes! The council's put the bus fares up again!"], ['shaz', "And their own expenses up thirty per cent."], ['benji', "That's called GROWTH, Shaz!"], ['shaz', "It's called nicking."]],
    [['benji', "In the news! A man in Old Market trained a seagull to steal wallets!"], ['shaz', "Police have arrested the man. The seagull is still at large."], ['benji', "Free the gull! FREE THE GULL!"]],
    "Pulse news, babes! Halcyon University has banned energy drinks after a student did a backflip off the library roof! He's FINE! He's a legend! He's in a neck brace! Next!",
    [['shaz', "Local news. A Voss Meridian spokesman says the new Phase Two flats will be affordable."], ['benji', "AMAZING!"], ['shaz', "Starting at two million dollars."], ['benji', "...Amazing?"]],
  ]);

  R.add({ host: 'benji', kind: 'argue' }, [
    [['shaz', "Benji, you've spelt your own name wrong on the studio door."], ['benji', "It's called BRANDING, Shaz! Two Js!"], ['shaz', "It says Benjji. It looks like a sneeze."]],
    [['benji', "Shaz, why are you always so NEGATIVE?"], ['shaz', "Someone has to be, Benji. You're a golden retriever in a tracksuit. Someone has to hold the lead."]],
    [['benji', "I'm the FACE of this station, Shaz!"], ['shaz', "It's radio, Benji. It hasn't got a face. That's the one thing it's got going for it."]],
    [['shaz', "Benji, why have you put a ring light in a radio studio?"], ['benji', "In case the listeners can FEEL it, Shaz!"]],
    [['benji', "Rex Valentine said I'm a very loud young man!"], ['shaz', "Rex Valentine is about seventy and thinks you're young. That's the nicest thing anyone's said about you in years."], ['benji', "SEE?"]],
    [['shaz', "Benji, the station manager says if you say 'let's go' one more time, you can go."], ['benji', "Let's... (beat) ...have a lovely song."]],
  ]);

  R.add({ host: 'benji', kind: 'dedication' }, [
    "This one goes out to my ex, Chantelle! Babe, I've moved on! I'm thriving! I've got a new car and a new haircut and I am absolutely FINE! Ring me!",
    [['benji', "Dedication from Darren in Southgate to his girlfriend Kayleigh!"], ['shaz', "He says sorry about the barbecue. He says the sausages were already on fire when he got there."]],
    "From Big Mo in Ironside to the lads on the night shift: keep grinding, boys, and whoever's been nicking Mo's yoghurts out of the fridge, he knows. He KNOWS. He's put laxatives in the strawberry ones.",
    [['benji', "This one's for all my haters!"], ['shaz', "So it's for me."], ['benji', "It's for Shaz!"]],
  ]);

  // ============================================ the later hours (cruder)
  R.add({ host: 'benji', kind: 'link' }, [
    [['benji', "Shaz, what do you think of my new catchphrase? Stay hydrated, stay elevated!"], ['shaz', "I think it's shit, Benji."], ['benji', "SHAZ! We're ON AIR!"], ['shaz', "Sorry. I think it's elevated shit."]],
    [['shaz', "Benji, a listener's written in. It just says 'shut up'. Fourteen pages."], ['benji', "FOURTEEN PAGES of love, babes!"], ['shaz', "Page nine's a drawing of your head on a dartboard."]],
    [['benji', "I'm doing a whole day without touching my phone, babes!"], ['shaz', "He's done four hours. He's sweating like a cheese in a sauna."]],
    [['shaz', "Shaz here. Benji's gone to the toilet, so for the next four minutes this station is a no-bollocks zone. (beat) Lovely. Here's a song."]],
  ]);
  R.add({ host: 'benji', kind: 'callin' }, [
    [['benji', "Pulse, babe, you're LIVE!"], ['man', "Benji, my wife's left me because I play you too loud."], ['benji', "Babe, that's HER loss!"], ['man', "She took the car, the dog and the telly. She left the kitchen radio. Stuck on you. On full."], ['shaz', "She didn't leave you a radio, mate. She left you a punishment. That's fucking cold. I love her."]],
  ]);
  R.add({ host: 'benji', kind: 'argue' }, [
    [['shaz', "Benji, there's been a protein shake in the studio fridge since March."], ['benji', "It's AGEING, Shaz! Like a fine wine!"], ['shaz', "It's got its own postcode, Benji. It's fucking evolving."]],
  ]);
  R.add({ host: 'benji', kind: 'advice' }, [
    [['benji', "Benji's dating tip: always mention your crypto on the first date!"], ['shaz', "So they can leave before the starters. Saves everybody a fortune."]],
  ]);
  R.add({ host: 'benji', kind: 'news' }, [
    [['shaz', "In the news: an influencer has been rescued by the fire brigade after getting stuck in a hot tub filming a selfie."], ['benji', "Babe, that's DEDICATION."], ['shaz', "It was you, Benji. It was your hot tub. One of the firemen laughed so hard he pulled something."]],
  ]);
  R.add({ host: 'benji', kind: 'mp' }, [
    [['shaz', "Message for {player}: the whole studio just watched you reverse into a bus stop. Twice."], ['benji', "ICONIC!"], ['shaz', "It's not iconic. They're an absolute weapon."]],
  ]);
})();
