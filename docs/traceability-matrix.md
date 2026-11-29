# KitLoop Requirements Traceability Matrix

Status: Planned verification; teammate review pending.  
Baseline: [SRS](srs.md), repository revision `c9c8895`, 2026-11-02.  
Feature definitions and review gates: [Feature Inventory](feature-inventory.md).

**CR-01 proposed revision (Lab 7, contract r4, draft; DC-1 option K2a, pending-request quota; [Issue #78](https://github.com/gearstack-studio/kitloop/issues/78); base `e5ed70d`):** BR-14 (r4) and the CR01 cases are traced in the [CR-01 section](#cr-01-revision-borrowing-quota-management). Existing TC-01–TC-28 keep their IDs and checks. Rows with CR-01 regression obligations are marked **[CR-01 r4]**. Review: **PENDING** (DEV4952, PR #79).

## Reading the matrix

Every mandatory FR has one owning feature. BR mappings are many-to-many because constraints cross feature boundaries. Sprint means first verification from the SRS, not implementation completion. All TC IDs below are unique planned test cases, not executed tests or passing evidence. The existing `server/tests/health.test.ts` checks health only and does not establish coverage for these cases. Implementation PRs should reference TC IDs in automated tests or manual evidence and record results and commit references.

## Functional requirements and planned cases

Each row defines the named TC's acceptance checks. API checks include persisted state where the requirement changes data; UI checks confirm observable presentation where relevant.

| FR | Owning feature | Sprint | Related BR | Planned test case and acceptance checks |
| --- | --- | --- | --- | --- |
| FR-01 | FEAT-01 | 1 | BR-03 | TC-01: Seeded Borrower and Custodian can sign in; invalid credentials create no authenticated session. |
| FR-02 | FEAT-01 | 1 | BR-03 | TC-02: Logout ends a valid session; reusing it for a protected call is rejected. |
| FR-03 | FEAT-01 | 1 | BR-03 | TC-03: Current-user response exposes the correct identifier and role; unauthenticated access exposes no identity. |
| FR-04 | FEAT-02 | 1 | — | TC-04: Synthetic catalog lists Asset ID, name, category, description, and availability; separate copies have distinct IDs. |
| FR-05 | FEAT-02 | 1 | BR-08 (2), BR-13 (3) | TC-05: Catalog availability matches the borrowable state of seeded assets in Sprint 1. Extend with checkout/return readback in Sprint 2 and retired assets in Sprint 3. |
| FR-06 | FEAT-03 | 1 | BR-03, BR-10; BR-13 (3) | TC-06: Valid existing borrowable asset produces a returned and saved pending request with requester, asset, and submission time; missing, unknown, or non-borrowable asset is rejected without writes. **[CR-01 r4]** Related BR adds BR-14. TC-06 is unchanged and must stay green; quota acceptance and rejection are CR01-TC01–TC03, TC06–TC09 and TC21. |
| FR-07 | FEAT-03 | 1 | BR-03, BR-04 | TC-07: Borrower sees their newly submitted request with asset/status; another borrower's list and direct record ID cannot expose it. **[CR-01 r4]** The own pending-quota view is CR01-TC10–TC12; TC-07 is unchanged. |
| FR-08 | FEAT-03 | 2 | BR-03, BR-05 | TC-08: Custodian queue includes pending requests with requester and Asset ID for authorized assets; out-of-scope requests are inaccessible. |
| FR-09 | FEAT-04 | 2 | BR-01, BR-02, BR-03, BR-05, BR-06, BR-08, BR-09, BR-11; BR-13 (3) | TC-09: Authorized checkout of an available asset with its pending request and future due date identifies a loan and checks out the request. Invalid role, scope, asset state, request state/asset match, or due date produces no transition. |
| FR-10 | FEAT-04 | 2 | BR-02, BR-06, BR-08, BR-09, BR-11 | TC-10: Checkout persists exactly one active loan with asset, borrower, request, checkout time, due date, and custodian; reload and restart preserve the record. |
| FR-11 | FEAT-05 | 2 | BR-03, BR-04 | TC-11: Borrower sees only their active and returned loans, with checkout/due/return information when present; foreign loan IDs are denied. |
| FR-12 | FEAT-04 | 2 | BR-03, BR-05, BR-07, BR-08 | TC-12: Authorized return closes an active loan with one return time and restores non-retired availability; wrong role/scope, inactive loan, and repeated return leave state unchanged. |
| FR-13 | FEAT-05 | 3 | BR-12 | TC-13: Every active loan shows its due date; controlled time before or exactly at due time is not overdue, after due time is overdue, and returned loans are never currently overdue. |
| FR-14 | FEAT-07 | 3 | BR-03, BR-05 | TC-14: Authorized create with unique Asset ID and required details appears in catalog; duplicate/missing details and unauthorized create fail without writes. |
| FR-15 | FEAT-07 | 3 | BR-02, BR-03, BR-05, BR-13 | TC-15: Authorized detail edits persist; retirement succeeds only without an active loan, prevents borrowing/checkout, and succeeds after return; unauthorized edits fail without writes. |
| FR-16 | FEAT-02 | 3 | BR-13 | TC-16: Search by Asset ID/name and category/availability filters, separately and combined, return matching assets; no-match results are empty and retired assets are excluded from borrowable results. |
| FR-17 | FEAT-06 | 3 | BR-03, BR-05, BR-08, BR-13 | TC-17: Authorized summary total/available/checked-out/retired counts agree with the scoped asset list after checkout, return, and retirement; foreign inventory is excluded. |

## Business-rule coverage

Dedicated rule cases supplement the FR cases; all rejected operations must preserve affected records.

| BR | Related features | First sprint | Planned verification |
| --- | --- | --- | --- |
| BR-01 | FEAT-04 | 2 | TC-09 rejects unavailable, retired, and out-of-scope checkout. Use seeded retired state before administration arrives. |
| BR-02 | FEAT-04, FEAT-07 | 2 | TC-10 and TC-19 verify at most one active loan per asset; TC-15 later checks retirement while loaned. |
| BR-03 | FEAT-01, FEAT-03, FEAT-04, FEAT-05, FEAT-06, FEAT-07 | 1 | TC-18: For every protected operation introduced, unauthenticated calls return unauthorized and wrong-role calls forbidden, without mutation. Extend each sprint. |
| BR-04 | FEAT-01, FEAT-03, FEAT-05 | 1 | TC-07 covers foreign requests including direct IDs; TC-11 extends ownership checks to loans in Sprint 2. |
| BR-05 | FEAT-01, FEAT-03, FEAT-04, FEAT-06, FEAT-07 | 2 | TC-08, TC-09, TC-12 check scoped queue/checkout/return; TC-14, TC-15, TC-17 extend to administration/reporting in Sprint 3. |
| BR-06 | FEAT-03, FEAT-04 | 2 | TC-09 checks pending status and Asset ID match; TC-20 checks atomic `PENDING` to `CHECKED_OUT` transition, loan creation, and failure rollback. |
| BR-07 | FEAT-04 | 2 | TC-12 checks active-only return, one timestamp, and unchanged state on repeat; TC-20 checks atomic return rollback. |
| BR-08 | FEAT-02, FEAT-04, FEAT-06 | 2 | TC-05, TC-09, TC-12 verify availability agrees with active-loan state after checkout/return; TC-17 later checks counts. |
| BR-09 | FEAT-04 | 2 | TC-19: Send concurrent checkouts of two pending requests for one Asset ID against PostgreSQL; exactly one succeeds, one active loan exists, and the loser receives conflict with its request still pending. |
| BR-10 | FEAT-03 | 1 | TC-21: Requests from two different borrowers for the same borrowable asset coexist as pending; submission creates no loan, reservation, or availability change. Duplicate pending submissions by the same borrower return 409, including concurrent submissions, and leave only one pending record. See the FEAT-03 implementation contract and automated tests. **[CR-01 r4]** Unchanged. Duplicate precedence over the quota is CR01-TC09; different borrowers requesting one asset is CR01-TC10. |
| BR-11 | FEAT-04 | 2 | TC-09 rejects missing, invalid, past, and exactly-current due dates; accepts a future due date using controlled checkout time. |
| BR-12 | FEAT-05 | 3 | TC-13 verifies the strict time boundary and exclusion of returned loans. |
| BR-13 | FEAT-02, FEAT-03, FEAT-04, FEAT-06, FEAT-07 | 3 | TC-05, TC-06, TC-09, TC-15, TC-16, TC-17 verify retired assets are non-borrowable, reject requests/checkout, and appear correctly in summary counts. |
| BR-14 **[CR-01 r4, proposed]** | FEAT-03 (owner); FEAT-04 (checkout lowers P) | 1 (CR-01, Lab 7) | The 19 active CR01 cases ([CR-01 STS](labs/lab-07/CR-01-STS.md)): pending-limit boundaries, no-write rejection, active-loan independence, recovery by checkout, cancel, decline and auto-decline, historical records, concurrency, precedence, isolation, UI, persistence, controlled activation. TC04 is superseded and TC15 is deferred. |

## Cross-cutting quality requirements

These cases retain the SRS quality baseline without inventing additional product features.

| NFR | Related features | First sprint | Planned verification |
| --- | --- | --- | --- |
| NFR-01 | FEAT-01 and all protected domain operations | 1 | TC-18 plus TC-07/TC-11 for direct foreign-record access; extend to new endpoints each sprint. |
| NFR-02 | FEAT-01 | 1 | TC-22: Inspect seeded password storage for non-plaintext values, environment configuration, and ignore rules for secrets; verify valid/invalid sign-in through TC-01. Do not record secrets in evidence. |
| NFR-03 | All features as introduced | 1 | TC-23: Exercise missing, malformed, and rule-violating input on each write operation; expect a client error with usable field/rule message and unchanged database state. |
| NFR-04 | All features as introduced | 1 | TC-24: Force an internal integration-test failure; verify consistent error format with no stack, SQL, credentials, or internal paths. |
| NFR-05 | FEAT-02, FEAT-03, FEAT-04, FEAT-05, FEAT-07 | 2 | TC-25: Restart/readback of assets, requests, and loans against PostgreSQL; attempt duplicate Asset IDs and duplicate active loans and verify database constraints reject them. |
| NFR-06 | FEAT-04 | 2 | TC-20: Inject failure between related checkout writes and between return writes; verify complete rollback. Successful paths commit all related state. TC-19 covers simultaneous checkout. |
| NFR-07 | All features delivered through Sprint 2 | 2 | TC-26: Teammate follows clean-checkout prerequisites, environment examples, install, migration/seed, build, and test instructions for app/test database; record commands and results. |
| NFR-08 | All features | 3 | TC-27: Run documented client/server builds, review environment/migration deployment checklist, and record deployed health/sign-in/catalog/request/checkout/return smoke evidence with synthetic data. |
| NFR-09 | All features | 3 | TC-28: Audit implemented tests against every BR transition and authorization boundary in this RTM; run documented full build/test commands and record passing results before handoff. |

## Coverage and review disposition

The plan maps 17/17 FR to exactly one of seven features, 13/13 BR to planned cases, and 9/9 NFR to planned checks. Sprint 1 includes all seven in-scope FR (FR-01–FR-07), three BR (BR-03, BR-04, BR-10), and four NFR (NFR-01–NFR-04). Sprint 2 first verifies FR-08–FR-12, BR-01/BR-02/BR-05–BR-09/BR-11, and NFR-05–NFR-07. Sprint 3 first verifies FR-13–FR-17, BR-12/BR-13, and NFR-08/NFR-09. Earlier cases remain regression obligations.

Coverage here means planned traceability, not implemented behavior. TC-01–TC-28 remain planned until linked implementation evidence exists. Human review by both team members and a reviewed PR remain pending in the [inventory review table](feature-inventory.md#decisions-and-review). Reviewers should confirm the SRS baseline, complete ID coverage, non-overlapping FR ownership, sprint boundaries, negative cases, and unresolved OQ treatments before approval.

## CR-01 revision: Borrowing Quota Management

**Revision:** CR-01 contract r4 (draft), DC-1 option K2a (pending-request quota only), base `e5ed70d`. **Status:** contract approved (PR #79, `7519274`) and decisions agreed (2026-11-26 21:48 ICT); planned verification; no CR01 case is implemented or executed yet. Sources: [Issue #78](https://github.com/gearstack-studio/kitloop/issues/78), [impact analysis](labs/lab-07/CR-01-impact-analysis.md), [acceptance criteria](labs/lab-07/CR-01-acceptance-criteria.md), [STS](labs/lab-07/CR-01-STS.md).

### Requirement → acceptance → test → module (active r4)

| Requirement | AC | Active tests | Affected modules (candidate Part B) | Issue | Existing regression |
| --- | --- | --- | --- | --- | --- |
| BR-14 limit P < 2; no writes | AC01–AC03 | TC01–TC03 | `server/src/borrow-requests.ts`; new `server/src/borrowing-quota.ts` | #80, #81 | TC-06, TC-21, TC-23 |
| BR-14 (c): active loans irrelevant | AC21 | TC21 | same | #80, #81 | TC-11 |
| BR-14 (c): terminal requests excluded | AC06 | TC06 | same | #81 | lifecycle suites |
| BR-14 (d): historical P ≥ 3 | AC07, AC16 | TC07, TC16 | same | #81 | TC-09 |
| BR-14 (e), BR-06: checkout lowers P | AC05 | TC05 | none (`server/src/checkout.ts` unchanged) | #81 | TC-09, TC-10, TC-19, TC-20 |
| BR-14 (e): cancel, decline, auto-decline restore capacity | AC13, AC14 | TC13, TC14 | none (`server/src/request-lifecycle.ts` unchanged) | #81, #83 | lifecycle suites |
| BR-14 (b): concurrency | AC08, AC20 | TC08, TC20 | `server/src/borrow-requests.ts` | #81 | TC-19, TC-21 |
| BR-03, BR-10, BR-13, NFR-01, NFR-03: preserved errors | AC09, AC17 | TC09, TC17 | `server/src/domain.ts` | #81 | TC-06, TC-18, TC-21, TC-23, TC-24 |
| BR-04, FR-07, NFR-01: isolation, privacy | AC10 | TC10 | `server/src/domain.ts` (`GET /borrowing-quota`) | #81 | TC-07, TC-08, TC-11 |
| FR-07: quota UI, UI after recovery | AC11, AC18 | TC11, TC18 | `client/src/App.tsx`, `borrowEligibility.ts`, `components/Requests.tsx`, `components/Catalog.tsx` | #82 | client `requests`, `borrow-workflow`, `navigation`, `borrower-navigation`, `request-lifecycle`; E2E `02`, `04`–`07` |
| BR-14, NFR-05: persistence | AC12 | TC12 | `server/src/borrowing-quota.ts` | #81, #85 | TC-10, TC-25 |
| BR-14 (g): controlled activation | AC19 | TC19 | `server/src/config.ts`, `server/src/auth.ts`, `server/src/domain.ts`, `client/src/App.tsx`; deploy plumbing | #81, #85 | `runtime-config.test.ts`, `lifecycle-rollout.test.ts` |
| Release dependency DEP-LC | AC19-S6 | RG-01 (release evidence, not a test) | production configuration | #83 | — |
| Release evidence | — | RG-03, RG-04, RG-05.E1–E11 ([impact analysis §20.3–§20.4](labs/lab-07/CR-01-impact-analysis.md#203-release-gates-r4)) | `lab5-production` | #85 | — |

### Inactive (superseded or deferred)

| Item | Disposition |
| --- | --- |
| CR01-AC04 / TC04 (combined limit rejection) | **Superseded** by DC-1; replaced by AC21 / TC21 |
| CR01-AC15 / TC15 (recovery by return) | **Deferred** with the combined limit; FR-12 is #84 |
| RG-02 (FR-12 production evidence) | **N/A to r4**; recommended to #84 |

### Regression obligations on existing cases

| Existing TC | Why CR-01 affects it | Obligation |
| --- | --- | --- |
| TC-06, TC-07 | Same endpoints | Unchanged checks pass; fixture-only isolation |
| TC-08 | The queue reads the same requests | Unchanged |
| TC-09, TC-10, TC-19, TC-20 | Checkout must stay quota-free and atomic; it now lowers P | Unchanged; plus CR01-TC05 and TC07 |
| TC-11 | Loan views; loans must not affect the quota | Unchanged; CR01-TC21 |
| TC-18 | New protected route | Extend: 401 and 403 for `GET /borrowing-quota` (CR01-TC09) |
| TC-21 | Concurrency and duplicates share the submission transaction | Unchanged; CR01-TC09 and TC10 |
| TC-23 | New rule violation | Extend: no writes on rejection (CR01-TC03) |
| TC-24, TC-25 | Safe errors, persistence | Unchanged; CR01-TC12 |

### CR-01 coverage disposition

When accepted, the baseline becomes 17/17 FR, **14/14 BR** and 9/9 NFR mapped to planned cases. 19 active acceptance criteria (AC01–AC03, AC05–AC14, AC16–AC21) map one-to-one to 19 active cases. AC04 and TC04 are superseded; AC15 and TC15 are deferred. No existing TC ID is removed or redefined. Fixture-only changes are listed in [impact analysis §14](labs/lab-07/CR-01-impact-analysis.md#14-regression-protection-strategy-l7a-ev12).

## Deliverable 2 verification status (2026-11-29)

This section was added for Deliverable 2 Part D (#104). It does **not** rewrite the planned-case tables above, which stay the design-of-record. Each row records the executed verification on the Sprint 2 integration state.

**Version tested:** `sprint-2-staging` `25565f5` (= `sprint-3-staging` `8f03034` code, the same tree).
- CI: Pull Request CI [run 46261644406](https://github.com/gearstack-studio/kitloop/actions/runs/46261644406) ("Build, test and Docker smoke") and E2E quota [run 46261644394](https://github.com/gearstack-studio/kitloop/actions/runs/46261644394), both **success**.
- Local isolated runs on the same tree: server 189/189 and client 122/122 (`artifacts/deliverable-2/part-b/feat05-logs/71`, `72b`), spec 09 7/7, default Playwright 99 passed / 2 skipped with spec 10 (PR #114).

**Release and production (updated 2026-11-29 21:05 ICT):** Sprint 2 is **released to `main`** as `7028470`, tagged `sprint-2` (#117, merged at the verified head `0f8f1c0` = `25565f5` + spec 10). It is **not deployed**: `LAB5_DEPLOY_ENABLED=false`, so production still serves `69d4963` (the Sprint 1 + CR-01 release). The deploy and the production verification are Part E (#105).

**Result values:**
- **PASS:** an executed test exists and passed on the version above.
- **PASS (pre-D2):** verified on the accepted baseline and still green in the suites above.
- **UNCOVERED / PLANNED:** no executed test yet. These are never counted as passed.

### Functional requirements

| FR | Feature | Sprint | Executed tests (file-level) | Result | Version |
| --- | --- | --- | --- | --- | --- |
| FR-01–FR-03 | FEAT-01 | 1 | `server/tests/auth.test.ts`; `client/tests/navigation.test.tsx`; `e2e/tests/01-auth-catalog.spec.ts`, `03-access-control.spec.ts` | PASS | `25565f5` |
| FR-04, FR-05 | FEAT-02 | 1 | `server/tests/catalog.test.ts`, `availability.test.ts`; e2e 01, 02 | PASS | `25565f5` |
| FR-06, FR-07 | FEAT-03 (+ CR-01) | 1 | `server/tests/borrow-requests.test.ts`, `borrowing-quota*.test.ts`, `request-lifecycle.test.ts`; client `borrow-workflow`, `requests`, `borrowing-quota`; e2e 02, 04, 09 | PASS | `25565f5` |
| FR-08 | FEAT-03 | 1 (BC-01) | `server/tests/checkout.test.ts` (scoped queue), `request-lifecycle.test.ts`; e2e 02 | PASS | `25565f5` |
| FR-09, FR-10 | FEAT-04 | 1 (BC-01) | `server/tests/checkout.test.ts`, `checkout-unit.test.ts`, `loan-duration.test.ts`; client `checkout*`; e2e 02, 05 | PASS | `25565f5` |
| FR-11 (active) | FEAT-05 | 1 (BC-01) | `client/tests/loans-workflow.test.tsx`; e2e 02, 06 | PASS (pre-D2) | `25565f5` |
| **FR-11 (returned)** | FEAT-05 | **2** | `server/tests/returned-loans.test.ts` TS-05R-01/02/04/05/06, `returned-loans-unit.test.ts` TS-05R-03; `client/tests/returned-loans.test.tsx` TS-05R-08–11; restart script TS-05R-07; e2e spec 10 TS-05R-12 (PR #114) | PASS (TS-05R-12: spec 10 merged by #114, `0f8f1c0`; 6/6 locally, run independently by DEV4952) | `25565f5`; `0f8f1c0` for spec 10 |
| **FR-12** | FEAT-04 | **2** | `server/tests/loan-return.test.ts` TS-04R-01–10, 16, 17, 19; `loan-return-clock.test.ts` TS-04R-18; `loan-return-unit.test.ts` TS-04R-11; `client/tests/loan-return.test.tsx` TS-04R-12–14, 20, 21; e2e spec 10 TS-04R-15 (PR #114) | PASS (TS-04R-15: spec 10 merged by #114, `0f8f1c0`; 6/6 locally); released in `sprint-2` (`7028470`); production verification PLANNED (#105) | `25565f5`; `0f8f1c0` for spec 10 |
| FR-13 | FEAT-05 overdue | 3 | — | PLANNED: contract `sprint-3-contracts.md` §1 (PR #115), TS-13-01–05 | — |
| FR-14 | FEAT-07 create | 3 | `server/tests/asset-create.test.ts`, `server/tests/asset-create-unit.test.ts`, `client/tests/asset-create.test.tsx`, `e2e/tests/11-asset-create.spec.ts`; TS-14-14 restart readback `artifacts/deliverable-2/part-c/feat07-restart-readback.sh` | **PASS** on `sprint-3-staging` `00f5508` (#118): contract FEAT-07 r1.1 (#111), TS-14-01–15, evidence `artifacts/deliverable-2/part-c/feat07-asset-create-evidence.md`. Production verification: PLANNED (#105) | — |
| FR-15 | FEAT-07 edit/retire | 3 | — (`PATCH` edit exists without UI or tests; no retire endpoint) | UNCOVERED: contract §2 (PR #115) | — |
| FR-16 | FEAT-02 search | 3 | — | PLANNED: contract §3 (PR #115) | — |
| FR-17 | FEAT-06 summary | 3 | — | PLANNED: contract §4 (PR #115) | — |

### Business rules

| BR | Executed tests (file-level) | Result |
| --- | --- | --- |
| BR-01 unavailable/retired/out-of-scope checkout | `checkout.test.ts`, `availability.test.ts` | PASS |
| BR-02 one active loan per asset | `checkout.test.ts` (concurrent and repeated checkout); FEAT-04 P-08 re-checkout cycle | PASS |
| BR-03 authentication and role | `auth.test.ts`, `loan-return.test.ts` TS-04R-06, `returned-loans.test.ts` TS-05R-05; e2e 03 | PASS |
| BR-04 own records only | `borrow-requests.test.ts`, `readable-names.test.ts`, `returned-loans.test.ts` TS-05R-04; e2e 06, spec 10 test 6 | PASS |
| BR-05 custodian scope | `checkout.test.ts`, `request-lifecycle.test.ts`, `loan-return.test.ts` TS-04R-07 and **TS-04R-19** (re-check under lock) | PASS for checkout, return, queue. Edit and report: PLANNED (FR-15, FR-17). |
| BR-06 checkout of a pending request | `checkout.test.ts` | PASS |
| BR-07 return once | `loan-return.test.ts` TS-04R-04/05 | PASS |
| BR-08 availability follows loans | `availability.test.ts`, `catalog.test.ts`, `loan-return.test.ts` TS-04R-02/03 | PASS |
| BR-09 concurrent checkout | `checkout.test.ts`, `checkout-unit.test.ts` | PASS |
| BR-10 request doesn't reserve | `borrow-requests.test.ts` | PASS |
| BR-11 due date after checkout | `checkout.test.ts`, `loan-duration.test.ts`; e2e 05 | PASS |
| BR-12 overdue | — | PLANNED (FR-13, TS-13-01) |
| BR-13 retired excluded | `catalog.test.ts`, `availability.test.ts`, `loan-return.test.ts` TS-04R-03 (fixture-retired asset) | PASS for exclusion. Retirement operation: PLANNED (FR-15). |
| BR-14 pending-request quota (CR-01 r4) | `borrowing-quota.test.ts`, `borrowing-quota-unit.test.ts`; client `borrowing-quota.test.tsx`; e2e 09; production RG-05 E1–E11 (#85) | PASS; **in force in production** since 2026-11-29 00:17 ICT |

### Important NFRs

| NFR | Executed verification | Result |
| --- | --- | --- |
| NFR-01 | `auth.test.ts` and the role/anonymous cases in each feature suite; e2e 03 | PASS |
| NFR-02 | `seed-policy.test.ts`, `bootstrap.test.ts`; hashed passwords | PASS |
| NFR-03 | field/JSON/body cases in `loan-return.test.ts` TS-04R-08, `checkout.test.ts`, `borrow-requests.test.ts` | PASS (FR-14 all-fields: TS-14-04/05, #118) |
| NFR-04 | forced-failure TS-04R-09 (sanitized 500), `health.test.ts` | PASS |
| NFR-05 | restart readback: Part A R-01–R-03, TS-05R-07; DB constraints `Loan_one_active_per_asset`, `Loan_return_*` | PASS (duplicate Asset ID API path: TS-14-03, and after restart TS-14-14, #118) |
| NFR-06 | `checkout.test.ts` (atomic, concurrent); `loan-return.test.ts` TS-04R-05/09 | PASS |
| NFR-07 | Part A §7 reproduction from a clean checkout | PASS (Part A, `69d4963`) |
| NFR-08 | Lab 5 pipeline releases; production `/api/version` = `69d4963` | PASS for the Sprint 1/CR-01 release. The Sprint 2/3 release is PLANNED (#105). |
| NFR-09 | the full suites above | PASS at Sprint 2. Sprint 3 BR coverage (BR-12, retirement) is PLANNED. |

### Coverage gaps and planned final verification

1. FR-13, FR-15 to FR-17, BR-12, and the BR-05/BR-13 edit, report and retirement paths have **no executed tests** in this version. They are contracted (#111, #115, r1.1 #120). FR-14 met its 29 Nov target: it is merged into `sprint-3-staging` (#118, `00f5508`) with its tests (see the FR-14 row). FR-13 and FR-15–FR-17 are targeted for 3–9 Dec, a stated deviation from plan.md's exam-period mitigation (`sprint-3-contracts.md` r1.1 §7).
2. Sprint 2 (FR-11 returned, FR-12) is **released to `main`** (`7028470`, tag `sprint-2`, #117) but **not yet deployed or production-verified**. #105 holds the pipeline deploy and the synthetic production verification.
3. Spec 10 (TS-04R-15 = TS-05R-12) is merged (#114, `0f8f1c0`) and is part of the `sprint-2` release. It passed 6/6 locally for its author and again in an independent run by the reviewer. CI does not run the default Playwright suite, so this evidence is local.
4. Final verification on the Sprint 3 release candidate: the full server, client and Playwright suites (including specs 09–11), the cross-feature regression (return ↔ availability ↔ quota ↔ new assets), and the post-deploy journey and persistence checks (#105, by 12 Dec).
