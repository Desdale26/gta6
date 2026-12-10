MP-DESIGN report

What I wrote
- /home/user/gta6/vicehaven/docs/dev/MP_DESIGN.md (1,397 lines): the protocol (every message and record field by field, events with rates and relay scope, byte budget), the server (Worker + Matchmaker DO + World DO over one platform-free room module, Node adapter, matchmaking and overflow, clock, weather, limits, close codes, name/chat/personal-detail filters, privacy, stage-2/3 seams, free-plan arithmetic), the client (8 new files, flow, profile, story-off table, pause rule, puppets, collisions, clock/weather, chat/list/mute, blips, death, reconnects, inertness), a file:line table of every hook for all three stages, stage 2 (128 m cells, owner rule, entity kinds, spawning without pops, parked/fixed spots by content id, owner-side physics, hand-over in place, NPC car-jacks, ride-along), stage 3 (victim-decides PvP with server and victim checks, blasts/cars victim-side, respawn, protection, anti-farming, kill feed, player car-jacks, hold-up lock/crew/bag arbitration, police per player), per-frame cost, a numbered test plan, risks.
- Notes: docs/dev/notes/MP-DESIGN.md.

Main decisions
- Two rules: direct actions (shots, punches, jacks) go to the owner; physics (car contacts, blasts, fire, being run over) is applied by each owner to what it owns. Players are the authority for their own body, after checks.
- Remote players: rig-only humanoids drawn by a second instance of the crowd's instanced renderer (~28 draw calls in all), HTML name tags. Remote vehicles are real vehicles with a puppet step and are kinematic in contacts.
- Where the brief bends (section 1): T is the Daytime key, so online the Daytime binding and Enter open the chat. Tab is the weapon wheel, so the player list is on hold L, with Mute in a Players pane in the pause menu. There is no swimming and no drivable boat. The airport's flights, travellers, cabin, havoc and plane-stealing are about 18,000 lines of local random simulation and are switched off online; the terminal, the airfield's small planes and the fort stay. Achievements are off online, because the story gates are opened. Respawn is at the nearest of the two hospital fronts. Shop clerks, club dancers and other place casts stay local scenery, except the hold-up clerk and the fort soldiers in stage 3.
- The story save: one redirect in game._autoSave, plus a guarded read in missions.reset.

What I checked
- I read main.js in full and the relevant parts of the files the brief lists (player, crowd, input, settings, ui, the vehicles folder, police, combat, holdup, missions, weather, environment, photo mode, fast travel, carnival, phone, minimap, the tools), plus interaction, achievements, debug, airside and terminal.
- Every cited line was re-checked with grep; a few were corrected.

Left open, or rough
- The Cloudflare docs could not be reached (developers.cloudflare.com does not resolve in this session). The free-plan figures in section 4.8 are assumptions, marked as such, and must be checked against the current pricing pages; the most important is the 20:1 billing ratio for incoming WebSocket messages on the Hibernation API.
- Things the builders must verify in the code:
  - terminal.js's no-airside path with a stopped Airside (a hook is listed);
  - whether fort.js's soldiers can be keyed per post, or else switched off online;
  - the PVP_SCALE table, which needs tuning by play;
  - 43 free-roam strings that say "Jay". A heroName helper is proposed; only the common ones are in stage 1.
- Hidden tabs can still be dropped by browser throttling. The design reconnects them, but cannot prevent it.
- I ran no tests and touched no code. This step only reads game code, so smoke, save-test, validate-story and dry-run were not needed.

Edits outside my files: none (only MP_DESIGN.md, my notes and this report).
