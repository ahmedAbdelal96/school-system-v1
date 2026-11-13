-- Fees Finance Slice 2

ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "isLocked" boolean NOT NULL DEFAULT false;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "lockedAt" timestamp(6) NULL;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "lockedBy" uuid NULL;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "isVoided" boolean NOT NULL DEFAULT false;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "voidedAt" timestamp(6) NULL;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "voidedBy" uuid NULL;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "voidReason" text NULL;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "reopenedAt" timestamp(6) NULL;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "reopenedBy" uuid NULL;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "reopenedReason" text NULL;

ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "receiptNumber" varchar(120) NULL;
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "auditMeta" jsonb NULL;

UPDATE "fee_payments"
SET "receiptNumber" = CONCAT('RCPT-BACKFILL-', EXTRACT(EPOCH FROM COALESCE("paymentDate", NOW()))::bigint, '-', SUBSTRING("_id"::text, 1, 8))
WHERE "receiptNumber" IS NULL;

ALTER TABLE "fee_payments" ALTER COLUMN "receiptNumber" SET NOT NULL;

ALTER TABLE "fee_adjustments" ADD COLUMN IF NOT EXISTS "auditMeta" jsonb NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_fee_payments_receipt" ON "fee_payments" ("schoolId", "receiptNumber");
CREATE INDEX IF NOT EXISTS "idx_fee_payments_receipt_lookup" ON "fee_payments" ("schoolId", "receiptNumber");
CREATE INDEX IF NOT EXISTS "idx_fee_invoices_lifecycle" ON "fee_invoices" ("schoolId", "isVoided", "isLocked");
