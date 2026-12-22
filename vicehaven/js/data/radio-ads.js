/*
 * data/radio-ads.js — the adverts, on every station between songs: little
 * sketches for Vicehaven's own businesses, read by the advert voices
 *   ad (deep man), adw (bright woman), fast (the small print, at speed),
 * and now and then a caller voice (man, man2, woman, woman2).
 * Every business here is invented for the game (the car makes are the
 * game's own: Aurel, Kobo, Merrow, Dunmore, Hask).
 *
 * Format: radio-core.js. Adult audience (docs/dev/RADIO.md).
 */
(function () {
  'use strict';

  const R = window.VH.Data.radio;

  // -------------------------------------------------------------- cars
  R.add({ kind: 'ad' }, [
    [['ad', "The Aurel Peregrine. Nought to a hundred in two point eight seconds."], ['adw', "Nought to divorced in about the same."], ['ad', "Aurel. Built for the bold."], ['fast', "Aurel accepts no responsibility for boldness, its consequences, or your wife's lawyer."]],
    [['adw', "Midlife crisis?"], ['ad', "Treat it. The new Aurel Vireo GT. Two seats, so nobody else can come. Least of all your kids."], ['fast', "Hair not included. Confidence sold separately. Finance at nineteen point nine per cent."]],
    [['ad', "The Kobo Pipit. It's a car."], ['adw', "Technically."], ['ad', "Four wheels, four seats, and an engine roughly the size of a toaster. Kobo. You'll get there. Eventually."]],
    [['adw', "Need to take three kids, a dog and a deep sense of regret to the shops?"], ['ad', "The Kobo Tern. The car you buy the week you realise you've stopped being fun."], ['adw', "Kobo Tern. Room for everything. Except your dreams."]],
    [['ad', "The Merrow Sovereign. Leather seats. Walnut trim. Doors that close with the soft, satisfying thud of money."], ['adw', "For men who own a yacht and mention it."], ['fast', "Merrow drivers are statistically more likely to park across two spaces. This is a feature."]],
    [['ad', "The Merrow Halcyon. The car the police drive, the cabbies drive, and the man who sold you double glazing drives."], ['adw', "Merrow Halcyon. Blend in. Slightly beige."]],
    [['ad', "Dunmore. Big engines. Big noise. Big feelings you don't talk about."], ['adw', "The Ironclad 68. Because a small man needs a big car."], ['ad', "Dunmore. Built tough. Like your dad. Who also never said he loved you."]],
    [['ad', "The Dunmore Mesa pickup. Haul a fridge. Haul a boat. Haul your mates to the tip at seven in the morning while they're still pissed."], ['fast', "Dunmore does not recommend carrying passengers in the load bed. It is illegal. Everybody does it."]],
    [['ad', "Hask vans. Trusted by plumbers, builders, and blokes who'll do your drive for cash."], ['adw', "Hask. The van you see in every crime documentary."], ['ad', "We don't ask what's in the back. Hask."]],
    [['ad', "The Dunmore Duchess. Bounces at the lights. Bounces on the parkway. Bounces your credit rating straight through the floor."], ['adw', "Dunmore Duchess. Low and slow and owed money."]],
    [['ad', "The Kobo Drifter S. Rear-wheel drive. Built for sideways."], ['adw', "It's not a crash if you meant it."], ['fast', "Kobo means it. Kobo does not pay for the lamp post."]],
  ]);

  // ------------------------------------------------------------- shops
  R.add({ kind: 'ad' }, [
    [['adw', "Gull Mart! Everything you need, and a lot of things you absolutely don't!"], ['ad', "This week only: three-litre tubs of mayonnaise, two for one. Why? Don't ask. Gull Mart."], ['fast', "Gull Mart is not responsible for seagulls in the car park, the car park itself, or Darren."]],
    [['ad', "Kwik Pik. Open all hours. Lit like an operating theatre. Staffed by one man who has seen everything."], ['adw', "Hot dogs from the grill! They've been there a while! They're fine!"], ['ad', "Kwik Pik. It's three in the morning, and we're your only option."]],
    [['adw', "Sunrise twenty-four seven. Because sometimes, at four in the morning, you need a lighter, a lasagne and a lottery ticket."], ['ad', "And we won't judge. We've seen you in here before. Last night. Same outfit."]],
    [['ad', "Hi-Lo Market. Our prices are so low, our staff have formed a union. Hi-Lo. Under new management. Again."]],
    [['ad', "Bayline Arms. Vicehaven's friendliest gun shop."], ['adw', "Since when does a gun shop need to be friendly?"], ['ad', "Since the last one got robbed with its own stock. Bayline Arms. Please don't rob us."]],
    [['ad', "Fresh Coat Respray. Car looking tired? Car looking a little bit... wanted?"], ['adw', "New colour, no questions, in under a minute."], ['ad', "Fresh Coat. Officer, we've never seen this car before in our lives."]],
    [['adw', "Sunwheel Car Hire at Vicehaven International. Pick up your car in seconds!"], ['ad', "Return it in seconds! Pay for the damage for the rest of your life!"], ['fast', "Nine-thousand-dollar excess applies. Scratches visible from space are your fault. Every scratch is visible from space."]],
    [['ad', "Tidal Fuel. Our petrol is so cheap, we can't explain it. Please don't ask us to."], ['adw', "Tidal Fuel. Probably petrol."]],
    [['adw', "Lighthouse Coffee. Our baristas spell your name wrong on purpose."], ['ad', "It's called branding. Twelve dollars for a flat white. That's called rent."]],
    [['ad', "Noodle Tide. Twenty-minute delivery, or your money back."], ['adw', "We've never once given anybody their money back."], ['ad', "Noodle Tide. We're very good at arguing about what twenty minutes means."]],
    [['adw', "Bayside Duty Free! A litre of whisky for the price of a litre of whisky!"], ['ad', "That's the deal. That's always been the deal. Duty free is a state of mind."]],
    [['ad', "The Starlite Diner. Same booths since nineteen sixty-one."], ['adw', "Same coffee since nineteen sixty-one."], ['ad', "Pie, yes. Internet, no. Your waitress tonight is Doreen. Doreen hates you. Come anyway."]],
    { say: [['ad', "All the crab you can eat, every Friday, at Captain Crabby's on the boardwalk!"], ['adw', "Side effects may include crabs."], ['ad', "Different crabs. Captain Crabby's. Bring a bib. Don't bring questions."]], adult: true },
    [['ad', "Kleen Karma Car Wash. Bird muck, mud, and whatever that is on the back seat. For a little extra, we do the boot. No questions asked."], ['adw', "Bleach is complimentary."]],
    [['ad', "Bayside Mattress Kingdom's closing-down sale! Final week!"], ['adw', "It's been the final week for eleven years."], ['ad', "Bayside Mattress Kingdom. We'll close when you buy a mattress. Please. Buy a mattress."]],
    [['ad', "Goldie's Pawn on Tannery Row. We buy gold, watches, guitars, and anything you swear blind you didn't nick."], ['adw', "Goldie's. We believe you. Legally, we have to."]],
    [['adw', "Inkwell Tattoos on the Neon Strand. Walk-ins welcome. Drunk walk-ins especially welcome."], ['ad', "Got your ex's name across your arse? Two-for-one on cover-ups, all month."]],
    [['ad', "Saltmarsh Lager. Brewed on the docks. Tastes like the docks."], ['adw', "Saltmarsh Lager. You'll get used to it. Everyone does. Eventually. Around the sixth one."]],
    [['ad', "Bayside Supersoft toilet roll. Now forty per cent more roll and sixty per cent less sandpaper."], ['adw', "Your arse deserves better. Supersoft."]],
  ]);

  // ------------------------------------------------ out and about
  R.add({ kind: 'ad' }, [
    [['adw', "Wonder Wharf on the Neon Strand! Ride the Riptide! Scream on the Skyhook! Win a teddy you'll leave in the car park!"], ['ad', "Wonder Wharf. Fun for all the family. Even your dad, who's had four pints and thinks he can win the Hoopla."], ['fast', "Riders must be taller than the sign and sober enough to read it. Sick is cleaned up hourly. Ish."]],
    [['ad', "Take the one you love to the top of the Wonder Wheel at sunset."], ['adw', "Pop the question."], ['ad', "Then spend eleven minutes stuck at the top while she thinks about it. Wonder Wharf. Ride responsibly."]],
    [['adw', "The Sunloop Shuttle. Connecting Vicehaven, one slightly sticky seat at a time."], ['ad', "Why drive, when you could sit next to a stranger eating an egg? Sunloop. We'll get you there. Smelling of egg."]],
    [['ad', "Gullwing Air. Fly anywhere on the coast for nineteen dollars!"], ['adw', "Bags, seats, oxygen and landing are extra."], ['fast', "Gullwing flights may be delayed, diverted, or quietly cancelled while you sleep at the gate."]],
    [['adw', "Sunbird Airways. We put the 'fun' in 'non-refundable'."], ['ad', "Sunbird. Legroom available on request. Request denied."]],
    [['ad', "Vicehaven International Airport. Gateway to the world."], ['adw', "And to a nine-dollar bottle of water."], ['ad', "Fly in. Fly out. Lose your luggage somewhere in between. Vicehaven International."]],
    [['ad', "Saturday at the Velvet Tide on the Harbor Point boardwalk: ladies get in free before eleven."], ['adw', "Men get in free never."], ['ad', "Dress code: smart. Bouncers: enormous. Toilets: don't. The Velvet Tide."]],
    { say: [['adw', "Now showing at the Sunreel drive-in: Explosion Man Four."], ['ad', "He's back. He's angry. He's exploding. Rated fifteen for swearing, violence and a sex scene in a helicopter."], ['adw', "Bring someone you love. Leave before the helicopter."]], adult: true },
    [['ad', "Mercy General Hospital. Now with a shorter wait in A and E!"], ['adw', "Down to just eleven hours!"], ['ad', "Bring a book. Bring a sandwich. Bring a pillow and a will."]],
    [['adw', "Learn to drive with Steady Eddie's Driving School!"], ['ad', "Eddie has passed four hundred students and survived three crashes. Two were his fault. He's very calm now. He's had the screaming removed."]],
    [['ad', "The Vicehaven Big Tide. Tonight's jackpot: four million dollars!"], ['adw', "Your odds: one in forty million."], ['ad', "Your odds of being shat on by a seagull on the way to buy a ticket: one in three. Play the Big Tide!"]],
  ]);

  // --------------------------------------------- lawyers and money
  R.add({ kind: 'ad' }, [
    [['ad', "Been in a crash? Slipped in a shop? Looked at a wet floor sign and felt something?"], ['adw', "You could be owed money."], ['ad', "Sharkey and Associates. We sue first and read the facts later. No win, no fee, no shame."]],
    [['adw', "Blackwood Bail Bonds. We believe in you. Conditionally."], ['ad', "Nicked again? Don't panic. Ring Blackwood. Our bail is quick, our rates are criminal, and so, allegedly, are you."]],
    [['ad', "Hartley and Hart, divorce solicitors. She'll get the house."], ['adw', "He'll get the car."], ['ad', "We'll get everything else. Hartley and Hart. Ending marriages since nineteen eighty-one, including both of ours."]],
    { say: [['ad', "Injured at work? Injured at home? Injured at the Velvet Tide doing something you'd rather not describe in court?"], ['adw', "Tumble and Grabbit, personal injury lawyers. We'll describe it for you. In detail. To a jury."]], adult: true },
    [['adw', "Pelican Payday Advance! Cash in an hour, misery for the rest of your life!"], ['ad', "Representative interest rate: yes."], ['fast', "Pelican may take your car, your house and your nan's good china. Pelican Payday Advance is regulated by nobody, and proud of it."]],
    [['ad', "Halberd Home Protection. Feel safe in your own home."], ['adw', "Because we're already in it."], ['ad', "We're in your garden right now. And the loft. Halberd. Smile for the camera. All of them."]],
    [['ad', "Voss Meridian presents Phase Two. Luxury living in the heart of Old Market."], ['adw', "Where Old Market used to be."], ['ad', "Rise with us. Or move to Cinder Creek. It's your choice. It isn't your choice."]],
    [['ad', "BenjiCoin. The currency of the future."], ['adw', "Backed by pure vibes."], ['fast', "BenjiCoin is not a currency, an investment or legally a thing. Past performance: none. Future performance: also none. Benji has been asked to stop."]],
    [['ad', "Driftwood Funerals. Planning ahead? We'll organise your send-off, write your eulogy and lie about you beautifully."], ['adw', "Driftwood. We'll tell everyone you were lovely. Even Steve."]],
  ]);

  // ------------------------------------------- bodies and bad ideas
  R.add({ kind: 'ad' }, [
    [['ad', "Iron Tide Gym. Open twenty-four hours. Two hundred machines. One man grunting like a walrus giving birth on the bench press. Every single day."], ['adw', "Iron Tide. The mirrors are bigger than the weights."]],
    [['adw', "Glute Factory. Squat till you can't sit down."], ['ad', "Then sit down in our protein bar, eighteen dollars a shake. Glute Factory. You'll get a great arse, and we'll get your money."]],
    [['adw', "Hot yoga at Bendy Mandy's. Forty degrees. Ninety minutes. Twelve people farting in total silence."], ['ad', "Find your inner peace. Then open a window."]],
    { say: [['ad', "Gentlemen. Is your engine not starting like it used to?"], ['adw', "Hornblower Tonic. One spoonful, and you'll be ready for anything."], ['ad', "Anything at all. For up to six hours."], ['fast', "Hornblower Tonic is mostly cough syrup. If symptoms last more than six hours, call a doctor, a plumber and the fire brigade."]], adult: true },
    { say: [['ad', "Tired of sit-ups? The Ab-Zapper belt! Strap it on, switch it on, and let electricity do the work!"], ['adw', "Results in ten days!"], ['fast', "Results include mild burns, a funny smell and setting off the smoke alarm. The Ab-Zapper is not a sex toy. Please stop writing in."]], adult: true },
    [['adw', "Want to earn six figures from your phone?"], ['ad', "The Grindset Academy will show you how! Step one: pay us four thousand dollars."], ['adw', "Step two: start your own academy!"], ['ad', "Grindset Academy. It's not a pyramid. It's a triangle with ambition."]],
    [['ad', "Doctor Fenwick's Seaweed Tonic. Cures hair loss, back pain, hangovers and divorce!"], ['fast', "Doctor Fenwick is not a doctor. He is a man called Fenwick. The tonic is pond water. Do not drink the tonic."]],
    [['ad', "Cloud King vapes. New flavours: Blue Slush, Pink Thunder, and Sad Dad."], ['adw', "Cloud King. Smell like a fruit salad on fire."], ['fast', "For adults only. Mostly adults who drive Aurels."]],
    [['adw', "Woke up in Paloma Cove with no shoes and a tattoo of a man called Keith?"], ['ad', "Morning Mercy hangover sachets. Dissolve one in water. Dissolve two in vodka. Back on it by lunch."]],
    [['ad', "Smile Blaster teeth whitening. So white you can see them from the airport. So white, pilots have used them to land."], ['fast', "Do not smile at pilots."]],
    [['adw', "Lonely? Try Linger, the dating app for Vicehaven singles."], ['ad', "Match with someone special. Or someone in a Halberd uniform. Or your ex. Again. Linger. Vicehaven is small. We can't help that."]],
    { say: [['ad', "Lost your other half in a dark nightclub? Find them by their teeth. Glo-Gum!"], ['adw', "Kiss someone in the dark and see exactly where they've been!"], ['fast', "Glo-Gum glows for up to nine days. Do not swallow. If swallowed, everything glows."]], adult: true },
    [['man', "Doctor, my back's killing me."], ['woman2', "Have you tried Backbone, the chair that shouts at you when you slouch?"], ['ad', "Backbone. Sit up straight, you lazy bastard. Backbone."]],
    [['woman', "Excuse me, is this the queue for the toilets?"], ['man2', "This is the queue for the queue for the toilets."], ['ad', "The Bowl. Sixty thousand seats. Nine toilets. Game day, every day."]],
  ]);

  // ------------------------------------------------- the later hours
  R.add({ kind: 'ad' }, [
    [['ad', "Arse-Ease cream. For when sitting in Vicehaven traffic becomes a pain in the..."], ['adw', "Arse-Ease!"], ['fast', "Do not confuse with toothpaste. We cannot stress this enough."]],
    [['man', "Is your neighbour's dog shitting on your lawn?"], ['adw', "Poo-Cannon! Fire it straight back!"], ['fast', "Poo-Cannon is not legal in Crestline, Palm Crescent or anywhere with a residents' association."]],
    [['adw', "Is your boyfriend a useless bastard?"], ['ad', "Trade him in at Swapsy, Vicehaven's number one boyfriend exchange!"], ['adw', "Swapsy. We'll take him. Probably. Depends how useless."]],
    { say: [['ad', "Velvet Touch Massage on the Neon Strand. Fully licensed. Mostly."], ['adw', "Happy endings available."], ['ad', "That means the film we put on at the end. It's a romcom. Stop asking, Derek."]], adult: true },
    [['ad', "Seaside Storage in Cinder Creek. Store your furniture, your boat, or your ex's stuff she swears she's coming back for. Set it on fire. We don't care."], ['adw', "Seaside Storage. Open all hours. No questions. Three fire extinguishers."]],
    [['man', "Mate, your car's a shitheap."], ['man2', "I know."], ['ad', "Busted Spanner Motors. We'll make your shitheap a slightly better shitheap. Busted Spanner. We fix it, or we break it differently."]],
    { say: [['adw', "Is your love life as dry as the Outskirts in August?"], ['ad', "Wet Season lubricant! Made with real Vicehaven sea water!"], ['fast', "Wet Season contains salt. Wet Season is not recommended. Wet Season has been recalled. Wet Season is sorry."]], adult: true },
  ]);
})();
