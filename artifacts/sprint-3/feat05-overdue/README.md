# FEAT-05 overdue (FR-13, BR-12): RED/GREEN evidence, issue #124

Contract: `docs/sprints/sprint-3/sprint-3-contracts.md` §1 (r1.1; status r1.2). Branch `feature/124-fr13-overdue` from `sprint-3-staging` `a1bebd4`.
Environment: Windows 11, Node 26.13.1, PostgreSQL 16 (disposable Docker test database), Playwright Chromium.

| Log | Commit | Command | Result |
| --- | --- | --- | --- |
| `10-red-server-targeted.log` | `dffa42b` (RED, tests only) | `server: npx vitest run` overdue-unit, overdue, returned-loans(-unit), loan-return | 13 failed / 18 passed: TS-13-01..03 and the updated key-set tests fail as expected (`isOverdue is not a function`, no `overdue` key) |
| `11-red-client-targeted.log` | `dffa42b` | `client: npx vitest run tests/overdue.test.tsx` | 2 failed / 1 passed (TS-13-04 badge and order; the legacy no-flag case already passes) |
| `30-green-server-test.log` | GREEN | `server: npx vitest run` (full suite) | Tests  1 failed | 248 passed (249). The single failure is `bootstrap.test.ts` "serializes concurrent reruns": a pre-existing local-environment failure ("Unable to start a transaction in the given time"); it fails identically on the base with the FR-13 changes stashed, and is unrelated to loans |
| `31-green-server-build.log` | GREEN | `server: npm run build` (typecheck + tsc) | exit 0 |
| `32-green-client-test.log` | GREEN | `client: npx vitest run` (full suite) | Tests  132 passed (132) |
| `33-green-client-lint.log` | GREEN | `client: npm run lint` | exit 0 |
| `34-green-client-build.log` | GREEN | `client: npm run build` | exit 0 |
| `36-green-playwright-default.log` | GREEN | `e2e: npx playwright test` | 105 passed, 2 skipped (spec 08 evidence-only recordings, skipped by design); includes TS-13-05 (spec 12, 3/3) |
| `37-green-playwright-quota.log` | GREEN | `e2e: npx playwright test -c playwright.quota.config.ts` | 7 passed (CR-01 spec 09 regression) |

**TS-13-05 (e2e spec 12) has no RED log from this branch:** it was first committed in GREEN `e79a83f`. During review of PR #130, yiiipunn ran it on the RED commit `dffa42b`, where it failed because the badge was missing.

**Review follow-up (PR #130):** `38-review-server-targeted.log` reruns the FR-13 and FEAT-05 server tests after the review fixes, including the new `/loans/active` order assertion.

Test changes outside the new files (contract §1: the key set grows by exactly `overdue`):
- RED commit: `BORROWER_KEYS`/`KEYS` in TS-05R-02, TS-05R-03, TS-04R-17 gain `overdue`.
- GREEN commit (disclosed, not listed in the contract): TS-05R-06 checked "no overdue field"; it now checks `overdue === false` (AC-05R-7, AC-13-2). e2e spec 10 step 5 key set gains `overdue` and checks `false`.
