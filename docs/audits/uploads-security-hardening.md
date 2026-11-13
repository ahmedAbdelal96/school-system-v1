# Uploads security hardening — completion evidence

**Business task:** P0 private-file delivery, upload authorization, tenant isolation, path containment, bounded pagination, and affected frontend workflow hardening.
**Baseline branch/SHA:** `dev` / `fbc3505a79b6e929bdf4999a338b856c32e676ba`
**Implementation commit:** `ef57b49` (`dev`)
**Delivery evidence commit:** recorded by the final delivery report after this evidence update
**Scope:** `nestjs-school-api-v1` uploads/storage/auth call sites, complaint/partner attachment association, dashboard consumers, upload permissions/migration, and skill risk watchlist.

## Implemented contract

- Removed unrestricted runtime `/uploads/` static serving from `main.ts`.
- Added one centralized `UploadsAccessPolicyService` for effective school scope, ownership, role/permission capability, authorized relationships, soft-delete lifecycle, and explicitly public branding.
- Added authenticated streaming for private content and an anonymous route only for active, linked `Public` school logos/user avatars. Raw filesystem paths and uploader/deleter details are no longer returned by upload metadata APIs.
- Added storage-root containment, URI decoding checks, traversal/absolute-path rejection, existing-ancestor realpath checks, and safe reads/deletes.
- Added allowlisted related entities, bounded integer pagination (`1..100`), stable ordering, and strict boolean query parsing.
- Updated complaint and partner attachment association to mark the upload relationship after the owning record exists; frontend previews/downloads now fetch bytes through the authenticated API client.
- Added additive upload permissions and grants for existing privileged accounts and school users who need attachment uploads; new school-scoped users receive `uploads:upload` during account creation.

## Executed evidence

| Check | Exact command / environment | Result | Evidence |
|---|---|---|---|
| Backend typecheck | `npx tsc --noEmit` in `nestjs-school-api-v1` | PASS | zero TypeScript errors |
| Frontend typecheck | `npx tsc --noEmit` in `school-dashboard` | PASS | zero TypeScript errors |
| Focused regression tests | `npm test -- --runInBand src/modules/operations/uploads src/modules/platform/users/services/user-query.service.spec.ts src/modules/platform/schools/schools.service.spec.ts src/modules/operations/storage/providers/local-storage.provider.spec.ts` | PASS | 6 suites / 24 tests |
| Real HTTP integration | `$env:RUN_DB_INTEGRATION='true'; npm test -- --runInBand test/integration/uploads-security.integration.spec.ts` | PASS | isolated PostgreSQL `smart_school_system_test`, 1 suite / 5 tests |
| HTTP private/public boundaries | same integration command | PASS | wrong owner 403, cross-school 404, direct legacy URL 404, linked public logo 200 |
| HTTP pagination/response safety | same integration command | PASS | invalid `page/limit` 400; metadata omits `path`/`thumbnailPath` |
| Prisma migration rehearsal | test integration initialization runs `npx prisma migrate deploy` against `smart_school_system_test` | PASS | migration applied before fixtures |
| Backend build | `npx tsc --noEmit; npm run build` in `nestjs-school-api-v1` | PASS | zero TypeScript/build errors |
| Frontend quality gates | `npx tsc --noEmit; npm run check:nav; npm run check:i18n; npm run lint; npm run build` in `school-dashboard` | PASS | zero type/lint errors; 29 pre-existing lint warnings; production build completed |

## Remaining risk / rollback

- Existing legacy records retain their physical `path` and old `url` columns for compatibility, but API responses do not expose them. Their content is served only through policy routes after the record is addressed by upload ID.
- The local provider is fail-closed for out-of-root paths; cloud providers must implement the same `read` contract before being enabled.
- Rollback is forward-compatible at the database layer: the permission migration is additive and existing upload columns remain intact. Reverting application code without restoring the previous static route is intentionally not recommended because it would reopen the P0 exposure.

**Verdict:** VERIFIED — implementation and regression evidence complete in `ef57b49`; the final evidence update is committed separately.
