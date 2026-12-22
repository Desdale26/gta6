# RADIO-BUILD notes

## Status
- Step 0 (Dec 22): read COMMON.md + RADIO.md; surveyed code (map below). Design decided (below).
- Step 1 DONE: engine. audio-drive.js Radio: host/_talk/_hold fields, setTalkDuck, release, bleep, _tell, _testEnd,
  _askHost (called in _advance at a song wrap), HOLD_MAX 60 watchdog in _tick. js/radio-hosts.js (VH.RadioHosts world
  system, main.js WORLD_SYSTEMS + _djLink guard at main.js:342). js/data/radio-core.js (hosts, voices, SWEARS, add()).
  hud.js radioTalk() (after nowPlaying) + css/hud.css tail block .hud-radio-talk (left of the speedo).
  settings.js: audio.radioHosts/radioLanguage defaults, radioSkip binding KeyN + ACTION_INFO. ui.js audio items.
  story.js: dj_rex, dj_shaz, dj_vern after radio_dj. index.html: 6 script tags after audio-drive.js.
- Step 2 DONE: radio-sunset.js written (Rex + Del, ~200 bits). Headless t1 (scratch common.mjs fake speech): links,
  hold segment (call-in + ident) and release all work on 3 stations; caption screenshot OK (radio-caption_1280.png).
- Step 3 DONE: radio-pulse.js (Benji+Shaz), radio-harbor.js (Vern+Sable), radio-ads.js (64 ads). tools/radio-test.mjs
  (counts table, ROT13 banned list, swear-stem detector vs SWEARS, dups, placeholders, refs, 4.5-25/55 s lengths):
  551 bits, passes; verified it fails on injected bad lines. Bikes are kind 'bike' (cls null) in _context.
  fillIn(): placeholder at a sentence start is capitalised; song-title brackets carried as \ue000/\ue001 (spoken as
  commas, shown as brackets) so "(Night Drive)" is not a stage direction.
- Step 4 DONE: headless t2/t4 (scratch): picks react to rain (weather 20%), wanted 3 (traffic 72%), vehicle (Aurel lines
  in a Vireo); story bits 0 before m08 / many after; online roasts name players, no story online; wanted song end ->
  traffic line; mid-song flash at wanted 3 (shot radio-flash_1280.png); phone dialogue mid-bit: host stops, dialogue keeps
  its voice; song end during a call: silent; tune away / exit car / N: stop (N releases a held segment); Off: 0 talks;
  On 83% links + segment every 3-5 songs, Less 32% + every 6-9 (400 song ends each); Clean: bleep between parts, caption
  d******* (shot radio-clean_1280.png); dispatch cuts in: host repeats the line once after. Fixed: _pickKind no longer
  repeats a kind's heard bits while other kinds have fresh ones (first repeat after the whole context pool, 56 links);
  traffic/2nd ad/back-ident only unheard.
- Step 5 DONE: read-back of all bits (radio-test --list). Cut a story spoiler (ad: Pelican is Voss's: revealed in
  m28), replaced Vern's repeated town-hall-clock joke, name placeholders keep their case (WORDY keys only get a
  capital). Swearing was too timid (12 swears): added swears to ~25 lines for timing + a "later hours" batch per file
  (35 bits, cruder). Now 586 bits, ~62 swear words, 33 adult-tagged. radio-test passes.
- Step 6 DONE: node --check all touched files; smoke 73/73 (all checks passed, 803 draw calls); save-test all passed;
  validate-story 0 problems (1 old warning, m29 book_van); dry-run --dlc 51/51. Final t1 rerun: talk on all 3 stations.
  Removed a closure from update() (_new()). Report written: docs/dev/reports/RADIO-BUILD.md. BUILD FINISHED.

## Map (file:line, before my edits)
- audio-drive.js: GAP 1661 (1.2 s silence between songs), STATIONS 1772, class Radio 1786, setDucked 1877,
  _build 1883 (g.duck), _tick 1970, _advance 2118 (song wrap → notify), _notify 2135, end of file 2734 (exports).
- main.js:338-343 radio built + onSongChange → hud.nowPlaying + _djLink (main.js:1210, old story DJ lines from
  story-extras.js:825 A.radio, 55% chance per song). WORLD_SYSTEMS main.js:27; systems built ~300 (before radio).
- dialogue.js: _voiceFor 99, _prosody 132, _speak 178 (cancels all speech first!), radio() 459 (police dispatch:
  speaks DISPATCH when !active), _setMode 295 → radio.setDucked(0.65).
- story-extras.js:39-41 dj_del, dj_benji, dj_sable characters (voices); story.js:62 radio_dj (Benji in m-act1).
- hud.js:534 nowPlaying (vehicleName card: .vn-make/.vn-model, css/hud.css:1250).
- settings.js defaults() audio block; ui.js SETTINGS_SCHEMA audio ~87; accessibility.strongLanguage (off → Clean).
- Game state: environment.hours, weather.state (clear/cloudy/overcast/rain/storm), police.level, game._district
  (.id/.name), game._road, player.vehicle (.spec.make, .name, .cls, .kind), mp.active + mp.puppets.players (names
  server-filtered: server/filter.mjs cleanName), missions.completed/flags.
- Events: police:level {level,was}, police:evaded, player:arrested, player:died, vehicle:impact {v,speed},
  vehicle:explode, ped:hitByCar {v}, agent:died {source:'player'}, stunt:jump, holdup:end {robbed,amount},
  carnival:end, mission:pass {m}, respray:done.

## Decisions
- Hosts: Sunset Drive = Rex Valentine (dj_rex, day 06-20, smug oblivious smooth-talker) + Del Starr (dj_del, night
  20-06). Pulse = Benji Blue (dj_benji) + Shaz Pike (dj_shaz, producer, roasts him). Harbor Heat = Vern Dredger
  (dj_vern, gravel-voiced conspiracy late show "The Dredge") + Sable (dj_sable, existing deadpan host, straight man;
  lore says he is Harbor Heat's late-night DJ, so both are on, Vern leads). Callers/ad voices: rv_* registered by
  radio-hosts.js via dialogue.addCast.
- Old A.radio story DJ lines (story-extras.js) are folded into the new system as bits (story/link kinds);
  main.js _djLink is skipped when VH.game.radioHosts exists.
- Scheduling (audio-drive.js Radio): at a song wrap Radio asks radio.host.songEnd(); 'hold' = the next song waits
  (ad break / call-in between songs, released by radio.release(), watchdog 60 s); short links talk over the next
  song's intro with radio.setTalkDuck(1) (separate from dialogue's duck). radio.bleep(dur) = 1 kHz on musicBus.
  Mid-song "flash" for big moments (wanted up, big crash, evaded, rampage) at most every 150 s (On only).
- Speech: radio-hosts.js builds its own utterances with dialogue._voiceFor/_prosody (never cancels other speech;
  waits for silence; if dialogue/dispatch takes the voice the bit ends). Volume = master x min(1, music x 1.4).
  Clean (audio.radioLanguage or accessibility.strongLanguage off): lines split at swears, bleep between parts,
  caption f*** masks; bits tagged adult skipped.
- Settings: audio.radioHosts on/less/off, audio.radioLanguage uncut/clean; binding radioSkip (KeyN) skips a link.
- Heard set: session Set + localStorage 'vicehaven.radio.heard.v1' (last 300 ids, try/catch).

## Next
- Write engine (audio-drive.js hooks, js/radio-hosts.js, js/data/radio-core.js), settings/ui/hud/main/index edits,
  then lines in batches, tools/radio-test.mjs, headless tests.
