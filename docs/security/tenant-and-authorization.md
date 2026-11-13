# Tenant Isolation and Authorization

## Scope

This document records the Phase 2 policy confirmed from the backend guards, JWT strategy, Prisma tenant extension, websocket gateways, uploads, and notification jobs. It is an application-enforced boundary; the Prisma schema does not provide database row-level security.

## Effective school policy

`TenantAuthorizationService` is the shared request/socket policy:

- A school user is always scoped to `Users.schoolId`. A request or websocket school value must either be absent or match that value. Conflicts are rejected.
- A company-level operator is currently `Superadmin` or `ITSupport`. A school-scoped REST route or websocket operation requires exactly one explicit school target. Missing or conflicting targets are rejected.
- A non-school-scoped route does not become school-targetable merely because a client sends `schoolId`; conflicting values are still rejected.
- The shared policy validates the shape and provenance of the target. The downstream module remains responsible for confirming that the target school exists and for enforcing any resource-to-school relationship.
- `request.effectiveSchoolId` and the socket school context are the only effective context used by the hardened shared boundaries; matching client values are removed before downstream query handling where applicable.

## Authorization policy

`Superadmin` and `ITSupport` are the only global permission bypass roles. `Admin` and `Manager` must have the required explicit permission. The JWT strategy loads a fresh authorization snapshot for every REST request and rejects missing, inactive, deleted, or token-version-mismatched users. Refresh and logout already use token-version checks; logout invalidates prior tokens by incrementing the version.

The websocket guard uses the configured access-token secret, loads the same fresh snapshot, and applies the token-version/status checks during connection authentication. Attendance also validates its class subscription against the authenticated school.

## Boundary coverage

- REST: global `SchoolScopeGuard` delegates to the shared policy; Prisma extension applies tenant filters to supported `schoolId` models.
- Reports: report modules still contain several local `resolveSchoolScope` implementations. They remain a review area and should migrate incrementally, with report-specific tests.
- Websockets: attendance and transport authenticate connections and use school-scoped context. Transport trip ownership cannot currently be fully verified because the trip service/model is incomplete; arbitrary trip IDs within the same school remain a risk.
- Uploads: hard delete now requires the effective school and rejects a cross-school upload. Uploads are excluded from the generic Prisma tenant extension, so other upload operations require explicit review.
- Queues: notification creation and delivery resolve the recipient and school together, reject inactive/deleted users and school mismatches, and carry `schoolId` in delivery jobs. Outbox and other processors still require module-by-module review.

## Known risks and constraints

- Nullable `schoolId` is valid for company-level users and some platform/history models. It is unsafe for school-owned records unless the flow explicitly defines a platform scope.
- Models excluded from the Prisma extension—including uploads, outbox, messages, rate limits, templates, and module configuration—must use explicit filters.
- Raw SQL, report queries, and background jobs can bypass the Prisma extension and need dedicated isolation tests.
- No database-level same-school foreign-key constraint was established for all related entities; services must validate relationships.
- Permission changes now take effect on the next authenticated request, at the cost of a database snapshot lookup per request. Caches or long-lived workers must not retain stale authorization state.

## Related review matrix

See [authorization-test-matrix.md](./authorization-test-matrix.md) for expected allow/reject cases and current automated coverage.
