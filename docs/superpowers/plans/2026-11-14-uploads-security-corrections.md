# Uploads Security Corrections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the post-implementation P0/P1 uploads findings with verified URL contracts, entity-specific authorization, destructive-test isolation, least-privilege provisioning, durable cleanup, bounded/typed upload validation, and browser evidence.

**Architecture:** Keep `UploadsAccessPolicyService` as the single policy boundary and keep `StorageService` as the provider boundary. Add only the durable cleanup fields and request interceptor needed to preserve DB/storage invariants and bound multipart buffering. Extend the existing HTTP integration suite with real AuthModule guards and use the existing dashboard upload workflow for browser verification.

**Tech Stack:** NestJS, Prisma/PostgreSQL, Multer 2, Sharp, Jest/Supertest, Next.js 16, Playwright.

**Spec:** `.agents/skills/school-backend-architect/references/risk-watchlist.md` post-implementation review dated 2026-11-14 plus `docs/superpowers/specs/2026-11-13-uploads-security-design.md`.

## Global Constraints

- Work only on `dev`; push only to `origin/dev`; never modify or push `main`.
- Preserve existing upload rows, legacy `url` values, avatar/logo fields, complaint/partner attachment flows, and safe frontend consumers.
- Private delivery always requires authenticated policy, effective school, ownership/relationship, and active record checks.
- Public delivery is restricted to the current official, active avatar/logo association.
- Integration cleanup must reject non-disposable databases and must remove only a unique temporary storage root created by that run.
- Do not apply migrations or destructive cleanup to the configured developer/prod database; use a positively identified disposable PostgreSQL database.

## Review Focus

- Absolute/relative `FILE_BASE_URL`, custom `API_PREFIX`, and thumbnail query contracts: route-byte integration tests.
- Same-school but unrelated avatar/logo/entity IDs and replaced/unlinked/inactive branding: real policy and HTTP tests.
- Missing, shared, or development DB URL and failed test initialization: helper guard tests and isolated integration run.
- Physical delete failure and DB finalization failure: durable cleanup-state tests with retry semantics.
- Oversized/corrupt multipart and JPEG conversion metadata: request-boundary, Sharp, and byte/MIME tests.

---

### Task 1: Delivery URL and image/file boundary contracts

**Files:**
- Create/modify: `nestjs-school-api-v1/src/modules/operations/uploads/upload-file.interceptor.ts`
- Modify: `nestjs-school-api-v1/src/modules/operations/uploads/uploads.controller.ts`
- Modify: `nestjs-school-api-v1/src/modules/operations/uploads/uploads.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/operations/storage/providers/local-storage.provider.ts`
- Test: uploads service, local storage, controller/integration tests

**Interfaces:**
- Produces `buildUploadDeliveryUrl(id, visibility, thumbnail)` semantics that map private files to `content?thumbnail=true` and public branding to `public?thumbnail=true`.
- Produces a bounded Multer interceptor using the configured maximum multipart size, while category-specific service validation remains stricter.
- Persists final transformed image filename, extension, MIME type, and size consistently with emitted JPEG bytes.

- [x] Write failing tests for absolute/relative base URLs, custom API prefix, public/private thumbnails, and PNG-to-JPEG metadata/bytes.
- [x] Run the focused tests and confirm they fail for the current malformed route/metadata behavior.
- [x] Implement URL normalization, request-boundary limits, and final image metadata propagation.
- [x] Run focused tests and the relevant HTTP byte-delivery cases.
- [x] Commit the task changes.

### Task 2: Entity-specific public branding and permission lifecycle

**Files:**
- Modify: `nestjs-school-api-v1/src/modules/operations/uploads/uploads-access-policy.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/operations/uploads/uploads.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/users/services/user.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/users/users.controller.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/schools/schools.controller.ts`
- Test: policy, user-service, uploads HTTP integration tests

**Interfaces:**
- Produces `assertCanAssociate(actor, dto, schoolId)` for specific related-entity ownership/administrative authority.
- Public delivery verifies the authoritative `Users.avatar` or `Schools.logo` still references the upload and the entity is active.
- Central permission synchronization grants upload-management capabilities only to Admin/Manager role assignments and attachment-only upload to ordinary school users.

- [x] Write failing tests for parent/teacher/ordinary-user unrelated avatar publication, cross-school logo, admin/manager allowed branding, replacement/unlink/revocation, new-user role provisioning, and role change.
- [x] Run tests and verify the current generic `uploads:upload` behavior fails the expected negative cases.
- [x] Implement entity policy and central permission synchronization without weakening attachment-only uploads.
- [x] Run policy/service/integration tests and verify no denied side effects.
- [x] Commit the task changes.

### Task 3: Fail-closed destructive integration environment and actual guard chain

**Files:**
- Modify: `nestjs-school-api-v1/test/helpers/test-database.helper.ts`
- Modify: `nestjs-school-api-v1/test/integration/uploads-security.integration.spec.ts`
- Create/modify: real-bootstrap uploads integration test module as needed
- Test: helper guard tests and PostgreSQL HTTP integration

**Interfaces:**
- Produces a test helper that requires `RUN_DB_INTEGRATION=true`, `ALLOW_DESTRUCTIVE_TEST_DB=true`, localhost host, and exact `smart_school_system_test` database identity before migrate/TRUNCATE/cleanup.
- Produces unique `mkdtemp` storage roots and cleanup that is safe after partial setup.
- Produces a real AuthModule/JwtStrategy/RoleGuard/PermissionGuard/SchoolScopeGuard HTTP test separate from the overridden-principal suite.

- [x] Write failing helper tests for missing/unsafe DB URLs and prove the current helper accepts them.
- [x] Run the helper tests and capture RED behavior.
- [x] Implement DB identity checks, no shared directory deletion, and safe cleanup/finally behavior.
- [x] Add real JWT-authenticated HTTP tests for anonymous/private, wrong role, wrong school, public/private thumbnail bytes, and no static fallback.
- [x] Run both overridden-guard and real-guard suites against the disposable database.
- [x] Commit the task changes.

### Task 4: Durable deletion/recovery semantics

**Files:**
- Modify: `nestjs-school-api-v1/prisma/schema.prisma`
- Create: additive Prisma migration for upload cleanup state
- Modify: `nestjs-school-api-v1/src/modules/operations/uploads/uploads.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/operations/storage/providers/local-storage.provider.ts`
- Test: uploads service/storage failure-recovery tests and HTTP lifecycle tests

**Interfaces:**
- Produces durable cleanup state (`pending`, attempts, last error/completed timestamp) for physical deletion retries without a queue.
- `hardDelete` marks cleanup intent before provider deletion, retains retryable metadata on provider failure, and removes the row only after physical absence is confirmed.
- `deleteFileByUrl` is authenticated, school-scoped, non-silent, and leaves an auditable retry state instead of swallowing failures.

- [x] Write failing tests with provider failure and DB finalization failure, asserting durable state/counter behavior.
- [x] Run tests and confirm current delete ordering/suppression fails.
- [x] Implement the minimal state machine and retry-safe operation.
- [x] Run failure/recovery tests plus existing restore/delete regressions.
- [x] Commit the task changes.

### Task 5: Frontend preview/download browser evidence and documentation

**Files:**
- Modify: `school-dashboard/src/lib/api/uploads-storage.ts` and affected consumers only if needed.
- Create/modify: focused Playwright script for uploads preview/download.
- Modify: messages and uploads security audit/risk watchlist/skill references.

**Interfaces:**
- `openAuthenticatedUpload` opens a real preview tab, closes it on request failure, preserves session cookies, supports download, and revokes object URLs.
- Browser test records preview bytes/content type, download action, failure feedback, and Arabic/English message availability.

- [x] Write a browser regression that fails for the current popup/fallback behavior or missing cleanup/error handling.
- [x] Run it RED where the environment supports the existing frontend/backend credentials; record a precise blocker if credentials/services are unavailable.
- [x] Implement the minimal browser-safe helper behavior and localized messages.
- [x] Run frontend typecheck, lint, navigation, i18n, and focused Playwright evidence; record the Next/Turbopack font build blocker.
- [x] Update the completion audit and permanent skill risk rules with exact evidence and residuals.
- [x] Commit and push only to `origin/dev`.

## Final Verification

- `npx prisma validate`, `npx prisma generate`, `npx tsc --noEmit`, backend build, focused unit suites.
- Overridden-principal HTTP tests and real AuthModule/JWT HTTP tests on `smart_school_system_test` with unique temp storage.
- Storage containment, image bytes/MIME, oversized multipart, deletion failure/retry, and migration rehearsal.
- Frontend `check:ar-text`, `check:i18n`, `check:nav`, typecheck, lint, build, and uploads Playwright check.
- `git diff --check`, tracked-source/secret/runtime-data review, clean status, exact remote SHA verification, and `main` unchanged.
