# KitLoop Feature Inventory

Status: Draft; teammate review pending.  
Baseline: [SRS](srs.md), repository revision `c9c8895`, 2026-11-02.  
Verification plan: [Requirements Traceability Matrix](traceability-matrix.md).

## Scope and priorities

This inventory decomposes the mandatory three-sprint product in SRS sections 4–6 and 10. Sprint numbers mean first verification; subsequent sprints retain earlier behavior. All features are mandatory. P1 means the Sprint 1 foundation; P2 means the Sprint 2 custody workflow; P3 means Sprint 3 completion. These priorities express delivery order, not optionality.

An asset is one physical copy with a unique Asset ID. A request does not transfer custody or reserve an asset. Only custodian checkout creates an active loan. There are two roles, Borrower and Custodian; inventory authority is separate from role membership. There is no separate approval stage.

## Feature inventory

BR references describe applicable constraints, including constraints introduced when dependent operations arrive. They do not move a BR's first-verification sprint earlier than the SRS.

| Feature ID | Feature and short description | Stakeholder need | Priority | Sprint 1 scope and later delivery | Related FR | Related BR |
| --- | --- | --- | --- | --- | --- | --- |
| FEAT-01 | User Authentication and RBAC: seeded sign-in, logout, current-user identity, and backend access enforcement. | Borrowers need private records; custodians need authorized access. | P1 | Included: identity and access boundaries for Sprint 1 operations. Extend enforcement to each later operation. | FR-01, FR-02, FR-03 | BR-03, BR-04, BR-05 |
| FEAT-02 | Equipment Catalog and Availability: list individually identified copies and consistent availability; later add search and filtering. | Borrowers need to identify an appropriate, borrowable copy. | P1; P3 search | Included: FR-04, FR-05 using synthetic assets. FR-16 deferred to Sprint 3; custody-driven availability verified in Sprint 2. | FR-04, FR-05, FR-16 | BR-08, BR-13 |
| FEAT-03 | Borrowing Request Management: submit pending requests, view personal requests, and provide a scoped custodian queue. | Borrowers need to express intent and track requests; custodians need handoff information. | P1; P2 queue | Included: FR-06, FR-07. FR-08 deferred to Sprint 2. Requests do not reserve equipment. | FR-06, FR-07, FR-08 | BR-03, BR-04, BR-05, BR-06, BR-10, BR-13; BR-14 (CR-01, proposed) |
| FEAT-04 | Equipment Checkout and Return: authorized physical handoff and return with atomic request, loan, and availability transitions. | Custodians and the inventory owner need accurate custody and conflict protection. | P2 | Deferred to Sprint 2 in full. | FR-09, FR-10, FR-12 | BR-01, BR-02, BR-03, BR-05, BR-06, BR-07, BR-08, BR-09, BR-11, BR-13 |
| FEAT-05 | Active Loan and Overdue Tracking: personal active/returned loan history and due information; later identify overdue active loans. | Borrowers and custodians need to know who holds assets and when they are due. | P2; P3 overdue | Deferred: FR-11 to Sprint 2; FR-13 to Sprint 3. | FR-11, FR-13 | BR-03, BR-04, BR-12 |
| FEAT-06 | Inventory Reporting: scoped total, available, checked-out, and retired counts reconciled with the asset list. | Custodians and the inventory owner need a reliable inventory summary. | P3 | Deferred to Sprint 3 in full. | FR-17 | BR-03, BR-05, BR-08, BR-13 |
| FEAT-07 | Inventory Administration: add uniquely identified assets, edit catalog details, and retire eligible assets. | Custodians need to maintain inventory without losing custody accuracy. | P3 | Deferred to Sprint 3 in full. | FR-14, FR-15 | BR-02, BR-03, BR-05, BR-13 |

## Boundaries and dependencies

FEAT-01 owns identity and shared authorization enforcement; domain features own their operation-specific access checks. FEAT-02 reads availability; FEAT-04 changes it through checkout/return; FEAT-07 controls retirement. FEAT-03 owns request submission and views, while FEAT-04 alone changes requests from `PENDING` to `CHECKED_OUT` during checkout (the earlier label was `FULFILLED`). FEAT-05 reads loans; it does not create or close them. FEAT-06 aggregates authorized assets and does not introduce advanced analytics. Each FR has one owning feature in the RTM, preventing duplicate feature ownership.

**CR-01 (Lab 7, proposed, r4; [Issue #78](https://github.com/gearstack-studio/kitloop/issues/78)):** FEAT-03 owns the pending-request quota (BR-14 r4: at most 2 pending requests per borrower; loans are not counted) and its read view. FEAT-04 checkout lowers the borrower's pending count. Production activation depends only on FEAT-03 lifecycle actions (cancel and decline) being enabled and verified (#83). FR-12 return (#84) is not a CR-01 dependency. See the [CR-01 impact analysis §20](labs/lab-07/CR-01-impact-analysis.md#20-recovery-activation-and-release-l7a-ev11-l7a-ev13-l7a-ev14). Review: PENDING.

Sprint 1 acceptance covers FR-01–FR-07, BR-03, BR-04, BR-10, and NFR-01–NFR-04. BR-04 loan access is verified when FR-11 arrives in Sprint 2; Sprint 1 verifies request ownership. Later operations extend the same security and validation baseline. The RTM also tracks later FR, BR, and NFR coverage so deferred work remains visible.

Payments, fines, notifications, scanning, university SSO, public registration, native mobile apps, advanced analytics, and automatic reservation/waitlists have no mandatory feature IDs or sprint commitments. Cancellation, request expiration, and separate approval states are not implied by FEAT-03.

## Decisions and review

Use the SRS provisional decisions: seeded accounts and synthetic assets; explicit seeded custodian-to-asset authority; a future due date entered at checkout. OQ-01 (loan period) and OQ-02 (authority model) need resolution before Sprint 2 acceptance. OQ-03 (cancellation), OQ-04 (retired catalog visibility), and OQ-05 (deployment evidence) remain with the owners and deadlines in SRS section 9. No instructor or stakeholder approval is asserted here.

| Review gate | Status | Required evidence |
| --- | --- | --- |
| Documentation preparation and coverage check | Prepared; see RTM coverage summary | Baseline and mapping checks in PR |
| Team member 1 review | Pending | Reviewer name, date, and PR review link |
| Team member 2 review | Pending | Reviewer name, date, and PR review link |
| Reviewed PR | Pending | PR URL, resolved review comments, and merge record |

Both team members must check scope, priorities, unique ownership, SRS IDs, and planned test coverage. Record their actual reviews in the PR and update this table with evidence. Preparing these documents does not complete the human review or reviewed-PR gates. When the SRS changes, update this inventory, RTM, test plans, and sprint allocation together.

## Deliverable 2 status (2026-11-29)

Recorded for Part D (#104). The allocation above is the original plan; this table is the actual state. The review gates link real PRs and reviewers.

| Feature | Delivered portion | Sprint (actual) | Review gate (PR, reviewer) | State |
| --- | --- | --- | --- | --- |
| FEAT-01 | Auth, RBAC, sessions | 1 | #12 and later; UAT Team 7 | Released (`69d4963`) |
| FEAT-02 | Catalog and availability | 1 | #14; UAT | Released. Search/filter (FR-16): contract proposed (PR #115). |
| FEAT-03 | Requests, queue, lifecycle (BC-03), CR-01 quota (BR-14) | 1 + Lab 6/7 | #18, #72, #87–#92 | Released; quota in force in production |
| FEAT-04 | Checkout (Sprint 1, BC-01); **return FR-12** | 1 + **2** | Return: contract #107 (yiiipunn: r1 changes requested, r2 approved); implementation #108 (yiiipunn: REQUEST_CHANGES on `412f220`, APPROVE on `5dddf11`) | Return **released** to `main` in `7028470`, tag `sprint-2` (#117, 2026-11-29); not yet deployed (#105) |
| FEAT-05 | Active loans (Sprint 1); **returned-loan readback FR-11** | 1 + **2** | Contract #109 (DEV4952); implementation #112 (DEV4952: APPROVE on `72ade40`, verified and merged at `7b14e3f`); spec 10 #114 (DEV4952: APPROVE, merged `0f8f1c0`) | Readback **released** to `main` in `7028470`, tag `sprint-2` (#117); overdue FR-13: contract merged (#115 `68f0cd7`; r1.1 merged #120 `ae61be9`) |
| FEAT-06 | Inventory summary FR-17 | 3 | Contract #115 (DEV4952: APPROVE with 4 corrections; merged `68f0cd7`) | Contract merged; r1.1 merged (#120, `ae61be9`) |
| FEAT-07 | Create FR-14; edit/retire FR-15 | 3 | FR-14 contract #111 (yiiipunn: APPROVE r1.1 `3397fca`); FR-15 contract #115 (merged `68f0cd7`) | FR-14 **merged into `sprint-3-staging`** (#118 → `00f5508`; RED `166804a`, GREEN `95efa1e`/`9941aad`; review fixes RED `46b6ed8`, GREEN `6ded3df`, `22abb66`). Reviewed by yiiipunn: REQUEST_CHANGES on `e381ad8`, then APPROVE on `22abb66`. Not yet released or production-verified (#105). FR-15 contract merged, r1.1 merged (#120, `ae61be9`) |

## Final delivery status (prepared 2026-12-04, refreshed 2026-12-06 to the final release, issue #127)

This section is added for Final Delivery Part C. The Deliverable 2 table above is kept as history. Every cell below was checked against `git` and GitHub (`gh pr view`, `gh run view`, issues #105 and #128). First prepared at `93c0964`, refreshed at `1fe039d` (PR #132, PR #133), and refreshed on 2026-12-06 to the final release **R = `4531801`** (`origin/main`, merge of release PR #139; its tree equals `sprint-3-staging` `49bd0b9`). The 2026-12-06 refresh adds FR-17 (PR #137) and moves FR-13, FR-15 and FR-16 onto `main`. A cell that cannot be checked from those sources says **TBD**. **Accepted (final)** is **PENDING-FINAL** for every feature: it needs the final release, the final test run and the teammate's approval (#127 AC-C1, AC-C3).

### Status columns

- **Implemented:** the code is in a commit on a shared branch (a feature branch counts only when its PR is open).
- **Tested locally:** a run log in `artifacts/` or a PR description records the author's or reviewer's local run. It names the commit tested.
- **CI verified:** a GitHub Actions run succeeded on the named commit. PR CI runs "Build, test and Docker smoke" (server and client suites, builds, Docker smoke) and spec 09. **It does not run the default Playwright suite** (specs 00–08, 10–15). For R itself: PR CI run 47543810989 and spec 09 run 47543810992 passed on `49bd0b9` (same tree as R), and the build-and-test job of `deploy.yml` run 47614690692 passed on R.
- **Peer reviewed:** the other team member's APPROVE review is on GitHub, on the named commit.
- **In staging:** merged into `sprint-3-staging` (or an earlier staging branch that was later merged into it).
- **On `main`:** an ancestor of `origin/main` `4531801` (R).
- **Deployed:** the production revision serves a commit that contains the feature.
- **Accepted (historical):** an earlier acceptance record, with its date. It is not the final acceptance.

### Per feature portion

| Feature (FR) | Sprint (actual) | Owner (PR author) | PR | Reviewer: review @ commit | Implemented | Tested locally | CI verified | Peer reviewed | In staging | On `main` | Deployed | Accepted (historical) | Accepted (final) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FEAT-01 auth, logout, identity (FR-01–FR-03) | 1 | yiiipunn | #12 (`de9a99a`) | DEV4952: APPROVED | Yes | Yes: `artifacts/sprint-1/authentication/evidence.md` | Yes: `deploy.yml` build/test on `e7c8401` (run 46273899299) | Yes | Yes | Yes | Yes: R (note R); earlier `e7c8401` (note D) | Sprint 1 UAT, Team 7, 2026-11-22 (SRS §11) | PENDING-FINAL |
| FEAT-02 catalog, availability (FR-04, FR-05) | 1 | yiiipunn | #14 (`6524ef8`) | DEV4952: APPROVED | Yes | Yes: `artifacts/sprint-1/equipment-catalog/` | Yes: run 46273899299 on `e7c8401` | Yes | Yes | Yes | Yes: R (note R); earlier `e7c8401` (note D) | Sprint 1 UAT, 2026-11-22 | PENDING-FINAL |
| FEAT-02 search and filter (FR-16) | 3 | yiiipunn | #133 (`1fe039d`, merged by yiiipunn 2026-12-04) | DEV4952: APPROVED @ `46350e0` (review 6189878630), APPROVED @ `44c21be` (review 6190446634) | Yes | Yes: `artifacts/sprint-3/feat02-search/` (RED `eecd514`, `933e3d8`, `026a755`, `147f908`; regression at `44c21be`, logs 60–67) | Yes: PR CI run 47349760350 and spec 09 run 47349760294 on `44c21be` | Yes | Yes (`1fe039d`) | **Yes** (R, #139) | **Yes**: R (note R) | none | PENDING-FINAL |
| FEAT-03 requests, own view (FR-06, FR-07) | 1 | DEV4952 | #16 (`1e6717b`) | yiiipunn: APPROVED @ `d254ac0` | Yes | Yes: `artifacts/sprint-1/borrow-requests/evidence.md` | Yes: run 46273899299 on `e7c8401` | Yes | Yes | Yes | Yes: R (note R); earlier `e7c8401` (note D) | Sprint 1 UAT, 2026-11-22 | PENDING-FINAL |
| FEAT-03 request lifecycle, cancel/decline (UAT-E01) | Lab 6 | yiiipunn | #72 (`a381de3`) | DEV4952: APPROVED @ `a8c5f62` | Yes | Yes: `artifacts/sprint-1/uat/uat-e01-*` | Yes: run 46273899299 on `e7c8401` | Yes | Yes | Yes | Yes: R (note R); earlier `e7c8401` (note D) | Team 7 re-test (`artifacts/sprint-1/uat/uat-e01-team7-retest.md`) | PENDING-FINAL |
| FEAT-03 CR-01 quota (BR-14) | Lab 7 | DEV4952 (server), yiiipunn (client) | #88 (`e92512a`), #89 (`b30fa9f`) | #88 yiiipunn: CHANGES_REQUESTED, then APPROVED; #89 DEV4952: APPROVED | Yes | Yes: `artifacts/lab-07/cr-01/` | Yes: run 46273899299 on `e7c8401` | Yes | Yes | Yes (`69d4963`, #97) | Yes: in force since 2026-11-29 00:17 ICT (SRS BR-14); in R (note R) | RG-05 (#85) | PENDING-FINAL |
| FEAT-03 custodian queue (FR-08) and FEAT-04 checkout (FR-09, FR-10) | 1 (BC-01) | DEV4952 | #18 (`52b187c`) | yiiipunn: APPROVED @ `1346b2d` | Yes | Yes: `artifacts/sprint-1/custodian-checkout/evidence.md` | Yes: run 46273899299 on `e7c8401` | Yes | Yes | Yes | Yes: R (note R); earlier `e7c8401` (note D) | Sprint 1 UAT, 2026-11-22 | PENDING-FINAL |
| FEAT-04 return (FR-12) | 2 | DEV4952 | #108 (`552e0c6`) | yiiipunn: CHANGES_REQUESTED @ `412f220`, APPROVED @ `5dddf11` | Yes | Yes: `artifacts/deliverable-2/part-b/feat04-return-*` | Yes: run 46273899299 on `e7c8401` | Yes | Yes | Yes (`7028470`, tag `sprint-2`) | Yes: R (note R); earlier `e7c8401` (note D) | Production check V4 reported PASS by yiiipunn on #105 (note D) | PENDING-FINAL |
| FEAT-05 active loans (FR-11 active part) | 1 (BC-01) | DEV4952 | #18 | yiiipunn: APPROVED | Yes | Yes (Sprint 1 evidence) | Yes: run 46273899299 on `e7c8401` | Yes | Yes | Yes | Yes: R (note R); earlier `e7c8401` (note D) | Sprint 1 UAT, 2026-11-22 | PENDING-FINAL |
| FEAT-05 returned-loan readback (FR-11 returned part) | 2 | yiiipunn | #112 (`25565f5`) | DEV4952: APPROVED @ `72ade40` | Yes | Yes: `artifacts/deliverable-2/part-b/feat05-logs/` | Yes: run 46273899299 on `e7c8401` | Yes | Yes | Yes (`7028470`, tag `sprint-2`) | Yes: R (note R); earlier `e7c8401` (note D) | Production check V4 reported PASS by yiiipunn on #105 | PENDING-FINAL |
| FEAT-05 overdue (FR-13) | 3 | DEV4952 | #130 (`93c0964`, merged by yiiipunn 2026-12-03) | yiiipunn: COMMENTED @ `e79a83f`, APPROVED @ `ccb240a` | Yes | Yes: `artifacts/sprint-3/feat05-overdue/` (RED `dffa42b`, GREEN `e79a83f`) | Yes: PR CI run 47157087335 and spec 09 run 47157087319 on `ccb240a` | Yes | Yes (`93c0964`) | **Yes** (R, #139) | **Yes**: R (note R) | none | PENDING-FINAL |
| FEAT-06 inventory summary (FR-17) | 3 | DEV4952 (contract §7; recorded in r1.6 §6.4. Issue #126 also lists yiiipunn, who did FR-16) | #137 (`b1c5ded`, merged by yiiipunn 2026-12-05 01:19 ICT) | yiiipunn: CHANGES_REQUESTED @ `8470a59` (review 6191582991; F-01 contract §6.4, F-02 refresh test, F-03 evidence README), APPROVED @ `09cbecd` (review 6194371252; all resolved) | Yes | Yes: `artifacts/sprint-3/feat06-summary/` (RED `40e454b`, review RED `7282900`; GREEN `6d4324f`, review GREEN `09cbecd`) | Yes: PR CI run 47374570757 and spec 09 run 47374570482 on `09cbecd` | Yes | Yes (`b1c5ded`) | **Yes** (R, #139) | **Yes**: R (note R) | none | PENDING-FINAL |
| FEAT-07 create (FR-14) | 3 | DEV4952 | #118 (`00f5508`) | yiiipunn: CHANGES_REQUESTED @ `e381ad8`, APPROVED @ `22abb66` | Yes | Yes: `artifacts/deliverable-2/part-c/feat07-asset-create-evidence.md` | Yes: PR CI run 46268521497 and spec 09 run 46268520500 on `22abb66`; run 46273899299 on `e7c8401` | Yes | Yes | **Yes** (`e7c8401`, PR #122, tag `d2-candidate`; DEV4952 APPROVED @ `a05dd6b`) | **Yes**: R (note R); earlier `e7c8401` (note D) | Production checks V2/V3 reported PASS by yiiipunn on #105 | PENDING-FINAL |
| FEAT-07 edit and retire (FR-15) | 3 | DEV4952 | #132 (`788ccc5`, merged by yiiipunn 2026-12-04) | yiiipunn: CHANGES_REQUESTED @ `49c9064` (review 6189075919; F-01 migration rollback note, F-02, F-04, F-05), APPROVED @ `a50a111` (review 6189981905; all findings resolved) | Yes | Yes: `artifacts/sprint-3/feat07-edit-retire/` (RED `189ebba`, review RED `9967823`, logs 10–57) | Yes: PR CI run 47342695365 and spec 09 run 47342695353 on `a50a111` | Yes | Yes (`788ccc5`) | **Yes** (R, #139) | **Yes**: R (note R) | none | PENDING-FINAL |

**Note D (deployment).** The tag message of `d2-candidate` (created 2026-11-29 21:43 ICT) says "Not deployed", and `deploy.yml` run 46273899299 skipped the release job (`LAB5_DEPLOY_ENABLED=false`). Later the same day, issue #105 records a **manual same-SHA Cloud Shell deploy** of `e7c8401` by yiiipunn, authorized by both members: serving revision `kitloop-e7c84019cfed-20261129155535`, 100% traffic, 2026-11-29 23:01 ICT ([#105 comment 7258549147](https://github.com/gearstack-studio/kitloop/issues/105#issuecomment-7258549147)). The Cloud Build ID and the migration execution are **operator-reported** in that record. The production checks V1–V5 there are historical results on `e7c8401`. They are not final results. Whether production still serves `e7c8401` today was **not checked** for this document: TBD at the final release.

**Note R (final release, 2026-12-06; deploy facts updated 2026-12-13, review F-01 on #141).** Release PR #139 merged `sprint-3-staging` into `main` as R = `4531801`, so all 17 FR are on `main`. Both members authorized deploying R through the workflow (path (a)) on #128. R is deployed: `deploy.yml` run [47614690692](https://github.com/gearstack-studio/kitloop/actions/runs/47614690692) **attempt 3, success**, 2026-12-06 17:35 ICT (DEV4952 approved `lab5-production`), revision `kitloop-45318014f990-20261206103502`, 100% traffic; the workflow's HTTP checks passed (`/`, `/api/health`, `/api/ready` 200; `/api/version` = `45318014f990…`). Tag `v1.0.0-final` (annotated, tag object `74f6a8c`) is on R. On 2026-12-13 R was redeployed with the same SHA (attempt 5, 10:42 ICT, revision `kitloop-45318014f990-20261213034203`, 100% traffic, the same checks passed); `/api/version` still returned R on 2026-12-13 12:09 ICT. Sources: [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439); the job logs of attempts 3 and 5. No comment on #128 records the reason for the 2026-12-13 redeploy. **Deployed** is therefore "Yes: R" for every row, including FR-13, FR-15, FR-16 and FR-17, which were not in `e7c8401` (note D). "Deployed" says which version serves; it is not acceptance. **Accepted (final)** stays PENDING-FINAL until the deployed checks and independent UAT exist (#128).

**Corrections to the Deliverable 2 table above (found on 2026-12-04; the table itself is kept unchanged):**
- FEAT-03 lists "#18" for requests. The request workflow is PR #16; #18 is custodian checkout.
- FEAT-01 to FEAT-03 are listed as "Released (`69d4963`)". This is correct for that date. Since 2026-11-29 23:01 ICT, production serves `e7c8401`, which also contains Sprint 2 and FR-14 (note D).
- FEAT-07 says FR-14 is "Not yet released or production-verified (#105)". This became out of date the same day: FR-14 is on `main` in `e7c8401` and was deployed (note D).
