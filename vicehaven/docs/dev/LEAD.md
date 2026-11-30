# Lead's notes (for resuming after a usage limit or a wiped machine)

- The user plays with his Year 8 son. Always tell him in plain words what is happening; give times in **Sydney time**; give honest ratings; send the finished HTML (`node vicehaven/tools/bundle.mjs`, run `TARGET=dist nice -n -10 node vicehaven/tools/smoke.mjs` on an idle machine, then send `vicehaven/dist/vicehaven.html`).
- Commit and push only on `claude/eloquent-feynman-lfd2mh`, staging only `vicehaven`, after `node --check` on changed files; commit trailers as the session asks; no model names in commits or code. No PR unless asked.
- The machine's temporary folders (scratchpad, workflow journals) were wiped once (Nov 24–29). Everything that must survive lives here: the briefs (COMMON.md + one per job), `finish-workflow.js`, and the agents' notes in `notes/`.
- **Running work** (from Nov 30; first run id wf_419e98d4-580): `Workflow({ scriptPath: '/home/user/gta6/vicehaven/docs/dev/finish-workflow.js' })`. If it stops (a 5-hour limit), resume with `resumeFromRunId` and the same args; if the journal is gone (machine wiped), run it fresh with `args.notes = { <KEY>: 'WHERE YOU ARE: ...' }` for unfinished agents, written from `notes/<KEY>.md` (finished agents can be skipped by editing the script). A weekly limit: don't retry; tell the user when it resets.
- **Resumed Nov 30 01:56 UTC** (after a 5-hour limit) with `resumeFromRunId: 'wf_419e98d4-580'` and `args.notes` exactly as in `docs/dev/resume-args.json`; resumed again 07:10 UTC (another 5-hour limit) with TOWN-A and CARS notes updated and FT-FIX's note unchanged, so the cached ft:review, bikes and ft:fix are reused. A later resume must pass the same args.
- Workflows run at most 2 agents at once on this 4-CPU machine; that is deliberate (memory and the weekly allowance).

## Done before Nov 30
DLC "Chasing the Firecrest" (45 jobs, QA and fixes done); the twelve 3.0 districts and Isla Paloma; the six 4.0 districts' layout and the Haverly/Redwater landmarks; the collision audit; the funfair (rides, stalls, the 8-cabinet arcade, the Prize Shack); the Sunloop Shuttle fast travel (built, not yet reviewed); the scaffold doorway fix (d41d7ab). Builds sent: d41d7ab (all 73 smoke checks).

## Still to do after finish-workflow.js
Version 3.0.0 (What's new, README, news tip), the 7 deferred plane-steal review findings (lost with the wipe; VEH-REVIEW re-checks stealing, incl. the helicopter), a final bundle and smoke on an idle machine, then send with an honest rating. Optional: more DLC dialogue (the DLC is ~71k words against ~90k aimed for) if the user wants it.
