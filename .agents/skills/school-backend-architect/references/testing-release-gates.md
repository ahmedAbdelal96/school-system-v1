# Executable verification ladder and evidence discipline

Backend script names were inspected in `nestjs-school-api-v1/package.json` on 2026-11-13; **reconfirm** on current checkout. Run from repository root unless otherwise noted.

## Static and build
```bash
npm --prefix nestjs-school-api-v1 run lint
npm --prefix nestjs-school-api-v1 run build
npm --prefix nestjs-school-api-v1 run test:unit -- --runInBand
npm --prefix nestjs-school-api-v1 run test:integration -- --runInBand
npm --prefix nestjs-school-api-v1 run test:e2e -- --runInBand
npm --prefix nestjs-school-api-v1 run test:ci
```
From `nestjs-school-api-v1`: `npx tsc --noEmit`, `npx prisma validate`, `npx prisma generate`, `npx prisma migrate status`. Only on authorized **disposable** database: `npx prisma migrate deploy`; test upgrade from prior schema AND clean migration if schema changed. Check Jest configuration and environment; do not assume every suite can run without PostgreSQL/Redis.

## Evidence by risk
- **Pure logic:** focused units, build, types, lint, regression.
- **Controller/DTO:** HTTP e2e, Swagger, valid/invalid payload, pagination, actor and record ownership.
- **Security/tenant:** correct role allowed; wrong role, unrelated child, unrelated class, other school, nested-school spoofing, operator missing target, revoked token. Assert no side effect on denial.
- **Data/migration:** clean + upgrade rehearsal on isolated PostgreSQL, constraints/indexes and data preservation.
- **Finance/ledger:** real Postgres parallel requests, idempotency, balanced posting, reversals, provider replay, crash recovery.
- **Timetable/placement/stock:** N>=2 simultaneous operations, final persisted state/capacity and class/teacher overlap assertion.
- **Queue/webhook/socket/upload:** real protocol or integration fixtures where possible; authenticated/anonymous behavior, signature, retry, double delivery and cross-school scope.
- **Cross-portal:** at least one full authorized workflow linking backend state, read model, report and frontend consumer. Invoke frontend skill and its quality gates as appropriate.

## CI is a release gate
GitHub Actions workflows must be inside **repository-root** `.github/workflows/`; a nested `nestjs-school-api-v1/.github/workflows/` is not automatically discovered by Actions. Verify real workflow run on actual commit/PR, correct `working-directory` or `npm --prefix`, lockfile and PostgreSQL/Redis setup. Critical checks must fail the pipeline (no `continue-on-error` for mandatory gates). Do not call CI working until a run is observed.

## Honest completion
Record exact command, environment/DB class, exit status, passed/failed/skipped tests and failures. Never synthesize counts, weaken tests, use `.only`, broad mocks or `|| true` to claim green. Distinguish baseline failures from regressions with evidence. Inspect `git diff --check`, untracked sources, ignored essential source, secrets, compiled artifacts, migration and API changes.

**Verdicts:**
- DONE: assigned business journey and relevant gates proven.
- READY FOR REVIEW: implementation and scoped evidence pass, outstanding release evidence named.
- BLOCKED: critical invariant/evidence cannot be proven; record exact blocker.
- NOT VERIFIED: implementation or code reviewed without actual execution.

For student lifecycle integrity, a focused proof must include at least one real PostgreSQL race for class capacity and one for duplicate target-year promotion/retry. Assert persisted enrollment/history counts and the current-summary projection, not only HTTP/service responses. Promotion tests must also prove ordinary requests fail closed when no approved progression policy exists and that a manual override carries authorization, reason, and actor evidence.

Use `../assets/completion-report.template.md`. Do not declare full module done solely from freshly written unit tests.

## Destructive-test isolation (non-negotiable)

Before any migration, integration fixture, or cleanup: assert the exact configured database is a disposable test target (not merely `NODE_ENV=test`), using explicit allowlisted name/host and an affirmative test-only flag. Reject missing/ambiguous `DATABASE_URL`. Never run shared database `TRUNCATE`, `DROP`, `migrate reset`, or migration rehearsal without this guard and authorized environment. Put file fixtures in a unique OS temporary directory and recursively remove **only the directory created by that test run**; never remove shared `uploads/documents`, `uploads/schools` or user data folders. Always make cleanup robust under a failed `beforeAll`.

## End-to-end security evidence

A real HTTP integration suite must distinguish (a) test-module tests with overridden JWT/guards from (b) actual application bootstrap using its global guards, middleware and public/static routing. Mocked principal injection can validate policy, but cannot prove real authentication or remove a static bypass. Verify generated metadata URLs return correct bytes over real routes (public/private/thumbnail), with `FILE_BASE_URL` and API prefix variants. Include new-user permission provisioning, unrelated same-school entity, public branding revocation, malformed multipart/oversized content, and cleanup failure cases. Record what was actually executed.

## Identity / permission-change regression

For every change touching account create/update, role assignment, permissions, or migrations: run **real HTTP authorization checks** for ordinary users attempting role/status/school/another-user changes, and ensure no persisted mutation. Exercise explicit allow and deny precedence before/after role changes and permission-assignment operations, new and existing users, and migrations of non-default exceptions. Successful unit tests that explicitly encode unconditional permission replacement do not prove correct least-privilege governance.

## Existing-data permission upgrade rehearsal

For permission provenance or precedence migrations, **new synthetic user tests are not enough**. Seed a representative DB at the prior migration version, including automatically provisioned legacy role grants, known explicit denies/custom exceptions, and school membership. Apply forward migrations in a disposable DB. Test privilege downgrade (Admin/Manager -> Teacher/Parent), revoked and reissued tokens, access to unrelated same-school private documents, role restoration, and user/tenant permission reports. Verify migrated-row provenance is correctly classified: a defaulted flag must not convert an old automatically provisioned elevated permission into an irrevocable explicit override. Distinguish what cannot be inferred from historical rows and use least-privilege audited remediation. Keep all destructive tests isolated.

## Permission provenance migrations and unique-key collision tests

For a migration that changes a uniqueness-key column (e.g., `isRoleDefault`), construct the full set of rows legal in the **old** schema, including both `true` and `false` for the same user and permission. Do not run bulk `UPDATE false -> true` without collision-safe consolidation and proven preservation of explicit denies, trusted grants, audit evidence and effective permissions. A SQL replay on a database where all migrations are already applied is not an end-to-end historical `prisma migrate deploy` rehearsal. Prove the real forward chain from a previous application/database snapshot, compare row counts and effective role/tenant permissions before and after, and verify no existing migration becomes an unresolvable upgrade blocker.

## Seed-only development baseline — practical acceptance policy

As confirmed by the project owner on 2026-11-14, the **current Smart School development database contains only seed/test data**. For this stage, the primary persistence acceptance gate is: create a verified disposable database -> `prisma migrate deploy` from zero -> run deterministic seed -> verify sample accounts, role defaults/explicit grants/denies, tenant isolation and core API journey. Test fresh checkout/build and applicable integrations. If the actual local seeded database has already traversed intermediate migrations, test that supported state too; do not invent production-data obligations.

Historical migration collision scenarios should be assessed for actual reachable seeded states. Record migration-chain defects when they block fresh install or an existing supported dev upgrade, and fix them. Do not spend days proving hypothetical real-customer legacy transitions when none exist. This is **not permission to reset the user's existing development database**: the actual DB identity and explicit user permission are required before touching its data. Never weaken fail-closed guards protecting real/shared/staging/production or non-test storage.

## Academic calendar and readiness evidence

For academic-year changes, prove date-effective current-year/term resolution with a school timezone, expired/future/between-term readiness states, inclusive overlap (including shared-endpoint and enclosing ranges), next-day adjacency, active-term uniqueness, school ownership, dependent-record deletion/restore protection, and a retry-idempotent draft rollover. Use a guarded disposable PostgreSQL migration rehearsal for exclusion/unique constraints and a real AppModule HTTP test for authenticated tenant behavior. Seed calendars must be generated from an explicit `SEED_REFERENCE_DATE`; never hard-code a year that can become expired while the seed still reports an active operational calendar.

## Bulk revocation and route precedence regression

For identity lifecycle tasks, test one **real logged-in session before and after both individual and bulk** suspend/delete/status changes. A 200 from the bulk endpoint is not proof sessions were revoked. Require stale JWT rejection (401), disabled/deleted-user login rejection, no unauthorized write, and actual persistence/tokenVersion checks. Exercise self-password route with concrete HTTP method/path against full AppModule (test route precedence; use actual frontend client URL); confirm current-password change is self-only and admin reset a distinct privileged operation. Avoid substituting policy unit tests for runtime route matches. When a final edit follows a PASS, re-run impacted build/typecheck, or report as NOT RUN.

## Password confirmation and frontend release journey

When an API DTO exposes `confirmPassword`, choose an explicit contract: either server-side equality check against `newPassword`, or presentation-only confirmation with no DTO requirement. Never require a field and silently ignore its mismatch, and do not default a missing confirmation to the password inside API clients. Real HTTP tests should verify mismatch rejection where applicable. For password UI changes, verify the actual browser journey with the expected 401 on revoked sessions; absence of Chromium/browser proof is a frontend acceptance gap, distinct from proven backend authorization regression.
