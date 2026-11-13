# Finance F1.1 pre-closure audit

Date: 2026-09-22

## Verified baseline

The development database is PostgreSQL on `localhost:5432/smart_school_system`.
It contains three schools. All three currently use `BillingOnly`; `Schools.currency`
is `EGP` while `SchoolSettings.currency` is `SAR`. No reset, reseed, truncate, or
normal-finance deletion was performed.

The schema has 43 deployed migrations and is up to date. The existing foundation
already provides financial periods, school-scoped ledger accounts and mappings,
central journal creation, invoice idempotency, currency snapshot columns, manual
journals, partner-to-school settlement posting, settlement reversal, trial-balance
data, reconciliation summaries, and a first accounting settings page.

## Reproduced blockers

1. **Chart of Accounts UI is incomplete.** The API has list/details/create/update/
   activate operations, but the frontend only lists accounts, seeds defaults, and
   configures mappings. It has no complete create/edit/detail/usage workflow.
2. **Opening balances and equity semantics are absent.** There is no dedicated
   traceable opening-balance command, Opening Balance Equity mapping, retained
   earnings policy, or year-end result command.
3. **Ledger statements are incomplete.** Trial Balance exists, but there are no
   Ledger-backed P&L or Balance Sheet endpoints with an explicit current-period
   result policy. The reports module is billing-oriented and must not be reused as
   an accounting statement.
4. **Historical currency gaps are real.** Current null snapshot counts are:

   | School | Invoices | Payments | Allocations | Adjustments | Reversals |
   |---|---:|---:|---:|---:|---:|
   | Nile Buds | 291 | 386 | 693 | 21 | 8 |
   | Al Mostaqbal | 595 | 833 | 1500 | 49 | 23 |
   | Mediterranean | 520 | 692 | 1231 | 37 | 22 |

   These records cannot be backfilled safely while school and settings currencies
   disagree. They are reported, not guessed.
5. **Full lint remains historical debt.** The last complete run reported 691
   errors and 203 warnings. New F1 files have focused lint coverage, but a full
   project cleanup has not been claimed.

## Safety decision

FullAccounting remains opt-in and fail-closed. P&L and Balance Sheet must stay
disabled until opening-balance/equity semantics and Ledger-backed statement tests
are implemented. Any historical currency repair must be deterministic or require
an explicit audited administrator resolution; no automatic guessing is allowed.

## Next implementation slice

The safe order is: add explicit opening-balance and equity mapping contracts;
implement immutable, balanced Ledger commands; add statement endpoints and
mathematical checks; expose the missing COA UI; then add deterministic currency
resolution and authenticated smoke coverage.
