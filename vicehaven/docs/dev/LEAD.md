# Lead's notes (for resuming after a usage limit or a wiped machine)

- The user plays with his Year 8 son. Always tell him in plain words what is happening; give times in **Sydney time**; give honest ratings; send the finished HTML (`node vicehaven/tools/bundle.mjs`, run `TARGET=dist nice -n -10 node vicehaven/tools/smoke.mjs` on an idle machine, then send `vicehaven/dist/vicehaven.html`).
- Commit and push only on `claude/eloquent-feynman-lfd2mh`, staging only `vicehaven`, after `node --check` on changed files; commit trailers as the session asks; no model names in commits or code. No PR unless asked.
- The machine's temporary folders (scratchpad, workflow journals) were wiped once (Nov 24–29). Everything that must survive lives here: the briefs (COMMON.md + one per job), `finish-workflow.js`, and the agents' notes in `notes/`.
- **Running work:** `Workflow({ scriptPath: '/home/user/gta6/vicehaven/docs/dev/finish-workflow.js', args: <docs/dev/resume-args.json> })`, launched FRESH each time (no resumeFromRunId: the journal cache proved unreliable after limits and re-ran finished agents). `args.done` lists finished agents: they are skipped and later agents read their report in `docs/dev/reports/<KEY>.md` (every agent now writes its own report there; if one is missing, copy the return value from the workflow journal). `args.notes[KEY]` is a 'WHERE YOU ARE' note for an agent that was cut off, written from `notes/<KEY>.md`. After a stop (a 5-hour limit): commit the WIP, add the finished keys to `done`, rewrite the notes for the cut-off agents, save resume-args.json, launch again. A weekly limit: don't retry; tell the user when it resets.
- History: the first run wf_419e98d4-580 (Nov 29-30) was resumed at 01:56 and 07:10 UTC after 5-hour limits; from 12:15 UTC Nov 30, fresh runs with `done` (first: wf_05c8ea57-e95).
- Workflows run at most 2 agents at once on this 4-CPU machine; that is deliberate (memory and the weekly allowance).

## Done before Nov 30
DLC "Chasing the Firecrest" (45 jobs, QA and fixes done); the twelve 3.0 districts and Isla Paloma; the six 4.0 districts' layout and the Haverly/Redwater landmarks; the collision audit; the funfair (rides, stalls, the 8-cabinet arcade, the Prize Shack); the Sunloop Shuttle fast travel (built, not yet reviewed); the scaffold doorway fix (d41d7ab). Builds sent: d41d7ab (all 73 smoke checks).

## Still to do after finish-workflow.js
Version 3.0.0 (What's new, README, news tip), the 7 deferred plane-steal review findings (lost with the wipe; VEH-REVIEW re-checks stealing, incl. the helicopter), a final bundle and smoke on an idle machine, then send with an honest rating. Optional: more DLC dialogue (the DLC is ~71k words against ~90k aimed for) if the user wants it.
