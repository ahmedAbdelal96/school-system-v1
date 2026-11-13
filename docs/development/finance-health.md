# Finance Health

## Commands

- `npx prisma validate`
- `npx prisma generate`
- `npx prisma migrate deploy`
- `npm run build`
- `npx jest --config=jest.config.ts --runInBand --runTestsByPath test/integration/finance-foundation.integration.spec.ts` with `RUN_FINANCE_FOUNDATION_PROOF=true`
- the partner settlement proof with `RUN_PARTNER_SETTLEMENT_PAYMENT_PROOF=true`

## Baseline

The focused F1 and partner PostgreSQL proofs pass. The full integration discovery currently includes pre-existing suites with imports such as `src/modules/auth/guards/jwt-auth.guard` and old notification repository paths; those are unrelated test drift and remain to be repaired in a dedicated stabilization phase.

Finance readiness intentionally remains false for a school with unresolved historical currency or reconciliation gaps.

F1.1 also exposes `criticalIssues` and `currencyMismatch`. Required Opening
Balance Equity and Retained Earnings mappings are part of FullAccounting
readiness. The local development schools currently have a school/settings
currency mismatch and null historical fee currency snapshots, so they remain
blocked until explicitly resolved.

F1.2 operational surfaces:

- [Finance currency authority](../architecture/finance-currency-authority.md)
- [Historical currency resolution](../architecture/historical-currency-resolution.md)
- [Reconciliation policy](../architecture/finance-reconciliation-policy.md)
- [Opening Balance workspace](../product/opening-balance-workspace.md)
- [Finance Health product behavior](../product/finance-health.md)
