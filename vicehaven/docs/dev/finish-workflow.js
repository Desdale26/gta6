export const meta = {
  name: 'vicehaven-finish',
  description: 'Finish VICEHAVEN 3.0: fast-travel play-test and fix; funfair fixes, play-test and fix; motorbikes and new cars, play-test and fix; the last town landmarks and dressing; a whole-world review and fix',
  phases: [
    { title: 'Fast travel', detail: 'play-test the Sunloop Shuttle, then fix' },
    { title: 'Funfair', detail: 'fix the known problems, play-test, fix' },
    { title: 'Vehicles', detail: 'motorbikes, eight new vehicles and a tractor, play-test, fix' },
    { title: 'Town', detail: 'Gateway, Lantern, Southgate and Paloma Cove plots; fort, airport, Crestline, the bay' },
    { title: 'World', detail: 'the whole-world review (walk-up check, solidity, emptiness, driving, perf, stories), then fix' },
  ],
}
// Three lanes; a workflow runs at most two agents at once on this machine, so they share two slots.
// Briefs and notes live in the repo (docs/dev) so a wiped machine loses nothing.
const V = '/home/user/gta6/vicehaven'
const D = `${V}/docs/dev`
const notes = (args && args.notes) || {}
const note = (k) => (notes[k] ? `\n\nRESUME NOTE FROM THE LEAD: ${notes[k]}` : '')
// Agents listed in args.done finished in an earlier run: they are skipped, and later agents are pointed at
// their saved report (docs/dev/reports/<KEY>.md), so a restart never re-runs finished work.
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
const role = (brief, key, section, extra) =>
  `You are working on VICEHAVEN (${V}). Read ${D}/COMMON.md and ${D}/${brief} in full first (the user's words, the rules, testing, the notes discipline and the report are binding), then the code they point to, economically (grep and read ranges, not whole large files).\n\nYOUR KEY: ${key} (your notes: ${D}/notes/${key}.md — continue from them if they exist). Do the "${section}" section of ${brief}. When you finish, also write your full report to ${D}/reports/${key}.md (a reviewer: the summary and every finding with its evidence), then return it.${extra || ''}${note(key)}`
const reviewer = (brief, key, section, prior) =>
  role(brief, key, section, ` You are read-only apart from your notes and scratch files. Report only real problems, each with evidence.\n\nWHAT THE BUILDERS REPORTED:\n${prior || '(nothing: read the code and the notes in ' + D + '/notes/)'}`)
const fixer = (brief, key, section, review) =>
  role(brief, key, section, ` Verify each finding below (they can be wrong), then fix every real one properly, including the lows. Report each finding → fixed / not real / left (why), with the test results.\n\nREVIEW SUMMARY:\n${review ? (typeof review === 'string' ? review : review.summary) : '(the review failed: do the review part of the brief yourself first, then fix what you find)'}\n\nFINDINGS (JSON):\n${typeof review === 'string' ? '(in the report file named above, and as JSON in the .json file beside it if there is one: verify and fix every finding listed there)' : JSON.stringify((review && review.findings) || [], null, 1)}`)

async function laneFairAndTravel() {
  const ftReview = await run('FT-REVIEW', reviewer('FASTTRAVEL.md', 'FT-REVIEW', 'FT-REVIEW'), { label: 'ft:review', phase: 'Fast travel', schema: FINDINGS, model: 'opus' })
  log(`fast travel: ${((ftReview && ftReview.findings) || []).length} findings`)
  const ftFix = await run('FT-FIX', fixer('FASTTRAVEL.md', 'FT-FIX', 'FT-REVIEW', ftReview), { label: 'ft:fix', phase: 'Fast travel', model: 'opus' })
  const fairFix1 = await run('FAIR-FIX1', role('FAIR.md', 'FAIR-FIX1', 'FAIR-FIX1'), { label: 'fair:fix1', phase: 'Funfair', model: 'opus' })
  const fairReview = await run('FAIR-REVIEW', reviewer('FAIR.md', 'FAIR-REVIEW', 'FAIR-REVIEW', fairFix1), { label: 'fair:review', phase: 'Funfair', schema: FINDINGS, model: 'opus' })
  log(`funfair: ${((fairReview && fairReview.findings) || []).length} findings`)
  const fairFix2 = await run('FAIR-FIX2', fixer('FAIR.md', 'FAIR-FIX2', 'FAIR-FIX2', fairReview), { label: 'fair:fix2', phase: 'Funfair', model: 'opus' })
  return { ftReview, ftFix, fairFix1, fairReview, fairFix2 }
}

async function laneVehicles() {
  const bikes = await run('BIKES', role('VEHICLES.md', 'BIKES', 'BIKES'), { label: 'bikes', phase: 'Vehicles', model: 'opus' })
  const cars = await run('CARS', role('VEHICLES.md', 'CARS', 'CARS', `\n\nTHE BIKES BUILDER REPORTED:\n${bikes || '(nothing: read ' + D + '/notes/BIKES.md)'}`), { label: 'cars', phase: 'Vehicles', model: 'opus' })
  const vehReview = await run('VEH-REVIEW', reviewer('VEHICLES.md', 'VEH-REVIEW', 'VEH-REVIEW', `BIKES:\n${bikes || '(none)'}\n\nCARS:\n${cars || '(none)'}`), { label: 'veh:review', phase: 'Vehicles', schema: FINDINGS, model: 'opus' })
  log(`vehicles: ${((vehReview && vehReview.findings) || []).length} findings`)
  const vehFix = await run('VEH-FIX', fixer('VEHICLES.md', 'VEH-FIX', 'VEH-FIX', vehReview), { label: 'veh:fix', phase: 'Vehicles', model: 'opus' })
  return { bikes, cars, vehReview, vehFix }
}

async function laneTownAndWorld() {
  const townA = await run('TOWN-A', role('FILL-TOWN.md', 'TOWN-A', 'TOWN-A'), { label: 'town:a', phase: 'Town', model: 'opus' })
  const townB = await run('TOWN-B', role('FILL-TOWN.md', 'TOWN-B', 'TOWN-B', `\n\nTOWN-A REPORTED:\n${townA || '(nothing: read ' + D + '/notes/TOWN-A.md)'}`), { label: 'town:b', phase: 'Town', model: 'opus' })
  const townC = await run('TOWN-C', role('FILL-TOWN.md', 'TOWN-C', 'TOWN-C', `\n\nTOWN-B REPORTED:\n${townB || '(nothing: read ' + D + '/notes/TOWN-B.md)'}`), { label: 'town:c', phase: 'Town', model: 'opus' })
  const worldReview = await run('WORLD-REVIEW', reviewer('WORLD-REVIEW.md', 'WORLD-REVIEW', 'WORLD-REVIEW', `TOWN-A:\n${townA || '(none)'}\n\nTOWN-B:\n${townB || '(none)'}\n\nTOWN-C:\n${townC || '(none)'}`), { label: 'world:review', phase: 'World', schema: FINDINGS, model: 'opus' })
  log(`world: ${((worldReview && worldReview.findings) || []).length} findings`)
  const worldFix = await run('WORLD-FIX', fixer('WORLD-REVIEW.md', 'WORLD-FIX', 'WORLD-FIX', worldReview), { label: 'world:fix', phase: 'World', model: 'opus' })
  return { townA, townB, townC, worldReview, worldFix }
}

const [fair, vehicles, town] = await parallel([laneFairAndTravel, laneVehicles, laneTownAndWorld])
return { fair, vehicles, town }
