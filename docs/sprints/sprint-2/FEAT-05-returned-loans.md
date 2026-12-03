# FEAT-05 Returned-loan readback: Borrower views own active and returned loans (FR-11)

Status: **Contract r1, 2026-11-29**, approved by DEV4952 and merged in #109 (`04f8056`); r1.1 is a status refresh only. Originally proposed for review by DEV4952. It is written before any FEAT-05 implementation or RED test, and no FEAT-05 code or test exists yet. Issues: #101 (Deliverable 2 Part B) and #84 (FR-12, which produces returned loans). Owner: yiiipunn. Reviewer: DEV4952.

Baseline: `sprint-2-staging` at `69d4963` (Sprint 1 + Lab 7 CR-01 release). Companion contract: FEAT-04 return (`FEAT-04-return.md`, PR #107, DEV4952). On 2026-11-29 that contract is **not approved** (CHANGES_REQUESTED on r1 `518fa89`), so FEAT-05 depends only on the FEAT-04 facts listed in §7. **r1.1:** FEAT-04 r2 was approved and merged later the same day (#107, `e05d40a`); §7 reflects that.

| Rev | Date | Change |
|---|---|---|
| r1 | 2026-11-29 | First contract |
| r1.1 | 2026-11-29 | Status refresh only, no requirement change: FEAT-04 contract r2 merged (#107), CI triggers merged (#110); §7 status column and the §9 CI line updated |
| r2 | 2026-12-03 | FR-13 overdue (#124, `sprint-3-contracts.md` §1): the §4 borrower key set grows by exactly one key, `overdue: boolean`, derived at read time (BR-12). No other key, endpoint, status code or ordering changes. AC-05R-7 ("none is marked overdue") is now checked as `overdue: false` in TS-05R-06 |

## 1. Scope and requirement alignment

| ID | Requirement (`docs/srs.md`) | How this feature satisfies it |
| --- | --- | --- |
| FR-11 (returned portion) | srs.md:65. A Borrower views only their own active and returned loans, including checkout, due and return information when present. | `GET /api/loans/mine` and `GET /api/loans/:id` return the borrower's returned loans with `status: "RETURNED"` and `returnedAt`. The "My loans" panel shows active and returned loans separately. |
| BR-03 | srs.md:81. Authentication and role. | Borrower-only list: a custodian gets 403, an anonymous caller 401. |
| BR-04 | srs.md:82. A borrower retrieves only their own loans, also by direct ID. | A foreign loan, active or returned, never appears in the list. A direct ID gives 404 with no disclosure. |
| NFR-01 | srs.md:100. Unauthenticated → 401, wrong role → 403, cross-borrower access denied. | AC-05R-5 and AC-05R-4. |
| NFR-05 | srs.md:104. Loans stay accurate after an application restart. | Returned-loan values read back unchanged after an API restart (AC-05R-6). |

RTM: **TC-11** (traceability-matrix.md:29: "Borrower sees only their active and returned loans … foreign loan IDs are denied"), plus TC-25 for the restart readback of loans (RTM:68).

**Out of scope:**
- Recording a return: FEAT-04 / FR-12 (#84).
- Overdue status: FR-13 / BR-12, Sprint 3.
- A custodian return-history view: no requirement asks for one. Custodian returned-loan detail belongs to FEAT-04.
- Pagination and filtering.

**No new business rule is introduced.**

## 2. Current behaviour (inspected at `69d4963`)

- **List:** `GET /api/loans/mine` (`server/src/domain.ts:183`) returns **all** of the borrower's loans, active and returned, ordered by `checkedOutAt` descending, each through `loanDto`. `loanDto` (`server/src/checkout.ts:55`) adds the derived `status: ACTIVE | RETURNED`.
- **Detail:** borrower `GET /api/loans/:id` (domain.ts:202) is scoped by `borrowerId`; a foreign ID gives 404.
- **Field list:** the borrower include is `asset { assetId, name }` only (`borrowerLoanDetails`, checkout.ts:68). This is the UAT-E03 field list accepted in Lab 6 (`artifacts/sprint-1/uat/uat-e03-lab6-report.md` §3).
- **UI:** `client/src/components/Loans.tsx` shows one "My loans" list. Each item reads `<name> · <STATUS enum>`, then `Checked out …`, `Due …` and, when set, `Returned …`.

**Gap.** Returned loans can't be created through the product until FR-12 ships, so the returned-loan path has no test coverage. The borrower field list isn't specified as a contract. The UI shows raw status values in one mixed list, with no separate returned-loan presentation. FEAT-05 closes these three gaps and changes nothing else.

## 3. Feature SDS and workflow

```
Borrower signs in / reloads / opens My loans
  → GET /api/loans/mine (session cookie; no body)
    API: requireAuth → requireRole(BORROWER) → loans where borrowerId = principal.id
         include asset {assetId, name} → borrowerLoanDto (explicit allowlist, §4)
  ← 200 [loan DTO]   (Cache-Control: no-store, existing)
  UI: split by status → "Active loans (n)" and "Returned loans (n)"
```

- **No write.** FEAT-05 is read-only and adds no transaction.
- **State is derived:** `RETURNED` exactly when `returnedAt` is not null (SDS L186). The request stays `CHECKED_OUT` (FEAT-04).
- **Freshness:** the borrower sees a return made by a custodian on the next load (sign-in, page reload, or the existing "Retry loans" after an error). No push or polling is added.

## 4. API and DTO definitions

**API: no new endpoint, and no change to request parameters, status codes or ordering.**

| Endpoint | Role | Result |
| --- | --- | --- |
| `GET /api/loans/mine` | Borrower | 200, the caller's loans, active and returned, `checkedOutAt` descending |
| `GET /api/loans/:id` | Borrower | 200 for an own loan, active or returned; **404 `NOT_FOUND`** for a foreign, unknown or malformed ID |
| `GET /api/loans/mine` | Custodian | **403 `FORBIDDEN`** |
| `GET /api/loans/mine`, `/api/loans/:id` | Anonymous | **401 `UNAUTHENTICATED`** |

**Borrower loan DTO.** Exact key set, the same for list items and detail, active and returned:

| Key | Type | Active | Returned |
| --- | --- | --- | --- |
| `id`, `requestId`, `assetId` | string | set | set |
| `borrowerId` | UUID (the caller) | set | set |
| `checkoutCustodianId` | opaque UUID (pre-existing, UAT-E03) | set | set |
| `checkedOutAt`, `dueAt` | ISO-8601 UTC | set | set |
| `returnedAt` | ISO-8601 UTC or `null` | `null` | set |
| `returnCustodianId` | opaque UUID or `null` | `null` | set |
| `status` | `"ACTIVE"` / `"RETURNED"` | `ACTIVE` | `RETURNED` |
| `overdue` **(r2, FR-13)** | boolean, derived: `returnedAt === null && now > dueAt` | `true` only after `dueAt` | always `false` |
| `asset` | `{ assetId, name }` | set | set |

The JSON is unchanged from today's response (`loanDto` spreads exactly these `Loan` columns plus `asset`). FEAT-05 **fixes this key set as the contract**. The implementation builds the borrower response from this explicit allowlist instead of the column spread, so a future `Loan` column can't reach borrowers unnoticed.

**Privacy rules** (FR-11, BR-04, UAT-E03):
1. Borrowers never receive person names or usernames: no `borrower`, `checkoutCustodian` or `returnCustodian` object.
2. Custodian identity reaches borrowers only as the opaque UUIDs `checkoutCustodianId` and `returnCustodianId`, consistent with the accepted UAT-E03 field list and with `closedById` on requests. The borrower UI does **not** display them.
3. The list contains only `borrowerId = caller` rows. A direct foreign ID gives the same 404 as an unknown ID.
4. `Cache-Control: no-store` (existing) applies to every response.

**Data:** no schema change, no migration, no flag. FEAT-05 reads `Loan.returnedAt` and `Loan.returnCustodianId`, which FR-12 writes. They are consistent by the existing constraints `Loan_return_after_checkout` and `Loan_return_actor_together` (baseline migration lines 99–100).

**UI** (`client/src/components/Loans.tsx`, borrower mode only; custodian "Active loans" unchanged):
- **Two groups:**
  - **"Active loans (n)"**: `status ACTIVE`, keeping the `checkedOutAt`-descending order within the group;
  - **"Returned loans (n)"**: `status RETURNED`, ordered by `returnedAt` descending.
  - Each group has its own empty message ("No active loans." / "No returned loans yet.").
- **Status label** is human-readable ("Active" / "Returned") instead of the enum.
- **Fields:** each returned item shows the equipment name (or the Asset ID), `Checked out`, `Due` and **`Returned <local time>`**. Active items are unchanged.
- **Privacy in the UI:** no person names, and no custodian IDs in the borrower's Record IDs disclosure.
- **States:** loading, error with "Retry loans", and 401 session expiry behave as today and cover both groups.

## 5. Validation, errors, boundaries and permissions

| Case | Result |
| --- | --- |
| Anonymous list or detail | 401 `UNAUTHENTICATED` |
| Custodian `GET /loans/mine` | 403 `FORBIDDEN` |
| Borrower `GET /loans/:id`: foreign returned loan / foreign active loan / unknown UUID / `not-a-uuid` | 404 `NOT_FOUND` for all four (no disclosure) |
| Borrower with no loans | 200 `[]`; UI shows both empty messages |
| Borrower with only returned loans | 200; UI shows "No active loans." and the returned group |
| Query string on `/loans/mine` | ignored (unchanged; not part of FR-11) |

**Boundaries:**
- A loan returned **before**, **at** or **after** `dueAt` is RETURNED with its stored `returnedAt`. FEAT-05 never shows overdue (FR-13 is Sprint 3). **r2:** since FR-13 (#124), each of these reads back `overdue: false` and shows no "Overdue" badge.
- `returnedAt` and `returnCustodianId` are both null (active) or both set (returned), as enforced by the CHECK constraint. The UI treats `returnedAt` as the source of truth.

## 6. Acceptance criteria

- **AC-05R-1:** `GET /api/loans/mine` returns the caller's active **and** returned loans. Returned items have `status RETURNED` with `returnedAt` and `returnCustodianId` set; active items have both `null`.
- **AC-05R-2:** Every item carries `checkedOutAt`, `dueAt`, `asset {assetId, name}`, and `returnedAt` when returned. The values equal the stored row.
- **AC-05R-3:** Each borrower list and detail item has **exactly** the §4 key set. No person name or username appears anywhere in a borrower response.
- **AC-05R-4:** Another borrower's loans, active or returned, never appear in the list. A borrower's `GET /loans/:id` gives 200 for an own returned loan (same DTO) and 404 for a foreign returned loan, a foreign active loan, an unknown UUID or a malformed ID.
- **AC-05R-5:** An anonymous caller gets 401 on the list and detail; a custodian gets 403 on `/loans/mine`. Nothing changes.
- **AC-05R-6:** After an API restart against the same database, the returned loan reads back with identical `status`, `checkedOutAt`, `dueAt`, `returnedAt` and `returnCustodianId`.
- **AC-05R-7:** Returns before, at and after `dueAt` all read back as RETURNED with their exact `returnedAt`, and none is marked overdue.
- **AC-05R-8 (UI):**
  - The borrower's "My loans" shows "Active loans (n)" and "Returned loans (n)", with "Active" and "Returned" labels.
  - Returned items show `Returned <local time>`, ordered by `returnedAt` descending.
  - Each empty group shows its message.
- **AC-05R-9 (UI privacy):** the borrower view shows no person name and no custodian ID, for active or returned loans. The custodian "Active loans" panel is unchanged.
- **AC-05R-10 (UI states):** loading, the error with "Retry loans" (which recovers both groups), and 401 session expiry behave as before.
- **AC-05R-11 (E2E, depends on FEAT-04):**
  - A custodian returns a loan through the real API.
  - On the next load, the borrower sees it under "Returned loans" with the return time, and it is no longer under "Active loans".
  - A second borrower sees neither the loan nor its ID.

## 7. Dependencies on FEAT-04 (interface contract)

| # | FEAT-05 relies on | Provided by | Status 2026-11-29 |
| --- | --- | --- | --- |
| D-1 | `Loan.returnedAt` and `Loan.returnCustodianId` written together, once, by a successful return | FR-12 / FEAT-04 (#84); schema and CHECK already exist | Schema: present. Contract: FEAT-04 r2 merged (#107, `e05d40a`). Write path: **not merged** (#108, changes requested) |
| D-2 | `status` derived as `RETURNED` iff `returnedAt` is set | `loanDto` (checkout.ts:55) | Present |
| D-3 | FEAT-04 adds return identity to **custodian** responses only (`returnCustodian {id, username}` in `custodianLoanDetails`) and never to `borrowerLoanDetails` | FEAT-04 contract r2 §3.2 (#107) | **Agreed.** FEAT-04 r2 fixes the borrower key set by reference to §4 and never edits `borrowerLoanDetails`; the explicit allowlist is FEAT-05's `borrowerLoanDto`. |
| D-4 | `POST /api/loans/:id/return` for the E2E journey (AC-05R-11) | FEAT-04 | Not merged; TS-05R-12 is blocked until it is |
| D-5 | A returned loan leaves the request `CHECKED_OUT` | FEAT-04 r2 §2, AC-04R-9 | Agreed in FEAT-04 r2; FEAT-05 does not depend on the request status |

**Independence.** The API/DB and client tests create returned loans as direct fixtures (`returnedAt` and `returnCustodianId` set together, as `server/tests/catalog.test.ts:65` already does). They don't need the FEAT-04 endpoint, so FEAT-05 RED/GREEN can proceed once **this** contract is merged.

**Shared E2E.** The FEAT-04 contract assigns `e2e/tests/10-return-journey.spec.ts` (TS-04R-15) to yiiipunn under FEAT-05. TS-05R-12 is that spec. It is written only after both contracts are approved, and run after FEAT-04 is merged.

## 8. Software test specification (STS)

PRES = should already pass at `69d4963` (preserved or newly covered behaviour, recorded honestly, not counted as RED). RED = expected to fail before the FEAT-05 implementation.

| Test ID | Level | Input | Expected | AC | Class | File |
| --- | --- | --- | --- | --- | --- | --- |
| TS-05R-01 | API/DB | Borrower A has 1 active + 2 returned loans (fixtures); `GET /loans/mine` | 3 items; statuses and `returnedAt`/`returnCustodianId` as AC-05R-1; values equal the rows | 1, 2 | PRES | `server/tests/returned-loans.test.ts` |
| TS-05R-02 | API/DB | Same; inspect the keys of every list item and of `GET /loans/:id` (own returned) | exactly the §4 set; no `borrower`, `checkoutCustodian`, `returnCustodian`, `username` anywhere | 3 | PRES (response unchanged; locks the allowlist) | same |
| TS-05R-03 | Unit | `borrowerLoanDto(row)` for an active and a returned row, including a row with an extra column | exact §4 keys; extra column dropped | 3 | RED (function does not exist) | `server/tests/returned-loans-unit.test.ts` |
| TS-05R-04 | API/DB | Borrower B has an active and a returned loan; borrower A lists and reads both B IDs, an unknown UUID and `not-a-uuid` | B's loans absent from A's list; 404 ×4 | 4 | PRES | `server/tests/returned-loans.test.ts` |
| TS-05R-05 | API/DB | Anonymous list and detail; custodian `/loans/mine` | 401, 401; 403; rows unchanged | 5 | PRES | same |
| TS-05R-06 | API/DB | Returned loans with `returnedAt` before, equal to and after `dueAt` | all RETURNED with their exact `returnedAt`; no overdue field (r1); **r2:** `overdue: false` | 7 | PRES | same |
| TS-05R-07 | System (local Docker) | Returned loan fixture; `docker compose restart api`; borrower GET | identical values before and after restart | 6 | PRES | `artifacts/deliverable-2/part-b/feat05-restart-readback.mjs` (evidence script) |
| TS-05R-08 | Client (jsdom, mocked HTTP) | Borrower; `/loans/mine` returns 2 active + 2 returned | "Active loans (2)", "Returned loans (2)"; "Active"/"Returned" labels; returned items show `Returned <local time>`, newest return first | 8 | RED | `client/tests/returned-loans.test.tsx` |
| TS-05R-09 | Client | Borrower with `[]`; with returned only | both empty messages; "No active loans." + returned group | 8 | RED | same |
| TS-05R-10 | Client | Borrower DTO with `checkoutCustodianId`/`returnCustodianId`; open the Record IDs disclosure | no person name, no custodian ID shown; custodian "Active loans" panel rendering unchanged | 9 | RED for the grouped view; PRES for the custodian panel | same |
| TS-05R-11 | Client | `/loans/mine` fails then succeeds via "Retry loans"; a 401 | error alert, then both groups render; 401 ends the session (existing handler) | 10 | PRES (existing states) | same |
| TS-05R-12 | E2E (real API) | Checkout → custodian returns via `POST /loans/:id/return` → borrower reloads; second borrower | the loan moves from "Active loans" to "Returned loans" with the return time; second borrower sees nothing | 11 | blocked by D-4 | `e2e/tests/10-return-journey.spec.ts` (shared with TS-04R-15) |

Fixture rules:
- fresh synthetic borrowers, custodians and assets per test file;
- returned loans created with `returnedAt` and `returnCustodianId` set together, with `returnedAt >= checkedOutAt`;
- cleanup in `afterAll`;
- no production data.

## 9. Definition of Done

- [ ] This contract is reviewed by DEV4952 and **merged into `sprint-2-staging` before** any FEAT-05 test or implementation commit (#101).
- [ ] RED: TS-05R-01 to TS-05R-11 committed in one test-only commit before the implementation. The log under `artifacts/deliverable-2/part-b/` records the commit ID, the RED failures (TS-05R-03, 08, 09, 10 grouped view) and the PRES passes, labelled separately.
- [ ] GREEN: the implementation commit(s) make all of them pass. Server `npm test` and `npm run build`, client `npm test`, `npm run lint` and `npm run build`, and the existing E2E specs stay green, with logs and commit IDs saved. TS-05R-07 restart evidence saved.
- [ ] No schema change, migration or flag (stated in §4).
- [ ] **CI:** #110 (merged `21f1b11`) runs Pull Request CI and spec 09 for PRs into `sprint-2-staging`, so "CI green" is required on the FEAT-05 PR as well as on the Sprint 2 release PR into `main`. Branch protection for `sprint-2-staging` is still an admin setting.
- [ ] Feature PR into `sprint-2-staging`, reviewed and approved by DEV4952.
- [ ] TS-05R-12 written after FEAT-04 is approved and merged, and passing on the integrated `sprint-2-staging`.
- [ ] Included in the Sprint 2 release on `main` (Part E #105) and tagged `sprint-2`.
- [ ] **Production verification** on the release revision with authorized synthetic fixtures, after a FEAT-04 production return:
  - the release SHA, Cloud Run revision, role, and ICT time;
  - the borrower's `/loans/mine` before (loan ACTIVE) and after (RETURNED with `returnedAt`), with the exact key set;
  - negative cases: a second borrower gets 404 on the loan ID, and a custodian gets 403 on `/loans/mine`.

  No production write is made by FEAT-05 itself.
- [ ] Completion-table row in the Part B report links these AC to the executed tests, results, commits and the accepted release.
