# Backend pre-code task card — reusable template

**Task:** 
**Business objective / affected schools:**
**Baseline branch/SHA and git status:**
**Existing checks executed / NOT RUN:**
**Risk class:** P0 / P1 / P2

## User and workflow
- Actors and allowed operations:
- Trigger and normal workflow:
- Correction, failure and retry behavior:
- Expected persisted result and business value:

## Impact tracing
- Controller/routes/DTO/guard metadata:
- Services/repositories and existing abstractions:
- Prisma model/constraints/migrations:
- Outbox/jobs/webhooks/cache/sockets:
- Frontend consumers/reports/other modules:
- Docs/PRD/ADR and known tests:

## Mandatory invariants
- Canonical source of truth:
- School scope and platform operator behavior:
- Allowed/denied role × specific record matrix:
- Child privacy and permitted output fields:
- Business status transitions:
- Database concurrency, locking and unique constraints:
- Transaction boundary and side-effect ordering:
- Idempotency, retry, provider reconciliation:
- Server pagination, indexing and large-data considerations:
- Compatibility, migration and rollback/forward-fix:

## Acceptance plan
- Normal journey and actual result:
- Wrong role/owner/school and nested-ID spoof:
- Duplicate and parallel requests:
- Failure midway, rollback, retry, audit:
- Real database and HTTP/API evidence:
- Relevant frontend end-to-end and reporting correctness:
- Exact commands and expected results:

**Implementation approach:** Minimal safe design; reuse existing module ownership; note alternatives or ADR when needed.

Fill proportionally on small changes. Any high-risk blank must be investigated before implementing the related operation.
