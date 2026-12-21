export const meta = {
  name: 'vicehaven-textures',
  description: 'Sharper VICEHAVEN textures at the same frame rate: audit and baseline, ground and objects side by side, then an adversarial check and a fixer',
  phases: [
    { title: 'Audit', detail: 'TEX-AUDIT: baseline perf, texture memory, fixed screenshot views, ranked upgrade list' },
    { title: 'Build', detail: 'TEX-GROUND and TEX-OBJECTS side by side' },
    { title: 'Check', detail: 'TEX-CHECK: before/after shots and perf against the baseline' },
    { title: 'Finish', detail: 'TEX-FIX resolves every finding' },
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
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/TEX.md in full first (the user's words, the goal, the measuring rules and your key's section are binding), then the code and reports they point to, economically (grep and read ranges, not whole large files). Multiplayer (js/mp-*.js, server/) is live: do not change it, but keep it working.\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of TEX.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stoppedAt: key, ...results }
}

phase('Audit')
const audit = await run('TEX-AUDIT', role('TEX-AUDIT'), { label: 'audit', phase: 'Audit' })
if (!audit) return stopped('TEX-AUDIT', {})

phase('Build')
const ctx = `\n\nTEX-AUDIT's report (also at ${D}/reports/TEX-AUDIT.md):\n${audit}`
const [ground, objects] = await parallel([
  () => run('TEX-GROUND', role('TEX-GROUND', ctx), { label: 'build:ground', phase: 'Build' }),
  () => run('TEX-OBJECTS', role('TEX-OBJECTS', ctx), { label: 'build:objects', phase: 'Build' }),
])
if (!ground || !objects) return stopped(!ground ? 'TEX-GROUND' : 'TEX-OBJECTS', { audit, ground, objects })

phase('Check')
const check = await run('TEX-CHECK', role('TEX-CHECK', ' You are read-only apart from your notes, your report, docs/dev/perf/ and scratch files. Report only real problems, each with evidence.'), { label: 'check', phase: 'Check', schema: FINDINGS })
if (!check) return stopped('TEX-CHECK', { audit, ground, objects })
log(`TEX-CHECK: ${typeof check === 'string' ? 'report on disk' : check.findings.length + ' findings'}; starting TEX-FIX`)

phase('Finish')
const fix = await run('TEX-FIX', role('TEX-FIX', ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results, the final perf table and the texture-memory table.\n\nREVIEW SUMMARY (TEX-CHECK):\n${typeof check === 'string' ? check : check.summary}\n\nFINDINGS (JSON):\n${typeof check === 'string' ? '(in ' + D + '/reports/TEX-CHECK.md and TEX-CHECK.json beside it)' : JSON.stringify(check.findings, null, 1)}`), { label: 'fix:final', phase: 'Finish' })
if (!fix) return stopped('TEX-FIX', { audit, ground, objects, check })
return { audit, ground, objects, check, fix }
