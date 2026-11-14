# Uploads Active-Content and Permission Precedence Corrections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the remaining P0 upload active-content execution risk and preserve deliberate per-user permission grants/denials through provisioning, role changes, migration, and real HTTP authorization.

**Architecture:** Keep `UploadsAccessPolicyService` and `StorageService` as the policy/provider boundaries. Add a category-aware content contract that treats browser-active formats as download-only, and model upload permissions as role defaults plus explicit per-user decisions without destructive re-baselining.

**Tech Stack:** NestJS, Prisma/PostgreSQL, Multer, Sharp, Jest/Supertest, Next.js 16, Playwright/Chromium.

**Spec:** User corrective assignment dated 2026-11-14 and the `UPLOADS-ACTIVE-CONTENT` / `uploaded-file-permission-governance` probes in `.agents/skills/school-backend-architect/references/risk-watchlist.md`.

## Global Constraints

- Work only on `dev`; push only to `origin/dev`; never modify or push `main`.
- Preserve private-file authorization, school isolation, existing PDF/image previews, and legitimate downloads.
- Use only the guarded disposable PostgreSQL database `smart_school_system_test` and unique temporary upload roots for destructive integration tests.
- Never edit an already-applied migration; use additive forward migrations for persisted permission semantics.
- Do not rely on filename extensions or client MIME values as proof of safe content.

## Review Focus

- HTML/SVG active content uploaded under `Other`, `Audio`, or `Video` must not execute in a dashboard-origin preview.
- Safe PDF and image previews must remain available through authenticated delivery, with attachment disposition for unsafe/unsupported categories.
- Explicit per-user upload denies must survive account creation, role changes, unrelated permission assignments, migration reconciliation, and token refresh/session invalidation.
- Explicit custom upload grants must not be silently erased by role synchronization.
- Cross-school and wrong-owner content access must remain denied in the same real-auth HTTP suite.

---

### Task 1: Active-content classification and secure delivery

**Files:**
- Modify: `nestjs-school-api-v1/src/modules/operations/uploads/uploads.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/operations/uploads/uploads.controller.ts`
- Modify: `nestjs-school-api-v1/src/modules/operations/storage/providers/local-storage.provider.ts` only if provider metadata needs a safe contract
- Modify: `school-dashboard/src/lib/api/uploads-storage.ts`
- Test: uploads service/controller/real HTTP tests and browser workflow

**Interfaces:**
- Produce a category-aware safe delivery decision that never trusts user MIME to enable inline rendering.
- Preserve inline delivery only for verified safe image/PDF content; deliver active/unsupported categories as attachment with `nosniff`, private cache controls, and no active preview path.
- Keep private policy checks and public-branding policy unchanged except where delivery headers are strengthened.

- [x] Write failing unit/HTTP tests for HTML/SVG and mismatched active MIME, attachment headers, `nosniff`, cache controls, and preserved PDF/image bytes.
- [x] Run the tests and confirm the active-content execution contract fails on current code.
- [x] Implement server-side category/signature validation and safe response headers/disposition.
- [x] Update the frontend helper to preview only safe response types and download unsafe/unsupported content without same-origin execution.
- [ ] Run focused unit, real HTTP, and Chromium tests, including a harmless script marker proving no dashboard-origin execution.
- [x] Commit the task changes.

### Task 2: Permission precedence and durable reconciliation

**Files:**
- Modify: `nestjs-school-api-v1/src/modules/platform/users/services/user.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/operations/uploads/uploads-access-policy.service.ts` only if effective permission resolution needs a shared helper
- Modify: `nestjs-school-api-v1/prisma/migrations/20261114011000_reconcile_upload_permissions/migration.sql` only by adding a new migration, never editing it
- Create: additive Prisma migration for permission decision state if schema changes are required
- Test: permission service, migration/DB fixtures, and real-auth HTTP tests

**Interfaces:**
- Define precedence explicitly: an explicit per-user denial overrides role defaults; an explicit per-user grant is preserved as an exception; absent explicit decisions fall back to role defaults.
- Role changes update only derived/default rows or remove obsolete derived rows, never delete explicit decisions.
- Explicit permission assignment/revocation must invalidate the user session/token version and the next HTTP authorization result must reflect the decision.

- [x] Write failing service/DB tests for explicit deny surviving role change, explicit custom grant surviving unrelated assignment, account creation defaults, revocation, and token/session invalidation.
- [x] Run the tests and confirm current delete/recreate synchronization violates the desired precedence.
- [x] Implement the minimal persisted distinction between role-derived defaults and explicit per-user decisions, with safe forward migration/backfill.
- [x] Run real-auth HTTP tests for management, upload, and hard-delete capabilities after grant/revoke/role changes.
- [x] Commit the task changes.

### Task 3: Evidence, skill references, and delivery

**Files:**
- Modify: `.agents/skills/school-backend-architect/references/risk-watchlist.md`
- Modify: `docs/audits/uploads-security-hardening.md`
- Modify: `.superpowers/sdd/2026-11-14-uploads-active-content-permissions/progress.md`

- [ ] Run backend typecheck/build, focused tests, guarded real HTTP suites, Prisma validation, frontend checks, and actual Chromium workflow.
- [x] Review the full diff for secrets, unrelated changes, migration safety, and `main` immutability.
- [x] Record the active-content browser gate and residual cloud-storage/build risks honestly; do not mark the browser portion closed without execution evidence.
- [x] Commit documentation and push only to `origin/dev`.

## Final Verification

- Backend `npx tsc --noEmit`, `npm run build`, `npx prisma validate`.
- Focused unit tests for content classification, headers, permission precedence, and session invalidation.
- Guarded PostgreSQL real-auth HTTP tests for anonymous, wrong-owner, cross-school, active-content, grant, deny, role-switch, and hard-delete decisions.
- Frontend `check:ar-text`, `check:i18n`, `check:nav`, `check:student-entrypoint`, typecheck, lint, and actual Chromium preview/download/active-content proof.
- `git diff --check`, clean status, exact `origin/dev` SHA, and unchanged `main`.
