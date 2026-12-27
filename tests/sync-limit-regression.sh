#!/usr/bin/env bash
# Disposable local PostgreSQL only. No application credentials, no network listener.
set -euo pipefail
bin="$(find /usr/lib/postgresql -type f -name initdb | sort -V | tail -1 | xargs dirname)"
test -x "$bin/initdb"
export PATH="$bin:$PATH"
tmp="$(mktemp -d)"
cleanup() { pg_ctl -D "$tmp/data" -m fast stop >/dev/null 2>&1 || true; rm -rf "$tmp"; }
trap cleanup EXIT
initdb -D "$tmp/data" --auth=trust --no-locale >/dev/null
pg_ctl -D "$tmp/data" -l "$tmp/log" -o "-c listen_addresses='' -k $tmp -p 55439" -w start >/dev/null
export PGHOST="$tmp" PGPORT=55439 PGDATABASE=postgres
psql -X -v ON_ERROR_STOP=1 -f tests/sync-limit-fixture.sql
# Independent transactions compete for the same reservation.
pids=()
for i in {1..8}; do
  if (( i % 2 )); then q="SELECT public.permitir_sync_bank('manual')"; else q="SELECT public.permitir_sync_bank()"; fi
  psql -X -At -v ON_ERROR_STOP=1 -c "SET ROLE service_role" -c "$q" > "$tmp/result-$i" &
  pids+=("$!")
done
for pid in "${pids[@]}"; do wait "$pid"; done
test "$(grep -hxc t "$tmp"/result-* | awk '{s+=$1}END{print s}')" = 1
test "$(grep -hxc f "$tmp"/result-* | awk '{s+=$1}END{print s}')" = 7
test "$(psql -X -Atc 'SELECT count(*) FROM private.sync_bank_control')" = 1
echo 'PASS: concurrent calls, one accepted and seven rejected'
echo '8 PostgreSQL test groups passed'

# Reuse this disposable database, never Supabase.
psql -X -v ON_ERROR_STOP=1 -f tests/rls-fixture.sql
