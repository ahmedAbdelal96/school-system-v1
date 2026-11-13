# Finance and accounting current state

Status: Phase 9A discovery. Observed behavior is separated from recommendations.

## Executive summary

The system has a working operational fee-billing slice and a separate general-ledger slice. The fee service owns structures, invoices, installments, payments, allocations, adjustments, reversals, day-close snapshots, and a derived student ledger. Ledger journals are attempted when required school accounts exist, but missing accounts are logged and the operational transaction still succeeds. This is billing-first, not a completed accounting system.

Wallet and online top-up are separate from invoice billing. Older `StudentFees`/`OnlinePayments` models remain in Prisma and are still referenced by some student statistics code, so they are a legacy parallel data path until explicitly retired.

## Implemented modules

| Area | Current implementation |
|---|---|
| Fee operations | `operations/fees-finance/fees-finance.controller.ts` and `FeesFinanceService`: structures, invoice generation, lifecycle actions, installments, payments, adjustments, reversals, day close, exceptions, timelines, student/audience views |
| Finance reports | `operations/finance-reports`: overview, trend, breakdown, overdue, aging, follow-up, lifecycle, impact, performance |
| General ledger | `operations/ledger`: accounts, journals/postings, reversal, student statement, trial balance, reconciliation, account seeding, backfill dry-run/apply |
| Student wallet | `operations/wallet`: balance, transactions, top-up, deduction, freeze/unfreeze, refund |
| Online wallet funding | `operations/wallet-funding`: payment intents, gateway transactions, Paymob webhook and reconciliation surfaces |
| Frontend | Admin fee workspace, payments, adjustments, day close, reports, Student 360 finance, parent/student audience finance, wallet funding; no chart-of-accounts UI found |

## Database map

| Model | Purpose | Current limits |
|---|---|---|
| `FeeStructures` | Reusable school/grade/class fee definition | No duplicate rule, no items/categories, no term field |
| `FeeInvoices` | Student charge header | Year/term nullable; globally unique invoice number; no invoice-items model; cancellation is flags, not a status |
| `FeeInstallments` | Scheduled portions | Unique per invoice/sequence; allocations are separate |
| `FeePayments` | Payment receipt | School-scoped idempotency and receipt uniqueness; effective payment state is inferred from reversal fields |
| `FeePaymentAllocations` | Payment-to-installment split | No unique payment/installment pair constraint |
| `FeeAdjustments` | Credit/debit changes | Waiver is a credit with audit metadata; no dedicated waiver/approval model |
| `FeePaymentReversals` | Reversal history | Original payment retained; no explicit reversal idempotency/approval state |
| `FeeDayCloseSnapshots` | Daily close control | Not a financial-period/year-end model |
| `LedgerAccount`, `LedgerJournal`, `LedgerPosting` | General ledger | Posting primitives exist; inspected schools have no accounts/journals/postings |
| `StudentWallets`, `WalletTransactions` | Stored value | No wallet currency; Prisma expects a reversal relation column absent from the development DB |
| `StudentFees`, `OnlinePayments` | Older fee/payment path | Weak status/currency/idempotency design and parallel to the newer service |

## Current balance calculation

`FeesFinanceService` derives invoice state from installments when present, otherwise the invoice header: `base + debit adjustments - credit adjustments - active payments`. Active payment amount is `amount - reversedAmount`. It writes total, paid, balance, status, and closed state back to the invoice. The student ledger is derived from invoices, payments, and adjustments; it is not read from GL postings.

## Authorization and tenancy

The fee controller is school-scoped and allows `Superadmin`, `ITSupport`, `Admin`, `Accountant`, and `Manager`. Control operations use a smaller control-role set. Observed finance queries include school scope. Fine-grained accounting permissions and approval workflows were not found.

## Confirmed gaps

- Phase 9B now adds an explicit `SchoolSettings.financeMode`; existing schools remain `BillingOnly` until ledger readiness is verified.
- No financial-period model; only same-date day-close blocks posting.
- Currency is inconsistent: inspected schools have `schools.currency=EGP` and `SchoolSettings.currency=SAR`; structures are EGP, service default is SAR, ledgers/wallets use EGP, and most invoice/payment rows do not carry currency.
- Ledger writes are best-effort; missing accounts do not block fee operations.
- Invoice generation has no request idempotency/duplicate-generation guard and does not require academic enrollment.
- Payment allocation/invoice recomputation need concurrency review.
- Finance reports filter grade/class using current student summary fields, not historical placement snapshots.
- Manual wallet top-up/deduction/refund now post and link the ledger journal inside the wallet balance transaction. Gateway funding and cafeteria integration remain separate review boundaries.

Related: [business model](../product/finance-accounting-business-model.md), [ledger posting](../architecture/finance-ledger-posting.md), [readiness decision](../decisions/finance-mode-and-ledger-readiness.md), [data integrity](finance-data-integrity.md), [test infrastructure](finance-test-infrastructure.md).

## Phase F1 verified delta

The current implementation now includes additive financial periods, account mappings, historical currency snapshots, invoice-generation idempotency, a shared manual-journal boundary, and a Finance foundation workspace. Historical data remains unchanged and unresolved mismatches are surfaced by readiness.
