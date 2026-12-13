# Sprint 3 contracts: FR-13, FR-15, FR-16, FR-17, and the remaining-work plan to 13 December

Status: **Contract r1.1, 2026-11-29**. r1 was approved by DEV4952 and merged in #115 (`68f0cd7`) with four corrections, which r1.1 applies. Issue: #102 (Deliverable 2 Part C). Owner: yiiipunn. Reviewer: DEV4952. No test or code for these features exists yet, and none is written until this contract is reviewed and merged (the #107 M-5 rule). **r1.2 (2026-12-03):** FR-13 is now implemented (#124, PR #130; §6.1), and its owner is DEV4952 with yiiipunn as reviewer. FR-15 to FR-17 status is unchanged.

Baseline: `sprint-3-staging` at `8f03034`. That is Sprint 1, the Lab 7 CR-01 release, Sprint 2 FEAT-04 return (#108) and FEAT-05 readback (#112), and the CI triggers (#110). FR-14 asset creation is a separate contract owned by DEV4952: `FEAT-07-asset-create.md` r1.1, approved on #111. It is referenced here, not repeated.

| Rev | Date | Change |
| --- | --- | --- |
| r1 | 2026-11-29 | First contract for FR-13, FR-15, FR-16 and FR-17, plus the Sprint 3 status table and remaining-work plan |
| r1.1 | 2026-11-29 | DEV4952's review of #115: (1) §7 states the exam-period deviation from plan.md's mitigation honestly; (2) FR-14 target 29 Nov as the D2 Part C workflow; (3) FR-13 sort is client-only, and the affected tests are named; (4) FR-17's two endpoints are described separately |
| r1.2 | 2026-12-03 | Status only, no contract wording change: §6.1 records FR-13 implemented and tested (#124). FR-13 owner moves from yiiipunn to DEV4952 (final-delivery split, #124); yiiipunn reviews. Disclosed deviations from §1: (a) two more existing key-set assertions needed the new key besides those listed (TS-05R-06 in GREEN, e2e spec 10 step 5); (b) TS-13-05 (e2e spec 12) was written in the GREEN commit, not the RED commit (§6.1) |
| r1.3 | 2026-12-04 | Status only, no contract wording change: §6.2 records FR-15 implemented and tested (#125). FR-15 owner is DEV4952 for edit **and** retire (was "DEV4952 (edit), yiiipunn (retire)"; final-delivery split, #125); yiiipunn reviews. `GET /api/inventory/assets` (§4) is implemented early, exactly as §4 defines it, because the FR-15 UI needs the caller's asset list; FR-17 (#126) keeps the summary endpoint, the panel and TS-17-01 to 05. Decisions inside §2 that the contract left open are listed in §6.2 |
| r1.4 | 2026-12-04 | yiiipunn's review of PR #132: §6.2 corrects the migration rollback note (F-01) and the request-vs-retire explanation (F-02), and records the checkout-vs-retire answer, now `ASSET_UNAVAILABLE` as §2 states (F-04), the mobile action sizing (F-05) and edit-form focus. r1.3 was labelled "status only" but also moved FR-15 retire ownership and recorded new decisions (partial edit, `declinedRequests`, editing retired assets through the API); yiiipunn accepted these as the FR-15 reviewer on PR #132 |
| r1.5 | 2026-12-04 | Status only, no wording change to §3: §6.3 records FR-16 implemented and tested (#126, PR #133) and the four decisions §3 left open, which DEV4952 accepted on PR #133 |
| r1.6 | 2026-12-04 | Status only, no wording change to §4: §6.4 records FR-17 implemented and tested (#126, PR #137) and the decisions §4 left open, for yiiipunn's review on PR #137. FR-17 owner is DEV4952, as §7 already states (#126 listed yiiipunn) |
| r1.7 | 2026-12-06 | Status only, no contract wording change: §6.5 records the final release R = `4531801` (release PR #139), which contains FR-13 to FR-17, and the actual dates against the §7 targets. #127 |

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
| UI | Active-loan records show an "Overdue" badge (text, not only colour) and "Due <local time>" for borrowers and custodians. Returned loans never show it. The custodian "Active loans" list sorts overdue loans first, then by `dueAt` ascending. **This sort is done in the client only.** `GET /api/loans/active` keeps its existing `checkedOutAt`-descending order, so no API consumer changes. No existing test asserts the custodian list order (checked: `client/tests/loans-workflow.test.tsx` and `readable-names.test.tsx` use one loan or look records up by text, and e2e 02 only counts records), so no existing expectation changes. TS-13-04 adds the first order assertion in the FR-13 RED commit. If an existing test is found to depend on the order during RED, it will be updated in that RED commit and disclosed, as FEAT-05 did for its label change. |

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
- **API: two endpoints, both Custodian only, no parameters, `Cache-Control: no-store`, scoped to the assets the caller is assigned to (BR-05):**
  - `GET /api/inventory/summary` returns `{ total, available, checkedOut, retired }`. Each assigned asset is classified once by `assetState` (RETIRED takes precedence), so `total = available + checkedOut + retired` holds by construction.
  - `GET /api/inventory/assets` returns the caller's assigned assets, **including retired ones**, as `{ assetId, name, category, assetState }`. It exists so the summary counts can be reconciled against a list (FR-17: "the counts shall agree with the asset list"). The public catalog `GET /api/assets` still excludes retired assets.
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

### 6.1 Status update, 3 December (r1.2)

The 29 November table above is kept unchanged as history.

| Feature | Implementation | Verification | Status |
| --- | --- | --- | --- |
| FEAT-05 overdue (FR-13, BR-12) | DEV4952, #124, branch `feature/124-fr13-overdue`, PR #130 | TS-13-01 to 04: RED in `dffa42b`, then GREEN in `e79a83f`. **TS-13-05 (e2e spec 12) was first committed in GREEN `e79a83f` and has no RED log from this branch**; yiiipunn ran it on `dffa42b` during review and it failed because the badge was missing. Logs in `artifacts/sprint-3/feat05-overdue/` | Implemented and tested; approved by yiiipunn on PR #130 and merged into `sprint-3-staging` (`93c0964`) |

Known limitation (FR-13): overdue is computed when loans are read. A page left open does not change the badge when `dueAt` passes; it appears after the next reload or loan refresh. The checkout and return responses also carry `overdue` through `loanDto`, and it is always `false` there.

### 6.2 Status update, 4 December (r1.3): FR-15

| Feature | Implementation | Verification | Status |
| --- | --- | --- | --- |
| FEAT-07 edit/retire (FR-15, BR-13, BR-05) | DEV4952, #125, branch `feature/125-fr15-edit-retire`; migration `20261204090000_asset_retired_close_reason` | TS-15-01 to 08, all with a RED run in the test-only commit (TS-15-08 e2e spec 13 included); GREEN logs in `artifacts/sprint-3/feat07-edit-retire/` | Implemented and tested on the branch. yiiipunn's review on PR #132 requested changes (F-01 blocking, F-02, F-04, F-05); all are addressed in r1.4, pending re-review |

Decisions taken inside §2 where the contract was silent (for review):
- **Edit body:** only the supplied fields change (partial edit). An empty object is 400. `assetId` in the body is reported as "The Asset ID cannot be changed", and other unknown keys as "Not an asset field". The field limits are FR-14's (name 200, category 100, description 1000).
- **Retire response:** the catalog-style DTO plus `retired`, and also `declinedRequests` (the number of PENDING requests declined in step 7), which the UI uses in its notice.
- **Request submission vs retire** (corrected in r1.4, PR #132 review F-02): not listed in AC-15-5, but tested in TS-15-05 (×10, 3 repeated runs; the reviewer replayed it 3 more times with 0 violations). Two cases protect BR-13:
  - **The locks overlap.** The retire's `FOR UPDATE` on the asset conflicts with the `FOR KEY SHARE` lock that the request insert takes through its foreign key. The request either commits first and is declined in step 7, or it waits and then fails.
  - **No lock overlaps.** The request reads the asset, the retire commits, and then the request inserts. Only the request transaction's **Serializable** isolation protects this case: the FK `FOR KEY SHARE` on a row changed after its snapshot raises 40001 (P2034), the submission retries, and it answers 409 `ASSET_UNAVAILABLE`. At Read Committed this schedule leaves a PENDING request on a retired asset; the reviewer reproduced that by lowering the level. `borrow-requests.ts` now says that BR-13 depends on its Serializable level.
- **Checkout vs retire under contention** (r1.4, review F-04): a checkout that queued on the asset lock while the asset was retired fails with 40001. It previously answered 409 `CHECKOUT_CONFLICT`. It now re-reads the committed state and answers the contracted 409 **`ASSET_UNAVAILABLE`** when the asset is retired (RED `9967823`, then GREEN). Other checkout conflicts keep `CHECKOUT_CONFLICT`.
- **UI:** a custodian "My inventory" panel lists `GET /api/inventory/assets`. Retire is offered only for AVAILABLE assets (a checked-out asset shows "Return the loan before retiring."; the server still enforces 409). Retired assets show no actions. The UI does not edit retired assets, but the API allows it (SDS §5.6 does not forbid it).
- **Migration rollback** (corrected in r1.4, review F-01): an enum value cannot be dropped, so only the application is rolled back. That is safe only **before the first retirement**. After it, a release whose Prisma schema lacks `ASSET_RETIRED` fails on the server when it reads those requests (500 on `GET /api/requests/mine` and `/api/requests/:id`; the reviewer verified this against `93c0964`). The rollback target must then be a build whose schema keeps `ASSET_RETIRED`, or a reviewed data step must first rewrite those rows. The migration header gives the check query and both options. The earlier note ("the older client renders an unknown reason as its raw code") was wrong.
- **UI focus** (r1.4, review observation): the edit form focuses Name when it opens and the first invalid field after a rejected save. Escape, Cancel and a successful save return focus to its Edit button. On narrow screens the action group sizes to its content (review F-05).
- **Lifecycle flag:** retirement declines PENDING requests whether or not `REQUEST_LIFECYCLE_WRITES` is enabled. This is documented in `config.ts`.

### 6.3 Status update, 4 December (r1.5): FR-16

| Feature | Implementation | Verification | Status |
| --- | --- | --- | --- |
| FEAT-02 search and filter (FR-16) | yiiipunn, #126, PR #133, branch `feature/126-fr16-catalog-search`; no schema change | TS-16-01 to 05, each with a RED run before GREEN (TS-16-05 is e2e spec 14). Logs in `artifacts/sprint-3/feat02-search/` | DEV4952 approved `46350e0` on PR #133 and agreed with decisions 1–4 below. Merged with FR-15 (staging `788ccc5`); the review suggestions are addressed and re-review was requested |

Decisions taken inside §3 where the contract was silent (accepted by DEV4952 on PR #133):
1. **Trimming and limits.** `q` and `category` are trimmed; a value that is empty after trimming is 400. The length limits apply to the raw value: `q` 80, and `category` 100 (FR-14's field limit). `%`, `_` and `\` in `q` are literal characters, escaped before the SQL `ILIKE`.
2. **`available`** accepts exactly `true` or `false`. A key with brackets, such as `q[x]`, is reported as an unknown parameter.
3. **Availability control.** The UI uses a select ("Any availability", "Available only", "Checked out only") rather than a toggle, so all three states of `available` are reachable. The wording avoids clashing with the card labels.
4. **Categories.** Options come from the unfiltered catalog, de-duplicated case-insensitively (the first spelling is kept). A URL category that differs only in case selects the matching option.
- **Unfiltered source.** `assets` in the client stays the unfiltered catalog, so the request form, the checkout picker, eligibility and the FR-15 edit form's descriptions never lose an asset because of a filter.
- **No flash while filtering** (PR #133 review suggestion 1). While a newer filtered read is in flight, the previous cards stay on screen with `aria-busy="true"`. A superseded read is aborted and its late response is ignored.

### 6.4 Status update, 4 December (r1.6): FR-17

| Feature | Implementation | Verification | Status |
| --- | --- | --- | --- |
| FEAT-06 inventory summary (FR-17, BR-05) | DEV4952, #126, PR #137, branch `feature/126-fr17-inventory-summary`; no schema change. `GET /api/inventory/summary` (`inventorySummary()` in `asset-maintenance.ts`), `InventorySummary.tsx` | TS-17-01 to 05, each with a RED run in the test-only commit `40e454b` (TS-17-05 is e2e spec 15). The TS-17-04 borrower case already passed before GREEN (PRES). GREEN `6d4324f`. Logs in `artifacts/sprint-3/feat06-summary/` | Implemented and tested; merged with FR-16 (staging `1fe039d`) as `8470a59`. yiiipunn's review on PR #137 requested this entry (F-01) and a refresh test (F-02), both addressed in r1.6; re-review pending |

Decisions taken inside §4 where the contract was silent (for review on PR #137):
1. **Query parameters.** §4 says the endpoint takes none. Any query parameter is 400 `VALIDATION_ERROR` with `fields.query`, rather than being ignored. This matches FR-16's handling of unknown parameters.
2. **Counting.** `inventorySummary()` classifies the same rows as `GET /api/inventory/assets` (`inventoryAssets()`, the same `assetState`). AC-17-1 and the sum invariant therefore hold by construction, and TS-17-01 also pins the exact counts (4/2/1/1). The list and the summary are two separate reads made at the same moments. A change committed between the two reads can make them differ until the next refresh; the next action or reload makes them agree again.
3. **Labels.** The panel is a region "Inventory summary" with a description list: **Total**, **Available**, **Checked out**, **Retired**. "Checked out" follows the catalog's availability wording, not the API key `checkedOut`.
4. **Refresh and errors.** The summary is read on sign-in, after every action (checkout, return, create, edit, retire) through the same refresh as the inventory list, and on retry. During a refresh the current counts stay on screen and the panel has `aria-busy="true"` (review F-02, RED `test(inventory)` commit, then GREEN). A superseded or late response is ignored. A 401 ends the session. Any other failure shows "Inventory summary could not be loaded." with a **Retry summary** button, independent of the inventory list panel.
5. **Placement and roles.** The panel is shown above My inventory, for custodians only. Borrowers never see it and never call the endpoint (TS-17-04). The API answers 403 to borrowers and 401 to anonymous callers (TS-17-02).

### 6.5 Status at the final release, 6 December (r1.7)

R = `4531801` is the merge of release PR #139 (`sprint-3-staging` `49bd0b9` → `main`). DEV4952 merged it on 2026-12-06 at 12:46 ICT, after yiiipunn approved `49bd0b9`. Its tree equals `49bd0b9`.

| Feature | Final PR, approval | Merged into `sprint-3-staging` | §7 target | In R | Deployed |
| --- | --- | --- | --- | --- | --- |
| FR-13 overdue | #130; yiiipunn APPROVED `ccb240a` | `93c0964`, 2026-12-04 02:08 ICT | 3 Dec | Yes | Yes (R, 2026-12-06 17:35 ICT) |
| FR-15 edit and retire | #132; yiiipunn APPROVED `a50a111` | `788ccc5`, 2026-12-04 20:39 ICT | 6 Dec | Yes | Yes (R, 2026-12-06 17:35 ICT) |
| FR-16 search and filter | #133; DEV4952 APPROVED `44c21be` | `1fe039d`, 2026-12-04 21:13 ICT | 7 Dec | Yes | Yes (R, 2026-12-06 17:35 ICT) |
| FR-17 inventory summary | #137; yiiipunn APPROVED `09cbecd` (the "re-review pending" in §6.4 is closed) | `b1c5ded`, 2026-12-05 01:19 ICT | 9 Dec | Yes | Yes (R, 2026-12-06 17:35 ICT) |
| #131 bootstrap wait (not a contract item) | #136; yiiipunn APPROVED `972562d` | `03e02a3`, 2026-12-05 00:34 ICT | — | Yes | Yes (R, 2026-12-06 17:35 ICT) |

FR-13 was merged one day after its target; FR-15, FR-16 and FR-17 were merged before theirs. **Deployed (updated 2026-12-13, review F-01 on #141):** both members authorized deploying R through the workflow on #128. R is deployed: `deploy.yml` run [47614690692](https://github.com/gearstack-studio/kitloop/actions/runs/47614690692) **attempt 3, success**, 2026-12-06 17:35 ICT (DEV4952 approved `lab5-production`), revision `kitloop-45318014f990-20261206103502`, 100% traffic; the workflow's HTTP checks passed (`/`, `/api/health`, `/api/ready` 200; `/api/version` = `45318014f990…`). Tag `v1.0.0-final` (annotated, tag object `74f6a8c`) is on R. On 2026-12-13 R was redeployed with the same SHA (attempt 5, 10:42 ICT, revision `kitloop-45318014f990-20261213034203`, 100% traffic, the same checks passed); `/api/version` still returned R on 2026-12-13 12:09 ICT. Sources: [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439); the job logs of attempts 3 and 5. No comment on #128 records the reason for the 2026-12-13 redeploy. The tag, the post-deploy checks, the UAT re-tests and the final verification results are recorded on #128 and in the RTM final matrix, not here. The §7 table below is kept as the plan.

## 7. Remaining work to 13 December

Target dates are the day the feature PR is merged into `sprint-3-staging`.

**Deviation from plan.md (stated honestly, r1.1).** plan.md's risk register (L109) mitigates the 1–11 December examinations by finishing meaningful Sprint 3 progress by 29 November and leaving only bounded fixes, UAT re-tests, regression and submission for later. This plan does **not** fully meet that mitigation. FR-13, FR-15, FR-16 and FR-17 are scheduled on 3–9 December, inside the exam period.
- **Reason:** Sprint 2 needed rework after the independent reviews of #107 and #108 (the contract r2 and the r2 RED/GREEN cycle), which used the time planned for Sprint 3 before 29 November.
- **What still follows the mitigation:** the meaningful Sprint 3 workflow, FR-14, is targeted for 29 November.
- **Risk and control:** reduced capacity during exams. Each remaining feature is small and bounded (one endpoint plus UI each, with contracts and STS already written). They are spread one per member per slot. If a date slips, the scope is cut to the API and tests first, with the UI after. Any feature not accepted by 12 December is listed as unfinished in the final report, never hidden.

| ID | Remaining AC / verification | Achieved now | Owner | Dependency | Target |
| --- | --- | --- | --- | --- | --- |
| FR-14 | AC-14-1 to 8; TS-14-01 to 15; production verification | Contract approved (#111); implementation PR #118 (review: changes requested) | DEV4952 | #113 (done, CI available) | **29 Nov**: the D2 Part C workflow |
| FR-13 | AC-13-1 to 4; TS-13-01 to 05 | Contract r1; implemented in PR #130 (r1.2) | DEV4952 (r1.2; was yiiipunn) | FEAT-05 revision of the borrower key set | 3 Dec |
| FR-15 | AC-15-1 to 6; TS-15-01 to 08; enum migration review | Contract r1; `PATCH` baseline; implemented on branch `feature/125-fr15-edit-retire` (r1.3, §6.2) | DEV4952 (edit and retire, r1.3; was DEV4952 edit / yiiipunn retire) | FR-14 merged; migration review | 6 Dec |
| FR-16 | AC-16-1 to 4; TS-16-01 to 05 | Contract r1 | yiiipunn | none | 7 Dec |
| FR-17 | AC-17-1 to 4; TS-17-01 to 05 | Contract r1; implemented in PR #137 (r1.6, §6.4) | DEV4952 | FR-15 retire (for the retired bucket) | 9 Dec |
| UAT re-tests | Team 7 re-test of UAT-E01 and the Sprint 2/3 journeys | Part A register | both | Sprint 3 release candidate | 11 Dec |
| Release | Sprint 3 release PR to `main`, tag, pipeline deploy, post-deploy journey and persistence checks, final video | Sprint 2 release prepared (#105) | both, jointly authorized | all of the above; branch protection decision | 12 Dec |
| Final submission | Final report and video | — | both | release | 13 Dec |

Open decisions that can change scope: OQ-02 (creator assignment, FR-14), OQ-04 (retired-asset catalog display, FR-16) and OQ-01 (loan period, which affects FR-13 only through `dueAt`). Each stays with the department owner or project team, as SRS §10 records.
