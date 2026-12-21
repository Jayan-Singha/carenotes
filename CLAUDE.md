# CareNotes: notes for Claude

CareNotes is an end-of-shift notes app for disability support workers, built by CCDAS.
Installable web app (PWA), vanilla JS ES modules, **no build step**, Supabase (Sydney) for cloud sync.

## Hard rules
- This repo is **public**. Only made-up data: no real people, care notes, recordings, videos or keys.
- Only the Supabase publishable key may appear in code.
- Keep it phone first (360 px and 390 px) and plain English.
- Small, focused PRs. PRs here are stacked, so base new work on the newest open branch unless told otherwise.

## Layout
- `src/app.js`, `src/styles.css`, `src/recorder.js`, `index.html`, `sw.js`: screens (bump `VERSION` in `sw.js` when cached files change)
- `src/lib/*`: pure logic, unit tested
- `src/db.js`, `src/cloud.js`, `src/syncer.js`, `src/config.js`, `supabase/setup.sql`: storage, sync, schema and privacy rules
- `tests/`: unit (`npm test`), phone check (`npm run test:phone`), database rules (`npm run test:db`)

## Agent team (swarm)
`.claude/settings.json` turns on Claude Code agent teams. Reusable roles live in `.claude/agents/`:
`ui-builder`, `cloud-builder`, `tester`, `care-reviewer`. Each builder owns its own files so teammates never edit the same file.
A task can't be marked done until `npm test` passes and the fake-data check is clean (`.claude/hooks/task-done-check.mjs`).
How to use it: `docs/AGENT-TEAM.md`.
