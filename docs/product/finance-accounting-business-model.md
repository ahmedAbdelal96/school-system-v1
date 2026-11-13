# Finance and accounting business model

## Current product model

`FeeStructure -> FeeInvoice -> FeeInstallments -> FeePayment -> FeePaymentAllocation`.

`FeeAdjustments` change the invoice balance. `FeePaymentReversals` reduce effective payment and restore or reduce allocations. The student ledger is a read model assembled from these source records. This supports school receivables and collection operations, but is not yet a complete accounting book.

## Concepts

- A fee structure is a reusable amount/installment template scoped to a school and optionally grade/class.
- An invoice is a student-facing charge header. Academic year and term are nullable.
- An installment is a scheduled collectible portion. New generation creates rows according to the structure count; nine Nile Buds invoices in development still have none.
- A payment is a receipt, normally allocated to installments. Payment timestamps are server-generated in the current admin flow.
- Credit reduces amount due; debit increases it. “Waive invoice” is currently a credit adjustment with `auditMeta.action=INVOICE_WAIVE`.
- A reversal preserves the original payment and records a separate row.
- Wallet is stored value and liability-like balance, not automatically an invoice payment.

## Formula

For invoices with installments, base is installment total; otherwise it is header total. Effective total is `base + debit adjustments - credit adjustments`. Paid is payment amount less reversed amount. Balance is effective total minus active paid.

This is implemented behavior, not a final accounting policy: invoice `totalAmount` is rewritten after adjustments and original gross charge is not preserved separately.

## Decisions still required

1. Choose billing-only, full accounting, or an explicit school mode; see [readiness decision](../decisions/finance-mode-and-ledger-readiness.md).
2. Define one authoritative school currency and historical-currency policy.
3. Decide whether generation requires valid academic enrollment and how duplicates are identified.
4. Define approval/audit requirements for waivers, adjustments, cancellations, reopenings, and reversals.
5. Define date locks versus a real financial-period lifecycle.

## Phase 9B implementation boundary

`SchoolSettings.financeMode` is now the explicit operating-mode field. It defaults to `BillingOnly`. The setup service rejects invalid values and refuses to activate `FullAccounting` until the core active ledger accounts are provisioned. This prevents an incomplete setup from being presented as accounting-ready.

Invoice items, tax, budgets, suppliers/payables, bank reconciliation, period close/year-end, and complete statutory statements were not found as first-class features.
