# KitLoop Final Delivery: PDF structure (DRAFT)

> **DRAFT, issue #129.** Prepared 2026-12-04 on branch `docs/129-final-delivery-prep` (from `sprint-3-staging` `93c0964`; refreshed after merging `1fe039d`, which adds FR-15 #132 and FR-16 #133). Refreshed again on 2026-12-06 after the final release PR #139 merged (R = `4531801`), before R was deployed. Nothing in this folder is final evidence. Every value marked **TBD** must be filled by the students from the final release. Historical results (Sprint 1–2, Labs 5–7, D2) are labelled as such and must not be presented as final verification.

## 1. Cover fields

| Field | Value | Source / status |
| --- | --- | --- |
| Course / deliverable | CPE 334 Software Engineering, Project Final Delivery | Issue #129 |
| Students | Phurithip Paisanworajit, 67070503437 (GitHub `yiiipunn`); Sorawit Chaithong, 67070503442 (GitHub `DEV4952`) | Copied from the D2 report cover (`docs/deliverable-2/D2-report.html`). Students to re-confirm. |
| Project theme | KitLoop: equipment lending for a shared lab inventory, with Borrower and Custodian roles (Theme 2) | D2 report cover |
| Repository | https://github.com/gearstack-studio/kitloop | |
| Submitted tag / commit | Commit R = `45318014f990ac3f82e51db416c13c88e0a0b7af` (merge of #139 into `main`, 2026-12-06). Tag `v1.0.0-final`: **TBD** (created on R after the deploy) | Issue #128 (final release) |
| CI on the submitted commit | `deploy.yml` run 47614690692 on R: build and test passed; release job **TBD** (waiting for approval on 2026-12-06 15:12 ICT). PR CI on the same tree (`49bd0b9`): runs 47543810989 and 47543810992, success | #128; #139 |
| Deployed URL | https://kitloop-610347790049.asia-southeast1.run.app | D2 report; #105 |
| Deployed version | **TBD** (`GET /api/version` on the final release; Cloud Run revision) | #128. Pre-final observation only: on 2026-12-06 15:12 ICT `/api/version` still returned `e7c84019cfed…` (`d2-candidate`), so production did **not** yet contain FR-13, FR-15, FR-16 or FR-17. |
| Demo video | **TBD** (title, YouTube Unlisted link, timestamps) | Part E, [part-e-demo-storyboard.md](part-e-demo-storyboard.md) |
| Submission date / LEB2 | **TBD** (must be before 13 Dec 2026 23:59 ICT) | [submission-checklist.md](submission-checklist.md) |

## 2. Navigation table (Parts A–E)

Page numbers are filled after PDF rendering (`{{P_x}}` placeholders, as in the D2 report).

| Part | Points | Page | Sections | Main IDs / evidence | Source draft |
| --- | --- | --- | --- | --- | --- |
| A. Final working product | 35 | {{P_A}} | A.1 Feature/FR completion table; A.2 captioned demos on the final deployed version (feature/AC ID, role, start state, steps, expected vs actual, version); A.3 persisted-data retrieval; A.4 business-rule rejections (retire with active loan, BR-14 quota); A.5 backend/API forbidden-role and ownership denial | FR-01–FR-17, FEAT-01–FEAT-07, BR-13, BR-14, NFR-01; final demo IDs **TBD** | [part-a-completion-table.md](part-a-completion-table.md) |
| B. Process and team evidence | 15 | {{P_B}} | B.1 Release/history table Sprints 1–3; B.2 Two Issue→branch→PR→review→staging→release chains (different sprints); B.3 Contribution table; B.4 AI-use declaration | Tags `sprint-1`, `sprint-1-accepted`, `sprint-2`, `d2-candidate`, final tag **TBD**; chains #84/#108 and #103/#118 (proposed) | [part-b-release-history.md](part-b-release-history.md), [part-b-contributions.md](part-b-contributions.md) |
| C. Requirements and traceability | 20 | {{P_C}} | Final SRS, feature inventory, SDS, contracts, requirement-to-verification matrix, coverage gaps | Issue #127 | #127 outputs: `docs/srs.md` §10–§11, `docs/feature-inventory.md` "Final delivery status", `docs/sds-system-level.md` "Final design addendum", `docs/traceability-matrix.md` "Final delivery verification matrix" and its F.4 coverage gaps |
| D. QA, deploy, UAT, DoD | 20 | {{P_D}} | Final release on `main`, GCP deploy, regression, independent UAT re-test, defects, two test excerpts | Issue #128 | [part-d-release-qa.md](part-d-release-qa.md) (DEV4952, #138). Test excerpts **TBD** from #128 |
| E. Demo video | 10 | {{P_E}} | Video title, link, release, timestamps; participation statement | AC-F3 | [part-e-demo-storyboard.md](part-e-demo-storyboard.md) |
| Appendices | — | {{P_APP}} | See §3 | — | — |

Supporting drafts in this folder: [evidence-index.md](evidence-index.md) (existing historical evidence), [submission-checklist.md](submission-checklist.md) (AC-F1–AC-F4) and [part-a-demo-checklist.md](part-a-demo-checklist.md) (Part A screenshot checklist and Part E video script).

## 3. Appendices (inside the same PDF)

| App. | Document | Repository path | Final revision |
| --- | --- | --- | --- |
| App. 1 | Software Requirements Specification | `docs/srs.md` | **TBD** (final commit from #127) |
| App. 2 | Feature inventory | `docs/feature-inventory.md` | **TBD** |
| App. 3 | System-level SDS | `docs/sds-system-level.md` | **TBD** |
| App. 4 | Feature contracts: Sprint 1 FEAT-01–FEAT-04; Sprint 2 FEAT-04 return, FEAT-05 returned loans; Sprint 3 FEAT-07 asset create and Sprint 3 contracts (FR-13, FR-15–FR-17) | `docs/sprints/sprint-1/`, `docs/sprints/sprint-2/`, `docs/sprints/sprint-3/` | **TBD** |
| App. 5 | Requirements traceability matrix (RTM) | `docs/traceability-matrix.md` | **TBD** |
| App. 6 | CR-01 (Lab 7) change request: impact analysis, acceptance criteria, STS | `docs/labs/lab-07/` | Historical (Lab 7, frozen) |
| App. 7 | Sprint plan | `docs/sprints/plan.md` | Historical plan; actual allocation in Part C |
| App. 8 | Evidence index (log/screenshot provenance) | `docs/final/evidence-index.md` | **TBD** after final evidence is captured |

## 4. Rules for assembly

1. Every caption names the final version (tag + short SHA). Evidence from earlier versions is captioned "historical: `<version>`, `<date>`".
2. No screenshot, log or result is included unless it exists as a file or a GitHub record. Unknown = TBD.
3. The PDF is self-contained: appendices are rendered inside it, not linked only.
4. After submission, the final tag is never moved (AC-F4).
