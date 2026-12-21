export const meta = {
  name: 'vicehaven-cars',
  description: 'Fix every VICEHAVEN vehicle model: audit with shots and geometry checks, two fixers side by side, then an adversarial check and a fixer',
  phases: [
    { title: 'Audit', detail: 'CAR-AUDIT: carshots and carcheck tools, every model shot and checked, defect catalogue and a split' },
    { title: 'Build', detail: 'CAR-FIX-A and CAR-FIX-B side by side' },
    { title: 'Check', detail: 'CAR-CHECK: every model reshot and rechecked' },
    { title: 'Finish', detail: 'CAR-FIX resolves every finding' },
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
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/CARS.md in full first (the user's words, the goal, the measuring rules and your key's section are binding), then the code and reports they point to, economically (grep and read ranges, not whole large files). Multiplayer (js/mp-*.js, server/) is live: do not change it, but keep it working.\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of CARS.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stoppedAt: key, ...results }
}

phase('Audit')
const audit = await run('CAR-AUDIT', role('CAR-AUDIT'), { label: 'audit', phase: 'Audit' })
if (!audit) return stopped('CAR-AUDIT', {})

phase('Build')
const ctx = `\n\nCAR-AUDIT's report (also at ${D}/reports/CAR-AUDIT.md):\n${audit}`
const [fixA, fixB] = await parallel([
  () => run('CAR-FIX-A', role('CAR-FIX-A', ctx), { label: 'fix:carsA', phase: 'Build' }),
  () => run('CAR-FIX-B', role('CAR-FIX-B', ctx), { label: 'fix:carsB', phase: 'Build' }),
])
if (!fixA || !fixB) return stopped(!fixA ? 'CAR-FIX-A' : 'CAR-FIX-B', { audit, fixA, fixB })

phase('Check')
const check = await run('CAR-CHECK', role('CAR-CHECK', ' You are read-only apart from your notes, your report, docs/dev/perf/ and scratch files. Report only real problems, each with evidence.'), { label: 'check', phase: 'Check', schema: FINDINGS })
if (!check) return stopped('CAR-CHECK', { audit, fixA, fixB })
log(`CAR-CHECK: ${typeof check === 'string' ? 'report on disk' : check.findings.length + ' findings'}; starting CAR-FIX`)

phase('Finish')
const fix = await run('CAR-FIX', role('CAR-FIX', ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results, the final perf table and the before/after contact sheets you looked at.\n\nREVIEW SUMMARY (CAR-CHECK):\n${typeof check === 'string' ? check : check.summary}\n\nFINDINGS (JSON):\n${typeof check === 'string' ? '(in ' + D + '/reports/CAR-CHECK.md and CAR-CHECK.json beside it)' : JSON.stringify(check.findings, null, 1)}`), { label: 'fix:final', phase: 'Finish' })
if (!fix) return stopped('CAR-FIX', { audit, fixA, fixB, check })
return { audit, fixA, fixB, check, fix }
