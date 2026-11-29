# FEAT-04 Return: Custodian returns an active loan (FR-12)

Status: **Contract r1, 2026-11-29**. Written before implementation and committed before the RED tests, so the history shows contract → RED → GREEN. Issues: #84 (implementation), #101 (Deliverable 2 Part B). Owner: DEV4952. Reviewer: yiiipunn.

Baseline: `sprint-2-staging` at `69d4963` (Lab 7 CR-01 release; lifecycle writes and the borrowing quota are enabled in production). Branch: `feature/84-fr12-return`. The companion Sprint 2 contract is FEAT-05 returned-loan readback (`FEAT-05-returned-loans.md`, yiiipunn), which consumes the API defined here.

## 1. Scope and requirement alignment

| ID | Requirement (SRS) | How this feature satisfies it |
| --- | --- | --- |
| FR-12 | An authorized Custodian shall be able to return an active loan, recording the return time and making the asset available again. | `POST /api/loans/:id/return` closes the loan with the server return time and the acting custodian. |
| BR-03 | Role-based access. | Only `CUSTODIAN` may return; borrowers get 403. |
| BR-05 | A custodian acts only on assets assigned to them. | The loan is resolved through the custodian's `CustodianAsset` scope; otherwise 404. |
| BR-07 | Return is valid only for an active loan. A successful return records one return time and closes the loan; a repeated return does not change it. | Conditional update `WHERE returnedAt IS NULL`; a repeat returns 409 and leaves both return fields unchanged. |
| BR-08 (return portion) | A successful return makes a non-retired asset available. Availability agrees with loan state. | Availability stays derived (`availability.ts`); closing the only active loan makes the next read `AVAILABLE`, while a retired asset stays `RETIRED`. |
| NFR-01, NFR-03, NFR-05 | Security, validation, safe errors. | Session, Origin, CSRF, strict body, sanitized errors. |
| NFR-04 | Persistence. | The return facts are stored on `Loan` and read back after restart (TC-11, FEAT-05). |
| NFR-06 (return portion) | Return commits its related state changes atomically. | One transaction; `returnedAt` and `returnCustodianId` are written together and protected by the existing CHECK constraint. |

RTM: TC-12 (authorized return, wrong role/scope, inactive loan, repeated return) and TC-20 (atomic return rollback). Out of scope: overdue (FR-13, Sprint 3), asset retirement endpoints, returning on behalf of another custodian, and undoing a return.

## 2. Feature SDS and workflow

```
Custodian (Active loans panel) --click Return--> confirm dialog --POST /api/loans/:id/return (CSRF)-->
  API: requireRole(CUSTODIAN) → requireCsrf → recordId → returnLoan(custodianId, loanId)
    BEGIN (ReadCommitted)
      SELECT loan scoped to custodian's assets            -- 404 if none
      SELECT "id" FROM "Loan" WHERE id = :id FOR UPDATE   -- serialize concurrent returns
      if returnedAt IS NOT NULL                           -- 409 LOAN_ALREADY_RETURNED
      UPDATE "Loan" SET returnedAt = now(), returnCustodianId = :custodian
        WHERE id = :id AND returnedAt IS NULL             -- count must be 1, else 409
    COMMIT
  ← 200 loan DTO (status RETURNED)
UI: refresh Active loans + catalog; show "Returned <equipment> at <time>".
Borrower later: GET /api/loans/mine shows the loan as RETURNED with returnedAt (FEAT-05).
```

States: `Loan` ACTIVE (`returnedAt` null) → RETURNED (`returnedAt` set). This is a terminal transition; there is no transition back. The `BorrowRequest` status stays `CHECKED_OUT` (the request was fulfilled; the return belongs to the loan). Asset availability is not stored, so no inventory row is written.

## 3. UI, API and data definitions

**API**: new endpoint.

`POST /api/loans/:id/return`. Requires an authenticated `CUSTODIAN`, an allowed `Origin`, and a valid session `X-CSRF-Token`. The body is empty or `{}`. Any key is rejected; the return time and actor are always assigned by the server.

Success: **200** with the custodian loan DTO (same allowlist as `/api/loans/active`): `id`, `requestId`, `assetId`, `borrowerId`, `checkoutCustodianId`, `checkedOutAt`, `dueAt`, `returnedAt` (server time), `returnCustodianId` (the actor), derived `status: "RETURNED"`, `asset {assetId, name}`, `borrower {id, username}`, `checkoutCustodian {id, username}`, and `returnCustodian {id, username}`.

Read changes:
- `/api/loans/active` no longer lists the loan.
- `/api/loans/mine` and borrower `/api/loans/:id` show `status: "RETURNED"` and `returnedAt`, with no person names.
- Custodian `/api/loans/:id` includes `returnCustodian {id, username}` once returned.
- The catalog shows the asset available unless it is retired.

**Data**: no schema change and no migration. Existing columns: `Loan.returnedAt` and `Loan.returnCustodianId`. Existing constraints:
- `Loan_one_active_per_asset`: a partial unique index on `assetId` where `returnedAt IS NULL`;
- `Loan_return_after_checkout`: `returnedAt >= checkedOutAt`;
- `Loan_return_actor_together`: both return fields are null, or both are set.

**UI**:
- The custodian "Active loans" panel gets a **Return** button per loan, labelled "Return <equipment name>".
- Clicking it asks for confirmation. The button is disabled while the call is in flight, so there are no duplicate clicks.
- On 200, the panel shows a notice with the return time, then refreshes loans and the catalog.
- On 409, it shows "This loan was already returned" and refreshes.
- On 403 or 404, it shows a safe message and refreshes.
- On 401, the existing session-expiry handling applies.
- Borrowers get no Return control. The borrower "My loans" presentation belongs to FEAT-05.

## 4. Validation, errors, boundaries and permissions

| Case | Result | State |
| --- | --- | --- |
| Anonymous | 401 `UNAUTHENTICATED` | unchanged |
| Borrower | 403 `FORBIDDEN` | unchanged |
| Missing or invalid CSRF, or disallowed Origin | 403 | unchanged |
| Malformed or unknown loan ID | 404 `NOT_FOUND` | unchanged |
| Loan on an asset not assigned to this custodian | 404 `NOT_FOUND` (no disclosure) | unchanged |
| Body with any key | 400 `VALIDATION_ERROR` | unchanged |
| Body over 16 KB | 413 `PAYLOAD_TOO_LARGE` | unchanged |
| Loan already returned (repeat, or the concurrent loser) | 409 `LOAN_ALREADY_RETURNED` | the first `returnedAt` and `returnCustodianId` are kept |
| Database failure during the update | sanitized 500 | rolled back: loan still ACTIVE, asset still unavailable |
| Retired asset with an active loan | 200; the asset stays `RETIRED` (BR-08: available only if not retired) | loan RETURNED |

Boundaries:
- `returnedAt` is the server time taken inside the transaction. It is never earlier than `checkedOutAt`; the DB CHECK enforces this.
- Return is allowed before, on, or after `dueAt`. Overdue rules are FR-13 (Sprint 3).
- Any custodian assigned to the asset may return it, even if a different custodian checked it out. `returnCustodianId` records who returned it.

## 5. Acceptance criteria

- **AC-04R-1**: An assigned custodian returns an active loan and gets 200 with `status RETURNED`, a server `returnedAt` ≥ `checkedOutAt`, and `returnCustodianId` = the actor. The row persists these values.
- **AC-04R-2**: After a return, the catalog shows the asset `AVAILABLE`, and a borrower can create a new request for it (201). A retired asset stays `RETIRED`.
- **AC-04R-3**: Returning the same loan again gives 409 `LOAN_ALREADY_RETURNED`, and `returnedAt` and `returnCustodianId` are unchanged.
- **AC-04R-4**: Two simultaneous returns of one loan give exactly one 200 and one 409, with one return time.
- **AC-04R-5**: A borrower gets 403 and an anonymous caller 401; nothing changes.
- **AC-04R-6**: An unassigned custodian, an unknown ID or a malformed ID gets 404; nothing changes.
- **AC-04R-7**: Missing CSRF gives 403, and a body with keys gives 400; nothing changes.
- **AC-04R-8**: If the database fails during the return, the response is a sanitized 500. The loan stays ACTIVE and the asset unavailable, and a retry succeeds.
- **AC-04R-9**: After a return, `/loans/active` excludes the loan, `/loans/mine` shows it RETURNED with `returnedAt`, and the request stays `CHECKED_OUT`.
- **AC-04R-10 (UI)**:
  - A custodian sees a Return button per active loan. Confirming posts with CSRF, the button is disabled while in flight, and success shows the return time and refreshes loans and the catalog.
  - A 409 shows the already-returned message and refreshes.
  - Borrowers see no Return control.

## 6. Software test specification (STS)

| Test ID | Level | Input | Expected | AC | File |
| --- | --- | --- | --- | --- | --- |
| TS-04R-01 | API/DB | Assigned custodian, active loan, `POST …/return {}` | 200 RETURNED; DB `returnedAt` set ≥ `checkedOutAt`; `returnCustodianId` = custodian | 1 | `server/tests/loan-return.test.ts` |
| TS-04R-02 | API/DB | After TS-04R-01: GET `/api/assets`, new borrower request | asset available; request 201 | 2 | same |
| TS-04R-03 | API/DB | Active loan on a retired asset, then return | 200; catalog state `RETIRED` | 2 | same |
| TS-04R-04 | API/DB | Return twice | second: 409 `LOAN_ALREADY_RETURNED`; DB values equal the first | 3 | same |
| TS-04R-05 | API/DB | Two concurrent returns (`Promise.all`) | statuses {200, 409}; one return time | 4 | same |
| TS-04R-06 | API/DB | Borrower; anonymous | 403; 401; loan ACTIVE | 5 | same |
| TS-04R-07 | API/DB | Unassigned custodian; random UUID; `not-a-uuid` | 404 ×3; loan ACTIVE | 6 | same |
| TS-04R-08 | API/DB | No CSRF; body `{ "returnedAt": "…" }`; body over 16 KB | 403; 400 `VALIDATION_ERROR`; 413; loan ACTIVE | 7 | same |
| TS-04R-09 | API/DB | Trigger raising on `UPDATE "Loan"` for this asset, then return, then drop the trigger and retry | 500 sanitized; loan ACTIVE, asset unavailable; retry 200 | 8 | same |
| TS-04R-10 | API/DB | After return: `/loans/active`, `/loans/mine`, borrower `/loans/:id`, the request row | excluded; RETURNED with `returnedAt` and no names; same; `CHECKED_OUT` | 9 | same |
| TS-04R-11 | Unit | `returnInput({})`, `returnInput(undefined)`, `returnInput({a:1})`, `returnInput([])` | ok, ok, 400, 400 | 7 | `server/tests/loan-return-unit.test.ts` |
| TS-04R-12 | Client (jsdom, mocked HTTP) | Custodian Active loans; click Return, confirm | POST with CSRF; button disabled in flight; notice with return time; loans and catalog refreshed | 10 | `client/tests/loan-return.test.tsx` |
| TS-04R-13 | Client | Return responds 409 | "already returned" message; loans refreshed | 10 | same |
| TS-04R-14 | Client | Borrower "My loans" | no Return button | 10 | same |
| TS-04R-15 | E2E (selected UI journey) | request → checkout → Return → catalog available → borrower Returned | as listed | 1, 2, 9, 10 | `e2e/tests/10-return-journey.spec.ts` (yiiipunn, FEAT-05) |

## 7. Definition of Done

- [ ] This contract is reviewed by yiiipunn and committed before the RED commit.
- [ ] RED: TS-04R-01 to TS-04R-14 committed failing, with the log saved under `artifacts/deliverable-2/part-b/` and the commit ID recorded.
- [ ] GREEN: the implementation makes them pass; server `npm test`/`build`, client `npm test`/`lint`/`build` and existing E2E specs stay green, with logs saved.
- [ ] No schema change, migration or flag is needed (stated above); Docker and CI unchanged.
- [ ] Feature PR into `sprint-2-staging`, reviewed and approved by yiiipunn; CI green.
- [ ] Included in the Sprint 2 release on `main` (Part E #105) and the tag `sprint-2`.
- [ ] Completion-table row in the Part B report (yiiipunn) points to these AC, commits and results.
