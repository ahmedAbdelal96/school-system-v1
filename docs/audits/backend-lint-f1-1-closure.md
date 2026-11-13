# Backend lint F1.1 closure audit

## Inventory

The prior F1 baseline reported `691 errors / 203 warnings`. A fresh full run on
2026-09-22 reports `644 errors / 203 warnings` (847 total problems). The count
change reflects the current dirty development tree and configuration output; it
is not treated as a completed debt cleanup.

The remaining errors are predominantly historical formatting and type-safety debt
across unrelated academic, attendance, platform, wallet, and test modules. Typical
rules include `prettier/prettier`, `@typescript-eslint/no-unsafe-enum-comparison`,
`no-unused-vars`, `ban-ts-comment`, and `no-misused-promises`.

## F1.1 classification

- F1.1 DTOs, controllers, entities, and the dedicated PostgreSQL proof pass
  focused ESLint with zero errors.
- The existing `ledger.service.ts` still has historical full-file formatting and
  type-safety findings. They were not hidden or globally suppressed; changing the
  whole service would create unrelated churn.
- Frontend F1.1 files pass focused lint; full frontend lint remains at zero errors
  with 27 existing warnings.

## Closure decision

The required target of zero backend lint errors is not reached. F1.1 is therefore
not marked CLOSED. A separate controlled lint-debt program is required, with each
module batch followed by tests, TypeScript, and build verification.
