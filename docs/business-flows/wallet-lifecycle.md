# Wallet lifecycle and accounting consistency

The student wallet represents stored value owed to the wallet holder. Its balance and transaction history are financial records. Freeze/unfreeze is operational and does not create a journal.

## Transaction boundary

Manual top-up, deduction, and refund execute the wallet balance update, `WalletTransactions` insert, ledger journal/postings, and `ledgerJournalId` link inside one Prisma transaction. Any journal creation or link failure aborts the transaction, so no wallet mutation should remain committed without its required accounting result.

## Operating modes

- `BillingOnly`: operations may proceed when optional ledger accounts are not configured; the service emits a warning and does not claim a journal exists.
- `FullAccounting`: missing required accounts or any posting failure rejects the operation and rolls back the wallet mutation.

## Mappings

- Top-up: debit `1100` cash, `1200` bank, or `1300` gateway; credit `2100` Wallet Liability.
- Deduction: debit `2100` Wallet Liability; credit `5200` Wallet Clearing.
- Refund: reverse the original journal when linked, otherwise create the inverse mapping for the original transaction type.

Idempotency is scoped by wallet and idempotency key. Deduction uses a conditional balance update, preventing concurrent requests from overspending the available balance. Real PostgreSQL concurrency coverage remains recommended in addition to service tests.
# Currency rule

Wallet balances, wallet transactions, and funding intents use the school's resolved `SchoolSettings.currency`. The client does not select the currency; the backend resolves and validates it inside the transaction boundary.

Wallet summaries expose the resolved currency for display; transaction rows retain their stored historical currency snapshot.

The school currency becomes immutable once any wallet transaction exists. Wallet concurrency and idempotency behavior are unchanged.
