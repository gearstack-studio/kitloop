#!/bin/bash
# Second pass on R 4531801 after fixing the setup error (prisma client generated at 04-server-prisma-generate).
# First-pass logs 10/11 (no Prisma client), 20 (timeout while prisma generate ran in parallel) and 31 (ECONNRESET
# before any test) are kept unchanged. Nothing in the repository, test timeouts or thresholds was changed.
R=/d/SWE_Project/reviews/final-R; X=$R/scripts/run.sh
$X 40-server-build server npm run build
$X 41-server-full server npm test
$X 42-client-full client npx vitest run
sleep 10
E2E_DB_NAME=kitloop_e2e_final_r2 E2E_API_PORT=3184 E2E_WEB_PORT=5284 $X 43-playwright-default e2e npx playwright test
echo PASS2 DONE
