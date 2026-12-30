-- Year close records + per-school tax settings
-- (إغلاق سنة وترحيل وقوالب بلد وZATCA وETA).
--
-- Additive only: two new tables plus widening two existing check
-- constraints so year-close placement states are representable
-- (second_round pending placement; repeat/second_round/graduate
-- placement history). No existing row is changed or deleted, so it
-- applies on a fresh database and on an existing one. Every new table
-- carries a mandatory schoolId so central tenant enforcement covers
-- it. Tax settings are configuration data only; nothing here claims
-- official ZATCA/ETA accreditation or submission.

-- CreateTable: auditable year-close record, one per academic year
CREATE TABLE "academicYearCloseRecords" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "targetAcademicYearId" UUID,
    "closedBy" UUID,
    "closedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "counts" JSONB NOT NULL DEFAULT '{}',
    "exceptions" JSONB NOT NULL DEFAULT '[]',
    "copyCounts" JSONB NOT NULL DEFAULT '{}',
    "checksSnapshot" JSONB NOT NULL DEFAULT '[]',
    "confirmIncomplete" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "academicYearCloseRecords_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "academicYearCloseRecords_academicYearId_key"
    ON "academicYearCloseRecords"("academicYearId");

CREATE INDEX "idx_year_close_records_school_closed"
    ON "academicYearCloseRecords"("schoolId", "closedAt");

-- CreateTable: per-school tax configuration (ZATCA / ETA identity)
CREATE TABLE "schoolTaxSettings" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "country" VARCHAR(10) NOT NULL DEFAULT 'OTHER',
    "vatNumber" VARCHAR(50),
    "vatRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "saudiTreatment" VARCHAR(20) NOT NULL DEFAULT 'exempt',
    "nonSaudiTreatment" VARCHAR(20) NOT NULL DEFAULT 'standard',
    "etaSellerTaxId" VARCHAR(50),
    "etaSellerNameAr" VARCHAR(255),
    "etaActivityCode" VARCHAR(50),
    "etaBranchCode" VARCHAR(50),
    "etaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "updatedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "schoolTaxSettings_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_school_tax_settings_country"
        CHECK ("country" IN ('SA', 'EG', 'OTHER')),
    CONSTRAINT "chk_school_tax_settings_treatments"
        CHECK ("saudiTreatment" IN ('exempt', 'zero', 'standard')
           AND "nonSaudiTreatment" IN ('exempt', 'zero', 'standard')),
    CONSTRAINT "chk_school_tax_settings_vat_rate"
        CHECK ("vatRate" >= 0 AND "vatRate" <= 100)
);

CREATE UNIQUE INDEX "schoolTaxSettings_schoolId_key"
    ON "schoolTaxSettings"("schoolId");

-- Foreign keys
ALTER TABLE "academicYearCloseRecords"
    ADD CONSTRAINT "academicYearCloseRecords_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "academicYearCloseRecords"
    ADD CONSTRAINT "academicYearCloseRecords_academicYearId_fkey"
    FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "academicYearCloseRecords"
    ADD CONSTRAINT "academicYearCloseRecords_targetAcademicYearId_fkey"
    FOREIGN KEY ("targetAcademicYearId") REFERENCES "academicYears"("_id")
    ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "academicYearCloseRecords"
    ADD CONSTRAINT "academicYearCloseRecords_closedBy_fkey"
    FOREIGN KEY ("closedBy") REFERENCES "users"("_id")
    ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "schoolTaxSettings"
    ADD CONSTRAINT "schoolTaxSettings_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;

-- Widen placement states for year close: a second-round student is
-- enrolled in the target year with placementStatus 'second_round'
-- (clear pending state, assignable once the second-round result is
-- known) and history records repeat / second_round / graduate events.
ALTER TABLE "studentAcademicYears"
  DROP CONSTRAINT IF EXISTS "studentAcademicYears_placementStatus_check";

ALTER TABLE "studentAcademicYears"
  ADD CONSTRAINT "studentAcademicYears_placementStatus_check"
  CHECK ("placementStatus" IN ('pending', 'assigned', 'second_round'));

ALTER TABLE "studentPlacementHistory"
  DROP CONSTRAINT IF EXISTS "studentPlacementHistory_action_check";

ALTER TABLE "studentPlacementHistory"
  ADD CONSTRAINT "studentPlacementHistory_action_check"
  CHECK ("action" IN ('assign', 'move', 'remove', 'promote', 'repeat', 'second_round', 'graduate'));
