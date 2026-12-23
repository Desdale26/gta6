# VOICE-CAST: who speaks with which voice

Every character who speaks, and the voice they get. The table at the bottom is
written by `node tools/voice-test.mjs --sheet` from the game's own casting
(js/data/voice-cast.js, run by js/dialogue.js), so it is what the game does.

**Untested by ear.** Nobody building this can hear Edge's voices: headless
Chromium has none. What is proved is the casting (by voice name, against Edge's
real voice list, Chrome's, a desktop-only list, macOS and none), the pitch and
pace sent to the voice, and the text it is given. Whether a voice *suits* a
character is judgement from Microsoft's descriptions of its voices; please
listen (Settings → Gameplay → Test voices, then play) and say which ones are
wrong.

## How it works

- **Natural voices only.** On Edge (online) the game uses only the "Online
  (Natural)" voices, one per speaker (Andrew and Andrew Multilingual are one
  man): 42 English voices. The old Windows voices (David, Mark, Zira) are used
  only when there are fewer than four natural voices, and then Google's voices
  before them.
- **Pitch 1 on a natural voice.** Pushing a natural voice's pitch is what made
  it sound processed. Feeling comes from pace (a little), volume (whispers,
  grief) and punctuation (dashes and beats become pauses). Basic voices keep a
  gentler version of the old pitch shaping, so two people who must share a
  basic voice still sound different.
- **Gender by name, from a table** (`VOICES` in voice-cast.js): each voice's own
  first name, never the locale text. An unknown voice takes a part only when no
  known voice of the right gender exists.
- **By hand, then by pool.** The main and recurring characters (`HAND`) have a
  named Edge voice first, then alternatives. Everyone else gets the pool voice
  that fits their gender and age and is used least, never one already used by
  someone they talk with (a story job, a taxi fare, a radio station, a hold-up,
  a street encounter), and away from the voices the main cast make famous.
  Jay's voice is his alone. Casting runs once when the browser's voices arrive,
  and gives the same cast whatever order they come in.
- **On air: voices of their own.** The radio's hosts, adverts and callers talk
  between anyone's lines whenever Jay drives with the radio on, and police
  dispatch talks through every chase, so they are heard in the same drive as
  the story's people. They are cast first (after Jay), all different from each
  other, and nobody in the story with a real part (25 lines or more) shares a
  voice with them; the few small parts that do are listed by voice-test. A job
  that sets the police on Jay counts dispatch as one of its speakers, so
  dispatch never shares a voice with anyone in it. Edge has seven American
  voices and the main cast needs them, so the radio is a mixed bunch of
  accents: Rex (Liam, Canadian), Del (Leah, South African), Benji (Steffan,
  American), Shaz (Molly, New Zealand), Vern (Luke, South African), Sable
  (Abeo, Nigerian); dispatch is Clara (Canadian).
- **Children.** Edge has two child voices, both girls' (Ana, US; Maisie, GB),
  and none for boys. Children of twelve and under get them, boys included
  (Milo, Dougie, Jojo): a boy of that age sounds far more like them than like a
  grown man. Teenagers get the youngest-sounding adult voices of their gender.
  Note: the brief said Pip is twelve; the script says Pip is 19 (banned from
  the roads for doing 92 in a 40) and **Milo** is twelve.
- **No old voices.** Edge has no elderly voices; the old characters get the
  most mature-sounding ones (Roger, Guy, Thomas, Christopher, Michelle, Sonia)
  and speak a little slower if their data says so. There are only six of
  those, so an old character whose jobs already use all of them gets an adult
  voice (voice-test lists who: Duke, Dot, Grace Oyelaran, Prof Quill,
  Voss, Hattie). Two do on purpose: Vern, on the radio (the mature voices are
  the main cast's), and Father Ilunga, who keeps his Kenyan voice.
- **Accents.** Vicehaven is an American city, so most people sound American or
  Canadian. Other English accents go where the script suggests it (Dash says
  "mate"; Father Ilunga, Grace Oyelaran and Sami Haddad are older immigrants)
  or to give a crowded scene enough different voices.
- **Taxi fares** get the gender and age the script describes ("a grown man in a
  flamingo costume", "an old woman", a twelve-year-old runaway, "I'm a
  grandad"): `FARES`.
- **Fallbacks.** On a Mac (Chrome or Safari) the 1980s voices (Fred, Junior,
  Kathy, Ralph, Princess) and the Eloquence ones (Eddy, Flo, Grandma, Grandpa,
  Reed, Rocko, Sandy, Shelley) are robotic: they are left out whenever four or
  more others are there. Albert and the other joke voices are never used.

## Edge's voices and who has them

Ages are how the voice sounds by Microsoft's description (child, young = 20s,
adult = 30s–40s, mature = 50s+).

| Voice | Accent | Sounds | Voice | Accent | Sounds |
|---|---|---|---|---|---|
| Andrew | US | man, adult (Jay only) | Aria | US | woman, adult |
| Brian | US | man, young | Ava | US | woman, adult |
| Christopher | US | man, mature, deep | Emma | US | woman, young |
| Eric | US | man, adult | Jenny | US | woman, adult |
| Guy | US | man, mature | Michelle | US | woman, mature |
| Roger | US | man, mature | Ana | US | girl, child |
| Steffan | US | man, young | Libby | GB | woman, young |
| Ryan | GB | man, adult | Sonia | GB | woman, mature |
| Thomas | GB | man, mature | Maisie | GB | girl, child |
| William | AU | man, adult | Natasha | AU | woman, adult |
| Liam | CA | man, young | Clara | CA | woman, adult |
| Connor | IE | man, young | Emily | IE | woman, young |
| Mitchell | NZ | man, young | Molly | NZ | woman, young |
| Prabhat | IN | man, adult | Neerja | IN | woman, adult |
| Chilemba | KE | man, adult | Asilia | KE | woman, adult |
| Abeo | NG | man, adult | Ezinne | NG | woman, adult |
| Elimu | TZ | man, adult | Imani | TZ | woman, adult |
| James | PH | man, adult | Rosa | PH | woman, young |
| Wayne | SG | man, adult | Luna | SG | woman, young |
| Luke | ZA | man, adult | Leah | ZA | woman, adult |
| Sam | HK | man, young | Yan | HK | woman, young |

## The cast

"(alt.)": the hand-cast first choice was taken by someone in the same scene, so
the next choice was used; "(pool)": cast from the pool. Chrome and Desktop only
show the fallbacks (few voices, so people share them; the pitch differs).

<!-- cast -->

| id | Name | Who | Gender, age | Lines | Edge (natural) | Chrome | Desktop only |
|---|---|---|---|---|---|---|---|
| DISPATCH | Dispatch |  | female, 40 | 19 | **Clara (Canada)** | Google US English | Zira (United States) |
| Gus | Gus |  | male, 55 | 0 | **Guy (United States)** (pool) | Mark (United States) | Mark (United States) |
| Nadia | Nadia |  | female, 35 | 0 | **Ava (United States)** (pool) | Google US English | Zira (United States) |
| Pete | Pete |  | male, 30 | 0 | **Connor (Ireland)** (pool) | David (United States) | David (United States) |
| airport_pa | airport_pa |  | female, 40 | 0 | **Sonia (United Kingdom)** | Google US English | Zira (United States) |
| airport_security | airport_security |  | female, 35 | 0 | **Natasha (Australia)** (pool) | Google UK English Female | Hazel (United Kingdom) |
| ansel | Ansel Boateng | The muscle who doesn't hit | male, 41 | 220 | **Christopher (United States)** | David (United States) | David (United States) |
| attendant | Attendant |  | female, 25 | 0 | **Luna (Singapore)** (pool) | Google US English | Zira (United States) |
| augie | Augie Vance | The planner, Jay's mentor | male, 58 | 625 | **Guy (United States)** | David (United States) | David (United States) |
| baptiste | Henri Baptiste | Street sweeper, Heron Street | male, 71 | 5 | **Guy (United States)** (pool) | David (United States) | David (United States) |
| barker | Barker |  | male, 50 | 0 | **Eric (United States)** (pool) | Mark (United States) | Mark (United States) |
| barnaby | Barnaby | Preston's chauffeur | male, 66 | 2 | **Thomas (United Kingdom)** (pool) | David (United States) | David (United States) |
| benny | Femi Akande | Clerk at the Sandpiper Kwik Pik | male, 24 | 17 | **Abeo (Nigeria)** | Mark (United States) | Mark (United States) |
| birdie | Birdie Calloway | Dex's daughter | female, 8 | 71 | **Ana (United States)** | Google UK English Female | Hazel (United Kingdom) |
| blackwood | Honor Blackwood | Blackwood Bail Bonds | female, 50 | 26 | **Aria (United States)** (alt.) | Google UK English Female | Hazel (United Kingdom) |
| brandt | Brandt | Halberd team leader | male, 38 | 7 | **Prabhat (India)** (pool) | Mark (United States) | Mark (United States) |
| cabin_crew | cabin_crew |  | female, 30 | 0 | **Emma (United States)** (pool) | Zira (United States) | Hazel (United Kingdom) |
| cabin_crew2 | cabin_crew2 |  | male, 32 | 0 | **Mitchell (New Zealand)** (pool) | David (United States) | David (United States) |
| calder | Ines Calder | Detective, VPD Robbery-Homicide | female, 46 | 159 | **Aria (United States)** | Google UK English Female | Zira (United States) |
| chet | Chet Valiant | Film star; Jay is his stunt double | male, 58 | 195 | **Christopher (United States)** | Mark (United States) | Mark (United States) |
| clem | Clem Ruddock | Cinder Creek Storage manager and auctioneer | male, 70 | 19 | **Guy (United States)** | Mark (United States) | Mark (United States) |
| clerk_f | clerk_f |  | female, 28 | 0 | **Libby (United Kingdom)** (pool) | Google US English | Zira (United States) |
| clerk_m | clerk_m |  | male, 30 | 0 | **Sam (Hongkong)** (pool) | Mark (United States) | Mark (United States) |
| coach_driver | Earl Mabry | Inland coach driver | male, 63 | 8 | **Christopher (United States)** (pool) | David (United States) | David (United States) |
| cop | Officer | VPD patrol officer | male, 35 | 1 | **Wayne (Singapore)** (pool) | David (United States) | David (United States) |
| courier | Pelican courier | Golden Years Equity collections | male, 29 | 7 | **Sam (Hongkong)** (pool) | Mark (United States) | Mark (United States) |
| dani | Dani Cole | Nursing student | female, 20 | 1 | **Ezinne (Nigeria)** (pool) | Google UK English Female | Hazel (United Kingdom) |
| dash | Dash Lockwood | Host of TV's Lockwood's Lost Legends | male, 44 | 136 | **William (Australia)** | Mark (United States) | Mark (United States) |
| daventry | Captain Daventry | Castellane charter pilot (Guest Services) | male, 50 | 6 | **Wayne (Singapore)** (pool) | David (United States) | David (United States) |
| deb | Deb "Forklift" Mahone | Salts forklift driver | female, 45 | 17 | **Leah (South Africa)** | Google UK English Female | Hazel (United Kingdom) |
| dess | Dess Marlow | Winner of the Southbay 500, fifty years ago | female, 79 | 192 | **Michelle (United States)** | Google US English | Hazel (United Kingdom) |
| dex | Dex Calloway | Mechanic, Jay's oldest friend | male, 34 | 323 | **Eric (United States)** | Mark (United States) | Mark (United States) |
| dimples | Darnell "Dimples" Price | Professional crash victim | male, 31 | 7 | **Ryan (United Kingdom)** (pool) | David (United States) | David (United States) |
| dj_benji | Benji Blue | Pulse 96.4 | male, 29 | 175 | **Steffan (United States)** | Mark (United States) | Mark (United States) |
| dj_del | Del Starr | VHR 88.1 Sunset Drive | female, 50 | 160 | **Leah (South Africa)** | Google UK English Female | Hazel (United Kingdom) |
| dj_rex | Rex Valentine | VHR 88.1 Sunset Drive, daytime | male, 52 | 150 | **Liam (Canada)** | David (United States) | David (United States) |
| dj_sable | Sable | Harbor Heat 103.7 | male, 42 | 64 | **Abeo (Nigeria)** | David (United States) | David (United States) |
| dj_shaz | Shaz Pike | Pulse 96.4, producer | female, 32 | 112 | **Molly (New Zealand)** | Zira (United States) | Zira (United States) |
| dj_vern | Vern Dredger | Harbor Heat 103.7, The Dredge | male, 60 | 161 | **Luke (South Africa)** | Mark (United States) | Mark (United States) |
| dot | Dot Pike | Night waitress at the Starlite | female, 70 | 23 | **Aria (United States)** (alt.) | Google UK English Female | Zira (United States) |
| dougie | Dougie Penn | Vista Verde School pelican mascot | male, 11 | 15 | **Maisie (United Kingdom)** | Mark (United States) | Mark (United States) |
| duke | Duke Fairweather | Silver Fox | male, 75 | 41 | **Chilemba (Kenya)** (alt.) | Mark (United States) | Mark (United States) |
| fare | Fare | Taxi passenger | male | 70 | **Chilemba (Kenya)** (pool) | David (United States) | David (United States) |
| fare2 | Fare | Taxi passenger | female | 3 | **Neerja (India)** (pool) | Google UK English Female | Hazel (United Kingdom) |
| fenella | Fenella Moss | Director of Champions Since Day One | female, 42 | 209 | **Libby (United Kingdom)** | Zira (United States) | Hazel (United Kingdom) |
| ferris | Ferris Obi | Best man, on his way home | male, 34 | 2 | **Sam (Hongkong)** (pool) | Mark (United States) | Mark (United States) |
| fisk | Ogden Fisk | Halberd signals contractor | male, 44 | 0 | **Prabhat (India)** (pool) | David (United States) | David (United States) |
| garza | Lucky Garza | Halberd field lieutenant | male, 33 | 36 | **James (Philippines)** | David (United States) | David (United States) |
| gordon | Gordon | A drunk driver on Meridian Boulevard | male, 52 | 5 | **Prabhat (India)** (pool) | Mark (United States) | Mark (United States) |
| gs_staff | Guest Services | Castellane Guest Services staff | male, 35 | 74 | **James (Philippines)** (alt.) | David (United States) | David (United States) |
| guard | guard |  | male, 45 | 0 | **James (Philippines)** (pool) | David (United States) | David (United States) |
| gully | Gully | Sandpiper lifeguard | male, 22 | 24 | **Mitchell (New Zealand)** | Google UK English Male | George (United Kingdom) |
| gus | Gus Ferreira | Mae's partner on Medic 12 | male, 61 | 20 | **Thomas (United Kingdom)** | David (United States) | David (United States) |
| halberd_guard | Halberd guard | Voss private security | male, 35 | 25 | **William (Australia)** (pool) | Mark (United States) | Mark (United States) |
| hattie | Hattie Brand | Night editor, the Vicehaven Ledger | female, 63 | 2 | **Imani (Tanzania)** (pool) | Google US English | Hazel (United Kingdom) |
| hob | Hob Finnegan | Paloma Flying Club instructor and doughnut smuggler | male, 67 | 378 | **Thomas (United Kingdom)** | David (United States) | David (United States) |
| hollis | Hollis Crane | Crestline valet captain | male, 44 | 34 | **Eric (United States)** (alt.) | David (United States) | David (United States) |
| horne | Wade Horne | Captain, VPD Southside | male, 52 | 70 | **Roger (United States)** | Google UK English Male | George (United Kingdom) |
| horne_golf | Wade Horne | Captain, VPD Southside (off duty) | male, 52 | 6 | **Roger (United States)** (pool) | Google UK English Male | George (United Kingdom) |
| horne_robe | Wade Horne | Captain, VPD Southside (at two in the morning) | male, 52 | 3 | **Roger (United States)** (pool) | Google UK English Male | George (United Kingdom) |
| iggy | Iggy Pell | Retired wedding chauffeur | male, 76 | 99 | **Thomas (United Kingdom)** | Mark (United States) | Mark (United States) |
| ilunga | Father Ilunga | Priest at St. Brigid's | male, 66 | 43 | **Chilemba (Kenya)** | Mark (United States) | Mark (United States) |
| ines | Celeste Duarte | Café owner on Paloma Plaza | female, 70 | 14 | **Sonia (United Kingdom)** | Zira (United States) | Hazel (United Kingdom) |
| jay | Jay Mercer | The wheelman | male, 27 | 2525 | **Andrew (United States)** | Google UK English Male | George (United Kingdom) |
| jolie | Jolie Dubois | Street racer, one of the twins | female, 22 | 3 | **Rosa (Philippines)** (pool) | Google UK English Female | Hazel (United Kingdom) |
| jules | Jules Dubois | Street racer, one of the twins | male, 22 | 1 | **Brian (United States)** (pool) | David (United States) | David (United States) |
| june | June Marlow | Driving instructor, Dess's daughter, Pip's mum | female, 51 | 278 | **Jenny (United States)** | Zira (United States) | Hazel (United Kingdom) |
| kid_jojo | Jojo Marsh | Anchor Street kid | male, 7 | 0 | **Ana (United States)** | Mark (United States) | Mark (United States) |
| kid_ola | Ola Bankole | Anchor Street kid, bike-day regular | female, 9 | 6 | **Maisie (United Kingdom)** | Google UK English Female | Zira (United States) |
| kiosk_kid | Benny Ruiz | Boardwalk phone-case kiosk | male, 19 | 4 | **Connor (Ireland)** (pool) | Mark (United States) | Mark (United States) |
| kit | Kit Ambrose | Dash's camera operator and researcher | female, 31 | 45 | **Natasha (Australia)** | Google US English | Zira (United States) |
| kostya | "Big Kostya" Lemaire | Salts truck driver | male, 50 | 16 | **Elimu (Tanzania)** | David (United States) | David (United States) |
| lefty | Lefty Marchetti | Silver Fox | female, 71 | 148 | **Sonia (United Kingdom)** | Zira (United States) | Hazel (United Kingdom) |
| leo | Leo Castellane | Owner of the Neon Strand, the Speedway and forty hotels | male, 58 | 38 | **Eric (United States)** | Google UK English Male | George (United Kingdom) |
| leon | Leon "The Magician" Castillo | Escape artist | male, 44 | 12 | **Wayne (Singapore)** | David (United States) | David (United States) |
| liaison | Brice Tolland | Halberd community liaison | male, 31 | 8 | **Mitchell (New Zealand)** (pool) | Google UK English Male | George (United Kingdom) |
| lina | Lina Solano | Reggie Solano's daughter | female, 21 | 0 | **Clara (Canada)** (pool) | Google UK English Female | Hazel (United Kingdom) |
| lister | Corinne Lister | Chief executive, Halberd Security | female, 49 | 5 | **Asilia (Kenya)** (pool) | Zira (United States) | Zira (United States) |
| lorna | Lorna Pike | Wonder Wharf arcade attendant | female, 66 | 9 | **Sonia (United Kingdom)** | Zira (United States) | Hazel (United Kingdom) |
| lou_buckley | Lou Buckley | Produce-truck hijacker | male, 33 | 6 | **Liam (Canada)** (pool) | David (United States) | David (United States) |
| lourdes | Lourdes Reyes | Tommy and Mae's mother | female, 57 | 55 | **Jenny (United States)** (alt.) | Google US English | Zira (United States) |
| lowtide | Kip "Lowtide" Abernathy | The Velvet Tide's resident DJ | male, 26 | 14 | **Sam (Hongkong)** | Mark (United States) | Mark (United States) |
| lyle | Lyle Haskins | Produce trucker | male, 55 | 4 | **Christopher (United States)** (pool) | David (United States) | David (United States) |
| mae | Mae Reyes | Paramedic, Tommy's sister, Jay's ex | female, 28 | 406 | **Ava (United States)** | Zira (United States) | Hazel (United Kingdom) |
| marcus | Marcus Idowu | Tasha's groom | male, 29 | 23 | **Abeo (Nigeria)** | David (United States) | David (United States) |
| marguerite | Marguerite Bello | A caller from Tannery Row | female, 66 | 4 | **Michelle (United States)** (pool) | Zira (United States) | Hazel (United Kingdom) |
| mars | Marisol "Mars" Okonjo | Owner of the Velvet Tide | female, 44 | 21 | **Imani (Tanzania)** | Google US English | Zira (United States) |
| marshal | Marshal | Speedway marshal | male, 45 | 5 | **Chilemba (Kenya)** (pool) | David (United States) | David (United States) |
| mechanic | Castellane Mechanic | Castellane Racing mechanic | male, 38 | 2 | **Ryan (United Kingdom)** (pool) | Mark (United States) | Mark (United States) |
| milo | Milo Quill | The riddle-solver, twelve | male, 12 | 411 | **Ana (United States)** | David (United States) | David (United States) |
| mona | Mona "Bumper" Kessel | Street-race thief | female, 25 | 5 | **Yan (Hongkong)** (pool) | Google US English | Zira (United States) |
| monty | Monty Sprake | The voice of the Southbay Speedway | male, 55 | 64 | **Guy (United States)** | Google UK English Male | George (United Kingdom) |
| moody | "Pastor" Declan Moody | Fake-charity preacher | male, 50 | 7 | **Luke (South Africa)** (pool) | David (United States) | David (United States) |
| mulgrew | Captain Dale Mulgrew | VPD Southside (new) | male, 41 | 1 | **Elimu (Tanzania)** (pool) | Mark (United States) | Mark (United States) |
| nana_lu | Nana Lu | Jay's grandmother (memory) | female, 81 | 18 | **Sonia (United Kingdom)** | Zira (United States) | Hazel (United Kingdom) |
| nell | Big Nell | Runs the boardwalk pickpockets | female, 50 | 3 | **Imani (Tanzania)** (pool) | Zira (United States) | Zira (United States) |
| nico | "Neon" Nico Ferrante | Drift king of the boardwalk | male, 26 | 1 | **Steffan (United States)** (pool) | David (United States) | David (United States) |
| noor | Noor Haddad | The eyes | female, 26 | 485 | **Emma (United States)** | Zira (United States) | Zira (United States) |
| odie | Odie Wren | Keeper of the Paloma fort light | female, 79 | 6 | **Michelle (United States)** | Google US English | Zira (United States) |
| officer | Police Officer | Vicehaven police officer | male, 40 | 3 | **Abeo (Nigeria)** (pool) | Mark (United States) | Mark (United States) |
| oj_dispatch | Dispatch |  | female, 35 | 0 | **Luna (Singapore)** | Google UK English Female | Zira (United States) |
| otis | Otis Wembley | Pelican's former loan officer | male, 62 | 11 | **Roger (United States)** | David (United States) | David (United States) |
| otto | Big Otto | Scrapyard owner | male, 60 | 10 | **Roger (United States)** | Mark (United States) | Mark (United States) |
| ottoline | Ottoline Graves | Head of Castellane Guest Services | female, 47 | 51 | **Aria (United States)** | Google UK English Female | Zira (United States) |
| oyelaran | Grace Oyelaran | Nana Lu's neighbour | female, 74 | 40 | **Ezinne (Nigeria)** | Google UK English Female | Hazel (United Kingdom) |
| parrot | Captain | A parrot | male | 2 | **William (Australia)** (pool) | Mark (United States) | Mark (United States) |
| passenger | passenger |  | either, 40 | 70 | **Ezinne (Nigeria)** (pool) | Zira (United States) | Hazel (United Kingdom) |
| passenger2 | passenger2 |  | either, 30 | 3 | **Yan (Hongkong)** (pool) | Google US English | Zira (United States) |
| pinch | Pinch | Boardwalk pickpocket | female, 14 | 16 | **Molly (New Zealand)** | Google US English | Zira (United States) |
| pip | Pip Marlow | Speedway junior champion, banned from the roads; hires Jay | female, 19 | 834 | **Emily (Ireland)** | Google UK English Female | Zira (United States) |
| plum | Officer Plum | Halcyon campus security | male, 59 | 14 | **Roger (United States)** | David (United States) | David (United States) |
| popcorn_kid | Popcorn Kid | Starview drive-in projectionist | male, 17 | 12 | **Connor (Ireland)** (pool) | Mark (United States) | Mark (United States) |
| preston | Preston Vale III | Trust-fund racer | male, 28 | 2 | **Mitchell (New Zealand)** (pool) | Mark (United States) | Mark (United States) |
| priscilla | Priscilla Wen | Street racer, actuary | female, 34 | 2 | **Asilia (Kenya)** (pool) | Google UK English Female | Zira (United States) |
| priya | Priya Venkataraman | Council aide turned leaker | female, 31 | 64 | **Neerja (India)** | Google UK English Female | Hazel (United Kingdom) |
| prof_quill | Professor Ambrose Quill | Halcyon historian, expert on the drowned driver | male, 63 | 134 | **Ryan (United Kingdom)** | Mark (United States) | Mark (United States) |
| pruitt | Delmar Pruitt | City councilman | male, 58 | 37 | **James (Philippines)** (alt.) | Google UK English Male | George (United Kingdom) |
| racer | Colby Strand | Street racer | male, 22 | 6 | **Brian (United States)** (pool) | Mark (United States) | Mark (United States) |
| radio_dj | Radio | Radio host | male, 29 | 1 | **Steffan (United States)** (pool) | Mark (United States) | Mark (United States) |
| rafi | Rafi Duarte | Dex's apprentice | male, 17 | 17 | **Connor (Ireland)** | Mark (United States) | Mark (United States) |
| ray_buckley | Ray Buckley | Produce-truck hijacker | male, 29 | 5 | **Steffan (United States)** (pool) | Mark (United States) | Mark (United States) |
| renata | Renata Ocampo | In labour on Grand Avenue | female, 31 | 9 | **Yan (Hongkong)** (pool) | Google US English | Zira (United States) |
| rhea | Rhea Kostas | Boss of the Salts | female, 55 | 281 | **Michelle (United States)** | Google US English | Hazel (United Kingdom) |
| rosa | Rosa Lindqvist | June's most nervous pupil | female, 16 | 19 | **Luna (Singapore)** | Google US English | Zira (United States) |
| rourke | Kessler Rourke | Director, Halberd Security | male, 45 | 58 | **William (Australia)** (alt.) | Mark (United States) | Mark (United States) |
| ruth | Ruth Abernathy | Street racer, 68 | female, 68 | 3 | **Michelle (United States)** (pool) | Google UK English Female | Zira (United States) |
| ruthie | Ruthie Pomeroy | Walt's wife (memory) | female, 34 | 3 | **Neerja (India)** (pool) | Google US English | Hazel (United Kingdom) |
| rv_ad | Advert | Radio: advert | male, 40 | 93 | **Wayne (Singapore)** | Google UK English Male | George (United Kingdom) |
| rv_adw | Advert | Radio: advert | female, 40 | 68 | **Rosa (Philippines)** | Google US English | Hazel (United Kingdom) |
| rv_fast | Small print | Radio: small print | male, 40 | 20 | **Sam (Hongkong)** | David (United States) | David (United States) |
| rv_man | Caller | Radio: caller | male, 40 | 24 | **Prabhat (India)** | Mark (United States) | Mark (United States) |
| rv_man2 | Caller | Radio: caller | male, 40 | 14 | **Elimu (Tanzania)** | Google UK English Male | George (United Kingdom) |
| rv_woman | Caller | Radio: caller | female, 40 | 11 | **Asilia (Kenya)** | Google UK English Female | Zira (United States) |
| rv_woman2 | Caller | Radio: caller | female, 40 | 8 | **Imani (Tanzania)** | Zira (United States) | Hazel (United Kingdom) |
| saff | Saff Achterberg | Pulse 96.4's sponsored racer | female, 23 | 10 | **Molly (New Zealand)** | Google US English | Hazel (United Kingdom) |
| sami | Sami Haddad | Noor's father | male, 67 | 2 | **Roger (United States)** | Mark (United States) | Mark (United States) |
| shopper_f | shopper_f |  | female, 40 | 0 | **Jenny (United States)** (pool) | Google UK English Female | Hazel (United Kingdom) |
| shopper_m | shopper_m |  | male, 40 | 0 | **Chilemba (Kenya)** (pool) | Mark (United States) | Mark (United States) |
| socks | Socks | Big Nell's nephew, the legs | male, 22 | 2 | **Liam (Canada)** (pool) | David (United States) | David (United States) |
| solace | Solace | Pirate DJ, Radio Free Vicehaven | female, 39 | 137 | **Natasha (Australia)** | Google US English | Zira (United States) |
| st_driver | Driver |  | female, 40 | 0 | **Neerja (India)** (pool) | Google US English | Zira (United States) |
| st_guard | Guard |  | male, 45 | 0 | **Ryan (United Kingdom)** (pool) | Mark (United States) | Mark (United States) |
| st_mugger | Mugger |  | male, 25 | 0 | **William (Australia)** (pool) | David (United States) | David (United States) |
| st_owner | Owner |  | male, 50 | 0 | **Abeo (Nigeria)** (pool) | Mark (United States) | Mark (United States) |
| st_racer | Racer |  | male, 22 | 0 | **Liam (Canada)** (pool) | David (United States) | David (United States) |
| st_thief | Car thief |  | male, 25 | 0 | **Brian (United States)** (pool) | Google UK English Male | George (United Kingdom) |
| st_tourist | Tourist |  | female, 35 | 0 | **Asilia (Kenya)** (pool) | Google UK English Female | Hazel (United Kingdom) |
| st_victim | Passer-by |  | female, 30 | 0 | **Rosa (Philippines)** (pool) | Zira (United States) | Zira (United States) |
| studio_guard | Studio Guard | Sunreel gate guard | male, 52 | 12 | **Prabhat (India)** (pool) | Mark (United States) | Mark (United States) |
| tasha | Tasha Pell | Iggy's granddaughter | female, 27 | 22 | **Libby (United Kingdom)** | Google UK English Female | Hazel (United Kingdom) |
| tavish | Tavish Groom | Former Halberd guard | male, 38 | 6 | **Elimu (Tanzania)** (pool) | David (United States) | David (United States) |
| teague | Marvin Teague | Tannery Row market security | male, 66 | 10 | **Christopher (United States)** (pool) | David (United States) | David (United States) |
| teddy | Teddy Castellane | Castellane Racing works driver, Leo's nephew | male, 21 | 42 | **Brian (United States)** | David (United States) | David (United States) |
| teo | Teo Vance | Leader of the Lantern Kings | male, 24 | 251 | **Brian (United States)** | Google UK English Male | George (United Kingdom) |
| toby | Toby Brask | Keeper of the Coral Marina light; built the Firecrest | male, 81 | 223 | **Roger (United States)** | David (United States) | David (United States) |
| tollbooth | Marlon "Tollbooth" Pike | Street racer | male, 35 | 2 | **Luke (South Africa)** (pool) | David (United States) | David (United States) |
| tommy | Tommy Reyes | Mae's little brother (memory) | male, 19 | 7 | **Connor (Ireland)** | Google UK English Male | George (United Kingdom) |
| tower | Vicehaven Tower | Air traffic controller (voice only) | male, 45 | 9 | **Elimu (Tanzania)** (pool) | Mark (United States) | Mark (United States) |
| tuli | Tuli Fa'alogo | On the door at the Velvet Tide | male, 38 | 8 | **James (Philippines)** | David (United States) | David (United States) |
| valet | Valet | Castellane Palace valet | male, 23 | 0 | **Luke (South Africa)** (pool) | Mark (United States) | Mark (United States) |
| veronika | Veronika Stahl | The Crestline Cat | female, 40 | 9 | **Sonia (United Kingdom)** | Google US English | Zira (United States) |
| voss | Harlan Voss | Founder of Voss Meridian | male, 61 | 62 | **Ryan (United Kingdom)** (alt.) | David (United States) | David (United States) |
| walt | Walt Pomeroy | Silver Fox | male, 78 | 61 | **Thomas (United Kingdom)** | David (United States) | David (United States) |
| whitcombe | Mrs. Whitcombe | Pool-party guest with a poodle | female, 68 | 7 | **Michelle (United States)** (pool) | Google UK English Female | Hazel (United Kingdom) |
| wick | Wick Adeyemi | Lantern Kings runner | male, 15 | 48 | **Mitchell (New Zealand)** | Mark (United States) | Mark (United States) |
