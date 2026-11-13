# P0 Uploads Security Hardening Plan

**Branch:** `dev`  
**Baseline:** `fbc3505a79b6e929bdf4999a338b856c32e676ba`  
**Design:** `docs/superpowers/specs/2026-11-13-uploads-security-design.md`

## Task card

**Business objective:** Protect student, parent, staff, school and operational files from direct URL disclosure while preserving legitimate public branding and existing upload workflows.

**Actors and workflow:**

- Anonymous: public branding only when the associated school/user workflow explicitly permits it.
- School users: only same-school files allowed by ownership, attachment relationship, lifecycle and explicit capability.
- Parents/teachers: no implicit access from school membership; access must come from the existing domain relationship.
- Superadmin/ITSupport: may act only with an explicit school target on school-scoped operations and still pass resource policy.

**Mandatory invariants:**

- No unrestricted static `/uploads/` route.
- Every byte and metadata read resolves effective school and policy.
- Cross-school and wrong-owner requests fail without existence leakage or side effects.
- Physical paths stay inside the configured storage root.
- Soft-deleted files are not delivered; restore/delete/hard-delete are explicitly authorized.
- Lists are bounded, deterministically ordered, and use identical tenant filters for data/count.
- Existing database rows and physical files are not migrated destructively.

## File map

- `nestjs-school-api-v1/src/modules/operations/uploads/uploads-access-policy.service.ts` — centralized actor/resource/lifecycle policy.
- `nestjs-school-api-v1/src/modules/operations/uploads/uploads.controller.ts` — explicit operation auth metadata and authenticated/public content routes.
- `nestjs-school-api-v1/src/modules/operations/uploads/uploads.service.ts` — policy-aware queries, projections, safe delivery, relation checks and mutation authorization.
- `nestjs-school-api-v1/src/modules/operations/uploads/dto/query-uploads.dto.ts` — strict bounded pagination and boolean parsing.
- `nestjs-school-api-v1/src/modules/operations/uploads/dto/upload-file.dto.ts` — allowlisted entity metadata and upload validation.
- `nestjs-school-api-v1/src/modules/operations/storage/storage.service.ts` — safe storage-root operations exposed to the module.
- `nestjs-school-api-v1/src/modules/operations/storage/providers/local-storage.provider.ts` — containment, symlink/path safety and safe reads/deletes.
- `nestjs-school-api-v1/src/main.ts` — remove unrestricted static serving.
- `nestjs-school-api-v1/src/modules/operations/uploads/*.spec.ts` — unit and policy tests.
- `nestjs-school-api-v1/test/integration/uploads-security.integration.spec.ts` — real Nest HTTP integration tests with synthetic fixtures and temporary storage.
- `school-dashboard/src/types/uploads-storage.ts`, `school-dashboard/src/lib/api/uploads-storage.ts`, `school-dashboard/src/features/uploads-storage/components/UploadsStoragePage.tsx` — authenticated delivery contract and safe preview/download behavior.
- `school-dashboard/messages/ar/uploadsStorage.json`, `school-dashboard/messages/en/uploadsStorage.json` — localized user-facing security/error text if needed.
- `.agents/skills/school-backend-architect/references/risk-watchlist.md` — dated verified outcomes and residual gaps.
- `docs/audits/uploads-security-hardening.md` — completion evidence using the backend template.

## Execution steps

### 1. Reproduce before changing code

- Add failing unit tests for `"false"` parsing, invalid/oversized pagination, traversal and absolute paths, raw URL deletion fallback, private/deleted access and wrong-owner restore.
- Add failing HTTP tests for anonymous direct content, cross-school metadata/content, public-vs-private delivery, and operation authorization.
- Run focused tests and record the expected RED failures.

### 2. Implement policy and DTO boundaries

- Define the policy input/output types around `AuthUserContext`, effective school, upload record and optional related domain context.
- Use explicit role/permission metadata on controller operations; preserve platform operator target semantics from `TenantAuthorizationService`.
- Add allowlisted `relatedEntity` values and verify related IDs belong to the same school before saving or attaching.
- Add strict integer/min/max validation and a safe `parseBoolean` transform for query strings.

### 3. Implement secure storage and delivery

- Disable the global static directory.
- Add authenticated content/thumbnail routes and a narrowly scoped public branding route.
- Stream from storage only after policy and containment checks; avoid returning raw paths.
- Remove direct URL deletion fallback; delete only the validated path from a database upload record.
- Ensure failed database writes clean up the just-created physical file without touching unrelated files.

### 4. Preserve and update consumers

- Return allowlisted upload metadata plus computed delivery URLs.
- Update the uploads dashboard to use authenticated API download/preview or safe returned URLs without exposing raw filesystem paths.
- Trace and update directly affected attachment consumers only; do not refactor unrelated domains.
- Add frontend tests or type checks for the changed upload response shape.

### 5. Run verification ladder

- Focused unit/policy tests.
- Real Nest HTTP integration suite with temporary storage and isolated synthetic records; run against disposable PostgreSQL if available.
- `npx prisma validate`, `npx prisma generate`, `npx tsc --noEmit`, production build, full unit suite, applicable integration suite.
- Frontend `check:i18n`, `check:ar-text`, `check:nav`, lint and build; responsive E2E only if the changed preview/download journey has an available environment.
- Inspect diff, tracked files, secrets, runtime data and branch tracking.

### 6. Document and deliver

- Update Backend Skill risk watchlist with reproduction, test references, commit and residual findings.
- Update frontend skill references only if a reusable frontend contract rule is established.
- Write `docs/audits/uploads-security-hardening.md` from the completion template.
- Create focused commits on `dev`, push only to `origin/dev`, and verify local SHA equals remote SHA.

## Commit boundaries

1. `test(uploads): reproduce private delivery and path safety gaps`
2. `fix(uploads): enforce policy and protected file delivery`
3. `fix(frontend): use protected upload delivery contract` (only if required)
4. `docs(security): record uploads hardening evidence`

Each commit must pass its scoped test cycle; no force-push, reset, destructive DB command or unrelated refactor.
