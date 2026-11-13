# Operational Request Workflow

## Storage

The existing `AbsenceRequests` table remains the parent absence/early-leave store. The existing `Leaves` table remains the staff request store and now distinguishes `LEAVE` from `GENERAL_REQUEST`. Attachment metadata is stored in request-specific join tables.

`AbsenceRequests` stores a snapshot of school, academic year, grade, and class context when the request is created. `Leaves` stores requester, status, review, cancellation, and idempotency data. Existing domain tables are reused; no second request database was introduced.

## Application boundary

`OperationalRequestsService` is the shared application service for creation, listing, detail, cancellation, approval, and rejection. The controller exposes separate persona-oriented routes but delegates all state changes to this service.

## Security boundary

- Every route requires authentication, a resolved school context, and the route permission.
- Parent identity comes from the authenticated user and is checked against a school-scoped parent-child link.
- Staff/teacher identity comes from a school-scoped Staff or Teachers row.
- Management lists and transitions are permission-gated and school-scoped.
- Attachment IDs are revalidated against school, uploader, and deletion state.

## Concurrency and retries

Creation checks semantic duplicates inside the transaction. Idempotency keys have partial unique indexes scoped to the requester/school. Approve, reject, and cancel use conditional updates from `PENDING`, so only one competing terminal transition succeeds.

Outbox events and audit records are emitted after successful state changes. Event/audit delivery errors are logged without changing the already-committed request state.

## Canonical routes

| Capability | Route |
|---|---|
| Parent list | `GET /requests/parent` |
| Parent absence | `POST /requests/parent/absence?studentId=...` |
| Parent early leave | `POST /requests/parent/early-leave?studentId=...` |
| Staff list/create | `GET/POST /requests/staff` |
| Management queue | `GET /requests/management` |
| Management decision | `PATCH /requests/management/:id/approve` or `/reject` |

