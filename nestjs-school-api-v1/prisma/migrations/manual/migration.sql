-- Add new fields to timetables table for enhanced functionality
-- periodNumber: Period/slot number within the day (1-12)
-- status: Entry status (active, cancelled, substituted)
-- originalTeacherId: Original teacher before substitution
-- substitutionDate: Date when substitution was made
-- substitutionReason: Why the substitution happened

ALTER TABLE "timetables"
  ADD COLUMN IF NOT EXISTS "periodNumber" INTEGER,
  ADD COLUMN IF NOT EXISTS "status" VARCHAR(20) DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS "originalTeacherId" UUID,
  ADD COLUMN IF NOT EXISTS "substitutionDate" DATE,
  ADD COLUMN IF NOT EXISTS "substitutionReason" VARCHAR(255);

-- New indexes for performance
CREATE INDEX IF NOT EXISTS "idx_timetables_school_year"
  ON "timetables" ("schoolId", "academicYearId");

CREATE INDEX IF NOT EXISTS "idx_timetables_school_status"
  ON "timetables" ("schoolId", "status");
