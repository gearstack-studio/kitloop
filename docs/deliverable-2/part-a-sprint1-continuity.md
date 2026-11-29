# Deliverable 2 Part A: Sprint 1 continuity and change status

Issue: [#100](https://github.com/gearstack-studio/kitloop/issues/100) · Rubric: Part A (5 points) · Prepared 2026-11-28 · Status: **draft for teammate review**

This record shows that the accepted Sprint 1 journey still works on the Deliverable 2 candidate. It also lists every relevant deployment, UAT and maintenance finding, and every baseline revision with its rationale. All runs used synthetic seed accounts and disposable local databases. No production data was written.

## 1. Release identification

| Role | Commit | Release PR into `main` | Date (ICT) | Notes |
| --- | --- | --- | --- | --- |
| **Original Sprint 1 release** (Deliverable 1) | `49cb6e3` | [#23](https://github.com/gearstack-studio/kitloop/pull/23) `test/sprint-1-final-verification` | 2026-11-04 15:45 | Last `main` commit before the 8 Nov Sprint 1 deadline. Nothing else reached `main` until 15 Nov. |
| Lab 5 deployment releases | `284f419`, `be72f87` | [#42](https://github.com/gearstack-studio/kitloop/pull/42), [#46](https://github.com/gearstack-studio/kitloop/pull/46) | 2026-11-15 | Docker, CI and GCP delivery, with no domain behavior change except the concurrent-checkout fix (LAB5-D01). |
| Lab 5 records release | `bea69d3` | [#54](https://github.com/gearstack-studio/kitloop/pull/54) | 2026-11-18 | Lab 5 records only. |
| **Accepted Sprint 1 baseline** (after Lab 6 UAT) | `e5ed70d` | [#77](https://github.com/gearstack-studio/kitloop/pull/77) | 2026-11-22 21:31 | Recorded as "Sprint 1 accepted" in [SRS §11](../srs.md#11-revision-record). Contains UAT fixes #55–#65. |
| **Deliverable 2 candidate base** (Lab 7 CR-01 maintenance) | `69d4963` | [#97](https://github.com/gearstack-studio/kitloop/pull/97) | 2026-11-28 18:36 | Current `main` and the base of `sprint-2-staging`. It is serving in production (see §3). At the §3 probe (23:30 ICT) lifecycle writes were already `enabled` (RG-01 Phase 2) and the quota `disabled`; the quota was enabled at 2026-11-29 00:17 ICT on the same SHA (§4, LAB7-RG05). |
| **Sprint 2 release** (FEAT-04 return FR-12, FEAT-05 returned-loan readback FR-11, spec 10) | `7028470`, tag **`sprint-2`** | [#117](https://github.com/gearstack-studio/kitloop/pull/117) (`sprint-2-staging` `0f8f1c0` → `main`) | 2026-11-29 20:22 | Merged at the verified head with CI green; recorded on [#105](https://github.com/gearstack-studio/kitloop/issues/105). **Not deployed**: `LAB5_DEPLOY_ENABLED=false`, so production still serves `69d4963` (§3). |
| **Final D2 candidate** (Sprint 1 + Sprint 2 + Sprint 3 work) | not yet created | Part E [#105](https://github.com/gearstack-studio/kitloop/issues/105) | — | FR-14 ([#118](https://github.com/gearstack-studio/kitloop/pull/118)) is merged into `sprint-3-staging` (`00f5508`), with spec 10 synced (#121). The candidate release PR `sprint-3-staging` → `main` is next. §2 is therefore still **preliminary**: it must be re-run on that candidate commit (see §2 "Re-run on the final candidate"). |

`git merge-base --is-ancestor` confirms that `49cb6e3` and `e5ed70d` are both ancestors of `69d4963`, so the candidate contains the original Sprint 1 slice.

**Finding REL-01 (partly resolved, 2026-11-29): the repository had no Git tags.** The first release tag now exists: **`sprint-2`** → `7028470` (annotated, pushed after #117 merged). The Sprint 1 releases are still identified only by merge commit and PR. Proposed tags, which need team agreement before they are pushed: `sprint-1` → `49cb6e3` and `sprint-1-accepted` → `e5ed70d`, plus the D2 candidate tag (tracked in #105).

## 2. Continuity verification on the candidate base `69d4963` (preliminary)

**Status: preliminary evidence.** These runs used `69d4963`, the base of `sprint-2-staging`, before any Sprint 2 or Sprint 3 work was integrated. They show that the accepted Sprint 1 slice survived the Lab 5–7 changes. They do not yet show continuity on the integrated Deliverable 2 candidate.

**Re-run on the final candidate (owner: DEV4952, with Part E #105):** once Parts B and C are merged into `sprint-2-staging` and the candidate commit is fixed, re-run §7 steps 1–5 on that commit. That covers the server, client and E2E suites, the API journey C-01 to C-20 including the rejections, and the restart readback R-01 to R-03. Then check `GET /api/version` on the deployed candidate against the same commit. Record the results below and replace "preliminary" with the candidate SHA.

| Final-candidate re-run | Commit | Result |
| --- | --- | --- |
| Suites, journey, rejections, persistence, version | pending (candidate not yet created) | not run |

Environment: Windows 11, Node.js 24.22.3, PostgreSQL 16 in Docker (disposable, port 55432), Microsoft Edge through Playwright `channel=msedge`. Run on 2026-11-28, about 16:00–16:35 UTC. Logs are in [`artifacts/deliverable-2/part-a/logs/`](../../artifacts/deliverable-2/part-a/logs/).

| Check | Command (from the package folder) | Result | Log |
| --- | --- | --- | --- |
| Server typecheck and build | `npm run build` | exit 0 | [server-build-test.log](../../artifacts/deliverable-2/part-a/logs/server-build-test.log) |
| Server unit + API/PostgreSQL integration | `npm test` | **18 files, 158 passed, 0 failed, 0 skipped** | same |
| Client unit/workflow tests | `npm test` | **12 files, 105 passed, 0 failed, 0 skipped** | [client-test-lint-build.log](../../artifacts/deliverable-2/part-a/logs/client-test-lint-build.log) |
| Client lint and production build | `npm run lint`, `npm run build` | exit 0, exit 0 | same |
| Browser E2E (Playwright, default config) | `E2E_BROWSER_CHANNEL=msedge npx playwright test` | **93 passed, 0 failed, 2 skipped** | [e2e-playwright.log](../../artifacts/deliverable-2/part-a/logs/e2e-playwright.log) |
| Sprint 1 API journey + restart readback + SQL | [`sprint1-continuity-journey.mjs`](../../artifacts/deliverable-2/part-a/sprint1-continuity-journey.mjs) | **20/20 journey, 3/3 after restart**, DB rows match | [sprint1-continuity-api.log](../../artifacts/deliverable-2/part-a/logs/sprint1-continuity-api.log) |

Disclosures:

- **Skipped (2):** `08-landing-animation.spec.ts` "record 12 s of the landing page" (no-preference, reduce). These are evidence-only video exports that are skipped unless `UAT_EVIDENCE_EXPORT=e05` is set. They are not pass/fail checks.
- **Not run:** `09-borrowing-quota.spec.ts`. The default config excludes it, and it runs under `playwright.quota.config.ts` as CR-01 evidence in #85. CR-01 is not part of the Sprint 1 journey.
- **First E2E attempt failed for an environment reason** (35 failed, 26 passed, 2 skipped, 32 did not run). Every failure was `browserContext.newPage: Executable doesn't exist at …\ms-playwright\ffmpeg-1013\ffmpeg-win64.exe`: Playwright's video recorder was not installed on this machine. After `npx playwright install ffmpeg`, the unchanged suite passed. The log is kept as [e2e-playwright-attempt1-missing-ffmpeg.log](../../artifacts/deliverable-2/part-a/logs/e2e-playwright-attempt1-missing-ffmpeg.log). No test or product code was changed.
- Locally, `/api/version` returns `{"commit":null}` because the local run does not inject build metadata. The tested commit is taken from `git rev-parse HEAD` at the top of each log.

### 2.1 Original Sprint 1 critical journey (API level, real PostgreSQL)

Start state: fresh database, `prisma migrate deploy`, `npm run db:seed` (synthetic `borrower.demo`, `borrower.other`, `custodian.demo` assigned to cameras, `custodian.other` assigned to the laptop). API started with `node dist/index.js`.

| ID | Role | Step | Expected | Actual | Result |
| --- | --- | --- | --- | --- | --- |
| C-01 | anonymous | `GET /api/requests/mine` | 401 | 401 UNAUTHENTICATED | PASS |
| C-02 | — | Login with a wrong password | 401 | 401 INVALID_CREDENTIALS | PASS |
| C-03 | Borrower | Login `borrower.demo` | 200, role BORROWER, session cookie | 200 BORROWER | PASS |
| C-04 | Borrower | Catalog lists `KL-CAM-001` | available | available=true | PASS |
| C-05 | Borrower | `POST /api/requests` `KL-CAM-001` | 201 PENDING | 201 PENDING | PASS |
| C-06 | Borrower | Same request again (BR-10) | 409 DUPLICATE_REQUEST | 409 DUPLICATE_REQUEST | PASS |
| C-07 | Borrower | `GET /api/requests/mine` (saved data) | request present, PENDING | present, PENDING | PASS |
| C-08 | Borrower | Request does not reserve (BR-10) | still available | available=true | PASS |
| C-09 | other Borrower | `GET /api/requests/{id}` (ownership, BR-04) | 404 | 404 NOT_FOUND | PASS |
| C-10 | Borrower | `POST …/checkout` (wrong role) | 403 | 403 FORBIDDEN | PASS |
| C-11 | unassigned Custodian | Pending queue (BR-05) | request absent | absent | PASS |
| C-12 | unassigned Custodian | `POST …/checkout` (BR-05) | 404, no loan | 404 NOT_FOUND | PASS |
| C-13 | assigned Custodian | Pending queue (FR-08) | request present | present | PASS |
| C-14 | assigned Custodian | Checkout with a past due date (BR-11) | 400 | 400 VALIDATION_ERROR | PASS |
| C-15 | assigned Custodian | Checkout, due in 3 days (FR-09, FR-10) | 201 active loan | 201 ACTIVE | PASS |
| C-16 | assigned Custodian | Checkout the same request again (BR-01/BR-02) | 409, no second loan | 409 REQUEST_NOT_PENDING | PASS |
| C-17 | Borrower | Catalog after checkout (BR-08) | unavailable | available=false | PASS |
| C-18 | other Borrower | Request the checked-out asset (BR-01) | 409 ASSET_UNAVAILABLE | 409 ASSET_UNAVAILABLE | PASS |
| C-19 | Borrower | `GET /api/loans/mine` (FR-11) | active loan present | present, returnedAt=null | PASS |
| C-20 | other Borrower | `GET /api/loans/{id}` (ownership, BR-04) | 404 | 404 NOT_FOUND | PASS |
| R-01 | Borrower | **After stopping and restarting the API**, own loans | loan still active | present, returnedAt=null | PASS |
| R-02 | Borrower | After restart, own requests | CHECKED_OUT | CHECKED_OUT | PASS |
| R-03 | Borrower | After restart, catalog | unavailable | available=false | PASS |

PostgreSQL readback after the run (`psql`, from the log):

```
  assetId   | request_status |   borrower    | loan_created | returnedAt
 KL-CAM-001 | CHECKED_OUT    | borrower.demo | t            |
  assetId   | active_loans
 KL-CAM-001 |            1
 KL-CAM-002 |            0
 KL-LAP-001 |            0
```

The same journey is also covered in the browser by `01-auth-catalog`, `02-request-checkout-journey` and `03-access-control` (all passed in the E2E run above), so the UI, API and database paths all agree.

## 3. Production read-only check (2026-11-28 16:30 UTC)

| Probe on `https://kitloop-610347790049.asia-southeast1.run.app` | Result |
| --- | --- |
| `GET /api/version` | `{"commit":"69d4963d21a613b37eacd1174049aa4995d07e1c"}`: the serving revision is the candidate base |
| `GET /api/health` | `{"status":"ok","service":"KitLoop API"}` |
| Anonymous `GET /api/requests/mine` | 401 |

Only unauthenticated reads were made. The post-deployment journey and persistence check on production with a release tag belongs to Part E (#105).

## 4. Change and defect register

Source abbreviations: **UAT** = Lab 6 independent UAT by Team 7 on the deployed release; **L5** = Lab 5 deployment work and evidence audit ([evidence-gaps.md](../labs/lab-05/evidence-gaps.md)); **L7** = Lab 7 change request; **D2** = found while preparing this deliverable. "Re-test on candidate" refers to the runs in §2 at `69d4963`.

| ID | Source | Finding | Affected requirement / feature | Accepted decision | Status | Fix / change release | Re-test outcome |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UAT-F01 [#55](https://github.com/gearstack-studio/kitloop/issues/55) | UAT | Bodies over 16 KB returned 500 | NFR-02 input validation; all write APIs | Fix: return 413 `PAYLOAD_TOO_LARGE` | Resolved | PR #66 `36d5b13` → `main` `e5ed70d` (#77) | PASS: `server/tests/auth.test.ts` "returns 413 for a login body over 16 KB" |
| UAT-F02 [#56](https://github.com/gearstack-studio/kitloop/issues/56) | UAT | Loans panel said "No loans" while loading or after an error | FR-11, FEAT-05 | Fix: loading, error and retry states | Resolved | PR #67 `05be1c2` → `e5ed70d` | PASS: `client/tests/loans-workflow.test.tsx` |
| UAT-F03 [#57](https://github.com/gearstack-studio/kitloop/issues/57) | UAT | "Request to borrow" stayed enabled for an already-requested asset | FR-06, BR-10, FEAT-03 | Fix: catalog shows pending state | Resolved | PR #68 `81ea083` → `e5ed70d` | PASS: `e2e/tests/02-request-checkout-journey.spec.ts` |
| UAT-F04 [#58](https://github.com/gearstack-studio/kitloop/issues/58) | UAT | Dates had no timezone; picker allowed past dates | BR-11, FR-09, FEAT-04 | Fix: show timezone, constrain picker; server rule unchanged | Resolved | PR #69 `9425ee6` → `e5ed70d` | PASS: `client/tests/checkout.test.tsx`, `requests.test.tsx`; API C-14 |
| UAT-F05 [#59](https://github.com/gearstack-studio/kitloop/issues/59) | UAT | Navigation dead ends and overlapping header on phones | NFR usability, FEAT-01 UI | Fix: remove sign-up dead end, mobile header | Resolved | PR #70 `657ae0f` → `e5ed70d` | PASS: `client/tests/navigation.test.tsx` |
| UAT-F06 [#60](https://github.com/gearstack-studio/kitloop/issues/60) | UAT | Serving release not verifiable; missing security headers | NFR-08 deployment, NFR-01 security | Fix: `/api/version` + security headers | Resolved | PR #71 `8b6e5a9` → `e5ed70d` | PASS: `server/tests/health.test.ts`; production `/api/version` = `69d4963` (§3) |
| UAT-E01 [#61](https://github.com/gearstack-studio/kitloop/issues/61) | UAT | Pending requests could never leave PENDING | FR-07, FR-08, OQ-03; new CANCELLED/DECLINED states | Accepted as baseline change BC-03: cancel, decline, auto-decline on checkout, behind `REQUEST_LIFECYCLE_WRITES` | **Resolved in production** (RG-01 PASS, #83 closed 2026-11-29 00:05 ICT); Team 7 UAT re-test still open | PR #72 `a381de3` → `e5ed70d`; rollout runbook PR #90; production activation on `69d4963` (LAB7-RG01) | Code PASS: `server/tests/request-lifecycle.test.ts`, `e2e/tests/04-request-lifecycle.spec.ts`. Production PASS: RG-01 6/6 scenarios (LAB7-RG01). Team 7 re-test: not yet run, planned with the final UAT re-tests (#105). |
| UAT-E02 [#62](https://github.com/gearstack-studio/kitloop/issues/62) | UAT | Checkout due date had no upper limit | BR-11, OQ-01, FEAT-04 | Configurable `LOAN_MAX_DAYS`; unset until the loan period is approved (OQ-01) | Resolved in code; **policy value open** (OQ-01) | PR #73 `13df7d4` → `e5ed70d` | PASS: `server/tests/loan-duration.test.ts`, `e2e/tests/05-loan-duration.spec.ts` |
| UAT-E03 [#63](https://github.com/gearstack-studio/kitloop/issues/63) | UAT | Pages showed internal IDs instead of names | FR-07, FR-08, FR-11; BR-04 privacy | Fix: readable names with role-based allowlists | Resolved | PR #74 `b9883f1` → `e5ed70d` | PASS: `server/tests/readable-names.test.ts`, `e2e/tests/06-readable-names.spec.ts` |
| UAT-E04 [#64](https://github.com/gearstack-studio/kitloop/issues/64) | UAT | Borrower page switch was a single toggle | NFR usability, FEAT-03/05 UI | Fix: persistent borrower navigation | Resolved | PR #75 `4376248` → `e5ed70d` | PASS: `client/tests/borrower-navigation.test.tsx`, `e2e/tests/07-borrower-navigation.spec.ts` |
| UAT-E05 [#65](https://github.com/gearstack-studio/kitloop/issues/65) | UAT | Landing animation inconsistent and flickering | NFR usability / accessibility | Fix: stable animation, reduced-motion support | Resolved | PR #76 `8ac350a` → `e5ed70d` | PASS: `client/tests/landing-animation.test.tsx`, `e2e/tests/08-landing-animation.spec.ts` |
| LAB5-D01 (PR [#43](https://github.com/gearstack-studio/kitloop/pull/43)) | L5 | A concurrent checkout that lost the row lock returned 500 | BR-01, BR-02, NFR-06, FEAT-04 | Fix: return 409 | Resolved | PR #43 → `main` `284f419` (#42) | PASS: `server/tests/checkout.test.ts` "rejects repeated and concurrent checkout of the same request", `checkout-unit.test.ts` (serialization-failure mapping) |
| LAB5-C02 | L5 | Failing-PR merge block shown, but the CI cause was not isolated from `REVIEW_REQUIRED`; no button screenshot | NFR-08 delivery gate | Accept as disclosed; no rework planned | Remaining (evidence `PARTIAL`, behavior `PASS`) | — | Not re-run; Part E CI evidence will show the gate on the D2 release |
| LAB5-C04/C05 | L5 | Public-URL screenshots lack the visible URL; after-redeploy UI screenshots incomplete | NFR-04, NFR-08 | Recapture during the Part E post-deploy check | Remaining → #105 | — | API persistence evidence `PASS` (Lab 5); UI capture planned in #105 |
| LAB5-S7 | L5 | Release `be72f87` changed no visible application code ("URL shows the change" not met) | NFR-08 | Historical Lab 5 verdict kept as recorded ([evidence-gaps.md](../labs/lab-05/evidence-gaps.md) execution step 7: `NOT VERIFIED`); no evidence resolves that historical check | Historical verdict **`NOT VERIFIED`** (unchanged). Later releases are verifiable separately. | — (later releases `e5ed70d`, `69d4963` do not change the Lab 5 verdict) | Not re-assessed for `be72f87`. Separately, production `/api/version` = `69d4963` (§3). |
| LAB5-R09 | L5 | Five approvals were not specific (#26, first #33, #43, #44, #51) | Process (review quality) | Cannot be changed retroactively; disclosed | Accepted, disclosed | — | Not re-assessed for later PRs in this record |
| LAB5-E5 | L5 | Missing Cloud Run networking and Cloud SQL overview console captures | NFR-08 evidence | Recapture read-only | Remaining → #105 | — | Not yet re-captured |
| CR-01 [#78](https://github.com/gearstack-studio/kitloop/issues/78) | L7 | Change request: at most 2 pending requests per borrower | Adds BR-14; amends FR-06, FR-07, BR-10; FEAT-03 | Approved as r4 (K2a), PR #79 `7519274`, 2026-11-26 | **Resolved**: quota enabled in production 2026-11-29 00:17 ICT; RG-01, RG-03, RG-04 and RG-05 PASS; #85 closed 2026-11-29 06:05 ICT, #78 closed. One follow-up remains (LAB7-O5). | RED PR #87, GREEN PR #88 (#81), UI PR #89 (#82), follow-up PR #92 (#91) → `main` `69d4963` (#97); production activation per LAB7-RG05 | Code PASS on the candidate base (server and client suites above). Spec 09 PASS in CI on release PR #97. Production RG-05 PASS (LAB7-RG05). |
| LAB7-RG01 ([#83](https://github.com/gearstack-studio/kitloop/issues/83)) | L7 | Release gate RG-01: lifecycle writes enabled and verified in production before quota activation | FR-07, FR-08, BC-03; prerequisite for BR-14 | Phase 2 joint authorization under OD-13 ([DEV4952](https://github.com/gearstack-studio/kitloop/issues/83#issuecomment-7240358671), [yiiipunn](https://github.com/gearstack-studio/kitloop/issues/83#issuecomment-7241081440), window [confirmed](https://github.com/gearstack-studio/kitloop/issues/83#issuecomment-7241217271)); reconcile apply authorized after the dry run ([1](https://github.com/gearstack-studio/kitloop/issues/83#issuecomment-7241927224), [2](https://github.com/gearstack-studio/kitloop/issues/83#issuecomment-7241939394)) | **PASS**, closed 2026-11-29 00:05 ICT | Same SHA `69d4963`, revision `kitloop-69d4963d21a6-20261128153812` (lifecycle `enabled`, quota `disabled`); synthetic fixtures PR #99 | [Results](https://github.com/gearstack-studio/kitloop/issues/83#issuecomment-7242702285) (yiiipunn): 6/6 scenarios PASS; reconcile `blxtk` → apply `z489k` → final dry run `6mxfx`, stale 2 → 0, conflicts 0. [Peer review](https://github.com/gearstack-studio/kitloop/issues/83#issuecomment-7242711796) (DEV4952): PASS. |
| LAB7-RG03/RG04 ([#85](https://github.com/gearstack-studio/kitloop/issues/85)) | L7 | Release gates RG-03 (regression and CI on the release SHA) and RG-04 (production preflight: no borrower with P ≥ 2) | BR-14 activation safety | Recorded in the joint activation decision ([DEV4952](https://github.com/gearstack-studio/kitloop/issues/85#issuecomment-7242717195), [yiiipunn](https://github.com/gearstack-studio/kitloop/issues/85#issuecomment-7242720802)) | **PASS** | `69d4963` (release PR #97 CI; RG-04 job `kitloop-rg04-preflight-gw8vl`) | RG-03: required CI and the local regression on the release tree passed. RG-04: zero borrowers with P ≥ 2. |
| LAB7-RG05 ([#85](https://github.com/gearstack-studio/kitloop/issues/85)) | L7 | Release gate RG-05: quota enabled in production and E1–E11 verified with synthetic accounts | BR-14, FR-06, FR-07, BR-10 | Joint activation authorization (links in LAB7-RG03/RG04); deployment reassigned to yiiipunn and verification to DEV4952 ([1](https://github.com/gearstack-studio/kitloop/issues/85#issuecomment-7242771833), [2](https://github.com/gearstack-studio/kitloop/issues/85#issuecomment-7242775089)) | **PASS**; #85 closed 2026-11-29 06:05 ICT | Manual same-SHA deploy of `69d4963` at 2026-11-29 00:17 ICT, revision `kitloop-69d4963d21a6-20261128171609`, image `sha256:d1fb55fa…3bf3e4`; Phase 2 revision kept as rollback target | [Independent verification](https://github.com/gearstack-studio/kitloop/issues/85#issuecomment-7243392383) (DEV4952, 00:32–00:47 ICT): E1–E11 PASS, 149 assertions, 0 failed; observations O-1 to O-6. |
| LAB7-OD13 | L7 | **Procedural deviation from the OD-13 procedure in PR #79**: the quota was activated by a documented manual same-SHA deployment with `LAB5_DEPLOY_ENABLED=false`, not through the merge-triggered GitHub deploy job, and deploy and verify roles were swapped by recorded reassignment | NFR-08 delivery process; OD-13 | Acknowledged and authorized by both members before execution (LAB7-RG05 links), within the agreed 00:00–02:00 ICT window | Accepted, disclosed | — | No CI run ID exists for this deploy (RG-05 O-4); the deploy-log SHA-256 `19601313…ba010a0` is recorded instead. Part E (#105) deploys the D2 candidate through the Lab 5 pipeline. |
| LAB7-O5 | L7 | GitHub environment `lab5-production` still had `KITLOOP_BORROWING_QUOTA=disabled` after activation (RG-05 O-5), so a pipeline deploy would turn the quota off | BR-14; NFR-08 configuration | Sync the variable to `enabled`, keeping `LAB5_DEPLOY_ENABLED=false` until Part E | **Resolved** (2026-11-29) | — | Read through the GitHub API on 2026-11-29: `lab5-production` has `KITLOOP_BORROWING_QUOTA = enabled` and `KITLOOP_REQUEST_LIFECYCLE_WRITES = enabled` (both last updated 2026-11-28 17:55 UTC), and the repository has `LAB5_DEPLOY_ENABLED = false`. Recorded in the SDS as-built table and the CR-01 addendum, Part D [#116](https://github.com/gearstack-studio/kitloop/pull/116) (merged `bceceb5`, reviewed by DEV4952). |
| CR-01-DOC | L7 | Impact analysis §20.2 says `KITLOOP_BORROWING_QUOTA` "does not exist yet"; STS §5 still shows "NOT EXECUTED" totals | Documentation for BR-14 | Update during Part D | **Resolved** (2026-11-29) | Part D [#116](https://github.com/gearstack-studio/kitloop/pull/116), merged `bceceb5` | Dated addenda in `CR-01-impact-analysis.md` and `CR-01-STS.md` record the variable and the executed TC results. The historical Lab 7 text is kept unchanged. |
| REL-01 | D2 | No Git tags; releases identified only by merge commits | Part B/E release identification | Create tags after team agreement | **Partly resolved**: `sprint-2` tagged. Sprint 1 and D2 candidate tags remaining → #105 | #117 → `7028470` | `git ls-remote --tags origin` shows `sprint-2` → `7028470`. |
| ENV-01 | D2 | Local E2E failed until Playwright's `ffmpeg` was installed | Test environment only; no requirement | Add `npx playwright install ffmpeg` to the E2E setup notes | Remaining (doc) → #105 setup summary | — | Rerun with `ffmpeg`: 93 passed, 2 skipped |

## 5. Baseline revisions and rationale

| ID | Revision | Rationale | Approval / record | Status |
| --- | --- | --- | --- | --- |
| BC-01 | Request, checkout and active-loan view (FEAT-03 queue, FEAT-04 checkout, FEAT-05 active loan; FR-08–FR-11) delivered in **Sprint 1** instead of Sprint 2 as the draft SRS §10 states | The course Theme 2 example and Deliverable 1 required checkout, a persisted active loan, availability and duplicate-loan rules in Sprint 1 | [Sprint plan §1](../sprints/plan.md#baseline-and-source-status) (provisional), Sprint 1 release #23 | Implemented and **approved**. The SRS D2 baseline-update row (2) records the Sprint 1 delivery of FR-08–FR-10 and the active part of FR-11. Approving record: Part D [#116](https://github.com/gearstack-studio/kitloop/pull/116), reviewed and approved by DEV4952, and merged `bceceb5` on 2026-11-29. |
| BC-02 | NFR-08 Docker/CI/CD/GCP verified in Lab 5 (15 Nov), not Sprint 3 | Lab 5 checkpoint requirement | Plan §5 (provisional); Lab 5 releases #42, #46 | Implemented and **approved**. The SRS D2 baseline-update row (2) records NFR-08 as verified in Lab 5. Approving record: Part D [#116](https://github.com/gearstack-studio/kitloop/pull/116), merged `bceceb5`. |
| BC-03 | Request lifecycle: borrower cancel, custodian decline, auto-decline of competing requests (new CANCELLED/DECLINED states) | UAT-E01: pending requests could never close (resolves OQ-03 provisionally) | PR #72, reviewed and released in `e5ed70d`; rollout runbook PR #90 | Code released; **active in production** since RG-01 PASS ([#83](https://github.com/gearstack-studio/kitloop/issues/83) closed 2026-11-29 00:05 ICT, LAB7-RG01) |
| BC-04 | Optional maximum loan period `LOAN_MAX_DAYS` | UAT-E02; OQ-01 still undecided, so no value is set | PR #73 → `e5ed70d` | Code released; value open (OQ-01) |
| BC-05 | Readable names with role-based allowlists in request and loan DTOs | UAT-E03 usability, while keeping BR-04 privacy (borrowers never receive other people's names) | PR #74 → `e5ed70d` | Implemented |
| BC-06 | **CR-01 r4**: BR-14 pending-request quota; FR-06, FR-07, BR-10 amended; baseline becomes 17 FR / 14 BR / 9 NFR | Lab 7 change request; r1–r3 combined limit superseded because FR-12 return was not yet available | [SRS §11](../srs.md#11-revision-record), PR #79 `7519274` (2026-11-26) | Agreed and released (`69d4963`); **in force in production** since 2026-11-29 00:17 ICT (RG-05 PASS, [#85](https://github.com/gearstack-studio/kitloop/issues/85) closed 06:05 ICT, LAB7-RG05). Follow-up LAB7-O5 resolved (§4). |
| BC-07 | Request status `FULFILLED` renamed `CHECKED_OUT` | F-04 terminology refinement | Approved in [PR #18](https://github.com/gearstack-studio/kitloop/pull/18) (`1346b2d`, approved by yiiipunn 2026-11-03; it replaced `FULFILLED`, introduced in PR #12, with `CHECKED_OUT` in the Prisma schema); SRS §11 "Sprint 1 accepted" row; Feature Inventory | Implemented and approved |

No revision moves a Sprint 2 feature to Sprint 3. FR-12 return and the FR-11 returned-loan view remain Sprint 2 scope (#84, #101).

## 6. Acceptance criteria for #100

| AC | Evidence | Result |
| --- | --- | --- |
| AC-A1 The Sprint 1 tag/commit is named, and the journey passes on the D2 candidate commit with evidence | §1 (`49cb6e3`, accepted baseline `e5ed70d`; the `sprint-2` tag exists, Sprint 1 tags still proposed, REL-01), §2 runs at `69d4963` | **Partly met.** The commit is named and the journey passes on the candidate base `69d4963` (preliminary). The re-run on the final D2 candidate (OPEN-1) and the Sprint 1 tag (OPEN-2) are pending. |
| AC-A2 Every UAT/Lab finding has a resolved or remaining status, a fix release, and a re-test outcome | §4, 26 entries including the Lab 7 gates and the OD-13 deviation | Met. Open items are marked Remaining with an owner issue. |
| AC-A3 The baseline change log lists each revision with its rationale and approving PR | §5, BC-01 to BC-07 | **Met** (2026-11-29). BC-01 and BC-02 are approved by Part D #116, and BC-03 to BC-07 by their own PRs. |

### 6.1 Open items blocking a final verdict

The two "partly met" AC above, and every Remaining register entry that still blocks approval of #100, are listed here. None of them can be closed inside this PR: each depends on work that is not integrated yet. This PR records them; #100 stays open until they are closed.

| ID | Finding | Evidence | Required action | Owner / issue | Blocks |
| --- | --- | --- | --- | --- | --- |
| OPEN-1 | The continuity journey has run only on the candidate base `69d4963`, not on the final D2 candidate | §2 (preliminary, 20/20 journey, 3/3 readback at `69d4963`); §2 pending row | Re-run §7 steps 1–5 on the final candidate commit, check `/api/version` against it, and fill the §2 pending row | DEV4952, [#105](https://github.com/gearstack-studio/kitloop/issues/105) | AC-A1 |
| OPEN-2 | Git tags missing (REL-01) | `sprint-2` → `7028470` pushed 2026-11-29 (§1) | **Partly done.** Agree on and push `sprint-1` (and `sprint-1-accepted`) and the D2 candidate tag | Team, [#105](https://github.com/gearstack-studio/kitloop/issues/105) | AC-A1 |
| ~~OPEN-3~~ | **Closed 2026-11-29.** BC-01 and BC-02 are approved | Part D [#116](https://github.com/gearstack-studio/kitloop/pull/116), approved by DEV4952 and merged `bceceb5`; cited in §5 | — | [#104](https://github.com/gearstack-studio/kitloop/issues/104) | — |
| ~~OPEN-4~~ | **Closed 2026-11-29.** `KITLOOP_BORROWING_QUOTA = enabled` in `lab5-production` (LAB7-O5) | GitHub API read on 2026-11-29; SDS as-built table in #116 | — | [#105](https://github.com/gearstack-studio/kitloop/issues/105) | — |
| ~~OPEN-5~~ | **Closed 2026-11-29.** CR-01 documentation updated (CR-01-DOC) | Dated addenda in #116, merged `bceceb5` | — | [#104](https://github.com/gearstack-studio/kitloop/issues/104) | — |

Status as of 2026-11-29 21:05 ICT: RG-01, RG-03, RG-04 and RG-05 are PASS (§4 LAB7 rows), and BC-03 and BC-06 are active in production (§5). OPEN-3, OPEN-4 and OPEN-5 are closed. **OPEN-1 and OPEN-2 remain**, so #100 stays open until the D2 candidate re-run and the Sprint 1 tags are done. No release gate is failing.

## 7. Reproduce

Run every block from the repository root, in Git Bash or another POSIX shell, with Node.js 24 and Docker. The values below are local-only and synthetic, and each subshell `( cd … )` returns to the root.

```bash
# 0. Local-only values for this run (synthetic; never reuse elsewhere)
export KL_PG_PASSWORD="$(openssl rand -hex 16)"
export DEMO_BORROWER_PASSWORD="$(openssl rand -hex 12)" DEMO_CUSTODIAN_PASSWORD="$(openssl rand -hex 12)"
export SESSION_CSRF_SECRET="$(openssl rand -hex 32)" APP_ORIGIN="http://localhost:5173"

# 1. Disposable PostgreSQL 16 with two databases: one for the test suites, one for the API journey
docker run -d --name kl-pg -e POSTGRES_USER=kl -e POSTGRES_PASSWORD="$KL_PG_PASSWORD" \
  -e POSTGRES_DB=kitloop_test -p 55432:5432 postgres:16
until docker exec kl-pg pg_isready -U kl >/dev/null 2>&1; do sleep 1; done
docker exec kl-pg createdb -U kl kitloop_journey
TEST_DB="postgresql://kl:$KL_PG_PASSWORD@localhost:55432/kitloop_test?schema=public"
JOURNEY_DB="postgresql://kl:$KL_PG_PASSWORD@localhost:55432/kitloop_journey?schema=public"

# 2. Server: server/.env.test is read by vitest.config.ts
printf 'DATABASE_URL="%s"\nAPP_ORIGIN="%s"\nSESSION_CSRF_SECRET="%s"\nSESSION_TTL_HOURS="12"\n' \
  "$TEST_DB" "$APP_ORIGIN" "$SESSION_CSRF_SECRET" > server/.env.test
( cd server && npm ci && npx prisma generate && DATABASE_URL="$TEST_DB" npx prisma migrate deploy && npm run build && npm test )

# 3. Client and browser E2E
( cd client && npm ci && npm test && npm run lint && npm run build )
( cd e2e && npm ci && npx playwright install ffmpeg && E2E_BROWSER_CHANNEL=msedge npx playwright test )

# 4. Sprint 1 API journey on the separate journey database
( cd server && DATABASE_URL="$JOURNEY_DB" npx prisma migrate deploy && DATABASE_URL="$JOURNEY_DB" npm run db:seed )
( cd server && DATABASE_URL="$JOURNEY_DB" PORT=3200 REQUEST_LIFECYCLE_WRITES=enabled exec node dist/index.js ) & API_PID=$!
until curl -fs http://localhost:3200/api/version >/dev/null; do sleep 1; done
API_BASE=http://localhost:3200 node artifacts/deliverable-2/part-a/sprint1-continuity-journey.mjs journey

# 5. Restart the API process, then read the persisted records back
kill "$API_PID"; wait "$API_PID" || true
( cd server && DATABASE_URL="$JOURNEY_DB" PORT=3200 REQUEST_LIFECYCLE_WRITES=enabled exec node dist/index.js ) & API_PID=$!
until curl -fs http://localhost:3200/api/version >/dev/null; do sleep 1; done
API_BASE=http://localhost:3200 node artifacts/deliverable-2/part-a/sprint1-continuity-journey.mjs readback
kill "$API_PID"; wait "$API_PID" || true

# 6. Clean up
docker rm -f kl-pg && rm -f server/.env.test artifacts/deliverable-2/part-a/state.json
```

The journey script reads `DEMO_BORROWER_PASSWORD` and `DEMO_CUSTODIAN_PASSWORD` from step 0, which are the same values `npm run db:seed` used. It refuses any `API_BASE` that is not a plain-HTTP loopback address (`localhost`, `127.0.0.1` or `[::1]`, optional port, no path) before it sends a request, and it refuses an unknown phase. Both refusals exit with code 2.
