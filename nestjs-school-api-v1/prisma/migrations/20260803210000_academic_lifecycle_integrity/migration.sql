-- Academic lifecycle integrity.
-- This migration is intentionally fail-safe: it does not rewrite existing rows.
-- If duplicate active years exist, resolve them through the documented backfill plan
-- before applying the unique invariant.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "academicYears"
    WHERE "schoolId" IS NOT NULL
      AND "deletedAt" IS NULL
      AND lower(coalesce("status", 'active')) = 'active'
    GROUP BY "schoolId"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Academic lifecycle migration blocked: duplicate active academic years exist; run the Phase 3 backfill audit first';
  END IF;

  CREATE UNIQUE INDEX IF NOT EXISTS "uq_academic_years_one_active_per_school"
    ON "academicYears" ("schoolId")
    WHERE "schoolId" IS NOT NULL
      AND "deletedAt" IS NULL
      AND lower(coalesce("status", 'active')) = 'active';
END $$;

CREATE INDEX IF NOT EXISTS "idx_academic_years_school_dates"
  ON "academicYears" ("schoolId", "startDate", "endDate");

CREATE INDEX IF NOT EXISTS "idx_academic_terms_school_year_dates"
  ON "academicTerms" ("schoolId", "academicYearId", "startDate", "endDate");
