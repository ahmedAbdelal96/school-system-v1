-- Fees Finance Slice 3 - Corrective Operations

ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "reversedAmount" numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "reversedAt" timestamp(6) NULL;

CREATE TABLE IF NOT EXISTS "fee_payment_reversals" (
  "_id" uuid PRIMARY KEY,
  "schoolId" uuid NOT NULL,
  "paymentId" uuid NOT NULL,
  "invoiceId" uuid NOT NULL,
  "studentId" uuid NOT NULL,
  "amount" numeric(10,2) NOT NULL,
  "reason" text NOT NULL,
  "reversedBy" uuid NULL,
  "auditMeta" jsonb NULL,
  "createdAt" timestamp(6) NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "fee_day_close_snapshots" (
  "_id" uuid PRIMARY KEY,
  "schoolId" uuid NOT NULL,
  "closeDate" date NOT NULL,
  "cashierUserId" uuid NULL,
  "closedBy" uuid NULL,
  "paymentsCount" integer NOT NULL DEFAULT 0,
  "paymentsTotal" numeric(10,2) NOT NULL DEFAULT 0,
  "reversalsCount" integer NOT NULL DEFAULT 0,
  "reversalsTotal" numeric(10,2) NOT NULL DEFAULT 0,
  "adjustmentsCount" integer NOT NULL DEFAULT 0,
  "netMovement" numeric(10,2) NOT NULL DEFAULT 0,
  "meta" jsonb NULL,
  "createdAt" timestamp(6) NOT NULL DEFAULT now(),
  "updatedAt" timestamp(6) NOT NULL DEFAULT now(),
  UNIQUE ("schoolId", "closeDate")
);

CREATE INDEX IF NOT EXISTS "idx_fee_payment_reversals_date" ON "fee_payment_reversals" ("schoolId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "idx_fee_payment_reversals_payment" ON "fee_payment_reversals" ("paymentId");
CREATE INDEX IF NOT EXISTS "idx_fee_payment_reversals_invoice" ON "fee_payment_reversals" ("invoiceId");
CREATE INDEX IF NOT EXISTS "idx_fee_day_close_date" ON "fee_day_close_snapshots" ("schoolId", "closeDate" DESC);

DO $$ BEGIN
  ALTER TABLE "fee_payment_reversals"
  ADD CONSTRAINT "fee_payment_reversals_paymentId_fkey"
  FOREIGN KEY ("paymentId") REFERENCES "fee_payments"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
