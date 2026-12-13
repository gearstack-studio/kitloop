# Playwright default config: "Error: read ECONNRESET" before any test (diagnosis on R 4531801, 2026-12-06)

Runs 31 (15:15) and 43 (15:20) of the default config stopped about 20 s after start with `Error: read ECONNRESET`
and 0 tests run. The quota config passed in the same session (32: 7/7 at 15:16; re-run 7/7 at ~15:23).
Diagnostic runs of one spec (`tests/01-auth-catalog.spec.ts`), default config, interactive, output not saved
except as summarised here:

| # | Time (ICT) | E2E_DB_NAME | API/web port | Result |
|---|---|---|---|---|
| 1 | 15:21:30 | kitloop_e2e_final_dbg | 3184/5284 (DEBUG=pw:webserver) | ECONNRESET |
| 2 | 15:21:46 | kitloop_e2e_final_dbg | 3184/5284 (DEBUG=pw:webserver) | ECONNRESET. API logged "KitLoop listening on port 3184", /health 200, Vite ready, then the reset ~5 s later with no API error output |
| 3 | ~15:22 | kitloop_e2e_final_dbg | 3172/5272 | ECONNRESET |
| 4 | ~15:23 | (quota config) | 3101/5175 | 7 passed |
| 5 | ~15:24 | kitloop_e2e_quota | 3101/5175 | 3 passed |
| 6 | ~15:24 | kitloop_e2e_final_dbg | 3101/5175 | ECONNRESET |
| 7 | ~15:25 | kitloop_e2e_quota | 3172/5272 | ECONNRESET |
| 8 | 15:25:55 | kitloop_e2e_final_dbg2 | 3172/5272, port listener sampled every 0.4 s | 3 passed (listener: only the API, `0.0.0.0:3172`, node) |

Facts established:
- The failing step is the global-setup isolation probe (`support/global-setup.ts` step 5, `http.request` to
  `localhost:<API_PORT>` POST /api/auth/login). It is the only network call before tests start.
- The API binds `0.0.0.0` (IPv4 only, `server/src/index.ts`); the probe resolves `localhost`.
- With no server running, every port tried refuses on both 127.0.0.1 and [::1] (curl rc 7): nothing else listens.
- The same API started by hand (port 3195, test database) answered three logins with 401 in ~0.3 s each.
- Neither the database name nor the port decides the outcome (runs 5-8). It is intermittent.
- e2e/ is unchanged since 9e5cf09, where the same suite passed (119 passed, 2 skipped) on 2026-12-05.
Not established: the cause. The host runs an endpoint-security agent (rsEngineSvc, rsEDRSvc) that inspects local
connections, and available memory was 0.8-2.3 GB; either could reset a local connection. Neither is proven.
No test, timeout, configuration or code was changed.
