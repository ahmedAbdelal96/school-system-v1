-- Additive reconciliation for the empty development walletTransactions table.
-- No existing rows are rewritten or removed.

ALTER TABLE "walletTransactions"
  ADD COLUMN IF NOT EXISTS "idempotencyKey" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "referenceType" VARCHAR(60),
  ADD COLUMN IF NOT EXISTS "referenceId" UUID,
  ADD COLUMN IF NOT EXISTS "reversalOfTransactionId" UUID,
  ADD COLUMN IF NOT EXISTS "ledgerJournalId" UUID,
  ADD COLUMN IF NOT EXISTS "note" TEXT,
  ADD COLUMN IF NOT EXISTS "balanceBefore" DECIMAL(10, 2),
  ADD COLUMN IF NOT EXISTS "balanceAfter" DECIMAL(10, 2),
  ADD COLUMN IF NOT EXISTS "createdBy" UUID;

ALTER TABLE "walletTransactions"
  ALTER COLUMN "currency" SET DEFAULT 'EGP';

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_wallet_transactions_wallet_idempotency"
  ON "walletTransactions" ("walletId", "idempotencyKey");

CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_reversal"
  ON "walletTransactions" ("schoolId", "reversalOfTransactionId");

CREATE INDEX IF NOT EXISTS "idx_wallet_transactions_ledger_journal"
  ON "walletTransactions" ("schoolId", "ledgerJournalId");
