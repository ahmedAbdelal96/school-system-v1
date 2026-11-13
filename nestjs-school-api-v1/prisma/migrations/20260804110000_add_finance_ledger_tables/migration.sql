-- The finance service writes ledger entries as part of invoice/payment transactions.
-- These tables were present in the Prisma schema but missing from the development DB.
DO $$ BEGIN
  CREATE TYPE "LedgerAccountType" AS ENUM ('ASSET', 'LIABILITY', 'REVENUE', 'EXPENSE', 'RECEIVABLE', 'CLEARING');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LedgerNormalBalance" AS ENUM ('DEBIT', 'CREDIT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LedgerJournalStatus" AS ENUM ('POSTED', 'REVERSED', 'VOIDED', 'PENDING');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LedgerPostingDirection" AS ENUM ('DEBIT', 'CREDIT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ledger_accounts" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "code" VARCHAR(50) NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  "nameAr" VARCHAR(255),
  "type" "LedgerAccountType" NOT NULL,
  "normalBalance" "LedgerNormalBalance" NOT NULL,
  "parentAccountId" UUID,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(6) NOT NULL,
  CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE IF NOT EXISTS "ledger_journals" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "journalNo" VARCHAR(100) NOT NULL,
  "journalDate" DATE NOT NULL,
  "sourceType" VARCHAR(100) NOT NULL,
  "sourceId" UUID,
  "sourceEventType" VARCHAR(100) NOT NULL,
  "description" TEXT,
  "status" "LedgerJournalStatus" NOT NULL DEFAULT 'POSTED',
  "currency" VARCHAR(3) NOT NULL DEFAULT 'EGP',
  "totalDebit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "totalCredit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "sourceIdempotencyKey" VARCHAR(120),
  "requestHash" VARCHAR(64),
  "reversalOfJournalId" UUID,
  "auditMeta" JSONB,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(6) NOT NULL,
  CONSTRAINT "ledger_journals_pkey" PRIMARY KEY ("_id")
);

CREATE TABLE IF NOT EXISTS "ledger_postings" (
  "_id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "journalId" UUID NOT NULL,
  "lineNo" INTEGER NOT NULL,
  "accountId" UUID NOT NULL,
  "direction" "LedgerPostingDirection" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'EGP',
  "studentId" UUID,
  "invoiceId" UUID,
  "paymentId" UUID,
  "adjustmentId" UUID,
  "reversalId" UUID,
  "walletId" UUID,
  "cafeteriaOrderId" UUID,
  "termId" UUID,
  "classId" UUID,
  "memo" TEXT,
  "dimensionMeta" JSONB,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ledger_postings_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_ledger_accounts_school_code"
  ON "ledger_accounts" ("schoolId", "code");
CREATE INDEX IF NOT EXISTS "idx_ledger_accounts_school_type"
  ON "ledger_accounts" ("schoolId", "type");
CREATE INDEX IF NOT EXISTS "idx_ledger_accounts_school_parent"
  ON "ledger_accounts" ("schoolId", "parentAccountId");

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_ledger_journals_school_no"
  ON "ledger_journals" ("schoolId", "journalNo");
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_ledger_journals_source_event"
  ON "ledger_journals" ("schoolId", "sourceType", "sourceId", "sourceEventType");
CREATE INDEX IF NOT EXISTS "idx_ledger_journals_school_date"
  ON "ledger_journals" ("schoolId", "journalDate");
CREATE INDEX IF NOT EXISTS "idx_ledger_journals_school_source"
  ON "ledger_journals" ("schoolId", "sourceType", "sourceId");
CREATE INDEX IF NOT EXISTS "idx_ledger_journals_school_status_date"
  ON "ledger_journals" ("schoolId", "status", "journalDate");

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_ledger_postings_journal_line"
  ON "ledger_postings" ("journalId", "lineNo");
CREATE INDEX IF NOT EXISTS "idx_ledger_postings_school_account_date"
  ON "ledger_postings" ("schoolId", "accountId", "createdAt");
CREATE INDEX IF NOT EXISTS "idx_ledger_postings_school_student_date"
  ON "ledger_postings" ("schoolId", "studentId", "createdAt");
CREATE INDEX IF NOT EXISTS "idx_ledger_postings_school_invoice"
  ON "ledger_postings" ("schoolId", "invoiceId");
CREATE INDEX IF NOT EXISTS "idx_ledger_postings_school_payment"
  ON "ledger_postings" ("schoolId", "paymentId");

DO $$ BEGIN
  ALTER TABLE "ledger_accounts"
    ADD CONSTRAINT "ledger_accounts_parentAccountId_fkey"
    FOREIGN KEY ("parentAccountId") REFERENCES "ledger_accounts"("_id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "ledger_journals"
    ADD CONSTRAINT "ledger_journals_reversalOfJournalId_fkey"
    FOREIGN KEY ("reversalOfJournalId") REFERENCES "ledger_journals"("_id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "ledger_postings"
    ADD CONSTRAINT "ledger_postings_journalId_fkey"
    FOREIGN KEY ("journalId") REFERENCES "ledger_journals"("_id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "ledger_postings"
    ADD CONSTRAINT "ledger_postings_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "ledger_accounts"("_id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
