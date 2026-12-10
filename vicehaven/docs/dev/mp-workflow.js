export const meta = {
  name: 'vicehaven-multiplayer',
  description: 'VICEHAVEN online multiplayer (free roam), one stage per run: design, review and revise, then the server and the client together, then a multi-player play-test and a fixer',
  phases: [
    { title: 'Design', detail: 'MP-DESIGN writes docs/dev/MP_DESIGN.md, MP-DESIGN-REVIEW checks it against the code, MP-DESIGN2 revises it' },
    { title: 'Build', detail: 'stage 1: MP-SERVER and MP-CLIENT-1 side by side; stage 2: MP-STREETS; stage 3: MP-TROUBLE' },
    { title: 'Check', detail: 'MP-CHECK-n plays the stage with several pages and bots' },
    { title: 'Fix', detail: 'MP-FIX-n fixes what the check found' },
  ],
}
// One stage per run (args.stage: 1, 2 or 3). Briefs and notes live in the repo (docs/dev).
// Restart the same way as finish-workflow.js: fresh, with args.done and args.notes (see LEAD.md).
const V = '/home/user/gta6/vicehaven'
const D = `${V}/docs/dev`
const stage = String((args && args.stage) || '1')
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
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/MP.md in full first (the user's words, the decisions, the rules, testing, the notes discipline and the report are binding), then the code, docs and reports they point to, economically (grep and read ranges, not whole large files).\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${key}" section of MP.md. When you finish, also write your full report to ${D}/reports/${key}.md, then return it.${extra || ''}${note(key)}`
const reviewer = (key) =>
  role(key, ' You are read-only apart from your notes, your report and scratch files. Report only real problems, each with evidence.')
const fixer = (key, reviewKey, review) =>
  role(key, ` Verify each finding below (they can be wrong), then resolve every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results.\n\nREVIEW SUMMARY (${reviewKey}):\n${review ? (typeof review === 'string' ? review : review.summary) : '(the review failed: do the ' + reviewKey + ' section of MP.md yourself first, then resolve what you find)'}\n\nFINDINGS (JSON):\n${typeof review === 'string' ? '(in ' + D + '/reports/' + reviewKey + '.md, and as JSON in the .json file beside it if there is one: verify and resolve every finding listed there)' : JSON.stringify((review && review.findings) || [], null, 1)}`)
const stopped = (key, results) => {
  log(`${key} did not finish (usage limit or error): stopping here; restart with args.done and args.notes`)
  return { stage, stoppedAt: key, ...results }
}

if (stage === '1') {
  phase('Design')
  const design = await run('MP-DESIGN', role('MP-DESIGN'), { label: 'design', phase: 'Design' })
  if (!design) return stopped('MP-DESIGN', {})
  const review = await run('MP-DESIGN-REVIEW', reviewer('MP-DESIGN-REVIEW'), { label: 'design:review', phase: 'Design', schema: FINDINGS })
  if (!review) return stopped('MP-DESIGN-REVIEW', { design })
  log(`MP-DESIGN-REVIEW: ${typeof review === 'string' ? 'report on disk' : review.findings.length + ' findings'}; revising the design`)
  const design2 = await run('MP-DESIGN2', fixer('MP-DESIGN2', 'MP-DESIGN-REVIEW', review), { label: 'design:revise', phase: 'Design' })
  if (!design2) return stopped('MP-DESIGN2', { design, review })

  phase('Build')
  const [server, client] = await parallel([
    () => run('MP-SERVER', role('MP-SERVER'), { label: 'build:server', phase: 'Build' }),
    () => run('MP-CLIENT-1', role('MP-CLIENT-1'), { label: 'build:client', phase: 'Build' }),
  ])
  if (!server || !client) return stopped(!server ? 'MP-SERVER' : 'MP-CLIENT-1', { review, server, client })

  phase('Check')
  const check = await run('MP-CHECK-1', reviewer('MP-CHECK-1'), { label: 'check:stage1', phase: 'Check', schema: FINDINGS })
  if (!check) return stopped('MP-CHECK-1', { review, server, client })
  log(`MP-CHECK-1: ${typeof check === 'string' ? 'report on disk' : check.findings.length + ' findings'}; starting MP-FIX-1`)
  phase('Fix')
  const fix = await run('MP-FIX-1', fixer('MP-FIX-1', 'MP-CHECK-1', check), { label: 'fix:stage1', phase: 'Fix' })
  if (!fix) return stopped('MP-FIX-1', { review, server, client, check })
  return { stage, review, server, client, check, fix }
}

const BUILD = { '2': 'MP-STREETS', '3': 'MP-TROUBLE' }[stage]
if (!BUILD) return { error: `unknown stage ${stage}` }
phase('Build')
const build = await run(BUILD, role(BUILD), { label: `build:stage${stage}`, phase: 'Build' })
if (!build) return stopped(BUILD, {})
phase('Check')
const check = await run(`MP-CHECK-${stage}`, reviewer(`MP-CHECK-${stage}`), { label: `check:stage${stage}`, phase: 'Check', schema: FINDINGS })
if (!check) return stopped(`MP-CHECK-${stage}`, { build })
log(`MP-CHECK-${stage}: ${typeof check === 'string' ? 'report on disk' : check.findings.length + ' findings'}; starting MP-FIX-${stage}`)
phase('Fix')
const fix = await run(`MP-FIX-${stage}`, fixer(`MP-FIX-${stage}`, `MP-CHECK-${stage}`, check), { label: `fix:stage${stage}`, phase: 'Fix' })
if (!fix) return stopped(`MP-FIX-${stage}`, { build, check })
return { stage, build, check, fix }
