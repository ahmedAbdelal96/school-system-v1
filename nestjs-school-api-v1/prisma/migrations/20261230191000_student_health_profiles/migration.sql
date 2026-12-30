-- Permanent per-student health profile (blood type, allergies, chronic
-- conditions, medications). One row per student; the student FK is
-- ON DELETE RESTRICT so medical history cannot be erased by deleting
-- the student row. School FK stays CASCADE like every tenant table.
-- CreateTable
CREATE TABLE "studentHealthProfiles" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "bloodType" VARCHAR(5),
    "allergies" TEXT,
    "chronicConditions" TEXT,
    "medications" TEXT,
    "notes" TEXT,
    "updatedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

CONSTRAINT "studentHealthProfiles_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "studentHealthProfiles_studentId_key" ON "studentHealthProfiles"("studentId");

-- CreateIndex
CREATE INDEX "idx_student_health_profiles_school" ON "studentHealthProfiles"("schoolId");

-- AddForeignKey
ALTER TABLE "studentHealthProfiles" ADD CONSTRAINT "studentHealthProfiles_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "studentHealthProfiles" ADD CONSTRAINT "studentHealthProfiles_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;
