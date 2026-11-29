# Sprint 3 contracts: FR-13, FR-15, FR-16, FR-17, and the remaining-work plan to 13 December

Status: **Contract r1, 2026-11-29**, proposed for review by DEV4952. Issue: #102 (Deliverable 2 Part C). Owner: yiiipunn. Reviewer: DEV4952. No test or code for these features exists yet, and none is written until this contract is reviewed and merged (the #107 M-5 rule).

Baseline: `sprint-3-staging` at `8f03034`. That is Sprint 1, the Lab 7 CR-01 release, Sprint 2 FEAT-04 return (#108) and FEAT-05 readback (#112), and the CI triggers (#110). FR-14 asset creation is a separate contract owned by DEV4952: `FEAT-07-asset-create.md` r1.1, approved on #111. It is referenced here, not repeated.

| Rev | Date | Change |
| --- | --- | --- |
| r1 | 2026-11-29 | First contract for FR-13, FR-15, FR-16 and FR-17, plus the Sprint 3 status table and remaining-work plan |

Conventions used by every contract below:
- **Errors:** the existing envelope `{ error: { code, message, fields? } }`. The status codes are 401 `UNAUTHENTICATED`, 403 `FORBIDDEN` / `FORBIDDEN_ORIGIN` / `INVALID_CSRF`, 404 `NOT_FOUND` (no disclosure), 400 `VALIDATION_ERROR` / `INVALID_JSON`, and 413.
- **Writes** need Origin and CSRF.
- **Availability** is always the derived `assetState` (`availability.ts`), and is never stored.
- **Tests** follow the Sprint 2 pattern: API/DB tests against the isolated PostgreSQL test database, client tests in jsdom with mocked HTTP, and Playwright specs on the isolated e2e database.
- **Classes:** "RED" = expected to fail before the implementation; "PRES" = already-correct behaviour that gains coverage.

## 1. FR-13 overdue status (FEAT-05 overdue; BR-12)

**Requirement** (srs.md:67, :90): the due date of each active loan is shown, and an active loan is overdue when its due date has passed. A returned loan is never currently overdue. RTM TC-13.

**Design.** Overdue is **derived at read time** and never stored, the same as availability:
- `overdue = returnedAt === null && now > dueAt`, using the injectable application clock (FEAT-04 M-2).
- Exactly at `dueAt` is **not** overdue: BR-12 says "later than".

| Layer | Change |
| --- | --- |
| API | `loanDto` and `borrowerLoanDto` gain `overdue: boolean` on `/loans/mine`, `/loans/active` and `/loans/:id`. FEAT-05 §4's borrower key set grows by exactly this key, in a versioned FEAT-05 revision. No new endpoint. No schema change. |
| Server | `isOverdue(loan, now)` in `availability.ts`, taking the clock as a parameter, so the before/at/after boundary is unit-tested. |
| UI | Active-loan records show an "Overdue" badge (text, not only colour) and "Due <local time>" for borrowers and custodians. Returned loans never show it. The custodian "Active loans" list sorts overdue loans first, then by `dueAt` ascending. |

**AC:**
- **AC-13-1:** An active loan whose `dueAt` is before now has `overdue: true`. At or before `dueAt` it is `false`.
- **AC-13-2:** A returned loan is `overdue: false`, also when it was returned after `dueAt` (FEAT-05 AC-05R-7).
- **AC-13-3:** The borrower and the custodian see the "Overdue" text badge only on overdue active loans. The custodian list puts overdue loans first.
- **AC-13-4:** No other borrower's loan, and no person name, is exposed by the new key (FEAT-05 §4 privacy rules still hold).

**STS:**

| ID | Level | Input | Expected | AC | Class |
| --- | --- | --- | --- | --- | --- |
| TS-13-01 | Unit | `isOverdue` with the clock at `dueAt − 1 ms`, `= dueAt`, `+ 1 ms`; a returned loan | false, false, true; false | 1, 2 | RED |
| TS-13-02 | API/DB | Fixtures: active past due, active future, returned late; `/loans/mine`, `/loans/active`, `/loans/:id` | `overdue` true/false/false, matching | 1, 2 | RED |
| TS-13-03 | API/DB | Borrower key set after the change | FEAT-05 §4 set + `overdue` exactly | 4 | RED |
| TS-13-04 | Client | Active overdue, active, returned-late loans | badge on the first only; custodian order overdue-first | 3 | RED |
| TS-13-05 | E2E | Fixture loan with `dueAt` in the past (inserted directly) | the borrower and the custodian see "Overdue" | 3 | RED |

## 2. FR-15 edit and retire (FEAT-07 rest; BR-13, BR-05)

**Requirement** (srs.md:69, :91): an authorized custodian updates catalog details and retires an asset. An asset with an active loan can't be retired until it is returned. A retired asset is not borrowable. RTM TC-15.

**Current behaviour** (`8f03034`):
- `PATCH /api/assets/:assetId` exists (`domain.ts:85`). It is scoped, edits `name`/`category`/`description` only, rejects unknown keys, and has no UI. Its validation is first-field-only, like FR-14's baseline G1.
- **No retirement endpoint exists.** `retiredAt` is only set by fixtures.

**Design:**
- **Edit.** Keep `PATCH`. Validation is aligned with FR-14 r1.1 (every invalid field reported, trimmed before the length check). It returns the catalog-style DTO plus `retired`. `assetId` is never editable.
- **Retire.** `POST /api/assets/:assetId/retire`, Custodian with Origin and CSRF, empty body. One transaction, following SDS §5.6:
  1. scope check (else 404);
  2. `SELECT … FROM "Asset" … FOR UPDATE`, the same Asset-first lock order as checkout and return;
  3. re-check the scope under the lock;
  4. already retired → 409 `ASSET_ALREADY_RETIRED`;
  5. an active loan → 409 `ASSET_HAS_ACTIVE_LOAN`;
  6. set `retiredAt = now()` (the application clock);
  7. **close every PENDING request** for the asset (`DECLINED`, `closeReason = ASSET_RETIRED`, `closedBy` = the actor). This needs one enum value, which is the **only schema change** in Sprint 3; it has its own migration and a rollback note.
- **Reactivation** stays outside the API (SDS §5.6).

**Concurrency:**
- A return and a retire serialize on the asset lock: whichever commits first, the other re-reads.
- A checkout and a retire also serialize: a checkout after retirement gets 409 `ASSET_UNAVAILABLE` (BR-13). A retire after a checkout gets `ASSET_HAS_ACTIVE_LOAN`.

**UI** (custodian, own assets):
- "Edit details" opens an inline form with field messages.
- "Retire" uses two-step confirmation, with focus handled the same way as FEAT-04 F-4 and labels that carry the Asset ID (F-7).
- A retired asset disappears from the catalog. The custodian sees it as retired in the FR-17 summary.

**AC:**
- **AC-15-1:** The assigned custodian edits the details. The response and catalog show the trimmed values, and every invalid field is reported. An unassigned custodian or an unknown ID gets 404. A borrower gets 403 and anonymous 401. Nothing changes on any rejection.
- **AC-15-2:** Retiring an asset with no active loan gives 200 with `retired: true`. The asset leaves the catalog and can't be requested or checked out (BR-13). Its PENDING requests are declined with `ASSET_RETIRED`.
- **AC-15-3:** Retiring an asset with an active loan gives 409 `ASSET_HAS_ACTIVE_LOAN`, and nothing changes. After the FEAT-04 return, retiring succeeds.
- **AC-15-4:** A repeated retire gives 409 `ASSET_ALREADY_RETIRED`, and the first `retiredAt` is kept.
- **AC-15-5:** Concurrent retire and checkout, or retire and return, on one asset never leave a retired asset with an active loan.
- **AC-15-6 (UI):** edit and retire flows with confirmation, field messages and accessible names. Borrowers see neither control.

**STS:**

| ID | Level | Input | Expected | AC | Class |
| --- | --- | --- | --- | --- | --- |
| TS-15-01 | API/DB | PATCH valid, padded, all-invalid, unknown key; foreign custodian; borrower; anonymous | 200 trimmed; 400 with all fields; 404; 403; 401; DB unchanged on rejects | 1 | RED (all-fields, trim); PRES (scope, roles) |
| TS-15-02 | API/DB | Retire with no loan; then a borrower request; a checkout of a request created before retirement | 200; catalog excludes it; request 409; checkout 409 `ASSET_UNAVAILABLE`; pending request DECLINED `ASSET_RETIRED` | 2 | RED |
| TS-15-03 | API/DB | Retire with an active loan; return; retire again | 409 `ASSET_HAS_ACTIVE_LOAN`; 200 after return | 3 | RED |
| TS-15-04 | API/DB | Retire twice | 409 `ASSET_ALREADY_RETIRED`; `retiredAt` unchanged | 4 | RED |
| TS-15-05 | API/DB | `Promise.all` retire with checkout; retire with return (×10) | never `retiredAt` set with `returnedAt` null on the asset | 5 | RED |
| TS-15-06 | API/DB | Test transaction holds the asset lock; retire waits; assignment removed | 404, unchanged (the TS-04R-19 pattern) | 1, 5 | RED |
| TS-15-07 | Client | Edit form errors; retire confirm/cancel/Escape focus; borrower | as AC-15-6 | 6 | RED |
| TS-15-08 | E2E | Custodian edits then retires an asset; a borrower no longer sees it | visible end to end | 2, 6 | RED |

## 3. FR-16 catalog search and filter (FEAT-02)

**Requirement** (srs.md:70): search by Asset ID or name, and filter by category and availability. The results match the criteria. RTM TC-16.

**Design:**
- **API.** `GET /api/assets` accepts optional query parameters:
  - `q`: 1–80 characters, case-insensitive substring of `assetId` or `name`;
  - `category`: exact, case-insensitive;
  - `available`: `true` or `false`.

  Unknown parameters, a repeated parameter or an out-of-range value give 400 `VALIDATION_ERROR` with `fields`. The response is the unchanged catalog DTO and order, and retired assets stay excluded (OQ-04). Filtering is done in SQL for `q` and `category`, and on the derived state for `available`. No schema change. A trigram index is out of scope at this inventory size.
- **UI.** The catalog panel gets a search box, a category `<select>` (built from the categories in the unfiltered list) and an availability toggle. Input is debounced at 250 ms. The query is in the URL (`?q=&category=&available=`), so a reload keeps it. An empty result shows "No equipment matches these filters." with "Clear filters". A request in flight never overwrites newer results (the existing superseded-read guard).

**AC:**
- **AC-16-1:** `q` matches the Asset ID or name case-insensitively. `category` and `available` filter exactly. Combinations are ANDed. Every returned item satisfies all the criteria, and no matching non-retired asset is missing.
- **AC-16-2:** Invalid parameters give 400 with `fields`. No parameters gives the unchanged catalog.
- **AC-16-3:** Retired assets never appear, whatever the filter.
- **AC-16-4 (UI):** the controls, URL persistence, the empty state, Clear filters, and stale-response protection.

**STS:**

| ID | Level | Input | Expected | AC | Class |
| --- | --- | --- | --- | --- | --- |
| TS-16-01 | API/DB | Fixture grid (mixed case, categories, checked out, retired); each parameter alone and combined | the result set equals an independently computed expected set | 1, 3 | RED |
| TS-16-02 | API/DB | `q` of 0/81 characters, `available=yes`, unknown parameter, repeated parameter | 400 `fields` | 2 | RED |
| TS-16-03 | API/DB | No parameters | identical to the current catalog response | 2 | PRES |
| TS-16-04 | Client | Typing, select, toggle, reload with URL parameters, a late slow response | as AC-16-4 | 4 | RED |
| TS-16-05 | E2E | Borrower searches, filters, requests from a filtered result | correct cards; the request succeeds | 1, 4 | RED |

## 4. FR-17 custodian inventory summary (FEAT-06; BR-05)

**Requirement** (srs.md:71): a custodian sees total, available, checked-out and retired counts for their authorized assets. The counts agree with the asset list. RTM TC-17.

**Design:**
- **API.** `GET /api/inventory/summary`, Custodian only, no parameters. It returns `{ total, available, checkedOut, retired }`, computed in one query over the assets the caller is assigned to, with each asset classified by `assetState` (RETIRED takes precedence). The invariant `total = available + checkedOut + retired` holds by construction. It also returns `GET /api/inventory/assets`, the custodian's own asset list including retired assets, with `assetState`, so the counts can be reconciled against a list (FR-17 "agree with the asset list"). Both responses are `no-store`.
- **UI.** A custodian "Inventory summary" panel with four labelled counts, refreshed after checkout, return, create, edit and retire (the existing refresh path).

**AC:**
- **AC-17-1:** The counts equal the classification of `/api/inventory/assets` for the caller, and the sum invariant holds.
- **AC-17-2:** Only the caller's assigned assets count. Another custodian's assets never do (BR-05). A borrower gets 403 and anonymous 401.
- **AC-17-3:** After a checkout, a return (FEAT-04), a create (FR-14) or a retire (FR-15), the counts change by exactly the expected ±1 in the right buckets.
- **AC-17-4 (UI):** the panel shows the four counts and refreshes after each action. Borrowers don't see it.

**STS:**

| ID | Level | Input | Expected | AC | Class |
| --- | --- | --- | --- | --- | --- |
| TS-17-01 | API/DB | Custodian with available, checked-out and retired assets, plus a foreign custodian's assets | counts match the list; the foreign assets are excluded; the sum invariant holds | 1, 2 | RED |
| TS-17-02 | API/DB | Borrower; anonymous | 403; 401 | 2 | RED |
| TS-17-03 | API/DB | Checkout → return → create → retire, reading the summary after each | exact ±1 deltas per bucket | 3 | RED |
| TS-17-04 | Client | Panel render and refresh after an action | as AC-17-4 | 4 | RED |
| TS-17-05 | E2E | Custodian checks out and returns; the summary updates | visible end to end | 3, 4 | RED |

## 5. Definition of Done (all four features)

- [ ] This contract is reviewed by DEV4952 and merged into `sprint-3-staging` before any RED commit for these features.
- [ ] Per feature: one test-only RED commit with its log, then GREEN commit(s), with the full server and client suites, lint, builds, and the default and spec 09 Playwright suites, logged with commit IDs. Already-passing tests are reported as PRES.
- [ ] A feature PR into `sprint-3-staging`, approved by the other member, with green CI (available on `sprint-3-staging` since #113).
- [ ] FR-15's single enum migration is reviewed with a rollback note. No other schema change.
- [ ] Production verification of each feature on the final release with authorized synthetic fixtures only, under a plan approved in #105 (retire and create leave persistent records).

## 6. Sprint 3 status at 29 November (Part C AC-C2)

| Feature | Requirement | Contract | Implementation | Verification | Status |
| --- | --- | --- | --- | --- | --- |
| FEAT-07 create | FR-14, BR-13 (ID reuse) | `FEAT-07-asset-create.md` r1.1, approved (#111) | DEV4952, #103 | per its STS TS-14-01 to 15 | Contract approved. Implementation in progress (owner DEV4952). Status in the D2 report reflects the actual PR state at submission. |
| FEAT-05 overdue | FR-13, BR-12 | §1 r1 | — | — | Contract proposed |
| FEAT-07 edit/retire | FR-15, BR-13 | §2 r1 | `PATCH` edit exists (pre-Sprint 3 baseline, no UI); retire not started | — | Contract proposed |
| FEAT-02 search/filter | FR-16 | §3 r1 | — | — | Contract proposed |
| FEAT-06 summary | FR-17, BR-05 | §4 r1 | — | — | Contract proposed |

## 7. Remaining work to 13 December

The plan avoids the 1–11 December examination period except for short review tasks. Target dates are the day the feature PR is merged into `sprint-3-staging`.

| ID | Remaining AC / verification | Achieved now | Owner | Dependency | Target |
| --- | --- | --- | --- | --- | --- |
| FR-14 | AC-14-1 to 8; TS-14-01 to 15; production verification | Contract approved (#111) | DEV4952 | #113 (done, CI available) | 30 Nov |
| FR-13 | AC-13-1 to 4; TS-13-01 to 05 | Contract r1 | yiiipunn | FEAT-05 revision of the borrower key set | 3 Dec |
| FR-15 | AC-15-1 to 6; TS-15-01 to 08; enum migration review | Contract r1; `PATCH` baseline | DEV4952 (edit), yiiipunn (retire) | FR-14 merged; migration review | 6 Dec |
| FR-16 | AC-16-1 to 4; TS-16-01 to 05 | Contract r1 | yiiipunn | none | 7 Dec |
| FR-17 | AC-17-1 to 4; TS-17-01 to 05 | Contract r1 | DEV4952 | FR-15 retire (for the retired bucket) | 9 Dec |
| UAT re-tests | Team 7 re-test of UAT-E01 and the Sprint 2/3 journeys | Part A register | both | Sprint 3 release candidate | 11 Dec |
| Release | Sprint 3 release PR to `main`, tag, pipeline deploy, post-deploy journey and persistence checks, final video | Sprint 2 release prepared (#105) | both, jointly authorized | all of the above; branch protection decision | 12 Dec |
| Final submission | Final report and video | — | both | release | 13 Dec |

Open decisions that can change scope: OQ-02 (creator assignment, FR-14), OQ-04 (retired-asset catalog display, FR-16) and OQ-01 (loan period, which affects FR-13 only through `dueAt`). Each stays with the department owner or project team, as SRS §10 records.
