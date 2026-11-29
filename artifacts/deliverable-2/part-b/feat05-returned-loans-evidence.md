# FEAT-05 returned-loan readback (FR-11): TDD and verification evidence

Contract: [`docs/sprints/sprint-2/FEAT-05-returned-loans.md`](../../../docs/sprints/sprint-2/FEAT-05-returned-loans.md) r1, merged in [#109](https://github.com/gearstack-studio/kitloop/pull/109) (`04f8056`, merged 2026-11-29 16:50 ICT, approved by DEV4952). Issue: #101 (Part B). Branch: `feature/101-fr11-returned-loans`, from `sprint-2-staging` `27322a5`.

## History: contract, then RED, then GREEN

The contract was reviewed and merged **before** the first test commit, so FR-11's returned portion follows contract → RED → GREEN (#101 AC-B1).

| Step | Commit | What | Result |
| --- | --- | --- | --- |
| Contract | `04f8056` (#109) | FEAT-05 contract r1: AC-05R-1..11, STS TS-05R-01..12, DoD | Merged before RED |
| RED | `ca6a327` | Tests only (see below) | Server: **3 RED, 5 PRES passing**. Client: **6 RED, 14 passing**. Server typecheck fails on the missing export. |
| GREEN | `ab021e4` | `borrowerLoanDto` allowlist, borrower routes, grouped My loans, CSS, TS-05R-07 script | Server **166/166**, client **111/111**, builds/lint exit 0, TS-05R-07 PASS, spec 09 **7/7**. Default E2E: 1 failure (see next row). |
| E2E fix | `b44f168` | `e2e/tests/03-access-control.spec.ts`: match the custodian "Active loans" heading exactly, and assert the custodian region is absent | Default E2E **93 passed, 2 skipped** |

### RED classification (`ca6a327`)

| Test | Class | Outcome at RED | Failure type |
| --- | --- | --- | --- |
| TS-05R-01, 02, 04, 05, 06 (API/DB) | PRES | 5 passed | — (existing behaviour, newly covered with returned-loan fixtures) |
| TS-05R-03 (unit, 3 cases) | RED | 3 failed | `TypeError: borrowerLoanDto is not a function`: the function does not exist. This is a **missing-function** failure, not a behavioural assertion. `tsc` also fails with TS2724. |
| TS-05R-08, 09, 10 (grouped view) | RED | 3 failed | Behavioural: `Unable to find … role "group" and name "Active loans (2)"`, etc. |
| TS-05R-10 (custodian panel unchanged) | PRES | passed | — |
| TS-05R-11 (error → Retry → groups) | PRES states, RED groups | failed | Behavioural: the groups are missing after a successful retry |
| TS-05R-11 (401 ends session) | PRES | passed | — |
| Updated existing borrower assertions (`loans-workflow` "My loans" empty list, `readable-names` borrower label) | Contract-driven change (AC-05R-8) | 2 failed | Behavioural: "No active loans." and "Mirrorless camera · Active" not yet rendered |

The RED commit also changes the borrower assertions in E2E specs 02 (L123) and 06 (L90) from `· ACTIVE` to `· Active`. Custodian assertions are unchanged everywhere.

**Missed in RED (disclosed):** spec 03 checked that a borrower has no heading named "Active loans". Playwright matches names by substring, so the contracted borrower heading "Active loans (0)" made it fail at GREEN ([37b log](feat05-logs/37b-green-playwright-default-retry.log)). The fix in `b44f168` matches the custodian heading exactly and adds a check that the custodian region is absent, so a leaked custodian panel still fails the test. No assertion was removed.

## Executed tests (logs in [`feat05-logs/`](feat05-logs/))

Environment:
- Windows 11, Node 24.19.0.
- PostgreSQL 17 in an isolated Docker container on tmpfs (127.0.0.1:55108). The test DB was `kitloop_feat05_test`; the E2E DBs were created and dropped by the suite's own global setup.
- Playwright 1.64.1 Chromium.
- Synthetic data only. No production access.

| Log | Commit | Command | Result |
| --- | --- | --- | --- |
| [10](feat05-logs/10-red-server-targeted.log) | `ca6a327` | server `vitest run returned-loans*.ts` | 3 failed, 5 passed (exit 1) |
| [11](feat05-logs/11-red-client-targeted.log) | `ca6a327` | client `vitest run returned-loans loans-workflow readable-names` | 6 failed, 14 passed (exit 1) |
| [12](feat05-logs/12-red-server-typecheck.log) | `ca6a327` | server `npm run typecheck` | TS2724 (exit 2) |
| [30](feat05-logs/30-green-server-test.log) | `ab021e4` | server `npm test` | **166/166** (exit 0) |
| [31](feat05-logs/31-green-server-build.log) | `ab021e4` | server `npm run build` | exit 0 |
| [32](feat05-logs/32-green-client-test.log) | `ab021e4` | client `npm test` | **111/111** (exit 0) |
| [33](feat05-logs/33-green-client-lint.log), [34](feat05-logs/34-green-client-build.log) | `ab021e4` | client `npm run lint`, `npm run build` | exit 0, exit 0 |
| [35](feat05-logs/35-green-e2e-typecheck.log) | `ab021e4` | e2e `npm run typecheck` | exit 0 |
| [36](feat05-logs/36-ts05r07-restart-readback.log) | `ab021e4` | `npx tsx ../artifacts/deliverable-2/part-b/feat05-restart-readback.mjs` | **PASS** (exit 0) |
| [37](feat05-logs/37-green-playwright-default.log) | `ab021e4` | `npm run test:e2e:guarded` | **Environment failure**: `read ECONNRESET` in global setup, before any test ran (exit 1) |
| [37b](feat05-logs/37b-green-playwright-default-retry.log) | `ab021e4` | same, retried | 92 passed, **1 failed** (spec 03, see above), 2 skipped |
| [38](feat05-logs/38-green-playwright-quota.log) | `ab021e4` | `npm run test:e2e:quota` | **7/7** |
| [39](feat05-logs/39-playwright-default-b44f168.log) | `b44f168` | `npm run test:e2e:guarded` | **93 passed, 2 skipped** (the evidence-only recordings), UAT evidence guard PASS |

Counts match the base: `sprint-2-staging` has 158 server and 105 client tests. FEAT-05 adds 8 server and 6 client tests.

## After FEAT-04 merged: staging merge `94f48de`

#108 (FEAT-04) merged into `sprint-2-staging` at `552e0c6`. This branch merged it in at `94f48de`, with no rebase and no history rewrite.

- **D-6 conflict in `client/src/components/Loans.tsx`:** FEAT-04's `ReturnLoan` is kept unchanged and rendered through `LoanRecord`'s `action` slot on the custodian path.
- **Contract-driven label update:** FEAT-04's TS-04R-14 waited for the borrower text `Camera · ACTIVE`, which is now `Camera · Active` (AC-05R-8). Its no-Return-control assertions are unchanged.

| Log | Tree | Result |
| --- | --- | --- |
| [60](feat05-logs/60-merge-server-test.log) | merged | server **189/189** |
| [61](feat05-logs/61-merge-client-test.log) | merged, before the TS-04R-14 update | client 1 failed (TS-04R-14 label), 120 passed |
| [61b](feat05-logs/61b-merge-client-test.log) | merged | client **121/121** |
| [62](feat05-logs/62-merge-server-build.log), [63](feat05-logs/63-merge-client-lint.log), [64](feat05-logs/64-merge-client-build.log) | merged | exit 0 ×3 |
| [65](feat05-logs/65-merge-e2e-default.log) | merged | default E2E 92 passed, 2 skipped, **1 failed**: `08-landing-animation` "20 s observation", 88 frames vs > 100 (timing, unrelated to loans) |
| [65b](feat05-logs/65b-merge-e2e-spec08-rerun.log) | merged | spec 08 alone: 12 passed, 2 skipped |
| [66](feat05-logs/66-merge-e2e-quota.log) | merged | spec 09 **7/7** |

## Review follow-up on #112: tie-break for equal return times

DEV4952's review (minor 1) asked for an explicit `id` tie-break when two loans have the same `returnedAt`.

The branch also has a reconciliation merge, `45d4ec7`: DEV4952 merged `sprint-2-staging` in parallel (`56ffc96`) with the same D-6 resolution. DEV4952's version of `Loans.tsx` and `loan-return.test.tsx` was kept.

| Step | Commit | Result |
| --- | --- | --- |
| RED | `36acdfa` | new TS-05R-08 tie-break case fails: [70](feat05-logs/70-red-tiebreak.log) (1 failed, 6 passed) |
| GREEN | `0eab379` | client **122/122** [71](feat05-logs/71-green-client-test.log); lint/build exit 0 [73](feat05-logs/73-client-lint.log), [74](feat05-logs/74-client-build.log) |
| Server | `0eab379` | [72](feat05-logs/72-green-server-test.log): 1 **timeout** (5 s) in `borrowing-quota` TC01–03 while running concurrently with the client suite. No server code changed. Re-run alone: **189/189** [72b](feat05-logs/72b-green-server-test-alone.log) |

## AC to executed test

| AC | Test | Level | Result |
| --- | --- | --- | --- |
| AC-05R-1 own active and returned loans; statuses, `returnedAt`, `returnCustodianId` | TS-05R-01 | API/DB | PASS |
| AC-05R-2 values equal the stored rows | TS-05R-01 | API/DB | PASS |
| AC-05R-3 exact §4 key set, no names | TS-05R-02 (API), TS-05R-03 (allowlist unit) | API/DB, unit | PASS |
| AC-05R-4 foreign active/returned absent; 404 ×4 | TS-05R-04 | API/DB | PASS |
| AC-05R-5 anonymous 401, custodian 403 | TS-05R-05 | API/DB | PASS |
| AC-05R-6 restart readback | TS-05R-07 | System (API process restart, same DB) | PASS |
| AC-05R-7 before/at/after `dueAt`, no overdue | TS-05R-06 | API/DB | PASS |
| AC-05R-8 two groups, labels, return time, order, empty messages | TS-05R-08, 09 | Client | PASS |
| AC-05R-9 no person name / custodian ID; custodian panel unchanged | TS-05R-10 | Client | PASS |
| AC-05R-10 loading, error + Retry, 401 | TS-05R-11, `loans-workflow` | Client | PASS |
| AC-05R-11 E2E return journey | TS-05R-12 `e2e/tests/10-return-journey.spec.ts` | E2E | **Not written yet**: blocked by D-4 until FEAT-04 (#108) is approved and merged |

## Deviations and limits

- **TS-05R-07** restarts the API process, not `docker compose restart api` as the STS says. The property tested is the same: nothing is held in API memory, and the data is read back from the same PostgreSQL DB. The script also checks the second-borrower 404 and the custodian 403 after the restart.
- **D-6 (shared `Loans.tsx`):** resolved in `94f48de` after #108 merged (see above).
- **CI:** #110 is merged, so this PR's checks run on GitHub. `sprint-2-staging` still has no branch protection (an admin setting).
- **Production verification** (contract §9) follows the Sprint 2 release (#105).

## AI assistance

The tests, implementation, evidence script and this record were written by an AI assistant (Claude Code), working under the direction of yiiipunn (FEAT-05 owner) and with their authorization. Every result above comes from the linked logs at the stated commits. The independent teammate review is DEV4952's (contract §9).
