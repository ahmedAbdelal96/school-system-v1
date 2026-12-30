-- Printing identity, print log & government export columns
-- (هوية طباعة وسجل طباعة وأعمدة تصدير حكومي).
--
-- Additive only: three new tables, no change to existing data, so it
-- applies on a fresh database and on an existing one. Every table
-- carries a mandatory schoolId so the central tenant enforcement
-- covers it. Templates/columns are school-configured data; nothing
-- here claims official accreditation by any authority.

-- CreateTable: print identity settings, one row per school
CREATE TABLE "schoolPrintSettings" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "licenseNumber" VARCHAR(100),
    "footerNote" VARCHAR(500),
    "showPrintedBy" BOOLEAN NOT NULL DEFAULT true,
    "signatures" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "schoolPrintSettings_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "schoolPrintSettings_schoolId_key"
    ON "schoolPrintSettings"("schoolId");

-- CreateTable: who printed which sensitive document, when, how many copies
CREATE TABLE "printLogs" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "documentType" VARCHAR(80) NOT NULL,
    "referenceId" VARCHAR(120),
    "title" VARCHAR(255),
    "copies" INTEGER NOT NULL DEFAULT 1,
    "printedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "printLogs_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_print_logs_copies" CHECK ("copies" >= 1 AND "copies" <= 1000)
);

CREATE INDEX "idx_print_logs_school_created"
    ON "printLogs"("schoolId", "createdAt");

CREATE INDEX "idx_print_logs_school_type_created"
    ON "printLogs"("schoolId", "documentType", "createdAt");

-- CreateTable: per-school government export column configuration
CREATE TABLE "govExportColumnSettings" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "template" VARCHAR(50) NOT NULL,
    "columns" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "govExportColumnSettings_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "uq_gov_export_columns_school_template"
    ON "govExportColumnSettings"("schoolId", "template");

CREATE INDEX "idx_gov_export_columns_school"
    ON "govExportColumnSettings"("schoolId");

-- Foreign keys
ALTER TABLE "schoolPrintSettings"
    ADD CONSTRAINT "schoolPrintSettings_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "printLogs"
    ADD CONSTRAINT "printLogs_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "printLogs"
    ADD CONSTRAINT "printLogs_printedBy_fkey"
    FOREIGN KEY ("printedBy") REFERENCES "users"("_id")
    ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "govExportColumnSettings"
    ADD CONSTRAINT "govExportColumnSettings_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;
