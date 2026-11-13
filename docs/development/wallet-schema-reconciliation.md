# Wallet schema reconciliation

Status: Phase 9B.2.1 completed with an additive development migration.

## Environment

- `NODE_ENV=development`
- Host: `localhost`
- Port: `5432`
- Database: `smart_school_system`
- Schema: `public`

## Discovery

The actual `walletTransactions` table contained only the legacy columns:

```text
_id, schoolId, walletId, amount, transactionType, paymentMethod,
currency, createdAt, updatedAt
```

The current Prisma contract additionally requires:

```text
idempotencyKey, referenceType, referenceId,
reversalOfTransactionId, ledgerJournalId, note,
balanceBefore, balanceAfter, createdBy
```

The table contained **0 rows**, so no historical wallet data required classification or backfill. Existing foreign keys to `schools` and `studentWallets` were preserved.

The database default for `currency` was `SAR`, while the current Prisma wallet contract defaults to `EGP`. Because the table was empty, the migration safely changed only the default for future rows to `EGP`; no historical value was rewritten.

## Migration

Migration: `20260824110000_reconcile_wallet_transactions_schema`

The migration only:

- adds the nine missing nullable columns;
- changes the future currency default to `EGP`;
- adds the Prisma-declared idempotency, reversal, and ledger indexes.

It does not drop, rename, recreate, delete, or backfill any records.

## Validation evidence

Before migration:

- wallet transaction count: `0`;
- required application columns missing;
- only legacy wallet indexes present.

After migration:

- Prisma migration status: database schema up to date (`33` migrations).
- Prisma generation: passed with Prisma Client `v6.19.1`.
- `information_schema` confirmed all current WalletTransaction columns and the `EGP` currency default.
- `pg_indexes` confirmed the idempotency, reversal, ledger, wallet-date, and type indexes.
- Wallet smoke test passed: one isolated top-up created a transaction, linked journal, and two postings.
- Cleanup verification: `walletTransactions=0`, smoke schools `0`, smoke journals `0`.

The real PostgreSQL concurrency proof remains a separate next step after this reconciliation.
