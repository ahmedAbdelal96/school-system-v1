-- Partner Management foundation. Applied additively to the development database.
DO $$ BEGIN
  ALTER TYPE "PartnerStatus" ADD VALUE IF NOT EXISTS 'PROSPECT';
  ALTER TYPE "PartnerStatus" ADD VALUE IF NOT EXISTS 'ONBOARDING';
  ALTER TYPE "PartnerStatus" ADD VALUE IF NOT EXISTS 'PENDING_APPROVAL';
  ALTER TYPE "PartnerStatus" ADD VALUE IF NOT EXISTS 'ACTIVE';
  ALTER TYPE "PartnerStatus" ADD VALUE IF NOT EXISTS 'REJECTED';
  ALTER TYPE "PartnerStatus" ADD VALUE IF NOT EXISTS 'CLOSING';
  ALTER TYPE "PartnerStatus" ADD VALUE IF NOT EXISTS 'CLOSED';
END $$;

CREATE TYPE "PartnerOfferStatus" AS ENUM ('DRAFT','PENDING_APPROVAL','APPROVED','ACTIVE','SUSPENDED','EXPIRED','REJECTED');
CREATE TYPE "PartnerBenefitModel" AS ENUM ('PERCENTAGE','FIXED_AMOUNT','NON_MONETARY');
CREATE TYPE "PartnerAudience" AS ENUM ('STUDENT','PARENT','STAFF');
CREATE TYPE "PartnerRedemptionStatus" AS ENUM ('CONFIRMED','REVERSED');
CREATE TYPE "PartnerRedemptionChannel" AS ENUM ('WEB','MOBILE','NFC','MANUAL');
CREATE TYPE "PartnerFinancialDirection" AS ENUM ('SCHOOL_TO_PARTNER','PARTNER_TO_SCHOOL','NONE');
CREATE TYPE "PartnerObligationStatus" AS ENUM ('OPEN','SETTLED','ADJUSTED','REVERSED','CANCELLED');
CREATE TYPE "PartnerSettlementStatus" AS ENUM ('OPEN','CALCULATED','PENDING_APPROVAL','APPROVED','PAID','REJECTED','DISPUTED','CANCELLED','REVERSED');
CREATE TYPE "PartnerHistoryEventType" AS ENUM ('CREATED','UPDATED','SUBMITTED','APPROVED','REJECTED','ACTIVATED','SUSPENDED','CLOSED','OFFER_CREATED','OFFER_UPDATED','OFFER_ACTIVATED','REDEMPTION_CONFIRMED','REDEMPTION_REVERSED','OBLIGATION_CREATED','SETTLEMENT_CALCULATED','SETTLEMENT_APPROVED','SETTLEMENT_PAID','SETTLEMENT_REVERSED','DOCUMENT_ADDED','DOCUMENT_REMOVED');
CREATE TYPE "PartnerDocumentVerificationStatus" AS ENUM ('PENDING','VERIFIED','REJECTED');

ALTER TABLE "partners" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "partners"
  ADD COLUMN IF NOT EXISTS "legalName" varchar(255), ADD COLUMN IF NOT EXISTS "displayName" varchar(255),
  ADD COLUMN IF NOT EXISTS "partnerType" varchar(100), ADD COLUMN IF NOT EXISTS "primaryContactName" varchar(255),
  ADD COLUMN IF NOT EXISTS "website" varchar(255), ADD COLUMN IF NOT EXISTS "rejectionReason" text,
  ADD COLUMN IF NOT EXISTS "suspensionReason" text, ADD COLUMN IF NOT EXISTS "closureReason" text,
  ADD COLUMN IF NOT EXISTS "submittedAt" timestamp(6), ADD COLUMN IF NOT EXISTS "approvedAt" timestamp(6),
  ADD COLUMN IF NOT EXISTS "activatedAt" timestamp(6), ADD COLUMN IF NOT EXISTS "suspendedAt" timestamp(6),
  ADD COLUMN IF NOT EXISTS "closedAt" timestamp(6), ADD COLUMN IF NOT EXISTS "createdBy" uuid,
  ADD COLUMN IF NOT EXISTS "updatedBy" uuid;

ALTER TABLE "partner_offers"
  ADD COLUMN IF NOT EXISTS "status" "PartnerOfferStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS "benefitModel" "PartnerBenefitModel" NOT NULL DEFAULT 'NON_MONETARY',
  ADD COLUMN IF NOT EXISTS "benefitValue" numeric(12,2),
  ADD COLUMN IF NOT EXISTS "financialDirection" "PartnerFinancialDirection" NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS "version" integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "createdBy" uuid, ADD COLUMN IF NOT EXISTS "approvedBy" uuid,
  ADD COLUMN IF NOT EXISTS "approvedAt" timestamp(6), ADD COLUMN IF NOT EXISTS "activatedAt" timestamp(6),
  ADD COLUMN IF NOT EXISTS "suspendedAt" timestamp(6), ADD COLUMN IF NOT EXISTS "suspensionReason" text;

ALTER TABLE "offer_redemptions" ALTER COLUMN "studentId" DROP NOT NULL;
ALTER TABLE "offer_redemptions"
  ADD COLUMN IF NOT EXISTS "partnerId" uuid, ADD COLUMN IF NOT EXISTS "audience" "PartnerAudience" NOT NULL DEFAULT 'STUDENT',
  ADD COLUMN IF NOT EXISTS "subjectId" uuid, ADD COLUMN IF NOT EXISTS "actorUserId" uuid,
  ADD COLUMN IF NOT EXISTS "status" "PartnerRedemptionStatus" NOT NULL DEFAULT 'CONFIRMED',
  ADD COLUMN IF NOT EXISTS "channel" "PartnerRedemptionChannel" NOT NULL DEFAULT 'WEB',
  ADD COLUMN IF NOT EXISTS "offerVersion" integer NOT NULL DEFAULT 1, ADD COLUMN IF NOT EXISTS "benefitSnapshot" jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS "currency" varchar(3), ADD COLUMN IF NOT EXISTS "idempotencyKey" varchar(120),
  ADD COLUMN IF NOT EXISTS "requestHash" varchar(128), ADD COLUMN IF NOT EXISTS "reversedAt" timestamp(6),
  ADD COLUMN IF NOT EXISTS "reversalReason" text;
UPDATE "offer_redemptions" SET "partnerId" = (SELECT "partnerId" FROM "partner_offers" p WHERE p."_id" = "offer_redemptions"."offerId"), "subjectId" = "studentId", "actorUserId" = "studentId" WHERE "partnerId" IS NULL;
ALTER TABLE "offer_redemptions" ALTER COLUMN "partnerId" SET NOT NULL, ALTER COLUMN "subjectId" SET NOT NULL, ALTER COLUMN "actorUserId" SET NOT NULL, ALTER COLUMN "idempotencyKey" SET NOT NULL, ALTER COLUMN "requestHash" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "uq_partner_redemption_idempotency" ON "offer_redemptions" ("schoolId","idempotencyKey");
CREATE INDEX IF NOT EXISTS "idx_partner_redemption_subject" ON "offer_redemptions" ("schoolId","subjectId","redeemedAt" DESC);

CREATE TABLE "partner_history" ("_id" uuid NOT NULL DEFAULT gen_random_uuid(), "schoolId" uuid NOT NULL, "partnerId" uuid NOT NULL, "eventType" "PartnerHistoryEventType" NOT NULL, "actorUserId" uuid, "relatedEntityType" varchar(80), "relatedEntityId" uuid, "reason" text, "summary" varchar(500) NOT NULL, "summaryAr" varchar(500), "beforeState" jsonb, "afterState" jsonb, "createdAt" timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "partner_history_pkey" PRIMARY KEY ("_id"));
CREATE INDEX "idx_partner_history_timeline" ON "partner_history" ("schoolId","partnerId","createdAt" DESC);
CREATE TABLE "partner_documents" ("_id" uuid NOT NULL DEFAULT gen_random_uuid(), "schoolId" uuid NOT NULL, "partnerId" uuid NOT NULL, "uploadId" uuid NOT NULL, "documentType" varchar(80) NOT NULL, "verificationStatus" "PartnerDocumentVerificationStatus" NOT NULL DEFAULT 'PENDING', "verifiedBy" uuid, "verifiedAt" timestamp(6), "expiresAt" date, "createdBy" uuid NOT NULL, "createdAt" timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "partner_documents_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "uq_partner_document_upload" ON "partner_documents" ("schoolId","partnerId","uploadId");
CREATE INDEX "idx_partner_documents_status" ON "partner_documents" ("schoolId","partnerId","verificationStatus");
CREATE TABLE "partner_financial_obligations" ("_id" uuid NOT NULL DEFAULT gen_random_uuid(), "schoolId" uuid NOT NULL, "partnerId" uuid NOT NULL, "offerId" uuid, "redemptionId" uuid UNIQUE, "direction" "PartnerFinancialDirection" NOT NULL, "status" "PartnerObligationStatus" NOT NULL DEFAULT 'OPEN', "amount" numeric(12,2) NOT NULL, "currency" varchar(3) NOT NULL, "calculationSnapshot" jsonb NOT NULL, "createdBy" uuid NOT NULL, "createdAt" timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "partner_financial_obligations_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "uq_partner_obligation_redemption" ON "partner_financial_obligations" ("schoolId","redemptionId");
CREATE INDEX "idx_partner_obligations" ON "partner_financial_obligations" ("schoolId","partnerId","status","createdAt" DESC);
CREATE TABLE "partner_settlements" ("_id" uuid NOT NULL DEFAULT gen_random_uuid(), "schoolId" uuid NOT NULL, "partnerId" uuid NOT NULL, "periodStart" date NOT NULL, "periodEnd" date NOT NULL, "direction" "PartnerFinancialDirection" NOT NULL, "status" "PartnerSettlementStatus" NOT NULL DEFAULT 'OPEN', "currency" varchar(3) NOT NULL, "totalAmount" numeric(12,2) NOT NULL, "calculationVersion" integer NOT NULL DEFAULT 1, "paymentReference" varchar(255), "failureReason" text, "createdBy" uuid NOT NULL, "approvedBy" uuid, "paidBy" uuid, "approvedAt" timestamp(6), "paidAt" timestamp(6), "createdAt" timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "partner_settlements_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "uq_partner_settlement_period" ON "partner_settlements" ("schoolId","partnerId","periodStart","periodEnd","direction");
CREATE INDEX "idx_partner_settlements" ON "partner_settlements" ("schoolId","partnerId","status","periodEnd" DESC);
CREATE TABLE "partner_settlement_lines" ("_id" uuid NOT NULL DEFAULT gen_random_uuid(), "settlementId" uuid NOT NULL, "obligationId" uuid NOT NULL, "amount" numeric(12,2) NOT NULL, "currency" varchar(3) NOT NULL, "snapshot" jsonb NOT NULL, CONSTRAINT "partner_settlement_lines_pkey" PRIMARY KEY ("_id"));
CREATE UNIQUE INDEX "uq_partner_settlement_line" ON "partner_settlement_lines" ("settlementId","obligationId");
CREATE UNIQUE INDEX "uq_partner_obligation_one_settlement" ON "partner_settlement_lines" ("obligationId");

ALTER TABLE "partner_history" ADD CONSTRAINT "partner_history_school_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE, ADD CONSTRAINT "partner_history_partner_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "partner_documents" ADD CONSTRAINT "partner_documents_school_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE, ADD CONSTRAINT "partner_documents_partner_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("_id") ON DELETE CASCADE ON UPDATE CASCADE, ADD CONSTRAINT "partner_documents_upload_fkey" FOREIGN KEY ("uploadId") REFERENCES "uploads"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "partner_financial_obligations" ADD CONSTRAINT "partner_obligations_school_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE, ADD CONSTRAINT "partner_obligations_partner_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("_id") ON DELETE CASCADE ON UPDATE CASCADE, ADD CONSTRAINT "partner_obligations_offer_fkey" FOREIGN KEY ("offerId") REFERENCES "partner_offers"("_id") ON DELETE SET NULL ON UPDATE CASCADE, ADD CONSTRAINT "partner_obligations_redemption_fkey" FOREIGN KEY ("redemptionId") REFERENCES "offer_redemptions"("_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "partner_settlements" ADD CONSTRAINT "partner_settlements_school_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE CASCADE, ADD CONSTRAINT "partner_settlements_partner_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "partner_settlement_lines" ADD CONSTRAINT "partner_settlement_lines_settlement_fkey" FOREIGN KEY ("settlementId") REFERENCES "partner_settlements"("_id") ON DELETE CASCADE ON UPDATE CASCADE, ADD CONSTRAINT "partner_settlement_lines_obligation_fkey" FOREIGN KEY ("obligationId") REFERENCES "partner_financial_obligations"("_id") ON DELETE RESTRICT ON UPDATE CASCADE;
