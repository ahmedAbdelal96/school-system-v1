DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FeePaymentPolicyStatus') THEN
    CREATE TYPE "FeePaymentPolicyStatus" AS ENUM ('Draft', 'Active', 'Archived');
  END IF;
END $$;

CREATE TABLE "fee_payment_policies" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "scope" "FeeStructureScope" NOT NULL DEFAULT 'School',
    "scopeKey" VARCHAR(120) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "name" VARCHAR(120) NOT NULL,
    "nameAr" VARCHAR(120),
    "status" "FeePaymentPolicyStatus" NOT NULL DEFAULT 'Draft',
    "createdBy" UUID,
    "updatedBy" UUID,
    "activatedAt" TIMESTAMP(6),
    "archivedAt" TIMESTAMP(6),
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,
    "gradeLevelId" UUID,
    "classId" UUID,
    CONSTRAINT "fee_payment_policies_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE "fee_payment_options" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "policyId" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "nameAr" VARCHAR(120),
    "isFullPayment" BOOLEAN NOT NULL DEFAULT false,
    "installmentCount" INTEGER NOT NULL DEFAULT 1,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,
    CONSTRAINT "fee_payment_options_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "fee_payment_options_count_check" CHECK (("isFullPayment" = true AND "installmentCount" = 1) OR ("isFullPayment" = false AND "installmentCount" BETWEEN 2 AND 24))
);

CREATE TABLE "fee_payment_option_installments" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "optionId" UUID NOT NULL,
    "sequenceNo" INTEGER NOT NULL,
    "dueDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "fee_payment_option_installments_pkey" PRIMARY KEY ("_id")
);

ALTER TABLE "fee_invoices"
  ADD COLUMN "paymentPolicyId" UUID,
  ADD COLUMN "paymentOptionId" UUID,
  ADD COLUMN "paymentScheduleSnapshot" JSONB;

CREATE UNIQUE INDEX "uniq_fee_payment_policy_version"
  ON "fee_payment_policies" ("schoolId", "academicYearId", "scopeKey", "version");
CREATE UNIQUE INDEX "uniq_fee_payment_policy_active_scope"
  ON "fee_payment_policies" ("schoolId", "academicYearId", "scopeKey")
  WHERE "status" = 'Active';
CREATE INDEX "idx_fee_payment_policies_scope_status"
  ON "fee_payment_policies" ("schoolId", "academicYearId", "status");
CREATE INDEX "idx_fee_payment_policies_scope"
  ON "fee_payment_policies" ("schoolId", "academicYearId", "scopeKey");
CREATE UNIQUE INDEX "uniq_fee_payment_option_policy_code"
  ON "fee_payment_options" ("policyId", "code");
CREATE INDEX "idx_fee_payment_options_policy_enabled"
  ON "fee_payment_options" ("schoolId", "policyId", "isEnabled");
CREATE UNIQUE INDEX "uniq_fee_payment_option_installment_sequence"
  ON "fee_payment_option_installments" ("optionId", "sequenceNo");
CREATE INDEX "idx_fee_payment_option_installments_option"
  ON "fee_payment_option_installments" ("schoolId", "optionId");

ALTER TABLE "fee_payment_policies"
  ADD CONSTRAINT "fee_payment_policies_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "fee_payment_policies_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "fee_payment_policies_gradeLevelId_fkey"
  FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "fee_payment_policies_classId_fkey"
  FOREIGN KEY ("classId") REFERENCES "classes"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "fee_payment_options"
  ADD CONSTRAINT "fee_payment_options_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "fee_payment_options_policyId_fkey"
  FOREIGN KEY ("policyId") REFERENCES "fee_payment_policies"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "fee_payment_option_installments"
  ADD CONSTRAINT "fee_payment_option_installments_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "fee_payment_option_installments_optionId_fkey"
  FOREIGN KEY ("optionId") REFERENCES "fee_payment_options"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "fee_invoices"
  ADD CONSTRAINT "fee_invoices_paymentPolicyId_fkey"
  FOREIGN KEY ("paymentPolicyId") REFERENCES "fee_payment_policies"("_id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "fee_invoices_paymentOptionId_fkey"
  FOREIGN KEY ("paymentOptionId") REFERENCES "fee_payment_options"("_id") ON DELETE SET NULL ON UPDATE CASCADE;
