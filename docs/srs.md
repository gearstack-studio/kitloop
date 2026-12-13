# KitLoop Software Requirements Specification

**Course deliverable:** CPE 334 Project Deliverable 1 — Part A  
**Status:** Draft for team and instructor review (original Part A status line, kept). **Final delivery (issue #127), prepared 2026-12-04:** the current baseline is **17 FR, 14 BR and 9 NFR**. Every approved change is listed as a version in [§11](#11-revision-record), including the pre-baseline draft. No requirement wording below is changed by the final-delivery preparation. Final results are recorded in the [RTM](traceability-matrix.md#final-delivery-verification-matrix-preparation-2026-12-04), not here.  
**Product:** Technology Equipment Inventory & Borrowing Management System  
**Implementation context:** React, TypeScript, Vite, Express, PostgreSQL, Prisma

**F-04 terminology refinement (2026-11-03):** Successful checkout changes a request from `PENDING` to `CHECKED_OUT`. This replaces the earlier `FULFILLED` label without adding an approval stage or changing custody semantics. Loan status is `ACTIVE` while `returnedAt` is absent, otherwise `RETURNED`; the API derives this status from persisted custody facts. See the [checkout contract](sprints/sprint-1/FEAT-04-custodian-checkout.md) for migration and verification details.

*Historical header from Lab 7, kept unchanged. Its "not in force" wording is superseded: BR-14 has been in force since 2026-11-29 00:17 ICT (see §6 BR-14 and the §11 "D2 baseline update" row).* **CR-01 proposed revision (Lab 7, contract r4, draft; DC-1 option K2a, pending-request quota; [Issue #78](https://github.com/gearstack-studio/kitloop/issues/78)):** This revision proposes a per-borrower pending-request quota against the accepted Sprint 1 baseline `e5ed70d`. It adds **BR-14** and amends FR-06, FR-07 and BR-10. Additions are marked **[CR-01 r4, proposed]**; baseline wording is kept. The r1–r3 combined pending-plus-active-loan limit is **superseded and deferred** (see §11). The amendments are not in force until PR #79 is approved and the change is implemented, verified and activated ([impact analysis §16](labs/lab-07/CR-01-impact-analysis.md#16-team-decision-register-l7a-ev10)).

This SRS records the product requirements agreed in the project brief. The original course handout was not available in the workspace or as an identifiable public source when this draft was prepared. The team should compare this document with the original Part A rubric before submission. Decisions listed here are project working decisions, not claims of instructor approval.

## 1. Introduction and stakeholder problem

A university department needs a reliable way to identify equipment copies, show whether they can be borrowed, record requests, and account for physical checkout and return. A catalog entry alone cannot establish who holds a particular copy or when it is due. KitLoop provides one web interface for borrowers and custodians and stores the resulting request, asset, and loan records in a database.

An **asset** is one physical equipment copy identified by a unique Asset ID. A **request** is a borrower's intent to borrow a specific asset; it does not transfer custody. A **loan** is created only when a custodian performs checkout. An **active loan** has been checked out and not yet returned. These terms are used consistently below.

## 2. Product objectives

1. Make the department's synthetic demo inventory and each asset's current availability visible to borrowers.
2. Let borrowers request an asset and track their own requests and loans without seeing another borrower's private records.
3. Require an authorized custodian to record physical checkout and return before custody or availability changes.
4. Preserve an accurate, auditable relationship among Asset IDs, requests, borrowers, due dates, and loans, including conflicting checkout attempts.
5. Deliver a reproducible three-sprint implementation that a two-student team can build and verify.

## 3. Stakeholders and actor responsibilities

| Stakeholder or actor | Responsibility or interest |
| --- | --- |
| Borrower | Signs in, browses and searches equipment, submits requests, and views only their own requests and loans. |
| Custodian | Signs in, sees requests for inventory they are authorized to manage, maintains that inventory, and records checkout and return. |
| Department inventory owner | Defines which custodians may manage which assets and decides local borrowing policy; this authority may be represented by project seed data until clarified. |
| Project team and instructor | Review scope and acceptance evidence against CPE 334 deliverables; unresolved policy questions require their decision where applicable. |

The application has two user roles: **Borrower** and **Custodian**. Authorization is enforced by the backend, independently of what the interface displays.

## 4. Product scope and exclusions

### Mandatory product scope

The three-sprint product covers authentication and current-user identity; a catalog of individually identified assets; availability; borrow requests; personal request and loan views; custodian checkout and return; due-date and overdue tracking; authorized inventory administration; search and filtering; and inventory summaries. PostgreSQL is the persistent store and Prisma is the planned data access layer. Sprint 1 uses seeded demo accounts and synthetic equipment data.

### Explicit exclusions and optional enhancements

The required workflow has **no separate multi-stage approval**: a request remains pending until an authorized custodian checks out the asset. Payments, fines, email or SMS notifications, barcode or QR scanning, external university sign-on, public registration, native mobile apps, advanced analytics, and automated reservation or waitlist allocation are outside the mandatory scope. They may be proposed later as optional enhancements only if the mandatory requirements are complete and the team agrees to a scope change.

## 5. Functional requirements

All FR items below are **mandatory**. “Verification sprint” is the first sprint in which the stated behavior must be demonstrated; later sprints must retain it.

| ID | Requirement and observable acceptance condition | Verification sprint |
| --- | --- | --- |
| FR-01 | The system shall sign in a seeded demo Borrower or Custodian with valid credentials and reject invalid credentials without creating an authenticated session. | 1 |
| FR-02 | The system shall let a signed-in user log out; a subsequent request using the ended session shall be treated as unauthenticated. | 1 |
| FR-03 | The system shall provide the signed-in user's identifier and role to the client; an unauthenticated request shall not expose a user identity. | 1 |
| FR-04 | The system shall list synthetic equipment assets with Asset ID, name, category, description, and current availability; distinct copies shall have distinct Asset IDs. | 1 |
| FR-05 | The system shall show whether each asset is available for checkout, using the same availability state that checkout validates. | 1 |
| FR-06 | A Borrower shall be able to submit a request for an existing, borrowable Asset ID; the system shall save the requester, asset, submission time, and pending status and return the created request. **[CR-01 r4, proposed]** An otherwise-valid submission is also subject to BR-14. A submission while the borrower already has the maximum number of pending requests is rejected with 409 `BORROWING_QUOTA_EXCEEDED` and creates or changes no record. | 1 |
| FR-07 | A Borrower shall be able to view their own requests with asset and status information, including a newly submitted request. **[CR-01 r4, proposed]** While BR-14 enforcement is active, a Borrower shall also be able to view their own pending-request quota: pending requests, the maximum, remaining request capacity, and whether a new request can be submitted. Values are derived on the server from persisted records for the signed-in borrower only. No user can view another borrower's quota. | 1 |
| FR-08 | A Custodian shall be able to view pending requests for assets within their authorized inventory, including the requester and Asset ID needed for checkout. | 2 |
| FR-09 | An authorized Custodian shall be able to check out an available asset against a pending request by supplying a valid due date; the system shall identify the resulting loan and mark the request `CHECKED_OUT`. | 2 |
| FR-10 | Successful checkout shall create and persist one active loan containing the Asset ID, borrower, request reference, checkout time, due date, and custodian identifier; a reload shall show the same loan. | 2 |
| FR-11 | A Borrower shall be able to view only their own active and returned loans, including checkout, due, and return information when present. | 2 |
| FR-12 | An authorized Custodian shall be able to return an active loan, recording the return time and making the asset available again. | 2 |
| FR-13 | The system shall display the due date of each active loan and identify an active loan as overdue when its due date has passed; returned loans shall not appear as currently overdue. | 3 |
| FR-14 | An authorized Custodian shall be able to add an asset with a unique Asset ID and required catalog details; the new asset shall appear in the catalog. | 3 |
| FR-15 | An authorized Custodian shall be able to update catalog details and retire an asset from borrowing; an asset with an active loan shall not be retired until returned. | 3 |
| FR-16 | A user shall be able to search the catalog by Asset ID or name and filter it by category and availability; displayed results shall match the supplied criteria. | 3 |
| FR-17 | An authorized Custodian shall be able to view an inventory summary for their authorized assets showing total, available, checked-out, and retired counts; the counts shall agree with the asset list. | 3 |

## 6. Business rules

These rules apply on the server for every relevant request, regardless of client behavior. A rejected operation shall leave the affected records unchanged.

| ID | Rule and verification condition | Verification sprint |
| --- | --- | --- |
| BR-01 | Checkout is prohibited when the selected asset is unavailable, retired, or outside the custodian's authorized inventory. | 2 |
| BR-02 | An exclusive asset identified by one Asset ID may have at most one active loan at a time. | 2 |
| BR-03 | The backend shall require authentication and the appropriate Borrower or Custodian role for protected operations; a role mismatch shall not execute the operation. | 1 |
| BR-04 | A Borrower may retrieve only requests and loans belonging to that Borrower, including when a different record ID is supplied directly. | 1 |
| BR-05 | A Custodian may view, check out, return, edit, or report only assets in that Custodian's authorized inventory. | 2 |
| BR-06 | Checkout is valid only for a pending request for the same Asset ID. A successful checkout shall change that request to `CHECKED_OUT` and create the active loan as one operation; a failed checkout shall do neither. | 2 |
| BR-07 | Return is valid only for an active loan. A successful return shall record one return time and close that loan; a repeated return shall not change it. | 2 |
| BR-08 | Successful checkout shall make the asset unavailable; successful return shall make a non-retired asset available. Availability shall agree with loan state. | 2 |
| BR-09 | Concurrent checkout attempts for the same Asset ID shall produce at most one successful active loan; the losing attempt shall receive a conflict response and leave its request pending. | 2 |
| BR-10 | Submitting a request shall not reserve an asset or create an active loan. Multiple pending requests from different borrowers may exist for the same asset; checkout resolves competition. A borrower may have at most one pending request per Asset ID; duplicate submission is rejected without writes. **[CR-01 r4, proposed]** This per-asset rule is unchanged and independent of the per-borrower pending-request limit in BR-14. A duplicate submission is reported as a duplicate even when the borrower is also at quota. | 1 |
| BR-11 | Checkout shall require a due date later than the checkout time. The chosen loan-period policy remains open in OQ-01. | 2 |
| BR-12 | An active loan is overdue only when the current time is later than its due date. A returned loan is not currently overdue. | 3 |
| BR-13 | A retired asset shall be excluded from borrowable availability and shall not be checked out. | 3 |
| BR-14 | **[CR-01 r4, in force since 2026-11-29 00:17 ICT (RG-05, #85)]** *Pending-request quota.* Let P be the number of the borrower's requests with status `PENDING`. A new otherwise-valid request shall be accepted only if **P < 2**. Otherwise it is rejected with 409 `BORROWING_QUOTA_EXCEEDED` and no writes. Remaining request capacity is `max(0, 2 − P)`. (a) The server enforces the quota inside the submission transaction, after authentication, authorization, input, existence, availability (BR-13) and duplicate (BR-10) checks, whose outcomes keep precedence. (b) Concurrent submissions shall never let a borrower exceed P = 2 as a result of acceptance. (c) Requests in a terminal status (`CHECKED_OUT`, `DECLINED`, `CANCELLED`, `EXPIRED`) do not count. **Loans of any state do not affect eligibility.** (d) Records that already exceed the limit are preserved unchanged; that borrower's new submissions are rejected until P < 2. (e) Checkout, cancellation, custodian decline and checkout auto-decline are never rejected because of the quota. Each reduces the affected borrower's P by one and so restores capacity. (f) Quota values are computed for the authenticated borrower only; client checks are advisory. (g) Enforcement is a controlled activation. It requires request lifecycle writes (cancel and decline) to be enabled, and is enabled in production only after those lifecycle actions are verified there. While inactive, submission behaves as before CR-01. *Superseded (r1–r3, deferred):* the additional combined limit (pending requests plus active loans below 3), and its dependency on FR-12 return. | 1 (CR-01: Lab 7 maintenance) |

## 7. Non-functional requirements

Each NFR has a measurable acceptance target and verification method. These targets concern correctness and delivery; no unsupported response-time or load targets are assumed.

| ID | Requirement and measurable target | Verification method | Verification sprint |
| --- | --- | --- | --- |
| NFR-01 | Every protected API operation, as introduced, shall reject an unauthenticated caller with an unauthorized response and an authenticated wrong-role caller with a forbidden response; cross-borrower record access shall be denied. | Automated API tests for each protected operation and direct record-ID access, extended as later operations are added. | 1 |
| NFR-02 | Demo credentials shall not be stored as plaintext passwords in the database; authentication secrets and database credentials shall be supplied through local environment configuration and excluded from version control. | Inspect seed/configuration and ignore rules; test valid and invalid sign-in. | 1 |
| NFR-03 | Invalid or missing required input shall produce a client error with a usable field or rule message and shall not create or alter a record. | API tests with malformed, missing, and rule-violating fields; inspect database state afterward. | 1 |
| NFR-04 | Unexpected server errors shall return a consistent error response without stack traces, SQL text, credentials, or internal file paths. | Force an internal failure in an integration test and inspect the response. | 1 |
| NFR-05 | Requests, assets, and loans shall remain accurate after an application restart; database constraints shall prevent duplicate Asset IDs and more than one active loan per asset. | PostgreSQL integration tests plus a restart/readback check and constraint checks. | 2 |
| NFR-06 | Checkout and return shall commit their related state changes atomically; two simultaneous checkout attempts for one asset shall result in exactly one active loan. | Transaction and concurrent-request integration tests against PostgreSQL. | 2 |
| NFR-07 | A teammate shall be able to reproduce the local application and test database from a clean checkout using documented prerequisites, environment example files, install, migration/seed, build, and test commands. | Follow the documented steps on a clean workspace and record the command results. | 2 |
| NFR-08 | The client and server shall build for deployment using documented commands; required environment variables and migrations shall be documented; a deployed instance shall answer the health endpoint and complete a sign-in, catalog, request, checkout, and return smoke path using synthetic data. | Build logs, deployment checklist, and deployed smoke-test record. | 3 |
| NFR-09 | The automated suite shall cover each mandatory business-rule state transition and authorization boundary, and the documented build and test commands shall pass before the Sprint 3 handoff. | Map tests to BR IDs and run the full build and test suite. | 3 |

## 8. Assumptions and design decisions

| ID | Working assumption or decision | Consequence |
| --- | --- | --- |
| AD-01 | Each physical copy has a unique Asset ID; requests and loans refer to that copy. | Availability and loan conflicts are checked per Asset ID. |
| AD-02 | The only application roles are Borrower and Custodian. | A custodian's inventory authority is scoped separately from role membership. |
| AD-03 | There is no separate approval stage. | Pending request → custodian checkout → checked-out request and active loan. |
| AD-04 | A request does not reserve equipment; checkout is the custody-changing event. | Competing pending requests may coexist; only one can be checked out while an exclusive asset is unavailable. |
| AD-05 | Sprint 1 uses seeded demo accounts and synthetic assets. | Real university identity and production data imports are excluded. |
| AD-06 | Due date is recorded at checkout, when the custodian confirms the physical handoff. | A loan cannot become active without a future due date. |
| AD-07 | An asset is exclusive to one active borrower at a time. | One active loan per Asset ID is mandatory. |

These are working project decisions for the SRS. Any change agreed with the instructor or department owner should update the affected FR, BR, tests, and sprint plan together.

## 9. Open questions and resolutions

No item below is represented as instructor-approved. Until resolved, the provisional treatment is used for design and acceptance planning.

| ID | Open question / decision owner | Provisional treatment and resolution needed |
| --- | --- | --- |
| OQ-01 | What loan duration or maximum due-date policy applies? **Department owner / instructor** | Custodian enters a future due date at checkout (BR-11). Agree on allowed range or default before Sprint 2 acceptance. |
| OQ-02 | How is a custodian's authorized inventory determined? **Department owner / project team** | Seed explicit custodian-to-asset authority for demos. Choose the maintained assignment model before Sprint 2 authorization tests. |
| OQ-03 | May a borrower cancel a pending request, and may a custodian close a pending request? **Department owner / instructor** | Neither action is mandatory in this SRS. Resolve before adding cancellation or expiration states. |
| OQ-04 | Should catalog visibility include unavailable and retired assets for borrowers? **Department owner / project team** | Show available and checked-out assets with availability; exclude retired assets from borrowable results. Confirm display policy before Sprint 3 search acceptance. |
| OQ-05 | What deployment environment and submission evidence does Part A or the final course rubric require? **Instructor / project team** | Maintain local build and test evidence; confirm hosting and artifact format before Sprint 3 deployment verification. |

## 10. Requirements summary and sprint allocation

The mandatory baseline contains **17 FR**, **13 BR**, and **9 NFR** items. The table assigns first verification; later sprints must preserve earlier behavior. Optional enhancements in Section 4 have no sprint commitment.

| Sprint | Primary outcome | First-verified requirements |
| --- | --- | --- |
| 1 | Seeded identity, catalog, request submission, and personal requests | FR-01–FR-07; BR-03, BR-04, BR-10; NFR-01–NFR-04 |
| 2 | Authorized custody workflow, persistent loans, returns, and conflict protection | FR-08–FR-12; BR-01, BR-02, BR-05–BR-09, BR-11; NFR-05–NFR-07 |
| 3 | Due/overdue visibility, inventory administration, search, summaries, and deployment evidence | FR-13–FR-17; BR-12, BR-13; NFR-08, NFR-09 |

**[CR-01 r4, proposed]** When accepted, CR-01 raises the baseline to **17 FR, 14 BR and 9 NFR**. It adds no FR or NFR, and BR-14 is first verified as Lab 7 maintenance of the accepted Sprint 1 scope. The table above records the original allocation and is not rewritten.

**Actual delivery allocation (recorded for the final delivery, 2026-12-04; Sprint 3 rows refreshed 2026-12-06 to the final release R = `4531801`; the original plan above is unchanged).** Sources: the §11 "D2 baseline update" row, `git log`, and the PRs named. This is where each item was first delivered, not where it was first planned.

| Item | Planned sprint (§10) | Actual first delivery | Record |
| --- | --- | --- | --- |
| FR-08–FR-10, FR-11 active part | 2 | Sprint 1 (BC-01) | §11 D2 row; PR #16, #18 |
| FR-11 returned part | 2 | Sprint 2 | PR #112 (`25565f5`), release `sprint-2` (`7028470`) |
| FR-12 | 2 | Sprint 2 | PR #108 (`552e0c6`), release `sprint-2` (`7028470`) |
| BR-14 (CR-01 r4) | n/a (added by CR-01) | Lab 7 maintenance of Sprint 1 | PR #88, #89; release `69d4963` (#97) |
| NFR-08 deployment | 3 | Lab 5 (Sprint 1 release), BC-02 | §11 D2 row |
| FR-13 | 3 | Sprint 3, in the final release R | PR #130 (`93c0964`); release PR #139 (`4531801`) |
| FR-14 | 3 | Sprint 3, on `main` in the D2 candidate | PR #118 (`00f5508`), PR #122 (`e7c8401`, tag `d2-candidate`) |
| FR-15 | 3 | Sprint 3, in the final release R | PR #132 (`788ccc5`); release PR #139 (`4531801`) |
| FR-16 | 3 | Sprint 3, in the final release R | PR #133 (`1fe039d`); release PR #139 (`4531801`) |
| FR-17 | 3 | Sprint 3, in the final release R | PR #137 (`b1c5ded`); release PR #139 (`4531801`) |

Sprint 1 may use seeded data, but its authentication, request ownership, and catalog contracts must be testable. Sprint 2 introduces database-backed custody transitions and resolves OQ-01 and OQ-02 before acceptance. Sprint 3 completes the required product and verifies the full regression path. This allocation keeps optional enhancements outside the two-person team's mandatory delivery plan.

## 11. Revision record

| Revision | Base | Change | Status |
| --- | --- | --- | --- |
| r0 (pre-baseline draft, added to this record 2026-12-04) | `2341ddf` (PR #3, merge `592a368`, 2026-11-02; DEV4952 approved) | First committed draft: **18 FR, 14 BR, 10 NFR**, with a Sprint 1 that already included checkout (FR-08–FR-11) and a Sprint 2 that included Lab 5 CI/CD. | Superseded the same day by r0.1. Recorded here so that no removal is silent. |
| r0.1 (Part A baseline) | `695d8f8` (PR #5, merge `c9c8895`, 2026-11-02; DEV4952 approved) | Reduced to **17 FR, 13 BR, 9 NFR** and re-planned to the §10 allocation. Items removed or folded: **FR-18** (borrower's own returned loans with return time) folded into FR-11 ("active and returned loans … return information"); **original BR-14** (return makes a non-retired asset available and closes the loan in one operation) folded into BR-07, BR-08 and NFR-06; **NFR-10** (PR checks block merge; releases deploy from `main` through the pipeline) removed from the requirement set, and CI/CD remained Lab 5 work; OQ-06 (final-demo time limit) removed. **Note:** the ID BR-14 was later reused by CR-01 for an unrelated rule (pending-request quota); the r0 BR-14 is not the current BR-14. | Baseline that the rows below build on. |
| Sprint 1 accepted | `e5ed70d` (PR #77) | FR-01–FR-17, BR-01–BR-13, NFR-01–NFR-09 as above, including the F-04 terminology refinement | Accepted Sprint 1 baseline (independent UAT: Team 7, 2026-11-22) |
| CR-01 r1 | `e5ed70d` | Adds BR-14 (borrowing quota). Amends FR-06 (enforcement), FR-07 (own quota view) and BR-10 (cross-reference). No other requirement changes. | **Proposed.** Team agreement and DEV4952 review PENDING. Not implemented. See [CR-01 impact analysis](labs/lab-07/CR-01-impact-analysis.md), [acceptance criteria](labs/lab-07/CR-01-acceptance-criteria.md), [STS](labs/lab-07/CR-01-STS.md). |
| CR-01 r2 | `e5ed70d` | Adds BR-14 (g), controlled activation that depends on the lifecycle actions and on FR-12 return, and the matching FR-07 note. The policy values are unchanged. | **Proposed.** Team agreement, decision OD-01 and DEV4952 review PENDING. |
| CR-01 r3 | `e5ed70d` | No requirement wording change. Adds the production activation plan, RG-02 and RG-05 evidence, and the Lab 7 contingency to the impact analysis (§20.7–§20.12). If contingency K2a is chosen, BR-14 would be revised to the pending-limit clause only, which needs a recorded team decision. | **Proposed.** Responds to DEV4952's PR #79 comment; decisions PENDING. |
| **CR-01 r4** | `e5ed70d` | **DC-1 K2a** (PR #79, 2026-11-26). BR-14 becomes the pending-request quota only (P < 2), with active loans not counted. Checkout, cancel, decline and auto-decline restore capacity. Activation depends only on verified lifecycle actions (#83); FR-12 (#84) is no longer a prerequisite. FR-06, FR-07 and BR-10 amendments are re-worded. The r1–r3 combined-limit wording is superseded and deferred. | **Agreed contract** (PR #79 merged `7519274`; decisions confirmed on 2026-11-26 at 21:48 ICT). The `[CR-01 r4, proposed]` markers mean agreed but **not yet in force**: they take effect only when implemented, verified and activated. |
| D2 baseline update | `25565f5` (`sprint-2-staging`) | (1) **BR-14 is in force**: CR-01 r4 was implemented (#87–#92), released in `69d4963` (#97), and activated in production on 2026-11-29 at 00:17 ICT after RG-01/03/04/05 PASS (#83, #85). (2) **Sprint reallocation recorded** (Part A BC-01/BC-02): FR-08–FR-10 and the active-loan part of FR-11 were delivered in Sprint 1, and NFR-08 deployment was verified in Lab 5 (15 Nov). The §10 sprint numbers remain the original plan. (3) **Mixed IDs split for verification:** FR-11 = active portion (Sprint 1) + returned portion (Sprint 2, FEAT-05); BR-05, BR-08 and NFR-06 = checkout portion (Sprint 1) + return portion (Sprint 2, FEAT-04) + edit/report/retire portion (Sprint 3). (4) **Sprint 2 implemented** on staging: FR-12 (#108) and FR-11 returned (#112), not yet released (#105). No requirement wording changes, apart from the BR-14 status marker. | Proposed in the Part D PR (#104). Once that PR is approved by the teammate, it is the approving record for BC-01/BC-02 (Part A OPEN-3). **Update (2026-12-04, from GitHub):** PR #116 was approved by DEV4952 (review on `25d5124`) and merged as `bceceb5` on 2026-11-29. |
| Final-delivery preparation (#127) | `sprint-3-staging` `93c0964` (2026-12-04); item (2) refreshed at `1fe039d` the same day | **No requirement wording changes.** (1) Baseline check: §5–§7 contain FR-01–FR-17, BR-01–BR-14 and NFR-01–NFR-09, 40 IDs in total, each once. This was checked against every committed SRS revision since `2341ddf`; the only IDs ever removed are those listed in the r0.1 row. (2) Status of Sprint 3 items, from git and GitHub: FR-13 is merged into `sprint-3-staging` (PR #130, `93c0964`) and is not on `main`. FR-14 is on `main` (PR #122, `e7c8401`, tag `d2-candidate`) and was deployed by a manual same-SHA deploy recorded on #105 (2026-11-29 23:01 ICT). FR-15 is merged into `sprint-3-staging` (PR #132, `788ccc5`; yiiipunn requested changes on `49c9064`, review 6189075919, and approved `a50a111`, review 6189981905). FR-16 is merged into `sprint-3-staging` (PR #133, `1fe039d`; DEV4952 approved `44c21be`, review 6190446634). Neither is on `main`. FR-17 is not started (issue #126). (3) The FR-15 design adds the `RequestCloseReason` value `ASSET_RETIRED` (merged in #132). This is a design detail and adds no requirement. (4) The FR-13 acceptance criteria used for verification are the contract IDs AC-13-1 to AC-13-4 (`sprints/sprint-3/sprint-3-contracts.md` §1), not the issue #124 labels AC-13.1 to AC-13.5, which have different meanings. | Prepared for teammate review in the #127 PR. Final status depends on the final release. |
| Final release refresh (#127) | `main` `4531801` = R (merge of release PR #139, 2026-12-06; tree equal to `sprint-3-staging` `49bd0b9`) | **No requirement wording changes.** (1) The baseline check above was repeated on R: FR-01–FR-17, BR-01–BR-14 and NFR-01–NFR-09, 40 IDs, each once. §1–§9 are unchanged since the final-delivery preparation (PR #134). (2) Status: FR-13, FR-15, FR-16 and FR-17 are all in R. FR-17 was implemented by DEV4952 in PR #137 (`b1c5ded`; yiiipunn requested changes on `8470a59`, review 6191582991, then approved `09cbecd`, review 6194371252). All 17 FR are implemented in R. (3) Deployment of R: both members authorized path (a), the workflow, on #128. On 2026-12-06 `deploy.yml` run 47614690692 was at first waiting for the `lab5-production` approval while production served `e7c8401`; attempt 3 then deployed R at 2026-12-06 17:35 ICT (revision `kitloop-45318014f990-20261206103502`, `/api/version` = R), and tag `v1.0.0-final` was created on R ([#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439)). R was redeployed with the same SHA on 2026-12-13 (attempt 5, revision `kitloop-45318014f990-20261213034203`) (updated 2026-12-13, review F-01 on #141). Final verification results are in the RTM final matrix. | Prepared for teammate review in the #127 refresh PR. |

CR-01 does not resolve or change OQ-01–OQ-05. Its dependency on the request-closing actions (OQ-03; lifecycle disabled in production at `e5ed70d`) is handled by the r4 activation coupling and release gate RG-01 (#83) in the impact analysis.
