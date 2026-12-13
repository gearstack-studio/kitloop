# Part B: Contribution table and AI-use declaration (DRAFT)

> **DRAFT, issue #129.** The counts below are computed from GitHub and git data on 2026-12-06, after the final release PR #139 merged (R = `4531801`); first computed on 2026-12-04. They measure activity, not effort or quality. The "Main responsibilities" column and the AI-use declaration are **for both students to write or confirm**; nothing here is agreed until both sign off.

## 1. Queries used

```sh
gh pr list --state all --limit 200 \
  --json number,title,author,mergedAt,baseRefName,headRefName,reviews,state,createdAt > prs.json
# 86 PRs returned (#2 … #139), 2026-12-06 after #139 merged (earlier runs: 79, then 83)
gh issue list --state all --limit 200 --json number,assignees   # 53 issues
git log 4531801 --no-merges --format='%an' | sort | uniq -c      # R = origin/main
git log 4531801 --no-merges --format='%an|%(trailers:key=Co-Authored-By,valueonly)'
```

Counting rules (Python over `prs.json`): a PR counts for its `author.login`. A review event counts for the reviewer only when the reviewer is not the PR author; every submitted review state is one event. "Release/sync PRs" = merged PRs whose base is `main` or whose head is a `*-staging` branch. PR conversation comments (for example DEV4952's three review rounds on #72) are **not** counted as review events.

## 2. Contribution table (counts as of 2026-12-06, after #139 merged at 12:46 ICT)

| Measure | yiiipunn (Phurithip Paisanworajit, 67070503437) | DEV4952 (Sorawit Chaithong, 67070503442) |
| --- | --- | --- |
| PRs authored (total) | 51 | 35 |
| … merged | 50 | 35 |
| … open | 0 | 0 |
| … closed unmerged | 1 (#50, "DO NOT MERGE" merge-gate test) | 0 |
| Release/sync PRs merged (base `main` or head `*-staging`) | 10 | 3 (#77, #113, #139) |
| Review events on the teammate's PRs | 49 on 34 PRs (35 APPROVED, 12 CHANGES_REQUESTED, 2 COMMENTED) | 56 on 50 PRs (54 APPROVED, 1 CHANGES_REQUESTED, 1 DISMISSED) |
| Issues assigned (an issue can have both) | 36 | 29 |
| Non-merge commits in R (`4531801`) | 100 = 89 "Phurithip Paisanworajit" + 10 "unknown" + 1 "yiiipunn" (same owner by commit e-mail; **students to confirm**) | 84 = 78 "DEV4952" + 6 "wit" ("wit" is DEV4952's local git author name, confirmed by DEV4952 on #135) |
| Commits with a `Co-Authored-By: Claude` trailer | 55 | 47 |
| Main responsibilities (feature, document, release roles) | **TBD by the students** | **TBD by the students** |
| Agreed share of work (%) | **TBD** | **TBD** |

Other observations from the data:
- One commit is authored by "Codex" (`373e173`, "Implement FEAT-01 authentication and scoped access", 2026-11-02), merged through #12. This is an AI tool identity: yiiipunn confirmed on #135 that OpenAI Codex was used for it, and it is declared in §3. DEV4952 did not use Codex.
- PR #123 (D2 report source, DEV4952) was merged with no recorded review.
- Teammate review was present on every other merged PR.

Final step: re-run the queries just before the PDF is exported, in case further PRs merge (**TBD**).

## 3. AI-use declaration (DRAFT wording, to be confirmed by both students)

> We used AI assistance during this project. Anthropic's Claude Code was used for implementation support (writing code and tests under our direction), running builds, tests and checks, drafting and supporting code reviews, and drafting documentation and reports. OpenAI Codex was also used, by yiiipunn, for the first FEAT-01 authentication implementation (commit `373e173`, authored "Codex", PR #12). **[TBD: both students to confirm that no other AI tools were used.]** All requirements, design decisions, scope and release decisions, review verdicts (approve / request changes), deployment authorizations and the content of this submission were decided by us, the two students. AI-produced results were checked against the logs, CI runs and GitHub records cited in this report; commits made with Claude assistance carry a `Co-Authored-By: Claude` trailer (102 commits in the final release R as of 2026-12-06). All test data is synthetic. 
>
> **yiiipunn (Phurithip Paisanworajit):** I used OpenAI Codex for the first FEAT-01 authentication implementation (commit `373e173`, PR #12), and Claude Code afterwards to implement and test FEAT-02 catalog, the UAT-E01 request lifecycle, the CR-01 quota client, FR-11 returned loans and FR-16 search (failing tests first, then code). I also used it to run the build, test and Playwright suites, to resolve merge conflicts, to draft my reviews of DEV4952's PRs, the release and deployment records, and the final-delivery documents. I chose the work and its order and decided every review verdict, merge, release and deployment authorization myself, and I checked the results against the saved logs, CI runs and GitHub records before approving, merging or releasing.
>
> **DEV4952 (Sorawit Chaithong):** I used Claude Code to implement and test FR-13, FR-14, FR-15 and FR-17 and the #131 bootstrap fix (failing tests first, then code), to run the build, test and Playwright suites, to resolve merge conflicts, and to draft issues, PR descriptions and my reviews of yiiipunn's PRs. I chose the work and its order and decided every review verdict and merge myself, and I checked the results against the saved logs and the CI runs before approving or merging.

Basis in the repository: the D2 report states both members worked with Claude Code "to write code, tests and documents, run checks and draft reviews, under their direction"; the review bodies of #108 and #118 declare AI assistance; `artifacts/lab-07/cr-01/followup-91/README.md` records Claude running commands under yiiipunn's direction.
