# FEAT-07 edit and retire (FR-15, BR-13, BR-05): RED/GREEN evidence, issue #125

Contract: `docs/sprints/sprint-3/sprint-3-contracts.md` §2 (r1.1; status and open decisions in r1.3 §6.2). Branch `feature/125-fr15-edit-retire`, based on `sprint-3-staging` `93c0964` (PR #130 merge; same tree as `ccb240a`).
Environment: Windows 11, Node 26.13.1, PostgreSQL 16 (disposable Docker test database), Playwright Chromium.

| Log | Commit | Command | Result |
| --- | --- | --- | --- |
| `10-red-server-targeted.log` | `189ebba` (RED, tests only) | `server: npx vitest run tests/asset-maintenance.test.ts tests/auth.test.ts` | 11 failed / 22 passed. TS-15-01 (all-fields, trim, DTO), TS-15-02 to 06 and the inventory list fail as expected. The partial-edit, empty-body and access cases already pass (PRES) |
| `11-red-client-full.log` | `189ebba` | `client: npx vitest run` | the new file fails to import `components/Inventory` (not yet written); the other 16 files, 132 tests, pass with the added inventory mock line |
| `12-red-e2e-spec13.log` | `189ebba` | `e2e: npx playwright test tests/13-asset-edit-retire.spec.ts` | step 1 passes; step 2 fails (no "My inventory" panel); 3 did not run (serial) |
| `30-green-server-test.log` | GREEN | `server: npx vitest run` (full suite) | 263 passed / 1 failed. The failure is `bootstrap.test.ts` "serializes concurrent reruns": the known local-environment timeout tracked in #131, unrelated to FR-15 |
| `31-green-server-build.log` | GREEN | `server: npm run build` | exit 0 |
| `32-green-client-test.log` | GREEN | `client: npx vitest run` | 140 passed |
| `33-green-client-lint.log` / `34-green-client-build.log` | GREEN | `client: npm run lint` / `npm run build` | exit 0 / exit 0 |
| `36-green-playwright-default.log` | GREEN | `e2e: npx playwright test` | 109 passed, 2 skipped (spec 08 evidence-only, by design), **1 failed**: spec 08 "20 s observation" counted 99 animation frames, but more than 100 are required. This is timing on the landing page, which this branch does not touch, and the machine was also running other work. Spec 13 (TS-15-08) passed 5/5 |
| `36b-playwright-spec08-rerun.log` | GREEN | `e2e: npx playwright test tests/08-landing-animation.spec.ts` | 12 passed, 2 skipped (spec 08 rerun alone) |
| `37-green-playwright-quota.log` | GREEN | `e2e: npx playwright test -c playwright.quota.config.ts` | 7 passed (CR-01 spec 09 regression) |

Stability: `server/tests/asset-maintenance.test.ts`, including both x10 concurrency tests, also passed 3 more times in a row (14/14 each) before the full run.

Test changes outside the new files: nine existing client tests with strict fetch mocks answer the new custodian `GET /api/inventory/assets` with `[]` (RED commit). No assertion was changed.

## Review fixes (PR #132, yiiipunn review 6189075919)

| Log | Commit | Command | Result |
| --- | --- | --- | --- |
| `40-review-f04-red.log` | `9967823` (RED, test only) | `server: npx vitest run tests/asset-maintenance.test.ts -t "F-04"` | 1 failed: expected `ASSET_UNAVAILABLE`, received `CHECKOUT_CONFLICT` (deterministic: a test transaction holds the asset lock and retires while the checkout waits) |
| `41-review-editfocus-red.log` | before the fix (uncommitted test) | `client: npx vitest run tests/asset-maintenance.test.tsx` | 1 failed: focus stays on `<body>` when the edit form opens |
| `50-review-server-test.log` | review GREEN | `server: npx vitest run` | 264 passed / 1 failed (#131 bootstrap timeout, unrelated) |
| `51-review-server-build.log` | review GREEN | `server: npm run build` | exit 0 |
| `52-review-client-test.log` | review GREEN | `client: npx vitest run` | 141 passed |
| `53-review-client-lint.log` / `54-review-client-build.log` | review GREEN | `client: npm run lint` / `npm run build` | exit 0 / exit 0 |
| `55-review-f05-mobile-measure.log` | review GREEN | Chromium measurement of one inventory record | Edit button 172px → 27px at 375/320px; 1280px unchanged |
| `56-review-playwright-default.log` | review GREEN | `e2e: npx playwright test` | 110 passed, 2 skipped (by design), 0 failed; spec 13 5/5 |
| `57-review-playwright-quota.log` | review GREEN | `e2e: npx playwright test -c playwright.quota.config.ts` | 7 passed |

F-01 (migration rollback note) and F-02 (request-vs-retire explanation) are documentation fixes: the migration header, `asset-maintenance.ts`, `borrow-requests.ts` and contract r1.4 §6.2. The migration's SQL statement is unchanged; only its comment header changed. It has never been applied outside local and test databases.
