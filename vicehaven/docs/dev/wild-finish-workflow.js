export const meta = {
  name: 'vicehaven-wild-finish',
  description: 'WILD finish (v3.3.0): merge the finished BIKESHOT branch into the merged main tree, then play-test and code-review the whole game side by side, then fix every real finding',
  phases: [
    { title: 'Bikes merge', detail: 'BIKES-MERGE: wild/bikes into the main tree, conflicts with STUNTS resolved, full checks' },
    { title: 'Check', detail: 'WILD-CHECK (play-test) and WILD-REVIEW (code review) of the whole merged game, side by side' },
    { title: 'Finish', detail: 'WILD-FIX: every real finding fixed, downtown CPU profile, full checks' },
  ],
}
// Restart: fresh, with args.done (finished keys) and args.notes ({KEY: "where it is"}).
const MAIN = '/home/user/gta6/vicehaven'
const notes = (args && args.notes) || {}
const note = (k) => (notes[k] ? `\n\nRESUME NOTE FROM THE LEAD: ${notes[k]}` : '')
const done = new Set((args && args.done) || [])
const run = (key, prompt, opts) => {
  if (done.has(key)) {
    log(`${key}: finished earlier`)
    return Promise.resolve(`(${key} finished in an earlier run; its full report is ${MAIN}/docs/dev/reports/${key}.md (and ${key}.json beside it if it had findings): read it)`)
  }
  return agent(prompt, opts)
}
const FINDINGS = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    findings: { type: 'array', items: { type: 'object', properties: {
      severity: { type: 'string', enum: ['high', 'medium', 'low'] },
      title: { type: 'string' }, detail: { type: 'string' }, file: { type: 'string' },
    }, required: ['severity', 'title', 'detail'] } },
  },
  required: ['summary', 'findings'],
}
const RO = ' You are read-only apart from your notes, your report and scratch files: change no game or tool file and make no commits except your notes and report (stage only those files by path). Report only real problems, each with evidence (repro steps, numbers, file:line). Also save your findings as JSON to the report folder as <KEY>.json.'
const part = (k, r) => (typeof r === 'string' ? `${k}: ${r}` : `${k} SUMMARY:\n${r.summary}\n\n${k} FINDINGS (JSON):\n${JSON.stringify(r.findings, null, 1)}`)
const count = (r) => (typeof r === 'string' ? -1 : r.findings.length)
const TRAILER = ' End every commit message with the two lines "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" and "Claude-Session: https://claude.ai/code/session_018CQyHPQfbpH7aASi8vSjmc". Stage only files under vicehaven/ by path.'

const mainRole = (key, extra) => `You are working on VICEHAVEN in the MAIN tree ${MAIN} (git repo /home/user/gta6, branch claude/eloquent-feynman-lfd2mh). Read ${MAIN}/docs/dev/COMMON.md, ${MAIN}/docs/dev/WILD.md and ${MAIN}/docs/dev/BIKESHOT.md in full first (the "${key}" key is yours; the browser lock /home/user/gta6-wild/vb wraps EVERY browser command — other agents may share the machine; performance rules stand: aim for 60 fps on the user's laptop, under 1,000 draw calls everywhere). This is the v3.3.0 "Wild Side update". The six WILD team branches (wild/boats, wild/casino, wild/tune, wild/sky, wild/outbreak, wild/stunts) are ALREADY merged into the main tree by WILD-MERGE (report ${MAIN}/docs/dev/reports/WILD-MERGE.md). The seventh branch, wild/bikes (worktree /home/user/gta6-wild/bikes/vicehaven, made from cbed9c9; the user's request "make it so you can shoot people off motorcycles and thye arent indestructible"; reports there in docs/dev/reports/BIKESHOT-BUILD.md, -CHECK, -REVIEW, -FIX; test tools/bikeshot-test.mjs) is merged by BIKES-MERGE. Each team's reports are in /home/user/gta6-wild/<team>/vicehaven/docs/dev/reports/<TEAM>-BUILD.md, -CHECK, -REVIEW, -FIX. Do not push; the lead pushes. Leave VH.VERSION, ui.js What's new, the one-time notice and README feature bullets to the lead.\n\nYOUR KEY: ${key} (notes: ${MAIN}/docs/dev/notes/${key}.md — keep them up to date as you go so a usage-limit stop loses nothing; continue from them if they exist). Write your full report to ${MAIN}/docs/dev/reports/${key}.md, then return it.${extra || ''}${note(key)}`

phase('Bikes merge')
const bm = await run('BIKES-MERGE', mainRole('BIKES-MERGE', ` Merge wild/bikes into the main tree with git merge --no-ff (the main tree is clean at the start). STUNTS (already merged) also edited js/vehicles/bikes.js, js/vehicles/vehicle.js and possibly combat paths (stunt physics, motorbike flips, wheelies, street score, rampages); resolve every conflict so BOTH behaviours are kept, and look for semantic clashes that git does not flag (e.g. a stunt bail or flip crash vs BIKESHOT's throwRider/unseat/throwJay/fallOff; Outbreak's horde and rampages shooting riders; boats/swim when a rider is thrown into water; tuned bikes vs bike damage numbers; jetpack/wingsuit blasts; mp code paths). Commit the merge and any fix.${TRAILER} Then run: bikeshot-test, stunts-test, smoke, save-test, outbreak-test, tune-test, boats-test, sky-test, casino-test, para-test, mp-test --only 3,5,16,35, validate-story, dry-run --dlc, and a short real-key play check (shoot a traffic rider off; wreck a bike with a pistol; a motorbike flip in the Gravity Yard; Jay shot off a bike by police). Look at your screenshots yourself. Fix whatever the merge broke. Report every conflict, every result, and perf (perf.mjs medium: downtown, drive, onfoot, stuntpark) against WILD-MERGE's numbers.`), { label: 'bikes-merge', phase: 'Bikes merge' })
if (!bm) return { stopped: ['BIKES-MERGE'] }

phase('Check')
const ctx = `\n\nBIKES-MERGE's report:\n${typeof bm === 'string' ? bm.slice(0, 6000) : JSON.stringify(bm).slice(0, 6000)}\n\nWILD-MERGE already noted for you: a story achievement toast earned just before quitting to the title still shows inside Outbreak; at 960x540 the district label overlaps the OUTBREAK banner; downtown is about +1.7 ms slower than v3.2.2 with the same draw calls (cause unknown).`
const [check, review] = await parallel([
  () => run('WILD-CHECK', mainRole('WILD-CHECK', RO + ` Play-test the WHOLE merged game as a player would, with real key presses in the browser: every v3.3.0 feature (boats and swimming, casino and the heist, tuning garage, wingsuit and jetpack and the sky courses, Outbreak horde mode from Title/Arcade, street score, rampages, the Gravity Yard, shooting riders off bikes and bike wrecks) AND how they meet each other and the existing game (story missions, police, saving and loading, New Game, pause, phone, minimap, radio, multiplayer offline paths). Check the HUD at 1280x720 and 960x540. Look at every screenshot yourself.` + ctx), { label: 'wild-check', phase: 'Check', schema: FINDINGS }),
  () => run('WILD-REVIEW', mainRole('WILD-REVIEW', RO + ` Use no browser. Code-review the integration: git diff 8b89f01..HEAD in /home/user/gta6 (focus on the files more than one branch touched, every merge-conflict resolution in WILD-MERGE and BIKES-MERGE, shared state: WORLD_SYSTEMS, mpOff, save keys and New Game resets, achievement ids, key bindings, event listeners added twice, per-frame allocations, update order, Multiplayer modes 0..10 only (the live server cannot be redeployed, so no new message types)). Find real cross-feature bugs, not style.` + ctx), { label: 'wild-review', phase: 'Check', schema: FINDINGS }),
])
if (!check || !review) return { stopped: [!check ? 'WILD-CHECK' : null, !review ? 'WILD-REVIEW' : null].filter(Boolean), bm, check, review }
log(`WILD-CHECK ${count(check) < 0 ? 'on disk' : count(check) + ' findings'}, WILD-REVIEW ${count(review) < 0 ? 'on disk' : count(review) + ' findings'}`)

phase('Finish')
const fix = await run('WILD-FIX', mainRole('WILD-FIX', ` Verify each finding (they can be wrong), fix every real one including the lows, and take a CPU profile at downtown (perf.mjs --profile downtown) to find and fix the +1.7 ms against v3.2.2 if it is real. Re-run the full checks (every team test incl. bikeshot-test, para-test, voice-test, smoke, save-test, mp-test --only 3,5,16,35, validate-story, dry-run --dlc, perf against v3.2.2). Commit your fixes in the main tree.${TRAILER} Report each finding -> fixed / not real / left (why), with the tests and the screenshots you looked at.\n\n${part('WILD-CHECK', check)}\n\n${part('WILD-REVIEW', review)}`), { label: 'wild-fix', phase: 'Finish' })
if (!fix) return { stopped: ['WILD-FIX'], bm, check, review }
return { done: true, bm, check, review, fix }