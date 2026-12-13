# Part A demo screenshot checklist and Part E video script (DRAFT)

> **DRAFT, issue #129. Prepared 2026-12-06; precondition updated 2026-12-13 (review F-01 on #140).** Use it only while production `GET /api/version` returns the final release R = `45318014f990ac3f82e51db416c13c88e0a0b7af` (#139). **This precondition is met:** R has served since 2026-12-06 17:35 ICT (run 47614690692 attempt 3, revision `kitloop-45318014f990-20261206103502`); after the same-SHA redeploy of 2026-12-13 (attempt 5, revision `kitloop-45318014f990-20261213034203`) `/api/version` still returns R (re-checked 2026-12-13 12:09 ICT). Name the revision serving at capture time in each caption. **No item below has been captured on production yet.** `artifacts/final/part-a-capture-R/` is a local build of R with synthetic data plus anonymous read-only production GETs; it does not fill the Captured/Result columns. A screenshot or clip taken on any other version is not Part A or Part E evidence. Label it "historical" with its version, or discard it.

## 1. Rules for every capture

1. **Version first.** Before each capture session, open `/api/version` and screenshot it with the clock visible. Every caption names **R `4531801`** and the capture date and time (ICT).
2. **Synthetic data only.** Use the demo accounts and synthetic asset IDs agreed on #128. Production writes, such as requests, checkouts, retires and new assets, need both members' authorization on #128 before the session (scope, accounts and asset IDs), as on #105. **TBD:** the authorization comment link.
3. **No secrets on screen.** No passwords, session cookies, CSRF tokens, e-mail addresses or GCP console account identity. Crop or mask before saving. API evidence shows the status and the JSON error body only.
4. **Caption template** (#129 Part A): `Demo A-n | FR/AC | Role | Starting state | Steps | Expected | Actual | Version R 4531801 | YYYY-MM-DD HH:MM ICT`.
5. Save as `artifacts/final/part-a/A-nn-<short-name>.png`, in a #129 PR. Record any failure as FAIL with the defect ID. Never re-take a capture until it passes without recording the failure.

## 2. Screenshot checklist (Part A required items first)

| ID | Required by | FR / AC | Role | Starting state | Steps | Expected | Captured (file) | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A-00 | Cover, AC-D1 | NFR-08 | Public | — | Open `/api/version` | `{"commit":"45318014f990…"}` | TBD | TBD |
| A-01 | Part A: persisted-data retrieval | FR-11, NFR-05; AC-05R (returned part) | Borrower | A loan returned earlier in the session (A-07) | Sign out, close the browser, sign in again, open "My loans" | The returned loan shows its checkout, due and return times | TBD | TBD |
| A-02 | Part A: business-rule rejection | FR-15 / BR-13; **AC-15-3** | Custodian (assigned) | A synthetic asset with an ACTIVE loan | Retire it from "My inventory" | 409 `ASSET_HAS_ACTIVE_LOAN`, message shown, nothing changes. After the return (A-07), retire gives 200 | TBD | TBD |
| A-03 | Part A: business-rule rejection | FR-06 / **BR-14**; **CR01-AC03** | Borrower with P = 2 | Two PENDING requests | Submit a third request | 409 `BORROWING_QUOTA_EXCEEDED`, quota shows 2 of 2, no new request | TBD | TBD |
| A-04 | Part A: backend/API forbidden role | NFR-01, BR-03; AC-17-2 | Borrower | Signed in | `GET /api/inventory/summary` with the borrower's session (devtools or `curl` with the cookie masked) | 403 `FORBIDDEN` | TBD | TBD |
| A-05 | Part A: backend/API ownership denial | BR-04, NFR-01; AC-13-4 | Borrower B | Borrower A has a loan with ID *x* | B opens `GET /api/loans/x` | 404 `NOT_FOUND`, no data about A's loan | TBD | TBD |
| A-06 | Major workflow | FR-01, FR-04, FR-05, **FR-16** (AC-16-1) | Borrower | Catalog with several synthetic assets | Sign in, then search by name and filter by category and availability | Only the matching assets; retired assets never shown | TBD | TBD |
| A-07 | Major workflow | FR-06–FR-10, FR-12 | Borrower, then custodian | Asset available | Request, then the custodian checks it out with a due date, then returns it | Request CHECKED_OUT; loan ACTIVE then RETURNED; asset available again | TBD | TBD |
| A-08 | Major workflow | **FR-13** / BR-12; AC-13-1, AC-13-3 | Borrower and custodian | An ACTIVE loan with `dueAt` in the past (**TBD**: how to create one honestly in production, e.g. a 1-day loan checked out the day before; never edit the database) | Open "My loans" and the custodian's active loans | "Overdue" badge on that loan only | TBD | TBD |
| A-09 | Major workflow | **FR-14**, FR-15 edit; AC-14-1, AC-15-1 | Custodian | — | Add an asset with a new unique ID, then edit its name | Asset in the catalog with the trimmed values | TBD | TBD |
| A-10 | Major workflow | **FR-17**; AC-17-1, AC-17-3, AC-17-4 | Custodian | Known counts | Read the summary, check out one asset, read again | Available −1, checked out +1; total unchanged and equal to the list | TBD | TBD |

Part D test excerpts (#129 PDF assembly, #128) are separate from these screenshots: one domain or cross-feature rule (suggested `asset-maintenance.test.ts` TS-15-03, retire with an active loan) and one access restriction (suggested `inventory-summary.test.ts` TS-17-02). Each needs its setup, assertions and the result from the final run on R.

## 3. Video script (Part E, at most 4:00)

The scenes follow [part-e-demo-storyboard.md](part-e-demo-storyboard.md). The lines are a suggestion; say them in your own words. Times are targets.

| Scene | Time | Speaker | Line (suggested) | On screen |
| --- | --- | --- | --- | --- |
| 1 | 0:00–0:15 | yiiipunn (both on camera) | "We are Phurithip and Sorawit. This is KitLoop, equipment lending for a shared lab, final release `v1.0.0-final`. Here is `/api/version`: commit 4531801." | Webcam, then `/api/version` (A-00) |
| 2 | 0:15–0:35 | yiiipunn narrates, DEV4952 drives | "A borrower signs in and searches the catalog. Every copy has its own Asset ID, and availability comes from the loan state." | A-06 |
| 3 | 0:35–1:00 | yiiipunn | "Two pending requests is the quota. A third one is rejected by the server, and nothing is saved." | A-03 |
| 4 | 1:00–1:30 | DEV4952 | "The custodian sees only requests for their own assets, and checks one out with a due date. A loan past its due date is flagged as overdue." | A-07 (checkout), A-08 |
| 5 | 1:30–1:55 | DEV4952 | "Custodians add equipment with a unique ID and edit its details." | A-09 |
| 6 | 1:55–2:20 | yiiipunn | "Equipment that is on loan can't be retired. After the return, it can." | A-02, A-07 (return) |
| 7 | 2:20–2:40 | DEV4952 | "The inventory summary always agrees with the custodian's asset list, and it moves after every action." | A-10 |
| 8 | 2:40–3:00 | yiiipunn | "Everything is stored in PostgreSQL. After signing out and back in, the returned loan is still here." | A-01 |
| 9 | 3:00–3:20 | DEV4952 | "The API enforces roles and ownership: a borrower gets 403 on the custodian summary, and 404 on someone else's loan." | A-04, A-05 |
| 10 | 3:20–3:45 | Both | "All 17 functional requirements are in this release. Known limitations: [from the final defect and debt register, #128]." | Completion slide (Part A table, final) |
| 11 | 3:45–3:50 | Both | "The repository and the tag are on screen. Thank you." | Repo URL and tag |

Before upload, check: the duration is at most 4:00, both students are on camera at the start and the end, `/api/version` = R is visible, and no secrets are on screen. Upload as **Unlisted**, then open the link in a signed-out window (AC-F3).
