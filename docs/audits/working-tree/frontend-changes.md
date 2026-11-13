# Frontend Working-Tree Changes

## Dominant groups

### Finance, wallets, cafeteria, NFC, and parent finance — mixed/untracked

New routes, features, API clients, hooks, and types cover admin finance, finance reports, parent/student finance, wallet top-ups, cafeteria POS, NFC tags/usage/card history, and admin parents. These are a coherent product wave but depend on high-risk backend changes and payment/device contracts.

Representative untracked paths include:

- `src/features/finance-reports/`
- `src/features/wallet-funding/`
- `src/features/cafeteria/`
- `src/features/nfc/`
- `src/features/parents/`
- `src/lib/api/finance-reports.ts`
- `src/lib/api/wallet-funding.ts`
- `src/lib/api/cafeteria.ts`
- `src/lib/api/nfc.ts`

### Academic and teacher workflows — tracked

Attendance, grades, exams, homework, timetables, subjects, teacher-subjects, materials, teacher notes, and reports have page/component/API/type changes. This is a large cross-cutting UI/API compatibility group, not a single feature.

### Parent and student flows — tracked plus new routes

Parent dashboards, child attendance/grades/profile pages, and new child finance/wallet routes changed. Review against parent-child authorization and school scope before accepting.

### Localization — tracked and untracked

Many Arabic and English message catalogs changed. New catalogs include cafeteria, finance reports/surfaces, NFC, and wallet funding. The i18n check previously passed, but semantic key completeness still requires feature-level review.

### Navigation, auth, and shared API infrastructure — high risk

`src/config/navigation/*.tsx`, `src/config/api.ts`, `src/lib/api/http-client.ts`, `src/lib/auth/constants.ts`, and shared form/auth changes affect every role and feature. These must be reviewed before feature-specific UI changes.

### Temporary/generated-looking files — do not mix with product commits

Untracked root files include build logs, frontend runtime logs, smoke screenshots, and the Phase 0 lint/build logs:

`build-frontend.log`, `build.log`, `frontend-dev.log`, `frontend-final.err.log`, `frontend-final.out.log`, `frontend-smoke-3002.log`, `frontend-smoke-3003.log`, `frontend-smoke-3004.log`, `phase0-frontend-build.log`, `phase0-frontend-lint.log`, `cafeteria-pos-smoke.png`, and `cafeteria-pos-final-smoke.png`.

These are not source changes. They are currently visible because the frontend `.gitignore` does not ignore generic `*.log` or `*.png` files.

## Frontend status interpretation

Navigation and i18n checks passed previously. Frontend lint reported 43 errors and 32 warnings, and the production build compiled but timed out during TypeScript validation. New feature surfaces should therefore be reviewed as partial until those checks complete cleanly.
