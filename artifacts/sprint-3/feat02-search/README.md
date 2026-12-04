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

## After merging `sprint-3-staging` `788ccc5` (FR-15, PR #132)
Tested at my local merge `e7572e6`. DEV4952 pushed an equivalent merge, `e871273`, at the same time, and the branch adopts it. The two trees differ only in the order of two imports in `domain.ts` and of two independent `@media` blocks in `App.css`; there is no behavioural difference. CI runs on the pushed head.
Conflicts in `domain.ts`, `App.tsx` and `App.css` were resolved by keeping both sides. Test DB migrated (adds `ASSET_RETIRED`).

| Log | Result |
|---|---|
| `40-merge-server-full.log` | 29 files, 270 passed |
| `42-merge-client-full.log` | 18 files, 148 passed |
| `41`, `43`, `44`, `45` (server build, client lint, client build, e2e typecheck) | exit 0 |
| `46a-…INVALID-econnreset-setup.log` | invalid: ECONNRESET in global setup before any test (local infrastructure) |
| `46b-merge-playwright-default.log` | 114 passed, 2 skipped, **1 failed**: spec 08 "20 s observation" frames 99, needs > 100 (landing page; not touched by FR-15/16). Specs 13 and 14 passed |
| `46c-merge-spec08-alone.log` | spec 08 alone, threshold unchanged: 12 passed, 2 skipped. Classified KNOWN_FLAKE (frame rate under load; DEV4952 reported the same 99-frame result on #132) |
| `47-merge-playwright-quota.log` | spec 09: 7 passed |

## PR #133 review suggestions (DEV4952, comment on the approval of `46350e0`)
1. While a newer filtered read is in flight, the previous cards stay and the catalog is `aria-busy`; no "Loading equipment…" flash between filter changes.
2. An underscore fixture (`Patch_cable`) pins that `_` is matched literally. The escaping was already in place, so this test passes on the source; the mutant (stop escaping `_`) shows it fails when the escaping is removed.
Decisions 1–4 accepted on the PR are recorded in contract §6.3 (r1.5).

| Log | Result |
|---|---|
| `50-red-review-suggestions.log` | RED at `147f908`: client 1 failed / 7 passed (the new no-flash test). Server 5 passed on the unchanged source; the first sed mutant did not apply (recorded INVALID); the scripted mutant (no `_` escaping) gives 2 failed / 3 passed, then the source was restored (0 changed files) |
| `60-sugg-server-full.log` | 29 files, 270 passed |
| `61-sugg-server-build.log` | `tsc` exit 0 |
| `62-sugg-client-full.log` | 18 files, 149 passed |
| `63-sugg-client-lint.log` | exit 0 |
| `64-sugg-client-build.log` | built, exit 0 |
| `65-sugg-e2e-typecheck.log` | exit 0 |
| `66-sugg-playwright-default.log` | 115 passed, 2 skipped (the same two skips as before); spec 08 passed this run |
| `67-sugg-playwright-quota.log` | spec 09: 7 passed |
