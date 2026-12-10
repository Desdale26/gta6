# Kept copies of finished versions

Each file is a whole game: double-click it to play in Edge or Chrome.

- `vicehaven-2.3.html` — **v2.3, the Airport Havoc update** (11 Nov 2026), the last version before the big 3.0 city. It is the build from commit 7311c9a with one change: it keeps its **own save** (storage keys `vicehaven-2.3.*`). The first time it starts, it copies the progress already in the browser (jobs, money, weapons, settings, map pins) into its own slots; after that it only ever writes its own slots, so it can never write over a 3.0 save. (Plain 2.3 opened on a 3.0 save drops the funfair, shuttle and new-district progress when it saves.) Checked in a browser: progress copies across, the 3.0 save and settings stay byte-for-byte the same, 2.3 continues from its own save, 3.0 still continues from its own save afterwards, no errors.
- `vicehaven-3.0.html` — v3.0 as sent on 9 Dec 2026 (commit fa92e4f).
