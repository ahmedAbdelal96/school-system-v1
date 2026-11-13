# Finance data integrity audit

Scope: read-only local development inspection after verifying `NODE_ENV=development`, host `localhost`, database `smart_school_system`. No repair, reset, reseed, or backfill was performed.

| School | Structures | Invoices | Installments | Payments | Allocations | Adjustments | Reversals | Balance mismatches | No installments | Payments without allocation | Allocation over active payment |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Al Mostaqbal National School - Giza | 6 | 595 | 1,785 | 833 | 1,500 | 49 | 23 | 68 | 0 | 0 | 23 |
| Mediterranean International School - Alexandria | 6 | 520 | 1,560 | 692 | 1,231 | 37 | 22 | 59 | 0 | 0 | 22 |
| Nile Buds Nursery - Cairo | 3 | 301 | 876 | 388 | 693 | 24 | 10 | 30 | 9 | 2 | 8 |

The balance check mirrors the service formula. Allocation overage compares allocation totals with payment amount minus reversed amount; it needs row-level classification before repair.

Cross-school invoice/student/term, payment/invoice, adjustment/invoice, reversal/payment, allocation/payment/installment, and installment/invoice checks returned zero mismatches. Duplicate school-scoped payment idempotency keys, negative balances, and paid-over-total cases were zero. All three schools had zero ledger accounts, journals, postings, and day-close snapshots. Nile Buds had two wallets and two soft-deleted smoke students; no active invoice referenced those deleted students.

Confirmed drift: Prisma expects `WalletTransactions.reversalOfTransactionId`, but the development database lacks that column. All schools report `schools.currency=EGP` while `SchoolSettings.currency=SAR`; structures are EGP, service default is SAR, and most financial rows do not persist currency. No repair was attempted.

The database is suitable for development exploration, not a clean accounting baseline. Any remediation must classify mismatches, settle currency policy, and reconcile schema drift first.

## Phase F1 update

The additive migrations add currency snapshots to fee records and expose null-snapshot counts. They do not repair the existing `Schools.currency`/`SchoolSettings.currency` mismatch or rewrite old financial rows. The safe reconciliation sequence is documented in [finance reconciliation and backfill](finance-reconciliation-and-backfill.md).
