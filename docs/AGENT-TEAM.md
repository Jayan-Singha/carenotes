# Agent team (swarm) for CareNotes

This repo is set up for **Claude Code agent teams**: one lead Claude splits the work, and
several teammate Claudes build, test and review in parallel, talking to each other directly.

## Start it

You need Claude Code in a terminal (it doesn't work in `claude -p` or cloud chats) and Node 20+ for the test gate.
Agent teams are turned on for this repo in `.claude/settings.json`, so just open the repo and run:

```sh
claude update
cd carenotes
claude
```

The first time, trust the folder when asked, so the team roles and the test gate load.

Use the up and down arrows under the prompt to pick a teammate, Enter to talk to it, and Ctrl+T to see the task list.
This works in any terminal, including Windows Terminal.
On macOS or Linux you can also run inside `tmux` (or iTerm2) with `claude --teammate-mode auto` to give each teammate its own pane.

## The team

| Role | Owns | Model |
| --- | --- | --- |
| `ui-builder` | screens: `src/app.js`, `src/styles.css`, `index.html`, `sw.js` | Sonnet |
| `cloud-builder` | `src/lib`, storage, sync, `supabase/` | Sonnet |
| `tester` | `tests/`, CI | Sonnet |
| `care-reviewer` | read-only: privacy, care safety, accessibility, security | Opus |

Each builder owns different files, so nobody overwrites anyone. A task can't close until
`npm test` passes and no recordings, exports or secret keys were added
(`.claude/hooks/task-done-check.mjs`, tested in `tests/hooks.test.js`).

## Ready-made prompts

Paste one of these into the lead.

**Build a feature**
```text
Create an agent team for: <feature>. Spawn ui-builder, cloud-builder and tester
using those agent types, then care-reviewer at the end. Split it into small tasks
(5 or so each). Wait for teammates to finish, then summarise and open one PR.
```

**Review a PR**
```text
Spawn 3 care-reviewer teammates to review PR #<n>: one on privacy and security,
one on care safety (seizures, incidents, unclear notes), one on accessibility at 360 px.
Have them challenge each other, then give me one short list of must-fix items.
```

**Chase a bug**
```text
<what goes wrong>. Spawn 3 teammates with different theories. Have them try to disprove
each other, and the tester writes a failing test for the winner before anyone fixes it.
```

## Good to know
- Teams use a lot more tokens than one session. Use them for features, reviews and tricky bugs, not small fixes.
- 3 to 4 teammates is plenty.
- If the lead starts doing the work itself, say "wait for your teammates".
- Turn teams off for a session by setting `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` to `0` in `.claude/settings.local.json`.
