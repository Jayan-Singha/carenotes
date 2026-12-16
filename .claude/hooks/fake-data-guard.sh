#!/usr/bin/env bash
# CareNotes is public: only made-up data may be committed.
# Fails (exit 2) if changed files include recordings/videos/exports or real-looking secrets.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -t 0 ] || cat >/dev/null 2>&1   # drain hook input if any

changed=$( { git diff --name-only HEAD 2>/dev/null; git ls-files --others --exclude-standard 2>/dev/null; } | sort -u)
[ -z "$changed" ] && exit 0

problems=""
while IFS= read -r f; do
  [ -f "$f" ] || continue
  case "$f" in
    *.wav|*.mp3|*.m4a|*.mp4|*.webm|*.mov|*.pdf|*.csv)
      case "$f" in tests/fixtures/*) ;; *) problems+="  - $f (recordings, videos and exports must never be committed)"$'\n' ;; esac ;;
    .env|.env.*) problems+="  - $f (secrets file)"$'\n' ;;
  esac
  if grep -IqE 'sb_secret_[A-Za-z0-9_-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}' "$f" 2>/dev/null; then
    case "$f" in .claude/hooks/*) ;; *) problems+="  - $f (looks like a Supabase secret key)"$'\n' ;; esac
  fi
done <<< "$changed"

if [ -n "$problems" ]; then
  echo "Fake-data rule: CareNotes is public, so remove or move these before finishing:" >&2
  printf '%s' "$problems" >&2
  exit 2
fi
exit 0
