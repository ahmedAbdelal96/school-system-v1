-- Corrective forward migration for the documented inclusive calendar-date model.
-- The previously applied migration used '[)' and therefore excluded the stored
-- end date. PostgreSQL canonicalizes discrete daterange values, so '[]' keeps
-- both stored date endpoints in the exclusion interval while still allowing
-- true next-day adjacency.

CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
DECLARE
  conflict_row record;
BEGIN
  SELECT a."schoolId", a."_id" AS first_id, b."_id" AS second_id,
         a."startDate" AS first_start, a."endDate" AS first_end,
         b."startDate" AS second_start, b."endDate" AS second_end
    INTO conflict_row
    FROM "academicYears" a
    JOIN "academicYears" b
      ON a."schoolId" = b."schoolId"
     AND a."_id" < b."_id"
     AND a."deletedAt" IS NULL
     AND b."deletedAt" IS NULL
     AND a."startDate" <= b."endDate"
     AND b."startDate" <= a."endDate"
   WHERE a."schoolId" IS NOT NULL
   LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION
      'Inclusive academic-year overlap blocks migration: schoolId=%, firstId=% [%..%], secondId=% [%..%]',
      conflict_row."schoolId", conflict_row.first_id, conflict_row.first_start,
      conflict_row.first_end, conflict_row.second_id, conflict_row.second_start,
      conflict_row.second_end;
  END IF;

  SELECT a."academicYearId", a."_id" AS first_id, b."_id" AS second_id,
         a."startDate" AS first_start, a."endDate" AS first_end,
         b."startDate" AS second_start, b."endDate" AS second_end
    INTO conflict_row
    FROM "academicTerms" a
    JOIN "academicTerms" b
      ON a."academicYearId" = b."academicYearId"
     AND a."_id" < b."_id"
     AND a."isDeleted" = false
     AND b."isDeleted" = false
     AND a."startDate" <= b."endDate"
     AND b."startDate" <= a."endDate"
   WHERE a."academicYearId" IS NOT NULL
   LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION
      'Inclusive academic-term overlap blocks migration: academicYearId=%, firstId=% [%..%], secondId=% [%..%]',
      conflict_row."academicYearId", conflict_row.first_id, conflict_row.first_start,
      conflict_row.first_end, conflict_row.second_id, conflict_row.second_start,
      conflict_row.second_end;
  END IF;
END $$;

ALTER TABLE "academicYears"
  DROP CONSTRAINT IF EXISTS "academic_years_no_overlap";

ALTER TABLE "academicTerms"
  DROP CONSTRAINT IF EXISTS "academic_terms_no_overlap";

ALTER TABLE "academicYears"
  ADD CONSTRAINT "academic_years_no_overlap"
  EXCLUDE USING gist (
    "schoolId" WITH =,
    daterange("startDate", "endDate", '[]') WITH &&
  )
  WHERE ("schoolId" IS NOT NULL AND "deletedAt" IS NULL);

ALTER TABLE "academicTerms"
  ADD CONSTRAINT "academic_terms_no_overlap"
  EXCLUDE USING gist (
    "academicYearId" WITH =,
    daterange("startDate", "endDate", '[]') WITH &&
  )
  WHERE ("isDeleted" = false);

-- Existing active-year and active-term uniqueness indexes are deliberately
-- retained by this correction migration.
