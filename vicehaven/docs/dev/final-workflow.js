export const meta = {
  name: 'vicehaven-final',
  description: 'VICEHAVEN 3.0 final checks: an independent re-check of the world fixes and a first-time player play-through of the 3.0 content, each followed by a fixer',
  phases: [
    { title: 'Check', detail: 'FINAL-WORLD (the 12 world fixes and what they could break) and FINAL-PLAY (a newcomer plays every new thing once)' },
    { title: 'Fix', detail: 'one fixer per check, started as soon as its check finishes' },
  ],
}
// Two lanes, two agents at a time on this machine. Briefs and notes live in the repo (docs/dev).
// Restart the same way as finish-workflow.js: fresh, with args.done and args.notes (see LEAD.md).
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
const role = (key, section, extra) =>
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/FINAL.md in full first (the user's words, the rules, testing, the notes discipline and the report are binding), then the code and reports they point to, economically (grep and read ranges, not whole large files).\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${section}" section of FINAL.md. When you finish, also write your full report to ${D}/reports/${key}.md (a reviewer: the summary and every finding with its evidence), then return it.${extra || ''}${note(key)}`
const reviewer = (key) =>
  role(key, key, ' You are read-only apart from your notes and scratch files. Report only real problems, each with evidence.')
const fixer = (key, reviewKey, review) =>
  role(key, 'FINAL-FIX-WORLD and FINAL-FIX-PLAY', ` You are ${key}. Verify each finding below (they can be wrong), then fix every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results.\n\nREVIEW SUMMARY (${reviewKey}):\n${review ? (typeof review === 'string' ? review : review.summary) : '(the review failed: do the ' + reviewKey + ' section of FINAL.md yourself first, then fix what you find)'}\n\nFINDINGS (JSON):\n${typeof review === 'string' ? '(in ' + D + '/reports/' + reviewKey + '.md, and as JSON in the .json file beside it if there is one: verify and fix every finding listed there)' : JSON.stringify((review && review.findings) || [], null, 1)}`)

const LANES = [
  { check: 'FINAL-WORLD', fix: 'FINAL-FIX-WORLD', label: 'world' },
  { check: 'FINAL-PLAY', fix: 'FINAL-FIX-PLAY', label: 'play' },
]
const results = await pipeline(
  LANES,
  (l) => run(l.check, reviewer(l.check), { label: `check:${l.label}`, phase: 'Check', schema: FINDINGS, model: 'opus' }),
  (review, l) => {
    const n = review && typeof review === 'object' ? (review.findings || []).length : null
    log(`${l.check}: ${n === null ? 'report on disk' : n + ' findings'}; starting ${l.fix}`)
    return run(l.fix, fixer(l.fix, l.check, review), { label: `fix:${l.label}`, phase: 'Fix', model: 'opus' }).then((fix) => ({ review, fix }))
  },
)
return { world: results[0], play: results[1] }
