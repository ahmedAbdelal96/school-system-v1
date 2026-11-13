# Finance & Accounting Foundation

Phase F1 establishes one school-scoped posting boundary around the existing ledger.

## Confirmed implementation

- `SchoolSettings.financeMode` is the explicit operating mode: `BillingOnly` or `FullAccounting`.
- `LedgerAccount`, `LedgerJournal`, and `LedgerPosting` remain the canonical chart and journal tables.
- `FinancialPeriods` prevent posting outside an open school period in `FullAccounting` mode.
- `FinanceAccountMappings` resolves operational flows to school-owned accounts.
- `LedgerService.createJournal` is the only shared posting boundary. It validates school currency, balance, account ownership, active status, idempotency, and period status before writing journal and postings atomically.
- Manual journals are available only in `FullAccounting`, require balanced lines, and require a retry key.

## Explicit boundary

Fee billing, wallet, and partner services may prepare domain changes, but ledger writes must call `LedgerService`. Business records and accounting records commit in the same transaction where the flow supports posting.

## Safe gaps

The current data does not prove opening balances or equity ownership. A full balance sheet and profit-and-loss presentation therefore remain deferred until opening-balance policy and historical currency reconciliation are approved.

Related: [ledger posting](finance-ledger-posting.md), [finance readiness](../decisions/finance-mode-and-ledger-readiness.md), [reconciliation plan](../audits/finance-reconciliation-and-backfill.md).
