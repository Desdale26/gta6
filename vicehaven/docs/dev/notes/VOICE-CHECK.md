# VOICE-CHECK notes (reviewer, read-only)

## Step 0 (started)
- Read COMMON.md, VOICES.md, VOICE-BUILD report. No earlier notes.
- Next: read voice-cast.js, dialogue.js voice code, voice-test.mjs; cast sheet vs scripts; text cleaner on 200+ lines; voice-test with own lists.

## Step 1 done: code read (voice-cast.js all, dialogue.js 1-420 + 600-748, radio-hosts _utter 680-745, activities taxi 555-575)
- Node harness (no browser) in scratchpad/VOICE-CHECK: env.mjs loads data+voice-cast+dialogue in vm; cast.mjs runs d._recast with any list. lines.mjs → lines.json (11,688 real lines through _prosody/_sayable).
- Candidate findings so far (verify each):
  1. Radio hosts/voices share voices with main cast (augie=dj_rex Guy, dex=rv_fast Eric, ansel=dj_vern Christopher...) and hosts talk between mission lines in a car (radio-hosts _free: only needs !dialogue.active) → same voice heard in the same drive.
  2. Old women cast to young voices by HAND: lourdes 57 → Rosa(young), ines 70 → Rosa; Iggy 76/Duke 75/Clem 70 → adult voices though mature ones exist.
  3. Taxi 'First flight' says "I'm a grandad" but FARES gender 'either' → woman's voice half the time.
  4. Text: CI (confidential informant) → "Ci"; car models MBT/RR/AH lowercased (radio {car}); "...  ..." pause collapsed.
  5. DISPATCH shares Jenny with blackwood/dot/june (check jobs with heat).
- Next: run own lists (short Edge, shuffles, foreign, mac Chrome, Win11 offline natural, late/two-batch arrival, disappear).

## Step 2 done: own lists in Node (scratch t3-t11.mjs, same game code)
- 20 shuffled Edge orders: 0 diffs. +10 extra voices (non-English Edge multilingual, Win11 local natural, Hazel, desktop James AU): 0 diffs.
- US-only Edge (13): dj_rex=augie=Guy etc. GB-only: fine.
- Mac Chrome list: Albert (a macOS novelty voice) cast to 9 incl. iggy; Fred/Junior/Kathy/Ralph (1980s MacinTalk) 35 speakers; kids → Junior. Samantha only 4.
- Radio overlap confirmed (t6): Guy=dj_rex+augie(625); Eric=rv_fast+dex(323); Christopher=dj_vern+ansel+chet; Aria=rv_adw+calder; Ryan=rv_ad+prof_quill+pruitt; Steffan=dj_benji+rourke; Libby=dj_shaz+fenella+tasha. radio-hosts _free (:313) only needs in-vehicle + !dialogue.active, so hosts talk between mission lines.
- Dispatch (Jenny) and a speaker with Jenny in heat jobs: m09_the_gate (dot), d09_minor_fault (june), d26_blue_lights (june; heat 2 then June rides along talking).
- Age (t7/t8): lourdes 57 & ines 70 → Rosa ('young' in the builder's own table), HAND first choice; ines had Sonia free. clem 70 → Luke (Christopher/Guy/Thomas free), lorna 66 → Natasha (Michelle/Sonia free), otis 62 → Ryan (Christopher/Guy/Roger free), gus 61 → William (Guy/Thomas free), whitcombe 68/marguerite 66 → adult (Michelle/Sonia free). VOICE-CAST.md claims old chars get mature voices.
- Taxi 'First flight' "I'm a grandad" but FARES 'either'.
- Text cleaner over 11,688 lines: clean. Small: CI→"Ci"; radio {car} models "Bastion MBT/Kestrel RR/Warden AH" → Mbt/Rr/Ah; "smelling...  ...fudge" collapsed.
- Next: browser run (late.mjs: empty→desktop→Edge, twice, mid-line loss) + voice-test.mjs once, when no other browser (CAR-CHECK busy).

## Step 3 done: late/twice/mid-line in Node (t12.mjs, dialogue.js's own _loadVoices/_speak, mocked synth)
- empty at boot → desktop batch (Jay=Mark) → Edge batch (Jay=Andrew, Mae=Ava), 1 emit each; same list again: no recast (same plan). OK.
- natural voices vanish mid-line: 2nd piece still sent with the old voice object; line ends once (onEnd once); next line Zira. No hang. Not a finding.
- 15 of 30 speakers aged 60+ on adult/young voices.
- Radio: 40 radio lines >200 chars after cleaning (max 292), not chunked (radio-hosts _utter).
- Browser still busy (CAR-CHECK perf, then mp-test from another agent). Next: run voice-test.mjs once when free, then write report.

## Step 4 done: browser runs (alone): voice-test.mjs 85/85 (10:23); scratch late.mjs: Settings line updates, Jay Mark→Andrew, twice = no recast, mid-line loss finishes, no page errors.
- Report written to docs/dev/reports/VOICE-CHECK.md (7 findings). DONE.
