# Payment, waiver, adjustment, and reversal flow

Finance access is granted to `Superadmin`, `ITSupport`, `Admin`, `Accountant`, and `Manager`. Control actions use a narrower role set for cancellation, waiver, adjustment, reversal, and day close. No approval workflow was found.

Payment posting scopes invoice/student to the school, rejects non-writable invoices, checks balance, creates a server-dated receipt, honors school-scoped idempotency, and allocates explicitly or automatically. Allocation and recomputation are transactional, but concurrency hardening remains a follow-up risk.

Waive creates a `FeeAdjustments` credit with `auditMeta.action=INVOICE_WAIVE`. Generic adjustment requires type, amount, reason, and effective date. Both attempt GL posting; missing accounts do not fail billing.

Reversal creates `FeePaymentReversals`, increments `reversedAmount`, and restores/reduces allocations. With an original payment journal, it creates an inverse journal; otherwise it attempts a fallback mapping. Original payment rows remain. A separate fee refund/credit-note policy was not found.

Derived student ledger treats payments as credits, credit adjustments as credits, and debit adjustments as debits. Report summaries aggregate invoice/payment/reversal sources and do not fully represent adjustments in every metric.

## Phase F1 update

New finance mutations persist a currency snapshot and use configured account mappings when available. In `FullAccounting`, missing mappings or a closed/missing financial period fail the transaction; `BillingOnly` preserves the existing billing-compatible fallback while readiness reports the configuration gap.
