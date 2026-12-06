# Final Delivery readiness audit (DRAFT)

> **DRAFT, issue #129. Audit as of 2026-12-06 15:45 ICT**, after the final release R = `4531801` (#139) merged and while its deploy (`deploy.yml` run 47614690692) waited for the `lab5-production` approval. It checks every acceptance criterion of the three Final Delivery issues (#127 Part C, #128 Part D, #129 Parts A, B and E) against evidence that exists now. Every item is classified as **Done**, **Actionable now** (with an owner), **Blocked by deploy** (needs `/api/version` = R) or **Blocked by people** (needs a decision, the other team, a recording or a submission). Nothing here is a result. It points to where results are, or will be.

## 1. Summary

| Part (points) | Criteria | Done | Actionable now | Blocked by deploy | Blocked by people |
| --- | --- | --- | --- | --- | --- |
| A (35) | completion table and captioned demos | completion table, refreshed to R (#140) | — | the demos A-00 to A-10, and the Final-verified column | production-write authorization for the demo data (#128) |
| B (15) | release history, two chains, contributions, AI use | history to the merge of R; counts on R (#140) | — | the tag row | the chain choice, responsibilities, % share, AI-use confirmation (both students) |
| C (20) | AC-C1 to AC-C3 | documents refreshed to R; local results on R (#141) | DEV4952's review of #141 | deployed-only RTM rows (NFR-08; NFR-05 on production) | teammate approval (AC-C1) |
| D (20) | AC-D1 to AC-D5 | release PR merged; README and setup summary (#138); defect register draft | the Part D regression record on R (DEV4952); independent cross-check L-R: server 274/274, client 154/154, Playwright 119 passed and 2 skipped, spec 09 7/7, restart readbacks PASS, PR #141 | tag, CI-run/revision/version match, smoke, persistence, deployed access matrix | independent UAT (tester, re-test) |
| E (10) | AC-F3 video | storyboard, script, checklist (#140) | — | recording on the deployed R | both students on camera; upload Unlisted |
| PDF | AC-F1, AC-F2, AC-F4 | structure, navigation, appendices list | — | cover version fields | assembly, DEV4952's PDF review, LEB2 submission by 13 Dec 23:59 |

## 2. Part C (#127)

| Criterion | Status | Evidence now | What remains | Class |
| --- | --- | --- | --- | --- |
| AC-C1: SRS, inventory, SDS and contracts match the final deployed behaviour and are approved by the teammate | Refreshed to R | `docs/srs.md` §10/§11 "Final release refresh"; `docs/feature-inventory.md` "Final delivery status" with note R; `docs/sds-system-level.md` addendum at R (FR-17 endpoint and access, #131 wait); `sprint-3-contracts.md` r1.6 §6.4 (FR-17) | DEV4952 approval of the #127 refresh PR. "Deployed" matches only after the R deploy | Actionable now (DEV4952); then Blocked by deploy for the deployed wording |
| AC-C2: every FR, BR and important NFR has a row with an actual test or measurement, a result and the final commit, or is marked uncovered | Rows complete for R | RTM final matrix F.1–F.3: 17 FR, 14 BR, 9 NFR, each with the actual test on R, Final commit `4531801` | Deployed rows filled from #128 | Blocked by deploy (NFR-08 and the deployed half of NFR-05) |
| AC-C3: nothing is PASS without an executed test on the final version | Met by rule | Every PASS cites L-R, a run on R itself (L-R: server 274/274, client 154/154, Playwright 119 passed and 2 skipped, spec 09 7/7, restart readbacks PASS, PR #141); rows that need production say PENDING-FINAL; partial rows say INCOMPLETE | Re-check after the Part D run (#128 §3). Every result cites a log in #141 | Done for now |

## 3. Part D (#128, owner DEV4952)

| Criterion | Status | Evidence now | What remains | Class |
| --- | --- | --- | --- | --- |
| AC-D1: the tag on `main`, the CI run and the deployed revision identify the same commit | In progress | R = `4531801` on `main`; `deploy.yml` run 47614690692 on R: build and test passed | DEV4952 approves `lab5-production`; the run deploys R; record the revision and `/api/version` = R; tag `v1.0.0-final` on R; set `LAB5_DEPLOY_ENABLED` back to `false` | Blocked by deploy (approval: DEV4952) |
| AC-D2: the final build and test output shows real counts, with failures, skips and open defects disclosed | Independent run done | L-R: server 274/274; client 154/154 with files run one at a time (TS-14-11 timed out in three parallel runs); Playwright default 119 passed, 2 skipped (after two runs that stopped with `ECONNRESET` before any test); spec 09 7/7; builds, lint and typecheck exit 0 (`artifacts/final/independent-regression-R/`, PR #141) | DEV4952's Part D run on R (§3) is the release record. Disclose the TS-14-11 timeout and the e2e probe resets (see the #127 RTM F.4) | Actionable now (DEV4952) |
| AC-D3: independent UAT and re-tests recorded with tester and release ID | Not started | Lab 6 UAT history (Team 7, `artifacts/sprint-1/uat/`) | Sprint 3 UAT cases, an independent tester, a run on the deployed R | Blocked by deploy and by people |
| AC-D4: deployed smoke path and persistence pass on the final version | Not started | Lab 5 and D2 history only | Smoke (sign-in → catalog → request → checkout → overdue → return → retire) and restart/redeploy readback on R, with synthetic data authorized on #128 | Blocked by deploy |
| AC-D5: DoD review, defect and debt register, setup summary complete | Partly done | `docs/final/part-d-release-qa.md` (#138): defect register DEF-S3-01–10, README and setup summary | DoD review against final evidence; final defect statuses; debt list | Actionable now (DEV4952) for the drafts; final after the deploy |

## 4. Parts A, B, E and the PDF (#129, owner yiiipunn)

| Criterion | Status | Evidence now | What remains | Class |
| --- | --- | --- | --- | --- |
| AC-F1: the PDF contains Parts A–E, the appendices and the navigation, and all evidence names the final version | Structure ready | `docs/final/README.md` (cover, navigation, appendices), refreshed to R in #140 | Demos, Part D excerpts, UAT, page numbers, PDF render, DEV4952's PDF review | Blocked by deploy, then people |
| AC-F2: both Issue/PR chains come from different sprints and show a substantive teammate review | Proposed | `part-b-release-history.md` B.2: Sprint 2 #84/#107/#108/#117 and Sprint 3 #103/#111/#118/#122 (each has CHANGES_REQUESTED with findings and a follow-up commit) | Both students confirm the choice (or the Sprint 1 alternative) | Blocked by people |
| AC-F3: the video is at most 4 minutes, shows both students and the running product, and the link is viewable | Planned | `part-e-demo-storyboard.md`, `part-a-demo-checklist.md` §3 (script) | Recording on the deployed R; upload Unlisted; signed-out link check | Blocked by deploy and by people |
| AC-F4: submitted on LEB2 before 13 Dec 2026 23:59, and no later commit replaces the submitted tag | Not yet | — | Tag on R (#128); submit; record the confirmation; never move the tag. Docs merged after R: decision (i)/(ii) open on #128 | Blocked by deploy and by people |

## 5. Decisions open for both students

1. **Docs after R** (#128 comment 7454195127). Either (i) tag R and cite the later docs commit in the PDF, or (ii) a docs-only release after R.
2. **Part B:** the chain choice, responsibilities, the % share, the AI-use confirmation, and the 10 "unknown"-author commits (`part-b-contributions.md`).
3. **Demo data on production:** the synthetic accounts and asset IDs, and how to create an honest overdue loan (`part-a-demo-checklist.md` A-08), authorized on #128.
4. **Independent UAT:** the tester and the schedule (#128 AC-D3).
