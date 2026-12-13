# Part E: Demo video storyboard (DRAFT)

> **DRAFT, issue #129.** A plan only: no video has been recorded. Refreshed 2026-12-06: FR-13, FR-15, FR-16 and FR-17 are all in the final release R = `4531801` (#139), so the "only if delivered" conditions below are met in the code. They also hold on the **deployed** version: `/api/version` has returned R since 2026-12-06 17:35 ICT (updated 2026-12-13, review F-01 on #140). Re-check it just before recording. Every value marked **TBD** (version, timestamps, link, accounts) is filled after recording. Do not show a feature as working unless it is on the final deployed version; anything not delivered is shown only in the closing status slide.

## 1. Constraints (from #129 and AC-F3)

- Length **≤ 4:00** (target 3:45 to leave margin).
- **Both students on camera together**, in the same room / same frame (not a separate call). Both speak.
- Show the **deployed** final version (URL bar visible: `https://kitloop-610347790049.asia-southeast1.run.app`) and its version (`/api/version` = R `45318014f990…`, tag `v1.0.0-final`).
- Must include: major workflows, a **persisted result**, a **rule rejection** (retire with an active loan; BR-14 quota), and a closing **completion status and limitations**.
- Upload to YouTube as **Unlisted**; check the link in a private/incognito window.
- Use only synthetic accounts and assets. Production writes need both members' authorization, as for #105 (scope and synthetic asset IDs **TBD**). No passwords, tokens, e-mail or console account identity visible on screen.

## 2. Storyboard

| # | Time (plan) | Who speaks / drives | Screen | What is shown | Requirement IDs | Precondition (start state) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0:00–0:15 | Both on camera; yiiipunn speaks | Webcam + browser | Names, project theme, final tag. Open `/api/version` to show the final SHA | Cover, NFR-08 | R deployed: `/api/version` = `4531801…` (met since 2026-12-06 17:35 ICT; re-check before recording) |
| 2 | 0:15–0:35 | DEV4952 drives, yiiipunn narrates | Borrower UI | Borrower signs in; catalog with Asset IDs and availability; search and filter (FR-16, in R) | FR-01, FR-03–FR-05, (FR-16) | Synthetic borrower A with 0 pending requests |
| 3 | 0:35–1:00 | yiiipunn | Borrower UI | Submit request 1 and 2; quota shows 2 of 2; attempt a 3rd → rejection message (409 `BORROWING_QUOTA_EXCEEDED`) | FR-06, FR-07, **BR-14** rejection | 3 available synthetic assets |
| 4 | 1:00–1:30 | DEV4952 | Custodian UI | Custodian queue; check out one request with a due date; borrower's "My loans" shows the active loan and due date; an overdue loan is flagged | FR-08–FR-11, FR-13 | A synthetic past-due active loan exists (**TBD**: how to create it honestly on production) |
| 5 | 1:30–1:55 | DEV4952 | Custodian UI | Add a new asset (unique ID); edit its details (FR-15, in R) | FR-14, (FR-15) | Synthetic asset ID **TBD** |
| 6 | 1:55–2:20 | yiiipunn | Custodian UI | Try to **retire an asset with an active loan → rejected**; return the loan; retire now succeeds | **FR-15 / BR-13** rejection, FR-12 | A synthetic asset with an active loan (FR-15 is in R) |
| 7 | 2:20–2:40 | DEV4952 | Custodian UI | Inventory summary counts agree with the asset list, and move after the return and the retire (FR-17, in R) | FR-17 | — |
| 8 | 2:40–3:00 | yiiipunn | Borrower UI, new tab/private window | **Persisted result**: sign out/in (or new browser) and read back the returned loan and request history created earlier | FR-11, NFR-05 | Records from scenes 3–6 |
| 9 | 3:00–3:20 | DEV4952 | Browser devtools or terminal (`curl`) | Borrower calls a custodian-only API → 403; borrower B opens borrower A's loan ID → 404 | NFR-01, BR-03, BR-04 | Second synthetic borrower B |
| 10 | 3:20–3:45 | Both on camera | Completion slide | Final completion table (Part A): delivered / partial / not delivered per FR; known limitations and open defects | Part A table | Final status (**TBD**) |
| 11 | 3:45–3:50 | Both | Webcam | Close: repository URL and final tag | — | — |

If a scene runs long, cut scene 7 or shorten scene 2; never cut scenes 1, 3, 6/8 or 10 (required content).

## 3. Part E entry for the PDF (fill after upload)

| Field | Value |
| --- | --- |
| Video title | **TBD** (suggested: "KitLoop — CPE 334 Final Demo — `<final tag>`") |
| YouTube link (Unlisted) | **TBD** |
| Release / version shown | `v1.0.0-final`, R `4531801`; Cloud Run revision at recording time **TBD** (it changed with the 2026-12-13 same-SHA redeploy) |
| Recorded on | **TBD** |
| Duration | **TBD** (must be ≤ 4:00) |
| Participants on camera | **TBD** (both students; confirm after recording) |
| Link checked in a signed-out browser | **TBD** (date/time) |

Actual timestamps (replace the plan times above):

| Time | Scene |
| --- | --- |
| TBD | Introduction and version |
| TBD | Borrower workflow and BR-14 rejection |
| TBD | Checkout, loans, overdue |
| TBD | Inventory administration and retire rejection |
| TBD | Persisted readback |
| TBD | Access denial (403 / 404) |
| TBD | Completion status and limitations |
