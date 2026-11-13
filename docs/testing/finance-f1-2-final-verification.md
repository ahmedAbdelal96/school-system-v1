# F1.2 Verification Record

## Passed

- `NODE_ENV=development`, PostgreSQL host `localhost:5432`, database `smart_school_system` verified.
- `npx prisma validate`, `npx prisma generate`, `npx prisma migrate deploy`, and `npx prisma migrate status` passed; migration 45 is applied and the database is up to date.
- Backend build passed after the currency-resolution schema and service changes.
- Frontend TypeScript, i18n validation, and focused lint passed after the Opening Balance, statements, and Finance Health pages were added.
- Full backend unit suite passed after the F1.2 additions: 68 suites / 348 tests. Focused ledger, school-setup, currency-resolution, authorization, and finance tests also passed.
- Historical currency and reconciliation dry-runs executed without mutation and produced exact school-scoped counts.
- Authenticated HTTP smoke passed in development with an isolated Finance account: `/auth/me`, readiness, currency-resolution dry-run, reconciliation dry-run, Profit and Loss, and Balance Sheet all returned HTTP 200. The selected school remains `BillingOnly` and readiness remains blocked by the confirmed historical gaps; no mutation endpoint was executed.
- Authenticated browser smoke passed in the Arabic UI at `/ar/admin/fees-finance/accounting/health`, `/profit-and-loss`, `/balance-sheet`, and `/opening-balances`. The browser visibly showed the four readiness blockers, 3,000 ambiguous historical currency rows, 1,500 reconciliation human decisions, ledger-backed zero reports, and the opening-balance readiness gate.
- A development-only isolated smoke account and the Finance permissions declared by the seed contract were created because the existing development users had no Finance permission rows. No existing user or business record was modified.

## Not completed

- Full backend lint remains **706 errors / 204 warnings** (pre-F1.2 baseline: 644 / 203). The increase is concentrated in the large changed `ledger.service.ts`; this remains a closure blocker and is documented separately.
- Responsive viewport and mutation smoke were not executed. Mutation was intentionally not attempted because FullAccounting is correctly blocked and the reconciliation dry-run reports no safe deterministic repairs.

No reset, reseed, truncate, normal finance deletion, posted-journal rewrite, or FullAccounting activation was performed.
