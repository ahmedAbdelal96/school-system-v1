# Uploads security hardening — completion evidence

**Business task:** P0 private-file delivery, upload authorization, tenant isolation, path containment, bounded pagination, and affected frontend workflow hardening.
**Baseline branch/SHA:** `dev` / `489132bdbe0520dcb06ce70f0be2060d21df00fc`
**Implementation commit:** `b94da22` (`fix uploads authorization and secure file delivery`)
**Delivery evidence commit:** `a819bad` (`docs: record uploads security verification`)
**Scope:** `nestjs-school-api-v1` uploads/storage/auth call sites, complaint/partner attachment association, dashboard consumers, upload permissions/migration, and skill risk watchlist.

## Implemented contract

- Removed unrestricted runtime `/uploads/` static serving from `main.ts`.
- Added one centralized `UploadsAccessPolicyService` for effective school scope, ownership, role/permission capability, authorized relationships, soft-delete lifecycle, and explicitly public branding.
- Added authenticated streaming for private content and an anonymous route only for active, linked `Public` school logos/user avatars. Raw filesystem paths and uploader/deleter details are no longer returned by upload metadata APIs.
- Added storage-root containment, URI decoding checks, traversal/absolute-path rejection, existing-ancestor realpath checks, and safe reads/deletes.
- Added allowlisted related entities, bounded integer pagination (`1..100`), stable ordering, and strict boolean query parsing.
- Updated complaint and partner attachment association to mark the upload relationship after the owning record exists; frontend previews/downloads now fetch bytes through the authenticated API client.
- Added additive upload permissions and grants for existing privileged accounts and school users who need attachment uploads; new school-scoped users receive `uploads:upload` during account creation.
- Corrected delivery URL generation for absolute/relative `FILE_BASE_URL`, custom `API_PREFIX`, and real content/thumbnail routes; compressed images now persist JPEG bytes with `.jpg`/`image/jpeg` metadata.
- Enforced entity-specific avatar/logo association, current authoritative branding-link checks, active-entity revocation, and centralized role-derived upload permission reconciliation for create, role assignment, and manual permission assignment.
- Added a fail-closed disposable database guard, unique OS-temp integration roots, durable storage-cleanup state, non-silent provider failure handling, parser-level multipart limits, magic/content validation, and real-auth HTTP coverage.
- Hardened the dashboard preview/download helper to close failed preview tabs and added a Chromium workflow covering preview, download, object-URL revocation, localized failure recovery, and English/Arabic direction/session behavior.

## Executed evidence

| Check | Exact command / environment | Result | Evidence |
|---|---|---|---|
| Backend typecheck | `npx tsc --noEmit` in `nestjs-school-api-v1` | PASS | zero TypeScript errors |
| Frontend typecheck | `npx tsc --noEmit` in `school-dashboard` | PASS | zero TypeScript errors |
| Focused regression tests | `npm test -- --runInBand ...` across uploads, storage, permission lifecycle, deletion reliability, and DB helper specs | PASS | 6 suites / 33 tests |
| Real HTTP integration | `$env:RUN_DB_INTEGRATION='true'; npm test -- --runInBand test/integration/uploads-security.integration.spec.ts` | PASS | isolated PostgreSQL `smart_school_system_test`, 1 suite / 5 tests |
| HTTP private/public boundaries | same integration command | PASS | wrong owner 403, cross-school 404, direct legacy URL 404, linked public logo 200 |
| HTTP pagination/response safety | same integration command | PASS | invalid `page/limit` 400; metadata omits `path`/`thumbnailPath` |
| Prisma migration rehearsal | test integration initialization runs `npx prisma migrate deploy` against `smart_school_system_test` | PASS | migration applied before fixtures |
| Backend build | `npx tsc --noEmit; npm run build` in `nestjs-school-api-v1` | PASS | zero TypeScript/build errors |
| Frontend quality gates | `npx tsc --noEmit; npm run check:ar-text; npm run check:i18n; npm run check:nav; npm run lint` in `school-dashboard` | PASS | zero type/lint errors; 29 pre-existing lint warnings; all content/navigation checks passed |
| Frontend production build | `npm run build` in `school-dashboard` | BLOCKED by environment/toolchain | Next 16 Turbopack cannot resolve `@vercel/turbopack-next/internal/font/google/font` and cannot fetch Google Fonts; no upload-source error was reported |
| Uploads focused unit/security regression | `npm test -- --runInBand src/modules/platform/users/services/user-upload-permissions.service.spec.ts src/modules/operations/uploads/uploads.service.spec.ts src/modules/operations/uploads/uploads-access-policy.service.spec.ts src/modules/operations/uploads/uploads-deletion-reliability.service.spec.ts src/modules/operations/storage/providers/local-storage.provider.spec.ts test/helpers/test-database.helper.spec.ts` | PASS | permission lifecycle, URL/thumbnail contract, entity/public revocation, cleanup failure, path/image validation, and DB guard tests |
| Real production guard-chain HTTP integration | `$env:RUN_DB_INTEGRATION='true'; $env:ALLOW_DESTRUCTIVE_TEST_DB='true'; npm test -- --runInBand test/integration/uploads-real-auth.integration.spec.ts` | PASS | 4 tests: actual JWT/role/persona/permission/school guards, private/public/thumbnail bytes, custom prefix + absolute base, corrupt/oversized multipart |
| Legacy overridden HTTP regression | `$env:RUN_DB_INTEGRATION='true'; $env:ALLOW_DESTRUCTIVE_TEST_DB='true'; npm test -- --runInBand test/integration/uploads-security.integration.spec.ts` | PASS | 5 tests: ownership, tenant, direct URL, public branding, thumbnail, malicious entity and pagination boundaries |
| Frontend browser workflow | `UPLOADS_E2E_BROWSER_EXECUTABLE='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'; npm run test:e2e:uploads` with live local API/dashboard and seeded Admin credentials | PASS | preview new tab, authenticated download, object-URL revocation, error-tab cleanup, and en/ltr + ar/rtl all passed |

## Corrective review — active content and permission precedence (2026-11-14)

- Active content: `Other`, `Audio`, and `Video` now use explicit MIME allowlists; audio/video also require matching container signatures. HTML, SVG, XML, and content-signature markers are rejected at upload validation. Existing unsafe records are delivered as `application/octet-stream` attachments with `nosniff`, private no-store caching for private files, and a sandbox CSP.
- Frontend preview: `openAuthenticatedUpload` previews only server-approved PDF/JPEG/PNG/WebP responses. Unsupported or active responses close the blank preview tab and use a download flow, preventing a same-origin Blob preview.
- Permission precedence: `20261114012000_upload_permission_precedence` adds `isRoleDefault`; forward migrations `20261114013000_reconcile_legacy_upload_permission_provenance` and `20261114014000_enforce_legacy_upload_least_privilege` reclassify provable legacy defaults, audit ambiguous grants, and remove unverified elevated defaults from ordinary roles. Explicit denials remain untouched; explicit grants can be reapproved through the normal assignment path.
- Corrective real-auth integration evidence: the isolated PostgreSQL suite passed 7 tests, including migrated Admin/Manager downgrade, replay of both forward remediation SQL files, stale-token invalidation, explicit grant reapproval, unrelated private-file access, and list/content/restore/delete/hard-delete authorization. Focused unit evidence passed 17 tests.
- Fresh gates passed: backend `npx tsc --noEmit` and `npm run build`; frontend `npx tsc --noEmit` and `npm run build` (287 static pages generated).
- Chromium active-content proof passed with the live compiled Nest API and production Next server: safe PDF preview, authenticated download, object URL revocation, mocked HTML active-content download fallback with no dashboard-origin execution, authorization-tab cleanup, and en/ltr + ar/rtl.

## Remaining risk / rollback

- Existing legacy records retain their physical `path` and old `url` columns for compatibility, but API responses do not expose them. Their content is served only through policy routes after the record is addressed by upload ID.
- The local provider is fail-closed for out-of-root paths; cloud providers must implement the same `read` contract before being enabled.
- Cleanup failures leave an auditable soft-deleted upload with retry state (`storageCleanupPending`, attempts, last error, completion time). A future worker/reconciler can retry these rows without re-opening access.
- Rollback is forward-compatible at the database layer: the permission migration is additive and existing upload columns remain intact. Reverting application code without restoring the previous static route is intentionally not recommended because it would reopen the P0 exposure.

**Verdict:** DONE — the legacy migration invariant, real HTTP authorization behavior, build/typecheck gates, and Chromium active-content proof are verified on the corrective `dev` work.
