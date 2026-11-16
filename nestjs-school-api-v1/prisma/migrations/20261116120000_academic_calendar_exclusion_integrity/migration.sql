-- Academic calendar integrity constraints.
-- This is a forward-only guard. It deliberately refuses to apply when existing
-- data violates the invariant instead of silently rewriting school records.

CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "academicYears" a
    JOIN "academicYears" b
      ON a."schoolId" = b."schoolId"
     AND a."_id" < b."_id"
     AND a."deletedAt" IS NULL
     AND b."deletedAt" IS NULL
     AND a."startDate" < b."endDate"
     AND b."startDate" < a."endDate"
  ) THEN
    RAISE EXCEPTION 'Academic calendar migration blocked: overlapping non-deleted academic years exist';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "academicTerms" a
    JOIN "academicTerms" b
      ON a."_id" < b."_id"
     AND a."isDeleted" = false
     AND b."isDeleted" = false
     AND a."academicYearId" = b."academicYearId"
     AND a."startDate" < b."endDate"
     AND b."startDate" < a."endDate"
  ) THEN
    RAISE EXCEPTION 'Academic calendar migration blocked: overlapping non-deleted academic terms exist';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "academicTerms"
    WHERE "isDeleted" = false
      AND lower(coalesce("status", 'active')) = 'active'
    GROUP BY "academicYearId"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Academic calendar migration blocked: duplicate active terms exist in an academic year';
  END IF;
END $$;

ALTER TABLE "academicYears"
  ADD CONSTRAINT "academic_years_no_overlap"
  EXCLUDE USING gist (
    "schoolId" WITH =,
    daterange("startDate", "endDate", '[)') WITH &&
  )
  WHERE ("schoolId" IS NOT NULL AND "deletedAt" IS NULL);

ALTER TABLE "academicTerms"
  ADD CONSTRAINT "academic_terms_no_overlap"
  EXCLUDE USING gist (
    "academicYearId" WITH =,
    daterange("startDate", "endDate", '[)') WITH &&
  )
  WHERE ("isDeleted" = false);

CREATE UNIQUE INDEX "uq_academic_terms_one_active_per_year"
  ON "academicTerms" ("academicYearId")
  WHERE "isDeleted" = false
    AND lower(coalesce("status", 'active')) = 'active';
