-- P3 Attendance Accuracy: preserve authoritative academic context at event time.
-- Legacy rows remain nullable; reconstructing their class from Students is unsafe.
ALTER TABLE "attendance"
  ADD COLUMN IF NOT EXISTS "academicYearId" UUID,
  ADD COLUMN IF NOT EXISTS "gradeLevelId" UUID,
  ADD COLUMN IF NOT EXISTS "classId" UUID;

ALTER TABLE "attendance"
  ADD CONSTRAINT "attendance_academic_year_fk"
  FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id")
  ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "attendance"
  ADD CONSTRAINT "attendance_grade_level_fk"
  FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id")
  ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE "attendance"
  ADD CONSTRAINT "attendance_class_fk"
  FOREIGN KEY ("classId") REFERENCES "classes"("_id")
  ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX IF NOT EXISTS "idx_attendance_snapshot_class_date"
  ON "attendance" ("schoolId", "academicYearId", "classId", "attendanceDate");

CREATE INDEX IF NOT EXISTS "idx_attendance_snapshot_student_date"
  ON "attendance" ("schoolId", "studentId", "academicYearId", "attendanceDate");

CREATE UNIQUE INDEX IF NOT EXISTS "uq_attendance_class_snapshot_checkin"
  ON "attendance" ("schoolId", "academicYearId", "classId", "studentId", "attendanceDate")
  WHERE "contextType" = 'CLASS_SESSION'
    AND "eventType" = 'CheckIn'
    AND "isDeleted" = false
    AND "academicYearId" IS NOT NULL
    AND "classId" IS NOT NULL
    AND "attendanceDate" IS NOT NULL;
