# Complaints Lifecycle — Product Specification and Implementation Blueprint

## Status

This document defines the product and implementation contract for the Complaints domain. Both the backend domain foundation and the full frontend user/management experience (`school-dashboard/src/features/complaints`) are fully implemented and verified.

## 1. Product purpose

Complaints is a formal school communication and case-management domain. It gives an authenticated, authorized user one consistent way to submit an issue, follow its progress, and receive a management decision. It is not a chat system, a generic helpdesk, or a replacement for the existing messaging module.

The module must be implemented inside the existing ERP architecture under:

```text
src/modules/engagement/complaints/
```

The frontend follows the existing feature/API/hook conventions under `school-dashboard/src/features/complaints`, `src/lib/api`, `src/lib/api/hooks`, and `src/types`.

## 2. Actors and ownership

### Complaint creator

Any authenticated user may create a complaint when the user has the final catalog permission for complaint creation. The same API and business flow serves:

- students;
- parents;
- teachers;
- staff;
- other authenticated personas approved by the permission catalog.

The creator is stored as `createdByUserId`. The complaint is owned by that user for user-facing reads.

### Optional related student

`relatedStudentId` is optional. It is used when a complaint concerns a particular child or student, such as a parent complaint about Child A. It is not required for teacher, facility, technical, or general school complaints.

When supplied, the backend must validate that the student belongs to the effective school and that the creator is allowed to reference that student. For a Parent persona, the backend also verifies a parent-student link in that school; the client-side child selector is not a security boundary. Staff access must be permission and school scoped.

### Management users

Management access is permission-based and must not be inferred from the `Admin` role. Management users can view and act on school complaints only when they have the relevant permission and effective school context.

## 3. Visibility rules

### User side

Normal users can list and read only their own complaints:

```text
Complaint.createdByUserId = currentUser.id
```

The user must not see another student's, parent's, teacher's, or school-wide complaint merely because the complaint references the same student or school.

The user may see their own:

- complaint information;
- current status;
- public response;
- public timeline events;
- permitted attachment metadata and downloads.

Internal management notes must never be returned by user-side endpoints.

### Management side

Management list and detail queries must always include the effective `schoolId` and the required complaint-management permission. Company-level operators may target one explicit validated school through the existing tenant authorization rules.

Management users may see internal notes, assignment/response details, and the full management timeline according to permission. Cross-school access must be rejected even when a complaint ID is known.

## 4. Categories

Categories are master/reference data, not hardcoded frontend constants. Initial seed/configuration examples are:

- Academic;
- Finance;
- Transportation;
- Facilities;
- Teacher;
- Behavior;
- Technical;
- Other.

The implementation must follow the existing reference-data convention after confirming the catalog pattern in the codebase. Category records should be school-aware if schools can customize availability; otherwise a controlled system master may be used with school visibility rules.

The API should return stable category identifiers and localized display fields, for example `name` and `nameAr`. The UI must translate or render localized fields and must not display raw enum values.

## 5. Lifecycle

The initial workflow is intentionally small:

```text
SUBMITTED ───────> UNDER_REVIEW ───────> RESOLVED
     │                    │
     └──────────────────> REJECTED
```

### State meanings

| State | Meaning | Required data |
| --- | --- | --- |
| `SUBMITTED` | Created by an authorized user and awaiting management handling. | Creator, category, subject, description, school. |
| `UNDER_REVIEW` | Management has started handling the complaint. | Actor and transition timestamp; optional internal note. |
| `RESOLVED` | Management has completed the case and provided the decision visible to the creator. | Resolution/public response explanation. |
| `REJECTED` | Management has rejected the complaint as invalid, unsupported, or out of scope. | Rejection reason. |

### Allowed commands

- create: no prior state → `SUBMITTED`;
- start review: `SUBMITTED` → `UNDER_REVIEW`;
- resolve: `UNDER_REVIEW` → `RESOLVED`;
- reject: `SUBMITTED` or `UNDER_REVIEW` → `REJECTED`;
- add public response: allowed only to authorized management users and required before resolution;
- add internal note: allowed to authorized management users without exposing it to the creator.

The backend must reject unknown states, invalid transitions, and no-op transitions. The UI must render only the actions returned by the backend `allowedActions` contract.

No SLA, escalation, auto-assignment, complex approval chain, or reopen state is included in this baseline. Adding any of these requires a new product decision.

## 6. Response model

Complaints use two separate response channels:

### Public response

Visible to the complaint creator. It communicates the management decision or user-facing update, for example:

```text
تمت مراجعة المشكلة واتخاذ الإجراء المناسب.
```

Resolution must require a non-empty public response. Rejection must require a rejection reason; that reason may be public or internal according to the final privacy policy, but the user must receive a clear decision explanation.

### Internal note

Visible only to authorized management users. It supports coordination without turning the module into a chat system. Internal notes must have their own type/visibility marker and must not be serialized by user-side detail queries.

## 7. Business history and audit

Complaint history is a domain requirement and must not rely only on the generic `AuditLogs` table.

Planned history record:

```text
ComplaintHistory
- id
- complaintId
- schoolId
- oldStatus
- newStatus
- action
- reason
- performedBy
- createdAt
```

History records are append-only from the application perspective. They support the complaint timeline and preserve who changed the status, what happened, and when.

Generic audit logging should additionally record security/operator context for:

- complaint creation;
- status changes;
- public responses;
- internal notes;
- attachment association/removal;
- visibility-sensitive actions.

The existing `AuditLogsService` is best-effort and must not replace required complaint history. If a complaint command creates a complaint, initial history row, and outbox event, those required database records should be committed transactionally. Notification delivery remains asynchronous.

## 8. Attachments

Complaints reuse the existing authenticated `UploadsService` and storage flow. Files must not be written directly by the Complaints service or represented only as unvalidated URLs.

Required rules:

- attachment metadata is school scoped;
- the related entity identifies the complaint and its ID;
- upload and read permissions are checked against complaint visibility;
- category, MIME type, size, and count are validated;
- attachment add/remove actions are auditable;
- hard-delete and retention behavior are explicitly controlled.

The existing `ComplaintBox.attachmentUrl` field supports only one direct URL. Before implementation, decide whether complaints remain single-attachment or whether a separate complaint-attachments relation is required. The product blueprint assumes multiple attachments are desirable, but this does not authorize a migration in the current phase.

## 9. Notifications

Notifications use the existing notification, recipient, template, outbox, job, and event-handler infrastructure.

Planned domain events:

- `ComplaintSubmitted`;
- `ComplaintStatusChanged`;
- `ComplaintResponded`;
- `ComplaintResolved`.

Notification recipients must be calculated from the complaint creator and authorized management audience while preserving school isolation. Notification delivery failure must not create a false complaint status or partial workflow state. Idempotent event processing should follow existing notification patterns.

## 10. Backend module contract

Planned structure:

```text
src/modules/engagement/complaints/
├── complaints.module.ts
├── complaints.controller.ts
├── services/
│   ├── complaints-command.service.ts
│   ├── complaints-query.service.ts
│   └── complaints-workflow.service.ts
├── repositories/
├── dto/
├── entities/
└── tests/
```

The controller remains thin. Query services own filters and read models. Command/workflow services own validation, transactions, state transitions, history, audit calls, and event emission. All related student, category, assignee, attachment, and complaint reads are school scoped.

## 11. API contract

The implementation uses the existing permission guard and the following catalog entries:

```text
complaints:create
complaints:view-own
complaints:view
complaints:manage
complaints:respond
complaints:internal-note
```

These are permissions, not roles. No new role or Admin-only bypass was added. School scope is enforced by the existing auth guards and repeated in every complaint query.

The product-level action set is:

- create;
- view own;
- view management queue;
- manage workflow;
- respond publicly;
- resolve;
- add internal note;
- manage categories, if school customization is approved.

The requested public API shape is:

### User APIs

```text
POST /complaints
GET  /complaints/my
GET  /complaints/my/:id
```

`POST /complaints` accepts conceptually:

```json
{
  "categoryId": "uuid",
  "subject": "Transport delay",
  "description": "...",
  "relatedStudentId": "uuid|null",
  "attachmentIds": ["uuid"]
}
```

The server derives `createdByUserId` and `schoolId`; neither is a trusted client field.

### Management APIs

```text
GET   /complaints
GET   /complaints/:id
PATCH /complaints/:id/status

The implemented API also exposes:

```text
GET  /complaints/categories
POST /complaints/:id/responses
POST /complaints/:id/internal-notes
```

`GET /complaints/categories` returns active system-wide and school categories. The create endpoint validates the category, optional related student, and attachment ownership before a transaction creates the complaint, its initial history row, and attachment links.

Management status changes are transactional. `UNDER_REVIEW` can follow `SUBMITTED`; `RESOLVED` can follow `UNDER_REVIEW` only with a non-empty `publicResponse`; `REJECTED` can follow `SUBMITTED` or `UNDER_REVIEW` only with a non-empty `reason`. No reopen or automatic transition exists.

User detail responses exclude `internalNotes`. Management detail responses include internal notes and server-calculated `allowedActions`. All list and detail queries require the effective school ID and user-owned reads also require `createdByUserId`.

Complaint attachments reuse `Uploads`; only non-deleted uploads uploaded by the current creator in the same school may be associated during creation. Outbox events are prepared through the existing `OutboxService`; no new notification system was created and delivery failure does not roll back committed complaint data.

The canonical implementation currently lives in:

```text
src/modules/engagement/complaints/
├── complaints.module.ts
├── complaints.controller.ts
├── complaints.service.ts
├── complaints.service.spec.ts
└── dto/complaint.dto.ts
```
POST  /complaints/:id/response
POST  /complaints/:id/internal-notes
```

Management list filters:

- status;
- category;
- created date range;
- creator;
- related student where authorized;
- search over permitted fields;
- page, limit, and stable sort order.

Recommended list response:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 0,
    "totalPages": 0
  }
}
```

Recommended detail response:

```json
{
  "complaint": {},
  "currentStatus": "UNDER_REVIEW",
  "history": [],
  "attachments": [],
  "publicResponse": null,
  "allowedActions": []
}
```

`allowedActions` is calculated by the server from permission, persona, school scope, current state, and ownership. The frontend must not infer management actions from role names or raw status values.

## 12. Frontend contract

Planned structure:

```text
school-dashboard/src/features/complaints/
├── components/
│   ├── ComplaintsList.tsx
│   ├── ComplaintFilters.tsx
│   ├── ComplaintForm.tsx
│   ├── ComplaintDetails.tsx
│   ├── ComplaintTimeline.tsx
│   └── ComplaintStatusBadge.tsx
├── schemas/
└── index.ts

src/lib/api/complaints.ts
src/lib/api/hooks/use-complaints.ts
src/types/complaints.ts
```

### User screens

**My Complaints**

- paginated list;
- status badge;
- category and date filters if useful;
- empty state with create action;
- loading, error, forbidden, and retry states.

**Create Complaint**

- category selection from API master data;
- subject;
- description;
- optional related student;
- attachment upload through existing upload flow;
- duplicate-submit protection;
- clear validation and server-error mapping.

**Complaint Details**

- complaint information;
- localized category/status labels;
- current status;
- public response;
- public timeline;
- permitted attachments;
- no internal notes.

### Management screens

**Complaints Management**

- permission-protected DataTable;
- search and filters;
- status actions from `allowedActions`;
- localized status/category badges;
- loading, empty, error, and forbidden states.

**Management Details**

- full complaint context;
- domain timeline;
- internal notes;
- public response form;
- transition actions with required reason/response fields;
- attachment access according to permission.

Arabic and English must use parallel translation keys, translated statuses/categories, RTL/LTR-safe layout, and existing shared UI components. No raw enum values should appear in the UI.

## 13. Database implementation plan

The current `ComplaintBox` model must be reconciled before coding. It currently requires `studentId` and has no `createdByUserId`, category master relation, public/internal response separation, or history relation. That conflicts with the confirmed product rules.

The implementation phase must decide whether to:

1. evolve `ComplaintBox` additively into the canonical complaint aggregate; or
2. create a canonical `Complaints` model and preserve/transform old rows through an explicitly reviewed migration.

The product contract requires at minimum:

- nullable `relatedStudentId`;
- non-null `createdByUserId` for new records;
- school ownership;
- stable category relation or approved master-data reference;
- lifecycle status;
- public resolution/rejection response;
- internal notes separate from public response;
- complaint history relation;
- attachment relation or an explicitly approved single-file constraint.

No schema choice or migration is executed by this blueprint.

## 14. Permissions and security acceptance

Before implementation, map the product actions to the existing permission catalog. The final names should be stable and consistently used by backend decorators, seed permissions, frontend visibility, and tests. Candidate names are:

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

These are candidates, not additions made in this phase.

Security acceptance requires:

- all complaint queries include `schoolId`;
- user queries include `createdByUserId`;
- management queries require permission and school scope;
- related student ownership is validated;
- attachment reads are complaint/tenant scoped;
- company operators require explicit validated school target;
- cross-school IDs fail without revealing record existence;
- internal notes never appear in user responses;
- state transitions are server validated;
- the server determines `allowedActions`.

## 15. Acceptance criteria for implementation phase

### Backend

- Any authorized authenticated persona can create a complaint through one endpoint.
- Server derives creator and school context.
- Users list and read only their own complaints.
- Management list/detail requires permission and school scope.
- Cross-school complaint, student, category, and attachment access is rejected.
- Status transitions reject invalid/no-op commands.
- Resolution requires a public resolution explanation.
- Rejection requires a reason.
- Public responses and internal notes are separated.
- Each state change creates domain history.
- Required complaint writes are transactional.
- Notifications use existing outbox/event infrastructure.

### Frontend

- One consistent user complaint flow serves all personas.
- Management screens render only for permission and server-provided actions.
- Arabic and English content is complete.
- RTL and LTR layouts work without direction-specific hacks.
- Loading, empty, forbidden, validation, conflict, and server-error states are covered.
- Duplicate submissions are prevented.
- Attachments use the existing upload infrastructure.
- No raw lifecycle enum is shown to users.

## 16. Test plan

Backend tests must cover:

- creation for an authorized user;
- creator and school derivation;
- own-list ownership filtering;
- cross-school detail rejection;
- management permission denial;
- related-student validation for parent and staff contexts;
- category validation;
- valid and invalid transitions;
- resolution response requirement;
- rejection reason requirement;
- public/internal response separation;
- history creation for every transition;
- attachment ownership;
- notification event/outbox creation;
- transaction rollback on required-write failure.

Frontend tests/checks must cover:

- permission-based management visibility;
- Arabic and English labels;
- RTL/LTR layout behavior;
- loading, empty, forbidden, and error states;
- server validation mapping;
- duplicate-submit prevention;
- status action rendering from `allowedActions`;
- internal notes hidden from user detail views.

## 17. Risks and deferred decisions

- The existing `ComplaintBox` schema does not yet match the confirmed ownership and optional-student model.
- Permission names must be reconciled with the actual permission seed/catalog before code is written.
- The existing uploads model must be checked for multiple attachment support and download authorization details.
- Existing API response envelopes are not fully uniform; the Complaints contract must be explicit and typed.
- Anonymous complaint privacy needs a product decision before exposing identity to responders.
- No SLA, escalation, auto-assignment, complex approval chain, or reopen state is included in this baseline.

## 18. Frontend Implementation Summary

The frontend implementation for Complaints (`school-dashboard/src/features/complaints`) is complete:

1. **User Complaints Workspace (`MyComplaintsList.tsx`)**:
   - Consumes `GET /complaints/my`.
   - Filters by status, paginates data, renders loading/empty/error states.
   - Triggers `CreateComplaintModal.tsx`.
2. **Complaint Creation (`CreateComplaintModal.tsx`)**:
   - Posts to `POST /complaints`.
   - Category selection from `GET /complaints/categories`.
   - Parent users select from linked children using `parentsApi.getChildrenOverview()`. Manual student UUID text input is prohibited.
   - Attachments upload via existing `/uploads` API.
3. **Complaint Details Timeline (`MyComplaintDetailsView.tsx`)**:
   - Consumes `GET /complaints/my/:id`.
   - Displays metadata, subject, description, related student, attachments, official responses, and public history timeline.
   - Protected: Internal notes are strictly hidden from user view.
4. **Complaints Management Workspace (`ManagementComplaintsList.tsx`)**:
   - Permission-gated: Requires `complaints:view`.
   - Consumes `GET /complaints`.
   - Filters by status, category, date range (`fromDate`, `toDate`), and search string.
5. **Complaint Management Details (`ManagementComplaintDetailsView.tsx`)**:
   - Consumes `GET /complaints/:id`.
   - Enforces valid status transitions (`SUBMITTED` -> `UNDER_REVIEW` / `REJECTED`, `UNDER_REVIEW` -> `RESOLVED` / `REJECTED`).
   - Requires rejection reason when rejecting and public response when resolving.
   - Public Response form (`POST /complaints/:id/responses`, permission `complaints:respond`).
   - Internal Note form (`POST /complaints/:id/internal-notes`, permission `complaints:internal-note`). Renders internal notes timeline in confidential purple theme.
