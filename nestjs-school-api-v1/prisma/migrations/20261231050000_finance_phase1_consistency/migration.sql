-- Finance phase 1 consistency: receipt snapshots, visible student credit,
-- generation idempotency registry, per-cashier day close, unapplied
-- gateway payments, and one allocation row per (payment, installment).

ALTER TYPE "FeePaymentIntentStatus" ADD VALUE IF NOT EXISTS 'UNAPPLIED';

DO $$ BEGIN
  CREATE TYPE "FeeStudentCreditStatus" AS ENUM ('OPEN', 'PARTIALLY_APPLIED', 'APPLIED', 'REFUNDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "fee_payments"
  ADD COLUMN IF NOT EXISTS "invoiceTotalAfterAmount" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "invoicePaidAfterAmount" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "invoiceBalanceAfterAmount" DECIMAL(10,2);

-- Merge any legacy duplicate allocation rows for the same installment
-- before enforcing uniqueness, keeping the summed amount on the survivor.
UPDATE "fee_payment_allocations" a
SET "amount" = totals.total
FROM (
  SELECT "paymentId", "installmentId", SUM("amount") AS total, MIN("_id"::text)::uuid AS survivor
  FROM "fee_payment_allocations"
  GROUP BY "paymentId", "installmentId"
  HAVING COUNT(*) > 1
) totals
WHERE a."_id" = totals.survivor;
DELETE FROM "fee_payment_allocations" a
USING "fee_payment_allocations" b
WHERE a."paymentId" = b."paymentId"
  AND a."installmentId" = b."installmentId"
  AND a."_id"::text > b."_id"::text;

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_fee_payment_alloc_payment_installment"
  ON "fee_payment_allocations" ("paymentId", "installmentId");

ALTER TABLE "fee_day_close_snapshots"
  ADD COLUMN IF NOT EXISTS "cashierKey" VARCHAR(64) NOT NULL DEFAULT '';
UPDATE "fee_day_close_snapshots"
  SET "cashierKey" = COALESCE("cashierUserId"::text, '')
  WHERE "cashierKey" = '';
ALTER TABLE "fee_day_close_snapshots" DROP CONSTRAINT IF EXISTS "uniq_fee_day_close_school_date";
DROP INDEX IF EXISTS "uniq_fee_day_close_school_date";
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_fee_day_close_school_date_cashier"
  ON "fee_day_close_snapshots" ("schoolId", "closeDate", "cashierKey");

CREATE TABLE IF NOT EXISTS "fee_student_credits" (
  "_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "remainingAmount" DECIMAL(10,2) NOT NULL,
  "currency" VARCHAR(3),
  "status" "FeeStudentCreditStatus" NOT NULL DEFAULT 'OPEN',
  "sourceType" VARCHAR(60) NOT NULL,
  "sourceId" UUID,
  "sourceKey" VARCHAR(160) NOT NULL,
  "reason" TEXT NOT NULL,
  "auditMeta" JSONB,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_student_credits_pkey" PRIMARY KEY ("_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_fee_student_credits_source"
  ON "fee_student_credits" ("schoolId", "sourceKey");
CREATE INDEX IF NOT EXISTS "idx_fee_student_credits_student"
  ON "fee_student_credits" ("schoolId", "studentId", "status");

CREATE TABLE IF NOT EXISTS "fee_invoice_generation_requests" (
  "_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "idempotencyKey" VARCHAR(120) NOT NULL,
  "requestHash" VARCHAR(64) NOT NULL,
  "result" JSONB,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fee_invoice_generation_requests_pkey" PRIMARY KEY ("_id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_fee_invoice_generation_requests_key"
  ON "fee_invoice_generation_requests" ("schoolId", "idempotencyKey");

-- Backfill the immutable original gross amount for invoices that predate
-- the financial identity snapshot, so regeneration/statement math compares
-- against the pre-adjustment total instead of the adjusted projection.
UPDATE "fee_invoices" fi
SET "financialIdentitySnapshot" = jsonb_build_object(
  'schemaVersion', 1,
  'grossAmount', (
    fi."totalAmount"
    + COALESCE((SELECT SUM(a."amount") FROM "fee_adjustments" a
                WHERE a."invoiceId" = fi."_id" AND a."type" = 'Credit'), 0)
    - COALESCE((SELECT SUM(a."amount") FROM "fee_adjustments" a
                WHERE a."invoiceId" = fi."_id" AND a."type" = 'Debit'), 0)
  )::text,
  'backfilledBy', 'finance_phase1_consistency'
)
WHERE fi."financialIdentitySnapshot" IS NULL
   OR NOT (fi."financialIdentitySnapshot" ? 'grossAmount');
