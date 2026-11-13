# Complaints Domain Model Foundation

## Final domain overview

The canonical Complaints domain is school scoped and owned by the authenticated system user who created the complaint. It is prepared for later API/workflow implementation, but this phase intentionally contains no controller, service, DTO, notification, or frontend work.

The canonical aggregate is `Complaints`:

- `schoolId`: required tenant ownership;
- `createdByUserId`: required system-user ownership;
- `relatedStudentId`: optional student context;
- `categoryId`: required category reference;
- `subject` and `description`;
- `status`: `SUBMITTED`, `UNDER_REVIEW`, `RESOLVED`, or `REJECTED`;
- `createdAt` and `updatedAt`.

Public responses, internal management notes, lifecycle history, and attachment links are separate models. This prevents internal communication from leaking through a public response and avoids using generic audit logs as the business timeline.

## Entity relationship diagram

```text
Schools 1 ──────── * ComplaintCategories (schoolId nullable for global categories)
   │
   └────────────── * Complaints
                     │
Users 1 ─────────────┘ createdByUserId
Students 0..1 ───────┘ relatedStudentId
ComplaintCategories 1 ─┘ categoryId

Complaints 1 ─────── * ComplaintHistory ───── * Users (performedByUserId)
Complaints 1 ─────── * ComplaintPublicResponses ─ * Users (createdByUserId)
Complaints 1 ─────── * ComplaintInternalNotes ─── * Users (createdByUserId)
Complaints 1 ─────── * ComplaintAttachments ───── * Uploads
                                                   * Users (addedByUserId)
```

All complaint child records carry `schoolId` explicitly. This is deliberate: it makes tenant filtering, indexes, and database-level ownership checks straightforward for future queries and reporting.

## Models and constraints

### `ComplaintCategories`

Categories are master data rather than hardcoded frontend values. The model follows the existing system pattern used by system-wide versus school-specific configuration: `schoolId` is nullable, where `NULL` represents a system-wide category and a value represents a school-scoped category.

Fields:

- UUID primary key;
- nullable `schoolId`;
- `name`, `nameAr`;
- `isActive`;
- timestamps.

The database enforces uniqueness for `(schoolId, name)` and indexes `(schoolId, isActive)`. Category seeding and management are intentionally deferred to the API/workflow phase.

### `Complaints`

The creator is always a `Users` record. The student relationship is nullable and uses `SET NULL` on student deletion. Category and creator use `RESTRICT` to preserve case integrity. School deletion cascades the entire school-owned domain.

Indexes support the expected management and ownership queries:

- school/status/date;
- school/creator/date;
- school/category/date;
- school/related student/date.

### `ComplaintHistory`

History records are append-only domain records containing previous/new status, action, reason, actor, school, complaint, and timestamp. `oldStatus` is nullable for the initial `CREATED` event.

The database does not attempt to enforce the complete state machine; future workflow services must validate transitions. The enum prevents unknown lifecycle/action values.

### `ComplaintPublicResponses` and `ComplaintInternalNotes`

These are physically separate tables, not a shared free-form message table. Public responses can be returned to the complaint creator. Internal notes are management-only and must never be included by user-facing queries.

Both retain school, complaint, actor, content, and timestamp and use timeline indexes.

### `ComplaintAttachments`

Attachments reference the existing `Uploads` model through `uploadId`; no storage system was added. The join record carries school, complaint, access classification, actor, and timestamp. `(complaintId, uploadId)` is unique to prevent duplicate association.

## Business ownership rules

1. Every complaint belongs to exactly one school.
2. `createdByUserId` is derived from the authenticated user in a future command; it is never trusted from the request body.
3. User reads must filter by both school and creator.
4. Management reads/actions require school scope and permission.
5. `relatedStudentId` is optional but, when present, must belong to the same school.
6. Parent-related student context must be validated through the existing parent-child relationship rules.
7. Attachment associations must belong to the same school and use upload ownership/access checks.
8. Company-level operators must target a school through the existing explicit tenant-resolution path.

## Permission integration

No permissions were added in this foundation phase. The domain is prepared to use the existing `@Auth` guard chain, `PermissionGuard`, `SchoolScopeGuard`, and `TenantAuthorizationService`.

The later implementation must map actions to the existing permission catalog. Candidate concepts are:

```text
complaints.create
complaints.view-own
complaints.view
complaints.manage
complaints.respond
complaints.resolve
complaints.internal-note
complaints.categories.manage
```

These names are not seeded or enforced yet. The final names must match the repository's established permission naming conventions before controllers are introduced. Roles must not be invented for Complaints.

## Tenant isolation rules

Every new query must include `schoolId`. Child records also include `schoolId` so future services can verify both the parent aggregate and the child record. The presence of a valid foreign key alone is not sufficient for tenant safety because a future command could otherwise combine IDs from different schools.

The future service layer must reject:

- complaint IDs outside the effective school;
- related students outside the effective school;
- categories outside the allowed global/school scope;
- uploads outside the effective school or complaint visibility;
- management actions without the required permission;
- user reads of complaints not created by the current user.

## Existing `ComplaintBox` audit

The previous model was defined in the initial Prisma migration as `complaint_box` with `ComplaintType` and legacy `ComplaintStatus` enums. It required `studentId`, stored a direct `attachmentUrl`, mixed a single response with the aggregate, and referenced a responder. It did not contain `createdByUserId`, optional student context, category master data, domain history, separate internal notes, or an attachment association.

Repository search found no active controller, service, DTO, test, seed, or frontend API reference to `ComplaintBox`. The development database was verified as `NODE_ENV=development`, host `localhost`, database `smart_school_system`; `complaint_box` contained zero rows before migration.

The legacy model was therefore replaced rather than preserved for compatibility. The old `ComplaintBox` Prisma model, relations, `ComplaintType`, and legacy status values were removed from the canonical schema.

## Migration decision and safety

Migration:

```text
prisma/migrations/20260824160000_complaints_domain_foundation/migration.sql
```

The migration is intentionally focused on Complaints. It:

1. fails if `complaint_box` contains any row;
2. removes the unused legacy table and enums;
3. creates the canonical complaint/category/history/response/note/attachment tables;
4. creates the required indexes and foreign keys;
5. does not modify unrelated tables, data, or domains.

This is appropriate for the verified development-only database and the confirmed zero-row legacy table. A production rollout would require a separate reviewed backfill/migration strategy and must not use this replacement blindly.

No complaint seed data was added. Category seed policy will be decided with the future category-management contract.

## Future implementation notes

The next phase may add:

- command/query/workflow services under `src/modules/engagement/complaints`;
- thin controller and DTO contracts;
- permission seed/catalog integration;
- transactionally created initial history;
- public response and internal-note commands;
- attachment association through `UploadsService`;
- notification/outbox events;
- frontend list, create, detail, and management screens.

The workflow service must enforce the planned simple transitions and required resolution/rejection explanations. It must return server-computed allowed actions to the frontend rather than requiring the client to infer permissions.

## Validation record

Successful commands after the schema/migration changes:

- `npx prisma validate`;
- `npx prisma migrate deploy`;
- `npx prisma migrate status`;
- `npx prisma generate`;
- `npx tsc --noEmit`;
- `npm run build`.

Database verification confirmed the six canonical complaint tables, their expected indexes and foreign keys, and zero rows in all new tables. No APIs, services, notifications, frontend code, or permissions were implemented in this phase.
