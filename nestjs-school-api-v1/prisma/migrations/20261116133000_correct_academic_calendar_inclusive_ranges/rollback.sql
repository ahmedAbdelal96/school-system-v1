ALTER TABLE "academicYears"
  DROP CONSTRAINT IF EXISTS "academic_years_no_overlap";

ALTER TABLE "academicTerms"
  DROP CONSTRAINT IF EXISTS "academic_terms_no_overlap";
