# Independent local regression on the final release R = `4531801` (L-R)

Issue #127 (Part C, RTM final results) and cross-check for #128 (Part D). Run by yiiipunn (AI-assisted, Claude Code) on 2026-12-06, 15:12–15:36 ICT. This is the **second, independent** run. DEV4952's Part D run on R (#128, `part-d-release-qa.md` §3) is the release record. This run is local only: it says nothing about the deployed service, which was still `e7c8401` while the R deploy waited for approval.

- **Commit:** `45318014f990ac3f82e51db416c13c88e0a0b7af` (R, `main`, merge of #139), in a clean detached worktree. Every log header shows `HEAD` and "tracked changes: 0".
- **Environment:** Windows 11, Node v24.19.0, PostgreSQL 17 in a local container on 127.0.0.1:55132, a dedicated test database `kitloop_test_final_r`, and throwaway e2e databases `kitloop_e2e_final_*`. Each log header records the free RAM at the start. It was low throughout (0.6–2.3 GB).
- **Commands:** see `scripts/`. `run.sh` writes the header, the command and the exit code of each step. Nothing in the repository was changed: no test, timeout, threshold or configuration.

## Results

| Check | Log | Result |
| --- | --- | --- |
| Server build | `40-server-build.log` | exit 0 |
| Server suite | `41-server-full.log` | **274/274 passed**, 30 files (128 s) |
| Client suite | `49-client-full-serial.log` (`--no-file-parallelism`) | **154/154 passed**, 19 files. See TS-14-11 below |
| Client lint, client build | `21-client-lint.log`, `22-client-build.log` | exit 0, exit 0 |
| e2e typecheck | `30-e2e-typecheck.log` | exit 0 |
| Playwright default (specs 00–08, 10–15) | `44-playwright-default.log` | **119 passed, 2 skipped** (spec 08 recordings, skipped by design), 0 failed |
| Playwright quota (spec 09) | `32-playwright-quota.log` | **7/7 passed** |
| TS-05R-07 returned-loan restart readback (FR-11, NFR-05) | `51-ts05r07-restart-readback.log` | PASS |
| TS-14-14 asset-create restart readback (FR-14, NFR-05) | `52-ts1414-restart-readback.log` | PASS |
| Sprint 1 journey C-01–C-20 and restart readback R-01–R-03 (FR-01–FR-11, NFR-05) | `53-continuity-journey-restart.log` | **20/20, then 3/3 after an API restart** |
| NFR-02 inspection (ignore rules, tracked env examples) | `50-nfr02-inspection.log` | PASS: only placeholders are tracked; real env files are ignored |

## Disclosures (every failed or invalid attempt is kept)

1. **Invalid first server run (operator error).** `10-server-full.log` (25 files failed to load) and `11-server-build.log` (exit 2) ran before `npx prisma generate`. The README setup lists that step, and I skipped it. `04-server-prisma-generate.log` then generated the client, and runs 40 and 41 are the valid ones.
2. **TS-14-11 timeout in parallel client runs.** In three full client runs with file parallelism (`20`, `42`, `47`), one test, "TS-14-11: posts exactly the four trimmed fields …", timed out at 5.1–5.2 s against Vitest's 5 s default. The other 153 tests passed. The same file passed 7/7 on its own (`46`), where the test took 1.45 s (`48`, verbose). The full suite passed 154/154 with files run one at a time (`49`). CI on the same tree (`49bd0b9`, run 47543810989) passed the file in 1.8 s. The test types about 50 characters into the whole `<App />`, which grew with each Sprint 3 panel. On this loaded machine, a parallel run pushes it past 5 s. This is a timing-margin risk in the test, not a product failure. It is reported to the FR-14 owner on #128 for the defect register.
3. **Playwright default config: intermittent `ECONNRESET` before any test.** Runs `31` and `43` stopped in the global-setup login probe with 0 tests run. See `45-e2e-probe-diagnosis.md`: 8 single-spec diagnostic runs (5 resets, 3 passes), with no fixed port or database name involved. Run `44` then passed in full. The cause is not established. The API binds `0.0.0.0` while the probe uses `localhost`, and the host runs an endpoint-security agent and was low on memory.
4. **Server suite duration.** 128 s, against about 55 s on 5 Dec, because of machine load. No test failed.
