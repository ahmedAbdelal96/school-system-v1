# Uploads Security and Private Delivery Design

**Date:** 2026-11-13  
**Branch:** `dev`  
**Baseline:** `fbc3505a79b6e929bdf4999a338b856c32e676ba`  
**Risk:** P0 child/privacy and tenant-isolation boundary

## Intent

Protect uploaded file bytes and metadata while preserving existing school workflows, public school branding, and the current uploads dashboard. The existing implementation serves the entire runtime upload directory as unauthenticated static content, trusts a free-text folder component, returns raw storage paths, and applies only class-level authentication to most upload operations.

## Goals

- Remove the unrestricted `/uploads/` static bypass.
- Add one reusable access policy for metadata, content, thumbnails, upload, listing, restore, soft delete, and hard delete.
- Enforce effective school, actor role/permission, lifecycle state, uploader ownership, and domain attachment relationships.
- Preserve existing database rows and physical paths; support legacy stored URLs through computed delivery URLs.
- Keep intentionally public school branding public only when the associated school/user workflow explicitly marks it public.
- Bound and validate pagination and boolean query parameters.
- Prove HTTP privacy, tenant isolation, ownership, traversal, deletion, and frontend URL compatibility with real tests.

## Non-goals

- No unrelated module authorization refactor.
- No destructive migration, database reset, or deletion of existing files.
- No new object-storage provider implementation.
- No claim that arbitrary legacy URLs from unrelated modules are safe until their owning domain is migrated to the policy.

## Approaches considered

1. **Authenticated delivery controller with centralized policy — selected.** Remove static serving, keep storage paths internal, expose authenticated content/thumbnail routes, and allow a narrowly justified public route for records whose `Public` access is explicitly allowed. This gives one testable authorization boundary for local and future storage providers.
2. **Database-aware static middleware.** Keep `/uploads/` and query the database before serving each path. This keeps old URLs but couples Express static behavior to tenant authorization, makes thumbnails and missing metadata ambiguous, and is difficult to make fail closed.
3. **Signed URLs for every object.** Appropriate for a real S3 provider, but the current local provider returns a direct URL from `getSignedUrl`; using it now would be fake security and would not protect local files.

The selected design follows the existing NestJS service/storage split and avoids fake signing. Existing persisted `url`, `path`, `thumbnailUrl`, and `thumbnailPath` values remain unchanged; API responses compute a safe delivery URL from the upload ID and access policy.

## Access policy

The policy is the only place that decides whether an upload can be read or mutated:

| Access level / operation | Anonymous | School user | Company operator |
|---|---|---|---|
| Public content | Only explicitly public branding assets after the public policy check | Same public policy | Same public policy |
| Private content/metadata | Deny | Uploader or explicit attachment/domain entitlement in the same school | Explicit school target plus the same resource policy; no blanket cross-school access |
| School content | Deny | Authorized school staff with the existing upload-view/manage capability and same school | Explicit target school plus capability |
| Authorized content | Deny | Explicit domain relationship or capability; parent/teacher access is not inferred from school membership | Explicit target school plus the same relationship/capability |
| Soft-deleted content | Deny through normal content/detail routes | Only authorized restore/list-management flow sees it | Same explicit target and capability |
| Delete/restore | Deny | Owner may soft-delete own upload; management role/capability may manage an authorized school file | Explicit target school and capability |
| Hard delete | Deny | Restricted to platform operator or explicit school management capability; same school/resource checks | Explicit target and capability |

The first implementation will preserve the existing role/permission catalog and use explicit upload capability names only if they are already seeded or are added through the existing seed process. No Admin/Manager bypass is introduced merely because a user is authenticated.

## API and compatibility

- `GET /api/v1/uploads/:id/content` — authenticated delivery; returns bytes only after policy evaluation.
- `GET /api/v1/uploads/:id/content?thumbnail=true` — same policy and lifecycle checks; never inherits public access from a raw thumbnail URL.
- `GET /api/v1/uploads/:id/public` — anonymous only for explicitly allowed public branding records; otherwise 404/403 without existence leakage.
- Existing metadata endpoints remain backward compatible in envelope and pagination shape, but responses no longer expose physical `path`, `thumbnailPath`, or unfiltered uploader email. `url`/`thumbnailUrl` become computed delivery URLs.
- Existing public avatar/logo writers keep their stored URL for compatibility; the read projection converts them to the public route only when their associated entity and access level pass the public policy.
- The dashboard uses returned URLs instead of constructing or trusting filesystem paths. It must continue to open public assets and authenticated content through Axios-authenticated requests where browser navigation cannot attach a bearer token.

## Filesystem and lifecycle invariants

- Resolve the configured storage root once and reject absolute paths, traversal, alternate separators, symlink escapes, and paths outside the root.
- Only database paths belonging to the selected upload record may be read or deleted; URL fallback deletion is removed.
- `relatedEntity` is an allowlisted domain key, and `relatedEntityId` is validated against the same school before persistence.
- Database soft-delete state is checked before content delivery. Physical deletion happens only from a validated database path and does not silently delete arbitrary input.
- Upload metadata is committed only after successful storage write; failed database persistence has a safe cleanup path.

## Verification plan

- Unit tests: DTO parsing, path containment, policy matrix, sanitized projections, soft-delete/restore/delete side-effect ordering.
- HTTP integration tests using Nest's real guard chain, synthetic school/user/upload fixtures, temporary storage, and Supertest: anonymous direct URL, public branding, private owner, wrong owner, parent/teacher relationship, wrong role, cross-school, deleted file, thumbnail, upload validation, and pagination.
- Filesystem tests: POSIX/Windows separators, encoded traversal, absolute paths, symlink escape where supported, malformed URL deletion, and no outside-root mutation.
- Regression gates: Prisma validate/generate, typecheck, build, focused uploads tests, backend unit suite, backend integration suite when disposable PostgreSQL is available, and affected frontend i18n/navigation/lint/build checks.

## Residual risk boundary

Legacy domain records that store arbitrary `fileUrl` strings without an `Uploads` relation are outside this policy until their owning workflow is migrated. They must be documented separately and must not be described as protected by this design.
