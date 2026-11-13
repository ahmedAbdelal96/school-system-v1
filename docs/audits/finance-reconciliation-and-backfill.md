# Finance Reconciliation & Backfill Audit

## Current controls

`LedgerService.getReconciliationSummary` compares fee source records with source/event journals and reports missing or duplicate journal evidence. Finance readiness additionally counts null historical currency snapshots across invoices, payments, allocations, adjustments, and reversals.

## Safe migration plan

1. Export a dry-run list grouped by school, source type, date, and current `Schools.currency`/`SchoolSettings.currency` values.
2. Resolve mismatched school settings with the finance owner; do not choose a currency from the browser.
3. Backfill only rows with an approved, immutable mapping and record the operator, source, and batch reference.
4. Run reconciliation again and review journal balance and duplicate counts.
5. Enable `FullAccounting` only after the report is clean.

No automatic backfill is run in Phase F1. The additive currency columns preserve existing rows and allow the gap to remain visible.
