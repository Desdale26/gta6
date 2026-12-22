export const meta = {
  name: 'vicehaven-parachute-2',
  description: 'Second parachute check before release: a play-test re-check and a code review side by side, then a fixer',
  phases: [
    { title: 'Check', detail: 'PARA-RECHECK (play-test of the fixes) and PARA-REVIEW (code review of 460dd6c) side by side' },
    { title: 'Finish', detail: 'PARA-FIX2 resolves every real finding and runs the full checks' },
  ],
}
// Restart the same way as para-workflow.js: fresh, with args.done and args.notes.
const V = '/home/user/gta6/vicehaven'
const D = `${V}/docs/dev`
const notes = (args && args.notes) || {}
const note = (k) => (notes[k] ? `\n\nRESUME NOTE FROM THE LEAD: ${notes[k]}` : '')
const done = new Set((args && args.done) || [])
const run = (key, prompt, opts) => {
  if (done.has(key)) {
    log(`${key}: finished earlier (report in docs/dev/reports/${key}.md)`)
    return Promise.resolve(`(${key} finished in an earlier run; its full report is in ${D}/reports/${key}.md and ${key}.json beside it: read them)`)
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
const role = (key, extra) =>
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/PARA.md in full first (the user's words, the goal and your key's section are binding), then PARA-CHECK's and PARA-FIX's reports in ${D}/reports/, then the code they point to, economically (grep and read ranges, not whole large files). Multiplayer (js/mp-*.js, server/) is live: keep it working; only the parachute parts of mp-session.js and mp-puppets.js are the parachute's.\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of PARA.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stoppedAt: key, ...results }
}
const RO = ' You are read-only apart from your notes, your report and scratch files: change no game or tool file. Report only real problems, each with evidence.'

phase('Check')
const [recheck, review] = await parallel([
  () => run('PARA-RECHECK', role('PARA-RECHECK', RO), { label: 'recheck', phase: 'Check', schema: FINDINGS }),
  () => run('PARA-REVIEW', role('PARA-REVIEW', RO), { label: 'review', phase: 'Check', schema: FINDINGS }),
])
if (!recheck || !review) return stopped(!recheck ? 'PARA-RECHECK' : 'PARA-REVIEW', { recheck, review })
const part = (k, r) => typeof r === 'string'
  ? `${k}: ${r}`
  : `${k} SUMMARY:\n${r.summary}\n\n${k} FINDINGS (JSON):\n${JSON.stringify(r.findings, null, 1)}`
const count = (r) => (typeof r === 'string' ? -1 : r.findings.length)
log(`PARA-RECHECK: ${count(recheck) < 0 ? 'report on disk' : count(recheck) + ' findings'}; PARA-REVIEW: ${count(review) < 0 ? 'report on disk' : count(review) + ' findings'}`)
if (count(recheck) === 0 && count(review) === 0) {
  log('No findings from either: no PARA-FIX2 needed')
  return { recheck, review, fix: null }
}

phase('Finish')
const fix = await run('PARA-FIX2', role('PARA-FIX2', ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results.\n\n${part('PARA-RECHECK', recheck)}\n\n${part('PARA-REVIEW', review)}`), { label: 'fix', phase: 'Finish' })
if (!fix) return stopped('PARA-FIX2', { recheck, review })
return { recheck, review, fix }