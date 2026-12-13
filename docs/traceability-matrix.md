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

> **Historical section (frozen, labelled 2026-12-04 for #127).** Every "PASS" in this section is a Deliverable 2 result on the commit named in its row (`25565f5`, `0f8f1c0`, `00f5508` or `69d4963`). None of them is a final-delivery result. The final results go in the [final matrix](#final-delivery-verification-matrix-preparation-2026-12-04), where they are PENDING-FINAL until the final run. Statements below about deployment were true on 2026-11-29 before 23:01 ICT; `e7c8401` was then deployed manually (issue #105 comment 7258549147). The local server 189/189 and client 122/122 runs cited below were logged at `0eab379` (`artifacts/deliverable-2/part-b/feat05-logs/71-green-client-test.log`, `72b-green-server-test-alone.log`), whose code is identical to `25565f5`: the two commits differ only in `artifacts/`. The only edits made to this section on 2026-12-04 are the FR-13 and BR-12 AC IDs that DEV4952 asked for on #127.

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
| FR-13 | FEAT-05 overdue | 3 | — | PLANNED at D2: contract `sprint-3-contracts.md` §1 (PR #115), AC-13-1 to AC-13-4, TS-13-01–05. *(IDs corrected 2026-12-04, #127: these are the contract AC IDs, not the issue #124 labels AC-13.1–AC-13.5. FR-13 was implemented after D2 in PR #130; see the final matrix.)* | — |
| FR-14 | FEAT-07 create | 3 | `server/tests/asset-create.test.ts`, `server/tests/asset-create-unit.test.ts`, `client/tests/asset-create.test.tsx`, `e2e/tests/11-asset-create.spec.ts`; TS-14-14 restart readback `artifacts/deliverable-2/part-c/feat07-restart-readback.sh` | **PASS** on `sprint-3-staging` `00f5508` (#118): contract FEAT-07 r1.1 (#111), TS-14-01–15, evidence `artifacts/deliverable-2/part-c/feat07-asset-create-evidence.md`. Production verification: PLANNED (#105) | — |
| FR-15 | FEAT-07 edit/retire | 3 | — (`PATCH` edit exists without UI or tests; no retire endpoint) | UNCOVERED: contract §2 (PR #115). *(2026-12-04, #127: FR-15 was implemented after D2 in PR #132; see the final matrix.)* | — |
| FR-16 | FEAT-02 search | 3 | — | PLANNED: contract §3 (PR #115). *(2026-12-04, #127: FR-16 was implemented after D2 in PR #133; see the final matrix.)* | — |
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
| BR-12 overdue | — | PLANNED at D2 (FR-13 contract AC-13-1 and AC-13-2; TS-13-01, TS-13-02). *(Corrected 2026-12-04, #127; implemented after D2 in PR #130; see the final matrix.)* |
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

1. FR-13 (contract AC-13-1 to AC-13-4; TS-13-01 to TS-13-05), FR-15 to FR-17, BR-12, and the BR-05/BR-13 edit, report and retirement paths have **no executed tests** in this version. *(2026-12-04, #127: FR-13 and BR-12 were implemented after D2 in PR #130; see the final matrix and its coverage gaps.)* They are contracted (#111, #115, r1.1 #120). FR-14 met its 29 Nov target: it is merged into `sprint-3-staging` (#118, `00f5508`) with its tests (see the FR-14 row). FR-13 and FR-15–FR-17 are targeted for 3–9 Dec, a stated deviation from plan.md's exam-period mitigation (`sprint-3-contracts.md` r1.1 §7).
2. Sprint 2 (FR-11 returned, FR-12) is **released to `main`** (`7028470`, tag `sprint-2`, #117) but **not yet deployed or production-verified**. #105 holds the pipeline deploy and the synthetic production verification.
3. Spec 10 (TS-04R-15 = TS-05R-12) is merged (#114, `0f8f1c0`) and is part of the `sprint-2` release. It passed 6/6 locally for its author and again in an independent run by the reviewer. CI does not run the default Playwright suite, so this evidence is local.
4. Final verification on the Sprint 3 release candidate: the full server, client and Playwright suites (including specs 09–11), the cross-feature regression (return ↔ availability ↔ quota ↔ new assets), and the post-deploy journey and persistence checks (#105, by 12 Dec).

## Final delivery verification matrix (preparation, 2026-12-04)

Issue #127 (Final Delivery Part C). This section is the requirement-to-verification matrix for the final release. It is **prepared, not filled**: the final release does not exist yet.

**Result rule (#127 AC-C3).** A **Final result** says PASS, FAIL, SKIPPED or INCOMPLETE only when the named tests were executed on the final release commit R, and it names the run (L-R, defined in the abbreviations). Otherwise it stays **PENDING-FINAL**. Until 2026-12-06 every cell was PENDING-FINAL, because the final release did not exist. The **Final commit** column names R; the tag `v1.0.0-final` (tag object `74f6a8c`) was created on R after the deploy ([#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439)). The **Historical result** column only repeats a result that a log in `artifacts/` (or a GitHub record) shows, and always names the commit. A historical result is not a final result.

**Version inspected:** `sprint-3-staging` `1fe039d` (merge of PR #133, 2026-12-04). First prepared at `93c0964` (merge of PR #130); between the two commits only FR-15 (PR #132, `788ccc5`) and FR-16 (PR #133) code and tests were added, and the existing client tests gained a mock answer for `GET /api/inventory/assets` (no test renamed or removed). "Actual test" lists only files that exist on `1fe039d` (`server/tests`, `client/tests`, `e2e/tests`, and scripts in `artifacts/`). A test that exists only on an open PR branch is named as such and is not counted.

**Final release refresh (2026-12-06).** The final release is **R = `4531801`** (`main`, merge of release PR #139, 2026-12-06; its tree equals `sprint-3-staging` `49bd0b9`). Between `1fe039d` and R the code gained FR-17 (PR #137) and the #131 bootstrap wait (PR #136); no existing test was renamed or removed (existing client tests gained a mock answer for `GET /api/inventory/summary`; `checkout-workflow.test.tsx` scopes one `getByText` to the catalog). "Actual test" now lists files that exist on R. The **Final result** column is filled only from **L-R** (below), a run on R itself, and the **Final commit** column is `4531801`. A row stays **PENDING-FINAL** when its check needs a signed-in check on the deployed R (Part D, #128) or independent UAT; a row is **INCOMPLETE** when part of its planned check was not re-run on R, and the cell says which part. **L-R** = yiiipunn's independent local run on R, 2026-12-06 (`artifacts/final/independent-regression-R/`): server 274/274, client 154/154 (files run one at a time; see F.4), Playwright default 119 passed and 2 skipped, spec 09 7/7, builds, lint and e2e typecheck exit 0, restart readbacks TS-05R-07, TS-14-14 and R-01–R-03 PASS, the Sprint 1 journey C-01–C-20 20/20, and the NFR-02 inspection. L-R is local: it does not show the deployed behaviour.

**Abbreviations.** S = `server/tests/`, C = `client/tests/`, E = `e2e/tests/`. "D2 run" = the Deliverable 2 local runs at `0eab379` (code identical to `25565f5`): server 189/189 (`artifacts/deliverable-2/part-b/feat05-logs/72b-green-server-test-alone.log`), client 122/122 (`…/71-green-client-test.log`). "Part A run" = Deliverable 2 Part A runs at `69d4963`: server 158/158, client 105/105, Playwright 93 passed (`artifacts/deliverable-2/part-a/logs/server-build-test.log`, `client-test-lint-build.log`, `e2e-playwright.log`). "FR-14 run" = `6ded3df`: server 240/240, client 129/129 (`artifacts/deliverable-2/part-c/feat07-asset-create-r2-green-server.log`, `…-r2-green-client.log`). "FR-13 run" = GREEN `e79a83f`: server 248 passed, 1 failed (`bootstrap.test.ts` "serializes concurrent reruns", a local timeout that the README reports as pre-existing and unrelated), client 132/132, Playwright 105 passed and 2 skipped (`artifacts/sprint-3/feat05-overdue/logs/30-green-server-test.log`, `32-green-client-test.log`, `36-green-playwright-default.log`). "FR-15 run" = the review-GREEN runs of PR #132 (the README does not state their commit; the PR head after the fix is `a50a111`): server 264 passed, 1 failed (the same `bootstrap.test.ts` local timeout, #131), client 141/141, Playwright 110 passed and 2 skipped, spec 09 7/7 (`artifacts/sprint-3/feat07-edit-retire/logs/50-review-server-test.log`, `52-review-client-test.log`, `56-review-playwright-default.log`, `57-review-playwright-quota.log`). "FR-16 run" = `44c21be` (PR #133 head): server 270/270, client 149/149, Playwright 115 passed and 2 skipped, spec 09 7/7 (`artifacts/sprint-3/feat02-search/logs/60-sugg-server-full.log`, `62-sugg-client-full.log`, `66-sugg-playwright-default.log`, `67-sugg-playwright-quota.log`).

### F.1 Functional requirements

| FR | Feature | Sprint (planned → actual) | AC / target | Planned test | Actual test on R `4531801` (file: test name or ID) | Historical result (labelled) | Final result | Final commit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FR-01 | FEAT-01 | 1 → 1 | AC-FEAT-01-01, -02, -12 | TC-01 | S `auth.test.ts`: "rejects invalid login without creating a session", "logs in both roles and retrieves server-derived identity"; E `01-auth-catalog.spec.ts`: "rejects invalid credentials with one generic message" | Part A run at `69d4963`: suites passed | PASS (L-R) | `4531801` |
| FR-02 | FEAT-01 | 1 → 1 | AC-FEAT-01-04, -10, -12 | TC-02 | S `auth.test.ts`: "revokes the server session on logout and rejects reuse"; E `01-auth-catalog.spec.ts`: "session survives a reload and sign out returns to login" | Part A run at `69d4963`: suites passed | PASS (L-R) | `4531801` |
| FR-03 | FEAT-01 | 1 → 1 | AC-FEAT-01-03, -05, -12 | TC-03 | S `auth.test.ts`: "rejects an unauthenticated current-user request", "logs in both roles and retrieves server-derived identity"; C `navigation.test.tsx` | Part A run at `69d4963`: suites passed | PASS (L-R) | `4531801` |
| FR-04 | FEAT-02 | 1 → 1 | AC-FEAT-02-01, -02, -07 (FEAT-02 contract §RTM) | TC-04 | S `catalog.test.ts`: TEST-FEAT-02-01, -02, -07, -08, -10 | Part A run at `69d4963`: suites passed | PASS (L-R) | `4531801` |
| FR-05 | FEAT-02 | 1 → 1 | AC-FEAT-02-03, -04, -12, -13 | TC-05 | S `catalog.test.ts`: TEST-FEAT-02-03, TEST-FEAT-02-05; S `availability.test.ts`: TEST-FEAT-02-04 | Part A run at `69d4963`: suites passed | PASS (L-R) | `4531801` |
| FR-06 | FEAT-03 | 1 → 1 | TC-06 checks (FEAT-03 contract has no AC IDs); BR-14 via CR01-AC01–03 | TC-06; CR01-TC01–TC03 | S `borrow-requests.test.ts`: "persists PENDING with server identity/time, exposes asset details, and never reserves", "rejects unknown, retired, malformed, and client-controlled fields without writes"; S `borrowing-quota.test.ts`: "TC01–TC03 …"; C `borrow-workflow.test.tsx` | D2 run at `0eab379`: suites passed | PASS (L-R) | `4531801` |
| FR-07 | FEAT-03 | 1 → 1 | TC-07 checks; CR01-AC10–AC12 | TC-07; CR01-TC10–TC12 | S `borrow-requests.test.ts`: "scopes lists/direct IDs, forbids status writes and checks out atomically"; C `requests.test.tsx`, `borrowing-quota.test.tsx`; E `09-borrowing-quota.spec.ts` (TC10, TC11, TC12) | D2 run at `0eab379`; spec 09 in CI run 47157087319 on `ccb240a` (success) | PASS (L-R), including spec 09 (7/7) | `4531801` |
| FR-08 | FEAT-03 | 2 → 1 (BC-01) | TC-08 checks | TC-08 | S `checkout.test.ts`: "shows only scoped pending requests with borrower and equipment details"; E `02-request-checkout-journey.spec.ts`: "BR-05: the assigned custodian sees the pending requests …" | D2 run at `0eab379`: suites passed | PASS (L-R) | `4531801` |
| FR-09 | FEAT-04 | 2 → 1 (BC-01) | TC-09 checks | TC-09 | S `checkout.test.ts`: "creates exactly one ACTIVE loan, checks out the request, …", "rejects a missing request, malformed ID, asset mismatch, and retired equipment"; S `checkout-unit.test.ts`; C `checkout.test.tsx`, `checkout-workflow.test.tsx` | D2 run at `0eab379`: suites passed | PASS (L-R) | `4531801` |
| FR-10 | FEAT-04 | 2 → 1 (BC-01) | TC-10 checks | TC-10, TC-25 | S `checkout.test.ts` (as FR-09); restart readback R-01–R-03: `artifacts/deliverable-2/part-a/sprint1-continuity-journey.mjs` | Part A re-run at `e7c8401`: readback 3 passed, 0 failed (`artifacts/deliverable-2/part-a/logs/d2-candidate-continuity-api.log`) | PASS (L-R), including restart readback R-01–R-03 3/3 (`53-continuity-journey-restart.log`) | `4531801` |
| FR-11 | FEAT-05 | 2 → 1 (active) + 2 (returned) | AC-05R-1 to AC-05R-11 (returned part) | TC-11; TS-05R-01–12 | S `returned-loans.test.ts` TS-05R-01, -02, -04, -05, -06; S `returned-loans-unit.test.ts` TS-05R-03; C `returned-loans.test.tsx` TS-05R-08–11; C `loans-workflow.test.tsx` (active part); E `10-return-journey.spec.ts` TS-05R-12; TS-05R-07 script `artifacts/deliverable-2/part-b/feat05-restart-readback.mjs` | D2 run at `0eab379`: suites passed | PASS (L-R), including TS-05R-07 (`51-ts05r07-restart-readback.log`) | `4531801` |
| FR-12 | FEAT-04 | 2 → 2 | AC-04R-1 to AC-04R-13 | TC-12; TS-04R-01–21 | S `loan-return.test.ts` TS-04R-01–10, -16, -17, -19; S `loan-return-clock.test.ts` TS-04R-18; S `loan-return-unit.test.ts` TS-04R-11; C `loan-return.test.tsx` TS-04R-12–14, -20, -21; E `10-return-journey.spec.ts` TS-04R-15 | D2 run at `0eab379`: suites passed | PASS (L-R), including spec 10 | `4531801` |
| **FR-13** | FEAT-05 overdue | 3 → 3 (in R) | **AC-13-1, AC-13-2, AC-13-3, AC-13-4** (`sprints/sprint-3/sprint-3-contracts.md` §1). The issue #124 labels AC-13.1–AC-13.5 are **not** used: their meanings differ. | TC-13; TS-13-01–05 | AC-13-1/2: S `overdue-unit.test.ts` TS-13-01 (4 tests: −1 ms, = `dueAt`, +1 ms, returned late); S `overdue.test.ts` TS-13-02 (`/loans/mine`, `/loans/active`, `/loans/:id`; plus the PRES order test added in review). AC-13-3: C `overdue.test.tsx` TS-13-04 (3 tests); E `12-overdue.spec.ts` TS-13-05 (3 steps). AC-13-4: S `overdue.test.ts` TS-13-03 (key set; anonymous, wrong-role and cross-user reads) | FR-13 run at GREEN `e79a83f` (see abbreviations); RED at `dffa42b`: `artifacts/sprint-3/feat05-overdue/logs/10-red-server-targeted.log`, `11-red-client-targeted.log`. **TS-13-05 has no RED log from the branch.** Review fixes: `38-review-server-targeted.log`, 32 passed (commit not stated in the log). PR CI on `ccb240a`: run 47157087335 success (does not run spec 12) | PASS (L-R), including spec 12 (local only; not in CI) | `4531801` |
| FR-14 | FEAT-07 create | 3 → 3 (on `main`) | AC-14-1 to AC-14-8 (`FEAT-07-asset-create.md` r1.1) | TC-14; TS-14-01–15 | S `asset-create.test.ts` TS-14-01–09; S `asset-create-unit.test.ts` TS-14-10; C `asset-create.test.tsx` TS-14-11–13; E `11-asset-create.spec.ts` TS-14-15; TS-14-14 script `artifacts/deliverable-2/part-c/feat07-restart-readback.sh` | FR-14 run at `6ded3df`; E2E 96 passed / 2 skipped at `9941aad` (`…/feat07-asset-create-green-e2e.log`); TS-14-14 (`…/feat07-restart-readback.log`). Production checks V2/V3 on `e7c8401` reported PASS by yiiipunn (#105 comment 7258549147; evidence held outside the repository) | PASS (L-R), including spec 11 and TS-14-14 (`52-ts1414-restart-readback.log`). TS-14-11 passed only with client files run one at a time (F.4 item 2) | `4531801` |
| **FR-15** | FEAT-07 edit/retire | 3 → 3 (in R) | AC-15-1 to AC-15-6 (contract §2) | TC-15; TS-15-01–08 | AC-15-1: S `asset-maintenance.test.ts` TS-15-01 (5 tests: trimmed DTO, partial edit, all invalid fields at once, empty body, access). AC-15-2: TS-15-02. AC-15-3: TS-15-03. AC-15-4: TS-15-04. AC-15-5: TS-15-05 (×10 retire+checkout/return, ×10 retire+request; checkout after a concurrent retire gives 409 `ASSET_UNAVAILABLE`), TS-15-06 (scope re-checked under the asset lock). AC-15-6: C `asset-maintenance.test.tsx` TS-15-07 (9 tests); E `13-asset-edit-retire.spec.ts` TS-15-08 (5 steps) | FR-15 run (see abbreviations). RED at `189ebba`: `artifacts/sprint-3/feat07-edit-retire/logs/10-red-server-targeted.log`, `11-red-client-full.log`, `12-red-e2e-spec13.log`; review RED `9967823` (`40-review-f04-red.log`). PR CI on `a50a111`: run 47342695365 and spec 09 run 47342695353, success (CI does not run spec 13) | PASS (L-R), including spec 13 (local only; not in CI) | `4531801` |
| **FR-16** | FEAT-02 search | 3 → 3 (in R) | AC-16-1 to AC-16-4 (contract §3; decisions where §3 was silent in r1.5 §6.3) | TC-16; TS-16-01–05 | AC-16-1/3: S `catalog-search.test.ts` TS-16-01 (2 tests: every parameter alone and combined against an independently computed set; fixtures incl. literal `%`/`_`, retired never shown). AC-16-2: TS-16-02 (2 tests: 400 `VALIDATION_ERROR` with fields; 401 before validation), TS-16-03 (no parameters: unchanged DTO and order). UI: C `catalog-search.test.tsx` TS-16-04 (8 tests). AC-16-4 journey: E `14-catalog-search.spec.ts` TS-16-05 (5 steps) | FR-16 run at `44c21be` (see abbreviations). RED: `eecd514` (`artifacts/sprint-3/feat02-search/logs/10-red-server-targeted.log`), `933e3d8` (`11-red-client-targeted.log`), `026a755` (`12-red-e2e-spec14.log`), `147f908` (`50-red-review-suggestions.log`). PR CI on `44c21be`: run 47349760350 and spec 09 run 47349760294, success (CI does not run spec 14) | PASS (L-R), including spec 14 (local only; not in CI) | `4531801` |
| **FR-17** | FEAT-06 summary | 3 → 3 (in R) | AC-17-1 to AC-17-4 (contract §4; status and decisions in r1.6 §6.4) | TC-17; TS-17-01–05 | AC-17-1/2: S `inventory-summary.test.ts` TS-17-01 (counts equal the caller's list, foreign assets excluded, sum invariant). AC-17-2: TS-17-02 (borrower 403, anonymous 401, query parameters 400). AC-17-3: TS-17-03 (checkout, return, create and retire each move exactly one asset). AC-17-4: C `inventory-summary.test.tsx` TS-17-04 (5 tests, including the PR #137 review F-02 refresh test); E `15-inventory-summary.spec.ts` TS-17-05 | FR-17 run at `09cbecd` (PR #137 head): client 154/154, Playwright 119 passed and 2 skipped, spec 09 7/7 (`artifacts/sprint-3/feat06-summary/logs/52-review-client-full.log`, `56-review-playwright-default.log`, `57-review-playwright-quota.log`). RED at `40e454b` (`10-red-server-targeted.log`, `11-red-client-full.log`, `12-red-e2e-spec15.log`); review RED `7282900` (`50-review-red-client-summary.log`). PR CI on `09cbecd`: run 47374570757 and spec 09 run 47374570482, success (CI does not run spec 15) | PASS (L-R), including spec 15 (local only; not in CI) | `4531801` |

### F.2 Business rules

| BR | Features | Sprint (planned → actual) | AC / target | Planned test | Actual test on R `4531801` | Historical result (labelled) | Final result | Final commit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| BR-01 | FEAT-04 | 2 → 1 | Unavailable, retired or out-of-scope checkout rejected | TC-09 | S `checkout.test.ts`: "rejects a missing request, malformed ID, asset mismatch, and retired equipment", "rejects missing sessions, wrong role, CSRF failures and foreign-scope requests" | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| BR-02 | FEAT-04, FEAT-07 | 2 → 1 | One active loan per asset | TC-10, TC-19, TC-15 | S `checkout.test.ts`: "rejects repeated and concurrent checkout of the same request", "allows one winner across different pending requests …". Retire-while-loaned (TC-15): S `asset-maintenance.test.ts` TS-15-03, TS-15-05 | D2 run at `0eab379`; FR-15 run | PASS (L-R) | `4531801` |
| BR-03 | all | 1 → 1 | 401 / 403 for each protected operation | TC-18 | S `auth.test.ts`: "rejects unauthenticated and wrong-role domain operations"; per-feature cases: `loan-return.test.ts` TS-04R-06, `returned-loans.test.ts` TS-05R-05, `asset-create.test.ts` TS-14-07, `overdue.test.ts` TS-13-03, `asset-maintenance.test.ts` TS-15-01 (edit access) and "TS-15-01/02 … retire access", `catalog-search.test.ts` TS-16-02 (401 first), `inventory-summary.test.ts` TS-17-02 (summary: borrower 403, anonymous 401); E `03-access-control.spec.ts`, `13-asset-edit-retire.spec.ts` step 5 | D2 run at `0eab379`; FR-15 run; FR-16 run | PASS (L-R) | `4531801` |
| BR-04 | FEAT-01, -03, -05 | 1 → 1 | Own records only, also by direct ID | TC-07, TC-11 | S `borrow-requests.test.ts`, `readable-names.test.ts`, `returned-loans.test.ts` TS-05R-04, `overdue.test.ts` TS-13-03; E `03-access-control.spec.ts`: "another borrower cannot read the request by direct ID (404) …", `10-return-journey.spec.ts`, `12-overdue.spec.ts` step 3 | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| BR-05 | FEAT-01, -03, -04, -06, -07 | 2 → 1 (checkout), 2 (return), 3 (create) | Custodian acts only on assigned assets | TC-08, -09, -12, -14, -15, -17 | Checkout/queue: S `checkout.test.ts`, `request-lifecycle.test.ts`; E `02`, `03` ("BR-05: …"). Return: S `loan-return.test.ts` TS-04R-07, TS-04R-19. Create: S `asset-create.test.ts` TS-14-09; E `11-asset-create.spec.ts`. Edit/retire: S `asset-maintenance.test.ts` TS-15-01 (foreign custodian 404), retire access test, TS-15-06. Report (FR-17): S `inventory-summary.test.ts` TS-17-01 (foreign assets never counted) | D2 run at `0eab379`; FR-14 run at `6ded3df`; FR-15 run | PASS (L-R) | `4531801` |
| BR-06 | FEAT-03, -04 | 2 → 1 | Checkout only for a matching pending request, atomically | TC-09, TC-20 | S `checkout.test.ts`; S `borrow-requests.test.ts`: "rolls back failed loan creation, preserves availability, and permits a clean retry"; S `request-lifecycle.test.ts`: "rolls back the checkout, the loan and every decline …" | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| BR-07 | FEAT-04 | 2 → 2 | Return once; repeat changes nothing | TC-12, TC-20 | S `loan-return.test.ts` TS-04R-04, TS-04R-05 | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| BR-08 | FEAT-02, -04, -06 | 2 → 1 (checkout), 2 (return) | Availability agrees with loan state | TC-05, -09, -12, -17 | S `availability.test.ts`, `catalog.test.ts` TEST-FEAT-02-03, `loan-return.test.ts` TS-04R-02, -03; E `02` ("Availability …"). Summary counts (TC-17): S `inventory-summary.test.ts` TS-17-01, TS-17-03; E `15-inventory-summary.spec.ts` | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| BR-09 | FEAT-04 | 2 → 1 | Concurrent checkout: one winner, loser 409 and still pending | TC-19 | S `checkout.test.ts`: "allows one winner across different pending requests and custodians for one exclusive asset"; S `request-lifecycle.test.ts`: "gives concurrent checkouts of competing requests exactly one winner, …"; S `checkout-unit.test.ts` | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| BR-10 | FEAT-03 | 1 → 1 | Request does not reserve; one pending per borrower and asset | TC-21 | S `borrow-requests.test.ts`: "rejects concurrent duplicate submissions …", "allows concurrent submissions by different borrowers without reserving"; S `borrowing-quota.test.ts` TC09/TC10 | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| BR-11 | FEAT-04 | 2 → 1 | Due date later than checkout time | TC-09 | S `checkout.test.ts`: "rejects invalid due dates …", "checks due date against checkout time inside the transaction …"; S `loan-duration.test.ts`; C `loan-duration.test.tsx`; E `05-loan-duration.spec.ts` | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| **BR-12** | FEAT-05 | 3 → 3 (in R) | **AC-13-1, AC-13-2** (strict `now > dueAt`; returned never overdue) | TC-13; TS-13-01, TS-13-02 | S `overdue-unit.test.ts` TS-13-01; S `overdue.test.ts` TS-13-02; E `12-overdue.spec.ts` | FR-13 run at `e79a83f` (see FR-13 row) | PASS (L-R) | `4531801` |
| BR-13 | FEAT-02, -03, -04, -06, -07 | 3 → exclusion since 1; retire operation 3 (in R) | Retired asset not borrowable, not checked out | TC-05, -06, -09, -15, -16, -17 | Exclusion with fixture-retired assets: S `catalog.test.ts` TEST-FEAT-02-09, `availability.test.ts`, `borrow-requests.test.ts` ("… retired …"), `checkout.test.ts` ("… retired equipment"), `loan-return.test.ts` TS-04R-03; retired ID never reused: `asset-create.test.ts` TS-14-03. Retire operation: S `asset-maintenance.test.ts` TS-15-02, -04, -05; E `13-asset-edit-retire.spec.ts` steps 3–4. Search exclusion: S `catalog-search.test.ts` TS-16-01, -03; E `14-catalog-search.spec.ts` step 5. Summary bucket (FR-17): S `inventory-summary.test.ts` TS-17-01, TS-17-03 (retire moves one asset to `retired`) | D2 run at `0eab379`; FR-14 run at `6ded3df`; FR-15 run; FR-16 run | PASS (L-R) | `4531801` |
| BR-14 | FEAT-03 (CR-01 r4) | Lab 7 → Lab 7 | CR01-AC01–03, AC05–14, AC16–21 | 19 active CR01 cases | S `borrowing-quota.test.ts` (TC01–03, 05–10, 12–14, 16, 17, 19–21), `borrowing-quota-unit.test.ts` (TC01 grid); C `borrowing-quota.test.tsx` (TC10–12, 18, 19); E `09-borrowing-quota.spec.ts` (TC10–12, 18) | Lab 7 records in `artifacts/lab-07/cr-01/`; spec 09 in CI run 47157087319 on `ccb240a` (success); in force in production since 2026-11-29 00:17 ICT (SRS BR-14) | PASS (L-R), including spec 09 (7/7) | `4531801` |

### F.3 Non-functional requirements (with their measurable targets)

| NFR | Target (SRS §7) | Sprint (planned → actual) | Planned test | Actual test or measurement on R `4531801` | Historical result (labelled) | Final result | Final commit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| NFR-01 | Every protected operation: 401 anonymous, 403 wrong role, cross-borrower denied | 1 → 1, extended each sprint | TC-18, TC-07, TC-11 | As BR-03 and BR-04, including the FR-15 edit, retire and inventory-list access tests (S `asset-maintenance.test.ts`) and the FR-17 summary (S `inventory-summary.test.ts` TS-17-02). The access matrix on the **deployed** R is Part D work (#128) | D2 run at `0eab379`; FR-15 run | PASS (L-R) for every automated access test. The access matrix on the deployed R: PENDING-FINAL (#128) | `4531801` |
| NFR-02 | No plaintext passwords; secrets in ignored env files | 1 → 1 | TC-22 | S `auth.test.ts`: "replaces a presented session and stores only password and token hashes"; S `seed-policy.test.ts`; S `bootstrap.test.ts`. Inspection of `.gitignore` and the five tracked `*.env*.example` files: re-done on R (`artifacts/final/independent-regression-R/logs/50-nfr02-inspection.log`) | Part A run at `69d4963` | PASS (L-R): the tests and the inspection (`50-nfr02-inspection.log`) | `4531801` |
| NFR-03 | Invalid input: 400 with usable field message, no writes | 1 → 1 | TC-23 | S `auth.test.ts` ("validates login input …"), `borrow-requests.test.ts`, `checkout.test.ts`, `loan-return.test.ts` TS-04R-08, `asset-create.test.ts` TS-14-04, -05, `asset-create-unit.test.ts` TS-14-10. FR-15 edit validation: S `asset-maintenance.test.ts` TS-15-01 (every invalid field at once; nothing changes). FR-16 parameters: S `catalog-search.test.ts` TS-16-02 | D2 run at `0eab379`; FR-14 run at `6ded3df`; FR-15 run; FR-16 run | PASS (L-R) | `4531801` |
| NFR-04 | Safe 500 with no stack, SQL, credentials or paths | 1 → 1 | TC-24 | S `auth.test.ts`: "returns a generic response for an unexpected authentication failure"; S `catalog.test.ts` TEST-FEAT-02-11; S `borrow-requests.test.ts`: "does not expose database failure details during submission"; S `loan-return.test.ts` TS-04R-09; S `health.test.ts` | D2 run at `0eab379` | PASS (L-R) | `4531801` |
| NFR-05 | Restart/readback accurate; DB rejects duplicate Asset IDs and a second active loan | 2 → 1/2/3 | TC-25 | Restart scripts: R-01–R-03 `artifacts/deliverable-2/part-a/sprint1-continuity-journey.mjs`; TS-05R-07 `artifacts/deliverable-2/part-b/feat05-restart-readback.mjs`; TS-14-14 `artifacts/deliverable-2/part-c/feat07-restart-readback.sh`. Constraints: S `catalog.test.ts` TEST-FEAT-02-08, `asset-create.test.ts` TS-14-03, TS-14-08, `checkout.test.ts` (concurrent). **Overdue after restart: no restart script on staging** (the #130 review reports a manual check, without a log in `artifacts/`) | Part A re-run at `e7c8401`: readback 3/3 (`…/d2-candidate-continuity-api.log`); TS-05R-07 (`…/feat05-logs/36-ts05r07-restart-readback.log`); TS-14-14 (`…/feat07-restart-readback.log`) | INCOMPLETE: local restart readbacks (TS-05R-07, TS-14-14, R-01–R-03) and the constraint tests PASS (L-R); overdue after a restart has no script (F.4); persistence on the deployed R: PENDING-FINAL (#128) | `4531801` |
| NFR-06 | Checkout and return atomic; concurrent checkout gives exactly one loan | 2 → 1 (checkout), 2 (return) | TC-19, TC-20 | S `checkout.test.ts`, `borrow-requests.test.ts` (rollback), `request-lifecycle.test.ts` (rollback, concurrency), `loan-return.test.ts` TS-04R-05, TS-04R-09. Retire concurrency (AC-15-5): S `asset-maintenance.test.ts` TS-15-05 (×10 runs each), TS-15-06 | D2 run at `0eab379`; FR-15 run | PASS (L-R) | `4531801` |
| NFR-07 | Teammate reproduces app and test DB from a clean checkout with documented commands | 2 → Part A | TC-26 | Procedure: README "Setup" and "Testing" (updated in #138) and `docs/deliverable-2/part-a-sprint1-continuity.md` §7. Run on R from a clean worktree by yiiipunn (L-R): `npm ci` (server, client, e2e), migrate the test database, then every suite. Disclosure: the first attempt skipped `npx prisma generate`, which README step "Run `npx prisma generate` …" lists; see the L-R README | Part A at `69d4963` (same document) | PASS (L-R): clean worktree, documented commands, all suites passed. First attempt skipped `npx prisma generate` (operator error, disclosed) | `4531801` |
| NFR-08 | Documented builds; env and migrations documented; deployed health plus sign-in, catalog, request, checkout and return smoke | 3 → Lab 5 (BC-02) | TC-27 | Pipeline: `.github/workflows/deploy.yml`, `infra/gcp/release.sh`. R: `deploy.yml` run 47614690692 attempt 3, both jobs passed; R deployed 2026-12-06 17:35 ICT, revision `kitloop-45318014f990-20261206103502`; workflow HTTP checks `/`, `/api/health`, `/api/ready` 200 and `/api/version` = R, repeated by the same-SHA redeploy of 2026-12-13 (attempt 5, revision `kitloop-45318014f990-20261213034203`). Signed-in deployed smoke for R: **not recorded** (#128) | Lab 5 releases; `e7c8401` deployed manually 2026-11-29 23:01 ICT with production checks V1–V5 reported PASS by yiiipunn (#105 comment 7258549147; build and migration IDs operator-reported) | PENDING-FINAL: builds pass (L-R; `deploy.yml` run 47614690692 build and test job) and R is deployed with health and version checks passing, but the signed-in smoke (sign-in, catalog, request, checkout, return) on the deployed R is not recorded (#128) | `4531801` |
| NFR-09 | Suite covers every BR transition and authorization boundary; documented build and test pass before handoff | 3 → 3 | TC-28 | Audit = F.2 above. Full build and test on R: L-R (see abbreviations). The release record of the final run is Part D (#128 §3), by DEV4952 | Partial: FR-13 run at `e79a83f` (server 1 failure, see abbreviations) | PASS (L-R): full build and test on R, with the TS-14-11 timing and e2e probe disclosures in F.4. The Part D run (#128) is the release record | `4531801` |

### F.4 Coverage gaps (refreshed 2026-12-06 at R; first written 2026-12-04)

Everything below is **not covered**, **not yet verified** or **disclosed**. None of it may be reported as passed. Items from the 2026-12-04 list that R closed are listed at the end.

1. **Production (blocks NFR-08 and the deployed half of NFR-01 and NFR-05).** (Updated 2026-12-13, review F-01 on #141.) R is deployed: `deploy.yml` run [47614690692](https://github.com/gearstack-studio/kitloop/actions/runs/47614690692) **attempt 3, success**, 2026-12-06 17:35 ICT (DEV4952 approved `lab5-production`), revision `kitloop-45318014f990-20261206103502`, 100% traffic; the workflow's HTTP checks passed (`/`, `/api/health`, `/api/ready` 200; `/api/version` = `45318014f990…`). Tag `v1.0.0-final` (annotated, tag object `74f6a8c`) is on R. On 2026-12-13 R was redeployed with the same SHA (attempt 5, 10:42 ICT, revision `kitloop-45318014f990-20261213034203`, 100% traffic, the same checks passed); `/api/version` still returned R on 2026-12-13 12:09 ICT. Sources: [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439); the job logs of attempts 3 and 5. No comment on #128 records the reason for the 2026-12-13 redeploy. The deploy job's own log says: "HTTP checks passed. Browser login, request/checkout, session and cross-revision persistence still require separate verification." The post-deploy smoke, the deployed access matrix and the persistence checks are Part D work (#128); none was recorded on #128 as of 2026-12-13 12:09 ICT. Until they exist, those cells say PENDING-FINAL.
2. **TS-14-11 timing margin (client, FR-14).** In three full client runs with file parallelism on the L-R machine, "TS-14-11: posts exactly the four trimmed fields …" timed out at 5.1–5.2 s against the 5 s default. It took 1.45 s on its own and passed in CI on the same tree, and the suite is 154/154 with files run one at a time. This is a test-speed risk on slow machines (the test types into the whole `<App />`), not a product failure. It is reported on #128 for the defect register; no timeout was changed.
3. **Playwright default config: intermittent `ECONNRESET` before any test** (global-setup login probe) on the L-R machine. The cause is not established. The suite passed in full on the next attempt (119 passed, 2 skipped). See `artifacts/final/independent-regression-R/logs/45-e2e-probe-diagnosis.md`.
4. **CI scope.** PR CI and `deploy.yml` run the server and client suites and spec 09 only. Specs 00–08 and 10–15 (including the Sprint 3 journeys, specs 12–15) are verified by local runs only (L-R, and the Part D run on #128).
5. **Overdue after a restart** has no restart script. Overdue is derived at read time from `dueAt` and is never stored (SDS F.1), so a restart cannot change it, but no logged run shows it.
6. **TDD evidence gaps (disclosed earlier, unchanged):** TS-13-05 (spec 12) has no RED log from its branch; the FR-15 edit-form focus test has no separate RED commit; the commit of the FR-15 review-GREEN logs is not stated in its README.
7. **Independent UAT** of the Sprint 3 features on the deployed R has not been done (#128 AC-D3).
8. **Contract status lines.** The Sprint 1 and Sprint 2 contract files keep their original status lines (for example "teammate review and PR merge pending"), which are historical. Their final state is in the feature inventory "Final delivery status" and in this matrix.

**Closed by R (were gaps on 2026-12-04):** FR-17 not started (now PR #137, tested, in R); FR-13, FR-15 and FR-16 "staging only" (now in R); the `bootstrap.test.ts` local timeout (#131, fixed in PR #136; server 274/274 in L-R); the FR-17 contract entry (`sprint-3-contracts.md` r1.6 §6.4); NFR-02 and NFR-07 not repeated (both run on R in L-R); every Final result PENDING-FINAL (now filled from L-R where a run on R exists).
