# FEAT-02 search and filter (FR-16, #126): TDD evidence

Contract: `docs/sprints/sprint-3/sprint-3-contracts.md` §3 (r1.1 on `sprint-3-staging` `93c0964`). Branch `feature/126-fr16-catalog-search`.
Environment: Windows 11, Node 24.19.0, PostgreSQL 17 in a local Docker container (dedicated test and e2e databases), Chromium via Playwright.

## Commits
| Step | Commit | Content |
|---|---|---|
| RED server | `eecd514` | `server/tests/catalog-search.test.ts` (TS-16-01 to 03) |
| GREEN server | `8a5bdce` | `server/src/catalog-search.ts`; `GET /api/assets` in `domain.ts` delegates to it |
| RED client | `933e3d8` | `client/tests/catalog-search.test.tsx` (TS-16-04) |
| RED e2e | `026a755` | `e2e/tests/14-catalog-search.spec.ts` (TS-16-05) |
| GREEN client | `d8d0173` | `catalogFilters.ts`, `Catalog.tsx`, `App.tsx`, `App.css` |

## Logs (`logs/`)
| Log | Commit | Result |
|---|---|---|
| `10a-red-server-INVALID-prisma-not-generated.log` | `93c0964` + test | invalid: Prisma client not generated in the new worktree; kept |
| `10-red-server-targeted.log` | `93c0964` + test | 3 failed (filters ignored: whole catalog returned, `?q=` 200), 2 passed (PRES) |
| `11-red-client-targeted.log` | `8a5bdce` + test | 7 failed (controls missing) |
| `12-red-e2e-spec14.log` | `026a755` (server GREEN, client without the UI) | step 1 failed (no search box), 4 did not run |
| `20-green-server-targeted.log` | `8a5bdce` | 16 passed (catalog-search + existing catalog tests) |
| `21-green-client-full.log` | `d8d0173` | 17 files, 139 passed |
| `30-server-full.log` | `d8d0173` | 28 files, 255 passed |
| `31-server-build.log`, `33-client-lint.log`, `34-client-build.log`, `35-e2e-typecheck.log` | `d8d0173` | exit 0 |
| `36-playwright-default.log` | `d8d0173` | 110 passed, 2 skipped (spec 08 recordings, skipped by design) |
| `37-playwright-quota.log` | `d8d0173` | spec 09: 7 passed |

## Decisions where §3 was silent (for review)
- `q` and `category` are trimmed; a value that is empty after trimming is 400 (`?q=%20` included). The length limit applies to the raw value (`q` 80, `category` 100, FR-14's limit).
- `available` accepts exactly `true` or `false` (`TRUE` is 400). `q[x]=1` is reported as an unknown parameter.
- `%`, `_` and `\` in `q` are literal (escaped before Prisma's `contains`), so `q=%` does not match everything.
- The UI availability control is a select ("Any availability" / "Available only" / "Checked out only") rather than a toggle, so all three states of `available` are reachable.
- Category options come from the unfiltered catalog, de-duplicated case-insensitively (first spelling kept). A URL category with different case selects the matching option.
- `assets` in `App.tsx` stays the **unfiltered** catalog: the borrower request form, the custodian checkout picker, eligibility and the category list never lose an asset because of a filter. The panel shows a separate filtered read. (This also keeps PR #132's edit form, which reads descriptions from `assets`, correct after both merge.)
- The criteria are written to the URL only on `/dashboard`; navigating to `/requests` keeps them in memory for the return trip.
