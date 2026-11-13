# Backend Lint Baseline

Updated 2026-08-03.

## Configuration corrections

- Added `tsconfig.eslint.json` covering both `src/**/*.ts` and `test/**/*.ts` without emitting files.
- ESLint now uses that explicit project instead of project-service auto-discovery against a build tsconfig that excluded tests.
- ESLint ignores generated/build/coverage/log/migration output only.
- Test-only Jest mock assertions disable `@typescript-eslint/unbound-method`, which is not meaningful for the mock methods being inspected. Production source keeps the rule enabled.
- Changed `npm run lint` to be read-only. The previous script included `--fix`; it is now available explicitly as `npm run lint:fix`.

## Focused recent-phase lint

The focused command covers tenant/auth, academic lifecycle, recent test fixtures, and transport/controller wiring:

```powershell
npx eslint src/common/tenant src/database/prisma/prisma.module.ts src/modules/platform/auth src/modules/platform/auth/auth.service.ts src/modules/academics/academic-lifecycle.ts src/modules/academics/academic-lifecycle.spec.ts src/modules/academics/academic-years src/modules/academics/academic-terms src/modules/engagement/activity-attendance/services/activity-attendance-bulk.service.spec.ts src/modules/engagement/notifications/services/notification-query.service.spec.ts src/modules/operations/transport/transport.module.ts src/modules/operations/transport/transport.controller.spec.ts src/modules/engagement/activities/activities.controller.spec.ts
```

Result: 0 errors and 6 low-risk test warnings.

## Full baseline

`npm run lint` result: 759 problems — 548 errors and 211 warnings.

Largest rule groups:

| Rule | Count | Classification |
|---|---:|---|
| `prettier/prettier` | 377 | Historical style/line-ending drift |
| `@typescript-eslint/require-await` | 190 | Legacy async wrappers, mostly warnings |
| `@typescript-eslint/no-unused-vars` | 107 | Legacy unused parameters/imports |
| `@typescript-eslint/no-unsafe-enum-comparison` | 21 | High-value type correctness debt |
| `@typescript-eslint/no-unnecessary-type-assertion` | 19 | Low-risk cleanup |
| `@typescript-eslint/restrict-template-expressions` | 12 | Null/error formatting safety |
| `@typescript-eslint/unbound-method` | 7 | Remaining non-Jest method references |
| `@typescript-eslint/no-require-imports` | 6 | Module-style debt |
| `@typescript-eslint/ban-ts-comment` | 6 | Suppressed type-check debt |

By broad module area, `src/modules` accounts for 692 findings, followed by `test/integration` with 29, `src/shared` with 12, and `src/common` with 9. The baseline is predominantly historical module/style debt, not project-file parsing failures.

## High-value follow-up order

1. Review unsafe enum comparisons in authorization, academic status, attendance, and finance code.
2. Review async wrappers and promise handling in queue, notification, and controller paths.
3. Remove unused variables where they hide incomplete security or tenant checks.
4. Address template-expression and error-string safety.
5. Handle style debt separately from correctness work.

The phase intentionally does not attempt repository-wide cleanup.
