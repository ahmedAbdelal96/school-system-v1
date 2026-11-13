ALTER TABLE "parentStudents" ADD COLUMN "isPrimary" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "idx_parent_students_student_primary" ON "parentStudents"("studentId", "isPrimary");
