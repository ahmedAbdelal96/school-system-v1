# SDD ledger — plan: docs/superpowers/plans/2026-11-14-uploads-security-corrections.md

Baseline: `489132bdbe0520dcb06ce70f0be2060d21df00fc` on `dev` after fast-forward from `origin/dev`.

Pre-flight: Tasks share `UploadsAccessPolicyService` → `UploadsService` → controllers/integration fixtures; Task 1 URL/image contracts feed Tasks 2/3 public delivery tests; Task 3 test isolation is a prerequisite for all PostgreSQL tasks; Task 4 schema state is consumed by cleanup tests and final migration rehearsal.

Ruling: Use the existing `UploadsAccessPolicyService` and `StorageService` boundaries; add no queue because the review requires durable retry state, not asynchronous delivery.

Ruling: Use the exact disposable PostgreSQL identity `smart_school_system_test` on localhost plus `ALLOW_DESTRUCTIVE_TEST_DB=true`; this costs flexibility for other integration databases but prevents accidental developer/production truncation.

Completed: Secure delivery, association/publication policy, tenant/ownership checks, URL normalization, parser/content validation, durable cleanup state, permission reconciliation, fail-closed integration fixtures, and frontend authenticated preview/download handling were implemented.

Verification: Focused backend regressions passed (6 suites / 33 tests); real-auth plus legacy HTTP suites passed (2 suites / 9 tests); backend typecheck, build, and Prisma validation passed; frontend typecheck, Arabic/i18n/navigation checks, lint (0 errors, 29 baseline warnings), and real Chrome browser workflow passed. Frontend production build remains blocked by the existing Next 16 Google Fonts/Turbopack dependency resolution/network failure and is recorded as an environment/toolchain issue.

Seed correction: The Egypt production-like seed now provisions upload permissions using the same least-privilege rule as runtime user provisioning, so a fresh disposable seed can exercise the authorized dashboard workflow.
