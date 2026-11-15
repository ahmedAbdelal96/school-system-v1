# Student Lifecycle & Operations Integrity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make student records, academic enrollment/placement, promotion, lifecycle mutations, tenant authorization, and affected dashboard workflows consistent with the Smart School source-of-truth rules.

**Architecture:** Keep `StudentAcademicYears` as the authoritative academic enrollment/placement aggregate and keep `Students.gradeLevelId/classId` as a maintained current-summary projection. Add operation-level `@Auth` metadata, server-scoped service commands, atomic placement/promotion transitions, and narrow profile DTOs without creating a second student domain. Update only the existing students feature consumers and document the verified backlog.

**Tech Stack:** NestJS, Prisma/PostgreSQL, class-validator, Jest/Supertest, Next.js/React, TanStack Query, next-intl.

**Spec:** User request pasted in `C:/Users/IT/.codex/attachments/84250193-c369-4d5b-bad4-dbb3006c63d3/Pasted text.txt`.

## Global Constraints

- Work only on `dev`; push only to `origin/dev`; never modify `main`.
- Preserve local work and use the existing `@Auth()`/tenant authorization architecture.
- No destructive migration/reset/cleanup against the development database; use an explicitly disposable PostgreSQL fixture.
- `StudentAcademicYears` is the placement source of truth; summary fields change only through canonical placement/promotion workflows.
- Bulk mutations are atomic all-or-nothing unless the existing contract explicitly reports eligibility failures without partial writes.
- User-facing frontend text remains localized Arabic/English, uses existing feature components, and never exposes UUIDs or raw enums.

## Review Focus

- An authenticated but unprivileged school user must not read or mutate student data; cover list, detail, profile update, delete/restore, bulk, placement, and promotion HTTP paths.
- A mixed-school bulk request must fail without writing any target; prove the same-school actor cannot move or expose a foreign-school record.
- Generic profile PATCH must reject `schoolId`, `userId`, `gradeLevelId`, `classId`, `status`, and admission/lifecycle fields while allowing only profile fields.
- Placement/promotion must preserve historical enrollment, enforce same-school year/grade/class and capacity atomically, and handle missing enrollment/configuration without partial summary writes.
- Existing parent/student self-service and frontend placement/list workflows must continue to use the backend contract with bounded pagination and localized states.

### Task 1: Characterization and failing authorization/DTO tests

**Files:**
- Modify: `nestjs-school-api-v1/src/modules/people/students/students.controller.ts`
- Modify: `nestjs-school-api-v1/src/modules/people/students/dto/update-student.dto.ts`
- Test: existing student/authorization integration suites plus a focused student lifecycle HTTP suite.

- [ ] Add failing real-route tests for operation-level permissions, tenant isolation, profile field rejection, and mixed-school bulk requests.
- [ ] Run the focused suite and capture expected red failures before changing production behavior.

### Task 2: Student mutation policy and bounded read contract

**Files:**
- Modify: `students.controller.ts`, student services/repositories/DTOs as required.
- Test: focused student authorization, pagination, and lifecycle HTTP tests.

- [ ] Add explicit view/create/update/delete/placement/promotion authorization metadata using seeded permission names.
- [ ] Pass trusted actor/school context into mutation services and enforce resource ownership in the transaction, not only in the controller preflight.
- [ ] Narrow `UpdateStudentDto` to profile-safe fields and keep academic/lifecycle changes in dedicated commands.
- [ ] Add/verify academic-year and placement filters with bounded pagination and deterministic ordering where the existing list contract needs them.

### Task 3: Canonical enrollment, placement, and promotion integrity

**Files:**
- Modify: `student-placement.service.ts`, `student-placement.controller.ts`, `student-bulk.service.ts`, related DTOs/repositories.
- Modify/Create: Prisma schema/migration only if a required constraint or audit field is missing.
- Test: placement service specs, real PostgreSQL placement concurrency/HTTP tests, promotion regression tests.

- [ ] Make legacy bulk class assignment delegate to the canonical placement command or reject it with a clear contract response.
- [ ] Ensure enrollment creation, placement, move/remove, and promotion validate same-school relations and current lifecycle state inside one transaction, lock/recount capacity, and write history with actor/reason/effective date.
- [ ] Replace direct promotion summary updates with next-year enrollment creation/update, preserving prior-year enrollment and handling ineligible/terminal/missing-context cases without partial writes.

### Task 4: Lifecycle transitions, audit, and downstream compatibility

**Files:**
- Modify: student lifecycle services and relevant audit/cache call sites.
- Test: lifecycle transition matrix and cross-module regression suites.

- [ ] Separate student status, admission status, enrollment status, and account state in command validation and restore/delete behavior.
- [ ] Preserve cache invalidation and existing parent/student read contracts; verify dependent readers use current versus historical placement intentionally.

### Task 5: Frontend student workflows

**Files:**
- Modify: existing student API/hooks/types/components/pages under `school-dashboard/src` only where backend contract requires it.
- Test: frontend checks and applicable student/placement browser flow.

- [ ] Remove or hide unsafe generic academic/lifecycle editing controls and use existing placement/admission workflows.
- [ ] Preserve localized selectors, capacity feedback, pagination, permission/empty/error/stale states, RTL/LTR, and mobile touch targets.

### Task 6: Governance, verification, and delivery

**Files:**
- Create/Modify: `docs/audits/SMART_SCHOOL_OPERATIONAL_INTEGRITY_BACKLOG.md`.
- Modify: relevant Skill risk-watchlist references only after evidence is verified.

- [ ] Run backend typecheck/build/lint, focused real-HTTP and PostgreSQL tests, frontend checks/build/E2E applicable to changed workflows, and `git diff --check`.
- [ ] Record exact command results and remaining P1-P4 dependencies in the backlog.
- [ ] Commit on `dev`, push only `origin/dev`, verify remote SHA and unchanged `main`, and report an evidence-based verdict in Arabic.
