export const meta = {
  name: 'vicehaven-speed',
  description: 'Make VICEHAVEN 3.0 run smoothly: measure against 2.3, fix render and simulation costs side by side, then an adversarial check and a fixer',
  phases: [
    { title: 'Measure', detail: 'SPEED-MEASURE builds tools/perf.mjs and ranks where the frame time goes' },
    { title: 'Fix', detail: 'SPEED-RENDER and SPEED-SIM side by side' },
    { title: 'Check', detail: 'SPEED-CHECK re-measures and looks for anything missing or broken' },
    { title: 'Finish', detail: 'SPEED-FIX resolves every finding' },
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
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/SPEED.md in full first (the user's words, the goal, the measuring rules and your key's section are binding), then the code and reports they point to, economically (grep and read ranges, not whole large files). Multiplayer is paused: ignore js/mp-*.js, css/mp.css and server/ (not loaded by index.html).\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of SPEED.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stoppedAt: key, ...results }
}

phase('Measure')
const measure = await run('SPEED-MEASURE', role('SPEED-MEASURE'), { label: 'measure', phase: 'Measure' })
if (!measure) return stopped('SPEED-MEASURE', {})

phase('Fix')
const ctx = `\n\nSPEED-MEASURE's report (also at ${D}/reports/SPEED-MEASURE.md):\n${measure}`
const [render, sim] = await parallel([
  () => run('SPEED-RENDER', role('SPEED-RENDER', ctx), { label: 'fix:render', phase: 'Fix' }),
  () => run('SPEED-SIM', role('SPEED-SIM', ctx), { label: 'fix:sim', phase: 'Fix' }),
])
if (!render || !sim) return stopped(!render ? 'SPEED-RENDER' : 'SPEED-SIM', { measure, render, sim })

phase('Check')
const check = await run('SPEED-CHECK', role('SPEED-CHECK', ' You are read-only apart from your notes, your report, docs/dev/perf/ and scratch files. Report only real problems, each with evidence.'), { label: 'check', phase: 'Check', schema: FINDINGS })
if (!check) return stopped('SPEED-CHECK', { measure, render, sim })
log(`SPEED-CHECK: ${typeof check === 'string' ? 'report on disk' : check.findings.length + ' findings'}; starting SPEED-FIX`)

phase('Finish')
const fix = await run('SPEED-FIX', role('SPEED-FIX', ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results and the final perf table.\n\nREVIEW SUMMARY (SPEED-CHECK):\n${typeof check === 'string' ? check : check.summary}\n\nFINDINGS (JSON):\n${typeof check === 'string' ? '(in ' + D + '/reports/SPEED-CHECK.md and SPEED-CHECK.json beside it)' : JSON.stringify(check.findings, null, 1)}`), { label: 'fix:final', phase: 'Finish' })
if (!fix) return stopped('SPEED-FIX', { measure, render, sim, check })
return { measure, render, sim, check, fix }
