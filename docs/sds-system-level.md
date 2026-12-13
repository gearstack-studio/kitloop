# KitLoop System-Level Software Design Specification

**Status:** Proposed design; review by both team members pending.

**Baseline:** `sprint-1-staging` revision `881c4d6`, 2026-11-02.

**Requirements:** [SRS](srs.md), [Feature Inventory](feature-inventory.md), and [Requirements Traceability Matrix (RTM)](traceability-matrix.md).

**CR-01 proposed revision (Lab 7, contract r4, draft; DC-1 option K2a, pending-request quota only; [Issue #78](https://github.com/gearstack-studio/kitloop/issues/78); base `e5ed70d`):** This revision adds borrowing-quota design to §3 (contract row), §4 (invariant), §5.3.1 (submission transaction, read strategy, activation), §5.4 (checkout effect), §6 (access matrix) and §8 (alignment). Additions are marked **[CR-01 r4, proposed]**. The r1–r3 combined-limit design is superseded ([impact analysis §21](labs/lab-07/CR-01-impact-analysis.md#21-superseded-and-deferred-record-r1r3)). Review: **PENDING** (DEV4952, PR #79).

## 1. Purpose, scope, and implementation status

This SDS defines the system architecture, component contracts, data relationships, workflows, and security boundaries for the mandatory three-sprint product. The SRS controls observable behavior and sprint allocation. This document proposes implementation choices within that scope; it does not claim stakeholder approval or completed implementation.

At the baseline, `client/` contains a React/TypeScript/Vite scaffold. `server/` contains an Express/TypeScript scaffold, a localhost CORS configuration, JSON parsing, and `GET /api/health`, with a health test. Authentication, domain endpoints, Prisma models, database constraints, and transaction behavior described below are planned. They are not present in the baseline. Endpoint names are proposed system contracts to refine in implementation PRs.

The product has Borrower and Custodian roles. Each asset represents one physical copy. A pending request expresses intent without reservation. Custodian checkout changes a request to `CHECKED_OUT` and creates an active loan; return closes that loan. There is no approval stage. Optional features excluded by the SRS, including cancellation, notifications, fines, scanning, and automatic allocation, are not introduced here.

F-04 implementation refinement (2026-11-03): `CHECKED_OUT` replaces the previous request status label `FULFILLED` through an in-place enum migration. Loan DTOs expose `ACTIVE` or `RETURNED` derived from `returnedAt`; no independently editable loan-status column is introduced. Checkout now implements asset-then-request row locking and a server checkout timestamp, with due-date validation after lock acquisition. Historical contracts/evidence retain their original terminology; the [F-04 contract](sprints/sprint-1/FEAT-04-custodian-checkout.md) describes the current interface and coordinated deployment.

## 2. Architecture and deployment boundaries

Use a layered **modular monolith**: one React web client, one Express API process containing domain modules, and one PostgreSQL database accessed through Prisma. A two-person team can implement and test custody changes in one database transaction without distributed coordination. Modules have distinct responsibilities but share the same deployment and transaction boundary.

```mermaid
flowchart TB
    subgraph Untrusted[Browser boundary - untrusted client]
        B[Borrower interface]
        C[Custodian interface]
        H[HTTP client and session UI state]
        B --> H
        C --> H
    end
    subgraph Server[Trusted application boundary - Express API]
        G[Routes, validation, authentication and authorization]
        A[Authentication and session service]
        I[Inventory service: catalog, availability, administration]
        R[Request service: submission and scoped views]
        L[Loan service: checkout, return and loan views]
        S[Reporting service: scoped inventory counts]
        P[Persistence layer: Prisma and transaction context]
        G --> A
        G --> I
        G --> R
        G --> L
        G --> S
        A --> P
        I --> P
        R --> P
        L --> P
        S --> P
    end
    subgraph Storage[Private persistence boundary]
        DB[(PostgreSQL: users, sessions, authority, assets, requests, loans)]
    end
    H -->|HTTPS JSON and session cookie| G
    G -->|JSON responses and safe errors| H
    P -->|Parameterized queries and atomic transactions| DB
    DB -->|Rows and constraint outcomes| P
```

Arrows show logical calls and data flow, not separate microservices. Server responses carry only authorized DTO fields. The browser never connects to PostgreSQL or receives database credentials. For production, propose a single public origin serving the built client and forwarding `/api` to Express over HTTPS. Static serving/reverse proxy and hosting are deployment choices pending SRS OQ-05. Local development retains Vite on port 5173 and Express on port 3000 with an explicit development origin allowlist.

Controllers parse input and serialize responses; services enforce domain policy; persistence functions accept the current transaction context. A service must not commit independently inside a checkout/return transaction. Shared availability and scope predicates are reused by catalog, checkout, retirement, and reporting so these views cannot implement competing definitions.

## 3. Components, responsibilities, and interfaces

| Component | Responsibilities | Inputs and outputs / collaborators | Feature ownership |
| --- | --- | --- | --- |
| Borrower interface | Sign-in/logout, catalog, request submission, personal requests and loans, due/overdue presentation. | Calls public JSON contracts using the current session; renders server state and validation/conflict messages. | FEAT-01, FEAT-02, FEAT-03, FEAT-05 |
| Custodian interface | Scoped pending queue, physical checkout/return forms, asset maintenance, inventory summary. | Sends request/loan/asset identifiers and due date; refreshes affected views after committed mutations. | FEAT-01, FEAT-03, FEAT-04, FEAT-06, FEAT-07 |
| API boundary | Route dispatch, schema validation, session/role checks, safe error mapping. | Validated DTO and server-derived principal into services; sanitized JSON out. Does not trust client identity/role fields. | Cross-cutting |
| Authentication and RBAC | Verify seeded credentials, create/revoke sessions, resolve current user and role; shared ownership/scope checks. | User/session persistence; principal `{ userId, role }`; domain services additionally enforce record-level authority. | FEAT-01 |
| Inventory service | Catalog/search/filter, canonical availability, unique asset creation, detail changes, safe retirement. | Asset and active-loan queries; authorized inventory scope for writes; supplies reusable availability predicate. | FEAT-02, FEAT-07 |
| Request service | Submit pending requests, personal request views, custodian pending queue. | Principal and Asset ID; stores server-derived requester/time; reads asset state; never creates loans. | FEAT-03 |
| Loan service | Transactional checkout/return, loan persistence and personal loan views, derived overdue status. | Principal, request/loan ID, due date; inventory and request persistence in the same transaction. | FEAT-04, FEAT-05 |
| Reporting service | Count authorized assets by the same state predicates used by the catalog. | Scoped aggregate query; returns total, available, checkedOut, retired counts. | FEAT-06 |
| Persistence layer | Prisma queries, transaction context, migrations, synthetic seeds, constraint error translation. | PostgreSQL only; no browser access; returns domain data rather than raw database errors. | All features |

### Proposed HTTP contracts

All paths are under `/api`. JSON uses explicit response DTOs, ISO 8601 timestamps with timezone, and stable identifiers. List queries apply access scope in the database query. Direct-ID operations repeat ownership/scope checks; list filtering alone is not authorization.

| Method and path | Access / input | Success result | First sprint / FR |
| --- | --- | --- | --- |
| POST `/auth/login` | Seeded username and password; unauthenticated entry point | 200 user identifier/role and new session cookie | 1 / FR-01 |
| POST `/auth/logout` | Authenticated session and CSRF protection | 204, server session revoked and cookie cleared | 1 / FR-02 |
| GET `/auth/me` | Authenticated | 200 current identifier/role | 1 / FR-03 |
| GET `/assets` | Either authenticated role; later search/name/Asset ID and category/availability filters | 200 catalog DTOs with canonical availability | 1 / FR-04, FR-05; 3 / FR-16 |
| POST `/requests` | Borrower; `{ assetId }` | 201 pending request with ID, asset, requester, submission time, status | 1 / FR-06 |
| GET `/requests/mine` | Borrower | 200 own requests with asset/status | 1 / FR-07 |
| GET `/borrowing-quota` **[CR-01 r4, proposed]** | Borrower; no input. Identity from the session; any query parameter → 400 `VALIDATION_ERROR` (OD-05). | 200 `{ pendingRequests, maxPendingRequests, remainingRequestCapacity, canSubmitRequest }`; `Cache-Control: no-store`. 401 unauthenticated; 403 Custodian; 404 `BORROWING_QUOTA_DISABLED` while activation is off. | 1 (CR-01) / FR-07, BR-14 |
| GET `/requests/pending` | Custodian | 200 pending requests joined to authorized assets and necessary requester details | 2 / FR-08 |
| POST `/requests/:requestId/checkout` | Custodian; `{ assetId, dueAt }`; asset must match request | 201 persisted loan and checked-out request reference | 2 / FR-09, FR-10 |
| GET `/loans/mine` | Borrower | 200 own active/returned loan DTOs with applicable timestamps; overdue flag added in Sprint 3 | 2 / FR-11; 3 / FR-13 |
| GET `/loans/active` | Custodian | 200 active loans for authorized assets, with due dates and later overdue flag; supports return selection | 2 / FR-12 support; 3 / FR-13 |
| POST `/loans/:loanId/return` | Custodian | 200 closed loan with return time and refreshed asset availability | 2 / FR-12 |
| POST `/assets` | Custodian; required Asset ID, name, category, description | 201 created asset within creator's seeded authority model | 3 / FR-14 |
| PATCH `/assets/:assetId` | Authorized Custodian; catalog details only | 200 updated asset; identity/custody fields cannot be edited | 3 / FR-15 |
| POST `/assets/:assetId/retire` | Authorized Custodian; no active loan | 200 retired asset, non-borrowable | 3 / FR-15 |
| GET `/inventory/summary` | Custodian | 200 counts for authorized assets only | 3 / FR-17 |
| GET `/health` | Public; no private data | Existing 200 service health response | Existing scaffold; deployment smoke support |

No generic write endpoint can set a loan's return time, request status, borrower, authority, or availability directly. Proposed paths above do not introduce approval, cancellation, assignment administration, or new roles. Custodian active-loan listing is an interface supporting the required return workflow, not a new feature.

Use 400 for malformed/missing input, 401 for absent/ended sessions, 403 for an authenticated wrong role, 404 for missing or inaccessible foreign records, and 409 for state conflicts (unavailable asset, non-pending request, repeated return, duplicate Asset ID, or retirement while loaned). Invalid due dates produce 400. Error bodies use `{ error: { code, message, fields? } }`; unexpected failures use a generic 500 with no SQL, stack trace, credentials, or internal paths. These are proposed conventions for NFR-01–NFR-04. A 409 prompts the UI to refresh state and show the conflict, never silently choose another asset/request. **[CR-01 r4, proposed]** `409 BORROWING_QUOTA_EXCEEDED` is a further state conflict for request submission (BR-14: the borrower already has 2 pending requests). It uses the same envelope without `fields`. After it, the UI also re-reads `GET /borrowing-quota`.

## 4. High-level data model

```mermaid
erDiagram
    USER ||--o{ SESSION : holds
    USER ||--o{ CUSTODIAN_ASSET : manages
    ASSET ||--o{ CUSTODIAN_ASSET : authorized_by
    USER ||--o{ BORROW_REQUEST : submits
    ASSET ||--o{ BORROW_REQUEST : requested_for
    BORROW_REQUEST ||--o| LOAN : results_in
    ASSET ||--o{ LOAN : loan_history
    USER ||--o{ LOAN : borrows
    USER ||--o{ LOAN : checks_out
    USER o|--o{ LOAN : records_return
    USER {
        uuid id PK
        string username UK
        string passwordHash
        enum role
    }
    SESSION {
        string tokenHash PK
        uuid userId FK
        timestamptz expiresAt
    }
    CUSTODIAN_ASSET {
        uuid custodianId PK,FK
        string assetId PK,FK
    }
    ASSET {
        string assetId PK
        string name
        string category
        string description
        timestamptz retiredAt
    }
    BORROW_REQUEST {
        uuid id PK
        uuid borrowerId FK
        string assetId FK
        timestamptz submittedAt
        enum status
    }
    LOAN {
        uuid id PK
        uuid requestId FK,UK
        string assetId FK
        uuid borrowerId FK
        uuid checkoutCustodianId FK
        timestamptz checkedOutAt
        timestamptz dueAt
        timestamptz returnedAt
        uuid returnCustodianId FK
    }
```

Role is one required enum on User: `BORROWER` or `CUSTODIAN`. A separate Role table is unnecessary for two fixed roles. CustodianAsset is a many-to-many authority relation with composite primary key `(custodianId, assetId)`; only Custodian users may receive assignments. BorrowRequest status is `PENDING` or `CHECKED_OUT`. Nullable `retiredAt`, `returnedAt`, and `returnCustodianId` are absent until their corresponding event. A request has zero or one loan; an asset and borrower can each have many historical loans. User foreign keys on Loan have distinct meanings, shown separately above.

Checkout records are represented by Loan's immutable request, asset, borrower, custodian, and checkout/due timestamps. No second checkout table duplicates that event. Return records add the return timestamp and actor to the same loan. Preserve referenced users/assets/requests and loan history rather than hard-deleting them through application endpoints.

### Invariants and derived state

| Invariant | Proposed enforcement |
| --- | --- |
| Asset ID identifies one physical copy | Asset primary key; immutable through catalog editing. Duplicate creation rejected. |
| At most one active loan per asset (BR-02, BR-09) | PostgreSQL partial unique index on `Loan(assetId)` where `returnedAt IS NULL`, installed by a SQL migration. Prisma query checks alone are insufficient. |
| At most one checkout per request | Unique `Loan.requestId`; transactional request transition. |
| Loan refers to the requested asset and borrower (BR-06) | Server derives borrower from the request and verifies supplied asset matches; propose a composite foreign key from Loan `(requestId, assetId, borrowerId)` to a matching unique tuple on BorrowRequest. |
| Valid timestamps (BR-07, BR-11) | Database checks `dueAt > checkedOutAt`, `returnedAt IS NULL OR returnedAt >= checkedOutAt`, and return timestamp/actor nullability together; server validation supplies useful errors. |
| Only a matching pending request becomes `CHECKED_OUT` | Atomic checkout transaction; no standalone status update API. |
| No retirement during active custody | Retirement takes the same asset-row lock as checkout/return and checks for an active loan before writing. |
| Authority belongs to a Custodian | Seed/service validation of role, plus scoped queries on every operation; assignments have no client write interface. |
| **[CR-01 r4, proposed]** No submission is accepted while the borrower's P ≥ 2 (BR-14); loans are not counted | Derived count (no stored counter) read inside the Serializable submission transaction. SSI plus bounded retry prevents write skew between concurrent submissions. Checkout, cancel and decline each lower P. Existing over-limit rows are never rewritten. |

Prisma migrations define ordinary keys/relations. Custom migration SQL supplies the partial index and checks where needed; implementation must verify constraints against PostgreSQL, not only mocked repositories.

Canonical asset state is derived from stored facts: `RETIRED` if `retiredAt` exists, otherwise `CHECKED_OUT` if an active loan exists, otherwise `AVAILABLE`. A valid database state cannot be both retired and actively loaned. Only `AVAILABLE` is borrowable. Do not store an independently editable availability boolean. Catalog reads and checkout use the same predicate; pending requests do not affect it (BR-08, BR-10, BR-13).

Loan state is `ACTIVE` when `returnedAt` is null, otherwise `RETURNED`. Overdue is derived at response time as `returnedAt IS NULL AND serverNow > dueAt`; equality is not overdue (BR-12). Store instants as timezone-aware timestamps and serialize UTC; the client may localize display. A controlled server clock supports boundary tests. No overdue scheduler or additional loan status is required.

Summary counts use the canonical mutually exclusive asset states and the same authorized asset set, in one database query/snapshot: `total = available + checkedOut + retired`. Retired assets remain visible in an authorized inventory report; borrowable catalog results exclude them. Default borrower catalog visibility provisionally shows available and checked-out assets pending OQ-04.

## 5. Main workflows and transaction boundaries

### 5.1 Authentication and authorization

1. Browser submits seeded credentials to login. The server validates input and compares a salted password hash; invalid credentials return a generic error without creating a session.
2. On success, generate a cryptographically random opaque session token; store only its hash with user and expiry in PostgreSQL. Send the token through an HttpOnly session cookie. Rotate the token on sign-in.
3. For each protected call, middleware resolves the session, checks expiry, and obtains identity/role from server records. The service then applies borrower ownership or custodian asset authority. UI navigation is only presentation.
4. Logout deletes the server session and clears the cookie. Reusing the token fails authentication. A changed/revoked role or authority must take effect through fresh server lookups, not trusted stale client role data.

This proposed server-session design provides real logout invalidation for FR-02 without an additional token revocation subsystem. Session expiry duration is an implementation configuration to document and test; it does not decide borrowing duration.

### 5.2 Equipment availability

Catalog query joins assets to active-loan existence and derives canonical state. Sprint 3 search/filter parameters are validated and combined with these predicates. Results include asset identity/details and availability. A displayed available asset may be checked out by another request immediately afterward; checkout must revalidate inside its transaction. Client caches never authorize custody changes.

### 5.3 Borrowing request submission

Authenticate a Borrower and validate Asset ID. Within a short serializable transaction, read the asset and active-loan count and confirm it is borrowable using the canonical predicate. Reject an existing pending request for the same borrower and asset; otherwise insert a pending request with the session user's ID and server submission time, commit, and return it. Retry serialization conflicts a bounded number of times, revalidating all conditions. A PostgreSQL partial unique index on `(borrowerId, assetId)` where status is `PENDING` independently prevents duplicate pending requests. Different borrowers may create distinct pending requests for the same available asset. Do not write a loan, change availability, or enforce a one-pending-request-per-asset uniqueness rule. Personal views query `borrowerId = principal.userId` (FR-06, FR-07; BR-04, BR-10). This is the FEAT-03 implementation refinement; checkout/return locking elsewhere in this SDS remains the proposed custody design.

#### 5.3.1 Borrowing quota in submission [CR-01 r4, proposed]

When activation is on, count P inside the **same** Serializable transaction, after the asset, availability and duplicate checks and before the insert. P is the `BorrowRequest` rows with `borrowerId = principal.id` and status `PENDING`; loans are **not** counted.

If `P ≥ 2`, throw `409 BORROWING_QUOTA_EXCEEDED`. The transaction rolls back and nothing is written.

Precedence, unchanged first: body parse 400/413, 401, 403 role, 403 Origin/CSRF, 400 input, 404, 409 `ASSET_UNAVAILABLE`, 409 `DUPLICATE_REQUEST`, then the quota.

The existing three-attempt retry on `P2034` repeats every check. A loser whose retry sees the committed winner receives `BORROWING_QUOTA_EXCEEDED`; `CONFLICT` means all three attempts aborted.

Contract rules:
1. Every operation that can increase a borrower's P must run at Serializable and evaluate the quota in the same transaction. At `e5ed70d` that is only request submission. Checkout, cancel, decline, auto-decline and reconcile only lower P.
2. Client values are advisory.
3. The limit is a server constant (2), rendered from the DTO.
4. No counter, trigger, lock or migration; `BorrowRequest_borrowerId_idx` exists.

**Read endpoint.** `GET /borrowing-quota` evaluates in this order: 401 → 403 role → 404 `BORROWING_QUOTA_DISABLED` → 400 query parameters → 200. It runs **one** `COUNT(*)` statement, using the same function as submission. A single statement already reads one snapshot at Read Committed, so the r3 two-query `RepeatableRead` transaction is no longer needed (OD-12). The result is advisory.

**Controlled activation.** `BORROWING_QUOTA` is `disabled` by default, or `enabled`. Startup refuses `enabled` unless `REQUEST_LIFECYCLE_WRITES=enabled`, so cancel and decline are always available as recovery paths. With lifecycle writes on, every blocked borrower can recover by cancelling their own request, so no lockout state exists.

Production activation waits for the verified lifecycle rollout (#83, release gate RG-01). FR-12 return is **not** a prerequisite. While activation is off, submission is identical to the pre-CR-01 contract and `features.borrowingQuota` is `false`.

A phase 2 → phase 1 rollback must disable the quota in the same deploy; otherwise the new revision fails startup and does not receive traffic. Plan, gates and deployment procedure: [impact analysis §20](labs/lab-07/CR-01-impact-analysis.md#20-recovery-activation-and-release-l7a-ev11-l7a-ev13-l7a-ev14).

### 5.4 Checkout and loan creation

```mermaid
sequenceDiagram
    actor C as Authorized Custodian
    participant UI as Custodian UI
    participant API as API and Loan Service
    participant DB as PostgreSQL transaction
    C->>UI: Confirm handoff, request, asset and due date
    UI->>API: POST request checkout
    API->>API: Validate session, role and input
    API->>DB: Begin; lock asset, then request
    API->>DB: Recheck authority, availability and pending request match
    alt Valid transition
        API->>DB: Insert loan and set request CHECKED_OUT
        API->>DB: Commit
        API-->>UI: 201 loan and checked-out request
    else Conflict or validation failure
        API->>DB: Roll back
        API-->>UI: Safe error; no partial transition
    end
```

The service first resolves the request's asset without treating the initial read as authorization, then locks that asset row and the request row in a consistent order. In the transaction it rechecks current custodian authority, pending request status, matching supplied Asset ID, non-retired available state, and `dueAt > checkedOutAt` using server time. Borrower and request references come from persisted request data. Insert the loan and change request status to CHECKED_OUT in the same transaction. Commit before sending success.

All custody/retirement operations lock the asset first; concurrent attempts for the same asset serialize. The second checkout sees an active loan and receives 409; its request remains pending. The partial unique index is a final guard against duplicate active loans even if a code path misses the lock. Known uniqueness/serialization conflicts are translated safely; any failure rolls back both loan and request changes (BR-01, BR-02, BR-05, BR-06, BR-08, BR-09, BR-11; NFR-05, NFR-06). No automatic retry may select another request or duplicate a successful checkout.

**[CR-01 r4, proposed]** Checkout does not evaluate the borrowing quota and is never rejected with `BORROWING_QUOTA_EXCEEDED`, including for borrowers whose existing records exceed BR-14. It changes exactly one `PENDING` request to `CHECKED_OUT`, so the request owner's P **decreases by one** and capacity is restored. The new active loan does not count toward the quota. When lifecycle writes are enabled, the auto-decline of competing requests also lowers each affected borrower's P. A failed checkout changes nothing.

### 5.5 Return and availability update

Resolve the loan's immutable Asset ID; begin a transaction, lock asset then loan, and recheck the Custodian's authority and that `returnedAt` is null. Set server return time and returning custodian exactly once. Commit, then return the closed loan and recomputed asset state. No active loan remains, so the non-retired asset is available without a separate availability write. A repeated return receives 409 and preserves the original return timestamp. Failure leaves the loan active and availability unchanged. Borrowers cannot return equipment through their API role (BR-03, BR-05, BR-07, BR-08).

### 5.6 Inventory maintenance, loan views, and reporting

An authorized asset-create transaction inserts catalog details and the creator's CustodianAsset assignment together. This is a proposed demo treatment of OQ-02, subject to the department owner's decision; it does not let the creator assign other existing assets. Editing checks authority and accepts catalog fields only. Retirement locks the asset and rejects active loans before setting `retiredAt`; reactivation is outside the defined API.

Borrower loan views always filter by the signed-in borrower. Custodian active-loan and request views join authority before projection of requester details. Sprint 3 adds due/overdue presentation and computes inventory summaries from the scoped canonical state query. These reads do not mutate custody or request state.

## 6. Security boundaries and access matrix

| Capability | Unauthenticated | Borrower | Custodian |
| --- | --- | --- | --- |
| Health / credential submission | Allowed | Allowed | Allowed |
| Current identity / logout | Denied | Own session | Own session |
| Catalog / search | Denied (proposed authenticated catalog) | Catalog policy above | Catalog policy above |
| Submit request | Denied | As self only | Denied |
| Personal requests / loans | Denied | Own records only | Denied borrower endpoints |
| Own borrowing quota **[CR-01 r4, proposed]** | Denied (401) | Own quota only; any query parameter → 400 | Denied (403) |
| Pending queue / active-loan management views | Denied | Denied | Authorized assets only |
| Checkout / return | Denied | Denied | Authorized assets only |
| Create / edit / retire inventory | Denied | Denied | Creator assignment on create; authorized assets on edit/retire |
| Inventory summary | Denied | Denied | Authorized assets only |

The shared catalog is an intentional discovery projection for both authenticated roles. Custodian management views, requester details, mutations, and reports are restricted to authorized assets (BR-05). Confirm this catalog-versus-management interpretation during OQ-02 review; no private borrowing details belong in catalog DTOs.

Treat the browser, route parameters, JSON, and query strings as untrusted. Reject attempts to supply role, borrower identity, custody state, return time, or authority through write payloads. Validate required fields, lengths, identifiers, and timestamps at the API boundary. Use parameterized persistence queries and explicit response field allowlists. Return 404 for inaccessible record IDs to avoid disclosing another user's records; authentication and role failures remain 401/403.

Production cookies use `HttpOnly`, `Secure`, and `SameSite=Lax`; state-changing authenticated requests require an anti-CSRF token bound to the session and trusted-origin validation. The login boundary also validates origin. SameSite/CORS alone are not authorization. Local cookie/CORS settings must explicitly support the two development origins with credentials, and production must allow only the intended origin. The baseline CORS scaffold is not evidence that this is implemented.

Keep database connection strings and authentication configuration in ignored environment files; provide placeholder examples without real secrets. Only the API receives database credentials. Use a restricted runtime database account and a separate migration capability where supported. Log operational IDs and outcomes without credentials/session tokens/passwords; client errors contain no database internals. Seed only synthetic equipment and demo users with hashed passwords (NFR-01–NFR-04).

## 7. Architectural decisions, assumptions, and constraints

| Decision | Rationale and consequence |
| --- | --- |
| One API deployment with domain modules | Fits the two-person, three-sprint constraint and permits local ACID transactions; no queues, microservices, or distributed locks are required. |
| PostgreSQL with Prisma | Follows the SRS stack. Transaction tests and custom SQL constraints must run on PostgreSQL; an in-memory substitute cannot demonstrate concurrency correctness. |
| Derived availability and overdue | Prevents duplicate editable state; all readers and mutations share definitions and server time. |
| Opaque revocable server sessions | Supports logout and server-derived roles; requires session persistence and cookie/CSRF configuration. |
| Asset locks plus database constraints | Serializes custody/retirement changes and independently prevents duplicate active loans. Keep transactions short and acquire asset before request/loan. |
| Explicit seeded asset authority | Implements the provisional OQ-02 treatment; no assignment-management UI or new administrator role is assumed. |
| Preserve loan/request history | Maintains asset/request/borrower/custodian traceability; catalog editing cannot rewrite custody evidence. |
| No separate approval or reservation | Preserves AD-03/AD-04 and allows competing pending requests. Only successful checkout chooses a borrower. |

SRS AD-01–AD-07 remain in force. OQ-01 (loan period) remains with the department owner/instructor: accept only a future due date until policy is agreed before Sprint 2 acceptance. OQ-02 (authority model) remains with the department owner/project team: review seeded assignment and creator assignment before Sprint 2 authorization acceptance. OQ-03 does not add cancellation/expiration. Resolve OQ-04's retired catalog display policy before Sprint 3 search acceptance and OQ-05's hosting/evidence requirements before deployment verification. No hosting provider, production load target, backup service, or instructor approval is assumed.

Deployment work must document actual prerequisites, environment examples, migration/seed, build/start, and test commands. Apply reviewed migrations before starting the dependent API version, keep the database private, and record a clean-checkout reproduction and deployed smoke path. This SDS does not claim the baseline server build script produces a runnable deployment artifact; implementation must supply and verify the start/build arrangement (NFR-07, NFR-08).

## 8. Requirement alignment and verification plan

| Feature | Design coverage | FR | Principal BR | First verification |
| --- | --- | --- | --- | --- |
| FEAT-01 | Authentication/session service, API boundary, access matrix | FR-01, FR-02, FR-03 | BR-03, BR-04, BR-05 | Sprint 1; extend with later operations |
| FEAT-02 | Inventory service, derived availability, catalog contract | FR-04, FR-05, FR-16 | BR-08, BR-13 | Sprint 1 catalog; Sprint 3 search |
| FEAT-03 | Request service, request workflow, scoped views | FR-06, FR-07, FR-08 | BR-03, BR-04, BR-05, BR-06, BR-10, BR-13; **BR-14 [CR-01 r4, proposed]** | Sprint 1 submission/personal view; Sprint 2 queue; CR-01 quota as Lab 7 maintenance |
| FEAT-04 | Loan service, asset locks, atomic checkout/return, constraints | FR-09, FR-10, FR-12 | BR-01, BR-02, BR-03, BR-05, BR-06, BR-07, BR-08, BR-09, BR-11, BR-13 | Sprint 2 |
| FEAT-05 | Loan views, derived due/overdue, ownership queries | FR-11, FR-13 | BR-03, BR-04, BR-12 | Sprint 2 loan view; Sprint 3 overdue |
| FEAT-06 | Scoped single-snapshot aggregate query | FR-17 | BR-03, BR-05, BR-08, BR-13 | Sprint 3 |
| FEAT-07 | Inventory creation/edit/retirement, authority and locks | FR-14, FR-15 | BR-02, BR-03, BR-05, BR-13 | Sprint 3 |

The RTM remains the canonical planned test catalog. This design supplies the following implementation/test seams without claiming test execution:

- **Sprint 1:** TC-01–TC-07, TC-18, TC-21–TC-24 verify seeded identity/logout, catalog, request ownership/non-reservation, authentication boundaries, password/config inspection, input validation, and safe internal failures (NFR-01–NFR-04).
- **Sprint 2:** TC-08–TC-12, TC-19, TC-20, TC-25, TC-26 verify scoped custody, concurrent checkout against PostgreSQL, rollback with injected failure, duplicate active-loan constraints, persistence/restart, and clean-checkout reproduction (NFR-05–NFR-07). Repeat earlier security cases on new operations.
- **Sprint 3:** TC-13–TC-17, TC-27, TC-28 verify strict overdue time boundaries, scoped administration/search/summary consistency, deployment smoke, and full BR regression coverage (NFR-08, NFR-09).
- **CR-01 r4 (proposed):** the 19 active cases among CR01-TC01–TC21 in the [CR-01 STS](labs/lab-07/CR-01-STS.md) verify the pending-limit boundaries, no-write rejection, active-loan independence, checkout, cancel, decline and auto-decline recovery, historical over-limit data, concurrent submissions against PostgreSQL, concurrency with lifecycle operations, precedence, isolation, UI states, persistence and controlled activation. TC04 is superseded and TC15 is deferred. TC-06–TC-11, TC-18–TC-21, TC-23 and TC-25 remain regression obligations.

In particular, test simultaneous checkout of different pending requests for one asset, checkout versus retirement, repeated return, foreign request/loan IDs, and failures between related writes. Verify database state after rejection. A rendered UI or health response alone cannot establish these invariants.

## 9. Review and completion record

| Gate | Status | Evidence required |
| --- | --- | --- |
| System design draft | Prepared | This document, architecture/data diagrams, and baseline reference |
| Team member 1 review | Pending | Name, date, PR review URL, and resolved comments |
| Team member 2 review | Pending | Name, date, PR review URL, and resolved comments |
| Reviewed PR | Pending | PR URL, approvals/review records, and merge commit |
| CR-01 r4 design review (§3, §4, §5.3.1, §5.4, §6, §8) | **Done.** DEV4952 approved PR #79 (2026-11-26 21:22 ICT; merge `7519274`); remaining decisions confirmed at 21:48 ICT (impact analysis §16). | PR #79 review; Issue #78 comment 7195363924 |

Both team members should review component boundaries, SRS/feature coverage, scope/ownership enforcement, transaction failure and concurrency behavior, proposed HTTP/session contracts, and provisional policy decisions. Record actual reviews in the PR before marking these gates complete. This draft does not substitute an automated check for teammate review. If a decision changes, update this SDS and the affected SRS, feature inventory, RTM, and implementation plan together.

## Deployed architecture (as built, recorded 2026-11-29 for Deliverable 2)

This section records what Lab 5 built and Lab 7 used. It doesn't change the design sections above.

| Element | As built |
| --- | --- |
| Runtime | One Cloud Run service `kitloop` (project `lab-5-cloud-deployment-514310`, region `asia-southeast1`) serving the API and the built client. Each release is an immutable revision named `kitloop-<sha12>-<timestamp>`. `/api/version` reports the release commit. |
| Database | Cloud SQL PostgreSQL 17, private IP only, reached through the same VPC attachment by the service and by the migration and bootstrap jobs. Credentials are in Secret Manager. Migrations are only the checked-in Prisma migrations (`release.sh migrate`). |
| Images | Built by Cloud Build from the tested source and pushed to Artifact Registry. The service runs an image pinned by digest. |
| CI | `pull-request-ci.yml` ("Build, test and Docker smoke") and `e2e-quota.yml` (spec 09) on PRs into `sprint-1/2/3-staging` and `main` (#110). |
| CD | `deploy.yml` on push to `main`: it re-runs the required build and test, then deploys only when `LAB5_DEPLOY_ENABLED == 'true'` in the `lab5-production` environment. It authenticates by GitHub OIDC Workload Identity Federation to `kitloop-wif-deploy`, with no stored key. It records the serving revision, migrates, deploys the candidate without traffic, checks readiness, routes traffic, verifies health, and rolls traffic back on failure. |
| Feature flags | `lab5-production` variables `KITLOOP_REQUEST_LIFECYCLE_WRITES=enabled` (RG-01) and `KITLOOP_BORROWING_QUOTA=enabled` (CR-01, RG-05). As of 2026-11-29, `LAB5_DEPLOY_ENABLED=false`, so a merge to `main` doesn't deploy until the team enables it for the D2 release (#105). |
| Serving now | `69d4963` (Sprint 1 + CR-01), revision `kitloop-69d4963d21a6-20261128171609` (Part A §3, #85). |

## Final design addendum (prepared 2026-12-04, refreshed 2026-12-06 to the final release, issue #127)

This addendum records the design **as built** in the final release **R = `4531801`** (`main`, merge of release PR #139, 2026-12-06; its tree equals `sprint-3-staging` `49bd0b9`). It was first prepared at `93c0964` and refreshed at `1fe039d` (PR #132 FR-15, PR #133 FR-16). The 2026-12-06 refresh adds what changed in the code between `1fe039d` and R: FR-17 (PR #137, `b1c5ded`) and the #131 bootstrap wait (PR #136, `03e02a3`). PRs #134, #135 and #138 changed documents only. It is taken only from the code, the migrations, the workflows and the existing documents. The sections above stay as the design of record. Where they differ from the code, the difference is listed in F.6. Every item must be re-checked against the final release before this addendum is finalized.

### F.1 Data model as built

The entities in §4 are unchanged. Since §4 was written, the schema (`server/prisma/schema.prisma`; migrations `20261102125822_auth_baseline`, `20261103090000_unique_pending_request`, `20261103100000_checked_out_request_status`, `20261121090000_request_lifecycle`, `20261204090000_asset_retired_close_reason`) has gained:

| Element | As built at R (`4531801`) | Source |
| --- | --- | --- |
| `RequestStatus` | `PENDING`, `CHECKED_OUT`, `DECLINED`, `CANCELLED`, `EXPIRED`. Only `PENDING` is open. `EXPIRED` is reserved: nothing sets it. | schema; migration `20261121090000_request_lifecycle` (UAT-E01, PR #72) |
| `RequestCloseReason` | `ASSET_CHECKED_OUT_TO_ANOTHER_BORROWER` (checkout auto-decline only), `CANCELLED_BY_BORROWER` (borrower cancel only), `EQUIPMENT_UNAVAILABLE`, `BORROWER_NOT_ELIGIBLE`, `DUPLICATE_REQUEST`, `OTHER` (custodian decline reasons). | schema |
| `BorrowRequest.closedAt`, `closeReason`, `closedById` | Set together when a request becomes `DECLINED`, `CANCELLED` or `EXPIRED`, and null otherwise. The check constraint `BorrowRequest_closure_consistent` enforces this. | schema comment; lifecycle migration |
| `Asset.retiredAt` | Nullable timestamp. Set once by `POST /assets/:assetId/retire` (FR-15); a repeated retire is 409 `ASSET_ALREADY_RETIRED` and keeps the first value. Before #132 only fixtures set it. | schema; `asset-maintenance.ts`; `sprint-3-contracts.md` §2 |
| `RequestCloseReason.ASSET_RETIRED` (PR #132) | One new enum value, migration `20261204090000_asset_retired_close_reason`, the only Sprint 3 schema change. A retire declines every `PENDING` request on the asset with this reason. **Rollback** (migration header, corrected after review finding F-01 on #132): the enum value is never dropped. Rolling the application back to a release without FR-15 is safe only while no row uses `ASSET_RETIRED`; after the first retirement the older Prisma client fails with 500 on request reads, so the rollback target must be a build whose schema keeps `ASSET_RETIRED`, or a separately reviewed data step must rewrite those rows first. The header gives the check query. | migration header; review 6189075919, approval 6189981905 |

**Derived state (no stored copies).**
- **Asset state** (`server/src/availability.ts`, `assetState`): `RETIRED` if `retiredAt` is set, otherwise `CHECKED_OUT` if an active loan exists, otherwise `AVAILABLE`. Only `AVAILABLE` is borrowable (`isBorrowable`). Catalog, request submission, checkout and return all use this one function.
- **Loan status:** `ACTIVE` when `returnedAt` is null, otherwise `RETURNED` (`checkout.ts`, `loanDto`).
- **Overdue (FR-13, BR-12), implemented in PR #130:** `isOverdue(loan, now) = returnedAt === null && now > dueAt` (`availability.ts`), using the application clock. Exactly at `dueAt` is not overdue. It is never stored and there is no scheduler. `overdue` appears on `GET /loans/mine`, `GET /loans/active` and `GET /loans/:id`. It also reaches the checkout and return responses through `loanDto`, where it is always `false`. The custodian list is sorted overdue-first, then by `dueAt`, **in the client only**; the API order is unchanged. Known limitation: an open page shows the badge only after the next reload or loan refresh (`sprint-3-contracts.md` §6.1).
- **Quota (BR-14):** P is counted from `PENDING` rows at read time (§5.3.1). No counter is stored.

### F.2 Endpoints as built

All paths are under `/api`. Every domain route runs `requireAuth` first (`domain.ts`), and every write also requires Origin and CSRF (`requireCsrf`).

| Method and path | Role | Status at R (`4531801`) |
| --- | --- | --- |
| `GET /health`, `GET /version`, `GET /ready` | Public | Built (`app.ts`) |
| `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | Login public (Origin check); others authenticated | Built (`auth.ts`) |
| `GET /assets` | Either role | Built. FR-16 optional `q`, `category`, `available` (PR #133, `catalog-search.ts`); unknown, repeated or out-of-range parameters give 400 `VALIDATION_ERROR` with fields |
| `POST /assets` | Custodian | Built (FR-14, PR #118) |
| `PATCH /assets/:assetId` | Custodian | Built; FR-15 all-field validation, response and UI (PR #132) |
| `POST /assets/:assetId/retire` | Custodian | Built (PR #132) |
| `GET /inventory/assets` | Custodian | Built (PR #132, implemented early from contract §4 for the FR-15 inventory panel) |
| `GET /inventory/summary` | Custodian | Built (FR-17, PR #137, `b1c5ded`). Returns `{ total, available, checkedOut, retired }`. It counts the same scoped list that `GET /inventory/assets` returns (`inventorySummary` → `inventoryAssets`, one read), so the counts always agree with the list and `total = available + checkedOut + retired`. Any query parameter gives 400 `VALIDATION_ERROR`. `Cache-Control: no-store` |
| `POST /requests`, `GET /requests/mine`, `GET /borrowing-quota`, `POST /requests/:id/cancel` | Borrower | Built |
| `GET /requests/pending`, `POST /requests/:id/checkout`, `POST /requests/:id/decline` | Custodian | Built |
| `GET /requests/:id`, `GET /loans/:id` | Either role; ownership (borrower) or scope (custodian) checked, else 404 | Built |
| `GET /loans/mine` | Borrower | Built, with `overdue` (#130) |
| `GET /loans/active`, `POST /loans/:id/return` | Custodian | Built; `overdue` on the list (#130) |

### F.3 Access design as built

The §6 matrix still holds, with these additions:

| Capability | Unauthenticated | Borrower | Custodian |
| --- | --- | --- | --- |
| Cancel own pending request | 401 | Own requests only | 403 |
| Decline a pending request | 401 | 403 | Assigned assets only, else 404 |
| Direct read `GET /requests/:id`, `GET /loans/:id` | 401 | Own records, else 404 | Assigned assets, else 404 |
| `overdue` flag | n/a | On own loans only. The borrower key set is FEAT-05 §4 plus `overdue`, with no person names (AC-13-4) | On loans of assigned assets |
| Retire, inventory list (#132) | 401 | 403 | Assigned assets only, else 404; scope re-checked under the asset lock |
| Inventory summary (#137) | 401 | 403 | Assigned assets only. Foreign assets are never counted (TS-17-01) |

Lock order for custody changes is Asset first, then request or loan. Checkout, return and retire all take `Asset FOR UPDATE` and re-check scope under the lock (FEAT-04 TS-04R-19 pattern; PR #132 TS-15-06). A checkout that waited while its asset was retired answers 409 `ASSET_UNAVAILABLE` (review finding F-04 on #132).

### F.4 Deployment as built

The "Deployed architecture" table above remains correct for the platform. Changes since it was written:

| Element | As recorded on 2026-12-04 | Source |
| --- | --- | --- |
| Runtime | Cloud Run service `kitloop`, `asia-southeast1`, one image serving the API and the built client | table above; `infra/gcp/README.md` |
| Database | Cloud SQL PostgreSQL 17, private IP, credentials in Secret Manager; migrations applied by the release job (`infra/gcp/release.sh`) | table above |
| CI | `pull-request-ci.yml` on PRs into `sprint-1/2/3-staging` and `main`: offline checks of the GCP release tooling and the WIF trust policy, builds, server and client suites, Docker Compose smoke. `e2e-quota.yml`: spec 09 only. **The default Playwright suite (specs 00–08, 10–15) is not run in CI.** | workflow files |
| CD | `deploy.yml` on push to `main`; the release job runs only when `LAB5_DEPLOY_ENABLED == 'true'`; GitHub OIDC Workload Identity Federation (`id-token: write`, `vars.LAB5_DEPLOY_WIF_PROVIDER`), no stored key | `.github/workflows/deploy.yml` |
| WIF verification | `wif-auth.yml` (keyless authentication check on `sprint-1-staging` and manual dispatch) and `wif-negative.yml` (untrusted-ref and wrong-audience probes must be rejected) | workflow files |
| Serving (last record) | `e7c8401` (`d2-candidate`), revision `kitloop-e7c84019cfed-20261129155535`, deployed **manually, same SHA, through Cloud Shell** with `infra/gcp/release.sh` on 2026-11-29 23:01 ICT, because `deploy.yml` run 46273899299 skipped the release job. This replaces "Serving now: `69d4963`" in the table above. **Superseded on 2026-12-06 17:35 ICT** by the final release R, revision `kitloop-45318014f990-20261206103502` (row below); since the same-SHA redeploy of 2026-12-13 10:42 ICT the serving revision is `kitloop-45318014f990-20261213034203`, still R (updated 2026-12-13, review F-01 on #141). | issue #105 comment 7258549147; [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439) |
| Final release | Release PR #139 (`sprint-3-staging` → `main`) merged as R = `4531801` on 2026-12-06. Both members authorized deployment path (a), the workflow, on #128. `LAB5_DEPLOY_ENABLED` was set to `true` before the merge and back to `false` after the deploy. R is deployed: `deploy.yml` run [47614690692](https://github.com/gearstack-studio/kitloop/actions/runs/47614690692) **attempt 3, success**, 2026-12-06 17:35 ICT (DEV4952 approved `lab5-production`), revision `kitloop-45318014f990-20261206103502`, 100% traffic; the workflow's HTTP checks passed (`/`, `/api/health`, `/api/ready` 200; `/api/version` = `45318014f990…`). Tag `v1.0.0-final` (annotated, tag object `74f6a8c`) is on R. On 2026-12-13 R was redeployed with the same SHA (attempt 5, 10:42 ICT, revision `kitloop-45318014f990-20261213034203`, 100% traffic, the same checks passed); `/api/version` still returned R on 2026-12-13 12:09 ICT. Sources: [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439); the job logs of attempts 3 and 5. No comment on #128 records the reason for the 2026-12-13 redeploy. The signed-in post-deploy smoke and the persistence checks are Part D work and were not recorded on #128 as of 2026-12-13 (**TBD**, #128) | [#128 release record](https://github.com/gearstack-studio/kitloop/issues/128#issuecomment-7457834439); `gh run view 47614690692 --attempt 3` and `--attempt 5` |
| Bootstrap wait (#131) | `bootstrap.ts` waits at most 10 s for a pooled connection (`maxWait` 10 s, equal to Prisma's default `pool_timeout`), then a 30 s transaction timeout. Before, Prisma's default 2 s `maxWait` made a concurrent bootstrap on a slow connection fail with P2028 | PR #136, `03e02a3`; `bootstrap.ts` comment |
| FR-15 migration | The final release will carry the first new migration since `69d4963`. Rollback rules are in the migration header (F.1). | migration header |

### F.5 Feature design status

| Feature | Design source | Status at R (`4531801`) |
| --- | --- | --- |
| FR-13 overdue | `sprint-3-contracts.md` §1 | Implemented; in R (#130, `93c0964`) |
| FR-14 create | `FEAT-07-asset-create.md` r1.1 | Implemented; on `main` since `e7c8401` (#118, #122), and in R |
| FR-15 edit/retire | `sprint-3-contracts.md` §2, r1.4 §6.2 | Implemented; in R (#132, `788ccc5`) |
| FR-16 search/filter | `sprint-3-contracts.md` §3, r1.5 §6.3 | Implemented; in R (#133, `1fe039d`) |
| FR-17 summary | `sprint-3-contracts.md` §4, r1.6 §6.4 | Implemented; in R (#137, `b1c5ded`). The list endpoint `GET /inventory/assets` came first, in #132 |

### F.6 Differences between the sections above and the code (not corrected above)

1. §4 says "BorrowRequest status is `PENDING` or `CHECKED_OUT`" and the ER diagram has no close fields. The code has five statuses and the close fields (F.1).
2. §1 and §3 say cancellation is not introduced. Cancel and decline exist (UAT-E01, PR #72), and BR-14 depends on them.
3. §3's contract table has no rows for `/version`, `/ready`, `/requests/:id`, `/requests/:id/cancel`, `/requests/:id/decline`, `/loans/:id`, `/inventory/assets` (F.2).
6. §5's FEAT-06 row says "scoped single-snapshot aggregate query". As built, the summary is computed in the application from one read of the scoped asset list (F.2), not from a SQL aggregate. Both read one snapshot, and the list and the counts cannot disagree.
4. §6 says the catalog is "proposed authenticated". It is authenticated (`domainRouter.use(requireAuth)`).
5. "Deployed architecture" says production serves `69d4963`. Since 2026-11-29 23:01 ICT the last recorded serving commit is `e7c8401` (F.4).
