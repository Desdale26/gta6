export const meta = {
  name: 'vicehaven-wild',
  description: 'WILD (v3.3.0): six features (boats, casino+heist, tuning, wingsuit+jetpack, Outbreak horde mode, stunts) each built, play-tested, reviewed and fixed in its own worktree, three at a time; then merged, play-tested together and fixed',
  phases: [
    { title: 'Teams', detail: 'per team: T-BUILD, then T-CHECK and T-REVIEW side by side, then T-FIX (three teams at a time, each in /home/user/gta6-wild/<team>)' },
    { title: 'Merge', detail: 'WILD-MERGE: the six branches into the main tree, full checks' },
    { title: 'Check', detail: 'WILD-CHECK: the merged game played as a whole' },
    { title: 'Finish', detail: 'WILD-FIX: every real finding fixed, full checks' },
  ],
}
// Restart: fresh, with args.done (finished keys) and args.notes ({KEY: "where it is"}). Brief: docs/dev/WILD.md.
const MAIN = '/home/user/gta6/vicehaven'
const WT = (t) => `/home/user/gta6-wild/${t.toLowerCase()}/vicehaven`
const notes = (args && args.notes) || {}
const note = (k) => (notes[k] ? `\n\nRESUME NOTE FROM THE LEAD: ${notes[k]}` : '')
const done = new Set((args && args.done) || [])
const TEAMS = (args && args.teams) || ['BOATS', 'CASINO', 'TUNE', 'SKY', 'OUTBREAK', 'STUNTS']
const SLOTS = (args && args.slots) || 3
const where = (key) => (key.startsWith('WILD-') ? MAIN : WT(key.split('-')[0]))
const run = (key, prompt, opts) => {
  if (done.has(key)) {
    log(`${key}: finished earlier`)
    return Promise.resolve(`(${key} finished in an earlier run; its full report is ${where(key)}/docs/dev/reports/${key}.md (and ${key}.json beside it if it had findings): read it)`)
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
const RO = ' You are read-only apart from your notes, your report and scratch files: change no game or tool file and make no commits except your notes and report. Report only real problems, each with evidence. Also save your findings as JSON to your report folder as <KEY>.json.'
const teamRole = (team, key, extra) => {
  const d = `${WT(team)}/docs/dev`
  return `You are working on VICEHAVEN in YOUR OWN git worktree ${WT(team)} (branch wild/${team.toLowerCase()}, made from 8b89f01 = v3.2.2). Read ${d}/COMMON.md and ${d}/WILD.md in full first: the user's words, "Rules for every team" (your worktree only, the browser lock /home/user/gta6-wild/vb around EVERY browser command, performance, wiring, Multiplayer, land) and the "${team}" feature section are binding, and so is the "${key}" key. Do not edit WILD.md. Read the code you build on economically (grep and read ranges, not whole large files); README.md (in your worktree) lists every existing feature.\n\nYOUR KEY: ${key} (notes: ${d}/notes/${key}.md — if it exists, continue from it and from your branch's commits). When you finish, write your full report to ${d}/reports/${key}.md, commit your notes and report in the worktree, then return the report.${extra || ''}${note(key)}`
}
const part = (k, r) => (typeof r === 'string' ? `${k}: ${r}` : `${k} SUMMARY:\n${r.summary}\n\n${k} FINDINGS (JSON):\n${JSON.stringify(r.findings, null, 1)}`)
const count = (r) => (typeof r === 'string' ? -1 : r.findings.length)

// At most SLOTS teams at once (the browser is shared).
let active = 0
const queue = []
const withSlot = async (fn) => {
  if (active >= SLOTS) await new Promise((r) => queue.push(r))
  else active++
  try { return await fn() } finally { const n = queue.shift(); if (n) n(); else active-- }
}

const team = async (t) => {
  const ph = 'Teams'
  const build = await run(`${t}-BUILD`, teamRole(t, `${t}-BUILD`, ' List every file and hunk you changed in your report (the reviewer reviews exactly those), your perf numbers before and after, and your suggested What\'s new text. Commit your work in the worktree as you go.'), { label: `${t.toLowerCase()}:build`, phase: ph })
  if (!build) return { team: t, stoppedAt: `${t}-BUILD` }
  const ctx = `\n\n${t}-BUILD's report (also at ${WT(t)}/docs/dev/reports/${t}-BUILD.md):\n${build}`
  const [check, review] = await parallel([
    () => run(`${t}-CHECK`, teamRole(t, `${t}-CHECK`, RO + ctx), { label: `${t.toLowerCase()}:check`, phase: ph, schema: FINDINGS }),
    () => run(`${t}-REVIEW`, teamRole(t, `${t}-REVIEW`, RO + ' Use no browser.' + ctx), { label: `${t.toLowerCase()}:review`, phase: ph, schema: FINDINGS }),
  ])
  if (!check || !review) return { team: t, stoppedAt: !check ? `${t}-CHECK` : `${t}-REVIEW`, build }
  log(`${t}: CHECK ${count(check) < 0 ? 'on disk' : count(check) + ' findings'}, REVIEW ${count(review) < 0 ? 'on disk' : count(review) + ' findings'}`)
  const fix = await run(`${t}-FIX`, teamRole(t, `${t}-FIX`, ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results, perf numbers and the screenshots you looked at. Commit in the worktree.\n\n${part(`${t}-CHECK`, check)}\n\n${part(`${t}-REVIEW`, review)}`), { label: `${t.toLowerCase()}:fix`, phase: ph })
  if (!fix) return { team: t, stoppedAt: `${t}-FIX`, build, check, review }
  return { team: t, build, fix }
}

phase('Teams')
const teams = await parallel(TEAMS.map((t) => () => withSlot(() => team(t))))
const stoppedTeams = teams.filter((r) => !r || r.stoppedAt)
if (stoppedTeams.length) {
  log(`Stopped: ${stoppedTeams.map((r) => (r ? r.stoppedAt : '?')).join(', ')} — restart with args.done and args.notes`)
  return { stopped: stoppedTeams.map((r) => (r ? r.stoppedAt : '?')), teams }
}

const mainRole = (key, extra) => `You are working on VICEHAVEN in the MAIN tree ${MAIN} (branch claude/eloquent-feynman-lfd2mh). Read ${MAIN}/docs/dev/COMMON.md and ${MAIN}/docs/dev/WILD.md in full first (the "${key}" key is yours; the browser lock /home/user/gta6-wild/vb still wraps EVERY browser command; performance rules stand). The six team branches are wild/boats, wild/casino, wild/tune, wild/sky, wild/outbreak, wild/stunts (worktrees under /home/user/gta6-wild/<team>/vicehaven, each with its reports in docs/dev/reports/<TEAM>-BUILD.md, -CHECK, -REVIEW, -FIX). Do not push; the lead pushes. Leave VH.VERSION, ui.js What's new, the one-time notice and README feature bullets to the lead.\n\nYOUR KEY: ${key} (notes: ${MAIN}/docs/dev/notes/${key}.md — continue from them if they exist). Write your full report to ${MAIN}/docs/dev/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const teamSummary = teams.map((r) => `${r.team}-FIX report:\n${typeof r.fix === 'string' ? r.fix.slice(0, 2500) : JSON.stringify(r.fix).slice(0, 2500)}`).join('\n\n')

phase('Merge')
const merge = await run('WILD-MERGE', mainRole('WILD-MERGE', ` Commit each merge in the main tree (merge commits are fine; end each commit message with the two lines "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" and "Claude-Session: https://claude.ai/code/session_018CQyHPQfbpH7aASi8vSjmc"). Report what conflicted and how you resolved it, every test result, and perf against v3.2.2.\n\nThe teams' final reports (shortened):\n${teamSummary}`), { label: 'merge', phase: 'Merge' })
if (!merge) return { stopped: ['WILD-MERGE'], teams }

phase('Check')
const check = await run('WILD-CHECK', mainRole('WILD-CHECK', RO + `\n\nWILD-MERGE's report:\n${merge}`), { label: 'wild-check', phase: 'Check', schema: FINDINGS })
if (!check) return { stopped: ['WILD-CHECK'], merge }
log(`WILD-CHECK: ${count(check) < 0 ? 'on disk' : count(check) + ' findings'}`)
if (count(check) === 0) return { merge, check, fix: null }

phase('Finish')
const fix = await run('WILD-FIX', mainRole('WILD-FIX', ` Verify each finding (they can be wrong), fix every real one including the lows, re-run the full checks (every team test, para-test, voice-test, smoke, save-test, mp-test --only 3,5,16,35, validate-story, dry-run --dlc, perf against v3.2.2). Commit your fixes in the main tree with the same two trailer lines. Report each finding → fixed / not real / left (why).\n\n${part('WILD-CHECK', check)}`), { label: 'wild-fix', phase: 'Finish' })
if (!fix) return { stopped: ['WILD-FIX'], merge, check }
return { merge, check, fix }
