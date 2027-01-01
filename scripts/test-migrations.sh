#!/usr/bin/env bash
set -euo pipefail
# This script deliberately uses only the local CI service, with a fixed disposable database.
export PGHOST=127.0.0.1 PGPORT=5432 PGDATABASE=library_validation PGUSER=postgres PGPASSWORD=local_fixture_only
psql -v ON_ERROR_STOP=1 -f tests/fixtures/circulation-schema.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261227030000_add_shared_appearance_layout.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261227031500_atomic_circulation.sql
psql -v ON_ERROR_STOP=1 -f tests/fixtures/circulation-checks.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20270101030143_library_preferences_and_ai_metrics.sql
psql -v ON_ERROR_STOP=1 -f tests/fixtures/v89-preferences-checks.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20270101074100_inventory_filter_presets.sql
psql -v ON_ERROR_STOP=1 -f tests/fixtures/v810-preset-checks.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20270101081500_search_shortcuts.sql
psql -v ON_ERROR_STOP=1 -f tests/fixtures/v811-shortcuts-checks.sql
psql -v ON_ERROR_STOP=1 -f tests/fixtures/v813-workspace-schema.sql
psql -v ON_ERROR_STOP=1 -f supabase/migrations/20270101132000_workspace_analytics_archive_reservations.sql
psql -v ON_ERROR_STOP=1 -f tests/fixtures/v813-workspace-checks.sql
# Hold the first transaction open while a second session attempts the same physical copy.
psql -v ON_ERROR_STOP=1 -c "begin;set local role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);select public.library_lend_copy_atomic('fixture-3','First',current_date,current_date+14);select pg_sleep(2);commit;" > /tmp/library-first-loan.log &
first_pid=$!
sleep 0.5
if psql -v ON_ERROR_STOP=1 -c "begin;set local role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);select public.library_lend_copy_atomic('fixture-3','Second',current_date,current_date+14);commit;" >/tmp/library-second-loan.log 2>&1; then
 echo "Concurrent second checkout was incorrectly accepted"; exit 1
fi
wait "$first_pid"
test "$(psql -At -c "select count(*) from public.library_loans where book_record_id='fixture-3' and status='Borrowed'")" = 1
test "$(psql -At -c "select book_status from public.library_books where record_id='fixture-3'")" = Borrowed
echo "Concurrent lending checks passed."
