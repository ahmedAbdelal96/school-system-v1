# Accounting reporting

Trial Balance, Profit & Loss, and Balance Sheet read posted `LedgerJournal` and
`LedgerPosting` data through `LedgerService`. They never reconstruct accounting
totals from invoices or payments.

- Trial Balance exposes debit, credit, balance, and the global difference.
- P&L normalizes revenue as credit minus debit and expenses as debit minus credit.
- Balance Sheet reports assets, liabilities, explicit equity, current-period
  result, total equity, and `Assets - Liabilities - Equity`.

Reports are school-scoped, currency-scoped, and can be filtered by date or open
financial period. A non-zero difference is an integrity failure; the API exposes
the difference instead of hiding it.
