-- Fees Finance Slice 1

DO $$ BEGIN
  CREATE TYPE "FeeStructureScope" AS ENUM ('School', 'Grade', 'Class');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "FeeInvoiceStatus" AS ENUM ('Open', 'Partial', 'Paid', 'Overdue');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "FeeInstallmentStatus" AS ENUM ('Open', 'Partial', 'Paid', 'Overdue');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE "FeeAdjustmentType" AS ENUM ('Credit', 'Debit');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS "fee_structures" (
  "_id" uuid PRIMARY KEY,
  "schoolId" uuid NOT NULL,
  "academicYearId" uuid NULL,
  "gradeLevelId" uuid NULL,
  "classId" uuid NULL,
  "scope" "FeeStructureScope" NOT NULL DEFAULT 'School',
  "feeType" varchar(100) NOT NULL,
  "title" varchar(255) NOT NULL,
  "titleAr" varchar(255) NULL DEFAULT '',
  "amount" numeric(10,2) NOT NULL,
  "currency" varchar(3) NOT NULL DEFAULT 'SAR',
  "installments" integer NOT NULL DEFAULT 1,
  "isActive" boolean NOT NULL DEFAULT true,
  "createdBy" uuid NULL,
  "createdAt" timestamp(6) NOT NULL DEFAULT now(),
  "updatedAt" timestamp(6) NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "fee_invoices" (
  "_id" uuid PRIMARY KEY,
  "schoolId" uuid NOT NULL,
  "studentId" uuid NOT NULL,
  "academicYearId" uuid NULL,
  "structureId" uuid NULL,
  "invoiceNumber" varchar(100) NOT NULL,
  "title" varchar(255) NOT NULL,
  "totalAmount" numeric(10,2) NOT NULL,
  "paidAmount" numeric(10,2) NOT NULL DEFAULT 0,
  "balanceAmount" numeric(10,2) NOT NULL,
  "status" "FeeInvoiceStatus" NOT NULL DEFAULT 'Open',
  "issueDate" date NOT NULL,
  "dueDate" date NOT NULL,
  "isClosed" boolean NOT NULL DEFAULT false,
  "createdBy" uuid NULL,
  "createdAt" timestamp(6) NOT NULL DEFAULT now(),
  "updatedAt" timestamp(6) NOT NULL DEFAULT now(),
  UNIQUE ("invoiceNumber")
);

CREATE TABLE IF NOT EXISTS "fee_installments" (
  "_id" uuid PRIMARY KEY,
  "schoolId" uuid NOT NULL,
  "invoiceId" uuid NOT NULL,
  "sequenceNo" integer NOT NULL,
  "amount" numeric(10,2) NOT NULL,
  "paidAmount" numeric(10,2) NOT NULL DEFAULT 0,
  "balance" numeric(10,2) NOT NULL,
  "dueDate" date NOT NULL,
  "status" "FeeInstallmentStatus" NOT NULL DEFAULT 'Open',
  "createdAt" timestamp(6) NOT NULL DEFAULT now(),
  "updatedAt" timestamp(6) NOT NULL DEFAULT now(),
  UNIQUE ("invoiceId", "sequenceNo")
);

CREATE TABLE IF NOT EXISTS "fee_payments" (
  "_id" uuid PRIMARY KEY,
  "schoolId" uuid NOT NULL,
  "invoiceId" uuid NOT NULL,
  "studentId" uuid NOT NULL,
  "paymentDate" timestamp(6) NOT NULL,
  "amount" numeric(10,2) NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "referenceNo" varchar(120) NULL,
  "note" text NULL,
  "idempotencyKey" varchar(120) NOT NULL,
  "receivedByUserId" uuid NULL,
  "createdAt" timestamp(6) NOT NULL DEFAULT now(),
  "updatedAt" timestamp(6) NOT NULL DEFAULT now(),
  UNIQUE ("schoolId", "idempotencyKey")
);

CREATE TABLE IF NOT EXISTS "fee_payment_allocations" (
  "_id" uuid PRIMARY KEY,
  "schoolId" uuid NOT NULL,
  "paymentId" uuid NOT NULL,
  "installmentId" uuid NOT NULL,
  "amount" numeric(10,2) NOT NULL,
  "createdAt" timestamp(6) NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "fee_adjustments" (
  "_id" uuid PRIMARY KEY,
  "schoolId" uuid NOT NULL,
  "invoiceId" uuid NOT NULL,
  "studentId" uuid NOT NULL,
  "type" "FeeAdjustmentType" NOT NULL,
  "amount" numeric(10,2) NOT NULL,
  "reason" text NOT NULL,
  "effectiveDate" date NOT NULL,
  "createdBy" uuid NULL,
  "createdAt" timestamp(6) NOT NULL DEFAULT now(),
  "updatedAt" timestamp(6) NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_fee_structures_school_year" ON "fee_structures" ("schoolId", "academicYearId", "isActive");
CREATE INDEX IF NOT EXISTS "idx_fee_structures_scope" ON "fee_structures" ("schoolId", "gradeLevelId", "classId");
CREATE INDEX IF NOT EXISTS "idx_fee_invoices_student_status" ON "fee_invoices" ("schoolId", "studentId", "status");
CREATE INDEX IF NOT EXISTS "idx_fee_invoices_due_status" ON "fee_invoices" ("schoolId", "dueDate", "status");
CREATE INDEX IF NOT EXISTS "idx_fee_invoices_year" ON "fee_invoices" ("schoolId", "academicYearId");
CREATE INDEX IF NOT EXISTS "idx_fee_installments_due_status" ON "fee_installments" ("schoolId", "dueDate", "status");
CREATE INDEX IF NOT EXISTS "idx_fee_installments_invoice_status" ON "fee_installments" ("invoiceId", "status");
CREATE INDEX IF NOT EXISTS "idx_fee_payments_student_date" ON "fee_payments" ("schoolId", "studentId", "paymentDate" DESC);
CREATE INDEX IF NOT EXISTS "idx_fee_payments_invoice" ON "fee_payments" ("schoolId", "invoiceId");
CREATE INDEX IF NOT EXISTS "idx_fee_payment_alloc_payment" ON "fee_payment_allocations" ("paymentId");
CREATE INDEX IF NOT EXISTS "idx_fee_payment_alloc_installment" ON "fee_payment_allocations" ("installmentId");
CREATE INDEX IF NOT EXISTS "idx_fee_adjustments_student_date" ON "fee_adjustments" ("schoolId", "studentId", "effectiveDate" DESC);
CREATE INDEX IF NOT EXISTS "idx_fee_adjustments_invoice" ON "fee_adjustments" ("invoiceId");

ALTER TABLE "fee_installments" ADD CONSTRAINT "fee_installments_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "fee_invoices"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "fee_invoices"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "fee_payment_allocations" ADD CONSTRAINT "fee_payment_allocations_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "fee_payments"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "fee_payment_allocations" ADD CONSTRAINT "fee_payment_allocations_installmentId_fkey" FOREIGN KEY ("installmentId") REFERENCES "fee_installments"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "fee_adjustments" ADD CONSTRAINT "fee_adjustments_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "fee_invoices"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
