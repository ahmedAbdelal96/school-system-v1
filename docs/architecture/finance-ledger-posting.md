# Finance ledger and posting model

`LedgerAccount` is school-scoped and unique by `(schoolId, code)`. `LedgerJournal` is school-scoped, balanced, and traceable by source type/id/event and source idempotency. `LedgerPosting` stores debit/credit lines and optional student, invoice, payment, adjustment, reversal, wallet, term, and class dimensions.

Default account blueprint codes include `1100` Cash on Hand, `1200` Cash in Bank, `1300` Payment Gateway Clearing, `1400` Student Receivables, `2100` Wallet Liability, `3100` Tuition Revenue, `3200` Cafeteria Revenue, `4100` Discounts/Waivers, `4200` Refunds/Reversals, `4300` Gateway Fees, `5100` POS Clearing, and `5200` Wallet Clearing.

## Observed mappings

| Event | Debit | Credit |
|---|---|---|
| Fee invoice created | 1400 | 3100 |
| Cash payment | 1100 | 1400 |
| Bank transfer | 1200 | 1400 |
| Card/online payment | 1300 | 1400 |
| Credit/waiver adjustment | 4100 | 1400 |
| Debit adjustment | 1400 | 3100 |
| Payment reversal | Inverse of original journal when available; otherwise 1400 | Payment account |

Invoice cancel/reopen calls journal reversal against the original/reversal chain. The invoice still uses flags rather than a `Cancelled` enum status. Wallet top-up debits the payment account and credits `2100 Wallet Liability`; deduction debits `2100` and credits `5200`. Manual wallet operations attach `ledgerJournalId` before commit, and posting/link failures roll back the wallet mutation.

If required accounts are absent, fee and wallet services log a warning and continue only in `BillingOnly`; `FullAccounting` rejects the mutation. Ledger backfill has separate dry-run/apply operations. In the inspected development schools, account, journal, and posting counts are all zero, so no GL posting was available to validate.

No frontend chart-of-accounts/setup surface, period model, tax/exchange-rate model, or explicit unposted fee state was found.

## Partner settlement payment mapping (Phase M5)

Partner settlement payment uses the existing Ledger journal/posting model and
does not introduce a second accounting path. The supported direction is
`SCHOOL_TO_PARTNER` only:

| Event | Debit | Credit |
|---|---|---|
| Approved partner settlement paid | School-configured partner payable liability account | School-configured cash/bank/clearing payment account |

The two account codes are stored on the school settings record and must resolve
to active accounts owned by the same school. The payable account must be a
liability with credit normal balance. The payment account must be an asset or
clearing account with debit normal balance. Missing, inactive, cross-school, or
wrong-type mappings fail closed before the settlement is marked paid.

The journal amount and currency come from the settlement and the server-side
school currency check; no client amount, exchange rate, or currency is trusted.
The journal date and paid timestamp are server-generated. The journal is
traceable through `sourceType=PartnerSettlement`, the settlement id, event
`PAID`, and a deterministic source idempotency key. A future reversal must be a
separate controlled journal event; M5 does not silently mutate a paid journal.
# Currency ownership

Ledger journal and posting currency is resolved from `SchoolSettings.currency` for the journal's school. Callers may provide a compatibility currency only when it matches the resolved value; the server remains the source of truth.
