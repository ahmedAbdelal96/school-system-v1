-- Normalize legacy placement values before enforcing the canonical contract.
ALTER TABLE "studentAcademicYears"
  ADD COLUMN "placementStatus" VARCHAR(20) DEFAULT 'pending';

UPDATE "studentAcademicYears"
SET "placementStatus" = 'pending'
WHERE "placementStatus" IS NULL
   OR "placementStatus" NOT IN ('pending', 'assigned');

ALTER TABLE "studentAcademicYears"
  ALTER COLUMN "placementStatus" SET DEFAULT 'pending',
  ALTER COLUMN "placementStatus" SET NOT NULL;

ALTER TABLE "studentAcademicYears"
  ADD CONSTRAINT "studentAcademicYears_placementStatus_check"
  CHECK ("placementStatus" IN ('pending', 'assigned'));

ALTER TABLE "studentAcademicYears" ADD COLUMN "gradeLevelId" UUID;

UPDATE "studentAcademicYears" say
SET "gradeLevelId" = s."gradeLevelId"
FROM "students" s
WHERE say."studentId" = s."_id" AND say."gradeLevelId" IS NULL;

UPDATE "studentAcademicYears" say
SET "gradeLevelId" = c."gradeLevelId"
FROM "classes" c
WHERE say."classId" = c."_id" AND say."gradeLevelId" IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "studentAcademicYears" WHERE "gradeLevelId" IS NULL) THEN
    RAISE EXCEPTION 'Cannot enforce student enrollment grade: existing rows have no grade level';
  END IF;
END $$;

ALTER TABLE "studentAcademicYears"
  ALTER COLUMN "gradeLevelId" SET NOT NULL;

ALTER TABLE "studentAcademicYears"
  ADD CONSTRAINT "studentAcademicYears_gradeLevel_fkey"
  FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

CREATE INDEX "idx_student_placement_pending"
  ON "studentAcademicYears" ("schoolId", "academicYearId", "gradeLevelId", "placementStatus");

CREATE TABLE "studentPlacementHistory" (
  "_id" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "academicYearId" UUID NOT NULL,
  "gradeLevelId" UUID NOT NULL,
  "previousClassId" UUID,
  "newClassId" UUID,
  "action" VARCHAR(20) NOT NULL,
  "reason" VARCHAR(500),
  "effectiveDate" DATE NOT NULL,
  "actorId" UUID,
  "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "studentPlacementHistory_pkey" PRIMARY KEY ("_id"),
  CONSTRAINT "studentPlacementHistory_action_check"
    CHECK ("action" IN ('assign', 'move', 'remove')),
  CONSTRAINT "studentPlacementHistory_student_fkey"
    FOREIGN KEY ("studentId") REFERENCES "students"("_id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "studentPlacementHistory_school_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "studentPlacementHistory_year_fkey"
    FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "studentPlacementHistory_grade_fkey"
    FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "studentPlacementHistory_previous_class_fkey"
    FOREIGN KEY ("previousClassId") REFERENCES "classes"("_id") ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT "studentPlacementHistory_new_class_fkey"
    FOREIGN KEY ("newClassId") REFERENCES "classes"("_id") ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT "studentPlacementHistory_actor_fkey"
    FOREIGN KEY ("actorId") REFERENCES "users"("_id") ON DELETE SET NULL ON UPDATE NO ACTION
);

CREATE INDEX "idx_student_placement_history_scope"
  ON "studentPlacementHistory" ("schoolId", "academicYearId", "gradeLevelId", "action");
CREATE INDEX "idx_student_placement_history_student"
  ON "studentPlacementHistory" ("studentId", "academicYearId", "createdAt");
