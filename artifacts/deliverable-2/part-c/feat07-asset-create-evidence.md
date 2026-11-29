# FEAT-07 asset creation (FR-14): TDD and verification evidence

Contract: [`docs/sprints/sprint-3/FEAT-07-asset-create.md`](../../../docs/sprints/sprint-3/FEAT-07-asset-create.md) **r1.1**, approved by yiiipunn and merged (#111 → `b392452`) **before** any FR-14 test or code was committed. Issue #103 (the Sprint 3 workflow for Deliverable 2 Part C). Branch `feature/103-fr14-asset-create` from `sprint-3-staging` `b392452`. Run on 2026-11-29, with synthetic data only.

## History: approved contract, then RED, then GREEN

| Step | Commit | What | Result |
| --- | --- | --- | --- |
| Contract r1 → r1.1 | `e89ecd6`, `4c76efb`, `3397fca`; merged `b392452` | Scope, G1–G7 gaps, API/UI, AC-14-1 to 8, STS TS-14-01 to 15, DoD | yiiipunn APPROVED (#111) |
| RED | `166804a` | Tests only: `server/tests/asset-create.test.ts`, `asset-create-unit.test.ts`, `client/tests/asset-create.test.tsx`, `e2e/tests/11-asset-create.spec.ts` | Server: **13 failed, 14 passed** (27), and the unit file fails to import `asset-create.js`. Client: **4 failed, 1 passed** (5). |
| GREEN | `95efa1e` | `server/src/asset-create.ts` (`assetInput`, `createAsset`), route in `domain.ts`, `client/src/components/AssetCreate.tsx`, `App.tsx` `createAsset`, styles | Server **238/238** (25 files); server build, client lint and client build exit 0. Client: 126/127 in the first full run (see below). |
| Test robustness | `9941aad` | A longer first-render wait in FEAT-04 TS-04R-12; no assertion changed | Client **127/127** (15 files); server **238/238** again |

**RED server image.** The test image typechecks `src` and the tests while it builds, so a test-only commit that imports a missing module can't build. RED therefore ran in an image built from the RED parent `b392452`, whose `server/src` is identical to `166804a` (`git diff b392452 166804a -- server/src` is empty), with the new test files mounted in. The log header says so.

**What failed in RED, and what passed:**
- **RED failures:**
  - TS-14-01: the 201 body is the raw row, including `retiredAt`;
  - TS-14-03 and TS-14-08: `CONFLICT` instead of `ASSET_ID_TAKEN`;
  - TS-14-04: lower case, a space, `_`, a double or trailing hyphen, under 3 or over 40 characters, and an unknown key were all accepted with 201;
  - TS-14-05: only the first invalid field was reported;
  - TS-14-06 (r1.1): a padded 200-character name was rejected, because the length was checked before trimming;
  - the unit file fails to import;
  - client TS-14-11 and TS-14-12: there was no form.
- **Passes (PRES, as the contract classes them):**
  - TS-14-02: catalog listing;
  - TS-14-04: missing, blank, over-length and non-string fields, plus the array body (already 400);
  - TS-14-06: plain boundaries;
  - TS-14-07: borrower 403, anonymous 401, Origin and CSRF;
  - TS-14-09: cross-feature request and checkout, with an unassigned custodian getting 404;
  - client TS-14-13: borrowers see no form.

**One GREEN client failure, disclosed.** In the first full client run on `95efa1e`, FEAT-04 TS-04R-12 (the first test in `loan-return.test.tsx`) failed with `Unable to find role="button" and name "Return Camera, CAM-01"` at the 1 s `findByRole` default ([run1 log](feat07-asset-create-green-client-run1.log)). The same file then passed 3/3 alone, and the full suite passed 127/127. The new Add equipment panel makes the cold first render of the dashboard slightly longer. `9941aad` gives that one lookup 5 s and changes no assertion. Its full-suite run is the GREEN client log.

## Review on #118: RED, then GREEN

yiiipunn requested changes on `e381ad8`: F-01 to F-04 blocking, F-05 and F-06 should-fix. All of them are fixed test-first, with the history kept.

| Step | Commit | What | Result |
| --- | --- | --- | --- |
| RED | `46b6ed8` | Tests only: F-01 own `"__proto__"` key in raw JSON (API and unit); F-04 assignment tied to the 201 caller; F-05 no-write checked on the submitted ID; F-06 wrong CSRF, JSON primitive, client 403/401. F-02/F-03: the restart script rewritten (portable, owns its resources, asserts every step) | Server: **2 failed, 49 passed** (the two F-01 tests: `expected 201 to be 400`). Client: 7/7 passed. The F-04/F-05/F-06 tests pass on the existing code: they strengthen the assertions, so they are characterization, not RED. |
| GREEN | `6ded3df` | `assetInput` uses a null-prototype accumulator and defines unknown keys as own properties | Server **240/240**; client **129/129**; server build, client lint and client build exit 0 ([server](feat07-asset-create-r2-green-server.log), [client](feat07-asset-create-r2-green-client.log), [static](feat07-asset-create-r2-green-static.log)) |
| Restart script | this commit | The health URL fixed to `/api/health` | TS-14-14 **PASS** with every step asserted ([log](feat07-restart-readback.log)) |

**F-03 confirmed.** Before the path fix, the new script failed twice with "API did not become healthy". That shows it can fail, and it also shows the first script's health check (`/health`) never actually passed: that script slept through its loop and carried on. The first run's log is kept as [run1](feat07-restart-readback-run1.log), marked historical.

**Not re-run after `6ded3df`:** the default Playwright suite. The last local run was 96 passed / 2 skipped at `9941aad` (yiiipunn's re-run at `e381ad8`: the same). `6ded3df` changes only `assetInput`'s error accumulator, which spec 11 exercises through the same 400 path. CI runs "Build, test and Docker smoke" and spec 09 on the new head.

## Verification

| Check | Result | Log |
| --- | --- | --- |
| Server suite at `9941aad` | 25 files, **238 passed**, 0 failed | [feat07-asset-create-green-server.log](feat07-asset-create-green-server.log) |
| Client suite at `9941aad` | 15 files, **127 passed**, 0 failed | [feat07-asset-create-green-client.log](feat07-asset-create-green-client.log) |
| Server build, client lint, client build | all exit 0 | [feat07-asset-create-green-static.log](feat07-asset-create-green-static.log) |
| Default Playwright suite (Edge, fresh e2e DB), specs 00–08 and 11 | **96 passed, 2 skipped** (the spec 08 recordings, by design). Spec 11 TS-14-15: 3/3 | [feat07-asset-create-green-e2e.log](feat07-asset-create-green-e2e.log) |
| TS-14-14 restart readback (system, fresh PostgreSQL 17, real API process) | **PASS**: created 201 → read back → API process stopped and started → read back unchanged and available → same ID 409 `ASSET_ID_TAKEN` | [feat07-restart-readback.log](feat07-restart-readback.log), [script](feat07-restart-readback.sh) |

Two earlier attempts of the restart script failed before testing anything: Prisma client not generated, then a stale API process from the first attempt still on port 3114. Neither is a product result. The run above is the first complete one.

**Spec 09** (quota, separate config) is run by CI ("Spec 09 quota journeys") on this PR. **Spec 10** (Sprint 2 return journey, #114) isn't on this branch yet, and runs here after #114 is merged and synced.

## AC to executed test

| AC | Test (STS) | Level | Result at `9941aad` |
| --- | --- | --- | --- |
| AC-14-1 create, DTO, trimmed row, creator assignment | TS-14-01, TS-14-06 | API/DB | PASS |
| AC-14-2 listed as available, survives restart | TS-14-02, TS-14-14 | API/DB, system | PASS |
| AC-14-3 duplicate, including a retired asset's ID: 409 `ASSET_ID_TAKEN` | TS-14-03 | API/DB | PASS |
| AC-14-4 every invalid field reported, nothing written | TS-14-04, TS-14-05, TS-14-10 | API/DB, unit | PASS |
| AC-14-5 borrower 403, anonymous 401, Origin and CSRF 403 | TS-14-07 | API/DB | PASS |
| AC-14-6 concurrent same ID: one 201, one 409 | TS-14-08 | API/DB | PASS |
| AC-14-7 request → checkout by creator; unassigned custodian 404 | TS-14-09, TS-14-15 | API/DB, E2E | PASS |
| AC-14-8 UI form, field messages, borrower sees none | TS-14-11, TS-14-12, TS-14-13, TS-14-15 | Client, E2E | PASS |

## Not done in this change

- **Production verification** (DoD): needs the plan approved in #105, because a created asset can't be deleted. It is not done.
- **OQ-02** (creator assignment) is still open. FR-14 implements the proposed SDS treatment (contract r1.1).
