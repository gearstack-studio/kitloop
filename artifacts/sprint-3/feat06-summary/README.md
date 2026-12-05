# FEAT-06 inventory summary (FR-17, BR-05): RED/GREEN evidence, issue #126

Contract: `docs/sprints/sprint-3/sprint-3-contracts.md` §4, with status and the decisions §4 left open in r1.6 §6.4. Branch `feature/126-fr17-inventory-summary`, PR #137, from `sprint-3-staging` `788ccc5`.
Environment: Windows 11, Node 26.13.1, PostgreSQL 17 (dedicated test database and a throwaway e2e database), Playwright Chromium. Run Vitest from `C:\` (upper case; see the README "Windows note").

## Commits
| Step | Commit | Content |
|---|---|---|
| RED | `40e454b` | Tests only: `server/tests/inventory-summary.test.ts` (TS-17-01 to 03), `client/tests/inventory-summary.test.tsx` (TS-17-04), `e2e/tests/15-inventory-summary.spec.ts` (TS-17-05, fixture `KL-S3-SUM-001`); a summary answer added to 10 existing client HTTP mocks |
| GREEN | `6d4324f` | `inventorySummary()` and `GET /api/inventory/summary`; `InventorySummary.tsx`, `App.tsx`, `App.css`; one `getByText('Checked out')` in `checkout-workflow.test.tsx` scoped to the catalog |
| Staging merge | `8470a59` | `sprint-3-staging` `1fe039d` (FR-16, PR #133); conflicts in `domain.ts`, `App.tsx` and `App.css` resolved by keeping both sides |
| Review RED | `test(inventory): RED for PR #137 review F-02` | client test: a refresh keeps the counts and sets `aria-busy` |
| Review GREEN | the commit that adds this README | `refreshData` marks the summary busy; contract r1.6 §6.4 (F-01); this README (F-03) |

## Logs (`logs/`)
| Log | Commit | Command | Result |
|---|---|---|---|
| `10-red-server-targeted.log` | `40e454b` | `server: npm test -- tests/inventory-summary.test.ts` | 3 failed (404: endpoint missing) |
| `11-red-client-full.log` | `40e454b` | `client: npx vitest run` | 3 failed (no "Inventory summary" region), 142 passed; the borrower case already passes (PRES) |
| `12-red-e2e-spec15.log` | `40e454b` | `e2e: npx playwright test tests/15-inventory-summary.spec.ts` | step 1 failed (no panel), 3 did not run (serial) |
| `21-green-client-full.log` | `6d4324f` | `client: npx vitest run` | 18 files, 145 passed |
| `22-green-e2e-spec15.log` | `6d4324f` | `e2e: npx playwright test tests/15-inventory-summary.spec.ts` | 4 passed |
| `30-server-full.log` | `6d4324f` | `server: npm test` (includes the targeted GREEN run; there is no separate targeted log) | 267 passed, 1 failed: the #131 bootstrap concurrency test, fixed in PR #136 |
| `31-server-build.log`, `33-client-lint.log`, `34-client-build.log`, `35-e2e-typecheck.log` | `6d4324f` | `npm run build`, `npm run lint`, `npm run build`, `npx tsc --noEmit -p .` | exit 0 |
| `36-playwright-default.log` | `6d4324f` | `e2e: npm run test:e2e` | 114 passed, 2 skipped (spec 08 recordings, by design) |
| `37-playwright-quota.log` | `6d4324f` | `e2e: npm run test:e2e:quota` | spec 09: 7 passed |
| `40-merge-client-full.log` | `8470a59` | `client: npx vitest run` | 19 files, 153 passed |
| `41`, `42`, `44`, `45` (`merge-*`) | `8470a59` | client lint, client build, server build, e2e typecheck | exit 0 |
| `43-merge-server-full.log` | `8470a59` | `server: npm test` | 272 passed, 1 failed (#131 again; the reviewer's run on the same commit passed 273/273) |
| `46-merge-playwright-default.log` | `8470a59` | `e2e: npm run test:e2e` | 119 passed, 2 skipped (specs 14 and 15 included) |
| `47-merge-playwright-quota.log` | `8470a59` | `e2e: npm run test:e2e:quota` | spec 09: 7 passed |
| `50-review-red-client-summary.log` | review RED | `client: npx vitest run tests/inventory-summary.test.tsx` | 1 failed (`aria-busy` stays `false` during the refresh), 4 passed |
| `51-review-green-client-summary.log` | review GREEN | same | 5 passed |
| `52-review-client-full.log` | review GREEN | `client: npm test` | 19 files, 154 passed |
| `53-review-client-lint.log`, `54-review-client-build.log`, `55-review-e2e-typecheck.log` | review GREEN | `npm run lint`, `npm run build`, `npx tsc --noEmit -p .` | exit 0 |
| `56-review-playwright-default.log` | review GREEN | `e2e: npm run test:e2e` | 119 passed, 2 skipped (spec 08 recordings, by design) |
| `57-review-playwright-quota.log` | review GREEN | `e2e: npm run test:e2e:quota` | spec 09: 7 passed |
