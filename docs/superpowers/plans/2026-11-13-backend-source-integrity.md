# Backend Source Integrity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the backend source tree and dependency installation reproducible from a clean Git checkout without changing the uploads runtime contract.

**Architecture:** Keep application source under `nestjs-school-api-v1/src/modules/operations/uploads/` tracked as normal TypeScript source. Ignore only the known runtime upload-data locations at repository root and backend root. Synchronize the backend lockfile with the existing `package.json`, then prove the tracked commit builds in an isolated checkout.

**Tech Stack:** NestJS 11, TypeScript, Prisma 6, npm lockfile v3, Git, Jest.

**Spec:** User-provided backend source-integrity and reproducible-build stabilization request.

## Global Constraints

- Preserve existing user changes, API contracts, authorization, ownership, tenant isolation, and storage behavior.
- Do not reset, discard, stash, pull, rebase, force-push, or overwrite remote history.
- Do not run destructive database commands or shared-database cleanup.
- Do not redesign the uploads subsystem or introduce placeholder implementations.
- Runtime uploads and private user files remain excluded; application source remains trackable.
- Completion claims require fresh command evidence from a clean isolated checkout.

## Review Focus

- `src/modules/operations/uploads/` must be present in a clean checkout and no longer match a broad runtime-data ignore rule.
- The backend root `uploads/` runtime directory must remain ignored and must not enter Git.
- `npm ci` must consume the tracked lockfile without package/lock mismatch.
- Prisma generation, TypeScript typecheck, and Nest production build must run without relying on ignored local source.
- Uploads module wiring, storage integration, authorization, school scoping, and existing frontend consumers must remain unchanged.

---

## Task Card

**Task:** P0 backend source integrity and reproducible build
**Business objective / affected schools:** All school tenants; restore the deployable backend artifact from version control.
**Baseline branch/SHA and git status:** `main` / `d3b9f113edf2f967db8893b0bab95d51c65d1f95`; clean working tree.
**Existing checks executed / NOT RUN:** Ignore audit and clean checkout reproduction executed; baseline `npm ci` and `npm run build` failures recorded. Database integration not run during source-only stabilization.
**Risk class:** P0

### User and workflow

- Actors and allowed operations: Existing authenticated upload callers and existing users/schools controllers; no actor changes.
- Trigger and normal workflow: Build/deploy starts from a fresh clone, installs locked dependencies, generates Prisma Client, and compiles the Nest application.
- Correction, failure and retry behavior: Failed dependency/build checks remain explicit; no runtime data or database reset is performed.
- Expected persisted result and business value: The tracked commit contains every compile-time upload dependency while runtime files remain local/private.

### Impact tracing

- Controller/routes/DTO/guard metadata: `uploads.controller.ts`, `UploadFileDto`, `QueryUploadsDto`, class-level `@Auth()` and admin hard-delete override.
- Services/repositories and existing abstractions: `UploadsService`, `StorageService`, `PrismaService`, `CountersService`.
- Prisma model/constraints/migrations: Existing `Uploads` model and migrations; no schema change planned.
- Outbox/jobs/webhooks/cache/sockets: None changed; static `/uploads/` serving remains an existing reviewed risk.
- Frontend consumers/reports/other modules: Existing admin uploads-storage client and users/schools/students module imports; no contract changes planned.
- Docs/PRD/ADR and known tests: Backend skill references, risk watchlist, and source-integrity audit evidence.

### Mandatory invariants

- Canonical source of truth: Tracked TypeScript source and the existing Prisma `Uploads` model.
- School scope and platform operator behavior: Preserve current controller/service behavior; no new bypass.
- Allowed/denied role × specific record matrix: Preserve current `@Auth()` metadata and owner/admin checks.
- Child privacy and permitted output fields: No file exposure or response-field changes.
- Business status transitions: Preserve soft-delete/restore/hard-delete behavior.
- Database concurrency, locking and unique constraints: No database mutation or migration in this task.
- Transaction boundary and side-effect ordering: No service logic changes.
- Idempotency, retry, provider reconciliation: No change.
- Server pagination, indexing and large-data considerations: No query changes.
- Compatibility, migration and rollback/forward-fix: Ignore/lockfile/docs changes are reversible; source files are tracked without relocation.

### Acceptance plan

- Normal journey and actual result: Clean checkout contains upload module and builds.
- Wrong role/owner/school and nested-ID spoof: Existing tests/code review confirm no authorization code changed; runtime security tests are run if infrastructure permits.
- Duplicate and parallel requests: Not applicable to source-tracking change; existing tests are not rewritten.
- Failure midway, rollback, retry, audit: Build failure remains reproducible before fix; post-fix checks are isolated and non-destructive.
- Real database and HTTP/API evidence: Not run unless existing test configuration can execute without shared infrastructure.
- Relevant frontend end-to-end and reporting correctness: No frontend contract change; inspect existing consumers.
- Exact commands and expected results: `git check-ignore`, `git ls-files`, `npm ci`, `npx prisma generate`, `npx tsc --noEmit`, `npm run build`, focused tests.

## Implementation Tasks

### Task 1: Correct ignore boundaries and track required source

**Files:**
- Modify: `.gitignore`
- Track: `nestjs-school-api-v1/src/modules/operations/uploads/**/*`

- [ ] Replace `**/uploads/` with precise root/backend runtime-data rules.
- [ ] Verify source files are not ignored and runtime `nestjs-school-api-v1/uploads/` remains ignored.
- [ ] Stage only the intended source and ignore changes.

### Task 2: Restore lockfile reproducibility

**Files:**
- Modify: `nestjs-school-api-v1/package-lock.json`

- [ ] Regenerate the lockfile using the existing `package.json` with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`.
- [ ] Verify `npm ci` succeeds in an isolated checkout using only tracked files.

### Task 3: Update reusable engineering guidance

**Files:**
- Modify: `.agents/skills/school-backend-architect/references/integrations-reliability.md`
- Modify: `.agents/skills/school-backend-architect/references/risk-watchlist.md`
- Create: `docs/audits/backend-source-integrity.md`

- [ ] Record the verified source/runtime ignore rule and clean-checkout requirement.
- [ ] Mark the BUILD-SOURCE risk probe with baseline evidence and the resolution.
- [ ] Preserve the existing private-file/static-serving risk as a separate residual concern.

### Task 4: Fresh-checkout verification and delivery

- [ ] Clone the resulting tracked commit into a new temporary directory.
- [ ] Run dependency installation, Prisma generation, typecheck, build, lint, and focused tests as supported by the checkout.
- [ ] Inspect diff, secrets, ignored runtime files, and Git status.
- [ ] Commit focused changes and push only the current authorized branch if all required checks pass; otherwise report the exact blocker.
