ALTER TABLE "students"
  ADD COLUMN IF NOT EXISTS "admissionStatus" VARCHAR(30) NOT NULL DEFAULT 'pending_documents',
  ADD COLUMN IF NOT EXISTS "admissionKey" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "birthDate" DATE,
  ADD COLUMN IF NOT EXISTS "gender" VARCHAR(20),
  ADD COLUMN IF NOT EXISTS "nationality" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "nationalId" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "admissionNumber" VARCHAR(80);

CREATE UNIQUE INDEX IF NOT EXISTS "students_admissionKey_key" ON "students" ("admissionKey");
CREATE INDEX IF NOT EXISTS "idx_students_school_national_id" ON "students" ("schoolId", "nationalId");
CREATE INDEX IF NOT EXISTS "idx_students_school_admission_number" ON "students" ("schoolId", "admissionNumber");
