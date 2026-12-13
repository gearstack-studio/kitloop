# Evidence index (DRAFT)

> **DRAFT, issue #129. Every item below is HISTORICAL.** It was produced for an earlier sprint, lab or D2 on an earlier commit. None of it is final-release evidence and none of it may be captioned as verification of the final version. In the final PDF, cite these only as history (for example in Part B) with their original version and date. Final-release records are listed separately in §3 as they come to exist (updated 2026-12-13: CI and deploy records recorded; Part A production demos, test excerpts and independent UAT still **TBD**, #128).
>
> Index built on 2026-12-04 from the files in `docs/` and `artifacts/` at `sprint-3-staging` `93c0964` (≈450 files); the two Sprint 3 folders added by #132 and #133 were indexed at `1fe039d`, and the two added by #136 and #137 at the final release R = `4531801` (2026-12-06). Commit and date columns come from the README/evidence files themselves; "see file" means the folder states its own provenance.

## 1. `artifacts/`

| Path | Content | What it proves (historically) | Sprint / checkpoint | Version tested | Date |
| --- | --- | --- | --- | --- | --- |
| `artifacts/sprint-1/authentication/` (`evidence.md`, `logs/`, `screenshots/01–07`) | Login, invalid credentials, refresh, logout, protected-route redirect, custodian dashboard; server tests/build logs | FEAT-01 (FR-01–FR-03) worked locally | Sprint 1 | `373e173` (pre-merge branch) | 2026-11-02 |
| `artifacts/sprint-1/equipment-catalog/` (`evidence.md`, `logs/`, `screenshots/01–09`, `manual-integration-test.md`) | RED/GREEN server tests, catalog states (live and mocked-API screenshots, labelled as such) | FEAT-02 (FR-04, FR-05) | Sprint 1 | branch `feature/equipment-catalog` (uncommitted at capture) | 2026-11-03 |
| `artifacts/sprint-1/borrow-requests/evidence.md` | Test results; states no strict TDD | FEAT-03 (FR-06, FR-07) | Sprint 1 | base `6524ef8` | 2026-11-03 |
| `artifacts/sprint-1/custodian-checkout/evidence.md` | 55 server tests; rollback/clock checks | FEAT-04 checkout (FR-08–FR-10) | Sprint 1 | base `1e6717b` | 2026-11-03 |
| `artifacts/sprint-1/integration/` (test, e2e, defect, screenshot reports) | Headless Edge E2E 33 PASS with API restart | Sprint 1 integrated journey | Sprint 1 | `52b187c` | 2026-11-03/04 |
| `artifacts/sprint-1/integration-verification/` (JSON, logs) | Backend regression, pre/post-flight, tested-source hashes | Sprint 1 backend integration | Sprint 1 | base `d94831f` | 2026-11-04 |
| `artifacts/sprint-1/uat/` (`uat-e01…e05-*`, `uat-f03/f05-*`, PNG, TXT, MD) | Lab 6 UAT fix RED/GREEN logs, E2E screenshots, PR review responses, Team 7 retest instructions | UAT-E01–E05, UAT-F03/F05 fixes (request lifecycle, due-date limit, readable names, navigation, animation) | Lab 6 (Sprint 1 maintenance) | per file (e.g. `402eafd` for PR #72) | 2026-11-20 – 11-22 |
| `artifacts/lab-07/cr-01/` (backend/frontend RED/GREEN, `rg-01-*`, `rg-03-*`, `followup-91/`, `screenshots/`) | CR-01 BR-14 quota: RED/GREEN, regression guards (RG-01/RG-03), full-stack and mocked UI screenshots (mocked ones labelled), DB final-state logs | BR-14 quota, FR-06/FR-07 amendments, #91 follow-up | Lab 7 | `c7a88ae`, `1dca78a`, `9bc49cb` (see each README) | 2026-11-26 – 11-28 |
| `artifacts/deliverable-2/part-a/` (`sprint1-continuity-journey.mjs`, `logs/`) | Sprint 1 API journey 20/20 + restart 3/3; client/server/E2E logs (incl. a failed first E2E attempt, missing ffmpeg) | Sprint 1 continuity | D2 Part A | `69d4963` and `e7c8401` (log headers) | 2026-11-28/29 |
| `artifacts/deliverable-2/part-b/` (`feat04-return-*`, `feat05-*`) | FR-12 return r1/r2 RED/GREEN logs; FR-11 returned-loan RED/GREEN, restart readback, Playwright | FEAT-04 return, FEAT-05 readback | Sprint 2 (D2 Part B) | `f1d8bc8`…`c00479c`; `ca6a327`…`b44f168` | 2026-11-29 |
| `artifacts/deliverable-2/part-c/` (`feat07-asset-create-*`, restart script) | FR-14 RED/GREEN, review RED/GREEN, TS-14-14 restart readback | FEAT-07 create (FR-14) | Sprint 3 (D2 Part C) | `166804a`…`22abb66` | 2026-11-29 |
| `artifacts/sprint-3/feat05-overdue/` (`README.md`, `logs/10–38`) | FR-13 RED/GREEN server, client, Playwright default and quota, review run | FR-13 overdue (BR-12) on a branch | Sprint 3 | RED `dffa42b`, GREEN `e79a83f`, review follow-up | 2026-12-03 |
| `artifacts/sprint-3/feat07-edit-retire/` (`README.md`, `logs/10–57`) | FR-15 RED/GREEN server, client, Playwright default (spec 13) and quota; review-fix RED and GREEN runs; mobile measurement | FR-15 edit and retire (BR-13, BR-05) on a branch | Sprint 3 | RED `189ebba`, GREEN `49c9064`, review RED `9967823`; review GREEN commit not stated in the README (PR head after the fix `a50a111`) | 2026-12-04 |
| `artifacts/sprint-3/feat02-search/` (`README.md`, `logs/00–67`) | FR-16 RED/GREEN server, client, Playwright spec 14; full regressions after the FR-15 merge and after the review suggestions | FR-16 search and filter on a branch | Sprint 3 | RED `eecd514`, `933e3d8`, `026a755`, `147f908`; GREEN `8a5bdce`, `d8d0173`, `44c21be` | 2026-12-04 |
| `artifacts/sprint-3/feat06-summary/` (`README.md`, `logs/10–57`) | FR-17 RED/GREEN server, client, Playwright spec 15 and quota; staging-merge regression; review RED and GREEN runs | FR-17 inventory summary (BR-05) on a branch | Sprint 3 | RED `40e454b`, GREEN `6d4324f`, merge `8470a59`, review RED `7282900`, review GREEN `09cbecd` | 2026-12-04 |
| `artifacts/sprint-3/bug131-bootstrap/` (`README.md`, `logs/10–42`) | #131 RED/GREEN bootstrap test, server full and build, review runs | Bootstrap waits for a busy connection (NFR-09 test stability) on a branch | Sprint 3 | RED `346af26`, GREEN `1c8d168`, review fix `972562d` | 2026-12-04 |

## 2. `docs/`

| Path | Content | What it proves (historically) | Checkpoint | Version / date |
| --- | --- | --- | --- | --- |
| `docs/labs/lab-05/evidence/console/e5-*.png` | GCP console captures (Cloud Run revisions, Cloud SQL backups, Artifact Registry, Cloud Build, migration job, Secret Manager); README says PARTIAL (2 of 8 missing) | Lab 5 cloud resources | Lab 5 | 2026-11-16 |
| `docs/labs/lab-05/evidence/deployment/` | First release (Cloud Shell), release run 43717180011 summary/approval/log | Automated Cloud Run deployment | Lab 5 | `284f419`, `be72f87`; 2026-11-15 |
| `docs/labs/lab-05/evidence/iam/01–08` | WIF policy, roles, provider trust, WIF success | Keyless CI identity | Lab 5 | 2026-11-14 |
| `docs/labs/lab-05/evidence/merge-gate/` | Ruleset JSON, PR #50 merge state | Branch protection / merge gate | Lab 5 | 2026-11-16 |
| `docs/labs/lab-05/evidence/persistence/` | Baseline UI + JSON, after restart, after redeploy | Production persistence across restart and redeploy | Lab 5 | 2026-11-15/17 |
| `docs/labs/lab-05/evidence/public-access/rejection-probes.json` | Unauthenticated HTTPS probes | Public API rejects anonymous access | Lab 5 | 2026-11-16 |
| `docs/labs/lab-05/evidence/pr-a-*.jpg` | PR and CI screenshots | PR CI | Lab 5 | head `f489ac2`; 2026-11-13 |
| `docs/labs/lab-05/*.md` | Lab 5 episodes, collaboration log, evidence gaps | Lab 5 process | Lab 5 | see files |
| `docs/labs/lab-07/CR-01-*.md` | Impact analysis, acceptance criteria, STS | CR-01 change control | Lab 7 (frozen) | see files |
| `docs/sprints/**` | Plan; contracts FEAT-01–04 (S1), FEAT-04 return, FEAT-05 (S2), FEAT-07, Sprint 3 contracts (S3); Sprint 1 integration report | Contract-first process | Sprints 1–3 | see files |
| `docs/deliverable-2/D2-report.html`, `part-a-sprint1-continuity.md` | D2 report source and Part A record | D2 state | D2 | `e7c8401`; 2026-11-29 |
| `docs/srs.md`, `feature-inventory.md`, `sds-system-level.md`, `traceability-matrix.md` | Baseline documents (D2 revision) | Requirements baseline | D2 (final revision **TBD**, #127) | see files |

Not in the repository: the D2 production verification evidence (V1–V5, deploy-log screenshot) is referenced on #105 as kept locally by yiiipunn (`reviews/d2-production/`). It cannot be cited as a repository file unless committed (**TBD**).

## 3. Final-release evidence (to be added)

| ID | Evidence | Version | Path | Status |
| --- | --- | --- | --- | --- |
| F-CI | Final CI: `deploy.yml` run 47614690692 "Required build and test" (attempts 3, 4, 5 success); PR CI on the same tree `49bd0b9`, runs 47543810989 and 47543810992 | R `4531801` | GitHub Actions (no repository file) | Recorded |
| F-DEP | Final deploy record and `/api/version`: attempt 3 (2026-12-06 17:35 ICT, revision `kitloop-45318014f990-20261206103502`) and the same-SHA redeploy attempt 5 (2026-12-13 10:42 ICT, revision `kitloop-45318014f990-20261213034203`) | R `4531801` | [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439); run 47614690692 job logs | Recorded (workflow HTTP checks only; signed-in smoke and persistence are Part D, #128) |
| F-A-LOCAL | Part A element screenshots and API evidence from a **local** build of R (synthetic DB), plus anonymous read-only production GETs | R `4531801` (local; production anonymous only) | `artifacts/final/part-a-capture-R/` (#140) | Local only: not production demo evidence |
| TBD | Part A captioned demos (persisted retrieval, retire-with-active-loan rejection, BR-14 rejection, forbidden role, ownership denial) | TBD | TBD | TBD |
| TBD | Two test excerpts (one domain/cross-feature rule, one access restriction) | TBD | TBD | TBD |
| TBD | Independent UAT re-test | TBD | TBD | TBD |
