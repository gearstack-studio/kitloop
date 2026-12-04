# #131 bootstrap connection wait: TDD evidence

Issue #131, PR #136, branch `fix/131-bootstrap-maxwait` from `sprint-3-staging` `788ccc5`.
Environment: Windows 11, Node 26.13.1, PostgreSQL 17 (dedicated test database). Every command is run from `server/`.

## Commits
| Step | Commit | Content |
|---|---|---|
| RED | `346af26` | `server/tests/bootstrap.test.ts`: "#131: waits for a busy connection longer than Prisma's 2 s default maxWait". A one-connection pool is held for 3.5 s by another transaction |
| GREEN | `1c8d168` | `server/src/bootstrap.ts`: `maxWait: BOOTSTRAP_MAX_WAIT_MS` (15 s) on the bootstrap transaction |
| Review fix | the commit that adds this README | `BOOTSTRAP_MAX_WAIT_MS` = 10 s, the same as Prisma's default `pool_timeout`, which also ends a pool wait (review F-01 on #136). JSDoc rewritten (F-01, F-02). This README (F-03) |

## Logs (`logs/`)
| Log | Commit | Command | Result |
|---|---|---|---|
| `10-red-bootstrap.log` | `346af26` | `npm test -- tests/bootstrap.test.ts` | 1 failed (P2028 "Unable to start a transaction in the given time"), 6 passed |
| `20-green-bootstrap.log` | `1c8d168` | `npm test -- tests/bootstrap.test.ts` | 7 passed |
| `30-server-full.log` | `1c8d168` | `npm test` | 28 files, 266 passed |
| `31-server-build.log` | `1c8d168` | `npm run build` | exit 0 |
| `40-review-bootstrap.log` | review fix | `npm test -- tests/bootstrap.test.ts` | 7 passed |
| `41-review-server-full.log` | review fix | `npm test` | 28 files, 266 passed |
| `42-review-server-build.log` | review fix | `npm run build` | exit 0 |

## Bound on the wait
Two limits end a wait for a connection: the transaction's `maxWait` (P2028) and the pool's `pool_timeout` (P2024, 10 s by default). The production `DATABASE_URL` (`infra/gcp/prepare.sh`) sets `connection_limit=5` and no `pool_timeout`. Bootstrap therefore waits at most 10 s, and `maxWait` is set to 10 s so the stated bound is the real one. The reviewer measured this on #136: a connection held for 12 s ended with P2024 after 10.0 s. `timeout` (30 s) is a different limit: it counts from the start of the transaction.
