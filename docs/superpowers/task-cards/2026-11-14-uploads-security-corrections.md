# Backend pre-code task card — uploads security corrections

**Task:** Corrective completion of post-implementation uploads security review
**Business objective / affected schools:** Protect private school documents, preserve official branding workflows, and prevent test/cleanup operations from touching developer or production data.
**Baseline branch/SHA and git status:** `dev` / `489132bdbe0520dcb06ce70f0be2060d21df00fc`, clean after fast-forward from `origin/dev`.
**Existing checks executed / NOT RUN:** Source inspection and risk reproduction complete; corrective tests NOT RUN before implementation.
**Risk class:** P0 / P1

## User and workflow
- Actors and allowed operations: ordinary school users upload private attachments; parents/teachers may read only owned/related authorized files; Admin/Manager manage their school; platform operators target an explicit school; only current official user avatar/school logo can be public.
- Trigger and normal workflow: upload or replace a file, associate it after the owning domain record exists, deliver through the registered API route, and clean up replaced/deleted content.
- Correction, failure and retry behavior: denied association has no file/DB side effect; failed physical cleanup leaves durable retry state; failed final DB deletion leaves a retryable upload row.
- Expected persisted result and business value: DB metadata, counters, official references, and physical bytes agree or explicitly record recoverable cleanup state.

## Impact tracing
- Controller/routes/DTO/guard metadata: `UploadsController`, user avatar routes, school logo routes, global AuthModule guard chain, Multer interceptors.
- Services/repositories and existing abstractions: `UploadsService`, `UploadsAccessPolicyService`, `StorageService`, `LocalStorageProvider`, `UserService`, `UserQueryService`, `SchoolsService`.
- Prisma model/constraints/migrations: `Uploads`, `Users.avatar`, `Schools.logo`, `UserPermissions`, additive cleanup-state migration.
- Frontend consumers/reports/other modules: uploads storage page, complaint attachments, partner documents, user/school safe URL projections.
- Docs/PRD/ADR and known tests: post-implementation risk watchlist, uploads audit, focused unit tests, overridden and real HTTP integration, Playwright.

## Mandatory invariants
- Canonical source of truth: `Uploads` metadata plus authoritative `Users.avatar`/`Schools.logo`; physical storage is reconciled through durable cleanup state.
- School scope and platform operator behavior: school token is fixed to its school; platform operator must name one target school; no body/query override for school-scoped users.
- Allowed/denied role × specific record matrix: self/related attachment allowed; unrelated same-school branding denied; Admin/Manager only manage within school; platform operators explicit target; cross-school denied.
- Child privacy and permitted output fields: no physical paths or uploader/deleter fields in API responses; private bytes require authenticated policy.
- Transaction boundary and side-effect ordering: DB cleanup intent/counters before physical deletion; row removal only after physical absence; retries are idempotent.
- Server pagination, indexing and large-data considerations: existing upload page limit remains `1..100` with deterministic order.
- Compatibility, migration and rollback/forward-fix: additive columns and permissions; legacy URLs remain resolvable only through validated records.

## Acceptance plan
- Normal journey and actual result: upload private/public asset, fetch metadata URL, fetch exact bytes including thumbnail, replace/revoke branding.
- Wrong role/owner/school and nested-ID spoof: real JWT guard chain plus policy suite; no mutation on denial.
- Failure midway, rollback, retry, audit: injected provider/DB failures retain durable cleanup state and stable counters.
- Real database and HTTP/API evidence: isolated PostgreSQL `smart_school_system_test`, unique OS temp storage root.
- Relevant frontend end-to-end: Playwright Chromium preview/download/error and session continuity when configured.
- Exact commands: plan final verification ladder plus `ALLOW_DESTRUCTIVE_TEST_DB=true RUN_DB_INTEGRATION=true npm test -- --runInBand ...`.

**Implementation approach:** Correct the existing architecture in place; do not redesign authentication or introduce queues. Add only the policy methods, request interceptor, cleanup-state fields, isolated test harness, and browser proof required by the findings.
