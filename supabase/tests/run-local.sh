#!/usr/bin/env bash
# Rebuild a throwaway local database that mimics production before Phase 1
# (repo SQL history in supabase/archive/ + the 14 Oct admin hardening), apply every migration in
# supabase/migrations, then run supabase/tests/rls.sql.
#
#   PGHOST=/path/to/socket PGPORT=54329 PGUSER=postgres supabase/tests/run-local.sh
#
# Needs a local PostgreSQL 15+ superuser connection. Never point it at Supabase.
set -euo pipefail
cd "$(dirname "$0")/../.."

DB="${TEST_DB:-alimun_rls_test}"
psql_q() { psql -v ON_ERROR_STOP=1 -q -X "$@"; }

psql_q -d postgres -c "drop database if exists $DB" -c "create database $DB"

run() { echo "  -> $1"; psql_q -d "$DB" -f "$1" >/dev/null; }

echo "Platform shim"
run supabase/tests/supabase_shim.sql
echo "Pre-Phase-1 history"
for f in schema.sql waitlist-fill-system.sql add-availability-assignments.sql \
         add-webhook-and-credits.sql add-exercise-results.sql generate-sessions-function.sql \
         fix-tier-constraint.sql 2026-10-14_admin_role_hardening.sql; do
  run "supabase/archive/$f"
done
# The real admin accounts (pre-flight check in the lockdown migration).
# The owner's current account (since 12 Nov 2026; the launch-class migrations give it a teacher profile).
psql_q -d "$DB" -c "insert into auth.users (id, email, raw_app_meta_data) values (gen_random_uuid(), 'bchysfpol@gmail.com', '{\"role\":\"admin\"}'), (gen_random_uuid(), 'bchysf@gmail.com', '{\"role\":\"admin\"}')" >/dev/null

# Data migrations name production rows by id: the teacher of the intensive English room (14 Nov 2026).
psql_q -d "$DB" -c "insert into auth.users (id, email) values ('5d0c4a52-0000-4000-8000-000000000001', 'room-teacher@example.invalid')" \
  -c "insert into public.teacher_profiles (id, user_id, full_name, status) values ('8d223884-2e20-4b02-9fcf-145b8fac3517', '5d0c4a52-0000-4000-8000-000000000001', 'Room teacher', 'approved')" >/dev/null

echo "Migrations"
for f in supabase/migrations/*.sql; do
  run "$f"
  # Idempotency: every migration must survive a second run.
  run "$f"
done

echo "RLS tests"
psql_q -d "$DB" -f supabase/tests/rls.sql
