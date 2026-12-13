#!/bin/bash
# R-01..R-03 (FR-10, NFR-05) and C-01..C-20 on R 4531801, as the D2 Part A re-run: disposable local DB, default flags.
set -u
W=/d/SWE_Project/kitloop-worktrees/final-R; J=$W/artifacts/deliverable-2/part-a/sprint1-continuity-journey.mjs
DB=kitloop_cont_final_r; export DATABASE_URL="postgresql://rv132@127.0.0.1:55132/$DB?schema=public"
export APP_ORIGIN=http://localhost:5300 PORT=3200 SESSION_CSRF_SECRET=$(openssl rand -hex 32)
export DEMO_BORROWER_PASSWORD=$(openssl rand -hex 12) DEMO_CUSTODIAN_PASSWORD=$(openssl rand -hex 12) API_BASE=http://localhost:3200
echo "# continuity on $(git -C $W rev-parse HEAD), $(date -Iseconds); db $DB (disposable), default flags"
docker exec kitloop-rv132-pg psql -U rv132 -d postgres -qc "DROP DATABASE IF EXISTS $DB WITH (FORCE)" -c "CREATE DATABASE $DB" || exit 3
cd $W/server && npx prisma migrate deploy 2>&1 | tail -1 && npm run -s db:seed 2>&1 | tail -1 || exit 4
start_api() { (npx tsx src/index.ts > /tmp/cont-api.log 2>&1 &); for i in $(seq 1 60); do curl -s -m 1 $API_BASE/api/health >/dev/null && return 0; sleep 0.5; done; echo "API did not start"; cat /tmp/cont-api.log; exit 5; }
stop_api() { powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3200 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id \$_.OwningProcess -Force }"; for i in $(seq 1 20); do curl -s -m 1 $API_BASE/api/health >/dev/null || { echo "API stopped"; return 0; }; sleep 0.5; done; echo "API still answering"; exit 6; }
start_api; echo "API started; version $(curl -s $API_BASE/api/version)"
cd $W/artifacts/deliverable-2/part-a && node $J journey; jr=$?
stop_api; cd $W/server && start_api; echo "API restarted (new process)"
cd $W/artifacts/deliverable-2/part-a && node $J readback; rr=$?
stop_api
docker exec kitloop-rv132-pg psql -U rv132 -d $DB -c 'select status, count(*) from "BorrowRequest" group by 1' -c 'select count(*) filter (where "returnedAt" is null) as active_loans, count(*) as loans from "Loan"'
docker exec kitloop-rv132-pg psql -U rv132 -d postgres -qc "DROP DATABASE IF EXISTS $DB WITH (FORCE)"
echo "journey exit=$jr readback exit=$rr"; [ $jr -eq 0 ] && [ $rr -eq 0 ]
