# Student billing lifecycle

1. Create/select an active school/grade/class fee structure.
2. Generate invoices for selected students, optionally with academic year/term.
3. Create installments according to the structure count.
4. Post a server-dated, idempotent payment and allocate it to installments.
5. Recalculate overdue status by reference date.
6. Create a credit/debit adjustment; waiver is currently a named credit operation.
7. Reverse all or part of a payment, preserving its original record.

Invoice enum values are `Open`, `Partial`, `Paid`, and `Overdue`. Void/closed/locked are separate flags. Normal flow is `Open -> Partial -> Paid`; overdue can return after recomputation. Cancel sets void/closed/locked and is rejected after positive payment. Reopen clears lifecycle flags under control-role authorization.

Installments have the same four statuses and own paid/balance values. Invoice state is recomputed from source rows.

Current assumptions: generation can select school students without requiring academic enrollment; year/term are nullable; generation has no request idempotency; original gross amount is not stored separately after adjustment.
# Currency rule

Fee structures and billing ledger entries use the school's resolved `SchoolSettings.currency`. Existing invoice and payment currency snapshots are historical data and are not rewritten automatically.

Invoice, payment, receipt, adjustment, reversal, and report responses expose currency context so Arabic and English clients can format amounts without guessing or hardcoding a code.

The currency may be changed during setup only before the first invoice, payment, wallet transaction, or ledger journal. After activation, the backend rejects a different currency.

## Phase F1 update

Invoice generation now accepts an optional stable `idempotencyKey` and derives a unique generation key per school, structure, student, and term. A retry returns existing work instead of creating a second invoice. New invoice rows store a currency snapshot and ledger posting is subject to the shared financial-period boundary.
