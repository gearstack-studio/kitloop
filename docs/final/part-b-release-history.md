# Part B: Release history and Issue → PR chains (DRAFT)

> **DRAFT, issue #129.** Collected 2026-12-04 and refreshed 2026-12-06 (after the final release PR #139 merged) with `git fetch origin --prune --tags`, `git tag -l`, `git log origin/main --first-parent`, `gh release list`, `gh pr view <n> --json …,reviews` and `gh issue view <n>`. GitHub timestamps are UTC; ICT = UTC+7. The final release row was filled up to the merge; **its deploy and tag were added on 2026-12-13 (review F-01 on #140)** from the [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439) and the run 47614690692 job logs.

## B.1 Release / history table (Sprints 1–3)

`gh release list` returns **no GitHub Releases**. Releases are identified by release PRs into `main` and by annotated git tags.

| # | Sprint / checkpoint | Release PR (author → reviewer) | Merge commit on `main` | Merged (ICT) | Tag (target) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Sprint 1 (Deliverable 1) | #23 `test/sprint-1-final-verification` → `main` (yiiipunn → DEV4952 APPROVED) | `49cb6e3` | 2026-11-04 15:45 | `sprint-1` → `49cb6e3` | Tag created retrospectively 2026-11-29 23:13 ICT, agreed on #100 |
| 2 | Lab 5 first GCP deploy | #42 `sprint-1-staging` → `main` (yiiipunn → DEV4952 CHANGES_REQUESTED, then APPROVED) | `284f419` | 2026-11-15 13:59 | — | |
| 3 | Lab 5 automated deploy safeguards | #46 (yiiipunn → DEV4952 APPROVED) | `be72f87` | 2026-11-15 20:05 | — | |
| 4 | Lab 5 documentation/evidence | #54 (yiiipunn → DEV4952 APPROVED) | `bea69d3` | 2026-11-18 23:30 | — | |
| 5 | Sprint 1 accepted (Lab 6 UAT fixes) | #77 (DEV4952 → yiiipunn APPROVED) | `e5ed70d` | 2026-11-22 21:31 | `sprint-1-accepted` → `e5ed70d` | Tag created retrospectively 2026-11-29 23:13 ICT, agreed on #100 |
| 6 | Lab 7 CR-01 maintenance (BR-14 quota) | #97 (yiiipunn → DEV4952 APPROVED) | `69d4963` | 2026-11-28 18:36 | — | Deployed; quota activated 2026-11-29 00:17 ICT (historical) |
| 7 | Sprint 2 release | #117 `sprint-2-staging` → `main` (yiiipunn → DEV4952 DISMISSED `25565f5`, APPROVED `0f8f1c0`) | `7028470` | 2026-11-29 20:22 | `sprint-2` → `7028470` | |
| 8 | D2 candidate (Sprint 1 + 2 + FR-14) | #122 `sprint-3-staging` → `main` (yiiipunn → DEV4952 APPROVED `a05dd6b`) | `e7c8401` | 2026-11-29 21:37 | `d2-candidate` → `e7c8401` | Manual same-SHA deploy 2026-11-29 23:01 ICT, both members authorized on #105. Still served on 2026-12-04 |
| 9 | **Final release (Sprints 1–3)** | #139 `sprint-3-staging` → `main` (DEV4952 → yiiipunn APPROVED `49bd0b9`; merged by DEV4952) | `4531801` | 2026-12-06 12:46 | `v1.0.0-final` → `4531801` (annotated, tag object `74f6a8c`, created by DEV4952 after the deploy) | Both members authorized deploy path (a), the workflow, on #128. `LAB5_DEPLOY_ENABLED` was set to `true` at 12:46:33, before the merge. `deploy.yml` run [47614690692](https://github.com/gearstack-studio/kitloop/actions/runs/47614690692): attempts 1 and 2 cancelled, because "prevent self-review" blocked DEV4952, the only reviewer, while the run's actor stayed DEV4952; with both members agreeing the rule was turned off for one approval and turned back on (disclosure on #128). **Attempt 3: DEV4952 approved; success 2026-12-06 17:35 ICT**, revision `kitloop-45318014f990-20261206103502`, 100% traffic, `/api/version` = R; `LAB5_DEPLOY_ENABLED` back to `false`. **Same-SHA redeploy:** attempt 4 (2026-12-12, release job skipped) and attempt 5 (2026-12-13 10:21–10:43 ICT, success, revision `kitloop-45318014f990-20261213034203`, `/api/version` = R); no comment on #128 records its reason |

Disclosures carried from D2 (#105): the #117 and #122 releases were merged before one member's written release authorization existed on #105; both are recorded there. PR #123 (D2 report source) was merged into `sprint-3-staging` with no GitHub review recorded.

Sprint 3 work released in #139 (on `sprint-3-staging` after `d2-candidate`): #123 (D2 docs), #130 FR-13 (`93c0964`, 2026-12-04 02:08 ICT), #132 FR-15 (`788ccc5`, 2026-12-04 20:39 ICT), #133 FR-16 (`1fe039d`, 2026-12-04 21:13 ICT), #136 #131 bootstrap fix (`03e02a3`, 2026-12-05 00:34 ICT), #137 FR-17 (`b1c5ded`, 2026-12-05 01:19 ICT), #134 and #135 (final-delivery drafts, `3327eee`, `9e5cf09`, 2026-12-05 01:43 ICT), #138 (Part D draft, README and setup, `49bd0b9`, 2026-12-05 23:44 ICT).

## B.2 Two Issue → branch → PR → review → staging → release chains

Proposed for AC-F2 (different sprints, substantive teammate review). Both are on `main` and in the deployed `e7c8401`. **Students to confirm the choice** (see the alternative below).

### Chain 1: Sprint 2, FEAT-04 return (FR-12)

| Step | ID | Who | Date (ICT) |
| --- | --- | --- | --- |
| Issue | #84 "[Sprint 2][FR-12] Release and verify authorized equipment return" | assignees DEV4952, yiiipunn | opened 2026-11-26 20:31; closed 2026-11-29 23:01 |
| Contract PR | #107 `docs/84-fr12-return-contract` → `sprint-2-staging` | DEV4952; reviewed by yiiipunn: CHANGES_REQUESTED `518fa89` (14:36), APPROVED `30cc636` (18:07) | merged `e05d40a` 2026-11-29 18:07 |
| Branch | `feature/84-fr12-return` (from `sprint-2-staging` `69d4963`) | DEV4952 | first commit RED `f1d8bc8` 2026-11-29 12:38 |
| TDD | r1 RED `f1d8bc8` → GREEN `e2bb22c`; r2 RED `708dc2b` → GREEN `c00479c` | DEV4952 | 2026-11-29 12:38–18:20 |
| Implementation PR | #108 → `sprint-2-staging` | DEV4952 | opened 2026-11-29 12:46 |
| Review | yiiipunn **CHANGES_REQUESTED** on `412f220` (blocking findings F-1 custodian authority not re-checked under the lock, reproduced as 200 instead of 404; F-2 no `Asset` row lock; F-3 missing `assetState`; fixed by r2 RED `708dc2b` / GREEN `c00479c`). The review states it was AI-assisted under yiiipunn's direction, then **APPROVED** on `5dddf11` | yiiipunn | 18:08; 18:57 |
| Staging | merge `552e0c6` into `sprint-2-staging` | DEV4952 | 2026-11-29 18:57 |
| Release | #117 `sprint-2-staging` → `main`, merge `7028470`, tag `sprint-2` | yiiipunn → DEV4952 APPROVED `0f8f1c0` | 2026-11-29 20:22 |
| Deployed | in `d2-candidate` `e7c8401` (via #121 → #122) | both (authorization on #105) | 2026-11-29 23:01 |

Disclosed deviation (D2, review M-5 on #107): the r1 RED/GREEN commits preceded the contract review; r2 was then done contract → RED → GREEN.

### Chain 2: Sprint 3, FEAT-07 asset creation (FR-14)

| Step | ID | Who | Date (ICT) |
| --- | --- | --- | --- |
| Issue | #103 "[Sprint 3][FR-14] Custodian creates a uniquely identified asset (FEAT-07)" | assignee DEV4952 | opened 2026-11-28 23:02; closed 2026-11-29 23:01 |
| Contract PR | #111 `docs/103-fr14-asset-create-contract` → `sprint-3-staging` | DEV4952; yiiipunn APPROVED `4c76efb` (19:00) and `bcad623` (19:23) | merged `b392452` 2026-11-29 19:40 |
| Branch | `feature/103-fr14-asset-create` (from `sprint-3-staging` `b392452`) | DEV4952 | first commit RED `166804a` 2026-11-29 19:44 |
| TDD | RED `166804a` → GREEN `95efa1e`, `9941aad`; review RED `46b6ed8` → GREEN `6ded3df`, `22abb66` | DEV4952 | 19:44–20:38 |
| Implementation PR | #118 → `sprint-3-staging` | DEV4952 | opened 2026-11-29 19:56 |
| Review | yiiipunn **CHANGES_REQUESTED** on `e381ad8` (blocking F-01 an own `__proto__` key bypassed unknown-key rejection; F-02/F-03 restart script unsafe and unable to fail; F-04 race test did not prove the winner's assignment; plus F-05–F-07), then **APPROVED** on `22abb66`. The review states it was AI-assisted under yiiipunn's direction | yiiipunn | 20:30; 20:57 |
| Staging | merge `00f5508` into `sprint-3-staging` | DEV4952 | 2026-11-29 20:57 |
| Release | #122 `sprint-3-staging` → `main`, merge `e7c8401`, tag `d2-candidate` | yiiipunn → DEV4952 APPROVED `a05dd6b` | 2026-11-29 21:37 |
| Deployed | `e7c8401` | both (authorization on #105) | 2026-11-29 23:01 |

Note for the students: in both chains DEV4952 is author and yiiipunn the reviewer. If the PDF should also show the reverse roles, the alternative below can replace either chain.

### Alternative: Sprint 1 increment (Lab 6 UAT fix), yiiipunn author, DEV4952 reviewer

| Step | ID | Who | Date (ICT) |
| --- | --- | --- | --- |
| Issue | #61 "[UAT] UAT-E01 Pending requests can never leave PENDING" | assignee yiiipunn | opened 2026-11-20 19:02; closed 2026-11-23 23:23 |
| Branch | `fix/61-uat-request-lifecycle` | yiiipunn | first commit `5738ee1` 2026-11-21 12:24 |
| PR | #72 → `sprint-1-staging` | yiiipunn | opened 2026-11-21 12:28 |
| Review | DEV4952 PR comments: review at `5738ee1` (13:19, finding "P1 rollback can break borrower request history"), re-review at `bbf8a36` (14:59), re-review at `402eafd` (21:14); formal APPROVED on `a8c5f62` (21:39) | DEV4952 | 2026-11-21 |
| Staging | merge `a381de3` into `sprint-1-staging` | yiiipunn | 2026-11-21 21:39 |
| Release | #77 → `main`, merge `e5ed70d`, tag `sprint-1-accepted` | DEV4952 → yiiipunn APPROVED | 2026-11-22 21:31 |

Caveat: the substantive review is in PR conversation comments, not a formal CHANGES_REQUESTED state; and Lab 6 UAT fixes may or may not be counted as "Sprint 1" by the marker. **Decision: TBD by the students.**
