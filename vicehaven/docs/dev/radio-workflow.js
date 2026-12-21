export const meta = {
  name: 'vicehaven-radio',
  description: 'Radio hosts with hundreds of funny lines: a builder, a line-by-line review and play-test, and a fixer',
  phases: [
    { title: 'Build', detail: 'RADIO-BUILD: hosts, talk scheduling, 400+ lines, reactions, settings' },
    { title: 'Check', detail: 'RADIO-CHECK: read every line, play long drives' },
    { title: 'Finish', detail: 'RADIO-FIX resolves every finding' },
  ],
}
// Restart the same way as mp-workflow.js: fresh, with args.done and args.notes (see LEAD.md).
const V = '/home/user/gta6/vicehaven'
const D = `${V}/docs/dev`
const notes = (args && args.notes) || {}
const note = (k) => (notes[k] ? `\n\nRESUME NOTE FROM THE LEAD: ${notes[k]}` : '')
const done = new Set((args && args.done) || [])
const run = (key, prompt, opts) => {
  if (done.has(key)) {
    log(`${key}: finished earlier (report in docs/dev/reports/${key}.md)`)
    return Promise.resolve(`(${key} finished in an earlier run; its full report is in ${D}/reports/${key}.md: read it)`)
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
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/RADIO.md in full first (the user's words, the goal and your key's section are binding), then the code they point to, economically (grep and read ranges, not whole large files). Multiplayer (js/mp-*.js, server/) is live: keep it working; do not change it.\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of RADIO.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stoppedAt: key, ...results }
}

phase('Build')
const build = await run('RADIO-BUILD', role('RADIO-BUILD'), { label: 'build', phase: 'Build' })
if (!build) return stopped('RADIO-BUILD', {})

phase('Check')
const check = await run('RADIO-CHECK', role('RADIO-CHECK', ` You are read-only apart from your notes, your report and scratch files. Report only real problems, each with evidence.\n\nRADIO-BUILD's report:\n${build}`), { label: 'check', phase: 'Check', schema: FINDINGS })
if (!check) return stopped('RADIO-CHECK', { build })
log(`RADIO-CHECK: ${typeof check === 'string' ? 'report on disk' : check.findings.length + ' findings'}; starting RADIO-FIX`)

phase('Finish')
const fix = await run('RADIO-FIX', role('RADIO-FIX', ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results.\n\nREVIEW SUMMARY (RADIO-CHECK):\n${typeof check === 'string' ? check : check.summary}\n\nFINDINGS (JSON):\n${typeof check === 'string' ? '(in ' + D + '/reports/RADIO-CHECK.md and RADIO-CHECK.json beside it)' : JSON.stringify(check.findings, null, 1)}`), { label: 'fix', phase: 'Finish' })
if (!fix) return stopped('RADIO-FIX', { build, check })
return { build, check, fix }
