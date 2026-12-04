# Final submission checklist, AC-F1 to AC-F4 (DRAFT)

> **DRAFT, issue #129.** All boxes are unchecked on 2026-12-04. Tick a box only with the evidence named in its "Proof" column. Deadline: **13 Dec 2026 23:59 ICT** on LEB2.

## AC-F1: The PDF contains Parts A–E, the appendices and the page navigation, and every piece of evidence names the final version

- [ ] Cover complete: both students and IDs, theme, repo URL, submitted tag/commit, deployed URL and version (README §1). Proof: cover page; no "TBD" left.
- [ ] Navigation table maps Parts A–E and appendices to real page numbers (no `{{P_x}}` left).
- [ ] Part A: completion table with an explicit status for every FR-01–FR-17 and FEAT-01–FEAT-07; Final-verified column filled (no `PENDING-FINAL`).
- [ ] Part A: captioned demos on the final deployed version (feature/AC ID, role, starting state, steps, expected vs actual, version), including persisted-data retrieval, a business-rule rejection (retire with active loan; BR-14 quota), and API evidence of a forbidden role and an ownership denial.
- [ ] Part B: release/history table including the final release row; two chains; contribution table; AI-use declaration confirmed by both students.
- [ ] Part C (#127) and Part D (#128) inserted, including two test excerpts (one domain/cross-feature rule, one access restriction) with setup, assertions and results.
- [ ] Part E: video title, Unlisted link, release, timestamps.
- [ ] Appendices inside the PDF: SRS, feature inventory, SDS, contracts, RTM (final revisions).
- [ ] Every caption and table names the final version; historical items are labelled "historical" with their own version (see evidence-index.md).
- [ ] PDF is a single self-contained file; links open; no secrets, passwords or personal e-mail in screenshots.
- [ ] DEV4952 has reviewed the PDF (issue #129: "DEV4952 … reviews the PDF"). Proof: comment/review link **TBD**.

## AC-F2: Both Issue/PR chains come from different sprints and show a substantive teammate review

- [ ] Chains chosen and confirmed by both students (draft proposes Sprint 2 #84/#107/#108/#117 and Sprint 3 #103/#111/#118/#122; alternative Sprint 1 #61/#72/#77).
- [ ] Each chain shows issue, branch, PR, review (reviewer, state, reviewed commit, date), staging merge, release PR, tag, dates — every ID re-checked with `gh`.
- [ ] Each review is substantive (findings and a follow-up commit), not only an approval.

## AC-F3: The video is at most 4 minutes, shows both students and the running product, and the link is viewable

- [ ] Duration ≤ 4:00 (YouTube shows **TBD**).
- [ ] Both students on camera together for the intro and the close.
- [ ] Deployed final version visible (URL and `/api/version`).
- [ ] Major workflows, a persisted result, a rule rejection, completion status and limitations shown.
- [ ] Uploaded as **Unlisted**; link opened in a signed-out/private window (date/time **TBD**).

## AC-F4: Submitted on LEB2 before 13 Dec 2026 23:59, and no later commit silently replaces the submitted tag

- [ ] Final release tag created on `main` (annotated), name and SHA recorded in the PDF (**TBD**).
- [ ] Deployed `/api/version` equals the tagged SHA at the time of the demos and video.
- [ ] PDF uploaded to LEB2; submission confirmation time recorded (**TBD**), before 13 Dec 2026 23:59 ICT.
- [ ] After submission: the tag is never moved or deleted; any later fix gets a new tag and is not presented as the submitted version. Check: `git ls-remote --tags origin <tag>` equals the SHA in the PDF.

## Pre-submission fact refresh

- [ ] Re-run the queries in part-b-contributions.md §1 and update all counts.
- [ ] Re-run `git tag -l`, `git log origin/main --first-parent`, `gh release list` and update part-b-release-history.md.
- [ ] Remove every "DRAFT" banner only after both students have reviewed the content.
