# Production-Ready SaaS Implementation Plan

Last updated: 2026-03-05
Owner: Backend Team
Status: In Progress

## 1) Goal

Make this backend production-ready as a multi-tenant SaaS platform with:
- Strong tenant isolation
- Secure authn/authz end-to-end (HTTP + WebSocket + jobs)
- Reliable async processing
- Observable operations
- Testable, maintainable architecture

## 2) Definition Of Done (Release Gate)

Release is allowed only when all are true:
- [ ] Security gate passed (no critical/high issues)
- [ ] Tenant isolation gate passed (cross-tenant access blocked)
- [ ] Functional gate passed for all P0/P1 modules
- [ ] Performance gate passed (p95 latency + load test targets)
- [ ] Reliability gate passed (queues, retries, idempotency)
- [ ] Operability gate passed (monitoring, alerts, runbooks)
- [ ] CI gate passed (build + lint + unit + integration + e2e)

## 3) Target Architecture (Clear & Maintainable)

### 3.1 Logical Layers

1. API Layer (Nest controllers, DTO validation, Swagger)
2. Access Control Layer (JWT, roles, permissions, persona, school scope)
3. Domain/Application Layer (services/use-cases, no transport concerns)
4. Data Layer (repositories + Prisma, strict tenant filters)
5. Async Layer (Bull queues, workers, retries, dead-letter handling)
6. Platform Layer (cache, logging, metrics, tracing, config, health checks)

### 3.2 Multi-Tenant Model

- Tenant key: `schoolId`
- Company-level users: `schoolId = null` (Superadmin/ITSupport)
- School-level users: `schoolId != null`
- Every data query in school-scoped flows must include `schoolId`.

### 3.3 Component Boundaries

- Controllers: request/response only.
- Services: business rules.
- Repositories: persistence + query performance.
- Guards/Policies: authorization and scope checks.
- Jobs/Processors: eventual consistency and outbound delivery.

## 4) Key Data Structures

1. `AuthUserContext`
- Fields: `sub`, `schoolId`, `roles[]`, `personas[]`, `activePersona`, `permissions[]`, `tokenVersion`
- Usage: single source of truth for request authorization context.

2. `TenantScopePolicy`
- Input: user context + route metadata + request params/query/body.
- Output: allowed/denied + normalized `effectiveSchoolId`.
- Purpose: enforce consistent tenant scoping centrally.

3. `IdempotencyKey` (new table)
- Fields: `key`, `scope` (`user/school`), `requestHash`, `responseHash`, `expiresAt`, timestamps.
- Purpose: safe retries for write APIs and webhooks.

4. `OutboxEvent` (new table)
- Fields: `id`, `aggregateType`, `aggregateId`, `eventType`, `payload`, `status`, `retryCount`, `nextRetryAt`.
- Purpose: reliable event publishing and notification dispatch.

5. `AuditEvent`
- Fields: `actorId`, `schoolId`, `action`, `resource`, `resourceId`, `oldValues`, `newValues`, `ip`, `userAgent`, timestamp.
- Purpose: compliance and incident investigation.

## 5) Core Algorithms / Runtime Flows

### 5.1 Tenant Scope Resolution Algorithm

1. Read user context from JWT.
2. If route is company-scoped (`schoolScoped=false`), allow by role policy.
3. Else require non-null `schoolId` for school users.
4. Resolve `effectiveSchoolId` from user context (not from arbitrary query params).
5. Validate path/query `schoolId` (if provided) equals `effectiveSchoolId`.
6. Inject `effectiveSchoolId` into service/repository query criteria.
7. Deny on mismatch (403) and audit log the attempt.

### 5.2 Authorization Evaluation

1. JWT validity and tokenVersion checks.
2. Role checks (including company override roles).
3. Persona checks for business context.
4. Permission checks (must contain required permissions).
5. Resource ownership/school scope checks.

### 5.3 Notification Delivery Algorithm (Reliable)

1. Domain action writes business row + outbox event in same transaction.
2. Worker polls outbox and enqueues delivery jobs.
3. Per channel (push/email/sms): retry with exponential backoff + max attempts.
4. On hard failure: move to dead-letter queue and alert.
5. Mark final state for observability and reconciliation.

### 5.4 Cache Invalidation Algorithm

1. On mutation, emit cache invalidation event with tags (`module`, `schoolId`, `entityId`).
2. Invalidate exact keys + tagged aggregates.
3. For fallback, rely on bounded TTL.
4. Monitor cache hit ratio and stale-read incidents.

## 6) Execution Plan (Checklist With Phases)

## Phase 0 - Program Setup (Week 1)
- [ ] Create branch strategy and environments: `dev`, `staging`, `prod`
- [ ] Freeze coding standards and architecture decisions (ADR docs)
- [ ] Align CI pipeline stages and quality gates
- [ ] Create release checklist template and incident template

Acceptance criteria:
- [ ] CI pipeline green on main for baseline
- [ ] Team can deploy to staging on demand

## Phase 1 - Security & Tenant Isolation Hardening (Week 1-2)
- [ ] Enforce `@Auth(...)` on all protected controllers/routes
- [ ] Implement central tenant scope policy middleware/guard
- [ ] Remove weak checks that trust user-supplied `schoolId`
- [ ] Harden WebSocket auth (real JWT validation, no mock auth)
- [ ] Replace raw `Error` throws with explicit HTTP exceptions
- [ ] Remove debug `console.log` in guards and sensitive code paths
- [ ] Add authorization matrix tests (role/persona/permission/scope)

Acceptance criteria:
- [ ] Cross-tenant access test suite passes
- [ ] Security review closes all critical/high findings

## Phase 2 - Reliability & Async Processing (Week 2-3)
- [ ] Implement real notification channel adapters (email/sms/push)
- [ ] Introduce outbox pattern for critical async side effects
- [ ] Add idempotency keys for critical write operations
- [ ] Standardize retry/backoff/dead-letter strategy for queues
- [ ] Add webhook signature validation + replay protection

Acceptance criteria:
- [ ] Failed deliveries retried and observable
- [ ] Duplicate request/webhook handling verified

## Phase 3 - Functional Completion Of P0/P1 Gaps (Week 3-5)
- [x] Replace placeholder logic in student statistics with real queries
- [x] Complete attendance reports aggregation logic
- [x] Complete medical records parent-child authorization checks
- [x] Complete announcements unread/permission logic
- [x] Re-validate transport/notifications edge cases

Acceptance criteria:
- [ ] No P0/P1 endpoint returns placeholder behavior
- [ ] Product acceptance for critical user journeys

## Phase 4 - Performance & Scalability (Week 5-6)
- [ ] Define SLOs (availability, p95 latency, error rate)
- [ ] Add query performance profiling and index tuning
- [ ] Add Redis caching strategy by module (keys, tags, TTLs)
- [ ] Add pagination and bounded limits on all list endpoints
- [ ] Load test critical flows (auth, students, attendance, notifications)

Acceptance criteria:
- [ ] p95 targets achieved in staging load tests
- [ ] No unbounded query paths for hot endpoints

## Phase 5 - Observability & Operations (Week 6-7)
- [ ] Structured logs with correlation/request IDs everywhere
- [ ] Metrics dashboard: API latency, queue lag, DB pool, cache hit ratio
- [ ] Tracing across API -> DB -> queue
- [ ] Health/readiness/liveness probes finalized
- [ ] Alerts with runbooks (on-call actionable)

Acceptance criteria:
- [ ] Mean time to detect and diagnose incidents significantly reduced
- [ ] All critical alerts mapped to runbooks

## Phase 6 - QA, Compliance, Release Readiness (Week 7-8)
- [ ] Fix Jest script compatibility and stabilize test commands
- [ ] Reach target coverage for core modules (unit + integration + e2e)
- [ ] Security testing: dependency scan, SAST, basic DAST
- [ ] Backup/restore drills and migration rollback drills
- [ ] Final go-live checklist and staged rollout plan

Acceptance criteria:
- [ ] All release gates in Section 2 are checked
- [ ] Staging sign-off from engineering + product

## 7) Work Tracking Board

Use this section for live progress updates.

### Current Sprint
- Sprint goal: Security and Tenant Isolation Hardening
- Start date: 2026-03-04
- End date: TBD

### Task Log

| ID | Task | Owner | Status | Started | Completed | Notes |
|---|---|---|---|---|---|---|
| PRD-001 | Enforce `@Auth` on SchoolsController |  | [x] | 2026-03-04 | 2026-03-04 | Added explicit `@Auth` per endpoint in `SchoolsController` with role-based access and company-scope where needed. |
| PRD-002 | Implement central tenant scope policy |  | [x] | 2026-03-04 | 2026-03-04 | `SchoolScopeGuard` hardening completed: blocks company-level tokens on school-scoped endpoints, injects `effectiveSchoolId` into request context, and validates `schoolId` recursively from params/query/body (including nested payloads) against token scope. Authorization matrix coverage implemented at three levels: guard unit tests (`SchoolScopeGuard`, `RoleGuard`, `PersonaGuard`, `PermissionGuard` = 23 passing), composed guard integration (`authorization-matrix.integration.spec.ts` = 6 passing), and real-endpoint integration across core + high-risk modules (`real-endpoints-authz-matrix.integration.spec.ts` = 11 passing; `high-risk-endpoints-authz-matrix.integration.spec.ts` = 9 passing). |
| PRD-003 | Fix WebSocket JWT auth in attendance gateway |  | [x] | 2026-03-04 | 2026-03-04 | Replaced mock auth with JWT verification + socket auth context + school/student subscription access checks. |
| PRD-004 | Replace raw `Error` with HTTP exceptions |  | [x] | 2026-03-04 | 2026-03-04 | Completed migration across runtime source (`src`): replaced generic errors with explicit Nest exceptions or typed errors in modules, database services, shared providers, and security utilities. Only remaining `throw new Error` is inside `archive-prisma.service.ts.disabled` (non-runtime disabled file). |
| PRD-005 | Fix Jest v30 script compatibility |  | [x] | 2026-03-04 | 2026-03-04 | Updated `test:unit` and `test:integration` to `--testPathPatterns`; command now runs. Existing test suites still have independent failures to be fixed. |
| PRD-006 | Remove debug `console.log` from auth guards |  | [x] | 2026-03-04 | 2026-03-04 | Cleaned noisy debug logs from `RoleGuard` to avoid leaking auth context in production logs. |
| PRD-007 | Stabilize integration test runner baseline |  | [x] | 2026-03-04 | 2026-03-04 | Added global Jest compatibility mock for `uuid` ESM in `test/setup.ts` and gated DB-dependent `auth.integration.spec.ts` behind `RUN_DB_INTEGRATION=true`. Validation: `npm run test:integration -- --runInBand` passes baseline integration suites (`26 passed`, DB suite skipped by design in non-provisioned environments). |
| PRD-008 | Phase 2 Slice: Outbox + Idempotency + DLQ wiring (Notifications) |  | [x] | 2026-03-04 | 2026-03-04 | Implemented reliability slice in notifications: Prisma schema definitions for `idempotency_keys` + `outbox_events`, `IdempotencyService` + `OutboxService`, idempotent `send/bulkSend`, outbox-backed delivery enqueueing, and dead-letter handling in `NotificationProcessor`. Added DB migration `prisma/migrations/20260304233000_phase2_outbox_idempotency/migration.sql` (idempotent creation of enums/tables/indexes/FK) and applied it successfully via `prisma migrate deploy` on 2026-03-04. Resolved Prisma engine lock and completed `prisma generate` on 2026-03-04. Added gated integration suite `test/integration/reliability-phase2.integration.spec.ts` (`RUN_RELIABILITY_INTEGRATION=true`) validating Postgres behavior for idempotency replay/conflict and outbox lifecycle. Added runtime queue integration suite `test/integration/reliability-queue-runtime.integration.spec.ts` (`RUN_RELIABILITY_QUEUE_INTEGRATION=true`) validating Redis/Bull delivery flow end-to-end (success => Completed, retry exhaustion => DeadLetter + dead-letter job emission). During validation, fixed production bug in `OutboxService` by casting status updates to enum (`::\"OutboxStatus\"`) and stabilized Prisma query-cache timer lifecycle to avoid open-handle leakage in tests. |
| PRD-009 | Replace student statistics placeholders with real aggregated queries |  | [x] | 2026-03-04 | 2026-03-04 | Completed refactor in `src/modules/students/services/student-statistics.service.ts`: replaced placeholder responses with real query-backed metrics from Attendance, Grades, StudentFees, StudentWallets/WalletTransactions, TeacherNotes, ActivityRegistrations, ParentStudents, and AbsenceRequests. Added ranking query for grade-level peer rank, monthly enrollment metric, dashboard attendance/academic/financial aggregation, pending fees count, and robust numeric normalization helpers. Maintained response contract and cache behavior while removing placeholder data paths. Validation: `npm run build`, `npm run test:integration -- --runInBand`, `RUN_RELIABILITY_INTEGRATION=true npm run test:integration:reliability -- --runInBand`, and `RUN_RELIABILITY_QUEUE_INTEGRATION=true npm run test:integration:reliability:queue -- --runInBand` all pass. |
| PRD-010 | Complete attendance reports aggregation logic with test coverage |  | [x] | 2026-03-04 | 2026-03-04 | Refactored `src/modules/attendance-reports/attendance-reports.service.ts` to replace remaining placeholder behavior with query-backed aggregation for class/school/subject/activity/comparative reports, including grade-wise and weekly trends plus class ranking metrics. Added focused unit suite `src/modules/attendance-reports/attendance-reports.service.spec.ts` covering SchoolOverview, Comparative, SubjectSummary, and ActivitySummary aggregation contracts using Prisma mocks. Validation: `npx jest src/modules/attendance-reports/attendance-reports.service.spec.ts --config=jest.config.ts --runInBand` and `npm run build` pass. |
| PRD-011 | Enforce medical records parent-child authorization checks |  | [x] | 2026-03-04 | 2026-03-04 | Implemented strict parent-child access validation in `src/modules/medicalRecords/medical-records.service.ts` via `assertParentCanAccessChild(parentUserId, childId, schoolId)` with canonical student resolution (`Students.id` or `Students.userId`) and explicit `ForbiddenException` on unlinked access. Updated parent endpoints in `src/modules/medicalRecords/medical-records.controller.ts` to be parent-only (`roles: ['Parent']`), enforce UUID validation, and gate reads through authorization check before fetching records/summary. Added unit test coverage in `src/modules/medicalRecords/medical-records.service.spec.ts` (allow/resolve/deny/not-found paths) and extended high-risk authz matrix in `test/integration/high-risk-endpoints-authz-matrix.integration.spec.ts` for linked-child allow + non-parent deny + unlinked-child deny. Validation: `npx jest src/modules/medicalRecords/medical-records.service.spec.ts --config=jest.config.ts --runInBand`, `npx jest test/integration/high-risk-endpoints-authz-matrix.integration.spec.ts --config=jest.config.ts --runInBand`, and `npm run build` pass. |
| PRD-012 | Complete announcements unread + audience permission logic |  | [x] | 2026-03-05 | 2026-03-05 | Hardened announcement access flow in modern module: `AnnouncementQueryService` now enforces audience visibility (roles/classes/students/parents/gradeLevels with resilient JSON parsing) for `findAll`, `findPinned`, `findUnread`, and `findById`, including explicit `ForbiddenException` on unauthorized read. Updated `AnnouncementController` to pass authenticated user context into query operations and to pass actor context into mutation/workflow paths. Enforced management permission in `AnnouncementService` and workflow transitions in `AnnouncementWorkflowService` so non-privileged users (e.g., Teacher) can only manage their own announcements, while `Superadmin/ITSupport/Admin` retain full school scope. Added focused tests: `src/modules/announcements-events/services/announcement-query.service.spec.ts` (audience access + unread filtering) and `src/modules/announcements-events/services/announcement.service.spec.ts` (owner-only management for non-privileged roles). Validation: `npx jest src/modules/announcements-events/services/announcement-query.service.spec.ts --config=jest.config.ts --runInBand`, `npx jest src/modules/announcements-events/services/announcement.service.spec.ts --config=jest.config.ts --runInBand`, and `npm run build` pass. |
| PRD-013 | Re-validate transport/notifications edge cases |  | [x] | 2026-03-05 | 2026-03-05 | Hardened transport attendance edge behavior in `src/modules/transport/services/bus-attendance.service.ts`: added open-session detection to block duplicate bus check-in, enforced check-out requires active check-in session, and clamped attendance `pending` metric to non-negative values. Hardened notification delivery edge behavior in `src/modules/notifications/services/notification-sender.service.ts`: channel enqueue now gracefully skips email/SMS when recipient contact data is missing, and contact-resolution failures no longer block push delivery path. Added focused tests `src/modules/transport/services/bus-attendance.service.spec.ts` and `src/modules/notifications/services/notification-sender.service.spec.ts` for duplicate session, invalid check-out, non-negative pending, and channel-fallback delivery behavior. Validation: `npx jest src/modules/transport/services/bus-attendance.service.spec.ts --config=jest.config.ts --runInBand`, `npx jest src/modules/notifications/services/notification-sender.service.spec.ts --config=jest.config.ts --runInBand`, and `npm run build` pass. |
| PRD-014 | Phase 4 Slice: Enforce bounded pagination in query services |  | [/] | 2026-03-05 |  | Added defensive pagination normalization in service layer to avoid unbounded/invalid list queries even when DTO constraints are bypassed. Updated `AnnouncementQueryService`, `EventQueryService`, `TransportQueryService`, `NotificationQueryService`, `UserQueryService`, `StudentQueryService`, and `SchoolsService` with `page/limit` normalization (`min page=1`, `min limit=1`, `max limit=100`) across list/comment/unread/RSVP/attendee/template/search endpoints. Added and extended focused unit tests: `src/modules/announcements-events/services/announcement-query.service.spec.ts`, `src/modules/announcements-events/services/event-query.service.spec.ts`, `src/modules/transport/services/transport-query.service.spec.ts`, `src/modules/notifications/services/notification-query.service.spec.ts`, `src/modules/users/services/user-query.service.spec.ts`, `src/modules/students/services/student-query.service.spec.ts`, and `src/modules/schools/schools.service.spec.ts`. Validation: targeted Jest suites for all seven specs passed, and `npm run build` passed on 2026-03-05. |

Status legend:
- `[ ]` Not started
- `[/]` In progress
- `[x]` Done
- `[!]` Blocked

## 8) Update Protocol (Important)

When a task is completed:
1. Mark checkbox from `[ ]` to `[x]`.
2. Add completion date in the task log.
3. Add PR/commit reference in notes.
4. If scope changed, update acceptance criteria in the same phase.

This file is the single source of truth for production-readiness progress.
