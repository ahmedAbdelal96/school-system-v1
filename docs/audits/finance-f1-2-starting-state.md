# Finance F1.2 starting state

Date: 2026-09-22

## Environment

- `NODE_ENV=development`
- PostgreSQL `localhost:5432`
- Database `smart_school_system`
- 45 migrations deployed; schema up to date after the additive currency-resolution migration
- No reset, truncate, reseed, or normal finance deletion performed

## Reproduced blockers

1. Full backend lint reports `644 errors / 203 warnings`.
2. The accounting route contains COA, periods, mappings, and readiness, but no
   Opening Balance posting form.
3. P&L and Balance Sheet have backend endpoints but no dedicated frontend routes.
4. Historical currency resolution is only reported as null snapshot counts; there
   is no dry-run/apply or audited human-resolution workflow.
5. Reconciliation has summary/backfill primitives but no complete classified,
   dry-run/apply repair workflow for current finance integrity findings.
6. No authenticated HTTP/browser smoke evidence exists for the complete Finance
   workflow.

## Current database evidence

Three schools are present. All are `BillingOnly`. `Schools.currency` is `EGP` and
`SchoolSettings.currency` is `SAR` for each school. Current legacy null currency
snapshot counts were re-audited before implementation and remain visible through
Finance Health; they are not treated as safely repairable without evidence.

The current system contains legacy invoices, payments, allocations, adjustments,
and reversals but no normal posted journals. F1.2 fixtures must therefore use
unique markers and be cleaned independently.

## F1.2 implementation status

The Ledger, periods, posting boundary, opening-balance backend command, Trial
Balance, P&L, Balance Sheet calculations, and PostgreSQL proof from F1.1 are
preserved. F1.2 now adds the Opening Balance, statement, and Finance Health
routes, additive historical resolution storage/endpoints, and classified
reconciliation endpoints. Full lint and authenticated browser verification remain
open closure criteria.
