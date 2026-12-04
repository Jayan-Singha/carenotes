#!/usr/bin/env bash
# Runs supabase/setup.sql on a fresh Postgres database, twice (it must be safe to re-run), then the policy checks.
# Usage: PGHOST=... PGPORT=... PGUSER=... tests/db/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="carenotes_test_$$"
psql -q -d postgres -c "create database $DB"
trap 'psql -q -d postgres -c "drop database if exists $DB" >/dev/null' EXIT
run() { PGOPTIONS='-c client_min_messages=warning' psql -q -X -v ON_ERROR_STOP=1 -o /dev/null -d "$DB" -f "$1" 2>&1 | grep -v '^psql:.*NOTICE:  ok:' || true; }
run tests/db/supabase-mock.sql
run supabase/setup.sql
run supabase/setup.sql
out=$(psql -q -X -v ON_ERROR_STOP=1 -o /dev/null -d "$DB" -f tests/db/policies.sql 2>&1) || { echo "$out"; exit 1; }
echo "$out" | sed -n 's/.*NOTICE:  ok: /ok: /p'
echo "All database checks passed."
