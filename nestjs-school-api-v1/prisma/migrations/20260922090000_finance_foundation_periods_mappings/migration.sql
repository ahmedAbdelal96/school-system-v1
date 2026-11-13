-- Phase F1: additive Finance foundation. Existing journals and accounts are preserved.
CREATE TYPE "FinancialPeriodStatus" AS ENUM ('OPEN', 'CLOSED');

CREATE TABLE "financial_periods" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "startDate" DATE NOT NULL,
  "endDate" DATE NOT NULL,
  "status" "FinancialPeriodStatus" NOT NULL DEFAULT 'OPEN',
  "closedAt" TIMESTAMP(6),
  "closedBy" UUID,
  "reopenedAt" TIMESTAMP(6),
  "reopenedBy" UUID,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "financial_periods_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE "finance_account_mappings" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "mappingKey" VARCHAR(80) NOT NULL,
  "accountId" UUID NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdBy" UUID,
  "updatedBy" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_account_mappings_pkey" PRIMARY KEY ("_id")
);

ALTER TABLE "ledger_journals" ADD COLUMN "financialPeriodId" UUID;

CREATE UNIQUE INDEX "uniq_financial_period_school_name" ON "financial_periods" ("schoolId", "name");
CREATE INDEX "idx_financial_period_school_dates" ON "financial_periods" ("schoolId", "startDate", "endDate");
CREATE INDEX "idx_financial_period_school_status" ON "financial_periods" ("schoolId", "status", "startDate");
CREATE UNIQUE INDEX "uniq_finance_mapping_school_key" ON "finance_account_mappings" ("schoolId", "mappingKey");
CREATE INDEX "idx_finance_mapping_school_account" ON "finance_account_mappings" ("schoolId", "accountId");
CREATE INDEX "idx_ledger_journals_school_period" ON "ledger_journals" ("schoolId", "financialPeriodId");

ALTER TABLE "financial_periods"
  ADD CONSTRAINT "financial_periods_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "finance_account_mappings"
  ADD CONSTRAINT "finance_account_mappings_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "finance_account_mappings"
  ADD CONSTRAINT "finance_account_mappings_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "ledger_accounts"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ledger_journals"
  ADD CONSTRAINT "ledger_journals_financialPeriodId_fkey"
  FOREIGN KEY ("financialPeriodId") REFERENCES "financial_periods"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "financial_periods"
  ADD CONSTRAINT "financial_periods_valid_range" CHECK ("startDate" <= "endDate");
