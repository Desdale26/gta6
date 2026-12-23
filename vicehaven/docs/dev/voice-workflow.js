export const meta = {
  name: 'vicehaven-voices',
  description: 'Natural, right voices for every character: casting by an explicit voice table, natural voices only, gentle prosody; build, review, fix',
  phases: [
    { title: 'Build', detail: 'VOICE-BUILD: cast list, voice table, prosody, text cleaner, Settings line, voice-test' },
    { title: 'Check', detail: 'VOICE-CHECK: cast sheet against the scripts, code review, adversarial voice lists' },
    { title: 'Finish', detail: 'VOICE-FIX resolves every real finding and runs the full checks' },
  ],
}
// Restart: fresh, with args.done and args.notes (as door-workflow.js).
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
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/VOICES.md in full first (the user's words, the goal, your key's section and "Running alongside" are binding), then the code it points to, economically (grep and read ranges, not whole large files). Multiplayer (js/mp-*.js, server/) is live: keep it working.\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of VOICES.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stoppedAt: key, ...results }
}

phase('Build')
const build = await run('VOICE-BUILD', role('VOICE-BUILD', ' List every file and hunk you changed in your report.'), { label: 'build', phase: 'Build' })
if (!build) return stopped('VOICE-BUILD', {})

phase('Check')
const check = await run('VOICE-CHECK', role('VOICE-CHECK', ` You are read-only apart from your notes, your report and scratch files: change no game or tool file. Report only real problems, each with evidence.\n\nVOICE-BUILD's report (also at ${D}/reports/VOICE-BUILD.md):\n${build}`), { label: 'check', phase: 'Check', schema: FINDINGS })
if (!check) return stopped('VOICE-CHECK', { build })
if (typeof check !== 'string' && check.findings.length === 0) {
  log('VOICE-CHECK: no findings; no VOICE-FIX needed')
  return { build, check, fix: null }
}
log(`VOICE-CHECK: ${typeof check === 'string' ? 'report on disk' : check.findings.length + ' findings'}; starting VOICE-FIX`)

phase('Finish')
const fix = await run('VOICE-FIX', role('VOICE-FIX', ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results and the final cast sheet.\n\nVOICE-CHECK SUMMARY:\n${typeof check === 'string' ? check : check.summary}\n\nFINDINGS (JSON):\n${typeof check === 'string' ? '(in ' + D + '/reports/VOICE-CHECK.md and VOICE-CHECK.json beside it)' : JSON.stringify(check.findings, null, 1)}`), { label: 'fix', phase: 'Finish' })
if (!fix) return stopped('VOICE-FIX', { build, check })
return { build, check, fix }
