# Part A: Feature / FR completion table (DRAFT)

> **DRAFT, issue #129. Snapshot of 2026-12-06 15:12 ICT, after the final release merged and before it was deployed.** Facts come from `gh pr list`/`gh pr view`, `git log origin/main` (R = `4531801`, the merge of release PR #139), `gh run view 47614690692` and production `GET /api/version`. First drafted on 2026-12-04 at `93c0964`, refreshed at `1fe039d`. The **Final-verified** column is `PENDING-FINAL` for every row: it may only be filled with results run on the final released and deployed version (#128). Re-run the queries in §3 before the final PDF. **Deployed column updated 2026-12-13 (review F-01 on #140)** from the [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439) and the deploy run logs.

## 1. Column meanings

| Column | Meaning |
| --- | --- |
| Implemented | Implementation PR merged (author). `—` = no merged implementation. |
| Peer reviewed | Teammate review on the implementation PR (reviewer, final state, reviewed commit). |
| Staging | Merge commit on a `sprint-N-staging` branch. |
| Main | Contained in `origin/main` (release PR and merge commit). R = `4531801` contains all 17 FR. |
| Deployed | Contained in the production version. R = `4531801` was deployed by `deploy.yml` run [47614690692](https://github.com/gearstack-studio/kitloop/actions/runs/47614690692) attempt 3 (path (a), authorized by both members on #128) at 2026-12-06 17:35 ICT, revision `kitloop-45318014f990-20261206103502`, 100% traffic, `/api/version` = R. Same-SHA redeploy: attempt 5 on 2026-12-13 10:42 ICT, revision `kitloop-45318014f990-20261213034203`, `/api/version` = R (re-checked 2026-12-13 12:09 ICT). Before R: `d2-candidate` `e7c8401`, manual same-SHA Cloud Shell deploy, 2026-11-29 23:01 ICT, revision `kitloop-e7c84019cfed-20261129155535` (record on #105). "Deployed" is a fact about the serving version, not a verification result. |
| Final-verified | Verified on the final release and deployed version. **PENDING-FINAL** everywhere. |

## 2. Completion table

| FR | Feature | Requirement (short) | Implemented | Peer reviewed | Staging | Main | Deployed | Final-verified |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FR-01 | FEAT-01 | Sign in seeded users, reject invalid credentials | Yes: #12 (yiiipunn), Sprint 1 | DEV4952 APPROVED | `sprint-1-staging` (2026-11-02) | Yes: #23 `49cb6e3` (2026-11-04) | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-02 | FEAT-01 | Logout ends the session | Yes: #12 (yiiipunn) | DEV4952 APPROVED | `sprint-1-staging` | Yes: #23 `49cb6e3` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-03 | FEAT-01 | Current user identity and role | Yes: #12 (yiiipunn) | DEV4952 APPROVED | `sprint-1-staging` | Yes: #23 `49cb6e3` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-04 | FEAT-02 | Catalog of uniquely identified assets | Yes: #14 (yiiipunn) | DEV4952 APPROVED | `sprint-1-staging` (2026-11-02) | Yes: #23 `49cb6e3` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-05 | FEAT-02 | Availability consistent with checkout | Yes: #14 (yiiipunn) | DEV4952 APPROVED | `sprint-1-staging` | Yes: #23 `49cb6e3` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-06 | FEAT-03 | Borrower submits a request; CR-01 BR-14 quota | Yes: #16 (DEV4952); lifecycle #72 (yiiipunn); quota #88 (DEV4952), #89/#92 (yiiipunn) | #16 yiiipunn APPROVED; #72 DEV4952 APPROVED `a8c5f62`; #88 yiiipunn CHANGES_REQUESTED then APPROVED; #89/#92 DEV4952 APPROVED | `sprint-1-staging` | Yes: #23; lifecycle #77 `e5ed70d`; quota #97 `69d4963` (2026-11-28) | Yes (R; earlier `e7c8401`); BR-14 active in production since 2026-11-29 00:17 ICT (historical, Lab 7) | PENDING-FINAL |
| FR-07 | FEAT-03 | Borrower views own requests and own quota | Yes: #16 (DEV4952); #89, #92 (yiiipunn) | as FR-06 | `sprint-1-staging` | Yes: #23; #97 `69d4963` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-08 | FEAT-03 | Custodian queue of scoped pending requests | Yes, Sprint 1 (reallocation BC-01); tested in `checkout.test.ts` per RTM. Introducing PR **TBD** (one of #12/#16/#18; not confirmed by this draft) | TBD (every Sprint 1 feature PR had a teammate APPROVE) | `sprint-1-staging` (by 2026-11-03) | Yes: #23 `49cb6e3` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-09 | FEAT-04 | Authorized checkout with due date | Yes: #18 (DEV4952), Sprint 1 (BC-01) | yiiipunn APPROVED | `sprint-1-staging` (2026-11-03) | Yes: #23 `49cb6e3` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-10 | FEAT-04 | One persisted active loan per checkout | Yes: #18 (DEV4952) | yiiipunn APPROVED | `sprint-1-staging` | Yes: #23 `49cb6e3` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-11 | FEAT-05 | Borrower sees own active and returned loans | Active: #18 (DEV4952), Sprint 1. Returned: #112 (yiiipunn), Sprint 2 | #18 yiiipunn APPROVED; #112 DEV4952 APPROVED `72ade40` | `sprint-2-staging` (#112, 2026-11-29) | Yes: #117 `7028470`, tag `sprint-2` (2026-11-29 20:22 ICT) | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-12 | FEAT-04 | Custodian returns an active loan | Yes: #108 (DEV4952), Sprint 2; contract #107 | yiiipunn CHANGES_REQUESTED `412f220`, then APPROVED `5dddf11` | `sprint-2-staging` `552e0c6` (2026-11-29 18:57 ICT) | Yes: #117 `7028470`, tag `sprint-2` | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-13 | FEAT-05 | Due date and overdue flag on active loans (BR-12) | Yes: #130 (DEV4952), Sprint 3 | yiiipunn COMMENTED `e79a83f`, then APPROVED `ccb240a` | `sprint-3-staging` `93c0964` (2026-12-04 02:08 ICT) | Yes: #139 `4531801` (2026-12-06) | Yes (R, since 2026-12-06 17:35 ICT) | PENDING-FINAL |
| FR-14 | FEAT-07 | Custodian creates a uniquely identified asset | Yes: #118 (DEV4952), Sprint 3; contract #111 | yiiipunn CHANGES_REQUESTED `e381ad8`, then APPROVED `22abb66` | `sprint-3-staging` `00f5508` (2026-11-29 20:57 ICT) | Yes: #122 `e7c8401`, tag `d2-candidate` (2026-11-29 21:37 ICT) | Yes (R; earlier `e7c8401`) | PENDING-FINAL |
| FR-15 | FEAT-07 | Edit catalog details; retire (not with an active loan, BR-13) | Yes: #132 (DEV4952), Sprint 3 | yiiipunn CHANGES_REQUESTED `49c9064` (2026-12-04 19:40 ICT), then APPROVED `a50a111` | `sprint-3-staging` `788ccc5` (2026-12-04 20:39 ICT) | Yes: #139 `4531801` (2026-12-06) | Yes (R, since 2026-12-06 17:35 ICT) | PENDING-FINAL |
| FR-16 | FEAT-02 | Catalog search and filter | Yes: #133 (yiiipunn), Sprint 3 | DEV4952 APPROVED `46350e0`, then APPROVED `44c21be` after two review suggestions | `sprint-3-staging` `1fe039d` (2026-12-04 21:13 ICT) | Yes: #139 `4531801` (2026-12-06) | Yes (R, since 2026-12-06 17:35 ICT) | PENDING-FINAL |
| FR-17 | FEAT-06 | Custodian inventory summary | Yes: #137 (DEV4952), Sprint 3 | yiiipunn CHANGES_REQUESTED `8470a59`, then APPROVED `09cbecd` | `sprint-3-staging` `b1c5ded` (2026-12-05 01:19 ICT) | Yes: #139 `4531801` (2026-12-06) | Yes (R, since 2026-12-06 17:35 ICT) | PENDING-FINAL |

Status summary (updated 2026-12-13): **17 of 17 FR implemented, peer reviewed, on `main` and deployed** in R = `4531801` (serving since 2026-12-06 17:35 ICT). FR-13, FR-15, FR-16 and FR-17 reached production with that deploy. **0 of 17 final-verified**: that needs the Part A demos on the deployed R. `artifacts/final/part-a-capture-R/` (#140) holds captures from a **local** build of R with synthetic data plus anonymous read-only production GETs; they are not production demos and do not fill this column.

## 3. To fill before the final PDF

- Re-run: `gh pr list --state all --limit 200 --json number,title,author,mergedAt,baseRefName,headRefName,reviews`, `git log origin/main --first-parent`, and `GET /api/version` on production.
- Final release PR and merge commit: #139, R = `4531801` (2026-12-06). Tag `v1.0.0-final` → R (tag object `74f6a8c`). Serving revision and `/api/version`: see the Deployed row in §1 ([#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439)).
- Final-verified column: replace `PENDING-FINAL` with the final demo/test ID and result on the final version, or with an explicit "Not delivered" / "Partial" status and reason. **TBD**.
- Part A demos (captions: feature/AC ID, role, starting state, steps, expected vs actual, version), all on the final deployed version: **TBD**. Required items: persisted-data retrieval; business-rule rejection: retire with an active loan (FR-15/BR-13) and BR-14 quota; backend/API forbidden role; ownership denial.
- NFR and BR status: take from the final RTM (Part C, #127).
