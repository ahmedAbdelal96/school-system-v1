# F1.1 reconciliation

The existing Ledger reconciliation summary reports missing and duplicate source
journals for supported fee events. The current development database has 1,406
invoices, 1,911 payments, 3,424 allocations, 107 adjustments, and 53 reversals;
it has no normal Ledger journals yet. Historical currency gaps remain visible and
are not repaired automatically.

Deterministic repair must remain a separate, audited operation. The F1.1 changes
do not reset, reseed, truncate, or fabricate history.
