# FEAT-04 Return: Custodian returns an active loan (FR-12)

Status: **Contract r2, 2026-11-29**. r2 answers yiiipunn's review of r1 ([#107](https://github.com/gearstack-studio/kitloop/pull/107), M-1 to M-5, m-1 to m-9, S-1 to S-3). Issues: #84 (implementation), #101 (Deliverable 2 Part B). Owner: DEV4952. Reviewer: yiiipunn.

Baseline: `sprint-2-staging` at `69d4963` (Lab 7 CR-01 release; lifecycle writes and the borrowing quota are enabled in production). Branch: `feature/84-fr12-return`. Companion contract: FEAT-05 returned-loan readback (`FEAT-05-returned-loans.md`, yiiipunn, [#109](https://github.com/gearstack-studio/kitloop/pull/109)), which consumes the API defined here (§8).

| Rev | Date | Change |
| --- | --- | --- |
| r1 | 2026-11-29 (`518fa89`) | First contract |
| r2 | 2026-11-29 | Review of r1: SDS §5.5 lock order and re-validation (M-1); one injectable application clock (M-2); production verification in DoD (M-3); CI and branch-protection dependency (M-4); recorded sequencing deviation (M-5, §9); NFR mapping fixed; CSRF/Origin and JSON error codes; custodian DTO change on existing endpoints; borrower DTO fixed by reference to FEAT-05 §4; new STS TS-04R-16 to TS-04R-21 |

## 1. Scope and requirement alignment

| ID | Requirement (SRS) | How this feature satisfies it |
| --- | --- | --- |
| FR-12 | An authorized Custodian shall be able to return an active loan, recording the return time and making the asset available again. | `POST /api/loans/:id/return` closes the loan with the server return time and the acting custodian, and responds with the recomputed asset state. |
| BR-03 | Role-based access. | Only `CUSTODIAN` may return; borrowers get 403. |
| BR-05 | A custodian acts only on assets assigned to them. | Scope is checked before locking **and re-checked under the lock**; otherwise 404. |
| BR-07 | Return is valid only for an active loan. A successful return records one return time and closes the loan; a repeated return does not change it. | `returnedAt` re-read under the lock; conditional update `WHERE returnedAt IS NULL` with count = 1; a repeat gets 409 and both return fields are never overwritten. |
| BR-08 (return portion) | A successful return makes a non-retired asset available. Availability agrees with loan state. | Availability stays derived (`availability.ts`). The response carries `assetState`, recomputed inside the transaction: `AVAILABLE`, or `RETIRED` for a retired asset. |
| NFR-01, NFR-03 | Security; validation with usable errors. | Session, Origin (`FORBIDDEN_ORIGIN`), CSRF (`INVALID_CSRF`), strict body (`INVALID_JSON`, `VALIDATION_ERROR`, `PAYLOAD_TOO_LARGE`). |
| NFR-04 | Unexpected server errors are sanitized (srs.md:103). | A database failure gives `500 INTERNAL_ERROR` with no SQL, stack or trigger text (TS-04R-09). |
| NFR-05 | Persistence and constraints after restart (srs.md:104). | The return facts are stored on `Loan`, protected by the existing CHECK constraints, and read back after restart (TS-05R-07 in FEAT-05, §8). |
| NFR-06 (return portion) | Return commits its related state changes atomically. | One transaction; `returnedAt` and `returnCustodianId` are written together in one `UPDATE` (§2, rationale for TS-04R-09). |

RTM: TC-12 (authorized return, wrong role/scope, inactive loan, repeated return) and TC-20 (atomic return rollback). Out of scope: overdue (FR-13, Sprint 3), asset retirement endpoints, returning on behalf of another custodian, and undoing a return.

## 2. Feature SDS and workflow (SDS §5.5)

r2 follows `docs/sds-system-level.md` §5.5 ("lock asset then loan, and recheck the Custodian's authority and that `returnedAt` is null … return the closed loan and recomputed asset state") and the API row at L97 ("200 closed loan with return time and refreshed asset availability"). No SDS amendment is needed.

```
Custodian (Active loans panel) --Return--> confirm --POST /api/loans/:id/return (Origin + X-CSRF-Token, body {} or empty)-->
  API: requireAuth → requireRole(CUSTODIAN) → requireCsrf → recordId → returnInput(body) → returnLoan(custodianId, loanId, now)
    BEGIN (ReadCommitted)
      1. resolve:   SELECT assetId FROM Loan WHERE id = :id AND asset assigned to custodian   -- none → 404 (not authorization yet)
      2. lock:      SELECT … FROM "Asset" WHERE assetId = :assetId FOR UPDATE                 -- same order as checkout.ts:83-84
      3. lock:      SELECT … FROM "Loan"  WHERE id = :id FOR UPDATE
      4. recheck:   SELECT loan WHERE id = :id AND asset assigned to custodian (fresh read)   -- none → 404 (authority under the lock)
      5. recheck:   returnedAt IS NOT NULL                                                    -- 409 LOAN_ALREADY_RETURNED
      6. clock:     returnedAt := now()   (application clock, injectable; taken here, after locks and rechecks)
      7. write:     UPDATE "Loan" SET returnedAt, returnCustodianId WHERE id = :id AND returnedAt IS NULL  -- count ≠ 1 → 409
      8. derive:    assetState from Asset.retiredAt and the active-loan count (availability.ts)
    COMMIT
  ← 200 custodian loan DTO + assetState
UI: notice with the return time and assetState; refresh Active loans and the catalog.
Borrower later: GET /api/loans/mine shows the loan as RETURNED with returnedAt (FEAT-05).
```

- **Lock order:** `Asset` row first, then `Loan` row. Checkout already uses this order (asset, then request; `checkout.ts:83-84`), and retirement will too (SDS §4 invariant "Retirement takes the same asset-row lock as checkout/return"). So concurrent custody operations on one asset serialize and cannot deadlock against each other.
- **Re-validation:** the step-1 read only selects which asset row to lock. Authority (step 4) and `returnedAt` (step 5) are read **after** both locks. If the custodian loses the assignment while waiting for the lock, the result is 404.
- **Clock (M-2):** `returnedAt` comes from the same injectable application clock as checkout's `checkedOutAt` (`checkout.ts:75`, `now = () => new Date()`), taken at step 6. The database `now()` is not used. `Loan_return_after_checkout` stays the final guard: a clock earlier than `checkedOutAt` makes the update fail, and the transaction rolls back (TS-04R-18).
- **Exactly once:** the first successful return's `returnedAt` and `returnCustodianId` are never overwritten. A later or concurrent return waits on the loan lock, sees `returnedAt` set, and gets 409.
- **Atomicity rationale (m-7):** the return is a single `UPDATE` of one row, so the two return fields can't be half-written. The CHECK `Loan_return_actor_together` also rejects that state. TS-04R-09 still injects a failure to verify the sanitized 500, the unchanged state and a successful retry (TC-20).

States: `Loan` ACTIVE (`returnedAt` null) → RETURNED (`returnedAt` set). The transition is terminal. The `BorrowRequest` status stays `CHECKED_OUT`, because the request was fulfilled and the return belongs to the loan. Availability is not stored, so no inventory row is written.

## 3. UI, API and data definitions

### 3.1 New endpoint

`POST /api/loans/:id/return`. Requires an authenticated `CUSTODIAN`, an allowed `Origin`, and a valid session `X-CSRF-Token`. The body is empty or `{}`; the return time and actor are always assigned by the server.

**200 response:** the custodian loan DTO plus `assetState`:

| Key | Value after a return |
| --- | --- |
| `id`, `requestId`, `assetId`, `borrowerId`, `checkoutCustodianId` | unchanged IDs |
| `checkedOutAt`, `dueAt` | unchanged ISO-8601 UTC |
| `returnedAt` | server time from the application clock, ISO-8601 UTC |
| `returnCustodianId` | the acting custodian |
| `status` | `"RETURNED"` (derived) |
| `asset` | `{ assetId, name }` |
| `borrower`, `checkoutCustodian`, `returnCustodian` | `{ id, username }` (custodian-only, UAT-E03) |
| `assetState` | `"AVAILABLE"` or `"RETIRED"`, recomputed inside the transaction (SDS L97). Only on this response. |

### 3.2 Changes to existing endpoints (m-3)

| Endpoint | Change |
| --- | --- |
| `GET /api/loans/active` (custodian) | Each item gains `returnCustodian: null`; it is always null here, because returned loans are excluded. Returned loans no longer appear. |
| `GET /api/loans/:id` (custodian) | Gains `returnCustodian`: `{ id, username }` once returned, `null` while active. |
| `GET /api/loans/mine`, `GET /api/loans/:id` (borrower) | **No new key.** The key set is exactly FEAT-05 §4 (#109): `id`, `requestId`, `assetId`, `borrowerId`, `checkoutCustodianId`, `checkedOutAt`, `dueAt`, `returnedAt`, `returnCustodianId`, `status`, `asset`. No `borrower`, `checkoutCustodian` or `returnCustodian` object and no username (m-4). FEAT-04 never edits `borrowerLoanDetails`. The explicit borrower allowlist function is FEAT-05's change. |
| `GET /api/assets` | The returned asset shows `available: true` unless retired; a retired asset stays out of the catalog. |

### 3.3 Data

No schema change and no migration. Existing columns: `Loan.returnedAt` and `Loan.returnCustodianId`. Existing constraints:
- `Loan_one_active_per_asset`: partial unique index on `assetId` where `returnedAt IS NULL`;
- `Loan_return_after_checkout`: `returnedAt >= checkedOutAt`;
- `Loan_return_actor_together`: both return fields are null, or both are set.

**Known constraint (S-3):** `Loan_returnCustodianId_fkey` is `ON DELETE SET NULL` (baseline migration L131). That conflicts with `Loan_return_actor_together`, so deleting a user who returned a loan would fail. No user-deletion path exists, so FEAT-04 records this and does not change it.

### 3.4 UI

- The custodian "Active loans" panel gets a **Return** button per loan, labelled "Return <equipment name>".
- **Confirmation:** "Confirm return" posts; "Keep loan" cancels with no request. All buttons are disabled while a call is in flight.
- **Results:**

  | Response | UI |
  | --- | --- |
  | 200 | Notice "Return recorded: <equipment> returned <local time>", followed by "and available again" when `assetState` is `AVAILABLE`, or "the asset stays retired" when it is `RETIRED`. Loans and catalog refresh. |
  | 409 | The server message ("This loan was already returned. Refresh the active loans."). Loans and catalog refresh. |
  | 403 | "You do not have permission for this action." No state change in the UI. |
  | 404 | The safe server message ("Record not found"). No state change in the UI. |
  | 401 | The existing session-expiry handling. |

- Borrowers get no Return control. The borrower "My loans" presentation belongs to FEAT-05.

## 4. Validation, errors, boundaries and permissions

| Case | Result | State |
| --- | --- | --- |
| Anonymous | 401 `UNAUTHENTICATED` | unchanged |
| Borrower | 403 `FORBIDDEN` | unchanged |
| Disallowed or missing `Origin` | 403 `FORBIDDEN_ORIGIN` | unchanged |
| Missing or wrong `X-CSRF-Token` | 403 `INVALID_CSRF` | unchanged |
| Malformed or unknown loan ID | 404 `NOT_FOUND` | unchanged |
| Loan on an asset not assigned to this custodian, also when the assignment is removed while waiting for the lock | 404 `NOT_FOUND` (no disclosure) | unchanged |
| Body not valid JSON, or a JSON primitive such as `null`, `1` or `"x"` (strict `express.json`) | 400 `INVALID_JSON` (`api-error.ts:28`) | unchanged |
| Body is an array, or an object with any key | 400 `VALIDATION_ERROR` | unchanged |
| Body over 16 KB | 413 `PAYLOAD_TOO_LARGE` | unchanged |
| Loan already returned (repeat, or the concurrent loser) | 409 `LOAN_ALREADY_RETURNED` | the first `returnedAt` and `returnCustodianId` are kept |
| Database failure during the update | 500 `INTERNAL_ERROR`, sanitized | rolled back: loan ACTIVE, asset still unavailable |
| Retired asset with an active loan | 200, `assetState: "RETIRED"` | loan RETURNED, asset stays retired |

Boundaries:
- `returnedAt` is the application-clock instant at step 6. It must be ≥ `checkedOutAt`, and the DB CHECK enforces this.
- Return is allowed before, exactly at, or after `dueAt`, and stores the exact instant. Overdue rules are FR-13 (Sprint 3).
- Any custodian assigned to the asset may return it, even if a different custodian checked it out. `returnCustodianId` records who returned it.

**Test configuration (m-6):** server tests run with `REQUEST_LIFECYCLE_WRITES=enabled` and `BORROWING_QUOTA=enabled` (`server/vitest.config.ts:14`), as in production. The "new request after return" in AC-04R-2 uses a borrower with no `PENDING` request (P = 0 < 2) and no request for that asset, so the quota (BR-14) and duplicate-request rule (BR-10) don't interfere.

## 5. Acceptance criteria

- **AC-04R-1:** An assigned custodian returns an active loan and gets 200 with `status RETURNED`, `returnedAt` ≥ `checkedOutAt`, `returnCustodianId` = the actor and `assetState`. The row persists the same values. A custodian other than the checkout custodian may return it if assigned (S-1).
- **AC-04R-2:** After a return, `assetState` is `AVAILABLE`, the catalog shows the asset available, and a borrower with P = 0 can create a new request for it (201). A retired asset gives `assetState: "RETIRED"` and stays out of the catalog.
- **AC-04R-3:** Returning the same loan again gives 409 `LOAN_ALREADY_RETURNED`, and `returnedAt` and `returnCustodianId` are unchanged.
- **AC-04R-4:** Two simultaneous returns by **two different assigned custodians** give exactly one 200 and one 409 `LOAN_ALREADY_RETURNED`. The persisted `returnedAt` and `returnCustodianId` equal the 200 response's, and the loser changes nothing.
- **AC-04R-5:** A borrower gets 403 `FORBIDDEN` and an anonymous caller 401; nothing changes.
- **AC-04R-6:** An unassigned custodian, an unknown ID or a malformed ID gets 404. So does a custodian whose assignment is removed while the return waits for the asset lock. Nothing changes.
- **AC-04R-7:** A disallowed Origin gives 403 `FORBIDDEN_ORIGIN`. A missing or wrong CSRF token gives 403 `INVALID_CSRF`. Invalid JSON or a JSON primitive gives 400 `INVALID_JSON`. An array or any key gives 400 `VALIDATION_ERROR`, and over 16 KB gives 413. Nothing changes in any of these cases.
- **AC-04R-8:** If the database fails during the return, the response is a sanitized 500. The loan stays ACTIVE and the asset unavailable, and a retry succeeds.
- **AC-04R-9:** After a return, `/loans/active` excludes the loan, `/loans/mine` shows it RETURNED with `returnedAt`, and the request stays `CHECKED_OUT`.
- **AC-04R-10 (UI):**
  - The custodian sees a Return button per active loan.
  - Confirming posts with CSRF; "Keep loan" cancels with no request; buttons are disabled in flight.
  - 200 shows the return time and asset state and refreshes loans and the catalog. 409 shows the already-returned message and refreshes both. 403, 404 and 401 are handled as in §3.4.
  - Borrowers see no Return control.
- **AC-04R-11 (custodian DTO):** `/loans/active` items carry `returnCustodian: null`. The custodian `/loans/:id` of a returned loan carries `returnCustodian {id, username}` = the actor.
- **AC-04R-12 (borrower DTO unchanged):** after a return, the borrower `/loans/mine` items and `/loans/:id` have exactly the FEAT-05 §4 key set, with no person name or username.
- **AC-04R-13 (clock):** with an injected clock, returns before, exactly at, and after `dueAt` store exactly the injected instant. A clock earlier than `checkedOutAt` is rejected by the DB CHECK, and the transaction rolls back.

## 6. Software test specification (STS)

r1 tests TS-04R-01 to TS-04R-14 stay. Tests changed or added in r2 are marked **(r2)**.

| Test ID | Level | Input | Expected | AC | File |
| --- | --- | --- | --- | --- | --- |
| TS-04R-01 (r2) | API/DB | Assigned custodian, active loan, `POST …/return {}`; second case: the colleague who did not check it out | 200 RETURNED, `assetState AVAILABLE`; DB `returnedAt` ≥ `checkedOutAt` and equal to the response; `returnCustodianId` = actor | 1 | `server/tests/loan-return.test.ts` |
| TS-04R-02 | API/DB | After a return: GET `/api/assets`; new request by a P = 0 borrower | asset available; request 201 | 2 | same |
| TS-04R-03 (r2) | API/DB | Active loan on a retired asset, then return | 200, `assetState RETIRED`; asset still retired and not available | 2 | same |
| TS-04R-04 | API/DB | Return twice | second: 409 `LOAN_ALREADY_RETURNED`; DB values equal the first | 3 | same |
| TS-04R-05 (r2) | API/DB | Two different assigned custodians return concurrently (`Promise.all`) | statuses {200, 409}; loser code `LOAN_ALREADY_RETURNED`; DB actor and time equal the winner's response | 4 | same |
| TS-04R-06 | API/DB | Borrower; anonymous | 403 `FORBIDDEN`; 401; loan ACTIVE | 5 | same |
| TS-04R-07 | API/DB | Unassigned custodian; random UUID; `not-a-uuid` | 404 ×3; loan ACTIVE | 6 | same |
| TS-04R-08 (r2) | API/DB | Disallowed Origin; no CSRF; wrong CSRF; invalid JSON text; JSON `null`; `[]`; `{ "returnedAt": … }`; body over 16 KB | 403 `FORBIDDEN_ORIGIN`; 403 `INVALID_CSRF` ×2; 400 `INVALID_JSON` ×2; 400 `VALIDATION_ERROR` ×2; 413; loan ACTIVE; then `{}` gives 200 | 7 | same |
| TS-04R-09 | API/DB | Trigger raising on `UPDATE "Loan"` for this asset, then return, then drop the trigger and retry | 500 sanitized; loan ACTIVE, asset unavailable; retry 200 | 8 | same |
| TS-04R-10 | API/DB | After return: `/loans/active`, `/loans/mine`, borrower `/loans/:id`, the request row | excluded; RETURNED with `returnedAt`; same; `CHECKED_OUT` | 9 | same |
| TS-04R-11 | Unit | `returnInput({})`, `returnInput(undefined)`, `returnInput({a:1})`, `returnInput([])` | ok, ok, 400, 400 | 7 | `server/tests/loan-return-unit.test.ts` |
| TS-04R-12 | Client (jsdom, mocked HTTP) | Custodian Active loans; click Return, confirm | POST with CSRF; buttons disabled in flight; notice with return time; loans and catalog refreshed | 10 | `client/tests/loan-return.test.tsx` |
| TS-04R-13 (r2) | Client | Return responds 409 | already-returned message; loans **and** catalog fetched again | 10 | same |
| TS-04R-14 | Client | Borrower "My loans" | no Return button | 10 | same |
| TS-04R-15 | E2E (selected UI journey) | request → checkout → Return → catalog available → borrower Returned → reload | as listed | 1, 2, 9, 10 | `e2e/tests/10-return-journey.spec.ts` (yiiipunn, FEAT-05 TS-05R-12) |
| TS-04R-16 (r2) | API/DB | Active loan: custodian `/loans/active`; after return: custodian `/loans/:id` | `returnCustodian: null` on the active item; `{id, username}` of the actor on the returned detail | 11 | `server/tests/loan-return.test.ts` |
| TS-04R-17 (r2) | API/DB | After return: borrower `/loans/mine` item and `/loans/:id` | key set exactly FEAT-05 §4; no `borrower`, `checkoutCustodian`, `returnCustodian`, `username` | 12 | same |
| TS-04R-18 (r2) | DB (service with injected clock) | `returnLoan` with the clock at `dueAt − 1 h`, exactly `dueAt`, `dueAt + 1 h`; then a clock before `checkedOutAt` | stored `returnedAt` equals the injected instant ×3; the early clock throws and the loan stays ACTIVE | 13 | `server/tests/loan-return-clock.test.ts` |
| TS-04R-19 (r2) | API/DB | A test transaction holds the asset row lock; the return is sent and waits on the lock (observed in `pg_locks`); the custodian's assignment is deleted; the lock is released | 404 `NOT_FOUND`; loan ACTIVE. This shows both the asset lock and the re-check under it. | 6 | `server/tests/loan-return.test.ts` |
| TS-04R-20 (r2) | Client | Click Return, then "Keep loan" | no POST; Return button shown again | 10 | `client/tests/loan-return.test.tsx` |
| TS-04R-21 (r2) | Client | Return responds 403; 404; 401 | permission message; "Record not found"; signed out with the session-ended notice | 10 | same |

## 7. Definition of Done

- [ ] This contract (r2) is reviewed and approved by yiiipunn, and #107 is merged into `sprint-2-staging` **before** #108 is accepted (M-5).
- [ ] r1 history kept: RED `f1d8bc8` (TS-04R-01..14) and GREEN `e2bb22c`, never rewritten or squashed.
- [ ] **RED (r2):** after this contract is approved, a test-only commit on `feature/84-fr12-return` adds or changes the (r2) tests in §6, with the failing log under `artifacts/deliverable-2/part-b/` and the commit ID recorded. Tests that already pass are reported as passing, not as RED.
- [ ] **GREEN (r2):** implementation commit(s) make every test pass. Logs and commit IDs are saved for:
  - server `npm test` and `npm run build`;
  - client `npm test`, `npm run lint` and `npm run build`;
  - the existing E2E specs.
- [ ] No schema change, migration or flag (§3.3).
- [ ] **CI (M-4):** Pull Request CI triggers only for `sprint-1-staging` and `main`, so this PR and #108 have no checks. A separate infrastructure PR adds `sprint-2-staging` to `pull-request-ci.yml` and `e2e-quota.yml`, without enabling deployment. Branch protection for `sprint-2-staging`, with a required review and the required "Build, test and Docker smoke" check, is a repository setting for an admin. Until the infrastructure PR merges, GREEN evidence is the local logs. "CI green" is then required on #108 if it merges after the infrastructure PR, and in every case on the Sprint 2 release PR into `main`.
- [ ] Feature PR #108 into `sprint-2-staging`, reviewed and approved by yiiipunn.
- [ ] Included in the Sprint 2 release on `main` (Part E #105) and tagged `sprint-2`.
- [ ] **Production verification (M-3, #84 acceptance)** on the release revision, with authorized synthetic fixtures only. This contract authorizes no production write; the fixture plan is approved in #105 first. Record:
  - the release SHA, Cloud Run revision, acting role and synthetic user, and ICT timestamps;
  - **before:** the `/loans/active` count, the asset unavailable, the loan ACTIVE;
  - **after:** the `/loans/active` count is lower by one, the catalog shows the asset available, the loan reads back RETURNED with `returnedAt` (custodian `/loans/:id` and borrower `/loans/mine`), and the request is still `CHECKED_OUT`;
  - **negative cases:** a borrower return gets 403, an unassigned custodian 404, and a repeated return 409. The state is unchanged after each.
- [ ] Completion-table row in the Part B report points to these AC, commits and results, and records the deviation in §9.

## 8. Interface with FEAT-05 (returned-loan readback, #109)

FEAT-05 consumes:

| # | FEAT-05 relies on | FEAT-04 r2 provides |
| --- | --- | --- |
| D-1 | `Loan.returnedAt` and `Loan.returnCustodianId` written together, once, by a successful return | §2 steps 6–7; AC-04R-1, AC-04R-3, AC-04R-4 |
| D-2 | `status` derived as `RETURNED` exactly when `returnedAt` is set | `loanDto` unchanged |
| D-3 | Return identity only in custodian responses; the borrower DTO is exactly FEAT-05 §4 | §3.2; AC-04R-12; TS-04R-17 |
| D-4 | `POST /api/loans/:id/return` for the shared E2E journey | §3.1, delivered by #108 |
| D-5 | A returned loan leaves the request `CHECKED_OUT` | AC-04R-9 |
| D-6 | Both features edit `client/src/components/Loans.tsx` | FEAT-04 changes only the custodian path (`ReturnLoan`, `busy`, `onReturn`). FEAT-05 is implemented after #108 merges, or rebased onto it. |

**Integration test:** the shared E2E `e2e/tests/10-return-journey.spec.ts` (TS-04R-15 = TS-05R-12) is the follow-up integration test. yiiipunn writes it after both contracts are approved and #108 is merged.

## 9. Recorded sequencing deviation (M-5)

r1 `518fa89` (12:36:51 ICT), RED `f1d8bc8` (12:38:52) and GREEN `e2bb22c` (12:42:56) were committed in contract → RED → GREEN order. #107 and #108 were opened together, **before any review**. So the r1 Definition of Done ("contract reviewed before RED") and #101's rule ("merge the contract before the implementation PR") were **not met** for r1. The Part B report states this and does not describe the r1 implementation as contract-first.

Correction path:
1. r2 is reviewed and merged first.
2. The changed requirements in r2 get new test-first RED and GREEN commits on `feature/84-fr12-return`, added after the approval, with the r1 commits kept.
3. #108 is accepted only after that.
