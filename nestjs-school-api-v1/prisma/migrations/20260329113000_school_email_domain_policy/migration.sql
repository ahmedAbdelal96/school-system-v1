-- CreateEnum
CREATE TYPE "EmailDomainPolicy" AS ENUM ('OFF', 'STRICT_ALLOWED', 'AUTO_APPEND_PRIMARY');

-- AlterTable
ALTER TABLE "school_settings"
ADD COLUMN "emailDomainPolicy" "EmailDomainPolicy" NOT NULL DEFAULT 'STRICT_ALLOWED',
ADD COLUMN "enforceForSchoolUsers" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "school_email_domains" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "domain" VARCHAR(255) NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "school_email_domains_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uniq_school_email_domains_school_domain" ON "school_email_domains"("schoolId", "domain");

-- CreateIndex
CREATE INDEX "idx_school_email_domains_school" ON "school_email_domains"("schoolId");

-- Enforce at most one active primary domain per school
CREATE UNIQUE INDEX "uniq_school_email_domains_active_primary"
ON "school_email_domains"("schoolId")
WHERE "isPrimary" = true AND "isActive" = true;

-- AddForeignKey
ALTER TABLE "school_email_domains" ADD CONSTRAINT "school_email_domains_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
