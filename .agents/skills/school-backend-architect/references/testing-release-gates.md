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

Use `../assets/completion-report.template.md`. Do not declare full module done solely from freshly written unit tests.
