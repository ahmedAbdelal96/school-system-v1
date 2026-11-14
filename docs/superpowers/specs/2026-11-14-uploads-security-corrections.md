# Uploads security corrections specification

## Required outcome

The uploads subsystem must preserve the previous P0 security boundary while closing the 2026-11-14 independent review findings: delivery URLs must be real routes, related-entity/public-branding operations must prove entity authority, destructive integration tests must be fail-closed and isolated, upload permissions must remain least-privilege across account lifecycle, cleanup must be retryable and durable, multipart/image validation must be bounded and byte-consistent, and the affected dashboard workflow must be browser-verified.

## Acceptance invariants

1. `FILE_BASE_URL` may be absolute or relative and `API_PREFIX` may be customized; generated content URLs and thumbnail query parameters must be valid registered routes.
2. Public delivery must require the upload to be the active official avatar/logo reference. Replaced, unlinked, inactive, deleted, or revoked branding must return 404.
3. A generic attachment uploader cannot associate or publish another user's avatar, a school's logo, or an unrelated entity. Admin/Manager and platform operators are allowed only within their central role/school policy.
4. Migrations/TRUNCATE/cleanup in upload integration tests require an explicit disposable DB identity and unique temporary storage root.
5. Physical deletion failures do not silently remove DB metadata; retry state remains durable and counters do not drift.
6. The request boundary has a finite multipart file limit; actual image bytes are parsed; transformed JPEG metadata is stored as JPEG.
7. The real Nest AuthModule guard chain is tested separately from overridden-principal policy tests.
8. Browser preview/download behavior is tested with real authenticated frontend requests where the environment provides credentials and running services.
