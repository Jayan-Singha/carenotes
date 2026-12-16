#!/usr/bin/env bash
# Runs when any teammate marks a task done.
# Blocks the task (exit 2) until unit tests pass and no real-looking care data was added.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
input=$(cat)
subject=$(printf '%s' "$input" | sed -n 's/.*"task_subject" *: *"\([^"]*\)".*/\1/p')

if ! out=$(npm test --silent 2>&1); then
  echo "Unit tests fail. Fix them before closing: ${subject:-this task}" >&2
  printf '%s\n' "$out" | tail -25 >&2
  exit 2
fi

bash .claude/hooks/fake-data-guard.sh </dev/null || exit 2
exit 0
