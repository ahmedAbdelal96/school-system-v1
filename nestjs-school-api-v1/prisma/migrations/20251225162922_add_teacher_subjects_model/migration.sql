-- CreateTable
CREATE TABLE "teacherSubjects" (
    "_id" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "qualificationLevel" VARCHAR(50),
    "yearsOfExperience" INTEGER,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(6),
    "deletedBy" UUID,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "teacherSubjects_pkey" PRIMARY KEY ("_id")
);

-- CreateIndex
CREATE INDEX "idx_teacher_subjects_teacher_school" ON "teacherSubjects"("teacherId", "schoolId");

-- CreateIndex
CREATE INDEX "idx_teacher_subjects_subject_school" ON "teacherSubjects"("subjectId", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "unique_teacher_subject_school" ON "teacherSubjects"("teacherId", "subjectId", "schoolId");

-- AddForeignKey
ALTER TABLE "teacherSubjects" ADD CONSTRAINT "teacherSubjects_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "teacherSubjects" ADD CONSTRAINT "teacherSubjects_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "teacherSubjects" ADD CONSTRAINT "teacherSubjects_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
