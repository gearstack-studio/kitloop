# FEAT-04 return (FR-12): TDD and verification evidence

**Current state: contract r2** (approved and merged, #107 → `e05d40a`). The r2 section below supersedes the r1 results for every changed requirement. The r1 history is kept unchanged.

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

## r2: approved contract, then RED, then GREEN (review on #108)

| Step | Commit | What | Result |
| --- | --- | --- | --- |
| Contract r2 | `30cc636`, approved and merged `e05d40a` (2026-11-29) | SDS §5.5 lock order and re-check, injectable clock, `assetState`, new STS TS-04R-16 to 21 | yiiipunn APPROVED |
| Sync | `08d4abc` | Merge of `sprint-2-staging` (r2, #110 CI, #109, #106) into this branch; no history rewritten | — |
| RED | `708dc2b` | Tests only: r2 changes to `loan-return.test.ts` and `loan-return.test.tsx`, new `loan-return-clock.test.ts` | Server: **3 failed, 20 passed** (23). Client: **9 failed, 1 passed** (10). |
| GREEN | `c00479c` | `loan-return.ts` (Asset → Loan locks, authority and `returnedAt` re-checked under the locks, clock after the re-checks, `assetState`); `App.tsx` notice; `Loans.tsx` focus, Escape and Asset ID names | Server **181/181** (21 files); client **115/115** (13 files); server build, client lint, client build exit 0; E2E default suite **93 passed, 2 skipped** (spec 08 recordings, by design) |

**What failed in RED, and why.**
- **Server:** the 3 failures are exactly review findings F-1/F-2 (TS-04R-19: "the return never waited on the asset row lock") and F-3 (TS-04R-01/03: `assetState` undefined).
- **Server passes are expected:** TS-04R-05, 08, 16, 17 and 18 already passed on r1 code, as the reviewer's probes predicted. Those are characterization tests, not RED.
- **Client:** the 9 failures are all `Unable to find role="button" and name "Return Camera, CAM-01"`. The new Asset ID names (F-7) fail every lookup, which **masks** the behavioural assertions behind them. Separate evidence for those:
  - in a pre-check before the rename, only TS-04R-12 (retired: "stays retired", F-3) failed;
  - the focus and Escape test (F-4) is new behaviour that r1 lacks.

## Logs

| Log | Content |
| --- | --- |
| [feat04-return-red-server.log](feat04-return-red-server.log) | RED, API/DB and unit tests at `f1d8bc8`. Example failure: `TS-04R-01 … expected 404 to be 200`. |
| [feat04-return-red-client.log](feat04-return-red-client.log) | RED, client tests at `f1d8bc8`. Example failure: `Unable to find role="button" and name "Return Camera"`. |
| [feat04-return-green-server.log](feat04-return-green-server.log) | GREEN, full server suite at `e2bb22c`: 20 files, 174 passed, 0 failed, 0 skipped |
| [feat04-return-green-client.log](feat04-return-green-client.log) | GREEN, full client suite at `e2bb22c`: 13 files, 110 passed, 0 failed, 0 skipped |
| [feat04-return-green-static.log](feat04-return-green-static.log) | Server build (typecheck and compile), client lint, client build: all exit 0 |
| [feat04-return-r2-red-server.log](feat04-return-r2-red-server.log) / [client](feat04-return-r2-red-client.log) | r2 RED at `708dc2b` |
| [feat04-return-r2-green-server.log](feat04-return-r2-green-server.log) / [client](feat04-return-r2-green-client.log) | r2 GREEN at `c00479c`: full suites |
| [feat04-return-r2-green-static.log](feat04-return-r2-green-static.log) | r2 GREEN: server build, client lint and build |
| [feat04-return-r2-green-e2e.log](feat04-return-r2-green-e2e.log) | r2 GREEN: full default Playwright suite (Edge), fresh database |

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
| Browser journey | TS-04R-15 `e2e/tests/10-return-journey.spec.ts` (= FEAT-05 TS-05R-12) | E2E | **PASS** (added 2026-11-29): written by yiiipunn after #108 and #112 merged, merged by #114 (`0f8f1c0`). 6/6 locally, and 6/6 in DEV4952's independent run at `eec1670`. |

**r2 additions (all PASS at `c00479c`):**

| AC | Test | Level |
| --- | --- | --- |
| AC-04R-1/2 `assetState` | TS-04R-01, TS-04R-03 | API/DB |
| AC-04R-4 two custodians, loser code | TS-04R-05 | API/DB |
| AC-04R-6 authority re-check under the asset lock | TS-04R-19 | API/DB (lock held by a test transaction, waiter seen in `pg_stat_activity`) |
| AC-04R-7 Origin, CSRF, JSON codes | TS-04R-08 | API/DB |
| AC-04R-10 409 refreshes catalog; Keep loan; focus and Escape; 403/404/401 | TS-04R-13, TS-04R-20, TS-04R-21 | Client |
| AC-04R-11 custodian `returnCustodian` | TS-04R-16 | API/DB |
| AC-04R-12 borrower DTO = FEAT-05 §4 | TS-04R-17 | API/DB |
| AC-04R-13 injected clock | TS-04R-18 | DB (service) |

## Not run in this change

- The existing Playwright E2E specs 01–09 were not re-run locally for this change.
- **Correction (2026-11-29):** an earlier version of this file said CI "Build, test and Docker smoke" runs on this PR. That was wrong. `pull-request-ci.yml` and `e2e-quota.yml` trigger only for PRs into `sprint-1-staging` and `main`, so #108 has **no CI checks** (review M-4 on #107). #110 adds `sprint-2-staging` to the triggers. Until then, the evidence for this PR is the local logs listed above.
- **Release (added 2026-11-29):** FEAT-04 is released to `main` in `7028470`, tag `sprint-2` (#117). Production deployment and the #84 production verification (contract r2 §7) are **not done yet**. `LAB5_DEPLOY_ENABLED=false`, and they come with the Part E deploy (#105).
