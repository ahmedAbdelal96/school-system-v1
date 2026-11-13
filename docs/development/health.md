# Development Health Baseline

Updated 2026-09-29 during Phase C.6 documentation consolidation.

## Frontend baseline closure

The C.1–C.5 frontend baseline program is **CLOSED** within the documented scope. The final evidence and phase progression are consolidated in [Frontend Baseline — Final Closure](../audits/frontend-baseline-final-closure.md).

## Passing checks

- Backend production build: passing.
- Backend relevant authorization/intelligence regression suites: 6 suites, 52 tests passing in the final C.5 verification.
- Frontend TypeScript check: passing.
- Frontend production build: passing.
- Frontend navigation validation: passing.
- Frontend i18n encoding validation: passing.

## Backend lint baseline

- `npx eslint` now uses `tsconfig.eslint.json`, so source and test files are checked against the correct TypeScript project.
- `npm run lint` is read-only; automatic fixes require the explicit `npm run lint:fix` command.
- Focused recent-phase lint: 0 errors, 6 low-risk test warnings.
- Full backend lint: 759 findings (548 errors, 211 warnings), primarily historical formatting, async-wrapper, unused-variable, and type-safety debt. See [backend-lint-baseline.md](../audits/backend-lint-baseline.md).

## Runtime startup follow-up

On 2026-08-03, a startup log exposed a real dependency-wiring defect: `WsJwtGuard` required `UserQueryService`, but `TransportModule` did not import the module that provides it. `TransportModule` now imports `UsersModule`; backend compilation passes and a bounded production-start smoke run stayed alive without the previous `UnknownDependenciesException`.

The same startup log reports expected environment warnings when local secrets and SMTP settings are absent: the default encryption key is unsafe for production, and email verification is unavailable until `ENCRYPTION_KEY` and SMTP variables are configured.

## Known failures

- Backend full unit run: passing, 51 suites / 281 tests.
- Backend lint remains affected by repository-wide production lint debt and test-file project-service configuration errors. No global rule was disabled and no automatic formatting was run.
- Frontend lint: passing with 0 errors and 29 pre-existing warnings. Warnings include image optimization, dependency guidance, and existing library-compatibility advisories.
- Frontend build emits the existing stale `baseline-browser-mapping` advisory.

## Stabilization changes

Test fixtures were aligned with current constructor dependencies, transactions, counters, tenant guard DI, current auth token APIs, soft-delete filtering, and current permission bypass policy. Four obsolete suites were removed after confirming their production files/APIs no longer exist. Frontend exam queries now call both scope variants unconditionally and select the active result; finance adapters preserve query arguments without conditional hook calls. Render-time randomness, redirect mutation, synchronous effect updates, and unescaped text were corrected in targeted components.

See [the audit](../audits/test-and-build-stabilization.md) for the command matrix and remaining work.
