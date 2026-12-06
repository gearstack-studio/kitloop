# Part A captures on the final release R = `4531801` (#129)

Captured by yiiipunn (AI-assisted, Claude Code) on 2026-12-06, 20:41–20:45 ICT, after R was deployed (run 47614690692 attempt 3, revision `kitloop-45318014f990-20261206103502`).

## Two sources, kept apart

| Folder | What it is | Version | Data |
| --- | --- | --- | --- |
| `production/` | Read-only, **anonymous** GET requests to the deployed service: `/api/version`, `/login`, and `/api/inventory/summary` and `/api/loans/mine` without a session (401). No sign-in, no write. | Deployed R (`/api/version` = `45318014f990…`) | none |
| `screenshots/`, `api-evidence.jsonl` | A **local** build of R: a clean detached worktree at R, the Playwright webServer (API + Vite), a fresh database `kitloop_e2e_final_capture`, the e2e synthetic fixture (`e2e.borrower.a/b`, `e2e.custodian.a/b`, random passwords per run). Element screenshots and the raw API status and JSON body of each check. | Local R, **not production** | synthetic only |
| `lr-selected/` | One screenshot from the independent regression L-R (#141), Playwright quota config, spec 09 TC11 S6, attached by the spec's own `evidence()` call. | Local R | synthetic only |

The deployed signed-in journeys (smoke, persistence after redeploy, access matrix) are Part D (#128, DEV4952). They need the production test accounts and both members' authorization for production writes, so they are **not** in this folder.

## How it was run

- `scripts/part-a-capture.spec.ts` and `scripts/capture.config.ts` were placed, untracked, in `e2e/` of the R worktree (tracked changes: 0, HEAD = R), and run with `E2E_DB_NAME=kitloop_e2e_final_capture npx playwright test -c capture.config.ts`. They reuse the suite's `support/` helpers and global setup.
- Run 1 stopped in global setup with `read ECONNRESET` (the intermittent probe reset disclosed in the L-R README). Run 2 failed at A-02 because the capture spec looked for a Retire button that the UI does not offer for an asset on loan (`Inventory.tsx` shows Retire only for AVAILABLE assets); the spec was corrected to capture the row without the control and the API 409. Run 3 passed 12/12. All three logs are kept.
- The overdue loan (A-08) was inserted into the e2e database with a past due date, the same method as spec 12 (TS-13-05), because the API never accepts a past due date at checkout.
- `scripts/capture-prod.mjs` made the anonymous production captures. `scripts/render-mermaid.mjs` rendered `../part-c-figures/`.

## Results (from `api-evidence.jsonl`)

| ID | Who | Request | Status |
| --- | --- | --- | --- |
| A-11 | anonymous | GET `/api/inventory/summary`, `/api/loans/mine`, `/api/assets` | 401 `UNAUTHENTICATED` |
| A-10a–d | custodian A | GET `/api/inventory/summary` | 5/3/1/1 → 5/2/2/1 after checkout → 5/3/1/1 after return → 5/2/1/2 after retire (total, available, checkedOut, retired) |
| A-02 | custodian A | POST `/api/assets/KL-CAM-001/retire` with an active loan | 409 `ASSET_HAS_ACTIVE_LOAN`; the loan stays active |
| A-02c | custodian A | the same, after the return | 200, `retired: true` |
| A-04 | borrower A | GET `/api/inventory/summary`; POST `/api/assets/KL-CAM-002/retire` | 403 `FORBIDDEN` |
| A-05 | borrower B | GET `/api/loans/<A's loan>` | 404 `NOT_FOUND` |
| A-05 | borrower B | POST `/api/loans/<A's loan>/return` | 403 `FORBIDDEN` (role) |
| A-05 | custodian B (not assigned) | POST `/api/loans/<A's loan>/return` | 404 `NOT_FOUND` (scope) |
| A-09 | custodian A | POST `/api/assets` with a duplicate Asset ID | 409 `ASSET_ID_TAKEN` |
| A-01 | borrower A, new browser context | GET `/api/loans/<id>` after the return | 200 with `returnedAt` |
