# School System Architecture Study Before Complaints

## Scope and conclusion

This document is a read-only architecture study before introducing a Complaints domain. The backend source, Prisma schema, active controllers/services, authorization guards, notification and upload infrastructure, frontend features, API clients, and representative workflows were inspected. No production code, migration, DTO, permission, or database record was changed.

The system is mature enough to add Complaints as a normal school-scoped domain, but it is not a uniformly mature platform. The strongest conventions are tenant authorization, domain-oriented modules, React Query API hooks, and workflow-capable notifications. The main inconsistencies are older controllers with role checks and commented-out permission metadata, mixed response envelopes, and audit logging that is available but not automatically transactional with every business mutation.

Complaints should be integrated into the existing engagement/communication area as a dedicated module. It should reuse the unified `@Auth` decorator, school scope resolution, Prisma, uploads, audit logs, notifications, pagination, and the frontend list/detail/form patterns. It should not be added as a generic message feature or as an isolated standalone application.

## 1. Backend architecture

### Module organization

Backend domains are under `nestjs-school-api-v1/src/modules` and are grouped by broad business area:

- `platform`: auth, schools, users, audit logs, security, dashboard, setup;
- `people`: students, parents, teachers;
- `academics`: years, terms, classes, attendance, grades, exams, timetable, materials;
- `engagement`: activities, announcements/events, messaging, notifications;
- `operations`: finance, wallet, medical records, uploads, transport, NFC, devices, reports.

Most complete modules follow a feature folder containing a module, controller, services, repositories, DTOs, entities, index exports, and tests. New modules are registered through their Nest module and imported by the application module. Naming is generally plural for resource controllers (`activities`, `students`, `parents`) and descriptive for service responsibilities.

### Recommended Complaints location

Place Complaints under:

```text
src/modules/engagement/complaints/
├── complaints.module.ts
├── complaints.controller.ts
├── complaints.service.ts
├── services/
│   ├── complaints-query.service.ts
│   ├── complaints-workflow.service.ts
│   └── complaints-notification.service.ts
├── repositories/
├── dto/
├── entities/
├── docs/
└── __tests__/
```

This location matches the communication and engagement nature of a complaint while keeping workflow, notifications, and school-facing visibility in one domain boundary. If the product later introduces a cross-school case-management function, only the company-level administrative views should be separated; school complaints should remain school-scoped.

## 2. Business-logic patterns

### Controller pattern

Controllers are thin HTTP adapters. They:

- declare route and Swagger metadata;
- receive DTOs, route parameters, current user, and current school;
- apply `@Auth`;
- delegate business work to services;
- return entities or domain response envelopes.

Examples include `medical-records.controller.ts`, `activities.controller.ts`, `fees-finance.controller.ts`, and `student-placement.controller.ts`.

Complaints controllers should not contain transition rules, duplicate checks, notification decisions, or direct Prisma workflows.

### Service pattern

Larger domains separate responsibilities into query, validation, workflow, statistics, enrollment, and repository services. Activities and announcements/events are the clearest examples. Finance and wallet keep transactional mutation logic inside services and use dedicated ledger services.

Complaints should separate:

- command validation and creation;
- list/detail queries with school and audience filters;
- status-transition workflow;
- attachment authorization;
- notification event creation.

No second generic workflow framework is needed. Reuse explicit methods such as `submit`, `assign`, `respond`, `resolve`, `reopen`, and `close` with a small transition map.

### DTO and validation pattern

DTOs live under each feature's `dto` folder and use `class-validator` decorators, `class-transformer`, and Swagger metadata. Query DTOs own pagination, sorting, filters, and date parsing. DTOs must not accept trusted `schoolId` from school users; the effective school comes from authorization context.

### Error handling

Services use Nest exceptions (`BadRequestException`, `ForbiddenException`, `NotFoundException`, `ConflictException`) and allow the global HTTP layer to serialize them. The frontend receives the common HTTP error shape and often displays `response.data.message`, including validation arrays. Complaints should return stable business error messages for invalid transitions, duplicate submissions, missing ownership, and forbidden visibility.

### Transactions

Transactions are used where multiple financial or placement records must remain consistent. A complaint create operation needs a transaction only when it creates multiple required records atomically, such as a complaint, initial history row, and outbox event. Notification delivery itself should not be part of the database transaction; persist an outbox/event record and process delivery asynchronously.

## 3. Authorization and tenant isolation

### Unified authorization

`@Auth()` composes:

1. `JwtAuthGuard`;
2. `RoleGuard`;
3. `PersonaGuard`;
4. `PermissionGuard`;
5. `SchoolScopeGuard`.

The decorator supports roles, personas, permissions, and `schoolScoped`/legacy `requireSchoolAccess`. Current roles include school and company-level operators, teachers, parents, students, and other platform roles. Permissions are represented as named strings and may be checked alongside roles.

Complaints must use permission metadata for the business actions, not role-only ownership assumptions. The exact permission names should be finalized with the existing permission catalog before implementation, for example separate read, create, triage, respond, resolve, reopen, and attachment permissions.

### Tenant resolution

`TenantAuthorizationService` is the request-level source for effective school context. It:

- forces a school user to use the school in the authenticated context;
- rejects conflicting school identifiers;
- requires one explicit target for a company-level operator on a school-scoped route;
- handles websocket school context separately;
- strips validated school query values where appropriate.

Services must still filter every Complaint query by `schoolId` and validate related student, parent, reporter, assignee, and attachment ownership. A valid request guard is not a substitute for record ownership checks.

### Complaint visibility model

The future domain must explicitly distinguish:

- reporter identity;
- subject/student visibility;
- assigned staff visibility;
- school administrators and responders;
- company-level oversight, if approved;
- anonymous presentation versus internally traceable identity.

Do not infer visibility from the `Admin` role alone. Parent and student complaint access must be relation-based and school-scoped, similar to parent-child validation in medical and finance flows.

## 4. Database conventions and similar models

### Existing conventions

Prisma models generally use:

- UUID primary keys mapped to `_id`;
- explicit `schoolId` for tenant-owned records;
- `createdAt` and `updatedAt` timestamps;
- explicit relations and delete behavior;
- indexes on school, owner, status, and date fields;
- enums for stable lifecycle values where the domain is mature.

### Similar persistence models

`ComplaintBox` already exists in `prisma/schema.prisma` with school, student, type, subject, description, anonymous flag, attachment URL, status, response, responder, and timestamps. It is persistence only at present: no active Complaints module, DTO, controller, service, or workflow was found. It must be treated as an existing data constraint to reconcile during implementation, not as proof that the API is complete.

`absence_requests` contains a request status, requester relations, reviewer, review time, and review notes. It is a useful shape reference for requests but has no active mobile-ready request workflow.

Activities and events demonstrate relation-heavy engagement records, status/lifecycle fields, registrations, attendance, feedback, comments, reactions, and notification integration.

Notifications use recipients, templates, outbox/jobs, and event handlers. This is the preferred integration style for complaint updates.

### Recommended Complaints data shape

The existing `ComplaintBox` model should be reviewed before implementation. The expected domain will likely need:

- complaint ID, school ID, reporter identity, reporter type/persona;
- optional student/subject context;
- category/type and localized display labels;
- subject and description;
- visibility/anonymous presentation flag;
- status and priority;
- assignee/responder;
- resolution/response fields;
- timestamps and closed/resolved timestamps;
- separate immutable status-history records;
- separate attachment metadata records if more than one attachment is supported.

Do not add these fields in this study phase. The product must decide whether the existing `ComplaintBox` row is retained, renamed, or migrated when implementation starts.

## 5. Workflow patterns

The codebase uses multiple lifecycle styles:

- academic and student placement use explicit validation and guarded commands;
- grades use approval states such as draft, pending approval, approved, and rejected;
- announcements use submit, approve, reject, publish, archive, and restore transitions;
- invoices and wallets enforce transactional command boundaries;
- activities/events use active, inactive, completed/cancelled-style states and related records.

The consistent principle is that a state-changing command validates the current state before writing. A complaint should follow an explicit state machine, for example:

```text
Draft -> Submitted -> UnderReview -> InProgress -> Resolved -> Closed
                         |             |
                         +-> Rejected  +-> Reopened
```

This is a recommendation, not an implementation decision. Product decisions are required for whether `Draft`, `Rejected`, `Closed`, and `Reopened` are needed, who can perform each transition, and whether a reporter can reopen a resolved complaint.

Every transition should append history with actor, previous status, new status, reason, and timestamp. Resolution and rejection should require an explanation. Reopen should require a reason. Audit logs should record security-significant actions in addition to domain history.

## 6. Audit and notifications

`AuditLogsService` writes user, action, category/resource, old/new values, metadata, IP, and user-agent information. It intentionally does not fail the business operation when audit persistence fails. Complaints should use it for create, assignment, response, status transitions, visibility changes, attachment changes, and deletion/retention actions.

Because audit logging is best-effort in the current platform, the Complaint domain should also maintain its own immutable status history for business accountability. These are complementary: domain history is required for the case timeline; audit logs capture security/operator context.

Notifications provide templates, recipients, sender providers, outbox jobs, idempotency, and event handlers. Complaint notifications should be emitted after a committed command through the established event/outbox path. Potential events include submitted, assigned, responded, status changed, and resolved. Recipient calculation must re-check school scope and complaint visibility.

## 7. Attachments and storage

The active uploads module exposes authenticated multipart upload, list/detail, stats, soft delete, restore, and hard-delete operations. Upload metadata includes category, access level, related entity, related entity ID, and processing options. Upload service logic is school-scoped and owns validation/storage metadata.

Complaints should reuse the upload service rather than storing raw files or URLs directly in the Complaint service. Recommended approach:

- upload first or through a controlled complaint command;
- associate the upload with the complaint ID and a dedicated related-entity value;
- enforce school scope and complaint visibility on download/read;
- restrict attachment categories, size, MIME type, and count;
- record attachment add/remove actions in audit/domain history;
- define retention and deletion behavior before allowing hard delete.

The existing single `attachmentUrl` field in `ComplaintBox` is insufficient for a professional multi-attachment case timeline unless the product explicitly limits complaints to one file.

## 8. Frontend architecture

### Feature organization

The dashboard uses `src/features/<domain>` for pages and components, `src/lib/api` for API clients, `src/lib/api/hooks` for TanStack Query hooks, and `src/types` for domain contracts. Route pages live under `src/app/[locale]/...` and pass locale/context into feature components.

A future feature should look like:

```text
src/features/complaints/
├── components/
│   ├── ComplaintsList.tsx
│   ├── ComplaintFilters.tsx
│   ├── ComplaintForm.tsx
│   ├── ComplaintDetails.tsx
│   ├── ComplaintTimeline.tsx
│   └── ComplaintStatusBadge.tsx
├── schemas/
├── utils/
└── index.ts

src/lib/api/complaints.ts
src/lib/api/hooks/use-complaints.ts
src/types/complaints.ts
src/app/[locale]/admin/complaints/page.tsx
src/app/[locale]/admin/complaints/[id]/page.tsx
```

This is an architectural target only; no files were created in the frontend.

### Existing UI patterns to reuse

- `DataTable` and `DataTablePagination` for paginated lists;
- filter state held in the page/feature component;
- KPI bars where the domain has meaningful counts;
- dedicated details and form components;
- status badge components with translated labels;
- loading and empty states in list screens;
- toast success/error handling through API hooks;
- modal/drawer patterns for focused actions;
- `useTranslations` and locale-aware labels;
- React Query query-key invalidation after mutations.

Medical and activities screens are good references for filters, list actions, forms, status displays, and API hooks. Student 360 is a reference for detail tabs and partial data states.

### Arabic/English and RTL

Translations are organized under locale message files and consumed through `next-intl`. New keys should be added under a dedicated `complaints` namespace with parallel Arabic and English structures. Use logical CSS properties (`start/end`, `ps/pe`) and existing components; do not hardcode direction-specific positioning.

Complaint entities should expose localized fields where the backend already follows that convention, such as `name`/`nameAr` or `title`/`titleAr`. Status values should remain stable machine enums and be translated in the UI.

## 9. API contract conventions

The frontend has both `apiClient` and `httpClient` wrappers, with most current domain clients using `httpClient`. The wrapper adds access tokens, tenant/language headers, request IDs, parameter/body sanitization, token refresh, and common error logging. A new Complaints client should use the established active wrapper selected by adjacent modules and should not create a third client.

Observed response styles are not completely uniform:

- some list APIs return `{ data, meta }`;
- some domain APIs wrap that under another `data` property;
- some detail APIs return an entity directly;
- errors generally expose `status` and `message`, where `message` may be a string or validation array.

The Complaints contract should choose one style consistent with the nearest engagement modules and document it in Swagger and frontend types. Recommended list shape:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "totalItems": 0, "totalPages": 0 }
}
```

Recommended case detail should include the complaint, current status, allowed actions for the authenticated user, timeline/history, and attachment metadata. `allowedActions` is preferable to making the frontend infer permissions and workflow state independently.

## 10. Complaints integration recommendation

The future implementation should proceed in this order:

1. Confirm the product model: reporter types, complaint subjects, categories, anonymity, statuses, assignees, SLA/priority, retention, and reopen policy.
2. Reconcile the existing `ComplaintBox` table with the final aggregate and history/attachment requirements.
3. Define permission names and audience rules using the existing authorization catalog.
4. Implement school-scoped backend queries and commands with service-level ownership checks.
5. Add domain history and audit events before notifications.
6. Integrate attachments through `UploadsService` with complaint-specific authorization.
7. Add notification events through the outbox/notification infrastructure.
8. Add backend unit and cross-school integration tests.
9. Build the frontend list, detail timeline, create form, and controlled workflow actions using existing components and hooks.
10. Add Arabic/English, RTL/LTR, permission, loading, empty, error, and attachment UI verification.

## 11. Real product decisions still required

These are not technical questions that can be answered from the codebase:

- Who may submit: student, parent, teacher, admin, or all?
- Can a complaint be about a student, teacher, class, transport trip, finance issue, or general school service?
- Does anonymous mean hidden from the assigned responder, or only hidden in the reporter-facing UI?
- Who triages and assigns cases, and are assignments limited to the same school?
- What are the final status transitions and required reasons?
- Are SLA/priority and escalation required now?
- Can reporters comment after submission and reopen after resolution?
- How many attachments are allowed and how long are they retained?

## 12. Architecture maturity assessment

| Area | Assessment | Evidence |
| --- | --- | --- |
| Domain separation | Good | Broad module grouping and feature-local DTOs/entities/services. |
| Business workflows | Good but uneven | Strong academic, grade, announcement, wallet, and finance workflows; older modules are more service-centric. |
| Authorization | Strong foundation | Unified `@Auth` guard chain and centralized tenant resolution. |
| Tenant isolation | Strong for newer domains | Guard plus service-level school filters; new complaints must follow both. |
| Persistence conventions | Good | UUIDs, school ownership, timestamps, relations, indexes, enums. |
| Auditability | Partial | Central audit service exists, but it is best-effort; domain history is still needed. |
| Notifications | Strong reusable infrastructure | Templates, outbox/jobs, recipients, providers, and event handlers. |
| File handling | Available and reusable | Authenticated uploads with access level and related-entity metadata. |
| API consistency | Partial | Multiple envelope styles require explicit contract documentation. |
| Frontend feature conventions | Good | Feature folders, API clients, React Query hooks, tables, forms, translations, and status UI. |

## Verification record

Commands used for the original study were read-only searches and file inspection (`rg --files`, `rg`, and `Get-Content`) across the backend, frontend, Prisma schema, and documentation. The subsequent foundation is documented in [Complaints Domain Model Foundation](../architecture/complaints-domain-model.md).
