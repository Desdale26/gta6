export const meta = {
  name: 'bikeshot',
  description: 'BIKESHOT: shoot riders off motorbikes and make bikes destructible — build, play-test + review, fix in worktree wild/bikes',
  phases: [{ title: 'Build' }, { title: 'Check' }, { title: 'Fix' }],
}
const WT = '/home/user/gta6-wild/bikes/vicehaven'
const d = `${WT}/docs/dev`
const notes = (args && args.notes) || {}
const done = new Set((args && args.done) || [])
const FINDINGS = { type: 'object', properties: { findings: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, severity: { type: 'string' }, title: { type: 'string' }, evidence: { type: 'string' }, where: { type: 'string' }, fix: { type: 'string' } }, required: ['id', 'severity', 'title', 'evidence'] } }, report: { type: 'string' } }, required: ['findings', 'report'] }
const role = (key, extra) => `You are working on VICEHAVEN in YOUR OWN git worktree ${WT} (local branch wild/bikes). Read ${d}/COMMON.md and ${d}/BIKESHOT.md in full first: the user's words and every rule there are binding (worktree only, commit there and never push, the browser lock /home/user/gta6-wild/vb around EVERY browser command because other teams share the one browser, performance, no new server messages, original IP). Read code economically (grep, read ranges). README.md lists every existing feature.\n\nYOUR KEY: ${key} (notes: ${d}/notes/${key}.md — if it exists, continue from it and from the branch's commits). When you finish, write your full report to ${d}/reports/${key}.md, commit in the worktree, then return the report.${extra || ''}${notes[key] ? `\n\nRESUME NOTE FROM THE LEAD: ${notes[key]}` : ''}`
const RO = ' You are read-only apart from your notes, your report and scratch files: change no game or tool file and make no commits except your notes and report. Report only real problems, each with evidence (numbers, file:line, screenshots you looked at). Also save your findings as JSON to ${d}/reports/<KEY>.json.'
const run = async (key, prompt, opts) => {
  if (done.has(key)) return `(${key} finished in an earlier run; read ${d}/reports/${key}.md)`
  return agent(prompt, { label: key, ...opts })
}
const build = await run('BIKESHOT-BUILD', role('BIKESHOT-BUILD', ' Build everything in BIKESHOT.md, test it (tools/bikeshot-test.mjs plus smoke, save-test, mp-test --only 3,5,35, validate-story, perf before/after), LOOK at your screenshots, and in your report include suggested What\'s new text for the lead.'), { phase: 'Build' })
if (!build) return { stopped: ['BIKESHOT-BUILD'] }
const [check, review] = await parallel([
  () => run('BIKESHOT-CHECK', role('BIKESHOT-CHECK', ' Play-test the BIKESHOT build like a player would, through real keys and the real combat code, every weapon class, traffic riders, pillions, police or gang riders, Jay on a bike under fire, bikes being wrecked, explosions, crowds reacting, wanted level, saves, Multiplayer if feasible, and look for regressions in cars and pedestrians. Try to break it.' + RO.replace('<KEY>', 'BIKESHOT-CHECK')), { phase: 'Check', schema: FINDINGS }),
  () => run('BIKESHOT-REVIEW', role('BIKESHOT-REVIEW', ' Code-review the BIKESHOT diff (git diff cbed9c9..wild/bikes) for correctness, edge cases (removed/wrecked bikes, riders already gone, remounting, pooled agents, Multiplayer puppets, missions with damageScale), performance (per-frame allocation, trace cost) and consistency with the codebase.' + RO.replace('<KEY>', 'BIKESHOT-REVIEW')), { phase: 'Check', schema: FINDINGS }),
])
if (!check || !review) return { stopped: [!check ? 'BIKESHOT-CHECK' : 'BIKESHOT-REVIEW'], build }
const fs = [...(check.findings || []), ...(review.findings || [])]
const fix = await run('BIKESHOT-FIX', role('BIKESHOT-FIX', ` Verify and fix EVERY finding below (both lists, including the low ones; if one is not real, show why), verify the fixes in play, re-run bikeshot-test, smoke, save-test, mp-test --only 3,5,35, perf, and report.\n\nCHECK findings (also ${d}/reports/BIKESHOT-CHECK.json):\n${JSON.stringify(check.findings)}\n\nREVIEW findings (also ${d}/reports/BIKESHOT-REVIEW.json):\n${JSON.stringify(review.findings)}`), { phase: 'Fix' })
if (!fix) return { stopped: ['BIKESHOT-FIX'], build, check, review }
return { done: true, findings: fs.length, build, fix }
