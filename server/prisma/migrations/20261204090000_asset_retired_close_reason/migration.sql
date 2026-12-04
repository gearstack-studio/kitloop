-- FR-15 retire (#125, sprint-3-contracts §2 step 7): retiring an asset declines its PENDING requests with this reason.
-- Additive only: no rows are rewritten. ADD VALUE is allowed inside the migration transaction because the new label
-- is not used in the same transaction (PostgreSQL 12+), as in 20261121090000_request_lifecycle.
--
-- Rollback note: PostgreSQL cannot drop an enum value. Rolling the application back to a release without FR-15 is safe
-- while no row uses ASSET_RETIRED (check: SELECT count(*) FROM "BorrowRequest" WHERE "closeReason" = 'ASSET_RETIRED').
-- If rows exist, keep this migration and roll back the application only: the older client renders an unknown reason as
-- its raw code, and the older server never writes or validates against it (custodian decline reasons are an allowlist).
ALTER TYPE "RequestCloseReason" ADD VALUE IF NOT EXISTS 'ASSET_RETIRED';
