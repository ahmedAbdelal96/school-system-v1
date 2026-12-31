-- Finance phase 2: reversals, accrual liabilities (supplier/payroll/VAT),
-- partial purchase payments/returns, idempotency fingerprints, immutable
-- tax-invoice snapshot, payroll excess-deduction visibility.

ALTER TYPE "WalletTopUpIntentStatus" ADD VALUE IF NOT EXISTS 'Refunded';
ALTER TYPE "FinanceExpenseStatus" ADD VALUE IF NOT EXISTS 'REVERSED';
ALTER TYPE "FinancePurchaseStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_PAID';
ALTER TYPE "FinancePurchaseStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';
ALTER TYPE "FinancePurchaseStatus" ADD VALUE IF NOT EXISTS 'RETURNED';
ALTER TYPE "PayrollRunStatus" ADD VALUE IF NOT EXISTS 'REVERSED';

ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "taxSnapshot" JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_ledger_journals_school_idempotency"
  ON "ledger_journals" ("schoolId", "sourceIdempotencyKey");

ALTER TABLE "finance_expenses"
  ADD COLUMN IF NOT EXISTS "idempotencyKey" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "requestHash" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "reversedAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "reversedBy" UUID,
  ADD COLUMN IF NOT EXISTS "reversalReason" TEXT,
  ADD COLUMN IF NOT EXISTS "reversalJournalId" UUID;
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_finance_expenses_school_idempotency"
  ON "finance_expenses" ("schoolId", "idempotencyKey");

ALTER TABLE "payroll_runs"
  ADD COLUMN IF NOT EXISTS "accrualJournalId" UUID,
  ADD COLUMN IF NOT EXISTS "grossTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "deductionsTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "excessDeductionTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "reversedAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "reversedBy" UUID,
  ADD COLUMN IF NOT EXISTS "reversalReason" TEXT,
  ADD COLUMN IF NOT EXISTS "reversalJournalId" UUID;

ALTER TABLE "payroll_run_items"
  ADD COLUMN IF NOT EXISTS "grossPay" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "totalDeductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "excessDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "manuallyEdited" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "finance_purchases"
  ADD COLUMN IF NOT EXISTS "accrualJournalId" UUID,
  ADD COLUMN IF NOT EXISTS "paidAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "returnedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "idempotencyKey" VARCHAR(120),
  ADD COLUMN IF NOT EXISTS "requestHash" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "cancelledAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "cancelledBy" UUID,
  ADD COLUMN IF NOT EXISTS "cancelReason" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_finance_purchases_school_idempotency"
  ON "finance_purchases" ("schoolId", "idempotencyKey");
-- Legacy paid purchases were paid in full on paidDate.
UPDATE "finance_purchases" SET "paidAmount" = "amount"
  WHERE "status" = 'PAID' AND "paidAmount" = 0;

ALTER TABLE "finance_purchase_items"
  ALTER COLUMN "unitPrice" TYPE DECIMAL(12,4);

CREATE TABLE IF NOT EXISTS "finance_purchase_payments" (
  "_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "purchaseId" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "paymentMethod" VARCHAR(30) NOT NULL,
  "paidDate" DATE NOT NULL,
  "journalId" UUID,
  "idempotencyKey" VARCHAR(120),
  "requestHash" VARCHAR(64),
  "createdBy" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_purchase_payments_pkey" PRIMARY KEY ("_id"),
  CONSTRAINT "finance_purchase_payments_purchaseId_fkey"
    FOREIGN KEY ("purchaseId") REFERENCES "finance_purchases"("_id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_finance_purchase_payments_idempotency"
  ON "finance_purchase_payments" ("schoolId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "idx_finance_purchase_payments_purchase"
  ON "finance_purchase_payments" ("schoolId", "purchaseId");
CREATE INDEX IF NOT EXISTS "idx_finance_purchase_payments_date"
  ON "finance_purchase_payments" ("schoolId", "paidDate");
-- Backfill one payment row for each legacy fully-paid purchase so
-- cash-basis reports read payments uniformly.
INSERT INTO "finance_purchase_payments"
  ("schoolId", "purchaseId", "amount", "currency", "paymentMethod", "paidDate", "journalId", "idempotencyKey", "createdBy")
SELECT "schoolId", "_id", "amount", "currency",
       COALESCE("paymentMethod", 'Cash'), COALESCE("paidDate", "date"),
       "journalId", 'legacy-paid:' || "_id"::text, "createdBy"
FROM "finance_purchases" WHERE "status" = 'PAID'
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS "finance_purchase_returns" (
  "_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "purchaseId" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "payablePart" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "cashPart" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "currency" VARCHAR(3) NOT NULL,
  "paymentMethod" VARCHAR(30),
  "returnDate" DATE NOT NULL,
  "reason" TEXT NOT NULL,
  "journalId" UUID,
  "idempotencyKey" VARCHAR(120),
  "requestHash" VARCHAR(64),
  "createdBy" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_purchase_returns_pkey" PRIMARY KEY ("_id"),
  CONSTRAINT "finance_purchase_returns_purchaseId_fkey"
    FOREIGN KEY ("purchaseId") REFERENCES "finance_purchases"("_id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_finance_purchase_returns_idempotency"
  ON "finance_purchase_returns" ("schoolId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "idx_finance_purchase_returns_purchase"
  ON "finance_purchase_returns" ("schoolId", "purchaseId");
CREATE INDEX IF NOT EXISTS "idx_finance_purchase_returns_date"
  ON "finance_purchase_returns" ("schoolId", "returnDate");

-- Cafeteria cash-basis attribution: paid/refunded instants, backfilled
-- from the legacy timestamps so a refund lands in its own month.
UPDATE "cafeteriaOrders" SET "paidAt" = "createdAt"
  WHERE "status" = 'Completed' AND "paidAt" IS NULL;
UPDATE "cafeteriaOrders" SET "refundedAt" = "updatedAt"
  WHERE "status" = 'Refunded' AND "refundedAt" IS NULL;

ALTER TABLE "cafeteriaOrders" ADD COLUMN IF NOT EXISTS "stockReservedAt" TIMESTAMP(6);

ALTER TABLE "fee_day_close_snapshots" ADD COLUMN IF NOT EXISTS "currency" VARCHAR(3);
UPDATE "fee_day_close_snapshots" s SET "currency" = ss."currency"
FROM "school_settings" ss WHERE ss."schoolId" = s."schoolId" AND s."currency" IS NULL;
