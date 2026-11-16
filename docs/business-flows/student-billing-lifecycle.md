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

Billing integrity rules: invoice generation requires an active fee structure assigned to a non-deleted school academic year and an operational `StudentAcademicYears` enrollment for every selected student in that year. The selected-year enrollment, not mutable `Students.gradeLevelId/classId`, determines class/grade scope and payment-plan precedence. Generation keys are deterministic per school, structure, year, student, and term so retries cannot create duplicate obligations. Sibling preview requires the same fee structure and selected-year cohort; no synthetic gross amount is used.

Financial eligibility policy: billing and sibling preview share the same selected-year population predicate: the student is school-owned, not deleted, not `Graduated` or `Transferred`, and has a selected-year enrollment with status `Active`, `Inactive`, or `Suspended`. This preserves the existing finance behavior for historical/planned obligations without inventing a new status policy. The sibling ranking policy remains intentionally narrower: only non-deleted `Students.status = Active` siblings with an operational selected-year enrollment count toward sibling rank, as defined by the approved sibling-discount ADR. A future product decision may narrow billable status further; until then preview and generation must agree.

Concurrent generation is reconciled against the complete expected generation-key set. A unique conflict rolls back the whole attempt, resets its counters, retries within a bounded limit, and returns success only when every requested obligation is persisted. Existing rows are validated for school, student, academic year, term, structure, and gross amount; incompatible historical financial data returns `409 Conflict` and is never overwritten. A bounded conflict that cannot be completed returns an explicit conflict rather than a partial-success response.

Financial retry identity is immutable and stored in `FeeInvoices.financialIdentitySnapshot` (migration `20261116170000_add_fee_invoice_financial_identity_snapshot`). It records the effective sibling-discount intent and result, school currency, gross/net amounts, selected payment policy/option and schedule, explicit request dates, and persisted installment rows. A retry must match the original intent and effective payment schedule; changing sibling-discount intent, payment option, schedule, currency, explicit dates, or gross amount returns `409 Conflict`. A changed sibling policy does not rewrite a historical invoice when the retry preserves the original intent. Existing payments, allocations, and non-sibling credit/debit adjustments are deliberately excluded from identity comparison so an equivalent retry remains safe after legitimate financial activity. Legacy invoices without identity evidence fail closed with `409 Conflict` rather than being guessed compatible.
# Currency rule

Fee structures and billing ledger entries use the school's resolved `SchoolSettings.currency`. Existing invoice and payment currency snapshots are historical data and are not rewritten automatically.

Invoice, payment, receipt, adjustment, reversal, and report responses expose currency context so Arabic and English clients can format amounts without guessing or hardcoding a code.

The currency may be changed during setup only before the first invoice, payment, wallet transaction, or ledger journal. After activation, the backend rejects a different currency.

## Phase F1 update

Invoice generation now accepts an optional stable `idempotencyKey` and derives a unique generation key per school, structure, student, and term. A retry returns existing work instead of creating a second invoice. New invoice rows store a currency snapshot and ledger posting is subject to the shared financial-period boundary.
