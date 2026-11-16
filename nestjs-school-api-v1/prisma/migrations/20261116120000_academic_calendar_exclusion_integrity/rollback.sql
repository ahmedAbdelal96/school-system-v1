ALTER TABLE "academicYears" DROP CONSTRAINT IF EXISTS "academic_years_no_overlap";
ALTER TABLE "academicTerms" DROP CONSTRAINT IF EXISTS "academic_terms_no_overlap";
DROP INDEX IF EXISTS "uq_academic_terms_one_active_per_year";
