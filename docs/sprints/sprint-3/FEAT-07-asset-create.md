# FEAT-07 Asset creation: Custodian adds a uniquely identified asset (FR-14)

Status: **Contract r1.1, 2026-11-29**. r1 was approved by yiiipunn (#111) with five corrections, which r1.1 applies. It is written before any FR-14 test or code change, and **no RED test is committed until this contract is reviewed and approved** (the lesson from review M-5 on #107). Issue: #103 (Sprint 3 early workflow for Deliverable 2 Part C). Owner: DEV4952. Reviewer: yiiipunn.

Baseline: application code at `69d4963`; inspected there. Branch: `sprint-3-staging`, created on 2026-11-29 from `sprint-2-staging` `517cdf2` (`69d4963` plus the FEAT-05 contract, docs only), because plan.md §7 (L95) requires features to branch from, and merge into, the current sprint's staging branch. Sprint 3 reaches `main` in its own reviewed release PR after the Sprint 2 release, and that release is the D2 candidate (Part E #105). So the `sprint-2` tag contains no Sprint 3 code. Plan §4 (plan.md:67) names FEAT-07 asset creation as the proposed early Sprint 3 workflow, and this contract confirms that choice. FR-15 (edit and retire) and the rest of FEAT-07 belong to the Part C contracts (#102, yiiipunn) and are out of scope here.

| Rev | Date | Change |
| --- | --- | --- |
| r1 | 2026-11-29 | First contract |
| r1.1 | 2026-11-29 | Review on #111: trim-before-length is a tested behaviour change (TS-14-06, TS-14-10); the conforming-ID assumption (G2); the CI dependency on the staging sync PR; BR-13 mapped; OQ-02 recorded as an open dependency |

## 1. Scope and requirement alignment

| ID | Requirement (`docs/srs.md`) | How this feature satisfies it |
| --- | --- | --- |
| FR-14 | srs.md:68. An authorized Custodian shall be able to add an asset with a unique Asset ID and required catalog details; the new asset shall appear in the catalog. | `POST /api/assets` validates and creates the asset and its creator assignment in one write. The asset appears in `GET /api/assets` as available, and the custodian dashboard gets an "Add equipment" form. |
| BR-03 | srs.md:81. Authentication and role. | Custodian only: a borrower gets 403 and an anonymous caller 401, with no row written. |
| BR-05 | A custodian acts only on authorized inventory. | The creator is assigned to the new asset in the same transaction (SDS §5.6, the proposed demo treatment of OQ-02). Other custodians are not assigned, so they can't check it out. |
| BR-13 | srs.md:91. A retired asset is excluded from borrowable availability. | A new asset is created **non-retired** (`retiredAt` null, AC-14-1), and a retired asset's ID is never reused (AC-14-3). Retirement itself is FR-15 (#102). |
| NFR-01 | srs.md:100. Unauthenticated → 401, wrong role → 403. | AC-14-5. |
| NFR-03 | srs.md:102. Invalid input gives a client error with a usable field or rule message. | 400 `VALIDATION_ERROR` with a `fields` message for **every** invalid field, not only the first. |
| NFR-04 | srs.md:103. Sanitized errors. | Duplicate and database errors never expose SQL or Prisma text. |
| NFR-05 | srs.md:104. Persistence and constraints after restart; duplicate Asset IDs rejected by the database. | `Asset.assetId` is the primary key. The asset reads back after an API restart (TS-14-14). |

RTM: **TC-14** (traceability-matrix.md:32: "Authorized create with unique Asset ID and required details appears in catalog; duplicate/missing details and unauthorized create fail without writes"), plus TC-25 (restart readback, duplicate Asset IDs) and TC-18 (unauthorized calls without mutation).

Issue #103 acceptance criteria map to: AC-14.1 → AC-14-1, AC-14-2; AC-14.2 → AC-14-3, AC-14-4; AC-14.3 → AC-14-5; AC-14.4 → AC-14-7.

**Open dependency: OQ-02.** The creator assignment is the SDS "proposed demo treatment of OQ-02" (SDS §5.6 and L308). OQ-02 (the custodian authority model) is still open with the department owner and project team. FR-14 implements the proposed treatment. The Part C report (#102) must present it as **proposed, pending OQ-02**, not as decided. If OQ-02 is decided differently, the assignment step in §3.1 changes, and TS-14-01 and TS-14-09 change with it.

**Out of scope:**
- FR-15 edit and retirement. `PATCH /api/assets/:assetId` exists and is not changed.
- Assigning other custodians to an asset, deleting assets, bulk import, and images.
- FR-16 search and FR-17 summaries.

## 2. Current behaviour (inspected at `69d4963`)

`POST /api/assets` already exists (`server/src/domain.ts:63-83`). It has no UI and only one test, a borrower 403 in `server/tests/auth.test.ts:253`.

| # | Baseline | Gap and contract decision |
| --- | --- | --- |
| G1 | `requiredText` throws on the **first** invalid field only | NFR-03: report every invalid field in `fields` (§4) |
| G2 | Asset ID accepts any trimmed text up to 80 characters, including spaces, lower case and symbols | Fixed format (§4). Two IDs that both conform can never differ only by case, so the primary key is enough and no migration is needed. **Assumption:** every existing Asset ID already conforms. The seeds `KL-CAM-001`, `KL-CAM-002` and `KL-LAP-001` and the e2e fixtures do. A legacy non-conforming ID (for example lower case) could still collide by case with a new one. Production IDs are checked against the format in the #105 production plan before release; any non-conforming ID found there is reported as a defect, not silently accepted. |
| G3 | Unknown body keys are ignored | 400 `VALIDATION_ERROR` |
| G4 | Duplicate gives 409 `CONFLICT` | 409 `ASSET_ID_TAKEN` with `fields.assetId`. This also covers the ID of a retired asset, because IDs are never reused. |
| G5 | 201 returns the raw database row (includes `retiredAt`) | 201 returns the catalog DTO (§3), the same allowlist as `GET /api/assets` |
| G6 | No custodian UI | "Add equipment" form (§3.3) |
| G7 | No test for create success, duplicates, validation, concurrency or the cross-feature path | §6 |

The atomic create is already correct: Prisma's nested `custodianAssets: { create }` writes both rows in one transaction. It stays.

## 3. Feature SDS, API, data and UI

### 3.1 Workflow

```
Custodian (Add equipment form) --submit--> POST /api/assets (Origin + X-CSRF-Token)
  { assetId, name, category, description }
  API: requireAuth → requireRole(CUSTODIAN) → requireCsrf → assetInput(body)   -- 400 with every field error
       prisma.asset.create({ data: { …fields, custodianAssets: { create: { custodianId: creator } } } })
                                                                               -- one transaction: asset + assignment
       P2002 on assetId → 409 ASSET_ID_TAKEN (no row written by the loser)
  ← 201 catalog DTO { assetId, name, category, description, available: true }
UI: notice "Added <Asset ID> <name>; it is now in the catalog and available."; form cleared; catalog refreshed.
Borrower: GET /api/assets lists the asset as available → POST /api/requests → creator checks it out (FEAT-03/04).
```

Concurrency: two creates of the same Asset ID race on the primary key. PostgreSQL lets exactly one insert commit, and the other gets P2002, which maps to 409. No lock is needed, because there is no prior row to lock.

### 3.2 API

`POST /api/assets`: Custodian only, Origin and CSRF required.

Request body: a JSON object with **exactly** these keys:

| Key | Rule after trimming surrounding whitespace | Field message |
| --- | --- | --- |
| `assetId` | 3–40 characters; capital letters A–Z and digits, in groups separated by single hyphens (`^[A-Z0-9]+(-[A-Z0-9]+)*$`); for example `KL-CAM-003` | "Use 3–40 capital letters, digits and single hyphens, for example KL-CAM-003" |
| `name` | 1–200 characters | "Enter a name (up to 200 characters)" |
| `category` | 1–100 characters | "Enter a category (up to 100 characters)" |
| `description` | 1–1000 characters | "Enter a description (up to 1000 characters)" |

Values are stored trimmed. Every key is required and must be a string.

| Result | Body |
| --- | --- |
| 201 | `{ assetId, name, category, description, available: true }` (catalog DTO, no `retiredAt`) |
| 400 `VALIDATION_ERROR` | `fields` has one message per invalid or missing key. An unknown key is reported as `fields.<key>`: "Not an asset field". A non-object or array body gets only the message. |
| 400 `INVALID_JSON` | invalid JSON or a JSON primitive (existing strict parser) |
| 401 `UNAUTHENTICATED` | anonymous |
| 403 `FORBIDDEN` | borrower |
| 403 `FORBIDDEN_ORIGIN` / `INVALID_CSRF` | disallowed Origin / missing or wrong token |
| 409 `ASSET_ID_TAKEN` | the Asset ID exists, active or retired; `fields.assetId` = "This Asset ID already exists" |
| 413 `PAYLOAD_TOO_LARGE` | body over 16 KB |

### 3.3 Data

No schema change and no migration. `Asset.assetId` is the primary key and enforces uniqueness in the database (NFR-05). `CustodianAsset (custodianId, assetId)` is the creator assignment.

### 3.4 UI (custodian dashboard only)

- An "Add equipment" panel with labelled inputs for Asset ID, Name, Category and Description (a textarea), and an "Add equipment" button. A hint under Asset ID shows the format.
- All inputs and the button are disabled while the request is in flight.
- **Results:**

  | Response | UI |
  | --- | --- |
  | 201 | Success notice; the form clears; the catalog refreshes, so the new asset shows as available. |
  | 400 | Each `fields` message is shown under its input (`aria-describedby`), and the typed values are kept. |
  | 409 | The Asset ID message is shown under Asset ID, and the values are kept. |
  | 403 | "You do not have permission for this action." |
  | 401 | The existing session-expiry handling. |

- Client-side checks are only hints (`required`, `maxLength`). The server is the authority.
- Borrowers never see the panel.

## 4. Validation, errors, boundaries and permissions

| Case | Result | Rows written |
| --- | --- | --- |
| Valid create | 201 | 1 `Asset` + 1 `CustodianAsset` (creator) |
| Missing, blank, whitespace-only or non-string field | 400, that field in `fields` | none |
| Several invalid fields | 400, **all** of them in `fields` | none |
| Asset ID with lower case, a space, `_`, a leading, trailing or double hyphen, or under 3 / over 40 characters | 400, `fields.assetId` | none |
| Unknown key | 400, `fields.<key>` | none |
| Array, or a body that is not an object | 400 `VALIDATION_ERROR` | none |
| Asset ID already used (active or retired) | 409 `ASSET_ID_TAKEN`; the existing asset unchanged | none |
| Two simultaneous creates with one Asset ID | one 201, one 409 | 1 + 1 (the winner's assignment only) |
| Borrower / anonymous / bad Origin / bad CSRF | 403 / 401 / 403 / 403 | none |

Boundaries: 3 and 40 characters for the Asset ID, and 200, 100 and 1000 for name, category and description, are accepted. One character more is rejected. Surrounding whitespace is trimmed before the length check. **This is a behaviour change:** the baseline checks the length *before* trimming (`domain.ts:20`), so a 200-character name with surrounding spaces is rejected today and accepted after FR-14. TS-14-06 and TS-14-10 test it, and it is RED.

## 5. Acceptance criteria

- **AC-14-1:** A custodian creates an asset with valid fields and gets 201 with the catalog DTO (`available: true`, no `retiredAt`). The row stores the trimmed values, and exactly one `CustodianAsset` row assigns it to the creator.
- **AC-14-2:** The new asset appears in `GET /api/assets` for a borrower and a custodian as available, and still does after an API restart.
- **AC-14-3:** A duplicate Asset ID, including the ID of a retired asset, gets 409 `ASSET_ID_TAKEN` with `fields.assetId`. The existing asset and its assignments are unchanged.
- **AC-14-4:** Missing, blank, over-length, wrongly formatted, non-string or unknown fields get 400 `VALIDATION_ERROR`, with a message for **every** invalid field, and nothing is written.
- **AC-14-5:** A borrower gets 403 and an anonymous caller 401. A disallowed Origin or a bad CSRF token gets 403. Nothing is written.
- **AC-14-6:** Two simultaneous creates of one Asset ID give exactly one 201 and one 409, one asset row, and only the winner's assignment.
- **AC-14-7 (cross-feature):** A borrower can request the new asset (201). The creator sees the request in the pending queue and checks it out (201), and the asset is then unavailable in the catalog. Another custodian who is not assigned doesn't see the request, and gets 404 on checkout (BR-05).
- **AC-14-8 (UI):**
  - The custodian sees the "Add equipment" form.
  - Submitting posts exactly the four trimmed fields with CSRF, and the controls are disabled in flight.
  - 201 shows the notice, clears the form and refreshes the catalog.
  - 400 and 409 show the field messages and keep the values.
  - Borrowers see no form.

## 6. Software test specification (STS)

PRES = should already pass at `69d4963`, so it is not counted as RED. RED = expected to fail before the FR-14 implementation.

| Test ID | Level | Input | Expected | AC | Class | File |
| --- | --- | --- | --- | --- | --- | --- |
| TS-14-01 | API/DB | Custodian posts a valid asset with surrounding spaces | 201, exactly the 5 DTO keys; row trimmed; one assignment to the creator | 1 | RED (DTO keys; the raw row has `retiredAt`) | `server/tests/asset-create.test.ts` |
| TS-14-02 | API/DB | After TS-14-01: borrower and custodian `GET /api/assets` | listed with `available: true` | 2 | PRES | same |
| TS-14-03 | API/DB | Same Asset ID again, with different details; the ID of a retired asset | 409 `ASSET_ID_TAKEN`, `fields.assetId`; existing row and assignment count unchanged | 3 | RED (code) | same |
| TS-14-04 | API/DB | Table of invalid bodies (§4): each missing or blank field, over-length by one, bad Asset ID formats, a number instead of a string, an unknown key, an array | 400 `VALIDATION_ERROR` with the matching `fields` key; no row for any | 4 | RED for format, unknown key and array; PRES for missing and blank | same |
| TS-14-05 | API/DB | Body with all four fields invalid | `fields` has all four keys | 4 | RED | same |
| TS-14-06 | API/DB | Boundary lengths: Asset ID of 3 and 40 characters; name, category and description at their maximum; and a 200-character name with surrounding spaces | 201 for each; the padded name is stored trimmed | 1, 4 | PRES for the plain boundaries (the baseline allows up to 80 characters); **RED** for the padded 200-character name (the baseline checks the length before trimming) | `server/tests/asset-create.test.ts` |
| TS-14-07 | API/DB | Borrower; anonymous; disallowed Origin; no CSRF | 403; 401; 403 `FORBIDDEN_ORIGIN`; 403 `INVALID_CSRF`; no row | 5 | PRES | same |
| TS-14-08 | API/DB | Two custodians create the same Asset ID concurrently (`Promise.all`) | statuses {201, 409 `ASSET_ID_TAKEN`}; one row; one assignment, to the winner | 6 | RED (code) | same |
| TS-14-09 | API/DB | Cross-feature: create, borrower requests it, creator's pending queue, creator checks out, catalog; an unassigned custodian's queue and checkout | 201, request listed, 201, unavailable; absent, 404 | 7 | PRES (the existing create already assigns the creator) | same |
| TS-14-10 | Unit | `assetInput()` grid: valid, trimmed, each invalid rule, all-invalid, unknown key, array, `undefined` | the parsed value or an `ApiError` with the expected `fields` | 4 | RED (function does not exist) | `server/tests/asset-create-unit.test.ts` |
| TS-14-11 | Client (jsdom, mocked HTTP) | Custodian fills the form and submits | POST body is exactly the four trimmed fields with CSRF; controls disabled in flight; notice; form cleared; catalog fetched again | 8 | RED | `client/tests/asset-create.test.tsx` |
| TS-14-12 | Client | Server answers 400 with `fields`; then 409 | messages shown under their inputs and linked by `aria-describedby`; values kept | 8 | RED | same |
| TS-14-13 | Client | Borrower dashboard | no "Add equipment" form | 8 | PRES | same |
| TS-14-14 | System (local Docker) | Create through the API; `docker compose restart api`; GET `/api/assets` | asset still listed and available | 2 | PRES | `artifacts/deliverable-2/part-c/feat07-restart-readback.md` (commands and output) |
| TS-14-15 | E2E (Playwright, real API) | Custodian adds an asset in the UI → borrower sees it and requests it → custodian checks it out | each step visible in the UI; the asset is unavailable at the end | 7, 8 | RED (no form) | `e2e/tests/11-asset-create.spec.ts` |

Fixture rules:
- synthetic users and Asset IDs per test file, using the `T-<8 hex upper>-…` form so they fit the format;
- cleanup in `afterAll`;
- no production data.

Tests run with the existing `server/vitest.config.ts` flags (lifecycle writes and quota enabled).

## 7. Definition of Done

- [ ] This contract is reviewed and **approved by yiiipunn before** the RED commit, and merged before the implementation PR is accepted.
- [ ] RED: one test-only commit with TS-14-01 to TS-14-13 and TS-14-15. The log under `artifacts/deliverable-2/part-c/` records the commit ID and labels the RED failures and PRES passes separately.
- [ ] GREEN: implementation commit(s) make every test pass. Logs and commit IDs are saved for:
  - server `npm test` and `npm run build`;
  - client `npm test`, `npm run lint` and `npm run build`;
  - E2E specs 01–11.

  TS-14-14 restart evidence is saved.
- [ ] No schema change, migration or flag (§3.3).
- [ ] **CI:** `sprint-3-staging` was cut at `517cdf2`, before #110, so on that branch `pull-request-ci.yml` still triggers only for `sprint-1-staging` and `main`. PRs into `sprint-3-staging` get no checks until the **sync PR `sprint-2-staging` → `sprint-3-staging`** merges. That sync is a CI dependency of the implementation PR, which must show green checks after it. `sprint-3-staging` has no branch protection either; that is an admin setting, as for `sprint-2-staging`.
- [ ] Implementation PR into `sprint-3-staging`, reviewed and approved by yiiipunn. It is released to `main` through the reviewed Sprint 3 release PR, after the Sprint 2 release, as the D2 candidate (Part E #105).
- [ ] **Production verification** on the release revision. It needs an approved plan in #105, because a created asset can't be deleted through the product. It records:
  - one synthetic asset, `KL-TEST-<date>` or similar;
  - the release SHA, Cloud Run revision, role and ICT time;
  - the catalog before (absent) and after (available);
  - the negative cases: a duplicate gets 409, a borrower 403, and the asset count is unchanged.

  This contract authorizes no production write.
- [ ] The Part C report (#102) lists FR-14 as the implemented Sprint 3 workflow, with these AC, commits and results. The unfinished FEAT-07 work (FR-15) is listed with an owner and target date.
