export const meta = {
  name: 'vicehaven-jump2',
  description: 'Jump 2: quick door, slow motion as he falls, ejection seat in the jet; build, then a play-test and a code review side by side, then a fixer',
  phases: [
    { title: 'Build', detail: 'JUMP2-BUILD: quick door, slow motion as he falls, the Talon ejection seat, tests' },
    { title: 'Check', detail: 'JUMP2-CHECK (play-test, films from every aircraft) and JUMP2-REVIEW (code review) side by side' },
    { title: 'Finish', detail: 'JUMP2-FIX resolves every real finding and runs the full checks' },
  ],
}
// Restart the same way as para2-workflow.js: fresh, with args.done and args.notes (and args.base, the commit JUMP2-BUILD started from).
const V = '/home/user/gta6/vicehaven'
const D = `${V}/docs/dev`
const notes = (args && args.notes) || {}
const note = (k) => (notes[k] ? `\n\nRESUME NOTE FROM THE LEAD: ${notes[k]}` : '')
const done = new Set((args && args.done) || [])
const base = (args && args.base) || 'HEAD'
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
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/PARA.md in full first (the user's words, point 13 "Jump 2" (and point 12 before it), the rest of the cinematics brief it builds on, your key's section and "Running alongside" are binding), then the parachute reports in ${D}/reports/ (PARA-CINE, PARA-FIX2, DOOR-BUILD, DOOR-CHECK, DOOR-FIX at least) and the code they point to, economically (grep and read ranges, not whole large files). Multiplayer (js/mp-*.js, server/) is live: keep it working. The base commit for this work is ${base}.\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of PARA.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stoppedAt: key, ...results }
}
const RO = ' You are read-only apart from your notes, your report and scratch files: change no game or tool file. Report only real problems, each with evidence.'

phase('Build')
const build = await run('JUMP2-BUILD', role('JUMP2-BUILD', ' List every file and hunk you changed in your report (the reviewer reviews exactly those).'), { label: 'build', phase: 'Build' })
if (!build) return stopped('JUMP2-BUILD', {})

phase('Check')
const ctx = `\n\nJUMP2-BUILD's report (also at ${D}/reports/JUMP2-BUILD.md):\n${build}`
const [check, review] = await parallel([
  () => run('JUMP2-CHECK', role('JUMP2-CHECK', RO + ctx), { label: 'check', phase: 'Check', schema: FINDINGS }),
  () => run('JUMP2-REVIEW', role('JUMP2-REVIEW', RO + ctx), { label: 'review', phase: 'Check', schema: FINDINGS }),
])
if (!check || !review) return stopped(!check ? 'JUMP2-CHECK' : 'JUMP2-REVIEW', { build, check, review })
const part = (k, r) => typeof r === 'string'
  ? `${k}: ${r}`
  : `${k} SUMMARY:\n${r.summary}\n\n${k} FINDINGS (JSON):\n${JSON.stringify(r.findings, null, 1)}`
const count = (r) => (typeof r === 'string' ? -1 : r.findings.length)
log(`JUMP2-CHECK: ${count(check) < 0 ? 'report on disk' : count(check) + ' findings'}; JUMP2-REVIEW: ${count(review) < 0 ? 'report on disk' : count(review) + ' findings'}`)
if (count(check) === 0 && count(review) === 0) {
  log('No findings from either: no JUMP2-FIX needed')
  return { build, check, review, fix: null }
}

phase('Finish')
const fix = await run('JUMP2-FIX', role('JUMP2-FIX', ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results and the films you looked at.\n\n${part('JUMP2-CHECK', check)}\n\n${part('JUMP2-REVIEW', review)}`), { label: 'fix', phase: 'Finish' })
if (!fix) return stopped('JUMP2-FIX', { build, check, review })
return { build, check, review, fix }
