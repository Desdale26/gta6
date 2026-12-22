export const meta = {
  name: 'vicehaven-parachute',
  description: 'Skydiving and a parachute you open and shut, with slow-motion cinematics: a builder, a cinematics builder, an adversarial play-test and a fixer',
  phases: [
    { title: 'Build', detail: 'PARA-BUILD: freefall, poses, open/shut canopy, landing, multiplayer' },
    { title: 'Cinematics', detail: 'PARA-CINE: slow-motion jump and canopy-opening shots, fluid blends' },
    { title: 'Check', detail: 'PARA-CHECK: play it hard and look at every pose' },
    { title: 'Finish', detail: 'PARA-FIX resolves every finding' },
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
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/PARA.md in full first (the user's words, the goal and your key's section are binding), then the code they point to, economically (grep and read ranges, not whole large files). Multiplayer (js/mp-*.js, server/) is live: keep it working; only the parachute parts of mp-session.js and mp-puppets.js are yours.\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of PARA.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stoppedAt: key, ...results }
}

phase('Build')
const build = await run('PARA-BUILD', role('PARA-BUILD'), { label: 'build', phase: 'Build' })
if (!build) return stopped('PARA-BUILD', {})

phase('Cinematics')
const cine = await run('PARA-CINE', role('PARA-CINE', `\n\nPARA-BUILD's report:\n${build}`), { label: 'cinematics', phase: 'Cinematics' })
if (!cine) return stopped('PARA-CINE', { build })

phase('Check')
const check = await run('PARA-CHECK', role('PARA-CHECK', ` You are read-only apart from your notes, your report and scratch files. Report only real problems, each with evidence.\n\nPARA-BUILD's report:\n${build}\n\nPARA-CINE's report:\n${cine}`), { label: 'check', phase: 'Check', schema: FINDINGS })
if (!check) return stopped('PARA-CHECK', { build, cine })
log(`PARA-CHECK: ${typeof check === 'string' ? 'report on disk' : check.findings.length + ' findings'}; starting PARA-FIX`)

phase('Finish')
const fix = await run('PARA-FIX', role('PARA-FIX', ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results.\n\nREVIEW SUMMARY (PARA-CHECK):\n${typeof check === 'string' ? check : check.summary}\n\nFINDINGS (JSON):\n${typeof check === 'string' ? '(in ' + D + '/reports/PARA-CHECK.md and PARA-CHECK.json beside it)' : JSON.stringify(check.findings, null, 1)}`), { label: 'fix', phase: 'Finish' })
if (!fix) return stopped('PARA-FIX', { build, cine, check })
return { build, cine, check, fix }
