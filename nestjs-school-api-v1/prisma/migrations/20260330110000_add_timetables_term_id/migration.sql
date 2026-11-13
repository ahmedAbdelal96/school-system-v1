-- Add missing termId support for timetables (schema drift fix)
ALTER TABLE "timetables"
ADD COLUMN IF NOT EXISTS "termId" UUID;

CREATE INDEX IF NOT EXISTS "idx_timetables_school_term"
ON "timetables"("schoolId", "termId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'timetables_termId_fkey'
  ) THEN
    ALTER TABLE "timetables"
    ADD CONSTRAINT "timetables_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id")
    ON DELETE SET NULL
    ON UPDATE NO ACTION;
  END IF;
END $$;