# Final Delivery Part D: release, QA and Definition of Done (working draft, #128)

**Status: DRAFT, 2026-12-04.** This is the working record for issue #128. It holds what can be prepared **before** the final commit exists: the release procedure, the Sprint 3 defect register, technical debt, the Sprint 3 UAT cases and the access matrix to run. Every result field stays **PENDING-FINAL** until it is filled from the final release run (the AC-C3 rule from #127). Nothing here is a final result.

Owner: DEV4952. Reviewer: yiiipunn. Earlier record: the D2 change and defect register, [part-a-sprint1-continuity.md §4](../deliverable-2/part-a-sprint1-continuity.md) (26 entries). This file continues that record and does not repeat it.

## 1. Entry criteria (all must hold before the release PR)

| Item | State on 2026-12-04 |
| --- | --- |
| FR-13 overdue (#124, PR #130) | merged into `sprint-3-staging` (`93c0964`) |
| FR-15 edit and retire (#125, PR #132) | merged (`788ccc5`) |
| FR-16 search and filter (#126, PR #133) | merged (`1fe039d`) |
| FR-17 inventory summary (#126, PR #137) | merged (`b1c5ded`) |
| #131 bootstrap transaction wait (PR #136) | merged (`03e02a3`) |
| Final Parts A/B/C/E preparation (PRs #134, #135) | merged (`3327eee`, `9e5cf09`) |
| Release PR `sprint-3-staging` `9e5cf09` → `main` | #139, waiting for review and both deploy authorizations on #128 |
| This draft and the README/setup update (this PR) | open |
| Required CI green on the `sprint-3-staging` head | Green on `9e5cf09` (#139 checks). Re-checked on R |

## 2. Release procedure (AC-D1, AC-D4)

1. Open a release PR `sprint-3-staging` → `main` with the full Sprint 1–3 scope. Merge only after review and with required CI green. Record the merge commit as **R** (PENDING-FINAL).
2. Tag **R** as `v1.0.0-final` (immutable, annotated) and push the tag.
3. Deploy **R**. The repository variable `LAB5_DEPLOY_ENABLED` is `false`, so a push to `main` runs CI only and **does not deploy**. The last three `deploy.yml` runs (`69d4963`, `7028470`, `e7c8401`) were CI only, and D2 was deployed manually with the same SHA. Both students choose one path and record it on #128 before #139 merges:
   - **(a) Workflow (planned):** with both authorizations on #128 (OD-13), set `LAB5_DEPLOY_ENABLED=true` before merging #139. The push to `main` then runs `deploy.yml` (Workload Identity Federation), which waits for DEV4952's approval of the `lab5-production` environment. Set the variable back to `false` afterwards, as after the Lab 5 release.
   - **(b) Manual, as in D2:** DEV4952 runs `infra/gcp/release.sh migrate R`, then `release.sh deploy R`, in Cloud Shell, and records each command's output.

   Either path's migration step applies `20261204090000_asset_retired_close_reason`, which is additive. Before deploying, read its rollback note: PostgreSQL cannot drop an enum value, so only the application can be rolled back.
4. Record the evidence, which must all name the same commit:

   | Evidence | Value |
   | --- | --- |
   | Release commit R | PENDING-FINAL |
   | Tag `v1.0.0-final` → | PENDING-FINAL |
   | Deploy workflow run ID | PENDING-FINAL |
   | Cloud Run revision | PENDING-FINAL |
   | `GET /api/version` on the public URL | PENDING-FINAL |
   | `REQUEST_LIFECYCLE_WRITES` / `BORROWING_QUOTA` on the revision | PENDING-FINAL (expected `enabled` / `enabled`) |

5. Post-deployment checks on synthetic data only (NFR-08), each with a timestamp and a screenshot or response:
   - `/api/health` and `/api/ready`;
   - smoke path: sign-in → catalog search/filter → request → checkout with a due date → overdue display (see §5, UAT-S3-01) → return → retire of a synthetic asset → inventory summary counts.
6. Persistence (NFR-05): read the same synthetic records after a revision restart and after a redeploy. Record before and after responses.

## 3. Final test run on R (AC-D2)

All counts come from logs on **R**. No required test may be disabled. Every skip and flake is disclosed here.

| Suite | Command | Result on R |
| --- | --- | --- |
| Server (Vitest, PostgreSQL) | `server/: npm test` | PENDING-FINAL |
| Server build | `server/: npm run build` | PENDING-FINAL |
| Client (Vitest, jsdom) | `client/: npm test` | PENDING-FINAL |
| Client lint and build | `client/: npm run lint`, `npm run build` | PENDING-FINAL |
| E2E typecheck | `e2e/: npx tsc --noEmit -p .` | PENDING-FINAL |
| Playwright default (specs 00–15) | `e2e/: npm run test:e2e` | PENDING-FINAL |
| Playwright quota (spec 09) | `e2e/: npm run test:e2e:quota` | PENDING-FINAL |
| Required CI on the release PR | Build, test and Docker smoke; Spec 09 | PENDING-FINAL |

Known in advance and to be disclosed if seen: the spec 08 "20 s observation" frame-rate check can miss its threshold under load (99 against > 100 frames on #132 and #133). It passes when run alone with the threshold unchanged. It is classified KNOWN_FLAKE (see DEF-S3-05). The two spec 08 recording tests are skipped by design unless `UAT_EVIDENCE_EXPORT` is set.

## 4. Sprint 3 defect register (continues D2 §4)

Source: **REV** = teammate PR review; **DEV** = found by the developer while testing. Sprint 3 had no external UAT yet.

| ID | Source | Finding | Affected | Severity | Decision | Status | Fix | Re-test |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DEF-S3-01 [#131](https://github.com/gearstack-studio/kitloop/issues/131) | DEV (#130 verification), confirmed REV | A concurrent bootstrap on a slow connection failed with P2028, because Prisma's default 2 s `maxWait` expired | Production bootstrap; NFR-09 test evidence | Low (rerun is safe; bootstrap is idempotent) | Fix: `maxWait` 10 s, the same as Prisma's default `pool_timeout`, which also ends a pool wait (P2024). The reviewer measured this on #136 | Resolved | merged `03e02a3`. PR #136: RED `346af26`, GREEN `1c8d168` (15 s), review fix `972562d` (10 s) | Local on `972562d`: bootstrap 7/7; server 266/266. Final: PENDING-FINAL |
| DEF-S3-02 | REV (PR #132 F-01, MAJOR) | The FR-15 migration rollback note said an older release keeps working after the first retire. In fact it fails to read `ASSET_RETIRED` requests (500) | NFR-08 rollback procedure; FR-15 | Major (documentation of a release procedure) | Fix: correct the note and add a pre-rollback check query | Resolved | `a50a111` (#132, merged `788ccc5`) | Reviewer verified on a disposable database |
| DEF-S3-03 | REV (PR #132 F-04) | Retire then checkout under contention returned `CHECKOUT_CONFLICT` instead of the contracted `ASSET_UNAVAILABLE`; no wrong state | FR-15, BR-13 error contract | Minor | Fix: re-read the asset after P2034 | Resolved | RED `9967823`, GREEN `a50a111` | PASS in `server/tests/asset-maintenance.test.ts` |
| DEF-S3-04 | REV (PR #132 F-05) | "My inventory" Edit/Retire buttons were 155–300 px tall at 375/320 px widths | FR-15 UI, usability | Minor | Fix: size action groups to their content on narrow screens | Resolved | `a50a111` | Reviewer re-check on #132 |
| DEF-S3-05 | DEV (#132, #133 regression runs) | Spec 08 "20 s observation" measured 99 frames against > 100 under full-suite load | Landing animation test only (UAT-E05); no product behaviour | Test flake | KNOWN_FLAKE, disclosed. Threshold unchanged | Open (disclosed) | — | Passes alone (12 passed on #133). Final: PENDING-FINAL |
| DEF-S3-06 | DEV (#133, #137) | On Windows, Vitest run from a lower-case `c:\` working directory loads twice and fails every file | Local test environment only | Environment | Document; run from `C:\` | Resolved (doc) | README "Windows note" (this PR) | Client 145/145 and server suites run normally from `C:\` |
| DEF-S3-07 | REV (PR #130 review 1) | TS-13-05 (e2e spec 12) was first committed in GREEN and had no RED run from the branch | Process (TDD evidence for FR-13) | Process | Disclose; reviewer ran it on the RED commit and it failed for the right reason | Accepted, disclosed | Contract r1.2 §6.1 | Reviewer run on `dffa42b`: failed (badge missing) |
| DEF-S3-08 | REV (PR #133 suggestions 1–2) | Filtering flashed "Loading equipment…" between debounced reads; the `q=_` assertion could pass with an empty result | FR-16 UI; test strength | Minor | Fix | Resolved | RED `147f908`, GREEN `44c21be` (#133, merged `1fe039d`) | PASS: client 149, Playwright 115 passed (#133 logs 60–67) |
| DEF-S3-09 | REV (PR #137 F-02) | No test pinned that the summary counts stay on screen during a refresh. The panel was also not marked busy (`aria-busy`) while the refresh ran | FR-17 UI; test strength | Minor | Fix | Resolved | RED `7282900`, GREEN `09cbecd` (#137, merged `b1c5ded`) | PASS: client 154; the reviewer's mutant M1 now fails the test |
| DEF-S3-10 | REV (PR #137 F-01) | Contract §6.4 (the FR-17 status and the decisions §4 left open) was missing, although the PR had promised it | Process (traceability for the RTM) | Minor | Fix | Resolved | Contract r1.6 §6.4 in `09cbecd` | Reviewer check on #137 |

Carried over from D2 and still open (to be closed or re-dispositioned in the final run): UAT-E01 Team 7 re-test, UAT-E02 policy value (OQ-01), LAB5-C04/C05 and LAB5-E5 console captures, REL-01 tags, and ENV-01, which this PR resolves in the README.

## 5. Sprint 3 UAT cases (AC-D3)

To be run by an independent tester on the final deployed release, with synthetic accounts only. The tester, version and actual results are PENDING-FINAL.

| ID | Requirement | Steps | Expected |
| --- | --- | --- | --- |
| UAT-S3-01 | FR-13, BR-12 | Custodian checks out a synthetic asset with the earliest due date. Wait until the due date passes; alternatively use the overdue fixture shown in Playwright spec 12 on R. Borrower and custodian open their loans | The loan is flagged overdue for both roles. A returned loan is never flagged |
| UAT-S3-02 | FR-15 edit | Custodian edits name, category and description of an assigned asset, then tries an empty name | Saved values appear in My inventory and the catalog. The empty name is rejected with a field message and nothing changes |
| UAT-S3-03 | FR-15 retire, BR-13 | Retire an asset with an active loan; return it; retire it again. Borrower looks for it and tries to request it | First retire refused (on loan); second succeeds. The asset leaves the catalog; a request for it is refused; its pending requests show DECLINED, Equipment retired |
| UAT-S3-04 | FR-16 | Borrower searches by part of an Asset ID and by a name in other letter case, then filters by category and availability, then reloads, then presses Clear filters | Only matching assets are shown; the reload keeps the criteria; Clear restores the full catalog; retired assets never appear |
| UAT-S3-05 | FR-17 | Custodian notes the summary; checks out one asset; returns it; creates one asset; retires it | Counts change by exactly one in the right buckets each time, and always equal My inventory |
| UAT-S3-06 | BR-05, NFR-01 | A second custodian and a borrower open the same pages | The second custodian never sees or counts the first custodian's assets; a borrower sees no inventory panels |
| UAT-S3-R | Regression | Re-run the Lab 6 journeys UAT-F01–F06 and UAT-E01–E05 that Sprint 3 touched (catalog, request, checkout, return) | As in the D2 record |

## 6. Access matrix to run on the final deploy (NFR-01)

Expected: anonymous **401**; wrong role **403**; another user's or out-of-scope record **404** (no disclosure). Results: PENDING-FINAL.

| Endpoint (Sprint 3) | Anonymous | Borrower | Other custodian |
| --- | --- | --- | --- |
| `PATCH /api/assets/:assetId` | 401 | 403 | 404 |
| `POST /api/assets/:assetId/retire` | 401 | 403 | 404 |
| `GET /api/inventory/assets` | 401 | 403 | 200, own assets only |
| `GET /api/inventory/summary` | 401 | 403 | 200, own assets only |
| `GET /api/assets?q=&category=&available=` | 401 | 200 | 200 |

The Sprint 1–2 endpoints are re-run with the existing `e2e/tests/03-access-control.spec.ts` on R.

## 7. Technical debt and known limitations

These are limitations of delivered features, not unfinished features.

| Item | Impact | Next action |
| --- | --- | --- |
| `ASSET_RETIRED` enum value cannot be dropped (PostgreSQL) | After the first retirement, only builds that know the value can be rollback targets | Follow the migration's rollback note; keep the check query in the runbook |
| FR-16 `available` is filtered in application memory after the SQL filters | Fine at the department's inventory size; a large catalog would need an SQL-side derived state | Revisit with a trigram index if the inventory grows (contract §3) |
| The default Playwright suite (specs 00–15) runs locally, not in PR CI; only spec 09 has a CI workflow (`e2e-quota.yml`) | CI evidence for the browser journeys is the local logs | Add a Playwright job for the default suite |
| `LOAN_MAX_DAYS` unset (OQ-01) | No maximum loan length is enforced in production | Department owner decides the loan period |
| Spec 08 frame-rate check is load-sensitive (DEF-S3-05) | Occasional false failure in the full suite | Measure frames over wall-clock time, or run spec 08 alone in CI |

## 8. Product Definition of Done review (AC-D5)

To be filled from the evidence above after the final run: each DoD item → evidence link → PASS / FAIL / PARTIAL with reason. PENDING-FINAL.
