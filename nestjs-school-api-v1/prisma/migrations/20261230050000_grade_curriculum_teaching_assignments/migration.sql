-- Phase 1 (قلب الأكاديمي): grade curriculum (منهج صف) + dated teaching
-- assignments (إسناد تدريس مؤرخ).
--
-- ClassSubjects stops being eternal: it gains academicYearId / termId /
-- weeklyPeriods. Existing rows are migrated in place to their school's
-- current academic year (the active year, else the latest by startDate);
-- schools with no academic year keep academicYearId = NULL (legacy
-- undated) so no assignment is lost. Uniqueness moves from
-- (classId, subjectId) forever to per-year / per-term partial uniques.

-- CreateTable: grade curriculum
CREATE TABLE "gradeLevelCurriculum" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "gradeLevelId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "weeklyPeriods" INTEGER NOT NULL,
    "weight" DECIMAL(8,2),
    "maxScore" DECIMAL(8,2),
    "passMark" DECIMAL(8,2),
    "countsInTotal" BOOLEAN NOT NULL DEFAULT true,
    "isElective" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "gradeLevelCurriculum_pkey" PRIMARY KEY ("_id"),
    CONSTRAINT "chk_grade_curriculum_weekly_periods" CHECK ("weeklyPeriods" >= 0),
    CONSTRAINT "chk_grade_curriculum_pass_mark" CHECK (
        "passMark" IS NULL OR "maxScore" IS NULL OR "passMark" <= "maxScore"
    )
);

CREATE UNIQUE INDEX "uq_grade_curriculum_school_grade_year_subject"
    ON "gradeLevelCurriculum"("schoolId", "gradeLevelId", "academicYearId", "subjectId");

CREATE INDEX "idx_grade_curriculum_school_year_grade"
    ON "gradeLevelCurriculum"("schoolId", "academicYearId", "gradeLevelId", "displayOrder");

ALTER TABLE "gradeLevelCurriculum" ADD CONSTRAINT "gradeLevelCurriculum_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "gradeLevelCurriculum" ADD CONSTRAINT "gradeLevelCurriculum_gradeLevelId_fkey"
    FOREIGN KEY ("gradeLevelId") REFERENCES "gradeLevels"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "gradeLevelCurriculum" ADD CONSTRAINT "gradeLevelCurriculum_academicYearId_fkey"
    FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "gradeLevelCurriculum" ADD CONSTRAINT "gradeLevelCurriculum_subjectId_fkey"
    FOREIGN KEY ("subjectId") REFERENCES "subjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- CreateTable: assistant teachers on a teaching assignment
CREATE TABLE "classSubjectAssistants" (
    "_id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "classSubjectId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "classSubjectAssistants_pkey" PRIMARY KEY ("_id")
);

CREATE UNIQUE INDEX "uq_class_subject_assistant"
    ON "classSubjectAssistants"("classSubjectId", "teacherId");

CREATE INDEX "idx_class_subject_assistants_school_teacher"
    ON "classSubjectAssistants"("schoolId", "teacherId");

ALTER TABLE "classSubjectAssistants" ADD CONSTRAINT "classSubjectAssistants_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "classSubjectAssistants" ADD CONSTRAINT "classSubjectAssistants_classSubjectId_fkey"
    FOREIGN KEY ("classSubjectId") REFERENCES "classSubjects"("_id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "classSubjectAssistants" ADD CONSTRAINT "classSubjectAssistants_teacherId_fkey"
    FOREIGN KEY ("teacherId") REFERENCES "users"("_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AlterTable: date the teaching assignment
ALTER TABLE "classSubjects" ADD COLUMN "academicYearId" UUID;
ALTER TABLE "classSubjects" ADD COLUMN "termId" UUID;
ALTER TABLE "classSubjects" ADD COLUMN "weeklyPeriods" INTEGER;

ALTER TABLE "classSubjects" ADD CONSTRAINT "classSubjects_academicYearId_fkey"
    FOREIGN KEY ("academicYearId") REFERENCES "academicYears"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "classSubjects" ADD CONSTRAINT "classSubjects_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "academicTerms"("_id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Migrate eternal assignments to the school's current academic year:
-- the active year when one exists, otherwise the latest by startDate.
-- Schools without any academic year keep NULL (legacy undated) — the
-- row is preserved and still readable as covering its class subject.
UPDATE "classSubjects" cs
SET "academicYearId" = y."_id"
FROM (
    SELECT DISTINCT ON ("schoolId") "_id", "schoolId"
    FROM "academicYears"
    WHERE "schoolId" IS NOT NULL AND "deletedAt" IS NULL
    ORDER BY "schoolId", (COALESCE("status", '') = 'active') DESC, "startDate" DESC
) y
WHERE cs."schoolId" = y."schoolId"
  AND cs."academicYearId" IS NULL;

-- Replace the eternal uniqueness with dated uniqueness.
DROP INDEX IF EXISTS "unique_class_subject";

CREATE UNIQUE INDEX "uq_class_subjects_year_wide"
    ON "classSubjects"("classId", "subjectId", "academicYearId")
    WHERE "termId" IS NULL AND "academicYearId" IS NOT NULL;

CREATE UNIQUE INDEX "uq_class_subjects_term"
    ON "classSubjects"("classId", "subjectId", "academicYearId", "termId")
    WHERE "termId" IS NOT NULL;

CREATE UNIQUE INDEX "uq_class_subjects_undated_legacy"
    ON "classSubjects"("classId", "subjectId")
    WHERE "academicYearId" IS NULL AND "termId" IS NULL;

CREATE INDEX "idx_class_subjects_school_year_class"
    ON "classSubjects"("schoolId", "academicYearId", "classId");

CREATE INDEX "idx_class_subjects_school_year_teacher"
    ON "classSubjects"("schoolId", "academicYearId", "teacherId");

-- Configurable teacher weekly-load warning threshold (school policy).
ALTER TABLE "school_settings"
    ADD COLUMN "maxTeacherWeeklyPeriods" INTEGER NOT NULL DEFAULT 24;
