#!/usr/bin/env bash
# FEAT-07 TS-14-14 (AC-14-2, NFR-05): create an asset through the API, restart the API process, and read it back.
# Every step is asserted: the script exits nonzero on the first failed check (review F-03 on #118).
#
# Usage, from anywhere in the repository:  bash artifacts/deliverable-2/part-c/feat07-restart-readback.sh
# Needs: Docker, Node.js 24 with npm (server dependencies installed: `cd server && npm ci`), curl and openssl.
# Safety (review F-02 on #118): uses a uniquely named container on a Docker-assigned loopback port, a fresh temp
# directory from mktemp, and a free API port. It stops only the API process it started and, on success or failure,
# removes only what it created. All values are synthetic and generated per run; nothing is written outside the temp
# directory and the throwaway container.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT/server"
fail() { echo "FAIL: $*"; exit 1; }
pass() { echo "ok: $*"; }

SUFFIX=$(openssl rand -hex 4)
CONTAINER_NAME="kl-ts1414-$SUFFIX"
TMP=$(mktemp -d)
CONTAINER=""
API_PID=""
cleanup() {
  if [ -n "$API_PID" ]; then kill "$API_PID" 2>/dev/null || true; wait "$API_PID" 2>/dev/null || true; fi
  if [ -n "$CONTAINER" ]; then docker rm -f "$CONTAINER" >/dev/null 2>&1 || true; fi
  rm -rf "$TMP"
}
trap cleanup EXIT

echo "# TS-14-14 restart readback — commit $(git rev-parse --short HEAD) — $(date -u +%Y-%m-%dT%H:%M:%SZ)"
PGPW=$(openssl rand -hex 16); PW=$(openssl rand -hex 12)
CONTAINER=$(docker run -d --name "$CONTAINER_NAME" -p 127.0.0.1::5432 -e POSTGRES_PASSWORD="$PGPW" -e POSTGRES_DB=kitloop_ts1414 postgres:17)
PGPORT=$(docker port "$CONTAINER" 5432/tcp | head -1 | sed 's/.*://')
[ -n "$PGPORT" ] || fail "no published PostgreSQL port"
for _ in $(seq 1 60); do docker exec "$CONTAINER" pg_isready -U postgres -d kitloop_ts1414 >/dev/null 2>&1 && break; sleep 1; done
docker exec "$CONTAINER" pg_isready -U postgres -d kitloop_ts1414 >/dev/null || fail "PostgreSQL did not become ready"
sleep 2
PORT=$(node -e 'const s=require("net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
export DATABASE_URL="postgresql://postgres:$PGPW@127.0.0.1:$PGPORT/kitloop_ts1414" APP_ORIGIN=http://localhost:5173 \
  SESSION_CSRF_SECRET=$(openssl rand -hex 32) PORT REQUEST_LIFECYCLE_WRITES=enabled
BASE="http://127.0.0.1:$PORT"

npx prisma generate >/dev/null 2>&1 || fail "prisma generate"
npx prisma migrate deploy >/dev/null 2>&1 || fail "prisma migrate deploy"
pass "fresh database migrated (container $CONTAINER_NAME)"
npm run build >/dev/null 2>&1 || fail "server build"
PW="$PW" node --input-type=module -e '
  const { pathToFileURL } = await import("node:url");
  const { prisma } = await import(pathToFileURL("dist/db.js").href);
  const { hashPassword } = await import(pathToFileURL("dist/password.js").href);
  await prisma.user.create({ data: { username: "ts1414.custodian", role: "CUSTODIAN", passwordHash: await hashPassword(process.env.PW) } });
  await prisma.$disconnect();' || fail "create synthetic custodian"
pass "synthetic custodian ts1414.custodian created"

start_api() {
  ( exec node dist/index.js ) > "$TMP/api.log" 2>&1 &
  API_PID=$!
  for _ in $(seq 1 60); do curl -sf "$BASE/api/health" >/dev/null 2>&1 && { pass "API process $API_PID started on port $PORT"; return; }; sleep 0.5; done
  tail -20 "$TMP/api.log" | sed "s/^/  api.log: /"
  fail "API did not become healthy"
}
stop_api() {
  kill "$API_PID" 2>/dev/null || fail "could not signal API process $API_PID"
  wait "$API_PID" 2>/dev/null || true
  API_PID=""
  for _ in $(seq 1 20); do curl -sf "$BASE/api/health" >/dev/null 2>&1 || { pass "API process stopped (health no longer answers)"; return; }; sleep 0.5; done
  fail "API still answering after stop"
}
login() {
  printf '{"username":"ts1414.custodian","password":"%s"}' "$PW" > "$TMP/login.json"
  local code; code=$(curl -s -o /dev/null -c "$TMP/cookies" -D "$TMP/headers" -w '%{http_code}' -H "Origin: $APP_ORIGIN" \
    -H 'Content-Type: application/json' --data-binary @"$TMP/login.json" "$BASE/api/auth/login")
  [ "$code" = 200 ] || fail "login returned $code"
  CSRF=$(grep -i '^x-csrf-token:' "$TMP/headers" | tr -d '\r' | awk '{print $2}')
  [ -n "$CSRF" ] || fail "no CSRF token after login"
  pass "login 200"
}
post_asset() {  # $1 = body file; prints the status, saves the body
  curl -s -o "$TMP/post.json" -w '%{http_code}' -b "$TMP/cookies" -H "Origin: $APP_ORIGIN" -H "X-CSRF-Token: $CSRF" \
    -H 'Content-Type: application/json' --data-binary @"$1" "$BASE/api/assets"
}
catalog_entry() {  # prints the JSON array of catalog items with the test Asset ID
  local code; code=$(curl -s -o "$TMP/catalog.json" -w '%{http_code}' -b "$TMP/cookies" "$BASE/api/assets")
  [ "$code" = 200 ] || fail "GET /api/assets returned $code"
  node -e 'const items=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(JSON.stringify(items.filter(a=>a.assetId==="KL-TS1414-001")))' "$TMP/catalog.json"
}
EXPECTED='[{"assetId":"KL-TS1414-001","name":"Restart camera","category":"Camera","description":"Synthetic restart readback asset","available":true}]'

printf '%s' '{"assetId":"KL-TS1414-001","name":"Restart camera","category":"Camera","description":"Synthetic restart readback asset"}' > "$TMP/asset.json"
printf '%s' '{"assetId":"KL-TS1414-001","name":"Duplicate","category":"Camera","description":"Must be refused"}' > "$TMP/dup.json"

start_api
login
code=$(post_asset "$TMP/asset.json"); [ "$code" = 201 ] || fail "create returned $code: $(cat "$TMP/post.json")"
node -e 'const b=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const want=JSON.parse(process.argv[2])[0];
  if(JSON.stringify(b)!==JSON.stringify(want)){console.error("unexpected DTO",JSON.stringify(b));process.exit(1)}' "$TMP/post.json" "$EXPECTED" \
  || fail "create DTO differs from the contract"
pass "create 201 with the exact catalog DTO: $(cat "$TMP/post.json")"
before=$(catalog_entry); [ "$before" = "$EXPECTED" ] || fail "catalog before restart: $before"
pass "catalog before restart: $before"

stop_api
start_api
login
after=$(catalog_entry); [ "$after" = "$EXPECTED" ] || fail "catalog after restart: $after"
pass "catalog after restart (new process, new session): $after"

code=$(post_asset "$TMP/dup.json"); [ "$code" = 409 ] || fail "duplicate returned $code"
node -e 'const b=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));
  if(b.error?.code!=="ASSET_ID_TAKEN"||b.error?.fields?.assetId!=="This Asset ID already exists"){console.error(JSON.stringify(b));process.exit(1)}' "$TMP/post.json" \
  || fail "duplicate error body differs"
pass "duplicate after restart: 409 $(cat "$TMP/post.json")"
again=$(catalog_entry); [ "$again" = "$EXPECTED" ] || fail "catalog changed after the rejected duplicate: $again"
pass "state unchanged after the rejected duplicate"

stop_api
echo "TS-14-14 PASS"
