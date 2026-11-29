# FEAT-04 return (FR-12): TDD and verification evidence

Contract: [`docs/sprints/sprint-2/FEAT-04-return.md`](../../../docs/sprints/sprint-2/FEAT-04-return.md) (r1). Issues #84, #101. Branch `feature/84-fr12-return` from `sprint-2-staging` `69d4963`. Run on 2026-11-29 with Docker compose test services (PostgreSQL 17, synthetic data only).

## History: contract, then RED, then GREEN

**Sequencing deviation (review M-5 on #107):** these r1 commits came within minutes of the r1 contract, and #107 and #108 were opened together, before any review. So the r1 rule "contract reviewed before RED" was **not met**. The contract was revised to r2 (`30cc636`) after review. The r2 changes get their own test-first RED and GREEN commits on this branch after r2 is approved. The r1 commits below are kept unchanged.

| Step | Commit | What | Result |
| --- | --- | --- | --- |
| Contract | `518fa89` | FEAT-04 return contract r1: AC-04R-1..10, STS TS-04R-01..15, DoD | Written before any test or code |
| RED | `f1d8bc8` | Tests only: `server/tests/loan-return.test.ts`, `loan-return-unit.test.ts`, `client/tests/loan-return.test.tsx` | Server: **10 failed, 1 passed** (11 API tests); the unit file fails to import `loan-return.js`. Client: **4 failed, 1 passed** (5). |
| GREEN | `e2bb22c` | `server/src/loan-return.ts`, route in `domain.ts`, `returnCustodian` in the custodian DTO, Return control in `Loans.tsx` and `App.tsx` | Server **174/174** (20 files); client **110/110** (13 files); server build, client lint and client build exit 0 |

The RED run passed for two tests, and both passes are expected:
- **TS-04R-07** (unknown, foreign or malformed loan ID gets 404). Before the route existed, every path 404'd. After GREEN, the test checks the scoped 404.
- **TS-04R-14** (a borrower sees no Return control). This is true before and after the change. It guards against the control leaking to borrowers.

How RED was run: the server-test image typechecks while it builds, so the missing module stops it at compile time. To show real assertion failures, the RED server tests ran inside the unchanged base server image (`69d4963`, whose server source is identical to `f1d8bc8`), with the three new test files mounted in. The client RED ran in the normal `client-test` service.

## Logs

| Log | Content |
| --- | --- |
| [feat04-return-red-server.log](feat04-return-red-server.log) | RED, API/DB and unit tests at `f1d8bc8`. Example failure: `TS-04R-01 … expected 404 to be 200`. |
| [feat04-return-red-client.log](feat04-return-red-client.log) | RED, client tests at `f1d8bc8`. Example failure: `Unable to find role="button" and name "Return Camera"`. |
| [feat04-return-green-server.log](feat04-return-green-server.log) | GREEN, full server suite at `e2bb22c`: 20 files, 174 passed, 0 failed, 0 skipped |
| [feat04-return-green-client.log](feat04-return-green-client.log) | GREEN, full client suite at `e2bb22c`: 13 files, 110 passed, 0 failed, 0 skipped |
| [feat04-return-green-static.log](feat04-return-green-static.log) | Server build (typecheck and compile), client lint, client build: all exit 0 |

## AC to executed test

| AC | Test (STS) | Level | Result at `e2bb22c` |
| --- | --- | --- | --- |
| AC-04R-1 valid return, one time and actor | TS-04R-01 (two cases: the custodian who checked it out, and a colleague assigned to the same asset) | API/DB | PASS |
| AC-04R-2 availability recovers; retired stays retired | TS-04R-02, TS-04R-03 | API/DB | PASS |
| AC-04R-3 repeated return gives 409, state unchanged | TS-04R-04 | API/DB | PASS |
| AC-04R-4 concurrent returns: exactly one wins | TS-04R-05 | API/DB | PASS |
| AC-04R-5 borrower 403, anonymous 401 | TS-04R-06 | API/DB | PASS |
| AC-04R-6 foreign, unknown or malformed ID gives 404 | TS-04R-07 | API/DB | PASS |
| AC-04R-7 CSRF 403, body keys 400, oversized 413 | TS-04R-08, TS-04R-11 | API/DB, unit | PASS |
| AC-04R-8 DB failure rolls back; retry succeeds | TS-04R-09 (trigger on `UPDATE "Loan"`) | API/DB | PASS |
| AC-04R-9 readback: active list, borrower RETURNED, request CHECKED_OUT | TS-04R-10 | API/DB | PASS |
| AC-04R-10 custodian Return UI, 409 handling, no borrower control | TS-04R-12, TS-04R-13, TS-04R-14 | Client (jsdom, mocked HTTP) | PASS |
| Browser journey | TS-04R-15 `e2e/tests/10-return-journey.spec.ts` | E2E | **Not run yet.** It belongs to FEAT-05 (yiiipunn) and runs after this PR merges. |

## Not run in this change

- The existing Playwright E2E specs 01–09 were not re-run locally for this change.
- **Correction (2026-11-29):** an earlier version of this file said CI "Build, test and Docker smoke" runs on this PR. That was wrong. `pull-request-ci.yml` and `e2e-quota.yml` trigger only for PRs into `sprint-1-staging` and `main`, so #108 has **no CI checks** (review M-4 on #107). #110 adds `sprint-2-staging` to the triggers. Until then, the evidence for this PR is the local logs listed above.
- No production deployment. That comes with the Sprint 2 release in Part E (#105).
