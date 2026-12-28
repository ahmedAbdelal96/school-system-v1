# One authoritative fact, many trustworthy views

Use when adding or changing an amount, balance, count, rate, status, KPI or report shown in more than one place. Do not assume similarly named numbers have identical meanings: identify and label intentional differences.

## Contract and ownership

Before implementation, fill the metric contract proportionally: business meaning, owner and canonical writer, source records, calculation, units/currency/precision, included and excluded states, school/actor scope, academic year/timezone/as-of, update trigger, correction/reversal, freshness, and API consumers. Define numerator and denominator for ratios and whether a zero, unavailable, pending or partial result is allowed. A snapshot and live balance must state their different timestamps and meanings.

Search actual controllers, services, schema, query hooks and all affected portals/reports for existing definitions and consumers. Reuse or deliberately reconcile an authoritative backend read model. Avoid duplicated frontend arithmetic, locally invented aggregates or implicit client filtering. Keep authorization and tenant scoping in the trusted server boundary; do not expose protected details merely to make totals agree.

## Verify consistency

- With representative tenant, year, role, currency and time, prove the same defined fact agrees across the authoritative API, its projection/report and relevant screens. Include permitted masking and explicit labels for intentionally different scopes.
- Exercise mutations, reversals, retries, cache invalidation, async updates, stale or missing data, timezone/year boundaries, and cross-school isolation. Check real Postgres concurrency where needed. State whether a projection is eventually consistent and how users see its as-of time.
- Never map an API failure or missing configuration to a credible-looking `0` or fabricated success. Reconcile existing conflicting definitions before promising a unified metric; document unresolved contract gaps and prevent unsafe claims.
- Challenge inferred facts, not only arithmetic: a historical close snapshot does not prove today's reconciliation, and counts of guardians and discounted students cannot be subtracted to establish household eligibility. Test missing data separately from a genuine zero, and inspect every consumer's labels, alerts, role masking and cache freshness.
