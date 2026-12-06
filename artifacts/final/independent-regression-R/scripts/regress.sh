#!/bin/bash
# Independent full regression on final release R = 4531801 (main, #139 merge). yiiipunn, 2026-12-06.
R=/d/SWE_Project/reviews/final-R; X=$R/scripts/run.sh
$X 10-server-full server npm test
$X 11-server-build server npm run build
$X 20-client-full client npx vitest run
$X 21-client-lint client npm run lint
$X 22-client-build client npm run build
$X 30-e2e-typecheck e2e npm run typecheck
sleep 15
E2E_DB_NAME=kitloop_e2e_final_r E2E_API_PORT=3182 E2E_WEB_PORT=5282 $X 31-playwright-default e2e npx playwright test
sleep 15
E2E_DB_NAME=kitloop_e2e_final_rq E2E_API_PORT=3183 E2E_WEB_PORT=5283 $X 32-playwright-quota e2e npx playwright test -c playwright.quota.config.ts
echo ALL DONE
