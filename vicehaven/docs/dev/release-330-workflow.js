export const meta = {
  name: 'vicehaven-release-330',
  description: 'Release VICEHAVEN v3.3.0 "Wild Side update": version, What\'s new, notice, README; bundle with the server; full test sweep on the finished file; contact sheet; independent check of the finished file; fixes',
  phases: [
    { title: 'Release', detail: 'REL-BUILD: version, texts, bundle, dist tests, contact sheet' },
    { title: 'Verify', detail: 'REL-CHECK: an independent play of the finished dist file and a read of every new text' },
    { title: 'Fix', detail: 'REL-FIX: every real finding fixed, rebundle, re-test' },
  ],
}
const MAIN = '/home/user/gta6/vicehaven'
const notes = (args && args.notes) || {}
const note = (k) => (notes[k] ? `\n\nRESUME NOTE FROM THE LEAD: ${notes[k]}` : '')
const done = new Set((args && args.done) || [])
const run = (key, prompt, opts) => done.has(key) ? Promise.resolve(`(${key} finished earlier; read ${MAIN}/docs/dev/reports/${key}.md)`) : agent(prompt, opts)
const FINDINGS = { type: 'object', properties: { summary: { type: 'string' }, findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['high', 'medium', 'low'] }, title: { type: 'string' }, detail: { type: 'string' }, file: { type: 'string' } }, required: ['severity', 'title', 'detail'] } } }, required: ['summary', 'findings'] }
const TRAILER = ' End every commit message with the two lines "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" and "Claude-Session: https://claude.ai/code/session_018CQyHPQfbpH7aASi8vSjmc". Stage only files under vicehaven/ by path. Never write any model name or id into code, docs or commits.'
const BUNDLE = 'From /home/user/gta6 run: node vicehaven/tools/bundle.mjs --server wss://vicehaven-online.bigdgames.workers.dev (ALWAYS with --server). The finished file is /home/user/gta6/vicehaven/dist/vicehaven.html.'
const role = (key, extra) => `You are working on VICEHAVEN in the MAIN tree ${MAIN} (git repo /home/user/gta6, branch claude/eloquent-feynman-lfd2mh). Read ${MAIN}/docs/dev/COMMON.md first (content rules: adult audience, strong language fine, never slurs or jokes aimed at race/religion/disability/sexuality/gender identity, no real people or brands). Every browser command goes through the lock /home/user/gta6-wild/vb. Do not push; the lead pushes. This is the v3.3.0 "Wild Side update": seven new things, all built, tested, reviewed, merged and fixed already: boats and swimming (BOATS), the Gilded Gull casino and its heist (CASINO), the Torque Monkeys tuning garage (TUNE), wingsuit, jetpack and the sky courses (SKY), Outbreak horde mode from Title/Arcade (OUTBREAK), street score, rampages and the Gravity Yard stunt park (STUNTS), and shooting riders off motorbikes with bikes that can be wrecked (BIKESHOT; the user asked "make it so you can shoot people off motorcycles and thye arent indestructible"). Each team's reports, incl. a suggested What's new text in the BUILD report and changes since in the FIX report, are at /home/user/gta6-wild/<team>/vicehaven/docs/dev/reports/<TEAM>-BUILD.md and -FIX.md (team folders: boats, casino, tune, sky, outbreak, stunts, bikes; BIKESHOT-*.md is in bikes). Merge and whole-game reports: ${MAIN}/docs/dev/reports/WILD-MERGE.md, BIKES-MERGE.md, WILD-CHECK.md, WILD-REVIEW.md, WILD-FIX.md.\n\nYOUR KEY: ${key} (notes ${MAIN}/docs/dev/notes/${key}.md — keep them current so a usage-limit stop loses nothing; continue from them if they exist). Write your full report to ${MAIN}/docs/dev/reports/${key}.md, then return it.${extra}${note(key)}`

phase('Release')
const rel = await run('REL-BUILD', role('REL-BUILD', ` Do the release, following how v3.2.2 and earlier releases were done (git log, js/core.js VERSION/UPDATE_NAME, js/main.js NEWS_KEY and the one-time notice, js/ui.js What's new and the About paragraph at ui.js ~1211, README.md feature bullets and its checklist):
1. VH.VERSION '3.3.0', VH.UPDATE_NAME 'Wild Side update', NEWS_KEY 'vicehaven.seen.news-v3.3.0'.
2. What's new for v3.3.0 built from the teams' suggested texts, corrected to match what actually shipped after the FIX and merge reports (no promise the game doesn't keep; numbers and keys right: check the code). Keep the voice of earlier What's new entries; keep older versions' entries as earlier releases did. The one-time notice in main.js summarises it.
3. Update the About paragraph's counts/lists (vehicles incl. boats, achievements count is computed, new places) where they are now wrong, and README feature bullets + checklist.
4. node --check every touched file; commit.${TRAILER}
5. ${BUNDLE}
6. Tests on the finished file (TARGET=dist where a tool supports it; check each tool's usage): TARGET=dist nice -n -10 node vicehaven/tools/smoke.mjs; TARGET=dist node vicehaven/tools/save-test.mjs; para-test; every team test (boats, casino, tune, sky, outbreak, stunts, bikeshot) against dist if supported, else src; voice-test; mp-test --file dist --only 3,5,16,35 (case 2 fails BY DESIGN on a dist bundled with the server, which is why it is not in the list; a single flaky miss gets one rerun, report both); validate-story; dry-run --dlc. Report every number.
7. A contact sheet: real-key screenshots from the FINISHED dist file of every new feature (title screen with the v3.3 label and the one-time notice, What's new page, a boat on the water and Jay swimming, the casino floor and the heist board, the tuning garage menu and a tuned car, wingsuit in flight and the jetpack, Outbreak with a wave, the street score meter, a rampage card, the Gravity Yard loop or a flip, a rider shot off a bike, a burning bike wreck) at 1280x720, labelled, combined with ImageMagick convert/montage (PIL is broken) into ${MAIN}/docs/dev/reports/v330-contact-1.png (and -2.png if needed; keep each readable, <= 2400 px wide). Look at every picture yourself and say honestly what each shows and anything that looks wrong.
8. perf.mjs medium on the finished build for downtown, drive, onfoot, stuntpark against v3.2.2 numbers in docs/dev/perf/wild-fix.md.`), { label: 'rel-build', phase: 'Release' })
if (!rel) return { stopped: ['REL-BUILD'] }

phase('Verify')
const chk = await run('REL-CHECK', role('REL-CHECK', ` You are read-only apart from your notes, report, scratch files and ${MAIN}/docs/dev/reports/REL-CHECK.json (commit only those, by path). Independently check the FINISHED file ${MAIN}/dist/vicehaven.html as the user will get it (open it from file:// in Chromium; also note it must work in Edge): (a) read every new or changed player-facing text (What's new, one-time notice, About, README bullets, the new features' cards/menus/prompts) against what the game really does, and against the content rules; (b) a fresh real-key play of each new feature from a New Game and from a loaded save, quick but real (does each one start, play, end, pay, save); (c) the title, settings and pause menus, and the multiplayer menu opening without errors (do not join the live server for more than a quick connect check); (d) console errors anywhere. Look at your screenshots yourself. Report only real problems with evidence.

REL-BUILD's report:
${typeof rel === 'string' ? rel.slice(0, 7000) : JSON.stringify(rel).slice(0, 7000)}`), { label: 'rel-check', phase: 'Verify', schema: FINDINGS })
if (!chk) return { stopped: ['REL-CHECK'], rel }
if (typeof chk !== 'string' && chk.findings.length === 0) return { done: true, rel, chk, fix: null }

phase('Fix')
const fix = await run('REL-FIX', role('REL-FIX', ` Verify each REL-CHECK finding (they can be wrong) and fix every real one, including the lows. Commit.${TRAILER} Then rebundle (${BUNDLE}) and re-run on the finished file: smoke, save-test, para-test, the team tests touched by your fixes, mp-test --file dist --only 3,5,16,35, validate-story. If anything visible changed, retake those contact-sheet frames from the finished file into the contact sheet(s) and look at them. Report each finding -> fixed / not real / left (why).

REL-CHECK: ${typeof chk === 'string' ? chk : chk.summary + '\n' + JSON.stringify(chk.findings, null, 1)}`), { label: 'rel-fix', phase: 'Fix' })
if (!fix) return { stopped: ['REL-FIX'], rel, chk }
return { done: true, rel, chk, fix }