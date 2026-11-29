# TS-14-14 restart readback: create an asset through the API, restart the API process, read the catalog back.
set -e
cd /c/SE/kitloop-103r/server
export PATH=/c/SE/.tools/node-v24.22.3-win-x64:$PATH
T=/c/SE/.tools/ts1414-tmp; mkdir -p $T
echo "# TS-14-14 restart readback — commit $(git rev-parse --short HEAD) — $(date -u +%Y-%m-%dT%H:%M:%SZ)"
PGPW=$(openssl rand -hex 16); PW=$(openssl rand -hex 12)
docker rm -f kl-ts1414-pg >/dev/null 2>&1 || true
docker run -d --name kl-ts1414-pg -p 55436:5432 -e POSTGRES_PASSWORD=$PGPW -e POSTGRES_DB=kitloop_ts1414 postgres:17 >/dev/null
export DATABASE_URL=postgresql://postgres:$PGPW@localhost:55436/kitloop_ts1414 APP_ORIGIN=http://localhost:5173 SESSION_CSRF_SECRET=$(openssl rand -hex 32) PORT=3114 REQUEST_LIFECYCLE_WRITES=enabled
[ -d node_modules/.prisma/client ] || { npm ci --no-audit --no-fund --loglevel=error >/dev/null; }
npx prisma generate >/dev/null 2>&1
for i in $(seq 1 30); do docker exec kl-ts1414-pg pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1; done; sleep 2
npx prisma migrate deploy >/dev/null 2>&1 && echo "migrations applied (fresh database)"
printf '%s\n' 'import { prisma } from "./src/db.js"; import { hashPassword } from "./src/password.js";' \
  'await prisma.user.create({ data: { username: "ts1414.custodian", role: "CUSTODIAN", passwordHash: await hashPassword(process.env.PW!) } });' \
  'await prisma.$disconnect(); console.log("synthetic custodian ts1414.custodian created");' > mkuser.ts
PW=$PW npx tsx mkuser.ts; rm mkuser.ts
printf '{"username":"ts1414.custodian","password":"%s"}' "$PW" > $T/login.json
printf '%s' '{"assetId":"KL-TS1414-001","name":"Restart camera","category":"Camera","description":"Synthetic restart readback asset"}' > $T/asset.json
printf '%s' '{"assetId":"KL-TS1414-001","name":"Dup","category":"Camera","description":"Dup"}' > $T/dup.json
start() { npx tsx src/index.ts > $T/api.log 2>&1 & API=$!; for i in $(seq 1 60); do curl -sf localhost:3114/health >/dev/null && break; sleep 0.5; done; echo "API process started"; }
stop() { kill $API 2>/dev/null || true; for p in $(netstat -ano | awk '/:3114 .*LISTENING/ {print $5}' | sort -u); do taskkill //F //PID $p >/dev/null 2>&1 || true; done; sleep 2; curl -sf localhost:3114/health >/dev/null && echo "API still up" || echo "API process stopped"; }
login() { curl -s -c $T/ck -D $T/hd -H "Origin: $APP_ORIGIN" -H "Content-Type: application/json" --data-binary @$T/login.json localhost:3114/api/auth/login -o /dev/null -w "login HTTP %{http_code}\n"; CSRF=$(grep -i '^x-csrf-token' $T/hd | tr -d '\r' | awk '{print $2}'); }
post() { curl -s -b $T/ck -H "Origin: $APP_ORIGIN" -H "X-CSRF-Token: $CSRF" -H "Content-Type: application/json" --data-binary @$1 -w "\n  -> HTTP %{http_code}\n" localhost:3114/api/assets; }
pick() { curl -s -b $T/ck localhost:3114/api/assets | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const m=JSON.parse(d).filter(a=>a.assetId==="KL-TS1414-001");console.log(JSON.stringify(m));if(process.argv[1]==="check")console.log(m.length===1&&m[0].available===true&&m[0].name==="Restart camera"?"TS-14-14 PASS: asset read back unchanged and available after the restart":"TS-14-14 FAIL")})' "$1"; }
start; login
echo '$ POST /api/assets {"assetId":"KL-TS1414-001","name":"Restart camera",...}'; post $T/asset.json
echo '$ GET /api/assets (before restart)'; pick
stop; start; login
echo '$ GET /api/assets (after restart, new session)'; pick check
echo '$ POST the same Asset ID again after restart'; post $T/dup.json
stop
docker rm -f kl-ts1414-pg >/dev/null; rm -rf $T; echo "cleaned up: container and temp files removed"
